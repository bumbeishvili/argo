"""The ground this story's map covers, and what is particular to it.

Changing REGION or ZOOM means building everything again, from fetch_data.py.
"""
import math


def isle(lon, lat, km):
    """A small round island, `km` across, as a ring of lon, lat."""
    r = km / 2.0 / 111.0
    return [(lon + r * math.cos(a) / math.cos(math.radians(lat)), lat + r * math.sin(a)) for a in (i * math.pi / 8 for i in range(16))]


# The slab that gets modelled (lon west, lat south, lon east, lat north): the Gulf of Mexico from the
# western end of Cuba to the Mexican plateau, with Yucatan between. Cortes's road crosses it from east to
# west. Like the Argo's sheet it is about two thirds as tall as it is wide, so that a window can hold the
# whole road without looking past the sheet's edge.
REGION = (-101.0, 14.0, -82.0, 26.0)
ZOOM = 10  # of the elevation tiles: about 145 m per pixel here. The march ends among high volcanoes, close together
GRATICULE_DEG = 2  # a line of longitude and of latitude every so many degrees
REF_LAT = 20.2  # the latitude at which the sheet's scale is true (Mercator stretches towards the pole)
TEX_SCALE = 1.16  # pixels of the printed sheet per elevation pixel: the sheet comes out as wide as the Argo's
WEB_STEP = 6  # the page's ground mesh uses every sixth elevation pixel (about 860 m)

SUBJECT = "MEX"  # the country printed in elevation colours (Natural Earth's ADM0_A3); the others are dark ink
# Elevation tints, metres -> sRGB. The road climbs onto a plateau 2,000 to 2,500 m high, and most of the story happens
# there, so the plateau keeps the pale tints of open country and only the mountains above it turn dark.
RAMP = [
    (0, (156, 160, 120)), (150, (168, 168, 124)), (400, (184, 177, 129)), (800, (190, 176, 128)), (1300, (194, 178, 130)),
    (1900, (192, 174, 128)), (2300, (188, 168, 122)), (2700, (176, 152, 110)), (3200, (156, 128, 94)), (3800, (132, 104, 78)),
    (4500, (108, 84, 64)), (5700, (92, 72, 58)),
]
ROADS = None  # no modern roads on this sheet
RIVERS = ("ne_10m_rivers_lake_centerlines", "ne_10m_rivers_north_america")  # Natural Earth river sets to draw

# The lakes of the Valley of Mexico, drained since the 17th century, put back as they were in 1519. The shore
# follows the ground: inside the outline, every place lower than `below_m` (the old lake floor, as the elevation
# data has it today) is water, and so is all of each `water` ring; the water is levelled at `level_m` less a
# little, so the shore shows in the light. Islands and causeways are kept dry. The island city of Tenochtitlan and Tlatelolco is drawn from the plans of the 1520s;
# its causeways run to Iztapalapa (with a branch to Coyoacan), Tlacopan and Tepeyac. Cuitlahuac's causeway
# crosses the southern lake, and Cortes came that way.
LAKES = [
    dict(name="Texcoco", level_m=2240.0, below_m=2243.0, causeway_km=0.8,
         # the bay round the island city, which today's ground no longer shows as low: water whatever its height
         water=[[(-99.186, 19.400), (-99.181, 19.430), (-99.183, 19.455), (-99.170, 19.480), (-99.122, 19.482), (-99.100, 19.470),
                 (-99.098, 19.400), (-99.118, 19.374), (-99.160, 19.368)]],
         outline=[(-99.25, 19.60), (-99.12, 19.625), (-99.05, 19.60), (-98.97, 19.64), (-98.86, 19.64), (-98.83, 19.55),
                  (-98.85, 19.45), (-98.83, 19.32), (-98.82, 19.24), (-98.90, 19.18), (-99.05, 19.19), (-99.14, 19.22),
                  (-99.20, 19.30), (-99.22, 19.40), (-99.24, 19.50)],
         islands=[[(-99.155, 19.418), (-99.118, 19.418), (-99.110, 19.438), (-99.120, 19.462), (-99.142, 19.466), (-99.158, 19.448)],
                  isle(-99.005, 19.285, 1.6)],                                                               # Cuitlahuac
         causeways=[[(-99.133, 19.420), (-99.135, 19.390), (-99.123, 19.365), (-99.090, 19.357)],   # to Iztapalapa
                    [(-99.135, 19.390), (-99.160, 19.352)],                                         # to Coyoacan
                    [(-99.155, 19.440), (-99.188, 19.458)],                                         # to Tlacopan
                    [(-99.131, 19.463), (-99.118, 19.487)],                                         # to Tepeyac
                    [(-99.020, 19.222), (-99.005, 19.285), (-99.000, 19.318)]]),                    # Cuitlahuac's
    # the northern lakes, Xaltocan and Zumpango, lay a few metres higher
    dict(name="Xaltocan", level_m=2244.0, below_m=2249.0, causeway_km=0.8,
         outline=[(-99.22, 19.86), (-98.98, 19.86), (-98.94, 19.74), (-98.97, 19.645), (-99.05, 19.605), (-99.12, 19.64),
                  (-99.20, 19.70), (-99.24, 19.78)],
         islands=[isle(-99.045, 19.715, 1.8)]),                                                                 # Xaltocan
]
