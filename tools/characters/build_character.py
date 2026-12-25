# Build one Sims-style character (MakeHuman via MPFB2 in Blender) and bind it to
# the SAME 65-bone Quaternius skeleton the game's animation clips are authored on
# (assets/models/personaBodyFemale.glb), so every existing clip (walk, sit, talk,
# idle) plays with zero retargeting.
#
#   blender -b --python tools/characters/build_character.py -- <id> <out_dir> [--lod-only]
#
# Spec comes from tools/characters/characters.json. Assets (hair, clothes, skins)
# are MakeHuman's free CC0 / CC-BY packs; see assets/models/characters/LICENSE.md.
import bpy, sys, os, json, math, importlib, re, mathutils

def di(p, k):
    for m in sys.modules:
        if m.endswith(p):
            return getattr(importlib.import_module(m), k)
    raise ImportError(p)

HS = di("mpfb.services.humanservice", "HumanService")
AS = di("mpfb.services.assetservice", "AssetService")
LS = di("mpfb.services.locationservice", "LocationService")
HOP = di("mpfb.entities.objectproperties", "HumanObjectProperties")
TS = di("mpfb.services.targetservice", "TargetService")

ARGS = sys.argv[sys.argv.index("--") + 1:]
CID, OUT = ARGS[0], ARGS[1]
HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
_ALL = json.load(open(os.path.join(HERE, "characters.json"))); SPEC = _ALL[CID]
if SPEC.get("suitOf"): SPEC = {**_ALL[SPEC["suitOf"]], "clothes": [], **SPEC}   # someone who already has a body, in their suit (suit.py)
UAL = os.path.join(REPO, "assets", "models", "personaBodyFemale.glb")
DATA = LS.get_user_data(".") if False else None

def act(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True)
    bpy.context.view_layer.objects.active = o

def wipe():
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()
    for c in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.armatures):
        for x in list(c):
            c.remove(x)

def asset_dir(sub, name):
    p = AS.find_asset_absolute_path(name + ".mhclo", asset_subdir=sub)
    if not p:
        raise RuntimeError("asset not found: %s/%s" % (sub, name))
    return p

# ---------------------------------------------------------------- body
def make_body(s):
    h = HS.create_human()
    macro = dict(gender=0.0, age=0.5, muscle=0.4, weight=0.5, height=0.5, proportions=0.5,
                 african=1/3, asian=1/3, caucasian=1/3)
    macro.update(s.get("macro", {}))
    for k, v in macro.items():
        HOP.set_value(k, v, entity_reference=h)
    TS.reapply_macro_details(h)
    troot = LS.get_mpfb_data("targets")
    for name, w in s.get("targets", {}).items():
        TS.load_target(h, os.path.join(troot, name + ".target.gz"), weight=w)
    # T-pose via the default rig, baked into the mesh
    rig = HS.add_builtin_rig(h, "default_no_toes")
    act(rig); bpy.ops.object.mode_set(mode='POSE')
    for side in "LR":
        pb = rig.pose.bones["upperarm01." + side]; b = rig.data.bones["upperarm01." + side]
        head = rig.matrix_world @ b.head_local; tail = rig.matrix_world @ b.tail_local
        tgt = mathutils.Vector((1 if head.x > 0 else -1, 0, 0))
        q = (tail - head).normalized().rotation_difference(tgt)
        m = rig.matrix_world.to_3x3(); rest = b.matrix_local.to_3x3()
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = (rest.inverted() @ (m.inverted() @ q.to_matrix() @ m) @ rest).to_quaternion()
    bpy.ops.object.mode_set(mode='OBJECT'); bpy.context.view_layer.update()
    act(h)
    if h.data.shape_keys:
        bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
    for m in list(h.modifiers):
        if m.type == 'ARMATURE':
            bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.data.objects.remove(rig)
    h.parent = None
    return h

# ---------------------------------------------------------------- materials
def parse_mhmat(path):
    d = {}
    for line in open(path, errors="ignore"):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        parts = line.split(None, 1)
        d[parts[0]] = parts[1] if len(parts) > 1 else ""
    return d

def find_mhmat(folder, prefer=None):
    names = [f for f in os.listdir(folder) if f.endswith(".mhmat")]
    if prefer and prefer + ".mhmat" in names:
        return os.path.join(folder, prefer + ".mhmat")
    return os.path.join(folder, sorted(names)[0]) if names else None

