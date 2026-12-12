"""A story's ship (its make/ship.py) for Blender and for the page. Run with Blender:

  Blender -b --factory-startup --python tools/build_ship.py -- <story>         writes <story>/web/ship.bin and ship.json
  Blender -b --factory-startup --python tools/build_ship.py -- <story> --look  ... and renders renders/<story>/ship_look.png,
                                                                               the model alone on plain paper

A ship module gives build() (the mesh, as plain arrays), pose() (its oars at one moment of the stroke, if it has any),
and what the page must know of its shape: HULL (the body's stern and bow, half its breadth, how full it is, where the
stem cuts the water), sheer(x) (the height of the rail), SAILS (for each sail that fills: the height of its yard, how
far it hangs, half its breadth, where its mast stands, how far it fills out), MASTS, TOP (the masthead), LOW (the height
of the ends), and SWEEP and LIFT (the oars' stroke; 0 for a ship under sail alone). In build(), each oar's vertices carry
its pivot and side (+1, -1) and each sail's carry its number and 2.

The page cannot afford Cycles, so the soft shade that parts of the ship cast on each other (under
the sail, between the rowers, inside the hull) is worked out here once, per vertex and for both
faces of every surface, and shipped with the mesh.
"""
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from mapcfg import RENDERS, WEB  # noqa: E402 - first: it picks the story
import ship as S  # noqa: E402


def lin(c):
    c = np.asarray(c, np.float64)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def make_object(name, length, phase=1.1):
    """The ship as a Blender object `length` metres long, oars caught at one moment of the stroke."""
    m = S.build()
    v, _ = S.pose(m["v"], m["n"], m["oar"], phase)
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(v))
    me.vertices.foreach_set("co", (v * length).ravel())
    f = m["f"].astype(np.int32)
    me.loops.add(f.size)
    me.loops.foreach_set("vertex_index", f.ravel())
    me.polygons.add(len(f))
    me.polygons.foreach_set("loop_start", np.arange(len(f), dtype=np.int32) * 3)
    me.polygons.foreach_set("loop_total", np.full(len(f), 3, np.int32))
    me.polygons.foreach_set("use_smooth", np.ones(len(f), bool))
    me.update(calc_edges=True)
    col = me.attributes.new("col", "FLOAT_COLOR", "POINT")
    col.data.foreach_set("color", np.concatenate([lin(m["c"]), np.ones((len(v), 1))], 1).astype(np.float32).ravel())
    rough = me.attributes.new("rough", "FLOAT", "POINT")
    rough.data.foreach_set("value", m["rough"])

    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    N, link = nt.nodes.new, nt.links.new
    out = N("ShaderNodeOutputMaterial")
    bsdf = N("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Specular IOR Level"].default_value = 0.35
    link(bsdf.outputs["BSDF"], out.inputs["Surface"])
    a = N("ShaderNodeAttribute")
    a.attribute_name = "col"
    link(a.outputs["Color"], bsdf.inputs["Base Color"])
    r = N("ShaderNodeAttribute")
    r.attribute_name = "rough"
    link(r.outputs["Fac"], bsdf.inputs["Roughness"])
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    return ob


def occlusion(v, n, f, rays=40, reach=0.30):
    """How much of the sky each vertex sees past the rest of the ship: (front face, back face), 1 = all of it."""
    tree = BVHTree.FromPolygons([Vector(p) for p in v.tolist()], f.tolist())
    k = np.arange(rays) + 0.5
    r, th = np.sqrt(k / rays), k * 2.39996323  # cosine-weighted directions about +z
    local = np.stack([r * np.cos(th), r * np.sin(th), np.sqrt(1.0 - r * r)], 1)
    out = np.ones((len(v), 2), np.float32)
    for i in range(len(v)):
        for side, sgn in ((0, 1.0), (1, -1.0)):
            nz = n[i] * sgn
            t1 = np.cross(nz, (0.0, 0.0, 1.0) if abs(nz[2]) < 0.9 else (1.0, 0.0, 0.0))
            t1 /= np.linalg.norm(t1)
            t2 = np.cross(nz, t1)
            dirs = local[:, :1] * t1 + local[:, 1:2] * t2 + local[:, 2:3] * nz
            o = Vector((v[i] + nz * 0.0012).tolist())
            hit = 0.0
            for d in dirs.tolist():
                loc, _, _, dist = tree.ray_cast(o, Vector(d), reach)
                if loc is not None:
                    hit += 1.0 - 0.6 * (dist / reach)
            out[i, side] = 1.0 - hit / rays
    return out


