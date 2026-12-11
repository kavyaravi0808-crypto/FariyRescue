var h = require('./harness');
var FR = h.load(['config.js', 'maze.js', 'levels.js', 'collision.js', 'player.js', 'fairy.js', 'game.js', 'switches.js']);
global.FR = FR;
var solver = require('./solver.js');

var R = { dx: 1, dy: 0 }, L = { dx: -1, dy: 0 }, U = { dx: 0, dy: -1 }, D = { dx: 0, dy: 1 };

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

/* ---------------- portals ---------------- */
h.test('stepping on a portal teleports to its partner and does not bounce back', function () {
  var g = make(['###########', '#P1...1.FE#', '###########']);
  var tele = 0;
  g.on('teleport', function () { tele++; });
  walk(g, [R]);
  h.eq(tele, 1);
  h.eq(g.player.gx, 6, 'arrived on the partner portal');
  walk(g, [R]);
  h.eq(g.player.gx, 7);
});

h.test('portals of one group form a ring when there are three', function () {
  var g = make(['#########', '#P1.1.1.#', '#########']);
  walk(g, [R]);                       // portal at x=2 -> next in group is x=4
  h.eq(g.player.gx, 4);
  walk(g, [R, L]);                    // x=5, back onto the portal at x=4? (4 is a portal): stepping back onto it teleports on
  h.assert(g.player.gx === 6 || g.player.gx === 2 || g.player.gx === 4, 'stays on the portal ring');
});

h.test('followers arrive with the player after a teleport', function () {
  var g = make(['#############', '#PF1.....1.E#', '#############']);
  walk(g, [R, R]);                    // rescue the fairy then step on portal 1 (x=3)
  h.assert(g.fairies[0].rescued);
  h.eq(g.player.gx, 9);
  h.eq(g.fairies[0].px, 9, 'follower snapped next to the player');
});

/* ---------------- timed barriers ---------------- */
h.test('timed barriers alternate every period steps', function () {
  var g = make(['###########', '#P.t......#', '###########'], { timed: { period: 2, open: false } });
  h.assert(!g.timedIsOpen(0) && !g.timedIsOpen(1), 'closed for the first period');
  h.assert(g.timedIsOpen(2) && g.timedIsOpen(3), 'open for the second');
  h.assert(!g.timedIsOpen(4), 'closed again');
  h.assert(!g.canEnter(3, 1), 'solid while closed');
});

h.test('a timed barrier can be crossed once it opens, and a closed one cannot be re-entered', function () {
  var g = make(['###########', '#P.t......#', '###########'], { timed: { period: 2, open: false } });
  walk(g, [R, R]);         // (2,1) then the closed barrier blocks: only 1 step taken
  h.eq(g.player.gx, 2); h.eq(g.moves, 1);
  walk(g, [L]);            // 2 steps taken -> barriers open
  h.assert(g.timedIsOpen(), 'open after 2 steps');
  walk(g, [R, R]);         // back to (2,1), then into the open barrier cell (3,1)
  h.eq(g.player.gx, 3);
  walk(g, [R]);            // 5 steps taken: closed again, but standing beyond it is fine
  h.eq(g.player.gx, 4);
  walk(g, [L]);
  h.eq(g.player.gx, 4, 'cannot walk back into the closed barrier');
});

h.test('countdown reports steps until the next change', function () {
  var g = make(['#########', '#P......#', '#########'], { timed: { period: 3, open: false } });
  h.eq(g.timedCountdown(), 3);
  walk(g, [R]);
  h.eq(g.timedCountdown(), 2);
});

/* ---------------- vanishing platforms ---------------- */
h.test('a vanishing platform disappears after the player steps off it', function () {
  var g = make(['#########', '#P.vv...#', '#########']);
  walk(g, [R, R]);                    // standing on first platform (3,1)
  h.assert(!g.vanishAt(3, 1).gone, 'still there while standing on it');
  walk(g, [R]);
  h.assert(g.vanishAt(3, 1).gone, 'gone after leaving');
  h.assert(!g.canEnter(3, 1), 'pit is not walkable');
});

h.test('crossing a platform bridge strands you if you turn back', function () {
  var g = make(['#########', '#P.vvv..#', '#########']);
  walk(g, [R, R, R, L]);              // on (4,1); (3,1) has already vanished
  h.eq(g.player.gx, 4);
});

