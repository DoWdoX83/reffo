-- reffo. — identities, organizations, RBAC catalog, authorization helpers.

-- ---------------------------------------------------------------------------
-- Profiles (one per auth user — a single reffo account per person)
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email extensions.citext not null,
  full_name text check (char_length(full_name) between 1 and 120),
  avatar_path text,
  locale public.locale_code not null default 'fr',
  timezone text not null default 'Europe/Paris' check (char_length(timezone) between 1 and 64),
  marketing_consent boolean not null default false,
  marketing_consent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_email_idx on public.profiles (email);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();

-- Profiles are created and their e-mail kept in sync from auth.users.
-- Privileges are NEVER derived from user-editable metadata.
create or replace function private.handle_auth_user_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.profiles (id, email, full_name)
    values (
      new.id,
      new.email,
      nullif(left(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), 120), '')
    )
    on conflict (id) do nothing;
  elsif new.email is distinct from old.email then
    update public.profiles set email = new.email where id = new.id;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_auth_user_change();
create trigger on_auth_user_email_updated after update of email on auth.users
  for each row execute function private.handle_auth_user_change();

-- ---------------------------------------------------------------------------
-- Platform administrators (reffo staff). Never grantable by a customer:
-- no RLS write policy exists, rows are managed with privileged access only.
-- ---------------------------------------------------------------------------
create table public.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'super_admin' check (role in ('super_admin', 'support')),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id)
);

-- ---------------------------------------------------------------------------
-- RBAC catalog
-- ---------------------------------------------------------------------------
create table public.roles (
  key text primary key,
  scope text not null check (scope in ('organization', 'partner')),
  rank smallint not null,
  created_at timestamptz not null default now()
);

create table public.permissions (
  key text primary key check (key ~ '^[a-z_]+\.[a-z_]+$'),
  description text not null
);

create table public.role_permissions (
  role_key text not null references public.roles (key) on delete cascade,
  permission_key text not null references public.permissions (key) on delete cascade,
  primary key (role_key, permission_key)
);

insert into public.roles (key, scope, rank) values
  ('owner', 'organization', 100),
  ('admin', 'organization', 80),
  ('finance', 'organization', 60),
  ('manager', 'organization', 50),
  ('partner', 'partner', 10);

insert into public.permissions (key, description) values
  ('organization.read', 'Consulter l''organisation'),
  ('organization.update', 'Modifier l''organisation'),
  ('members.read', 'Consulter les membres'),
  ('members.manage', 'Inviter, modifier et retirer des membres'),
  ('billing.read', 'Consulter l''abonnement'),
  ('billing.manage', 'Gérer l''abonnement'),
  ('settings.manage', 'Gérer les paramètres'),
  ('partners.read', 'Consulter les partenaires'),
  ('partners.create', 'Créer des partenaires'),
  ('partners.update', 'Modifier des partenaires'),
  ('partners.archive', 'Archiver des partenaires'),
  ('partner_notes.read', 'Lire les notes internes partenaires'),
  ('partner_notes.write', 'Écrire des notes internes partenaires'),
  ('invitations.manage', 'Gérer les invitations'),
  ('deals.read', 'Consulter les affaires'),
  ('deals.create', 'Créer des affaires'),
  ('deals.update', 'Modifier des affaires'),
  ('deals.archive', 'Archiver des affaires'),
  ('deal_financials.read', 'Consulter les marges internes'),
  ('deal_financials.write', 'Modifier les marges internes'),
  ('deal_comments.internal', 'Lire et écrire les notes internes'),
  ('deal_comments.shared', 'Lire et écrire les commentaires partagés'),
  ('deal_documents.read', 'Consulter les documents'),
  ('deal_documents.write', 'Ajouter des documents'),
  ('pipelines.manage', 'Personnaliser les pipelines et types d''affaires'),
  ('commission_rules.read', 'Consulter les règles de commission'),
  ('commission_rules.manage', 'Gérer les règles de commission'),
  ('commissions.read', 'Consulter les commissions'),
  ('commissions.approve', 'Valider les commissions'),
  ('commissions.cancel', 'Annuler les commissions'),
  ('commissions.adjust', 'Ajuster les commissions'),
  ('commissions.recalculate', 'Recalculer les commissions non validées'),
  ('payments.read', 'Consulter les paiements'),
  ('payments.create', 'Enregistrer des paiements'),
  ('payments.reverse', 'Annuler des paiements'),
  ('analytics.read', 'Consulter les statistiques'),
  ('exports.read', 'Exporter les données'),
  ('audit.read', 'Consulter le journal d''audit');

