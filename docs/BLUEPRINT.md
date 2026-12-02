# Study Stake — Implementation Blueprint

Status: draft for approval · Version 1 · 2026-12-01
Source of truth for *current* behaviour remains the code and `supabase/migrations/`. This document defines where we are going and what "done" means at each step.

---

## 0. Where we are starting from

| System | Today | Keep / change |
|---|---|---|
| Auth (email + confirmation) | Working | Keep. Add username, password reset, account deletion. |
| Focus sessions (server-timed, check-ins, forfeit, cheat flags, appeals, pools) | Working | Keep as the authority on time and coins. The 3D world only *presents* sessions. |
| Focus Coins wallet + transactions | Working, but **no way to earn** (see §6.4) | Keep tables; add earning rules in Phase 6. |
| Cosmetics (4 rooms, 4 outfits) | Working, 2D | Migrated into the new item catalog (owners keep everything). |
| UI design system (Evergreen tokens, Fraunces/Inter, Feather icons) | Working | Keep as the foundation; extend with a "world HUD" layer (§2). |
| 2D `RoomScene` SVG | Working | Retired from main screens once the 3D home ships; kept as low-end fallback. |
| Leave-app detection | Instant flag on any backgrounding (incl. screen lock) | Fairness bug — fix with a grace period (Phase 5). |

---

## 1. Navigation and screen hierarchy

### 1.1 Principle: one world, many views
A **single persistent 3D renderer** (`WorldHost`) is mounted once, behind the navigator. Screens are either *in-world* (transparent, the world shows through and the camera moves) or *panels* (opaque RN UI sliding over a softly dimmed world). This avoids multiple GL contexts (memory + startup cost), makes transitions continuous, and guarantees the avatar in the editor is the same avatar as in the home.

### 1.2 Map

```
Launch → Splash (branded) → Sign in / Sign up / Reset password
                         ↘ First-run: Create avatar → Name your home → Tutorial quest
Main (tab bar, 5 destinations)
├── Home      in-world   room view · Decorate mode · Showcase mode · object interactions
├── Focus     panel      setup → session (in-world, desk) → result/celebration
├── World     in-world   town map (Phase 7; before then: "Coming soon" diorama with real preview)
├── Avatar    in-world   avatar studio (camera close-up in the home, editor panel)
└── Shop      panel      catalog · item detail · try-on / place-preview
Menu (avatar portrait, top-left on every tab) → bottom sheet
├── Profile · Inventory · Achievements · Statistics · Friends (Phase 7) · Settings
Modal routes: purchase confirm, reward reveal, appeal, streak update, error recovery
```

Mapping from today: Focus tab → Home + Focus; Room → Home/Decorate; Progress → Statistics (+ Achievements); Profile → Menu ▸ Profile/Settings; Shop (stack) → Shop tab.

### 1.3 Tab bar
Floating, compact pill (height 64, 16 px from edges, safe-area aware), `forest950` at 92 % with a 1 px `border` hairline and soft shadow. Icon + label; selected tab gets a gold capsule behind the icon and gold label; 180 ms spring. Hidden in Decorate, Showcase, avatar close-up and active sessions (replaced by contextual toolbars). Thumb-reachable: all primary actions live in the bottom 40 % of the screen.

### 1.4 Persistent HUD (Home, World, Avatar)
Top-left: avatar portrait chip (opens Menu). Top-right: coin pill (tap → Statistics ▸ Coins) and streak flame pill (tap → streak sheet). Both animate on change (count-up + small bounce).

---

## 2. Visual design system

### 2.1 Two layers, one family
- **Interface layer** (existing tokens): forest950 surfaces, ivory text, gold `#C99A55` for primary action and currency, sage for secondary, clay for danger, moss for success. Fraunces for titles and numbers, Inter for UI.
- **World layer**: environments carry their own richer palette — oak `#B9855A`, walnut `#6B4A33`, cream `#F3E7D3`, sky `#9DB7C9`, terracotta `#C9785B`, golden `#E7B75F`, plant greens `#6F9A5B`/`#9CBF7A`. The interface never recolours the world.
- **Bridge**: in-world panels use a warmer "parchment-on-forest" variant: `surfaceWarm #1C2B22` with a 1 px gold-tinted inner border at 18 % — so panels feel like objects in the world, still unmistakably Study Stake.

