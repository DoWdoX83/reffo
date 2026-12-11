-- reffo. — plans, subscriptions, entitlements, notifications, audit, webhooks,
-- idempotency, outbox, feature flags, distributed rate limiting.

-- ---------------------------------------------------------------------------
-- Plans: centralized, editable commercial configuration (no hard-coded prices).
-- ---------------------------------------------------------------------------
create table public.plans (
  id text primary key check (id ~ '^[a-z][a-z0-9_]{1,31}$'),
  name text not null,
  currency public.currency_code not null default 'EUR',
  monthly_price_minor bigint not null check (monthly_price_minor >= 0),
  yearly_price_minor bigint not null check (yearly_price_minor >= 0),
  -- null = unlimited
  max_active_partners integer check (max_active_partners >= 0),
  max_internal_members integer check (max_internal_members >= 1),
  features text[] not null default '{}',
  trial_days integer not null default 14 check (trial_days between 0 and 90),
  stripe_product_id text,
  stripe_price_monthly_id text,
  stripe_price_yearly_id text,
  is_public boolean not null default true,
  is_active boolean not null default true,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger plans_updated_at before update on public.plans
  for each row execute function private.set_updated_at();

-- Initial commercial parameters (prices excl. VAT). Editable from the admin app.
-- Only implemented features are listed.
insert into public.plans (id, name, monthly_price_minor, yearly_price_minor, max_active_partners, max_internal_members, features, position) values
  ('starter', 'Starter', 2900, 29000, 10, 1, array['deals', 'commissions', 'payments'], 1),
  ('business', 'Business', 5900, 59000, null, 5, array['deals', 'commissions', 'payments', 'customization', 'exports', 'advanced_analytics'], 2),
  ('enterprise', 'Enterprise', 12900, 129000, null, null, array['deals', 'commissions', 'payments', 'customization', 'exports', 'advanced_analytics', 'priority_support'], 3);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null unique references public.organizations (id) on delete restrict,
  plan_id text not null references public.plans (id),
  status public.subscription_status not null,
  billing_interval public.billing_interval,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  trial_ends_at timestamptz,
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  canceled_at timestamptz,
  grace_period_ends_at timestamptz,
  -- Stripe event ordering guard: events older than this are ignored.
  stripe_event_created_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index subscriptions_status_idx on public.subscriptions (status);
create trigger subscriptions_updated_at before update on public.subscriptions
  for each row execute function private.set_updated_at();

-- Manual commercial exceptions granted by reffo staff, separate from Stripe and audited.
create table public.subscription_overrides (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  kind public.override_kind not null,
  plan_id text references public.plans (id),
  max_active_partners integer check (max_active_partners >= 0),
  max_internal_members integer check (max_internal_members >= 1),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  reason text not null check (char_length(trim(reason)) between 3 and 1000),
  created_by uuid not null references auth.users (id),
  revoked_at timestamptz,
  revoked_by uuid references auth.users (id),
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (kind <> 'complimentary_license' or plan_id is not null)
);
create index subscription_overrides_org_idx on public.subscription_overrides (organization_id, ends_at)
  where revoked_at is null;

-- Effective entitlements for an organization. Single source of truth used by RLS,
-- quota triggers and the API.
--   access: 'full' | 'read_only' | 'suspended'
create or replace function private.organization_entitlements(p_organization_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org public.organizations%rowtype;
  v_sub public.subscriptions%rowtype;
  v_plan public.plans%rowtype;
  v_comp public.subscription_overrides%rowtype;
  v_trial_ext timestamptz;
  v_access text := 'read_only';
  v_reason text := 'no_subscription';
  v_max_partners integer;
  v_max_members integer;
  v_trial_end timestamptz;
begin
  select * into v_org from public.organizations where id = p_organization_id;
  if not found then
    return null;
  end if;

  select * into v_sub from public.subscriptions where organization_id = p_organization_id;

  select * into v_comp from public.subscription_overrides
   where organization_id = p_organization_id and kind = 'complimentary_license'
     and revoked_at is null and now() between starts_at and ends_at
   order by ends_at desc limit 1;

  select max(ends_at) into v_trial_ext from public.subscription_overrides
   where organization_id = p_organization_id and kind = 'trial_extension'
     and revoked_at is null and starts_at <= now();

  if v_comp.id is not null then
    select * into v_plan from public.plans where id = v_comp.plan_id;
    v_access := 'full';
    v_reason := 'complimentary';
  elsif v_sub.id is not null then
    select * into v_plan from public.plans where id = v_sub.plan_id;
    v_trial_end := greatest(v_sub.trial_ends_at, v_trial_ext);
    if v_sub.status = 'active' then
      v_access := 'full'; v_reason := 'active';
    elsif v_sub.status = 'trialing' and v_trial_end > now() then
      v_access := 'full'; v_reason := 'trialing';
    elsif v_sub.status = 'past_due' and coalesce(v_sub.grace_period_ends_at, v_sub.current_period_end) > now() then
      v_access := 'full'; v_reason := 'grace_period';
    elsif v_sub.status = 'trialing' then
      v_reason := 'trial_expired';
    else
      v_reason := v_sub.status::text;
    end if;
  end if;

  -- Plan limits (null = unlimited), optionally raised by active limit overrides.
  -- In an override, a null column means "no change" for that limit.
  v_max_partners := v_plan.max_active_partners;
  v_max_members := v_plan.max_internal_members;

  if v_max_partners is not null then
    select greatest(v_max_partners, coalesce(max(max_active_partners), v_max_partners)) into v_max_partners
      from public.subscription_overrides
     where organization_id = p_organization_id and kind = 'limit_override'
       and revoked_at is null and now() between starts_at and ends_at;
  end if;
  if v_max_members is not null then
    select greatest(v_max_members, coalesce(max(max_internal_members), v_max_members)) into v_max_members
      from public.subscription_overrides
     where organization_id = p_organization_id and kind = 'limit_override'
       and revoked_at is null and now() between starts_at and ends_at;
  end if;

  if v_org.status = 'suspended' then
    v_access := 'suspended'; v_reason := 'organization_suspended';
  elsif v_org.status = 'closed' then
    v_access := 'suspended'; v_reason := 'organization_closed';
  end if;

  return jsonb_build_object(
    'access', v_access,
    'reason', v_reason,
    'plan_id', v_plan.id,
    'features', coalesce(to_jsonb(v_plan.features), '[]'::jsonb),
    'max_active_partners', v_max_partners,
    'max_internal_members', v_max_members,
    'trial_ends_at', v_trial_end
  );
end;
$$;

create or replace function private.can_write(p_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.organization_entitlements(p_organization_id) ->> 'access', '') = 'full';
$$;

create or replace function private.has_feature(p_organization_id uuid, p_feature text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((private.organization_entitlements(p_organization_id) -> 'features') ? p_feature, false);
$$;

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  organization_id uuid references public.organizations (id) on delete cascade,
  type text not null check (type ~ '^[a-z_]+\.[a-z_]+$'),
  -- Rendering parameters only (ids, references, display names). Localized on display.
  data jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_user_unread_idx on public.notifications (user_id) where read_at is null;

create table public.notification_preferences (
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null check (type ~ '^[a-z_]+\.[a-z_]+$'),
  email_enabled boolean not null default true,
  in_app_enabled boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (user_id, type)
);

-- ---------------------------------------------------------------------------
-- Audit logs (append-only)
-- ---------------------------------------------------------------------------
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations (id) on delete set null,
  actor_id uuid references auth.users (id) on delete set null,
  actor_type text not null check (actor_type in ('user', 'platform_admin', 'system')),
  action text not null check (action ~ '^[a-z_]+\.[a-z_]+$'),
  entity_type text,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  request_id text,
  ip_address inet,
  created_at timestamptz not null default now()
);
create index audit_logs_org_idx on public.audit_logs (organization_id, created_at desc);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);
create trigger audit_logs_immutable before update or delete on public.audit_logs
  for each row execute function private.forbid_mutation();

create or replace function private.audit(
  p_organization_id uuid,
  p_action text,
  p_entity_type text,
  p_entity_id uuid,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_logs (organization_id, actor_id, actor_type, action, entity_type, entity_id, metadata, request_id)
  values (
    p_organization_id,
    (select auth.uid()),
    case when (select auth.uid()) is null then 'system'
         when private.is_platform_admin() and not private.is_org_member(p_organization_id) then 'platform_admin'
         else 'user' end,
    p_action, p_entity_type, p_entity_id, coalesce(p_metadata, '{}'::jsonb),
    left(nullif(current_setting('request.headers', true), '')::jsonb ->> 'x-request-id', 64)
  );
$$;

-- ---------------------------------------------------------------------------
-- Integrations & reliability (service role only)
-- ---------------------------------------------------------------------------
create table public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('stripe', 'resend')),
  event_id text not null,
  type text not null,
  payload jsonb not null,
  status public.webhook_status not null default 'received',
  attempts integer not null default 0,
  last_error text,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  unique (provider, event_id)
);
create index webhook_events_status_idx on public.webhook_events (status, received_at);

