# The Voyage of the Argo

<a href="https://argo.davidb.dev/"><picture><source srcset="media/voyage.avif" type="image/avif"><img src="media/voyage.jpg" width="880" alt="Recording of the story: the view comes down to Iolcus, the Argo rows between the Clashing Rocks, and Colchis turns gold as she reaches Aia"></picture></a>

A scroll story on a relief map, live at [argo.davidb.dev](https://argo.davidb.dev/). Scrolling sails Jason's
ship from Iolcus in Greece to Colchis, today's western Georgia, and at each stop small figures act out that
part of the tale beside its lines. It follows the outward voyage in Apollonius of Rhodes' *Argonautica*.
The recording above is also in [media/voyage.mp4](media/voyage.mp4).

## Running it

The page is plain files. Browsers will not load the map files from a double-clicked page, so serve the folder:

```sh
git clone https://github.com/bumbeishvili/argo.git
cd argo
python3 -m http.server 8000        # then open http://localhost:8000/
```

The first load fetches about 50 MB, most of it the map lit in Blender. How the map, its light and the
figures are made, and how to rebuild them, is in [docs/how-it-works.md](docs/how-it-works.md).

## Sources

- Elevation: Mapzen Terrain Tiles on AWS Open Data (SRTM and others).
- Borders, rivers, lakes, roads: Natural Earth 1:10m, public domain. Georgia is drawn with its full
  internationally recognised border.
- Town, peak and stop positions and heights are typed by hand in `tools/labels.py` and `tools/voyage.py`.
- three.js (MIT) is vendored in `web/vendor/` so the page works offline.
- IM Fell types by Igino Marini (SIL Open Font License), in `web/fonts/`.