-- Owner: everything.
insert into public.role_permissions (role_key, permission_key)
select 'owner', key from public.permissions;

-- Admin: everything except subscription management.
insert into public.role_permissions (role_key, permission_key)
select 'admin', key from public.permissions where key not in ('billing.manage');

-- Manager: operations, no financial internals, no payments.
insert into public.role_permissions (role_key, permission_key)
select 'manager', key from public.permissions where key in (
  'organization.read', 'members.read',
  'partners.read', 'partners.create', 'partners.update', 'partner_notes.read', 'partner_notes.write',
  'invitations.manage',
  'deals.read', 'deals.create', 'deals.update', 'deals.archive',
  'deal_comments.internal', 'deal_comments.shared', 'deal_documents.read', 'deal_documents.write',
  'commission_rules.read', 'commissions.read', 'analytics.read'
);

-- Finance: commissions, payments, exports.
insert into public.role_permissions (role_key, permission_key)
select 'finance', key from public.permissions where key in (
  'organization.read', 'members.read', 'billing.read',
  'partners.read', 'partner_notes.read',
  'deals.read', 'deal_financials.read', 'deal_comments.internal', 'deal_documents.read',
  'commission_rules.read',
  'commissions.read', 'commissions.approve', 'commissions.cancel', 'commissions.adjust', 'commissions.recalculate',
  'payments.read', 'payments.create', 'payments.reverse',
  'analytics.read', 'exports.read'
);

-- ---------------------------------------------------------------------------
-- Organizations
-- ---------------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 120),
  slug extensions.citext not null unique check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$'),
  industry text check (char_length(industry) <= 64),
  default_currency public.currency_code not null default 'EUR',
  country char(2) check (country ~ '^[A-Z]{2}$'),
  status public.organization_status not null default 'active',
  suspended_at timestamptz,
  suspended_reason text,
  onboarding_completed_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz
);
create trigger organizations_updated_at before update on public.organizations
  for each row execute function private.set_updated_at();

create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null references public.roles (key),
  status public.member_status not null default 'active',
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, user_id),
  unique (organization_id, id),
  check (role in ('owner', 'admin', 'manager', 'finance'))
);
create index organization_members_user_idx on public.organization_members (user_id) where status = 'active';
create trigger organization_members_updated_at before update on public.organization_members
  for each row execute function private.set_updated_at();

create table public.organization_settings (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  locale public.locale_code not null default 'fr',
  timezone text not null default 'Europe/Paris',
  deal_reference_prefix text not null default 'AFF' check (deal_reference_prefix ~ '^[A-Z0-9]{2,8}$'),
  deal_reference_counter bigint not null default 0 check (deal_reference_counter >= 0),
  brand_color public.hex_color,
  logo_path text,
  welcome_message text check (char_length(welcome_message) <= 1000),
  contact_email extensions.citext,
  contact_phone text check (char_length(contact_phone) <= 32),
  legal_name text check (char_length(legal_name) <= 160),
  legal_address text check (char_length(legal_address) <= 500),
  registration_number text check (char_length(registration_number) <= 64),
  vat_number text check (char_length(vat_number) <= 32),
  prospect_data_notice text check (char_length(prospect_data_notice) <= 2000),
  data_retention_months integer not null default 120 check (data_retention_months between 12 and 240),
  updated_at timestamptz not null default now()
);
create trigger organization_settings_updated_at before update on public.organization_settings
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Authorization helpers (SECURITY DEFINER to avoid RLS recursion; they only
-- ever answer questions about auth.uid(), never about an arbitrary user).
-- ---------------------------------------------------------------------------
create or replace function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.platform_admins where user_id = (select auth.uid()));
$$;

