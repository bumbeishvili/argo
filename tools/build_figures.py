"""The people and animals of the story, sculpted once here and shipped with the page.

  python3 tools/build_figures.py            writes web/figures.bin and web/figures.json

A figure is modelled the way a sculptor blocks one out: rounded forms (limbs, chest, skull, folds of
cloth) that melt into each other where they meet. The forms are distance fields; the surface is cut
from them on a fine grid (surface nets), so shoulders, necks and haunches come out as one skin and
not as stacked parts. Thin things (spears, horns, crests) are added as plain meshes.

For every vertex the tool also works out how much of the sky it sees (under the arms, between the
legs, inside folds, near the ground), because the page cannot afford to: that soft shade is what
makes a figure look lit and not painted. Limbs carry a pivot and a weight, so the page can swing
legs and arms when a figure walks.

A figure faces +x, stands on y = 0 and a person is 1 tall (z is to its right).
"""
import json
import math
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(os.path.dirname(HERE), "web")

# ------------------------------------------------------------------ colours (sRGB)
# The figures are meant to look like small models of pale clay standing on the paper sheet, washed thinly with the
# sheet's own inks: its red, its dark ink, the olive of its land, a little ochre and gold. Nothing here is brighter
# or purer than what is printed on the map.
SKIN, SKIN_PALE, HAIR, GREY = (0.71, 0.60, 0.50), (0.77, 0.68, 0.59), (0.25, 0.20, 0.16), (0.66, 0.64, 0.60)
LINEN, WOOL, WHITE = (0.79, 0.75, 0.66), (0.66, 0.59, 0.49), (0.85, 0.82, 0.75)
RED, PURPLE, BLUE, OCHRE, DARK = (0.56, 0.25, 0.19), (0.45, 0.29, 0.33), (0.42, 0.46, 0.50), (0.73, 0.60, 0.36), (0.21, 0.19, 0.17)
BRONZE, GOLD, WOOD, LEATHER, HORN, LION = (0.63, 0.52, 0.33), (0.86, 0.69, 0.32), (0.47, 0.37, 0.27), (0.45, 0.35, 0.27), (0.82, 0.77, 0.66), (0.69, 0.57, 0.37)
FIRE, FLAME, IRON = (1.0, 0.50, 0.12), (1.0, 0.86, 0.40), (0.36, 0.36, 0.36)


# ------------------------------------------------------------------ forms (each returns a function: points -> distance to its surface)

