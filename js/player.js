/* The Moonlight Guardian: grid-based movement with smooth gliding between tiles.
 * The logical cell (gx, gy) updates the moment a step starts; the visual position (px, py)
 * eases towards it, and arrival effects fire once the glide completes. */
(function (FR) {
  'use strict';

  function Player(x, y) {
    this.reset(x, y);
  }

  Player.prototype.reset = function (x, y) {
    this.gx = x; this.gy = y;          // logical cell
    this.px = x; this.py = y;          // visual position in tile units
    this.fromX = x; this.fromY = y;
    this.t = 1;
    this.moving = false;
    this.facing = 1;                   // 1 = facing right, -1 = left
    this.buffer = null;                // one queued move
    this.history = [{ x: x, y: y }];   // cells visited, newest last (followers use this)
    this.invuln = 0;
    this.bump = 0;
    this.anim = 0;
    this.lastSafe = { x: x, y: y };
    this.portalLock = null;            // portal cell we just arrived on (no instant bounce back)
  };

  /** Queue a single move to be taken as soon as the current glide ends. */
  Player.prototype.queue = function (dir) { this.buffer = dir; };

  Player.prototype.centre = function () {
    var T = FR.C.TILE;
    return { x: (this.px + 0.5) * T, y: (this.py + 0.5) * T };
  };

  /** Instantly place the player on a cell (used for teleporting and respawning). */
  Player.prototype.teleport = function (x, y) {
    this.gx = x; this.gy = y; this.px = x; this.py = y;
    this.fromX = x; this.fromY = y; this.t = 1; this.moving = false;
    this.history.push({ x: x, y: y });
  };

  function ease(t) { return 1 - (1 - t) * (1 - t); }

  Player.prototype.update = function (dt, game, held) {
    this.anim += dt;
    if (this.invuln > 0) this.invuln = Math.max(0, this.invuln - dt);
    if (this.bump > 0) this.bump = Math.max(0, this.bump - dt * 6);

    var leftover = dt;   // time available to start the next step this frame
    if (this.moving) {
      this.t += dt / FR.C.STEP_TIME;
      if (this.t < 1) {
        var e = ease(this.t);
        this.px = this.fromX + (this.gx - this.fromX) * e;
        this.py = this.fromY + (this.gy - this.fromY) * e;
        return;
      }
      leftover = (this.t - 1) * FR.C.STEP_TIME;
      this.px = this.gx; this.py = this.gy;
      this.moving = false;
      game.onArrive(this);
      if (game.state !== 'playing') return;
    }

    if (!this.moving) {
      var dir = this.buffer || held;
      this.buffer = null;
      if (!dir) return;
      var nx = this.gx + dir.dx, ny = this.gy + dir.dy;
      if (dir.dx) this.facing = dir.dx;
      if (game.canEnter(nx, ny)) {
        this.fromX = this.gx; this.fromY = this.gy;
        this.gx = nx; this.gy = ny;
        this.t = Math.min(0.9, leftover / FR.C.STEP_TIME);
        this.moving = true;
        var e0 = ease(this.t);
        this.px = this.fromX + (nx - this.fromX) * e0;
        this.py = this.fromY + (ny - this.fromY) * e0;
        this.history.push({ x: nx, y: ny });
        if (this.history.length > 64) this.history.shift();
        game.onStep(this, dir);
      } else {
        this.bump = 1;
        game.onBlocked(this, nx, ny);
      }
    }
  };

  FR.Player = Player;
})(window.FR = window.FR || {});
