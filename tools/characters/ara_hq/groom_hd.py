# Real hair for the Create-A-Sim bases, every strand its own: brows, lashes, stubble and a short cut with a fade, grown from the skin.
#   CHAR=base_m blender.sh -b --python ara_hq/groom_hd.py -- <src> <dst>      (after skin_hd.py; spec "groom")
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
import numpy as np
from mathutils.bvhtree import BVHTree
SRC, DST = (ARGV + ["s2_skin", "s3_groom"])[:2] if len(ARGV) >= 2 else ("s2_skin", "s3_groom")
load(SRC); body = obj("body"); me = body.data; GR = SPEC.get("groom", {}); MALE = SPEC["macro"]["gender"] > .5; rng = np.random.default_rng(7)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
bpy.context.view_layer.update(); ev = body.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; ev.calc_loop_triangles()
n = len(ev.vertices); X = np.empty(n * 3); ev.vertices.foreach_get("co", X); X = X.reshape(-1, 3); Nv = np.empty(n * 3); ev.vertices.foreach_get("normal", Nv); Nv = Nv.reshape(-1, 3)
T = np.empty(len(ev.loop_triangles) * 3, int); ev.loop_triangles.foreach_get("vertices", T); T = T.reshape(-1, 3); bvh = BVHTree.FromPolygons(X.tolist(), T.tolist())
def reg(name):
    c = np.empty(n * 4); ev.color_attributes[name].data.foreach_get("color", c); return c.reshape(-1, 4)[:, :3]
C, Bq = reg("reg_c"), reg("reg_b"); P3 = X[T]; area_ = np.linalg.norm(np.cross(P3[:, 1] - P3[:, 0], P3[:, 2] - P3[:, 0]), axis=1) / 2
L = json.loads(body["face_marks"]); ez, ey, er, lipz, chinz, chiny = (L[k] for k in ("ez", "ey", "er", "lipz", "chinz", "chiny"))
def scatter(w, per_cm2):      # roots spread over the skin, as thick as the weight says
    a = area_ * w[T].mean(1); k = int(a.sum() * 1e4 * per_cm2); i = rng.choice(len(T), k, p=a / a.sum()); u = rng.random((k, 2)); f = u.sum(1) > 1; u[f] = 1 - u[f]; b = np.c_[1 - u.sum(1), u]
    return (P3[i] * b[..., None]).sum(1), unit((Nv[T[i]] * b[..., None]).sum(1)), (w[T[i]] * b).sum(1)
def hairs(name, root, d0, length, width, bend, col, seg=4, rough=.42, coil=0., turns=1.):
    """Strands as thin tapered three-sided tubes. bend: how far the tip swings (vector per hair); coil: radius of a curl, metres."""
    k = len(root); s = np.linspace(0, 1, seg + 1); d0 = unit(d0); length = np.broadcast_to(length, k)[:, None]; width = np.broadcast_to(width, k)
    t1 = unit(np.cross(d0, unit(rng.normal(size=(k, 3))))); t2 = np.cross(d0, t1); ph = rng.random(k) * 6.283; V_ = np.empty((k, seg + 1, 3, 3))
    for j, q in enumerate(s):
        c = root + d0 * length * q + bend * length * q * q; a = ph + q * 6.283 * turns
        if coil: c = c + (t1 * (np.cos(a) - np.cos(ph))[:, None] + t2 * (np.sin(a) - np.sin(ph))[:, None]) * coil
        for e in range(3): g = e * 2.0944; V_[:, j, e] = c + (t1 * math.cos(g) + t2 * math.sin(g)) * (width * (1 - .85 * q ** 1.6))[:, None]
    base = np.arange(k)[:, None, None] * (seg + 1) * 3; F = np.array([[j * 3 + e, j * 3 + (e + 1) % 3, j * 3 + 3 + (e + 1) % 3, j * 3 + 3 + e] for j in range(seg) for e in range(3)])[None] + base
    m = bpy.data.meshes.new(name); m.vertices.add(k * (seg + 1) * 3); m.vertices.foreach_set("co", V_.reshape(-1).astype(np.float32)); F = F.reshape(-1, 4); m.loops.add(F.size); m.loops.foreach_set("vertex_index", F.ravel().astype(np.int32)); m.polygons.add(len(F)); m.polygons.foreach_set("loop_start", np.arange(0, F.size, 4, dtype=np.int32)); m.polygons.foreach_set("use_smooth", np.ones(len(F), bool)); m.update(calc_edges=True)
    o = bpy.data.objects.new(name, m); link(o); mt = bpy.data.materials.new(name); mt.use_nodes = True; b = mt.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*col, 1); b.inputs["Roughness"].default_value = rough; b.inputs["Specular IOR Level"].default_value = .45; m.materials.append(mt); print("PIECE", name, k, "strands"); return o
