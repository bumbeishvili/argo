"""The people, beasts and buildings of the march on Moscow, sculpted with tools/sculpt.py.

  python3 tools/build_figures.py napoleon      writes napoleon/web/figures.bin and napoleon/web/figures.json

The French line infantry wear the blue coat with white facings, white breeches, black gaiters and the shako; the
Imperial Guard the bearskin; the cuirassiers a steel helmet with a black horsehair crest and a breastplate; the Polish
lancers the square-topped czapka. Napoleon rides a grey in his grey greatcoat and the hat worn crosswise. The Russian
infantry wear dark green; the Cossacks a dark coat, a tall fur cap and the long lance. Russia's towns are of logs under
plank roofs, its churches whitewashed under onion domes; Moscow's Kremlin is of red brick, with swallowtail merlons
and tall tented towers.
"""
import math

import numpy as np

from sculpt import *

# ------------------------------------------------------------------ colours (sRGB), thin washes as in sculpt.py
FR_BLUE, FR_WHITE, SHAKO = (0.33, 0.37, 0.52), (0.86, 0.84, 0.78), (0.17, 0.16, 0.16)
RU_GREEN, GREATCOAT, NAP_GREY = (0.29, 0.36, 0.29), (0.56, 0.54, 0.49), (0.58, 0.57, 0.53)
STEEL, BRASS, CRIMSON = (0.62, 0.63, 0.64), (0.78, 0.64, 0.34), (0.58, 0.22, 0.20)
GUN_GREEN, LOGS, PLANK, BRICK = (0.43, 0.46, 0.33), (0.52, 0.40, 0.29), (0.56, 0.47, 0.36), (0.66, 0.34, 0.26)
LIME, ROOF_GREEN, DOME_GOLD, CANVAS = (0.88, 0.86, 0.80), (0.36, 0.50, 0.42), (0.86, 0.70, 0.34), (0.84, 0.81, 0.72)
NEEDLES, BARK = (0.22, 0.32, 0.24), (0.36, 0.29, 0.22)
SKIN_FR = (0.72, 0.60, 0.50)


def turned(mesh, yaw):
    """A mesh turned about the upright axis."""
    v, t = mesh
    c, s = math.cos(yaw), math.sin(yaw)
    return np.stack([v[:, 0] * c + v[:, 2] * s, v[:, 1], -v[:, 0] * s + v[:, 2] * c], 1), t


def moved(mesh, d):
    return mesh[0] + np.asarray(d, float), mesh[1]


# ------------------------------------------------------------------ hats

def shako(fig, colour=SHAKO, plate=BRASS, pompon=FR_WHITE, front=0.0):
    """A shako: a stiff cylinder of felt, a little wider at the top, with a peak, a brass plate and a pompon."""
    fig.extra(lathe([(0.001, 0.968), (0.066, 0.968), (0.070, 1.000), (0.076, 1.105), (0.001, 1.105)], 16, (-0.006, 0, 0)), colour, rough=0.8)
    peak = slab([(0.035, 0.974), (0.118, 0.952), (0.118, 0.944), (0.035, 0.962)], -0.058, 0.058)
    fig.extra(peak, colour, rough=0.55)
    fig.extra(slab([(0.070, 1.020), (0.084, 1.020), (0.084, 1.075), (0.070, 1.075)], -0.026, 0.026), plate, rough=0.5)
    fig.extra(lathe([(0.001, 1.105), (0.020, 1.112), (0.022, 1.132), (0.001, 1.142)], 8, (0.055 + front, 0, 0)), pompon, rough=0.9)


def bearskin(fig):
    """The Guard's tall cap of black bearskin, with a cord and a red plume on its left side."""
    fig.part(rough_up(blend([ell((-0.010, 1.040, 0), (0.080, 0.110, 0.076)), ell((-0.006, 0.975, 0), (0.072, 0.040, 0.068))], 0.03), 0.010, 55), (0.13, 0.12, 0.12), rough=0.95, mottle=0.08)
    feather((-0.03, 1.02, -0.07), (-0.04, 1.20, -0.08), 0.022, CRIMSON, fig)


def bicorne(fig, colour=SHAKO, crosswise=True, plume=None):
    """The two-cornered hat: a crescent of black felt standing up from the head, worn crosswise (its points over the
    shoulders), as Napoleon wore it."""
    arc = [(-0.150 + 0.300 * k / 12, 1.000 + 0.075 * math.sin(math.pi * k / 12) ** 0.7) for k in range(13)]
    rim = [(0.150 - 0.300 * k / 12, 0.975 + 0.012 * math.sin(math.pi * k / 12)) for k in range(13)]
    m = slab(arc + rim, -0.034, 0.034)
    if crosswise:
        m = turned(m, math.pi / 2)
    fig.extra(moved(m, (-0.008, 0, 0)), colour, rough=0.75)
    fig.part(ell((-0.004, 0.975, 0), (0.070, 0.024, 0.066)), colour, rough=0.75)
    if plume:
        fig.extra(moved(turned(slab([(-0.13, 1.03), (0.13, 1.03), (0.13, 1.045), (-0.13, 1.045)], -0.038, 0.038), math.pi / 2 if crosswise else 0), (-0.008, 0, 0)), plume, rough=0.9)


