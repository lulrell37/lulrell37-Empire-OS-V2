# Clothes for anyone (CHAR=<id>), from the "wear" list in people/<id>.json: fitted dress, pointed collar, turned-back cuffs, sheer knee
# socks, strappy heels. Nothing here is drawn for one body: every piece is worked out from that person's own posed skin.
#   CHAR=atlas blender.sh -b --python wear.py -- s2_posed s3_wear
# A fitted garment = the body (plus a solid bridging the thighs under a skirt) fused in fine voxels, smoothed like cloth under tension
# (it spans hollows, never follows them), pushed back outside the skin, then cut at the neck, wrists and hem.
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
import numpy as np, time
from mathutils.bvhtree import BVHTree
SRC = ARGV[0] if ARGV else "s2_posed"; DST = ARGV[1] if len(ARGV) > 1 else "s3_wear"
load(SRC); T0 = time.time()
def say(*a): print(f"[{time.time()-T0:5.1f}s]", *a)
body = obj("body"); rig = obj("rig")
vis = [(m, m.show_viewport) for m in body.modifiers]
for m in body.modifiers:
    if m.type != 'ARMATURE': m.show_viewport = False
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
P = [body.matrix_world @ v.co for v in body.evaluated_get(dg).data.vertices]
for m, s in vis: m.show_viewport = s
names = {g.index: g.name for g in body.vertex_groups}; bgi = body.vertex_groups["body"].index
skin = [any(g.group == bgi and g.weight > 0.5 for g in v.groups) for v in body.data.vertices]
dom = [names.get(max(v.groups, key=lambda g: g.weight if (names.get(g.group) or "") in rig.data.bones else -1).group, "") if v.groups else "" for v in body.data.vertices]
F = [tuple(p.vertices) for p in body.data.polygons if all(skin[i] for i in p.vertices)]
def fine_skin():
    """Her skin rounded between its points: cloth laid on the bare polygons shows every one of them as a flat patch."""
    use = sorted({i for f in F for i in f}); ix = {v: k for k, v in enumerate(use)}; me = bpy.data.meshes.new("fine"); me.from_pydata([tuple(P[i]) for i in use], [], [tuple(ix[i] for i in f) for f in F])
    o = bpy.data.objects.new("fine", me); link(o); m = o.modifiers.new("s", 'SUBSURF'); m.levels = 2; bpy.context.view_layer.update(); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    t = BVHTree.FromPolygons([v.co.copy() for v in e.vertices], [tuple(q.vertices) for q in e.polygons]); bpy.data.objects.remove(o); return t
SKIN = fine_skin()
def bone(n, end="head"): return rig.matrix_world @ getattr(rig.pose.bones[n], end)
ARM = ("upperarm", "lowerarm", "wrist", "finger", "metacarpal", "shoulder", "clavicle")
torso = [p for p, d, s in zip(P, dom, skin) if s and not d.startswith(ARM)]
knee = (bone("lowerleg01.L") + bone("lowerleg01.R")) / 2
crotch = min(P[v.index].z for v in body.data.vertices if skin[v.index] and abs(v.co.x) < 1e-4 and P[v.index].z > knee.z)   # the body's own middle line: it holds however close the thighs are
say("knee", round(knee.z, 3), "crotch", round(crotch, 3))

def mesh_obj(name, verts, faces, mats=(), sub=0):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.update()
    o = bpy.data.objects.new(name, me); link(o); smooth_shade(o)
    for m in mats: me.materials.append(m)
    if sub: s = o.modifiers.new("sub", 'SUBSURF'); s.levels = 1; s.render_levels = sub
    return o
def hull(q):
    q = sorted(set((round(p.x, 5), round(p.y, 5)) for p in q)); cr = lambda o, a, b: (a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0])
    out = []
    for seq in (q, q[::-1]):
        h = []
        for p in seq:
            while len(h) >= 2 and cr(h[-2], h[-1], p) <= 0: h.pop()
            h.append(p)
        out += h[:-1]
    return out
def skirt_solid(z0, z1, n=96, hang=0.0):
    """The closed solid a tight skirt spans round both thighs, z0 (low) to z1."""
    zs = np.arange(z0, z1 + .001, .006); R = []
    for z in zs:
        h = hull([p for p in torso if abs(p.z - z) < .007]); c = (sum(p[0] for p in h) / len(h), sum(p[1] for p in h) / len(h)); ring = []
        for k in range(n):
            a = 2 * math.pi * k / n; d = (math.sin(a), -math.cos(a)); best = 0
            for i in range(len(h)):
                p1 = (h[i][0] - c[0], h[i][1] - c[1]); q = h[(i + 1) % len(h)]; e = (q[0] - h[i][0], q[1] - h[i][1]); den = d[0] * e[1] - d[1] * e[0]
                if abs(den) < 1e-12: continue
                t = (p1[0] * e[1] - p1[1] * e[0]) / den; u = (p1[0] * d[1] - p1[1] * d[0]) / den
                if t > 0 and -1e-6 <= u <= 1 + 1e-6: best = max(best, t)
            ring.append((c[0] + d[0] * best, c[1] + d[1] * best, z))
        R.append(ring)
    if hang:                                                 # cloth hangs from what is above it instead of tucking in under it (`hang` = how fast it may come back in, metres per metre)
        for i in range(len(zs) - 2, -1, -1):
            cx, cy_ = sum(p[0] for p in R[i]) / n, sum(p[1] for p in R[i]) / n; ux, uy = sum(p[0] for p in R[i + 1]) / n, sum(p[1] for p in R[i + 1]) / n
            for k in range(n):
                a = 2 * math.pi * k / n; d = (math.sin(a), -math.cos(a)); up = (R[i + 1][k][0] - cx) * d[0] + (R[i + 1][k][1] - cy_) * d[1]; me_ = (R[i][k][0] - cx) * d[0] + (R[i][k][1] - cy_) * d[1]; r = max(me_, up - hang * .006)
                R[i][k] = (cx + d[0] * r, cy_ + d[1] * r, zs[i])
    V_ = [p for r in R for p in r]; f = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(len(zs) - 1) for k in range(n)]
    f += [tuple(range(n))[::-1], tuple((len(zs) - 1) * n + k for k in range(n))]; return V_, f

def soft_skin(zones, it=45):
    """The skin as a stretched dress meets it: the chest rounded off, so cloth lies over it smoothly."""
    X = np.array([tuple(p) for p in P]); w = np.array([1.0 if s and d.startswith(zones) else 0.0 for d, s in zip(dom, skin)])
    E = np.array(sorted({tuple(sorted((f[i], f[(i + 1) % len(f)]))) for f in F for i in range(len(f))})); deg = np.maximum(np.bincount(E.ravel(), minlength=len(X)), 1)
    def avg(Y):
        S = np.zeros_like(Y); np.add.at(S, E[:, 0], Y[E[:, 1]]); np.add.at(S, E[:, 1], Y[E[:, 0]]); return S / (deg[:, None] if Y.ndim > 1 else deg)
    for _ in range(4): w = w * .5 + avg(w) * .5
    for _ in range(it): X = X + (avg(X) - X) * .6 * w[:, None]
    return BVHTree.FromPolygons([V(p) for p in X], F)