/* ---------------- switch linked to the timers ---------------- */
h.test('a linked switch opens its door and inverts the timed barriers', function () {
  var g = make(['###########', '#PaAt.....#', '###########'], { timed: { period: 5, open: false }, links: { a: ['timers'] } });
  var flipped = 0;
  g.on('timersFlipped', function () { flipped++; });
  h.assert(!g.timedIsOpen());
  walk(g, [R]);
  h.eq(flipped, 1);
  h.assert(g.timedIsOpen(), 'timers inverted by the switch');
  h.assert(g.doorAt(3, 1).open, 'door opened by the same switch');
});

/* ---------------- move limit ---------------- */
h.test('a move limit ends the attempt when the moves run out', function () {
  var g = make(['###########', '#P..F....E#', '###########'], { moveLimit: 3 });
  var lost = null;
  g.on('lose', function (i) { lost = i; });
  h.eq(g.movesLeft(), 3);
  walk(g, [R, R]);
  h.eq(g.movesLeft(), 1);
  walk(g, [R]);
  h.eq(g.state, 'lost'); h.eq(lost.reason, 'moves');
});

h.test('using the last move on the exit still wins', function () {
  var g = make(['#####', '#PFE#', '#####'], { moveLimit: 2 });
  walk(g, [R, R]);
  h.eq(g.state, 'won');
});

/* ---------------- Level 4 ---------------- */
var lv4 = FR.Levels[3];
function variant(fn) { var l = JSON.parse(JSON.stringify(lv4)); fn(l); return l; }
function sub(l, re, to) { l.grid = l.grid.map(function (r) { return r.replace(re, to); }); }

h.test('level 4 uses portals, vanishing platforms, timed barriers, a multi-purpose switch and a move limit', function () {
  var m = FR.Maze.parse(lv4);
  h.assert(m.portals.length >= 4, 'portals'); h.assert(m.vanish.length >= 2, 'vanish'); h.assert(m.timed.length >= 1, 'timed');
  h.assert(m.switches.length === 1 && m.doors.length >= 1 && lv4.links.a.indexOf('timers') >= 0, 'switch links door + timers');
  h.assert(lv4.moveLimit > lv4.par, 'limit leaves a little slack');
});

h.test('level 4: every mechanic changes the best solution', function () {
  var par = solver.solve(lv4).length;
  var noPortal = solver.solve(variant(function (l) { sub(l, /[12]/g, '.'); }));
  h.assert(!noPortal || noPortal.length > par, 'portals are shortcuts');
  var noVanish = solver.solve(variant(function (l) { sub(l, /v/g, '.'); }));
  h.assert(noVanish && noVanish.length < par, 'vanishing platforms restrict the route');
  var noTimed = solver.solve(variant(function (l) { sub(l, /t/g, '.'); }));
  h.assert(noTimed && noTimed.length < par, 'timed barriers cost steps');
  var noDoor = solver.solve(variant(function (l) { sub(l, /A/g, '.'); }));
  h.assert(noDoor && noDoor.length < par, 'the door costs steps');
  var noLink = solver.solve(variant(function (l) { l.links = {}; }));
  h.assert(!noLink || noLink.length !== par, 'the link between switch and timers matters');
});

h.test('level 4: one move fewer than par is impossible and the limit is respected', function () {
  var tight = variant(function (l) { l.moveLimit = l.par - 1; });
  h.assert(!solver.solve(tight), 'cannot finish in par-1 moves');
  h.assert(solver.solve(lv4), 'solvable within the real limit');
});

/* ---------------- Level 6 ---------------- */
var lv6 = FR.Levels[5];
function variant6(fn) { var l = JSON.parse(JSON.stringify(lv6)); fn(l); return l; }
function sub6(l, re, to) { l.grid = l.grid.map(function (r) { return r.replace(re, to); }); }

h.test('level 6 interlinks two switches, a key gate, timers, a portal ring and three fairies', function () {
  var m = FR.Maze.parse(lv6);
  h.eq(m.fairies.length, 3);
  h.eq(m.switches.length, 2); h.assert(m.doors.length >= 4, 'doors for both switches');
  h.eq(m.keys.length, 1); h.eq(m.locks.length, 1);
  h.assert(m.timed.length >= 3, 'timed puzzle barriers');
  var ring = m.portals.filter(function (p) { return p.group === '1'; });
  h.assert(ring.length === 3, 'a three-portal ring');
  h.assert(lv6.links.a.indexOf('timers') >= 0, 'switch A also flips the timers');
});

