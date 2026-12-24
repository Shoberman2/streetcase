"use client";
import "./brief.css";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Map as MLMap } from "maplibre-gl";
import { crashDate, crashSentence } from "@/lib/analyze";
import { fewNote, tooFewToTell } from "@/lib/chance";
import { loadNational, loadState } from "@/lib/client-data";
import { anyCrashDate, anyCrashSentence, hasAllCrashes, killedClause, nameFromCrashes, type AnyCrash, type CrashSummary } from "@/lib/crashes";
import { cityNameOf, crashPointFor, fromParams, resolve, toParams, type Resolved } from "@/lib/selection";
import type { National, StateData } from "@/lib/types";
import { track } from "@/lib/track";
import { CrashMap } from "./CrashMap";
import { LogoMark } from "./Logo";
import { useAllCrashes } from "./useAllCrashes";

const fmt = (n: number) => n.toLocaleString("en-US");

function joinList(items: string[]) {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

// Route codes like SR-611 should never break across lines (display only; copied text keeps plain hyphens).
const noBreakRoutes = (t: string) => t.replace(/\b([A-Z]{1,3})-(\d+)/g, "$1\u2011$2");

/** True when no one was killed here but the state's full crash records show crashes: the brief is about those. */
const isAllMode = (r: Resolved, all?: CrashSummary | null): all is CrashSummary => r.summary.crashes === 0 && !!all;

export function briefTitle(r: Resolved, all?: CrashSummary | null) {
  if (isAllMode(r, all)) {
    const name = nameFromCrashes(all.list);
    const crashes = `${fmt(all.crashes)} ${all.crashes === 1 ? "Crash" : "Crashes"}`;
    const hurt = all.injured ? `, ${fmt(all.injured)} ${all.injured === 1 ? "Person" : "People"} Hurt` : "";
    return `${crashes}${hurt}${name ? ` Near ${name}` : ""}`;
  }
  const n = r.summary.deaths;
  const who = n === 1 ? "Person" : "People";
  const name = r.title.replace(/^Near /, "");
  if (r.sel.kind === "street") return `${n} ${who} Killed On ${name}`;
  if (r.sel.kind === "near") return `${n} ${who} Killed Near ${name}`;
  return `${n} ${who} Killed At ${name}`;
}

export function defaultAsk(r: Resolved, all?: CrashSummary | null) {
  const allMode = isAllMode(r, all);
  const fixes = (allMode ? all.fixes : r.summary.fixes).map((f) => f.cm.name.toLowerCase().replace(/\(.*\)/, "").trim());
  const place = allMode ? nameFromCrashes(all.list) || "this area" : r.sel.kind === "street" ? r.title : r.title.replace(/^Near /, "");
  const base = `We ask you to order a road safety review of ${place} this year`;
  return fixes.length
    ? `${base}, and to commit to proven fixes such as ${joinList(fixes)}, with a public timeline for when the work will be done.`
    : `${base} and to publish a plan, with a timeline, to ${allMode ? "prevent these crashes" : r.summary.deaths ? "stop these deaths" : "prevent crashes here"}.`;
}

const TABLE_CAP = 150;

function AllCrashTable({ a }: { a: CrashSummary }) {
  const rows: AnyCrash[] = a.list.slice(0, TABLE_CAP);
  return (
    <>
      {a.crashes > TABLE_CAP && <p className="brief-note">The {TABLE_CAP} most serious of {fmt(a.crashes)}, newest first. The map link shows every one.</p>}
      <table className="brief-table">
        <thead><tr><th>When</th><th>What happened</th><th>Where</th></tr></thead>
        <tbody>
          {rows.map((c, n) => {
            const t = anyCrashSentence(c);
            return (
              <tr key={n}>
                <td>{anyCrashDate(c)}</td>
                <td>{t.severity}{t.detail ? `, ${t.detail}` : ""}{t.extras.length ? `. ${t.extras.join(", ")}` : ""}</td>
                <td>{t.where}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}

export function BriefApp() {
  const params = useSearchParams();
  const sel = useMemo(() => fromParams(new URLSearchParams(params.toString())), [params]);
  const [nat, setNat] = useState<National | null>(null);
  const [data, setData] = useState<StateData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toEdit, setTo] = useState<string | null>(null);
  const [from, setFrom] = useState("");
  const [askEdit, setAsk] = useState<string | null>(null);
  const [mapImg, setMapImg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [allDrawn, setAllDrawn] = useState(false);
  const allDrawnRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (allDrawn && allDrawnRef.current) {
      allDrawnRef.current();
      allDrawnRef.current = null;
    }
  }, [allDrawn]);

  useEffect(() => {
    if (sel.kind === "us" || sel.kind === "state") return;
    Promise.all([loadNational(), loadState(sel.state)])
      .then(([n, d]) => {
        setNat(n);
        setData(d);
      })
      .catch(() => setError("The crash data did not load. Check your connection and reload."));
  }, [sel]);

  const r = useMemo(() => (nat && data ? resolve(sel, data, nat) : null), [sel, nat, data]);
  const pt = r ? crashPointFor(r) : null;
  const ac = useAllCrashes(r?.data.state.abbr, pt?.lat, pt?.lon, pt?.radius ?? 200, r ? cityNameOf(r) : "");
  const all = ac.status === "ready" && ac.summary.crashes > 0 ? ac.summary : null;
  const allMode = !!r && isAllMode(r, all);

  useEffect(() => {
    if (r) track("brief_view", { kind: r.sel.kind });
  }, [r]);
  const owner = allMode ? all!.owner : r?.summary.owner;
  const to = toEdit ?? owner?.who ?? "Local officials";
  const ask = askEdit ?? (r ? defaultAsk(r, all) : "");

  if (sel.kind === "us" || sel.kind === "state") {
    return (
      <div className="read section center stack">
        <h1 style={{ fontSize: "clamp(36px,5vw,64px)" }}>Pick A Spot First</h1>
        <p>A brief is about one street or intersection. Find it on the map, then press Make the brief.</p>
        <p><Link className="btn btn-primary" href="/map?find=1">Find my street</Link></p>
      </div>
    );
  }
  if (error) return <p className="read section">{error}</p>;
  // Print and copy only once it is known whether every crash is in, so neither can go out short without saying so.
  const waitingForAll = !!r && ac.status === "loading";
  if (!r || !nat || waitingForAll) {
    return (
      <div className="read section">
        <ul className="steps">
          <li className={nat ? "done" : "active"}><span className="tick" />Loading crash records</li>
          <li className={nat ? "active" : ""}><span className="tick" />Writing the brief</li>
        </ul>
      </div>
    );
  }

  const s = r.summary;
  const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  const link = typeof window !== "undefined" ? `${window.location.origin}/map?${toParams(r.sel)}` : "";
  const title = briefTitle(r, all);
  const walkingBiking = s.ped + s.bike;
  const a = allMode ? all! : null;
  const where = a?.county ? `${a.county} County, ${r.data.state.name}` : r.where;
  const years = a ? a.years : `${s.firstYear} to ${s.lastYear}`;
  const patterns = a ? a.patterns : s.patterns;
  const facts = a ? a.facts : s.facts;
  const few = tooFewToTell(a ?? s);
  const fixes = a ? a.fixes : s.fixes;
  const showAllLayer = hasAllCrashes(r.data.state.abbr);
  const allSentence = all
    ? `${r.data.state.name}'s crash reports show ${fmt(all.crashes)} crashes within ${pt?.radius ?? 200} meters from ${all.years}: ${all.injured ? `${fmt(all.injured)} ${all.injured === 1 ? "person" : "people"} hurt, ${all.serious ? `${fmt(all.serious)} of them seriously` : "none seriously"}` : "no one hurt"}${killedClause(all)}.${all.walkBikeCrashes ? ` ${fmt(all.walkBikeCrashes)} of the crashes involved someone walking or on a bike.` : ""}`
    : "";
  // Said in print and in the email too: whoever gets the brief can't tell otherwise.
  const missing = ac.status === "error" ? `${r.data.state.name}'s full crash records did not load, so this brief only covers deaths.` : "";
  const center: [number, number] = r.sel.kind === "near" ? [r.sel.lon, r.sel.lat] : r.spot ? [r.spot.lon, r.spot.lat] : r.center;

  function emailText() {
    const lines = [
      `To: ${to}`,
      "",
      title,
      `${where}. ${years}.`,
      "",
      a ? `${allSentence} No one was killed here from ${s.firstYear} to ${s.lastYear} in federal death records.` : `${fmt(s.deaths)} people died in ${fmt(s.crashes)} crashes here${walkingBiking ? `, ${walkingBiking} of them walking or on a bike` : ""}.`,
      ...patterns.slice(0, 4).map((p) => `- ${p.sentence}`),
      facts.length || few ? "" : null,
      few ? fewNote((a ?? s).crashes) : facts.length ? "Also in the reports:" : null,
      ...facts.map((p) => `- ${p.sentence}`),
      !a && all ? `\n${allSentence}` : "",
      missing && `\n${missing}`,
      "",
      owner ? owner.sentence : "",
      "",
      ask,
      "",
      fixes.length ? "Fixes with a track record (Federal Highway Administration):" : "",
      ...fixes.map((f) => `- ${f.cm.name}: ${f.cm.figure}. ${f.cm.url}`),
      "",
      `Every crash, on a map: ${link}`,
      a ? "" : "Data: NHTSA Fatality Analysis Reporting System (deaths only).",
      all ? `Data: ${all === a ? "" : "also "}Florida Department of Transportation crash records, ${all.years} (every reported crash).` : "",
      "",
      from ? `${from}` : "",
    ];
    return lines.filter((l) => l !== null).filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n");
  }

  return (
    <div className="brief-wrap">
      <div className="brief-tools no-print">
        <Link href={`/map?${toParams(r.sel)}`} className="text-btn">Back to the map</Link>
        <div className="brief-fields">
          <div>
            <label className="lbl" htmlFor="b-to">To</label>
            <input id="b-to" className="field" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div>
            <label className="lbl" htmlFor="b-from">From</label>
            <input id="b-from" className="field" placeholder="Your name, and group if you have one" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="wide">
            <label className="lbl" htmlFor="b-ask">What you are asking for</label>
            <textarea id="b-ask" className="field" rows={3} value={ask} onChange={(e) => setAsk(e.target.value)} />
          </div>
        </div>
        <div className="brief-buttons">
          <button
            className="btn btn-primary"
            onClick={() => {
              track("brief_print", { kind: r.sel.kind });
              window.print();
            }}
          >
            Print or save PDF
          </button>
          <button
            className="btn btn-ghost"
            onClick={async () => {
              await navigator.clipboard.writeText(emailText());
              setCopied(true);
              track("brief_copy_email", { kind: r.sel.kind });
              setTimeout(() => setCopied(false), 2500);
            }}
          >
            {copied ? "Copied" : "Copy as email"}
          </button>
        </div>
      </div>

      <article className="brief" aria-label="Street safety brief">
        <header className="brief-head">
          <span className="brief-brand"><LogoMark size={20} /> StreetCase · Street safety brief</span>
          <span>{today}</span>
        </header>
        <h1>{noBreakRoutes(title)}</h1>
        <p className="brief-where">{where} · {years}</p>
        <p className="brief-tofrom"><span>To: {to || "Local officials"}</span>{from && <span>From: {from}</span>}</p>

        <div className="brief-map">
          {mapImg ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mapImg} alt={a ? `Map of the reported crashes near ${nameFromCrashes(a.list) || "this point"}` : `Map of the fatal crashes at ${r.title}`} />
          ) : (
            <CrashMap
              states={nat.states}
              interactive={false}
              preserveDrawingBuffer
              showSpots={false}
              initial={{ center, zoom: r.sel.kind === "near" ? 16 - Math.log2(r.sel.r / 150) : 16 }}
              highlight={{ data: r.data, idx: r.idx }}
              ring={r.sel.kind === "near" ? { lat: r.sel.lat, lon: r.sel.lon, r: r.sel.r } : null}
              onAllCrashes={() => setAllDrawn(true)}
              onReady={(m: MLMap) => {
                m.resize();
                // Frame the whole group, including points near the edge of a spot.
                if (r.sel.kind === "spot") {
                  const [x, y] = center;
                  let west = x, east = x, south = y, north = y;
                  const { lon, lat } = r.data.cols;
                  for (const i of r.idx) {
                    const lng = lon[i], latitude = lat[i];
                    if (lng == null || latitude == null || !Number.isFinite(lng) || !Number.isFinite(latitude)) continue;
                    west = Math.min(west, lng);
                    east = Math.max(east, lng);
                    south = Math.min(south, latitude);
                    north = Math.max(north, latitude);
                  }
                  if (west === east && south === north) m.jumpTo({ center, zoom: 16 });
                  else m.fitBounds([[west, south], [east, north]], { padding: 36, duration: 0, maxZoom: 16 });
                } else if (r.sel.kind === "street" && r.bbox) m.fitBounds([[r.bbox[0], r.bbox[1]], [r.bbox[2], r.bbox[3]]], { padding: 40, duration: 0, maxZoom: 16 });
                else m.jumpTo({ center, zoom: r.sel.kind === "near" ? 16 - Math.log2(r.sel.r / 150) : 16 });
                const capture = () => {
                  try {
                    setMapImg(m.getCanvas().toDataURL("image/png"));
                  } catch {
                    // keep the live map if the canvas can't be read
                  }
                };
                // wait for the every-crash dots (Florida) before taking the picture
                const go = () => m.once("idle", capture);
                if (!showAllLayer) go();
                else allDrawnRef.current = go;
                setTimeout(() => m.loaded() && capture(), 6000);
              }}
            />
          )}
          <span className="brief-credit">
            Map © OpenFreeMap © OpenMapTiles © OpenStreetMap contributors. Red: person walking or on a bike killed. Black: person in a vehicle killed.
            {showAllLayer && allDrawn && ` Small light red dots: any reported crash where someone was hurt (${all?.years ?? "2014 to 2018"}). Small grey dots: no one hurt.`}
          </span>
        </div>

        {a ? (
          <dl className="brief-facts">
            <div><dt>Crashes</dt><dd>{fmt(a.crashes)}</dd></div>
            <div><dt>People hurt</dt><dd>{fmt(a.injured)}</dd></div>
            <div><dt>Seriously hurt</dt><dd>{fmt(a.serious)}</dd></div>
            <div><dt>Walking or biking</dt><dd>{fmt(a.walkBikeCrashes)}</dd></div>
          </dl>
        ) : (
          <dl className="brief-facts">
            <div><dt>Deaths</dt><dd>{fmt(s.deaths)}</dd></div>
            <div><dt>Walking or biking</dt><dd>{fmt(walkingBiking)}</dd></div>
            <div><dt>Fatal crashes</dt><dd>{fmt(s.crashes)}</dd></div>
            <div><dt>Runs the road</dt><dd className="txt">{s.owner ? s.owner.label : "Unclear"}</dd></div>
          </dl>
        )}
        {missing && <p className="brief-note" role="status">{missing}<span className="no-print"> Reload to try again.</span></p>}
        {a && <p className="brief-note">{allSentence} No one was killed here from {s.firstYear} to {s.lastYear} in federal death records.</p>}

        {patterns.length > 0 && (
          <section>
            <h2>The Pattern</h2>
            <ul>{patterns.slice(0, 5).map((p) => <li key={p.id}>{p.sentence}</li>)}</ul>
          </section>
        )}
        {(few || facts.length > 0) && (
          <section>
            <h2>{few ? "What The Reports Say" : "Also In The Reports"}</h2>
            {few && <p>{fewNote((a ?? s).crashes)}</p>}
            {facts.length > 0 && <ul>{facts.map((p) => <li key={p.id}>{p.sentence}</li>)}</ul>}
          </section>
        )}
        <section>
          <h2>Who Can Fix It</h2>
          <p>{owner ? owner.sentence : "The crash reports do not say clearly who runs this road. The city or county public works department can confirm."}</p>
        </section>
        <section>
          <h2>Our Ask</h2>
          <p className="brief-ask">{ask}</p>
        </section>
        {fixes.length > 0 && (
          <section>
            <h2>Fixes With A Track Record</h2>
            <ul className="brief-fixes">
              {fixes.map(({ cm }) => (
                <li key={cm.id}>
                  <strong>{cm.name}.</strong> {cm.plain} <span className="fig">{cm.figure}</span> in studies cited by the Federal Highway Administration. <span className="src">{cm.url.replace(/^https?:\/\//, "")}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {a ? (
          <section>
            <h2>Every Reported Crash</h2>
            <AllCrashTable a={a} />
          </section>
        ) : (
        <section>
          <h2>Every Fatal Crash</h2>
          <table className="brief-table">
            <thead><tr><th>When</th><th>Who died</th><th>Where</th></tr></thead>
            <tbody>
              {s.list.map((c) => {
                const t = crashSentence(c);
                return (
                  <tr key={c.i}>
                    <td>{crashDate(c)}</td>
                    <td>{t.killed.replace(/^Killed /, "")}{t.extras.length ? `. ${t.extras.join(", ")}` : ""}</td>
                    <td>{[c.street, c.cross].filter(Boolean).join(" at ")}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
        )}
        {!a && all && (
          <section>
            <h2>Every Reported Crash, {all.years}</h2>
            <p>{allSentence}</p>
            <AllCrashTable a={all} />
          </section>
        )}
        <footer className="brief-foot">
          Source: NHTSA Fatality Analysis Reporting System, {nat.years[0]} to {nat.years[nat.years.length - 1]}. It counts every traffic death in the US{all ? "" : "; serious injuries are not included, so the full toll here is higher"}.
          {all && ` Every reported crash: Florida Department of Transportation crash data from police crash reports, ${all.years}. Newer years are not public yet, and crashes no one reported are not counted.`}{" "}
          {fixes.length > 0 && "Fix figures are study results from other sites, not a promise for this one. "}See every crash: {link.replace(/^https?:\/\//, "")}
        </footer>
      </article>
    </div>
  );
}
