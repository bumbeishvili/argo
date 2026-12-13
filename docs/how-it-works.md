# How it works

What the project is and how to open it are in the [README](../README.md).

Each story is told on its own relief map, built from real elevation data and lit in Blender (Cycles) like a
photographed tabletop model: rough matt paper, the land standing up from the sea like a cut-out so every coast and
mountain throws a long shadow on the water, and the whole sheet crossed by broad soft bands of light and shade. One
engine runs every story; a story is a folder of its own.

| | |
|---|---|
| `index.html` | the list of stories, each shown by a short clip; nothing of a story's map loads until its page is opened |
| `engine/` | what every story's page runs on: `engine.js` (the map, the ship, the camera, the words), `stagecraft.js` (the shared ways of acting: walking, fighting, landing, smoke), `kit.js` (props built in the page: fire, smoke, reeds, shields, the gangplank, spades), `page.js` and `story.css` (the page round the map), the fonts and three.js |
| `<story>/index.html` | the story's page: scroll to follow it, move the mouse to lean the view, "Explore the map" to move and zoom by hand |
| `<story>/scenes.js` | what is acted out at each stop, and which line of the text goes with it |
| `napoleon/sound.js` | the march on Moscow's sound, made in the page: volleys, cannon, the clash of a melee, feet and hooves on the road |
| `<story>/make/` | what the story's map is built from (see Rebuilding) |
| `<story>/web/` | what its page loads: the baked sheet, the heights, the ship, the figures, the story's text |
| `<story>/card.mp4`, `card.jpg` | its clip and still on the list of stories |
| `tools/` | everything that builds a map, a ship, the figures and the clips, for whichever story is named |

The three stories are `argo/`, the voyage of the Argo, `cortes/`, Cortés's road to Tenochtitlan, and `napoleon/`,
Napoleon's march on Moscow and back in 1812, with Minard's chart of it drawn over the map.

## The page

Nothing has to be built or installed to open the pages: they are plain files. Any static host serves the folder
as it is (on GitHub: Settings, Pages, deploy from the `main` branch, folder `/`). The list of stories loads about
3 MB: the three stills, one font and the three clips, which play only while they are on screen and not at all for
someone who asks for less motion or to save data. A story's page fetches about 50 MB when it is opened, most of it
the baked sheet. While that comes, the page shows how far it has got, in per cent, and one short line at a time
from the story's own `LOADING` list.

"Explore the map" leaves the story for a free look: drag to move the map, scroll (or pinch) to zoom on the spot
under the cursor, double-click to come closer. North stays up; there is no turning.

The page computes almost no light of its own. Cycles renders the whole sheet once from straight above
(`web/lit.jpg`, 11,264 px wide) and the page lays that picture back over the relief, so what you look at is the
render. Per frame it adds only the ship, the figures of the scene on stage, the shadows they throw on the sheet,
the red line of the road travelled so far, the graticule, the larger names of the wide views, and the lens blur.
Ship and figures are lit with the same sun, fill and tone curve as the bake. A small picture, `web/shade.png`,
tells them how much of that sun reaches the place where they stand: how much the shade card lets through there,
and the height at which the sun clears the mountains towards it. So a figure in a valley's shadow is in shadow, a
tall rock rises out of it into the light, and nothing throws a shadow where the sheet is already dark.

Everything that stands on the sheet throws a shadow on it. The ships and the pieces of the scene on stage are
drawn once more as the sun sees them, and the ground, the lettering and the pieces themselves look that picture
up; a shadow is soft in proportion to its distance from what casts it, and as dark as the bake would have made it
(the ground's colour is taken back through the bake's tone curve, relit, and brought forward again). A second
picture, taken from straight above, gives the soft shade close round a hull, a foot or a furnace where the thing
hides part of the sky. Both pictures hold only what is on stage (a ship that waits out of sight for its scene is
left out, or it would stretch them across the whole sea and leave the ship on stage a few dots). Both keep to a
fixed grid and are read with a smooth filter, so shadows do not flicker or crawl while figures walk or the view
moves. While anything moves the page draws at about two-thirds size to stay smooth, and redraws at full size the
moment it rests. A machine that cannot hold the full-size picture while a scene plays keeps to the lighter one.

