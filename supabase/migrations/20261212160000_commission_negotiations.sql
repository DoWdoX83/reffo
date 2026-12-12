-- Case-by-case commissions ('custom' rule): once the deal is signed, the company proposes
-- an amount, the partner accepts or counters, and so on until both agree. Every step is
-- kept in an append-only history.

create type public.commission_negotiation_status as enum ('awaiting_partner', 'awaiting_company', 'agreed');
create type public.commission_proposal_action as enum ('proposed', 'countered', 'accepted');

create table public.commission_negotiations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  deal_id uuid not null unique references public.deals (id) on delete cascade,
  partner_id uuid not null references public.partners (id) on delete cascade,
  contract_id uuid not null references public.partner_contracts (id),
  currency text not null,
  status public.commission_negotiation_status not null,
  amount_minor bigint not null check (amount_minor >= 0),
  agreed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status = 'agreed') = (agreed_at is not null))
);
create index commission_negotiations_org_idx on public.commission_negotiations (organization_id);

create trigger commission_negotiations_updated_at
  before update on public.commission_negotiations
  for each row execute function private.set_updated_at();

-- author_id has no foreign key on purpose: deleting a user must not rewrite history.
create table public.commission_proposals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  negotiation_id uuid not null references public.commission_negotiations (id) on delete cascade,
  deal_id uuid not null references public.deals (id) on delete cascade,
  author_role public.signer_role not null,
  author_id uuid,
  author_name text,
  action public.commission_proposal_action not null,
  amount_minor bigint not null check (amount_minor >= 0),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create index commission_proposals_negotiation_idx on public.commission_proposals (negotiation_id, created_at);

create trigger commission_proposals_immutable
  before update on public.commission_proposals
  for each row execute function private.forbid_mutation();

alter table public.commission_negotiations enable row level security;
alter table public.commission_proposals enable row level security;

create policy commission_negotiations_read on public.commission_negotiations for select to authenticated
  using (private.has_permission(organization_id, 'deals.read')
         or partner_id in (select private.partner_ids_for_user()));
create policy commission_proposals_read on public.commission_proposals for select to authenticated
  using (private.has_permission(organization_id, 'deals.read')
         or exists (select 1 from public.commission_negotiations n
                     where n.id = negotiation_id
                       and n.partner_id in (select private.partner_ids_for_user())));

