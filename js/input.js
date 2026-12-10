/* Input handling: arrow keys / WASD, on-screen d-pad and swipe gestures.
 * Held directions are polled every frame; taps and swipes are delivered as discrete queued moves. */
(function (FR) {
  'use strict';

  var DIRS = {
    up: { dx: 0, dy: -1 }, down: { dx: 0, dy: 1 }, left: { dx: -1, dy: 0 }, right: { dx: 1, dy: 0 }
  };

  var KEYS = {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
    w: 'up', W: 'up', s: 'down', S: 'down', a: 'left', A: 'left', d: 'right', D: 'right'
  };

  var ACTIONS = { p: 'pause', P: 'pause', Escape: 'pause', r: 'restart', R: 'restart', m: 'mute', M: 'mute' };

  var held = [];          // stack of currently held direction names (most recent last)
  var handlers = {};
  var enabled = false;

  function press(name) { if (held.indexOf(name) < 0) held.push(name); }
  function release(name) { var i = held.indexOf(name); if (i >= 0) held.splice(i, 1); }

  function emit(evt, arg) { if (handlers[evt]) handlers[evt](arg); }

  function onKeyDown(e) {
    if (!enabled || e.ctrlKey || e.metaKey || e.altKey) return;
    if (KEYS[e.key]) {
      e.preventDefault();
      if (!e.repeat) { press(KEYS[e.key]); emit('move', DIRS[KEYS[e.key]]); }
    } else if (ACTIONS[e.key] && !e.repeat) {
      e.preventDefault();
      emit(ACTIONS[e.key]);
    }
  }

  function onKeyUp(e) { if (KEYS[e.key]) release(KEYS[e.key]); }

  function bindPad() {
    var btns = document.querySelectorAll('.dpad__btn');
    Array.prototype.forEach.call(btns, function (b) {
      var name = b.getAttribute('data-dir');
      b.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        b.classList.add('is-down');
        press(name);
        emit('move', DIRS[name]);
        if (b.setPointerCapture) { try { b.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } }
      });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (evt) {
        b.addEventListener(evt, function () { b.classList.remove('is-down'); release(name); });
      });
    });
  }

  /** Swipe / drag on the canvas: every STEP pixels of drag queues one move in the dominant direction. */
  function bindSwipe(canvas) {
    var STEP = 26, ox = 0, oy = 0, active = false;
    canvas.addEventListener('pointerdown', function (e) {
      active = true; ox = e.clientX; oy = e.clientY;
      if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } }
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!active) return;
      var dx = e.clientX - ox, dy = e.clientY - oy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < STEP) return;
      var dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? DIRS.right : DIRS.left) : (dy > 0 ? DIRS.down : DIRS.up);
      emit('move', dir);
      ox = e.clientX; oy = e.clientY;
    });
    ['pointerup', 'pointercancel'].forEach(function (evt) { canvas.addEventListener(evt, function () { active = false; }); });
  }

  FR.Input = {
    DIRS: DIRS,

    init: function (canvas, cb) {
      handlers = cb || {};
      document.addEventListener('keydown', onKeyDown);
      document.addEventListener('keyup', onKeyUp);
      window.addEventListener('blur', function () { held.length = 0; });
      bindPad();
      if (canvas) bindSwipe(canvas);
    },

    /** Enable or disable gameplay input (disabled while menus are open). */
    setEnabled: function (on) { enabled = on; if (!on) held.length = 0; },

    /** The most recently pressed direction that is still held, or null. */
    held: function () { return held.length ? DIRS[held[held.length - 1]] : null; },

    clear: function () { held.length = 0; }
  };
})(window.FR = window.FR || {});
