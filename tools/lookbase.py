"""The dials every map shares: relief, paper, light, shade pattern. A story's own look.py (in <story>/make/) starts
from these and changes what it needs, and adds the cameras for its stills.

Change a number and rerun build_scene.py. For a one-off try, pass `--set NAME=VALUE` to build_scene.py instead.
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
