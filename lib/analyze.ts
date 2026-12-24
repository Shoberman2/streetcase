// Pattern analysis. Every number in a sentence comes straight from the crash records;
// nothing here estimates or invents. Shared by the map, the brief and the assistant.
import { beatsChance, dropRepeatedDark, expectedShare, isCommonHere, tooFewToTell, type Group } from "./chance";
import { COUNTERMEASURES, type Countermeasure } from "./countermeasures";
import { crashAt, F, type Baseline, type Crash, type National, type StateData } from "./types";

export type Pattern = {
  id: string;
  sentence: string;
  count: number;
  of: number;
  share: number;
  usShare: number;
  lift: number;
};

export type OwnerInfo = {
  code: number;
  label: string;
  who: string;
  sentence: string;
  share: number;
};

export type Summary = {
  crashes: number;
  deaths: number;
  ped: number;
  bike: number;
  moto: number;
  occupants: number;
  firstYear: number;
  lastYear: number;
  years: number[];
  byYear: Record<number, number>;
  urban: boolean;
  /** Factors clearly more common here than chance would explain. The only source of suggested fixes. */
  patterns: Pattern[];
  /** Plain counts worth showing that are not patterns: what a small group has in common, and any child killed. */
  facts: Pattern[];
  owner: OwnerInfo | null;
  fixes: { cm: Countermeasure; because: string }[];
  list: Crash[];
};

const DOT_NAMES: Record<string, string> = {
  AK: "Alaska Department of Transportation and Public Facilities",
  CA: "California Department of Transportation (Caltrans)",
  DC: "District Department of Transportation (DDOT)",
  ID: "Idaho Transportation Department",
  KY: "Kentucky Transportation Cabinet",
  LA: "Louisiana Department of Transportation and Development",
  NY: "New York State Department of Transportation",
  VT: "Vermont Agency of Transportation",
  WA: "Washington State Department of Transportation",
};

export function stateDot(abbr: string, stateName: string) {
  return DOT_NAMES[abbr] ?? `${stateName} Department of Transportation`;
}

const pct = (n: number) => `${Math.round(n * 100)}%`;

export function ownerInfo(code: number, share: number, abbr: string, stateName: string, place: string): OwnerInfo | null {
  const dot = stateDot(abbr, stateName);
  switch (code) {
    case 1:
      return {
        code, share, label: "State road",
        who: dot,
        sentence: `This is a state road, so the ${dot} decides what changes. Your state legislators can push the department, and ${place ? `${place}'s` : "your local"} officials can formally ask for changes.`,
      };
    case 2:
      return {
        code, share, label: "County road",
        who: "County commissioners",
        sentence: "This road is run by the county highway agency. The county board (commissioners or supervisors) decides on changes.",
      };
    case 3:
      return {
        code, share, label: "City street",
        who: place ? `${place} city council and mayor` : "City council and mayor",
        sentence: `This street is run by the city, so ${place ? `the ${place} city council and mayor` : "the city council and mayor"} decide what changes here.`,
      };
    case 4:
      return {
        code, share, label: "Town road",
        who: "Town or township board",
        sentence: "This road is run by the town or township. The local board decides on changes.",
      };
    case 5:
      return { code, share, label: "Local road", who: "Local road agency", sentence: "This road is run by a local agency other than the city or county." };
    case 6:
      return { code, share, label: "Federal or tribal road", who: "Federal or tribal road agency", sentence: "This road is run by a federal or tribal agency." };
    default:
      return null;
  }
}

type FactorDef = {
  id: string;
  count: (c: Crash) => number;
  of: "crashes" | "deaths" | "pedCrashes";
  usCount: (b: Baseline) => number;
  usOf: (b: Baseline) => number;
  sentence: (n: number, of: number, us: string) => string;
  /** Deaths in one crash are one event, not several, so death factors are tested on crashes. */
  testOn?: { hit: (c: Crash) => boolean; usCount: (b: Baseline) => number };
};

