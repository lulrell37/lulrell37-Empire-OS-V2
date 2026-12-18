# Game version of A.R.A. for a side-by-side with the Blender renders: what a phone can draw in real time.
#  - every piece cut to a game budget (no subdivision, decimated), shirt pieces joined
#  - skin (with makeup), eyes, shirt and skirt colour baked to textures; shirt/skirt folds and grain baked to normal maps
#  - hair: the 54k strands become ~4.5k alpha-tested hair cards (game style)
#  - glTF materials only (what three.js / the game reads)
# Run: blender -b --python game_export.py -- <stage> <out.glb>
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
import numpy as np

stage = ARGV[0] if ARGV else "s10_rigged"
OUT = ARGV[1] if len(ARGV) > 1 else os.path.join(WORK, "game", "ara_game.glb")
os.makedirs(os.path.dirname(OUT), exist_ok=True)
TEX = os.path.join(os.path.dirname(OUT), "tex"); os.makedirs(TEX, exist_ok=True)
load(stage)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 16
rig = obj("rig")
if rig: rig.data.pose_position = 'REST'
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()

game = bpy.data.collections.new("GAME"); sc.collection.children.link(game)
hi_coll = bpy.data.collections.new("HI"); sc.collection.children.link(hi_coll)

def frozen(o, name, levels=None, coll=game):
    """Evaluated mesh in world space; levels=0 turns subdivision off (game mesh)."""
    saved = []
    if levels is not None:
        for m in o.modifiers:
            if m.type == 'SUBSURF': saved.append((m, m.levels)); m.levels = levels
    bpy.context.view_layer.update()
    d = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(d), depsgraph=d)
    me.transform(o.matrix_world)
    for m, l in saved: m.levels = l
    c = bpy.data.objects.new(name, me); coll.objects.link(c)
    return c

def decimate(o, ratio):
    if ratio >= 1: return
    act(o); m = o.modifiers.new("d", 'DECIMATE'); m.ratio = ratio
    bpy.ops.object.modifier_apply(modifier=m.name)

def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)

def new_img(name, size, alpha=False, data=False):
    im = bpy.data.images.new(name, size, size, alpha=alpha, float_buffer=False)
    if data: im.colorspace_settings.name = 'Non-Color'
    return im

def bake(target, kind, img, sources=None, extrude=0.012):
    """kind 'DIFFUSE' (colour only) or 'NORMAL'. sources: high meshes to bake from (selected-to-active)."""
    for mat in target.data.materials:
        nt = mat.node_tree
        n = nt.nodes.get("__bake") or nt.nodes.new("ShaderNodeTexImage"); n.name = "__bake"; n.image = img
        nt.nodes.active = n
    for x in bpy.context.selected_objects: x.select_set(False)
    if sources:
        for s in sources: s.select_set(True)
    target.select_set(True); bpy.context.view_layer.objects.active = target
    b = sc.render.bake
    b.use_selected_to_active = bool(sources); b.cage_extrusion = extrude; b.max_ray_distance = extrude * 2
    b.margin = 8
    if kind == 'DIFFUSE':
        b.use_pass_direct = False; b.use_pass_indirect = False; b.use_pass_color = True
    bpy.ops.object.bake(type=kind)
    for mat in target.data.materials:
        n = mat.node_tree.nodes.get("__bake")
        if n: mat.node_tree.nodes.remove(n)
    img.filepath_raw = os.path.join(TEX, img.name + ".png"); img.file_format = 'PNG'; img.save()

def uv_unwrap(o, margin=0.004):
    act(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=margin, area_weight=1.0)
    bpy.ops.object.mode_set(mode='OBJECT')

def gltf_mat(name, base=None, base_col=(1, 1, 1), normal=None, rough=0.5, metal=0.0, alpha_img=False, alpha=1.0, ior=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    p = nt.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = tuple(base_col) + (1,)
    p.inputs["Roughness"].default_value = rough; p.inputs["Metallic"].default_value = metal
    if base:
        t = nt.nodes.new("ShaderNodeTexImage"); t.image = base
        nt.links.new(t.outputs["Color"], p.inputs["Base Color"])
        if alpha_img:
            nt.links.new(t.outputs["Alpha"], p.inputs["Alpha"]); m.blend_method = 'CLIP'; m.alpha_threshold = 0.4
    if normal:
        t = nt.nodes.new("ShaderNodeTexImage"); t.image = normal
        nm = nt.nodes.new("ShaderNodeNormalMap"); nt.links.new(t.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], p.inputs["Normal"])
    if alpha < 1:
        p.inputs["Alpha"].default_value = alpha; m.blend_method = 'BLEND'
    return m

