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
  };

  Game.prototype.isWall = function (x, y) {
    if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return true;
    return this.wallFn(x, y);
  };

  /** Can the player step onto this cell right now? */
  Game.prototype.canEnter = function (x, y) {
    return !this.isWall(x, y);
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
    this.checkContacts();
  };

  /** Sprite collisions between the player and everything it can touch. */
  Game.prototype.checkContacts = function () {
    var p = this.player, R = FR.Collision.RADIUS, i;
    for (i = 0; i < this.fairies.length; i++) {
      var f = this.fairies[i];
      if (!f.rescued && FR.Collision.playerTouches(p, f.x, f.y, R.fairy)) this.rescueFairy(f);
    }
  };

  /** Free a caged fairy; she joins the follower chain behind the player. */
  Game.prototype.rescueFairy = function (f) {
    if (f.rescued) return;
    f.rescued = true;
    f.order = this.followers.length;
    f.px = f.x; f.py = f.y;
    this.followers.push(f);
    this.emit('rescue', f);
  };

  /* ---- hooks called by the player ---- */
  Game.prototype.onStep = function (player) { this.moves++; this.emit('step', player); };
  Game.prototype.onArrive = function (player) { this.emit('arrive', player); };
  Game.prototype.onBlocked = function (player) { this.emit('blocked', player); };

  FR.Game = Game;
})(window.FR = window.FR || {});
