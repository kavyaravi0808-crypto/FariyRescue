var h = require('./harness');
var FR = h.load(['config.js', 'maze.js', 'collision.js', 'player.js', 'fairy.js', 'game.js', 'switches.js']);

h.test('circle overlap detects touching and separated sprites', function () {
  h.assert(FR.Collision.circles(0, 0, 0.3, 0.5, 0, 0.3), 'overlapping');
  h.assert(!FR.Collision.circles(0, 0, 0.3, 1, 0, 0.3), 'one tile apart does not touch');
  h.assert(FR.Collision.circles(0, 0, 0.5, 0.6, 0.6, 0.5), 'diagonal overlap');
});

h.test('cellOf maps visual position to the nearest tile', function () {
  var c = FR.Collision.cellOf(2.4, 3.6);
  h.eq(c.x, 2); h.eq(c.y, 4);
});

function makeGame(grid) {
  var g = new FR.Game();
  g.loadMaze({ theme: 'glade', grid: grid });
  return g;
}

h.test('walls block movement and bump feedback fires', function () {
  var g = makeGame(['#####', '#PF.#', '#####']);
  var bumped = 0;
  g.on('blocked', function () { bumped++; });
  g.queueMove({ dx: 0, dy: -1 });
  g.update(0.05, null);
  h.eq(g.player.gy, 1, 'player did not enter the wall');
  h.eq(bumped, 1);
  h.assert(g.player.bump > 0);
});

h.test('player glides one tile per step and arrival fires', function () {
  var g = makeGame(['#####', '#P..#', '#####']);
  var arrived = 0;
  g.on('arrive', function () { arrived++; });
  g.queueMove({ dx: 1, dy: 0 });
  g.update(0.05, null);
  h.eq(g.player.gx, 2, 'logical cell updates at the start of the step');
  h.assert(g.player.px > 1 && g.player.px < 2, 'visual position is mid-glide');
  g.update(0.2, null);
  h.eq(g.player.px, 2); h.eq(arrived, 1);
});

h.test('touching a caged fairy rescues her (sprite collision, not tile equality)', function () {
  var g = makeGame(['######', '#P.F.#', '######']);
  var rescued = 0;
  g.on('rescue', function () { rescued++; });
  var held = { dx: 1, dy: 0 };
  var steps = 0;
  while (steps++ < 200 && rescued === 0) g.update(0.016, held);
  h.eq(rescued, 1, 'rescue event');
  h.assert(g.fairies[0].rescued);
  h.assert(g.player.px < 3, 'rescued while still gliding towards the cage tile (px=' + g.player.px + ')');
  h.eq(g.followers.length, 1);
});

h.test('followers trail the player along its path', function () {
  var g = makeGame(['#######', '#P.F...#', '#######'].map(function (r) { return r.length === 8 ? r.slice(0, 7) : r; }));
  var held = { dx: 1, dy: 0 };
  for (var i = 0; i < 160; i++) g.update(0.016, i < 120 ? held : null);
  var f = g.fairies[0];
  h.assert(f.rescued, 'rescued');
  h.assert(f.px < g.player.px, 'follower is behind the player');
  h.assert(g.player.px - f.px < 4, 'follower stays close');
});

process.exitCode = h.run();
