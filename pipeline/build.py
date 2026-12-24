#!/usr/bin/env python3
"""Build StreetCase data files from NHTSA FARS national CSV files.

Usage:
  python3 -I pipeline/build.py --raw ../rawdata --out public/data --years 2020-2024

--raw holds one folder per year, each with the unzipped FARS{year}NationalCSV folder
(download: https://static.nhtsa.gov/nhtsa/downloads/FARS/{year}/National/FARS{year}NationalCSV.zip).

Everything here is standard-library Python so anyone can rerun it.
"""
import argparse
import collections
import csv
import json
import math
import os
import re
import sys
import unicodedata
from datetime import date

STATES = {
    1: ("AL", "Alabama"), 2: ("AK", "Alaska"), 4: ("AZ", "Arizona"), 5: ("AR", "Arkansas"),
    6: ("CA", "California"), 8: ("CO", "Colorado"), 9: ("CT", "Connecticut"), 10: ("DE", "Delaware"),
    11: ("DC", "District of Columbia"), 12: ("FL", "Florida"), 13: ("GA", "Georgia"), 15: ("HI", "Hawaii"),
    16: ("ID", "Idaho"), 17: ("IL", "Illinois"), 18: ("IN", "Indiana"), 19: ("IA", "Iowa"),
    20: ("KS", "Kansas"), 21: ("KY", "Kentucky"), 22: ("LA", "Louisiana"), 23: ("ME", "Maine"),
    24: ("MD", "Maryland"), 25: ("MA", "Massachusetts"), 26: ("MI", "Michigan"), 27: ("MN", "Minnesota"),
    28: ("MS", "Mississippi"), 29: ("MO", "Missouri"), 30: ("MT", "Montana"), 31: ("NE", "Nebraska"),
    32: ("NV", "Nevada"), 33: ("NH", "New Hampshire"), 34: ("NJ", "New Jersey"), 35: ("NM", "New Mexico"),
    36: ("NY", "New York"), 37: ("NC", "North Carolina"), 38: ("ND", "North Dakota"), 39: ("OH", "Ohio"),
    40: ("OK", "Oklahoma"), 41: ("OR", "Oregon"), 42: ("PA", "Pennsylvania"), 44: ("RI", "Rhode Island"),
    45: ("SC", "South Carolina"), 46: ("SD", "South Dakota"), 47: ("TN", "Tennessee"), 48: ("TX", "Texas"),
    49: ("UT", "Utah"), 50: ("VT", "Vermont"), 51: ("VA", "Virginia"), 53: ("WA", "Washington"),
    54: ("WV", "West Virginia"), 55: ("WI", "Wisconsin"), 56: ("WY", "Wyoming"),
}

# Crash flags (bitmask). Keep in sync with lib/flags.ts.
F_DARK = 1 << 0          # crash happened in the dark (lit or not)
F_DARK_UNLIT = 1 << 1    # dark and no street lighting
F_INTX = 1 << 2          # at or related to an intersection
F_SPEED = 1 << 3         # police said a driver was speeding or too fast for conditions
F_DRUNK = 1 << 4         # a driver had been drinking (police reported)
F_HITRUN = 1 << 5        # a driver fled
F_PED_MID = 1 << 6       # a pedestrian killed away from an intersection (midblock)
F_PED_ALONG = 1 << 7     # a pedestrian killed walking along the road
F_HEADON = 1 << 8        # front-to-front collision
F_ANGLE = 1 << 9         # angle (T-bone) collision
F_REAR = 1 << 10         # rear-end collision
F_SINGLE = 1 << 11       # one vehicle, no other vehicle, pedestrian or cyclist hit (e.g. ran off the road)
F_URBAN = 1 << 12        # urban area
F_WORKZONE = 1 << 13     # in a work zone
F_CHILD = 1 << 14        # someone under 16 was killed
F_OLDER_PED = 1 << 15    # a pedestrian 65 or older was killed
F_PED_XWALK = 1 << 16    # a pedestrian killed where a marked crosswalk was present

OWNER = {
    "State Highway Agency": 1, "State Toll Road": 1, "Other State Agency": 1,
    "State Park, Forest, or Reservation Agency": 1, "State Toll Authority": 1,
    "County Highway Agency": 2,
    "City or Municipal Highway Agency": 3,
    "Town or Township Highway Agency": 4,
    "Other Local Agency": 5, "Local Park, Forest or Reservation Agency": 5, "Local Toll Authority": 5,
    "Bureau of Indian Affairs": 6, "Indian Tribe Nation": 6, "U.S. Forest Service": 6,
    "National Park Service": 6, "Army": 6, "Navy/Marines": 6, "Air Force": 6,
    "Other Federal Agency": 6, "Bureau of Land Management": 6, "Bureau of Reclamation": 6,
    "Corps of Engineers": 6, "Tennessee Valley Authority": 6,
    "Private (Other Than Railroad)": 7, "Railroad": 7,
}

FUNC = {
    "Interstate": 1, "Principal Arterial - Other Freeways and Expressways": 2,
    "Other Freeways and Expressways": 2, "Principal Arterial - Other": 3, "Other Principal Arterial": 3,
    "Minor Arterial": 4, "Major Collector": 5, "Minor Collector": 6, "Local": 7,
}

