-- StudyStake: initial schema, row-level security and server-authoritative
-- session logic.
--
-- Design rule: the app never writes money, timers or outcomes directly.
-- Clients get SELECT on their own rows (via RLS) and call the SECURITY
-- DEFINER functions below for every state change. The server owns the
-- clock (now()), the check-in schedule (hidden from clients) and the payout
-- math.

-- ---------------------------------------------------------------------------
-- Config (single row). Tune these without a code change.
-- ---------------------------------------------------------------------------
create table public.app_config (
  id boolean primary key default true check (id),
  starting_balance integer not null default 150,
  house_cut_bps integer not null default 500            -- 5% of the forfeited amount only
    check (house_cut_bps between 0 and 5000),
  join_window_seconds integer not null default 120,     -- how long a pool accepts new members
  checkin_every_min integer not null default 10,        -- roughly one check-in per N minutes
  checkin_window_seconds integer not null default 20,   -- time to tap a check-in once it is due
  completion_grace_seconds integer not null default 120,-- time after the timer ends to claim
  strike_limit integer not null default 3,
  allowed_durations integer[] not null default '{25,50,90}',
  allowed_stakes integer[] not null default '{10,25,50}' -- 0 (practice) is always allowed
);
insert into public.app_config default values;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  balance integer not null default 150 check (balance >= 0), -- coins; swap for cents once real money lands
  strikes integer not null default 0 check (strikes >= 0),
  -- "banned" in the original brief. Renamed because 3 strikes only pauses
  -- staked sessions; practice mode stays available.
  staked_paused boolean not null default false,
  updated_at timestamptz not null default now()
);

-- Phase 3: cohorts of users doing the same duration + stake. A pool accepts
-- members for join_window_seconds after it opens, then runs until every
-- member's session is resolved, then settles.
create table public.pools (
  id uuid primary key default gen_random_uuid(),
  duration_min integer not null,
  stake integer not null check (stake > 0),
  status text not null default 'open' check (status in ('open','running','settled')),
  join_closes_at timestamptz not null,
  forfeit_total integer,       -- filled at settlement
  house_cut integer,           -- filled at settlement
  share_per_winner integer,    -- filled at settlement
  settled_at timestamptz,
  created_at timestamptz not null default now()
);
create index pools_open_idx on public.pools (duration_min, stake) where status = 'open';

create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  pool_id uuid references public.pools(id),   -- null for practice (stake 0)
  duration_min integer not null,
  stake integer not null check (stake >= 0),
  room_id text not null,
  status text not null check (status in ('active','success','forfeit','cheat')),
  flag_reason text check (flag_reason in ('left_app','missed_checkin','no_completion')),
  payout integer,              -- total coins returned to the user once resolved
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  ended_at timestamptz
);
create unique index sessions_one_active_per_user on public.sessions (user_id) where status = 'active';
create index sessions_pool_idx on public.sessions (pool_id);
create index sessions_user_idx on public.sessions (user_id, started_at desc);

-- Every coin movement, for an auditable history.
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('stake','payout','refund','purchase')),
  amount integer not null,     -- positive = credit, negative = debit
  session_id uuid references public.sessions(id),
  note text,
  created_at timestamptz not null default now()
);
create index transactions_user_idx on public.transactions (user_id, created_at desc);

-- Server-generated check-in schedule. Clients cannot read this table, so they
-- cannot know when the next check-in will land.
create table public.checkins (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  scheduled_at timestamptz not null,
  due_at timestamptz not null,
  answered_at timestamptz
);
create index checkins_session_idx on public.checkins (session_id, scheduled_at);

create table public.cosmetics_catalog (
  item_type text not null check (item_type in ('room','outfit')),
  item_id text not null,
  name text not null,
  price integer not null check (price >= 0),
  sort_order integer not null default 0,
  primary key (item_type, item_id)
);

create table public.cosmetics_owned (
  user_id uuid not null references auth.users(id) on delete cascade,
  item_type text not null check (item_type in ('room','outfit')),
  item_id text not null,
  purchased_at timestamptz not null default now(),
  primary key (user_id, item_type, item_id),
  foreign key (item_type, item_id) references public.cosmetics_catalog(item_type, item_id)
);

