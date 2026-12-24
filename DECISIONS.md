# Decisions

Milestone 1 (project setup, arena, sky, third-person camera, movement, dash).

## Folder name
The spec names the game Sigilfall, so the project folder is `Sigilfall`. The old `Game 1`
folder was emptied into `Sigilfall`; Windows refused to delete the empty old folder because
the running editor process still holds it as its working directory. It can be deleted after
the editor is restarted from `Sigilfall`.

## Missing or open details (simplest option chosen)
- Arena: circular platform, play radius 19 m, floor radius 20.4 m. The player's centre is
  clamped to the play radius and outward velocity is projected onto the tangent, so you
  slide along the invisible boundary. Ruined pillars and rubble sit outside the play radius.
- Third-person camera: orbit rig around the player, distance 7.5 m, look height 1.45 m,
  pitch clamped to -0.22..1.05 rad, exponential follow damping and a small FOV kick on dash.
- Movement: camera-relative WASD, acceleration 52 m/s^2, deceleration 38 m/s^2, max speed
  6.8 m/s, 14 rad/s turning toward the move direction. Dash is 22 m/s for 0.14 s, cooldown
  1.5 s, in the move direction or facing direction when idle. `dashInvulnDuration` is in
  `src/config.ts` ready for later milestones; invulnerability itself is not wired yet.
- Pointer lock: clicking the canvas enters the game; Esc releases it and pauses control.
  Movement and dash input are ignored while pointer lock is off.
- Arena/sky/camera/player live in `src/core` for milestone 1 since `src/fx`, `src/ui` and
  the other folders are reserved for their later features. HUD lives in `src/ui`.
- HUD: minimal overlay with title/controls and a dash cooldown bar. Full HUD comes later.
- Sky/look: vertex-coloured gradient sky dome, deterministic star field, low-poly moon with
  additive halo, floating rock silhouettes, dark stone arena, cool moonlight plus hemisphere
  fill. Environment colours are kept dim so later spell colours dominate.
- Renderer: WebGL antialias, pixel ratio capped at 2, ACES Filmic tone mapping, PCF soft
  shadows at 1024.
- Sound, bloom, particles, enemies, magic and menus are intentionally not built yet.

Milestone 2 (sigil drawing, recognizer, slow time, element arming).

## Recognizer
- `src/magic/recognizer.ts` implements the $1 Unistroke Recognizer steps: arc-length
  resampling to 64 points, centroid translation, scale normalization, closed-form optimal
  rotation, and distance-to-template scoring. The scale reference is RMS distance from the
  centroid (rotation-invariant), with the standard half-diagonal score normalization
  (`score = 1 - meanDistance / sqrt(2)`).
- Rotation correction is searched over the full angle and then only accepted when the
  symmetry-reduced rotation is within 30 degrees (`CONFIG.magic.rotationRangeDeg`).
  Symmetry degrees are declared per sigil (Triangle 120, Circle unlimited, Zigzag none,
  Square 90) so squares, triangles and circles are not rejected for symmetry-equivalent
  start corners/rotations. A rotation outside the limit fizzes out rather than falling back
  to a coincidentally similar template.
- To tolerate natural hand drawing, closed templates compare all cyclic point shifts, and
  every template also compares the reversed stroke. Template shapes: Triangle (Fire),
  Circle (Frost), Zigzag (Storm), Square (Stone), using screen-space coordinates (y down).
- Score under 0.75 (`CONFIG.magic.fizzleScore`) returns no element; empty, dots and
  straight lines also fizzle.

## Drawing, slow time and arming
- Right mouse held while pointer-locked starts a stroke. Mouse deltas are routed away from
  camera look into `StrokeBuilder`, which accumulates `movementX/movementY` from a virtual
  cursor starting at screen centre and drops samples closer than 2 px.
- The stroke is rendered on a full-screen 2D canvas layered over the scene, glowing with
  additive blending and lighter core. While drawing, a live preview tints the stroke with
  the currently recognized element. Releasing shows "FIRE ARMED" etc. or "FIZZLE".
- Slow time is an immediate 0.25x multiplier on world dt while RMB is held (player motion,
  dash cooldown and animations); camera look, stroke capture and UI stay real time. A blue
  vignette and "Time slowed · 25%" indicator show the state.
