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
import cave_plan as PL
from cave_plan import A, B, H, TUN, STAIR, ARCH, WATER, BED, land, strip, floor
C.MAX_BYTES = 12 * 1024 * 1024
LAMPS = [  # u, v, z, colour, strength: the computer, the suits, the car, the workshop, the training floor, the stair, the fall, the river, the way out, the pad, the dinosaur, high uplights, the shaft of day
    (0, -18, 5.5, (.42, .72, 1.0), 90), (-24, -8, 5.0, (.75, .88, 1.0), 55), (-22, 2, 4.5, (.75, .88, 1.0), 40), (14.5, 5, 7.0, (.95, .97, 1.0), 75), (4, 21, 4.6, (1.0, .80, .52), 60), (-14, 12, 5.0, (1.0, .84, .60), 45),
    (-22.5, 21, 3.6, (1.0, .72, .40), 34), (-22.5, 29, 6.2, (1.0, .66, .34), 26), (25, -23, 1.0, (.40, .78, 1.0), 85), (8, -4, -5.5, (.16, .62, .74), 95), (22, -16, -5.5, (.16, .60, .78), 85), (-6, -26, -5.5, (.16, .60, .78), 60), (33, 15.5, 4.5, (1.0, .70, .38), 46), (41, 15.5, 4.5, (1.0, .70, .38), 40),
    (26, -8, 6.0, (.80, .90, 1.0), 45), (-14, -2, 1.5, (1.0, .82, .58), 50), (-20, -21, 4.5, (.85, .93, 1.0), 36), (-9, -25, 9.0, (.36, .60, 1.0), 60), (12, -24, 10., (.36, .60, 1.0), 60), (22, 22, 6.0, (.95, .72, .46), 36), (4, -4, 15.5, (.66, .80, 1.0), 260)]


# ---------------------------------------------------------------------------------- noise and the field
def noise(P, s, seed):
    """smooth value noise at points P (…, 3), one lump every s metres, -1..1"""
    L = np.random.default_rng(seed).uniform(-1, 1, (48, 48, 48)).astype(np.float32); q = P / s + 700.0; i = np.floor(q).astype(np.int32); f = (q - i).astype(np.float32); f = f * f * f * (f * (f * 6 - 15) + 10); i %= 48; j = (i + 1) % 48
    g = lambda a, b, c: L[a[..., 0], b[..., 1], c[..., 2]]; x, y, z = f[..., 0], f[..., 1], f[..., 2]
    lo = (g(i, i, i) * (1 - x) + g(j, i, i) * x) * (1 - y) + (g(i, j, i) * (1 - x) + g(j, j, i) * x) * y; hi = (g(i, i, j) * (1 - x) + g(j, i, j) * x) * (1 - y) + (g(i, j, j) * (1 - x) + g(j, j, j) * x) * y
    return lo * (1 - z) + hi * z


def smax(a, b, k): h = np.clip(.5 + .5 * (a - b) / k, 0, 1); return b * (1 - h) + a * h + k * h * (1 - h)
def smin(a, b, k): return -smax(-a, -b, k)


