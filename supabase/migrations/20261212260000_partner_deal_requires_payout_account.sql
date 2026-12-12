-- reffo. — a partner of a company paying via reffo (Stripe Connect) must have an active
-- payout account before submitting deals: otherwise its commissions could not be paid.

create or replace function public.submit_partner_deal(
  p_partner_id uuid,
  p_title text,
  p_prospect_name text,
  p_prospect_company text default null,
  p_prospect_email text default null,
  p_prospect_phone text default null,
  p_description text default null,
  p_deal_type_id uuid default null,
  p_estimated_amount_minor bigint default null,
  p_prospect_consent boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := (select auth.uid());
  v_org uuid;
  v_currency public.currency_code;
  v_mode public.commission_payout_mode;
  v_pipeline uuid;
  v_stage uuid;
  v_id uuid;
begin
  if v_user is null then
    raise exception 'UNAUTHENTICATED' using errcode = '42501';
  end if;
  if not private.is_partner_user(p_partner_id) then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if not coalesce(p_prospect_consent, false) then
    raise exception 'INVALID_STATE: prospect consent is required' using errcode = 'P0001';
  end if;

  select p.organization_id, o.default_currency, o.commission_payout_mode
    into v_org, v_currency, v_mode
    from public.partners p
    join public.organizations o on o.id = p.organization_id
   where p.id = p_partner_id;

  if not private.can_write(v_org) then
    raise exception 'SUBSCRIPTION_READ_ONLY' using errcode = 'P0001';
  end if;

  if v_mode = 'stripe_connect' and not exists (
    select 1 from public.payout_accounts
     where user_id = v_user and payouts_enabled and transfers_active
  ) then
    raise exception 'PAYOUT_ACCOUNT_REQUIRED' using errcode = 'P0001';
  end if;

  if p_deal_type_id is not null and not exists (
    select 1 from public.deal_types
     where id = p_deal_type_id and organization_id = v_org and archived_at is null
  ) then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  select id into v_pipeline from public.pipelines
   where organization_id = v_org and is_default and archived_at is null;
  select id into v_stage from public.pipeline_stages
   where pipeline_id = v_pipeline and category = 'new' and archived_at is null
   order by position limit 1;
  if v_stage is null then
    raise exception 'INVALID_STATE: no default pipeline' using errcode = 'P0001';
  end if;

  insert into public.deals (
    organization_id, title, partner_id, deal_type_id, pipeline_id, stage_id, source,
    prospect_name, prospect_company, prospect_email, prospect_phone, description,
    prospect_consent_confirmed, currency, estimated_amount_minor, created_by
  ) values (
    v_org, trim(p_title), p_partner_id, p_deal_type_id, v_pipeline, v_stage, 'partner',
    trim(p_prospect_name), nullif(trim(p_prospect_company), ''), nullif(lower(trim(p_prospect_email)), ''),
    nullif(trim(p_prospect_phone), ''), nullif(trim(p_description), ''),
    true, v_currency, p_estimated_amount_minor, v_user
  )
  returning id into v_id;

  perform private.audit(v_org, 'deal.submitted_by_partner', 'deal', v_id,
    jsonb_build_object('partner_id', p_partner_id));
  perform private.enqueue_outbox(v_org, 'deal.submitted', jsonb_build_object('deal_id', v_id),
    'deal.submitted:' || v_id);
  return v_id;
end;
$$;
