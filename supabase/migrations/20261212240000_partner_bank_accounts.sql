-- reffo. — partner bank details (RIB) for off-platform payouts.
--
-- A partner paid outside reffo gives a RIB once (bank details + the RIB document); the
-- companies paying off-platform see it on their deals. One RIB per user, like
-- payout_accounts. Rows and files are written by the API with the service role only.

create table public.partner_bank_accounts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  holder_name text not null check (char_length(trim(holder_name)) between 2 and 140),
  iban text not null check (iban ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$'),
  bic text check (bic is null or bic ~ '^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$'),
  document_path text not null unique check (document_path like user_id::text || '/%'),
  document_name text not null check (char_length(document_name) between 1 and 200),
  document_mime text not null check (document_mime in ('application/pdf', 'image/png', 'image/jpeg')),
  document_size bigint not null check (document_size > 0 and document_size <= 5242880),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger partner_bank_accounts_updated_at before update on public.partner_bank_accounts
  for each row execute function private.set_updated_at();

alter table public.partner_bank_accounts enable row level security;
create policy partner_bank_accounts_self_read on public.partner_bank_accounts for select to authenticated
  using (user_id = (select auth.uid()));
revoke insert, update, delete on public.partner_bank_accounts from anon, authenticated;

-- Private bucket, service role only (no storage policies): the API issues signed links.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('partner-bank-documents', 'partner-bank-documents', false, 5242880,
    array['application/pdf', 'image/png', 'image/jpeg'])
on conflict (id) do nothing;

-- Company read: the RIB of one of its partners, only when it pays off-platform.
create function public.partner_bank_account(p_organization_id uuid, p_partner_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
           'holder_name', b.holder_name,
           'iban', b.iban,
           'bic', b.bic,
           'document_path', b.document_path,
           'document_name', b.document_name,
           'updated_at', b.updated_at
         )
    from public.partner_members pm
    join public.partners p on p.id = pm.partner_id
    join public.organizations o on o.id = p.organization_id
    join public.partner_bank_accounts b on b.user_id = pm.user_id
   where pm.partner_id = p_partner_id
     and p.organization_id = p_organization_id
     and pm.revoked_at is null
     and o.commission_payout_mode = 'off_platform'
     and private.has_permission(p_organization_id, 'payments.read')
   order by (pm.role = 'owner') desc, b.updated_at desc
   limit 1;
$$;
grant execute on function public.partner_bank_account(uuid, uuid) to authenticated;

-- The partner portal needs each company's payout mode (RIB vs Stripe).
drop function public.my_partner_relationships();
create function public.my_partner_relationships()
returns table (
  partner_id uuid,
  partner_display_name text,
  organization_id uuid,
  organization_name text,
  brand_color text,
  logo_path text,
  commission_payout_mode public.commission_payout_mode
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.display_name, o.id, o.name, s.brand_color::text, s.logo_path, o.commission_payout_mode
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
