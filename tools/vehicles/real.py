"""Real cars only (owner, 2026-12-27: "Real cars only. change name and few things like gta does"): each car starts from one openly licensed
model of ONE real car (CARS.md says which, whose, and the licence), then becomes our own: our maker's badge, our plate, our wheels, changed
grille / lamps / trim / stance, every real mark taken off. The real names stay in CARS.md, never here or in the game.

    /home/runner/workspace/.tools/blender.sh -b -t 3 --python tools/vehicles/real.py -- h_kaiser [r_kaiser ...] [...]
    pictures: out/fixtures/<id>_a.png (front) _b (rear) _c (side)

h_<id> = the showroom car (see-through glass, full detail), r_<id> = the same car for the streets (lighter, dark glass). What each source
part becomes is in real_specs.py (numbers from survey.py). The nose is found from the lamps, the wheels from the tyres, the scale from the length.
"""
import os, sys, math, subprocess, tempfile
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy, bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
import vehicles as V
sys.path.remove(HERE) if HERE in sys.path else None
sys.path.insert(0, HERE)               # vehicles.py puts interiors/ first, and that folder has a hero.py too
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


def parts(rule, P, L):
    c = P.mean(1)
    slot = np.full(len(P), rule if isinstance(rule, str) else rule[-1], object)
    if not isinstance(rule, str):
        for cond, to in reversed(rule[:-1]): slot[cond(np.abs(c[:, 0]), c[:, 1] / L + .5, c[:, 2])] = to
    return slot


def fit(q):
    """The tyre's circle: it stands on the ground, so its middle is as high as its radius; most points sit on the tread."""
    q = q[::max(1, len(q) // 12000)]
    low = q[q[:, 2] < .03]
    y0 = np.median(low[:, 1]) if len(low) else np.median(q[:, 1])
    best = (-1e9, y0, .33)
    for y in np.arange(y0 - .12, y0 + .121, .01):
        for r in np.arange(.26, .46, .004):
            up = q[:, 2] > r * .5                                     # the ground end fits every circle, so only the rest votes
            d = np.hypot(q[up, 1] - y, q[up, 2] - r) - r
            n = (np.abs(d) < .006).sum() - .5 * ((d > .012) & (d < .06)).sum()   # and nothing of the tyre lies just outside its tread
            if n > best[0]: best = (n, y, r)
    return best[1:]


def place(T, s):
    """Turned nose to -Y, true size, centred, tyres on the ground. Returns (parts by slot, wheels [(x, y, r, width)])."""
    T = {k: v for k, v in T.items() if k in s['map'] and s['map'][k] != 'X'}
    if s.get('crop'): T = {k: tuple(q[s['crop'](v[0].mean(1))] for q in v) for k, v in T.items()}
    P = np.concatenate([v[0].reshape(-1, 3) for v in T.values()])
    if s.get('square') is not None:                                               # this one stands crooked in its file: straightened on its body (material number)
        q = T[s['square']][0]; w_ = np.linalg.norm(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]), axis=1); c = q.mean(1)
        c = c - (c * w_[:, None]).sum(0) / w_.sum()
        E = np.linalg.eigh((c * w_[:, None]).T @ c)[1].T              # a car is the same left and right, so one of these is straight across it
        i = 0 if np.ptp(P[:, 0]) < np.ptp(P[:, 1]) else 1
        a = E[np.argmax(np.abs(E[:, i]))]; a = a * np.sign(a[i])
        f = np.eye(3)[1 - i]; f = f - a * (f @ a); f /= np.linalg.norm(f)
        Z = np.zeros((3, 3)); Z[i], Z[1 - i] = a, f; Z[2] = np.cross(Z[0], Z[1])
        T = {k: (v[0] @ Z.T, v[1] @ Z.T) for k, v in T.items()}
        P = P @ Z.T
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
    if s.get('axles'):                                                # tyres share a material with other black parts: given by hand
        o = np.array([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]])
        return {m: ((v[0] @ R.T - o) * k, v[1] @ R.T) for m, v in T.items()}, [[sx, *a] for sx in (-1, 1) for a in s['axles']]
    def rubber(m):                                                    # tyres in one material with other black parts: told apart by where they are
        rule = s['map'][m]
        if isinstance(rule, str): return T[m][0] if rule == 'tyre' else T[m][0][:0]
        q = (T[m][0] @ R.T - [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]]) * k
        slot = parts(rule, q, s['L'])
        return T[m][0][slot == 'tyre']
    ty = np.concatenate([rubber(m).reshape(-1, 3) for m in T]) @ R.T
    bottom = np.percentile(ty[:, 2], .5) if len(ty) else lo[2]
    o = np.array([(np.percentile(ty[:, 0], 1) + np.percentile(ty[:, 0], 99)) / 2, (lo[1] + hi[1]) / 2, bottom])
    T = {m: ((v[0] @ R.T - o) * k, v[1] @ R.T) for m, v in T.items()}
    ty = (ty - o) * k
    ty = ty[np.abs(ty[:, 0]) > np.percentile(np.abs(ty[:, 0]), 99) * .56]     # the steering wheel is often the same rubber
    W = []
    for sx in (-1, 1):
        for sy in (-1, 1):
            q = ty[(ty[:, 0] * sx > .3) & (ty[:, 1] * sy > .3)]
            y, r = fit(q)
            q = q[np.abs(np.hypot(q[:, 1] - y, q[:, 2] - r) - r * .85) < r * .19]
            W.append([sx, y, r, np.percentile(np.abs(q[:, 0]), 99.5), np.percentile(np.abs(q[:, 0]), .5)])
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
        if first == 'tyre' and not s.get('src_wheels'):
            if not s.get('spare'): continue
            keep &= u > .9                                                # the spare on the tailgate stays
        slot = parts(rule, P, L)
        for a0, a1, b0, b1, c0, c1, q in s.get('pods', []):             # a small lamp of its own: every corner inside this box
            only = q[2:] if q.startswith('X:') else None                  # 'X:chrome' takes only the chrome in the box
            slot = np.where((True if only is None else slot == only) & ((np.abs(P[..., 0]) > a0) & (np.abs(P[..., 0]) < a1) & (P[..., 1] > b0) & (P[..., 1] < b1) & (P[..., 2] > c0) & (P[..., 2] < c1)).all(1), 'X' if only else q, slot)
        for q in set(slot):
            k = (slot == q) & keep
            if q == 'tyre' and first != 'tyre' and not s.get('src_wheels'): continue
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


