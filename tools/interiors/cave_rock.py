"""The Batcave's rock (2026-12-24, replaces the box walls and cones): one real cavern carved out of a solid in a voxel field, so its roof, ledges, columns,
stalactites, the chasm and the car's tunnel are one skin of stone. The light of the cave's own lamps is worked out through the same field and kept in the
stone's vertex colours. Seen only from inside (its faces look inward), so the camera looks through the near side. Also writes src/caveNav.js: where one can walk.
u east, v south, metres from the cave's middle (places_a.js CAVE); Blender x = u, y = -v; z 0 = the floor.
    .tools/blender.sh -b -t 3 --python tools/interiors/cave_rock.py -- bc_rock
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import castle_in as I
from castle_in import C, F, Lz, ROOT, Vector
import bpy, bmesh
import numpy as np
C.MAX_BYTES = 9 * 1024 * 1024
A, B, H = 34.5, 30.5, 19.0           # half width, half depth, height of the great room
CHASM = [(25.5, -25.5, 5.2), (27, -15, 6.6), (26.5, -4, 5.6), (30, 5, 3.6)]        # u, v, radius: the black water, from the fall to the sump
CAR = (14.5, 5.0, 6.4)               # the car's shelf: solid out to here
TUN = (15.5, 4.3)                    # the tunnel: its v, its half width
LAMPS = [  # u, v, z, colour, strength: the computer, the suits, the car, the workshop, the training floor, the lift, the fall, the tunnel, the sump, high uplights
    (0, -19, 5.5, (.42, .72, 1.0), 95), (-24, -8, 5.0, (.75, .88, 1.0), 60), (-22, 2, 4.5, (.75, .88, 1.0), 45), (14.5, 5, 7.0, (.95, .97, 1.0), 80), (4, 20, 4.6, (1.0, .80, .52), 60), (-14, 12, 5.0, (1.0, .84, .60), 60),
    (-22, 23, 3.6, (1.0, .76, .46), 34), (25, -23, 2.0, (.40, .78, 1.0), 85), (27, -8, -5.5, (.22, .66, .95), 80), (33, 15.5, 4.5, (1.0, .70, .38), 46), (41, 15.5, 4.5, (1.0, .70, .38), 40), (-9, -23, 9.0, (.36, .60, 1.0), 70), (10, -22, 10., (.36, .60, 1.0), 60), (-27, -20, 7.0, (.50, .62, 1.0), 45), (22, 22, 6.0, (.95, .72, .46), 36)]


# ---------------------------------------------------------------------------------- noise and the field
def noise(P, s, seed):
    """smooth value noise at points P (…, 3), one lump every s metres, -1..1"""
    L = np.random.default_rng(seed).uniform(-1, 1, (48, 48, 48)).astype(np.float32); q = P / s + 700.0; i = np.floor(q).astype(np.int32); f = (q - i).astype(np.float32); f = f * f * f * (f * (f * 6 - 15) + 10); i %= 48; j = (i + 1) % 48
    g = lambda a, b, c: L[a[..., 0], b[..., 1], c[..., 2]]; x, y, z = f[..., 0], f[..., 1], f[..., 2]
    lo = (g(i, i, i) * (1 - x) + g(j, i, i) * x) * (1 - y) + (g(i, j, i) * (1 - x) + g(j, j, i) * x) * y; hi = (g(i, i, j) * (1 - x) + g(j, i, j) * x) * (1 - y) + (g(i, j, j) * (1 - x) + g(j, j, j) * x) * y
    return lo * (1 - z) + hi * z


def smax(a, b, k): h = np.clip(.5 + .5 * (a - b) / k, 0, 1); return b * (1 - h) + a * h + k * h * (1 - h)
def smin(a, b, k): return -smax(-a, -b, k)


def chain(u, v):
    """metres outside the chasm (negative over the water)"""
    d = np.full(u.shape, 1e3, np.float32)
    for (a, b, r), (c, e, s) in zip(CHASM, CHASM[1:]):
        du, dv = c - a, e - b; t = np.clip(((u - a) * du + (v - b) * dv) / (du * du + dv * dv), 0, 1); d = np.minimum(d, np.hypot(u - a - du * t, v - b - dv * t) - (r + (s - r) * t))
    return d


def spikes():
    """stalactites (z of the root is found from the vault), stalagmites and whole columns: (u, v, r, length, kind)"""
    q = random.Random(11); S = []
    for k in range(34):                                          # clusters hanging from the vault
        a, d = q.random() * math.tau, .30 + .62 * math.sqrt(q.random()); u, v = A * d * math.cos(a), B * d * math.sin(a)
        for j in range(q.randint(2, 6)): S.append((u + q.gauss(0, 1.5), v + q.gauss(0, 1.5), q.uniform(.28, .85), q.uniform(1.6, 6.5), 'down'))
    for k in range(60):                                          # growing by the walls, never on the open floor
        a = q.random() * math.tau; d = q.uniform(.93, 1.02); u, v = A * d * math.cos(a), B * d * math.sin(a)
        if (abs(v - TUN[0]) < 7 and u > 20) or (abs(u + 22) < 5 and v > 15) or (abs(u) < 12 and v < -20): continue
        S.append((u, v, q.uniform(.35, .95), q.uniform(.8, 3.6), 'up'))
    return S + [(-15.5, -23.5, 1.25, 0, 'col'), (15.5, -24.5, 1.45, 0, 'col'), (-30.5, 14.5, 1.1, 0, 'col'), (11.5, 26.5, 1.2, 0, 'col'), (-6.5, 27.2, .9, 0, 'col')]


def vault(u, v): return H * np.clip(1 - (np.abs(u / A) ** 3 + np.abs(v / B) ** 3), 0, 1) ** (1 / 2.3)


SP = spikes()
def solid(P):
    """how far inside the stone each point is (negative = open air), about in metres"""
    P = P.astype(np.float32); u, v, z = P[..., 0], P[..., 1], P[..., 2]
    big, mid, fine = noise(P * np.float32([1, 1, .8]), 8.5, 3), noise(P * np.float32([1, 1, 1.25]), 3.1, 5), noise(P, 1.15, 7); rid = 1 - np.abs(noise(P * np.float32([1, 1, 1.6]), 5., 9)) * 2
    rough = 1.7 * big + .75 * mid + .26 * fine + .55 * rid; bed = .30 * np.sin(z * 2.3 + 2.2 * big + u * .10) * np.clip(z / 3, 0, 1)      # beds of stone, leaning a little
    up = np.clip(z, 0, None); rho = (np.abs(u / A) ** 3 + np.abs(v / B) ** 3 + (up / H) ** 2.3) ** (1 / 2.6); s = (rho - 1) * 23 + rough + bed
    tu = np.hypot((v - TUN[0]) / 1.0, np.clip(z - 1.8, 0, None) * 1.05) - TUN[1] + .35 * mid + .16 * fine; tu = np.where(u > 14, np.maximum(tu, u - 47), 9.); s = smin(s, tu, 1.6)      # the way out for the car
    li = np.maximum(np.hypot(u + 22.5, v - 26.0) - 3.3 + .3 * mid, z - 30); s = smin(s, li, .8)                                                  # the lift's shaft, up to the house
    fl = np.hypot(u - 26, (v + 31) * .8) - 3.6 + .5 * mid; s = smin(s, np.where(v < -20, fl, 9.), 1.2)                                       # the cleft the water comes down
    for a, b, r, ln, kind in SP:
        d = np.hypot(u - a + .16 * mid, v - b + .16 * fine)
        if kind == 'down': top = float(vault(np.float32(a), np.float32(b))) + 1.; t = np.clip((top - z) / (ln + 1.), 0, 1); c = r * (1 - t) ** .8 * (1 + .14 * np.sin(z * 5 + a)) - d; c = np.where(z > top - ln - 1, c, -2.)
        elif kind == 'up': t = np.clip(z / ln, 0, 1); c = r * (1 - t) ** .7 * (1 + .12 * np.sin(z * 6 + a)) - d; c = np.where(z < ln, c, -2.)
        else: c = r * (1 + 1.5 * np.exp(-up / .9) + 1.7 * np.exp(-np.clip(14 - z, 0, None) / 2.4) + .13 * np.sin(z * 3.1 + a) + .18 * mid) - d
        s = smax(s, c, .35)
    ch = chain(u, v) + .55 * mid * np.clip(-z / 1.2, .35, 1) + .22 * fine; ch = np.maximum(ch, CAR[2] - np.hypot(u - CAR[0], v - CAR[1]))        # land by the car's shelf whatever the water says
    low = np.where(z < .4, 1., 0.); floor = np.minimum(-z, 9.); pit = np.minimum(ch, 60.); cut = np.maximum(-9.4 - z + .5 * mid, pit)
    ground = smin(floor, cut, .25)
    walls = np.where(z < 0, np.maximum((np.maximum(np.abs(u / (A + 3)), np.abs(v / (B + 3))) - 1) * 23 + .6 * mid, -30), s)
    return np.maximum(np.where(z < .0, np.maximum(ground, np.where(ch < 0, walls, -30)), np.maximum(s, floor)), -30)


def light(V, N):
    """what the cave's own lamps give each point of the stone, with the stone in the way"""
    out = np.zeros((len(V), 3), np.float32); out += np.float32([.050, .058, .078]) * (1 + .35 * N[:, 2:3])
    for a, b, z, c, k in LAMPS:
        L = np.float32([a, b, z]); D = L - V; d = np.linalg.norm(D, axis=1); n = D / d[:, None]; lam = np.clip((N * n).sum(1) * .78 + .22, 0, 1); I_ = k * lam / (d * d + 14); on = I_ > .012; idx = np.nonzero(on)[0]
        if not len(idx): continue
        O = V[idx] + N[idx] * .55; S = L - O; clear = np.full(len(idx), 1., np.float32)
        for t in np.linspace(.04, .93, 13): clear = np.minimum(clear, np.clip(.5 - solid(O + S * np.float32(t)) * .9, 0, 1))
        out[idx] += (I_[idx] * clear)[:, None] * np.float32(c)
    ao = np.clip(.62 - solid(V + N * 1.5) * .28, .30, 1.) * np.clip(.62 - solid(V + N * .6) * .7, .45, 1.)
    return out * ao[:, None]


