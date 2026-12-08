"use client";
import "./brief.css";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { Map as MLMap } from "maplibre-gl";
import { crashDate, crashSentence } from "@/lib/analyze";
import { loadNational, loadState } from "@/lib/client-data";
import { fromParams, resolve, toParams, type Resolved } from "@/lib/selection";
import type { National, StateData } from "@/lib/types";
import { track } from "@/lib/track";
import { CrashMap } from "./CrashMap";
import { LogoMark } from "./Logo";

const fmt = (n: number) => n.toLocaleString("en-US");

function joinList(items: string[]) {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

// Route codes like SR-611 should never break across lines (display only; copied text keeps plain hyphens).
const noBreakRoutes = (t: string) => t.replace(/\b([A-Z]{1,3})-(\d+)/g, "$1\u2011$2");

export function briefTitle(r: Resolved) {
  const n = r.summary.deaths;
  const who = n === 1 ? "Person" : "People";
  const name = r.title.replace(/^Near /, "");
  if (r.sel.kind === "street") return `${n} ${who} Killed On ${name}`;
  if (r.sel.kind === "near") return `${n} ${who} Killed Near ${name}`;
  return `${n} ${who} Killed At ${name}`;
}

export function defaultAsk(r: Resolved) {
  const fixes = r.summary.fixes.map((f) => f.cm.name.toLowerCase().replace(/\(.*\)/, "").trim());
  const place = r.sel.kind === "street" ? r.title : r.title.replace(/^Near /, "");
  const base = `We ask you to order a road safety review of ${place} this year`;
  return fixes.length
    ? `${base}, and to commit to proven fixes such as ${joinList(fixes)}, with a public timeline for when the work will be done.`
    : `${base} and to publish a plan, with a timeline, to stop these deaths.`;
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

  useEffect(() => {
    if (r) track("brief_view", { kind: r.sel.kind });
  }, [r]);
  const to = toEdit ?? r?.summary.owner?.who ?? "Local officials";
  const ask = askEdit ?? (r ? defaultAsk(r) : "");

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
  if (!r || !nat) {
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
  const title = briefTitle(r);
  const walkingBiking = s.ped + s.bike;
  const center: [number, number] = r.sel.kind === "near" ? [r.sel.lon, r.sel.lat] : r.spot ? [r.spot.lon, r.spot.lat] : r.center;

  function emailText() {
    const lines = [
      `To: ${to}`,
      "",
      title,
      `${r!.where}. ${s.firstYear} to ${s.lastYear}.`,
      "",
      `${fmt(s.deaths)} people died in ${fmt(s.crashes)} crashes here${walkingBiking ? `, ${walkingBiking} of them walking or on a bike` : ""}.`,
      ...s.patterns.slice(0, 4).map((p) => `- ${p.sentence}`),
      "",
      s.owner ? s.owner.sentence : "",
      "",
      ask,
      "",
      "Fixes with a track record (Federal Highway Administration):",
      ...s.fixes.map((f) => `- ${f.cm.name}: ${f.cm.figure}. ${f.cm.url}`),
      "",
      `Every crash, on a map: ${link}`,
      "Data: NHTSA Fatality Analysis Reporting System (deaths only).",
      "",
      from ? `${from}` : "",
    ];
    return lines.filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n");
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
        <p className="brief-where">{r.where} · {s.firstYear} to {s.lastYear}</p>
        <p className="brief-tofrom"><span>To: {to || "Local officials"}</span>{from && <span>From: {from}</span>}</p>

        <div className="brief-map">
          {mapImg ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mapImg} alt={`Map of the fatal crashes at ${r.title}`} />
          ) : (
            <CrashMap
              states={nat.states}
              interactive={false}
              preserveDrawingBuffer
              showSpots={false}
              initial={{ center, zoom: r.sel.kind === "near" ? 16 - Math.log2(r.sel.r / 150) : 16 }}
              highlight={{ data: r.data, idx: r.idx }}
              ring={r.sel.kind === "near" ? { lat: r.sel.lat, lon: r.sel.lon, r: r.sel.r } : null}
              onReady={(m: MLMap) => {
                m.resize();
                if (r.sel.kind === "street" && r.bbox) m.fitBounds([[r.bbox[0], r.bbox[1]], [r.bbox[2], r.bbox[3]]], { padding: 40, duration: 0, maxZoom: 16 });
                else m.jumpTo({ center, zoom: r.sel.kind === "near" ? 16 - Math.log2(r.sel.r / 150) : 16 });
                const capture = () => {
                  try {
                    setMapImg(m.getCanvas().toDataURL("image/png"));
                  } catch {
                    // keep the live map if the canvas can't be read
                  }
                };
                m.once("idle", capture);
                setTimeout(() => m.loaded() && capture(), 4000);
              }}
            />
          )}
          <span className="brief-credit">Map © OpenFreeMap © OpenMapTiles © OpenStreetMap contributors. Red: person walking or on a bike killed. Black: person in a vehicle killed.</span>
        </div>

        <dl className="brief-facts">
          <div><dt>Deaths</dt><dd>{fmt(s.deaths)}</dd></div>
          <div><dt>Walking or biking</dt><dd>{fmt(walkingBiking)}</dd></div>
          <div><dt>Fatal crashes</dt><dd>{fmt(s.crashes)}</dd></div>
          <div><dt>Runs the road</dt><dd className="txt">{s.owner ? s.owner.label : "Unclear"}</dd></div>
        </dl>

        {s.patterns.length > 0 && (
          <section>
            <h2>The Pattern</h2>
            <ul>{s.patterns.slice(0, 5).map((p) => <li key={p.id}>{p.sentence}</li>)}</ul>
          </section>
        )}
        <section>
          <h2>Who Can Fix It</h2>
          <p>{s.owner ? s.owner.sentence : "The crash reports do not say clearly who runs this road. The city or county public works department can confirm."}</p>
        </section>
        <section>
          <h2>Our Ask</h2>
          <p className="brief-ask">{ask}</p>
        </section>
        {s.fixes.length > 0 && (
          <section>
            <h2>Fixes With A Track Record</h2>
            <ul className="brief-fixes">
              {s.fixes.map(({ cm }) => (
                <li key={cm.id}>
                  <strong>{cm.name}.</strong> {cm.plain} <span className="fig">{cm.figure}</span> in studies cited by the Federal Highway Administration. <span className="src">{cm.url.replace(/^https?:\/\//, "")}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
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
        <footer className="brief-foot">
          Source: NHTSA Fatality Analysis Reporting System, {nat.years[0]} to {nat.years[nat.years.length - 1]}. It counts every traffic death in the US; serious injuries are not included, so the full toll here is higher. Fix figures are study results from other sites, not a promise for this one. See every crash: {link.replace(/^https?:\/\//, "")}
        </footer>
      </article>
    </div>
  );
}
