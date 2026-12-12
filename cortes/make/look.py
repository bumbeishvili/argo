"""How the map of Cortés's road looks. Every dial starts as tools/lookbase.py has it, the Argo's light; the
shade pattern's seed and the cameras for stills are this map's own.
"""
from lookbase import *  # noqa: F401,F403

GOBO_SEED = (2.45, 8.2, 0.0)  # slide the pattern about: any numbers

# name -> camera recipe, as in argo/make/look.py
VIEWS = {
    "voyage": dict(lon=-91.45, lat=20.6, width_km=1960, pitch=90, heading=0, lens=85, fstop=None, aspect=1.5, route=True),
    "valley": dict(lon=-98.75, lat=19.25, width_km=260, pitch=90, heading=0, lens=85, fstop=None, aspect=16 / 9, route=True),
}