revoke insert, update, delete on public.commission_negotiations, public.commission_proposals from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- The deal, when its partner's signed contract uses a case-by-case rule.
create function private.custom_commission_deal(p_deal_id uuid)
returns table (organization_id uuid, partner_id uuid, currency text, signed boolean, contract_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select d.organization_id, d.partner_id, d.currency,
         s.category in ('won', 'completed'), c.id
    from public.deals d
    join public.pipeline_stages s on s.id = d.stage_id
    join public.partner_contracts c on c.partner_id = d.partner_id and c.status = 'signed'
    join public.commission_rule_versions v on v.id = c.commission_rule_version_id
   where d.id = p_deal_id
     and d.archived_at is null
     and v.basis = 'custom';
$$;

create function private.record_commission_proposal(
  p_negotiation public.commission_negotiations,
  p_role public.signer_role,
  p_action public.commission_proposal_action,
  p_note text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.commission_proposals (
    organization_id, negotiation_id, deal_id, author_role, author_id, author_name,
    action, amount_minor, note
  )
  select p_negotiation.organization_id, p_negotiation.id, p_negotiation.deal_id, p_role,
         (select auth.uid()), p.full_name, p_action, p_negotiation.amount_minor,
         nullif(trim(p_note), '')
    from (select (select auth.uid()) as id) u
    left join public.profiles p on p.id = u.id;

  perform private.audit(
    p_negotiation.organization_id, 'commission_negotiation.' || p_action::text,
    'deal', p_negotiation.deal_id,
    jsonb_build_object('role', p_role, 'amount_minor', p_negotiation.amount_minor));
end;
$$;

-- ---------------------------------------------------------------------------
-- Company side
-- ---------------------------------------------------------------------------

-- Proposes (or revises / counters) the commission amount of a signed deal.
create function public.company_propose_commission(p_deal_id uuid, p_amount_minor bigint, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deal record;
  v_neg public.commission_negotiations;
  v_action public.commission_proposal_action := 'proposed';
begin
  select * into v_deal from private.custom_commission_deal(p_deal_id);
  if not found or not private.has_permission(v_deal.organization_id, 'commissions.approve') then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if not private.can_write(v_deal.organization_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY' using errcode = 'P0001';
  end if;
  if not v_deal.signed then
    raise exception 'INVALID_STATE: deal is not signed yet' using errcode = 'P0001';
  end if;
  if p_amount_minor is null or p_amount_minor < 0 then
    raise exception 'VALIDATION_ERROR: invalid amount' using errcode = 'P0001';
  end if;

  select * into v_neg from public.commission_negotiations where deal_id = p_deal_id for update;
  if not found then
    insert into public.commission_negotiations (
      organization_id, deal_id, partner_id, contract_id, currency, status, amount_minor
    ) values (
      v_deal.organization_id, p_deal_id, v_deal.partner_id, v_deal.contract_id, v_deal.currency,
      'awaiting_partner', p_amount_minor
    ) returning * into v_neg;
  elsif v_neg.status = 'agreed' then
    raise exception 'INVALID_STATE: commission already agreed' using errcode = 'P0001';
  else
    if v_neg.status = 'awaiting_company' then
      v_action := 'countered';
    end if;
    update public.commission_negotiations
       set status = 'awaiting_partner', amount_minor = p_amount_minor
     where id = v_neg.id
    returning * into v_neg;
  end if;

  perform private.record_commission_proposal(v_neg, 'company', v_action, p_note);
end;
$$;
grant execute on function public.company_propose_commission(uuid, bigint, text) to authenticated;

-- Accepts the partner's counter-proposal.
create function public.company_accept_commission(p_deal_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_neg public.commission_negotiations;
begin
  select * into v_neg from public.commission_negotiations where deal_id = p_deal_id for update;
  if not found or not private.has_permission(v_neg.organization_id, 'commissions.approve') then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if not private.can_write(v_neg.organization_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY' using errcode = 'P0001';
  end if;
  if v_neg.status <> 'awaiting_company' then
    raise exception 'INVALID_STATE: nothing to accept' using errcode = 'P0001';
  end if;

  update public.commission_negotiations
     set status = 'agreed', agreed_at = now()
   where id = v_neg.id
  returning * into v_neg;
  perform private.record_commission_proposal(v_neg, 'company', 'accepted', null);
end;
$$;
grant execute on function public.company_accept_commission(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Partner side
-- ---------------------------------------------------------------------------

create function public.partner_respond_commission(
  p_deal_id uuid,
  p_accept boolean,
  p_amount_minor bigint,
  p_note text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_neg public.commission_negotiations;
begin
  select * into v_neg from public.commission_negotiations where deal_id = p_deal_id for update;
  if not found or not private.is_partner_user(v_neg.partner_id) then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if not private.can_write(v_neg.organization_id) then
    raise exception 'SUBSCRIPTION_READ_ONLY' using errcode = 'P0001';
  end if;
  if v_neg.status <> 'awaiting_partner' then
    raise exception 'INVALID_STATE: nothing to answer' using errcode = 'P0001';
  end if;

  if p_accept then
    update public.commission_negotiations
       set status = 'agreed', agreed_at = now()
     where id = v_neg.id
    returning * into v_neg;
    perform private.record_commission_proposal(v_neg, 'partner', 'accepted', p_note);
  else
    if p_amount_minor is null or p_amount_minor < 0 then
      raise exception 'VALIDATION_ERROR: invalid amount' using errcode = 'P0001';
    end if;
    update public.commission_negotiations
       set status = 'awaiting_company', amount_minor = p_amount_minor
     where id = v_neg.id
    returning * into v_neg;
    perform private.record_commission_proposal(v_neg, 'partner', 'countered', p_note);
  end if;
end;
$$;
grant execute on function public.partner_respond_commission(uuid, boolean, bigint, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Reads
-- ---------------------------------------------------------------------------

-- Negotiation of one deal with its history; null when the deal is not case by case.
create function public.deal_commission(p_deal_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_deal record;
  v_neg public.commission_negotiations;
begin
  select * into v_deal from private.custom_commission_deal(p_deal_id);
  if not found then
    return null;
  end if;
  if not (private.has_permission(v_deal.organization_id, 'deals.read')
          or private.is_partner_user(v_deal.partner_id)) then
    return null;
  end if;

  select * into v_neg from public.commission_negotiations where deal_id = p_deal_id;
  return jsonb_build_object(
    'deal_id', p_deal_id,
    'signed', v_deal.signed,
    'currency', coalesce(v_neg.currency, v_deal.currency),
    'status', v_neg.status,
    'amount_minor', v_neg.amount_minor,
    'agreed_at', v_neg.agreed_at,
    'history', coalesce((
      select jsonb_agg(jsonb_build_object(
               'action', p.action,
               'author_role', p.author_role,
               'author_name', p.author_name,
               'amount_minor', p.amount_minor,
               'note', p.note,
               'created_at', p.created_at
             ) order by p.created_at)
        from public.commission_proposals p
       where p.negotiation_id = v_neg.id
    ), '[]'::jsonb)
  );
end;
$$;
grant execute on function public.deal_commission(uuid) to authenticated;

-- Case-by-case deals of an organization with their negotiation state (company deals list).
create function public.organization_custom_commissions(p_organization_id uuid)
returns table (
  deal_id uuid,
  signed boolean,
  status public.commission_negotiation_status,
  amount_minor bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, s.category in ('won', 'completed'), n.status, n.amount_minor
    from public.deals d
    join public.pipeline_stages s on s.id = d.stage_id
    join public.partner_contracts c on c.partner_id = d.partner_id and c.status = 'signed'
    join public.commission_rule_versions v on v.id = c.commission_rule_version_id
    left join public.commission_negotiations n on n.deal_id = d.id
   where d.organization_id = p_organization_id
     and d.archived_at is null
     and v.basis = 'custom'
     and private.has_permission(p_organization_id, 'deals.read');
$$;
grant execute on function public.organization_custom_commissions(uuid) to authenticated;
