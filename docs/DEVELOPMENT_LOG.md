# Development Log

Newest entries at the bottom. Each entry corresponds to one Git commit.

## 1. Project structure
- Created folder layout (`css/`, `js/`, `assets/`, `docs/`), `.gitignore`, README stub and design outline.
- Added the favicon and logo SVGs. Sprites, backgrounds and sounds are generated procedurally at runtime, so the
  asset folders only hold notes about that.

## 2. HTML5 entry point
- Added `index.html` (viewport/meta tags, backdrop canvas, main app container) and `js/main.js`, which boots the
  shared `FR` namespace used by every module.

## 3. Fantasy homepage UI
- Main menu with glowing logo, mascot fairy and the four menu buttons (Play, Level Selection, How to Play, Settings).
- `css/style.css` defines the palette (purple, lavender, midnight, cyan, gold, pink) and the styled button system.
- `js/background.js` renders the animated sky: twinkling stars, moon, shooting stars, parallax hills, a castle
  silhouette and floating magical particles.

## 4. Responsive CSS styling
- Added markup and styles for every screen: level selection, how to play, settings and the gameplay screen
  (HUD, progress bar, stage, on-screen d-pad).
- Breakpoints for tablets (<=900px), phones (<=760px / <=400px) and phone landscape; the d-pad is shown for touch
  devices (`pointer: coarse`) and narrow screens.
- `js/ui.js` provides screen navigation; How to Play, Settings and the Back buttons already work.

## 5. HTML5 Canvas rendering system
- `js/config.js`: constants, the seven realm themes (palette + wall style) and small utilities.
- `js/renderer.js`: fits the board to the stage, HiDPI scaling, pre-rendered static layer (themed floors and walls:
  bushes, hedges, trees, crystals, shadow rock, temple stone, castle brick), per-frame entity pass, screen shake/flash.
- `js/particles.js`: sparks, rings, floating text and ambient fireflies.
- `Play Game` now opens the game screen with a temporary showcase board (replaced by real mazes in step 8).

## 6. Player movement controls
- `js/player.js`: grid movement with smooth gliding, one-move input buffer, movement history (used by followers),
  wall bumping and invulnerability/teleport helpers.
- `js/input.js`: arrow keys + WASD with hold-to-repeat, on-screen d-pad (pointer events) and swipe/drag on the
  canvas; P/Esc pause, R restart and M mute shortcuts.
- `js/game.js`: first version of the game object (event emitter, update loop, pause/resume, wall collision).

## 7. Fairy sprite and animation system
- `js/fairy.js`: caged and rescued fairies with five colour looks. Rescued fairies follow the Guardian along its
  movement history (two steps apart each), easing smoothly towards the target cell.
- `Renderer.drawFairy`: procedural sprite with flapping wings, dress, head, hair, bobbing and glow; the Guardian
  variant carries a twinkling wand. `Renderer.drawCage` draws the golden bubble cage around captives.
- Sparkle trails follow the Guardian and each follower. Rescue is temporarily triggered by standing on the cage
  cell (replaced by sprite collision in step 9).

## 8. Maze generation and layouts
- `js/maze.js`: text-grid level format (legend documented at the top of the file), `Maze.parse` into entity lists
  and wall queries (hidden passages are walkable but drawn as walls), `Maze.validate` structural checks, and a
  seeded recursive-backtracker generator with optional braiding for loops.
- `tools/preview-maze.js` prints generated mazes with a coordinate ruler; the realm layouts were sketched from these.
- First automated tests (`tests/harness.js`, `tests/maze.test.js`, `node tests/run-tests.js`).
- `Game.loadMaze` builds a playable board from a grid; the demo board is now a generated maze.

## 9. Sprite collision detection
- `js/collision.js`: circle-vs-circle sprite collision using visual (interpolated) positions in tile units, hit
  radii per entity type, and a cell lookup helper.
- Fairy rescue now uses real sprite contact (the cage opens when the Guardian is half a tile away) instead of the
  interim tile-equality rule.
