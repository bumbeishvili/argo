"""The people, beasts and buildings of the road to Tenochtitlan, sculpted with tools/sculpt.py.

  python3 tools/build_figures.py cortes        writes cortes/web/figures.bin and cortes/web/figures.json

The Spaniards wear what Bernal Díaz describes: steel caps and breastplates for those who had them, quilted
cotton for the rest, which they took from the people of the coast. The people of Mexico are drawn from the
Florentine Codex and the Codex Mendoza: quilted cotton armour, round feather shields, the obsidian-edged
macuahuitl, cloaks knotted on the shoulder, and for Moctezuma the turquoise cloak and pointed diadem that only
the ruler wore.
"""
import math

import numpy as np

from sculpt import *

# ------------------------------------------------------------------ colours (sRGB), thin washes as in sculpt.py
STEEL, COTTON, BLACK = (0.60, 0.61, 0.62), (0.86, 0.83, 0.74), (0.17, 0.16, 0.16)
SKIN_SUN, SKIN_MX, HAIR_MX = (0.68, 0.55, 0.45), (0.60, 0.46, 0.36), (0.13, 0.11, 0.10)
TURQUOISE, QUETZAL, MADDER, OBSIDIAN = (0.38, 0.58, 0.56), (0.24, 0.46, 0.34), (0.62, 0.24, 0.18), (0.12, 0.12, 0.13)
PLASTER, STUCCO, ADOBE, THATCH = (0.86, 0.84, 0.78), (0.80, 0.74, 0.64), (0.62, 0.50, 0.38), (0.62, 0.53, 0.36)
PALM_LEAF = (0.45, 0.50, 0.30)


# ------------------------------------------------------------------ helpers

def turned(mesh, yaw):
    """A mesh turned about the upright axis (yaw towards -z, as the page turns figures)."""
    v, t = mesh
    c, s = math.cos(yaw), math.sin(yaw)
    return np.stack([v[:, 0] * c + v[:, 2] * s, v[:, 1], -v[:, 0] * s + v[:, 2] * c], 1), t


def feather(base, tip, wide, colour, fig, limb=None, across=False):
    """One long feather from base to tip, flat; across: its face looks forwards (+x) and not to the side."""
    base, tip = np.asarray(base, float), np.asarray(tip, float)
    pts = [base + (tip - base) * f for f in (0.0, 0.25, 0.65, 1.0)]
    m = tube(pts, [wide * 0.25, wide, wide * 0.8, 0.001], 5, squash=0.45)
    if across:
        mid = (base + tip) / 2
        m = turned((m[0] - mid, m[1]), math.pi / 2)
        m = (m[0] + mid, m[1])
    fig.extra(m, colour, rough=0.9, limb=limb)


def blade(pts, radii, flat=0.2):
    """A rod through points flattened across its upright side, so that it lies wide and thin like a leaf."""
    pts = np.asarray(pts, float)
    n, seg = len(pts), 6
    v, t = [], []
    for k in range(n):
        d = pts[min(k + 1, n - 1)] - pts[max(k - 1, 0)]
        d /= np.linalg.norm(d)
        a = np.cross([0, 1, 0], d)
        a /= max(np.linalg.norm(a), 1e-9)
        b = np.cross(d, a)
        v += [pts[k] + (a * math.cos(j / seg * 2 * math.pi) + b * flat * math.sin(j / seg * 2 * math.pi)) * radii[k] for j in range(seg)]
    for k in range(n - 1):
        for j in range(seg):
            p0, p1 = k * seg + j, k * seg + (j + 1) % seg
            t += [(p0, p0 + seg, p1), (p1, p0 + seg, p1 + seg)]
    return np.array(v), np.array(t)


def morion(fig, metal=STEEL):
    """A Spanish steel cap: a round skull, a brim that rises to a point before and behind, and a comb along the top."""
    dome = above(ell((-0.004, 0.955, 0), (0.074, 0.068, 0.067)), 0.948)
    b = ell((-0.004, 0.951, 0), (0.140, 0.009, 0.090))
    brim = lambda p: b(p - np.stack([0 * p[:, 0], 0.034 * ((p[:, 0] + 0.004) / 0.140) ** 2, 0 * p[:, 0]], 1)) * 0.8
    fig.part(blend([dome, brim], 0.008), metal, rough=0.5, mottle=0.03)
    top = [(-0.065 + 0.130 * k / 10, 1.020 + 0.040 * math.sin(math.pi * k / 10)) for k in range(11)]
    fig.extra(slab(top + [(0.055, 1.005), (-0.055, 1.005)], -0.006, 0.006), metal, rough=0.5)


def cap_hat(fig, colour=BLACK, plume=WHITE):
    """A flat cap of black velvet with a white feather, as Cortés is shown in the portraits."""
    fig.part(blend([ell((-0.004, 0.985, 0), (0.082, 0.020, 0.078)), ell((-0.010, 0.996, 0), (0.060, 0.028, 0.058))], 0.01), colour, rough=0.85, mottle=0.04)
    feather((-0.04, 1.00, 0.05), (-0.13, 1.09, 0.08), 0.018, plume, fig)


def chimalli(fig, colour, rim=GOLD):
    """A round shield of cane and cotton faced with feathers, held on the left arm, with a fringe hanging below."""
    l = fig.hands["left"]
    at = (l[0] - 0.02, l[1] + 0.03, l[2] - 0.035)
    fig.extra(lathe([(0.001, 0.040), (0.10, 0.036), (0.185, 0.020), (0.200, 0.008), (0.200, -0.004), (0.001, 0.010)], 18, at, "-z"), colour, rough=0.9, limb=fig.held["left"])
    fig.extra(lathe([(0.176, 0.024), (0.205, 0.010), (0.205, -0.002), (0.176, 0.010)], 18, at, "-z"), rim, rough=0.6, limb=fig.held["left"])
    for k in range(5):
        x = at[0] - 0.10 + k * 0.05
        fig.extra(tube([(x, at[1] - 0.17, at[2] - 0.045), (x, at[1] - 0.30, at[2] - 0.045)], [0.012, 0.004], 4, squash=0.4), rim if k % 2 else colour, rough=0.9, limb=fig.held["left"])


