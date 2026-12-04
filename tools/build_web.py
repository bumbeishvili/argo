"""Assemble everything the browser view (index.html) needs into web/.

Run after `build_scene.py -- --bake N`:

  python3 tools/build_web.py

  web/lit.jpg       the ground as Cycles lit it, seen from straight above (the baked tiles joined)
  web/names.png     the lettering as Cycles lit it, transparent elsewhere
  web/names_far.png the larger names of the wide views, as plain ink: the page gives them the sheet's light itself
  web/terrain.bin   ground heights for the browser's mesh (uint16, decimetres, row 0 = north)
  web/sheet.bin     heights of the surface the lettering lies on
  web/shade.png     the sun, everywhere (small): red = how much of it reaches the ground or the sea; green = the height
                    at which it clears the relief; blue = how much the shade card lets through. The ship, the figures
                    and their shadows follow it, so they stand in the same light as the ground around them.
  web/colchis.png   where Colchis lies (small): the land the page turns to gold when the Argo arrives
  web/map.json      sizes, scales, the light, the Argo's road and the story told along it, the room each name takes
(web/ship.bin comes from build_ship.py.)

  python3 tools/build_web.py --story     only map.json again (after editing voyage.py), keeping the pictures
  python3 tools/build_web.py --shade     only shade.png again (and the light in map.json), from the pictures already there
  python3 tools/build_web.py --far       only names_far.png again, and the room every name takes (after `build_maps.py --far`)
"""
import heapq
import json
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import look as K  # noqa: E402
import voyage as V  # noqa: E402
from mapcfg import BUILD, DATA, GRATICULE_DEG, KM_PER_UNIT, ROOT, TILE, ZOOM, lonlat_to_px, pixel_origin  # noqa: E402
from scipy import ndimage  # noqa: E402

Image.MAX_IMAGE_PIXELS = None
WEB = os.path.join(ROOT, "web")
WEB_STEP = 4  # the browser's ground mesh uses every 4th elevation pixel (about 900 m): 2.6 M vertices
PAPER = (212, 206, 196)  # the sea's paper, as in build_maps.py


def lin(c):
    c = np.asarray(c, np.float64)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def light(lit, sea):
    """What the page needs to light the ship the way Cycles lit the ground: the picture's tone curve,
    the sun and the fill in the same units, and how dark a shadow on the paper is."""
    tone = np.asarray(Image.open(os.path.join(BUILD, "bake", "tone.png")).convert("RGB"), np.float64)[0, :, 0] / 255.0
    stops = np.linspace(-10.0, 6.5, len(tone))
    curve = lambda v: np.interp(np.log2(np.maximum(v, 1e-9) / 0.18), stops, tone)
    az, el = np.radians(K.SUN_AZIMUTH), np.radians(K.SUN_ELEVATION)
    sun = [float(np.sin(az) * np.cos(el)), float(np.cos(az) * np.cos(el)), float(np.sin(el))]
    sun_e = np.asarray(K.SUN_COLOUR) * K.SUN_STRENGTH / np.pi
    sky = np.asarray(K.SKY_COLOUR) * K.SKY_STRENGTH
    paper = lin(np.asarray(PAPER) / 255.0)

    # how much sun reaches the sea: the baked sea's brightness, read back through the tone curve
    small = lit.resize((1024, round(1024 * lit.height / lit.width)), Image.BOX)
    y = (np.asarray(small, np.float64) / 255.0) @ (0.2126, 0.7152, 0.0722)
    water = np.asarray(Image.fromarray((sea * 255).astype(np.uint8)).resize(small.size, Image.BOX)) > 250
    idx = ndimage.distance_transform_edt(~water, return_distances=False, return_indices=True)
    y = ndimage.gaussian_filter(y[tuple(idx)], 1.6)  # land takes the nearest sea's value; then smooth the paper grain away
    back = lambda v: np.interp(v, tone, 0.18 * 2.0 ** stops)  # display value -> light
    lo, hi = back(float(np.percentile(y[water], 0.5))), back(float(np.percentile(y[water], 99.5)))  # sea in full shade, sea in full sun
    # The card that makes the shade pattern also dims the fill light under it, and the paper's grain takes
    # a little off the sun, so the two lights are scaled to what the baked sea actually shows.
    lum = lambda c: float(np.asarray(c) @ (0.2126, 0.7152, 0.0722))
    sky_k, sun_k = lo / lum(paper * sky), (hi - lo) / lum(paper * sun_e * np.sin(el))
    sky, sun_e = sky * sky_k, sun_e * sun_k
    flat_lit, flat_shade = curve(paper * (sky + sun_e * np.sin(el))), curve(paper * sky)
    print(f"light: fill x{sky_k:.2f}, sun x{sun_k:.2f} to match the bake; flat paper in sun {np.round(flat_lit * 255)}, in shade {np.round(flat_shade * 255)}")
    return dict(sun=sun, sun_e=sun_e.tolist(), sky=sky.tolist(), paper=paper.tolist(), shade_k=(flat_shade / flat_lit).tolist(),
                tone=[round(float(v), 4) for v in tone], tone_stops=[-10.0, 6.5])


