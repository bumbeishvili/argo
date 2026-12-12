"""The ground this story's map covers, and what is particular to it.

Changing REGION or ZOOM means building everything again, from fetch_data.py.
"""

# The slab that gets modelled (lon west, lat south, lon east, lat north): the whole of the Argo's road,
# from Thessaly in Greece across the Aegean, the straits and the Black Sea to Georgia. It reaches well
# north and south of the road on purpose: the sheet has to be about two thirds as tall as it is wide,
# so that a window can hold the whole road from side to side without looking past the sheet's edge.
REGION = (21.2, 34.4, 47.6, 47.4)
ZOOM = 9  # of the elevation tiles: about 225 m per pixel here
GRATICULE_DEG = 2  # a line of longitude and of latitude every so many degrees
REF_LAT = 42.2  # the latitude at which the sheet's scale is true (Mercator stretches towards the pole)

SUBJECT = "GEO"  # the country printed in elevation colours (Natural Earth's ADM0_A3); the others are dark ink
ROADS = (39.5, 40.8, 47.0, 43.8)  # its roads are printed inside this box (lon west, lat south, lon east, lat north)
RIVERS = ("ne_10m_rivers_lake_centerlines", "ne_10m_rivers_europe")  # Natural Earth river sets to draw

# The two straits are narrower than this map can hold open by itself. For each: a lon/lat box, and a
# point of open water at either end; the ground decides the coast there and a channel is kept clear.
STRAITS = [
    ((26.1, 39.95, 26.9, 40.55), (26.15, 40.00), (26.80, 40.47)),  # Dardanelles (the Hellespont)
    ((28.9, 40.95, 29.25, 41.3), (28.99, 40.98), (29.15, 41.27)),  # Bosphorus
]