def make_material(name, mhmat, tint=None, alpha=False, rough=0.6, tex_override=None, spec=0.3, max_px=1024, flat=False, opacity=None, recolor=None):
    mat = bpy.data.materials.new(name); mat.use_nodes = True
    nt = mat.node_tree; bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = rough
    try: bsdf.inputs["Specular IOR Level"].default_value = spec
    except Exception: pass
    col = (1, 1, 1)
    tex = tex_override
    if mhmat:
        d = parse_mhmat(mhmat)
        if d.get("diffuseColor"):
            col = tuple(float(x) for x in d["diffuseColor"].split()[:3])
        if not tex and not flat and d.get("diffuseTexture"):
            tex = os.path.join(os.path.dirname(mhmat), d["diffuseTexture"])
            if not os.path.exists(tex):
                tex = None
    tint_c = tuple(tint) if tint else None
    if tex and os.path.exists(tex):
        img = bpy.data.images.load(tex); img.name = os.path.basename(tex)
        if max(img.size) > max_px:
            r = max_px / max(img.size); img.scale(int(img.size[0]*r), int(img.size[1]*r))
        if recolor:
            recolor_image(img, recolor)
            img.name = CID + "_" + img.name   # the game shares pictures by name: a dyed one must never stand in for the plain one, or another person's
            if alpha:
                img.pack(); img.filepath_raw = "//" + img.name   # else the _lod copy, scaled down later, goes back to the undyed file on disk
        folds = SPEC.get("folds") and mhmat and not alpha and "/clothes/" in mhmat
        nrm = fold_maps(img, os.path.dirname(mhmat)) if folds else None
        if not alpha:
            j = os.path.join(bpy.app.tempdir, os.path.splitext(img.name)[0] + "_%d.jpg" % len(bpy.data.images))
            img.file_format = 'JPEG'; img.filepath_raw = j; img.save(); img.reload()
        tn = nt.nodes.new("ShaderNodeTexImage"); tn.image = img
        src = tn.outputs["Color"]
        if tint_c:
            mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'
            mix.inputs[0].default_value = 1.0
            nt.links.new(src, mix.inputs[6]); mix.inputs[7].default_value = tint_c + (1,)
            src = mix.outputs[2]
        nt.links.new(src, bsdf.inputs["Base Color"])
        if nrm:
            ni = nt.nodes.new("ShaderNodeTexImage"); ni.image = nrm; ni.name = "folds"
            nm = nt.nodes.new("ShaderNodeNormalMap"); nm.inputs["Strength"].default_value = 1.0
            nt.links.new(ni.outputs["Color"], nm.inputs["Color"]); nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
        if alpha:
            nt.links.new(tn.outputs["Alpha"], bsdf.inputs["Alpha"])
    else:
        bsdf.inputs["Base Color"].default_value = (tint_c or col) + (1,)
    if opacity is not None:
        bsdf.inputs["Alpha"].default_value = opacity; mat.blend_method = 'BLEND'; mat.show_transparent_back = False
    elif alpha:
        mat.blend_method = 'CLIP'; mat.alpha_threshold = 0.5
    mat.use_backface_culling = not alpha
    return mat

def _px(img):
    import numpy as np
    w, h = img.size; a = np.empty(w * h * 4, dtype=np.float32); img.pixels.foreach_get(a); return a.reshape(h, w, 4)

def fold_maps(img, folder):
    # "folds": true  the garment's own folds, seams and pockets (2026-12-25). Many of the packs' garments come with a relief map and a
    # shading map that were never used, so cloth was one flat colour. The shading goes into the colour itself (every copy of the body has
    # it, the far ones too); the relief is a normal map on the full copy (export() takes it off the light one).
    import numpy as np
    fs = os.listdir(folder); pick = lambda *k: next((os.path.join(folder, f) for f in sorted(fs) if f.lower().endswith((".png", ".jpg")) and any(x in f.lower() for x in k)), None)
    ao, no, bu = pick("_ao."), pick("norm"), pick("bump"); w, h = img.size; shade = np.ones((h, w), np.float32); out = None
    def load(p, size=None):
        i = bpy.data.images.load(p); i.colorspace_settings.name = 'Non-Color'
        if tuple(i.size) != (size or (w, h)): i.scale(*(size or (w, h)))
        a = _px(i)[..., :3].copy(); bpy.data.images.remove(i); return a
    if ao:
        shade *= np.clip(load(ao).mean(-1), .0, 1) ** .8 * .62 + .38
    if no or bu:
        if no: n = load(no) * 2 - 1
        else:
            g = load(bu).mean(-1); gy, gx = np.gradient(g); n = np.stack([-gx * 5, -gy * 5, np.ones_like(g)], -1)
        blank = n[..., 2] < .15; n[blank] = (0, 0, 1)
        n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-4)
        shade *= np.clip(1 - 1.1 * (1 - n[..., 2]), .55, 1)
        out = bpy.data.images.new(os.path.splitext(img.name)[0] + "_folds", w, h, alpha=False); out.colorspace_settings.name = 'Non-Color'
        a = np.ones((h, w, 4), np.float32); a[..., :3] = n * .5 + .5; out.pixels.foreach_set(a.ravel()); out.update()
        p = os.path.join(bpy.app.tempdir, CID + "_" + out.name + ".png"); out.file_format = 'PNG'; out.filepath_raw = p; out.save(); out.name = CID + "_" + out.name
    a = _px(img); a[..., :3] *= shade[..., None]; img.pixels.foreach_set(a.ravel()); img.update(); img.name = CID + "_" + img.name if not img.name.startswith(CID) else img.name
    print("FOLDS", os.path.basename(folder), "shading" if ao else "", "relief" if out else ""); return out

