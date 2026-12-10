/* Lightweight particle system in board coordinates (pixels at logical tile size).
 * Handles sparkles, expanding rings, floating text and ambient fireflies. */
(function (FR) {
  'use strict';

  var MAX = 700;

  function Particles() {
    this.list = [];
    this.ambientTimer = 0;
  }

  Particles.prototype.clear = function () { this.list.length = 0; };

  Particles.prototype.add = function (p) {
    if (this.list.length >= MAX) this.list.shift();
    this.list.push(p);
  };

  /** Radial burst of glowing sparks. */
  Particles.prototype.burst = function (x, y, color, count, speed, life) {
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2;
      var s = (0.35 + Math.random() * 0.65) * (speed || 90);
      this.add({
        kind: 'spark', x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: 0, max: (life || 0.7) * (0.6 + Math.random() * 0.6),
        r: 1.6 + Math.random() * 2.4, color: color, drag: 2.2
      });
    }
  };

  /** Expanding ring, used for rescues, portals and switches. */
  Particles.prototype.ring = function (x, y, color, radius) {
    this.add({ kind: 'ring', x: x, y: y, life: 0, max: 0.7, r: radius || 30, color: color });
  };

  /** Floating text such as "+3" or "Rescued!". */
  Particles.prototype.text = function (x, y, str, color) {
    this.add({ kind: 'text', x: x, y: y, vx: 0, vy: -34, life: 0, max: 1.1, str: str, color: color || '#fff4c2' });
  };

  /** Tiny trail spark following a moving sprite. */
  Particles.prototype.trail = function (x, y, color) {
    this.add({
      kind: 'spark', x: x + (Math.random() - 0.5) * 6, y: y + (Math.random() - 0.5) * 6,
      vx: (Math.random() - 0.5) * 12, vy: 8 + Math.random() * 10, life: 0, max: 0.55,
      r: 1.2 + Math.random() * 1.6, color: color, drag: 1
    });
  };

  /** Slow drifting fireflies across the board. */
  Particles.prototype.ambient = function (dt, w, h, rgb) {
    this.ambientTimer -= dt;
    if (this.ambientTimer > 0) return;
    this.ambientTimer = 0.16 + Math.random() * 0.2;
    this.add({
      kind: 'spark', x: Math.random() * w, y: h + 4, vx: (Math.random() - 0.5) * 16,
      vy: -(10 + Math.random() * 18), life: 0, max: 4 + Math.random() * 3,
      r: 1 + Math.random() * 1.8, color: 'rgb(' + rgb + ')', drag: 0, soft: true
    });
  };

  Particles.prototype.update = function (dt) {
    var list = this.list;
    for (var i = list.length - 1; i >= 0; i--) {
      var p = list[i];
      p.life += dt;
      if (p.life >= p.max) { list.splice(i, 1); continue; }
      if (p.kind === 'ring') continue;
      var d = Math.max(0, 1 - (p.drag || 0) * dt);
      p.vx *= d; p.vy *= d;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  };

  Particles.prototype.draw = function (ctx, t) {
    var list = this.list;
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      var k = p.life / p.max;
      if (p.kind === 'spark') {
        var a = p.soft ? Math.sin(k * Math.PI) * 0.8 : 1 - k;
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.max(0, a);
        var g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.2);
        g.addColorStop(0, p.color);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3.2, 0, 6.2832); ctx.fill();
      } else if (p.kind === 'ring') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (1 - k) * 0.9;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3 * (1 - k) + 1;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.3 + k), 0, 6.2832); ctx.stroke();
      } else if (p.kind === 'text') {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
        ctx.font = '700 15px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(12,10,42,0.9)';
        ctx.strokeText(p.str, p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.fillText(p.str, p.x, p.y);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  };

  FR.Particles = Particles;
})(window.FR = window.FR || {});
