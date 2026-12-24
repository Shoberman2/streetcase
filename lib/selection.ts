// What the person is looking at, and how it maps to a URL so every view can be shared.
import { crashesNear, summarize, type Summary } from "./analyze";
import type { National, Place, Spot, StateData, Street } from "./types";

export type Selection =
  | { kind: "us" }
  | { kind: "state"; state: string }
  | { kind: "place"; state: string; placeId: string }
  | { kind: "spot"; state: string; spotId: string }
  | { kind: "street"; state: string; placeId: string; street: string }
  | { kind: "near"; state: string; lat: number; lon: number; r: number };

export function toParams(sel: Selection): string {
  const q = new URLSearchParams();
  switch (sel.kind) {
    case "us":
      break;
    case "state":
      q.set("state", sel.state);
      break;
    case "place":
      q.set("place", sel.placeId);
      break;
    case "spot":
      q.set("spot", sel.spotId);
      break;
    case "street":
      q.set("place", sel.placeId);
      q.set("street", sel.street);
      break;
    case "near":
      q.set("at", `${sel.lat.toFixed(5)},${sel.lon.toFixed(5)}`);
      q.set("r", String(sel.r));
      q.set("state", sel.state);
      break;
  }
  return q.toString();
}

const stateOf = (id: string) => id.split("-")[0].toUpperCase();

export function fromParams(q: URLSearchParams): Selection {
  const spot = q.get("spot");
  if (spot) return { kind: "spot", state: stateOf(spot), spotId: spot };
  const place = q.get("place");
  const street = q.get("street");
  if (place && street) return { kind: "street", state: stateOf(place), placeId: place, street };
  if (place) return { kind: "place", state: stateOf(place), placeId: place };
  const at = q.get("at");
  const st = q.get("state");
  if (at && st) {
    const [lat, lon] = at.split(",").map(Number);
    const r = Math.min(800, Math.max(50, Number(q.get("r")) || 200));
    if (Number.isFinite(lat) && Number.isFinite(lon)) return { kind: "near", state: st.toUpperCase(), lat, lon, r };
  }
  if (st) return { kind: "state", state: st.toUpperCase() };
  return { kind: "us" };
}

export type Resolved = {
  sel: Selection;
  title: string;
  where: string;
  data: StateData;
  idx: number[];
  summary: Summary;
  place?: Place;
  spot?: Spot;
  street?: Street;
  /** map focus */
  center: [number, number];
  zoom?: number;
  bbox?: [number, number, number, number];
};

export function findPlace(d: StateData, placeId: string) {
  return d.places.find((p) => p.id === placeId) ?? d.places.find((p) => p.aliases?.includes(placeId));
}

export function findStreet(place: Place, name: string) {
  const all = [...place.streets, ...(place.moreStreets ?? [])];
  return all.find((s) => s.name === name) ?? all.find((s) => s.aliases?.includes(name));
}

/** Resolve any selection except "us" and "state" (those are summaries, handled by the panel). */
export function resolve(sel: Selection, d: StateData, nat: National): Resolved | null {
  const stateName = d.state.name;
  if (sel.kind === "spot") {
    const spot = d.spots.find((s) => s.id === sel.spotId);
    if (!spot) return null;
    const placeName = spot.place.endsWith(" County") ? "" : spot.place;
    return {
      sel, title: spot.name, where: [spot.place, stateName].filter(Boolean).join(", "),
      data: d, idx: spot.idx, summary: summarize(d, spot.idx, nat, placeName), spot,
      center: [spot.lon, spot.lat], zoom: 16,
    };
  }
  if (sel.kind === "place") {
    const place = findPlace(d, sel.placeId);
    if (!place) return null;
    const idx = placeIdx(d, place);
    return {
      sel, title: place.name, where: stateName, data: d, idx,
      summary: summarize(d, idx, nat, place.kind === "city" ? place.name : ""), place,
      center: place.center, bbox: place.bbox,
    };
  }
  if (sel.kind === "street") {
    const place = findPlace(d, sel.placeId);
    const street = place && findStreet(place, sel.street);
    if (!place || !street) return null;
    const pts = street.idx.map((i) => [d.cols.lon[i], d.cols.lat[i]]).filter((p): p is [number, number] => p[0] != null && p[1] != null);
    const lons = pts.map((p) => p[0]);
    const lats = pts.map((p) => p[1]);
    return {
      sel, title: street.name, where: `${place.name}, ${stateName}`, data: d, idx: street.idx,
      summary: summarize(d, street.idx, nat, place.kind === "city" ? place.name : ""), place, street,
      center: place.center,
      bbox: pts.length ? [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)] : place.bbox,
    };
  }
  if (sel.kind === "near") {
    const idx = crashesNear(d, sel.lat, sel.lon, sel.r);
    const counts = new Map<string, number>();
    for (const i of idx) {
      const c = d.strings[d.cols.city[i]] || d.strings[d.cols.county[i]];
      if (c) counts.set(c, (counts.get(c) ?? 0) + 1);
    }
    const placeName = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
    const streets = new Map<string, number>();
    for (const i of idx) {
      const s = d.strings[d.cols.st1[i]];
      if (s) streets.set(s, (streets.get(s) ?? 0) + 1);
    }
    const top = [...streets.entries()].sort((a, b) => b[1] - a[1]).map((e) => e[0]);
    const title = top.length >= 2 ? `Near ${top[0]} & ${top[1]}` : top.length ? `Near ${top[0]}` : "This area";
    return {
      sel, title, where: [placeName, stateName].filter(Boolean).join(", "), data: d, idx,
      summary: summarize(d, idx, nat, placeName.endsWith(" County") ? "" : placeName),
      center: [sel.lon, sel.lat], zoom: 15.5,
    };
  }
  return null;
}

export function placeIdx(d: StateData, place: Place) {
  const key = place.kind === "city" ? d.cols.city : d.cols.county;
  const target = d.strings.indexOf(place.name);
  const out: number[] = [];
  if (target < 0) return out;
  for (let i = 0; i < key.length; i++) if (key[i] === target) out.push(i);
  return out;
}

/** The point and radius used to look up every reported crash (all-crash layer) for a selection. */
export function crashPointFor(r: Resolved): { lat: number; lon: number; radius: number } | null {
  if (r.sel.kind === "near") return { lat: r.sel.lat, lon: r.sel.lon, radius: r.sel.r };
  if (r.sel.kind === "spot" && r.spot) return { lat: r.spot.lat, lon: r.spot.lon, radius: 200 };
  return null;
}

/** City name for "who can fix it" sentences, or "" for counties. */
export function cityNameOf(r: Resolved) {
  const p = r.where.split(", ")[0] ?? "";
  return r.place?.kind === "city" ? r.place.name : p && !p.endsWith(" County") && p !== r.data.state.name ? p : "";
}
