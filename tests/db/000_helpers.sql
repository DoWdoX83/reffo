-- Test helpers. Created inside the test transaction and rolled back with it.
create schema reffo_tests;
grant usage on schema reffo_tests to authenticated, anon;

create function reffo_tests.login(p_user uuid)
returns void
language sql
as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated', 'aud', 'authenticated')::text, true);
$$;

create function reffo_tests.ok(p_condition boolean, p_message text)
returns void
language plpgsql
as $$
begin
  if not coalesce(p_condition, false) then
    raise exception 'ASSERTION FAILED: %', p_message;
  end if;
  raise notice 'PASS %', p_message;
end;
$$;

create function reffo_tests.throws(p_statement text, p_expected text, p_message text)
returns void
language plpgsql
as $$
begin
  begin
    execute p_statement;
  exception when others then
    if sqlerrm ilike '%' || p_expected || '%' then
      raise notice 'PASS %', p_message;
      return;
    end if;
    raise exception 'ASSERTION FAILED: % (unexpected error: %)', p_message, sqlerrm;
  end;
  raise exception 'ASSERTION FAILED: % (no error raised)', p_message;
end;
$$;

create function reffo_tests.id(p_name text)
returns uuid
language sql
stable
as $$ select current_setting('reffo_tests.' || p_name)::uuid; $$;

grant execute on all functions in schema reffo_tests to authenticated, anon;

-- Fixture users (fake addresses on the reserved .invalid TLD).
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
values
  ('a0000000-0000-4000-8000-000000000001', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'owner-a@reffo-tests.invalid', now(), '{"full_name":"Owner A"}', now(), now()),
  ('b0000000-0000-4000-8000-000000000002', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'owner-b@reffo-tests.invalid', now(), '{"full_name":"Owner B"}', now(), now()),
  ('c0000000-0000-4000-8000-000000000003', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'partner-c@reffo-tests.invalid', now(), '{"full_name":"Partner C"}', now(), now()),
  ('d0000000-0000-4000-8000-000000000004', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'manager-d@reffo-tests.invalid', now(), '{"full_name":"Manager D"}', now(), now()),
  ('e0000000-0000-4000-8000-000000000005', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'unverified-e@reffo-tests.invalid', null, '{}', now(), now());

select set_config('reffo_tests.user_a', 'a0000000-0000-4000-8000-000000000001', true);
select set_config('reffo_tests.user_b', 'b0000000-0000-4000-8000-000000000002', true);
select set_config('reffo_tests.user_c', 'c0000000-0000-4000-8000-000000000003', true);
select set_config('reffo_tests.user_d', 'd0000000-0000-4000-8000-000000000004', true);
select set_config('reffo_tests.user_e', 'e0000000-0000-4000-8000-000000000005', true);

select reffo_tests.ok((select count(*) = 5 from public.profiles where id in (
    reffo_tests.id('user_a'), reffo_tests.id('user_b'), reffo_tests.id('user_c'),
    reffo_tests.id('user_d'), reffo_tests.id('user_e'))),
  'profiles are created from auth.users');
