/* The seven realms. Each level is a text grid (legend in js/maze.js) plus metadata:
 *   name, difficulty, theme, story, hints (by trigger), energy (resource limit, null = unlimited),
 *   par (the solver's shortest solution, used for the score bonus).
 * Every layout is checked by tests/levels.test.js with a solver that proves it can be completed. */
(function (FR) {
  'use strict';

  FR.Levels = [

    /* ---------------------------------------------------------------- 1 */
    {
      id: 1, name: 'Fairy Rescue Basics', difficulty: 'easy', theme: 'glade',
      story: 'A little fairy is trapped in a golden cage deep in the Moonlit Glade. Be her guide.',
      energy: null, hearts: 3, par: 52,
      hints: {
        start: 'Use the arrow keys or WASD to glide through the glade. Touch the caged fairy to set her free!',
        rescue: 'Rescued! Now find the glowing exit - but first, collect crystals to break the barrier.',
        crystal: 'Crystals feed the magic barrier. The number on it shows how many you still need.',
        barrierBlocked: 'The barrier is sealed. Gather every crystal in the glade to dissolve it.',
        allRescued: 'The exit portal is open! Lead your fairy to the golden light.'
      },
      grid: [
        '#############',
        '#P....#....*#',
        '#.###.#.###.#',
        '#.#...#.#...#',
        '#.#.###.#.###',
        '#*#.F...#...#',
        '#####.#.#.#.#',
        '#E.X..#...*.#',
        '#############'
      ]
    },

    /* ---------------------------------------------------------------- 2 */
    {
      id: 2, name: 'Magical Switches', difficulty: 'easyMedium', theme: 'garden',
      story: 'The Whispering Garden is sealed by enchanted gates. Rune switches hold the keys.',
      energy: 40, hearts: 3, par: 32,
      hints: {
        start: 'Every step costs magic energy (the bolt bar above). Plan your route - you cannot wander forever!',
        doorBlocked: 'A magic door blocks the way. Find the switch with the same letter and step on it.',
        switch: 'Click! The matching door has opened. Stepping on a switch again would close it.',
        rescue: 'Fairy free! One more gate stands between you and the exit.',
        allRescued: 'All fairies are free - head for the exit portal!'
      },
      grid: [
        '###############',
        '#P....#..F..#E#',
        '#.###.#.###.#B#',
        '#.#a..A.#b..#.#',
        '#.#.#.#.#.#.#.#',
        '#.....#.#.#...#',
        '#.###.###.###.#',
        '#*..#.*.#.#..*#',
        '###############'
      ]
    },

    /* ---------------------------------------------------------------- 3 */
    {
      id: 3, name: 'Enchanted Forest Maze', difficulty: 'medium', theme: 'forest',
      story: 'Three fairies are scattered through the Enchanted Forest. Thorn guardians patrol the way home.',
      energy: 145, hearts: 3, par: 118,
      movers: [{ path: [[13, 1], [13, 2], [13, 3]], start: 1, dir: 1 }],
      hints: {
        start: 'Three fairies are lost in the forest. Free them all - the exit is the portal in the far north-east.',
        key: 'A golden key! It opens one locked gate, and is used up when you pass through.',
        lockBlocked: 'A locked gate. Find a golden key somewhere in the forest.',
        unlock: 'The gate swings open - the key crumbles to stardust.',
        secret: 'Some walls shimmer with faint light. Walk up to them - secret passages hide behind!',
        moverNear: 'A thorn guardian! It glides one tile every time you take a step. The arrow shows where it goes next.',
        crystal: 'Magic crystals sparkle in dead ends. They are worth bonus points.',
        allRescued: 'All three fairies are free! Now find the way to the exit portal.'
      },
      grid: [
        '#################',
        '#P..........h...#',
        '###########.#.#.#',
        '#....*...F#*#.#E#',
        '#.#.###L###.#####',
        '#.#.#...#...#...#',
        '#*#.#.###.#####*#',
        '#.#.#..F#*#.....#',
        '#.#.#####.###.###',
        '#k#...*.......hF#',
        '#################'
      ]
    }
  ];
})(window.FR = window.FR || {});
