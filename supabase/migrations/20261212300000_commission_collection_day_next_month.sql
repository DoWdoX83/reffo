-- Changing the collection day only applies from the next month: the current month keeps
-- the day already announced (no surprise debit, no second debit in the same month).

alter table public.organizations
  add column commission_collection_day_next smallint
    check (commission_collection_day_next between 1 and 28),
  add column commission_collection_day_next_from date
    check (commission_collection_day_next_from = date_trunc('month', commission_collection_day_next_from)),
  add constraint organizations_collection_day_next_pair check (
    (commission_collection_day_next is null) = (commission_collection_day_next_from is null));

create function private.organization_month(p_organization_id uuid)
returns date
language sql
stable
set search_path = ''
as $$
  select date_trunc('month', now() at time zone private.organization_timezone(p_organization_id))::date;
$$;

-- Collection day in force for the organization's current month.
create function private.organization_collection_day(p_organization_id uuid)
returns smallint
language sql
stable
set search_path = ''
as $$
  select case
           when o.commission_collection_day_next_from <= private.organization_month(o.id)
             then o.commission_collection_day_next
           else o.commission_collection_day
         end
    from public.organizations o
   where o.id = p_organization_id;
$$;

create or replace function private.accept_commission_payout_terms(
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
  update public.organizations
     set commission_collection_day = p_collection_day,
         commission_collection_day_next = null,
         commission_collection_day_next_from = null
   where id = p_organization_id;
end;
$$;

create or replace function public.set_commission_collection_day(p_organization_id uuid, p_day smallint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current smallint;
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
  v_current := private.organization_collection_day(p_organization_id);
  update public.organizations
     set commission_collection_day = v_current,
         commission_collection_day_next = case when p_day = v_current then null else p_day end,
         commission_collection_day_next_from = case
           when p_day = v_current then null
           else (private.organization_month(p_organization_id) + interval '1 month')::date
         end
   where id = p_organization_id;
  perform private.audit(
    p_organization_id, 'organization.collection_day_changed', 'organization', p_organization_id,
    jsonb_build_object('day', p_day,
      'from', (private.organization_month(p_organization_id) + interval '1 month')::date));
end;
$$;

-- One debit per company and month, on (or after, if the cron missed it) the day in force.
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
         >= private.organization_collection_day(o.id)
     and not exists (
       select 1 from public.commission_collections cc
        where cc.organization_id = o.id
          and cc.created_at >= (private.organization_month(o.id)::timestamp
                                at time zone private.organization_timezone(o.id)))
   order by c.organization_id, c.period_month;
$$;
