-- A company whose subscription ended (read-only) must still be able to settle commissions
-- already owed: recording the client's payment makes them payable, and the monthly debit
-- then pays partners via reffo. Suspended or closed organizations stay blocked.

create function private.can_settle(p_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.organization_entitlements(p_organization_id) ->> 'access', '')
         in ('full', 'read_only');
$$;

create or replace function public.mark_deal_client_paid(p_deal_id uuid, p_paid_on date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_commission public.commissions;
  v_tz text;
begin
  select * into v_commission
    from public.commissions
   where deal_id = p_deal_id and status <> 'cancelled'
   for update;
  if not found or not private.has_permission(v_commission.organization_id, 'commissions.read') then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if not private.has_permission(v_commission.organization_id, 'commissions.approve') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if not private.can_settle(v_commission.organization_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY' using errcode = 'P0001';
  end if;
  if v_commission.status <> 'pending' then
    raise exception 'COMMISSION_NOT_PENDING' using errcode = 'P0001';
  end if;
  v_tz := private.organization_timezone(v_commission.organization_id);
  if p_paid_on is null
     or p_paid_on > (now() at time zone v_tz)::date
     or p_paid_on < (v_commission.created_at at time zone v_tz)::date then
    raise exception 'CLIENT_PAID_ON_INVALID' using errcode = 'P0001';
  end if;

  update public.commissions
     set status = 'payable', client_paid_on = p_paid_on
   where id = v_commission.id;
  perform private.audit(
    v_commission.organization_id, 'commission.client_paid', 'commission', v_commission.id,
    jsonb_build_object('client_paid_on', p_paid_on));
end;
$$;

create or replace function public.unmark_deal_client_paid(p_deal_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_commission public.commissions;
begin
  select * into v_commission
    from public.commissions
   where deal_id = p_deal_id and status <> 'cancelled'
   for update;
  if not found or not private.has_permission(v_commission.organization_id, 'commissions.read') then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if not private.has_permission(v_commission.organization_id, 'commissions.approve') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if not private.can_settle(v_commission.organization_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY' using errcode = 'P0001';
  end if;
  if v_commission.status <> 'payable' or v_commission.paid_amount_minor > 0 then
    raise exception 'COMMISSION_NOT_PENDING' using errcode = 'P0001';
  end if;

  update public.commissions
     set status = 'pending', client_paid_on = null
   where id = v_commission.id;
  perform private.audit(
    v_commission.organization_id, 'commission.client_paid_undone', 'commission', v_commission.id, '{}'::jsonb);
end;
$$;
