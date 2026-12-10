/* Fairy Rescue - application entry point.
 * Boots the UI and runs the main loop. All modules live on the shared FR namespace. */
(function (FR) {
  'use strict';

  FR.VERSION = '1.0.0';

  var renderer = null;
  var game = null;
  var running = false;
  var effectsAttached = false;
  var lastTime = 0;

  /** Temporary showcase level built with the maze generator until the real levels arrive (step 11). */
  function demoLevel(themeName) {
    var grid = FR.Maze.generate(15, 11, 5, 0.14).map(function (r) { return r.split(''); });
    grid[1][1] = 'P';
    grid[9][13] = 'E';
    [[7, 1], [13, 3], [3, 9], [7, 5]].forEach(function (p) { grid[p[1]][p[0]] = 'F'; });
    return { theme: themeName, grid: grid.map(function (r) { return r.join(''); }) };
  }

  function startGameScreen(themeName) {
    FR.UI.show('game');
    if (!renderer) renderer = new FR.Renderer(FR.$('gameCanvas'));
    if (!game) { game = new FR.Game(); }
    game.loadMaze(demoLevel(themeName || 'glade'));
    renderer.setWorld(game);
    if (!effectsAttached) { FR.Effects.attach(game, renderer); effectsAttached = true; }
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
      restart: function () { if (game) { game.loadMaze(demoLevel(game.theme)); renderer.setWorld(game); } },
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
