import type { Metadata } from "next";
import { Suspense } from "react";
import { BriefApp } from "@/components/BriefApp";

export const metadata: Metadata = {
  title: "Brief · StreetCase",
  description: "Print a street safety brief with crash records, the agency responsible for the road and evidence for possible fixes.",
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
