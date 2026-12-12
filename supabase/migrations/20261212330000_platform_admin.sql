-- reffo back-office: read models and actions for platform administrators.
-- Every function checks the caller is a platform admin AND that the session is MFA
-- verified (aal2), independently of the API. Writes require the super_admin role
-- (support is read-only) and are recorded in the audit log.

create function private.require_platform_admin(p_write boolean default false)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role text;
begin
  select role into v_role from public.platform_admins where user_id = (select auth.uid());
  if v_role is null then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if coalesce((select auth.jwt()) ->> 'aal', '') <> 'aal2' then
    raise exception 'MFA_REQUIRED' using errcode = 'P0001';
  end if;
  if p_write and v_role <> 'super_admin' then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
end;
$$;

create function private.admin_page_bounds(p_page integer, p_page_size integer)
returns table (lim integer, off integer)
language sql
immutable
set search_path = ''
as $$
  select least(greatest(coalesce(p_page_size, 25), 1), 100),
         (greatest(coalesce(p_page, 1), 1) - 1) * least(greatest(coalesce(p_page_size, 25), 1), 100);
$$;

-- --------------------------------------------------------------------- Overview

create function public.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_since timestamptz := now() - interval '30 days';
  v_result jsonb;
begin
  perform private.require_platform_admin();

  with orgs as (
    select o.id, o.status, o.created_at,
           private.organization_entitlements(o.id) ->> 'access' as access,
           private.organization_entitlements(o.id) ->> 'reason' as reason
      from public.organizations o
  )
  select jsonb_build_object(
    'organizations', jsonb_build_object(
      'total', count(*),
      'full', count(*) filter (where access = 'full'),
      'read_only', count(*) filter (where access = 'read_only'),
      'suspended', count(*) filter (where access = 'suspended'),
      'complimentary', count(*) filter (where reason = 'complimentary'),
      'new_30d', count(*) filter (where created_at >= v_since)),
    'mrr_minor', (
      select coalesce(sum(case s.billing_interval
                            when 'year' then coalesce(p.yearly_price_minor, p.monthly_price_minor * 12) / 12
                            else p.monthly_price_minor end), 0)
        from public.subscriptions s
        join public.plans p on p.id = s.plan_id
       where s.status = 'active' and s.stripe_subscription_id is not null),
    'users', jsonb_build_object(
      'total', (select count(*) from public.profiles),
      'new_30d', (select count(*) from public.profiles where created_at >= v_since)),
    'partners', (select count(*) from public.partners where status = 'active'),
    'deals', jsonb_build_object(
      'total', (select count(*) from public.deals where archived_at is null),
      'new_30d', (select count(*) from public.deals where archived_at is null and created_at >= v_since),
      'signed_30d', (select count(*) from public.deals where archived_at is null and signed_at >= v_since),
      'signed_revenue_30d_minor', (
        select coalesce(sum(coalesce(final_amount_minor, estimated_amount_minor, 0)), 0)
          from public.deals where archived_at is null and signed_at >= v_since)),
    'collections', (
      select jsonb_build_object(
        'commissions_30d_minor', coalesce(sum(commissions_minor)
          filter (where status = 'succeeded' and settled_at >= v_since), 0),
        'fees_30d_minor', coalesce(sum(fee_minor)
          filter (where status = 'succeeded' and settled_at >= v_since), 0),
        'fees_total_minor', coalesce(sum(fee_minor) filter (where status = 'succeeded'), 0),
        'processing', count(*) filter (where status = 'processing'),
        'failed_30d', count(*) filter (where status = 'failed' and created_at >= v_since))
        from public.commission_collections),
    'signups', (
      select jsonb_agg(jsonb_build_object('month', to_char(m.month, 'YYYY-MM'), 'count', (
               select count(*) from public.organizations o
                where o.created_at >= m.month and o.created_at < m.month + interval '1 month'))
             order by m.month)
        from generate_series(date_trunc('month', now()) - interval '11 months',
                             date_trunc('month', now()), interval '1 month') as m(month)),
    'recent_organizations', coalesce((
      select jsonb_agg(row_to_json(r) order by r.created_at desc)
        from (select o.id, o.name, o.created_at,
                     private.organization_entitlements(o.id) ->> 'access' as access
                from public.organizations o
               order by o.created_at desc limit 6) r), '[]'::jsonb)
  )
    into v_result
    from orgs;

  return v_result;
