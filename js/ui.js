/* Screen navigation and small DOM helpers shared by the menu, level select, settings and game screens. */
(function (FR) {
  'use strict';

  var current = 'menu';
  var listeners = [];

  function $(id) { return document.getElementById(id); }

  FR.$ = $;

  FR.UI = {
    /** Show one screen (menu | levels | how | settings | game) and hide the rest. */
    show: function (name) {
      var screens = document.querySelectorAll('.screen');
      for (var i = 0; i < screens.length; i++) {
        screens[i].classList.toggle('is-active', screens[i].id === 'screen-' + name);
      }
      var prev = current;
      current = name;
      document.body.setAttribute('data-screen', name);
      listeners.forEach(function (fn) { fn(name, prev); });
    },
    current: function () { return current; },
    onChange: function (fn) { listeners.push(fn); },

    /** Bind a click handler to an element by id, ignoring missing elements. */
    bind: function (id, fn) {
      var el = $(id);
      if (el) el.addEventListener('click', fn);
    },

    wireNavigation: function () {
      var self = this;
      self.bind('btnHow', function () { self.show('how'); });
      self.bind('btnSettings', function () { self.show('settings'); });
      self.bind('btnHowBack', function () { self.show('menu'); });
      self.bind('btnSettingsBack', function () { self.show('menu'); });
      self.bind('btnLevelsBack', function () { self.show('menu'); });
    }
  };
})(window.FR = window.FR || {});
