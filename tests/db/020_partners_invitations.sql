-- Partners, invitations, partner isolation.

select reffo_tests.login(reffo_tests.id('user_a'));
set local role authenticated;
insert into public.partners (organization_id, kind, first_name, last_name, email, created_by)
values (reffo_tests.id('org_a'), 'individual', 'Claire', 'Partner', 'partner-c@reffo-tests.invalid', reffo_tests.id('user_a'));
select set_config('reffo_tests.partner_c',
  (select id::text from public.partners where email = 'partner-c@reffo-tests.invalid'), true);
select reffo_tests.throws(
  format($$insert into public.partners (organization_id, kind, first_name, email, created_by) values (%L, 'individual', 'Dup', 'partner-c@reffo-tests.invalid', %L)$$,
    reffo_tests.id('org_a'), reffo_tests.id('user_a')),
  'partners_org_email_uniq', 'no duplicate partner with the same e-mail');
select set_config('reffo_tests.inv_c',
  public.create_invitation(reffo_tests.id('org_a'), 'partner', 'Partner-C@reffo-tests.invalid', null, reffo_tests.id('partner_c'))::text, true);
insert into public.partner_notes (organization_id, partner_id, author_id, body)
values (reffo_tests.id('org_a'), reffo_tests.id('partner_c'), reffo_tests.id('user_a'), 'Note interne confidentielle');
reset role;

select reffo_tests.ok(
  (select status = 'invited' from public.partners where id = reffo_tests.id('partner_c')),
  'inviting a draft partner marks it invited');
select reffo_tests.ok(
  (select count(*) = 1 from public.outbox_events where dedupe_key = 'invitation.created:' || reffo_tests.id('inv_c')),
  'invitation e-mail is queued in the outbox');

-- Simulate the outbox worker issuing a token
select public.rotate_invitation_token(reffo_tests.id('inv_c'), encode(extensions.digest('token-for-c', 'sha256'), 'hex'));

-- Wrong user cannot accept
select reffo_tests.login(reffo_tests.id('user_b'));
set local role authenticated;
select reffo_tests.throws($$select public.accept_invitation('token-for-c')$$, 'INVITATION_EMAIL_MISMATCH',
  'only the addressee can accept an invitation');
select reffo_tests.throws($$select public.accept_invitation('not-a-token')$$, 'INVITATION_INVALID',
  'unknown token is rejected');
reset role;

-- Token hash is never readable by staff
select reffo_tests.login(reffo_tests.id('user_a'));
set local role authenticated;
select reffo_tests.throws($$select token_hash from public.invitations$$, 'permission denied',
  'token_hash column is not selectable');
reset role;

-- Addressee accepts
select reffo_tests.login(reffo_tests.id('user_c'));
set local role authenticated;
select reffo_tests.ok((public.accept_invitation('token-for-c') ->> 'kind') = 'partner', 'partner accepts invitation');
select reffo_tests.throws($$select public.accept_invitation('token-for-c')$$, 'INVITATION_INVALID',
  'an invitation is single-use');
select reffo_tests.ok((select count(*) = 1 from public.partners where id = reffo_tests.id('partner_c') and status = 'active'),
  'partner sees its own relationship, now active');
select reffo_tests.ok((select count(*) = 0 from public.organizations), 'partner is not an internal member');
select reffo_tests.ok(
  (select count(*) = 1 and bool_and(organization_name = 'Org A') from public.my_partner_relationships()),
  'partner lists its partner companies through the portal projection');
select reffo_tests.ok((select count(*) = 0 from public.partner_notes), 'partner cannot read internal notes');
select reffo_tests.ok((select count(*) = 0 from public.deals), 'partner has no direct access to deals table');
select reffo_tests.ok((select count(*) = 0 from public.commissions), 'partner has no direct access to commissions table');
reset role;

-- Expired invitation
select reffo_tests.login(reffo_tests.id('user_a'));
set local role authenticated;
select set_config('reffo_tests.inv_d',
  public.create_invitation(reffo_tests.id('org_a'), 'member', 'manager-d@reffo-tests.invalid', 'manager')::text, true);
reset role;
select public.rotate_invitation_token(reffo_tests.id('inv_d'), encode(extensions.digest('token-for-d', 'sha256'), 'hex'));
update public.invitations set created_at = now() - interval '8 days', expires_at = now() - interval '1 day'
 where id = reffo_tests.id('inv_d');
select reffo_tests.login(reffo_tests.id('user_d'));
set local role authenticated;
select reffo_tests.throws($$select public.accept_invitation('token-for-d')$$, 'INVITATION_EXPIRED',
  'expired invitation is rejected');
reset role;

-- Unverified e-mail cannot accept
select reffo_tests.login(reffo_tests.id('user_a'));
set local role authenticated;
select set_config('reffo_tests.inv_e',
  public.create_invitation(reffo_tests.id('org_a'), 'member', 'unverified-e@reffo-tests.invalid', 'finance')::text, true);
reset role;
select public.rotate_invitation_token(reffo_tests.id('inv_e'), encode(extensions.digest('token-for-e', 'sha256'), 'hex'));
select reffo_tests.login(reffo_tests.id('user_e'));
set local role authenticated;
select reffo_tests.throws($$select public.accept_invitation('token-for-e')$$, 'EMAIL_NOT_VERIFIED',
  'an unverified e-mail cannot accept');
reset role;

-- Fresh member invitation for D (accepted)
select reffo_tests.login(reffo_tests.id('user_a'));
set local role authenticated;
select set_config('reffo_tests.inv_d2',
  public.create_invitation(reffo_tests.id('org_a'), 'member', 'manager-d@reffo-tests.invalid', 'manager')::text, true);
reset role;
select public.rotate_invitation_token(reffo_tests.id('inv_d2'), encode(extensions.digest('token-for-d2', 'sha256'), 'hex'));
select reffo_tests.login(reffo_tests.id('user_d'));
set local role authenticated;
select reffo_tests.ok((public.accept_invitation('token-for-d2') ->> 'kind') = 'member', 'manager joins organization A');
select reffo_tests.ok(not ('deal_financials.read' = any (public.get_my_permissions(reffo_tests.id('org_a')))),
  'manager does not hold deal_financials.read');
select reffo_tests.throws(
  format($$select public.create_invitation(%L, 'member', 'x@reffo-tests.invalid', 'admin')$$, reffo_tests.id('org_a')),
  'FORBIDDEN', 'manager cannot invite internal members');
reset role;
