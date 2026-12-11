-- reffo. — no free trial. Every organization has its own paid subscription.
--
-- Until Stripe is connected, the `billing_enforced` flag stays off and new organizations
-- are considered paid ('active'). Once it is on, a new organization starts 'incomplete'
-- (read-only) until its Stripe subscription is paid.

update public.plans set trial_days = 0 where id = 'reffo';

insert into public.feature_flags (key, description, enabled)
values (
  'billing_enforced',
  'Exiger un abonnement Stripe payé pour chaque organisation. Désactivé : toute nouvelle organisation est considérée comme payée (avant la mise en service de Stripe).',
  false
)
on conflict (key) do nothing;

-- Trials not attached to Stripe become active subscriptions (no trial anymore).
update public.subscriptions
   set status = 'active', trial_ends_at = null
 where status = 'trialing' and stripe_subscription_id is null;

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
