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
