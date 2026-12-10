#!/usr/bin/env node
/* Solve a level and print the shortest solution. Usage: node tools/solve-level.js [level number | all] */
global.window = global;
['config', 'maze', 'levels'].forEach(function (f) { try { require('../js/' + f + '.js'); } catch (e) { if (f !== 'levels') throw e; } });
var solver = require('../tests/solver.js');
var arg = process.argv[2] || 'all';
var list = (FR.Levels || []);
list.forEach(function (lv, i) {
  if (arg !== 'all' && parseInt(arg, 10) !== i + 1) return;
  var r = solver.solve(lv);
  var arrows = r ? r.moves.map(function (d) { return d.dx > 0 ? 'R' : d.dx < 0 ? 'L' : d.dy > 0 ? 'D' : 'U'; }).join('') : '';
  console.log('Level ' + (i + 1) + ' ' + lv.name + ': ' + (r ? 'solvable in ' + r.length + ' moves\n  ' + arrows : 'NO SOLUTION'));
});
