# Fairy Rescue - Game Design

## Concept
Fairies have been caged across seven enchanted realms. The player controls the Moonlight Guardian, a small glowing
fairy-guide who must free every caged fairy and lead them safely to the realm's exit portal.

**Genre:** fantasy, 2D maze puzzle. **Difficulty:** medium overall (a gentle first level, a hard final level).
**Platform:** desktop and mobile browsers, HTML5 Canvas, no backend.

## Design pillars
1. **Thinking, not reflexes.** Everything is turn-based: the world only changes when the player takes a step. Moving
   barriers, timed barriers, vanishing platforms and energy are all functions of the step count, so puzzles are
   deterministic and fair, and can be solved by planning.
2. **One new idea at a time.** Each realm introduces a mechanic, teaches it with a hint, then combines it with earlier ones.
3. **Every mechanic must matter.** A level is only accepted if removing any one of its mechanics changes the best
   solution. No decorative puzzle pieces.
4. **Failure is cheap.** Restarting is instant and nothing is lost but the attempt.

## Core loop
1. Move one tile at a time (arrow keys / WASD, on-screen pad or swipe). Movement glides smoothly and an input buffer
   remembers the next key press.
2. Touch caged fairies to free them; freed fairies follow in a line.
3. Solve the realm's puzzles: crystal barriers, switches and doors, keys and locks, portals, timers, patrols.
4. Reach the exit once every fairy is free. The exit portal is dormant until then.

## Rules in detail
- **Grid:** 48 px tiles; boards from 13x9 to 19x11. The camera always fits the whole board.
- **Win:** touch the open exit. **Lose:** run out of magic energy or moves (a last step onto the exit still wins).
- **Energy:** each step costs 1, shadow patches cost 3, crystals refill it only where a level says so (4 energy in the Shadow Kingdom), capped at the maximum.
- **Move limit:** a hard cap on steps for realms 4, 6 and 7.
- **Switches** toggle when stepped on. A switch opens the doors of its colour; some also invert the timed barriers.
- **Timed barriers** alternate every 3 steps; the HUD shows the countdown.
- **Vanishing platforms** can be crossed once.
- **Portals** link in pairs (rings for groups of three). Teleporting resets the follower trail so the fairies re-form
  behind the Guardian.
- **Guardians (thorns and shades)** are solid, glide one tile per player step along a patrol path, bounce at the ends and
  wait if the player stands on their next tile. They never hurt: they only block, which keeps the game non-violent.
- **Magic barriers** open when the player carries the required number of crystals (the count is not spent).
- **Hidden passages** look like walls but are walkable; walking into one reveals it.

## Realms
| # | Name | Size | Difficulty | Fairies | Crystals | Resource | Par | Mechanics |
|---|------|------|-----------|---------|----------|----------|-----|-----------|
| 1 | Fairy Rescue Basics | 13x9 | Easy | 1 | 3 | none | 52 | magic barrier |
| 2 | Magical Switches | 15x9 | Easy to Medium | 1 | 3 | 40 energy | 32 | 2 switches, 2 doors |
| 3 | Enchanted Forest Maze | 17x11 | Medium | 3 | 6 | 145 energy | 118 | key + lock, 2 hidden passages, thorn patrol |
| 4 | Crystal Cave Challenge | 17x11 | Medium | 2 | 4 | 73 moves | 65 | 4 portals, 3 vanishing platforms, 2 timed barriers, a switch driving doors and timers |
| 5 | Shadow Kingdom | 19x11 | Medium to Hard | 4 | 7 | 105 energy | 102 | 7 shadow patches, 2 shade patrols, 2 keys + 2 locks |
| 6 | Ancient Fairy Temple | 19x11 | Hard | 3 | 4 | 112 moves | 100 | 2 switches, 4 doors, 3 timed barriers, 5 portals, key + lock |
| 7 | Ultimate Fairy Rescue | 19x11 | Hard (final) | 4 | 4 | 85 moves | 77 | all of the above, 3-crystal barrier, multi-stage route |

"Par" is the length of the proven shortest solution.

## Level validation
`tests/solver.js` is a breadth-first search over the full game state (position, collected items, switches, keys,
energy, patrol positions, platform state and timer phase). It is used to:
- prove each level can be won and set `par` to the shortest solution;
- prove that each mechanic is necessary (disabling it changes the optimum);
- replay each solution through the real `Game` class to show the solver and the game agree.

`tools/design-level.js` generated the candidate mazes (seeded recursive backtracker plus braiding) and kept only those
that satisfied these checks.

## Scoring and rating
Fairies x100 + crystals x50 + efficiency (2 x par - moves) x5 + leftover energy x2 or spare moves x3 + speed (120 - seconds) x2.
Stars: 3 within 3 moves of par, 2 within max(10 moves, 30%), otherwise 1.

## Progression and achievements
Level N+1 unlocks when level N is completed; the best stars, score and fewest moves are kept per level.
Achievements: First Rescue, Realm Walker (4 realms), Crystal Collector (every crystal in a level), Three-Star Sage, and
**MASTER FAIRY RESCUER** (complete Level 7).

## Screens
Main menu (animated starry sky, castle, floating particles), Level Selection (locked / ready / completed cards with
difficulty and stars, achievements), How to Play (controls, goal, mechanics legend), Settings (SFX, music, hints,
volume, reset progress), Gameplay (HUD: level, fairies, crystals, energy or moves meter, keys, timer, progress bar,
pause, restart, sound), plus modal Pause, Victory ("RESCUE SUCCESSFUL") and Game Over panels. Level 7 ends with a
firework finale.

## Visual and audio design
Palette: midnight blue and purple backgrounds, lavender text, magical cyan, gold and soft pink accents. Each realm has
its own theme (glade, garden, forest, cave, shadow, temple, castle) drawn procedurally: glowing barriers, animated
fairies with flapping wings, crystals, portals, switches, patrols and floating particles. All sound is synthesised:
short chimes and whooshes for events and a slow pentatonic ambient track in a different key per realm.

## Accessibility and responsiveness
Layouts adapt to desktop, tablet, phone portrait and phone landscape; touch players get a d-pad and swipe controls.
Buttons are real `<button>` elements with labels; panels are dialogs; animation respects `prefers-reduced-motion`.
The game auto-pauses when the tab is hidden.

## Out of scope / ideas for later
Level editor, more realms, gamepad support, colour-blind friendly switch symbols.
