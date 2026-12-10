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
  if (profile.switch) {
    var sw = take(dead().length ? dead() : free()); if (!sw) return null; put(sw, profile.switch);
    for (i = 0; i < (profile.doors || 0); i++) { var d = take(corridors()); if (!d) return null; put(d, profile.switch.toUpperCase()); }
  }
  for (i = 0; i < (profile.crystals || 0); i++) { var cr = take(free()); if (!cr) return null; put(cr, '*'); }
  return grid.map(function (r) { return r.join(''); });
}

function variant(level, fn) { var l = JSON.parse(JSON.stringify(level)); fn(l); return l; }
function sub(l, re, to) { l.grid = l.grid.map(function (r) { return r.replace(re, to); }); }

function evaluate(profile, grid) {
  var level = { theme: 'cave', grid: grid, timed: profile.timedCfg, links: profile.links };
  if (!FR.Maze.validate(level).ok) return null;
  var base = solver.solve(level, { maxDepth: profile.parMax + 10 });
  if (!base || base.length < profile.parMin || base.length > profile.parMax) return null;
  var par = base.length, why = {};
  var res = {
    portals: variant(level, function (l) { sub(l, /[12]/g, '.'); }),
    vanish: variant(level, function (l) { sub(l, /v/g, '.'); }),
    timed: variant(level, function (l) { sub(l, /t/g, '.'); }),
    door: variant(level, function (l) { sub(l, /[A-D]/g, '.'); }),
    link: variant(level, function (l) { l.links = {}; })
  };
  var ok = true;
  profile.matters.forEach(function (k) {
    var r = solver.solve(res[k], { maxDepth: profile.parMax + 10 });
    var other = r ? r.length : Infinity;
    // portals are shortcuts (removing them makes it longer); obstacles make it longer than without them
    var matters = k === 'portals' ? other > par : (k === 'link' ? other !== par : other < par);
    why[k] = other === Infinity ? 'x' : other;
    if (!matters) ok = false;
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
  if (!best || Math.abs(r.par - 65) < Math.abs(best.par - 65)) best = r;
}
console.log('tested ' + tested + ' candidates, ' + good + ' satisfied every rule');
if (best) {
  console.log('best seed ' + best.seed + ' par ' + best.par + ' (without each mechanic: ' + JSON.stringify(best.why) + ')');
  console.log(FR.Maze.format(best.level.grid));
  console.log(JSON.stringify(best.level.grid));
} else {
  console.log('no candidate found; raise tries or loosen the profile');
}