CLEAR_MAX = 0.04  # model metres: the green channel of shade.png runs from the sea up to here


def sun_map(lit, ground, sea, cell, z_per_dm, L, width=1536):
    """web/shade.png. The baked ground already shows where the sun falls; what stands on it must be told.
    Two things keep the sun off a place: the relief between it and the low sun, which is worked out here from
    the heights (and which a tall thing can stand clear of), and the shade card, whose soft pools are read back
    from the baked picture: from the open sea first, where the paper is plain and flat, and from level open
    ground where the sea is far."""
    az, el = np.radians(K.SUN_AZIMUTH), np.radians(K.SUN_ELEVATION)
    y = ground.astype(np.float32) * np.float32(z_per_dm)
    ny, nx = y.shape
    # the height at which the sun comes into view: walk towards it, and keep the highest sight line
    drow, dcol = -np.cos(az), np.sin(az)                                        # row 0 is north
    clear = y.copy()
    steps = int(np.ceil(float(y.max()) / np.tan(el) / cell)) + 2
    for k in range(1, steps):
        clear = np.maximum(clear, ndimage.shift(y, (-k * drow, -k * dcol), order=1, mode="constant", cval=0.0) - np.float32(k * cell * np.tan(el)))
    under = clear - y                                                           # how deep in the relief's shadow the ground lies
    open_ = 1.0 - np.clip((under - 0.0002) / 0.0014, 0.0, 1.0)
    open_ = open_ * open_ * (3 - 2 * open_)

    # the card: the light the bake shows on open ground, over what plain sun on that ground would give
    w = 1024
    hgt = round(w * ny / nx)
    small = lambda a: np.asarray(Image.fromarray(a.astype(np.float32)).resize((w, hgt), Image.BOX), np.float64)
    tone = np.asarray(Image.open(os.path.join(BUILD, "bake", "tone.png")).convert("RGB"), np.float64)[0, :, 0] / 255.0
    back = lambda v: np.interp(v, tone, 0.18 * 2.0 ** np.linspace(-10.0, 6.5, len(tone)))
    lum = lambda c: np.asarray(c, np.float64) @ (0.2126, 0.7152, 0.0722)
    got = lum(back(np.asarray(lit.resize((w, hgt), Image.BOX), np.float64) / 255.0))
    albedo = Image.open(os.path.join(BUILD, "albedo.jpg")).convert("RGB").resize((w, hgt), Image.BOX)
    paint = np.maximum(lum(lin(np.asarray(albedo, np.float64) / 255.0)), 1e-3)
    ys, water = small(y), small(sea)
    gy, gx = np.gradient(ys, cell * nx / w)
    n = np.stack([-gx, gy, np.ones_like(ys)], -1)                               # east, north, up
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    ndl = n @ np.asarray(L["sun"])
    sun = np.clip((got / paint - lum(L["sky"])) / (lum(L["sun_e"]) * np.maximum(ndl, 0.05)), 0.0, 1.5)
    lit_ = small(under) < 0.00005
    at_sea = ndimage.binary_erosion((water > 0.999) & lit_, iterations=3)
    ashore = ndimage.binary_erosion((water < 0.001) & lit_ & (np.abs(ndl - np.sin(el)) < 0.03), iterations=1)
    weight = at_sea * 1.0 + ashore * 0.25                                       # the sea is the surer witness
    for sigma in (6, 16, 45):                                                   # where no open ground is near, look further
        a, b = ndimage.gaussian_filter(sun * weight, sigma), ndimage.gaussian_filter(weight, sigma)
        est = a / np.maximum(b, 1e-6)
        field = est if sigma == 6 else np.where(have > 0.05, field, est)
        have = b if sigma == 6 else np.maximum(have, b)
    card = np.clip(ndimage.gaussian_filter(field, 4), 0.0, 1.0)

    size = (width, round(width * ny / nx))
    out = lambda a: np.asarray(Image.fromarray(a.astype(np.float32)).resize(size, Image.BOX if a.shape[1] > width else Image.BICUBIC), np.float64)
    card = np.clip(out(card), 0, 1)
    rgb = np.stack([card * out(open_), np.clip(out(clear) / CLEAR_MAX, 0, 1), card], -1)
    Image.fromarray((np.clip(rgb, 0, 1) * 255).round().astype(np.uint8)).save(os.path.join(WEB, "shade.png"), optimize=True)
    print(f"shade.png {size}: open ground {open_.mean():.2f}, the card lets through {card.mean():.2f} (least {card.min():.2f})")
    return dict(clear=CLEAR_MAX)


