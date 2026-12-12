"""Build the relief map in Blender and render it with Cycles.

  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python tools/build_scene.py -- \
      <story> --view voyage --width 1920 --samples 96

The scene is a tabletop model: the sheet is about 2 m wide, the relief a few centimetres tall.
One low sun gives the long terrain shadows; a perforated card far above it (the "gobo") breaks that
sun into soft pools of light and shade, which is what makes the reference look photographed.

Options after the `--`:
  --view NAME[,NAME]   which camera(s) to render; see VIEWS in the story's look.py. "all" renders every one.
                       A view may ask for the ship somewhere along her road, and for the road in red ink.
  --width N            output width in pixels (height follows the view's aspect)
  --samples N          Cycles samples per pixel
  --step N             use every Nth elevation pixel (about 15 million points is the most 16 GB holds: 2 for the
                       Argo's zoom-9 sheet, 3 for a zoom-10 one; twice that for quick tests)
  --set NAME=VALUE     override any dial in look.py for this run, e.g. --set SUN_ELEVATION=20
  --bake N             instead of camera views: render the whole sheet straight down, N pixels wide,
                       as the lit texture for the browser view (then run build_web.py)
  --save-blend         also write build/<story>/scene.blend (large)
"""
import argparse
import ast
import json
import math
import os
import sys
import time

import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from mapcfg import BUILD, KM_PER_UNIT, RENDERS, lonlat_to_px  # noqa: E402 - first: it picks the story
import look as K  # noqa: E402
import voyage as V  # noqa: E402

T0 = time.time()


def log(msg):
    print(f"[{time.time() - T0:6.1f}s] {msg}", flush=True)


def parse_args():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--view", default="voyage")
    ap.add_argument("--width", type=int, default=1920)
    ap.add_argument("--samples", type=int, default=96)
    ap.add_argument("--step", type=int, default=3)
    ap.add_argument("--tag", default="")
    ap.add_argument("--set", action="append", default=[], metavar="NAME=VALUE", help="override a look setting, e.g. --set K.SUN_ELEVATION=24")
    ap.add_argument("--bake", type=int, default=0)
    ap.add_argument("--tiles", type=int, default=2)
    ap.add_argument("--save-blend", action="store_true")
    return ap.parse_args(argv)


# ---------------------------------------------------------------- geometry

def grid_mesh(name, z, cell, wu, hu):
    """A height field as a quad mesh. z[row, col] in metres of model; row 0 is the north edge."""
    ny, nx = z.shape
    co = np.empty((ny, nx, 3), np.float32)
    co[..., 0] = ((np.arange(nx) + 0.5) * cell - wu / 2)[None, :]
    co[..., 1] = (hu / 2 - (np.arange(ny) + 0.5) * cell)[:, None]
    co[..., 2] = z
    me = bpy.data.meshes.new(name)
    me.vertices.add(ny * nx)
    me.vertices.foreach_set("co", co.ravel())
    r, c = np.divmod(np.arange((ny - 1) * (nx - 1), dtype=np.int32), nx - 1)
    v0 = r * nx + c
    quads = np.stack([v0, v0 + nx, v0 + nx + 1, v0 + 1], axis=1).astype(np.int32)
    nq = len(quads)
    me.loops.add(nq * 4)
    me.loops.foreach_set("vertex_index", quads.ravel())
    me.polygons.add(nq)
    me.polygons.foreach_set("loop_start", np.arange(nq, dtype=np.int32) * 4)
    me.polygons.foreach_set("loop_total", np.full(nq, 4, np.int32))
    me.polygons.foreach_set("use_smooth", np.ones(nq, bool))
    me.update(calc_edges=True)
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    return ob


def build_terrain(meta, step):
    h = np.load(os.path.join(BUILD, "height_dm.npy"))
    dh, dw = h.shape
    ny, nx = dh // step, dw // step
    hb = h[:ny * step, :nx * step].reshape(ny, step, nx, step).mean(axis=(1, 3), dtype=np.float32) / 10.0
    del h
    upp = meta["units_per_px"]
    wu, hu = dw * upp, dh * upp
    z = hb / 1000.0 / KM_PER_UNIT * K.EXAG
    ob = grid_mesh("terrain", z, step * upp, wu, hu)
    log(f"terrain {nx}x{ny} = {nx * ny / 1e6:.1f} M vertices, sheet {wu:.3f} x {hu:.3f} m, peak {z.max() * 100:.1f} cm")
    return ob, wu, hu


