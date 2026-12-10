/* Canvas rendering system.
 * - Fits the board to its container and keeps the picture sharp on HiDPI screens.
 * - Pre-renders the static maze (floors + walls) into an off-screen layer for speed.
 * - Draws animated entities and particles on top every frame. */
(function (FR) {
  'use strict';

  var TAU = Math.PI * 2;
  var hash = FR.Util.hash;

  function Renderer(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.T = FR.C.TILE;
    this.layer = document.createElement('canvas');
    this.lctx = this.layer.getContext('2d');
    this.world = null;
    this.pxScale = 1;
    this.dpr = 1;
    this.time = 0;
    this.shake = 0;
    this.flash = 0;
    this.particles = new FR.Particles();
  }

  /** Attach a world (anything with cols, rows, theme name and isWall(x, y)) and rebuild the static layer. */
  Renderer.prototype.setWorld = function (world) {
    this.world = world;
    this.theme = FR.Themes[world.theme] || FR.Themes.glade;
    this.particles.clear();
    this.resize();
  };

  /** Fit the canvas into the stage element, preserving the board aspect ratio. */
  Renderer.prototype.resize = function () {
    var world = this.world;
    if (!world) return;
    var stage = this.canvas.parentElement;
    var aw = Math.max(120, stage.clientWidth - 8);
    var ah = Math.max(120, stage.clientHeight - 8);
    var bw = world.cols * this.T, bh = world.rows * this.T;
    var s = Math.min(aw / bw, ah / bh, 1.7);
    var cssW = Math.floor(bw * s), cssH = Math.floor(bh * s);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.style.width = cssW + 'px';
    this.canvas.style.height = cssH + 'px';
    this.canvas.width = Math.round(cssW * this.dpr);
    this.canvas.height = Math.round(cssH * this.dpr);
    this.pxScale = this.canvas.width / bw;
    this.layer.width = this.canvas.width;
    this.layer.height = this.canvas.height;
    this.buildStatic();
  };

  /** Convert a client (screen) point into board pixel coordinates. */
  Renderer.prototype.toBoard = function (clientX, clientY) {
    var r = this.canvas.getBoundingClientRect();
    return { x: (clientX - r.left) / r.width * this.world.cols * this.T, y: (clientY - r.top) / r.height * this.world.rows * this.T };
  };

  /* ------------------------------------------------------------------ */
  /* Static layer: floors and walls                                      */
  /* ------------------------------------------------------------------ */

  Renderer.prototype.buildStatic = function () {
    var c = this.lctx, T = this.T, w = this.world, th = this.theme;
    c.setTransform(this.pxScale, 0, 0, this.pxScale, 0, 0);
    var bw = w.cols * T, bh = w.rows * T;

    var bg = c.createLinearGradient(0, 0, 0, bh);
    bg.addColorStop(0, th.sky[0]);
    bg.addColorStop(1, th.sky[1]);
    c.fillStyle = bg;
    c.fillRect(0, 0, bw, bh);

    for (var y = 0; y < w.rows; y++) {
      for (var x = 0; x < w.cols; x++) {
        if (w.isWall(x, y)) this.drawWall(c, x, y); else this.drawFloor(c, x, y);
      }
    }

    // soft vignette so the centre of the board glows
    var vg = c.createRadialGradient(bw / 2, bh / 2, Math.min(bw, bh) * 0.35, bw / 2, bh / 2, Math.max(bw, bh) * 0.75);
    vg.addColorStop(0, 'rgba(8,4,30,0)');
    vg.addColorStop(1, 'rgba(8,4,30,0.5)');
    c.fillStyle = vg;
    c.fillRect(0, 0, bw, bh);
  };

  Renderer.prototype.drawFloor = function (c, x, y) {
    var T = this.T, th = this.theme, px = x * T, py = y * T, w = this.world;
    c.fillStyle = (x + y) % 2 ? th.floor[0] : th.floor[1];
    c.fillRect(px, py, T, T);
    c.strokeStyle = th.floorLine;
    c.lineWidth = 1;
    c.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);

    // depth shading next to walls
    if (w.isWall(x, y - 1)) { var g = c.createLinearGradient(0, py, 0, py + 14); g.addColorStop(0, 'rgba(0,0,0,0.42)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(px, py, T, 14); }
    if (w.isWall(x - 1, y)) { var g2 = c.createLinearGradient(px, 0, px + 10, 0); g2.addColorStop(0, 'rgba(0,0,0,0.3)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g2; c.fillRect(px, py, 10, T); }

    // small ground flecks
    var h = hash(x, y, 3);
    if (h > 0.62) {
      c.fillStyle = th.fleck;
      c.globalAlpha = 0.28;
      c.beginPath();
      c.arc(px + T * (0.2 + 0.6 * hash(x, y, 4)), py + T * (0.2 + 0.6 * hash(x, y, 5)), 1.4 + h * 1.4, 0, TAU);
      c.fill();
      c.globalAlpha = 1;
    }
  };

  function blob(c, cx, cy, r, inner, outer) {
    var g = c.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
    g.addColorStop(0, inner);
    g.addColorStop(1, outer);
    c.fillStyle = g;
    c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.fill();
  }

  Renderer.prototype.drawWall = function (c, x, y) {
    var T = this.T, th = this.theme, px = x * T, py = y * T, i;
    var wc = th.wall;
    c.fillStyle = wc[0];
    c.fillRect(px, py, T, T);

    switch (th.wallStyle) {
      case 'bush':
      case 'hedge':
      case 'tree': {
        var count = th.wallStyle === 'tree' ? 3 : 4;
        for (i = 0; i < count; i++) {
          var r = T * (th.wallStyle === 'tree' ? 0.34 : 0.27) + hash(x, y, i) * T * 0.1;
          blob(c, px + T * (0.22 + 0.56 * hash(x, y, i + 7)), py + T * (0.22 + 0.56 * hash(x, y, i + 13)), r, wc[2], wc[1]);
        }
        if (hash(x, y, 21) > 0.55) {
          var fx = px + T * (0.2 + 0.6 * hash(x, y, 22)), fy = py + T * (0.2 + 0.6 * hash(x, y, 23));
          c.fillStyle = th.fleck;
          c.beginPath(); c.arc(fx, fy, 2.6, 0, TAU); c.fill();
          c.fillStyle = '#ffe9a6';
          c.beginPath(); c.arc(fx, fy, 1, 0, TAU); c.fill();
          if (th.wallStyle === 'tree') {
            c.globalCompositeOperation = 'lighter';
            blob(c, fx, fy, 9, 'rgba(125,243,255,0.5)', 'rgba(125,243,255,0)');
            c.globalCompositeOperation = 'source-over';
          }
        }
        break;
      }
      case 'crystal': {
        c.fillStyle = wc[1];
        c.fillRect(px + 2, py + 2, T - 4, T - 4);
        var n = 1 + (hash(x, y, 2) > 0.5 ? 1 : 0);
        for (i = 0; i < n; i++) {
          var cx = px + T * (0.3 + 0.4 * hash(x, y, i + 30)), top = py + T * (0.08 + 0.2 * hash(x, y, i + 33));
          var hw = T * (0.13 + 0.07 * hash(x, y, i + 36));
          var g = c.createLinearGradient(cx - hw, top, cx + hw, py + T);
          g.addColorStop(0, '#e9fdff'); g.addColorStop(0.45, th.accent); g.addColorStop(1, wc[2]);
          c.fillStyle = g;
          c.beginPath();
          c.moveTo(cx, top); c.lineTo(cx + hw, py + T * 0.5); c.lineTo(cx + hw * 0.7, py + T * 0.92);
          c.lineTo(cx - hw * 0.7, py + T * 0.92); c.lineTo(cx - hw, py + T * 0.5); c.closePath(); c.fill();
          c.strokeStyle = 'rgba(255,255,255,0.55)'; c.lineWidth = 1;
          c.beginPath(); c.moveTo(cx, top); c.lineTo(cx - hw * 0.3, py + T * 0.85); c.stroke();
        }
        break;
      }
      case 'shadow': {
        c.fillStyle = wc[1];
        c.beginPath();
        c.moveTo(px + 2, py + T * 0.3);
        for (i = 0; i < 5; i++) c.lineTo(px + T * (0.12 + 0.19 * i), py + T * (0.12 + 0.2 * hash(x, y, i)));
        c.lineTo(px + T - 2, py + T * 0.35); c.lineTo(px + T - 2, py + T - 2); c.lineTo(px + 2, py + T - 2);
        c.closePath(); c.fill();
        c.strokeStyle = 'rgba(167,120,255,0.38)'; c.lineWidth = 1.5; c.stroke();
        c.globalCompositeOperation = 'lighter';
        blob(c, px + T * (0.25 + 0.5 * hash(x, y, 9)), py + T * (0.3 + 0.4 * hash(x, y, 10)), 11, 'rgba(141,107,240,0.35)', 'rgba(141,107,240,0)');
        c.globalCompositeOperation = 'source-over';
        break;
      }
      case 'stone':
      case 'castle': {
        var rows = 3, bh = T / rows;
        c.fillStyle = wc[1];
        c.fillRect(px + 1, py + 1, T - 2, T - 2);
        c.strokeStyle = wc[0]; c.lineWidth = 1.6;
        for (i = 0; i < rows; i++) {
          var off = (i + x + y) % 2 ? T / 2 : 0;
          c.beginPath(); c.moveTo(px, py + i * bh); c.lineTo(px + T, py + i * bh); c.stroke();
          for (var k = -1; k < 2; k++) {
            var vx = px + off + k * T / 2 + T / 4;
            if (vx > px && vx < px + T) { c.beginPath(); c.moveTo(vx, py + i * bh); c.lineTo(vx, py + (i + 1) * bh); c.stroke(); }
          }
        }
        c.fillStyle = 'rgba(255,255,255,0.12)';
        c.fillRect(px + 1, py + 1, T - 2, 3);
        c.strokeStyle = th.wallStyle === 'castle' ? 'rgba(255,212,94,0.55)' : wc[2];
        c.lineWidth = 1.5;
        c.strokeRect(px + 1.5, py + 1.5, T - 3, T - 3);
        if (hash(x, y, 40) > 0.78) {
          c.strokeStyle = th.accent; c.lineWidth = 1.6; c.globalAlpha = 0.85;
          var rx = px + T / 2, ry = py + T / 2;
          c.beginPath(); c.arc(rx, ry, 6, 0, TAU); c.moveTo(rx, ry - 11); c.lineTo(rx, ry + 11); c.moveTo(rx - 9, ry); c.lineTo(rx + 9, ry); c.stroke();
          c.globalAlpha = 1;
        }
        break;
      }
    }

    // lit rim on walls that border walkable floor
    if (!this.world.isWall(x, y + 1)) { c.fillStyle = 'rgba(255,255,255,0.14)'; c.fillRect(px, py + T - 3, T, 3); }
  };

  /* ------------------------------------------------------------------ */
  /* Frame                                                               */
  /* ------------------------------------------------------------------ */

  Renderer.prototype.update = function (dt) {
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 3);
    this.flash = Math.max(0, this.flash - dt * 2.5);
    var w = this.world;
    this.particles.ambient(dt, w.cols * this.T, w.rows * this.T, this.theme.glow);
    this.particles.update(dt);
    var p = w.player;
    if (p && p.moving) {
      this.trailTimer = (this.trailTimer || 0) - dt;
      if (this.trailTimer <= 0) { this.trailTimer = 0.035; var c = p.centre(); this.particles.trail(c.x, c.y, '#7df3ff'); }
    }
  };

  Renderer.prototype.render = function () {
    var w = this.world;
    if (!w) return;
    var ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.drawImage(this.layer, 0, 0);

    var sx = 0, sy = 0;
    if (this.shake > 0) { sx = (Math.random() - 0.5) * 8 * this.shake; sy = (Math.random() - 0.5) * 8 * this.shake; }
    ctx.setTransform(this.pxScale, 0, 0, this.pxScale, sx * this.pxScale, sy * this.pxScale);

    this.drawEntities(w, this.time);
    this.particles.draw(ctx, this.time);

    if (this.flash > 0) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = 'rgba(255,255,255,' + (this.flash * 0.35).toFixed(3) + ')';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
  };

  /** Entities are drawn here; later systems (fairies, crystals, switches...) extend this method. */
  Renderer.prototype.drawEntities = function (world, t) {
    if (world.player) this.drawPlayer(world.player, t);
  };

  /** Temporary orb for the player; replaced by the animated fairy sprite in the next step. */
  Renderer.prototype.drawPlayer = function (p, t) {
    var c = p.centre(), ctx = this.ctx;
    this.glow(c.x, c.y, 34, '125,243,255', 0.6);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(c.x, c.y, 8 + Math.sin(t * 6) * 1.2, 0, TAU); ctx.fill();
  };

  /** Soft additive glow used by many sprites. */
  Renderer.prototype.glow = function (x, y, r, rgb, alpha) {
    var ctx = this.ctx;
    ctx.globalCompositeOperation = 'lighter';
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + rgb + ',' + (alpha == null ? 0.7 : alpha) + ')');
    g.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  };

  FR.Renderer = Renderer;
})(window.FR = window.FR || {});
