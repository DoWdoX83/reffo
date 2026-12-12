-- reffo. — how a company pays its partners, and off-platform payments with proof.
--
-- off_platform: the company pays outside reffo (bank transfer...) then marks the
--   commission as paid with a proof of payment (PDF) stored in `payment-documents`.
-- stripe_connect: commissions are collected and transferred through Stripe Connect
--   (not available yet: choosing it is refused until the flow ships).

create type public.commission_payout_mode as enum ('off_platform', 'stripe_connect');

alter table public.organizations add column commission_payout_mode public.commission_payout_mode;

create function public.set_commission_payout_mode(
  p_organization_id uuid,
  p_mode public.commission_payout_mode
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.has_permission(p_organization_id, 'commission_rules.manage') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if not private.can_write(p_organization_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY' using errcode = 'P0001';
  end if;
  if p_mode = 'stripe_connect' then
    raise exception 'PAYOUT_MODE_UNAVAILABLE' using errcode = 'P0001';
  end if;

  update public.organizations set commission_payout_mode = p_mode where id = p_organization_id;
  perform private.audit(
    p_organization_id, 'organization.payout_mode_changed', 'organization', p_organization_id,
    jsonb_build_object('mode', p_mode));
end;
$$;
grant execute on function public.set_commission_payout_mode(uuid, public.commission_payout_mode)
  to authenticated;

-- Marks the remaining amount of a deal's commission as paid outside reffo. The proof
-- file is uploaded by the API (service role) under <org>/<payment>/ before this call.
create function public.record_commission_payment(
  p_deal_id uuid,
  p_payment_id uuid,
  p_paid_on date,
  p_reference text,
  p_storage_path text,
  p_file_name text,
  p_mime_type text,
  p_size_bytes bigint
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_commission public.commissions;
  v_mode public.commission_payout_mode;
  v_amount bigint;
begin
  select * into v_commission
    from public.commissions
   where deal_id = p_deal_id and status <> 'cancelled'
   for update;
  if not found or not private.has_permission(v_commission.organization_id, 'commissions.read') then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if not private.has_permission(v_commission.organization_id, 'payments.create') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if not private.can_write(v_commission.organization_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY' using errcode = 'P0001';
  end if;

  select commission_payout_mode into v_mode
    from public.organizations where id = v_commission.organization_id;
  if v_mode is distinct from 'off_platform' then
    raise exception 'PAYOUT_MODE_REQUIRED' using errcode = 'P0001';
  end if;
  if v_commission.status not in ('validated', 'payable', 'partially_paid') then
    raise exception 'COMMISSION_NOT_PAYABLE' using errcode = 'P0001';
  end if;
  v_amount := v_commission.amount_minor - v_commission.paid_amount_minor;
  if v_amount <= 0 then
    raise exception 'COMMISSION_NOT_PAYABLE' using errcode = 'P0001';
  end if;
  if p_paid_on is null or p_paid_on > current_date + 1 or p_paid_on < current_date - 3650 then
    raise exception 'VALIDATION_ERROR: paid_on' using errcode = 'P0001';
  end if;
  if p_storage_path is null
     or p_storage_path not like v_commission.organization_id::text || '/' || p_payment_id::text || '/%' then
    raise exception 'VALIDATION_ERROR: storage_path' using errcode = 'P0001';
  end if;

  insert into public.payments (
    id, organization_id, partner_id, currency, amount_minor, paid_on, method, bank_reference, created_by)
  values (
    p_payment_id, v_commission.organization_id, v_commission.partner_id, v_commission.currency,
    v_amount, p_paid_on, 'other', nullif(trim(p_reference), ''), (select auth.uid()));

  insert into public.payment_allocations (organization_id, payment_id, commission_id, currency, amount_minor)
  values (v_commission.organization_id, p_payment_id, v_commission.id, v_commission.currency, v_amount);

  insert into public.payment_documents (
    organization_id, payment_id, uploaded_by, storage_path, file_name, mime_type, size_bytes)
  values (
    v_commission.organization_id, p_payment_id, (select auth.uid()), p_storage_path,
    p_file_name, p_mime_type, p_size_bytes);

  update public.commissions
     set paid_amount_minor = amount_minor, status = 'paid'
   where id = v_commission.id;

  perform private.audit(
    v_commission.organization_id, 'commission.paid', 'commission', v_commission.id,
    jsonb_build_object('payment_id', p_payment_id, 'amount_minor', v_amount));
  return p_payment_id;
end;
$$;
grant execute on function public.record_commission_payment(
  uuid, uuid, date, text, text, text, text, bigint
) to authenticated;

-- Latest live payment of a commission, with its proof (internal helper for reads).
create function private.commission_payment(p_commission_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
           'paid_on', p.paid_on,
           'reference', p.bank_reference,
           'storage_path', d.storage_path,
           'file_name', d.file_name
         )
    from public.payment_allocations a
    join public.payments p on p.id = a.payment_id and p.status = 'recorded'
    left join public.payment_documents d on d.payment_id = p.id and d.deleted_at is null
   where a.commission_id = p_commission_id
   order by p.paid_on desc, p.created_at desc
   limit 1;
$$;

-- Company read: payment of a deal's commission (null without `payments.read`).
create function public.deal_commission_payment(p_deal_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select private.commission_payment(c.id)
    from public.commissions c
   where c.deal_id = p_deal_id
     and c.status <> 'cancelled'
     and private.has_permission(c.organization_id, 'payments.read');
$$;
grant execute on function public.deal_commission_payment(uuid) to authenticated;

-- Partner read: the commission now carries its payment (date, reference, proof).
create or replace function public.partner_deal_commission(p_deal_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
           'amount_minor', c.amount_minor,
           'paid_amount_minor', c.paid_amount_minor,
           'currency', c.currency,
           'status', c.status,
           'base_amount_minor', c.base_amount_minor,
           'calculation', c.calculation,
           'created_at', c.created_at,
           'payment', private.commission_payment(c.id)
         )
    from public.commissions c
   where c.deal_id = p_deal_id
     and c.status <> 'cancelled'
     and private.is_partner_user(c.partner_id);
$$;
