"""Real cars only (owner, 2026-12-27: "Real cars only. change name and few things like gta does"): each car starts from one openly licensed
model of ONE real car (CARS.md says which, whose, and the licence), then becomes our own: our maker's badge, our plate, our wheels, changed
grille / lamps / trim / stance, every real mark taken off. The real names stay in CARS.md, never here or in the game.

    /home/runner/workspace/.tools/blender.sh -b -t 3 --python tools/vehicles/real.py -- h_kaiser [r_kaiser ...] [...]
    pictures: out/fixtures/<id>_a.png (front) _b (rear) _c (side)

h_<id> = the showroom car (see-through glass, full detail), r_<id> = the same car for the streets (lighter, dark glass). What each source
part becomes is in real_specs.py (numbers from survey.py). The nose is found from the lamps, the wheels from the tyres, the scale from the length.
"""
import os, sys, math
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy, bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
import vehicles as V
import hero as H
import survey as S
from vehicles import C

SRC = os.path.join(S.ROOT, 'out', 'carsrc')
INSIDE = {'dark', 'leather', 'leather2', 'wood', 'screen'}
WHEELS = {'tyre', 'rim', 'rimd', 'disc', 'caliper', 'chrome', 'plast', 'gloss', 'lug'}
# how the triangles are shared out when a car has more than its budget: slot -> weight
SHARE = {'paint': 9, 'paint2': 2, 'paint3': 2, 'chrome': 3, 'gloss': 2.5, 'plast': 2.5, 'dark': 2.5, 'leather': 2, 'mesh': 1.5, 'under': .8, 'well': .8, 'clear': 1}


def soup(f):
    """Every triangle of the file by material: corners and shading normals in Blender's axes (z up), nose not yet turned."""
    import json, struct
    b = open(f, 'rb').read()
    L, = struct.unpack('<I', b[12:16])
    j, B, T = json.loads(b[20:20 + L]), b[28 + L:], {}

    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t, k = S.CT[a['componentType']]; n = S.NC[a['type']]
        o, w = v.get('byteOffset', 0) + a.get('byteOffset', 0), np.dtype(t).itemsize
        st = v.get('byteStride') or w * n
        r = np.frombuffer(B, t, a['count'] * n, o).reshape(-1, n) if st == w * n else np.ndarray((a['count'], n), t, B, o, (st, w))
        return r / k if a.get('normalized') else r

    def go(i, M):
        n = j['nodes'][i]; M = M @ S.mat(n)
        if 'mesh' in n:
            for p in j['meshes'][n['mesh']]['primitives']:
                if p.get('mode', 4) != 4: continue
                P = acc(p['attributes']['POSITION']) @ M[:3, :3].T + M[:3, 3]
                I = (acc(p['indices']).reshape(-1) if 'indices' in p else np.arange(len(P))).astype(int)
                if 'NORMAL' in p['attributes']:
                    N = acc(p['attributes']['NORMAL']) @ np.linalg.inv(M[:3, :3])
                    N = N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)
                else: N = np.zeros_like(P)
                a, m = P[I].reshape(-1, 3, 3), N[I].reshape(-1, 3, 3)
                if np.linalg.det(M[:3, :3]) < 0: a, m = a[:, ::-1], m[:, ::-1]
                T.setdefault(p.get('material', -1), []).append((a, m))
        for c in n.get('children', []): go(c, M)
    for r in j['scenes'][j.get('scene', 0)]['nodes']: go(r, np.eye(4))
    ax = lambda q: np.stack([q[..., 0], -q[..., 2], q[..., 1]], -1)
    return {k: (ax(np.concatenate([a for a, _ in v])), ax(np.concatenate([m for _, m in v]))) for k, v in T.items()}


