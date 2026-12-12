"""Cortés's road from Cuba to Tenochtitlan, 1519: where the fleet calls and where the company halts, what is
told there, and how the camera looks at it.

Edit here, then rerun build_maps.py (the road and the stop names on the sheet) and build_web.py (the story the
page tells). The order of events follows Bernal Díaz del Castillo's account and Cortés's own letters to the king;
where they and the Mexica accounts gathered by Sahagún differ, the text says so.

Each stop:
  name, today   the name printed on the sheet and shown as the heading; the place today
  place         lon, lat of the place itself (where its marker is printed)
  anchor        lon, lat where the flagship lies: open water close by. None = she does not move
  halt          lon, lat where the company stops, for the stops reached on foot. The road on foot starts at the
                shore nearest the last anchor and runs through each halt. At Tenochtitlan it is Xoloc, on the
                causeway south of the city, where Moctezuma came out to meet them
  via           places the road on foot passes on its way to this halt (the cheapest way over the ground is
                found between them)
  label         (class, direction, distance, far direction, far distance) for the printed name, as in labels.py
  text          the story, kept short: a list of at most three lines, each shown beside the piece of the scene it is about
  cam           (heading, pitch, distance): compass bearing the camera looks towards, degrees above the sheet,
                metres from what it looks at (the sheet is about 2 m wide)
  look          lon, lat the camera looks at. Without it the camera looks at the ship
"""

TITLE = "The Road to Tenochtitlan"
INTRO = ["In 1519 Hernán Cortés sails from Cuba to Mexico with eleven ships and about 500 soldiers.",
         "Nine months later he reaches Tenochtitlan, the capital of the Aztecs, who called themselves the Mexica."]

# One short line at a time while the map loads
LOADING = ["Tenochtitlan stands on an island in a lake.", "Its ruler is Moctezuma, emperor of the Aztecs.",
           "Cortés leaves Cuba in February 1519.", "The governor of Cuba tries to stop him."]
HINT = "Scroll to follow the road"
RAIL = "Stops on the road"
# The closing view: its heading, where the heading stands, and its second line ({sea} and {land} are the km of
# the road by sea and on foot, rounded to 50)
CLOSE = dict(name="The road to Tenochtitlan", head=(-92.2, 24.6),
             today="about {sea} km by sea and {land} km on foot, from Cuba to Tenochtitlan")

