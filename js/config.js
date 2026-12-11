/* Shared constants, realm themes and tiny utilities. */
(function (FR) {
  'use strict';

  FR.C = {
    TILE: 48,              // logical tile size in pixels (the canvas is scaled to fit the screen)
    STEP_TIME: 0.13,       // seconds to glide between two tiles
    MAX_HEARTS: 3,
    INVULN_TIME: 1.6,      // seconds of protection after being hurt
    CRYSTAL_ENERGY: 3,     // default energy restored by a crystal
    HINT_TIME: 6           // seconds a hint stays on screen
  };

  /** Hints every level can fall back on when it does not define its own for a trigger. */
  FR.DefaultHints = {
    lowEnergy: 'Magic energy is running low! Grab a crystal to refill it, or take the shortest way.',
    lowMoves: 'Only a few moves left - head straight for what you still need.'
  };

  FR.SCORE = {
    FAIRY: 100,          // per rescued fairy
    CRYSTAL: 50,         // per crystal
    MOVE: 5,             // per move under twice par
    ENERGY: 2,           // per point of energy left
    SPARE_MOVE: 3,       // per move left under a move limit
    TIME: 2,             // per second under two minutes
    LOW_FRACTION: 0.2    // warn when this share of energy / moves remains
  };

  FR.DIFFICULTY = {
    easy: 'Easy',
    easyMedium: 'Easy to Medium',
    medium: 'Medium',
    mediumHard: 'Medium to Hard',
    hard: 'Hard',
    final: 'Hard - Final'
  };

  /* Each realm has its own palette and wall style (bush, hedge, tree, crystal, shadow, stone, castle). */
  FR.Themes = {
    glade: {
      title: 'Moonlit Glade', wallStyle: 'bush',
      sky: ['#0d1f3d', '#18423f'], floor: ['#2d5646', '#336049'], floorLine: 'rgba(160,255,200,0.07)',
      wall: ['#10331f', '#1d5a35', '#33955b'], accent: '#7df3ff', glow: '255,243,170', fleck: '#ffc0e3'
    },
    garden: {
      title: 'Whispering Garden', wallStyle: 'hedge',
      sky: ['#1b1048', '#43206b'], floor: ['#4a3a78', '#52417f'], floorLine: 'rgba(230,200,255,0.08)',
      wall: ['#173c2b', '#24633f', '#3f9a62'], accent: '#ffc0e3', glow: '255,192,227', fleck: '#ff8fc7'
    },
    forest: {
      title: 'Enchanted Forest', wallStyle: 'tree',
      sky: ['#07201f', '#0f3a37'], floor: ['#1f4a3f', '#245345'], floorLine: 'rgba(125,243,255,0.07)',
      wall: ['#06231d', '#0f4a3a', '#1c7a5c'], accent: '#7df3ff', glow: '125,243,255', fleck: '#b6ffd8'
    },
    cave: {
      title: 'Crystal Cave', wallStyle: 'crystal',
      sky: ['#0a1236', '#1a2b66'], floor: ['#27386f', '#2d4079'], floorLine: 'rgba(125,243,255,0.1)',
      wall: ['#101a44', '#1d2c68', '#3c58b0'], accent: '#7df3ff', glow: '125,243,255', fleck: '#d9fbff'
    },
    shadow: {
      title: 'Shadow Kingdom', wallStyle: 'shadow',
      sky: ['#07040f', '#170b2b'], floor: ['#241a3d', '#2a1f47'], floorLine: 'rgba(201,182,255,0.06)',
      wall: ['#0a0614', '#17102b', '#32204f'], accent: '#c9b6ff', glow: '167,120,255', fleck: '#8d6bf0'
    },
    temple: {
      title: 'Ancient Fairy Temple', wallStyle: 'stone',
      sky: ['#2a1a3c', '#4b2f5a'], floor: ['#5b4a6a', '#64527a'], floorLine: 'rgba(255,212,94,0.1)',
      wall: ['#3b2d1a', '#7a6030', '#c8a24e'], accent: '#ffd45e', glow: '255,212,94', fleck: '#fff2b8'
    },
    castle: {
      title: 'Castle of Light', wallStyle: 'castle',
      sky: ['#0c0a2a', '#2a1660'], floor: ['#2e2a6a', '#37317a'], floorLine: 'rgba(255,212,94,0.1)',
      wall: ['#120e3a', '#252066', '#4a3fa8'], accent: '#ffd45e', glow: '255,192,227', fleck: '#ffd45e'
    }
  };

  FR.Util = {
    clamp: function (v, a, b) { return v < a ? a : (v > b ? b : v); },
    lerp: function (a, b, t) { return a + (b - a) * t; },
    /** Deterministic pseudo random number in [0,1) from tile coordinates. */
    hash: function (x, y, salt) {
      var n = Math.sin(x * 127.1 + y * 311.7 + (salt || 0) * 74.7) * 43758.5453;
      return n - Math.floor(n);
    }
  };
})(window.FR = window.FR || {});