def recolor_image(img, rules):
    # "recolor": [{"from": [r,g,b], "tol": t, "to": [r,g,b]}, ...]  dyes one cloth of a garment (0-255 screen colours): every pixel within
    # `tol` of `from` takes the new colour and keeps its own light and dark, so the weave stays and the shirt, tie and buttons on the
    # same picture are left alone. No "from" = the whole picture (hair).
    import numpy as np
    w, h = img.size; px = np.empty(w * h * 4, dtype=np.float32); img.pixels.foreach_get(px); px = px.reshape(-1, 4)
    src = px[:, :3].copy(); lum = src @ np.array([0.3, 0.59, 0.11], dtype=np.float32)
    for r in rules:
        if "rect" in r:   # [x0, y0, x1, y1] from the top left, 0-1: painted over in the cloth around it (a printed logo)
            g = px.reshape(h, w, 4); x0, y0, x1, y1 = [int(round(v * s)) for v, s in zip(r["rect"], (w, h, w, h))]; lo, hi = h - y1, h - y0
            g[lo:hi, x0:x1, :3] = np.median(np.concatenate([g[lo:hi, max(0, x0 - 6):x0, :3].reshape(-1, 3), g[lo:hi, x1:x1 + 6, :3].reshape(-1, 3)]), 0); continue
        to = np.array(r["to"], dtype=np.float32) / 255
        if "grey" in r:   # every colourless pixel up to that brightness (flecked cloth), leaving the white shirt and the coloured tie
            m = (src.max(1) - src.min(1) < r.get("sat", 0.14)) & (lum < r["grey"] / 255)
        elif "from" in r:
            m = np.linalg.norm(src - np.array(r["from"], dtype=np.float32) / 255, axis=1) < r.get("tol", 40) / 255
        else:
            m = px[:, 3] > 0.05
        if not m.any():
            raise RuntimeError("recolor: nothing in %s is near %s" % (img.name, r.get("from")))
        k = np.clip(lum[m] / max(float(lum[m].mean()), 1e-3), 0.35, 2.2) ** r.get("contrast", 1.0)
        px[m, :3] = np.clip(to[None, :] * k[:, None], 0, 1)
        print("RECOLOR", img.name, r["to"], "%.1f%%" % (100 * m.mean()))
    img.pixels.foreach_set(px.ravel()); img.update()

def set_mat(obj, mat):
    obj.data.materials.clear(); obj.data.materials.append(mat)

# ---------------------------------------------------------------- the body's own joint weights ("weights": "mh", 2026-12-24)
# By default every vertex takes the weights of the nearest point of the game's mannequin. A body broader or heavier than it (Bruce's
# shoulders) then has upper-arm cloth that belongs to the collar bone: the arm goes down and a puffed ball stays up at the shoulder.
# "mh" uses MakeHuman's own weights, painted for this very mesh with the same bone names, and garments take them through their fit.
RIG = None
def own_rig(h):
    global RIG
    RIG = HS.add_builtin_rig(h, "game_engine")
    return RIG

def own_weights(h, o, path):
    from bl_ext.user_default.mpfb.entities.clothes.mhclo import Mhclo
    from bl_ext.user_default.mpfb.services.clothesservice import ClothesService
    m = Mhclo(); m.load(path)
    if len(m.verts) != len(o.data.vertices):
        raise RuntimeError("weights: %s has %d vertices, its fit %d" % (o.name, len(o.data.vertices), len(m.verts)))
    ClothesService.interpolate_weights(h, o, RIG, m)

