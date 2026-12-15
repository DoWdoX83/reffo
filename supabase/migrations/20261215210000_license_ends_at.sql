-- reffo. — entitlements expose the end date of a complimentary license.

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
    'free_tier', v_reason = 'trialing' and v_sub.stripe_subscription_id is null,
    'license_ends_at', v_comp.ends_at
  );
end;
$$;
