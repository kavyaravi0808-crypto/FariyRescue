/* Saves progress and settings to localStorage. Everything is wrapped in try/catch because storage can be missing,
 * full or blocked (private mode); the game then simply runs without saving. */
(function (FR) {
  'use strict';

  var KEY = 'fairyRescue.save';
  var VERSION = 1;

  function store() {
    try {
      var s = window.localStorage;
      if (!s) return null;
      s.setItem('__fr_probe', '1'); s.removeItem('__fr_probe');
      return s;
    } catch (e) { return null; }
  }

  FR.Storage = {
    KEY: KEY,
    VERSION: VERSION,
    available: function () { return !!store(); },

    /** Read the save; returns null if there is none or it is unreadable. */
    read: function () {
      var s = store();
      if (!s) return null;
      try {
        var d = JSON.parse(s.getItem(KEY));
        if (!d || typeof d !== 'object' || d.version !== VERSION) return null;
        return d;
      } catch (e) { return null; }
    },

    /** Collect progress, settings and mute state and write them. Returns false if it could not be saved. */
    write: function () {
      var s = store();
      if (!s) return false;
      try {
        s.setItem(KEY, JSON.stringify({
          version: VERSION,
          progress: FR.Progress.snapshot(),
          settings: FR.Settings.snapshot(),
          muted: !!FR.muted
        }));
        return true;
      } catch (e) { return false; }
    },

    /** Apply a saved game to the progress and settings modules. Returns true when something was loaded. */
    load: function () {
      var d = this.read();
      if (!d) return false;
      FR.Progress.restore(d.progress);
      FR.Settings.restore(d.settings);
      FR.muted = !!d.muted;
      return true;
    },

    /** Forget everything (progress and settings go back to their defaults). */
    clear: function () {
      var s = store();
      if (s) { try { s.removeItem(KEY); } catch (e) { /* ignore */ } }
    },

    /** Persist automatically whenever progress or settings change. */
    autosave: function () {
      var self = this;
      FR.Progress.onSave = function () { self.write(); };
      FR.Settings.onChange(function () { self.write(); });
    }
  };
})(window.FR = window.FR || {});
