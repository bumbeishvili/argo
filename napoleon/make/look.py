"""How the map of Napoleon's march looks. Every dial starts as tools/lookbase.py has it, the Argo's light. The plain
is low, so its relief is raised twice as much as on the other sheets; the shade pattern's seed and the cameras for
stills are this map's own.
"""
from lookbase import *  # noqa: F401,F403

EXAG = 12.0  # vertical exaggeration: the plain rises only 100 to 300 m, and at 6 it would read as flat paper
GOBO_SEED = (5.1, 2.7, 0.0)  # slide the pattern about: any numbers

# name -> camera recipe, as in argo/make/look.py
VIEWS = {
    "voyage": dict(lon=30.7, lat=54.6, width_km=1400, pitch=90, heading=0, lens=85, fstop=None, aspect=1.6, route=True),
}
