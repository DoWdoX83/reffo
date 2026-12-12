-- Payout mode via reffo: a single all-inclusive reffo service fee replaces the
-- pass-through Stripe rates. Per partner paid in the month: rate of the amount paid,
-- with a minimum; payment fees (Stripe) are included and no longer charged per debit.

alter table public.commission_fee_schedule
  drop column debit_fixed_minor,
  drop column partner_fixed_minor,
  add column partner_min_minor integer not null default 0 check (partner_min_minor >= 0);

-- 1 %, minimum 3.50 € per partner and month. New terms version: companies accept
-- the new fees.
update public.commission_fee_schedule
   set terms_version = '2026-12-12.2', partner_rate_bps = 100, partner_min_minor = 350;

create or replace function private.commission_collection_fee(p_partner_amounts bigint[])
returns bigint
language sql
stable
set search_path = ''
as $$
  select coalesce((
           select sum(greatest(s.partner_min_minor, ceil(a * s.partner_rate_bps / 10000.0)))::bigint
             from unnest(p_partner_amounts) as a), 0)
    from public.commission_fee_schedule s;
$$;