- Releasing a stroke arms its element only if recognition succeeds; a fizzle keeps the
  previously armed element (mana is not implemented until milestone 3, so a fizzle costs
  nothing by construction). Z/X/C/V arm Fire/Frost/Storm/Stone directly whenever locked.
- HUD now shows an armed element card; intro overlay lists sigil shapes and arm keys.
  Forms, casting, mana, spell visuals, enemies, sound and the spellbook are still not built.

## Milestone 2 follow-up (playtest feedback)
- Mouse look now stays active during slow time and sigil drawing; each mouse delta feeds
  both the camera and the stroke, so you can turn while drawing.
- Slow time eases to 25% (exponential damp, enter rate 12, exit rate 16) instead of snapping.
  The vignette/indicator stay visible until the scale has almost recovered.
- Stroke rendering is smoothed with quadratic midpoint curves and a pulsing glowing tip.
  Arming an element triggers an overlay animation (canonical sigil glyph, expanding ring,
  glow flash) plus an armed-card pulse; direct keys Z/X/C/V use the same animation.
- Mouse sensitivity slider added to the intro/pause overlay (0.25x..2.50x, default 1.00x),
  applied live to the camera and persisted in localStorage as `sigilfall.mouseSensitivity`.

Milestone 3 (Bolt, Nova and Wall for all four elements, mana, training dummies).

## Controls and mana
- 1/2/3 arm Bolt/Nova/Wall (`src/magic/forms.ts`), LMB casts while pointer-locked, Z/X/C/V
  still arm elements directly. Casting requires an armed element and enough mana; failures
  show `ARM AN ELEMENT` / `NOT ENOUGH MANA` and cost nothing. Aim is the camera's horizontal
  forward direction; the player turns to face it on a successful cast.
- Mana starts at 100, max 100, refills 15/s in world time (slowed during sigil drawing).
  Costs are 10/35/25. All balance numbers live in `src/config.ts`; pure cast/mana/projectile/
  nova/wall rules are in `src/magic/spells.ts` and `src/magic/spellSystem.ts`.
- HUD adds a form bar with the active form and cost, a mana bar/value, and a centre reticle.

## Spell behaviour (statuses and reactions come in milestone 4)
- Bolt: 34 m/s horizontal projectile, 1.6 s lifetime, 0.3 m collision radius, 20 damage.
  Spawns 0.9 m ahead at 1.35 m height. Hits the first training dummy or wall; despawns at
  the arena edge. Walls block player bolts as the simplest reading of "blocks shots".
- Nova: instant 30 damage to live dummies whose body overlaps the 6 m ring from the player;
  the visual ring expands to 6 m over 0.9 s. Does not damage through walls (no wall check
  is needed since walls only block projectiles/enemies, not area rings).
- Wall: 6 m long, 0.55 m thick, 2.8 m tall barrier placed 3.4 m ahead, lasting 5 s. It
  blocks projectiles (and will block enemies in later milestones) but not the player.
  Casting a fifth wall removes the oldest; centre is clamped inside the play radius.
  The wall's element is stored ready for milestone 4 touch statuses.
- Aiming/visuals: each element/form has its own additive low-poly visual recipe:
  fire uses flame tongues/embers, frost uses ice spikes/crystal shards, storm uses animated
  lightning arcs/arc rings, stone uses rock chunks/shockwaves. Impact bursts are per element.
  Point lights are pooled (8 max, `CONFIG.fx.maxLights`); each active bolt/nova/wall/impact
  takes a free light slot and releases it on expiry. Full bloom/particle pooling/sound is
  still milestone 7.

## Training dummies
- Four dummies sit on a 6.2 m ring (one straight ahead of the spawn facing). 200 health,
  0.55 m collision radius, 2.2 s hit flash/recoil and shatter/respawn after 2.5 s. Damage
  shows floating numbers projected from world space; the health bar billboards to the
  camera and shifts red below 35%. Dummies use bright rune accents but stay dimmer than
  spell colours.