def fur_cap(fig, colour=(0.15, 0.13, 0.12), top=CRIMSON):
    """A Cossack's tall cap of black lambskin with a cloth top."""
    fig.part(rough_up(blend([ell((-0.008, 1.000, 0), (0.074, 0.075, 0.070)), ell((-0.008, 0.965, 0), (0.073, 0.03, 0.069))], 0.02), 0.008, 60), colour, rough=0.95, mottle=0.08)
    fig.part(ell((-0.010, 1.072, 0), (0.050, 0.014, 0.046)), top, rough=0.9)


def czapka(fig, colour=(0.30, 0.32, 0.46), top=CRIMSON):
    """The Polish lancer's czapka: a round crown rising to a square flat top set corner-forward."""
    fig.part(ell((-0.004, 0.985, 0), (0.070, 0.035, 0.066)), SHAKO, rough=0.7)
    fig.extra(lathe([(0.060, 1.000), (0.040, 1.070), (0.050, 1.080)], 8, (-0.006, 0, 0)), colour, rough=0.8)
    sq = slab([(-0.08, 0.0), (0.0, -0.08), (0.08, 0.0), (0.0, 0.08)], -0.012, 0.012)
    v, t = sq
    fig.extra((np.stack([v[:, 0] - 0.006, v[:, 2] + 1.090, v[:, 1]], 1), t), top, rough=0.8)


def feather(base, tip, wide, colour, fig, limb=None):
    base, tip = np.asarray(base, float), np.asarray(tip, float)
    pts = [base + (tip - base) * f for f in (0.0, 0.25, 0.65, 1.0)]
    fig.extra(tube(pts, [wide * 0.25, wide, wide * 0.8, 0.001], 5, squash=0.45), colour, rough=0.9, limb=limb)


# ------------------------------------------------------------------ what is carried

def crossbelts(fig, colour=FR_WHITE):
    """Two white belts crossed over the chest, for the cartridge box and the sabre-briquet."""
    for s in (1, -1):
        fig.extra(tube([(0.085, 0.80, s * 0.085), (0.098, 0.70, 0.0), (0.090, 0.58, -s * 0.080)], 0.010, 4, squash=0.35), colour, rough=0.8)
        fig.extra(tube([(-0.075, 0.80, s * 0.085), (-0.088, 0.70, 0.0), (-0.080, 0.58, -s * 0.080)], 0.010, 4, squash=0.35), colour, rough=0.8)


def shouldered(fig, side="left"):
    """A musket at the shoulder: the butt in the hand before the hip, the barrel up past the shoulder, the bayonet fixed."""
    h = fig.hands[side]
    s = -1 if side == "left" else 1
    butt, top = h + [-0.010, -0.090, 0.0], np.array([-0.075, 1.200, s * 0.135])
    fig.extra(tube([butt, h + [-0.016, 0.02, 0.0], top], [0.020, 0.016, 0.011], 6), WOOD, limb=fig.held[side])
    fig.extra(tube([h + [-0.02, 0.10, 0.0], top + [0.0, 0.03, 0.0]], 0.0075, 5), IRON, rough=0.45, limb=fig.held[side])
    d = (top - butt) / np.linalg.norm(top - butt)
    fig.extra(tube([top + d * 0.02, top + d * 0.26], [0.006, 0.001], 4), STEEL, rough=0.4, limb=fig.held[side])


def levelled(fig):
    """A musket at the shoulder to fire, levelled forwards over the left hand, the bayonet fixed."""
    r, l = fig.hands["right"], fig.hands["left"]
    back, muzzle = r + [-0.10, 0.06, 0.0], l + [0.40, 0.04, 0.0]
    fig.extra(tube([back, r + [0.0, 0.035, 0.0], muzzle], [0.018, 0.015, 0.010], 6), WOOD, limb=fig.held["right"])
    fig.extra(tube([r + [0.02, 0.05, 0.0], muzzle + [0.0, 0.008, 0.0]], 0.008, 6), IRON, rough=0.45, limb=fig.held["right"])
    fig.extra(tube([muzzle + [0.0, 0.008, 0.0], muzzle + [0.24, 0.008, 0.0]], [0.006, 0.001], 4), STEEL, rough=0.4, limb=fig.held["right"])
    fig.hands["muzzle"] = muzzle + [0.0, 0.008, 0.0]


