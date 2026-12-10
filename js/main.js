/* Fairy Rescue - application entry point.
 * Boots the UI and runs the main loop. All modules live on the shared FR namespace. */
(function (FR) {
  'use strict';

  FR.VERSION = '1.0.0';

  var renderer = null;
  var world = null;
  var running = false;
  var lastTime = 0;

  /** Temporary showcase board used while the real maze system is being built. */
  function demoWorld(themeName) {
    var cols = 15, rows = 11;
    return {
      cols: cols, rows: rows, theme: themeName,
      isWall: function (x, y) {
        if (x < 0 || y < 0 || x >= cols || y >= rows) return true;
        if (x === 0 || y === 0 || x === cols - 1 || y === rows - 1) return true;
        return x % 2 === 0 && y % 2 === 0 && FR.Util.hash(x, y, 1) > 0.25;
      },
      drawDemo: function (ctx, t, r) {
        r.glow(7.5 * 48 + Math.sin(t * 2) * 30, 5.5 * 48, 60, '125,243,255', 0.55);
      }
    };
  }

  function startGameScreen(themeName) {
    FR.UI.show('game');
    if (!renderer) renderer = new FR.Renderer(FR.$('gameCanvas'));
    world = demoWorld(themeName || 'glade');
    renderer.setWorld(world);
    FR.Background.stop();
    if (!running) { running = true; lastTime = performance.now(); requestAnimationFrame(tick); }
  }

  function tick(now) {
    if (!running) return;
    var dt = Math.min(0.05, (now - lastTime) / 1000 || 0);
    lastTime = now;
    renderer.update(dt);
    renderer.render();
    requestAnimationFrame(tick);
  }

  function boot() {
    document.body.classList.add('fr-ready');
    FR.Background.init();
    FR.UI.wireNavigation();
    document.body.setAttribute('data-screen', 'menu');

    FR.UI.bind('btnPlay', function () { startGameScreen(new URLSearchParams(location.search).get('theme')); });

    window.addEventListener('resize', function () { if (renderer && running) renderer.resize(); });
    if (window.ResizeObserver) {
      new ResizeObserver(function () { if (renderer && running) renderer.resize(); }).observe(FR.$('stage'));
    }

    FR.UI.onChange(function (name) {
      if (name !== 'game') { running = false; FR.Background.start(); }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window.FR = window.FR || {});
