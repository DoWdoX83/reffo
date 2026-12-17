-- reffo. — AI prospecting agent (back-office only).
--
-- Isolation: every prospecting_* table has RLS enabled WITHOUT any policy and no grant to
-- anon/authenticated, so only the service role (API, after a platform-admin check through
-- prospecting_assert_admin) can read or write them. Nothing here is reachable from the
-- customer apps.
--
-- Counters (e-mails, external APIs) are only ever changed by the functions below, inside a
-- single transaction with row locks, so concurrent cron runs can never exceed a cap or send
-- the same e-mail twice.
--
-- pg_cron calls the API every 10 minutes through pg_net (same Vault secrets as the message
-- e-mails job). The API decides what to do: nothing at all while the agent is disabled.

-- ---------------------------------------------------------------------------
-- Settings (single row)
-- ---------------------------------------------------------------------------
create table public.prospecting_settings (
  id smallint primary key default 1 check (id = 1),
  agent_enabled boolean not null default false,
  dry_run boolean not null default true,
  -- Confirmed by an admin once the mailbox provider allows this kind of sending.
  sending_authorized boolean not null default false,
  min_score integer not null default 80 check (min_score between 0 and 100),
  daily_email_limit integer not null default 50 check (daily_email_limit between 0 and 500),
  campaign_email_limit integer not null default 250 check (campaign_email_limit between 0 and 5000),
  sector_split jsonb not null default '{"insurance": 25, "credit": 25}',
  timezone text not null default 'Europe/Paris',
  working_days smallint[] not null default '{1,2,3,4,5}',
  send_start_hour smallint not null default 9 check (send_start_hour between 0 and 23),
  send_end_hour smallint not null default 17 check (send_end_hour between 1 and 24),
  brave_daily_limit integer not null default 40 check (brave_daily_limit >= 0),
  brave_monthly_limit integer not null default 900 check (brave_monthly_limit >= 0),
  brave_campaign_limit integer not null default 200 check (brave_campaign_limit >= 0),
  groq_qualification_model text not null default 'openai/gpt-oss-20b',
  groq_copy_model text not null default 'openai/gpt-oss-120b',
  groq_daily_request_limit integer not null default 90 check (groq_daily_request_limit >= 0),
  groq_daily_token_limit integer not null default 150000 check (groq_daily_token_limit >= 0),
  trial_enabled boolean not null default true,
  trial_days smallint not null default 7 check (trial_days between 1 and 30),
  pricing_in_email boolean not null default true,
  providers jsonb not null default '{
    "recherche_entreprises": {"enabled": true, "authorized": true},
    "brave": {"enabled": false, "authorized": false},
    "orias": {"enabled": false, "authorized": false}
  }',
  -- Discovery position per sector: {"insurance": {"dep": 0, "page": 1}, ...}.
  discovery_cursor jsonb not null default '{}',
  -- Set by the agent when it stops itself (quota, deliverability...), cleared by an admin.
  suspended_reason text,
  suspended_at timestamptz,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null,
  check (send_end_hour > send_start_hour)
);
insert into public.prospecting_settings (id) values (1);

-- ---------------------------------------------------------------------------
-- Prompt versions (the built-in prompt is used while no version is active)
-- ---------------------------------------------------------------------------
create table public.prospecting_prompt_versions (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('qualification', 'copywriting')),
  version integer not null,
  content text not null check (length(content) between 50 and 20000),
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  unique (kind, version)
);
create unique index prospecting_prompt_versions_active_idx
  on public.prospecting_prompt_versions (kind) where is_active;

