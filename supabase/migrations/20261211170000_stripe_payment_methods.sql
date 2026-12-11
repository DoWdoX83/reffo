-- reffo. — Stripe payment method configuration used by Checkout (SEPA Direct Debit only).
-- Set by `pnpm stripe:sync-plan`.

alter table public.plans
  add column stripe_payment_method_configuration_id text check (
    stripe_payment_method_configuration_id is null
    or stripe_payment_method_configuration_id ~ '^pmc_[A-Za-z0-9]+$'
  );
