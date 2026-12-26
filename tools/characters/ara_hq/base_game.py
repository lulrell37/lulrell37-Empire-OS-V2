# One of the two Create-A-Sim bases (base_m / base_f) as the game takes it apart: src/human.js puts it together again for any shape.
#   CHAR=base_f blender.sh -b --python ara_hq/base_game.py [-- s4_eyes]   -> scratch/office-look3/assets/sim/human_f.bin (points, faces, bones, eyes, brows, lashes, teeth)
# Nothing here is posed or cut: the body keeps the library's own point numbers, so every sculpted shape (shapes.bin) and every garment fits it.
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
import numpy as np
from mathutils import Matrix
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
load(ARGV[0] if ARGV else "s4_eyes"); S = CHAR[-1]
OUT = "/home/runner/workspace/.wt/game/scratch/office-look3/assets/sim"; SKEL = "/home/runner/workspace/.wt/game/assets/models/characters/haven.glb"
body, rig = obj("body"), obj("rig"); mw = rig.matrix_world.copy(); NB = 13380
def upd(): bpy.context.view_layer.update()
def ax(P): P = np.asarray(P, float).reshape(-1, 3); return np.stack([P[:, 0], P[:, 2], -P[:, 1]], 1)      # Blender -> the game: y up, z forward
ARR, META = {}, {}
def put(name, a, t): ARR[name] = np.asarray(a, t).ravel()
# ---- the body as it stands in the library's own pose
n = len(body.data.vertices); kb = body.data.shape_keys.key_blocks; X = np.empty(n * 3, np.float32); kb[0].data.foreach_get("co", X); X = X.reshape(-1, 3).astype(float); B0 = X.copy()
for k in kb[1:]:
    if abs(k.value) > 1e-6 and not k.mute: q = np.empty(n * 3, np.float32); k.data.foreach_get("co", q); X += (q.reshape(-1, 3) - B0) * k.value
X = np.c_[X, np.ones(n)] @ np.array(body.matrix_world).T[:, :3]; put("rest", ax(X), np.float32); print("PIECE points", n, "height", round(float(X[:NB, 2].max() - X[:NB, 2].min()), 3))
# faces: corner points + picture places; the head has a picture of its own (its part of the sheet, stretched over the whole of it)
me = body.data; uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers[0].data.foreach_get("uv", uv); uv = uv.reshape(-1, 2)
F = [p for p in me.polygons if max(p.vertices) < NB]; assert all(len(p.vertices) == 4 for p in F)
L = np.array([list(p.loop_indices) for p in F]); FV = np.array([list(p.vertices) for p in F]); U = uv[L]; c = U.mean(1); HB = (.6395, .1475, .9955, .8195)
z = X[FV].mean(1)[:, 2]; hz = X[:NB, 2].max() - .28; head = (c[:, 0] > HB[0]) & (c[:, 1] > HB[1]) & (c[:, 1] < HB[3]) & (z > hz)
U[head] = (U[head] - [HB[0], HB[1]]) / [HB[2] - HB[0], HB[3] - HB[1]]; print("PIECE head faces", int(head.sum()), "uv", U[head].min((0, 1)).round(3), U[head].max((0, 1)).round(3), "body uv", U[~head].min((0, 1)).round(3), U[~head].max((0, 1)).round(3))
put("quads", FV, np.uint16); put("quv", U, np.float32); put("qhead", head, np.uint8)
# ---- bones: where each joint is read off the body, and how far it turns to the game skeleton's stance
RD = json.load(open("/home/runner/workspace/.config/blender/4.2/extensions/user_default/mpfb/data/rigs/standard/rig.default.json")); RD = RD.get("bones", RD)
vg = {g.name: g.index for g in body.vertex_groups}; members = {}
for v in me.vertices:
    for g in v.groups: members.setdefault(g.group, []).append(v.index)
def joint(d):
    s = d["strategy"]
    if s == "CUBE": return members[vg[d["cube_name"]]]
    if s == "VERTEX": return [d["vertex_index"]]
    return list(d["vertex_indices"])