-- ---------------------------------------------------------------------------
-- Campaigns
-- ---------------------------------------------------------------------------
create table public.prospecting_campaigns (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$'),
  name text not null check (length(name) between 2 and 120),
  status text not null default 'draft'
    check (status in ('draft', 'simulation', 'running', 'paused', 'completed', 'stopped')),
  starts_on date not null,
  working_days_count smallint not null default 5 check (working_days_count between 1 and 60),
  ends_on date not null,
  daily_limit integer not null default 50 check (daily_limit between 1 and 500),
  total_limit integer not null default 250 check (total_limit between 1 and 5000),
  sector_quotas jsonb not null default '{"insurance": 25, "credit": 25}',
  -- Daily cap per working day of the campaign (index 0 = first day); the last value repeats.
  ramp_up integer[] not null default '{10,20,35,50,50}',
  variants text[] not null default '{A,B,C}',
  auto_approve boolean not null default false,
  sent_count integer not null default 0 check (sent_count >= 0),
  activated_at timestamptz,
  activated_by uuid references auth.users (id) on delete set null,
  completed_at timestamptz,
  stop_reason text,
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  check (ends_on >= starts_on),
  check (sent_count <= total_limit)
);
-- A single campaign can be active (simulation, running or paused) at a time.
create unique index prospecting_campaigns_active_idx on public.prospecting_campaigns ((true))
  where status in ('simulation', 'running', 'paused');

create table public.prospecting_campaign_days (
  campaign_id uuid not null references public.prospecting_campaigns (id) on delete cascade,
  day date not null,
  sent integer not null default 0 check (sent >= 0),
  sent_insurance integer not null default 0 check (sent_insurance >= 0),
  sent_credit integer not null default 0 check (sent_credit >= 0),
  primary key (campaign_id, day)
);

-- ---------------------------------------------------------------------------
-- Companies, sources, contacts, qualifications
-- ---------------------------------------------------------------------------
create table public.prospecting_companies (
  id uuid primary key default gen_random_uuid(),
  siren text not null unique check (siren ~ '^[0-9]{9}$'),
  name text not null,
  naf_code text,
  sector text not null check (sector in ('insurance', 'credit')),
  size_bracket text,
  establishments integer,
  address text,
  postal_code text,
  city text,
  website_url text,
  domain text,
  status text not null default 'discovered' check (status in (
    'discovered', 'no_website', 'enriched', 'qualified', 'manual_review', 'rejected',
    'contacted', 'excluded'
  )),
  status_reason text,
  score integer check (score between 0 and 100),
  score_breakdown jsonb,
  score_justification text,
  signals jsonb,
  personalization jsonb,
  source_provider text not null,
  attempts integer not null default 0,
  locked_until timestamptz,
  discovered_at timestamptz not null default now(),
  enriched_at timestamptz,
  qualified_at timestamptz,
  contacted_at timestamptz,
  last_action text,
  last_action_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index prospecting_companies_domain_idx on public.prospecting_companies (domain)
  where domain is not null;
create index prospecting_companies_status_idx on public.prospecting_companies (status, sector);
create index prospecting_companies_discovered_idx on public.prospecting_companies (discovered_at desc);

create table public.prospecting_sources (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.prospecting_companies (id) on delete cascade,
  kind text not null check (kind in ('registry', 'website', 'search')),
  provider text not null,
  url text not null,
  signal text,
  excerpt text check (length(excerpt) <= 600),
  fetched_at timestamptz not null default now()
);
create index prospecting_sources_company_idx on public.prospecting_sources (company_id);

create table public.prospecting_contacts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.prospecting_companies (id) on delete cascade,
  email text not null unique check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  kind text not null check (kind in ('role', 'named')),
  source_url text not null,
  domain_match boolean not null default false,
  mx_verified boolean not null default false,
  created_at timestamptz not null default now()
);
create index prospecting_contacts_company_idx on public.prospecting_contacts (company_id);

