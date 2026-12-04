# The Voyage of the Argo

![The Argo at Aia, in Colchis](preview.jpg)

A scroll story on a relief map. Scrolling sails Jason's ship from Iolcus in
Greece, through the Hellespont and the Bosphorus and along the south shore of the Black Sea, to the river
Phasis in Colchis, today's western Georgia. At each stop the episode is acted out on the map by small
figures (the crew going aboard at Iolcus, the night fight at Cyzicus, the bulls and the dragon at Aia),
with the lines of the tale set beside it one after another. When the ship reaches Colchis the land turns gold.
Moving the mouse leans the camera a little.

The map is built from real elevation data and lit in Blender (Cycles) like a photographed tabletop
model: rough matt paper, the land standing up from the sea like a cut-out so every coast and mountain throws a long
shadow on the water, and the whole sheet crossed by broad soft bands of light and shade.

| | |
|---|---|
| `index.html` | the story: scroll to sail, move the mouse to lean the view, "Explore the map" to move and zoom the map by hand |
| `story/scenes.js` | what is acted out at each stop, and which line of the text goes with it |
| `story/kit.js` | the small props built in the page: fire, smoke, reeds, shields, the gangplank, the bier and the spades |
| `tools/build_figures.py` | sculpts the people, animals, trees, rocks and grave barrows into `web/figures.bin` |
| `tools/` | everything that builds the map, the ship and the figures (see Rebuilding) |
| `web/` | what the page loads: the baked sheet, the heights, the ship, the figures, the fonts, three.js |

## Opening the story

Browsers will not read the map files from a double-clicked page, so serve the folder:

```sh
git clone https://github.com/bumbeishvili/argo.git
cd argo
python3 -m http.server 8000        # then open http://localhost:8000/
```

Nothing has to be built or installed for this: the page is plain files, and everything it loads is in
`web/`. Any static host serves it as it is (on GitHub: Settings, Pages, deploy from the `main` branch,
folder `/`). The first load fetches about 50 MB, most of it the baked sheet. While it comes the page shows
how far it has got, in per cent, and one short line at a time of how the Fleece came to be in Colchis.

"Explore the map" leaves the story for a free look: drag to move the map, scroll (or pinch) to zoom on the
spot under the cursor, double-click to come closer. North stays up; there is no turning.

The page computes almost no light of its own. Cycles renders the whole sheet once from straight above
(`web/lit.jpg`, 11,264 px wide) and the page lays that picture back over the relief, so what you look at
is the render. Per frame it adds only the ship, the figures of the scene on stage, the shadows they
throw on the sheet, the red line of the road sailed so far, the graticule, the larger names of the wide
views, and the lens blur. Ship and figures are lit
with the same sun, fill and tone curve as the bake. A small picture, `web/shade.png`, tells them how much
of that sun reaches the place where they stand: how much the shade card lets through there, and the
height at which the sun clears the mountains to the south-east. So a figure in a valley's shadow is in
shadow, a tall rock rises out of it into the light, and nothing throws a shadow where the sheet is
already dark.

Everything that stands on the sheet throws a shadow on it. The ship and the pieces of the scene on stage
are drawn once more as the sun sees them, and the ground, the lettering and the pieces themselves look
that picture up; a shadow is soft in proportion to its distance from what casts it, and as dark as the
bake would have made it (the ground's colour is taken back through the bake's tone curve, relit, and
brought forward again). A second picture, taken from straight above, gives the soft shade close round
a hull, a foot or a furnace where the thing hides part of the sky. Both pictures hold only what is on
stage (a ship that waits out of sight for its scene is left out, or it would stretch them across the
whole sea and leave the Argo a few dots). Both keep to a fixed grid and are read with a smooth filter,
so shadows do not flicker or crawl while figures walk or the view moves. While anything moves the page draws at about two-thirds size to stay smooth, and redraws
at full size the moment it rests. A machine that cannot hold the full-size picture while a scene plays
keeps to the lighter one.

## Rebuilding

