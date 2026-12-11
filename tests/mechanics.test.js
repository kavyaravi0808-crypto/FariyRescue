var h = require('./harness');
var FR = h.load(['config.js', 'maze.js', 'levels.js', 'collision.js', 'player.js', 'fairy.js', 'game.js', 'switches.js']);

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
  var lv = { theme: 'cave', grid: grid };
  for (var k in extra) lv[k] = extra[k];
  g.loadMaze(lv);
  return g;
}

h.test('the mechanics module installs its rules on the game', function () {
  ['setupSwitches', 'toggleSwitch', 'doorAt', 'switchAt', 'lockAt', 'portalAt', 'portalPartner', 'teleportPlayer', 'timedIsOpen', 'vanishAt', 'portalLinks']
    .forEach(function (n) { h.assert(typeof FR.Game.prototype[n] === 'function', n); });
});

h.test('toggling a switch creates one beam per linked door, which fade away', function () {
  var g = make(['###########', '#PaA.A.B.FE#', '###########']);
  walk(g, [R]);
  h.eq(g.beams.length, 2, 'two A doors, B door is not linked');
  for (var i = 0; i < 100; i++) g.update(0.016, null);
  h.eq(g.beams.length, 0, 'beams expire');
});

h.test('every switch of a level has at least one door and every door has a switch', function () {
  FR.Levels.forEach(function (lv) {
    var m = FR.Maze.parse(lv);
    m.switches.forEach(function (s) { h.assert(m.doors.some(function (d) { return d.id === s.id; }), 'level ' + lv.id + ' switch ' + s.id + ' has a door'); });
    m.doors.forEach(function (d) { h.assert(m.switches.some(function (s) { return s.id === d.id; }), 'level ' + lv.id + ' door ' + d.id + ' has a switch'); });
  });
});

h.test('portal links: pairs link both ways, rings of three form a cycle', function () {
  var g = make(['###########', '#P1..1.2.2#', '#####.2####', '###########'].map(function (r, i) { return i === 2 ? '#########' + '##' : r; }));
  var links = g.portalLinks();
  h.eq(links.length, 4, 'pair 1 (2 links) + pair 2 (2 links)');
  var ring = make(['#########', '#P1.1.1.#', '#########']).portalLinks();
  h.eq(ring.length, 3);
  var seen = ring.map(function (l) { return l.a.x + '>' + l.b.x; }).sort().join(',');
  h.eq(seen, '2>4,4>6,6>2');
});

h.test('portals never share a group with a single member in any level', function () {
  FR.Levels.forEach(function (lv) {
    var m = FR.Maze.parse(lv), groups = {};
    m.portals.forEach(function (p) { groups[p.group] = (groups[p.group] || 0) + 1; });
    Object.keys(groups).forEach(function (k) { h.assert(groups[k] >= 2, 'level ' + lv.id + ' portal group ' + k); });
  });
});

h.test('no mover path crosses a portal, door, lock, barrier or switch (so teleports and gates stay predictable)', function () {
  FR.Levels.forEach(function (lv) {
    if (!lv.movers) return;
    var m = FR.Maze.parse(lv);
    var specials = {};
    [].concat(m.portals, m.doors, m.locks, m.barriers, m.switches, m.timed, m.vanish, m.fairies, m.keys).forEach(function (p) { specials[p.x + ',' + p.y] = true; });
    lv.movers.forEach(function (mv) {
      mv.path.forEach(function (c) { h.assert(!specials[c[0] + ',' + c[1]], 'level ' + lv.id + ' mover over ' + c.join(',')); });
    });
  });
});

h.test('switch states survive a restart as fresh state', function () {
  var g = make(['#########', '#PaA..FE#', '#########']);
  walk(g, [R]);
  h.assert(g.switches[0].on && g.doors[0].open);
  h.assert(g.beams.length > 0, 'a beam is live right after toggling');
  g.loadMaze(g.level);
  h.assert(!g.switches[0].on && !g.doors[0].open, 'reset');
  h.eq(g.beams.length, 0, 'beams cleared by a restart');
});

process.exitCode = h.run();
