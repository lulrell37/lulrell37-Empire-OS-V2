"""The Savage Land's animals (src/savageSim.js FOES), modelled whole: muscle and bone laid out as tapering limbs, fused into one skin, wrinkled where it folds,
painted by where each part of the hide lies, with separate teeth, claws, horns and eyes; and a skeleton src/dinoBody.js moves.
    .tools/blender.sh -b -t 3 --python tools/creatures/dinos.py -- raptor rex ...
Written in the animal's own terms: f forward, x to its left, z up, in hip heights. Blender gets (x, -f, z), the game (x, z, f). Every bone rests square to
the world, so in the game a turn about x is always a nod and about y always a turn of the body.
"""
import os, sys, math, random
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'interiors'))
import common as C
import bpy, bmesh
from mathutils import Vector, Matrix, noise
C.OUT_DIR = os.path.join(C.ROOT, 'assets', 'models', 'creatures'); C.CATALOG = os.path.join(C.OUT_DIR, 'catalog.json'); C.PREVIEW_DIR = os.path.join(C.ROOT, 'scratch', 'office-look3', 'out', 'creatures')
os.makedirs(C.OUT_DIR, exist_ok=True); os.makedirs(C.PREVIEW_DIR, exist_ok=True); C.MAX_BYTES = 6 * 1024 * 1024
A = lambda *q: np.array(q, float)
mix = lambda a, b, t: tuple(p + (q - p) * t for p, q in zip(a, b))
cl = lambda v, a=0., b=1.: a if v < a else b if v > b else v
def sm(t): t = cl(t); return t * t * (3 - 2 * t)


# ---- a limb: points (f, x, z, side radius, radius in its own plane), smoothed through
def spline(P, n=9):
    P = np.array(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); o = []
    for i in range(1, len(Q) - 2):
        for k in range(n):
            t = k / n; a, b, c, d = Q[i - 1:i + 3]; o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    o.append(P[-1]); o = np.array(o); o[:, 3:] = np.maximum(o[:, 3:], .002); return o