BAD_PLACE = {"NOT APPLICABLE", "NOT REPORTED", "OTHER", "UNKNOWN", "REPORTED AS UNKNOWN", ""}
NYC_COUNTIES = {"KINGS", "QUEENS", "NEW YORK", "BRONX", "RICHMOND"}
HOTSPOT_RADIUS_M = 200
HOTSPOT_MIN_CRASHES = 3


def to_int(v, default=-1):
    try:
        return int(float(v))
    except (TypeError, ValueError):
        return default


def read_csv(path):
    with open(path, newline="", encoding="latin-1") as f:
        reader = csv.DictReader(f)
        # some years start with a UTF-8 byte order mark, read here as latin-1 characters
        reader.fieldnames = [n.replace("ï»¿", "").replace("﻿", "").strip('"') for n in reader.fieldnames]
        yield from reader


def find_file(folder, name):
    for fn in os.listdir(folder):
        if fn.lower() == name:
            return os.path.join(folder, fn)
    return None


# ---------- street names ----------
ROUTE_PREFIX = re.compile(r"^(I|US|SR|CR|SSR|BIA|FS|FM|RM|SH|BI|BUS|BU|TL|RT|GSP|ACE|PR|SS|FAS|GV|OP|TR|TH)-\s*([0-9][0-9A-Z]*)\b")
NAME_PREFIX = re.compile(r"^(MU|TS|CS|NS|LR|SE|PFR|CR|TR|TH)-\s*")
KEEP_UPPER = {"N", "S", "E", "W", "NE", "NW", "SE", "SW", "US", "SR", "CR", "I", "MLK", "FM", "II", "III", "IV"}


def title_word(w):
    if "/" in w:
        return "/".join(title_word(x) for x in w.split("/"))
    if w in KEEP_UPPER or re.search(r"\d.*-|-.*\d", w):
        return w
    if re.match(r"^\d+(ST|ND|RD|TH)$", w):
        return w[:-2] + w[-2:].lower()
    if re.match(r"^\d", w):
        return w
    if re.match(r"^MC[A-Z]{2,}", w):
        return "Mc" + w[2] + w[3:].lower()
    return w[:1] + w[1:].lower()


def parse_street(raw):
    """Split a FARS TWAY_ID into (code, name). Either may be None.
    code is a signed route number (I-75, SR-611, FM 1093); name is a street name (Broad St)."""
    t = re.sub(r"\s+", " ", (raw or "").strip().upper())
    if not t or t in ("NONE", "UNKNOWN", "RAMP", "NOT REPORTED", "99", "9999", "UNK"):
        return None, None
    m = ROUTE_PREFIX.match(t)
    if not m:
        m2 = re.match(r"^(FM|RM|SH|SR|US|CR)\s+(\d+[A-Z]?)\b", t)
        if m2:
            code = f"{m2.group(1)} {m2.group(2)}"
            rest = t[m2.end():].strip(" /")
            return code, (pretty_name(rest) if rest else None)
    if m:
        code = f"{m.group(1)}-{m.group(2)}"
        rest = t[m.end():].strip(" /")
        rest = re.sub(r"^(SR|US|CR)-\S+\s*", "", rest).strip(" /")
        if rest and re.search(r"\b(RP|RMP|RAMP|EXIT|ENT|ENTRANCE|ON RAMP|OFF RAMP)\b", rest):
            return code, "Ramp"
        if rest and not re.match(r"^[0-9A-Z]{1,4}-", rest):
            return code, pretty_name(rest)
        return code, None
    m = NAME_PREFIX.match(t)
    if m:
        rest = t[m.end():].strip()
        if re.match(r"^[0-9A-Z]{1,6}$", rest) and re.search(r"\d", rest):
            label = {"MU": "City route", "CR": "County road", "TR": "Township road", "TH": "Township road"}.get(m.group(1), "Route")
            return f"{label} {rest}", None
        t = re.sub(r"^\d+\s+(?=[A-Z])", "", rest) if m.group(1) in ("TS", "NS") else rest
        if not t:
            return None, None
    m = re.match(r"^SSR-\d+\s+(.*)$", t)
    if m:
        t = m.group(1)
    if "/" in t:
        t = t.split("/")[0].strip()
    return None, pretty_name(t) if t else None


ROUTE_SUFFIX = {"ALT", "BUS", "BYPASS", "BYP", "LOOP", "RAMP", "SPUR", "CONN", "EXT", "TRUCK", "FRONTAGE RD", "SERVICE RD", "ACCESS RD"}
# A direction of travel or a mile marker says where on a route a crash was. It is never the route's name.
ROUTE_POINT = re.compile(
    r"^(?:[NSEW]B(?: \d+)?|(?:NORTH|SOUTH|EAST|WEST)(?:BOUND)?|HW"
    r"|(?:.* )?(?:(?:MM|MP|MILE ?(?:MARKER|POST)) ?\d|\d[\d.]* ?(?:MM|MP)\b).*)$")
