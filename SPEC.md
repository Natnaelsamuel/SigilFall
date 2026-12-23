Sigilfall: build spec for DeepSeek V4.1 Flash
All design and tech decisions are final. December 23, 2026.
How to use this
Use the latest version, DeepSeek-V4.1-Flash-1214, in a coding agent that can edit files and run commands. Save this whole document as SPEC.md in an empty folder. Then send the milestone prompts at the end one at a time. Play the game after each one, and don’t move on until its check passes. Commit to git after every pass.
The game
A third-person 3D arena game in the browser. You are a lone sigil caster in a ruined circular temple floating in a night sky. You survive 5 waves and then kill a boss. A run takes about 10 minutes.
The magic system
Hold right mouse: time slows to 25% and you draw a sigil, which glows in the air. Release to arm that element. Press 1, 2 or 3 to pick a form. Left click casts. The element and form stay armed until you change them.
Sigil	Element	Color	Status applied
Triangle	Fire	orange	Burning: 5 damage per second for 4 s
Circle	Frost	cyan	Chilled: 50% slow for 4 s. A second hit freezes for 2 s
Zigzag	Storm	violet	Charged for 4 s
Square	Stone	amber	Stagger: interrupts and knocks back
Key	Form	Mana	Behavior
1	Bolt	10	Fast projectile, 20 damage
2	Nova	35	6 m ring around you, 30 damage
3	Wall	25	6 m barrier for 5 s that blocks enemies and shots and applies its element on touch
Mana is 100 and refills at 15 per second.
Reactions are the heart of the game. They trigger when an element hits a target that already has the listed status, and they consume that status.
Status + hit	Reaction	Effect
Frozen + Stone	Shatter	Triple damage, ice shards hurt nearby enemies
Chilled or Frozen + Storm	Conduct	Lightning chains to 4 enemies
Burning + Storm	Overload	4 m explosion
Burning + Frost	Steam	Cloud that blinds enemies for 3 s
Charged + Stone	Magnet	Pulls nearby enemies together
Charged + Fire	Plasma	40 bonus damage that ignores armor
Every reaction shows its name in large floating text, pauses the game for 60 ms and shakes the camera. A spellbook on the Tab key lists sigils and discovered reactions.
Controls
WASD moves, mouse looks, Space dashes (1.5 s cooldown, brief invulnerability), Esc pauses. Z, X, C, V arm Fire, Frost, Storm, Stone directly, as a fallback and for testing.
Enemies and waves
Player health is 100. Each cleared wave restores 30.
Enemy	Health	Behavior
Husk	40	Runs at you, 10 melee damage
Spitter	30	Keeps 10 m away, fires slow orbs for 12 damage
Brute	150	Slow, 25 damage, takes half damage unless Frozen or hit by Plasma
Hollow Warden (boss)	800	Shield cycles through elements every 10 s and only reactions damage it. Slams and summons Husks
Waves: (1) 5 Husks. (2) 6 Husks, 2 Spitters. (3) 4 Husks, 1 Brute. (4) 8 Husks, 4 Spitters. (5) 6 Husks, 3 Spitters, 2 Brutes. Then the boss.
Look and sound
Dark stone and deep blue sky, so spell colors are the brightest thing on screen. Use bloom, additive GPU particles, a point light on each spell (pooled, maximum 8) and scorch or frost marks on the floor. All geometry is built in code from low-poly shapes. All sound is synthesized with the Web Audio API. No downloaded models, textures or audio.
Tech
• TypeScript, Vite and Three.js. Install the current versions once, then pin them.
• No physics engine and no UI framework. Use circle and box collision on a flat floor. The HUD is plain HTML over the canvas.
• The sigil recognizer is the $1 Unistroke Recognizer, written in src/magic/recognizer.ts, with rotation invariance limited to 30 degrees. With pointer lock on, build the stroke by adding up movementX and movementY. A score under 0.75 fizzles and costs nothing.
• Folders: src/core (loop, input), src/magic, src/enemies, src/fx, src/ui, src/audio. All balance numbers live in src/config.ts.
• Spell and reaction logic is pure functions with Vitest tests.
• Target 60 fps on a mid-range laptop with 25 enemies. Pool projectiles and particles.
Rules for the coding model
1.  This spec is final. If something is missing, choose the simplest option and note it in DECISIONS.md.
2.  Build only the current milestone.
3.  Keep files under 250 lines.
4.  Before saying a task is done, run the type check, tests and build, and fix all errors.
5.  End each reply with what to test by hand.
Milestone prompts
1.  Read SPEC.md. Build milestone 1: project setup, arena, sky, third-person camera, movement and dash. Check: moving feels smooth and you can’t leave the arena.
2.  Build milestone 2: sigil drawing, recognizer, slow time and element arming, with tests. Check: each sigil is recognized at least 8 times out of 10.
3.  Build milestone 3: Bolt, Nova and Wall for all four elements, mana, and training dummies. Check: all 12 spells look and behave differently.
4.  Build milestone 4: statuses and all six reactions, with tests and feedback effects. Check: you can trigger every reaction on the dummies.
5.  Build milestone 5: Husk, Spitter, Brute, the five waves, health, death and restart. Check: you can lose, and you can clear wave 5.
6.  Build milestone 6: the Hollow Warden and the victory screen. Check: the boss takes damage only from reactions.
7.  Build milestone 7: bloom, particles, floor marks, sound, spellbook, title screen and a short tutorial. Then profile and fix frame drops. Check: a friend can play without you explaining anything.
When something breaks
Send: Bug: [what I did]. Expected: [x]. Got: [y]. Find the root cause before changing code. Paste any console errors, and attach a screenshot for visual problems, since this model reads images.