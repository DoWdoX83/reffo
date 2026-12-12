-- A partner without any deal can be deleted. A contract signed by both parties is a legal
-- record and blocks the deletion; unfinished contracts are purged with the partner.

-- Signatures stay immutable, except when delete_partner purges an unfinished contract.
create function private.contract_signature_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' and current_setting('reffo.purge_partner', true) = 'on' then
    return old;
  end if;
  raise exception 'IMMUTABLE_RECORD: contract signatures cannot be modified or deleted'
    using errcode = 'P0001';
end;
$$;

drop trigger contract_signatures_immutable on public.contract_signatures;
create trigger contract_signatures_immutable
  before delete or update on public.contract_signatures
  for each row execute function private.contract_signature_guard();

create function public.delete_partner(p_partner_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_partner public.partners%rowtype;
begin
  select * into v_partner from public.partners where id = p_partner_id for update;
  if not found or not private.has_permission(v_partner.organization_id, 'partners.archive') then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.deals where partner_id = p_partner_id) then
    raise exception 'INVALID_STATE: partner has deals' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.payments where partner_id = p_partner_id) then
    raise exception 'INVALID_STATE: partner has payments' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.commission_rules where partner_id = p_partner_id) then
    raise exception 'INVALID_STATE: partner has dedicated commission rules' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.partner_contracts
              where partner_id = p_partner_id and status = 'signed') then
    raise exception 'INVALID_STATE: partner has a signed contract' using errcode = 'P0001';
  end if;

  perform set_config('reffo.purge_partner', 'on', true);
  delete from public.signature_challenges
   where contract_id in (select id from public.partner_contracts where partner_id = p_partner_id);
  delete from public.contract_signatures
   where contract_id in (select id from public.partner_contracts where partner_id = p_partner_id);
  perform set_config('reffo.purge_partner', 'off', true);

  delete from public.partner_contracts where partner_id = p_partner_id;
  delete from public.invitations where partner_id = p_partner_id;
  delete from public.partner_members where partner_id = p_partner_id;
  delete from public.partner_notes where partner_id = p_partner_id;
  delete from public.partners where id = p_partner_id;

  perform private.audit(
    v_partner.organization_id, 'partner.deleted', 'partner', p_partner_id,
    jsonb_build_object('display_name', v_partner.display_name));
end;
$$;
grant execute on function public.delete_partner(uuid) to authenticated;