const has = (c: Crash, f: number) => ((c.flags & f) !== 0 ? 1 : 0);

const FACTORS: FactorDef[] = [
  {
    id: "pedestrian", of: "deaths", count: (c) => c.ped, usCount: (b) => b.pedDeaths, usOf: (b) => b.deaths,
    sentence: (n, of, us) => `${n} of the ${of} people killed were walking. In similar areas nationwide it's ${us}.`,
    testOn: { hit: (c) => c.ped > 0, usCount: (b) => b.pedCrashes },
  },
  {
    id: "bicyclist", of: "deaths", count: (c) => c.bike, usCount: (b) => b.bikeDeaths, usOf: (b) => b.deaths,
    sentence: (n, of, us) => `${n} of the ${of} people killed were on a bike. In similar areas nationwide it's ${us}.`,
    testOn: { hit: (c) => c.bike > 0, usCount: (b) => b.bikeCrashes },
  },
  {
    id: "motorcyclist", of: "deaths", count: (c) => c.moto, usCount: (b) => b.motoDeaths, usOf: (b) => b.deaths,
    sentence: (n, of, us) => `${n} of the ${of} people killed were on a motorcycle (${us} in similar areas).`,
    // The baseline has motorcyclist deaths but not crashes. Deaths are the higher count, so this is the stricter test.
    testOn: { hit: (c) => c.moto > 0, usCount: (b) => b.motoDeaths },
  },
  {
    id: "pedMidblock", of: "pedCrashes", count: (c) => has(c, F.pedMidblock), usCount: (b) => b.pedMidblock, usOf: (b) => b.pedCrashes,
    sentence: (n, of, us) => `${n} of the ${of} crashes that killed someone walking happened away from an intersection, where there's no signal or stop sign to cross at (${us} nationwide).`,
  },
  {
    id: "pedAlong", of: "pedCrashes", count: (c) => has(c, F.pedAlong), usCount: (b) => b.pedAlong, usOf: (b) => b.pedCrashes,
    sentence: (n, of) => `${n} of the ${of} crashes that killed someone walking happened while they walked along the road, not across it.`,
  },
  {
    id: "darkUnlit", of: "crashes", count: (c) => has(c, F.darkUnlit), usCount: (b) => b.darkUnlit, usOf: (b) => b.crashes,
    sentence: (n, of, us) => `${n} of the ${of} crashes happened in the dark on a stretch with no street lights (${us} in similar areas).`,
  },
  {
    id: "dark", of: "crashes", count: (c) => has(c, F.dark), usCount: (b) => b.dark, usOf: (b) => b.crashes,
    sentence: (n, of, us) => `${n} of the ${of} crashes happened after dark (${us} in similar areas).`,
  },
  {
    id: "speeding", of: "crashes", count: (c) => has(c, F.speeding), usCount: (b) => b.speeding, usOf: (b) => b.crashes,
    sentence: (n, of, us) => `Police reported speeding in ${n} of the ${of} crashes (${us} in similar areas).`,
  },
  {
    id: "intersection", of: "crashes", count: (c) => has(c, F.intersection), usCount: (b) => b.intersection, usOf: (b) => b.crashes,
    sentence: (n, of, us) => `${n} of the ${of} crashes were at or next to an intersection (${us} in similar areas).`,
  },
  {
    id: "angle", of: "crashes", count: (c) => has(c, F.angle), usCount: (b) => b.angle, usOf: (b) => b.crashes,
    sentence: (n, of, us) => `${n} of the ${of} crashes were side-impact crashes between cars crossing or turning (${us} in similar areas).`,
  },
  {
    id: "headOn", of: "crashes", count: (c) => has(c, F.headOn), usCount: (b) => b.headOn, usOf: (b) => b.crashes,
    sentence: (n, of, us) => `${n} of the ${of} crashes were head-on (${us} in similar areas).`,
  },
  {
    id: "singleVehicle", of: "crashes", count: (c) => has(c, F.singleVehicle), usCount: (b) => b.singleVehicle, usOf: (b) => b.crashes,
    sentence: (n, of, us) => `${n} of the ${of} crashes involved one vehicle leaving the road or hitting an object (${us} in similar areas).`,
  },
  {
    id: "drunk", of: "crashes", count: (c) => has(c, F.drunk), usCount: (b) => b.drunk, usOf: (b) => b.crashes,
    sentence: (n, of, us) => `Police reported a driver had been drinking in ${n} of the ${of} crashes (${us} in similar areas).`,
  },
  {
    id: "hitRun", of: "crashes", count: (c) => has(c, F.hitRun), usCount: (b) => b.hitRun, usOf: (b) => b.crashes,
    sentence: (n, of, us) => `The driver fled in ${n} of the ${of} crashes (${us} in similar areas).`,
  },
  {
    id: "olderPed", of: "pedCrashes", count: (c) => has(c, F.olderPed), usCount: (b) => b.olderPed, usOf: (b) => b.pedCrashes,
    sentence: (n, of) => `${n} of the ${of} crashes that killed someone walking killed a person 65 or older.`,
  },
  {
    id: "child", of: "crashes", count: (c) => has(c, F.child), usCount: (b) => b.child, usOf: (b) => b.crashes,
    sentence: (n) => `${n === 1 ? "One crash" : `${n} crashes`} killed a child under 16.`,
  },
];

