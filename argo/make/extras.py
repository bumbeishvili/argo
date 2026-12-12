"""What the Argo's scenes need beyond the map itself (tools/build_web.py calls extras when it packs the story):
where Colchis lay, for the land the page turns to gold, and the courses of its rivers, down which the gold runs.
"""
import heapq
import os

import numpy as np
from PIL import Image
from scipy import ndimage

from mapcfg import BUILD, WEB, lonlat_to_px

COLCHIS_BOX = (38.6, 40.2, 47.6, 44.7)  # lon west, lat south, lon east, lat north: Georgia and the ground round it
COLCHIS_W = 2048  # width of web/colchis.png, which covers the whole sheet
RIVERS = dict(enguri=(42.74, 43.04), rioni=(43.45, 42.58), tskhenistskali=(42.72, 42.79))  # a spot high on each


def extras(meta, h):
    """Where Colchis lay, and the courses of its rivers.

    Colchis is the part of Georgia whose water runs to the Black Sea: everything west of the Likhi range.
    The elevation model is flooded from the sea and from the far edges of a box round Georgia at once,
    lowest ground first; each cell belongs to whichever flood reaches it, and remembers the cell the
    water came from, which is the way its own water runs down.
    """
    step = 4
    dem = np.load(os.path.join(BUILD, "dem.npy"))
    (x0, y1), (x1, y0) = (lonlat_to_px(*COLCHIS_BOX[:2]), lonlat_to_px(*COLCHIS_BOX[2:]))
    x0, y0, x1, y1 = int(x0) // step * step, int(y0) // step * step, min(int(x1), dem.shape[1]) // step * step, int(y1) // step * step
    sea = h[y0:y1, x0:x1].reshape((y1 - y0) // step, step, (x1 - x0) // step, step).max(axis=(1, 3)) == 0
    z = dem[y0:y1, x0:x1].reshape((y1 - y0) // step, step, (x1 - x0) // step, step).mean(axis=(1, 3))
    z = np.maximum(ndimage.gaussian_filter(z, 0.6), 0.0)  # the data carries sea depths too; no land lies below the sea here
    H, W = z.shape
    label = np.zeros((H, W), np.uint8)  # 1 = runs to the Black Sea, 2 = runs away somewhere else
    down = np.full((H, W), -1, np.int64)  # the cell each cell's water runs to
    caspian = int((lonlat_to_px(44.0, 42.0)[0] - x0) / step)  # any sea east of this column is the Caspian
    label[sea] = 1
    label[:, caspian:][sea[:, caspian:]] = 2
    heap = []
    shore = sea & ~ndimage.binary_erosion(sea)
    for j, i in zip(*np.nonzero(shore)):  # the seas go first, so every shore belongs to its own sea
        heap.append((-1.0, int(j), int(i)))
    edge = np.zeros((H, W), bool)
    edge[0, :] = edge[-1, :] = edge[:, 0] = edge[:, -1] = True
    for j, i in zip(*np.nonzero(edge & ~sea)):
        label[j, i] = 2
        heap.append((float(z[j, i]), int(j), int(i)))
    heapq.heapify(heap)
    zl = z.tolist()
    lab = label.tolist()
    dn = down.tolist()
    while heap:
        e, j, i = heapq.heappop(heap)
        for dj, di in ((0, 1), (1, 0), (0, -1), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            a, b = j + dj, i + di
            if 0 <= a < H and 0 <= b < W and lab[a][b] == 0:
                lab[a][b] = lab[j][i]
                dn[a][b] = j * W + i
                heapq.heappush(heap, (max(e, zl[a][b]), a, b))
    label, down = np.asarray(lab, np.uint8), np.asarray(dn, np.int64)

    # Georgia, as the sheet draws it
    import build_maps as M
    geo = [p for f in M.load("ne_10m_admin_0_countries") if f["properties"]["ADM0_A3"] == "GEO" for p in M.parts(f["geometry"])]
    dh, dw = h.shape
    inside = np.asarray(M.raster_polys(geo, (dw // step, dh // step), 1.0 / step)) > 0
    full = np.zeros((dh // step, dw // step), np.float32)
    full[y0 // step:y1 // step, x0 // step:x1 // step] = (label == 1) & ~sea
    full *= ndimage.maximum_filter(inside, 5)  # a little past the drawn outline, to reach the real shore
    full = ndimage.gaussian_filter(full, 0.8)
    Image.fromarray((np.clip(full, 0, 1) * 255).round().astype(np.uint8)).resize((COLCHIS_W, round(COLCHIS_W * dh / dw)), Image.BILINEAR) \
        .save(os.path.join(WEB, "colchis.png"), optimize=True)

    upp = meta["units_per_px"]
    rivers = {}
    for name, (lon, lat) in RIVERS.items():
        px, py = lonlat_to_px(lon, lat)
        j, i = int((py - y0) / step), int((px - x0) / step)
        # start in the valley floor: the lowest cell close by
        win = z[j - 3:j + 4, i - 3:i + 4]
        dj, di = np.unravel_index(np.argmin(win), win.shape)
        c = (j - 3 + dj) * W + (i - 3 + di)
        pts = []
        while c >= 0 and not sea[c // W, c % W]:
            pts.append((c % W, c // W))
            c = int(down[c // W, c % W])
        p = np.asarray(pts, np.float64)
        for _ in range(4):  # the staircase of cells, smoothed
            p[1:-1] = 0.5 * p[1:-1] + 0.25 * (p[:-2] + p[2:])
        p = p[::2]
        x, y = (p[:, 0] + 0.5) * step + x0, (p[:, 1] + 0.5) * step + y0
        rivers[name] = [[round(float(a), 5), round(float(b), 5)] for a, b in zip((x - dw / 2) * upp, (dh / 2 - y) * upp)]
    share = float(((label == 1) & ~sea & inside[y0 // step:y1 // step, x0 // step:x1 // step]).sum()) / max(1.0, float(inside.sum()))
    print(f"colchis: {share * 100:.0f} % of Georgia runs to the Black Sea; rivers " + ", ".join(f"{k} {len(v)} pts" for k, v in rivers.items()))
    return dict(rivers=rivers)
