"""Build the all-crash layer (every reported crash, not only fatal ones) for states that publish it.

    python3 -I pipeline/build_crashes.py --raw ../rawdata/fdot --out public/data/crashes/FL --years 2014-2018

Florida pilot: reads the gzipped NDJSON written by pipeline/fetch_fdot.py and writes
  meta.json          source, years, totals, Florida baselines (urban and rural) and the cell index
  c/<y>_<x>.json     one file per 0.05 degree cell (about 5 km), columnar, loaded only when needed

Cell columns (all arrays, one entry per crash):
  la, lo   latitude/longitude as integer offsets from the cell's south-west corner, in 1e-5 degrees
  d        days since January 1 of the first year
  h        hour of day (0-23), -1 if unknown
  s        most serious injury in the crash (FDOT INJSEVER: 1 none, 2 possible, 3 minor, 4 serious, 5 fatal)
  i, si, k people injured (any severity), seriously injured, killed
  f        flags, see FLAG below (mirrored in lib/crashes.ts)
  on, at   indexes into the cell's strings table: road, and cross road
  rd       who runs the road: 1 state, 2 county, 3 city, 0 unknown or private
"""
import argparse
import datetime as dt
import gzip
import json
import math
import os
import re
import shutil
import sys
from collections import Counter, defaultdict

CELL = 0.05
FLAG = {
    "ped": 1 << 0, "bike": 1 << 1, "moto": 1 << 2, "intersection": 1 << 3, "dark": 1 << 4, "darkUnlit": 1 << 5,
    "speeding": 1 << 6, "aggressive": 1 << 7, "impaired": 1 << 8, "distracted": 1 << 9, "laneDeparture": 1 << 10,
    "wrongWay": 1 << 11, "urban": 1 << 12, "angle": 1 << 13, "rearEnd": 1 << 14, "headOn": 1 << 15,
}
FL_BOX = (24.3, -87.7, 31.1, -79.8)  # south, west, north, east

STREET_FIX = [
    (r"\bAVE\b", "Ave"), (r"\bST\b", "St"), (r"\bRD\b", "Rd"), (r"\bDR\b", "Dr"), (r"\bBLVD\b", "Blvd"),
    (r"\bHWY\b", "Hwy"), (r"\bTER\b", "Ter"), (r"\bCT\b", "Ct"), (r"\bPL\b", "Pl"), (r"\bLN\b", "Ln"),
    (r"\bPKWY\b", "Pkwy"), (r"\bCIR\b", "Cir"), (r"\bWAY\b", "Way"), (r"\bTRL\b", "Trl"), (r"\bEXPY\b", "Expy"),
]
DIRS = {"N", "S", "E", "W", "NE", "NW", "SE", "SW"}


_pretty_cache = {}


def pretty(name):
    """'SW 62ND TER' -> 'SW 62nd Ter', 'SR 959' -> 'SR-959', 'I-95' stays. Cached, so repeated names share one string."""
    key = name or ""
    if key not in _pretty_cache:
        _pretty_cache[key] = sys.intern(_pretty(key))
    return _pretty_cache[key]


def _pretty(name):
    if not name:
        return ""
    n = re.sub(r"\s+", " ", str(name).strip().upper())
    if not n or n in {"UNKNOWN", "NOT CODED", "0"}:
        return ""
    m = re.fullmatch(r"(SR|CR|US|I)[ -]?(\d+[A-Z]?)", n)
    if m:
        return f"{m.group(1)}-{m.group(2)}"
    out = []
    for w in n.split(" "):
        if w in DIRS:
            out.append(w)
        elif re.fullmatch(r"\d+(ST|ND|RD|TH)", w):
            out.append(w[:-2] + w[-2:].lower())
        elif w.startswith("MC") and len(w) > 2:
            out.append("Mc" + w[2:].capitalize())
        elif re.fullmatch(r"[A-Z]{1,2}-?\d+[A-Z]?", w):
            out.append(w)
        else:
            out.append(w.capitalize())
    return " ".join(out)


def owner(rdsys, in_town):
    if rdsys in ("01", "02", "03", "06"):
        return 1
    if rdsys == "04":
        return 2
    if rdsys == "05":
        return 3 if in_town == "Y" else 2
    return 0


