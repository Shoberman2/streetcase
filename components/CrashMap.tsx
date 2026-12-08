"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef } from "react";
import type { GeoJSONSource, Map as MLMap, MapMouseEvent } from "maplibre-gl";
import { loadCrashCell, loadCrashMeta, loadGrid, loadSpotIndex, loadState } from "@/lib/client-data";
import { CRASH_STATES, cellsInBox, decodeCell } from "@/lib/crashes";
import type { StateData, StateSummary } from "@/lib/types";

export type MapFocus = {
  center: [number, number];
  zoom?: number;
  bbox?: [number, number, number, number];
  key: string;
};

type Props = {
  states: StateSummary[];
  focus?: MapFocus | null;
  highlight?: { data: StateData; idx: number[] } | null;
  ring?: { lat: number; lon: number; r: number } | null;
  onPickSpot?: (id: string) => void;
  onPickPoint?: (lat: number, lon: number, state: string) => void;
  padding?: { left: number; top: number; right: number; bottom: number };
  interactive?: boolean;
  preserveDrawingBuffer?: boolean;
  initial?: { center: [number, number]; zoom: number | ((width: number) => number) };
  showSpots?: boolean;
  className?: string;
  onReady?: (map: MLMap) => void;
  /** Called after the every-crash dots (Florida) are drawn for the current view. */
  onAllCrashes?: (count: number) => void;
};

const STYLE = "https://tiles.openfreemap.org/styles/positron";
const ACCENT = "#d7261e";
const EMPTY = { type: "FeatureCollection" as const, features: [] };
/** Every reported crash (all-crash layer) shows from this zoom, where single streets are readable. */
const ALL_MIN_ZOOM = 13;
const ALL_MAX_CELLS = 16;
type PointFeature = { type: "Feature"; properties: Record<string, number | string>; geometry: { type: "Point"; coordinates: [number, number] } };

function circlePolygon(lat: number, lon: number, r: number) {
  const pts: [number, number][] = [];
  for (let a = 0; a <= 64; a++) {
    const t = (a / 64) * Math.PI * 2;
    const dLat = (r * Math.sin(t)) / 111320;
    const dLon = (r * Math.cos(t)) / (111320 * Math.cos((lat * Math.PI) / 180));
    pts.push([lon + dLon, lat + dLat]);
  }
  return { type: "FeatureCollection" as const, features: [{ type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [pts] } }] };
}

function crashFeatures(d: StateData, idx?: number[]) {
  const c = d.cols;
  const list = idx ?? c.lat.map((_, i) => i);
  const features = [];
  for (const i of list) {
    const lat = c.lat[i];
    const lon = c.lon[i];
    if (lat == null || lon == null) continue;
    features.push({
      type: "Feature" as const,
      properties: { s: d.state.abbr, i, k: c.k[i], vu: c.ped[i] + c.bike[i] > 0 ? 1 : 0 },
      geometry: { type: "Point" as const, coordinates: [lon, lat] },
    });
  }
  return { type: "FeatureCollection" as const, features };
}

