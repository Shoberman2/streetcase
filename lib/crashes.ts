// Every reported crash (not only fatal ones), for states that publish them. Florida is the pilot.
// Files are written by pipeline/build_crashes.py. Shared by the map, the brief and the assistant.
import { ownerInfo, pickFixes, type OwnerInfo, type Pattern } from "./analyze";
import { beatsChance, dropRepeatedDark, expectedShare, isCommonHere, tooFewToTell } from "./chance";
import type { Countermeasure } from "./countermeasures";

/** States with an all-crash layer, and the years it covers. */
export const CRASH_STATES: Record<string, { name: string; years: string }> = {
  FL: { name: "Florida", years: "2014 to 2018" },
};

export const hasAllCrashes = (abbr?: string) => !!abbr && abbr in CRASH_STATES;

export const CF = {
  ped: 1 << 0, bike: 1 << 1, moto: 1 << 2, intersection: 1 << 3, dark: 1 << 4, darkUnlit: 1 << 5,
  speeding: 1 << 6, aggressive: 1 << 7, impaired: 1 << 8, distracted: 1 << 9, laneDeparture: 1 << 10,
  wrongWay: 1 << 11, urban: 1 << 12, angle: 1 << 13, rearEnd: 1 << 14, headOn: 1 << 15,
} as const;

export type CrashMeta = {
  state: string;
  source: string;
  sourceUrl: string;
  built: string;
  years: number[];
  epoch: string;
  cell: number;
  totals: { crashes: number; injured: number; serious: number; killed: number };
  byYear: Record<string, number>;
  severity: Record<string, number>;
  baseline: { urban: Record<string, number>; rural: Record<string, number> };
  cells: Record<string, number>;
};

export type CrashCell = {
  y: number;
  x: number;
  strings: string[];
  la: number[]; lo: number[]; d: number[]; h: number[]; s: number[];
  i: number[]; si: number[]; k: number[]; f: number[];
  on: number[]; at: number[]; rd: number[]; co: number[];
};

export type AnyCrash = {
  lat: number;
  lon: number;
  year: number;
  month: number;
  day: number;
  hour: number;
  /** most serious injury: 1 none, 2 possible, 3 minor, 4 serious, 5 fatal, 0 not recorded */
  sev: number;
  injured: number;
  serious: number;
  killed: number;
  flags: number;
  on: string;
  at: string;
  owner: number;
  county: string;
};

// ---------- cells ----------
export function cellKey(meta: Pick<CrashMeta, "cell">, lat: number, lon: number) {
  return `${Math.floor(lat / meta.cell)}_${Math.floor(lon / meta.cell)}`;
}

/** Cells (that have crashes) overlapping a bounding box [west, south, east, north]. */
export function cellsInBox(meta: CrashMeta, box: [number, number, number, number]) {
  const [w, s, e, n] = box;
  const out: string[] = [];
  for (let y = Math.floor(s / meta.cell); y <= Math.floor(n / meta.cell); y++) {
    for (let x = Math.floor(w / meta.cell); x <= Math.floor(e / meta.cell); x++) {
      const k = `${y}_${x}`;
      if (meta.cells[k]) out.push(k);
    }
  }
  return out;
}

export function boxAround(lat: number, lon: number, meters: number): [number, number, number, number] {
  const dLat = meters / 111320;
  const dLon = meters / (111320 * Math.cos((lat * Math.PI) / 180));
  return [lon - dLon, lat - dLat, lon + dLon, lat + dLat];
}

