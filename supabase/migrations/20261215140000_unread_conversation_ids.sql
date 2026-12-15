-- The navigation badge tracks unread conversations live, so it needs their ids.

drop function public.unread_conversations(public.message_side, uuid);

create function public.unread_conversation_ids(
  p_side public.message_side,
  p_organization_id uuid default null
)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select distinct m.partner_id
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

grant execute on function public.unread_conversation_ids(public.message_side, uuid) to authenticated;
