-- Deals, internal financials, financial tables, quotas, read-only access, owners.

select reffo_tests.login(reffo_tests.id('user_a'));
set local role authenticated;
insert into public.deals (organization_id, title, partner_id, pipeline_id, stage_id, source, prospect_name, estimated_amount_minor, created_by)
select reffo_tests.id('org_a'), 'Refonte site', reffo_tests.id('partner_c'), p.id, s.id, 'company', 'Prospect SAS', 1250000, reffo_tests.id('user_a')
  from public.pipelines p join public.pipeline_stages s on s.pipeline_id = p.id and s.position = 1
 where p.organization_id = reffo_tests.id('org_a') and p.is_default;
select set_config('reffo_tests.deal_1', (select id::text from public.deals where title = 'Refonte site'), true);
select reffo_tests.ok((select reference = 'AFF-00001' from public.deals where id = reffo_tests.id('deal_1')),
  'deal gets a sequential reference');
insert into public.deal_financials (deal_id, organization_id, margin_amount_minor)
values (reffo_tests.id('deal_1'), reffo_tests.id('org_a'), 400000);
reset role;

-- Even with full privileges, composite foreign keys forbid cross-organization links.
select reffo_tests.throws(
  format($$insert into public.deals (organization_id, title, partner_id, pipeline_id, stage_id, source, prospect_name, created_by)
           select %L, 'x', %L, p.id, s.id, 'company', 'x', %L from public.pipelines p
             join public.pipeline_stages s on s.pipeline_id = p.id where p.organization_id = %L limit 1$$,
    reffo_tests.id('org_a'), reffo_tests.id('partner_c'), reffo_tests.id('user_a'), reffo_tests.id('org_b')),
  'foreign key', 'a deal cannot reference a pipeline stage of another organization');

select reffo_tests.login(reffo_tests.id('user_a'));
set local role authenticated;

-- Move to "Signé"
update public.deals set stage_id = (
  select s.id from public.pipeline_stages s join public.deals d on d.pipeline_id = s.pipeline_id
   where d.id = reffo_tests.id('deal_1') and s.category = 'won')
 where id = reffo_tests.id('deal_1');
select reffo_tests.ok((select signed_at is not null from public.deals where id = reffo_tests.id('deal_1')),
  'moving to a won stage sets signed_at');
select reffo_tests.ok((select count(*) = 2 from public.deal_status_history where deal_id = reffo_tests.id('deal_1')),
  'stage changes are recorded in history');
select reffo_tests.throws(
  format($$update public.deal_status_history set to_category = 'lost' where deal_id = %L$$, reffo_tests.id('deal_1')),
  'permission denied', 'history is append-only');
select reffo_tests.throws(
  format($$insert into public.commissions (organization_id, deal_id, partner_id, currency) values (%L, %L, %L, 'EUR')$$,
    reffo_tests.id('org_a'), reffo_tests.id('deal_1'), reffo_tests.id('partner_c')),
  'permission denied', 'commissions cannot be written directly, even by an owner');
select reffo_tests.throws(
  format($$insert into public.payments (organization_id, partner_id, currency, amount_minor, paid_on) values (%L, %L, 'EUR', 100, current_date)$$,
    reffo_tests.id('org_a'), reffo_tests.id('partner_c')),
  'permission denied', 'payments cannot be written directly');
select reffo_tests.throws(
  format($$update public.deals set commission_rule_version_id = gen_random_uuid() where id = %L$$, reffo_tests.id('deal_1')),
  'permission denied', 'frozen commission rule cannot be set by clients');
reset role;

-- Manager sees deals but not margins
select reffo_tests.login(reffo_tests.id('user_d'));
set local role authenticated;
select reffo_tests.ok((select count(*) = 1 from public.deals), 'manager reads deals');
select reffo_tests.ok((select count(*) = 0 from public.deal_financials), 'manager cannot read internal margins');
select reffo_tests.ok((select count(*) = 0 from public.payments), 'manager cannot read payments');
reset role;

-- Owner B cannot read A deals
select reffo_tests.login(reffo_tests.id('user_b'));
set local role authenticated;
select reffo_tests.ok((select count(*) = 0 from public.deals), 'owner B cannot read deals of A');
select reffo_tests.ok((select count(*) = 0 from public.deal_financials), 'owner B cannot read margins of A');
reset role;

