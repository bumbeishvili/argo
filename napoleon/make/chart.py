"""Minard's chart of 1869, laid over the map: what extras.py draws into web/chart.png.

Charles Joseph Minard drew the army as a band whose width is the number of men: tan going to Moscow, black coming
back, "un millimètre pour dix mille hommes", the numbers written along it, and under it the cold of the retreat in
degrees Réaumur. Here the band lies along the road the army really took (voyage.ROAD), at BAND_KM of map for every
thousand men, so that it is as wide on this map as Minard's was on his. Its numbers are his.

Every piece is revealed as the story's march reaches it, and seen only from far off (the page fades it in as the
camera rises), so that close in there is only the faint band the column walks in, and from far there is the chart.
"""

BAND_KM = 0.16  # km of map for every thousand men: 340,000 men are a band 54 km wide

# The main army: (place, men). A place is a longitude on the way out (the road runs east all the way to Moscow),
# or on the way back (lon, lat) of a point the road passes, taken in order after the one before it. Between two
# places the number runs straight from one to the other; two places a km apart make a sudden fall (Borodino). Minard
# writes 175,000 at Vitebsk and 145,000 after Smolensk, and 87,000 at Mozhaisk and 55,000 at Vyazma; the two points added
# between (31.96 going out, 34.36 coming back) put 10,000 and 7,000 of those losses at the battles there, as the
# accounts do, so that the figures that fall in those battles are the ones his band loses.
OUT = [
    (23.60, 340000), (24.50, 340000), (25.50, 340000), (26.00, 320000), (27.00, 300000), (28.00, 280000),
    (28.50, 240000), (29.00, 210000), (30.00, 180000), (30.12, 175000), (31.96, 155000), (32.00, 145000), (33.20, 140000),
    (35.00, 127100), (35.79, 127100), (35.83, 100000), (36.03, 100000), (37.60, 100000),
]
BACK = [
    ((37.60, 55.75), 100000), ((37.25, 55.55), 98000), ((37.00, 55.05), 97000), ((36.47, 55.02), 96000),
    ((35.40, 55.53), 87000), ((34.36, 55.243), 62000), ((34.30, 55.21), 55000), ((33.30, 54.91), 37000), ((32.00, 54.78), 24000),
    ((30.43, 54.51), 20000), ((29.27, 54.34), 20000), ((28.42, 54.33), 20000),
    ((28.30, 54.33), 28000),  # across the Berezina: the 30,000 of the north have joined, and half of all are lost there
    ((26.85, 54.31), 12000), ((26.40, 54.48), 14000), ((25.28, 54.69), 8000), ((24.40, 54.80), 4000), ((23.90, 54.895), 4000),
]

# The two corps that went north, as Minard drew them: the way they took (lon, lat), and the men at each point. The
# first points lie beside the main band, which they march with until they turn away.
NORTH = [
    dict(name="second", out=[(25.28, 54.69, 60000), (26.10, 55.15, 50000), (26.60, 55.60, 40000), (27.40, 55.62, 33000), (28.20, 55.56, 33000), (28.77, 55.49, 33000)],
         back=[(28.77, 55.49, 33000), (29.17, 54.86, 31000), (29.05, 54.45, 30000), (28.42, 54.33, 30000)]),
    dict(name="third", out=[(24.45, 54.95, 22000), (24.55, 55.35, 14000), (24.60, 55.80, 6000)],
         back=[(24.60, 55.80, 6000), (24.20, 55.20, 6000), (23.90, 54.895, 6000)]),
]

# Numbers written beside the band, as Minard wrote them: (the place as in OUT or BACK, the number). The corps of the
# north: (which, out or back, the point of its way, the number)
OUT_NUMBERS = [(24.30, "422000"), (26.00, "320000"), (27.10, "300000"), (28.00, "280000"), (28.60, "240000"),
               (29.20, "210000"), (30.00, "180000"), (30.40, "175000"), (31.50, "145000"), (33.20, "140000"),
               (34.60, "127100"), (36.80, "100000")]
