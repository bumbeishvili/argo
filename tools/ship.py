"""The Argo, as a small wooden model that stands on the map: a fifty-oared galley (a penteconter).

A waterline model, the way a ship would be cut to sit on a tabletop map: flat on the sheet, black
pitched hull with a red wale and a painted eye at the bow, the sternpost curling forward, one mast
with a square linen sail, twenty-five oars a side and a rower at each.

Pure numpy, no Blender needed. build() returns plain arrays; build_ship.py turns them into the file
the page reads, build_scene.py into a Blender mesh.

  axes     x forward (bow +), y to port, z up; the ship is 1 unit long and stands on z = 0
  colour   sRGB 0..1 per vertex
  oar      (pivot x, y, z, side) per vertex: side +1 / -1 for the port / starboard oars, 0 for
           everything that does not row. pose() swings the oars for a moment of the stroke.
"""
import math

import numpy as np

OARS = 25  # a side
X0, X1 = -0.44, 0.40  # the hull proper, stern to bow (posts and ram reach beyond)
BEAM = 0.074  # half the greatest breadth
SKIN = 0.007  # thickness of the hull's side
FLOOR = 0.020  # height of the boards the crew sit over

PITCH = (0.150, 0.108, 0.082)
WALE = (0.50, 0.150, 0.095)
RAIL = (0.60, 0.44, 0.27)
PLANK = (0.50, 0.36, 0.22)
BOARD = (0.40, 0.29, 0.185)
SPAR = (0.47, 0.33, 0.20)
OAR = (0.66, 0.52, 0.33)
BRONZE = (0.52, 0.40, 0.19)
LINEN = (0.87, 0.82, 0.70)
ROPE = (0.42, 0.36, 0.27)
SKIN_TONE = (0.72, 0.50, 0.37)
TUNICS = [(0.80, 0.76, 0.66), (0.62, 0.30, 0.20), (0.36, 0.42, 0.50), (0.70, 0.58, 0.32), (0.52, 0.50, 0.44)]


def half_beam(x):
    u = np.clip((np.asarray(x, float) - X0) / (X1 - X0), 0.0, 1.0)
    return BEAM * np.sin(np.pi * u) ** 0.55


def sheer(x):
    """Height of the rail above the sheet: low amidships, rising to both ends, most at the stern."""
    xi = 2.0 * np.clip((np.asarray(x, float) - X0) / (X1 - X0), 0.0, 1.0) - 1.0
    return 0.047 + 0.026 * np.abs(xi) ** 2.2 + 0.022 * np.clip(-xi, 0.0, 1.0) ** 3


class Parts:
    def __init__(self):
        self.v, self.f, self.c, self.r, self.o = [], [], [], [], []
        self.n = 0

    def add(self, verts, tris, colour, rough=0.75, oar=None):
        verts = np.asarray(verts, np.float64).reshape(-1, 3)
        k = len(verts)
        colour = np.asarray(colour, np.float64).reshape(-1, 3)
        self.v.append(verts)
        self.f.append(np.asarray(tris, np.int64).reshape(-1, 3) + self.n)
        self.c.append(np.broadcast_to(colour, (k, 3)) if len(colour) == 1 else colour)
        self.r.append(np.full(k, rough))
        self.o.append(np.zeros((k, 4)) if oar is None else np.broadcast_to(np.asarray(oar, np.float64), (k, 4)))
        self.n += k

    def grid(self, P, colour, flip=False, **kw):
        """A sheet of quads over points P[i, j]; its front faces dP/di x dP/dj (the other way if flip)."""
        P = np.asarray(P, np.float64)
        ni, nj = P.shape[:2]
        i, j = np.meshgrid(np.arange(ni - 1), np.arange(nj - 1), indexing="ij")
        a = (i * nj + j).ravel()
        b, c, d = a + nj, a + 1, a + nj + 1
        tris = np.concatenate([np.stack([a, c, b], 1), np.stack([b, c, d], 1)]) if flip else np.concatenate([np.stack([a, b, c], 1), np.stack([b, d, c], 1)])
        self.add(P.reshape(-1, 3), tris, colour, **kw)

    def tube(self, path, ra, rb, colour, sides=8, up=(0.0, 0.0, 1.0), caps=True, **kw):
        """Sweep an ellipse along a path. ra is its half-width across `up`, rb along it; each a number or one per point."""
        path = np.asarray(path, np.float64)
        n = len(path)
        ra = np.broadcast_to(np.asarray(ra, np.float64), (n,))
        rb = np.broadcast_to(np.asarray(rb, np.float64), (n,))
        t = np.gradient(path, axis=0)
        t /= np.linalg.norm(t, axis=1, keepdims=True)
        ref = np.asarray(up, np.float64)
        n1 = np.cross(t, ref)
        bad = np.linalg.norm(n1, axis=1) < 1e-6
        n1[bad] = np.cross(t[bad], (1.0, 0.0, 0.0))
        n1 /= np.linalg.norm(n1, axis=1, keepdims=True)
        n2 = np.cross(t, n1)
        th = np.linspace(0.0, 2.0 * np.pi, sides + 1)
        P = path[:, None, :] + ra[:, None, None] * np.cos(th)[None, :, None] * n1[:, None, :] + rb[:, None, None] * np.sin(th)[None, :, None] * n2[:, None, :]
        self.grid(P, colour, flip=True, **kw)
        if caps:
            for end, s in ((0, 1), (n - 1, -1)):
                ring = P[end, :-1]
                verts = np.concatenate([path[end][None], ring])
                k = np.arange(sides)
                tris = np.stack([np.zeros(sides, int), 1 + k, 1 + (k + 1) % sides], 1)
                self.add(verts, tris if s > 0 else tris[:, ::-1], colour, **kw)

    def box(self, lo, hi, colour, **kw):
        (x0, y0, z0), (x1, y1, z1) = lo, hi
        c = np.array([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]])
        for q in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (1, 2, 6, 5), (3, 0, 4, 7)):
            self.add(c[list(q)], [(0, 1, 2), (0, 2, 3)], colour, **kw)

    def ball(self, centre, radius, colour, **kw):
        lat = np.linspace(-np.pi / 2, np.pi / 2, 6)
        lon = np.linspace(0.0, 2.0 * np.pi, 9)
        P = np.stack([np.cos(lat)[:, None] * np.cos(lon)[None, :], np.cos(lat)[:, None] * np.sin(lon)[None, :], np.sin(lat)[:, None] * np.ones_like(lon)[None, :]], -1)
        self.grid(np.asarray(centre) + radius * P, colour, flip=True, **kw)


