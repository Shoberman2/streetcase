import "./home.css";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { crashDate, crashSentence } from "@/lib/analyze";
import { resolve } from "@/lib/selection";
import { getNational, getState } from "@/lib/server-data";
import { HeroMap } from "./HeroMap";
import { HomeSearch } from "./HomeSearch";
import { Reveal } from "./Reveal";
import { ZoomStory } from "./ZoomStory";


export const FAQ = [
  {
    q: "Where does the data come from?",
    a: "From the Fatality Analysis Reporting System (FARS), run by the National Highway Traffic Safety Administration. It records every traffic death on a public road in all 50 states and Washington, DC, with the location, time, lighting, who died and what the police reported.",
  },
  {
    q: "Why does it only show deaths?",
    a: "FARS is the only crash record kept the same way in every state. Injury crashes are kept by each state and city in different formats, and many are not public. So the real toll on any street is higher than what you see here.",
  },
  {
    q: "Where does the AI come in?",
    a: "The deadly spots and patterns are found by plain statistics on the crash records, so the same data always gives the same answer. The assistant in the corner uses an AI model to answer questions, but it can only quote numbers it pulls from the same records.",
  },
  {
    q: "How do I know who can fix a street?",
    a: "Each crash report says which agency runs the road: the state, the county or the city. StreetCase tells you which one it is for each spot and addresses your brief to them.",
  },
  {
    q: "How current is it?",
    a: "It covers 2020 through 2024, the latest full year NHTSA has released. A new year usually comes out at the end of the following year, and we add it then.",
  },
  {
    q: "Is it free to use?",
    a: "Yes. The site, the data files and the code that builds them are free and open. Advocates, reporters and city staff can download everything from the For developers page.",
  },
];

const EXAMPLE_SPOT = "NM-1";

// Everything the home page needs, read once at build time from the data files.
async function homeData() {
  "use cache";
  const nat = await getNational();
  // The example has to be a spot whose patterns beat chance (tests/patterns.test.ts checks this one still does).
  const d = await getState(EXAMPLE_SPOT.split("-")[0]);
  const r = resolve({ kind: "spot", state: d.state.abbr, spotId: EXAMPLE_SPOT }, d, nat)!;
  const { list, ...summary } = r.summary;
  return {
    nat: { states: nat.states, years: nat.years, all: { deaths: nat.all.deaths } },
    ex: { title: r.title, city: r.spot!.place, where: r.where, spot: { lon: r.spot!.lon, lat: r.spot!.lat } },
    s: { ...summary, list: list.slice(0, 4) },
  };
}

export async function Home() {
  const { nat, ex, s } = await homeData();
  const years = `${nat.years[0]} to ${nat.years[nat.years.length - 1]}`;

  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };

  return (
    <main className="home">
      <section className="hero hero-map">
        <div className="hero-bg" aria-hidden="true"><HeroMap states={nat.states} /></div>
        <div className="hero-scrim" aria-hidden="true" />
        <div className="hero-inner">
          <h1>Find The Deadliest Streets Near You</h1>
          <p className="hero-sub">Explore fatal crashes on US roads from {years}, down to the intersection.</p>
          <div className="hero-search"><HomeSearch states={nat.states} /></div>
        </div>
      </section>

      <section className="section">
        <div className="wrap center">
          <Reveal><h2>From the Country to One Intersection</h2></Reveal>
          <Reveal delay={80}><p className="statement">Zoom in to see where fatal crashes happened. Crashes without a known location still count in the national totals.</p></Reveal>
        </div>
        <div className="wrap">
          <Reveal delay={120}><ZoomStory states={nat.states} to={{ lon: ex.spot!.lon, lat: ex.spot!.lat }} /></Reveal>
          <p className="caption">{ex.title}, {ex.city}. {s.deaths} people killed, {years}.</p>
        </div>
        <div className="center"><Link href="/map" className="btn btn-ghost">Open the map</Link></div>
      </section>

      <section className="section section-dim">
        <div className="wrap split">
          <div>
            <Reveal><h2>See Why It Keeps Happening</h2></Reveal>
            <Reveal delay={80}><p className="statement left">Each spot is compared with similar places nationwide, so what&apos;s unusual stands out: darkness, speed, people crossing far from a light.</p></Reveal>
          </div>
          <div className="pattern-card">
            <p className="pc-title">{ex.title}</p>
            <p className="pc-where">{ex.city} · {years}</p>
            <ul>
              {s.patterns.slice(0, 3).map((p, i) => (
                <Reveal key={p.id} delay={200 + i * 260}><li>{p.sentence}</li></Reveal>
              ))}
            </ul>
            <Reveal delay={1000}><p className="pc-owner">{s.owner?.sentence}</p></Reveal>
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap center">
          <Reveal><h2>Bring It To City Hall</h2></Reveal>
          <Reveal delay={80}><p className="statement">The brief shows crash patterns, who runs the road and which fixes have federal evidence behind them. Print it, email it or read it into the record.</p></Reveal>
        </div>
        <Reveal delay={150} className="brief-preview-wrap">
          <div className="brief-preview" aria-label="Example brief">
            <p className="bp-head">StreetCase · Street safety brief</p>
            <p className="bp-title">{s.deaths} People Killed At {ex.title}</p>
            <p className="bp-where">{ex.where} · {years}</p>
            <p className="bp-to">To: {s.owner?.who}</p>
            <p className="bp-h">The Pattern</p>
            <ul>{s.patterns.slice(0, 3).map((p) => <li key={p.id}>{p.sentence}</li>)}</ul>
            <p className="bp-h">Fixes With A Track Record</p>
            <ul>{s.fixes.map((f) => <li key={f.cm.id}><strong>{f.cm.name}.</strong> {f.cm.figure}.</li>)}</ul>
            <p className="bp-h">Every Fatal Crash</p>
            <ul className="bp-crashes">
              {s.list.map((c) => <li key={c.i}>{crashDate(c)} · {crashSentence(c).killed.replace(/^Killed /, "")}</li>)}
              {s.crashes > s.list.length && <li>And {s.crashes - s.list.length} more in the full brief</li>}
            </ul>
          </div>
        </Reveal>
        <div className="center" style={{ marginTop: 40 }}><Link href={`/brief?spot=${EXAMPLE_SPOT}`} className="btn btn-ghost">See this brief</Link></div>
      </section>

      <section className="section section-dim">
        <div className="wrap">
          <h2 className="center" style={{ marginBottom: 48 }}>Questions</h2>
          <div className="faq">
            {FAQ.map((f) => (
              <details key={f.q}>
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd) }} />
      </section>

      <section className="cta-band">
        <h2>Start With Your Street</h2>
        <p>Every city and county in the country is on the map.</p>
        <Link href="/map?find=1" className="btn btn-primary">Find my street</Link>
      </section>
      <Footer />
    </main>
  );
}
