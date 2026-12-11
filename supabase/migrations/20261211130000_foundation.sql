-- reffo. — foundation: schemas, extensions, enums, shared helpers.
--
-- Conventions
--   * public  : business tables exposed to the Data API, always protected by RLS.
--   * private : helper functions and internal tables, never exposed to the Data API.
--   * Monetary amounts are bigint in ISO 4217 minor units (cents / centimes).
--   * Every tenant-owned table carries organization_id and uses composite foreign keys
--     (organization_id, <fk>) so rows from different organizations can never be linked.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

create extension if not exists citext with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.organization_status as enum ('active', 'suspended', 'closed');
create type public.member_status as enum ('active', 'suspended');
create type public.partner_kind as enum ('individual', 'company');
create type public.partner_status as enum ('draft', 'invited', 'active', 'archived');
create type public.partner_member_role as enum ('owner', 'member');
create type public.invitation_kind as enum ('member', 'partner');
create type public.invitation_status as enum ('pending', 'accepted', 'revoked', 'expired');
create type public.stage_category as enum ('new', 'in_progress', 'won', 'completed', 'lost');
create type public.deal_source as enum ('company', 'partner');
create type public.content_visibility as enum ('internal', 'shared');
create type public.commission_basis as enum ('fixed', 'revenue_percentage', 'margin_percentage', 'custom');
create type public.commission_trigger as enum ('deal_signed', 'deal_completed', 'client_paid', 'manual', 'specific_date');
create type public.commission_status as enum (
  'forecast', 'pending', 'to_validate', 'validated', 'payable', 'partially_paid', 'paid', 'cancelled'
);
create type public.payment_method as enum ('bank_transfer', 'check', 'cash', 'other');
create type public.payment_status as enum ('recorded', 'reversed');
create type public.subscription_status as enum (
  'trialing', 'active', 'past_due', 'unpaid', 'canceled', 'incomplete', 'incomplete_expired', 'paused'
);
create type public.billing_interval as enum ('month', 'year');
create type public.override_kind as enum ('trial_extension', 'complimentary_license', 'limit_override');
create type public.outbox_status as enum ('pending', 'processing', 'sent', 'failed', 'dead');
create type public.webhook_status as enum ('received', 'processed', 'failed', 'ignored');

-- ---------------------------------------------------------------------------
-- Domains
-- ---------------------------------------------------------------------------
-- Supported currencies. Adding one is an explicit migration (amounts in different
-- currencies are never summed without an explicit conversion mechanism).
create domain public.currency_code as text check (value in ('EUR', 'CHF'));
create domain public.locale_code as text check (value in ('fr', 'en', 'de', 'it'));
create domain public.hex_color as text check (value ~ '^#[0-9A-Fa-f]{6}$');

-- ---------------------------------------------------------------------------
-- Shared trigger helpers
-- ---------------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Rejects UPDATE/DELETE on append-only tables (financial history, rule versions, audit).
create or replace function private.forbid_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'IMMUTABLE_RECORD: % rows cannot be modified or deleted', tg_table_name
    using errcode = 'P0001';
end;
$$;

-- Default privileges.
--   public  : functions are not executable by anon unless explicitly granted.
--   private : helpers are callable by authenticated (RLS policies run as the caller)
--             but the schema is never exposed to the Data API.
alter default privileges in schema public revoke execute on functions from public, anon;
alter default privileges in schema private revoke execute on functions from public, anon;
alter default privileges in schema private grant execute on functions to authenticated, service_role;
revoke execute on all functions in schema private from public, anon;
-- anon (unauthenticated) never reads or writes business tables.
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
grant execute on all functions in schema private to authenticated, service_role;
