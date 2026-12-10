/* Minimal dependency-free test harness (Node 18+). */
global.window = global;

var tests = [];
var load = function (files) { files.forEach(function (f) { require('../js/' + f); }); return global.FR; };

function test(name, fn) { tests.push({ name: name, fn: fn }); }

function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
function eq(a, b, msg) { if (a !== b) throw new Error((msg || 'values differ') + ': expected ' + JSON.stringify(b) + ', got ' + JSON.stringify(a)); }

function run() {
  var failed = 0;
  tests.forEach(function (t) {
    try { t.fn(); console.log('  ok   ' + t.name); }
    catch (e) { failed++; console.log('  FAIL ' + t.name + '\n       ' + e.message); }
  });
  console.log('\n' + (tests.length - failed) + '/' + tests.length + ' passed');
  return failed;
}

module.exports = { test: test, assert: assert, eq: eq, run: run, load: load };