def build():
    p = Parts()

    # ---- hull: outer skin (pitch below, a red wale above), rail, inner skin, floor boards
    xs = X0 + (X1 - X0) * (0.5 - 0.5 * np.cos(np.linspace(0.0, np.pi, 46)))  # closer together towards the ends
    b, g = half_beam(xs), sheer(xs)
    ts = np.linspace(0.0, 1.0, 8)
    y_out = b[:, None] * (0.80 + 0.20 * ts[None, :] ** 0.6)
    z_out = g[:, None] * ts[None, :]
    shade = np.where(ts > 0.70, 1.0, 0.0)[None, :, None]
    plank = (1.0 + 0.05 * np.cos(np.arange(8) * np.pi))[None, :, None]  # strakes, faintly
    cheek = np.clip((xs - 0.25) / 0.05, 0.0, 1.0)[:, None, None]  # the bow is painted red all the way down
    col = (np.asarray(PITCH) * (1 - shade) + np.asarray(WALE) * shade) * plank
    col = col * (1 - cheek) + np.asarray(WALE) * plank * cheek
    bi = np.maximum(b - SKIN, 0.0)
    for side in (1.0, -1.0):
        outer = np.stack([np.broadcast_to(xs[:, None], y_out.shape), side * y_out, z_out], -1)
        p.grid(outer, col, flip=side > 0, rough=0.55)
        cap = np.stack([np.stack([xs, side * b, g], -1), np.stack([xs, side * bi, g], -1)], 1)
        p.grid(cap, RAIL, flip=side > 0, rough=0.6)
        ti = np.linspace(1.0, 0.0, 5)
        zi = FLOOR + (g[:, None] - FLOOR) * ti[None, :]
        yi = bi[:, None] * (0.86 + 0.14 * ti[None, :] ** 0.6)
        inner = np.stack([np.broadcast_to(xs[:, None], yi.shape), side * yi, zi], -1)
        p.grid(inner, PLANK, flip=side > 0, rough=0.7)
    across = np.linspace(-1.0, 1.0, 5)
    floor = np.stack([np.broadcast_to(xs[:, None], (len(xs), 5)), (bi * 0.86)[:, None] * across[None, :], np.full((len(xs), 5), FLOOR)], -1)
    p.grid(floor, BOARD, rough=0.8)

    # ---- sternpost: up, back, and curling forward over the helmsman; stempost with its horn; the ram
    s = np.linspace(0.0, 1.0, 26)
    ang = np.radians(15.0 + 235.0 * s)  # the direction the post is heading, measured from "aft" towards "up" and on round
    step = 0.0145 * (1.0 - 0.45 * s)
    pts = [np.array([X0 + 0.035, 0.0, 0.030])]
    for a, d in zip(ang, step):
        pts.append(pts[-1] + d * np.array([-math.cos(a), 0.0, math.sin(a)]))
    stern = np.array(pts)
    w = np.linspace(0.0135, 0.0040, len(stern))
    p.tube(stern, w, w * 0.62, np.asarray(PITCH) * 1.5, sides=8, up=(0, 1, 0), rough=0.55)
    p.ball(stern[-1], 0.0075, WALE, rough=0.5)

    stem = np.array([[X1 - 0.035, 0, 0.020], [X1 - 0.008, 0, 0.060], [X1 + 0.006, 0, 0.100], [X1 + 0.004, 0, 0.135], [X1 + 0.016, 0, 0.158], [X1 + 0.034, 0, 0.166]])
    dense = np.stack([np.interp(np.linspace(0, 1, 16), np.linspace(0, 1, len(stem)), stem[:, k]) for k in range(3)], 1)
    w = np.linspace(0.015, 0.005, len(dense))
    p.tube(dense, w, w * 0.6, WALE, sides=8, up=(0, 1, 0), rough=0.55)
    ram = np.array([[X1 - 0.06, 0, 0.013], [X1 + 0.02, 0, 0.013], [X1 + 0.07, 0, 0.011], [X1 + 0.098, 0, 0.009]])
    p.tube(ram, [0.022, 0.018, 0.010, 0.002], [0.013, 0.012, 0.008, 0.002], BRONZE, sides=8, up=(0, 0, 1), rough=0.35)

    # ---- the eye on each bow
    ex = 0.335
    ey, ez = float(half_beam(ex)) * 0.985 + 0.0025, float(sheer(ex)) * 0.60
    th = np.linspace(0.0, 2.0 * np.pi, 13)
    for side in (1.0, -1.0):
        for rad, colr, lift in ((0.0125, (0.90, 0.86, 0.76), 0.0), (0.0058, (0.07, 0.06, 0.06), 0.0008)):
            ring = np.stack([ex + rad * 1.25 * np.cos(th), np.full_like(th, side * (ey + lift)), ez + rad * np.sin(th)], 1)
            verts = np.concatenate([[[ex, side * (ey + lift), ez]], ring])
            k = np.arange(12)
            tris = np.stack([np.zeros(12, int), 1 + k, 2 + k], 1)
            p.add(verts, tris[:, ::-1] if side > 0 else tris, colr, rough=0.6)

    # ---- thwarts, rowers, oars
    ox = np.linspace(-0.300, 0.262, OARS)
    rng = np.random.default_rng(7)
    for k, x in enumerate(ox):
        hb = float(half_beam(x)) - SKIN
        gz = float(sheer(x))
        p.box((x - 0.022, -hb * 0.97, 0.030), (x - 0.012, hb * 0.97, 0.034), PLANK, rough=0.7)
        for side in (1.0, -1.0):
            y = side * (hb - 0.017)
            lean = 0.004 * math.sin(k * 1.7 + side)
            tunic = TUNICS[int(rng.integers(len(TUNICS)))]
            body = np.array([[x - 0.017, y, 0.034], [x - 0.015 + lean, y, 0.052], [x - 0.013 + lean, y, 0.066]])
            p.tube(body, [0.0085, 0.0095, 0.0070], [0.0065, 0.0075, 0.0055], tunic, sides=6, up=(0, 1, 0), rough=0.9)
            p.ball((x - 0.012 + lean, y, 0.0745), 0.0058, SKIN_TONE, rough=0.7)
            # the oar: from the rower's hands over the rail and down to the sheet
            pivot = np.array([x, side * (hb + SKIN * 0.6), gz + 0.002])
            hand = pivot + np.array([-0.004, -side * 0.020, 0.008])
            tip = pivot + np.array([0.0, side * 0.118, -(gz + 0.002) + 0.0035])
            along = np.linspace(0.0, 1.0, 5)[:, None]
            shaft = hand + (tip - hand) * along * 0.80
            oar = (*pivot, side)
            p.tube(shaft, 0.0021, 0.0021, OAR, sides=5, up=(1, 0, 0), rough=0.6, oar=oar)
            blade = hand + (tip - hand) * np.array([[0.78], [0.86], [1.0]])
            p.tube(blade, [0.0030, 0.0062, 0.0056], [0.0016, 0.0013, 0.0011], OAR, sides=6, up=(0, 0, 1), rough=0.6, oar=oar)

    # ---- two steering oars on the quarters
    for side in (1.0, -1.0):
        top = np.array([-0.345, side * 0.050, 0.092])
        foot = np.array([-0.452, side * 0.074, 0.004])
        along = np.linspace(0.0, 1.0, 4)[:, None]
        p.tube(top + (foot - top) * along * 0.72, 0.0030, 0.0030, SPAR, sides=6, up=(1, 0, 0), rough=0.6)
        p.tube(top + (foot - top) * np.array([[0.68], [0.80], [1.0]]), [0.0040, 0.0100, 0.0085], [0.0020, 0.0016, 0.0014], SPAR, sides=6, up=(0, 1, 0), rough=0.6)

    # ---- mast, yard, sail, and the few ropes that read at this size
    mx = 0.035
    p.tube(np.array([[mx, 0, FLOOR], [mx, 0, 0.22], [mx, 0, 0.415]]), [0.0070, 0.0060, 0.0042], [0.0070, 0.0060, 0.0042], SPAR, sides=10, up=(1, 0, 0), rough=0.6)
    yz, half = 0.372, 0.172
    ys = np.linspace(-half, half, 9)
    yard = np.stack([np.full_like(ys, mx + 0.008), ys, yz + 0.010 * (1 - (ys / half) ** 2)], 1)
    p.tube(yard, 0.0044 - 0.0018 * np.abs(ys / half), 0.0044 - 0.0018 * np.abs(ys / half), SPAR, sides=8, up=(1, 0, 0), rough=0.6)
    u = np.linspace(-1.0, 1.0, 21)
    v = np.linspace(0.0, 1.0, 13)
    U, V = np.meshgrid(u, v, indexing="ij")
    belly = 0.066 * (1.0 - U ** 2) ** 0.75 * np.sin(np.pi * np.clip(V, 0, 1) ** 0.8 * 0.92 + 0.06)
    drop = 0.238 - 0.016 * (1.0 - U ** 2)  # the foot is cut in a shallow arch
    sx = mx + 0.013 + belly + 0.010 * V * np.abs(U) ** 3
    sz = yz + 0.010 * (1 - U ** 2) - 0.004 - drop * V
    sy = U * half * (0.985 - 0.05 * V)
    seam = np.where(np.isin(np.arange(len(u)), (4, 8, 12, 16)), 0.93, 1.0)[:, None, None]
    cloth = np.asarray(LINEN)[None, None, :] * seam * (1.0 - 0.07 * V[..., None])
    p.grid(np.stack([sx, sy, sz], -1), cloth, rough=0.95)
    top = np.array([mx, 0.0, 0.408])
    for a, bpt in ((top, dense[-3]), (top, stern[12]), (yard[0], np.array([-0.28, -0.060, 0.058])), (yard[-1], np.array([-0.28, 0.060, 0.058])),
                   (np.array([sx[0, -1], sy[0, -1], sz[0, -1]]), np.array([-0.10, -0.068, 0.052])), (np.array([sx[-1, -1], sy[-1, -1], sz[-1, -1]]), np.array([-0.10, 0.068, 0.052]))):
        p.tube(np.array([a, (a + bpt) / 2 - (0, 0, 0.004), bpt]), 0.0016, 0.0016, ROPE, sides=4, up=(0.3, 1, 0.2), caps=False, rough=0.9)

    v_all = np.concatenate(p.v)
    f_all = np.concatenate(p.f)
    return dict(v=v_all.astype(np.float32), f=f_all.astype(np.uint32), c=np.concatenate(p.c).astype(np.float32),
                rough=np.concatenate(p.r).astype(np.float32), oar=np.concatenate(p.o).astype(np.float32), n=normals(v_all, f_all).astype(np.float32))


