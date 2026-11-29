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

test('monthView: product rows add up to the engine totals', () => {
  for (const m of [0, 6, 11]) {
    const v = Room.monthView(cmp.base, m, LIMIT);
    near(v.products.reduce((s, p) => s + p.sales, 0), cmp.base.monthly.sales[m]);
    near(v.products.reduce((s, p) => s + p.stockValue, 0), v.stockValue);
    near(v.products.reduce((s, p) => s + p.salesToDate, 0), cmp.base.monthly.sales.slice(0, m + 1).reduce((s, x) => s + x, 0));
  }
});

test('packCircles: circles never overlap, including zero sizes', () => {
  const radii = [50, 40, 40, 22, 0];
  const c = Room.packCircles(radii);
  assert.strictEqual(c.length, radii.length);
  c.forEach((p, i) => c.slice(i + 1).forEach((q, j) => {
    if (radii[i] && radii[i + 1 + j]) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) >= radii[i] + radii[i + 1 + j] - 0.01);
  }));
});