export function decodeCell(cell: CrashCell, epoch: string): AnyCrash[] {
  const t0 = Date.parse(`${epoch}T00:00:00Z`);
  const out: AnyCrash[] = new Array(cell.la.length);
  for (let n = 0; n < cell.la.length; n++) {
    const dt = cell.d[n] >= 0 ? new Date(t0 + cell.d[n] * 86400000) : null;
    out[n] = {
      lat: cell.y + cell.la[n] / 1e5,
      lon: cell.x + cell.lo[n] / 1e5,
      year: dt ? dt.getUTCFullYear() : 0,
      month: dt ? dt.getUTCMonth() + 1 : 0,
      day: dt ? dt.getUTCDate() : 0,
      hour: cell.h[n],
      sev: cell.s[n],
      injured: cell.i[n],
      serious: cell.si[n],
      killed: cell.k[n],
      flags: cell.f[n],
      on: cell.strings[cell.on[n]] ?? "",
      at: cell.strings[cell.at[n]] ?? "",
      owner: cell.rd[n],
      county: cell.strings[cell.co[n]] ?? "",
    };
  }
  return out;
}

function meters(lat1: number, lon1: number, lat2: number, lon2: number) {
  const x = ((lon2 - lon1) * Math.PI) / 180 * Math.cos((((lat1 + lat2) / 2) * Math.PI) / 180);
  const y = ((lat2 - lat1) * Math.PI) / 180;
  return 6371000 * Math.hypot(x, y);
}

export function within(list: AnyCrash[], lat: number, lon: number, r: number) {
  return list.filter((c) => Math.abs(c.lat - lat) < 0.02 && meters(lat, lon, c.lat, c.lon) <= r);
}

/** Load the cells around a point (with any loader) and return the crashes within r meters. */
export async function crashesAround(
  meta: CrashMeta,
  getCell: (key: string) => Promise<CrashCell>,
  lat: number,
  lon: number,
  r: number,
) {
  const keys = cellsInBox(meta, boxAround(lat, lon, r));
  const cells = await Promise.all(keys.map(getCell));
  return within(cells.flatMap((c) => decodeCell(c, meta.epoch)), lat, lon, r);
}

// ---------- summary ----------
export type CrashSummary = {
  years: string;
  crashes: number;
  injuryCrashes: number;
  seriousCrashes: number;
  injured: number;
  serious: number;
  killed: number;
  pedCrashes: number;
  bikeCrashes: number;
  walkBikeCrashes: number;
  byYear: Record<number, number>;
  urban: boolean;
  /** Same meaning as in lib/analyze.ts: patterns beat chance, facts are plain counts. */
  patterns: Pattern[];
  facts: Pattern[];
  owner: OwnerInfo | null;
  fixes: { cm: Countermeasure; because: string }[];
  streets: { name: string; crashes: number; injured: number }[];
  county: string;
  list: AnyCrash[];
};

type Factor = { id: string; bit: number; base: string; sentence: (n: number, of: number, fl: string) => string };

// Ids match lib/analyze.ts so the same FHWA fixes apply.
const FACTORS: Factor[] = [
  { id: "pedestrian", bit: CF.ped, base: "ped", sentence: (n, of, fl) => `${n} of the ${of} crashes involved someone walking (${fl} in similar parts of Florida).` },
  { id: "bicyclist", bit: CF.bike, base: "bike", sentence: (n, of, fl) => `${n} of the ${of} crashes involved someone on a bike (${fl} in similar parts of Florida).` },
  { id: "darkUnlit", bit: CF.darkUnlit, base: "darkUnlit", sentence: (n, of, fl) => `${n} of the ${of} crashes happened in the dark on a stretch with no street lights (${fl} in similar parts of Florida).` },
  { id: "dark", bit: CF.dark, base: "dark", sentence: (n, of, fl) => `${n} of the ${of} crashes happened after dark (${fl} in similar parts of Florida).` },
  { id: "angle", bit: CF.angle, base: "angle", sentence: (n, of, fl) => `${n} of the ${of} crashes were side-impact crashes between cars crossing or turning (${fl} in similar parts of Florida).` },
  { id: "intersection", bit: CF.intersection, base: "intersection", sentence: (n, of, fl) => `${n} of the ${of} crashes were at or next to an intersection (${fl} in similar parts of Florida).` },
  { id: "rearEnd", bit: CF.rearEnd, base: "rearEnd", sentence: (n, of, fl) => `${n} of the ${of} crashes were rear-end crashes (${fl} in similar parts of Florida).` },
  { id: "headOn", bit: CF.headOn, base: "headOn", sentence: (n, of, fl) => `${n} of the ${of} crashes were head-on (${fl} in similar parts of Florida).` },
  { id: "singleVehicle", bit: CF.laneDeparture, base: "laneDeparture", sentence: (n, of, fl) => `${n} of the ${of} crashes involved a vehicle leaving its lane (${fl} in similar parts of Florida).` },
  { id: "speeding", bit: CF.speeding, base: "speeding", sentence: (n, of, fl) => `Police reported speeding in ${n} of the ${of} crashes (${fl} in similar parts of Florida).` },
  { id: "drunk", bit: CF.impaired, base: "impaired", sentence: (n, of, fl) => `Police reported an impaired driver in ${n} of the ${of} crashes (${fl} in similar parts of Florida).` },
  { id: "distracted", bit: CF.distracted, base: "distracted", sentence: (n, of, fl) => `Police reported a distracted driver in ${n} of the ${of} crashes (${fl} in similar parts of Florida).` },
];