- The 6.2 m ring lets a centre-cast Nova reach the dummies' bodies (6 m ring + 0.55 m dummy
  radius) so all 12 spells can be checked quickly from the spawn point; Wall at 3.4 m
  ahead sits between the player and the dummy straight ahead to demonstrate shot blocking.

Revision 2, milestone 1 (remove old magic, HDR post-processing, VFX lab).

## Removed old magic
- Deleted the old elements, sigils, recognizer, stroke/slow time, forms, mana, spells,
  reactions hooks, old spell VFX, old magic HUD/overlay and their tests. The active game is
  back to arena, sky, third-person movement, dash, dummies and the sensitivity slider until
  Revision 2 magic arrives in later milestones. Kept `src/enemies/dummy*` as test targets
  because milestone 5 explicitly replaces the dummies with animated models.

## HDR post-processing
- Added `postprocessing` 6.39.6 (pinned). It was installed with `--legacy-peer-deps` because
  its peer range ends at three `<0.188.0` while three is pinned to 0.188.0; the API used is
  compatible and typechecks/builds cleanly.
- `src/core/postFx.ts`: EffectComposer with `HalfFloatType` HDR buffers; RenderPass then one
  EffectPass containing BloomEffect (mipmap blur), VignetteEffect, ChromaticAberrationEffect
  and ACES Filmic ToneMappingEffect. Renderer uses `NoToneMapping`, sRGB output and
  `toneMappingExposure` from `CONFIG.graphics.exposure`.
- `pulseImpact(strength)` briefly boosts chromatic aberration and decays it on a real-time
  curve. The lab's impact callback also starts camera shake; both share `ctx.impact(strength)`.

## VFX lab (`?lab`)
- `src/main.ts` routes `?lab` to `startLab`, otherwise `startGame`. The lab reuses arena,
  sky, lighting and dummies, plus an orbiting hero camera (radius 13, height 6.2, look
  height 1.4, slow 0.07 rad/s orbit, exponential shake decay).
- Keys `1`–`6` replay Starfall, Singularity, Stormstep, Titan Hand, Time Fracture and
  Skybreak in slow motion (`CONFIG.lab.slowMotion = 0.25`, effect time only; UI, camera and
  post fx stay real time). `R` replays the last effect, list items are clickable, and
  Starfall auto-plays shortly after load. UI shows current description and progress.
- Every preview has a four-beat timeline (wind-up, release, impact, aftermath) with easing
  curves, custom GLSL shader materials (scrolling noise, glowing fresnel edges, dissolve,
  ribbon trails via TubeGeometry), floor decal shaders, lit rock debris with a custom
  lighting/crack shader, soft circular GPU point particles (no plain square particles),
  shockwave rings, point lights, camera shake and chromatic pulses. These are lab
  prototypes; milestone 2 rebuilds Starfall to final quality and milestone 3 matches it for
  the other five spells.
- New shader/effect files live under `src/fx/` (`glsl.ts`, `surfaceMaterials.ts`,
  `particles.ts`, `decalMaterials.ts`, `easing.ts`) and `src/fx/lab/` (one file per effect,
  shared lab helpers and manager). Lab-only CSS is in `src/lab.css`.
- Tests: easing curve behaviour and lab effect registry/build/update/dispose checks, plus
  the kept movement and dummy tests. Sound and rigged models are still later milestones.

Revision 2, milestone 2 (Starfall only, final quality in the lab).

## Starfall
- Rebuilt Starfall (`src/fx/lab/starfall.ts`, `starfallBuild.ts`, `starfallMaterials.ts`,
  `starfallShared.ts`) while leaving the other five lab effects untouched. Timeline at
  effect-time 4.1 s (0.25x slow motion in the lab): wind-up 0-1.05 s, release 1.05-1.62 s,
  impact at 1.62 s, aftermath 1.62-4.1 s. All transforms, opacity and dissolve use the
  easing curves (in/out cubic, out back, out expo, quadratic pulse); nothing is linear.
- Wind-up: sky portal shader opens above the arena (polar spiral noise, glowing rim, dark
  core), two counter-scaled layers and a rim torus; the meteor condenses to full size with a
  wobbling molten-rock shader, additive energy shell and three orbiting molten moonlets; a
  ground warning decal and rotating reticle (two rings + eight ticks) lock onto the target;
  150 GPU motes spiral upward into the portal; a sky light ramps up and the camera rumbles.
