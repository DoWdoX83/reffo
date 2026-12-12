-- The back-office no longer requires a TOTP-verified session: the platform_admins role
-- alone grants access (support: read only, super_admin: writes).

create or replace function private.require_platform_admin(p_write boolean default false)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role text;
begin
  select role into v_role from public.platform_admins where user_id = (select auth.uid());
  if v_role is null then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if p_write and v_role <> 'super_admin' then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
end;
$$;
