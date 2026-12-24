import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { summarize } from "../lib/analyze";
import { FALSE_ALARM_RATE, MIN_CRASHES, tooFewToTell } from "../lib/chance";
import { CF, summarizeCrashes, type AnyCrash, type CrashMeta } from "../lib/crashes";
import { F, type National, type StateData } from "../lib/types";

const DATA = path.join(import.meta.dirname, "../public/data");
const read = <T,>(f: string) => JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8")) as T;
const nat = read<National>("national.json");
const states = fs.readdirSync(path.join(DATA, "states")).map((f) => read<StateData>(`states/${f}`));

// Repeatable random numbers (mulberry32), so a failure can be reproduced.
function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Every crash in the country as one state-shaped table, so a random group can mix states like the baseline does. */
function pool(kind: "urban" | "rural" | "mixed") {
  const cols: Record<string, unknown[]> = {};
  for (const d of states) {
    const keep = d.cols.f.map((f, i) => (kind === "mixed" || ((f & F.urban) !== 0) === (kind === "urban") ? i : -1)).filter((i) => i >= 0);
    for (const [k, v] of Object.entries(d.cols)) (cols[k] ??= []).push(...keep.map((i) => (v as unknown[])[i]));
  }
  // Street, city and county names index into per-state strings and play no part in patterns.
  return { ...states[0], cols } as unknown as StateData;
}

for (const kind of ["urban", "rural", "mixed"] as const) {
  test(`random groups of ${kind} crashes rarely show a pattern or a fix`, () => {
    const d = pool(kind);
    const total = d.cols.f.length;
    const next = random(kind.length);
    for (const [size, rounds] of [[3, 2000], [5, 2000], [8, 2000], [20, 2000], [60, 2000], [300, 1000]]) {
      let flagged = 0;
      for (let r = 0; r < rounds; r++) {
        const picks = new Set<number>();
        while (picks.size < size) picks.add(Math.floor(next() * total));
        const s = summarize(d, [...picks], nat);
        if (s.patterns.length) flagged++;
        else assert.equal(s.fixes.length, 0, "a fix was suggested without a pattern");
      }
      // One point of room for luck in the draw itself.
      assert.ok(flagged / rounds <= FALSE_ALARM_RATE + 0.01, `groups of ${size}: ${((100 * flagged) / rounds).toFixed(1)}% showed a pattern`);
    }
  });
}

test("every published deadly spot follows the rule", () => {
  let spots = 0;
  let withPattern = 0;
  for (const d of states) {
    for (const spot of d.spots) {
      const s = summarize(d, spot.idx, nat);
      spots++;
      if (s.patterns.length) withPattern++;
      if (s.crashes < MIN_CRASHES) assert.equal(s.patterns.length, 0, spot.id);
      if (!s.patterns.length) assert.equal(s.fixes.length, 0, spot.id);
      assert.ok(s.patterns.every((p) => !s.facts.some((f) => f.id === p.id)), `${spot.id} lists something as both a pattern and a plain count`);
    }
  }
  assert.equal(spots, nat.spotCount);
  assert.ok(withPattern > 0, "the rule should still find the clearest spots");
});

test("the home page example has patterns and a fix to show", () => {
  const home = fs.readFileSync(path.join(import.meta.dirname, "../components/home/Home.tsx"), "utf8");
  const id = home.match(/EXAMPLE_SPOT = "([A-Z]{2}-\d+)"/)?.[1];
  assert.ok(id);
  const d = states.find((x) => x.state.abbr === id.split("-")[0])!;
  const s = summarize(d, d.spots.find((x) => x.id === id)!.idx, nat);
  assert.ok(s.patterns.length >= 2 && s.fixes.length >= 1 && s.owner);
});

/** A tiny made-up state: one entry per crash. */
function made(crashes: { deaths?: number; ped?: number; flags?: number; rural?: boolean }[]) {
  const cols = Object.fromEntries(Object.keys(states[0].cols).map((k) => [k, crashes.map(() => 0)])) as unknown as Record<string, number[]>;
  crashes.forEach((c, i) => {
    cols.k[i] = c.deaths ?? 1;
    cols.ped[i] = c.ped ?? 0;
    cols.f[i] = (c.flags ?? 0) | (c.rural ? 0 : F.urban);
  });
  return summarize({ ...states[0], strings: [""], cols } as unknown as StateData, crashes.map((_, i) => i), nat);
}

