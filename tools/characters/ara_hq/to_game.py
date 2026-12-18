# Last stage: the finished person on the game's own 65-bone skeleton, for any CHAR=<id> (s9_makeup -> <id>.glb + <id>_lod.glb).
#   CHAR=atlas blender.sh -b --python to_game.py -- s9_makeup <out dir>
# Her MakeHuman bones are turned until every limb points the way the game skeleton's does, every piece (clothes, hair, shoes, glasses)
# goes with them, then the game skeleton's joints are moved inside HER limbs (their directions are kept, so every clip still plays).
# To draw: body, everything worn (one picture), hair cards, eyes, brows + lashes, lenses. Far copy: one mesh + hair.
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
import numpy as np, time
from mathutils import Matrix
from mathutils.bvhtree import BVHTree
SRC = ARGV[0] if ARGV else "s9_makeup"; OUTD = ARGV[1] if len(ARGV) > 1 else os.path.join(WORK, "game"); os.makedirs(OUTD, exist_ok=True)
SKEL = "/home/runner/workspace/.wt/game/assets/models/characters/haven.glb" if not os.environ.get("SKEL") else os.environ["SKEL"]
load(SRC); T0 = time.time(); sc = bpy.context.scene
def say(*a): print(f"[{time.time()-T0:5.1f}s]", *a)
body = obj("body"); rig = obj("rig"); mw = rig.matrix_world.copy()
def upd(): bpy.context.view_layer.update()
BN = [b.name for b in rig.data.bones]; BI = {n: i for i, n in enumerate(BN)}
def smats(): upd(); return np.array([np.array(mw @ rig.pose.bones[n].matrix @ rig.data.bones[n].matrix_local.inverted() @ mw.inverted()) for n in BN])

# ---- every piece as she stands now, in metres, with subdivision only where a shape needs it
def frozen(o, levels=None, only=None, skip=()):
    keep = [(m, m.show_viewport, getattr(m, "levels", None)) for m in o.modifiers]
    for m in o.modifiers:
        if (only and m.type not in only) or m.type in skip: m.show_viewport = False
        elif m.type == 'SUBSURF' and levels is not None: m.levels = levels; m.show_viewport = levels > 0
    upd(); d = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(d), depsgraph=d, preserve_all_data_layers=True); me.transform(o.matrix_world)
    for m, s, l in keep:
        m.show_viewport = s
        if l is not None: m.levels = l
    return me
PIECES = {}                                                  # name -> (mesh, bones it may follow, smoothing passes)
TORSO = ("root", "pelvis", "spine", "breast", "clavicle", "shoulder01", "neck")
LIMB = TORSO + ("upperarm", "lowerarm", "upperleg", "lowerleg")
# the moving face (face_shapes.py): the body is built with the resting face, every other face is kept as its difference from it
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "face_shapes.py")).read())
M_ = mpfb(); tr_ = os.path.join(M_["LS"].get_mpfb_data("targets"), "expression", "units", SPEC.get("expression_set", "caucasian")); kb = body.data.shape_keys.key_blocks
UNITS = sorted({k for d in (REST, *SHAPES.values()) for k in d})
for u in UNITS:
    if u not in kb: M_["TS"].load_target(body, os.path.join(tr_, u + ".target.gz"), weight=0.0)
    if u not in kb: raise SystemExit("no expression unit " + u)
def set_face(d):
    for u in UNITS: kb[u].value = d.get(u, 0.0)
def posed(): me = frozen(body, only=('ARMATURE',)); X = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", X); bpy.data.meshes.remove(me); return X.reshape(-1, 3).astype(float)
FACE = {}
for k, d in SHAPES.items(): set_face(d); FACE[k] = posed()
set_face(REST)
bme = frozen(body, only=('ARMATURE',)); gname = {g.index: g.name for g in body.vertex_groups}
Wb = np.zeros((len(body.data.vertices), len(BN)), np.float32)
for v in body.data.vertices:
    for g in v.groups:
        n = gname.get(g.group)
        if n in BI: Wb[v.index, BI[n]] += g.weight
Wb /= np.maximum(Wb.sum(1, keepdims=True), 1e-9)
if any(o.name.startswith("shoe_platform") for o in bpy.data.objects):          # toes inside a solid shoe never bend, or they come up through its top
    for i, n in enumerate(BN):
        if n.startswith("toe"): Wb[:, BI["foot" + n[-2:]]] += Wb[:, i]; Wb[:, i] = 0
def co(me): a = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", a); return a.reshape(-1, 3).astype(float)
Pb = co(bme); bgi = body.vertex_groups["body"].index
isskin = np.array([any(g.group == bgi and g.weight > .5 for g in v.groups) for v in body.data.vertices])
SF = [tuple(p.vertices) for p in body.data.polygons if all(isskin[i] for i in p.vertices)]; BV = BVHTree.FromPolygons([V(p) for p in Pb], SF)
FACE = {k: X - Pb for k, X in FACE.items()}; say("face shapes", {k: round(float(np.linalg.norm(d, axis=1).max()) * 1000, 1) for k, d in FACE.items()}, "mm")
def group_ids(*names): q = {body.vertex_groups[n].index for n in names if n in body.vertex_groups}; return np.array([v.index for v in body.data.vertices if any(g.group in q and g.weight > .5 for g in v.groups)], int)
def ride(X, ids, rigid_=False):
    """How a piece on the face goes along with each face shape: with the skin right under it, or (the lower jaw's teeth) as one solid thing."""
    out = {}
    if rigid_:
        A = Pb[ids]; a0 = A.mean(0)
        for k, d in FACE.items():
            B = A + d[ids]; b0 = B.mean(0); u, _, vt = np.linalg.svd((A - a0).T @ (B - b0)); R = (vt.T @ np.diag([1, 1, np.sign(np.linalg.det(vt.T @ u.T))]) @ u.T); out[k] = (X - a0) @ R.T + b0 - X
        return out
    D = ((X[:, None] - Pb[ids][None]) ** 2).sum(-1); nn = np.argsort(D, 1)[:, :4]; w = 1 / (np.take_along_axis(D, nn, 1) + 1e-8); w /= w.sum(1, keepdims=True)
    return {k: (d[ids][nn] * w[..., None]).sum(1) for k, d in FACE.items()}
RIDE = {}
bme.attributes.new("leg", 'FLOAT', 'POINT').data.foreach_set("value", Wb[:, [i for i, n in enumerate(BN) if n.startswith(("upperleg", "lowerleg"))]].sum(1).astype(np.float32))     # stays with the points when hidden skin is cut away
PbN = np.array([v.normal[:] for v in bme.vertices]); SKIN_I = np.flatnonzero(isskin)
def cloth_w(X, N, allow):
    """Cloth goes with the closest skin that faces the same way: the side of a shirt or skirt never hangs on to an arm resting beside it."""
    W = np.zeros((len(X), len(BN)), np.float32); P, Q = Pb[SKIN_I], PbN[SKIN_I]; has = (Wb[SKIN_I] * allow).sum(1) > .5; P, Q, I = P[has], Q[has], SKIN_I[has]
    for a in range(0, len(X), 1000):
        D = ((X[a:a + 1000, None] - P[None]) ** 2).sum(-1); D += np.where(N[a:a + 1000] @ Q.T < .15, .25, 0); nn = np.argpartition(D, 5, 1)[:, :5]; w = 1 / (np.take_along_axis(D, nn, 1) + 1e-5); W[a:a + 1000] = (Wb[I[nn]] * w[..., None]).sum(1) * allow
    return W
def near_w(X, ok=None, passes=0, me=None, mix=None, N=None):
    """Bone weights from the closest skin under each point, kept to the bones this piece may follow."""
    W = np.zeros((len(X), len(BN)), np.float32); allow = np.array([1.0 if ok is None or n.startswith(ok) else 0.0 for n in BN], np.float32)
    if N is not None: W = cloth_w(X, N, allow)
    for i, p in enumerate(X if N is None else ()):
        loc, n, f, d = BV.find_nearest(V(p))
        vs = SF[f]; dd = np.array([1 / (np.linalg.norm(Pb[k] - p) + 1e-4) ** 2 for k in vs]); W[i] = (Wb[list(vs)] * dd[:, None]).sum(0) * allow
    s = W.sum(1); bad = s < 1e-6
    if bad.any(): good = np.flatnonzero(~bad); W[bad] = W[[good[np.argmin(((X[good] - X[i]) ** 2).sum(1))] for i in np.flatnonzero(bad)]]
    W /= W.sum(1, keepdims=True)
    if mix is not None: W = mix(X, W)
    if passes and me is not None:
        E = np.empty(len(me.edges) * 2, int); me.edges.foreach_get("vertices", E); E = E.reshape(-1, 2); deg = np.maximum(np.bincount(E.ravel(), minlength=len(X)), 1)[:, None]
        for _ in range(passes): S = np.zeros_like(W); np.add.at(S, E[:, 0], W[E[:, 1]]); np.add.at(S, E[:, 1], W[E[:, 0]]); W = W * .5 + S / deg * .5
    return W / W.sum(1, keepdims=True)