create table public.prospecting_qualifications (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.prospecting_companies (id) on delete cascade,
  model text,
  prompt_version_id uuid references public.prospecting_prompt_versions (id) on delete set null,
  tokens integer,
  ai_output jsonb,
  score integer not null check (score between 0 and 100),
  breakdown jsonb not null,
  decision text not null check (decision in ('qualified', 'manual_review', 'rejected')),
  reasons text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index prospecting_qualifications_company_idx
  on public.prospecting_qualifications (company_id, created_at desc);

-- ---------------------------------------------------------------------------
-- E-mails and events
-- ---------------------------------------------------------------------------
create table public.prospecting_emails (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references public.prospecting_campaigns (id) on delete cascade,
  company_id uuid not null references public.prospecting_companies (id) on delete cascade,
  contact_id uuid not null references public.prospecting_contacts (id) on delete cascade,
  sector text not null check (sector in ('insurance', 'credit')),
  variant text not null check (variant in ('A', 'B', 'C')),
  subject text not null check (length(subject) between 3 and 200),
  body text not null check (length(body) between 50 and 4000),
  argument text,
  model text,
  prompt_version_id uuid references public.prospecting_prompt_versions (id) on delete set null,
  validation_errors text[] not null default '{}',
  status text not null default 'draft' check (status in (
    'draft', 'to_review', 'approved', 'scheduled', 'sending', 'sent', 'failed', 'replied',
    'unsubscribed', 'blocked', 'rejected'
  )),
  failure_kind text check (failure_kind in ('definite', 'ambiguous')),
  error text,
  message_id text unique,
  unsubscribe_token_hash text not null unique,
  claimed_at timestamptz,
  sent_at timestamptz,
  replied_at timestamptz,
  bounced_at timestamptz,
  unsubscribed_at timestamptz,
  approved_at timestamptz,
  approved_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_id, company_id)
);
-- A company is never contacted twice, whatever the campaign.
create unique index prospecting_emails_once_idx on public.prospecting_emails (company_id)
  where status in ('approved', 'scheduled', 'sending', 'sent', 'failed', 'replied', 'unsubscribed');
create index prospecting_emails_queue_idx on public.prospecting_emails (campaign_id, status, created_at);

create table public.prospecting_email_events (
  id bigint generated always as identity primary key,
  email_id uuid references public.prospecting_emails (id) on delete cascade,
  campaign_id uuid references public.prospecting_campaigns (id) on delete cascade,
  type text not null check (type in (
    'generated', 'edited', 'approved', 'rejected', 'scheduled', 'sent', 'failed', 'bounced',
    'replied', 'unsubscribed', 'blocked'
  )),
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index prospecting_email_events_email_idx on public.prospecting_email_events (email_id);
create index prospecting_email_events_campaign_idx
  on public.prospecting_email_events (campaign_id, type, created_at);

-- Opposition list: only SHA-256 hashes of the normalized value are kept.
create table public.prospecting_suppressions (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('email', 'domain', 'siren')),
  value_hash text not null check (value_hash ~ '^[0-9a-f]{64}$'),
  reason text not null check (reason in ('unsubscribe', 'opposition', 'bounce', 'complaint', 'manual', 'erasure')),
  created_at timestamptz not null default now(),
  unique (kind, value_hash)
);

-- ---------------------------------------------------------------------------
-- Runs, API usage, attribution, landing stats
-- ---------------------------------------------------------------------------
create table public.prospecting_job_runs (
  id uuid primary key default gen_random_uuid(),
  job text not null,
  status text not null default 'running'
    check (status in ('running', 'succeeded', 'failed', 'skipped', 'abandoned')),
  campaign_id uuid references public.prospecting_campaigns (id) on delete set null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  summary jsonb not null default '{}',
  error text
);
create unique index prospecting_job_runs_running_idx on public.prospecting_job_runs (job)
  where status = 'running';
create index prospecting_job_runs_started_idx on public.prospecting_job_runs (started_at desc);

create table public.prospecting_api_usage (
  provider text not null,
  period text not null check (period in ('day', 'month', 'campaign')),
  period_key text not null,
  requests integer not null default 0,
  tokens bigint not null default 0,
  blocked_until timestamptz,
  last_error text,
  updated_at timestamptz not null default now(),
  primary key (provider, period, period_key)
);

create table public.prospecting_attributions (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  campaign_id uuid references public.prospecting_campaigns (id) on delete set null,
  campaign_slug text not null,
  variant text check (variant in ('A', 'B', 'C')),
  sector text check (sector in ('insurance', 'credit')),
  signed_up_at timestamptz not null default now(),
  trial_started_at timestamptz,
  subscribed_at timestamptz
);

create table public.prospecting_landing_stats (
  campaign_slug text not null,
  variant text not null,
  sector text not null,
  day date not null,
  hits integer not null default 0,
  human_visits integer not null default 0,
  primary key (campaign_slug, variant, sector, day)
);

-- RLS on, no policy, no grant: service role only.
do $$
declare
  t text;
