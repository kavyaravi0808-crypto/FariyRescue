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
    this.buildHiddenSprites();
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
        if (this.solid(x, y)) this.drawWall(c, x, y); else this.drawFloor(c, x, y);
      }
    }

    // soft vignette so the centre of the board glows
    var vg = c.createRadialGradient(bw / 2, bh / 2, Math.min(bw, bh) * 0.35, bw / 2, bh / 2, Math.max(bw, bh) * 0.75);
    vg.addColorStop(0, 'rgba(8,4,30,0)');
    vg.addColorStop(1, 'rgba(8,4,30,0.5)');
    c.fillStyle = vg;
    c.fillRect(0, 0, bw, bh);
  };

  /** Tiles drawn as walls (includes hidden passages, which look like walls but can be walked through). */
  Renderer.prototype.solid = function (x, y) {
    return this.world.isWall(x, y);
  };

  /** Pre-render a wall sprite for every hidden passage so it can be drawn on top of the floor until discovered. */
  Renderer.prototype.buildHiddenSprites = function () {
    this.hiddenSprites = {};
    var w = this.world, T = this.T, list = w.hidden || [];
    for (var i = 0; i < list.length; i++) {
      var h = list[i], cv = document.createElement('canvas');
      cv.width = Math.ceil(T * this.pxScale); cv.height = Math.ceil(T * this.pxScale);
      var c = cv.getContext('2d');
      c.setTransform(this.pxScale, 0, 0, this.pxScale, -h.x * T * this.pxScale, -h.y * T * this.pxScale);
      this.drawWall(c, h.x, h.y);
      this.hiddenSprites[h.x + ',' + h.y] = cv;
    }
  };

  Renderer.prototype.drawFloor = function (c, x, y) {
    var T = this.T, th = this.theme, px = x * T, py = y * T, w = this.world;
    c.fillStyle = (x + y) % 2 ? th.floor[0] : th.floor[1];
    c.fillRect(px, py, T, T);
    c.strokeStyle = th.floorLine;
    c.lineWidth = 1;
    c.strokeRect(px + 0.5, py + 0.5, T - 1, T - 1);

    // depth shading next to walls
    if (this.solid(x, y - 1)) { var g = c.createLinearGradient(0, py, 0, py + 14); g.addColorStop(0, 'rgba(0,0,0,0.42)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(px, py, T, 14); }
    if (this.solid(x - 1, y)) { var g2 = c.createLinearGradient(px, 0, px + 10, 0); g2.addColorStop(0, 'rgba(0,0,0,0.3)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g2; c.fillRect(px, py, 10, T); }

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
    if (!this.solid(x, y + 1)) { c.fillStyle = 'rgba(255,255,255,0.14)'; c.fillRect(px, py + T - 3, T, 3); }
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
    var fl = w.fairies || [], fi;
    for (fi = 0; fi < fl.length; fi++) {
      if (fl[fi].rescued && w.player && Math.random() < dt * 14) { var fc = fl[fi].centre(); this.particles.trail(fc.x, fc.y, 'rgb(' + fl[fi].rgb + ')'); }
    }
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

  /** Entities are drawn here; later systems (crystals, switches, portals...) extend this method. */
  Renderer.prototype.drawEntities = function (world, t) {
    var i, T = this.T;
    if (world.exit) this.drawExit(world.exit, world.exitAnim || 0, t);
    var hid = world.hidden || [];
    for (i = 0; i < hid.length; i++) this.drawHidden(hid[i], t);
    var sws = world.switches || [], drs = world.doors || [];
    for (i = 0; i < sws.length; i++) this.drawSwitch(sws[i], t);
    for (i = 0; i < drs.length; i++) if (drs[i].anim < 0.98) this.drawDoor(drs[i], t);
    this.drawPortalLinks(world, t);
    this.drawBeams(world, t);
    var shd = world.shadows || [];
    for (i = 0; i < shd.length; i++) this.drawShadow(shd[i], t);
    var vn = world.vanish || [], tmd = world.timed || [], pts = world.portals || [];
    for (i = 0; i < vn.length; i++) this.drawVanish(vn[i], t);
    for (i = 0; i < tmd.length; i++) this.drawTimed(tmd[i], world, t);
    for (i = 0; i < pts.length; i++) this.drawPortal(pts[i], t);
    var locks = world.locks || [], keys = world.keyItems || [], movers = world.movers || [];
    for (i = 0; i < locks.length; i++) if (locks[i].anim < 0.98) this.drawLock(locks[i], t);
    for (i = 0; i < keys.length; i++) if (!keys[i].taken) this.drawKey((keys[i].x + 0.5) * T, (keys[i].y + 0.5) * T, t, keys[i].phase);
    var crystals = world.crystals || [];
    for (i = 0; i < crystals.length; i++) {
      if (!crystals[i].taken) this.drawCrystal((crystals[i].x + 0.5) * T, (crystals[i].y + 0.5) * T, t, crystals[i].phase);
    }
    var barriers = world.barriers || [];
    for (i = 0; i < barriers.length; i++) {
      if (barriers[i].anim < 1) this.drawBarrier(barriers[i], world.barrierNeed, world.collected, t);
    }
    var fairies = world.fairies || [];
    for (i = 0; i < fairies.length; i++) {
      var f = fairies[i], c = f.centre();
      if (!f.rescued) {
        this.drawFairy(c.x, c.y, { color: f.color, rgb: f.rgb, t: t, phase: f.phase, scale: 1.05, alpha: 0.85, flapSpeed: 9 });
        this.drawCage(c.x, c.y, t, f.phase);
      }
    }
    for (i = 0; i < fairies.length; i++) {
      var g = fairies[i];
      if (g.rescued) {
        var gc = g.centre();
        this.drawFairy(gc.x, gc.y, { color: g.color, rgb: g.rgb, t: t, phase: g.phase, scale: 1.2, facing: g.facing });
      }
    }
    for (i = 0; i < movers.length; i++) this.drawMover(movers[i], world, t);
    if (world.player) {
      var p = world.player, pc = p.centre();
      var blink = p.invuln > 0 && Math.floor(t * 14) % 2 === 0;
      this.drawFairy(pc.x, pc.y, { color: '#7df3ff', rgb: '125,243,255', t: t, phase: 0, scale: 1.4, facing: p.facing, wand: true, alpha: blink ? 0.35 : 1, flapSpeed: 22 });
    }
  };

  /**
   * Animated fairy sprite drawn with canvas paths: glow halo, flapping wings, dress, head and hair.
   * o: { color, rgb, t, phase, scale, facing, alpha, wand, flapSpeed }
   */
  Renderer.prototype.drawFairy = function (x, y, o) {
    var ctx = this.ctx, s = o.scale || 1, ph = o.phase || 0, t = o.t;
    var bob = Math.sin(t * 3.2 + ph) * 2.2 * s;
    var flap = Math.sin(t * (o.flapSpeed || 18) + ph);
    this.glow(x, y + bob, 27 * s, o.rgb || '255,255,255', 0.5);

    ctx.save();
    ctx.translate(x, y + bob);
    ctx.scale(s * (o.facing < 0 ? -1 : 1), s);
    ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;

    // wings (mirrored pair, upper and lower)
    for (var side = -1; side <= 1; side += 2) {
      var raise = 0.3 + 0.5 * (0.5 + 0.5 * flap);
      ctx.save();
      ctx.translate(side * 1.5, -2);
      ctx.rotate(-side * raise);
      var wg = ctx.createRadialGradient(side * 7, -3, 1, side * 7, -3, 10);
      wg.addColorStop(0, 'rgba(255,255,255,0.95)');
      wg.addColorStop(1, 'rgba(' + (o.rgb || '255,255,255') + ',0.35)');
      ctx.fillStyle = wg;
      ctx.beginPath(); ctx.ellipse(side * 8, -4, 9, 4.4, 0, 0, TAU); ctx.fill();
      ctx.rotate(side * 0.7);
      ctx.fillStyle = 'rgba(' + (o.rgb || '255,255,255') + ',0.55)';
      ctx.beginPath(); ctx.ellipse(side * 6, 3, 6, 3, 0, 0, TAU); ctx.fill();
      ctx.restore();
    }

    // dress
    var dg = ctx.createLinearGradient(0, 0, 0, 11);
    dg.addColorStop(0, '#ffffff');
    dg.addColorStop(1, o.color);
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.moveTo(-2.6, -0.5); ctx.lineTo(2.6, -0.5); ctx.lineTo(5.6, 9.5);
    ctx.quadraticCurveTo(0, 12, -5.6, 9.5); ctx.closePath(); ctx.fill();

    // legs peeking out
    ctx.strokeStyle = '#ffe9d6'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-1.8, 10.5); ctx.lineTo(-2, 13.5); ctx.moveTo(1.8, 10.5); ctx.lineTo(2, 13.5); ctx.stroke();

    // head and hair
    ctx.fillStyle = '#ffe9d6';
    ctx.beginPath(); ctx.arc(0, -5.6, 4.3, 0, TAU); ctx.fill();
    ctx.fillStyle = o.wand ? '#fff4c2' : o.color;
    ctx.beginPath(); ctx.arc(0, -6.6, 4.5, Math.PI, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(-3.6, -7.6, 1.9, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2b1b55';
    ctx.beginPath(); ctx.arc(-1.5, -5.2, 0.75, 0, TAU); ctx.arc(1.6, -5.2, 0.75, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,140,170,0.6)';
    ctx.beginPath(); ctx.arc(-2.6, -3.8, 0.9, 0, TAU); ctx.arc(2.7, -3.8, 0.9, 0, TAU); ctx.fill();

    if (o.wand) {
      ctx.strokeStyle = '#ffd45e'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(4, 3); ctx.lineTo(10.5, -6); ctx.stroke();
      ctx.fillStyle = '#fff2b8';
      var sp = 0.8 + 0.25 * Math.sin(t * 8);
      ctx.save(); ctx.translate(10.5, -7); ctx.scale(sp, sp);
      ctx.beginPath();
      for (var k = 0; k < 8; k++) { var r = k % 2 ? 1.6 : 4.2, a = k * Math.PI / 4; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); ctx.restore();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  };

  /** Golden bubble cage drawn over a captive fairy. */
  Renderer.prototype.drawCage = function (x, y, t, phase) {
    var ctx = this.ctx, pulse = 0.65 + 0.35 * Math.sin(t * 2.4 + phase);
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(125,243,255,0.1)';
    ctx.beginPath(); ctx.ellipse(0, -1, 15.5, 17, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,212,94,' + (0.7 + 0.3 * pulse).toFixed(2) + ')';
    ctx.lineWidth = 1.8;
    for (var i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 2.2, -16);
      ctx.quadraticCurveTo(i * 9.5, 0, i * 6.4, 15);
      ctx.stroke();
    }
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(0, 15, 12, 3.4, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, -16, 3.4, 1.6, 0, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#ffd45e';
    ctx.beginPath(); ctx.arc(0, -19, 2.4, 0, TAU); ctx.fill();
    ctx.restore();
    this.glow(x, y, 30, '255,212,94', 0.18 * pulse);
  };

  var KEYCOL = {
    a: { c: '#ffb3e1', rgb: '255,179,225' }, b: { c: '#7df3ff', rgb: '125,243,255' },
    c: { c: '#ffd45e', rgb: '255,212,94' }, d: { c: '#c9b6ff', rgb: '201,182,255' }
  };
  Renderer.KEYCOL = KEYCOL;

  /** Floor switch: a rune plate with a crystal orb that lights up when active. */
  Renderer.prototype.drawSwitch = function (sw, t) {
    var ctx = this.ctx, T = this.T, x = (sw.x + 0.5) * T, y = (sw.y + 0.5) * T, k = KEYCOL[sw.id];
    var on = sw.on ? 1 : 0;
    this.glow(x, y, 22 + sw.pulse * 22, k.rgb, 0.18 + 0.4 * on + 0.4 * sw.pulse);
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(12,10,42,0.75)';
    ctx.beginPath(); ctx.arc(0, 2, 15, 0, TAU); ctx.fill();
    ctx.strokeStyle = k.c; ctx.lineWidth = 2; ctx.globalAlpha = 0.5 + 0.5 * on;
    ctx.beginPath(); ctx.arc(0, 2, 15, 0, TAU); ctx.stroke();
    ctx.globalAlpha = 1;
    var lift = on ? 0 : -3 + Math.sin(t * 3 + sw.x) * 1.2;
    var g = ctx.createRadialGradient(-2, lift - 2, 1, 0, lift, 9);
    g.addColorStop(0, on ? '#ffffff' : '#e8defa');
    g.addColorStop(1, on ? k.c : 'rgba(141,107,240,0.9)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, lift, 8.5, 0, TAU); ctx.fill();
    ctx.fillStyle = on ? '#3a1a00' : 'rgba(12,10,42,0.85)';
    ctx.font = '700 10px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(sw.id.toUpperCase(), 0, lift + 0.5);
    ctx.restore();
  };

  /** Magic door: a glowing portcullis of light bars that fades away when its switch is on. */
  Renderer.prototype.drawDoor = function (d, t) {
    var ctx = this.ctx, T = this.T, x = d.x * T, y = d.y * T, k = KEYCOL[d.id], a = 1 - d.anim;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(12,10,42,0.82)';
    ctx.fillRect(x + 2, y + 2, T - 4, T - 4);
    var shimmer = 0.6 + 0.4 * Math.sin(t * 4 + d.x);
    ctx.strokeStyle = k.c; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (var i = 0; i < 4; i++) {
      var bx = x + 8 + i * ((T - 16) / 3);
      ctx.globalAlpha = a * (0.55 + 0.45 * shimmer);
      ctx.beginPath(); ctx.moveTo(bx, y + 4 + d.anim * 18); ctx.lineTo(bx, y + T - 4 - d.anim * 18); ctx.stroke();
    }
    ctx.globalAlpha = a;
    ctx.strokeStyle = k.c; ctx.lineWidth = 2; ctx.strokeRect(x + 3, y + 3, T - 6, T - 6);
    ctx.fillStyle = k.c;
    ctx.font = '700 12px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(d.id.toUpperCase(), x + T / 2, y + T / 2 + 1);
    ctx.restore();
    this.glow(x + T / 2, y + T / 2, 30, k.rgb, 0.22 * a);
  };

  var PORTALCOL = {
    '1': { c: '#7df3ff', rgb: '125,243,255' }, '2': { c: '#ffb3e1', rgb: '255,179,225' }, '3': { c: '#ffd45e', rgb: '255,212,94' },
    '4': { c: '#9ff5d6', rgb: '159,245,214' }, '5': { c: '#c9b6ff', rgb: '201,182,255' }, '6': { c: '#ff9a7a', rgb: '255,154,122' }
  };

  Renderer.PORTALCOL = PORTALCOL;

  /** Teleport portal: a spinning spiral gate; the digit tells which portals are linked. */
  Renderer.prototype.drawPortal = function (pt, t) {
    var ctx = this.ctx, T = this.T, x = (pt.x + 0.5) * T, y = (pt.y + 0.5) * T, k = PORTALCOL[pt.group];
    this.glow(x, y, 30 + pt.pulse * 24, k.rgb, 0.35 + 0.4 * pt.pulse);
    ctx.save();
    ctx.translate(x, y);
    var bg = ctx.createRadialGradient(0, 0, 2, 0, 0, 18);
    bg.addColorStop(0, 'rgba(12,10,42,0.95)'); bg.addColorStop(1, 'rgba(' + k.rgb + ',0.25)');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.arc(0, 0, 18, 0, TAU); ctx.fill();
    ctx.lineCap = 'round';
    for (var arm = 0; arm < 3; arm++) {
      ctx.strokeStyle = k.c; ctx.globalAlpha = 0.9 - arm * 0.2; ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (var i = 0; i <= 14; i++) {
        var f = i / 14, a = t * 2.4 + arm * 2.094 + f * 5.2, r = 3 + f * 14;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = k.c; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 18, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '700 11px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(pt.group, 0, 1);
    ctx.restore();
  };

  /** Timed barrier: a violet force field that switches on and off every few steps; the number counts down. */
  Renderer.prototype.drawTimed = function (tm, world, t) {
    var ctx = this.ctx, T = this.T, x = tm.x * T, y = tm.y * T, open = world.timedIsOpen();
    var left = world.timedCountdown();
    ctx.save();
    if (!open) {
      var g = ctx.createLinearGradient(x, y, x + T, y + T);
      g.addColorStop(0, 'rgba(255,90,170,0.6)'); g.addColorStop(1, 'rgba(141,107,240,0.65)');
      ctx.fillStyle = g; ctx.fillRect(x + 3, y + 3, T - 6, T - 6);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
      ctx.beginPath();
      for (var i = -T; i < T; i += 9) { ctx.moveTo(x + 3 + i + (t * 12) % 9, y + T - 3); ctx.lineTo(x + 3 + i + T - 6 + (t * 12) % 9, y + 3); }
      ctx.save(); ctx.beginPath(); ctx.rect(x + 3, y + 3, T - 6, T - 6); ctx.clip(); ctx.stroke(); ctx.restore();
      ctx.strokeStyle = '#ff8fc7'; ctx.lineWidth = 2.4; ctx.strokeRect(x + 3, y + 3, T - 6, T - 6);
    } else {
      ctx.setLineDash([4, 5]); ctx.lineDashOffset = -t * 8;
      ctx.strokeStyle = 'rgba(125,243,255,0.65)'; ctx.lineWidth = 2; ctx.strokeRect(x + 4, y + 4, T - 8, T - 8);
      ctx.setLineDash([]);
    }
    var cx = x + T / 2, cy = y + T / 2;
    ctx.fillStyle = 'rgba(12,10,42,0.82)';
    ctx.beginPath(); ctx.arc(cx, cy, 9, 0, TAU); ctx.fill();
    ctx.fillStyle = left === 1 ? '#ffd45e' : '#fff';
    ctx.font = '700 12px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(left), cx, cy + 1);
    ctx.restore();
    if (!open) this.glow(cx, cy, 30, '255,90,170', 0.25);
  };

  /** Vanishing platform: a glassy tile that shatters once the Guardian steps off it, leaving a pit. */
  Renderer.prototype.drawVanish = function (v, t) {
    var ctx = this.ctx, T = this.T, x = v.x * T, y = v.y * T;
    ctx.save();
    if (!v.gone) {
      var g = ctx.createLinearGradient(x, y, x + T, y + T);
      g.addColorStop(0, 'rgba(217,251,255,0.75)'); g.addColorStop(1, 'rgba(125,243,255,0.4)');
      ctx.fillStyle = g; ctx.fillRect(x + 2, y + 2, T - 4, T - 4);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.5; ctx.strokeRect(x + 2.5, y + 2.5, T - 5, T - 5);
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x + 8, y + T - 10); ctx.lineTo(x + 20, y + 14); ctx.lineTo(x + T - 10, y + 22); ctx.stroke();
      var sh = (t * 30 + v.x * 13) % (T * 2) - T / 2;
      ctx.save(); ctx.beginPath(); ctx.rect(x + 2, y + 2, T - 4, T - 4); ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x + sh, y, 6, T);
      ctx.restore();
    } else {
      var a = v.anim;
      ctx.fillStyle = 'rgba(4,2,16,' + Math.min(0.92, 0.3 + a).toFixed(2) + ')';
      ctx.fillRect(x + 1, y + 1, T - 2, T - 2);
      ctx.strokeStyle = 'rgba(125,243,255,0.35)'; ctx.lineWidth = 1.5; ctx.strokeRect(x + 1.5, y + 1.5, T - 3, T - 3);
      if (a < 1) {
        ctx.fillStyle = 'rgba(217,251,255,' + (1 - a).toFixed(2) + ')';
        for (var i = 0; i < 6; i++) {
          var sx = x + 8 + (i % 3) * 14 + Math.sin(i * 5) * 3, sy = y + 8 + Math.floor(i / 3) * 18 + a * 40 * (1 + i * 0.15);
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + 7, sy + 3); ctx.lineTo(sx + 2, sy + 9); ctx.closePath(); ctx.fill();
        }
      }
    }
    ctx.restore();
  };

  /** Faint dotted arcs between linked portals so players can read the teleport network at a glance. */
  Renderer.prototype.drawPortalLinks = function (world, t) {
    if (!world.portalLinks || !world.portals || !world.portals.length) return;
    var ctx = this.ctx, T = this.T, links = world.portalLinks();
    ctx.save();
    ctx.lineWidth = 1.6;
    ctx.setLineDash([2, 7]);
    ctx.lineDashOffset = -t * 10;
    links.forEach(function (l) {
      var size = world.portals.filter(function (q) { return q.group === l.group; }).length;
      if (size === 2 && (l.a.x > l.b.x || (l.a.x === l.b.x && l.a.y > l.b.y))) return;
      var k = PORTALCOL[l.group];
      var ax = (l.a.x + 0.5) * T, ay = (l.a.y + 0.5) * T, bx = (l.b.x + 0.5) * T, by = (l.b.y + 0.5) * T;
      ctx.strokeStyle = 'rgba(' + k.rgb + ',0.28)';
      ctx.beginPath(); ctx.moveTo(ax, ay);
      ctx.quadraticCurveTo((ax + bx) / 2, Math.min(ay, by) - Math.abs(ax - bx) * 0.12 - 12, bx, by);
      ctx.stroke();
    });
    ctx.restore();
  };

  /** Beams that flash from a switch to every door it controls. */
  Renderer.prototype.drawBeams = function (world, t) {
    var beams = world.beams;
    if (!beams || !beams.length) return;
    var ctx = this.ctx, T = this.T;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    beams.forEach(function (b) {
      var k = KEYCOL[b.id];
      var ax = (b.x1 + 0.5) * T, ay = (b.y1 + 0.5) * T, bx = (b.x2 + 0.5) * T, by = (b.y2 + 0.5) * T;
      var reach = Math.min(1, (1 - b.life) * 2.6 + 0.15);
      ctx.strokeStyle = 'rgba(' + k.rgb + ',' + (0.75 * b.life).toFixed(2) + ')';
      ctx.lineWidth = 3 * b.life + 1;
      ctx.setLineDash([6, 6]); ctx.lineDashOffset = -t * 60;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + (bx - ax) * reach, ay + (by - ay) * reach); ctx.stroke();
    });
    ctx.restore();
  };

  /** Shadow patch: swirling dark mist that drains extra magic energy when crossed. */
  Renderer.prototype.drawShadow = function (sh, t) {
    var ctx = this.ctx, T = this.T, cx = (sh.x + 0.5) * T, cy = (sh.y + 0.5) * T;
    ctx.save();
    var g = ctx.createRadialGradient(cx, cy, 2, cx, cy, T * 0.62);
    g.addColorStop(0, 'rgba(10,4,24,0.92)'); g.addColorStop(1, 'rgba(60,20,110,0.15)');
    ctx.fillStyle = g; ctx.fillRect(sh.x * T, sh.y * T, T, T);
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 3; i++) {
      var a = t * 0.9 + i * 2.1 + sh.phase;
      ctx.fillStyle = 'rgba(141,107,240,0.22)';
      ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * 9, cy + Math.sin(a * 1.3) * 8, 9, 6, a, 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = 'rgba(167,120,255,0.55)'; ctx.lineWidth = 1.5; ctx.setLineDash([3, 4]);
    ctx.strokeRect(sh.x * T + 3, sh.y * T + 3, T - 6, T - 6); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(201,182,255,0.8)'; ctx.font = '700 10px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('-' + (this.world.shadowCost || 3), cx, cy + 1);
    ctx.restore();
  };

  /** Hidden passage: looks exactly like the wall around it, with a faint glimmer, until discovered. */
  Renderer.prototype.drawHidden = function (h, t) {
    var ctx = this.ctx, T = this.T, sp = this.hiddenSprites && this.hiddenSprites[h.x + ',' + h.y];
    var a = 1 - h.anim;
    if (sp && a > 0.01) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = a;
      ctx.drawImage(sp, h.x * T * this.pxScale, h.y * T * this.pxScale);
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    if (!h.found) {
      var g = 0.5 + 0.5 * Math.sin(t * 2.2 + h.x * 1.7 + h.y);
      this.glow((h.x + 0.5) * T + Math.sin(t + h.y) * 6, (h.y + 0.5) * T + Math.cos(t * 1.3 + h.x) * 6, 10, '255,243,170', 0.12 + 0.22 * g);
    }
  };

  /** Golden key. */
  Renderer.prototype.drawKey = function (x, y, t, phase) {
    var ctx = this.ctx, bob = Math.sin(t * 2.6 + phase) * 2.4;
    this.glow(x, y + bob, 24, '255,212,94', 0.4);
    ctx.save();
    ctx.translate(x, y + bob);
    ctx.rotate(-0.6 + Math.sin(t * 1.5 + phase) * 0.12);
    ctx.strokeStyle = '#ffd45e'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(-6, 0, 5, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-1, 0); ctx.lineTo(11, 0); ctx.moveTo(8, 0); ctx.lineTo(8, 5); ctx.moveTo(11, 0); ctx.lineTo(11, 4); ctx.stroke();
    ctx.strokeStyle = '#fff6c8'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-1, -1); ctx.lineTo(10, -1); ctx.stroke();
    ctx.restore();
  };

  /** Locked gate: a thorn-and-gold gate with a padlock; opens permanently with one key. */
  Renderer.prototype.drawLock = function (lk, t) {
    var ctx = this.ctx, T = this.T, x = lk.x * T, y = lk.y * T, a = 1 - lk.anim;
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(40,20,5,0.88)';
    ctx.fillRect(x + 2, y + 2, T - 4, T - 4);
    ctx.strokeStyle = '#c8a24e'; ctx.lineWidth = 3;
    for (var i = 0; i < 3; i++) {
      var bx = x + 10 + i * 14;
      ctx.beginPath(); ctx.moveTo(bx, y + 4 - lk.anim * 10); ctx.lineTo(bx, y + T - 4); ctx.stroke();
    }
    ctx.strokeStyle = '#ffd45e'; ctx.lineWidth = 2; ctx.strokeRect(x + 3, y + 3, T - 6, T - 6);
    var cx = x + T / 2, cy = y + T / 2 + 2;
    ctx.fillStyle = '#ffd45e';
    ctx.beginPath(); ctx.rect(cx - 7, cy - 2, 14, 11); ctx.fill();
    ctx.strokeStyle = '#ffd45e'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(cx, cy - 2, 5, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#3a1a00'; ctx.beginPath(); ctx.arc(cx, cy + 3, 1.8, 0, TAU); ctx.fill();
    ctx.restore();
    this.glow(x + T / 2, y + T / 2, 28, '255,212,94', 0.2 * a * (0.7 + 0.3 * Math.sin(t * 3)));
  };

  /** Moving barrier: a thorned shield of dark magic that glides along its track; an arrow shows where it goes next. */
  Renderer.prototype.drawMover = function (mv, world, t) {
    var ctx = this.ctx, T = this.T, k = Math.min(1, mv.slide), e = 1 - (1 - k) * (1 - k);
    var cx = ((mv.prevX + (mv.x - mv.prevX) * e) + 0.5) * T, cy = ((mv.prevY + (mv.y - mv.prevY) * e) + 0.5) * T;
    var nx = world.moverNext ? world.moverNext(mv) : null;
    if (nx) {
      var ax = (nx.x + 0.5) * T, ay = (nx.y + 0.5) * T, ang = Math.atan2(ay - cy, ax - cx);
      ctx.save();
      ctx.translate(cx + (nx.x - mv.x) * T * 0.62, cy + (nx.y - mv.y) * T * 0.62);
      ctx.rotate(ang);
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(t * 6);
      ctx.fillStyle = '#ff9ec7';
      ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(-4, -6); ctx.lineTo(-1, 0); ctx.lineTo(-4, 6); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    if (mv.kind === 'shade') {
      this.glow(cx, cy, 34, '140,90,255', 0.45);
      ctx.save();
      ctx.translate(cx, cy + Math.sin(t * 3 + mv.idx) * 2);
      var sg = ctx.createRadialGradient(0, -4, 2, 0, 0, 20);
      sg.addColorStop(0, '#3b2468'); sg.addColorStop(1, '#0a0418');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.moveTo(-15, 14);
      ctx.quadraticCurveTo(-18, -14, 0, -17); ctx.quadraticCurveTo(18, -14, 15, 14);
      for (var w = 0; w < 4; w++) ctx.quadraticCurveTo(15 - w * 7.5 - 3.75, 8 + (w % 2 ? 5 : -2), 15 - (w + 1) * 7.5, 14);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(167,120,255,0.8)'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = '#d9fbff';
      ctx.beginPath(); ctx.ellipse(-5.5, -3, 2.6, 3.6, 0, 0, TAU); ctx.ellipse(5.5, -3, 2.6, 3.6, 0, 0, TAU); ctx.fill();
      ctx.restore();
      return;
    }
    this.glow(cx, cy, 34, '255,120,190', 0.4);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(t * 1.6) * 0.08);
    var g = ctx.createRadialGradient(0, -3, 3, 0, 0, 20);
    g.addColorStop(0, '#5b1a6e'); g.addColorStop(1, '#1b0838');
    ctx.fillStyle = g;
    ctx.beginPath();
    for (var i = 0; i < 12; i++) { var a = i * Math.PI / 6, r = i % 2 ? 12 : 21; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ff8fc7'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffd1f0';
    ctx.beginPath(); ctx.ellipse(0, 0, 6, 4 + Math.sin(t * 5) * 1, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2b0b40'; ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, TAU); ctx.fill();
    ctx.restore();
  };

  /** Exit portal: a dim sealed ring until all fairies are free, then a swirling golden gateway. */
  Renderer.prototype.drawExit = function (e, open, t) {
    var ctx = this.ctx, T = this.T, x = (e.x + 0.5) * T, y = (e.y + 0.5) * T;
    var rgb = open > 0 ? '255,212,94' : '141,107,240';
    this.glow(x, y, 20 + 24 * open + Math.sin(t * 3) * 3, rgb, 0.25 + 0.5 * open);
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(12,10,42,' + (0.7 - 0.2 * open).toFixed(2) + ')';
    ctx.beginPath(); ctx.ellipse(0, 0, 17, 20, 0, 0, TAU); ctx.fill();
    for (var i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate(t * (open ? 1.6 : 0.4) * (i % 2 ? -1 : 1) + i);
      ctx.strokeStyle = open ? ['#fff2b8', '#ffd45e', '#ffc0e3'][i] : 'rgba(201,182,255,0.6)';
      ctx.lineWidth = 2.4 - i * 0.5;
      ctx.setLineDash([9 - i * 2, 6]);
      ctx.beginPath(); ctx.ellipse(0, 0, 18 - i * 4, 21 - i * 4.5, 0, 0, TAU); ctx.stroke();
      ctx.restore();
    }
    ctx.setLineDash([]);
    if (!open) {
      ctx.fillStyle = 'rgba(201,182,255,0.85)';
      ctx.fillRect(-5, -2, 10, 8);
      ctx.strokeStyle = 'rgba(201,182,255,0.85)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, -2, 4, Math.PI, 0); ctx.stroke();
    } else {
      ctx.fillStyle = '#fff';
      ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.arc(0, 0, 4 + Math.sin(t * 6) * 1.2, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  };

  /** Floating faceted crystal. */
  Renderer.prototype.drawCrystal = function (x, y, t, phase) {
    var ctx = this.ctx, bob = Math.sin(t * 2.5 + phase) * 2.6;
    this.glow(x, y + bob, 26, '125,243,255', 0.42 + 0.15 * Math.sin(t * 3 + phase));
    ctx.save();
    ctx.translate(x, y + bob);
    var g = ctx.createLinearGradient(-8, -12, 8, 13);
    g.addColorStop(0, '#f2feff'); g.addColorStop(0.5, '#7df3ff'); g.addColorStop(1, '#5b7cff');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(8, -2); ctx.lineTo(0, 13); ctx.lineTo(-8, -2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(-8, -2); ctx.lineTo(0, 1); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-8, -2); ctx.lineTo(8, -2); ctx.moveTo(0, -13); ctx.lineTo(0, 13); ctx.stroke();
    var sh = 0.5 + 0.5 * Math.sin(t * 4 + phase * 2);
    ctx.fillStyle = 'rgba(255,255,255,' + (0.4 + 0.5 * sh).toFixed(2) + ')';
    ctx.beginPath(); ctx.arc(-3, -6, 1.6, 0, TAU); ctx.fill();
    ctx.restore();
  };

  /** Shimmering magical barrier showing how many crystals are needed to dissolve it. */
  Renderer.prototype.drawBarrier = function (b, need, have, t) {
    var ctx = this.ctx, T = this.T, x = b.x * T, y = b.y * T, fade = 1 - b.anim;
    var cx = x + T / 2, cy = y + T / 2;
    ctx.save();
    ctx.globalAlpha = fade;
    var g = ctx.createLinearGradient(x, y, x + T, y + T);
    g.addColorStop(0, 'rgba(141,107,240,0.55)');
    g.addColorStop(0.5, 'rgba(125,243,255,0.4)');
    g.addColorStop(1, 'rgba(255,192,227,0.55)');
    ctx.fillStyle = g;
    ctx.fillRect(x + 3, y + 3, T - 6, T - 6);
    // moving scan lines
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.2;
    for (var i = 0; i < 4; i++) {
      var ly = y + 3 + ((t * 18 + i * 11) % (T - 6));
      ctx.beginPath(); ctx.moveTo(x + 4, ly); ctx.lineTo(x + T - 4, ly); ctx.stroke();
    }
    ctx.setLineDash([5, 4]);
    ctx.lineDashOffset = -t * 14;
    ctx.strokeStyle = 'rgba(125,243,255,0.95)';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(x + 3, y + 3, T - 6, T - 6);
    ctx.setLineDash([]);
    // rune plate with the remaining crystal count
    ctx.fillStyle = 'rgba(12,10,42,0.78)';
    ctx.beginPath();
    for (var k = 0; k < 6; k++) { var a = k * Math.PI / 3 + Math.PI / 6; ctx.lineTo(cx + Math.cos(a) * 11, cy + Math.sin(a) * 11); }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffd45e'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#fff4c2';
    ctx.font = '700 13px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.max(0, need - have)), cx, cy + 1);
    ctx.restore();
    this.glow(cx, cy, 30 * fade, '167,120,255', 0.35 * fade);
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