-- Quotas: Starter allows 10 non-archived partners and 1 internal member
update public.subscriptions set plan_id = 'starter' where organization_id = reffo_tests.id('org_b');
select reffo_tests.login(reffo_tests.id('user_b'));
set local role authenticated;
insert into public.partners (organization_id, kind, first_name, created_by)
select reffo_tests.id('org_b'), 'individual', 'P' || g, reffo_tests.id('user_b') from generate_series(1, 10) g;
select reffo_tests.throws(
  format($$insert into public.partners (organization_id, kind, first_name, created_by) values (%L, 'individual', 'P11', %L)$$,
    reffo_tests.id('org_b'), reffo_tests.id('user_b')),
  'QUOTA_EXCEEDED', 'partner quota is enforced server-side');
update public.partners set status = 'archived' where organization_id = reffo_tests.id('org_b') and first_name = 'P1';
insert into public.partners (organization_id, kind, first_name, created_by)
values (reffo_tests.id('org_b'), 'individual', 'P11', reffo_tests.id('user_b'));
select reffo_tests.ok(true, 'archiving frees a partner slot');
select reffo_tests.throws(
  format($$select public.create_invitation(%L, 'member', 'new@reffo-tests.invalid', 'finance')$$, reffo_tests.id('org_b')),
  'QUOTA_EXCEEDED', 'internal member quota is enforced');
select reffo_tests.throws(
  format($$select public.remove_member(id) from public.organization_members where organization_id = %L and user_id = %L$$,
    reffo_tests.id('org_b'), reffo_tests.id('user_b')),
  'LAST_OWNER', 'the last owner cannot leave');
reset role;

-- Expired trial => read-only (free a slot first so the quota is not what blocks the write)
update public.partners set status = 'archived' where organization_id = reffo_tests.id('org_b') and first_name = 'P2';
update public.subscriptions set trial_ends_at = now() - interval '1 day' where organization_id = reffo_tests.id('org_b');
select reffo_tests.login(reffo_tests.id('user_b'));
set local role authenticated;
select reffo_tests.ok((public.get_organization_entitlements(reffo_tests.id('org_b')) ->> 'access') = 'read_only',
  'expired trial gives read-only access');
select reffo_tests.ok((select count(*) = 9 from public.partners where status <> 'archived'),
  'data stays readable after expiry');
select reffo_tests.throws(
  format($$insert into public.partners (organization_id, kind, first_name, created_by) values (%L, 'individual', 'Late', %L)$$,
    reffo_tests.id('org_b'), reffo_tests.id('user_b')),
  'row-level security', 'writes are blocked in read-only mode');
reset role;

-- Complimentary license restores full access
insert into public.subscription_overrides (organization_id, kind, plan_id, ends_at, reason, created_by)
values (reffo_tests.id('org_b'), 'complimentary_license', 'business', now() + interval '30 days', 'Test geste commercial', reffo_tests.id('user_a'));
select reffo_tests.login(reffo_tests.id('user_b'));
set local role authenticated;
select reffo_tests.ok((public.get_organization_entitlements(reffo_tests.id('org_b')) ->> 'access') = 'full',
  'complimentary license grants full access');
reset role;

-- Suspended organization
update public.organizations set status = 'suspended' where id = reffo_tests.id('org_b');
select reffo_tests.login(reffo_tests.id('user_b'));
set local role authenticated;
select reffo_tests.ok((public.get_organization_entitlements(reffo_tests.id('org_b')) ->> 'access') = 'suspended',
  'suspension overrides any license');
reset role;

-- Platform admin flag cannot be self-granted
select reffo_tests.login(reffo_tests.id('user_a'));
set local role authenticated;
select reffo_tests.throws(
  format($$insert into public.platform_admins (user_id) values (%L)$$, reffo_tests.id('user_a')),
  'row-level security', 'users cannot grant themselves platform admin');
select reffo_tests.throws(
  format($$insert into public.organization_members (organization_id, user_id, role) values (%L, %L, 'owner')$$,
    reffo_tests.id('org_b'), reffo_tests.id('user_a')),
  'row-level security', 'users cannot add themselves to another organization');
reset role;