- Release: the portal implodes, the meteor accelerates downward with a tumbling spin while
  three scrolling-noise TubeGeometry ribbons reveal behind it with uv masking, motes follow
  its trail and the ground reticle flares/dissolves.
- Impact: `ctx.impact` triggers the post-processing ShockWaveEffect screen distortion
  (`src/core/postFx.ts`), chromatic aberration pulse and strong camera shake at the crater
  position. Added a bright core flash, an expanding fire dome, a dissolving fire column
  plume, two shockwave rings (ground ring + torus), a lava-crater shader (dark basalt rim,
  flowing molten lake, glowing cracks) and a larger radial crack decal. 26 molten debris
  chunks launch on eased arcs and later shrink/dissolve; 150 embers burst outward and 70
  large warm smoke/haze particles rise from the crater.
- Aftermath: the crater lake keeps scrolling and pulsing with a dedicated ground light while
  the crack ring rotates and fades, embers drift and fade, smoke rises and fades, debris
  cools/shrinks and dissolves, and the meteor's own shader dissolves. Both point lights fade
  before disposal; the lab manager still disposes all geometry/materials at the end.
- Lab context gained `rumble(strength)` (camera shake only) and optional impact world
  position; `impact()` now also fires the shockwave distortion at that position. Config adds
  shock amplitude/speed/radius/wave size under `CONFIG.graphics`.

Revision 2, milestone 3 (five remaining spells, one at a time): Singularity.

- Rebuilt Singularity (`src/fx/lab/singularity.ts`, `singularityBuild.ts`,
  `singularityMaterials.ts`, `singularityShared.ts`) to Starfall quality; the other four lab
  effects remain untouched. Timeline at effect-time 4.45 s: wind-up 0-0.7 s, pull 0.7-3.3 s,
  burst at 3.3 s, aftermath 3.3-4.45 s.
- Wind-up/pull: custom opaque event-horizon shader sphere with violet fresnel rim, additive
  lensing shell, two photon rings, two tilted accretion disks with polar spiral noise,
  five scrolling-noise spiral TubeGeometry streams, a gravity-well floor shader (dark core,
  spinning rings, pulsing inner ring), 20 rubble chunks lifted and spiralled in with tidal
  spin, 170 GPU motes streaming inward, rising violet/ground lights, and camera rumble.
- Burst: `ctx.impact` at the core fires shockwave screen distortion, chromatic pulse and
  strong shake. Bright flash, expanding energy dome, two shockwave rings, expanding crack
  decal, 22 lit burst-debris chunks on eased arcs, 170 outward embers, 55 haze particles and
  two decaying point lights; gravity decal expands/fades, ribbons/disk/core dissolve or
  implode, and all geometry/materials dispose at the end.
- Verified in headless Chrome by dispatching key 2: lab switches to Singularity with no
  console/shader errors; typecheck, tests and build pass.

Revision 2, milestone 3 (five remaining spells, one at a time): Stormstep.

- Rebuilt Stormstep (`src/fx/lab/stormstep.ts`, `stormstepBuild.ts`,
  `stormstepMaterials.ts`, `stormstepArcs.ts`, `stormstepShared.ts`); other three lab
  effects remain untouched. Timeline at effect-time 3.4 s: wind-up 0-0.55 s, release/strikes
  0.55-1.45 s, final discharge at 1.45 s, aftermath 1.45-3.4 s.
- Wind-up: charge orb with arc-dome shader shell, spinning ring, 6 animated LineSegments
  arcs, ground charge decal, converging GPU motes, rising light and camera rumble.
- Release: four jagged TubeGeometry ribbons with custom lightning-ribbon shader (scrolling
  noise, white-hot core, fresnel glow, uv reveal and dissolve) chase a bright runner orb
  along a CatmullRom zigzag path through five strike points; each strike triggers its own
  flash, ground ring, scorch decal, branch ribbon and scaled `ctx.impact` (shockwave,
  chromatic pulse, shake), with the final strike at full strength.