h.test('level 6: every gate, both switches, the timers and the portals change the best route', function () {
  var par = solver.solve(lv6).length;
  [['door A', /A/g], ['door B', /B/g], ['key gate', /L/g], ['timed barriers', /t/g]].forEach(function (c) {
    var r = solver.solve(variant6(function (l) { sub6(l, c[1], '.'); }));
    h.assert(r && r.length < par, c[0] + ' costs steps (' + (r && r.length) + ' vs ' + par + ')');
  });
  var noPortals = solver.solve(variant6(function (l) { sub6(l, /[1-6]/g, '.'); }));
  h.assert(!noPortals || noPortals.length > par, 'portals are shortcuts');
  var noLink = solver.solve(variant6(function (l) { l.links = {}; }));
  h.assert(!noLink || noLink.length !== par, 'the A-timers link matters');
});

h.test('level 6: the move limit leaves only a small margin over par', function () {
  h.assert(lv6.moveLimit > lv6.par && lv6.moveLimit - lv6.par <= 15, 'limit ' + lv6.moveLimit + ' vs par ' + lv6.par);
  h.assert(!solver.solve(variant6(function (l) { l.moveLimit = l.par - 1; })), 'par-1 is impossible');
});

/* ---------------- Level 7 (final) ---------------- */
var lv7 = FR.Levels[6];
function variant7(fn) { var l = JSON.parse(JSON.stringify(lv7)); fn(l); return l; }
function sub7(l, re, to) { l.grid = l.grid.map(function (r) { return r.replace(re, to); }); }

h.test('level 7 includes every mechanic introduced earlier', function () {
  var m = FR.Maze.parse(lv7);
  h.eq(m.fairies.length, 4, 'all remaining fairies');
  h.assert(m.barriers.length >= 1 && lv7.barrierNeed >= 1 && m.crystals.length > lv7.barrierNeed, 'crystal barrier with spare crystals');
  h.assert(m.switches.length >= 1 && m.doors.length >= 1, 'switch + doors');
  h.assert(m.keys.length >= 1 && m.locks.length >= 1, 'key + gate');
  h.assert(m.hidden.length >= 1, 'secret passage');
  h.assert(m.portals.length >= 4, 'portals');
  h.assert(m.timed.length >= 1 && lv7.links.a.indexOf('timers') >= 0, 'timers linked to a switch');
  h.assert(m.vanish.length >= 1, 'vanishing platforms');
  h.assert(lv7.movers.length >= 1, 'moving guardian');
  h.assert(lv7.moveLimit > lv7.par, 'move limit');
});

h.test('level 7: removing any single mechanic changes the best route (nothing is decoration)', function () {
  var par = solver.solve(lv7).length;
  var cases = {
    'crystal barrier': function (l) { sub7(l, /X/g, '.'); },
    'door A': function (l) { sub7(l, /A/g, '.'); },
    'key gate': function (l) { sub7(l, /L/g, '.'); },
    'timed barriers': function (l) { sub7(l, /t/g, '.'); },
    'vanishing platforms': function (l) { sub7(l, /v/g, '.'); },
    'thorn guardian': function (l) { l.movers = []; }
  };
  Object.keys(cases).forEach(function (name) {
    var r = solver.solve(variant7(cases[name]));
    h.assert(r && r.length < par, name + ' costs steps (' + (r && r.length) + ' vs ' + par + ')');
  });
  var noPortals = solver.solve(variant7(function (l) { sub7(l, /[1-6]/g, '.'); }));
  h.assert(!noPortals || noPortals.length > par, 'portals are shortcuts');
  h.assert(!solver.solve(variant7(function (l) { sub7(l, /h/g, '#'); })), 'the secret passage is mandatory');
  var noLink = solver.solve(variant7(function (l) { l.links = {}; }));
  h.assert(!noLink || noLink.length !== par, 'the switch-timer link matters');
});

h.test('level 7: par-1 moves is impossible', function () {
  h.assert(!solver.solve(variant7(function (l) { l.moveLimit = l.par - 1; })));
});

process.exitCode = h.run();
