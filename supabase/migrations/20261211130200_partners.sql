-- reffo. — partners (commercial relationships), partner users, internal notes, invitations.
--
-- A partner is a commercial relationship owned by ONE organization. It can exist before
-- the person has a reffo account. When an invitation is accepted, the user is linked to
-- the existing partner through partner_members (no duplicate partner is ever created).
-- Partner users are NOT internal members of the organization.

create table public.partners (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  kind public.partner_kind not null default 'individual',
  first_name text check (char_length(first_name) <= 80),
  last_name text check (char_length(last_name) <= 80),
  company_name text check (char_length(company_name) <= 160),
  display_name text generated always as (
    coalesce(
      nullif(trim(company_name), ''),
      nullif(trim(coalesce(first_name, '') || ' ' || coalesce(last_name, '')), '')
    )
  ) stored,
  email extensions.citext check (email is null or email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text check (char_length(phone) <= 32),
  status public.partner_status not null default 'draft',
  partnership_started_on date,
  registration_number text check (char_length(registration_number) <= 64),
  vat_number text check (char_length(vat_number) <= 32),
  address_line text check (char_length(address_line) <= 200),
  postal_code text check (char_length(postal_code) <= 16),
  city text check (char_length(city) <= 80),
  country char(2) check (country ~ '^[A-Z]{2}$'),
  created_by uuid references auth.users (id) on delete set null,
  archived_at timestamptz,
  archived_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  check (
    (kind = 'company' and nullif(trim(company_name), '') is not null)
    or (kind = 'individual' and nullif(trim(coalesce(first_name, '') || coalesce(last_name, '')), '') is not null)
  ),
  check ((status = 'archived') = (archived_at is not null))
);
-- No duplicate (non-archived) partner with the same e-mail inside an organization.
create unique index partners_org_email_uniq on public.partners (organization_id, email)
  where email is not null and status <> 'archived';
create index partners_org_status_idx on public.partners (organization_id, status);
create index partners_search_idx on public.partners
  using gin (display_name extensions.gin_trgm_ops);
create trigger partners_updated_at before update on public.partners
  for each row execute function private.set_updated_at();

create table public.partner_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  partner_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.partner_member_role not null default 'owner',
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (organization_id, partner_id) references public.partners (organization_id, id) on delete restrict,
  unique (partner_id, user_id)
);
create index partner_members_user_idx on public.partner_members (user_id) where revoked_at is null;

create table public.partner_notes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  partner_id uuid not null,
  author_id uuid references auth.users (id) on delete set null,
  body text not null check (char_length(trim(body)) between 1 and 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (organization_id, partner_id) references public.partners (organization_id, id) on delete restrict
);
create index partner_notes_partner_idx on public.partner_notes (partner_id, created_at desc) where deleted_at is null;
create trigger partner_notes_updated_at before update on public.partner_notes
  for each row execute function private.set_updated_at();

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  kind public.invitation_kind not null,
  email extensions.citext not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role text references public.roles (key),
  partner_id uuid,
  -- SHA-256 of the random token; the clear token only ever exists in the e-mail link.
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  status public.invitation_status not null default 'pending',
  expires_at timestamptz not null,
  invited_by uuid references auth.users (id) on delete set null,
  accepted_by uuid references auth.users (id) on delete set null,
  accepted_at timestamptz,
  revoked_by uuid references auth.users (id) on delete set null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (organization_id, partner_id) references public.partners (organization_id, id) on delete restrict,
  check (
    (kind = 'member' and role in ('admin', 'manager', 'finance') and partner_id is null)
    or (kind = 'partner' and role is null and partner_id is not null)
  ),
  check (expires_at > created_at)
);
create unique index invitations_pending_uniq on public.invitations
  (organization_id, kind, email, coalesce(partner_id, '00000000-0000-0000-0000-000000000000'::uuid))
  where status = 'pending';
create index invitations_org_idx on public.invitations (organization_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Partner-side helpers
-- ---------------------------------------------------------------------------
create or replace function private.partner_ids_for_user()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select pm.partner_id
  from public.partner_members pm
  join public.partners p on p.id = pm.partner_id
  join public.organizations o on o.id = p.organization_id
  where pm.user_id = (select auth.uid())
    and pm.revoked_at is null
    and p.status <> 'archived'
    and o.status = 'active';
$$;

create or replace function private.is_partner_user(p_partner_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_partner_id in (select private.partner_ids_for_user());
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.partners enable row level security;
alter table public.partner_members enable row level security;
alter table public.partner_notes enable row level security;
alter table public.invitations enable row level security;

-- Partners: staff with partners.read; a partner user can read their own relationship row
-- (it contains no internal data — internal notes live in partner_notes).
create policy partners_staff_read on public.partners for select to authenticated
  using (private.has_permission(organization_id, 'partners.read'));
create policy partners_self_read on public.partners for select to authenticated
  using (private.is_partner_user(id));
-- Writes are performed through the API with permission + quota checks enforced in
-- SECURITY DEFINER functions (see 20261211130700_functions.sql).

create policy partner_members_staff_read on public.partner_members for select to authenticated
  using (private.has_permission(organization_id, 'partners.read'));
create policy partner_members_self_read on public.partner_members for select to authenticated
  using (user_id = (select auth.uid()));

create policy partner_notes_read on public.partner_notes for select to authenticated
  using (deleted_at is null and private.has_permission(organization_id, 'partner_notes.read'));
create policy partner_notes_insert on public.partner_notes for insert to authenticated
  with check (
    private.has_permission(organization_id, 'partner_notes.write')
    and author_id = (select auth.uid())
  );
create policy partner_notes_update on public.partner_notes for update to authenticated
  using (author_id = (select auth.uid()) and private.has_permission(organization_id, 'partner_notes.write'))
  with check (author_id = (select auth.uid()));
revoke update on public.partner_notes from authenticated;
grant update (body, deleted_at) on public.partner_notes to authenticated;

-- Invitations: staff with invitations.manage can list them. token_hash is never selectable.
create policy invitations_staff_read on public.invitations for select to authenticated
  using (private.has_permission(organization_id, 'invitations.manage'));
revoke select on public.invitations from authenticated;
grant select (
  id, organization_id, kind, email, role, partner_id, status, expires_at, invited_by,
  accepted_by, accepted_at, revoked_by, revoked_at, created_at
) on public.invitations to authenticated;

-- Profiles of partner users are readable by staff of the partner's organization.
create policy profiles_partner_user_read on public.profiles for select to authenticated
  using (exists (
    select 1 from public.partner_members pm
    where pm.user_id = profiles.id
      and pm.organization_id in (select private.organization_ids_with_permission('partners.read'))
  ));
