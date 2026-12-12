-- reffo. — commissions wait for the client's payment.
--
-- A company is often paid by its client long after signing. A signed deal's commission
-- is computed at signature but stays 'pending' until the company records the client
-- payment; it then becomes 'payable' and is paid with the month of that payment
-- (statements and dues are grouped by `client_paid_on`, no longer by signing month).

alter table public.commissions add column client_paid_on date;
alter table public.commissions add constraint commissions_client_paid_on_check
  check (client_paid_on is not null or status in ('forecast', 'pending', 'to_validate', 'cancelled'))
  not valid;

-- Existing open or paid commissions are considered collected when they were signed.
update public.commissions
   set client_paid_on = (created_at at time zone private.organization_timezone(organization_id))::date
 where status in ('validated', 'payable', 'partially_paid', 'paid');

alter table public.commissions validate constraint commissions_client_paid_on_check;

create or replace function private.create_deal_commission(p_deal public.deals)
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
    v_tier_amount + v_catch_up, 'pending', 'deal_signed',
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


-- The company received its client's payment: the commission becomes payable.
create function public.mark_deal_client_paid(p_deal_id uuid, p_paid_on date)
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
  if not private.can_write(v_commission.organization_id) then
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
grant execute on function public.mark_deal_client_paid(uuid, date) to authenticated;

-- Undo a client payment recorded by mistake (only while the commission is unpaid).
create function public.unmark_deal_client_paid(p_deal_id uuid)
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
  if not private.can_write(v_commission.organization_id) then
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
grant execute on function public.unmark_deal_client_paid(uuid) to authenticated;

create or replace function private.issue_commission_statement(
  p_organization_id uuid,
  p_partner_id uuid,
  p_period_month date,
  p_currency public.currency_code,
  p_method public.statement_payment_method,
  p_paid_on date,
  p_reference text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tz text := private.organization_timezone(p_organization_id);
  v_ids uuid[];
  v_total bigint;
  v_payment uuid := gen_random_uuid();
  v_statement uuid := gen_random_uuid();
  v_number text;
  v_content jsonb;
begin
  -- Serializes numbering per organization.
  perform 1 from public.organizations where id = p_organization_id for update;

  select array_agg(c.id order by c.created_at), sum(c.amount_minor - c.paid_amount_minor)
    into v_ids, v_total
    from public.commissions c
   where c.organization_id = p_organization_id
     and c.partner_id = p_partner_id
     and c.currency = p_currency
     and c.status in ('validated', 'payable', 'partially_paid')
     and c.amount_minor > c.paid_amount_minor
     and date_trunc('month', c.client_paid_on)::date = p_period_month;
  if v_ids is null or coalesce(v_total, 0) <= 0 then
    raise exception 'NOTHING_TO_PAY' using errcode = 'P0001';
  end if;
  perform 1 from public.commissions where id = any (v_ids) for update;

  v_number := 'RC-' || to_char(p_paid_on, 'YYYY') || '-' || lpad((
    select count(*) + 1 from public.commission_statements where organization_id = p_organization_id
  )::text, 4, '0');

  select jsonb_build_object(
           'company', jsonb_build_object(
             'name', o.name,
             'legal_name', s.legal_name,
             'address', s.legal_address,
             'registration_number', s.registration_number,
             'vat_number', s.vat_number
           ),
           'partner', jsonb_build_object(
             'display_name', p.display_name,
             'kind', p.kind,
             'registration_number', p.registration_number,
             'vat_number', p.vat_number,
             'address', nullif(concat_ws(', ', p.address_line, concat_ws(' ', p.postal_code, p.city)), ''),
             'email', p.email
           ),
           'lines', (
             select jsonb_agg(jsonb_build_object(
                      'deal_id', d.id,
                      'reference', d.reference,
                      'title', d.title,
                      'signed_on', (c.created_at at time zone v_tz)::date,
                      'client_paid_on', c.client_paid_on,
                      'base_amount_minor', c.base_amount_minor,
                      'amount_minor', c.amount_minor - c.paid_amount_minor
                    ) order by c.created_at)
               from public.commissions c
               join public.deals d on d.id = c.deal_id
              where c.id = any (v_ids)
           )
         )
    into v_content
    from public.organizations o
    join public.partners p on p.organization_id = o.id and p.id = p_partner_id
    left join public.organization_settings s on s.organization_id = o.id
   where o.id = p_organization_id;

  insert into public.payments (
    id, organization_id, partner_id, currency, amount_minor, paid_on, method, bank_reference, note, created_by)
  values (
    v_payment, p_organization_id, p_partner_id, p_currency, v_total, p_paid_on,
    case when p_method = 'stripe' then 'other' else 'bank_transfer' end::public.payment_method,
    nullif(trim(p_reference), ''), 'Relevé ' || v_number, (select auth.uid()));

  insert into public.payment_allocations (organization_id, payment_id, commission_id, currency, amount_minor)
  select p_organization_id, v_payment, c.id, c.currency, c.amount_minor - c.paid_amount_minor
    from public.commissions c where c.id = any (v_ids);

  insert into public.commission_statements (
    id, organization_id, partner_id, period_month, number, currency, total_minor, method,
    payment_id, paid_on, reference, content, created_by)
  values (
    v_statement, p_organization_id, p_partner_id, p_period_month, v_number, p_currency, v_total,
    p_method, v_payment, p_paid_on, nullif(trim(p_reference), ''), v_content, (select auth.uid()));

  insert into public.commission_statement_items (statement_id, organization_id, commission_id, amount_minor)
  select v_statement, p_organization_id, c.id, c.amount_minor - c.paid_amount_minor
    from public.commissions c where c.id = any (v_ids);

  update public.commissions
     set paid_amount_minor = amount_minor, status = 'paid'
   where id = any (v_ids);

  perform private.audit(
    p_organization_id, 'commission_statement.issued', 'commission_statement', v_statement,
    jsonb_build_object('number', v_number, 'method', p_method, 'total_minor', v_total));
  return v_statement;
end;
$$;


create or replace function public.organization_commission_dues(p_organization_id uuid)
returns table (
  partner_id uuid,
  partner_name text,
  period_month date,
  currency public.currency_code,
  deal_count integer,
  amount_minor bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.partner_id, p.display_name,
         date_trunc('month', c.client_paid_on)::date,
         c.currency, count(*)::integer, sum(c.amount_minor - c.paid_amount_minor)::bigint
    from public.commissions c
    join public.partners p on p.id = c.partner_id
   where c.organization_id = p_organization_id
     and private.has_permission(p_organization_id, 'commissions.read')
     and c.status in ('validated', 'payable', 'partially_paid')
     and c.amount_minor > c.paid_amount_minor
   group by 1, 2, 3, 4
   order by 3, 2;
$$;


create or replace function public.partner_deal_commission(p_deal_id uuid)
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
           'created_at', c.created_at,
           'client_paid_on', c.client_paid_on,
           'statement', (
             select jsonb_build_object('id', s.id, 'number', s.number,
                                       'period_month', s.period_month, 'paid_on', s.paid_on)
               from public.commission_statement_items i
               join public.commission_statements s on s.id = i.statement_id
              where i.commission_id = c.id
           )
         )
    from public.commissions c
   where c.deal_id = p_deal_id
     and c.status <> 'cancelled'
     and private.is_partner_user(c.partner_id);
$$;