def build_label_sheet(meta, wu, hu):
    """The names, on a smooth surface resting on the summits (and lying on the ground where it is flat)."""
    env = np.load(os.path.join(BUILD, "label_sheet_dm.npy")).astype(np.float32) / 10.0
    z = env / 1000.0 / KM_PER_UNIT * K.EXAG + K.LABEL_LIFT
    ob = grid_mesh("labels", z, meta["sheet_cell"] * meta["units_per_px"], wu, hu)
    ob.visible_shadow = False  # lettering is ink, not an object: it must not shade the ground

    mat = bpy.data.materials.new("labels")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    N, link = nt.nodes.new, nt.links.new
    out = N("ShaderNodeOutputMaterial")
    bsdf = N("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.9
    bsdf.inputs["Specular IOR Level"].default_value = 0.1
    link(bsdf.outputs["BSDF"], out.inputs["Surface"])
    tc = N("ShaderNodeTexCoord")
    mp = N("ShaderNodeMapping")
    mp.inputs["Location"].default_value = (0.5, 0.5, 0.0)
    mp.inputs["Scale"].default_value = (1.0 / wu, 1.0 / hu, 1.0)
    link(tc.outputs["Object"], mp.inputs["Vector"])
    img = N("ShaderNodeTexImage")
    img.image = bpy.data.images.load(os.path.join(BUILD, "labels.png"))
    img.extension = "CLIP"
    img.interpolation = "Cubic"
    link(mp.outputs["Vector"], img.inputs["Vector"])
    link(img.outputs["Color"], bsdf.inputs["Base Color"])
    link(img.outputs["Alpha"], bsdf.inputs["Alpha"])
    ob.data.materials.append(mat)
    return ob


def sheet_material(wu, hu):
    mat = bpy.data.materials.new("sheet")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    N, link = nt.nodes.new, nt.links.new

    out = N("ShaderNodeOutputMaterial")
    bsdf = N("ShaderNodeBsdfPrincipled")
    link(bsdf.outputs["BSDF"], out.inputs["Surface"])
    bsdf.inputs["Roughness"].default_value = 0.92
    bsdf.inputs["Specular IOR Level"].default_value = 0.18

    # the printed sheet, projected straight down: u,v from the object's own x,y
    tc = N("ShaderNodeTexCoord")
    mp = N("ShaderNodeMapping")
    mp.inputs["Location"].default_value = (0.5, 0.5, 0.0)
    mp.inputs["Scale"].default_value = (1.0 / wu, 1.0 / hu, 1.0)
    link(tc.outputs["Object"], mp.inputs["Vector"])
    img = N("ShaderNodeTexImage")
    img.image = bpy.data.images.load(os.path.join(BUILD, "albedo.jpg"))
    img.extension = "EXTEND"
    img.interpolation = "Cubic"
    link(mp.outputs["Vector"], img.inputs["Vector"])

    # the whole road in red ink, for the stills that ask for it (a switch: 0 = bare sheet)
    road = N("ShaderNodeTexImage")
    road.image = bpy.data.images.load(os.path.join(BUILD, "route.png"))
    road.extension = "CLIP"
    road.interpolation = "Cubic"
    link(mp.outputs["Vector"], road.inputs["Vector"])
    switch = N("ShaderNodeValue")
    switch.outputs[0].default_value = 0.0
    on = N("ShaderNodeMath"); on.operation = "MULTIPLY"
    link(road.outputs["Alpha"], on.inputs[0])
    link(switch.outputs[0], on.inputs[1])
    inked = N("ShaderNodeMixRGB")
    link(on.outputs[0], inked.inputs["Fac"])
    link(img.outputs["Color"], inked.inputs["Color1"])
    link(road.outputs["Color"], inked.inputs["Color2"])

    # paper: a faint mottle in the colour, and a fine tooth that only the raking light reveals
    mottle = N("ShaderNodeTexNoise")
    mottle.inputs["Scale"].default_value = 55.0
    mottle.inputs["Detail"].default_value = 4.0
    mottle.inputs["Roughness"].default_value = 0.6
    link(tc.outputs["Object"], mottle.inputs["Vector"])
    mrange = N("ShaderNodeMapRange")
    mrange.inputs["To Min"].default_value = 1.0 - K.PAPER_MOTTLE
    mrange.inputs["To Max"].default_value = 1.0 + K.PAPER_MOTTLE
    link(mottle.outputs["Fac"], mrange.inputs["Value"])
    mul = N("ShaderNodeMixRGB")
    mul.blend_type = "MULTIPLY"
    mul.inputs["Fac"].default_value = 1.0
    link(inked.outputs["Color"], mul.inputs["Color1"])
    link(mrange.outputs["Result"], mul.inputs["Color2"])
    link(mul.outputs["Color"], bsdf.inputs["Base Color"])

    tooth = N("ShaderNodeTexNoise")
    tooth.inputs["Scale"].default_value = K.PAPER_GRAIN
    tooth.inputs["Detail"].default_value = 5.0
    tooth.inputs["Roughness"].default_value = 0.72
    link(tc.outputs["Object"], tooth.inputs["Vector"])
    bump = N("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 1.0
    bump.inputs["Distance"].default_value = K.PAPER_TOOTH
    link(tooth.outputs["Fac"], bump.inputs["Height"])
    link(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat, switch


def sun_vector():
    """Unit vector pointing from the sheet towards the sun."""
    az, el = math.radians(K.SUN_AZIMUTH), math.radians(K.SUN_ELEVATION)
    return Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)))