def macuahuitl(fig):
    """A flat wooden club set along both edges with blades of obsidian, raised in the right hand."""
    r = fig.hands["right"]
    fig.extra(tube([r + [0, -0.03, 0], r + [-0.02, 0.10, 0], r + [-0.06, 0.40, 0]], [0.016, 0.030, 0.032], 6, squash=0.35), WOOD, limb=fig.held["right"])
    for k in range(6):
        y = 0.14 + k * 0.045
        for s in (1, -1):
            c = r + [-0.02 - 0.04 * (y - 0.1) / 0.3 + s * 0.034, y, 0]
            fig.extra(tube([c, c + [s * 0.018, 0.012, 0]], [0.010, 0.001], 4, squash=0.4), OBSIDIAN, rough=0.3, limb=fig.held["right"])


def load_on_back(fig, colour=(0.62, 0.52, 0.38)):
    """A bundle on the back, held by a strap across the forehead, as porters carried loads in Mexico."""
    fig.part(rough_up(box((-0.135, 0.72, 0), (0.060, 0.130, 0.095), 0.03), 0.01, 30), colour, rough=0.9, mottle=0.10)
    fig.extra(tube([(-0.10, 0.85, 0.06), (-0.04, 0.96, 0.066), (0.055, 0.955, 0.055)], 0.007, 4), LEATHER, rough=0.9)
    fig.extra(tube([(-0.10, 0.85, -0.06), (-0.04, 0.96, -0.066), (0.055, 0.955, -0.055)], 0.007, 4), LEATHER, rough=0.9)


# ------------------------------------------------------------------ people

HOSE, BOOTS = (0.50, 0.42, 0.36), (0.30, 0.24, 0.19)


def spaniard(robe=LINEN, beard=True, hat=False, hose=HOSE, **o):
    """A soldier of the company: a steel cap unless he wears a hat, a beard, a doublet with sleeves in the colour
    given, hose and boots."""
    fig = person(robe=robe, beard=beard, tint=True, skin=SKIN_SUN, hose=hose, boots=BOOTS, sleeves=robe, **o)
    if hat:
        cap_hat(fig)
    else:
        morion(fig)
    return fig


def mexican(robe=COTTON, skin=SKIN_MX, hair=HAIR_MX, **o):
    return person(robe=robe, skin=skin, hair=hair, **o)


def warrior(robe, shield, plume, crest=(0.86, 0.84, 0.80)):
    """A warrior of Mexico in quilted cotton armour, with a feather shield, a macuahuitl, and plumes bound to the
    crown of the head."""
    fig = mexican(robe=robe, bare=True, cuirass=COTTON, strips=None, right="up", left="hold", tint=True)
    chimalli(fig, shield)
    macuahuitl(fig)
    for k, z in enumerate((-0.04, -0.02, 0.0, 0.02, 0.04)):
        feather((-0.03, 0.99, z * 0.6), (-0.12 + 0.02 * abs(k - 2), 1.24 - 0.04 * abs(k - 2), z * 3.2), 0.034, crest if k == 2 else plume, fig, across=True)
    return fig


def lord(cloak, plume=QUETZAL, **o):
    """A lord: a long cloak knotted on the shoulder, a band of feathers bound in the hair."""
    fig = mexican(long=True, robe=COTTON, cloak=cloak, belt=GOLD, **o)
    for k, z in enumerate((-0.03, 0.0, 0.03)):
        feather((-0.04, 0.99, z), (-0.12, 1.15 + 0.03 * (k == 1), z * 2.5), 0.028, plume, fig, across=True)
    return fig


def moctezuma(kneel=False):
    """Moctezuma: the turquoise cloak and the pointed turquoise diadem (xiuhuitzolli) that only the ruler wore, gold
    at his wrists and ankles."""
    fig = mexican(long=True, robe=WHITE, cloak=TURQUOISE, belt=GOLD, kneel=kneel)
    fig.extra(lathe([(0.066, 0.968), (0.072, 0.968), (0.073, 1.005), (0.067, 1.005)], 16), TURQUOISE, rough=0.55)
    peak = slab([(-0.045, 0.0), (0.045, 0.0), (0.0, 0.115)], -0.006, 0.006)
    m = turned(peak, math.pi / 2)
    fig.extra((m[0] + [0.072, 0.990, 0], m[1]), TURQUOISE, rough=0.55)
    for s in (1, -1):
        fig.extra(lathe([(0.026, -0.012), (0.030, -0.012), (0.030, 0.012), (0.026, 0.012)], 10, fig.hands["right" if s > 0 else "left"] + [0, 0.025, 0]), GOLD, rough=0.55, glow=0.05,
                  limb=fig.held["right" if s > 0 else "left"])
    for k in range(7):
        feather((-0.05, 0.98, -0.045 + 0.015 * k), (-0.20, 1.18 - 0.012 * abs(k - 3), -0.15 + 0.05 * k), 0.032, QUETZAL, fig, across=True)
    return fig


def idol():
    """An image of a goddess in stone, seated, as the Maya set them in their shrines; about 0.5 high."""
    fig = Fig()
    stone = (0.70, 0.66, 0.58)
    forms = [box((0.0, 0.08, 0), (0.12, 0.08, 0.13), 0.03), ell((0.0, 0.24, 0), (0.09, 0.11, 0.11)), ell((0.02, 0.38, 0), (0.07, 0.075, 0.065)),
             box((0.0, 0.47, 0), (0.06, 0.035, 0.09), 0.015)]
    fig.part(rough_up(blend(forms, 0.02), 0.01, 30), stone, rough=0.9, mottle=0.12)
    fig.part(box((0.03, 0.30, 0), (0.06, 0.012, 0.105), 0.008), (0.62, 0.30, 0.22), rough=0.85)
    return fig


# ------------------------------------------------------------------ beasts and things