BN = [b.name for b in rig.data.bones]; BI = {q: i for i, q in enumerate(BN)}; order = []
def walk(b): order.append(b.name); [walk(q) for q in b.children]
[walk(b) for b in rig.data.bones if b.parent is None]
off = 0
for q in BN:
    J = X[joint(RD[q]["head"])].mean(0); off = max(off, (V(J) - mw @ rig.data.bones[q].head_local).length)
print("PIECE joints off by at most", round(off * 1000, 2), "mm")
J0 = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=SKEL); new = [o for o in bpy.data.objects if o not in J0]; arm = next(o for o in new if o.type == 'ARMATURE')
for o in new:
    if o is not arm: bpy.data.objects.remove(o)
arm.animation_data_clear(); act(arm); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); G = {b.name: (arm.matrix_world @ b.head_local).copy() for b in arm.data.bones}
for pb in rig.pose.bones: pb.rotation_mode = 'QUATERNION'; pb.matrix_basis = Matrix(); [pb.constraints.remove(q) for q in list(pb.constraints)]
upd()
def turn(name, R):
    pb = rig.pose.bones[name]; M = pb.matrix.copy(); r = (mw.to_3x3().inverted() @ R @ mw.to_3x3()).to_4x4(); loc = M.to_translation(); pb.matrix = Matrix.Translation(loc) @ r @ Matrix.Translation(-loc) @ M; upd()
def aim(name, d, tail=None):
    pb = rig.pose.bones[name]; cur = (mw @ (rig.pose.bones[tail].head if tail else pb.tail)) - mw @ pb.head; turn(name, cur.rotation_difference(d).to_matrix())
FN = ("thumb", "index", "middle", "ring", "pinky")
for s, g in ((".L", "_l"), (".R", "_r")):
    aim("upperarm01" + s, G["lowerarm" + g] - G["upperarm" + g], "lowerarm01" + s); aim("lowerarm01" + s, G["hand" + g] - G["lowerarm" + g], "wrist" + s)
    def frame(a, b, c): x = (b - a).normalized(); y = (c - a); y = (y - x * y.dot(x)).normalized(); return Matrix((x, y, x.cross(y))).transposed()
    B = lambda q: mw @ rig.pose.bones[q + s].head
    turn("wrist" + s, frame(G["hand" + g], G["middle_01" + g], G["index_01" + g]) @ frame(B("wrist"), B("finger3-1"), B("finger2-1")).inverted())
    for i, f in enumerate(FN):
        for j in (1, 2, 3):
            a, b = f"{f}_0{j}{g}", next((q for q in (f"{f}_0{j+1}{g}", f"{f}_04_leaf{g}", f"{f}_leaf{g}") if q in G), None)
            if a in G and b: aim(f"finger{i+1}-{j}{s}", G[b] - G[a])
    aim("upperleg01" + s, G["calf" + g] - G["thigh" + g], "lowerleg01" + s); aim("lowerleg01" + s, G["foot" + g] - G["calf" + g], "foot" + s)
A = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))
rot = {}
for pb in rig.pose.bones: R = (mw @ pb.matrix @ pb.bone.matrix_local.inverted() @ mw.inverted()).to_3x3().normalized(); rot[pb.name] = np.array(A @ R @ A.transposed())
MAP = {}
for q in BN:
    g = "_l" if q.endswith(".L") else "_r" if q.endswith(".R") else ""; b = q[:-2] if g else q
    if b.startswith("finger"): t = f"{FN[int(b[6])-1]}_0{int(b[8])}{g}"
    else: t = next((v for k, v in (("wrist", "hand" + g), ("metacarpal", "hand" + g), ("lowerarm", "lowerarm" + g), ("upperarm", "upperarm" + g), ("clavicle", "clavicle" + g), ("shoulder", "clavicle" + g), ("upperleg", "thigh" + g), ("lowerleg", "calf" + g), ("foot", "foot" + g), ("toe", "ball" + g),
        ("root", "pelvis"), ("pelvis", "pelvis"), ("spine05", "spine_01"), ("spine04", "spine_01"), ("spine03", "spine_02"), ("spine", "spine_03"), ("breast", "spine_03"), ("neck", "neck_01")) if b.startswith(k)), "Head")
    MAP[q] = t if t in G else "hand" + g if g else "Head"
