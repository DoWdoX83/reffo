-- reffo. — CRM integration: outgoing webhook (POST + Bearer) fired when a partner submits a deal.
-- Service-only tables: the API checks `settings.manage`, encrypts the token (AES-256-GCM) and
-- never returns it. Clients have no direct access.

create table public.crm_integrations (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  enabled boolean not null default false,
  endpoint_url text not null check (char_length(endpoint_url) between 8 and 2048),
  -- base64(iv | auth tag | ciphertext); null when no token is configured.
  token_ciphertext text,
  token_hint text check (token_hint is null or char_length(token_hint) <= 8),
  -- [{ "source": "prospect.email", "key": "contact.email" }, ...]
  field_mapping jsonb not null default '[]'::jsonb check (jsonb_typeof(field_mapping) = 'array'),
  updated_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger crm_integrations_updated_at before update on public.crm_integrations
  for each row execute function private.set_updated_at();

create table public.crm_deliveries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  deal_id uuid references public.deals (id) on delete set null,
  trigger text not null check (trigger in ('deal.submitted', 'test', 'retry')),
  status text not null check (status in ('succeeded', 'failed')),
  http_status integer,
  error text check (error is null or char_length(error) <= 500),
  duration_ms integer not null default 0,
  request_body jsonb not null,
  response_excerpt text check (response_excerpt is null or char_length(response_excerpt) <= 1000),
  created_at timestamptz not null default now()
);

create index crm_deliveries_org_created_idx on public.crm_deliveries (organization_id, created_at desc);
create index crm_deliveries_deal_idx on public.crm_deliveries (deal_id) where deal_id is not null;

alter table public.crm_integrations enable row level security;
alter table public.crm_deliveries enable row level security;
revoke all on public.crm_integrations from anon, authenticated;
revoke all on public.crm_deliveries from anon, authenticated;