- `js/effects.js` turns game events into particles/shake so rules code stays free of rendering.
- Player glide now starts on the same frame as the key press. `tests/collision.test.js` covers walls, gliding,
  rescue contact and followers.

## 10. Magical barrier mechanics
- Crystals (`*`) are floating collectibles picked up by sprite contact; crystal barriers (`X`) are solid shimmering
  gates that show how many crystals are still needed and dissolve (with flash + shake) once enough are collected.
- `barrierNeed` per level overrides the default of "all crystals on the level".
- Blocked moves into a closed barrier show the "have/need" feedback. `tests/barrier.test.js` covers blocking,
  opening and the default requirement.

## 11. Level 1 - Fairy Rescue Basics
- `js/levels.js` holds the level definitions; Level 1 is a 13x9 Moonlit Glade with one fairy, three crystals and a
  crystal barrier that guards the exit corridor (it cannot be bypassed - verified by test).
- Exit portal (sealed lock until every fairy is rescued, then a golden swirl), win detection and a first score formula.
- Tutorial hint system (start / rescue / crystal / barrierBlocked / allRescued), shown over the board.
- `tests/solver.js` (BFS) proves solvability and gives the par move count (52); `tests/levels.test.js` replays the
  solution through the real `Game` and also validates layouts. `tools/solve-level.js` prints the solution.
- `Play Game` starts Level 1; restart button and R key reload the level.

## 12. Level 2 - Magical Switches
- Rune switches (`a`-`d`) toggle every magic door with the same letter (`A`-`D`) when stepped on; closed doors are
  solid, shown as glowing portcullises with the letter on both ends (colour + letter, not colour alone).
- Limited energy: each step costs one point, `energy` per level, game over when it hits zero (a last-step win still
  counts). The energy bar in the HUD reads from the game; the level restarts after a short message.
- Level 2 (Whispering Garden, 15x9): two doors, two switches, 3 optional crystals; par 32, energy 40. The solver now
  tracks switch states and energy; tests prove both doors and both switches are mandatory.
- `tests/switches.test.js` covers toggling, door letters, blocked feedback and energy rules.

## 13. Level 3 - Enchanted Forest Maze
- New mechanics: **keys and locked gates** (a key is consumed by one gate), **hidden passages** (walkable cells drawn
  as wall and revealed when the Guardian gets adjacent), **moving barriers** ("thorn guardians") that glide one tile per
  player step along a track, bounce at the ends, can't be entered and wait rather than squash the player. An arrow
  telegraphs each guardian's next tile.
- Level 3 (Enchanted Forest, 17x11, tree-shaped maze): three fairies, one key + gate, two secret passages (one hides a
  fairy, one is the only way to the exit), six crystals and one guardian whose start phase forces a 2-move wait.
  Par 118, energy 145.
- Solver extended with keys, locks, hidden cells and mover state. Tests prove each mechanic is mandatory and that the
  guardian changes the optimal route (`tests/mechanics3.test.js`).
- Fix: energy readout now refreshes after the level finishes loading (`ready` event).

## 14. Level 4 - Crystal Cave Challenge
- New mechanics (all turn based so the solver can model them exactly):
  - **Teleport portals** (digits `1`-`6`): stepping on one jumps to the next portal of its group (groups of three form a
    ring); followers arrive with the Guardian.
  - **Vanishing platforms** (`v`): glass tiles that shatter once you step off them, leaving a pit - each can be crossed once.
  - **Timed barriers** (`t`): switch on and off every `period` steps with a visible countdown; a closing barrier never
    crushes the player.
  - **Multi-purpose switch**: `links: { a: ['timers'] }` makes switch A open its door *and* invert the timed barriers.
  - **Move limit**: `moveLimit` is a hard cap on total steps (shown in the HUD bar; last-move exit still wins).
- Level 4 layout (17x11, par 65, limit 73) was found with the new `tools/design-level.js`, which generates candidate
  mazes and only keeps ones where every mechanic changes the optimal solution.