Only needed to change the map itself. It takes Python 3 with numpy, scipy and Pillow, Blender 4 for the
light, and (for the names on the sheet) two fonts that come with macOS, DIN Condensed and Avenir Next
Condensed; other fonts can be set at the top of `tools/build_maps.py`. The working folders `data/`,
`build/` and `renders/` are made by these steps and are not in the repository.

```sh
B=/Applications/Blender.app/Contents/MacOS/Blender

python3 tools/fetch_data.py        # once: elevation tiles and Natural Earth vectors into data/        (~1 min)
python3 tools/build_maps.py        # the printed sheet, the names, the heights, the sea route -> build/ (~40 s)

# stills, into renders/
$B -b --factory-startup --python tools/build_scene.py -- --view voyage --width 4480 --samples 160 --step 2
$B -b --factory-startup --python tools/build_scene.py -- --view georgia --width 3840 --samples 160 --step 2
$B -b --factory-startup --python tools/build_scene.py -- --view straits,pontus,colchis --width 1600 --samples 192 --step 2

# the story page: the ship, then the baked light, then pack both for the page
$B -b --factory-startup --python tools/build_ship.py                                               # a few seconds
$B -b --factory-startup --python tools/build_scene.py -- --bake 11264 --tiles 3 --samples 64 --step 2   # ~25 min
python3 tools/build_figures.py     # the people, animals, trees and rocks of the scenes                  (~2 min)
python3 tools/build_web.py         # --story: only map.json again, after editing voyage.py
                                   # --shade: only the sun map (web/shade.png) again

# the names of the wide views only: no light to bake, a few seconds
python3 tools/build_maps.py --far && python3 tools/build_web.py --far

node tools/shoot.mjs               # optional: a screenshot of every stop into renders/live/, and the redraw speed
```

For a quick look while changing things: `--width 1000 --samples 48 --step 4` renders a view in about
20 seconds. `build_ship.py -- --look` renders the ship alone on plain paper (`renders/ship_look.png`).

## Changing things

| To change | Edit | Then rerun |
|---|---|---|
| The stops, their text, where the ship lies, how the camera looks at each | `tools/voyage.py` | `build_maps.py` (if a stop or its name moved), `build_web.py` |
| Other names: towns, peaks, seas, countries | `tools/labels.py` | `build_maps.py`, then render or bake |
| Where a name sits in the wide views, or whether it is printed there at all | the far direction and distance of its row in `tools/labels.py` (stops: `label` in `tools/voyage.py`) | `build_maps.py --far`, `build_web.py --far` |
| Elevation colours, ink colours, font sizes | the tables at the top of `tools/build_maps.py` | `build_maps.py`, then render or bake |
| Relief height, sun direction and height, the shade pattern, paper grain, still cameras | `tools/look.py` | render or bake |
| The ship's shape and colours | `tools/ship.py` | `build_ship.py` |
| What happens at a stop, and when each line of text shows | `story/scenes.js` | nothing |
| A figure's build, clothes or colours; a new figure | `tools/build_figures.py` (the `cast()` table at the end) | `build_figures.py` |
| The typeface | the `@font-face` rules at the top of `index.html`, files in `web/fonts/` | nothing |
| How fast the story scrolls, how far the mouse leans the view, how strong the lens blur is (`LENS`), how "Explore the map" behaves (`ROAM`), how dark the graticule is (`GRID`), at what height the larger names take over (`FAR_NAMES`) | the constants at the top of the script in `index.html` | nothing |
| The area covered | `REGION` in `tools/mapcfg.py` | everything, from `fetch_data.py` |

`build_maps.py` also writes `build/preview_flat.jpg`, the whole sheet with no light on it but with names
and route, which is the quick way to check placement without rendering; `build/preview_far.jpg` is the same
for the names of the wide views. The build lists the names that run into each other, and for the wide
views those that run into the road. To try a look setting once
without editing the file: `... build_scene.py -- --view voyage --set SUN_ELEVATION=18 --set GOBO_SEED="(1,2,3)"`.

