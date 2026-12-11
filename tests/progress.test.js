var h = require('./harness');
var FR = h.load(['config.js', 'maze.js', 'levels.js', 'progress.js']);
var P = FR.Progress;
function win(stars, score, moves, perfect) { return { stars: stars, score: score, moves: moves, perfect: !!perfect }; }

h.test('only level 1 is unlocked on a fresh save', function () {
  P.reset();
  h.assert(P.isUnlocked(0));
  for (var i = 1; i < FR.Levels.length; i++) h.assert(!P.isUnlocked(i), 'level ' + (i + 1) + ' should be locked');
  h.eq(P.current(), 0);
});

h.test('completing a level unlocks exactly the next one', function () {
  P.reset();
  var r = P.complete(0, win(2, 500, 60));
  h.assert(r.first);
  h.assert(P.isUnlocked(1) && !P.isUnlocked(2));
  h.eq(P.current(), 1);
  h.eq(P.next(0), 1);
  h.eq(P.next(FR.Levels.length - 1), -1);
});

h.test('replaying keeps the best stars, score and fewest moves', function () {
  P.reset();
  P.complete(0, win(3, 900, 50, true));
  var r = P.complete(0, win(1, 400, 70));
  h.assert(!r.first && !r.improved);
  var best = P.result(0);
  h.eq(best.stars, 3); h.eq(best.score, 900); h.eq(best.moves, 50); h.assert(best.perfect);
  P.complete(0, win(3, 1000, 48));
  h.eq(P.result(0).score, 1000); h.eq(P.result(0).moves, 48);
});

h.test('achievements unlock once and MASTER FAIRY RESCUER needs level 7', function () {
  P.reset();
  var r = P.complete(0, win(1, 100, 50));
  h.eq(r.newAchievements.map(function (a) { return a.id; }).join(), 'first');
  h.eq(P.complete(0, win(1, 100, 50)).newAchievements.length, 0, 'not awarded twice');
  for (var i = 1; i < 6; i++) P.complete(i, win(1, 100, 50));
  h.assert(!P.hasAchievement('master'));
  var last = P.complete(6, win(2, 100, 50));
  h.assert(last.newAchievements.some(function (a) { return a.name === 'MASTER FAIRY RESCUER'; }));
  h.assert(P.hasAchievement('master'));
});

h.test('snapshot / restore round-trips and rejects junk', function () {
  P.reset();
  P.complete(0, win(2, 300, 55)); P.complete(1, win(3, 700, 33, true));
  var snap = JSON.parse(JSON.stringify(P.snapshot()));
  P.reset();
  P.restore(snap);
  h.eq(P.result(1).score, 700); h.assert(P.isUnlocked(2)); h.assert(P.hasAchievement('first'));
  P.restore({ done: { 99: win(1, 1, 1), 0: 'x', 1: { score: 5, stars: 1, moves: 2 } }, earned: null });
  h.assert(!P.isDone(0) && P.isDone(1), 'invalid entries are dropped');
  P.restore(null);
  h.assert(!P.isDone(1));
});

h.test('onSave fires with a snapshot on completion and reset', function () {
  var calls = 0, last = null;
  P.onSave = function (s) { calls++; last = s; };
  P.reset(); P.complete(0, win(1, 10, 10));
  h.eq(calls, 2); h.assert(last.done[0]);
  P.onSave = null;
});

h.test('total stars adds the best of each level', function () {
  P.reset();
  P.complete(0, win(3, 1, 1)); P.complete(1, win(2, 1, 1));
  h.eq(P.totalStars(), 5);
});

h.test('level cards and legend render in a fake DOM', function () {
  P.reset(); P.complete(0, win(3, 100, 50, true));
  function node(tag) {
    var n = { tag: tag, children: [], attrs: {}, className: '', textContent: '', style: {}, listeners: {},
      appendChild: function (c) { n.children.push(c); return c; },
      setAttribute: function (k, v) { n.attrs[k] = v; if (k === 'class') n.className = v; },
      setAttributeNS: function (a, k, v) { n.attrs[k] = v; },
      addEventListener: function (e, f) { n.listeners[e] = f; },
      getContext: function () { return null; },
      createTextNode: null };
    Object.defineProperty(n, 'innerHTML', { set: function () { n.children = []; }, get: function () { return ''; } });
    return n;
  }
  global.document = {
    createElement: node, createElementNS: function (ns, t) { return node(t); },
    createTextNode: function (t) { return { text: t }; }
  };
  var grid = node('div'), ach = node('div'), legend = node('ul');
  FR.$ = function (id) { return { levelGrid: grid, achievements: ach, howLegend: legend }[id]; };
  FR.UI = { hint: function () {} };
  require('../js/screens.js');
  var picked = -1;
  FR.Screens.renderLevels(function (i) { picked = i; });
  h.eq(grid.children.length, 7);
  h.assert(/is-done/.test(grid.children[0].className));
  h.assert(!/is-locked/.test(grid.children[1].className));
  h.assert(/is-locked/.test(grid.children[2].className));
  grid.children[1].listeners.click(); h.eq(picked, 1);
  picked = -1; grid.children[2].listeners.click(); h.eq(picked, -1, 'locked cards do not start');
  h.eq(ach.children.length, P.ACHIEVEMENTS.length);
  FR.Screens.renderLegend();
  h.eq(legend.children.length, FR.Screens.LEGEND.length);
});

process.exitCode = h.run();
