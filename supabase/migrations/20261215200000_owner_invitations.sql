-- Owners can invite co-owners (same rights as themselves). Only an owner can grant the
-- owner role, as for update_member.

alter table public.invitations drop constraint invitations_check;
alter table public.invitations add constraint invitations_kind_role_check check (
  (kind = 'member' and role in ('owner', 'admin', 'manager', 'finance') and partner_id is null)
  or (kind = 'partner' and role is null and partner_id is not null)
);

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
  if p_kind = 'partner' and exists (
       select 1 from public.organizations
        where id = p_organization_id and commission_payout_mode = 'stripe_connect')
     and not exists (
       select 1 from public.commission_debit_mandates where organization_id = p_organization_id) then
    raise exception 'MANDATE_REQUIRED' using errcode = 'P0001';
  end if;
  if p_kind = 'member' then
    if not private.has_permission(p_organization_id, 'members.manage') then
      raise exception 'FORBIDDEN' using errcode = '42501';
    end if;
    if p_role = 'owner' and private.member_role(p_organization_id) <> 'owner' then
      raise exception 'FORBIDDEN: owner role is managed by owners only' using errcode = '42501';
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
