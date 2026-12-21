import type { Metadata } from "next";
import { PageShell } from "@/components/PageShell";

export const metadata: Metadata = {
  title: "About · StreetCase",
  description: "StreetCase is a free, open project that turns federal crash records into maps and briefs residents can take to their officials.",
};

export default function About() {
  return (
    <PageShell title="About StreetCase" intro="Free, open and independent.">
      <p>
        About 40,000 people die on American roads every year, and the deaths cluster. In five years, more than 3,000 places saw three or more fatal crashes within two
        blocks. The records that show this are public, but they sit in federal spreadsheets that few people ever open.
      </p>
      <p>
        StreetCase turns those records into something a neighbor can use: a map of fatal crashes with known locations, a summary of patterns in the crashes, and a printable brief
        that you can send to the agency that can fix it. Officials respond to evidence and to persistence. This gives residents the first and makes the second easier.
      </p>
      <p>
        StreetCase is not affiliated with any government agency, advocacy group or company. It has no ads and does not sell data. The code and the data are open for anyone to
        check or reuse.
      </p>
      <h2 id="contact">Contact</h2>
      <p>
        Found a mistake in a street name or a spot? Have a story about a street that changed? Open an issue on{" "}
        <a href="https://github.com/Shoberman2/streetcase/issues">GitHub</a>. Corrections go into the next data build.
      </p>
    </PageShell>
  );
}
