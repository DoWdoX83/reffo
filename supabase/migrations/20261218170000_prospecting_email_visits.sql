-- Per-message site visits: the link carries an opaque token derived from the e-mail id,
-- only its hash is stored. Only visits detected as human are recorded.
alter table public.prospecting_emails
  add column visit_token_hash text unique,
  add column visit_count integer not null default 0,
  add column first_visit_at timestamptz,
  add column last_visit_at timestamptz;

create function public.prospecting_record_visit(p_token_hash text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.prospecting_emails
     set visit_count = visit_count + 1,
         first_visit_at = coalesce(first_visit_at, now()),
         last_visit_at = now()
   where visit_token_hash = p_token_hash
     and sent_at is not null;
$$;

revoke execute on function public.prospecting_record_visit(text) from public, anon, authenticated;
grant execute on function public.prospecting_record_visit(text) to service_role;
