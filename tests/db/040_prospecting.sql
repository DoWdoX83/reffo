-- Prospecting agent: isolation, admin guard, atomic caps, send queue.

-- Customer users cannot read nor call anything of the prospecting back-office.
select reffo_tests.login(reffo_tests.id('user_a'));
set local role authenticated;
select reffo_tests.throws('select count(*) from public.prospecting_companies', 'permission denied',
  'customers cannot read prospecting companies');
select reffo_tests.throws('select count(*) from public.prospecting_settings', 'permission denied',
  'customers cannot read prospecting settings');
select reffo_tests.throws($$select public.prospecting_assert_admin(false)$$, 'FORBIDDEN',
  'non-admins are rejected by the prospecting guard');
select reffo_tests.throws(
  $$select public.prospecting_consume_api('brave', '{"day": 1}', null)$$, 'permission denied',
  'customers cannot consume the API budget');
reset role;

-- API budget: all-or-nothing reservation, per UTC period.
select reffo_tests.ok(public.prospecting_consume_api('test-provider', '{"day": 2, "month": 3}', null) = 'ok',
  'first request fits the budget');
select reffo_tests.ok(public.prospecting_consume_api('test-provider', '{"day": 2, "month": 3}', null) = 'ok',
  'second request fits the budget');
select reffo_tests.ok(public.prospecting_consume_api('test-provider', '{"day": 2, "month": 3}', null) = 'limit:day',
  'third request exceeds the daily budget');
select reffo_tests.ok(
  (select requests = 2 from public.prospecting_api_usage where provider = 'test-provider' and period = 'month'),
  'a refused request does not consume the monthly budget');
select public.prospecting_block_api('test-provider-2', now() + interval '1 hour', 'HTTP 402');
select reffo_tests.ok(public.prospecting_consume_api('test-provider-2', '{"day": 100}', null) = 'blocked',
  'a blocked provider refuses every request');

-- Campaign + queue fixtures
insert into public.prospecting_campaigns (id, slug, name, status, starts_on, ends_on, daily_limit, total_limit)
values ('f0000000-0000-4000-8000-0000000000c1', 'pilote-tests', 'Pilote tests', 'running',
        current_date, current_date + 7, 3, 4);
select reffo_tests.throws(
  $$insert into public.prospecting_campaigns (slug, name, status, starts_on, ends_on)
    values ('autre-tests', 'Autre', 'simulation', current_date, current_date + 7)$$,
  'prospecting_campaigns_active_idx', 'a single campaign can be active at a time');

insert into public.prospecting_companies (id, siren, name, sector, source_provider, status)
select ('f0000000-0000-4000-8000-0000000001' || lpad(i::text, 2, '0'))::uuid,
       lpad((900000000 + i)::text, 9, '0'), 'Cabinet ' || i,
       case when i <= 3 then 'insurance' else 'credit' end, 'test', 'qualified'
  from generate_series(1, 6) i;
insert into public.prospecting_contacts (id, company_id, email, kind, source_url)
select ('f0000000-0000-4000-8000-0000000002' || lpad(i::text, 2, '0'))::uuid,
       ('f0000000-0000-4000-8000-0000000001' || lpad(i::text, 2, '0'))::uuid,
       'contact' || i || '@cabinet-tests.invalid', 'role', 'https://cabinet-tests.invalid/contact'
  from generate_series(1, 6) i;
insert into public.prospecting_emails (id, campaign_id, company_id, contact_id, sector, variant, subject, body, status, unsubscribe_token_hash)
select ('f0000000-0000-4000-8000-0000000003' || lpad(i::text, 2, '0'))::uuid,
       'f0000000-0000-4000-8000-0000000000c1',
       ('f0000000-0000-4000-8000-0000000001' || lpad(i::text, 2, '0'))::uuid,
       ('f0000000-0000-4000-8000-0000000002' || lpad(i::text, 2, '0'))::uuid,
       case when i <= 3 then 'insurance' else 'credit' end, 'A', 'Objet ' || i,
       repeat('Bonjour, ceci est un message de test. ', 3), 'approved', md5(i::text) || md5(i::text)
  from generate_series(1, 6) i;

-- Sector cap 1 for insurance: only one insurance e-mail per day.
select reffo_tests.ok(
  (select count(*) = 1 from public.prospecting_claim_email('f0000000-0000-4000-8000-0000000000c1', current_date, 3, '{"insurance": 1, "credit": 5}')
    where sector = 'insurance'),
  'first claim takes an insurance e-mail');
select reffo_tests.ok(
  (select count(*) = 1 from public.prospecting_claim_email('f0000000-0000-4000-8000-0000000000c1', current_date, 3, '{"insurance": 1, "credit": 5}')
    where sector = 'credit'),
  'insurance cap reached: the next claim takes a credit e-mail');
select reffo_tests.ok(
  (select count(*) = 1 from public.prospecting_claim_email('f0000000-0000-4000-8000-0000000000c1', current_date, 3, '{"insurance": 1, "credit": 5}')),
  'third claim fits the daily cap');
select reffo_tests.ok(
  (select count(*) = 0 from public.prospecting_claim_email('f0000000-0000-4000-8000-0000000000c1', current_date, 3, '{"insurance": 1, "credit": 5}')),
  'daily cap reached: nothing more is claimed');
