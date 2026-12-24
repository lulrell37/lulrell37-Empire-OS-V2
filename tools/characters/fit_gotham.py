"""His own Gotham clothes (owner, 2026-12-24: "this is my gotam outfit i should be able to change into"), modelled from what he wears: a black tee with one long
tight sleeve and a watch on the right arm, a webbed sling bag across the chest, a pack on the right hip, a belt with its loose end hanging, loose cargo trousers
gone dusty, a silver zip on the left thigh, laced work boots. Real garments on the body's own 65 bones (they bend with him), not plates: grown from the base body's
own tee and trousers, so whatever fits it fits them. src/harness.js lays them on (`garb`). The cap, glasses and gas mask are in tools/city/gotham_gear.py.
    .tools/blender.sh -b -t 3 --python tools/characters/fit_gotham.py [-- preview]
Blender axes here: x his left, y behind him, z up (metres).
"""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.join(HERE, '..', '..'); sys.path.insert(0, os.path.join(HERE, '..', 'interiors'))
import bpy, bmesh, common as C
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
TAU = math.tau; V = Vector
SRC = os.path.join(ROOT, 'assets/models/characters/deandre.glb'); OUT = os.path.join(ROOT, 'assets/models/characters/fit_gotham')
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=SRC)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); MESH = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}
BODY, TEE, JEAN, SHOE = MESH['body'], MESH['clothes_elvs_male_logo_tshirt1'], MESH['clothes_punkduck_male_classic_jeans'], MESH['clothes_punkduck_tennis_shoes']
BONE = {b.name: b.head_local.copy() for b in arm.data.bones}
cl = lambda v, a=0., b=1.: a if v < a else b if v > b else v
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(cl((x - a) / (b - a)))
n3 = lambda x, y, z: noise.noise(V((x, y, z)))

# ---- what it is made of. The colour is the cloth at its dustiest; each point is dimmed from there (vertex colour), so dust and folds need no pictures of their own
M = {
    'jersey': C.pbr('me_jersey', asset='Fabric030', size=512, tint=(.105, .107, .115), mix=.95, rough=.95, normal=.5), 'drill': C.pbr('me_drill', asset='Fabric069', size=512, tint=(.33, .325, .32), mix=.95, rough=.96, normal=.9),
    'nylon': C.pbr('me_nylon', asset='Fabric030', size=512, tint=(.15, .15, .152), mix=.96, rough=.82, normal=1.3), 'web': C.pbr('me_web', asset='Fabric026', size=512, tint=(.17, .17, .17), mix=.95, rough=.8, normal=1.3),
    'boot': C.pbr('me_boot', asset='Leather026', size=512, tint=(.30, .28, .255), mix=.93, rough=.93, rough_bias=.34, normal=.9), 'glove': C.pbr('me_glove', asset='Leather026', size=512, tint=(.06, .06, .063), mix=.95, rough=.95, rough_bias=.30, normal=1.0), 'rubber': C.pbr('me_rubber', color=(.05, .05, .05), rough=.8), 'poly': C.pbr('me_poly', color=(.045, .045, .048), rough=.42),
    'steel': C.pbr('me_steel', color=(.62, .62, .63), rough=.32, metal=.95), 'gun': C.pbr('me_gun', color=(.10, .10, .11), rough=.38, metal=.85), 'tag': C.pbr('me_tag', color=(.34, .34, .33), rough=.9)}
PARTS = []


def seat(o, shade=lambda p, n: 1., wt=None, uv=.16):
    """one finished piece: its colour at every point, and what it hangs on. wt(p) -> {bone: w}; none = it keeps the weights it has"""
    me = o.data
    if uv: C.uv_box(o, uv)
    a = me.color_attributes.get('Col') or me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); nm = [v.normal.copy() for v in me.vertices]
    for i, v in enumerate(me.vertices): k = cl(shade(v.co, nm[i]), .05, 1); a.data[i].color = (k, k, k, 1)
    me.color_attributes.active_color = a
    if wt:
        o.vertex_groups.clear(); G = {}
        for v in me.vertices:
            w = wt(v.co); t = sum(w.values()) or 1
            for b, x in w.items():
                if x / t < .004: continue
                if b not in G: G[b] = o.vertex_groups.new(name=b)
                G[b].add([v.index], x / t, 'REPLACE')
    o.matrix_world = Matrix(); PARTS.append(o); return o


def weights_of(o):
    """the skin of a garment, to ask for the weights at any point near it"""
    kd = KDTree(len(o.data.vertices)); L = []; nm = {g.index: g.name for g in o.vertex_groups}
    for v in o.data.vertices: kd.insert(v.co, v.index); L.append({nm[g.group]: g.weight for g in v.groups if g.weight > .003})
    kd.balance()
    def f(p, k=5):
        out = {}
        for co, i, d in kd.find_n(p, k):
            for b, w in L[i].items(): out[b] = out.get(b, 0) + w / (d + .004)
        t = sum(out.values()); return dict(sorted(((b, w / t) for b, w in out.items()), key=lambda q: -q[1])[:4])
    return f


def turned_in(o, pick, AX, steps, lined=False):
    """the end of a sleeve folded in on itself: part of the sleeve, so it can't come away from it, and nobody sees through it"""
    b = bmesh.new(); b.from_mesh(o.data); E = [e for e in b.edges if e.is_boundary and pick(e.verts[0].co)]; CM = sum((e.verts[0].co for e in E), V()) / len(E)
    def on(E): g = bmesh.ops.extrude_edge_only(b, edges=E)['geom']; return [q for q in g if isinstance(q, bmesh.types.BMVert)], [q for q in g if isinstance(q, bmesh.types.BMEdge) and q.is_boundary]
    for out_, back in steps:
        vs, E = on(E)
        for v in vs: r = v.co - CM; r = (r - AX * r.dot(AX)).normalized(); v.co += r * out_ - AX * back
    if lined:
        c = sum((e.verts[0].co for e in E), V()) / len(E)
        for k in (.6, .42, .08):
            vs, E = on(E)
            for v in vs: v.co = c + (v.co - c) * k - AX * .002
    b.to_mesh(o.data); b.free(); [setattr(f, 'use_smooth', True) for f in o.data.polygons]


def eased(o, pick, n=14):
    """weights that change gradually, so the cloth rolls over a joint instead of folding on one row of triangles"""
    nm = {g.index: g.name for g in o.vertex_groups}; W = [{nm[g.group]: g.weight for g in v.groups} for v in o.data.vertices]; N = [[] for _ in W]
    for e in o.data.edges: a, c = e.vertices; N[a].append(c); N[c].append(a)
    P = [v.index for v in o.data.vertices if pick(v.co) and N[v.index]]
    for _ in range(n):
        Q = {}
        for i in P:
            q = {b: w * .4 for b, w in W[i].items()}
            for j in N[i]:
                for b, w in W[j].items(): q[b] = q.get(b, 0) + .6 * w / len(N[i])
            t = dict(sorted(q.items(), key=lambda x: -x[1])[:4]); s = sum(t.values()); Q[i] = {b: w / s for b, w in t.items()}
        for i, q in Q.items(): W[i] = q
    for i in P:
        for g in o.vertex_groups: g.remove([i])
        for b, w in W[i].items(): o.vertex_groups[b].add([i], w, 'REPLACE')