create or replace function private.member_role(p_organization_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select m.role
  from public.organization_members m
  join public.organizations o on o.id = m.organization_id
  where m.organization_id = p_organization_id
    and m.user_id = (select auth.uid())
    and m.status = 'active'
    and o.status <> 'closed';
$$;

create or replace function private.is_org_member(p_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.member_role(p_organization_id) is not null;
$$;

create or replace function private.has_permission(p_organization_id uuid, p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_members m
    join public.organizations o on o.id = m.organization_id
    join public.role_permissions rp on rp.role_key = m.role
    where m.organization_id = p_organization_id
      and m.user_id = (select auth.uid())
      and m.status = 'active'
      and o.status <> 'closed'
      and rp.permission_key = p_permission
  );
$$;

create or replace function private.organization_ids_with_permission(p_permission text)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.organization_id
  from public.organization_members m
  join public.organizations o on o.id = m.organization_id
  join public.role_permissions rp on rp.role_key = m.role
  where m.user_id = (select auth.uid())
    and m.status = 'active'
    and o.status <> 'closed'
    and rp.permission_key = p_permission;
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.platform_admins enable row level security;
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.organization_settings enable row level security;

-- RBAC catalog: readable by any authenticated user, never writable.
create policy roles_read on public.roles for select to authenticated using (true);
create policy permissions_read on public.permissions for select to authenticated using (true);
create policy role_permissions_read on public.role_permissions for select to authenticated using (true);

-- platform_admins: a user may only learn whether they themselves are an admin.
create policy platform_admins_self on public.platform_admins for select to authenticated
  using (user_id = (select auth.uid()));

-- Organizations: members read; organization.update writes. Creation goes through
-- public.create_organization() so the owner membership is created atomically.
create policy organizations_member_read on public.organizations for select to authenticated
  using (private.is_org_member(id));
create policy organizations_update on public.organizations for update to authenticated
  using (private.has_permission(id, 'organization.update'))
  with check (private.has_permission(id, 'organization.update'));

-- Status/suspension columns are platform-controlled.
revoke update on public.organizations from authenticated;
grant update (name, industry, default_currency, country) on public.organizations to authenticated;

create policy organization_members_read on public.organization_members for select to authenticated
  using (private.has_permission(organization_id, 'members.read') or user_id = (select auth.uid()));
-- Membership changes are performed by SECURITY DEFINER functions enforcing owner rules.

create policy organization_settings_read on public.organization_settings for select to authenticated
  using (private.is_org_member(organization_id));
create policy organization_settings_update on public.organization_settings for update to authenticated
  using (private.has_permission(organization_id, 'settings.manage'))
  with check (private.has_permission(organization_id, 'settings.manage'));
revoke update on public.organization_settings from authenticated;
grant update (
  locale, timezone, deal_reference_prefix, brand_color, logo_path, welcome_message, contact_email,
  contact_phone, legal_name, legal_address, registration_number, vat_number, prospect_data_notice,
  data_retention_months
) on public.organization_settings to authenticated;

-- Profiles: self read/update; colleagues within a shared organization can read
-- the basic profile (name) of fellow members.
create policy profiles_self_read on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy profiles_colleague_read on public.profiles for select to authenticated
  using (exists (
    select 1 from public.organization_members m
    where m.user_id = profiles.id
      and m.organization_id in (select private.organization_ids_with_permission('members.read'))
  ));
create policy profiles_self_update on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
revoke update on public.profiles from authenticated;
grant update (full_name, avatar_path, locale, timezone, marketing_consent, marketing_consent_at)
  on public.profiles to authenticated;

-- anon never touches business tables.
revoke all on all tables in schema public from anon;
