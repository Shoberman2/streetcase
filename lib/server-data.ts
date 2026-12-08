import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { hasAllCrashes, type CrashCell, type CrashMeta } from "./crashes";
import type { National, PlaceIndexEntry, StateData } from "./types";

const cache = new Map<string, Promise<unknown>>();

function read<T>(rel: string): Promise<T> {
  let p = cache.get(rel) as Promise<T> | undefined;
  if (!p) {
    p = readFile(path.join(process.cwd(), "public", "data", rel), "utf8").then((t) => JSON.parse(t) as T);
    p.catch(() => cache.delete(rel));
    cache.set(rel, p);
    // crash cells are many and small: keep memory bounded by dropping the oldest entries
    while (cache.size > 300) cache.delete(cache.keys().next().value!);
  }
  return p;
}

export const getNational = () => read<National>("national.json");
export const getPlaces = () => read<PlaceIndexEntry[]>("places.json");
export function getState(abbr: string) {
  if (!/^[A-Z]{2}$/.test(abbr)) return Promise.reject(new Error("bad state"));
  return read<StateData>(`states/${abbr}.json`);
}
export function getCrashMeta(abbr: string) {
  if (!hasAllCrashes(abbr)) return Promise.reject(new Error("no crash layer"));
  return read<CrashMeta>(`crashes/${abbr}/meta.json`);
}
export function getCrashCell(abbr: string, key: string) {
  if (!hasAllCrashes(abbr) || !/^-?\d+_-?\d+$/.test(key)) return Promise.reject(new Error("bad cell"));
  return read<CrashCell>(`crashes/${abbr}/c/${key}.json`);
}
