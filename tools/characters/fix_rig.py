# Post-fix for a built character GLB (no MPFB needed): blender -b --python fix_rig.py -- in.glb out.glb
# 1) HANDS: the build copied finger weights from the mannequin's FIST mesh onto an OPEN hand, so curled finger bones dragged the
#    open fingers into shards ("disfigured hands"). Every vertex that is mostly hand/finger now follows the hand bone rigidly.
# 2) CLOTHES / HAIR: weights are re-read from the character's own body (nearest surface point), so a sleeve, trouser leg or shoe moves
#    exactly with the skin under it (before, each layer was weighted against the mannequin separately and skin poked through at knees/elbows).
import bpy, sys, bmesh
from mathutils import kdtree
IN, OUT = sys.argv[sys.argv.index("--") + 1:][:2]
OWN = "--own-weights" in sys.argv   # built with the body's own weights ("weights": "mh"): leg wear already follows the legs
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=IN)
for o in [o for o in bpy.data.objects if o.type == 'MESH' and not o.vertex_groups]:
    bpy.data.objects.remove(o)
body = bpy.data.objects["body"]
FING = ('index_', 'middle_', 'ring_', 'pinky_', 'thumb_')
def side(n): return n[-1] if n.endswith(('_l', '_r')) else None
def is_hand(n): return n.startswith('hand_') or n.startswith(FING)
def rigid_hands(o):
    names = {g.index: g.name for g in o.vertex_groups}
    hg = {s: o.vertex_groups.get('hand_' + s) for s in 'lr'}
    n = 0
    for v in o.data.vertices:
        tot = {'l': 0.0, 'r': 0.0}; w = {}
        for g in v.groups:
            nm = names[g.group]
            if is_hand(nm) and side(nm): tot[side(nm)] += g.weight; w[(nm, g.group)] = g.weight
        for s in 'lr':
            if tot[s] > 0.5 and hg[s]:
                for g in v.groups:
                    nm = names[g.group]
                    if side(nm) == s and nm.startswith(FING): o.vertex_groups[g.group].remove([v.index])
                hg[s].add([v.index], 1.0, 'REPLACE')
                # keep the (small) forearm share so the wrist blends instead of snapping
                n += 1
    return n
cnt = rigid_hands(body)
for o in bpy.data.objects:
    if o.type == 'MESH' and o is not body and o.vertex_groups: cnt += rigid_hands(o)
HMAX = max((body.matrix_world @ v.co).z for v in body.data.vertices)
NEAR = 0.035        # metres: farther than this from any body vertex = no skin under the garment there
LOWER = 0.5 * HMAX   # only the legs and feet take the body's weights (tops keep theirs: re-reading them put spikes at the shoulders)
# clothes etc follow the body
for o in list(bpy.data.objects):
    # only leg wear (pants, shoes...) follows the body's legs: a skirt hem between the legs would split into shreds when each vertex picks a different leg
    if OWN or o.type != 'MESH' or o is body or not any(k in o.name.lower() for k in ('pant', 'trouser', 'jean', 'legging', 'shoe', 'boot', 'flat', 'heel', 'sneaker', 'sock', 'short', 'uggs', 'ugg')): continue
    bm = bmesh.new(); bm.from_mesh(body.data); bm.verts.ensure_lookup_table()
    kd = kdtree.KDTree(len(bm.verts))
    for v in bm.verts: kd.insert(body.matrix_world @ v.co, v.index)
    kd.balance()
    bnames = {g.index: g.name for g in body.vertex_groups}
    vgs = {g.name: o.vertex_groups[g.name] for g in body.vertex_groups}
    for v in o.data.vertices:
        if (o.matrix_world @ v.co).z > LOWER: continue
        co, idx, d = kd.find(o.matrix_world @ v.co)
        # MakeHuman deletes the skin under tight leg wear (jeans, leggings): with no leg under it the nearest body vertex is the crotch
        # or a foot and the trousers tore apart at the hips when a thigh lifted. There the garment keeps its own (mannequin) weights.
        if d > NEAR: continue
        for g in vgs.values(): g.remove([v.index])
        for g in body.data.vertices[idx].groups:
            vgs[bnames[g.group]].add([v.index], g.weight, 'REPLACE')
    bm.free()
    cnt += 1
