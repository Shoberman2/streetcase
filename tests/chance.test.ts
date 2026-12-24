import assert from "node:assert/strict";
import { test } from "node:test";
import { beatsChance, chanceOfAtLeast, expectedShare, fewNote, MIN_CRASHES } from "../lib/chance";

const near = (a: number, b: number, tolerance = 1e-9) => assert.ok(Math.abs(a - b) <= tolerance * Math.max(1, Math.abs(b)), `${a} is not close to ${b}`);

const tail = (count: number, of: number, p: number) => chanceOfAtLeast(count, [{ of, p }]);

test("the binomial tail matches exact values", () => {
  near(tail(3, 3, 0.5), 0.125);
  near(tail(2, 3, 0.5), 0.5);
  near(tail(1, 4, 0.25), 1 - 0.75 ** 4);
  near(tail(8, 10, 0.5), 56 / 1024);
  assert.equal(tail(0, 5, 0.3), 1);
  assert.equal(tail(6, 5, 0.3), 0);
  assert.equal(tail(1, 5, 0), 0);
  assert.equal(tail(5, 5, 1), 1);
});

test("two groups with different baselines are combined exactly", () => {
  // One coin at 1/2 and one at 1/4: both 1/8, at least one 5/8.
  const mixed = [{ of: 1, p: 0.5 }, { of: 1, p: 0.25 }];
  near(chanceOfAtLeast(2, mixed), 0.125);
  near(chanceOfAtLeast(1, mixed), 0.625);
  // The same baseline in both groups is just one bigger group, and an empty group changes nothing.
  for (const k of [1, 5, 9, 14]) {
    near(chanceOfAtLeast(k, [{ of: 12, p: 0.3 }, { of: 8, p: 0.3 }]), tail(k, 20, 0.3));
    near(chanceOfAtLeast(k, [{ of: 0, p: 0.9 }, { of: 20, p: 0.3 }]), tail(k, 20, 0.3));
  }
  near(expectedShare([{ of: 30, p: 0.1 }, { of: 10, p: 0.5 }]), 0.2);
});

test("the tail falls steadily from 1 to 0, below and above the mean", () => {
  for (const [n, p] of [[12, 0.1], [40, 0.6], [500, 0.32]]) {
    for (let k = 1; k <= n; k++) assert.ok(tail(k, n, p) <= tail(k - 1, n, p) + 1e-12);
    near(tail(1, n, p), 1 - (1 - p) ** n);
  }
});

test("state-sized groups are right far below, near and far above the mean", () => {
  near(tail(1, 20000, 0.32), 1);
  const p = tail(6600, 20000, 0.32);
  assert.ok(p > 0.0005 && p < 0.003, String(p));
  assert.ok(tail(12000, 20000, 0.32) < 1e-12);
  near(chanceOfAtLeast(6600, [{ of: 9000, p: 0.32 }, { of: 11000, p: 0.32 }]), p, 1e-6);
});

test("rounding doesn't build up over millions of crashes", () => {
  assert.ok(Math.abs(chanceOfAtLeast(500000, [{ of: 2073194, p: 0.3 }]) - 1) < 1e-9);
});

test("a tiny group is never a pattern, however lopsided", () => {
  for (let n = 1; n < MIN_CRASHES; n++) assert.equal(beatsChance({ count: n, groups: [{ of: n, p: 0.01 }], tested: 1 }), false);
});

test("a real but trivial difference in a big city is not a pattern", () => {
  assert.equal(beatsChance({ count: 11000, groups: [{ of: 100000, p: 0.1 }], tested: 16 }), false);
  assert.equal(beatsChance({ count: 30000, groups: [{ of: 100000, p: 0.2 }], tested: 16 }), true);
});

test("the note reads naturally for one crash and for several", () => {
  assert.equal(fewNote(1), "One crash can't show a pattern.");
  assert.equal(fewNote(3), "3 crashes are too few to tell a pattern from chance.");
});