def story(meta, h, z_per_dm):
    """The Argo's road in model metres, and the stops with their text and cameras."""
    with open(os.path.join(BUILD, "route.json")) as f:
        r = json.load(f)
    upp, dw, dh = meta["units_per_px"], meta["dem_w"], meta["dem_h"]
    px = np.asarray(r["px"])
    road = dict(x=[round(float(v), 5) for v in (px[:, 0] - dw / 2) * upp], y=[round(float(v), 5) for v in (dh / 2 - px[:, 1]) * upp],
                z=[round(float(v) * 10.0 * z_per_dm, 6) for v in r["ride_m"]], km=r["km"])

    def spot(lon, lat):
        qx, qy = lonlat_to_px(lon, lat)
        return [round((qx - dw / 2) * upp, 5), round((dh / 2 - qy) * upp, 5), round(float(h[int(qy), int(qx)]) * z_per_dm, 6)]

    stops, at = [], iter(r["stops"])
    for st in V.STOPS:
        km = r["km"][next(at)] if st["anchor"] else stops[-1]["km"]
        stops.append(dict(name=st["name"], today=st["today"], lines=list(st["text"]), km=km, cam=list(st["cam"]),
                          place=list(st["place"]), look=spot(*st["look"]) if "look" in st else (None if st["anchor"] else spot(*st["place"]))))
    o = V.OUTRO
    return road, dict(title=V.TITLE, intro=list(V.INTRO), stops=stops, georgia=list(V.GEORGIA_BOX),
                      outro=dict(name=o["name"], today=o["today"], lines=list(o["text"]), cam=list(o["cam"]), look=spot(*o["look"])))



COLCHIS_BOX = (38.6, 40.2, 47.6, 44.7)  # lon west, lat south, lon east, lat north: Georgia and the ground round it
COLCHIS_W = 2048  # width of web/colchis.png, which covers the whole sheet
RIVERS = dict(enguri=(42.74, 43.04), rioni=(43.45, 42.58), tskhenistskali=(42.72, 42.79))  # a spot high on each