// For each pattern, the FHWA fixes that target it, best first. "u" = urban only, "r" = rural only.
// Behavior patterns (drinking, hit and run) have no street design fix here on purpose.
const FIXES_FOR: Record<string, string[]> = {
  pedMidblock: ["medians-and-pedestrian-refuge-islands", "pedestrian-hybrid-beacons", "rectangular-rapid-flashing-beacons"],
  pedAlong: ["walkways"],
  pedestrian: ["crosswalk-visibility-enhancements", "medians-and-pedestrian-refuge-islands", "leading-pedestrian-interval", "road-diets"],
  olderPed: ["leading-pedestrian-interval", "medians-and-pedestrian-refuge-islands", "crosswalk-visibility-enhancements"],
  child: ["crosswalk-visibility-enhancements", "speed-safety-cameras", "rectangular-rapid-flashing-beacons"],
  bicyclist: ["bicycle-lanes", "road-diets"],
  darkUnlit: ["lighting", "enhanced-delineation-for-horizontal-curves", "wider-edge-lines"],
  dark: ["lighting", "backplates-with-retroreflective-borders", "wider-edge-lines"],
  speeding: ["speed-safety-cameras", "road-diets"],
  intersection: ["roundabouts", "leading-pedestrian-interval", "reduced-left-turn-conflict-intersections", "dedicated-left-and-right-turn-lanes", "systemic-application-at-stop-controlled-intersections"],
  angle: ["roundabouts", "reduced-left-turn-conflict-intersections", "dedicated-left-and-right-turn-lanes", "systemic-application-at-stop-controlled-intersections", "yellow-change-intervals"],
  headOn: ["longitudinal-rumble-strips-and-stripes", "median-barriers", "safetyedge"],
  singleVehicle: ["longitudinal-rumble-strips-and-stripes", "wider-edge-lines", "safetyedge", "enhanced-delineation-for-horizontal-curves"],
  // used by the all-crash layer (lib/crashes.ts)
  rearEnd: ["dedicated-left-and-right-turn-lanes"],
};

