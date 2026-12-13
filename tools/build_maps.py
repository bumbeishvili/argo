"""Turn the downloaded data into the two images Blender needs. All of it goes to build/<story>/:

  height_dm.npy   ground height in decimetres (uint16), sea flattened, land lifted a hair above it
  albedo.jpg      the printed sheet: elevation tints, neighbours in dark ink, rivers, roads,
                  borders, graticule, town dots, with no shading at all (the light is Blender's job)
  labels.png      every name, on a transparent ground
  labels_far.png  the larger names of the wide views, with their own dots and leader lines
  names_near.json, names_far.json   the room each name takes on the sheet, so that the page can take a
                  name away where its own words stand
  label_sheet_dm.npy   the smooth surface the names are laid on, resting on the summits
  route.json      the story's road, stop to stop: by sea, and on foot where its stops are inland (see voyage.py)
  route.png       the same road as ink, for stills that show the whole of it
  preview_flat.jpg     the whole sheet with names and route, for checking placement without rendering

Run:  python3 tools/build_maps.py <story>          (a minute or two; the road is only recomputed when its stops change)
      python3 tools/build_maps.py <story> --far    (a few seconds: only labels_far.png, and preview_far.jpg to check it by)
"""
import json
import math
import os
import sys
import time

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mapcfg  # noqa: E402 - first: it finds the story, whose own labels and voyage are imported next
import labels as L  # noqa: E402
import region as R  # noqa: E402
import voyage as V  # noqa: E402
from mapcfg import (BUILD, DATA, FINE, GRATICULE_DEG, LAKES, REGION, RIVERS, ROADS, STRAITS, SUBJECT, TEX_SCALE, TILE, ZOOM,  # noqa: E402
                    dem_size, metres_per_px, pixel_origin, tile_range, units_per_px)

Image.MAX_IMAGE_PIXELS = None

SS = 2  # line work is drawn this many times larger, then shrunk, for clean edges
COAST_M = 260.0  # land stands this far above the sea sheet, like a cut-out slab: every coast throws a shadow on the water
SMOOTH_PX = 0.7 * FINE  # the ground is softened by this many elevation pixels: rounder forms, fewer needles
SHEET_CELL = 3 * FINE  # the label surface is this many elevation pixels per cell
LAKE_DROP_M = 60.0  # a lake that is put back (region.LAKES) lies this far below its shore, so the shore shows in the light
LAND_GAP_KM = 0.01  # where the road leaves the sea, the way ashore counts as this much of it

DW, DH = dem_size()
TW, TH = int(DW * TEX_SCALE), int(DH * TEX_SCALE)
OX, OY = pixel_origin()

F_DIN = "/System/Library/Fonts/Supplemental/DIN Condensed Bold.ttf"
F_AVC = "/System/Library/Fonts/Avenir Next Condensed.ttc"  # 2 demi, 5 medium, 6 medium italic, 3 demi italic

PAPER = (212, 206, 196)
LAKE = (146, 150, 148)
INK = (30, 27, 25)
PALE = (226, 223, 214)
RED = (132, 38, 26)  # the story's stops and its road
RED_PALE = (240, 190, 160)

# Elevation tints, metres -> sRGB. The story's own country (region.SUBJECT) gets the colour; everything else is the
# same land in dark ink. A story may bring its own tints (region.RAMP); these were made for Georgia.
RAMP_HOME = getattr(R, "RAMP", [
    (0, (156, 160, 120)), (150, (168, 168, 124)), (400, (184, 177, 129)), (800, (190, 172, 124)),
    (1200, (184, 158, 112)), (1700, (168, 137, 97)), (2200, (146, 114, 82)), (2800, (122, 92, 68)),
    (3400, (100, 75, 58)), (4200, (84, 63, 51)), (5700, (74, 55, 47)),
])
RAMP_NB = [
    (0, (142, 139, 110)), (300, (131, 127, 101)), (800, (113, 108, 88)), (1500, (93, 87, 72)),
    (2500, (74, 68, 59)), (3500, (60, 55, 51)), (5700, (52, 48, 46)),
]

# name -> (font file, face index, size px, colour, opacity)
TOWN_STYLE = {
    "cap": (F_DIN, 0, 104, INK, 1.0),
    "big": (F_DIN, 0, 84, INK, 1.0),
    "mid": (F_DIN, 0, 64, INK, 1.0),
    "mid_pale": (F_DIN, 0, 64, PALE, 0.92),
    "small": (F_DIN, 0, 50, INK, 0.95),
    "sea": (F_DIN, 0, 58, INK, 0.85),
    "note": (F_AVC, 6, 56, INK, 0.80),
    "nb": (F_DIN, 0, 56, PALE, 0.85),
    "stop": (F_DIN, 0, 88, RED, 1.0),
    "stop_pale": (F_DIN, 0, 88, RED_PALE, 0.96),
    "peak": (F_AVC, 2, 40, INK, 0.95),
    "peak_nb": (F_AVC, 2, 40, PALE, 0.85),
}
AREA_STYLE = {
    "country": (F_DIN, 0, 250, (252, 251, 247), 1.0),
    "neighbour": (F_DIN, 0, 150, PALE, 0.78),
    "land": (F_DIN, 0, 84, PALE, 0.62),
    "sea": (F_AVC, 6, 170, (112, 76, 64), 0.80),
    "sea_mid": (F_AVC, 6, 110, (112, 76, 64), 0.80),
    "sea_small": (F_AVC, 6, 66, (112, 76, 64), 0.80),
    "sea_inner": (F_AVC, 6, 66, (112, 76, 64), 0.80),
    "region": (F_AVC, 2, 44, (46, 39, 33), 0.86),
    "region_pale": (F_AVC, 2, 44, PALE, 0.80),
    "myth": (F_AVC, 3, 66, RED, 0.92),
    "range": (F_AVC, 6, 70, PALE, 0.62),
}
# The same names again for the wide views (the opening, the closing, a long way out in "Explore the map"),
# where the sizes above are too small to read. Sizes are in the sheet's pixels, as above.
TOWN_FAR = {
    "cap": (F_DIN, 0, 250, INK, 1.0),
    "big": (F_DIN, 0, 215, INK, 1.0),
    "mid": (F_DIN, 0, 180, INK, 1.0),
    "mid_pale": (F_DIN, 0, 180, PALE, 0.95),
    "small": (F_DIN, 0, 156, INK, 0.95),
    "sea": (F_DIN, 0, 180, INK, 0.95),
    "note": (F_AVC, 6, 144, INK, 0.85),
    "nb": (F_DIN, 0, 180, PALE, 0.95),
    "stop": (F_DIN, 0, 228, RED, 1.0),
    "stop_pale": (F_DIN, 0, 228, RED_PALE, 1.0),
    "peak": (F_AVC, 2, 112, INK, 0.95),
    "peak_nb": (F_AVC, 2, 112, PALE, 0.90),
}
AREA_FAR = {  # a class that is missing here is not printed in the wide views
    "country": AREA_STYLE["country"],
    "neighbour": (F_DIN, 0, 165, PALE, 0.90),
    "land": (F_DIN, 0, 110, PALE, 0.78),
    "sea": AREA_STYLE["sea"],
    "sea_mid": (F_AVC, 6, 130, (112, 76, 64), 0.85),
    "sea_small": (F_AVC, 6, 96, (112, 76, 64), 0.85),
    "myth": (F_AVC, 3, 104, RED, 0.95),
    "range": (F_AVC, 6, 96, PALE, 0.72),
}
FAR_SCALE = TEX_SCALE / 2  # pixels per elevation pixel of labels_far.png: it is only looked at from far off
FAR_MARKS = 3.0  # its dots and leader lines are this many times the close view's
MARK_INK = {"dark": (INK, 0.95), "pale": (PALE, 0.80), "red": (RED, 0.95), "red_pale": (RED_PALE, 0.92)}


