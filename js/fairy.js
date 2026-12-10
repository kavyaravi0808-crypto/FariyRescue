/* Fairies: caged captives that, once rescued, trail behind the Guardian along the path it walked. */
(function (FR) {
  'use strict';

  var PALETTE = [
    { color: '#ffb3e1', rgb: '255,179,225' },   // soft pink
    { color: '#c9b6ff', rgb: '201,182,255' },   // lavender
    { color: '#9ff5d6', rgb: '159,245,214' },   // mint
    { color: '#ffe38a', rgb: '255,227,138' },   // gold
    { color: '#a9d8ff', rgb: '169,216,255' }    // sky
  ];

  function Fairy(x, y, index) {
    var look = PALETTE[index % PALETTE.length];
    this.x = x; this.y = y;               // home cell
    this.px = x; this.py = y;             // visual position (tile units)
    this.index = index;
    this.color = look.color;
    this.rgb = look.rgb;
    this.phase = index * 1.7 + 0.4;
    this.rescued = false;
    this.order = -1;                      // position in the follower chain
    this.freedAt = 0;                     // animation timer after the cage breaks
    this.facing = 1;
  }

  /** Cell the follower should aim for: `gap` steps behind the player along its history. */
  Fairy.prototype.target = function (player) {
    var h = player.history;
    var i = h.length - 1 - (this.order + 1) * 2;
    return h[Math.max(0, i)];
  };

  Fairy.prototype.update = function (dt, game) {
    if (!this.rescued) return;
    this.freedAt += dt;
    var tg = this.target(game.player);
    var k = 1 - Math.exp(-dt * 9);
    var ox = this.px;
    this.px += (tg.x - this.px) * k;
    this.py += (tg.y - this.py) * k;
    if (Math.abs(this.px - ox) > 0.001) this.facing = this.px > ox ? 1 : -1;
  };

  Fairy.prototype.centre = function () {
    var T = FR.C.TILE;
    return { x: (this.px + 0.5) * T, y: (this.py + 0.5) * T };
  };

  /** True while the follower is still gliding (used for trail sparkles). */
  Fairy.prototype.isMoving = function (game) {
    var tg = this.target(game.player);
    return Math.abs(tg.x - this.px) + Math.abs(tg.y - this.py) > 0.05;
  };

  FR.Fairy = Fairy;
  FR.FairyPalette = PALETTE;
})(window.FR = window.FR || {});
