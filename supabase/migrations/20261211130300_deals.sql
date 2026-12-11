-- reffo. — deal types, pipelines, deals, history, comments, documents.

create table public.deal_types (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  name text not null check (char_length(trim(name)) between 1 and 80),
  description text check (char_length(description) <= 500),
  position integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id)
);
create unique index deal_types_org_name_uniq on public.deal_types (organization_id, lower(name))
  where archived_at is null;
create trigger deal_types_updated_at before update on public.deal_types
  for each row execute function private.set_updated_at();

create table public.pipelines (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  name text not null check (char_length(trim(name)) between 1 and 80),
  is_default boolean not null default false,
  position integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  check (not (is_default and archived_at is not null))
);
create unique index pipelines_one_default_per_org on public.pipelines (organization_id) where is_default;
create trigger pipelines_updated_at before update on public.pipelines
  for each row execute function private.set_updated_at();

-- Custom stages always map to a stable business category used by statistics
-- and commission triggers (won = signed, completed = closed/delivered).
create table public.pipeline_stages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  pipeline_id uuid not null,
  name text not null check (char_length(trim(name)) between 1 and 60),
  category public.stage_category not null,
  position integer not null,
  color public.hex_color,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (organization_id, pipeline_id) references public.pipelines (organization_id, id) on delete restrict,
  unique (organization_id, id),
  unique (organization_id, pipeline_id, id)
);
create index pipeline_stages_pipeline_idx on public.pipeline_stages (pipeline_id, position);
create trigger pipeline_stages_updated_at before update on public.pipeline_stages
  for each row execute function private.set_updated_at();

create table public.deals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  reference text not null,
  title text not null check (char_length(trim(title)) between 1 and 160),
  partner_id uuid not null,
  deal_type_id uuid,
  pipeline_id uuid not null,
  stage_id uuid not null,
  owner_member_id uuid,
  source public.deal_source not null,
  prospect_name text not null check (char_length(trim(prospect_name)) between 1 and 160),
  prospect_company text check (char_length(prospect_company) <= 160),
  prospect_email extensions.citext check (prospect_email is null or prospect_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  prospect_phone text check (char_length(prospect_phone) <= 32),
  description text check (char_length(description) <= 5000),
  -- The submitter confirms they are allowed to transmit the prospect's personal data.
  prospect_consent_confirmed boolean not null default false,
  currency public.currency_code not null default 'EUR',
  estimated_amount_minor bigint check (estimated_amount_minor >= 0),
  final_amount_minor bigint check (final_amount_minor >= 0),
  signed_at timestamptz,
  completed_at timestamptz,
  lost_at timestamptz,
  client_paid_at timestamptz,
  archived_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, reference),
  unique (organization_id, id),
  unique (organization_id, id, partner_id),
  foreign key (organization_id, partner_id) references public.partners (organization_id, id) on delete restrict,
  foreign key (organization_id, deal_type_id) references public.deal_types (organization_id, id) on delete restrict,
  foreign key (organization_id, pipeline_id, stage_id)
    references public.pipeline_stages (organization_id, pipeline_id, id) on delete restrict,
  foreign key (organization_id, owner_member_id)
    references public.organization_members (organization_id, id) on delete restrict
);
create index deals_org_stage_idx on public.deals (organization_id, stage_id) where archived_at is null;
create index deals_org_partner_idx on public.deals (organization_id, partner_id, created_at desc);
create index deals_org_created_idx on public.deals (organization_id, created_at desc);
create index deals_search_idx on public.deals using gin (
  (title || ' ' || prospect_name || ' ' || reference) extensions.gin_trgm_ops
);
create trigger deals_updated_at before update on public.deals
  for each row execute function private.set_updated_at();

-- Internal financial data, isolated so RLS can hide it from roles without
-- deal_financials.read and from partners — even through direct Data API calls.
create table public.deal_financials (
  deal_id uuid primary key,
  organization_id uuid not null,
  margin_amount_minor bigint,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  foreign key (organization_id, deal_id) references public.deals (organization_id, id) on delete restrict
);
create trigger deal_financials_updated_at before update on public.deal_financials
  for each row execute function private.set_updated_at();

create table public.deal_status_history (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  deal_id uuid not null,
  from_stage_id uuid,
  to_stage_id uuid not null,
  from_category public.stage_category,
  to_category public.stage_category not null,
  changed_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (organization_id, deal_id) references public.deals (organization_id, id) on delete restrict
);
create index deal_status_history_deal_idx on public.deal_status_history (deal_id, created_at);
create trigger deal_status_history_immutable before update or delete on public.deal_status_history
  for each row execute function private.forbid_mutation();

create table public.deal_comments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  deal_id uuid not null,
  author_id uuid references auth.users (id) on delete set null,
  visibility public.content_visibility not null,
  body text not null check (char_length(trim(body)) between 1 and 5000),
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  deleted_at timestamptz,
  foreign key (organization_id, deal_id) references public.deals (organization_id, id) on delete restrict
);
create index deal_comments_deal_idx on public.deal_comments (deal_id, created_at) where deleted_at is null;

