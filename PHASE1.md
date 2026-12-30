# Sigilfall playtest

Run `npm run dev` and open the local address printed by Vite. Use `npm run build` and `npm run preview` for a production test. Check that the GPU label names the GTX 1650.

## Try the changes

- Hold W, change direction, then release the keys. Dash with Space. While running, press 1 to cast Starfall. The legs should continue their stride and the dash should finish without a long slide. For a closer look, open `?model`, press R to run and T to stop the turntable.
- Hold the right mouse button and move the mouse. The camera should turn at normal sensitivity, the ground marker should follow your aim and the stroke should trace your movement. The world eases to quarter speed. Draw a circle and release to cast Singularity at your current aim. Draw a triangle over it to trigger Supernova.
- Press Esc during a cast or while drawing. The pause menu lets you resume, restart and adjust the settings. Pausing cancels unfinished strokes. Active spells, attacks and cooldowns resume where they stopped.
- Press B to summon the Hollow Magus early, or complete the five waves. Aim at his feet, press 5 then 1 and wait for the meteor. A direct Stasis Star should break the shield and deal 240 damage. Repeat far away after the shield returns. The combo should leave the shield intact.
- Try `?lab` to inspect spell effects separately.

## Measure frame times

Select Low or High in the menu and open `?benchmark` in the same browser. Keep the tab visible and the window size fixed until the results appear. Reload to repeat. Use the reported drawing-buffer resolution when comparing runs. Browser zoom and Windows scaling can change it.

The benchmark animates 25 enemies and casts Skybreak, Singularity, Time Fracture and Starfall in the arena. It measures about nine seconds after a three-second warmup. The camera is fixed and enemy AI, player input and audio are excluded. The 95th percentile is the time within which 95% of frames finished. A steady 60 FPS allows about 16.7 ms per frame.

### Local reference on 30 December 2026

One production pass per size in headless Chrome on the GTX 1650 using Direct3D 11 and High graphics.

| Render size | Average FPS | 95th percentile | Worst frame |
| --- | ---: | ---: | ---: |
| 1280 × 720 | 59.9 | 16.9 ms | 33.4 ms |
| 1600 × 900 | 59.9 | 16.9 ms | 33.3 ms |
| 1920 × 1080 | 59.4 | 17.0 ms | 34.9 ms |

A separate 12-second run at 1600 × 900 High used movement, a dash, all six spells and Aegis during normal wave combat with sound enabled. It averaged 56.5 FPS. Four frames took about 100–250 ms, including the first moments of combat and early casts. Further profiling should cover these stalls and the full boss encounter. Startup also does more work to prepare effects before combat.