def grown(src, name, mat, keep=None, sub=1, move=None, hem=0, cut=None):
    """a garment grown from one the body has: whole again (the file splits it at every seam), finer, and moved out by move(p, n) (a vector)"""
    o = src.copy(); o.data = src.data.copy(); o.name = name; bpy.context.scene.collection.objects.link(o); o.modifiers.clear(); o.parent = None; b = bmesh.new(); b.from_mesh(o.data)
    bmesh.ops.remove_doubles(b, verts=b.verts, dist=2e-5)
    if keep: bmesh.ops.delete(b, geom=[f for f in b.faces if not keep(f.calc_center_median())], context='FACES')
    if cut: bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], dist=1e-5, plane_co=cut[0], plane_no=cut[1], clear_outer=True)      # a clean edge
    bmesh.ops.join_triangles(b, faces=b.faces, angle_face_threshold=.7, angle_shape_threshold=.7); bmesh.ops.recalc_face_normals(b, faces=b.faces)
    for _ in range(hem):                              # a cut edge runs smooth, whatever triangles it was cut through
        T = {}
        for v in b.verts:
            q = [e.other_vert(v).co for e in v.link_edges if e.is_boundary]
            if len(q) == 2: T[v] = v.co * .4 + (q[0] + q[1]) * .3
        for v, c in T.items(): v.co = c
    b.to_mesh(o.data); b.free()
    if sub: m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = sub; m.boundary_smooth = 'PRESERVE_CORNERS'; o = C.apply_mods(o)
    for _ in range(1):
        me = o.data; me.update(); N = [v.normal.copy() for v in me.vertices]; P = [v.co.copy() for v in me.vertices]
        for v, n, p in zip(me.vertices, N, P): v.co = p + move(p, n)
    me.materials.clear(); me.materials.append(M[mat]); [setattr(f, 'material_index', 0) for f in me.polygons]; [setattr(f, 'use_smooth', True) for f in me.polygons]; me.update(); return o


def tree(*os):
    b = bmesh.new()
    for o in os: b.from_mesh(o.data)
    t = BVHTree.FromBMesh(b); b.free(); return t


def sheet(name, rows, mat, thick=0., closed=False, smooth=True, bev=0):
    o = C.loft(name, [[tuple(p) for p in r] for r in rows], M[mat], closed=closed, smooth=smooth)
    if thick: C.solidify(o, thick, 1); o = C.apply_mods(o)
    return o


def hit(T, p, d, far=.6):
    """where a ray from outside first meets the cloth"""
    q, n, i, _ = T.ray_cast(V(p), V(d).normalized(), far); return (q, n if n.dot(V(d)) < 0 else -n) if q else (None, None)


# ---- the trousers: loose, stacked over the boots, folds behind the knee and at the groin
AX = lambda s, z: V((s * .5 * (.217 + .013), 0, z))
def legaxis(s, z):
    T = [(-.10, .222, .178), (.05, .226, .178), (.2, .204, .168), (.3, .190, .158), (.45, .162, .122), (.6, .140, .122), (.8, .108, .138), (.95, .09, .135)]
    if z <= T[0][0]: return V((s * T[0][1], T[0][2], z))
    for a, b in zip(T, T[1:]):
        if z <= b[0]: u = (z - a[0]) / (b[0] - a[0]); return V((s * (a[1] + (b[1] - a[1]) * u), a[2] + (b[2] - a[2]) * u, z))
    return V((s * T[-1][1], T[-1][2], z))
def folds(p, s, up, k=1.):
    """creases that run round the limb, not up it: ridges of a noise squeezed flat"""
    c = legaxis(s, p.z); a = math.atan2(p.x - c.x, p.y - c.y); v = n3(math.cos(a) * .8 * k, math.sin(a) * .8 * k + s * 7, p.z * up + .5 * math.sin(a + s)); r = 1 - (v * v + .004) ** .5 * 2.6; return r * r * 1.15 - .12 if r > 0 else r * .3 - .12
def trouser(p, n):
    s = 1 if p.x > 0 else -1; z = p.z; back = sm(.10, .2, p.y); out = .004 + .013 * sm(.98, .84, z) * sm(0, .06, abs(p.x)) + .008 * sm(.55, .42, z) + .004 * sm(.30, .10, z) - .010 * sm(.0, -.08, z)
    w = .0125 * sm(.38, .14, z) * folds(p, s, 17) + .0110 * sm(.14, .04, abs(z - .47)) * folds(p, s, 15) * (.6 + back) + .008 * sm(.56, .78, z) * sm(.98, .88, z) * folds(p, s, 11, 1.6) + .0032 * (1 - abs(n3(p.x * 24, p.y * 24, p.z * 34)) * 2.4) + .006 * n3(p.x * 9, p.y * 9, p.z * 7 + s)
    k = sm(.0, .022, abs(p.x)) if z > .74 else 1; return V((n.x, n.y, n.z * .35)) * (out + w) * (.35 + .65 * k) + V((0, 0, .012 * sm(.3, -.05, z) * n3(p.x * 14, p.y * 14, s)))
PANTS = grown(JEAN, 'pants', 'drill', move=trouser, sub=2); WP = weights_of(PANTS); TP = tree(PANTS)
def dust(p, n, base=.20, amt=.62):
    """dust lies on what stands out and low down; the folds stay dark"""
    g = n3(p.x * 6, p.y * 6, p.z * 5) + .5 * n3(p.x * 19, p.y * 19, p.z * 13); s = max(0, n3(p.x * 13 + 5, p.y * 11, p.z * 21) - .22) * 1.8; return base * (1 + .35 * g) + amt * (.45 * max(0, g) * (.35 + .65 * sm(.8, .05, p.z)) + .5 * s * (.4 + .6 * sm(.95, .3, p.z)))
def crease(p, n): s = 1 if p.x > 0 else -1; f = folds(p, s, 17 if p.z < .34 else 15); return dust(p, n) * (.45 + .55 * cl(f + .30))
seat(PANTS, crease)

# ---- the tee: tucked behind the belt line and blousing over it; its shape is his, only looser
def shirt(p, n):
    out = .003 + .007 * sm(1.24, 1.10, p.z) * sm(1.005, 1.05, p.z) + .005 * sm(.2, .27, abs(p.x)); a = math.atan2(p.x, p.y - .13); f = 1 - abs(n3(math.cos(a) * 1.3 + p.z * 3 * (1 if p.x > 0 else -1), math.sin(a) * 1.3, p.z * 13)) * 2.2
    q = n * (out + sm(1.455, 1.41, p.z) * (.0042 * f * sm(1.40, 1.22, p.z) + .003 * n3(p.x * 13, p.y * 13, p.z * 11) + .0022 * f * sm(.17, .25, abs(p.x)))); q.x -= (p.x) * .075 * sm(1.03, .985, p.z); q.y -= (p.y - .14) * .12 * sm(1.03, .985, p.z); return q
