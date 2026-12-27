"""The city's wild animals: museum scans of real ones under open licences (makers named in src/credits.js), cut off their stands and made light.
    .tools/blender.sh -b -t 3 --python tools/creatures/wild.py -- goose [see]    writes assets/models/creatures/wild_goose.glb: 'stand' (on the ground), 'fly' (legs up, neck out), 'wing' (its left one), and the line in wild.json
Numbers are in the scan's own height with its stand, x forward, read off out/wildgrid.py. src/wildlife.js moves them."""
import os, sys, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bpy, bmesh
import bake as BK
from bake import C, OUT, select, pts, smooth, lap
SRC = os.path.join(C.ROOT, 'scratch', 'office-look3', 'out', 'anisrc'); WILD = os.path.join(OUT, 'wild.json')
# yaw: the scan's heading. cut: x, z, slope of the stand's top. tall: metres standing. neck: where it bends. belly: legs below. web: webbed feet. pitch: how far the body tips to fly level. wing: span of one, its breadth
D = {
 'goose': dict(src='50f4ace9', yaw=-2.1526, cut=(.18, .122, 0), tall=.74, neck=(.60, .70), belly=.40, foot='web', pitch=2, bend=72, wing=(.72, .27), up=(.33, .27, .22), tip=(.09, .075, .07), low=(.62, .58, .52)),
 'redhead': dict(src='14f196c2', yaw=-.6453, cut=(-.13, .078, 0), tall=.36, neck=(.08, .66), belly=.17, foot='web', pitch=36, bend=62, wing=(.36, .13), up=(.46, .46, .46), tip=(.22, .21, .21), low=(.80, .80, .79)),
 'shoveler': dict(src='9dc987a5', yaw=-2.4094, cut=(-.08, .108, -.03), tall=.34, neck=(.40, .70), belly=.27, foot='web', pitch=17, bend=48, wing=(.35, .12), up=(.40, .50, .64), tip=(.16, .14, .13), low=(.82, .80, .77)),
 'gull': dict(src='cb1b6006', yaw=-.9985, cut=(.12, .150, -.15), tall=.42, neck=(.45, .80), belly=.38, foot='web', pitch=24, bend=26, wing=(.64, .17), up=(.66, .68, .71), tip=(.06, .06, .065), low=(.93, .93, .92)),
 'crow': dict(src='56e3d41f', yaw=-.6344, cut=(.20, .315, -.10), tall=.215, neck=(.78, .80), belly=.47, foot='toes', pitch=8, bend=-6, wing=(.43, .20), up=(.035, .034, .042), tip=(.022, .022, .026), low=(.05, .05, .055)),
 'pigeon': dict(src='cc36e7c5', yaw=2.7553, cut=(-.04, .088, -.03), tall=.27, neck=(.24, .72), belly=.20, foot='toes', pitch=30, bend=44, wing=(.31, .13), up=(.52, .55, .60), tip=(.20, .21, .24), low=(.80, .82, .85), dye='pigeon'),
 'rabbit': dict(src='48caf8a6', yaw=-2.5092, cut=(.0, .165, 0), tall=.25, neck=(.18, .72), belly=.25, foot=None, dye='rabbit')}


def paint(kind, P, N):
    """a wild one's colours laid over a white one's own feathers or fur (the photo's light and dark stay)"""
    x, y, z = P.T; c = np.ones((len(P), 3)); L = lambda a, b, k: a + (np.array(b) - a) * k[:, None]
    if kind == 'pigeon':
        c[:] = (.55, .58, .64); c = L(c, (.30, .33, .39), smooth((z - .70) / .14)); ring = smooth((z - .50) / .10) * (1 - smooth((z - .74) / .10)) * smooth((x - .0) / .15)
        sh = .5 + .5 * np.sin(z * 34 + x * 11); c = L(c, (.16, .46, .36), ring * sh * .85); c = L(c, (.44, .25, .46), ring * (1 - sh) * .85)
        side = smooth((np.abs(y) - .10) / .05); s = -x * .86 + (z - .45) * .5
        for a in (.17, .30): c = L(c, (.13, .14, .16), side * smooth((s - a) / .018) * (1 - smooth((s - a - .055) / .018)) * (z > .22))
        c = L(c, (.16, .17, .19), smooth((-x - .72) / .05)); c = L(c, (.72, .74, .78), smooth((-x - .28) / .08) * (1 - smooth((-x - .42) / .08)) * smooth((N[:, 2] - .2) / .3) * .7); c = L(c, (.95, .42, .36), smooth((.19 - z) / .03) * (np.abs(x + .04) < .16)); c = L(c, (.33, .32, .32), smooth((x - .39) / .02) * (z > .80))
    else:
        c[:] = (.44, .37, .29); c = L(c, (.86, .80, .72), smooth((-N[:, 2] - .25) / .5) * .9 * (z < .6)); c = L(c, (.50, .34, .22), smooth((.10 - np.hypot(x - .16, z - .76)) / .06) * .7); c = L(c, (.97, .95, .92), smooth((-x - .40) / .05) * (z < .42)); g = np.sin(x * 97 + y * 61) * np.sin(z * 113 + x * 41); c *= (1 + .10 * g)[:, None]; c = L(c, (.44, .33, .25), smooth((z - .86) / .06) * .6)
    return np.clip(c, 0, 1)


