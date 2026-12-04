"""Shared geometry of the map: the region, the projection, and where files live.

Everything is in Web Mercator, the projection the elevation tiles already come in.
Over 34-47 N the scale changes by about 20 % from bottom to top, which the eye hardly catches.
"""
import math
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
BUILD = os.path.join(ROOT, "build")
RENDERS = os.path.join(ROOT, "renders")

# The slab that gets modelled (lon west, lat south, lon east, lat north): the whole of the Argo's road,
# from Thessaly in Greece across the Aegean, the straits and the Black Sea to Georgia. It reaches well
# north and south of the road on purpose: the sheet has to be about two thirds as tall as it is wide,
# so that a window can hold the whole road from side to side without looking past the sheet's edge.
REGION = (21.2, 34.4, 47.6, 47.4)
ZOOM = 9
TILE = 256
GRATICULE_DEG = 2  # a line of longitude and of latitude every so many degrees

# Scene scale: the map is modelled as a tabletop object, 1 Blender metre = 1000 km on the ground,
# so the whole sheet is about 2.2 m wide and a real lens gives real close-up blur.
REF_LAT = 42.2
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