def mounted(rider, horse_colour=(0.50, 0.40, 0.31)):
    return horse(horse_colour).join(rider.placed((-0.05, 0.415, 0), 0.92))


def lance_rider(robe):
    fig = spaniard(robe=robe, ride=True, spear=True, cuirass=STEEL)
    return mounted(fig)


def cannon():
    """A bronze falconet on a wooden carriage with two wheels, its muzzle towards +x; about 0.5 high."""
    fig = Fig()
    fig.part(blend([box((-0.02, 0.20, 0), (0.30, 0.045, 0.07), 0.015), box((-0.30, 0.10, 0), (0.06, 0.08, 0.06), 0.015)], 0.02), WOOD, rough=0.85, mottle=0.08)
    fig.part(blend([cap((-0.22, 0.30, 0), (0.42, 0.33, 0), 0.068, 0.046), ell((-0.25, 0.30, 0), (0.055, 0.06, 0.06)), torus_x((0.40, 0.33, 0), 0.05, 0.012)], 0.01), BRONZE, rough=0.5, mottle=0.03)
    for s in (1, -1):
        fig.part(wheel((0.05, 0.16, s * 0.12), 0.16, 0.018, 0.02), WOOD, rough=0.85)
    return fig


def torus_x(c, big, small):
    """A ring standing across x (round a barrel)."""
    c = np.asarray(c, float)
    return lambda p: np.hypot(np.hypot(p[:, 1] - c[1], p[:, 2] - c[2]) - big, p[:, 0] - c[0]) - small


def wheel(c, r, rim, half):
    """A wheel standing upright, its axle along z."""
    c = np.asarray(c, float)

    def f(p):
        rr = np.hypot(p[:, 0] - c[0], p[:, 1] - c[1])
        tyre = np.maximum(np.abs(rr - r + rim) - rim, np.abs(p[:, 2] - c[2]) - half)
        hub = np.maximum(rr - 0.035, np.abs(p[:, 2] - c[2]) - half * 1.6)
        spokes = np.maximum(np.minimum(np.abs(p[:, 0] - c[0]), np.abs(p[:, 1] - c[1])) - 0.012, np.maximum(rr - r, np.abs(p[:, 2] - c[2]) - half * 0.8))
        return np.minimum(np.minimum(tyre, hub), spokes)
    return f


def canoe():
    """A dugout canoe 1 long, hollowed from one trunk, its bow towards +x."""
    fig = Fig()
    hull = ell((0.0, 0.06, 0), (0.50, 0.075, 0.085))
    inside = ell((0.0, 0.10, 0), (0.45, 0.075, 0.070))
    fig.part(rough_up(less(below(hull, 0.085), inside), 0.004, 40), (0.46, 0.35, 0.25), rough=0.9, mottle=0.12)
    return fig


def stepped(levels):
    """A platform of stepped tiers [(half x, half z, height)] from the ground up: its forms, and the height of its top."""
    forms, y = [], 0.0
    for hx, hz, h in levels:
        forms.append(box((0, y + h / 2, 0), (hx, h / 2, hz), 0.006))
        y += h
    return forms, y


def stair(levels, top, run, half, z=0.0):
    """A flight of stairs up the +x face of a stepped platform, from `run` out beyond its foot to the edge of its top,
    `half` wide to either side of z."""
    x1, xt = levels[0][0] + run, levels[-1][0]
    k = math.hypot(x1 - xt, top)
    return lambda p: np.maximum.reduce([np.abs(p[:, 2] - z) - half, p[:, 0] - x1, -p[:, 1], p[:, 1] - top, xt - 0.1 - p[:, 0],
                                        (p[:, 1] * (x1 - xt) + top * (p[:, 0] - x1)) / k])


def temple(colour=PLASTER, shrine=(0.62, 0.30, 0.22), roof=THATCH, tiers=3):
    """A temple on a stepped platform, 1 high to the roof's ridge: lime plaster, a painted shrine and a stair up
    its +x face."""
    fig = Fig()
    levels = [(0.42 - 0.07 * k, 0.40 - 0.07 * k, 0.16) for k in range(tiers)]
    forms, top = stepped(levels)
    footing(fig, levels[0][0], levels[0][1], top=0.0, deep=0.16)
    fig.part(blend(forms, 0.004), colour, rough=0.9, mottle=0.08)
    fig.part(stair(levels, top, 0.12, 0.10), (0.74, 0.70, 0.62), rough=0.9, mottle=0.05)
    fig.part(less(box((0.0, top + 0.12, 0), (0.15, 0.12, 0.17), 0.01), box((0.15, top + 0.09, 0), (0.05, 0.08, 0.05))), shrine, rough=0.85, mottle=0.06)
    fig.part(rough_up(lambda p: np.maximum(box((0.0, top + 0.30, 0), (0.20, 0.10, 0.22), 0.01)(p), (p[:, 1] - (top + 0.42)) + 0.55 * np.abs(p[:, 2])), 0.008, 40), roof, rough=0.95, mottle=0.12)
    return fig


def twin_temple():
    """The Templo Mayor of Tenochtitlan: one great stepped pyramid with two stairs up its west face (+x here) and two
    shrines on top, Tlaloc's painted blue and white to the north (-z) and Huitzilopochtli's red to the south. 1 high."""
    fig = Fig()
    levels = [(0.44 - 0.05 * k, 0.48 - 0.05 * k, 0.15) for k in range(4)]
    forms, top = stepped(levels)
    fig.part(blend(forms, 0.004), STUCCO, rough=0.9, mottle=0.08)
    for s in (1, -1):
        z = s * 0.17
        fig.part(stair(levels, top, 0.14, 0.10, z), (0.76, 0.72, 0.64), rough=0.9, mottle=0.05)
        house = less(box((-0.02, top + 0.10, z), (0.13, 0.10, 0.13), 0.008), box((0.13, top + 0.075, z), (0.04, 0.065, 0.04)))
        fig.part(house, (0.42, 0.52, 0.60) if s < 0 else (0.66, 0.28, 0.20), rough=0.85, mottle=0.06)
        roof = box((-0.02, top + 0.25, z), (0.12, 0.05, 0.12), 0.008) if s < 0 else lambda p, z=z: np.maximum(box((-0.02, top + 0.25, z), (0.12, 0.06, 0.12), 0.008)(p), (p[:, 1] - top - 0.33) + 0.5 * np.abs(p[:, 2] - z))
        fig.part(roof, PLASTER if s < 0 else (0.80, 0.70, 0.56), rough=0.9, mottle=0.06)
    return fig