### 2.2 Additions to tokens
`elevation` (3 shadow levels), `radius.sheet 28`, `motion.spring {damping 18, stiffness 220}`, `motion.reduced` (cross-fades only), `z` layers (world 0, HUD 10, sheets 20, modals 30, toasts 40), rarity colours (common sage, uncommon sky, rare gold, special terracotta).

### 2.3 Components to add
`Sheet` (bottom sheet with snap points), `HudPill`, `TabBar`, `ItemTile` (thumbnail, name, price/owned/equipped/locked/rarity states), `SwatchRow`, `Segmented` (replaces wrapping `Choice` for ≥4 options — fixes the "Practi/ce" bug), `Toolbar` (Decorate), `Toast`, `RewardReveal`, `Skeleton` loaders, `ConfirmDialog`. Every interactive component: pressed (scale 0.97 + tint), disabled, loading, focus-visible, accessibility label.

### 2.4 Icons
One family. Recommendation: switch to **Phosphor** (duotone for navigation/HUD, regular for UI) — softer and more charming than Feather, same visual weight across 1,200+ glyphs, uses our existing `react-native-svg`. Decision D8.

### 2.5 Motion
Springs for UI, eased tweens (cubic in-out, 450–700 ms) for camera moves, 0.25 s cross-fades between animation clips. Reduced-motion setting replaces camera moves with fades and disables idle ambient motion (rain, dust motes).

---

## 3. Home — the starter room

### 3.1 Room
Isometric "cut-away" bedroom-study, 6 × 6 m (12 × 12 grid of 0.5 m tiles), two visible walls (back-left, back-right) with thick rounded wall caps like reference 1/4, raised wooden floor plinth with a visible edge. Orthographic camera at 35.26° elevation / 45° azimuth.

| Object | Placement | Interaction |
|---|---|---|
| Study desk + desk lamp + open books + mug | back-right wall | **Desk** → walk + "Study" (§7) |
| Desk chair | at desk | Sit |
| Bed with quilt and cushions | back-left wall | Rest (lie-down idle; at night, lamp dims) |
| Tall bookshelf | right wall | Opens Achievements/collectibles shelf view |
| Wardrobe | left wall | Opens Avatar studio |
| Arched window with curtains + window-sill plants | back-left wall | Look outside (camera nudge, shows time/weather); curtains open/close |
| Rug (round, terracotta/cream) | centre | Decorative |
| Floor lamp, string lights, wall sconce | — | Toggle on/off (affects night lighting) |
| Plants: monstera, trailing pothos on shelf, small succulents | various | Water (cosmetic daily ritual, +small streak flavour later) |
| Wall decor: framed prints, cork board, clock | walls | Clock shows real local time; cork board → today's goal note |
| Small details: stacked books, candle, headphones, backpack, slippers | various | Decorative |

Composition goal: the room is fully furnished at first launch (all starter items owned and placed), readable at default zoom on a 6.1" phone.

### 3.2 Lighting & atmosphere
- **Baked**: ambient occlusion and soft bounce baked per asset (furniture) and per room shell (day + night lightmaps).
- **Real-time**: one directional "sun/moon" light with shadows *only* on the avatar and the object being dragged (quality-tier dependent); contact shadows under furniture re-rendered once whenever the layout changes (not every frame).
- **Lamps**: emissive materials + soft additive glow sprites (cheap fake bloom). Night is where the room should look best (reference 1).
- **Day/night**: follows local time with four keys (morning, day, golden hour, night); cross-fade of lightmap intensity, sky colour behind window, light colour/intensity. Setting: Auto / Always day / Always night.
- **Ambient life**: dust motes in sun beam, rain on window (optional weather later), plant sway, lamp flicker on candle.

### 3.3 Camera
Default framing shows the whole room with 8 % margin. Pinch zoom 1×–2.2×, pan clamped to room bounds (only when zoomed). Double-tap resets. Smooth focus moves when interacting (desk, wardrobe). No free rotation in v1; Decorate mode offers 90° room-rotation steps (D-later).

