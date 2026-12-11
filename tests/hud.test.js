var h = require('./harness');
var FR = h.load(['config.js', 'maze.js', 'levels.js', 'collision.js', 'player.js', 'fairy.js', 'game.js', 'switches.js']);

/* A tiny fake DOM so the HUD logic can be tested without a browser. */
var els = {};
FR.$ = function (id) {
  if (!els[id]) {
    var classes = {};
    els[id] = {
      id: id, textContent: '', style: {}, title: '',
      classList: { toggle: function (c, on) { classes[c] = on; }, contains: function (c) { return !!classes[c]; } },
      setAttribute: function () {}, querySelector: function () { return null; }
    };
  }
  return els[id];
};
require('../js/hud.js');

var R = { dx: 1, dy: 0 };
function walk(g, dirs) {
  dirs.forEach(function (d) {
    var guard = 0;
    g.queueMove(d);
    while (guard++ < 400 && (g.player.moving || g.player.buffer || guard < 3)) g.update(0.016, null);
  });
}
function start(level) {
  els = {};
  var g = new FR.Game();
  g.loadMaze(level);
  FR.HUD.attach(g);
  FR.HUD.levelStart(level);
  return g;
}
function text(id) { return FR.$(id).textContent; }

h.test('HUD shows level number, name and starting counters', function () {
  start(FR.Levels[0]);
  h.eq(text('hudLevel'), '1'); h.eq(text('hudLevelName'), 'Fairy Rescue Basics');
  h.eq(text('hudFairies'), '0/1'); h.eq(text('hudCrystals'), '0/3');
  h.eq(text('hudEnergy'), '∞'); h.eq(FR.$('hudEnergyBar').style.width, '100.0%');
  h.eq(text('hudProgressText'), '0%');
});

h.test('HUD counters follow rescues, crystals and keys', function () {
  var lv = { id: 9, name: 't', theme: 'forest' };
  lv.grid = ['###########', '#P*kF....E#', '###########'];
  var g = start(lv);
  walk(g, [R, R]);
  FR.HUD.refresh();
  h.eq(text('hudCrystals'), '1/1'); h.eq(text('hudKeys'), '1');
  walk(g, [R]);
  FR.HUD.refresh();
  h.eq(text('hudFairies'), '1/1');
  h.eq(text('hudProgressText'), '90%');
});

h.test('progress reaches 100% on victory', function () {
  var g = start({ id: 9, name: 't', theme: 'glade', grid: ['#####', '#PFE#', '#####'] });
  walk(g, [R, R]);
  FR.HUD.refresh();
  h.eq(g.state, 'won');
  h.eq(text('hudProgressText'), '100%');
});

h.test('energy meter shows energy, drains, and flags low energy', function () {
  var g = start({ id: 9, name: 't', theme: 'glade', energy: 10, grid: ['###############', '#P...........E#', '###############'] });
  h.eq(text('hudEnergy'), '10');
  walk(g, [R, R]);
  FR.HUD.refresh();
  h.eq(text('hudEnergy'), '8'); h.eq(FR.$('hudEnergyBar').style.width, '80.0%');
  h.assert(!FR.$('hudEnergyWrap').classList.contains('is-low'));
  walk(g, [R, R, R, R, R, R]);
  FR.HUD.refresh();
  h.eq(text('hudEnergy'), '2');
  h.assert(FR.$('hudEnergyWrap').classList.contains('is-low'), 'low flag at 20%');
});

h.test('under a move limit the meter shows moves left', function () {
  var g = start(FR.Levels[3]);
  h.eq(text('hudEnergy'), String(FR.Levels[3].moveLimit));
  walk(g, [{ dx: 0, dy: 1 }, { dx: 0, dy: 1 }]);
  FR.HUD.refresh();
  h.eq(text('hudEnergy'), String(FR.Levels[3].moveLimit - 2));
});

h.test('optional stats are only shown on levels that use them', function () {
  start(FR.Levels[0]);
  h.assert(!FR.$('hudKeysWrap').classList.contains('is-visible'), 'no keys on level 1');
  h.assert(!FR.$('hudTimerWrap').classList.contains('is-visible'), 'no timers on level 1');
  start(FR.Levels[2]);
  h.assert(FR.$('hudKeysWrap').classList.contains('is-visible'), 'keys on level 3');
  start(FR.Levels[3]);
  h.assert(FR.$('hudTimerWrap').classList.contains('is-visible'), 'timer on level 4');
  h.eq(text('hudTimer'), '3');
});

h.test('every HUD element id used by the script exists in index.html', function () {
  var html = require('fs').readFileSync(__dirname + '/../index.html', 'utf8');
  ['hudLevel', 'hudLevelName', 'hudFairies', 'hudCrystals', 'hudKeys', 'hudKeysWrap', 'hudTimer', 'hudTimerWrap', 'hudEnergy',
   'hudEnergyBar', 'hudEnergyWrap', 'hudProgress', 'hudProgressText', 'btnPause', 'btnRestart', 'btnSound'].forEach(function (id) {
    h.assert(html.indexOf('id="' + id + '"') >= 0, id + ' missing from index.html');
  });
});

process.exitCode = h.run();
