import type { Metadata } from "next";
import { Suspense } from "react";
import { MapApp } from "@/components/MapApp";

export const metadata: Metadata = {
  title: "Map · StreetCase",
  description: "Explore fatal US crashes with known locations from 2020 to 2024. Find dangerous streets and intersections by city or county.",
};

export default function MapPage() {
  return (
    <main>
      <Suspense fallback={<div style={{ height: "calc(100svh - var(--nav-h))" }} />}>
        <MapApp />
      </Suspense>
    </main>
  );
}
