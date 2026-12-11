/* Fairy Rescue - application entry point.
 * Boots the UI and runs the main loop. All modules live on the shared FR namespace. */
(function (FR) {
  'use strict';

  FR.VERSION = '1.0.0';

  var renderer = null;
  var game = null;
  var running = false;
  var lastTime = 0;

  var levelIndex = 0;
  var hintsOn = true;

  /** Start (or restart) level `index` (0-based). */
  function startLevel(index) {
    levelIndex = Math.max(0, Math.min(FR.Levels.length - 1, index));
    var level = FR.Levels[levelIndex];
    FR.UI.show('game');
    if (!renderer) renderer = new FR.Renderer(FR.$('gameCanvas'));
    if (!game) {
      game = new FR.Game();
      FR.Effects.attach(game, renderer);
      game.on('hint', function (h) { if (hintsOn) FR.UI.hint(h.text); });
      game.on('pause', function () { FR.HUD.setPaused(true); });
      game.on('resume', function () { FR.HUD.setPaused(false); });
      game.on('lose', function (info) {
        FR.UI.hint(info.reason === 'energy' ? 'Out of magic energy! Restarting the level...' : info.reason === 'moves' ? 'Out of moves! Restarting the level...' : 'The rescue failed. Restarting...');
        setTimeout(function () { if (game.state === 'lost') startLevel(levelIndex); }, 2400);
      });
      game.on('win', function (info) {
        var r = FR.Progress.complete(levelIndex, info);
        FR.UI.hint('RESCUE SUCCESSFUL!' + (r.newAchievements.length ? ' Achievement: ' + r.newAchievements[0].name : ''));
        setTimeout(function () { if (game.state === 'won') openLevels(); }, 2600);
      });
    }
    FR.UI.hint(null);
    game.loadMaze(level);
    renderer.setWorld(game);
    FR.HUD.attach(game);
    FR.HUD.levelStart(level);
    FR.HUD.setPaused(false);
    FR.Input.clear();
    FR.Input.setEnabled(true);
    FR.Background.stop();
    if (!running) { running = true; lastTime = performance.now(); requestAnimationFrame(tick); }
  }

  FR.startLevel = startLevel;

  function openLevels() {
    FR.Screens.renderLevels(startLevel);
    FR.UI.show('levels');
  }

  function tick(now) {
    if (!running) return;
    var dt = Math.min(0.05, (now - lastTime) / 1000 || 0);
    lastTime = now;
    game.update(dt, FR.Input.held());
    FR.HUD.refresh();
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
      restart: function () { if (game && FR.UI.current() === 'game') startLevel(levelIndex); },
      mute: function () { FR.HUD.setMuted(!FR.HUD.isMuted()); }
    });

    FR.UI.bind('btnPlay', function () { startLevel(FR.Progress.current()); });
    FR.UI.bind('btnLevels', openLevels);
    FR.Screens.renderLegend();
    FR.UI.bind('btnRestart', function () { startLevel(levelIndex); });
    FR.UI.bind('btnPause', function () { if (game) game.togglePause(); });
    FR.UI.bind('btnSound', function () { FR.HUD.setMuted(!FR.HUD.isMuted()); });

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
