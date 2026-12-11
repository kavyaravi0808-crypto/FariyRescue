/* Breadth-first solver used to PROVE that every level can be completed, and to produce the minimum number of
 * moves (the level's "par"). It mirrors the rules in js/game.js; tests/levels.test.js replays its solutions
 * through the real Game object so the two can never silently disagree.
 *
 * State: player cell, bitmasks of collected crystals / rescued fairies / switches that are on / keys taken /
 * locks opened, keys held, remaining energy and the position of every moving barrier. Mechanics added by later
 * systems extend this state. Returns { moves, length } or null. */
var FR = global.FR;

function bits(n) { var c = 0; while (n) { c += n & 1; n >>= 1; } return c; }

function solve(level, opts) {
  opts = opts || {};
  var m = FR.Maze.parse(level);
  var cIdx = {}, fIdx = {}, sIdx = {}, kIdx = {}, lIdx = {};
  m.crystals.forEach(function (p, i) { cIdx[p.x + ',' + p.y] = i; });
  m.fairies.forEach(function (p, i) { fIdx[p.x + ',' + p.y] = i; });
  m.switches.forEach(function (p, i) { sIdx[p.x + ',' + p.y] = i; });
  m.keys.forEach(function (p, i) { kIdx[p.x + ',' + p.y] = i; });
  m.locks.forEach(function (p, i) { lIdx[p.x + ',' + p.y] = i; });
  var need = level.barrierNeed != null ? level.barrierNeed : m.crystals.length;
  var barrier = {};
  m.barriers.forEach(function (p) { barrier[p.x + ',' + p.y] = true; });
  var doorAt = {};
  m.doors.forEach(function (d) { doorAt[d.x + ',' + d.y] = d.id; });
  var allF = (1 << m.fairies.length) - 1;
  var trackC = m.barriers.length > 0 || !!level.crystalEnergy;
  var shadowSet = {};
  m.shadows.forEach(function (p) { shadowSet[p.x + ',' + p.y] = true; });
  var shadowCost = level.shadowCost || 3, crystalEnergy = level.crystalEnergy || 0;
  var unlimited = level.energy == null;
  var movers = (level.movers || []).map(function (d) { return d.path; });
  var vIdx = {}, tSet = {}, portalAt = {}, partner = {};
  m.vanish.forEach(function (p, i) { vIdx[p.x + ',' + p.y] = i; });
  m.timed.forEach(function (p) { tSet[p.x + ',' + p.y] = true; });
  var hasTimed = m.timed.length > 0;
  var tcfg = level.timed || { period: 3, open: false };
  var links = level.links || {};
  var moveLimit = level.moveLimit || null;
  m.portals.forEach(function (p) { portalAt[p.x + ',' + p.y] = p; });
  m.portals.forEach(function (p) {
    var group = m.portals.filter(function (q) { return q.group === p.group; });
    partner[p.x + ',' + p.y] = group[(group.indexOf(p) + 1) % group.length];
  });
  function timedOpen(d, inv) {
    var base = Math.floor(d / tcfg.period) % 2 === 0, open = base ? !!tcfg.open : !tcfg.open;
    return inv ? !open : open;
  }
  var moverStart = (level.movers || []).map(function (d) { return ((d.start || 0) << 1) | ((d.dir || 1) > 0 ? 1 : 0); });

  function doorOpen(sw, id) {
    for (var i = 0; i < m.switches.length; i++) if (m.switches[i].id === id && (sw >> i & 1)) return true;
    return false;
  }

  function key(s) {
    var tp = hasTimed ? (s.depth % (2 * tcfg.period)) : 0;
    return s.x + ',' + s.y + ',' + s.c + ',' + s.f + ',' + s.sw + ',' + s.ky + ',' + s.lk + ',' + s.kn + ',' + s.en + ',' + s.mv.join(';') + ',' + s.vg + ',' + s.inv + ',' + tp;
  }

  /** mover state is [idx, dir] per mover, packed as idx*2 + (dir>0 ? 1 : 0) */
  function moverCell(i, st) { return movers[i][st >> 1]; }

  function advance(mv, px, py) {
    return mv.map(function (st, i) {
      var idx = st >> 1, dir = (st & 1) ? 1 : -1, path = movers[i];
      var n = idx + dir;
      if (n < 0 || n >= path.length) { dir = -dir; n = idx + dir; }
      var c = path[n];
      if (!c || (c[0] === px && c[1] === py)) return (idx << 1) | (dir > 0 ? 1 : 0);
      return (n << 1) | (dir > 0 ? 1 : 0);
    });
  }

  var start = {
    x: m.start.x, y: m.start.y, c: 0, f: 0, sw: 0, ky: 0, lk: 0, kn: 0, vg: 0, inv: false, en: unlimited ? 0 : level.energy,
    mv: moverStart.slice()
  };
  start.parent = null; start.depth = 0;
  var seen = {}, queue = [start], head = 0;
  seen[key(start)] = true;
  var D = [{ dx: 1, dy: 0 }, { dx: -1, dy: 0 }, { dx: 0, dy: 1 }, { dx: 0, dy: -1 }];

  while (head < queue.length) {
    var s = queue[head++];
    if (s.f === allF && s.x === m.exit.x && s.y === m.exit.y) { var mv = [], q = s; while (q.parent) { mv.unshift(q.move); q = q.parent; } return { moves: mv, length: mv.length }; }
    if (opts.maxDepth && s.depth >= opts.maxDepth) continue;
    if (!unlimited && s.en <= 0) continue;
    var depth = s.depth;
    if (moveLimit && depth >= moveLimit) continue;
    for (var i = 0; i < 4; i++) {
      var d = D[i], nx = s.x + d.dx, ny = s.y + d.dy, k = nx + ',' + ny;
      if (m.isWall(nx, ny)) continue;
      if (barrier[k] && bits(s.c) < need) continue;
      if (doorAt[k] && !doorOpen(s.sw, doorAt[k])) continue;
      if (vIdx[k] != null && (s.vg >> vIdx[k] & 1)) continue;
      if (tSet[k] && !timedOpen(depth, s.inv)) continue;
      var blockedByMover = false;
      for (var q = 0; q < movers.length; q++) {
        var mc = moverCell(q, s.mv[q]);
        if (mc[0] === nx && mc[1] === ny) blockedByMover = true;
      }
      if (blockedByMover) continue;
      var n = { x: nx, y: ny, c: s.c, f: s.f, sw: s.sw, ky: s.ky, lk: s.lk, kn: s.kn, vg: s.vg, inv: s.inv, en: unlimited ? 0 : s.en - 1, mv: s.mv, parent: s, move: d, depth: s.depth + 1 };
      if (lIdx[k] != null && !(s.lk >> lIdx[k] & 1)) {
        if (s.kn < 1) continue;
        n.kn--; n.lk |= 1 << lIdx[k];
      }
      if (!unlimited && shadowSet[k]) n.en -= shadowCost - 1;
      if (trackC && cIdx[k] != null) {
        if (!(n.c >> cIdx[k] & 1) && !unlimited && crystalEnergy) n.en = Math.min(level.energy, n.en + crystalEnergy);
        n.c |= 1 << cIdx[k];
      }
      if (fIdx[k] != null) n.f |= 1 << fIdx[k];
      var here = s.x + ',' + s.y;
      if (vIdx[here] != null) n.vg |= 1 << vIdx[here];
      if (sIdx[k] != null) {
        n.sw ^= 1 << sIdx[k];
        var sid = m.switches[sIdx[k]].id;
        if ((links[sid] || []).indexOf('timers') >= 0) n.inv = !n.inv;
      }
      if (kIdx[k] != null && !(n.ky >> kIdx[k] & 1)) { n.ky |= 1 << kIdx[k]; n.kn++; }
      var atExit = n.f === allF && nx === m.exit.x && ny === m.exit.y;
      if (portalAt[k]) { var to = partner[k]; n.x = to.x; n.y = to.y; }
      n.mv = advance(s.mv, n.x, n.y);
      if (!unlimited && n.en <= 0 && !atExit) continue;
      if (moveLimit && depth + 1 >= moveLimit && !atExit) continue;
      var nk = key(n);
      if (!seen[nk]) { seen[nk] = true; queue.push(n); }
    }
  }
  return null;
}

module.exports = { solve: solve };