def match_rest(parts, ual):
    # Turn the legs and arms so they point exactly the way the game skeleton's do at rest: a clip only turns bones from there, so a
    # body built with its feet apart stood with its feet apart for ever (and its hands inside its trousers). Feet stay flat.
    def head(a, n):
        b = a.pose.bones[n]; return a.matrix_world @ b.head
    def up():
        bpy.context.view_layer.update()
    act(RIG); inv = RIG.matrix_world.inverted()
    feet = {s: RIG.pose.bones["foot_" + s].matrix.to_quaternion() for s in "lr"}
    for s in "lr":
        for n, c in (("thigh", "calf"), ("calf", "foot"), ("upperarm", "lowerarm"), ("lowerarm", "hand"), ("hand", "middle_01")):
            up(); a, b = n + "_" + s, c + "_" + s
            cur = (head(RIG, b) - head(RIG, a)).normalized(); tgt = (head(ual, b) - head(ual, a)).normalized()
            q = cur.rotation_difference(tgt); p = head(RIG, a)
            T = mathutils.Matrix.Translation
            pb = RIG.pose.bones[a]
            pb.matrix = inv @ T(p) @ q.to_matrix().to_4x4() @ T(-p) @ RIG.matrix_world @ pb.matrix
            print("REST %s %.1f deg" % (a, math.degrees(q.angle)))
        # the palm turns with the mannequin's too (measured across the knuckles); the forearm takes half the turn, as a real one does
        up(); ax = (head(RIG, "middle_01_" + s) - head(RIG, "hand_" + s)).normalized()
        flat = lambda v: (v - ax * v.dot(ax)).normalized()
        u = flat(head(RIG, "pinky_01_" + s) - head(RIG, "index_01_" + s)); v = flat(head(ual, "pinky_01_" + s) - head(ual, "index_01_" + s))
        roll = math.atan2(u.cross(v).dot(ax), u.dot(v)); print("REST palm_%s %.1f deg" % (s, math.degrees(roll)))
        for n in ("lowerarm_" + s, "hand_" + s):
            up(); p = head(RIG, n); axn = ax if n[0] == "h" else (head(RIG, "hand_" + s) - p).normalized()
            pb = RIG.pose.bones[n]; T = mathutils.Matrix.Translation
            pb.matrix = inv @ T(p) @ mathutils.Matrix.Rotation(roll / 2, 4, axn) @ T(-p) @ RIG.matrix_world @ pb.matrix
        up(); pb = RIG.pose.bones["foot_" + s]
        pb.matrix = mathutils.Matrix.Translation(pb.matrix.to_translation()) @ feet[s].to_matrix().to_4x4()
    up()
    for o in parts:
        act(o)
        for m in [m for m in o.modifiers if m.type == 'ARMATURE']:
            o.modifiers.remove(m)
        m = o.modifiers.new("rest", 'ARMATURE'); m.object = RIG
        bpy.ops.object.modifier_apply(modifier=m.name)
    return {b.name: head(RIG, b.name) for b in RIG.pose.bones}

def fit_joints(arm, joints):
    # Every joint of the game's skeleton goes inside this body's own limb (as A.R.A.'s are, ara_hq/to_game.py): positions only, so every
    # clip still plays; the pelvis and the root stay, the clips key those. The body is marked "fitted" so the game leaves the joints alone.
    joints = {("Head" if k == "head" else k): v for k, v in joints.items() if k not in ("Root", "pelvis")}
    act(arm); bpy.ops.object.mode_set(mode='EDIT'); eb = arm.data.edit_bones; inv = arm.matrix_world.inverted()
    for b in eb: b.use_connect = False
    was = [(b.name, b.head.copy(), b.tail.copy(), b.roll, b.parent.name if b.parent else "") for b in eb]; shift = {}; far = 0
    for n, hd, tl, ro, par in was:   # parents first; a joint with none of its own (finger tips) moves with its parent
        shift[n] = inv @ joints[n] - hd if n in joints else (shift.get(par) or mathutils.Vector()) if n not in ("root", "pelvis") else mathutils.Vector()
    for n, hd, tl, ro, par in was:
        b = eb[n]; b.head = hd + shift[n]; b.tail = tl + shift[n]; b.roll = ro
        d = (arm.matrix_world.to_3x3() @ shift[n]).length
        if n[-2:] != "_r" and n in ("thigh_l", "calf_l", "foot_l", "spine_03", "Head", "upperarm_l", "hand_l"): print("JOINT %s moved %.1f cm" % (n, d * 100))
    bpy.ops.object.mode_set(mode='OBJECT')

# ---------------------------------------------------------------- assets
def add_asset(h, sub, name, kind, tint=None, alpha=False, mat_name=None, rough=0.6, spec=0.3, flat=False, mat_key=None, opacity=None, recolor=None):
    path = asset_dir(sub, name)
    o = HS.add_mhclo_asset(path, h, asset_type=kind, subdiv_levels=0, set_up_rigging=False)
    mh = find_mhmat(os.path.dirname(path), mat_name)
    if mat_key:
        import glob
        c = [f for f in glob.glob(os.path.join(os.path.dirname(path), '**', '*.mhmat'), recursive=True) if mat_key in f]
        mh = c[0] if c else mh
    set_mat(o, make_material(sub + "_" + name, mh, tint=tint, alpha=alpha, rough=rough, spec=spec, flat=flat, opacity=opacity, recolor=recolor))
    o.name = sub + "_" + name
    if RIG:
        own_weights(h, o, path)
    return o