def rigid(X, bone): W = np.zeros((len(X), len(BN)), np.float32); W[:, BI[bone]] = 1; return W
def skirt(X, W):                                             # between the legs a skirt follows both evenly, so it never splits
    k = np.clip(1 - np.abs(X[:, 0]) / .10, 0, 1)[:, None]; R = W.copy()
    for n in BN:
        if n.startswith(("upperleg", "lowerleg")) and n.endswith(".L"):
            a, b = BI[n], BI[n[:-1] + "R"]; m = (W[:, a] + W[:, b])[:, None] / 2; R[:, a:a + 1] = W[:, a:a + 1] * (1 - k) + m * k; R[:, b:b + 1] = W[:, b:b + 1] * (1 - k) + m * k
    return R
def nearest_finger(c, s):
    best = min((pb for pb in rig.pose.bones if pb.name.startswith("finger") and pb.name.endswith(s)), key=lambda pb: ((mw @ ((pb.head + pb.tail) / 2)) - c).length); return best.name
DEC = {"dress": .2, "sock": .22, "shirt": .22, "skirt": .22, "collar": .4, "cuff": .5, "shoe_upper": .4}
STIFF = any(o.name.startswith("shoe_platform") for o in bpy.data.objects)      # a platform shoe is one solid thing: it never bends at the toes
WORN = []
for o in list(bpy.data.objects):
    n = o.name
    if o.type != 'MESH' or o is body or n in ("rig",) or n.startswith(("eyes_", "eyebrows_", "eyelashes_", "teeth_", "tongue_")): continue
    cloth = next((m for m in o.modifiers if m.type == 'SOLIDIFY'), None) if n.startswith(("dress", "sock", "collar", "cuff", "shirt", "skirt", "pants", "top")) else None
    me = frozen(o, levels=0, skip=('SOLIDIFY',) if cloth else ()); r = next((v for k, v in DEC.items() if n.startswith(k)), 1)
    if n.startswith("shirt") and any(x.name.startswith("skirt") for x in bpy.data.objects):      # a tucked shirt ends just inside the waistband: its tail would show through a close skirt
        sk_ = co(frozen(next(x for x in bpy.data.objects if x.name.startswith("skirt")), levels=0, skip=('SOLIDIFY',))); zt_ = sk_[:, 2].max() - .010; wx_ = np.abs(sk_[sk_[:, 2] > zt_ - .03][:, 0]).max() + .03
        fb_ = [(mw @ rig.pose.bones[n_].head, mw @ rig.pose.bones[n_].tail) for n_ in BN if n_.startswith(("lowerarm", "wrist"))]      # a sleeve beside the waist is left alone (the skin under it is already gone, so it's told by the forearm's own bones)
        def arm_(c): return min((c - (p_ + (q_ - p_) * max(0, min(1, (c - p_).dot(q_ - p_) / max(1e-9, (q_ - p_).length_squared))))).length for p_, q_ in fb_)
        bm = bmesh.new(); bm.from_mesh(me); tl_ = [f for f in bm.faces if max(v.co.z for v in f.verts) < zt_ and abs(f.calc_center_median().x) < wx_]; left_ = set(tl_); tl_ = []
        while left_:                                         # below the waistband the sleeve and the tail are separate pieces of cloth: each is kept or cut whole
            st_ = [left_.pop()]; pc_ = []
            while st_:
                f_ = st_.pop(); pc_.append(f_)
                for e_ in f_.edges:
                    for g_ in e_.link_faces:
                        if g_ in left_: left_.discard(g_); st_.append(g_)
            m_ = float(np.median([arm_(f_.calc_center_median()) for f_ in pc_])); say("  piece", len(pc_), "from the forearm", round(m_, 3)); tl_ += pc_ if m_ > .08 else []
        bmesh.ops.delete(bm, geom=tl_, context='FACES'); bm.to_mesh(me); bm.free(); say("shirt tail cut", len(tl_), "below", round(float(zt_), 3), "within", round(float(wx_), 3))
    if n.startswith("skirt"):                                # the hands rested on it in the studio and left dents, and the waist is pinched under the shirt: both ironed flat
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5); bm.to_mesh(me); bm.free(); X_ = co(me); hnd = isskin & (Wb[:, [i for i, b in enumerate(BN) if b.startswith(("lowerarm", "finger", "wrist", "meta", "thumb"))]].sum(1) > .5); HP = Pb[hnd]
        d_ = np.array([np.sqrt(((HP - x) ** 2).sum(1).min()) for x in X_]); k_ = np.maximum(np.clip((.050 - d_) / .020, 0, 1), np.clip((X_[:, 2] - X_[:, 2].max() + .120) / .040, 0, 1))[:, None]
        E_ = np.empty(len(me.edges) * 2, int); me.edges.foreach_get("vertices", E_); E_ = E_.reshape(-1, 2); dg_ = np.maximum(np.bincount(E_.ravel(), minlength=len(X_)), 1)[:, None]
        cnt = {}; [cnt.__setitem__(e_, cnt.get(e_, 0) + 1) for p_ in me.polygons for e_ in p_.edge_keys]; rim_ = [i for e_, c_ in cnt.items() if c_ == 1 for i in e_]
        fz_ = np.ones(len(X_), bool); fz_[(X_[:, 2] > X_[:, 2].max() - .095) | (X_[:, 2] < X_[:, 2].min() + .024)] = False
        bm = bmesh.new(); bm.from_mesh(me); cr_ = np.zeros(len(X_), bool); cr_[[v.index for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > .7 for v in e.verts]] = True; bm.free()
        for _ in range(4): a_ = cr_.copy(); cr_[E_[a_[E_[:, 0]], 1]] = True; cr_[E_[a_[E_[:, 1]], 0]] = True      # and any other small crease, with the four rows around it
        fz_[cr_] = False; fz_[rim_] = True; say("creases", int(cr_.sum()))     # the pinched waist and the hem are folded over themselves: those two strips are laid out new, stretched between their edges
        for part_ in (0, 1):                                 # the second time only the seam between the new strip and the old cloth
            if part_: z0_ = X_[:, 2].max() - .095; fz_ = np.abs(X_[:, 2] - z0_) > .022; fz_[rim_] = True
            for it in range(1500 if not part_ else 300): X_ = np.where(fz_[:, None], X_, np.stack([np.bincount(E_[:, 0], X_[E_[:, 1], c], len(X_)) + np.bincount(E_[:, 1], X_[E_[:, 0], c], len(X_)) for c in range(3)], 1) / dg_)
        k_ = np.maximum(k_, .35); k_[X_[:, 2] < X_[:, 2].min() + .05] = 1; k_[rim_] = 0
        for it in range(160):                                # smoothing that doesn't shrink (one step in, one step out)
            S_ = np.zeros_like(X_); np.add.at(S_, E_[:, 0], X_[E_[:, 1]]); np.add.at(S_, E_[:, 1], X_[E_[:, 0]]); X_ = X_ + (S_ / dg_ - X_) * k_ * (.60 if it % 2 == 0 else -.61)
        me.vertices.foreach_set("co", X_.astype(np.float32).ravel()); me.update(); say("skirt ironed", int((k_ > .1).sum()), "of", len(X_))
    t = bpy.data.objects.new("g_" + n, me); link(t)
    fineN = (co(me), np.array([v.normal[:] for v in me.vertices])) if cloth else None
    if cloth:                                                # welded first, and every edge (hem, neck, cuffs) is kept exactly
        bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5); bmesh.ops.dissolve_degenerate(bm, dist=2e-5, edges=bm.edges); eb_ = {v.index for e in bm.edges if e.is_boundary for v in e.verts}; bm.verts.index_update()
        bm.verts.ensure_lookup_table(); eb_ = [v.index for v in bm.verts if v.is_boundary or len({f.material_index for f in v.link_faces}) > 1]; bm.to_mesh(me); bm.free()
    if r < 1:
        act(t); m = t.modifiers.new("d", 'DECIMATE'); m.ratio = r
        if cloth:
            t.vertex_groups.clear(); g_ = t.vertex_groups.new(name="inner"); es_ = set(eb_); g_.add([i for i in range(len(me.vertices)) if i not in es_], 1.0, 'REPLACE'); m.vertex_group = "inner"; m.vertex_group_factor = 1
        bpy.ops.object.modifier_apply(modifier=m.name); me = t.data; t.vertex_groups.clear()
    if cloth:                                                # one clean outer sheet with a turned-in edge: no inner sheet to poke through
        bm = bmesh.new(); bm.from_mesh(me); bm.normal_update(); th = cloth.thickness; n0 = len(bm.verts)
        if cloth.offset > 0:
            for v, c_ in [(v, v.co + v.normal * th) for v in bm.verts]: v.co = c_
        rim = [e for e in bm.edges if e.is_boundary]; ex = bmesh.ops.extrude_edge_only(bm, edges=rim)["geom"]
        for v in [g for g in ex if isinstance(g, bmesh.types.BMVert)]:
            nb = [e.other_vert(v) for e in v.link_edges if not e.is_boundary]; q = nb[0] if nb else v; v.co = v.co - q.normal * max(th, .0022)
        bm.to_mesh(me); bm.free()
        from mathutils.kdtree import KDTree                  # shading comes from the full-detail cloth, not from the fewer triangles
        kd = KDTree(len(fineN[0])); [kd.insert(p_, i) for i, p_ in enumerate(fineN[0])]; kd.balance(); sn = np.zeros((len(me.vertices), 3), np.float32)
        for i, v in enumerate(me.vertices):
            if i < n0: q = np.mean([fineN[1][j] for _, j, _ in (kd.find_range(v.co, .013 if n.startswith("sock") else .006) or kd.find_n(v.co, 6))], 0); sn[i] = q / (np.linalg.norm(q) + 1e-9)
        me.attributes.new("soft", 'FLOAT_VECTOR', 'POINT').data.foreach_set("vector", sn.ravel())
    X = co(me); c = V(X.mean(0)); s = ".L" if c.x > 0 else ".R"
    XN = None
    if cloth:                                                # which way the outside of the cloth faces (its turned-in edge borrows it from the sheet)
        XN = sn.copy(); z_ = np.flatnonzero(np.abs(XN).sum(1) < 1e-6)
        for i in z_: XN[i] = fineN[1][kd.find(X[i])[1]]
    if n.startswith("skirt"): W = near_w(X, ("root", "pelvis", "spine", "upperleg"), 10, me, skirt, XN)
    elif n.startswith("dress"): W = near_w(X, LIMB, 5, me, skirt, XN)
    elif n.startswith("shirt"): W = near_w(X, LIMB, 5, me, None, XN)
    elif n.startswith("haircore"): W = rigid(X, "head")
    elif n.startswith("collar"): W = near_w(X, ("spine", "breast", "clavicle", "shoulder01", "neck"), 4, me)
    elif n.startswith("cuff"): W = near_w(X, ("lowerarm",), 2, me)
    elif n.startswith("sock"): W = near_w(X, ("upperleg", "lowerleg", "foot", "toe"), 2, me)
    elif n.startswith("glasses"): W = rigid(X, "head")
    elif n.startswith("nail"): W = rigid(X, nearest_finger(c, s))
    elif n.startswith(("shoe_heel", "shoe_buckle")) or (STIFF and n.startswith("shoe")): W = rigid(X, "foot" + s)
    elif n.startswith("shoe"): W = near_w(X, ("foot", "toe", "lowerleg") if "ankle" in n else ("foot", "toe"), 3, me)
    else: W = near_w(X, LIMB, 3, me)
    PIECES[t.name] = (t, W)
    if not n.startswith("glasses_lens"): WORN.append(t.name)