def feather(d, n=256, m=128):
    """the wing's picture: across = shoulder to tip, up = back edge to front; left half is the top, right half the underside"""
    v, u = np.mgrid[0:m, 0:n]; under = u >= n // 2; s = (u % (n // 2)) / (n // 2 - 1); t = v / (m - 1); r = np.random.default_rng(5); up, tip, low = (np.array(d[k]) for k in ('up', 'tip', 'low'))
    k = s * 17 + (1 - t) * .8 * s; f = k % 1; shade = .80 + .26 * np.sin(np.clip(f, 0, 1) * np.pi) ** .6; rows = np.where(t > .55, .90 + .12 * np.sin((t * 26 + np.floor(s * 30) * .5 % 1) * np.pi) ** 2, 1); q = smooth((s - .62) / .2) * (1 - smooth((t - .82) / .1)); base = np.where(under[..., None], low, up)
    c = base * (1 - q[..., None] * np.where(under, .45, 1.)[..., None]) + tip * (q * np.where(under, .45, 1.))[..., None]; c = c + (tip - c) * ((1 - smooth((t - .02) / .10)) * .55)[..., None]; c = c * (shade * rows)[..., None] * (1 + r.normal(0, .02, (m, n)))[..., None]
    im = bpy.data.images.new('wing', n, m); im.pixels.foreach_set(np.dstack([np.clip(c, 0, 1), np.ones((m, n))]).astype(np.float32).ravel()); im.pack(); return im


def wing(name, d):
    """one wing, held out to +Y from the shoulder: a cambered plate that narrows, the hand swept back, feathers fingered at the tip"""
    S, B = d['wing']; V, F, U = [], [], []; n = 13
    fr = lambda s: .30 * B * math.sin(min(1, s * 2.1) * math.pi * .5) - 1.05 * B * max(0, s - .42) ** 1.4 * 1.6
    for side in (0, 1):
        b = len(V)
        for i in range(n):
            s = i / (n - 1); ch = B * (1 - .18 * s) if s < .55 else B * (.901 - 1.5 * (s - .55) ** 1.35); ch = max(ch, .16 * B); a = fr(s)
            for j in range(5): t = j / 4; V.append((a - ch * (1 - t) + (.0 if j else -.07 * B * (i % 2) * (s > .4)), s * S, .10 * B * math.sin(t * math.pi) * (1 - .6 * s) - (.004 * S if side else 0))); U.append(((s * .5 * .98 + .005) + .5 * side, t * .97 + .015))
        for i in range(n - 1):
            for j in range(4): q = (b + i * 5 + j, b + i * 5 + j + 1, b + (i + 1) * 5 + j + 1, b + (i + 1) * 5 + j); F.append(q[::-1] if side == 0 else q)
    me = bpy.data.meshes.new('wing'); me.from_pydata(V, [], F); uv = me.uv_layers.new(name='UVMap')
    for l in me.loops: uv.data[l.index].uv = U[l.vertex_index]
    mt = BK.baked(name + '_wing', {'color': feather(d)}); mt.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .8; me.materials.append(mt); me.update(); o = bpy.data.objects.new('wing', me); bpy.context.scene.collection.objects.link(o)
    bm = bmesh.new(); bm.from_mesh(me); up = sum(f.normal.z for f in bm.faces[:(n - 1) * 4]); up < 0 and bmesh.ops.reverse_faces(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); C.set_smooth(o); return o


