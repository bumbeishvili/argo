"""Every dial that decides how the map looks: relief, paper, light, shade pattern, cameras.

Change a number here and rerun build_scene.py. For a one-off try, leave this file alone and pass
`--set NAME=VALUE` to build_scene.py instead.
"""

EXAG = 6.0  # vertical exaggeration of the relief
PAPER_TOOTH = 0.0026  # depth of the paper grain in metres; 0 = perfectly smooth sheet
PAPER_GRAIN = 300.0  # fineness of the grain (bigger = finer)
PAPER_MOTTLE = 0.035  # faint cloudiness in the paper colour (0.035 = +-3.5 %)
LABEL_LIFT = 0.0003  # metres the lettering floats clear of the ground, so the two never fight
SUN_AZIMUTH = 115.0  # compass bearing the light comes FROM (270 = west, 360 = north)
SUN_ELEVATION = 15.0  # degrees above the sheet
SUN_SIZE = 1.6  # angular diameter in degrees: sharpness of the terrain shadows
SUN_STRENGTH = 9.0
SUN_COLOUR = (1.0, 0.965, 0.915)
SKY_COLOUR = (1.0, 0.97, 0.94)  # fill light: what the shadows are lit by
SKY_STRENGTH = 0.50
GOBO_HEIGHT = 0.9  # metres above the sheet; higher = softer pools
GOBO_SCALE = 1.6  # size of the pools (bigger number = smaller pools)
GOBO_ANGLE = 28.0  # the pools are streaks; this is the way they run (0 = east-west, negative = down to the east)
GOBO_STRETCH = 3.0  # how much longer than wide the streaks are
GOBO_SEED = (2.45, 8.2, 0.0)  # slide the pattern about: any numbers
GOBO_POOL = 0.0  # how strongly the middle of the sheet is kept in the light (0 = pure chance)
GOBO_DARK = 0.03  # how much sun the card's solid parts still let through
GOBO_CUT = (0.41, 0.55)  # where the pattern turns from shade to light; lower = more light
EXPOSURE = -0.6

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
