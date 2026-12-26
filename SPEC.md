# Sigilfall: Build Spec for DeepSeek

All design, architecture, and asset decisions below are current and final. Updated December 26, 2026.

## How to use this
Send DeepSeek the **Remaining Milestone Prompts** at the end **one at a time**. Play-test after each milestone and do not move on until its check passes. Commit to git after every pass.

---

## The Game
A third-person 3D gothic-arcane arena game in the browser. You play a lone sigil-casting wizard in a ruined floating temple at night, fighting pale-masked horror monsters (**Harvestmen**). Survive **5 waves**, then defeat the **Hollow Warden** boss. Target run length: ~8–10 minutes.

## Target Hardware & Performance Budget
- **Primary GPU:** Laptop **GTX 1650 (4 GB VRAM)** — target **60 fps** with up to 25 enemies, spells, and bloom active.
- Keep **Low / High** graphics toggle working (`src/core/graphicsSettings.ts`).
- Reuse shared GPU geometries & 1024×1024 textures across all enemy clones (`SkeletonUtils.clone` in `src/enemies/glbDummy.ts`). Pool projectiles, enemy shots, particles, and point lights (max 8 active spell point lights).
- Do not add 4K textures, heavy SSAO/SSR, or raytracing.

---

## What Is Already Built (DO NOT rebuild or break these)

### Core & Environment
- `src/config.ts` — All balance, camera, world, magic, and graphics constants.
- `src/core/loop.ts`, `src/core/input.ts` (`unadjustedMovement` pointer lock + spike filter), `src/core/camera.ts` (smoothed look & follow damping), `src/core/movement.ts` (WASD, acceleration/deceleration, Space dash, arena clamping).
- `src/core/arena.ts` — Gothic Arcane Ruined Sanctuary using **1K CC0 Poly Haven PBR stone textures** (`public/textures/floor/stone_diff.jpg`, `stone_nor.jpg`, `stone_rough.jpg`): normal-mapped cobblestone floor, 32 carved curb blocks, 12-sided fluted pillars, 3 gothic stone arches, underside island keels, contact AO decals, 6 flickering iron braziers with GLSL flame shaders & warm rim lights, and drifting rim mist.
- `src/core/arenaRunes.ts` — Single flush etched arcane floor-sigil GLSL shader.
- `src/core/lighting.ts` — Procedural `PMREM` night-sky IBL (`scene.environment`) + moonlight + warm rim light.
- `src/core/sky.ts` — GLSL nebula night sky dome, cratered moon with halo glow, 1,100 twinkling stars, floating monolith shards.
- `src/core/postFx.ts` — HDR `HalfFloatType` `postprocessing` stack with ACES tone mapping, tightened bloom, vignette, impact chromatic aberration, shockwave distortion, and merged `SMAA`.
- `src/model/modelPage.ts` (`?model` viewer) and `src/fx/lab/lab.ts` (`?lab` slow-mo VFX lab).

### 3D Characters & Animations (ALREADY IN `public/models/`)
- **Player wizard:** `public/models/mage.glb` (1.40 MB, 36.6k tris, rebuilt via `tools/build_mage.py`).
  - Loaded via `src/player/glbPlayer.ts` (`src/player/view.ts` keeps procedural fallback strictly for synchronous Vitest unit tests).
  - **Clips:** `Idle`, `Run`, `Dash`, `Hit`, `Cast_Starfall`, `Cast_Singularity`, `Cast_Stormstep`, `Cast_TitanHand`, `Cast_TimeFracture`, `Cast_Skybreak`.
  - Features spell-tinted palm glow ring/light on `Hand.R` and pose-frozen `SkinnedMesh` dash afterimages (`src/player/afterimage.ts`).
- **Enemy / dummy model:** `public/models/harvestman.glb` (4.59 MB, 24.5k tris, 1024×1024 embedded PBR maps, built via `tools/build_harvestman.py`).
  - Loaded once & cloned per instance via `src/enemies/glbDummy.ts` (`SkeletonUtils.clone`, shared geometry/textures, independent `AnimationMixer` & hit-flash material).
  - **Clips:** `Idle`, `Walk`, `Hit`, `Lift`, `Death`.
  - Currently drives the 4 training dummies in `src/enemies/dummyView.ts` / `src/enemies/dummyField.ts`.

