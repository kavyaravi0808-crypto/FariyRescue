/* Level-selection screen, achievements strip and the "How to Play" mechanics legend. */
(function (FR) {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';

  function icon(id) {
    var s = document.createElementNS(NS, 'svg');
    s.setAttribute('aria-hidden', 'true');
    var u = document.createElementNS(NS, 'use');
    u.setAttributeNS('http://www.w3.org/1999/xlink', 'href', '#' + id);
    u.setAttribute('href', '#' + id);
    s.appendChild(u);
    return s;
  }

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  /** Rebuild the level grid and achievement badges from the current progress. */
  function renderLevels(onPick) {
    var grid = FR.$('levelGrid');
    if (!grid) return;
    grid.innerHTML = '';
    FR.Levels.forEach(function (lv, i) {
      var open = FR.Progress.isUnlocked(i), res = FR.Progress.result(i);
      var b = el('button', 'level-card' + (res ? ' is-done' : '') + (open ? '' : ' is-locked'));
      b.type = 'button';
      b.setAttribute('data-level', i + 1);
      b.setAttribute('aria-disabled', open ? 'false' : 'true');
      b.setAttribute('aria-label', 'Level ' + (i + 1) + ', ' + lv.name + ', ' + FR.DIFFICULTY[lv.difficulty] +
        (open ? (res ? ', completed with ' + res.stars + ' stars' : ', unlocked') : ', locked'));
      b.appendChild(el('span', 'level-card__num', String(i + 1)));
      b.appendChild(el('span', 'level-card__name', lv.name));
      b.appendChild(el('span', 'level-card__diff', FR.DIFFICULTY[lv.difficulty]));
      var stars = el('span', 'level-card__stars');
      for (var s = 0; s < 3; s++) {
        var st = icon('i-star');
        if (res && s < res.stars) st.setAttribute('class', 'on');
        stars.appendChild(st);
      }
      b.appendChild(stars);
      b.appendChild(el('span', 'level-card__status', !open ? 'Locked' : res ? 'Completed - replay' : 'Ready'));
      if (!open) { var lk = icon('i-lock'); lk.setAttribute('class', 'level-card__lock'); b.appendChild(lk); }
      b.addEventListener('click', function () { if (FR.Progress.isUnlocked(i)) onPick(i); else FR.UI.hint('Complete level ' + i + ' to unlock this realm.'); });
      grid.appendChild(b);
    });

    var ach = FR.$('achievements');
    if (ach) {
      ach.innerHTML = '';
      FR.Progress.ACHIEVEMENTS.forEach(function (a) {
        var got = FR.Progress.hasAchievement(a.id);
        var badge = el('span', 'badge' + (got ? ' is-earned' : ''), (got ? '' : '? ') + a.name);
        badge.title = got ? 'Achievement earned' : 'Locked achievement';
        ach.appendChild(badge);
      });
    }
  }

  /** Little canvas pictures for the How to Play legend. */
  var LEGEND = [
    ['Fairy cage', 'Touch a cage to free a fairy; she then follows you.', function (c, w) {
      c.strokeStyle = '#ffd45e'; c.lineWidth = 2;
      for (var x = 9; x < w - 6; x += 5) { c.beginPath(); c.moveTo(x, 8); c.lineTo(x, w - 8); c.stroke(); }
      c.beginPath(); c.arc(w / 2, w / 2, 5, 0, 7); c.fillStyle = '#ff9fd8'; c.fill();
    }],
    ['Exit portal', 'Opens once every fairy is free. Step in to win.', function (c, w) {
      c.strokeStyle = '#7df3ff'; c.lineWidth = 3; c.beginPath(); c.arc(w / 2, w / 2, 10, 0, 7); c.stroke();
      c.strokeStyle = '#c9b6ff'; c.lineWidth = 2; c.beginPath(); c.arc(w / 2, w / 2, 5, 0, 7); c.stroke();
    }],
    ['Crystal', 'Collect for points. Some are also needed to open barriers; in the Shadow Kingdom they refill energy.', function (c, w) {
      c.fillStyle = '#7df3ff'; c.beginPath(); c.moveTo(w / 2, 6); c.lineTo(w - 10, w / 2); c.lineTo(w / 2, w - 6); c.lineTo(10, w / 2); c.closePath(); c.fill();
    }],
    ['Magic barrier', 'Glowing wall that dissolves when you hold enough crystals.', function (c, w) {
      c.fillStyle = 'rgba(255,111,200,.55)'; c.fillRect(8, 8, w - 16, w - 16);
      c.strokeStyle = '#ff9fd8'; c.lineWidth = 2; c.strokeRect(8, 8, w - 16, w - 16);
    }],
    ['Switch and door', 'Step on a switch to open the door of the same colour.', function (c, w) {
      c.fillStyle = '#ffd45e'; c.beginPath(); c.arc(11, w / 2, 6, 0, 7); c.fill();
      c.fillStyle = 'rgba(255,212,94,.45)'; c.fillRect(w - 18, 7, 10, w - 14);
    }],
    ['Key and lock', 'Each golden key opens exactly one gate.', function (c, w) {
      c.strokeStyle = '#ffd45e'; c.lineWidth = 3; c.beginPath(); c.arc(11, w / 2, 5, 0, 7); c.moveTo(16, w / 2); c.lineTo(w - 6, w / 2); c.moveTo(w - 11, w / 2); c.lineTo(w - 11, w / 2 + 6); c.stroke();
    }],
    ['Portals', 'Matching coloured rings teleport you; your fairies follow.', function (c, w) {
      ['#7df3ff', '#ff9fd8'].forEach(function (col, i) {
        c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.arc(i ? w - 11 : 11, w / 2, 7, 0, 7); c.stroke();
      });
    }],
    ['Timed barrier', 'Blinks open and shut with your steps; time your move.', function (c, w) {
      c.setLineDash([4, 3]); c.strokeStyle = '#c9b6ff'; c.lineWidth = 2; c.strokeRect(8, 8, w - 16, w - 16);
      c.fillStyle = '#c9b6ff'; c.fillRect(w / 2 - 2, 12, 4, w / 2 - 6);
    }],
    ['Vanishing platform', 'Safe for one visit, then it fades away.', function (c, w) {
      c.fillStyle = 'rgba(125,243,255,.5)'; c.fillRect(8, 8, w - 16, w - 16);
      c.strokeStyle = '#7df3ff'; c.setLineDash([2, 3]); c.strokeRect(8, 8, w - 16, w - 16);
    }],
    ['Thorn and shade', 'Patrolling hazards. Wait for them to pass; they never harm, they block.', function (c, w) {
      c.fillStyle = '#5b3aa8'; c.beginPath(); c.arc(w / 2, w / 2, 11, Math.PI, 0); c.lineTo(w - 7, w - 7); c.lineTo(7, w - 7); c.closePath(); c.fill();
      c.fillStyle = '#fff'; c.fillRect(13, 15, 4, 5); c.fillRect(w - 17, 15, 4, 5);
    }],
    ['Shadow patch', 'Walking through drains extra magic energy.', function (c, w) {
      c.fillStyle = 'rgba(40,10,80,.9)'; c.fillRect(7, 7, w - 14, w - 14);
      c.fillStyle = '#c9b6ff'; c.font = 'bold 12px sans-serif'; c.fillText('-3', 11, w / 2 + 4);
    }],
    ['Hidden passage', 'Some walls are not what they seem; look for faint cracks.', function (c, w) {
      c.strokeStyle = 'rgba(201,182,255,.7)'; c.lineWidth = 2; c.beginPath(); c.moveTo(8, 10); c.lineTo(16, 18); c.lineTo(12, 24); c.lineTo(24, w - 8); c.stroke();
    }]
  ];

  function renderLegend() {
    var ul = FR.$('howLegend');
    if (!ul || ul.children.length) return;
    LEGEND.forEach(function (row) {
      var li = document.createElement('li');
      var cv = document.createElement('canvas');
      cv.width = cv.height = 36;
      var c = cv.getContext('2d');
      if (c) row[2](c, 36);
      var t = document.createElement('span');
      var b = document.createElement('strong');
      b.textContent = row[0];
      t.appendChild(b);
      t.appendChild(document.createTextNode(' - ' + row[1]));
      li.appendChild(cv); li.appendChild(t);
      ul.appendChild(li);
    });
  }

  FR.Screens = { renderLevels: renderLevels, renderLegend: renderLegend, LEGEND: LEGEND };
})(window.FR = window.FR || {});
