"use client";
import { CrashMap } from "@/components/CrashMap";
import type { StateSummary } from "@/lib/types";

// Fit the lower 48 (about 62 degrees of longitude) across the width; MapLibre tiles are 512px.
const zoomFor = (w: number) => Math.min(3.9, Math.max(1.6, Math.log2((w * 360) / (512 * 62))));

// The national heat map as a still background: every US traffic death, 2020 to 2024.
export function HeroMap({ states }: { states: StateSummary[] }) {
  return <CrashMap states={states} interactive={false} showSpots={false} initial={{ center: [-96.5, 38.2], zoom: zoomFor }} />;
}