def cap(a, b, ra, rb=None):
    """A rod from a to b, ra thick at a and rb at b."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    rb = ra if rb is None else rb
    ab = b - a
    l2 = float(ab @ ab) or 1e-9

    def f(p):
        t = np.clip((p - a) @ ab / l2, 0, 1)
        return np.linalg.norm(p - a - t[:, None] * ab, axis=1) - (ra + (rb - ra) * t)
    return f


def chain(pts, radii):
    """Rods joined end to end."""
    fs = [cap(pts[k], pts[k + 1], radii[k], radii[k + 1]) for k in range(len(pts) - 1)]
    return lambda p: np.min([f(p) for f in fs], axis=0)


def ell(c, r, tilt=0.0, yaw=0.0):
    """An ellipsoid at c with half-axes r, tipped by `tilt` (nose up, about z) and turned by `yaw` (about y)."""
    c, r = np.asarray(c, float), np.asarray(r, float)
    ct, st, cy, sy = math.cos(tilt), math.sin(tilt), math.cos(yaw), math.sin(yaw)
    rot = np.array([[cy, 0, -sy], [0, 1, 0], [sy, 0, cy]]) @ np.array([[ct, -st, 0], [st, ct, 0], [0, 0, 1]])

    def f(p):
        q = (p - c) @ rot
        k0 = np.linalg.norm(q / r, axis=1)
        k1 = np.linalg.norm(q / (r * r), axis=1)
        return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
    return f


def rev(profile, folds=0, depth=0.0, cx=0.0, flare=1.0):
    """Cloth hanging round the body: [(y, half-depth, half-width)] from the hem up, with `folds` pleats `depth` deep at the hem."""
    ys = np.array([q[0] for q in profile])
    rx = np.array([q[1] for q in profile])
    rz = np.array([q[2] for q in profile])

    def f(p):
        y = p[:, 1]
        ax, az = np.interp(y, ys, rx), np.interp(y, ys, rz)
        x, z = p[:, 0] - cx, p[:, 2]
        rho = np.sqrt((x / ax) ** 2 + (z / az) ** 2)
        d = (rho - 1) * np.minimum(ax, az) * 0.9
        if folds:
            hang = np.clip((ys[-1] - y) / (ys[-1] - ys[0]), 0, 1) ** flare
            d -= depth * hang * np.cos(folds * np.arctan2(z / az, x / ax))
        return np.maximum(d, np.maximum(ys[0] - y, y - ys[-1]))
    return f


def smin(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def blend(fs, k=0.02):
    """Forms melted into one."""
    def f(p):
        d = fs[0](p)
        for g in fs[1:]:
            d = smin(d, g(p), k)
        return d
    return f


grow = lambda f, r: (lambda p: f(p) - r)                                 # the same form, r thicker
below = lambda f, y: (lambda p: np.maximum(f(p), p[:, 1] - y))           # only what lies under y
above = lambda f, y: (lambda p: np.maximum(f(p), y - p[:, 1]))
behind = lambda f, x: (lambda p: np.maximum(f(p), p[:, 0] - x))          # only what lies behind x
less = lambda f, g: (lambda p: np.maximum(f(p), -g(p)))                  # f with g carved out of it


def hash3(i):
    s = np.sin(i[..., 0] * 127.1 + i[..., 1] * 311.7 + i[..., 2] * 74.7) * 43758.5453
    return s - np.floor(s)


def noise(p):
    """Smooth noise, 0..1."""
    i = np.floor(p)
    f = p - i
    u = f * f * (3 - 2 * f)
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (u[:, 0] if dx else 1 - u[:, 0]) * (u[:, 1] if dy else 1 - u[:, 1]) * (u[:, 2] if dz else 1 - u[:, 2])
                out = out + w * hash3(i + np.array([dx, dy, dz]))
    return out


rough_up = lambda f, amount, freq, seed=0.0: (lambda p: f(p) - amount * (noise(p * freq + seed) - 0.5) - 0.5 * amount * (noise(p * freq * 2.3 + seed) - 0.5))


# ------------------------------------------------------------------ plain meshes for thin things

def smooth_normals(v, t):
    n = np.zeros_like(v)
    g = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])
    for k in range(3):
        np.add.at(n, t[:, k], g)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)


def tube(pts, radii, seg=6, squash=1.0):
    """A round rod through points; squash < 1 flattens it across z (a blade)."""
    pts = np.asarray(pts, float)
    n = len(pts)
    radii = np.full(n, radii, float) if np.isscalar(radii) else np.asarray(radii, float)
    v, t = [], []
    for k in range(n):
        d = pts[min(k + 1, n - 1)] - pts[max(k - 1, 0)]
        d /= np.linalg.norm(d)
        a = np.cross([0, 1, 0] if abs(d[1]) < 0.9 else [1, 0, 0], d)
        a /= np.linalg.norm(a)
        b = np.cross(d, a)
        for j in range(seg):
            th = j / seg * 2 * math.pi
            q = (a * math.cos(th) + b * math.sin(th)) * radii[k]
            q[2] *= squash
            v.append(pts[k] + q)
    for k in range(n - 1):
        for j in range(seg):
            p0, p1 = k * seg + j, k * seg + (j + 1) % seg
            t += [(p0, p0 + seg, p1), (p1, p0 + seg, p1 + seg)]
    for k, flip in ((0, False), (n - 1, True)):
        c = len(v)
        v.append(pts[k])
        for j in range(seg):
            p0, p1 = k * seg + j, k * seg + (j + 1) % seg
            t.append((c, p0, p1) if flip else (c, p1, p0))
    return np.array(v), np.array(t)


def lathe(profile, seg=14, at=(0, 0, 0), axis="y"):
    """Turned on a lathe: [(radius, height)] from the foot up. axis "z" lays it on its side, facing -z or +z."""
    v, t = [], []
    n = len(profile)
    for r, y in profile:
        for j in range(seg):
            th = j / seg * 2 * math.pi
            v.append((r * math.cos(th), y, r * math.sin(th)))
    for k in range(n - 1):
        for j in range(seg):
            p0, p1 = k * seg + j, k * seg + (j + 1) % seg
            t += [(p0, p0 + seg, p1), (p1, p0 + seg, p1 + seg)]
    v = np.array(v)
    if axis == "z":
        v = v[:, [0, 2, 1]]
    elif axis == "-z":
        v = v[:, [0, 2, 1]] * [1, 1, -1]
    elif axis == "x":
        v = v[:, [1, 0, 2]]
    return v + np.asarray(at, float), np.array(t)


def slab(outline, z0, z1):
    """A flat plate: an outline in x, y, between two z."""
    o = np.asarray(outline, float)
    n = len(o)
    c = o.mean(0)
    v = [(x, y, z0) for x, y in o] + [(x, y, z1) for x, y in o] + [(c[0], c[1], z0), (c[0], c[1], z1)]
    t = []
    for k in range(n):
        j = (k + 1) % n
        t += [(2 * n, j, k), (2 * n + 1, n + k, n + j), (k, j, n + k), (j, n + j, n + k)]
    return np.array(v, float), np.array(t)


# ------------------------------------------------------------------ a figure: its sculpted parts, its thin extras, its limbs

class Fig:
    def __init__(self):
        self.parts, self.extras, self.limbs = [], [], []
        self.hands = {}                         # a person's hands as sculpted: {"right": (x, y, z), "left": ...}
        self.shape = None                       # numbers the page sizes a piece by, which go with it in figures.json

    def part(self, f, colour, rough=0.85, glow=0.0, tint=0.0, moves=False, mottle=0.05):
        """A sculpted form in one material. `moves`: it is flesh, and follows the limbs."""
        self.parts.append(dict(f=f, c=colour, rough=rough, glow=glow, tint=tint, moves=moves, mottle=mottle))
        return self

    def extra(self, mesh, colour, rough=0.75, glow=0.0, tint=0.0, limb=None):
        """A thin thing as a plain mesh. limb: the limb (its number in self.limbs) whose hand holds it."""
        self.extras.append(dict(v=mesh[0], t=mesh[1], c=colour, rough=rough, glow=glow, tint=tint, limb=limb))
        return self

    def limb(self, f, pivot, sign, reach=0.14, leg=True, kind=0, pz=0.0):
        """Flesh near form f swings about `pivot` (x, y): fully from `reach` away from it. sign: how far and which
        way it swings with the stride. kind: 0 a leg, 1 the right arm, 2 the left arm (the page can raise an arm)."""
        self.limbs.append(dict(f=f, pivot=pivot, sign=sign, reach=reach, leg=leg, kind=kind, pz=pz))
        return len(self.limbs) - 1

    def placed(self, move=(0, 0, 0), size=1.0):
        """The same figure somewhere else, `size` times as large."""
        m = np.asarray(move, float)
        w = lambda f: (lambda p: f((p - m) / size) * size)
        out = Fig()
        out.parts = [dict(q, f=w(q["f"])) for q in self.parts]
        out.extras = [dict(q, v=q["v"] * size + m) for q in self.extras]
        out.limbs = [dict(q, f=w(q["f"]), pivot=(q["pivot"][0] * size + m[0], q["pivot"][1] * size + m[1]), reach=q["reach"] * size, pz=q["pz"] * size + m[2]) for q in self.limbs]
        return out

    def join(self, other):
        self.parts += other.parts
        self.extras += [dict(q, limb=None if q["limb"] is None else q["limb"] + len(self.limbs)) for q in other.extras]
        self.limbs += other.limbs
        return self


def nets(d, org, h):
    """Surface nets: one vertex in every grid cell the surface passes through, joined across the grid edges it cuts."""
    ins = d < 0
    nx, ny, nz = d.shape
    cnt = np.zeros((nx - 1, ny - 1, nz - 1), np.int8)
    corners = [(a, b, c) for c in (0, 1) for b in (0, 1) for a in (0, 1)]
    for a, b, c in corners:
        cnt += ins[a:nx - 1 + a, b:ny - 1 + b, c:nz - 1 + c]
    ci, cj, ck = np.nonzero((cnt > 0) & (cnt < 8))
    n = len(ci)
    idx = np.full(cnt.shape, -1, np.int64)
    idx[ci, cj, ck] = np.arange(n)
    acc, num = np.zeros((n, 3)), np.zeros(n)
    for a, b in ((0, 1), (2, 3), (4, 5), (6, 7), (0, 2), (1, 3), (4, 6), (5, 7), (0, 4), (1, 5), (2, 6), (3, 7)):
        ca, cb = np.array(corners[a]), np.array(corners[b])
        da, db = d[ci + ca[0], cj + ca[1], ck + ca[2]], d[ci + cb[0], cj + cb[1], ck + cb[2]]
        x = (da < 0) != (db < 0)
        t = np.where(x, da / np.where(x, da - db, 1.0), 0.0)
        acc += np.where(x[:, None], ca + t[:, None] * (cb - ca), 0.0)
        num += x
    v = (np.stack([ci, cj, ck], 1) + acc / num[:, None]) * h + org
    quads = []
    for ax in range(3):
        o1, o2 = ((1, 2), (2, 0), (0, 1))[ax]
        sa, sb = [slice(1, -1)] * 3, [slice(1, -1)] * 3
        sa[ax], sb[ax] = slice(0, -1), slice(1, None)
        e = np.stack(np.nonzero(ins[tuple(sa)] != ins[tuple(sb)]), 1)
        e[:, o1] += 1
        e[:, o2] += 1
        q = []
        for d1, d2 in ((-1, -1), (0, -1), (0, 0), (-1, 0)):
            c = e.copy()
            c[:, o1] += d1
            c[:, o2] += d2
            q.append(idx[c[:, 0], c[:, 1], c[:, 2]])
        quads.append(np.stack(q, 1))
    q = np.concatenate(quads)
    q = q[(q >= 0).all(1)]
    return v, np.concatenate([q[:, [0, 1, 2]], q[:, [0, 2, 3]]])


def sample(d, org, h, p):
    """The field between grid points."""
    q = (p - org) / h
    q = np.stack([np.clip(q[:, k], 0, d.shape[k] - 1.001) for k in range(3)], 1)
    i = np.floor(q).astype(int)
    f = q - i
    out = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (f[:, 0] if dx else 1 - f[:, 0]) * (f[:, 1] if dy else 1 - f[:, 1]) * (f[:, 2] if dz else 1 - f[:, 2])
                out = out + w * d[i[:, 0] + dx, i[:, 1] + dy, i[:, 2] + dz]
    return out


RNG = np.random.default_rng(7)
_u, _v = RNG.random(32), RNG.random(32)
HEMI = np.stack([np.sqrt(_u) * np.cos(2 * math.pi * _v), np.sqrt(_u) * np.sin(2 * math.pi * _v), np.sqrt(1 - _u)], 1)   # cosine-weighted


def sky_seen(d, org, h, v, n, ground=True, reach=0.26):
    """How much open sky each vertex sees past the figure itself and the ground it stands on (0..1)."""
    a = np.where(np.abs(n[:, 1:2]) < 0.9, [[0.0, 1.0, 0.0]], [[1.0, 0.0, 0.0]])
    t1 = np.cross(a, n)
    t1 /= np.linalg.norm(t1, axis=1, keepdims=True)
    t2 = np.cross(n, t1)
    open_ = np.zeros(len(v))
    start = v + n * h * 0.9
    for hx, hy, hz in HEMI:
        w = t1 * hx + t2 * hy + n * hz
        hit = np.zeros(len(v))
        for s in np.linspace(0.12, 1.0, 7) ** 1.6 * reach:
            q = start + w * s
            block = np.clip(0.5 - sample(d, org, h, q) / h, 0, 1)                       # soft: half in is half blocked
            if ground:
                block = np.maximum(block, np.clip(0.5 - q[:, 1] / h, 0, 1))
            hit = np.maximum(hit, block * (1 - 0.55 * s / reach))                      # what is far away shades less
        open_ += 1 - hit
    return open_ / len(HEMI)


def sculpt(fig, h=0.016, ground=True):
    """Cut the figure's surface and work out everything the page needs for each vertex."""
    fs = [q["f"] for q in fig.parts]
    lo, hi = np.full(3, np.inf), np.full(3, -np.inf)
    probe = np.stack(np.meshgrid(*[np.arange(-2.2, 2.2, 0.05)] * 3, indexing="ij"), -1).reshape(-1, 3)
    probe = probe[(probe[:, 1] > -0.6)]
    near = np.min([f(probe) for f in fs], axis=0) < 0.06
    lo, hi = probe[near].min(0) - 0.07, probe[near].max(0) + 0.07
    shape = np.ceil((hi - lo) / h).astype(int) + 1
    grid = np.stack(np.meshgrid(*[lo[k] + np.arange(shape[k]) * h for k in range(3)], indexing="ij"), -1).reshape(-1, 3)
    dist = lambda p: np.min([f(p) for f in fs], axis=0)
    d = dist(grid).reshape(shape)
    v, t = nets(d, lo, h)
    e = h * 0.5
    n = np.stack([dist(v + np.eye(3)[k] * e) - dist(v - np.eye(3)[k] * e) for k in range(3)], 1)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    v = v - n * dist(v)[:, None]                                                      # settle the vertices onto the surface
    dv = np.stack([f(v) for f in fs])
    w = np.exp(-(dv - dv.min(0)) / (h * 0.22))
    w /= w.sum(0)
    col = sum(w[k][:, None] * np.asarray(q["c"], float) for k, q in enumerate(fig.parts))
    col = col * (1 + sum(w[k] * q["mottle"] for k, q in enumerate(fig.parts)) * (2.4 * (noise(v * 34) - 0.5) + 1.6 * (noise(v * 87 + 3.0) - 0.5)))[:, None]   # the tooth of clay and paper
    get = lambda key: sum(w[k] * q[key] for k, q in enumerate(fig.parts))
    rough, glow, tint = get("rough"), get("glow"), get("tint")
    flesh = sum(w[k] for k, q in enumerate(fig.parts) if q["moves"]) if any(q["moves"] for q in fig.parts) else np.zeros(len(v))
    limb, lw = np.zeros(len(v), int), np.zeros(len(v))
    best = np.full(len(v), 0.02)
    for k, q in enumerate(fig.limbs):
        dl = q["f"](v)
        if q["leg"]:
            away = q["pivot"][1] - v[:, 1]
        elif q["kind"]:
            away = np.linalg.norm(v - [q["pivot"][0], q["pivot"][1], q["pz"]], axis=1)       # an arm, whichever way it is held
        else:
            away = np.hypot(v[:, 0] - q["pivot"][0], v[:, 1] - q["pivot"][1])
        s = np.clip((away - 0.01) / q["reach"], 0, 1)
        take = dl < best
        best = np.where(take, dl, best)
        limb = np.where(take, k + 1, limb)
        lw = np.where(take, s * s * (3 - 2 * s) * flesh, lw)
    seen = sky_seen(d, lo, h, v, n, ground)
    # the thin extras: lit by the same sky, shaded by the body
    for q in fig.extras:
        en = smooth_normals(q["v"], q["t"])
        t = np.concatenate([t, q["t"] + len(v)])
        k = len(q["v"])
        seen = np.concatenate([seen, 0.25 + 0.75 * sky_seen(d, lo, h, q["v"], en, ground)])
        v, n = np.concatenate([v, q["v"]]), np.concatenate([n, en])
        col = np.concatenate([col, np.tile(np.asarray(q["c"], float), (k, 1))])
        rough, glow, tint = np.concatenate([rough, np.full(k, q["rough"])]), np.concatenate([glow, np.full(k, q["glow"])]), np.concatenate([tint, np.full(k, q["tint"])])
        held = q["limb"] is not None
        limb, lw = np.concatenate([limb, np.full(k, q["limb"] + 1 if held else 0, int)]), np.concatenate([lw, np.full(k, 1.0 if held else 0.0)])
    g = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]])                     # every face turned outwards
    flip = (g * (n[t[:, 0]] + n[t[:, 1]] + n[t[:, 2]])).sum(1) < 0
    t[flip] = t[flip][:, [0, 2, 1]]
    return dict(v=v, n=n, t=t, col=np.clip(col, 0, 1), rough=rough, glow=glow, tint=tint, seen=seen, limb=limb, lw=lw,
                limbs=[(q["pivot"][0], q["pivot"][1], q["kind"], q["sign"]) for q in fig.limbs])