class Beast:
    def __init__(s, H, seed=1): s.H = H; s.R = random.Random(seed); s.V = []; s.F = []; s.chains = []; s.bones = []; s.parts = []; s.jaw = ([], []); s.seed = seed
    def bone(s, name, parent, f, x, z): s.bones.append((name, parent, (f, x, z)))
    def chain(s, P, joints, jaw=False, seg=20, skin=True):
        """joints: (bone, where along the points it takes over, over how much)"""
        S = spline(P)
        if skin:
            V, Fc = s.jaw if jaw else (s.V, s.F); b = len(V); n = len(S)
            for i, q in enumerate(S):
                d = S[min(i + 1, n - 1)][:3] - S[max(i - 1, 0)][:3]; d /= np.linalg.norm(d) + 1e-9; u = np.cross(d, A(0, 0, 1) if abs(d[2]) < .9 else A(1, 0, 0)); u /= np.linalg.norm(u) + 1e-9
                if abs(d[2]) >= .9: u = A(0, 1, 0) - d * d[1]; u /= np.linalg.norm(u)
                if u[1] < 0: u = -u
                v = np.cross(d, u)
                for k in range(seg): a = k / seg * math.tau; V.append(tuple(q[:3] + u * math.cos(a) * q[3] + v * math.sin(a) * q[4]))
            for i in range(n - 1):
                for k in range(seg): Fc.append((b + i * seg + k, b + i * seg + (k + 1) % seg, b + (i + 1) * seg + (k + 1) % seg, b + (i + 1) * seg + k))
            for e in (0, n - 1): V.append(tuple(S[e][:3])); c = len(V) - 1; Fc.extend((c, b + e * seg + (k + 1) % seg, b + e * seg + k) if e == 0 else (c, b + e * seg + k, b + e * seg + (k + 1) % seg) for k in range(seg))
        W = []
        for i in range(len(S)):
            t = i / 9; w = {}
            for (nm, at, wd) in joints:
                k = sm((t - at) / wd + .5) if at > -9 else 1.
                for q in w: w[q] *= 1 - k
                w[nm] = k
            W.append({k: v for k, v in w.items() if v > .01})
        s.chains.append((S, W, jaw))
    def both(s, P, joints, **k):
        for sd, t in ((1, '_l'), (-1, '_r')): s.chain([(p[0], p[1] * sd, *p[2:]) for p in P], [(n + t, a, w) if n[0] != '=' else (n[1:], a, w) for n, a, w in joints], **k)
    def fuse(s, V, Fc, voxel, smooth, tris):
        ob = C.mesh_obj('skin', [(v[1], -v[0], v[2]) for v in V], Fc); b = bmesh.new(); b.from_mesh(ob.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(ob.data); b.free()
        m = ob.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; m.adaptivity = 0; ob = C.apply_mods(ob)
        m = ob.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = smooth; ob = C.apply_mods(ob)
        for v in ob.data.vertices: v.co.z = max(v.co.z, .0)
        # folds and weight: skin that hangs, wrinkles round the joints, small knobs
        me = ob.data; me.update(); N = [v.normal.copy() for v in me.vertices]
        for v, n in zip(me.vertices, N):
            p = v.co; a = noise.noise(Vector((p.x * 3, p.y * 3, p.z * 3)) + Vector((s.seed, 0, 0))); w = noise.noise(Vector((p.x * 5, p.y * 21, p.z * 9))) * .6 + noise.noise(Vector((p.x * 7, p.y * 11, p.z * 34))) * .4
            v.co = p + n * (a * .010 + (w * .0045 if s.wr else 0) * s.wr)
        t = C.tri_count(ob)
        if t > tris: m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = tris / t; m.use_collapse_triangulate = True; ob = C.apply_mods(ob)
        return ob
    def weigh(s, ob, jaw=None):
        me = ob.data; n = len(me.vertices); co = np.empty(n * 3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); P = np.stack([-co[:, 1], co[:, 0], co[:, 2]], 1); tot = [dict() for _ in range(n)]; acc = np.zeros(n)
        for S, W, j in s.chains:
            if jaw is not None and j != jaw: continue
            R = (S[:, 3] + S[:, 4]) / 2; q = np.linalg.norm(P[:, None, :] - S[None, :, :3], axis=2) / np.maximum(R, .012)[None]; i = q.argmin(1); k = 1 / (q[np.arange(n), i] + .12) ** 9
            for v in range(n):
                for b, w in W[i[v]].items(): tot[v][b] = tot[v].get(b, 0) + w * k[v]
        for v, T in enumerate(tot):
            L = sorted(T.items(), key=lambda q: -q[1])[:4]; a = sum(w for _, w in L)
            for b, w in L:
                if w / a > .012: (ob.vertex_groups.get(b) or ob.vertex_groups.new(name=b)).add([v], w / a, 'REPLACE')
    # a hard thing that goes with one bone. V in animal terms
    def part(s, V, Fc, mat, bone, smooth=True, col=None): ob = C.mesh_obj('p', [(v[1], -v[0], v[2]) for v in V], Fc, mat, smooth); g = ob.vertex_groups.new(name=bone); g.add(range(len(V)), 1, 'REPLACE'); s.parts.append((ob, col)); return ob
    def spike(s, P, bone, mat, seg=10, col=None, flat=1.):
        S = spline(P, 6); V, Fc = [], []; n = len(S)
        for i, q in enumerate(S):
            d = S[min(i + 1, n - 1)][:3] - S[max(i - 1, 0)][:3]; d /= np.linalg.norm(d) + 1e-9; h = A(0, 1, 0) if abs(d[1]) < .8 else A(1, 0, 0); u = h - d * d.dot(h); u /= np.linalg.norm(u); v = np.cross(d, u)
            for k in range(seg): a = k / seg * math.tau; V.append(tuple(q[:3] + u * math.cos(a) * q[3] * flat + v * math.sin(a) * q[3]))
        for i in range(n - 1):
            for k in range(seg): Fc.append((b0 := i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k))
        V.append(tuple(S[-1][:3])); Fc += [((n - 1) * seg + k, (n - 1) * seg + (k + 1) % seg, len(V) - 1) for k in range(seg)]; ob = s.part(V, Fc, mat, bone, True, col); b = bmesh.new(); b.from_mesh(ob.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(ob.data); b.free(); return ob
    def ball(s, c, r, mat, bone, sq=(1, 1, 1), n=14):
        V, Fc = [], []
        for i in range(n + 1):
            for k in range(n * 2): a, b = i / n * math.pi, k / n * math.pi; V.append((c[0] + r * sq[0] * math.sin(a) * math.cos(b), c[1] + r * sq[1] * math.cos(a), c[2] + r * sq[2] * math.sin(a) * math.sin(b)))
        for i in range(n):
            for k in range(n * 2): Fc.append((i * n * 2 + k, i * n * 2 + (k + 1) % (n * 2), (i + 1) * n * 2 + (k + 1) % (n * 2), (i + 1) * n * 2 + k))
        ob = s.part(V, Fc, mat, bone); b = bmesh.new(); b.from_mesh(ob.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(ob.data); b.free(); return ob


# ---- hide: scales as a normal map and a little dirt between them; the animal's own colours are painted on the skin itself
def scales():
    def field():
        n = 1024; rng = np.random.default_rng(4); g = 44; v, u = np.mgrid[0:n, 0:n].astype(np.float32) / n * g; best = np.full((n, n), 9., np.float32); sec = best.copy(); jx, jy, sz = rng.random((g, g)), rng.random((g, g)), rng.random((g, g)) * .28
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                i = np.floor(u).astype(int) + di; j = np.floor(v).astype(int) + dj; a, b = i % g, j % g; d = np.hypot(u - (i + .15 + .7 * jx[b, a]), (v - (j + .15 + .7 * jy[b, a])) * 1.15) - sz[b, a]; m = d < best; sec = np.where(m, best, np.minimum(sec, d)); best = np.where(m, d, best)
        return np.clip((sec - best) * 2.6, 0, 1) ** .55
    h = {}
    def H():
        if 'h' not in h: h['h'] = field()
        return h['h']
    def nor(u, v): f = H(); w = C.noise2(u, v, 9, 3, 3); return C.height_to_normal(f * .6 + w * .9, 2.2)
    def alb(u, v): f = H(); w = C.noise2(u, v, 5, 8, 4); k = (.74 + .24 * f) * (.86 + .2 * w); return np.stack([k, k * .985, k * .96], -1)
    def rgh(u, v): f = H(); k = .86 - .30 * f; return np.stack([k] * 3, -1)
    return {'Color': C.gen_map('dino_scale2_c', 1024, alb), 'NormalGL': C.gen_map('dino_scale2_n', 1024, nor, 'Non-Color'), 'Roughness': C.gen_map('dino_scale_r', 1024, rgh, 'Non-Color')}


def hide_mat():
    m = C.pbr('dino_hide', maps=scales(), rough=.7, normal=.9); nt = m.node_tree; b = nt.nodes['Principled BSDF']; L = b.inputs['Base Color'].links[0]; src = L.from_socket; x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs['Factor'].default_value = 1; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'
    nt.links.new(src, x.inputs[6]); nt.links.new(a.outputs['Color'], x.inputs[7]); nt.links.new(x.outputs[2], b.inputs['Base Color']); return m


flat = lambda n, c, r, **k: C.pbr(n, color=c, rough=r, **k)
MT = lambda: {'hide': hide_mat(), 'tooth': flat('dino_tooth', (.78, .70, .54), .32), 'claw': flat('dino_claw', (.055, .045, .038), .3), 'horn': C.pbr('dino_horn', asset='Wood066', tint=(.20, .155, .105), mix=.96, rough=.42, rough_tex=False, normal=.25), 'pupil': flat('dino_pupil', (.004, .004, .004), .04)}
eye_mat = lambda c: flat('dino_eye', c, .05, coat=1.)


def paint(ob, col, jaw=False):
    me = ob.data; a = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); me.update()
    for i, v in enumerate(me.vertices):
        f, x, z = -v.co.y, v.co.x, v.co.z; c = col(f, x, z, (-v.normal.y, v.normal.x, v.normal.z), jaw) if callable(col) else col; a.data[i].color = (*[cl(q) for q in c], 1)
    me.color_attributes.active_color = a; me.color_attributes.render_color_index = me.color_attributes.active_color_index


nz = lambda x, y, z=0., k=1.: noise.noise(Vector((x * k + 7.3, y * k + 1.9, z * k + 4.1)))


def finish(name, B, col, desc, voxel, tris, wr=1., smooth=6, cam=None):
    """fuse, weigh, paint, put the bones in, export the animal and its far-off self"""
    B.wr = wr; M = B.M; H = B.H; obs = []
    for jaw, (V, Fc) in ((False, (B.V, B.F)), (True, B.jaw)):
        if not V: continue
        ob = B.fuse(V, Fc, voxel * (.6 if jaw else 1), smooth if not jaw else 3, tris if not jaw else tris // 9); B.weigh(ob, jaw); C.set_smooth(ob); paint(ob, col, jaw); ob.data.materials.clear(); ob.data.materials.append(M['hide']); C.uv_box(ob, .40); obs.append(ob)
    for a in getattr(B, 'eyes', []): set_eyes(B, obs[0], *a)
    for ob, c in B.parts:
        paint(ob, c or (col if ob.data.materials and ob.data.materials[0] == M['hide'] else (1, 1, 1)))   # bumps and lids take the hide's own colours
        if not ob.data.uv_layers: C.uv_box(ob, .5)
        obs.append(ob)
    ob = C.join(obs, name); ob.data.transform(Matrix.Scale(H, 4)); ob.data.update()
    ad = bpy.data.armatures.new(name + '_rig'); rig = C.link(bpy.data.objects.new(name + '_rig', ad)); C._select_only(rig); bpy.ops.object.mode_set(mode='EDIT'); E = {}
    for n, p, (f, x, z) in B.bones: e = ad.edit_bones.new(n); e.head = (x * H, -f * H, z * H); e.tail = (x * H, -f * H, z * H + .1 * H); e.roll = 0; E[n] = e; e.parent = E.get(p)
    bpy.ops.object.mode_set(mode='OBJECT')
    def export(o, path, q):
        for m in list(o.modifiers): o.modifiers.remove(m)
        o.parent = rig; md = o.modifiers.new('rig', 'ARMATURE'); md.object = rig
        for x in bpy.context.scene.objects: x.select_set(False)
        o.select_set(True); rig.select_set(True); bpy.context.view_layer.objects.active = rig
        kw = dict(filepath=path, export_format='GLB', use_selection=True, export_apply=False, export_image_format='JPEG', export_image_quality=q, export_yup=True, export_skins=True, export_animations=False, export_materials='EXPORT', export_extras=False, export_influence_nb=4)
        try: bpy.ops.export_scene.gltf(**kw, export_vertex_color='ACTIVE')
        except TypeError: bpy.ops.export_scene.gltf(**kw)
        return os.path.getsize(path)
    full = os.path.join(C.OUT_DIR, name + '.glb'); t = C.tri_count(ob); sz = export(ob, full, 86); print(f'[{name}] full: {t} tris, {sz / 1e6:.2f} MB')
    ob.modifiers.clear(); C.render_preview(ob, name, cam or {'dir': (.8, -1, .22), 'zoom': 1.05}, size=900)
    c = [v for n, p, v in B.bones if n == 'head'][0]; C.render_preview(ob, name + '_head', {'dir': (.55, -.8, .12), 'zoom': .36 if name not in ('brachio',) else .16, 'offset': tuple(np.array((c[1] * H, -(c[0] + .16) * H, c[2] * H)) - np.array([ob.matrix_world @ Vector(q) for q in ob.bound_box]).mean(0))}, size=700)
    lod = C.dup(ob, name + '_lod'); m = lod.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, 2600 / t); m.use_collapse_triangulate = True; lod = C.apply_mods(lod); C._scale_images(256, 256); lt = C.tri_count(lod); lsz = export(lod, os.path.join(C.OUT_DIR, name + '_lod.glb'), 78)
    import json; cat = json.load(open(C.CATALOG)) if os.path.exists(C.CATALOG) else {}; cat[name] = {'file': name + '.glb', 'lod': name + '_lod.glb', 'hip': H, 'triangles': t, 'lodTriangles': lt, 'bytes': sz, 'lodBytes': lsz, 'description': desc, 'bones': {n: [round(q * H, 4) for q in (x, z, f)] for n, p, (f, x, z) in B.bones}}; json.dump(dict(sorted(cat.items())), open(C.CATALOG, 'w'), indent=1)


def eyes(B, f, x, z, r, col, slit=True): B.__dict__.setdefault('eyes', []).append((f, x, z, r, col, slit))


def set_eyes(B, skin, f, x, z, r, col, slit):
    """seated in the finished skin, wherever the fused skull really is at that spot, under a lid of the same hide"""
    bpy.context.view_layer.update(); m = eye_mat(col); hit, p, n, _ = skin.ray_cast(Vector((.8, -f, z)), Vector((-1, 0, 0))); x = p.x - r * .28 if hit else x
    for s in (1, -1):
        B.ball((f, x * s, z), r, m, 'head'); B.ball((f + r * .20, (x + r * .70) * s, z), r * .42, B.M['pupil'], 'head', (.42 if slit else .9, .9, 1.15 if slit else .9))
        B.ball((f - r * .12, (x - r * .10) * s, z + r * .62), r * 1.22, B.M['hide'], 'head', (1.28, .92, .62), 14); B.ball((f - r * .05, (x - r * .22) * s, z - r * .78), r * 1.12, B.M['hide'], 'head', (1.22, .85, .42), 14)


def teeth(B, up, lo, r, n, rough=.25):
    """up / lo: the lip line [(f, x, z)] on the left side; n teeth a side, uneven as real ones are"""
    for line, bone, d in ((up, 'head', -1), (lo, 'jaw', 1)):
        L = np.array(line, float); u = np.linspace(0, len(L) - 1.001, n)
        for i, t in enumerate(u):
            k = int(t); p = L[k] + (L[min(k + 1, len(L) - 1)] - L[k]) * (t - k); h = r * (3.2 + 2.2 * math.sin(i / n * math.pi)) * (.75 + B.R.random() * .5) * (1 if d < 0 else .72)
            for s in (1, -1): B.spike([(p[0], p[1] * s, p[2] - d * r * .9, r, r), (p[0] - r * .3, p[1] * s, p[2] + d * h * .5, r * .75, r), (p[0] - r * .9, p[1] * s * .985, p[2] + d * h, r * .12, r)], bone, B.M['tooth'], 6)


def feet(B, f, x, z, L, r, claw, bone, toes=((-.42, .86), (0, 1.), (.42, .86)), hook=None):
    for i, (a, k) in enumerate(toes):
        dx, df = math.sin(a), math.cos(a); P = [(f + df * L * k * t, x + dx * L * k * t, max(.026, z * (1 - t) + r * .8 * t + math.sin(t * math.pi) * r * .7), r * (1.05 - .42 * t), r * (1.05 - .42 * t)) for t in (0, .35, .7, 1)]; B.both(P, [(bone, -99, 1)], seg=12); e = P[-1]
        for s, t in ((1, '_l'), (-1, '_r')): B.spike([(e[0] - df * r * .4, (e[1] - dx * r * .4) * s, e[2] + r * .1, r * .55, 0), (e[0] + df * claw * .55, (e[1] + dx * claw * .55) * s, e[2] + r * .12, r * .4, 0), (e[0] + df * claw, (e[1] + dx * claw) * s, r * .12, r * .06, 0)], bone + t, B.M['claw'], 8)
    if hook:
        for s, t in ((1, '_l'), (-1, '_r')): q = (f + L * .42, (x - L * .34) * s, z + .055); B.chain([(f, (x - .012) * s, z + .02, r, r), (q[0] - .02, q[1], q[2] + .01, r * .95, r * .95), (q[0] + .012, q[1], q[2] + .012, r * .7, r * .7)], [(bone + t, -99, 1)], seg=10); B.spike([(q[0], q[1], q[2] + .012, r * .62, 0), (q[0] + hook * .42, q[1], q[2] + hook * .34, r * .5, 0), (q[0] + hook * .78, q[1], q[2] + hook * .20, r * .28, 0), (q[0] + hook * .92, q[1], q[2] - hook * .12, r * .04, 0)], bone + t, B.M['claw'], 9)


# ---- two-legged hunters
def theropod(H, T, S, J, leg, foot, arm, seed, legk=1., headb=0.):
    B = Beast(H, seed); B.M = MT(); n = len(T); hip = next(i for i, p in enumerate(T) if p[0] >= 0); f = [p[0] for p in T]; tl = [-.22, -.62, -1.02, -1.42]
    at = lambda v: float(np.interp(v, f, range(n))); zat = lambda v: float(np.interp(v, f, [p[1] for p in T])); body = [(p[0], 0, p[1], p[2], p[3]) for p in T]
    B.bone('root', None, 0, 0, 0); B.bone('hips', 'root', 0, 0, zat(0)); B.bone('spine', 'hips', .26, 0, zat(.26)); B.bone('chest', 'spine', .56, 0, zat(.56)); nf = [f[-1] - (f[-1] - .56) * k for k in (.62, .30)]
    B.bone('neck1', 'chest', nf[0], 0, zat(nf[0])); B.bone('neck2', 'neck1', nf[1], 0, zat(nf[1])); B.bone('head', 'neck2', T[-1][0], 0, T[-1][1]); B.bone('jaw', 'head', J[0][0], 0, J[0][1] + J[0][3] * .6)
    p = 'hips'
    for i, v in enumerate(tl): B.bone(f'tail{i + 1}', p, v, 0, zat(v)); p = f'tail{i + 1}'
    B.chain(body, [('tail4', -99, 1), ('tail3', at(tl[3]), 1.1), ('tail2', at(tl[2]), 1.1), ('tail1', at(tl[1]), 1.1), ('hips', at(tl[0]), 1.2), ('spine', at(.2), 1.1), ('chest', at(.5), 1.1), ('neck1', at(nf[0]), 1.1), ('neck2', at(nf[1]), 1.), ('head', at(f[-1]) - .1, .8)], seg=28)
    B.chain([(p[0], 0, p[1], p[2], p[3]) for p in S], [('head', -99, 1)], seg=24); B.chain([(p[0], 0, p[1], p[2], p[3]) for p in J], [('jaw', -99, 1)], jaw=True, seg=20)
    k = legk; L = [(.0, .10, .96, .10 * k, .17 * k), (.09, .155, .80, .108 * k, .155 * k), (.19, .165, .62, .075 * k, .105 * k), (.10, .16, .46, .062 * k, .078 * k), (-.075, .16, .30, .040 * k, .044 * k), (-.05, .16, .16, .036 * k, .040 * k), (.02, .16, .055, .042 * k, .040 * k)]
    B.both(L, [('=hips', -99, 1), ('thigh', .45, .9), ('shin', 2.1, .8), ('meta', 4., .7), ('foot', 5.6, .7)], seg=18)
    for s, t in ((1, '_l'), (-1, '_r')): B.bone('thigh' + t, 'hips', .05, .13 * s, .88); B.bone('shin' + t, 'thigh' + t, .185, .165 * s, .61); B.bone('meta' + t, 'shin' + t, -.07, .16 * s, .30); B.bone('foot' + t, 'meta' + t, .01, .16 * s, .06)
    feet(B, .0, .16, .055, *foot)
    a = arm; B.both([(q[0], q[1], q[2], q[3], q[3]) for q in a], [('=chest', -99, 1), ('arm', .4, .7), ('fore', 1.9, .7)], seg=12)
    for s, t in ((1, '_l'), (-1, '_r')):
        B.bone('arm' + t, 'chest', a[0][0], a[0][1] * s, a[0][2]); B.bone('fore' + t, 'arm' + t, a[2][0], a[2][1] * s, a[2][2]); e = a[-1]
        for i in (-1, 0, 1): B.spike([(e[0] - e[3], (e[1] + i * e[3] * .7) * s, e[2], e[3] * .62, 0), (e[0] + e[3] * 2.6, (e[1] + i * e[3] * 1.3) * s, e[2] - e[3] * .5, e[3] * .42, 0), (e[0] + e[3] * 4.4, (e[1] + i * e[3] * 1.2) * s, e[2] - e[3] * 2.4, e[3] * .06, 0)], 'fore' + t, B.M['claw'], 7)
    B.S, B.J, B.T = S, J, T; ln = lambda Q, d, i0, w=.84: [(q[0], q[2] * w, q[1] + d * q[3] * .62) for q in Q[i0:-1]] + [(Q[-1][0] - .012, Q[-1][2] * .5, Q[-1][1] + d * Q[-1][3] * .5)]
    B.lip = (ln(S, -1, 2), ln(J, 1, 2)); q0, q1 = J[0], J[-2]
    B.spike([(q0[0] + .03, 0, q0[1] + q0[3] * .75, q0[2] * .42, 0), ((q0[0] + q1[0]) / 2, 0, (q0[1] + q1[1]) / 2 + q0[3] * .72, q0[2] * .36, 0), (q1[0], 0, q1[1] + q1[3] * 1.1, q0[2] * .10, 0)], 'jaw', B.M['hide'], 12, (.42, .10, .10)); return B


mouth = (.30, .075, .07)
def gum(B, f, z, n, jaw): return (jaw and n[2] > .55 and f < B.J[-1][0] - .01 and f > B.J[0][0]) or (not jaw and n[2] < -.6 and f > B.J[0][0] + .02 and f < B.S[-1][0] - .02 and z > .3)


def raptor():
    T = [(-2.0, 1.14, .012, .014), (-1.6, 1.12, .030, .036), (-1.15, 1.07, .054, .066), (-.72, 1.03, .092, .118), (-.33, 1.0, .145, .19), (0, .98, .178, .245), (.3, .97, .182, .262), (.56, 1.0, .165, .235), (.76, 1.10, .112, .165), (.88, 1.26, .078, .115), (.96, 1.43, .066, .094), (1.05, 1.55, .068, .092)]
    S = [(1.03, 1.585, .062, .068), (1.13, 1.61, .078, .078), (1.25, 1.60, .070, .070), (1.38, 1.578, .050, .055), (1.50, 1.562, .040, .044), (1.58, 1.55, .024, .028)]; J = [(1.06, 1.525, .050, .034), (1.18, 1.505, .060, .032), (1.34, 1.498, .044, .027), (1.48, 1.498, .034, .022), (1.565, 1.504, .019, .015)]
    B = theropod(1.28, T, S, J, None, (.235, .026, .075, 'foot', ((-.40, .84), (.06, 1.), (.46, .86)), .12), [(.62, .10, 1.02, .05), (.64, .165, .90, .043), (.60, .185, .78, .032), (.76, .18, .72, .024), (.88, .17, .70, .019)], 3)
    eyes(B, 1.185, .064, 1.638, .021, (.85, .42, .05)); teeth(B, *B.lip, .0066, 13)
    for s in (1, -1): B.spike([(1.10, .055 * s, 1.66, .016, 0), (1.17, .068 * s, 1.678, .015, 0), (1.25, .056 * s, 1.655, .006, 0)], 'head', B.M['hide'], 9, (.10, .085, .06))   # the brow
    # a mane of quills from the skull down the neck, and a fan on the arms and the tail's end
    q = (.055, .043, .036); R = B.R
    for i in range(54): u = i / 53; f = 1.10 - .62 * u; z = float(np.interp(f, [p[0] for p in T] + [1.1], [p[1] + p[3] for p in T] + [1.66])) - .012; b = 'head' if f > 1.02 else 'neck2' if f > .90 else 'neck1' if f > .74 else 'chest'; x = (R.random() - .5) * .05; L = .075 + .06 * math.sin(u * math.pi) + R.random() * .03; B.spike([(f, x, z, .0065, 0), (f - L * .55, x * 1.4, z + L * .62, .0055, 0), (f - L * 1.05, x * 1.9, z + L * .75, .0008, 0)], b, B.M['claw'], 5, None, .4)
    def col(f, x, z, n, jaw):
        if gum(B, f, z, n, jaw): return mouth
        back = sm((n[2] + .35) / 1.0) if f > -.5 else sm(n[2] * .7 + .6); st = sm((math.sin(f * 15 + nz(f, z, x, 2.2) * 3.4 + abs(x) * 5) - .15) / .5) * sm(back * 1.4) * (1 if z > .62 else .5); c = mix((.62, .47, .29), (.36, .235, .125), back); c = mix(c, (.075, .055, .042), st * .92); c = mix(c, (.78, .66, .47), sm((-n[2] - .15) / .5) * (.8 if z > .5 else .2)); c = mix(c, (.10, .075, .055), sm((.30 - z) / .28) * .8 if f < .5 and f > -.6 else 0)
        if f > 1.0: c = mix(c, (.52, .13, .055), sm((f - 1.02) / .1) * sm((n[2] + .3) / .8) * .8)
        k = .86 + .3 * nz(f, x, z, 9); return tuple(q * k for q in c)
    finish('raptor', B, col, 'raptor: quilled, striped, a hooked claw on each foot', .0125, 13500, .8, 4)


def compy():
    T = [(-2.1, 1.16, .010, .011), (-1.6, 1.14, .024, .028), (-1.15, 1.08, .045, .052), (-.72, 1.03, .080, .10), (-.33, 1.0, .125, .165), (0, .98, .15, .21), (.3, .98, .15, .215), (.54, 1.04, .125, .175), (.70, 1.18, .075, .105), (.79, 1.38, .052, .07), (.86, 1.58, .046, .062), (.95, 1.70, .05, .066)]
    S = [(.93, 1.73, .048, .052), (1.02, 1.75, .062, .064), (1.13, 1.735, .052, .054), (1.25, 1.715, .034, .038), (1.34, 1.70, .018, .02)]; J = [(.96, 1.68, .038, .025), (1.06, 1.665, .044, .023), (1.18, 1.66, .03, .018), (1.32, 1.665, .013, .011)]
    B = theropod(.44, T, S, J, None, (.24, .024, .06, 'foot'), [(.58, .08, 1.06, .038), (.60, .13, .95, .03), (.56, .14, .85, .024), (.68, .14, .80, .018), (.77, .13, .79, .013)], 9, .82); eyes(B, 1.045, .05, 1.77, .024, (.9, .62, .08), False); teeth(B, *B.lip, .005, 9)
    def col(f, x, z, n, jaw):
        if gum(B, f, z, n, jaw): return mouth
        b = sm((n[2] + .3) / .9); c = mix((.70, .66, .36), (.16, .30, .13), b); c = mix(c, (.06, .13, .07), sm((nz(f * 1.3, z, x, 11) - .08) / .16) * b * .85); c = mix(c, (.12, .34, .36), sm((f - .9) / .1) * b * .7); return tuple(q * (.88 + .25 * nz(f, x, z, 12)) for q in c)
    finish('compy', B, col, 'compy: hen-sized, green, always several', .0135, 6000, .6, 4)


def rex():
    T = [(-1.95, 1.02, .018, .022), (-1.5, 1.05, .055, .07), (-1.05, 1.06, .105, .135), (-.65, 1.05, .165, .21), (-.3, 1.03, .225, .295), (0, 1.0, .262, .36), (.32, .97, .275, .39), (.6, 1.0, .245, .345), (.80, 1.12, .185, .27), (.94, 1.25, .150, .22), (1.06, 1.36, .140, .195)]
    S = [(1.03, 1.42, .13, .14), (1.16, 1.475, .172, .165), (1.32, 1.47, .158, .155), (1.50, 1.44, .112, .132), (1.66, 1.415, .094, .115), (1.79, 1.385, .066, .078)]; J = [(1.08, 1.285, .125, .075), (1.24, 1.255, .140, .066), (1.44, 1.248, .108, .058), (1.62, 1.255, .086, .052), (1.765, 1.27, .055, .04)]
    B = theropod(3.35, T, S, J, None, (.245, .042, .06, 'foot'), [(.70, .17, .95, .04), (.74, .21, .87, .034), (.72, .215, .80, .026), (.80, .21, .765, .020), (.85, .205, .75, .016)], 5, 1.34)
    eyes(B, 1.285, .125, 1.548, .0165, (.80, .36, .03)); teeth(B, *B.lip, .0088, 15)
    for s in (1, -1):
        B.spike([(1.18, .115 * s, 1.60, .030, 0), (1.29, .135 * s, 1.608, .032, 0), (1.40, .105 * s, 1.572, .014, 0)], 'head', B.M['hide'], 10, (.105, .085, .065))
        for i in range(7): f = 1.42 + i * .05; B.ball((f, .035 * s * (1 + .3 * B.R.random()), float(np.interp(f, [q[0] for q in S], [q[1] + q[3] * .93 for q in S]))), .013 + B.R.random() * .006, B.M['hide'], 'head', (1.3, 1, .8), 6)
    for i in range(30): f = 1.0 - i * .075; q = float(np.interp(f, [p[0] for p in T], [p[1] + p[3] for p in T])); b = next((b for b, v in (('neck2', .9), ('neck1', .76), ('chest', .5), ('spine', .2), ('hips', -.22), ('tail1', -.62), ('tail2', -1.02), ('tail3', -1.42)) if f > v), 'tail4'); h = .030 * (1 - .5 * i / 30); B.spike([(f, 0, q - .01, h * .7, 0), (f - h * .5, 0, q + h * .7, h * .42, 0), (f - h * 1.2, 0, q + h * 1.15, h * .05, 0)], b, B.M['hide'], 7, (.09, .075, .06), .55)
    def col(f, x, z, n, jaw):
        if gum(B, f, z, n, jaw): return mouth
        b = sm((n[2] + .45) / 1.1); c = mix((.40, .33, .235), (.185, .145, .098), b); m = sm((nz(f, z, x, 4.2) + .5 * nz(f, z, x, 9) - .02) / .22); c = mix(c, (.075, .066, .052), m * b * .75); c = mix(c, (.55, .47, .345), sm((-n[2] - .2) / .5) * .7 * sm((z - .5) / .2)); c = mix(c, (.12, .10, .08), sm((.35 - z) / .3) * .6)
        if f > 1.1 and not jaw: c = mix(c, (.26, .075, .045), sm((z - 1.5) / .07) * .55)
        return tuple(q * (.84 + .34 * nz(f, x, z, 7)) for q in c)
    finish('rex', B, col, 'the tyrant: twelve metres, scarred and dark', .0145, 17000, 1.5, 5)


def spino():
    T = [(-2.2, .98, .014, .03), (-1.7, 1.02, .04, .085), (-1.2, 1.04, .075, .15), (-.72, 1.04, .13, .20), (-.32, 1.02, .19, .26), (0, 1.0, .225, .32), (.34, .98, .235, .345), (.66, 1.0, .205, .30), (.88, 1.10, .14, .21), (1.05, 1.25, .105, .15), (1.18, 1.38, .092, .13)]
    S = [(1.15, 1.42, .085, .092), (1.28, 1.455, .108, .10), (1.46, 1.435, .080, .082), (1.68, 1.395, .054, .062), (1.90, 1.365, .046, .052), (2.0, 1.345, .036, .040)]; J = [(1.20, 1.325, .078, .05), (1.36, 1.302, .084, .042), (1.60, 1.292, .054, .036), (1.84, 1.288, .046, .034), (1.98, 1.288, .034, .026)]
    B = theropod(2.75, T, S, J, None, (.25, .036, .07, 'foot'), [(.72, .15, .95, .065), (.78, .215, .80, .056), (.74, .225, .64, .044), (.90, .215, .52, .034), (1.0, .21, .49, .026)], 11, 1.12); eyes(B, 1.36, .078, 1.512, .015, (.72, .62, .10)); teeth(B, *B.lip, .0075, 18)
    # the sail: skin over tall spines, ragged along its edge
    V, Fc = [], []; n, m = 70, 14; top = lambda f: float(np.interp(f, [p[0] for p in T], [p[1] + p[3] * .9 for p in T])); hh = lambda u: .62 * math.sin(math.pi * u ** .82) ** .75
    for sd in (1, -1):
        for i in range(n + 1):
            u = i / n; f = .86 - 1.5 * u; rib = abs(math.sin(u * 15 * math.pi)); h = hh(u) * (.94 + .06 * rib)
            for k in range(m + 1): t = k / m; V.append((f - .10 * t * t + .02 * math.sin(k + i), sd * ((.030 * (1 - t) ** 1.4 + .004) * (.55 + .45 * rib)), top(f) - .05 + (h + .05) * t))
    for sd in (0, 1):
        o = sd * (n + 1) * (m + 1)
        for i in range(n):
            for k in range(m): q = (o + i * (m + 1) + k, o + (i + 1) * (m + 1) + k, o + (i + 1) * (m + 1) + k + 1, o + i * (m + 1) + k + 1); Fc.append(q if sd else q[::-1])
    for i in range(n): a = i * (m + 1) + m; o = (n + 1) * (m + 1); Fc.append((a, a + m + 1, o + a + m + 1, o + a))
    ob = B.part(V, Fc, B.M['hide'], 'spine', True, lambda f, x, z, nn, j: tuple(q * (.8 + .35 * nz(f, z, 0, 6)) for q in mix(mix((.20, .16, .11), (.62, .22, .07), sm((z - top(f) - .10) / .22)), (.09, .06, .05), max(sm((abs(math.sin((.86 - f) / 1.5 * 15 * math.pi)) - .86) / .1) * .8, sm((z - top(f) - .82 * hh(cl((.86 - f) / 1.5))) / .06)))))
    for g in list(ob.vertex_groups): ob.vertex_groups.remove(g)
    for i, v in enumerate(V):
        f = v[0]; w = {'chest': sm((f - .38) / .3), 'hips': sm((.12 - f) / .3) * (1 - sm((-.2 - f) / .3)), 'tail1': sm((-.2 - f) / .3)}; w['spine'] = max(0, 1 - sum(w.values()))
        for b, q in w.items():
            if q > .01: (ob.vertex_groups.get(b) or ob.vertex_groups.new(name=b)).add([i], q, 'REPLACE')
    def col(f, x, z, n, jaw):
        if gum(B, f, z, n, jaw): return mouth
        b = sm((n[2] + .4) / 1.); c = mix((.42, .40, .29), (.155, .165, .115), b); c = mix(c, (.06, .075, .058), sm((math.sin(f * 9 + 2.5 * nz(f, z, x, 2)) - .35) / .4) * b * .8); c = mix(c, (.62, .57, .42), sm((-n[2] - .2) / .5) * .8 * sm((z - .5) / .2)); return tuple(q * (.85 + .32 * nz(f, x, z, 7)) for q in c)
    finish('spino', B, col, 'the swamp king: a sail like a torn curtain, a crocodile\'s jaws', .0145, 16500, 1.1, 5)


# ---- four-legged ones
def quad(H, T, S, J, hind, fore, seed, legs=1., toe=(.09, .045, .045), tl=(-.35, -.7, -1.05), ctr=.35):
    B = Beast(H, seed); B.M = MT(); f = [p[0] for p in T]; n = len(T); at = lambda v: float(np.interp(v, f, range(n))); zat = lambda v: float(np.interp(v, f, [p[1] for p in T])); ch = fore[0][0]; nk = [ch + (f[-1] - ch) * k for k in (.38, .70)]
    B.bone('root', None, 0, 0, 0); B.bone('hips', 'root', 0, 0, zat(0)); B.bone('spine', 'hips', ctr, 0, zat(ctr)); B.bone('chest', 'spine', ch, 0, zat(ch)); B.bone('neck1', 'chest', nk[0], 0, zat(nk[0])); B.bone('neck2', 'neck1', nk[1], 0, zat(nk[1])); B.bone('head', 'neck2', T[-1][0], 0, T[-1][1]); B.bone('jaw', 'head', J[0][0], 0, J[0][1] + J[0][3] * .6); p = 'hips'
    for i, v in enumerate(tl): B.bone(f'tail{i + 1}', p, v, 0, zat(v)); p = f'tail{i + 1}'
    B.chain([(q[0], 0, q[1], q[2], q[3]) for q in T], [('tail3', -99, 1), ('tail2', at(tl[2]), 1.1), ('tail1', at(tl[1]), 1.1), ('hips', at(tl[0]), 1.1), ('spine', at(ctr) - .3, 1.2), ('chest', at(ch) - .3, 1.1), ('neck1', at(nk[0]), 1.), ('neck2', at(nk[1]), 1.), ('head', n - 1.1, .8)], seg=30)
    B.chain([(q[0], 0, q[1], q[2], q[3]) for q in S], [('head', -99, 1)], seg=24); B.chain([(q[0], 0, q[1], q[2], q[3]) for q in J], [('jaw', -99, 1)], jaw=True, seg=18)
    for L, par, nm in ((hind, 'hips', ('thigh', 'shin', 'foot')), (fore, 'chest', ('arm', 'fore', 'hand'))):
        m = len(L) - 1; z = L[-1]; sole = [(z[0] + .004, z[1], z[2] * .45, z[3] * 1.10, z[4] * 1.10), (z[0] + .004, z[1], -.012, z[3] * 1.12, z[4] * 1.12)]   # a broad pad flat on the ground
        B.both([(q[0], q[1], q[2], q[3] * legs, q[4] * legs) for q in list(L) + sole], [('=' + par, -99, 1), (nm[0], .4, .9), (nm[1], m * .5, .9), (nm[2], m - .7, .6)], seg=18); mid, e = L[int(round(m * .5))], L[-1]
        for s, t in ((1, '_l'), (-1, '_r')): B.bone(nm[0] + t, par, L[0][0], L[0][1] * s * .8, L[0][2]); B.bone(nm[1] + t, nm[0] + t, mid[0], mid[1] * s, mid[2]); B.bone(nm[2] + t, nm[1] + t, e[0], e[1] * s, e[2] + .06)
        for a in (-.5, 0, .5):
            for s, t in ((1, '_l'), (-1, '_r')): B.ball((e[0] + math.cos(a) * e[4] * legs * .98, (e[1] + math.sin(a) * e[3] * legs * .98) * s, toe[2] * .62), toe[1], B.M['horn'], nm[2] + t, (.62, .85, .92), 10)
    B.S, B.J, B.T = S, J, T; q0, q1 = J[0], J[-2]; B.spike([(q0[0] + .03, 0, q0[1] + q0[3] * .7, q0[2] * .4, 0), (q1[0], 0, q1[1] + q1[3] * .9, q0[2] * .12, 0)], 'jaw', B.M['hide'], 10, (.42, .12, .12)); return B


def beak(B, at=0.): S, J = B.S, B.J; a, b = S[-2], S[-1]; a = tuple(p + (q - p) * at for p, q in zip(a, b)); B.spike([(a[0], 0, a[1], a[2] * 1.03, 0), ((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 * 1.08, 0), (b[0] + .03, 0, b[1] - b[3] * .8, b[2] * .3, 0)], 'head', B.M['horn'], 14); a, b = J[-2], J[-1]; B.spike([(a[0] + .04, 0, a[1], a[2] * .9, 0), (b[0], 0, b[1], b[2] * .95, 0), (b[0] + .025, 0, b[1] + b[3] * .8, b[2] * .2, 0)], 'jaw', B.M['horn'], 12)


def trike():
    T = [(-1.40, .62, .018, .02), (-1.05, .74, .055, .07), (-.72, .88, .125, .155), (-.4, 1.0, .24, .27), (-.05, 1.02, .355, .385), (.35, .95, .415, .435), (.70, .87, .355, .375), (.94, .84, .245, .27), (1.10, .86, .20, .22)]
    S = [(1.08, .90, .205, .215), (1.28, .86, .205, .20), (1.48, .78, .140, .155), (1.65, .70, .085, .11), (1.80, .61, .040, .06)]; J = [(1.20, .70, .13, .065), (1.42, .63, .10, .052), (1.62, .565, .055, .040), (1.74, .535, .03, .025)]
    B = quad(2.15, T, S, J, [(-.12, .22, .90, .17, .23), (.02, .285, .66, .155, .185), (.03, .295, .46, .105, .12), (-.10, .29, .24, .088, .092), (-.05, .29, .05, .115, .125)], [(.72, .26, .78, .135, .165), (.66, .345, .56, .115, .125), (.68, .355, .40, .088, .095), (.76, .33, .20, .076, .08), (.79, .325, .045, .098, .108)], 21)
    # the frill: a shield of bone with a scalloped rim
    V, Fc = [], []; n, m = 48, 8; c = (1.10, 1.03); tilt = .62
    for sd in (0, 1):
        for k in range(m + 1):
            for i in range(n):
                a = i / n * math.tau; r = k / m; w = 1 + (.035 * abs(math.sin(a * 9)) if k == m else 0); u, v = math.sin(a) * .50 * r * w, math.cos(a) * .47 * r * w + .10; th = (.055 * (1 - r ** 3) + .008) * (1 if sd else -1); bow = .20 * (u / .5) ** 2; V.append((c[0] - v * math.sin(tilt) - bow * .5 + th * math.cos(tilt), u, c[1] + v * math.cos(tilt) + th * math.sin(tilt)))
    N = n * (m + 1)
    for sd in (0, 1):
        for k in range(m):
            for i in range(n): q = (sd * N + k * n + i, sd * N + k * n + (i + 1) % n, sd * N + (k + 1) * n + (i + 1) % n, sd * N + (k + 1) * n + i); Fc.append(q[::-1] if sd else q)
    for i in range(n): Fc.append((m * n + i, m * n + (i + 1) % n, N + m * n + (i + 1) % n, N + m * n + i))
    def frill(f, x, z, nn, j): r = math.hypot(x / .50, ((z - c[1]) / math.cos(tilt) - .10) / .47); s = sm((nz(abs(x), z, 0, 6) + .1) / .25); q = mix((.33, .22, .13), (.52, .15, .06), s * sm((r - .25) / .4) * .85); e = [math.hypot(abs(x) - .23, (z - 1.33) * 1.1)]; q = mix(q, (.72, .55, .22), sm((.115 - e[0]) / .02)); q = mix(q, (.05, .04, .035), sm((.062 - e[0]) / .015)); return mix(q, (.42, .34, .24), sm((r - .92) / .06))
    ob = B.part(V, Fc, B.M['hide'], 'head', True, frill); b = bmesh.new(); b.from_mesh(ob.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(ob.data); b.free()
    for i in range(19): a = -1.75 + i * 3.5 / 18; u, v = math.sin(a) * .505, math.cos(a) * .475 + .10; B.spike([(c[0] - v * math.sin(tilt) - .1 * (u / .5) ** 2, u * .97, c[1] + v * math.cos(tilt) - .01, .032, 0), (c[0] - v * math.sin(tilt) * 1.05 - .1 * (u / .5) ** 2, u * 1.07, c[1] + v * math.cos(tilt) * 1.07 + .012, .005, 0)], 'head', B.M['horn'], 7)
    for s in (1, -1): B.spike([(1.30, .115 * s, .97, .062, 0), (1.42, .150 * s, 1.09, .050, 0), (1.60, .185 * s, 1.17, .034, 0), (1.82, .175 * s, 1.205, .005, 0)], 'head', B.M['horn'], 14)
    B.spike([(1.60, 0, .77, .045, 0), (1.655, 0, .86, .030, 0), (1.70, 0, .94, .004, 0)], 'head', B.M['horn'], 11); eyes(B, 1.40, .148, .865, .018, (.55, .33, .10), False); beak(B, .62)
    def col(f, x, z, n, jaw):
        if gum(B, f, z, n, jaw): return mouth
        b = sm((n[2] + .5) / 1.2); c = mix((.40, .315, .215), (.215, .165, .105), b); c = mix(c, (.11, .088, .06), sm((nz(f, z, x, 3.5) - .02) / .2) * b * .7); c = mix(c, (.50, .42, .30), sm((-n[2] - .3) / .5) * .7); c = mix(c, (.15, .12, .09), sm((.25 - z) / .25) * .6); c = tuple(q * (.85 + .32 * nz(f, x, z, 6)) for q in c); return mix(c, (.052, .038, .028), sm((f - (1.60 if jaw else 1.665) + .03 * nz(x, z, f, 14)) / .035))   # the skin turns to horn before the beak begins
    finish('trike', B, col, 'three-horn: a painted frill, a bad temper', .016, 15500, 1.5, 5, {'dir': (1, -.85, .3), 'zoom': 1.02})


def stego():
    T = [(-1.72, .74, .018, .02), (-1.35, .79, .05, .062), (-.98, .87, .10, .13), (-.58, .97, .19, .24), (-.18, 1.02, .285, .385), (.2, .95, .325, .43), (.55, .80, .27, .35), (.82, .66, .165, .21), (1.0, .58, .10, .125), (1.16, .53, .072, .088)]
    S = [(1.14, .54, .068, .07), (1.25, .525, .066, .062), (1.37, .50, .044, .044), (1.45, .48, .026, .026)]; J = [(1.17, .475, .05, .028), (1.28, .455, .046, .024), (1.42, .455, .024, .016)]
    B = quad(2.35, T, S, J, [(-.12, .20, .92, .15, .22), (.0, .25, .66, .135, .17), (.02, .255, .46, .088, .105), (-.08, .25, .22, .074, .078), (-.05, .25, .045, .092, .10)], [(.58, .20, .66, .11, .14), (.53, .27, .48, .088, .098), (.56, .27, .33, .068, .074), (.61, .255, .16, .058, .062), (.63, .25, .04, .074, .082)], 31, 1., (.09, .034, .04)); eyes(B, 1.285, .056, .555, .010, (.45, .25, .08), False); beak(B)
    bo = lambda f: next((b for b, v in (('neck2', .98), ('neck1', .80), ('chest', .5), ('spine', .15), ('hips', -.35), ('tail1', -.7), ('tail2', -1.05)) if f > v), 'tail3'); top = lambda f: float(np.interp(f, [p[0] for p in T], [p[1] + p[3] * .95 for p in T]))
    for i in range(19):
        u = i / 18; f = 1.02 - 2.42 * u; h = .10 + .46 * math.sin(math.pi * u ** .88) ** 1.25; w = h * .36; s = 1 if i % 2 else -1; V, Fc = [], []; z0 = top(f) - .035; n = 22; prof = [(math.sin(a) * w * (1 - .25 * max(0, -math.cos(a))), (1 - math.cos(a)) / 2) for a in [k / n * math.tau for k in range(n)]]
        rr = random.Random(i); prof = [(a * (1 + .06 * (rr.random() - .5)), max(0, b) ** .92) for a, b in prof]
        for r, th in ((1., .006), (.6, .026), (.15, .030)):
            for sd in (1, -1):
                for a, b in prof: zz = .45 + (b - .45) * r; V.append((f + a * r - .10 * h * zz, s * (.035 + .16 * h * zz) + sd * th * (1 - .7 * zz), z0 + h * zz))
        for sd in (0, 1):
            for q in (0, 1):
                for k in range(n): a = (q * 2 + sd) * n; c = ((q + 1) * 2 + sd) * n; t = (a + k, a + (k + 1) % n, c + (k + 1) % n, c + k); Fc.append(t if sd else t[::-1])
            Fc.append(tuple((4 + sd) * n + k for k in range(n))[::1 if sd else -1])
        for k in range(n): Fc.append((k, n + k, n + (k + 1) % n, (k + 1) % n))
        def pc(f_, x, z, nn, j, z0=z0, h=h): t = (z - z0) / h; return tuple(q * (.8 + .4 * nz(f_, z, 0, 9)) for q in mix((.26, .19, .12), (.60, .20, .06), sm((t - .15) / .5) * (.6 + .5 * sm(nz(f_ * .4, z, i, 14) * 2 + .5))))
        ob = B.part(V, Fc, B.M['hide'], bo(f), True, pc); b = bmesh.new(); b.from_mesh(ob.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(ob.data); b.free()
    for f, z in ((-1.50, .80), (-1.64, .775)):
        for s in (1, -1): B.spike([(f, .01 * s, z, .034, 0), (f - .06, .16 * s, z + .10, .026, 0), (f - .17, .36 * s, z + .20, .003, 0)], 'tail3', B.M['horn'], 11)
    def col(f, x, z, n, jaw):
        if gum(B, f, z, n, jaw): return mouth
        b = sm((n[2] + .5) / 1.2); c = mix((.42, .37, .21), (.20, .20, .095), b); c = mix(c, (.095, .10, .05), sm((nz(f, z, x, 5) + .4 * nz(f, z, x, 12) - .03) / .16) * b * .8); c = mix(c, (.52, .46, .30), sm((-n[2] - .3) / .5) * .7); return tuple(q * (.85 + .32 * nz(f, x, z, 6)) for q in c)
    finish('stego', B, col, 'plate-back: two rows of plates that flush red, four spikes on its tail', .0155, 14000, 1.4, 5)


def para():
    T = [(-1.6, .84, .012, .028), (-1.2, .91, .035, .08), (-.8, .96, .075, .145), (-.38, 1.0, .145, .225), (0, 1.0, .205, .30), (.35, .94, .22, .315), (.66, .93, .175, .25), (.84, 1.03, .105, .155), (.97, 1.19, .074, .11), (1.07, 1.33, .068, .092)]
    S = [(1.05, 1.36, .064, .075), (1.18, 1.37, .070, .068), (1.34, 1.325, .048, .05), (1.48, 1.28, .050, .034), (1.56, 1.262, .040, .018)]; J = [(1.08, 1.30, .048, .034), (1.24, 1.275, .048, .028), (1.42, 1.25, .040, .018), (1.53, 1.243, .034, .011)]
    B = quad(2.3, T, S, J, [(-.08, .13, .92, .115, .20), (.06, .17, .68, .105, .145), (.09, .175, .50, .066, .08), (-.09, .17, .27, .046, .052), (-.02, .17, .045, .062, .078)], [(.60, .125, .82, .092, .14), (.57, .17, .62, .070, .088), (.60, .175, .46, .054, .060), (.67, .165, .24, .042, .046), (.70, .165, .04, .052, .058)], 41, 1., (.08, .022, .03)); eyes(B, 1.215, .058, 1.392, .013, (.50, .26, .06), False)
    B.chain([(1.30, 0, 1.40, .030, .030), (1.12, 0, 1.475, .038, .042), (.94, 0, 1.58, .034, .040), (.78, 0, 1.665, .028, .036), (.67, 0, 1.70, .016, .022)], [('head', -99, 1)], seg=16)
    def col(f, x, z, n, jaw):
        if gum(B, f, z, n, jaw): return mouth
        b = sm((n[2] + .4) / 1.1); c = mix((.62, .47, .27), (.20, .245, .20), b); c = mix(c, (.085, .125, .11), sm((math.sin(f * 11 + 3 * nz(f, z, x, 2.2)) - .3) / .4) * sm(b * 1.3) * .75); c = mix(c, (.80, .68, .45), sm((-n[2] - .2) / .5) * .8)
        if z > 1.36: c = mix(c, (.66, .17, .06), sm((1.26 - f) / .08) * sm((z - 1.38) / .04) * (.65 + .5 * nz(f, z, 0, 8)))
        return tuple(q * (.86 + .3 * nz(f, x, z, 7)) for q in c)
    finish('para', B, col, 'crest-horn: a red crest it calls through', .0145, 13500, 1., 5)


def brachio():
    T = [(-2.0, .42, .010, .012), (-1.6, .56, .03, .035), (-1.2, .72, .058, .068), (-.8, .88, .11, .13), (-.4, 1.0, .20, .24), (0, 1.06, .265, .33), (.4, 1.13, .30, .365), (.78, 1.27, .245, .30), (1.0, 1.48, .150, .19), (1.14, 1.78, .100, .13), (1.24, 2.12, .080, .102), (1.34, 2.46, .066, .082), (1.45, 2.74, .056, .068)]
    S = [(1.44, 2.79, .056, .058), (1.55, 2.795, .060, .062), (1.68, 2.745, .046, .038), (1.76, 2.725, .032, .022)]; J = [(1.47, 2.725, .042, .026), (1.60, 2.70, .042, .022), (1.74, 2.69, .028, .014)]
    B = quad(4.3, T, S, J, [(-.06, .20, .92, .15, .20), (.04, .235, .66, .125, .145), (.05, .24, .46, .096, .105), (-.02, .235, .22, .082, .086), (.0, .235, .04, .098, .104)], [(.74, .19, 1.10, .125, .165), (.72, .245, .78, .098, .11), (.70, .25, .52, .078, .085), (.73, .24, .25, .066, .070), (.74, .24, .04, .082, .088)], 51, 1., (.09, .026, .034), (-.42, -.85, -1.3)); eyes(B, 1.59, .050, 2.815, .010, (.25, .14, .05), False)
    def col(f, x, z, n, jaw):
        if gum(B, f, z, n, jaw): return mouth
        b = sm((n[2] + .5) / 1.2); c = mix((.40, .38, .31), (.21, .215, .18), b); c = mix(c, (.12, .13, .11), sm((nz(f, z, x, 3) + .4 * nz(f, z, x, 8) - .04) / .2) * .6); c = mix(c, (.52, .49, .39), sm((-n[2] - .3) / .5) * .6); return tuple(q * (.85 + .32 * nz(f, x, z, 5)) for q in c)
    finish('brachio', B, col, 'long-neck: it does not notice you', .0165, 16000, 1.5, 5)


def ptera():
    B = Beast(1.0, 61); B.M = MT(); b = B.bone; b('root', None, 0, 0, 0); b('hips', 'root', 0, 0, .0); b('chest', 'hips', .22, 0, .01); b('neck1', 'chest', .42, 0, .06); b('neck2', 'neck1', .60, 0, .15); b('head', 'neck2', .74, 0, .21); b('jaw', 'head', .77, 0, .185); b('tail1', 'hips', -.16, 0, -.01)
    B.chain([(-.34, 0, -.01, .012, .012), (-.16, 0, -.01, .045, .04), (.05, 0, .0, .085, .085), (.25, 0, .01, .115, .115), (.42, 0, .06, .070, .075), (.58, 0, .14, .045, .05), (.74, 0, .21, .044, .05)], [('tail1', -99, 1), ('hips', 1, .8), ('chest', 2.6, .9), ('neck1', 3.9, .8), ('neck2', 4.9, .7), ('head', 5.9, .5)], seg=20)
    B.chain([(.70, 0, .23, .045, .05), (.82, 0, .235, .050, .055), (1.0, 0, .21, .028, .034), (1.25, 0, .165, .016, .02), (1.48, 0, .125, .005, .006)], [('head', -99, 1)], seg=16); B.chain([(.86, 0, .27, .012, .03), (.66, 0, .36, .010, .045), (.46, 0, .44, .006, .02)], [('head', -99, 1)], seg=12); B.chain([(.77, 0, .185, .036, .02), (.98, 0, .165, .024, .016), (1.24, 0, .13, .013, .012), (1.44, 0, .105, .004, .005)], [('jaw', -99, 1)], jaw=True, seg=12)
    arm = [(.28, .08, .05, .045, .045), (.20, .42, .09, .030, .030), (.40, .80, .10, .024, .026), (.36, 1.30, .10, .017, .018), (.12, 1.95, .09, .010, .011), (-.18, 2.55, .07, .004, .004)]; B.both(arm, [('=chest', -99, 1), ('wing', .3, .5), ('fore', 2., .6), ('tip', 3., .6)], seg=12); B.both([(-.10, .05, -.03, .032, .035), (-.30, .10, -.06, .022, .024), (-.55, .12, -.05, .014, .015), (-.66, .13, -.05, .016, .010)], [('=hips', -99, 1), ('leg', .4, .5)], seg=10)
    for s, t in ((1, '_l'), (-1, '_r')): b('wing' + t, 'chest', .27, .10 * s, .05); b('fore' + t, 'wing' + t, .40, .80 * s, .10); b('tip' + t, 'fore' + t, .36, 1.30 * s, .10); b('leg' + t, 'hips', -.12, .06 * s, -.03)
    E = spline(arm, 10); m = 12; hide = B.M['hide']
    for s, t in ((1, '_l'), (-1, '_r')):
        V, Fc = [], []; n = len(E); bk = lambda u: (-.50 + .06 * math.sin(u * 3), .10 + u * .12, -.05)
        for sd in (1, -1):
            for i, e in enumerate(E):
                u = i / (n - 1); r = (-.42 - .06 * math.sin(u * math.pi) + .30 * u ** 1.6 * 1.0, .13 + (e[1] - .13) * (.18 + .82 * u ** .9), -.03 + .08 * u)
                for k in range(m + 1): w = k / m; V.append((e[0] + (r[0] - e[0]) * w, (e[1] + (r[1] - e[1]) * w) * s, e[2] + (r[2] - e[2]) * w - .05 * math.sin(w * math.pi) * (1 - u) + sd * .0022))
        N = n * (m + 1)
        for sd in (0, 1):
            for i in range(n - 1):
                for k in range(m): q = (sd * N + i * (m + 1) + k, sd * N + (i + 1) * (m + 1) + k, sd * N + (i + 1) * (m + 1) + k + 1, sd * N + i * (m + 1) + k + 1); Fc.append(q if (sd == 0) == (s > 0) else q[::-1])
        ob = B.part(V, Fc, hide, 'chest', True, lambda f, x, z, nn, j: tuple(q * (.8 + .4 * nz(f, x, 0, 7)) for q in mix((.45, .24, .13), (.16, .085, .06), max(sm((abs(x) - 1.4) / .8), sm((math.sin(abs(x) * 9 + f * 3) - .6) / .3) * .7))))
        for g in list(ob.vertex_groups): ob.vertex_groups.remove(g)
        for i, v in enumerate(V):
            x = abs(v[1]); w = {'tip' + t: sm((x - 1.1) / .4), 'fore' + t: sm((x - .62) / .36) * (1 - sm((x - 1.1) / .4)), 'wing' + t: sm((x - .10) / .24) * (1 - sm((x - .62) / .36))}; w['chest'] = max(0, 1 - sum(w.values()))
            for g, q in w.items():
                if q > .01: (ob.vertex_groups.get(g) or ob.vertex_groups.new(name=g)).add([i], q, 'REPLACE')
    eyes(B, .84, .040, .255, .011, (.9, .5, .08), False)
    def col(f, x, z, n, jaw):
        c = mix((.62, .48, .33), (.25, .15, .10), sm((n[2] + .3) / .9)); c = mix(c, (.72, .52, .16), sm((f - .92) / .12)); c = mix(c, (.60, .10, .05), sm((z - .29) / .05)); return tuple(q * (.86 + .3 * nz(f, x, z, 10)) for q in c)
    finish('ptera', B, col, 'sail-wing: five metres across', .0085, 9000, .5, 3, {'dir': (.7, -1, .75), 'zoom': 1.0})


ALL = {k.__name__: k for k in (compy, raptor, rex, spino, trike, stego, para, brachio, ptera)}
for nm in ([a for a in C.args() if a != 'all'] or list(ALL)):
    try: C.reset(); C.MATS.clear(); random.seed(nm); ALL[nm]()
    except Exception as e: import traceback; print('FAILED', nm, e); traceback.print_exc()
