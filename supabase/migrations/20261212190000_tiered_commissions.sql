-- Commission rules: flat percentage, flat fixed amount, or tiers ("paliers").
--
-- The case-by-case mode and its negotiation are removed. Commissions are now computed by
-- the database as soon as a deal reaches a signed stage, from the rule version frozen in
-- the partner's signed contract.
--
-- Tiers
--   * metric: the tier is chosen from the number of deals signed by the partner (rank of
--     the deal) or from the revenue they brought (cumulative, this deal included);
--   * period: the counter restarts every month / quarter / year, or never;
--   * mode: progressive (each deal is paid at the tier it falls in) or retroactive (when
--     a deal reaches a higher tier, the deals already signed in the period are topped up
--     to that tier; the top-up is added to the commission of the deal that reached it);
--   * each tier pays a percentage of the deal amount (optional floor / cap) or a fixed amount.
-- Flat rules are computed as a single tier.

-- ---------------------------------------------------------------------------
-- Case-by-case negotiation removed
-- ---------------------------------------------------------------------------
drop function public.organization_custom_commissions(uuid);
drop function public.deal_commission(uuid);
drop function public.partner_respond_commission(uuid, boolean, bigint, text);
drop function public.company_accept_commission(uuid);
drop function public.company_propose_commission(uuid, bigint, text);
drop function private.record_commission_proposal(
  public.commission_negotiations, public.signer_role, public.commission_proposal_action, text);
drop function private.custom_commission_deal(uuid);
drop table public.commission_proposals;
drop table public.commission_negotiations;
drop type public.commission_proposal_action;
drop type public.commission_negotiation_status;

-- Former case-by-case versions keep their row; without tiers they produce no commission.
alter type public.commission_basis rename value 'custom' to 'tiered';

-- ---------------------------------------------------------------------------
-- Tier columns
-- ---------------------------------------------------------------------------
create type public.commission_tier_metric as enum ('deal_count', 'revenue');
create type public.commission_tier_mode as enum ('progressive', 'retroactive');
create type public.commission_tier_period as enum ('none', 'month', 'quarter', 'year');

-- tiers: [{ from, kind: 'percentage' | 'fixed', rate_percent, fixed_amount_minor,
--           min_amount_minor, max_amount_minor }], ordered by increasing "from".
-- "from" is a deal rank (deal_count, first tier = 1) or a revenue in minor units
-- (revenue, first tier = 0).
alter table public.commission_rule_versions
  add column tiers jsonb,
  add column tier_metric public.commission_tier_metric,
  add column tier_mode public.commission_tier_mode,
  add column tier_period public.commission_tier_period;

alter table public.commission_rule_versions
  add constraint commission_rule_versions_tiers_check check (
    (basis = 'tiered') = (
      tiers is not null and tier_metric is not null and tier_mode is not null and tier_period is not null
    )
  ) not valid;

create or replace function private.check_commission_tiers(
  p_tiers jsonb,
  p_metric public.commission_tier_metric,
  p_mode public.commission_tier_mode,
  p_period public.commission_tier_period
)
returns void
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_tier jsonb;
  v_index integer := 0;
  v_from numeric;
  v_prev numeric;
  v_rate numeric;
  v_fixed numeric;
  v_min numeric;
  v_max numeric;
  v_start numeric := case when p_metric = 'deal_count' then 1 else 0 end;
