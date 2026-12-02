-- End-to-end tests for the server-authoritative session logic.
-- Run with: supabase/tests/run_plain_postgres.sh
-- Each statement autocommits, so now() advances. "Time travel" is done as
-- the superuser by shifting timestamps into the past.
\set ON_ERROR_STOP on
\set QUIET on
\pset tuples_only on
\pset format unaligned

create schema t;
grant usage on schema t to public;
create function t.assert(cond boolean, msg text) returns void language plpgsql as $$
begin
  if cond is distinct from true then raise exception 'ASSERTION FAILED: %', msg; end if;
  raise notice 'ok: %', msg;
end $$;

-- Run an RPC as a user and expect it to fail with a given error.
create function t.expect_error(p_user uuid, p_sql text, p_err text) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p_user::text, true);
  execute 'set local role authenticated';
  begin
    execute p_sql;
  exception when others then
    execute 'reset role';
    if sqlerrm like '%' || p_err || '%' then
      raise notice 'ok: % -> %', left(p_sql, 60), p_err;
      return;
    end if;
    raise exception 'ASSERTION FAILED: % raised "%" not "%"', p_sql, sqlerrm, p_err;
  end;
  execute 'reset role';
  raise exception 'ASSERTION FAILED: % should have raised %', p_sql, p_err;
end $$;

-- Pretend p_secs seconds have passed for a session (and its pool).
create function t.age_session(p_session uuid, p_secs integer) returns void language sql as $$
  update public.sessions set started_at = started_at - make_interval(secs => p_secs),
                             ends_at = ends_at - make_interval(secs => p_secs) where id = p_session;
  update public.checkins set scheduled_at = scheduled_at - make_interval(secs => p_secs),
                             due_at = due_at - make_interval(secs => p_secs) where session_id = p_session;
$$;
create function t.close_join_window(p_session uuid) returns void language sql as $$
  update public.pools set join_closes_at = now() - interval '1 second'
   where id = (select pool_id from public.sessions where id = p_session);
$$;
-- Mark every check-in answered (stands in for the user tapping each one).
create function t.answer_all(p_session uuid) returns void language sql as $$
  update public.checkins set answered_at = scheduled_at where session_id = p_session;
$$;
create function t.bal(p_user uuid) returns integer language sql as $$
  select balance from public.wallets where user_id = p_user $$;
create function t.ledger(p_user uuid) returns integer language sql as $$
  select 150 + coalesce(sum(amount), 0)::integer from public.transactions where user_id = p_user $$;

-- Users
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@test'),
  ('00000000-0000-0000-0000-00000000000d', 'dave@test'),
  ('00000000-0000-0000-0000-00000000000e', 'erin@test');
\set alice '00000000-0000-0000-0000-00000000000a'
\set bob   '00000000-0000-0000-0000-00000000000b'
\set carol '00000000-0000-0000-0000-00000000000c'
\set dave  '00000000-0000-0000-0000-00000000000d'
\set erin  '00000000-0000-0000-0000-00000000000e'

select t.assert(t.bal(:'alice') = 150, 'signup creates wallet with 150 coins');
select t.assert((select count(*) = 2 from public.cosmetics_owned where user_id = :'alice'),
                'signup grants default room + outfit');

-- ---------------------------------------------------------------- RLS
set role authenticated;
select set_config('request.jwt.claim.sub', :'alice', false) \gset ignored_
select t.assert((select count(*) = 1 from public.wallets), 'RLS: alice sees only her wallet');
reset role;
select t.expect_error(:'alice', 'select * from public.checkins', 'permission denied');
select t.expect_error(:'alice', 'update public.wallets set balance = 99999', 'permission denied');
select t.expect_error(:'alice', 'insert into public.transactions (user_id,type,amount) values (auth.uid(),''payout'',500)', 'permission denied');
select t.expect_error(:'alice', 'select public.sweep_sessions()', 'permission denied');
select t.expect_error(:'alice', 'select public._flag_cheat(gen_random_uuid(), ''x'')', 'permission denied');

-- ---------------------------------------------------------------- validation
select t.expect_error(:'alice', 'select public.start_session(7, 50, ''library'')', 'invalid_duration');
select t.expect_error(:'alice', 'select public.start_session(25, 13, ''library'')', 'invalid_stake');
select t.expect_error(:'alice', 'select public.start_session(25, 50, ''night'')', 'room_not_owned');

-- ---------------------------------------------------------------- a 5-person pool
set role authenticated;
select set_config('request.jwt.claim.sub', :'alice', false) \gset ignored_
select id as s_alice from public.start_session(25, 50, 'library') \gset
select set_config('request.jwt.claim.sub', :'bob', false) \gset ignored_
select id as s_bob from public.start_session(25, 50, 'library') \gset
select set_config('request.jwt.claim.sub', :'carol', false) \gset ignored_
select id as s_carol from public.start_session(25, 50, 'library') \gset
select set_config('request.jwt.claim.sub', :'dave', false) \gset ignored_
select id as s_dave from public.start_session(25, 50, 'library') \gset
select set_config('request.jwt.claim.sub', :'erin', false) \gset ignored_
select id as s_erin from public.start_session(25, 50, 'library') \gset
reset role;