- Solver extended (portals, timers, platforms, links, move limit; parent-pointer BFS). `tests/cave.test.js` covers every
  mechanic and proves each one matters on Level 4.

## 15. Level 5 - Shadow Kingdom
- New mechanics: **shadow patches** (`s`) drain 3 energy instead of 1 when crossed (`shadowCost`), **shade enemies**
  (non-graphic patrol hazards: solid, telegraphed with arrows, drawn as hooded wisps), and **crystal energy**
  (`crystalEnergy`): each crystal refills energy, so crystals become part of resource planning.
- Level 5 (19x11): four fairies, two keys and two gates, seven shadow patches, two shade patrols, seven crystals,
  energy budget 105 (+4 per crystal), par 102. The layout came from `tools/design-level.js` (energy mode), which only
  keeps candidates where shadows, gates, shades and crystal refills all change the answer; a test also proves the level
  is impossible without refills.
- Solver models shadow cost and refills exactly; the real game replays its solution to victory.
- `tests/shadow.test.js` covers the new rules and the Level 5 requirements.

## 16. Level 6 - Ancient Fairy Temple
- No new engine rules: Level 6 is a puzzle built from the existing mechanics used together - two switches (A and B)
  with two doors each, a key gate guarding the final approach, three timed barriers, a three-portal ring plus a portal
  pair ("advanced teleportation"), and switch A also inverting the timers.
- Layout (19x11, three fairies, par 100, move limit 112) found with `tools/design-level.js` (profile 6), which keeps
  only candidates where both door sets, the key gate, the timers, the portals and the A-timers link each change the best
  route. `tests/cave.test.js` re-proves that and checks the margin over par.
- Temple stone walls with carved glyphs; hints teach the portal ring and switch/timer interaction.

## 17. Level 7 - Ultimate Fairy Rescue
- The finale combines every mechanic: crystal barrier (3 of 4 crystals needed), switch A with its doors and the timer
  link, a key gate, a secret passage that is the *only* way through (the level is unsolvable without it), portal pairs,
  timed barriers, vanishing glass bridges and a thorn guardian, with four fairies and an 85-move limit (par 77).
- Found with `tools/design-level.js` (profile 7, nine rules). Tests prove the secret passage is mandatory, every other
  mechanic changes the best route, and that par-1 moves is impossible.
- Multi-stage structure: the west wing (key, gate and secret), the central halls (barrier, switch, glass bridges) and
  the east wing (portals, timers, guardian) must be tackled in order; the exit portal opens only after all four fairies.
- The special victory animation and the MASTER FAIRY RESCUER achievement are wired up in the screens and storage steps.

## 18. Switches, doors and teleportation (module + visuals)
- The switch/door, key/lock, portal and timed-barrier rules were extracted from `game.js` into `js/switches.js`, which
  installs them on `FR.Game` (the structure suggested in the brief; `game.js` keeps state, movement and win/lose rules).
- New feedback: beams flash from a toggled switch to each of its doors, and faint dotted arcs show which portals are
  linked (a pair, or a ring for groups of three).
- `Game.portalLinks()` exposes the teleport network; beams are cleared on restart.
- `tests/mechanics.test.js` checks the module API, beams, that every switch has a door (and vice versa), that no portal
  group has a single member, and that no patrol path crosses a portal, door, gate or other special tile in any level.

## 19. Crystal collection and resource management
- Crystals refill energy (`crystalEnergy`, capped at the level maximum) and score points; the energy/move budget is now
  a first-class resource: `Game.resources()` returns energy, moves left, crystals, fairies and keys for the HUD.
- Low-resource warnings: a one-shot `lowEnergy` / `lowMoves` event and hint when 20% of the budget remains (falls back
  to the shared `FR.DefaultHints`), re-armed after a refill.
