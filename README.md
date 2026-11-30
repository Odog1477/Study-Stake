# StudyStake

Stake coins on finishing a focused study session. Finish clean with the app
open the whole time: get your stake back plus a share of what others in your
pool forfeited. Give up early: lose your stake to the pool. Leave the app or
miss a check-in: full refund, no winnings, and a strike. Three strikes pauses
staked sessions (practice mode stays open, and flags can be appealed).

Built with **Expo (React Native, Expo Router)** and **Supabase (Postgres,
Auth, Realtime)**. Coins only for now. Real money (Stripe Connect) waits on the
legal check.

## Status against the build order

| Step | State |
| --- | --- |
| 1. Auth + wallet | Done. Email/password sign-up, balance, strikes, cosmetics shop, equip, all persisted. |
| 2. Server-authoritative sessions | Done. The server owns the timer, the hidden check-in schedule and every outcome. |
| 3. Real pools + payout math | Done. Cohort matchmaking by duration + stake, settlement from real forfeits. |
| 4. Stripe | Not started (blocked on legal). |
| 5. Hardened anti-cheat | Partly. Foreground lock and server-verified check-ins are in. Motion checks and camera strict mode are not. |
| 6. Visual polish | Not started. The UI is plain on purpose. |

## Getting started

Requirements: Node 20+, and either a hosted Supabase project or Docker for the
local Supabase stack.

```bash
npm install
cp .env.example .env
```

**Option A: local Supabase (Docker)**

```bash
npx supabase start          # prints the API URL and anon key; put them in .env
npx supabase db reset       # applies migrations + supabase/seed.sql
```

The local seed adds a **1-minute** session length and a 30-second join window
so you can run the whole loop quickly. Local email confirmation is off.

**Option B: hosted Supabase**

```bash
npx supabase link --project-ref <your-ref>
npx supabase db push        # applies supabase/migrations
```

Put the project URL and anon key (Settings > API) in `.env`. The migration
enables `pg_cron` and schedules the sweeper every minute. The seed file is not
applied to hosted projects, so only 25/50/90-minute sessions are offered there.

**Run the app**

```bash
npx expo start
```

Open it in Expo Go or a development build. `expo-keep-awake` and
AsyncStorage ship in Expo Go, so no custom native code is needed yet.

## How it fits together

```
src/app/                  Expo Router screens
  sign-in.tsx             email/password auth
  (tabs)/index.tsx        balance, strikes, start a session
  (tabs)/shop.tsx         buy / equip rooms and outfits
  (tabs)/history.tsx      sessions and the coin ledger
  (tabs)/profile.tsx      strikes, flagged sessions, appeals, sign out
  session/[id].tsx        live session: timer, check-ins, foreground lock, result
src/lib/                  Supabase client, auth + account providers (Realtime), helpers
supabase/migrations/      schema, RLS and every state-changing function
supabase/tests/           SQL tests for the money and session rules
```

**Trust model.** The app can read only its own rows (row-level security) and
cannot insert or update any table. Every change goes through a Postgres
function that runs server-side:

| Function | What the server decides |
| --- | --- |
| `start_session` | Validates length, stake, room and balance. Refuses staked sessions while paused. Debits the stake. Matches you into a pool. Writes a hidden check-in schedule. |
| `get_due_checkin` | Polled every 3 s. Reveals a check-in only once it is due, never the future schedule. Flags the session if one was missed. |
| `answer_checkin` | Accepts the tap only inside its window (20 s by default). |
| `complete_session` | Succeeds only if the server's clock says the time is up and every check-in was answered. Returns the stake right away. |
| `forfeit_session` | Gives up early; the stake goes to the pool. |
| `report_left_app` | The foreground lock: the app reports being backgrounded. |
| `refresh_my_state` | Called on launch/resume. Resolves overdue sessions and settles ready pools. |
| `purchase_cosmetic`, `equip_cosmetic` | Shop. |
| `submit_appeal` | Appeal a flagged staked session. |
| `resolve_appeal` (admin only) | Approving removes one strike and lifts the pause if under the limit. |
| `sweep_sessions` (cron only) | Resolves abandoned sessions and settles pools. |

**Pools.** The first person to start a given length + stake opens a pool. Anyone
starting the same combination within the join window (2 minutes) joins it. A
pool settles once the window has closed and every member is resolved:

- forfeited = sum of stakes of members who gave up
- house cut = 5% of forfeited, rounded up (never taken from winners' own stakes)
- each winner gets `floor((forfeited - house cut) / winners)`; any remainder goes to the house
- flagged members are refunded exactly and are not part of the split

Winners get their stake back the moment they finish. Their share lands when the
pool settles, and the app updates live via Realtime.

**Foreground lock.** The session screen keeps the screen awake (an auto-lock
would count as leaving), disables swipe-back and Android back, and reports
`left_app` when the app goes to the background. The report may not get out
before the OS suspends the app, so it also leaves a marker and reports again on
return. Even if a modified app never reports, it stops answering check-ins, so
the server flags it anyway.

All tunables (house cut, join window, check-in spacing and window, grace
period, strike limit, allowed lengths and stakes, starting balance) live in the
single-row `app_config` table.

## Tests

The session and money rules are tested in SQL against a real Postgres:

```bash
# needs a Postgres you can create databases on (the local Supabase DB works too)
PGHOST=localhost PGPORT=5432 PGUSER=postgres npm run test:db
```

This covers RLS (no direct writes, hidden check-ins), validation, a five-person
pool with every outcome, the exact payout split, coin conservation, every
wallet matching its transaction ledger, strikes, the pause, practice mode,
appeals, the abandoned-session sweeper, and the shop.

`npm run typecheck` checks the app.

## Reviewing appeals

There is no admin UI yet. In the Supabase SQL editor:

```sql
select a.*, s.flag_reason, s.started_at from appeals a join sessions s on s.id = a.session_id
 where a.status = 'pending' order by a.created_at;

select resolve_appeal('<appeal id>', true, 'Looks like a genuine interruption');  -- or false to deny
```

## Open questions for Owen

These are decisions the brief didn't cover. The current behaviour is a
placeholder and easy to change:

1. **A pool where nobody finishes**: the forfeits go to the house. Alternatives: carry them to the next pool, or refund them.
2. **Timer ends but the session is never claimed** (app killed, no network at the end): after a 2-minute grace this counts as a cheat flag (refund + strike, appealable). It could be a forfeit instead.
3. **House cut**: set to 5% of the forfeited amount.
4. **Matchmaking**: pools are 2-minute rolling cohorts rather than a lobby that starts everyone at the same moment.
5. **Schema change**: `wallets.banned` from the brief is named `staked_paused`, because three strikes only pauses staked sessions, it is not a ban.

## Known gaps

- Check-ins prove the app is running and responsive, not that a person tapped. A modified client could auto-answer. That is step 5 (motion patterns, camera strict mode).
- Polling every 3 s is fine at small scale. At larger scale, push check-ins over Realtime broadcast instead.
- No password reset or social login yet.
- No admin UI for appeals.