# ---------------------------------------------------------------------------------- the skin
def navfile():
    c = .5; w, h = 144, 128; g = np.stack(np.meshgrid((np.arange(w) + .5) * c - 36, (np.arange(h) + .5) * c - 32, indexing='ij'), -1).astype(np.float32); ok = np.ones((w, h), bool)
    for z in (.45, .9, 1.4, 1.9): ok &= solid(np.concatenate([g, np.full((w, h, 1), z, np.float32)], -1)) < -.30
    ch = chain(g[..., 0], g[..., 1]); ch = np.maximum(ch, CAR[2] - np.hypot(g[..., 0] - CAR[0], g[..., 1] - CAR[1])); ok &= ch > .8
    seen = np.zeros_like(ok); st = [(int((0 + 36) / c), int((0 + 32) / c))]                                  # only what joins the middle of the floor
    while st:
        i, j = st.pop()
        if 0 <= i < w and 0 <= j < h and ok[i, j] and not seen[i, j]: seen[i, j] = True; st += [(i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1)]
    rows = [format(int(''.join('1' if seen[i, j] else '0' for i in range(w)), 2), '036x') for j in range(h)]
    return rows, int(seen.sum()), [''.join('.' if seen[i, j] else '#' for i in range(0, w, 2)) for j in range(0, h, 4)]