create table public.idempotency_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  scope text not null check (char_length(scope) <= 120),
  key text not null check (char_length(key) between 8 and 255),
  request_hash text not null,
  response_status integer,
  response_body jsonb,
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours',
  unique (user_id, scope, key)
);
create index idempotency_keys_expiry_idx on public.idempotency_keys (expires_at);

create table public.outbox_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations (id) on delete set null,
  type text not null check (type ~ '^[a-z_]+\.[a-z_]+$'),
  payload jsonb not null,
  dedupe_key text not null unique,
  status public.outbox_status not null default 'pending',
  attempts integer not null default 0,
  available_at timestamptz not null default now(),
  locked_until timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
create index outbox_events_pending_idx on public.outbox_events (available_at) where status in ('pending', 'failed');

create or replace function private.enqueue_outbox(
  p_organization_id uuid,
  p_type text,
  p_payload jsonb,
  p_dedupe_key text
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.outbox_events (organization_id, type, payload, dedupe_key)
  values (p_organization_id, p_type, p_payload, p_dedupe_key)
  on conflict (dedupe_key) do nothing;
$$;

create table public.feature_flags (
  key text primary key check (key ~ '^[a-z][a-z0-9_]{1,63}$'),
  description text not null,
  enabled boolean not null default false,
  organization_allowlist uuid[] not null default '{}',
  updated_by uuid references auth.users (id),
  updated_at timestamptz not null default now()
);

create or replace function private.flag_enabled(p_key text, p_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select enabled or p_organization_id = any (organization_allowlist) from public.feature_flags where key = p_key),
    false
  );