def build():
    wipe()
    s = SPEC
    h = make_body(s)
    h.name = "body"
    skin_dir = os.path.dirname(AS.find_asset_absolute_path(s["skin"] + ".mhmat", asset_subdir="skins"))
    set_mat(h, make_material("skin", os.path.join(skin_dir, s["skin"] + ".mhmat"), tint=s.get("skinTint"), rough=0.55, spec=0.35, max_px=4096))  # full res for the close-up copy; the _lod copy is cut to 512 at export
    # make-up / lips are part of the photo's look (A.I.S.H.A.'s red lipstick etc.) via the skin choice
    if s.get("weights") == "mh":
        own_rig(h)
    parts = [h]
    eye = add_asset(h, "eyes", "low-poly", "Eyes")
    emat = AS.find_asset_absolute_path(s.get("eyes", "brown") + ".mhmat", asset_subdir="eyes")
    set_mat(eye, make_material("eyes", emat, rough=0.15, spec=0.8)); parts.append(eye)
    parts.append(add_asset(h, "eyebrows", s.get("brows", "eyebrow001"), "Eyebrows", tint=s.get("browTint", (0.05, 0.03, 0.02)), alpha=True))
    parts.append(add_asset(h, "eyelashes", s.get("lashes", "eyelashes01"), "Eyelashes", alpha=True))
    if s.get("hair"):
        parts.append(add_asset(h, "hair", s["hair"], "Hair", tint=s.get("hairTint"), alpha=True, rough=s.get("hairRough", 0.45), mat_key=s.get("hairMat"), recolor=[{"to": s["hairColor"]}] if s.get("hairColor") else None))
    body_span(h)   # measured before any garment hides skin (shoes hide the soles), as body_span's own note says
    for c in s.get("clothes", []):
        o = add_asset(h, "clothes", c["name"], "Clothes", tint=c.get("tint"), mat_name=c.get("mat"),
                      alpha=c.get("alpha", False), rough=c.get("rough", 0.7), flat=c.get("flat", False), opacity=c.get("opacity"), recolor=c.get("recolor"))
        shape_garment(h, o, c, s)
        z0, z1 = body_span(h); ws = [(o.matrix_world @ v.co).z for v in o.data.vertices]
        if ws:
            print("SPAN %s %.3f-%.3f" % (c["name"], (min(ws) - z0) / (z1 - z0), (max(ws) - z0) / (z1 - z0)))
        parts.append(o)
    return h, parts

# ---------------------------------------------------------------- garment edits (worker #470)
# Heights are fractions of the body's standing height (0 = soles, 1 = top of the head), so a spec reads like a tailor's note.
#   "keep": [lo, hi]      keep only the garment's vertices between those heights (a shirt cut at the waist = tucked in,
#                         a knee boot cut at the ankle = a shoe). Faces that lose a vertex go with it.
#   "bodyKeep": [lo, hi]  body skin in that band is NOT hidden by this garment (MakeHuman hides the skin under clothes;
#                         after a cut the skin above / below must come back or there is a hole).
#   "skinTop": [back, front]  a shoe's upper above the slanted line from the heel collar (back) to the toe box (front),
#                         both fractions of the SHOE's own height, is drawn in the body's skin colour: an open pump's bare instep.
_SPAN = {}
def body_span(h):
    # measured once, before any garment hides skin (a hidden band would move the soles or the head)
    if h.name in _SPAN:
        return _SPAN[h.name]
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get(); ev = h.evaluated_get(dg); me = ev.to_mesh()
    zs = [(h.matrix_world @ v.co).z for v in me.vertices]; ev.to_mesh_clear()
    _SPAN[h.name] = (min(zs), max(zs))
    return _SPAN[h.name]

def _in_group(h, vg):
    return {v.index for v in h.data.vertices for g in v.groups if g.group == vg.index and g.weight > 0}