def shell(name, region, extra=None, ease=.004, voxel=.005, tension=30, over=None, over_ease=.007, skip=("finger", "metacarpal"), always=()):
    """One smooth closed surface round the body region, `ease` off the skin."""
    keep = [f for f in F if all((region(P[i]) or (always and dom[i].startswith(always))) and not dom[i].startswith(skip) for i in f)]; use = sorted({i for f in keep for i in f}); ix = {v: k for k, v in enumerate(use)}
    vs = [P[i] for i in use]; fs = [tuple(ix[i] for i in f) for f in keep]
    # close the cut ends, so the voxels have an inside
    bm = bmesh.new(); me = bpy.data.meshes.new("tmp"); me.from_pydata([tuple(v) for v in vs], [], fs); bm.from_mesh(me)
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=0)
    if extra:
        b0 = [bm.verts.new(v) for v in extra[0]]
        for f in extra[1]: bm.faces.new([b0[i] for i in f])
    bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); link(o); act(o)
    r = o.modifiers.new("vox", 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel; r.adaptivity = 0
    bpy.ops.object.modifier_apply(modifier="vox"); me = o.data
    X = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", X); X = X.reshape(-1, 3)
    E = np.empty(len(me.edges) * 2, int); me.edges.foreach_get("vertices", E); E = E.reshape(-1, 2); deg = np.bincount(E.ravel(), minlength=len(X))[:, None]
    def relax(X, k):
        for _ in range(k):
            S = np.zeros_like(X); np.add.at(S, E[:, 0], X[E[:, 1]]); np.add.at(S, E[:, 1], X[E[:, 0]]); X = X * .4 + S / np.maximum(deg, 1) * .6
        return X
    def out(X, e):
        for i in range(len(X)):
            loc, n, fi, d = SKIN.find_nearest(V(X[i]), .06)
            if loc is None: continue
            s = (V(X[i]) - loc).dot(n)
            if s < e: X[i] = np.array(loc + n * e)
            if over:
                loc, n, fi, d = over.find_nearest(V(X[i]), .06)
                if loc is not None and (V(X[i]) - loc).dot(n) < over_ease: X[i] = np.array(loc + n * over_ease)
        return X
    for k in range(4): X = out(relax(X, tension // 4 if k < 3 else 3), ease)
    X = out(relax(X, 2), ease * .85); say(name, "shell", len(X))
    me.vertices.foreach_set("co", X.ravel()); me.update(); return o
def cut(o, co, no, near=None, keep_side=-1):
    """Cut the surface with a plane (no points at what goes), only where near(p) is true; the cut edge is exact."""
    bm = bmesh.new(); bm.from_mesh(o.data); co, no = V(co), V(no).normalized()
    vs = [v for v in bm.verts if near is None or near(v.co)]; s = set(vs)
    es = [e for e in bm.edges if e.verts[0] in s and e.verts[1] in s]; fs = [f for f in bm.faces if all(v in s for v in f.verts)]
    bmesh.ops.bisect_plane(bm, geom=vs + es + fs, plane_co=co, plane_no=no, clear_outer=True)
    bm.to_mesh(o.data); bm.free()
def biggest(o):
    bm = bmesh.new(); bm.from_mesh(o.data); left = set(bm.verts); parts = []
    while left:
        st = [left.pop()]; g = [st[0]]
        while st:
            for e in st.pop().link_edges:
                for w in e.verts:
                    if w in left: left.remove(w); st.append(w); g.append(w)
        parts.append(g)
    parts.sort(key=len, reverse=True)
    for g in parts[1:]: bmesh.ops.delete(bm, geom=g, context='VERTS')
    bm.to_mesh(o.data); bm.free()
def loops(o):
    """The open edges of a surface as ordered closed lists of points, longest first."""
    bm = bmesh.new(); bm.from_mesh(o.data); nx = {}
    for e in bm.edges:
        if e.is_boundary:
            a, b = e.verts; nx.setdefault(a.index, []).append(b.index); nx.setdefault(b.index, []).append(a.index)
    co = {v.index: v.co.copy() for v in bm.verts}; bm.free(); seen = set(); out = []
    for s in nx:
        if s in seen: continue
        L = [s]; seen.add(s); c = s
        while True:
            n = next((k for k in nx[c] if k not in seen), None)
            if n is None: break
            L.append(n); seen.add(n); c = n
        out.append([co[i] for i in L])
    return sorted(out, key=len, reverse=True)
def resample(L, n, closed=True):
    Q = [V(p) for p in L] + ([V(L[0])] if closed else []); D = [0]
    for a, b in zip(Q, Q[1:]): D.append(D[-1] + (b - a).length)
    out = []; j = 0
    for k in range(n):
        t = D[-1] * k / (n if closed else n - 1)
        while j < len(D) - 2 and D[j + 1] < t: j += 1
        out.append(Q[j].lerp(Q[j + 1], (t - D[j]) / max(1e-9, D[j + 1] - D[j])))
    return out
def smooth_loop(L, it=6):
    for _ in range(it): L = [(L[i - 1] + L[i] * 2 + L[(i + 1) % len(L)]) / 4 for i in range(len(L))]
    return L
def thick(o, t, sub=1):
    """Cloth with a thickness. The cut-out pieces are mostly triangles, and smoothing triangles after doubling them took 4+ GB for
    A.R.A.'s shirt and shoes alone (it took the whole machine down, 2026-12-18): so they are paired into quads first (no point
    moves) and the single sheet is smoothed BEFORE it gets its thickness. Same surface, about a tenth of the memory."""
    if sum(len(p.vertices) == 3 for p in o.data.polygons) > 200:
        bm = bmesh.new(); bm.from_mesh(o.data)
        bmesh.ops.join_triangles(bm, faces=[f for f in bm.faces if len(f.verts) == 3], angle_face_threshold=math.radians(40), angle_shape_threshold=math.radians(80))
        bm.to_mesh(o.data); bm.free(); o.data.update()
    if sub: q = o.modifiers.new("sub", 'SUBSURF'); q.levels = 0; q.render_levels = sub
    s = o.modifiers.new("thick", 'SOLIDIFY'); s.thickness = t; s.offset = 1; s.use_rim = True; s.use_even_offset = False
def fabric(name, col, rough=.85, weave=1400, sheen=.25, bump=.1):
    m = principled(name, col, rough=rough, **{"Sheen Weight": sheen, "Sheen Roughness": .5, "Specular IOR Level": .12 if sheen < .03 else .25}); nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord"); w1 = nt.nodes.new("ShaderNodeTexWave"); w2 = nt.nodes.new("ShaderNodeTexWave"); w2.bands_direction = 'Z'
    for w in (w1, w2): w.inputs["Scale"].default_value = weave / 6.3; nt.links.new(tc.outputs["Object"], w.inputs["Vector"])
    ad = nt.nodes.new("ShaderNodeMath"); ad.operation = 'ADD'; nt.links.new(w1.outputs["Fac"], ad.inputs[0]); nt.links.new(w2.outputs["Fac"], ad.inputs[1])
    bp = nt.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = bump; bp.inputs["Distance"].default_value = .0003
    nt.links.new(ad.outputs[0], bp.inputs["Height"]); nt.links.new(bp.outputs["Normal"], b.inputs["Normal"]); return m
GARMENT = {}   # kind -> object, for the pieces that sit on another one

# ------------------------------------------------------------------ pieces
def wrist(sx):
    s = "L" if sx > 0 else "R"; a = bone(f"lowerarm01.{s}"); w = bone(f"wrist.{s}"); return a, w, (w - a).normalized()
def wear_dress(w):
    hem = crotch - w.get("hem", .16) * (crotch - knee.z)
    nb = bone("neck01"); chest = bone("spine01", "tail") if "spine01" in rig.pose.bones else nb
    def region(p): return p.z > hem - .03 and p.z < nb.z + .06
    o = shell("dress", region, skirt_solid(hem - .025, crotch + .09), ease=w.get("ease", .004), tension=w.get("tension", 36),
              over=soft_skin(("breast", "spine01", "spine02", "spine03")) if w.get("soft_chest") else None, over_ease=.0075)
    # folds: short sideways pulls where the dress stretches at the hip and waist, creases inside the elbows (millimetres, soft)
    me = o.data; hz = crotch + .05; wz = hz + .2
    noise = mathutils.noise
    for v, n in [(v, v.normal.copy()) for v in me.vertices]:
        p = v.co; side = min(1, abs(p.x) / .12)
        def bell(z, s): return math.exp(-((p.z - z) / s) ** 2)
        wob = noise.noise(V((p.x * 5, p.y * 5, p.z * 3))) * 2.2
        amp = .0024 * bell(hz - .02, .075) * (.25 + .75 * side) + .0013 * bell(wz, .05) * side
        fold = math.sin(p.z * 165 + wob * 2.4 + abs(p.x) * 16) * max(0, .35 + noise.noise(p * 9))
        d = amp * fold
        for sx in (1, -1):
            s = "L" if sx > 0 else "R"; e = bone(f"lowerarm01.{s}"); q = (p - e).length
            if q < .085: ax = (bone(f"wrist.{s}") - e).normalized(); d += .0022 * (1 - q / .085) * math.sin((p - e).dot(ax) * 260 + wob) * (.5 + .5 * (1 if p.y < e.y else .35))
        v.co = p + n * d
    me.update()
    cut(o, (0, 0, hem), (0, 0, -1))
    up = (bone("head") - nb).normalized(); front = V((0, -1, 0)); nk = nb + up * w.get("neck", .012)
    cut(o, nk, (up + front * -.0).normalized() + V((0, .28, 0)), near=lambda p: abs(p.x) < .085 and p.z > nb.z - .07)
    for sx in (1, -1):
        a, c, d = wrist(sx); cut(o, c - d * .012, d, near=lambda p: p.x * sx > .12 and (p - c).length < .085)
    biggest(o); o.data.materials.append(fabric("dress_knit", w["color"], rough=.9, sheen=.015, bump=.05)); thick(o, .0014); smooth_shade(o); GARMENT["dress"] = o
    L = loops(o); say("dress openings", [(len(l), [round(c, 2) for c in sum(l, V()) / len(l)]) for l in L]); 
def on(surface):
    me = surface.data; return BVHTree.FromPolygons([v.co.copy() for v in me.vertices], [tuple(p.vertices) for p in me.polygons])
def wear_collar(w):
    d = GARMENT["dress"]; tree = on(d); nb = bone("neck01")
    L = min(loops(d), key=lambda l: (sum(l, V()) / len(l) - (nb + V((0, 0, .03)))).length); c = sum(L, V()) / len(L)
    ang = lambda p: math.atan2(p.x - c.x, -(p.y - c.y))      # 0 = front, + = her left
    L = smooth_loop(resample(L, 240), 10); mat = fabric("collar_cotton", w["color"], rough=.75, sheen=.05, bump=.06)
    out = []
    for sx in (1, -1):
        side = sorted([p for p in L if ang(p) * sx >= -.001], key=lambda p: abs(ang(p))); side = resample(side, 64, closed=False); side[0].x = sx * .0015; side[-1].x = 0
        rows = []; N = 22
        for k, p0 in enumerate(side):
            a = abs(ang(p0)); t = k / 63
            pt = w.get("point", .092); bk = w.get("back", .05); ln = bk + (pt - bk) * math.exp(-(t / .2) ** 1.6)
            az = sx * (a * .8 + .46 * math.exp(-(t / .3) ** 2)); dirh = V((math.sin(az), -math.cos(az), 0))
            p = p0.copy(); row = [p0 + V((0, 0, .004)) - dirh * .001]
            stand = p0 + dirh * .004 + V((0, 0, .006)); row.append(stand); p = stand
            for s in range(1, N - 1):
                st = ln / (N - 2); loc, n, fi, dist = tree.find_nearest(p)
                g = dirh * .55 + V((0, 0, -1)); tan = (g - n * g.dot(n)).normalized(); q = p + tan * st
                loc, n, fi, dist = tree.find_nearest(q); off = .0032 + .004 * math.exp(-s / 3); side_ = (q - loc).dot(n)
                p = loc + n * off if dist < .03 else q; row.append(p.copy())
            rows.append(row)
        for _ in range(3):
            rows = [[(rows[max(i - 1, 0)][j] + rows[i][j] * 2 + rows[min(i + 1, 63)][j]) / 4 if 0 < i < 63 else rows[i][j] for j in range(N)] for i in range(64)]
        vs = [p for r in rows for p in r]; fs = [(i * N + j, i * N + j + 1, (i + 1) * N + j + 1, (i + 1) * N + j) for i in range(63) for j in range(N - 1)]
        if sx < 0: fs = [f[::-1] for f in fs]
        o = mesh_obj("collar_" + ("L" if sx > 0 else "R"), vs, fs, [mat]); bm = bmesh.new(); bm.from_mesh(o.data)
        up = sum((f.normal.z for f in bm.faces)); 
        if up < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.to_mesh(o.data); bm.free(); thick(o, .0013); out.append(o)
    GARMENT["collar"] = out; say("collar")
def wear_cuffs(w):
    mat = fabric("cuff_cotton", w["color"], rough=.75, sheen=.05, bump=.06); d = GARMENT["dress"]; tree = on(d); ln = w.get("length", .078)
    for sx in (1, -1):
        a, c, ax = wrist(sx); u = ax.cross(V((0, 1, 0))).normalized(); v = ax.cross(u).normalized(); vs = []; n, N = 72, 14; base = c - ax * (.012 + ln * .78)
        R0 = []
        for j in range(N):                         # widest reach of sleeve or skin along each ray, then a smooth flare toward the hand
            q = base + ax * ln * j / (N - 1); row = []
            for k in range(n):
                th = 2 * math.pi * k / n; dr = u * math.cos(th) + v * math.sin(th); r = 0
                for T in (tree, SKIN):
                    h = T.ray_cast(q + dr * .12, -dr, .12)
                    if h[0] is not None: r = max(r, (h[0] - q).length)
                row.append(min(r, .06))
            R0.append(row)
        for j in range(N):
            f = j / (N - 1); m = sum(R0[j]) / n
            for k in range(n):
                th = 2 * math.pi * k / n; r = max(R0[j][k] * .4 + m * .6, R0[j][k]) + .0035 + .0075 * f ** 1.5
                gap = .02 * f ** 2 * math.exp(-((((th - 2.2 * sx + math.pi) % (2 * math.pi)) - math.pi) / .5) ** 2)   # the open edge of a turned-back cuff
                vs.append(base + ax * (ln * f) + (u * math.cos(th) + v * math.sin(th)) * (r + gap * .35))
        fs = [(j * n + k, j * n + (k + 1) % n, (j + 1) * n + (k + 1) % n, (j + 1) * n + k) for j in range(N - 1) for k in range(n)]
        o = mesh_obj("cuff_" + ("L" if sx > 0 else "R"), vs, fs, [mat]); bm = bmesh.new(); bm.from_mesh(o.data); ce = base + ax * ln / 2
        if sum((f.calc_center_median() - ce).dot(f.normal) for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.to_mesh(o.data); bm.free(); thick(o, .0016)
    say("cuffs")
def wear_knee_socks(w):
    top = knee.z + w.get("top", -.05); band = w.get("band", .032)
    m = bpy.data.materials.new("sheer_nylon"); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*w["color"], 1); b.inputs["Roughness"].default_value = .45; b.inputs["Sheen Weight"].default_value = .3
    lw = nt.nodes.new("ShaderNodeLayerWeight"); lw.inputs["Blend"].default_value = .35; mr = nt.nodes.new("ShaderNodeMapRange"); mr.inputs[3].default_value = w.get("denier", .62); mr.inputs[4].default_value = .97
    nt.links.new(lw.outputs["Facing"], mr.inputs[0]); nt.links.new(mr.outputs[0], b.inputs["Alpha"])
    solid = fabric("sock_band", w["color"], rough=.8)
    for sx in (1, -1):
        o = shell("sock_" + ("L" if sx > 0 else "R"), lambda p: p.x * sx > 0 and p.z < top + .03, ease=w.get("ease", .0016), voxel=.003, tension=20)
        cut(o, (0, 0, top), (0, 0, 1)); biggest(o); o.data.materials.append(m); o.data.materials.append(solid)
        cut_z = top - band
        for p in o.data.polygons: p.material_index = 1 if p.center.z > cut_z else 0
        for v in o.data.vertices:
            if v.co.z > cut_z: v.co += v.normal * .0012
        smooth_shade(o); GARMENT["sock_" + ("L" if sx > 0 else "R")] = o
    say("socks")
def wear_strappy_heels(w):
    mat = principled("strap_leather", w["color"], rough=.28, **{"Coat Weight": .5, "Coat Roughness": .12}); sole_m = principled("sole", (.02, .017, .015), rough=.6)
    metal = principled("buckle", (.8, .78, .74), rough=.2, Metallic=1.0)
    for side, sx in (("L", 1), ("R", -1)):
        skn = GARMENT.get("sock_" + side); ank = bone(f"foot.{side}")
        pts = [v.co.copy() for v in skn.data.vertices if v.co.z < ank.z + .03] if skn else [p for p, s in zip(P, skin) if s and p.x * sx > 0 and p.z < ank.z + .03]
        fs_ = [tuple(p.vertices) for p in skn.data.polygons] if skn else F; tree = BVHTree.FromPolygons([v.co.copy() for v in skn.data.vertices] if skn else P, fs_)
        heel = max(pts, key=lambda p: p.y); toe = min(pts, key=lambda p: p.y); ln = heel.y - toe.y; n = 40; prof = []
        for i in range(n):
            t = i / (n - 1); y = heel.y - t * ln; s = [p for p in pts if abs(p.y - y) < .006]; zlow = min(p.z for p in s); low = [p for p in s if p.z < zlow + .03]
            prof.append([min(p.x for p in low), max(p.x for p in low), zlow])
        prof = np.array(prof)
        for _ in range(5): prof[1:-1] = (prof[:-2] + prof[1:-1] * 2 + prof[2:]) / 4
        # insole + outsole: a thin plate under the whole foot, rounded at heel and toe
        vs = []; K = 12
        for layer, dz in (((0, -.0026), (1, -.0085)) if w.get("pump") else ((0, -.0006), (1, -.0075))):
            for i in range(n):
                t = .5 - .5 * math.cos(math.pi * i / (n - 1)); q0, q1, q2 = (np.interp(t * (n - 1), np.arange(n), prof[:, c]) for c in range(3)); e = min(1, math.sqrt(max(0, 1 - max(0, (t - .8) / .205) ** 2))) * min(1, math.sqrt(max(0.0, 1 - max(0, (.1 - t) / .105) ** 2)))
                cx = (q0 + q1) / 2; hw = (q1 - q0) / 2 * (.96 + .06 * min(1, max(0, (t - .6) / .15))) * max(.06, e)
                z = q2 + dz
                for k in range(K): f = -1 + 2 * k / (K - 1); vs.append((cx + hw * f, heel.y + .006 - t * (ln + (.024 if w.get("pump") else .014)), max(z, .0005 if layer else .004)))
        I = lambda l, i, k: l * n * K + i * K + k; fs = []
        for i in range(n - 1):
            for k in range(K - 1): fs += [(I(0, i, k), I(0, i, k + 1), I(0, i + 1, k + 1), I(0, i + 1, k)), (I(1, i, k), I(1, i + 1, k), I(1, i + 1, k + 1), I(1, i, k + 1))]
            fs += [(I(0, i, 0), I(0, i + 1, 0), I(1, i + 1, 0), I(1, i, 0)), (I(0, i, K - 1), I(1, i, K - 1), I(1, i + 1, K - 1), I(0, i + 1, K - 1))]
        for k in range(K - 1): fs += [(I(0, 0, k), I(1, 0, k), I(1, 0, k + 1), I(0, 0, k + 1)), (I(0, n - 1, k), I(0, n - 1, k + 1), I(1, n - 1, k + 1), I(1, n - 1, k))]
        o = mesh_obj(f"shoe_sole_{side}", vs, fs, [mat]); act(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
        bv = o.modifiers.new("bevel", 'BEVEL'); bv.width = .0016; bv.segments = 3; bv.limit_method = 'ANGLE'
        # the heel: wide under the seat, curving into a slim stem, a small foot at the floor
        hi = int(.085 * n); cx = (prof[hi, 0] + prof[hi, 1]) / 2; zt = prof[hi, 2] - .005; cy = heel.y - .085 * ln + .002; rows = []; m_ = 28; H = 18; hw = (prof[hi, 1] - prof[hi, 0]) / 2
        for j in range(H):
            f = j / (H - 1); z = zt * (1 - f); r = .0052 + (hw * .82 - .0052) * (1 - f) ** 3.2 + .0012 * max(0, (f - .93) / .07); dy = .012 * f - .010 * (1 - f) ** 2
            for k in range(m_):
                th = 2 * math.pi * k / m_; s_, c_ = math.sin(th), math.cos(th); yy = c_ * r * (1.0 if c_ > 0 else .75); slope = (prof[hi, 2] - prof[min(n - 1, hi + 4), 2]) / (4 * ln / n)
                rows.append((cx + s_ * r, cy + dy + yy, max(0, z + (yy * slope * .9 if f < .3 else 0) * (1 - f / .3 if f < .3 else 0))))
        fs = [(j * m_ + k, j * m_ + (k + 1) % m_, (j + 1) * m_ + (k + 1) % m_, (j + 1) * m_ + k) for j in range(H - 1) for k in range(m_)] + [tuple((H - 1) * m_ + k for k in range(m_)), tuple(range(m_))[::-1]]
        h = mesh_obj(f"shoe_heel_{side}", rows, fs, [mat]); act(h); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
        if w.get("pump"): pump_upper(side, sx, pts, prof, heel, ln, n, mat, ank); continue
        # straps: a flat band laid on the foot where a plane crosses it
        def strap(nm, co, no, wid, buckle=False, under=True):
            co, no = V(co), V(no).normalized(); u = no.cross(V((1, 0, 0))).normalized(); v_ = no.cross(u).normalized(); N = 90; R = []
            for k in range(N):
                th = 2 * math.pi * k / N; dr = u * math.cos(th) + v_ * math.sin(th); hit = tree.ray_cast(co + dr * .14, -dr, .14); R.append((hit[0] - co).length if hit[0] is not None else None)
            ok = [r for r in R if r]; R = [r or sum(ok) / len(ok) for r in R]
            for _ in range(4): R = [max(R[i], (R[i - 1] + R[i] + R[(i + 1) % N]) / 3) for i in range(N)]
            for _ in range(3): R = [(R[i - 1] + 2 * R[i] + R[(i + 1) % N]) / 4 for i in range(N)]
            vs = []; W = 5
            for k in range(N):
                th = 2 * math.pi * k / N; dr = u * math.cos(th) + v_ * math.sin(th); p = co + dr * (R[k] + .0011)
                for j in range(W):
                    q = p + no * wid * (j / (W - 1) - .5); loc, nn, fi, dd = tree.find_nearest(q); q = loc + nn * .0012 if dd < .012 else q; vs.append(q)
            fs = [(k * W + j, k * W + j + 1, ((k + 1) % N) * W + j + 1, ((k + 1) % N) * W + j) for k in range(N) for j in range(W - 1)]
            s = mesh_obj(f"shoe_{nm}_{side}", vs, fs, [mat]); bm = bmesh.new(); bm.from_mesh(s.data)
            if sum((f.calc_center_median() - co).dot(f.normal) for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
            bm.to_mesh(s.data); bm.free(); thick(s, .0021, 2)
            if buckle:
                k = max(range(N), key=lambda k: vs[k * W + 2].x * sx); p = vs[k * W + 2]; nn = (p - co).normalized(); tg = (vs[((k + 1) % N) * W + 2] - vs[(k - 1) * W + 2]).normalized()
                Q = []; a, b_ = wid * .78, wid * .62
                for i in range(28):
                    th = 2 * math.pi * i / 28; e = lambda c: math.copysign(abs(c) ** .5, c); ctr = p + nn * .0034 + tg * e(math.cos(th)) * b_ + no * e(math.sin(th)) * a; rad = (tg * math.cos(th) + no * math.sin(th))
                    for j in range(8): ph = 2 * math.pi * j / 8; Q.append(ctr + (rad * math.cos(ph) + nn * math.sin(ph)) * .0009)
                mesh_obj(f"shoe_buckle_{side}", Q, [(i * 8 + j, i * 8 + (j + 1) % 8, ((i + 1) % 28) * 8 + (j + 1) % 8, ((i + 1) % 28) * 8 + j) for i in range(28) for j in range(8)], [metal])
        ball = V(((prof[int(.72 * n), 0] + prof[int(.72 * n), 1]) / 2, heel.y - .74 * ln, prof[int(.74 * n), 2] + .018))
        strap("ankle", ank + V((0, .004, .028)), (0, -.22, 1), .0085, buckle=True)
        strap("toe_a", ball, (.42 * sx, 1, .55), .011); strap("toe_b", ball + V((0, .004, .001)), (-.42 * sx, 1, .55), .011)
    say("heels")
# ------------------------------------------------------------------ button-up shirt, short fitted skirt, pumps (A.R.A., 2026-12-18)
def clip(o, g):
    """Cut a surface where g(point) goes above 0; the new edge follows g = 0 exactly, however it curves."""
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.triangulate(bm, faces=bm.faces); bm.verts.index_update(); C = [v.co.copy() for v in bm.verts]; G = [g(c) for c in C]; T = [[v.index for v in f.verts] for f in bm.faces]; bm.free()
    vs, ix, fs = [], {}, []
    def vert(k):
        if k not in ix:
            if isinstance(k, tuple): a, b = k; t = G[a] / (G[a] - G[b]); q = C[a].lerp(C[b], min(.98, max(.02, t)))
            else: q = C[k]
            ix[k] = len(vs); vs.append(q)
        return ix[k]
    for t in T:
        out = []
        for a, b in zip(t, t[1:] + t[:1]):
            if G[a] <= 0: out.append(vert(a))
            if (G[a] <= 0) != (G[b] <= 0): out.append(vert((min(a, b), max(a, b))))
        if len(out) >= 3: fs.append(tuple(out))
    me = bpy.data.meshes.new(o.name); me.from_pydata([tuple(v) for v in vs], [], fs); me.update(); o.data = me
def natural_waist():
    zs = np.arange(crotch + .08, bone("neck01").z - .12, .005); w = []
    for z in zs: q = [p.x for p in torso if abs(p.z - z) < .006]; w.append(max(q) - min(q) if q else 9)
    return float(zs[int(np.argmin(w))])
def seam(o, co_, no, near, depth=.0011):
    """A stitched seam: the cloth dips along the line where a plane crosses it."""
    bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update(); co_, no = V(co_), V(no).normalized(); ok = {v for v in bm.verts if near(v.co)}
    r = bmesh.ops.bisect_plane(bm, geom=list(ok) + [e for e in bm.edges if e.verts[0] in ok and e.verts[1] in ok] + [f for f in bm.faces if all(v in ok for v in f.verts)], plane_co=co_, plane_no=no)
    bm.normal_update()
    for v, q in [(v, v.co - v.normal * depth) for v in r["geom_cut"] if isinstance(v, bmesh.types.BMVert)]: v.co = q
    bm.to_mesh(o.data); bm.free()
nse = mathutils.noise.noise
def wear_shirt(w):
    waist = natural_waist() if "waist" not in w else crotch + w["waist"]; GARMENT["waist"] = waist; nb = bone("neck01"); brs = [p for p, d, s in zip(P, dom, skin) if s and d.startswith("breast")]; apex = min(brs, key=lambda p: p.y); say("waist", round(waist, 3), "apex", round(apex.z, 3), "crotch", round(crotch, 3))
    bot = waist - .035
    o = shell("shirt", lambda p: p.z > bot - .03 and p.z < nb.z + .07, skirt_solid(waist - .03, apex.z + .035, hang=.62), ease=w.get("ease", .0085), tension=w.get("tension", 40), over=soft_skin(("breast", "spine01", "spine02", "spine03")), over_ease=.0105, voxel=.0048, always=("upperarm", "lowerarm", "wrist"))   # the sleeves go on past the waist
    me = o.data; T = on(o); els = {sx: (bone("lowerarm01." + ("L" if sx > 0 else "R")), (bone("wrist." + ("L" if sx > 0 else "R")) - bone("lowerarm01." + ("L" if sx > 0 else "R"))).normalized()) for sx in (1, -1)}
    ctr = lambda z: (lambda q: (sum(p.x for p in q) / len(q), sum(p.y for p in q) / len(q)))([p for p in torso if abs(p.z - z) < .01] or [nb])
    cwx, cwy = ctr(waist)
    for v, n in [(v, v.normal.copy()) for v in me.vertices]:
        p = v.co.copy(); arm = min(1, max(0, (abs(p.x) - abs(els[1][0].x) * .72) / .03)); d = 0.0
        if p.z < apex.z + .02 and arm < .5:                  # full just above the waistband, drawn in to it, small gathers where it is tucked
            h = p.z - waist; blouse = math.exp(-((h - .035) / .032) ** 2); an = math.atan2(p.x - cwx, -(p.y - cwy)); g = nse(V((an * 7, h * 9, 3.1))) * .6 + nse(V((an * 15, h * 14, 7.7))) * .4
            d += .0085 * blouse + .0042 * g * math.exp(-max(0, h) / .07) * (1 if h > 0 else 0)
            if h < .012: k = min(1, (.012 - h) / .014); loc, nn, fi, dd = SKIN.find_nearest(p); d = d * (1 - k) + k * (.0032 - (p - loc).dot(nn)) if loc is not None else d
        # drag lines: from the chest to the side seam, across the upper back, and soft dents everywhere cotton has them
        q = V((p.x * 6, p.y * 6, p.z * 9)); d += .0016 * nse(q) + .0009 * nse(q * 2.3 + V((4, 1, 9)))
        u = p.z * .86 - abs(p.x) * .9; d += w.get("drag", .0017) * math.sin(u * 150 + nse(p * 7) * 5) * max(0, .25 + nse(p * 5 + V((9, 2, 4)))) * math.exp(-((p.z - (apex.z - .03)) / .075) ** 2) * min(1, abs(p.x) / .07) * (1 - arm)
        if arm > 0:                                          # sleeves: looser, rings of folds at the elbow and above the cuff
            sx = 1 if p.x > 0 else -1; e, ax = els[sx]; t = (p - e).dot(ax); wl = (bone("wrist." + ("L" if sx > 0 else "R")) - e).length; fold = math.sin(t * 190 + nse(p * 11 + V((sx, 0, 0))) * 5.5) * (.45 + nse(p * 8 + V((2, 7, 1))))
            d += arm * (.0035 + w.get("sleeve_fold", .0042) * fold * (math.exp(-(t / .06) ** 2) + .75 * math.exp(-((t - wl + .075) / .045) ** 2) + .18) + .0045 * math.exp(-((t - wl + .085) / .035) ** 2))
        v.co = p + n * d
    X = np.array([v.co[:] for v in me.vertices]); E = np.array([e.vertices[:] for e in me.edges]); dg_ = np.maximum(np.bincount(E.ravel(), minlength=len(X)), 1)[:, None]
    for _ in range(2): S = np.zeros_like(X); np.add.at(S, E[:, 0], X[E[:, 1]]); np.add.at(S, E[:, 1], X[E[:, 0]]); X = X * .55 + S / dg_ * .45
    for i, x in enumerate(X):                                # never inside her
        loc, nn, fi, dd = SKIN.find_nearest(V(x), .03)
        if loc is not None and (V(x) - loc).dot(nn) < .0028: X[i] = np.array(loc + nn * .0028)
    me.vertices.foreach_set("co", X.ravel()); me.update()
    a_, c_, d_ = wrist(1); ax_x = a_.x + (c_.x - a_.x) * min(1, max(0, (a_.z - bot) / max(1e-6, a_.z - c_.z)))
    cut(o, (0, 0, bot), (0, 0, -1), near=lambda p: abs(p.x) < ax_x - .058); nk = nb + V((0, 0, w.get("neck", .006))); up = ((bone("head") - nb).normalized() + V((0, .42, 0))).normalized(); near_n = lambda p: abs(p.x) < .1 and p.z > nb.z - .08
    for sx in (1, -1): a, c, d = wrist(sx); cut(o, c - d * .016, d, near=lambda p: p.x * sx > .12 and (p - c).length < .085)
    # the neck opening, then the open front: a V down from it, its sides slightly curved
    cut(o, nk, up, near=near_n); biggest(o); L = min(loops(o), key=lambda l: (sum(l, V()) / len(l) - nk).length); GARMENT["neck"] = [p.copy() for p in L]; zt = min(p.z for p in L if abs(p.x) < .02 and p.y < nb.y); dp = w.get("open", .07); hw = w.get("open_w", .024); GARMENT["v"] = (zt, dp, hw)
    clip(o, lambda p: (hw * max(0, min(1.4, (p.z - (zt - dp)) / dp)) ** .85 - abs(p.x) if p.y < nb.y and p.z > zt - dp else -.02)); biggest(o)
    for sx in (1, -1):                                       # shoulder (armhole) seams
        s = "L" if sx > 0 else "R"; c = bone("upperarm01." + s); ax = (bone("lowerarm01." + s) - c).normalized(); seam(o, c + V((sx * .006, 0, 0)), (V((sx, 0, 0)) * 1.0 + ax * .25), lambda p: p.x * sx > .06 and (p - c).length < .125 and p.z > c.z - .11)
    cot = fabric("shirt_cotton", w["color"], rough=.82, sheen=w.get("sheen", .06), bump=.08); o.data.materials.append(cot); smooth_shade(o); GARMENT["shirt"] = o; T = on(o); front = lambda x, z: T.ray_cast(V((x, nb.y - .4, z)), V((0, 1, 0)), .6)
    # the placket: a doubled strip down the front with its buttons
    zs = np.linspace(zt - dp + .004, waist - .012, 70); K = 7; vs = []; pw = .0145
    for z in zs:
        ys = [front(x, z) for x in np.linspace(-pw, pw, K)]
        for x, h in zip(np.linspace(-pw, pw, K), ys): q = h[0] if h[0] is not None else V((x, apex.y, z)); n_ = h[1] if h[0] is not None else V((0, -1, 0)); vs.append(q + n_ * (.0012 if abs(x) < pw - 1e-6 else .0006))
    pl = mesh_obj("shirt_placket", vs, [(i * K + j, i * K + j + 1, (i + 1) * K + j + 1, (i + 1) * K + j) for i in range(69) for j in range(K - 1)], [cot]); face_out(pl, V((0, nb.y, apex.z))); thick(pl, .0013)
    bt = principled("button", (.018, .013, .011), rough=.3, **{"Coat Weight": .3, "Coat Roughness": .2}); hole = principled("button_hole", (.001, .001, .001), rough=.9)
    def button(c, n, r=.0052):
        n = n.normalized(); u = n.orthogonal().normalized(); v = n.cross(u); prof = ((0, .0011), (.45, .0011), (.62, .0013), (.78, .0024), (.92, .0024), (1, .0014), (1, 0)); vs = [c + n * prof[0][1]]; m_ = 22; fs = [(0, 1 + k, 1 + (k + 1) % m_) for k in range(m_)]
        for (a, h) in prof[1:]: vs += [c + (u * math.cos(2 * math.pi * k / m_) + v * math.sin(2 * math.pi * k / m_)) * r * a + n * h for k in range(m_)]
        for i in range(len(prof) - 2): fs += [(1 + i * m_ + k, 1 + (i + 1) * m_ + k, 1 + (i + 1) * m_ + (k + 1) % m_, 1 + i * m_ + (k + 1) % m_) for k in range(m_)]
        b = len(vs); 
        for a in range(4):
            q = c + (u * math.cos(math.pi * (a / 2 + .25)) + v * math.sin(math.pi * (a / 2 + .25))) * r * .26 + n * .00125; k0 = len(vs); vs += [q + (u * math.cos(2 * math.pi * k / 7) + v * math.sin(2 * math.pi * k / 7)) * r * .1 for k in range(7)]; fs.append(tuple(range(k0, k0 + 7)))
        o_ = mesh_obj("button", vs, fs, [bt, hole]); 
        for p in o_.data.polygons: p.material_index = 1 if len(p.vertices) == 7 else 0
        return o_
    z = zt - dp - .004; step = w.get("button_gap", .078)
    while z > waist + .012:
        h = front(0, z)
        if h[0] is not None: button(h[0] + V((0, -.0026, 0)), V((0, h[1].y, h[1].z * .5)))
        z -= step
    for sx in (1, -1):                                       # the open front's folded edge, and the top button on her left
        ed = sorted([p for p in max(loops(o), key=lambda l: len(l) if abs((sum(l, V()) / len(l) - nk).length) < .09 else 0) if p.x * sx >= 0 and p.y < nb.y and zt - dp - .001 < p.z < zt + .002 and abs(p.x) < hw * 1.5], key=lambda p: p.z)
        if len(ed) < 6: continue
        ed = resample(ed, 40, closed=False); vs = []
        for p in ed:
            for j in range(5): q = p + V((sx * .0035 * j, 0, 0)); loc, nn, fi, dd = T.find_nearest(q); vs.append(loc + nn * (.0006 if j in (0, 4) else .0015))
        f_ = mesh_obj("shirt_facing_" + ("L" if sx > 0 else "R"), vs, [(i * 5 + j, i * 5 + j + 1, (i + 1) * 5 + j + 1, (i + 1) * 5 + j) for i in range(39) for j in range(4)], [cot]); face_out(f_, V((0, nb.y, apex.z))); thick(f_, .0011)
        if sx > 0: p = ed[24] + V((.009, 0, 0)); loc, nn, fi, dd = T.find_nearest(p); button(loc + nn * .0026, nn)
    thick(o, .0011); shirt_collar(w, cot, button); shirt_cuffs(w, cot, button); say("shirt", len(o.data.polygons))
def face_out(o, c):
    bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update()
    if sum((f.calc_center_median() - c).dot(f.normal) for f in bm.faces) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(o.data); bm.free(); o.data.update()
def shirt_collar(w, mat, button):
    """A real shirt collar: a stand round the neck, a leaf folded over it, its front points lying open on the chest."""
    L = GARMENT["neck"]; c = sum(L, V()) / len(L); T = on(GARMENT["shirt"]); zt, dp, hw = GARMENT["v"]; ang = lambda p: math.atan2(p.x - c.x, -(p.y - c.y)); L = smooth_loop(resample(L, 240), 12); hb, hf = w.get("stand", (.030, .021)); N = 24; M = 72
    for sx in (1, -1):
        sd = sorted([p for p in L if ang(p) * sx >= 0 and (p.x * sx > hw * .98 or p.y > c.y)], key=lambda p: abs(ang(p))); sd = resample(sd, M, closed=False); sd[-1].x = 0; a0 = abs(ang(sd[0])); rows = []
        for k, p0 in enumerate(sd):
            t = k / (M - 1); a = abs(ang(p0)); dirh = V((sx * math.sin(a), -math.cos(a), 0)); h = hf + (hb - hf) * min(1, t / .6); ln = w.get("leaf", .043) + w.get("point", .030) * math.exp(-(t / .15) ** 1.5)
            base = p0 + dirh * .0015 - V((0, 0, .004)); tp = p0 + V((0, 0, h)) - dirh * (.004 + .003 * t)
            row = [base, base.lerp(tp, .5) + dirh * .0008, tp]; f1 = tp + dirh * .0032 + V((0, 0, .0016)); row.append(f1); p = f1; az = a + .62 * math.exp(-(t / .2) ** 2) - .10 * t; go = V((sx * math.sin(az), -math.cos(az), 0)); st = ln / (N - 4)
            for s_ in range(1, N - 3):
                g = go * (.34 if s_ * st < h * .9 else .6) + V((0, 0, -1)); q = p + g.normalized() * st; loc, n, fi, dd = T.find_nearest(q); off = .0042 + .003 * math.exp(-(t / .25) ** 2) * (1 - s_ / N)
                if loc is not None and dd < .06 and (q - loc).dot(n) < off: q = loc + n * off
                q0 = base.lerp(tp, max(0, 1 - s_ * st / h)); r_ = (q - q0).dot(dirh)        # outside its own stand
                if s_ * st < h and r_ < .0036: q = q + dirh * (.0036 - r_)
                p = q; row.append(p.copy())
            rows.append(row)
        for _ in range(3): rows = [[(rows[max(i - 1, 0)][j] + rows[i][j] * 2 + rows[min(i + 1, M - 1)][j]) / 4 if 0 < i < M - 1 else rows[i][j] for j in range(N)] for i in range(M)]
        vs = [p for r in rows for p in r]; fs = [(i * N + j, i * N + j + 1, (i + 1) * N + j + 1, (i + 1) * N + j) for i in range(M - 1) for j in range(N - 1)]; o = mesh_obj("collar_" + ("L" if sx > 0 else "R"), vs, fs, [mat]); bm = bmesh.new(); bm.from_mesh(o.data); bm.normal_update()
        if sum(f.normal.dot((f.calc_center_median() - c) * V((1, 1, 0)).length) for f in bm.faces if f.index // (N - 1) * 0 == 0 and f.index % (N - 1) > 6) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.to_mesh(o.data); bm.free(); thick(o, .0014); GARMENT.setdefault("collar", []).append(o)
def shirt_cuffs(w, mat, button):
    T = on(GARMENT["shirt"]); ln = w.get("cuff", .062)
    for sx in (1, -1):
        a, c, ax = wrist(sx); base = c - ax * (.016 + ln * .62); u = ax.cross(V((0, 1, 0))).normalized(); v = ax.cross(u).normalized(); n, N = 84, 14; vs = []; RR = []
        for j in range(N):
            q = base + ax * ln * j / (N - 1); row = []
            for k in range(n): dr = u * math.cos(2 * math.pi * k / n) + v * math.sin(2 * math.pi * k / n); h = SKIN.ray_cast(q + dr * .12, -dr, .12); row.append(min((h[0] - q).length if h[0] is not None else .03, .045))
            RR.append(row)
        mr = max(sum(r) / n for r in RR); P_ = []
        for j in range(N):
            f = j / (N - 1)
            for k in range(n): th = 2 * math.pi * k / n; r = max(RR[j][k] + .0035, mr * .55 + (sum(RR[j]) / n) * .45 + .0055) + .0006 * math.sin(th * 3 + sx); lap = .0016 * max(0, min(1, ((th * sx - 1.1) % (2 * math.pi)) / .5)) if ((th * sx - 1.1) % (2 * math.pi)) < .5 else 0; P_.append(base + ax * (ln * f) + (u * math.cos(th) + v * math.sin(th)) * (r + lap))
        o = mesh_obj("cuff_" + ("L" if sx > 0 else "R"), P_, [(j * n + k, j * n + (k + 1) % n, (j + 1) * n + (k + 1) % n, (j + 1) * n + k) for j in range(N - 1) for k in range(n)], [mat]); face_out(o, base + ax * ln / 2); thick(o, .0015)
        k = min(range(n), key=lambda k: -(P_[6 * n + k] - (base + ax * ln * .46)).normalized().dot(V((sx * .75, -.66, 0)))); q = P_[6 * n + k]; button(q + (q - base - ax * ln * .46).normalized() * .0016, q - base - ax * ln * .46, .0046)
def leather(name, col, rough=.5):
    """Soft satiny leather: wide dull highlights, a fine grain, no wet shine."""
    m = principled(name, col, rough=rough, **{"Specular IOR Level": .2, "Sheen Weight": 0.0}); nt = m.node_tree; b = nt.nodes["Principled BSDF"]; tc = nt.nodes.new("ShaderNodeTexCoord"); vo = nt.nodes.new("ShaderNodeTexVoronoi"); vo.inputs["Scale"].default_value = 750; nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 14
    bp = nt.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = .12; bp.inputs["Distance"].default_value = .0004; mr = nt.nodes.new("ShaderNodeMapRange"); mr.inputs[3].default_value = rough - .05; mr.inputs[4].default_value = rough + .08
    for n_ in (vo, nz): nt.links.new(tc.outputs["Object"], n_.inputs["Vector"])
    nt.links.new(vo.outputs["Distance"], bp.inputs["Height"]); nt.links.new(bp.outputs["Normal"], b.inputs["Normal"]); nt.links.new(nz.outputs["Fac"], mr.inputs[0]); nt.links.new(mr.outputs[0], b.inputs["Roughness"]); return m
def wear_skirt(w):
    waist = GARMENT.get("waist") or natural_waist(); hem = crotch - w.get("hem", .36) * (crotch - knee.z); top_ = waist + w.get("rise", .006); say("skirt", round(hem, 3), "to", round(top_, 3)); under = on(GARMENT["shirt"]) if "shirt" in GARMENT else None
    o = shell("skirt", lambda p: p.z > hem - .03 and p.z < top_ + .04, skirt_solid(hem - .025, waist - .03), ease=w.get("ease", .0045), tension=w.get("tension", 34), over=under, over_ease=.0022, skip=("finger", "metacarpal", "wrist", "lowerarm", "upperarm")); me = o.data; hz = crotch + .055
    # toward the hem it closes in on her thighs (stretched leather grips them), except across the gap between them
    K_ = np.zeros(len(me.vertices)); X = np.array([v.co[:] for v in me.vertices])
    for i, p in enumerate(X):
        if p[2] > crotch + .06: continue
        loc, nn, fi, dd = SKIN.find_nearest(V(p), .06)
        if loc is None: continue
        k = min(1, (crotch + .06 - p[2]) / (crotch + .04 - hem)); k = k * k * (3 - 2 * k) * max(0, min(1, (.042 - dd) / .016)) * max(0, min(1, (abs(p[0]) - .035) / .03)); X[i] = p + (np.array(loc + nn * .0042) - p) * k * .85; K_[i] = k
    E_ = np.array([e.vertices[:] for e in me.edges]); dg_ = np.maximum(np.bincount(E_.ravel(), minlength=len(X)), 1)[:, None]; low = np.clip((crotch + .08 - X[:, 2]) / .04, 0, 1)[:, None]
    for _ in range(8): S_ = np.zeros_like(X); np.add.at(S_, E_[:, 0], X[E_[:, 1]]); np.add.at(S_, E_[:, 1], X[E_[:, 0]]); X = X + (S_ / dg_ - X) * .5 * low
    for i, p in enumerate(X):
        loc, nn, fi, dd = SKIN.find_nearest(V(p), .03)
        if loc is not None and (V(p) - loc).dot(nn) < .0035: X[i] = np.array(loc + nn * .0035)
    me.vertices.foreach_set("co", X.ravel()); me.update()
    # it pulls across the hips: long soft creases from side to side, deepest at the top of the thighs and under the waist
    for v, n in [(v, v.normal.copy()) for v in me.vertices]:
        p = v.co; side = min(1, abs(p.x) / .13); wob = nse(V((p.x * 4.5, p.y * 4, p.z * 3)))
        amp = .0030 * math.exp(-((p.z - hz + .01) / .035) ** 2) * (.35 + .65 * side) + .0026 * math.exp(-((p.z - waist + .075) / .03) ** 2) * (.3 + .7 * side) + .0012 * math.exp(-((p.z - hem - .05) / .03) ** 2)
        v.co = p + n * (amp * math.sin(p.z * 130 + wob * 5 + abs(p.x) * 14) * max(0, .4 + nse(p * 7)) + .0008 * nse(p * 12))
    me.update(); cut(o, (0, 0, hem), (0, 0, -1)); cut(o, (0, 0, top_), (0, 0, 1)); biggest(o); al = lambda p: True
    seam(o, (0, 0, top_ - .026), (0, 0, 1), al, .0010); seam(o, (0, 0, hem + .016), (0, 0, 1), al, .0007)
    for sx in (1, -1):
        seam(o, (sx * .052, 0, 0), (1, 0, sx * .10), lambda p: p.y < 0 and top_ - .085 < p.z < top_ - .026 and abs(p.x - sx * .052) < .02, .0012)
        q = [p for p in torso if abs(p.z - hz) < .01]; cy_ = sum(p.y for p in q) / len(q); seam(o, (0, cy_, 0), (0, 1, 0), lambda p: p.x * sx > .05 and p.z < top_ - .026, .0009)
    o.data.materials.append(leather("skirt_leather", w["color"], w.get("rough", .52))); smooth_shade(o); thick(o, .0015); GARMENT["skirt"] = o
def wear_pumps(w): wear_strappy_heels(dict(w, pump=1))
def pump_upper(side, sx, skn_pts, prof, heel, ln, n, mat, ank):
    ext = .016; tip_y = heel.y - ln; i1 = int(.80 * n); cx1 = (prof[i1, 0] + prof[i1, 1]) / 2; w1 = (prof[i1, 1] - prof[i1, 0]) / 2
    # an almond toe past her toes, fused with the foot into one smooth shape
    vs, fs = [], []; NR, NA = 14, 24
    for i in range(NR):
        u = i / (NR - 1); y = heel.y - ln * .70 - u * (ln * .30 + ext); r = math.sqrt(max(.0, 1 - max(0, (u - .25) / .75) ** 2.2)); t = min(n - 1, (heel.y - y) / ln * (n - 1)); z0 = float(np.interp(t, np.arange(n), prof[:, 2])); cx = cx1 - sx * .004 * u
        for k in range(NA): a = 2 * math.pi * k / NA; vs.append((cx + math.cos(a) * w1 * max(.06, r) * .98, y, z0 + .002 + (.0165 + math.sin(a) * .0165) * max(.35, r ** .6)))
    fs = [(i * NA + k, (i + 1) * NA + k, (i + 1) * NA + (k + 1) % NA, i * NA + (k + 1) % NA) for i in range(NR - 1) for k in range(NA)] + [tuple(range(NA)), tuple((NR - 1) * NA + k for k in range(NA))[::-1]]
    o = shell(f"shoe_upper_{side}", lambda p: p.x * sx > 0 and p.z < ank.z + .045, (vs, fs), ease=.0022, voxel=.003, tension=34)
    zs = lambda y: float(np.interp(min(n - 1, max(0, (heel.y - y) / ln * (n - 1))), np.arange(n), prof[:, 2])); cx_ = lambda y: float(np.interp(min(n - 1, max(0, (heel.y - y) / ln * (n - 1))), np.arange(n), prof[:, :2].mean(1)))
    def g(p):                                                # the topline: high at the heel, low along the arch, a low rounded vamp over the toes
        t = (heel.y - p.y) / ln; hi = np.interp(t, (-.1, .04, .16, .34, .58, .70, .77, 1.2), (.058, .058, .047, .031, .027, .034, .09, .09)); return (p.z - zs(p.y)) - hi
    clip(o, g); biggest(o); o.data.materials.append(mat); smooth_shade(o); thick(o, .0012); return o

def arm_dir(sx):
    s = "L" if sx > 0 else "R"; a = bone(f"upperarm01.{s}"); e = bone(f"lowerarm01.{s}"); return a, e, (e - a).normalized()
def wear_tee(w):
    """A heavy cotton T-shirt: hangs from the shoulders and chest, set-in half sleeves, ribbed crew neck, twin-stitched hems, and a chest print (w["print"], a picture laid on from the front)."""
    nb = bone("neck01"); hem = crotch + w.get("hem", .02); pit = min(arm_dir(1)[0].z, arm_dir(-1)[0].z) - .075; sl = w.get("sleeve", .62)
    def region(p):
        if p.z < hem - .03 or p.z > nb.z + .06: return False
        for sx in (1, -1):
            a, e, d = arm_dir(sx)
            if p.x * sx > abs(a.x) and (p - a).dot(d) > (e - a).length * sl + .03: return False
        return True
    o = shell("tee", region, skirt_solid(hem - .025, pit, hang=w.get("hang", .22)), ease=w.get("ease", .009), tension=w.get("tension", 40), over=soft_skin(("breast", "spine01", "spine02", "spine03"), 60), over_ease=.011, skip=("finger", "metacarpal", "wrist"))
    me = o.data; waist = natural_waist()
    for v, n in [(v, v.normal.copy()) for v in me.vertices]:             # soft drape: pulls from the chest to the waist, a few folds above the hem and at the armpits
        p = v.co; sd = min(1, abs(p.x) / .12); wob = nse(V((p.x * 6, p.y * 6, p.z * 3))); low = math.exp(-((p.z - waist + .02) / .07) ** 2); d = .0042 * low * math.sin(p.z * 95 + wob * 5 + abs(p.x) * 26) * max(0, .3 + nse(p * 6)) + .0012 * nse(p * 14)
        for sx in (1, -1):
            a, e, dr = arm_dir(sx); q = (p - (a + V((-sx * .03, 0, -.075)))).length
            if q < .09: d += .0036 * (1 - q / .09) * math.sin((p - a).dot(V((sx * .7, 0, -.7))) * 210 + wob * 4)
        v.co = p + n * d
    me.update(); cut(o, (0, 0, hem), (0, 0, -1)); up = (bone("head") - nb).normalized()
    cut(o, nb + up * w.get("neck", -.004), up + V((0, .42, 0)), near=lambda p: abs(p.x) < .1 and p.z > nb.z - .09)
    for sx in (1, -1): a, e, d = arm_dir(sx); cut(o, a + d * (e - a).length * sl, d, near=lambda p: p.x * sx > .1 and (p - a).dot(d) > .06 and (p - a - d * (p - a).dot(d)).length < .060 and (p - a).dot(d) < (e - a).length * sl + .05)      # only round the arm: a hanging arm points down past the shirt's own side
    biggest(o); seam(o, (0, 0, hem + .018), (0, 0, 1), lambda p: True, .0006)
    for sx in (1, -1): a, e, d = arm_dir(sx); seam(o, a + d * ((e - a).length * sl - .018), d, lambda p: p.x * sx > .13 and (p - a - d * (p - a).dot(d)).length < .085, .0006); seam(o, (a.x - sx * .012, 0, 0), (1, 0, sx * .10), lambda p: p.x * sx > .08 and p.z > pit + .02, .0009)
    # flat picture of the shirt from the front, kept on the cloth as it moves
    uv = me.uv_layers.new(name="front"); c0 = V((0, 0, nb.z)); W = w.get("print_w", .30); top_ = nb.z - w.get("print_top", .085)
    for l in me.loops: p = me.vertices[l.vertex_index].co; uv.data[l.index].uv = (.5 + p.x / W, 1 + (p.z - top_) / (W * w.get("print_ratio", 1.0)))
    m = fabric("tee_cotton", w["color"], rough=.92, weave=1100, sheen=.12, bump=.08); nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    if w.get("print"):
        im = bpy.data.images.load(os.path.join(WORK, w["print"])); im.pack(); u = nt.nodes.new("ShaderNodeUVMap"); u.uv_map = "front"; t = nt.nodes.new("ShaderNodeTexImage"); t.image = im; t.extension = 'CLIP'; t.interpolation = 'Cubic'; nt.links.new(u.outputs[0], t.inputs[0])
        ge = nt.nodes.new("ShaderNodeNewGeometry"); sp = nt.nodes.new("ShaderNodeAttribute"); sp.attribute_name = "is_front"; mu = nt.nodes.new("ShaderNodeMath"); mu.operation = 'MULTIPLY'; nt.links.new(t.outputs["Alpha"], mu.inputs[0]); nt.links.new(sp.outputs["Fac"], mu.inputs[1])
        mx = nt.nodes.new("ShaderNodeMixRGB"); mx.inputs["Color1"].default_value = (*w["color"], 1); nt.links.new(t.outputs["Color"], mx.inputs["Color2"]); nt.links.new(mu.outputs[0], mx.inputs["Fac"]); nt.links.new(mx.outputs[0], b.inputs["Base Color"])
        at = me.attributes.new("is_front", 'FLOAT', 'POINT'); me.update(); at.data.foreach_set("value", [1. if v.normal.y < .1 else 0. for v in me.vertices])
    me.materials.append(m); L = loops(o); say("tee openings", [(len(l), [round(c, 2) for c in sum(l, V()) / len(l)]) for l in L]); nk = max(L, key=lambda l: sum(p.z for p in l) / len(l)); thick(o, .0014); smooth_shade(o); GARMENT["tee"] = o
    # ribbed neckband
    n = 160; A = smooth_loop(resample(nk, n), 10); c = sum(A, V()) / n; vs, R = [], ((-.004, .0035), (.000, .0050), (.008, .0052), (.017, .0044), (.0185, .0022), (.017, .0006), (.004, .0004))
    for i, p in enumerate(A):
        inn = (c + up * .055 - p).normalized()
        for t, h in R:
            q = p + inn * t; loc, nn, fi, dd = SKIN.find_nearest(q, .08); nn = nn if loc is not None else -inn; base = loc + nn * max(.0022, (q - loc).dot(nn)) if loc is not None else q; vs.append(base + nn * (h * (.93 + .07 * math.cos(i * math.pi))))
    k = len(R); fs = [(i * k + j, i * k + j + 1, ((i + 1) % n) * k + j + 1, ((i + 1) % n) * k + j) for i in range(n) for j in range(k - 1)]; mesh_obj("tee_neckband", vs, fs, [fabric("tee_rib", w["color"], rough=.92, weave=1500, sheen=.12, bump=.12)], 1)
def hide_skin(test):
    """Skin well under tight cloth is not drawn, so none can show through it."""
    g = body.vertex_groups.get("shown_skin") or body.vertex_groups.new(name="shown_skin"); fresh = "shown_skin_mask" not in body.modifiers
    if fresh: g.add(list(range(len(body.data.vertices))), 1., 'REPLACE'); m = body.modifiers.new("shown_skin_mask", 'MASK'); m.vertex_group = "shown_skin"
    g.remove([i for i in range(len(P)) if skin[i] and test(P[i], i)])
def second_skin(name, keep, off, mat):
    """Tight cloth made from her own surface, so it bends exactly as she does."""
    fs = [f for f in F if all(keep(P[i], i) for i in f)]; use = sorted({i for f in fs for i in f}); ix = {v: k for k, v in enumerate(use)}; N = [V() for _ in P]
    for f in F:
        q = (P[f[1]] - P[f[0]]).cross(P[f[2]] - P[f[0]])
        for i in f: N[i] += q
    o = mesh_obj(name, [P[i] + N[i].normalized() * off for i in use], [tuple(ix[i] for i in f) for f in fs], [mat]); s = o.modifiers.new("sub", 'SUBSURF'); s.levels = 1; s.render_levels = 2; t = o.modifiers.new("thick", 'SOLIDIFY'); t.thickness = .0012; t.offset = 1; return o
def wear_leggings(w):
    wz = natural_waist() + w.get("rise", -.02); an = bone("foot.L").z + .03
    GARMENT["leggings"] = second_skin("leggings", lambda p, i: an < p.z < wz and not dom[i].startswith(("finger", "metacarpal", "wrist", "lowerarm", "upperarm")), .0038, fabric("leggings_knit", w["color"], rough=.62, sheen=.05, bump=.04)); hide_skin(lambda p, i: an + .02 < p.z < wz - .03 and not dom[i].startswith(("finger", "metacarpal", "wrist", "lowerarm", "upperarm")))
def wear_boots(w):
    top_ = bone("foot.L").z + w.get("height", .15); rub = principled("boot_rubber", w["color"], rough=.55, **{"Specular IOR Level": .3})
    for sx in (1, -1):
        s = "L" if sx > 0 else "R"; ft = [p for p, d, k in zip(P, dom, skin) if k and p.x * sx > 0 and d.startswith(("foot", "toe"))]; zb = min(p.z for p in ft)
        o = shell("boot_" + s, lambda p: p.x * sx > 0 and p.z < top_ + .03, ease=.008, tension=30); cut(o, (0, 0, top_), (0, 0, 1)); biggest(o)
        for v in o.data.vertices: v.co.z = max(v.co.z, zb - .004)
        o.data.materials.append(leather("boot_leather", w["color"], .42)); thick(o, .003); smooth_shade(o)
        h = hull([p for p in ft if p.z < zb + .05]); cx, cy_ = sum(p[0] for p in h) / len(h), sum(p[1] for p in h) / len(h); n = 90; ring = smooth_loop(resample([V((p[0], p[1], 0)) for p in h], n), 5); vs = []; prof = ((.010, .012), (.016, .008), (.017, -.004), (.014, -.018), (.016, -.030), (.012, -.034))
        for r, z in prof:
            for p in ring: d = (p - V((cx, cy_, 0))).normalized(); vs.append(V((p.x + d.x * r, p.y + d.y * r, zb + z)))
        fs = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(prof) - 1) for j in range(n)] + [tuple(range(n)), tuple((len(prof) - 1) * n + j for j in range(n))[::-1]]; mesh_obj("boot_sole_" + s, vs, fs, [rub])
def wear_necklace(w):
    """A thin gold chain with an open heart, lying on her chest or the shirt."""
    under = on(GARMENT["tee"]) if "tee" in GARMENT and w.get("over", 1) else None; nb = bone("neck01"); gold = principled("gold", (.83, .55, .2), rough=.2, Metallic=1.0); q = []
    for i in range(97):
        a = -math.pi * .5 + math.pi * i / 96; x = math.sin(a) * .062; z = nb.z + .012 - w.get("drop", .075) * math.cos(a) ** 1.5; best = None
        for t in (SKIN, under):
            if t is None: continue
            h = t.ray_cast(V((x, -1, z)), V((0, 1, 0)))
            if h[0] is not None and (best is None or h[0].y < best.y): best = h[0]
        q.append((best if best is not None else V((x, nb.y, z))) + V((0, -.0016, 0)))
    def tube(name, pts, r, cyc):
        cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 3; sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1); sp.use_cyclic_u = cyc
        for k, p in zip(sp.points, pts): k.co = (*p, 1)
        o = bpy.data.objects.new(name, cu); link(o); cu.materials.append(gold); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); o = bpy.data.objects.new(name, me); link(o); smooth_shade(o)
    tube("necklace_chain", q, .0006, False); m_ = q[48]; k = .0052
    tube("necklace_heart", [m_ + V((k * math.sin(t) ** 3, -.001, k * (.8125 * math.cos(t) - .3125 * math.cos(2 * t) - .125 * math.cos(3 * t) - .0625 * math.cos(4 * t)) - k * .8)) for t in [i * 2 * math.pi / 48 for i in range(48)]], .0009, True)
for w in SPEC["wear"]: globals()["wear_" + w["kind"]](w)
for o in bpy.data.objects:   # a triangle count, for the game budget later
    if o.type == 'MESH' and o.name.startswith(("dress", "collar", "cuff", "sock", "shoe", "shirt", "skirt")): print("PIECE", o.name, len(o.data.polygons))
save(DST)