# 2b) SKIRTS / DRESSES / LONG COATS: below the hips each hem vertex picked one leg, so a seated or walking skirt split into shards. Smooth the leg
#     weights across the fabric (the part above the hips keeps its own weights).
for o in [o for o in bpy.data.objects if o.type == 'MESH' and any(k in o.name.lower() for k in ('skirt', 'dress', 'gown', 'robe', 'coat', 'cardigan'))]:
    names = {g.index: g.name for g in o.vertex_groups}
    W = [{names[g.group]: g.weight for g in v.groups} for v in o.data.vertices]
    fixed = {v.index for v in o.data.vertices if (o.matrix_world @ v.co).z > LOWER}
    adj = [set() for _ in W]
    for e in o.data.edges:
        a_, b_ = e.vertices; adj[a_].add(b_); adj[b_].add(a_)
    # also tie vertices that sit at the same spot (seams, split hems) so the cloth can't tear along them
    pos = {}
    for v in o.data.vertices: pos.setdefault(tuple(round(c, 4) for c in v.co), []).append(v.index)
    for grp in pos.values():
        for i in grp: adj[i].update(j for j in grp if j != i)
    for _ in range(40):
        N2 = []
        for i, w in enumerate(W):
            if i in fixed or not adj[i]: N2.append(w); continue
            acc = {}
            for j in adj[i] | {i}:
                for k, x in W[j].items(): acc[k] = acc.get(k, 0) + x / (len(adj[i]) + 1)
            N2.append(acc)
        W = N2
    for v in o.data.vertices:
        if v.index in fixed: continue
        top = sorted(W[v.index].items(), key=lambda kv: -kv[1])[:4]; tot = sum(x for _, x in top) or 1
        for vg in o.vertex_groups: vg.remove([v.index])
        for k, x in top: o.vertex_groups[k].add([v.index], x / tot, 'REPLACE')
# 2c) FITTED SHIRTS: under the arms each shirt vertex took the nearest skin point, some on the arm and some on the ribs, so lowering the
#     arms tore a hole at the armpit. Blend the weights across the shirt so neighbours move together, then renormalise (4 bones max).
def move_weight(o, frm, to, frac=1.0):
    if frm not in o.vertex_groups: return
    gf = o.vertex_groups[frm]; gt = o.vertex_groups.get(to) or o.vertex_groups.new(name=to)
    for v in o.data.vertices:
        for g in v.groups:
            if g.group == gf.index and g.weight > 0:
                w = g.weight * frac; gt.add([v.index], w, 'ADD'); gf.add([v.index], g.weight - w, 'REPLACE')
for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.name.lower().startswith(('collar',)) and o.vertex_groups]:
    # a collar sits on the shoulders: following the head made it stand up whenever she looked down
    move_weight(o, 'Head', 'spine_03'); move_weight(o, 'neck_01', 'spine_03', 0.6)
for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.name.lower().startswith(('shirt', 'cuff')) and o.vertex_groups]:
    # sleeves end at the wrist: the hand turning must not drag the cuff over the fingers
    for sd in ('l', 'r'): move_weight(o, 'hand_' + sd, 'lowerarm_' + sd)
for o in [o for o in bpy.data.objects if o.type == 'MESH' and o.name.lower().startswith('shirt') and o.vertex_groups]:
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode='WEIGHT_PAINT')
    bpy.ops.object.vertex_group_smooth(group_select_mode='ALL', factor=0.5, repeat=12, expand=0.0)
    bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
    bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    print("SHIRT SMOOTHED", o.name)
# 3) SKIN UNDER CLOTHES: where a garment covers the body, sink the body (8 mm, fading to 0 near each garment's open edge so a
#    waistband / cuff / hem leaves no notch; skin_inset.py) so bent knees / hips / elbows never poke skin through it.
import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import skin_inset
print(skin_inset.report(skin_inset.sink_skin(body, skin_inset.garments(bpy.data.objects, body))))
print("FIXED", IN, cnt)
bpy.ops.object.select_all(action='DESELECT')
for o in bpy.data.objects:
    if o.type in ('MESH', 'ARMATURE'): o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_animations=False, export_skins=True,
                          export_apply=False, export_image_format='AUTO', export_image_quality=88, export_yup=True,
                          export_vertex_color='ACTIVE', export_extras=OWN)  # A.R.A. v2 carries her makeup as vertex colour; others have none
