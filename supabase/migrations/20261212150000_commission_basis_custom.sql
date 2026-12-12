-- Rules offer three bases: percentage of the deal amount, fixed amount, or case by case
-- ('custom': the amount is set for each deal). Margin-based rules are no longer offered.

create or replace function private.check_commission_terms(
  p_basis public.commission_basis,
  p_rate_percent numeric,
  p_fixed_amount_minor bigint,
  p_min_amount_minor bigint,
  p_max_amount_minor bigint
)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_basis not in ('revenue_percentage', 'fixed', 'custom') then
    raise exception 'VALIDATION_ERROR: unsupported basis' using errcode = 'P0001';
  end if;
  if p_basis = 'fixed' and (p_fixed_amount_minor is null or p_fixed_amount_minor <= 0) then
    raise exception 'VALIDATION_ERROR: fixed amount required' using errcode = 'P0001';
  end if;
  if p_basis = 'revenue_percentage'
     and (p_rate_percent is null or p_rate_percent <= 0 or p_rate_percent > 100) then
    raise exception 'VALIDATION_ERROR: rate required' using errcode = 'P0001';
  end if;
  if p_min_amount_minor is not null and p_max_amount_minor is not null
     and p_min_amount_minor > p_max_amount_minor then
    raise exception 'VALIDATION_ERROR: min greater than max' using errcode = 'P0001';
  end if;
end;
$$;

create or replace function private.insert_commission_rule_version(
  p_organization_id uuid,
  p_rule_id uuid,
  p_basis public.commission_basis,
  p_rate_percent numeric,
  p_fixed_amount_minor bigint,
  p_min_amount_minor bigint,
  p_max_amount_minor bigint
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version integer;
  v_id uuid;
  v_percentage boolean := p_basis = 'revenue_percentage';
begin
  select coalesce(max(version), 0) + 1 into v_version
    from public.commission_rule_versions where rule_id = p_rule_id;

  insert into public.commission_rule_versions (
    organization_id, rule_id, version, basis, currency, fixed_amount_minor, rate_percent,
    min_amount_minor, max_amount_minor, trigger, created_by
  )
  select p_organization_id, p_rule_id, v_version, p_basis, o.default_currency,
         case when p_basis = 'fixed' then p_fixed_amount_minor end,
         case when v_percentage then p_rate_percent end,
         case when v_percentage then p_min_amount_minor end,
         case when v_percentage then p_max_amount_minor end,
         'deal_signed', (select auth.uid())
    from public.organizations o where o.id = p_organization_id
  returning id into v_id;

  update public.commission_rules set current_version_id = v_id where id = p_rule_id;
  return v_id;
end;
$$;
