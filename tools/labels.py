"""Every name printed on the map, and where it sits. Edit here, rerun build_maps.py.
(The stops of the voyage are in voyage.py; they are printed in red.)

Town rows:  (name, lon, lat, class, direction, distance)
       or:  (name, lon, lat, class, direction, distance, far direction, far distance)
       or:  (name, lon, lat, class, direction, distance, far direction, far distance, far class)
  class      cap | big | mid | small   towns in Georgia (black ink)
             mid_pale                  a town in Georgia that sits among dark, shaded mountains (pale ink)
             sea                       a neighbour's coastal town whose name sits on the sea (black ink)
             nb                        a neighbour's inland town (pale ink, because the land there is dark)
             note                      no dot, only a leader line to a name on the sea (straits and the like)
  direction  compass bearing from the dot to the name, in degrees: 0 = east, 90 = north, 180 = west
  distance   in multiples of the font size; beyond ~0.9 a leader line is drawn

The map carries its names twice. The close views (the stops of the story) show every row at the sizes
of TOWN_STYLE in build_maps.py. From far off (the opening, the closing view, "Explore the map" zoomed
out) those are too small to read, so the rows that give a far direction and distance are printed again,
larger (TOWN_FAR), with their own dots and leader lines; the others are left out there. Peaks work the
same way. `python3 tools/build_maps.py --far` rebuilds only that second set, lists the names that run
into each other or into the road, and writes build/preview_far.jpg to check them by.
"""

