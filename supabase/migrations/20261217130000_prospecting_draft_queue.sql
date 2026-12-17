-- reffo. — prospecting: lease of qualified companies that never had any e-mail drafted.

create function public.prospecting_lease_draft_candidates(
  p_sector text, p_limit integer, p_lease_seconds integer
)
returns setof public.prospecting_companies
language sql
security definer
set search_path = ''
as $$
  update public.prospecting_companies c
     set locked_until = now() + make_interval(secs => p_lease_seconds), attempts = c.attempts + 1
   where c.id in (
     select x.id from public.prospecting_companies x
      where x.status = 'qualified'
        and x.sector = p_sector
        and (x.locked_until is null or x.locked_until < now())
        and x.attempts < 3
        and not exists (select 1 from public.prospecting_emails e where e.company_id = x.id)
      order by x.score desc nulls last, x.qualified_at
      limit greatest(p_limit, 0)
      for update of x skip locked)
  returning c.*;
$$;
revoke execute on function public.prospecting_lease_draft_candidates(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.prospecting_lease_draft_candidates(text, integer, integer) to service_role;
