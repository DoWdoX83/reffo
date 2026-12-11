-- reffo. — Supabase Storage buckets and policies.
--
-- Private buckets: object access is derived from the business tables, never from the
-- path alone. Paths are <organization_id>/<entity_id>/<uuid>.<ext>, and the API only
-- issues short-lived signed URLs after its own permission checks.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('deal-documents', 'deal-documents', false, 20971520,
    array['application/pdf', 'image/png', 'image/jpeg', 'image/webp',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/csv']),
  ('payment-documents', 'payment-documents', false, 10485760,
    array['application/pdf', 'image/png', 'image/jpeg', 'image/webp']),
  ('organization-logos', 'organization-logos', true, 1048576,
    array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'])
on conflict (id) do nothing;

-- Deal documents ----------------------------------------------------------------
create policy reffo_deal_documents_staff_read on storage.objects for select to authenticated
  using (
    bucket_id = 'deal-documents'
    and exists (
      select 1 from public.deal_documents d
      where d.storage_path = storage.objects.name
        and d.deleted_at is null
        and private.has_permission(d.organization_id, 'deal_documents.read')
    )
  );

create policy reffo_deal_documents_partner_read on storage.objects for select to authenticated
  using (
    bucket_id = 'deal-documents'
    and exists (
      select 1 from public.deal_documents d
      join public.deals dl on dl.id = d.deal_id
      where d.storage_path = storage.objects.name
        and d.deleted_at is null
        and d.visibility = 'shared'
        and private.is_partner_user(dl.partner_id)
    )
  );

create policy reffo_deal_documents_upload on storage.objects for insert to authenticated
  with check (
    bucket_id = 'deal-documents'
    and exists (
      select 1 from public.deals dl
      where dl.organization_id::text = (storage.foldername(name))[1]
        and dl.id::text = (storage.foldername(name))[2]
        and private.has_permission(dl.organization_id, 'deal_documents.write')
        and private.can_write(dl.organization_id)
    )
  );

-- Payment receipts --------------------------------------------------------------
create policy reffo_payment_documents_read on storage.objects for select to authenticated
  using (
    bucket_id = 'payment-documents'
    and exists (
      select 1 from public.payment_documents d
      where d.storage_path = storage.objects.name
        and d.deleted_at is null
        and private.has_permission(d.organization_id, 'payments.read')
    )
  );

create policy reffo_payment_documents_upload on storage.objects for insert to authenticated
  with check (
    bucket_id = 'payment-documents'
    and exists (
      select 1 from public.payments p
      where p.organization_id::text = (storage.foldername(name))[1]
        and p.id::text = (storage.foldername(name))[2]
        and private.has_permission(p.organization_id, 'payments.create')
        and private.can_write(p.organization_id)
    )
  );

-- Organization logos (public read through the bucket CDN) ------------------------
create policy reffo_logos_write on storage.objects for insert to authenticated
  with check (
    bucket_id = 'organization-logos'
    and (storage.foldername(name))[1] in (
      select id::text from public.organizations o
      where private.has_permission(o.id, 'settings.manage') and private.can_write(o.id)
    )
  );
create policy reffo_logos_update on storage.objects for update to authenticated
  using (
    bucket_id = 'organization-logos'
    and (storage.foldername(name))[1] in (
      select id::text from public.organizations o where private.has_permission(o.id, 'settings.manage')
    )
  );
