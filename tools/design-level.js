#!/usr/bin/env node
/* Level design assistant. Generates candidate layouts from seeded mazes, places the mechanics of a realm on them,
 * and keeps only candidates that the solver can beat AND where every mechanic measurably changes the best solution
 * (so nothing is decoration). The winning grid is then pasted into js/levels.js and refined by hand.
 *
 * Usage: node tools/design-level.js <level 4-7> [tries=300] [firstSeed=1]
 */
global.window = global;
require('../js/config.js');
require('../js/maze.js');
var solver = require('../tests/solver.js');

var levelNo = parseInt(process.argv[2] || '4', 10);
var tries = parseInt(process.argv[3] || '300', 10);
var seed0 = parseInt(process.argv[4] || '1', 10);

function rng(seed) {
  var a = seed >>> 0;
  return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

var D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Profiles: what to place and which mechanics must matter. */
var PROFILES = {
  4: {
    cols: 17, rows: 11, braid: 0.1, fairies: 2, crystals: 4,
    portals: [2, 2], vanish: 3, timed: 2, doors: 2, switch: 'a', links: { a: ['timers'] }, timedCfg: { period: 3, open: false },
    parMin: 45, parMax: 90,
    matters: ['portals', 'vanish', 'timed', 'door', 'link']
  },
  7: {
    cols: 19, rows: 11, braid: 0.1, fairies: 4, crystals: 4, barriers: 1, barrierNeed: 3, portals: [2, 2], vanish: 2, timed: 2, keys: 1,
    movers: 1, moverKind: 'thorn', hidden: 1,
    switches: [{ id: 'a', doors: 2 }], links: { a: ['timers'] }, timedCfg: { period: 3, open: false },
    parMin: 70, parMax: 130,
    matters: ['portals', 'vanish', 'timed', 'doorA', 'lock', 'link', 'barrier', 'movers', 'hidden']
  },
  6: {
    cols: 19, rows: 11, braid: 0.12, fairies: 3, crystals: 4, portals: [3, 2], vanish: 0, timed: 3, keys: 1,
    switches: [{ id: 'a', doors: 2 }, { id: 'b', doors: 2 }], links: { a: ['timers'] }, timedCfg: { period: 3, open: false },
    parMin: 80, parMax: 130,
    matters: ['portals', 'timed', 'doorA', 'doorB', 'lock', 'link']
  },
  5: {
    cols: 19, rows: 11, braid: 0.08, fairies: 4, crystals: 7, portals: [], vanish: 0, timed: 0,
    shadows: 7, keys: 2, movers: 2, crystalEnergy: 4, shadowCost: 3,
    parMin: 70, parMax: 140, energyMode: true,
    matters: ['shadows', 'locks', 'movers', 'crystals']
  }
};

function build(profile, seed) {
  var rand = rng(seed * 7919 + 13);
  var pick = function (arr) { return arr.splice(Math.floor(rand() * arr.length), 1)[0]; };
  var grid = FR.Maze.generate(profile.cols, profile.rows, seed, profile.braid).map(function (r) { return r.split(''); });
  function open(x, y) { return grid[y] && grid[y][x] === '.'; }
  function deg(x, y) { return D4.filter(function (d) { return open(x + d[0], y + d[1]); }).length; }
  var cells = [];
  for (var y = 1; y < profile.rows - 1; y++) for (var x = 1; x < profile.cols - 1; x++) if (open(x, y) && !(x === 1 && y === 1)) cells.push({ x: x, y: y, deg: deg(x, y) });
  // plain BFS distance from the start
  var dist = {}, q = [{ x: 1, y: 1 }]; dist['1,1'] = 0;
  while (q.length) { var c = q.shift(); D4.forEach(function (d) { var nx = c.x + d[0], ny = c.y + d[1]; if (open(nx, ny) && dist[nx + ',' + ny] == null) { dist[nx + ',' + ny] = dist[c.x + ',' + c.y] + 1; q.push({ x: nx, y: ny }); } }); }
  cells.forEach(function (c) { c.dist = dist[c.x + ',' + c.y] || 0; });
  var byDist = cells.slice().sort(function (a, b) { return b.dist - a.dist; });
  var used = {};
  function take(list) { var c = pick(list); if (!c) return null; used[c.x + ',' + c.y] = true; return c; }
  function free(filter) { return cells.filter(function (c) { return !used[c.x + ',' + c.y] && (!filter || filter(c)); }); }
  function put(c, ch) { grid[c.y][c.x] = ch; }

  grid[1][1] = 'P';
  var far = byDist.slice(0, Math.max(6, Math.floor(cells.length * 0.15)));
  var E = take(far.slice()); if (!E) return null; put(E, 'E');
  for (var i = 0; i < profile.fairies; i++) {
    var f = take(free(function (c) { return c.dist > 10 && (c.deg === 1 || c.deg === 2); })); if (!f) return null; put(f, 'F');
  }
  var corridors = function () { return free(function (c) { return c.deg === 2; }); };
  var dead = function () { return free(function (c) { return c.deg === 1; }); };
  var gi = 1;
  profile.portals.forEach(function (n) {
    for (var k = 0; k < n; k++) { var p = take(free(function (c) { return c.deg <= 2; })); if (!p) return; put(p, String(gi)); }
    gi++;
  });
  for (i = 0; i < (profile.vanish || 0); i++) { var v = take(corridors()); if (!v) return null; put(v, 'v'); }
  for (i = 0; i < (profile.timed || 0); i++) { var t = take(corridors()); if (!t) return null; put(t, 't'); }
  (profile.switches || []).forEach(function (sd) {
    var sw2 = take(dead().length ? dead() : free()); if (!sw2) return; put(sw2, sd.id);
    for (var di = 0; di < sd.doors; di++) { var dd = take(corridors()); if (!dd) return; put(dd, sd.id.toUpperCase()); }
  });
  if (profile.switch) {
    var sw = take(dead().length ? dead() : free()); if (!sw) return null; put(sw, profile.switch);
    for (i = 0; i < (profile.doors || 0); i++) { var d = take(corridors()); if (!d) return null; put(d, profile.switch.toUpperCase()); }
  }
  for (i = 0; i < (profile.shadows || 0); i++) { var sd = take(corridors()); if (!sd) return null; put(sd, 's'); }
  for (i = 0; i < (profile.keys || 0); i++) {
    var ky = take(dead()); var lk = take(corridors()); if (!ky || !lk) return null; put(ky, 'k'); put(lk, 'L');
  }
  for (i = 0; i < (profile.barriers || 0); i++) { var bx = take(corridors()); if (!bx) return null; put(bx, 'X'); }
  for (i = 0; i < (profile.hidden || 0); i++) {
    var bridges = [];
    for (var hy = 1; hy < profile.rows - 1; hy++) for (var hx = 1; hx < profile.cols - 1; hx++) {
      if (grid[hy][hx] !== '#') continue;
      var hz = open(hx - 1, hy) && open(hx + 1, hy) && !open(hx, hy - 1) && !open(hx, hy + 1);
      var vt = open(hx, hy - 1) && open(hx, hy + 1) && !open(hx - 1, hy) && !open(hx + 1, hy);
      if ((hz || vt) && !used[hx + ',' + hy]) bridges.push({ x: hx, y: hy });
    }
    if (!bridges.length) return null;
    var br = bridges[Math.floor(rand() * bridges.length)]; used[br.x + ',' + br.y] = true; grid[br.y][br.x] = 'h';
  }
  var movers = [];
  for (i = 0; i < (profile.movers || 0); i++) {
    var runs = [];
    for (var yy = 1; yy < profile.rows - 1; yy++) for (var xx = 1; xx < profile.cols - 3; xx++) {
      if (grid[yy][xx] === '.' && grid[yy][xx + 1] === '.' && grid[yy][xx + 2] === '.' && !used[xx + ',' + yy] && !used[(xx + 1) + ',' + yy] && !used[(xx + 2) + ',' + yy]) runs.push([[xx, yy], [xx + 1, yy], [xx + 2, yy]]);
    }
    for (yy = 1; yy < profile.rows - 3; yy++) for (xx = 1; xx < profile.cols - 1; xx++) {
      if (grid[yy][xx] === '.' && grid[yy + 1][xx] === '.' && grid[yy + 2][xx] === '.' && !used[xx + ',' + yy] && !used[xx + ',' + (yy + 1)] && !used[xx + ',' + (yy + 2)]) runs.push([[xx, yy], [xx, yy + 1], [xx, yy + 2]]);
    }
    runs = runs.filter(function (r) { return !(r[0][0] <= 3 && r[0][1] <= 3); });
    if (!runs.length) return null;
    var run = runs[Math.floor(rand() * runs.length)];
    run.forEach(function (c) { used[c[0] + ',' + c[1]] = true; });
    movers.push({ path: run, start: Math.floor(rand() * 3), dir: rand() < 0.5 ? 1 : -1, kind: profile.moverKind || 'shade' });
  }
  profile._movers = movers;
  for (i = 0; i < (profile.crystals || 0); i++) { var cr = take(free()); if (!cr) return null; put(cr, '*'); }
  return grid.map(function (r) { return r.join(''); });
}

function variant(level, fn) { var l = JSON.parse(JSON.stringify(level)); fn(l); return l; }
function sub(l, re, to) { l.grid = l.grid.map(function (r) { return r.replace(re, to); }); }

function minEnergy(level, hi) {
  var lo = 1, best = null;
  while (lo <= hi) {
    var mid = (lo + hi) >> 1, l = JSON.parse(JSON.stringify(level)); l.energy = mid;
    if (solver.solve(l)) { best = mid; hi = mid - 1; } else lo = mid + 1;
  }
  return best;
}

function evaluateEnergy(profile, grid) {
  var level = { theme: 'shadow', grid: grid, movers: profile._movers, shadowCost: profile.shadowCost, crystalEnergy: profile.crystalEnergy, energy: null };
  if (!FR.Maze.validate(level).ok) return null;
  var free = solver.solve(level, { maxDepth: profile.parMax + 20 });
  if (!free || free.length < profile.parMin || free.length > profile.parMax) return null;
  var need = minEnergy(level, 260);
  if (!need) return null;
  var withCrystalsOff = JSON.parse(JSON.stringify(level)); withCrystalsOff.crystalEnergy = 0;
  var needNoCrystals = minEnergy(withCrystalsOff, need + 40);
  var final = JSON.parse(JSON.stringify(level)); final.energy = need + 3;
  var r = solver.solve(final);
  if (!r) return null;
  var why = { needWithCrystals: need, needWithout: needNoCrystals || 'x' };
  var ok = true;
  // every mechanic must matter
  var noShadow = JSON.parse(JSON.stringify(level)); noShadow.grid = noShadow.grid.map(function (x) { return x.replace(/s/g, '.'); });
  var noLock = JSON.parse(JSON.stringify(level)); noLock.grid = noLock.grid.map(function (x) { return x.replace(/L/g, '.'); });
  var noMover = JSON.parse(JSON.stringify(level)); noMover.movers = [];
  var nS = minEnergy(noShadow, need + 5), nL = solver.solve(noLock, { maxDepth: free.length + 5 }), nM = solver.solve(noMover, { maxDepth: free.length + 5 });
  why.noShadowNeed = nS || 'x'; why.noLockPar = nL ? nL.length : 'x'; why.noMoverPar = nM ? nM.length : 'x'; why.par = free.length;
  if (!(nS && nS < need)) ok = false;
  if (!(nL && nL.length < free.length)) ok = false;
  if (!(nM && nM.length < free.length)) ok = false;
  if (!(!needNoCrystals || needNoCrystals > need)) ok = false;
  final.par = r.length;
  return ok ? { par: r.length, why: why, level: final, solution: r } : null;
}

var failCounts = {}, inRange = 0;
function evaluate(profile, grid) {
  if (profile.energyMode) return evaluateEnergy(profile, grid);
  var level = { theme: 'cave', grid: grid, timed: profile.timedCfg, links: profile.links, movers: profile._movers || [], barrierNeed: profile.barrierNeed };
  if (!FR.Maze.validate(level).ok) return null;
  var base = solver.solve(level, { maxDepth: profile.parMax + 10 });
  if (process.env.DEBUG_PAR) console.log('par', base ? base.length : 'none');
  if (!base || base.length < profile.parMin || base.length > profile.parMax) return null;
  var par = base.length, why = {};
  inRange++;
  var res = {
    portals: variant(level, function (l) { sub(l, /[1-6]/g, '.'); }),
    vanish: variant(level, function (l) { sub(l, /v/g, '.'); }),
    timed: variant(level, function (l) { sub(l, /t/g, '.'); }),
    door: variant(level, function (l) { sub(l, /[A-D]/g, '.'); }),
    doorA: variant(level, function (l) { sub(l, /A/g, '.'); }),
    doorB: variant(level, function (l) { sub(l, /B/g, '.'); }),
    lock: variant(level, function (l) { sub(l, /L/g, '.'); }),
    link: variant(level, function (l) { l.links = {}; }),
    barrier: variant(level, function (l) { sub(l, /X/g, '.'); }),
    movers: variant(level, function (l) { l.movers = []; }),
    hidden: variant(level, function (l) { sub(l, /h/g, '#'); })
  };
  var ok = true;
  profile.matters.forEach(function (k) {
    var r = solver.solve(res[k], { maxDepth: profile.parMax + 10 });
    var other = r ? r.length : Infinity;
    // portals are shortcuts (removing them makes it longer); obstacles make it longer than without them
    var matters = (k === 'portals' || k === 'hidden') ? other > par : (k === 'link' ? other !== par : other < par);
    why[k] = other === Infinity ? 'x' : other;
    if (!matters) { ok = false; failCounts[k] = (failCounts[k] || 0) + 1; }
  });
  return ok ? { par: par, why: why, level: level, solution: base } : null;
}

var profile = PROFILES[levelNo];
if (!profile) { console.error('no design profile for level ' + levelNo); process.exit(1); }
var best = null, tested = 0, good = 0;
for (var s = seed0; s < seed0 + tries; s++) {
  var grid = build(profile, s);
  if (!grid) continue;
  tested++;
  var r = evaluate(profile, grid);
  if (!r) continue;
  good++;
  r.seed = s;
  if (!best || Math.abs(r.par - (profile.parMin + profile.parMax) / 2) < Math.abs(best.par - (profile.parMin + profile.parMax) / 2)) best = r;
}
console.log('in par range: ' + inRange + ' failures per rule ' + JSON.stringify(failCounts));
console.log('tested ' + tested + ' candidates, ' + good + ' satisfied every rule');
if (best) {
  console.log('best seed ' + best.seed + ' par ' + best.par + ' (without each mechanic: ' + JSON.stringify(best.why) + ')');
  console.log(FR.Maze.format(best.level.grid));
  console.log(JSON.stringify(best.level.grid));
  if (best.level.movers) console.log('movers ' + JSON.stringify(best.level.movers));
  if (best.level.energy != null) console.log('energy ' + best.level.energy + ' par ' + best.par);
} else {
  console.log('no candidate found; raise tries or loosen the profile');
}