### 3.4 Decorate mode
Entered from Home toolbar ("Decorate" brush icon). Transition: tab bar slides away, camera eases to a slightly higher overview, grid fades in on floor (and walls when a wall item is selected), avatar steps aside.

| Control | Behaviour |
|---|---|
| Tap object | Select: gold outline + lift 4 cm + footprint shown; contextual chip appears (Move · Rotate · Store · Info) |
| Drag selected | Follows finger on its surface (floor/wall/tabletop) and snaps to 0.5 m grid; footprint green/red; haptic tick per cell |
| Rotate | 90° steps, animated 150 ms; invalid → shake + red |
| Store | Returns item to inventory (count +1) |
| Inventory button | Bottom sheet of owned unplaced items by category; drag (or tap) to place at nearest valid cell |
| Undo / Redo | Unlimited within session (command stack) |
| Reset room | Confirm dialog → restores starter layout (owned items not lost) |
| Cancel | Confirm if changes exist → reverts |
| Save | Server-validated (§10.4); on reject, offending items highlighted with reason, nothing discarded |

Surfaces: floor, wall (snaps to wall grid, height steps), tabletop (items flagged `surface: tabletop` can sit on items with `providesSurface`). Floor/wallpaper are "room materials", applied by tapping a swatch, not placed.

### 3.5 Showcase mode
Eye icon on Home toolbar. Hides all UI, camera does a slow 6° arc, avatar plays a "proud" idle, optional plaque showing home name + 3 featured achievements. Tap anywhere to exit. Later: "Share" exports a still image; friends can visit (§8).

---

## 4. Avatar

### 4.1 Character design brief
Chibi-leaning but not childish: head ≈ 1/3.2 of height, large expressive eyes with highlights, soft rounded hands, modelled stylised hair clumps (reference 5), fabric-like clothing with subtle normal detail. Neutral, friendly default expression with blinking and eye micro-movement.

### 4.2 Technical structure
- One skeleton (≈ 40 bones incl. 2 eye, 1 jaw, 4 hair-physics bones). All clothing and hair are separate **skinned meshes bound to the same skeleton** → any combination animates correctly.
- Body split into segments (torso, upper arms, forearms, thighs, shins, feet) hidden when covered by clothing, preventing clipping and saving triangles.
- **Face via texture atlas**: eyes, brows, mouth are tiles of a face atlas on the head mesh; changing eyes/brows/expressions = UV offset change, no new geometry. Expressions (happy, focused, sleepy, proud) also driven by animations.
- **Colours via masks**: each item has an RGB mask (R = primary, G = secondary, B = accent) and a custom shader multiplies palette colours → unlimited colourways without extra textures.
- Budget: base body + face ≤ 6k tris; full outfit ≤ 12k tris; one 1024² atlas per item group.

### 4.3 Avatar spec (stored as JSON, versioned)
```json
{ "v": 1, "body": "body_a", "skin": "skin_04",
  "face": { "eyes": "eyes_round", "brows": "brows_soft", "eyeColor": "#5B3A23" },
  "hair": { "id": "hair_bob", "color": "#6B4A33" },
  "slots": { "top": {"id":"hoodie_basic","colors":["#6F9A5B","#F3E7D3"]},
             "bottom": {"id":"trousers_wide","colors":["#3B3F4A"]},
             "shoes": {"id":"sneakers","colors":["#F3E7D3"]},
             "head": null, "face": {"id":"glasses_round"}, "back": null } }
```

### 4.4 Animations
Shared clip library (one GLB): idle (with breathing + look-around variant), walk, sit-down, sit-idle, study (write/turn page loop), stand-up, celebrate, wave, lie-down/rest, interact (reach), proud pose. State machine (`AvatarBrain`) with 0.25 s cross-fades, walk speed matched to stride, path-following on the room grid (A*), turns eased. Random idle variants every 8–20 s.

