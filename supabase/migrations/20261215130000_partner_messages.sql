-- Messaging between a company and each of its partners: one conversation per partner
-- relationship. Messages are delivered live through Supabase Realtime (RLS applies).
--
-- Notifications are grouped: a recipient has at most one unclicked 'message_received'
-- notification per conversation; later messages refresh it instead of piling up.
-- Opening the conversation marks it read and clicks that notification.

insert into public.permissions (key, description) values
  ('messages.access', 'Lire et écrire les messages avec les apporteurs');
insert into public.role_permissions (role_key, permission_key)
select r, 'messages.access' from unnest(array['owner', 'admin', 'manager', 'finance']) as r;

create type public.message_side as enum ('company', 'partner');

create table public.partner_messages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  partner_id uuid not null,
  author_id uuid references auth.users (id) on delete set null,
  author_side public.message_side not null,
  -- Denormalized so live events render without another lookup.
  author_name text not null check (char_length(author_name) between 1 and 160),
  body text not null check (char_length(trim(body)) between 1 and 4000),
  created_at timestamptz not null default now(),
  foreign key (organization_id, partner_id)
    references public.partners (organization_id, id) on delete cascade
);
create index partner_messages_thread_idx
  on public.partner_messages (partner_id, created_at desc, id desc);
create index partner_messages_org_idx
  on public.partner_messages (organization_id, created_at desc);

create table public.partner_message_reads (
  partner_id uuid not null references public.partners (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  side public.message_side not null,
  last_read_at timestamptz not null default now(),
  primary key (partner_id, user_id, side)
);

alter table public.partner_messages enable row level security;
alter table public.partner_message_reads enable row level security;

-- Writes go through the functions below only.
create policy partner_messages_company_read on public.partner_messages for select to authenticated
  using (private.has_permission(organization_id, 'messages.access'));
create policy partner_messages_partner_read on public.partner_messages for select to authenticated
  using (private.is_partner_user(partner_id));
create policy partner_message_reads_own on public.partner_message_reads for select to authenticated
  using (user_id = (select auth.uid()));

grant select on public.partner_messages to authenticated;
grant select on public.partner_message_reads to authenticated;

alter publication supabase_realtime add table public.partner_messages;

-- ---------------------------------------------------------------------------
-- Access
-- ---------------------------------------------------------------------------
-- Raises NOT_FOUND unless the caller may read the conversation from that side.
create function private.require_conversation(p_partner_id uuid, p_side public.message_side)
returns public.partners
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_partner public.partners;
begin
  select * into v_partner from public.partners where id = p_partner_id;
  if not found
     or (p_side = 'company' and not private.has_permission(v_partner.organization_id, 'messages.access'))
     or (p_side = 'partner' and not private.is_partner_user(p_partner_id)) then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  return v_partner;
end;
$$;

-- Last time the caller read the conversation from that side.
create function private.conversation_read_at(p_partner_id uuid, p_side public.message_side)
returns timestamptz
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select r.last_read_at from public.partner_message_reads r
      where r.partner_id = p_partner_id and r.user_id = (select auth.uid()) and r.side = p_side),
    '-infinity'::timestamptz);
$$;

create function private.touch_conversation_read(p_partner_id uuid, p_side public.message_side)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.partner_message_reads (partner_id, user_id, side, last_read_at)
  values (p_partner_id, (select auth.uid()), p_side, now())
  on conflict (partner_id, user_id, side) do update set last_read_at = excluded.last_read_at;
$$;

-- ---------------------------------------------------------------------------
-- Notifications (grouped per conversation)
-- ---------------------------------------------------------------------------
create function private.notify_partner_message(p_message public.partner_messages)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_audience text := case p_message.author_side when 'partner' then 'company' else 'partner' end;
  v_type text := v_audience || '.message_received';
  v_data jsonb;
  v_recipients uuid[];
begin
  v_data := jsonb_build_object(
    'partnerId', p_message.partner_id,
    'messageId', p_message.id,
    'authorName', p_message.author_name,
    'preview', left(regexp_replace(trim(p_message.body), '\s+', ' ', 'g'), 140),
    'partnerName', (select p.display_name from public.partners p where p.id = p_message.partner_id),
    'organizationName', (select o.name from public.organizations o where o.id = p_message.organization_id)
  );

  if v_audience = 'company' then
    select array_agg(distinct m.user_id) into v_recipients
      from public.organization_members m
      join public.role_permissions rp
        on rp.role_key = m.role and rp.permission_key = 'messages.access'
     where m.organization_id = p_message.organization_id
       and m.status = 'active'
       and m.user_id is distinct from p_message.author_id;
  else
    select array_agg(distinct pm.user_id) into v_recipients
      from public.partner_members pm
     where pm.partner_id = p_message.partner_id
       and pm.revoked_at is null
       and pm.user_id is distinct from p_message.author_id;
  end if;
  if v_recipients is null then
    return;
  end if;

  -- Refresh the pending notification of the conversation, if any.
  update public.notifications n
     set data = v_data, created_at = now()
   where n.user_id = any (v_recipients)
     and n.type = v_type
     and n.clicked_at is null
     and n.data ->> 'partnerId' = p_message.partner_id::text;

  insert into public.notifications (user_id, organization_id, type, data)
  select r, p_message.organization_id, v_type, v_data
    from unnest(v_recipients) as r
   where not exists (
     select 1 from public.notifications n
      where n.user_id = r
        and n.type = v_type
        and n.clicked_at is null
        and n.data ->> 'partnerId' = p_message.partner_id::text);
