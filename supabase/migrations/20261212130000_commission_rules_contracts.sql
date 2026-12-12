-- reffo. — commission rule catalogue, partner contracts and advanced electronic signatures.
--
-- Commission rules become a catalogue: the company picks one per partner when inviting
-- them, and the chosen rule version is frozen in the partner contract.
--
-- Contracts are signed by both parties with an advanced electronic signature (eIDAS AES):
--   * the signer is an authenticated user, re-identified at signing time with a one-time
--     code sent to their e-mail (sole control of the signing means);
--   * the contract content is frozen (jsonb) and identified by its SHA-256 hash; each
--     signature records that hash, so any later change is detectable;
--   * signatures are append-only evidence (identity, e-mail, IP, user agent, timestamps).
-- Contract writes go through service-role functions called by the API after authorization.

-- ---------------------------------------------------------------------------
-- Commission rules
-- ---------------------------------------------------------------------------
create type public.payout_schedule as enum ('on_signature', 'monthly', 'quarterly', 'yearly');

alter table public.commission_rule_versions
  add column payout_schedule public.payout_schedule not null default 'on_signature';

-- Several rules may now coexist (catalogue); partners are bound through their contract.
drop index public.commission_rules_scope_uniq;

create or replace function private.check_commission_terms(
  p_basis public.commission_basis,
  p_rate_percent numeric,
  p_fixed_amount_minor bigint,
  p_min_amount_minor bigint,
  p_max_amount_minor bigint
)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_basis not in ('fixed', 'revenue_percentage', 'margin_percentage') then
    raise exception 'VALIDATION_ERROR: unsupported basis' using errcode = 'P0001';
  end if;
  if p_basis = 'fixed' and (p_fixed_amount_minor is null or p_fixed_amount_minor <= 0) then
    raise exception 'VALIDATION_ERROR: fixed amount required' using errcode = 'P0001';
  end if;
  if p_basis <> 'fixed' and (p_rate_percent is null or p_rate_percent <= 0 or p_rate_percent > 100) then
    raise exception 'VALIDATION_ERROR: rate required' using errcode = 'P0001';
  end if;
  if p_min_amount_minor is not null and p_max_amount_minor is not null
     and p_min_amount_minor > p_max_amount_minor then
    raise exception 'VALIDATION_ERROR: min greater than max' using errcode = 'P0001';
  end if;
end;
$$;