def shape_garment(h, o, c, s):
    import time; _t = time.time()
    if not any(k in c for k in ("keep", "bodyKeep", "bodyKeepX", "bodyHide", "skinTop", "tuck", "waist")):
        return
    import bmesh
    bpy.context.view_layer.update()   # a just-added asset's matrix_world is stale until the scene updates
    z0, z1 = body_span(h); H = z1 - z0
    # MPFB names the skin-hiding group after the .mhclo file
    base = os.path.splitext(os.path.basename(asset_dir("clothes", c["name"])))[0].replace(" ", "_")
    vg = h.vertex_groups.get("Delete." + base)
    mw = h.matrix_world
    if vg and "bodyKeep" in c:
        lo, hi = z0 + c["bodyKeep"][0] * H, z0 + c["bodyKeep"][1] * H
        vg.remove([v.index for v in h.data.vertices if lo <= (mw @ v.co).z <= hi])
    if "bodyHide" in c:
        # "bodyHide": [lo, hi]  body skin in that band IS hidden under this garment (the opposite of bodyKeep; worker #474): a tight
        # skirt over full thighs, where the 8 mm sink (fix_rig.py) is not enough and posed thighs (stand, walk) pushed skin through
        # the back of the skirt. Optional third value: how much skin (metres, default 25 mm) stays above the garment's own hem so
        # the legs still run up into it (hide_under).
        if not vg:
            vg = h.vertex_groups.new(name="Delete." + base)
            # a garment that brought no delete group needs its own mask (MPFB adds one per group it makes)
            mk = h.modifiers.new("Hide." + base, 'MASK'); mk.vertex_group = vg.name; mk.invert_vertex_group = True
        lo, hi = z0 + c["bodyHide"][0] * H, z0 + c["bodyHide"][1] * H
        margin = c["bodyHide"][2] if len(c["bodyHide"]) > 2 else 0.025
        sink = c["bodyHide"][3] if len(c["bodyHide"]) > 3 else 0.0
        hide, keep = hide_under(h, o, lo, hi, margin)
        vg.add(hide, 1.0, 'REPLACE')
        if sink > 0:
            # the skin kept under the hem sinks inward, from nothing at the hem (seen) to `sink` metres 2 cm up (always covered),
            # so a straightened or walking thigh can't push it out through the back of a tight skirt
            mi = mw.inverted(); m3 = mw.to_3x3()
            for i, up in keep:
                v = h.data.vertices[i]; n = (m3 @ v.normal).normalized()
                v.co = mi @ ((mw @ v.co) - n * sink * min(1.0, up / 0.02))
    if vg and "bodyKeepX" in c:
        # "bodyKeepX": f  keeps the ARM skin under long sleeves (|x| beyond f x height in the T-pose the body is built in):
        # the game's stand fits the shoulder / elbow / wrist joints onto that skin (relaxedStand fitArmJoints); with none,
        # a full body swallows the mannequin's arm bones and the sleeves vanish into the torso.
        # The kept skin is sunk 12 mm (c["bodyKeepSink"]) so it stays inside the sleeve; it only has to be there, never seen.
        X = c["bodyKeepX"] * H
        grp = _in_group(h, vg)   # once: asking per vertex made this quadratic (minutes on a full body)
        idx = set(v.index for v in h.data.vertices if v.index in grp and abs((mw @ v.co).x) >= X)
        vg.remove(list(idx))
        sink = c.get("bodyKeepSink", 0.012); mi = mw.inverted(); m3 = mw.to_3x3()
        print("TIMING keepX select", c["name"], len(idx), round(time.time() - _t, 2))
        for i in idx:
            v = h.data.vertices[i]; co = mw @ v.co; n = (m3 @ v.normal).normalized()
            v.co = mi @ (co - n * sink)
    if "keep" in c:
        lo, hi = z0 + c["keep"][0] * H, z0 + c["keep"][1] * H
        mw = o.matrix_world
        bm = bmesh.new(); bm.from_mesh(o.data)
        bad = [v for v in bm.verts if not (lo <= (mw @ v.co).z <= hi)]
        bmesh.ops.delete(bm, geom=bad, context='VERTS')
        bm.to_mesh(o.data); bm.free(); o.data.update()
    if "waist" in c:
        # "waist": [full, free, gap]  trousers under a loose jumper: from `free` up to `full` the waistband closes onto the body, so it
        # stays inside the jumper instead of showing through it (the reverse of "tuck")
        tuck_garment(h, o, c["waist"], z0, H, up=True)
    if "tuck" in c:
        tuck_garment(h, o, c["tuck"], z0, H)
    if "skinTop" in c:
        mw = o.matrix_world
        pts = [mw @ v.co for v in o.data.vertices]
        sz0, sz1 = min(p.z for p in pts), max(p.z for p in pts)
        skin = make_material("shoe_skin", None, tint=c.get("skinColor", (0.62, 0.42, 0.33)), rough=0.55)
        o.data.materials.append(skin); si = len(o.data.materials) - 1
        back, front = c["skinTop"]
        # each foot on its own: front = the toe end (MakeHuman faces -Y)
        for side in (1, -1):
            vs = [i for i, p in enumerate(pts) if (p.x > 0) == (side > 0)]
            if not vs:
                continue
            ys = [pts[i].y for i in vs]; yb, yf = max(ys), min(ys)
            top = set()
            for i in vs:
                t = (pts[i].y - yb) / ((yf - yb) or 1)
                line = sz0 + (back + (front - back) * t) * (sz1 - sz0)
                if pts[i].z > line:
                    top.add(i)
            for poly in o.data.polygons:
                if all(v in top for v in poly.vertices):
                    poly.material_index = si

# Body vertices in [lo, hi] that lie under the garment at least `margin` metres above ITS OWN hem right there (a hem is never a
# flat line: a flat cut left holes where it rises at the sides). The hem is read off the garment: the lowest garment point in
# each 2 cm column (x, y), looked up over the 3 x 3 columns around a body point. A body point with no garment around it is kept.
# Returns (hidden indices, [(index, height above the hem)] for the covered skin kept under the hem).
def hide_under(h, o, lo, hi, margin):
    cell = 0.02; low = {}
    ow = o.matrix_world
    for v in o.data.vertices:
        p = ow @ v.co; k = (math.floor(p.x / cell), math.floor(p.y / cell))
        if p.z < low.get(k, 1e9):
            low[k] = p.z
    mw = h.matrix_world; out = []; keep = []
    for v in h.data.vertices:
        p = mw @ v.co
        if not (lo <= p.z <= hi):
            continue
        kx, ky = math.floor(p.x / cell), math.floor(p.y / cell)
        hem = min((low[(kx + a, ky + b)] for a in (-1, 0, 1) for b in (-1, 0, 1) if (kx + a, ky + b) in low), default=None)
        if hem is None:
            continue
        if p.z >= hem + margin:
            out.append(v.index)
        elif p.z > hem:
            keep.append((v.index, p.z - hem))
    return out, keep