create table public.deal_documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  deal_id uuid not null,
  uploaded_by uuid references auth.users (id) on delete set null,
  visibility public.content_visibility not null default 'internal',
  -- Path inside the private "deal-documents" bucket: <organization_id>/<deal_id>/<uuid>.<ext>
  storage_path text not null unique,
  file_name text not null check (char_length(file_name) between 1 and 200),
  mime_type text not null check (char_length(mime_type) <= 100),
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 20971520),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (organization_id, deal_id) references public.deals (organization_id, id) on delete restrict,
  check (storage_path like organization_id::text || '/' || deal_id::text || '/%')
);
create index deal_documents_deal_idx on public.deal_documents (deal_id) where deleted_at is null;

-- ---------------------------------------------------------------------------
-- Triggers: reference numbering, milestone dates, status history
-- ---------------------------------------------------------------------------

-- Per-organization sequential reference (AFF-00001). The row lock on
-- organization_settings serializes concurrent inserts of the same organization.
create or replace function private.assign_deal_reference()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_prefix text;
  v_counter bigint;
begin
  update public.organization_settings
     set deal_reference_counter = deal_reference_counter + 1
   where organization_id = new.organization_id
  returning deal_reference_prefix, deal_reference_counter into v_prefix, v_counter;

  if v_counter is null then
    raise exception 'ORGANIZATION_SETTINGS_MISSING' using errcode = 'P0001';
  end if;

  new.reference := v_prefix || '-' || lpad(v_counter::text, 5, '0');
  return new;
end;
$$;

create trigger deals_assign_reference before insert on public.deals
  for each row execute function private.assign_deal_reference();

-- Keeps milestone dates consistent with the stage category, and blocks
-- changes of immutable columns.
create or replace function private.deal_before_write()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_category public.stage_category;
begin
  if tg_op = 'UPDATE' then
    if new.organization_id <> old.organization_id or new.reference <> old.reference
       or new.source <> old.source or new.created_by is distinct from old.created_by
       or new.created_at <> old.created_at then
      raise exception 'IMMUTABLE_FIELD' using errcode = 'P0001';
    end if;
  end if;

  select category into v_category from public.pipeline_stages where id = new.stage_id;

  if tg_op = 'INSERT' or new.stage_id is distinct from old.stage_id then
    if v_category in ('new', 'in_progress') then
      new.signed_at := null;
      new.completed_at := null;
    end if;
    if v_category in ('won', 'completed') and new.signed_at is null then
      new.signed_at := now();
    end if;
    if v_category = 'completed' and new.completed_at is null then
      new.completed_at := now();
    end if;
    if v_category = 'lost' then
      new.lost_at := coalesce(new.lost_at, now());
    else
      new.lost_at := null;
    end if;
  end if;
  return new;
end;
$$;

create trigger deals_before_write before insert or update on public.deals
  for each row execute function private.deal_before_write();

create or replace function private.record_deal_stage_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.stage_id is distinct from old.stage_id then
    insert into public.deal_status_history (
      organization_id, deal_id, from_stage_id, to_stage_id, from_category, to_category, changed_by
    )
    select
      new.organization_id,
      new.id,
      case when tg_op = 'UPDATE' then old.stage_id end,
      new.stage_id,
      (select category from public.pipeline_stages where id = case when tg_op = 'UPDATE' then old.stage_id end),
      (select category from public.pipeline_stages where id = new.stage_id),
      (select auth.uid());
  end if;
  return null;
end;
$$;

create trigger deals_record_stage_change after insert or update of stage_id on public.deals
  for each row execute function private.record_deal_stage_change();

-- ---------------------------------------------------------------------------
-- RLS (read policies; write policies are in the access-control migration,
-- once subscription entitlements exist)
-- ---------------------------------------------------------------------------
alter table public.deal_types enable row level security;
alter table public.pipelines enable row level security;
alter table public.pipeline_stages enable row level security;
alter table public.deals enable row level security;
alter table public.deal_financials enable row level security;
alter table public.deal_status_history enable row level security;
alter table public.deal_comments enable row level security;
alter table public.deal_documents enable row level security;

-- Staff only. Partner users never read these tables directly: the partner portal
-- uses dedicated SECURITY DEFINER projections exposing a whitelisted set of columns.
create policy deal_types_read on public.deal_types for select to authenticated
  using (private.is_org_member(organization_id));
create policy pipelines_read on public.pipelines for select to authenticated
  using (private.has_permission(organization_id, 'deals.read'));
create policy pipeline_stages_read on public.pipeline_stages for select to authenticated
  using (private.has_permission(organization_id, 'deals.read'));
create policy deals_read on public.deals for select to authenticated
  using (private.has_permission(organization_id, 'deals.read'));
create policy deal_financials_read on public.deal_financials for select to authenticated
  using (private.has_permission(organization_id, 'deal_financials.read'));
create policy deal_status_history_read on public.deal_status_history for select to authenticated
  using (private.has_permission(organization_id, 'deals.read'));
create policy deal_comments_read on public.deal_comments for select to authenticated
  using (
    deleted_at is null and (
      (visibility = 'internal' and private.has_permission(organization_id, 'deal_comments.internal'))
      or (visibility = 'shared' and private.has_permission(organization_id, 'deals.read'))
    )
  );
create policy deal_documents_read on public.deal_documents for select to authenticated
  using (deleted_at is null and private.has_permission(organization_id, 'deal_documents.read'));

-- History is written by trigger only.
revoke insert, update, delete on public.deal_status_history from authenticated;