- Itemised scoring (`scoreBreakdown`): fairies, crystals, efficiency under twice par, leftover energy / spare moves and
  speed. Star rating: 3 stars within 3 moves of par, 2 within max(10 moves, 30%), else 1. The win stats carry the
  breakdown, stars and a "perfect crystals" flag for the victory screen and level select.
- Bug found by the tests and fixed: with small par values the old 2-star window was empty.
- `tests/resources.test.js` covers the snapshot, warnings, re-arming, score arithmetic, stars and that every level's par
  equals the solver's shortest solution and fits its move limit.

## 20. HUD and game progress tracking
- New `js/hud.js` (`FR.HUD`): live fairy and crystal counters, an energy bar (or moves-left bar on move-limited
  levels), key count, timed-barrier phase dot, level label and a progress bar (fairies reach 90%, the win 100%).
  DOM writes are cached so unchanged values cost nothing per frame.
- Pause and sound buttons are wired and their icons follow the state; the `M` key toggles mute.
- A `ready` event fires at the end of `loadMaze` so the HUD never shows a stale or infinite budget at level start.
- Hearts removed from the HUD (the game has no lives; running out of energy or moves is the failure condition).
- `tests/hud.test.js` uses a fake DOM to check the label, counters, progress, meters, low-energy flag, optional stats
  and that every element id exists in `index.html`. Checked in a browser at 1280x720 on Level 5.

## 21. Level selection and progression system
- `js/progress.js` (`FR.Progress`): best result per level (stars, score, fewest moves, perfect crystals), unlocking
  (level N+1 opens when level N is completed), `current()` for the Play button, five achievements including
  MASTER FAIRY RESCUER (clearing Level 7), snapshot/restore with validation and an `onSave` hook for the storage layer.
- `js/screens.js`: builds the level-select cards (number, name, difficulty, stars, Ready / Completed - replay / Locked,
  lock icon, accessible labels), the achievement badges and the How to Play mechanics legend (12 canvas pictograms).
  Locked cards show a hint instead of starting.
- `js/main.js`: Level Selection button, Play resumes at the first unfinished level, a win records progress and shows
  any new achievement, then returns to the level select (the dedicated victory screen follows in commit 22).
- Fixed stale help text that still mentioned hearts.
- `tests/progress.test.js`: unlocking, best-result merging, achievements, save/restore with junk input, and rendering
  against a fake DOM. Verified in the browser: 7 cards, locked card refuses, picking Level 3 starts it, no console errors.

## 22. Victory, game-over and pause screens
- `js/overlays.js` (`FR.Overlays`) drives three modal panels inside the game screen: Pause (Resume / Restart / Main Menu),
  Victory and Game Over (Restart Level / Main Menu). Only one panel shows at a time; focus moves to the primary button.
- Victory ("RESCUE SUCCESSFUL"): animated 1-3 stars, rescued fairies, crystals, moves against par, score, "new personal
  best" / achievement note, Next Level / Replay / Main Menu. Delayed 0.8 s so the final step is seen.
- Level 7 finale: "RESCUE COMPLETE!", a longer golden firework display, the MASTER FAIRY RESCUER banner and a
  "Level Select" button in place of Next Level.
- Game over has a specific message for running out of energy, running out of moves, or any other failure.
- `main.js` uses an `endToken` so a delayed win/lose panel can never appear after a restart or after leaving the level.
  The old placeholder hints and auto-restart were removed.
- Fixes found while testing in the browser: a lone "Moves" tile (now a 3-column stats row), a stray space in
  "par 52 )", and fireworks hidden behind the panel (now drawn above it).
- `tests/overlays.test.js` (7 tests, fake DOM). Browser flow verified: pause/resume, win -> Next Level, energy game over
  -> Restart, pause -> Main Menu, Level 7 finale with the achievement, and a 390 px phone layout; no console errors.

