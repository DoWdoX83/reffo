-- reffo. — the partner RIB is only the uploaded document: no typed bank details.

create or replace function public.partner_bank_account(p_organization_id uuid, p_partner_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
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

alter table public.partner_bank_accounts
  drop column holder_name,
  drop column iban,
  drop column bic;
