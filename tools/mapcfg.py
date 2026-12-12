"""Shared geometry of the map: the region, the projection, and where files live.

The region and its scale are the story's own (<story>/make/region.py); see story.py for how a story is chosen.
Everything is in Web Mercator, the projection the elevation tiles already come in. Over a dozen degrees
of latitude the scale changes by about 20 % from bottom to top, which the eye hardly catches.
"""
import math

import story
from story import BUILD, DATA, RENDERS, ROOT, WEB  # noqa: F401 - handed on to the tools

import region as R  # noqa: E402 - the story's own, found once story is imported

REGION = R.REGION
ZOOM = R.ZOOM
GRATICULE_DEG = R.GRATICULE_DEG
REF_LAT = R.REF_LAT
SUBJECT = R.SUBJECT
STRAITS = getattr(R, "STRAITS", [])
LAKES = getattr(R, "LAKES", [])  # waters that are not in Natural Earth (see build_maps.put_lakes)
RIVERS = getattr(R, "RIVERS", ("ne_10m_rivers_lake_centerlines",))
ROADS = getattr(R, "ROADS", None)
TILE = 256

# The tools were tuned on elevation tiles of zoom 9. A story on finer tiles has FINE times as many pixels to
# the kilometre, and every size that is given in pixels of ground is multiplied by it.
FINE = 2 ** (ZOOM - 9)
TEX_SCALE = getattr(R, "TEX_SCALE", 1.68)  # pixels of the printed sheet per elevation pixel
WEB_STEP = getattr(R, "WEB_STEP", 4 * FINE)  # the page's ground mesh uses every so many elevation pixels (about 900 m)

# Scene scale: the map is modelled as a tabletop object, 1 Blender metre = 1000 km on the ground,
# so the whole sheet is about 2.2 m wide and a real lens gives real close-up blur.
KM_PER_UNIT = 1000.0


def merc_x(lon, z=ZOOM):
    """Longitude -> global pixel x at zoom z."""
    return (lon + 180.0) / 360.0 * (TILE << z)


def merc_y(lat, z=ZOOM):
    """Latitude -> global pixel y at zoom z (grows southwards)."""
    s = math.asinh(math.tan(math.radians(lat)))
    return (1.0 - s / math.pi) / 2.0 * (TILE << z)


def tile_range(z=ZOOM):
    w, s, e, n = REGION
    x0 = int(merc_x(w, z) // TILE)
    x1 = int(merc_x(e, z) // TILE)
    y0 = int(merc_y(n, z) // TILE)
    y1 = int(merc_y(s, z) // TILE)
    return x0, x1, y0, y1


def pixel_origin(z=ZOOM):
    """Global pixel of the top-left corner of the stitched elevation image."""
    x0, _, y0, _ = tile_range(z)
    return x0 * TILE, y0 * TILE


def dem_size(z=ZOOM):
    x0, x1, y0, y1 = tile_range(z)
    return (x1 - x0 + 1) * TILE, (y1 - y0 + 1) * TILE


def lonlat_to_px(lon, lat, z=ZOOM):
    """Longitude/latitude -> pixel in the stitched elevation image (float)."""
    ox, oy = pixel_origin(z)
    return merc_x(lon, z) - ox, merc_y(lat, z) - oy


def metres_per_px(z=ZOOM):
    return 40075016.686 * math.cos(math.radians(REF_LAT)) / (TILE << z)


def units_per_px(z=ZOOM):
    return metres_per_px(z) / 1000.0 / KM_PER_UNIT
