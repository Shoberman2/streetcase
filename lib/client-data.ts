import type { CrashCell, CrashMeta } from "./crashes";
import type { National, PlaceIndexEntry, StateData } from "./types";

const cache = new Map<string, Promise<unknown>>();

function load<T>(path: string): Promise<T> {
  let p = cache.get(path) as Promise<T> | undefined;
  if (!p) {
    p = fetch(path).then((r) => {
      if (!r.ok) throw new Error(`Could not load ${path}`);
      return r.json() as Promise<T>;
    });
    p.catch(() => cache.delete(path));
    cache.set(path, p);
  }
  return p;
}

export const loadNational = () => load<National>("/data/national.json");
export const loadState = (abbr: string) => load<StateData>(`/data/states/${abbr}.json`);
export const loadPlaces = () => load<PlaceIndexEntry[]>("/data/places.json");
export const loadGrid = () => load<[number, number, number][]>("/data/grid.json");
export const loadSpotIndex = () => load<[number, number, number, string][]>("/data/spots.json");
export const loadCrashMeta = (abbr: string) => load<CrashMeta>(`/data/crashes/${abbr}/meta.json`);
export const loadCrashCell = (abbr: string, key: string) => load<CrashCell>(`/data/crashes/${abbr}/c/${key}.json`);