- Final discharge/aftermath: arc-dome burst, lightning pillar, twin shockwave rings,
  expanding crack decal, 18 lit debris chunks on eased arcs, 10 animated ground arcs, 160
  embers + 45 haze particles, pulsing main/ground lights, dissolving ribbons/branches/debris
  and fading decals/lights.
- Verified in headless Chrome by dispatching key 3: lab switches to Stormstep with no
  console/shader errors; typecheck, 18 tests and build pass.

Revision 2, milestone 3 (five remaining spells, one at a time): Titan Hand.

- Rebuilt Titan Hand (`src/fx/lab/titanHand.ts`, `titanHandBuild.ts`,
  `titanHandModel.ts`, `titanHandMaterials.ts`, `titanHandShared.ts`); other two lab
  effects remain untouched. Timeline at effect-time 4.4 s: rise/wind-up 0-0.85 s, grab
  0.85-1.3 s, lift 1.3-1.85 s, slam 1.85-2.3 s, impact at 2.3 s, aftermath 2.3-4.4 s.
- Model: chunky low-poly stone hand (palm, side boulders, back rock, wrist, four 3-segment
  fingers with knuckles, two-segment thumb) using a custom stone shader with lit grain,
  scrolling glowing amber cracks/veins, fresnel rim and dissolve burn. Two glowing rune
  rings around wrist/knuckles and two helix ribbon trails wrap the hand.
- Wind-up/grab/lift: rune disc shader and origin crack decal grow on the floor; the hand
  bursts up with out-back easing while fingers open, then curl around a hovering violet
  enemy orb; rumble, dust/ember swirl, hand and orb lift together with amber light pulsing.
- Slam/impact: hand and orb swing forward and down; `ctx.impact` at the slam point fires
  shockwave distortion, chromatic pulse and heavy shake. Amber flash, violet target shatter
  flash, energy dome, twin shockwave rings, slam crack decal, 24 lit stone debris chunks,
  12 violet target shards, 150 embers and 55 haze particles; fingers splay slightly.
- Aftermath: hand sinks and dissolves via shader, rune rings/ribbons dissolve, rune disc and
  crack decals fade, debris/shards shrink/dissolve, dust rises/fades, hand/ground lights
  decay. Verified in headless Chrome by dispatching key 4: no console/shader errors;
  typecheck, 18 tests and build pass.

Revision 2, milestone 3 (five remaining spells): Time Fracture and Skybreak.

- Time Fracture (`src/fx/lab/timeFracture*.ts`): effect-time 4.75 s; wind-up 0-0.75 s,
  freeze 0.75-3.6 s, shatter at 3.6 s, aftermath 3.6-4.75 s. Custom glass-dome shader
  (fresnel, facets, scrolling noise, dissolve) and temporal floor-clock decal shader
  (rings, ticks, hands, arcs, dissolve). Wind-up forms the dome, base ring, hourglass
  crystal, time rings, spiral ribbon trails and suspended shards; freeze holds shards,
  motes, rings and hourglass with slow drift and pulsing light; shatter fires
  `ctx.impact`, flash, energy burst dome, twin shockwave rings, crack decal, 34 glass
  shards, 14 lit debris chunks, 160 embers and 55 haze particles; aftermath dissolves and
  fades everything.
- Skybreak (`src/fx/lab/skybreak*.ts`): effect-time 4.5 s; wind-up 0-0.7 s, lift
  0.7-2.5 s, slam 2.5-2.95 s, impact at 2.95 s, aftermath 2.95-4.5 s. Custom cyclone
  shader on two open funnel layers and cyclone spiral decal shader on the floor, five
  helix ribbon streams, three wind rings, 26 debris chunks lifted on spiral paths then
  slammed outward, 170 embers and 60 haze particles. Slam triggers `ctx.impact`, flash,
  burst dome, twin shockwave rings, crack decal, settling debris and decaying lights.
- Both verified in headless Chrome by dispatching keys 5 and 6: no console/shader errors;
  typecheck, 18 tests and build pass. All six lab spells now match Starfall quality.