def colchis(meta, h):
    """Where Colchis lay, and the courses of its rivers.

    Colchis is the part of Georgia whose water runs to the Black Sea: everything west of the Likhi range.
    The elevation model is flooded from the sea and from the far edges of a box round Georgia at once,
    lowest ground first; each cell belongs to whichever flood reaches it, and remembers the cell the
    water came from, which is the way its own water runs down.
    """
    step = 4
    dem = np.load(os.path.join(BUILD, "dem.npy"))
    (x0, y1), (x1, y0) = (lonlat_to_px(*COLCHIS_BOX[:2]), lonlat_to_px(*COLCHIS_BOX[2:]))
    x0, y0, x1, y1 = int(x0) // step * step, int(y0) // step * step, min(int(x1), dem.shape[1]) // step * step, int(y1) // step * step
    sea = h[y0:y1, x0:x1].reshape((y1 - y0) // step, step, (x1 - x0) // step, step).max(axis=(1, 3)) == 0
    z = dem[y0:y1, x0:x1].reshape((y1 - y0) // step, step, (x1 - x0) // step, step).mean(axis=(1, 3))
    z = np.maximum(ndimage.gaussian_filter(z, 0.6), 0.0)  # the data carries sea depths too; no land lies below the sea here
    H, W = z.shape
    label = np.zeros((H, W), np.uint8)  # 1 = runs to the Black Sea, 2 = runs away somewhere else
    down = np.full((H, W), -1, np.int64)  # the cell each cell's water runs to
    caspian = int((lonlat_to_px(44.0, 42.0)[0] - x0) / step)  # any sea east of this column is the Caspian
    label[sea] = 1
    label[:, caspian:][sea[:, caspian:]] = 2
    heap = []
    shore = sea & ~ndimage.binary_erosion(sea)
    for j, i in zip(*np.nonzero(shore)):  # the seas go first, so every shore belongs to its own sea
        heap.append((-1.0, int(j), int(i)))
    edge = np.zeros((H, W), bool)
    edge[0, :] = edge[-1, :] = edge[:, 0] = edge[:, -1] = True
    for j, i in zip(*np.nonzero(edge & ~sea)):
        label[j, i] = 2
        heap.append((float(z[j, i]), int(j), int(i)))
    heapq.heapify(heap)
    zl = z.tolist()
    lab = label.tolist()
    dn = down.tolist()
    while heap:
        e, j, i = heapq.heappop(heap)
        for dj, di in ((0, 1), (1, 0), (0, -1), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            a, b = j + dj, i + di
            if 0 <= a < H and 0 <= b < W and lab[a][b] == 0:
                lab[a][b] = lab[j][i]
                dn[a][b] = j * W + i
                heapq.heappush(heap, (max(e, zl[a][b]), a, b))
    label, down = np.asarray(lab, np.uint8), np.asarray(dn, np.int64)

    # Georgia, as the sheet draws it
    import build_maps as M
    geo = [p for f in M.load("ne_10m_admin_0_countries") if f["properties"]["ADM0_A3"] == "GEO" for p in M.parts(f["geometry"])]
    dh, dw = h.shape
    inside = np.asarray(M.raster_polys(geo, (dw // step, dh // step), 1.0 / step)) > 0
    full = np.zeros((dh // step, dw // step), np.float32)
    full[y0 // step:y1 // step, x0 // step:x1 // step] = (label == 1) & ~sea
    full *= ndimage.maximum_filter(inside, 5)  # a little past the drawn outline, to reach the real shore
    full = ndimage.gaussian_filter(full, 0.8)
    Image.fromarray((np.clip(full, 0, 1) * 255).round().astype(np.uint8)).resize((COLCHIS_W, round(COLCHIS_W * dh / dw)), Image.BILINEAR) \
        .save(os.path.join(WEB, "colchis.png"), optimize=True)

    upp = meta["units_per_px"]
    rivers = {}
    for name, (lon, lat) in RIVERS.items():
        px, py = lonlat_to_px(lon, lat)
        j, i = int((py - y0) / step), int((px - x0) / step)
        # start in the valley floor: the lowest cell close by
        win = z[j - 3:j + 4, i - 3:i + 4]
        dj, di = np.unravel_index(np.argmin(win), win.shape)
        c = (j - 3 + dj) * W + (i - 3 + di)
        pts = []
        while c >= 0 and not sea[c // W, c % W]:
            pts.append((c % W, c // W))
            c = int(down[c // W, c % W])
        p = np.asarray(pts, np.float64)
        for _ in range(4):  # the staircase of cells, smoothed
            p[1:-1] = 0.5 * p[1:-1] + 0.25 * (p[:-2] + p[2:])
        p = p[::2]
        x, y = (p[:, 0] + 0.5) * step + x0, (p[:, 1] + 0.5) * step + y0
        rivers[name] = [[round(float(a), 5), round(float(b), 5)] for a, b in zip((x - dw / 2) * upp, (dh / 2 - y) * upp)]
    share = float(((label == 1) & ~sea & inside[y0 // step:y1 // step, x0 // step:x1 // step]).sum()) / max(1.0, float(inside.sum()))
    print(f"colchis: {share * 100:.0f} % of Georgia runs to the Black Sea; rivers " + ", ".join(f"{k} {len(v)} pts" for k, v in rivers.items()))
    return rivers


def join(plan, prefix, channels):
    """Join overlapping tiles, cross-fading over each overlap so no seam shows."""
    W, H, m = plan["width"], plan["height"], plan["margin"]
    acc = np.zeros((H, W, channels), np.float32)
    wsum = np.zeros((H, W, 1), np.float32)
    for t in plan["tiles"]:
        im = Image.open(os.path.join(BUILD, "bake", f"{prefix}_{t['r']}_{t['c']}.png"))
        a = np.asarray(im.convert("RGBA" if channels == 4 else "RGB"), np.float32)
        h, w = a.shape[:2]
        if (w, h) != (t["x1"] - t["x0"], t["y1"] - t["y0"]):
            raise SystemExit(f"tile {prefix} {t['r']},{t['c']} is {w}x{h}, expected {t['x1'] - t['x0']}x{t['y1'] - t['y0']}")
        wx = np.ones(w, np.float32)
        wy = np.ones(h, np.float32)
        ramp = (np.arange(2 * m, dtype=np.float32) + 0.5) / (2 * m)
        if t["x0"] > 0:
            wx[:2 * m] = ramp
        if t["x1"] < W:
            wx[-2 * m:] = ramp[::-1]
        if t["y0"] > 0:
            wy[:2 * m] = ramp
        if t["y1"] < H:
            wy[-2 * m:] = ramp[::-1]
        wgt = (wy[:, None] * wx[None, :])[..., None]
        if channels == 4:  # blend in premultiplied form, or transparent pixels would drag colours to black
            a[..., :3] *= a[..., 3:4] / 255.0
        acc[t["y0"]:t["y1"], t["x0"]:t["x1"]] += a * wgt
        wsum[t["y0"]:t["y1"], t["x0"]:t["x1"]] += wgt
    acc /= np.maximum(wsum, 1e-6)
    if channels == 4:
        alpha = acc[..., 3:4]
        acc[..., :3] = np.where(alpha > 0.5, acc[..., :3] * 255.0 / np.maximum(alpha, 0.5), 0.0)
    return Image.fromarray(np.clip(acc + 0.5, 0, 255).astype(np.uint8))


def far_names():
    """The larger names of the wide views, as build_maps.py drew them."""
    Image.open(os.path.join(BUILD, "labels_far.png")).save(os.path.join(WEB, "names_far.png"), optimize=True)


def name_rooms():
    """The room each name takes on the sheet, in the close views and in the wide ones: the page takes a name
    away where its own words stand. Each name is a list of boxes [centre x, centre y, half length, half height,
    angle] in elevation pixels; the first is the name, the others its dot and leader line."""
    rooms = {}
    for tier in ("near", "far"):
        with open(os.path.join(BUILD, f"names_{tier}.json")) as f:
            rooms[tier] = [boxes for name, boxes in json.load(f)]
    return rooms


def rewrite(change):
    """Read web/map.json, let `change` alter it, and write it back."""
    path = os.path.join(WEB, "map.json")
    with open(path) as f:
        out = json.load(f)
    change(out)
    with open(path, "w") as f:
        json.dump(out, f, separators=(",", ":"))


def main():
    os.makedirs(WEB, exist_ok=True)
    if "--far" in sys.argv:
        far_names()
        rewrite(lambda out: out.update(names=name_rooms()))
        return
    with open(os.path.join(BUILD, "meta.json")) as f:
        meta = json.load(f)
    h = np.load(os.path.join(BUILD, "height_dm.npy"))
    dh, dw = h.shape
    upp = meta["units_per_px"]
    z_per_dm = K.EXAG / 10.0 / 1000.0 / KM_PER_UNIT  # stored decimetre -> metre of model
    road, tale = story(meta, h, z_per_dm)
    ox, oy = pixel_origin()
    geo = dict(n=TILE << ZOOM, ox=ox, oy=oy, dw=dw, dh=dh, upp=upp, grid=GRATICULE_DEG)  # for the page: longitude, latitude -> sheet, and the graticule

    if "--story" in sys.argv:  # only the road and the story changed: keep every picture and the light read from them
        def retold(out):
            out.update(route=road, story=tale, geo=geo, ship=dict(length=V.SHIP_KM / KM_PER_UNIT))
            if "rivers" not in out or not os.path.exists(os.path.join(WEB, "colchis.png")):
                out["rivers"] = colchis(meta, h)

        rewrite(retold)
        print("map.json rewritten")
        return

    ny, nx = dh // WEB_STEP, dw // WEB_STEP
    ground = h[:ny * WEB_STEP, :nx * WEB_STEP].reshape(ny, WEB_STEP, nx, WEB_STEP).mean(axis=(1, 3))
    water = (h[:ny * WEB_STEP, :nx * WEB_STEP] == 0).reshape(ny, WEB_STEP, nx, WEB_STEP).mean(axis=(1, 3))
    if "--shade" in sys.argv:  # only the sun map: the pictures and the light read from them are kept
        rewrite(lambda out: out["light"].update(sun_map(Image.open(os.path.join(WEB, "lit.jpg")), ground, water, WEB_STEP * upp, z_per_dm, out["light"])))
        return

    with open(os.path.join(BUILD, "bake", "plan.json")) as f:
        plan = json.load(f)
    lit = join(plan, "ground", 3)
    lit.save(os.path.join(WEB, "lit.jpg"), quality=88, subsampling=0)
    join(plan, "names", 4).save(os.path.join(WEB, "names.png"), compress_level=6)
    far_names()
    print("textures", lit.size)

    ground.round().astype("<u2").tofile(os.path.join(WEB, "terrain.bin"))
    thin = 4  # the lettering surface is smooth, so the browser needs only every 4th cell of it
    sheet = np.ascontiguousarray(np.load(os.path.join(BUILD, "label_sheet_dm.npy"))[thin // 2::thin, thin // 2::thin])
    sheet.astype("<u2").tofile(os.path.join(WEB, "sheet.bin"))

    wu, hu = dw * upp, dh * upp
    out = dict(
        size=[wu, hu], z_per_dm=z_per_dm, label_lift=K.LABEL_LIFT, geo=geo,
        terrain=dict(nx=nx, ny=ny, cell=WEB_STEP * upp), sheet=dict(nx=sheet.shape[1], ny=sheet.shape[0], cell=meta["sheet_cell"] * thin * upp),
        lit=list(lit.size), light=light(lit, h == 0), ship=dict(length=V.SHIP_KM / KM_PER_UNIT), route=road, story=tale,
        rivers=colchis(meta, h), names=name_rooms(),
    )
    out["light"].update(sun_map(lit, ground, water, WEB_STEP * upp, z_per_dm, out["light"]))
    with open(os.path.join(WEB, "map.json"), "w") as f:
        json.dump(out, f, separators=(",", ":"))
    for n in sorted(os.listdir(WEB)):
        p = os.path.join(WEB, n)
        if os.path.isfile(p):
            print(f"  {n:14s} {os.path.getsize(p) / 1e6:6.1f} MB")


if __name__ == "__main__":
    main()
