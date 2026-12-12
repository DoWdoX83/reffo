-- reffo. — partner payout accounts (Stripe Connect Express).
--
-- One connected account per user: a partner working with several companies is paid
-- on the same account. Rows mirror the Stripe account state and are written by the
-- API with the service role only (after authenticating the user).

create table public.payout_accounts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  stripe_account_id text not null unique check (stripe_account_id ~ '^acct_[A-Za-z0-9]+$'),
  country text not null default 'FR' check (country ~ '^[A-Z]{2}$'),
  details_submitted boolean not null default false,
  payouts_enabled boolean not null default false,
  transfers_active boolean not null default false,
  requirements_due text[] not null default '{}',
  disabled_reason text,
  bank_name text,
  bank_last4 text check (bank_last4 is null or bank_last4 ~ '^[0-9]{4}$'),
  default_currency text,
  synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger payout_accounts_updated_at before update on public.payout_accounts
  for each row execute function private.set_updated_at();

alter table public.payout_accounts enable row level security;

create policy payout_accounts_self_read on public.payout_accounts for select to authenticated
  using (user_id = (select auth.uid()));

revoke insert, update, delete on public.payout_accounts from anon, authenticated;
