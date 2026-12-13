"""What the march on Moscow needs beyond the map itself (tools/build_web.py calls extras when it packs the story):
Minard's chart, drawn onto the sheet along the real road (chart.py has his numbers), and when the snow falls.

  web/chart.png     what the chart puts on the sheet: red = the band going out (tan), green = the band coming back
                    (black), blue = his ink (the lettering, the numbers, the edges of the band, the graph of the cold)
  web/chart_at.png  for each of those three, the km of the march at which it is drawn: the page shows a piece once the
                    story has come that far (km / 8, so 255 is never)

Both cover the whole sheet, as lit.jpg does.
"""
import json
import math
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

import chart as C
import voyage as V
from mapcfg import BUILD, ROOT, WEB, lonlat_to_px, metres_per_px

CHART_W = 6144          # width of web/chart.png, which covers the whole sheet
AT_STEP = 8.0           # km for one step of chart_at.png
NEVER = 255
FONTS = os.path.join(ROOT, "engine", "fonts")
ROMAN, ITALIC = os.path.join(FONTS, "LibreFranklin.ttf"), os.path.join(FONTS, "LibreFranklin-Italic.ttf")    # as the page is set
WEIGHT = dict(place=500, river=400, number=500, title=600, small=400, cold=400, axis=400)    # (the faces are variable: the weight of each kind)
CAPS = 0.742            # the height of a capital, for an em of these faces
INK_KM = 0.55           # the width of a drawn line, km
SIZES = dict(place=6.5, river=5.5, number=4.6, title=8.5, small=4.2, cold=4.0, axis=4.4)   # cap heights, km


