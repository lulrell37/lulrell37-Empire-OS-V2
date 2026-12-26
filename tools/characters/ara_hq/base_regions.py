# Which part of the face each point of the bases is (cheek, lid, lips, where a beard and the hair grow): make-up, beards and cuts are laid by it. Same points for man and woman.
#   CHAR=base_m blender.sh -b --python ara_hq/base_regions.py -> assets/sim/regions.bin : 13,380 x 8 bytes (nose, cheek, forehead, lid, under-eye, lips, beard, scalp)
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
import numpy as np
from mathutils.kdtree import KDTree
load("s4_eyes"); me = obj("body").data; NB = 13380; n = len(me.vertices)
def at(k): a = np.empty(n * 4, np.float32); me.color_attributes[k].data.foreach_get("color", a); return a.reshape(-1, 4)[:NB, :3]
A, B, C = at("reg_a"), at("reg_b"), at("reg_c"); X = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", X); X = X.reshape(-1, 3)[:NB]
q = np.empty(n, np.float32); me.attributes["root_shade"].data.foreach_get("value", q); S = np.clip(q[:NB], 0, 1)
# down the middle of the back of the head the baked shade has a hole: it takes the value beside it, at the same height
ax = np.abs(X[:, 0]); eary = X[np.argmax(np.where((X[:, 2] > X[:, 2].max() - .15) & (X[:, 2] < X[:, 2].max() - .08) & (ax < .13), ax, 0)), 1]; bk = X[:, 1] > eary + .025; src = np.where(bk & (ax > .042) & (ax < .062) & (X[:, 2] > X[:, 2].max() - .26))[0]; fix = np.where(bk & (ax <= .046) & (X[:, 2] > X[:, 2].max() - .26))[0]
for i in fix: j = src[np.argsort(np.abs(X[src, 2] - X[i, 2]))[:4]]; S[i] = max(S[i], S[j].mean())
print("PIECE back filled", len(fix), len(src))
Ed = np.array([e.vertices[:] for e in me.edges]); Ed = Ed[(Ed < NB).all(1)]; cnt = np.bincount(Ed.ravel(), minlength=NB) + 1e-9
for _ in range(4): S = S * .4 + .6 * (np.bincount(Ed[:, 0], S[Ed[:, 1]], NB) + np.bincount(Ed[:, 1], S[Ed[:, 0]], NB)) / cnt
S = np.clip((S - .5) * 1.5 + .5, 0, 1); print("PIECE scalp", int((S > .5).sum()), "beard", int((C[:, 1] > .5).sum()), "lips", int((B[:, 2] > .5).sum()))
out = np.c_[A, B, C[:, 1], S]; open("/home/runner/workspace/.wt/game/scratch/office-look3/assets/sim/regions.bin", "wb").write((np.clip(out, 0, 1) * 255).astype(np.uint8).tobytes()); print("RENDERED regions")
