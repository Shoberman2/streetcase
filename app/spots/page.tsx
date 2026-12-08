import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/PageShell";
import { getNational } from "@/lib/server-data";

export const metadata: Metadata = {
  title: "Deadliest Spots In America · StreetCase",
  description: "The intersections and short stretches of US city streets with the most traffic deaths, 2020 to 2024.",
};

async function spots() {
  "use cache";
  const nat = await getNational();
  const names = Object.fromEntries(nat.states.map((s) => [s.abbr, s.name]));
  return {
    years: nat.years,
    count: nat.spotCount,
    streets: nat.topSpots.filter((s) => !s.highway).slice(0, 30).map((s) => ({ ...s, stateName: names[s.state] })),
    highways: nat.topSpots.filter((s) => s.highway).slice(0, 10).map((s) => ({ ...s, stateName: names[s.state] })),
  };
}

export default async function SpotsPage() {
  const d = await spots();
  const years = `${d.years[0]} to ${d.years[d.years.length - 1]}`;
  return (
    <PageShell
      title="Deadliest Spots In America"
      intro={<>Places where three or more fatal crashes happened within 200 meters, {years}. There are {d.count.toLocaleString("en-US")} of them. These are the worst on city streets.</>}
    >
      <ul className="spot-list">
        {d.streets.map((s) => (
          <li key={s.id}>
            <Link href={`/map?spot=${s.id}`}>
              <span className="row-title">{s.name}</span>
              <span className="row-meta">{s.place}, {s.stateName} · <span className="num">{s.deaths}</span> deaths in {s.crashes} crashes{s.ped ? ` · ${s.ped} walking` : ""}{s.bike ? ` · ${s.bike} on bikes` : ""}</span>
            </Link>
          </li>
        ))}
      </ul>
      <h2>On Highways</h2>
      <p>Freeways and interstates are run by state transportation departments and need different fixes, so we list them apart.</p>
      <ul className="spot-list">
        {d.highways.map((s) => (
          <li key={s.id}>
            <Link href={`/map?spot=${s.id}`}>
              <span className="row-title">{s.name}</span>
              <span className="row-meta">{s.place}, {s.stateName} · <span className="num">{s.deaths}</span> deaths in {s.crashes} crashes</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="muted">Ties are ordered by number of crashes. A spot is a circle about two city blocks across, so long dangerous corridors show up as several spots. <Link href="/methodology">How we count</Link></p>
    </PageShell>
  );
}
