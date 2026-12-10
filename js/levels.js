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
    }
  ];
})(window.FR = window.FR || {});