# Arkansas writes I-30 in section 23 as I-30-23. Everywhere else, and after a slash, the second number is part of the
# route: SR-1138-2, US-89/91.
SECTION = re.compile(r"^(?:I|US|SR)-\s*\d+[A-Z]*\s*-\s*\d+[A-Z]?-?$")
SECTION_STATES = {5}
# A lane, a side road or a business route names the group only when every report says so.
ROUTE_SIDE = re.compile(
    r"^(?:BU|BUSINESS|REVERSIBLE|EXPRESS(?: (?:LANES?|LN))?|HOV(?: (?:LANES?|LN))?"
    r"|(?:(?:N|S|E|W|(?:NORTH|SOUTH|EAST|WEST)(?:BOUND)?) )?(?:(?:FRONTAGE|FRNTG|SERVICE|SVC|SV|ACCESS|OUTER)(?: (?:RD|ROAD))?|SVC?RD)(?: (?:[NS]?[EW]?|[NSEW]B|NORTH|SOUTH|EAST|WEST))?)$")


def is_section(raw, st):
    return st in SECTION_STATES and bool(SECTION.match(raw.strip().upper()))


def side_kind(name):
    """What a name says about a lane or side road: Bus, Bu and Business/Main St all say it is the business route."""
    first = (name or "").upper().split("/")[0].strip()
    if re.match(r"BU(?:S|SINESS)?\b", first):
        return "business"
    return "side" if ROUTE_SIDE.match(first) else None


def names_no_route(name):
    return bool(ROUTE_POINT.match(name.upper()) or ROUTE_SIDE.match(name.upper()))


STREET_TYPES = {"ST", "AVE", "RD", "BLVD", "DR", "HWY", "LN", "PL", "WAY", "PKWY", "CT", "STREET", "ROAD", "AVENUE", "N", "S", "E", "W"}
DIRECTIONS = r"(?:N|S|E|W|NE|NW|SE|SW|NORTH|SOUTH|EAST|WEST|NB|SB|EB|WB)"


def pretty_name(t):
    t = t.strip(" /-")
    if t.startswith("(") and t.endswith(")"):
        t = t[1:-1]
    t = re.sub(r"^\d{3,}\s+(?!MILE\b)(?=[A-Z])", "", t)  # house numbers like "200 CHALMETTE DR"
    if not t or t.upper() in STREET_TYPES:
        return None
    return " ".join(title_word(w) for w in t.split(" ") if w)


def street_display(code, name):
    if code and name and name.upper() in ROUTE_SUFFIX:
        return f"{code} {name.lower()}"
    if code and name:
        return f"{name} ({code})"
    return name or code


def bare_name(name):
    """Street name without leading or trailing directions, for grouping (W Thomas Rd = E Thomas Rd)."""
    u = name.upper()
    u = re.sub(rf"^{DIRECTIONS}\s+(?=\S+\s+\S)", "", u)
    u = re.sub(rf"\s+{DIRECTIONS}$", "", u)
    return u


def pretty_street(raw, st=None):
    """Return (group_key, display_name) for a FARS TWAY_ID, or (None, None)."""
    code, name = parse_street(raw)
    if not code and not name:
        return None, None
    if code and name and is_section(raw, st):
        name = None
    return (code or name.upper()), street_display(code, name)


class StreetResolver:
    """Groups street names within one place: a plain name that is also signed as a
    route in the same place (Broad St and SR-611 Broad St) is merged into the route."""

    def __init__(self, crashes, idx):
        self.alias = {}
        self.st = crashes[idx[0]]["st"] if len(idx) else None
        names = collections.defaultdict(collections.Counter)
        for i in idx:
            for raw in (crashes[i]["tway"], crashes[i]["tway2"]):
                code, name = parse_street(raw)
                if code and name:
                    names[name.upper()][code] += 1
        for nm, codes in names.items():
            self.alias[bare_name(nm)] = codes.most_common(1)[0][0]

    def key(self, raw):
        code, name = parse_street(raw)
        if code:
            return code
        if name:
            b = bare_name(name)
            return self.alias.get(b, b)
        return None

    def reported_name(self, raws):
        """The most common name in a group of raw TWAY_IDs."""
        both = collections.Counter()
        any_ = collections.Counter()
        bare = set()
        for raw in raws:
            code, name = parse_street(raw)
            if name:
                bare.add(name.upper())
            if code and name and name.upper() not in ROUTE_SUFFIX:
                both[street_display(code, name)] += 1
            if code or name:
                any_[street_display(code, name)] += 1
        best = both.most_common(1)[0][0] if both else (any_.most_common(1)[0][0] if any_ else "Unnamed road")
        # W Thomas Rd and E Thomas Rd in one group: show "Thomas Rd"
        if len(bare) > 1 and len({bare_name(b) for b in bare}) == 1 and not both:
            best = pretty_name(bare_name(next(iter(bare))))
        return best or "Unnamed road"

    def display(self, raws):
        """Best display name for a group of raw TWAY_IDs. When the most common name is not a name for the route (Nb, Mm 326,
        Frontage Rd), use one that at least two reports agree on, or else the route number."""
        best = self.reported_name(raws)
        named = []
        said = None  # the route number and name behind best
        for raw in raws:
            code, name = parse_street(raw)
            shown = street_display(code, name)
            section = is_section(raw, self.st)
            if code and name and shown == best and not said:
                said = (code, name, section)
            if code or name:
                named.append((code, None if section else name, shown))
        if not said or not (said[2] or names_no_route(said[1])):
            return best
        kind = side_kind(said[1])
        if kind and all(side_kind(name) == kind for _, name, _ in named):
            return best
        plain = sum(1 for _, name, _ in named if not name)
        good = collections.Counter(shown for code, name, shown in named
                                   if code and name and re.match(r"(?!\d+[A-Z]? ).*[A-Z]{3}", name.upper()) and not names_no_route(name))
        for shown, n in good.most_common():
            # "I-44 ramp" also has to beat the reports that just say I-44.
            if n > (max(1, plain) if shown.startswith(said[0] + " ") else 1):
                return shown
        return said[0]