WHERE = {"spine_01": ["spine04"], "spine_02": ["spine03"], "spine_03": ["spine02"], "neck_01": ["neck01"], "Head": ["head"]}; TAIL = {}
for s, g in ((".L", "_l"), (".R", "_r")):
    WHERE.update({"clavicle" + g: ["clavicle" + s], "upperarm" + g: ["upperarm01" + s], "lowerarm" + g: ["lowerarm01" + s], "hand" + g: ["wrist" + s], "thigh" + g: ["upperleg01" + s], "calf" + g: ["lowerleg01" + s], "foot" + g: ["foot" + s], "ball" + g: ["toe2-1" + s, "toe3-1" + s]})
    for i, f in enumerate(FN):
        for j in (1, 2, 3):
            if f"{f}_0{j}{g}" in G: WHERE[f"{f}_0{j}{g}"] = [f"finger{i+1}-{j}{s}"]
        for leaf in (f"{f}_04_leaf{g}", f"{f}_leaf{g}"):
            if leaf in G: TAIL[leaf] = f"finger{i+1}-3{s}"
O = {q: i for i, q in enumerate(order)}
META["bones"] = [dict(n=q, p=O[rig.data.bones[q].parent.name] if rig.data.bones[q].parent else -1, h=joint(RD[q]["head"]), g=MAP[q], **({"t": joint(RD[q]["tail"])} if q in TAIL.values() else {}), **({} if np.abs(rot[q] - np.eye(3)).max() < 1e-4 else {"r": [round(float(x), 6) for x in rot[q].ravel()]})) for q in order]
META["where"] = WHERE; META["tail"] = TAIL
W = np.zeros((n, len(BN)), np.float32); gi = {vg[q]: O[q] for q in BN if q in vg}
for v in me.vertices:
    for g in v.groups:
        if g.group in gi: W[v.index, gi[g.group]] += g.weight
sm_ = W.sum(1); bare = np.flatnonzero(sm_ < 1e-5); good = np.flatnonzero(sm_ >= 1e-5); kd = KDTree(len(good)); [kd.insert(V(X[i]), int(i)) for i in good]; kd.balance()
for i in bare: W[i] = W[kd.find(V(X[i]))[1]]
W /= W.sum(1, keepdims=True); top = np.argsort(-W, 1)[:, :8]; w8 = np.take_along_axis(W, top, 1); w8 /= w8.sum(1, keepdims=True); put("wi", top, np.uint8); put("ww", w8, np.float32); print("PIECE weights: helpers that borrowed", len(bare))
META["groups"] = {q: sorted(members.get(vg[q], [])) for q in vg if q.startswith(("helper-", "lips", "ears", "scalp", "fingernails", "toenails")) or q in ("body",) and False}
# ---- what goes with the skin: brows and lashes (hair by hair), eyes, teeth, tongue. Each point remembers the skin (or the library's own eye / teeth stand-in) it moves with
SF = [tuple(p.vertices) for p in F]; BV = BVHTree.FromPolygons([V(p) for p in X], SF)
for nm, o in (("brow", obj("brow_hairs")), ("lash", obj("lash_hairs")), ("eyes", next(o for o in bpy.data.objects if o.name.startswith("eyes_"))), ("teeth", next(o for o in bpy.data.objects if o.name.startswith("teeth_"))), ("tongue", next(o for o in bpy.data.objects if o.name.startswith("tongue_")))):
    m = o.data; m.calc_loop_triangles(); q = np.empty(len(m.vertices) * 3, np.float32); m.vertices.foreach_get("co", q); q = q.reshape(-1, 3)
    if m.shape_keys: print("PIECE keys on", nm)
    P = np.c_[q, np.ones(len(q))] @ np.array(o.matrix_world).T[:, :3]; T = np.empty(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get("vertices", T); TL = np.empty(len(m.loop_triangles) * 3, np.int32); m.loop_triangles.foreach_get("loops", TL)
    u = np.zeros((len(P), 2), np.float32)
    if m.uv_layers: a = np.empty(len(m.loops) * 2, np.float32); m.uv_layers[0].data.foreach_get("uv", a); u[T] = a.reshape(-1, 2)[TL]
    mat = np.empty(len(m.loop_triangles), np.int32); m.loop_triangles.foreach_get("material_index", mat)
    I, K = np.zeros((len(P), 4), np.int32), np.zeros((len(P), 4), np.float32)
    if nm in ("brow", "lash"):
        for i, p in enumerate(P):
            loc, no, f, d = BV.find_nearest(V(p)); vs = SF[f]; dd = 1 / (np.linalg.norm(X[list(vs)] - p, axis=1) + 2e-4) ** 2; I[i] = vs; K[i] = dd / dd.sum()
    else:
        keys = {"eyes": ("helper-l-eye", "helper-r-eye"), "teeth": ("helper-upper-teeth", "helper-lower-teeth"), "tongue": ("helper-tongue",)}[nm]; H = np.array(sorted({i for k in keys if k in vg for i in members.get(vg[k], [])})); print("PIECE", nm, "goes with", len(H), "points")
        for i, p in enumerate(P): D = ((X[H] - p) ** 2).sum(1); k = np.argpartition(D, 3)[:4]; dd = 1 / (D[k] + 1e-7); I[i] = H[k]; K[i] = dd / dd.sum()
    put(nm + "P", ax(P), np.float32); put(nm + "T", T, np.uint32); put(nm + "U", u, np.float32); put(nm + "I", I, np.uint16); put(nm + "K", K, np.float32); put(nm + "M", mat, np.uint8); META[nm] = [x.name if x else "" for x in m.materials]; print("PIECE", nm, len(P), "points", len(T) // 3, "triangles", META[nm])
# ---- the moving face: each game face shape off the library's own expression units, as movements of the resting points
import gzip, struct
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "face_shapes.py")).read())
UD = "/home/runner/workspace/.config/blender/4.2/extensions/user_default/mpfb/data/targets/expression/units/" + SPEC.get("expression_set", "caucasian"); _u = {}
def unit(u):
    if u not in _u:
        D = np.zeros((n, 3)); q = np.loadtxt(gzip.open(f"{UD}/{u}.target.gz", "rt"), comments="#", ndmin=2); i = q[:, 0].astype(int); k = i < n; D[i[k]] = q[k, 1:] * .1; _u[u] = D
    return _u[u]
