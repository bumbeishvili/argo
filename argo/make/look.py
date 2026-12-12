"""How the Argo's map looks. Every dial starts as tools/lookbase.py has it; the cameras for stills are this map's own.

Change a number here and rerun build_scene.py. For a one-off try, leave this file alone and pass
`--set NAME=VALUE` to build_scene.py instead.
"""
from lookbase import *  # noqa: F401,F403

# name -> camera recipe
#   target lon/lat   what the camera looks at
#   width_km         for top-down views: ground distance across the frame
#   dist             for angled views: metres from the target (the sheet is ~2.2 m wide)
#   pitch            degrees above the sheet the camera sits (90 = straight down)
#   heading          compass bearing the camera looks TOWARDS
#   lens, fstop      focal length in mm; fstop None = everything sharp
#   ship             how far along her road the Argo is, 0..1 (left out = no ship in the picture)
#   route            True = print the whole road on the sheet
VIEWS = {
    "voyage": dict(lon=34.45, lat=41.72, width_km=2160, pitch=90, heading=0, lens=85, fstop=None, aspect=2.24, route=True, ship=0.55),
    "georgia": dict(lon=43.15, lat=42.22, width_km=760, pitch=90, heading=0, lens=85, fstop=None, aspect=16 / 9, route=True, ship=1.0),
    "straits": dict(dist=0.50, pitch=38, heading=24, lens=55, fstop=2.8, aspect=4 / 5, route=True, ship=0.325),
    "pontus": dict(dist=0.52, pitch=41, heading=8, lens=55, fstop=2.8, aspect=4 / 5, route=True, ship=0.62),
    "colchis": dict(dist=0.50, pitch=40, heading=44, lens=55, fstop=2.8, aspect=4 / 5, route=True, ship=0.985),
}