def spikes():
    """stalactites (z of the root is found from the vault), stalagmites and whole columns: (u, v, r, length, kind)"""
    q = random.Random(11); S = []
    for k in range(34):                                          # clusters hanging from the vault
        a, d = q.random() * math.tau, .30 + .62 * math.sqrt(q.random()); u, v = A * d * math.cos(a), B * d * math.sin(a)
        for j in range(q.randint(2, 6)): S.append((u + q.gauss(0, 1.5), v + q.gauss(0, 1.5), q.uniform(.28, .85), q.uniform(1.6, 6.5), 'down'))
    for k in range(60):                                          # growing by the walls, never on the open floor
        a = q.random() * math.tau; d = q.uniform(.93, 1.02); u, v = A * d * math.cos(a), B * d * math.sin(a)
        if (abs(v - TUN[0]) < 7 and u > 20) or (abs(u + 22.5) < 5 and v > 15) or float(land(np.float64(u), np.float64(v))) < 1.2: continue
        p = (u, v, q.uniform(.35, .95), q.uniform(.8, 3.6), 'up')
        if math.hypot(u - 18.2, v - 21.6) > 4.6: S.append(p)            # none in front of the penny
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
    h = np.clip((v - STAIR['v0']) / STAIR['run'] * STAIR['rise'], 0, STAIR['n'] * STAIR['rise']); st = np.maximum(np.maximum(np.hypot(u - STAIR['u'], np.clip(z - h - 1.5, 0, None)) - 1.95 + .22 * mid, h - .3 - z), np.maximum(v - 35.2, 21 - v)); s = smin(s, st, .35)      # the stair's own cutting, climbing to the house
    sk = np.maximum(np.hypot(u - 4 - .12 * (z - 14), v + 4) - 2.5 + .6 * mid, 12 - z); s = smin(s, sk, 1.4)                                 # the hole in the roof the day comes in by
    fl = np.hypot(u - 26, (v + 31) * .8) - 3.6 + .5 * mid; s = smin(s, np.where(v < -20, fl, 9.), 1.2)                                       # the cleft the water comes down
    for a, b, r, ln, kind in SP:
        d = np.hypot(u - a + .16 * mid, v - b + .16 * fine)
        if kind == 'down': top = float(vault(np.float32(a), np.float32(b))) + 1.; t = np.clip((top - z) / (ln + 1.), 0, 1); c = r * (1 - t) ** .8 * (1 + .14 * np.sin(z * 5 + a)) - d; c = np.where(z > top - ln - 1, c, -2.)
        elif kind == 'up': t = np.clip(z / ln, 0, 1); c = r * (1 - t) ** .7 * (1 + .12 * np.sin(z * 6 + a)) - d; c = np.where(z < ln, c, -2.)
        else: c = r * (1 + 1.5 * np.exp(-up / .9) + 1.7 * np.exp(-np.clip(14 - z, 0, None) / 2.4) + .13 * np.sin(z * 3.1 + a) + .18 * mid) - d
        s = smax(s, c, .35)
    dn = np.clip(-z, 0, None); edge = land(u, v).astype(np.float32); ch = edge + (.50 * mid + .9 * np.clip(big, -1, 1)) * np.clip(dn / 2.2, .30, 1) * np.clip(dn, .4, 1) + .20 * fine + dn * .15 + .20 * np.sin(z * 2.1 + 2 * big) * np.clip(dn, 0, 1)
    ground = smin(np.minimum(-z, 15.), np.maximum(BED - z + .9 * mid, np.minimum(ch, 60.)), .22)
    (a, b), (c, e), w = ARCH; L = math.hypot(c - a, e - b); t = np.clip(((u - a) * (c - a) + (v - b) * (e - b)) / (L * L), 0, 1); q = np.hypot(u - a - (c - a) * t, v - b - (e - b) * t)      # the natural bridge
    br = np.minimum(np.minimum(w + .15 + .10 * dn - q + .22 * fine, -z), z + 1.25 + 5.6 * np.abs(2 * t - 1) ** 2.6 + .45 * mid); ground = smax(ground, br, .25)
    for a, b, rr, ln, kind in SP:
        if kind == 'col': ground = np.maximum(ground, np.minimum(rr * (2.1 + .05 * dn) + .5 * mid - np.hypot(u - a, v - b), -z))
    walls = np.where(z < 0, np.maximum((np.maximum(np.abs(u / (A + 3)), np.abs(v / (B + 3))) - 1) * 23 + .6 * mid, -30), s)
    return np.maximum(np.where(z < .0, np.maximum(ground, np.where(edge < 1.5, walls, -30)), np.maximum(s, np.minimum(-z, 9.))), -30)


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
    ok &= floor(g[..., 0].astype(float), g[..., 1].astype(float)) > .5
    seen = np.zeros_like(ok); st = [(int((-22 + 36) / c), int((14 + 32) / c))]                                  # only what joins the middle of the floor
    while st:
        i, j = st.pop()
        if 0 <= i < w and 0 <= j < h and ok[i, j] and not seen[i, j]: seen[i, j] = True; st += [(i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1)]
    rows = [format(int(''.join('1' if seen[i, j] else '0' for i in range(w)), 2), '036x') for j in range(h)]
    return rows, int(seen.sum()), [''.join('.' if seen[i, j] else '#' for i in range(0, w, 2)) for j in range(0, h, 4)]


