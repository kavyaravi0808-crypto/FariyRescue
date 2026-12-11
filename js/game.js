/* Core game state and rules. The Game object doubles as the "world" handed to the renderer.
 * It owns no DOM; the UI listens to its events (game.on('rescue', fn), ...). */
(function (FR) {
  'use strict';

  function Game() {
    this.handlers = {};
    this.state = 'idle';   // idle | playing | paused | won | lost
    this.cols = 0; this.rows = 0; this.theme = 'glade';
    this.time = 0;
    this.moves = 0;
  }

  /* ---- tiny event emitter ---- */
  Game.prototype.on = function (evt, fn) {
    (this.handlers[evt] = this.handlers[evt] || []).push(fn);
    return this;
  };
  Game.prototype.emit = function (evt, data) {
    var list = this.handlers[evt];
    if (list) for (var i = 0; i < list.length; i++) list[i](data);
  };

  /** Load a plain board description: { cols, rows, theme, isWall(x,y), start:{x,y} }. */
  Game.prototype.loadWorld = function (w) {
    this.cols = w.cols; this.rows = w.rows; this.theme = w.theme;
    this.wallFn = w.isWall;
    this.player = new FR.Player(w.start.x, w.start.y);
    this.fairies = (w.fairies || []).map(function (p, i) { return new FR.Fairy(p.x, p.y, i); });
    this.followers = [];
    this.time = 0; this.moves = 0;
    this.state = 'playing';
    this.emit('load', this);
  };

  /** Load a level from its grid layout (parsed with FR.Maze). Mechanics are layered on in later steps. */
  Game.prototype.loadMaze = function (level) {
    var m = FR.Maze.parse(level);
    this.maze = m;
    this.loadWorld({
      cols: m.cols, rows: m.rows, theme: level.theme || 'glade', start: m.start, fairies: m.fairies,
      isWall: m.isWall
    });
    this.looksWall = m.looksWall;
    this.level = level;
    this.exit = m.exit;
    this.exitAnim = 0;
    this.stats = null;
    this.hintsShown = {};
    this.lowEnergyWarned = false;
    this.lowMovesWarned = false;
    this.setupCollectibles(m, level);
    this.setupSwitches(m);
    this.setupKeys(m);
    this.setupHidden(m);
    this.setupMovers(level);
    this.setupCave(m, level);
    this.setupResources(level);
    this.emit('ready', this);
    this.hint('start');
  };

  /** Show the level's hint for a trigger (start, rescue, allRescued, crystal, barrierBlocked...), once each. */
  Game.prototype.hint = function (when) {
    var hints = (this.level && this.level.hints) || {};
    var text = hints[when] || FR.DefaultHints[when];
    if (!text || this.hintsShown[when]) return;
    this.hintsShown[when] = true;
    this.emit('hint', { when: when, text: text });
  };

  Game.prototype.allRescued = function () {
    return this.fairies.length > 0 && this.followers.length === this.fairies.length;
  };

  /** The exit portal only opens after every fairy has been freed. */
  Game.prototype.exitOpen = function () { return this.allRescued(); };

  /** Crystals and crystal barriers (more mechanics are added by later systems). */
  Game.prototype.setupCollectibles = function (m, level) {
    this.crystals = m.crystals.map(function (p, i) { return { x: p.x, y: p.y, taken: false, phase: i * 1.3 }; });
    this.collected = 0;
    this.barriers = m.barriers.map(function (p) { return { x: p.x, y: p.y, open: false, anim: 0 }; });
    this.barrierNeed = level.barrierNeed != null ? level.barrierNeed : this.crystals.length;
  };

  /* ---------------- keys and locked gates ---------------- */

  /* ---------------- hidden passages ---------------- */
  /** Hidden cells are walkable but drawn as walls until the Guardian gets close enough to sense them. */
  Game.prototype.setupHidden = function (m) {
    this.hidden = m.hidden.map(function (p) { return { x: p.x, y: p.y, found: false, anim: 0 }; });
  };

  Game.prototype.revealNear = function (px, py) {
    for (var i = 0; i < this.hidden.length; i++) {
      var h = this.hidden[i];
      if (!h.found && Math.abs(h.x - px) + Math.abs(h.y - py) <= 1) {
        h.found = true;
        this.emit('secret', h);
        this.hint('secret');
      }
    }
  };

  /* ---------------- moving barriers (turn based) ---------------- */
  /** A mover glides one tile along its path every time the player completes a step, bouncing at both ends.
   *  It cannot be entered; if its next tile holds the player it waits a beat. */
  Game.prototype.setupMovers = function (level) {
    this.movers = (level.movers || []).map(function (def) {
      var cells = def.path.map(function (c) { return { x: c[0], y: c[1] }; });
      var i0 = def.start || 0, c0 = cells[i0];
      return { kind: def.kind || 'thorn', path: cells, idx: i0, dir: def.dir || 1, prevX: c0.x, prevY: c0.y, x: c0.x, y: c0.y, slide: 1 };
    });
  };

  Game.prototype.moverAt = function (x, y) {
    for (var i = 0; i < this.movers.length; i++) if (this.movers[i].x === x && this.movers[i].y === y) return this.movers[i];
    return null;
  };

  /** The tile a mover will glide to on the next beat (drawn as a warning arrow). */
  Game.prototype.moverNext = function (mv) {
    var d = mv.dir, n = mv.idx + d;
    if (n < 0 || n >= mv.path.length) n = mv.idx - d;
    return mv.path[n] || null;
  };

  Game.prototype.advanceMovers = function () {
    for (var i = 0; i < this.movers.length; i++) {
      var mv = this.movers[i], n = mv.idx + mv.dir;
      if (n < 0 || n >= mv.path.length) { mv.dir = -mv.dir; n = mv.idx + mv.dir; }
      var c = mv.path[n];
      if (!c || (c.x === this.player.gx && c.y === this.player.gy)) continue;   // waits if the player stands there
      mv.prevX = mv.x; mv.prevY = mv.y;
      mv.idx = n; mv.x = c.x; mv.y = c.y; mv.slide = 0;
    }
    this.emit('moversMoved', this.movers);
  };

  /* ---------------- portals, timed barriers, vanishing platforms ---------------- */
  Game.prototype.setupCave = function (m, level) {
    this.portals = m.portals.map(function (p, i) { return { x: p.x, y: p.y, group: p.group, phase: i * 0.7, pulse: 0 }; });
    this.timed = m.timed.map(function (p) { return { x: p.x, y: p.y }; });
    this.timedCfg = level.timed || { period: 3, open: false };
    this.timerInvert = false;
    this.vanish = m.vanish.map(function (p) { return { x: p.x, y: p.y, gone: false, anim: 0 }; });
    this.moveLimit = level.moveLimit || null;
    this.shadows = m.shadows.map(function (p, i) { return { x: p.x, y: p.y, phase: i * 1.1 }; });
    this.shadowCost = level.shadowCost || 3;
    this.crystalEnergy = level.crystalEnergy || 0;
  };

  Game.prototype.shadowAt = function (x, y) {
    for (var i = 0; i < this.shadows.length; i++) if (this.shadows[i].x === x && this.shadows[i].y === y) return this.shadows[i];
    return null;
  };

  Game.prototype.movesLeft = function () {
    return this.moveLimit == null ? null : this.moveLimit - this.moves;
  };

  /** Limited magic energy: every step costs one point. Levels without an `energy` value are unlimited. */
  Game.prototype.setupResources = function (level) {
    this.energyMax = level.energy == null ? null : level.energy;
    this.energy = this.energyMax;
  };

  Game.prototype.lose = function (reason) {
    if (this.state !== 'playing') return;
    this.state = 'lost';
    this.emit('lose', { reason: reason });
  };

  Game.prototype.barrierAt = function (x, y) {
    for (var i = 0; i < this.barriers.length; i++) {
      var b = this.barriers[i];
      if (b.x === x && b.y === y) return b;
    }
    return null;
  };

  Game.prototype.isWall = function (x, y) {
    if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return true;
    return this.wallFn(x, y);
  };

  /** Can the player step onto this cell right now? */
  Game.prototype.canEnter = function (x, y) {
    if (this.isWall(x, y)) return false;
    var b = this.barriers && this.barrierAt(x, y);
    if (b && !b.open) return false;
    var d = this.doors && this.doorAt(x, y);
    if (d && !d.open) return false;
    var lk = this.locks && this.lockAt(x, y);
    if (lk && !lk.open && this.keyCount < 1) return false;
    if (this.movers && this.moverAt(x, y)) return false;
    var tm = this.timed && this.timedAt(x, y);
    if (tm && !this.timedIsOpen()) return false;
    var vn = this.vanish && this.vanishAt(x, y);
    if (vn && vn.gone) return false;
    if (this.moveLimit != null && this.movesLeft() <= 0) return false;
    if (this.energy != null && this.energy <= 0) return false;
    return true;
  };

  Game.prototype.pause = function () { if (this.state === 'playing') { this.state = 'paused'; this.emit('pause'); } };
  Game.prototype.resume = function () { if (this.state === 'paused') { this.state = 'playing'; this.emit('resume'); } };
  Game.prototype.togglePause = function () { if (this.state === 'playing') this.pause(); else this.resume(); };

  Game.prototype.queueMove = function (dir) {
    if (this.state === 'playing') this.player.queue(dir);
  };

  Game.prototype.update = function (dt, held) {
    if (this.state !== 'playing') return;
    this.time += dt;
    this.player.update(dt, this, held);
    for (var i = 0; i < this.fairies.length; i++) this.fairies[i].update(dt, this);
    for (var j = 0; j < this.barriers.length; j++) {
      var b = this.barriers[j];
      if (b.open && b.anim < 1) b.anim = Math.min(1, b.anim + dt * 2.2);
    }
    for (j = 0; j < this.doors.length; j++) {
      var dr = this.doors[j];
      dr.anim += ((dr.open ? 1 : 0) - dr.anim) * Math.min(1, dt * 9);
    }
    this.updateBeams(dt);
    for (j = 0; j < this.switches.length; j++) this.switches[j].pulse = Math.max(0, this.switches[j].pulse - dt * 2);
    for (j = 0; j < this.locks.length; j++) if (this.locks[j].open && this.locks[j].anim < 1) this.locks[j].anim = Math.min(1, this.locks[j].anim + dt * 3);
    for (j = 0; j < this.vanish.length; j++) if (this.vanish[j].gone && this.vanish[j].anim < 1) this.vanish[j].anim = Math.min(1, this.vanish[j].anim + dt * 2.2);
    for (j = 0; j < this.portals.length; j++) this.portals[j].pulse = Math.max(0, this.portals[j].pulse - dt * 2);
    for (j = 0; j < this.hidden.length; j++) if (this.hidden[j].found && this.hidden[j].anim < 1) this.hidden[j].anim = Math.min(1, this.hidden[j].anim + dt * 2.5);
    for (j = 0; j < this.movers.length; j++) if (this.movers[j].slide < 1) this.movers[j].slide = Math.min(1, this.movers[j].slide + dt / FR.C.STEP_TIME);
    if (this.exitOpen() && this.exitAnim < 1) this.exitAnim = Math.min(1, this.exitAnim + dt * 1.5);
    this.checkContacts();
  };

  /** Sprite collisions between the player and everything it can touch. */
  Game.prototype.checkContacts = function () {
    var p = this.player, R = FR.Collision.RADIUS, i;
    for (i = 0; i < this.fairies.length; i++) {
      var f = this.fairies[i];
      if (!f.rescued && FR.Collision.playerTouches(p, f.x, f.y, R.fairy)) this.rescueFairy(f);
    }
    for (i = 0; i < this.keyItems.length; i++) {
      var ky = this.keyItems[i];
      if (!ky.taken && FR.Collision.playerTouches(p, ky.x, ky.y, R.key)) {
        ky.taken = true; this.keyCount++;
        this.emit('key', ky); this.hint('key');
      }
    }
    for (i = 0; i < this.crystals.length; i++) {
      var c = this.crystals[i];
      if (!c.taken && FR.Collision.playerTouches(p, c.x, c.y, R.crystal)) this.collectCrystal(c);
    }
    if (this.exit && this.exitOpen() && FR.Collision.playerTouches(p, this.exit.x, this.exit.y, 0.2)) this.win();
  };

  /** Itemised score: fairies, crystals, efficiency (moves under twice par), leftover resources and speed. */
  Game.prototype.scoreBreakdown = function () {
    var K = FR.SCORE, par = (this.level && this.level.par) || 40;
    var b = {
      fairies: this.followers.length * K.FAIRY,
      crystals: this.collected * K.CRYSTAL,
      efficiency: Math.max(0, par * 2 - this.moves) * K.MOVE,
      resources: 0,
      speed: Math.max(0, Math.round(120 - this.time)) * K.TIME
    };
    if (this.energy != null) b.resources += Math.max(0, this.energy) * K.ENERGY;
    if (this.moveLimit != null) b.resources += Math.max(0, this.movesLeft()) * K.SPARE_MOVE;
    b.total = b.fairies + b.crystals + b.efficiency + b.resources + b.speed;
    return b;
  };

  Game.prototype.computeScore = function () { return this.scoreBreakdown().total; };

  /** 3 stars: within 3 moves of par; 2 stars: within 10 moves or 30% of par (whichever is more); otherwise 1. */
  Game.prototype.starRating = function () {
    var par = (this.level && this.level.par) || 40;
    if (this.moves <= par + 3) return 3;
    if (this.moves <= Math.max(par + 10, Math.ceil(par * 1.3))) return 2;
    return 1;
  };

  /** Everything the HUD shows about resources, in one place. */
  Game.prototype.resources = function () {
    return {
      energy: this.energy, energyMax: this.energyMax,
      movesLeft: this.moveLimit == null ? null : this.movesLeft(), moveLimit: this.moveLimit,
      moves: this.moves,
      crystals: this.collected, crystalsTotal: this.crystals.length,
      fairies: this.followers.length, fairiesTotal: this.fairies.length,
      keys: this.keyCount, timeLeft: null
    };
  };

  /** Warn once when energy or moves drop under the low-resource threshold. */
  Game.prototype.checkLowResources = function () {
    var f = FR.SCORE.LOW_FRACTION;
    if (this.energy != null && this.energyMax && this.energy > 0 && this.energy <= Math.ceil(this.energyMax * f) && !this.lowEnergyWarned) {
      this.lowEnergyWarned = true;
      this.emit('lowEnergy', this.energy);
      this.hint('lowEnergy');
    }
    if (this.energy != null && this.energyMax && this.energy > Math.ceil(this.energyMax * f)) this.lowEnergyWarned = false;
    if (this.moveLimit != null && this.movesLeft() > 0 && this.movesLeft() <= Math.max(3, Math.ceil(this.moveLimit * f)) && !this.lowMovesWarned) {
      this.lowMovesWarned = true;
      this.emit('lowMoves', this.movesLeft());
      this.hint('lowMoves');
    }
  };

  Game.prototype.win = function () {
    if (this.state !== 'playing') return;
    this.state = 'won';
    this.stats = {
      fairies: this.followers.length, fairiesTotal: this.fairies.length,
      crystals: this.collected, crystalsTotal: this.crystals.length,
      moves: this.moves, time: this.time, par: (this.level && this.level.par) || 0,
      breakdown: this.scoreBreakdown(), score: this.computeScore(), stars: this.starRating(),
      perfect: this.crystals.length > 0 && this.collected === this.crystals.length
    };
    this.emit('win', this.stats);
  };

  Game.prototype.collectCrystal = function (c) {
    c.taken = true;
    this.collected++;
    if (this.energy != null && this.crystalEnergy) {
      this.energy = Math.min(this.energyMax, this.energy + this.crystalEnergy);
      this.emit('energy', this.energy);
    }
    this.emit('crystal', c);
    this.hint('crystal');
    if (!this.barriersOpen() && this.barriers.length && this.collected >= this.barrierNeed) this.openBarriers();
  };

  Game.prototype.barriersOpen = function () {
    return this.barriers.every(function (b) { return b.open; });
  };

  /** The magical barriers dissolve once enough crystals have been gathered. */
  Game.prototype.openBarriers = function () {
    this.barriers.forEach(function (b) { b.open = true; });
    this.emit('barrierOpen', this.barriers);
  };

  /** Free a caged fairy; she joins the follower chain behind the player. */
  Game.prototype.rescueFairy = function (f) {
    if (f.rescued) return;
    f.rescued = true;
    f.order = this.followers.length;
    f.px = f.x; f.py = f.y;
    this.followers.push(f);
    this.emit('rescue', f);
    if (this.allRescued()) { this.emit('allRescued'); this.hint('allRescued'); } else this.hint('rescue');
  };

  /* ---- hooks called by the player ---- */
  Game.prototype.onStep = function (player) {
    var before = this.timedIsOpen();
    var vn = this.vanishAt(player.fromX, player.fromY);
    if (vn && !vn.gone) { vn.gone = true; this.emit('vanish', vn); this.hint('vanish'); }
    player.portalLock = null;
    this.moves++;
    if (this.timed.length && this.timedIsOpen() !== before) { this.emit('timersChanged', this.timedIsOpen()); this.hint('timers'); }
    var lk = this.lockAt(player.gx, player.gy);
    if (lk && !lk.open) { lk.open = true; this.keyCount--; this.emit('unlock', lk); this.hint('unlock'); }
    this.advanceMovers();
    if (this.energy != null) {
      var cost = 1, sh = this.shadowAt(player.gx, player.gy);
      if (sh) { cost = this.shadowCost; this.emit('shadow', sh); this.hint('shadow'); }
      this.energy -= cost;
      this.emit('energy', this.energy);
    }
    this.emit('step', player);
    this.checkLowResources();
  };

  Game.prototype.onArrive = function (player) {
    var sw = this.switchAt(player.gx, player.gy);
    if (sw) this.toggleSwitch(sw);
    this.revealNear(player.gx, player.gy);
    var pt = this.portalAt(player.gx, player.gy);
    if (pt && player.portalLock !== pt) this.teleportPlayer(pt, this.portalPartner(pt));
    for (var mi = 0; mi < this.movers.length; mi++) {
      var mv = this.movers[mi];
      if (Math.abs(mv.x - player.gx) + Math.abs(mv.y - player.gy) <= 3) this.hint('moverNear');
    }
    this.emit('arrive', player);
    if (this.moveLimit != null && this.movesLeft() <= 0 && this.state === 'playing') {
      var onExit = this.exit && this.exitOpen() && player.gx === this.exit.x && player.gy === this.exit.y;
      if (onExit) this.win(); else this.lose('moves');
    }
    // out of energy on arrival (reaching the open exit is checked first by contact, so a last-step win still counts)
    if (this.energy != null && this.energy <= 0 && this.state === 'playing') {
      var atExit = this.exit && this.exitOpen() && player.gx === this.exit.x && player.gy === this.exit.y;
      if (atExit) this.win(); else this.lose('energy');
    }
  };
  Game.prototype.onBlocked = function (player, x, y) {
    var b = this.barrierAt && this.barrierAt(x, y);
    var lk = this.lockAt && this.lockAt(x, y);
    if (lk && !lk.open && this.keyCount < 1) { this.emit('lockBlocked', lk); this.hint('lockBlocked'); }
    var dr = this.doorAt && this.doorAt(x, y);
    if (dr && !dr.open) { this.emit('doorBlocked', dr); this.hint('doorBlocked'); }
    if (b && !b.open) { this.emit('barrierBlocked', { need: this.barrierNeed, have: this.collected }); this.hint('barrierBlocked'); }
    this.emit('blocked', player);
  };

  FR.Game = Game;
})(window.FR = window.FR || {});
