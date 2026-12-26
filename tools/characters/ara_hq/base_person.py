# A person we already sculpted (A.R.A., A.T.L.A.S.) on the new game body: how far each of their points lies from the base's. Same library body, same point numbers, so it is exact.
#   CHAR=ara blender.sh -b --python ara_hq/base_person.py [-- s1_body_rest]   -> scratch/office-look3/assets/sim/person_ara.bin   (their skin: AS=ara CHAR=ara … base_bake.py -- s1_body_rest)
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
import numpy as np
load(ARGV[0] if ARGV else "s1_body_rest"); OUT = "/home/runner/workspace/.wt/game/scratch/office-look3/assets/sim"; NB = 13380
S = "m" if SPEC["macro"]["gender"] > .5 else "f"; b = open(f"{OUT}/human_{S}.bin", "rb").read(); n0 = int.from_bytes(b[:4], "little"); M = json.loads(b[4:4 + n0]); t, o, c = M["arrays"]["rest"]
R = np.frombuffer(b, np.float32, c, 4 + n0 + o).reshape(-1, 3)
body = obj("body") or max((q for q in bpy.data.objects if q.type == 'MESH'), key=lambda q: len(q.data.vertices)); n = len(body.data.vertices); print("PIECE", body.name, "points", n, "base", len(R)); assert n == len(R)
def co(k): a = np.empty(n * 3, np.float32); k.data.foreach_get("co", a); return a.reshape(-1, 3).astype(float)
kb = body.data.shape_keys.key_blocks; B0 = co(kb[0]); X = B0.copy(); face = list(SPEC.get("expression", {}))
for k in kb[1:]:
    if abs(k.value) < 1e-6 or k.mute: continue
    if any(k.name.endswith(e) for e in face): print("PIECE left out (a look on the face, not the face)", k.name, round(k.value, 2)); continue
    X += (co(k) - B0) * k.value
X = np.c_[X, np.ones(n)] @ np.array(body.matrix_world).T[:, :3]; X = np.stack([X[:, 0], X[:, 2], -X[:, 1]], 1); D = X - R
# the same person in their own shoes: only the feet and toes turned as they were posed for them (stage 2), everything else as sculpted
load("s2_posed"); body = obj("body"); rig = obj("rig"); from mathutils import Matrix
for k in body.data.shape_keys.key_blocks[1:]:
    if any(k.name.endswith(e) for e in face): k.value = 0
rig.location = (0, 0, 0)
for pb in rig.pose.bones:
    if not pb.name.startswith(("foot", "toe")): pb.matrix_basis = Matrix()
for m in body.modifiers: m.show_viewport = m.type == 'ARMATURE'
bpy.context.view_layer.update(); e = body.evaluated_get(bpy.context.evaluated_depsgraph_get()); a = np.empty(n * 3, np.float32); assert len(e.data.vertices) == n, len(e.data.vertices); e.data.vertices.foreach_get("co", a)
Y = np.c_[a.reshape(-1, 3), np.ones(n)] @ np.array(body.matrix_world).T[:, :3]; Y = np.stack([Y[:, 0], Y[:, 2], -Y[:, 1]], 1); hi = X[:NB, 1] > X[:NB, 1].min() + .35; print("PIECE in shoes: above the calf moved", round(float(np.abs(Y[:NB][hi] - X[:NB][hi]).max() * 1000), 2), "mm, feet", round(float(np.abs(Y[:NB][~hi] - X[:NB][~hi]).max()), 3), "m")
D = np.r_[D, Y - R]
top = float(np.abs(D).max()); q = np.round(D / top * 32767).astype(np.int16); js = json.dumps(dict(id=CHAR, sex=S, n=n, scale=top, heels=1)).encode(); js += b" " * (-len(js) % 4)
open(f"{OUT}/person_{CHAR}.bin", "wb").write(len(js).to_bytes(4, "little") + js + q.tobytes())
print("RENDERED person", CHAR, "height", round(float(np.ptp(X[:NB, 1])), 3), "base", round(float(np.ptp(R[:NB, 1])), 3), "moved at most", round(top, 3), "m, face", round(float(np.abs(D[:NB][R[:NB, 1] > R[:NB, 1].max() - .22]).max()), 3))
