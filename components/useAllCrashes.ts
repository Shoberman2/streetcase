"use client";
import { useEffect, useState } from "react";
import { loadCrashCell, loadCrashMeta } from "@/lib/client-data";
import { crashesAround, hasAllCrashes, summarizeCrashes, type CrashSummary } from "@/lib/crashes";

export type AllCrashesState = { status: "none" } | { status: "loading" } | { status: "error" } | { status: "ready"; summary: CrashSummary };

/** Every reported crash within r meters of a point, for states with an all-crash layer. */
export function useAllCrashes(state: string | undefined, lat: number | undefined, lon: number | undefined, r: number, placeName = "") {
  const key = hasAllCrashes(state) && lat != null && lon != null ? `${state}|${lat.toFixed(5)}|${lon.toFixed(5)}|${r}|${placeName}` : "";
  const [result, setResult] = useState<{ key: string; value: AllCrashesState }>({ key: "", value: { status: "none" } });

  useEffect(() => {
    if (!key || !state || lat == null || lon == null) return;
    let cancelled = false;
    (async () => {
      try {
        const meta = await loadCrashMeta(state);
        const list = await crashesAround(meta, (k) => loadCrashCell(state, k), lat, lon, r);
        if (!cancelled) setResult({ key, value: { status: "ready", summary: summarizeCrashes(list, meta, placeName) } });
      } catch {
        if (!cancelled) setResult({ key, value: { status: "error" } });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key, state, lat, lon, r, placeName]);

  if (!key) return { status: "none" } as AllCrashesState;
  return result.key === key ? result.value : ({ status: "loading" } as AllCrashesState);
}