def lance(fig, pennon=(CRIMSON, FR_WHITE)):
    """A lance held upright in the right hand, a pennon of two colours below its point."""
    r = fig.hands["right"]
    x, z = r[0] + 0.012, r[2] + 0.004
    fig.extra(tube([(x, -0.10, z), (x, 1.90, z)], 0.010, 5), WOOD, limb=fig.held["right"])
    fig.extra(tube([(x, 1.89, z), (x, 1.96, z), (x, 2.02, z)], [0.012, 0.016, 0.001], 6, squash=0.4), STEEL, rough=0.45, limb=fig.held["right"])
    for k, c in enumerate(pennon):
        f = slab([(x, 1.86 - 0.05 * k), (x - 0.20, 1.86 - 0.05 * k - 0.012), (x - 0.20, 1.81 - 0.05 * k - 0.012), (x, 1.81 - 0.05 * k)], z - 0.004, z + 0.004)
        fig.extra(f, c, rough=0.9, limb=fig.held["right"])


# ------------------------------------------------------------------ people

def soldier(coat, cap="shako", pose="march", trousers=FR_WHITE, gaiters=SHAKO, facings=FR_WHITE, **o):
    """A foot soldier: coat with sleeves, white breeches and black gaiters (or a Russian's white trousers), crossbelts,
    and his musket at the shoulder (march) or levelled to fire (fire)."""
    arms = dict(left="hold") if pose == "march" else dict(right="fwd", left="fwd")
    fig = person(robe=coat, sleeves=coat, hose=trousers, boots=gaiters, skin=SKIN_FR, tint=True, **arms, **o)
    crossbelts(fig, facings)
    {"shako": shako, "bearskin": bearskin}[cap](fig)
    if pose == "march":
        shouldered(fig)
    else:
        levelled(fig)
    return fig


def russian(pose="march"):
    fig = person(robe=RU_GREEN, sleeves=RU_GREEN, hose=FR_WHITE, boots=SHAKO, skin=SKIN_FR, tint=True,
                 **(dict(left="hold") if pose == "march" else dict(right="fwd", left="fwd")))
    crossbelts(fig)
    shako(fig, plate=BRASS, pompon=(0.86, 0.80, 0.40), front=0.01)
    shouldered(fig) if pose == "march" else levelled(fig)
    return fig


def rider(coat, cap, **o):
    fig = person(robe=coat, sleeves=coat, hose=FR_WHITE, boots=SHAKO, skin=SKIN_FR, ride=True, tint=True, **o)
    cap(fig)
    return fig


def mounted(fig, horse_colour=(0.42, 0.32, 0.24)):
    return horse(horse_colour).join(fig.placed((-0.05, 0.415, 0), 0.92))


def cuirassier():
    fig = person(robe=FR_BLUE, sleeves=FR_BLUE, hose=FR_WHITE, boots=SHAKO, skin=SKIN_FR, ride=True, tint=True, cuirass=STEEL, strips=None, helmet=STEEL, crest=SHAKO, sword=True)
    return mounted(fig, (0.36, 0.27, 0.20))


def lancer():
    fig = rider((0.30, 0.32, 0.46), czapka, right="hold")
    lance(fig)
    return mounted(fig, (0.46, 0.36, 0.26))


HU_SKY = (0.46, 0.58, 0.76)                           # (sky blue, as several regiments of hussars wore: green would read as Russian)


def hussar():
    """A hussar, of the light cavalry: a sky-blue coat and the shako, on a dark bay."""
    fig = rider(HU_SKY, lambda f: shako(f, pompon=CRIMSON))
    return mounted(fig, (0.30, 0.22, 0.17))


# ---- the horsemen on foot, when their horses have died: as they were dressed, walking, the lancer with his lance
def cuirassier_foot():
    return person(robe=FR_BLUE, sleeves=FR_BLUE, hose=FR_WHITE, boots=SHAKO, skin=SKIN_FR, tint=True, cuirass=STEEL, strips=None, helmet=STEEL, crest=SHAKO)


def lancer_foot():
    fig = person(robe=(0.30, 0.32, 0.46), sleeves=(0.30, 0.32, 0.46), hose=FR_WHITE, boots=SHAKO, skin=SKIN_FR, tint=True, right="hold")
    czapka(fig)
    lance(fig)
    return fig


def hussar_foot():
    fig = person(robe=HU_SKY, sleeves=HU_SKY, hose=FR_WHITE, boots=SHAKO, skin=SKIN_FR, tint=True)
    shako(fig, pompon=CRIMSON)
    return fig


