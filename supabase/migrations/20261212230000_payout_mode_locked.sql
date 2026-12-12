-- reffo. — the commission payout mode is chosen once and cannot be changed afterwards.

create or replace function public.set_commission_payout_mode(
  p_organization_id uuid,
  p_mode public.commission_payout_mode
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current public.commission_payout_mode;
begin
  if not private.has_permission(p_organization_id, 'commission_rules.manage') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if not private.can_write(p_organization_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY' using errcode = 'P0001';
  end if;
  if p_mode = 'stripe_connect' then
    raise exception 'PAYOUT_MODE_UNAVAILABLE' using errcode = 'P0001';
  end if;

  select commission_payout_mode into v_current
    from public.organizations where id = p_organization_id for update;
  if v_current is not null then
    raise exception 'PAYOUT_MODE_LOCKED' using errcode = 'P0001';
  end if;

  update public.organizations set commission_payout_mode = p_mode where id = p_organization_id;
  perform private.audit(
    p_organization_id, 'organization.payout_mode_chosen', 'organization', p_organization_id,
    jsonb_build_object('mode', p_mode));
end;
$$;