Every figure of one kind is drawn at once, as copies of one shape (a crowd, `Crowd` in `engine/engine.js`). A
scene says where each copy stands, or hides it, in the crowd's own lists; before each frame is drawn the crowd
packs the copies that are shown to the front, and only those are drawn and sent to the graphics card. So the
four hundred of the march on Moscow, of whom most are hidden or lying in any one view, cost only what is on the
sheet.

## Rebuilding

Only needed to change a map itself. It takes Python 3 with numpy, scipy and Pillow, Blender 4 for the light, and
(for the names on the sheet) two fonts that come with macOS, DIN Condensed and Avenir Next Condensed; other fonts
can be set at the top of `tools/build_maps.py`. Every tool takes the story's folder name first (or `STORY=cortes`
in the environment). The working folders `data/` (downloads, shared), `build/<story>/` and `renders/<story>/` are
made by these steps and are not in the repository.

```sh
B=/Applications/Blender.app/Contents/MacOS/Blender
S=cortes                              # or argo, or napoleon

python3 tools/fetch_data.py $S        # once: elevation tiles and Natural Earth vectors into data/     (minutes)
python3 tools/build_maps.py $S        # the printed sheet, the names, the heights, the road -> build/$S/  (~1 min)

# stills, into renders/$S/ (the views are listed in $S/make/look.py)
$B -b --factory-startup --python tools/build_scene.py -- $S --view voyage --width 4480 --samples 160 --step 2

# the story page: the ship, then the baked light, then pack both for the page
$B -b --factory-startup --python tools/build_ship.py -- $S                                          # a few seconds
$B -b --factory-startup --python tools/build_scene.py -- $S --bake 11264 --tiles 3 --samples 64 --step 2   # 20-25 min
python3 tools/build_figures.py $S     # the people, animals, buildings and props of the scenes             (~2 min)
python3 tools/build_web.py $S         # --story: only map.json again, after editing voyage.py
                                      # --shade: only the sun map (web/shade.png) again

# the names of the wide views only: no light to bake, a few seconds
python3 tools/build_maps.py $S --far && python3 tools/build_web.py $S --far

node tools/shoot.mjs $S               # optional: a screenshot of every stop into renders/$S/, and the redraw speed
node tools/record.mjs $S              # the clip and still for the list of stories (needs ffmpeg with libx264)
```

