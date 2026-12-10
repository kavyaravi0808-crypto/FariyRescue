#!/usr/bin/env node
/* Print a seeded generated maze with a coordinate ruler.
 * Usage: node tools/preview-maze.js <cols> <rows> <seed> [braid 0..1]
 * Used while designing the realm layouts in js/levels.js. */
global.window = global;
require('../js/maze.js');

var cols = parseInt(process.argv[2] || '15', 10);
var rows = parseInt(process.argv[3] || '11', 10);
var seed = parseInt(process.argv[4] || '1', 10);
var braid = parseFloat(process.argv[5] || '0.1');

console.log('maze ' + cols + 'x' + rows + ' seed=' + seed + ' braid=' + braid);
console.log(FR.Maze.format(FR.Maze.generate(cols, rows, seed, braid)));
