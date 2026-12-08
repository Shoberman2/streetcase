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

const fmt = (n: number) => n.toLocaleString("en-US");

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

// Everything the home page needs, read once at build time from the data files.
async function homeData() {
  "use cache";
  const nat = await getNational();
  const pa = await getState("PA");
  const r = resolve({ kind: "spot", state: "PA", spotId: "PA-1" }, pa, nat)!;
  const { list, ...summary } = r.summary;
  return {
    nat: { states: nat.states, years: nat.years, all: { deaths: nat.all.deaths } },
    ex: { title: r.title, spot: { lon: r.spot!.lon, lat: r.spot!.lat } },
    s: { ...summary, list: list.slice(0, 4) },
  };
}

export async function Home({ variant }: { variant: "a" | "b" | "c" }) {
  const { nat, ex, s } = await homeData();
  const years = `${nat.years[0]} to ${nat.years[nat.years.length - 1]}`;

  const faqLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };

  return (
    <main className={`home home-${variant}`}>
      {variant === "a" && (
        <section className="hero hero-map">
          <div className="hero-bg" aria-hidden="true"><HeroMap states={nat.states} /></div>
          <div className="hero-scrim" aria-hidden="true" />
          <div className="hero-inner">
            <h1>Find The Deadliest Streets Near You</h1>
            <p className="hero-sub">Every traffic death in America from {years}, mapped down to the corner.</p>
            <div className="hero-search"><HomeSearch states={nat.states} /></div>
          </div>
        </section>
      )}
      {variant === "b" && (
        <section className="hero hero-number">
          <div className="hero-inner">
            <h1><span className="num">{fmt(nat.all.deaths)}</span> Lives Lost On American Streets</h1>
            <p className="hero-sub">Find where it happens in your city, and why.</p>
            <div className="hero-search"><HomeSearch states={nat.states} /></div>
          </div>
          <div className="hero-media" aria-label={`Heat map of ${fmt(nat.all.deaths)} US traffic deaths, ${years}`}>
            <HeroMap states={nat.states} />
          </div>
        </section>
      )}
      {variant === "c" && (
        <section className="hero hero-question">
          <div className="hero-inner">
            <h1>Is Your Street Deadly?</h1>
            <p className="hero-sub">Search any US city to see every fatal crash from {years}.</p>
            <div className="hero-search"><HomeSearch states={nat.states} /></div>
          </div>
          <div className="flow" aria-label="How StreetCase works">
            <div className="flow-item">
              <div className="flow-map"><HeroMap states={nat.states} /></div>
              <p className="ink">The map</p>
            </div>
            <svg className="flow-line" viewBox="0 0 120 20" aria-hidden="true"><path d="M2 10 H118" stroke="#d7261e" strokeWidth="2" strokeDasharray="4 6" fill="none" /></svg>
            <div className="flow-item flow-text">
              <ul>{s.patterns.slice(0, 2).map((p) => <li key={p.id}>{p.sentence}</li>)}</ul>
              <p className="ink">The pattern</p>
            </div>
            <svg className="flow-line" viewBox="0 0 120 20" aria-hidden="true"><path d="M2 10 H118" stroke="#d7261e" strokeWidth="2" strokeDasharray="4 6" fill="none" /></svg>
            <div className="flow-item flow-text">
              <p className="flow-brief">{s.deaths} People Killed At {ex.title.replace(/ \(SR-\d+\)/g, "")}</p>
              <p className="ink">The brief</p>
            </div>
          </div>
        </section>
      )}

      <section className="section">
        <div className="wrap center">
          <Reveal><h2>Every Death, Down To The Corner</h2></Reveal>
          <Reveal delay={80}><p className="statement">Federal crash records place each death within a few meters. Zoom from the whole country to a single intersection.</p></Reveal>
        </div>
        <div className="wrap">
          <Reveal delay={120}><ZoomStory states={nat.states} to={{ lon: ex.spot!.lon, lat: ex.spot!.lat }} /></Reveal>
          <p className="caption">{ex.title}, Philadelphia. {s.deaths} people killed, {years}.</p>
        </div>
        <div className="center"><Link href="/map" className="btn btn-ghost">Open the map</Link></div>
      </section>

      {variant !== "c" && (<>
      <section className="section section-dim">
        <div className="wrap split">
          <div>
            <Reveal><h2>See Why It Keeps Happening</h2></Reveal>
            <Reveal delay={80}><p className="statement left">Each spot is compared with similar places nationwide, so what&apos;s unusual stands out: darkness, speed, people crossing far from a light.</p></Reveal>
          </div>
          <div className="pattern-card">
            <p className="pc-title">{ex.title}</p>
            <p className="pc-where">Philadelphia · {years}</p>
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
          <Reveal delay={80}><p className="statement">One page with every crash, who runs the road and fixes with federal evidence behind them. Print it, email it or read it into the record.</p></Reveal>
        </div>
        <Reveal delay={150} className="brief-preview-wrap">
          <div className="brief-preview" aria-label="Example brief">
            <p className="bp-head">StreetCase · Street safety brief</p>
            <p className="bp-title">{s.deaths} People Killed At {ex.title}</p>
            <p className="bp-where">Philadelphia, Pennsylvania · {years}</p>
            <p className="bp-to">To: {s.owner?.who}</p>
            <p className="bp-h">The Pattern</p>
            <ul>{s.patterns.slice(0, 3).map((p) => <li key={p.id}>{p.sentence}</li>)}</ul>
            <p className="bp-h">Fixes With A Track Record</p>
            <ul>{s.fixes.map((f) => <li key={f.cm.id}><strong>{f.cm.name}.</strong> {f.cm.figure}.</li>)}</ul>
            <p className="bp-h">Every Fatal Crash</p>
            <ul className="bp-crashes">
              {s.list.map((c) => <li key={c.i}>{crashDate(c)} · {crashSentence(c).killed.replace(/^Killed /, "")}</li>)}
            </ul>
          </div>
        </Reveal>
        <div className="center" style={{ marginTop: 40 }}><Link href="/brief?spot=PA-1" className="btn btn-ghost">See this brief</Link></div>
      </section>
      </>)}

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
