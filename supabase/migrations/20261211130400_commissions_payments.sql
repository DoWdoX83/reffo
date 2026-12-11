-- reffo. — commission rules (versioned), commissions, adjustments, payments, allocations.
--
-- Financial invariants
--   * Amounts: bigint minor units + ISO 4217 currency. Never floats.
--   * Percentages: numeric(7,4) (exact decimal). Rounding: half away from zero to the
--     minor unit (PostgreSQL round(numeric)), applied once on the final amount.
--   * Rule versions, adjustments, allocations and status history are append-only.
--   * Authenticated users never write these tables directly: every change goes through
--     SECURITY DEFINER functions that check permissions, lock rows and keep totals consistent.

create table public.commission_rules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  name text not null check (char_length(trim(name)) between 1 and 120),
  description text check (char_length(description) <= 500),
  -- Scope. Both null = organization default rule.
  partner_id uuid,
  deal_type_id uuid,
  current_version_id uuid,
  archived_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  foreign key (organization_id, partner_id) references public.partners (organization_id, id) on delete restrict,
  foreign key (organization_id, deal_type_id) references public.deal_types (organization_id, id) on delete restrict
);
-- At most one active rule per scope -> deterministic resolution.
create unique index commission_rules_scope_uniq on public.commission_rules (
  organization_id,
  coalesce(partner_id, '00000000-0000-0000-0000-000000000000'::uuid),
  coalesce(deal_type_id, '00000000-0000-0000-0000-000000000000'::uuid)
) where archived_at is null;
create trigger commission_rules_updated_at before update on public.commission_rules
  for each row execute function private.set_updated_at();

create table public.commission_rule_versions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  rule_id uuid not null,
  version integer not null check (version >= 1),
  basis public.commission_basis not null,
  currency public.currency_code,
  fixed_amount_minor bigint check (fixed_amount_minor >= 0),
  rate_percent numeric(7, 4) check (rate_percent > 0 and rate_percent <= 100),
  min_amount_minor bigint check (min_amount_minor >= 0),
  max_amount_minor bigint check (max_amount_minor >= 0),
  trigger public.commission_trigger not null,
  payment_delay_days integer not null default 0 check (payment_delay_days between 0 and 365),
  due_date date,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (rule_id, version),
  foreign key (organization_id, rule_id) references public.commission_rules (organization_id, id) on delete restrict,
  check (
    (basis = 'fixed' and fixed_amount_minor is not null and currency is not null and rate_percent is null)
    or (basis in ('revenue_percentage', 'margin_percentage') and rate_percent is not null and fixed_amount_minor is null)
    or (basis = 'custom' and fixed_amount_minor is null and rate_percent is null)
  ),
  check ((trigger = 'specific_date') = (due_date is not null)),
  check (min_amount_minor is null or max_amount_minor is null or min_amount_minor <= max_amount_minor)
);
create trigger commission_rule_versions_immutable before update or delete on public.commission_rule_versions
  for each row execute function private.forbid_mutation();

alter table public.commission_rules
  add constraint commission_rules_current_version_fk
  foreign key (organization_id, current_version_id)
  references public.commission_rule_versions (organization_id, id) on delete restrict
  deferrable initially deferred;

-- The rule version applied to a deal is frozen on the deal itself.
alter table public.deals add column commission_rule_version_id uuid;
alter table public.deals
  add constraint deals_commission_rule_version_fk
  foreign key (organization_id, commission_rule_version_id)
  references public.commission_rule_versions (organization_id, id) on delete restrict;

create table public.commissions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  deal_id uuid not null,
  partner_id uuid not null,
  rule_version_id uuid,
  currency public.currency_code not null,
  -- Amount the computation was based on (revenue, margin, or null for fixed/custom).
  base_amount_minor bigint check (base_amount_minor >= 0),
  computed_amount_minor bigint not null default 0 check (computed_amount_minor >= 0),
  adjustments_total_minor bigint not null default 0,
  amount_minor bigint generated always as (computed_amount_minor + adjustments_total_minor) stored,
  paid_amount_minor bigint not null default 0 check (paid_amount_minor >= 0),
  status public.commission_status not null default 'forecast',
  trigger public.commission_trigger,
  due_date date,
  calculation jsonb not null default '{}'::jsonb,
  validated_at timestamptz,
  validated_by uuid references auth.users (id) on delete set null,
  cancelled_at timestamptz,
  cancelled_by uuid references auth.users (id) on delete set null,
  cancel_reason text check (char_length(cancel_reason) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, id, currency),
  foreign key (organization_id, deal_id, partner_id)
    references public.deals (organization_id, id, partner_id) on delete restrict,
  foreign key (organization_id, rule_version_id)
    references public.commission_rule_versions (organization_id, id) on delete restrict,
  check (computed_amount_minor + adjustments_total_minor >= 0),
  check (paid_amount_minor <= computed_amount_minor + adjustments_total_minor),
  check ((status = 'cancelled') = (cancelled_at is not null)),
  check (status <> 'cancelled' or paid_amount_minor = 0),
  check (status <> 'paid' or paid_amount_minor = computed_amount_minor + adjustments_total_minor)
);
-- One live commission per deal.
create unique index commissions_one_live_per_deal on public.commissions (deal_id) where status <> 'cancelled';
create index commissions_org_status_idx on public.commissions (organization_id, status);
create index commissions_org_partner_idx on public.commissions (organization_id, partner_id, status);
create index commissions_due_idx on public.commissions (organization_id, due_date)
  where status in ('validated', 'payable', 'partially_paid');
