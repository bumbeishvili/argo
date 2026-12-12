"""The people, beasts and things of the Argo's story, sculpted with tools/sculpt.py.

  python3 tools/build_figures.py argo        writes argo/web/figures.bin and argo/web/figures.json
"""
import math

import numpy as np

from sculpt import *


# ------------------------------------------------------------------ beasts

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


# ------------------------------------------------------------------ trees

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


# The sheet's own land colours from low ground to high (RAMP_NB and RAMP_HOME in tools/build_maps.py): rocks are cut
# from the same card as the relief they stand on, so they take its tints and not a stone grey of their own.
LAND_NB = [(0.0, (0.57, 0.55, 0.44)), (0.45, (0.47, 0.45, 0.36)), (1.0, (0.36, 0.34, 0.29))]
LAND_GEO = [(0.0, (0.70, 0.62, 0.45)), (0.4, (0.60, 0.49, 0.35)), (1.0, (0.42, 0.32, 0.25))]


# A barrow, in its own lengths: it is 1 long (along x), so wide and so high. The page raises it over a body that
# lies along x, and sizes it by the same numbers, which go with it in figures.json (argo/scenes.js).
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
# The page places them by the same numbers (argo/scenes.js).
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
# far; the page sets him against it with the same numbers (argo/scenes.js).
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
        fig, ramp = massif(**{"ramp": LAND_NB, **a})
        out[name] = (fig, dict(h=0.05 if name == "islet" else 0.026, ramp=ramp))
    out["stone"] = (boulder(2), dict(h=0.075))
    out["furnace"] = (furnace(), dict(h=0.023, paint=paint_furnace))
    out["anvil"] = (anvil(), dict(h=0.04, paint=paint_anvil))
    out["yard"] = (yard(), dict(h=0.03, ground=False, paint=paint_yard))
    out["barrow"] = (barrow(), dict(h=0.0125, paint=paint_barrow))
    return out