def log(msg, t0=[time.time()]):
    print(f"[{time.time() - t0[0]:6.1f}s] {msg}", flush=True)


# ---------------------------------------------------------------- projection and data

def proj(lon, lat, k=1.0):
    lon = np.asarray(lon, dtype=np.float64)
    lat = np.asarray(lat, dtype=np.float64)
    x = (lon + 180.0) / 360.0 * (TILE << ZOOM) - OX
    y = (1.0 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) / 2.0 * (TILE << ZOOM) - OY
    return x * k, y * k


def load(name):
    with open(os.path.join(DATA, "ne", name + ".geojson")) as f:
        return json.load(f)["features"]


def parts(geom):
    """Polygons as lists of rings, lines as lists of one line; each ring/line an Nx2 array."""
    if not geom:
        return []
    t, c = geom["type"], geom["coordinates"]
    if t == "Polygon":
        return [[np.asarray(r)[:, :2] for r in c]]
    if t == "MultiPolygon":
        return [[np.asarray(r)[:, :2] for r in p] for p in c]
    if t == "LineString":
        return [[np.asarray(c)[:, :2]]]
    if t == "MultiLineString":
        return [[np.asarray(l)[:, :2]] for l in c]
    return []


def in_region(a, pad=0.3):
    w, s, e, n = REGION
    return not (a[:, 0].max() < w - pad or a[:, 0].min() > e + pad or a[:, 1].max() < s - pad or a[:, 1].min() > n + pad)


def stitch_dem():
    cache = os.path.join(BUILD, "dem.npy")
    if os.path.exists(cache):
        return np.load(cache)
    x0, x1, y0, y1 = tile_range()
    dem = np.zeros((DH, DW), np.float32)
    for x in range(x0, x1 + 1):
        for y in range(y0, y1 + 1):
            a = np.asarray(Image.open(os.path.join(DATA, "tiles", str(ZOOM), str(x), f"{y}.png")).convert("RGB"), dtype=np.float32)
            dem[(y - y0) * TILE:(y - y0 + 1) * TILE, (x - x0) * TILE:(x - x0 + 1) * TILE] = a[..., 0] * 256.0 + a[..., 1] + a[..., 2] / 256.0 - 32768.0
    np.save(cache, dem)
    return dem


def raster_polys(polys, size, k, holes=True):
    im = Image.new("L", size, 0)
    d = ImageDraw.Draw(im)
    for rings in polys:
        if not in_region(rings[0]):
            continue
        x, y = proj(rings[0][:, 0], np.clip(rings[0][:, 1], -85, 85), k)
        d.polygon(list(zip(x.tolist(), y.tolist())), fill=255)
        if holes:
            for h in rings[1:]:
                x, y = proj(h[:, 0], h[:, 1], k)
                d.polygon(list(zip(x.tolist(), y.tolist())), fill=0)
    return im


def ramp_lut(stops, n=5701):
    xs = [s[0] for s in stops]
    lut = np.zeros((n, 3), np.uint8)
    for c in range(3):
        lut[:, c] = np.interp(np.arange(n), xs, [s[1][c] for s in stops]).round()
    return lut


# ---------------------------------------------------------------- drawing helpers

class Ink:
    """A large greyscale sheet for line work; drawn at SS x, handed back at texture size."""

    def __init__(self, k=TEX_SCALE):
        self.im = Image.new("L", (int(DW * k) * SS, int(DH * k) * SS), 0)
        self.d = ImageDraw.Draw(self.im)
        self.k = k * SS

    def clear(self):
        self.im.paste(0, (0, 0, *self.im.size))

    def line(self, lon, lat, width):
        x, y = proj(lon, lat, self.k)
        self.d.line(list(zip(x.tolist(), y.tolist())), fill=255, width=max(1, round(width * SS)), joint="curve")

    def line_px(self, pts, width):
        self.d.line([(x * SS, y * SS) for x, y in pts], fill=255, width=max(1, round(width * SS)))

    def dashed(self, lon, lat, width, on, off):
        x, y = proj(lon, lat, self.k)
        seg = np.hypot(np.diff(x), np.diff(y))
        s = np.concatenate([[0.0], np.cumsum(seg)])
        if s[-1] <= 0:
            return
        period = (on + off) * SS
        for a in np.arange(0.0, s[-1], period):
            b = min(a + on * SS, s[-1])
            t = np.concatenate([[a], s[(s > a) & (s < b)], [b]])
            px, py = np.interp(t, s, x), np.interp(t, s, y)
            self.d.line(list(zip(px.tolist(), py.tolist())), fill=255, width=max(1, round(width * SS)), joint="curve")

    def dot(self, x, y, r):
        self.d.ellipse([(x - r) * SS, (y - r) * SS, (x + r) * SS, (y + r) * SS], fill=255)

    def ring(self, x, y, r, w):
        self.d.ellipse([(x - r) * SS, (y - r) * SS, (x + r) * SS, (y + r) * SS], outline=255, width=max(1, round(w * SS)))

    def diamond(self, x, y, r):
        self.d.polygon([(x * SS, (y - r) * SS), ((x + r) * SS, y * SS), (x * SS, (y + r) * SS), ((x - r) * SS, y * SS)], fill=255)

    def tri(self, x, y, r):
        self.d.polygon([((x) * SS, (y - r) * SS), ((x - r * 0.9) * SS, (y + r * 0.7) * SS), ((x + r * 0.9) * SS, (y + r * 0.7) * SS)], fill=255)

    def mask(self, opacity=1.0, within=None):
        m = self.im.reduce(SS)
        if opacity < 1.0:
            m = m.point(lambda v: int(v * opacity))
        if within is not None:
            m = ImageChops.multiply(m, within)
        return m


