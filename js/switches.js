/* Interactive puzzle mechanics: switches and doors, keys and locked gates, teleport portals and timed barriers.
 * These are installed onto FR.Game.prototype (js/game.js must load first) so the core file stays focused on state,
 * movement and win/lose rules. Every rule here is mirrored by tests/solver.js. */
(function (FR) {
  'use strict';

  var Game = FR.Game;

  /** Switches toggle every magic door that shares their letter (switch a -> door A). */
  Game.prototype.setupSwitches = function (m) {
    this.beams = [];
    this.switches = m.switches.map(function (p) { return { x: p.x, y: p.y, id: p.id, on: false, pulse: 0 }; });
    this.doors = m.doors.map(function (p) { return { x: p.x, y: p.y, id: p.id, open: false, anim: 0 }; });
  };

  Game.prototype.switchAt = function (x, y) {
    for (var i = 0; i < this.switches.length; i++) if (this.switches[i].x === x && this.switches[i].y === y) return this.switches[i];
    return null;
  };

  Game.prototype.doorAt = function (x, y) {
    for (var i = 0; i < this.doors.length; i++) if (this.doors[i].x === x && this.doors[i].y === y) return this.doors[i];
    return null;
  };

  /** Flip a switch and every door linked to it. */
  Game.prototype.toggleSwitch = function (sw) {
    sw.on = !sw.on;
    sw.pulse = 1;
    var links = (this.level.links || {})[sw.id] || [];
    if (links.indexOf('timers') >= 0) { this.timerInvert = !this.timerInvert; this.emit('timersFlipped'); }
    for (var i = 0; i < this.doors.length; i++) {
      if (this.doors[i].id === sw.id) this.doors[i].open = sw.on;
    }
    this.addBeams(sw);
    this.emit('switch', sw);
    this.hint('switch');
  };

  Game.prototype.setupKeys = function (m) {
    this.keyItems = m.keys.map(function (p, i) { return { x: p.x, y: p.y, taken: false, phase: i * 0.9 }; });
    this.locks = m.locks.map(function (p) { return { x: p.x, y: p.y, open: false, anim: 0 }; });
    this.keyCount = 0;
  };

  Game.prototype.lockAt = function (x, y) {
    for (var i = 0; i < this.locks.length; i++) if (this.locks[i].x === x && this.locks[i].y === y) return this.locks[i];
    return null;
  };

  Game.prototype.portalAt = function (x, y) {
    for (var i = 0; i < this.portals.length; i++) if (this.portals[i].x === x && this.portals[i].y === y) return this.portals[i];
    return null;
  };

  /** The portal a given portal leads to: the next one in its group (wrapping), so groups of three form a ring. */
  Game.prototype.portalPartner = function (p) {
    var group = this.portals.filter(function (q) { return q.group === p.group; });
    return group[(group.indexOf(p) + 1) % group.length];
  };

  /** Jump the Guardian to a portal: followers arrive with her instead of sliding across the cave. */
  Game.prototype.teleportPlayer = function (from, to) {
    var p = this.player;
    p.teleport(to.x, to.y);
    p.history = [{ x: to.x, y: to.y }];
    p.portalLock = to;
    for (var i = 0; i < this.followers.length; i++) { this.followers[i].px = to.x; this.followers[i].py = to.y; }
    from.pulse = 1; to.pulse = 1;
    this.emit('teleport', { from: from, to: to });
    this.hint('teleport');
  };

  Game.prototype.timedAt = function (x, y) {
    for (var i = 0; i < this.timed.length; i++) if (this.timed[i].x === x && this.timed[i].y === y) return this.timed[i];
    return null;
  };

  /** Timed barriers flip every `period` player steps. A switch linked to "timers" inverts the cycle. */
  Game.prototype.timedIsOpen = function (moves) {
    var c = this.timedCfg, base = Math.floor((moves == null ? this.moves : moves) / c.period) % 2 === 0;
    var open = base ? !!c.open : !c.open;
    return this.timerInvert ? !open : open;
  };

  /** Steps until the timed barriers next change state (for the countdown display). */
  Game.prototype.timedCountdown = function () {
    var p = this.timedCfg.period;
    return p - (this.moves % p);
  };

  Game.prototype.vanishAt = function (x, y) {
    for (var i = 0; i < this.vanish.length; i++) if (this.vanish[i].x === x && this.vanish[i].y === y) return this.vanish[i];
    return null;
  };

  /* ---------------- link visuals ---------------- */

  /** Short-lived beams from a toggled switch to each of its doors (drawn by the renderer). */
  Game.prototype.addBeams = function (sw) {
    this.beams = this.beams || [];
    for (var i = 0; i < this.doors.length; i++) {
      if (this.doors[i].id === sw.id) this.beams.push({ x1: sw.x, y1: sw.y, x2: this.doors[i].x, y2: this.doors[i].y, id: sw.id, life: 1 });
    }
  };

  Game.prototype.updateBeams = function (dt) {
    if (!this.beams) return;
    for (var i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life -= dt * 1.4;
      if (this.beams[i].life <= 0) this.beams.splice(i, 1);
    }
  };

  /** Pairs of linked portals (each portal to its partner) for drawing faint connection lines. */
  Game.prototype.portalLinks = function () {
    var out = [], self = this;
    this.portals.forEach(function (p) {
      var q = self.portalPartner(p);
      if (q && q !== p) out.push({ a: p, b: q, group: p.group });
    });
    return out;
  };
})(window.FR = window.FR || {});