### Magic System & VFX (Revision 2 — COMPLETE)
- **Free attack (`LMB`):** `Arc` — curved blade of light, 10 damage.
- **Sigil casting (hold `RMB`):** Slows time to `25%`, draws glowing stroke (`src/ui/strokeCanvas.ts`), matches with `$1 Unistroke Recognizer` (`src/magic/recognizer.ts`, 30° rotation limit, score threshold `0.75`). Keys **`1`–`6`** also cast directly for testing.
- **Six Spells** (`src/magic/spells.ts`, `src/magic/spellSystem.ts`, `src/fx/lab/*`):
  | Key | Sigil | Spell | Effect | Cooldown |
  |---|---|---|---|---|
  | 1 | Triangle | **Starfall** | Huge burning rock drops and leaves lava crater (80 dmg) | 10 s |
  | 2 | Circle | **Singularity** | Black hole pulls enemies, shots & rubble, then bursts (55 dmg) | 12 s |
  | 3 | Zigzag | **Stormstep** | Lightning strike through up to 5 enemies (35 dmg each) | 8 s |
  | 4 | Square | **Titan Hand** | Giant stone hand bursts from floor, grabs biggest enemy & slams (70/45 dmg) | 10 s |
  | 5 | V shape | **Time Fracture** | Glass dome freezes inside; stored damage hits doubled on shatter | 16 s |
  | 6 | Spiral | **Skybreak** | Cyclone lifts enemies high, then slams them down (45 dmg) | 9 s |
- **Four Combos** (`src/magic/combos.ts`, `src/magic/castEvents.ts`, `src/fx/supernova.ts`, `src/fx/chainBolts.ts`):
  - **Starfall + Singularity → Supernova** (arena-wide burst, 120 dmg).
  - **Stormstep through lifted enemies → Chain Tempest** (chains to all lifted enemies, uncapped).
  - **Titan Hand into Singularity → Singular Slam** (doubles Singularity burst).
  - **Starfall on Time Fracture → Stasis Star** (hangs until shatter, then triple force).

### UI & Testing
- `index.html`, `src/style.css` — Gothic Arcane Sanctuary title/menu overlay (animated SVG crest, `Cinzel` title, chamfered CTA, 6 sigil cards, sensitivity slider, Low/High graphics toggle, `?lab` & `?model` links), in-game HUD, spell cooldown bar, dash meter, combo banner, perf overlay.
- **Unit tests:** 8 Vitest test files, 49 passing tests (`tests/*.test.ts`).

---

## Tech & Coding Rules (Follow strictly)
1. **No physics engine, no UI framework.** Use simple circle/distance collision on the flat `y = 0` arena (`playRadius = 19`). Plain HTML/CSS HUD.
2. **All balance numbers live in `src/config.ts`.**
3. **Keep files under ~250 lines.** Split logic cleanly into focused modules (`src/core`, `src/magic`, `src/enemies`, `src/fx`, `src/ui`, `src/audio`).
4. **Pure simulation logic** (enemy AI, wave spawning, damage rules, boss shield state) must have **Vitest unit tests**.
5. **Do not overwrite or delete** `public/models/*.glb`, `public/textures/floor/*`, or `tools/build_*.py`.
6. **Build only the current milestone** requested by the user.
7. Before finishing any task, run:
   - `npm run typecheck`
   - `npm test`
   - `npm run build`
   and fix all errors. End every reply with **what to test by hand**.

---

## Remaining Work: Enemy Design & Waves
Replace/graduate the 4 training dummies into real combat waves using `harvestman.glb` (distinguished clearly by **scale, material tint, ground aura ring, and eye/emissive glow** so VRAM stays tiny on GTX 1650):

| Enemy | HP | Speed | Scale | Visual Tell | Behavior |
|---|---|---|---|---|---|
| **Husk** | 40 | Fast | `0.85×` | Pale/bone default, faint grey aura | Runs directly at player, telegraphed melee swipe (10 dmg) |
| **Spitter** | 30 | Medium | `0.95×` | Sickly green/cyan tint + glow | Keeps ~10 m range, fires slow glowing orbs (12 dmg, absorbed/pulled by Singularity) |
| **Brute** | 150 | Slow | `1.38×` | Heavy crimson/amber tint + dark aura | Slow chase, heavy slam (25 dmg). **Takes 50% damage unless lifted, grabbed, or time-frozen.** |
| **Hollow Warden (Boss)** | 800 | Slow-Med | `1.95×` | Towering royal violet/gold shield dome | **Shield takes 0 damage until hit by any combo**, which shatters it for **6 s**. Slams (telegraphed ring) and summons Husks. |