def place(T, s):
    """Turned nose to -Y, true size, centred, tyres on the ground. Returns (parts by slot, wheels [(x, y, r, width)])."""
    T = {k: v for k, v in T.items() if k in s['map'] and s['map'][k] != 'X'}
    if s.get('crop'): T = {k: tuple(q[s['crop'](v[0].mean(1))] for q in v) for k, v in T.items()}
    P = np.concatenate([v[0].reshape(-1, 3) for v in T.values()])
    lo, hi = P.min(0), P.max(0)
    turn = [np.eye(3)]
    if hi[0] - lo[0] > hi[1] - lo[1]: turn.append(np.array([[0, 1, 0], [-1, 0, 0], [0, 0, 1.]]))
    R = turn[-1]
    mid = lambda ks: np.concatenate([T[k][0].reshape(-1, 3) @ R.T for k in ks])[:, 1].mean()
    P = P @ R.T
    c = (P[:, 1].min() + P[:, 1].max()) / 2
    front = s.get('nose')
    if front is None:
        hd = [k for k in T if s['map'][k] in ('head', 'lens')]; tl = [k for k in T if s['map'][k] in ('lensr', 'tail')]
        front = mid(hd) - (mid(tl) if tl else c) if hd else c - mid(tl)
    if front > 0: R = np.diag([-1, -1, 1.]) @ R
    P = np.concatenate([v[0].reshape(-1, 3) for v in T.values()]) @ R.T
    lo, hi = P.min(0), P.max(0)
    k = s['L'] / (hi[1] - lo[1])
    ty = np.concatenate([T[m][0].reshape(-1, 3) for m in T if s['map'][m] == 'tyre']) @ R.T
    bottom = np.percentile(ty[:, 2], .5) if len(ty) else lo[2]
    o = np.array([(np.percentile(ty[:, 0], 1) + np.percentile(ty[:, 0], 99)) / 2, (lo[1] + hi[1]) / 2, bottom])
    T = {m: ((v[0] @ R.T - o) * k, v[1] @ R.T) for m, v in T.items()}
    ty = (ty - o) * k
    W = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            q = ty[(ty[:, 0] * sx > .3) & (ty[:, 1] * sy > .3)]
            z0, z1 = np.percentile(q[:, 2], .3), np.percentile(q[:, 2], 99.7)
            top = q[np.abs(q[:, 2] - z1) < .05]                       # a steered wheel is measured at its crown
            W.append([sx, np.median(top[:, 1]) if len(top) else np.median(q[:, 1]), (z1 - z0) / 2, np.percentile(np.abs(q[:, 0]), 99.5), np.percentile(np.abs(q[:, 0]), .5)])
    for i in (0, 1):                                                  # left and right alike
        a, b = W[i], W[i + 2]
        for n in (1, 2, 3, 4): a[n] = b[n] = (a[n] + b[n]) / 2
    return T, W


def bucket(T, s, W):
    """Source parts -> our slots; whatever turns with the source's own wheels goes, ours take their place."""
    out, L = {}, s['L']
    for m, (P, N) in T.items():
        c = P.mean(1); x, u, h = np.abs(c[:, 0]), c[:, 1] / L + .5, c[:, 2]
        rule = s['map'][m]
        keep = np.ones(len(P), bool)
        first = rule if isinstance(rule, str) else rule[-1]
        if not s.get('src_wheels') and first not in ('paint', 'under', 'well'):
            for sx, y, r, x1, x0 in W:
                keep &= ~((np.hypot(P[..., 1] - y, P[..., 2] - r).max(1) < r * 1.03) & (P[..., 0] * sx > x0 - .12).all(1))
        if first == 'tyre' and not s.get('src_wheels'): continue
        slot = np.full(len(P), first, object)
        if not isinstance(rule, str):
            for cond, to in reversed(rule[:-1]): slot[cond(x, u, h)] = to
        for q in set(slot):
            k = (slot == q) & keep
            if q != 'X' and k.any(): out.setdefault(q, []).append((P[k], N[k]))
    return {q: (np.concatenate([a for a, _ in v]), np.concatenate([b for _, b in v])) for q, v in out.items()}


def solid(name, P, N, mat, weld=2e-5):
    """Triangles -> a welded mesh that keeps the source's own shading."""
    g = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); a = np.linalg.norm(g, axis=1); ok = a > 1e-12
    P, N, g = P[ok], N[ok], g[ok]
    back = (g * N.sum(1)).sum(1) < 0
    P[back], N[back] = P[back][:, ::-1], N[back][:, ::-1]
    key, inv = np.unique(np.round(P.reshape(-1, 3) / weld).astype(np.int64), axis=0, return_inverse=True)
    F = inv.reshape(-1, 3)
    ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])
    _, one = np.unique(np.sort(F, 1), axis=0, return_index=True)
    k = np.zeros(len(F), bool); k[one] = True; k &= ok
    F, N = F[k], N[k]
    me = bpy.data.meshes.new(name)
    n = len(F)
    me.vertices.add(len(key)); me.vertices.foreach_set('co', (key * weld).astype(np.float32).ravel())
    me.loops.add(n * 3); me.loops.foreach_set('vertex_index', F.astype(np.int32).ravel())
    me.polygons.add(n); me.polygons.foreach_set('loop_start', np.arange(0, n * 3, 3, dtype=np.int32))
    me.update(calc_edges=True)
    me.polygons.foreach_set('use_smooth', np.ones(n, bool))
    me.materials.append(mat)
    ob = C.link(bpy.data.objects.new(name, me))
    N = N.reshape(-1, 3)
    if np.abs(N).sum() > 1: me.normals_split_custom_set(N.astype(np.float32))
    else: C.smooth_by_angle(ob, 35)
    return ob