def flat_copy(src_mat, name):
    """A constant-colour principled material from a source principled (drops procedural bumps)."""
    p = next((n for n in src_mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    col = tuple(p.inputs["Base Color"].default_value)[:3] if p else (0.05, 0.05, 0.05)
    rough = p.inputs["Roughness"].default_value if p else 0.5
    metal = p.inputs["Metallic"].default_value if p else 0.0
    return gltf_mat(name, base_col=col, rough=rough, metal=metal)

report = {}
parts = []

# ---------------- body: same mesh (no subdivision on it), skin + makeup baked
body = obj("body")
bl = frozen(body, "g_body")
for i, m in enumerate(bl.data.materials): pass
img = new_img("ara_skin", 2048)
bake(bl, 'DIFFUSE', img)
skin = gltf_mat("g_skin", base=img, rough=0.55)
bl.data.materials.clear(); bl.data.materials.append(skin)
parts.append(bl); report["body"] = tris(bl)

# eyes / brows / lashes
for nm, size in (("eyes_high-poly", 1024),):
    o = frozen(obj(nm), "g_eyes", levels=0); im = new_img("ara_eyes", size); bake(o, 'DIFFUSE', im)
    o.data.materials.clear(); o.data.materials.append(gltf_mat("g_eyes", base=im, rough=0.15)); parts.append(o)
for nm, gn in (("eyebrows_eyebrow010", "g_brows"), ("eyelashes_eyelashes04", "g_lashes")):
    src = obj(nm); o = frozen(src, gn, levels=0)
    tex = next(n.image for n in src.data.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE' and n.name.startswith("diffuse"))
    o.data.materials.clear(); o.data.materials.append(gltf_mat(gn, base=tex, base_col=(0.02, 0.015, 0.012), alpha_img=True, rough=0.7))
    parts.append(o)

# ---------------- shirt: shirt + collar + placket + cuffs joined, colour + normal baked from the full-detail version
def garment(names, gname, ratio, size, mat_rough):
    srcs = [obj(n) for n in names if obj(n)]
    highs = [frozen(s, s.name + "_hi", coll=hi_coll) for s in srcs]
    lows = [frozen(s, s.name + "_lo", levels=0) for s in srcs]
    act(lows[0])
    for l in lows[1:]: l.select_set(True)
    bpy.ops.object.join(); lo = bpy.context.view_layer.objects.active; lo.name = gname
    decimate(lo, ratio)
    lo.data.uv_layers.clear(); lo.data.uv_layers.new(name="UVMap"); uv_unwrap(lo)
    for h in highs:   # the high copies keep their own procedural material for the colour bake
        pass
    col = new_img(gname + "_col", size); nrm = new_img(gname + "_nrm", size, data=True)
    keep = [m for m in lo.data.materials]
    bake(lo, 'DIFFUSE', col, sources=highs)
    bake(lo, 'NORMAL', nrm, sources=highs)
    lo.data.materials.clear(); lo.data.materials.append(gltf_mat(gname, base=col, normal=nrm, rough=mat_rough))
    for h in highs: bpy.data.objects.remove(h)
    report[gname] = tris(lo); parts.append(lo); return lo

garment(["shirt", "collar", "placket", "cuff_L", "cuff_R"], "g_shirt", 0.35, 2048, 0.75)
garment(["skirt"], "g_skirt", 0.45, 2048, 0.22)

# ---------------- small rigid pieces: no subdivision, flat glTF materials
for o in list(bpy.data.objects):
    n = o.name
    if o.type != 'MESH' or o.users_collection[0] in (game, hi_coll): continue
    if not n.startswith(("shoe_", "glasses_", "button_", "cuff_button_", "nail_")): continue
    if n.startswith("glasses_lens"):
        c = frozen(o, "g_" + n, levels=0); c.data.materials.clear()
        c.data.materials.append(gltf_mat("g_lens", base_col=(0.9, 0.92, 0.95), rough=0.05, alpha=0.12))
    else:
        lv = 1 if n.startswith(("shoe_upper", "glasses_rim")) else 0
        c = frozen(o, "g_" + n, levels=lv)
        mats = [flat_copy(m, "g_" + m.name) for m in c.data.materials]
        c.data.materials.clear()
        for m in mats: c.data.materials.append(m)
    parts.append(c)

# ---------------- hair cards
h = obj("hair"); cd = h.data
pos = np.zeros(len(cd.points) * 3, dtype=np.float32); cd.attributes["position"].data.foreach_get("vector", pos); pos = pos.reshape(-1, 3)
offs = np.zeros(len(cd.curves) + 1, dtype=np.int32)
cd.curve_offset_data.foreach_get("value", offs)
mw = np.array(h.matrix_world)
pos = (np.c_[pos, np.ones(len(pos))] @ mw.T)[:, :3]
headc = pos.mean(axis=0)
STEP = 12; SEG = 6; W = 0.0055
verts, faces, uvs = [], [], []
rng = np.random.default_rng(7)
for ci in range(0, len(cd.curves), STEP):
    a, b = offs[ci], offs[ci + 1]
    pts = pos[a:b]
    if len(pts) < 2: continue
    seg = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    if seg[-1] < 1e-4: continue
    ts = np.linspace(0, seg[-1], SEG + 1)
    rp = np.stack([np.interp(ts, seg, pts[:, k]) for k in range(3)], 1)
    base = len(verts); u0 = rng.integers(0, 4) / 4.0
    for k in range(SEG + 1):
        tan = rp[min(k + 1, SEG)] - rp[max(k - 1, 0)]; tan /= (np.linalg.norm(tan) + 1e-9)
        rad = rp[k] - headc; side = np.cross(tan, rad); side /= (np.linalg.norm(side) + 1e-9)
        w = W * (1 - 0.55 * k / SEG)
        verts += [tuple(rp[k] - side * w), tuple(rp[k] + side * w)]
        v = k / SEG; uvs += [(u0, v), (u0 + 0.25, v)]
    for k in range(SEG):
        i = base + 2 * k; faces.append((i, i + 1, i + 3, i + 2))
me = bpy.data.meshes.new("g_hair"); me.from_pydata(verts, [], faces)
uvl = me.uv_layers.new(name="UVMap")
for poly in me.polygons:
    for li in poly.loop_indices: uvl.data[li].uv = uvs[me.loops[li].vertex_index]
hc = bpy.data.objects.new("g_hair", me); game.objects.link(hc)
# card texture: 4 columns of strand clumps, alpha fades at the tip
S = 512; yy, xx = np.mgrid[0:S, 0:S] / S
rgba = np.zeros((S, S, 4), np.float32)
lines = np.zeros((S, S), np.float32)
for _ in range(90):
    c = rng.random(); wdt = 0.002 + rng.random() * 0.004; drift = (rng.random() - 0.5) * 0.02
    lines = np.maximum(lines, np.clip(1 - np.abs(xx - c - drift * yy) / wdt, 0, 1))
lines *= np.clip((1 - yy) / 0.25, 0, 1) ** 0.7   # tips thin out
shade = 0.012 + 0.03 * rng.random((1, S)) * np.ones((S, 1))
rgba[..., 0] = shade * 1.15; rgba[..., 1] = shade; rgba[..., 2] = shade * 0.9; rgba[..., 3] = lines
him = bpy.data.images.new("ara_hair", S, S, alpha=True); him.pixels.foreach_set(rgba.ravel())
him.filepath_raw = os.path.join(TEX, "ara_hair.png"); him.file_format = 'PNG'; him.save()
hc.data.materials.append(gltf_mat("g_hair", base=him, alpha_img=True, rough=0.45))
parts.append(hc); report["hair"] = tris(hc)

# ---------------- export
for x in bpy.context.selected_objects: x.select_set(False)
for p in parts: p.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_yup=True,
                          export_animations=False, export_skins=False, export_image_format='AUTO', export_image_quality=90,
                          export_cameras=False, export_lights=False)
total = sum(tris(p) for p in parts)
report["total_tris"] = total
# camera views matching studio.py, in glTF (Y-up) coordinates
pts = [v.co for v in bl.data.vertices]
zmin = min(p.z for p in pts); zmax = max(p.z for p in pts); H = zmax - zmin
ymid = (min(p.y for p in pts) + max(p.y for p in pts)) / 2
VIEWS = {"front": (0, 0.52, H * 1.12), "q": (35, 0.52, H * 1.12), "side": (90, 0.52, H * 1.12), "back": (180, 0.52, H * 1.12),
         "face": (0, 0.935, 0.34), "faceq": (30, 0.935, 0.34)}
cams = {}
for v, (az, fz, fh) in VIEWS.items():
    tgt = V((0, ymid, zmin + fz * H)); dist = fh / 2 / (12 / 85); a = math.radians(az)
    c = tgt + V((math.sin(a) * dist, -math.cos(a) * dist, 0))
    cams[v] = {"pos": [c.x, c.z, -c.y], "look": [tgt.x, tgt.z, -tgt.y], "fov": math.degrees(2 * math.atan(12 / 85))}
json.dump({"report": report, "cams": cams, "floor": zmin}, open(os.path.join(os.path.dirname(OUT), "game_info.json"), "w"), indent=1)
print("GAME EXPORT", OUT, os.path.getsize(OUT), json.dumps(report))
