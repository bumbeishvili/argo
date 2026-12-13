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
INTRO = ["In June 1812 Napoleon, emperor of the French, invades Russia with the largest army Europe has ever seen.",
         "In 1869 Charles Minard drew its march as a band as wide as the army. His chart appears on the map as the story goes, and in full from far off. Each figure on the map is 1,000 men."]

# One short line at a time while the map loads
LOADING = ["The army gathers on the river Niemen.", "Napoleon rules most of Europe.", "Tsar Alexander will not obey him.",
           "Minard drew his chart in 1869.", "One millimetre of band is 10,000 men."]
HINT = "Scroll to follow the march"
RAIL = "Stops on the march"
CLOSE = dict(name="Minard's chart", head=(35.9, 56.85), today="422,000 men crossed the Niemen in June 1812; 10,000 came back in December")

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

# Each stop has at most three lines. They are written for readers whose first language is not English: short
# sentences, common words, and a name explained where it first comes.
STOPS = [
    dict(name="The Niemen", today="the river Nemunas at Kaunas, Lithuania", place=(23.955, 54.882), anchor=None, halt=(23.67, 54.768),
         label=("stop", 200, 1.4), cam=(330, 31, 0.13), look=(23.95, 54.875),
         text=["On 24 June 1812 Napoleon's army crosses the river Niemen into the Russian Empire, on three bridges of boats.",
               "Minard counts 422,000 men. Each figure here is 1,000 men. The horsemen ride in front, and Napoleon behind them.",
               "Two smaller armies follow it, and will turn north. The Russians do not defend the river."]),
    dict(name="Vitebsk", today="Vitebsk, Belarus", place=(30.20, 55.19), anchor=None, halt=(29.93, 55.10),
         label=("stop", 20, 1.3), cam=(0, 31, 0.12), look=(30.33, 55.15),
         text=["Five weeks later the army reaches Vitebsk. In the summer heat thousands of horses die, and many men fall sick or leave the ranks.",
               "Here the Russians seem ready to fight at last. In the night they march away, and leave their campfires burning.",
               "The main army had 340,000 men at the Niemen. Minard counts 175,000 here."]),
    dict(name="Smolensk", today="Smolensk, Russia", place=(32.04, 54.78), anchor=None, halt=(31.64, 54.642),
         label=("stop", 200, 1.3), cam=(0, 31, 0.13), look=(31.894, 54.70),
         text=["The Russians hold Smolensk, an old city with high walls on the river Dnieper.",
               "On 17 August the French attack the walls. About 10,000 of them fall, and the city catches fire.",
               "In the night the Russians cross the river and march east. The French find a burnt city."]),
    dict(name="Borodino", today="Borodino, Moscow Oblast", place=(35.82, 55.52), anchor=None, halt=(35.80, 55.52),
         label=("stop", 200, 1.3), cam=(0, 31, 0.12), look=(35.86, 55.525),
         text=["On 7 September the Russian army stands and fights at Borodino, 110 km west of Moscow. Its guns are dug in on a low ridge.",
               "All day the French attack. In the afternoon their cavalry takes the largest battery.",
               "By night about 70,000 men are dead or wounded. The Russians fall back, and the road to Moscow is open."]),
    dict(name="Moscow", today="Moscow", place=(37.617, 55.752), anchor=None, halt=(37.47, 55.722),
         label=("stop", 200, 1.4), cam=(0, 31, 0.14), look=(37.53, 55.745),
         text=["On 14 September the French march into Moscow. Most of its 270,000 people have left.",
               "That night fires break out all over the city. In four days most of it burns.",
               "Napoleon waits in the Kremlin for five weeks, but the Tsar does not answer. On 19 October the army leaves Moscow."]),
    dict(name="Maloyaroslavets", today="Maloyaroslavets, Kaluga Oblast", place=(36.466, 55.012), anchor=None, halt=(36.47, 55.02),
         label=("stop", 200, 1.3), cam=(270, 31, 0.12), look=(36.47, 55.025),
         text=["Napoleon marches south-west, towards farmland that the war has not stripped.",
               "At Maloyaroslavets the Russians bar the way. The town changes hands eight times in one day, and burns.",
               "Napoleon turns north, back to the road he came by. There is no food left along it."]),
    dict(name="Vyazma", today="Vyazma, Smolensk Oblast", place=(34.296, 55.211), anchor=None, halt=(34.32, 55.215),
         label=("stop", 20, 1.3), cam=(0, 31, 0.12), look=(34.32, 55.225),
         text=["Russian troops and Cossacks, horsemen from the steppe, attack the column day and night.",
               "On 6 November the first snow falls. Horses die of cold and hunger, and the horsemen go on foot.",
               "100,000 men left Moscow. At Vyazma Minard counts 55,000."]),
    dict(name="The Berezina", today="the river Byarezina at Studzyonka, Belarus", place=(28.352, 54.334), anchor=None, halt=(28.47, 54.344),
         label=("stop", 20, 1.3), cam=(0, 31, 0.12), look=(28.36, 54.27),
         text=["At the river Berezina three Russian armies close in. The bridge at Borisov has been burnt.",
               "Engineers have stood all night in the icy water to build two bridges. The army from the north joins, and all cross under fire.",
               "On 29 November the bridges are burnt. Those still on the east bank are left behind."]),
    dict(name="Smorgon", today="Smarhon, Belarus", place=(26.397, 54.479), anchor=None, halt=(26.42, 54.475),
         label=("stop", 20, 1.3), cam=(0, 31, 0.12), look=(26.44, 54.495),
         text=["On 5 December Napoleon leaves the army at Smorgon, and hurries to Paris by sleigh to raise a new army.",
               "The next day the cold is at its worst. Minard writes thirty degrees of frost on his scale, about -37 °C.",
               "Men freeze in the night by their fires. Men from the garrison of Vilna come to meet the army, and freeze too."]),
    dict(name="Kovno", today="Kaunas, Lithuania", place=(23.903, 54.897), anchor=None, halt=(23.975, 54.926),
         label=("stop", 20, 1.4), cam=(270, 31, 0.12), look=(23.91, 54.905),
         text=["On 14 December the last of the army crosses the Niemen at Kovno, where it came into Russia in June.",
               "Marshal Ney commands the rear guard. It is said that he is the last man to cross, musket in hand.",
               "Minard's chart ends here. Of 422,000 men, he counts 10,000 who come back."]),
]