def great_pyramid():
    """The great pyramid of Cholula, an earthen mountain faced with adobe, broad and low, with a small temple on its
    top and a stair up its west face (+x). 1 wide (x), its top 0.26 high."""
    fig = Fig()
    levels = [(0.50, 0.50, 0.07), (0.42, 0.42, 0.065), (0.33, 0.33, 0.06), (0.24, 0.24, 0.065)]
    forms, top = stepped(levels)
    fig.part(rough_up(blend(forms, 0.01), 0.008, 18), ADOBE, rough=0.95, mottle=0.12)
    fig.part(stair(levels, top, 0.06, 0.06), (0.70, 0.62, 0.50), rough=0.9, mottle=0.06)
    fig.part(box((-0.02, top + 0.045, 0), (0.07, 0.045, 0.08), 0.006), PLASTER, rough=0.9, mottle=0.06)
    fig.part(lambda p: np.maximum(box((-0.02, top + 0.115, 0), (0.085, 0.03, 0.095), 0.006)(p), (p[:, 1] - top - 0.16) + 0.5 * np.abs(p[:, 2])), THATCH, rough=0.95, mottle=0.1)
    return fig


def hut(colour=STUCCO, roof=THATCH):
    """A house of the coast: walls of wattle and clay, rounded at the ends, under a tall roof of palm thatch. 1 long."""
    fig = Fig()
    walls = lambda p: 0.9 * np.maximum(np.hypot(np.maximum(np.abs(p[:, 0]) - 0.22, 0), p[:, 2]) - 0.20, np.maximum(-0.2 - p[:, 1], p[:, 1] - 0.22))   # into the ground, for a slope
    fig.part(less(walls, box((0.0, 0.08, 0.20), (0.05, 0.08, 0.04))), colour, rough=0.9, mottle=0.08)
    roof_f = lambda p: 0.8 * np.maximum(np.hypot(np.maximum(np.abs(p[:, 0]) - 0.26, 0), p[:, 2]) - (0.27 - 0.62 * (p[:, 1] - 0.20)), np.maximum(0.19 - p[:, 1], p[:, 1] - 0.62))
    fig.part(rough_up(roof_f, 0.01, 36), roof, rough=0.95, mottle=0.14)
    return fig


def palm(lean=0.15, seed=0):
    """A palm about 1.4 high, its trunk leaning towards +x and a crown of fronds."""
    fig = Fig()
    pts = [(lean * (k / 6) ** 1.6, 1.25 * k / 6, 0.0) for k in range(7)]
    fig.part(chain(pts, [0.045, 0.040, 0.036, 0.033, 0.030, 0.028, 0.026]), (0.50, 0.42, 0.32), rough=0.95, mottle=0.12)
    top = np.array(pts[-1])
    for k in range(9):
        a = k / 9 * 2 * math.pi + seed
        out = np.array([math.cos(a), 0, math.sin(a)])
        frond = [top, top + out * 0.18 + [0, 0.10, 0], top + out * 0.38 + [0, 0.06, 0], top + out * 0.52 + [0, -0.10, 0]]
        fig.extra(blade(frond, [0.012, 0.06, 0.05, 0.004]), PALM_LEAF, rough=0.9)
    fig.part(ell(top, (0.05, 0.04, 0.05)), (0.42, 0.36, 0.24), rough=0.9)
    return fig


# Moctezuma's litter, in the heights of the men who bear it: where its seat is (x, height of its top), the poles it
# rides on, and where its four bearers walk (x along it, z out from its middle), which the page needs to set him on
# it and its bearers under it (cortes/scenes.js).
LITTER = dict(seat=(0.0, 0.92), pole=0.85, half=0.30, bearers=(0.80, 0.17))


def litter():
    """Moctezuma's litter: a seat on two long poles under a canopy of green feathers; its front towards +x. 2.2
    long. Its bearers are figures of their own (litter_bearer), so that they walk."""
    seat_x, seat_y = LITTER["seat"]
    pole, half = LITTER["pole"], LITTER["half"]
    fig = Fig()
    fig.part(blend([cap((-1.05, pole, s * half), (1.05, pole, s * half), 0.020) for s in (1, -1)], 0.0), WOOD, rough=0.8, mottle=0.06)
    fig.part(box((seat_x, (pole + seat_y) / 2, 0), (0.30, (seat_y - pole) / 2 + 0.02, half - 0.02), 0.01), GOLD, rough=0.6, mottle=0.05)
    fig.part(box((seat_x - 0.27, seat_y + 0.12, 0), (0.025, 0.12, half - 0.04), 0.01), (0.80, 0.70, 0.46), rough=0.7, mottle=0.06)
    roof = seat_y + 0.86
    for x in (-0.28, 0.28):
        for z in (-0.26, 0.26):
            fig.extra(tube([(seat_x + x, seat_y, z), (seat_x + x, roof, z)], 0.012, 5), GOLD, rough=0.6)
    fig.part(rough_up(box((seat_x, roof + 0.03, 0), (0.38, 0.03, 0.33), 0.02), 0.010, 30), QUETZAL, rough=0.9, mottle=0.12)
    for k in range(12):
        x = seat_x - 0.36 + 0.72 * k / 11
        for z in (-0.33, 0.33):
            feather((x, roof + 0.01, z), (x, roof - 0.13, z * 1.04), 0.022, QUETZAL if k % 3 else GOLD, fig, across=True)
    return fig