def feet(ob, d, legs, unit):
    """toes where the stand's cut took them: webbed or bare, the colour of the leg itself"""
    me = ob.data; uv = me.uv_layers.active.data; P = pts(ob); V, F, U = [], [], []
    vuv = {}
    for l in me.loops: vuv.setdefault(l.vertex_index, uv[l.index].uv[:])
    for c in legs:
        near = np.argsort(np.linalg.norm(P - np.array([c[0], c[1], .05]), axis=1))[:12]; q = vuv[int(near[0])]; L = d['toe'] * unit; b = len(V); w = .16 * L; T = []
        for a, ln in ((-.55, .88), (0, 1.), (.55, .88), (math.pi, .42)):
            t = np.array([math.cos(a), math.sin(a)]); p = np.array([-t[1], t[0]]); T.append(len(V) - b)
            for r, wd, h in ((0, w * .8, .16 * L), (.5 * ln * L, w * .6, .11 * L), (ln * L, w * .3, .03 * L)): V += [(c[0] + t[0] * r + p[0] * wd, c[1] + t[1] * r + p[1] * wd, .003), (c[0] + t[0] * r, c[1] + t[1] * r, h), (c[0] + t[0] * r - p[0] * wd, c[1] + t[1] * r - p[1] * wd, .003)]
            for k in (0, 3): z = b + T[-1] + k; F += [(z, z + 3, z + 4, z + 1), (z + 1, z + 4, z + 5, z + 2)]
        if d['foot'] == 'web': i, j, k = (b + t for t in T[:3]); F += [(i + 1, i + 7, j + 7, j + 1), (j + 1, j + 7, k + 7, k + 1)]
        U += [q] * (len(V) - b)
    m2 = bpy.data.meshes.new('feet'); m2.from_pydata(V, [], F); u2 = m2.uv_layers.new(name=me.uv_layers.active.name)
    for l in m2.loops: u2.data[l.index].uv = U[l.vertex_index]
    m2.materials.append(me.materials[0]); o = bpy.data.objects.new('feet', m2); bpy.context.scene.collection.objects.link(o); select(o, ob, active=ob); bpy.ops.object.join(); return ob