# Each stop has at most three lines. They are written for readers whose first language is not English: short
# sentences, common words, and a name explained where it first comes.
STOPS = [
    dict(name="Cape San Antonio", today="the western tip of Cuba", place=(-84.952, 21.866), anchor=(-85.03, 21.90),
         label=("stop", 20, 1.4, 20, 1.4), cam=(305, 31, 0.30), look=(-84.60, 22.52),
         text=["The governor of Cuba gives Cortés eleven ships to explore the coast of Mexico.",
               "Then the governor changes his mind. Cortés sails away before anyone can stop him.",
               "The ships meet here, at the western end of Cuba, in February 1519."]),
    dict(name="Cozumel", today="Cozumel, Quintana Roo", place=(-86.95, 20.51), anchor=(-87.00, 20.50),
         label=("stop", 0, 1.3, 0, 1.3), cam=(270, 31, 0.10), look=(-86.981, 20.471),
         text=["Cozumel is an island of the Maya people. Pilgrims come here to pray to the goddess Ixchel.",
               "Cortés has the statues of the gods thrown down and a cross put up in their place.",
               "A canoe brings Gerónimo de Aguilar, a Spaniard who has lived with the Maya for eight years. He will translate for Cortés."]),
    dict(name="Potonchán", today="near Frontera, Tabasco", place=(-92.66, 18.50), anchor=(-92.62, 18.66),
         label=("stop", 200, 1.3, 200, 1.3), cam=(250, 30, 0.135), look=(-92.787, 18.287),
         text=["The Maya of Potonchán will not let the Spaniards land, and there is a battle.",
               "The Maya have never seen horses. When the riders attack, the Maya army breaks and runs.",
               "The Maya make peace and give gifts and twenty women. One of them, Malintzin, speaks Maya and the Aztec language."]),
    dict(name="San Juan de Ulúa", today="Veracruz", place=(-96.133, 19.206), anchor=(-96.10, 19.23),
         label=("stop", 190, 2.0, 0, 1.3), cam=(160, 30, 0.14), look=(-96.119, 18.960),
         text=["Messengers of Moctezuma, the Aztec emperor, come to meet the Spaniards on the beach.",
               "His painters draw the ships, the horses and the guns, so that Moctezuma can see them.",
               "They bring gifts of gold and silver, but Moctezuma does not want the Spaniards to come to his city."]),
    dict(name="Cempoala", today="Zempoala, Veracruz", place=(-96.408, 19.444), anchor=(-96.385, 19.665),
         label=("stop", 200, 1.4, 20, 1.6), cam=(160, 36, 0.13), look=(-96.522, 19.479),
         text=["The Totonac people of Cempoala pay heavy taxes to the Aztecs. Cortés arrests the tax collectors, and the Totonacs join him.",
               "The Spaniards build a town on the coast. Cortés runs his ships onto the beach, so that no one can sail back to Cuba.",
               "In August 1519 the Spaniards march inland with Totonac warriors and porters."]),
    dict(name="Tlaxcala", today="Tlaxcala", place=(-98.21, 19.33), anchor=None, halt=(-98.24, 19.31),
         via=[(-96.42, 19.45), (-96.92, 19.54), (-97.01, 19.42), (-97.27, 19.47), (-97.56, 19.72), (-97.81, 19.63), (-97.97, 19.47)],
         label=("stop", 20, 1.3, 90, 1.2), cam=(270, 30, 0.15), look=(-98.356, 19.274),
         text=["Tlaxcala is a small state in the mountains. The Aztecs have never conquered it.",
               "Its army attacks the Spaniards again and again for two weeks, but cannot defeat their horses and guns.",
               "Then Tlaxcala makes peace and joins Cortés against the Aztecs. Thousands of its warriors go with him."]),
    dict(name="Cholula", today="San Pedro Cholula, Puebla", place=(-98.302, 19.058), anchor=None, halt=(-98.215, 19.125),
         label=("stop", 270, 1.3), cam=(255, 30, 0.15), look=(-98.314, 18.987),
         text=["Cholula is a holy city and a friend of the Aztecs. Its great pyramid is the biggest in the world.",
               "Malintzin hears of a plan to attack the Spaniards. Historians still argue whether it was true.",
               "Cortés gathers the nobles in a courtyard, and the Spaniards and Tlaxcalans kill them. Thousands of people die."]),
    dict(name="Paso de Cortés", today="the pass between Popocatépetl and Iztaccíhuatl", place=(-98.648, 19.087), anchor=None,
         halt=(-98.648, 19.087), via=[(-98.41, 19.16)],
         label=("stop", 180, 1.3), cam=(280, 30, 0.15), look=(-98.690, 19.095),
         text=["The road crosses the mountains between two volcanoes, 3,600 metres high.",
               "The volcano Popocatépetl is smoking. Diego de Ordaz, one of the captains, climbs part of the way up.",
               "From the pass the Spaniards see the Valley of Mexico, with its lakes and many towns."]),
    dict(name="Tenochtitlan", today="the centre of Mexico City", place=(-99.133, 19.433), anchor=None, halt=(-99.134, 19.393),
         via=[(-98.766, 19.123), (-98.86, 19.20), (-99.02, 19.222), (-99.005, 19.285), (-99.00, 19.318), (-99.09, 19.357), (-99.123, 19.365)],
         label=("stop", 200, 1.5, 200, 1.5), cam=(5, 30, 0.16), look=(-99.118, 19.419),
         text=["On 8 November 1519 the Spaniards walk along the causeway to Tenochtitlan, a city of about 200,000 people. Moctezuma comes out to meet them.",
               "Cortés goes to hug Moctezuma, but the lords stop him: no one may touch the emperor. The two men give each other necklaces.",
               "The Spaniards are given rooms in a palace in the centre of the city."]),
]

OUTRO = dict(
    name="What followed",
    today="Mexico City",
    look=(-99.124, 19.50), cam=(10, 32, 0.27),
    text=["Cortés soon takes Moctezuma prisoner. In 1520 the city rises up, Moctezuma dies, and the Spaniards escape at night.",
          "Smallpox, a disease brought from Europe, kills many people in the city.",
          "In 1521 Cortés comes back with his allies and boats built for the lake. Tenochtitlan falls, and Mexico City is built on its ruins."],
)

# The closing view pulls back until the whole road and all of this are in the picture: the Valley of Mexico to Cuba.
HOME_BOX = (-99.45, 18.85, -84.75, 22.0)

SHIP_GONE = "Tlaxcala"  # from this stop on the flagship is not drawn: the ships were run aground at Villa Rica
SHIP_KM = 34.0  # length of the model ship on the sheet, in kilometres of ground