- Fix: ShockWaveEffect transforms UVs and cannot share an EffectPass with convolution effects
  (Bloom/ChromaticAberration). It now runs in its own EffectPass, with tone mapping in a
  final EffectPass; previously the EffectPass constructor threw before the lab UI was shown.
  Switched the renderer shadow map to `PCFShadowMap` to clear the r188 removed-type warning.

## Lab speed toggle, performance overlay and graphics quality
- Lab speed toggle: `CONFIG.lab.speeds = [0.25, 0.5, 1]`; clickable speed buttons in the lab
  header, `T` cycles speed, `[`/`]` step down/up. Only effect time is scaled.
- Renderer is created in `src/main.ts` with `powerPreference: 'high-performance'`.
- `PerfOverlay` (`src/ui/perfOverlay.ts`) shows a rolling FPS value (500 ms window, colour
  coded) and the GPU name from `WEBGL_debug_renderer_info` (falling back to `gl.RENDERER`).
- `GraphicsSettings` (`src/core/graphicsSettings.ts`) adds Low/High toggles in both the intro
  overlay and lab header, persisted as `sigilfall.graphicsQuality`. High uses pixel ratio up
  to 2, shadows and the full HDR bloom/vignette/chromatic/shockwave/tone-mapping pipeline;
  Low uses pixel ratio 1, disables shadow maps and uses a lean RenderPass + ACES tone-map
  composer. Toggling recompiles scene materials and resizes both composers.

Revision 2, milestone 4 (sigil drawing, Arc, cooldowns, four combos).

## Sigil drawing and recognizer
- Rebuilt `src/magic/recognizer.ts` as a $1-style unistroke recognizer: 64-point arc-length
  resampling, centroid translation, RMS scale normalization, closed-form optimal rotation,
  and `score = 1 - meanDistance / sqrt(2)`. A score under `CONFIG.magic.fizzleScore` (0.75)
  fizzles and starts no cooldown. Empty strokes, dots and straight lines are rejected before
  scoring.
- Templates live in `src/magic/templates.ts`: Triangle (Starfall), Circle (Singularity),
  Zigzag (Stormstep), Square (Titan Hand), V shape (Time Fracture) and Spiral (Skybreak).
  Rotation correction is limited to 30 degrees after symmetry reduction: Triangle 120,
  Square 90, Circle unlimited, Spiral unlimited (it has no fixed orientation), Zigzag and V
  none. Reversed and mirrored strokes are compared for every template, and closed templates
  compare all cyclic point shifts. Closed templates also require the stroke to actually be
  closed (endpoint gap at most 30% of path length), which keeps an open V/^ from matching a
  triangle.
- Drawing works while pointer-locked: hold RMB to slow world time to 25% (eased, 12 in /
  16 out), draw on the 2D overlay canvas with mouse deltas starting from screen centre, and
  release to recognize and cast. Camera look, stroke capture and UI stay real time. A live
  preview tints the stroke and labels the currently matched spell; fizzles show `FIZZLE`.
  On release the spell casts at the camera-ray ground aim point clamped to the arena.
- There is no element or form selection: the recognized sigil is the spell. Keys 1-6 cast the
  same spells directly for testing and respect the same cooldowns. Cooldowns tick in world
  time (slowed while drawing) and are shown per slot in the HUD.

## Arc and cooldowns
- Arc is a free LMB projectile (no cooldown): 26 m/s, gentle curve 0.38 rad/s alternating
  left/right per shot, 1.25 s lifetime, 0.42 m collision radius, 10 damage. It uses a custom
  shader crescent blade with trailing echoes and a point light; up to 8 can be active.
- Cooldowns match the spec: Starfall 10 s, Singularity 12 s, Stormstep 8 s, Titan Hand 10 s,
  Time Fracture 16 s, Skybreak 9 s. Trying to cast a cooling spell shows its remaining time
  and costs nothing. A fizzle never starts a cooldown.

## Spell balance chosen where the spec is silent
- Starfall: 80 damage in a 5 m radius at the authored impact time (1.62 s effect time),
  leaving the lab crater visual.
- Singularity: pulls living enemies within 7.5 m toward its centre from 0.7 s to 3.3 s, then
  bursts for 55 damage in 7.5 m. Enemy shots do not exist yet, so only enemies are pulled;
  the rubble visual already pulls in.
