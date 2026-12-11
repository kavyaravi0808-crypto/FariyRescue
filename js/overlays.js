/* Pause, victory and game-over overlays, plus the victory celebration (fireworks).
 * Level 7 gets a longer, golden finale and the MASTER FAIRY RESCUER banner. */
(function (FR) {
  'use strict';

  var LOSE_TEXT = {
    energy: ['Out of Magic Energy', 'Your fairy light has run dry. Plan a shorter route, and in the Shadow Kingdom collect crystals to recharge and avoid lingering in shadows.'],
    moves: ['Out of Moves', 'The enchantment only allows a set number of steps. Try a shorter route or use the portals.'],
    default: ['The Rescue Failed', 'The magic faded before the fairies were free. Take a breath and try again.']
  };
  var COLORS = ['#7df3ff', '#ffd45e', '#ff9fd8', '#c9b6ff', '#ffffff'];

  var current = null;      // which panel is showing
  var fx = null;           // celebration state

  function $(id) { return FR.$(id); }
  function setText(id, t) { var e = $(id); if (e) e.textContent = t; }

  function panel(name) {
    var ov = $('overlay');
    ['ovPause', 'ovWin', 'ovLose'].forEach(function (id) { var e = $(id); if (e) e.hidden = (id !== name); });
    if (ov) ov.hidden = !name;
    current = name || null;
    if (!name) stopFx();
  }

  function focusFirst(id) {
    var b = $(id);
    if (b && b.focus) { try { b.focus({ preventScroll: true }); } catch (e) { b.focus(); } }
  }

  function stars(n) {
    var box = $('winStars');
    if (!box) return;
    box.innerHTML = '';
    for (var i = 0; i < 3; i++) {
      var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      var u = document.createElementNS('http://www.w3.org/2000/svg', 'use');
      u.setAttribute('href', '#i-star');
      s.appendChild(u);
      s.setAttribute('class', i < n ? 'on' : 'off');
      s.style.setProperty('--d', (0.25 + i * 0.28) + 's');
      box.appendChild(s);
    }
  }

  /* ----- celebration ----- */

  function startFx(grand) {
    var cv = $('fxCanvas');
    if (!cv || !cv.getContext || !FR.Particles) return;
    stopFx();
    var ctx = cv.getContext('2d');
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = cv.clientWidth || 600, h = cv.clientHeight || 400;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    fx = { cv: cv, ctx: ctx, p: new FR.Particles(), dpr: dpr, w: w, h: h, t: 0, next: 0.1, shots: 0, grand: !!grand, raf: 0, last: performance.now() };
    var loop = function (now) {
      if (!fx) return;
      var dt = Math.min(0.05, (now - fx.last) / 1000); fx.last = now; fx.t += dt;
      var limit = fx.grand ? 40 : 7;
      if (fx.t >= fx.next && fx.shots < limit) {
        fx.shots++; fx.next = fx.t + (fx.grand ? 0.28 : 0.55);
        var x = fx.w * (0.12 + Math.random() * 0.76), y = fx.h * (0.12 + Math.random() * 0.5);
        var col = fx.grand && fx.shots % 3 === 0 ? '#ffd45e' : COLORS[(Math.random() * COLORS.length) | 0];
        fx.p.burst(x, y, col, fx.grand ? 46 : 28, fx.grand ? 190 : 150, 1.3);
        fx.p.ring(x, y, col, fx.grand ? 46 : 32);
        if (fx.grand && fx.shots % 4 === 0) fx.p.text(x, y, '✦', '#fff4c2');
      }
      fx.p.update(dt);
      fx.ctx.setTransform(fx.dpr, 0, 0, fx.dpr, 0, 0);
      fx.ctx.clearRect(0, 0, fx.w, fx.h);
      fx.p.draw(fx.ctx, fx.t);
      fx.raf = requestAnimationFrame(loop);
    };
    fx.raf = requestAnimationFrame(loop);
  }

  function stopFx() {
    if (!fx) return;
    cancelAnimationFrame(fx.raf);
    fx.ctx.setTransform(1, 0, 0, 1, 0, 0);
    fx.ctx.clearRect(0, 0, fx.cv.width, fx.cv.height);
    fx = null;
  }

  /* ----- panels ----- */

  FR.Overlays = {
    current: function () { return current; },
    hide: function () { panel(null); },

    showPause: function () { panel('ovPause'); focusFirst('btnResume'); },

    /** info = game win stats; ctx = {level, levelIndex, hasNext, result: Progress.complete() result} */
    showWin: function (info, ctx) {
      var last = !ctx.hasNext;
      setText('winFairies', info.fairies + '/' + info.fairiesTotal);
      setText('winCrystals', info.crystals + '/' + info.crystalsTotal);
      setText('winMoves', String(info.moves));
      setText('winMovesLabel', 'Moves (par ' + info.par + ')');
      setText('winScore', String(info.score));
      setText('winStory', last ? 'Every fairy is free and the Fairy Queen\'s castle shines again!' : ctx.level.name + ' complete.');
      var note = ctx.result.improved && !ctx.result.first ? 'New personal best!' : info.perfect ? 'Every crystal collected!' : '';
      if (ctx.result.newAchievements.length && !last) note = 'Achievement: ' + ctx.result.newAchievements[0].name;
      setText('winNote', note);
      var banner = $('winBanner');
      if (banner) banner.hidden = !(last && FR.Progress.hasAchievement('master'));
      setText('ovWinTitle', last ? 'Rescue Complete!' : 'Rescue Successful');
      setText('btnNext', last ? 'Level Select' : 'Next Level');
      stars(info.stars);
      panel('ovWin');
      focusFirst('btnNext');
      startFx(last);
    },

    showLose: function (reason) {
      var t = LOSE_TEXT[reason] || LOSE_TEXT['default'];
      setText('ovLoseTitle', t[0]);
      setText('loseMsg', t[1]);
      panel('ovLose');
      focusFirst('btnRetry');
    },

    /** Wire every overlay button. `a` supplies the app callbacks. */
    wire: function (a) {
      var map = {
        btnResume: a.resume, btnPauseRestart: a.restart, btnPauseMenu: a.menu,
        btnNext: a.next, btnWinReplay: a.restart, btnWinMenu: a.menu,
        btnRetry: a.restart, btnLoseMenu: a.menu
      };
      Object.keys(map).forEach(function (id) { FR.UI.bind(id, map[id]); });
    },
    LOSE_TEXT: LOSE_TEXT
  };
})(window.FR = window.FR || {});