### 4.5 Avatar studio (Avatar tab, also from Wardrobe)
Camera eases to a 3/4 close-up of the avatar standing beside the wardrobe (room still visible, softly defocused via a vignette overlay). Panel on bottom 45 % (sheet): category icons (Body · Face · Hair · Top · Bottom · Shoes · Accessories) → item grid (`ItemTile`: owned / equipped check / locked + price) → colour swatches. Drag on the character rotates it (inertia). Changes apply instantly. Locked item: preview allowed ("Try on"), Save blocked with "Get it in the Shop". Buttons: Randomise (owned only), Undo, Cancel, Save. Save validates ownership server-side.

---

## 5. Interaction map (summary)

| Element | Tap | Long-press / drag | Notes |
|---|---|---|---|
| Floor (Home) | Avatar walks there | — | Target ring ripple |
| Desk | Avatar walks to desk; "Study" chip | Decorate: move | Study → Focus setup sheet over room |
| Chair / sofa | Sit | Decorate: move | Stand up chip while sitting |
| Bed | Rest | Decorate: move | |
| Wardrobe | Avatar studio | Decorate: move | |
| Bookshelf | Trophy shelf view | Decorate: move | |
| Window | Look outside | — | |
| Lamp | Toggle light | Decorate: move | |
| Plant | Water (sparkle) | Decorate: move | |
| Clock | Time chip | — | |
| Avatar | Wave + emote wheel | — | |
| Coin pill | Statistics ▸ Coins | — | |
| Streak pill | Streak sheet (calendar dots, best) | — | |
| Portrait chip | Menu sheet | — | |
| Decorate toolbar | §3.4 | | |
| Showcase | §3.5 | | |

Every tapped object gives feedback within 100 ms: brief scale-pulse + soft highlight + optional sound tick.

---

## 6. Shop, inventory, progression

### 6.1 Shop (tab)
Header with balance. Segments: Furniture · Clothing · Accessories · Décor · Walls & Floors · Collections. Top: "Featured" carousel (one curated collection, e.g. "Glasshouse Corner"). Grid of `ItemTile` (3D-rendered thumbnail on a consistent warm backdrop, name, price, rarity dot, owned/equipped badge). Item detail sheet: large rotating 3D preview (same WorldHost, studio framing), description, category, rarity, price, buttons **Try on** (clothing → applied to your avatar in preview) / **Preview in room** (furniture → ghost-placed in your room at a free cell) / **Buy** (confirm dialog: item, price, balance after). After purchase: RewardReveal (item spins in, sparkle, "Place now" / "Wear now"). No mystery boxes, no paid randomness.

### 6.2 Inventory (menu)
Tabs: Furniture · Clothing · Accessories · Collectibles. Filters: All / In use / Not in use; search field once > 30 items. Tile shows count (×2) and "placed 1/2". Actions: Place (→ Decorate with item selected), Wear, Info. Empty states with an illustration + "Visit the Shop".

### 6.3 Achievements & collections
Achievement definitions are data (server table). Each has tiers, progress, and an optional **displayable reward** (trophy, plaque, furniture, outfit, animation). Achievements page: grid of medallions (locked silhouettes show progress ring). Unlock → RewardReveal + item granted to inventory; bookshelf/trophy wall displays them. Starter set: First Focus Session, First Five Hours, Ten-Hour Milestone, 7-Day Streak, 30-Day Streak, 100 Sessions, Early Bird (session before 08:00 local, ×5), Night Owl (after 22:00, ×5), Consistent Scholar (4 weeks with ≥ 4 study days). Evaluated **server-side** when a session completes.

### 6.4 Economy (needs approval before Phase 6)
Current reality: start balance 150; earning only via pool winnings → solo users can never gain. Proposal (provisional, all values in `app_config`):
- Completed session: 1 coin per focused minute (practice and staked alike) — studying is always rewarded.
- Staked completion: stake returned + 20 % bonus.
- Streak bonus: +10 % per streak day, capped at +50 %.
- Achievement rewards: fixed coin + item.
- Daily earning cap (e.g. 300) and minimum session length (25 min) for rewards → anti-farming.
- Prices calibrated so a typical item = 2–6 sessions; a full room set ≈ 4–6 weeks of regular study. Economy model spreadsheet delivered with Phase 6.

