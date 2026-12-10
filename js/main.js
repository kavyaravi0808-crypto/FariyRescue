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
      game.on('energy', refreshEnergy);
      game.on('step', refreshEnergy);
      game.on('ready', refreshEnergy);
      game.on('lose', function (info) {
        FR.UI.hint(info.reason === 'energy' ? 'Out of magic energy! Restarting the level...' : info.reason === 'moves' ? 'Out of moves! Restarting the level...' : 'The rescue failed. Restarting...');
        setTimeout(function () { if (game.state === 'lost') startLevel(levelIndex); }, 2400);
      });
      game.on('win', function () {
        FR.UI.hint('RESCUE SUCCESSFUL!');
        setTimeout(function () { if (game.state === 'won') FR.UI.show('menu'); }, 2600);
      });
    }
    FR.UI.hint(null);
    game.loadMaze(level);
    renderer.setWorld(game);
    FR.$('hudLevel').textContent = String(level.id);
    FR.$('hudLevelName').textContent = level.name;
    FR.Input.clear();
    FR.Input.setEnabled(true);
    FR.Background.stop();
    if (!running) { running = true; lastTime = performance.now(); requestAnimationFrame(tick); }
  }

  /** Minimal energy readout (replaced by the full HUD module later). */
  function refreshEnergy() {
    var el = FR.$('hudEnergy'), bar = FR.$('hudEnergyBar');
    if (game.energy == null && game.moveLimit != null) {
      el.textContent = String(game.movesLeft());
      bar.style.width = Math.max(0, game.movesLeft() / game.moveLimit * 100) + '%';
      return;
    }
    if (game.energy == null) { el.textContent = '\u221E'; bar.style.width = '100%'; return; }
    el.textContent = String(game.energy);
    bar.style.width = Math.max(0, game.energy / game.energyMax * 100) + '%';
  }

  FR.startLevel = startLevel;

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
      restart: function () { if (game && FR.UI.current() === 'game') startLevel(levelIndex); },
      mute: function () { /* sound arrives with the audio system */ }
    });

    FR.UI.bind('btnPlay', function () { startLevel(0); });
    FR.UI.bind('btnRestart', function () { startLevel(levelIndex); });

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