After any change to the sheet or the light, the page needs its bake redone (the last three lines above).

## How it is put together

- **Ground**: Mapzen "terrarium" elevation tiles (SRTM underneath, about 225 m per pixel), stitched, with
  the sea flattened. The land stands 260 m above the sea sheet, like a cut-out slab, so every coast casts
  a shadow on the water. Relief is exaggerated 6 times.
- **The sheet** is one 16,343 px texture with no shading in it: elevation tints for Georgia, the same
  land in dark ink for everyone else, rivers, borders and a two-degree grid.
- **The graticule** on the page is drawn by the page, over the faint one in the baked picture. A baked
  hairline is lost in a view of the whole sea and goes soft in a close one; drawn per frame it is as wide
  as a printed line would be but never under about a pixel. It is clear on the sea and a whisper on land,
  and it multiplies what is under it, so it keeps the paper's grain and shade.
- **Names** are not printed on the ground. A name that crosses rough mountains breaks up when seen from
  the side, so all lettering lies on its own smooth surface that rests on the summits and equals the
  ground wherever the ground is flat. From above it looks printed; from the side it stays readable.
- **The map carries its names twice.** The camera's distance changes about tenfold between a stop and
  the opening view, and no one size of lettering reads at both. The first set, lit by Cycles, is sized for
  the stops. The second (`web/names_far.png`) is for the wide views: fewer names, about two and a half
  times as large, with their own dots and leader lines, coastal towns in black on the sea and inland ones
  in pale ink. It is plain ink that the page lights itself with the sheet's sun and shade, so it needs no
  bake. The page changes from one set to the other at a camera height of about 1,000 km.
- **Light**: a sun 15 degrees above the sheet from the east-south-east, so the Caucasus and the Pontic
  coast throw their shadows out over the Black Sea where the ship sails, and a card with soft holes high
  above the sheet. The card makes the broad bands of light and shade; its height makes them soft.
- **The sea route** is not drawn by hand. From each anchorage to the next it is the cheapest way over
  the water that keeps a ship length off the shore where there is room and still within sight of land,
  the way a galley coasted. The two straits are narrower than the map can hold open by itself, so a
  channel is kept clear through each.
- **The ship** is a fifty-oared galley built from numbers in `tools/ship.py`: a waterline model, as if cut
  to stand on a tabletop map. It is 46 km long on the sheet; the real Argo would be invisible.
- **The figures** are sculpted in `tools/build_figures.py` from rounded forms that melt into each other
  (limbs, chest, folds of cloth), so a body is one skin and not stacked parts. They are meant to look
  like small models of pale clay standing on the sheet, washed with the sheet's own inks: its red, its
  dark ink, the olive of its land, a little ochre and gold. Rocks, islets and Prometheus's crag are cut
  like the relief itself, with sharp crests and gullies, and take the land's tints at their height. The
  tool also works out, for every vertex, how much sky it sees, which gives the soft shade under arms, in
  folds and near the ground. A person is 7.5 km tall on the sheet, about twice the Argo's rowers.
- **The forges of the Chalybes** show how a set piece is put together: a furnace of clay with a stone
  footing, its mouth and throat lit by the fire inside, two pot bellows, an anvil stone with the bloom
  on it, and a levelled yard that all of it stands on, so that nothing is half sunk in the rough land.
  One man works the bellows; the smith's hammer comes down on the bloom itself.
- **The burials** at Cyzicus and Heraclea are acted out with tools. The dead man lies where he fell, or
  is carried from the ship on a bier and set down. Two of the crew come with spades and throw earth on
  him a spadeful at a time: the blade bites at the foot of the heap, the load flies and lands, and the
  barrow is as high as the earth thrown so far. A body leaves the picture only once the heap has covered
  it. When it is done the spades are carried back aboard. The barrow is the one piece that is laid over the ground: the page adds the height of the terrain
  under every point of it (`drape` in `story/scenes.js`), so it lies on a ridge or a slope as loose
  earth does, with no rim in the air and none buried.