def painter():
    """A painter of the ruler's household (tlacuilo), sitting back on his heels, brush in hand."""
    fig = mexican(robe=COTTON, kneel=True, right="fwd", tint=True)
    r = fig.hands["right"]
    fig.extra(tube([r + [0, 0.0, 0], r + [0.06, -0.08, 0]], [0.006, 0.002], 4), WOOD, limb=fig.held["right"])
    return seated(fig)


def seated(fig, drop=0.30, lo=0.03, hi=0.20):
    """The same figure sitting back on its heels: all of it above `hi` comes down by `drop`, and what lies below folds
    into the space between `lo` and `hi`. Sculpt it kneeling (person(kneel=True)), and its knees come forward."""
    lift = lambda y: drop * step(lo, hi, y)
    slope = lambda y: 1 + drop * 6 * np.clip((y - lo) / (hi - lo), 0, 1) * (1 - np.clip((y - lo) / (hi - lo), 0, 1)) / (hi - lo)
    ys = np.linspace(-0.5, 2.5, 6001)
    down = lambda y: np.interp(y, ys + lift(ys), ys)                       # where a point of the kneeling figure comes to

    def warp(f):
        return lambda p: f(p + np.stack([0 * p[:, 1], lift(p[:, 1]), 0 * p[:, 1]], 1)) / slope(p[:, 1])
    out = Fig()
    out.parts = [dict(q, f=warp(q["f"])) for q in fig.parts]
    out.extras = [dict(q, v=np.stack([q["v"][:, 0], down(q["v"][:, 1]), q["v"][:, 2]], 1)) for q in fig.extras]
    out.limbs = [dict(q, f=warp(q["f"]), pivot=(q["pivot"][0], float(down(q["pivot"][1])))) for q in fig.limbs]
    out.hands = {k: np.array([v[0], float(down(v[1])), v[2]]) for k, v in fig.hands.items()}
    out.held = fig.held
    return out


def friar():
    """Fray Bartolomé de Olmedo, of the Order of Mercy, in its white habit, holding up a wooden cross."""
    fig = person(long=True, robe=WHITE, veil=WHITE, skin=SKIN_SUN, right="up")
    r = fig.hands["right"]
    fig.extra(tube([r + [0, -0.06, 0], r + [0, 0.24, 0]], 0.012, 5), WOOD, limb=fig.held["right"])
    fig.extra(tube([r + [0, 0.15, -0.07], r + [0, 0.15, 0.07]], 0.011, 5), WOOD, limb=fig.held["right"])
    return fig


def paddler():
    """A man kneeling in a canoe with a paddle held across him, its blade down at his right side."""
    fig = mexican(robe=COTTON, bare=True, kneel=True, right="hold", left="hold", tint=True)
    r, l = fig.hands["right"], fig.hands["left"]
    fig.extra(tube([l + [0.0, 0.10, 0.0], r + [0.0, -0.25, 0.05]], 0.010, 5), WOOD, limb=fig.held["right"])
    fig.extra(tube([r + [0.0, -0.25, 0.05], r + [0.0, -0.42, 0.06]], 0.035, 5, squash=0.3), WOOD, limb=fig.held["right"])
    return seated(fig)


# ------------------------------------------------------------------ towns: the pieces a town is built of, house by house
# (cortes/scenes.js lays them out in streets). Each stands on a footing of stone that reaches well into the ground,
# so that a house on a slope (set into it, its uphill side a little buried), or on a lake's edge, never stands on air.

FOOTING, DADO, DOOR = (0.60, 0.57, 0.52), (0.64, 0.40, 0.31), (0.16, 0.14, 0.13)


def footing(fig, hx, hz, top=0.04, deep=0.22):
    fig.part(box((0, top - (top + deep) / 2, 0), (hx + 0.025, (top + deep) / 2, hz + 0.025), 0.008), FOOTING, rough=0.95, mottle=0.14)


def flat_roof(fig, hx, hz, y, colour):
    """A flat roof of beaten earth and lime with a low parapet round it."""
    slab_ = box((0, y + 0.012, 0), (hx + 0.012, 0.012, hz + 0.012), 0.004)
    rim = less(box((0, y + 0.03, 0), (hx + 0.012, 0.03, hz + 0.012), 0.004), box((0, y + 0.05, 0), (hx - 0.012, 0.03, hz - 0.012)))
    fig.part(blend([slab_, rim], 0.004), colour, rough=0.92, mottle=0.10)


def house(long=1.0, deep=0.62, high=0.34, colour=PLASTER, roof=STUCCO, door=True):
    """A house of adobe, plastered and whitewashed, with a flat roof, a band of red paint along the foot of its walls
    and a door on its +x face; `long` along x. On its footing."""
    fig = Fig()
    hx, hz = long / 2, deep / 2
    footing(fig, hx, hz)
    walls = box((0, 0.04 + high / 2, 0), (hx, high / 2, hz), 0.010)
    if door:
        walls = less(walls, box((hx, 0.04 + 0.095, hz * 0.3), (0.04, 0.095, 0.055)))
        fig.part(box((hx - 0.03, 0.04 + 0.09, hz * 0.3), (0.012, 0.09, 0.05)), DOOR, rough=0.95, mottle=0.02)
    fig.part(walls, colour, rough=0.9, mottle=0.07)
    fig.part(less(box((0, 0.04 + 0.028, 0), (hx + 0.004, 0.028, hz + 0.004), 0.004), box((hx, 0.04 + 0.095, hz * 0.3), (0.05, 0.1, 0.055))), DADO, rough=0.9, mottle=0.06)
    flat_roof(fig, hx, hz, 0.04 + high, roof)
    return fig


