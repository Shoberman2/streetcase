import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { placeMatch } from "../lib/place-name";
import { findPlace } from "../lib/selection";
import type { National, PlaceIndexEntry, StateData } from "../lib/types";

const DATA = path.join(import.meta.dirname, "../public/data");
const read = <T,>(f: string) => JSON.parse(fs.readFileSync(path.join(DATA, f), "utf8")) as T;
const states = fs.readdirSync(path.join(DATA, "states")).map((f) => read<StateData>(`states/${f}`));
const index = read<PlaceIndexEntry[]>("places.json");
const state = (abbr: string) => states.find((d) => d.state.abbr === abbr)!;

test("every address belongs to exactly one place", () => {
  const seen = new Set<string>();
  for (const d of states) {
    for (const p of d.places) {
      for (const id of [p.id, ...(p.aliases ?? [])]) {
        assert.ok(!seen.has(id), `${id} is used twice`);
        seen.add(id);
        assert.equal(findPlace(d, id), p);
      }
    }
  }
});

test("no town is split over two spellings", () => {
  for (const d of states) {
    const seen = new Map<string, string>();
    for (const p of d.places) {
      const key = `${p.kind} ${p.name.normalize("NFKD").toLowerCase().replace(/\bsaint\b/g, "st").replace(/\bmount\b/g, "mt").replace(/[^a-z0-9]/g, "")}`;
      assert.ok(!seen.has(key), `${d.state.abbr}: ${seen.get(key)} and ${p.name}`);
      seen.set(key, p.name);
    }
  }
});

test("the city of St. Louis has all its deaths on one page, old links included", () => {
  const mo = state("MO");
  assert.equal(findPlace(mo, "MO-ci-st-louis")?.deaths, 331);
  assert.equal(findPlace(mo, "MO-ci-saint-louis")?.name, "St. Louis");
  assert.equal(findPlace(mo, "MO-co-st-louis-county")?.deaths, 512);
});

test("merging places loses no crash", () => {
  const nat = read<National>("national.json");
  assert.equal(nat.all.deaths, 205237);
  assert.equal(states.reduce((a, d) => a + d.cols.k.reduce((x, k) => x + k, 0), 0), nat.all.deaths);
});

test("search finds a place however it is typed, at every letter", () => {
  const first = (q: string, st: string) => index.filter((p) => p.state === st && placeMatch(p.name, q) === 0).map((p) => p.name);
  for (const full of ["saint louis", "st louis", "st. louis", "St Louis"]) {
    for (let n = 1; n <= full.length; n++) assert.ok(first(full.slice(0, n), "MO").includes("St. Louis"), full.slice(0, n));
  }
  assert.ok(first("mount pl", "SC").includes("Mount Pleasant") && first("mt pl", "SC").includes("Mount Pleasant"));
  assert.ok(first("ofallon", "MO").includes("O'Fallon"));
  assert.ok(placeMatch("O'Fallon", "o fallon") >= 0 && placeMatch("Peñasco", "penasco") === 0 && placeMatch("Haleʻiwa", "haleiwa") === 0);
  assert.equal(placeMatch("Lake Saint Louis", "st louis"), 1);
  assert.equal(placeMatch("Chicago", "saint"), -1);
});
