# Re-does fix_rig.py's SKIN UNDER CLOTHES step on an already-fixed character GLB, with the tapered inset (worker #475), keeping
# everything else in it (face bake, PBR textures, inflated / transplanted shoes, weights) exactly as it is.
#   blender -b --python tools/characters/retaper.py -- <shipped.glb> <raw.glb> <map.json>
# Writes the body's new positions (and normals) as a map keyed by its current ones; retaper.js patches them into the GLB in place,
# so no texture is re-encoded (normally run through `node tools/characters/retaper.js`, which does both).
# raw.glb = the same character straight out of build_character.py (no fix_rig). Its body has the same vertices in the same order
# (by position) as the shipped body, which differs from it only by the old inset (each vertex untouched or exactly 8 mm in). The body is
# put back to the raw positions and sunk again the new way. Refuses (exit 1, nothing written) if the bodies don't line up that way,
# or if the shipped body was already retapered (a second run would sink it twice). Run it after any ship that replaces the GLBs
# with ones made before this fix.
import bpy, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import skin_inset
from inset_taper import INSET
SHIP, RAW, MAP = sys.argv[sys.argv.index("--") + 1:][:3]

def body_positions(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=path)
    b = bpy.data.objects["body"]
    return [b.matrix_world @ v.co for v in b.data.vertices], vertex_uvs(b.data)

def vertex_uvs(me):
    """Each vertex's UV (the inset never moves UVs, so it identifies a vertex across builds; glTF vertices carry one UV each)."""
    uv = [None] * len(me.vertices)
    if me.uv_layers:
        lay = me.uv_layers[0].data
        for l in me.loops:
            if uv[l.vertex_index] is None: uv[l.vertex_index] = (round(lay[l.index].uv[0], 5), round(lay[l.index].uv[1], 5))
    return uv

raw, rawuv = body_positions(RAW)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SHIP)
for o in [o for o in bpy.data.objects if o.type == 'MESH' and not o.vertex_groups]:
    bpy.data.objects.remove(o)
body = bpy.data.objects["body"]; mw = body.matrix_world; mi = mw.inverted(); m3 = mw.to_3x3()
byuv = {}
for i, k in enumerate(rawuv): byuv.setdefault(k, []).append(i)
# each shipped body vertex is either where the raw build had it, or INSET in from there (the flat inset). Matched by UV + that
# distance, not by index: a decimated LOD or a body with feet removed (transplant_shoes.js) has other vertex counts.
target, moved, odd = [], 0, 0
for v, k in zip(body.data.vertices, vertex_uvs(body.data)):
    p = mw @ v.co; hit = None
    for i in byuv.get(k, ()) if k is not None else ():
        d = (raw[i] - p).length
        if d < 0.0003: hit = (raw[i], False); break
        if abs(d - INSET) < 0.0003: hit = (raw[i], True)
    if hit is None: target.append(None); odd += 1; continue
    target.append(hit[0]); moved += hit[1]
if odd > max(3, len(target) // 500):
    print("RETAPER REFUSED: %d body vertices are neither where the raw build has them nor 8 mm in from there "
          "(already retapered, or a different build)" % odd); sys.exit(1)
old = [(v.co.copy(), v.normal.copy()) for v in body.data.vertices]
for v, t in zip(body.data.vertices, target):
    if t is not None: v.co = mi @ t
body.data.update()
print("RESTORED", moved, "vertices the flat inset had moved;", odd, "left where they were (no raw match)")
print(skin_inset.report(skin_inset.sink_skin(body, skin_inset.garments(bpy.data.objects, body))))
G = lambda c: [round(c.x, 6), round(c.z, 6), round(-c.y, 6)]   # Blender mesh coords -> glTF (y up)
out = [G(o) + G(v.co) + G(v.normal) + G(on) for (o, on), v in zip(old, body.data.vertices)]
import json
json.dump({"body": "body", "count": len(out), "verts": out}, open(MAP, "w"))
print("RETAPER MAP", MAP, len(out))
