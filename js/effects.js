/* Visual feedback for game events: particles, screen shake and flashes.
 * Keeps rendering concerns out of the rules code in game.js. */
(function (FR) {
  'use strict';

  var T = FR.C.TILE;

  function centre(x, y) { return { x: (x + 0.5) * T, y: (y + 0.5) * T }; }

  FR.Effects = {
    attach: function (game, renderer) {
      var fx = renderer.particles;

      game.on('rescue', function (f) {
        var c = centre(f.x, f.y);
        fx.burst(c.x, c.y, f.color, 26, 130, 0.9);
        fx.burst(c.x, c.y, '#ffd45e', 14, 90, 0.8);
        fx.ring(c.x, c.y, f.color, 46);
        fx.text(c.x, c.y - 22, 'Rescued!', '#fff4c2');
      });

      game.on('crystal', function (c) {
        var pos = centre(c.x, c.y);
        fx.burst(pos.x, pos.y, '#7df3ff', 14, 100, 0.7);
        fx.ring(pos.x, pos.y, '#7df3ff', 30);
        fx.text(pos.x, pos.y - 18, game.crystalEnergy && game.energy != null ? '+' + game.crystalEnergy + ' energy' : '+1 crystal', '#d9fbff');
      });

      game.on('barrierOpen', function (barriers) {
        barriers.forEach(function (b) {
          var pos = centre(b.x, b.y);
          fx.burst(pos.x, pos.y, '#c9b6ff', 30, 150, 1);
          fx.burst(pos.x, pos.y, '#7df3ff', 18, 110, 0.9);
          fx.ring(pos.x, pos.y, '#ffd45e', 50);
        });
        renderer.flash = 0.8;
        renderer.shake = 0.5;
      });

      game.on('switch', function (sw) {
        var pos = centre(sw.x, sw.y), col = FR.Renderer.KEYCOL[sw.id];
        fx.burst(pos.x, pos.y, col.c, 16, 110, 0.7);
        fx.ring(pos.x, pos.y, col.c, 40);
        game.doors.forEach(function (d) {
          if (d.id !== sw.id) return;
          var dp = centre(d.x, d.y);
          fx.burst(dp.x, dp.y, col.c, 20, 100, 0.8);
          fx.ring(dp.x, dp.y, col.c, 34);
        });
        renderer.shake = Math.max(renderer.shake, 0.15);
      });

      game.on('key', function (k) {
        var pos = centre(k.x, k.y);
        fx.burst(pos.x, pos.y, '#ffd45e', 16, 100, 0.8);
        fx.ring(pos.x, pos.y, '#ffd45e', 34);
        fx.text(pos.x, pos.y - 18, 'Key!', '#fff4c2');
      });

      game.on('unlock', function (lk) {
        var pos = centre(lk.x, lk.y);
        fx.burst(pos.x, pos.y, '#ffd45e', 30, 140, 1);
        fx.ring(pos.x, pos.y, '#fff4c2', 48);
        renderer.shake = Math.max(renderer.shake, 0.25);
      });

      game.on('lockBlocked', function () {
        var p = game.player.centre();
        fx.text(p.x, p.y - 26, 'Need a key', '#ffe38a');
      });

      game.on('secret', function (h) {
        var pos = centre(h.x, h.y);
        fx.burst(pos.x, pos.y, '#fff3aa', 24, 90, 1);
        fx.ring(pos.x, pos.y, '#fff3aa', 40);
        fx.text(pos.x, pos.y - 18, 'Secret path!', '#fff3aa');
      });

      game.on('teleport', function (e) {
        var col = FR.Renderer.PORTALCOL[e.from.group];
        [e.from, e.to].forEach(function (pt) {
          var pos = centre(pt.x, pt.y);
          fx.burst(pos.x, pos.y, col.c, 22, 120, 0.8);
          fx.ring(pos.x, pos.y, col.c, 44);
        });
        renderer.flash = Math.max(renderer.flash, 0.35);
      });

      game.on('vanish', function (v) {
        var pos = centre(v.x, v.y);
        fx.burst(pos.x, pos.y, '#d9fbff', 12, 80, 0.7);
      });

      game.on('timersChanged', function (open) {
        game.timed.forEach(function (tm) {
          var pos = centre(tm.x, tm.y);
          fx.burst(pos.x, pos.y, open ? '#7df3ff' : '#ff8fc7', 12, 70, 0.6);
          fx.ring(pos.x, pos.y, open ? '#7df3ff' : '#ff8fc7', 30);
        });
      });

      game.on('timersFlipped', function () { renderer.flash = Math.max(renderer.flash, 0.3); });

      game.on('shadow', function (sh) {
        var pos = centre(sh.x, sh.y);
        fx.burst(pos.x, pos.y, '#8d6bf0', 14, 70, 0.7);
        fx.text(pos.x, pos.y - 20, '-' + game.shadowCost + ' energy', '#c9b6ff');
      });

      game.on('doorBlocked', function () {
        var p = game.player.centre();
        fx.text(p.x, p.y - 26, 'Locked', '#ffc0e3');
      });

      game.on('barrierBlocked', function (info) {
        var p = game.player.centre();
        fx.text(p.x, p.y - 26, info.have + '/' + info.need + ' crystals', '#ffc0e3');
      });

      game.on('blocked', function (p) {
        var c = p.centre();
        fx.burst(c.x, c.y, '#c9b6ff', 4, 40, 0.3);
      });
    }
  };
})(window.FR = window.FR || {});