export function CrashMap(props: Props) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MLMap | null>(null);
  const ready = useRef(false);
  const loaded = useRef(new Map<string, ReturnType<typeof crashFeatures>>());
  const allCells = useRef(new Map<string, PointFeature[]>());
  const propsRef = useRef(props);
  propsRef.current = props;

  // create the map once
  useEffect(() => {
    let cancelled = false;
    let map: MLMap | null = null;
    (async () => {
      const ml = await import("maplibre-gl");
      ml.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");
      if (cancelled || !el.current) return;
      const p = propsRef.current;
      const zoom = typeof p.initial?.zoom === "function" ? p.initial.zoom(el.current.clientWidth) : p.initial?.zoom ?? 3.5;
      map = new ml.Map({
        container: el.current,
        style: STYLE,
        center: p.initial?.center ?? [-97.5, 38.6],
        zoom,
        minZoom: Math.min(2.5, zoom),
        maxZoom: 18,
        interactive: p.interactive !== false,
        attributionControl: { compact: true },
        canvasContextAttributes: p.preserveDrawingBuffer ? { preserveDrawingBuffer: true } : undefined,
        dragRotate: false,
        pitchWithRotate: false,
      });
      mapRef.current = map;
      if (p.interactive !== false) map.addControl(new ml.NavigationControl({ showCompass: false }), "bottom-right");
      map.touchZoomRotate.disableRotation();

      map.on("load", async () => {
        if (!map) return;
        const firstSymbol = map.getStyle().layers.find((l) => l.type === "symbol")?.id;
        map.addSource("heat", { type: "geojson", data: EMPTY });
        map.addLayer(
          {
            id: "heat",
            type: "heatmap",
            source: "heat",
            maxzoom: 11,
            paint: {
              "heatmap-weight": ["interpolate", ["linear"], ["get", "k"], 0, 0, 4, 0.25, 20, 0.7, 60, 1],
              "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 3, 0.7, 6, 1.2, 9, 2.2],
              "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 3, 5, 5, 10, 7, 18, 9, 34],
              "heatmap-color": [
                "interpolate", ["linear"], ["heatmap-density"],
                0, "rgba(255,255,255,0)", 0.08, "rgba(253,227,192,0.55)", 0.25, "#f8b46c",
                0.45, "#ec6a3a", 0.7, "#d7261e", 1, "#7d0f0f",
              ],
              "heatmap-opacity": ["interpolate", ["linear"], ["zoom"], 6.5, 0.9, 10.5, 0],
            },
          },
          firstSymbol,
        );
        map.addSource("ring", { type: "geojson", data: EMPTY });
        map.addLayer({ id: "ring-fill", type: "fill", source: "ring", paint: { "fill-color": ACCENT, "fill-opacity": 0.06 } }, firstSymbol);
        map.addLayer({ id: "ring-line", type: "line", source: "ring", paint: { "line-color": ACCENT, "line-width": 1.5, "line-dasharray": [2, 2] } });

        map.addSource("all", { type: "geojson", data: EMPTY });
        map.addLayer({
          id: "all-crashes",
          type: "circle",
          source: "all",
          minzoom: ALL_MIN_ZOOM,
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["zoom"], ALL_MIN_ZOOM, 2, 16, 4.2, 18, 6],
            "circle-color": ["case", ["==", ["get", "h"], 1], "#ee7d73", "#b9b6ad"],
            "circle-opacity": ["interpolate", ["linear"], ["zoom"], ALL_MIN_ZOOM, 0, ALL_MIN_ZOOM + 0.5, 0.8],
            "circle-stroke-color": "#ffffff",
            "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 14, 0, 16, 0.8],
          },
        });

        map.addSource("crashes", { type: "geojson", data: EMPTY });
        map.addLayer({
          id: "crashes",
          type: "circle",
          source: "crashes",
          minzoom: 7,
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 7, 1.6, 11, 3.6, 15, 7.5],
            "circle-color": ["case", ["==", ["get", "vu"], 1], ACCENT, "#3d3b36"],
            "circle-opacity": ["interpolate", ["linear"], ["zoom"], 7, 0, 8, 0.75, 12, 0.9],
            "circle-stroke-color": "#ffffff",
            "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 10, 0, 13, 1.2],
          },
        });

        map.addSource("spots", { type: "geojson", data: EMPTY });
        if (p.showSpots !== false) {
          map.addLayer({
            id: "spots",
            type: "circle",
            source: "spots",
            minzoom: 8.5,
            paint: {
              "circle-radius": ["interpolate", ["linear"], ["get", "k"], 3, 11, 6, 15, 10, 20],
              "circle-color": "rgba(215,38,30,0.06)",
              "circle-stroke-color": ACCENT,
              "circle-stroke-width": 2,
              "circle-opacity": ["interpolate", ["linear"], ["zoom"], 8.5, 0, 9.5, 1],
              "circle-stroke-opacity": ["interpolate", ["linear"], ["zoom"], 8.5, 0, 9.5, 1],
            },
          });
          map.addLayer({
            id: "spots-label",
            type: "symbol",
            source: "spots",
            minzoom: 10.5,
            layout: {
              "text-field": ["to-string", ["get", "k"]],
              "text-font": ["Noto Sans Bold"],
              "text-size": 13,
              "text-allow-overlap": true,
              "text-offset": [0, 0],
            },
            paint: { "text-color": "#b11d16", "text-halo-color": "#ffffff", "text-halo-width": 1.5 },
          });
        }

        map.addSource("hl", { type: "geojson", data: EMPTY });
        map.addLayer({
          id: "hl",
          type: "circle",
          source: "hl",
          paint: {
            "circle-radius": ["interpolate", ["linear"], ["zoom"], 5, 3, 10, 5, 15, 9],
            "circle-color": ["case", ["==", ["get", "vu"], 1], ACCENT, "#1a1a18"],
            "circle-stroke-color": "#ffffff",
            "circle-stroke-width": 2,
          },
        });

        const [grid, spots] = await Promise.all([loadGrid(), loadSpotIndex()]);
        if (!map) return;
        (map.getSource("heat") as GeoJSONSource).setData({
          type: "FeatureCollection",
          features: grid.map(([lon, lat, k]) => ({ type: "Feature", properties: { k }, geometry: { type: "Point", coordinates: [lon, lat] } })),
        });
        (map.getSource("spots") as GeoJSONSource).setData({
          type: "FeatureCollection",
          features: spots.map(([lon, lat, k, id]) => ({ type: "Feature", properties: { k, id }, geometry: { type: "Point", coordinates: [lon, lat] } })),
        });

        ready.current = true;
        syncOverlays();
        applyFocus();
        loadVisibleStates();
        loadVisibleAllCrashes();
        propsRef.current.onReady?.(map);
      });

      map.on("moveend", () => {
        loadVisibleStates();
        loadVisibleAllCrashes();
      });

      const clickable = ["spots", "crashes", "all-crashes"];
      for (const id of clickable) {
        map.on("mouseenter", id, () => map && (map.getCanvas().style.cursor = "pointer"));
        map.on("mouseleave", id, () => map && (map.getCanvas().style.cursor = ""));
      }
      map.on("click", (e: MapMouseEvent) => {
        if (!map) return;
        const pp = propsRef.current;
        const layers = ["spots", "crashes", "all-crashes"].filter((l) => map!.getLayer(l));
        const hits = map.queryRenderedFeatures([[e.point.x - 6, e.point.y - 6], [e.point.x + 6, e.point.y + 6]], { layers });
        const spot = hits.find((h) => h.layer.id === "spots");
        if (spot && pp.onPickSpot) return pp.onPickSpot(String(spot.properties.id));
        const crash = hits.find((h) => h.layer.id === "crashes") ?? hits.find((h) => h.layer.id === "all-crashes");
        if (crash && pp.onPickPoint) {
          const [lon, lat] = (crash.geometry as GeoJSON.Point).coordinates;
          return pp.onPickPoint(lat, lon, String(crash.properties.s));
        }
        const z = map.getZoom();
        if (z < 11) {
          map.easeTo({ center: e.lngLat, zoom: Math.min(z + 2.5, 12), duration: 700 });
          return;
        }
        const st = stateAt(e.lngLat.lat, e.lngLat.lng);
        if (st && pp.onPickPoint) pp.onPickPoint(e.lngLat.lat, e.lngLat.lng, st);
      });
    })();

    function stateAt(lat: number, lon: number) {
      const inside = propsRef.current.states.filter((s) => lon >= s.bbox[0] && lon <= s.bbox[2] && lat >= s.bbox[1] && lat <= s.bbox[3]);
      const loadedInside = inside.filter((s) => loaded.current.has(s.abbr));
      return (loadedInside[0] ?? inside[0])?.abbr;
    }

    async function loadVisibleStates() {
      const m = mapRef.current;
      if (!m || !ready.current || m.getZoom() < 6.3) return;
      const b = m.getBounds();
      const want = propsRef.current.states
        .filter((s) => !(s.bbox[2] < b.getWest() || s.bbox[0] > b.getEast() || s.bbox[3] < b.getSouth() || s.bbox[1] > b.getNorth()))
        .slice(0, 8);
      const missing = want.filter((s) => !loaded.current.has(s.abbr));
      if (!missing.length) return;
      await Promise.all(
        missing.map(async (s) => {
          const d = await loadState(s.abbr);
          loaded.current.set(s.abbr, crashFeatures(d));
        }),
      );
      // keep memory bounded: only the most recent 10 states stay on the map
      while (loaded.current.size > 10) loaded.current.delete(loaded.current.keys().next().value!);
      const all = [...loaded.current.values()].flatMap((fc) => fc.features);
      (m.getSource("crashes") as GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features: all });
    }

    /** Every reported crash for states that publish them (Florida), only when zoomed in to street level. */
    async function loadVisibleAllCrashes() {
      const m = mapRef.current;
      if (!m || !ready.current || m.getZoom() < ALL_MIN_ZOOM - 0.3) return;
      const b = m.getBounds();
      const box: [number, number, number, number] = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()];
      const states = propsRef.current.states.filter(
        (s) => s.abbr in CRASH_STATES && !(s.bbox[2] < box[0] || s.bbox[0] > box[2] || s.bbox[3] < box[1] || s.bbox[1] > box[3]),
      );
      if (!states.length) {
        (m.getSource("all") as GeoJSONSource | undefined)?.setData(EMPTY);
        return;
      }
      try {
        const want: string[] = [];
        for (const s of states) {
          const meta = await loadCrashMeta(s.abbr);
          const keys = cellsInBox(meta, box).slice(0, ALL_MAX_CELLS);
          await Promise.all(
            keys.map(async (k) => {
              const id = `${s.abbr}:${k}`;
              want.push(id);
              const cached = allCells.current.get(id);
              if (cached) {
                // most recently used goes last, so eviction drops cells out of view first
                allCells.current.delete(id);
                allCells.current.set(id, cached);
                return;
              }
              const cell = await loadCrashCell(s.abbr, k);
              allCells.current.set(
                id,
                decodeCell(cell, meta.epoch).map((c) => ({
                  type: "Feature",
                  properties: { s: s.abbr, h: c.sev >= 2 && c.sev <= 5 ? 1 : 0 },
                  geometry: { type: "Point", coordinates: [c.lon, c.lat] },
                })),
              );
            }),
          );
        }
        // keep memory bounded: drop the oldest cells beyond 40
        while (allCells.current.size > 40) allCells.current.delete(allCells.current.keys().next().value!);
        const features = want.flatMap((id) => allCells.current.get(id) ?? []);
        (m.getSource("all") as GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features });
        propsRef.current.onAllCrashes?.(features.length);
      } catch {
        // the fatal layer still works without it
      }
    }

    return () => {
      cancelled = true;
      ready.current = false;
      map?.remove();
      mapRef.current = null;
    };
  }, []);

  function syncOverlays() {
    const m = mapRef.current;
    if (!m || !ready.current) return;
    const { highlight, ring } = propsRef.current;
    (m.getSource("hl") as GeoJSONSource).setData(highlight ? crashFeatures(highlight.data, highlight.idx) : EMPTY);
    (m.getSource("ring") as GeoJSONSource).setData(ring ? circlePolygon(ring.lat, ring.lon, ring.r) : EMPTY);
  }

  function applyFocus() {
    const m = mapRef.current;
    const f = propsRef.current.focus;
    if (!m || !ready.current || !f) return;
    const padding = propsRef.current.padding ?? { left: 40, top: 40, right: 40, bottom: 40 };
    const reduce = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (f.bbox && (f.bbox[2] - f.bbox[0] > 0.002 || f.bbox[3] - f.bbox[1] > 0.002)) {
      m.fitBounds([[f.bbox[0], f.bbox[1]], [f.bbox[2], f.bbox[3]]], { padding, maxZoom: 15, duration: reduce ? 0 : 1400 });
    } else {
      m.flyTo({ center: f.center, zoom: f.zoom ?? 15, padding, duration: reduce ? 0 : 1600, essential: true });
    }
  }

  const { highlight, ring, focus } = props;
  useEffect(syncOverlays, [highlight, ring]);
  useEffect(applyFocus, [focus?.key]);

  return <div ref={el} className={props.className} style={{ width: "100%", height: "100%" }} />;
}