### 6.5 Statistics (menu)
Totals, sessions, streak + best, completion rate, day/week/month charts, subject breakdown (needs session tags, §7.1), personal records (longest session, best week). Reuses existing `stats.ts` logic, extended server-side later.

---

## 7. Focus inside the world

### 7.1 Setup (Focus tab or desk)
Sheet over the room: duration (segmented 25/50/90 + custom later; dev 1 min), subject tag (chips: Study, Reading, Writing, Coding, custom; stored on the session — small migration), stake (Practice / 10 / 25 / 50 with balance), mode (Standard / Commitment — Phase 5 after device validation), **reward preview** ("Finish to earn 25 · stake back +2 bonus"), "What's at stake" rules, Begin.

### 7.2 Session flow
1. Begin → server `start_session` (unchanged authority).
2. Camera eases to desk framing; avatar walks to desk, sits, study loop begins (desk lamp turns on at night).
3. HUD: large serif timer, thin progress arc, subject chip, stake chip, "End early" (danger, confirm). Tab bar hidden. Optional ambience toggle (rain / fireplace / café, Phase 8).
4. Check-ins appear as a full-screen modal exactly as today.
5. Rendering drops to 15–20 fps during sessions (avatar loop only) and stops entirely when backgrounded; timer always derives from server time.
6. Completion: server `complete_session` → avatar stands, celebrate animation, coins fly from desk to coin pill, summary sheet (time, coins earned, streak +1, achievement unlocks, pool result). "Back home" returns camera.
7. **Pause/resume**: the directive asks for it, but pausing breaks staking integrity. Proposal: Practice sessions can pause (max 2 × 5 min); staked sessions cannot. Needs backend change — decision D6.

### 7.3 Fairness fix
Grace period: leaving the app for ≤ 30 s (lock screen, notification, quick switch) is tolerated; longer → flagged as today (refund + strike). Implemented server-side (`report_left_app` records `left_at`, `report_returned` clears, sweep flags after grace). Validated on real devices before any irreversible change.

---

## 8. World and social (architecture now, build in Phase 7)

- **Location registry**: each location = `{ id, sceneManifest, spawnPoints, unlockRule, capacity, ambience }`. Locations are just scenes loaded into the same WorldHost.
- Planned: Town Square (hub), Library (group study), Café, Marketplace (shop presented in-world), seasonal/special areas.
- **World tab before Phase 7**: a real, small isometric diorama of the town (one asset) with locations shown as labelled, locked signposts — no fake buttons.
- **Social**: usernames (unique, moderated), friends (request/accept), home visits via read-only `get_public_home(username)` honouring privacy (`private` / `friends` / `public`), reactions (fixed set: like, cozy, inspiring — no free text initially), group study = shared pool sessions with presence via Supabase Realtime. Never exposed: email, coins, strikes, notes.
- Not before single-player is excellent: real-time avatar movement multiplayer.

---

## 9. 3D asset plan

### 9.1 Art pipeline
Blender 4.x → modelling in a shared style guide (bevel width, colour palette texture, roughness ranges) → bake AO/lighting to vertex colours or 512–1024 px atlases → export `.glb` with a script (`tools/blender/export.py`) that enforces naming, scale (1 unit = 1 m), pivot at footprint centre on floor, triangle/texture budgets, and writes metadata → `tools/assets/validate.mjs` checks every GLB in CI → thumbnails rendered by script with consistent lighting.

### 9.2 Sources (honest assessment)
The reference images are high-end stylised renders. Reaching that bar needs real art direction and skilled modelling. Options:
1. **CC0 packs, curated + unified** (KayKit furniture/characters by Kay Lousberg, Quaternius interior and modular characters, Poly Haven textures/HDRIs): free, commercial-safe, consistent within each pack. I re-material them with our shared palette and bake them through our pipeline. Good enough for a convincing prototype; not unique.
2. **Procedural/scripted models** (Blender Python by me): good for architecture (walls, floors, windows, shelves, rugs, simple furniture with rounded bevels). Weak for organic forms (characters, plants, fabric).
3. **Commissioned art** for the hero pieces: the avatar base + face + 4 hairstyles + starter outfits, and a starter-room furniture set. This is what makes the game unique and lovable. Strongly recommended before public launch (decision D1).