The march on Moscow has no ship: skip `build_ship.py` for it. Its chart and its snow are drawn by
`napoleon/make/extras.py` (with Minard's numbers from `napoleon/make/chart.py`), which `build_web.py` runs.

The Cortés map was baked with `--step 3`: its elevation tiles are one zoom level finer than the Argo's, so every
third pixel gives about the same mesh. For a quick look while changing things: `--width 1000 --samples 48 --step 4`
renders a view in about 20 seconds. `build_ship.py -- $S --look` renders the ship alone on plain paper
(`renders/$S/ship_look.png`).

`record.mjs` films only the map, not the words over it, from the shots listed in `<story>/make/card.json` (the
format is at the top of the tool). It draws every frame on a clock it moves on itself, one frame at a time, so
the clip plays smoothly however slowly the machine draws. Set `FFMPEG` if the ffmpeg on the PATH is not the one
to use.

## Changing things

| To change | Edit | Then rerun |
|---|---|---|
| The stops, their text, where the ship lies or the company halts, how the camera looks at each | `<story>/make/voyage.py` | `build_maps.py` (if a stop or its name moved), `build_web.py` |
| Other names: towns, peaks, seas, countries | `<story>/make/labels.py` | `build_maps.py`, then render or bake |
| Where a name sits in the wide views, or whether it is printed there at all | the far direction and distance of its row in `labels.py` (stops: `label` in `voyage.py`) | `build_maps.py --far`, `build_web.py --far` |
| The area covered, the elevation tints, which country is printed in colour, the rivers drawn, the lakes of 1519 | `<story>/make/region.py` | everything, from `fetch_data.py` (tints and lakes: from `build_maps.py`) |
| Ink colours, font sizes | the tables at the top of `tools/build_maps.py` | `build_maps.py`, then render or bake |
| Relief height, sun direction and height, the shade pattern, paper grain, still cameras | `<story>/make/look.py` (it starts from `tools/lookbase.py`) | render or bake |
| The ship's shape and colours | `<story>/make/ship.py` (built with `tools/shipwright.py`) | `build_ship.py` |
| What happens at a stop, and when each line of text shows | `<story>/scenes.js` | nothing |
| A figure's build, clothes or colours; a new figure | `<story>/make/cast.py` (the `cast()` table at the end; the sculpting tools are in `tools/sculpt.py`) | `build_figures.py` |
| The clip on the list of stories | `<story>/make/card.json` | `record.mjs` |
| Minard's chart: his numbers, the width of a band, where his lettering and title stand | `napoleon/make/chart.py` | `build_web.py` |
| How strongly the chart shows at each camera height (`CHART`) | the constants at the top of `engine/engine.js` | nothing |
| The typeface | the `@font-face` rules at the top of `engine/story.css`, files in `engine/fonts/` | nothing |
| How many km of the march on Moscow a screen of scrolling takes, how long a leg may be, how long the reader rests at a stop, how high the eye rises over a long leg (`PACE`) | `napoleon/make/voyage.py` | `build_web.py --story` |
| How fast the story scrolls, how far the mouse leans the view, how strong the lens blur is (`LENS`), how "Explore the map" behaves (`ROAM`), how dark the graticule is (`GRID`), at what height the larger names take over (`FAR_NAMES`) | the constants at the top of `engine/engine.js` | nothing |

`build_maps.py` also writes `build/<story>/preview_flat.jpg`, the whole sheet with no light on it but with names
and road, which is the quick way to check placement without rendering; `preview_far.jpg` is the same for the names
of the wide views. The build lists the names that run into each other, and for the wide views those that run into
the road. To try a look setting once without editing the file:
`... build_scene.py -- $S --view voyage --set SUN_ELEVATION=18 --set GOBO_SEED="(1,2,3)"`.

After any change to the sheet or the light, the page needs its bake redone (the bake, `build_figures.py` if the
figures changed, and `build_web.py`).

## A new story

Make a folder beside `argo/` and `cortes/` with a `make/` folder in it, starting from the story nearest to it:
`region.py` (the ground covered), `voyage.py` (title, stops, text, cameras), `labels.py`, `look.py`, `ship.py` and
`cast.py`. Copy a story's `index.html` and change its title and description, write its `scenes.js` (what a scene
is, and the shared ways of acting, are described at the top of `engine/stagecraft.js`), run the steps under
Rebuilding, and add a card for it to the top `index.html` with a `card.json` and `record.mjs`.

## How it is put together

- **Ground**: Mapzen "terrarium" elevation tiles (SRTM underneath; about 225 m per pixel for the Argo's sheet and
  145 m for the Cortés sheet), stitched, with the sea flattened. The land stands 260 m above the sea sheet, like a
  cut-out slab, so every coast casts a shadow on the water. Relief is exaggerated 6 times.
- **The sheet** is one large texture with no shading in it: elevation tints for the story's own country (Georgia
  for the Argo, Mexico for Cortés), the same land in dark ink for everyone else, rivers, borders and a two-degree
  grid. Mexico's tints keep the high plateau, 2,000 to 2,500 m, pale like open country, because most of its story
  happens up there; only the mountains above it turn dark.
- **The lakes of the Valley of Mexico**, drained since the 17th century, are put back as they were in 1519: inside
  an outline, every place lower than the old lake floor is water, levelled a little below its shore. The island
  city and its causeways to Iztapalapa, Tlacopan and Tepeyac are drawn from the plans of the 1520s.
- **The graticule** on the page is drawn by the page, over the faint one in the baked picture. A baked hairline
  is lost in a view of the whole sea and goes soft in a close one; drawn per frame it is as wide as a printed line
  would be but never under about a pixel. It is clear on the sea and a whisper on land, and it multiplies what is
  under it, so it keeps the paper's grain and shade.
- **Names** are not printed on the ground. A name that crosses rough mountains breaks up when seen from the side,
  so all lettering lies on its own smooth surface that rests on the summits and equals the ground wherever the
  ground is flat. From above it looks printed; from the side it stays readable.
