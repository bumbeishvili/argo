"""Download everything a story's map is built from. Safe to rerun: existing files are kept.

  python3 tools/fetch_data.py <story>

  elevation  Mapzen "terrarium" tiles on AWS Open Data (SRTM underneath, about 225 m per pixel at zoom 9)
  vectors    Natural Earth 1:10m (public domain): countries, rivers, lakes, roads, towns
"""
import math
import os
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from mapcfg import DATA, REGION, RIVERS, ZOOM, tile_range

NE = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/"
NE_FILES = [
    "ne_10m_admin_0_countries.geojson",
    "ne_10m_admin_0_disputed_areas.geojson",
    "ne_10m_lakes.geojson",
    "ne_10m_roads.geojson",
    "ne_10m_populated_places_simple.geojson",
    "ne_10m_admin_0_boundary_lines_land.geojson",
    *(name + ".geojson" for name in RIVERS),
]
TILES = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"


def get(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return "kept"
    os.makedirs(os.path.dirname(path), exist_ok=True)
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "relief-map-builder"})
            with urllib.request.urlopen(req, timeout=60) as r:
                body = r.read()
            with open(path + ".part", "wb") as f:
                f.write(body)
            os.replace(path + ".part", path)
            return "ok"
        except Exception as e:  # noqa: BLE001 - retried, then reported
            err = e
    return f"FAILED {err}"


def main():
    jobs = [(NE + n, os.path.join(DATA, "ne", n)) for n in NE_FILES]
    x0, x1, y0, y1 = tile_range()
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            jobs.append((TILES.format(z=ZOOM, x=x, y=y), os.path.join(DATA, "tiles", str(ZOOM), str(x), f"{y}.png")))
    print(f"region {REGION}  zoom {ZOOM}: {x1 - x0 + 1} x {y1 - y0 + 1} tiles, {len(jobs)} files")
    bad = 0
    with ThreadPoolExecutor(24) as pool:
        for i, (job, res) in enumerate(zip(jobs, pool.map(lambda j: get(*j), jobs))):
            if res.startswith("FAILED"):
                bad += 1
                print(job[0], res)
            if i % 200 == 0:
                print(f"  {i}/{len(jobs)}", flush=True)
    print("done, failures:", bad)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