def court_house(size=1.0, high=0.30, colour=PLASTER, roof=STUCCO, tree=True):
    """A larger house: four ranges of rooms round a courtyard open to the sky, a gate on its +x face, and a tree in
    the yard. `size` across."""
    fig = Fig()
    h = size / 2
    footing(fig, h, h)
    inner = h * 0.52
    ring = less(box((0, 0.04 + high / 2, 0), (h, high / 2, h), 0.010), box((0, 0.04 + high / 2, 0), (inner, high, inner)))
    ring = less(ring, box((h, 0.04 + 0.10, 0), (h - inner + 0.02, 0.10, 0.07)))
    fig.part(ring, colour, rough=0.9, mottle=0.07)
    fig.part(box((0, 0.045, 0), (inner, 0.012, inner)), (0.70, 0.64, 0.54), rough=0.95, mottle=0.10)       # the yard's floor
    rim = less(box((0, 0.04 + high + 0.02, 0), (h + 0.01, 0.02, h + 0.01), 0.004), box((0, 0.04 + high + 0.03, 0), (inner - 0.012, 0.05, inner - 0.012)))
    rim = less(rim, box((0, 0.04 + high + 0.05, 0), (h - 0.025, 0.03, h - 0.025)))
    fig.part(blend([rim, less(box((0, 0.04 + high + 0.006, 0), (h + 0.01, 0.006, h + 0.01)), box((0, 0.04 + high, 0), (inner, 0.05, inner)))], 0.003), roof, rough=0.92, mottle=0.1)
    if tree:
        fig.part(cap((0.0, 0.05, 0.0), (0.0, 0.26, 0.0), 0.022, 0.016), (0.40, 0.32, 0.24), rough=0.95, mottle=0.1)
        fig.part(rough_up(blend([ell((0.0, 0.34, 0.0), (0.13, 0.09, 0.13)), ell((0.06, 0.29, 0.05), (0.08, 0.06, 0.08)), ell((-0.06, 0.30, -0.04), (0.08, 0.06, 0.08))], 0.04), 0.02, 22),
                 LEAVES, rough=0.95, mottle=0.16)
    return fig


def palace(high=0.30):
    """A lord's house on a low platform: a stair up its +x face and a portico of square pillars before its rooms.
    1.4 long (x), 1 deep."""
    fig = Fig()
    footing(fig, 0.70, 0.50)
    fig.part(box((0, 0.04 + 0.06, 0), (0.70, 0.06, 0.50), 0.008), STUCCO, rough=0.9, mottle=0.08)
    fig.part(stair([(0.70, 0.50, 0.12)], 0.16, 0.09, 0.16), (0.74, 0.70, 0.62), rough=0.9, mottle=0.05)
    base = 0.16
    fig.part(box((-0.12, base + high / 2, 0), (0.48, high / 2, 0.44), 0.010), PLASTER, rough=0.9, mottle=0.07)
    fig.part(box((-0.12 + 0.48, base + 0.03, 0), (0.012, 0.03, 0.44)), DADO, rough=0.9, mottle=0.06)
    for k in range(6):
        z = -0.37 + 0.148 * k
        fig.part(box((0.50, base + high / 2, z), (0.03, high / 2, 0.03), 0.004), PLASTER, rough=0.9, mottle=0.06)
    fig.part(box((0.18, base + high + 0.02, 0), (0.36, 0.02, 0.47), 0.004), STUCCO, rough=0.92, mottle=0.08)      # the portico's roof
    flat_roof(fig, 0.48, 0.44, base + high, STUCCO)
    return fig


LEAVES = (0.34, 0.40, 0.25)


def tree(seed=0):
    """A broad-leaved tree, an ahuehuete or an ash, about 1 high: a short trunk and a rounded crown in clumps."""
    fig = Fig()
    rng = np.random.default_rng(seed)
    fig.part(blend([cap((0, -0.05, 0), (0.02, 0.42, 0), 0.05, 0.032), cap((0.02, 0.36, 0), (0.12, 0.55, 0.05), 0.025, 0.016), cap((0.01, 0.38, 0), (-0.10, 0.56, -0.06), 0.025, 0.016)], 0.03),
             (0.38, 0.31, 0.24), rough=0.95, mottle=0.12)
    clumps = [ell((0.0, 0.70, 0.0), (0.30, 0.22, 0.30))]
    for k in range(7):
        a = k / 7 * 2 * math.pi + rng.uniform(-0.3, 0.3)
        r = rng.uniform(0.14, 0.24)
        clumps.append(ell((r * math.cos(a), 0.62 + rng.uniform(-0.06, 0.14), r * math.sin(a)), (0.15, 0.12, 0.15)))
    fig.part(rough_up(blend(clumps, 0.06), 0.035, 14, seed), LEAVES, rough=0.95, mottle=0.18)
    return fig


def chinampa():
    """A garden plot raised out of the lake on mud and reeds, 1 long and 0.4 wide, planted in rows, with willows
    along its edge."""
    fig = Fig()
    fig.part(box((0, -0.10, 0), (0.5, 0.13, 0.2), 0.02), (0.42, 0.36, 0.27), rough=0.95, mottle=0.14)
    rows = [cap((-0.44, 0.035, z), (0.44, 0.035, z), 0.018) for z in np.linspace(-0.14, 0.14, 5)]
    fig.part(rough_up(blend(rows, 0.01), 0.008, 40), (0.46, 0.52, 0.30), rough=0.95, mottle=0.16)
    for x in (-0.40, 0.0, 0.40):
        fig.part(cap((x, 0.0, 0.17), (x, 0.20, 0.17), 0.014, 0.010), (0.40, 0.33, 0.25), rough=0.95)
        fig.part(rough_up(ell((x, 0.26, 0.17), (0.06, 0.10, 0.06)), 0.012, 30), LEAVES, rough=0.95, mottle=0.14)
    return fig


def precinct(gates=True):
    """The wall round a sacred precinct, 1 across, low and plastered, with a gate in each side."""
    fig = Fig()
    wall = less(box((0, 0.045, 0), (0.5, 0.045, 0.5), 0.003), box((0, 0.045, 0), (0.488, 0.1, 0.488)))
    if gates:
        for gx, gz in ((0.5, 0), (-0.5, 0), (0, 0.5), (0, -0.5)):
            wall = less(wall, box((gx, 0.05, gz), (0.03 if gx else 0.04, 0.1, 0.04 if gx else 0.03)))
    fig.part(wall, PLASTER, rough=0.9, mottle=0.08)
    fig.part(less(box((0, -0.03, 0), (0.505, 0.03, 0.505)), box((0, -0.03, 0), (0.48, 0.2, 0.48))), FOOTING, rough=0.95, mottle=0.12)
    return fig


