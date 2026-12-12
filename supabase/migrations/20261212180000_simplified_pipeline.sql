-- Default pipeline reduced to four stages: Nouveau, En cours, Signé, Perdu.
-- Removed stages are archived (deal history keeps their names) after moving their deals.

with targets as (
  select s.id as old_stage, t.id as new_stage
    from public.pipeline_stages s
    join public.pipeline_stages t
      on t.pipeline_id = s.pipeline_id
     and t.archived_at is null
     and t.name = case when s.name = 'Terminé' then 'Signé' else 'En cours' end
   where s.archived_at is null
     and s.name in ('Contacté', 'Proposition envoyée', 'Terminé')
)
update public.deals d
   set stage_id = targets.new_stage
  from targets
 where d.stage_id = targets.old_stage;

update public.pipeline_stages
   set archived_at = now()
 where archived_at is null
   and name in ('Contacté', 'Proposition envoyée', 'Terminé');

update public.pipeline_stages
   set position = case name when 'Nouveau' then 1 when 'En cours' then 2 when 'Signé' then 3 else 4 end
 where archived_at is null
   and name in ('Nouveau', 'En cours', 'Signé', 'Perdu');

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
    (v_org, v_pipeline, 'En cours', 'in_progress', 2),
    (v_org, v_pipeline, 'Signé', 'won', 3),
    (v_org, v_pipeline, 'Perdu', 'lost', 4);

  perform private.audit(v_org, 'organization.created', 'organization', v_org, '{}'::jsonb);
  return v_org;
end;
$$;
