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
    },

    /* ---------------------------------------------------------------- 4 */
    {
      id: 4, name: 'Crystal Cave Challenge', difficulty: 'medium', theme: 'cave',
      story: 'Deep in the Crystal Cave the passages bend through teleport portals and crumbling glass bridges.',
      energy: null, moveLimit: 73, hearts: 3, par: 65,
      timed: { period: 3, open: false },
      links: { a: ['timers'] },
      hints: {
        start: 'Crystal Cave! You only have 73 moves in total this time - plan every step.',
        teleport: 'Portals with the same number are linked. Step on one to appear at the other.',
        vanish: 'Glass bridges shatter the moment you step off them - you can only cross each one once!',
        timers: 'Violet barriers switch on and off every few steps. The number counts the steps until they change.',
        switch: 'This switch opened its door AND flipped the violet barriers - one switch, two mechanisms!',
        doorBlocked: 'A magic door. Find the switch with the same letter.',
        allRescued: 'Both fairies are free - the exit portal is open!'
      },
      grid: [
        '#################',
        '#P#a#...#v.....v#',
        '#.#t#A#.#.###.#.#',
        '#.#.#1#....F#.#E#',
        '#.#.#*#######2#.#',
        '#.#.#.#...#.*.#.#',
        '#.#.#.#.#.#*###.#',
        '#.#.1.#.#.....#.#',
        '#.#.###.#.###F#*#',
        '#2......#tAv..#.#',
        '#################'
      ]
    },

    /* ---------------------------------------------------------------- 5 */
    {
      id: 5, name: 'Shadow Kingdom', difficulty: 'mediumHard', theme: 'shadow',
      story: 'Darkness has swallowed the kingdom. Four fairies hide among the shadows, guarded by restless shades.',
      energy: 105, hearts: 3, par: 102, shadowCost: 3, crystalEnergy: 4,
      movers: [
        { path: [[14, 9], [15, 9], [16, 9]], start: 0, dir: -1, kind: 'shade' },
        { path: [[3, 7], [4, 7], [5, 7]], start: 0, dir: -1, kind: 'shade' }
      ],
      hints: {
        start: 'The Shadow Kingdom. Four fairies are hidden here, and your magic energy is tight. Crystals restore +4 energy!',
        shadow: 'Shadow patches drain 3 energy instead of 1. Walk around them when you can.',
        moverNear: 'A shade patrols this corridor. It glides one tile per step - wait for it to pass, or time your move.',
        key: 'Another golden key. Each key opens exactly one gate.',
        lockBlocked: 'A gate with no key. Collect a golden key first.',
        crystal: 'Crystal energy! Collect crystals to stay ahead of the darkness.',
        rescue: 'One fairy free. Rescue every one before heading for the exit.',
        allRescued: 'All four fairies are safe - flee to the exit portal!'
      },
      grid: [
        '###################',
        '#P......#....*.sF.#',
        '###.#.#.#.###.#####',
        '#.*...#....k#.....#',
        '#s###*###########s#',
        '#...#L#..*......#.#',
        '###*#.#.#######*#.#',
        '#.F...F.#k#.s.#L#s#',
        '#.#######s#F#.#.#.#',
        '#..*......s.#....E#',
        '###################'
      ]
    },

    /* ---------------------------------------------------------------- 6 */
    {
      id: 6, name: 'Ancient Fairy Temple', difficulty: 'hard', theme: 'temple',
      story: 'Beneath the ruins, an ancient temple hides three fairies behind gates, timers and a ring of portals.',
      energy: null, moveLimit: 112, hearts: 3, par: 100,
      timed: { period: 3, open: false },
      links: { a: ['timers'] },
      hints: {
        start: 'The Ancient Fairy Temple. Two switches (A and B), a key gate, violet timers and portal rings - and only 112 moves!',
        teleport: 'Three portals with the same number form a ring: each one sends you to the next.',
        timers: 'Violet barriers flip every three steps. Switch A also flips their rhythm!',
        switch: 'A switch clicked. Remember: stepping on it again undoes it.',
        doorBlocked: 'A sealed door - find the switch with the same letter.',
        lockBlocked: 'The final gate needs a golden key from somewhere in the temple.',
        key: 'The temple key! Save it for the gate near the exit.',
        rescue: 'A fairy is free. Keep going - the temple still holds more.',
        allRescued: 'Every fairy is free! The exit portal is open - but the temple is not done with you.'
      },
      grid: [
        '###################',
        '#P#a......2*#....A#',
        '#.###.#.###1###.#.#',
        '#.......#b#...#F#.#',
        '#########F###.###.#',
        '#.*.#..*...k#.*1#.#',
        '###.#.###.#####.#B#',
        '#.A.#.#...#.....1.#',
        '#B###.#.###.#.###.#',
        '#tE.Lt#..2..#...Ft#',
        '###################'
      ]
    },

    /* ---------------------------------------------------------------- 7 */
    {
      id: 7, name: 'Ultimate Fairy Rescue', difficulty: 'final', theme: 'castle',
      story: 'The Castle of Light holds the last four fairies. Every magic you have learned guards its halls.',
      energy: null, moveLimit: 85, hearts: 3, par: 77, barrierNeed: 3,
      movers: [{ path: [[6, 1], [7, 1], [8, 1]], start: 1, dir: 1, kind: 'thorn' }],
      timed: { period: 3, open: false },
      links: { a: ['timers'] },
      hints: {
        start: 'The final castle! Barriers, switches, keys, portals, timers, glass bridges, a thorn guardian and secret walls - and just 85 moves.',
        secret: 'A secret passage! This castle hides one you cannot do without.',
        teleport: 'Linked portals - the number tells you where you will appear.',
        vanish: 'Glass bridges break behind you. Choose your order carefully.',
        timers: 'Violet barriers flip every 3 steps, and the switch flips them again.',
        moverNear: 'The castle thorn guardian glides one tile per step.',
        barrierBlocked: 'The crystal barrier wants three crystals. Find them in the halls.',
        lockBlocked: 'A golden gate. A key waits somewhere in the castle.',
        key: 'The castle key!',
        rescue: 'Another fairy freed - the castle glows brighter.',
        allRescued: 'All fairies are free! Run to the final exit and complete the rescue!'
      },
      grid: [
        '###################',
        '#P#.......F...1*..#',
        '#.h.###.###.###.#E#',
        '#.#.#a#..*A.#...#.#',
        '#L#.#.#######.###.#',
        '#.....#...#..2#...#',
        '#.###.#F#v#.###.###',
        '#..*#X.F#F.*#.#.A.#',
        '###t#######.#.###t#',
        '#k......2.1...v...#',
        '###################'
      ]
    }
  ];
})(window.FR = window.FR || {});
