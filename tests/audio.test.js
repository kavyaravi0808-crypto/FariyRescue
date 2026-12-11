var h = require('./harness');
var FR = h.load(['config.js', 'maze.js', 'levels.js']);

/* A recording stand-in for the Web Audio API. */
var made;
function param() { return { value: 0, setValueAtTime: function () {}, exponentialRampToValueAtTime: function () {} }; }
function node(kind) {
  var n = { kind: kind, gain: param(), frequency: param(), connect: function () {}, start: function () { made[kind]++; }, stop: function () {} };
  return n;
}
function MockAudio() {
  this.currentTime = 0; this.state = 'suspended'; this.sampleRate = 8000; this.destination = {};
  this.resume = function () { this.state = 'running'; };
  this.createGain = function () { return node('gain'); };
  this.createOscillator = function () { return node('osc'); };
  this.createBiquadFilter = function () { return node('filter'); };
  this.createBufferSource = function () { return node('noise'); };
  this.createBuffer = function (c, n) { return { getChannelData: function () { return new Float32Array(n); } }; };
}
function reset() { made = { osc: 0, noise: 0, gain: 0, filter: 0 }; FR.Audio.stats.played = 0; FR.Audio.stats.voices = 0; }

require('../js/audio.js');
var A = FR.Audio;

h.test('no Web Audio support: everything is a silent no-op', function () {
  delete global.AudioContext;
  h.eq(A.unlock(), false);
  h.eq(A.play('crystal'), false);
  A.music(0); A.stopMusic(); A.refresh();
});

h.test('every sound effect plays and creates voices', function () {
  global.AudioContext = MockAudio;
  h.assert(A.unlock());
  Object.keys(A.SOUNDS).forEach(function (name) {
    reset();
    h.assert(A.play(name), name + ' did not play');
    h.assert(A.stats.voices > 0, name + ' made no sound');
  });
  h.assert(Object.keys(A.SOUNDS).length >= 18);
});

h.test('sound effects respect the SFX setting and the mute button', function () {
  reset();
  FR.Settings.sfx = false; h.eq(A.play('rescue'), false);
  FR.Settings.sfx = true; FR.muted = true; h.eq(A.play('rescue'), false);
  FR.muted = false; h.assert(A.play('rescue'));
  h.eq(A.stats.played, 1);
});

h.test('rapid repeats of footsteps and bumps are throttled', function () {
  A.context().currentTime += 5;          // let earlier cooldowns expire
  reset();
  h.assert(A.play('blocked'));
  h.eq(A.play('blocked'), false, 'second bump in the same instant is dropped');
  A.context().currentTime += 0.5;
  h.assert(A.play('blocked'), 'allowed again after the cooldown');
});

h.test('game events trigger the matching sounds', function () {
  var handlers = {};
  var game = { level: FR.Levels[0], on: function (ev, fn) { (handlers[ev] = handlers[ev] || []).push(fn); } };
  A.attach(game);
  ['rescue', 'crystal', 'switch', 'teleport', 'barrierOpen', 'unlock', 'win', 'lose', 'pause', 'secret'].forEach(function (ev) {
    h.assert(handlers[ev], 'no handler for ' + ev);
  });
  reset();
  handlers.crystal[0]();
  h.eq(A.stats.played, 1);
  handlers.teleport[0]();
  h.eq(A.stats.played, 2);
  game.level = FR.Levels[6]; handlers.win[0](); h.eq(A.stats.played, 3, 'finale plays on level 7');
});

h.test('ambient music starts, honours mute / music setting and stops', function () {
  A.stopMusic(); FR.muted = false; FR.Settings.music = true;
  A.music(2);
  h.assert(A.isPlayingMusic());
  var before = made.osc;
  h.assert(before > 0, 'music scheduled notes immediately');
  A.music(2); h.assert(A.isPlayingMusic(), 'same level does not restart');
  FR.muted = true; A.refresh(); h.assert(!A.isPlayingMusic(), 'mute stops music');
  FR.muted = false; A.refresh(); h.assert(A.isPlayingMusic(), 'unmute resumes it');
  FR.Settings.music = false; FR.Settings.changed(); h.assert(!A.isPlayingMusic(), 'music toggle stops it');
  FR.Settings.music = true; FR.Settings.changed(); h.assert(A.isPlayingMusic());
  A.stopMusic(); h.assert(!A.isPlayingMusic());
  FR.Settings.music = true; FR.Settings.changed(); h.assert(!A.isPlayingMusic(), 'stays off once the level ended');
});

h.test('settings snapshot / restore clamps and ignores junk', function () {
  var S = FR.Settings;
  S.restore({ sfx: false, music: false, hints: false, volume: 3 });
  h.eq(S.sfx, false); h.eq(S.hints, false); h.eq(S.volume, 1);
  S.restore({ sfx: 'yes', volume: 'loud' }); h.eq(S.sfx, false); h.eq(S.volume, 1);
  S.restore(null);
  S.restore({ sfx: true, music: true, hints: true, volume: -2 }); h.eq(S.volume, 0);
  h.eq(JSON.stringify(Object.keys(S.snapshot())), JSON.stringify(['sfx', 'music', 'hints', 'volume']));
  S.restore({ volume: 0.7 });
});

h.test('settings and intro element ids exist in index.html', function () {
  var html = require('fs').readFileSync(__dirname + '/../index.html', 'utf8');
  ['setSfx', 'setMusic', 'setHints', 'setVolume', 'levelIntro', 'introNum', 'introName', 'introStory'].forEach(function (id) {
    h.assert(html.indexOf('id="' + id + '"') >= 0, 'missing #' + id);
  });
});

A.stopMusic();
process.exitCode = h.run();