create or replace function private.insert_commission_rule_version(
  p_organization_id uuid,
  p_rule_id uuid,
  p_basis public.commission_basis,
  p_rate_percent numeric,
  p_fixed_amount_minor bigint,
  p_min_amount_minor bigint,
  p_max_amount_minor bigint,
  p_payout_schedule public.payout_schedule
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version integer;
  v_id uuid;
begin
  select coalesce(max(version), 0) + 1 into v_version
    from public.commission_rule_versions where rule_id = p_rule_id;

  insert into public.commission_rule_versions (
    organization_id, rule_id, version, basis, currency, fixed_amount_minor, rate_percent,
    min_amount_minor, max_amount_minor, trigger, payout_schedule, created_by
  )
  select p_organization_id, p_rule_id, v_version, p_basis, o.default_currency,
         case when p_basis = 'fixed' then p_fixed_amount_minor end,
         case when p_basis <> 'fixed' then p_rate_percent end,
         case when p_basis <> 'fixed' then p_min_amount_minor end,
         case when p_basis <> 'fixed' then p_max_amount_minor end,
         'deal_signed', p_payout_schedule, (select auth.uid())
    from public.organizations o where o.id = p_organization_id
  returning id into v_id;

  update public.commission_rules set current_version_id = v_id where id = p_rule_id;
  return v_id;
end;
$$;

create or replace function public.create_commission_rule(
  p_organization_id uuid,
  p_name text,
  p_description text,
  p_basis public.commission_basis,
  p_rate_percent numeric,
  p_fixed_amount_minor bigint,
  p_min_amount_minor bigint,
  p_max_amount_minor bigint,
  p_payout_schedule public.payout_schedule
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not private.has_permission(p_organization_id, 'commission_rules.manage') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if not private.can_write(p_organization_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY' using errcode = 'P0001';
  end if;
  perform private.check_commission_terms(
    p_basis, p_rate_percent, p_fixed_amount_minor, p_min_amount_minor, p_max_amount_minor);

  insert into public.commission_rules (organization_id, name, description, created_by)
  values (p_organization_id, trim(p_name), nullif(trim(p_description), ''), (select auth.uid()))
  returning id into v_id;

  perform private.insert_commission_rule_version(
    p_organization_id, v_id, p_basis, p_rate_percent, p_fixed_amount_minor,
    p_min_amount_minor, p_max_amount_minor, p_payout_schedule);
  perform private.audit(p_organization_id, 'commission_rule.created', 'commission_rule', v_id, '{}'::jsonb);
  return v_id;
end;
$$;
grant execute on function public.create_commission_rule(uuid, text, text, public.commission_basis, numeric, bigint, bigint, bigint, public.payout_schedule) to authenticated;

-- Updating a rule creates a new version: signed contracts keep the version they froze.
create or replace function public.update_commission_rule(
  p_rule_id uuid,
  p_name text,
  p_description text,
  p_basis public.commission_basis,
  p_rate_percent numeric,
  p_fixed_amount_minor bigint,
  p_min_amount_minor bigint,
  p_max_amount_minor bigint,
  p_payout_schedule public.payout_schedule
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rule public.commission_rules%rowtype;
begin
  select * into v_rule from public.commission_rules where id = p_rule_id for update;
  if not found or not private.has_permission(v_rule.organization_id, 'commission_rules.manage') then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_rule.archived_at is not null then
    raise exception 'INVALID_STATE: rule archived' using errcode = 'P0001';
  end if;
  if not private.can_write(v_rule.organization_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY' using errcode = 'P0001';
  end if;
  perform private.check_commission_terms(
    p_basis, p_rate_percent, p_fixed_amount_minor, p_min_amount_minor, p_max_amount_minor);

  update public.commission_rules
     set name = trim(p_name), description = nullif(trim(p_description), '')
   where id = p_rule_id;
  perform private.insert_commission_rule_version(
    v_rule.organization_id, p_rule_id, p_basis, p_rate_percent, p_fixed_amount_minor,
    p_min_amount_minor, p_max_amount_minor, p_payout_schedule);
  perform private.audit(v_rule.organization_id, 'commission_rule.updated', 'commission_rule', p_rule_id, '{}'::jsonb);
end;
$$;
grant execute on function public.update_commission_rule(uuid, text, text, public.commission_basis, numeric, bigint, bigint, bigint, public.payout_schedule) to authenticated;

create or replace function public.archive_commission_rule(p_rule_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rule public.commission_rules%rowtype;
begin
  select * into v_rule from public.commission_rules where id = p_rule_id for update;
  if not found or not private.has_permission(v_rule.organization_id, 'commission_rules.manage') then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if not private.can_write(v_rule.organization_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY' using errcode = 'P0001';
  end if;
  update public.commission_rules set archived_at = coalesce(archived_at, now()) where id = p_rule_id;
  perform private.audit(v_rule.organization_id, 'commission_rule.archived', 'commission_rule', p_rule_id, '{}'::jsonb);
end;
$$;
grant execute on function public.archive_commission_rule(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Partner contracts
-- ---------------------------------------------------------------------------
create type public.contract_status as enum ('awaiting_company', 'awaiting_partner', 'signed', 'voided');
create type public.signer_role as enum ('company', 'partner');

create table public.partner_contracts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete restrict,
  partner_id uuid not null,
  commission_rule_version_id uuid not null,
  reference text not null,
  status public.contract_status not null default 'awaiting_company',
  content jsonb not null,
  content_hash text not null check (content_hash ~ '^[0-9a-f]{64}$'),
  company_signed_at timestamptz,
  partner_signed_at timestamptz,
  voided_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id),
  unique (reference),
  foreign key (organization_id, partner_id) references public.partners (organization_id, id) on delete restrict,
  foreign key (organization_id, commission_rule_version_id)
    references public.commission_rule_versions (organization_id, id) on delete restrict,
  check ((status = 'voided') = (voided_at is not null)),
  check (status not in ('awaiting_partner', 'signed') or company_signed_at is not null),
  check (status <> 'signed' or partner_signed_at is not null)
);
create unique index partner_contracts_one_live on public.partner_contracts (partner_id)
  where status <> 'voided';
create trigger partner_contracts_updated_at before update on public.partner_contracts
  for each row execute function private.set_updated_at();

-- Content and its hash never change once the contract exists.
create or replace function private.partner_contract_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.content is distinct from old.content or new.content_hash <> old.content_hash
     or new.partner_id <> old.partner_id or new.organization_id <> old.organization_id
     or new.commission_rule_version_id <> old.commission_rule_version_id then
    raise exception 'IMMUTABLE_FIELD' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger partner_contracts_guard before update on public.partner_contracts
  for each row execute function private.partner_contract_guard();

create table public.contract_signatures (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  contract_id uuid not null,
  role public.signer_role not null,
  user_id uuid not null references auth.users (id) on delete restrict,
  signer_name text not null check (char_length(trim(signer_name)) between 1 and 160),
  signer_email extensions.citext not null,
  content_hash text not null check (content_hash ~ '^[0-9a-f]{64}$'),
  method text not null default 'email_otp',
  otp_verified_at timestamptz not null,
  ip inet,
  user_agent text check (char_length(user_agent) <= 500),
  signed_at timestamptz not null default now(),
  unique (contract_id, role),
  foreign key (organization_id, contract_id) references public.partner_contracts (organization_id, id) on delete restrict
);
create trigger contract_signatures_immutable before update or delete on public.contract_signatures
  for each row execute function private.forbid_mutation();

-- One-time signing codes (hashed). Service role only.
create table public.signature_challenges (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.partner_contracts (id) on delete cascade,
  role public.signer_role not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  code_hash text not null check (code_hash ~ '^[0-9a-f]{64}$'),
  attempts integer not null default 0 check (attempts between 0 and 10),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index signature_challenges_lookup on public.signature_challenges (contract_id, role, user_id, created_at desc);

alter table public.partner_contracts enable row level security;
alter table public.contract_signatures enable row level security;
alter table public.signature_challenges enable row level security;

create policy partner_contracts_read on public.partner_contracts for select to authenticated
  using (private.has_permission(organization_id, 'partners.read'));
create policy contract_signatures_read on public.contract_signatures for select to authenticated
  using (private.has_permission(organization_id, 'partners.read'));

revoke insert, update, delete on public.partner_contracts, public.contract_signatures from anon, authenticated;
revoke all on public.signature_challenges from anon, authenticated;

-- Creates the contract of a partner (replacing an unsigned one). Service role only:
-- the API authorizes the caller and builds the content from the frozen rule version.
create or replace function public.create_partner_contract(
  p_partner_id uuid,
  p_rule_version_id uuid,
  p_content jsonb,
  p_created_by uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
  v_id uuid := gen_random_uuid();
begin
  select organization_id into v_org from public.partners where id = p_partner_id for update;
  if v_org is null then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if exists (
    select 1 from public.partner_contracts
     where partner_id = p_partner_id and status in ('awaiting_partner', 'signed')
  ) then
    raise exception 'INVALID_STATE: contract already signed by the company' using errcode = 'P0001';
  end if;
  update public.partner_contracts
     set status = 'voided', voided_at = now()
   where partner_id = p_partner_id and status = 'awaiting_company';

  insert into public.partner_contracts (
    id, organization_id, partner_id, commission_rule_version_id, reference, content, content_hash, created_by
  ) values (
    v_id, v_org, p_partner_id, p_rule_version_id,
    'CTR-' || to_char(now(), 'YYYY') || '-' || upper(substr(replace(v_id::text, '-', ''), 1, 8)),
    p_content, encode(extensions.digest(p_content::text, 'sha256'), 'hex'), p_created_by
  );
  perform private.audit(v_org, 'contract.created', 'partner_contract', v_id,
    jsonb_build_object('partner_id', p_partner_id));
  return v_id;
end;
$$;
revoke execute on function public.create_partner_contract(uuid, uuid, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.create_partner_contract(uuid, uuid, jsonb, uuid) to service_role;

-- Records a verified signature and advances the contract. Service role only: the API
-- checks the signer's right to sign and the one-time code beforehand.
create or replace function public.record_contract_signature(
  p_contract_id uuid,
  p_role public.signer_role,
  p_user_id uuid,
  p_signer_name text,
  p_signer_email text,
  p_otp_verified_at timestamptz,
  p_ip inet,
  p_user_agent text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_contract public.partner_contracts%rowtype;
begin
  select * into v_contract from public.partner_contracts where id = p_contract_id for update;
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_contract.content_hash <> encode(extensions.digest(v_contract.content::text, 'sha256'), 'hex') then
    raise exception 'INVALID_STATE: contract integrity check failed' using errcode = 'P0001';
  end if;
  if (p_role = 'company' and v_contract.status <> 'awaiting_company')
     or (p_role = 'partner' and v_contract.status <> 'awaiting_partner') then
    raise exception 'INVALID_STATE: contract is %', v_contract.status using errcode = 'P0001';
  end if;

  insert into public.contract_signatures (
    organization_id, contract_id, role, user_id, signer_name, signer_email, content_hash,
    otp_verified_at, ip, user_agent
  ) values (
    v_contract.organization_id, p_contract_id, p_role, p_user_id, trim(p_signer_name),
    lower(p_signer_email), v_contract.content_hash, p_otp_verified_at, p_ip, left(p_user_agent, 500)
  );

  if p_role = 'company' then
    update public.partner_contracts
       set status = 'awaiting_partner', company_signed_at = now()
     where id = p_contract_id;
  else
    update public.partner_contracts
       set status = 'signed', partner_signed_at = now()
     where id = p_contract_id;
  end if;

  perform private.audit(v_contract.organization_id, 'contract.signed', 'partner_contract', p_contract_id,
    jsonb_build_object('role', p_role, 'content_hash', v_contract.content_hash));
end;
$$;
revoke execute on function public.record_contract_signature(uuid, public.signer_role, uuid, text, text, timestamptz, inet, text) from public, anon, authenticated;
grant execute on function public.record_contract_signature(uuid, public.signer_role, uuid, text, text, timestamptz, inet, text) to service_role;

-- ---------------------------------------------------------------------------
-- Joining a company as a partner requires the contract signed by both parties.
-- ---------------------------------------------------------------------------
create or replace function private.require_signed_contract(p_partner_id uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.partner_contracts where partner_id = p_partner_id and status = 'signed'
  ) then
    raise exception 'INVALID_STATE: partner contract must be signed first' using errcode = 'P0001';
  end if;
end;
$$;

create or replace function public.accept_invitation(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_email text;
  v_confirmed timestamptz;
  v_inv public.invitations%rowtype;
begin
  if v_user is null then
    raise exception 'UNAUTHENTICATED' using errcode = '42501';
  end if;

  select * into v_inv from public.invitations
   where token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
   for update;
  if not found then
    raise exception 'INVITATION_INVALID' using errcode = 'P0002';
  end if;
  if v_inv.status <> 'pending' then
    raise exception 'INVITATION_INVALID: %', v_inv.status using errcode = 'P0001';
  end if;
  if v_inv.expires_at <= now() then
    update public.invitations set status = 'expired' where id = v_inv.id;
    raise exception 'INVITATION_EXPIRED' using errcode = 'P0001';
  end if;

  select email, email_confirmed_at into v_email, v_confirmed from auth.users where id = v_user;
  if v_confirmed is null then
    raise exception 'EMAIL_NOT_VERIFIED' using errcode = '42501';
  end if;
  if lower(v_email) <> lower(v_inv.email::text) then
    raise exception 'INVITATION_EMAIL_MISMATCH' using errcode = '42501';
  end if;

  if v_inv.kind = 'member' then
    insert into public.organization_members (organization_id, user_id, role, invited_by)
    values (v_inv.organization_id, v_user, v_inv.role, v_inv.invited_by)
    on conflict (organization_id, user_id) do update
      set status = 'active',
          role = case when public.organization_members.role = 'owner' then 'owner' else excluded.role end;
  else
    perform private.require_signed_contract(v_inv.partner_id);
    insert into public.partner_members (organization_id, partner_id, user_id, role)
    values (v_inv.organization_id, v_inv.partner_id, v_user, 'owner')
    on conflict (partner_id, user_id) do update set revoked_at = null;
    update public.partners set status = 'active'
     where id = v_inv.partner_id and status in ('draft', 'invited');
  end if;

  update public.invitations
     set status = 'accepted', accepted_by = v_user, accepted_at = now()
   where id = v_inv.id;

  perform private.audit(v_inv.organization_id, 'invitation.accepted', 'invitation', v_inv.id,
    jsonb_build_object('kind', v_inv.kind));
  perform private.enqueue_outbox(v_inv.organization_id, 'invitation.accepted',
    jsonb_build_object('invitation_id', v_inv.id), 'invitation.accepted:' || v_inv.id);

  return jsonb_build_object(
    'kind', v_inv.kind,
    'organization_id', v_inv.organization_id,
    'partner_id', v_inv.partner_id
  );
end;
$$;

create or replace function public.accept_partner_invitation(p_invitation_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_email text;
  v_confirmed timestamptz;
  v_inv public.invitations%rowtype;
begin
  if v_user is null then
    raise exception 'UNAUTHENTICATED' using errcode = '42501';
  end if;
  select email, email_confirmed_at into v_email, v_confirmed from auth.users where id = v_user;

  select * into v_inv from public.invitations
   where id = p_invitation_id and kind = 'partner'
   for update;
  if not found or lower(v_inv.email::text) <> lower(v_email) then
    raise exception 'INVITATION_INVALID' using errcode = 'P0002';
  end if;
  if v_confirmed is null then
    raise exception 'EMAIL_NOT_VERIFIED' using errcode = '42501';
  end if;
  if v_inv.status <> 'pending' then
    raise exception 'INVITATION_INVALID: %', v_inv.status using errcode = 'P0001';
  end if;
  if v_inv.expires_at <= now() then
    update public.invitations set status = 'expired' where id = v_inv.id;
    raise exception 'INVITATION_EXPIRED' using errcode = 'P0001';
  end if;
  perform private.require_signed_contract(v_inv.partner_id);

  insert into public.partner_members (organization_id, partner_id, user_id, role)
  values (v_inv.organization_id, v_inv.partner_id, v_user, 'owner')
  on conflict (partner_id, user_id) do update set revoked_at = null;
  update public.partners set status = 'active'
   where id = v_inv.partner_id and status in ('draft', 'invited');
  update public.invitations
     set status = 'accepted', accepted_by = v_user, accepted_at = now()
   where id = v_inv.id;

  perform private.audit(v_inv.organization_id, 'invitation.accepted', 'invitation', v_inv.id,
    jsonb_build_object('kind', 'partner'));
  perform private.enqueue_outbox(v_inv.organization_id, 'invitation.accepted',
    jsonb_build_object('invitation_id', v_inv.id), 'invitation.accepted:' || v_inv.id);

  return jsonb_build_object('organization_id', v_inv.organization_id, 'partner_id', v_inv.partner_id);
end;
$$;

-- The pending invitation also exposes the contract the partner must sign.
drop function public.my_pending_partner_invitations();
create function public.my_pending_partner_invitations()
returns table (
  id uuid,
  partner_id uuid,
  organization_name text,
  partner_display_name text,
  contract_id uuid,
  expires_at timestamptz,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, i.partner_id, o.name, p.display_name,
         (select c.id from public.partner_contracts c
           where c.partner_id = i.partner_id and c.status in ('awaiting_partner', 'signed')),
         i.expires_at, i.created_at
    from public.invitations i
    join public.organizations o on o.id = i.organization_id
    join public.partners p on p.id = i.partner_id
    join auth.users u on u.id = (select auth.uid())
   where i.kind = 'partner'
     and i.status = 'pending'
     and i.expires_at > now()
     and u.email_confirmed_at is not null
     and lower(i.email::text) = lower(u.email)
     and o.status = 'active'
   order by i.created_at desc;
$$;
grant execute on function public.my_pending_partner_invitations() to authenticated;