- **The map carries its names twice.** The camera's distance changes about tenfold between a stop and the opening
  view, and no one size of lettering reads at both. The first set, lit by Cycles, is sized for the stops. The
  second (`web/names_far.png`) is for the wide views: fewer names, about two and a half times as large, with their
  own dots and leader lines. It is plain ink that the page lights itself with the sheet's sun and shade, so it
  needs no bake. The page changes from one set to the other at a camera height of about 1,000 km.
- **Light**: a low sun (15 degrees above the sheet for the Argo) and a card with soft holes high above the sheet.
  The card makes the broad bands of light and shade; its height makes them soft.
- **The road** is not drawn by hand. At sea, from each anchorage to the next it is the cheapest way over the water
  that keeps a ship length off the shore where there is room and still within sight of land, the way a galley
  coasted; the Argo's two straits are narrower than the map can hold open by itself, so a channel is kept clear
  through each. On land (Cortés's march) it is the cheapest way over the ground from the shore to each halt,
  through the places named on the way. On land the red line has three times as many points as at sea, so that it
  lies on the ground over ridges and valleys.
- **The ships** are built from numbers in each story's `ship.py`: waterline models, as if cut to stand on a
  tabletop map. The Argo is a fifty-oared galley 46 km long on the sheet; Cortés's flagship is a three-masted nao
  of 34 km with a red cross on the mainsail, and the other ten ships of his fleet are smaller copies of her. The
  fleet keeps to one way over the water, so that no ship ever crosses another's path: in from Havana along the
  north coast of Cuba, then the flagship's own road, every other ship a few kilometres to either side of it. Where
  her road doubles back on itself (in to a berth and out the way she came), the fleet's way leaves it and turns
  across on arcs no tighter than 24 km, through open water, by the shortest such path (a Dubins path). Where each
  ship is depends only on where the story is, so scrolling back takes them back the way they came. At the cape they
  come in one after another and anchor in two lines behind her; at Cozumel they wait out of the picture; at Ulúa
  and Cempoala they lie in line behind her, in view, and at Cempoala they turn in and run up the beach one after
  another. Hulls nearer than their width allows are eased apart. A reader who scrolls on before the gathering at the
  cape is over has the last of them follow at four times her pace, so that none is left far behind to come up all
  at once later.
- **On foot**: where Cortés's road leaves the sea, the flagship stays at Villa Rica and the story goes on with the
  company: Cortés on horseback, the riders, Malintzin and Aguilar, the friar, soldiers, pikemen, the gun, porters
  and Totonac warriors, three abreast, and from Tlaxcala a file of Tlaxcalan warriors beside them. The column
  walks as the reader scrolls, waits at Cempoala until the march begins, and halts on the causeway short of
  Xoloc, where Moctezuma comes out to meet it. Before the landing at Cempoala it is aboard and nowhere on land;
  there the Spaniards come down the plank, and the Totonacs who go with them stand in their town's square until
  they fall in. Each stop borrows the members it needs and hands them back to the column over the next 10 km of
  road. What the company was still to do at a stop the reader has gone on from is done hurried (three seconds of
  its part for every kilometre the story has gone), so that no one is left behind, aboard or in a town, to appear
  later from nowhere. The company is always drawn at its full size: a scene's people and houses grow in and out
  with the scene, but the company is not part of any one place. At Tenochtitlan it goes into the city as it
  marches, three abreast, along the road and up the causeway, and in at the palace. The ships that were run aground
  lie in a row up the beach; from Tlaxcala on the flagship is not drawn.
- **Minard's chart** (the march on Moscow) is drawn on the ground by the page, from two pictures the size of the
  sheet: `web/chart.png` (the band going out, the band coming back, and his lettering, title and cold graph, one
  to a colour) and `web/chart_at.png` (for each spot of it, how far along the road the march must have come before
  it is drawn). So the band is laid down behind the army as it marches, a scene that takes the column on (over a
  river, out of a city) draws it as far as the column goes, and once the story is over all of it is there. Close to
  the ground the band going out is a faint tan wash and the band coming back a dark trail the column walks in; the
  higher the camera stands, the stronger the bands, and from about 200 km up his lettering, the temperatures and his
  title come up, while the map's own names give way to his. The bands are as wide as Minard drew them, 0.16 km for
  every thousand men, along the real road rather than his straightened one. The opening view shows the whole of
  it; as the eye comes down to the Niemen what the march has not yet come to fades, to be drawn again as it comes.
- **The army** is one figure for every thousand men, as Minard counts them: 422 cross the Niemen (340 of the main
  army, 60 of the second corps and 22 of the third, which went north), with 84 horses under the horsemen; the
  garrison of Vilna, two more, joins beyond Smorgon. The horsemen ride at the head, then Napoleon, then the foot,
  and Ney last. Whenever Minard's number at a point of the road falls below what the figures stand for, the next
  to fall goes down there (the Guard last) and lies where he fell, so the road behind the army is strewn with the
  dead in the proportion he counted. The horses die faster than the men, as they did, from the heat of the first
  weeks on: a horse lies where it dropped, and its rider walks on. The dead of the battles are those the
  scenes show falling, and the Russians who fall lie on the field after it. Those who fell before the first snow
  lie under it while it lies (from before Vyazma to Kovno) and are seen again in the afterword. The second corps
  comes back from the north at the Berezina, the third at Kovno. Napoleon rides a grey beside the column until
  Smorgon, where he gets down and leaves in a sleigh. Where the column crosses a river or goes through a town it
  closes up into lanes, to a bridge or down a street kept clear of houses, and opens out again beyond; a man
  falls back into the lane over a stretch longer than he falls back by, and closes up again more gently still,
  so that none is ever much faster than the column. The roads are laid to cross each river straight.
- **The march's pace**: the scroll bar alone moves the march, forward and back, and the march stops when the
  scroll bar stops. A screen of scrolling takes the army about 60 km, at one steady pace along each leg (within
  0.8 and 8 screens a leg, with 0.4 of a screen at each stop where it lies still: `PACE` in
  `napoleon/make/voyage.py`). Over a long leg the eye rises a little higher to see more of the road. The 426 km
  from the Niemen to Vitebsk take about seven screens, the 105 km from Moscow to Maloyaroslavets about two. A
  stop's scene plays while the reader rests there; what it was still doing when the reader went on runs on 2 s
  for each km scrolled past the stop, and back when the reader scrolls back.
- **Those who go away** out of the picture (the Russians who march off, the Cossacks driven off, Napoleon's
  sleigh) are not drawn once they are out of it, nor once their way is done, until the reader scrolls back to
  where they went; so nobody stands about where his way ended when the eye comes on along the road.
- **The rivers** a stop stands on are drawn as water over the map's own line, along the whole stretch in view and
  narrowing at its ends into that line: slate blue and deepest in the middle, a dark wet edge and a pale strand,
  with streaks drifting downstream. At Vyazma and the Berezina the water is dark between banks of snow, with
  plates of ice going down the Berezina; at Kovno the Niemen and the Neris are ice, still and cracked. Bridges lie
  straight from bank to bank, one to a lane, with open water between them.
- **The figures** are sculpted with `tools/sculpt.py` from rounded forms that melt into each other (limbs, chest,
  folds of cloth), so a body is one skin and not stacked parts. They are meant to look like small models of pale
  clay standing on the sheet, washed with the sheet's own inks. Rocks, islets and Prometheus's crag are cut like
  the relief itself. The tool also works out, for every vertex, how much sky it sees, which gives the soft shade
  under arms, in folds and near the ground. A person is 7.5 km tall on the sheet; in the march on Moscow 2.9 km,
  so that four hundred fit on the road, with Napoleon 4.5 km and Ney 3.8 km, and the many are cut coarser than the
  few, so that they cost less to draw. Places and buildings are
  stretched for the same reason: the distances at a stop are those that let the figures be told apart, not those
  of the ground.
- **Set pieces** show how a scene is put together. The forges of the Chalybes: a furnace of clay with a stone
  footing, two pot bellows, an anvil stone with the bloom on it, and a levelled yard that all of it stands on, so
  that nothing is half sunk in the rough land. Moctezuma's litter: a seat on two poles under a canopy of green
  feathers, with four bearers who are figures of their own and walk in step under it.
- **Towns** in the Cortés story are laid out in blocks along streets (`town` in `cortes/scenes.js`): flat-roofed
  houses, courtyard houses, temples, gardens with a tree, and an open square in the middle, with the places where
  the action happens left clear, and lanes left clear along every way someone walks through the town and along
  the road the column takes through it: a figure is taller than a house, so one drawn in a house looks wrong. The map's relief is raised, so its plains are seldom flat: a house is set into
  the slope, its uphill side a little buried, on a stone footing that reaches down to the lowest ground under it.
  A lot too steep for that becomes a garden. The towns of the march on Moscow are izbas, town houses and churches
  laid out the same way: the column goes through each down a street kept clear, a battle in a town is fought on
  its square (at Maloyaroslavets the Russians come up the main street in a column three abreast and spread out on
  it), and no house stands where anyone lies: a lot where a man or a horse falls is given up.
- **The burials** at Cyzicus and Heraclea are acted out with tools. The dead man lies where he fell, or is carried
  from the ship on a bier and set down. Two of the crew throw earth on him a spadeful at a time, and the barrow is
  as high as the earth thrown so far. The barrow is laid over the ground (`drape` in `argo/scenes.js`), so it lies
  on a ridge or a slope as loose earth does, with no rim in the air and none buried.
- **How they move**: legs swing in step with the ground covered, and each arm turns at the shoulder, so a figure
  can point, greet, strike, carry, lift a shield or let a sword hang. Every movement in a scene is one of those
  and belongs to the line of the tale beside it; nothing hops, sways or shakes to look alive. The dead fall once
  and lie still. A stride lengthens with speed, as a real one does, and legs never turn over faster than a
  runner's: a figure carried along faster than anyone runs (a reader scrolling hard) closes its legs and glides
  rather than pedalling.
- **Sound** (the march on Moscow only): a speaker button above "Explore the map" turns it on; it is off until the
  reader turns it on, and stops while the page is out of sight. Every sound is made in the page, with no files:
  each volley and gun of a scene is heard as its smoke comes, from its side of the window, fainter when it is out
  of the picture, but only while the scene's clock runs at its own pace (when the reader's scroll carries the
  battle on as they leave, or back as they return, its smoke is seen and its guns are not heard); a melee is heard while men fight, as loud as there are fighters; and under it the tramp of feet
  (a crunch in the snow) and the hooves of the horse, as many as are walking. Anything that goes wrong with it
  turns it off and leaves the page as it was.
