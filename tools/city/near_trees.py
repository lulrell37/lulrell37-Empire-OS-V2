"""The trees he can walk up to (owner, 2026-12-25: "lets go all out all entire game"). Every tree in the city was a flat card turned to the camera,
which only holds up from across the street. These are whole trees: a flared trunk, limbs that fork six times, twigs and scanned leaves.
src/trees.js draws them within TREE_R metres and the card (baked from the same model by bake-trees.mjs) beyond, one fading into the other.
    .tools/blender.sh -b -t 2 --python tools/city/near_trees.py -- [street_gum street_fig palm_coconut palm_coconut_b palm_royal | look]
writes assets/models/fronts/nt_<name>.glb and, for the leafy ones, scratch/office-look3/assets/city/ph/<name>/<name>.gltf for the card."""
import bpy, os, sys, math, random
import numpy as np
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'interiors'))
import rstreet as RS
C = RS.C
TAU = math.tau
PH = os.path.join(C.ROOT if hasattr(C, 'ROOT') else RS.F.ROOT, 'scratch', 'office-look3', 'assets', 'city', 'ph')


def warp(src, box, out, at, ang, l, wide, shade, tint):
    """paste one scanned leaf (box = pixel rows/cols of src, stalk at the bottom) into out: stalk at `at`, pointing `ang`, l pixels long"""
    y0, y1, x0, x1 = box; H, W = out.shape[:2]
    w = l * (x1 - x0) / (y1 - y0) * wide
    c, sn = math.cos(ang), math.sin(ang)                       # along the leaf / across it
    r = int(l + w) + 2
    ax, ay = int(at[0]), int(at[1])
    X0, X1, Y0, Y1 = max(0, ax - r), min(W, ax + r), max(0, ay - r), min(H, ay + r)
    if X0 >= X1 or Y0 >= Y1:
        return
    gx, gy = np.meshgrid(np.arange(X0, X1) - at[0], np.arange(Y0, Y1) - at[1])
    t = (gx * c + gy * sn) / l; q = (-gx * sn + gy * c) / w + .5
    ok = (t > 0) & (t < .999) & (q > 0) & (q < .999)
    px = src[(y0 + np.clip(t, 0, .999) * (y1 - y0)).astype(int), (x0 + np.clip(q, 0, .999) * (x1 - x0)).astype(int)]
    ok &= px[..., :3].max(-1) > .035
    rgb = px[..., :3] * shade
    g = rgb @ np.array([.3, .6, .1])
    rgb = rgb * (1 - tint[3]) + g[..., None] * np.array(tint[:3]) * tint[3]
    d = out[Y0:Y1, X0:X1]
    d[ok, :3] = rgb[ok]; d[ok, 3] = 1


