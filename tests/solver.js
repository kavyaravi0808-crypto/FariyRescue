/* Breadth-first solver used to PROVE that every level can be completed, and to produce the minimum number of
 * moves (the level's "par"). It mirrors the rules in js/game.js; tests/levels.test.js replays its solutions
 * through the real Game object so the two can never silently disagree.
 *
 * State: player cell, bitmasks of collected crystals / rescued fairies / switches that are on, and remaining
 * energy. Mechanics added by later systems extend this state. Returns { moves, length } or null. */
var FR = global.FR;

function bits(n) { var c = 0; while (n) { c += n & 1; n >>= 1; } return c; }

function solve(level, opts) {
  opts = opts || {};
  var m = FR.Maze.parse(level);
  var cIdx = {}, fIdx = {}, sIdx = {}, swIds = [];
  m.crystals.forEach(function (p, i) { cIdx[p.x + ',' + p.y] = i; });
  m.fairies.forEach(function (p, i) { fIdx[p.x + ',' + p.y] = i; });
  m.switches.forEach(function (p, i) { sIdx[p.x + ',' + p.y] = i; });
  var need = level.barrierNeed != null ? level.barrierNeed : m.crystals.length;
  var barrier = {};
  m.barriers.forEach(function (p) { barrier[p.x + ',' + p.y] = true; });
  var doorAt = {};
  m.doors.forEach(function (d) { doorAt[d.x + ',' + d.y] = d.id; });
  var allF = (1 << m.fairies.length) - 1;
  var unlimited = level.energy == null;

  function doorOpen(sw, id) {
    for (var i = 0; i < m.switches.length; i++) if (m.switches[i].id === id && (sw >> i & 1)) return true;
    return false;
  }

  function key(s) { return s.x + ',' + s.y + ',' + s.c + ',' + s.f + ',' + s.sw + ',' + s.en; }

  var start = { x: m.start.x, y: m.start.y, c: 0, f: 0, sw: 0, en: unlimited ? 0 : level.energy, path: [] };
  var seen = {}, queue = [start], head = 0;
  seen[key(start)] = true;
  var D = [{ dx: 1, dy: 0 }, { dx: -1, dy: 0 }, { dx: 0, dy: 1 }, { dx: 0, dy: -1 }];

  while (head < queue.length) {
    var s = queue[head++];
    if (s.f === allF && s.x === m.exit.x && s.y === m.exit.y) return { moves: s.path, length: s.path.length };
    if (opts.maxDepth && s.path.length >= opts.maxDepth) continue;
    if (!unlimited && s.en <= 0) continue;
    for (var i = 0; i < 4; i++) {
      var d = D[i], nx = s.x + d.dx, ny = s.y + d.dy, k = nx + ',' + ny;
      if (m.isWall(nx, ny)) continue;
      if (barrier[k] && bits(s.c) < need) continue;
      if (doorAt[k] && !doorOpen(s.sw, doorAt[k])) continue;
      var n = { x: nx, y: ny, c: s.c, f: s.f, sw: s.sw, en: unlimited ? 0 : s.en - 1, path: s.path.concat([d]) };
      if (cIdx[k] != null) n.c |= 1 << cIdx[k];
      if (fIdx[k] != null) n.f |= 1 << fIdx[k];
      if (sIdx[k] != null) n.sw ^= 1 << sIdx[k];
      var atExit = n.f === allF && nx === m.exit.x && ny === m.exit.y;
      if (!unlimited && n.en <= 0 && !atExit) continue;
      var nk = key(n);
      if (!seen[nk]) { seen[nk] = true; queue.push(n); }
    }
  }
  return null;
}

module.exports = { solve: solve };