nt_ = lambda m: sum(len(p.vertices) - 2 for p in m.polygons)
if any(n.startswith(("g_dress", "g_skirt")) for n in WORN):   # plain black shorts under any dress or skirt
    hem = min(v.co.z for n in WORN if n.startswith(("g_dress", "g_skirt")) for v in bpy.data.objects[n].data.vertices) + .03; lo, hi = hem - .03, float((mw @ rig.pose.bones["upperleg01.L"].head).z) + .10
    nb_ = np.array([v.normal[:] for v in bme.vertices]); arm_ = np.array([BN[i].startswith(("lowerarm", "upperarm", "finger", "wrist", "meta", "shoulder")) for i in Wb.argmax(1)])
    ok = isskin & (Pb[:, 2] > lo) & (Pb[:, 2] < hi) & ~arm_; F = [f for f in SF if all(ok[i] for i in f)]; used = sorted({i for f in F for i in f}); ix = {v: i for i, v in enumerate(used)}
    me = bpy.data.meshes.new("g_shorts"); me.from_pydata([tuple(Pb[i] + nb_[i] * -.0055) for i in used], [], [tuple(ix[i] for i in f) for f in F])
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, hem), plane_no=(0, 0, -1), clear_outer=True); bm.to_mesh(me); bm.free()   # ends above the hem, cut straight
    t = bpy.data.objects.new("g_shorts", me); link(t)
    me.materials.append(principled("shorts", (.006, .006, .007), rough=.8)); PIECES["g_shorts"] = (t, near_w(co(me), LIMB)); WORN.append("g_shorts"); DRESS = True
say("worn pieces", len(WORN), sorted(((nt_(bpy.data.objects[n].data), n) for n in WORN), reverse=True)[:8], "teeth/nails", sum(nt_(x.data) for x in bpy.data.objects if x.type == "MESH" and x.name.startswith(("teeth_", "nail"))))
for pre, nm in (("eyes_", "g_eyes"), ("eyebrows_", "g_brows"), ("eyelashes_", "g_lashes"), ("teeth_", "g_teeth"), ("tongue_", "g_tongue")):
    o = next((x for x in bpy.data.objects if x.name.startswith(pre)), None)
    if not o: continue
    t = bpy.data.objects.new(nm, frozen(o, levels=0)); link(t); X = co(t.data)
    PIECES[nm] = (t, rigid(X, "head") if pre != "eyebrows_" else near_w(X, ("head", "neck"), 0) * 0 + rigid(X, "head"))
    if pre == "teeth_":
        WORN.append(nm); up_, lo_ = group_ids("helper-upper-teeth"), group_ids("helper-lower-teeth"); low = np.array([((Pb[lo_] - p) ** 2).sum(1).min() < ((Pb[up_] - p) ** 2).sum(1).min() for p in X])
        # each row is one solid piece: a whole tooth row never tears between the jaws
        from collections import defaultdict; par = list(range(len(X)))
        def root_(a):
            while par[a] != a: par[a] = par[par[a]]; a = par[a]
            return a
        for e in t.data.edges: par[root_(e.vertices[0])] = root_(e.vertices[1])
        gs = defaultdict(list); [gs[root_(i)].append(i) for i in range(len(X))]
        # the lower half of the teeth by height belongs to the jaw; the gums (often one piece for both rows) follow whichever row they hold
        low = low.astype(float); P_ = sorted(gs.values(), key=len); big = [g for g in P_ if len(g) > len(P_[0]) * 4]; tt = sorted((g for g in P_ if len(g) <= len(P_[0]) * 4), key=lambda g: X[g][:, 2].mean()); half = len(tt) // 2
        if half:
            for k, g in enumerate(tt): low[g] = float(k < half)
            ce = np.array([X[g].mean(0) for g in tt]); mid_ = lambda p: (ce[:half][np.argmin(np.abs(ce[:half, 1] - p[1])), 2] + ce[half:][np.argmin(np.abs(ce[half:, 1] - p[1])), 2]) / 2
            for g in big:
                for i in g: low[i] = np.clip(.5 - (X[i][2] - mid_(X[i])) / .003, 0, 1)
        r_ = ride(X, lo_, True); RIDE[nm] = {k: d * low[:, None] for k, d in r_.items()}; say("teeth", len(X), "jaw", round(float(low.mean()), 2), "pieces", len(gs), "open drop mm", round(float(np.linalg.norm(RIDE[nm]["open"], axis=1).max()) * 1000, 1))
    if pre == "tongue_": WORN.append(nm); RIDE[nm] = ride(X, group_ids("helper-lower-teeth"), True)
    if pre == "eyelashes_": RIDE[nm] = ride(X, group_ids("helper-l-eyelashes-1", "helper-l-eyelashes-2", "helper-r-eyelashes-1", "helper-r-eyelashes-2"))
    if pre == "eyebrows_": RIDE[nm] = ride(X, np.flatnonzero(isskin))

