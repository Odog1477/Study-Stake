@AGENTS.md

# Study Stake: project knowledge

Read this first. It records what the product is, where it is going, what has
been decided and what has not. Keep it current: when a decision is made or a
phase finishes, update it in the same change.

Last audited: 2026-12-02, at commit `c143bee`.

Where facts live: current behaviour is the code and `supabase/migrations/`.
The proposed direction is `docs/BLUEPRINT.md`. The original prototype is
`docs/prototype/`. If they disagree, the code describes today.

## Product and vision

Today: a focus app. You stake Focus Coins on finishing a study session. Finish
and the stake returns plus a share of what others in your pool forfeited.

Long-term (owner's words, condensed): a beautiful, immersive, premium cozy
life-simulation where real-life studying and productivity contribute to a
virtual life. Priorities: outstanding visual quality, performance on real
phones, maintainable code, and preserving what already works.

## Rules from the owner

- Do not make major changes, remove features, modify the database, or change
  the economy without discussing it first.
- Preserve existing functionality, user data and working systems.
- Do not add a dependency just to use a tool. Check it against the installed
  Expo SDK first.
- The redesign has not been started or approved. Plan it with the owner first.

## Engineering rules

- The server is authoritative for time, outcomes and coins. The app and the 3D
  world only present them. Clients never write tables; they call RPCs.
- New database objects start locked (`20261202000000_lock_default_privileges`).
  Each migration must grant exactly what clients need, and
  `supabase/tests/database/permissions.test.sql` must list new client RPCs.
- Never edit an applied migration. Add a new one.
- `supabase/dev/*.sql` is development-only and never becomes a migration.
- Only the project URL and publishable/anon key may be in `EXPO_PUBLIC_*`.
- World code: `core/` imports no React or three.js, `render/` never imports
  Supabase, screens compose scenes. Refer to models by manifest id.
- Record every third-party world asset in `assets/world/LICENSES.md`.
- Screens use `src/theme/tokens.ts` and `src/components/ui.tsx`.

## Architecture

Expo SDK 58, React Native 0.88.1, React 19.3, Expo Router (`src/app/`),
TypeScript strict, Supabase JS 2. No `ios/` or `android/` (generated), no
`eas.json`. State is React context plus direct Supabase calls.

- `src/lib/auth.tsx`, `account.tsx`: session, then wallet, cosmetics, config
  and active session. Wallet and session updates arrive over Realtime.
- `src/app/(tabs)/`: Focus, Room, Progress, Profile. Pushed screens: `setup`,
  `session/[id]`, `shop`. Dev builds also have `world-lab`.
- `src/components/RoomScene.tsx`: the 2D SVG room used by the real app.
- `src/world/`: the 3D proof of concept, reachable only from World lab.
- `supabase/migrations/`: schema, row-level security, all game rules.
  `pg_cron` runs `sweep_sessions` every minute.

Session rules: one active session per user. Hidden random check-ins, polled
every 3 s with a 20 s window. Ending early forfeits the stake. Leaving the app
or missing a check-in refunds it and adds a strike; three strikes pause staked
sessions. Practice has no stake, winnings or strikes. The house cut (5%) comes
from forfeits only. Tunables are in the single-row `app_config` table.

## 3D implementation (Phase 0)

three.js + React Three Fiber 9 on `expo-gl`; the web preview uses the DOM canvas.

- Import Fiber only through `src/world/render/fiber` (native/web split).
- `metro.config.js` forces `three` to its ES module build. Keep it: the
  CommonJS entry calls `process.emitWarning` and crashes on iOS/Android.
- `renderScale` renders a smaller GL view scaled up, because `expo-gl` uses
  the device pixel ratio.
- `CameraRig` is mutated directly so gestures do not re-render the scene.
- The room is built in code; `test_plant.glb` is the only model. The walker is
  a placeholder with no pathfinding or collision.
- `QUALITY.maxFps` is defined but nothing enforces it.

Measured on the owner's iPhone (screenshot, 2026-12-02; model not recorded),
Medium, night, continuous: 60 fps, worst frame 21-22 ms, 252 draw calls,
109.1k triangles, 786x1704 px, 588 ms load. The blueprint budget is 100 draw
calls and 80k triangles, so it is over budget. Low, High, sustained heat or
battery, and Android have no recorded measurement.

## History

1. 2026-11-30: Expo + Supabase app with server-run sessions and pools.
2. 2026-12-01: prototype ported on-device, then the backend was reconnected.
   Permissions locked down, local/hosted switching and smoke test added.
3. 2026-12-01: Evergreen Library redesign with four tabs.
4. 2026-12-01: blueprint and Phase 0 World lab, then the `three` crash fix.

## Decisions

Settled in code: coins only (real money waits on legal review), server
authority, pools as rolling cohorts, Evergreen tokens with Fraunces and Inter.

Not recorded as approved: everything in `docs/BLUEPRINT.md` section 12
(D1-D10) and the economy in 6.4. Treat them as proposals. README "Open
questions" are also still open.

## Visual references

The owner keeps a local `images/` folder: Study Stake screenshots, screenshots
of Focustown (another company's app), and isometric room, avatar and village
art. Use it for mood and interaction ideas only. Do not copy or ship another
product's art, branding or characters. It is untracked and includes a personal
email address, so do not commit it without asking.

## Known issues

- On 2026-12-02 the project was inside OneDrive. OneDrive puts reparse tags on
  files in `node_modules`, Node lists them as symlinks, and Metro fails with
  `EINVAL: invalid argument, readlink`. The same lockfile builds outside
  OneDrive. Keep the working copy outside any OneDrive folder.
- Solo users cannot gain coins: winnings only come from other users' forfeits.
- Any backgrounding, including locking the phone, flags the session at once.
- `npx expo lint` reports 18 errors and 1 warning (React hooks rules and a
  display name) in `setup`, `RoomScene`, `ui`, `account` and the tabs layout.
- `account.tsx` ignores query errors, so a failed refresh can blank the wallet
  display until the next refresh.
- "Practice" and "90 min" wrap badly in the setup choices.
- The README is out of date on routes, test paths and visual polish.
- No password reset, account deletion or admin UI for appeals.
- The hosted project had 1-minute sessions enabled on 2026-12-02. Run
  `supabase/dev/disable_one_minute_sessions.sql` before launch, with approval.

## Checks

```bash
npx tsc --noEmit
npx expo lint
npx expo-doctor
npm run test:permissions   # local Supabase
npm run test:db            # needs a Postgres
npm run test:e2e           # creates an account; refuses hosted by default
```

`npm run env:local` / `env:hosted` overwrite `.env`. Check which one is active
before testing.