_fonts = {}


def font(path, index, size):
    key = (path, index, size)
    if key not in _fonts:
        _fonts[key] = ImageFont.truetype(path, size, index=index)
    return _fonts[key]


def text_tile(s, fnt, tracking=0.0):
    """Render a string. Returns (mask image, anchors) with anchors in tile pixels."""
    pad = 6
    asc, desc = fnt.getmetrics()
    cap = -fnt.getbbox("H", anchor="ls")[1]
    step = tracking * fnt.size
    if step:
        adv = [fnt.getlength(ch) for ch in s]
        length = sum(adv) + step * (len(s) - 1)
    else:
        length = fnt.getlength(s)
    im = Image.new("L", (int(length) + 2 * pad + 2, asc + desc + 2 * pad), 0)
    d = ImageDraw.Draw(im)
    base = pad + asc
    if step:
        x = float(pad)
        for ch, a in zip(s, adv):
            d.text((x, base), ch, font=fnt, fill=255, anchor="ls")
            x += a + step
    else:
        d.text((pad, base), s, font=fnt, fill=255, anchor="ls")
    return im, {"l": pad, "r": pad + length, "cx": pad + length / 2, "top": base - cap, "mid": base - cap / 2, "base": base, "len": length, "cap": cap}


def turned(tile, anchor, pos, opacity=1.0, angle=0.0):
    """Rotate a text tile about `anchor` (tile px). Returns (tile, top-left corner) that puts the anchor on `pos`."""
    ax, ay = anchor
    if angle:
        cx, cy = tile.width / 2, tile.height / 2
        dx, dy = ax - cx, ay - cy
        tile = tile.rotate(angle, resample=Image.BICUBIC, expand=True)
        th = math.radians(angle)
        ax = tile.width / 2 + dx * math.cos(th) + dy * math.sin(th)
        ay = tile.height / 2 - dx * math.sin(th) + dy * math.cos(th)
    if opacity < 1.0:
        tile = tile.point(lambda v: int(v * opacity))
    return tile, (int(round(pos[0] - ax)), int(round(pos[1] - ay)))


def stamp(tex, tile, anchor, pos, colour, opacity=1.0, angle=0.0):
    """Print a text tile straight onto the sheet."""
    tile, corner = turned(tile, anchor, pos, opacity, angle)
    tex.paste(colour, corner, tile)


class Names:
    """All lettering, kept apart from the sheet as colour + coverage.

    Printed on the relief itself, a name that crosses rough mountains breaks up when seen from the
    side. So the names go on their own smooth surface that rests on the summits (see label_sheet).
    """

    def __init__(self, size=None, watch=False):
        self.rgb = Image.new("RGB", size or (TW, TH), (0, 0, 0))
        self.a = Image.new("L", size or (TW, TH), 0)
        self.taken = [] if watch else None  # every name so far with the room it needs, to find those that run into each other
        self.clashes = []

    def stamp(self, tile, anchor, pos, colour, opacity=1.0, angle=0.0, name=""):
        tile, corner = turned(tile, anchor, pos, opacity, angle)
        self.rgb.paste(colour, corner, tile.point(lambda v: 255 if v else 0))  # flat colour right to the edge
        self.a.paste(255, corner, tile)
        if self.taken is not None:
            self.claim(name, corner, np.asarray(tile.filter(ImageFilter.MaxFilter(9))) > 40)

    def marks(self, mask, colour):
        """Line work in one ink: a coverage mask the size of the layer."""
        self.rgb.paste(colour, (0, 0), mask.point(lambda v: 255 if v else 0))
        self.a = ImageChops.lighter(self.a, mask)

    def claim(self, name, corner, room):
        """Note the room a name takes (a boolean picture and its corner), and which earlier names it touches."""
        x0, y0 = corner
        x1, y1 = x0 + room.shape[1], y0 + room.shape[0]
        for other, (ox, oy), theirs in self.taken:
            ax, ay = max(x0, ox), max(y0, oy)
            bx, by = min(x1, ox + theirs.shape[1]), min(y1, oy + theirs.shape[0])
            if ax < bx and ay < by and (room[ay - y0:by - y0, ax - x0:bx - x0] & theirs[ay - oy:by - oy, ax - ox:bx - ox]).any():
                self.clashes.append((other, name))
        self.taken.append((name, corner, room))

    def save(self, path):
        Image.merge("RGBA", (*self.rgb.split(), self.a)).save(path, compress_level=3)


def placing(cls, where, far):
    """A row's (class, direction, distance) in the close view, or in the wide view (None if it is not printed
    there). `where` is direction, distance, then for the wide view direction, distance and, for a name that
    moves from land onto the sea or back, its class there."""
    if not far:
        return (cls, *where[:2])
    return (where[4] if len(where) > 4 else cls, *where[2:4]) if len(where) > 2 else None


def point_names(far=False):
    """Every town, peak and stop as (text, lon, lat, class, direction, distance, kind)."""
    rows = []
    for name, lon, lat, cls, *where in L.TOWNS:
        rows.append((name, lon, lat, placing(cls, where, far), "note" if cls == "note" else "town"))
    for name, h, lon, lat, cls, *where in L.PEAKS:
        rows.append((f"{name}  {h}", lon, lat, placing(cls, where, far), "peak"))
    for st in V.STOPS:
        cls, *where = st["label"]
        rows.append((st["name"], *st["place"], placing(cls, where, far), "stop"))
    return [(text, lon, lat, *at, kind) for text, lon, lat, at, kind in rows if at]


def name_box(a, anchor, pos, size, angle=0.0):
    """The room a name takes: [centre x, centre y, half its length, half its height, angle], in the pixels it
    was set in. `a` are the anchors of its tile (text_tile), `anchor` the one that was put on `pos`. It reaches as far
    below the middle as the tails of g and y go, and as far above, so that a name that gives way goes whole."""
    m = 0.14 * size
    return [pos[0] - anchor[0] + a["cx"], pos[1] - anchor[1] + a["mid"], a["len"] / 2 + m, a["cap"] / 2 + 0.26 * size + m, angle]


def mark_box(x, y, r, px, py, lead, u):
    """The room a name's mark and leader line take, as a box like name_box's."""
    if not lead:
        return [x, y, r + 2 * u, r + 2 * u, 0.0]
    return [(x + px) / 2, (y + py) / 2, math.hypot(px - x, py - y) / 2 + r + 2 * u, r + 2 * u, math.degrees(math.atan2(y - py, px - x))]