def sprays(kind, tint, wide, seed):
    """a picture of four leafy twigs, laid out of the scanned leaves the way they grow: small leaves, one each side in turn, the lower ones in
    the shade of the upper. Real street trees carry leaves of 6-12 cm; one big leaf on its own (what this had) reads as a toy tree."""
    src = C._load_np(RS.LEAF + 'diff_1k.jpg'); h, w = src.shape[:2]
    boxes = [(int(b * h), int(e * h), int(a * w), int(c * w)) for a, b, c, e in RS.LEAVES]
    r = random.Random(seed); S = 512; out = np.zeros((S * 2, S * 2, 4), np.float32)
    for v in range(4):
        cell = np.zeros((S, S, 4), np.float32); jobs = []

        def twig(p, a, n, step, l, dep):
            for k in range(n):
                t = k / max(1, n - 1); a += r.gauss(0, .07)
                q = (p[0] + math.cos(a) * step, p[1] + math.sin(a) * step)
                for u in np.linspace(0, 1, int(step) + 1):
                    x, y = int(p[0] + (q[0] - p[0]) * u), int(p[1] + (q[1] - p[1]) * u); z = max(1, int((3 if dep else 2) * (1 - .5 * t)))
                    jobs.append((-1, x, y, z))
                p = q
                sg = 1 if k % 2 else -1
                if dep and k in (1, 2, 3, 4):
                    twig(p, a + sg * r.uniform(.55, .85), 6 - k // 2, step * .72, l * .86, 0)
                for m in (sg, -sg) if r.random() < .55 else (sg,):
                    jobs.append((r.random() * .7 + t * .3 + (0 if dep else -.12), p, a + m * r.uniform(.5, 1.1), l * r.uniform(.72, 1.12)))
            jobs.append((1.1, p, a, l))
        twig((S / 2, 6), math.pi / 2, 9, 38, 104, 1)
        for J in [j for j in jobs if j[0] == -1]:
            _, x, y, z = J
            cell[max(0, y - z):y + z, max(0, x - z):x + z] = (.13, .095, .06, 1)
        for o, p, a, l in sorted([j for j in jobs if j[0] != -1], key=lambda j: j[0]):
            warp(src, boxes[r.randrange(8)], cell, p, a, l, wide, (.50 + .50 * max(0, min(1, o))) * r.uniform(.86, 1.14), tint)
        cell[:3] = cell[-3:] = 0; cell[:, :3] = cell[:, -3:] = 0
        out[(v // 2) * S:(v // 2 + 1) * S, (v % 2) * S:(v % 2 + 1) * S] = cell
    nm = 'nt_leafspray_' + kind; f = []
    for tag, im in (('_c', out[..., :3]), ('_a', np.repeat(out[..., 3:], 3, -1))):
        q = bpy.data.images.new(nm + tag, S * 2, S * 2); px = np.ones((S * 2, S * 2, 4), np.float32); px[..., :3] = im
        q.pixels.foreach_set(px.ravel()); q.filepath_raw = os.path.join(C.WORK, nm + tag + '.png'); q.file_format = 'PNG'; q.save(); f.append(q.filepath_raw)
        bpy.data.images.remove(q)
    return RS.cut(nm, f[0], alpha=f[1], rough=.62)()


class Wood:
    """trunk and limbs as one mesh of rings, bark running along every limb"""
    def __init__(s):
        s.v, s.f, s.u = [], [], []

    def limb(s, pts, rad, seg, around, shape=None):
        run, base, x = 0, len(s.v), None
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            x = (d.orthogonal() if x is None else x - d * x.dot(d)).normalized(); y = d.cross(x)
            if i:
                run += (p - pts[i - 1]).length
            for k in range(seg + 1):
                a = TAU * k / seg; rr = rad[i] * (shape(p.z, a) if shape else 1)
                s.v.append(p + (x * math.cos(a) + y * math.sin(a)) * rr); s.u.append((k / seg * around, run / .9))
        for i in range(len(pts) - 1):
            for k in range(seg):
                a = base + i * (seg + 1) + k; s.f.append((a, a + 1, a + seg + 2, a + seg + 1))

    def build(s, mat):
        me = bpy.data.meshes.new('wood'); me.from_pydata([tuple(q) for q in s.v], [], s.f); me.materials.append(mat)
        ul = me.uv_layers.new(name='UVMap').data
        for lp in me.loops:
            ul[lp.index].uv = s.u[lp.vertex_index]
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.update()
        return C.link(bpy.data.objects.new('wood', me))


def tree(seed, kind, trunk, girth, limbs, spread, reach, depth, count, size, squash, tint, wide, bark):
    r = random.Random(seed); W = Wood(); tips = []

    def grow(p, d, l, th, dep, flare=1.):
        """a limb that wanders, thins and forks; its foot is swollen where it leaves the wood it grew from"""
        n = 6 if dep > 2 else 4 if dep else 3
        pts, q = [p], p
        for i in range(n):
            d = (d + Vector((r.gauss(0, .10), r.gauss(0, .10), r.gauss(.045 if dep else -.04, .06)))).normalized()
            q = q + d * l / n; pts.append(q)
        rad = [th * (1 - .40 * i / n) * (1 + flare * .55 * math.exp(-i * 1.5)) for i in range(n + 1)]
        if th > .004:
            W.limb(pts, rad, 12 if th > .09 else 8 if th > .045 else 5 if th > .022 else 3, 1)
        if dep <= 1:
            tips.extend([(pts[k], (pts[k] - pts[k - 1]).normalized()) for k in range(1, n + 1)])
        if dep == 0:
            return
        m = 3 if dep > 1 or r.random() < .7 else 2; a0 = r.random() * TAU
        for k in range(m):
            a = a0 + TAU * (k + r.random() * .5) / m; s = d.orthogonal().normalized(); t = d.cross(s)
            e = d * .85 + (s * math.cos(a) + t * math.sin(a)) * (r.uniform(.12, .28) if k == 0 else r.uniform(.55, .95)); e.z *= squash
            j = n if k == 0 else r.choice([n - 1, n - 2])
            grow(pts[j], e.normalized(), l * r.uniform(.64, .82), rad[j] * (.86 if k == 0 else .64), dep - 1, .2 if k == 0 else 1.)
    # the trunk runs on up into a leader, limbs leaving it at different heights; it flares into roots at the ground
    N = 16; top = trunk + reach * .9; path = [Vector((.07 * math.sin(i / N * 4 + seed), .08 * math.sin(i / N * 3.1), top * i / N - .04)) for i in range(N + 1)]
    path = [Vector((q.x - path[0].x, q.y - path[0].y, q.z)) for q in path]
    ys = [0, .035, .08, .15, .26, .42] + [.42 + (top - .42) * k / 13 for k in range(1, 14)]

    def at(z):
        f = max(0, min(N - 1e-6, z / top * N)); i = int(f)
        return path[i].lerp(path[i + 1], f - i)
    pts = [at(z) for z in ys]; pts[0].z = -.05
    thick = lambda z: girth * (1 - .30 * min(1, z / trunk) - .42 * max(0, (z - trunk) / (top - trunk)))
    W.limb(pts, [thick(z) for z in ys], 24, max(1, round(girth * 6)), lambda z, a: 1 + math.exp(-max(0, z) * 5.5) * (.45 + 1.0 * max(0, math.cos(a * 5 + seed)) ** 2) + .05 * math.sin(a * 3 + z * 1.6) + .03 * math.sin(a * 7 - z * 2.7))
    for k in range(limbs):
        a = TAU * (k * .382 + r.random() * .06); z = trunk + reach * .75 * k / limbs
        lean = spread * (1.15 - .45 * k / limbs)
        grow(at(z) - Vector((0, 0, .05)), Vector((lean * math.cos(a), lean * math.sin(a), 1)).normalized(), reach * r.uniform(.88, 1.12) * (1 - .18 * k / limbs), thick(z) * r.uniform(.50, .60), depth)
    grow(at(top) - Vector((0, 0, .04)), Vector((.08, -.05, 1)).normalized(), reach * .85, thick(top), depth - 1, 0)
    # sprays of leaves on the twigs, as many in every part of the crown
    P = np.array([tuple(p) for p, _ in tips]); cell = {}
    for i, q in enumerate(P):
        cell.setdefault(tuple(np.floor(q / .55).astype(int)), []).append(i)
    cells = list(cell.values()); ctr = Vector(P.mean(0)) - Vector((0, 0, .8)); v, f, u, nn = [], [], [], []
    for i in range(count):
        c = cells[i % len(cells)]; p, d = tips[c[r.randrange(len(c))]]
        away = (p - ctr).normalized()
        d = (d * .55 + away * .45 + Vector((r.gauss(0, .55), r.gauss(0, .55), r.gauss(-.05, .38)))).normalized()
        p = p + Vector((r.gauss(0, .07), r.gauss(0, .07), r.gauss(0, .06))) - d * .06
        up = Vector((r.gauss(0, .45), r.gauss(0, .45), 1)); sd = d.cross(up).normalized(); n = sd.cross(d)
        L = size * r.uniform(.72, 1.22); q4 = r.randrange(4); U, V = (q4 % 2) * .5, (q4 // 2) * .5; k0 = len(v); fold = r.uniform(.10, .26); hang = r.uniform(.10, .34)
        for t in (0, .5, 1):
            b = p + d * L * t - Vector((0, 0, 1)) * L * hang * t * t
            for e in (-.5, 0, .5):
                v.append(b + sd * L * e + n * L * fold * abs(e) * 2 * (.5 + t * .5)); u.append((U + (e + .5) * .5, V + t * .5))
                nn.append((n * (1 if n.dot(away) >= 0 else -1) * .40 + away * .55 + sd * e * .35 + Vector((0, 0, .15))).normalized())
        for a in (0, 3):
            for b in (0, 1):
                f.append((k0 + a + b, k0 + a + b + 1, k0 + a + b + 4, k0 + a + b + 3))
    me = bpy.data.meshes.new('leaves'); me.from_pydata([tuple(q) for q in v], [], f); me.materials.append(sprays(kind, tint, wide, seed))
    ul = me.uv_layers.new(name='UVMap').data
    for lp in me.loops:
        ul[lp.index].uv = u[lp.vertex_index]
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.update(); me.normals_split_custom_set_from_vertices([tuple(n) for n in nn])
    return [W.build(C.pbr('nt_bark_' + kind, asset='Bark012', tint=bark, mix=.55, rough=.95, normal=1.3, size=1024, nsize=1024)), C.link(bpy.data.objects.new('leaves', me))]


TREES = {  # a tall open gum and a broad fig: the two that line the streets
    'street_gum': lambda: tree(23, 'gum', 2.3, .17, 6, .62, 1.50, 3, 2900, .62, 1.0, (1.02, 1.06, .62, .35), .92, (.36, .31, .26)),
    'street_fig': lambda: tree(11, 'fig', 1.9, .24, 7, 1.05, 1.60, 3, 3200, .58, .72, (.80, 1.0, .60, .45), 1.25, (.33, .30, .27)),
    # the flowering pear of narrow pavements: limbs going steeply up, an upright egg of small glossy leaves, half as wide as it is tall (Eastside, 2026-12-27)
    'street_pear': lambda: tree(41, 'pear', 1.75, .115, 12, .36, 1.42, 3, 3400, .54, 1.7, (.72, 1.0, .46, .42), .95, (.30, .275, .25))}


def noise(w, h, fx, fy, rng, octaves=4):
    """tiling value noise, 0..1"""
    out = np.zeros((h, w)); amp, tot = 1., 0.
    for _ in range(octaves):
        g = rng.random((fy, fx)); y = np.arange(h) / h * fy; x = np.arange(w) / w * fx
        yi, xi = y.astype(int), x.astype(int); ty, tx = y - yi, x - xi
        ty, tx = (ty * ty * (3 - 2 * ty))[:, None], (tx * tx * (3 - 2 * tx))[None]
        a, b = g[yi][:, xi], g[yi][:, (xi + 1) % fx]; c, d = g[(yi + 1) % fy][:, xi], g[(yi + 1) % fy][:, (xi + 1) % fx]
        out += amp * ((a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty)
        tot += amp; amp *= .5; fx *= 2; fy *= 2
    return out / tot


def palm_bark(royal):
    """A palm has no bark that splits like an oak's: a smooth grey stem with a scar ring where every old frond fell, close and uneven on a
    coconut, faint and far apart on a royal, with hairline cracks up and down and pale lichen. One picture goes once round the trunk."""
    W, H = 1024, 1024
    rng = np.random.default_rng(7 if royal else 3)
    n = 9 if royal else 13                                     # rings in one height of the picture (2.4 m / 1.2 m)
    y = (np.arange(H) / H)[:, None] * np.ones((1, W))
    wob = (noise(W, H, 4, 3, rng, 3) - .5) * (.10 if royal else .55) / n * 1.3
    edge = (np.arange(n) + (rng.random(n) - .5) * .5) / n       # uneven spacing
    d = np.full((H, W), 9.); age = np.zeros((H, W))
    for k, e in enumerate(edge):                               # signed distance above the nearest scar, wrapping
        q = (y + wob - e + .5) % 1 - .5
        near = np.abs(q) < np.abs(d); d = np.where(near, q, d); age = np.where(near, rng.random(), age)
    d *= n
    lip = np.exp(-(d / .085) ** 2); under = np.exp(-((d + .17) / .10) ** 2)
    fine = noise(W, H, 90, 5, rng, 3); crack = np.clip((noise(W, H, 46, 4, rng, 4) - .60) * 7, 0, 1)
    mott = noise(W, H, 6, 5, rng, 5); lich = np.clip((noise(W, H, 9, 8, rng, 5) - .56) * 6, 0, 1); grain = rng.random((H, W))
    s = .45 if royal else 1.
    hgt = .5 + s * (.30 * lip - .34 * under) - crack * .30 * s + (fine - .5) * .22 * s + (grain - .5) * .04
    a, b = ((.40, .385, .36), (.58, .565, .535)) if royal else ((.235, .20, .165), (.47, .425, .365))
    t = np.clip(.15 + .75 * mott + (fine - .5) * .5, 0, 1)[..., None]
    col = np.array(a) * (1 - t) + np.array(b) * t
    col = col * (1 - .52 * s * under[..., None]) * (1 + .16 * s * lip[..., None]) * (1 - .5 * s * crack[..., None])
    col = col * (1 - .35 * lich[..., None]) + np.array((.60, .61, .55)) * .35 * lich[..., None]
    col *= .95 + .1 * grain[..., None]
    gx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) * 5; gy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) * 5
    nz = 1 / np.sqrt(gx * gx + gy * gy + 1); nrm = np.stack([-gx * nz * .5 + .5, -gy * nz * .5 + .5, nz * .5 + .5], -1)
    nm = 'nt_bark_royal' if royal else 'nt_bark_coco'

    def img(tag, rgb, data):
        im = bpy.data.images.new(nm + tag, W, H)
        im.colorspace_settings.name = 'Non-Color' if data else 'sRGB'
        px = np.ones((H, W, 4), np.float32); px[..., :3] = np.clip(rgb, 0, 1)
        im.pixels.foreach_set(px.ravel()); im.pack()
        return im
    m = bpy.data.materials.new(nm); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; bs = N['Principled BSDF']
    bs.inputs['Roughness'].default_value = .88
    c = N.new('ShaderNodeTexImage'); c.image = img('', np.clip(col, 0, 1) ** (1 / 1.35), False); L.new(c.outputs['Color'], bs.inputs['Base Color'])
    q = N.new('ShaderNodeTexImage'); q.image = img('_n', nrm, True); k = N.new('ShaderNodeNormalMap')
    L.new(q.outputs['Color'], k.inputs['Color']); L.new(k.outputs['Normal'], bs.inputs['Normal'])
    return m


def palm(name):
    """tools/city/palms.py's own palm, its trunk in a palm's ringed bark"""
    bpy.ops.import_scene.gltf(filepath=os.path.join(PH, name, name + '.gltf'))
    obs = [o for o in bpy.data.objects if o.type == 'MESH']
    bark = palm_bark('royal' in name)
    for o in obs:
        o.data.transform(o.matrix_world)
        o.matrix_world = Matrix()
        if 'trunk' in o.data.materials[0].name:
            o.data.materials[0] = bark
            for a in list(o.data.color_attributes):
                o.data.color_attributes.remove(a)
    return obs


def main():
    a = C.args()
    want = [n for n in a if n != 'look'] or [*TREES, 'palm_coconut', 'palm_coconut_b', 'palm_royal']
    for nm in want:
        C.reset(); C.MATS.clear(); random.seed(nm)
        obs = TREES[nm]() if nm in TREES else palm(nm)
        if 'look' in a:
            o = C.join(obs, nm)
            print('TRIS', nm, C.tri_count(o), 'size', [round(x, 2) for x in o.dimensions])
            RS.shoot(o, 'nt_' + nm, [((7, -15, 1.7), (0, 0, 6.6 if 'palm' in nm else 3.6), 22 if 'palm' in nm else 32), ((1.6, -3.0, 1.6), (0, 0, 2.6), 28), ((3, -5, 1.7), (1.2, 0, 10) if 'palm' in nm else (.4, 0, 4.4), 24)])
            continue
        if nm in TREES:
            d = os.path.join(PH, nm); os.makedirs(d, exist_ok=True)
            bpy.ops.object.select_all(action='DESELECT')
            for o in obs: o.select_set(True)
            bpy.ops.export_scene.gltf(filepath=os.path.join(d, nm + '.gltf'), export_format='GLTF_SEPARATE', use_selection=True, export_apply=True, export_image_format='AUTO')
        if nm in TREES:
            o = C.join(obs, nm); C.export_glb(o, os.path.join(C.OUT_DIR, 'nt_' + nm + '.glb'), quality=86)
        else:
            C._select_only(obs[0])
            for o in obs: o.select_set(True)
            p = os.path.join(C.OUT_DIR, 'nt_' + nm + '.glb')
            bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', use_selection=True, export_apply=True, export_image_format='JPEG', export_image_quality=86, export_vertex_color='ACTIVE')
            C.quantize(p)
        print('DONE', nm, os.path.getsize(os.path.join(C.OUT_DIR, 'nt_' + nm + '.glb')) / 1e6, 'MB')


main()