def flags(r):
    f = 0
    yes = lambda k: (r.get(k) or "").upper() == "Y"
    if yes("PEDESTRIAN_RELATED_IND"):
        f |= FLAG["ped"]
    if yes("BICYCLIST_RELATED_IND"):
        f |= FLAG["bike"]
    if yes("MOTORCYCLE_INVOLVED_IND"):
        f |= FLAG["moto"]
    if yes("INTERSECTION_IND"):
        f |= FLAG["intersection"]
    lg = r.get("LGHT_COND_CD") or ""
    if lg in ("04", "05", "06"):
        f |= FLAG["dark"]
    if lg == "05":
        f |= FLAG["darkUnlit"]
    if yes("SPEEDING_IND"):
        f |= FLAG["speeding"]
    if yes("AGGRESSIVE_DRIVING_IND"):
        f |= FLAG["aggressive"]
    if yes("IMPAIRED_DRIVER_IND"):
        f |= FLAG["impaired"]
    if yes("DISTRACTED_DRIVER_IND"):
        f |= FLAG["distracted"]
    if yes("LANE_DEPARTURE_IND"):
        f |= FLAG["laneDeparture"]
    if yes("WRONGWAY_IND"):
        f |= FLAG["wrongWay"]
    ur = (r.get("GEO_URBAN_RURAL_IND") or "").upper()
    if ur.startswith("U"):
        f |= FLAG["urban"]
    it = r.get("IMPCT_TYP_CD") or ""
    if it == "03":
        f |= FLAG["angle"]
    elif it == "01":
        f |= FLAG["rearEnd"]
    elif it == "02":
        f |= FLAG["headOn"]
    return f