def mix(d): return sum((unit(k) * w for k, w in d.items() if w), np.zeros((n, 3)))
base_face = mix(REST); META["face"] = {}
for k, d in SHAPES.items():
    D = mix(d) - base_face; i = np.flatnonzero(np.linalg.norm(D, axis=1) > 2e-5); put("fi_" + k, i, np.uint16); put("fv_" + k, D[i], np.float32); META["face"][k] = int(len(i)); print("PIECE face", k, len(i), "points, most", round(float(np.linalg.norm(D, axis=1).max()) * 1000, 1), "mm")
print("PIECE units on the body now", {k.name: round(k.value, 2) for k in kb[1:] if abs(k.value) > 1e-4 and any(t in k.name for t in ("mouth", "eye-", "eyebrow"))})
# the game's own skeleton: names, parents, resting turns
_b = open(SKEL, "rb").read(); _j = json.loads(_b[20:20 + struct.unpack("<I", _b[12:16])[0]]); _p = {c: i for i, q in enumerate(_j["nodes"]) for c in q.get("children", [])}; _names = [q["name"] for q in _j["nodes"]]; _joints = _j["skins"][0]["joints"]
META["skel"] = [dict(n=_names[i], p=_names[_p[i]] if i in _p else "", t=_j["nodes"][i].get("translation", [0, 0, 0]), r=_j["nodes"][i].get("rotation", [0, 0, 0, 1])) for i in _joints]
META["marks"] = json.loads(body["face_marks"])
blob, tab = b"", {}
for k, a in ARR.items(): tab[k] = [a.dtype.name, len(blob), int(a.size)]; blob += a.tobytes() + b"\0" * (-a.nbytes % 4)
META["arrays"] = tab; js = json.dumps(META, separators=(",", ":")).encode(); js += b" " * (-(len(js) + 4) % 4)
os.makedirs(OUT, exist_ok=True); open(os.path.join(OUT, f"human_{S}.bin"), "wb").write(len(js).to_bytes(4, "little") + js + blob); print("RENDERED human", S, round((len(js) + len(blob)) / 1e6, 2), "MB")
