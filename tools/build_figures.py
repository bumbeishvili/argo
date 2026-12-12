"""The people, animals and things of a story, sculpted once here and shipped with its page.

  python3 tools/build_figures.py <story> [name ...]     writes <story>/web/figures.bin and figures.json;
                                                        with names, sculpts only those and writes nothing

The sculptor's tools are in tools/sculpt.py; what a story is cast with is in its make/cast.py, whose cast()
returns {name: (figure, options)}. Options: h, the size of the grid the surface is cut on (a person is 1
tall); ground: False for a piece that does not stand on the ground; ramp: the sheet's land colours, for
rock (sculpt.ink_rock); paint: a function that colours the finished piece.
"""
import json
import os
import sys

import numpy as np

from mapcfg import WEB
from cast import cast
from sculpt import sculpt, ink_rock


def main():
    only = [a for a in sys.argv[1:] if not a.startswith("-")]
    blob, info = bytearray(), {}
    for name, (fig, o) in cast().items():
        if only and name not in only:
            continue
        m = sculpt(fig, o.get("h", 0.016), o.get("ground", True))
        if "ramp" in o:
            ink_rock(m, *o["ramp"])
        if "paint" in o:
            o["paint"](m)
        v, n = m["v"], m["n"]
        lo, hi = v.min(0), v.max(0)
        assert len(v) < 65536, name
        rec = np.zeros(len(v), dtype=[("p", "<u2", 4), ("n", "i1", 3), ("lw", "i1"), ("c", "u1", 3), ("rough", "u1"), ("seen", "u1"), ("glow", "u1"), ("tint", "u1"), ("limb", "u1")])
        rec["p"][:, :3] = np.round((v - lo) / (hi - lo) * 65535)
        rec["n"] = np.round(n * 127)
        rec["lw"] = np.round(np.clip(m["lw"], 0, 1) * 127)
        rec["c"] = np.round(m["col"] * 255)
        for k in ("rough", "seen", "glow", "tint"):
            rec[k] = np.round(np.clip(m[k], 0, 1) * 255)
        rec["limb"] = m["limb"]
        tri = m["t"].astype("<u2").ravel()
        info[name] = dict(v=[len(blob), len(v)], lo=[round(float(x), 5) for x in lo], hi=[round(float(x), 5) for x in hi], limbs=[[round(float(a), 4), round(float(b), 4), int(k), round(float(g), 3)] for a, b, k, g in m["limbs"]])
        if fig.hands:
            info[name]["hands"] = {side: [round(float(x), 4) for x in at] for side, at in fig.hands.items()}
        if fig.shape:
            info[name]["shape"] = fig.shape
        blob += rec.tobytes()
        info[name]["i"] = [len(blob), len(tri)]
        blob += tri.tobytes() + b"\0" * (-len(tri) * 2 % 4)
        print(f"{name:15s} {len(v):6d} vertices {len(tri) // 3:6d} triangles   sky seen {m['seen'].min():.2f}..{m['seen'].mean():.2f}", flush=True)
    if only:
        return
    with open(os.path.join(WEB, "figures.bin"), "wb") as f:
        f.write(blob)
    with open(os.path.join(WEB, "figures.json"), "w") as f:
        json.dump(dict(stride=20, figures=info), f, separators=(",", ":"))
    print(f"{os.path.relpath(WEB)}/figures.bin {len(blob) / 1e6:.2f} MB, {len(info)} figures")


if __name__ == "__main__":
    main()