- **Staging**: every stop is laid out for its own camera, as the window sees it. Groups stand in rows across the
  picture, far enough apart that no one stands before another; two sides that meet in battle face each other
  across the picture, each line running on a slant away from the eye so that its men stand side by side; ships,
  towns and set pieces each keep to their own part of the picture, clear of the figures. At Cempoala the eye looks
  down the coast, so the fleet lying at anchor along it is seen running aground; at the pass it looks west between
  the two volcanoes towards the valley.
- **Ship and shore**: at a stop where a crew lands, the ship is brought in until her side is a few kilometres off
  the ground, and a gangplank is laid from the rail to the nearest dry spot. Whoever comes down the plank is seen
  coming down it, and goes back up it before the stop is over, one behind another, the nearest first. The only
  ones left ashore are those the tale leaves there: Hylas, Heracles and the dead, and Cortés's company once it
  marches inland. A scene can also send the ship out along her road and bring her back (`fx.out`), or hide her
  (`fx.gone`).
- **The Clashing Rocks** stand in the mouth of the Bosphorus, each with its foot on its own shore, so the only
  way from the strait to the Black Sea is between them. Their places are not typed in: the scene finds them from
  the stop's place in the map's data and the first point of the road that is clear of the land.
- **The sheet is about two thirds as tall as it is wide**, more than either story needs. That is on purpose: no
  view, in the story or in "Explore the map", may show the edge of the sheet or anything beside it, and the
  closing view has to hold the whole road and the land the story ends in at once.