- Stormstep: 35 damage each to up to 5 enemies in an 18 m corridor (2.6 m half-width) along
  the aim direction, in the lab effect's authored hit order. At the end of the release beat
  the player teleports to the clamped aim point, so Stormstep really steps. The lab effect is
  rotated, scaled and positioned so its lightning path starts at the player and ends at aim.
- Titan Hand: grabs the alive enemy with the largest max HP (ties: nearest to aim, then id),
  deals 70 grab damage, and slams for 45 in a 4.5 m radius at the slam point. With no enemy
  it still slams at aim. The effect group is placed so its target orb sits on the grabbed
  enemy and its authored slam point matches the gameplay slam point.
- Time Fracture: dome radius 4.6 m, freezes enemies inside at 0.75 s, stores all damage dealt
  to frozen enemies until shatter at 3.6 s, then applies stored damage doubled. Frozen
  enemies are skipped by Singularity pull and Skybreak lift.
- Skybreak: captures living enemies within 5 m (not frozen), lifts them to 3.2 m and draws
  them 45% toward the centre, then slams them down at 2.95 s for 45 damage in 5.5 m. Dummies
  gained `liftY` so they visibly rise, spin and drop.
- Supernova (the arena-wide combo payoff) deals 120 damage to every living enemy on the
  arena, with a dedicated arena-scale shader effect.

## The four combos
- Starfall into Singularity -> **SUPERNOVA**: if Starfall impacts while a Singularity is
  still pulling and within its 7.5 m pull radius, the Singularity is consumed and the arena
  Supernova triggers.
- Stormstep through lifted enemies -> **CHAIN TEMPEST**: if any Skybreak is between lift start
  and slam, Stormstep targets every lifted enemy (ignoring the 5-target cap) and draws chain
  bolts from the player to each target.
- Titan Hand throws an enemy into a Singularity -> **SINGULAR SLAM**: if a Singularity has
  enough time left for the hand's 2.3 s slam (cast time + 2.3 s < 3.3 s) and the grabbed
  enemy is within 8 m of it, Titan Hand slams toward it and doubles that Singularity burst
  (55 -> 110).
- Starfall on a Time Fracture -> **STASIS STAR**: Starfall aimed inside an active dome hangs
  at its wind-up pose until the dome shatters, then resumes and impacts for triple damage
  (240). Casting Time Fracture after Starfall also catches a Starfall still in the air.
- Combo names appear in a large animated centre banner. Spell impact coordinates from the lab
  effects are transformed through each cast's position, yaw and scale so shockwaves, chromatic
  pulses and camera shake happen at the real world point. Transient effects (Supernova, chain
  bolts) are managed separately from the six lab spells.

## Integration notes
- Training dummies remain the targets until milestone 5 replaces them with animated models.
- `src/magic/spellSystem.ts` orchestrates casts, cooldowns and runtime hooks; cast state,
  setup helpers and event processing are split into `castState.ts`, `castSetup.ts` and
  `castEvents.ts` to keep files under 250 lines. Pure rules, Arc and combo detection live in
  `rules.ts`, `arc.ts`, `combos.ts` and `cooldowns.ts`; the recognizer has its own Vitest
  suite and spell-system integration tests cover Arc, cooldowns, all four combos, freeze
  storage and damage values.
- Verified with typecheck, 40 tests, production build and a headless Chrome DOM check of the
  built HUD (six spell slots present, no script errors).

## Human battle mage player (stage 1: body and proportions)
- Replaced the placeholder player with a procedural human battle mage in `src/player/`,
  matching the warm skin, dark auburn hair and cyan glowing eyes of `reference.png`. No
  downloaded models; the body is built from smooth lofted rings and smooth lathe profiles
  (`src/player/loft.ts`), never stacked boxes, spheres or cones.
- Proportions live in `src/player/proportions.ts`: 1.8 m tall, 0.24 m head height (7.5
  heads), shoulders at 1.45 m, hips at 0.98 m, knees at 0.50 m, ankles at 0.08 m, with
  natural shoulder/hip widths and limb lengths.
