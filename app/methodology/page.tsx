import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/PageShell";
import { getNational } from "@/lib/server-data";

export const metadata: Metadata = {
  title: "How We Count · StreetCase",
  description: "Where StreetCase's numbers come from, how deadly spots and patterns are found, and the limits of the data.",
};

async function facts() {
  "use cache";
  const n = await getNational();
  return { years: n.years, deaths: n.all.deaths, crashes: n.all.crashes, byYear: n.byYear, spots: n.spotCount, built: n.built };
}

export default async function Methodology() {
  const f = await facts();
  const fmt = (x: number) => x.toLocaleString("en-US");
  return (
    <PageShell title="How We Count" intro="Every number on StreetCase comes from one public source, processed the same way for every place.">
      <h2>The Source</h2>
      <p>
        The <a href="https://www.nhtsa.gov/research-data/fatality-analysis-reporting-system-fars">Fatality Analysis Reporting System</a> (FARS), run by the National Highway
        Traffic Safety Administration, records every crash on a public road in the 50 states and Washington, DC in which someone died within 30 days. StreetCase uses the
        national files for {f.years[0]} through {f.years[f.years.length - 1]}: {fmt(f.crashes)} fatal crashes and {fmt(f.deaths)} deaths.
      </p>
      <table>
        <thead><tr><th>Year</th><th>Deaths</th><th>People walking killed</th></tr></thead>
        <tbody>
          {Object.entries(f.byYear).map(([y, v]) => (
            <tr key={y}><td>{y}</td><td className="num">{fmt(v.deaths)}</td><td className="num">{fmt(v.pedDeaths)}</td></tr>
          ))}
        </tbody>
      </table>
      <p>
        NHTSA revises recent years as late reports arrive, so its published totals can differ slightly from these. We use the files NHTSA published as of{" "}
        {new Date(f.built + "T12:00:00").toLocaleDateString("en-US", { month: "long", year: "numeric" })}.
      </p>
      <h2>Deadly Spots</h2>
      <p>
        A deadly spot is a circle with a 200 meter radius (about two city blocks in each direction) that holds at least three fatal crashes. We find them by repeatedly taking
        the circle with the most crashes not already counted, so no crash belongs to two spots. There are {fmt(f.spots)} of them. Spots are ranked by deaths, then by
        crashes. Each is named after the streets most often listed in its crash reports.
      </p>
      <h2>Streets</h2>
      <p>
        Street totals add up every death on that street inside a city or county. Police reports name streets in different ways (Broad St, SR-611, N Broad St), so we merge
        names that the reports themselves link, and directions of the same street (E and W Thomas Rd). Some merging errors remain. Longer streets collect more deaths, so
        compare spots, not streets, when you want like with like.
      </p>
      <h2>Patterns</h2>
      <p>
        For any spot, street or place, StreetCase counts crashes with each factor police record: darkness and lighting, intersection or not, speeding, drinking, hit and run,
        head-on and side-impact crashes, and who died. It compares those shares with all urban or all rural fatal crashes nationwide, whichever the place is. For small spots it
        reports factors present in at least 40% of crashes and at least as common as nationally; for big areas, factors at least 20% more common than nationally.
      </p>
      <h2>Who Runs The Road</h2>
      <p>
        Each FARS crash records the agency that owns the road. When at least half the crashes at a spot are on roads run by one kind of agency (state, county, city or town),
        StreetCase names it. Otherwise it says the owner is unclear.
      </p>
      <h2>Fixes</h2>
      <p>
        Fixes come from the Federal Highway Administration&apos;s Proven Safety Countermeasures. Each pattern maps to the countermeasures FHWA describes for it, and we quote
        FHWA&apos;s study figures with links to the source. Those figures describe results at other sites; a traffic engineer has to judge what fits a given street.
      </p>
      <h2>Limits</h2>
      <ul>
        <li>Deaths only. Serious injuries, which are far more common, are not in FARS.</li>
        <li>805 crashes (0.43%) have no usable location. They are left off the map but kept in each state&apos;s totals.</li>
        <li>City names come from police reports and are not always consistent. New York City is built from its five borough counties.</li>
        <li>No population or traffic volumes, so StreetCase compares counts, not rates.</li>
        <li>Speeding and drinking are what police reported at the scene, which undercounts both.</li>
      </ul>
      <p>The full pipeline is open. See <Link href="/developers">For developers</Link>.</p>
    </PageShell>
  );
}