- **The words** are set where the eye already is. The heading stands by the place; each line of the tale stands
  beside the figure it is about, joined to it by a fine line. A line stays there once it has been told, with its
  number before it, so the lines of a stop can be read again in order while the scene goes on. Every scene is run
  through once when the page loads to learn where its figures will go (a scene that borrows the company on the
  road counts the company's figures as its own), and the words are placed only where none of that comes, so text
  never covers the action, other text or the way back to the list of stories. A line's place is chosen once, as
  the stop's own view sees the scene when the story has come to rest there (where the fine line to it would not
  cross the heading or another line), and kept: while the view leans or
  moves the words go with the place, and never jump to another side. The scene whose lines are shown is the
  one most on stage; of two equally on, the one whose own stop is nearer. The same run tells when a scene's acting
  is over: once it is, and the last line has been up long enough to read, a small mark at the foot of the window
  says to scroll on. The words stay by the place their figure stood when the line was told, so a figure that walks
  on does not drag them onto the next line's, but the fine line runs to where the figure is now; the words also
  keep off every ship on stage. Nothing on any page flashes, for readers whom flashing light harms: a gun fires
  smoke, and the Argo's storm has its bolt of lightning without lighting the whole picture. The map's own names
  give way to the words: a name that would lie under a heading or a line fades out whole, with its dot and leader
  line, until the words have gone. So does a name the view turns over (looking south it would read upside down),
  and while a scene is acted, a name that runs sideways across the window, lies over the action, or lies before
  it, large and out of focus. A heading is the name of the place and nothing above it.
