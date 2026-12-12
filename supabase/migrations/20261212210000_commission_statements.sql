-- reffo. — monthly commission statements.
--
-- Commissions are paid once a month, per company × partner × month of signature (in the
-- organization's timezone). Paying a month issues an immutable statement: a numbered
-- receipt proving the company paid the partner, with the deals it covers frozen in
-- `content`. Off-platform, the company marks the month as paid; through reffo, the
-- monthly Stripe collection issues it (method 'stripe').
--
-- Replaces the per-deal "mark as paid with a proof" flow.

drop function public.record_commission_payment(uuid, uuid, date, text, text, text, text, bigint);
drop function public.deal_commission_payment(uuid);

create type public.statement_payment_method as enum ('off_platform', 'stripe');

create table public.commission_statements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  partner_id uuid not null,
  period_month date not null check (extract(day from period_month) = 1),
  number text not null check (char_length(number) between 1 and 40),
  currency public.currency_code not null,
  total_minor bigint not null check (total_minor > 0),
  method public.statement_payment_method not null,
  payment_id uuid not null unique,
  paid_on date not null,
  reference text check (char_length(reference) <= 140),
  content jsonb not null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, number),
  foreign key (organization_id, partner_id) references public.partners (organization_id, id) on delete restrict,
  foreign key (organization_id, payment_id) references public.payments (organization_id, id) on delete restrict
);
create index commission_statements_org_month_idx on public.commission_statements (organization_id, period_month desc);
create index commission_statements_partner_month_idx on public.commission_statements (partner_id, period_month desc);
create trigger commission_statements_immutable before update or delete on public.commission_statements
  for each row execute function private.forbid_mutation();

create table public.commission_statement_items (
  statement_id uuid not null,
  organization_id uuid not null,
  commission_id uuid not null unique,
  amount_minor bigint not null check (amount_minor > 0),
  primary key (statement_id, commission_id),
  foreign key (organization_id, statement_id)
    references public.commission_statements (organization_id, id) on delete restrict,
  foreign key (organization_id, commission_id)
    references public.commissions (organization_id, id) on delete restrict
);
create trigger commission_statement_items_immutable before update or delete on public.commission_statement_items
  for each row execute function private.forbid_mutation();

alter table public.commission_statements enable row level security;
alter table public.commission_statement_items enable row level security;
create policy commission_statements_read on public.commission_statements for select to authenticated
  using (private.has_permission(organization_id, 'payments.read'));
create policy commission_statement_items_read on public.commission_statement_items for select to authenticated
  using (private.has_permission(organization_id, 'payments.read'));
revoke insert, update, delete on public.commission_statements, public.commission_statement_items
  from authenticated;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create function private.organization_timezone(p_organization_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select timezone from public.organization_settings where organization_id = p_organization_id),
    'Europe/Paris'
  );
$$;

-- First day of the month a commission was created (= its deal was signed).
create function private.commission_month(p_created_at timestamptz, p_timezone text)
returns date
language sql
stable
as $$
  select date_trunc('month', p_created_at at time zone p_timezone)::date;
$$;

-- Issues the statement of a month for one partner: pays every open commission of the
-- deals signed that month. Callers check permissions and the payout mode.
create function private.issue_commission_statement(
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
     and private.commission_month(c.created_at, v_tz) = p_period_month;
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

-- ---------------------------------------------------------------------------
-- Company
-- ---------------------------------------------------------------------------

-- Off-platform: the company paid a partner's month itself and marks it as paid.
create function public.pay_commission_statement(
  p_organization_id uuid,
  p_partner_id uuid,
  p_period_month date,
  p_currency public.currency_code,
  p_paid_on date,
  p_reference text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.has_permission(p_organization_id, 'payments.create') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if not private.can_write(p_organization_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY' using errcode = 'P0001';
  end if;
  if (select commission_payout_mode from public.organizations where id = p_organization_id)
       is distinct from 'off_platform' then
    raise exception 'PAYOUT_MODE_REQUIRED' using errcode = 'P0001';
  end if;
  if p_paid_on is null or p_paid_on > current_date + 1 or p_paid_on < current_date - 3650 then
    raise exception 'VALIDATION_ERROR: paid_on' using errcode = 'P0001';
  end if;
  if p_period_month is null or extract(day from p_period_month) <> 1 then
    raise exception 'VALIDATION_ERROR: period_month' using errcode = 'P0001';
  end if;
  return private.issue_commission_statement(
    p_organization_id, p_partner_id, p_period_month, p_currency, 'off_platform', p_paid_on, p_reference);
end;
$$;
grant execute on function public.pay_commission_statement(uuid, uuid, date, public.currency_code, date, text)
  to authenticated;

-- Amounts still to pay, per partner × month of signature.
create function public.organization_commission_dues(p_organization_id uuid)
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
         private.commission_month(c.created_at, private.organization_timezone(c.organization_id)),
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
grant execute on function public.organization_commission_dues(uuid) to authenticated;

-- Statement that paid a deal's commission (company side, `payments.read`).
create function public.deal_commission_statement(p_deal_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('id', s.id, 'number', s.number, 'period_month', s.period_month, 'paid_on', s.paid_on)
    from public.commissions c
    join public.commission_statement_items i on i.commission_id = c.id
    join public.commission_statements s on s.id = i.statement_id
   where c.deal_id = p_deal_id
     and c.status <> 'cancelled'
     and private.has_permission(c.organization_id, 'payments.read');
$$;
grant execute on function public.deal_commission_statement(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Partner
-- ---------------------------------------------------------------------------

drop function private.commission_payment(uuid);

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

create function public.partner_commission_statements()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', s.id,
           'number', s.number,
           'organization_id', s.organization_id,
           'organization_name', o.name,
           'period_month', s.period_month,
           'currency', s.currency,
           'total_minor', s.total_minor,
           'method', s.method,
           'paid_on', s.paid_on,
           'deal_count', jsonb_array_length(s.content -> 'lines')
         ) order by s.period_month desc, s.created_at desc), '[]'::jsonb)
    from public.commission_statements s
    join public.organizations o on o.id = s.organization_id
   where private.is_partner_user(s.partner_id);
$$;
grant execute on function public.partner_commission_statements() to authenticated;

create function public.partner_commission_statement(p_statement_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
           'id', s.id,
           'number', s.number,
           'organization_id', s.organization_id,
           'organization_name', o.name,
           'period_month', s.period_month,
           'currency', s.currency,
           'total_minor', s.total_minor,
           'method', s.method,
           'paid_on', s.paid_on,
           'reference', s.reference,
           'created_at', s.created_at,
           'content', s.content
         )
    from public.commission_statements s
    join public.organizations o on o.id = s.organization_id
   where s.id = p_statement_id
     and private.is_partner_user(s.partner_id);
$$;
grant execute on function public.partner_commission_statement(uuid) to authenticated;