# ---- hair: strands gathered into wide cards that lie over each other like locks
h = obj("hair"); H = None
if h:
    cd = h.data; pos = np.zeros(len(cd.points) * 3, np.float32); cd.attributes["position"].data.foreach_get("vector", pos); pos = pos.reshape(-1, 3)
    off = np.zeros(len(cd.curves) + 1, np.int32); cd.curve_offset_data.foreach_get("value", off); HM = np.array(h.matrix_world); pos = (np.c_[pos, np.ones(len(pos))] @ HM.T)[:, :3]
    ln = np.diff(off); full = np.flatnonzero(ln == np.bincount(ln).argmax()); rng = np.random.default_rng(5); NPT = int(ln[full[0]])
    Q = pos[(off[full][:, None] + np.arange(NPT)[None])]                # strands x points x 3
    NC = 760; pick = rng.choice(len(Q), NC, replace=False)
    roots = Q[:, 0]; near = np.empty(len(Q), int)
    for i in range(0, len(Q), 4000): near[i:i + 4000] = ((roots[i:i + 4000, None] - roots[pick][None]) ** 2).sum(-1).argmin(1)
    SEG = 24; idx = np.linspace(0, NPT - 1, SEG + 1).round().astype(int); hv, hf, huv, hw, hn = [], [], [], [], []
    axis_xy = np.median(Q[:, NPT // 2, :2], 0); BUNC = np.load(os.path.join(WORK, "hair_locks.npz"))["bun"] if SPEC.get("hair", {}).get("style") == "updo" and os.path.exists(os.path.join(WORK, "hair_locks.npz")) else None; BUNR = max(SPEC["hair"].get("bun_r", [.08])) * 1.3 if BUNC is not None else 0
    skull = np.array(mw @ rig.pose.bones["head"].tail); chin = float((mw @ rig.pose.bones["head"].head).z)
    for lay in range(2):                                     # an inner layer (offset picks) fills the gaps the outer one leaves
        for c in range(NC):
            mem = np.flatnonzero(near == c)
            if len(mem) < 4: continue
            L = Q[pick[c]] if lay == 0 else Q[mem[rng.integers(len(mem))]]; m_ = NPT // 2
            mem = mem[((Q[mem][:, m_] - L[m_]) ** 2).sum(-1) < .03 ** 2]
            if len(mem) < 2: continue
            L = L[idx].copy()
            if abs(L[0][0]) < .024 and L[0][2] > skull[2] - .10 and L[0][1] < skull[1] + .03 and (BUNC is None or np.linalg.norm(L[0] - BUNC) > BUNR):      # locks beside the part all start on its line, so it is one clean line
                g_ = 1 if L[0][0] >= 0 else -1; x_ = abs(L[0][0]); L[0] = [g_ * .0010, L[0][1], L[0][2] + x_ * x_ * 5 + .0006]; L[1] = (L[0] + L[2]) / 2 + (L[1] - (L[0] + L[2]) / 2) * .5
            sp = Q[mem][:, idx]; base = len(hv); col = rng.integers(0, 4); flip = rng.random() < .5
            for k in range(SEG + 1):
                tan = L[min(k + 1, SEG)] - L[max(k - 1, 0)]; tan /= np.linalg.norm(tan) + 1e-9; cen = np.array([0, skull[1], L[k][2]]) if L[k][2] < chin + .12 else np.array([0, skull[1], chin + .10])
                if BUNC is not None and np.linalg.norm(L[k] - BUNC) < BUNR and L[k][2] > BUNC[2] - BUNR * .6: cen = BUNC      # the bun is lit as its own ball
                rad = L[k] - cen; rad /= np.linalg.norm(rad) + 1e-9; side = np.cross(tan, rad); side /= np.linalg.norm(side) + 1e-9
                w = np.clip(1.5 * np.abs((sp[:, k] - sp[:, k].mean(0)) @ side).mean() + .004, .0075, .015) * (1 - .6 * max(0, k / SEG - .7) / .3)
                p = L[k] - rad * (.0035 * lay)
                hv += [p - side * w, p + side * w]; hw += [p[2]] * 2; nr = rad + tan * .0; hn += [tuple(nr - side * .45), tuple(nr + side * .45)]
                for j, u in enumerate((0, 1)): huv.append(((col + (1 - u if flip else u) * .98 + .01) / 4, 1 - k / SEG))
            for k in range(SEG):
                i = base + 2 * k; hf.append((i, i + 1, i + 3, i + 2))
    NLOCK = len(hv) // (2 * (SEG + 1))
    short = np.flatnonzero(ln != NPT)                        # baby hairs: each little swoop as a few ribbons
    for g in range(0, len(short), 10):
        a = short[g]; p = pos[off[a]:off[a + 1]]; n_ = len(p); base = len(hv)
        for k in range(n_):
            tan = p[min(k + 1, n_ - 1)] - p[max(k - 1, 0)]; tan /= np.linalg.norm(tan) + 1e-9; side = np.cross(tan, [0, -1, 0]); side /= np.linalg.norm(side) + 1e-9; w = .0011 * (1 - .75 * k / n_)
            hv += [p[k] - side * w, p[k] + np.array([0, -.0004, 0]), p[k] + side * w]; hw += [9] * 3; hn += [(0, -1, 0)] * 3
            for j in range(3): huv.append(((.02 + .105 * j) , 1 - .55 * k / n_))
        for k in range(n_ - 1):
            for j in range(2): i = base + 3 * k + j; hf.append((i, i + 1, i + 4, i + 3))
    if "scalp_dark" in body.data.attributes:                 # hair, not shiny skin, at the very bottom: what a part shows is dark roots
        sd_ = np.zeros(len(Pb), np.float32); body.data.attributes["scalp_dark"].data.foreach_get("value", sd_); cf = [f for f in SF if all(sd_[i] > .97 for i in f)]; cu = {v: len(hv) + i for i, v in enumerate(sorted({i for f in cf for i in f}))}
        for i in cu: p = Pb[i] + PbN[i] * .0012; hv.append(p); hw.append(9 if p[2] > chin else p[2]); hn.append(tuple(PbN[i])); huv.append((.125 + (Pb[i][0]) * .1, .985))
        hf += [tuple(cu[i] for i in f) for f in cf]; say("scalp cap", len(cf))
    me = bpy.data.meshes.new("g_hair"); me.from_pydata([tuple(p) for p in hv], [], hf); uvl = me.uv_layers.new(name="UVMap")
    for l in me.loops: uvl.data[l.index].uv = huv[l.vertex_index]
    H = bpy.data.objects.new("g_hair", me); link(H); X = co(me); W = np.zeros((len(X), len(BN)), np.float32); z = np.array(hw); k = np.clip((chin + .02 - z) / .16, 0, 1) * .8
    W[:, BI["head"]] = 1 - k; W[:, BI["spine01"]] = k; PIECES["g_hair"] = (H, W); a_ = me.attributes.new("soft", 'FLOAT_VECTOR', 'POINT'); a_.data.foreach_set("vector", np.array(hn, np.float32).ravel()); say("hair cards", len(hf))

# ---- turn her bones to the game skeleton's own stance
S0 = smats(); foot_basis = {b.name: b.matrix_basis.copy() for b in rig.pose.bones if b.name.startswith(("foot", "toe"))}
J0 = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=SKEL); new = [o for o in bpy.data.objects if o not in J0]
arm = next(o for o in new if o.type == 'ARMATURE')
for o in new:
    if o is not arm: bpy.data.objects.remove(o)
arm.animation_data_clear(); act(arm); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
G = {b.name: (arm.matrix_world @ b.head_local).copy() for b in arm.data.bones}; say("game skeleton", len(G), "pelvis", [round(x, 3) for x in G["pelvis"]])
for pb in rig.pose.bones: pb.rotation_mode = 'QUATERNION'; pb.matrix_basis = Matrix()
for n, m in foot_basis.items(): rig.pose.bones[n].matrix_basis = m
upd()
def turn(name, R):                                           # a world turn laid on one bone about its own head
    pb = rig.pose.bones[name]; M = pb.matrix.copy(); r = (mw.to_3x3().inverted() @ R @ mw.to_3x3()).to_4x4(); loc = M.to_translation()
    pb.matrix = Matrix.Translation(loc) @ r @ Matrix.Translation(-loc) @ M; upd()
def aim(name, d, tail=None):
    pb = rig.pose.bones[name]; cur = (mw @ (rig.pose.bones[tail].head if tail else pb.tail)) - mw @ pb.head; turn(name, cur.rotation_difference(d).to_matrix())
FN = ("thumb", "index", "middle", "ring", "pinky")
for s, g in ((".L", "_l"), (".R", "_r")):
    d = (G["lowerarm" + g] - G["upperarm" + g]); aim("upperarm01" + s, d, "lowerarm01" + s)
    d = (G["hand" + g] - G["lowerarm" + g]); aim("lowerarm01" + s, d, "wrist" + s)
    # the hand: same direction and the same palm as the game's hand
    def frame(a, b, c): x = (b - a).normalized(); y = (c - a); y = (y - x * y.dot(x)).normalized(); return Matrix((x, y, x.cross(y))).transposed()
    B = lambda n: mw @ rig.pose.bones[n + s].head
    cur = frame(B("wrist"), B("finger3-1"), B("finger2-1")); want = frame(G["hand" + g], G["middle_01" + g], G["index_01" + g])
    turn("wrist" + s, want @ cur.inverted())
    for i, f in enumerate(FN):
        for j in (1, 2, 3):
            a, b = f"{f}_0{j}{g}", next((x for x in (f"{f}_0{j+1}{g}", f"{f}_04_leaf{g}", f"{f}_leaf{g}") if x in G), None)
            if a in G and b: aim(f"finger{i+1}-{j}{s}", G[b] - G[a])
    d = (G["calf" + g] - G["thigh" + g]); aim("upperleg01" + s, d, "lowerleg01" + s)
    d = (G["foot" + g] - G["calf" + g]); aim("lowerleg01" + s, d, "foot" + s)
S1 = smats(); JP = {pb.name: (mw @ pb.head).copy() for pb in rig.pose.bones}; JT = {pb.name: (mw @ pb.tail).copy() for pb in rig.pose.bones}
def move(X, W):
    A = np.einsum('ij,jkl->ikl', W, S0); C = np.einsum('ij,jkl->ikl', W, S1); h4 = np.c_[X, np.ones(len(X))]
    return np.einsum('ikl,il->ik', C, np.einsum('ikl,il->ik', np.linalg.inv(A), h4))[:, :3]

# ---- her joints -> the game's joints (directions kept); she hangs from the game's hip height, the clips set it
mid = (JP["upperleg01.L"] + JP["upperleg01.R"]) / 2; thigh_off = (G["thigh_l"] + G["thigh_r"]) / 2 - G["pelvis"]
pel = mid - thigh_off; SH = V((-pel.x, G["pelvis"].y - pel.y, G["pelvis"].z - pel.z)); say("moved", [round(x, 3) for x in SH])
WHERE = {"root": V((0, 0, 0)) - SH, "pelvis": pel, "spine_01": JP["spine04"], "spine_02": JP["spine03"], "spine_03": JP["spine02"], "neck_01": JP["neck01"], "Head": JP["head"]}
for s, g in ((".L", "_l"), (".R", "_r")):
    WHERE.update({"clavicle" + g: JP["clavicle" + s], "upperarm" + g: JP["upperarm01" + s], "lowerarm" + g: JP["lowerarm01" + s], "hand" + g: JP["wrist" + s], "thigh" + g: JP["upperleg01" + s],
                  "calf" + g: JP["lowerleg01" + s], "foot" + g: JP["foot" + s], "ball" + g: (JP["toe2-1" + s] + JP["toe3-1" + s]) / 2})
    for i, f in enumerate(FN):
        for j in (1, 2, 3):
            if f"{f}_0{j}{g}" in G: WHERE[f"{f}_0{j}{g}"] = JP[f"finger{i+1}-{j}{s}"]
        for leaf in (f"{f}_04_leaf{g}", f"{f}_leaf{g}"):
            if leaf in G: WHERE[leaf] = JT[f"finger{i+1}-3{s}"]
act(arm); bpy.ops.object.mode_set(mode='EDIT'); eb = arm.data.edit_bones
for b in eb: b.use_connect = False
todo = [(b.name, b.head.copy(), b.tail.copy(), b.roll, b.matrix.copy()) for b in eb]; shift = {}
for n, hd, tl, ro, M in todo:                                # parents come first; a joint with no match of its own moves with its parent
    p = eb[n].parent; shift[n] = (WHERE[n] + SH - G[n]) if n in WHERE else shift.get(p.name if p else "", V((0, 0, 0)))
for n, hd, tl, ro, M in todo:
    b = eb[n]; b.head = hd + shift[n]; b.tail = tl + shift[n]; b.roll = ro
bpy.ops.object.mode_set(mode='OBJECT')
MAP = {}
for n in BN:
    g = "_l" if n.endswith(".L") else "_r" if n.endswith(".R") else ""; b = n[:-2] if g else n
    if b.startswith("finger"): i, j = int(b[6]), int(b[8]); t = f"{FN[i-1]}_0{j}{g}"
    elif b.startswith(("wrist", "metacarpal")): t = "hand" + g
    elif b.startswith("lowerarm"): t = "lowerarm" + g
    elif b.startswith("upperarm"): t = "upperarm" + g
    elif b.startswith(("clavicle", "shoulder")): t = "clavicle" + g
    elif b.startswith("upperleg"): t = "thigh" + g
    elif b.startswith("lowerleg"): t = "calf" + g
    elif b.startswith("foot"): t = "foot" + g
    elif b.startswith("toe"): t = "ball" + g
    elif b.startswith(("root", "pelvis")): t = "pelvis"
    elif b.startswith(("spine05", "spine04")): t = "spine_01"
    elif b.startswith("spine03"): t = "spine_02"
    elif b.startswith(("spine", "breast")): t = "spine_03"
    elif b.startswith("neck"): t = "neck_01"
    else: t = "Head"
    MAP[n] = t if t in G else "hand" + g if g else "Head"
GN = sorted(set(MAP.values())); C = np.zeros((len(BN), len(GN)), np.float32)
for n, t in MAP.items(): C[BI[n], GN.index(t)] = 1
def dress_up(o, X, W):
    """The piece in its place on the game skeleton: new points, at most four bones each."""
    N = move(X, W) + np.array(SH)
    if "soft" in o.data.attributes and o is not H:           # shading turns with the limb
        q = np.empty(len(X) * 3, np.float32); o.data.attributes["soft"].data.foreach_get("vector", q); q = q.reshape(-1, 3); z = np.linalg.norm(q, axis=1) < .5; n_ = move(X + q * .001, W) + np.array(SH) - N; n_ /= np.linalg.norm(n_, axis=1, keepdims=True) + 1e-12; n_[z] = 0
        o.data.attributes["soft"].data.foreach_set("vector", n_.astype(np.float32).ravel())
    o.data.vertices.foreach_set("co", N.astype(np.float32).ravel()); o.data.update(); w = W @ C
    top = np.argsort(-w, 1)[:, :4]; o.vertex_groups.clear(); vg = [o.vertex_groups.new(name=n) for n in GN]
    ww = np.take_along_axis(w, top, 1); ww /= ww.sum(1, keepdims=True); rw = np.round(ww, 3)
    for k in range(4):
        for j in range(len(GN)):
            ids = np.flatnonzero((top[:, k] == j) & (rw[:, k] > 0))
            for val in np.unique(rw[ids, k]): vg[j].add(ids[rw[ids, k] == val].tolist(), float(val), 'REPLACE')
def moved(X, W, D): B = move(X, W); return {k: move(X + d, W) - B for k, d in D.items()}
def tagged(me, v): a = me.attributes.new("vid", 'INT', 'POINT'); a.data.foreach_set("value", np.asarray(v, np.int32))
def tags(me): a = np.empty(len(me.vertices), np.int32); me.attributes["vid"].data.foreach_get("value", a); return a
MORPH = {n: moved(co(PIECES[n][0].data), PIECES[n][1], D) for n, D in RIDE.items()}; MORPH["body"] = moved(Pb, Wb, FACE)
MOUTH_, at_ = [n for n in ("g_teeth", "g_tongue") if n in MORPH], 1
for n, (o, W) in PIECES.items():
    tagged(o.data, np.arange(len(o.data.vertices)) + (at_ if n in MOUTH_ else 1) if n in MORPH else np.zeros(len(o.data.vertices)))
    if n in MOUTH_: at_ += len(o.data.vertices)
MOUTH_.sort(key=lambda n: tags(PIECES[n][0].data)[0])
tagged(bme, np.arange(len(bme.vertices)) + 1)
# how much light gets into the mouth when it opens: the game has no shadow in there, so it is kept in the vertices' own colour
lip_ = group_ids("lips"); mc_ = Pb[lip_].mean(0); OP = Pb + FACE["open"]; TO, TC = (BVHTree.FromPolygons([V(p) for p in q], SF) for q in (OP, Pb))
dirs_ = np.random.default_rng(2).normal(size=(40, 3)); dirs_ /= np.linalg.norm(dirs_, axis=1, keepdims=True)
def light_in(T, p, n): ds = [V(d if np.dot(d, n) > 0 else -d) for d in dirs_]; return sum(T.ray_cast(V(p) + V(n) * .0006 + d * .0004, d, .07)[0] is None for d in ds) / len(ds)
me_ = bme.copy(); me_.vertices.foreach_set("co", OP.astype(np.float32).ravel()); me_.update(); no_ = np.array([v.normal[:] for v in me_.vertices]); nc_ = np.array([v.normal[:] for v in bme.vertices]); bpy.data.meshes.remove(me_)
SHADE = {"body": np.ones(len(Pb))}
for i in np.flatnonzero(isskin & (((Pb - mc_) ** 2).sum(1) < .075 ** 2)):
    if light_in(TC, Pb[i], nc_[i]) < .4 and Pb[i][1] > mc_[1] - .012: SHADE["body"][i] = min(1, .1 + 1.1 * light_in(TO, OP[i], no_[i]))
for n in MOUTH_:                                             # teeth and tongue: bright at the front, dark towards the throat
    X = co(PIECES[n][0].data); yf = co(PIECES[MOUTH_[0]][0].data)[:, 1].min(); SHADE[n] = np.clip(1.02 - (X[:, 1] - yf) / .032, .12, 1)
    if n == "g_tongue": SHADE[n] *= .5
    if n == "g_teeth":                                       # a row of teeth is lit as one smooth arch: no bright line down the side of each tooth
        q = np.c_[X[:, 0], X[:, 1] - X[:, 1].max(), np.zeros(len(X))]; q /= np.linalg.norm(q, axis=1, keepdims=True) + 1e-9; PIECES[n][0].data.attributes.new("soft", 'FLOAT_VECTOR', 'POINT').data.foreach_set("vector", q.astype(np.float32).ravel())
if MOUTH_: MORPH["mouth"] = {k: np.concatenate([MORPH[n][k] for n in MOUTH_]) for k in FACE}; SHADE["mouth"] = np.concatenate([SHADE[n] for n in MOUTH_])
say("mouth", int((SHADE["body"] < .99).sum()), "inner points")
for n, (o, W) in PIECES.items(): dress_up(o, co(o.data), W)
# the body: what clothes cover is left out (a 2 cm overlap stays), so no skin can ever come through
g_body = bpy.data.objects.new("body", bme); body.name = "src_body"; g_body.name = "body"; link(g_body)
cover = [x for x in bpy.data.objects if x.name.startswith("g_") and x.name[2:].startswith(("dress", "sock", "shirt", "pants", "skirt", "top"))]
hide = np.zeros(len(Pb), bool); tuck = np.zeros(len(Pb)); dress_up(g_body, Pb, Wb); NB = co(bme)
bme.calc_loop_triangles(); nor = np.array([v.normal[:] for v in bme.vertices])
for c in cover:
    cm = c.data; T = BVHTree.FromPolygons([v.co.copy() for v in cm.vertices], [tuple(p.vertices) for p in cm.polygons]); bm = bmesh.new(); bm.from_mesh(cm); edge = [v.co.copy() for v in bm.verts if v.is_boundary]
    if not edge:                                             # thickened cloth has no open edge: its rim is where the two sheets meet
        edge = []
    bm.free(); from mathutils.kdtree import KDTree
    for i in np.flatnonzero(isskin & ~hide):
        p = V(NB[i]); n = V(nor[i]); hit = T.ray_cast(p - n * .009, n, .035)
        if hit[0] is None: continue
        tuck[i] = max(tuck[i], (.010 if "skirt" in c.name else .006) - min(0, (hit[0] - p).dot(n)))   # covered skin sits a little deeper, so cloth always wins at its edge
        # covered all around, not just straight out: the rim keeps its skin
        a = n.orthogonal().normalized(); b = n.cross(a)
        if all(T.ray_cast(p + (a * math.cos(t) + b * math.sin(t)) * .014 - n * .012, n, .045)[0] is not None for t in (0, 1.57, 3.14, 4.71)): hide[i] = True
NB -= nor * tuck[:, None]; bme.vertices.foreach_set("co", NB.astype(np.float32).ravel()); say("tucked", int((tuck > 0).sum()))
bm = bmesh.new(); bm.from_mesh(bme); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(hide[v.index] or not isskin[v.index] for v in f.verts) or not all(isskin[v.index] for v in f.verts)], context='FACES')
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bm.to_mesh(bme); bm.free(); say("body left", len(bme.polygons), "of", len(SF))

