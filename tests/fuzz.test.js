var h = require('./harness');
var FR = h.load(['config.js', 'maze.js', 'levels.js', 'collision.js', 'player.js', 'fairy.js', 'game.js', 'switches.js']);

/* Seeded PRNG so a failure can be reproduced. */
function rng(seed) { return function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
var DIRS = [{ dx: 0, dy: -1 }, { dx: 0, dy: 1 }, { dx: -1, dy: 0 }, { dx: 1, dy: 0 }];

function checkInvariants(g, tag) {
  var p = g.player;
  h.assert(isFinite(p.px) && isFinite(p.py), tag + ': player position is finite');
  h.assert(p.gx >= 0 && p.gy >= 0 && p.gx < g.cols && p.gy < g.rows, tag + ': player inside the board');
  h.assert(!g.isWall(p.gx, p.gy), tag + ': player never stands in a wall (' + p.gx + ',' + p.gy + ')');
  h.assert(g.followers.length <= g.fairies.length, tag + ': followers <= fairies');
  h.assert(g.collected <= g.crystals.length, tag + ': crystals <= total');
  if (g.energy != null) h.assert(g.energy <= g.energyMax + 1e-9, tag + ': energy never above its maximum');
  if (g.keyCount != null) h.assert(g.keyCount >= 0, tag + ': key count never negative');
  h.assert(['playing', 'paused', 'won', 'lost'].indexOf(g.state) >= 0, tag + ': valid state ' + g.state);
}

FR.Levels.forEach(function (level, li) {
  h.test('fuzz: level ' + (li + 1) + ' survives 6000 random inputs, restarts and pauses', function () {
    var r = rng(1234 + li * 77), g = new FR.Game(), wins = 0, losses = 0;
    g.on('win', function () { wins++; }); g.on('lose', function () { losses++; });
    g.loadMaze(level);
    for (var i = 0; i < 6000; i++) {
      var roll = r();
      if (roll < 0.02) g.togglePause();
      else if (roll < 0.03) g.loadMaze(level);
      else g.queueMove(DIRS[(r() * 4) | 0]);
      for (var f = 0; f < 1 + ((r() * 14) | 0); f++) g.update(0.016, null);
      if (g.state === 'won' || g.state === 'lost') { checkInvariants(g, 'level ' + (li + 1) + ' step ' + i); g.loadMaze(level); }
      checkInvariants(g, 'level ' + (li + 1) + ' step ' + i);
    }
  });
});

h.test('input after a win or loss is ignored until the level is restarted', function () {
  var g = new FR.Game(); g.loadMaze(FR.Levels[1]);
  g.state = 'lost';
  var x = g.player.gx, y = g.player.gy;
  g.queueMove({ dx: 1, dy: 0 }); for (var i = 0; i < 60; i++) g.update(0.016, null);
  h.eq(g.player.gx, x); h.eq(g.player.gy, y);
  g.togglePause(); h.eq(g.state, 'lost', 'pause toggle cannot revive a lost level');
});

process.exitCode = h.run();