def export():
    m = S.build()
    ao = occlusion(m["v"].astype(np.float64), m["n"].astype(np.float64), m["f"])
    to3 = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)  # ship x fwd, y port, z up -> page x fwd, y up, z starboard
    oar = np.concatenate([to3(m["oar"][:, :3]), m["oar"][:, 3:4]], 1)
    block = np.concatenate([to3(m["v"]), to3(m["n"]), m["c"], m["rough"][:, None], ao, oar], 1).astype("<f4")
    os.makedirs(WEB, exist_ok=True)
    with open(os.path.join(WEB, "ship.bin"), "wb") as fh:
        fh.write(block.tobytes())
        fh.write(m["f"].astype("<u4").tobytes())
    rail = np.linspace(-0.5, 0.5, 51)
    with open(os.path.join(WEB, "ship.json"), "w") as fh:
        json.dump(dict(vertices=len(block), triangles=len(m["f"]), floats_per_vertex=block.shape[1],
                       layout="position 3, normal 3, colour 3 (sRGB), roughness 1, sky seen front/back 2, "
                              "oar pivot 3 + side 1 (or for a sail: its number, 0, 0, 2)",
                       sweep=S.SWEEP, lift=S.LIFT, hull=S.HULL, rail=[[round(float(x), 3), round(float(S.sheer(x)), 5)] for x in rail],
                       sails=S.SAILS, masts=S.MASTS, top=list(S.TOP), low=S.LOW), fh, indent=1)
    print(f"ship: {len(block)} vertices, {len(m['f'])} triangles, sky seen {ao.min():.2f}..{ao.max():.2f} (mean {ao.mean():.2f})")


def look():
    """The model alone on plain paper under the map's own light, to judge its shapes and colours."""
    import build_scene as B
    import look as K

    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    ob = make_object("ship", 0.038)
    ob.rotation_euler = (0.0, 0.0, math.radians(20.0))
    me = bpy.data.meshes.new("paper")
    me.from_pydata([(-3, -3, 0), (3, -3, 0), (3, 3, 0), (-3, 3, 0)], [], [(0, 1, 2, 3)])
    paper = bpy.data.objects.new("paper", me)
    mat = bpy.data.materials.new("paper")
    mat.use_nodes = True
    b = mat.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*lin(np.array([212, 206, 196]) / 255.0), 1.0)
    b.inputs["Roughness"].default_value = 0.92
    me.materials.append(mat)
    bpy.context.collection.objects.link(paper)
    K.GOBO_DARK = 1.0  # no shade pattern here
    B.build_light(2.2, 1.0)
    B.setup_render(96)
    cam = bpy.data.cameras.new("cam")
    cam.lens, cam.sensor_width, cam.clip_start = 85.0, 36.0, 0.005
    cob = bpy.data.objects.new("cam", cam)
    bpy.context.collection.objects.link(cob)
    back = Vector((-math.sin(math.radians(25)) * math.cos(math.radians(32)), -math.cos(math.radians(25)) * math.cos(math.radians(32)), math.sin(math.radians(32))))
    target = Vector((0.0, 0.0, 0.006))
    cob.location = target + back * 0.16
    cob.rotation_euler = (-back).to_track_quat("-Z", "Y").to_euler()
    sc = bpy.context.scene
    sc.camera = cob
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1600, 1000, 100
    sc.render.filepath = os.path.join(RENDERS, "ship_look.png")
    bpy.ops.render.render(write_still=True)
    print("saved", sc.render.filepath)


if __name__ == "__main__":
    export()
    if "--look" in sys.argv:
        look()