select t.assert((select count(distinct pool_id) = 1 and count(*) = 5 from public.sessions where status = 'active'),
                'all five matched into one pool');
select t.assert(t.bal(:'alice') = 100, 'stake debited at start');
select t.assert((select count(*) = 2 from public.checkins where session_id = :'s_alice'),
                '25 min session gets 2 hidden check-ins');
select t.assert((select bool_and(scheduled_at > s.started_at + interval '29 seconds'
                             and scheduled_at < s.ends_at - interval '29 seconds')
                   from public.checkins c join public.sessions s on s.id = c.session_id),
                'check-ins fall inside the session, away from the edges');
select t.expect_error(:'alice', 'select public.start_session(25, 50, ''library'')', 'session_already_active');
select t.expect_error(:'alice', format('select public.complete_session(%L)', :'s_alice'), 'session_not_finished');
select t.expect_error(:'alice', format('select public.complete_session(%L)', :'s_bob'), 'session_not_found');

-- Alice answers her first check-in through the real RPC path.
update public.checkins set scheduled_at = now() - interval '1 second', due_at = now() + interval '19 seconds'
 where id = (select id from public.checkins where session_id = :'s_alice' order by scheduled_at limit 1);
set role authenticated;
select set_config('request.jwt.claim.sub', :'alice', false) \gset ignored_
select (public.get_due_checkin(:'s_alice') ->> 'checkin_id') as alice_checkin \gset
select t.assert(:'alice_checkin' <> '', 'due check-in is offered to the client');
select t.assert((public.answer_checkin(:'alice_checkin') ->> 'status') = 'active', 'answering keeps session active');
reset role;
select t.assert((select answered_at is not null from public.checkins where id = :'alice_checkin'), 'answer recorded');

-- Carol gives up.
set role authenticated;
select set_config('request.jwt.claim.sub', :'carol', false) \gset ignored_
select t.assert((select status = 'forfeit' from public.forfeit_session(:'s_carol')), 'carol forfeits');
-- Dave leaves the app.
select set_config('request.jwt.claim.sub', :'dave', false) \gset ignored_
select t.assert((select status = 'cheat' and flag_reason = 'left_app' from public.report_left_app(:'s_dave')),
                'dave flagged for leaving the app');
reset role;
select t.assert(t.bal(:'dave') = 150, 'cheat flag refunds exact stake');
select t.assert((select strikes = 1 from public.wallets where user_id = :'dave'), 'cheat flag adds a strike');
select t.assert(t.bal(:'carol') = 100, 'forfeit keeps the stake');

-- Erin misses a check-in.
update public.checkins set scheduled_at = now() - interval '60 seconds', due_at = now() - interval '40 seconds'
 where id = (select id from public.checkins where session_id = :'s_erin' order by scheduled_at limit 1);
set role authenticated;
select set_config('request.jwt.claim.sub', :'erin', false) \gset ignored_
select t.assert((public.get_due_checkin(:'s_erin') ->> 'flag_reason') = 'missed_checkin', 'erin flagged for missed check-in');
reset role;

-- Alice and Bob finish (all check-ins answered, 25 minutes pass).
select t.answer_all(:'s_alice'), t.answer_all(:'s_bob');
select t.age_session(:'s_alice', 25 * 60), t.age_session(:'s_bob', 25 * 60);
set role authenticated;
select set_config('request.jwt.claim.sub', :'alice', false) \gset ignored_
select t.assert((select status = 'success' from public.complete_session(:'s_alice')), 'alice completes');
reset role;
select t.assert(t.bal(:'alice') = 150, 'stake returned on success right away');
select t.assert((select status <> 'settled' from public.pools limit 1), 'pool waits while bob is still active');

set role authenticated;
select set_config('request.jwt.claim.sub', :'bob', false) \gset ignored_
select t.assert((select status = 'success' from public.complete_session(:'s_bob')), 'bob completes');
reset role;
select t.assert((select status = 'open' from public.pools limit 1), 'pool not settled while join window is open');

-- Join window closes; alice's next app launch settles the pool.
select t.close_join_window(:'s_alice');
set role authenticated;
select set_config('request.jwt.claim.sub', :'alice', false) \gset ignored_
select public.refresh_my_state();
reset role;

-- 50 forfeited; house cut ceil(5% of 50) = 3; 47 / 2 winners = 23 each; remainder 1 to house.
select t.assert((select status = 'settled' and forfeit_total = 50 and share_per_winner = 23 and house_cut = 4
                   from public.pools limit 1), 'pool settles: 23 each, house keeps 4');
