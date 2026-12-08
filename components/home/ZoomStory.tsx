"use client";
import type { Map as MLMap } from "maplibre-gl";
import { useEffect, useRef } from "react";
import { CrashMap } from "@/components/CrashMap";
import type { StateSummary } from "@/lib/types";
import { useInView } from "./Reveal";

// Explains "from the whole country down to one corner": flies from the US to a real deadly spot
// the first time the section scrolls into view. With reduced motion it starts at the spot.
export function ZoomStory({ states, to }: { states: StateSummary[]; to: { lon: number; lat: number } }) {
  const [ref, inView] = useInView<HTMLDivElement>(0.45);
  const map = useRef<MLMap | null>(null);
  const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => {
    if (inView && map.current && !reduce) map.current.flyTo({ center: [to.lon, to.lat], zoom: 15.6, speed: 0.55, curve: 1.6, essential: true });
  }, [inView, to, reduce]);
  return (
    <div ref={ref} className="zoom-story">
      <CrashMap
        states={states}
        interactive={false}
        initial={reduce ? { center: [to.lon, to.lat], zoom: 15.6 } : { center: [-96.5, 38.6], zoom: 3.4 }}
        onReady={(m) => {
          map.current = m;
          if (inView && !reduce) m.flyTo({ center: [to.lon, to.lat], zoom: 15.6, speed: 0.55, curve: 1.6, essential: true });
        }}
      />
    </div>
  );
}
