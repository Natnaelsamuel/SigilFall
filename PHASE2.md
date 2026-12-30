# Sigilfall · Magic Tree

Run `npm run dev` and open the address Vite prints. Use the same browser profile, hostname and port each time to keep your progress.

## Try a build

1. Press **T** or click a spell on the title screen. All six spells start unlocked. Use **1–6** inside the tree to switch branches. The moving glyph traces the mouse gesture for that spell.
2. Spend the first point on Starfall’s **Blazing Core**. Cast Singularity with **2**, then aim at the same spot and press **1** before the vortex bursts. The Supernova combo can break the Hollow Magus shield.
3. Clear the first wave for 70 XP. Press **T** during combat to pause the arena, learn **Crater**, then press **T** again to resume. **Esc** closes the tree and leaves the game paused. Opening the tree cancels a drawing in progress. A spell already in flight keeps the upgrades it had when cast.
4. At level 3, learn **Falling Embers** to add a second impact. To test on the boss, summon him with **B** and aim **5** then **1** at his feet. If both hits land, the upgraded Stasis Star deals 315 damage followed by 40 more.
5. To try a different build, choose **Refund all points** on the title or results screen and confirm. This keeps your XP and level.

## Progression

Every level grants one point, including level 1. Either first upgrade costs one point. Learning both opens the branch’s mastery for another point. Level 18 gives enough points for all six masteries.

| Reward | XP |
| --- | ---: |
| Husk | 10 |
| Spitter | 15 |
| Brute | 35 |
| Wave clear | 20 |
| Hollow Magus | 150 |

Clearing each wave cuts all six spell cooldowns by four percentage points for the current run, up to 20%. An active cooldown retains its progress. Restarting removes this bonus.

XP and purchases autosave to `sigilfall.progress` in local storage. Death, restarts and reloads preserve them. Your current fight, health and cooldowns reset on reload. The tree shows **Session only** if storage is unavailable or the save cannot be read safely. Clearing site data removes local progress. The VFX lab, model viewer and benchmark use no progression.

## Verification

Use `npm run typecheck`, `npm test` and `npm run build`. To test the production build, run `npm run preview`. Its default port has separate browser storage from the development server.

In headless Chrome on the GTX 1650 at 1600 × 900 High, the fixed 25-enemy benchmark averaged 60.1 FPS with a 16.9 ms 95th percentile. A separate 12-second combat sequence with all upgrades, movement, a dash, all six spells and Aegis averaged 53.6–54.9 FPS on fresh runs and 60.0 FPS on replay. Several long frames occurred on startup and during early casts. These short tests cover the opening waves.