$$;

-- Distributed fixed-window rate limiter backed by PostgreSQL (no paid infrastructure).
create table private.rate_limit_buckets (
  key text primary key,
  window_start timestamptz not null,
  hits integer not null
);

create or replace function public.rate_limit_consume(p_key text, p_limit integer, p_window_seconds integer)
returns table (allowed boolean, remaining integer, reset_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits integer;
begin
  insert into private.rate_limit_buckets as b (key, window_start, hits)
  values (p_key, v_window, 1)
  on conflict (key) do update
    set hits = case when b.window_start = excluded.window_start then b.hits + 1 else 1 end,
        window_start = excluded.window_start
  returning hits into v_hits;

  return query select v_hits <= p_limit, greatest(p_limit - v_hits, 0), v_window + make_interval(secs => p_window_seconds);
end;
$$;
revoke execute on function public.rate_limit_consume(text, integer, integer) from public, anon, authenticated;
grant execute on function public.rate_limit_consume(text, integer, integer) to service_role;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.subscription_overrides enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.audit_logs enable row level security;
alter table public.webhook_events enable row level security;
alter table public.idempotency_keys enable row level security;
alter table public.outbox_events enable row level security;
alter table public.feature_flags enable row level security;

-- Public commercial catalog (also displayed on the website through the API).
create policy plans_read on public.plans for select to authenticated using (is_active);
revoke select on public.plans from authenticated;
grant select (id, name, currency, monthly_price_minor, yearly_price_minor, max_active_partners,
  max_internal_members, features, trial_days, is_public, is_active, position) on public.plans to authenticated;

create policy subscriptions_read on public.subscriptions for select to authenticated
  using (private.has_permission(organization_id, 'billing.read'));
revoke select on public.subscriptions from authenticated;
grant select (id, organization_id, plan_id, status, billing_interval, trial_ends_at, current_period_start,
  current_period_end, cancel_at_period_end, canceled_at, grace_period_ends_at, created_at, updated_at)
  on public.subscriptions to authenticated;

create policy notifications_own_read on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy notifications_own_update on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke insert, delete, update on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

create policy notification_preferences_own on public.notification_preferences for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy audit_logs_read on public.audit_logs for select to authenticated
  using (organization_id is not null and private.has_permission(organization_id, 'audit.read'));
revoke insert, update, delete on public.audit_logs from authenticated;

create policy idempotency_keys_own on public.idempotency_keys for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- webhook_events, outbox_events, feature_flags, subscription_overrides: no policy for
-- authenticated (service role / SECURITY DEFINER functions only).
revoke all on public.webhook_events, public.outbox_events, public.feature_flags,
  public.subscription_overrides from authenticated;
