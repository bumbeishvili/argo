"""Napoleon's march on Moscow and back, 1812: the road the army took, where the story halts, what is told there, and
how the camera looks at it.

Edit here, then rerun build_maps.py (the road and the stop names on the sheet) and build_web.py (the story the
page tells). The order of events follows the accounts of the campaign by Ségur, Caulaincourt and Clausewitz, and the
numbers of men are Charles Minard's, as his chart of 1869 gives them (napoleon/make/chart.py).

This story has no ship. Its road is drawn here, place by place (ROAD), and the whole of it is walked: the army
crosses the Niemen, marches east to Moscow, goes south-west to Maloyaroslavets, turns back north to the road it came
by, and walks it west to the Niemen again, over the river at Kovno. Where the way back runs on the way out, the road
runs on it, and Minard's black band of the retreat lies along the middle of his band of the advance (chart.py).

Each stop:
  name, today   the name shown as the heading, and the place today
  place         lon, lat of the place itself (where its marker is printed)
  anchor        None: there is no ship
  halt          lon, lat where the head of the army stops: the nearest point of the road to it, after the last stop's
  label         (class, direction, distance) for the printed name, as in labels.py. No far direction: in the wide views
                the chart's own lettering names the places
  text          the story, kept short: a list of at most three lines, each shown beside the piece of the scene it is about
  cam           (heading, pitch, distance): compass bearing the camera looks towards, degrees above the sheet,
                metres from what it looks at (the sheet is about 2 m wide)
  look          lon, lat the camera looks at
"""

TITLE = "The March on Moscow"
INTRO = ["In June 1812 Napoleon, emperor of the French, invaded Russia.",
         "In 1869 Charles Minard drew the march as a band whose width shows the number of men. His chart is drawn on the map as the story goes on. Each figure on the map stands for 1,000 men."]

# One short line at a time while the map loads
LOADING = ["In 1812 Napoleon ruled most of Europe.", "In 1810 Russia stopped keeping his ban on trade with Britain.",
           "Minard drew his chart in 1869.", "On his chart, 1 mm of band is 10,000 men."]
HINT = "Scroll to follow the march"
RAIL = "Stops on the march"
CLOSE = dict(name="Minard's chart", head=(35.9, 56.85), today="422,000 men crossed the Niemen in June 1812. 10,000 came back in December.")

# The road, place by place (lon, lat). It is smoothed and laid on the ground by build_maps.py. Out: from the camps on
# the left bank of the Niemen over the river at Ponemon, above Kovno, to Vilna, Glubokoe and the upper Dvina, Vitebsk;
# over the Dnieper at Rasasna and up its left bank by Krasny to Smolensk, and over the river there; the old post road by
# Dorogobuzh, Vyazma and Gzhatsk, Borodino, Mozhaisk, and into the west of Moscow. Back: south-west by Fominskoye to Maloyaroslavets, north
# by Borovsk and Vereya to Mozhaisk, the post road west to Smolensk, Krasny, Orsha, Bobr, the Berezina at Studienka,
# Zembin, Molodechno, Smorgon, Oshmyany, Vilna, and Kovno. At Vitebsk it keeps to the left bank of the Dvina; at Kovno it
# goes down between the Neris and the Niemen, through the old town, to the ice. Where it crosses a river that a scene
# shows it goes across as the bridges the scene lays there do.
ROAD = [
    (23.60, 54.74), (23.74, 54.80), (23.86, 54.828), (23.9345, 54.8406),                                 # to the Niemen at Ponemon
    (23.955, 54.884), (23.9755, 54.9274),                                                                # over it, straight across
    (24.05, 54.94), (24.25, 54.915), (24.45, 54.84), (24.80, 54.77), (25.05, 54.73), (25.28, 54.69),    # Vilna
    (25.65, 54.76), (26.10, 54.83), (26.60, 54.93), (27.15, 55.05), (27.69, 55.14),                      # Glubokoe
    (28.20, 55.17), (28.62, 55.17), (29.05, 55.10), (29.45, 55.05), (29.85, 55.10), (30.05, 55.103),    # up the left bank
    (30.16, 55.104), (30.25, 55.118),                                                                  # Vitebsk
    (30.50, 55.02), (30.85, 54.84), (31.15, 54.70), (31.43, 54.60), (31.75, 54.665), (31.97, 54.70),     # over the Dnieper at Rasasna, Krasny
    (32.05, 54.744), (32.05, 54.789), (32.06, 54.834),                                                   # into Smolensk, and over the Dnieper
    (32.45, 54.84), (32.98, 54.84), (33.30, 54.91), (33.65, 55.02), (33.95, 55.12), (34.30, 55.21),     # Dorogobuzh, Vyazma
    (34.70, 55.43), (35.00, 55.55), (35.40, 55.54), (35.65, 55.525), (35.82, 55.52), (36.03, 55.51),    # Borodino, Mozhaisk
    (36.40, 55.55), (36.75, 55.60), (37.10, 55.66), (37.33, 55.705), (37.47, 55.722),                    # Moscow
    (37.40, 55.62), (37.10, 55.50), (36.85, 55.38), (36.70, 55.22), (36.55, 55.08), (36.46, 55.01),     # Maloyaroslavets
    (36.42, 55.11), (36.46, 55.21), (36.30, 55.28), (36.18, 55.34), (36.10, 55.43), (36.03, 55.51),     # Borovsk, Vereya, Mozhaisk
    (35.82, 55.52), (35.65, 55.525), (35.40, 55.54), (35.00, 55.55), (34.70, 55.43), (34.30, 55.21),    # Vyazma
    (33.95, 55.12), (33.65, 55.02), (33.30, 54.91), (32.98, 54.84), (32.45, 54.84),                      # Dorogobuzh
    (32.06, 54.834), (32.05, 54.789), (32.05, 54.744), (31.97, 54.70),                                   # Smolensk, over the Dnieper
    (31.70, 54.64), (31.43, 54.56), (31.00, 54.53), (30.43, 54.51),                                      # Krasny, Orsha
    (30.05, 54.45), (29.70, 54.41), (29.27, 54.34), (28.90, 54.32), (28.60, 54.33), (28.4244, 54.3494), # Bobr, to the Berezina
    (28.352, 54.334), (28.2796, 54.3186),                                                                # over it at Studienka
    (28.18, 54.355), (27.83, 54.42), (27.40, 54.40), (27.10, 54.34), (26.85, 54.31),                     # Zembin, Molodechno
    (26.62, 54.40), (26.40, 54.48),                                                                      # Smorgon
    (26.15, 54.45), (25.94, 54.43), (25.60, 54.55), (25.28, 54.69),                                      # Oshmyany, Vilna
    (25.05, 54.73), (24.80, 54.77), (24.45, 54.84), (24.25, 54.915), (24.05, 54.93), (23.98, 54.926),
    (23.955, 54.922), (23.931, 54.890), (23.905, 54.851),                                              # Kovno, and over the river
]

