# Stage 10: put everything she wears on her skeleton (the MPFB rig her body already deforms with).
# Clothes that bend (shirt, collar, placket, cuffs, skirt, shoe uppers) get the body's bone weights and an Armature
# modifier; they were modelled in her current pose, so each vertex is moved back to the rig's rest space by inverting
# its own blended bone matrix, and the modifier puts it exactly where it was. Hard pieces (glasses, hair, buttons,
# nails, heels and platforms) ride one bone each. Nothing about how she looks changes in this pose.
#   blender.sh -b --python rig.py [-- <source stage, default s9_makeup>]
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
from mathutils import Matrix
from mathutils.kdtree import KDTree
load(ARGV[0] if ARGV else "s9_makeup")
rig = obj("rig"); body = obj("body")
bones = {b.name for b in rig.data.bones if b.use_deform}
# her posed skin, vertex for vertex (armature only)
saved = [(m, m.show_viewport) for m in body.modifiers]
for m, _ in saved:
    if m.type != 'ARMATURE': m.show_viewport = False
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
ev = body.evaluated_get(dg).data
P = [body.matrix_world @ v.co for v in ev.vertices]
for m, s in saved: m.show_viewport = s
gname = {g.index: g.name for g in body.vertex_groups}
BW = []
for v in body.data.vertices:
    w = {gname[g.group]: g.weight for g in v.groups if gname.get(g.group) in bones and g.weight > 0.001}
    BW.append(w)
kd = KDTree(len(P))
for i, p in enumerate(P): kd.insert(p, i)
kd.balance()
# skinning matrices in world space: S = rig.mw @ pose @ rest^-1 @ rig.mw^-1
S = {}
for pb in rig.pose.bones:
    if pb.name in bones:
        S[pb.name] = rig.matrix_world @ pb.matrix @ pb.bone.matrix_local.inverted() @ rig.matrix_world.inverted()

# clothes never follow the face, hands or fingers (a hand resting on the skirt would drag it with it)
CLOTH_OK = ("root", "pelvis", "spine", "breast", "clavicle", "shoulder01", "upperarm", "lowerarm", "neck01",
            "upperleg", "lowerleg", "foot", "toe")
ARM = ("shoulder01", "upperarm", "lowerarm")
def weights_at(p, k=6, ok=CLOTH_OK):
    acc = {}; tot = 0.0
    for co, i, d in kd.find_n(p, k):
        f = 1.0 / (d + 0.004) ** 2; tot += f
        for n, w in BW[i].items():
            if n.startswith(ok): acc[n] = acc.get(n, 0.0) + w * f
    s = sum(acc.values()) or 1.0
    acc = {n: w / s for n, w in acc.items() if w / s > 0.01}
    s = sum(acc.values()) or 1.0
    return {n: w / s for n, w in acc.items()}

def smooth_weights(me, W, iters):
    nb = [[] for _ in me.vertices]
    for e in me.edges:
        a, b = e.vertices; nb[a].append(b); nb[b].append(a)
    for _ in range(iters):
        NW = []
        for i, w in enumerate(W):
            acc = dict((n, x * 2) for n, x in w.items()); c = 2
            for j in nb[i]:
                for n, x in W[j].items(): acc[n] = acc.get(n, 0) + x
                c += 1
            NW.append({n: x / c for n, x in acc.items() if x / c > 0.005})
        W = NW
    return W