# ---------- geo helpers ----------
def meters(lat1, lon1, lat2, lon2):
    x = math.radians(lon2 - lon1) * math.cos(math.radians((lat1 + lat2) / 2))
    y = math.radians(lat2 - lat1)
    return 6371000 * math.hypot(x, y)


def load_year(folder, year):
    acc = {}
    a_path = find_file(folder, "accident.csv")
    for r in read_csv(a_path):
        st = to_int(r["STATE"])
        if st not in STATES:
            continue
        lat, lon = float(r["LATITUDE"]), float(r["LONGITUD"])
        if not (17 < lat < 72) or not (-180 < lon < -60):
            lat = lon = None
        flags = 0
        lgt = r.get("LGT_CONDNAME", "")
        if lgt.startswith("Dark"):
            flags |= F_DARK
        if lgt == "Dark - Not Lighted":
            flags |= F_DARK_UNLIT
        if r.get("RELJCT2NAME") in ("Intersection", "Intersection-Related"):
            flags |= F_INTX
        mc = r.get("MAN_COLLNAME", "")
        if mc == "Front-to-Front":
            flags |= F_HEADON
        elif mc == "Angle":
            flags |= F_ANGLE
        elif mc == "Front-to-Rear":
            flags |= F_REAR
        if r.get("RUR_URBNAME") == "Urban":
            flags |= F_URBAN
        wz = r.get("WRK_ZONENAME", "None")
        if wz and wz not in ("None", "Not Reported", "Reported as Unknown"):
            flags |= F_WORKZONE
        city = r.get("CITYNAME", "").strip().upper()
        county = re.sub(r"\s*\(\d+\)\s*$", "", r.get("COUNTYNAME", "").strip().upper())
        # FARS codes New York City inconsistently (New York City, New York, Middle Village...).
        # The five borough counties are exactly the city, so use them.
        if st == 36 and county in NYC_COUNTIES:
            city = "NEW YORK CITY"
        elif st == 36 and city in ("NEW YORK CITY", "NEW YORK", "MIDDLE VILLAGE"):
            city = ""
        acc[r["ST_CASE"]] = {
            "st": st, "year": year, "month": to_int(r["MONTH"]), "day": to_int(r["DAY"]),
            "dow": to_int(r["DAY_WEEK"]), "hour": to_int(r["HOUR"]),
            "lat": lat, "lon": lon, "k": to_int(r["FATALS"], 0), "flags": flags,
            "own": OWNER.get(r.get("RD_OWNERNAME", ""), 0),
            "fs": FUNC.get(r.get("FUNC_SYSNAME", ""), 0),
            "mc0": mc.startswith("The First Harmful Event was Not"),
            "tway": r.get("TWAY_ID", ""), "tway2": r.get("TWAY_ID2", ""),
            "city": "" if city in BAD_PLACE else city,
            "county": "" if county in BAD_PLACE else county,
            "countyCode": to_int(r["COUNTY"]),
            "ped": 0, "bike": 0, "moto": 0,
        }

    fatal_peds = set()
    for r in read_csv(find_file(folder, "person.csv")):
        a = acc.get(r["ST_CASE"])
        if not a or not r.get("INJ_SEVNAME", "").startswith("Fatal"):
            continue
        pt = r.get("PER_TYPNAME", "")
        age = to_int(r.get("AGE"), 999)
        if pt == "Pedestrian":
            a["ped"] += 1
            fatal_peds.add((r["ST_CASE"], r["PER_NO"]))
            if 65 <= age < 120:
                a["flags"] |= F_OLDER_PED
        elif pt in ("Bicyclist", "Other Pedalcyclist", "Other Cyclist"):
            a["bike"] += 1
        elif pt.startswith(("Driver", "Passenger")) and 80 <= to_int(r.get("BODY_TYP"), 0) <= 89:
            a["moto"] += 1
        if 0 <= age < 16:
            a["flags"] |= F_CHILD

    for r in read_csv(find_file(folder, "vehicle.csv")):
        a = acc.get(r["ST_CASE"])
        if not a:
            continue
        if r.get("SPEEDRELNAME", "").startswith("Yes"):
            a["flags"] |= F_SPEED
        if r.get("HIT_RUNNAME") == "Yes":
            a["flags"] |= F_HITRUN
        if r.get("DR_DRINKNAME") == "Yes":
            a["flags"] |= F_DRUNK

    pb = find_file(folder, "pbtype.csv")
    if pb:
        for r in read_csv(pb):
            a = acc.get(r["ST_CASE"])
            if not a or (r["ST_CASE"], r["PER_NO"]) not in fatal_peds:
                continue
            if r.get("PEDLOCNAME") == "Not At Intersection":
                a["flags"] |= F_PED_MID
            if r.get("PEDCGPNAME") == "Walking/Running Along Roadway":
                a["flags"] |= F_PED_ALONG
            if r.get("PBCWALKNAME") == "Yes":
                a["flags"] |= F_PED_XWALK

    for a in acc.values():
        if a["mc0"] and a["ped"] == 0 and a["bike"] == 0:
            a["flags"] |= F_SINGLE
    return list(acc.values())


