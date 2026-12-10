/* Fairy Rescue - application entry point.
 * Boots the UI and runs the main loop. All modules live on the shared FR namespace. */
(function (FR) {
  'use strict';

  FR.VERSION = '1.0.0';

  var renderer = null;
  var game = null;
  var running = false;
  var lastTime = 0;

  /** Temporary showcase board used while the real maze system is being built. */
  function demoWorld(themeName) {
    var cols = 15, rows = 11;
    return {
      cols: cols, rows: rows, theme: themeName, start: { x: 1, y: 1 }, fairies: [{ x: 5, y: 3 }, { x: 11, y: 5 }, { x: 3, y: 9 }, { x: 13, y: 9 }],
      isWall: function (x, y) {
        if (x < 0 || y < 0 || x >= cols || y >= rows) return true;
        if (x === 0 || y === 0 || x === cols - 1 || y === rows - 1) return true;
        return x % 2 === 0 && y % 2 === 0 && FR.Util.hash(x, y, 1) > 0.25;
      }
    };
  }

  function startGameScreen(themeName) {
    FR.UI.show('game');
    if (!renderer) renderer = new FR.Renderer(FR.$('gameCanvas'));
    if (!game) game = new FR.Game();
    game.loadWorld(demoWorld(themeName || 'glade'));
    renderer.setWorld(game);
    FR.Input.clear();
    FR.Input.setEnabled(true);
    FR.Background.stop();
    if (!running) { running = true; lastTime = performance.now(); requestAnimationFrame(tick); }
  }

  function tick(now) {
    if (!running) return;
    var dt = Math.min(0.05, (now - lastTime) / 1000 || 0);
    lastTime = now;
    game.update(dt, FR.Input.held());
    renderer.update(dt);
    renderer.render();
    requestAnimationFrame(tick);
  }

  function boot() {
    document.body.classList.add('fr-ready');
    FR.Background.init();
    FR.UI.wireNavigation();
    document.body.setAttribute('data-screen', 'menu');

    FR.Input.init(FR.$('gameCanvas'), {
      move: function (dir) { if (game) game.queueMove(dir); },
      pause: function () { if (game) game.togglePause(); },
      restart: function () { if (game) game.loadWorld(demoWorld(game.theme)); renderer.setWorld(game); },
      mute: function () { /* sound arrives with the audio system */ }
    });

    FR.UI.bind('btnPlay', function () { startGameScreen(new URLSearchParams(location.search).get('theme')); });

    window.addEventListener('resize', function () { if (renderer && running) renderer.resize(); });
    if (window.ResizeObserver) {
      new ResizeObserver(function () { if (renderer && running) renderer.resize(); }).observe(FR.$('stage'));
    }

    FR.UI.onChange(function (name) {
      if (name !== 'game') { running = false; FR.Input.setEnabled(false); FR.Background.start(); }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(window.FR = window.FR || {});
