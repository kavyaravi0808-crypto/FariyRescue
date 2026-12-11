var h = require('./harness');
var FR = h.load(['config.js', 'maze.js', 'levels.js', 'collision.js', 'player.js', 'fairy.js', 'game.js', 'switches.js']);
global.FR = FR;
var solver = require('./solver.js');

function replay(level, moves) {
  var g = new FR.Game();
  g.loadMaze(level);
  var i = 0, guard = 0;
  while (g.state === 'playing' && guard++ < 200000) {
    if (!g.player.moving && !g.player.buffer && i < moves.length) g.queueMove(moves[i++]);
    g.update(0.016, null);
  }
  return g;
}

FR.Levels.forEach(function (level, idx) {
  var n = idx + 1;

  h.test('level ' + n + ' (' + level.name + ') has a valid layout', function () {
    var v = FR.Maze.validate(level);
    h.assert(v.ok, v.errors.join('; '));
  });

  h.test('level ' + n + ' is solvable and its par matches the shortest solution', function () {
    var r = solver.solve(level);
    h.assert(r, 'no solution found');
    h.eq(level.par, r.length, 'par');
  });

  h.test('level ' + n + ' solution plays through the real game to victory', function () {
    var r = solver.solve(level);
    var g = replay(level, r.moves);
    h.eq(g.state, 'won', 'final state');
    h.eq(g.stats.fairies, g.stats.fairiesTotal, 'all fairies rescued');
    h.eq(g.moves, r.length, 'moves taken');
  });
});

h.test('level 1: the exit stays sealed until the fairy is rescued', function () {
  var g = new FR.Game();
  g.loadMaze(FR.Levels[0]);
  h.assert(!g.exitOpen(), 'sealed at start');
  g.rescueFairy(g.fairies[0]);
  h.assert(g.exitOpen(), 'open after rescue');
});

h.test('level 1: the barrier cannot be bypassed', function () {
  var lv = JSON.parse(JSON.stringify(FR.Levels[0]));
  lv.grid = lv.grid.map(function (r) { return r.replace('X', '#'); });
  h.assert(!solver.solve(lv), 'walling the barrier cell off must make the level impossible');
});

h.test('level 1: hints exist for the tutorial beats', function () {
  ['start', 'rescue', 'crystal', 'barrierBlocked', 'allRescued'].forEach(function (k) {
    h.assert(FR.Levels[0].hints[k], 'missing hint ' + k);
  });
});

process.exitCode = h.run();
