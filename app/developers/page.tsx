import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";

export const metadata: Metadata = {
  title: "For Developers · StreetCase",
  description: "Download StreetCase's open data: every US traffic death 2020 to 2024, every reported Florida crash 2014 to 2018, deadly spots and street rankings, as JSON and CSV.",
};

const REPO = "https://github.com/Shoberman2/streetcase";

export default function Developers() {
  return (
    <PageShell title="For Developers" intro="Everything behind the map is free to download, reuse and rebuild.">
      <h2>Download</h2>
      <table>
        <thead><tr><th>File</th><th>What&apos;s in it</th></tr></thead>
        <tbody>
          <tr><td><a href="/data/spots.csv">spots.csv</a></td><td>All deadly spots: name, place, state, location, crashes, deaths, people walking and biking killed, rank.</td></tr>
          <tr><td><a href="/data/places.csv">places.csv</a></td><td>Every city and county with at least one death: deaths, people walking and biking killed, center and bounds.</td></tr>
          <tr><td><a href="/data/national.json">national.json</a></td><td>US totals by year, national pattern baselines, state summaries and the top 50 spots.</td></tr>
          <tr><td><code>/data/states/XX.json</code></td><td>Every fatal crash in one state (for example <a href="/data/states/OH.json">OH.json</a>), stored by column, plus its spots and places with street rankings.</td></tr>
          <tr><td><a href="/data/grid.json">grid.json</a></td><td>Deaths summed on a 0.1 degree grid, for heat maps.</td></tr>
          <tr><td><a href="/data/crashes/FL/meta.json">crashes/FL/meta.json</a></td><td>Every reported Florida crash, 2014 to 2018: totals, Florida pattern baselines and the index of cell files.</td></tr>
          <tr><td><code>/data/crashes/FL/c/Y_X.json</code></td><td>The crashes in one 0.05 degree cell, where Y and X are latitude and longitude divided by 0.05 and rounded down.</td></tr>
        </tbody>
      </table>
      <h2>State Files</h2>
      <p>
        Each state file has <code>cols</code>, a set of equal-length arrays, one entry per fatal crash: <code>lat</code>, <code>lon</code>, <code>y</code> (year),{" "}
        <code>m</code>, <code>d</code>, <code>w</code> (day of week, 1 is Sunday), <code>h</code> (hour), <code>k</code> (deaths), <code>ped</code>, <code>bike</code>,{" "}
        <code>moto</code>, <code>f</code> (flags), <code>own</code> (road owner), <code>fs</code> (road class) and string-table indexes for the street, cross street, city and
        county. Flags are bits: 1 dark, 2 dark without street lights, 4 intersection, 8 speeding, 16 drinking, 32 hit and run, 64 pedestrian killed midblock, 128 pedestrian
        walking along the road, 256 head-on, 512 side impact, 1024 rear end, 2048 single vehicle, 4096 urban, 8192 work zone, 16384 someone under 16 killed, 32768 pedestrian
        65 or older killed, 65536 pedestrian killed with a marked crosswalk present. Road owner: 1 state, 2 county, 3 city, 4 town or township, 5 other local, 6 federal or
        tribal, 7 private, 0 unknown.
      </p>
      <h2>Florida Crash Files</h2>
      <p>
        Each cell file has <code>y</code> and <code>x</code> (the cell&apos;s south-west corner), a <code>strings</code> table and equal-length arrays, one entry per crash,
        sorted most serious first: <code>la</code> and <code>lo</code> (offset from the corner in 0.00001 degrees), <code>d</code> (days since January 1, 2014),{" "}
        <code>h</code> (hour), <code>s</code> (most serious injury: 5 killed, 4 serious, 3 minor, 2 possible, 1 none, 0 not recorded), <code>i</code> (people hurt),{" "}
        <code>si</code> (seriously hurt), <code>k</code> (killed), <code>f</code> (flags), <code>rd</code> (road owner: 1 state, 2 county, 3 city, 0 other) and string indexes{" "}
        <code>on</code>, <code>at</code> and <code>co</code> (street, cross street, county). Flags are bits: 1 someone walking, 2 someone on a bike, 4 motorcycle, 8
        intersection, 16 dark, 32 dark without street lights, 64 speeding, 128 aggressive driving, 256 impaired driver, 512 distracted driver, 1024 lane departure, 2048 wrong
        way, 4096 urban, 8192 side impact, 16384 rear end, 32768 head-on.
      </p>
      <h2>Rebuild It</h2>
      <p>The pipeline is one standard-library Python script. Download the FARS national CSV files for each year into a folder per year, then run:</p>
      <pre><code>python3 pipeline/build.py --raw ./rawdata --out public/data --years 2020-2024</code></pre>
      <p>For Florida&apos;s full crash records, download them from FDOT and build the cell files:</p>
      <pre><code>python3 pipeline/fetch_fdot.py --out ./rawdata/fdot --years 2014-2018{"\n"}python3 pipeline/build_crashes.py --raw ./rawdata/fdot --out public/data/crashes/FL --years 2014-2018</code></pre>
      <p>
        The code, including the site, is on <a href={REPO}>GitHub</a> under the MIT license. The data files are released into the public domain (CC0), like the federal data
        they come from. Please credit NHTSA FARS as the source.
      </p>
      <p>
        The Florida crash files are derived from the Florida Department of Transportation&apos;s public crash data, which FDOT provides as is, with no warranty. They are not
        part of the public domain dedication: credit FDOT and the Florida Department of Highway Safety and Motor Vehicles, and check FDOT&apos;s terms before reuse.
      </p>
    </PageShell>
  );
}