def cossack():
    fig = person(robe=(0.26, 0.28, 0.36), sleeves=(0.26, 0.28, 0.36), hose=(0.26, 0.28, 0.36), boots=SHAKO, skin=SKIN_FR, ride=True, beard=True, right="hold", tint=True)
    fur_cap(fig)
    lance(fig, pennon=())
    return mounted(fig, (0.50, 0.43, 0.34))


def napoleon(ride=False):
    """Napoleon in his grey greatcoat over the green coat of the chasseurs of the Guard, white breeches, and the hat."""
    fig = person(robe=NAP_GREY, sleeves=NAP_GREY, hose=FR_WHITE, boots=SHAKO, skin=SKIN_FR, hair=(0.26, 0.21, 0.17), ride=ride,
                 right=None if ride else "hold", cloak=None if ride else NAP_GREY)
    bicorne(fig)
    return mounted(fig, (0.80, 0.79, 0.75)) if ride else fig


def ney(pose="march"):
    """Marshal Ney: his red hair, the blue coat of a marshal with gold at the collar, and a soldier's musket."""
    fig = person(robe=FR_BLUE, sleeves=FR_BLUE, hose=FR_WHITE, boots=SHAKO, skin=SKIN_FR, hair=(0.52, 0.28, 0.17), tint=False,
                 **(dict(left="hold") if pose == "march" else dict(right="fwd", left="fwd")))
    fig.part(rev([(0.79, 0.070, 0.100), (0.83, 0.060, 0.080)]), GOLD, rough=0.5)              # the gold at the collar
    fig.part(rev([(0.555, 0.082, 0.106), (0.600, 0.082, 0.106)]), (0.86, 0.72, 0.40), rough=0.6)   # the sash
    bicorne(fig, plume=FR_WHITE)
    shouldered(fig) if pose == "march" else levelled(fig)
    return fig


def pontonnier():
    """One of General Eblé's pontonniers, bare-headed in his shirt, who stood in the river to build the bridges: his
    arms raised to hold a beam."""
    fig = person(robe=FR_BLUE, sleeves=FR_WHITE, hose=FR_BLUE, skin=SKIN_FR, right="high", left="high", tint=True)
    r, l = fig.hands["right"], fig.hands["left"]
    fig.extra(tube([r + [0.0, 0.03, 0.12], l + [0.0, 0.03, -0.12]], 0.028, 6), WOOD, rough=0.9)
    return fig


# ------------------------------------------------------------------ guns, wagons and the sleigh

def wheel(c, r, rim, half):
    c = np.asarray(c, float)

    def f(p):
        rr = np.hypot(p[:, 0] - c[0], p[:, 1] - c[1])
        tyre = np.maximum(np.abs(rr - r + rim) - rim, np.abs(p[:, 2] - c[2]) - half)
        hub = np.maximum(rr - 0.035, np.abs(p[:, 2] - c[2]) - half * 1.6)
        spokes = np.maximum(np.minimum(np.abs(p[:, 0] - c[0]), np.abs(p[:, 1] - c[1])) - 0.012, np.maximum(rr - r, np.abs(p[:, 2] - c[2]) - half * 0.8))
        return np.minimum(np.minimum(tyre, hub), spokes)
    return f


def torus_x(c, big, small):
    c = np.asarray(c, float)
    return lambda p: np.hypot(np.hypot(p[:, 1] - c[1], p[:, 2] - c[2]) - big, p[:, 0] - c[0]) - small


def field_gun():
    """A twelve-pounder of the Gribeauval system: a bronze barrel on a carriage painted olive green, two tall wheels and
    the trail on the ground behind. Its muzzle towards +x; about 0.6 high."""
    fig = Fig()
    fig.part(blend([box((-0.02, 0.26, 0), (0.24, 0.045, 0.075), 0.015), cap((-0.20, 0.24, 0), (-0.62, 0.03, 0), 0.055, 0.045)], 0.02), GUN_GREEN, rough=0.85, mottle=0.08)
    fig.part(blend([cap((-0.24, 0.36, 0), (0.50, 0.39, 0), 0.075, 0.050), ell((-0.27, 0.36, 0), (0.06, 0.07, 0.07)), torus_x((0.48, 0.39, 0), 0.055, 0.013)], 0.01), BRONZE, rough=0.5, mottle=0.03)
    for s in (1, -1):
        fig.part(wheel((0.0, 0.25, s * 0.15), 0.25, 0.022, 0.022), GUN_GREEN, rough=0.85)
    return fig


