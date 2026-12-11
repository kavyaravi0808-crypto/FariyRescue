var h = require('./harness');
var FR = h.load(['config.js', 'maze.js', 'levels.js', 'progress.js']);

var els = {};
function node(id) {
  var n = { id: id, hidden: false, textContent: '', children: [], style: { setProperty: function () {} }, attrs: {}, listeners: {},
    appendChild: function (c) { n.children.push(c); return c; },
    setAttribute: function (k, v) { n.attrs[k] = v; },
    addEventListener: function (e, f) { n.listeners[e] = f; }, focus: function () { n.focused = true; } };
  Object.defineProperty(n, 'innerHTML', { set: function () { n.children = []; }, get: function () { return ''; } });
  return n;
}
FR.$ = function (id) { return els[id] || (els[id] = node(id)); };
global.document = { createElementNS: function () { return node('x'); } };
FR.UI = { bind: function (id, fn) { FR.$(id).addEventListener('click', fn); } };
require('../js/overlays.js');
var O = FR.Overlays;

function info(o) { return Object.assign({ fairies: 2, fairiesTotal: 2, crystals: 3, crystalsTotal: 4, moves: 60, par: 52, score: 812, stars: 2, perfect: false }, o || {}); }
function res(o) { return Object.assign({ first: true, improved: true, newAchievements: [] }, o || {}); }

h.test('only one panel is visible at a time', function () {
  O.showPause();
  h.assert(!FR.$('ovPause').hidden && FR.$('ovWin').hidden && FR.$('ovLose').hidden && !FR.$('overlay').hidden);
  O.showLose('energy');
  h.assert(FR.$('ovPause').hidden && !FR.$('ovLose').hidden);
  O.hide();
  h.assert(FR.$('overlay').hidden && O.current() === null);
});

h.test('every game-over reason has its own message', function () {
  h.assert(O.LOSE_TEXT.energy && O.LOSE_TEXT.moves && O.LOSE_TEXT['default']);
  O.showLose('energy'); var a = FR.$('loseMsg').textContent;
  O.showLose('moves'); var b = FR.$('loseMsg').textContent;
  O.showLose('whatever'); var c = FR.$('loseMsg').textContent;
  h.assert(a !== b && b !== c && a !== c);
  h.eq(FR.$('btnRetry').focused, true);
});

h.test('victory screen shows fairies, crystals, moves, score and stars', function () {
  O.showWin(info(), { level: FR.Levels[1], levelIndex: 1, hasNext: true, result: res() });
  h.eq(FR.$('winFairies').textContent, '2/2');
  h.eq(FR.$('winCrystals').textContent, '3/4');
  h.eq(FR.$('winMoves').textContent, '60');
  h.eq(FR.$('winMovesLabel').textContent, 'Moves (par 52)');
  h.eq(FR.$('winScore').textContent, '812');
  h.eq(FR.$('ovWinTitle').textContent, 'Rescue Successful');
  h.eq(FR.$('btnNext').textContent, 'Next Level');
  h.eq(FR.$('winStars').children.length, 3);
  h.eq(FR.$('winStars').children.filter(function (c) { return c.attrs['class'] === 'on'; }).length, 2);
  h.assert(FR.$('winBanner').hidden);
});

h.test('level 7 shows the MASTER FAIRY RESCUER banner and Level Select', function () {
  FR.Progress.reset();
  for (var i = 0; i < 7; i++) FR.Progress.complete(i, { stars: 3, score: 1, moves: 1 });
  O.showWin(info({ stars: 3 }), { level: FR.Levels[6], levelIndex: 6, hasNext: false, result: res({ newAchievements: [{ name: 'MASTER FAIRY RESCUER' }] }) });
  h.assert(!FR.$('winBanner').hidden);
  h.eq(FR.$('ovWinTitle').textContent, 'Rescue Complete!');
  h.eq(FR.$('btnNext').textContent, 'Level Select');
});

h.test('personal-best and achievement notes', function () {
  O.showWin(info(), { level: FR.Levels[0], levelIndex: 0, hasNext: true, result: res({ first: false, improved: true }) });
  h.eq(FR.$('winNote').textContent, 'New personal best!');
  O.showWin(info(), { level: FR.Levels[0], levelIndex: 0, hasNext: true, result: res({ newAchievements: [{ name: 'First Rescue' }] }) });
  h.eq(FR.$('winNote').textContent, 'Achievement: First Rescue');
});

h.test('wire() binds all eight overlay buttons to the right callbacks', function () {
  var hits = [];
  var names = ['resume', 'restart', 'menu', 'next'];
  var cb = {}; names.forEach(function (n) { cb[n] = function () { hits.push(n); }; });
  O.wire(cb);
  ['btnResume', 'btnPauseRestart', 'btnPauseMenu', 'btnNext', 'btnWinReplay', 'btnWinMenu', 'btnRetry', 'btnLoseMenu']
    .forEach(function (id) { FR.$(id).listeners.click(); });
  h.eq(hits.join(), 'resume,restart,menu,next,restart,menu,restart,menu');
});

h.test('every overlay element id exists in index.html', function () {
  var html = require('fs').readFileSync(__dirname + '/../index.html', 'utf8');
  ['overlay', 'fxCanvas', 'ovPause', 'ovWin', 'ovLose', 'btnResume', 'btnPauseRestart', 'btnPauseMenu', 'btnNext', 'btnWinReplay',
    'btnWinMenu', 'btnRetry', 'btnLoseMenu', 'winStars', 'winBanner', 'winFairies', 'winCrystals', 'winMoves', 'winMovesLabel', 'winScore',
    'winNote', 'winStory', 'loseMsg', 'ovWinTitle', 'ovLoseTitle'].forEach(function (id) {
    h.assert(html.indexOf('id="' + id + '"') >= 0, 'missing #' + id);
  });
});

process.exitCode = h.run();