select t.assert(t.bal(:'alice') = 173 and t.bal(:'bob') = 173, 'winners get stake + share');
select t.assert((select payout = 73 from public.sessions where id = :'s_alice'), 'session payout recorded');
select t.assert(t.bal(:'erin') = 150 and t.bal(:'dave') = 150, 'flagged users refunded, no winnings');
select t.assert((select sum(balance) = 5 * 150 - 4 from public.wallets), 'coins conserved (only the house cut leaves)');
select t.assert((select bool_and(balance = t.ledger(user_id)) from public.wallets),
                'every wallet matches its transaction ledger');

-- ---------------------------------------------------------------- strikes + appeals
-- Dave cheats twice more -> 3 strikes -> staked sessions paused.
set role authenticated;
select set_config('request.jwt.claim.sub', :'dave', false) \gset ignored_
select id as d2 from public.start_session(25, 10, 'library') \gset
select status from public.report_left_app(:'d2') \gset ignored_
select id as d3 from public.start_session(25, 10, 'library') \gset
select status from public.report_left_app(:'d3') \gset ignored_
reset role;
select t.assert((select strikes = 3 and staked_paused from public.wallets where user_id = :'dave'),
                '3 strikes pauses staked sessions');
select t.expect_error(:'dave', 'select public.start_session(25, 10, ''library'')', 'staked_sessions_paused');

set role authenticated;
select set_config('request.jwt.claim.sub', :'dave', false) \gset ignored_
select id as dp from public.start_session(25, 0, 'library') \gset
select t.assert((select pool_id is null from public.sessions where id = :'dp'), 'practice mode still works, no pool');
select status from public.report_left_app(:'dp') \gset ignored_
reset role;
select t.assert((select strikes = 3 from public.wallets where user_id = :'dave'), 'practice flags add no strike');
select t.expect_error(:'dave', format('select public.submit_appeal(%L, ''x'')', :'dp'), 'practice_sessions_have_no_strikes');
select t.expect_error(:'alice', format('select public.submit_appeal(%L, ''x'')', :'s_alice'), 'only_flagged_sessions');

set role authenticated;
select set_config('request.jwt.claim.sub', :'dave', false) \gset ignored_
select id as appeal_id from public.submit_appeal(:'d3', 'My phone rang, I did not cheat') \gset
reset role;
select t.expect_error(:'dave', format('select public.submit_appeal(%L, ''again'')', :'d3'), 'appeal_already_submitted');
select t.expect_error(:'dave', format('select public.resolve_appeal(%L, true)', :'appeal_id'), 'permission denied');
set role service_role;
select status from public.resolve_appeal(:'appeal_id', true, 'Looks legit') \gset ignored_
reset role;
select t.assert((select strikes = 2 and not staked_paused from public.wallets where user_id = :'dave'),
                'approved appeal removes the strike and lifts the pause');

-- ---------------------------------------------------------------- abandoned session
set role authenticated;
select set_config('request.jwt.claim.sub', :'carol', false) \gset ignored_
select id as s_abandon from public.start_session(25, 10, 'library') \gset
reset role;
select t.answer_all(:'s_abandon');
select t.age_session(:'s_abandon', 25 * 60 + 121);
set role service_role;
select public.sweep_sessions();
reset role;
select t.assert((select status = 'cheat' and flag_reason = 'no_completion' from public.sessions where id = :'s_abandon'),
                'sweeper flags sessions never claimed after the timer');

-- Solo pool, success: just the stake back, nothing invented.
set role authenticated;
select set_config('request.jwt.claim.sub', :'bob', false) \gset ignored_
select id as s_solo from public.start_session(50, 25, 'library') \gset
reset role;
select t.answer_all(:'s_solo');
select t.age_session(:'s_solo', 50 * 60);
select t.close_join_window(:'s_solo');
set role authenticated;
select set_config('request.jwt.claim.sub', :'bob', false) \gset ignored_
select t.assert((select status = 'success' and payout = 25 from public.complete_session(:'s_solo')),
                'solo winner gets exactly the stake back, pool settles');
reset role;

-- ---------------------------------------------------------------- cosmetics
select t.expect_error(:'carol', 'select public.purchase_cosmetic(''room'', ''arcade'')', 'insufficient_balance');
select t.expect_error(:'carol', 'select public.equip_cosmetic(''room'', ''night'')', 'item_not_owned');
set role authenticated;
select set_config('request.jwt.claim.sub', :'alice', false) \gset ignored_
select t.assert((select balance = 113 from public.purchase_cosmetic('room', 'night')), 'buying night sky costs 60');
select t.assert((select room_id = 'night' from public.equip_cosmetic('room', 'night')), 'equip owned room');
reset role;
select t.expect_error(:'alice', 'select public.purchase_cosmetic(''room'', ''night'')', 'already_owned');

select t.assert((select bool_and(balance = t.ledger(user_id)) from public.wallets),
                'final: every wallet still matches its ledger');
\echo ALL TESTS PASSED