def wagon():
    """A covered wagon of the train: a box on four wheels and a hood of canvas on hoops. 1 long, its shafts to +x."""
    fig = Fig()
    fig.part(box((0.0, 0.32, 0), (0.40, 0.08, 0.17), 0.01), WOOD, rough=0.9, mottle=0.1)
    hood = lambda p: np.maximum(np.maximum(np.abs(np.hypot(p[:, 1] - 0.40, p[:, 2]) - 0.19) - 0.012, np.abs(p[:, 0]) - 0.40), 0.40 - p[:, 1])
    fig.part(hood, CANVAS, rough=0.95, mottle=0.08)
    for x, r in ((0.27, 0.17), (-0.27, 0.21)):
        for s in (1, -1):
            fig.part(wheel((x, r, s * 0.20), r, 0.02, 0.018), WOOD, rough=0.9)
    fig.extra(tube([(0.40, 0.24, 0.07), (0.78, 0.30, 0.07)], 0.012, 4), WOOD)
    fig.extra(tube([(0.40, 0.24, -0.07), (0.78, 0.30, -0.07)], 0.012, 4), WOOD)
    return fig


def sleigh():
    """Napoleon's closed sleigh, on which he left the army at Smorgon: a dark green body with a window, on runners that
    curl up at the front, drawn by one horse with a postilion on its back. Faces +x."""
    body = Fig()
    body.part(blend([box((-0.45, 0.42, 0), (0.30, 0.20, 0.20), 0.05), box((-0.18, 0.36, 0), (0.06, 0.12, 0.19), 0.03)], 0.03), (0.22, 0.30, 0.25), rough=0.6, mottle=0.04)
    body.part(box((-0.47, 0.50, 0), (0.12, 0.06, 0.205)), (0.30, 0.32, 0.33), rough=0.2)
    for s in (1, -1):
        run = [(-0.80, 0.07, s * 0.17), (-0.40, 0.04, s * 0.17), (-0.05, 0.04, s * 0.17), (0.08, 0.12, s * 0.17), (0.06, 0.24, s * 0.17)]
        body.extra(tube(run, 0.016, 5), IRON, rough=0.5)
        for x in (-0.70, -0.25):
            body.extra(tube([(x, 0.05, s * 0.17), (x, 0.24, s * 0.17)], 0.014, 4), WOOD)
        body.extra(tube([(0.05, 0.24, s * 0.12), (0.62, 0.66, s * 0.12)], 0.012, 4), WOOD)
    post = person(robe=(0.36, 0.42, 0.30), sleeves=(0.36, 0.42, 0.30), hose=FR_WHITE, boots=SHAKO, skin=SKIN_FR, ride=True, tint=True)
    bicorne(post, crosswise=False)
    return horse((0.36, 0.27, 0.20)).join(post.placed((-0.05, 0.415, 0), 0.92)).join(body.placed((-0.25, 0, 0)))


# ------------------------------------------------------------------ buildings (1 long, their door to +x, on a footing)

def footing(fig, hx, hz, top=0.04, deep=0.22, colour=(0.56, 0.52, 0.46)):
    fig.part(box((0, top - (top + deep) / 2, 0), (hx + 0.025, (top + deep) / 2, hz + 0.025), 0.008), colour, rough=0.95, mottle=0.14)


def gable(hx, hz, y0, rise, over=0.04):
    """A roof of two slopes, its ridge along x."""
    return lambda p: np.maximum.reduce([np.abs(p[:, 0]) - hx - over, y0 - p[:, 1], (p[:, 1] - y0 - rise) + rise * np.abs(p[:, 2]) / (hz + over), -(p[:, 1] - y0 - rise) - rise * np.abs(p[:, 2]) / (hz + over) - 0.03])


def izba(long=1.0, deep=0.62, high=0.30):
    """A peasant's house of logs laid one on another, the ends crossing at the corners, under a steep roof of boards;
    a little window under the gable. Its gable end to +x."""
    fig = Fig()
    hx, hz = long / 2, deep / 2
    footing(fig, hx, hz, top=0.02, deep=0.2)
    logs = lambda p: box((0, 0.02 + high / 2, 0), (hx, high / 2, hz), 0.01)(p) - 0.010 * np.abs(np.sin((p[:, 1] - 0.02) / 0.05 * math.pi))
    corners = blend([cap((s1 * hx, 0.02, s2 * hz), (s1 * hx, 0.02 + high, s2 * hz), 0.03) for s1 in (1, -1) for s2 in (1, -1)], 0.001)
    fig.part(less(blend([logs, corners], 0.005), box((hx, 0.02 + high * 0.6, 0), (0.03, 0.05, 0.06))), LOGS, rough=0.95, mottle=0.16)
    fig.part(box((hx - 0.02, 0.02 + high * 0.6, 0), (0.01, 0.05, 0.06)), (0.18, 0.17, 0.16), rough=0.3)
    fig.part(rough_up(gable(hx, hz, 0.02 + high, deep * 0.55), 0.004, 40), PLANK, rough=0.95, mottle=0.12)
    return fig