SHIRT = grown(TEE, 'tee', 'jersey', keep=lambda c: c.z > .972, move=shirt, sub=1, hem=14); eased(SHIRT, lambda c: .09 < abs(c.x) < .30 and c.z > 1.2); WT = weights_of(SHIRT); seat(SHIRT, lambda p, n: .42 * (1 + .30 * n3(p.x * 7, p.y * 7, p.z * 6)) + .10 * max(0, n3(p.x * 21, p.y * 20, p.z * 24)))
# hems: a turned edge at the sleeves and the neck
def rims(o, mat, r, pick, shade):
    b = bmesh.new(); b.from_mesh(o.data); E = [e for e in b.edges if e.is_boundary]; seen = set(); W = weights_of(o)
    for e in E:
        if e in seen: continue
        loop = [e.verts[0], e.verts[1]]; seen.add(e)
        while True:
            q = next((x for x in loop[-1].link_edges if x.is_boundary and x not in seen), None)
            if not q: break
            seen.add(q); loop.append(q.other_vert(loop[-1]))
        L = [v.co.copy() for v in loop]
        if len(L) > 12 and pick(sum(L, V()) / len(L)): seat(C.tube('rim', L[:-1:max(1, len(L) // 40)], radius=r, mat=M[mat], res=2, bevel_res=1, closed=True), shade, W)
    b.free()
[turned_in(SHIRT, lambda c, e=e: c.x * e > .17 and c.z > 1.2, V((e, 0, 0)), ((.0020, -.0020), (.0004, -.0014), (-.0036, .0010), (-.0050, .0220), (-.0070, .0300))) for e in (-1, 1)]; rims(PANTS, 'drill', .0036, lambda c: c.z < .3, lambda p, n: .42)
# the ribbed collar: along the inner edge of the neck, wherever that is in each direction
NC = V((0, .140, 0)); NB = [None] * 36
for v in SHIRT.data.vertices:
    d = V((v.co.x, v.co.y - NC.y)); q = math.hypot(*d); k = int((math.atan2(d.y, d.x) % TAU) / TAU * 36) % 36
    if v.co.z > 1.36 and q < .125 and (NB[k] is None or v.co.z - q * .6 > NB[k][0]): NB[k] = (v.co.z - q * .6, v.co.copy())
NL = [b[1] for b in NB if b]
for _ in range(10): NL = [(NL[i - 1] + NL[i] * 2 + NL[(i + 1) % len(NL)]) / 4 for i in range(len(NL))]
CR = []
for i in range(len(NL) + 1):
    p = NL[i % len(NL)]; o_ = V((p.x, p.y - NC.y, 0)).normalized(); CR.append([p + o_ * a + Z_ * b for a, b, Z_ in [(-.0035, .004, V((0, 0, 1))), (-.001, .0085, V((0, 0, 1))), (.004, .0080, V((0, 0, 1))), (.010, .001, V((0, 0, 1))), (.017, -.0065, V((0, 0, 1)))]])
print('[fit] neck', len(NL), [[round(c, 3) for c in NL[k % len(NL)]] for k in (0, 9, 18, 27)], 'middle', round(NC.y, 3), 'skin', [[round(c, 3) for c in v.co] for v in BODY.data.vertices if abs(v.co.x) < .006 and 1.40 < v.co.z < 1.48][:6]); seat(sheet('collar', CR, 'jersey', .0022), lambda p, n: .60 + .10 * math.sin(math.atan2(p.y - NC.y, p.x) * 150), WT, .05)
# ---- long sleeves, on both arms (his word, 2026-12-24: "both my arms should have sleeves"): tight, a second skin with its own small creases at the elbow
def tight(p, n):
    x = -abs(p.x); k = sm(-.36, -.43, x) * sm(-.56, -.49, x); return n * (.0042 + .0026 * k * (1 - abs(n3(p.x * 46, p.y * 9, p.z * 9)) * 2.4) + .0012 * (1 - abs(n3(p.x * 70, p.y * 7, p.z * 7)) * 2.4) * sm(-.5, -.59, x))
def sleeve(e):
    ax = V((.79 * e, -.61, 0)).normalized(); o = grown(BODY, 'sleeve', 'jersey', keep=lambda c: c.x * e > .232 and c.z > 1.2, cut=((.626 * e, .024, 1.404), tuple(ax)), hem=3, move=tight, sub=1)
    seat(o, lambda p, n: .5 * (1 + .3 * n3(p.x * 40, p.y * 9, p.z * 9)) + .25 * max(0, n3(p.x * 16, p.y * 30, p.z * 30) - .1))
    turned_in(o, lambda c: c.x * e > .5, ax, ((.0012, -.0016), (-.0030, .0004), (-.0040, .0140)), True); return o      # its cuff is turned in on itself
SLEEVE = sleeve(-1); sleeve(1)
TS = tree(SHIRT); TB = tree(BODY)

# ---- ribbons laid round the body: a slice through him, seen from its own middle
def band(T, mid, e1, e2, width, thick, mat, lift=.002, th=(0, TAU), n=150, m=5, puff=0., wt=None, shade=None, name='band', taper=None, uv=.12, stiff=False):
    ax = e1.cross(e2).normalized(); full = abs(th[1] - th[0] - TAU) < 1e-6; mid_ = []
    for i in range(n if full else n + 1):                 # how far out the body is, smoothed: webbing bridges the hollows
        t = th[0] + (th[1] - th[0]) * i / n; d = e1 * math.cos(t) + e2 * math.sin(t); R = [];
        for w in (-.45, 0, .45): q, _ = hit(T, mid + ax * w * width + d * .5, -d, .5); R.append((q - mid).dot(d) if q else 0)
        mid_.append(max(R))
    for _ in range(3): L = len(mid_); mid_ = [max(mid_[i], (mid_[(i - 1) % L if full else max(0, i - 1)] + mid_[(i + 1) % L if full else min(L - 1, i + 1)]) / 2) for i in range(L)]
    rows = []
    for i, r in enumerate(mid_):
        t = th[0] + (th[1] - th[0]) * i / n; d = e1 * math.cos(t) + e2 * math.sin(t); W = width * (taper(t) if taper else 1); row = []
        for j in range(m + 1):
            v = j / m - .5; q, _ = hit(T, mid + ax * v * W + d * .5, -d, .5); g = r if stiff or not q else (q - mid).dot(d); row.append(mid + ax * v * W + d * (max(g, r - .012) + lift + puff * (1 - (2 * v) ** 4)))
        rows.append(row)
    if full: rows.append(rows[0])
    o = sheet(name, rows, mat, thick); C.bevel(o, min(thick * .4, .0015), 2) if thick > .003 else None; o = C.apply_mods(o); seat(o, shade or (lambda p, n: .55 + .25 * n3(p.x * 25, p.y * 25, p.z * 25)), wt, uv); return rows


WAIST = tree(PANTS); X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))
# the belt: leather, its buckle, and the long end of it let hang
WAIST = tree(PANTS, SHIRT); bm = V((0, .13, .985)); belt = band(WAIST, bm, X, Y, .036, .0042, 'boot', .0012, stiff=True, wt=WP, shade=lambda p, n: .30 + .12 * n3(p.x * 30, p.y * 30, p.z * 30), name='belt')
def front(T, x, z, lift=0.): q, n = hit(T, V((x, -.5, z)), Y, .9); return V((x, q.y - lift, z)) if q else V((x, -.01, z))
def slab(cx, cz, w, h, d, mat, T=WAIST, lift=.004, r=.004, wt=None, shade=.8, rot=0, nx=V((0, 1, 0))):
    p = front(T, cx, cz, lift + d / 2); o = C.rbox('sl', (w, d, h), (0, 0, 0), M[mat], r, 3); o.data.transform(Matrix.Translation(p) @ Matrix.Rotation(rot, 4, 'Y')); return seat(o, lambda p, n: shade, wt or WP)
def frame(cx, cz, w, h, r, mat, T=WAIST, lift=.008, rot=0, wt=None):
    p = front(T, cx, cz, lift); L = [V((sx * w / 2, 0, sz * h / 2)) for sx, sz in ((-1, -1), (-1, 1), (1, 1), (1, -1))]; L = [Matrix.Rotation(rot, 3, 'Y') @ q + p for q in L]; Q = []
    for a, b in zip(L, L[1:] + L[:1]): Q += [a.lerp(b, .14), a.lerp(b, .5), a.lerp(b, .86)]
    return seat(C.tube('fr', Q, radius=r, mat=M[mat], res=4, bevel_res=3, closed=True), lambda p, n: 1, wt or WP)
frame(.012, .985, .046, .046, .0026, 'steel'); frame(.012, .985, .030, .030, .0014, 'steel', lift=.0095); [seat(C.tube('pr', [front(WAIST, .034, z, .010), front(WAIST, .012, z, .013), front(WAIST, -.010, z, .010)], radius=.0014, mat=M['steel'], res=4, bevel_res=2), lambda p, n: 1, WP) for z in (.978, .992)]
hang = lambda p: (lambda k: {'pelvis': 1 - k, 'thigh_l': k})(.55 * sm(.95, .70, p.z)); R = []
for i in range(41):
    u = i / 40; z = .985 - .315 * u + .010 * math.sin(math.pi * min(1, u * 6)); x = .050 + .012 * math.sin(u * 5) - .006 * u; y = front(WAIST, x, min(z, .975), .012).y - .010 * math.sin(math.pi * u); tw = .45 * math.sin(u * 4.2) * u; w = .019 * (1 if u < .95 else .55 + .45 * (1 - (u - .95) / .05)); R.append([V((x + w * k * math.cos(tw), y + w * k * math.sin(tw) - .001 * (1 - k * k), z)) for k in (-1, -.5, 0, .5, 1)])
seat(sheet('tail', R, 'web', .0030), lambda p, n: .50 + .16 * max(0, n3(p.x * 30, p.y * 30, p.z * 18)) + .12 * sm(.85, .68, p.z), hang)
for a in (-.95, -.45, .42, 1.05, 2.6, math.pi + .55, math.pi * 1.5 + 1.9):          # belt loops
    d = X * math.cos(a) + Y * math.sin(a); q, n = hit(WAIST, bm + d * .5, -d); L = []
    if q is None: continue
    t = Z.cross(d).normalized()
    for z, o_ in ((-.027, .001), (-.022, .0065), (0, .0085), (.022, .0065), (.027, .001)): L.append([q + d * o_ + Z * z + t * k * .0055 for k in (-1, 0, 1)])
    seat(sheet('loop', L, 'drill', .0016), lambda p, n: .42, WP)

# ---- stitching, seams, pockets: drawn on the leg by angle (0 = straight ahead, + = outward) and height
def onleg(s, a, z, lift=0., T=TP):
    c = legaxis(s, z); d = V((s * math.sin(a), -math.cos(a), 0)); q, n = hit(T, c + d * .17, -d, .17)
    if q is None: q = c + d * .1
    return q + d * lift
def seam(s, pts, r=.0011, lift=.0004, mat='drill', shade=.62): return seat(C.tube('sm', [onleg(s, a, z, lift) for a, z in pts], radius=r, mat=M[mat], res=5, bevel_res=1), lambda p, n: shade, WP)
def panel(s, a0, a1, z0, z1, lift, mat='drill', nu=26, nv=26, puff=.004, slope=0., edge=.10, shade=dust, thick=.0016, corner=.0):
    """a patch of cloth sewn to the leg, standing off it in the middle and turned down at its edges"""
    R = []
    for j in range(nv + 1):
        v = j / nv; row = []
        for i in range(nu + 1):
            u = i / nu; k = min(1, min(u, 1 - u) / edge, min(v, 1 - v) / edge); k = (1 - (1 - k) ** 2) ** .5; a = a0 + (a1 - a0) * u; z = z0 + (z1 - z0) * v + slope * (u - .5); p = onleg(s, a, z); f = n3(a * 3 + s, z * 20, 3)
            row.append(p + V((s * math.sin(a), -math.cos(a), 0)) * (.0006 + lift * k + puff * k * (math.sin(math.pi * u) * math.sin(math.pi * v)) * (1 + .7 * f)))
        R.append(row)
    return seat(sheet('pn', R, mat, thick), shade, WP), R
def zipper(P, out, w=.010, teeth='steel', wt=None, pull=True, tape='nylon', shade=.5):
    """a zip along P (points), out(p) = away from the body there"""
    L = [P[0]]
    for a, b in zip(P, P[1:]): k = max(1, int((b - a).length / .004)); L += [a.lerp(b, i / k) for i in range(1, k + 1)]
    rows = []
    for i, p in enumerate(L): d = (L[min(i + 1, len(L) - 1)] - L[max(0, i - 1)]).normalized(); o_ = out(p); c = d.cross(o_).normalized(); rows.append([p + c * w * k + o_ * (.0012 if k else .0004) for k in (-1, 0, 1)])
    seat(sheet('zt', rows, tape, .0008), lambda p, n: shade, wt)
    b = bmesh.new()
    for i, p in enumerate(L[1:-1], 1):
        d = (L[i + 1] - L[i - 1]).normalized(); o_ = out(p); c = d.cross(o_).normalized(); c = o_.cross(d).normalized(); m = Matrix((c, d, o_)).transposed().to_4x4(); m.translation = p + o_ * .0017 + c * (.0011 if i % 2 else -.0011); r = bmesh.ops.create_cube(b, size=1); bmesh.ops.transform(b, matrix=m @ Matrix.Diagonal((.0034, .0021, .0016, 1)), verts=r['verts'])
    me = bpy.data.meshes.new('teeth'); b.to_mesh(me); b.free(); o = bpy.data.objects.new('teeth', me); bpy.context.scene.collection.objects.link(o); me.materials.append(M[teeth]); seat(o, lambda p, n: 1, wt)
    if pull: p = L[-2]; o_ = out(p); q = p + o_ * .004; seat(C.tube('pull', [q, q + o_ * .003 - Z * .010, q + o_ * .002 - Z * .030], radius=.0021, mat=M['gun' if teeth != 'steel' else 'steel'], res=4, bevel_res=2), lambda p, n: 1, wt); seat(C.tube('cord', [q - Z * .028 + o_ * .002, q - Z * .045 + o_ * .003, q - Z * .058 + o_ * .002], radius=.0026, mat=M['web'], res=4, bevel_res=2), lambda p, n: .7, wt)
for s in (-1, 1):
    seam(s, [(1.62, z / 100) for z in range(-7, 97, 2)], .0013, -.0002); seam(s, [(1.50, z / 100) for z in range(-7, 97, 2)], .0007, -.0001, shade=.8)     # the outer seam and its row of stitches
    seam(s, [(.15 + .95 * u ** 1.6, .962 - .115 * u ** .75) for u in [i / 12 for i in range(13)]], .0017); seam(s, [(.10 + .95 * u ** 1.6, .957 - .124 * u ** .75) for u in [i / 12 for i in range(13)]], .0008, shade=.85)     # the hip pocket's slant
    seam(s, [(a / 10, .60 - .006 * math.cos(a / 5)) for a in range(-6, 16, 2)], .0010); seam(s, [(a / 10, .40 + .006 * math.cos(a / 5)) for a in range(-6, 16, 2)], .0010)                                   # the knee's own panel
    shell = lambda p, n: dust(p, n, .23, .75)
    panel(s, .42, 1.72, .565, .762, .013, puff=.007, shade=shell); panel(s, .36, 1.78, .728, .800, .019, puff=.002, slope=-.012, nv=12, edge=.16, shade=shell)                                   # the thigh pocket and its flap
    seam(s, [(1.07, z / 100) for z in range(58, 73, 3)], .0012, .0205, shade=.5)
    for a in (.62, 1.52): p = onleg(s, a, .742, .0225); d = V((s * math.sin(a), -math.cos(a), 0)); o = C.lathe('sn', [(0, .0022), (.0042, .002), (.0058, 0), (.0058, -.002)], 18, M['gun']); o.data.transform(Matrix.Translation(p) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()); seat(o, lambda p, n: 1, WP)
outleg = lambda s: (lambda p: (lambda c: V((p.x - c.x, p.y - c.y, 0)).normalized())(legaxis(s, p.z)))
zipper([onleg(1, .08 + .95 * u, .868 - .040 * u, .003) for u in [i / 10 for i in range(11)]], outleg(1), wt=WP, tape='drill')          # the silver one, over the left pocket
R = [[front(TP, x + .010 * k, z, .0035) for k in (-1, 0, 1)] for x, z in [(-.006 + .0, .955 - .13 * i / 14) for i in range(15)]]; seat(sheet('fly', R, 'drill', .0014), lambda p, n: .36, WP)

# ---- the boots: laced leather gone grey at the toes, on a lugged sole
SHAFT = lambda s: s
def footframe():
    P = [v.co for v in SHOE.data.vertices if v.co.x > 0 and v.co.z < -.13]; f = lambda a, b: (lambda q: sum(p.x for p in q) / len(q))([p for p in P if a < p.y < b]); a, b = f(-.05, -.01), f(.15, .19); return a, b
xt, xh = footframe(); DIR = V((xt - xh, -.20, 0)).normalized(); SIDE = V((-DIR.y, DIR.x, 0)); HEEL = V((xh, .17, 0)) - DIR * .052                                       # along the foot from the heel, and out to his left
def fw(u): T = [(0, .024), (.06, .035), (.2, .038), (.38, .038), (.6, .049), (.75, .051), (.88, .042), (.96, .028), (1, .012)]; a, b = next((p, q) for p, q in zip(T, T[1:]) if u <= q[0]); return a[1] + (b[1] - a[1]) * sm(a[0], b[0], u)
LEN = .300
def ring(z, front_, back=0., wide=1., n=72, grow=0.):
    """one level of the boot: a foot's outline cut off at `front_` of its length"""
    out = []
    for i in range(n):
        t = TAU * i / n; c, s = math.cos(t), math.sin(t); f = back + (front_ - back) * (.5 - .5 * c); w = fw(cl(f)) if front_ > .98 else max(fw(cl(f)) , .018) * math.sin(math.acos(cl(1 - 2 * (f - back) / (front_ - back), -1, 1))) ** .55 if 0 < f < front_ else 0
        w = w * wide * (1 if abs(s) > 1e-4 else 0) if front_ > .98 else min(w * wide, .05); sg = 1 if s > 0 else -1; out.append(HEEL + DIR * (f * LEN + (-grow * c)) + SIDE * sg * (w + grow * abs(s)) + Z * z)
    return out
UP = [(-.150, 1., .0, 1.04), (-.135, 1.002, -.004, 1.06), (-.118, .99, -.006, 1.05), (-.102, .955, -.004, 1.01), (-.088, .88, .0, .96), (-.074, .775, .006, .93), (-.058, .68, .010, .93), (-.040, .60, .014, .95), (-.018, .535, .014, .97), (.008, .50, .010, 1.0), (.036, .485, .004, 1.03), (.066, .48, .0, 1.06), (.095, .485, -.004, 1.10)]
def uprow(z):
    z = cl(z, UP[0][0], UP[-1][0]); a, b = next((p, q) for p, q in zip(UP, UP[1:]) if z <= q[0]); u = (z - a[0]) / (b[0] - a[0]); f, bk, w = [p + (q - p) * u for p, q in zip(a[1:], b[1:])]; return ring(z, min(f, .9799) if f < .99 else 1., bk, w)
def smoothrows(R, k=2):
    for _ in range(k): R = [R[0]] + [[(p + q * 2 + r) / 4 for p, q, r in zip(R[i - 1], R[i], R[i + 1])] for i in range(1, len(R) - 1)] + [R[-1]]; R = [[(r[i - 1] + r[i] * 2 + r[(i + 1) % len(r)]) / 4 for i in range(len(r))] for r in R]
    return R
ZS = [-.150 + .245 * i / 48 for i in range(49)]; UPR = smoothrows([uprow(z) for z in ZS], 3); mirror = lambda p, s: p if s > 0 else V((-p.x, p.y, p.z))
def bootw(s):
    e = 'l' if s > 0 else 'r'; hinge = V((s * HEEL.x, HEEL.y, 0)) + mirror(DIR, s) * .205
    def f(p): t = (p - hinge).dot(mirror(DIR, s)); b = .85 * sm(-.012, .03, t) * sm(-.06, -.09, p.z); c = .75 * sm(-.01, .09, p.z); return {'foot_' + e: max(0, 1 - b - c), 'ball_' + e: b, 'calf_' + e: c}
    return f
def bootdust(p, n): g = n3(p.x * 20, p.y * 20, p.z * 20) + .5 * n3(p.x * 55, p.y * 55, p.z * 55); u = (V((abs(p.x), p.y, 0)) - V((HEEL.x, HEEL.y, 0))).dot(DIR) / LEN; return .20 * (1 + .3 * g) + (.55 * sm(.6, .9, u) + .16 * sm(-.09, -.15, p.z)) * (.75 + .6 * g) * cl(.45 + n.z)
def P_(zi, ti): r = UPR[zi]; return r[ti % 72]
def nrm(zi, ti): a = P_(zi, ti + 1) - P_(zi, ti - 1); b = P_(min(48, zi + 1), ti) - P_(max(0, zi - 1), ti); n = a.cross(b).normalized(); c = HEEL + DIR * .12 + Z * ZS[zi]; return n if n.dot(P_(zi, ti) - c) > 0 else -n
for s in (-1, 1):
    W = bootw(s); fix = lambda rows: [[mirror(p, s) for p in r] for r in rows]; hard = lambda k: (lambda p, n: k)
    o = C.loft('up', [[tuple(p) for p in r] for r in fix(UPR)], M['boot'], cap_end=False); seat(o, bootdust, W)
    S = [(-.1725, .000), (-.1725, .005), (-.164, .008), (-.156, .0085), (-.149, .0095), (-.143, .0075), (-.140, .002)]; SR = []
    for z, g in S:
        r = ring(z, 1., 0., 1.05, 144, g)
        SR.append([p + (p - (HEEL + DIR * .15 + Z * z)).normalized() * (-.0034 if z < -.160 and (i // 3) % 2 and z > -.18 else 0) for i, p in enumerate(r)])
    seat(C.loft('so', [[tuple(p) for p in r] for r in fix(SR)], M['rubber'], cap_start=True, cap_end=True, smooth=False), lambda p, n: .55 + .35 * max(0, n3(p.x * 30, p.y * 30, p.z * 30)), W)
    for k in range(9):                               # the lugs under it
        c = HEEL + DIR * (.030 + .030 * k) + Z * -.1735; w = fw(cl((.030 + .030 * k) / LEN)) * .86; b = C.rbox('lg', (w * 2, .014, .006), (0, 0, 0), M['rubber'], .0015, 1); b.data.transform(Matrix.Translation(c) @ Matrix((SIDE, -DIR, Z)).transposed().to_4x4()); 
        if s < 0: b.data.transform(Matrix.Diagonal((-1, 1, 1, 1))); b.data.flip_normals()
        seat(b, hard(.6), W)
    def patch(z0, z1, t0, t1, lift, mat='boot', shade=bootdust, zf=None):
        rows = []
        for i in range(z0, z1 + 1): rows.append([mirror(P_(i, t) + nrm(i, t) * lift, s) for t in range(t0, t1 + 1)])
        return seat(sheet('bp', rows, mat, .0018), shade, W)
    patch(0, 11, 22, 50, .0006); patch(0, 9, -14, 14, .0006); patch(14, 47, 27, 45, -.0030, 'nylon', lambda p, n: .34)                                                         # the toe cap, the heel counter
    for e in (-1, 1):
        rows = [[mirror(P_(i, 36 + e * t) + nrm(i, 36 + e * t) * .0012, s) for t in range(5, 12)] for i in range(13, 48)]; seat(sheet('st', rows, 'boot', .0020), bootdust, W)                       # the two rows the laces run through
    H = [15, 20, 25, 30, 35, 40, 45]; ey = lambda i, e, l=.004: mirror(P_(H[i], 36 + e * 7) + nrm(H[i], 36 + e * 7) * l, s); mid = lambda i, j, l=.0075: mirror((P_(H[i], 36) + P_(H[j], 36)) / 2 + (nrm(H[i], 36) + nrm(H[j], 36)).normalized() * l, s)
    lace = lambda L, r=.0019: seat(C.tube('lc', L, radius=r, mat=M['web'], res=5, bevel_res=2), hard(.42), W); lace([ey(0, -1), mid(0, 0), ey(0, 1)])
    for i in range(6): lace([ey(i, -1), mid(i, i + 1), ey(i + 1, 1)]); lace([ey(i, 1), mid(i, i + 1, .0095), ey(i + 1, -1)])
    for i in range(7):
        for e in (-1, 1): o = C.lathe('ey', [(.0018, .001), (.0036, .0016), (.0042, .0004), (.0042, -.001)], 14, M['gun']); d = (ey(i, e, .01) - ey(i, e, 0)).normalized(); o.data.transform(Matrix.Translation(ey(i, e, .0036)) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()); seat(o, hard(1), W)
    for L in ([(12, 36), (13, 34), (13, 32)],): pass
    for zi, a, b in ((12, 14, 26), (12, 46, 58)): seat(C.tube('ws', [mirror(P_(zi + round(2.5 * math.sin((t - a) / (b - a) * math.pi)), t) + nrm(zi, t) * .0006, s) for t in range(a, b + 1)], radius=.0009, mat=M['boot'], res=3, bevel_res=1), hard(.6), W)

# ---- black gloves (owner, 2026-12-24: "black gloves"), grown from his own hands: thin leather, a padded bar over the knuckles, a strap at the wrist.
# the cuff goes up under the end of the sleeve (harness.js leaves the skin of the hand out, and closes the glove round the sword)
ALONG = lambda p: .79 * abs(p.x) - .61 * p.y          # how far down the arm, the way harness.js measures it
def glove(e):
    o = grown(BODY, 'glove', 'glove', keep=lambda c: c.x * e > .4 and c.z > 1.2 and ALONG(c) > .462, sub=1, hem=3, move=lambda p, n: V((0, 0, 0)))
    b = bmesh.new(); b.from_mesh(o.data)
    for _ in range(3): bmesh.ops.smooth_vert(b, verts=[v for v in b.verts if not v.is_boundary], factor=.45, use_axis_x=True, use_axis_y=True, use_axis_z=True)          # no nails and no skin creases through leather
    b.to_mesh(o.data); b.free(); me = o.data; me.update(); N = [v.normal.copy() for v in me.vertices]; P = [v.co.copy() for v in me.vertices]; tip = max(ALONG(p) for p in P)
    print('[fit] glove', e, len(P), 'points, wrist to tip', round(tip - .462, 3)); kn = .462 + (tip - .462) * .64                     # the knuckles stand a little past half way down it
    for v, p, n in zip(me.vertices, P, N):
        t = ALONG(p); bar = sm(.55, .85, n.z) * (sm(kn - .017, kn - .011, t) - sm(kn + .008, kn + .014, t)); fold = n3(p.x * 70, p.y * 70, p.z * 70) * .0006 + n3(p.x * 24, p.y * 24, p.z * 24) * .0009 * (1 - sm(kn, tip, t))
        v.co = p + n * (.0021 + .0042 * bar + fold)
    me.update(); return seat(o, lambda p, n: .74 + .5 * n3(p.x * 36, p.y * 36, p.z * 36) + .22 * n3(p.x * 110, p.y * 110, p.z * 110))
GLOVES = {e: glove(e) for e in (-1, 1)}
for e in (-1, 1):
    GT = tree(GLOVES[e]); ga = V((.79 * e, -.61, 0)).normalized(); g2 = Z; g1 = ga.cross(Z).normalized(); gm = V((.612 * e, .031, 1.404)) + ga * .030; q0 = [hit(GT, gm + d * .2, -d, .2)[0] for d in (g1, -g1, Z, -Z)]
    if all(q0): gm = V((gm.x, (q0[0].y + q0[1].y) / 2, (q0[2].z + q0[3].z) / 2)); band(GT, gm, g1, g2, .021, .0019, 'web', .0006, n=72, wt=(lambda h: lambda p: h)({'hand_' + ('l' if e > 0 else 'r'): .8, 'lowerarm_' + ('l' if e > 0 else 'r'): .2}), shade=lambda p, n: .42, name='gstrap', uv=.08)
    else: print('[fit] no wrist found for the strap', e)
    sd = V((.61 * e, .79, 0)); hc = V((.612 * e, .031, 1.404))                       # raised seams down the back of the hand, from the strap to the knuckle bar
    for c in (-.020, .002, .024):
        L = [hit(GT, hc + ga * (.072 + .110 * k / 14) + sd * c * (.60 + .55 * k / 14) + Z * .15, -Z, .3)[0] for k in range(15)]; L = [q + Z * .0004 for q in L if q]
        if len(L) > 8: seat(C.tube('gseam', L, radius=.0011, mat=M['glove'], res=3, bevel_res=2), lambda p, n: .55, (lambda b: lambda p: {b: 1})('hand_' + ('l' if e > 0 else 'r')))

# ---- the watch, on the right wrist over the end of the sleeve
SL = tree(SLEEVE, BODY); wm = V((-.612, .031, 1.404)); wa = V((-.79, -.61, 0)).normalized(); e2 = Z; e1 = wa.cross(Z).normalized(); wrist = lambda p: {'hand_r': .45, 'lowerarm_r': .55}
q0 = [hit(SL, wm + d * .2, -d, .2)[0] for d in (e1, -e1, Z, -Z)]; wm = V((wm.x, (q0[0].y + q0[1].y) / 2, (q0[2].z + q0[3].z) / 2)); band(SL, wm, e1, e2, .020, .0032, 'boot', .0010, n=72, wt=wrist, shade=lambda p, n: .34, name='strap', uv=.08)
q, _ = hit(SL, wm + Z * .2, -Z, .2); o = C.lathe('case', [(0, .0105), (.0150, .0105), (.0165, .0098), (.0178, .0080), (.0186, .0050), (.0180, .0010), (.016, 0)], 40, M['gun']); fr = Matrix.Translation(q + Z * .001) @ Matrix((wa, Z.cross(wa), Z)).transposed().to_4x4(); o.data.transform(fr); seat(o, lambda p, n: 1, wrist)
o = C.lathe('dial', [(0, .0112), (.0142, .0111), (.0146, .0104)], 36, M['poly']); o.data.transform(fr); seat(o, lambda p, n: 1, wrist)
for a, l in ((.6, .008), (2.3, .011)): seat(C.tube('hd', [fr @ V((0, 0, .0116)), fr @ V((math.cos(a) * l, math.sin(a) * l, .0116))], radius=.0005, mat=M['tag'], res=2, bevel_res=1), lambda p, n: 1, wrist)

# ---- bags. A bag has its own axes: r across, u up, o out from the body
class Bag:
    def __init__(s, c, r, u, o, wt, T): s.c, s.r, s.u, s.o, s.wt, s.T = c, r.normalized(), u.normalized(), o.normalized(), wt, T
    def at(s, x, y, d=0.): return s.c + s.r * x + s.u * y + s.o * d
    def back(s, x, y): q, n = hit(s.T, s.at(x, y, .4), -s.o, .8); return (q - s.c).dot(s.o) if q else -.06
    def box(s, cx, cy, w, h, d0, d1, mat='nylon', pw=5., soft=.012, puff=.006, snap=False, shade=None, n=80, seed=0):
        """a stuffed box: its back on the body (snap) or on what is under it, its front bellied out"""
        def outl(k): return [(cx + (w / 2 - k) * math.copysign(abs(math.cos(t)) ** (2 / pw), math.cos(t)), cy + (h / 2 - k) * math.copysign(abs(math.sin(t)) ** (2 / pw), math.sin(t))) for t in [TAU * i / n for i in range(n)]]
        rows = []
        base = [(min(s.back(x, y), d1 - .02) - .010 if snap else d0) for x, y in outl(.004)]
        for v in [i / 9 for i in range(10)]: rows.append([s.at(x, y, b + (d1 - soft - b) * v + .0018 * n3(x * 30 + seed, y * 30, v * 3)) for (x, y), b in zip(outl(.004 - .005 * math.sin(math.pi * v)), base)])
        for a in [math.pi / 2 * i / 6 for i in range(1, 7)]: rows.append([s.at(x, y, d1 - soft + soft * math.sin(a)) for x, y in outl(.004 + soft * (1 - math.cos(a)))])
        for k in (.8, .6, .4, .2, .02): rows.append([s.at(cx + (x - cx) * k, cy + (y - cy) * k, d1 + puff * (1 - k * k) + .0022 * n3(x * k * 26 + seed, y * k * 26, 7)) for x, y in outl(.004 + soft)])
        o = C.loft('bg', [[tuple(p) for p in r] for r in rows], M[mat], cap_end=True); return seat(o, shade or (lambda p, n: .40 + .22 * n3(p.x * 14, p.y * 14, p.z * 14) + .35 * max(0, n3(p.x * 33, p.y * 33, p.z * 33) - .15)), s.wt)
    def piping(s, cx, cy, w, h, d, r=.0030, pw=5., mat='web', n=60, shade=.6): return seat(C.tube('pp', [s.at(cx + w / 2 * math.copysign(abs(math.cos(t)) ** (2 / pw), math.cos(t)), cy + h / 2 * math.copysign(abs(math.sin(t)) ** (2 / pw), math.sin(t)), d) for t in [TAU * i / n for i in range(n)]], radius=r, mat=M[mat], res=2, bevel_res=2, closed=True), lambda p, n: shade, s.wt)
    def molle(s, y, x0, x1, d, h=.023, pitch=.037, bow=.0035, mat='web', shade=.62, curve=None):
        """webbing sewn down every pitch, a finger's gap between"""
        N = max(1, round((x1 - x0) / pitch)); R = []
        for i in range(N * 8 + 1): u = i / (N * 8); x = x0 + (x1 - x0) * u; b = bow * abs(math.sin(math.pi * u * N)) ** .7; R.append([s.at(x, y + h * k, d + .0012 + b + (curve(x, y) if curve else 0)) for k in (-.5, -.25, 0, .25, .5)])
        seat(sheet('mo', R, mat, .0018), lambda p, n: shade * (1 + .3 * n3(p.x * 40, p.y * 40, p.z * 40)), s.wt)
        for k in range(N + 1): x = cl(x0 + (x1 - x0) * k / N, x0 + .002, x1 - .002); seat(C.tube('tk', [s.at(x, y - h * .42, d + .0042 + (curve(x, y) if curve else 0)), s.at(x, y + h * .42, d + .0042 + (curve(x, y) if curve else 0))], radius=.0009, mat=M['web'], res=2, bevel_res=1), lambda p, n: .95, s.wt)
    def zip(s, P, pull=True): zipper([s.at(*p) for p in P], lambda p: s.o, .0075, 'gun', s.wt, pull)
    def buckle(s, x, y, d, w=.030, h=.044, rot=0.):
        m = Matrix((s.r, s.u, s.o)).transposed().to_4x4(); m.translation = s.at(x, y, d); m = m @ Matrix.Rotation(rot, 4, 'Z')
        for sx, sy, sz, lx, ly, lz in ((w, h * .56, .010, 0, h * .20, .005), (w * .86, h * .40, .008, 0, -h * .27, .004), (w * 1.12, .006, .012, 0, h * .47, .006), (.005, h * .30, .011, w * .47, -h * .02, .005), (.005, h * .30, .011, -w * .47, -h * .02, .005)): o = C.rbox('bk', (sx, sy, sz), (lx, ly, lz), M['poly'], .0018, 2); o.data.transform(m); seat(o, lambda p, n: 1, s.wt)
# the sling: a slice through him from the left of his neck to under the right arm; the bag rides on the front of it
S0, R0 = V((.098, .165, 1.47)), V((-.180, .14, 1.185)); sm0 = (S0 + R0) / 2; se1 = (S0 - R0).normalized(); trunk = lambda p: (lambda w: w)(WT(V((cl(p.x, -.05, .05), .02 if p.y < .14 else .24, cl(p.z, .99, 1.40)))))
def slingw(p): w = dict(WT(p)); [w.pop(b, None) for b in list(w) if b.startswith('upperarm')]; return w or {'spine_03': 1}
NOARM = grown(TEE, 'noarm', 'jersey', keep=lambda c: c.z > .972 and abs(c.x) < .205, move=shirt, sub=1); TN = tree(NOARM); bpy.data.objects.remove(NOARM)
pad = lambda t: 1 - .42 * sm(.9, 1.7, abs(math.atan2(math.sin(t), math.cos(t))))
band(TN, sm0, se1, Y, .070, .010, 'nylon', .0015, puff=.004, wt=slingw, taper=pad, name='sling', shade=lambda p, n: .46 + .2 * n3(p.x * 20, p.y * 20, p.z * 20)); LAY = tree(PARTS[-1], SHIRT); band(LAY, sm0, se1, Y, .036, .0028, 'web', .0012, wt=slingw, taper=lambda t: 1 - .25 * sm(.75, 1.5, abs(math.atan2(math.sin(t), math.cos(t)))), shade=lambda p, n: .7 + .2 * n3(p.x * 30, p.y * 30, p.z * 30), name='slingweb')
u = V((.44, 0, .90)).normalized(); r = V((u.z, 0, -u.x)); fy = min(front(TS, x, z).y for x in (-.12, -.04, .04) for z in (1.12, 1.2, 1.3)); B = Bag(V((-.034, fy + .012, 1.225)), r, u, V((0, -1, 0)), trunk, TS)
B.box(0, 0, .205, .325, 0, .058, snap=True, pw=4.2, soft=.018, puff=.004); B.piping(0, 0, .199, .319, .040, .0032, 4.2); B.zip([(.1035 * math.cos(t), .165 * math.sin(t), .024) for t in [math.radians(-60 + 230 * i / 40) for i in range(0)]] or [(-.060, .1655, .030), (.0, .1700, .030), (.060, .1655, .030)])
B.box(0, -.062, .176, .165, .045, .098, pw=4.6, soft=.014, puff=.006, seed=3); B.box(0, .083, .168, .108, .045, .086, pw=4.6, soft=.012, puff=.005, seed=5)
B.piping(0, -.062, .170, .159, .086, .0024, 4.6); B.piping(0, .083, .162, .102, .076, .0022, 4.6)
B.zip([(-.074, .006, .1005), (0, .010, .1035), (.074, .006, .1005)]); B.zip([(-.070, .126, .0880), (0, .130, .0905), (.070, .126, .0880)])
belly = lambda cy, h, w, k: (lambda x, y: k * max(0, 1 - max(abs(x) / (w / 2), abs(y - cy) / (h / 2)) ** 2)); LO, HI = belly(-.062, .165, .176, .006), belly(.083, .108, .168, .005)
for y in (-.030, -.064, -.098): B.molle(y, -.074, .074, .0985, curve=LO)
B.molle(.062, -.068, .068, .0865, curve=HI)
o = [[B.at(x, y, .0868 + HI(x, y) + .0016) for x in [-.066 + .132 * i / 12 for i in range(13)]] for y in (.084, .092, .100, .108)]; seat(sheet('velcro', o, 'jersey', .002), lambda p, n: .55 + .5 * n3(p.x * 160, p.y * 160, p.z * 160), trunk)      # the loop panel for a patch
for e in (-1, 1): R = [[B.at(e * .084, y, .092), B.at(e * .096, y, .078), B.at(e * .1035, y, .050), B.at(e * .1045, y, .020)] for y in (-.012, 0, .012)]; seat(sheet('cs', R, 'web', .0022), lambda p, n: .7, trunk)
B.buckle(-.1035, .004, .038, .024, .034, math.pi / 2); B.buckle(0, .186, .020, .034, .046)
seat(C.tube('dr', [B.at(-.060 + .016 * math.cos(t), -.176 + .016 * math.sin(t), .020) for t in [TAU * i / 16 for i in range(16)]], radius=.0021, mat=M['gun'], res=3, bevel_res=2, closed=True), lambda p, n: 1, trunk); R = [[B.at(-.060 + k, y, .022) for k in (-.008, 0, .008)] for y in (-.150, -.158, -.166)]; seat(sheet('dl', R, 'web', .002), lambda p, n: .7, trunk)
R = [[B.at(x, y, .060) for x in (-.030, -.010, .010)] for y in (-.172, -.160)]; seat(sheet('tag', R, 'tag', .0012), lambda p, n: .6 + .5 * n3(p.x * 400, p.y * 10, p.z * 400), trunk)

# ---- the pack on the right hip, on a belt of its own slung lower than the other
pe1 = V((1, 0, .14)).normalized(); pm = V((0, .135, .955)); hipw = lambda p: (lambda w: w)(WP(V((p.x, p.y, cl(p.z, .93, 1.0))))); LAYP = tree(PANTS, PARTS[[p.name for p in PARTS].index('belt')] if 'belt' in [p.name for p in PARTS] else PANTS)
band(LAYP, pm, pe1, Y, .040, .0030, 'web', .0015, stiff=True, wt=hipw, shade=lambda p, n: .55 + .25 * n3(p.x * 25, p.y * 25, p.z * 25), name='packbelt')
ho = V((-1, -.12, .05)).normalized(); hr = V((-ho.y, ho.x, 0)).normalized(); hu = hr.cross(ho).normalized(); hu = hu if hu.z > 0 else -hu; q, _ = hit(TP, V((-.6, .125, .885)), X, .6); H = Bag(q - ho * .004, hr, hu, ho, lambda p: {'pelvis': .82, 'thigh_r': .18}, TP)
H.box(0, 0, .185, .200, 0, .066, snap=True, pw=4.4, soft=.018, puff=.005, seed=8); H.piping(0, 0, .179, .194, .050, .0030, 4.4); H.box(0, -.020, .158, .128, .055, .100, pw=4.6, soft=.014, puff=.006, seed=9); H.piping(0, -.020, .152, .122, .088, .0024, 4.6)
H.zip([(-.082, .070, .0665), (-.070, .083, .0670), (0, .088, .0685), (.070, .083, .0670), (.082, .070, .0665)]); H.zip([(-.066, .034, .1015), (0, .037, .1045), (.066, .034, .1015)]); HL = belly(-.020, .128, .158, .006)
for y in (.004, -.030): H.molle(y, -.066, .066, .1005, curve=HL)
for e in (-1, 1):
    R = [[H.at(e * .060 + k, y, d) for k in (-.010, 0, .010)] for y, d in ((.102, .040), (.090, .070), (.050, .092), (.030, .105), (-.03, .1105), (-.070, .1035), (-.090, .080), (-.102, .040))]; seat(sheet('cs', R, 'web', .0020), lambda p, n: .7, H.wt); H.buckle(e * .060, -.050, .1095, .022, .034)


def finish():
    T = {}
    for o in PARTS: k = o.name.split('.')[0]; T[k] = T.get(k, 0) + C.tri_count(o)
    print('[fit]', sorted(T.items(), key=lambda q: -q[1])[:16])
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and o not in PARTS: bpy.data.objects.remove(o)
    for o in PARTS:
        if not o.data.color_attributes.get('Col'): print('no colour', o.name)
        for a in list(o.data.color_attributes):
            if a.name != 'Col': o.data.color_attributes.remove(a)
        for l in list(o.data.uv_layers)[1:]: o.data.uv_layers.remove(l)
        if o.data.uv_layers: o.data.uv_layers[0].name = 'UVMap'
        o.data.attributes.active_color = o.data.color_attributes['Col']
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in PARTS]; bpy.context.view_layer.objects.active = PARTS[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = o.data.name = 'clothes_me_gotham'
    o.vertex_groups.active_index = 0; bpy.ops.object.vertex_group_limit_total(limit=4); bpy.ops.object.vertex_group_normalize_all(lock_active=False); return o


def ship(o, path, q, px):
    for im in bpy.data.images:
        if im.size[0] > px: im.scale(px, px)
    m = o.modifiers.new('a', 'ARMATURE'); m.object = arm; o.parent = arm; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=False, export_image_format='JPEG', export_image_quality=q, export_jpeg_quality=q, export_yup=True, export_tangents=False, export_animations=False, export_skins=True, export_all_influences=False, export_vertex_color='ACTIVE', export_morph=False)
    print('[fit]', os.path.basename(path), C.tri_count(o), 'tris', os.path.getsize(path) // 1024, 'KB'); o.modifiers.clear()


o = finish(); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, 95000 / C.tri_count(o)); o = C.apply_mods(o); o.name = 'clothes_me_gotham'; ship(o, OUT + '.glb', 82, 512)
lod = C.dup(o, 'clothes_me_lod'); o.parent = None; o.name = 'full'; lod.name = 'clothes_me_gotham'; d = lod.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, 24000 / C.tri_count(o)); lod = C.apply_mods(lod); lod.name = 'clothes_me_gotham'; ship(lod, OUT + '_lod.glb', 75, 256); bpy.data.objects.remove(lod)
if 'preview' in sys.argv:
    for m in o.data.materials:
        nt = m.node_tree; b = nt.nodes['Principled BSDF']; l = b.inputs['Base Color'].links; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1
        if l: nt.links.new(l[0].from_socket, x.inputs[6])
        else: x.inputs[6].default_value = b.inputs['Base Color'].default_value
        nt.links.new(a.outputs['Color'], x.inputs[7]); nt.links.new(x.outputs[2], b.inputs['Base Color'])
    bpy.ops.import_scene.gltf(filepath=SRC)
    for k in bpy.data.objects:
        if k.type == 'MESH' and k is not o and (k.name.startswith('clothes_') or k.name.startswith('Ico')): k.hide_render = True
    C.PREVIEW_DIR = os.path.join(ROOT, 'scratch/office-look3/out/fit'); os.makedirs(C.PREVIEW_DIR, exist_ok=True)
    o.data.transform(Matrix.Translation((0, 0, 0)))
    print('TRIS', C.tri_count(o)); V_ = (('front', (.0, -1, .05), 1.0, (0, 0, 0)), ('left', (.8, -.7, .1), 1.0, (0, 0, 0)), ('right', (-.8, -.7, .1), 1.0, (0, 0, 0)), ('back', (.2, 1, .1), 1.0, (0, 0, 0)), ('bag', (-.25, -1, .1), .42, (0, 0, .55)), ('hips', (-.45, -1, .1), .42, (0, 0, .15)), ('shins', (.35, -1, .1), .42, (0, 0, -.35)), ('boots', (.5, -1, .55), .30, (0, -.05, -.66)), ('gloveL', (.25, -.35, 1), .25, (.70, -.05, .52)), ('gloveR', (-.25, -.35, 1), .25, (-.70, -.05, .52)))
    if os.environ.get('VIEWS', '').startswith('glove'):
        for k in bpy.data.objects:
            if k.name.startswith('body'): k.hide_render = True      # the game leaves out the skin under them
    for nm, dr, zo, of in [v for v in V_ if v[0] in (os.environ.get('VIEWS') or 'front,bag,boots,right').split(',')]: C.render_preview(o, nm, {'dir': dr, 'zoom': zo, 'offset': of}, 560, 14)
