/* Level progression: which realms are unlocked, best results, and achievements.
 * State lives in memory; FR.Progress.onSave lets the storage layer persist it. */
(function (FR) {
  'use strict';

  var ACHIEVEMENTS = [
    { id: 'first', name: 'First Rescue', test: function (p) { return count(p) >= 1; } },
    { id: 'half', name: 'Realm Walker', test: function (p) { return count(p) >= 4; } },
    { id: 'crystals', name: 'Crystal Collector', test: function (p) { return any(p, function (r) { return r.perfect; }); } },
    { id: 'stars', name: 'Three-Star Sage', test: function (p) { return any(p, function (r) { return r.stars === 3; }); } },
    { id: 'master', name: 'MASTER FAIRY RESCUER', test: function (p) { return !!p.done[FR.Levels.length - 1]; } }
  ];

  function count(p) { return Object.keys(p.done).length; }
  function any(p, fn) { return Object.keys(p.done).some(function (k) { return fn(p.done[k]); }); }

  var state = blank();
  function blank() { return { done: {}, earned: {} }; }

  FR.Progress = {
    ACHIEVEMENTS: ACHIEVEMENTS,
    onSave: null,

    /** Level index -> best result {stars, score, moves, perfect}, or null. */
    result: function (i) { return state.done[i] || null; },
    isDone: function (i) { return !!state.done[i]; },
    /** Level 1 is always open; every other level opens when its predecessor is completed. */
    isUnlocked: function (i) { return i === 0 || !!state.done[i - 1]; },
    /** Index of the next level after `i`, or -1 after the last. */
    next: function (i) { return i + 1 < FR.Levels.length ? i + 1 : -1; },
    /** First level not yet completed (the one "Play" should resume). */
    current: function () {
      for (var i = 0; i < FR.Levels.length; i++) if (!state.done[i]) return i;
      return FR.Levels.length - 1;
    },

    /** Record a win; returns {first, improved, newAchievements}. */
    complete: function (i, stats) {
      var prev = state.done[i];
      var rec = { stars: stats.stars, score: stats.score, moves: stats.moves, perfect: !!stats.perfect };
      var improved = !prev || rec.score > prev.score;
      if (prev) {
        rec = {
          stars: Math.max(prev.stars, rec.stars), score: Math.max(prev.score, rec.score),
          moves: Math.min(prev.moves, rec.moves), perfect: prev.perfect || rec.perfect
        };
      }
      state.done[i] = rec;
      var fresh = [];
      ACHIEVEMENTS.forEach(function (a) {
        if (!state.earned[a.id] && a.test(state)) { state.earned[a.id] = true; fresh.push(a); }
      });
      this.save();
      return { first: !prev, improved: improved, newAchievements: fresh };
    },
    hasAchievement: function (id) { return !!state.earned[id]; },
    totalStars: function () {
      return Object.keys(state.done).reduce(function (s, k) { return s + state.done[k].stars; }, 0);
    },

    snapshot: function () { return JSON.parse(JSON.stringify(state)); },
    restore: function (data) {
      state = blank();
      if (data && typeof data === 'object') {
        Object.keys(data.done || {}).forEach(function (k) {
          var i = +k, r = data.done[k];
          if (i >= 0 && i < FR.Levels.length && r && typeof r.score === 'number') state.done[i] = r;
        });
        Object.keys(data.earned || {}).forEach(function (k) { if (data.earned[k]) state.earned[k] = true; });
      }
    },
    reset: function () { state = blank(); this.save(); },
    save: function () { if (typeof this.onSave === 'function') this.onSave(this.snapshot()); }
  };
})(window.FR = window.FR || {});
