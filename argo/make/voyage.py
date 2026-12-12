"""The voyage of the Argo: where she calls, what is told there, and how the camera looks at it.

Edit here, then rerun build_maps.py (the sea route and the stop names on the sheet) and build_web.py
(the story the page tells). The road follows Apollonius of Rhodes' Argonautica, outward voyage only.

Each stop:
  name, today   the ancient name printed on the sheet and shown as the heading; the modern place
  place         lon, lat of the place itself (where its marker is printed)
  anchor        lon, lat where the ship lies: open water close by. None = the ship does not move
                (the last stop is inland; the Argo stays in the river mouth)
  label         (class, direction, distance, far direction, far distance) for the printed name, as in
                labels.py: where it sits in the close views, and in the wide ones (there a class may follow,
                if the name changes ground)
  text          the story, kept short: a list of lines. Each is shown by itself, beside the piece of the
                scene it is about, as that part is acted out (story/scenes.js gives each line its moment)
  cam           (heading, pitch, distance): compass bearing the camera looks towards, degrees above
                the sheet, metres from what it looks at (the sheet is about 2.2 m wide)
  look          lon, lat the camera looks at: a point between the ship and what is acted out there
                (story/scenes.js). Without it the camera looks at the ship
"""

TITLE = "The Voyage of the Argo"
INTRO = ["In the Greek myth, Jason sails from Iolcus to Colchis to bring back the Golden Fleece.",
         "Colchis lay at the eastern end of the Black Sea, in what is now western Georgia."]

# One short line at a time while the map loads: how the Fleece came to be in Colchis
LOADING = ["The Golden Fleece hangs on an oak in Colchis.", "A flying ram once carried Phrixus there from Greece.",
           "His sister Helle fell into the strait below.", "It is called the Hellespont after her.",
           "Phrixus gave the ram's fleece to King Aeëtes.", "A dragon that never sleeps guards it.",
           "In Iolcus, King Pelias sends Jason to fetch it.", "Jason builds the Argo and gathers a crew."]
HINT = "Scroll to follow the voyage"
RAIL = "Stops of the voyage"
# The closing view: its heading, where the heading stands, and its second line ({km}: the road's length, rounded to 50)
CLOSE = dict(name="The road to Colchis", head=(33.4, 37.85), today="about {km} km by sea, from Iolcus to the Phasis")
# Colchis turns to gold when the Argo reaches the Phasis: web/colchis.png says where it lies (build_web.py makes it)
GOLD = dict(picture="colchis.png", stop="Phasis")