def round_temple():
    """The round temple of Ehecatl, god of the wind: a circular shrine with a conical thatched roof on a round
    stepped platform, a stair up its +x face. 0.6 high."""
    fig = Fig()
    fig.part(blend([lathe_f(0.20, 0.00, 0.07), lathe_f(0.16, 0.07, 0.13), lathe_f(0.13, 0.13, 0.19)], 0.004), STUCCO, rough=0.9, mottle=0.08)
    fig.part(stair([(0.20, 0.20, 0.19)], 0.19, 0.08, 0.05), (0.74, 0.70, 0.62), rough=0.9, mottle=0.05)
    fig.part(lathe_f(0.09, 0.19, 0.33), (0.66, 0.30, 0.22), rough=0.85, mottle=0.06)
    fig.part(rough_up(lambda p: np.maximum(np.hypot(p[:, 0], p[:, 2]) - 0.12 * (0.58 - p[:, 1]) / 0.25, 0.33 - p[:, 1]), 0.006, 40), THATCH, rough=0.95, mottle=0.12)
    return fig


def lathe_f(r, y0, y1):
    """An upright drum: radius r, from y0 to y1."""
    return lambda p: np.maximum(np.hypot(p[:, 0], p[:, 2]) - r, np.maximum(y0 - p[:, 1], p[:, 1] - y1))


def fort():
    """Villa Rica de la Vera Cruz as it was first built: a ring of earth and timber with a gate, a church of adobe
    and a few houses inside; 1 across."""
    fig = Fig()
    ring = less(lambda p: np.hypot(p[:, 0], p[:, 2]) - 0.5, lambda p: np.hypot(p[:, 0], p[:, 2]) - 0.46)
    ring = np.vectorize if False else ring
    wall = lambda p: np.maximum(ring(p), np.maximum(-0.15 - p[:, 1], p[:, 1] - 0.10))
    fig.part(rough_up(less(wall, box((0.48, 0.05, 0), (0.06, 0.1, 0.06))), 0.008, 30), (0.52, 0.42, 0.32), rough=0.95, mottle=0.14)
    for k in range(36):                                                                                   # the stakes of its palisade
        a = k / 36 * 2 * math.pi
        if abs(math.atan2(math.sin(a), math.cos(a))) < 0.14:
            continue
        x, z = 0.48 * math.cos(a), 0.48 * math.sin(a)
        fig.extra(tube([(x, 0.08, z), (x, 0.17, z), (x, 0.19, z)], [0.012, 0.011, 0.002], 5), WOOD, rough=0.9)
    church = less(box((-0.12, 0.13, -0.05), (0.16, 0.13, 0.08), 0.008), box((0.04, 0.06, -0.05), (0.03, 0.06, 0.03)))
    fig.part(church, PLASTER, rough=0.9, mottle=0.07)
    fig.part(lambda p: np.maximum(box((-0.12, 0.30, -0.05), (0.17, 0.06, 0.09), 0.004)(p), (p[:, 1] - 0.36) + 0.6 * np.abs(p[:, 2] + 0.05)), (0.55, 0.36, 0.26), rough=0.9, mottle=0.08)
    fig.extra(tube([(0.10, 0.26, -0.05), (0.10, 0.42, -0.05)], 0.008, 5), WOOD, rough=0.85)
    fig.extra(tube([(0.10, 0.38, -0.10), (0.10, 0.38, 0.00)], 0.007, 5), WOOD, rough=0.85)
    for x, z in ((0.18, 0.22), (-0.20, 0.24), (0.20, -0.25)):
        fig.part(box((x, 0.07, z), (0.08, 0.07, 0.06), 0.006), STUCCO, rough=0.9, mottle=0.08)
        fig.part(lambda p, x=x, z=z: np.maximum(box((x, 0.16, z), (0.09, 0.03, 0.07), 0.004)(p), (p[:, 1] - 0.19) + 0.5 * np.abs(p[:, 2] - z)), THATCH, rough=0.95, mottle=0.12)
    return fig


# ------------------------------------------------------------------ for the battles

def arquebusier(robe):
    """A Spanish soldier with an arquebus, holding it levelled at the shoulder to fire, its muzzle towards +x."""
    fig = spaniard(robe=robe, right="fwd", left="fwd", cuirass=COTTON)
    r, l = fig.hands["right"], fig.hands["left"]
    back, muzzle = r + [-0.10, 0.06, 0.0], l + [0.34, 0.04, 0.0]
    fig.extra(tube([back, r + [0.0, 0.035, 0.0], muzzle], [0.016, 0.014, 0.009], 6), WOOD, limb=fig.held["right"])
    fig.extra(tube([r + [0.02, 0.05, 0.0], muzzle + [0.0, 0.008, 0.0]], 0.008, 6), IRON, rough=0.45, limb=fig.held["right"])
    fig.hands["muzzle"] = muzzle + [0.0, 0.008, 0.0]
    return fig