select reffo_tests.ok(
  (select count(*) = 3 from public.prospecting_emails where campaign_id = 'f0000000-0000-4000-8000-0000000000c1' and status = 'sending'),
  'claimed e-mails are locked in sending and cannot be claimed twice');

-- A definite failure releases its reservation; an ambiguous one keeps it.
select public.prospecting_complete_email(
  (select id from public.prospecting_emails where status = 'sending' and sector = 'insurance' limit 1),
  current_date, 'failed', null, '550 mailbox unavailable');
select reffo_tests.ok(
  (select sent = 2 from public.prospecting_campaign_days where campaign_id = 'f0000000-0000-4000-8000-0000000000c1'),
  'a definite failure frees its daily slot');
select public.prospecting_complete_email(
  (select id from public.prospecting_emails where status = 'sending' limit 1),
  current_date, 'ambiguous', '<amb@reffo.fr>', 'timeout after DATA');
select reffo_tests.ok(
  (select failure_kind = 'ambiguous' from public.prospecting_emails where message_id = '<amb@reffo.fr>'),
  'an ambiguous SMTP result is recorded as such');
select reffo_tests.ok(
  (select sent = 2 from public.prospecting_campaign_days where campaign_id = 'f0000000-0000-4000-8000-0000000000c1'),
  'an ambiguous result stays counted');
select public.prospecting_complete_email(
  (select id from public.prospecting_emails where status = 'sending' limit 1),
  current_date, 'sent', '<ok@reffo.fr>', null);
select reffo_tests.ok(
  (select c.status = 'contacted' from public.prospecting_emails e
     join public.prospecting_companies c on c.id = e.company_id where e.message_id = '<ok@reffo.fr>'),
  'a sent e-mail marks the company as contacted');
select public.prospecting_complete_email(
  (select id from public.prospecting_emails where message_id = '<ok@reffo.fr>'),
  current_date, 'failed', null, 'late duplicate');
select reffo_tests.ok(
  (select status = 'sent' from public.prospecting_emails where message_id = '<ok@reffo.fr>'),
  'a sent e-mail cannot be completed twice');

-- Total cap (4): one more claim fits, then nothing even on a new day.
select reffo_tests.ok(
  (select count(*) = 1 from public.prospecting_claim_email('f0000000-0000-4000-8000-0000000000c1', current_date + 1, 3, '{"insurance": 5, "credit": 5}')),
  'next day: claim fits the remaining total');
select reffo_tests.ok(
  (select sent_count = 3 from public.prospecting_campaigns where id = 'f0000000-0000-4000-8000-0000000000c1'),
  'total counter matches sent + ambiguous + sending e-mails');
update public.prospecting_campaigns set total_limit = 3 where id = 'f0000000-0000-4000-8000-0000000000c1';
select reffo_tests.ok(
  (select count(*) = 0 from public.prospecting_claim_email('f0000000-0000-4000-8000-0000000000c1', current_date + 2, 3, '{"insurance": 5, "credit": 5}')),
  'total cap reached: nothing is claimed');

-- Paused campaigns never send.
update public.prospecting_campaigns set status = 'paused', total_limit = 10 where id = 'f0000000-0000-4000-8000-0000000000c1';
select reffo_tests.ok(
  (select count(*) = 0 from public.prospecting_claim_email('f0000000-0000-4000-8000-0000000000c1', current_date + 3, 3, '{"insurance": 5, "credit": 5}')),
  'a paused campaign sends nothing');

-- A company is never contacted twice.
insert into public.prospecting_campaigns (id, slug, name, status, starts_on, ends_on)
values ('f0000000-0000-4000-8000-0000000000c2', 'second-tests', 'Second', 'draft', current_date, current_date + 7);
select reffo_tests.throws(
  $$insert into public.prospecting_emails (campaign_id, company_id, contact_id, sector, variant, subject, body, status, unsubscribe_token_hash)
    select 'f0000000-0000-4000-8000-0000000000c2', company_id, contact_id, sector, 'B', 'Objet', body, 'approved', md5('x') || md5('y')
      from public.prospecting_emails where message_id = '<ok@reffo.fr>'$$,
  'prospecting_emails_once_idx', 'a contacted company cannot be queued again');

-- Job lock: one running run per job.
select set_config('reffo_tests.run', public.prospecting_acquire_run('tests-job', 300)::text, true);
select reffo_tests.ok(public.prospecting_acquire_run('tests-job', 300) is null,
  'a second concurrent run of the same job is refused');
select public.prospecting_finish_run(reffo_tests.id('run'), 'succeeded', '{}', null, null);
select reffo_tests.ok(public.prospecting_acquire_run('tests-job', 300) is not null,
  'the job can run again once finished');

-- Company leases skip rows already leased.
update public.prospecting_companies set status = 'discovered', locked_until = null, attempts = 0
 where name like 'Cabinet %' and siren like '90000000%';
select reffo_tests.ok((select count(*) = 2 from public.prospecting_lease_companies('discovered', 2, 60)),
  'a lease takes the requested batch');
select reffo_tests.ok((select count(*) = 4 from public.prospecting_lease_companies('discovered', 10, 60)),
  'leased companies are not handed out twice');