- **Player Health:** `100` max HP. Clearing each wave restores **`+30` HP**. Brief invulnerability frames after taking damage and during Space dash.
- **Waves:**
  1. `5 Husks`
  2. `6 Husks, 2 Spitters`
  3. `4 Husks, 1 Brute`
  4. `8 Husks, 4 Spitters`
  5. `6 Husks, 3 Spitters, 2 Brutes`
  6. **Boss:** `Hollow Warden` (summons 2–3 Husks periodically)

---

## Remaining Milestone Prompts (Send ONE at a time)

### Milestone 1 — Combat Enemies, Waves 1–5, Player Health, Death & Restart
> Read `SPEC.md`. Build **Remaining Milestone 1**: create pure enemy/wave/combat logic in `src/enemies/` with Vitest tests (Husk, Spitter with slow projectiles, Brute with 50% damage reduction unless lifted/grabbed/time-frozen). Reuse `public/models/harvestman.glb` via `src/enemies/glbDummy.ts` (scaled and tinted per archetype, driving `Idle`, `Walk`, `Hit`, `Lift`, `Death`). Add player health (`100` max, `+30` per cleared wave, hit invulnerability, `playerView.playHit()`), waves 1–5 with enemy-counter / wave banners, death overlay, and instant restart. Keep training dummies available only if `?lab` needs them (or remove them from the main arena once waves spawn). Verify `typecheck`, `test`, and `build`. **Check:** you can take damage, lose and restart, and clear all 5 waves using Arc, spells, and combos.

### Milestone 2 — Hollow Warden Boss & Victory Screen
> Read `SPEC.md`. Build **Remaining Milestone 2**: add the **Hollow Warden** boss after wave 5 (`800` HP, `1.95×` scale Harvestman with a custom GLSL hexagonal/fresnel shield dome). While shielded, it takes no HP damage and displays a visual deflect flash; **hitting it with any of the 4 combos shatters the shield for 6 s** (massive shatter VFX, chime, camera shake), opening a damage window. Give it a telegraphed ground slam attack and periodic Husk summons, plus a top-center boss HP/shield bar and a gothic **Victory** screen (run time, combos triggered, Play Again button). Add Vitest tests for boss shield/combo rules. Verify `typecheck`, `test`, and `build`. **Check:** the boss only takes damage during the 6 s shield break after a combo, and you can win the run.

### Milestone 3 — Synthesized Web Audio (`src/audio/`)
> Read `SPEC.md`. Build **Remaining Milestone 3**: add procedural **Web Audio API** sound synthesis in `src/audio/` (zero downloaded audio files), unlocked cleanly on first pointer click with a Mute toggle in the menu/HUD. Synthesize: Arc blade whoosh, sigil drawing shimmer + fizzle sound, all 6 spells (wind-up + impact), combo stingers, enemy hit/death crunches, player hurt, dash whoosh, boss shield shatter, wave-clear horn, and subtle dark night-wind ambience. Keep audio throttled/pooled so 20+ enemies never clip or distort. Verify `typecheck`, `test`, and `build`. **Check:** every action has distinct, punchy audio and Mute works cleanly.

### Milestone 4 — Pause Menu, Spellbook (`Tab`), Tutorial Hints & GTX 1650 Profiling
> Read `SPEC.md`. Build **Remaining Milestone 4**: polish the full player experience.
> 1. Add a proper **Esc pause menu** (Resume, Restart, Sensitivity, Low/High graphics, Mute, `?lab`/`?model` links).
> 2. Add a gothic **`Tab` Spellbook overlay** listing all 6 sigil drawings (SVG), their spells/cooldowns, and all 4 combos (tracking discovered combos during the run).
> 3. Add minimal, non-intrusive **first-wave contextual hints** (e.g. `LMB Arc` → `Hold RMB to draw a sigil` → `Combine spells to break shields`) that disappear once done.
> 4. Profile frame times for **GTX 1650 (60 fps)**: verify projectile/particle pooling, dispose removed meshes/materials, cap shadow/light count, and fix any frame drops or leaks on restart.
> Verify `typecheck`, `test`, and `build`. **Check:** a new player can finish a run from the menu without needing instructions.

---

## When Something Breaks
Paste this format so the model finds the root cause before editing:
`Bug: [what I did]. Expected: [x]. Got: [y].`
Include any console errors, and attach a screenshot for visual issues.