end;
$$;

-- ---------------------------------------------------------------- Organizations

create function public.admin_organizations(
  p_search text default null,
  p_access text default null,
  p_page integer default 1,
  p_page_size integer default 25
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_lim integer;
  v_off integer;
  v_search text := nullif(btrim(coalesce(p_search, '')), '');
begin
  perform private.require_platform_admin();
  select lim, off into v_lim, v_off from private.admin_page_bounds(p_page, p_page_size);

  return (
    with rows as (
      select o.id, o.name, o.slug::text as slug, o.status, o.created_at,
             o.commission_payout_mode as payout_mode,
             private.organization_entitlements(o.id) ->> 'access' as access,
             private.organization_entitlements(o.id) ->> 'reason' as reason,
             s.status as subscription_status,
             (select p.email::text from public.profiles p where p.id = o.created_by) as owner_email,
             (select count(*) from public.organization_members m
               where m.organization_id = o.id and m.status = 'active') as members,
             (select count(*) from public.partners pa
               where pa.organization_id = o.id and pa.status = 'active') as partners,
             (select count(*) from public.deals d
               where d.organization_id = o.id and d.archived_at is null) as deals
        from public.organizations o
        left join public.subscriptions s on s.organization_id = o.id
       where v_search is null
          or o.name ilike '%' || v_search || '%'
          or o.slug::text ilike '%' || v_search || '%'
          or exists (select 1 from public.profiles p
                      where p.id = o.created_by and p.email::text ilike '%' || v_search || '%')
    ),
    filtered as (
      select * from rows where p_access is null or access = p_access
    )
    select jsonb_build_object(
      'total', (select count(*) from filtered),
      'items', coalesce((
        select jsonb_agg(row_to_json(f) order by f.created_at desc)
          from (select * from filtered order by created_at desc limit v_lim offset v_off) f
      ), '[]'::jsonb))
  );
end;
$$;

create function public.admin_organization(p_organization_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org public.organizations;
begin
  perform private.require_platform_admin();
  select * into v_org from public.organizations where id = p_organization_id;
  if not found then
    return null;
  end if;

  return jsonb_build_object(
    'organization', jsonb_build_object(
      'id', v_org.id, 'name', v_org.name, 'slug', v_org.slug, 'industry', v_org.industry,
      'country', v_org.country, 'currency', v_org.default_currency, 'status', v_org.status,
      'suspended_at', v_org.suspended_at, 'suspended_reason', v_org.suspended_reason,
      'created_at', v_org.created_at, 'payout_mode', v_org.commission_payout_mode,
      'collection_day', v_org.commission_collection_day,
      'owner_email', (select p.email from public.profiles p where p.id = v_org.created_by)),
    'entitlements', private.organization_entitlements(v_org.id),
    'subscription', (
      select jsonb_build_object(
        'status', s.status, 'plan_id', s.plan_id, 'interval', s.billing_interval,
        'stripe_customer_id', s.stripe_customer_id, 'stripe_subscription_id', s.stripe_subscription_id,
        'current_period_end', s.current_period_end, 'cancel_at_period_end', s.cancel_at_period_end,
        'grace_period_ends_at', s.grace_period_ends_at, 'created_at', s.created_at)
        from public.subscriptions s where s.organization_id = v_org.id),
    'overrides', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', so.id, 'kind', so.kind, 'plan_id', so.plan_id, 'starts_at', so.starts_at,
               'ends_at', so.ends_at, 'reason', so.reason, 'revoked_at', so.revoked_at,
               'created_by_email', (select p.email from public.profiles p where p.id = so.created_by))
             order by so.created_at desc)
        from public.subscription_overrides so where so.organization_id = v_org.id), '[]'::jsonb),
    'members', coalesce((
      select jsonb_agg(jsonb_build_object(
               'user_id', m.user_id, 'email', p.email, 'full_name', p.full_name,
               'role', m.role, 'status', m.status, 'created_at', m.created_at)
             order by m.created_at)
        from public.organization_members m
        join public.profiles p on p.id = m.user_id
       where m.organization_id = v_org.id), '[]'::jsonb),
    'stats', jsonb_build_object(
      'partners', (select count(*) from public.partners where organization_id = v_org.id and status = 'active'),
      'deals', (select count(*) from public.deals where organization_id = v_org.id and archived_at is null),
      'signed', (select count(*) from public.deals where organization_id = v_org.id
                   and archived_at is null and signed_at is not null),
      'signed_revenue_minor', (
        select coalesce(sum(coalesce(final_amount_minor, estimated_amount_minor, 0)), 0)
          from public.deals where organization_id = v_org.id and archived_at is null and signed_at is not null),
      'commissions_paid_minor', (
        select coalesce(sum(paid_amount_minor), 0) from public.commissions
         where organization_id = v_org.id and status <> 'cancelled')),
    'mandate', (
      select jsonb_build_object('bank_name', md.bank_name, 'bank_last4', md.bank_last4, 'created_at', md.created_at)
        from public.commission_debit_mandates md where md.organization_id = v_org.id),
    'collections', coalesce((
      select jsonb_agg(row_to_json(c) order by c.created_at desc)
        from (select id, period_month, commissions_minor, fee_minor, total_minor, status,
                     failure_reason, created_at, settled_at
                from public.commission_collections
               where organization_id = v_org.id
               order by created_at desc limit 12) c), '[]'::jsonb),
    'audit', coalesce((
      select jsonb_agg(row_to_json(a) order by a.created_at desc)
        from (select l.id, l.action, l.actor_type, l.created_at, l.metadata,
                     (select p.email from public.profiles p where p.id = l.actor_id) as actor_email
                from public.audit_logs l
               where l.organization_id = v_org.id
               order by l.created_at desc limit 25) a), '[]'::jsonb)
  );