def build_light(wu, hu):
    to_sun = sun_vector()
    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy = K.SUN_STRENGTH
    sun.color = K.SUN_COLOUR
    sun.angle = math.radians(K.SUN_SIZE)
    ob = bpy.data.objects.new("sun", sun)
    ob.rotation_euler = to_sun.to_track_quat("Z", "Y").to_euler()  # a lamp shines along its -Z
    bpy.context.collection.objects.link(ob)

    world = bpy.data.worlds.new("sky")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (*K.SKY_COLOUR, 1.0)
    bg.inputs["Strength"].default_value = K.SKY_STRENGTH
    bpy.context.scene.world = world

    # The gobo: a card between sun and sheet. Its origin sits where the sun ray through the sheet's
    # centre crosses it, so the card's own x,y line up with map x,y and the pools can be aimed.
    me = bpy.data.meshes.new("gobo")
    s = 9.0
    me.from_pydata([(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)], [], [(0, 1, 2, 3)])
    gobo = bpy.data.objects.new("gobo", me)
    gobo.location = to_sun * (K.GOBO_HEIGHT / to_sun.z)
    bpy.context.collection.objects.link(gobo)
    gobo.visible_camera = False
    gobo.visible_diffuse = False
    gobo.visible_glossy = False
    gobo.visible_transmission = False
    gobo.visible_volume_scatter = False

    mat = bpy.data.materials.new("gobo")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    N, link = nt.nodes.new, nt.links.new
    out = N("ShaderNodeOutputMaterial")
    tr = N("ShaderNodeBsdfTransparent")
    link(tr.outputs["BSDF"], out.inputs["Surface"])
    tc = N("ShaderNodeTexCoord")
    mp = N("ShaderNodeMapping")
    mp.vector_type = "TEXTURE"  # turn into the streaks' own frame, then stretch along it
    mp.inputs["Location"].default_value = K.GOBO_SEED
    mp.inputs["Rotation"].default_value = (0.0, 0.0, math.radians(K.GOBO_ANGLE))
    mp.inputs["Scale"].default_value = (K.GOBO_STRETCH, 1.0, 1.0)
    link(tc.outputs["Object"], mp.inputs["Vector"])
    noise = N("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = K.GOBO_SCALE
    noise.inputs["Detail"].default_value = 1.2
    noise.inputs["Roughness"].default_value = 0.45
    link(mp.outputs["Vector"], noise.inputs["Vector"])
    # an optional bias that keeps the middle of the sheet mostly in the light
    sep = N("ShaderNodeSeparateXYZ")
    link(tc.outputs["Object"], sep.inputs["Vector"])
    ex = N("ShaderNodeMath"); ex.operation = "DIVIDE"; ex.inputs[1].default_value = 0.42 * wu
    ey = N("ShaderNodeMath"); ey.operation = "DIVIDE"; ey.inputs[1].default_value = 0.42 * hu
    link(sep.outputs["X"], ex.inputs[0])
    link(sep.outputs["Y"], ey.inputs[0])
    comb = N("ShaderNodeCombineXYZ")
    link(ex.outputs[0], comb.inputs["X"])
    link(ey.outputs[0], comb.inputs["Y"])
    ln = N("ShaderNodeVectorMath"); ln.operation = "LENGTH"
    link(comb.outputs[0], ln.inputs[0])
    pool = N("ShaderNodeMapRange")  # 0 at the centre -> +0.16, 1.4 radii out -> -0.10
    pool.inputs["From Min"].default_value = 0.0
    pool.inputs["From Max"].default_value = 1.4
    pool.inputs["To Min"].default_value = K.GOBO_POOL
    pool.inputs["To Max"].default_value = -0.6 * K.GOBO_POOL
    link(ln.outputs["Value"], pool.inputs["Value"])
    add = N("ShaderNodeMath"); add.operation = "ADD"
    link(noise.outputs["Fac"], add.inputs[0])
    link(pool.outputs["Result"], add.inputs[1])
    ramp = N("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "EASE"
    ramp.color_ramp.elements[0].position = K.GOBO_CUT[0]
    ramp.color_ramp.elements[0].color = (K.GOBO_DARK, K.GOBO_DARK, K.GOBO_DARK, 1)
    ramp.color_ramp.elements[1].position = K.GOBO_CUT[1]
    ramp.color_ramp.elements[1].color = (1, 1, 1, 1)
    link(add.outputs[0], ramp.inputs["Fac"])
    link(ramp.outputs["Color"], tr.inputs["Color"])
    gobo.data.materials.append(mat)


def build_table():
    """What lies beyond the sheet's edge: a plain dark tabletop, the same one the story page shows.

    Angled views can see past the far edge of the sheet.
    """
    mat = bpy.data.materials.new("table")
    mat.use_nodes = True
    skin = mat.node_tree.nodes["Principled BSDF"]
    skin.inputs["Base Color"].default_value = (0.020, 0.0185, 0.017, 1.0)
    skin.inputs["Roughness"].default_value = 0.9
    me = bpy.data.meshes.new("table")
    s = 12.0
    me.from_pydata([(-s, -s, -0.0005), (s, -s, -0.0005), (s, s, -0.0005), (-s, s, -0.0005)], [], [(0, 1, 2, 3)])
    ob = bpy.data.objects.new("table", me)
    me.materials.append(mat)
    bpy.context.collection.objects.link(ob)
    return ob


# ---------------------------------------------------------------- the ship

def ship_place(meta, frac):
    """Where the ship is after `frac` (0..1) of her road by sea: x, y, z in metres of model, and her heading in radians."""
    with open(os.path.join(BUILD, "route.json")) as f:
        r = json.load(f)
    end = r.get("land", len(r["km"]))
    px, km, ride = np.asarray(r["px"][:end]), np.asarray(r["km"][:end]), np.asarray(r["ride_m"][:end])
    s = float(np.clip(frac, 0.0, 1.0)) * km[-1]
    upp = meta["units_per_px"]
    at = lambda q: ((np.interp(q, km, px[:, 0]) - meta["dem_w"] / 2) * upp, (meta["dem_h"] / 2 - np.interp(q, km, px[:, 1])) * upp)
    (x, y), (xa, ya), (xb, yb) = at(s), at(max(0.0, s - 6.0)), at(min(km[-1], s + 6.0))
    z = float(np.interp(s, km, ride)) / 1000.0 / KM_PER_UNIT * K.EXAG
    return x, y, z, math.atan2(yb - ya, xb - xa)


# ---------------------------------------------------------------- cameras

def map_xy(meta, lon, lat):
    px, py = lonlat_to_px(lon, lat)
    upp = meta["units_per_px"]
    return (px - meta["dem_w"] / 2) * upp, (meta["dem_h"] / 2 - py) * upp


def ground_z(terrain, x, y):
    hit, loc, _, _ = terrain.ray_cast(Vector((x, y, 1.0)), Vector((0, 0, -1)))
    return loc.z if hit else 0.0


def make_camera(meta, terrain, name, v):
    cam = bpy.data.cameras.new(name)
    cam.lens = v["lens"]
    cam.sensor_width = 36.0
    cam.clip_start = 0.01
    cam.clip_end = 100.0
    ob = bpy.data.objects.new(name, cam)
    bpy.context.collection.objects.link(ob)
    if "lon" in v:
        x, y = map_xy(meta, v["lon"], v["lat"])
        target = Vector((x, y, ground_z(terrain, x, y)))
    else:  # no place given: look at the ship
        x, y, z, _ = ship_place(meta, v["ship"])
        target = Vector((x, y, z + 0.004))
    if "width_km" in v:
        width = v["width_km"] / KM_PER_UNIT
        dist = width / 2 * v["lens"] / (cam.sensor_width / 2)
    else:
        dist = v["dist"]
    pitch, heading = math.radians(v["pitch"]), math.radians(v["heading"])
    # the camera sits behind the target relative to where it looks
    back = Vector((-math.sin(heading) * math.cos(pitch), -math.cos(heading) * math.cos(pitch), math.sin(pitch)))
    ob.location = target + back * dist
    if v["pitch"] >= 89.9:
        ob.rotation_euler = (0.0, 0.0, -heading)
    else:
        ob.rotation_euler = (-back).to_track_quat("-Z", "Y").to_euler()
    if v.get("fstop"):
        cam.dof.use_dof = True
        cam.dof.focus_distance = dist
        cam.dof.aperture_fstop = v["fstop"]
        cam.dof.aperture_blades = 7
    return ob


# ---------------------------------------------------------------- render

def setup_render(samples):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == "METAL"
    sc.cycles.device = "GPU"
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.015
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = "OPENIMAGEDENOISE"
    sc.cycles.max_bounces = 5
    sc.cycles.diffuse_bounces = 3
    sc.cycles.glossy_bounces = 2
    sc.cycles.caustics_reflective = False
    sc.cycles.caustics_refractive = False
    sc.cycles.filter_width = 1.5
    sc.render.use_persistent_data = True
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.view_settings.exposure = K.EXPOSURE
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.render.image_settings.compression = 40


def write_tone(path):
    """The picture's own tone curve, measured: a ramp of greys from 10 stops under middle grey to 6.5 over,
    saved through the scene's view transform. The page lights the ship itself and needs this to land on
    the same tones as the baked ground."""
    sc = bpy.context.scene
    n = 256
    px = np.ones((1, n, 4), np.float32)
    px[..., :3] = (0.18 * 2.0 ** np.linspace(-10.0, 6.5, n))[None, :, None]
    img = bpy.data.images.new("tone", n, 1, float_buffer=True, alpha=False)
    img.pixels.foreach_set(px.ravel())
    keep = sc.render.image_settings.color_depth
    sc.render.image_settings.color_depth = "16"
    img.save_render(path, scene=sc)
    sc.render.image_settings.color_depth = keep


def bake(width, tiles, wu, hu, terrain, names, table):
    """Render the whole sheet from straight above, with no perspective, in overlapping tiles.

    A relief is a height field, so a straight-down picture of it IS its light map: every point of
    the ground appears exactly once. Two passes: the lit ground, then the lit lettering on its own
    with a transparent background (the ground still shades it). build_web.py joins the tiles.
    """
    sc = bpy.context.scene
    cam = bpy.data.cameras.new("bake")
    cam.type = "ORTHO"
    cam.ortho_scale = wu
    cam.clip_start, cam.clip_end = 0.01, 10.0
    ob = bpy.data.objects.new("bake", cam)
    ob.location = (0.0, 0.0, 2.0)
    bpy.context.collection.objects.link(ob)
    sc.camera = ob
    height = int(round(width * hu / wu / 2) * 2)
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = width, height, 100
    sc.render.use_border = True
    sc.render.use_crop_to_border = True
    out = os.path.join(BUILD, "bake")
    os.makedirs(out, exist_ok=True)
    margin = 48
    plan = []
    for r in range(tiles):
        for c in range(tiles):
            x0, x1 = max(0, width * c // tiles - margin), min(width, width * (c + 1) // tiles + margin)
            y0, y1 = max(0, height * r // tiles - margin), min(height, height * (r + 1) // tiles + margin)
            plan.append(dict(r=r, c=c, x0=x0, x1=x1, y0=y0, y1=y1))  # y measured from the top
    with open(os.path.join(out, "plan.json"), "w") as f:
        json.dump(dict(width=width, height=height, margin=margin, tiles=plan), f, indent=1)

    def run(prefix):
        for t in plan:
            sc.render.border_min_x = (t["x0"] + 0.25) / width
            sc.render.border_max_x = (t["x1"] + 0.25) / width
            sc.render.border_min_y = (height - t["y1"] + 0.25) / height  # Blender counts from the bottom
            sc.render.border_max_y = (height - t["y0"] + 0.25) / height
            sc.render.filepath = os.path.join(out, f"{prefix}_{t['r']}_{t['c']}.png")
            t0 = time.time()
            bpy.ops.render.render(write_still=True)
            log(f"baked {prefix} tile {t['r']},{t['c']} in {time.time() - t0:.0f}s")

    write_tone(os.path.join(out, "tone.png"))
    names.hide_render = True
    run("ground")
    names.hide_render = False
    terrain.visible_camera = False
    table.hide_render = True
    sc.render.film_transparent = True
    sc.render.image_settings.color_mode = "RGBA"
    run("names")


def main():
    args = parse_args()
    for item in args.set:
        key, value = item.split("=", 1)
        if not hasattr(K, key):
            raise SystemExit(f"unknown setting {key}")
        setattr(K, key, ast.literal_eval(value))
    with open(os.path.join(BUILD, "meta.json")) as f:
        meta = json.load(f)
    for ob in list(bpy.data.objects):
        bpy.data.objects.remove(ob, do_unlink=True)

    terrain, wu, hu = build_terrain(meta, args.step)
    mat, road_switch = sheet_material(wu, hu)
    terrain.data.materials.append(mat)
    names = build_label_sheet(meta, wu, hu)
    build_light(wu, hu)
    table = build_table()
    setup_render(args.samples)
    bpy.context.view_layer.update()

    if args.save_blend:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BUILD, "scene.blend"))
    if args.bake:
        bake(args.bake, args.tiles, wu, hu, terrain, names, table)
        return

    views = list(K.VIEWS) if args.view == "all" else args.view.split(",")
    cams = {n: make_camera(meta, terrain, n, K.VIEWS[n]) for n in views}
    log("scene built")
    os.makedirs(RENDERS, exist_ok=True)
    sc = bpy.context.scene
    ship = None
    for n in views:
        v = K.VIEWS[n]
        road_switch.outputs[0].default_value = 1.0 if v.get("route") else 0.0
        if v.get("ship") is not None:
            if ship is None:
                import build_ship
                ship = build_ship.make_object("ship", V.SHIP_KM / KM_PER_UNIT)
            x, y, z, heading = ship_place(meta, v["ship"])
            ship.location = (x, y, z)
            ship.rotation_euler = (0.0, 0.0, heading)
        if ship is not None:
            ship.hide_render = v.get("ship") is None
        sc.camera = cams[n]
        sc.render.resolution_x = args.width
        sc.render.resolution_y = int(round(args.width / K.VIEWS[n]["aspect"] / 2) * 2)
        sc.render.resolution_percentage = 100
        sc.render.filepath = os.path.join(RENDERS, f"{n}{args.tag}.png")
        t = time.time()
        bpy.ops.render.render(write_still=True)
        log(f"rendered {n} {sc.render.resolution_x}x{sc.render.resolution_y} in {time.time() - t:.0f}s -> {sc.render.filepath}")

if __name__ == "__main__":
    main()
