"""The ground this story's map covers, and what is particular to it.

Changing REGION or ZOOM means building everything again, from fetch_data.py.
"""

# The slab that gets modelled (lon west, lat south, lon east, lat north): the plain from the Niemen to Moscow, with
# the Baltic in its north-west corner. Like the other sheets it is about two thirds as tall as it is wide, so that a
# window can hold the whole road from side to side without looking past the sheet's edge. Its southern part holds
# the graph of the cold that Minard drew under his chart, and its northern part his title.
REGION = (20.5, 50.6, 41.0, 58.0)
ZOOM = 9  # of the elevation tiles: about 175 m per pixel here
GRATICULE_DEG = 2  # a line of longitude and of latitude every so many degrees
REF_LAT = 55.0  # the latitude at which the sheet's scale is true (Mercator stretches towards the pole)

# The countries the road crosses are printed in elevation colours (Natural Earth's ADM0_A3); the others are dark ink
SUBJECT = ("LTU", "BLR", "RUS")
# Elevation tints, metres -> sRGB. The plain is low, 100 to 300 m, so the tints change over that range: the river
# valleys green-olive, the uplands round Smolensk, Minsk and the Valdai a pale straw.
RAMP = [
    (0, (150, 157, 118)), (60, (156, 160, 120)), (110, (163, 164, 122)), (160, (172, 170, 126)), (210, (181, 175, 129)),
    (260, (188, 178, 131)), (320, (190, 176, 128)), (400, (184, 168, 122)), (700, (166, 146, 104)), (5700, (120, 100, 76)),
]
ROADS = None  # no modern roads on this sheet
RIVERS = ("ne_10m_rivers_lake_centerlines", "ne_10m_rivers_europe")  # Natural Earth river sets to draw