def thin(ob, want):
    n = C.tri_count(ob)
    if n <= want * 1.05: return ob
    lo = C.dup(ob, ob.name + '_t')
    d = lo.modifiers.new('d', 'DECIMATE'); d.ratio = want / n; d.use_collapse_triangulate = True
    t = lo.modifiers.new('n', 'DATA_TRANSFER'); t.object = ob; t.use_loop_data = True; t.data_types_loops = {'CUSTOM_NORMAL'}; t.loop_mapping = 'POLYINTERP_NEAREST'
    lo = C.apply_mods(lo)
    bpy.data.objects.remove(ob)
    return lo


def shares(n, budget):
    left, out, open_ = budget, {}, dict(n)
    while open_:
        w = sum(SHARE.get(k, 1) for k in open_)
        done = {k: v for k, v in open_.items() if v <= left * SHARE.get(k, 1) / w}
        if not done:
            out.update({k: left * SHARE.get(k, 1) / w for k in open_}); break
        out.update(done); left -= sum(done.values())
        for k in done: open_.pop(k)
    return out


class Skin:
    """Where the car's own surface is: a ray straight in from the front, the rear or above."""
    def __init__(self, obs, L):
        self.t, self.L = [BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get()) for o in obs], L
    def hit(self, face, a, b):
        o, d = {'front': ((a, -self.L, b), (0, 1, 0)), 'rear': ((a, self.L, b), (0, -1, 0)), 'top': ((a, b, 4), (0, 0, -1)), 'side': ((3, a, b), (-1, 0, 0))}[face]
        r = [q for q in (t.ray_cast(Vector(o), Vector(d)) for t in self.t) if q[0] is not None]
        if not r: return None
        p, n = min(r, key=lambda q: q[3])[:2]
        return p, (n if n.dot(Vector(d)) < 0 else -n)
    def pt(self, face, a, b): return self.hit(face, a, b)[0]
    def nrm(self, face, a, b): return self.hit(face, a, b)[1]


def on(ob, p, n, off=.002):
    """A flat piece drawn facing -Y, laid on the surface at p."""
    n = Vector((0, n.y, n.z)).normalized()
    return H.turn(ob, Matrix.Translation(p + n * off) @ Vector((0, -1, 0)).rotation_difference(n).to_matrix().to_4x4())


def seats(M, g, two):
    """Our own plain cabin for a source that has none: floor, dash, wheel, seats, all under the glass (g = the glass's box)."""
    (x0, y0, z0), (x1, y1, z1) = g
    w, top = x1 * .8, z1
    P = [C.rbox('cfloor', (w * 1.9, (y1 - y0) * .8, .04), (0, (y0 + y1) / 2, z0 - .42), M['dark'], bev=.01, uv=0),
         C.softbox('dash', (w * 1.86, .42, .26), radius=.07, step=.06, mat=M['dark'], loc=(0, y0 + .52, z0 - .06), uv=0),
         C.rbox('scr', (.3, .012, .12), (0, y0 + .74, z0 + .03), M['screen'], bev=.004),
         C.softbox('tunnel', (.24, 1.1, .3), radius=.05, step=.08, mat=M['dark'], loc=(0, y0 + 1.2, z0 - .3), uv=0)]
    ring = H.turn(C.poly_tube('swheel', [(.18 * math.cos(H.TAU * i / 28), .18 * math.sin(H.TAU * i / 28), 0) for i in range(28)], .015, M['dark'], sides=8), Matrix.Rotation(1.1, 4, 'X'))
    P.append(H.turn(ring, Matrix.Translation((w * .47, y0 + .88, z0 - .02))))
    rows = [y0 + 1.42] + ([] if two else [y0 + 2.24])
    for y in rows:
        for sx in (-1, 1):
            hb = min(.72, top - (z0 - .22) - .08)
            P += [C.softbox('cush', (.5, .5, .16), radius=.06, step=.05, mat=M['leather'], loc=(sx * w * .47, y, z0 - .28)),
                  H.turn(C.softbox('back', (.48, .14, hb), radius=.06, step=.05, mat=M['leather'], loc=(0, 0, hb / 2)), Matrix.Translation((sx * w * .47, y + .24, z0 - .26)) @ Matrix.Rotation(-.26, 4, 'X'))]
    return P