def church(dome=ROOF_GREEN, tall=1.0):
    """A village church: a whitewashed cube, a drum and an onion dome with its cross, and a lower range to the west
    (-x) under a green roof. 1 long."""
    fig = Fig()
    footing(fig, 0.5, 0.25, top=0.02)
    fig.part(box((0.14, 0.02 + 0.22 * tall, 0), (0.22, 0.22 * tall, 0.22), 0.01), LIME, rough=0.9, mottle=0.06)
    fig.part(box((-0.28, 0.02 + 0.13, 0), (0.20, 0.13, 0.16), 0.01), LIME, rough=0.9, mottle=0.06)
    west = gable(0.20, 0.16, 0.28, 0.09)
    fig.part(lambda p: west(p - np.array([-0.28, 0.0, 0.0])), dome, rough=0.8, mottle=0.06)
    top = 0.02 + 0.44 * tall
    fig.part(cap((0.14, top - 0.01, 0), (0.14, top + 0.15, 0), 0.11), LIME, rough=0.9, mottle=0.05)
    fig.extra(lathe([(0.001, top + 0.13), (0.13, top + 0.16), (0.16, top + 0.24), (0.12, top + 0.34), (0.04, top + 0.42), (0.012, top + 0.47), (0.001, top + 0.48)], 16, (0.14, 0, 0)), dome, rough=0.6)
    fig.extra(tube([(0.14, top + 0.46, 0), (0.14, top + 0.62, 0)], 0.008, 4), GOLD, rough=0.5)
    fig.extra(tube([(0.14, top + 0.57, -0.04), (0.14, top + 0.57, 0.04)], 0.007, 4), GOLD, rough=0.5)
    return fig


def cathedral():
    """A cathedral of the Kremlin: a tall white cube under five gold onion domes. 1 across."""
    fig = Fig()
    footing(fig, 0.42, 0.42, top=0.02)
    fig.part(box((0, 0.02 + 0.30, 0), (0.40, 0.30, 0.40), 0.01), LIME, rough=0.9, mottle=0.05)
    for x, z, big in ((0, 0, 1.0), (0.22, 0.22, 0.7), (0.22, -0.22, 0.7), (-0.22, 0.22, 0.7), (-0.22, -0.22, 0.7)):
        y = 0.62
        fig.part(cap((x, y, z), (x, y + 0.16 * big, z), 0.09 * big), LIME, rough=0.9, mottle=0.05)
        fig.extra(lathe([(0.001, y + 0.14 * big), (0.10 * big, y + 0.17 * big), (0.13 * big, y + 0.25 * big), (0.09 * big, y + 0.35 * big), (0.012, y + 0.44 * big), (0.001, y + 0.45 * big)], 16, (x, 0, z)), DOME_GOLD, rough=0.35, glow=0.05)
        fig.extra(tube([(x, y + 0.43 * big, z), (x, y + 0.56 * big, z)], 0.008, 4), GOLD, rough=0.5)
    return fig


def bell_tower():
    """Ivan the Great's bell tower in the Kremlin: white octagons one on another, a gold dome on top. 1.6 high."""
    fig = Fig()
    footing(fig, 0.2, 0.2, top=0.02)
    fig.extra(lathe([(0.19, 0.0), (0.19, 0.45), (0.16, 0.46), (0.16, 0.85), (0.13, 0.86), (0.13, 1.18), (0.10, 1.19), (0.10, 1.32), (0.001, 1.33)], 8), LIME, rough=0.9)
    fig.extra(lathe([(0.001, 1.30), (0.11, 1.33), (0.12, 1.40), (0.06, 1.50), (0.01, 1.56), (0.001, 1.57)], 16), DOME_GOLD, rough=0.35, glow=0.05)
    fig.extra(tube([(0, 1.55, 0), (0, 1.70, 0)], 0.01, 4), GOLD, rough=0.5)
    return fig


def kremlin_wall():
    """A length of the Kremlin's wall of red brick, 1 long (along x), with its walk and the swallowtail merlons."""
    fig = Fig()
    footing(fig, 0.5, 0.06, top=0.0, deep=0.2, colour=BRICK)
    fig.part(box((0, 0.17, 0), (0.5, 0.17, 0.055), 0.006), BRICK, rough=0.9, mottle=0.10)
    for k in range(8):
        x = -0.4375 + k * 0.125
        fig.part(less(box((x, 0.37, 0), (0.035, 0.035, 0.035), 0.002), lambda p, x=x: np.maximum(np.abs(p[:, 0] - x) - 0.012 + (0.40 - p[:, 1]) * 0.6, 0.38 - p[:, 1])), BRICK, rough=0.9, mottle=0.08)
    return fig