def standard_bearer(robe, cloth, device, pole=1.55, crest=None):
    """One who carries his company's standard on a long pole held upright in his right hand: a square of cloth or
    feather-work, and on the cloth its device."""
    fig = person(robe=robe, right="hold", skin=SKIN_MX if crest else SKIN_SUN, hair=HAIR_MX if crest else HAIR, beard=not crest, bare=bool(crest),
                 hose=None if crest else HOSE, boots=None if crest else BOOTS, sleeves=None if crest else robe, tint=True, cuirass=COTTON if crest else STEEL)
    if not crest:
        morion(fig)
    r = fig.hands["right"]
    fig.extra(tube([r + [0, -0.30, 0], r + [0, pole - 0.62, 0]], 0.011, 5), WOOD, limb=fig.held["right"])
    top = r + [0, pole - 0.66, 0]
    flag = slab([(0.0, 0.0), (0.0, -0.30), (-0.32, -0.30), (-0.32, 0.0)], -0.004, 0.004)
    fig.extra((flag[0] + top, flag[1]), cloth, rough=0.9, limb=fig.held["right"])
    dv = slab([(-0.12, -0.05), (-0.20, -0.05), (-0.20, -0.25), (-0.12, -0.25)], -0.006, 0.006) if not crest else slab([(-0.16 + 0.07 * math.cos(a), -0.15 + 0.07 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 12, endpoint=False)], -0.006, 0.006)
    fig.extra((dv[0] + top, dv[1]), device, rough=0.85, limb=fig.held["right"])
    if not crest:
        bar = slab([(-0.05, -0.12), (-0.27, -0.12), (-0.27, -0.18), (-0.05, -0.18)], -0.006, 0.006)
        fig.extra((bar[0] + top, bar[1]), device, rough=0.85, limb=fig.held["right"])
    else:
        for k, z in enumerate((-0.04, 0.0, 0.04)):
            feather((-0.03, 0.99, z * 0.6), (-0.11, 1.22, z * 3), 0.034, crest, fig, across=True)
    return fig


def arrow():
    """An arrow, 1 long, flying towards +x: a cane shaft, a point of obsidian, feathers at its end."""
    fig = Fig()
    fig.extra(tube([(-0.5, 0, 0), (0.42, 0, 0)], 0.012, 5), (0.70, 0.62, 0.46), rough=0.9)
    fig.extra(tube([(0.40, 0, 0), (0.5, 0, 0)], [0.022, 0.002], 5), OBSIDIAN, rough=0.3)
    for a in (0, 2.1, 4.2):
        fig.extra(tube([(-0.48, 0, 0), (-0.40, 0.03 * math.cos(a), 0.03 * math.sin(a)), (-0.32, 0.0, 0.0)], [0.002, 0.012, 0.002], 4, squash=0.3), (0.80, 0.76, 0.66), rough=0.9)
    fig.part(ell((0.0, 0.0, 0.0), (0.02, 0.012, 0.012)), (0.70, 0.62, 0.46), rough=0.9)
    return fig


# ------------------------------------------------------------------ the cast

def cast():
    tinted = dict(h=0.019)
    out = {}
    people = {
        "soldier": spaniard(sword=True, shield=(0.52, 0.42, 0.30), cuirass=STEEL),
        "pikeman": spaniard(spear=True, cuirass=COTTON),
        "cortes": spaniard(robe=BLACK, cloak=BLACK, hat=True, cuirass=STEEL, sword=True, hair=(0.22, 0.17, 0.13)),
        "friar": friar(),
        "aguilar": person(robe=COTTON, bare=True, beard=True, skin=(0.62, 0.48, 0.38), hair=(0.18, 0.14, 0.12), staff=True),
        "malintzin": mexican(woman=True, long=True, robe=WHITE, belt=MADDER, right="fwd"),
        "woman": mexican(woman=True, long=True, robe=COTTON, tint=True),
        "maya": warrior(COTTON, (0.70, 0.56, 0.32), (0.86, 0.76, 0.42)),
        "tlaxcalan": warrior(COTTON, MADDER, WHITE, crest=MADDER),
        "lord": lord(COTTON, tint=True),
        "cacique": lord((0.73, 0.60, 0.36), plume=WHITE),
        "collector": lord(OCHRE, staff=True),
        "totonac": mexican(robe=COTTON, tint=True, bare=True),
        "porter": mexican(robe=COTTON, bare=True, tint=True),
        "bearer": mexican(robe=COTTON, tint=True, right="hold", left="hold"),
        "painter": painter(),
        "paddler": paddler(),
        "moctezuma": moctezuma(),
        "moctezuma_seated": seated(moctezuma(kneel=True)),
        "litter_bearer": mexican(robe=COTTON, cloak=(0.70, 0.60, 0.44), bare=True),
        "arquebusier": arquebusier(LINEN),
        "alferez": standard_bearer(LINEN, (0.86, 0.82, 0.72), MADDER),
        "tlaxcalan_standard": standard_bearer(COTTON, (0.88, 0.86, 0.80), GOLD, crest=MADDER),
    }
    load_on_back(people["porter"])
    out.update({k: (fig, tinted) for k, fig in people.items()})
    out["rider"] = (lance_rider(LINEN), dict(h=0.022))
    out["cortes_horse"] = (mounted(spaniard(robe=BLACK, cloak=BLACK, hat=True, cuirass=STEEL, ride=True, hair=(0.22, 0.17, 0.13)), (0.40, 0.31, 0.25)), dict(h=0.022))
    out["horse"] = (horse((0.55, 0.45, 0.35)), dict(h=0.022))
    out["cannon"] = (cannon(), dict(h=0.016))
    out["canoe"] = (canoe(), dict(h=0.012))
    out["idol"] = (idol(), dict(h=0.014))
    out["temple"] = (temple(), dict(h=0.02))
    out["twin_temple"] = (twin_temple(), dict(h=0.018))
    out["great_pyramid"] = (great_pyramid(), dict(h=0.014))
    out["house"] = (house(), dict(h=0.032))
    out["house_long"] = (house(long=1.5, deep=0.55, high=0.30), dict(h=0.034))
    out["court_house"] = (court_house(), dict(h=0.03))
    out["palace"] = (palace(), dict(h=0.03))
    out["tree"] = (tree(4), dict(h=0.03))
    out["chinampa"] = (chinampa(), dict(h=0.026))
    out["precinct"] = (precinct(), dict(h=0.0065))
    out["round_temple"] = (round_temple(), dict(h=0.012))
    out["fort"] = (fort(), dict(h=0.011))
    out["arrow"] = (arrow(), dict(h=0.01, ground=False))
    out["hut"] = (hut(), dict(h=0.016))
    out["palm"] = (palm(), dict(h=0.024))
    out["litter"] = (litter(), dict(h=0.022))
    return out