create table public.cosmetics_equipped (
  user_id uuid primary key references auth.users(id) on delete cascade,
  room_id text not null default 'library',
  outfit_id text not null default 'hoodie'
);

-- Manual appeal path for false-positive cheat flags.
create table public.appeals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null unique references public.sessions(id),
  message text not null check (length(message) between 1 and 1000),
  status text not null default 'pending' check (status in ('pending','approved','denied')),
  resolver_note text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

insert into public.cosmetics_catalog (item_type, item_id, name, price, sort_order) values
  ('room',   'library',     'Library',     0,   0),
  ('room',   'cafe',        'Cafe',        60,  1),
  ('room',   'rooftop',     'Rooftop',     120, 2),
  ('room',   'observatory', 'Observatory', 200, 3),
  ('outfit', 'hoodie',      'Hoodie',      0,   0),
  ('outfit', 'sweater',     'Sweater',     40,  1),
  ('outfit', 'blazer',      'Blazer',      80,  2),
  ('outfit', 'astronaut',   'Astronaut',   150, 3);

-- ---------------------------------------------------------------------------
-- Row-level security: read your own rows, write nothing directly.
-- ---------------------------------------------------------------------------
alter table public.app_config         enable row level security;
alter table public.wallets            enable row level security;
alter table public.pools              enable row level security;
alter table public.sessions           enable row level security;
alter table public.transactions       enable row level security;
alter table public.checkins           enable row level security;
alter table public.cosmetics_catalog  enable row level security;
alter table public.cosmetics_owned    enable row level security;
alter table public.cosmetics_equipped enable row level security;
alter table public.appeals            enable row level security;

revoke insert, update, delete, truncate on all tables in schema public from anon, authenticated;
revoke all on public.checkins from anon, authenticated;

create policy "config readable" on public.app_config for select using (true);
create policy "catalog readable" on public.cosmetics_catalog for select using (true);
create policy "pools readable" on public.pools for select to authenticated using (true);
create policy "own wallet" on public.wallets for select to authenticated using (user_id = auth.uid());
create policy "own sessions" on public.sessions for select to authenticated using (user_id = auth.uid());
create policy "own transactions" on public.transactions for select to authenticated using (user_id = auth.uid());
create policy "own cosmetics" on public.cosmetics_owned for select to authenticated using (user_id = auth.uid());
create policy "own equipped" on public.cosmetics_equipped for select to authenticated using (user_id = auth.uid());
create policy "own appeals" on public.appeals for select to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- New user bootstrap
-- ---------------------------------------------------------------------------
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into wallets (user_id, balance)
    values (new.id, (select starting_balance from app_config));
  insert into cosmetics_equipped (user_id) values (new.id);
  insert into cosmetics_owned (user_id, item_type, item_id)
    values (new.id, 'room', 'library'), (new.id, 'outfit', 'hoodie');
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Internal helpers (not callable by clients)
-- ---------------------------------------------------------------------------

