-- reffo. — terms of the payout mode via reffo, debit day, editable fee schedule.
--
-- * Fees are not available from Stripe ahead of a payment: the published rates live in
--   one editable row (no deploy to update them), read by the fee function, the UI and
--   the terms the company accepts.
-- * Choosing "via reffo" requires accepting the current terms: the acceptance is kept
--   with the fee schedule shown, as evidence.
-- * Each company chooses the day of the month it is debited (1–28, default 5).
-- * A company paying via reffo cannot invite partners before signing its SEPA mandate.

create table public.commission_fee_schedule (
  id boolean primary key default true check (id),
  terms_version text not null check (char_length(terms_version) between 1 and 40),
  debit_fixed_minor integer not null check (debit_fixed_minor >= 0),
  partner_fixed_minor integer not null check (partner_fixed_minor >= 0),
  partner_rate_bps integer not null check (partner_rate_bps between 0 and 10000),
  currency public.currency_code not null default 'EUR',
  updated_at timestamptz not null default now()
);
create trigger commission_fee_schedule_updated_at before update on public.commission_fee_schedule
  for each row execute function private.set_updated_at();
alter table public.commission_fee_schedule enable row level security;
create policy commission_fee_schedule_read on public.commission_fee_schedule for select to authenticated
  using (true);
revoke insert, update, delete on public.commission_fee_schedule from anon, authenticated;

-- Stripe rates (Dec. 2026): SEPA debit 0.35 €; per partner and month, Connect active
-- account 2 € + payout 0.10 € and 0.25 %.
insert into public.commission_fee_schedule (terms_version, debit_fixed_minor, partner_fixed_minor, partner_rate_bps)
values ('2026-12-12', 35, 210, 25);

create or replace function private.commission_collection_fee(p_partner_amounts bigint[])
returns bigint
language sql
stable
set search_path = ''
as $$
  select s.debit_fixed_minor + coalesce((
           select sum(s.partner_fixed_minor + ceil(a * s.partner_rate_bps / 10000.0))::bigint
             from unnest(p_partner_amounts) as a), 0)
    from public.commission_fee_schedule s;
$$;

alter table public.organizations
  add column commission_collection_day smallint not null default 5
    check (commission_collection_day between 1 and 28);

create table public.commission_payout_terms_acceptances (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  terms_version text not null,
  fee_schedule jsonb not null,
  collection_day smallint not null,
  accepted_at timestamptz not null default now()
);
create index commission_payout_terms_acceptances_org_idx
  on public.commission_payout_terms_acceptances (organization_id, accepted_at desc);
alter table public.commission_payout_terms_acceptances enable row level security;
create policy commission_payout_terms_acceptances_read on public.commission_payout_terms_acceptances
  for select to authenticated
  using (private.has_permission(organization_id, 'payments.read'));
revoke insert, update, delete on public.commission_payout_terms_acceptances from anon, authenticated;

