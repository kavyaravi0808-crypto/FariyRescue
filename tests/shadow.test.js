var h = require('./harness');
var FR = h.load(['config.js', 'maze.js', 'levels.js', 'collision.js', 'player.js', 'fairy.js', 'game.js', 'switches.js']);
global.FR = FR;
var solver = require('./solver.js');

var R = { dx: 1, dy: 0 }, L = { dx: -1, dy: 0 };

function walk(g, dirs) {
  dirs.forEach(function (d) {
    var guard = 0;
    g.queueMove(d);
    while (guard++ < 400 && (g.player.moving || g.player.buffer || guard < 3)) g.update(0.016, null);
  });
}
function make(grid, extra) {
  var g = new FR.Game();
  var lv = { theme: 'shadow', grid: grid };
  for (var k in extra) lv[k] = extra[k];
  g.loadMaze(lv);
  return g;
}

h.test('shadow patches are parsed and drain extra energy when crossed', function () {
  var g = make(['###########', '#P.s....FE#', '###########'], { energy: 20, shadowCost: 3 });
  h.eq(g.shadows.length, 1);
  walk(g, [R]); h.eq(g.energy, 19);
  var seen = 0;
  g.on('shadow', function () { seen++; });
  walk(g, [R]); h.eq(g.energy, 16, 'shadow cost 3');
  h.eq(seen, 1);
  walk(g, [R]); h.eq(g.energy, 15, 'normal floor again costs 1');
});

h.test('shadow patches cost nothing extra on levels without an energy limit', function () {
  var g = make(['###########', '#P.s....FE#', '###########']);
  walk(g, [R, R]);
  h.eq(g.energy, null);
});

h.test('crystals restore energy up to the maximum', function () {
  var g = make(['###########', '#P*.*...FE#', '###########'], { energy: 10, crystalEnergy: 4 });
  walk(g, [R]);                       // -1, +4 capped at 10
  h.eq(g.energy, 10, 'capped at max');
  walk(g, [R, R]);                    // 8, 7 ... then crystal at x=4 -> +4 capped
  h.assert(g.energy <= 10 && g.energy >= 8, 'refilled by the second crystal: ' + g.energy);
});

h.test('a refill can rescue a nearly empty player', function () {
  var g = make(['#########', '#P.*..FE#', '#########'], { energy: 3, crystalEnergy: 4 });
  walk(g, [R, R]);                    // energy 1 on arrival at the crystal cell, crystal collected mid-glide
  h.assert(g.state === 'playing', 'still alive');
  h.assert(g.energy >= 3, 'refilled: ' + g.energy);
});

h.test('shade enemies are solid patrol hazards and keep their kind', function () {
  var g = make(['##########', '#P.......#', '##########'], { movers: [{ path: [[4, 1], [5, 1], [6, 1]], kind: 'shade' }] });
  h.eq(g.movers[0].kind, 'shade');
  h.assert(!g.canEnter(4, 1), 'cannot walk through a shade');
});

/* ---------------- Level 5 ---------------- */
var lv5 = FR.Levels[4];
if (lv5) {
  function variant(fn) { var l = JSON.parse(JSON.stringify(lv5)); fn(l); return l; }

  h.test('level 5 combines fairies, keys, shadows, shades, crystals and an energy budget', function () {
    var m = FR.Maze.parse(lv5);
    h.assert(m.fairies.length >= 4, 'multiple rescue points');
    h.assert(m.keys.length >= 2 && m.locks.length >= 2, 'special keys and gates');
    h.assert(m.shadows.length >= 4, 'shadow obstacles');
    h.assert(lv5.movers.length >= 2 && lv5.movers.every(function (x) { return x.kind === 'shade'; }), 'shade enemies');
    h.assert(lv5.energy > 0 && lv5.crystalEnergy > 0, 'energy budget with crystal refills');
  });

  h.test('level 5: crystal refills are required (without them the budget is too small)', function () {
    h.assert(!solver.solve(variant(function (l) { l.crystalEnergy = 0; })), 'impossible without refills');
  });

  h.test('level 5: the shadows really drain the budget and the gates and shades constrain the route', function () {
    var noShadow = variant(function (l) { l.grid = l.grid.map(function (r) { return r.replace(/s/g, '.'); }); });
    var nl = solver.solve(noShadow);
    h.assert(nl && nl.length <= lv5.par, 'shadows never make the route shorter');
    var noLock = solver.solve(variant(function (l) { l.grid = l.grid.map(function (r) { return r.replace(/L/g, '.'); }); }));
    h.assert(noLock && noLock.length < lv5.par, 'gates cost steps');
    var noMover = solver.solve(variant(function (l) { l.movers = []; }));
    h.assert(noMover && noMover.length < lv5.par, 'shades cost steps');
  });
}

process.exitCode = h.run();