def extras(meta, h):
    with open(os.path.join(BUILD, "route.json")) as f:
        r = json.load(f)
    dw, dh = meta["dem_w"], meta["dem_h"]
    s = CHART_W / dw                                   # chart pixels per elevation pixel
    W, H = CHART_W, round(dh * s)
    km_px = metres_per_px() / 1000.0                   # km per elevation pixel
    px_km = s / km_px                                  # chart pixels per km
    road = np.asarray(r["px"], np.float64) * s
    km = np.asarray(r["km"], np.float64)
    stop_i = r["stops"]
    names = [st["name"] for st in V.STOPS]
    moscow = stop_i[names.index("Moscow")]
    at_px = lambda lon, lat: np.asarray(lonlat_to_px(lon, lat), np.float64) * s
    lon_of = lambda p: (p[..., 0] / s)                 # elevation px: only compared with each other

    # ---- how many men, all along the road
    men = np.zeros(len(km))
    out_lon = np.array([at_px(lo, 55.0)[0] for lo, _ in C.OUT])
    east = np.maximum.accumulate(road[:moscow + 1, 0])
    men[:moscow + 1] = np.interp(east, out_lon, [m for _, m in C.OUT])
    back_i, start = [], moscow
    for (lo, la), _ in C.BACK:
        p = at_px(lo, la)
        d = np.hypot(*(road[start:] - p).T)
        near = np.nonzero(d < d.min() + 3.0 * px_km)[0]
        start += int(near[0] + np.argmin(d[near[0]:near[0] + 12]))
        back_i.append(start)
    men[moscow:] = np.interp(np.arange(moscow, len(km)), back_i, [m for _, m in C.BACK])
    width = men / 1000.0 * C.BAND_KM * px_km           # chart pixels

    def normals(p):
        d = np.gradient(ndimage.gaussian_filter1d(p, 2.0, axis=0, mode="nearest"), axis=0)
        d /= np.maximum(np.hypot(*d.T), 1e-9)[:, None]
        return np.stack([d[:, 1], -d[:, 0]], axis=1)   # to the left of the way: north, going east

    SS = 2                                             # the bands are drawn at twice the size and brought down
    def band(paths):
        """Paths of (points, widths, km at each): the band's cover and, inside it, the km at which each part is drawn."""
        cover = Image.new("L", (W * SS, H * SS), 0)
        label = Image.new("I", (W * SS, H * SS), 0)
        dc, dl = ImageDraw.Draw(cover), ImageDraw.Draw(label)
        kms = [0.0]
        for p, w, k in paths:
            n = normals(p)
            a, b = (p + n * w[:, None] / 2) * SS, (p - n * w[:, None] / 2) * SS
            for i in range(len(p) - 1):
                quad = [tuple(a[i]), tuple(a[i + 1]), tuple(b[i + 1]), tuple(b[i])]
                dc.polygon(quad, fill=255)
                kms.append(k[i])
                dl.polygon(quad, fill=len(kms) - 1)
                if i:  # a round joint, so a bend leaves no notch
                    c, rr = p[i] * SS, w[i] / 2 * SS
                    dc.ellipse([c[0] - rr, c[1] - rr, c[0] + rr, c[1] + rr], fill=255)
                    dl.ellipse([c[0] - rr, c[1] - rr, c[0] + rr, c[1] + rr], fill=len(kms) - 1)
        cover = np.asarray(cover.reduce(SS), np.float32) / 255.0
        lab = np.asarray(label, np.int32)[::SS, ::SS]
        at = np.asarray(kms, np.float32)[lab]
        at[lab == 0] = np.inf
        return cover, at

    # ---- the band going out, and the two corps that went north beside it and then away
    adv = (road[:moscow + 1], width[:moscow + 1], km[:moscow + 1])
    main_half = lambda i: width[i] / 2
    nrm = normals(road)
    paths_out, paths_back, groups = [adv], [(road[moscow:], width[moscow:], km[moscow:])], {}
    stretch = lambda n, a, b: np.linspace(a, b, n)
    v_km = km[stop_i[names.index("Vitebsk")]]
    # the second corps turns back from Polotsk after its second battle there (20 October), as the main army leaves
    # Moscow, and comes to the Berezina with it; the third comes back to Kovno as the main army reaches it
    s_back = km[stop_i[names.index("Maloyaroslavets")]]
    bz_km = km[back_i[[lo for (lo, la), _ in C.BACK].index(28.42)]]
    out_time = dict(second=(0.0, v_km), third=(0.0, v_km))
    back_time = dict(second=(s_back, bz_km), third=(km[stop_i[names.index("Smorgon")]], km[stop_i[names.index("Kovno")]]))
    outside = 0.0                                      # the corps already laid beside the main band, further out
    north = []                                         # (for the page: the way each corps takes, its men, and when)
    for g in C.NORTH:
        gw = lambda m: m / 1000.0 * C.BAND_KM * px_km
        own = np.array([at_px(lo, la) for lo, la, _ in g["out"]])
        own_w = np.array([gw(m) for *_, m in g["out"]])
        # beside the main band from the start of the road to the point nearest where it turns away
        j = int(np.argmin(np.hypot(*(road[:moscow] - own[0]).T)))
        side = road[:j + 1] + nrm[:j + 1] * (width[:j + 1] / 2 + outside + own_w[0] / 2)[:, None]
        pts = np.concatenate([side, own[1:]])
        wid = np.concatenate([np.full(len(side), own_w[0]), own_w[1:]])
        pts, wid = smooth_line(pts, wid, px_km)
        t0, t1 = out_time[g["name"]]
        arc = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(pts, axis=0).T))])
        paths_out.append((pts, wid, t0 + (t1 - t0) * arc / arc[-1]))
        outside += own_w[0]
        bk = np.array([at_px(lo, la) for lo, la, _ in g["back"]])
        bw = np.array([gw(m) for *_, m in g["back"]])
        bk, bw = smooth_line(bk, bw, px_km)
        t0, t1 = back_time[g["name"]]
        arc = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(bk, axis=0).T))])
        paths_back.append((bk, bw, t0 + (t1 - t0) * arc / arc[-1]))
        groups[g["name"]] = dict(out=(pts, wid, paths_out[-1][2]), back=(bk, bw, paths_back[-1][2]))
        # each point of its own way with Minard's number there and the km of the main march at which the chart draws it
        out_at = paths_out[-1][2]
        nearest = lambda path, q: int(np.argmin(np.hypot(*(path - q).T)))
        north.append(dict(
            name=g["name"], split=float(km[j]), outside=float((outside - own_w[0]) / px_km), half=float(own_w[0] / 2 / px_km),
            out=[[lo, la, m, float(out_at[nearest(pts, at_px(lo, la))])] for lo, la, m in g["out"]],
            back=[[lo, la, m, float(paths_back[-1][2][nearest(bk, at_px(lo, la))])] for lo, la, m in g["back"]]))
    tan, tan_at = band(paths_out)
    black, black_at = band(paths_back)
    print(f"chart: band out {tan.mean() * 100:.1f} % of the sheet, back {black.mean() * 100:.1f} %")

    # ---- Minard's ink
    ink = np.zeros((H, W), np.float32)
    ink_at = np.full((H, W), np.inf, np.float32)

    def put(mask, x0, y0, at):
        """Lay a piece of ink (a float array, 0..1) with its corner at x0, y0, drawn from km `at` on."""
        h_, w_ = mask.shape
        x0, y0 = int(round(x0)), int(round(y0))
        a0, b0 = max(0, -x0), max(0, -y0)
        x1, y1 = min(W, x0 + w_), min(H, y0 + h_)
        if x1 <= x0 + a0 or y1 <= y0 + b0:
            return
        m = mask[b0:b0 + y1 - y0 - b0, a0:a0 + x1 - x0 - a0]
        sl = (slice(y0 + b0, y1), slice(x0 + a0, x1))
        ink[sl] = np.maximum(ink[sl], m)
        grown = ndimage.maximum_filter(m, 5) > 0.02
        ink_at[sl] = np.where(grown, np.minimum(ink_at[sl], at), ink_at[sl])

    def font(kind, italic=False):
        size = max(8, round(SIZES[kind] * px_km / CAPS))
        f = ImageFont.truetype(ITALIC if italic else ROMAN, size)
        f.set_variation_by_axes([WEIGHT[kind]])
        return f

    def text(s_, kind, x, y, at, angle=0.0, anchor="mm", italic=False, tracking=0.0):
        f = font(kind, italic)
        l, t, r_, b = f.getbbox(s_, anchor="ls")
        extra = tracking * f.size * max(0, len(s_) - 1)
        pad = int(f.size * 0.4)
        tw, th = int(r_ - l + extra) + 2 * pad, int(b - t) + 2 * pad
        tile = Image.new("L", (tw, th), 0)
        d = ImageDraw.Draw(tile)
        if tracking:
            cx = pad - l
            for ch in s_:
                d.text((cx, pad - t), ch, font=f, fill=255, anchor="ls")
                cx += f.getlength(ch) + tracking * f.size
        else:
            d.text((pad - l, pad - t), s_, font=f, fill=255, anchor="ls")
        # the point of the text that goes on x, y
        ax = {"l": pad, "m": tw / 2, "r": tw - pad}[anchor[0]]
        ay = {"t": pad, "m": pad + (-t) * 0.5, "b": pad - t}[anchor[1]]   # m: half the height of a capital
        rot = tile.rotate(angle, resample=Image.BICUBIC, expand=True)
        c, sn = math.cos(math.radians(angle)), math.sin(math.radians(angle))
        dx, dy = ax - tw / 2, ay - th / 2
        rx, ry = dx * c + dy * sn, -dx * sn + dy * c            # where the anchor went, from the rotated tile's centre
        put(np.asarray(rot, np.float32) / 255.0, x - (rot.width / 2 + rx), y - (rot.height / 2 + ry), at)

    def line(pts, at, wid_km=INK_KM):
        pts = np.asarray(pts, np.float64)
        x0, y0 = np.floor(pts.min(axis=0)) - 8
        x1, y1 = np.ceil(pts.max(axis=0)) + 8
        tile = Image.new("L", (int(x1 - x0) * 2, int(y1 - y0) * 2), 0)
        ImageDraw.Draw(tile).line([((x - x0) * 2, (y - y0) * 2) for x, y in pts], fill=255, width=max(2, round(wid_km * px_km * 2)), joint="curve")
        put(np.asarray(tile.reduce(2), np.float32) / 255.0, x0, y0, at)

    # the edges of the band going out: a fine line, as Minard drew it
    for p, w, k in paths_out:
        n = normals(p)
        for sgn in (1, -1):
            e = p + sgn * n * w[:, None] / 2
            for i0 in range(0, len(e) - 1, 6):
                seg = e[i0:i0 + 7]
                line(seg, k[i0], 0.35)

    # the numbers: going out, north of the band; coming back, south of it
    def along(i, p):
        d = p[min(i + 3, len(p) - 1)] - p[max(i - 3, 0)]
        a = -math.degrees(math.atan2(d[1], d[0]))
        return a - 180 if a > 90 else a + 180 if a < -90 else a

    for lo, s_ in C.OUT_NUMBERS:
        i = int(np.argmin(np.abs(east - at_px(lo, 55.0)[0])))
        p = road[i] + nrm[i] * (width[i] / 2 + (outside if lo < 25.3 else 0) + 4.2 * px_km)
        text(s_, "number", *p, km[i], along(i, road))
    for (lo, la), s_ in C.BACK_NUMBERS:
        i = moscow + int(np.argmin(np.hypot(*(road[moscow:] - at_px(lo, la)).T)))
        # where the way back runs inside the band that went out, the number stands beyond that band
        d_out = np.hypot(*(road[:moscow] - road[i]).T)
        half = max(width[i], width[int(np.argmin(d_out))] if d_out.min() < 3 * px_km else 0.0) / 2
        south = nrm[i] if nrm[i][1] > 0 else -nrm[i]
        text(s_, "number", *(road[i] + south * (half + 4.2 * px_km)), km[i], along(i, road))
    for name, part, k_, s_ in C.NORTH_NUMBERS:
        pts, wid, kk = groups[name][part]
        g = [x for x in C.NORTH if x["name"] == name][0][part]
        i = int(np.argmin(np.hypot(*(pts - at_px(*g[k_][:2])).T)))
        n = normals(pts)[i]
        side = (n if n[1] < 0 else -n) * (1 if part == "out" else -1)      # out: the north side; back: the south
        text(s_, "number", *(pts[i] + side * (wid[i] / 2 + 3.6 * px_km)), kk[i], along(i, pts))

    # the places, in his spelling, and the rivers
    gap = 3.2 * px_km
    for name, lo, la, side in C.PLACES:
        x, y = at_px(lo, la)
        dot = Image.new("L", (24, 24), 0)
        ImageDraw.Draw(dot).ellipse([12 - 0.9 * px_km, 12 - 0.9 * px_km, 12 + 0.9 * px_km, 12 + 0.9 * px_km], fill=255)
        put(np.asarray(dot, np.float32) / 255.0, x - 12, y - 12, 0.0)
        anchor, dx, dy = dict(n=("mb", 0, -gap), s=("mt", 0, gap), e=("lm", gap, 0), w=("rm", -gap, 0))[side]
        text(name, "place", x + dx, y + dy, 0.0, anchor=anchor)
    for name, lo, la, ang in C.RIVERS:
        text(name, "river", *at_px(lo, la), 0.0, ang, italic=True, tracking=0.03)

    # ---- the cold, under the map: the scale first, then the line drawn as the army comes back over each longitude
    lat_of = lambda deg: C.COLD_ZERO_LAT + deg * C.COLD_PER_DEG
    x_w, x_e = at_px(24.9, 55)[0], at_px(38.2, 55)[0]
    for deg in C.COLD_LINES:
        y = at_px(30, lat_of(deg))[1]
        line([(x_w, y), (x_e, y)], 0.0, 0.25)
        text("Zéro" if deg == 0 else f"-{-deg}°", "axis", x_e + 2.5 * px_km, y, 0.0, anchor="lm")
    text(C.COLD_TITLE, "small", (x_w + x_e) / 2, at_px(30, lat_of(0) + 0.20)[1], 0.0, italic=True)
    back = road[moscow:]
    pts, kms = [], []
    for lo, deg, note in C.COLD:
        x = at_px(lo, 55)[0]
        idx = [k_ for k_ in range(len(back)) if back[k_, 0] <= x]
        i = moscow + (idx[0] if idx else len(back) - 1)
        y = at_px(lo, lat_of(deg))[1]
        pts.append((x, y))
        kms.append(km[i])
        line([(x, y), (x, road[i, 1] + width[i] / 2)], km[i], 0.22)
        text(note, "cold", x + 1.6 * px_km, y + 2.2 * px_km, km[i], anchor="lt", italic=True)
    for (a, ka), (b, kb) in zip(zip(pts[:-1], kms[:-1]), zip(pts[1:], kms[1:])):
        for f0 in np.linspace(0.0, 1.0, 12, endpoint=False):
            f1 = f0 + 1 / 12
            line([(a[0] + (b[0] - a[0]) * f0, a[1] + (b[1] - a[1]) * f0), (a[0] + (b[0] - a[0]) * f1, a[1] + (b[1] - a[1]) * f1)], ka + (kb - ka) * f0, 0.6)

    # ---- the title
    tx, ty = at_px(*C.TITLE_AT)
    for s_, kind in C.TITLE:
        hk = SIZES[kind] * px_km
        text(s_, kind, tx, ty, 0.0)
        ty += hk * (2.1 if kind == "title" else 1.9)

    # ---- the two pictures
    def filled(at):
        """Every pixel given the km of the nearest drawn one, so the page's smoothing never mixes in "never"."""
        none = ~np.isfinite(at)
        if none.all():
            return np.full(at.shape, NEVER, np.uint8)
        idx = ndimage.distance_transform_edt(none, return_distances=False, return_indices=True)
        return np.clip(np.ceil(at[tuple(idx)] / AT_STEP), 0, NEVER - 1).astype(np.uint8)

    rgb = np.stack([tan, black, ink], -1)
    Image.fromarray((np.clip(rgb, 0, 1) * 255).round().astype(np.uint8)).save(os.path.join(WEB, "chart.png"), optimize=True)
    small = lambda a: ndimage.minimum_filter(np.where(np.isfinite(a), a, np.inf), 3)[1::2, 1::2]
    at = np.stack([filled(small(tan_at)), filled(small(black_at)), filled(small(ink_at))], -1)
    Image.fromarray(at).save(os.path.join(WEB, "chart_at.png"), optimize=True)
    print(f"chart.png {W}x{H}, chart_at.png {at.shape[1]}x{at.shape[0]}")

    snow = getattr(V, "SNOW", None)
    # the men of the main army at each point of the road, for the page's column: one figure for every 10,000
    return dict(chart=dict(step=AT_STEP, never=NEVER, men=[int(round(m, -2)) for m in men], north=north), snow=dict(snow) if snow else None)


def smooth_line(p, w, px_km, every_km=1.5):
    """A drawn way, its corners rounded (Chaikin), and set with a point every so many km."""
    for _ in range(4):
        q = np.empty((len(p) * 2 - 2, 2))
        qw = np.empty(len(p) * 2 - 2)
        q[0::2], q[1::2] = 0.75 * p[:-1] + 0.25 * p[1:], 0.25 * p[:-1] + 0.75 * p[1:]
        qw[0::2], qw[1::2] = 0.75 * w[:-1] + 0.25 * w[1:], 0.25 * w[:-1] + 0.75 * w[1:]
        p = np.concatenate([p[:1], q, p[-1:]])
        w = np.concatenate([w[:1], qw, w[-1:]])
    s = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))])
    t = np.linspace(0, s[-1], max(2, int(s[-1] / (every_km * px_km)) + 1))
    return np.stack([np.interp(t, s, p[:, 0]), np.interp(t, s, p[:, 1])], 1), np.interp(t, s, w)
