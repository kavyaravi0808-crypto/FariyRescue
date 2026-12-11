var h = require('./harness');
var FR = h.load(['config.js', 'maze.js', 'collision.js', 'player.js', 'fairy.js', 'game.js', 'switches.js']);

function run(g, dir, seconds) {
  for (var t = 0; t < seconds; t += 0.016) g.update(0.016, dir);
}

var GRID = ['#########', '#P**X.FE#', '#########'];

h.test('barrier blocks the corridor until enough crystals are collected', function () {
  var g = new FR.Game();
  g.loadMaze({ theme: 'glade', grid: ['#######', '#P.X.E#', '#######'].map(function (r, i) { return i === 1 ? '#P*X.F#' : r; }), barrierNeed: 1 });
  h.assert(!g.canEnter(3, 1), 'closed barrier is solid');
  var blocked = null;
  g.on('barrierBlocked', function (i) { blocked = i; });
  g.player.gx = 2; g.player.px = 2;   // stand beside the barrier without taking the crystal
  g.queueMove({ dx: 1, dy: 0 });
  g.update(0.05, null);
  h.eq(g.player.gx, 2, 'did not pass');
  h.assert(blocked && blocked.need === 1 && blocked.have === 0, 'barrierBlocked reports requirement');
});

h.test('collecting the required crystals dissolves the barrier', function () {
  var g = new FR.Game();
  g.loadMaze({ theme: 'glade', grid: ['#########', '#P*.*X.F#', '#########'], barrierNeed: 2 });
  var opened = 0, picked = 0;
  g.on('barrierOpen', function () { opened++; });
  g.on('crystal', function () { picked++; });
  run(g, { dx: 1, dy: 0 }, 0.9);
  h.eq(picked, 2); h.eq(opened, 1);
  h.assert(g.canEnter(5, 1), 'open barrier can be crossed');
  run(g, { dx: 1, dy: 0 }, 1.2);
  h.assert(g.player.gx >= 6, 'player walked through the dissolved barrier');
  h.assert(g.barriers[0].anim === 1, 'dissolve animation finished');
});

h.test('by default every crystal on the level is required', function () {
  var g = new FR.Game();
  g.loadMaze({ theme: 'glade', grid: GRID });
  h.eq(g.barrierNeed, 2);
});

process.exitCode = h.run();
