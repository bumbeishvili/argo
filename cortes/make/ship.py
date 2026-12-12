"""Cortés's flagship, as a small wooden model that stands on the map: a nao, the three-masted merchant ship that
carried the Spaniards to the Indies.

A waterline model, as the Argo is: flat on the sheet, a tarred bottom, oak sides with dark wales, a high castle aft
and a lower one forward, their rails picked out in madder. Square sails on the fore and main masts, a topsail over the
main course, a lateen on the mizzen, a red cross on the main course; a few of the crew on deck and a lookout in the
main top.

Pure numpy, no Blender needed: build() returns plain arrays; tools/build_ship.py turns them into the file the page
reads. Axes, colours and the parts kit are tools/shipwright.py's.
"""
import math

import numpy as np
from shipwright import Parts, normals

X0, X1 = -0.40, 0.34  # the hull proper, stern to bow (the bowsprit reaches beyond)
BEAM = 0.118  # half the greatest breadth: a nao is broad, about a third as wide as she is long
POWER = 0.40  # how full her lines are (the page draws the water round her with the same curve)
SKIN = 0.008  # thickness of the hull's side
WAIST = 0.050  # height of the deck amidships

PITCH = (0.150, 0.115, 0.090)
OAK = (0.40, 0.29, 0.19)
WALE = (0.21, 0.15, 0.10)
MADDER = (0.60, 0.22, 0.15)
OCHRE = (0.74, 0.60, 0.36)
PLANK = (0.50, 0.37, 0.23)
BOARD = (0.44, 0.33, 0.21)
SPAR = (0.45, 0.32, 0.20)
LINEN = (0.87, 0.82, 0.70)
CROSS = (0.64, 0.25, 0.18)
ROPE = (0.40, 0.34, 0.26)
SKIN_TONE = (0.74, 0.55, 0.42)
COATS = [(0.36, 0.33, 0.30), (0.62, 0.30, 0.20), (0.40, 0.44, 0.50), (0.70, 0.58, 0.32), (0.80, 0.76, 0.66)]
STEEL = (0.58, 0.58, 0.56)


def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def half_beam(x):
    u = np.clip((np.asarray(x, float) - X0) / (X1 - X0), 0.0, 1.0)
    return BEAM * np.sin(np.pi * u) ** POWER


def sheer(x):
    """Height of the rail above the sheet: low in the waist, the castle aft standing highest, the forecastle lower."""
    return 0.075 + 0.090 * smooth(-0.17, -0.25, x) + 0.062 * smooth(0.17, 0.24, x)


def deck(x):
    """Height of the deck under the rail: the castles have their own, a man's height below their rails."""
    return np.maximum(WAIST, sheer(x) - 0.030)


def sail(p, mast, top, drop, half, belly, number, cross=False, narrow=0.0):
    """A square sail hanging from its yard on the fore side of its mast, filled out by `belly`. Its vertices carry
    its number for the page, which fills, slackens and furls it. `narrow`: how much narrower its head is than its foot."""
    u = np.linspace(-1.0, 1.0, 25)
    v = np.linspace(0.0, 1.0, 15)
    U, V = np.meshgrid(u, v, indexing="ij")
    fill = belly * (1.0 - U ** 2) ** 0.75 * np.sin(np.pi * np.clip(V, 0, 1) ** 0.8 * 0.92 + 0.06)
    sx = mast + 0.012 + fill
    sz = top - 0.004 - (drop - 0.012 * (1.0 - U ** 2)) * V
    sy = U * half * (1.0 - narrow * (1.0 - V))
    colour = np.asarray(LINEN)[None, None, :] * np.where(np.isin(np.arange(len(u)), (6, 12, 18)), 0.93, 1.0)[:, None, None] * (1.0 - 0.06 * V[..., None])
    if cross:  # a red cross, as Spanish ships carried on their main course
        arm = (np.abs(U) < 0.11) & (V > 0.12) & (V < 0.88) | (np.abs(V - 0.42) < 0.075) & (np.abs(U) < 0.55)
        colour = np.where(arm[..., None], np.asarray(CROSS), colour)
    p.grid(np.stack([sx, sy, sz], -1), colour, rough=0.95, oar=(number, 0, 0, 2))
    ys = np.linspace(-half, half, 9) * (1.0 - narrow)
    yard = np.stack([np.full_like(ys, mast + 0.008), ys, top + 0.006 * (1 - (ys / half) ** 2)], 1)
    p.tube(yard, 0.0040 - 0.0016 * np.abs(ys / half), 0.0040 - 0.0016 * np.abs(ys / half), SPAR, sides=8, up=(1, 0, 0), rough=0.6)
    return yard