begin
  if p_metric is null or p_mode is null or p_period is null then
    raise exception 'VALIDATION_ERROR: tier settings required' using errcode = 'P0001';
  end if;
  if p_tiers is null or jsonb_typeof(p_tiers) <> 'array'
     or jsonb_array_length(p_tiers) not between 1 and 10 then
    raise exception 'VALIDATION_ERROR: between 1 and 10 tiers required' using errcode = 'P0001';
  end if;

  for v_tier in select value from jsonb_array_elements(p_tiers) loop
    v_from := (v_tier ->> 'from')::numeric;
    if v_from is null or v_from <> trunc(v_from) or v_from < 0 then
      raise exception 'VALIDATION_ERROR: invalid tier threshold' using errcode = 'P0001';
    end if;
    if v_index = 0 and v_from <> v_start then
      raise exception 'VALIDATION_ERROR: first tier must start at the beginning' using errcode = 'P0001';
    end if;
    if v_index > 0 and v_from <= v_prev then
      raise exception 'VALIDATION_ERROR: tier thresholds must increase' using errcode = 'P0001';
    end if;

    if v_tier ->> 'kind' = 'percentage' then
      v_rate := (v_tier ->> 'rate_percent')::numeric;
      v_min := (v_tier ->> 'min_amount_minor')::numeric;
      v_max := (v_tier ->> 'max_amount_minor')::numeric;
      if v_rate is null or v_rate <= 0 or v_rate > 100 then
        raise exception 'VALIDATION_ERROR: tier rate required' using errcode = 'P0001';
      end if;
      if v_min < 0 or v_max < 0 or v_min > v_max then
        raise exception 'VALIDATION_ERROR: invalid tier bounds' using errcode = 'P0001';
      end if;
    elsif v_tier ->> 'kind' = 'fixed' then
      v_fixed := (v_tier ->> 'fixed_amount_minor')::numeric;
      if v_fixed is null or v_fixed <= 0 or v_fixed <> trunc(v_fixed) then
        raise exception 'VALIDATION_ERROR: tier amount required' using errcode = 'P0001';
      end if;
    else
      raise exception 'VALIDATION_ERROR: invalid tier kind' using errcode = 'P0001';
    end if;

    v_prev := v_from;
    v_index := v_index + 1;
  end loop;
end;
$$;