export function summarize(d: StateData, idx: number[], nat: National, placeName = ""): Summary {
  const list = idx.map((i) => crashAt(d, i));
  const crashes = list.length;
  const deaths = list.reduce((a, c) => a + c.deaths, 0);
  const ped = list.reduce((a, c) => a + c.ped, 0);
  const bike = list.reduce((a, c) => a + c.bike, 0);
  const moto = list.reduce((a, c) => a + c.moto, 0);
  const inUrban = list.filter((c) => c.flags & F.urban);
  const inRural = list.filter((c) => !(c.flags & F.urban));
  const urban = inUrban.length * 2 >= crashes;
  const byYear: Record<number, number> = {};
  for (const y of nat.years) byYear[y] = 0;
  for (const c of list) byYear[c.year] = (byYear[c.year] ?? 0) + c.deaths;

  // Urban crashes are compared with urban ones and rural with rural, however the two mix here.
  const units = { crashes: () => 1, deaths: (c: Crash) => c.deaths, pedCrashes: (c: Crash) => (c.ped > 0 ? 1 : 0) };
  const compare = (unit: (c: Crash) => number, usCount: (b: Baseline) => number, usOf: (b: Baseline) => number): Group[] =>
    [{ part: inUrban, b: nat.urban }, { part: inRural, b: nat.rural }].map(({ part, b }) => ({
      of: part.reduce((a, c) => a + unit(c), 0),
      p: Math.min(1, usCount(b) / Math.max(1, usOf(b))),
    }));

  const patterns: Pattern[] = [];
  const rest: Pattern[] = [];
  for (const f of FACTORS) {
    const count = list.reduce((a, c) => a + f.count(c), 0);
    const groups = compare(units[f.of], f.usCount, f.usOf);
    const of = groups[0].of + groups[1].of;
    if (!of || !count) continue;
    const share = count / of;
    const usShare = expectedShare(groups);
    const lift = usShare > 0 ? share / usShare : 0;
    const real = f.testOn
      ? beatsChance({ count: list.filter(f.testOn.hit).length, groups: compare(units.crashes, f.testOn.usCount, (b) => b.crashes), tested: FACTORS.length })
      : beatsChance({ count, groups, tested: FACTORS.length });
    (real ? patterns : rest).push({ id: f.id, count, of, share, usShare, lift, sentence: f.sentence(count, of, pct(usShare)) });
  }
  dropRepeatedDark(patterns);
  patterns.sort((a, b) => b.lift * Math.sqrt(b.count) - a.lift * Math.sqrt(a.count));

  // A small group with no pattern still has facts worth reading, most common first. A child killed is always shown.
  const facts = tooFewToTell({ crashes, patterns }) ? rest.filter((p) => p.id !== "child" && isCommonHere(p)) : [];
  dropRepeatedDark(facts);
  facts.sort((a, b) => b.share - a.share || b.count - a.count);
  facts.splice(4);
  facts.push(...rest.filter((p) => p.id === "child"));

  // who runs the road: the most common owner among these crashes
  const owners = new Map<number, number>();
  for (const c of list) if (c.owner) owners.set(c.owner, (owners.get(c.owner) ?? 0) + 1);
  let owner: OwnerInfo | null = null;
  const top = [...owners.entries()].sort((a, b) => b[1] - a[1])[0];
  if (top && top[1] / crashes >= 0.5) {
    owner = ownerInfo(top[0], top[1] / crashes, d.state.abbr, d.state.name, placeName);
  }

  const intersectionShare = list.filter((c) => c.flags & F.intersection).length / Math.max(1, crashes);
  const fixes = pickFixes(patterns, { urban, intersectionShare });

  const years = [...new Set(list.map((c) => c.year))].sort();
  return {
    crashes, deaths, ped, bike, moto, occupants: deaths - ped - bike,
    firstYear: nat.years[0], lastYear: nat.years[nat.years.length - 1], years, byYear, urban,
    patterns, facts, owner, fixes,
    list: list.sort((a, b) => b.year - a.year || b.month - a.month || b.day - a.day),
  };
}