def save_boxes(path, rooms, k):
    """rooms: (name, [boxes]) in pixels at k per elevation pixel; written in elevation pixels."""
    with open(path, "w") as f:
        json.dump([[name, [[round(v / k, 1) for v in b[:4]] + [round(b[4], 1)] for b in boxes]] for name, boxes in rooms], f, separators=(",", ":"))


def lay_names(rows, styles, k, grow=1.0):
    """Set the names of towns, peaks and stops at k pixels per elevation pixel; `grow` enlarges their marks.
    Returns the marks to draw, by ink, and the names to stamp as (text, tile, anchor, position, colour,
    opacity, the room of the name, the room of its mark)."""
    u = grow * k / TEX_SCALE
    marks = {key: [] for key in MARK_INK}
    placed = []
    for text, lon, lat, cls, bearing, dist, kind in rows:
        path, index, size, colour, opacity = styles[cls]
        size = round(size * k / TEX_SCALE)
        x, y = (float(v) for v in proj(lon, lat, k))
        th = math.radians(bearing)
        ux, uy = math.cos(th), -math.sin(th)
        r = u * (0 if kind == "note" else 10 if kind == "stop" else {"cap": 11, "big": 8.5, "mid": 7, "mid_pale": 7}.get(cls, 5.5))
        px, py = x + ux * dist * size, y + uy * dist * size
        tile, a = text_tile(text, font(path, index, size))
        gap = size * 0.16
        if abs(ux) >= 0.5:
            anchor = (a["l"] - gap, a["mid"]) if ux > 0 else (a["r"] + gap, a["mid"])
        else:
            anchor = (a["cx"], a["base"] + gap) if uy < 0 else (a["cx"], a["top"] - gap)
        key = {PALE: "pale", RED: "red", RED_PALE: "red_pale"}.get(colour, "dark")
        marks[key].append((kind, x, y, r, px, py, dist, ux, uy))
        reach = 8 * u if kind == "peak" else r + u if kind == "stop" else r
        placed.append((text, tile, anchor, (px, py), colour, opacity, name_box(a, anchor, (px, py), size), mark_box(x, y, reach, px, py, dist > 0.9, u)))
    return marks, placed


def draw_marks(ink, marks, u):
    """The dots, lozenges, triangles and leader lines of one ink; u is the size of one sheet pixel of line work."""
    for kind, x, y, r, px, py, dist, ux, uy in marks:
        if kind == "peak":
            ink.tri(x, y, 8 * u)
        elif kind == "stop":            # a small lozenge: no rings round anything on this sheet
            ink.diamond(x, y, r + u)
        elif kind != "note":
            ink.dot(x, y, r)
        if dist > 0.9:
            ink.line_px([(x + ux * (r + 5 * u), y + uy * (r + 5 * u)), (px, py)], 1.5 * u)


def lay_areas(layer, styles, k, sheet=None):
    """Names laid across areas, onto `layer`. sheet: the printed sheet, which takes a soft shadow of ink under
    the country's white letters, so that they hold on pale ground. Returns the room of each as (name, [box])."""
    rooms = []
    for text, lon, lat, cls, angle, tracking in L.AREAS:
        if cls not in styles:
            continue
        path, index, size, colour, opacity = styles[cls]
        size = round(size * k / TEX_SCALE)
        tile, a = text_tile(text, font(path, index, size), tracking)
        x, y = (float(v) for v in proj(lon, lat, k))
        if sheet is not None and cls == "country":
            m = 48
            glow = Image.new("L", (tile.width + 2 * m, tile.height + 2 * m), 0)
            glow.paste(tile, (m, m))
            glow = glow.filter(ImageFilter.GaussianBlur(12))
            stamp(sheet, glow, (a["cx"] + m, a["mid"] + m), (x, y), (40, 30, 24), 0.45, angle)
        layer.stamp(tile, (a["cx"], a["mid"]), (x, y), colour, opacity, angle, text)
        rooms.append((text, [name_box(a, (a["cx"], a["mid"]), (x, y), size, angle)]))
    return rooms