OUTRO = dict(
    name="Minard's chart",
    today="drawn in Paris in 1869",
    look=(29.6, 54.45), cam=(0, 46, 0.62),
    text=["Charles Joseph Minard, a French engineer, drew this chart when he was 88. The band is as wide as the army: one millimetre for every 10,000 men.",
          "The light band is the march to Moscow, the black band the way back. Under it he drew the cold of the retreat, with its dates.",
          "Historians now count about 600,000 men who came into Russia in all. Russia too lost many soldiers, and many villages were burnt."],
)

# The closing view pulls back until the whole road and all of this are in the picture: the chart and its graph of the cold.
HOME_BOX = (23.3, 52.0, 38.3, 57.3)
# The army walks the road at an even pace: about 185 km for each screen scrolled between two stops, whether the leg
# is the 105 km from Moscow to Maloyaroslavets or the 426 km from the Niemen to Vitebsk (within 0.6 to 2.4 screens).
# However fast the reader scrolls, the march goes no faster than 0.15 of the window's width a second (view), so that the
# column walks rather than flies, and on a long leg the eye rises higher over it (rise; 0.26 elsewhere) to see more of
# the road at once: the 426 km to Vitebsk take about 13 seconds, the 105 km to Maloyaroslavets about 5.
PACE = dict(km=185, legs=[0.6, 2.4], view=0.15, rise=0.6)

SNOW = dict(start="Vyazma", end="Kovno")   # the ground lies under snow from the first snow, before Vyazma, to the end of the march
SHIP_KM = None   # there is no ship