def bc_rock():
    import pyopenvdb as vdb
    q = .34; lo, hi = np.float32([-40, -37, -14.0]), np.float32([48.5, 38.5, 24.5]); n = np.ceil((hi - lo) / q).astype(int); S = np.empty(n, np.float32); Y, Z = np.meshgrid(lo[1] + np.arange(n[1]) * q, lo[2] + np.arange(n[2]) * q, indexing='ij')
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
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, 125000 / max(1, C.tri_count(o))); d.use_collapse_triangulate = True; o = C.apply_mods(o); me = o.data
    for p in me.polygons: p.use_smooth = True
    nv = len(me.vertices); co = np.empty(nv * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); no = np.empty(nv * 3, np.float32); me.vertices.foreach_get('normal', no); no = no.reshape(-1, 3); fp = np.float32([1, -1, 1])
    L = light(co * fp, no * fp); L = 1 - np.exp(-L * 1.55); print('light', L.mean(0), L.max(0), flush=True); col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); col.data.foreach_set('color', np.concatenate([L, np.ones((nv, 1), np.float32)], 1).astype(np.float32).ravel()); me.color_attributes.active_color = col; me.color_attributes.render_color_index = 0
    M = [C.pbr('bc_rock', asset='Rock030', tint=(.40, .40, .42), mix=.55, rough=.86, rough_tex=False, normal=1.7), C.pbr('bc_floor', asset='Rock035', tint=(.33, .335, .35), mix=.6, rough_bias=-.12, normal=1.0)]
    for m in M:
        me.materials.append(m); nt = m.node_tree; b = nt.nodes['Principled BSDF']; k = b.inputs['Base Color'].links[0].from_socket; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1.
        nt.links.new(k, x.inputs[6]); nt.links.new(a.outputs['Color'], x.inputs[7]); nt.links.new(x.outputs[2], b.inputs['Base Color'])
    for p in me.polygons: p.material_index = 1 if p.normal.z > .9 and abs(p.center.z) < .13 else 0
    C.uv_box(o, 3.4)
    rows, cells, pic = navfile(); print('\n'.join(pic)); lo2 = [min(c[k] for c in o.bound_box) for k in range(3)]; hi2 = [max(c[k] for c in o.bound_box) for k in range(3)]; org = [-(lo2[0] + hi2[0]) / 2, -lo2[2], (lo2[1] + hi2[1]) / 2]
    open(os.path.join(ROOT, 'scratch', 'office-look3', 'src', 'caveNav.js'), 'w').write('// made by tools/interiors/cave_rock.py, not by hand: where the cave floor can be walked (rows of 144 half-metre squares, from the north-west corner),\n// and where the rock model\'s own origin sits\nexport const CAVE_W=144,CAVE_H=128,CAVE_CELL=.5,CAVE_ORG=%s;\nexport const CAVE_ROWS=%s;\nexport const caveOpen=(i,j)=>i>=0&&j>=0&&i<144&&j<128&&!!(parseInt(CAVE_ROWS[j][i>>2],16)>>(3-(i&3))&1);\n' % ([round(x, 3) for x in org], str(rows).replace(' ', '')))
    RV = PL.rails(lambda u, v: (strip(u, v, ARCH) > -.35 and land(u, v) < 1) or float(solid(np.float32([[u, v, .7]]))[0]) > -.45)
    open(os.path.join(ROOT, 'scratch', 'office-look3', 'src', 'caveNav.js'), 'a').write('// a rail along every drop: u, v, turn, 0 = 2.4 m or 1 = 1.2 m\nexport const RAILS=%s;\n' % str(RV).replace(' ', '')); print('rails', len(RV))
    print('nav cells', cells, 'origin', org)
    return [o], 'the Batcave: the cavern itself', {}, None, {'dir': (-.2, -.9, 1.1), 'zoom': 1.0}


BUILDERS = {'bc_rock': bc_rock}
if __name__ == '__main__': C.run(BUILDERS)
