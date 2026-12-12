-- Company analytics: deal flow, conversion, revenue and commission cost over a period,
-- compared with the previous period of the same length.
-- p_period: '30d' | '90d' | '12m' | 'ytd' | 'all'.

create function public.get_organization_analytics(p_organization_id uuid, p_period text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tz text;
  v_now timestamptz := now();
  v_from timestamptz;
  v_prev_from timestamptz;
  v_months_start timestamptz;
  v_commissions boolean;
  v_result jsonb;
begin
  if not private.is_org_member(p_organization_id)
     or not private.has_permission(p_organization_id, 'deals.read') then
    return null;
  end if;
  if p_period not in ('30d', '90d', '12m', 'ytd', 'all') then
    raise exception 'VALIDATION_ERROR: period' using errcode = 'P0001';
  end if;

  v_tz := private.organization_timezone(p_organization_id);
  v_commissions := private.has_permission(p_organization_id, 'commissions.read');
  v_from := case p_period
    when '30d' then v_now - interval '30 days'
    when '90d' then v_now - interval '90 days'
    when '12m' then v_now - interval '12 months'
    when 'ytd' then date_trunc('year', v_now at time zone v_tz) at time zone v_tz
    else '-infinity'::timestamptz
  end;
  v_prev_from := case when p_period = 'all' then null else v_from - (v_now - v_from) end;
  v_months_start := (date_trunc('month', v_now at time zone v_tz) - interval '11 months') at time zone v_tz;

  with d as (
    select d.*, s.category,
           coalesce(d.final_amount_minor, d.estimated_amount_minor, 0) as amount_minor
      from public.deals d
      join public.pipeline_stages s on s.id = d.stage_id
     where d.organization_id = p_organization_id and d.archived_at is null
  )
  select jsonb_build_object(
    'period', jsonb_build_object(
      'from', case when p_period = 'all' then null else v_from end,
      'previous_from', v_prev_from),
    'received', count(*) filter (where created_at >= v_from),
    'received_prev', case when v_prev_from is null then null else
      count(*) filter (where created_at >= v_prev_from and created_at < v_from) end,
    'signed', count(*) filter (where signed_at >= v_from),
    'signed_prev', case when v_prev_from is null then null else
      count(*) filter (where signed_at >= v_prev_from and signed_at < v_from) end,
    'lost', count(*) filter (where lost_at >= v_from),
    'client_paid', count(*) filter (where client_paid_at >= v_from),
    'revenue_minor', coalesce(sum(amount_minor) filter (where signed_at >= v_from), 0),
    'revenue_prev_minor', case when v_prev_from is null then null else
      coalesce(sum(amount_minor) filter (where signed_at >= v_prev_from and signed_at < v_from), 0) end,
    'avg_days_to_sign', round((avg(extract(epoch from signed_at - created_at) / 86400)
      filter (where signed_at >= v_from))::numeric, 1),
    'open_count', count(*) filter (where category in ('new', 'in_progress')),
    'open_value_minor', coalesce(sum(amount_minor) filter (where category in ('new', 'in_progress')), 0),
    'active_partners', count(distinct partner_id) filter (where created_at >= v_from),
    'funnel', jsonb_build_object(
      'received', count(*) filter (where created_at >= v_from),
      'in_progress', count(*) filter (where created_at >= v_from
        and (category <> 'new' or signed_at is not null or lost_at is not null)),
      'signed', count(*) filter (where created_at >= v_from and signed_at is not null),
      'client_paid', count(*) filter (where created_at >= v_from and client_paid_at is not null))
  )
    into v_result
    from d;

  v_result := v_result || jsonb_build_object(
    'monthly', (
      select jsonb_agg(jsonb_build_object(
               'month', to_char(m.month, 'YYYY-MM'),
               'received', (select count(*) from public.deals d
                             where d.organization_id = p_organization_id and d.archived_at is null
                               and d.created_at >= m.month at time zone v_tz
                               and d.created_at < (m.month + interval '1 month') at time zone v_tz),
               'signed', (select count(*) from public.deals d
                           where d.organization_id = p_organization_id and d.archived_at is null
                             and d.signed_at >= m.month at time zone v_tz
                             and d.signed_at < (m.month + interval '1 month') at time zone v_tz),
               'revenue_minor', (select coalesce(sum(coalesce(d.final_amount_minor, d.estimated_amount_minor, 0)), 0)
                                   from public.deals d
                                  where d.organization_id = p_organization_id and d.archived_at is null
                                    and d.signed_at >= m.month at time zone v_tz
                                    and d.signed_at < (m.month + interval '1 month') at time zone v_tz))
             order by m.month)
        from generate_series(v_months_start at time zone v_tz,
                             date_trunc('month', v_now at time zone v_tz),
                             interval '1 month') as m(month)
    ),
    'partners', coalesce((
      select jsonb_agg(row_to_json(r) order by r.revenue_minor desc, r.received desc)
        from (
          select p.id, p.display_name as name,
                 count(*) filter (where d.created_at >= v_from) as received,
                 count(*) filter (where d.signed_at >= v_from) as signed,
                 coalesce(sum(coalesce(d.final_amount_minor, d.estimated_amount_minor, 0))
                   filter (where d.signed_at >= v_from), 0) as revenue_minor,
                 case when v_commissions then coalesce(sum(c.amount_minor)
                   filter (where d.signed_at >= v_from), 0) end as commission_minor
            from public.deals d
            join public.partners p on p.id = d.partner_id
            left join public.commissions c on c.deal_id = d.id and c.status <> 'cancelled'
           where d.organization_id = p_organization_id and d.archived_at is null
             and (d.created_at >= v_from or d.signed_at >= v_from)
           group by p.id, p.display_name
           order by revenue_minor desc, received desc
           limit 8
        ) r
    ), '[]'::jsonb),
    'deal_types', coalesce((
      select jsonb_agg(row_to_json(r) order by r.received desc)
        from (
          select t.name,
                 count(*) filter (where d.created_at >= v_from) as received,
                 count(*) filter (where d.signed_at >= v_from) as signed,
                 coalesce(sum(coalesce(d.final_amount_minor, d.estimated_amount_minor, 0))
                   filter (where d.signed_at >= v_from), 0) as revenue_minor
            from public.deals d
            left join public.deal_types t on t.id = d.deal_type_id
           where d.organization_id = p_organization_id and d.archived_at is null
             and (d.created_at >= v_from or d.signed_at >= v_from)
           group by t.name
        ) r
    ), '[]'::jsonb)
  );

  if v_commissions then
    v_result := v_result || (
      select jsonb_build_object(
        'commissions_minor', coalesce(sum(c.amount_minor) filter (where d.signed_at >= v_from), 0),
        'commissions_prev_minor', case when v_prev_from is null then null else
          coalesce(sum(c.amount_minor)
            filter (where d.signed_at >= v_prev_from and d.signed_at < v_from), 0) end,
        'commissions_paid_minor', coalesce(sum(c.paid_amount_minor) filter (where d.signed_at >= v_from), 0))
        from public.commissions c
        join public.deals d on d.id = c.deal_id
       where c.organization_id = p_organization_id and c.status <> 'cancelled'
         and d.archived_at is null
    );
  end if;

  return v_result;
end;
$$;
revoke execute on function public.get_organization_analytics(uuid, text) from public, anon;
grant execute on function public.get_organization_analytics(uuid, text) to authenticated;
