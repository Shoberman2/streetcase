import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/PageShell";
import { FALSE_ALARM_RATE, MIN_CRASHES, MIN_LIFT, MIN_SHARE } from "@/lib/chance";
import { getNational } from "@/lib/server-data";

export const metadata: Metadata = {
  title: "How We Count · StreetCase",
  description: "Where StreetCase's numbers come from, how deadly spots and patterns are found, Florida's full crash records, and the limits of the data.",
};

const pct = (n: number) => `${Math.round(n * 100)}%`;

async function facts() {
  "use cache";
  const n = await getNational();
  return { years: n.years, deaths: n.all.deaths, crashes: n.all.crashes, byYear: n.byYear, spots: n.spotCount, built: n.built };
}

export default async function Methodology() {
  const f = await facts();
  const fmt = (x: number) => x.toLocaleString("en-US");
  return (
    <PageShell title="How We Count" intro="Every number on StreetCase comes from public government crash records, processed the same way for every place.">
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
      <h2>Every Reported Crash In Florida</h2>
      <p>
        Deaths are only part of the story, so for Florida StreetCase also shows every crash police reported, including crashes where people were hurt and crashes where no
        one was. The records come from the{" "}
        <a href="https://gis.fdot.gov/arcgis/rest/services/sso/ssogis/FeatureServer">Florida Department of Transportation&apos;s State Safety Office</a>, which publishes the
        crash reports collected by the Florida Department of Highway Safety and Motor Vehicles. StreetCase uses 2014 through 2018, the newest years Florida publishes in
        full: 2,073,194 crashes. Newer Florida crash records are limited to government agencies and their contractors.
      </p>
      <p>
        Each crash is ranked by the most serious injury the officer recorded: killed, serious (incapacitating) injury, minor injury, possible injury, or no one hurt. Deaths that
        were not caused by the crash, such as a medical emergency, are counted as crashes with no one hurt. Patterns in these crashes are compared with all Florida crashes in
        the same mix of urban and rural areas. Florida left the urban or rural field blank on about six in ten crashes, mostly on local streets; those take the most common value of
        the coded crashes within the same few kilometers.
      </p>
      <p>
        These crash dots appear on the map once you zoom in to street level, in light red when someone was hurt and grey when no one was. The two sources cover different years,
        so a spot can show crashes from 2014 to 2018 and no deaths from {f.years[0]} to {f.years[f.years.length - 1]}, or the other way round.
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
        head-on and side-impact crashes, and who died. It compares those shares with fatal crashes nationwide, urban crashes with urban ones and rural with rural, in the same mix as the place.
      </p>
      <p>
        A factor is called a pattern only when it passes three checks: there are at least {MIN_CRASHES} crashes to judge, it shows up in at least {pct(MIN_SHARE)} of them and at least{" "}
        {pct(MIN_LIFT - 1)} more often than nationally, and chance is an unlikely explanation. For that last check we use an exact binomial test, made stricter because many
        factors are checked at once. The limit is set so that at most {pct(FALSE_ALARM_RATE)} of random groups of crashes would show any pattern. Shares of people killed are shown as shares of deaths, but tested on crashes, so one crash that kills several people counts once.
      </p>
      <p>
        Most deadly spots have three or four fatal crashes, and that is too few to tell. For those, StreetCase lists what the reports have in common as plain counts, says they are not
        a pattern, and suggests no specific fix. A spot can still be dangerous without a pattern in its deaths.
      </p>
      <h2>Who Runs The Road</h2>
      <p>
        Each FARS crash records the agency that owns the road. When at least half the crashes at a spot are on roads run by one kind of agency (state, county, city or town),
        StreetCase names it. Otherwise it says the owner is unclear.
      </p>
      <h2>Fixes</h2>
      <p>
        Fixes come from the Federal Highway Administration&apos;s Proven Safety Countermeasures. Most patterns map to the countermeasures FHWA describes for them, and we quote
        FHWA&apos;s study figures with links to the source. StreetCase suggests a fix only when a pattern has a countermeasure that matches it. Motorcycle, drinking and hit-and-run patterns have none here. Those figures describe results at other sites; a traffic engineer has to judge what fits a given street.
      </p>
      <h2>Limits</h2>
      <ul>
        <li>Outside Florida, deaths only. Serious injuries, which are far more common, are not in FARS.</li>
        <li>Florida&apos;s full crash records stop at 2018, and only crashes that police reported are in them. Minor crashes often go unreported.</li>
        <li>805 crashes (0.43%) have no usable location. They are left off the map but kept in each state&apos;s totals.</li>
        <li>City names come from police reports, which spell some towns more than one way. Saint Louis and St. Louis count as one city here, as do McCarr and Mc Carr. New York City is built from its five borough counties.</li>
        <li>No population or traffic volumes, so StreetCase compares counts, not rates.</li>
        <li>Speeding and drinking are what police reported at the scene, which undercounts both.</li>
      </ul>
      <p>The full pipeline is open. See <Link href="/developers">For developers</Link>.</p>
    </PageShell>
  );
}