# ------------------------------------------------------------------ people

def arm_pose(name, s, sw):
    """Elbow and hand for an arm: s = 1 right, -1 left; sw is half the width of the shoulders."""
    return {
        "down": ((-0.005, 0.635, s * (sw + 0.040)), (0.030, 0.495, s * (sw + 0.046))),
        "up": ((0.020, 0.900, s * (sw + 0.075)), (0.045, 1.050, s * (sw + 0.035))),
        "fwd": ((0.110, 0.700, s * (sw + 0.025)), (0.255, 0.745, s * (sw - 0.025))),
        "out": ((0.000, 0.800, s * (sw + 0.175)), (0.000, 0.820, s * (sw + 0.315))),
        "bound": ((-0.010, 0.875, s * (sw + 0.150)), (-0.015, 1.010, s * (sw + 0.262))),
        "hold": ((0.020, 0.650, s * (sw + 0.050)), (0.150, 0.665, s * (sw + 0.060))),
        "high": ((0.100, 0.860, s * (sw + 0.055)), (0.215, 0.990, s * (sw + 0.015))),
        "hip": ((-0.030, 0.660, s * (sw + 0.085)), (0.040, 0.575, s * (sw + 0.020))),
        "carry": ((0.004, 0.655, s * (sw + 0.070)), (0.045, 0.545, s * (sw + 0.100))),
        # both hands on one shaft held before the body, sloping forward and down: the right hand lower, the left above it
        "dig_low": ((0.075, 0.665, s * (sw + 0.007)), (0.180, 0.575, s * (sw - 0.088))),
        "dig_high": ((0.050, 0.665, s * (sw + 0.017)), (0.130, 0.670, s * (sw - 0.118))),
    }[name]


