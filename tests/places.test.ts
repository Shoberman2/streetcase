import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { placeMatch } from "../lib/place-name";
import { findPlace, findStreet } from "../lib/selection";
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

test("street links from before the merge still open the street", () => {
  const mo = state("MO");
  const city = findPlace(mo, "MO-ci-saint-louis")!;
  // Too small for the merged city's list, but the old page linked to it.
  assert.ok(!city.streets.some((s) => s.name === "Cass Ave") && findStreet(city, "Cass Ave")!.deaths >= 2);
  // One report out of 16 said "Reversible", which became the name of the whole interstate.
  assert.equal(findStreet(city, "Reversible (I-44)")?.name, "I-44");
  assert.equal(findStreet(city, "No Such St"), undefined);
  // Half of St. Paul's reports on this route said one street, half another. It goes by its number, not by either.
  const paul = findPlace(state("MN"), "MN-ci-st-paul")!;
  for (const old of ["E Minnehaha Ave (SR-5)", "W 7th St (SR-5)"]) assert.equal(findStreet(paul, old)?.name, "SR-5");
  // Two crashes on the east side and two on the west side do not make it East Maryland Avenue.
  assert.equal(findStreet(paul, "Maryland Ave (CR-31)")?.name, "Maryland Ave (CR-31)");
  // 35 of 37 reports just say US-1. One that says S Federal Hwy does not name it.
  assert.equal(findStreet(findPlace(state("FL"), "FL-co-st-lucie-county")!, "US-1")?.name, "US-1");
  // "Bus" and "Business" agree with each other.
  assert.equal(findStreet(findPlace(state("TX"), "TX-ci-lewisville")!, "Business (SR-121H)")?.name, "Business (SR-121H)");
});

test("no highway is named after a side road or a lane, and nothing is left without a name", () => {
  for (const d of states) {
    const streets = d.places.flatMap((p) => p.streets);
    for (const x of [...d.spots, ...streets]) assert.ok(x.name, d.state.abbr);
    // Where on a highway a crash was, by direction or mile marker, is never its name.
    for (const x of [...d.spots, ...streets]) assert.doesNotMatch(x.name, /(^|& )([NSEW]b( \d+)?|(North|South|East|West)(bound)?|[^&]*\b(Mm|Mp|Mile ?(Marker|Post)) ?\d[^&]*) \(/, d.state.abbr);
    // A few crashes can really all be on a service road. A whole highway is not, and one misspelled report does not make it so.
    for (const t of streets.filter((x) => x.highway && x.crashes >= 5)) assert.doesNotMatch(t.name, /^(Reversible|Frontage|Fraontage|Frontage Rd|Svc Rd|Sv Rd|Service Road|Hov (Lane|Ln)|Outer Rd|Sb Expy) \(/);
  }
  // Arkansas reports add the road section to the route, I-30-23. No street, spot or crash shows it.
  const ar = state("AR");
  for (const name of [...ar.strings, ...ar.spots.map((x) => x.name), ...ar.places.flatMap((p) => p.streets.map((t) => t.name))]) assert.doesNotMatch(name, /(^|& )\d+[A-Z]? \((I|US|SR)-/i);
  assert.ok(ar.strings.some((x) => x.startsWith("412 (US")), "US 62/412 is one road with two numbers");
  // Elsewhere a second number or a letter is part of the route: SR-1138-2, US-89/91, I-69C, US-14A.
  assert.ok(findPlace(state("LA"), "LA-ci-lake-charles")!.streets.some((t) => t.name === "2 (SR-1138)"));
  assert.ok(findPlace(state("UT"), "UT-ci-wellsville")!.streets.some((t) => t.name === "91 (US-89)"));
  assert.ok(findPlace(state("TX"), "TX-ci-edinburg")!.streets.some((t) => t.name === "C (I-69)"));
  assert.ok(findPlace(state("SD"), "SD-co-lawrence-county")!.streets.some((t) => t.name === "A (US-14)"));
});

test("merging places loses no crash", () => {
  const nat = read<National>("national.json");
  assert.equal(nat.all.deaths, 205237);
  assert.equal(states.reduce((a, d) => a + d.cols.k.reduce((x, k) => x + k, 0), 0), nat.all.deaths);
});

test("search finds a place however it is typed, at every letter", () => {
  const first = (q: string, st: string) => index.filter((p) => p.state === st && [0, 1, 2].includes(placeMatch(p.name, q))).map((p) => p.name);
  for (const full of ["saint louis", "st louis", "st. louis", "St Louis"]) {
    for (let n = 1; n <= full.length; n++) assert.ok(first(full.slice(0, n), "MO").includes("St. Louis"), full.slice(0, n));
  }
  assert.ok(first("mount pl", "SC").includes("Mount Pleasant") && first("mt pl", "SC").includes("Mount Pleasant"));
  for (const q of ["saratoga spgs", "saratoga springs"]) assert.deepEqual(first(q, "NY"), ["Saratoga Springs"]);
  for (const q of ["muskegon hts", "muskegon heights"]) assert.deepEqual(first(q, "MI"), ["Muskegon Heights"]);
  for (const q of ["mt holly springs", "mount holly spgs", "mt holly spgs", "mount holly springs"]) assert.deepEqual(first(q, "PA"), ["Mt Holly Spgs"]);
  // A town typed the way an old page spelled it comes before longer names that start the same.
  assert.ok(placeMatch("Southlake", "south lake") === 1 && placeMatch("South Lake Tahoe", "south lake") === 2);
  assert.ok(placeMatch("St. Louis", "stlouis") === 1 && placeMatch("St. Louis County", "stlouis") === 3);
  // But a town that really is called that comes first.
  assert.ok(placeMatch("La Fayette", "la fayette") === 0 && placeMatch("Lafayette", "la fayette") === 1);
  assert.ok(first("ofallon", "MO").includes("O'Fallon"));
  assert.ok(placeMatch("St. Louis", "saint louis") === 0 && placeMatch("St. Louis County", "saint louis") === 2); // the city itself comes first
  assert.ok(placeMatch("O'Fallon", "o fallon") >= 0 && placeMatch("Peñasco", "penasco") === 0 && placeMatch("Haleʻiwa", "haleiwa") === 0);
  assert.equal(placeMatch("Lake Saint Louis", "st louis"), 3);
  assert.equal(placeMatch("Chicago", "saint"), -1);
});