TOWNS = [
    # ---- Georgia, coast: names pulled out onto the sea with leader lines, as in the reference
    ("Gagra", 40.27, 43.28, "mid", 205, 2.4),
    ("Sokhumi", 41.02, 43.00, "big", 205, 2.0, 225, 2.5),
    ("Poti", 41.67, 42.15, "mid", 20, 0.8),
    ("Batumi", 41.64, 41.65, "big", 192, 1.9, 350, 0.7),
    # ---- Georgia, inland
    ("Tbilisi", 44.793, 41.715, "cap", 300, 1.4, 300, 1.4),
    ("Kutaisi", 42.70, 42.27, "big", 200, 1.2),
    ("Zugdidi", 41.87, 42.51, "mid", 150, 1.2),
    ("Mestia", 42.73, 43.05, "mid_pale", 345, 1.0),
    ("Akhaltsikhe", 42.98, 41.64, "mid", 215, 1.2),
    ("Borjomi", 43.39, 41.84, "small", 250, 1.2),
    ("Akhalkalaki", 43.49, 41.41, "small", 330, 1.2),
    ("Gori", 44.11, 41.98, "mid", 300, 1.1),
    ("Tskhinvali", 43.97, 42.23, "small", 30, 1.0),
    ("Stepantsminda", 44.64, 42.66, "nb", 35, 1.5),
    ("Telavi", 45.47, 41.92, "mid", 25, 1.0),
    ("Sighnaghi", 45.92, 41.62, "small", 325, 1.2),
    # ---- the Aegean and the straits
    ("Athens", 23.73, 37.98, "sea", 248, 2.2, 340, 1.6),
    ("Thessaloniki", 22.94, 40.64, "nb", 80, 1.1, 80, 1.1),
    ("Troy", 26.24, 39.96, "nb", 320, 1.2, 320, 1.2),
    ("Hellespont", 26.22, 40.05, "note", 207, 3.4),
    ("Izmir", 27.14, 38.42, "nb", 20, 1.0, 20, 1.0),
    ("Istanbul", 28.98, 41.01, "nb", 150, 1.3, 150, 1.3),
    ("Bursa", 29.06, 40.19, "nb", 320, 1.1),
    # ---- round the Black Sea
    ("Burgas", 27.47, 42.50, "sea", 0, 1.3, 0, 1.3),
    ("Varna", 27.91, 43.21, "sea", 0, 1.2, 0, 1.2),
    ("Constanta", 28.63, 44.18, "sea", 0, 1.2, 0, 1.2),
    ("Sevastopol", 33.52, 44.62, "sea", 205, 2.0, 140, 1.6),
    ("Novorossiysk", 37.77, 44.72, "sea", 215, 2.0, 175, 1.8),
    ("Sochi", 39.73, 43.59, "sea", 215, 2.2, 215, 2.2),
    ("Sinope", 35.15, 42.03, "nb", 205, 1.1, 90, 2.2, "sea"),
    ("Samsun", 36.33, 41.29, "sea", 112, 2.0, 80, 3.6),
    ("Trabzon", 39.72, 41.00, "nb", 292, 1.2, 75, 2.6, "sea"),
    # ---- inland neighbours
    ("Sofia", 23.32, 42.70, "nb", 20, 1.0, 20, 1.0),
    ("Bucharest", 26.10, 44.43, "nb", 20, 1.0, 20, 1.0),
    ("Skopje", 21.43, 42.00, "nb", 20, 1.0, 20, 1.0),
    ("Ankara", 32.85, 39.93, "nb", 20, 1.0, 20, 1.0),
    ("Sivas", 37.02, 39.75, "nb", 20, 1.0, 20, 1.0),
    ("Erzurum", 41.28, 39.91, "nb", 20, 1.0, 20, 1.0),
    ("Kars", 43.10, 40.61, "nb", 200, 1.0, 200, 1.0),
    ("Yerevan", 44.51, 40.18, "nb", 20, 1.0, 200, 1.0),
    ("Ganja", 46.36, 40.68, "nb", 20, 1.0, 20, 1.0),
    ("Vladikavkaz", 44.67, 43.03, "nb", 20, 1.0, 50, 1.5),
    ("Grozny", 45.70, 43.32, "nb", 20, 1.0, 30, 1.4),
    ("Krasnodar", 38.98, 45.04, "nb", 20, 1.0, 20, 1.0),
    ("Stavropol", 41.97, 45.04, "nb", 20, 1.0, 20, 1.0),
    ("Simferopol", 34.10, 44.95, "nb", 20, 1.0, 20, 1.0),
    # ---- the margins of the sheet, north and south of the road
    ("Odesa", 30.73, 46.48, "sea", 320, 1.6, 320, 1.6),
    ("Rostov", 39.72, 47.23, "nb", 200, 1.0, 340, 1.0),
    ("Antalya", 30.70, 36.89, "sea", 270, 1.5, 270, 1.5),
    ("Heraklion", 25.13, 35.34, "sea", 90, 1.5, 90, 1.5),
    ("Nicosia", 33.37, 35.17, "nb", 20, 1.0, 110, 2.4, "sea"),
    ("Aleppo", 37.16, 36.20, "nb", 20, 1.0, 20, 1.0),
    ("Mosul", 43.13, 36.34, "nb", 20, 1.0, 20, 1.0),
    ("Tabriz", 46.29, 38.08, "nb", 200, 1.0, 20, 1.0),
    # ---- more of the towns round the road, away from where the story is acted out
    ("Plovdiv", 24.75, 42.14, "nb", 20, 1.0, 20, 1.0),
    ("Edirne", 26.56, 41.68, "nb", 20, 1.0),
    ("Chisinau", 28.86, 47.01, "nb", 20, 1.0, 20, 1.0),
    ("Kerch", 36.47, 45.36, "nb", 20, 1.0, 100, 1.6, "sea"),
    ("Elista", 44.27, 46.31, "nb", 20, 1.0, 20, 1.0),
    ("Rhodes", 28.22, 36.43, "sea", 200, 1.6, 200, 1.6),
    ("Denizli", 29.09, 37.77, "nb", 20, 1.0, 20, 1.0),
    ("Eskisehir", 30.52, 39.78, "nb", 20, 1.0, 20, 1.0),
    ("Kastamonu", 33.78, 41.38, "nb", 20, 1.0, 20, 1.0),
    ("Konya", 32.48, 37.87, "nb", 20, 1.0, 300, 1.2),
    ("Kayseri", 35.49, 38.72, "nb", 20, 1.0, 20, 1.0),
    ("Adana", 35.32, 37.00, "nb", 20, 1.0, 20, 1.0),
    ("Gaziantep", 37.38, 37.07, "nb", 20, 1.0, 20, 1.0),
    ("Malatya", 38.31, 38.35, "nb", 20, 1.0, 20, 1.0),
    ("Erzincan", 39.49, 39.75, "nb", 20, 1.0, 20, 1.0),
    ("Diyarbakir", 40.22, 37.91, "nb", 20, 1.0, 20, 1.0),
    ("Van", 43.38, 38.49, "nb", 20, 1.0, 20, 1.0),
]

