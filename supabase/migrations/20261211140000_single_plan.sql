-- reffo. — single commercial offer: one monthly subscription, unlimited partners and
-- unlimited internal members. The previous plans are deactivated (never deleted: they
-- remain referenced by history and overrides).

-- A plan may have no yearly price (monthly billing only).
alter table public.plans alter column yearly_price_minor drop not null;

-- Price excl. VAT, editable from the admin app. null limits = unlimited.
insert into public.plans (id, name, monthly_price_minor, yearly_price_minor, max_active_partners,
  max_internal_members, features, position)
values ('reffo', 'reffo', 4900, null, null, null, array['deals', 'commissions', 'payments'], 0)
on conflict (id) do nothing;

update public.plans set is_active = false, is_public = false
 where id in ('starter', 'business', 'enterprise');

-- Subscriptions not yet attached to Stripe (trials) move to the single offer.
update public.subscriptions set plan_id = 'reffo'
 where plan_id in ('starter', 'business', 'enterprise') and stripe_subscription_id is null;

-- Trials start on the first active public plan instead of a hard-coded plan id.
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
  v_trial_plan text;
  v_trial_days integer;
begin
  if v_user is null then
    raise exception 'UNAUTHENTICATED' using errcode = '42501';
  end if;

  -- Anti-abuse: a single account cannot own an unlimited number of organizations.
  if (select count(*) from public.organization_members where user_id = v_user and role = 'owner') >= 5 then
    raise exception 'ORGANIZATION_LIMIT_REACHED' using errcode = 'P0001';
  end if;

  select id, trial_days into v_trial_plan, v_trial_days
    from public.plans where is_active and is_public order by position, id limit 1;
  if v_trial_plan is null then
    raise exception 'NO_ACTIVE_PLAN' using errcode = 'P0001';
  end if;

  insert into public.organizations (name, slug, industry, default_currency, country, created_by)
  values (trim(p_name), lower(p_slug), nullif(trim(p_industry), ''), coalesce(p_currency, 'EUR'), p_country, v_user)
  returning id into v_org;

  insert into public.organization_settings (organization_id) values (v_org);

  insert into public.subscriptions (organization_id, plan_id, status, trial_ends_at)
  values (v_org, v_trial_plan, 'trialing', now() + make_interval(days => coalesce(v_trial_days, 14)));

  insert into public.organization_members (organization_id, user_id, role)
  values (v_org, v_user, 'owner');

  insert into public.pipelines (organization_id, name, is_default, position)
  values (v_org, 'Pipeline commercial', true, 0)
  returning id into v_pipeline;

  insert into public.pipeline_stages (organization_id, pipeline_id, name, category, position) values
    (v_org, v_pipeline, 'Nouveau', 'new', 1),
    (v_org, v_pipeline, 'Contacté', 'in_progress', 2),
    (v_org, v_pipeline, 'En cours', 'in_progress', 3),
    (v_org, v_pipeline, 'Proposition envoyée', 'in_progress', 4),
    (v_org, v_pipeline, 'Signé', 'won', 5),
    (v_org, v_pipeline, 'Terminé', 'completed', 6),
    (v_org, v_pipeline, 'Perdu', 'lost', 7);

  perform private.audit(v_org, 'organization.created', 'organization', v_org, '{}'::jsonb);
  return v_org;
end;
$$;

-- Headcounts shown to any internal member (counts only, no personal data).
create or replace function public.get_organization_stats(p_organization_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_org_member(p_organization_id) then
    return null;
  end if;
  return jsonb_build_object(
    'internal_members', (
      select count(*) from public.organization_members
       where organization_id = p_organization_id and status = 'active'
    ),
    'active_partners', (
      select count(*) from public.partners
       where organization_id = p_organization_id and status <> 'archived'
    )
  );
end;
$$;
revoke execute on function public.get_organization_stats(uuid) from public, anon;
grant execute on function public.get_organization_stats(uuid) to authenticated;