## 23. Sound effects and fantasy animations
- `js/audio.js`: every sound is synthesised with the Web Audio API, so the game needs no audio files. 21 effects
  (steps, bumps, crystal chime, rescue arpeggio, switch, key, unlock, barrier shimmer, portal whoosh, secret sparkle,
  vanish, shadow drone, timer tick, low-resource warning, pause/resume, win, Level 7 finale, game over, UI click).
  Footsteps and bumps are throttled. A slow pentatonic ambient track with a soft pad plays in a different key for each
  realm, and stops on win/lose or when leaving the game.
- `FR.Settings` (SFX, music, hints, volume) is wired to the Settings screen and the mute button/`M` key. The audio
  context is only created on the first click, as browsers require. If Web Audio is missing everything is a silent no-op.
- Animations: a title card for every level (number, name, story) that fades in and out without blocking input, and a pop
  on the HUD fairy/crystal/key counters when they change (alongside the existing particles, shake and flashes).
- `tests/audio.test.js` uses a recording mock of the Web Audio API: all sounds play, settings and mute are honoured,
  throttling, event mapping (finale on Level 7), music start/stop/resume, and settings validation.
- Browser check: audio context running, music starts, mute stops it and unmute resumes it, no console errors.

## 24. localStorage and gameplay fixes
- `js/storage.js` (`FR.Storage`): one versioned save (`fairyRescue.save`) holding progress (best stars, score, moves,
  perfect flag, achievements), settings (SFX, music, hints, volume) and the mute state. It loads on boot, autosaves on
  every level completion, settings change, reset and mute toggle, and ignores corrupt, foreign or outdated saves.
  Missing, blocked (private mode) or full storage never throws; the game just runs without saving.
- The Settings "Reset progress" button now works and needs a second click to confirm (it keeps the settings).
- Fixes and hardening:
  - The game auto-pauses when the tab or app goes to the background, so the timer and speed bonus are not wasted.
  - Mute state is remembered and the mute key/button also updates the music.
  - Removed leftover hearts styling after the HUD rewrite.
- `tests/storage.test.js` (7): round trip, fresh browser, corrupt / wrong-version / junk saves, blocked and full storage,
  autosave triggers, clear, and unlocking of all seven levels persisting across a reload.
- `tests/fuzz.test.js` (8): a seeded fuzz run of 6000 random moves, pauses and restarts on every level checks that the
  player stays inside the board and never in a wall, followers and crystals never exceed their totals, energy never
  exceeds its maximum, keys never go negative, and that input is ignored once a level has ended. It found no game
  bugs; two early failures were mistakes in the test itself.
- Browser check: first-time state (only Level 1 open), win, reload (Level 2 unlocked, badge earned, settings and mute
  restored), reset with confirmation, auto-pause via a hidden tab, no console errors.

## 25. Final testing, documentation and UI improvements
- Full end-to-end run in a real browser through the UI only: menu buttons, Play, all seven levels solved by keyboard,
  Next Level between realms, the Level 7 finale and MASTER FAIRY RESCUER, every HUD button and keyboard shortcut,
  pause/resume, restart, mute, reload persistence and reset. Zero console errors or page errors.
- Responsive checks at 1440x900, 820x1180, 390x780 and 780x360 with no page overflow.
- UI fixes from those checks:
  - Phone landscape: the board was squashed to about 207x120 px. The game screen is now a grid (board left, d-pad right,
    compact HUD), giving about 464x269 px at 780x360.
  - Hint cards are smaller on phones and a tap dismisses them; level intro cards drop the story line in landscape.
- Documentation accuracy pass: crystals only refill energy in the Shadow Kingdom (`crystalEnergy`), but the help text,
  game-over message, default low-energy hint and docs claimed it everywhere. All reworded to match the real rules.
  Removed leftovers of the old hearts system (`hearts` fields in the level data, unused `MAX_HEARTS`, `INVULN_TIME`
  and `CRYSTAL_ENERGY` constants).
- README with install, run, controls, mechanics, realms, scoring, structure and test instructions.
- GAME_DESIGN.md completed (pillars, exact rules, realm table with real stats, validation method, scoring, screens).
- Test suite at the end: 16 test files, 143 checks, all passing.