STOPS = [
    dict(name="Iolcus", today="Volos, Greece", place=(22.95, 39.37), anchor=(23.02, 39.21),
         label=("stop_pale", 176, 1.3, 40, 2.0, "stop"), cam=(24, 42, 0.22), look=(22.90, 39.36),
         text=["Pelias has taken the throne of Iolcus from Jason's father.",
               "He tells Jason he can have it back if he brings the Golden Fleece from Colchis.",
               "Jason has a ship built, the Argo, and gathers a crew of about fifty. Heracles and Orpheus are among them."]),
    dict(name="Lemnos", today="Limnos, Greece", place=(25.07, 39.88), anchor=(24.86, 39.84),
         label=("stop", 70, 2.3, 100, 1.4), cam=(30, 40, 0.20), look=(25.10, 39.88),
         text=["The first stop is Lemnos, an island where only women live.",
               "Queen Hypsipyle welcomes the crew, and they stay on the island for a long time.",
               "Heracles reminds them of the voyage, and they go back to the ship."]),
    dict(name="Cyzicus", today="Erdek, Turkey", place=(27.87, 40.39), anchor=(27.80, 40.63),
         label=("stop_pale", 284, 1.4, 284, 1.4), cam=(16, 42, 0.21), look=(27.80, 40.56),
         text=["The Argo passes through the Hellespont into the Propontis. King Cyzicus receives the crew with a feast.",
               "After they leave, a storm at night drives the ship back to the same shore.",
               "In the dark the king's people take them for raiders, and the two sides fight.",
               "In the morning the Argonauts find that they have killed King Cyzicus. They bury him and mourn."]),
    dict(name="Cius", today="Gemlik, Turkey", place=(29.15, 40.43), anchor=(28.83, 40.47),
         label=("stop_pale", 318, 1.3, 318, 1.3), cam=(6, 42, 0.21), look=(29.10, 40.46),
         text=["At Cius, Hylas, the young companion of Heracles, goes to a spring for water.",
               "The nymph of the spring pulls him into the water.",
               "Heracles goes to look for him and does not come back to the ship.",
               "The Argo sails on without Heracles."]),
    dict(name="Clashing Rocks", today="mouth of the Bosphorus, Turkey", place=(29.11, 41.235), anchor=(29.75, 41.82),
         label=("stop", 116, 4.3, 80, 3.0), cam=(24, 38, 0.30), look=(29.57, 41.66),
         text=["At the entrance to the Black Sea stand the Clashing Rocks, two cliffs that close on any ship passing between them.",
               "The seer Phineus has advised Jason to send a dove through first. The rocks catch only its tail feathers.",
               "The crew row through as the rocks open again. The rocks close on the end of the stern.",
               "After this the rocks stay fixed in place."]),
    dict(name="Heraclea", today="Karadeniz Ereğli, Turkey", place=(31.42, 41.28), anchor=(31.36, 41.45),
         label=("stop", 90, 4.8, 90, 3.9), cam=(344, 42, 0.22), look=(31.47, 41.36),
         text=["In the land of the Mariandyni two of the crew die.",
               "The seer Idmon is killed by a wild boar.",
               "The helmsman Tiphys dies of an illness.",
               "Ancaeus takes over the steering oar."]),
    dict(name="Thermodon", today="Terme, Turkey", place=(36.98, 41.22), anchor=(37.05, 41.42),
         label=("stop", 90, 4.8, 90, 3.2), cam=(6, 42, 0.30), look=(37.15, 41.27),
         text=["East of Sinope the ship passes the mouth of the river Thermodon, the country of the Amazons.",
               "Next along the coast live the Chalybes, who mine and work iron.",
               "The wind is behind them, and the Argo does not land."]),
    dict(name="Isle of Ares", today="Giresun Island, Turkey", place=(38.435, 40.93), anchor=(38.42, 41.11),
         label=("stop", 90, 5.0, 90, 5.0), cam=(20, 40, 0.21), look=(38.46, 41.06),
         text=["On the Isle of Ares live birds that drop sharp bronze feathers on the ship.",
               "Some of the crew hold shields over the rowers, and all of them shout until the birds fly off.",
               "On the island they meet four shipwrecked brothers, grandsons of King Aeëtes of Colchis, who join them as guides."]),
    dict(name="Phasis", today="the Rioni at Poti, Georgia", place=(41.67, 42.15), anchor=(41.50, 42.17),
         label=("stop", 176, 2.4, 176, 2.4), cam=(20, 42, 0.33), look=(41.82, 42.42),
         text=["The ship passes below the Caucasus, where Prometheus is chained to a rock.",
               "At night the Argo enters the river Phasis and anchors among the reeds.",
               "They have reached Colchis."]),
    dict(name="Aia", today="Kutaisi, Georgia", place=(42.70, 42.27), anchor=None,
         label=("stop", 322, 1.5, 322, 1.5), cam=(14, 44, 0.29), look=(42.20, 42.22),
         text=["Aeëtes, king of Colchis and son of the sun god, receives the Argonauts. In return for the Fleece he asks Jason to yoke two fire-breathing bulls and sow a field with dragon's teeth.",
               "Medea, the king's daughter, is known for her knowledge of healing plants. She decides to help Jason and gives him an ointment that protects him from fire.",
               "Jason yokes the bulls and ploughs the field.",
               "Armed men grow from the teeth. Jason throws a stone among them, and they fight each other.",
               "At night Medea sings the dragon that guards the Fleece to sleep.",
               "Jason takes the Fleece from the oak, and Medea sails with the Argonauts."]),
]

OUTRO = dict(
    name="Behind the story",
    today="Colchis, western Georgia",
    look=(43.35, 42.25), cam=(0, 58, 1.02),
    text=["The story was already well known when the Odyssey was composed. The poem mentions the Argo by name.",
          "Colchis was a real kingdom in what is now western Georgia, known in the ancient world for its gold and its metalwork.",
          "In Svaneti people collected gold from mountain streams with sheepskins. This may be where the story of the Golden Fleece comes from."],
)

# The closing view pulls back until the whole road and all of this are in the picture: Georgia, west, south, east, north.
HOME_BOX = (39.98, 41.05, 46.74, 43.59)

SHIP_KM = 46.0  # length of the model ship on the sheet, in kilometres of ground (the real Argo would be invisible)