def bc_rock():
    import pyopenvdb as vdb
    q = .34; lo, hi = np.float32([-40, -37, -11.5]), np.float32([48.5, 37, 24.5]); n = np.ceil((hi - lo) / q).astype(int); S = np.empty(n, np.float32); Y, Z = np.meshgrid(lo[1] + np.arange(n[1]) * q, lo[2] + np.arange(n[2]) * q, indexing='ij')
    for i in range(0, n[0], 12):
        xs = lo[0] + np.arange(i, min(n[0], i + 12)) * q; P = np.stack([np.broadcast_to(xs[:, None, None], (len(xs),) + Y.shape), np.broadcast_to(Y, (len(xs),) + Y.shape), np.broadcast_to(Z, (len(xs),) + Y.shape)], -1); S[i:i + 12] = solid(P)
    np.clip(S, -2, 2, out=S); g = vdb.FloatGrid(2.); g.copyFromArray(S); pts, tri, quad = g.convertToPolygons(isovalue=0., adaptivity=0.); del g, S
    V = pts * q + lo; V[:, 1] *= -1; print('skin', len(V), len(quad), len(tri), flush=True)
    me = bpy.data.meshes.new('rock'); me.from_pydata(V.tolist(), [], [list(map(int, f)) for f in quad] + [list(map(int, f)) for f in tri]); me.update()
    bm = bmesh.new(); bm.from_mesh(me)                                   # keep the one great skin, not bubbles in the stone
    bm.verts.ensure_lookup_table(); tag = {}; best = []
    for v0 in bm.verts:
        if v0.index in tag: continue
        st, grp = [v0], []; tag[v0.index] = 1
        while st:
            a = st.pop(); grp.append(a)
            for e in a.link_edges:
                b = e.other_vert(a)
                if b.index not in tag: tag[b.index] = 1; st.append(b)
        if len(grp) > len(best): best = grp
    keep = set(v.index for v in best); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index not in keep], context='VERTS')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update(); bm.faces.ensure_lookup_table(); f = max(bm.faces, key=lambda f: f.calc_center_median().z)
    if f.normal.z > 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)       # the roof looks down: seen from inside only
    bm.to_mesh(me); bm.free(); o = C.link(bpy.data.objects.new('rock', me)); bpy.context.view_layer.objects.active = o
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, 88000 / max(1, C.tri_count(o))); d.use_collapse_triangulate = True; o = C.apply_mods(o); me = o.data
    for p in me.polygons: p.use_smooth = True
    nv = len(me.vertices); co = np.empty(nv * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); no = np.empty(nv * 3, np.float32); me.vertices.foreach_get('normal', no); no = no.reshape(-1, 3); fp = np.float32([1, -1, 1])
    L = light(co * fp, no * fp); L = 1 - np.exp(-L * 1.55); print('light', L.mean(0), L.max(0), flush=True); col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); col.data.foreach_set('color', np.concatenate([L, np.ones((nv, 1), np.float32)], 1).astype(np.float32).ravel()); me.color_attributes.active_color = col; me.color_attributes.render_color_index = 0
    M = [C.pbr('bc_rock', asset='Rock030', tint=(.40, .40, .42), mix=.55, rough=.86, rough_tex=False, normal=1.7), C.pbr('bc_floor', asset='Rock035', tint=(.33, .335, .35), mix=.6, rough_bias=-.12, normal=1.0)]
    for m in M:
        me.materials.append(m); nt = m.node_tree; b = nt.nodes['Principled BSDF']; k = b.inputs['Base Color'].links[0].from_socket; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1.
        nt.links.new(k, x.inputs[6]); nt.links.new(a.outputs['Color'], x.inputs[7]); nt.links.new(x.outputs[2], b.inputs['Base Color'])
    for p in me.polygons: p.material_index = 1 if p.normal.z > .9 and abs(p.center.z) < .16 else 0
    C.uv_box(o, 3.4)
    rows, cells, pic = navfile(); print('\n'.join(pic)); lo2 = [min(c[k] for c in o.bound_box) for k in range(3)]; hi2 = [max(c[k] for c in o.bound_box) for k in range(3)]; org = [-(lo2[0] + hi2[0]) / 2, -lo2[2], (lo2[1] + hi2[1]) / 2]
    open(os.path.join(ROOT, 'scratch', 'office-look3', 'src', 'caveNav.js'), 'w').write('// made by tools/interiors/cave_rock.py, not by hand: where the cave floor can be walked (rows of 144 half-metre squares, from the north-west corner),\n// and where the rock model\'s own origin sits\nexport const CAVE_W=144,CAVE_H=128,CAVE_CELL=.5,CAVE_ORG=%s;\nexport const CAVE_ROWS=%s;\nexport const caveOpen=(i,j)=>i>=0&&j>=0&&i<144&&j<128&&!!(parseInt(CAVE_ROWS[j][i>>2],16)>>(3-(i&3))&1);\n' % ([round(x, 3) for x in org], str(rows).replace(' ', '')))
    print('nav cells', cells, 'origin', org)
    return [o], 'the Batcave: the cavern itself', {}, None, {'dir': (-.2, -.9, 1.1), 'zoom': 1.0}


BUILDERS = {'bc_rock': bc_rock}
if __name__ == '__main__': C.run(BUILDERS)