-- Keeps only the keys relevant to each tier kind.
create or replace function private.normalize_commission_tiers(p_tiers jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_agg(jsonb_build_object(
           'from', (t ->> 'from')::bigint,
           'kind', t ->> 'kind',
           'rate_percent', case when t ->> 'kind' = 'percentage' then round((t ->> 'rate_percent')::numeric, 4) end,
           'fixed_amount_minor', case when t ->> 'kind' = 'fixed' then (t ->> 'fixed_amount_minor')::bigint end,
           'min_amount_minor', case when t ->> 'kind' = 'percentage' then (t ->> 'min_amount_minor')::bigint end,
           'max_amount_minor', case when t ->> 'kind' = 'percentage' then (t ->> 'max_amount_minor')::bigint end
         ) order by e.ord)
    from jsonb_array_elements(p_tiers) with ordinality as e(t, ord);
$$;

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
  if p_basis not in ('revenue_percentage', 'fixed', 'tiered') then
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

-- ---------------------------------------------------------------------------
-- Rule writes
-- ---------------------------------------------------------------------------
drop function public.create_commission_rule(uuid, text, text, public.commission_basis, numeric, bigint, bigint, bigint);
drop function public.update_commission_rule(uuid, text, text, public.commission_basis, numeric, bigint, bigint, bigint);
drop function private.insert_commission_rule_version(uuid, uuid, public.commission_basis, numeric, bigint, bigint, bigint);

create function private.insert_commission_rule_version(
  p_organization_id uuid,
  p_rule_id uuid,
  p_basis public.commission_basis,
  p_rate_percent numeric,
  p_fixed_amount_minor bigint,
  p_min_amount_minor bigint,
  p_max_amount_minor bigint,
  p_tiers jsonb,
  p_tier_metric public.commission_tier_metric,
  p_tier_mode public.commission_tier_mode,
  p_tier_period public.commission_tier_period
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
  v_tiered boolean := p_basis = 'tiered';
begin
  select coalesce(max(version), 0) + 1 into v_version
    from public.commission_rule_versions where rule_id = p_rule_id;

  insert into public.commission_rule_versions (
    organization_id, rule_id, version, basis, currency, fixed_amount_minor, rate_percent,
    min_amount_minor, max_amount_minor, tiers, tier_metric, tier_mode, tier_period,
    trigger, created_by
  )
  select p_organization_id, p_rule_id, v_version, p_basis, o.default_currency,
         case when p_basis = 'fixed' then p_fixed_amount_minor end,
         case when v_percentage then p_rate_percent end,
         case when v_percentage then p_min_amount_minor end,
         case when v_percentage then p_max_amount_minor end,
         case when v_tiered then private.normalize_commission_tiers(p_tiers) end,
         case when v_tiered then p_tier_metric end,
         case when v_tiered then p_tier_mode end,
         case when v_tiered then p_tier_period end,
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
  p_max_amount_minor bigint,
  p_tiers jsonb,
  p_tier_metric public.commission_tier_metric,
  p_tier_mode public.commission_tier_mode,
  p_tier_period public.commission_tier_period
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
  if p_basis = 'tiered' then
    perform private.check_commission_tiers(p_tiers, p_tier_metric, p_tier_mode, p_tier_period);
  end if;

  insert into public.commission_rules (organization_id, name, description, created_by)
  values (p_organization_id, trim(p_name), nullif(trim(p_description), ''), (select auth.uid()))
  returning id into v_id;

  perform private.insert_commission_rule_version(
    p_organization_id, v_id, p_basis, p_rate_percent, p_fixed_amount_minor,
    p_min_amount_minor, p_max_amount_minor, p_tiers, p_tier_metric, p_tier_mode, p_tier_period);
  perform private.audit(p_organization_id, 'commission_rule.created', 'commission_rule', v_id, '{}'::jsonb);
  return v_id;
end;
$$;
grant execute on function public.create_commission_rule(
  uuid, text, text, public.commission_basis, numeric, bigint, bigint, bigint, jsonb,
  public.commission_tier_metric, public.commission_tier_mode, public.commission_tier_period
) to authenticated;

-- Updating a rule creates a new version: signed contracts keep the version they froze.
create function public.update_commission_rule(
  p_rule_id uuid,
  p_name text,
  p_description text,
  p_basis public.commission_basis,
  p_rate_percent numeric,
  p_fixed_amount_minor bigint,
  p_min_amount_minor bigint,
  p_max_amount_minor bigint,
  p_tiers jsonb,
  p_tier_metric public.commission_tier_metric,
  p_tier_mode public.commission_tier_mode,
  p_tier_period public.commission_tier_period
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
  if p_basis = 'tiered' then
    perform private.check_commission_tiers(p_tiers, p_tier_metric, p_tier_mode, p_tier_period);
  end if;

  update public.commission_rules
     set name = trim(p_name), description = nullif(trim(p_description), '')
   where id = p_rule_id;
  perform private.insert_commission_rule_version(
    v_rule.organization_id, p_rule_id, p_basis, p_rate_percent, p_fixed_amount_minor,
    p_min_amount_minor, p_max_amount_minor, p_tiers, p_tier_metric, p_tier_mode, p_tier_period);
  perform private.audit(v_rule.organization_id, 'commission_rule.updated', 'commission_rule', p_rule_id, '{}'::jsonb);
end;
$$;
grant execute on function public.update_commission_rule(
  uuid, text, text, public.commission_basis, numeric, bigint, bigint, bigint, jsonb,
  public.commission_tier_metric, public.commission_tier_mode, public.commission_tier_period
) to authenticated;

-- ---------------------------------------------------------------------------
-- Commission engine
-- ---------------------------------------------------------------------------

-- Amount paid by one tier for a deal amount (minor units, rounded half away from zero).
create function private.commission_tier_amount(p_tier jsonb, p_base bigint)
returns bigint
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_amount bigint;
begin
  if p_tier ->> 'kind' = 'fixed' then
    return (p_tier ->> 'fixed_amount_minor')::bigint;
  end if;
  if p_base is null then
    return null;
  end if;
  v_amount := round(p_base * (p_tier ->> 'rate_percent')::numeric / 100);
  if p_tier ->> 'min_amount_minor' is not null then
    v_amount := greatest(v_amount, (p_tier ->> 'min_amount_minor')::bigint);
  end if;
  if p_tier ->> 'max_amount_minor' is not null then
    v_amount := least(v_amount, (p_tier ->> 'max_amount_minor')::bigint);
  end if;
  return v_amount;
end;
$$;

-- Creates the commission of a signed deal from the partner's signed contract.
create function private.create_deal_commission(p_deal public.deals)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version public.commission_rule_versions;
  v_tiers jsonb;
  v_metric public.commission_tier_metric;
  v_mode public.commission_tier_mode;
  v_period public.commission_tier_period;
  v_signed_at timestamptz := coalesce(p_deal.signed_at, now());
  v_base bigint := coalesce(p_deal.final_amount_minor, p_deal.estimated_amount_minor);
  v_timezone text;
  v_period_start timestamptz;
  v_prev_count integer;
  v_prev_revenue bigint;
  v_prev_computed bigint;
  v_value numeric;
  v_tier jsonb;
  v_tier_index integer;
  v_tier_amount bigint;
  v_catch_up bigint := 0;
begin
  select v.* into v_version
    from public.partner_contracts c
    join public.commission_rule_versions v on v.id = c.commission_rule_version_id
   where c.partner_id = p_deal.partner_id and c.status = 'signed';
  if not found or (v_version.basis = 'tiered' and v_version.tiers is null) then
    return;
  end if;

  v_tiers := case v_version.basis
    when 'tiered' then v_version.tiers
    when 'fixed' then jsonb_build_array(jsonb_build_object(
      'from', 1, 'kind', 'fixed', 'fixed_amount_minor', v_version.fixed_amount_minor))
    else jsonb_build_array(jsonb_build_object(
      'from', 1, 'kind', 'percentage', 'rate_percent', v_version.rate_percent,
      'min_amount_minor', v_version.min_amount_minor, 'max_amount_minor', v_version.max_amount_minor))
  end;
  v_metric := coalesce(v_version.tier_metric, 'deal_count');
  v_mode := coalesce(v_version.tier_mode, 'progressive');
  v_period := coalesce(v_version.tier_period, 'none');

  if v_base is null and (
    v_metric = 'revenue'
    or exists (select 1 from jsonb_array_elements(v_tiers) t where t ->> 'kind' = 'percentage')
  ) then
    raise exception 'SIGNED_AMOUNT_REQUIRED' using errcode = 'P0001';
  end if;

  -- Serializes the commissions of one partner so ranks and cumulative revenue stay exact.
  perform 1 from public.partners where id = p_deal.partner_id for update;

  if v_period = 'none' then
    v_period_start := '-infinity'::timestamptz;
  else
    select coalesce(
             (select timezone from public.organization_settings where organization_id = p_deal.organization_id),
             'Europe/Paris')
      into v_timezone;
    v_period_start := date_trunc(v_period::text, v_signed_at, v_timezone);
  end if;

  select count(*), coalesce(sum(c.base_amount_minor), 0), coalesce(sum(c.computed_amount_minor), 0)
    into v_prev_count, v_prev_revenue, v_prev_computed
    from public.commissions c
    join public.deals d on d.id = c.deal_id
   where c.organization_id = p_deal.organization_id
     and c.partner_id = p_deal.partner_id
     and c.deal_id <> p_deal.id
     and c.status <> 'cancelled'
     and d.signed_at >= v_period_start;

  v_value := case v_metric
    when 'deal_count' then v_prev_count + 1
    else v_prev_revenue + coalesce(v_base, 0)
  end;

  select e.t, e.ord::integer into v_tier, v_tier_index
    from jsonb_array_elements(v_tiers) with ordinality as e(t, ord)
   where (e.t ->> 'from')::numeric <= v_value
   order by e.ord desc
   limit 1;

  v_tier_amount := private.commission_tier_amount(v_tier, v_base);

  -- Retroactive: the deals already signed in the period are topped up to the current tier.
  if v_mode = 'retroactive' and v_prev_count > 0 then
    select greatest(coalesce(sum(private.commission_tier_amount(v_tier, c.base_amount_minor)), 0)
                    - v_prev_computed, 0)
      into v_catch_up
      from public.commissions c
      join public.deals d on d.id = c.deal_id
     where c.organization_id = p_deal.organization_id
       and c.partner_id = p_deal.partner_id
       and c.deal_id <> p_deal.id
       and c.status <> 'cancelled'
       and d.signed_at >= v_period_start;
  end if;

  insert into public.commissions (
    organization_id, deal_id, partner_id, rule_version_id, currency, base_amount_minor,
    computed_amount_minor, status, trigger, calculation
  ) values (
    p_deal.organization_id, p_deal.id, p_deal.partner_id, v_version.id,
    coalesce(v_version.currency, p_deal.currency), v_base,
    v_tier_amount + v_catch_up, 'payable', 'deal_signed',
    jsonb_build_object(
      'basis', v_version.basis,
      'rule_version', v_version.version,
      'metric', v_metric,
      'mode', v_mode,
      'period', v_period,
      'period_start', case when v_period = 'none' then null else v_period_start end,
      'deal_rank', v_prev_count + 1,
      'cumulative_revenue_minor', case when v_metric = 'revenue' then v_value end,
      'tier_index', v_tier_index,
      'tier_count', jsonb_array_length(v_tiers),
      'tier', v_tier,
      'tier_amount_minor', v_tier_amount,
      'catch_up_minor', v_catch_up
    )
  );
end;
$$;

-- A deal leaving the signed stages loses its commission, unless it was already paid.
create function private.cancel_deal_commission(p_deal_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.commissions
     where deal_id = p_deal_id and status <> 'cancelled' and paid_amount_minor > 0
  ) then
    raise exception 'COMMISSION_ALREADY_PAID' using errcode = 'P0001';
  end if;
  update public.commissions
     set status = 'cancelled', cancelled_at = now(),
         cancel_reason = 'Affaire sortie des étapes signées.'
   where deal_id = p_deal_id and status <> 'cancelled';
end;
$$;

create function private.sync_deal_commission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new public.stage_category;
  v_old public.stage_category;
begin
  select category into v_new from public.pipeline_stages where id = new.stage_id;
  if tg_op = 'UPDATE' then
    select category into v_old from public.pipeline_stages where id = old.stage_id;
  end if;

  if v_new in ('won', 'completed') then
    if not exists (select 1 from public.commissions where deal_id = new.id and status <> 'cancelled') then
      perform private.create_deal_commission(new);
    end if;
  elsif v_old in ('won', 'completed') then
    perform private.cancel_deal_commission(new.id);
  end if;
  return null;
end;
$$;

create trigger deals_sync_commission after insert or update of stage_id on public.deals
  for each row execute function private.sync_deal_commission();

-- ---------------------------------------------------------------------------
-- Partner read
-- ---------------------------------------------------------------------------

-- Commission of one of the caller's deals; null when there is none yet.
create function public.partner_deal_commission(p_deal_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
           'amount_minor', c.amount_minor,
           'paid_amount_minor', c.paid_amount_minor,
           'currency', c.currency,
           'status', c.status,
           'base_amount_minor', c.base_amount_minor,
           'calculation', c.calculation,
           'created_at', c.created_at
         )
    from public.commissions c
   where c.deal_id = p_deal_id
     and c.status <> 'cancelled'
     and private.is_partner_user(c.partner_id);
$$;
grant execute on function public.partner_deal_commission(uuid) to authenticated;
