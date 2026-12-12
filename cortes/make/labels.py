"""Every name printed on the map, and where it sits. Edit here, rerun build_maps.py.
(The stops of the road are in voyage.py; they are printed in red.)

The rows work as in the Argo's labels.py (argo/make/labels.py, which explains them): towns, peaks and names laid
across areas. Towns in Mexico are in black ink, those of its neighbours in pale ink. The map gives today's names;
the stops keep the names of 1519. Mexico City is not printed: it stands where Tenochtitlan stood, and Veracruz
where the fleet anchored at San Juan de Ulúa.
"""

TOWNS = [
    # ---- Mexico: the plateau and the road
    ("Puebla", -98.20, 19.04, "big", 0, 1.0),
    ("Xalapa", -96.92, 19.54, "mid", 30, 1.0),
    ("Toluca", -99.66, 19.29, "mid", 250, 1.1),
    ("Cuernavaca", -99.23, 18.92, "mid", 230, 1.1),
    ("Pachuca", -98.73, 20.12, "mid", 20, 1.0, 20, 1.0),
    ("Texcoco", -98.88, 19.51, "small", 0, 1.0),
    ("Orizaba", -97.10, 18.85, "small", 330, 1.0),
    ("Tehuacán", -97.39, 18.46, "small", 20, 1.0),
    ("Oaxaca", -96.72, 17.06, "mid", 20, 1.0, 20, 1.0),
    ("Querétaro", -100.39, 20.59, "mid", 20, 1.0, 20, 1.0),
    ("Acapulco", -99.89, 16.86, "sea", 200, 1.6, 200, 1.6),
    # ---- the Gulf coast
    ("Tampico", -97.86, 22.25, "sea", 0, 1.3, 0, 1.3),
    ("Tuxpan", -97.40, 20.96, "sea", 20, 1.4),
    ("Papantla", -97.32, 20.45, "small", 200, 1.2),
    ("Coatzacoalcos", -94.46, 18.14, "sea", 90, 1.5, 90, 1.5),
    ("Villahermosa", -92.93, 17.99, "mid", 250, 1.2, 250, 1.2),
    ("Ciudad del Carmen", -91.83, 18.65, "sea", 70, 1.5),
    ("Tuxtla Gutiérrez", -93.12, 16.75, "mid", 20, 1.0, 20, 1.0),
    # ---- Yucatán
    ("Campeche", -90.53, 19.85, "sea", 200, 1.4, 330, 1.2),
    ("Mérida", -89.62, 20.97, "big", 20, 1.0, 20, 1.0),
    ("Valladolid", -88.20, 20.69, "small", 20, 1.0),
    ("Cancún", -86.85, 21.16, "sea", 20, 1.3, 200, 1.2),
    ("Tulum", -87.46, 20.21, "small", 250, 1.1),
    ("Chetumal", -88.30, 18.50, "mid", 200, 1.1, 200, 1.1),
    # ---- the neighbours
    ("Havana", -82.38, 23.13, "sea", 90, 1.3, 90, 1.3),
    ("Pinar del Río", -83.70, 22.42, "nb", 20, 1.0),
    ("Belize City", -88.20, 17.50, "sea", 0, 1.4, 0, 1.4),
    ("Flores", -89.89, 16.93, "nb", 20, 1.0, 20, 1.0),
    ("Guatemala City", -90.51, 14.63, "nb", 20, 1.0, 20, 1.0),
    ("San Pedro Sula", -88.03, 15.50, "nb", 20, 1.0, 20, 1.0),
]

# (name, height text, lon, lat, class, direction, distance)   class: peak (black) | peak_nb (pale)
PEAKS = [
    ("Pico de Orizaba", "5,636 m", -97.268, 19.030, "peak", 340, 1.4, 340, 1.4),
    ("Popocatépetl", "5,426 m", -98.622, 19.023, "peak", 270, 1.0),
    ("Iztaccíhuatl", "5,230 m", -98.642, 19.179, "peak", 90, 1.0),
    ("Nevado de Toluca", "4,680 m", -99.758, 19.108, "peak", 230, 1.4),
    ("La Malinche", "4,461 m", -98.032, 19.231, "peak", 330, 1.4),
    ("Cofre de Perote", "4,282 m", -97.150, 19.492, "peak", 150, 1.4),
    ("Tajumulco", "4,220 m", -91.903, 15.043, "peak_nb", 20, 1.4),
]

# (text, lon, lat, class, angle in degrees, tracking in em); the classes are those of the Argo's labels.py
AREAS = [
    ("MEXICO", -99.45, 24.25, "country", -8.0, 1.22),
    ("GULF OF MEXICO", -92.0, 23.9, "sea", -4.0, 1.10),
    ("CARIBBEAN  SEA", -84.4, 18.6, "sea_mid", 0.0, 0.55),
    ("BAY OF CAMPECHE", -94.4, 19.85, "sea_mid", 0.0, 0.40),
    ("PACIFIC  OCEAN", -97.6, 15.0, "sea_mid", -10.0, 0.55),
    ("CUBA", -83.75, 22.62, "neighbour", 22.0, 0.55),
    ("GUATEMALA", -90.35, 15.65, "neighbour", 0.0, 0.55),
    ("BELIZE", -88.72, 17.05, "land", -70.0, 0.40),
    ("HONDURAS", -87.4, 14.75, "neighbour", 0.0, 0.55),
    ("YUCATÁN", -89.2, 20.05, "region", 0.0, 0.80),
    ("SIERRA  MADRE  ORIENTAL", -99.55, 21.35, "range", -62.0, 0.55),
    ("SIERRA  MADRE  DEL  SUR", -99.1, 17.55, "range", 8.0, 0.55),
]
