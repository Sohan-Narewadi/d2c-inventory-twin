const test = require('node:test');
const assert = require('node:assert');
const E = require('../js/engine.js');
const sample = require('../js/data.js');
const Screens = require('../js/screens.js');

const zero = { demandPct: 0, pricePct: 0, costPct: 0, fx: sample.global.fxRate, shift: 0, longTerms: false };

test('applyLevers: no change leaves the numbers alone', () => {
  const out = Screens.applyLevers(sample, zero);
  assert.strictEqual(E.compare(out).base.totals.netProfit, E.compare(sample).base.totals.netProfit);
});

test('applyLevers: moves results the expected way and never edits the original', () => {
  const before = JSON.stringify(sample);
  const net = (l) => E.compare(Screens.applyLevers(sample, { ...zero, ...l })).base;
  const base = net({});
  assert.ok(net({ pricePct: 10 }).totals.netProfit > base.totals.netProfit);
  assert.ok(net({ costPct: 10 }).totals.netProfit < base.totals.netProfit);
  // rupees owed, not debtor days: the fixed opening balance pushes textbook days the wrong way
  assert.ok(net({ shift: 10 }).ccc.closeDebtors < base.ccc.closeDebtors);
  assert.strictEqual(JSON.stringify(sample), before);
});

test('applyLevers: extreme slider values still pass validation', () => {
  for (const l of [{ demandPct: -50, pricePct: -20, costPct: 30, fx: 100, shift: 100, longTerms: true }, { demandPct: 50, pricePct: 20, costPct: -20, fx: 70, shift: 0 }]) {
    const out = Screens.applyLevers(sample, { ...zero, ...l });
    assert.deepStrictEqual(E.validate(out).errors, []);
  }
});

test('waterfall: each bar starts where the last one ended, and the total closes it', () => {
  const w = Screens.waterfall(100, [['a', 60], ['b', 50]]);
  assert.deepStrictEqual(w.map((s) => [s.from, s.to]), [[0, 100], [100, 40], [40, -10], [0, -10]]);
});

test('waterfall: a null step is a subtotal standing on zero', () => {
  const w = Screens.waterfall(100, [['a', 60], ['so far', null], ['b', 10]]);
  assert.deepStrictEqual(w.map((s) => [s.from, s.to, Boolean(s.subtotal)]), [[0, 100, false], [100, 40, false], [0, 40, true], [40, 30, false], [0, 30, false]]);
});