begin
  foreach t in array array[
    'prospecting_settings', 'prospecting_prompt_versions', 'prospecting_campaigns',
    'prospecting_campaign_days', 'prospecting_companies', 'prospecting_sources',
    'prospecting_contacts', 'prospecting_qualifications', 'prospecting_emails',
    'prospecting_email_events', 'prospecting_suppressions', 'prospecting_job_runs',
    'prospecting_api_usage', 'prospecting_attributions', 'prospecting_landing_stats'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end;
$$;

create trigger prospecting_settings_updated_at before update on public.prospecting_settings
  for each row execute function private.set_updated_at();
create trigger prospecting_campaigns_updated_at before update on public.prospecting_campaigns
  for each row execute function private.set_updated_at();
create trigger prospecting_companies_updated_at before update on public.prospecting_companies
  for each row execute function private.set_updated_at();
create trigger prospecting_emails_updated_at before update on public.prospecting_emails
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Admin guard (called with the admin's JWT before any service-role access)
-- ---------------------------------------------------------------------------
create function public.prospecting_assert_admin(p_write boolean default false)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_platform_admin(p_write);
end;
$$;
revoke execute on function public.prospecting_assert_admin(boolean) from public, anon;
grant execute on function public.prospecting_assert_admin(boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- Job lock: one running row per job (partial unique index). Stale runs are abandoned.
-- ---------------------------------------------------------------------------
create function public.prospecting_acquire_run(p_job text, p_stale_seconds integer)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  update public.prospecting_job_runs
     set status = 'abandoned', finished_at = now(), error = 'lease expired'
   where job = p_job and status = 'running'
     and started_at < now() - make_interval(secs => p_stale_seconds);
  insert into public.prospecting_job_runs (job) values (p_job)
  on conflict (job) where status = 'running' do nothing
  returning id into v_id;
  return v_id;
end;
$$;

create function public.prospecting_finish_run(
  p_id uuid, p_status text, p_summary jsonb, p_error text, p_campaign uuid
)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.prospecting_job_runs
     set status = p_status, summary = coalesce(p_summary, '{}'), error = left(p_error, 2000),
         campaign_id = p_campaign, finished_at = now()
   where id = p_id and status = 'running';
$$;

-- ---------------------------------------------------------------------------
-- External API budget: reserves one request against every limit, all or nothing.
-- p_limits: {"day": n, "month": n, "campaign": n} (campaign needs p_campaign).
-- Periods follow UTC, like the providers' renewals.
-- Returns 'ok', 'blocked' (provider asked to stop) or 'limit:<period>'.
-- ---------------------------------------------------------------------------
create function public.prospecting_consume_api(p_provider text, p_limits jsonb, p_campaign uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_keys jsonb := jsonb_build_object(
    'day', to_char(v_now at time zone 'utc', 'YYYY-MM-DD'),
    'month', to_char(v_now at time zone 'utc', 'YYYY-MM'),
    'campaign', p_campaign::text);
  v_period text;
  v_row public.prospecting_api_usage%rowtype;
begin
  for v_period in select key from jsonb_each(p_limits) loop
    if v_period not in ('day', 'month', 'campaign') then
      raise exception 'VALIDATION_ERROR: period' using errcode = 'P0001';
    end if;
    if v_period = 'campaign' and p_campaign is null then
      continue;
    end if;
    insert into public.prospecting_api_usage (provider, period, period_key)
    values (p_provider, v_period, v_keys ->> v_period)
    on conflict do nothing;
  end loop;

  -- Any active block on the provider stops everything.
  if exists (select 1 from public.prospecting_api_usage
              where provider = p_provider and blocked_until > v_now) then
    return 'blocked';
  end if;

  for v_period in select key from jsonb_each(p_limits) order by key loop
    if v_period = 'campaign' and p_campaign is null then
      continue;
    end if;
    select * into v_row from public.prospecting_api_usage
     where provider = p_provider and period = v_period and period_key = v_keys ->> v_period
     for update;
    if v_row.requests >= (p_limits ->> v_period)::integer then
      return 'limit:' || v_period;
    end if;
  end loop;

  update public.prospecting_api_usage
     set requests = requests + 1, updated_at = v_now
   where provider = p_provider
     and (period, period_key) in (
       select k, v_keys ->> k from jsonb_object_keys(p_limits) k
        where k <> 'campaign' or p_campaign is not null);
  return 'ok';
end;
$$;

create function public.prospecting_record_tokens(p_provider text, p_tokens integer)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.prospecting_api_usage (provider, period, period_key, tokens)
  values (p_provider, 'day', to_char(now() at time zone 'utc', 'YYYY-MM-DD'), greatest(p_tokens, 0))
  on conflict (provider, period, period_key)
  do update set tokens = public.prospecting_api_usage.tokens + greatest(excluded.tokens, 0),
                updated_at = now();
$$;

create function public.prospecting_block_api(p_provider text, p_until timestamptz, p_error text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.prospecting_api_usage (provider, period, period_key, blocked_until, last_error)
  values (p_provider, 'day', to_char(now() at time zone 'utc', 'YYYY-MM-DD'), p_until, left(p_error, 500))
  on conflict (provider, period, period_key)
  do update set blocked_until = excluded.blocked_until, last_error = excluded.last_error,
                updated_at = now();
$$;

-- ---------------------------------------------------------------------------
-- Company work queue: leases a batch of companies in a given status.
-- ---------------------------------------------------------------------------
create function public.prospecting_lease_companies(
  p_status text, p_limit integer, p_lease_seconds integer, p_sector text default null
)
returns setof public.prospecting_companies
language sql
security definer
set search_path = ''
as $$
  update public.prospecting_companies c
     set locked_until = now() + make_interval(secs => p_lease_seconds), attempts = c.attempts + 1
   where c.id in (
     select id from public.prospecting_companies
      where status = p_status
        and (locked_until is null or locked_until < now())
        and attempts < 3
        and (p_sector is null or sector = p_sector)
      order by discovered_at
      limit greatest(p_limit, 0)
      for update skip locked)
  returning c.*;
$$;

-- ---------------------------------------------------------------------------
-- Send queue. Claims ONE e-mail of a running campaign and reserves its place under the
-- total, daily and per-sector caps, in the same transaction. The campaign row lock
-- serializes concurrent claimers; the e-mail moves to 'sending' so it can never be
-- claimed again. An e-mail stuck in 'sending' is never retried automatically.
-- ---------------------------------------------------------------------------
create function public.prospecting_claim_email(
  p_campaign uuid, p_day date, p_daily_cap integer, p_sector_caps jsonb
)
returns setof public.prospecting_emails
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_campaign public.prospecting_campaigns%rowtype;
  v_counter public.prospecting_campaign_days%rowtype;
  v_email public.prospecting_emails%rowtype;
  v_cap integer;
begin
  select * into v_campaign from public.prospecting_campaigns where id = p_campaign for update;
  if v_campaign.id is null or v_campaign.status <> 'running' then
    return;
  end if;
  if v_campaign.sent_count >= v_campaign.total_limit then
    return;
  end if;
  v_cap := least(p_daily_cap, v_campaign.daily_limit);

  insert into public.prospecting_campaign_days (campaign_id, day) values (p_campaign, p_day)
  on conflict do nothing;
  select * into v_counter from public.prospecting_campaign_days
   where campaign_id = p_campaign and day = p_day for update;
  if v_counter.sent >= v_cap then
    return;
  end if;

  select e.* into v_email from public.prospecting_emails e
   where e.campaign_id = p_campaign and e.status in ('approved', 'scheduled')
     and (
       (e.sector = 'insurance' and v_counter.sent_insurance < coalesce((p_sector_caps ->> 'insurance')::integer, v_cap))
       or (e.sector = 'credit' and v_counter.sent_credit < coalesce((p_sector_caps ->> 'credit')::integer, v_cap))
     )
   order by e.approved_at nulls last, e.created_at
   limit 1
   for update skip locked;
  if v_email.id is null then
    return;
  end if;

  update public.prospecting_campaign_days
     set sent = sent + 1,
         sent_insurance = sent_insurance + (v_email.sector = 'insurance')::integer,
         sent_credit = sent_credit + (v_email.sector = 'credit')::integer
   where campaign_id = p_campaign and day = p_day;
  update public.prospecting_campaigns set sent_count = sent_count + 1 where id = p_campaign;
  update public.prospecting_emails set status = 'sending', claimed_at = now()
   where id = v_email.id
  returning * into v_email;
  return next v_email;
end;
$$;

-- Outcome of a claimed e-mail. 'failed' = definitely not accepted by the server: its
-- reservation is released. 'ambiguous' = may have been accepted: it stays counted and is
-- never retried automatically.
create function public.prospecting_complete_email(
  p_email uuid, p_day date, p_outcome text, p_message_id text, p_error text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email public.prospecting_emails%rowtype;
begin
  select * into v_email from public.prospecting_emails where id = p_email for update;
  if v_email.id is null or v_email.status <> 'sending' then
    return;
  end if;
  if p_outcome = 'sent' then
    update public.prospecting_emails
       set status = 'sent', sent_at = now(), message_id = p_message_id, error = null
     where id = p_email;
    update public.prospecting_companies
       set status = 'contacted', contacted_at = now(), last_action = 'email_sent', last_action_at = now()
     where id = v_email.company_id;
  elsif p_outcome = 'failed' then
    update public.prospecting_emails
       set status = 'failed', failure_kind = 'definite', error = left(p_error, 1000)
     where id = p_email;
    update public.prospecting_campaigns set sent_count = greatest(sent_count - 1, 0)
     where id = v_email.campaign_id;
    update public.prospecting_campaign_days
       set sent = greatest(sent - 1, 0),
           sent_insurance = greatest(sent_insurance - (v_email.sector = 'insurance')::integer, 0),
           sent_credit = greatest(sent_credit - (v_email.sector = 'credit')::integer, 0)
     where campaign_id = v_email.campaign_id and day = p_day;
  elsif p_outcome = 'ambiguous' then
    update public.prospecting_emails
       set status = 'failed', failure_kind = 'ambiguous', message_id = p_message_id,
           error = left(p_error, 1000)
     where id = p_email;
  else
    raise exception 'VALIDATION_ERROR: outcome' using errcode = 'P0001';
  end if;
  insert into public.prospecting_email_events (email_id, campaign_id, type, detail)
  values (p_email, v_email.campaign_id, case when p_outcome = 'sent' then 'sent' else 'failed' end,
          jsonb_build_object('outcome', p_outcome));
end;
$$;

-- Landing visits (aggregated, no personal data).
create function public.prospecting_record_landing(
  p_campaign_slug text, p_variant text, p_sector text, p_human boolean
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.prospecting_landing_stats (campaign_slug, variant, sector, day, hits, human_visits)
  values (p_campaign_slug, p_variant, p_sector, (now() at time zone 'Europe/Paris')::date, 1, p_human::integer)
  on conflict (campaign_slug, variant, sector, day)
  do update set hits = public.prospecting_landing_stats.hits + 1,
                human_visits = public.prospecting_landing_stats.human_visits + p_human::integer;
$$;

-- Customer check: does a Reffo account already use this e-mail domain?
create function public.prospecting_is_customer_domain(p_domain text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
      join public.organization_members m on m.user_id = u.id
     where lower(split_part(u.email, '@', 2)) = lower(p_domain));
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'public.prospecting_acquire_run(text, integer)',
    'public.prospecting_finish_run(uuid, text, jsonb, text, uuid)',
    'public.prospecting_consume_api(text, jsonb, uuid)',
    'public.prospecting_record_tokens(text, integer)',
    'public.prospecting_block_api(text, timestamptz, text)',
    'public.prospecting_lease_companies(text, integer, integer, text)',
    'public.prospecting_claim_email(uuid, date, integer, jsonb)',
    'public.prospecting_complete_email(uuid, date, text, text, text)',
    'public.prospecting_record_landing(text, text, text, boolean)',
    'public.prospecting_is_customer_domain(text)'
  ] loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Schedule: every 10 minutes; the API applies working days, hours and time zone.
-- ---------------------------------------------------------------------------
create function private.trigger_prospecting()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  if not (select agent_enabled from public.prospecting_settings where id = 1) then
    return;
  end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'reffo_api_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'reffo_cron_secret';
  if v_url is null or v_secret is null then
    return;
  end if;
  perform net.http_get(
    url := rtrim(v_url, '/') || '/v1/cron/prospecting',
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret),
    timeout_milliseconds := 60000
  );
end;
$$;
revoke execute on function private.trigger_prospecting() from public, anon, authenticated;

select cron.schedule('reffo-prospecting', '*/10 * * * *', 'select private.trigger_prospecting()');