def find_hotspots(crashes):
    """Greedy fixed-radius clustering: repeatedly take the spot with the most
    not-yet-assigned fatal crashes within HOTSPOT_RADIUS_M."""
    cell = 0.004  # degrees, about 440 m of latitude
    grid = collections.defaultdict(list)
    pts = [(i, c["lat"], c["lon"]) for i, c in enumerate(crashes) if c["lat"] is not None]
    for i, lat, lon in pts:
        grid[(int(lat / cell), int(lon / cell))].append(i)

    def neighbours(i):
        lat, lon = crashes[i]["lat"], crashes[i]["lon"]
        gx, gy = int(lat / cell), int(lon / cell)
        out = []
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for j in grid.get((gx + dx, gy + dy), ()):
                    if meters(lat, lon, crashes[j]["lat"], crashes[j]["lon"]) <= HOTSPOT_RADIUS_M:
                        out.append(j)
        return out

    nb = {i: neighbours(i) for i, _, _ in pts}
    used = set()
    spots = []
    order = sorted(nb, key=lambda i: (-len(nb[i]), -sum(crashes[j]["k"] for j in nb[i])))
    while True:
        best, best_members, best_score = None, None, None
        for i in order:
            if len(nb[i]) < HOTSPOT_MIN_CRASHES:
                break
            if best_score is not None and len(nb[i]) < best_score[0]:
                break
            members = [j for j in nb[i] if j not in used]
            if len(members) < HOTSPOT_MIN_CRASHES:
                continue
            score = (len(members), sum(crashes[j]["k"] for j in members))
            if best_score is None or score > best_score:
                best, best_members, best_score = i, members, score
        if best is None:
            break
        used.update(best_members)
        spots.append(best_members)
    return spots


def name_for(crashes, idx):
    res = StreetResolver(crashes, idx)
    main = collections.Counter()
    cross = collections.Counter()
    raws = collections.defaultdict(list)
    for i in idx:
        k1 = res.key(crashes[i]["tway"])
        if k1:
            main[k1] += 1
            raws[k1].append(crashes[i]["tway"])
        k2 = res.key(crashes[i]["tway2"])
        if k2:
            cross[k2] += 1
            raws[k2].append(crashes[i]["tway2"])
    if not main:
        return "Unnamed road"
    mk = main.most_common(1)[0][0]
    ck = next((k for k, _ in cross.most_common() if k != mk), None)
    if not ck:
        ck = next((k for k, _ in main.most_common() if k != mk), None)
    a = res.display(raws[mk])
    return f"{a} & {res.display(raws[ck])}" if ck else a


def is_highway(crashes, idx):
    hw = sum(1 for i in idx if crashes[i]["fs"] in (1, 2) or crashes[i]["tway"].strip().upper().startswith("I-"))
    return hw * 2 > len(idx)


SMALL_IN_HYPHENS = {"ON", "BY", "THE", "OF", "IN", "UPON"}


def place_word(w):
    """Title case that also handles Winston-Salem, Hastings-on-Hudson, O'Fallon and ʻEwa."""
    if "-" in w and not re.search(r"\d", w):
        parts = w.split("-")
        return "-".join(p.lower() if i and p in SMALL_IN_HYPHENS else place_word(p) for i, p in enumerate(parts))
    m = re.match(r"^([A-Z]['ʻ]|ʻ)(.+)$", w)
    if m:
        return m[1] + title_word(m[2])
    return title_word(w)


def place_label(name):
    return " ".join(place_word(w) for w in name.split(" ")) if name else ""


def place_key(name):
    """One key for every way police reports spell a place: Saint Louis, St. Louis and St Louis; Mc Carr and McCarr."""
    t = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode()
    t = re.sub(r"\b(SAINT|ST)\b\.?", "ST", t)
    t = re.sub(r"\b(SAINTE|STE)\b\.?", "STE", t)
    t = re.sub(r"\b(MOUNT|MT)\b\.?", "MT", t)
    t = re.sub(r"\bSPGS\b\.?", "SPRINGS", t)
    t = re.sub(r"\bHTS\b\.?", "HEIGHTS", t)
    return re.sub(r"[^A-Z0-9]", "", t)


# Places whose usual spelling is not the one the rules below would pick.
PLACE_SPELLING = {"TX": {"LACYLAKEVIEW": "LACY LAKEVIEW"}}


def spell_place(variants, abbr):
    """The spelling to show for one place, given {spelling: crashes}. Marks and joined words carry information the
    plain versions lost (Wilkes-Barre, O'Fallon, McCarr, Southlake), so they win over more common plain spellings."""
    known = PLACE_SPELLING.get(abbr, {}).get(place_key(next(iter(variants))))
    if known:
        return known
    best = max(variants, key=lambda v: (bool(re.search(r"[-'ʻ]|[^\x00-\x7f]", v)), -len(v.split(" ")), variants[v], v))
    if len(variants) > 1:
        best = re.sub(r"\b(SAINT|ST)\b\.?(?= )", "ST.", best)
        best = re.sub(r"\b(SAINTE|STE)\b\.?(?= )", "STE.", best)
        best = re.sub(r"\bMT\b\.?(?= )", "MOUNT", best)
        best = re.sub(r"(?<= )SPGS\b\.?", "SPRINGS", best)
        best = re.sub(r"(?<= )HTS\b\.?", "HEIGHTS", best)
    return best