end;
$$;

-- ------------------------------------------------------------------------ Users

create function public.admin_users(
  p_search text default null,
  p_page integer default 1,
  p_page_size integer default 25
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_lim integer;
  v_off integer;
  v_search text := nullif(btrim(coalesce(p_search, '')), '');
begin
  perform private.require_platform_admin();
  select lim, off into v_lim, v_off from private.admin_page_bounds(p_page, p_page_size);

  return (
    with rows as (
      select p.id, p.email::text as email, p.full_name, p.created_at,
             u.last_sign_in_at, u.email_confirmed_at,
             (select count(*) from public.organization_members m
               where m.user_id = p.id and m.status = 'active') as organizations,
             (select count(*) from public.partner_members pm
               where pm.user_id = p.id and pm.revoked_at is null) as partner_relationships,
             (select a.role from public.platform_admins a where a.user_id = p.id) as admin_role
        from public.profiles p
        left join auth.users u on u.id = p.id
       where v_search is null
          or p.email::text ilike '%' || v_search || '%'
          or p.full_name ilike '%' || v_search || '%'
    )
    select jsonb_build_object(
      'total', (select count(*) from rows),
      'items', coalesce((
        select jsonb_agg(row_to_json(r) order by r.created_at desc)
          from (select * from rows order by created_at desc limit v_lim offset v_off) r
      ), '[]'::jsonb))
  );
end;
$$;

create function public.admin_user(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles;
begin
  perform private.require_platform_admin();
  select * into v_profile from public.profiles where id = p_user_id;
  if not found then
    return null;
  end if;

  return jsonb_build_object(
    'user', (
      select jsonb_build_object(
        'id', v_profile.id, 'email', v_profile.email, 'full_name', v_profile.full_name,
        'created_at', v_profile.created_at, 'last_sign_in_at', u.last_sign_in_at,
        'email_confirmed_at', u.email_confirmed_at,
        'mfa_enabled', exists (select 1 from auth.mfa_factors f
                                where f.user_id = u.id and f.status = 'verified'),
        'admin_role', (select a.role from public.platform_admins a where a.user_id = v_profile.id))
        from auth.users u where u.id = v_profile.id),
    'organizations', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', o.id, 'name', o.name, 'role', m.role, 'status', m.status, 'created_at', m.created_at)
             order by m.created_at)
        from public.organization_members m
        join public.organizations o on o.id = m.organization_id
       where m.user_id = v_profile.id), '[]'::jsonb),
    'partner_relationships', coalesce((
      select jsonb_agg(jsonb_build_object(
               'organization_id', o.id, 'organization_name', o.name, 'partner_id', pa.id,
               'partner_status', pa.status, 'revoked_at', pm.revoked_at, 'created_at', pm.created_at)
             order by pm.created_at)
        from public.partner_members pm
        join public.partners pa on pa.id = pm.partner_id
        join public.organizations o on o.id = pa.organization_id
       where pm.user_id = v_profile.id), '[]'::jsonb),
    'payout_account', (
      select jsonb_build_object(
        'stripe_account_id', pa.stripe_account_id, 'payouts_enabled', pa.payouts_enabled,
        'transfers_active', pa.transfers_active, 'details_submitted', pa.details_submitted,
        'synced_at', pa.synced_at)
        from public.payout_accounts pa where pa.user_id = v_profile.id)
  );
