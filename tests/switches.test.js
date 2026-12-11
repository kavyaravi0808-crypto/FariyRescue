var h = require('./harness');
var FR = h.load(['config.js', 'maze.js', 'levels.js', 'collision.js', 'player.js', 'fairy.js', 'game.js', 'switches.js']);

function walk(g, dirs) {
  dirs.forEach(function (d) {
    var guard = 0;
    g.queueMove(d);
    while (guard++ < 400 && (g.player.moving || g.player.buffer || guard < 3)) g.update(0.016, null);
  });
}
var R = { dx: 1, dy: 0 }, L = { dx: -1, dy: 0 };

var GRID = ['#########', '#PaA..FE#', '#########'];

h.test('closed doors are solid; stepping on the switch opens the matching door', function () {
  var g = new FR.Game();
  g.loadMaze({ theme: 'garden', grid: GRID });
  h.assert(!g.canEnter(3, 1), 'door closed at start');
  var opened = 0;
  g.on('switch', function () { opened++; });
  walk(g, [R]);
  h.eq(opened, 1);
  h.assert(g.canEnter(3, 1), 'door open after switch');
  h.assert(g.switches[0].on);
});

h.test('stepping on a switch a second time closes its door again', function () {
  var g = new FR.Game();
  g.loadMaze({ theme: 'garden', grid: GRID });
  walk(g, [R, L, R]);          // on, off the plate, back on
  h.assert(!g.canEnter(3, 1), 'toggled closed');
});

h.test('only doors with the same letter react', function () {
  var g = new FR.Game();
  g.loadMaze({ theme: 'garden', grid: ['###########', '#PaB.AbF.E#', '###########'] });
  walk(g, [R]);
  h.assert(g.doorAt(5, 1).open, 'door A open');
  h.assert(!g.doorAt(3, 1).open, 'door B untouched');
});

h.test('walking into a closed door reports it and costs no position', function () {
  var g = new FR.Game();
  g.loadMaze({ theme: 'garden', grid: ['########', '#P.AaFE#', '########'] });
  var blocked = 0;
  g.on('doorBlocked', function () { blocked++; });
  walk(g, [R, R]);
  h.eq(blocked, 1);
  h.eq(g.player.gx, 2);
});

h.test('energy: each step costs one point and running out loses the level', function () {
  var g = new FR.Game();
  g.loadMaze({ theme: 'garden', energy: 3, grid: ['##########', '#P..F...E#', '##########'] });
  h.eq(g.energy, 3);
  var lost = null;
  g.on('lose', function (i) { lost = i; });
  walk(g, [R]); h.eq(g.energy, 2);
  walk(g, [R, R]);
  h.eq(g.energy, 0);
  h.eq(g.state, 'lost'); h.eq(lost.reason, 'energy');
});

h.test('energy: reaching the exit on the very last point still wins', function () {
  var g = new FR.Game();
  g.loadMaze({ theme: 'garden', energy: 2, grid: ['#####', '#PFE#', '#####'] });
  walk(g, [R, R]);
  h.eq(g.state, 'won');
});

h.test('energy: unlimited levels never run out', function () {
  var g = new FR.Game();
  g.loadMaze({ theme: 'garden', grid: ['#########', '#P......#', '#F.....E#', '#########'] });
  h.eq(g.energy, null);
});

process.exitCode = h.run();