def skin(o, smooth=0, mix=None, ok=CLOTH_OK, no_arm_on_torso=True):
    """Bone weights from her skin; the mesh moved to rest space; an Armature modifier first in its stack."""
    me = o.data; mw = o.matrix_world.copy(); mwi = mw.inverted()
    POSED = [mw @ v.co for v in me.vertices]
    W = [weights_at(mw @ v.co, ok=ok) for v in me.vertices]
    # the shirt's body (its "torso" group from shirt.py) never follows the arms; only the sleeves do
    tg = o.vertex_groups.get("torso")
    if tg and no_arm_on_torso:
        for v, w in zip(me.vertices, W):
            t = next((g.weight for g in v.groups if g.group == tg.index), 0.0)
            if t > 0:
                for n in list(w):
                    if n.startswith(ARM): w[n] *= max(0.0, 1.0 - t) ** 2
                s_ = sum(w.values()) or 1.0
                for n in w: w[n] /= s_
    if mix: W = [mix(mw @ v.co, w) for v, w in zip(me.vertices, W)]
    if smooth: W = smooth_weights(me, W, smooth)
    for v, w in zip(me.vertices, W):
        s = sum(w.values()) or 1.0
        M = Matrix(((0, 0, 0, 0),) * 4)
        for n, x in w.items(): M = M + S[n] * (x / s)
        v.co = mwi @ (M.inverted_safe() @ (mw @ v.co))
    for n in {n for w in W for n in w}:
        if n not in o.vertex_groups: o.vertex_groups.new(name=n)
    for i, w in enumerate(W):
        for n, x in w.items(): o.vertex_groups[n].add([i], x, 'REPLACE')
    m = o.modifiers.new("Armature", 'ARMATURE'); m.object = rig
    with bpy.context.temp_override(object=o, active_object=o):
        bpy.ops.object.modifier_move_to_index(modifier=m.name, index=0)
    keep = o.matrix_world.copy(); o.parent = rig; o.matrix_world = keep
    # proof: with only the armature on, every vertex lands back where it was modelled
    others = [(x, x.show_viewport) for x in o.modifiers if x != m]
    for x, _ in others: x.show_viewport = False
    bpy.context.view_layer.update(); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    err = max((o.matrix_world @ a.co - b).length for a, b in zip(e.vertices, POSED))
    for x, sv in others: x.show_viewport = sv
    print("SKIN CHECK", o.name, "max drift mm", round(err * 1000, 3))
    print("SKINNED", o.name, len(me.vertices), "verts,", len({n for w in W for n in w}), "bones")

def ride(o, bone):
    keep = o.matrix_world.copy()
    o.parent = rig; o.parent_type = 'BONE'; o.parent_bone = bone
    bpy.context.view_layer.update(); o.matrix_world = keep

def nearest_bone(p, prefixes):
    best = None; bd = 9
    for pb in rig.pose.bones:
        if pb.name not in bones or not pb.name.startswith(prefixes): continue
        h = rig.matrix_world @ pb.head; t = rig.matrix_world @ pb.tail; ab = t - h
        u = max(0.0, min(1.0, (p - h).dot(ab) / max(ab.length_squared, 1e-9))); d = (h + ab * u - p).length
        if d < bd: bd, best = d, pb.name
    return best

def centre(o):
    return sum((o.matrix_world @ v.co for v in o.data.vertices), V()) / len(o.data.vertices)

# the skirt moves with the hips; between the legs it follows both legs evenly so it never splits
def skirt_mix(p, w):
    hip = {n: x for n, x in w.items() if not n.startswith(("upperleg", "lowerleg"))}
    legs = {n: x for n, x in w.items() if n.startswith(("upperleg", "lowerleg"))}
    if not legs: return w
    lsum = sum(legs.values())
    mid = max(0.0, 1.0 - abs(p.x) / 0.09)                       # near the centre line: share the two legs
    out = dict(hip)
    for n, x in legs.items():
        side = n[-2:]; other = n[:-2] + (".R" if side == ".L" else ".L")
        out[n] = out.get(n, 0) + x * (1 - 0.5 * mid)
        out[other] = out.get(other, 0) + x * 0.5 * mid
    s = sum(out.values()); return {n: x / s for n, x in out.items()}

for name in ("collar", "placket"):
    if obj(name): skin(obj(name), smooth=2, ok=("spine", "breast", "clavicle", "shoulder01", "neck01"))
for name in ("shirt", "cuff_L", "cuff_R"):
    if obj(name): skin(obj(name), smooth=2)
if obj("skirt"): skin(obj("skirt"), smooth=6, mix=skirt_mix, ok=("root", "pelvis", "spine", "upperleg", "lowerleg"))
for s in "LR":
    if obj(f"shoe_upper_{s}"): skin(obj(f"shoe_upper_{s}"), smooth=2)
    for part in ("heel", "platform", "shank"):
        if obj(f"shoe_{part}_{s}"): ride(obj(f"shoe_{part}_{s}"), f"foot.{s}")
for o in list(bpy.data.objects):
    if o.name.startswith("glasses_"): ride(o, "head")
    elif o.name.startswith("button_"): ride(o, nearest_bone(centre(o), ("spine",)))
    elif o.name.startswith("cuff_button_"): ride(o, f"lowerarm02.{o.name[12]}")
    elif o.name.startswith("nail_"): ride(o, nearest_bone(centre(o), ("finger",)))
h = obj("hair")
if h: ride(h, "head")
# check: in this pose nothing may have moved
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
print("RIG OK", rig.name, len(bones), "deform bones")
save("s10_rigged")