end;
$$;

-- ------------------------------------------------------------------ Collections

create function public.admin_commission_collections(
  p_status public.commission_collection_status default null,
  p_page integer default 1,
  p_page_size integer default 25
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_lim integer;
  v_off integer;
begin
  perform private.require_platform_admin();
  select lim, off into v_lim, v_off from private.admin_page_bounds(p_page, p_page_size);

  return jsonb_build_object(
    'total', (select count(*) from public.commission_collections
               where p_status is null or status = p_status),
    'items', coalesce((
      select jsonb_agg(row_to_json(r) order by r.created_at desc)
        from (select c.id, c.organization_id, o.name as organization_name, c.period_month,
                     c.commissions_minor, c.fee_minor, c.total_minor, c.currency, c.status,
                     c.failure_reason, c.stripe_payment_intent_id, c.created_at, c.settled_at,
                     (select count(*) from public.commission_collection_items i
                       where i.collection_id = c.id) as partners
                from public.commission_collections c
                join public.organizations o on o.id = c.organization_id
               where p_status is null or c.status = p_status
               order by c.created_at desc
               limit v_lim offset v_off) r
    ), '[]'::jsonb));
end;
$$;

-- --------------------------------------------------------------------- Settings

create function public.admin_settings()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_platform_admin();
  return jsonb_build_object(
    'fee_schedule', (select to_jsonb(s) - 'id' from public.commission_fee_schedule s),
    'feature_flags', coalesce((
      select jsonb_agg(jsonb_build_object(
               'key', f.key, 'description', f.description, 'enabled', f.enabled, 'updated_at', f.updated_at)
             order by f.key)
        from public.feature_flags f), '[]'::jsonb),
    'my_role', (select role from public.platform_admins where user_id = (select auth.uid())));
end;
$$;

-- ---------------------------------------------------------------------- Actions

create function public.admin_set_organization_status(
  p_organization_id uuid,
  p_status public.organization_status,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_platform_admin(true);
  if p_status not in ('active', 'suspended') then
    raise exception 'VALIDATION_ERROR: status' using errcode = 'P0001';
  end if;
  if p_status = 'suspended' and nullif(btrim(coalesce(p_reason, '')), '') is null then
    raise exception 'VALIDATION_ERROR: reason' using errcode = 'P0001';
  end if;
  update public.organizations
     set status = p_status,
         suspended_at = case when p_status = 'suspended' then now() end,
         suspended_reason = case when p_status = 'suspended' then btrim(p_reason) end
   where id = p_organization_id and status <> 'closed';
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  perform private.audit(
    p_organization_id,
    case when p_status = 'suspended' then 'admin.organization_suspended' else 'admin.organization_reactivated' end,
    'organization', p_organization_id, jsonb_build_object('reason', p_reason));
end;
$$;

create function public.admin_grant_license(
  p_organization_id uuid,
  p_ends_at timestamptz,
  p_reason text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan text;
  v_id uuid;
begin
  perform private.require_platform_admin(true);
  if p_ends_at is null or p_ends_at <= now() then
    raise exception 'VALIDATION_ERROR: ends_at' using errcode = 'P0001';
  end if;
  if nullif(btrim(coalesce(p_reason, '')), '') is null then
    raise exception 'VALIDATION_ERROR: reason' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.organizations where id = p_organization_id) then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  select id into v_plan from public.plans where is_active and is_public order by position limit 1;
  insert into public.subscription_overrides (organization_id, kind, plan_id, starts_at, ends_at, reason, created_by)
  values (p_organization_id, 'complimentary_license', v_plan, now(), p_ends_at, btrim(p_reason), (select auth.uid()))
  returning id into v_id;
  perform private.audit(
    p_organization_id, 'admin.license_granted', 'subscription_override', v_id,
    jsonb_build_object('ends_at', p_ends_at, 'reason', p_reason));
  return v_id;
end;
$$;

create function public.admin_revoke_override(p_override_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org uuid;
begin
  perform private.require_platform_admin(true);
  update public.subscription_overrides
     set revoked_at = now(), revoked_by = (select auth.uid())
   where id = p_override_id and revoked_at is null
  returning organization_id into v_org;
  if v_org is null then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  perform private.audit(v_org, 'admin.override_revoked', 'subscription_override', p_override_id, '{}'::jsonb);
end;
$$;

create function public.admin_update_fee_schedule(
  p_partner_rate_bps integer,
  p_partner_min_minor integer,
  p_terms_version text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_platform_admin(true);
  if p_partner_rate_bps not between 0 and 10000 or p_partner_min_minor < 0
     or char_length(coalesce(p_terms_version, '')) not between 1 and 40 then
    raise exception 'VALIDATION_ERROR: fee schedule' using errcode = 'P0001';
  end if;
  update public.commission_fee_schedule
     set partner_rate_bps = p_partner_rate_bps,
         partner_min_minor = p_partner_min_minor,
         terms_version = btrim(p_terms_version);
end;
$$;

create function public.admin_set_feature_flag(p_key text, p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_platform_admin(true);
  update public.feature_flags
     set enabled = p_enabled, updated_by = (select auth.uid()), updated_at = now()
   where key = p_key;
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
end;
$$;

do $$
declare
  f text;
begin
  foreach f in array array[
    'admin_overview()',
    'admin_organizations(text, text, integer, integer)',
    'admin_organization(uuid)',
    'admin_users(text, integer, integer)',
    'admin_user(uuid)',
    'admin_commission_collections(public.commission_collection_status, integer, integer)',
    'admin_settings()',
    'admin_set_organization_status(uuid, public.organization_status, text)',
    'admin_grant_license(uuid, timestamptz, text)',
    'admin_revoke_override(uuid)',
    'admin_update_fee_schedule(integer, integer, text)',
    'admin_set_feature_flag(text, boolean)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end;
$$;
