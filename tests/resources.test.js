var h = require('./harness');
var FR = h.load(['config.js', 'maze.js', 'levels.js', 'collision.js', 'player.js', 'fairy.js', 'game.js', 'switches.js']);
global.FR = FR;
var solver = require('./solver.js');

var R = { dx: 1, dy: 0 };

function walk(g, dirs) {
  dirs.forEach(function (d) {
    var guard = 0;
    g.queueMove(d);
    while (guard++ < 400 && (g.player.moving || g.player.buffer || guard < 3)) g.update(0.016, null);
  });
}
function make(grid, extra) {
  var g = new FR.Game();
  var lv = { theme: 'glade', grid: grid };
  for (var k in extra) lv[k] = extra[k];
  g.loadMaze(lv);
  return g;
}
var steps = function (n) { var a = []; for (var i = 0; i < n; i++) a.push(R); return a; };

h.test('resources() reports energy, moves, crystals, fairies and keys', function () {
  var g = make(['###########', '#P*kF....E#', '###########'], { energy: 10, moveLimit: 9, par: 8 });
  walk(g, steps(2));
  var r = g.resources();
  h.eq(r.energy, 8); h.eq(r.energyMax, 10); h.eq(r.movesLeft, 7); h.eq(r.moveLimit, 9);
  h.eq(r.crystals, 1); h.eq(r.crystalsTotal, 1); h.eq(r.keys, 1); h.eq(r.fairies, 0); h.eq(r.fairiesTotal, 1); h.eq(r.moves, 2);
});

h.test('low-energy warning fires once when energy drops under 20%', function () {
  var g = make(['###############', '#P...........E#', '###############'], { energy: 10 });
  var warned = 0, hint = null;
  g.on('lowEnergy', function () { warned++; });
  g.on('hint', function (x) { if (x.when === 'lowEnergy') hint = x.text; });
  walk(g, steps(7)); h.eq(warned, 0, 'energy 3 is still fine');
  walk(g, steps(1)); h.eq(warned, 1, 'energy 2 = 20% -> warning');
  walk(g, steps(1)); h.eq(warned, 1, 'only once');
  h.assert(/energy/i.test(hint), 'default hint text used');
});

h.test('the warning re-arms after a crystal refill', function () {
  var g = make(['###############', '#P.........*.FE#', '###############'], { energy: 10, crystalEnergy: 6 });
  var warned = 0;
  g.on('lowEnergy', function () { warned++; });
  walk(g, steps(9));          // energy 1 on arrival at x=10 -> warned
  h.eq(warned, 1);
  walk(g, steps(1));          // step onto crystal (x=11): -1 then +6
  h.assert(g.energy >= 6, 'refilled ' + g.energy);
  walk(g, steps(1));
  h.assert(!g.lowEnergyWarned, 're-armed');
});

h.test('low-moves warning fires near the end of a move limit', function () {
  var g = make(['###############', '#P...........E#', '###############'], { moveLimit: 12 });
  var warned = 0;
  g.on('lowMoves', function () { warned++; });
  walk(g, steps(8)); h.eq(warned, 0);
  walk(g, steps(1)); h.eq(warned, 1);
});

h.test('score breakdown adds up and rewards leftover resources', function () {
  var g = make(['##########', '#P*F....E#', '##########'], { energy: 20, par: 7, crystalEnergy: 2 });
  walk(g, steps(7));
  h.eq(g.state, 'won');
  var b = g.stats.breakdown;
  h.eq(b.fairies, 100); h.eq(b.crystals, 50);
  h.eq(b.efficiency, (14 - 7) * 5);
  h.assert(b.resources > 0, 'leftover energy counts');
  h.eq(b.total, b.fairies + b.crystals + b.efficiency + b.resources + b.speed, 'parts sum to total');
  h.eq(g.stats.score, b.total);
});

h.test('a faster, leaner run scores more than a wasteful one', function () {
  var grid = ['###########', '#P..F....E#', '###########'];
  var lean = make(grid, { par: 8 });
  walk(lean, steps(8));
  var slow = make(grid, { par: 8 });
  var L = { dx: -1, dy: 0 };
  walk(slow, [R, R, L, R, L, R, R, R, R, R, R, R]);   // extra wandering (4 wasted moves)
  h.eq(lean.state, 'won'); h.eq(slow.state, 'won');
  h.assert(lean.stats.score > slow.stats.score, lean.stats.score + ' > ' + slow.stats.score);
});

h.test('star rating: 3 within 3 moves of par, 2 within max(10 moves, 30%), else 1', function () {
  var g = make(['###########', '#P..F....E#', '###########'], { par: 8 });
  g.moves = 8; h.eq(g.starRating(), 3);
  g.moves = 11; h.eq(g.starRating(), 3);
  g.moves = 12; h.eq(g.starRating(), 2);
  g.moves = 18; h.eq(g.starRating(), 2);
  g.moves = 19; h.eq(g.starRating(), 1);
  var big = make(['###########', '#P..F....E#', '###########'], { par: 100 });
  big.moves = 130; h.eq(big.starRating(), 2, '30% of a large par');
  big.moves = 131; h.eq(big.starRating(), 1);
});

h.test('every level has an energy/move budget that its solver-optimal route fits inside', function () {
  FR.Levels.forEach(function (lv) {
    var r = solver.solve(lv);
    h.assert(r, 'level ' + lv.id + ' solvable');
    if (lv.moveLimit) h.assert(r.length <= lv.moveLimit, 'level ' + lv.id + ' fits move limit');
    h.assert(lv.par === r.length, 'level ' + lv.id + ' par ' + lv.par + ' equals solver ' + r.length);
  });
});

process.exitCode = h.run();