def person(robe=LINEN, skin=SKIN, hair=HAIR, long=False, tint=False, right=None, left=None, woman=False, bare=False, helmet=False, crest=None,
           crown=False, beard=False, cloak=None, lion=False, belt=None, veil=None, spear=False, shield=None, club=False, staff=False, jar=False,
           lyre=False, bow=False, torch=False, sword=False, hammer=False, ride=False, cuirass=False, kneel=False):
    fig = Fig()
    sw, hw = (0.098, 0.100) if woman else (0.118, 0.088)
    cloth = dict(rough=0.92, tint=1.0 if tint else 0.0, mottle=0.07)
    # ---- flesh
    head = [ell((0.004, 0.925, 0), (0.064, 0.077, 0.057)), ell((0.024, 0.887, 0), (0.044, 0.048, 0.041)), ell((0.068, 0.913, 0), (0.014, 0.020, 0.012))]
    trunk = [ell((-0.004, 0.715, 0), (0.078 if not woman else 0.070, 0.105, sw * 0.98)), cap((-0.010, 0.795, -sw + 0.028), (-0.010, 0.795, sw - 0.028), 0.046),
             ell((0.0, 0.61, 0), (0.062, 0.085, 0.086 if not woman else 0.074)), ell((-0.006, 0.525, 0), (0.078, 0.072, hw + 0.012))]
    if woman:
        trunk += [ell((0.045, 0.715, z), (0.036, 0.036, 0.038)) for z in (-0.042, 0.042)]
    trunk_f = blend(trunk, 0.03)
    flesh = head + [cap((-0.008, 0.80, 0), (0.0, 0.875, 0), 0.033, 0.030)] + trunk
    for s in (1, -1):
        z = s * 0.056
        if ride:
            hipj, knee, ankle = (0.0, 0.50, z), (0.150, 0.385, s * 0.150), (0.115, 0.170, s * 0.165)
        elif kneel:
            hipj, knee, ankle = (0.0, 0.50, z), (0.160, 0.300, z), (0.020, 0.060, z)
        else:
            hipj, knee, ankle = (0.0, 0.50, z), (0.008, 0.275, s * 0.060), (-0.004, 0.060, s * 0.062)
        leg = [cap(hipj, knee, 0.060, 0.041), cap(knee, ankle, 0.039, 0.025), ell(((knee[0] + ankle[0]) / 2 - 0.016, knee[1] * 0.68 + ankle[1] * 0.32, knee[2] * 0.6 + ankle[2] * 0.4), (0.030, 0.062, 0.030)),
               cap((ankle[0] - 0.010, ankle[1] - 0.038, ankle[2]), (ankle[0] + 0.078, ankle[1] - 0.044, ankle[2] + s * 0.008), 0.025, 0.018)]
        flesh += leg
        if not (ride or kneel or long):
            fig.limb(blend(leg, 0.02), (0.0, 0.50), s)
    hands, held = {}, {}
    for side, s in (("right", 1), ("left", -1)):
        pose = (right if s > 0 else left) or ("hold" if s > 0 and (spear or staff) else "up" if s > 0 and (club or torch or sword or hammer) else "hold" if s < 0 and shield
                                              else "fwd" if s < 0 and (bow or lyre) else "down")
        sh = (-0.008, 0.795, s * (sw + 0.012))
        el, ha = arm_pose(pose, s, sw)
        arm = [cap(sh, el, 0.038, 0.029), cap(el, ha, 0.029, 0.021), ell(ha, (0.026, 0.030, 0.021))]
        flesh += arm
        hands[side] = np.array(ha)
        # every arm turns at the shoulder, so the page can raise or lower it from the way it is sculpted here;
        # one that hangs also swings with the stride
        held[side] = fig.limb(blend(arm, 0.02), (sh[0], sh[1]), -0.55 * s if pose == "down" else 0.0, reach=0.085, leg=False, kind=1 if s > 0 else 2, pz=sh[2])
    fig.part(blend(flesh, 0.022), skin, rough=0.86, moves=True, mottle=0.05)
    # ---- cloth
    if long:
        skirt = rev([(0.028, 0.118, 0.150 if woman else 0.140), (0.30, 0.100, 0.128), (0.585, 0.070, 0.094)], folds=15, depth=0.011, flare=0.8)
        top = below(grow(trunk_f, 0.016), 0.822)
        gown = [top, skirt]
        if woman:
            gown.append(above(below(grow(trunk_f, 0.027), 0.80), 0.50))            # the overfold of a peplos
        fig.part(blend(gown, 0.02), robe, **cloth)
    elif not bare:
        skirt = rev([(0.375, 0.108, 0.136), (0.46, 0.100, 0.126), (0.585, 0.071, 0.094)], folds=13, depth=0.008, flare=0.8)
        fig.part(blend([below(grow(trunk_f, 0.015), 0.822), skirt], 0.018), robe, **cloth)
    else:
        fig.part(rev([(0.40, 0.098, 0.124), (0.50, 0.090, 0.112), (0.575, 0.072, 0.096)], folds=9, depth=0.006), robe, **cloth)      # a loincloth
    if cuirass:
        fig.part(above(below(grow(trunk_f, 0.024), 0.818), 0.565), BRONZE, rough=0.58, mottle=0.03)
        fig.part(rev([(0.44, 0.104, 0.131), (0.565, 0.086, 0.110)], folds=16, depth=0.007), LEATHER, rough=0.8)                     # the strips below it
    if belt:
        fig.part(rev([(0.563, 0.082, 0.106), (0.600, 0.082, 0.106)]), belt, rough=0.58, mottle=0.02)
    if cloak or lion:
        c = LION if lion else cloak
        drape = behind(rev([(0.17, 0.118, 0.175), (0.50, 0.108, 0.158), (0.80, 0.082, 0.150), (0.835, 0.04, 0.13)], folds=6, depth=0.014, cx=-0.035, flare=0.7), -0.012)
        over = [drape] + [ell((-0.012, 0.812, s * (sw + 0.005)), (0.062, 0.040, 0.062)) for s in (1, -1)]
        if lion:
            over += [cap((0.0, 0.80, s * 0.10), (0.085, 0.725, s * 0.012), 0.024, 0.02) for s in (1, -1)]                           # the paws knotted on the chest
            over += [less(ell((-0.012, 0.948, 0), (0.079, 0.080, 0.072)), ell((0.085, 0.895, 0), (0.07, 0.062, 0.058)))]
            over += [ell((-0.025, 1.028, s * 0.046), (0.018, 0.022, 0.014)) for s in (1, -1)]
        else:
            over.append(cap((0.035, 0.80, -0.07), (0.035, 0.80, 0.07), 0.022))                                                      # pinned across the throat
        fig.part(blend(over, 0.016), c, rough=0.9, mottle=0.10 if lion else 0.07)
    # ---- head
    face = ell((0.090, 0.893, 0), (0.066, 0.058, 0.052))
    if helmet:
        fig.part(less(ell((-0.004, 0.940, 0), (0.076, 0.084, 0.068)), face), BRONZE, rough=0.58, mottle=0.03)
        if crest:
            arc = [(-0.105 + 0.118 * math.cos(a), 0.972 + 0.118 * math.sin(a)) for a in np.linspace(0.12, 2.75, 12)]
            fig.extra(slab(arc + [(-0.105 + 0.07 * math.cos(a), 0.972 + 0.07 * math.sin(a)) for a in np.linspace(2.75, 0.12, 8)], -0.011, 0.011), crest, rough=0.95)
    elif veil:
        hood = less(ell((-0.010, 0.940, 0), (0.078, 0.082, 0.070)), face)
        fig.part(blend([hood, behind(rev([(0.50, 0.085, 0.125), (0.86, 0.07, 0.10)], folds=5, depth=0.008, cx=-0.03), -0.02)], 0.02), veil, rough=0.9)
    elif not lion:
        locks = [less(ell((-0.014, 0.950, 0), (0.070, 0.066, 0.063)), ell((0.085, 0.905, 0), (0.06, 0.05, 0.05)))]
        if woman or long and not beard:
            locks += [ell((-0.052, 0.865, 0), (0.034, 0.075, 0.050)), ell((-0.082, 0.935, 0), (0.032, 0.032, 0.032))]
        fig.part(rough_up(blend(locks, 0.015), 0.012, 60), hair, rough=0.9, mottle=0.12)
    if beard:
        fig.part(rough_up(blend([ell((0.040, 0.862, 0), (0.036, 0.044, 0.040)), ell((0.012, 0.880, 0), (0.05, 0.03, 0.05))], 0.01), 0.008, 70), hair, rough=0.9, mottle=0.12)
    if crown:
        fig.extra(lathe([(0.064, 1.000), (0.070, 1.000), (0.072, 1.038), (0.066, 1.038)], 14, (0.0, 0, 0)), GOLD, rough=0.58, glow=0.1)
        for k in range(7):
            a = k / 7 * 2 * math.pi
            x, z = 0.069 * math.cos(a), 0.069 * math.sin(a)
            fig.extra(tube([(x, 1.036, z), (x, 1.075, z)], [0.012, 0.002], 4), GOLD, rough=0.58, glow=0.1)
    # ---- what is carried
    r, l = hands["right"], hands["left"]
    if spear:
        x, z = r[0] + 0.012, r[2] + 0.004
        fig.extra(tube([(x, 0.0, z), (x, 1.50, z)], 0.0105, 5), WOOD, limb=held["right"])
        fig.extra(tube([(x, 1.49, z), (x, 1.53, z), (x, 1.60, z), (x, 1.665, z)], [0.012, 0.030, 0.020, 0.001], 6, squash=0.4), BRONZE, rough=0.58, limb=held["right"])
    if staff:
        x, z = r[0] + 0.012, r[2] + 0.004
        fig.extra(tube([(x, 0.0, z), (x, 1.16, z), (x + 0.03, 1.23, z), (x + 0.08, 1.24, z)], [0.014, 0.012, 0.012, 0.010], 5), WOOD, limb=held["right"])
    if club:
        fig.extra(tube([r + [0, -0.03, 0], r + [-0.03, 0.10, 0], r + [-0.10, 0.27, -0.01], r + [-0.17, 0.42, -0.02], r + [-0.185, 0.455, -0.02]], [0.016, 0.02, 0.036, 0.052, 0.03], 7), WOOD, rough=0.85, limb=held["right"])
    if hammer:
        fig.extra(tube([r + [0, -0.03, 0], r + [-0.05, 0.22, 0]], 0.012, 5), WOOD, limb=held["right"])
        fig.extra(tube([r + [-0.10, 0.20, 0], r + [0.0, 0.24, 0]], 0.032, 6), IRON, rough=0.58, limb=held["right"])
    if sword:
        fig.extra(tube([r + [0, 0.02, 0], r + [0.0, 0.34, 0], r + [0.0, 0.40, 0]], [0.022, 0.018, 0.001], 6, squash=0.3), GREY, rough=0.58, limb=held["right"])
        fig.extra(tube([r + [-0.045, 0.02, 0], r + [0.045, 0.02, 0]], 0.009, 4), BRONZE, rough=0.58, limb=held["right"])
    if torch:
        fig.extra(tube([r + [0, -0.05, 0], r + [0, 0.27, 0]], [0.011, 0.016], 5), WOOD, limb=held["right"])
        fig.extra(lathe([(0.001, 0.25), (0.034, 0.29), (0.04, 0.34), (0.022, 0.42), (0.001, 0.50)], 8, r), FIRE, rough=1, glow=1, limb=held["right"])
        fig.extra(lathe([(0.001, 0.27), (0.02, 0.30), (0.022, 0.34), (0.001, 0.41)], 6, r), FLAME, rough=1, glow=1, limb=held["right"])
    if shield:
        at = (l[0] - 0.02, l[1] + 0.02, l[2] - 0.035)
        fig.extra(lathe([(0.001, 0.070), (0.09, 0.060), (0.17, 0.034), (0.205, 0.012), (0.232, 0.010), (0.232, -0.004), (0.205, -0.004), (0.001, 0.02)], 18, at, "-z"), shield, rough=0.58, limb=held["left"])
        fig.extra(lathe([(0.205, 0.0125), (0.234, 0.0105), (0.234, -0.0045), (0.205, -0.0045)], 18, at, "-z"), BRONZE, rough=0.58, limb=held["left"])
    if jar:
        fig.extra(lathe([(0.001, 0.0), (0.03, 0.005), (0.07, 0.07), (0.068, 0.13), (0.028, 0.17), (0.026, 0.20), (0.045, 0.215), (0.001, 0.21)], 10, r + [0.03, -0.20, 0.03]), (0.62, 0.36, 0.22), rough=0.6, limb=held["right"])
    if lyre:
        for s in (1, -1):
            fig.extra(tube([l + [0.02, -0.06, s * 0.02], l + [0.03, 0.03, s * 0.065], l + [0.025, 0.12, s * 0.05], l + [0.02, 0.15, s * 0.06]], [0.012, 0.009, 0.008, 0.006], 5), HORN, rough=0.5, limb=held["left"])
        fig.extra(tube([l + [0.022, 0.125, -0.06], l + [0.022, 0.125, 0.06]], 0.006, 4), WOOD, limb=held["left"])
        fig.extra(lathe([(0.001, -0.02), (0.035, -0.012), (0.04, 0.0), (0.001, 0.012)], 8, l + [0.02, -0.07, 0], "x"), (0.42, 0.30, 0.16), rough=0.5, limb=held["left"])
    if bow:
        arc = [l + [0.012 + 0.07 * math.cos(a), 0.255 * math.sin(a), 0.0] for a in np.linspace(-1.35, 1.35, 9)]
        fig.extra(tube(arc, [0.004, 0.008, 0.010, 0.011, 0.012, 0.011, 0.010, 0.008, 0.004], 5), WOOD, limb=held["left"])
        fig.extra(tube([arc[0], arc[-1]], 0.0028, 3), LINEN, limb=held["left"])
    fig.hands = hands
    return fig


# ------------------------------------------------------------------ animals

def four_legs(fig, hide, hoof, front, hind, rf, rh, moves=True):
    """Legs for a beast: front and hind are (shoulder, knee, foot) for the right side; radii top, knee, pastern."""
    forms = []
    for (top, knee, foot), (r0, r1, r2), sign in ((front, rf, 1), (hind, rh, -1)):
        for s in (1, -1):
            m = lambda q: (q[0], q[1], q[2] * s)
            leg = [cap(m(top), m(knee), r0, r1), cap(m(knee), m(foot), r1 * 0.9, r2), ell(m(knee), (r1 * 1.08,) * 3)]
            forms += leg
            f = m(foot)
            fig.part(cap((f[0], f[1] - 0.006, f[2]), (f[0] + 0.012, 0.016, f[2]), r2 * 1.12, r2 * 1.36), hoof, rough=0.58, moves=True, mottle=0.02)
            if moves:
                fig.limb(blend(leg + [cap((f[0], f[1], f[2]), (f[0] + 0.012, 0.0, f[2]), r2 * 1.5)], 0.02), (top[0], top[1] + 0.03), sign * s, reach=0.16)
    return forms