-- Flag a session as cheat: exact stake refunded, no winnings, +1 strike
-- (staked sessions only). Does not settle the pool; callers do that.
create function public._flag_cheat(p_session uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare
  s sessions;
  cfg app_config;
begin
  select * into cfg from app_config;
  update sessions
     set status = 'cheat', flag_reason = p_reason, ended_at = now(), payout = stake
   where id = p_session and status = 'active'
  returning * into s;
  if not found then return; end if;

  if s.stake > 0 then
    update wallets
       set balance = balance + s.stake,
           strikes = strikes + 1,
           staked_paused = (strikes + 1) >= cfg.strike_limit,
           updated_at = now()
     where user_id = s.user_id;
    insert into transactions (user_id, type, amount, session_id, note)
      values (s.user_id, 'refund', s.stake, s.id, 'Flagged: ' || p_reason);
  end if;
end $$;

-- Resolve a session the server can already decide on its own: a check-in
-- window passed unanswered, or the completion grace period ran out.
-- Returns true if the session is still active afterwards.
create function public._resolve_overdue(p_session uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  s sessions;
  cfg app_config;
begin
  select * into cfg from app_config;
  select * into s from sessions where id = p_session;
  if not found or s.status <> 'active' then return false; end if;

  if exists (select 1 from checkins
              where session_id = s.id and answered_at is null and due_at < now()) then
    perform _flag_cheat(s.id, 'missed_checkin');
    return false;
  end if;

  if now() > s.ends_at + make_interval(secs => cfg.completion_grace_seconds) then
    perform _flag_cheat(s.id, 'no_completion');
    return false;
  end if;

  return true;
end $$;

-- Settle a pool once its join window has closed and no member is active.
-- Winners split the forfeited stakes evenly, minus the house cut, which is
-- taken only from the forfeited amount. Integer remainders go to the house.
create function public._try_settle_pool(p_pool uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  p pools;
  cfg app_config;
  sid uuid;
  v_forfeit integer;
  v_winners integer;
  v_house integer;
  v_share integer;
  w record;
begin
  if p_pool is null then return; end if;
  select * into cfg from app_config;
  select * into p from pools where id = p_pool for update;
  if not found or p.status = 'settled' then return; end if;
  if p.join_closes_at > now() then return; end if;

  if p.status = 'open' then
    update pools set status = 'running' where id = p.id;
  end if;

  -- Resolve members the server can already decide. Skip rows another
  -- transaction holds; that transaction will settle the pool itself.
  for sid in select id from sessions
              where pool_id = p.id and status = 'active'
              for update skip locked loop
    perform _resolve_overdue(sid);
  end loop;

  if exists (select 1 from sessions where pool_id = p.id and status = 'active') then
    return;
  end if;

  select coalesce(sum(stake) filter (where status = 'forfeit'), 0),
         count(*) filter (where status = 'success')
    into v_forfeit, v_winners
    from sessions where pool_id = p.id;

  if v_winners > 0 and v_forfeit > 0 then
    v_house := ceil(v_forfeit * cfg.house_cut_bps / 10000.0)::integer;
    v_share := (v_forfeit - v_house) / v_winners;              -- integer division floors
    v_house := v_forfeit - v_share * v_winners;                -- remainder to house
  else
    -- No winners: nobody to pay, forfeits are retained.
    -- OPEN QUESTION for Owen: keep, carry to next pool, or refund?
    v_share := 0;
    v_house := v_forfeit;
  end if;

  for w in select id, user_id, stake from sessions
            where pool_id = p.id and status = 'success' loop
    update sessions set payout = w.stake + v_share where id = w.id;
    if v_share > 0 then
      update wallets set balance = balance + v_share, updated_at = now()
       where user_id = w.user_id;
      insert into transactions (user_id, type, amount, session_id, note)
        values (w.user_id, 'payout', v_share, w.id, 'Pool winnings');
    end if;
  end loop;

  update pools
     set status = 'settled', forfeit_total = v_forfeit, house_cut = v_house,
         share_per_winner = v_share, settled_at = now()
   where id = p.id;
end $$;

-- Lock and return the caller's session, or raise.
create function public._own_session(p_session uuid) returns sessions
language plpgsql security definer set search_path = public as $$
declare s sessions;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into s from sessions where id = p_session and user_id = auth.uid() for update;
  if not found then raise exception 'session_not_found'; end if;
  return s;
end $$;

-- ---------------------------------------------------------------------------
-- Client-callable RPCs
-- ---------------------------------------------------------------------------

create function public.get_server_time() returns timestamptz
language sql stable as $$ select now() $$;

-- Resolve anything overdue for the caller and settle any of their pools that
-- are ready. Call on app launch / resume. Works without pg_cron.
create function public.refresh_my_state() returns void
language plpgsql security definer set search_path = public as $$
declare
  sid uuid;
  pid uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  for sid in select id from sessions where user_id = auth.uid() and status = 'active' for update loop
    perform _resolve_overdue(sid);
  end loop;
  for pid in select distinct s.pool_id from sessions s join pools p on p.id = s.pool_id
              where s.user_id = auth.uid() and p.status <> 'settled' loop
    perform _try_settle_pool(pid);
  end loop;
end $$;

create function public.start_session(p_duration_min integer, p_stake integer, p_room_id text)
returns sessions
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  cfg app_config;
  wal wallets;
  v_pool uuid;
  s sessions;
  n integer;
  usable_s numeric;
  seg_s numeric;
  t timestamptz;
  i integer;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select * into cfg from app_config;

  if not (p_duration_min = any(cfg.allowed_durations)) then
    raise exception 'invalid_duration';
  end if;
  if p_stake <> 0 and not (p_stake = any(cfg.allowed_stakes)) then
    raise exception 'invalid_stake';
  end if;
  if not exists (select 1 from cosmetics_owned
                  where user_id = uid and item_type = 'room' and item_id = p_room_id) then
    raise exception 'room_not_owned';
  end if;

  perform refresh_my_state();

  select * into wal from wallets where user_id = uid for update;
  if not found then raise exception 'wallet_not_found'; end if;
  if exists (select 1 from sessions where user_id = uid and status = 'active') then
    raise exception 'session_already_active';
  end if;

  if p_stake > 0 then
    if wal.staked_paused then raise exception 'staked_sessions_paused'; end if;
    if wal.balance < p_stake then raise exception 'insufficient_balance'; end if;

    select id into v_pool from pools
     where status = 'open' and duration_min = p_duration_min and stake = p_stake
       and join_closes_at > now()
     order by created_at
     limit 1
     for update;
    if v_pool is null then
      insert into pools (duration_min, stake, join_closes_at)
        values (p_duration_min, p_stake, now() + make_interval(secs => cfg.join_window_seconds))
      returning id into v_pool;
    end if;
  end if;

  insert into sessions (user_id, pool_id, duration_min, stake, room_id, status, ends_at)
    values (uid, v_pool, p_duration_min, p_stake, p_room_id, 'active',
            now() + make_interval(mins => p_duration_min))
  returning * into s;

  if p_stake > 0 then
    update wallets set balance = balance - p_stake, updated_at = now() where user_id = uid;
    insert into transactions (user_id, type, amount, session_id, note)
      values (uid, 'stake', -p_stake, s.id, p_duration_min || ' min session');
  end if;

  -- Hidden check-in schedule: one random moment inside each equal segment,
  -- skipping the first and last 30 seconds.
  n := greatest(1, p_duration_min / cfg.checkin_every_min);
  usable_s := greatest(p_duration_min * 60 - 60, 0);
  seg_s := usable_s / n;
  for i in 0 .. n - 1 loop
    t := s.started_at + make_interval(secs => 30 + i * seg_s + random() * seg_s);
    insert into checkins (session_id, scheduled_at, due_at)
      values (s.id, t, t + make_interval(secs => cfg.checkin_window_seconds));
  end loop;

  return s;
end $$;

-- Poll during a session. Returns the session status, and a check-in to
-- answer if one is due right now. Never reveals future check-ins.
create function public.get_due_checkin(p_session uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  s sessions;
  c checkins;
begin
  s := _own_session(p_session);
  if s.status = 'active' then
    perform _resolve_overdue(s.id);
    select * into s from sessions where id = s.id;
  end if;
  if s.status <> 'active' then
    perform _try_settle_pool(s.pool_id);
    return jsonb_build_object('status', s.status, 'flag_reason', s.flag_reason);
  end if;

  select * into c from checkins
   where session_id = s.id and answered_at is null
     and scheduled_at <= now() and due_at >= now()
   order by scheduled_at limit 1;

  return jsonb_build_object(
    'status', s.status,
    'checkin_id', c.id,
    'checkin_due_at', c.due_at);
end $$;

create function public.answer_checkin(p_checkin uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  c checkins;
  s sessions;
begin
  select * into c from checkins where id = p_checkin for update;
  if not found then raise exception 'checkin_not_found'; end if;
  s := _own_session(c.session_id);
  if s.status = 'active' and c.answered_at is null then
    if c.scheduled_at > now() then raise exception 'checkin_not_due'; end if;
    if now() <= c.due_at then
      update checkins set answered_at = now() where id = c.id;
    end if;
    perform _resolve_overdue(s.id);
    select * into s from sessions where id = s.id;
  end if;
  if s.status <> 'active' then perform _try_settle_pool(s.pool_id); end if;
  return jsonb_build_object('status', s.status, 'flag_reason', s.flag_reason);
end $$;

-- Claim a finished session. The server decides whether the time is up.
create function public.complete_session(p_session uuid) returns sessions
language plpgsql security definer set search_path = public as $$
declare
  s sessions;
begin
  s := _own_session(p_session);
  if s.status = 'active' and _resolve_overdue(s.id) then
    if now() < s.ends_at then raise exception 'session_not_finished'; end if;
    if exists (select 1 from checkins where session_id = s.id and answered_at is null) then
      raise exception 'checkin_pending';
    end if;

    update sessions set status = 'success', ended_at = now(), payout = stake
     where id = s.id returning * into s;
    if s.stake > 0 then
      update wallets set balance = balance + s.stake, updated_at = now() where user_id = s.user_id;
      insert into transactions (user_id, type, amount, session_id, note)
        values (s.user_id, 'payout', s.stake, s.id, 'Stake returned');
    end if;
  end if;
  perform _try_settle_pool(s.pool_id);
  select * into s from sessions where id = s.id;
  return s;
end $$;

-- Give up early: stake forfeited to the pool.
create function public.forfeit_session(p_session uuid) returns sessions
language plpgsql security definer set search_path = public as $$
declare
  s sessions;
begin
  s := _own_session(p_session);
  if s.status = 'active' and _resolve_overdue(s.id) then
    if now() >= s.ends_at then raise exception 'session_finished_claim_it'; end if;
    update sessions set status = 'forfeit', ended_at = now(), payout = 0
     where id = s.id returning * into s;
  end if;
  perform _try_settle_pool(s.pool_id);
  select * into s from sessions where id = s.id;
  return s;
end $$;

-- Foreground lock: the app reports that it was backgrounded mid-session.
create function public.report_left_app(p_session uuid) returns sessions
language plpgsql security definer set search_path = public as $$
declare
  s sessions;
begin
  s := _own_session(p_session);
  if s.status = 'active' and _resolve_overdue(s.id) then
    perform _flag_cheat(s.id, 'left_app');
  end if;
  perform _try_settle_pool(s.pool_id);
  select * into s from sessions where id = s.id;
  return s;
end $$;

-- Live pool numbers for members of that pool.
create function public.get_pool_summary(p_pool uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  p pools;
  r jsonb;
begin
  if not exists (select 1 from sessions where pool_id = p_pool and user_id = auth.uid()) then
    raise exception 'not_a_member';
  end if;
  select * into p from pools where id = p_pool;
  select jsonb_build_object(
      'status', p.status,
      'join_closes_at', p.join_closes_at,
      'stake', p.stake,
      'members', count(*),
      'active', count(*) filter (where status = 'active'),
      'finished', count(*) filter (where status = 'success'),
      'forfeited', count(*) filter (where status = 'forfeit'),
      'flagged', count(*) filter (where status = 'cheat'),
      'forfeit_total', coalesce(sum(stake) filter (where status = 'forfeit'), 0),
      'share_per_winner', p.share_per_winner)
    into r
    from sessions where pool_id = p_pool;
  return r;
end $$;

create function public.purchase_cosmetic(p_item_type text, p_item_id text) returns wallets
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  item cosmetics_catalog;
  wal wallets;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  select * into item from cosmetics_catalog where item_type = p_item_type and item_id = p_item_id;
  if not found then raise exception 'item_not_found'; end if;
  select * into wal from wallets where user_id = uid for update;
  if exists (select 1 from cosmetics_owned
              where user_id = uid and item_type = p_item_type and item_id = p_item_id) then
    raise exception 'already_owned';
  end if;
  if wal.balance < item.price then raise exception 'insufficient_balance'; end if;

  update wallets set balance = balance - item.price, updated_at = now()
   where user_id = uid returning * into wal;
  insert into cosmetics_owned (user_id, item_type, item_id) values (uid, p_item_type, p_item_id);
  if item.price > 0 then
    insert into transactions (user_id, type, amount, note)
      values (uid, 'purchase', -item.price, item.name);
  end if;
  return wal;
end $$;

create function public.equip_cosmetic(p_item_type text, p_item_id text) returns cosmetics_equipped
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  e cosmetics_equipped;
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from cosmetics_owned
                  where user_id = uid and item_type = p_item_type and item_id = p_item_id) then
    raise exception 'item_not_owned';
  end if;
  insert into cosmetics_equipped (user_id) values (uid) on conflict do nothing;
  if p_item_type = 'room' then
    update cosmetics_equipped set room_id = p_item_id where user_id = uid returning * into e;
  else
    update cosmetics_equipped set outfit_id = p_item_id where user_id = uid returning * into e;
  end if;
  return e;
end $$;

create function public.submit_appeal(p_session uuid, p_message text) returns appeals
language plpgsql security definer set search_path = public as $$
declare
  s sessions;
  a appeals;
begin
  s := _own_session(p_session);
  if s.status <> 'cheat' then raise exception 'only_flagged_sessions'; end if;
  if s.stake = 0 then raise exception 'practice_sessions_have_no_strikes'; end if;
  insert into appeals (user_id, session_id, message)
    values (s.user_id, s.id, trim(p_message))
  returning * into a;
  return a;
exception when unique_violation then
  raise exception 'appeal_already_submitted';
end $$;

-- ---------------------------------------------------------------------------
-- Admin / scheduled (service_role only)
-- ---------------------------------------------------------------------------

-- Approving an appeal removes the strike (the stake was already refunded)
-- and lifts the pause if the account drops back under the limit.
create function public.resolve_appeal(p_appeal uuid, p_approve boolean, p_note text default null)
returns appeals
language plpgsql security definer set search_path = public as $$
declare
  a appeals;
  cfg app_config;
begin
  select * into cfg from app_config;
  update appeals
     set status = case when p_approve then 'approved' else 'denied' end,
         resolver_note = p_note, resolved_at = now()
   where id = p_appeal and status = 'pending'
  returning * into a;
  if not found then raise exception 'appeal_not_pending'; end if;
  if p_approve then
    update wallets
       set strikes = greatest(strikes - 1, 0),
           staked_paused = greatest(strikes - 1, 0) >= cfg.strike_limit,
           updated_at = now()
     where user_id = a.user_id;
  end if;
  return a;
end $$;

-- Run every minute by pg_cron: resolves abandoned sessions and settles pools.
create function public.sweep_sessions() returns void
language plpgsql security definer set search_path = public as $$
declare
  sid uuid;
  pid uuid;
begin
  for sid in select id from sessions where status = 'active' for update skip locked loop
    perform _resolve_overdue(sid);
  end loop;
  for pid in select id from pools where status <> 'settled' and join_closes_at <= now() loop
    perform _try_settle_pool(pid);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function
  public.get_server_time(),
  public.refresh_my_state(),
  public.start_session(integer, integer, text),
  public.get_due_checkin(uuid),
  public.answer_checkin(uuid),
  public.complete_session(uuid),
  public.forfeit_session(uuid),
  public.report_left_app(uuid),
  public.get_pool_summary(uuid),
  public.purchase_cosmetic(text, text),
  public.equip_cosmetic(text, text),
  public.submit_appeal(uuid, text)
to authenticated;

grant execute on function public.resolve_appeal(uuid, boolean, text), public.sweep_sessions()
  to service_role;

-- ---------------------------------------------------------------------------
-- Realtime: push wallet / session / transaction changes to the app
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.wallets, public.sessions, public.transactions;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- pg_cron sweep (available on hosted Supabase and the local CLI stack)
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('studystake-sweep', '* * * * *', 'select public.sweep_sessions()');
  end if;
end $$;