- **Type**: Libre Franklin, a plain newspaper sans, one family for headings, lines and buttons, with no small
  capitals, letter-spacing or italic subtitles; Minard's chart is lettered in it too (`napoleon/make/extras.py`).
  The files are in `engine/fonts/` under the SIL Open Font License (`OFL.txt`).

## The stories

**The Voyage of the Argo** follows the outward voyage in Apollonius of Rhodes' *Argonautica* (3rd century BC):
Iolcus, Lemnos, Cyzicus, Cius, the Clashing Rocks at the mouth of the Bosphorus, Heraclea, the Thermodon, the Isle
of Ares, the Phasis, and Aia, by tradition Kutaisi. The places are where ancient geography puts them; the
afterword is the history behind it (the Odyssey's mention of the Argo, the kingdom of Colchis, and Strabo's
account of gold washed from Svaneti's streams with sheepskins). Medea and Colchis are told with respect: she is
the king's daughter who knows the healing plants and helps Jason.

**The Road to Tenochtitlan** follows Cortés from Cape San Antonio in Cuba in February 1519 to his entry into
Tenochtitlan on 8 November: Cozumel, Potonchán, San Juan de Ulúa, Cempoala, Tlaxcala, Cholula, the pass between
Popocatépetl and Iztaccíhuatl, and the meeting with Moctezuma on the causeway. The order of events follows Bernal
Díaz del Castillo's account and Cortés's letters to the king; where they and the Mexica accounts gathered by
Sahagún differ, the text says so. The afterword tells what followed, to the fall of the city in 1521 and Mexico
City built on its ruins. The killing at Cholula is told plainly and without spectacle. Santiago de Cuba, where
Cortés first set sail in November 1518, lies east of the sheet; the story starts at Cuba's western tip, where the
fleet gathered.

**The March on Moscow** follows Napoleon's army from the crossing of the Niemen on 24 June 1812 to Moscow and back
to Kovno in December: the Niemen, Vitebsk, Smolensk, Borodino, Moscow, Maloyaroslavets, Vyazma, the Berezina,
Smorgon and Kovno. The numbers are Charles Joseph Minard's, from his chart of 1869 (422,000 men at the Niemen,
100,000 leaving Moscow, 10,000 back at the Niemen); the dates and events follow the standard accounts. Where his
figures are disputed the text keeps to what he drew, since the chart is the story's subject. The afterword shows
the whole chart, as he drew it, on the ground it describes.

In all three, the text is kept plain: short statements of what happens, one per moment of the scene.

`data/`, `build/` and `renders/` are ignored by git and can be regenerated; each story's `web/` is the result its
page runs on.