- **How they move**: legs swing in step with the ground covered, and each arm turns at the shoulder, so
  a figure can point, greet, strike, carry, lift a shield or let a sword hang. Every movement in a scene
  is one of those and belongs to the line of the tale beside it; nothing hops, sways or shakes to look
  alive. The dead fall once and lie still.
- **Ship and shore**: at a stop where the crew land, the ship is brought in until her side is a few
  kilometres off the ground, and a gangplank is laid from the rail to the nearest dry spot. It is there
  only while she lies in that berth. The lens keeps the ship and the figures of the scene sharp.
  Whoever comes down the plank is seen coming down it, and goes back up it before the stop is over,
  one behind another, the nearest first. The only ones left ashore are those the tale leaves there:
  Hylas, Heracles and the dead. A scene can also send the ship out along her road and bring her back
  (`fx.out`): at Cyzicus she puts out after the feast, the storm turns her and drives her back stern
  first into the same berth, and only then does the crew land a second time, in the dark.
- **The Clashing Rocks** stand in the mouth of the Bosphorus, each with its foot on its own shore, so
  the only way from the strait to the Black Sea is between them. Their places are not typed in: the
  scene finds the mouth from the stop's own place in the map's data, the gate where the two meet from
  the first point of the road that is clear of the land, and each rock's run from the shore beside it.
- **The sheet is about two thirds as tall as it is wide** (latitude 34.3 to 47.5), more than the story
  needs. That is on purpose: no view, in the story or in "Explore the map", may show the edge of the
  sheet or anything beside it, and the closing view has to hold the whole road and all of Georgia at
  once. A wide, short sheet could not do both.
- **The words** are set where the eye already is. The heading stands by the place; each line of the
  tale stands beside the figure it is about, joined to it by a fine line. A line stays there once it
  has been told, with its number before it, so the lines of a stop can be read again in order while
  the scene goes on. Every scene is run through once when the page loads to learn where its figures
  will go, and the words are placed only where none of that comes, so text never covers the action or
  other text. The same run tells when a scene's acting is over: once it is, and the last line has been
  up long enough to read, a small mark at the foot of the window says to scroll on. It goes as soon as
  the reader does. The map's own names give way to
  them: the page knows the room each name takes on the sheet, and a name that would lie under a heading
  or a line of the tale fades out whole, with its dot and leader line, until the words have gone.
  A heading is the name of the place and nothing above it.
- **Type**: the Fell types (IM Fell English and Double Pica, Igino Marini's revival of the faces cut for
  the Oxford press in the 1670s), in `web/fonts/` under the SIL Open Font License (`OFL.txt`).

## The story

It follows the outward voyage in Apollonius of Rhodes' *Argonautica* (3rd century BC): Iolcus, Lemnos,
Cyzicus, Cius, the Clashing Rocks at the mouth of the Bosphorus, Heraclea, the Thermodon, the Isle of
Ares, the Phasis, and Aia, by tradition Kutaisi. The places are where ancient geography puts them;
the afterword is the history behind it (the Odyssey's mention of the Argo, the kingdom of Colchis, and
Strabo's account of gold washed from Svaneti's streams with sheepskins). The text is kept plain: short
statements of what happens, one per moment of the scene. Medea and Colchis are told with respect: she
is the king's daughter who knows the healing plants and helps Jason.

## Sources

- Elevation: Mapzen Terrain Tiles on AWS Open Data (SRTM and others).
- Borders, rivers, lakes, roads: Natural Earth 1:10m, public domain. Georgia is drawn with its full
  internationally recognised border.
- Town, peak and stop positions and heights are typed by hand in `tools/labels.py` and `tools/voyage.py`.
- three.js (MIT) is vendored in `web/vendor/` so the page works offline.
- IM Fell types by Igino Marini (SIL Open Font License), in `web/fonts/`.

`data/`, `build/` and `renders/` are ignored by git and can be regenerated; `web/` is the result the page runs on.
