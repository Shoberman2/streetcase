import type { CrashCell, CrashMeta } from "./crashes";
import type { National, PlaceIndexEntry, StateData } from "./types";

const cache = new Map<string, Promise<unknown>>();

// Match the decoded map cache. Keep indexes and state summaries outside the cell budget.
const cells = new Map<string, Promise<unknown>>();
const cellLimit = 40;

function load<T>(path: string, store = cache): Promise<T> {
  let p = store.get(path) as Promise<T> | undefined;
  if (p && store === cells) {
    cells.delete(path);
    cells.set(path, p);
  }
  if (!p) {
    p = fetch(path).then((r) => {
      if (!r.ok) throw new Error(`Could not load ${path}`);
      return r.json() as Promise<T>;
    });
    p.catch(() => {
      // A failed, evicted request must not delete a newer request for the same cell.
      if (store.get(path) === p) store.delete(path);
    });
    store.set(path, p);
    if (store === cells && cells.size > cellLimit) cells.delete(cells.keys().next().value!);
  }
  return p;
}

export const loadNational = () => load<National>("/data/national.json");
export const loadState = (abbr: string) => load<StateData>(`/data/states/${abbr}.json`);
export const loadPlaces = () => load<PlaceIndexEntry[]>("/data/places.json");
export const loadGrid = () => load<[number, number, number][]>("/data/grid.json");
export const loadSpotIndex = () => load<[number, number, number, string][]>("/data/spots.json");
export const loadCrashMeta = (abbr: string) => load<CrashMeta>(`/data/crashes/${abbr}/meta.json`);
export const loadCrashCell = (abbr: string, key: string) => load<CrashCell>(`/data/crashes/${abbr}/c/${key}.json`, cells);
