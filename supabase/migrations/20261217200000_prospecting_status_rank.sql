-- Sort key for the admin prospect list: qualified, then rejected, then without website, then the rest.
alter table public.prospecting_companies
  add column status_rank smallint generated always as (
    case status
      when 'qualified' then 0
      when 'rejected' then 1
      when 'no_website' then 2
      else 3
    end
  ) stored;

create index prospecting_companies_status_rank_idx
  on public.prospecting_companies (status_rank, last_action_at desc);
