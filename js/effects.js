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

      game.on('blocked', function (p) {
        var c = p.centre();
        fx.burst(c.x, c.y, '#c9b6ff', 4, 40, 0.3);
      });
    }
  };
})(window.FR = window.FR || {});
