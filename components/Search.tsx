"use client";
import "./search.css";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { loadPlaces } from "@/lib/client-data";
import { placeMatch } from "@/lib/place-name";
import type { PlaceIndexEntry, StateSummary } from "@/lib/types";

export type SearchPick =
  | { kind: "state"; state: string }
  | { kind: "place"; placeId: string; state: string }
  | { kind: "me"; lat: number; lon: number };

type Row = { key: string; label: string; detail: string; pick: SearchPick };

const fmt = (n: number) => n.toLocaleString("en-US");

export function Search({ states, onPick, autoFocus, size = "normal", placeholder = "City, county or state" }: {
  states: StateSummary[];
  onPick: (p: SearchPick) => void;
  autoFocus?: boolean;
  size?: "normal" | "large";
  placeholder?: string;
}) {
  const [q, setQ] = useState("");
  const [places, setPlaces] = useState<PlaceIndexEntry[] | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [locating, setLocating] = useState<"idle" | "busy" | "denied">("idle");
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoFocus) {
      input.current?.focus();
      loadPlaces().then(setPlaces).catch(() => {});
    }
  }, [autoFocus]);

  const byAbbr = useMemo(() => Object.fromEntries(states.map((s) => [s.abbr, s.name])), [states]);

  const rows: Row[] = useMemo(() => {
    const t = q.trim().toLowerCase().replace(/,/g, " ").replace(/\s+/g, " ");
    if (t.length < 2) return [];
    const words = t.split(" ");
    // allow "phoenix az" or "phoenix arizona"
    let stateFilter: string | null = null;
    if (words.length > 1) {
      const last = words[words.length - 1];
      const match = states.find((s) => s.abbr.toLowerCase() === last || s.name.toLowerCase() === last);
      if (match) {
        stateFilter = match.abbr;
        words.pop();
      }
    }
    const term = words.join(" ");
    const out: (Row & { score: number })[] = [];
    for (const s of states) {
      const n = s.name.toLowerCase();
      if (!stateFilter && (n.startsWith(t) || s.abbr.toLowerCase() === t)) {
        out.push({ key: s.abbr, label: s.name, detail: `State · ${fmt(s.deaths)} deaths`, pick: { kind: "state", state: s.abbr }, score: 3e6 + s.deaths });
      }
    }
    for (const p of places ?? []) {
      if (stateFilter && p.state !== stateFilter) continue;
      const at = placeMatch(p.name, term);
      if (at < 0) continue;
      const prefix = [2.5e6, 2e6, 1e6, 0][at]; // states come first, at 3e6
      out.push({
        key: p.id,
        label: p.name,
        detail: `${p.kind === "city" ? "City" : "County"} in ${byAbbr[p.state] ?? p.state} · ${fmt(p.deaths)} ${p.deaths === 1 ? "death" : "deaths"}`,
        pick: { kind: "place", placeId: p.id, state: p.state },
        score: prefix + p.deaths,
      });
      if (out.length > 400) break;
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 8);
  }, [q, places, states, byAbbr]);

  function choose(r: Row | undefined) {
    if (!r) return;
    setQ(r.label);
    setOpen(false);
    onPick(r.pick);
  }

  function locate() {
    if (!navigator.geolocation) return setLocating("denied");
    setLocating("busy");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating("idle");
        onPick({ kind: "me", lat: pos.coords.latitude, lon: pos.coords.longitude });
      },
      () => setLocating("denied"),
      { enableHighAccuracy: false, timeout: 10000 },
    );
  }

  return (
    <div className={`search search-${size}`}>
      <form
        className="search-pill"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          choose(rows[active] ?? rows[0]);
        }}
      >
        <label htmlFor={`${listId}-in`} className="sr-only">Search for a place</label>
        <input
          id={`${listId}-in`}
          ref={input}
          value={q}
          placeholder={placeholder}
          autoComplete="off"
          role="combobox"
          aria-expanded={open && rows.length > 0}
          aria-controls={listId}
          aria-activedescendant={open && rows[active] ? `${listId}-${active}` : undefined}
          onFocus={() => {
            setOpen(true);
            if (!places) loadPlaces().then(setPlaces).catch(() => {});
          }}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, rows.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, 0));
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
        />
        <button type="submit" className="btn btn-primary">Find</button>
      </form>
      {open && q.trim().length >= 2 && (
        <ul className="search-list" id={listId} role="listbox">
          {!places && <li className="search-empty">Loading 14,000 places</li>}
          {places && rows.length === 0 && <li className="search-empty">No deaths on record for a place by that name. Try the county or the state.</li>}
          {rows.map((r, i) => (
            <li
              key={r.key}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              className={i === active ? "active" : ""}
              onMouseDown={(e) => {
                e.preventDefault();
                choose(r);
              }}
              onMouseEnter={() => setActive(i)}
            >
              <span className="ink">{r.label}</span>
              <span className="muted">{r.detail}</span>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="text-btn search-me" onClick={locate} disabled={locating === "busy"}>
        {locating === "busy" ? "Finding you" : locating === "denied" ? "Location is off. Search instead." : "Use my location"}
      </button>
    </div>
  );
}
