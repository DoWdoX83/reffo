-- reffo. — write policies (permission + subscription access), quotas, onboarding,
-- invitations and membership functions.

-- ---------------------------------------------------------------------------
-- Write policies. Every write requires the permission AND an organization whose
-- entitlements grant 'full' access (read-only after expiry, nothing when suspended).
-- ---------------------------------------------------------------------------
drop policy organizations_update on public.organizations;
create policy organizations_update on public.organizations for update to authenticated
  using (private.has_permission(id, 'organization.update') and private.can_write(id))
  with check (private.has_permission(id, 'organization.update') and private.can_write(id));

drop policy organization_settings_update on public.organization_settings;
create policy organization_settings_update on public.organization_settings for update to authenticated
  using (private.has_permission(organization_id, 'settings.manage') and private.can_write(organization_id))
  with check (private.has_permission(organization_id, 'settings.manage') and private.can_write(organization_id));

create policy partners_insert on public.partners for insert to authenticated
  with check (
    private.has_permission(organization_id, 'partners.create')
    and private.can_write(organization_id)
    and status in ('draft', 'active')
    and archived_at is null
    and created_by = (select auth.uid())
  );
create policy partners_update on public.partners for update to authenticated
  using (private.has_permission(organization_id, 'partners.update') and private.can_write(organization_id))
  with check (private.has_permission(organization_id, 'partners.update') and private.can_write(organization_id));
revoke update on public.partners from authenticated;
grant update (
  kind, first_name, last_name, company_name, email, phone, status, partnership_started_on,
  registration_number, vat_number, address_line, postal_code, city, country, archived_at, archived_by
) on public.partners to authenticated;

drop policy partner_notes_insert on public.partner_notes;
create policy partner_notes_insert on public.partner_notes for insert to authenticated
  with check (
    private.has_permission(organization_id, 'partner_notes.write')
    and private.can_write(organization_id)
    and author_id = (select auth.uid())
  );

create policy deal_types_write on public.deal_types for all to authenticated
  using (private.has_permission(organization_id, 'pipelines.manage') and private.can_write(organization_id))
  with check (private.has_permission(organization_id, 'pipelines.manage') and private.can_write(organization_id));
revoke delete on public.deal_types from authenticated;

create policy pipelines_write on public.pipelines for all to authenticated
  using (private.has_permission(organization_id, 'pipelines.manage') and private.can_write(organization_id))
  with check (private.has_permission(organization_id, 'pipelines.manage') and private.can_write(organization_id));
create policy pipeline_stages_write on public.pipeline_stages for all to authenticated
  using (private.has_permission(organization_id, 'pipelines.manage') and private.can_write(organization_id))
  with check (private.has_permission(organization_id, 'pipelines.manage') and private.can_write(organization_id));
revoke delete on public.pipelines, public.pipeline_stages from authenticated;

create policy deals_insert on public.deals for insert to authenticated
  with check (
    private.has_permission(organization_id, 'deals.create')
    and private.can_write(organization_id)
    and source = 'company'
    and created_by = (select auth.uid())
  );
create policy deals_update on public.deals for update to authenticated
  using (private.has_permission(organization_id, 'deals.update') and private.can_write(organization_id))
  with check (private.has_permission(organization_id, 'deals.update') and private.can_write(organization_id));
revoke update, delete on public.deals from authenticated;
-- commission_rule_version_id is frozen by the commission engine, never set by clients.
grant update (
  title, deal_type_id, pipeline_id, stage_id, owner_member_id, prospect_name, prospect_company,
  prospect_email, prospect_phone, description, currency, estimated_amount_minor, final_amount_minor,
  signed_at, completed_at, client_paid_at, archived_at
) on public.deals to authenticated;

create policy deal_financials_write on public.deal_financials for all to authenticated
  using (private.has_permission(organization_id, 'deal_financials.write') and private.can_write(organization_id))
  with check (private.has_permission(organization_id, 'deal_financials.write') and private.can_write(organization_id));
revoke delete on public.deal_financials from authenticated;

create policy deal_comments_insert on public.deal_comments for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and private.can_write(organization_id)
    and (
      (visibility = 'internal' and private.has_permission(organization_id, 'deal_comments.internal'))
      or (visibility = 'shared' and private.has_permission(organization_id, 'deal_comments.shared'))
    )
  );