def horse(colour=(0.50, 0.40, 0.31)):
    fig = Fig()
    dark = tuple(c * 0.55 for c in colour)
    body = [ell((0.0, 0.725, 0), (0.37, 0.150, 0.128)), ell((0.275, 0.745, 0), (0.165, 0.170, 0.125)), ell((-0.31, 0.755, 0), (0.175, 0.170, 0.138)),
            cap((0.33, 0.80, 0), (0.515, 1.045, 0), 0.108, 0.064), cap((0.505, 1.075, 0), (0.705, 0.925, 0), 0.060, 0.036), ell((0.55, 1.045, 0), (0.072, 0.074, 0.052)),
            ell((0.715, 0.915, 0), (0.038, 0.036, 0.034))]
    body += four_legs(fig, colour, DARK, ((0.30, 0.63, 0.078), (0.312, 0.355, 0.072), (0.305, 0.075, 0.072)), ((-0.335, 0.67, 0.088), (-0.375, 0.395, 0.082), (-0.335, 0.075, 0.082)),
                      (0.056, 0.033, 0.023), (0.074, 0.036, 0.024))
    fig.part(rough_up(blend(body, 0.035), 0.006, 48), colour, rough=0.88, moves=True, mottle=0.10)
    fig.part(rough_up(chain([(0.50, 1.115, 0), (0.42, 1.01, 0), (0.33, 0.885, 0), (0.27, 0.84, 0)], [0.022, 0.030, 0.030, 0.02]), 0.012, 50), dark, rough=0.95, mottle=0.1)
    fig.part(rough_up(chain([(-0.475, 0.80, 0), (-0.555, 0.74, 0), (-0.585, 0.55, 0), (-0.57, 0.36, 0)], [0.028, 0.034, 0.042, 0.024]), 0.014, 45), dark, rough=0.95, mottle=0.1)
    for s in (1, -1):
        fig.extra(tube([(0.50, 1.105, s * 0.03), (0.492, 1.175, s * 0.036)], [0.02, 0.003], 5, squash=0.6), colour)
    return fig


def bull():
    fig = Fig()
    hide, pale = (0.52, 0.40, 0.30), (0.68, 0.58, 0.46)
    body = [ell((-0.06, 0.565, 0), (0.50, 0.235, 0.205)), ell((0.30, 0.665, 0), (0.245, 0.250, 0.200)), ell((-0.43, 0.605, 0), (0.220, 0.230, 0.200)),
            ell((0.43, 0.43, 0), (0.12, 0.15, 0.065)), cap((0.42, 0.66, 0), (0.63, 0.61, 0), 0.170, 0.128),
            ell((0.735, 0.565, 0), (0.150, 0.112, 0.112), tilt=-0.75), cap((0.775, 0.505, 0), (0.855, 0.405, 0), 0.076, 0.064)]
    body += four_legs(fig, hide, BRONZE, ((0.32, 0.43, 0.118), (0.335, 0.225, 0.118), (0.33, 0.07, 0.118)), ((-0.45, 0.47, 0.128), (-0.505, 0.245, 0.128), (-0.47, 0.07, 0.128)),
                      (0.078, 0.046, 0.034), (0.092, 0.048, 0.034))
    fig.part(rough_up(blend(body, 0.04), 0.010, 42), hide, rough=0.9, moves=True, mottle=0.12)
    fig.part(ell((0.872, 0.385, 0), (0.05, 0.05, 0.062)), pale, rough=0.5, mottle=0.03)
    for s in (1, -1):
        fig.extra(tube([(0.665, 0.655, s * 0.085), (0.665, 0.70, s * 0.19), (0.71, 0.775, s * 0.245), (0.775, 0.845, s * 0.235)], [0.032, 0.028, 0.019, 0.003], 7), HORN, rough=0.58)
        fig.extra(tube([(0.63, 0.63, s * 0.11), (0.60, 0.635, s * 0.185)], [0.03, 0.006], 5, squash=1.0), hide)
    fig.extra(tube([(-0.635, 0.675, 0), (-0.69, 0.50, 0), (-0.685, 0.28, 0), (-0.68, 0.17, 0)], [0.022, 0.016, 0.014, 0.034], 6), (0.10, 0.07, 0.05), rough=0.9)
    return fig


def boar():
    fig = Fig()
    hide = (0.36, 0.30, 0.25)
    body = [ell((-0.06, 0.345, 0), (0.39, 0.190, 0.150)), ell((0.17, 0.405, 0), (0.205, 0.205, 0.155)), ell((-0.30, 0.35, 0), (0.16, 0.175, 0.145)),
            cap((0.30, 0.385, 0), (0.60, 0.265, 0), 0.142, 0.052), ell((0.62, 0.258, 0), (0.03, 0.045, 0.045))]
    body += four_legs(fig, hide, DARK, ((0.20, 0.27, 0.085), (0.21, 0.14, 0.085), (0.205, 0.05, 0.085)), ((-0.30, 0.27, 0.09), (-0.335, 0.15, 0.09), (-0.31, 0.05, 0.09)),
                      (0.052, 0.032, 0.024), (0.06, 0.034, 0.024))
    fig.part(rough_up(blend(body, 0.035), 0.012, 55), hide, rough=0.9, moves=True, mottle=0.12)
    fig.part(rough_up(chain([(0.33, 0.585, 0), (0.12, 0.615, 0), (-0.12, 0.55, 0), (-0.32, 0.50, 0)], [0.018, 0.034, 0.03, 0.016]), 0.02, 60), (0.09, 0.075, 0.065), rough=0.95, mottle=0.1)
    for s in (1, -1):
        fig.extra(tube([(0.55, 0.265, s * 0.05), (0.585, 0.315, s * 0.068), (0.575, 0.365, s * 0.064)], [0.014, 0.010, 0.002], 5), HORN, rough=0.58)
        fig.extra(tube([(0.33, 0.50, s * 0.085), (0.31, 0.575, s * 0.105)], [0.032, 0.004], 5, squash=0.5), hide)
    fig.extra(tube([(-0.445, 0.40, 0), (-0.50, 0.37, 0), (-0.51, 0.30, 0)], [0.012, 0.008, 0.012], 4), hide)
    return fig


def dragon_head():
    """1 long, jaws open towards +x; it joins a body 0.5 thick at its back."""
    fig = Fig()
    green, belly = (0.27, 0.36, 0.35), (0.80, 0.68, 0.42)
    skull = [ell((0.14, 0.03, 0), (0.42, 0.24, 0.27)), ell((0.55, 0.10, 0), (0.36, 0.105, 0.17), tilt=0.16), ell((0.86, 0.13, 0), (0.07, 0.06, 0.12))]
    skull += [ell((0.33, 0.22, s * 0.15), (0.13, 0.07, 0.07), tilt=0.3) for s in (1, -1)]                                   # the brows
    fig.part(rough_up(blend(skull, 0.05), 0.016, 26), green, rough=0.58, mottle=0.14)
    fig.part(blend([ell((0.50, -0.16, 0), (0.36, 0.075, 0.15), tilt=-0.30), ell((0.16, -0.10, 0), (0.25, 0.12, 0.21))], 0.04), belly, rough=0.5, mottle=0.08)
    for s in (1, -1):
        fig.part(ell((0.40, 0.205, s * 0.185), (0.05, 0.042, 0.042)), (1.0, 0.82, 0.2), glow=1.0, mottle=0)
        fig.extra(tube([(-0.02, 0.23, s * 0.14), (-0.20, 0.36, s * 0.20), (-0.36, 0.40, s * 0.21)], [0.05, 0.034, 0.004], 6), HORN, rough=0.58)
        for k in range(5):
            x = 0.42 + k * 0.095
            fig.extra(tube([(x, 0.03, s * (0.13 - k * 0.012)), (x + 0.01, -0.07, s * (0.13 - k * 0.012))], [0.02, 0.002], 4), WHITE, rough=0.58)
            fig.extra(tube([(x - 0.03, -0.17 - k * 0.028, s * (0.11 - k * 0.01)), (x - 0.02, -0.09 - k * 0.028, s * (0.11 - k * 0.01))], [0.017, 0.002], 4), WHITE, rough=0.58)
    fig.extra(slab([(0.30, 0.24), (0.22, 0.36), (0.12, 0.27), (0.03, 0.38), (-0.07, 0.27), (-0.17, 0.36), (-0.27, 0.23), (-0.2, 0.18), (0.2, 0.2)], -0.012, 0.012), (0.55, 0.20, 0.13), rough=0.7)
    fig.extra(tube([(0.55, -0.06, 0), (0.80, -0.12, 0.0), (0.95, -0.10, 0.045)], [0.022, 0.016, 0.004], 5), RED, rough=0.7)
    fig.extra(tube([(0.80, -0.12, 0.0), (0.95, -0.12, -0.045)], [0.014, 0.004], 5), RED, rough=0.7)
    return fig


def dragon_coil():
    """One length of the dragon: radius about 1, scaled by the scene; green back with a ridge, pale belly."""
    fig = Fig()
    fig.part(rough_up(ell((0, 0, 0), (1.25, 1.0, 1.0)), 0.07, 5.5), (0.27, 0.36, 0.35), rough=0.7, mottle=0.14)
    fig.part(ell((0, -0.22, 0), (1.18, 0.86, 0.80)), (0.80, 0.68, 0.42), rough=0.7, mottle=0.08)
    fig.part(ell((0, 0.98, 0), (0.75, 0.30, 0.13)), RED, rough=0.8)
    return fig


