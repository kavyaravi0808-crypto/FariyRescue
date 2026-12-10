var h = require('./harness');
var FR = h.load(['config.js', 'maze.js']);

h.test('generator makes solid borders and connected corridors', function () {
  var g = FR.Maze.generate(15, 11, 7, 0.1);
  h.eq(g.length, 11); h.eq(g[0].length, 15);
  h.assert(/^#+$/.test(g[0]) && /^#+$/.test(g[10]), 'top/bottom walls');
  var m = FR.Maze.parse({ grid: g.map(function (r, y) { return y === 1 ? 'P' + r.slice(1) : r; }) });
  var seen = FR.Maze.reachable(m, { x: 1, y: 1 }, function () { return true; });
  var floors = 0;
  g.forEach(function (r) { floors += (r.match(/\./g) || []).length; });
  h.eq(Object.keys(seen).length, floors + 1, 'every floor cell (plus the start tile) is reachable');
});

h.test('generator is deterministic for a seed and differs between seeds', function () {
  h.eq(FR.Maze.generate(13, 9, 3, 0).join(), FR.Maze.generate(13, 9, 3, 0).join());
  h.assert(FR.Maze.generate(13, 9, 3, 0).join() !== FR.Maze.generate(13, 9, 4, 0).join());
});

h.test('parse extracts every entity type', function () {
  var m = FR.Maze.parse({ grid: [
    '#########',
    '#P.F*kLX#',
    '#a.A.1.1#',
    '#tvhE...#',
    '#########'
  ] });
  h.eq(m.cols, 9); h.eq(m.rows, 5);
  h.eq(m.start.x, 1); h.eq(m.exit.x, 4);
  h.eq(m.fairies.length, 1); h.eq(m.crystals.length, 1); h.eq(m.keys.length, 1);
  h.eq(m.locks.length, 1); h.eq(m.barriers.length, 1); h.eq(m.hidden.length, 1);
  h.eq(m.switches.length, 1); h.eq(m.doors.length, 1); h.eq(m.portals.length, 2);
  h.eq(m.timed.length, 1); h.eq(m.vanish.length, 1);
  h.assert(m.isWall(0, 0) && !m.isWall(1, 1), 'walls');
  h.assert(!m.isWall(4, 3) && m.looksWall(3, 3), 'hidden passage is walkable but drawn as wall');
  h.assert(m.isWall(-1, 0) && m.isWall(99, 99), 'out of bounds counts as wall');
});

h.test('validate accepts a sound level and reports problems', function () {
  var ok = FR.Maze.validate({ grid: ['#####', '#PFE#', '#####'] });
  h.assert(ok.ok, ok.errors.join('; '));
  var bad = FR.Maze.validate({ grid: ['#####', '#P.E#', '#####'] });
  h.assert(!bad.ok && /fairies/.test(bad.errors.join()), 'missing fairy flagged');
  var gap = FR.Maze.validate({ grid: ['#####', '#PFE.', '#####'] });
  h.assert(!gap.ok, 'border gap flagged');
  var closed = FR.Maze.validate({ grid: ['######', '#P#FE#', '######'] });
  h.assert(!closed.ok && /unreachable/.test(closed.errors.join()), 'unreachable fairy flagged');
});

process.exitCode = h.run();