create policy deal_comments_update_own on public.deal_comments for update to authenticated
  using (author_id = (select auth.uid()) and private.can_write(organization_id))
  with check (author_id = (select auth.uid()));
revoke update, delete on public.deal_comments from authenticated;
grant update (body, edited_at, deleted_at) on public.deal_comments to authenticated;

create policy deal_documents_insert on public.deal_documents for insert to authenticated
  with check (
    uploaded_by = (select auth.uid())
    and private.has_permission(organization_id, 'deal_documents.write')
    and private.can_write(organization_id)
  );
create policy deal_documents_soft_delete on public.deal_documents for update to authenticated
  using (private.has_permission(organization_id, 'deal_documents.write') and private.can_write(organization_id))
  with check (private.has_permission(organization_id, 'deal_documents.write'));
revoke update, delete on public.deal_documents from authenticated;
grant update (visibility, deleted_at) on public.deal_documents to authenticated;

-- ---------------------------------------------------------------------------
-- Integrity triggers
-- ---------------------------------------------------------------------------

-- Partner quota (non-archived partners) — serialized per organization so concurrent
-- requests cannot exceed the plan limit. Archiving requires partners.archive.
create or replace function private.partner_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit integer;
  v_count integer;
begin
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    if (new.status = 'archived' or old.status = 'archived')
       and (select auth.uid()) is not null
       and not private.has_permission(new.organization_id, 'partners.archive') then
      raise exception 'FORBIDDEN: partners.archive required' using errcode = '42501';
    end if;
    if new.status = 'archived' then
      new.archived_at := coalesce(new.archived_at, now());
      new.archived_by := coalesce(new.archived_by, (select auth.uid()));
    else
      new.archived_at := null;
      new.archived_by := null;
    end if;
  end if;

  if new.status <> 'archived' and (tg_op = 'INSERT' or old.status = 'archived') then
    perform pg_advisory_xact_lock(hashtextextended('partners:' || new.organization_id::text, 0));
    v_limit := (private.organization_entitlements(new.organization_id) ->> 'max_active_partners')::integer;
    if v_limit is not null then
      select count(*) into v_count from public.partners
       where organization_id = new.organization_id and status <> 'archived' and id <> new.id;
      if v_count >= v_limit then
        raise exception 'QUOTA_EXCEEDED: max_active_partners=%', v_limit using errcode = 'P0001';
      end if;
    end if;
  end if;
  return new;
end;
$$;
create trigger partners_guard before insert or update on public.partners
  for each row execute function private.partner_guard();

-- Internal member quota.
create or replace function private.member_quota_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit integer;
  v_count integer;
begin
  if new.status = 'active' and (tg_op = 'INSERT' or old.status <> 'active') then
    perform pg_advisory_xact_lock(hashtextextended('members:' || new.organization_id::text, 0));
    v_limit := (private.organization_entitlements(new.organization_id) ->> 'max_internal_members')::integer;
    if v_limit is not null then
      select count(*) into v_count from public.organization_members
       where organization_id = new.organization_id and status = 'active' and id <> new.id;
      if v_count >= v_limit then
        raise exception 'QUOTA_EXCEEDED: max_internal_members=%', v_limit using errcode = 'P0001';
      end if;
    end if;
  end if;
  return new;
end;
$$;
create trigger organization_members_quota before insert or update on public.organization_members
  for each row execute function private.member_quota_guard();

-- An organization always keeps at least one active owner.
create or replace function private.last_owner_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role = 'owner' and old.status = 'active'
     and (tg_op = 'DELETE' or new.role <> 'owner' or new.status <> 'active') then
    if not exists (
      select 1 from public.organization_members
       where organization_id = old.organization_id and role = 'owner' and status = 'active' and id <> old.id
    ) then
      raise exception 'LAST_OWNER: an organization must keep at least one owner' using errcode = 'P0001';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;
create trigger organization_members_last_owner before update or delete on public.organization_members
  for each row execute function private.last_owner_guard();