create function private.accept_commission_payout_terms(
  p_organization_id uuid,
  p_terms_version text,
  p_collection_day smallint
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_schedule public.commission_fee_schedule;
begin
  select * into v_schedule from public.commission_fee_schedule;
  if p_terms_version is null or p_terms_version <> v_schedule.terms_version then
    raise exception 'TERMS_NOT_ACCEPTED' using errcode = 'P0001';
  end if;
  if p_collection_day is null or p_collection_day not between 1 and 28 then
    raise exception 'VALIDATION_ERROR: collection day' using errcode = 'P0001';
  end if;
  insert into public.commission_payout_terms_acceptances (
    organization_id, user_id, terms_version, fee_schedule, collection_day)
  values (
    p_organization_id, (select auth.uid()), v_schedule.terms_version,
    to_jsonb(v_schedule) - 'id' - 'updated_at', p_collection_day);
  update public.organizations set commission_collection_day = p_collection_day
   where id = p_organization_id;
end;
$$;

drop function public.set_commission_payout_mode(uuid, public.commission_payout_mode);
create function public.set_commission_payout_mode(
  p_organization_id uuid,
  p_mode public.commission_payout_mode,
  p_terms_version text default null,
  p_collection_day smallint default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current public.commission_payout_mode;
begin
  if not private.has_permission(p_organization_id, 'commission_rules.manage') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if not private.can_write(p_organization_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY' using errcode = 'P0001';
  end if;

  select commission_payout_mode into v_current
    from public.organizations where id = p_organization_id for update;
  if v_current is not null then
    raise exception 'PAYOUT_MODE_LOCKED' using errcode = 'P0001';
  end if;

  if p_mode = 'stripe_connect' then
    perform private.accept_commission_payout_terms(p_organization_id, p_terms_version, p_collection_day);
  end if;
  update public.organizations set commission_payout_mode = p_mode where id = p_organization_id;
  perform private.audit(
    p_organization_id, 'organization.payout_mode_chosen', 'organization', p_organization_id,
    jsonb_build_object('mode', p_mode, 'terms_version', p_terms_version));
end;
$$;
grant execute on function public.set_commission_payout_mode(uuid, public.commission_payout_mode, text, smallint) to authenticated;

-- Local development: records the terms when switching freely (service role only).
create function public.dev_accept_commission_payout_terms(
  p_organization_id uuid,
  p_terms_version text,
  p_collection_day smallint
)
returns void
language sql
security definer
set search_path = ''
as $$
  select private.accept_commission_payout_terms(p_organization_id, p_terms_version, p_collection_day);
$$;
revoke execute on function public.dev_accept_commission_payout_terms(uuid, text, smallint) from public, anon, authenticated;
grant execute on function public.dev_accept_commission_payout_terms(uuid, text, smallint) to service_role;

create function public.set_commission_collection_day(p_organization_id uuid, p_day smallint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.has_permission(p_organization_id, 'commission_rules.manage') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if not private.can_write(p_organization_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY' using errcode = 'P0001';
  end if;
  if p_day is null or p_day not between 1 and 28 then
    raise exception 'VALIDATION_ERROR: collection day' using errcode = 'P0001';
  end if;
  update public.organizations set commission_collection_day = p_day where id = p_organization_id;
  perform private.audit(
    p_organization_id, 'organization.collection_day_changed', 'organization', p_organization_id,
    jsonb_build_object('day', p_day));
end;
$$;
grant execute on function public.set_commission_collection_day(uuid, smallint) to authenticated;

-- One debit per company and month, on (or after, if the cron missed it) its chosen day.
create or replace function public.commission_collection_candidates()
returns table (organization_id uuid, period_month date, currency public.currency_code)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct c.organization_id, c.period_month, c.currency
    from private.collectable_commissions() c
    join public.organizations o on o.id = c.organization_id
   where extract(day from now() at time zone private.organization_timezone(o.id))
         >= o.commission_collection_day
     and not exists (
       select 1 from public.commission_collections cc
        where cc.organization_id = o.id
          and cc.created_at >= (date_trunc('month', now() at time zone private.organization_timezone(o.id))
                                at time zone private.organization_timezone(o.id)))
   order by c.organization_id, c.period_month;
$$;

create or replace function public.create_invitation(
  p_organization_id uuid,
  p_kind public.invitation_kind,
  p_email text,
  p_role text default null,
  p_partner_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_id uuid;
  v_limit integer;
  v_count integer;
begin
  if not private.has_permission(p_organization_id, 'invitations.manage') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if not private.can_write(p_organization_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY' using errcode = 'P0001';
  end if;
  if p_kind = 'partner' and exists (
       select 1 from public.organizations
        where id = p_organization_id and commission_payout_mode = 'stripe_connect')
     and not exists (
       select 1 from public.commission_debit_mandates where organization_id = p_organization_id) then
    raise exception 'MANDATE_REQUIRED' using errcode = 'P0001';
  end if;
  if p_kind = 'member' then
    if not private.has_permission(p_organization_id, 'members.manage') then
      raise exception 'FORBIDDEN' using errcode = '42501';
    end if;
    v_limit := (private.organization_entitlements(p_organization_id) ->> 'max_internal_members')::integer;
    if v_limit is not null then
      select count(*) into v_count from public.organization_members
       where organization_id = p_organization_id and status = 'active';
      if v_count >= v_limit then
        raise exception 'QUOTA_EXCEEDED: max_internal_members=%', v_limit using errcode = 'P0001';
      end if;
    end if;
  end if;

  -- A resend replaces the previous pending invitation for the same target.
  update public.invitations
     set status = 'revoked', revoked_at = now(), revoked_by = v_user
   where organization_id = p_organization_id and kind = p_kind and email = lower(trim(p_email))
     and partner_id is not distinct from p_partner_id and status = 'pending';

  insert into public.invitations (organization_id, kind, email, role, partner_id, token_hash, expires_at, invited_by)
  values (
    p_organization_id, p_kind, lower(trim(p_email)), p_role, p_partner_id,
    encode(extensions.gen_random_bytes(32), 'hex'),
    now() + interval '7 days',
    v_user
  )
  returning id into v_id;

  if p_kind = 'partner' then
    update public.partners set status = 'invited'
     where organization_id = p_organization_id and id = p_partner_id and status = 'draft';
  end if;

  perform private.enqueue_outbox(p_organization_id, 'invitation.created', jsonb_build_object('invitation_id', v_id), 'invitation.created:' || v_id);
  perform private.audit(p_organization_id, 'invitation.created', 'invitation', v_id,
    jsonb_build_object('kind', p_kind, 'role', p_role, 'partner_id', p_partner_id));
  return v_id;
end;
$$;