# (name, height text, lon, lat, class, direction, distance)   class: peak (black) | peak_nb (pale)
# with a far direction and distance after it, the peak is also named in the wide views
PEAKS = [
    ("Olympus", "2,917 m", 22.358, 40.085, "peak", 352, 5.2, 352, 5.2),
    ("Pelion", "1,624 m", 23.05, 39.44, "peak", 40, 6.0),
    ("Athos", "2,033 m", 24.33, 40.16, "peak", 0, 1.8),
    ("Ida", "1,774 m", 26.87, 39.70, "peak_nb", 20, 1.6),
    ("Kaçkar", "3,937 m", 41.16, 40.835, "peak_nb", 250, 1.8),
    ("Elbrus", "5,642 m", 42.439, 43.353, "peak_nb", 60, 2.2, 60, 4.0),
    ("Shkhara", "5,193 m", 43.112, 43.000, "peak_nb", 55, 2.6),
    ("Kazbek", "5,054 m", 44.518, 42.697, "peak_nb", 140, 2.6, 140, 2.6),
    ("Ararat", "5,137 m", 44.298, 39.702, "peak_nb", 20, 1.6, 20, 1.6),
]

# Spread-out names laid across areas: (text, lon, lat, class, angle in degrees, tracking in em)
#   class: country (white, the subject) | neighbour (pale) | land (pale, smaller) | sea | sea_mid | sea_small |
#          sea_inner (a small sea named only in the close views; the regions are close-view names too) |
#          region (dark, small) | region_pale (for regions that are all dark mountain) |
#          myth (red, a name from the story) | range (pale, slanted)
AREAS = [
    ("GEORGIA", 43.95, 42.48, "country", -13.5, 1.22),
    ("BLACK SEA", 34.5, 43.35, "sea", -7.0, 1.30),
    ("AEGEAN SEA", 25.15, 38.6, "sea_mid", -62.0, 0.55),
    ("PROPONTIS", 28.36, 40.84, "sea_inner", 0.0, 0.25),
    ("GREECE", 22.1, 38.72, "neighbour", -24.0, 0.55),
    ("TURKEY", 33.6, 39.55, "neighbour", 0.0, 1.60),
    ("BULGARIA", 25.25, 42.62, "neighbour", 0.0, 0.70),
    ("ROMANIA", 25.4, 45.05, "neighbour", 0.0, 0.80),
    ("RUSSIA", 41.6, 44.75, "neighbour", -6.0, 1.00),
    ("ARMENIA", 44.38, 40.74, "neighbour", -4.0, 0.30),
    ("AZERBAIJAN", 46.72, 40.28, "neighbour", -24.0, 0.22),
    ("UKRAINE", 32.6, 47.02, "neighbour", 0.0, 1.00),
    ("SYRIA", 38.6, 35.35, "neighbour", 0.0, 0.80),
    ("IRAQ", 43.7, 35.55, "neighbour", 0.0, 0.80),
    ("IRAN", 46.45, 36.9, "neighbour", 0.0, 0.45),
    ("MEDITERRANEAN  SEA", 29.3, 35.25, "sea_mid", 0.0, 0.55),
    ("SEA OF AZOV", 36.6, 46.15, "sea_small", 0.0, 0.25),
    ("CRETE", 24.85, 35.2, "land", -3.0, 0.50),
    ("CYPRUS", 33.05, 34.93, "land", 14.0, 0.40),
    ("CRIMEA", 34.3, 45.22, "land", 0.0, 0.50),
    ("THRACE", 26.75, 41.5, "land", 0.0, 0.50),
    ("COLCHIS", 42.22, 42.04, "myth", 0.0, 0.42),
    ("SVANETI", 42.33, 42.97, "region_pale", -14.0, 0.45),
    ("ADJARA", 42.08, 41.62, "region", 0.0, 0.45),
    ("JAVAKHETI", 43.72, 41.25, "region", 0.0, 0.40),
    ("KAKHETI", 45.72, 41.78, "region", -28.0, 0.45),
    ("GREATER  CAUCASUS", 43.85, 43.32, "range", -19.0, 0.75),
    ("PONTIC  MOUNTAINS", 38.2, 40.52, "range", 4.0, 0.60),
]
