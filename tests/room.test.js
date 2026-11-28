const test = require('node:test');
const assert = require('node:assert');
const E = require('../js/engine.js');
const sample = require('../js/data.js');
const Room = require('../js/room.js');

const cmp = E.compare(sample);
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.5, `${a} vs ${b}`);
const LIMIT = sample.global.odLimit;

test('monthView: base October', () => {
  const v = Room.monthView(cmp.base, 6, LIMIT);
  assert.strictEqual(v.units, 7750);
  near(v.stockValue, 5035899.9);
  near(v.debtors, 5173724.1);
  near(v.creditors, 3519200);
  near(v.profitToDate, 861706.73);
  near(v.profitMonth, 1341925.87);
  near(v.profitYear, 4915817.75);
  near(v.cash, 1000000);
  near(v.od, 1559390.73);
  assert.strictEqual(v.status, 'borrowing');
  assert.deepStrictEqual(v.products.map((p) => p.kind), ['shoe', 'shoe', 'tee', 'hoodie', 'jogger']);
  assert.ok(v.products.every((p) => p.units <= p.max));
});

test('monthView: cash status', () => {
  assert.strictEqual(Room.monthView(cmp.base, 0, LIMIT).status, 'safe');
  assert.strictEqual(Room.monthView(cmp.bulk, 5, LIMIT).status, 'over');
  assert.strictEqual(Room.monthView(cmp.base, 6, 0).status, 'over');
});

test('kindOf: unknown product is a box', () => {
  assert.strictEqual(Room.kindOf('Water bottle'), 'box');
  assert.strictEqual(Room.kindOf('Steel flask'), 'box');
});

test('ringArcs: fractions of the operating cycle', () => {
  assert.deepStrictEqual(Room.ringArcs({ dio: 20, dso: 30, dpo: 40 }),
    { stock: [0, 0.4], collect: [0.4, 1], supplier: [0, 0.8], gap: [0.8, 1] });
  assert.strictEqual(Room.ringArcs({ dio: 10, dso: 10, dpo: 40 }).gap, null);
  assert.strictEqual(Room.ringArcs({ dio: null, dso: 30, dpo: 40 }), null);
});