test("the national figures count crashes the same way the patterns do", () => {
  for (const kind of ["all", "urban", "rural"] as const) {
    const n = { pedCrashes: 0, bikeCrashes: 0, motoCrashes: 0 };
    for (const { cols } of states) {
      cols.f.forEach((f, i) => {
        if (kind !== "all" && ((f & F.urban) !== 0) !== (kind === "urban")) return;
        n.pedCrashes += Number(cols.ped[i] > 0);
        n.bikeCrashes += Number(cols.bike[i] > 0);
        n.motoCrashes += Number(cols.moto[i] > 0);
      });
    }
    const { pedCrashes, bikeCrashes, motoCrashes } = nat[kind];
    assert.deepEqual({ pedCrashes, bikeCrashes, motoCrashes }, n);
  }
});

test("one crash that kills several people walking counts as one event, not several", () => {
  const s = made([{ deaths: 6, ped: 6 }, {}, {}, {}, {}]);
  assert.equal(s.ped, 6);
  assert.ok(!s.patterns.some((p) => p.id === "pedestrian"));
});

test("a place split between city and country is compared with that same mix", () => {
  // 84 urban and 91 rural crashes, 27 of them killing someone walking (Tuscaloosa County's numbers): about what the mix predicts.
  const list = Array.from({ length: 175 }, (_, i) => ({ rural: i >= 84, ped: i < 22 || (i >= 84 && i < 89) ? 1 : 0 }));
  const s = made(list);
  assert.equal(s.ped, 27);
  assert.ok(!s.patterns.some((p) => p.id === "pedestrian"));
});

test("a clear pattern is still found, with its fix", () => {
  const s = made(Array.from({ length: 8 }, () => ({ ped: 1 })));
  assert.equal(s.patterns[0]?.id, "pedestrian");
  assert.ok(s.fixes.length > 0);
});

test("a child killed is always shown, but one death is not a pattern", () => {
  const s = made([{ flags: F.child }, {}, {}]);
  assert.ok(s.facts.some((p) => p.id === "child"));
  assert.equal(s.patterns.length, 0);
  assert.ok(tooFewToTell(s));
});

test("Florida's full crash records follow the same rule", () => {
  const meta = read<CrashMeta>("crashes/FL/meta.json");
  const next = random(3);
  const crash = (flags: number, urban = true) => ({ flags: flags | (urban ? CF.urban : 0), on: "", at: "", owner: 0, county: "", sev: 1, injured: 0, serious: 0, killed: 0, year: 2016 }) as unknown as AnyCrash;
  const bits = { ped: CF.ped, bike: CF.bike, dark: CF.dark, darkUnlit: CF.darkUnlit, angle: CF.angle, intersection: CF.intersection, rearEnd: CF.rearEnd, headOn: CF.headOn, laneDeparture: CF.laneDeparture, speeding: CF.speeding, impaired: CF.impaired, distracted: CF.distracted };
  for (const size of [3, 6, 14, 40, 150]) {
    let flagged = 0;
    const rounds = 2000;
    for (let r = 0; r < rounds; r++) {
      const list = Array.from({ length: size }, () => {
        const urban = next() < 0.55;
        const base = meta.baseline[urban ? "urban" : "rural"];
        return crash(Object.entries(bits).reduce((f, [k, bit]) => (next() < base[k] / base.crashes ? f | bit : f), 0), urban);
      });
      const s = summarizeCrashes(list, meta);
      if (s.patterns.length) flagged++;
      else assert.equal(s.fixes.length, 0);
    }
    assert.ok(flagged / rounds <= FALSE_ALARM_RATE + 0.01, `groups of ${size}: ${((100 * flagged) / rounds).toFixed(1)}% showed a pattern`);
  }
  const s = summarizeCrashes(Array.from({ length: 30 }, (_, i) => crash(i < 15 ? CF.ped : 0)), meta);
  assert.equal(s.patterns[0]?.id, "pedestrian");
});