# Each stop has at most three lines. They are written plainly, in the past tense, for readers whose first language is
# not English: short sentences, common words, a name explained where it first comes, and no flourishes.
STOPS = [
    dict(name="The Niemen", today="the river Nemunas at Kaunas, Lithuania", place=(23.955, 54.882), anchor=None, halt=(23.67, 54.768),
         label=("stop", 200, 1.4), cam=(330, 31, 0.13), look=(23.95, 54.875),
         text=["On 24 June 1812 the French army crossed the Niemen into Russia on three pontoon bridges.",
               "Minard counted 422,000 men. Each figure here is 1,000 men. The cavalry is at the front, with Napoleon behind it.",
               "Two smaller corps crossed after it and later went north. The Russians did not defend the river."]),
    dict(name="Vitebsk", today="Vitebsk, Belarus", place=(30.20, 55.19), anchor=None, halt=(29.93, 55.10),
         label=("stop", 20, 1.3), cam=(0, 31, 0.12), look=(30.33, 55.15),
         text=["The army reached Vitebsk five weeks later. Thousands of horses had died in the heat, and many men were sick or had deserted.",
               "The Russian army camped here and looked ready to fight. It left during the night and kept its fires burning.",
               "The main army had 340,000 men at the Niemen. Minard counted 175,000 here."]),
    dict(name="Smolensk", today="Smolensk, Russia", place=(32.04, 54.78), anchor=None, halt=(31.64, 54.642),
         label=("stop", 200, 1.3), cam=(0, 31, 0.13), look=(31.894, 54.70),
         text=["The Russians held Smolensk, an old walled city on the Dnieper river.",
               "The French attacked the walls on 17 August. About 10,000 of them fell, and the city caught fire.",
               "In the night the Russians crossed the river and went east. Most of the city had burned."]),
    dict(name="Borodino", today="Borodino, Moscow Oblast", place=(35.82, 55.52), anchor=None, halt=(35.80, 55.52),
         label=("stop", 200, 1.3), cam=(0, 31, 0.12), look=(35.86, 55.525),
         text=["On 7 September the Russian army made a stand at Borodino, 110 km west of Moscow. Its guns were dug in on a low ridge.",
               "The French attacked all day. In the afternoon their cavalry took the largest battery.",
               "By night about 70,000 men were dead or wounded. The Russians withdrew towards Moscow."]),
    dict(name="Moscow", today="Moscow", place=(37.617, 55.752), anchor=None, halt=(37.47, 55.722),
         label=("stop", 200, 1.4), cam=(0, 31, 0.14), look=(37.53, 55.745),
         text=["The French entered Moscow on 14 September. Most of its 270,000 people had left.",
               "Fires started that night across the city. Within four days most of it had burned.",
               "Napoleon stayed in the Kremlin for five weeks and waited for the Tsar to make peace. No answer came, and on 19 October the army left Moscow."]),
    dict(name="Maloyaroslavets", today="Maloyaroslavets, Kaluga Oblast", place=(36.466, 55.012), anchor=None, halt=(36.47, 55.02),
         label=("stop", 200, 1.3), cam=(270, 31, 0.12), look=(36.47, 55.025),
         text=["Napoleon went south-west, towards farmland the war had not reached.",
               "At Maloyaroslavets the Russians blocked the road. The town changed hands eight times in one day and burned.",
               "Napoleon turned north, back to the road he had come by. The land along it had no food left."]),
    dict(name="Vyazma", today="Vyazma, Smolensk Oblast", place=(34.296, 55.211), anchor=None, halt=(34.32, 55.215),
         label=("stop", 20, 1.3), cam=(0, 31, 0.12), look=(34.32, 55.225),
         text=["Russian troops and Cossacks, horsemen from the steppe, attacked the column day and night.",
               "The first snow fell on 6 November. Horses died of cold and hunger, and the cavalry went on foot.",
               "100,000 men had left Moscow. At Vyazma Minard counted 55,000."]),
    dict(name="The Berezina", today="the river Byarezina at Studzyonka, Belarus", place=(28.352, 54.334), anchor=None, halt=(28.47, 54.344),
         label=("stop", 20, 1.3), cam=(0, 31, 0.12), look=(28.36, 54.27),
         text=["At the Berezina river three Russian armies closed in. The bridge at Borisov had been burned.",
               "Engineers stood in the icy water through the night to build two bridges. The northern corps joined, and the army crossed under fire.",
               "The bridges were burned on 29 November. Those still on the east bank were left behind."]),
    dict(name="Smorgon", today="Smarhon, Belarus", place=(26.397, 54.479), anchor=None, halt=(26.42, 54.475),
         label=("stop", 20, 1.3), cam=(0, 31, 0.12), look=(26.44, 54.495),
         text=["On 5 December Napoleon left the army at Smorgon and went to Paris by sleigh to raise a new army.",
               "The next day was the coldest. Minard's scale shows 30 degrees of frost, about -37 °C.",
               "Men froze in the night by their fires. Troops from the garrison of Vilna came out to meet the army, and many of them froze too."]),
    dict(name="Kovno", today="Kaunas, Lithuania", place=(23.903, 54.897), anchor=None, halt=(23.975, 54.926),
         label=("stop", 20, 1.4), cam=(270, 31, 0.12), look=(23.91, 54.905),
         text=["On 14 December the last of the army crossed the Niemen at Kovno, where it had entered Russia in June.",
               "Marshal Ney commanded the rear guard. Accounts say he was the last man to cross.",
               "Minard's chart ends here. Of 422,000 men, he counted 10,000 who came back."]),
]