create trigger commissions_updated_at before update on public.commissions
  for each row execute function private.set_updated_at();

create table public.commission_adjustments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  commission_id uuid not null,
  amount_minor bigint not null check (amount_minor <> 0),
  reason text not null check (char_length(trim(reason)) between 3 and 1000),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (organization_id, commission_id) references public.commissions (organization_id, id) on delete restrict
);
create index commission_adjustments_commission_idx on public.commission_adjustments (commission_id);
create trigger commission_adjustments_immutable before update or delete on public.commission_adjustments
  for each row execute function private.forbid_mutation();

create table public.commission_status_history (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  commission_id uuid not null,
  from_status public.commission_status,
  to_status public.commission_status not null,
  reason text check (char_length(reason) <= 1000),
  changed_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (organization_id, commission_id) references public.commissions (organization_id, id) on delete restrict
);
create index commission_status_history_commission_idx on public.commission_status_history (commission_id, created_at);
create trigger commission_status_history_immutable before update or delete on public.commission_status_history
  for each row execute function private.forbid_mutation();

create or replace function private.record_commission_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.commission_status_history (organization_id, commission_id, from_status, to_status, reason, changed_by)
    values (
      new.organization_id, new.id,
      case when tg_op = 'UPDATE' then old.status end,
      new.status,
      case when new.status = 'cancelled' then new.cancel_reason end,
      (select auth.uid())
    );
  end if;
  return null;
end;
$$;
create trigger commissions_record_status after insert or update of status on public.commissions
  for each row execute function private.record_commission_status_change();

-- ---------------------------------------------------------------------------
-- Payments (recorded only — reffo never holds or transfers funds)
-- ---------------------------------------------------------------------------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  partner_id uuid not null,
  currency public.currency_code not null,
  amount_minor bigint not null check (amount_minor > 0),
  paid_on date not null,
  method public.payment_method not null default 'bank_transfer',
  bank_reference text check (char_length(bank_reference) <= 140),
  note text check (char_length(note) <= 1000),
  status public.payment_status not null default 'recorded',
  reversed_at timestamptz,
  reversed_by uuid references auth.users (id) on delete set null,
  reversal_reason text check (char_length(reversal_reason) <= 1000),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (organization_id, id, currency),
  foreign key (organization_id, partner_id) references public.partners (organization_id, id) on delete restrict,
  check ((status = 'reversed') = (reversed_at is not null and reversal_reason is not null))
);
create index payments_org_paid_on_idx on public.payments (organization_id, paid_on desc);
create index payments_org_partner_idx on public.payments (organization_id, partner_id, paid_on desc);

-- Allocation currency must match both the payment and the commission (composite FKs).
create table public.payment_allocations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  payment_id uuid not null,
  commission_id uuid not null,
  currency public.currency_code not null,
  amount_minor bigint not null check (amount_minor > 0),
  created_at timestamptz not null default now(),
  unique (payment_id, commission_id),
  foreign key (organization_id, payment_id, currency)
    references public.payments (organization_id, id, currency) on delete restrict,
  foreign key (organization_id, commission_id, currency)
    references public.commissions (organization_id, id, currency) on delete restrict
);
create index payment_allocations_commission_idx on public.payment_allocations (commission_id);
create trigger payment_allocations_immutable before update or delete on public.payment_allocations
  for each row execute function private.forbid_mutation();

create table public.payment_documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  payment_id uuid not null,
  uploaded_by uuid references auth.users (id) on delete set null,
  storage_path text not null unique,
  file_name text not null check (char_length(file_name) between 1 and 200),
  mime_type text not null check (char_length(mime_type) <= 100),
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 10485760),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (organization_id, payment_id) references public.payments (organization_id, id) on delete restrict,
  check (storage_path like organization_id::text || '/' || payment_id::text || '/%')
);

-- ---------------------------------------------------------------------------
-- RLS — read only for staff; partner access goes through portal projections.
-- ---------------------------------------------------------------------------
alter table public.commission_rules enable row level security;
alter table public.commission_rule_versions enable row level security;
alter table public.commissions enable row level security;
alter table public.commission_adjustments enable row level security;
alter table public.commission_status_history enable row level security;
alter table public.payments enable row level security;
alter table public.payment_allocations enable row level security;
alter table public.payment_documents enable row level security;

create policy commission_rules_read on public.commission_rules for select to authenticated
  using (private.has_permission(organization_id, 'commission_rules.read'));
create policy commission_rule_versions_read on public.commission_rule_versions for select to authenticated
  using (private.has_permission(organization_id, 'commission_rules.read'));
create policy commissions_read on public.commissions for select to authenticated
  using (private.has_permission(organization_id, 'commissions.read'));
create policy commission_adjustments_read on public.commission_adjustments for select to authenticated
  using (private.has_permission(organization_id, 'commissions.read'));
create policy commission_status_history_read on public.commission_status_history for select to authenticated
  using (private.has_permission(organization_id, 'commissions.read'));
create policy payments_read on public.payments for select to authenticated
  using (private.has_permission(organization_id, 'payments.read'));
create policy payment_allocations_read on public.payment_allocations for select to authenticated
  using (private.has_permission(organization_id, 'payments.read'));
create policy payment_documents_read on public.payment_documents for select to authenticated
  using (deleted_at is null and private.has_permission(organization_id, 'payments.read'));

revoke insert, update, delete on
  public.commission_rules, public.commission_rule_versions, public.commissions,
  public.commission_adjustments, public.commission_status_history,
  public.payments, public.payment_allocations, public.payment_documents
from authenticated;
