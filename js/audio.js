/* Sound: all effects and the ambient music are synthesised with the Web Audio API (no audio files needed).
 * FR.Settings holds the player's preferences; FR.Audio plays sounds and maps game events to them. */
(function (FR) {
  'use strict';

  FR.Settings = {
    sfx: true, music: true, hints: true, volume: 0.7,
    listeners: [],
    onChange: function (fn) { this.listeners.push(fn); },
    changed: function () { var s = this; s.listeners.forEach(function (fn) { fn(s); }); },
    snapshot: function () { return { sfx: this.sfx, music: this.music, hints: this.hints, volume: this.volume }; },
    restore: function (d) {
      if (!d || typeof d !== 'object') return;
      if (typeof d.sfx === 'boolean') this.sfx = d.sfx;
      if (typeof d.music === 'boolean') this.music = d.music;
      if (typeof d.hints === 'boolean') this.hints = d.hints;
      if (typeof d.volume === 'number' && isFinite(d.volume)) this.volume = Math.max(0, Math.min(1, d.volume));
    }
  };

  var ctx = null, master = null, sfxBus = null, musicBus = null, noiseBuf = null;
  var musicTimer = 0, nextNote = 0, noteIndex = 0, musicRoot = 220;
  var lastPlayed = {};
  var stats = { voices: 0, played: 0 };

  var SCALE = [0, 3, 5, 7, 10, 12, 15, 17];   // minor pentatonic, two octaves
  function hz(root, semis) { return root * Math.pow(2, semis / 12); }

  function audible() { return !FR.muted && ctx && ctx.state !== 'closed'; }

  function unlock() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try {
        ctx = new AC();
        master = ctx.createGain(); sfxBus = ctx.createGain(); musicBus = ctx.createGain();
        sfxBus.connect(master); musicBus.connect(master); master.connect(ctx.destination);
        applyVolume();
      } catch (e) { ctx = null; return false; }
    }
    if (ctx.state === 'suspended' && ctx.resume) ctx.resume();
    return true;
  }

  function applyVolume() {
    if (!ctx) return;
    var m = FR.muted ? 0 : FR.Settings.volume;
    master.gain.value = m;
    sfxBus.gain.value = FR.Settings.sfx ? 1 : 0;
    musicBus.gain.value = FR.Settings.music ? 0.32 : 0;
  }

  /** One enveloped oscillator. */
  function tone(f, dur, o) {
    o = o || {};
    var t0 = ctx.currentTime + (o.delay || 0);
    var osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f, t0);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t0 + dur);
    var v = o.vol == null ? 0.18 : o.vol, a = o.attack || 0.008;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(o.bus || sfxBus);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
    stats.voices++;
  }

  function noise(dur, o) {
    o = o || {};
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    var t0 = ctx.currentTime + (o.delay || 0);
    var src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf; src.loop = true;
    f.type = 'bandpass'; f.frequency.setValueAtTime(o.from || 400, t0);
    if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(o.vol || 0.12, t0 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(sfxBus);
    src.start(t0); src.stop(t0 + dur + 0.05);
    stats.voices++;
  }

  function notes(list, step, o) {
    list.forEach(function (f, i) { tone(f, (o && o.len) || 0.3, { delay: i * step, type: (o && o.type) || 'triangle', vol: (o && o.vol) || 0.16 }); });
  }

  var C5 = 523.25, E5 = 659.25, G5 = 783.99, C6 = 1046.5;

  var SOUNDS = {
    click: function () { tone(660, 0.07, { type: 'triangle', vol: 0.1, to: 880 }); },
    step: function () { tone(420 + Math.random() * 40, 0.06, { type: 'sine', vol: 0.05, to: 320 }); },
    blocked: function () { tone(150, 0.12, { type: 'triangle', vol: 0.14, to: 90 }); },
    crystal: function () { notes([E5 * 1.5, C6 * 1.2], 0.07, { len: 0.28, type: 'sine', vol: 0.15 }); },
    rescue: function () { notes([C5, E5, G5, C6], 0.09, { len: 0.4, type: 'triangle', vol: 0.17 }); tone(C6 * 2, 0.5, { delay: 0.34, vol: 0.06 }); },
    allRescued: function () { notes([G5, C6, E5 * 2, G5 * 2], 0.08, { len: 0.5, type: 'sine', vol: 0.15 }); },
    switch: function () { tone(300, 0.1, { type: 'square', vol: 0.07, to: 520 }); tone(900, 0.2, { delay: 0.06, type: 'sine', vol: 0.12 }); },
    key: function () { notes([880, 1318.5], 0.08, { len: 0.3, type: 'sine', vol: 0.14 }); },
    unlock: function () { tone(110, 0.2, { type: 'triangle', vol: 0.2, to: 70 }); notes([C5, G5], 0.1, { len: 0.35, vol: 0.13 }); },
    barrierOpen: function () { noise(0.9, { from: 300, to: 3200, vol: 0.12 }); notes([C5, E5, G5, C6, E5 * 2], 0.07, { len: 0.6, type: 'sine', vol: 0.12 }); },
    teleport: function () { tone(260, 0.45, { type: 'sine', vol: 0.15, to: 1500 }); noise(0.4, { from: 500, to: 2500, vol: 0.07 }); },
    secret: function () { notes([1174.7, 1568, 1976], 0.06, { len: 0.35, type: 'sine', vol: 0.1 }); },
    vanish: function () { tone(700, 0.3, { type: 'sine', vol: 0.1, to: 200 }); },
    shadow: function () { tone(120, 0.35, { type: 'sawtooth', vol: 0.06, to: 80 }); tone(125, 0.35, { type: 'sine', vol: 0.12, to: 70 }); },
    timer: function () { tone(520, 0.07, { type: 'square', vol: 0.05 }); tone(390, 0.07, { delay: 0.1, type: 'square', vol: 0.04 }); },
    warn: function () { tone(440, 0.12, { type: 'square', vol: 0.07 }); tone(440, 0.12, { delay: 0.2, type: 'square', vol: 0.07 }); },
    pause: function () { tone(500, 0.12, { type: 'triangle', vol: 0.1, to: 330 }); },
    resume: function () { tone(330, 0.12, { type: 'triangle', vol: 0.1, to: 500 }); },
    win: function () {
      notes([C5, E5, G5, C6], 0.12, { len: 0.5, type: 'triangle', vol: 0.18 });
      notes([G5, C6, E5 * 2, G5 * 2], 0.12, { len: 0.9, type: 'sine', vol: 0.14 }); 
      tone(C6, 1.2, { delay: 0.52, vol: 0.1, type: 'triangle' });
    },
    finale: function () {
      SOUNDS.win();
      [0.7, 1.1, 1.5, 1.9].forEach(function (d, i) { notes([C6 * (1 + i * 0.12), G5 * 2], 0.08, { len: 0.8, type: 'sine', vol: 0.1 }); noise(0.5, { delay: d, from: 1500, to: 6000, vol: 0.06 }); });
    },
    lose: function () { notes([392, 330, 262, 196], 0.18, { len: 0.5, type: 'triangle', vol: 0.15 }); }
  };

  /** Minimum gap (s) between repeats of a sound, so spammed keys don't turn into noise. */
  var COOLDOWN = { step: 0.05, blocked: 0.18, shadow: 0.2, timer: 0.25, click: 0.04 };

  function play(name) {
    if (!FR.Settings.sfx || !audible() || !SOUNDS[name]) return false;
    var now = ctx.currentTime, gap = COOLDOWN[name] || 0;
    if (gap && lastPlayed[name] != null && now - lastPlayed[name] < gap) return false;
    lastPlayed[name] = now;
    SOUNDS[name]();
    stats.played++;
    return true;
  }

  /* ---- ambient music: a slow, wandering pentatonic melody over a soft pad ---- */

  function scheduleMusic() {
    if (!ctx || !FR.Settings.music || FR.muted) return;
    while (nextNote < ctx.currentTime + 0.6) {
      var t = Math.max(0, nextNote - ctx.currentTime);
      var step = noteIndex % 16;
      if (step % 8 === 0) {   // pad chord
        [0, 7, 12].forEach(function (s) { tone(hz(musicRoot / 2, s), 3.6, { bus: musicBus, delay: t, type: 'sine', vol: 0.12, attack: 0.9 }); });
      }
      if (Math.random() < 0.72) {
        var n = SCALE[(Math.random() * SCALE.length) | 0];
        tone(hz(musicRoot, n), 1.4, { bus: musicBus, delay: t, type: 'triangle', vol: 0.14, attack: 0.03 });
      }
      noteIndex++;
      nextNote += 0.55;
    }
  }

  function startMusic(root) {
    if (!unlock()) return;
    if (root) musicRoot = root;
    stopMusic();
    nextNote = ctx.currentTime + 0.1;
    musicTimer = setInterval(scheduleMusic, 200);
    scheduleMusic();
  }
  function stopMusic() { if (musicTimer) { clearInterval(musicTimer); musicTimer = 0; } }

  /** Each realm gets its own key so the music changes with the scenery. */
  var ROOTS = [220, 246.9, 196, 261.6, 174.6, 207.7, 233.1];

  FR.Audio = {
    SOUNDS: SOUNDS,
    stats: stats,
    unlock: unlock,
    context: function () { return ctx; },
    play: play,
    refresh: function () {
      applyVolume();
      if (!FR.Settings.music || FR.muted) stopMusic();
      else if (ctx && !musicTimer && this.musicWanted) startMusic();
    },
    /** Start the ambient track for level index i (0-based). */
    music: function (i) {
      this.musicWanted = true;
      var root = ROOTS[i % ROOTS.length];
      if (!FR.Settings.music || FR.muted) { musicRoot = root; return; }
      if (musicTimer && root === musicRoot) return;   // restarting the same level keeps the track going
      startMusic(root);
    },
    stopMusic: function () { this.musicWanted = false; stopMusic(); },
    isPlayingMusic: function () { return !!musicTimer; },
    musicWanted: false,

    /** Map game events to sounds. */
    attach: function (game) {
      var map = {
        step: 'step', blocked: 'blocked', crystal: 'crystal', rescue: 'rescue', allRescued: 'allRescued',
        key: 'key', unlock: 'unlock', barrierOpen: 'barrierOpen', secret: 'secret', vanish: 'vanish',
        shadow: 'shadow', lowEnergy: 'warn', lowMoves: 'warn', pause: 'pause', resume: 'resume',
        timersChanged: 'timer', lockBlocked: 'blocked', doorBlocked: 'blocked', barrierBlocked: 'blocked'
      };
      Object.keys(map).forEach(function (ev) { game.on(ev, function () { play(map[ev]); }); });
      game.on('switch', function () { play('switch'); });
      game.on('teleport', function () { play('teleport'); });
      game.on('win', function () { play(game.level && game.level.id === FR.Levels.length ? 'finale' : 'win'); });
      game.on('lose', function () { play('lose'); });
    }
  };

  FR.Settings.onChange(function () { FR.Audio.refresh(); });
})(window.FR = window.FR || {});
