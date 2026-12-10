#!/usr/bin/env node
/* Runs every tests/*.test.js file in its own process. Usage: node tests/run-tests.js */
var fs = require('fs');
var path = require('path');
var cp = require('child_process');

var files = fs.readdirSync(__dirname).filter(function (f) { return /\.test\.js$/.test(f); }).sort();
var failed = 0;
files.forEach(function (f) {
  console.log('\n# ' + f);
  var r = cp.spawnSync(process.execPath, [path.join(__dirname, f)], { stdio: 'inherit' });
  if (r.status !== 0) failed++;
});
console.log('\n' + (files.length - failed) + '/' + files.length + ' test files passed');
process.exit(failed ? 1 : 0);