def sailor(p, x, y, z, coat, tall=1.0, helmet=False):
    """One of the crew: a body, a head, and for a soldier a steel morion."""
    body = np.array([[x, y, z], [x + 0.002, y, z + 0.020 * tall], [x + 0.003, y, z + 0.036 * tall]])
    p.tube(body, [0.0080, 0.0090, 0.0066], [0.0062, 0.0072, 0.0052], coat, sides=6, up=(0, 1, 0), rough=0.9)
    head = (x + 0.004, y, z + 0.0445 * tall)
    p.ball(head, 0.0058, SKIN_TONE, rough=0.7)
    if helmet:
        p.ball((head[0], head[1], head[2] + 0.0035), 0.0064, STEEL, rough=0.35)


def build():
    p = Parts()

    # ---- hull: a tarred bottom, oak sides with two dark wales and a madder band along the castles' rails
    xs = X0 + (X1 - X0) * (0.5 - 0.5 * np.cos(np.linspace(0.0, np.pi, 52)))
    b, g = half_beam(xs), sheer(xs)
    # the side is laid in rows at fixed heights, so that each band of paint runs straight along her; a row above
    # the rail lies on the rail
    rows = np.array([0.0, 0.010, 0.0195, 0.0215, 0.031, 0.033, 0.039, 0.041, 0.050, 0.057, 0.059, 0.065, 0.067, 0.075,
                     0.090, 0.110, 0.130, 0.140, 0.150, 0.158, 0.165])
    z_out = np.minimum(rows[None, :], g[:, None])
    ts = z_out / g[:, None]
    y_out = b[:, None] * (0.80 + 0.20 * np.sin(np.pi * ts * 0.78))     # the sides come in again towards the rail
    tar = (z_out < 0.020)[..., None]
    wale = (((z_out > 0.032) & (z_out < 0.040)) | ((z_out > 0.058) & (z_out < 0.066)))[..., None]
    band = ((g[:, None] > 0.10) & (g[:, None] - z_out < 0.011))[..., None]
    col = np.where(tar, np.asarray(PITCH), np.where(wale, np.asarray(WALE), np.where(band, np.asarray(MADDER), np.asarray(OAK))))
    bi = np.maximum(b - SKIN, 0.0)
    dk = deck(xs)
    for side in (1.0, -1.0):
        outer = np.stack([np.broadcast_to(xs[:, None], y_out.shape), side * y_out, z_out], -1)
        p.grid(outer, col, flip=side > 0, rough=0.55)
        rim = b * (0.80 + 0.20 * math.sin(np.pi * 0.78))
        cap = np.stack([np.stack([xs, side * rim, g], -1), np.stack([xs, side * (rim - SKIN), g], -1)], 1)
        p.grid(cap, OCHRE, flip=side > 0, rough=0.6)
        ti = np.linspace(1.0, 0.0, 5)
        zi = dk[:, None] + (g[:, None] - dk[:, None]) * ti[None, :]
        inner = np.stack([np.broadcast_to(xs[:, None], zi.shape), side * (rim - SKIN)[:, None] * np.ones_like(ti)[None, :], zi], -1)
        p.grid(inner, PLANK, flip=side < 0, rough=0.7)
    across = np.linspace(-1.0, 1.0, 5)
    floor = np.stack([np.broadcast_to(xs[:, None], (len(xs), 5)), ((b * 0.80 + b * 0.2 * math.sin(np.pi * 0.78)) - SKIN)[:, None] * across[None, :], np.broadcast_to(dk[:, None], (len(xs), 5))], -1)
    p.grid(floor, BOARD, rough=0.8)

    # ---- the castles' fronts: a bulkhead where each deck steps up, with a door
    for x0, x1 in ((-0.205, -0.17), (0.20, 0.17)):
        x = (x0 + x1) / 2
        hb = float(half_beam(x)) * 0.93
        p.box((x - 0.003, -hb, WAIST), (x + 0.003, hb, float(deck(x0)) + 0.002), OAK, rough=0.6)
        p.box((x - 0.004 if x0 < 0 else x + 0.002, -0.010, WAIST), (x - 0.002 if x0 < 0 else x + 0.004, 0.010, WAIST + 0.022), WALE, rough=0.6)

    # ---- stem, sternpost and rudder, bowsprit
    stem = np.array([[X1 - 0.03, 0, 0.0], [X1 + 0.005, 0, 0.040], [X1 + 0.020, 0, 0.090], [X1 + 0.024, 0, 0.140]])
    p.tube(stem, [0.012, 0.010, 0.008, 0.007], [0.008, 0.007, 0.006, 0.005], WALE, sides=8, up=(0, 1, 0), rough=0.55)
    p.tube(np.array([[X0 + 0.02, 0, 0.0], [X0 - 0.004, 0, 0.090], [X0 - 0.010, 0, 0.170]]), 0.008, 0.006, WALE, sides=8, up=(0, 1, 0), rough=0.55)
    p.box((X0 - 0.030, -0.003, 0.0), (X0 - 0.004, 0.003, 0.105), WALE, rough=0.6)
    bow = np.array([[X1 - 0.02, 0, 0.135], [X1 + 0.08, 0, 0.165], [X1 + 0.16, 0, 0.195]])
    p.tube(bow, [0.0060, 0.0050, 0.0030], [0.0060, 0.0050, 0.0030], SPAR, sides=8, up=(0, 0, 1), rough=0.6)

    # ---- masts, tops, sails and the ropes that read at this size
    masts = dict(fore=(0.21, 0.470), main=(0.0, 0.640), mizzen=(-0.25, 0.420))
    for name, (mx, h) in masts.items():
        foot = float(deck(mx))
        p.tube(np.array([[mx, 0, foot], [mx, 0, (foot + h) / 2], [mx, 0, h]]), [0.0085, 0.0070, 0.0042], [0.0085, 0.0070, 0.0042], SPAR, sides=10, up=(1, 0, 0), rough=0.6)
    for mx, z, r in ((0.0, 0.468, 0.024), (0.21, 0.378, 0.018)):      # the tops: round platforms where a lookout stands
        ring = np.array([[mx, 0, z - 0.006], [mx, 0, z + 0.010]])
        p.tube(ring, r, r, PLANK, sides=12, up=(1, 0, 0), rough=0.7)
    main = sail(p, 0.0, 0.430, 0.250, 0.152, 0.046, 0, cross=True)
    fore = sail(p, 0.21, 0.355, 0.200, 0.116, 0.038, 1)
    sail(p, 0.0, 0.600, 0.118, 0.086, 0.020, 2, narrow=0.30)
    # the lateen on the mizzen: a long slanting yard and a three-cornered sail along the ship, which does not fill
    yard = np.array([[-0.40, 0.006, 0.215], [-0.25, 0.006, 0.330], [-0.11, 0.006, 0.470]])
    p.tube(yard, 0.0032, 0.0032, SPAR, sides=6, up=(0, 1, 0), rough=0.6)
    tri = np.array([[-0.392, 0.010, 0.214], [-0.118, 0.010, 0.462], [-0.245, 0.010, float(sheer(-0.245)) + 0.020]])
    p.add(np.concatenate([tri, tri]), [(0, 1, 2), (3, 5, 4)], LINEN, rough=0.95)
    # shrouds to each side, a stay from each masthead, a pennant at the main
    for mx, h in masts.values():
        for side in (1.0, -1.0):
            for dx in (-0.03, 0.0, 0.03):
                rail = np.array([mx + dx, side * float(half_beam(mx + dx)) * 0.93, float(sheer(mx + dx))])
                top = np.array([mx, 0.0, h * 0.74])
                p.tube(np.array([rail, (rail + top) / 2, top]), 0.0013, 0.0013, ROPE, sides=4, up=(1, 0, 0), caps=False, rough=0.9)
    for a, b_ in (((0.0, 0, 0.64), (0.21, 0, 0.47)), ((0.21, 0, 0.47), (X1 + 0.15, 0, 0.19)), ((-0.25, 0, 0.42), (0.0, 0, 0.62)), ((0.0, 0, 0.64), (-0.25, 0, 0.42))):
        a, b_ = np.asarray(a, float), np.asarray(b_, float)
        p.tube(np.array([a, (a + b_) / 2 - (0, 0, 0.006), b_]), 0.0013, 0.0013, ROPE, sides=4, up=(0, 1, 0), caps=False, rough=0.9)
    pen = np.array([[0.0, 0.0, 0.640], [0.0, 0.0, 0.672], [-0.085, 0.004, 0.652]])
    p.add(np.concatenate([pen, pen]), [(0, 1, 2), (3, 5, 4)], MADDER, rough=0.9)
    for a, b_ in ((main[0], (-0.17, -0.085, float(sheer(-0.17)))), (main[-1], (-0.17, 0.085, float(sheer(-0.17)))),
                  (fore[0], (0.08, -0.105, float(sheer(0.08)))), (fore[-1], (0.08, 0.105, float(sheer(0.08))))):
        b_ = np.asarray(b_, float)
        p.tube(np.array([a, (a + b_) / 2 - (0, 0, 0.004), b_]), 0.0012, 0.0012, ROPE, sides=4, up=(0.3, 1, 0.2), caps=False, rough=0.9)

    # ---- the crew: men in the waist, two on the castle aft, a lookout in the main top
    rng = np.random.default_rng(11)
    for x, y, helmet in ((0.08, 0.05, True), (0.12, -0.06, False), (-0.06, 0.07, True), (-0.10, -0.04, True), (0.04, -0.03, False), (0.15, 0.02, False)):
        sailor(p, x, y, WAIST, COATS[int(rng.integers(len(COATS)))], helmet=helmet)
    sailor(p, -0.31, 0.02, float(deck(-0.31)), (0.18, 0.16, 0.15), tall=1.05, helmet=True)        # Cortés, in black
    sailor(p, -0.35, -0.03, float(deck(-0.35)), COATS[0])                                         # the helmsman
    sailor(p, 0.0, 0.010, 0.470, COATS[1], tall=0.8)

    v_all = np.concatenate(p.v)
    f_all = np.concatenate(p.f)
    return dict(v=v_all.astype(np.float32), f=f_all.astype(np.uint32), c=np.concatenate(p.c).astype(np.float32),
                rough=np.concatenate(p.r).astype(np.float32), oar=np.concatenate(p.o).astype(np.float32), n=normals(v_all, f_all).astype(np.float32))


SWEEP, LIFT = 0.0, 0.0  # no oars


def pose(v, n, oar, phase):
    """She has no oars: every moment of a stroke is the same."""
    return v, n


# What the page needs to know of her shape (tools/build_ship.py explains each), in ship lengths.
HULL = dict(x0=X0, x1=X1, beam=BEAM, power=POWER, stem=X1 + 0.02)
SAILS = [dict(top=0.430, drop=0.250, half=0.152, x=0.0, billow=0.020),
         dict(top=0.355, drop=0.200, half=0.116, x=0.21, billow=0.016),
         dict(top=0.600, drop=0.118, half=0.086, x=0.0, billow=0.009)]
MASTS = [-0.25, 0.0, 0.21]
TOP = (0.0, 0.67)
LOW = 0.17
