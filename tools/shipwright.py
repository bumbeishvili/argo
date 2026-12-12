"""The kit every ship module builds its model with (argo/make/ship.py, cortes/make/ship.py): a list of parts, each a
small mesh with its colour, roughness and, for an oar or a sail, what the page moves it by; and the normals of the whole.

  axes     x forward (bow +), y to port, z up; a ship is 1 unit long and stands on z = 0
  colour   sRGB 0..1 per vertex
"""
import numpy as np


class Parts:
    def __init__(self):
        self.v, self.f, self.c, self.r, self.o = [], [], [], [], []
        self.n = 0

    def add(self, verts, tris, colour, rough=0.75, oar=None):
        verts = np.asarray(verts, np.float64).reshape(-1, 3)
        k = len(verts)
        colour = np.asarray(colour, np.float64).reshape(-1, 3)
        self.v.append(verts)
        self.f.append(np.asarray(tris, np.int64).reshape(-1, 3) + self.n)
        self.c.append(np.broadcast_to(colour, (k, 3)) if len(colour) == 1 else colour)
        self.r.append(np.full(k, rough))
        self.o.append(np.zeros((k, 4)) if oar is None else np.broadcast_to(np.asarray(oar, np.float64), (k, 4)))
        self.n += k

    def grid(self, P, colour, flip=False, **kw):
        """A sheet of quads over points P[i, j]; its front faces dP/di x dP/dj (the other way if flip)."""
        P = np.asarray(P, np.float64)
        ni, nj = P.shape[:2]
        i, j = np.meshgrid(np.arange(ni - 1), np.arange(nj - 1), indexing="ij")
        a = (i * nj + j).ravel()
        b, c, d = a + nj, a + 1, a + nj + 1
        tris = np.concatenate([np.stack([a, c, b], 1), np.stack([b, c, d], 1)]) if flip else np.concatenate([np.stack([a, b, c], 1), np.stack([b, d, c], 1)])
        self.add(P.reshape(-1, 3), tris, colour, **kw)

    def tube(self, path, ra, rb, colour, sides=8, up=(0.0, 0.0, 1.0), caps=True, **kw):
        """Sweep an ellipse along a path. ra is its half-width across `up`, rb along it; each a number or one per point."""
        path = np.asarray(path, np.float64)
        n = len(path)
        ra = np.broadcast_to(np.asarray(ra, np.float64), (n,))
        rb = np.broadcast_to(np.asarray(rb, np.float64), (n,))
        t = np.gradient(path, axis=0)
        t /= np.linalg.norm(t, axis=1, keepdims=True)
        ref = np.asarray(up, np.float64)
        n1 = np.cross(t, ref)
        bad = np.linalg.norm(n1, axis=1) < 1e-6
        n1[bad] = np.cross(t[bad], (1.0, 0.0, 0.0))
        n1 /= np.linalg.norm(n1, axis=1, keepdims=True)
        n2 = np.cross(t, n1)
        th = np.linspace(0.0, 2.0 * np.pi, sides + 1)
        P = path[:, None, :] + ra[:, None, None] * np.cos(th)[None, :, None] * n1[:, None, :] + rb[:, None, None] * np.sin(th)[None, :, None] * n2[:, None, :]
        self.grid(P, colour, flip=True, **kw)
        if caps:
            for end, s in ((0, 1), (n - 1, -1)):
                ring = P[end, :-1]
                verts = np.concatenate([path[end][None], ring])
                k = np.arange(sides)
                tris = np.stack([np.zeros(sides, int), 1 + k, 1 + (k + 1) % sides], 1)
                self.add(verts, tris if s > 0 else tris[:, ::-1], colour, **kw)

    def box(self, lo, hi, colour, **kw):
        (x0, y0, z0), (x1, y1, z1) = lo, hi
        c = np.array([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]])
        for q in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (2, 3, 7, 6), (1, 2, 6, 5), (3, 0, 4, 7)):
            self.add(c[list(q)], [(0, 1, 2), (0, 2, 3)], colour, **kw)

    def ball(self, centre, radius, colour, **kw):
        lat = np.linspace(-np.pi / 2, np.pi / 2, 6)
        lon = np.linspace(0.0, 2.0 * np.pi, 9)
        P = np.stack([np.cos(lat)[:, None] * np.cos(lon)[None, :], np.cos(lat)[:, None] * np.sin(lon)[None, :], np.sin(lat)[:, None] * np.ones_like(lon)[None, :]], -1)
        self.grid(np.asarray(centre) + radius * P, colour, flip=True, **kw)


def normals(v, f):
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    n = np.zeros_like(v, dtype=np.float64)
    for k in range(3):
        np.add.at(n, f[:, k], fn)
    ln = np.linalg.norm(n, axis=1, keepdims=True)
    n = n / np.where(ln > 0, ln, 1.0)
    n[ln[:, 0] <= 0] = (0.0, 0.0, 1.0)  # a point no real face owns: any direction will do, but not none
    return n