#   "tuck": [full, free, gap]  a shirt tucked into a skirt or trousers (worker #474): every garment vertex below the height
#                         `full` is pulled onto the body (nearest skin point + `gap` metres out along the skin's normal), and the
#                         pull fades to nothing at `free`. The garment's cut hem then sits inside the tight skirt drawn over it
#                         (before, a loose shirt cut at the waist flared out over the skirt as a ragged frill), and the shirt
#                         follows the waist into the hips the way a tucked, fitted shirt does.
def tuck_garment(h, o, tk, z0, H, up=False):
    from mathutils import kdtree
    full, free, gap = z0 + tk[0] * H, z0 + tk[1] * H, tk[2]
    if (free <= full) != up:
        raise RuntimeError("tuck: free (%s) must be above full (%s)" % (tk[1], tk[0]))
    bpy.context.view_layer.update()
    hw, hn = h.matrix_world, h.matrix_world.to_3x3()
    # only the body's torso band can receive a tucked shirt (never an arm or a hand: the T-pose arms are out at the sides)
    pts = [(hw @ v.co, (hn @ v.normal).normalized()) for v in h.data.vertices]
    lo, hi = min(full, free), max(full, free) + (0.08 * H if up else 0)
    skin = 13380 if up else len(pts)   # MakeHuman's own skin comes first; its helper shapes (tights, skirt) after it stand off the body
    band = [i for i, (p, n) in enumerate(pts) if i < skin and lo - 0.15 * H <= p.z <= hi + 0.05 * H and abs(p.x) < 0.11 * H]
    if not band:
        return 0
    kd = kdtree.KDTree(len(band))
    for k, i in enumerate(band):
        kd.insert(pts[i][0], k)
    kd.balance()
    ow = o.matrix_world; oi = ow.inverted(); moved = 0
    for v in o.data.vertices:
        p = ow @ v.co
        if (p.z <= free) if up else (p.z >= free):
            continue
        t = 1.0 if ((p.z >= full) if up else (p.z <= full)) else (free - p.z) / (free - full)
        t = t * t * (3 - 2 * t)
        q, k, _ = kd.find(p)
        bp, bn = pts[band[k]]
        tgt = bp + bn * gap
        # only ever pulled IN: a point already closer to the skin than the target stays (never pushed out of a tight fit)
        if (p - bp).dot(bn) <= gap:
            continue
        v.co = oi @ p.lerp(tgt, t); moved += 1
    o.data.update()
    print("TUCK", o.name, moved)
    return moved

# ---------------------------------------------------------------- fit + skin to the game skeleton
def bbox(o):
    pts = [o.matrix_world @ mathutils.Vector(c) for c in o.bound_box]
    return (mathutils.Vector([min(p[i] for p in pts) for i in range(3)]), mathutils.Vector([max(p[i] for p in pts) for i in range(3)]))

def fit_and_skin(h, parts):
    # helper geometry stays until every asset is fitted (eyes / shoes reference it)
    joints = {}; act(h)
    # the WHOLE body's box, before the feet hidden inside shoes are cut away: measured from the ankles up, somebody in shoes came out a tenth too tall
    whole = None
    if "body" in h.vertex_groups:
        gi = h.vertex_groups["body"].index
        P = [h.matrix_world @ v.co for v in h.data.vertices if any(g.group == gi and g.weight > .5 for g in v.groups)]
        if P: whole = (mathutils.Vector([min(p[i] for p in P) for i in range(3)]), mathutils.Vector([max(p[i] for p in P) for i in range(3)]))
    for m in list(h.modifiers):
        if m.type == 'MASK':
            bpy.ops.object.modifier_apply(modifier=m.name)
    if RIG:
        for g in [g for g in h.vertex_groups if g.name not in RIG.data.bones]:
            h.vertex_groups.remove(g)
    else:
        h.vertex_groups.clear()
    # load the game's own rig + body as the weight reference
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=UAL)
    new = [o for o in bpy.data.objects if o not in before]
    arm = next(o for o in new if o.type == 'ARMATURE')
    ref = next(o for o in new if o.type == 'MESH' and o.name.startswith("Superhero"))
    for o in new:
        if o.type not in ('ARMATURE',) and o is not ref:
            bpy.data.objects.remove(o)
    if RIG:
        bpy.context.view_layer.update(); joints = match_rest(parts, arm)
    rmin, rmax = bbox(ref)
    bmin, bmax = bbox(h)
    hmult = SPEC.get("height", 1.0)
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts: o.select_set(True)
    bpy.context.view_layer.objects.active = h
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bmin, bmax = whole or bbox(h)
    sc = (rmax.z - rmin.z) / (bmax.z - bmin.z) * hmult
    for o in parts:
        o.scale = (sc, sc, sc)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bmin, bmax = (whole[0] * sc, whole[1] * sc) if whole else bbox(h)
    off = mathutils.Vector(((rmin.x + rmax.x)/2 - (bmin.x + bmax.x)/2, (rmin.y + rmax.y)/2 - (bmin.y + bmax.y)/2, rmin.z - bmin.z))
    for o in parts:
        o.location = off
    bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)
    if RIG:
        fit_joints(arm, {k: v * sc + off for k, v in joints.items()}); h["fitted"] = 1
    # weights: nearest face of the game's own body, per vertex
    for o in parts:
        act(o)
        if RIG:
            for a, b in (("head", "Head"), ("Root", "root")):
                if a in o.vertex_groups: o.vertex_groups[a].name = b
            for vg in ref.vertex_groups:
                if vg.name not in o.vertex_groups: o.vertex_groups.new(name=vg.name)
            bare = [v.index for v in o.data.vertices if not any(g.weight > 1e-4 for g in v.groups)]
            if bare: raise RuntimeError("weights: %d vertices of %s follow no bone" % (len(bare), o.name))
        else:
            for vg in ref.vertex_groups:
                o.vertex_groups.new(name=vg.name)
            m = o.modifiers.new("dt", 'DATA_TRANSFER')
            m.object = ref; m.use_vert_data = True; m.data_types_verts = {'VGROUP_WEIGHTS'}
            m.vert_mapping = 'POLYINTERP_NEAREST'
            bpy.ops.object.datalayout_transfer(modifier=m.name)
            bpy.ops.object.modifier_apply(modifier=m.name)
        bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
        bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
        o.parent = arm
        am = o.modifiers.new("Armature", 'ARMATURE'); am.object = arm
    bpy.data.objects.remove(ref)
    if RIG:
        bpy.data.objects.remove(RIG)
    return arm

