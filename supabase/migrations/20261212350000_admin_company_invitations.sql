-- Company invitations from the back-office: the API creates the account and e-mails a
-- password set-up link with the service role, after checking the caller here.

create function public.admin_require_writer()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_platform_admin(true);
end;
$$;

create function public.admin_log_company_invitation(p_user_id uuid, p_email text, p_created boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_platform_admin(true);
  insert into public.audit_logs (actor_id, actor_type, action, entity_type, entity_id, metadata)
  values (
    (select auth.uid()), 'platform_admin', 'admin.company_invited', 'user', p_user_id,
    jsonb_build_object('email', lower(p_email), 'created', p_created)
  );
end;
$$;

revoke execute on function public.admin_require_writer() from public, anon;
revoke execute on function public.admin_log_company_invitation(uuid, text, boolean) from public, anon;
grant execute on function public.admin_require_writer() to authenticated;
grant execute on function public.admin_log_company_invitation(uuid, text, boolean) to authenticated;
