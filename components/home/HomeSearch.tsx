"use client";
import { useRouter } from "next/navigation";
import { Search, type SearchPick } from "@/components/Search";
import type { StateSummary } from "@/lib/types";
import { track } from "@/lib/track";

export function HomeSearch({ states }: { states: StateSummary[] }) {
  const router = useRouter();
  function pick(p: SearchPick) {
    track("search", { kind: p.kind, from: "home" });
    if (p.kind === "state") router.push(`/map?state=${p.state}`);
    else if (p.kind === "place") router.push(`/map?place=${encodeURIComponent(p.placeId)}`);
    else {
      const s = states.find((s) => p.lon >= s.bbox[0] && p.lon <= s.bbox[2] && p.lat >= s.bbox[1] && p.lat <= s.bbox[3]);
      if (s) router.push(`/map?at=${p.lat.toFixed(5)},${p.lon.toFixed(5)}&r=500&state=${s.abbr}`);
    }
  }
  return <Search states={states} onPick={pick} size="large" placeholder="Your city, county or state" />;
}
