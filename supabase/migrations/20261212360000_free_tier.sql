-- reffo. — free tier granted by reffo staff.
--   * The admin invites a company with N free days; they start when the invited person
--     creates the organization (subscription 'trialing' without Stripe).
--   * When it ends, the organization is read-only until it subscribes.
--   * While on the free tier, commissions cannot be paid through reffo (Stripe Connect);
--     once subscribed, an organization paying off-platform may switch to reffo (one way).

create table public.free_tier_grants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  days integer not null check (days between 1 and 365),
  granted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  consumed_at timestamptz,
  organization_id uuid references public.organizations (id) on delete set null
);
create unique index free_tier_grants_pending_idx on public.free_tier_grants (user_id)
  where consumed_at is null;
alter table public.free_tier_grants enable row level security;

-- ---------------------------------------------------------------------------
-- Entitlements: `free_tier` = trial granted by reffo, no Stripe subscription yet.
-- ---------------------------------------------------------------------------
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
    'trial_ends_at', v_trial_end,
    'free_tier', v_reason = 'trialing' and v_sub.stripe_subscription_id is null
  );
end;
$$;

create function private.organization_in_free_tier(p_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((private.organization_entitlements(p_organization_id) ->> 'free_tier')::boolean, false);
$$;

-- ---------------------------------------------------------------------------
-- Organization creation: a pending free tier grant of the creator applies.
-- ---------------------------------------------------------------------------
create or replace function public.create_organization(
  p_name text,
  p_slug text,
  p_industry text default null,
  p_currency text default 'EUR',
  p_country text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_org uuid;
  v_pipeline uuid;
  v_plan text;
  v_trial_days integer;
  v_status public.subscription_status;
  v_grant public.free_tier_grants%rowtype;
begin
  if v_user is null then
    raise exception 'UNAUTHENTICATED' using errcode = '42501';
  end if;

  -- Anti-abuse: a single account cannot own an unlimited number of organizations.
  if (select count(*) from public.organization_members where user_id = v_user and role = 'owner') >= 5 then
    raise exception 'ORGANIZATION_LIMIT_REACHED' using errcode = 'P0001';
  end if;

  select id, trial_days into v_plan, v_trial_days
    from public.plans where is_active and is_public order by position, id limit 1;
  if v_plan is null then
    raise exception 'NO_ACTIVE_PLAN' using errcode = 'P0001';
  end if;

  select * into v_grant from public.free_tier_grants
   where user_id = v_user and consumed_at is null
   for update;
  if v_grant.id is not null then
    v_trial_days := v_grant.days;
  end if;

  if coalesce(v_trial_days, 0) > 0 then
    v_status := 'trialing';
  elsif private.flag_enabled('billing_enforced', null) then
    v_status := 'incomplete';
  else
    v_status := 'active';
  end if;

  insert into public.organizations (name, slug, industry, default_currency, country, created_by)
  values (trim(p_name), lower(p_slug), nullif(trim(p_industry), ''), coalesce(p_currency, 'EUR'), p_country, v_user)
  returning id into v_org;

  insert into public.organization_settings (organization_id) values (v_org);

  insert into public.subscriptions (organization_id, plan_id, status, trial_ends_at)
  values (
    v_org, v_plan, v_status,
    case when v_status = 'trialing' then now() + make_interval(days => v_trial_days) end
  );

  if v_grant.id is not null then
    update public.free_tier_grants set consumed_at = now(), organization_id = v_org
     where id = v_grant.id;
  end if;

  insert into public.organization_members (organization_id, user_id, role)
  values (v_org, v_user, 'owner');

  insert into public.pipelines (organization_id, name, is_default, position)
  values (v_org, 'Pipeline commercial', true, 0)
  returning id into v_pipeline;

  insert into public.pipeline_stages (organization_id, pipeline_id, name, category, position) values
    (v_org, v_pipeline, 'Nouveau', 'new', 1),
    (v_org, v_pipeline, 'En cours', 'in_progress', 2),
    (v_org, v_pipeline, 'Signé', 'won', 3),
    (v_org, v_pipeline, 'Perdu', 'lost', 4);

  perform private.audit(
    v_org, 'organization.created', 'organization', v_org,
    case when v_grant.id is not null then jsonb_build_object('free_days', v_grant.days) else '{}'::jsonb end);
  return v_org;
end;
$$;

-- ---------------------------------------------------------------------------
-- Payout mode: reffo payments need a subscription; off-platform → reffo allowed once.
-- ---------------------------------------------------------------------------
create or replace function public.set_commission_payout_mode(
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
  if v_current is not null
     and not (v_current = 'off_platform' and p_mode = 'stripe_connect') then
    raise exception 'PAYOUT_MODE_LOCKED' using errcode = 'P0001';
  end if;

  if p_mode = 'stripe_connect' then
    if private.organization_in_free_tier(p_organization_id) then
      raise exception 'FREE_TIER_RESTRICTED' using errcode = 'P0001';
    end if;
    perform private.accept_commission_payout_terms(p_organization_id, p_terms_version, p_collection_day);
  end if;
  update public.organizations set commission_payout_mode = p_mode where id = p_organization_id;
  perform private.audit(
    p_organization_id,
    case when v_current is null then 'organization.payout_mode_chosen' else 'organization.payout_mode_upgraded' end,
    'organization', p_organization_id,
    jsonb_build_object('mode', p_mode, 'terms_version', p_terms_version));
end;
$$;

-- ---------------------------------------------------------------------------
-- Back-office.
-- ---------------------------------------------------------------------------
drop function public.admin_log_company_invitation(uuid, text, boolean);

-- Logs the invitation and stores the free days applied to the next organization the
-- invited person creates (replaces a previous pending grant; 0 = none).
create function public.admin_record_company_invitation(
  p_user_id uuid,
  p_email text,
  p_created boolean,
  p_free_days integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_platform_admin(true);
  if coalesce(p_free_days, 0) not between 0 and 365 then
    raise exception 'VALIDATION_ERROR: free_days' using errcode = 'P0001';
  end if;

  delete from public.free_tier_grants where user_id = p_user_id and consumed_at is null;
  if p_free_days > 0 then
    insert into public.free_tier_grants (user_id, days, granted_by)
    values (p_user_id, p_free_days, (select auth.uid()));
  end if;

  insert into public.audit_logs (actor_id, actor_type, action, entity_type, entity_id, metadata)
  values (
    (select auth.uid()), 'platform_admin', 'admin.company_invited', 'user', p_user_id,
    jsonb_build_object('email', lower(p_email), 'created', p_created, 'free_days', coalesce(p_free_days, 0))
  );
end;
$$;

-- Starts, extends or shortens the free tier of an organization that has no Stripe
-- subscription (an end date in the past ends it now).
create function public.admin_set_free_tier(
  p_organization_id uuid,
  p_ends_at timestamptz,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub public.subscriptions%rowtype;
begin
  perform private.require_platform_admin(true);
  if char_length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'VALIDATION_ERROR: reason' using errcode = 'P0001';
  end if;
  if p_ends_at is null or p_ends_at > now() + interval '2 years' then
    raise exception 'VALIDATION_ERROR: ends_at' using errcode = 'P0001';
  end if;

  select * into v_sub from public.subscriptions where organization_id = p_organization_id for update;
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_sub.stripe_subscription_id is not null then
    raise exception 'ORGANIZATION_SUBSCRIBED' using errcode = 'P0001';
  end if;

  update public.subscriptions
     set status = 'trialing', trial_ends_at = greatest(p_ends_at, now())
   where id = v_sub.id;

  insert into public.audit_logs (organization_id, actor_id, actor_type, action, entity_type, entity_id, metadata)
  values (
    p_organization_id, (select auth.uid()), 'platform_admin', 'admin.free_tier_set', 'organization',
    p_organization_id, jsonb_build_object('ends_at', p_ends_at, 'reason', trim(p_reason))
  );
end;
$$;

revoke execute on function public.admin_record_company_invitation(uuid, text, boolean, integer) from public, anon;
revoke execute on function public.admin_set_free_tier(uuid, timestamptz, text) from public, anon;
grant execute on function public.admin_record_company_invitation(uuid, text, boolean, integer) to authenticated;
grant execute on function public.admin_set_free_tier(uuid, timestamptz, text) to authenticated;
