/* Heads-up display: level, fairy and crystal counters, the energy / moves meter, keys, the timer countdown and the
 * progress bar. refresh() is cheap enough to call every frame because it only touches the DOM when a value changed. */
(function (FR) {
  'use strict';

  var cache = {};
  var game = null;
  var muted = false;

  var BUMP = { hudFairies: 1, hudCrystals: 1, hudKeys: 1 };

  function setText(id, value) {
    if (cache[id] === value) return;
    var had = cache[id] !== undefined;
    cache[id] = value;
    var el = FR.$(id);
    if (!el) return;
    el.textContent = value;
    if (had && BUMP[id] && el.classList) {   // little pop when a counter changes
      el.classList.toggle('bump', false);
      void el.offsetWidth;
      el.classList.toggle('bump', true);
    }
  }

  function setStyle(id, prop, value) {
    var key = id + ':' + prop;
    if (cache[key] === value) return;
    cache[key] = value;
    var el = FR.$(id);
    if (el) el.style[prop] = value;
  }

  function toggleClass(id, cls, on) {
    var key = id + '.' + cls;
    if (cache[key] === on) return;
    cache[key] = on;
    var el = FR.$(id);
    if (el) el.classList.toggle(cls, on);
  }

  /** Share of the level done: fairies rescued make up 90%, reaching the exit the last 10%. */
  function progressOf(g) {
    if (g.state === 'won') return 100;
    var total = g.fairies.length || 1;
    return Math.min(99, Math.round(g.followers.length / total * 90));
  }

  FR.HUD = {
    /** Remember which game to show and describe the level (name, which optional stats are relevant). */
    attach: function (g) {
      game = g;
      cache = {};
    },

    /** Called when a level (re)starts. */
    levelStart: function (level) {
      cache = {};
      setText('hudLevel', String(level.id));
      setText('hudLevelName', level.name);
      var m = FR.Maze.parse(level);
      toggleClass('hudKeysWrap', 'is-visible', m.keys.length + m.locks.length > 0);
      toggleClass('hudTimerWrap', 'is-visible', m.timed.length > 0);
      this.refresh();
    },

    refresh: function () {
      if (!game || !game.player) return;
      var r = game.resources();
      setText('hudFairies', r.fairies + '/' + r.fairiesTotal);
      setText('hudCrystals', r.crystals + '/' + r.crystalsTotal);
      setText('hudKeys', String(r.keys));

      var label, pct, low = false;
      if (r.energy != null) {
        label = String(r.energy);
        pct = Math.max(0, r.energy / r.energyMax * 100);
        low = r.energy <= Math.ceil(r.energyMax * FR.SCORE.LOW_FRACTION);
      } else if (r.movesLeft != null) {
        label = String(r.movesLeft);
        pct = Math.max(0, r.movesLeft / r.moveLimit * 100);
        low = r.movesLeft <= Math.max(3, Math.ceil(r.moveLimit * FR.SCORE.LOW_FRACTION));
      } else {
        label = '∞'; pct = 100;
      }
      setText('hudEnergy', label);
      setStyle('hudEnergyBar', 'width', pct.toFixed(1) + '%');
      toggleClass('hudEnergyWrap', 'is-low', low);
      var wrap = FR.$('hudEnergyWrap');
      if (wrap) {
        var title = r.energy != null ? 'Magic energy: each step costs 1' : (r.movesLeft != null ? 'Moves left' : 'Unlimited energy');
        if (cache.energyTitle !== title) { cache.energyTitle = title; wrap.title = title; }
      }

      if (game.timed && game.timed.length) setText('hudTimer', String(game.timedCountdown()));

      var p = progressOf(game);
      setStyle('hudProgress', 'width', p + '%');
      setText('hudProgressText', p + '%');
    },

    setMuted: function (on) {
      muted = !!on;
      FR.muted = muted;
      var btn = FR.$('btnSound');
      if (btn) {
        btn.classList.toggle('is-off', muted);
        btn.setAttribute('aria-pressed', muted ? 'true' : 'false');
        var use = btn.querySelector('use');
        if (use) use.setAttribute('href', muted ? '#i-sound-off' : '#i-sound-on');
      }
    },

    isMuted: function () { return muted; },

    /** Pause button icon: pause bars while playing, a play triangle while paused. */
    setPaused: function (on) {
      var btn = FR.$('btnPause');
      if (!btn) return;
      var use = btn.querySelector('use');
      if (use) use.setAttribute('href', on ? '#i-play' : '#i-pause');
      btn.setAttribute('aria-label', on ? 'Resume' : 'Pause');
    }
  };

  FR.progressOf = progressOf;
})(window.FR = window.FR || {});