# ------------------------------------------------------------------ trees and rocks

def oak():
    """About 1.5 high; the bough the Fleece hangs on reaches towards +x."""
    fig = Fig()
    wood = [chain([(0, -0.02, 0), (0.02, 0.35, 0.02), (-0.03, 0.70, 0.0), (0.02, 0.98, -0.02)], [0.125, 0.085, 0.07, 0.05]),
            chain([(-0.02, 0.60, 0), (0.28, 0.80, 0.10), (0.54, 0.86, 0.14)], [0.055, 0.042, 0.028]), cap((0, 0.68, 0), (-0.27, 0.92, -0.14), 0.05, 0.032),
            cap((0.0, 0.75, 0), (0.05, 0.98, 0.26), 0.045, 0.03)]
    wood += [cap((0.03 * math.cos(a), 0.06, 0.03 * math.sin(a)), (0.17 * math.cos(a), -0.02, 0.17 * math.sin(a)), 0.05, 0.022) for a in (0.4, 1.9, 3.3, 4.8)]   # roots
    fig.part(rough_up(blend(wood, 0.03), 0.018, 38), (0.42, 0.34, 0.26), rough=0.95, mottle=0.14)
    crown = [ell((0.0, 1.24, 0.0), (0.42, 0.30, 0.40)), ell((0.31, 1.07, 0.17), (0.28, 0.20, 0.27)), ell((-0.34, 1.10, -0.15), (0.30, 0.21, 0.28)), ell((0.06, 1.12, -0.34), (0.27, 0.20, 0.26)),
             ell((-0.10, 1.10, 0.34), (0.27, 0.20, 0.27)), ell((0.17, 1.46, -0.06), (0.26, 0.19, 0.25)), ell((-0.19, 1.43, 0.11), (0.25, 0.18, 0.24))]
    fig.part(rough_up(rough_up(blend(crown, 0.07), 0.16, 5.5, 3.0), 0.07, 15, 1.0), (0.53, 0.54, 0.34), rough=0.95, mottle=0.20)
    return fig


# The sheet's own land colours from low ground to high (RAMP_NB and RAMP_GEO in build_maps.py): rocks are cut
# from the same card as the relief they stand on, so they take its tints and not a stone grey of their own.
LAND_NB = [(0.0, (0.57, 0.55, 0.44)), (0.45, (0.47, 0.45, 0.36)), (1.0, (0.36, 0.34, 0.29))]
LAND_GEO = [(0.0, (0.70, 0.62, 0.45)), (0.4, (0.60, 0.49, 0.35)), (1.0, (0.42, 0.32, 0.25))]


def massif(seed, wide=0.8, top=1.0, crag=0.6, steep=0.6, ramp=LAND_NB, wall=None):
    """High ground about `top` high and `wide` to either side, cut like the relief of the sheet: sharp crests
    running down from its summit with gullies between them, and steep flanks. steep: lower = flatter on top with
    sheerer sides. wall = (x, z, far, lean): a sheer face on the side that looks along (x, z), `far` out from the
    middle, leaning back by `lean` as it rises."""
    fig = Fig()

    def height(x, z):
        q = np.stack([x, np.zeros_like(x), z], 1) / wide
        r = np.hypot(x, z) / wide * (1 + 0.30 * (noise(q * 1.7 + seed) - 0.5))
        crest = 0.6 * (1 - np.abs(2 * noise(q * 2.3 + seed * 1.3) - 1)) + 0.4 * (1 - np.abs(2 * noise(q * 5.1 + seed * 2.9) - 1))
        cut = np.clip((r - 0.08) / 0.4, 0, 1)                                      # the summit itself stays whole
        return top * np.clip(1 - r, 0, 1) ** steep * (1 - 0.55 * crag * (1 - crest) * cut) - 3.0 * np.clip(r - 1, 0, None) * wide

    def f(p):
        x, y, z = p[:, 0], p[:, 1], p[:, 2]
        e = 0.008
        slope = np.hypot(height(x + e, z) - height(x - e, z), height(x, z + e) - height(x, z - e)) / (2 * e)
        d = (y - height(x, z)) / np.sqrt(1 + np.minimum(slope, 5.0) ** 2) - 0.010 * (noise(p * 23 + seed) - 0.5)
        if wall:
            wx, wz, far, lean = wall
            d = np.maximum(d, x * wx + z * wz - far + y * math.tan(lean) + 0.016 * (noise(p * 8 + seed) - 0.5))
        return np.maximum(d, -0.3 - y)
    fig.part(f, ramp[0][1], rough=0.95, mottle=0.0)
    return fig, (ramp, top)


def ink_rock(m, ramp, top):
    """The tint of the sheet's land at that height, with the tooth of its paper."""
    t = np.clip(m["v"][:, 1] / top, 0, 1)
    col = np.stack([np.interp(t, [q[0] for q in ramp], [q[1][k] for q in ramp]) for k in range(3)], 1)
    m["col"] = np.clip(col * (1 + 0.10 * (2.4 * (noise(m["v"] * 34) - 0.5) + 1.6 * (noise(m["v"] * 87 + 3.0) - 0.5)))[:, None], 0, 1)
    return m


def boulder(seed, wide=0.8):
    """One rough stone, about 1 high."""
    fig = Fig()
    base = ell((0, 0.36, 0), (wide * 0.92, 0.66, wide * 0.84))

    def f(p):
        d = base(p) - 0.30 * (noise(p * 2.3 + seed) - 0.5) - 0.13 * (noise(p * 5.6 + seed * 1.7) - 0.5) - 0.05 * (noise(p * 14 + seed) - 0.5)
        return np.maximum(d, -0.3 - p[:, 1])
    fig.part(f, (0.52, 0.49, 0.43), rough=0.95, mottle=0.14)
    return fig


# A barrow, in its own lengths: it is 1 long (along x), so wide and so high. The page raises it over a body that
# lies along x, and sizes it by the same numbers, which go with it in figures.json (story/scenes.js).
BARROW = dict(wide=0.60, high=0.215)
EARTH, STONE = (0.45, 0.39, 0.30), (0.52, 0.49, 0.43)


def barrow():
    """A grave mound of freshly dug earth: a long heap thrown up by the spadeful and not yet settled, lumpy with
    clods, with a few stones turned up in the digging bedded in its flanks. Below the level (y = 0) it falls away
    steeply, so it can be let into rough land."""
    fig = Fig()
    a, b, top = 0.5, BARROW["wide"] / 2, BARROW["high"]

    def reach(q):
        """How far out a point is: 0 over the middle, 1 at the foot of the heap, whose outline wanders."""
        return np.hypot(q[:, 0] / a, q[:, 2] / b) * (1 + 0.16 * (noise(q * 4.3 + 5.0) - 0.5) + 0.07 * (noise(q * 11.0 + 2.0) - 0.5))

    def height(q):
        r = reach(q)
        heap = top * np.clip(1 - r ** 2.4, 0, 1) ** 0.62                             # a loaf: nearly level on top, steep at the foot
        loads = 0.050 * (noise(q * 9.0 + 7.0) - 0.5) + 0.028 * (noise(q * 21.0 + 1.0) - 0.5)   # the spadefuls, and the clods in them
        return heap + loads * np.clip(heap / top * 3, 0, 1) - 0.5 * np.clip(r - 1, 0, None)

    def f(p):
        q = p * [1, 0, 1]
        e = 0.006
        h = height(q)
        slope = np.hypot(height(q + [e, 0, 0]) - h, height(q + [0, 0, e]) - h) / e
        d = (p[:, 1] - h) / np.sqrt(1 + np.minimum(slope, 4.0) ** 2) - 0.012 * (noise(p * 28.0 + 3.0) - 0.5)
        return np.maximum(d, -0.12 - p[:, 1])
    fig.part(f, EARTH, rough=0.97, mottle=0.30)
    stones = []
    for turn, out, size in ((0.4, 0.80, 0.030), (1.3, 0.93, 0.022), (2.2, 0.72, 0.026), (3.5, 0.88, 0.034), (4.4, 0.80, 0.020), (5.3, 0.95, 0.028), (0.95, 0.52, 0.018)):
        x, z = a * out * math.cos(turn), b * out * math.sin(turn)
        y = float(height(np.array([[x, 0.0, z]]))[0]) - 0.25 * size
        stones.append(rough_up(ell((x, y, z), (size * 1.25, size * 0.8, size), yaw=turn * 1.7), 0.5 * size, 0.9 / size, turn))
    fig.part(blend(stones, 0.0), STONE, rough=0.9, mottle=0.14)
    fig.shape = dict(BARROW)
    return fig


def paint_barrow(m):
    """Damp earth from deep in the ground lies dark between the spadefuls; the crests have dried paler."""
    v, col = m["v"], m["col"]
    earth = np.abs(col - np.asarray(EARTH)).max(1) < np.abs(col - np.asarray(STONE)).max(1)
    q = v * [1, 0, 1]
    lump = noise(q * 9.0 + 7.0) + 0.5 * (noise(q * 21.0 + 1.0) - 0.5)                # the same lumps the heap is shaped with
    k = np.where(earth, 0.84 + 0.34 * np.clip(lump, 0, 1), 1.0)
    col[:] = np.clip(col * k[:, None], 0, 1)
    return m