for o in list(bpy.data.objects):                             # the studio copies are done with: free their names and memory
    if o not in [x[0] for x in PIECES.values()] and o not in (arm, g_body): bpy.data.objects.remove(o)
if os.environ.get("STOPAT"): bpy.ops.wm.save_as_mainfile(filepath=os.environ["STOPAT"]); sys.exit(0)    # look at the pieces before any picture is made
# ---- pictures
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 4; sc.cycles.use_denoising = False
def img(name, size, data=False, alpha=False):
    im = bpy.data.images.new(CHAR + "_" + name, size, size, alpha=alpha, float_buffer=False)
    if data: im.colorspace_settings.name = 'Non-Color'
    return im
BK = os.path.join(WORK, "baked"); os.makedirs(BK, exist_ok=True); REUSE = os.environ.get("REUSE") == "1"   # REUSE=1: last run's pictures (only when shapes and colours didn't change)
def bake(o, kind, im, samples=4):
    f = os.path.join(BK, im.name + ".png")
    if REUSE and "outfit" not in im.name and os.path.exists(f):   # the outfit is laid out afresh every run, so its picture never carries over
        src = bpy.data.images.load(f); a = np.empty(len(src.pixels), np.float32); src.pixels.foreach_get(a); im.pixels.foreach_set(a); im.pack(); bpy.data.images.remove(src); return
    for m in {s.material for s in o.material_slots if s.material}:
        nt = m.node_tree; n = nt.nodes.new("ShaderNodeTexImage"); n.name = "__bake"; n.image = im
        for x in nt.nodes: x.select = False
        n.select = True; nt.nodes.active = n
    act(o); b = sc.render.bake; b.use_selected_to_active = False; b.margin = 6; b.use_pass_direct = b.use_pass_indirect = False; b.use_pass_color = True; sc.cycles.samples = samples
    bpy.ops.object.bake(type=kind)
    for m in {s.material for s in o.material_slots if s.material}: m.node_tree.nodes.remove(m.node_tree.nodes["__bake"])
    im.filepath_raw = f; im.file_format = 'PNG'; im.save(); im.pack(); say("baked", im.name, kind)