Plan: Phase 0–5 use (1) + (2) under one material system; the avatar is the first commission candidate. Every third-party file is recorded in `assets/LICENSES.md` (source URL, author, licence, date).

### 9.3 Storage and loading
- Starter assets bundled in the app (`assets/world/…`), loaded through the asset **manifest** (id → file, category, footprint, surface, pivot, scale, interactions, tris, thumbnail).
- Future content: Supabase Storage bucket `world-assets`, versioned manifest, downloaded on demand and cached with `expo-file-system`; integrity via content hash.
- No Draco/KTX2 on device (need WebAssembly, unavailable on Hermes); use mesh quantization (no decoder) + small PNG/JPG atlases.

### 9.4 Performance budget (per scene)
≤ 100 draw calls, ≤ 80k triangles (room + avatar), ≤ 48 MB GPU textures, 1 shadow-casting light (high tier only). Quality tiers (auto-detected after a 3 s benchmark, user-overridable): Low (no real-time shadows, DPR 1, 30 fps cap), Medium (avatar shadow, DPR 1.5), High (DPR 2, 60 fps). On-demand rendering when idle.

---

## 10. Technical architecture

### 10.1 Stack
- `three` + `@react-three/fiber` 9 (native entry for iOS/Android via `expo-gl`, web entry for the web preview). Verified peer ranges: React 19.3, RN 0.88, Expo 58; `expo-gl` included in Expo Go.
- Fallback if Phase 0 performance fails: `react-native-filament` (native renderer, requires development build).
- No heavy helper libraries until needed; each addition checked for native compatibility.

### 10.2 Folder structure
```
src/world/
  core/      pure TypeScript, shared rules — grid, placement validation, layout schema,
             avatar spec schema, pathfinding, quality tiers (no three.js, unit-tested)
  assets/    manifest.ts, loader.ts (cache, preload, dispose), materials.ts (shared material system)
  render/    WorldHost (single canvas), IsoCamera, Lighting/DayNight, Room, FurnitureItem,
             Avatar (+ AvatarBrain state machine), PlacementGhost, Effects (glow, dust), PerfMonitor
  scenes/    HomeScene, AvatarStudioScene, TownScene — compose render pieces from data
  state/     worldStore (selection, edit stack, camera target, quality)
  data/      api.ts (typed calls to Supabase RPCs), hooks (useHome, useAvatar, useInventory)
  ui/        DecorateToolbar, InventorySheet, AvatarEditor, InteractionChip, HUD
assets/world/  models/, textures/, animations/, thumbnails/, LICENSES.md
art/           Blender sources (Git LFS)
tools/         blender/ export + bake scripts, assets/ validator
```
Rules: `render/` never imports Supabase; `core/` never imports React or three; screens in `src/app/` only compose scenes + UI.

### 10.3 Database changes (Phase 4, migrations shown for approval before hosted apply)
```
item_catalog (id text pk, category text, name, description, price int, rarity text,
              asset_id text, footprint jsonb, surface text, stackable bool, active bool,
              unlock_rule jsonb)          -- replaces cosmetics_catalog; old rows migrated
inventory    (user_id, item_id, quantity int, acquired_at)  pk(user_id,item_id)
homes        (id uuid, user_id, slot int, name, theme jsonb, layout jsonb, layout_version int,
              visibility text default 'private', updated_at)
avatars      (user_id pk, spec jsonb, spec_version int, updated_at)
achievements (id, name, description, tiers jsonb, reward jsonb)
user_achievements (user_id, achievement_id, tier, unlocked_at)
profiles     (user_id pk, username citext unique, display_name, created_at)
sessions     + tag text   (subject)
```
RPCs (SECURITY DEFINER, same lock-down pattern as today): `get_world_state`, `save_layout`, `save_avatar`, `buy_item`, `grant_starter_pack` (on signup), `claim_achievement` (internal), later `get_public_home`.

