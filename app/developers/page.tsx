import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";

export const metadata: Metadata = {
  title: "For Developers · StreetCase",
  description: "Download StreetCase's open data: every US traffic death 2020 to 2024, deadly spots and street rankings, as JSON and CSV.",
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
      <h2>Rebuild It</h2>
      <p>The pipeline is one standard-library Python script. Download the FARS national CSV files for each year into a folder per year, then run:</p>
      <pre><code>python3 pipeline/build.py --raw ./rawdata --out public/data --years 2020-2024</code></pre>
      <p>
        The code, including the site, is on <a href={REPO}>GitHub</a> under the MIT license. The data files are released into the public domain (CC0), like the federal data
        they come from. Please credit NHTSA FARS as the source.
      </p>
    </PageShell>
  );
}
