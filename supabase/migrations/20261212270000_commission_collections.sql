-- reffo. — commissions paid via reffo (Stripe Connect).
--
-- The company signs a SEPA mandate dedicated to commissions. Once a month, for each past
-- month with collected commissions, reffo debits the company (commissions + payment fees)
-- in one SEPA payment; when it succeeds, each partner receives a Stripe transfer to its
-- Express account and an acquitted statement is issued (method 'stripe').
-- Everything here is written by the API with the service role.

-- Off-platform statements keep their behaviour; the new optional list restricts a
-- statement to the commissions actually collected.
drop function private.issue_commission_statement(
  uuid, uuid, date, public.currency_code, public.statement_payment_method, date, text);

create function private.issue_commission_statement(
  p_organization_id uuid,
  p_partner_id uuid,
  p_period_month date,
  p_currency public.currency_code,
  p_method public.statement_payment_method,
  p_paid_on date,
  p_reference text,
  p_commission_ids uuid[] default null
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
     and date_trunc('month', c.client_paid_on)::date = p_period_month
     and (p_commission_ids is null or c.id = any (p_commission_ids));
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


create table public.commission_debit_mandates (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  stripe_payment_method_id text not null check (stripe_payment_method_id ~ '^pm_[A-Za-z0-9]+$'),
  stripe_mandate_id text check (stripe_mandate_id is null or stripe_mandate_id ~ '^mandate_[A-Za-z0-9]+$'),
  bank_name text,
  bank_last4 text check (bank_last4 is null or bank_last4 ~ '^[0-9]{4}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger commission_debit_mandates_updated_at before update on public.commission_debit_mandates
  for each row execute function private.set_updated_at();
alter table public.commission_debit_mandates enable row level security;
create policy commission_debit_mandates_read on public.commission_debit_mandates for select to authenticated
  using (private.has_permission(organization_id, 'payments.read'));
revoke insert, update, delete on public.commission_debit_mandates from anon, authenticated;

create type public.commission_collection_status as enum ('processing', 'succeeded', 'failed');

create table public.commission_collections (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  period_month date not null check (extract(day from period_month) = 1),
  currency public.currency_code not null,
  commissions_minor bigint not null check (commissions_minor > 0),
  fee_minor bigint not null check (fee_minor >= 0),
  total_minor bigint generated always as (commissions_minor + fee_minor) stored,
  status public.commission_collection_status not null default 'processing',
  stripe_payment_intent_id text unique check (stripe_payment_intent_id is null or stripe_payment_intent_id ~ '^pi_[A-Za-z0-9]+$'),
  failure_reason text check (failure_reason is null or char_length(failure_reason) <= 500),
  created_at timestamptz not null default now(),
  settled_at timestamptz
);
create index commission_collections_org_idx on public.commission_collections (organization_id, created_at desc);
alter table public.commission_collections enable row level security;
create policy commission_collections_read on public.commission_collections for select to authenticated
  using (private.has_permission(organization_id, 'payments.read'));
revoke insert, update, delete on public.commission_collections from anon, authenticated;

create table public.commission_collection_items (
  collection_id uuid not null references public.commission_collections (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete restrict,
  commission_id uuid not null references public.commissions (id) on delete restrict,
  partner_id uuid not null references public.partners (id) on delete restrict,
  destination_account text not null check (destination_account ~ '^acct_[A-Za-z0-9]+$'),
  amount_minor bigint not null check (amount_minor > 0),
  transfer_id text check (transfer_id is null or transfer_id ~ '^tr_[A-Za-z0-9]+$'),
  primary key (collection_id, commission_id)
);
create index commission_collection_items_partner_idx on public.commission_collection_items (collection_id, partner_id);
alter table public.commission_collection_items enable row level security;
create policy commission_collection_items_read on public.commission_collection_items for select to authenticated
  using (private.has_permission(organization_id, 'payments.read'));
revoke insert, update, delete on public.commission_collection_items from anon, authenticated;

-- Commission currently being collected (cleared when the debit fails).
alter table public.commissions
  add column collection_id uuid references public.commission_collections (id) on delete set null;
create index commissions_collection_idx on public.commissions (collection_id) where collection_id is not null;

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
  if not private.can_write(v_commission.organization_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY' using errcode = 'P0001';
  end if;
  if v_commission.status <> 'payable' or v_commission.paid_amount_minor > 0
     or v_commission.collection_id is not null then
    raise exception 'COMMISSION_NOT_PENDING' using errcode = 'P0001';
  end if;

  update public.commissions
     set status = 'pending', client_paid_on = null
   where id = v_commission.id;
  perform private.audit(
    v_commission.organization_id, 'commission.client_paid_undone', 'commission', v_commission.id, '{}'::jsonb);
end;
$$;


-- Via reffo is now available (the choice stays final).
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


-- Stripe account receiving a partner's commissions: an active member with an active
-- payout account, the owner first.
create function private.partner_destination_account(p_partner_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select a.stripe_account_id
    from public.partner_members pm
    join public.payout_accounts a on a.user_id = pm.user_id
   where pm.partner_id = p_partner_id
     and pm.revoked_at is null
     and a.payouts_enabled and a.transfers_active
   order by (pm.role = 'owner') desc, pm.created_at
   limit 1;
$$;

-- Commissions ready to be debited: collected in a past month, not yet in a collection,
-- of a company paying via reffo with a mandate, and a partner able to receive transfers.
create function private.collectable_commissions()
returns table (
  commission_id uuid,
  organization_id uuid,
  partner_id uuid,
  currency public.currency_code,
  period_month date,
  amount_minor bigint,
  destination_account text
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.organization_id, c.partner_id, c.currency,
         date_trunc('month', c.client_paid_on)::date,
         c.amount_minor - c.paid_amount_minor,
         private.partner_destination_account(c.partner_id)
    from public.commissions c
    join public.organizations o on o.id = c.organization_id
    join public.commission_debit_mandates m on m.organization_id = o.id
   where o.commission_payout_mode = 'stripe_connect'
     and o.status = 'active'
     and c.status in ('validated', 'payable', 'partially_paid')
     and c.amount_minor > c.paid_amount_minor
     and c.collection_id is null
     and c.client_paid_on is not null
     and date_trunc('month', c.client_paid_on)::date
         < date_trunc('month', now() at time zone private.organization_timezone(o.id))::date
     and private.partner_destination_account(c.partner_id) is not null;
$$;

/*
 * Payment fees charged to the company on top of the commissions (Stripe, Dec. 2026):
 * SEPA debit 0.35 € per debit; per partner and month, Connect active account 2 € and
 * payout 0.25 % + 0.10 €. Keep in sync with `collectionFeeMinor` (@reffo/utils).
 */
create function private.commission_collection_fee(p_partner_amounts bigint[])
returns bigint
language sql
immutable
set search_path = ''
as $$
  select 35 + coalesce(sum(210 + ceil(a * 0.0025)::bigint), 0)
    from unnest(p_partner_amounts) as a;
$$;

-- (organization, month, currency) groups to debit now.
create function public.commission_collection_candidates()
returns table (organization_id uuid, period_month date, currency public.currency_code)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct organization_id, period_month, currency
    from private.collectable_commissions()
   order by organization_id, period_month;
$$;

-- Freezes one debit: the collection, its items, and the commissions it locks.
-- Returns null when nothing is collectable for this group.
create function public.create_commission_collection(
  p_organization_id uuid,
  p_period_month date,
  p_currency public.currency_code
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := gen_random_uuid();
  v_ids uuid[];
  v_total bigint;
  v_partner_amounts bigint[];
begin
  perform 1 from public.organizations where id = p_organization_id for update;

  select array_agg(c.commission_id), sum(c.amount_minor) into v_ids, v_total
    from private.collectable_commissions() c
   where c.organization_id = p_organization_id
     and c.period_month = p_period_month
     and c.currency = p_currency;
  if v_ids is null or coalesce(v_total, 0) <= 0 then
    return null;
  end if;
  perform 1 from public.commissions where id = any (v_ids) for update;

  select array_agg(t.amount) into v_partner_amounts
    from (select sum(c.amount_minor) as amount
            from private.collectable_commissions() c
           where c.commission_id = any (v_ids)
           group by c.partner_id) t;

  insert into public.commission_collections (
    id, organization_id, period_month, currency, commissions_minor, fee_minor)
  values (
    v_id, p_organization_id, p_period_month, p_currency, v_total,
    private.commission_collection_fee(v_partner_amounts));

  insert into public.commission_collection_items (
    collection_id, organization_id, commission_id, partner_id, destination_account, amount_minor)
  select v_id, p_organization_id, c.commission_id, c.partner_id, c.destination_account, c.amount_minor
    from private.collectable_commissions() c
   where c.commission_id = any (v_ids);

  update public.commissions set collection_id = v_id where id = any (v_ids);

  perform private.audit(
    p_organization_id, 'commission_collection.created', 'commission_collection', v_id,
    jsonb_build_object('period_month', p_period_month, 'commissions_minor', v_total));
  return v_id;
end;
$$;

-- The debit failed (or could not be created): commissions are released for a later try.
create function public.fail_commission_collection(p_collection_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_collection public.commission_collections;
begin
  select * into v_collection from public.commission_collections
   where id = p_collection_id for update;
  if not found or v_collection.status <> 'processing' then
    return;
  end if;
  update public.commission_collections
     set status = 'failed', failure_reason = left(p_reason, 500), settled_at = now()
   where id = p_collection_id;
  update public.commissions set collection_id = null where collection_id = p_collection_id;
  perform private.audit(
    v_collection.organization_id, 'commission_collection.failed', 'commission_collection',
    p_collection_id, jsonb_build_object('reason', left(p_reason, 500)));
end;
$$;

-- The debit succeeded.
create function public.succeed_commission_collection(p_collection_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_collection public.commission_collections;
begin
  select * into v_collection from public.commission_collections
   where id = p_collection_id for update;
  if not found or v_collection.status <> 'processing' then
    return;
  end if;
  update public.commission_collections
     set status = 'succeeded', settled_at = now()
   where id = p_collection_id;
  perform private.audit(
    v_collection.organization_id, 'commission_collection.succeeded', 'commission_collection',
    p_collection_id, '{}'::jsonb);
end;
$$;

-- A partner's share was transferred: issues its acquitted statement (idempotent).
create function public.settle_commission_collection_partner(
  p_collection_id uuid,
  p_partner_id uuid,
  p_transfer_id text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_collection public.commission_collections;
  v_ids uuid[];
  v_existing uuid;
begin
  select * into v_collection from public.commission_collections
   where id = p_collection_id for update;
  if not found or v_collection.status <> 'succeeded' then
    raise exception 'INVALID_STATE: collection not succeeded' using errcode = 'P0001';
  end if;

  select s.id into v_existing
    from public.commission_collection_items i
    join public.commission_statement_items si on si.commission_id = i.commission_id
    join public.commission_statements s on s.id = si.statement_id
   where i.collection_id = p_collection_id and i.partner_id = p_partner_id
   limit 1;
  if v_existing is not null then
    return v_existing;
  end if;

  select array_agg(commission_id) into v_ids
    from public.commission_collection_items
   where collection_id = p_collection_id and partner_id = p_partner_id;
  if v_ids is null then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  update public.commission_collection_items set transfer_id = p_transfer_id
   where collection_id = p_collection_id and partner_id = p_partner_id;

  return private.issue_commission_statement(
    v_collection.organization_id, p_partner_id, v_collection.period_month, v_collection.currency,
    'stripe', (now() at time zone private.organization_timezone(v_collection.organization_id))::date,
    p_transfer_id, v_ids);
end;
$$;

revoke execute on function public.commission_collection_candidates() from public, anon, authenticated;
revoke execute on function public.create_commission_collection(uuid, date, public.currency_code) from public, anon, authenticated;
revoke execute on function public.fail_commission_collection(uuid, text) from public, anon, authenticated;
revoke execute on function public.succeed_commission_collection(uuid) from public, anon, authenticated;
revoke execute on function public.settle_commission_collection_partner(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.commission_collection_candidates() to service_role;
grant execute on function public.create_commission_collection(uuid, date, public.currency_code) to service_role;
grant execute on function public.fail_commission_collection(uuid, text) to service_role;
grant execute on function public.succeed_commission_collection(uuid) to service_role;
grant execute on function public.settle_commission_collection_partner(uuid, uuid, text) to service_role;
