import assert from "node:assert/strict";
import { test } from "node:test";
import { beatsChance, chanceOfAtLeast, fewNote, MIN_CRASHES } from "../lib/chance";

const near = (a: number, b: number, tolerance = 1e-9) => assert.ok(Math.abs(a - b) <= tolerance * Math.max(1, Math.abs(b)), `${a} is not close to ${b}`);

test("the binomial tail matches exact values", () => {
  near(chanceOfAtLeast(3, 3, 0.5), 0.125);
  near(chanceOfAtLeast(2, 3, 0.5), 0.5);
  near(chanceOfAtLeast(1, 4, 0.25), 1 - 0.75 ** 4);
  near(chanceOfAtLeast(8, 10, 0.5), 56 / 1024);
  assert.equal(chanceOfAtLeast(0, 5, 0.3), 1);
  assert.equal(chanceOfAtLeast(6, 5, 0.3), 0);
  assert.equal(chanceOfAtLeast(1, 5, 0), 0);
  assert.equal(chanceOfAtLeast(5, 5, 1), 1);
});

test("the tail adds up over every size, below and above the mean", () => {
  for (const [n, p] of [[12, 0.1], [40, 0.6], [500, 0.32]]) {
    let sum = 0;
    for (let k = 0; k <= n; k++) sum += chanceOfAtLeast(k, n, p) - chanceOfAtLeast(k + 1, n, p);
    near(sum, 1, 1e-9);
    for (let k = 1; k <= n; k++) assert.ok(chanceOfAtLeast(k, n, p) <= chanceOfAtLeast(k - 1, n, p) + 1e-12);
  }
});

test("state-sized groups stay finite", () => {
  const p = chanceOfAtLeast(6600, 20000, 0.32);
  assert.ok(p > 0.0005 && p < 0.003, String(p));
  assert.ok(chanceOfAtLeast(12000, 20000, 0.32) < 1e-12);
});

test("a tiny group is never a pattern, however lopsided", () => {
  for (let n = 1; n < MIN_CRASHES; n++) assert.equal(beatsChance({ count: n, of: n, baseline: 0.01, tested: 1 }), false);
});

test("a real but trivial difference in a big city is not a pattern", () => {
  assert.equal(beatsChance({ count: 11000, of: 100000, baseline: 0.1, tested: 16 }), false);
  assert.equal(beatsChance({ count: 30000, of: 100000, baseline: 0.2, tested: 16 }), true);
});

test("the note reads naturally for one crash and for several", () => {
  assert.equal(fewNote(1), "One crash can't show a pattern.");
  assert.equal(fewNote(3), "3 crashes are too few to tell a pattern from chance.");
});