DARK = GR.get("color", (.012, .008, .006)); x, y, z = X.T; ax = np.abs(x); face_front = y < ey + .05
# ---- brows: a full natural man's brow (or a tidy woman's), thick inside, thinning to the tail; hairs stand up at the inner end and lie outward after
bw = GR.get("brow", {}); H0, W0 = bw.get("height", .0172 if MALE else .0195), bw.get("thick", .0070 if MALE else .0054); roots, dirs, lens = [], [], []
for s in (1, -1):
    ex = L["ex"]; x0, x1 = ex - er * bw.get("in", 1.35), ex + er * bw.get("out", 1.75); k = bw.get("count", 1050 if MALE else 820); u = rng.beta(1.4, 1.15, k); v = np.clip(rng.normal(0, .42, k), -1, 1)
    arch = bw.get("arch", .0035 if MALE else .0055); zc = ez + H0 + arch * np.sin(np.clip(u / .68, 0, 1) * math.pi / 2) - np.clip(u - .68, 0, 1) ** 1.2 * .026; th = W0 * (np.clip(.7 + u / .2, .7, 1)) * (1 - sm(.45, 1.02, u) * .82)
    for xx, zz, uu, vv in zip(s * (x0 + (x1 - x0) * u), zc + v * th * (1 + .0), u, v):
        h_ = bvh.ray_cast(V((xx, ey - .12, zz + s * L.get("brow_tilt", .0006))), V((0, 1, 0)), .3)
        if h_[0] is None: continue
        nn = np.array(h_[1]); up = max(0., 1 - uu / .22); dr = np.array([s * (.45 + .75 * (1 - up)), 0, up * 1.1 + .16 - .42 * vv * (1 - up)]) + rng.normal(0, .11 + .16 * up, 3); dr -= nn * dr.dot(nn); roots.append(np.array(h_[0]) - nn * .0002); dirs.append(unit(dr) + nn * .17); lens.append((.0062 if MALE else .0052) * rng.uniform(.65, 1.1) * (1 - .35 * uu))
roots, dirs = np.array(roots), np.array(dirs); hairs("brow_hairs", roots, dirs, np.array(lens), rng.uniform(.00004, .000062, len(roots)), -unit(dirs) * 0 + np.c_[np.sign(roots[:, 0]) * .1, 0 * lens[0] + np.full(len(roots), .05), np.full(len(roots), -.12)], DARK)
# ---- lashes: grown from the edge of the lids, off the ready-made card's own roots, a man's short
eo = next(o for o in bpy.data.objects if o.name.startswith("eyes")).evaluated_get(bpy.context.evaluated_depsgraph_get()).data; eo.calc_loop_triangles()
eb = BVHTree.FromPolygons([v.co[:] for v in eo.vertices], [t.vertices[:] for t in eo.loop_triangles]); rt, dd, ll = [], [], []; F_ = V((0, 1, 0))
def eye_first(xx, zz):      # from the front, is the eyeball what is seen there, or the lid over it?
    o_ = V((xx, ey - .12, zz)); a, b = eb.ray_cast(o_, F_, .3), bvh.ray_cast(o_, F_, .3); return a[0] is not None and (b[0] is None or a[3] < b[3])
for s in (1, -1):
    cx = s * L["ex"]; edge = {1: [], 0: []}
    for xx in np.linspace(cx - er * 1.25, cx + er * 1.25, 60):
        zz = [q for q in np.arange(ez - .011, ez + .011, .0002) if eye_first(xx, q)]
        if len(zz) < 4: continue
        for up_, q in ((1, zz[-1] + .0005), (0, zz[0] - .0005)):
            h_ = bvh.ray_cast(V((xx, ey - .12, q)), F_, .3)
            if h_[0] is not None: edge[up_].append(np.array(h_[0]))
    print("PIECE lid edge", s, len(edge[1]), len(edge[0]))
    for upper, cnt, ln in ((1, 150, .0066 if MALE else .0078), (0, 75, .0036 if MALE else .0050)):
        q = np.array(edge[upper])
        if len(q) < 8: continue
        f = np.sort(rng.random(cnt)) * (len(q) - 1); i = f.astype(int); p = q[i] * (1 - (f - i))[:, None] + q[np.minimum(i + 1, len(q) - 1)] * (f - i)[:, None]; side = (p[:, 0] - cx) / er
        rt.append(p); dd.append(np.c_[side * .55, np.full(cnt, -1.), np.full(cnt, .05 if upper else -.5)] + rng.normal(0, .08, (cnt, 3))); ll.append(ln * rng.uniform(.65, 1.08, cnt) * (1 - .35 * np.clip(-side * s, 0, 1)))
