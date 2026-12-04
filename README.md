We want to create 3d map, that will look like in image.png, meaning will have realistic lightning.


We want to do it for Georgia

---

# What is here

**The Voyage of the Argo**: a scroll story on a relief map. Scrolling sails Jason's ship from Iolcus in
Greece, through the Hellespont and the Bosphorus and along the south shore of the Black Sea, to the river
Phasis in Colchis, today's western Georgia. At each stop the episode is acted out on the map by small
figures (the crew going aboard at Iolcus, the night fight at Cyzicus, the bulls and the dragon at Aia),
with one line of the tale at a time set beside it. When the ship reaches Colchis the land turns gold.
Moving the mouse leans the camera a little.

The map is built from real elevation data and lit in Blender (Cycles) the way the reference is: rough
matt paper, the land standing up from the sea like a cut-out so every coast and mountain throws a long
shadow on the water, and the whole sheet crossed by broad soft bands of light and shade.

| | |
|---|---|
| `index.html` | the story: scroll to sail, move the mouse to lean the view, "Explore the map" to orbit freely |
| `story/scenes.js` | what is acted out at each stop, and which line of the text goes with it |
| `story/kit.js` | the small props built in the page: fire, smoke, reeds, shields, the gangplank |
| `tools/build_figures.py` | sculpts the people, animals, trees and rocks into `web/figures.bin` |
| `renders/voyage.png` | the whole road from straight above, with the route and the ship |
| `renders/georgia.png` | Georgia from straight above, the Argo arrived |
| `renders/straits.png`, `pontus.png`, `colchis.png` | angled close-ups with a shallow depth of field |
| `renders/earlier-georgia-only/` | the stills of the first version, before the map was widened to Greece |

## Opening the story

Browsers will not read the map files from a double-clicked page, so serve the folder:

```sh
cd world-map-realistic
python3 -m http.server 8000        # then open http://localhost:8000/
```

The page computes almost no light of its own. Cycles renders the whole sheet once from straight above
(`web/lit.jpg`, 11,264 px wide) and the page lays that picture back over the relief, so what you look at
is the render. Per frame it adds only the ship (lit with the same sun, fill and tone curve as the bake,
in whatever shade the sea has where she is), the shadow she throws on the sheet, the red line of the road
sailed so far, the figures of the scene on stage, and the lens blur. While anything moves the page draws
at about two-thirds size to stay smooth, and redraws at full size the moment it rests. A machine that
cannot hold the full-size picture while a scene plays keeps to the lighter one.

## Rebuilding

```sh
B=/Applications/Blender.app/Contents/MacOS/Blender

python3 tools/fetch_data.py        # once: elevation tiles and Natural Earth vectors into data/        (~1 min)
python3 tools/build_maps.py        # the printed sheet, the names, the heights, the sea route -> build/ (~40 s)

# stills
$B -b --factory-startup --python tools/build_scene.py -- --view voyage --width 4480 --samples 160 --step 2
$B -b --factory-startup --python tools/build_scene.py -- --view georgia --width 3840 --samples 160 --step 2
$B -b --factory-startup --python tools/build_scene.py -- --view straits,pontus,colchis --width 1600 --samples 192 --step 2

# the story page: the ship, then the baked light, then pack both for the page
$B -b --factory-startup --python tools/build_ship.py                                               # a few seconds
$B -b --factory-startup --python tools/build_scene.py -- --bake 11264 --tiles 3 --samples 64 --step 2   # ~25 min
python3 tools/build_figures.py     # the people, animals, trees and rocks of the scenes                  (~1.5 min)
python3 tools/build_web.py         # add --story to rewrite only map.json after editing voyage.py

node tools/shoot.mjs               # optional: a screenshot of every stop into renders/live/, and the redraw speed
```

For a quick look while changing things: `--width 1000 --samples 48 --step 4` renders a view in about
20 seconds. `build_ship.py -- --look` renders the ship alone on plain paper (`renders/ship_look.png`).

## Changing things

| To change | Edit | Then rerun |
|---|---|---|
| The stops, their text, where the ship lies, how the camera looks at each | `tools/voyage.py` | `build_maps.py` (if a stop or its name moved), `build_web.py` |
| Other names: towns, peaks, seas, countries | `tools/labels.py` | `build_maps.py`, then render or bake |
| Elevation colours, ink colours, font sizes | the tables at the top of `tools/build_maps.py` | `build_maps.py`, then render or bake |
| Relief height, sun direction and height, the shade pattern, paper grain, still cameras | `tools/look.py` | render or bake |
| The ship's shape and colours | `tools/ship.py` | `build_ship.py` |
| What happens at a stop, and when each line of text shows | `story/scenes.js` | nothing |
| A figure's build, clothes or colours; a new figure | `tools/build_figures.py` (the `cast()` table at the end) | `build_figures.py` |
| The typeface | the `@font-face` rules at the top of `index.html`, files in `web/fonts/` | nothing |
| How fast the story scrolls, how far the mouse leans the view | the constants at the top of the script in `index.html` | nothing |
| The area covered | `REGION` in `tools/mapcfg.py` | everything, from `fetch_data.py` |

`build_maps.py` also writes `build/preview_flat.jpg`, the whole sheet with no light on it but with names
and route, which is the quick way to check placement without rendering. To try a look setting once
without editing the file: `... build_scene.py -- --view voyage --set SUN_ELEVATION=18 --set GOBO_SEED="(1,2,3)"`.

After any change to the sheet or the light, the page needs its bake redone (the last three lines above).

## How it is put together

- **Ground**: Mapzen "terrarium" elevation tiles (SRTM underneath, about 225 m per pixel), stitched, with
  the sea flattened. The land stands 260 m above the sea sheet, like a cut-out slab, so every coast casts
  a shadow on the water. Relief is exaggerated 6 times.
- **The sheet** is one 16,343 px texture with no shading in it: elevation tints for Georgia, the same
  land in dark ink for everyone else, rivers, borders and a two-degree grid.
- **Names** are not printed on the ground. A name that crosses rough mountains breaks up when seen from
  the side, so all lettering lies on its own smooth surface that rests on the summits and equals the
  ground wherever the ground is flat. From above it looks printed; from the side it stays readable.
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
  (limbs, chest, folds of cloth), so a body is one skin and not stacked parts. The tool also works out,
  for every vertex, how much sky it sees, which gives the soft shade under arms, in folds and near the
  ground. In the page they are lit by the bake's own sun and stand in the shade the sheet has there, and
  they throw shadows. A person is 7.5 km tall on the sheet, about twice the Argo's rowers. Legs and
  arms swing in step with the ground covered. Between ship and shore the crew walk a gangplank.
- **The sheet is about two thirds as tall as it is wide** (latitude 34.3 to 47.5), more than the story
  needs. That is on purpose: no view, in the story or in "Explore the map", may show the edge of the
  sheet or anything beside it, and the closing view has to hold the whole road and all of Georgia at
  once. A wide, short sheet could not do both.
- **The words** are set where the eye already is. The heading stands by the place; each line of the
  tale stands beside the figure it is about, joined to it by a fine line. Every scene is run through
  once when the page loads to learn where its figures will go, and the words are placed only where
  none of that comes, so text never covers the action or other text.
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

`data/` and `build/` are ignored by git and can be regenerated; `renders/` and `web/` are the results.