def run(k, see):
    d = D[k]; name = 'wild_' + k; C.reset(); bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, d['src'] + '.glb')); O = [o for o in bpy.data.objects if o.type == 'MESH']; O.sort(key=lambda o: -len(o.data.polygons)); ob = O[0]
    if k == 'pigeon' and len(O) > 1: select(*O[1:], ob, active=ob); bpy.ops.object.join()
    W = np.array(ob.matrix_world); me = ob.data.copy(); mats = list(me.materials); tex = max((i for i in bpy.data.images if i.size[0] > 8), key=lambda i: i.size[0]); print([(i.name, tuple(i.size)) for i in bpy.data.images], len(mats))
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    for q in list(bpy.data.objects):
        if q != ob: bpy.data.objects.remove(q)
    P = pts(ob) if False else np.array([v.co[:] for v in me.vertices]); P = P @ W[:3, :3].T + W[:3, 3]; P[:, 2] -= P[:, 2].min(); H = P[:, 2].max(); b = P[(P[:, 2] > H * .35) & (P[:, 2] < H * .75)]; c = b[:, :2].mean(0); ca, sa = math.cos(d['yaw']), math.sin(d['yaw']); P[:, :2] = (P[:, :2] - c) @ np.array([[ca, sa], [-sa, ca]]).T; P /= H; print('span', P.min(0).round(2), P.max(0).round(2))
    me.vertices.foreach_set('co', P.ravel()); me.update(); x0, z0, sl = d['cut']
    # off the stand: a cut along its top, and only the biggest piece is kept
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); n = (-sl, 0, 1); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(x0, 0, z0), plane_no=n, clear_inner=True); bm.verts.ensure_lookup_table()
    seen = set(); best = []
    for v in bm.verts:
        if v.index in seen or v.index < 0: continue
        st, comp = [v], []; seen.add(v.index)
        while st:
            a = st.pop(); comp.append(a)
            for e in a.link_edges: w = e.other_vert(a); w.index not in seen and (seen.add(w.index), st.append(w))
        if len(comp) > len(best): best = comp
    keep = set(best); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v not in keep], context='VERTS'); bm.to_mesh(me); bm.free(); P = np.array([v.co[:] for v in me.vertices])
    x, z = P[:, 0] - x0, P[:, 2] - z0; a = math.atan(sl); P[:, 0], P[:, 2] = x * math.cos(a) + z * math.sin(a) + x0, -x * math.sin(a) + z * math.cos(a)            # level again
    drop = z0; low = P[P[:, 2] < .012]; legs = []
    if d['foot']:
        for s in (1, -1): q = low[(low[:, 1] * s > 0) & (np.abs(low[:, 0] - x0) < .2)]; legs.append(q[:, :2].mean(0) if len(q) else np.array([x0, s * .1]))
        print('legs', [l.round(3) for l in legs])
    unit = d['tall'] / P[:, 2].max(); d = dict(d, toe={'goose': .13, 'gull': .15, 'redhead': .16, 'shoveler': .14, 'crow': .15, 'pigeon': .13}.get(k, .1))
    me.vertices.foreach_set('co', P.ravel()); me.update()
    if d['foot']: ob = feet(ob, d, legs, 1.0); me = ob.data
    if 'dye' in d:
        P = np.array([v.co[:] for v in me.vertices]); N = np.array([v.normal[:] for v in me.vertices]); Q = P + np.array([0, 0, drop]); col = paint(d['dye'], Q, N); at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.c_[col ** 2.2, np.ones(len(col))].astype(np.float32).ravel()); me.color_attributes.active_color = at
    im = tex.copy(); im.name = name + '_c'; im.scale(512, 512); im.pack(); mt = BK.baked(name + '_coat', {'color': im}); mt.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .82; me.materials.clear(); me.materials.append(mt); [setattr(f, 'material_index', 0) for f in me.polygons]; me.uv_layers.active.name = 'UVMap'
    def light(o, want): t = C.tri_count(o); s = o.modifiers.new('d', 'DECIMATE'); s.ratio = min(1, want / t); s.use_collapse_triangulate = True; o = C.apply_mods(o); C.set_smooth(o); return o
    fly = None; nx, nz = d['neck']; nz -= drop; by = d['belly'] - drop
    if 'wing' in d:
        fly = C.dup(ob, 'fly'); bm = bmesh.new(); bm.from_mesh(fly.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < by - .02 and abs(v.co.x - x0) < .26 and (v.co.z < .06 or abs(v.co.x - x0) < .14)], context='VERTS'); bm.to_mesh(fly.data); bm.free(); P = np.array([v.co[:] for v in fly.data.vertices])
        up = smooth(((P[:, 0] - nx) * .5 + (P[:, 2] - nz) * .86 + .10) / .20); q = math.radians(d['bend']); X, Z = P[:, 0] - nx, P[:, 2] - nz; aa = up * q; P[:, 0], P[:, 2] = X * np.cos(aa) + Z * np.sin(aa) + nx, -X * np.sin(aa) + Z * np.cos(aa) + nz   # neck out
        q = math.radians(d['pitch']); mx, mz = P[:, 0].mean(), P[:, 2].mean(); X, Z = P[:, 0] - mx, P[:, 2] - mz; P[:, 0], P[:, 2] = X * math.cos(q) + Z * math.sin(q), -X * math.sin(q) + Z * math.cos(q); fly.data.vertices.foreach_set('co', (P * unit).ravel()); fly.data.update(); fly = light(fly, 1100); fly.name = 'fly'
        wg = wing(name, d); hi = P[np.abs(P[:, 1]) > np.percentile(np.abs(P[:, 1]), 90)]; sho = [round(float(v) * unit, 4) for v in (np.percentile(P[:, 0], 62), np.percentile(np.abs(P[:, 1]), 80), np.percentile(P[:, 2], 72))]
    P = np.array([v.co[:] for v in me.vertices]) * unit; me.vertices.foreach_set('co', P.ravel()); me.update(); ob = light(ob, 2600); ob.name = 'stand'
    L = [ob] + ([fly, wg] if fly else [])
    # x forward here is z forward in the game
    for o in L: q = np.array([v.co[:] for v in o.data.vertices]); o.data.vertices.foreach_set('co', np.c_[q[:, 1], -q[:, 0], q[:, 2]].ravel()); o.data.update()
    select(*L); f = os.path.join(OUT, name + '.glb'); bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', use_selection=True, export_image_format='JPEG', export_image_quality=86, export_yup=True, export_animations=False, export_materials='EXPORT', export_vertex_color='ACTIVE' if 'dye' in d else 'NONE')
    cat = json.load(open(WILD)) if os.path.exists(WILD) else {}; cat[k] = dict(file=name + '.glb', tall=d['tall'], neck=[round(nz * unit, 4), round(nx * unit, 4)], belly=round(by * unit, 4), leg=round(x0 * unit, 4), web=d['foot'] == 'web', **(dict(shoulder=[sho[1], sho[2], sho[0]], span=d['wing'][0]) if fly else {})); json.dump(cat, open(WILD, 'w'), indent=1); lap(f"{name} {[C.tri_count(o) for o in L]} tris {os.path.getsize(f) / 1e6:.2f} MB {cat[k]}")


if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]
    for k in (D if a[0] == 'all' else [q for q in a if q in D]): run(k, 'see' in a)
