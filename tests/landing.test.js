const test = require('node:test');
const assert = require('node:assert');
const E = require('../js/engine.js');
const sample = require('../js/data.js');
const Landing = require('../js/landing.js');

test('gamePlans: 12 choices, judged against the overdraft limit', () => {
  const before = JSON.stringify(sample);
  const g = Landing.gamePlans(sample, E);
  assert.strictEqual(Object.keys(g.plans).length, 12);
  const win = g.plans['6-7-long'];
  assert.ok(Math.abs(win.extra - 643000) < 1000 && win.wins);
  assert.strictEqual(g.plans['4-8-usual'].wins, false);
  assert.strictEqual(g.best, '6-8-long');
  assert.strictEqual(JSON.stringify(sample), before, 'input must not change');
});

test('gamePlans: no winner when the limit is zero', () => {
  const input = JSON.parse(JSON.stringify(sample));
  input.global.odLimit = 0;
  assert.strictEqual(Landing.gamePlans(input, E).best, null);
});
