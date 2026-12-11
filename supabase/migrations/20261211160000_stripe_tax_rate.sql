-- reffo. — fixed VAT applied by Stripe Billing (a Stripe Tax Rate, not Stripe Tax).
-- Set by `pnpm stripe:sync-plan`, together with the Stripe product and price ids.

alter table public.plans
  add column stripe_tax_rate_id text check (stripe_tax_rate_id is null or stripe_tax_rate_id ~ '^txr_[A-Za-z0-9]+$');