def normals(v, f):
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    n = np.zeros_like(v, dtype=np.float64)
    for k in range(3):
        np.add.at(n, f[:, k], fn)
    ln = np.linalg.norm(n, axis=1, keepdims=True)
    n = n / np.where(ln > 0, ln, 1.0)
    n[ln[:, 0] <= 0] = (0.0, 0.0, 1.0)  # a point no real face owns: any direction will do, but not none
    return n


SWEEP, LIFT = 0.40, 0.16  # radians: how far the blades swing fore and aft, and how high they clear on the way back


def pose(v, n, oar, phase):
    """Swing the oars to one moment of the stroke. phase 0 = blades forward at the catch, pi = the finish.
    This is the same motion the page's vertex shader does; keep the two in step."""
    side = oar[:, 3]
    yaw = -side * SWEEP * math.cos(phase)
    roll = side * LIFT * max(0.0, -math.sin(phase))
    cy, sy, cr, sr = np.cos(yaw), np.sin(yaw), np.cos(roll), np.sin(roll)

    def turn(q):
        x, y, z = q[:, 0], q[:, 1], q[:, 2]
        y, z = y * cr - z * sr, y * sr + z * cr  # about the ship's long axis: lifts the blade
        x, y = x * cy - y * sy, x * sy + y * cy  # about the upright: swings it fore and aft
        return np.stack([x, y, z], 1)

    return (oar[:, :3] + turn(v - oar[:, :3])).astype(np.float32), turn(n).astype(np.float32)