end;
$$;

-- ---------------------------------------------------------------------------
-- API
-- ---------------------------------------------------------------------------
create function public.send_partner_message(
  p_partner_id uuid,
  p_side public.message_side,
  p_body text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_partner public.partners;
  v_body text := trim(coalesce(p_body, ''));
  v_name text;
  v_message public.partner_messages;
begin
  v_partner := private.require_conversation(p_partner_id, p_side);
  if p_side = 'company' and not private.can_settle(v_partner.organization_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY' using errcode = 'P0001';
  end if;
  if v_partner.status = 'archived' then
    raise exception 'PARTNER_ARCHIVED' using errcode = 'P0001';
  end if;
  if char_length(v_body) not between 1 and 4000 then
    raise exception 'VALIDATION_ERROR: body' using errcode = 'P0001';
  end if;

  select coalesce(nullif(trim(p.full_name), ''), split_part(p.email::text, '@', 1))
    into v_name
    from public.profiles p
   where p.id = (select auth.uid());

  insert into public.partner_messages (
    organization_id, partner_id, author_id, author_side, author_name, body)
  values (
    v_partner.organization_id, p_partner_id, (select auth.uid()), p_side,
    left(coalesce(v_name, 'Utilisateur'), 160), v_body)
  returning * into v_message;

  perform private.touch_conversation_read(p_partner_id, p_side);
  perform private.notify_partner_message(v_message);
  return v_message.id;
end;
$$;

create function public.mark_partner_messages_read(p_partner_id uuid, p_side public.message_side)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_conversation(p_partner_id, p_side);
  perform private.touch_conversation_read(p_partner_id, p_side);
  update public.notifications
     set clicked_at = now()
   where user_id = (select auth.uid())
     and type = p_side::text || '.message_received'
     and clicked_at is null
     and data ->> 'partnerId' = p_partner_id::text;
end;
$$;

-- Company inbox: partners with messages, and reachable partners (active member) to start one.
create function public.company_conversations(p_organization_id uuid)
returns table (
  partner_id uuid,
  partner_name text,
  partner_status public.partner_status,
  reachable boolean,
  last_body text,
  last_side public.message_side,
  last_author text,
  last_at timestamptz,
  unread integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.display_name, p.status,
         p.status <> 'archived' and exists (
           select 1 from public.partner_members pm
            where pm.partner_id = p.id and pm.revoked_at is null),
         lm.body, lm.author_side, lm.author_name, lm.created_at,
         (select count(*)::integer from public.partner_messages m
           where m.partner_id = p.id and m.author_side = 'partner'
             and m.created_at > private.conversation_read_at(p.id, 'company'))
    from public.partners p
    left join lateral (
      select m.body, m.author_side, m.author_name, m.created_at
        from public.partner_messages m
       where m.partner_id = p.id
       order by m.created_at desc, m.id desc
       limit 1) lm on true
   where p.organization_id = p_organization_id
     and private.has_permission(p_organization_id, 'messages.access')
     and (lm.created_at is not null
          or (p.status <> 'archived' and exists (
                select 1 from public.partner_members pm
                 where pm.partner_id = p.id and pm.revoked_at is null)))
   order by lm.created_at desc nulls last, p.display_name;
$$;

-- Partner inbox: one conversation per company relationship.
create function public.partner_conversations()
returns table (
  partner_id uuid,
  organization_id uuid,
  organization_name text,
  last_body text,
  last_side public.message_side,
  last_author text,
  last_at timestamptz,
  unread integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, o.id, o.name,
         lm.body, lm.author_side, lm.author_name, lm.created_at,
         (select count(*)::integer from public.partner_messages m
           where m.partner_id = p.id and m.author_side = 'company'
             and m.created_at > private.conversation_read_at(p.id, 'partner'))
    from public.partners p
    join public.organizations o on o.id = p.organization_id
    left join lateral (
      select m.body, m.author_side, m.author_name, m.created_at
        from public.partner_messages m
       where m.partner_id = p.id
       order by m.created_at desc, m.id desc
       limit 1) lm on true
   where p.id in (select private.partner_ids_for_user())
   order by lm.created_at desc nulls last, o.name;
$$;

-- Number of conversations with unread messages (navigation badge).
create function public.unread_conversations(
  p_side public.message_side,
  p_organization_id uuid default null
)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(distinct m.partner_id)::integer
    from public.partner_messages m
   where case p_side
           when 'company' then
             m.organization_id = p_organization_id
             and m.author_side = 'partner'
             and private.has_permission(p_organization_id, 'messages.access')
           else
             m.partner_id in (select private.partner_ids_for_user())
             and m.author_side = 'company'
         end
     and m.created_at > private.conversation_read_at(m.partner_id, p_side);
$$;

revoke all on function private.require_conversation(uuid, public.message_side) from public;
revoke all on function private.conversation_read_at(uuid, public.message_side) from public;
revoke all on function private.touch_conversation_read(uuid, public.message_side) from public;
revoke all on function private.notify_partner_message(public.partner_messages) from public;
grant execute on function public.send_partner_message(uuid, public.message_side, text) to authenticated;
grant execute on function public.mark_partner_messages_read(uuid, public.message_side) to authenticated;
grant execute on function public.company_conversations(uuid) to authenticated;
grant execute on function public.partner_conversations() to authenticated;
grant execute on function public.unread_conversations(public.message_side, uuid) to authenticated;