def merge_places(cs, field, abbr):
    """Give every crash in a state one spelling per place. Returns {spelling: [other spellings it replaced]}."""
    groups = collections.defaultdict(collections.Counter)
    for c in cs:
        if c[field]:
            # Hawaiian names use a letter the files write as a backtick or a stray control character.
            mark = "ʻ" if abbr == "HI" else "'"
            c[field] = re.sub("[`\x91\u2018\u2019]", mark, c[field])
            groups[place_key(c[field])][c[field]] += 1
            c[field + "_reported"] = c[field]
    spelled = {k: spell_place(v, abbr) for k, v in groups.items()}
    for c in cs:
        if c[field]:
            c[field] = spelled[place_key(c[field])]
    return {spelled[k]: [name for name, _ in v.most_common()] for k, v in groups.items()}


def streets_of(cs, idx, name=StreetResolver.display):
    """Every street in one place with at least two fatal crashes, deadliest first."""
    res = StreetResolver(cs, idx)
    streets = collections.defaultdict(list)
    for i in idx:
        k = res.key(cs[i]["tway"])
        if k:
            streets[k].append(i)
    out = []
    for sidxs in streets.values():
        if len(sidxs) < 2:
            continue
        out.append({"name": name(res, [cs[i]["tway"] for i in sidxs]), "highway": is_highway(cs, sidxs), "crashes": len(sidxs),
                    "deaths": sum(cs[i]["k"] for i in sidxs),
                    "ped": sum(cs[i]["ped"] for i in sidxs), "idx": sorted(sidxs)})
    out.sort(key=lambda t: (-t["deaths"], -t["crashes"]))
    return out


def shown_streets(streets):
    return [t for t in streets if not t["highway"]][:15] + [t for t in streets if t["highway"]][:8]


def keep_street_links(cs, idx, kind, streets, shown):
    """Street links use the street's name. Work out the names the site showed while each spelling of this place was its
    own page, and make every one of them still open: as an alias, or from the returned list of streets not shown."""
    more = []
    by_spelling = collections.defaultdict(list)
    for i in idx:
        by_spelling[cs[i][kind + "_reported"]].append(i)
    # Spellings that only differ in dots and hyphens shared one address, so either page could be the one behind a link.
    for part in by_spelling.values():
        for old in shown_streets(streets_of(cs, part, StreetResolver.reported_name)):
            if any(old["name"] == t["name"] for t in shown + more):
                continue
            now = max(streets, key=lambda t: len(set(t["idx"]) & set(old["idx"])))
            if not any(now is t for t in shown + more):
                more.append(now)
            if now["name"] != old["name"] and old["name"] not in now.get("aliases", []):
                now.setdefault("aliases", []).append(old["name"])
                # Each half of the town may have known this route by another street's name. Then neither fits all of it, so
                # use the number. If it is one name written two ways (Florida, Florida Turnpike), keep the fuller one, but
                # E Maryland Ave and Maryland Ave together are Maryland Ave.
                is_ = re.match(r"^(.+) \((.+)\)$", now["name"])
                was = re.match(r"^(.+) \((.+)\)$", old["name"])
                if len(by_spelling) > 1 and is_ and (old["name"] == is_[2] or was and was[2] == is_[2] and not names_no_route(was[1])):
                    x, y = bare_name(was[1]).split() if was else [], bare_name(is_[1]).split()
                    same = was and (len(x) > 1 and x[:-1] == y[:-1] or x[: len(y)] == y or y[: len(x)] == x)
                    best = max(was[0], is_[0], key=len) if same else is_[2]
                    if x == y:
                        best = street_display(is_[2], pretty_name(" ".join(x)))
                    if best != now["name"]:
                        now["aliases"] = [a for a in [*now["aliases"], now["name"]] if a != best]
                        now["name"] = best
    return more