// In cities, intersection deaths are mostly people walking and turning conflicts on big
// signalized streets, so signal and crossing fixes come before roundabouts.
const URBAN_ORDER: Record<string, string[]> = {
  intersection: ["leading-pedestrian-interval", "reduced-left-turn-conflict-intersections", "dedicated-left-and-right-turn-lanes", "roundabouts", "backplates-with-retroreflective-borders"],
  angle: ["reduced-left-turn-conflict-intersections", "dedicated-left-and-right-turn-lanes", "roundabouts", "yellow-change-intervals", "backplates-with-retroreflective-borders"],
};

export function pickFixes(patterns: Pattern[], ctx: { urban: boolean; intersectionShare: number }) {
  // Walk the patterns from strongest to weakest and take the best fitting fix for each,
  // so the top three fixes answer the top three problems.
  const byId = new Map(COUNTERMEASURES.map((c) => [c.id, c]));
  const intersectionShare = ctx.intersectionShare;
  const chosen: { cm: Countermeasure; because: string }[] = [];
  for (const p of patterns) {
    for (const id of (ctx.urban ? URBAN_ORDER[p.id] : undefined) ?? FIXES_FOR[p.id] ?? []) {
      const cm = byId.get(id);
      if (!cm || chosen.some((c) => c.cm.id === id)) continue;
      if (cm.setting === "rural" && ctx.urban) continue;
      if (cm.setting === "urban" && !ctx.urban) continue;
      if (cm.bestFor.includes("intersection-only") && intersectionShare < 0.3) continue;
      chosen.push({ cm, because: p.id });
      break;
    }
    if (chosen.length >= 3) break;
  }
  return chosen;
}

export function crashSentence(c: Crash) {
  const who: string[] = [];
  if (c.ped) who.push(c.ped === 1 ? "a person walking" : `${c.ped} people walking`);
  if (c.bike) who.push(c.bike === 1 ? "a person on a bike" : `${c.bike} people on bikes`);
  const occ = c.deaths - c.ped - c.bike;
  if (occ > 0) {
    if (c.moto >= occ) who.push(occ === 1 ? "a motorcyclist" : `${occ} motorcyclists`);
    else who.push(occ === 1 ? "a person in a vehicle" : `${occ} people in vehicles`);
  }
  const extras: string[] = [];
  if (c.flags & F.darkUnlit) extras.push("dark, no street lights");
  else if (c.flags & F.dark) extras.push("after dark");
  if (c.flags & F.speeding) extras.push("speeding reported");
  if (c.flags & F.hitRun) extras.push("driver fled");
  if (c.flags & F.drunk) extras.push("drinking reported");
  return { killed: `Killed ${who.join(" and ") || `${c.deaths} ${c.deaths === 1 ? "person" : "people"}`}`, extras };
}

export function crashDate(c: Crash) {
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const m = months[c.month - 1] ?? "";
  const h = c.hour >= 0 && c.hour < 24 ? ` · ${c.hour % 12 === 0 ? 12 : c.hour % 12}${c.hour < 12 ? "am" : "pm"}` : "";
  return `${m} ${c.day > 0 && c.day < 32 ? c.day : ""}, ${c.year}${h}`.replace(" ,", ",");
}

// ---------- geometry ----------
export function metersBetween(lat1: number, lon1: number, lat2: number, lon2: number) {
  const x = ((lon2 - lon1) * Math.PI) / 180 * Math.cos((((lat1 + lat2) / 2) * Math.PI) / 180);
  const y = ((lat2 - lat1) * Math.PI) / 180;
  return 6371000 * Math.hypot(x, y);
}

export function crashesNear(d: StateData, lat: number, lon: number, radius: number) {
  const out: number[] = [];
  const { lat: la, lon: lo } = d.cols;
  for (let i = 0; i < la.length; i++) {
    const a = la[i];
    const b = lo[i];
    if (a == null || b == null) continue;
    if (Math.abs(a - lat) > 0.02 || Math.abs(b - lon) > 0.03) continue;
    if (metersBetween(lat, lon, a, b) <= radius) out.push(i);
  }
  return out;
}