### 10.4 Server validation of `save_layout`
Rejects if: unknown item id; placed count > owned quantity; coordinates outside room grid or not on grid; rotation ∉ {0,90,180,270}; footprints overlap on the same surface layer; wall items not on a wall; tabletop items not on a surface provider; > 150 items; payload > 64 KB; stale `layout_version` (optimistic concurrency → client refetches, never silently loses edits). Validation logic mirrors `src/world/core/placement.ts`; both are tested with the same fixture set.

### 10.5 Data flow
App start → `get_world_state` (wallet, inventory, home, avatar, active session) → `WorldHost` renders from plain data → user edits produce commands on a local stack → Save sends the layout → server returns accepted layout + new version. Realtime subscriptions keep wallet and session in sync (existing).

---

## 11. Phases and acceptance criteria

| Phase | Deliverable | Accepted when |
|---|---|---|
| **0 Proof of concept** | R3F + expo-gl wired; dev-only test screen: isometric room (procedural), test GLB loaded via the manifest path, animated object, tap-raycast, pinch zoom/pan, live FPS/draw-call/triangle HUD, quality tier switch, render pause on background | Runs in Expo Go on your iPhone; FPS measured and reported for Low/Medium/High; typecheck/lint/doctor pass; existing app unaffected |
| **1 Beautiful first home** | Full starter room (§3.1) with final-direction assets, baked lighting, day/night, camera, ambient life, object highlight + interaction chips (non-avatar ones functional: lamp toggle, window, clock) | Looks like a finished game scene in Expo Go at target FPS on your phone; you sign off on the look |
| **2 Avatar** | Rigged avatar, face atlas, 2 bodies × 4 skins × 4 hairs × 3 items/slot, colour masks, all §4.4 animations, tap-to-walk with pathfinding, sit/study/rest | Smooth blends, no clipping across all combinations, on-device FPS within budget |
| **3 Decorate** | §3.4 complete incl. undo/redo, surfaces, inventory sheet (local data) | Every control works; collisions correct; 0 invalid layouts possible from UI |
| **4 Persistence** | §10.3/10.4 migrations + RPCs + pgTAP/plain tests; starter pack grant; old cosmetics migrated; world state loads at launch | Layout/avatar survive reinstall and second device; server rejects all invalid fixtures |
| **5 Focus integration** | §7 flow in-world, subject tags, grace period, celebration, background suspension | Full 25-min staked session on device; timing exact; no rendering while backgrounded |
| **6 Economy & progression** | Earning rules, Shop tab, Inventory, Achievements, RewardReveal | Economy model approved; server-side awarding tested; no exploit in tests |
| **7 World & social** | Town hub, usernames, friends, home visits, privacy | Privacy tests pass; no private data reachable |
| **8 Polish** | Audio, accessibility, reduced motion, low-end Android pass, error states audit | Checklist in §13 passes on 2 devices |

Each phase: inspect → plan → implement → test (typecheck, lint, DB tests, e2e, device) → fix → report → commit.

---

## 12. Decisions needed from you

| # | Decision | My recommendation |
|---|---|---|
| D1 | Art budget: commission the avatar (and later the starter furniture set) before launch? | Yes — avatar first. Prototype uses curated CC0 + scripted models. |
| D2 | Allow me to install Blender locally and download CC0 packs (KayKit, Quaternius, Poly Haven)? Each download will be listed with source and licence. | Yes |
| D3 | Navigation change to Home · Focus · World · Avatar · Shop (+ menu) | Yes |
| D4 | Economy numbers (§6.4) | Approve as provisional; tune with real data |
| D5 | Usernames required at signup (needed for social) | Yes, from Phase 4 |
| D6 | Pause allowed only for practice sessions | Yes |
| D7 | Engine fallback to `react-native-filament` (requires development builds) if Phase 0 fails | Accept |
| D8 | Icon family: Phosphor (duotone) instead of Feather | Yes |
| D9 | Test devices: which iPhone model do you have? Any Android device available? | — |
| D10 | Audio: CC0 sound libraries now, commissioned music later | Yes |

---

## 13. Definition of done (every screen)
Professional look in the art direction · all interactions functional (no decorative fake buttons) · loading, empty, error states designed · reduced-motion and screen-reader labels · tested in Expo Go on a physical phone · measured performance · no regression in auth/sessions/coins (automated tests green) · documented in the milestone report.
