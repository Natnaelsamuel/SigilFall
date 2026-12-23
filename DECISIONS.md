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
