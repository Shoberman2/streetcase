import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/PageShell";

export const metadata: Metadata = {
  title: "How It Works · StreetCase",
  description: "How to find a deadly street, understand why people die there and get the people in charge to fix it.",
};

export default function HowItWorks() {
  return (
    <PageShell title="How It Works" intro="From a dot on a map to a fix on the ground.">
      <h2>Find The Spot</h2>
      <p>
        Search your city or county, or press Use my location. Red dots are people killed while walking or on a bike; black dots are people killed in a vehicle. Red rings mark
        deadly spots, where three or more fatal crashes happened within about two city blocks. Click any dot or any point on a street to see nearby deaths with a recorded location.
      </p>
      <h2>See The Pattern</h2>
      <p>
        StreetCase compares the crashes at a spot with similar places across the country. If most deaths happened after dark, or people were hit crossing far from a signal,
        it says so in plain words, with the counts. Nothing is guessed: each sentence is a count from the police crash reports.
      </p>
      <h2>Know Who Decides</h2>
      <p>
        Every crash report records which agency runs the road. A state highway through your town is the state transportation department&apos;s call, even if it looks like a
        city street. A city street is the city council&apos;s and the mayor&apos;s. StreetCase tells you which it is, so your request lands on the right desk.
      </p>
      <h2>Ask For Fixes That Work</h2>
      <p>
        The fixes come from the Federal Highway Administration&apos;s list of Proven Safety Countermeasures, matched to the pattern at the spot. Each comes with the study
        result and a link to the federal source, so no one can wave it away as a wish list.
      </p>
      <h2>Send The Brief</h2>
      <p>Press Make the brief on any spot or street. You get a printable brief with the facts, the pattern, who decides, your ask and the crash records. Then:</p>
      <ul>
        <li>Email it to your council member, county commissioner or state legislator, with the map link.</li>
        <li>Print copies and read your ask during public comment at a council or transportation committee meeting. It becomes part of the public record.</li>
        <li>For state roads, send it to the state transportation department and copy your state legislators. They control the budget.</li>
        <li>Share it with neighbors, your neighborhood association and local reporters. A request with many names behind it moves faster.</li>
        <li>Ask for a written answer and a date. If nothing happens, follow up at the next meeting with the same page.</li>
      </ul>
      <h2>Ask The Assistant</h2>
      <p>
        The round button in the corner answers questions like &quot;What&apos;s the deadliest street in Tucson?&quot; or &quot;Who do I contact about this road?&quot; It looks
        up the same crash records the map uses and links you to what it found. See <Link href="/methodology">how we count</Link> for the limits of the data.
      </p>
    </PageShell>
  );
}
