# Which part of the face each point of the bases is (cheek, lid, lips, where a beard and the hair grow): make-up, beards and cuts are laid by it. Same points for man and woman.
#   CHAR=base_m blender.sh -b --python ara_hq/base_regions.py -> assets/sim/regions.bin : 13,380 x 8 bytes (nose, cheek, forehead, lid, under-eye, lips, beard, scalp)
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
import numpy as np
from mathutils.kdtree import KDTree
load("s4_eyes"); me = obj("body").data; NB = 13380; n = len(me.vertices)
def at(k): a = np.empty(n * 4, np.float32); me.color_attributes[k].data.foreach_get("color", a); return a.reshape(-1, 4)[:NB, :3]
A, B, C = at("reg_a"), at("reg_b"), at("reg_c"); X = np.empty(n * 3, np.float32); me.vertices.foreach_get("co", X); X = X.reshape(-1, 3)[:NB]; h = obj("scalp_hairs").data; m = len(h.vertices); H = np.empty(m * 3, np.float32); h.vertices.foreach_get("co", H); H = H.reshape(-1, 3)[::9]; kd = KDTree(len(H)); [kd.insert(V(p), i) for i, p in enumerate(H)]; kd.balance()
S = np.array([len(kd.find_range(V(p), .007)) if p[2] > X[:, 2].max() - .3 else 0 for p in X], float); med = np.median(S[S > 20]) if (S > 20).any() else 1; S = np.clip(S / med * 1.4, 0, 1); print("PIECE scalp", int((S > .5).sum()), "beard", int((C[:, 1] > .5).sum()), "lips", int((B[:, 2] > .5).sum()))
out = np.c_[A, B, C[:, 1], S]; open("/home/runner/workspace/.wt/game/scratch/office-look3/assets/sim/regions.bin", "wb").write((np.clip(out, 0, 1) * 255).astype(np.uint8).tobytes()); print("RENDERED regions")
