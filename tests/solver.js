/* Breadth-first solver used to PROVE that every level can be completed, and to produce the minimum number of
 * moves (the level's "par"). It mirrors the rules in js/game.js; tests/levels.test.js replays its solutions
 * through the real Game object so the two can never silently disagree.
 *
 * State: player cell + bitmask of collected crystals + bitmask of rescued fairies (+ extra mechanic state added
 * by later systems). Returns { moves: [{dx,dy}...], length } or null when unsolvable. */
var FR = global.FR;

function solve(level, opts) {
  opts = opts || {};
  var m = FR.Maze.parse(level);
  var cIdx = {}, fIdx = {};
  m.crystals.forEach(function (p, i) { cIdx[p.x + ',' + p.y] = i; });
  m.fairies.forEach(function (p, i) { fIdx[p.x + ',' + p.y] = i; });
  var need = level.barrierNeed != null ? level.barrierNeed : m.crystals.length;
  var barrier = {};
  m.barriers.forEach(function (p) { barrier[p.x + ',' + p.y] = true; });
  var allF = (1 << m.fairies.length) - 1;

  function bits(n) { var c = 0; while (n) { c += n & 1; n >>= 1; } return c; }

  var ext = FR.SolverExt || [];   // mechanic plug-ins (switches, portals ... added by later systems)

  function key(s) { return s.x + ',' + s.y + ',' + s.c + ',' + s.f + (s.e ? ',' + s.e : ''); }

  function pickup(s) {
    var k = s.x + ',' + s.y;
    if (cIdx[k] != null) s.c |= 1 << cIdx[k];
    if (fIdx[k] != null) s.f |= 1 << fIdx[k];
  }

  var start = { x: m.start.x, y: m.start.y, c: 0, f: 0, e: '', path: [] };
  ext.forEach(function (x) { if (x.init) x.init(start, m, level); });
  pickup(start);
  var seen = {}, queue = [start], head = 0;
  seen[key(start)] = true;
  var D = [{ dx: 1, dy: 0 }, { dx: -1, dy: 0 }, { dx: 0, dy: 1 }, { dx: 0, dy: -1 }];

  while (head < queue.length) {
    var s = queue[head++];
    if (s.f === allF && s.x === m.exit.x && s.y === m.exit.y) return { moves: s.path, length: s.path.length };
    if (opts.maxDepth && s.path.length >= opts.maxDepth) continue;
    for (var i = 0; i < 4; i++) {
      var d = D[i], nx = s.x + d.dx, ny = s.y + d.dy, k = nx + ',' + ny;
      if (m.isWall(nx, ny)) continue;
      if (barrier[k] && bits(s.c) < need) continue;
      var n = { x: nx, y: ny, c: s.c, f: s.f, e: s.e, path: s.path.concat([d]) };
      var blocked = false;
      for (var j = 0; j < ext.length; j++) {
        if (ext[j].enter) { var r = ext[j].enter(s, n, d, m, level); if (r === false) { blocked = true; break; } }
      }
      if (blocked) continue;
      pickup(n);
      for (j = 0; j < ext.length; j++) if (ext[j].after) ext[j].after(n, m, level);
      var nk = key(n);
      if (!seen[nk]) { seen[nk] = true; queue.push(n); }
    }
  }
  return null;
}

module.exports = { solve: solve };