def bake4(o, kind, im, samples=4):
    """A 4K picture in four quarters (a whole one needs over 1 GB of scratch memory): the layout is laid out twice as big and each quarter slid into view; the materials keep reading the real one."""
    S = im.size[0]; H = S // 2; me = o.data; src = me.uv_layers.active; U = np.empty(len(me.loops) * 2, np.float32); src.data.foreach_get("uv", U); render = next(l.name for l in me.uv_layers if l.active_render); base = src.name
    q = me.uv_layers.new(name="__q"); q = me.uv_layers["__q"]; me.uv_layers.active = q; me.uv_layers[render].active_render = True; small = img("__quarter", H); out = np.zeros((S, S, 4), np.float32)
    for m in {s.material for s in o.material_slots if s.material}:      # a picture with no layout of its own reads the active one: pin it to the real one
        for n in [n for n in m.node_tree.nodes if n.type == 'TEX_IMAGE' and not n.inputs[0].is_linked]: t = m.node_tree.nodes.new("ShaderNodeUVMap"); t.uv_map = base; m.node_tree.links.new(t.outputs[0], n.inputs[0])
    for y in (0, 1):
        for x in (0, 1):
            V_ = U.reshape(-1, 2) * 2 - np.array([x, y], np.float32); me.uv_layers["__q"].data.foreach_set("uv", V_.ravel()); me.update(); bake(o, kind, small, samples)
            a = np.empty(H * H * 4, np.float32); small.pixels.foreach_get(a); out[y * H:(y + 1) * H, x * H:(x + 1) * H] = a.reshape(H, H, 4); del a
    me.uv_layers.remove(me.uv_layers["__q"]); me.uv_layers.active = me.uv_layers[base]; im.pixels.foreach_set(out.ravel()); im.update(); im.pack(); bpy.data.images.remove(small)
def jpeg(im):                                                # a 4K picture as a photo file: a tenth of the download
    f = os.path.join(BK, im.name + ".jpg"); n = im.name; sc.render.image_settings.quality = 94; im.filepath_raw = f; im.file_format = 'JPEG'; im.save(quality=94); new = bpy.data.images.load(f); new.pack(); im.name = n + "_raw"; new.name = n; bpy.data.images.remove(im); return new
def plain(o, name):                                          # metal / clearcoat / glass set aside while a colour is baked: only what the game keeps
    for s in o.material_slots:
        m = s.material; p = next((x for x in (m.node_tree.nodes if m else []) if x.type == 'BSDF_PRINCIPLED'), None)
        if not p: continue
        for k in ("Metallic", "Transmission Weight", "Alpha"):
            for l in list(p.inputs[k].links): m.node_tree.links.remove(l)
            p.inputs[k].default_value = 1.0 if k == "Alpha" else 0.0
