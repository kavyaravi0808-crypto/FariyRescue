/* Maze layouts: parsing text grids into level objects, validating them, and a seeded maze generator
 * used to sketch the base layouts that the realm levels were designed from.
 *
 * Grid legend (one character per tile):
 *   #  wall                 .  floor                P  player start         E  exit portal
 *   F  caged fairy          *  crystal               X  crystal barrier      h  hidden passage (looks like wall)
 *   k  key                  L  locked gate           a-d  switches (id a..d)  A-D  doors opened by the matching switch
 *   1-6  portals (same digit = linked group)         t  timed barrier         v  vanishing platform
 *   s  shadow patch (entering drains extra energy)
 */
(function (FR) {
  'use strict';

  /* ---------------- seeded random numbers ---------------- */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var Maze = {};

  /**
   * Recursive-backtracker maze on an odd-sized grid. `braid` (0..1) is the chance of knocking out extra walls
   * to create loops. Returns an array of strings made of '#' and '.'.
   */
  Maze.generate = function (cols, rows, seed, braid) {
    if (cols % 2 === 0 || rows % 2 === 0) throw new Error('Maze size must be odd');
    var rand = rng(seed || 1), x, y;
    var g = [];
    for (y = 0; y < rows; y++) { g.push([]); for (x = 0; x < cols; x++) g[y].push('#'); }
    var stack = [[1, 1]];
    g[1][1] = '.';
    var dirs = [[2, 0], [-2, 0], [0, 2], [0, -2]];
    while (stack.length) {
      var cur = stack[stack.length - 1], opts = [];
      for (var d = 0; d < 4; d++) {
        var nx = cur[0] + dirs[d][0], ny = cur[1] + dirs[d][1];
        if (nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && g[ny][nx] === '#') opts.push(d);
      }
      if (!opts.length) { stack.pop(); continue; }
      var pick = opts[Math.floor(rand() * opts.length)];
      g[cur[1] + dirs[pick][1] / 2][cur[0] + dirs[pick][0] / 2] = '.';
      g[cur[1] + dirs[pick][1]][cur[0] + dirs[pick][0]] = '.';
      stack.push([cur[0] + dirs[pick][0], cur[1] + dirs[pick][1]]);
    }
    for (y = 1; y < rows - 1; y++) {
      for (x = 1; x < cols - 1; x++) {
        if (g[y][x] !== '#' || (x + y) % 2 === 0) continue;
        var horiz = g[y][x - 1] === '.' && g[y][x + 1] === '.';
        var vert = g[y - 1][x] === '.' && g[y + 1][x] === '.';
        if ((horiz || vert) && rand() < (braid || 0)) g[y][x] = '.';
      }
    }
    return g.map(function (r) { return r.join(''); });
  };

  /** Plain-text preview with a coordinate ruler (used by tools/preview-maze.js). */
  Maze.format = function (grid) {
    var out = ['    ' + grid[0].split('').map(function (_, i) { return i % 10; }).join('')];
    grid.forEach(function (row, y) { out.push((y < 10 ? ' ' : '') + y + '  ' + row); });
    return out.join('\n');
  };

  /**
   * Turn a level definition ({ grid: [...] }) into a parsed maze: size, entity coordinates and wall queries.
   */
  Maze.parse = function (level) {
    var grid = level.grid, rows = grid.length, cols = grid[0].length;
    var m = {
      cols: cols, rows: rows, grid: grid,
      start: null, exit: null,
      fairies: [], crystals: [], keys: [], locks: [], barriers: [], hidden: [],
      switches: [], doors: [], portals: [], timed: [], vanish: [], shadows: [], walls: []
    };
    for (var y = 0; y < rows; y++) {
      m.walls.push([]);
      for (var x = 0; x < cols; x++) {
        var ch = grid[y].charAt(x), pt = { x: x, y: y };
        m.walls[y].push(ch === '#');
        if (ch === 'P') m.start = pt;
        else if (ch === 'E') m.exit = pt;
        else if (ch === 'F') m.fairies.push(pt);
        else if (ch === '*') m.crystals.push(pt);
        else if (ch === 'k') m.keys.push(pt);
        else if (ch === 'L') m.locks.push(pt);
        else if (ch === 'X') m.barriers.push(pt);
        else if (ch === 'h') m.hidden.push(pt);
        else if (ch === 't') m.timed.push(pt);
        else if (ch === 'v') m.vanish.push(pt);
        else if (ch === 's') m.shadows.push(pt);
        else if (ch >= 'a' && ch <= 'd') m.switches.push({ x: x, y: y, id: ch });
        else if (ch >= 'A' && ch <= 'D') m.doors.push({ x: x, y: y, id: ch.toLowerCase() });
        else if (ch >= '1' && ch <= '6') m.portals.push({ x: x, y: y, group: ch });
      }
    }
    /** True for solid wall tiles only (hidden passages are walkable). */
    m.isWall = function (x, y) {
      if (x < 0 || y < 0 || x >= cols || y >= rows) return true;
      return m.walls[y][x];
    };
    /** True for tiles that are drawn as walls, including hidden passages. */
    m.looksWall = function (x, y) {
      if (m.isWall(x, y)) return true;
      return grid[y].charAt(x) === 'h';
    };
    return m;
  };

  /** Cells reachable from `from` using 4-way moves, where `passable(x, y)` decides if a cell can be entered. */
  Maze.reachable = function (m, from, passable) {
    var seen = {}, queue = [from], key = function (p) { return p.x + ',' + p.y; };
    seen[key(from)] = true;
    var D = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (queue.length) {
      var c = queue.shift();
      for (var i = 0; i < 4; i++) {
        var n = { x: c.x + D[i][0], y: c.y + D[i][1] };
        if (m.isWall(n.x, n.y) || seen[key(n)] || !passable(n.x, n.y)) continue;
        seen[key(n)] = true;
        queue.push(n);
      }
    }
    return seen;
  };

  /** Structural checks on a level grid. Returns { ok, errors }. */
  Maze.validate = function (level) {
    var errors = [], grid = level.grid;
    var w = grid[0].length;
    grid.forEach(function (row, y) {
      if (row.length !== w) errors.push('row ' + y + ' has length ' + row.length + ', expected ' + w);
    });
    if (errors.length) return { ok: false, errors: errors };
    var m = Maze.parse(level);
    for (var x = 0; x < m.cols; x++) {
      if (!m.walls[0][x] || !m.walls[m.rows - 1][x]) errors.push('top/bottom border has a gap at x=' + x);
    }
    for (var y = 0; y < m.rows; y++) {
      if (!m.walls[y][0] || !m.walls[y][m.cols - 1]) errors.push('left/right border has a gap at y=' + y);
    }
    var count = (grid.join('').match(/P/g) || []).length;
    if (count !== 1) errors.push('expected exactly one start (P), found ' + count);
    if (!m.exit) errors.push('no exit (E)');
    if (!m.fairies.length) errors.push('no fairies (F)');
    var groups = {};
    m.portals.forEach(function (p) { groups[p.group] = (groups[p.group] || 0) + 1; });
    Object.keys(groups).forEach(function (g) { if (groups[g] < 2) errors.push('portal group ' + g + ' needs at least two portals'); });
    m.doors.forEach(function (d) {
      if (!m.switches.some(function (s) { return s.id === d.id; })) errors.push('door ' + d.id.toUpperCase() + ' at ' + d.x + ',' + d.y + ' has no switch');
    });
    if (m.start) {
      // with every door/barrier/lock opened, all objectives must still be connected (portals link their groups)
      var portalOf = {};
      m.portals.forEach(function (p) { portalOf[p.x + ',' + p.y] = p; });
      var seen = Maze.reachable(m, m.start, function () { return true; });
      m.portals.forEach(function (p) {
        if (seen[p.x + ',' + p.y]) {
          m.portals.filter(function (q) { return q.group === p.group; }).forEach(function (q) {
            if (!seen[q.x + ',' + q.y]) { var more = Maze.reachable(m, q, function () { return true; }); Object.keys(more).forEach(function (k) { seen[k] = true; }); }
          });
        }
      });
      var need = m.fairies.concat(m.exit ? [m.exit] : [], m.crystals, m.keys, m.switches);
      need.forEach(function (p) { if (!seen[p.x + ',' + p.y]) errors.push('unreachable tile at ' + p.x + ',' + p.y); });
    }
    return { ok: errors.length === 0, errors: errors };
  };

  FR.Maze = Maze;
})(window.FR = window.FR || {});
