-- In-app notifications: business events fan out to the members concerned (company
-- members for their organization, partner users for their partner record). Types
-- are prefixed by audience ('company.' / 'partner.') so each app only shows its own.
--
-- clicked_at: set when a linked notification is opened, or when an informational
-- one has been seen (hovered) in the notification menu.
-- Rows are delivered live through Supabase Realtime (RLS: own rows only).

alter table public.notifications add column clicked_at timestamptz;

create index notifications_user_unclicked_idx on public.notifications (user_id, type)
  where clicked_at is null;

grant update (clicked_at) on public.notifications to authenticated;

alter publication supabase_realtime add table public.notifications;

-- ---------------------------------------------------------------------------
-- Recipients
-- ---------------------------------------------------------------------------
create or replace function private.notify_company(
  p_organization_id uuid,
  p_permission text,
  p_type text,
  p_data jsonb,
  p_except uuid default null
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, organization_id, type, data)
  select distinct m.user_id, p_organization_id, p_type, p_data
    from public.organization_members m
    join public.role_permissions rp on rp.role_key = m.role and rp.permission_key = p_permission
   where m.organization_id = p_organization_id
     and m.status = 'active'
     and m.user_id is distinct from p_except;
$$;

create or replace function private.notify_partner(
  p_organization_id uuid,
  p_partner_id uuid,
  p_type text,
  p_data jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, organization_id, type, data)
  select distinct pm.user_id, p_organization_id, p_type, p_data
    from public.partner_members pm
   where pm.partner_id = p_partner_id
     and pm.organization_id = p_organization_id
     and pm.revoked_at is null;
$$;

revoke all on function private.notify_company(uuid, text, text, jsonb, uuid) from public;
revoke all on function private.notify_partner(uuid, uuid, text, jsonb) from public;

-- ---------------------------------------------------------------------------
-- Deals: new prospect submitted by a partner (company), deal signed (partner)
-- ---------------------------------------------------------------------------
create or replace function private.notify_deal_events()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_data jsonb;
begin
  v_data := jsonb_build_object(
    'dealId', new.id,
    'reference', new.reference,
    'prospect', coalesce(nullif(trim(new.prospect_company), ''), new.prospect_name),
    'organizationName', (select o.name from public.organizations o where o.id = new.organization_id),
    'partnerName', (select p.display_name from public.partners p where p.id = new.partner_id)
  );

  if tg_op = 'INSERT' and new.source = 'partner' then
    perform private.notify_company(new.organization_id, 'deals.read', 'company.deal_submitted',
      v_data, new.created_by);
  end if;

  if new.partner_id is not null and new.signed_at is not null
     and (tg_op = 'INSERT' or old.signed_at is null) then
    perform private.notify_partner(new.organization_id, new.partner_id, 'partner.deal_signed',
      v_data);
  end if;

  return null;
end;
$$;

create trigger deals_notify
  after insert or update of signed_at on public.deals
  for each row execute function private.notify_deal_events();

-- ---------------------------------------------------------------------------
-- Commissions: commission due to the partner (status becomes 'payable')
-- ---------------------------------------------------------------------------
create or replace function private.notify_commission_events()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'payable' and (tg_op = 'INSERT' or old.status <> 'payable') then
    perform private.notify_partner(new.organization_id, new.partner_id, 'partner.commission_payable',
      jsonb_build_object(
        'dealId', new.deal_id,
        'commissionId', new.id,
        'amountMinor', new.amount_minor,
        'currency', new.currency,
        'reference', d.reference,
        'prospect', coalesce(nullif(trim(d.prospect_company), ''), d.prospect_name),
        'organizationName', o.name
      ))
      from public.deals d
      join public.organizations o on o.id = d.organization_id
     where d.id = new.deal_id;
  end if;
  return null;
end;
$$;

create trigger commissions_notify
  after insert or update of status on public.commissions
  for each row execute function private.notify_commission_events();

-- ---------------------------------------------------------------------------
-- Payments: statement issued = the partner has been paid (informational)
-- ---------------------------------------------------------------------------
create or replace function private.notify_statement_events()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.notify_partner(new.organization_id, new.partner_id, 'partner.payment_received',
    jsonb_build_object(
      'statementId', new.id,
      'number', new.number,
      'amountMinor', new.total_minor,
      'currency', new.currency,
      'periodMonth', new.period_month,
      'method', new.method,
      'organizationName', (select o.name from public.organizations o where o.id = new.organization_id)
    ));
  return null;
end;
$$;

create trigger commission_statements_notify
  after insert on public.commission_statements
  for each row execute function private.notify_statement_events();

-- ---------------------------------------------------------------------------
-- Collections: monthly commission debit settled or failed (company, informational)
-- ---------------------------------------------------------------------------
create or replace function private.notify_collection_events()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status in ('succeeded', 'failed') and new.status is distinct from old.status then
    perform private.notify_company(new.organization_id, 'payments.read',
      'company.collection_' || new.status::text,
      jsonb_build_object(
        'collectionId', new.id,
        'amountMinor', new.total_minor,
        'currency', new.currency,
        'periodMonth', new.period_month,
        'organizationName', (select o.name from public.organizations o where o.id = new.organization_id)
      ));
  end if;
  return null;
end;
$$;

create trigger commission_collections_notify
  after update of status on public.commission_collections
  for each row execute function private.notify_collection_events();