def slug(label):
    return re.sub(r"[^a-z0-9]+", "-", label.lower()).strip("-")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--years", default="2020-2024")
    args = ap.parse_args()
    y0, y1 = (int(x) for x in args.years.split("-"))
    years = list(range(y0, y1 + 1))

    crashes = []
    for y in years:
        folder = os.path.join(args.raw, str(y), f"FARS{y}NationalCSV")
        print(f"reading {y}", file=sys.stderr)
        crashes.extend(load_year(folder, y))
    print(f"{len(crashes)} fatal crashes", file=sys.stderr)

    os.makedirs(os.path.join(args.out, "states"), exist_ok=True)

    by_state = collections.defaultdict(list)
    for c in crashes:
        by_state[c["st"]].append(c)

    flag_names = ["dark", "darkUnlit", "intersection", "speeding", "drunk", "hitRun", "pedMidblock",
                  "pedAlong", "headOn", "angle", "rearEnd", "singleVehicle", "urban", "workZone",
                  "child", "olderPed", "pedCrosswalk"]

    def baseline(cs):
        n = len(cs)
        deaths = sum(c["k"] for c in cs)
        out = {"crashes": n, "deaths": deaths,
               "pedDeaths": sum(c["ped"] for c in cs), "bikeDeaths": sum(c["bike"] for c in cs),
               "motoDeaths": sum(c["moto"] for c in cs),
               "pedCrashes": sum(1 for c in cs if c["ped"] > 0),
               "bikeCrashes": sum(1 for c in cs if c["bike"] > 0),
               "motoCrashes": sum(1 for c in cs if c["moto"] > 0)}
        for b, name in enumerate(flag_names):
            out[name] = sum(1 for c in cs if c["flags"] & (1 << b))
        own = collections.Counter(c["own"] for c in cs)
        out["owner"] = {str(k): v for k, v in sorted(own.items())}
        return out

    national = {
        "source": "NHTSA Fatality Analysis Reporting System (FARS)",
        "sourceUrl": "https://www.nhtsa.gov/research-data/fatality-analysis-reporting-system-fars",
        "years": years,
        "built": date.today().isoformat(),
        "flagNames": flag_names,
        "all": baseline(crashes),
        "urban": baseline([c for c in crashes if c["flags"] & F_URBAN]),
        "rural": baseline([c for c in crashes if not c["flags"] & F_URBAN]),
        "byYear": {str(y): {"crashes": sum(1 for c in crashes if c["year"] == y),
                            "deaths": sum(c["k"] for c in crashes if c["year"] == y),
                            "pedDeaths": sum(c["ped"] for c in crashes if c["year"] == y)} for y in years},
        "states": [],
        "topSpots": [],
    }

    places_index = []
    all_spots = []
    grid = collections.Counter()

    for st, cs in sorted(by_state.items()):
        abbr, sname = STATES[st]
        cs.sort(key=lambda c: (c["year"], c["month"], c["day"]))
        spellings = {"city": merge_places(cs, "city", abbr), "county": merge_places(cs, "county", abbr)}
        # string tables
        strings = []
        sidx = {}

        def s(v):
            if v not in sidx:
                sidx[v] = len(strings)
                strings.append(v)
            return sidx[v]

        cols = {k: [] for k in ("lat", "lon", "y", "m", "d", "w", "h", "k", "ped", "bike", "moto",
                                 "f", "own", "fs", "st1", "st2", "city", "county")}
        for c in cs:
            k1, d1 = pretty_street(c["tway"], st)
            k2, d2 = pretty_street(c["tway2"], st)
            cols["lat"].append(round(c["lat"], 5) if c["lat"] is not None else None)
            cols["lon"].append(round(c["lon"], 5) if c["lon"] is not None else None)
            cols["y"].append(c["year"]); cols["m"].append(c["month"]); cols["d"].append(c["day"])
            cols["w"].append(c["dow"]); cols["h"].append(c["hour"]); cols["k"].append(c["k"])
            cols["ped"].append(c["ped"]); cols["bike"].append(c["bike"]); cols["moto"].append(c["moto"])
            cols["f"].append(c["flags"]); cols["own"].append(c["own"]); cols["fs"].append(c["fs"])
            cols["st1"].append(s(d1 or "")); cols["st2"].append(s(d2 or ""))
            cols["city"].append(s(place_label(c["city"])))
            cols["county"].append(s(place_label(c["county"]) + " County" if c["county"] else ""))
            if c["lat"] is not None:
                grid[(round(c["lon"] * 10) / 10, round(c["lat"] * 10) / 10)] += c["k"]

        # hotspots
        spots = []
        for members in find_hotspots(cs):
            mem = sorted(members)
            lat = sum(cs[i]["lat"] for i in mem) / len(mem)
            lon = sum(cs[i]["lon"] for i in mem) / len(mem)
            city = collections.Counter(cs[i]["city"] for i in mem if cs[i]["city"]).most_common(1)
            county = collections.Counter(cs[i]["county"] for i in mem if cs[i]["county"]).most_common(1)
            spot = {
                "id": f"{abbr}-{len(spots) + 1}",
                "name": name_for(cs, mem),
                "highway": is_highway(cs, mem),
                "place": place_label(city[0][0]) if city else (place_label(county[0][0]) + " County" if county else ""),
                "state": abbr,
                "lat": round(lat, 5), "lon": round(lon, 5),
                "crashes": len(mem), "deaths": sum(cs[i]["k"] for i in mem),
                "ped": sum(cs[i]["ped"] for i in mem), "bike": sum(cs[i]["bike"] for i in mem),
                "idx": mem,
            }
            spots.append(spot)
        spots.sort(key=lambda p: (-p["deaths"], -p["crashes"]))
        for n, p in enumerate(spots):
            p["rank"] = n + 1
            p["id"] = f"{abbr}-{n + 1}"  # ids follow the state ranking
        all_spots.extend(spots)

        # places: cities and counties
        def place_block(kind, key_fn, label_fn):
            groups = collections.defaultdict(list)
            for i, c in enumerate(cs):
                key = key_fn(c)
                if key:
                    groups[key].append(i)
            out = []
            for key, idx in groups.items():
                pts = [(cs[i]["lat"], cs[i]["lon"]) for i in idx if cs[i]["lat"] is not None]
                if not pts:
                    continue
                lats = sorted(p[0] for p in pts)
                lons = sorted(p[1] for p in pts)
                lo = lambda arr: arr[int(len(arr) * 0.03)]
                hi = lambda arr: arr[min(len(arr) - 1, int(len(arr) * 0.97))]
                top_streets = streets_of(cs, idx)
                shown = shown_streets(top_streets)
                more = keep_street_links(cs, idx, kind, top_streets, shown)
                label = label_fn(key)
                # Keep the address the most common spelling already had, and remember the others so old links still work.
                ids = list(dict.fromkeys(f"{abbr}-{kind[:2]}-{slug(label_fn(v))}" for v in spellings[kind][key]))
                pid = ids[0]
                out.append({
                    "id": pid, **({"aliases": ids[1:]} if len(ids) > 1 else {}), "name": label, "kind": kind, "state": abbr,
                    "center": [round(sorted(lons)[len(lons) // 2], 4), round(sorted(lats)[len(lats) // 2], 4)],
                    "bbox": [round(lo(lons), 4), round(lo(lats), 4), round(hi(lons), 4), round(hi(lats), 4)],
                    "crashes": len(idx), "deaths": sum(cs[i]["k"] for i in idx),
                    "ped": sum(cs[i]["ped"] for i in idx), "bike": sum(cs[i]["bike"] for i in idx),
                    "streets": shown, **({"moreStreets": more} if more else {}),
                })
            return out

        cities = place_block("city", lambda c: c["city"], place_label)
        counties = place_block("county", lambda c: c["county"], lambda k: place_label(k) + " County")
        for p in cities + counties:
            places_index.append({k: p[k] for k in ("id", "name", "kind", "state", "center", "bbox", "deaths", "ped")})

        lats = sorted(c["lat"] for c in cs if c["lat"] is not None)
        lons = sorted(c["lon"] for c in cs if c["lon"] is not None)
        bbox = [round(lons[int(len(lons) * 0.005)], 3), round(lats[int(len(lats) * 0.005)], 3),
                round(lons[int(len(lons) * 0.995) - 1], 3), round(lats[int(len(lats) * 0.995) - 1], 3)]
        state_summary = {"abbr": abbr, "name": sname, "fips": st, "bbox": bbox,
                         "crashes": len(cs), "deaths": sum(c["k"] for c in cs),
                         "ped": sum(c["ped"] for c in cs), "bike": sum(c["bike"] for c in cs),
                         "spots": len(spots),
                         "byYear": {str(y): sum(c["k"] for c in cs if c["year"] == y) for y in years}}
        national["states"].append(state_summary)

        with open(os.path.join(args.out, "states", f"{abbr}.json"), "w") as f:
            json.dump({"state": state_summary, "strings": strings, "cols": cols, "spots": spots,
                       "places": cities + counties}, f, separators=(",", ":"))
        print(f"{abbr}: {len(cs)} crashes, {len(spots)} spots, {len(cities)} cities", file=sys.stderr)

    all_spots.sort(key=lambda p: (-p["deaths"], -p["crashes"]))
    for n, p in enumerate(all_spots):
        p["usRank"] = n + 1
    national["topSpots"] = [{k: v for k, v in p.items() if k != "idx"} for p in all_spots[:50]]
    national["spotCount"] = len(all_spots)
    national["placeCount"] = len(places_index)

    with open(os.path.join(args.out, "national.json"), "w") as f:
        json.dump(national, f, separators=(",", ":"))
    places_index.sort(key=lambda p: -p["deaths"])
    with open(os.path.join(args.out, "places.json"), "w") as f:
        json.dump(places_index, f, separators=(",", ":"))
    with open(os.path.join(args.out, "grid.json"), "w") as f:
        json.dump([[lon, lat, k] for (lon, lat), k in grid.items()], f, separators=(",", ":"))
    with open(os.path.join(args.out, "spots.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["id", "us_rank", "state_rank", "name", "place", "state", "lat", "lon", "fatal_crashes", "deaths",
                    "pedestrian_deaths", "bicyclist_deaths", "highway", "map_url"])
        for p in all_spots:
            w.writerow([p["id"], p["usRank"], p["rank"], p["name"], p["place"], p["state"], p["lat"], p["lon"], p["crashes"],
                        p["deaths"], p["ped"], p["bike"], int(p["highway"]), f"https://streetcase.vercel.app/map?spot={p['id']}"])
    with open(os.path.join(args.out, "places.csv"), "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["id", "name", "kind", "state", "deaths", "pedestrian_deaths", "center_lon", "center_lat", "west", "south", "east", "north"])
        for p in places_index:
            w.writerow([p["id"], p["name"], p["kind"], p["state"], p["deaths"], p["ped"], *p["center"], *p["bbox"]])
    national["noLocation"] = sum(1 for c in crashes if c["lat"] is None)
    with open(os.path.join(args.out, "national.json"), "w") as f:
        json.dump(national, f, separators=(",", ":"))
    spots_index = [[p["lon"], p["lat"], p["deaths"], p["id"]] for p in all_spots]
    with open(os.path.join(args.out, "spots.json"), "w") as f:
        json.dump(spots_index, f, separators=(",", ":"))
    print(f"done: {len(all_spots)} hotspots, {len(places_index)} places", file=sys.stderr)


if __name__ == "__main__":
    main()
