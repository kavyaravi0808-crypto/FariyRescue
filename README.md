# Fairy Rescue

A fantasy 2D maze puzzle game for desktop and mobile browsers, built with HTML5 Canvas, CSS3 and plain JavaScript.
Guide the Moonlight Guardian through seven enchanted realms, free the caged fairies and lead them to the exit portal.

No backend, no build step and no dependencies: all graphics are drawn on a canvas and all sound is synthesised with the
Web Audio API.

## Run it

**Easiest:** open `index.html` in any modern browser (Chrome, Edge, Firefox, Safari).

**Or serve it locally** (needed only if your browser restricts `file://` pages):

```bash
python3 -m http.server 8080      # then visit http://localhost:8080
# or
npx serve .
```

To host it, upload the folder to any static host (GitHub Pages, Netlify, itch.io, ...).

## How to play

Free every caged fairy, then step into the glowing exit portal. The exit opens once all fairies are rescued, and
rescued fairies follow you in a line.

| Input | Action |
|-------|--------|
| Arrow keys or `W` `A` `S` `D` | Move one tile at a time |
| Swipe on the board, or the on-screen pad | Move on phones and tablets |
| `P` or `Esc` | Pause / resume |
| `R` | Restart the level |
| `M` | Mute / unmute |

### Mechanics

| Element | What it does |
|---------|--------------|
| Fairy cage | Touch it to free a fairy |
| Crystal | Collect for points; some open barriers, and in the Shadow Kingdom they refill magic energy |
| Magic barrier | A glowing wall that dissolves once you hold enough crystals |
| Switch and door | Step on a switch to open the door of the same colour (some switches also flip the timed barriers) |
| Key and lock | Each golden key opens exactly one gate |
| Portal | Matching coloured rings teleport you; your fairies follow |
| Timed barrier | Opens and closes with the number of steps you take |
| Vanishing platform | Safe for one visit, then it is gone |
| Thorn / shade | Patrolling guardians that block the way; wait for them to pass |
| Shadow patch | Drains extra magic energy |
| Hidden passage | A wall that is secretly walkable |

**Resources.** Some realms limit your *magic energy* (every step costs 1, shadows cost more, crystals refill it) and
others limit your *moves*. Running out ends the attempt; you can restart instantly.

**Scoring.** Fairies x100, crystals x50, efficiency bonus for beating twice the par move count, leftover energy or spare
moves, and a speed bonus. Three stars if you finish within 3 moves of par, two within about 30%, otherwise one.

### The seven realms

| # | Realm | Difficulty | What is new |
|---|-------|-----------|-------------|
| 1 | Fairy Rescue Basics | Easy | Moving, rescuing, magic barrier, guided hints |
| 2 | Magical Switches | Easy to Medium | Switches and doors, limited magic energy |
| 3 | Enchanted Forest Maze | Medium | 3 fairies, keys and locks, hidden routes, a patrolling thorn guardian |
| 4 | Crystal Cave Challenge | Medium | Portals, vanishing platforms, timed barriers, a switch that triggers several mechanisms, limited moves |
| 5 | Shadow Kingdom | Medium to Hard | Shadow patches, two shade guardians, special keys, 4 fairies, tight energy |
| 6 | Ancient Fairy Temple | Hard | Interconnected paths, many switches and gates, timed puzzles, 5 portals, move limit |
| 7 | Ultimate Fairy Rescue | Hard (final) | Every mechanic at once, multi-stage maze, special victory animation, **MASTER FAIRY RESCUER** achievement |

Completing a realm unlocks the next; completed realms can be replayed to improve stars and score.
Progress, best results, achievements and settings are saved automatically in your browser (`localStorage`).
"Reset progress" in Settings clears them.

## Project structure

```
index.html            game entry point and all screens
css/style.css         theme, layout, HUD, overlays, responsive rules
css/animations.css    keyframe animations
js/config.js          constants, realm themes, scoring
js/maze.js            level parsing, generation, validation
js/levels.js          the seven levels
js/game.js            core rules: movement, rescue, win/lose, resources, scoring
js/switches.js        switches, doors, keys, portals, timed barriers, platforms
js/player.js, fairy.js, collision.js
js/renderer.js, particles.js, effects.js, background.js
js/hud.js, ui.js, screens.js, overlays.js, progress.js, storage.js, audio.js, input.js
js/main.js            boots the game and runs the loop
docs/GAME_DESIGN.md   design document
docs/DEVELOPMENT_LOG.md  development log (one entry per commit)
tests/                dependency-free Node tests
tools/                level solver and level-design helpers
assets/               favicon and logo (sprites and sound are generated in code)
```

## Testing

Requires Node 18+; there is nothing to install.

```bash
node tests/run-tests.js            # all test files
node tools/solve-level.js all      # prove every level is solvable and print the shortest solution
```

The suite covers movement, collisions, every mechanic, the HUD, overlays, audio, storage, progression and a random-input
fuzz test. A breadth-first-search solver proves each level is beatable, confirms that every mechanic changes the
optimal route, and `tests/levels.test.js` replays each solution through the real game engine.

## Browser support and limits

Tested in Chromium at desktop, tablet, phone portrait and phone landscape sizes. Sound starts after the first click
or tap (browser rule). If `localStorage` is blocked (some private modes) the game still works, but nothing is saved.
