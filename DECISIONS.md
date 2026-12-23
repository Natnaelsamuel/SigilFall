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