-- ---------------------------------------------------------------------------
-- Onboarding: create an organization atomically
-- ---------------------------------------------------------------------------
create or replace function public.create_organization(
  p_name text,
  p_slug text,
  p_industry text default null,
  p_currency text default 'EUR',
  p_country text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_org uuid;
  v_pipeline uuid;
  v_trial_plan text := 'business';
  v_trial_days integer;
begin
  if v_user is null then
    raise exception 'UNAUTHENTICATED' using errcode = '42501';
  end if;

  -- Anti-abuse: a single account cannot own an unlimited number of organizations.
  if (select count(*) from public.organization_members where user_id = v_user and role = 'owner') >= 5 then
    raise exception 'ORGANIZATION_LIMIT_REACHED' using errcode = 'P0001';
  end if;

  insert into public.organizations (name, slug, industry, default_currency, country, created_by)
  values (trim(p_name), lower(p_slug), nullif(trim(p_industry), ''), coalesce(p_currency, 'EUR'), p_country, v_user)
  returning id into v_org;

  insert into public.organization_settings (organization_id) values (v_org);

  select trial_days into v_trial_days from public.plans where id = v_trial_plan;
  insert into public.subscriptions (organization_id, plan_id, status, trial_ends_at)
  values (v_org, v_trial_plan, 'trialing', now() + make_interval(days => coalesce(v_trial_days, 14)));

  insert into public.organization_members (organization_id, user_id, role)
  values (v_org, v_user, 'owner');

  insert into public.pipelines (organization_id, name, is_default, position)
  values (v_org, 'Pipeline commercial', true, 0)
  returning id into v_pipeline;

  insert into public.pipeline_stages (organization_id, pipeline_id, name, category, position) values
    (v_org, v_pipeline, 'Nouveau', 'new', 1),
    (v_org, v_pipeline, 'Contacté', 'in_progress', 2),
    (v_org, v_pipeline, 'En cours', 'in_progress', 3),
    (v_org, v_pipeline, 'Proposition envoyée', 'in_progress', 4),
    (v_org, v_pipeline, 'Signé', 'won', 5),
    (v_org, v_pipeline, 'Terminé', 'completed', 6),
    (v_org, v_pipeline, 'Perdu', 'lost', 7);

  perform private.audit(v_org, 'organization.created', 'organization', v_org, '{}'::jsonb);
  return v_org;
end;
$$;
grant execute on function public.create_organization(text, text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Invitations
--   The clear token is generated by the outbox worker at send time (and rotated on
--   every resend). The database only ever stores its SHA-256.
-- ---------------------------------------------------------------------------
create or replace function public.create_invitation(
  p_organization_id uuid,
  p_kind public.invitation_kind,
  p_email text,
  p_role text default null,
  p_partner_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_id uuid;
  v_limit integer;
  v_count integer;
begin
  if not private.has_permission(p_organization_id, 'invitations.manage') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if not private.can_write(p_organization_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY' using errcode = 'P0001';
  end if;
  if p_kind = 'member' then
    if not private.has_permission(p_organization_id, 'members.manage') then
      raise exception 'FORBIDDEN' using errcode = '42501';
    end if;
    v_limit := (private.organization_entitlements(p_organization_id) ->> 'max_internal_members')::integer;
    if v_limit is not null then
      select count(*) into v_count from public.organization_members
       where organization_id = p_organization_id and status = 'active';
      if v_count >= v_limit then
        raise exception 'QUOTA_EXCEEDED: max_internal_members=%', v_limit using errcode = 'P0001';
      end if;
    end if;
  end if;

  -- A resend replaces the previous pending invitation for the same target.
  update public.invitations
     set status = 'revoked', revoked_at = now(), revoked_by = v_user
   where organization_id = p_organization_id and kind = p_kind and email = lower(trim(p_email))
     and partner_id is not distinct from p_partner_id and status = 'pending';

  insert into public.invitations (organization_id, kind, email, role, partner_id, token_hash, expires_at, invited_by)
  values (
    p_organization_id, p_kind, lower(trim(p_email)), p_role, p_partner_id,
    encode(extensions.gen_random_bytes(32), 'hex'),
    now() + interval '7 days',
    v_user
  )
  returning id into v_id;

  if p_kind = 'partner' then
    update public.partners set status = 'invited'
     where organization_id = p_organization_id and id = p_partner_id and status = 'draft';
  end if;

  perform private.enqueue_outbox(p_organization_id, 'invitation.created', jsonb_build_object('invitation_id', v_id), 'invitation.created:' || v_id);
  perform private.audit(p_organization_id, 'invitation.created', 'invitation', v_id,
    jsonb_build_object('kind', p_kind, 'role', p_role, 'partner_id', p_partner_id));
  return v_id;
end;
$$;
grant execute on function public.create_invitation(uuid, public.invitation_kind, text, text, uuid) to authenticated;

create or replace function public.revoke_invitation(p_invitation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv public.invitations%rowtype;
begin
  select * into v_inv from public.invitations where id = p_invitation_id for update;
  if not found or not private.has_permission(v_inv.organization_id, 'invitations.manage') then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_inv.status <> 'pending' then
    raise exception 'INVALID_STATE: invitation is %', v_inv.status using errcode = 'P0001';
  end if;
  update public.invitations set status = 'revoked', revoked_at = now(), revoked_by = (select auth.uid())
   where id = p_invitation_id;
  perform private.audit(v_inv.organization_id, 'invitation.revoked', 'invitation', p_invitation_id, '{}'::jsonb);
end;
$$;
grant execute on function public.revoke_invitation(uuid) to authenticated;

-- Used by the outbox worker (service role) to rotate the token right before sending.
create or replace function public.rotate_invitation_token(p_invitation_id uuid, p_token_hash text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.invitations set token_hash = p_token_hash
   where id = p_invitation_id and status = 'pending' and expires_at > now();
$$;
revoke execute on function public.rotate_invitation_token(uuid, text) from public, anon, authenticated;
grant execute on function public.rotate_invitation_token(uuid, text) to service_role;

-- Public preview of an invitation (organization name, kind, masked e-mail) — service role
-- only; the API exposes it with rate limiting.
create or replace function public.invitation_preview(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'kind', i.kind,
    'status', case when i.status = 'pending' and i.expires_at <= now() then 'expired' else i.status::text end,
    'organization_name', o.name,
    'partner_display_name', p.display_name,
    'email_hint', left(i.email::text, 2) || '***@' || split_part(i.email::text, '@', 2),
    'expires_at', i.expires_at
  )
  from public.invitations i
  join public.organizations o on o.id = i.organization_id
  left join public.partners p on p.id = i.partner_id
  where i.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
$$;
revoke execute on function public.invitation_preview(text) from public, anon, authenticated;
grant execute on function public.invitation_preview(text) to service_role;

create or replace function public.accept_invitation(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_email text;
  v_confirmed timestamptz;
  v_inv public.invitations%rowtype;
begin
  if v_user is null then
    raise exception 'UNAUTHENTICATED' using errcode = '42501';
  end if;

  select * into v_inv from public.invitations
   where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
   for update;
  if not found then
    raise exception 'INVITATION_INVALID' using errcode = 'P0002';
  end if;
  if v_inv.status <> 'pending' then
    raise exception 'INVITATION_INVALID: %', v_inv.status using errcode = 'P0001';
  end if;
  if v_inv.expires_at <= now() then
    update public.invitations set status = 'expired' where id = v_inv.id;
    raise exception 'INVITATION_EXPIRED' using errcode = 'P0001';
  end if;

  -- Only the addressee, with a verified e-mail, can accept.
  select email, email_confirmed_at into v_email, v_confirmed from auth.users where id = v_user;
  if v_confirmed is null then
    raise exception 'EMAIL_NOT_VERIFIED' using errcode = '42501';
  end if;
  if lower(v_email) <> lower(v_inv.email::text) then
    raise exception 'INVITATION_EMAIL_MISMATCH' using errcode = '42501';
  end if;

  if v_inv.kind = 'member' then
    insert into public.organization_members (organization_id, user_id, role, invited_by)
    values (v_inv.organization_id, v_user, v_inv.role, v_inv.invited_by)
    on conflict (organization_id, user_id) do update
      set status = 'active',
          role = case when public.organization_members.role = 'owner' then 'owner' else excluded.role end;
  else
    insert into public.partner_members (organization_id, partner_id, user_id, role)
    values (v_inv.organization_id, v_inv.partner_id, v_user, 'owner')
    on conflict (partner_id, user_id) do update set revoked_at = null;
    update public.partners set status = 'active'
     where id = v_inv.partner_id and status in ('draft', 'invited');
  end if;

  update public.invitations
     set status = 'accepted', accepted_by = v_user, accepted_at = now()
   where id = v_inv.id;

  perform private.audit(v_inv.organization_id, 'invitation.accepted', 'invitation', v_inv.id,
    jsonb_build_object('kind', v_inv.kind));
  perform private.enqueue_outbox(v_inv.organization_id, 'invitation.accepted',
    jsonb_build_object('invitation_id', v_inv.id), 'invitation.accepted:' || v_inv.id);

  return jsonb_build_object(
    'kind', v_inv.kind,
    'organization_id', v_inv.organization_id,
    'partner_id', v_inv.partner_id
  );
end;
$$;
grant execute on function public.accept_invitation(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Members
-- ---------------------------------------------------------------------------
create or replace function public.update_member(
  p_member_id uuid,
  p_role text default null,
  p_status public.member_status default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member public.organization_members%rowtype;
  v_caller_role text;
begin
  select * into v_member from public.organization_members where id = p_member_id for update;
  if not found or not private.has_permission(v_member.organization_id, 'members.manage') then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if not private.can_write(v_member.organization_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY' using errcode = 'P0001';
  end if;
  v_caller_role := private.member_role(v_member.organization_id);
  -- Only owners can grant, change or revoke the owner role.
  if (v_member.role = 'owner' or p_role = 'owner') and v_caller_role <> 'owner' then
    raise exception 'FORBIDDEN: owner role is managed by owners only' using errcode = '42501';
  end if;

  update public.organization_members
     set role = coalesce(p_role, role), status = coalesce(p_status, status)
   where id = p_member_id;

  perform private.audit(v_member.organization_id, 'member.updated', 'organization_member', p_member_id,
    jsonb_build_object('from_role', v_member.role, 'to_role', coalesce(p_role, v_member.role),
                       'from_status', v_member.status, 'to_status', coalesce(p_status, v_member.status)));
end;
$$;
grant execute on function public.update_member(uuid, text, public.member_status) to authenticated;

create or replace function public.remove_member(p_member_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member public.organization_members%rowtype;
begin
  select * into v_member from public.organization_members where id = p_member_id for update;
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  -- Members may leave on their own; otherwise members.manage is required.
  if v_member.user_id <> (select auth.uid()) then
    if not private.has_permission(v_member.organization_id, 'members.manage') then
      raise exception 'NOT_FOUND' using errcode = 'P0002';
    end if;
    if v_member.role = 'owner' and private.member_role(v_member.organization_id) <> 'owner' then
      raise exception 'FORBIDDEN: owner role is managed by owners only' using errcode = '42501';
    end if;
  end if;
  -- Soft removal keeps deal ownership references intact.
  update public.organization_members set status = 'suspended' where id = p_member_id;
  perform private.audit(v_member.organization_id, 'member.removed', 'organization_member', p_member_id,
    jsonb_build_object('role', v_member.role));
end;
$$;
grant execute on function public.remove_member(uuid) to authenticated;

-- Explicit, server-side audit entry for API-level sensitive actions (exports, document
-- downloads). The actor is always auth.uid(); membership is required.
create or replace function public.record_audit_event(
  p_organization_id uuid,
  p_action text,
  p_entity_type text default null,
  p_entity_id uuid default null,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_org_member(p_organization_id) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  perform private.audit(p_organization_id, p_action, p_entity_type, p_entity_id, p_metadata);
end;
$$;
grant execute on function public.record_audit_event(uuid, text, text, uuid, jsonb) to authenticated;

-- Entitlements as seen by a member (used by the API to shape responses; RLS and
-- triggers enforce them independently).
create or replace function public.get_organization_entitlements(p_organization_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_org_member(p_organization_id) and not private.is_platform_admin() then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  return private.organization_entitlements(p_organization_id);
end;
$$;
grant execute on function public.get_organization_entitlements(uuid) to authenticated;

-- Effective permissions of the caller in an organization.
create or replace function public.get_my_permissions(p_organization_id uuid)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(rp.permission_key order by rp.permission_key), '{}')
  from public.organization_members m
  join public.organizations o on o.id = m.organization_id
  join public.role_permissions rp on rp.role_key = m.role
  where m.organization_id = p_organization_id
    and m.user_id = (select auth.uid())
    and m.status = 'active'
    and o.status <> 'closed';
$$;
grant execute on function public.get_my_permissions(uuid) to authenticated;
