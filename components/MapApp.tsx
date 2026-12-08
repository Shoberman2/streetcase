"use client";
import "./mapapp.css";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { crashDate, crashSentence, crashesNear, type Summary } from "@/lib/analyze";
import { loadNational, loadState } from "@/lib/client-data";
import { leadFigure } from "@/lib/countermeasures";
import { fromParams, resolve, toParams, type Resolved, type Selection } from "@/lib/selection";
import type { National, StateData } from "@/lib/types";
import { track } from "@/lib/track";
import { CrashMap, type MapFocus } from "./CrashMap";
import { Search, type SearchPick } from "./Search";

const fmt = (n: number) => n.toLocaleString("en-US");

function useIsWide() {
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 900px)");
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return wide;
}

export function MapApp() {
  const params = useSearchParams();
  const sel = useMemo(() => fromParams(new URLSearchParams(params.toString())), [params]);
  const wantsFind = params.get("find") === "1";
  const [nat, setNat] = useState<National | null>(null);
  const [data, setData] = useState<StateData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const wide = useIsWide();

  useEffect(() => {
    loadNational().then(setNat).catch(() => setError("The national data did not load. Check your connection and reload."));
  }, []);

  const stateAbbr = sel.kind === "us" ? null : sel.state;
  useEffect(() => {
    if (!stateAbbr) return;
    if (data?.state.abbr === stateAbbr) return;
    loadState(stateAbbr)
      .then((d) => setData(d))
      .catch(() => setError(`We could not load data for ${stateAbbr}.`));
  }, [stateAbbr, data?.state.abbr]);

  const resolved: Resolved | null = useMemo(() => {
    if (!nat || !data || sel.kind === "us" || sel.kind === "state" || data.state.abbr !== sel.state) return null;
    return resolve(sel, data, nat);
  }, [sel, data, nat]);

  function go(next: Selection, opts?: { replace?: boolean }) {
    const qs = toParams(next);
    const url = qs ? `/map?${qs}` : "/map";
    if (opts?.replace) window.history.replaceState(null, "", url);
    else window.history.pushState(null, "", url);
    if (!wide) document.querySelector(".mapapp")?.scrollIntoView({ behavior: "smooth" });
    track("select", { kind: next.kind });
  }

  async function onSearch(p: SearchPick) {
    track("search", { kind: p.kind });
    if (p.kind === "state") return go({ kind: "state", state: p.state });
    if (p.kind === "place") return go({ kind: "place", state: p.state, placeId: p.placeId });
    if (!nat) return;
    const inside = nat.states.filter((s) => p.lon >= s.bbox[0] && p.lon <= s.bbox[2] && p.lat >= s.bbox[1] && p.lat <= s.bbox[3]);
    let best = inside[0]?.abbr;
    let bestCount = -1;
    for (const s of inside) {
      const d = await loadState(s.abbr);
      const n = crashesNear(d, p.lat, p.lon, 1500).length;
      if (n > bestCount) {
        best = s.abbr;
        bestCount = n;
      }
    }
    if (best) go({ kind: "near", state: best, lat: p.lat, lon: p.lon, r: 500 });
  }

  const stateSummary = nat && stateAbbr ? nat.states.find((s) => s.abbr === stateAbbr) : null;

  const focus: MapFocus | null = useMemo(() => {
    const key = toParams(sel) || "us";
    if (resolved) return { key, center: resolved.center, zoom: resolved.zoom, bbox: resolved.bbox };
    if (sel.kind === "state" && stateSummary) return { key, center: [(stateSummary.bbox[0] + stateSummary.bbox[2]) / 2, (stateSummary.bbox[1] + stateSummary.bbox[3]) / 2], bbox: stateSummary.bbox };
    if (sel.kind === "us") return { key, center: [-97.5, 38.6], zoom: wide ? 3.6 : 2.7 };
    return null;
  }, [sel, resolved, stateSummary, wide]);

  const highlight = useMemo(() => (resolved && resolved.sel.kind !== "place" ? { data: resolved.data, idx: resolved.idx } : null), [resolved]);
  const ring = sel.kind === "near" ? { lat: sel.lat, lon: sel.lon, r: sel.r } : null;
  const padding = wide ? { left: 480, top: 60, right: 60, bottom: 60 } : { left: 30, top: 30, right: 30, bottom: 30 };

  return (
    <div className="mapapp">
      <div className="mapbox">
        {nat && (
          <CrashMap
            states={nat.states}
            focus={focus}
            highlight={highlight}
            ring={ring}
            padding={padding}
            onPickSpot={(id) => go({ kind: "spot", state: id.split("-")[0], spotId: id })}
            onPickPoint={(lat, lon, state) => go({ kind: "near", state, lat, lon, r: 200 })}
          />
        )}
        <div className="legend" aria-label="Map legend">
          <span><i className="dot dot-red" /> Person walking or on a bike killed</span>
          <span><i className="dot dot-ink" /> Person in a vehicle killed</span>
          <span><i className="dot dot-ring" /> Deadly spot (3+ fatal crashes)</span>
        </div>
      </div>
      <aside className="panel" aria-live="polite">
        {error && <p className="panel-error">{error}</p>}
        {!nat ? (
          <PanelSkeleton steps={["Loading 205,000 deaths", "Finding deadly spots"]} />
        ) : sel.kind === "us" ? (
          <UsView nat={nat} onSearch={onSearch} go={go} autoFocus={wantsFind} />
        ) : !data || data.state.abbr !== sel.state ? (
          <PanelSkeleton steps={[`Loading ${stateSummary?.name ?? "state"} crash records`, "Finding patterns"]} />
        ) : sel.kind === "state" ? (
          <StateView nat={nat} data={data} go={go} onSearch={onSearch} />
        ) : resolved ? (
          resolved.sel.kind === "place" ? (
            <PlaceView r={resolved} go={go} />
          ) : (
            <SpotView r={resolved} go={go} />
          )
        ) : (
          <div className="stack">
            <p>We couldn&apos;t find that place in the data.</p>
            <button className="text-btn" onClick={() => go({ kind: "us" })}>Back to the whole US</button>
          </div>
        )}
      </aside>
    </div>
  );
}