OUTRO = dict(
    name="Minard's chart",
    today="Paris, 1869",
    look=(29.6, 54.45), cam=(0, 46, 0.62),
    text=["Charles Joseph Minard, a French civil engineer, drew this chart in 1869, at 88. The width of the band shows the size of the army: 1 mm for 10,000 men.",
          "The light band is the march to Moscow and the black band the retreat. Below it is the temperature during the retreat, with dates.",
          "Historians now put the total that entered Russia at about 600,000. Russia also lost many soldiers, and many villages were burned."],
)

# The closing view pulls back until the whole road and all of this are in the picture: the chart and its graph of the cold.
HOME_BOX = (23.3, 52.0, 38.3, 57.3)
# The scroll bar moves the march, and nothing else does: about 60 km of road for each screen scrolled between two stops
# (within 0.8 to 8 screens a leg), at one steady pace all the way (even: the share of the way at each end over which it
# eases in and out), with `rest` screens at each stop where it lies still while the stop's scene comes and goes. Stop
# scrolling and it stops; scroll back and it walks back. On a long leg the eye rises a little higher over it (rise;
# 0.26 elsewhere). The 426 km from the Niemen to Vitebsk take about seven screens, the 105 km to Maloyaroslavets two.
PACE = dict(km=60, legs=[0.8, 8], rest=0.4, even=0.2, rise=0.6)

SNOW = dict(start="Vyazma", end="Kovno")   # the ground lies under snow from the first snow, before Vyazma, to the end of the march
SHIP_KM = None   # there is no ship
