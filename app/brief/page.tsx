import type { Metadata } from "next";
import { Suspense } from "react";
import { BriefApp } from "@/components/BriefApp";

export const metadata: Metadata = {
  title: "Brief · StreetCase",
  description: "A one-page brief on a deadly street, with every fatal crash, the pattern, who runs the road and fixes that have worked.",
};

export default function BriefPage() {
  return (
    <main>
      <Suspense fallback={null}>
        <BriefApp />
      </Suspense>
    </main>
  );
}
