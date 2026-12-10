/* Animated fantasy backdrop: night sky, twinkling stars, moon, parallax hills,
 * a distant castle and floating magical particles. Used behind every menu screen. */
(function (FR) {
  'use strict';

  var canvas, ctx, w = 0, h = 0, dpr = 1;
  var stars = [], orbs = [], shooting = null;
  var running = false, last = 0, time = 0;

  function rand(a, b) { return a + Math.random() * (b - a); }

  function seed() {
    stars = [];
    var n = Math.round((w * h) / 5500);
    for (var i = 0; i < n; i++) {
      stars.push({ x: Math.random(), y: Math.random() * 0.72, r: rand(0.4, 1.5), p: rand(0, 6.28), s: rand(0.6, 2.2) });
    }
    orbs = [];
    var m = Math.max(28, Math.round(w / 28));
    var tints = ['255,212,94', '125,243,255', '255,192,227', '201,182,255'];
    for (var j = 0; j < m; j++) {
      orbs.push({
        x: Math.random() * w, y: Math.random() * h, r: rand(1.5, 4.2),
        vx: rand(-8, 8), vy: rand(-22, -6), p: rand(0, 6.28), tint: tints[j % tints.length]
      });
    }
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed();
  }

  function hills(color, base, amp, freq, phase) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (var x = 0; x <= w; x += 8) {
      ctx.lineTo(x, h * base + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 2.3 + phase) * amp * 0.4);
    }
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }

  function castle(cx, baseY, s) {
    ctx.fillStyle = '#1a0f45';
    function tower(x, tw, th) {
      ctx.fillRect(cx + x * s, baseY - th * s, tw * s, th * s);
      ctx.beginPath();
      ctx.moveTo(cx + (x - 2) * s, baseY - th * s);
      ctx.lineTo(cx + (x + tw / 2) * s, baseY - (th + tw * 0.9) * s);
      ctx.lineTo(cx + (x + tw + 2) * s, baseY - th * s);
      ctx.fill();
    }
    ctx.fillRect(cx - 40 * s, baseY - 34 * s, 80 * s, 34 * s);
    tower(-52, 16, 62); tower(-8, 18, 84); tower(36, 16, 58);
    ctx.fillStyle = 'rgba(255, 212, 94, 0.85)';
    [[-46, 44], [1, 62], [42, 40], [-20, 20], [14, 20]].forEach(function (p) {
      ctx.fillRect(cx + p[0] * s, baseY - p[1] * s, 3.2 * s, 5 * s);
    });
  }

  function frame(now) {
    if (!running) return;
    var dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    time += dt;

    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#080625');
    g.addColorStop(0.5, '#25104f');
    g.addColorStop(0.82, '#5b2b86');
    g.addColorStop(1, '#a24c9a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // stars
    for (var i = 0; i < stars.length; i++) {
      var st = stars[i];
      var a = 0.45 + 0.55 * Math.sin(time * st.s + st.p);
      ctx.fillStyle = 'rgba(255,255,255,' + (a * 0.9).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(st.x * w, st.y * h, st.r, 0, 6.283);
      ctx.fill();
    }

    // moon
    var mx = w * 0.82, my = h * 0.2, mr = Math.max(26, Math.min(w, h) * 0.06);
    var mg = ctx.createRadialGradient(mx, my, mr * 0.4, mx, my, mr * 4);
    mg.addColorStop(0, 'rgba(255,244,214,0.55)');
    mg.addColorStop(1, 'rgba(255,244,214,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(mx - mr * 4, my - mr * 4, mr * 8, mr * 8);
    ctx.fillStyle = '#fff4d6';
    ctx.beginPath(); ctx.arc(mx, my, mr, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#25104f';
    ctx.beginPath(); ctx.arc(mx + mr * 0.42, my - mr * 0.1, mr * 0.88, 0, 6.283); ctx.fill();

    // shooting star
    if (!shooting && Math.random() < dt * 0.12) {
      shooting = { x: rand(0.1, 0.7) * w, y: rand(0.05, 0.3) * h, life: 0 };
    }
    if (shooting) {
      shooting.life += dt;
      var k = shooting.life / 0.9;
      var sx = shooting.x + k * w * 0.25, sy = shooting.y + k * h * 0.14;
      var sg = ctx.createLinearGradient(sx, sy, sx - 90, sy - 50);
      sg.addColorStop(0, 'rgba(255,255,255,' + (1 - k).toFixed(2) + ')');
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = sg; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 90, sy - 50); ctx.stroke();
      if (k >= 1) shooting = null;
    }

    // hills + castle
    hills('#2a1560', 0.74, 18, 0.006, 1.3);
    castle(w * 0.3, h * 0.745, Math.max(0.7, Math.min(w, h) / 650));
    hills('#1a0f45', 0.82, 22, 0.005, 3.1);
    hills('#0f0a30', 0.91, 16, 0.008, 5.2);

    // floating magical orbs
    ctx.globalCompositeOperation = 'lighter';
    for (var j = 0; j < orbs.length; j++) {
      var o = orbs[j];
      o.x += (o.vx + Math.sin(time + o.p) * 10) * dt;
      o.y += o.vy * dt;
      if (o.y < -10) { o.y = h + 10; o.x = Math.random() * w; }
      if (o.x < -10) o.x = w + 10;
      if (o.x > w + 10) o.x = -10;
      var tw = 0.5 + 0.5 * Math.sin(time * 2 + o.p);
      var og = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r * 5);
      og.addColorStop(0, 'rgba(' + o.tint + ',' + (0.85 * tw + 0.15).toFixed(2) + ')');
      og.addColorStop(1, 'rgba(' + o.tint + ',0)');
      ctx.fillStyle = og;
      ctx.beginPath(); ctx.arc(o.x, o.y, o.r * 5, 0, 6.283); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';

    requestAnimationFrame(frame);
  }

  FR.Background = {
    init: function () {
      canvas = document.getElementById('bgCanvas');
      if (!canvas) return;
      ctx = canvas.getContext('2d');
      resize();
      window.addEventListener('resize', resize);
      this.start();
    },
    start: function () {
      if (running || !canvas) return;
      running = true;
      last = performance.now();
      requestAnimationFrame(frame);
    },
    stop: function () { running = false; }
  };
})(window.FR = window.FR || {});
