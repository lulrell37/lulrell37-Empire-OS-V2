# Stage 3: black patent platform pumps, built as smooth parametric surfaces around her posed feet.
# Her foot is measured in slices along its length (width, top, sole); the upper is a loft of rounded cross-sections
# through those measurements with an almond toe, cut along a pump topline that is part of the parametrisation (so the
# edge is an exact smooth curve). Platform, block heel and shank are lofted under the upper's own underside.
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
SRC = ARGV[0] if ARGV else "s2_posed"; DST = ARGV[1] if len(ARGV) > 1 else "s3_shoes"
load(SRC)
body = obj("body"); rig = obj("rig")
for m in body.modifiers:
    if m.type != 'ARMATURE': m.show_viewport = False
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
P = [body.matrix_world @ v.co for v in body.evaluated_get(dg).data.vertices]
names = {g.index: g.name for g in body.vertex_groups}
for m in body.modifiers: m.show_viewport = True

def patent():
    m = principled("patent", (0.003, 0.003, 0.0035), rough=0.22, **{"Coat Weight": 1.0, "Coat Roughness": 0.015, "Coat IOR": 1.45, "Specular IOR Level": 0.25})
    nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 14; nz.inputs["Detail"].default_value = 1.5
    bp = nt.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.015
    nt.links.new(nz.outputs["Fac"], bp.inputs["Height"]); nt.links.new(bp.outputs["Normal"], b.inputs["Coat Normal"])
    return m
PAT = patent()
LINING = principled("lining", (0.03, 0.025, 0.022), rough=0.7)

def smooth1d(a, k=2, it=3):
    for _ in range(it):
        a = [sum(a[max(0, i - k):i + k + 1]) / len(a[max(0, i - k):i + k + 1]) for i in range(len(a))]
    return a
def se(c, n):  # superellipse helper: sign(c)*|c|^(2/n)
    return math.copysign(abs(c) ** (2.0 / n), c)

def mesh_from(name, verts, faces, mat, sub=2):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    o = bpy.data.objects.new(name, me); link(o); o.data.materials.append(mat); smooth_shade(o)
    if sub:
        s = o.modifiers.new("sub", 'SUBSURF'); s.levels = 1; s.render_levels = sub
    return o

