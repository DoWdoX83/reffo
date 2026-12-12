-- Commission payouts are triggered manually by the company: rules no longer carry a schedule.

drop function public.create_commission_rule(uuid, text, text, public.commission_basis, numeric, bigint, bigint, bigint, public.payout_schedule);
drop function public.update_commission_rule(uuid, text, text, public.commission_basis, numeric, bigint, bigint, bigint, public.payout_schedule);
drop function private.insert_commission_rule_version(uuid, uuid, public.commission_basis, numeric, bigint, bigint, bigint, public.payout_schedule);

alter table public.commission_rule_versions drop column payout_schedule;
drop type public.payout_schedule;

create function private.insert_commission_rule_version(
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
begin
  select coalesce(max(version), 0) + 1 into v_version
    from public.commission_rule_versions where rule_id = p_rule_id;

  insert into public.commission_rule_versions (
    organization_id, rule_id, version, basis, currency, fixed_amount_minor, rate_percent,
    min_amount_minor, max_amount_minor, trigger, created_by
  )
  select p_organization_id, p_rule_id, v_version, p_basis, o.default_currency,
         case when p_basis = 'fixed' then p_fixed_amount_minor end,
         case when p_basis <> 'fixed' then p_rate_percent end,
         case when p_basis <> 'fixed' then p_min_amount_minor end,
         case when p_basis <> 'fixed' then p_max_amount_minor end,
         'deal_signed', (select auth.uid())
    from public.organizations o where o.id = p_organization_id
  returning id into v_id;

  update public.commission_rules set current_version_id = v_id where id = p_rule_id;
  return v_id;
end;
$$;

create function public.create_commission_rule(
  p_organization_id uuid,
  p_name text,
  p_description text,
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
  v_id uuid;
begin
  if not private.has_permission(p_organization_id, 'commission_rules.manage') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if not private.can_write(p_organization_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY' using errcode = 'P0001';
  end if;
  perform private.check_commission_terms(
    p_basis, p_rate_percent, p_fixed_amount_minor, p_min_amount_minor, p_max_amount_minor);

  insert into public.commission_rules (organization_id, name, description, created_by)
  values (p_organization_id, trim(p_name), nullif(trim(p_description), ''), (select auth.uid()))
  returning id into v_id;

  perform private.insert_commission_rule_version(
    p_organization_id, v_id, p_basis, p_rate_percent, p_fixed_amount_minor,
    p_min_amount_minor, p_max_amount_minor);
  perform private.audit(p_organization_id, 'commission_rule.created', 'commission_rule', v_id, '{}'::jsonb);
  return v_id;
end;
$$;
grant execute on function public.create_commission_rule(uuid, text, text, public.commission_basis, numeric, bigint, bigint, bigint) to authenticated;

-- Updating a rule creates a new version: signed contracts keep the version they froze.
create function public.update_commission_rule(
  p_rule_id uuid,
  p_name text,
  p_description text,
  p_basis public.commission_basis,
  p_rate_percent numeric,
  p_fixed_amount_minor bigint,
  p_min_amount_minor bigint,
  p_max_amount_minor bigint
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rule public.commission_rules%rowtype;
begin
  select * into v_rule from public.commission_rules where id = p_rule_id for update;
  if not found or not private.has_permission(v_rule.organization_id, 'commission_rules.manage') then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_rule.archived_at is not null then
    raise exception 'INVALID_STATE: rule archived' using errcode = 'P0001';
  end if;
  if not private.can_write(v_rule.organization_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY' using errcode = 'P0001';
  end if;
  perform private.check_commission_terms(
    p_basis, p_rate_percent, p_fixed_amount_minor, p_min_amount_minor, p_max_amount_minor);

  update public.commission_rules
     set name = trim(p_name), description = nullif(trim(p_description), '')
   where id = p_rule_id;
  perform private.insert_commission_rule_version(
    v_rule.organization_id, p_rule_id, p_basis, p_rate_percent, p_fixed_amount_minor,
    p_min_amount_minor, p_max_amount_minor);
  perform private.audit(v_rule.organization_id, 'commission_rule.updated', 'commission_rule', p_rule_id, '{}'::jsonb);
end;
$$;
grant execute on function public.update_commission_rule(uuid, text, text, public.commission_basis, numeric, bigint, bigint, bigint) to authenticated;
