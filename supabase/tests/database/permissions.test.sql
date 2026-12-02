-- Permission guard rails, run against the real local Supabase stack:
--   npx supabase test db
-- Fails if any function or table is more exposed than intended.
begin;
create extension if not exists pgtap with schema extensions;
select plan(8);

-- 1. Anonymous visitors can call nothing in public.
select is_empty(
  $$ select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'EXECUTE') $$,
  'anon can execute no public functions');

-- 2. Signed-in users can call exactly the intended RPCs.
select set_eq(
  $$ select p.proname::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'EXECUTE') $$,
  array['get_server_time','refresh_my_state','start_session','get_due_checkin','answer_checkin',
        'complete_session','forfeit_session','report_left_app','get_pool_summary',
        'purchase_cosmetic','equip_cosmetic','submit_appeal'],
  'authenticated can execute exactly the client RPCs');

-- 3. No client role can write any public table.
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     cross join (values ('anon'), ('authenticated')) r(role)
     where n.nspname = 'public' and c.relkind = 'r'
       and (has_table_privilege(r.role, c.oid, 'INSERT') or has_table_privilege(r.role, c.oid, 'UPDATE')
            or has_table_privilege(r.role, c.oid, 'DELETE') or has_table_privilege(r.role, c.oid, 'TRUNCATE')) $$,
  'no client role can write any public table');

-- 4. Every public table has row-level security on.
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity $$,
  'every public table has RLS enabled');

-- 5-6. New objects start locked (default privileges).
create function public._perm_probe() returns int language sql as $$ select 1 $$;
create table public._perm_probe_t (id int);
select ok(not has_function_privilege('authenticated', 'public._perm_probe()', 'EXECUTE'),
  'a newly created function is not callable by clients');
select ok(not has_table_privilege('authenticated', 'public._perm_probe_t', 'INSERT')
          and not has_table_privilege('anon', 'public._perm_probe_t', 'SELECT'),
  'a newly created table is not accessible to clients');

-- 7-8. Row visibility with a real signed-in user.
insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'perm@test.local');
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
set local role authenticated;
select public.start_session(25, 10, 'library');
reset role;

select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from public.wallets) + (select count(*) from public.sessions)
          + (select count(*) from public.transactions), 0::bigint,
  'another signed-in user sees none of their wallet, sessions or transactions');
reset role;

select set_config('request.jwt.claims', '', true);
set local role anon;
select is((select count(*) from public.wallets) + (select count(*) from public.sessions)
          + (select count(*) from public.transactions), 0::bigint,
  'anonymous sees no wallets, sessions or transactions');
reset role;

select * from finish();
rollback;
