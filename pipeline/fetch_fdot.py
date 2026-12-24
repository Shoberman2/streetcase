"""Download Florida's crash records (all severities) from the FDOT State Safety Office public GIS service.

    python3 -I pipeline/fetch_fdot.py --out ../rawdata/fdot --years 2014-2018

Writes one gzipped NDJSON file per year (one crash per line, attributes only). The service is
public (https://gis.fdot.gov/arcgis/rest/services/sso/ssogis/FeatureServer, one layer per year)
but sits behind a web application firewall that rejects requests without ordinary browser
headers. Pages are fetched one at a time per year, ordered by OBJECTID, 2,000 records each.
"""
import argparse
import gzip
import json
import os
import sys
import threading
import time
import urllib.parse
import urllib.request

BASE = "https://gis.fdot.gov/arcgis/rest/services/sso/ssogis/FeatureServer"
FIELDS = [
    "OBJECTID", "CALENDAR_YEAR", "CRASH_DATE", "CRASH_TIME", "ON_ROADWAY_NAME", "INT_ROADWAY_NAME",
    "INJSEVER", "NUMBER_OF_INJURED", "NUMBER_OF_SERIOUS_INJURIES", "NUMBER_OF_KILLED",
    "PEDESTRIAN_RELATED_IND", "BICYCLIST_RELATED_IND", "MOTORCYCLE_INVOLVED_IND", "INTERSECTION_IND",
    "LGHT_COND_CD", "SPEEDING_IND", "AGGRESSIVE_DRIVING_IND", "IMPAIRED_DRIVER_IND", "DISTRACTED_DRIVER_IND",
    "LANE_DEPARTURE_IND", "WRONGWAY_IND", "GEO_URBAN_RURAL_IND", "IMPCT_TYP_CD", "DHSRDSYS",
    "COUNTY_TXT", "DHSCNTYCTY", "IN_TOWN_FLAG", "SPEED_LIMIT", "LATITUDE", "LONGITUDE",
]
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
    "Sec-Fetch-Mode": "navigate",
    "Sec-Fetch-Site": "none",
    "Sec-Fetch-Dest": "document",
}
PAGE = 2000
lock = threading.Lock()


def log(msg):
    with lock:
        print(time.strftime("%H:%M:%S"), msg, flush=True)


def get(url, tries=6):
    for n in range(tries):
        try:
            req = urllib.request.Request(url, headers=HEADERS)
            with urllib.request.urlopen(req, timeout=120) as r:
                body = r.read()
            d = json.loads(body)
            if "error" in d:
                raise RuntimeError(d["error"])
            return d
        except Exception as e:  # network hiccup, firewall page or server error: back off and retry
            wait = 5 * (2 ** n)
            log(f"retry in {wait}s after: {str(e)[:160]}")
            time.sleep(wait)
    raise RuntimeError(f"giving up on {url}")


def count(year):
    q = urllib.parse.urlencode({"where": "1=1", "returnCountOnly": "true", "f": "json"})
    return get(f"{BASE}/{year}/query?{q}")["count"]


def fetch_year(year, out_dir):
    path = os.path.join(out_dir, f"{year}.ndjson.gz")
    tmp = path + ".part"
    expected = count(year)
    log(f"{year}: {expected:,} crashes to fetch")
    last, got = -1, 0
    with gzip.open(tmp, "wt", encoding="utf-8") as f:
        while True:
            q = urllib.parse.urlencode({
                "where": f"OBJECTID > {last}",
                "outFields": ",".join(FIELDS),
                "orderByFields": "OBJECTID",
                "resultRecordCount": PAGE,
                "returnGeometry": "false",
                "f": "json",
            })
            feats = get(f"{BASE}/{year}/query?{q}").get("features", [])
            if not feats:
                break
            for ft in feats:
                f.write(json.dumps(ft["attributes"], separators=(",", ":")) + "\n")
            got += len(feats)
            last = feats[-1]["attributes"]["OBJECTID"]
            if got % 50000 < PAGE:
                log(f"{year}: {got:,} / {expected:,}")
            time.sleep(0.2)  # be gentle with a public server
    if got != expected:
        # Only a complete year gets its final name: the next run skips years that have one.
        raise RuntimeError(f"got {got:,} rows but the service reported {expected:,}. Run again to retry this year.")
    os.replace(tmp, path)
    log(f"{year}: done, {got:,} rows")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--years", default="2014-2018")
    ap.add_argument("--workers", type=int, default=2)
    a = ap.parse_args()
    lo, hi = (int(x) for x in a.years.split("-"))
    os.makedirs(a.out, exist_ok=True)
    years = [y for y in range(lo, hi + 1) if not os.path.exists(os.path.join(a.out, f"{y}.ndjson.gz"))]
    pending = list(years)
    failed = []

    def worker():
        while True:
            with lock:
                if not pending:
                    return
                y = pending.pop(0)
            try:
                fetch_year(y, a.out)
            except Exception as e:
                failed.append(y)
                log(f"{y}: FAILED, {e}")

    threads = [threading.Thread(target=worker) for _ in range(max(1, min(a.workers, len(years))))]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    if failed:
        log(f"not complete: {', '.join(map(str, sorted(failed)))}")
        return 1
    log("all years done")


if __name__ == "__main__":
    sys.exit(main())