def to_int(v, default=0):
    try:
        return int(v)
    except (TypeError, ValueError):
        return default


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--years", default="2014-2018")
    a = ap.parse_args()
    y0, y1 = (int(x) for x in a.years.split("-"))
    epoch = dt.date(y0, 1, 1)

    cells = defaultdict(list)
    totals = Counter()
    by_year = Counter()
    base = {"urban": Counter(), "rural": Counter()}
    sev_counts = Counter()
    urban_values = Counter()
    dropped = Counter()
    cell_ur = defaultdict(Counter)

    for y in range(y0, y1 + 1):
        path = os.path.join(a.raw, f"{y}.ndjson.gz")
        if not os.path.exists(path):
            sys.exit(f"missing {path}; run pipeline/fetch_fdot.py first")
        with gzip.open(path, "rt", encoding="utf-8") as fh:
            for line in fh:
                r = json.loads(line)
                if to_int(r.get("CALENDAR_YEAR")) != y:
                    dropped["year"] += 1
                    continue
                lat, lon = r.get("LATITUDE"), r.get("LONGITUDE")
                if lat is None or lon is None or not (FL_BOX[0] < lat < FL_BOX[2] and FL_BOX[1] < lon < FL_BOX[3]):
                    dropped["location"] += 1
                    continue
                ms = r.get("CRASH_DATE")
                day = (dt.datetime.fromtimestamp(ms / 1000, dt.timezone.utc).date() - epoch).days if ms else -1
                t = str(r.get("CRASH_TIME") or "")
                hour = int(t[:-2]) if t.isdigit() and len(t) >= 3 and int(t[:-2]) < 24 else -1
                sev = to_int(r.get("INJSEVER"))
                if sev == 6:  # non-traffic fatality (for example a medical event): not a road safety death
                    sev = 1
                inj, ser, kil = to_int(r.get("NUMBER_OF_INJURED")), to_int(r.get("NUMBER_OF_SERIOUS_INJURIES")), to_int(r.get("NUMBER_OF_KILLED"))
                f = flags(r)
                urban_values[(r.get("GEO_URBAN_RURAL_IND") or "")] += 1
                key = (math.floor(lat / CELL), math.floor(lon / CELL))
                # urban/rural: "U" or "R" when coded; for blanks (about 6 in 10, mostly local streets) keep the in-town flag
                ur = (r.get("GEO_URBAN_RURAL_IND") or "").upper()[:1]
                if ur not in ("U", "R"):
                    ur = "t" if (r.get("IN_TOWN_FLAG") or "").upper() == "Y" else "n"
                else:
                    cell_ur[key][ur] += 1
                cells[key].append([lat, lon, day, hour, sev, inj, ser, kil, f, pretty(r.get("ON_ROADWAY_NAME")), pretty(r.get("INT_ROADWAY_NAME")), owner(r.get("DHSRDSYS") or "", r.get("IN_TOWN_FLAG") or ""), sys.intern((r.get("COUNTY_TXT") or "").title()), ur])
                totals["crashes"] += 1
                totals["injured"] += inj
                totals["serious"] += ser
                totals["killed"] += kil
                by_year[y] += 1
                sev_counts[sev] += 1
        print(f"{y}: {by_year[y]:,} crashes kept", flush=True)

    # Blank urban/rural codes take the majority of the coded crashes in the same 5 km cell,
    # or the in-town flag when nothing nearby is coded. Then the Florida baselines are counted.
    filled = Counter()
    for key, rows in cells.items():
        u, rr = cell_ur[key]["U"], cell_ur[key]["R"]
        for row in rows:
            ur = row[13]
            if ur == "U":
                urban = True
            elif ur == "R":
                urban = False
            elif u + rr:
                urban = u >= rr
                filled["cell"] += 1
            else:
                urban = ur == "t"
                filled["inTown"] += 1
            if urban:
                row[8] |= FLAG["urban"]
            else:
                row[8] &= ~FLAG["urban"]
            b = base["urban" if urban else "rural"]
            b["crashes"] += 1
            b["injuryCrashes"] += 1 if row[4] >= 2 else 0
            for name, bit in FLAG.items():
                if row[8] & bit:
                    b[name] += 1
    print("blank urban/rural filled from:", dict(filled), "| urban", base["urban"]["crashes"], "rural", base["rural"]["crashes"])

    if os.path.isdir(a.out):
        shutil.rmtree(a.out)
    os.makedirs(os.path.join(a.out, "c"))
    index = {}
    for (ky, kx), rows in cells.items():
        rows.sort(key=lambda r: (-r[4], -r[2]))  # most serious first, then newest
        strings, sidx = [], {}

        def si(s):
            if s not in sidx:
                sidx[s] = len(strings)
                strings.append(s)
            return sidx[s]

        oy, ox = ky * CELL, kx * CELL
        cols = {k: [] for k in ("la", "lo", "d", "h", "s", "i", "si", "k", "f", "on", "at", "rd", "co")}
        for lat, lon, day, hour, sev, inj, ser, kil, f, on, at, rd, co, _ur in rows:
            cols["la"].append(round((lat - oy) * 1e5))
            cols["lo"].append(round((lon - ox) * 1e5))
            cols["d"].append(day)
            cols["h"].append(hour)
            cols["s"].append(sev)
            cols["i"].append(inj)
            cols["si"].append(ser)
            cols["k"].append(kil)
            cols["f"].append(f)
            cols["on"].append(si(on))
            cols["at"].append(si(at))
            cols["rd"].append(rd)
            cols["co"].append(si(co))
        key = f"{ky}_{kx}"
        with open(os.path.join(a.out, "c", f"{key}.json"), "w") as fh:
            json.dump({"y": oy, "x": ox, "strings": strings, **cols}, fh, separators=(",", ":"))
        index[key] = len(rows)

    meta = {
        "state": "FL",
        "source": "Florida Department of Transportation, State Safety Office (crash records from FLHSMV)",
        "sourceUrl": "https://gis.fdot.gov/arcgis/rest/services/sso/ssogis/FeatureServer",
        "built": dt.date.today().isoformat(),
        "years": list(range(y0, y1 + 1)),
        "epoch": epoch.isoformat(),
        "cell": CELL,
        "flags": FLAG,
        "totals": dict(totals),
        "byYear": {str(k): v for k, v in sorted(by_year.items())},
        "severity": {str(k): v for k, v in sorted(sev_counts.items())},
        "baseline": {k: dict(v) for k, v in base.items()},
        "cells": index,
        "dropped": dict(dropped),
    }
    with open(os.path.join(a.out, "meta.json"), "w") as fh:
        json.dump(meta, fh, separators=(",", ":"))
    print("urban/rural codes seen:", urban_values.most_common(6))
    print(f"{totals['crashes']:,} crashes in {len(index):,} cells; dropped {dict(dropped)}")


if __name__ == "__main__":
    sys.exit(main())