def plate(M, sk, face, h, w=.31, ht=.155):
    q = sk.hit(face, 0, h)
    if not q: return []
    o = C.join([C.rbox('plate', (w, .008, ht), (0, 0, 0), M['plate'], bev=.003), C.rbox('pframe', (w + .015, .006, ht + .015), (0, .003, 0), M['gloss'], bev=.004)], 'plate')
    return [on(o, q[0], q[1], .008)]


def build(cid, s, street=False):
    M = H.mats(dict(s, paint=s['paint']))
    M['lamp_a'] = M['amber']
    M['lug'] = M['chrome']
    M['leather2'] = M['dark']
    M['plast'] = C.pbr('rubber_trim', color=(0.018, 0.018, 0.02), rough=0.6, rough_tex=False, normal_tex=False)
    if street: M['clear'] = M['glass']
    T, W = place(soup(os.path.join(SRC, s['src'] + '.glb')), s)
    B = bucket(T, s, W)
    if s.get('warp'):
        for P, _ in B.values(): P[...] = s['warp'](P)
    if street:
        for k in INSIDE: B.pop(k, None)
    L = s['L']
    tris = {k: len(v[0]) for k, v in B.items()}
    obs = {k: solid(k, P, N, M[k]) for k, (P, N) in B.items()}
    want = shares({k: C.tri_count(o) for k, o in obs.items()}, s.get('tris', 118000) if not street else s.get('stris', 30000))
    obs = {k: thin(o, want[k]) for k, o in obs.items()}
    print('PARTS', cid, {k: (tris[k], C.tri_count(o)) for k, o in obs.items()}, 'wheels', [[round(float(v), 3) for v in w] for w in W[:2]])
    sk = Skin([obs[k] for k in ('paint', 'gloss', 'plast', 'mesh', 'chrome', 'paint2', 'paint3') if k in obs], L)
    P = list(obs.values())
    ws = dict(s.get('wheel', {'rim': 'five'}))
    if not s.get('src_wheels'):
        for i, (sx, y, r, x1, x0) in enumerate(W):
            w = max(.17, min(x1 - x0, .36))
            r = r * ws.get('grow', 1)
            P.append(H.wheel(M, dict(ws, **(ws.get('rear', {}) if y > 0 else {})), sx * (x1 - w / 2 + ws.get('out', 0)), y, r, w))
            P.append(C.poly_tube('axle', [(0, y, r), (sx * (x1 - w * .7), y, r)], .035, M['under'], closed=False))
    ride = s.get('ride', .16)
    P.append(C.rbox('floor', (W[0][4] * 1.96, L * .8, .03), (0, 0, ride + .06), M['under'], bev=.01, uv=0))
    if not street and s.get('cabin') and 'clear' in B:
        g = B['clear'][0].reshape(-1, 3)
        u = g[:, 1] / L + .5
        g = g[(g[:, 2] > np.percentile(g[:, 2], 20)) & (u > .2) & (u < .92)]
        P += seats(M, (g.min(0), g.max(0)), s['cabin'] == 2)
    if s.get('plate_f'): P += plate(M, sk, 'front', s['plate_f'])
    if s.get('plate_r'): P += plate(M, sk, 'rear', s['plate_r'])
    class B_:
        pt = staticmethod(sk.pt); nrm = staticmethod(sk.nrm)
    car = type('Car', (), {})(); car.M, car.B, car.s = M, B_, s
    for face, h, r in s.get('badge', []):
        if sk.hit(face, 0, h): P += H.Car.badge(car, face, h, r)
    if s.get('more'): P += s['more'](M, sk, C, H, s)
    axles = [W[0], W[1]]
    extra = {'paint': 'paint_body', 'tint': s['paint'], 'family': 'hero' if not street else s['family'], 'name': s['name'], 'maker': s['maker'], 'real': True,
             'wheels': [list(C.blender_to_gltf((0, a[1], a[2]))) for a in axles]}
    if street: extra['kind'] = s.get('kind', 'car')
    return P, f"{s['maker']} {s['name']}: {s['desc']}", {}, extra, {'dir': (-.8, -1.0, .36), 'zoom': .92}


import real_specs
B = {}
for i_, s_ in real_specs.CARS.items():
    if not s_.get('street_only'): B['h_' + i_] = (lambda i=i_, s=s_: build('h_' + i, s))
    if not s_.get('show_only'): B['r_' + i_] = (lambda i=i_, s=s_: build('r_' + i, s, True))
if __name__ == '__main__':
    H.CARS.update(real_specs.CARS)
    C.run(B)
