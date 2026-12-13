"""Every name printed on the map, and where it sits. Edit here, rerun build_maps.py.
(The stops of the march are in voyage.py; they are printed in red.)

The rows work as in the Argo's labels.py (argo/make/labels.py, which explains them): towns, and names laid across
areas. Towns in Lithuania, Belarus and Russia, whose land is printed in colour, are in black ink; those of their
neighbours in pale ink. The map gives today's names; the stops keep the names of 1812, and a town that is a stop is
not printed again. In the wide views few of these are printed: there Minard's chart names the places on the road in
his own lettering (chart.py), and the south of the sheet holds his graph of the cold, which no name may cover.
"""

TOWNS = [
    # ---- Lithuania
    ("Vilnius", 25.28, 54.687, "cap", 330, 1.3),
    ("Panevėžys", 24.36, 55.73, "mid", 20, 1.0),
    ("Šiauliai", 23.32, 55.93, "mid", 20, 1.0),
    ("Alytus", 24.05, 54.40, "small", 200, 1.1),
    ("Marijampolė", 23.35, 54.56, "small", 200, 1.1),
    ("Klaipėda", 21.13, 55.71, "sea", 180, 1.4),
    # ---- Belarus
    ("Minsk", 27.56, 53.90, "cap", 20, 1.2),
    ("Grodno", 23.83, 53.68, "mid", 20, 1.0),
    ("Lida", 25.30, 53.89, "small", 20, 1.0),
    ("Barysaw", 28.505, 54.228, "mid", 290, 1.6),
    ("Orsha", 30.43, 54.51, "mid", 270, 1.2),
    ("Mogilev", 30.33, 53.90, "mid", 20, 1.0),
    ("Babruysk", 29.22, 53.14, "small", 20, 1.0),
    ("Polotsk", 28.77, 55.485, "mid", 20, 1.0),
    ("Glybokaye", 27.69, 55.14, "small", 90, 1.1),
    ("Baranovichi", 26.01, 53.13, "small", 20, 1.0),
    ("Brest", 23.69, 52.10, "mid", 20, 1.0),
    ("Pinsk", 26.10, 52.11, "small", 20, 1.0),
    ("Gomel", 30.98, 52.44, "mid", 20, 1.0),
    # ---- Russia
    ("Tver", 35.90, 56.86, "mid", 20, 1.0),
    ("Rzhev", 34.33, 56.26, "small", 20, 1.0),
    ("Velikiye Luki", 30.52, 56.34, "small", 20, 1.0),
    ("Pskov", 28.33, 57.82, "mid", 330, 1.0),
    ("Kaluga", 36.25, 54.51, "mid", 290, 1.2),
    ("Tula", 37.62, 54.19, "mid", 20, 1.0),
    ("Bryansk", 34.36, 53.24, "mid", 20, 1.0),
    ("Orel", 36.08, 52.97, "mid", 20, 1.0),
    ("Roslavl", 32.86, 53.95, "small", 20, 1.0),
    ("Gagarin", 35.00, 55.55, "small", 70, 1.3),
    ("Dorogobuzh", 33.30, 54.91, "small", 70, 1.2),
    ("Mozhaysk", 36.03, 55.51, "small", 70, 1.2),
    ("Kaliningrad", 20.51, 54.71, "sea", 20, 1.2),
    # ---- the neighbours
    ("Riga", 24.11, 56.95, "nb", 20, 1.0, 20, 1.0),
    ("Daugavpils", 26.54, 55.87, "nb", 20, 1.0),
    ("Jelgava", 23.72, 56.65, "nb", 200, 1.0),
    ("Warsaw", 21.01, 52.23, "nb", 20, 1.0, 20, 1.0),
    ("Białystok", 23.16, 53.13, "nb", 20, 1.0),
    ("Suwałki", 22.93, 54.10, "nb", 200, 1.0),
    ("Chernihiv", 31.29, 51.49, "nb", 20, 1.0),
]

PEAKS = []

# (text, lon, lat, class, angle in degrees, tracking in em); the classes are those of the Argo's labels.py
AREAS = [
    ("LITHUANIA", 22.9, 55.45, "country", 0.0, 0.9),
    ("BELARUS", 28.3, 51.75, "country", 0.0, 1.1),
    ("RUSSIA", 36.2, 51.75, "country", 0.0, 1.1),
    ("LATVIA", 25.6, 56.65, "neighbour", 0.0, 0.55),
    ("POLAND", 21.9, 51.4, "neighbour", 0.0, 0.55),
    ("UKRAINE", 31.8, 50.95, "neighbour", 0.0, 0.55),
    ("BALTIC  SEA", 20.95, 56.3, "sea_mid", -70.0, 0.45),
    ("GULF OF RIGA", 23.35, 57.55, "sea_small", 0.0, 0.30),
    ("Nemunas", 22.9, 55.08, "region", 10.0, 0.40),
    ("Daugava", 27.0, 55.98, "region", 22.0, 0.40),
    ("Dnieper", 30.95, 54.30, "region", -60.0, 0.40),
    ("Byarezina", 28.75, 53.75, "region", -70.0, 0.40),
    ("Moskva", 37.25, 55.62, "region", 20.0, 0.40),
    ("Volga", 37.7, 56.95, "region", -10.0, 0.40),
]