const pct = (n: number) => `${Math.round(n * 100)}%`;

export function summarizeCrashes(list: AnyCrash[], meta: CrashMeta, placeName = ""): CrashSummary {
  const crashes = list.length;
  const urbanCrashes = list.filter((c) => c.flags & CF.urban).length;
  const urban = urbanCrashes * 2 >= crashes;
  const byYear: Record<number, number> = {};
  for (const y of meta.years) byYear[y] = 0;
  for (const c of list) if (c.year) byYear[c.year] = (byYear[c.year] ?? 0) + 1;

  const patterns: Pattern[] = [];
  const rest: Pattern[] = [];
  for (const f of FACTORS) {
    const count = list.filter((c) => c.flags & f.bit).length;
    if (!count) continue;
    const share = count / crashes;
    const { urban: u, rural: r } = meta.baseline;
    const groups = [
      { of: urbanCrashes, p: (u[f.base] ?? 0) / Math.max(1, u.crashes ?? 1) },
      { of: crashes - urbanCrashes, p: (r[f.base] ?? 0) / Math.max(1, r.crashes ?? 1) },
    ];
    const usShare = expectedShare(groups);
    const lift = usShare > 0 ? share / usShare : 0;
    const real = beatsChance({ count, groups, tested: FACTORS.length });
    (real ? patterns : rest).push({ id: f.id, count, of: crashes, share, usShare, lift, sentence: f.sentence(count, crashes, pct(usShare)) });
  }
  dropRepeatedDark(patterns);
  patterns.sort((a, b) => b.lift * Math.sqrt(b.count) - a.lift * Math.sqrt(a.count));

  const facts = tooFewToTell({ crashes, patterns }) ? rest.filter(isCommonHere) : [];
  dropRepeatedDark(facts);
  facts.sort((a, b) => b.share - a.share || b.count - a.count);
  facts.splice(4);

  const owners = new Map<number, number>();
  for (const c of list) if (c.owner) owners.set(c.owner, (owners.get(c.owner) ?? 0) + 1);
  const top = [...owners.entries()].sort((a, b) => b[1] - a[1])[0];
  const name = CRASH_STATES[meta.state]?.name ?? meta.state;
  const owner = top && top[1] / Math.max(1, crashes) >= 0.5 ? ownerInfo(top[0], top[1] / crashes, meta.state, name, placeName) : null;

  const intersectionShare = list.filter((c) => c.flags & CF.intersection).length / Math.max(1, crashes);
  const fixes = pickFixes(patterns, { urban, intersectionShare });

  const streetMap = new Map<string, { crashes: number; injured: number }>();
  for (const c of list) {
    if (!c.on) continue;
    const s = streetMap.get(c.on) ?? { crashes: 0, injured: 0 };
    s.crashes++;
    s.injured += c.injured;
    streetMap.set(c.on, s);
  }
  const counties = new Map<string, number>();
  for (const c of list) if (c.county) counties.set(c.county, (counties.get(c.county) ?? 0) + 1);

  return {
    years: CRASH_STATES[meta.state]?.years ?? `${meta.years[0]} to ${meta.years[meta.years.length - 1]}`,
    crashes,
    injuryCrashes: list.filter((c) => c.sev >= 2 && c.sev <= 5).length,
    seriousCrashes: list.filter((c) => c.sev >= 4 && c.sev <= 5).length,
    injured: list.reduce((a, c) => a + c.injured, 0),
    serious: list.reduce((a, c) => a + c.serious, 0),
    killed: list.reduce((a, c) => a + c.killed, 0),
    pedCrashes: list.filter((c) => c.flags & CF.ped).length,
    bikeCrashes: list.filter((c) => c.flags & CF.bike).length,
    walkBikeCrashes: list.filter((c) => c.flags & (CF.ped | CF.bike)).length,
    byYear,
    urban,
    patterns,
    facts,
    owner,
    fixes,
    streets: [...streetMap.entries()].map(([n, v]) => ({ name: n, ...v })).sort((a, b) => b.crashes - a.crashes).slice(0, 5),
    county: [...counties.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "",
    list: [...list].sort((a, b) => b.sev - a.sev || b.year - a.year || b.month - a.month || b.day - a.day),
  };
}

/** A short place name from the streets in a crash list: the busiest street and the street it meets most often, "SW 62nd Ter & SW 58th Ave". */
export function nameFromCrashes(list: AnyCrash[]) {
  const counts = new Map<string, number>();
  for (const c of list) {
    for (const s of [c.on, c.at]) if (s) counts.set(s, (counts.get(s) ?? 0) + 1);
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (!top) return "";
  // pick a cross street that actually meets the busiest street in the reports, so two names for one road never pair up
  const partners = new Map<string, number>();
  for (const c of list) {
    const other = c.on === top ? c.at : c.at === top ? c.on : "";
    if (other && other !== top) partners.set(other, (partners.get(other) ?? 0) + 1);
  }
  const partner = [...partners.entries()].sort((a, b) => b[1] - a[1] || (counts.get(b[0]) ?? 0) - (counts.get(a[0]) ?? 0))[0]?.[0];
  return partner ? `${top} & ${partner}` : top;
}

/** "and 1 person was killed" style clause for the all-crash summary line, or "". */
export function killedClause(a: Pick<CrashSummary, "killed">) {
  return a.killed ? `, and ${a.killed} ${a.killed === 1 ? "person was" : "people were"} killed` : "";
}

const SEV_WORDS: Record<number, string> = {
  5: "Someone killed",
  4: "Serious injury",
  3: "Minor injury",
  2: "Possible injury",
  1: "No one hurt",
  0: "Injuries not recorded",
};

export function anyCrashSentence(c: AnyCrash) {
  const who: string[] = [];
  if (c.flags & CF.ped) who.push("someone walking");
  if (c.flags & CF.bike) who.push("someone on a bike");
  if (c.flags & CF.moto) who.push("a motorcycle");
  const hurt = c.injured > 0 ? `${c.injured} ${c.injured === 1 ? "person" : "people"} hurt` : "";
  const extras: string[] = [];
  if (c.flags & CF.darkUnlit) extras.push("dark, no street lights");
  else if (c.flags & CF.dark) extras.push("after dark");
  if (c.flags & CF.speeding) extras.push("speeding reported");
  if (c.flags & CF.impaired) extras.push("impaired driver reported");
  const where = c.on ? `${c.on}${c.at ? ` at ${c.at}` : ""}` : "";
  return {
    severity: SEV_WORDS[c.sev] ?? SEV_WORDS[0],
    detail: [hurt, who.length ? `involved ${who.join(" and ")}` : ""].filter(Boolean).join(", "),
    where,
    extras,
  };
}

export function anyCrashDate(c: AnyCrash) {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  if (!c.year) return "Date not recorded";
  const h = c.hour >= 0 && c.hour < 24 ? ` · ${c.hour % 12 === 0 ? 12 : c.hour % 12}${c.hour < 12 ? "am" : "pm"}` : "";
  return `${months[c.month - 1]} ${c.day}, ${c.year}${h}`;
}