# ------------------------------------------------------------------ the forge of the Chalybes

def torus(c, big, small):
    """A ring lying flat round c."""
    c = np.asarray(c, float)
    return lambda p: np.hypot(np.hypot(p[:, 0] - c[0], p[:, 2] - c[2]) - big, p[:, 1] - c[1]) - small


step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

FURNACE_OUT = ([-0.05, 0.16, 0.50, 0.84, 1.0], [0.455, 0.46, 0.39, 0.285, 0.245])       # the shaft outside: heights, radii
FURNACE_IN = ([0.10, 0.50, 1.0, 1.3], [0.30, 0.25, 0.165, 0.165])                         # and its bore
FURNACE_MOUTH = ((0.10, 0.075, 0.0), (0.80, 0.075, 0.0), 0.135)


def furnace():
    """A smelting furnace, 1 high: a shaft of clay laid on by hand over a footing of field stones. Its arched mouth
    looks towards +x with the fire in it, its throat stands open at the top over the glowing charge, and on the
    +z side two pot bellows with leather heads blow into its foot through clay pipes."""
    fig = Fig()
    clay, stone = (0.60, 0.46, 0.36), (0.50, 0.47, 0.42)

    def wall(p):
        y, r = p[:, 1], np.hypot(p[:, 0], p[:, 2])
        out = (r - np.interp(y, *FURNACE_OUT)) * 0.95
        out = out - 0.006 * np.sin(y * 52 + 3 * noise(p * 6)) - 0.030 * (noise(p * 7 + 2.0) - 0.5) - 0.012 * (noise(p * 21) - 0.5)   # bands of clay, smoothed with the palm
        bore = np.maximum(r - np.interp(y, *FURNACE_IN), 0.10 - y)
        return np.maximum(np.maximum(out, np.maximum(-0.05 - y, y - 1.0)), -bore)
    body = less(blend([wall, less(torus((0, 0.985, 0), 0.212, 0.05), lambda p: np.hypot(p[:, 0], p[:, 2]) - 0.15)], 0.03), cap(*FURNACE_MOUTH))
    fig.part(body, clay, rough=0.95, mottle=0.10)
    stones = []
    for k in range(11):                                                              # the footing
        a = (k + 0.5) / 11 * 2 * math.pi
        if abs(math.atan2(math.sin(a), math.cos(a))) < 0.55 or abs(a - math.pi / 2) < 0.3:
            continue                                                                # the mouth, and where the pipes come in
        r = 0.50 + 0.03 * math.sin(k * 2.7)
        stones.append(ell((r * math.cos(a), 0.045 + 0.02 * math.sin(k * 1.9), r * math.sin(a)), (0.10, 0.065 + 0.012 * math.sin(k * 3.1), 0.10)))
    for a in np.linspace(-0.2, math.pi + 0.2, 7):                                    # set on edge round the mouth
        y, z = 0.075 + 0.205 * math.sin(a), 0.205 * math.cos(a)
        stones.append(ell((math.sqrt(max(float(np.interp(y, *FURNACE_OUT)) ** 2 - z * z, 0.0)) + 0.012, y, z), (0.055, 0.058, 0.058)))
    fig.part(rough_up(blend(stones, 0.012), 0.022, 26), stone, rough=0.95, mottle=0.12)
    fig.part(rough_up(ell((0.13, 0.05, 0), (0.24, 0.075, 0.125)), 0.035, 30), (1.0, 0.62, 0.22), rough=1.0, glow=1.0, mottle=0.0)        # the fire in the mouth
    fig.part(rough_up(ell((0, 0.42, 0), (0.27, 0.10, 0.27)), 0.04, 18), (0.92, 0.36, 0.12), rough=1.0, glow=0.9, mottle=0.0)            # the charge, seen down the throat
    pots, heads = [], []
    for s in (1, -1):
        x = s * 0.105
        pots += [below(cap((x, 0.0, 0.80), (x, 0.42, 0.80), 0.100, 0.092), 0.445), cap((x, 0.07, 0.72), (x * 0.4, 0.07, 0.40), 0.042, 0.036)]
        heads += [ell((x, 0.447, 0.80), (0.098, 0.058, 0.098)), torus((x, 0.425, 0.80), 0.092, 0.012)]
    fig.part(rough_up(blend(pots, 0.02), 0.014, 24), (0.56, 0.42, 0.33), rough=0.95, mottle=0.08)
    fig.part(blend(heads, 0.006), LEATHER, rough=0.85, mottle=0.08)
    return fig


def paint_furnace(m):
    """Soot where the smoke leaves it, and the light of its own fire on the clay inside."""
    v, col, glow = m["v"], m["col"], m["glow"]
    x, y, z = v.T
    r = np.hypot(x, z)
    plain = (glow < 0.4) & (z < 0.56)
    inside = plain & (r < np.interp(y, *FURNACE_IN) + 0.02) & (y > 0.09)
    a, b, rad = (np.asarray(q, float) for q in FURNACE_MOUTH[:2]), None, FURNACE_MOUTH[2]
    a, b = a
    ab = b - a
    t = np.clip((v - a) @ ab / (ab @ ab), 0, 1)
    tunnel = plain & ~inside & (np.linalg.norm(v - a - t[:, None] * ab, axis=1) < rad + 0.02) & (x < 0.47)
    soot = np.maximum(step(0.66, 1.0, y), step(0.26, 0.0, np.abs(z)) * step(0.62, 0.24, y) * (x > 0.2) * (y > 0.2) * 0.8)
    k = np.where(plain & ~inside & ~tunnel, soot, 0.0)[:, None]
    col[:] = col * (1 - k) + col * np.array([0.42, 0.40, 0.40]) * k
    for sel, hot, far, near in ((inside, np.array([0.86, 0.30, 0.10]), 0.97, 0.50), (tunnel, np.array([0.98, 0.56, 0.22]), 0.48, 0.22)):
        g = step(far, near, y if sel is inside else x)[sel]
        col[sel] = (col[sel] * 0.35) * (1 - g[:, None]) + hot * g[:, None]
        glow[sel] = np.maximum(glow[sel], 0.62 * g)
    return m


def anvil():
    """The smith's stone with the bloom on it: 1 high to the top of the bloom, rooted well below the ground."""
    fig = Fig()
    base = ell((0, 0.30, 0), (0.60, 0.62, 0.50))

    def f(p):
        d = base(p) - 0.14 * (noise(p * 2.6 + 4.0) - 0.5) - 0.05 * (noise(p * 7.0) - 0.5)
        return np.maximum(np.maximum(d, p[:, 1] - 0.86 - 0.015 * (noise(p * 9) - 0.5)), -0.7 - p[:, 1])
    fig.part(f, (0.47, 0.45, 0.41), rough=0.9, mottle=0.14)
    fig.part(rough_up(ell((0.0, 0.915, 0.0), (0.25, 0.085, 0.19)), 0.05, 16), (1.0, 0.62, 0.24), rough=1.0, glow=1.0, mottle=0.0)
    return fig


def paint_anvil(m):
    """The bloom is bright where it is still soft and dark where a crust has formed; the stone under it is scorched."""
    v, col, glow = m["v"], m["col"], m["glow"]
    hot = glow > 0.5
    crust = step(0.50, 0.72, noise(v * 21 + 5.0))[hot]
    col[hot] = np.array([1.0, 0.66, 0.26]) * (1 - crust[:, None]) + np.array([0.40, 0.13, 0.07]) * crust[:, None]
    glow[hot] = 1.0 - 0.6 * crust
    top = ~hot & (v[:, 1] > 0.78)
    col[top] *= 0.72
    return m


# Where things stand in a forge's yard, in furnace heights from the furnace (x east, z south), its mouth to the south.
# The page places them by the same numbers (story/scenes.js).
YARD = dict(radius=1.6, deep=0.72, centre=(0.05, 0.05), charcoal=(0.75, -0.45), ore=(-0.45, 0.62))


def yard():
    """Trodden ground for a forge to stand on: level out to 0.8 of its radius (1 east and west, YARD["deep"] north
    and south), then falling away to well below the level, so it can be let into rough land. A heap of charcoal
    and a heap of ore lie on it. The level is y = 0."""
    fig = Fig()
    R = YARD["radius"]

    def f(p):
        x, y, z = p.T
        q = np.stack([x, np.zeros_like(x), z], 1)
        e = 0.01
        wide = lambda q: np.hypot(q[:, 0], q[:, 2] / YARD["deep"]) * (1 + 0.30 * (noise(q * 2.1 + 9.0) - 0.5) + 0.14 * (noise(q * 5.3 + 4.0) - 0.5))
        height = lambda q: -0.55 * np.clip((wide(q) - 0.80) / 0.30, 0, None) ** 1.6 + 0.018 * (noise(q * 9.0) - 0.5) + 0.008 * (noise(q * 23.0) - 0.5)
        h = height(q)
        slope = np.hypot(height(q + [e, 0, 0]) - h, height(q + [0, 0, e]) - h) / e
        return np.maximum((y - h) / np.sqrt(1 + np.minimum(slope, 4.0) ** 2), -0.46 - y)
    fig.part(f, LAND_NB[0][1], rough=0.95, mottle=0.12)
    at = lambda q: ((q[0] - YARD["centre"][0]) / R, (q[1] - YARD["centre"][1]) / R)
    cx, cz = at(YARD["charcoal"])
    fig.part(rough_up(blend([ell((cx, 0.02, cz), (0.17, 0.105, 0.14)), ell((cx + 0.09, 0.0, cz + 0.07), (0.10, 0.05, 0.09))], 0.03), 0.07, 30), (0.25, 0.235, 0.225), rough=0.95, mottle=0.35)
    ox, oz = at(YARD["ore"])
    fig.part(rough_up(ell((ox, 0.0, oz), (0.12, 0.07, 0.10)), 0.04, 26), (0.46, 0.30, 0.24), rough=0.95, mottle=0.22)
    return fig


