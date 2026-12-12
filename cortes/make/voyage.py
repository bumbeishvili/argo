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
  text          the story, kept short: a list of lines, each shown beside the piece of the scene it is about
  cam           (heading, pitch, distance): compass bearing the camera looks towards, degrees above the sheet,
                metres from what it looks at (the sheet is about 2 m wide)
  look          lon, lat the camera looks at. Without it the camera looks at the ship
"""

TITLE = "The Road to Tenochtitlan"
INTRO = ["In 1519 Hernán Cortés sails from Cuba with eleven ships, about five hundred soldiers and sixteen horses.",
         "Nine months later he reaches Tenochtitlan, the island capital of the Mexica, often called the Aztecs."]

# One short line at a time while the map loads
LOADING = ["Tenochtitlan stands on an island in a lake.", "Its ruler is Moctezuma, of the Mexica.",
           "In Cuba, Diego Velázquez gives Cortés a fleet.", "Velázquez changes his mind, but Cortés has already sailed."]
HINT = "Scroll to follow the road"
RAIL = "Stops on the road"
# The closing view: its heading, where the heading stands, and its second line ({sea} and {land} are the km of
# the road by sea and on foot, rounded to 50)
CLOSE = dict(name="The road to Tenochtitlan", head=(-92.2, 24.6),
             today="about {sea} km by sea and {land} km on foot, from Cuba to Tenochtitlan")

STOPS = [
    dict(name="Cape San Antonio", today="the western tip of Cuba", place=(-84.952, 21.866), anchor=(-85.03, 21.90),
         label=("stop", 20, 1.4, 20, 1.4), cam=(300, 42, 0.24), look=(-85.02, 21.88),
         text=["Diego Velázquez, governor of Cuba, has given Cortés command of a fleet to trade and explore on the mainland.",
               "Then he tries to take the command back. Cortés leaves in a hurry, and the orders to stop him are not obeyed.",
               "The fleet gathers at the western tip of Cuba and leaves for Yucatán in February 1519."]),
    dict(name="Cozumel", today="Cozumel, Quintana Roo", place=(-86.95, 20.51), anchor=(-87.00, 20.50),
         label=("stop", 0, 1.3, 0, 1.3), cam=(282, 42, 0.22), look=(-86.95, 20.48),
         text=["Cozumel is a Maya island with a shrine to Ixchel, visited by pilgrims from the mainland.",
               "Cortés has the images of the gods thrown down and a cross set up in their place.",
               "A canoe crosses from the mainland. In it is Gerónimo de Aguilar, a Spaniard shipwrecked eight years before.",
               "Aguilar has learned the Maya language. From now on he speaks for Cortés."]),
    dict(name="Potonchán", today="near Frontera, Tabasco", place=(-92.66, 18.50), anchor=(-92.62, 18.66),
         label=("stop", 200, 1.3, 200, 1.3), cam=(20, 44, 0.12), look=(-92.645, 18.52),
         text=["At the mouth of the Grijalva the Chontal Maya of Potonchán refuse to let the Spaniards land.",
               "They fight on the plain of Centla. The horses, which the Maya have never seen, break their ranks.",
               "The lords make peace and give gifts, among them twenty women.",
               "One of them, Malintzin, speaks both Maya and Nahuatl, the language of the Mexica.",
               "Through her and Aguilar, Cortés can now speak with the Mexica."]),
    dict(name="San Juan de Ulúa", today="Veracruz", place=(-96.133, 19.206), anchor=(-96.10, 19.23),
         label=("stop", 190, 2.0, 0, 1.3), cam=(75, 54, 0.12), look=(-96.20, 19.19),
         text=["The fleet anchors behind a small island on 21 April 1519. Moctezuma's officials come to meet them.",
               "His painters record the ships, the horses, the guns and the men on cloth, for Moctezuma to see.",
               "Envoys bring gifts: a disc of gold as large as a cartwheel, worked with the sun, and a larger one of silver.",
               "With the gifts comes a message: Moctezuma does not wish them to come to his city."]),
    dict(name="Cempoala", today="Zempoala, Veracruz", place=(-96.408, 19.444), anchor=(-96.385, 19.665),
         label=("stop", 200, 1.4, 20, 1.6), cam=(12, 48, 0.115), look=(-96.41, 19.53),
         text=["Cempoala is a Totonac city that pays tribute to the Mexica. Its ruler tells Cortés how heavy that tribute is.",
               "Cortés has Moctezuma's tax collectors seized, and the Totonacs take his side.",
               "On the coast nearby the Spaniards found a town, Villa Rica de la Vera Cruz.",
               "Some of the men want to sail back to Cuba. Cortés has the ships stripped and run aground.",
               "In August Cortés sets out for Tenochtitlan with three or four hundred Spaniards, fifteen horses, and Totonac warriors and porters."]),
    dict(name="Tlaxcala", today="Tlaxcala", place=(-98.21, 19.33), anchor=None, halt=(-98.24, 19.31),
         via=[(-96.42, 19.45), (-96.92, 19.54), (-97.01, 19.42), (-97.27, 19.47), (-97.56, 19.72), (-97.81, 19.63), (-97.97, 19.47)],
         label=("stop", 20, 1.3, 90, 1.2), cam=(315, 44, 0.15), look=(-98.354, 19.319),
         text=["The march climbs from the coast onto the high plateau, past the Cofre de Perote.",
               "Tlaxcala is a republic of four towns, surrounded by Mexica lands and never conquered by them.",
               "Its warriors fight the Spaniards for about two weeks.",
               "Then the council of Tlaxcala decides to make peace and join them against the Mexica.",
               "Thousands of Tlaxcalan warriors go on with Cortés."]),
    dict(name="Cholula", today="San Pedro Cholula, Puebla", place=(-98.302, 19.058), anchor=None, halt=(-98.29, 19.07),
         label=("stop", 270, 1.3), cam=(282, 44, 0.13), look=(-98.338, 19.034),
         text=["Cholula is a holy city, allied with the Mexica. Its great pyramid, already centuries old, is the largest in the world by volume.",
               "Malintzin is told that the Cholulans plan to attack the Spaniards. The accounts of this disagree.",
               "Cortés gathers the nobles in the courtyard of the temple, and the Spaniards and Tlaxcalans kill them.",
               "Several thousand people of Cholula die in a few hours."]),
    dict(name="Paso de Cortés", today="the pass between Popocatépetl and Iztaccíhuatl", place=(-98.648, 19.087), anchor=None,
         halt=(-98.648, 19.087), via=[(-98.41, 19.16)],
         label=("stop", 180, 1.3), cam=(135, 44, 0.10), look=(-98.648, 19.075),
         text=["The road crosses the mountains between two volcanoes, at about 3,600 m.",
               "Popocatépetl is smoking. Diego de Ordaz, one of the captains, has climbed it partway.",
               "From the pass the Spaniards see the Valley of Mexico: its lakes, and the towns along their shores."]),
    dict(name="Tenochtitlan", today="the centre of Mexico City", place=(-99.133, 19.433), anchor=None, halt=(-99.134, 19.393),
         via=[(-98.766, 19.123), (-98.86, 19.20), (-99.02, 19.222), (-99.005, 19.285), (-99.00, 19.318), (-99.09, 19.357), (-99.123, 19.365)],
         label=("stop", 200, 1.5, 200, 1.5), cam=(45, 40, 0.10), look=(-99.105, 19.379),
         text=["On 8 November 1519 the Spaniards and their allies cross the causeway from Iztapalapa to Tenochtitlan, a city of perhaps 200,000 people.",
               "Moctezuma comes to meet them, carried in a litter under a canopy of green feathers.",
               "Cortés gets down from his horse and goes to embrace him. The lords hold him back: no one touches the ruler.",
               "Cortés gives Moctezuma a necklace of glass beads. Moctezuma gives him two necklaces of shells and gold.",
               "The Spaniards are lodged in the palace of Moctezuma's father, Axayacatl."]),
]

OUTRO = dict(
    name="What followed",
    today="Mexico City",
    look=(-99.08, 19.42), cam=(10, 50, 0.32),
    text=["A week later Cortés takes Moctezuma prisoner in his own city. Moctezuma dies in June 1520; how he died is disputed.",
          "In May 1520 Spaniards kill nobles at a festival. The city rises, and the Spaniards escape across a causeway at night, losing about half their men.",
          "Smallpox, brought from Europe, kills many in the city, among them Moctezuma's successor, Cuitláhuac.",
          "Cortés comes back with Tlaxcalan and other allies and thirteen boats built for the lake. Tenochtitlan falls on 13 August 1521.",
          "Mexico City is built on its ruins. About 1.7 million people in Mexico speak Nahuatl today."],
)

# The closing view pulls back until the whole road and all of this are in the picture: the Valley of Mexico to Cuba.
HOME_BOX = (-99.45, 18.85, -84.75, 22.0)

SHIP_GONE = "Tlaxcala"  # from this stop on the flagship is not drawn: the ships were run aground at Villa Rica
SHIP_KM = 48.0  # length of the model ship on the sheet, in kilometres of ground