if rt:
    rt, dd, ll = np.concatenate(rt), np.concatenate(dd), np.concatenate(ll); hairs("lash_hairs", rt, dd, ll, np.full(len(rt), .000042), np.c_[0 * ll, 0 * ll, np.where(rt[:, 2] > ez, .55, -.1)], (.006, .004, .004), seg=5)
for o in list(bpy.data.objects):
    if o.name.startswith(("eyelashes", "eyebrows")): o.hide_render = True; o.hide_viewport = True
# ---- the scalp: a natural hairline, corners at the temples, sideburns, round the ears, down to the nape
nz = lambda k: np.sin(x * k + 1.3) * np.sin(z * k * 1.1 + y * k * .7)
front = ez + GR.get("hairline", .069) - (5. * np.minimum(ax, .034) ** 2 - .006 * np.exp(-((ax - .040) / .011) ** 2) if MALE else 7. * np.minimum(ax, .062) ** 2.) + .0030 * nz(420) + .0016 * nz(150) + .0012 * nz(1300); side_y = ey + .046 + .0011 * nz(1100); 
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
scalp = sm(-.006, .008, smin(z - front, -smin(-(.063 - ax), -(y - side_y) * 1., .012), .022))      # round at the temples, never a corner
low = np.where(y < ey + .075, ez - .02, np.interp(y, [ey + .075, ey + .11, ey + .16], [ez - .02, lipz + .012, lipz - .012])); scalp = np.where(z < front, sm(-.003, .007, y - side_y) * sm(-.002, .003, z - low) * (ax > .035), scalp); scalp = scalp * (1 - sm(.02, .2, C[:, 0])) * (y > ey - .01) * (Nv[:, 2] > -.75)
sa = me.attributes.get("root_shade") or me.attributes.new("root_shade", 'FLOAT', 'POINT'); sa.data.foreach_set("value", np.clip(scalp[:len(me.vertices)], 0, 1).astype(np.float32))      # the shade of the roots under the hair
if MALE or GR.get("cut"):
    top_ = sm(ez + .028, ez + .085, z); LT, LS = GR.get("top", .0042), GR.get("sides", .0009); p, nn, w = scatter(scalp * ((.55 + .45 * top_) if MALE else (.9 + .1 * top_)), GR.get("density", 260)); tz = sm(ez + .028, ez + .085, p[:, 2]); ln = LS + (LT - LS) * tz; keep = w > rng.random(len(w)) * .5; p, nn, ln = p[keep], nn[keep], ln[keep]
    flow = unit(np.c_[p[:, 0] * 6, -np.ones(len(p)) * .7, -.5 * np.ones(len(p))]); flow -= nn * (flow * nn).sum(1)[:, None]; hairs("scalp_hairs", p - nn * .0002, nn * .75 + flow * .55 + rng.normal(0, .22, p.shape), ln * rng.uniform(.75, 1.15, len(p)), np.full(len(p), .000042), 0 * p, DARK, seg=5, rough=.5, coil=GR.get("coil", .00055), turns=GR.get("turns", 1.35))
# ---- a day's beard: strong on the lip and chin, fading up the jaw
if MALE and GR.get("stubble", 1):
    bd = C[:, 1] * (1 - Bq[:, 2]) * (z < ez - .03); p, nn, w = scatter(np.clip(bd, 0, 1) ** 1.1, 120); dn = np.array([0, -.15, -1.]) - nn * (nn @ np.array([0, -.15, -1.]))[:, None]; hairs("stubble", p - nn * .0002, nn * .8 + unit(dn) * .8 + rng.normal(0, .2, p.shape), GR.get("stubble_len", .0017) * rng.uniform(.5, 1.3, len(p)), np.full(len(p), .00005), 0 * p, DARK, seg=2)
save(DST)