def kremlin_tower():
    """A tower of the Kremlin: a square of red brick, a narrower stage on it, and a tall tented roof of green tiles."""
    fig = Fig()
    footing(fig, 0.16, 0.16, top=0.0, colour=BRICK)
    fig.part(box((0, 0.27, 0), (0.15, 0.27, 0.15), 0.006), BRICK, rough=0.9, mottle=0.10)
    fig.part(box((0, 0.64, 0), (0.11, 0.10, 0.11), 0.006), BRICK, rough=0.9, mottle=0.10)
    fig.part(lambda p: np.maximum(np.maximum(np.abs(p[:, 0]), np.abs(p[:, 2])) - 0.12 * (1.0 - (p[:, 1] - 0.74) / 0.52), np.maximum(0.74 - p[:, 1], p[:, 1] - 1.26)) * 0.7, ROOF_GREEN, rough=0.7, mottle=0.06)
    fig.extra(tube([(0, 1.24, 0), (0, 1.36, 0)], 0.012, 4), GOLD, rough=0.5)
    return fig


def town_house(colour=(0.84, 0.74, 0.54), roof=ROOF_GREEN):
    """A house of stone in Moscow, plastered and painted, with a hipped roof of green-painted iron and a portico of four
    columns on its +x face. 1 long."""
    fig = Fig()
    footing(fig, 0.5, 0.32, top=0.03)
    fig.part(box((0, 0.03 + 0.17, 0), (0.48, 0.17, 0.30), 0.008), colour, rough=0.9, mottle=0.06)
    fig.part(lambda p: np.maximum.reduce([np.abs(p[:, 0]) - 0.50 + (p[:, 1] - 0.37) * 0.8, np.abs(p[:, 2]) - 0.32 + (p[:, 1] - 0.37) * 1.6, 0.37 - p[:, 1], p[:, 1] - 0.52]), roof, rough=0.7, mottle=0.05)
    for k in range(4):
        z = -0.15 + 0.10 * k
        fig.part(cap((0.53, 0.03, z), (0.53, 0.33, z), 0.020), LIME, rough=0.8)
    fig.part(lambda p: np.maximum.reduce([np.abs(p[:, 2]) - 0.20 + (p[:, 1] - 0.33) * 2.0, np.abs(p[:, 0] - 0.52) - 0.05, 0.33 - p[:, 1], p[:, 1] - 0.43]), LIME, rough=0.8)
    return fig


def redoubt():
    """An earthwork for guns, thrown up in a night: a bank of earth in the shape of an open V towards the enemy (+x), a
    ditch before it, and two gaps in the bank for the guns' muzzles. 1 across."""
    fig = Fig()
    def bank(p):
        x, y, z = p[:, 0], p[:, 1], np.abs(p[:, 2])
        d = np.abs((x - 0.18) + 0.75 * z) / 1.25                    # from the line of each face
        along = np.maximum(-z, z - 0.48)
        prof = np.maximum(d - 0.075 + 0.6 * np.maximum(y, 0) - 0.12 * 0, np.maximum(along, -y - 0.2))
        return np.maximum(prof * 0.8, y - 0.13)
    gaps = blend([box((0.08, 0.12, s * 0.14), (0.12, 0.06, 0.028)) for s in (1, -1)], 0.001)
    fig.part(rough_up(less(bank, gaps), 0.012, 14), (0.52, 0.44, 0.33), rough=0.98, mottle=0.18)
    return fig


def pontoon():
    """One bay of a bridge of boats: a boat lying across the bridge's way and the deck of planks over it, 1 long (x)."""
    fig = Fig()
    hull = ell((0.0, 0.035, 0), (0.12, 0.075, 0.34))
    fig.part(less(below(hull, 0.075), ell((0.0, 0.10, 0), (0.095, 0.07, 0.31))), WOOD, rough=0.9, mottle=0.12)
    fig.part(box((0.0, 0.085, 0), (0.5, 0.012, 0.20), 0.003), PLANK, rough=0.95, mottle=0.14)
    for s in (1, -1):
        fig.extra(tube([(-0.5, 0.13, s * 0.19), (0.5, 0.13, s * 0.19)], 0.008, 4), WOOD)
    return fig


def trestle():
    """One bay of the trestle bridges at the Berezina: a deck of planks and beams on two trestles whose legs stand in the
    river bed. The deck is 0.35 above y = 0 (the water); the legs go down to -0.4. 1 long (x)."""
    fig = Fig()
    fig.part(box((0.0, 0.35, 0), (0.5, 0.014, 0.18), 0.003), PLANK, rough=0.95, mottle=0.14)
    for x in (-0.5, 0.0):
        fig.extra(tube([(x, 0.34, -0.20), (x, 0.34, 0.20)], 0.018, 5), WOOD)
        for s in (1, -1):
            fig.extra(tube([(x, 0.34, s * 0.16), (x, -0.40, s * 0.22)], 0.016, 5), WOOD)
    return fig


