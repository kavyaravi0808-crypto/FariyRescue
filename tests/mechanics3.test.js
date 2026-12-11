var h = require('./harness');
var FR = h.load(['config.js', 'maze.js', 'levels.js', 'collision.js', 'player.js', 'fairy.js', 'game.js', 'switches.js']);
global.FR = FR;
var solver = require('./solver.js');

var R = { dx: 1, dy: 0 }, L = { dx: -1, dy: 0 }, U = { dx: 0, dy: -1 }, D = { dx: 0, dy: 1 };

function walk(g, dirs) {
  dirs.forEach(function (d) {
    var guard = 0;
    g.queueMove(d);
    while (guard++ < 400 && (g.player.moving || g.player.buffer || guard < 3)) g.update(0.016, null);
  });
}
function make(grid, extra) {
  var g = new FR.Game();
  var lv = { theme: 'forest', grid: grid };
  for (var k in extra) lv[k] = extra[k];
  g.loadMaze(lv);
  return g;
}

/* ---------------- keys and locks ---------------- */
h.test('a locked gate is solid without a key and reports it', function () {
  var g = make(['########', '#P.LF.E#', '########']);
  var told = 0;
  g.on('lockBlocked', function () { told++; });
  walk(g, [R, R]);
  h.eq(g.player.gx, 2); h.eq(told, 1);
});

h.test('a key opens one gate and is consumed', function () {
  var g = make(['##########', '#Pk.L.L.FE#', '##########']);
  var unlocked = 0;
  g.on('unlock', function () { unlocked++; });
  walk(g, [R, R, R, R]);
  h.eq(g.keyCount, 0, 'key consumed');
  h.eq(unlocked, 1);
  h.assert(g.locks[0].open && !g.locks[1].open);
  walk(g, [R, R]);
  h.eq(g.player.gx, 5, 'second gate stays shut without another key');
});

h.test('keys picked up are counted', function () {
  var g = make(['########', '#Pkk.FE#', '########']);
  walk(g, [R, R]);
  h.eq(g.keyCount, 2);
});

/* ---------------- hidden passages ---------------- */
h.test('hidden passages are walkable and revealed when the player gets adjacent', function () {
  var g = make(['#########', '#P..hF.E#', '#########']);
  h.assert(!g.isWall(4, 1), 'hidden cell is not solid');
  var found = 0;
  g.on('secret', function () { found++; });
  walk(g, [R, R]);               // now at (3,1), next to the hidden cell
  h.eq(found, 1);
  h.assert(g.hidden[0].found);
  walk(g, [R, R]);
  h.eq(g.player.gx, 5, 'walked through the hidden passage');
});

/* ---------------- moving barriers ---------------- */
h.test('movers glide one tile per player step and bounce at the ends', function () {
  var g2 = make(['##########', '#P.......#', '##########'], { movers: [{ path: [[5, 1], [6, 1], [7, 1]] }] });
  var m = g2.movers[0];
  h.eq(m.x, 5);
  walk(g2, [R]); h.eq(m.x, 6);
  walk(g2, [L]); h.eq(m.x, 7);
  walk(g2, [R]); h.eq(m.x, 6, 'bounced back');
});

h.test('a mover cannot be walked into', function () {
  var g = make(['##########', '#P..B....#', '##########'].map(function (r) { return r.replace('B', '.'); }), { movers: [{ path: [[3, 1], [4, 1]] }] });
  var m = g.movers[0];
  h.eq(m.x, 3);
  h.assert(!g.canEnter(3, 1), 'occupied tile is solid');
  walk(g, [R]);                  // step to (2,1); mover now at (4,1)
  h.eq(m.x, 4);
  h.assert(g.canEnter(3, 1), 'free again');
});

h.test('a mover waits instead of squashing a player standing on its next tile', function () {
  var g = make(['#########', '#P......#', '#########'], { movers: [{ path: [[3, 1], [2, 1]] }] });
  var m = g.movers[0];
  walk(g, [R]);                  // player to (2,1), mover wants (2,1) -> waits at (3,1)
  h.eq(m.x, 3, 'mover waited');
  h.eq(g.player.gx, 2);
});

h.test('movers respect their start phase', function () {
  var g = make(['#########', '#P......#', '#########'], { movers: [{ path: [[3, 1], [4, 1], [5, 1]], start: 2, dir: -1 }] });
  h.eq(g.movers[0].x, 5);
  walk(g, [R]);
  h.eq(g.movers[0].x, 4);
});

/* ---------------- Level 3 ---------------- */
var lv3 = FR.Levels[2];

function variant(fn) { var l = JSON.parse(JSON.stringify(lv3)); fn(l); return l; }
function swap(l, from, to) { l.grid = l.grid.map(function (r) { return r.replace(from, to); }); }

h.test('level 3 has three fairies, a key, a lock, secrets, crystals and a moving barrier', function () {
  var m = FR.Maze.parse(lv3);
  h.eq(m.fairies.length, 3); h.eq(m.keys.length, 1); h.eq(m.locks.length, 1);
  h.eq(m.hidden.length, 2); h.assert(m.crystals.length >= 5, 'crystals'); h.eq(lv3.movers.length, 1);
});

h.test('level 3: the locked gate, key and both secret passages are mandatory', function () {
  h.assert(!solver.solve(variant(function (l) { swap(l, 'L', '#'); })), 'lock walled');
  h.assert(!solver.solve(variant(function (l) { swap(l, 'k', '.'); })), 'no key');
  h.assert(!solver.solve(variant(function (l) { l.grid[1] = l.grid[1].replace('h', '#'); })), 'exit secret walled');
  h.assert(!solver.solve(variant(function (l) { l.grid[9] = l.grid[9].replace('h', '#'); })), 'fairy secret walled');
});

h.test('level 3: the thorn guardian really constrains the route', function () {
  var withMover = solver.solve(lv3).length;
  var noMover = solver.solve(variant(function (l) { l.movers = []; })).length;
  h.assert(withMover > noMover, 'the guardian forces a wait (' + withMover + ' vs ' + noMover + ')');
});

process.exitCode = h.run();
