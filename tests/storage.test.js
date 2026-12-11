var h = require('./harness');
var FR = h.load(['config.js', 'maze.js', 'levels.js', 'progress.js', 'audio.js', 'storage.js']);

function fakeStorage(opts) {
  opts = opts || {};
  var data = {};
  return {
    data: data,
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null; },
    setItem: function (k, v) { if (opts.full && k === FR.Storage.KEY) throw new Error('QuotaExceededError'); data[k] = String(v); },
    removeItem: function (k) { delete data[k]; }
  };
}
function install(ls) { Object.defineProperty(global, 'localStorage', { value: ls, configurable: true, writable: true }); }
function fresh() { FR.Progress.onSave = null; FR.Progress.restore(null); FR.Settings.restore({ sfx: true, music: true, hints: true, volume: 0.7 }); FR.Settings.listeners = []; FR.muted = false; }
function win(stars, score) { return { stars: stars, score: score, moves: 40, perfect: true }; }

h.test('progress, settings and mute survive a save and load', function () {
  var ls = fakeStorage(); install(ls); fresh();
  FR.Progress.complete(0, win(3, 900)); FR.Progress.complete(1, win(2, 700));
  FR.Settings.restore({ sfx: false, hints: false, volume: 0.25 }); FR.muted = true;
  h.assert(FR.Storage.write());
  fresh();
  h.assert(!FR.Progress.isDone(0));
  h.assert(FR.Storage.load());
  h.eq(FR.Progress.result(0).score, 900); h.eq(FR.Progress.result(1).stars, 2);
  h.assert(FR.Progress.isUnlocked(2) && !FR.Progress.isUnlocked(3));
  h.assert(FR.Progress.hasAchievement('first'));
  h.eq(FR.Settings.sfx, false); h.eq(FR.Settings.hints, false); h.eq(FR.Settings.volume, 0.25); h.eq(FR.muted, true);
});

h.test('a fresh browser has nothing to load', function () {
  install(fakeStorage()); fresh();
  h.eq(FR.Storage.read(), null);
  h.eq(FR.Storage.load(), false);
  h.assert(FR.Progress.isUnlocked(0) && !FR.Progress.isUnlocked(1));
});

h.test('corrupt, foreign or outdated saves are ignored safely', function () {
  var ls = fakeStorage(); install(ls); fresh();
  ls.data[FR.Storage.KEY] = '{not json';
  h.eq(FR.Storage.load(), false);
  ls.data[FR.Storage.KEY] = '"just a string"';
  h.eq(FR.Storage.load(), false);
  ls.data[FR.Storage.KEY] = JSON.stringify({ version: 999, progress: { done: { 0: win(3, 1) } } });
  h.eq(FR.Storage.load(), false);
  h.assert(!FR.Progress.isDone(0));
  ls.data[FR.Storage.KEY] = JSON.stringify({ version: FR.Storage.VERSION, progress: { done: { 0: 'x', 50: win(3, 1), 1: win(2, 5) } }, settings: { volume: 'loud' } });
  h.assert(FR.Storage.load());
  h.assert(!FR.Progress.isDone(0) && FR.Progress.isDone(1), 'only valid entries are kept');
  h.eq(FR.Settings.volume, 0.7);
});

h.test('missing, blocked or full storage never throws', function () {
  fresh();
  install(undefined);
  h.eq(FR.Storage.available(), false); h.eq(FR.Storage.write(), false); h.eq(FR.Storage.read(), null); FR.Storage.clear();
  install({ getItem: function () { throw new Error('SecurityError'); }, setItem: function () { throw new Error('SecurityError'); }, removeItem: function () { throw new Error('x'); } });
  h.eq(FR.Storage.available(), false); h.eq(FR.Storage.write(), false); h.eq(FR.Storage.load(), false);
  install(fakeStorage({ full: true }));
  h.eq(FR.Storage.write(), false, 'quota error is reported, not thrown');
});

h.test('autosave writes on level completion, settings change and reset', function () {
  var ls = fakeStorage(); install(ls); fresh();
  FR.Storage.autosave();
  h.eq(FR.Storage.read(), null);
  FR.Progress.complete(0, win(1, 100));
  h.assert(FR.Storage.read().progress.done[0], 'completion saved');
  FR.Settings.music = false; FR.Settings.changed();
  h.eq(FR.Storage.read().settings.music, false);
  FR.Progress.reset();
  h.eq(Object.keys(FR.Storage.read().progress.done).length, 0, 'reset is saved');
  h.eq(FR.Storage.read().settings.music, false, 'reset keeps settings');
});

h.test('clear removes the save', function () {
  var ls = fakeStorage(); install(ls); fresh();
  FR.Storage.write(); h.assert(FR.Storage.read());
  FR.Storage.clear(); h.eq(FR.Storage.read(), null);
});

h.test('unlocking persists across a reload for every level', function () {
  var ls = fakeStorage(); install(ls); fresh();
  FR.Storage.autosave();
  for (var i = 0; i < 6; i++) FR.Progress.complete(i, win(1, 10));
  fresh();
  FR.Storage.load();
  for (var j = 0; j <= 6; j++) h.assert(FR.Progress.isUnlocked(j), 'level ' + (j + 1) + ' unlocked');
  h.eq(FR.Progress.current(), 6);
  FR.Progress.complete(6, win(3, 10));
  h.assert(FR.Progress.hasAchievement('master'));
});

process.exitCode = h.run();
