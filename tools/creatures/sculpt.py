"""Sculpting for the Savage Land's animals, done over (owner, 2026-12-23: "the models are terrible… do it all over").
An animal is lofted from real outlines (skull, trunk, limbs with their muscles), fused at about a centimetre, then WORKED: strokes push and cut the skin the way a
sculptor's tools do (brow, nostril, jaw line, tendons, folds), so the form is in the surface and not in a picture. The hide is baked from this to the game's model.
Terms: f forward, x to its left, z up, in hip heights. Blender gets (x, -f, z).
"""
import os, sys, math
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'interiors'))
import common as C
import bpy, bmesh
A = lambda *q: np.array(q, float)
def smooth(t): t = np.clip(t, 0, 1); return t * t * (3 - 2 * t)


def catmull(P, n):
    P = np.asarray(P, float); Q = np.concatenate([2 * P[:1] - P[1:2], P, 2 * P[-1:] - P[-2:-1]]); o = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1:i + 3]
        for k in range(n): t = k / n; o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    o.append(P[-1]); return np.array(o)


# ---- noise over many points at once
_p = np.random.default_rng(11).permutation(512); _p = np.concatenate([_p, _p]); _g = np.random.default_rng(5).normal(size=(512, 3)); _g /= np.linalg.norm(_g, axis=1)[:, None]
def perlin(P):
    P = np.asarray(P, float); i = np.floor(P).astype(int); f = P - i; u = f * f * f * (f * (f * 6 - 15) + 10); i = (i + 128) & 255; r = 0.
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                g = _g[_p[(_p[(_p[(i[:, 0] + a) & 511] + i[:, 1] + b) & 511] + i[:, 2] + c) & 511]]
                w = (u[:, 0] if a else 1 - u[:, 0]) * (u[:, 1] if b else 1 - u[:, 1]) * (u[:, 2] if c else 1 - u[:, 2]); r = r + w * ((f - (a, b, c)) * g).sum(1)
    return r * 1.6
def fbm(P, o=4): return sum(perlin(P * 2 ** k + 17.3 * k) / 2 ** k for k in range(o))
def creases(P, o=2):
    """thin valleys between soft swells, as skin folds are: 0 on the swell, 1 down the crease"""
    r = 0.
    for k in range(o): r = r + np.maximum(0, 1 - np.abs(perlin(P * 1.9 ** k + 9.1 * k)) * 5.5) ** 1.6 / 1.7 ** k
    return np.minimum(r, 1.4)