def mat(name, base=None, col=(1, 1, 1), rough=.5, rimg=None, nimg=None, metal=0, clip=None, blend=None, ior=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; p = nt.nodes["Principled BSDF"]; p.inputs["Base Color"].default_value = (*col, 1); p.inputs["Roughness"].default_value = rough; p.inputs["Metallic"].default_value = metal
    def tex(i): t = nt.nodes.new("ShaderNodeTexImage"); t.image = i; return t
    if base:
        t = tex(base); nt.links.new(t.outputs["Color"], p.inputs["Base Color"])
        if clip: nt.links.new(t.outputs["Alpha"], p.inputs["Alpha"]); m.blend_method = 'CLIP'; m.alpha_threshold = clip
    if rimg: s = nt.nodes.new("ShaderNodeSeparateColor"); nt.links.new(tex(rimg).outputs["Color"], s.inputs[0]); nt.links.new(s.outputs["Green"], p.inputs["Roughness"])
    if nimg: k = nt.nodes.new("ShaderNodeNormalMap"); nt.links.new(tex(nimg).outputs["Color"], k.inputs["Color"]); nt.links.new(k.outputs["Normal"], p.inputs["Normal"])
    if blend: p.inputs["Alpha"].default_value = blend; m.blend_method = 'BLEND'
    return m
def wear_mat(o, m): o.data.materials.clear(); o.data.materials.append(m)
smooth_shade(g_body); plain(g_body, "body")
for m in {s.material for s in g_body.material_slots}:        # skin that glows through is measured as plain colour
    for n in m.node_tree.nodes:
        if n.type == 'GROUP':
            if "SSS strength" in n.inputs: n.inputs["SSS strength"].default_value = 0
            for k, v in (("Pore strength", .12), ("Pore scale", 900.0)):   # finer pores than a pixel only turn to grit
                if k in n.inputs and n.inputs[k].default_value > v:
                    for l in list(n.inputs[k].links): m.node_tree.links.remove(l)
                    n.inputs[k].default_value = v
            for x in n.node_tree.nodes:
                if x.type == 'BSDF_PRINCIPLED':
                    for k in ("Subsurface Weight",):
                        for l in list(x.inputs[k].links): n.node_tree.links.remove(l)
                        x.inputs[k].default_value = 0
def calm_legs(im):
    """The stock skin has sore-red knees and shins: there the colour is brought back to that of the leg around them."""
    S = im.size[0]; a = np.empty(S * S * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(S, S, 4); m = np.zeros((S, S), bool); uv = bme.uv_layers.active.data
    lw = np.empty(len(bme.vertices), np.float32); bme.attributes["leg"].data.foreach_get("value", lw); lw = lw > .6
    for p in bme.polygons:
        if not all(lw[i] for i in p.vertices): continue
        q = np.array([uv[l].uv[:] for l in p.loop_indices]) * S; x0, y0 = np.floor(q.min(0)).astype(int) - 2; x1, y1 = np.ceil(q.max(0)).astype(int) + 3
        if x1 - x0 < S / 4 and y1 - y0 < S / 4: m[max(y0, 0):y1, max(x0, 0):x1] = True
    m &= a[..., :3].sum(-1) > .05; c = a[m][:, :3]; gr, br_ = c[:, 1] / c[:, 0], c[:, 2] / c[:, 0]; tg, tb = np.percentile(gr, 70), np.percentile(br_, 60); lum = c @ np.array([.3, .59, .11]); tl = np.percentile(lum, 55)
    k = np.clip((tg - gr) / (tg * .12), 0, 1)[:, None] * .85; want = np.c_[np.ones(len(c)), np.full(len(c), tg), np.full(len(c), tb)]; l2 = lum + (tl - lum) * .6 * (lum < tl); want *= (l2 / (want @ np.array([.3, .59, .11])))[:, None]
    a[m, :3] = c * (1 - k) + want * k; im.pixels.foreach_set(a.ravel()); im.update(); im.pack(); say("legs calmed", int((k > .2).sum()))
TEXB = int(os.environ.get("TEXB", 4096)); bc, bn, br = img("skin", TEXB), img("skin_n", min(TEXB, 2048), True), img("skin_r", 1024, True)
(bake4 if TEXB > 2048 else bake)(g_body, 'DIFFUSE', bc); bake(g_body, 'NORMAL', bn, 12); bake(g_body, 'ROUGHNESS', br, 2); calm_legs(bc); bc = jpeg(bc); wear_mat(g_body, mat("skin", bc, rimg=br, nimg=bn))
# everything worn becomes one piece with one picture; small close-up pieces get a bigger share of it
for s in "LR":                                               # sheer stockings: what you see is the skin darkened by the nylon
    o = bpy.data.objects.get("g_sock_" + s)
    if o: o.data.materials[0] = principled("nylon", tuple(a * .34 + .004 for a in (SPEC.get("skin", {}).get("shown") or (.16, .07, .04))), rough=.42)
act(bpy.data.objects[WORN[0]])
SHARE = []
for n in WORN:
    o = bpy.data.objects[n]; o.select_set(True); SHARE += [3.0 if n.startswith(("g_glasses", "g_teeth", "g_tongue", "g_nail")) else 1.8 if n.startswith(("g_nail", "g_shoe", "g_collar", "g_cuff")) else .55 if n.startswith("g_sock") else 1.0] * len(o.data.polygons)
    while len(o.data.uv_layers): o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name="UVMap")
    for m in o.modifiers: o.modifiers.remove(m)
bpy.ops.object.join(); wear = bpy.context.view_layer.objects.active; wear.name = "outfit"; smooth_shade(wear)
def soften(o):
    a = o.data.attributes.get("soft")
    if a: q = np.empty(len(o.data.vertices) * 3, np.float32); a.data.foreach_get("vector", q); o.data.attributes.remove(a); o.data.normals_split_custom_set_from_vertices([tuple(v) for v in q.reshape(-1, 3)])
say("by kind", {k: sum(nt_(o_.data) for o_ in ()) for k in ()}) if False else None
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False) if False else None
bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=.002, area_weight=1.0); bpy.ops.object.mode_set(mode='OBJECT')
if len(SHARE) == len(wear.data.polygons):
    uvl = wear.data.uv_layers.active.data
    for p, k in zip(wear.data.polygons, SHARE):
        for li in p.loop_indices: uvl[li].uv = uvl[li].uv * k
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=.0025, rotate=True); bpy.ops.object.mode_set(mode='OBJECT')
# slivers smaller than a few pixels have no picture of their own: they borrow the colour of the nearest proper face of the same cloth
uvl = wear.data.uv_layers.active.data; polys = wear.data.polygons; A_ = np.zeros(len(polys)); C_ = np.array([p.center[:] for p in polys]); M_ = np.array([p.material_index for p in polys]); U_ = np.zeros((len(polys), 2))
for i, p in enumerate(polys): q = np.array([uvl[l].uv[:] for l in p.loop_indices]); U_[i] = q.mean(0); A_[i] = abs(np.sum(q[:, 0] * np.roll(q[:, 1], -1) - np.roll(q[:, 0], -1) * q[:, 1])) / 2 * 2048 ** 2
per_ = np.array([p.area / max(1e-12, sum((wear.data.vertices[p.vertices[k]].co - wear.data.vertices[p.vertices[k - 1]].co).length for k in range(len(p.vertices)))) for p in polys]); small = (A_ < 6) | (per_ < .00012)
for m_ in np.unique(M_[small]):
    big = np.flatnonzero(~small & (M_ == m_) & (A_ > 12))
    if not len(big): continue
    kd = KDTree(len(big)); [kd.insert(C_[b], int(b)) for b in big]; kd.balance()
    for i in np.flatnonzero(small & (M_ == m_)):
        j = kd.find(C_[i])[1]
        for l in polys[int(i)].loop_indices: uvl[l].uv = U_[j]
say("slivers", int(small.sum()), "of", len(polys))
TEETH = "mouth" in MORPH
soften(wear); plain(wear, "outfit"); wc, wr = img("outfit", 2048), img("outfit_r", 1024, True); bake(wear, 'DIFFUSE', wc); bake(wear, 'ROUGHNESS', wr, 2); wear_mat(wear, mat("outfit", wc, rimg=wr))
# eyes: drawn fresh (a photo-like iris, limbus ring, soft veins), one flat picture seen straight down each eye's own axis
ey = bpy.data.objects["g_eyes"]; bm = bmesh.new(); bm.from_mesh(ey.data); bm.verts.ensure_lookup_table(); left = set(bm.verts); isl = []
while left:
    st = [left.pop()]; g = [st[0]]
    while st:
        for e in st.pop().link_edges:
            for w in e.verts:
                if w in left: left.remove(w); st.append(w); g.append(w)
    isl.append(g)
keep = []
for sx in (1, -1):
    a = [g for g in isl if sum(v.co.x for v in g) / len(g) * sx > 0]; say("eye shells", [(len(g), round(max((v.co - V([sum(w.co[k] for w in g) / len(g) for k in range(3)])).length for v in g), 4)) for g in a]); keep.append(max(a, key=len))
bmesh.ops.delete(bm, geom=[v for g in isl if g not in keep for v in g], context='VERTS'); bm.to_mesh(ey.data); bm.free()
X = co(ey.data); uvl = ey.data.uv_layers[0] if ey.data.uv_layers else ey.data.uv_layers.new(name="UVMap")
while len(ey.data.uv_layers) > 1: ey.data.uv_layers.remove(ey.data.uv_layers[-1])
uvl = ey.data.uv_layers[0]; cen = {}
for sx in (1, -1): Y = X[X[:, 0] * sx > 0]; q = np.linalg.lstsq(np.c_[2 * Y, np.ones(len(Y))], (Y ** 2).sum(1), rcond=None)[0]; cen[sx] = q[:3]; say("eye", sx, "centre", q[:3].round(4), "radius", round(float(np.sqrt(q[3] + q[:3] @ q[:3])), 4))
gaze = {sx: V((0, -1, 0)) for sx in (1, -1)}
for sx in (1, -1):
    front = X[(X[:, 0] * sx > 0)]; d = front - cen[sx]; far = np.linalg.norm(d, axis=1); tip = d[far > far.max() * .985].mean(0); g_ = V(tip).normalized()
    if g_.dot(V((0, -1, 0))) > .9: gaze[sx] = g_             # the cornea's bulge shows which way the eye looks
for l in ey.data.loops:
    p = X[l.vertex_index]; sx = 1 if p[0] > 0 else -1; d = V(p - cen[sx]); g_ = gaze[sx]; a = V((1, 0, 0)); a = (a - g_ * a.dot(g_)).normalized(); b = a.cross(g_); an = d.angle(g_); r = an / math.pi; t = math.atan2(d.dot(b), d.dot(a)); uvl.data[l.index].uv = (.5 + r * math.cos(t), .5 + r * math.sin(t))