- `src/player/skeleton.ts` builds a joint hierarchy of hips, spine, chest, neck, head,
  shoulders, elbows, hands, thighs, knees and feet. Every mesh is attached to its bone
  (torso segments, head, upper/forearm, hands, thighs, shins, feet) with rounded lofted
  caps overlapping at joints so bending will not open gaps.
- The head is a smooth lathed skull with simple brow ridges, a lofted nose, a smooth jaw
  tube and lathed cyan eyes. A tilted lathed hair cap gives a simple hairline.
- Materials in `src/player/materials.ts` distinguish skin, hair, cloth and metal (cloth and
  metal are ready for the clothing pass) with a shared procedural PMREM environment map and
  an injected Fresnel rim term. The face/eye glow is the only bloom source in the body pass.
- `?model` shows the body on the existing turntable, now with a `B` skeleton overlay toggle
  and `T` turntable toggle. Clothing, hair refinement and eased idle/run/dash/cast/hit
  animation are intentionally left for the next pass.

## Human battle mage (stage 2: outfit, hair and animation)
- Dressed the body in layered battle-mage gear built from the same smooth lofted/lathed
  system in `src/player/clothing.ts`: dark cloth tunic and sleeves/trousers, open metal
  cuirass with high gorget collar, stacked lofted pauldrons, bracers, greaves with knee
  caps, leather belt and boots with metal toe caps, plus glowing cyan rune lines/rings on
  the chest, shoulders, bracers and greaves. No box/sphere/cone primitives.
- Added split cloth coat tails (front, back and side panels) on the hips and a two-panel
  back mantle with metal/rune shoulder clasps on the chest. `src/player/cloth.ts` animates
  every cloth panel per-vertex with idle sway, run/dash wind streaming, lift and stride
  flutter; panels are excluded from dash afterimages.
- Refined the auburn hair with swept-back lofted strands framing the face. Added leather
  and emissive rune materials alongside cloth, metal, skin, hair and glowing eyes.
- `src/player/cast.ts` defines six distinct eased cast poses (windup/strike/settle) with
  shoulder/elbow/hand, spine, chest and head targets; `src/player/animate.ts` blends idle
  breathing, run cycle (leg stride, knee/foot follow-through, opposite arm swing, torso
  counter-twist, lean), dash lean/arm sweep, cast poses and hit recoil/stagger using damped
  bone rotations and eased weights. A spell-tinted rune ring and point light appear on the
  casting hand during casts; dash spawns fading cyan afterimages from `src/player/afterimage.ts`.
- `?model` now drives the same `PlayerView` and exposes preview controls: `R` run, `Space`
  dash, `C` cast (or `1–6` for a specific spell), `H` hit, `B` skeleton overlay and `T`
  turntable. Verified with typecheck, 48 tests, production build and headless Chrome smoke
  checks of both `?model` and the main game with no script/shader errors.

## Movement polish: grounded IK gait and layered easing
- Replaced the sinusoidal run with a phase-based foot cycle and two-bone leg IK in
  `src/player/animate.ts`: stance/swing phases with duty factor, heel-strike/toe-off foot
  pitch, swing lift, forward/back stride reach, pelvis crouch and double-frequency bob.
  Hips lower during gait so the IK can reach the stride without stretching legs, and foot
  targets are solved in hip space so feet stay planted at ground height while the body moves.
- Pelvis, spine and chest now counter-rotate and lean over planted legs instead of rotating
  the whole visual root; head/neck counter-stabilize the gaze. Arm swing uses a lagged phase,
  elbow follow-through, outward shoulder abduction and hand wrist drag for overlapping motion.
- Motion/idle/dash blends use slower damping for weightier starts and stops; stride cadence
  scales with smoothed speed (about 1.55–2.75 Hz). Idle adds layered low-frequency breathing,
  weight shift, arm sway, head drift and cloth sway.
- Softened locomotion physics in `src/config.ts` / `src/core/movement.ts`: acceleration
  and deceleration are lower (26 / 22 m/s²) and facing turns with framerate-independent
  exponential smoothing (9.5 rate) instead of snapping at a constant angular speed.
- Verified with typecheck, 49 tests (including a run-cycle foot-height/smoothness test),
  production build and headless Chrome smoke checks.
