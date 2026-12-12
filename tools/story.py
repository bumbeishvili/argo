"""Which story the tools are building, and where its files live.

Every tool takes the story's folder name as its first argument:

    python3 tools/build_maps.py cortes
    Blender -b --factory-startup --python tools/build_scene.py -- cortes --bake 11264

(or set STORY=cortes). A story is a folder beside tools/:

    <story>/make/   what its map is built from: region.py, voyage.py, labels.py, look.py, ship.py, cast.py
    <story>/web/    what its page loads, written by the tools

Working files go to build/<story>/ and renders/<story>/. Downloads go to data/, which all stories share.
Importing this module puts <story>/make/ on the import path, so `import voyage` is that story's voyage.
"""
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def stories():
    """Every folder beside tools/ that holds a make/ folder."""
    return sorted(n for n in os.listdir(ROOT) if os.path.isdir(os.path.join(ROOT, n, "make")))


def _named():
    # Blender passes its own arguments first; the tool's own come after "--"
    first = sys.argv.index("--") + 1 if "--" in sys.argv else 1
    for i in range(first, len(sys.argv)):
        if not sys.argv[i].startswith("-"):
            if sys.argv[i] in stories():
                return sys.argv.pop(i)
            break
    if os.environ.get("STORY"):
        return os.environ["STORY"]
    raise SystemExit(f"which story? give its folder as the first argument: {', '.join(stories())}")


NAME = _named()
DIR = os.path.join(ROOT, NAME)
MAKE = os.path.join(DIR, "make")
WEB = os.path.join(DIR, "web")
DATA = os.path.join(ROOT, "data")
BUILD = os.path.join(ROOT, "build", NAME)
RENDERS = os.path.join(ROOT, "renders", NAME)
if not os.path.isdir(MAKE):
    raise SystemExit(f"no story called {NAME}: there is no {MAKE}")
sys.path.insert(0, MAKE)


def weigh():
    """Note in web/map.json what every file the page loads weighs (bytes), for the per cent it shows while
    they come. Each tool that writes into web/ calls this when it is done."""
    import json

    path = os.path.join(WEB, "map.json")
    if not os.path.exists(path):
        return
    with open(path) as f:
        out = json.load(f)
    out["files"] = {n: os.path.getsize(os.path.join(WEB, n)) for n in sorted(os.listdir(WEB))
                    if n.endswith((".jpg", ".png", ".bin")) and os.path.isfile(os.path.join(WEB, n))}
    with open(path, "w") as f:
        json.dump(out, f, separators=(",", ":"))