def undouble(P, N, tol=.0022):
    """A panel modelled twice, one skin a hair under the other, flickers: the under one goes (only where the upper one covers all of it)."""
    from mathutils.bvhtree import BVHTree
    V = P.reshape(-1, 3); bvh = BVHTree.FromPolygons([tuple(map(float, v)) for v in V], [(i, i + 1, i + 2) for i in range(0, len(V), 3)])
    G = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); ln = np.linalg.norm(G, axis=1); S = N.sum(1); flip = (G * S).sum(1) < 0; G[flip] *= -1; G /= (ln[:, None] + 1e-14)
    c = P.mean(1); keep = np.ones(len(P), bool)
    for i in range(len(P)):
        if ln[i] < 1e-9: continue
        n = Vector(map(float, G[i])); on = True
        for q in (c[i], *(P[i] * .8 + c[i] * .2)):
            o = Vector(map(float, q)) + n * tol; left = tol * 1.04; hit = False
            for _ in range(4):
                h = bvh.ray_cast(o, -n, left)
                if h[0] is None: break
                j = h[2]; up = tol - (tol * 1.04 - left) - h[3]          # how far above this face the other one lies
                if j != i and keep[j] and float(G[j] @ G[i]) > .8 and (up > 4e-5 or j < i): hit = True; break
                o = h[0] - n * 1e-6; left -= h[3] + 1e-6
            if not hit: on = False; break
        if on: keep[i] = False
    first = int((~keep).sum())
    # two sheets that weave through each other (now one on top, now the other) still flicker: of two separate sheets that close, the smaller one goes wherever the bigger lies over or under it
    _, vi = np.unique(np.round(V / 2e-5).astype(np.int64), axis=0, return_inverse=True); vi = vi.reshape(-1, 3); par = np.arange(vi.max() + 1)
    def root(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for t in np.flatnonzero(keep):
        a = root(vi[t, 0])
        for k in (1, 2): par[root(vi[t, k])] = a
    comp = np.array([root(a) for a in vi[:, 0]]); size = np.bincount(comp, ln * keep, len(par)); near = .0009
    for i in np.argsort(size[comp], kind='stable'):
        if not keep[i] or ln[i] < 1e-9: continue
        n = Vector(map(float, G[i])); on = True
        for q in (c[i], *(P[i] * .8 + c[i] * .2)):
            o = Vector(map(float, q)) + n * near; left = near * 2; hit = False
            for _ in range(5):
                h = bvh.ray_cast(o, -n, left)
                if h[0] is None: break
                j = h[2]
                if j != i and keep[j] and comp[j] != comp[i] and (size[comp[j]], comp[j]) > (size[comp[i]], comp[i]) and float(G[j] @ G[i]) > .8: hit = True; break
                o = h[0] - n * 1e-6; left -= h[3] + 1e-6
            if not hit: on = False; break
        if on: keep[i] = False
    print('undouble', first, '+', int((~keep).sum()) - first, 'of', len(P)); return P[keep], N[keep]


def rounded(P, N, most=.02):
    """Each triangle into four, its edges bowed the way the shading says the panel curves; a shared edge bows once, so nothing opens."""
    N = N / (np.linalg.norm(N, axis=2, keepdims=True) + 1e-12)
    mid, nor = [], []
    for i, j in ((0, 1), (1, 2), (2, 0)):
        a, b, m, n = P[:, i], P[:, j], N[:, i], N[:, j]; e = b - a
        off = ((e * n).sum(1, keepdims=True) * n - (e * m).sum(1, keepdims=True) * m) / 8
        off[(m * n).sum(1) < .55] = 0                                 # a drawn crease stays a crease
        z = np.linalg.norm(off, axis=1, keepdims=True); off *= np.minimum(1, most / (z + 1e-12))
        mid.append(((a + b) / 2, off)); q = m + n; nor.append(q / (np.linalg.norm(q, axis=1, keepdims=True) + 1e-12))
    base, off = np.concatenate([m[0] for m in mid]), np.concatenate([m[1] for m in mid])
    _, inv, cnt = np.unique(np.round(base / 1e-4).astype(np.int64), axis=0, return_inverse=True, return_counts=True); inv = inv.reshape(-1)
    avg = np.stack([np.bincount(inv, off[:, k]) / cnt for k in range(3)], 1)
    M = (base + avg[inv]).reshape(3, -1, 3); Q = nor
    F = lambda A, m: np.concatenate([np.stack(t, 1) for t in ((A[:, 0], m[0], m[2]), (m[0], A[:, 1], m[1]), (m[2], m[1], A[:, 2]), (m[0], m[1], m[2]))])
    return F(P, M), F(N, Q)


def vnormals(me, F, nv):
    N = np.empty(len(F) * 3, np.float32); me.corner_normals.foreach_get('vector', N); N = N.reshape(-1, 3); A = np.stack([np.bincount(F, N[:, j], nv) for j in range(3)], 1)
    return (A / np.maximum(np.linalg.norm(A, axis=1, keepdims=True), 1e-9)).astype(np.float32)


def thin(ob, want, shade=False):
    # shade: the thinning also counts how the light falls (a street car's doors came out creased when only the shape was kept)
    n = C.tri_count(ob)
    if n <= want * 1.05: return ob
    me = ob.data; P = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', P)
    F = np.empty(n * 3, np.int32); me.loops.foreach_get('vertex_index', F)
    f = os.path.join(tempfile.gettempdir(), f'thin{os.getpid()}')
    with open(f, 'wb') as o: o.write(np.array([len(P) // 3, n], np.uint32).tobytes() + P.tobytes() + F.astype(np.uint32).tobytes() + (vnormals(me, F, len(P) // 3).tobytes() if shade else b''))
    subprocess.run(['node', os.path.join(S.ROOT, 'simplify.mjs'), f, f + 'o', str(int(want))] + (['prune'] if want < 9000 else []), check=True)
    d = open(f + 'o', 'rb').read(); os.remove(f); os.remove(f + 'o')
    G = np.frombuffer(d, np.uint32, offset=8).reshape(-1, 3).astype(np.int64)
    print('THIN', ob.name, n, '->', len(G), 'of', int(want), 'worst mm', round(float(np.frombuffer(d, np.float32, 1, 4)[0]) * 1000, 1))
    # the shading of the car as it was: every corner takes the source's own normals at that very point, only those that face the way its triangle does
    N = np.empty(n * 9, np.float32); me.corner_normals.foreach_get('vector', N); N = N.reshape(-1, 3)
    o = np.argsort(F, kind='stable'); cnt = np.bincount(F, minlength=len(P) // 3); at = np.cumsum(cnt) - cnt
    X = P.reshape(-1, 3)[G]; g = np.cross(X[:, 1] - X[:, 0], X[:, 2] - X[:, 0]); g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-12)
    c = G.ravel(); fn = np.repeat(g, 3, 0); k = cnt[c]; own = np.repeat(np.arange(len(c)), k)
    q = N[o[np.repeat(at[c] - (np.cumsum(k) - k), k) + np.arange(k.sum())]]
    dot = (q * fn[own]).sum(1); best = np.full(len(c), -1., np.float32); np.maximum.at(best, own, dot)
    ok = (dot > .35) & (dot > best[own] - .25); R = fn * 1e-3
    for j in range(3): R[:, j] += np.bincount(own[ok], q[ok, j], len(c))
    R /= np.maximum(np.linalg.norm(R, axis=1, keepdims=True), 1e-12)
    use, inv = np.unique(c, return_inverse=True)
    m2 = bpy.data.meshes.new(ob.name + '_t'); m2.from_pydata(P.reshape(-1, 3)[use].tolist(), [], inv.reshape(-1, 3).tolist())
    m2.polygons.foreach_set('use_smooth', np.ones(len(G), bool)); m2.materials.append(me.materials[0]); m2.normals_split_custom_set(R.astype(np.float32))
    lo = C.link(bpy.data.objects.new(ob.name + '_t', m2)); bpy.data.objects.remove(ob)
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


OLD = {'eldora': 2, 'skyliner': 2, 'seraph': 2, 'sixtythree': 2, 'homestead66': 2, 'marauder': 2, 'ronin': 1, 'neun': 1, 'k3evo': 1, 'rosso': 1, 'montclair': 1, 'mainstay': 1, 'hachi': 1, 'brougham': 1,
       'raijin': 1, 'pico': 1, 'k3s': 1, 'vireo': 1, 'mirage': 1, 'nomad': 1, 'bastion': 1, 'metro': 1}      # 2 = before headrests, 1 = dials and no screen


def seats(M, g, two, roof, old=0, cab=False):
    """Our own cabin for a source that has none, all under the glass (g = the glass's box): floor, a dashboard with its hood, dials or a screen, vents and glovebox, a spoked wheel on its
    column, console and shifter, door panels with armrests, bolstered seats with headrests, a mirror."""
    (x0, y0, z0), (x1, y1, z1) = g
    if cab: y0 -= .34                                              # an upright windscreen: the dash is right under it
    w = x1 * .8; dx = w * .47; yf = y0 + .73; zt = z0 + .055; tr = M['chrome'] if old == 2 and 'chrome' in M else M['gloss']
    at = lambda o, *q: H.turn(o, Matrix.Translation(q)); rx = lambda a: Matrix.Rotation(a, 4, 'X')
    P = [C.rbox('cfloor', (w * 1.9, (y1 - y0) * .8, .04), (0, (y0 + y1) / 2, z0 - .42), M['dark'], bev=.01, uv=0),
         C.softbox('dash', (w * 1.86, .42, .2), radius=.06, step=.06, mat=M['dark'], loc=(0, y0 + .52, z0 - .045), uv=0),
         C.softbox('dash2', (w * 1.84, .3, .2), radius=.05, step=.06, mat=M['leather'] if old == 2 else M['dark'], loc=(0, y0 + .5, z0 - .2), uv=0),
         C.rbox('dtrim', (w * 1.76, .012, .035), (0, yf, z0 - .1), M['wood'] if old == 1 else tr, bev=.004, uv=0),
         C.softbox('hood', (.37, .19, .075), radius=.034, step=.025, mat=M['dark'], loc=(dx, yf - .055, zt + .004), uv=0),
         C.rbox('binn', (.35, .012, .115), (dx, yf + .004, z0 - .02), M['gloss'], bev=.005, uv=0),
         C.rbox('glove', (.36, .012, .13), (-dx, yf - .04, z0 - .2), M['dark'], bev=.008, uv=0), C.rbox('glovel', (.05, .014, .016), (-dx, yf - .034, z0 - .155), tr, bev=.003, uv=0)]
    if old:
        for k, (x, r) in enumerate(((-.085, .046), (.085, .046), (0, .028))):
            c = Matrix.Translation((dx + x, yf + .011, z0 - .018 - (.02 if k == 2 else 0)))
            P.append(H.turn(C.poly_tube('bez', [(r * math.cos(H.TAU * i / 20), 0, r * math.sin(H.TAU * i / 20)) for i in range(20)], .0035, tr, sides=6), c))
            for i in range(9):
                a = -.9 + i * 4.94 / 8; P.append(H.turn(C.rbox('tick', (.0028, .002, r * .24), (0, 0, r * .74), M['white'], bev=0, uv=0), c @ Matrix.Rotation(a - 1.57, 4, 'Y')))
            P.append(H.turn(C.rbox('ndl', (.003, .003, r * .8), (0, .002, r * .36), M['lensr'], bev=0, uv=0), c @ Matrix.Rotation(-1.9 + k * .5, 4, 'Y')))
        P += [C.rbox('radio', (.19, .014, .05), (0, yf + .002, z0 - .15), M['gloss'], bev=.003, uv=0)] + [H.turn(C.poly_tube('knob', [(.006 * math.cos(H.TAU * i / 10), 0, .006 * math.sin(H.TAU * i / 10)) for i in range(10)], .005, tr, sides=6), Matrix.Translation((q * .08, yf + .014, z0 - .15))) for q in (-1, 1)]
    else:
        P.append(C.rbox('scrb', (.29, .016, .135), (0, yf + .006, z0 - .045), M['gloss'], bev=.005, uv=0))
        for q in (-1, 1):                                             # two drawn dials, a map with its roads, three tiles: lit lines on black glass, not a blue slab
            c = Matrix.Translation((dx + q * .088, yf + .012, z0 - .02))
            P.append(H.turn(C.poly_tube('arc', [(.036 * math.cos(a), 0, .036 * math.sin(a)) for a in [-.6 + i * 4.34 / 22 for i in range(23)]], .0016, M['screen'], closed=False, sides=5), c)); P.append(H.turn(C.rbox('ndl', (.002, .002, .03), (0, 0, .014), M['white'], bev=0, uv=0), c @ Matrix.Rotation(q * .8, 4, 'Y')))
        P += [C.rbox('num', (.04, .002, .016), (dx, yf + .012, z0 - .008), M['white'], bev=0, uv=0), C.rbox('num', (.05, .002, .004), (dx, yf + .012, z0 - .03), M['screen'], bev=0, uv=0)]
        P += [H.turn(C.rbox('road', (l, .002, .0032), (0, 0, 0), M[m], bev=0, uv=0), Matrix.Translation((x, yf + .0155, z0 - .045 + z)) @ Matrix.Rotation(t, 4, 'Y')) for x, z, l, t, m in ((-.055, .0, .15, .5, 'screen'), (-.06, .012, .11, -.9, 'screen'), (-.03, -.02, .1, .1, 'screen'), (-.085, -.012, .07, 1.3, 'screen'), (-.05, .002, .012, .7, 'lensr'))]
        P += [C.rbox('tile', (.07, .002, .026), (.09, yf + .0155, z0 - .045 + k * .034), M['screen'] if k == 1 else M['dark'], bev=0, uv=0) for k in (-1, 0, 1)] + [C.rbox('txt', (.04, .002, .004), (.085, yf + .0165, z0 - .045 + k * .034), M['white'], bev=0, uv=0) for k in (-1, 0, 1)]
        P += [C.rbox('btn', (.034, .01, .02), (-.09 + k * .045, yf + .004, z0 - .145), M['gloss'], bev=.003, uv=0) for k in range(5)]
    for x in (-.215, .215, -w * .86, w * .86):
        P.append(C.rbox('vent', (.1, .012, .06), (x, yf + .001, z0 - .03), M['gloss'], bev=.005, uv=0)); P += [C.rbox('slat', (.088, .012, .003), (x, yf + .006, z0 - .048 + k * .012), tr, bev=0, uv=0) for k in range(4)]
    # the wheel: rim, three spokes, hub, column, a stalk each side
    W = Matrix.Translation((dx, y0 + .93, z0 - .04)) @ rx(-1.16)      # its face to the driver, its column down into the dash
    P.append(H.turn(C.poly_tube('swheel', [(.182 * math.cos(H.TAU * i / 36), .182 * math.sin(H.TAU * i / 36), 0) for i in range(36)], .0145 if old != 2 else .011, M['dark'], sides=10), W))
    P.append(H.turn(C.softbox('hub', (.13, .1, .05), radius=.022, step=.02, mat=M['dark'], uv=0), W))
    for a in (0, math.pi, math.pi / 2): P.append(H.turn(C.rbox('spk', (.13, .034 if old != 2 else .018, .012), (.115, 0, 0), tr, bev=.004, uv=0), W @ Matrix.Rotation(a, 4, 'Z')))
    P.append(H.turn(C.rbox('col', (.07, .07, .3), (0, 0, -.17), M['dark'], bev=.02, uv=0), W))
    for q in (-1, 1): P.append(H.turn(C.rbox('stalk', (.12, .014, .014), (q * .1, .01, -.06), M['dark'], bev=.005, uv=0), W))
    # console: a tunnel, the shifter in its gaiter, a brake lever, cup holders
    if cab: P += [H.turn(C.rbox('colsh', (.2, .012, .012), (0, 0, 0), tr, bev=.004, uv=0), Matrix.Translation((dx - .16, yf + .1, z0 - .02)) @ Matrix.Rotation(.35, 4, 'Y')), C.softbox('knob', (.03, .03, .03), radius=.014, step=.008, mat=M['dark'], loc=(dx - .25, yf + .1, z0 + .015), uv=0)]      # an old pickup shifts on the column: no console on its floor
    else: P += [C.softbox('tunnel', (.23, 1.1, .3), radius=.045, step=.08, mat=M['dark'], loc=(0, y0 + 1.2, z0 - .32), uv=0), C.softbox('armr', (.19, .32, .07), radius=.03, step=.04, mat=M['leather'], loc=(0, y0 + 1.5, z0 - .15), uv=0),
          C.rbox('gate', (.12, .16, .012), (0, y0 + 1.0, z0 - .168), tr, bev=.004, uv=0), C.rbox('shaft', (.013, .013, .12), (0, y0 + .99, z0 - .11), tr, bev=.003, uv=0), C.softbox('knob', (.045, .045, .055), radius=.02, step=.01, mat=M['dark'], loc=(0, y0 + .99, z0 - .045), uv=0),
          H.turn(C.rbox('hbrk', (.026, .22, .026), (0, 0, 0), M['dark'], bev=.008, uv=0), Matrix.Translation((.05, y0 + 1.24, z0 - .14)) @ rx(-.2))]
    room = lambda y: min(q[0].z for q in (roof.hit('top', sx * dx, y + dy) for sx in (-1, 1) for dy in (.1, .28, .42)) if q) - .09 - (z0 - .26) if any(roof.hit('top', dx, y + dy) for dy in (.1, .28, .42)) else .7
    y = y1 - .46 if cab else y0 + 1.42      # a pickup's cab ends at its back window: nothing of ours stands in the bed
    while room(y) < .6 and y > y0 + 1.05: y -= .04
    rows = [y] + ([] if two or room(y + .82) < .42 else [y + .82])
    for n, y in enumerate(rows):
        for sx in (-1, 1):
            r = min(.8, room(y)); head = old != 2 and r > .6; hb = min(.6, r - .17) if head else min(.62, r); X = sx * dx
            B = Matrix.Translation((X, y + .24, z0 - .26)) @ rx(-.26)
            P += [C.softbox('cush', (.42, .5, .15), radius=.055, step=.05, mat=M['leather'], loc=(X, y, z0 - .285)), H.turn(C.softbox('back', (.4, .12, hb), radius=.05, step=.05, mat=M['leather'], loc=(0, 0, hb / 2)), B)]
            for q in (-1, 1):
                P += [C.softbox('bol', (.085, .46, .18), radius=.04, step=.05, mat=M['leather'], loc=(X + q * .225, y, z0 - .265)), H.turn(C.softbox('bolb', (.085, .16, hb * .74), radius=.04, step=.05, mat=M['leather'], loc=(q * .215, -.025, hb * .42)), B)]
            P += [H.turn(C.rbox('pipe', (.34, .012, .012), (0, -.066, hb * k), M['dark'], bev=.003, uv=0), B) for k in (.28, .46, .64)]
            if head: P += [H.turn(C.softbox('hrest', (.25, .09, .14), radius=.04, step=.035, mat=M['leather'], loc=(0, -.01, hb + .1)), B)] + [H.turn(C.rbox('hpost', (.01, .01, .08), (q * .06, 0, hb + .01), tr, bev=.002, uv=0), B) for q in (-1, 1)]
    # door panels, armrests, handles
    cl = min(1.1, y1 - .12 - y0 - .7) if cab else 1.1; al = min(.5, cl * .5)
    q = [h[0].x for h in (roof.hit('side', y0 + .72 + cl * k, z0 - d) for k in (0, .5, 1) for d in (.06, .22, .38)) if h and h[0].x > .4]
    xc = min([x1 * .86] + [v - .075 for v in q])                   # inside the door's own skin, however far the glass leans out
    for sx in (-1, 1):
        P += [C.softbox('card', (.035, cl, .34), radius=.015, step=.09, mat=M['leather'] if old == 2 else M['dark'], loc=(sx * xc, y0 + .7 + cl / 2, z0 - .22), uv=0), C.softbox('arm', (.07, al, .055), radius=.024, step=.05, mat=M['leather'], loc=(sx * (xc - .035), y0 + .75 + cl / 2, z0 - .18), uv=0),
              C.rbox('pull', (.014, .1, .018), (sx * (xc - .025), y0 + 1.02, z0 - .11), tr, bev=.004, uv=0)]
    # the mirror hangs where the roof starts
    for k in range(40):
        q = roof.hit('top', 0, y0 + .5 + k * .03)
        if q and q[0].z > z1 - .06:
            P += [C.softbox('mir', (.23, .03, .06), radius=.012, step=.03, mat=M['dark'], loc=(0, y0 + .53 + k * .03, q[0].z - .13), uv=0), C.rbox('mirg', (.21, .003, .048), (0, y0 + .547 + k * .03, q[0].z - .13), tr, bev=.001, uv=0), C.rbox('mirp', (.014, .014, .1), (0, y0 + .52 + k * .03, q[0].z - .08), M['dark'], bev=.003, uv=0)]; break
    return P


def own_cabin(B, L, two):
    """What the source has inside its glass. A whole cabin (8,000 triangles and more) stays, its shiny black turned to plain trim; odd bits of one go, so ours stands alone. True = it has its own."""
    g = B['clear'][0].reshape(-1, 3); u = g[:, 1] / L + .5
    g = g[(g[:, 2] > np.percentile(g[:, 2], 20)) & (u > .2) & (u < .92)]; lo, hi = g.min(0), g.max(0)
    back = min(hi[1] - .5, lo[1] + 2.05) if two else hi[1] - .5
    ins = {}
    for k in ('dark', 'leather', 'leather2', 'wood', 'screen', 'under', 'plast', 'gloss', 'chrome', 'lensr'):
        if k not in B: continue
        P = B[k][0]; a, b = P.min(1), P.max(1)
        ins[k] = (np.maximum(-a[:, 0], b[:, 0]) < hi[0] * .74) & (a[:, 1] > lo[1] + .5) & (b[:, 1] < back) & (a[:, 2] > lo[2] - .34) & (b[:, 2] < hi[2] - .13)
    n = {k: int(m.sum()) for k, m in ins.items()}; full = sum(n.values()) > 8000
    print('CABIN', 'its own' if full else 'ours', n)
    for k, m in ins.items():
        P, N = B[k]
        if full and k in ('gloss', 'plast', 'under'):
            q = B.get('dark'); B['dark'] = (P[m], N[m]) if q is None else (np.concatenate([q[0], P[m]]), np.concatenate([q[1], N[m]]))
        if not full or k in ('gloss', 'plast', 'under'):
            B[k] = (P[~m], N[~m])
            if not (~m).any(): del B[k]
    return full


def wipe(B, L, boxes):
    """The real maker's letters off: whatever lies wholly inside a box (face, x0, x1, z0, z1); whole loose pieces only."""
    for face, x0, x1, z0, z1 in boxes:
        for k in list(B):
            if k in ('under', 'tyre'): continue
            P, N = B[k]
            if face == 'side': end, X = np.abs(P[..., 0]) > .55, P[..., 1]     # on the flanks x0, x1 run along the car
            else: end, X = (P[..., 1] < -L * .28) if face == 'front' else (P[..., 1] > L * .28), P[..., 0]
            at = end & (X > x0) & (X < x1) & (P[..., 2] > z0) & (P[..., 2] < z1)
            ins = at.all(1)
            if ins.any():                                             # a piece that also has a corner outside the box is the car itself
                key, F = np.unique(np.round(P.reshape(-1, 3) / 2e-4).astype(np.int64), axis=0, return_inverse=True)
                F = F.reshape(-1, 3); lab = np.arange(len(key))
                keep = np.zeros(len(key), bool); keep[F[~ins].ravel()] = True
                F2 = F[ins]
                for _ in range(400):
                    m = keep[F2].any(1); n = keep.sum(); keep[F2[m].ravel()] = True
                    if keep.sum() == n: break
                ins[np.flatnonzero(ins)[keep[F2].any(1)]] = False
            B[k] = (P[~ins], N[~ins])
            if not len(B[k][0]): B.pop(k)


def lamps(B, L):
    """A lamp needs something behind its glass that lights up: where the source has none, a reflector of the glass's own shape, a little smaller, just inside."""
    for slot, glass, sg, deep in (('head', 'lens', -1, .03), ('tail', 'lensr', 1, .016)):
        if slot in B or glass not in B: continue
        P, N = B[glass]
        c = P.mean(1); m = (c[:, 1] * sg > L * .3) & (N.reshape(len(P), -1, 3).mean(1)[:, 1] * sg > .15)
        if not m.any(): continue
        P, N, c = P[m].copy(), N[m], c[m]
        for side in (-1, 1):
            k = c[:, 0] * side > 0
            if k.any():
                o = (P[k].reshape(-1, 3).min(0) + P[k].reshape(-1, 3).max(0)) / 2; o[1] = 0
                P[k] = o + (P[k] - o) * (.9, 1, .9)
        P[..., 1] -= sg * deep
        B[slot] = (P, N)


def grille(M, sk, w, z0, z1, bars='h', n=5, low=1., frame='chrome', bar=None, r=.009, face='front'):
    """Our own grille over the real one: a dark net laid on the nose, a frame round it and our bars. w = half width at the top, low = how much
    of that is left at the bottom; bars h (level), v (upright), d (crossed), or '' for the net alone."""
    nx, nz = 25, 13
    X, Z = np.linspace(-1, 1, nx), np.linspace(0, 1, nz)
    wide = lambda t: w * (low + (1 - low) * t)
    sg = 1 if face == 'front' else -1                                 # y grows into the car at the front, out of it at the rear
    # the skin round the opening says how the nose curves; the holes and the bars inside it do not
    ring, Q = [(u, t) for u in np.linspace(-1, 1, 21) for t in (-.06, 1.06)] + [(u, t) for u in (-1.04, 1.04) for t in np.linspace(0, 1, 9)], []
    for u, t in ring:
        q = sk.hit(face, u * wide(t), z0 + (z1 - z0) * t)
        if q: Q.append((u * u, t, q[0].y * sg))
    Q = np.array(Q); A = np.stack([np.ones(len(Q)), Q[:, 0], Q[:, 1]], 1); wt = np.ones(len(Q))
    for _ in range(12):
        c = np.linalg.lstsq(A * wt[:, None], Q[:, 2] * wt, rcond=None)[0]; d = np.abs(Q[:, 2] - A @ c); wt = 1 / np.sqrt(np.maximum(d, .004))
    k = (z1 - z0) * .7                                                # a grille leans, it never lies flat (a wedge nose's lip and bonnet are not its slope)
    if abs(c[2]) > k: c[2] = k * np.sign(c[2]); c[0] = np.median(Q[:, 2] - A[:, 1] * c[1] - A[:, 2] * c[2])
    c[1] = min(max(c[1], 0), .16)                                     # a nose bends back towards its corners, never forward
    base = lambda u, t: float(np.dot([1, u * u, t], c))
    D = [base(u, t) - q[0].y * sg for t in Z[1:-1] for u in X[1:-1] for q in [sk.hit(face, u * wide(t), z0 + (z1 - z0) * t)] if q]
    out = min(max(np.percentile(D, 97) if D else 0, -.02), .035)      # how far the real bars stand out: ours go just over them
    at = lambda u, t, o=0.: (u * wide(t), (base(u, t) - out - .004 - o) * sg, z0 + (z1 - z0) * t)
    V = [at(u, t) for t in Z for u in X]
    F = [(i * nx + j, i * nx + j + 1, (i + 1) * nx + j + 1, (i + 1) * nx + j) for i in range(nz - 1) for j in range(nx - 1)]
    me = bpy.data.meshes.new('gnet'); me.from_pydata(V, [], F); me.materials.append(M['gloss']); net = C.link(bpy.data.objects.new('gnet', me))
    P = [net]
    ring = [at(u, 0) for u in np.linspace(-1, 1, 21)] + [at(1, t) for t in np.linspace(0, 1, 9)[1:-1]] + [at(u, 1) for u in np.linspace(1, -1, 21)] + [at(-1, t) for t in np.linspace(1, 0, 9)[1:-1]]
    P.append(C.poly_tube('gframe', ring, r * 1.25, M[frame], sides=8))
    b = M[bar or frame]
    if bars == 'h': L_ = [[at(u, t, .004) for u in np.linspace(-1, 1, 21)] for t in np.linspace(0, 1, n + 2)[1:-1]]
    elif bars == 'v': L_ = [[at(u, t, .004) for t in np.linspace(0, 1, 9)] for u in np.linspace(-1, 1, n + 2)[1:-1]]
    elif bars == 'd':
        L_, m = [], int(n)
        for way in (-1, 1):
            for i in range(-m, m * 2 + 1):
                l = [(-1 + 2 * (i + t * m * .45) / m, t if way > 0 else 1 - t) for t in np.linspace(0, 1, 9)]
                l = [at(u, t, .003) for u, t in l if -1 <= u <= 1]
                if len(l) > 1: L_.append(l)
    else: L_ = []
    P += [C.poly_tube('gbar', l, r * (.55 if bars == 'd' else .8), b, closed=False, sides=6) for l in L_]
    return P


def plate(M, sk, face, h, w=.31, ht=.155, out=0):
    """Upright on the panel behind it: leaning as the panel does (a little), clear of its highest point so no edge sinks in."""
    sg = 1 if face == 'front' else -1
    Q = [(z, q[0].y * sg) for x in np.linspace(-.46, .46, 7) * w for z in np.linspace(-.46, .46, 5) * ht for q in [sk.hit(face, x, h + z)] if q]
    if not Q: return []
    Q = np.array(Q); m = np.median(Q[:, 1]); Q = Q[np.abs(Q[:, 1] - m) < .09]
    lean = float(np.clip(np.median([(b[1] - a[1]) / (b[0] - a[0]) for a in Q for b in Q if b[0] - a[0] > .03] or [0]), -.05, .3))      # facing up a little, never down at the road
    y = float(np.percentile(Q[:, 1] - lean * Q[:, 0], 4)) - .009 - out
    o = C.join([C.rbox('plate', (w, .008, ht), (0, 0, 0), M['plate'], bev=.003), C.rbox('pframe', (w + .015, .006, ht + .015), (0, .003 * sg, 0), M['gloss'], bev=.004)], 'plate')
    o.location = (0, y * sg, h); o.rotation_euler = (-math.atan(lean) * sg, 0, 0)
    return [o]


def build(cid, s, street=False):
    M = H.mats(dict(s, paint=s['paint']))
    M['lamp_a'] = M['amber']
    M['lug'] = M['chrome']
    for k_, c_, r_, m_ in (('susp_arm', (.05, .05, .055), .45, .6), ('susp_coil', (.55, .03, .02), .35, .3), ('susp_shock', (.62, .63, .66), .25, .9), ('susp_boot', (.03, .03, .032), .8, 0)): M[k_] = C.pbr(k_, color=c_, rough=r_, metal=m_, rough_tex=False, normal_tex=False)
    M['leather2'] = M['dark']
    M['plast'] = C.pbr('rubber_trim', color=(0.018, 0.018, 0.02), rough=0.6, rough_tex=False, normal_tex=False)
    if s['family'] not in ('sports', 'muscle', 'hatch', 'coupe'): M['caliper'] = M['rimd']            # red brakes are for the quick ones
    shut = street and not s.get('open')                # a street car with its top down keeps its seats and its clear screen
    if shut: M['clear'] = M['glass']
    T, W = place(soup(os.path.join(SRC, s['src'] + '.glb')), s)
    B = bucket(T, s, W)
    if s.get('warp'):
        for P, _ in B.values(): P[...] = s['warp'](P)
    if s.get('lift'):                                                 # stood up on its suspension, on taller tyres (where the body goes, how much bigger)
        for q_, (P, _) in B.items(): P[..., 2] += s['lift']
        for w in W: w[2] *= s['tall']; w[3] += .05; w[4] = w[3] - .33
        s = dict(s, axles=[list(map(float, w)) for w in W])
    if s.get('stretch'):                                              # a limousine: cut across and drawn out (where, how much)
        y0, d = s['stretch']
        for P, _ in B.values(): P[..., 1] += np.where(P[..., 1] > y0, d, 0) - d / 2
        for w in W: w[1] += (d if w[1] > y0 else 0) - d / 2
        s = dict(s, L=s['L'] + d)
    own = False
    if not shut and s.get('cabin') and 'clear' in B: own = own_cabin(B, s['L'], s['cabin'] == 2)
    if shut:
        for k in INSIDE: B.pop(k, None)
    wipe(B, s['L'], s.get('wipe', []))
    for k in s.get('round', []):                                      # a light source body, its flat faces rounded out by its own shading
        if k in B: B[k] = rounded(*undouble(*B[k]))
    lamps(B, s['L'])
    L = s['L']
    tris = {k: len(v[0]) for k, v in B.items()}
    obs = {k: solid(k, P, N, M[k]) for k, (P, N) in B.items()}
    want = shares({k: C.tri_count(o) for k, o in obs.items()}, s.get('tris', 140000) if not street else s.get('stris', 38000))
    obs = {k: thin(o, want[k], (street or s.get('shade')) and k in ('paint', 'paint2', 'paint3', 'gloss')) for k, o in obs.items()}
    print('PARTS', cid, {k: (tris[k], C.tri_count(o)) for k, o in obs.items()}, 'wheels', [[round(float(v), 3) for v in w] for w in W[:2]])
    sk = Skin([obs[k] for k in ('paint', 'gloss', 'plast', 'mesh', 'chrome', 'paint2', 'paint3') if k in obs], L)
    P = list(obs.values())
    ws = dict(s.get('wheel', {'rim': 'five'}))
    if not s.get('src_wheels'):
        for i, (sx, y, r, x1, x0) in enumerate(W):
            w = max(.17, min(x1 - x0, .36))
            r = r * ws.get('grow', 1)
            lip = np.concatenate([B[k][0].reshape(-1, 3) for k in ('paint', 'paint2', 'paint3', 'plast', 'gloss') if k in B])
            lip = np.abs(lip[(np.abs(lip[:, 1] - y) < r * 1.2) & (lip[:, 2] > r * 1.25) & (lip[:, 2] < r * 2.35)][:, 0])
            if len(lip) > 20: x1 = min(x1, float(np.percentile(lip, 98)) - .012 + ws.get('poke', 0))     # tucked under its arch, never poking out of it
            P.append(H.wheel(M, dict(ws, **(ws.get('rear', {}) if y > 0 else {})), sx * (x1 - w / 2 + ws.get('out', 0)), y, r, w))
            P.append(C.poly_tube('axle', [(0, y, r), (sx * (x1 - w * .7), y, r)], .035, M['under'], closed=False))
    ride = s.get('ride', .16) + s.get('lift', 0) * 1.1
    P.append(C.rbox('floor', (W[0][4] * 1.96, L * .8, .03), (0, 0, ride + .06), M['under'], bev=.01, uv=0))
    if not shut and s.get('cabin') and 'clear' in B and not own:
        g = B['clear'][0].reshape(-1, 3)
        u = g[:, 1] / L + .5
        g = g[(g[:, 2] > np.percentile(g[:, 2], 20)) & (u > .2) & (u < .92)]
        print('GLASS', [round(float(v), 2) for v in (*g.min(0), *g.max(0))])
        P += seats(M, (g.min(0), g.max(0)), s['cabin'] == 2, Skin([obs[k] for k in obs if k not in INSIDE and k not in ('under', 'mesh')], L), OLD.get(cid.split("_", 1)[-1], 0), s.get('kind') == 'pickup' and s['cabin'] == 2)
    for g_ in s.get('grille', []): P += grille(M, sk, **g_)
    if s.get('plate_f'): P += plate(M, sk, 'front', s['plate_f'])
    if s.get('plate_r'): P += plate(M, sk, 'rear', s['plate_r'], out=s.get('plate_out', 0))
    class B_:
        pt = staticmethod(sk.pt); nrm = staticmethod(sk.nrm)
    car = type('Car', (), {})(); car.M, car.B, car.s = M, B_, s
    for face, h, r in s.get('badge', []):
        if sk.hit(face, 0, h): P += H.Car.badge(car, face, h, r)
    if s.get('more'): P += s['more'](M, sk, C, H, s)
    axles = [W[0], W[1]]
    extra = {'paint': 'paint_body', 'tint': s['paint'], 'family': 'hero' if not street else s.get('sfam', s['family']), 'name': s['name'], 'maker': s['maker'], 'real': True,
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
