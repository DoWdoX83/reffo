-- Organizations, isolation, onboarding defaults.

-- Owner A creates organization A
select reffo_tests.login(reffo_tests.id('user_a'));
set local role authenticated;
select set_config('reffo_tests.org_a', public.create_organization('Org A', 'org-a-tests', 'conseil')::text, true);
reset role;

-- Owner B creates organization B
select reffo_tests.login(reffo_tests.id('user_b'));
set local role authenticated;
select set_config('reffo_tests.org_b', public.create_organization('Org B', 'org-b-tests')::text, true);
reset role;

select reffo_tests.ok(
  (select count(*) = 7 from public.pipeline_stages where organization_id = reffo_tests.id('org_a')),
  'default pipeline has 7 stages');
select reffo_tests.ok(
  (select status = 'trialing' and trial_ends_at > now() + interval '13 days'
     from public.subscriptions where organization_id = reffo_tests.id('org_a')),
  'a 14-day trial starts on organization creation');
select reffo_tests.ok(
  (select count(*) = 1 from public.audit_logs where organization_id = reffo_tests.id('org_a') and action = 'organization.created'),
  'organization creation is audited');

-- B cannot see or touch A
select reffo_tests.login(reffo_tests.id('user_b'));
set local role authenticated;
select reffo_tests.ok((select count(*) = 0 from public.organizations where id = reffo_tests.id('org_a')),
  'B cannot read organization A');
select reffo_tests.ok((select count(*) = 0 from public.pipelines where organization_id = reffo_tests.id('org_a')),
  'B cannot read pipelines of A');
select reffo_tests.ok((select count(*) = 1 from public.organizations), 'B only sees its own organization');
select reffo_tests.throws(
  format($$insert into public.partners (organization_id, kind, first_name, created_by) values (%L, 'individual', 'Intrus', %L)$$,
    reffo_tests.id('org_a'), reffo_tests.id('user_b')),
  'row-level security', 'B cannot create a partner in A (organization_id from client is not trusted)');
with u as (update public.organizations set name = 'pwned' where id = reffo_tests.id('org_a') returning 1)
select reffo_tests.ok((select count(*) = 0 from u), 'B cannot update organization A');
select reffo_tests.throws(
  format($$select public.create_invitation(%L, 'member', 'x@reffo-tests.invalid', 'admin')$$, reffo_tests.id('org_a')),
  'FORBIDDEN', 'B cannot invite into A');
select reffo_tests.throws(
  $$update public.organizations set status = 'active'$$,
  'permission denied', 'status column is not client-writable');
reset role;

-- anon has no access at all
set local role anon;
select reffo_tests.throws($$select count(*) from public.organizations$$, 'permission denied',
  'anon cannot read business tables');
reset role;
