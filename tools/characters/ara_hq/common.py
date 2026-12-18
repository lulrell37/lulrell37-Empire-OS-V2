# Shared helpers for the high-quality A.R.A. build (Blender 4.2, Cycles). Exec'd by each stage script.
import bpy, bmesh, mathutils, math, os, sys, json, random
from mathutils import Vector as V
# CHAR=<id> builds another person from tools/characters/people/<id>.json in their own work folder; no CHAR = A.R.A. as before.
CHAR = os.environ.get("CHAR", "ara")
WORK = os.path.join(os.environ.get("CHAR_WORK") or "/home/runner/workspace/.tools/char-work", "ara_hq" if CHAR == "ara" else CHAR + "_hq")   # on the disk: the home folder here is memory, and is emptied by a restart
_sp = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "people", CHAR + ".json")
SPEC = json.load(open(_sp))             # A.R.A. has her own spec too since 2026-12-18 (his fixes to her first render are in it)
os.makedirs(WORK, exist_ok=True)
ARGV = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

def di(p, k):
    import importlib
    for m in list(sys.modules):
        if m.endswith(p): return getattr(importlib.import_module(m), k)
    raise ImportError(p)

def mpfb():
    return dict(HS=di("mpfb.services.humanservice", "HumanService"), TS=di("mpfb.services.targetservice", "TargetService"),
                LS=di("mpfb.services.locationservice", "LocationService"), AS=di("mpfb.services.assetservice", "AssetService"),
                HOP=di("mpfb.entities.objectproperties", "HumanObjectProperties"))

ASSETS = os.path.expanduser("/home/runner/workspace/.config/blender/4.2/extensions/.user/user_default/mpfb/data")

def act(o):
    for x in bpy.context.selected_objects: x.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o

def obj(name):
    return bpy.data.objects.get(name)

def save(name):
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(WORK, name + ".blend"))
    print("SAVED", name)

def load(name):
    bpy.ops.wm.open_mainfile(filepath=os.path.join(WORK, name + ".blend"))

def link(o, coll=None):
    (coll or bpy.context.scene.collection).objects.link(o); return o

def smooth_shade(o):
    for p in o.data.polygons: p.use_smooth = True

def principled(name, col, rough=0.5, **kw):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = tuple(col[:3]) + (1,)
    b.inputs["Roughness"].default_value = rough
    for k, v in kw.items():
        if k in b.inputs: b.inputs[k].default_value = v
    return m

def evaluated_copy(o, name):
    """The object as you see it (pose, modifiers) frozen into a plain mesh."""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg)
    me.transform(o.matrix_world)
    c = bpy.data.objects.new(name, me); link(c); return c
