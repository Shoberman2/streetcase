import type { Metadata } from "next";
import { Suspense } from "react";
import { MapApp } from "@/components/MapApp";

export const metadata: Metadata = {
  title: "Map · StreetCase",
  description: "Every US traffic death from 2020 to 2024 on one map, with the deadliest spots and streets in every city and county.",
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
