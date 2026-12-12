-- reffo. — partner portal: submit and follow deals, accept invitations in-app.
--
-- Partner users never read deals, stages or deal types directly (RLS is staff-only):
-- these SECURITY DEFINER functions expose a whitelisted projection scoped to the
-- partner relationships of the caller (private.partner_ids_for_user()).

-- Deal types offered by the organization behind one of the caller's relationships.
create or replace function public.partner_deal_types(p_partner_id uuid)
returns table (id uuid, name text)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, t.name
    from public.deal_types t
    join public.partners p on p.organization_id = t.organization_id
   where p.id = p_partner_id
     and private.is_partner_user(p_partner_id)
     and t.archived_at is null
   order by t.position, t.name;
$$;
grant execute on function public.partner_deal_types(uuid) to authenticated;

-- Deals of the caller's relationships, newest first. Internal data (financials,
-- owner, internal comments) is never exposed.
create or replace function public.my_partner_deals()
returns table (
  id uuid,
  organization_id uuid,
  organization_name text,
  partner_id uuid,
  reference text,
  title text,
  prospect_name text,
  prospect_company text,
  deal_type text,
  stage_name text,
  stage_category public.stage_category,
  estimated_amount_minor bigint,
  currency public.currency_code,
  created_at timestamptz,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.organization_id, o.name, d.partner_id, d.reference, d.title,
         d.prospect_name, d.prospect_company, t.name, s.name, s.category,
         d.estimated_amount_minor, d.currency, d.created_at, d.updated_at
    from public.deals d
    join public.organizations o on o.id = d.organization_id
    join public.pipeline_stages s on s.id = d.stage_id
    left join public.deal_types t on t.id = d.deal_type_id
   where d.partner_id in (select private.partner_ids_for_user())
     and d.archived_at is null
   order by d.created_at desc
   limit 500;
$$;
grant execute on function public.my_partner_deals() to authenticated;

-- One deal of the caller's relationships, with its stage timeline.
create or replace function public.my_partner_deal(p_deal_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', d.id,
    'organization_id', d.organization_id,
    'organization_name', o.name,
    'partner_id', d.partner_id,
    'reference', d.reference,
    'title', d.title,
    'prospect_name', d.prospect_name,
    'prospect_company', d.prospect_company,
    'prospect_email', d.prospect_email,
    'prospect_phone', d.prospect_phone,
    'description', d.description,
    'deal_type', t.name,
    'stage_name', s.name,
    'stage_category', s.category,
    'estimated_amount_minor', d.estimated_amount_minor,
    'currency', d.currency,
    'source', d.source,
    'created_at', d.created_at,
    'updated_at', d.updated_at,
    'history', coalesce((
      select jsonb_agg(jsonb_build_object(
               'stage_name', hs.name,
               'stage_category', h.to_category,
               'at', h.created_at
             ) order by h.created_at)
        from public.deal_status_history h
        join public.pipeline_stages hs on hs.id = h.to_stage_id
       where h.deal_id = d.id
    ), '[]'::jsonb)
  )
    from public.deals d
    join public.organizations o on o.id = d.organization_id
    join public.pipeline_stages s on s.id = d.stage_id
    left join public.deal_types t on t.id = d.deal_type_id
   where d.id = p_deal_id
     and d.partner_id in (select private.partner_ids_for_user())
     and d.archived_at is null;
$$;
grant execute on function public.my_partner_deal(uuid) to authenticated;

-- A partner user submits a deal (recommendation) to the organization of one of their
-- relationships. It lands in the default pipeline, on its first "new" stage.
create or replace function public.submit_partner_deal(
  p_partner_id uuid,
  p_title text,
  p_prospect_name text,
  p_prospect_company text default null,
  p_prospect_email text default null,
  p_prospect_phone text default null,
  p_description text default null,
  p_deal_type_id uuid default null,
  p_estimated_amount_minor bigint default null,
  p_prospect_consent boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_org uuid;
  v_currency public.currency_code;
  v_pipeline uuid;
  v_stage uuid;
  v_id uuid;
begin
  if v_user is null then
    raise exception 'UNAUTHENTICATED' using errcode = '42501';
  end if;
  if not private.is_partner_user(p_partner_id) then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if not coalesce(p_prospect_consent, false) then
    raise exception 'INVALID_STATE: prospect consent is required' using errcode = 'P0001';
  end if;

  select p.organization_id, o.default_currency into v_org, v_currency
    from public.partners p
    join public.organizations o on o.id = p.organization_id
   where p.id = p_partner_id;

  if not private.can_write(v_org) then
    raise exception 'SUBSCRIPTION_READ_ONLY' using errcode = 'P0001';
  end if;

  if p_deal_type_id is not null and not exists (
    select 1 from public.deal_types
     where id = p_deal_type_id and organization_id = v_org and archived_at is null
  ) then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  select id into v_pipeline from public.pipelines
   where organization_id = v_org and is_default and archived_at is null;
  select id into v_stage from public.pipeline_stages
   where pipeline_id = v_pipeline and category = 'new' and archived_at is null
   order by position limit 1;
  if v_stage is null then
    raise exception 'INVALID_STATE: no default pipeline' using errcode = 'P0001';
  end if;

  insert into public.deals (
    organization_id, title, partner_id, deal_type_id, pipeline_id, stage_id, source,
    prospect_name, prospect_company, prospect_email, prospect_phone, description,
    prospect_consent_confirmed, currency, estimated_amount_minor, created_by
  ) values (
    v_org, trim(p_title), p_partner_id, p_deal_type_id, v_pipeline, v_stage, 'partner',
    trim(p_prospect_name), nullif(trim(p_prospect_company), ''), nullif(lower(trim(p_prospect_email)), ''),
    nullif(trim(p_prospect_phone), ''), nullif(trim(p_description), ''),
    true, v_currency, p_estimated_amount_minor, v_user
  )
  returning id into v_id;

  perform private.audit(v_org, 'deal.submitted_by_partner', 'deal', v_id,
    jsonb_build_object('partner_id', p_partner_id));
  perform private.enqueue_outbox(v_org, 'deal.submitted', jsonb_build_object('deal_id', v_id),
    'deal.submitted:' || v_id);
  return v_id;
end;
$$;
grant execute on function public.submit_partner_deal(uuid, text, text, text, text, text, text, uuid, bigint, boolean) to authenticated;

-- Pending partner invitations addressed to the caller's verified e-mail, so an
-- existing account can accept from the portal without the e-mail link.
create or replace function public.my_pending_partner_invitations()
returns table (
  id uuid,
  organization_name text,
  partner_display_name text,
  expires_at timestamptz,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, o.name, p.display_name, i.expires_at, i.created_at
    from public.invitations i
    join public.organizations o on o.id = i.organization_id
    join public.partners p on p.id = i.partner_id
    join auth.users u on u.id = (select auth.uid())
   where i.kind = 'partner'
     and i.status = 'pending'
     and i.expires_at > now()
     and u.email_confirmed_at is not null
     and lower(i.email::text) = lower(u.email)
     and o.status = 'active'
   order by i.created_at desc;
$$;
grant execute on function public.my_pending_partner_invitations() to authenticated;

create or replace function public.accept_partner_invitation(p_invitation_id uuid)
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
  select email, email_confirmed_at into v_email, v_confirmed from auth.users where id = v_user;

  select * into v_inv from public.invitations
   where id = p_invitation_id and kind = 'partner'
   for update;
  if not found or lower(v_inv.email::text) <> lower(v_email) then
    raise exception 'INVITATION_INVALID' using errcode = 'P0002';
  end if;
  if v_confirmed is null then
    raise exception 'EMAIL_NOT_VERIFIED' using errcode = '42501';
  end if;
  if v_inv.status <> 'pending' then
    raise exception 'INVITATION_INVALID: %', v_inv.status using errcode = 'P0001';
  end if;
  if v_inv.expires_at <= now() then
    update public.invitations set status = 'expired' where id = v_inv.id;
    raise exception 'INVITATION_EXPIRED' using errcode = 'P0001';
  end if;

  insert into public.partner_members (organization_id, partner_id, user_id, role)
  values (v_inv.organization_id, v_inv.partner_id, v_user, 'owner')
  on conflict (partner_id, user_id) do update set revoked_at = null;
  update public.partners set status = 'active'
   where id = v_inv.partner_id and status in ('draft', 'invited');
  update public.invitations
     set status = 'accepted', accepted_by = v_user, accepted_at = now()
   where id = v_inv.id;

  perform private.audit(v_inv.organization_id, 'invitation.accepted', 'invitation', v_inv.id,
    jsonb_build_object('kind', 'partner'));
  perform private.enqueue_outbox(v_inv.organization_id, 'invitation.accepted',
    jsonb_build_object('invitation_id', v_inv.id), 'invitation.accepted:' || v_inv.id);

  return jsonb_build_object('organization_id', v_inv.organization_id, 'partner_id', v_inv.partner_id);
end;
$$;
grant execute on function public.accept_partner_invitation(uuid) to authenticated;