function PanelSkeleton({ steps }: { steps: string[] }) {
  return (
    <div className="stack">
      <ul className="steps">
        {steps.map((s, i) => (
          <li key={s} className={i === 0 ? "active" : ""}><span className="tick" />{s}</li>
        ))}
      </ul>
      <div className="skel" style={{ height: 44, width: "70%" }} />
      <div className="skel" style={{ height: 90 }} />
      <div className="skel" style={{ height: 220 }} />
    </div>
  );
}

function Facts({ items }: { items: { label: string; value: string }[] }) {
  return (
    <dl className="facts">
      {items.map((f) => (
        <div key={f.label}>
          <dt>{f.label}</dt>
          <dd className={/^[\d,]+$/.test(f.value) ? "num" : ""}>{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function UsView({ nat, onSearch, go, autoFocus }: { nat: National; onSearch: (p: SearchPick) => void; go: (s: Selection) => void; autoFocus: boolean }) {
  const streetSpots = nat.topSpots.filter((s) => !s.highway).slice(0, 8);
  const states = [...nat.states].sort((a, b) => b.deaths - a.deaths).slice(0, 10);
  return (
    <div className="view">
      <h1 className="panel-title">Find The Deadliest Streets Near You</h1>
      <p className="lede">
        <span className="num ink">{fmt(nat.all.deaths)}</span> people died on US roads from {nat.years[0]} to {nat.years[nat.years.length - 1]}. Search your city to see where, and why.
      </p>
      <Search states={nat.states} onPick={onSearch} autoFocus={autoFocus} />
      <section>
        <h2 className="panel-h">Deadliest Spots On City Streets</h2>
        <ul className="rows">
          {streetSpots.map((s) => (
            <li key={s.id}>
              <button onClick={() => go({ kind: "spot", state: s.state, spotId: s.id })}>
                <span className="row-title">{s.name}</span>
                <span className="row-meta">{s.place}, {s.state} · <span className="num">{s.deaths}</span> deaths{s.ped ? ` · ${s.ped} walking` : ""}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="panel-h">Most Deaths By State</h2>
        <ul className="rows">
          {states.map((s) => (
            <li key={s.abbr}>
              <button onClick={() => go({ kind: "state", state: s.abbr })}>
                <span className="row-title">{s.name}</span>
                <span className="row-meta"><span className="num">{fmt(s.deaths)}</span> deaths · {fmt(s.ped)} walking</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <SourceNote nat={nat} />
    </div>
  );
}

function StateView({ nat, data, go, onSearch }: { nat: National; data: StateData; go: (s: Selection) => void; onSearch: (p: SearchPick) => void }) {
  const s = data.state;
  const cities = data.places.filter((p) => p.kind === "city").sort((a, b) => b.deaths - a.deaths).slice(0, 10);
  const spots = data.spots.filter((p) => !p.highway).slice(0, 8);
  return (
    <div className="view">
      <button className="text-btn back" onClick={() => go({ kind: "us" })}>Back to the whole US</button>
      <h1 className="panel-title">{s.name}</h1>
      <Facts
        items={[
          { label: "Deaths", value: fmt(s.deaths) },
          { label: "Walking", value: fmt(s.ped) },
          { label: "On bikes", value: fmt(s.bike) },
          { label: "Years", value: `${nat.years[0]} to ${String(nat.years[nat.years.length - 1]).slice(2)}` },
        ]}
      />
      <Search states={nat.states} onPick={onSearch} placeholder={`City or county in ${s.name}`} />
      <section>
        <h2 className="panel-h">Cities With The Most Deaths</h2>
        <ul className="rows">
          {cities.map((p) => (
            <li key={p.id}>
              <button onClick={() => go({ kind: "place", state: s.abbr, placeId: p.id })}>
                <span className="row-title">{p.name}</span>
                <span className="row-meta"><span className="num">{fmt(p.deaths)}</span> deaths · {fmt(p.ped)} walking</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      {spots.length > 0 && (
        <section>
          <h2 className="panel-h">Deadliest Spots On City Streets</h2>
          <SpotRows spots={spots} go={go} />
        </section>
      )}
      <SourceNote nat={nat} />
    </div>
  );
}

function SpotRows({ spots, go }: { spots: StateData["spots"]; go: (s: Selection) => void }) {
  return (
    <ul className="rows">
      {spots.map((p) => (
        <li key={p.id}>
          <button onClick={() => go({ kind: "spot", state: p.state, spotId: p.id })}>
            <span className="row-title">{p.name}</span>
            <span className="row-meta">{p.place} · <span className="num">{p.deaths}</span> deaths{p.ped ? ` · ${p.ped} walking` : ""}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

function Patterns({ s }: { s: Summary }) {
  if (!s.patterns.length) return <p>No single pattern stands out here compared with similar places nationwide.</p>;
  return (
    <ul className="patterns">
      {s.patterns.slice(0, 5).map((p) => (
        <li key={p.id}>{p.sentence}</li>
      ))}
    </ul>
  );
}

function PlaceView({ r, go }: { r: Resolved; go: (s: Selection) => void }) {
  const place = r.place!;
  const s = r.summary;
  const streets = place.streets.filter((x) => !x.highway).slice(0, 10);
  const highways = place.streets.filter((x) => x.highway).slice(0, 6);
  const spots = r.data.spots.filter((p) => p.place === place.name).slice(0, 8);
  return (
    <div className="view">
      <button className="text-btn back" onClick={() => go({ kind: "state", state: r.data.state.abbr })}>Back to {r.data.state.name}</button>
      <h1 className="panel-title">{place.name}</h1>
      <Facts
        items={[
          { label: "Deaths", value: fmt(s.deaths) },
          { label: "Walking", value: fmt(s.ped) },
          { label: "On bikes", value: fmt(s.bike) },
          { label: "Years", value: `${s.firstYear} to ${String(s.lastYear).slice(2)}` },
        ]}
      />
      <section>
        <h2 className="panel-h">What Stands Out</h2>
        <Patterns s={s} />
      </section>
      {streets.length > 0 && (
        <section>
          <h2 className="panel-h">Deadliest Streets</h2>
          <ul className="rows">
            {streets.map((x) => (
              <li key={x.name}>
                <button onClick={() => go({ kind: "street", state: r.data.state.abbr, placeId: place.id, street: x.name })}>
                  <span className="row-title">{x.name}</span>
                  <span className="row-meta"><span className="num">{x.deaths}</span> deaths{x.ped ? ` · ${x.ped} walking` : ""}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {spots.length > 0 && (
        <section>
          <h2 className="panel-h">Deadliest Spots</h2>
          <SpotRows spots={spots} go={go} />
        </section>
      )}
      {highways.length > 0 && (
        <details className="fold">
          <summary>Highways and freeways</summary>
          <ul className="rows">
            {highways.map((x) => (
              <li key={x.name}>
                <button onClick={() => go({ kind: "street", state: r.data.state.abbr, placeId: place.id, street: x.name })}>
                  <span className="row-title">{x.name}</span>
                  <span className="row-meta"><span className="num">{x.deaths}</span> deaths</span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
      <p className="fine">Street totals count deaths on that street anywhere in {place.name}. Longer streets collect more; use the spots list to compare places of the same size.</p>
    </div>
  );
}

function SpotView({ r, go }: { r: Resolved; go: (s: Selection) => void }) {
  const s = r.summary;
  const [copied, setCopied] = useState(false);
  const back = r.place
    ? { label: r.place.name, sel: { kind: "place", state: r.data.state.abbr, placeId: r.place.id } as Selection }
    : { label: r.data.state.name, sel: { kind: "state", state: r.data.state.abbr } as Selection };
  const qs = toParams(r.sel);
  const walkingBiking = s.ped + s.bike;

  if (s.crashes === 0) {
    return (
      <div className="view">
        <button className="text-btn back" onClick={() => go(back.sel)}>Back to {back.label}</button>
        <h1 className="panel-title">No Deaths Recorded Here</h1>
        <p>No fatal crashes from {s.firstYear} to {s.lastYear} within {r.sel.kind === "near" ? r.sel.r : 200} meters of this point. Serious injuries are not in this data, so a street can still be dangerous. Click closer to a dot, or zoom out to see nearby spots.</p>
      </div>
    );
  }

  return (
    <div className="view spot-view">
      <button className="text-btn back" onClick={() => go(back.sel)}>Back to {back.label}</button>
      <h1 className="panel-title">{r.title.replace(/\b([A-Z]{1,3})-(\d+)/g, "$1\u2011$2")}</h1>
      <p className="where">{r.where}{r.spot ? ` · #${r.spot.rank} in ${r.data.state.name}` : ""}</p>
      <Facts
        items={[
          { label: "Deaths", value: fmt(s.deaths) },
          { label: "Walking or biking", value: fmt(walkingBiking) },
          { label: "Fatal crashes", value: fmt(s.crashes) },
          { label: "Runs the road", value: s.owner ? s.owner.label.replace(" road", "").replace(" street", "") : "Unclear" },
        ]}
      />
      <section>
        <h2 className="panel-h">What Stands Out</h2>
        <Patterns s={s} />
      </section>
      <section>
        <h2 className="panel-h">Who Can Fix It</h2>
        <p>{s.owner ? s.owner.sentence : "The crash reports don't say clearly who runs this road. Start with your city or county public works department; they can tell you."}</p>
      </section>
      {s.fixes.length > 0 && (
        <section>
          <h2 className="panel-h">Fixes That Have Worked</h2>
          <ul className="fixes">
            {s.fixes.map(({ cm }) => {
              const f = leadFigure(cm);
              return (
                <li key={cm.id}>
                  <p className="ink fix-name">{cm.name}</p>
                  <p>{cm.plain}</p>
                  {f && (
                    <p className="fix-fig">
                      <span className="fig">{cm.figure}</span> in studies cited by the Federal Highway Administration.{" "}
                      <a href={cm.url} target="_blank" rel="noopener">Source</a>
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="fine">Study results show what happened at other sites. They are not a promise for this one.</p>
        </section>
      )}
      <details className="fold">
        <summary>Every fatal crash here ({s.crashes})</summary>
        <ul className="crashes">
          {s.list.map((c) => {
            const t = crashSentence(c);
            return (
              <li key={c.i}>
                <span className="ink">{crashDate(c)}</span>
                <span>{t.killed}{t.extras.length ? ` · ${t.extras.join(" · ")}` : ""}</span>
                <span className="muted">{[c.street, c.cross].filter(Boolean).join(" at ")}</span>
              </li>
            );
          })}
        </ul>
      </details>
      <div className="actions">
        <Link href={`/brief?${qs}`} className="btn btn-primary" onClick={() => track("open_brief", { kind: r.sel.kind })}>Make the brief</Link>
        <button
          className="btn btn-ghost"
          onClick={async () => {
            await navigator.clipboard.writeText(`${location.origin}/map?${qs}`);
            setCopied(true);
            track("share_link", { kind: r.sel.kind });
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          {copied ? "Link copied" : "Copy link"}
        </button>
      </div>
    </div>
  );
}

function SourceNote({ nat }: { nat: National }) {
  return (
    <p className="fine">
      Deaths only, from NHTSA&apos;s <a href={nat.sourceUrl} target="_blank" rel="noopener">Fatality Analysis Reporting System</a>, {nat.years[0]} to {nat.years[nat.years.length - 1]}. <Link href="/methodology">How we count</Link>
    </p>
  );
}
