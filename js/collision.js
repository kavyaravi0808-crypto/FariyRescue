/* Sprite-based collision detection. Sprites are circles measured in tile units, taken from their
 * visual (interpolated) positions, so contact feels natural while things glide between tiles. */
(function (FR) {
  'use strict';

  /** Hit-circle radii as a fraction of one tile. */
  var RADIUS = {
    player: 0.3,
    fairy: 0.38,
    crystal: 0.32,
    key: 0.32,
    shadow: 0.3,
    barrier: 0.42
  };

  var Collision = {
    RADIUS: RADIUS,

    /** Squared distance between two points. */
    dist2: function (ax, ay, bx, by) {
      var dx = ax - bx, dy = ay - by;
      return dx * dx + dy * dy;
    },

    /** Do two circles overlap? */
    circles: function (ax, ay, ar, bx, by, br) {
      var r = ar + br;
      return Collision.dist2(ax, ay, bx, by) < r * r;
    },

    /** Does the player sprite touch a point-like entity with the given hit radius? */
    playerTouches: function (player, x, y, radius) {
      return Collision.circles(player.px, player.py, RADIUS.player, x, y, radius);
    },

    /** Cell containing a visual position (tile units, tile centres at integer coordinates). */
    cellOf: function (px, py) {
      return { x: Math.round(px), y: Math.round(py) };
    }
  };

  FR.Collision = Collision;
})(window.FR = window.FR || {});