parts = []
for side, sx in (("L", 1), ("R", -1)):
    want = {f"foot.{side}"} | {n for n in names.values() if n.startswith("toe") and n.endswith("." + side)}
    fp = [P[v.index] for v in body.data.vertices if any(names.get(g.group) in want and g.weight > 0.3 for g in v.groups)]
    ankle = rig.matrix_world @ rig.pose.bones[f"foot.{side}"].head
    fp = [p for p in fp if p.z < ankle.z + 0.01]
    heel = max(fp, key=lambda p: p.y); tip = min(fp, key=lambda p: p.y)
    # frame: u = straight heel-back -> toe-tip direction projected flat-ish; the sole height is measured per slice
    cx = sum(p.x for p in fp) / len(fp)
    y0, y1 = heel.y, tip.y                     # y decreases toward the toe
    N = 34
    def bin_of(p): return (y0 - p.y) / (y0 - y1)
    bins = [[] for _ in range(N)]
    for p in fp:
        k = min(N - 1, max(0, int(bin_of(p) * N))); bins[k].append(p)
    W, T, S, C = [], [], [], []
    for b in bins:
        if len(b) < 4: W.append(None); T.append(None); S.append(None); C.append(None); continue
        xs = [p.x for p in b]; zs = [p.z for p in b]
        W.append(max(xs) - min(xs)); C.append((max(xs) + min(xs)) / 2); T.append(max(zs)); S.append(min(zs))
    def fill(a):
        idx = [i for i, v in enumerate(a) if v is not None]
        return [a[min(idx, key=lambda j: abs(j - i))] if a[i] is None else a[i] for i in range(len(a))]
    W, T, S, C = smooth1d(fill(W), 3, 4), smooth1d(fill(T), 4, 7), smooth1d(fill(S), 3, 4), smooth1d(fill(C), 3, 4)
    print("PROFILE", side, "sole z:", [round(s, 3) for s in S[::3]], "top z:", [round(t, 3) for t in T[::3]], "width:", [round(w, 3) for w in W[::3]])
    def at(a, t):   # profile value at t in [0,1]
        f = min(max(t, 0.0), 1.0) * (N - 1); i = int(f); j = min(i + 1, N - 1); r = f - i
        return a[i] * (1 - r) + a[j] * r
    EXT = 0.018 / (y0 - y1)          # almond toe extends 1.8 cm past her toes
    TB = -0.012 / (y0 - y1)          # the heel cup wraps 1.2 cm... behind the measured heel point is already the back
    CL = 0.0035                      # clearance around the foot
    # sections along t from slightly behind the heel to the toe tip
    ts = [-0.035 + (1 + EXT * 0.997 + 0.035) * (0.5 - 0.5 * math.cos(math.pi * i / 71)) * 0.75 + (1 + EXT * 0.997 + 0.035) * 0.25 * i / 71 for i in range(72)]      # closer together where the ends curve round
    M = 48                            # points around a full section
    def section(t):
        tt = min(max(t, 0.0), 1.0)
        w = at(W, tt) / 2 + CL; top = at(T, tt) + CL; sole = at(S, tt) - CL * 0.5; cxx = at(C, tt)
        # toe: one rounded almond from the ball of the foot to the tip, never her toes' own outline; its top is a low dome
        if tt > 0.62:
            f = min(1.0, (tt - 0.62) / 0.14); f = f * f * (3 - 2 * f); r = max(0.0, (t - 0.70) / (1.0 + EXT - 0.70)); k = max(0.0, 1 - r ** 2.5) ** (1 / 2.1)
            w = w * (1 - f) + (at(W, 0.70) / 2 + CL) * k * f; cxx = cxx * (1 - f) + (at(C, 0.70) * 0.45 + at(C, min(1.0, t)) * 0.55) * f
            top = min(top, sole + 0.046 - 0.004 * f); top = sole + (top - sole) * (1 - f + f * max(0.0, 1 - r ** 3.2) ** 0.5 * 0.96 + f * 0.04)
            sole += 0.004 * max(0.0, (t - 0.93) / (1.0 + EXT - 0.93)) ** 2
        # heel cup: round at the back like the heel itself, pinched in a little at its top
        if t < 0.16:
            r = min(1.0, (0.16 - t) / 0.195); w = max(0.0008, (at(W, 0.16) / 2 + CL) * max(0.0, 1 - r ** 2.3) ** (1 / 2.1))
        y = y0 - t * (y0 - y1)
        return cxx, y, w, sole, top
    def ring_pt(t, phi):            # phi: 0 at the sole centre, +-pi at the top centre
        cxx, y, w, sole, top = section(t)
        hc = (sole + top) / 2; hh = (top - sole) / 2
        x = cxx + w * se(math.sin(phi), 2.6) * sx
        ex = 3.2 - 1.1 * min(1.0, max(0.0, (t - 0.7) / 0.12)) * (1 if math.cos(phi) < 0 else 0)      # flat underneath, domed over the toes
        z = hc - hh * se(math.cos(phi), ex)
        pin = max(0.0, (z - sole - 0.03) / 0.036) * max(0.0, 1 - max(0.0, t) / 0.3)              # the cup closes in on her heel toward its top edge
        return V((cxx + (x - cxx) * (1 - 0.14 * min(1.0, pin)), y - 0.004 * min(1.0, pin) * max(0.0, 1 - max(0.0, t + 0.035) / 0.12), z))
    # topline: height above the sole the pump reaches, per t: counter at the back, low sides, then the vamp closes over the toes
    def top_h(t):
        u = min(1.0, max(0.0, (t + 0.01) / 0.46)); return 0.030 + 0.036 * (1 - u * u * (3 - 2 * u)) ** 1.25      # one sweeping curve from the back of the heel down to the side
    def phimax(t):
        cxx, y, w, sole, top = section(t)
        if t >= 0.7: return math.pi
        h = top_h(t)
        if h >= top - sole: return math.pi
        hc = (sole + top) / 2; hh = (top - sole) / 2
        c = (hc - (sole + h)) / hh            # solve hc - hh*se(cos) = sole+h
        c = max(-1.0, min(1.0, c))
        cosv = math.copysign(abs(c) ** (3.2 / 2.0), c)
        pm = math.acos(max(-1.0, min(1.0, cosv)))
        if t > 0.6:                           # vamp: the opening narrows into a rounded U over the toes
            r = min(1.0, (t - 0.6) / 0.1); pm = pm + (math.pi - pm) * (1 - math.cos(r * math.pi / 2)) ** 0.8
        return pm
    verts = []; faces = []; grid = []
    for t in ts:
        pm = phimax(t); row = []
        for j in range(M + 1):
            phi = -pm + 2 * pm * j / M
            row.append(len(verts)); verts.append(ring_pt(t, phi))
        grid.append(row)
    for i in range(len(ts) - 1):
        for j in range(M):
            faces.append((grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j]))
    # round toe cap: fan the last (closed) ring to a point just ahead of it
    last = grid[-1]; cen = sum((verts[k] for k in last), V()) / len(last)
    cxx, y, w, sole, top = section(ts[-1]); tipv = len(verts); verts.append(V((cen.x, y - 0.0035, cen.z - 0.001)))
    for j in range(M): faces.append((last[j + 1], last[j], tipv))
    up = mesh_from(f"shoe_upper_{side}", verts, faces, PAT, sub=2)
    cs = up.modifiers.new("relax", 'SMOOTH'); cs.factor = 0.5; cs.iterations = 3
    up.modifiers.move(1, 0)
    so = up.modifiers.new("thick", 'SOLIDIFY'); so.thickness = 0.0025; so.offset = 1.0; so.use_rim = True; so.use_even_offset = False
    up.data.materials.append(LINING); so.material_offset = 1; so.material_offset_rim = 0
    # weld the seam where phimax == pi (toe box closed rings duplicate the top point)
    act(up); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.remove_doubles(threshold=0.0004)
    bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    parts.append(up)
    # underside of the shoe along the length: the sole line the platform, shank and heel sit against
    def sole_at(t, f):   # point on the sole surface at lateral fraction f in [-1,1]
        cxx, y, w, sole, top = section(t)
        return V((cxx + sx * w * f * 1.0, y, sole + 0.0015))   # tucked up inside the upper: no gap
    def solid(name, t_a, t_b, ground_flare, n_t=18, n_x=10, ground=0.0, back_flat=False, front_round=True):
        """Loft a solid between the shoe's underside (t_a..t_b) and the ground."""
        vs = []; fs = []
        tsx = [t_a + (t_b - t_a) * i / (n_t - 1) for i in range(n_t)]
        fx = [-1 + 2 * k / (n_x - 1) for k in range(n_x)]
        top = [[len(vs) + k for k in range(n_x)] for _ in range(1)]
        topg = []
        for t in tsx:
            row = []
            for f in fx:
                row.append(len(vs)); vs.append(sole_at(t, f))
            topg.append(row)
        botg = []
        for t in tsx:
            row = []
            for f in fx:
                p = sole_at(t, f); cxx, y, w, s0, tp = section(t)
                q = V((cxx + (p.x - cxx) * ground_flare, p.y, ground))
                row.append(len(vs)); vs.append(q)
            botg.append(row)
        for i in range(n_t - 1):
            for k in range(n_x - 1):
                fs.append((topg[i][k], topg[i + 1][k], topg[i + 1][k + 1], topg[i][k + 1]))
                fs.append((botg[i][k], botg[i][k + 1], botg[i + 1][k + 1], botg[i + 1][k]))
        for i in range(n_t - 1):   # sides
            fs.append((topg[i][0], botg[i][0], botg[i + 1][0], topg[i + 1][0]))
            fs.append((topg[i][-1], topg[i + 1][-1], botg[i + 1][-1], botg[i][-1]))
        for k in range(n_x - 1):   # ends
            fs.append((topg[0][k], topg[0][k + 1], botg[0][k + 1], botg[0][k]))
            fs.append((topg[-1][k], botg[-1][k], botg[-1][k + 1], topg[-1][k + 1]))
        o = mesh_from(name, vs, fs, PAT, sub=0)
        act(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
        bv = o.modifiers.new("bevel", 'BEVEL'); bv.width = 0.005; bv.segments = 5; bv.limit_method = 'ANGLE'; bv.angle_limit = math.radians(35)
        ss = o.modifiers.new("sub", 'SUBSURF'); ss.levels = 1; ss.render_levels = 2
        return o
    def stack(name, rings):
        """A closed solid from rings of points, top to bottom, its two ends filled."""
        n = len(rings[0]); vs = [p for r in rings for p in r]; fs = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(len(rings) - 1) for k in range(n)]
        for i, r in ((0, rings[0]), (len(rings) - 1, rings[-1])):
            c = len(vs); vs.append(sum(r, V()) / n); fs += [(i * n + k, i * n + (k + 1) % n, c) for k in range(n)]
        o = mesh_from(name, vs, fs, PAT, sub=0); act(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT'); return o
    # platform: her shoe's own plan with a fully rounded toe and back, sides leaning in a touch to the floor, soft edges
    ta, tb = 0.47, 1.0 + EXT; K_ = 48; half_ = []
    for k in range(K_ + 1):
        t = ta + (tb - ta) * (0.5 - 0.5 * math.cos(math.pi * k / K_)); cxx, y, w, s0, tp = section(min(t, tb - 1e-4)); r = max(0.0, 1 - (t - ta) / 0.10); half_.append((cxx, y, w * max(0.0, 1 - r ** 2.6) ** (1 / 2.2), s0))
    plan = [(c, y, w_, z) for c, y, w_, z in half_] + [(c, y, -w_, z) for c, y, w_, z in half_[-2:0:-1]]; mid_ = (half_[0][1] + half_[-1][1]) / 2; zt = [p[3] + .003 for p in plan]
    def pring(g, f):            # g = how far it stands out past the upper, metres
        out_ = []
        for (c, y, w_, _), z in zip(plan, zt):
            v_ = (y - mid_) / abs(half_[0][1] - mid_); out_.append(V((c + w_ + math.copysign(g, w_) * min(1, abs(w_) / .012), y + g * max(-1, min(1, v_ ** 3)), z * f)))
        return out_
    parts.append(stack(f"shoe_platform_{side}", [pring(-.007, 1.16), pring(-.0015, 1.07), pring(.0018, 1.015), pring(.0032, .975), pring(.0038, .94), pring(.0036, .75), pring(.0028, .5), pring(.0016, .25), pring(.0008, .08), pring(-.0004, .025), pring(-.003, 0)]))
    # stiletto: fills the heel seat, narrows fast in a smooth curve to a slim stem, then a small top piece on the floor
    wh = section(0.14)[2]; cxh = section(0.08)[0]; Ly = y0 - y1; yb = y0 + 0.035 * Ly + .0015; rings = []
    for f in [0, .02, .05, .09, .14, .2, .27, .35, .44, .54, .65, .77, .88, .95, .985, 1.0]:
        k = math.exp(-(f / .17) ** 1.15); rw = .0058 + .0022 * (1 - f) + (wh * .97 - .0080) * k; rd = .0062 + .0030 * (1 - f) + (.0285 - .0092) * k      # as wide as the cup where it meets it, then one long taper
        if f == 1.0: rw *= .92; rd *= .92
        back = yb - .010 * (1 - k) * min(1, f * 1.6) - .004 * f; cy_ = back - rd; ring = []
        for q in range(40):
            a = 2 * math.pi * q / 40; px = cxh + rw * se(math.cos(a), 2.1); py = cy_ + rd * se(math.sin(a), 2.1); zt_ = at(S, (y0 - py) / Ly) + .005; ring.append(V((px, py, zt_ * (1 - f))))
        rings.append(ring)
    parts.append(stack(f"shoe_heel_{side}", rings))
    parts.append(solid(f"shoe_shank_{side}", 0.15, 0.66, 1.0, ground=None or 0.0, n_t=14) if False else None)
    # shank: thin sole plate under the arch
    vs = []; fs = []; nt_, nx_ = 16, 8
    for layer, dz in ((0, 0.001), (1, -0.0028)):
        for i in range(nt_):
            t = 0.12 + 0.56 * i / (nt_ - 1)
            for k in range(nx_):
                p = sole_at(t, (-1 + 2 * k / (nx_ - 1)) * .9); vs.append(p + V((0, 0, dz)))
    def vi(l, i, k): return l * nt_ * nx_ + i * nx_ + k
    for i in range(nt_ - 1):
        for k in range(nx_ - 1):
            fs.append((vi(0, i, k), vi(0, i, k + 1), vi(0, i + 1, k + 1), vi(0, i + 1, k)))
            fs.append((vi(1, i, k), vi(1, i + 1, k), vi(1, i + 1, k + 1), vi(1, i, k + 1)))
        fs.append((vi(0, i, 0), vi(0, i + 1, 0), vi(1, i + 1, 0), vi(1, i, 0)))
        fs.append((vi(0, i, nx_ - 1), vi(1, i, nx_ - 1), vi(1, i + 1, nx_ - 1), vi(0, i + 1, nx_ - 1)))
    sh = mesh_from(f"shoe_shank_{side}", vs, fs, PAT, sub=2); parts.append(sh)
parts = [p for p in parts if p]
save(DST)
