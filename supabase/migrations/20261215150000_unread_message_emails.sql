-- E-mail reminders for unread partner messages: when a message from a partner stays
-- unread for an hour, each owner of the company receives one e-mail per conversation.
-- No other reminder is sent for that conversation until the owner has read it.
--
-- Vercel Hobby only runs daily crons, so pg_cron calls the API every hour through
-- pg_net. The API URL and CRON_SECRET are read from Supabase Vault; the job does
-- nothing until both secrets exist:
--   select vault.create_secret('https://<api host>', 'reffo_api_url');
--   select vault.create_secret('<CRON_SECRET>', 'reffo_cron_secret');

create extension if not exists pg_cron;
create extension if not exists pg_net;

create table private.message_email_notices (
  user_id uuid not null references auth.users (id) on delete cascade,
  partner_id uuid not null references public.partners (id) on delete cascade,
  emailed_at timestamptz not null default now(),
  primary key (user_id, partner_id)
);

-- One row per (owner, conversation) due for a reminder. Service role only.
create function public.pending_message_emails()
returns table (
  user_id uuid,
  email text,
  full_name text,
  organization_id uuid,
  organization_name text,
  partner_id uuid,
  partner_name text,
  unread integer,
  last_author text,
  last_body text
)
language sql
stable
security definer
set search_path = ''
as $$
  with owners as (
    select m.user_id, m.organization_id
      from public.organization_members m
      join public.organizations o on o.id = m.organization_id
     where m.role = 'owner'
       and m.status = 'active'
       and o.status = 'active'
       and coalesce(private.organization_entitlements(o.id) ->> 'access', '') <> 'suspended'
  ),
  unread as (
    select ow.user_id, ow.organization_id, pm.partner_id,
           min(pm.created_at) as first_unread_at,
           count(*)::integer as unread
      from owners ow
      join public.partner_messages pm
        on pm.organization_id = ow.organization_id
       and pm.author_side = 'partner'
       -- Never remind about old history (first deployment, long-dormant accounts).
       and pm.created_at > now() - interval '7 days'
      left join public.partner_message_reads r
        on r.partner_id = pm.partner_id and r.user_id = ow.user_id and r.side = 'company'
     where pm.created_at > coalesce(r.last_read_at, '-infinity'::timestamptz)
     group by ow.user_id, ow.organization_id, pm.partner_id
  )
  select u.user_id, au.email::text, coalesce(p.full_name, au.raw_user_meta_data ->> 'full_name'),
         o.id, o.name, pa.id, pa.display_name, u.unread, lm.author_name, lm.body
    from unread u
    join auth.users au on au.id = u.user_id
    join public.organizations o on o.id = u.organization_id
    join public.partners pa on pa.id = u.partner_id
    left join public.profiles p on p.id = u.user_id
    left join private.message_email_notices n
      on n.user_id = u.user_id and n.partner_id = u.partner_id
    cross join lateral (
      select m.author_name, m.body from public.partner_messages m
       where m.partner_id = u.partner_id and m.author_side = 'partner'
       order by m.created_at desc, m.id desc
       limit 1) lm
   where u.first_unread_at <= now() - interval '1 hour'
     and u.first_unread_at > coalesce(n.emailed_at, '-infinity'::timestamptz)
     and au.email is not null
   order by u.user_id, o.id, u.first_unread_at;
$$;
revoke execute on function public.pending_message_emails() from public, anon, authenticated;
grant execute on function public.pending_message_emails() to service_role;

create function public.record_message_emails(p_user_id uuid, p_partner_ids uuid[])
returns void
language sql
security definer
set search_path = ''
as $$
  insert into private.message_email_notices (user_id, partner_id, emailed_at)
  select p_user_id, unnest(p_partner_ids), now()
  on conflict (user_id, partner_id) do update set emailed_at = excluded.emailed_at;
$$;
revoke execute on function public.record_message_emails(uuid, uuid[]) from public, anon, authenticated;
grant execute on function public.record_message_emails(uuid, uuid[]) to service_role;

create function private.trigger_message_emails()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'reffo_api_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'reffo_cron_secret';
  if v_url is null or v_secret is null then
    return;
  end if;
  perform net.http_get(
    url := rtrim(v_url, '/') || '/v1/cron/message-emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_secret),
    timeout_milliseconds := 60000
  );
end;
$$;
revoke execute on function private.trigger_message_emails() from public, anon, authenticated;

select cron.schedule('reffo-message-emails', '0 * * * *', 'select private.trigger_message_emails()');
