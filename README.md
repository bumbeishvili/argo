# Journeys on relief maps

| [The Voyage of the Argo](https://argo.davidb.dev/argo/) | [The Road to Tenochtitlan](https://argo.davidb.dev/cortes/) |
|---|---|
| <a href="https://argo.davidb.dev/argo/"><img src="argo/card.jpg" width="430" alt="The Argo at the mouth of the Phasis, with the land of Colchis turned gold"></a> | <a href="https://argo.davidb.dev/cortes/"><img src="cortes/card.jpg" width="430" alt="The battle at Potonchán: Maya warriors and Spanish foot meet on the plain, the flagship off the shore"></a> |

Scroll stories on relief maps, live at [argo.davidb.dev](https://argo.davidb.dev/). Scrolling moves the story along
its road, and at each stop small figures act out that part of it beside its lines.

- **The Voyage of the Argo** sails Jason's ship from Iolcus in Greece to Colchis, today western Georgia. It follows
  the outward voyage in Apollonius of Rhodes' *Argonautica*.
- **The Road to Tenochtitlan** follows Hernán Cortés in 1519 from the western tip of Cuba along the coast of
  Yucatán and the Gulf, then on foot over the mountains to Tenochtitlan, the island capital of the Mexica.

The front page lists the stories, each with a short clip ([argo/card.mp4](argo/card.mp4),
[cortes/card.mp4](cortes/card.mp4)); a story's map loads only when its page is opened.

## Running it

The pages are plain files. Browsers will not load the map files from a double-clicked page, so serve the folder:

```sh
git clone https://github.com/bumbeishvili/argo.git
cd argo
python3 -m http.server 8000        # then open http://localhost:8000/
```

Opening a story fetches about 50 MB, most of it the map lit in Blender. How the maps, their light and the figures
are made, how to rebuild them, and how to add a story, is in [docs/how-it-works.md](docs/how-it-works.md).

## Sources

- Elevation: Mapzen Terrain Tiles on AWS Open Data (SRTM and others).
- Borders, rivers, lakes, roads: Natural Earth 1:10m, public domain. Georgia is drawn with its full
  internationally recognised border.
- The lakes of the Valley of Mexico as they were in 1519 are reconstructed from today's elevation data and the
  plans of the 1520s (`cortes/make/region.py`).
- Town, peak and stop positions and heights are typed by hand in each story's `make/labels.py` and `make/voyage.py`.
- The tales: Apollonius of Rhodes, *Argonautica*; Bernal Díaz del Castillo, *The True History of the Conquest of
  New Spain*; Cortés's letters to Charles V; the Mexica accounts gathered by Bernardino de Sahagún.
- three.js (MIT) is vendored in `engine/vendor/` so the pages work offline.
- IM Fell types by Igino Marini (SIL Open Font License), in `engine/fonts/`.
