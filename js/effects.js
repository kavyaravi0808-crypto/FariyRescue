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
        fx.text(pos.x, pos.y - 18, '+1 crystal', '#d9fbff');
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