class Clay:
    def __init__(s): s.V = []; s.F = []; s.n = 0
    def add(s, V, F): s.V.append(np.asarray(V, float)); s.F += [tuple(i + s.n for i in f) for f in F]; s.n += len(V)
    def rings(s, R):
        """R: rings of points, all the same length, closed at both ends"""
        n, m = len(R), len(R[0]); V = [p for r in R for p in r]; F = [(i * m + k, i * m + (k + 1) % m, (i + 1) * m + (k + 1) % m, (i + 1) * m + k) for i in range(n - 1) for k in range(m)]
        for e in (0, n - 1): V.append(np.mean(R[e], 0)); c = len(V) - 1; F += [((c, e * m + (k + 1) % m, e * m + k) if e == 0 else (c, e * m + k, e * m + (k + 1) % m)) for k in range(m)]
        s.add(V, F)
    def trunk(s, S, seg=56, n=8):
        """stations (f, top, bottom, half width, how high the widest part sits 0..1, squareness)"""
        S = catmull(S, n); R = []
        for f, t, b, w, h, q in S:
            c = b + (t - b) * h; r = []
            for k in range(seg): a = k / seg * math.tau; ca, sa = math.cos(a), math.sin(a); e = 2 / q; x = w * abs(ca) ** e * (1 if ca > 0 else -1); z = (t - c if sa > 0 else c - b) * abs(sa) ** e * (1 if sa > 0 else -1); r.append((f, x, c + z))
            R.append(r)
        s.rings(R)
    def shape(s, S, n=6):
        """stations (f, half outline from the top middle round to the bottom middle [(x, z)...]), all with as many points"""
        O = catmull([[st[0]] + [v for p in st[1] for v in p] for st in S], n); R = []
        for o in O:
            h = catmull(o[1:].reshape(-1, 2), 5); L = [(o[0], max(x, 0), z) for x, z in h]; R.append(L + [(f, -x, z) for f, x, z in L[-2:0:-1]])
        s.rings(R)
    def limb(s, P, seg=28, n=7, sides=(1, -1)):
        """points (f, x, z, half width across, half depth in its own plane)"""
        S = catmull(P, n); S[:, 3:] = np.maximum(S[:, 3:], .002)
        for sd in sides:
            R = []; T = S.copy(); T[:, 1] *= sd
            for i, q in enumerate(T):
                d = T[min(i + 1, len(T) - 1), :3] - T[max(i - 1, 0), :3]; d /= np.linalg.norm(d) + 1e-9; u = A(0, 1, 0) - d * d[1]; u /= np.linalg.norm(u) + 1e-9; v = np.cross(d, u)
                R.append([q[:3] + u * math.cos(k / seg * math.tau) * q[3] + v * math.sin(k / seg * math.tau) * q[4] for k in range(seg)])
            s.rings(R)
    def egg(s, c, r, to=None, sides=(1, -1), n=16):
        """a muscle or a pad: centre, (half length, half width, half height), and the way its length runs"""
        d = A(*(to or (1, 0, 0))); d /= np.linalg.norm(d); w = A(0, 1, 0) - d * d[1]; w /= np.linalg.norm(w); h = np.cross(d, w)
        for sd in sides:
            R = []
            for i in range(1, n): a = i / n * math.pi; R.append([(A(*c) + d * math.cos(a) * r[0] + w * math.sin(a) * math.cos(b) * r[1] + h * math.sin(a) * math.sin(b) * r[2]) * (1, sd, 1) for b in np.arange(24) / 24 * math.tau])
            s.rings(R)
    def fuse(s, voxel, soften=6):
        V = np.concatenate(s.V); ob = C.mesh_obj('clay', [(v[1], -v[0], v[2]) for v in V], s.F); b = bmesh.new(); b.from_mesh(ob.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(ob.data); b.free()
        m = ob.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m.adaptivity = 0; ob = C.apply_mods(ob)
        if soften: m = ob.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = soften; ob = C.apply_mods(ob)
        return Skin(ob)


class Skin:
    """the fused clay, and the tools"""
    def __init__(s, ob): s.ob = ob; s.read()
    def read(s):
        me = s.ob.data; n = len(me.vertices); q = np.empty(n * 3); me.vertices.foreach_get('co', q); q = q.reshape(-1, 3); s.P = np.stack([-q[:, 1], q[:, 0], q[:, 2]], 1); q = np.empty(n * 3); me.vertices.foreach_get('normal', q); q = q.reshape(-1, 3); s.N = np.stack([-q[:, 1], q[:, 0], q[:, 2]], 1)
    def write(s): me = s.ob.data; P = s.P; me.vertices.foreach_set('co', np.stack([P[:, 1], -P[:, 0], P[:, 2]], 1).ravel()); me.update(); s.read()
    def dist(s, L, M=None):
        P = s.P if M is None else s.P[M]; L = np.asarray(L, float); best = np.full(len(P), 9.); at = np.zeros(len(P)); n = max(1, len(L) - 1)
        for i in range(n):
            a = L[i]; b = L[min(i + 1, len(L) - 1)]; d = b - a; q = d.dot(d); t = np.clip(((P - a) @ d) / q, 0, 1) if q > 1e-12 else np.zeros(len(P)); e = np.linalg.norm(P - a - t[:, None] * d, axis=1); m = e < best; best = np.where(m, e, best); at = np.where(m, (i + t) / n, at)
        return best, at
    def near(s, L, r): L = np.asarray(L, float); lo, hi = L.min(0) - r, L.max(0) + r; return np.nonzero(((s.P > lo) & (s.P < hi)).all(1))[0]
    def stroke(s, L, r, amt, hard=1., ends=.25, both=True, way=None, curve=True):
        """draw along L: amt > 0 raises, < 0 cuts, in hip heights. hard > 1 pinches to a line, < 1 is a broad pad. ends: how much of each end fades. way: push that way instead of outward"""
        L = catmull(L, 6) if curve and len(L) > 2 else np.asarray(L, float)
        for sd in ((1, -1) if both else (1,)):
            Q = L * (1, sd, 1); M = s.near(Q, r)
            if not len(M): continue
            d, t = s.dist(Q, M); k = smooth(1 - d / r) ** hard * (smooth(t / ends) * smooth((1 - t) / ends) if ends and len(L) > 1 else 1); D = s.N[M] if way is None else A(way[0], way[1] * sd, way[2])[None]; s.P[M] += D * (k * amt)[:, None]
        return s
    def field(s, h): s.P += s.N * np.asarray(h)[:, None]; s.write(); return s
    def relax(s, mask, it=4):
        me = s.ob.data; n = len(s.P); e = np.empty(len(me.edges) * 2, int); me.edges.foreach_get('vertices', e); a, b = e[::2], e[1::2]; c = np.bincount(np.concatenate([a, b]), minlength=n)[:, None]
        for _ in range(it): m = np.stack([np.bincount(a, s.P[b, k], n) + np.bincount(b, s.P[a, k], n) for k in range(3)], 1) / np.maximum(c, 1); s.P += (m - s.P) * mask[:, None]
        s.write(); return s


def clay_view(obs, name, cams, size=900, samples=24, clay=True):
    """studio light, camera set by hand: {tag: (eye, target, lens)} in animal terms"""
    size = int(os.environ.get('SIZE', size)); samples = int(os.environ.get('SAMPLES', samples))
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('THREADS', 3)); sc.cycles.max_bounces = 3; sc.render.use_persistent_data = True; sc.render.resolution_x = int(size * 1.4); sc.render.resolution_y = size; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    w = bpy.data.worlds.new('w'); w.use_nodes = True; w.node_tree.nodes['Background'].inputs['Color'].default_value = (.36, .40, .46, 1); w.node_tree.nodes['Background'].inputs['Strength'].default_value = .55; sc.world = w; add = []
    if clay:
        m = bpy.data.materials.new('clay'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.36, .27, .21, 1); b.inputs['Roughness'].default_value = .55
        for o in obs:
            if not o.data.materials or clay == 'all': o.data.materials.clear(); o.data.materials.append(m)
    g = C.grid('floor', 40, 40, 1, 1, 0); fm = bpy.data.materials.new('f'); fm.use_nodes = True; fm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.20, .20, .20, 1); g.data.materials.append(fm); add.append(g)
    from mathutils import Vector
    for loc, en, sz, col in (((3.2, -3.6, 4.2), 420, 1.6, (1, .95, .88)), ((-4, -2.5, 1.6), 90, 3, (.8, .88, 1)), ((1.5, 3.8, 3.4), 330, 1.8, (1, 1, 1))):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = en; l.size = sz; l.color = col; o = C.link(bpy.data.objects.new('l', l)); o.location = loc; o.rotation_euler = (Vector((0, -.3, .9)) - o.location).to_track_quat('-Z', 'Y').to_euler(); add.append(o)
    cd = bpy.data.cameras.new('c'); co = C.link(bpy.data.objects.new('c', cd)); sc.camera = co; add.append(co); os.makedirs(C.PREVIEW_DIR, exist_ok=True)
    for tag, (e, t, lens) in cams.items():
        e, t = Vector((e[1], -e[0], e[2])), Vector((t[1], -t[0], t[2])); cd.lens = lens; co.location = e; co.rotation_euler = (t - e).to_track_quat('-Z', 'Y').to_euler(); sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = os.path.join(C.PREVIEW_DIR, f'{name}_{tag}.png'); bpy.ops.render.render(write_still=True)
    for a in add: bpy.data.objects.remove(a)
