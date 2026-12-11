-- reffo. — company home page figures, computed in one round trip.
-- Each block is only returned when the caller holds the matching permission;
-- year-to-date uses the organization's timezone.

create or replace function public.get_organization_dashboard(p_organization_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_tz text;
  v_year_start timestamptz;
  v_prev_year_start timestamptz;
  v_prev_same_day timestamptz;
  v_deals boolean;
  v_commissions boolean;
  v_result jsonb;
begin
  if not private.is_org_member(p_organization_id) then
    return null;
  end if;

  select timezone into v_tz from public.organizations where id = p_organization_id;
  v_year_start := date_trunc('year', now() at time zone v_tz) at time zone v_tz;
  v_prev_year_start := (date_trunc('year', now() at time zone v_tz) - interval '1 year') at time zone v_tz;
  v_prev_same_day := now() - interval '1 year';
  v_deals := private.has_permission(p_organization_id, 'deals.read');
  v_commissions := private.has_permission(p_organization_id, 'commissions.read');

  v_result := jsonb_build_object(
    'active_partners', (
      select count(*) from public.partners
       where organization_id = p_organization_id and status = 'active'
    )
  );

  if v_deals then
    v_result := v_result || jsonb_build_object(
      'deals_in_progress', (
        select count(*) from public.deals d
          join public.pipeline_stages s on s.id = d.stage_id
         where d.organization_id = p_organization_id
           and d.archived_at is null
           and s.category in ('new', 'in_progress')
      ),
      'revenue_ytd_minor', (
        select coalesce(sum(coalesce(final_amount_minor, estimated_amount_minor)), 0)
          from public.deals
         where organization_id = p_organization_id and archived_at is null
           and signed_at >= v_year_start
      ),
      'revenue_prev_ytd_minor', (
        select coalesce(sum(coalesce(final_amount_minor, estimated_amount_minor)), 0)
          from public.deals
         where organization_id = p_organization_id and archived_at is null
           and signed_at >= v_prev_year_start and signed_at < v_prev_same_day
      ),
      'recent_deals', coalesce((
        select jsonb_agg(row_to_json(r) order by r.created_at desc)
          from (
            select d.id, d.reference, d.title, d.created_at,
                   t.name as deal_type, p.display_name as partner_name,
                   s.name as stage_name, s.category as stage_category,
                   case when v_commissions then c.amount_minor end as commission_minor,
                   case when v_commissions then c.status end as commission_status,
                   d.currency
              from public.deals d
              join public.partners p on p.id = d.partner_id
              join public.pipeline_stages s on s.id = d.stage_id
              left join public.deal_types t on t.id = d.deal_type_id
              left join public.commissions c on c.deal_id = d.id and c.status <> 'cancelled'
             where d.organization_id = p_organization_id and d.archived_at is null
             order by d.created_at desc
             limit 5
          ) r
      ), '[]'::jsonb)
    );
  end if;

  if v_commissions then
    v_result := v_result || (
      select jsonb_build_object(
        'commissions_to_pay_minor', coalesce(sum(amount_minor - paid_amount_minor)
          filter (where status in ('validated', 'payable', 'partially_paid')), 0),
        'commissions_ytd', jsonb_build_object(
          'paid_minor', coalesce(sum(paid_amount_minor) filter (where created_at >= v_year_start), 0),
          'to_pay_minor', coalesce(sum(amount_minor - paid_amount_minor)
            filter (where created_at >= v_year_start and status in ('validated', 'payable', 'partially_paid')), 0),
          'pending_minor', coalesce(sum(amount_minor)
            filter (where created_at >= v_year_start and status in ('forecast', 'pending', 'to_validate')), 0)
        )
      )
        from public.commissions
       where organization_id = p_organization_id and status <> 'cancelled'
    );
  end if;

  return v_result;
end;
$$;
revoke execute on function public.get_organization_dashboard(uuid) from public, anon;
grant execute on function public.get_organization_dashboard(uuid) to authenticated;