def tent():
    """A soldier's tent of white canvas on a ridge pole, its door to +x. 1 long."""
    fig = Fig()
    fig.part(lambda p: np.maximum.reduce([np.abs(p[:, 0]) - 0.45, -p[:, 1], (p[:, 1] - 0.42) + 0.42 * np.abs(p[:, 2]) / 0.30]), CANVAS, rough=0.95, mottle=0.08)
    return fig


def fir(seed=0):
    """A spruce about 1.3 high: a straight trunk and tiers of dark branches narrowing to a point."""
    fig = Fig()
    rng = np.random.default_rng(seed)
    fig.part(cap((0, -0.05, 0), (0, 0.35, 0), 0.04, 0.03), BARK, rough=0.95, mottle=0.1)
    tiers = []
    for k in range(5):
        y = 0.18 + 0.20 * k
        r = 0.30 * (1 - k / 5.5) + rng.uniform(-0.02, 0.02)
        tiers.append(lambda p, y=y, r=r: np.maximum(np.hypot(p[:, 0], p[:, 2]) - r * (1 - (p[:, 1] - y) / 0.36), np.maximum(y - p[:, 1], p[:, 1] - y - 0.36)) * 0.75)
    fig.part(rough_up(blend(tiers, 0.03), 0.02, 18, seed), NEEDLES, rough=0.95, mottle=0.16)
    return fig


def birch(seed=0):
    """A birch: a slender white trunk and a light, loose crown. About 1.2 high."""
    fig = Fig()
    rng = np.random.default_rng(seed)
    fig.part(cap((0, -0.05, 0), (0.02, 0.75, 0), 0.035, 0.018), (0.86, 0.84, 0.78), rough=0.8, mottle=0.25)
    clumps = [ell((0.02, 0.85, 0.0), (0.20, 0.25, 0.20))] + [ell((rng.uniform(-0.15, 0.15), rng.uniform(0.65, 1.0), rng.uniform(-0.15, 0.15)), (0.11, 0.12, 0.11)) for _ in range(5)]
    fig.part(rough_up(blend(clumps, 0.05), 0.03, 14, seed), (0.46, 0.52, 0.32), rough=0.95, mottle=0.18)
    return fig


# ------------------------------------------------------------------ the cast

def cast():
    # The many are cut coarser than the few: a man of the line or a horse is seldom more than a finger tall on the
    # screen and stands with four hundred others, each drawn three times a picture (seen, its shadow, what it covers);
    # Napoleon and Ney, once each and seen closest, keep the fine grid.
    tinted, mounted, one = dict(h=0.029), dict(h=0.033), dict(h=0.019)
    out = {
        "fusilier": (soldier(FR_BLUE), tinted),
        "fusilier_fire": (soldier(FR_BLUE, pose="fire"), tinted),
        "grenadier": (soldier(FR_BLUE, cap="bearskin"), tinted),
        "russian": (russian(), tinted),
        "russian_fire": (russian("fire"), tinted),
        "ney": (ney(), one),
        "ney_fire": (ney("fire"), one),
        "napoleon": (napoleon(), one),
        "pontonnier": (pontonnier(), tinted),
        "napoleon_horse": (napoleon(ride=True), dict(h=0.022)),
        "cuirassier": (cuirassier(), mounted),
        "lancer": (lancer(), mounted),
        "hussar": (hussar(), mounted),
        "cuirassier_foot": (cuirassier_foot(), tinted),
        "lancer_foot": (lancer_foot(), tinted),
        "hussar_foot": (hussar_foot(), tinted),
        "cossack": (cossack(), mounted),
        "horse": (horse((0.42, 0.32, 0.24)), mounted),
        "grey_horse": (horse((0.80, 0.79, 0.75)), mounted),
        "gun": (field_gun(), dict(h=0.016)),
        "wagon": (wagon(), dict(h=0.018)),
        "sleigh": (sleigh(), dict(h=0.022)),
        "izba": (izba(), dict(h=0.030)),
        "church": (church(), dict(h=0.028)),
        "cathedral": (cathedral(), dict(h=0.026)),
        "bell_tower": (bell_tower(), dict(h=0.026)),
        "kremlin_wall": (kremlin_wall(), dict(h=0.012)),
        "kremlin_tower": (kremlin_tower(), dict(h=0.020)),
        "town_house": (town_house(), dict(h=0.028)),
        "redoubt": (redoubt(), dict(h=0.016)),
        "pontoon": (pontoon(), dict(h=0.012)),
        "trestle": (trestle(), dict(h=0.012, ground=False)),
        "tent": (tent(), dict(h=0.022)),
        "fir": (fir(3), dict(h=0.026)),
        "birch": (birch(5), dict(h=0.026)),
    }
    return out
