"use client";
import { CrashMap } from "@/components/CrashMap";
import type { StateSummary } from "@/lib/types";

const zoomFor = (w: number) => (w < 700 ? 2.6 : w < 1100 ? 3.3 : 3.9);

// The national heat map as a still background: every US traffic death, 2020 to 2024.
export function HeroMap({ states }: { states: StateSummary[] }) {
  return <CrashMap states={states} interactive={false} showSpots={false} initial={{ center: [-96.5, 38.2], zoom: zoomFor }} />;
}