BACK_NUMBERS = [((37.25, 55.55), "98000"), ((36.80, 55.02), "96000"), ((35.40, 55.53), "87000"), ((34.30, 55.21), "55000"),
                ((33.30, 54.91), "37000"), ((32.00, 54.78), "24000"), ((30.43, 54.51), "20000"), ((29.27, 54.34), "20000"),
                ((27.90, 54.32), "28000"), ((26.85, 54.31), "12000"), ((26.40, 54.48), "14000"), ((25.28, 54.69), "8000"),
                ((24.40, 54.80), "4000"), ((23.95, 54.88), "10000")]
NORTH_NUMBERS = [("second", "out", 1, "60000"), ("second", "out", 2, "40000"), ("second", "out", 4, "33000"), ("second", "back", 2, "30000"),
                 ("third", "out", 1, "22000"), ("third", "out", 2, "6000")]

# Places in Minard's own spelling (text, lon, lat, which side of the point: "n", "s", "e", "w")
PLACES = [
    ("Kowno", 23.90, 54.90, "w"), ("Wilna", 25.28, 54.69, "s"), ("Smorgoni", 26.40, 54.48, "n"), ("Molodexno", 26.85, 54.31, "n"),
    ("Gloubokoe", 27.69, 55.14, "n"), ("Minsk", 27.56, 53.90, "s"), ("Studienska", 28.36, 54.33, "n"), ("Polotzk", 28.77, 55.49, "n"),
    ("Bobr", 29.27, 54.34, "n"), ("Witebsk", 30.12, 55.19, "n"), ("Orscha", 30.43, 54.51, "n"), ("Mohilow", 30.33, 53.90, "s"),
    ("Smolensk", 32.04, 54.78, "n"), ("Dorogobouge", 33.30, 54.91, "n"), ("Wixma", 34.30, 55.21, "n"), ("Chjat", 35.00, 55.55, "n"),
    ("Mojaisk", 36.03, 55.51, "n"), ("Moscou", 37.62, 55.75, "n"), ("Tarantino", 37.03, 55.13, "e"), ("Malo-jarosewli", 36.47, 55.01, "s"),
]
RIVERS = [("Niemen", 23.55, 54.62, -30.0), ("Bérézina", 28.62, 54.02, -75.0), ("Dnieper", 31.10, 54.33, -50.0), ("Dwina", 27.10, 55.90, 25.0)]

# The cold, in degrees Réaumur (0 freezes, -30 is -37.5 °C): (lon, degrees, Minard's note). Drawn under the map as he
# drew it under his, each point tied by a fine line to the road above it.
COLD = [
    (37.6, 0, "Zéro le 18 8.bre"), (36.0, 0, "le 24 8.bre  Pluie"), (33.2, -9, "-9° le 9 9.bre"), (32.0, -21, "-21° le 14 9.bre"),
    (29.2, -11, "-11° le 24 9.bre"), (28.5, -20, "-20° le 28 9.bre"), (27.2, -24, "-24° le 1 X.bre"), (26.7, -30, "-30° le 6 X.bre"),
    (25.3, -26, "-26° le 7 X.bre"),
]
COLD_ZERO_LAT = 53.35   # where 0° lies on the map
COLD_PER_DEG = 0.036    # degrees of latitude for one degree of cold
COLD_LINES = [0, -10, -20, -30]
COLD_TITLE = "Tableau Graphique de la température en degrés du thermomètre de Réaumur au dessous de zéro"

# The title, as Minard set it, at the top of the sheet (lines of text and their sizes, centred on TITLE_AT)
TITLE_AT = (30.4, 56.3)
TITLE = [
    ("Carte Figurative des pertes successives en hommes de l'Armée Française", "title"),
    ("dans la campagne de Russie 1812–1813.", "title"),
    ("Dressée par M. Minard, Inspecteur Général des Ponts et Chaussées en retraite.   Paris, le 20 Novembre 1869.", "small"),
    ("Les nombres d'hommes présents sont représentés par les largeurs des zones colorées à raison d'un millimètre", "small"),
    ("pour dix mille hommes ; ils sont de plus écrits en travers des zones. Le rouge désigne les hommes qui entrent", "small"),
    ("en Russie, le noir ceux qui en sortent.", "small"),
]
