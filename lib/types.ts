// Shapes of the files written by pipeline/build.py. Keep in sync.

export const F = {
  dark: 1 << 0,
  darkUnlit: 1 << 1,
  intersection: 1 << 2,
  speeding: 1 << 3,
  drunk: 1 << 4,
  hitRun: 1 << 5,
  pedMidblock: 1 << 6,
  pedAlong: 1 << 7,
  headOn: 1 << 8,
  angle: 1 << 9,
  rearEnd: 1 << 10,
  singleVehicle: 1 << 11,
  urban: 1 << 12,
  workZone: 1 << 13,
  child: 1 << 14,
  olderPed: 1 << 15,
  pedCrosswalk: 1 << 16,
} as const;

export type FlagName = keyof typeof F;

export type Baseline = {
  crashes: number;
  deaths: number;
  pedDeaths: number;
  bikeDeaths: number;
  motoDeaths: number;
  pedCrashes: number;
  bikeCrashes: number;
  motoCrashes: number;
  owner: Record<string, number>;
} & Record<FlagName, number>;

export type StateSummary = {
  abbr: string;
  name: string;
  fips: number;
  bbox: [number, number, number, number];
  crashes: number;
  deaths: number;
  ped: number;
  bike: number;
  spots: number;
  byYear: Record<string, number>;
};

export type Spot = {
  id: string;
  name: string;
  highway: boolean;
  place: string;
  state: string;
  lat: number;
  lon: number;
  crashes: number;
  deaths: number;
  ped: number;
  bike: number;
  idx: number[];
  rank: number;
  usRank?: number;
};

export type Street = {
  name: string;
  /** Names this street had here before, so old links still open it. */
  aliases?: string[];
  highway: boolean;
  crashes: number;
  deaths: number;
  ped: number;
  idx: number[];
};

export type Place = {
  id: string;
  /** Addresses this place had while its other spellings were separate pages. */
  aliases?: string[];
  name: string;
  kind: "city" | "county";
  state: string;
  center: [number, number];
  bbox: [number, number, number, number];
  crashes: number;
  deaths: number;
  ped: number;
  bike: number;
  streets: Street[];
  /** Streets too small for the list above that an older link can still point to. */
  moreStreets?: Street[];
};

export type PlaceIndexEntry = Pick<Place, "id" | "name" | "kind" | "state" | "center" | "bbox" | "deaths" | "ped">;

export type StateData = {
  state: StateSummary;
  strings: string[];
  cols: {
    lat: (number | null)[];
    lon: (number | null)[];
    y: number[];
    m: number[];
    d: number[];
    w: number[];
    h: number[];
    k: number[];
    ped: number[];
    bike: number[];
    moto: number[];
    f: number[];
    own: number[];
    fs: number[];
    st1: number[];
    st2: number[];
    city: number[];
    county: number[];
  };
  spots: Spot[];
  places: Place[];
};

export type National = {
  source: string;
  sourceUrl: string;
  years: number[];
  built: string;
  all: Baseline;
  urban: Baseline;
  rural: Baseline;
  byYear: Record<string, { crashes: number; deaths: number; pedDeaths: number }>;
  states: StateSummary[];
  topSpots: Omit<Spot, "idx">[];
  spotCount: number;
  placeCount: number;
};

export type Crash = {
  i: number;
  lat: number | null;
  lon: number | null;
  year: number;
  month: number;
  day: number;
  dow: number;
  hour: number;
  deaths: number;
  ped: number;
  bike: number;
  moto: number;
  flags: number;
  owner: number;
  funcClass: number;
  street: string;
  cross: string;
  city: string;
  county: string;
};

export function crashAt(d: StateData, i: number): Crash {
  const c = d.cols;
  return {
    i,
    lat: c.lat[i],
    lon: c.lon[i],
    year: c.y[i],
    month: c.m[i],
    day: c.d[i],
    dow: c.w[i],
    hour: c.h[i],
    deaths: c.k[i],
    ped: c.ped[i],
    bike: c.bike[i],
    moto: c.moto[i],
    flags: c.f[i],
    owner: c.own[i],
    funcClass: c.fs[i],
    street: d.strings[c.st1[i]] ?? "",
    cross: d.strings[c.st2[i]] ?? "",
    city: d.strings[c.city[i]] ?? "",
    county: d.strings[c.county[i]] ?? "",
  };
}