def far_names():
    """The names of the wide views: fewer and larger, with their marks in the same layer (labels_far.png).
    Also a small picture to check them by, and a list of the names that run into each other or into the road."""
    k = FAR_SCALE
    size = (int(DW * k), int(DH * k))
    layer = Names(size, watch=True)
    with open(os.path.join(BUILD, "route.json")) as f:
        road = Image.new("L", size, 0)
        ImageDraw.Draw(road).line([(x * k, y * k) for x, y in json.load(f)["px"]], fill=255, width=round(12 * k), joint="curve")
    layer.claim("the road", (0, 0), np.asarray(road) > 0)
    marks, placed = lay_names(point_names(far=True), TOWN_FAR, k, FAR_MARKS)
    ink = Ink(k)
    for key, (colour, opacity) in MARK_INK.items():
        draw_marks(ink, marks[key], FAR_MARKS * k / TEX_SCALE)
        layer.marks(ink.mask(opacity), colour)
        ink.clear()
    rooms = lay_areas(layer, AREA_FAR, k)
    for text, tile, anchor, pos, colour, opacity, room, mark in placed:
        layer.stamp(tile, anchor, pos, colour, opacity, name=text)
        rooms.append((text, [room, mark]))      # the marks are in this layer, so they go when the name goes
    layer.save(os.path.join(BUILD, "labels_far.png"))
    save_boxes(os.path.join(BUILD, "names_far.json"), rooms, k)
    for a, b in layer.clashes:
        log(f"  wide view: {b} runs into {a}")

    sheet = Image.open(os.path.join(BUILD, "albedo.jpg"))
    sheet.draft("RGB", (size[0] // 2, size[1] // 2))
    prev = sheet.convert("RGB").resize((size[0] // 2, size[1] // 2), Image.LANCZOS)
    prev.paste(RED, (0, 0), road.resize(prev.size).point(lambda v: int(v * 0.8)))
    prev.paste(layer.rgb.resize(prev.size, Image.LANCZOS), (0, 0), layer.a.resize(prev.size, Image.LANCZOS))
    prev.save(os.path.join(BUILD, "preview_far.jpg"), quality=88)
    log(f"names of the wide views saved: {len(placed)} towns, peaks and stops")


# ---------------------------------------------------------------- the voyage

def cheapest_path(weight, ok, src, dst):
    """Cheapest 8-connected path over the cells where `ok`, paying `weight` per cell crossed.
    src, dst are (col, row). Returns the path as an N x 2 array of (col, row), or None."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import dijkstra

    h, w = ok.shape
    idx = np.arange(h * w).reshape(h, w)
    flat_ok, flat_w = ok.ravel(), weight.ravel()
    rows, cols, vals = [], [], []
    for dy, dx, ln in ((0, 1, 1.0), (1, 0, 1.0), (1, 1, 1.4142), (1, -1, 1.4142)):
        a = idx[:h - dy, max(0, -dx):w - max(0, dx)].ravel()
        b = idx[dy:, max(0, dx):w - max(0, -dx)].ravel()
        good = flat_ok[a] & flat_ok[b]
        a, b = a[good], b[good]
        rows.append(a)
        cols.append(b)
        vals.append(ln * 0.5 * (flat_w[a] + flat_w[b]))
    g = coo_matrix((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))), shape=(h * w, h * w)).tocsr()
    s0, s1 = src[1] * w + src[0], dst[1] * w + dst[0]
    _, pred = dijkstra(g, directed=False, indices=s0, return_predecessors=True)
    if pred[s1] < 0:
        return None
    leg = [s1]
    while leg[-1] != s0:
        leg.append(pred[leg[-1]])
    leg = np.array(leg[::-1])
    return np.stack([leg % w, leg // w], axis=1)


def open_straits(dem, land):
    for (lo0, la0, lo1, la1), a, b in STRAITS:
        x0, y1 = (int(float(v)) for v in proj(lo0, la0))
        x1, y0 = (int(float(v)) for v in proj(lo1, la1))
        d = dem[y0:y1, x0:x1]
        box = ~ndimage.binary_dilation(d <= 0.0)
        # the lowest way through, in case the elevation data bridges the channel somewhere
        ends = [(int(float(px)) - x0, int(float(py)) - y0) for px, py in (proj(*a), proj(*b))]
        way = cheapest_path((1.0 + np.clip(d, 0.0, None) ** 2).astype(np.float32), np.ones(d.shape, bool), *ends)
        channel = np.zeros(d.shape, bool)
        channel[way[:, 1], way[:, 0]] = True
        box[ndimage.binary_dilation(channel)] = False
        land[y0:y1, x0:x1] = box


def relax(p, room, km):
    """A staircase of grid cells, thinned to a point every ~1.4 km and relaxed into curves: gently where `room`
    (km to the nearest thing the road must keep clear of) is small. Returns the points and the km along them."""
    p = p[::max(1, round(1.36 / km))].astype(np.float64)
    if len(p) > 2:
        d = room[p[:, 1].astype(int), p[:, 0].astype(int)]
        lam = (0.5 * np.clip(d / 12.0, 0.06, 1.0))[1:-1, None]
        for _ in range(80):
            p[1:-1] += lam * (0.5 * (p[:-2] + p[2:]) - p[1:-1])
    s = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))]) * km
    n = int(s[-1] / 1.5) + 1
    t = np.linspace(0.0, s[-1], n)
    return np.stack([np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1])], axis=1), t


def leg(weight, ok, a, b, what, margin):
    """The cheapest way from cell a to cell b over the cells where `ok`, searched in a box `margin` cells
    larger than the two."""
    (ax, ay), (bx, by) = a, b
    h, w = ok.shape
    x0, x1 = max(0, min(ax, bx) - margin), min(w, max(ax, bx) + margin)
    y0, y1 = max(0, min(ay, by) - margin), min(h, max(ay, by) + margin)
    way = cheapest_path(weight[y0:y1, x0:x1], ok[y0:y1, x0:x1], (ax - x0, ay - y0), (bx - x0, by - y0))
    if way is None:
        raise SystemExit(f"no way to {what}")
    return way + (x0, y0)


def coarse(a, k):
    """Every k-th cell of a grid, both ways."""
    return a[::k, ::k] if k > 1 else a


def sail(soft, height, dry):
    """The road by sea: from each anchor to the next, the cheapest way that stays on the water.

    "Cheap" keeps the ship off the rocks (a ship length from shore where there is room) yet within sight
    of land, the way a galley coasted; through the straits she takes what room there is. The search runs on
    every FINE-th elevation pixel, cells of about 225-290 m, whatever the zoom of the sheet.
    Returns points along the road in elevation pixels, the distance sailed at each (km), how high the
    ship must ride there to clear the shores of a narrow strait (m), and where each stop falls.
    `dry` marks ground the road may not cross even where the sea sheet is low (a lake put back).
    """
    k = FINE
    km = metres_per_px() / 1000.0 * k
    water = coarse((soft < 0.5) & ~dry, k)
    off = ndimage.distance_transform_edt(water) * km  # km from the nearest shore
    weight = (1.0 + 6.0 * np.clip(1.0 - off / 14.0, 0.0, 1.0) ** 2 + 0.35 * np.clip((off - 30.0) / 30.0, 0.0, 4.0)).astype(np.float32)

    stops = [st for st in V.STOPS if st["anchor"]]
    cells = []
    for st in stops:  # the anchor as typed, moved to the most open water within 4 km of it
        x, y = (int(round(float(v) / k)) for v in proj(*st["anchor"]))
        r = round(4.0 / km)
        win = off[y - r:y + r + 1, x - r:x + r + 1]
        if win.max() <= 0:
            raise SystemExit(f"{st['name']}: no water near its anchor {st['anchor']}")
        j, i = np.unravel_index(np.argmax(win), win.shape)
        cells.append((x - r + i, y - r + j))

    legs = []
    for a, b, st in zip(cells[:-1], cells[1:], stops[1:]):
        legs.append(leg(weight, water, a, b, st["name"] + " by sea", round(140.0 / km)))
        log(f"  to {st['name']}: {len(legs[-1]) * km:.0f} km of cells")
    p, t = relax(np.concatenate([w if i == 0 else w[1:] for i, w in enumerate(legs)]), off, km)
    at = [int(np.argmin(np.hypot(p[:, 0] - cx, p[:, 1] - cy))) for cx, cy in cells]
    at[0], at[-1] = 0, len(p) - 1
    p *= k
    # how high she must ride: the tallest ground under her, so in a strait she is carried over the shores
    reach = int(3.5 / (km / k))
    top = ndimage.maximum_filter(height, 2 * reach + 1)[p[:, 1].astype(int), p[:, 0].astype(int)]
    ride = ndimage.gaussian_filter1d(ndimage.maximum_filter1d(top, 9), 6.0)
    return p, t, ride, at


def march(soft, height, dry, start):
    """The road on foot, from the shore nearest `start` (where the ship last lay, in elevation pixels) through
    each stop that has a `halt`, by way of the places its `via` lists. The cheapest way over the ground, paying
    for steep slopes; it may not cross water, nor a lake that has been put back, except on its causeways.
    Returns points in elevation pixels, km from the shore, the height of the ground under each (m), and the
    point where each halt falls."""
    k = FINE
    km = metres_per_px() / 1000.0 * k
    ground = coarse(height, k)
    ok = coarse((soft > 0.5) & ~dry, k)
    gy, gx = np.gradient(ndimage.gaussian_filter(ground, 1.0), km * 1000.0)
    weight = (1.0 + 400.0 * (gx * gx + gy * gy)).astype(np.float32)  # a slope of 1 in 10 costs five times the flat
    room = ndimage.distance_transform_edt(ok) * km

    def cell(lon, lat, what):
        x, y = (int(round(float(v) / k)) for v in proj(lon, lat))
        r = round(3.0 / km)
        win = ok[y - r:y + r + 1, x - r:x + r + 1]
        if not win.any():
            raise SystemExit(f"{what}: no dry ground near {lon}, {lat}")
        jj, ii = np.nonzero(win)
        n = int(np.argmin((jj - r) ** 2 + (ii - r) ** 2))
        return x - r + int(ii[n]), y - r + int(jj[n])

    sx, sy = (int(round(v / k)) for v in start)
    jj, ii = np.nonzero(ok[sy - 60:sy + 61, sx - 60:sx + 61])
    n = int(np.argmin((jj - 60) ** 2 + (ii - 60) ** 2))
    shore = (sx - 60 + int(ii[n]), sy - 60 + int(jj[n]))
    halts, legs, here = [], [], shore
    for st in (st for st in V.STOPS if st.get("halt")):
        for lon, lat in [*st.get("via", []), st["halt"]]:
            there = cell(lon, lat, st["name"])
            legs.append(leg(weight, ok, here, there, st["name"] + " on foot", round(60.0 / km)))
            here = there
        halts.append(here)
        log(f"  on foot to {st['name']}: {sum(len(w) for w in legs) * km:.0f} km of cells so far")
    p, t = relax(np.concatenate([w if i == 0 else w[1:] for i, w in enumerate(legs)]), np.minimum(room, 6.0) + 6.0, km)
    at = [int(np.argmin(np.hypot(p[:, 0] - cx, p[:, 1] - cy))) for cx, cy in halts]
    at[-1] = len(p) - 1
    p *= k
    under = ndimage.map_coordinates(height, [p[:, 1], p[:, 0]], order=1)
    return p, t, under, at


def drawn(height):
    """The road as the story draws it (voyage.ROAD, longitude and latitude, the old roads followed point by point),
    for a story that is on foot from its first step and goes back over its own tracks, which the cheapest way
    cannot do. The points are joined by a centripetal Catmull-Rom curve and set every 1.5 km. Each stop falls on
    the first point after the previous stop where the road comes nearest its `halt`.
    Returns points in elevation pixels, km at each, the height of the ground under each (m), and the stops' points."""
    km = metres_per_px() / 1000.0
    q = np.stack([np.asarray(v, np.float64) for v in proj(*np.asarray(V.ROAD, np.float64).T)], axis=1)
    q = q[np.r_[True, np.hypot(*np.diff(q, axis=0).T) > 1e-6]]
    ends = np.concatenate([[2 * q[0] - q[1]], q, [2 * q[-1] - q[-2]]])
    dense = []
    for i in range(1, len(ends) - 2):
        p0, p1, p2, p3 = ends[i - 1:i + 3]
        t0, t1 = 0.0, np.hypot(*(p1 - p0)) ** 0.5 + 1e-9
        t2, t3 = t1 + np.hypot(*(p2 - p1)) ** 0.5 + 1e-9, 0.0
        t3 = t2 + np.hypot(*(p3 - p2)) ** 0.5 + 1e-9
        n = max(2, int(np.hypot(*(p2 - p1)) * km / 0.25))
        t = np.linspace(t1, t2, n, endpoint=False)[:, None]
        a1 = (t1 - t) / (t1 - t0) * p0 + (t - t0) / (t1 - t0) * p1
        a2 = (t2 - t) / (t2 - t1) * p1 + (t - t1) / (t2 - t1) * p2
        a3 = (t3 - t) / (t3 - t2) * p2 + (t - t2) / (t3 - t2) * p3
        b1 = (t2 - t) / (t2 - t0) * a1 + (t - t0) / (t2 - t0) * a2
        b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3
        dense.append((t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2)
    dense = np.concatenate(dense + [q[-1:]])
    s = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(dense, axis=0).T))]) * km
    t = np.linspace(0.0, s[-1], int(s[-1] / 1.5) + 1)
    p = np.stack([np.interp(t, s, dense[:, 0]), np.interp(t, s, dense[:, 1])], axis=1)
    at, start = [], 0
    for st in (st for st in V.STOPS if st.get("halt")):
        hx, hy = (float(v) for v in proj(*st["halt"]))
        d = np.hypot(p[start:, 0] - hx, p[start:, 1] - hy) * km
        near = np.nonzero(d < d.min() + 4.0)[0]  # the first time the road passes within 4 km of its nearest
        run = near[0] + int(np.argmin(d[near[0]:near[0] + int(12 / 1.5)]))
        if d[run] > 6.0:
            raise SystemExit(f"{st['name']}: the road passes {d[run]:.1f} km from its halt")
        start += int(run)
        at.append(start)
    under = ndimage.map_coordinates(height, [p[:, 1], p[:, 0]], order=1)
    return p, t, under, at


def route_key():
    if getattr(V, "ROAD", None):
        return json.dumps([V.ROAD, [[st["name"], st["halt"]] for st in V.STOPS], REGION, ZOOM, COAST_M, "drawn 1"])
    walk = [[st["name"], st["halt"], st.get("via", [])] for st in V.STOPS if st.get("halt")]
    return json.dumps([st["anchor"] for st in V.STOPS] + [REGION, ZOOM, COAST_M, "ride 3.5 km"] + ([walk, LAKES, "on foot 1"] if walk else []))


def load_route(soft, height, dry):
    """The road, as route.json keeps it: points in elevation pixels, km at each, the height the traveller rides
    or walks at (m), the point of each stop that has an anchor or a halt, and `land`: the first point of the
    road on foot (absent where the whole road is by sea). Worked out again only when its stops change."""
    path = os.path.join(BUILD, "route.json")
    if os.path.exists(path):
        with open(path) as f:
            r = json.load(f)
        if r.get("key") == route_key():
            return r
    r = dict(key=route_key())
    if getattr(V, "ROAD", None):  # on foot from the first step: the whole road is land
        p, t, ride, at = drawn(height)
        r["land"] = 0
    else:
        p, t, ride, at = sail(soft, height, dry)
    if "land" not in r and any(st.get("halt") for st in V.STOPS):
        q, s, under, on = march(soft, height, dry, p[-1])
        gap = LAND_GAP_KM + float(np.hypot(*(q[0] - p[-1]))) * metres_per_px() / 1000.0
        r["land"] = len(p)
        p, t = np.concatenate([p, q]), np.concatenate([t, t[-1] + gap + s])
        ride, at = np.concatenate([ride, under]), at + [v + r["land"] for v in on]
    r.update(px=[[round(float(x), 2), round(float(y), 2)] for x, y in p], km=[round(float(v), 2) for v in t],
             ride_m=[round(float(v), 1) for v in ride], stops=at)
    with open(path, "w") as f:
        json.dump(r, f)
    return r


def put_lakes(dem):
    """Lakes that are gone from the elevation data (region.LAKES), put back: inside each outline, less every
    island and causeway, the ground is levelled a little below the shore. Returns where they lie."""
    def rings(rs):
        return np.asarray(raster_polys([[np.asarray(r, np.float64)] for r in rs], (DW, DH), 1.0)) > 0

    dry = Image.new("L", (DW, DH), 0)  # the islands and causeways of every lake
    d = ImageDraw.Draw(dry)
    for lake in LAKES:
        width = max(1, round(lake.get("causeway_km", 0.4) * 1000.0 / metres_per_px()))
        for line in lake.get("causeways", []):
            d.line(list(zip(*(v.tolist() for v in proj(*np.asarray(line, np.float64).T)))), fill=255, width=width, joint="curve")
    dry = (np.asarray(dry) > 0) | rings([r for lake in LAKES for r in lake.get("islands", [])])
    floor = ndimage.gaussian_filter(dem, FINE) if any("below_m" in lake for lake in LAKES) else dem
    wet = np.zeros(dem.shape, bool)
    for lake in LAKES:
        mine = rings([lake["outline"]])
        if "below_m" in lake:  # the shore where the ground rises above the old lake floor; specks of water left out
            low = ndimage.binary_opening(mine & (floor < lake["below_m"]), iterations=FINE)
            parts_, n = ndimage.label(low)
            size = ndimage.sum(low, parts_, range(1, n + 1))
            low = np.isin(parts_, 1 + np.nonzero(size >= (2.0 * 1000.0 / metres_per_px()) ** 2)[0])
            mine &= low | rings(lake.get("water", []))
        mine = (ndimage.gaussian_filter(mine.astype(np.float32), 3 * FINE) > 0.5) & ~dry  # no corners in a shore
        dem[mine] = lake["level_m"] - LAKE_DROP_M
        wet |= mine
    return wet


# ---------------------------------------------------------------- the build

def main():
    os.makedirs(BUILD, exist_ok=True)
    dem = stitch_dem()
    log(f"elevation {DW}x{DH}, {dem.min():.0f}..{dem.max():.0f} m; texture {TW}x{TH}")
    lakes = put_lakes(dem)

    countries = load("ne_10m_admin_0_countries")
    home = SUBJECT if isinstance(SUBJECT, (tuple, list)) else (SUBJECT,)  # a story may be told across several countries
    home_polys = [p for f in countries if f["properties"]["ADM0_A3"] in home for p in parts(f["geometry"])]
    other_polys = [p for f in countries if f["properties"]["ADM0_A3"] not in home for p in parts(f["geometry"])]
    all_polys = home_polys + other_polys

    # ---- land and sea. Natural Earth's coast is a few hundred metres off in places, so wherever it
    # says "sea" but the ground is clearly above water and close to shore, the ground wins.
    ne_land = np.asarray(raster_polys(all_polys, (DW, DH), 1.0, holes=False)) > 0
    near = ndimage.uniform_filter(ne_land.astype(np.float32), 21) > 0.01
    land = ne_land | (near & (dem > 3.0))
    open_straits(dem, land)
    soft = ndimage.gaussian_filter(land.astype(np.float32), 1.0)
    height = soft * (ndimage.gaussian_filter(np.maximum(dem, 0.0), SMOOTH_PX) + COAST_M)
    np.save(os.path.join(BUILD, "height_dm.npy"), np.clip(height * 10.0, 0, 65535).astype(np.uint16))

    # ---- the surface the names lie on: the ground's summits joined up and smoothed, so it touches
    # the peaks, bridges the valleys, and equals the ground wherever the ground is flat
    c = SHEET_CELL
    tops = height[:DH // c * c, :DW // c * c].reshape(DH // c, c, DW // c, c).max(axis=(1, 3))
    sheet = ndimage.gaussian_filter(ndimage.maximum_filter(tops, 11), 1.9)
    log(f"label sheet: ground pokes through by at most {max(0.0, float((tops - sheet).max())):.0f} m")
    np.save(os.path.join(BUILD, "label_sheet_dm.npy"), np.clip(np.maximum(sheet, tops) * 10.0, 0, 65535).astype(np.uint16))
    del tops, sheet
    log("height saved")
    route = load_route(soft, height, lakes)
    sea_end = route.get("land", len(route["km"]))
    if sea_end == 0:
        log(f"the road, all on foot: {route['km'][-1]:.0f} km")
    else:
        log(f"sea route: {route['km'][sea_end - 1]:.0f} km, rides up to {max(route['ride_m'][:sea_end]):.0f} m over the straits"
            + (f"; on foot {route['km'][-1] - route['km'][sea_end]:.0f} km more" if "land" in route else ""))

    # ---- elevation tints
    idx = np.clip(dem, 0, 5700).astype(np.uint16)
    tex = Image.fromarray(ramp_lut(RAMP_NB)[idx]).resize((TW, TH), Image.BICUBIC)
    home_rgb = Image.fromarray(ramp_lut(RAMP_HOME)[idx]).resize((TW, TH), Image.BICUBIC)
    del idx
    land_t = Image.fromarray((soft * 255).astype(np.uint8)).resize((TW, TH), Image.BILINEAR)
    sea_t = ImageChops.invert(land_t)

    big = (TW * SS, TH * SS)
    home_m = raster_polys(home_polys, big, TEX_SCALE * SS).reduce(SS)
    nb_m = raster_polys(other_polys, big, TEX_SCALE * SS, holes=False).reduce(SS)
    # the home country's colour also covers the slivers of real coast that lie just outside its drawn outline
    spill = ImageChops.multiply(Image.fromarray(ndimage.maximum_filter(np.asarray(home_m), 21)), ImageChops.invert(nb_m))
    home_m = ImageChops.lighter(home_m, spill)
    tex.paste(home_rgb, (0, 0), home_m)
    del home_rgb, spill
    tex.paste(PAPER, (0, 0), sea_t)
    for f in load("ne_10m_lakes"):
        lake = [p for p in parts(f["geometry"]) if in_region(p[0])]
        if lake:
            tex.paste(LAKE, (0, 0), raster_polys(lake, big, TEX_SCALE * SS).reduce(SS))
    if LAKES:
        tex.paste(LAKE, (0, 0), Image.fromarray(lakes.astype(np.uint8) * 255).resize((TW, TH), Image.BILINEAR))
    log("tints done")

    ink = Ink()
    not_home = ImageChops.invert(home_m)

    # ---- graticule: clear on the sea, a whisper on land
    w, s, e, n = REGION
    g = GRATICULE_DEG
    for lon in range(math.floor(w / g) * g, math.ceil(e) + 1, g):
        ink.line([lon, lon], [s - 1.0, n + 1.0], 1.5)
    for lat in range(math.floor(s / g) * g, math.ceil(n) + 1, g):
        ink.line([w - 1.0, e + 1.0], [lat, lat], 1.5)
    tex.paste((132, 129, 122), (0, 0), ink.mask(0.75, sea_t))
    tex.paste((60, 55, 50), (0, 0), ink.mask(0.10, land_t))
    ink.clear()

    # ---- rivers
    for name in RIVERS:
        for f in load(name):
            rank = f["properties"].get("scalerank") or 10
            width = {10: 1.8, 11: 1.5, 12: 1.2}.get(int(rank), 2.4)
            for (line,) in parts(f["geometry"]):
                if in_region(line):
                    ink.line(line[:, 0], line[:, 1], width)
    river = ImageChops.multiply(ink.mask(), land_t)
    tex.paste((92, 116, 134), (0, 0), ImageChops.multiply(river.point(lambda v: int(v * 0.9)), home_m))
    tex.paste((128, 146, 158), (0, 0), ImageChops.multiply(river.point(lambda v: int(v * 0.30)), not_home))
    ink.clear()
    del river

    # ---- today's roads, in the box region.ROADS gives (lon west, lat south, lon east, lat north), if any
    if ROADS:
        w0, s0, e0, n0 = ROADS
        for f in load("ne_10m_roads"):
            p = f["properties"]
            if p.get("type") == "Ferry Route":
                continue
            width = 1.7 if p.get("type") == "Major Highway" or (p.get("scalerank") or 9) <= 4 else 1.2
            for (line,) in parts(f["geometry"]):
                if in_region(line) and line[:, 0].max() > w0 and line[:, 0].min() < e0 and line[:, 1].max() > s0 and line[:, 1].min() < n0:
                    ink.line(line[:, 0], line[:, 1], width)
        road = ImageChops.multiply(ink.mask(), land_t)
        tex.paste((74, 50, 40), (0, 0), ImageChops.multiply(road.point(lambda v: int(v * 0.42)), home_m))  # the home country's roads only
        ink.clear()
        del road

    # ---- borders: neighbours' in pale dashes, the home country's as one fine dark line
    for f in load("ne_10m_admin_0_boundary_lines_land"):
        for (line,) in parts(f["geometry"]):
            if in_region(line):
                ink.dashed(line[:, 0], line[:, 1], 1.6, 12, 8)
    tex.paste(PALE, (0, 0), ink.mask(0.42, not_home))
    ink.clear()
    for rings in home_polys:
        ink.line(rings[0][:, 0], rings[0][:, 1], 2.2)
    tex.paste((46, 38, 34), (0, 0), ink.mask(0.55, land_t))
    ink.clear()
    log("line work done")

    # ---- towns, peaks and the story's stops: markers and leader lines first (one pass per ink), names after
    marks, placed = lay_names(point_names(), TOWN_STYLE, TEX_SCALE)
    for key, (colour, opacity) in MARK_INK.items():
        draw_marks(ink, marks[key], 1.0)
        tex.paste(colour, (0, 0), ink.mask(opacity))
        ink.clear()
    names_layer = Names(watch=True)
    for text, tile, anchor, pos, colour, opacity, room, mark in placed:
        names_layer.stamp(tile, anchor, pos, colour, opacity, name=text)

    # ---- names laid across areas
    rooms = lay_areas(names_layer, AREA_STYLE, TEX_SCALE, tex)
    rooms += [(text, [room]) for text, *_, room, mark in placed]     # their marks are printed on the sheet itself
    save_boxes(os.path.join(BUILD, "names_near.json"), rooms, TEX_SCALE)
    for a, b in names_layer.clashes:
        log(f"  close view: {b} runs into {a}")
    log("labels done")

    tex.save(os.path.join(BUILD, "albedo.jpg"), quality=95, subsampling=0)
    meta = {
        "region": REGION, "zoom": ZOOM, "dem_w": DW, "dem_h": DH, "tex_w": TW, "tex_h": TH,
        "units_per_px": units_per_px(), "pixel_origin": [OX, OY], "sheet_cell": SHEET_CELL,
    }
    with open(os.path.join(BUILD, "meta.json"), "w") as f:
        json.dump(meta, f, indent=1)
    names_layer.save(os.path.join(BUILD, "labels.png"))
    log("albedo and labels saved")
    tex.paste(names_layer.rgb, (0, 0), names_layer.a)  # for the previews only
    del names_layer

    # ---- the whole road as ink on a clear sheet: laid over the map in stills that show all of it
    rk = 8192 / DW
    road = Image.new("L", (8192, int(DH * rk)), 0)
    rd = ImageDraw.Draw(road)
    pts = np.asarray(route["px"]) * rk * 2
    big_road = Image.new("L", (road.width * 2, road.height * 2), 0)
    rd = ImageDraw.Draw(big_road)
    seg = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(pts, axis=0).T))])
    on, gap = 44.0, 26.0
    for a0 in np.arange(0.0, seg[-1], on + gap):
        tt = np.concatenate([[a0], seg[(seg > a0) & (seg < a0 + on)], [min(a0 + on, seg[-1])]])
        rd.line(list(zip(np.interp(tt, seg, pts[:, 0]).tolist(), np.interp(tt, seg, pts[:, 1]).tolist())), fill=255, width=13, joint="curve")
    road = big_road.reduce(2)
    Image.merge("RGBA", (*Image.new("RGB", road.size, RED).split(), road.point(lambda v: int(v * 0.9)))).save(os.path.join(BUILD, "route.png"))

    # ---- preview: the bare sheet with its names and the road, for checking placement
    prev = tex.resize((8192, int(TH * 8192 / TW)), Image.LANCZOS)
    prev.paste(RED, (0, 0), road.resize(prev.size))
    prev.save(os.path.join(BUILD, "preview_flat.jpg"), quality=88)
    log("route ink and preview saved")
    far_names()


if __name__ == "__main__":
    far_names() if "--far" in sys.argv else main()