E = 1024; yy, xx = (np.mgrid[0:E, 0:E] + .5) / E - .5; rr = np.hypot(xx, yy) * 180; th = np.arctan2(yy, xx); rng = np.random.default_rng(3); ec = SPEC.get("eyes", {})
iris1, iris2 = np.array(ec.get("IrisMajorColor", (.34, .42, .5, 1))[:3]), np.array(ec.get("IrisMinorColor", (.16, .2, .25, 1))[:3]); white = np.array(ec.get("EyeWhiteColor", (.9, .88, .85, 1))[:3]) * np.array((.80, .76, .72))
IR, PU = SPEC.get("iris_deg", 26.0), SPEC.get("iris_deg", 26.0) * .40
fib = sum(np.interp((th * k / (2 * np.pi)) % 1, np.linspace(0, 1, 65), np.r_[(q := rng.random(64)), q[0]]) for k in (1, 2)) / 2
f = np.clip(.35 + .9 * fib - .25 * np.clip((rr - PU) / (IR - PU), 0, 1), 0, 1)[..., None]; col = iris2 * (1 - f) + iris1 * 1.05 * f
def st(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return (t * t * (3 - 2 * t))[..., None]
col = col * (1 - .75 * st(IR - 5, IR + .4, rr)); vein = white * (1 - np.array((.0, .10, .12)) * st(45, 80, rr)); out = col * (1 - st(IR - .6, IR + 2.2, rr)) + vein * st(IR - .6, IR + 2.2, rr); out = out * st(PU - .8, PU + .8, rr) + .002
def put(im, rgb, a=None):
    q = np.ones((*rgb.shape[:2], 4), np.float32); q[..., :3] = np.where(rgb <= .0031308, rgb * 12.92, 1.055 * np.clip(rgb, 1e-9, None) ** (1 / 2.4) - .055)
    if a is not None: q[..., 3] = a
    im.pixels.foreach_set(q.ravel()); im.pack(); return im
smooth_shade(ey); wear_mat(ey, mat("eyes", put(img("eyes", E), out), rough=.06)); ey.name = "eyes"
# brows and lashes: their own hair pictures
for n, nn in (("g_brows", "eyebrows"), ("g_lashes", "eyelashes")):
    o = bpy.data.objects.get(n)
    if not o: continue
    t = next((x.image for x in o.data.materials[0].node_tree.nodes if x.type == 'TEX_IMAGE' and x.image and x.image.channels == 4), None); wear_mat(o, mat(nn, t, rough=.8, clip=.35)); o.name = nn
# hair picture: four locks, dense at the root, thinning to points
if H:
    S = 1024; yy, xx = np.mgrid[0:S, 0:S] / S; al = np.zeros((S, S), np.float32); sh = np.zeros((S, S), np.float32)
    for c in range(4):
        for k in range(300):
            u0 = rng.beta(1.6, 1.6); end = .03 + .5 * rng.random() ** 2.2; wd = rng.uniform(.0007, .0017); wob = rng.normal(0, .006); ph = rng.random() * 6.28; x = (c + .04 + .92 * (u0 + (.5 - u0) * .35 * (1 - yy[:, :1]) ** 2)) / 4 + wob * np.sin(yy[:, :1] * 5 + ph) / 4
            a = np.clip(1.4 - np.abs(xx - x) / wd, 0, 1) * np.clip((yy - end) / .12, 0, 1); sh = np.where(a > al, rng.uniform(.55, 1.25), sh); al = np.maximum(al, a)
    tone = np.array(SPEC.get("hair", {}).get("rgb", (.012, .0085, .007))); put(hi := img("hair", S, alpha=True), tone * np.maximum(sh, .6)[..., None], np.clip(al * 1.15, 0, 1)); hi.alpha_mode = 'CHANNEL_PACKED'
    smooth_shade(H); q = np.empty(len(H.data.vertices) * 3, np.float32); H.data.attributes["soft"].data.foreach_get("vector", q); q = q.reshape(-1, 3); q /= np.linalg.norm(q, axis=1, keepdims=True) + 1e-9
    H.data.normals_split_custom_set_from_vertices([tuple(v) for v in q]); H.data.attributes.remove(H.data.attributes["soft"])   # light rolls over the whole head of hair, not over each card
    wear_mat(H, mat("hair", hi, rough=.62, clip=.4)); H.data.materials[0].node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = .14; H.name = "hair"   # black hair, not a mirror of the sky
lens = [x for x in bpy.data.objects if x.name.startswith("g_glasses_lens")]
if lens:
    act(lens[0]); [x.select_set(True) for x in lens]; bpy.ops.object.join(); L = bpy.context.view_layer.objects.active; L.name = "lenses"; wear_mat(L, mat("lens", col=(.95, .95, .96), rough=.03, blend=.08)); smooth_shade(L)
def compact(im):
    f = os.path.join(BK, im.name + ".jpg"); sc.render.image_settings.file_format = 'JPEG'; im.filepath_raw = f; im.file_format = 'JPEG'; im.save(quality=92); cs = im.colorspace_settings.name; n = im.name
    j = bpy.data.images.load(f); j.colorspace_settings.name = cs; im.user_remap(j); bpy.data.images.remove(im); j.name = n; j.pack()
for n in ("skin", "skin_n", "skin_r", "outfit", "outfit_r", "eyes"): compact(bpy.data.images[CHAR + "_" + n])
if TEETH:                                                    # the teeth come off the outfit again (same picture), so only they carry the moving jaw
    vid = tags(wear.data); tee = wear.copy(); tee.data = wear.data.copy(); tee.name = "teeth"; link(tee)
    for o, keep_ in ((wear, vid == 0), (tee, vid > 0)):
        q = None
        if o.data.has_custom_normals: q = np.empty(len(o.data.loops) * 3, np.float32); o.data.corner_normals.foreach_get("vector", q); q = q.reshape(-1, 3); per = np.zeros((len(vid), 3)); np.add.at(per, [l.vertex_index for l in o.data.loops], q)
        bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep_[v.index]], context='VERTS'); bm.to_mesh(o.data); bm.free()
        if q is not None: per = per[keep_]; o.data.normals_split_custom_set_from_vertices([tuple(v / (np.linalg.norm(v) + 1e-9)) for v in per])
    m = wear.data.materials[0].copy(); m.name = CHAR + "_teeth"; p_ = m.node_tree.nodes["Principled BSDF"]; [m.node_tree.links.remove(l) for l in list(p_.inputs["Roughness"].links)]   # enamel under lips: no sky in it
    p_.inputs["Roughness"].default_value = .55; p_.inputs["Specular IOR Level"].default_value = .12; tee.data.materials[0] = m
    say("teeth apart", len(tee.data.vertices), "of", len(vid))
def shade_in(o, key):                                        # the mouth's own darkness, as vertex colour
    v = tags(o.data) - 1; q = np.ones((len(v), 4), np.float32); q[:, :3] = SHADE[key][v][:, None] * (np.array([1, .93, .84]) if key == "mouth" else 1); a = o.data.color_attributes.new("Col", 'FLOAT_COLOR', 'POINT'); a.data.foreach_set("color", q.ravel()); o.data.color_attributes.active_color = a
def faces_in(o, key=None, D=None):
    X = co(o.data); o.shape_key_add(name="Basis", from_mix=False)
    if key: v = tags(o.data) - 1; D = {k: d[v] for k, d in MORPH[key].items()}
    for k, d in D.items():
        if np.abs(d).max() < 1e-5: continue
        o.shape_key_add(name=k, from_mix=False).data.foreach_set("co", (X + d).astype(np.float32).ravel())
shade_in(g_body, "body"); faces_in(g_body, "body")
for n, key in (("teeth", "mouth"), ("eyebrows", "g_brows"), ("eyelashes", "g_lashes")):
    o = bpy.data.objects.get(n)
    if o and key in MORPH:
        if key in SHADE: shade_in(o, key)
        faces_in(o, key)
X = co(ey.data); look = {"lookX": np.zeros_like(X), "lookY": np.zeros_like(X)}                     # each eye turned 12 degrees about its own centre: her left, and up
for sx in (1, -1):
    i = X[:, 0] * sx > 0; d = X[i] - cen[sx]; a = math.radians(12); look["lookX"][i] = d @ np.array(Matrix.Rotation(a, 3, 'Z')).T - d; look["lookY"][i] = d @ np.array(Matrix.Rotation(-a, 3, 'X')).T - d
faces_in(ey, D=look)
for o in bpy.data.objects:
    if o.type == 'MESH' and "vid" in o.data.attributes: o.data.attributes.remove(o.data.attributes["vid"])
PARTS = [x for x in (bpy.data.objects.get(n) for n in ("body", "outfit", "teeth", "hair", "eyes", "eyebrows", "eyelashes", "lenses")) if x]
g_body["fitted"] = 1
for o in PARTS: o.parent = arm; m = o.modifiers.new("Armature", 'ARMATURE'); m.object = arm
tris = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons)
def export(path, parts):
    act(arm); [o.select_set(True) for o in parts]
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_animations=False, export_skins=True, export_apply=False, export_image_format='JPEG' if False else 'AUTO', export_image_quality=90, export_morph=True, export_morph_normal=True, export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_yup=True, export_extras=True, export_cameras=False, export_lights=False)
    say("EXPORTED", os.path.basename(path), round(os.path.getsize(path) / 1e6, 2), "MB", {o.name: tris(o) for o in parts}, sum(tris(o) for o in parts), "triangles")
export(os.path.join(OUTD, CHAR + ".glb"), PARTS)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(WORK, "s11_game.blend"))
# the far copy: fewer triangles, small pictures, no relief, no lenses
RAT = {"body": .3, "outfit": .2, "hair": .5, "eyes": .25}
far = [o for o in PARTS if o.name not in ("lenses", "eyelashes", "teeth")]
for o in far:
    if o.data.shape_keys: o.active_shape_key_index = 0; o.shape_key_clear()
    while o.data.color_attributes: o.data.color_attributes.remove(o.data.color_attributes[0])
    r = RAT.get(o.name, 1)
    if r < 1:
        if o.name == "hair":                                 # whole cards go, the rest get wider: thinned cards would turn to lace
            bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); per = 2 * (SEG + 1); n = NLOCK
            bmesh.ops.delete(bm, geom=[bm.verts[i * per + j] for i in range(n) if i % 3 for j in range(per)], context='VERTS'); bm.to_mesh(o.data); bm.free()
        act(o); d = o.modifiers.new("dec", 'DECIMATE'); d.ratio = r if o.name != "hair" else .6; bpy.ops.object.modifier_move_to_index(modifier=d.name, index=0); bpy.ops.object.modifier_apply(modifier=d.name)
    for m in o.data.materials:
        p = m.node_tree.nodes["Principled BSDF"]
        for k in ("Normal", "Roughness"):
            for l in list(p.inputs[k].links): m.node_tree.links.remove(l)
        p.inputs["Roughness"].default_value = {"body": .5, "outfit": .75, "eyes": .1}.get(o.name, .6)
for im in bpy.data.images:
    if max(im.size) > 512: f = 512 / max(im.size); im.scale(int(im.size[0] * f), int(im.size[1] * f))
export(os.path.join(OUTD, CHAR + "_lod.glb"), far)
