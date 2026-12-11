-- reffo. — partner portal: relationships of the current user.
-- Partner users cannot read public.organizations; this projection exposes only the
-- public-facing identity (name, branding) of the companies they work with.

create or replace function public.my_partner_relationships()
returns table (
  partner_id uuid,
  partner_display_name text,
  organization_id uuid,
  organization_name text,
  brand_color text,
  logo_path text
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.display_name, o.id, o.name, s.brand_color::text, s.logo_path
  from public.partner_members pm
  join public.partners p on p.id = pm.partner_id
  join public.organizations o on o.id = p.organization_id
  left join public.organization_settings s on s.organization_id = o.id
  where pm.user_id = (select auth.uid())
    and pm.revoked_at is null
    and p.status <> 'archived'
    and o.status = 'active'
  order by o.name;
$$;
grant execute on function public.my_partner_relationships() to authenticated;