def paint_yard(m):
    """The colour of the land round it, darker where feet, ash and charcoal have been."""
    v, col, R = m["v"], m["col"], YARD["radius"]
    ground = (v[:, 1] < 0.02) & (np.abs(col - np.asarray(LAND_NB[0][1])).max(1) < 0.2)
    fx, fz = -YARD["centre"][0] / R, -YARD["centre"][1] / R                         # the furnace
    worn = step(0.62, 0.10, np.hypot(v[:, 0] - fx, (v[:, 2] - fz) / 0.8)) * (0.55 + 0.45 * noise(v * 7.0 + 2.0))
    k = np.where(ground, 0.42 * worn, 0.0)[:, None]
    col[:] = np.clip(col * (1 - k) + col * np.array([0.60, 0.57, 0.55]) * k, 0, 1)
    return m


# Prometheus's crag: its sheer face looks this way (x, z), stands this far out from its middle, and leans back so
# far; the page sets him against it with the same numbers (story/scenes.js).
CRAG_WALL = (-0.34, 0.94, 0.07, 0.24)


# ------------------------------------------------------------------ the cast

def cast():
    hero = dict(tint=True, robe=WHITE, helmet=True, crest=RED, spear=True, shield=BRONZE, cuirass=True)
    jason = dict(robe=WHITE, cloak=RED, helmet=True, crest=WHITE, belt=LEATHER, cuirass=True)
    heracles = dict(lion=True, club=True, beard=True, robe=WOOL, bare=True, skin=(0.66, 0.54, 0.44))
    people = {
        "hero": hero, "jason": dict(jason, spear=True), "jason_plain": jason, "jason_sword": dict(jason, sword=True),
        "heracles": heracles,
        "woman": dict(woman=True, long=True, tint=True, robe=WHITE, hair=(0.30, 0.23, 0.17)),
        "dancer": dict(tint=True, robe=WHITE),
        "pelias": dict(long=True, robe=PURPLE, crown=True, beard=True, hair=GREY, right="fwd", cloak=WHITE),
        "orpheus": dict(long=True, robe=LINEN, lyre=True, hair=(0.46, 0.36, 0.25)),
        "hypsipyle": dict(woman=True, long=True, robe=WHITE, crown=True, cloak=PURPLE, right="high", left="high", hair=(0.27, 0.21, 0.16)),
        "dolion": dict(tint=True, robe=WHITE, sword=True, shield=RED, beard=True),
        "argonaut_sword": dict(hero, spear=False, sword=True),
        "cyzicus": dict(robe=BLUE, crown=True, cloak=RED, sword=True, beard=True),
        "hylas": dict(robe=LINEN, jar=True, hair=(0.50, 0.40, 0.27), right="hold"),
        "nymph": dict(woman=True, long=True, robe=(0.60, 0.68, 0.64), skin=(0.76, 0.78, 0.72), hair=(0.34, 0.42, 0.37)),
        "idmon": dict(long=True, robe=WHITE, staff=True, beard=True, hair=GREY),
        "tiphys": dict(long=True, robe=LINEN, hair=(0.38, 0.30, 0.22), beard=True),
        "smith": dict(robe=LEATHER, bare=True, hammer=True, beard=True, skin=(0.64, 0.52, 0.42)),
        "castaway": dict(tint=True, robe=LINEN, beard=True),
        "prometheus": dict(robe=WOOL, bare=True, beard=True, right="bound", left="bound", skin=(0.70, 0.58, 0.47)),
        "aeetes": dict(long=True, robe=OCHRE, crown=True, beard=True, staff=True, cloak=PURPLE),
        "medea": dict(woman=True, long=True, robe=(0.85, 0.80, 0.69), cloak=RED, belt=GOLD, crown=True, hair=(0.22, 0.17, 0.14)),
        "earthborn": dict(robe=(0.50, 0.44, 0.35), skin=(0.58, 0.50, 0.40), helmet=True, crest=DARK, spear=True, shield=(0.56, 0.47, 0.33), cuirass=True),
        "washer": dict(robe=LINEN, right="fwd", left="fwd", beard=True),
        "stoker": dict(robe=LEATHER, bare=True, right="fwd", left="fwd", skin=(0.66, 0.54, 0.44), hair=(0.20, 0.17, 0.15)),
        "bearer": dict(tint=True, robe=WHITE, right="carry", left="carry"),         # one of the crew with his hands free for a load
        "digger": dict(tint=True, robe=WHITE, right="dig_low", left="dig_high"),    # and one with both hands on a spade
    }
    out = {k: (person(**o), dict(h=0.019)) for k, o in people.items()}
    amazon = person(robe=RED, woman=True, bow=True, helmet=True, crest=WHITE, right="up", ride=True, belt=LEATHER)
    out["amazon"] = (horse().join(amazon.placed((-0.05, 0.415, 0), 0.92)), dict(h=0.022))
    out["bull"] = (bull(), dict(h=0.025))
    out["boar"] = (boar(), dict(h=0.02))
    out["dragon_head"] = (dragon_head(), dict(h=0.027, ground=False))
    out["dragon_coil"] = (dragon_coil(), dict(h=0.085, ground=False))
    out["oak"] = (oak(), dict(h=0.038))
    for name, a in (("rock_a", dict(seed=3, wide=0.62, crag=0.9, steep=0.45)), ("rock_b", dict(seed=8, wide=0.66, crag=0.8, steep=0.45)),
                    ("islet", dict(seed=5, wide=1.7, crag=0.55, steep=0.36)),
                    ("crag", dict(seed=11, wide=0.75, crag=0.8, steep=0.38, ramp=LAND_GEO, wall=CRAG_WALL))):
        fig, ramp = massif(**a)
        out[name] = (fig, dict(h=0.05 if name == "islet" else 0.026, ramp=ramp))
    out["stone"] = (boulder(2), dict(h=0.075))
    out["furnace"] = (furnace(), dict(h=0.023, paint=paint_furnace))
    out["anvil"] = (anvil(), dict(h=0.04, paint=paint_anvil))
    out["yard"] = (yard(), dict(h=0.03, ground=False, paint=paint_yard))
    out["barrow"] = (barrow(), dict(h=0.0125, paint=paint_barrow))
    return out


def main():
    only = [a for a in sys.argv[1:] if not a.startswith("-")]
    blob, info = bytearray(), {}
    for name, (fig, o) in cast().items():
        if only and name not in only:
            continue
        m = sculpt(fig, o.get("h", 0.016), o.get("ground", True))
        if "ramp" in o:
            ink_rock(m, *o["ramp"])
        if "paint" in o:
            o["paint"](m)
        v, n = m["v"], m["n"]
        lo, hi = v.min(0), v.max(0)
        assert len(v) < 65536, name
        rec = np.zeros(len(v), dtype=[("p", "<u2", 4), ("n", "i1", 3), ("lw", "i1"), ("c", "u1", 3), ("rough", "u1"), ("seen", "u1"), ("glow", "u1"), ("tint", "u1"), ("limb", "u1")])
        rec["p"][:, :3] = np.round((v - lo) / (hi - lo) * 65535)
        rec["n"] = np.round(n * 127)
        rec["lw"] = np.round(np.clip(m["lw"], 0, 1) * 127)
        rec["c"] = np.round(m["col"] * 255)
        for k in ("rough", "seen", "glow", "tint"):
            rec[k] = np.round(np.clip(m[k], 0, 1) * 255)
        rec["limb"] = m["limb"]
        tri = m["t"].astype("<u2").ravel()
        info[name] = dict(v=[len(blob), len(v)], lo=[round(float(x), 5) for x in lo], hi=[round(float(x), 5) for x in hi], limbs=[[round(float(a), 4), round(float(b), 4), int(k), round(float(g), 3)] for a, b, k, g in m["limbs"]])
        if fig.hands:
            info[name]["hands"] = {side: [round(float(x), 4) for x in at] for side, at in fig.hands.items()}
        if fig.shape:
            info[name]["shape"] = fig.shape
        blob += rec.tobytes()
        info[name]["i"] = [len(blob), len(tri)]
        blob += tri.tobytes() + b"\0" * (-len(tri) * 2 % 4)
        print(f"{name:15s} {len(v):6d} vertices {len(tri) // 3:6d} triangles   sky seen {m['seen'].min():.2f}..{m['seen'].mean():.2f}", flush=True)
    if only:
        return
    with open(os.path.join(WEB, "figures.bin"), "wb") as f:
        f.write(blob)
    with open(os.path.join(WEB, "figures.json"), "w") as f:
        json.dump(dict(stride=20, figures=info), f, separators=(",", ":"))
    print(f"web/figures.bin {len(blob) / 1e6:.2f} MB, {len(info)} figures")


if __name__ == "__main__":
    main()