def export(arm, parts, path, lod):
    bpy.ops.object.select_all(action='DESELECT')
    arm.select_set(True)
    for o in parts:
        if lod:
            act(o)
            r = SPEC.get("lodRatio", 0.35) if o.name != "eyes_low-poly" else 1.0
            if len(o.data.vertices) > 400 and r < 1:
                d = o.modifiers.new("dec", 'DECIMATE'); d.ratio = r
                # decimate must come before the armature modifier
                bpy.ops.object.modifier_move_to_index(modifier=d.name, index=0)
                bpy.ops.object.modifier_apply(modifier=d.name)
    arm.select_set(True)
    for o in parts:
        o.select_set(True)
    if lod:
        for m in bpy.data.materials:
            for n in [n for n in (m.node_tree.nodes if m.node_tree else []) if n.type == 'NORMAL_MAP' or n.name == "folds"]: m.node_tree.nodes.remove(n)
        for img in bpy.data.images:
            if max(img.size) > 512:
                r = 512 / max(img.size); img.scale(int(img.size[0]*r), int(img.size[1]*r))
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True,
                              export_animations=False, export_skins=True, export_apply=False,
                              export_image_format='AUTO', export_image_quality=88, export_yup=True, export_cameras=False, export_lights=False, export_extras=bool(RIG))

if os.environ.get("CHAR_LIB"):  # imported by another builder (build_ara_v2.py): functions only
    pass
else:
  h, parts = build()
  arm = fit_and_skin(h, parts)
  if SPEC.get("suit"):
      sys.path.insert(0, HERE); import suit; parts.append(suit.wear(h, arm, SPEC["suit"], CID))
  os.makedirs(OUT, exist_ok=True)
  if "--blend" in ARGS:
      bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, CID + ".blend"))
  if "--lod-only" not in ARGS:
      export(arm, parts, os.path.join(OUT, CID + ".glb"), False)
      print("EXPORTED", CID, os.path.getsize(os.path.join(OUT, CID + ".glb")))
  # the _lod copy is exported (and its images cut to 512) after the full one, so the full copy keeps full-res textures
  export(arm, parts, os.path.join(OUT, CID + "_lod.glb"), True)
  print("EXPORTED LOD", CID, os.path.getsize(os.path.join(OUT, CID + "_lod.glb")))

  # Normal + roughness maps on the FULL-DETAIL copy only (tools/characters/pbr_upgrade.py; the _lod copy keeps its small budget).
  # Run with the system python (numpy + pillow), not Blender's. A failure is loud: the GLB is fine but renders flat until it runs.
  if "--lod-only" not in ARGS and "--no-pbr" not in ARGS:
      import subprocess, shutil
      py = os.environ.get("PBR_PYTHON") or shutil.which("python3") or "python3"
      up = os.path.join(os.path.dirname(os.path.abspath(__file__)), "pbr_upgrade.py")
      r = subprocess.run([py, up, os.path.join(OUT, CID + ".glb"), "--force"])
      if r.returncode:
          print("PBR FAILED", CID, "exit", r.returncode, "- run: python3 tools/characters/pbr_upgrade.py", os.path.join(OUT, CID + ".glb"))
      else:
          print("PBR", CID, os.path.getsize(os.path.join(OUT, CID + ".glb")))
