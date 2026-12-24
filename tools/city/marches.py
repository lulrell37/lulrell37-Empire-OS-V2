"""The Marches behind Castle Doom (src/marchesPlan.js places these): ruins laid stone by stone, dead trees, thorns, the Bell Pit, the braziers.
    .tools/blender.sh -b -t 3 --python tools/city/marches.py -- mr_wall mr_nave ...
Fronts face -Y (the game's +Z). Broken walls are real courses of separate stones: the break shows whole blocks, not a cut edge.
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import castle as K
from castle import F, C, at, move, box, turned, pipe, RX, RY, RZ, TAU, Vector, Matrix, mesh, flat, glow, surf, done
from mathutils import noise

F.Lazy.MAKE.update({
    'blk': lambda: C.pbr('mr_stone', asset='Rock030', tint=(.255, .25, .225), mix=.78, rough_bias=.30, normal=1.3),
    'blkd': lambda: C.pbr('mr_stone_dark', asset='Rock030', tint=(.135, .14, .13), mix=.78, rough_bias=.30, normal=1.3),
    'ash': lambda: C.pbr('mr_stone_burnt', asset='Rock030', tint=(.105, .098, .09), mix=.78, rough_bias=.30, normal=1.3),
    'rock': lambda: C.pbr('mr_rock', asset='Rock030', tint=(.23, .225, .21), mix=.7, rough=.95, normal=1.6),
    'moss': lambda: C.pbr('mr_moss', asset='Fabric048', tint=(.085, .115, .035), mix=.95, rough=1., normal=1.4),
    'bark': lambda: C.pbr('mr_bark', asset='Wood066', tint=(.115, .098, .08), mix=.85, rough=.95, rough_tex=False, normal=1.8),
    'char': lambda: C.pbr('mr_charred', asset='Wood066', tint=(.035, .031, .028), mix=.92, rough=.9, rough_tex=False, normal=1.6),
    'beam': lambda: C.pbr('mr_beam', asset='Wood049', tint=(.125, .092, .062), mix=.88, rough=.9, normal=1.4),
    'rust': lambda: C.pbr('mr_iron', asset='Metal032', tint=(.115, .072, .048), mix=.8, rough=.72, metal=.55, normal=1.1),
    'bronze': lambda: C.pbr('mr_bronze', asset='Metal049A', tint=(.16, .22, .165), mix=.75, rough=.6, rough_tex=False, metal=.45, normal=1.1),
    'thorn': lambda: C.pbr('mr_thorn', asset='Wood066', tint=(.10, .045, .05), mix=.9, rough=.75, rough_tex=False, normal=1.4),
    'thornt': lambda: flat('mr_thorn_tip', (.20, .07, .05), .5), 'water': lambda: flat('mr_water', (.012, .017, .014), .06), 'cloth': lambda: C.pbr('mr_cloth', asset='Fabric026', tint=(.16, .035, .03), mix=.95, rough=.95, normal=.9),
    'cinder': lambda: C.pbr('mr_cinder', asset='Rock030', tint=(.04, .037, .035), mix=.85, rough=1., normal=1.5), 'orem': lambda: C.pbr('mr_ore', asset='Metal032', tint=(.30, .16, .09), mix=.7, rough=.42, metal=.8, normal=1.4),
    'calf': lambda: C.pbr('mr_calf', asset='Leather026', tint=(.022, .017, .015), mix=.92, rough=.42, normal=.8), 'gilt': lambda: flat('mr_gilt', (.62, .42, .13), .30, metal=1.), 'page': lambda: flat('mr_page', (.80, .74, .60), .9), 'ribbon': lambda: flat('mr_ribbon', (.30, .015, .02), .5),
    'hide': lambda: C.pbr('mr_leather', asset='Leather026', tint=(.17, .085, .04), mix=.9, rough=.6, normal=.9), 'wax': lambda: flat('mr_wax', (.72, .66, .5), .6), 'fire': lambda: glow('mr_fire', (1., .6, .2), (1., .46, .1), 3.2), 'coal': lambda: glow('mr_coal', (.5, .12, .02), (1., .3, .05), 2.2),
})
C.MAX_BYTES = 7 * 1024 * 1024
Lz = F.Lazy


def skin(M, m, V, Fc, uv=.7, smooth=False):
    """verts and faces with the picture laid on from whichever side each face looks to"""
    o = C.mesh_obj('s', V, Fc, M[m], smooth); me = o.data; L = me.uv_layers.new(name='UVMap').data if not me.uv_layers else me.uv_layers[0].data
    for p in me.polygons:
        n = p.normal; a = max(range(3), key=lambda k: abs(n[k])); off = (p.index * .137) % 1 if not smooth else 0
        for li in p.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co; q = ((v.y, v.z), (v.x, v.z), (v.x, v.y))[a]; L[li].uv = (q[0] * uv + off, q[1] * uv + off * .7)
    return o


def stones(M, m, B, seed=1, ch=.03, uv=.7):
    """many cut stones as one mesh, each with its arrises worn off. B: (centre, size, turn matrix or None)"""
    R = random.Random(seed); V, Fc = [], []
    for c, s, T in B:
        h = [q / 2 for q in s]; e = min(ch * (.7 + R.random() * .9), min(h) * .6); b = len(V); c = Vector(c)
        idx = {}
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    w = Vector([(R.random() - .5) * e * 1.1 for _ in range(3)])
                    for ax in range(3):
                        p = Vector((sx * h[0], sy * h[1], sz * h[2]))
                        for k in range(3):
                            if k != ax: p[k] -= (sx, sy, sz)[k] * e
                        p += w; idx[sx, sy, sz, ax] = len(V); V.append(c + (T @ p if T else p))
        S = (-1, 1)
        for ax in range(3):
            u, v = (ax + 1) % 3, (ax + 2) % 3
            for s0 in S:
                q = []
                for a, d in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    k = [0, 0, 0]; k[ax], k[u], k[v] = s0, a, d; q.append(idx[(*k, ax)])
                Fc.append(q if s0 > 0 else q[::-1])
            for a in S:                                              # the worn edges along ax
                for d in S:
                    k0, k1 = [0, 0, 0], [0, 0, 0]; k0[ax], k1[ax] = -1, 1; k0[u] = k1[u] = a; k0[v] = k1[v] = d
                    q = [idx[(*k0, u)], idx[(*k1, u)], idx[(*k1, v)], idx[(*k0, v)]]; Fc.append(q if a * d > 0 else q[::-1])
        for x in S:
            for y in S:
                for z in S: q = [idx[x, y, z, a] for a in range(3)]; Fc.append(q if x * y * z > 0 else q[::-1])
    return skin(M, m, V, Fc, uv)


def courses(x0, x1, top, t=.9, bw=.72, bh=.36, hole=None, seed=1, z0=0., y=0., lean=0.):
    """a wall of coursed stones from x0 to x1; top(x) = where it has broken off; hole(x, z) = an opening. Returns blocks for stones()"""
    R = random.Random(seed); B, z, j = [], z0, 0; under = None
    while z < 30:
        h = bh * (.86 + .3 * R.random()); x = x0 - (bw * .5 if j % 2 else 0); any_ = False; row = []
        while x < x1 - .02:
            w = bw * (.72 + .6 * R.random()); a, b = max(x, x0), min(x + w, x1); c = (a + b) / 2
            if b - a > .10 and z + h * .6 < top(c) + (R.random() - .5) * bh:
                any_ = True
                if not (hole and hole(c, z + h / 2)) and (under is None or (hole and hole(c, z - .1)) or sum(max(0, min(b, v) - max(a, u)) for u, v in under) > .4 * (b - a)):
                    row.append((a, b))
                    loose = top(c) - z < bh * 1.7; B.append(((c + (R.random() - .5) * .012, y + (R.random() - .5) * (.07 if not loose else .16) + lean * z, z + h / 2), (b - a - .014, t * (.94 + .1 * R.random()), h - .012), Matrix.Rotation((R.random() - .5) * (.03 if not loose else .22), 3, 'Z')))
            x += w
        if not any_: return B
        z += h; j += 1; under = row
    return B


def ragged(h, d, seed, s=1.6):
    """the broken top line of a wall: about h high, falling away by up to d"""
    return lambda x: h - d * max(0., .5 + .9 * noise.noise(Vector((x / s, seed * 3.7, 0))) + .25 * noise.noise(Vector((x * 2.2, seed * 1.3, 4))))


def arc(M, m, cx, z, w, H, t, d=.42, n=13, y=0., keep=1., seed=2):
    """pointed arch of separate wedge stones over an opening w wide springing at z, rising H; keep < 1 = part of it has fallen"""
    r = (H * H + (w / 2) ** 2) / w if H > w / 2 else w / 2; P = []; R = random.Random(seed)
    for s in (-1, 1):
        ox = s * (w / 2 - r); a1 = math.asin(min(1., H / r)); k = max(4, n // 2)
        for i in range(k):
            if s > 0 and i / k > keep * 2 - 1: continue
            a = (i + .5) / k * a1; q = r + d / 2; L = a1 * (r + d * .5) / k; P.append(((cx + ox + s * q * math.cos(a), y + (R.random() - .5) * .04, z + q * math.sin(a)), (d, t, L * 1.0 - .012), Matrix.Rotation(-s * a, 3, 'Y')))
    return stones(M, m, P, seed, .02)


def fallen(M, m, n, rx, ry, seed=3, s=(.7, .5, .36), z=0.):
    """tumbled stones about the origin, heaped a little in the middle"""
    R = random.Random(seed); B = []
    for i in range(n):
        a, q = R.random() * TAU, math.sqrt(R.random()); k = .5 + R.random() * .7; h = (1 - q) * .5 * R.random()
        B.append(((math.cos(a) * q * rx, math.sin(a) * q * ry, z + h + .10 * k), tuple(v * k for v in s), (Matrix.Rotation(R.random() * TAU, 3, 'Z') @ Matrix.Rotation((R.random() - .5) * 1.1, 3, 'X') @ Matrix.Rotation((R.random() - .5) * .8, 3, 'Y'))))
    return stones(M, m, B, seed, .035)


def boulder(M, m, size, seed=1, sub=4, rough=.32, facet=.5, cut=-.3):
    """a rock: a ball pushed about by coarse and fine noise and by flat breaks, sunk in the ground"""
    import bmesh
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.); R = random.Random(seed); S = Vector((seed * 7.3, seed * 1.9, seed * 4.1)); P = [(Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, .8))).normalized(), .62 + R.random() * .28) for _ in range(9)]
    V = []
    for v in bm.verts:
        p = v.co.copy(); q = 1 + rough * noise.noise(p * 1.1 + S) + rough * .42 * noise.noise(p * 2.7 + S) + rough * .16 * noise.noise(p * 7 + S); p *= q
        for n, d in P:
            k = p.dot(n) - d
            if k > 0: p -= n * k * (1 - facet * .2)
        V.append(Vector((p.x * size[0], p.y * size[1], max(cut, p.z) * size[2])))
    Fc = [[v.index for v in f.verts] for f in bm.faces]; bm.free(); return skin(M, m, V, Fc, .45, True)


def limb(M, m, pts, rad, seg=10, knots=.12, seed=1, cap=True, uv=(1.2, .5)):
    """a branch: rings along a bent line, its bark ridged and knotted"""
    V, Fc, U = [], [], []; n = len(pts); P = [Vector(p) for p in pts]; X = None; L = 0
    for i, p in enumerate(P):
        d = (P[min(n - 1, i + 1)] - P[max(0, i - 1)]).normalized(); X = (X - d * X.dot(d)).normalized() if X else d.orthogonal().normalized(); Y = d.cross(X); L += (p - P[i - 1]).length if i else 0
        for k in range(seg):
            a = TAU * k / seg; r = rad[i] * (1 + knots * noise.noise(Vector((math.cos(a) * 1.7 + seed * 5, math.sin(a) * 1.7, L * 1.4))) * 2 + knots * .5 * math.sin(a * 5 + L * 2)); V.append(p + X * math.cos(a) * r + Y * math.sin(a) * r)
        if i:
            for k in range(seg): a, b = (i - 1) * seg + k, (i - 1) * seg + (k + 1) % seg; Fc.append((a, b, b + seg, a + seg)); U += [(k / seg * uv[0], (L - .3) * uv[1]), ((k + 1) / seg * uv[0], (L - .3) * uv[1]), ((k + 1) / seg * uv[0], L * uv[1]), (k / seg * uv[0], L * uv[1])]
    if cap: Fc.append(tuple(range((n - 1) * seg, n * seg))); U += [(math.cos(TAU * k / seg) * .1, math.sin(TAU * k / seg) * .1) for k in range(seg)]
    o = C.mesh_obj('limb', V, Fc, M[m], True); lay = o.data.uv_layers.new(name='UVMap').data
    for i, q in enumerate(U): lay[i].uv = q
    return o


def bent(R, p, d, L, n, wob, sag=0.):
    """a line that wanders: from p along d for L in n steps"""
    P = [Vector(p)]; d = Vector(d).normalized()
    for i in range(n): d = (d + Vector((R.gauss(0, wob), R.gauss(0, wob), R.gauss(0, wob * .7) - sag))).normalized(); P.append(P[-1] + d * L / n)
    return P, d


def tree(M, seed, H=7., r=.34, m='bark', spread=.8, lv=3):
    """a dead tree: roots, a leaning trunk, limbs that fork and fork again, broken ends"""
    R = random.Random(seed); P = []
    for k in range(6):
        a = TAU * k / 6 + R.random() * .6; q = 1 + R.random() * .7; P.append(limb(M, m, [(math.cos(a) * r * .3, math.sin(a) * r * .3, .55), (math.cos(a) * r * 1.2, math.sin(a) * r * 1.2, .2), (math.cos(a + .2) * r * 2.4 * q, math.sin(a + .2) * r * 2.4 * q, .02), (math.cos(a + .35) * r * 3.8 * q, math.sin(a + .35) * r * 3.8 * q, -.14)], [r * .55, r * .42, r * .24, r * .08], 8, .2, seed + k))
    T, d = bent(R, (0, 0, -.1), (R.gauss(0, .12), R.gauss(0, .12), 1), H * .62, 9, .11); P.append(limb(M, m, T, [r * (1.25 if i == 0 else 1.) * (1 - .055 * i) for i in range(10)], 14, .16, seed))
    def grow(p, d, L, r, lv):
        Q, e = bent(R, p, d, L, 6, .17, -.02); P.append(limb(M, m, Q, [r * (1 - .10 * i) for i in range(7)], 9 if lv > 1 else 6, .14, R.random() * 9))
        if lv <= 0: return
        for _ in range(2 if lv > 1 else 3):
            i = R.choice((3, 4, 5, 6)); n = (e + Vector((R.gauss(0, spread), R.gauss(0, spread), R.gauss(.15, .4)))).normalized(); grow(Q[i], n, L * (.5 + R.random() * .28), r * (1 - .1 * i) * .74, lv - 1)
    for k in range(5):
        a = TAU * k / 5 + R.random(); i = 5 + k % 5; grow(T[i], (math.cos(a) * spread, math.sin(a) * spread, .55 + R.random() * .5), H * (.30 + R.random() * .16), r * (1 - .055 * i) * .62, lv - 1)
    return P


def beam(M, p, q, w=.18, m='char'):
    """a hewn timber from p to q"""
    p, q = Vector(p), Vector(q); d = q - p; o = box(M, m, (w, w, d.length), (0, 0, 0), .015, 1); return at(o, (p + q) / 2, d.to_track_quat('Z', 'Y').to_matrix().to_4x4())


def moss(M, P, seed=1):
    return []   # pads of it read as something lying on the stone; the stone's own photo carries the green


# ---------------------------------------------------------------- ruined walls
def wallbay(h, d, seed, slit=True):
    def f():
        M, P = Lz(), []; top = ragged(h, d, seed); hole = (lambda x, z: abs(x) < .16 and 2.2 < z < 3.7) if slit else None
        P += [stones(M, 'blk', courses(-3.13, 3.13, top, 1.25, .78, .42, hole, seed), seed, .035), stones(M, 'blkd', courses(-3.13, 3.13, lambda x: .8, 1.62, 1.0, .40, None, seed + 5), seed + 1, .05)]
        P += [at(fallen(M, 'blk', 13, 1.5, .6, seed + 9), (-1.2 + (seed % 3), -1.35, 0)), at(fallen(M, 'blk', 8, 1.2, .5, seed + 19), (.8, 1.25, 0))] + moss(M, [(-2, -.80, .80, .6, .16), (1.6, -.82, .78, .8, .15), (.4, .8, .82, .7, .15)], seed)
        return done(P, 'a broken bay of castle wall', dir=(-.6, -1, .3))
    return f


mr_wall, mr_wall_b = wallbay(5.9, 2.0, 3), wallbay(4.0, 3.2, 8, False)


def mr_wall_low():
    """old field wall, waist high, half down"""
    M = Lz(); return done([stones(M, 'blk', courses(-2.6, 2.6, ragged(1.35, 1.3, 5, 1.1), .62, .46, .22, None, 4), 4, .05), at(fallen(M, 'blk', 14, 2.2, .7, 6, (.42, .34, .2)), (.3, -.7, 0)), at(fallen(M, 'blk', 8, 1.6, .5, 7, (.42, .34, .2)), (-.6, .7, 0))], 'a field wall', dir=(-.6, -1, .4))


def drumtower(h, seed, d=3.):
    def f():
        M, P = Lz(), []; R = random.Random(seed); B, z, j = [], 0., 0; r = 3.3
        while z < h:
            q = .42 * (.9 + .2 * R.random()); n = 26; rr = r - .02 * z
            for k in range(n):
                a = TAU * (k + (.5 if j % 2 else 0)) / n; t = h - d * max(0, .55 + .9 * noise.noise(Vector((math.cos(a) * 1.1 + seed, math.sin(a) * 1.1, 1))))
                if z + q * .6 > t + (R.random() - .5) * .4 or (abs(math.atan2(math.sin(a + math.pi / 2), math.cos(a + math.pi / 2))) < .24 and z < 2.3) or (j % 9 == 6 and k % 9 == 2): continue
                B.append(((math.cos(a) * rr, math.sin(a) * rr, z + q / 2), (1.05, TAU * rr / n - .012, q - .012), Matrix.Rotation(a + (R.random() - .5) * .03, 3, 'Z')))
            z += q; j += 1
        P += [stones(M, 'blk', B, seed, .035), K.drum(M, 'blkd', [(3.98, 0), (3.92, .5), (3.62, .95)], 40, 1.6)]
        P += [beam(M, (-2.6, .4, 4.2), (2.5, .1, 4.0), .24), beam(M, (-2.3, -1.2, 4.25), (1.0, 1.9, 2.2), .22), at(fallen(M, 'blk', 26, 1.7, 1.7, seed + 3), (0, .3, .02)), at(fallen(M, 'blk', 14, 1.6, .9, seed + 4), (.6, -4.4, 0))] + moss(M, [(2.6, -2.6, .92, .6, .5), (-3.5, -.6, .92, .4, .8), (0, 3.6, .92, .9, .3)], seed)
        return done(P, 'a broken tower', dir=(-.5, -1, .25))
    return f


mr_tower, mr_tower_b = drumtower(9.6, 4, 3.4), drumtower(6.4, 11, 4.2)


def mr_gate():
    """Thornhold's gate: two piers, half the arch still up, one leaf hanging from its lower hinge"""
    M, P = Lz(), []
    for s in (-1, 1):
        P += [stones(M, 'blk', [((c[0] + s * 4.4, c[1], c[2]), q, T) for c, q, T in courses(-1.75, 1.75, ragged(7.6 if s < 0 else 5.6, 1.5, 6 + s), 2.6, .82, .44, None, 5 + s)], 5 + s, .04), box(M, 'blkd', (3.9, 3.0, .7), (s * 4.4, 0, .34), .08, 2, uv=.7)]
    P += [arc(M, 'blk', 0, 3.6, 5.2, 3.2, 2.4, .62, 18, 0, .66, 4), at(fallen(M, 'blk', 24, 1.7, 1.3, 8, (.8, .6, .45)), (1.7, -1.6, 0))]
    leaf = [box(M, 'beam', (.36, .12, 3.9), (-1.05 + .37 * k, 0, 1.95 - .10 * abs(k - 2)), .015, 1) for k in range(6)] + [box(M, 'rust', (2.3, .05, .16), (-.12, -.09, z), .01, 1) for z in (.6, 1.9, 3.2)] + [turned(M, 'rust', [(0, 0), (.035, .004), (.02, .03), (0, .034)], (-1.05 + .37 * k, -.115, z), RX(90), 10) for k in range(6) for z in (.6, 1.9, 3.2)]
    P += move(leaf, (-1.5, .7, .10), RZ(38) @ RY(-7)); P += move([box(M, 'beam', (.36, .12, 3.4), (.38 * k, 0, 0), .015, 1) for k in range(4)], (1.6, 2.4, .16), RZ(24) @ RX(88)) + moss(M, [(-4.4, -1.5, .72, 1.2, .25), (4.6, -1.5, .72, .9, .22)], 6)
    return done(P, "Thornhold's gate", dir=(-.45, -1, .2))


def mr_postern():
    """the foot of the castle's back wall: sheer ashlar, a small pointed door under a lantern niche, his shield over it"""
    M, P = Lz(), []; Hh = 11.
    P += [K.wall(M, 'ashlar', -13, 13, 0, Hh, [(-1.0, 1.0, 0, 2.3, 'gothic')], -1.0, 1.4, 2.6), box(M, 'coping', (26.2, 2.1, .4), (0, -.2, Hh + .1), .08, 2)] + [box(M, 'ashlar', (1.35, .62, 1.3), (-12.2 + 2.44 * k, -.95, Hh + .9), .05, 2, uv=2.6) for k in range(11)]
    for x in (-10.5, -5.2, 5.2, 10.5): P += [C.loft('bt', [[(x - .8, -1.0 - d, z), (x + .8, -1.0 - d, z), (x + .8, -.7, z), (x - .8, -.7, z)] for z, d in ((0, 1.2), (4.6, .9), (8.2, .35))], M['ashlar'], cap_end=True, smooth=False, uv=.4)]
    P += [K.archivolt(M, 'coping', 0, 2.0, 2.3, 'gothic', -1.05, .34, .3, jamb=0), box(M, 'coping', (3.4, 1.0, .18), (0, -1.5, .09), .04, 2), box(M, 'coping', (2.8, .6, .18), (0, -1.35, .26), .04, 2)]
    P += [box(M, 'beam', (.31, .12, 3.3 - abs(k - 2.5) * .28), (-.80 + .32 * k, -.72, 1.75 - abs(k - 2.5) * .14), .012, 1) for k in range(6)] + [box(M, 'rust', (1.8, .05, .14), (0, -.81, z), .01, 1) for z in (.75, 1.7, 2.6)] + [turned(M, 'rust', [(.09, -.012), (.105, 0), (.09, .012), (.075, 0), (.09, -.012)], (.55, -.86, 1.35), RX(90), 24)]
    P += move(K.L.torch(M) if hasattr(K.L, 'torch') else [turned(M, 'rust', [(0, -.5), (.03, -.5), (.05, -.1), (.12, .1), (.10, .1), (0, 0)], (0, 0, 0), None, 14)] + flames(M, 0, 0, .05, .34, 5, .09), (-2.0, -1.3, 2.7)) + move([turned(M, 'rust', [(0, -.5), (.03, -.5), (.05, -.1), (.12, .1), (.10, .1), (0, 0)], (0, 0, 0), None, 14)] + flames(M, 0, 0, .05, .34, 5, .09), (2.0, -1.3, 2.7))
    return done(P, 'the postern gate', dir=(-.4, -1, .15))


def mr_sally():
    """the same small door from inside, in the foot of the curtain wall: pointed arch, planks, iron straps, a bar across it, a torch"""
    M, P = Lz(), []
    P += [K.archivolt(M, 'coping', 0, 1.7, 2.1, 'gothic', -.30, .34, .34, jamb=0), box(M, 'coping', (2.9, 1.0, .16), (0, -.55, .08), .04, 2), box(M, 'blkd', (1.9, .10, 2.6), (0, .12, 1.3), .02, 1)]
    for s in (-1, 1): P += [box(M, 'coping', (.36, .42, .42), (s * 1.02, -.22, .21 + .42 * k), .03, 2) for k in range(5)]
    P += [box(M, 'beam', (.275, .10, 3.5 - abs(k - 2.5) * .36), (-.70 + .28 * k, -.02, 1.75 - abs(k - 2.5) * .18), .012, 1) for k in range(6)] + [box(M, 'rust', (1.62, .035, .11), (0, -.15, z), .01, 1) for z in (.55, 1.95)]
    P += [box(M, 'beam', (2.0, .13, .17), (0, -.24, 1.22), .02, 2)] + [box(M, 'rust', (.10, .22, .30), (s * .84, -.22, 1.22), .015, 1) for s in (-1, 1)] + [turned(M, 'rust', [(0, 0), (.035, 0), (.045, .02), (.02, .04), (0, .04)], (x, -.17, z), None, 10) for x in (-.62, -.2, .2, .62) for z in (.55, 1.95)]
    P += move(K.L.torch(M) if hasattr(K.L, 'torch') else [turned(M, 'rust', [(0, -.5), (.03, -.5), (.05, -.1), (.12, .1), (.10, .1), (0, 0)], (0, 0, 0), None, 14)] + flames(M, 0, 0, .05, .34, 5, .09), (-1.75, -.42, 2.2))
    return done(P, 'the postern from inside', dir=(-.4, -1, .15))


def flames(M, x, y, z, h=.7, n=8, r=.2):
    R = random.Random(int(h * 100) + n); P = []
    for k in range(n):
        a = TAU * k / n + R.random(); q = r * (.2 + .8 * R.random()); H = h * (1 - .55 * q / r) * (.8 + .4 * R.random()); w = r * .42 * (1.1 - .4 * q / r); bx, by = R.gauss(0, .16) * h, R.gauss(0, .16) * h
        P.append(C.loft('fl', [[(x + math.cos(a) * q + bx * t * t + w * g * math.cos(b), y + math.sin(a) * q + by * t * t + w * g * math.sin(b), z + H * t) for b in [TAU * i / 8 for i in range(8)]] for t, g in ((0, .35), (.12, .8), (.28, 1.), (.5, .78), (.72, .42), (.9, .16), (1, .02))], M['fire'], cap_end=True))
    return P


def mr_brazier():
    """an iron basket on a stone foot, a cairn round it: unlit it is only coals and ash; the fire is its own piece (mr_brazier_fire)"""
    M, P = Lz(), []; P += [at(fallen(M, 'blk', 22, .62, .62, 5, (.34, .28, .2)), (0, 0, 0)), turned(M, 'blkd', [(0, 0), (.30, 0), (.28, .3), (.20, .42), (.17, .72), (.24, .82), (0, .83)], (0, 0, 0), None, 12), turned(M, 'rust', [(.10, .82), (.36, .98), (.42, 1.10), (.395, 1.11), (.34, 1.0), (.09, .86)], (0, 0, 0), None, 28)]
    P += [pipe(M, 'rust', [(.38 * math.cos(a), .38 * math.sin(a), 1.02), (.46 * math.cos(a), .46 * math.sin(a), 1.26), (.40 * math.cos(a), .40 * math.sin(a), 1.44), (.47 * math.cos(a), .47 * math.sin(a), 1.56)], .014, True) for a in [TAU * k / 9 for k in range(9)]] + [turned(M, 'rust', [(.445, 1.24), (.468, 1.25), (.468, 1.275), (.445, 1.285)], (0, 0, 0), None, 32)]
    R = random.Random(3); P += [at(boulder(M, 'cinder', (.07, .06, .05), k, 2, .4), (.28 * math.sqrt(R.random()) * math.cos(k * 2.4), .28 * math.sqrt(R.random()) * math.sin(k * 2.4), 1.06 + R.random() * .06)) for k in range(26)]
    return done(P, 'a cold brazier', dir=(-.5, -1, .4))


def mr_brazier_fire():
    M = Lz(); return done(flames(M, 0, 0, 1.08, .95, 12, .28) + [at(boulder(M, 'coal', (.06, .05, .04), k, 2, .4), (.24 * math.cos(k * 2.4) * ((k % 5 + 1) / 5), .24 * math.sin(k * 2.4) * ((k % 5 + 1) / 5), 1.13)) for k in range(18)], 'its fire', dir=(-.5, -1, .4))


# ---------------------------------------------------------------- Drowned Hallow
def house(seed, W=7.8, D=6.6):
    def f():
        M, P = Lz(), []; h = 3.0; g = lambda x: h + max(0, 2.6 - abs(x) * .82)
        door = lambda x, z: abs(x) < .72 and z < 2.15; win = lambda x, z: (abs(abs(x) - 2.35) < .42 and 1.0 < z < 2.1)
        def side(o, rot, loc): P.append(at(o, loc, RZ(rot)))
        side(stones(M, 'blk', courses(-W / 2, W / 2, lambda x: min(g(x), ragged(5.2, 2.6, seed)(x)), .55, .52, .26, lambda x, z: door(x, z) or win(x, z), seed), seed), 0, (0, -D / 2, 0)); side(stones(M, 'blk', courses(-W / 2, W / 2, lambda x: min(g(x), ragged(5.6, 1.8, seed + 2)(x)), .55, .52, .26, lambda x, z: abs(x) < .34 and 1.2 < z < 2.1, seed + 1), seed + 1), 0, (0, D / 2, 0))
        for s in (-1, 1): side(stones(M, 'blk', courses(-D / 2 + .3, D / 2 - .3, ragged(3.0, 1.5 + (s > 0) * .9, seed + 3 + s), .55, .52, .26, lambda x, z: abs(x - .4) < .4 and 1.0 < z < 2.0, seed + 4 + s), seed + 4), 90, (s * (W / 2 - .28), 0, 0))
        P += [box(M, 'beam', (1.9, .5, .2), (0, -D / 2, 2.25), .02, 1), box(M, 'blkd', (1.7, .8, .14), (0, -D / 2 - .1, .06), .03, 2)] + [box(M, 'beam', (1.1, .5, .14), (s * 2.35, -D / 2, 2.16), .02, 1) for s in (-1, 1)]
        for i in range(4):                                            # what is left of the roof: burnt rafters, some fallen in
            y = -D / 2 + 1.3 + i * 1.35
            if i != (seed % 4): P += [beam(M, (-W / 2 + .2, y, 2.95), (.0, y + .06, 5.4 - .2 * i), .17), beam(M, (W / 2 - .2, y, 2.95), (.12, y, 5.4 - .2 * i), .17)] if i % 2 == 0 else [beam(M, (-W / 2 + .2, y, 2.95), (.9, y + .3, .2), .17)]
        P += [stones(M, 'ash', courses(-1.0, 1.0, lambda x: 3.6 + .9 * (x < .1), .9, .5, .26, lambda x, z: abs(x) < .5 and z < 1.0, seed + 8, 0, D / 2 - .75), seed + 8), at(fallen(M, 'blk', 24, 2.2, 1.6, seed + 6, (.45, .34, .22)), (.8, .4, 0)), at(fallen(M, 'blk', 14, 1.4, .8, seed + 7, (.45, .34, .22)), (-W / 2 - .3, -1.5, 0))] + moss(M, [(-1.4, -1.0, .05, 1.0, .7)], seed)
        return done(P, 'a house without a roof', dir=(-.55, -1, .45))
    return f


mr_house, mr_house2 = house(5), house(14)


def mr_well():
    M, P = Lz(), []; B = [((math.cos(a) * .95, math.sin(a) * .95, .13 + .25 * j), (.42, .46, .24), Matrix.Rotation(a, 3, 'Z')) for j in range(4) for a in [TAU * (k + .5 * (j % 2)) / 12 for k in range(12)] if not (j == 3 and k_out(a))]
    P += [stones(M, 'blk', B, 4, .04), mesh(M, 'water', [[(.78 * math.cos(TAU * k / 24), .78 * math.sin(TAU * k / 24), .42) for k in range(24)]], 1), beam(M, (-1.05, 0, 0), (-1.0, 0, 2.3), .15, 'beam'), beam(M, (1.05, 0, 0), (.98, .1, 2.1), .15, 'beam'), at(turned(M, 'beam', [(0, -1.1), (.09, -1.1), (.09, 1.1), (0, 1.1)], (0, 0, 0), None, 14), (0, .05, 1.75), RY(94))] + [at(turned(M, 'cloth', [(.095, -.02), (.12, 0), (.095, .02)], (0, 0, 0), None, 16), (-.25 + .045 * k, .05, 1.77 + .003 * k), RY(94)) for k in range(9)] + [pipe(M, 'cloth', [(.02, -.07, 1.75), (.03, -.1, 1.2), (.05, -.12, .9)], .014, True)]
    return done(P, 'a well', dir=(-.5, -1, .5))


k_out = lambda a: 1.2 < a < 2.9


def mr_cart():
    """a farm cart, down on one wheel"""
    M, P = Lz(), []
    def wheel(x, y, rot):
        Q = [turned(M, 'beam', [(.52, -.05), (.60, -.05), (.60, .05), (.52, .05), (.52, -.05)], (0, 0, 0), None, 30), turned(M, 'rust', [(.60, -.052), (.615, -.05), (.615, .05), (.60, .052)], (0, 0, 0), None, 30), turned(M, 'beam', [(0, -.13), (.09, -.12), (.10, 0), (.09, .12), (0, .13)], (0, 0, 0), None, 16)] + [beam(M, (.08 * math.cos(a), .08 * math.sin(a), 0), (.54 * math.cos(a), .54 * math.sin(a), 0), .05, 'beam') for a in [TAU * k / 10 for k in range(10)]]
        return move(Q, (x, y, .6), rot)
    P += wheel(.82, .2, RY(90)) + move(wheel(0, 0, RX(0)), (-1.15, .5, -.52), RY(8))
    bed = [box(M, 'beam', (.26, 2.7, .045), (-.55 + .275 * k, 0, 0), .008, 1) for k in range(5)] + [box(M, 'beam', (1.5, .10, .10), (0, y, -.07), .01, 1) for y in (-1.1, 0, 1.1)] + [box(M, 'beam', (.05, 2.7, .2), (s * .7, 0, z), .008, 1) for s in (-1, 1) for z in (.16, .40)] + [box(M, 'beam', (.07, .07, .62), (s * .73, y, .22), .01, 1) for s in (-1, 1) for y in (-1.2, 0, 1.2)] + [beam(M, (s * .45, -1.2, -.05), (s * .3, -3.0, .1), .08, 'beam') for s in (-1, 1)]
    P += move(bed, (-.05, .1, .55), RY(-19) @ RX(5)) + [at(o, (.35, 1.9, .2), RZ(30) @ RX(80)) for o in [turned(M, 'beam', [(0, 0), (.24, 0), (.29, .35), (.24, .7), (0, .7)], (0, 0, 0), None, 18), turned(M, 'rust', [(.262, .12), (.275, .14), (.275, .18), (.265, .2)], (0, 0, 0), None, 18)]]
    return done(P, 'a broken cart', dir=(-.7, -1, .5))


def mr_fence():
    M, R = Lz(), random.Random(3); P = [beam(M, (x, 0, -.1), (x + R.gauss(0, .08), R.gauss(0, .08), 1.25 + R.gauss(0, .1)), .13, 'bark') for x in (-2.5, -.85, .9, 2.5)] + [beam(M, a, b, .085, 'bark') for a, b in (((-2.6, -.08, .95), (-.7, -.08, .9)), ((-2.6, -.08, .5), (.95, -.08, .55)), ((-.95, -.08, .92), (1.3, -.1, .15)), ((.8, -.08, .55), (2.6, -.08, .5)))]
    return done(P, 'a broken fence', dir=(-.5, -1, .4))


def mr_deadtree(): M = Lz(); return done(tree(M, 7, 7.4, .33), 'a dead tree', dir=(-.5, -1, .1))


def mr_cross():
    M, P = Lz(), []; P += [box(M, 'blkd', (.9, .7, .2), (0, 0, .08), .04, 2, uv=.7), box(M, 'blk', (.6, .48, .22), (0, 0, .28), .04, 2, uv=.7), C.loft('sh', [[(-w, -d, z), (w, -d, z), (w, d, z), (-w, d, z)] for z, w, d in ((.36, .15, .11), (1.75, .12, .09))], M['blk'], cap_end=True, smooth=False, uv=.7), box(M, 'blk', (.92, .17, .22), (0, 0, 1.42), .03, 2, uv=.7), turned(M, 'blk', [(.27, -.05), (.34, -.05), (.34, .05), (.27, .05), (.27, -.05)], (0, 0, 1.42), RX(90), 28)] + moss(M, [(0, 0, 1.55, .3, .08), (-.2, -.2, .2, .4, .2)], 2)
    return done(move(P, (0, 0, 0), RY(5) @ RX(-3)), 'a wayside cross', dir=(-.4, -1, .2))


def bell(M, r=.5, m='bronze', crack=False):
    pr = [(.0, 1.28), (.30, 1.27), (.46, 1.20), (.53, 1.05), (.57, .75), (.66, .42), (.84, .16), (1.0, .02), (1.0, -.03), (.93, -.02), (.80, .14), (.61, .42), (.52, .75), (.47, 1.05), (.40, 1.15), (0, 1.18)]
    P = [turned(M, m, [(a * r, b * r) for a, b in pr], (0, 0, 0), None, 48)] + [turned(M, m, [(q * r, z * r), ((q + .025) * r, (z + .02) * r), (q * r, (z + .04) * r)], (0, 0, 0), None, 48) for q, z in ((.545, .98), (.575, .72), (.86, .15), (.93, .10))] + [pipe(M, m, [(s * .10 * r, 0, 1.24 * r), (s * .20 * r, 0, 1.42 * r), (0, 0, 1.58 * r)], .05 * r, True) for s in (-1, 1)] + [pipe(M, 'rust', [(0, 0, 1.15 * r), (.05 * r, 0, .1 * r)], .035 * r), turned(M, 'rust', [(0, -.14), (.1, -.1), (.13, 0), (.1, .1), (0, .14)] if r > .9 else [(0, -.07), (.05, -.05), (.065, 0), (.05, .05), (0, .07)], (.05 * r, 0, .06 * r), None, 16)]
    if crack: P += [mesh(M, 'soot' if 'soot' in F.Lazy.MAKE else 'cinder', [[(math.cos(a - .015 * w) * R_ * r * 1.012, math.sin(a - .015 * w) * R_ * r * 1.012, z0 * r), (math.cos(a + .015 * w) * R_ * r * 1.012, math.sin(a + .015 * w) * R_ * r * 1.012, z0 * r), (math.cos(b + .013 * w) * R2 * r * 1.012, math.sin(b + .013 * w) * R2 * r * 1.012, z1 * r), (math.cos(b - .013 * w) * R2 * r * 1.012, math.sin(b - .013 * w) * R2 * r * 1.012, z1 * r)]]) for a, b, z0, z1, R_, R2, w in ((-1.5, -1.42, 0, .2, 1.0, .82, 3), (-1.42, -1.53, .2, .5, .82, .64, 2.4), (-1.53, -1.45, .5, .8, .64, .57, 1.6))]
    return P


def mr_belltree():
    """the crossroads: a village bell chained in a dead oak"""
    M = Lz(); P = tree(M, 21, 8.6, .52, spread=1.0); P += [limb(M, 'bark', [(0, 0, 3.9), (-1.0, -.5, 4.5), (-2.1, -1.0, 4.55), (-3.0, -1.5, 4.3)], [.26, .2, .15, .1], 10, .14, 4)] + move(bell(M, .46), (-2.2, -1.05, 2.45)) + [at(turned(M, 'rust', [(.045, -.012), (.057, 0), (.045, .012), (.033, 0), (.045, -.012)], (0, 0, 0), None, 14), (-2.2, -1.05, 3.24 + .075 * k), RZ(90 * (k % 2)) @ RX(90)) for k in range(17)]
    return done(P, 'the hanged bell', dir=(-.5, -1, .1))


# ---------------------------------------------------------------- the quarry
def mr_cliff():
    """a cut face of rock 11 m wide: ledges where blocks came out, drill grooves, loose stone at its foot"""
    M, P = Lz(), []; R = random.Random(4); V, Fc = [], []; n, k = 44, 30
    for j in range(k + 1):
        for i in range(n + 1):
            x = -5.8 + 11.6 * i / n; z = 9.4 * j / k; e = abs(x) / 5.8; col, row = math.floor((x + noise.noise(Vector((0, z * .3, 2))) * .8) / 1.7), math.floor(z / 1.35); q = (math.sin(col * 12.9 + row * 78.2) * 43758.5) % 1
            y = .55 * q + z * .16 + .35 * noise.noise(Vector((x * .4, z * .4, 1))) + .10 * noise.noise(Vector((x * 1.9, z * 1.9, 5))) + 1.6 * max(0, e - .72) ** 1.3 * 3; h = z * (1 - .42 * max(0, e - .55) / .45 - .16 * (noise.noise(Vector((x * .5, 0, 9))) + .4)); V.append((x, y - .4, h - .3))
    for j in range(k):
        for i in range(n): a = j * (n + 1) + i; Fc.append((a, a + 1, a + n + 2, a + n + 1))
    b = len(V); top = k * (n + 1)
    for i in range(n + 1): v = V[top + i]; V.append((v[0], v[1] + 3.2, v[2] - 1.0))
    for i in range(n): Fc.append((top + i, top + i + 1, b + i + 1, b + i))
    P += [skin(M, 'rock', V, Fc, .32, False), at(fallen(M, 'rock', 30, 4.6, .9, 5, (.8, .7, .5)), (0, -.9, 0)), at(boulder(M, 'rock', (1.1, .8, .8), 3), (-3.6, -1.2, .2)), at(boulder(M, 'rock', (.8, .7, .6), 5), (3.2, -1.3, .15))]
    return done(P, 'a quarry face', dir=(-.3, -1, .2))


def mr_crane():
    """a treadwheel crane, its wheel stopped, a block still in the sling"""
    M, P = Lz(), []; P += [beam(M, (x, y, .1), (x * .3, y * .3, 4.6), .26, 'beam') for x in (-1.6, 1.6) for y in (-1.6, 1.6)] + [beam(M, a, b, .24, 'beam') for a, b in (((-1.8, -1.6, .12), (1.8, -1.6, .12)), ((-1.8, 1.6, .12), (1.8, 1.6, .12)), ((-1.6, -1.8, .3), (-1.6, 1.8, .3)), ((1.6, -1.8, .3), (1.6, 1.8, .3)), ((0, .9, 4.4), (0, -4.6, 6.8)), ((0, 0, 4.4), (0, 0, 5.6)), ((0, .9, 4.5), (0, 0, 5.5)))]
    r = 1.35; W = [turned(M, 'beam', [(r - .09, y - .04), (r, y - .04), (r, y + .04), (r - .09, y + .04), (r - .09, y - .04)], (0, 0, 0), None, 32) for y in (-.42, .42)] + [box(M, 'beam', (.05, .19, .84), (0, 0, 0), .005, 1) for _ in ()] + [at(box(M, 'beam', (.03, .22, .84), (0, 0, 0), .005, 1), ((r - .05) * math.cos(a), (r - .05) * math.sin(a), 0), RZ(math.degrees(a))) for a in [TAU * k / 26 for k in range(26)]] + [beam(M, (-r * math.cos(a), -r * math.sin(a), y), (r * math.cos(a), r * math.sin(a), y), .09, 'beam') for a in (0, math.pi / 4, math.pi / 2, 3 * math.pi / 4) for y in (-.46, .46)] + [turned(M, 'beam', [(0, -1.4), (.12, -1.4), (.12, 1.4), (0, 1.4)], (0, 0, 0), None, 16)]
    P += move(W, (0, .1, 1.95), RY(90)) + [pipe(M, 'cloth', [(0, .1, 2.08), (0, -1.0, 4.95), (0, -4.5, 6.8), (0, -4.55, 2.6)], .022), stones(M, 'rock', [((0, -4.55, 1.7), (1.1, .75, .7), Matrix.Rotation(.3, 3, 'Z'))], 2, .04)] + [pipe(M, 'cloth', [(0, -4.55, 2.65), (sx * .45, -4.55 + sy * .3, 2.05), (sx * .45, -4.55 + sy * .32, 1.36)], .016) for sx in (-1, 1) for sy in (-1, 1)]
    return done(P, 'the quarry crane', dir=(-.8, -1, .2))


def mr_blocks():
    M = Lz(); T = lambda a: Matrix.Rotation(a, 3, 'Z'); return done([stones(M, 'rock', [((-.7, 0, .35), (1.3, .9, .7), T(.05)), ((.75, .1, .33), (1.25, .85, .66), T(-.12)), ((-.1, 0, 1.0), (1.4, .8, .6), T(.2)), ((1.5, -1.1, .28), (.9, .7, .56), T(.8))], 3, .05, .45), beam(M, (-1.5, -.8, .06), (1.6, -.7, .06), .12, 'beam'), at(fallen(M, 'rock', 10, 1.2, .5, 4, (.3, .25, .18)), (0, -1.0, 0))], 'cut blocks', dir=(-.5, -1, .5))


def mr_forge():
    """the quarrymen's field forge: a rough hearth, a stump with an anvil, bars of iron"""
    M, P = Lz(), []; P += [stones(M, 'ash', courses(-.9, .9, lambda x: .85, 1.1, .5, .26, None, 3), 3, .05), stones(M, 'ash', courses(-.9, .9, lambda x: 1.9 - abs(x) * .5, .35, .45, .24, None, 6, .85, .4), 6, .05)] + [at(boulder(M, 'coal' if k % 3 == 0 else 'cinder', (.09, .08, .06), k, 2, .4), (-.45 + .11 * (k % 9), -.35 + .16 * (k // 9), .90)) for k in range(27)]
    P += [turned(M, 'bark', [(0, 0), (.30, 0), (.27, .5), (0, .5)], (1.35, -.5, 0), None, 16), C.loft('an', [[(1.35 - w, -.5 - d, z), (1.35 + w, -.5 - d, z), (1.35 + w, -.5 + d, z), (1.35 - w, -.5 + d, z)] for z, w, d in ((.5, .16, .11), (.58, .08, .06), (.66, .20, .07), (.75, .22, .075))], M['rust'], cap_end=True, smooth=False)] + [at(box(M, 'orem', (.09, .7, .06), (0, 0, 0), .012, 2), (-1.35 + .1 * k, -.3 + .03 * k, .04 + .06 * (k % 2)), RZ(6 * k)) for k in range(5)]
    return done(P, 'a field forge', dir=(-.5, -1, .5))


# ---------------------------------------------------------------- the Ashen Abbey
def nave(broken):
    def f():
        """a 6.4 m bay of the nave wall seen from inside (-Y): two half piers, a tall window with stumps of tracery, burnt stone"""
        M, P = Lz(), []; sp, w, H = 5.2, 2.7, 2.3; r = (H * H + (w / 2) ** 2) / w
        hole = lambda x, z: abs(x) < w / 2 and 2.6 < z < sp or (z >= sp and abs(x) < w / 2 and z < sp + math.sqrt(max(0, r * r - (abs(x) + r - w / 2) ** 2)))
        top = ragged(6.4, 4.2, 6) if broken else ragged(9.6, 2.4, 3)
        P += [stones(M, 'ash', courses(-3.2, 3.2, top, .72, .74, .40, hole, 4 + broken), 4, .03)]
        for s in (-1, 1): P += [turned(M, 'blkd', [(0, 0), (.62, 0), (.60, .25), (.50, .36), (.46, .55), (.44, 3 + 2.6 * (not broken)), (0, 3.02 + 2.6 * (not broken))], (s * 3.2, -.35, 0), None, 20)] + ([turned(M, 'blkd', [(.44, 5.4), (.50, 5.5), (.62, 5.86), (.66, 6.0), (0, 6.02)], (s * 3.2, -.35, 0), None, 20)] if not broken else [])
        P += [C.loft('bt', [[(-3.62 + 0, .3, z), (-2.78, .3, z), (-2.78, .3 + d, z), (-3.62, .3 + d, z)] for z, d in ((0, 1.7), (3.2, 1.3), (6.4 if not broken else 4.4, .5))], M['blkd'], cap_end=True, smooth=False, uv=.5), box(M, 'blkd', (3.2, 1.0, .2), (0, 0, 2.52), .04, 2, uv=.7)]
        if not broken: P += [arc(M, 'blkd', 0, sp, w, H, .9, .34, 14, 0, 1, 3), C.tube('tr', [(0, 0, 2.6), (0, 0, sp + .5)], radius=.085, mat=M['blkd'], res=1, bevel_res=2)] + [C.tube('tr', [(s * .0, 0, sp + .5), (s * .28, 0, sp + .95), (s * .7, 0, sp + 1.15)], radius=.075, mat=M['blkd'], res=3, bevel_res=2) for s in (-1, 1)]
        P += [at(fallen(M, 'ash', 14 + 14 * broken, 1.9, .8, 6 + broken), (.4, -1.2, 0))] + moss(M, [(-1.6, -.4, .05, .8, .3), (2, .5, .05, .7, .4)], 7)
        return done(P, 'a bay of the abbey nave', dir=(-.4, -1, .15))
    return f


mr_nave, mr_nave_b = nave(False), nave(True)


def mr_apse():
    """the east end: five sides of tall windows, the vault gone, one rib still reaching over"""
    M, P = Lz(), []; R0 = 8.4
    for k in range(5):
        a = math.radians(-72 + 36 * k); W = 2 * R0 * math.tan(math.radians(18)) + .1; w, H, sp = 2.3, 2.2, 5.6; r = (H * H + (w / 2) ** 2) / w; hole = lambda x, z: abs(x) < w / 2 and 2.8 < z < sp or (z >= sp and abs(x) < w / 2 and z < sp + math.sqrt(max(0, r * r - (abs(x) + r - w / 2) ** 2)))
        Q = [stones(M, 'ash', courses(-W / 2, W / 2, ragged(10.2 - abs(k - 2) * 1.1, 2.2, 4 + k), .8, .74, .40, hole, 7 + k), 7 + k, .03), arc(M, 'blkd', 0, sp, w, H, .95, .34, 14, 0, 1, 3 + k), C.tube('tr', [(0, 0, 2.8), (0, 0, sp + 1.6)], radius=.08, mat=M['blkd'], res=1, bevel_res=2), box(M, 'blkd', (2.8, 1.0, .2), (0, 0, 2.7), .04, 2, uv=.7), C.loft('bt', [[(W / 2 - .45, .3, z), (W / 2 + .45, .3, z), (W / 2 + .45, .3 + d, z), (W / 2 - .45, .3 + d, z)] for z, d in ((0, 1.8), (3.6, 1.4), (7.6, .5))], M['blkd'], cap_end=True, smooth=False, uv=.5)]
        P += [at(o, (R0 * math.sin(a), R0 * math.cos(a) - 7.2, 0), RZ(-math.degrees(a))) for o in Q]
    for a in (-54, 18): P.append(limb(M, 'blkd', [(R0 * .94 * math.sin(math.radians(a)) * q, R0 * .94 * math.cos(math.radians(a)) * q - 7.2, z) for q, z in ((1, 0), (1, 6.4), (.92, 8.8), (.74, 10.6), (.5, 11.7))], [.26, .24, .22, .2, .19], 8, .03, 2))
    P += [at(fallen(M, 'ash', 34, 5.2, 2.6, 9), (1, -2.6, 0))]
    return done(P, 'the apse', dir=(-.3, -1, .3))


def mr_altar():
    M, P = Lz(), []; P += [box(M, 'blkd', (4.6, 2.6, .18), (0, 0, .09), .04, 2, uv=.7), box(M, 'blkd', (3.9, 1.9, .18), (0, .1, .27), .04, 2, uv=.7), box(M, 'ash', (2.7, .95, .82), (0, .2, .77), .03, 2, uv=.7), box(M, 'blkd', (3.1, 1.2, .16), (0, .2, 1.25), .04, 2, uv=.7)] + [K.archivolt(M, 'blkd', -.88 + .88 * k, .62, .72, 'gothic', -.29, .06, .05, jamb=.44) for k in range(3)] + [turned(M, 'wax', [(0, 0), (.045, 0), (.05, h * .7), (.035, h), (0, h - .01)], (-1.25 + .17 * k + .02 * (k % 3), .05 + .1 * (k % 2), 1.33), None, 12) for k, h in enumerate((.16, .3, .1, .22, .12, .05, .26, .09, .2, .14, .3, .08, .19, .12))]
    return done(P, 'the altar', dir=(-.5, -1, .4))


def grave(kind):
    def f():
        M, P = Lz(), []; w, h = (.72, 1.15) if kind else (.62, .92); top = [(w / 2 * math.cos(a), h - w * .30 + w * .5 * math.sin(a) * (1.25 if kind else .8)) for a in [math.pi * i / 14 for i in range(15)]]; pr = [(-w / 2, -.2), (w / 2, -.2)] + top
        V = [(x, y, z) for y in (-.08, .08) for x, z in pr]; n = len(pr); Fc = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i + n, (i + 1) % n + n, (i + 1) % n, i) for i in range(n)]; P += [skin(M, 'blk', V, Fc, .9)] + [at(box(M, 'blkd', (.34, .02, .035), (0, 0, 0), .005, 1), (0, -.085, h * .62 - .1 * k)) for k in range(4)] + ([turned(M, 'blkd', [(.10, -.02), (.14, 0), (.10, .02), (.08, 0), (.10, -.02)], (0, -.085, h * .82), RX(90), 20)] if kind else [])
        return done(move(P, (0, 0, 0), RY(7 if kind else -9) @ RX(-6)) + moss(M, [(0, -.12, .02, .5, .2), (.1, 0, h * .97, .2, .07)], 3 + kind), 'a gravestone', dir=(-.4, -1, .25))
    return f


mr_grave, mr_grave_b = grave(0), grave(1)


def mr_rubble(): M = Lz(); return done([fallen(M, 'ash', 44, 1.6, 1.2, 12, (.62, .48, .34)), at(turned(M, 'blkd', [(0, 0), (.44, 0), (.44, 1.5), (0, 1.52)], (0, 0, 0), None, 18), (.4, -.1, .5), RZ(35) @ RX(83))], 'a fallen pier', dir=(-.5, -1, .5))


# ---------------------------------------------------------------- the Bell Pit
def mr_pit():
    """a round court 13.5 m in radius cut 5.2 m into the hill: its ring wall with niches, a ramp from -X with walls of its own, flags on the floor with a great inlaid bell mark"""
    M, P = Lz(), []; R = random.Random(9); B, D = [], 5.2; r = 13.5; z, j = 0., 0
    while z < D + .5:
        q = .47; n = 96
        for k in range(n):
            a = TAU * (k + (.5 if j % 2 else 0)) / n
            if abs(math.atan2(math.sin(a - math.pi), math.cos(a - math.pi))) < math.asin(2.32 / r) or (k % 12 in (5, 6) and .8 < z < 2.9): continue
            B.append(((math.cos(a) * (r + .40), math.sin(a) * (r + .40), z + q / 2), (.84 + .1 * R.random(), TAU * r / n + .02, q - .012), Matrix.Rotation(a, 3, 'Z')))
        z += q; j += 1
    P.append(stones(M, 'blkd', B, 3, .03))
    for k in range(8):                                                # the niches: a shadowed back, a skull-bare candle shelf
        a = TAU * (12 * k + 6) / 96
        if abs(math.atan2(math.sin(a - math.pi), math.cos(a - math.pi))) < .3: continue
        P += [at(o, (math.cos(a) * (r + .75), math.sin(a) * (r + .75), 0), RZ(math.degrees(a) + 90)) for o in [box(M, 'cinder', (2.2, .1, 2.7), (0, .12, 1.9), 0, 1), box(M, 'blkd', (2.0, .8, .14), (0, -.15, .86), .03, 1, uv=.7)] + [turned(M, 'wax', [(0, 0), (.05, 0), (.055, h * .7), (.035, h), (0, h - .01)], (-.6 + .2 * i, -.2 + .1 * (i % 2), .93), None, 10) for i, h in enumerate((.12, .28, .18, .34, .1, .22, .3))] + flames(M, -.0, -.1, 1.29, .16, 2, .02)]
    fl = []
    for i in range(-14, 15):                                         # the floor
        for k in range(-14, 15):
            x, y = i * .98 + (.49 if k % 2 else 0), k * .98
            if math.hypot(x, y) < r + .1: fl.append(((x, y, -.09 + R.random() * .02), (.965, .965, .18), Matrix.Rotation((R.random() - .5) * .02, 3, 'Z')))
    P += [stones(M, 'blk', fl, 6, .02), turned(M, 'bronze', [(5.0, .0), (5.02, .022), (5.28, .022), (5.3, .0)], (0, 0, 0), None, 72), turned(M, 'bronze', [(1.5, .0), (1.52, .022), (1.68, .022), (1.7, .0)], (0, 0, 0), None, 48)] + [at(box(M, 'bronze', (.14, 3.3, .02), (0, 0, 0), .004, 1), (3.35 * math.cos(a), 3.35 * math.sin(a), .012), RZ(math.degrees(a) + 90)) for a in [TAU * i / 12 for i in range(12)]]
    ramp = lambda a: D * (3 * (max(0, min(1, (a - r) / 13)) ** 2) - 2 * (max(0, min(1, (a - r) / 13)) ** 3))
    for i in range(27): a = r - .1 + i * .5; P.append(stones(M, 'blk', [((-a - .25, y, ramp(a + .25) - .13), (.52, 1.13, .26), Matrix.Rotation(math.atan((ramp(a + .5) - ramp(a)) / .5), 3, 'Y')) for y in (-1.72, -.57, .57, 1.72)], i, .02))
    for s in (-1, 1): P.append(stones(M, 'blkd', [((-r - .2 - .82 * i, s * 2.62, z + .235), (.80, .62, .458), None) for i in range(17) for z in [.47 * j for j in range(12)] if z + .47 > ramp(r + .82 * i) - .5 and z < min(D + .5, ramp(r + .82 * i) + 5.6)], 5 + s, .03))
    P += [turned(M, 'blkd', [(r - .05, D + .42), (r - .12, D + .62), (r + .95, D + .66), (r + 1.0, D + .40)], (0, 0, 0), None, 96)] if False else []
    return done(P, 'the Bell Pit', dir=(1, -.4, .8), zoom=.9)


def mr_bell(): M = Lz(); return done(move(bell(M, 1.75, 'bronze', True), (0, 0, .30), RY(13) @ RX(5)) + [at(fallen(M, 'blkd', 18, 2.3, 2.1, 6), (0, 0, 0))], 'the great cracked bell', dir=(-.4, -1, .25))


def mr_guard():
    """a worn stone warden leaning on its sword, face gone"""
    M, P = Lz(), []; P += [box(M, 'blkd', (1.2, 1.2, .7), (0, 0, .35), .06, 2, uv=.7), box(M, 'blk', (1.0, 1.0, .14), (0, 0, .76), .03, 2, uv=.7)]
    P += [C.loft('rb', [[(w * math.cos(a) * (1 + .05 * math.sin(a * 9)), d * math.sin(a) * (1 + .05 * math.sin(a * 9)), z) for a in [TAU * i / 36 for i in range(36)]] for z, w, d in ((.82, .40, .33), (1.3, .34, .28), (1.8, .29, .23), (2.1, .33, .24), (2.4, .39, .23), (2.55, .27, .18), (2.62, .12, .12))], M['blk'], cap_end=True), at(boulder(M, 'blk', (.17, .19, .25), 6, 4, .16, .1, -1), (0, -.03, 2.82)), C.loft('hd', [[(w * math.cos(a), .04 + d * math.sin(a), z) for a in [math.radians(-30 + 240 * i / 20) for i in range(21)]] for z, w, d in ((2.5, .3, .22), (2.7, .24, .24), (2.95, .22, .23), (3.12, .1, .12))], M['blk'])]
    P += [box(M, 'blkd', (.14, .06, 1.35), (0, -.42, 1.45), .02, 1), box(M, 'blkd', (.5, .08, .08), (0, -.42, 2.12), .02, 1)] + [limb(M, 'blk', [(s * .36, -.02, 2.38), (s * .42, -.18, 2.05), (s * .2, -.38, 1.98 + .08 * s), (s * .02, -.42, 2.1 + .08 * s)], [.12, .11, .09, .07], 10, .04, 2) for s in (-1, 1)] + moss(M, [(0, 0, .84, .5, .4), (.2, .05, 2.52, .24, .14)], 4)
    return done(P, 'a stone warden', dir=(-.4, -1, .2))


# ---------------------------------------------------------------- Thornhold
def briar(M, seed, n=9, rx=2.4, ry=1.6, h=2.6, r=.10):
    R = random.Random(seed); P, T = [], []
    for k in range(n):
        a = R.random() * TAU; p = Vector((math.cos(a) * rx * R.random(), math.sin(a) * ry * R.random(), -.15)); d = Vector((R.gauss(0, .5), R.gauss(0, .4), 1.2)); L = h * (1.2 + R.random()); Q, _ = bent(R, p, d, L, 12, .20, .085); w = r * (.6 + R.random() * .7); rad = [w * (1 - .068 * i) for i in range(13)]; P.append(limb(M, 'thorn', Q, rad, 8, .10, seed + k))
        for i in range(1, 13):
            for _ in range(2):
                q = Q[i - 1].lerp(Q[i], R.random()); u = Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1))).normalized(); T.append((q, u, .10 + w * 1.2 * R.random(), rad[i]))
    V, Fc = [], []
    for q, u, L, rr in T:
        x = u.orthogonal().normalized(); y = u.cross(x); b = len(V); V += [q + u * rr * .6 + (x * math.cos(a) + y * math.sin(a)) * L * .17 for a in (0, 2.09, 4.19)] + [q + u * (rr + L) + x * L * .25]; Fc += [(b, b + 1, b + 3), (b + 1, b + 2, b + 3), (b + 2, b, b + 3)]
    return P + [skin(M, 'thornt', V, Fc, 1)]


def mr_thorns(): M = Lz(); return done(briar(M, 5, 13), 'briars', dir=(-.5, -1, .3))


def mr_throne():
    """what Mother Thorn sits in: a lord's chair the briars have lifted and closed round"""
    M, P = Lz(), []; P += [box(M, 'blkd', (3.2, 2.6, .24), (0, 0, .12), .05, 2, uv=.7), box(M, 'blkd', (2.4, 2.0, .24), (0, .15, .36), .05, 2, uv=.7)] + [box(M, 'beam', q, p, .03, 2) for q, p in (((1.05, .9, .16), (0, .1, .98)), ((1.05, .16, 2.0), (0, .55, 1.75)), ((.16, .9, .7), (-.52, .1, 1.15)), ((.16, .9, .7), (.52, .1, 1.15)), ((1.0, .8, .5), (0, .1, .7)))] + briar(M, 9, 12, 2.2, 1.0, 3.4, .13)
    R = random.Random(4)
    for s in (-1, 1): Q, _ = bent(R, (s * 1.5, .7, 0), (-s * .1, 0, 1), 4.6, 10, .10, .0); P.append(limb(M, 'thorn', [Vector((v.x - s * .055 * i * i * .22, v.y, v.z)) for i, v in enumerate(Q)], [.24 * (1 - .07 * i) for i in range(11)], 10, .14, 3 + s))
    return done(P, "Mother Thorn's seat", dir=(-.4, -1, .2))


# ---------------------------------------------------------------- open country, things to find
def rockset(seed, q):
    def f(): M = Lz(); return done([boulder(M, 'rock', q, seed, 5), at(boulder(M, 'rock', (q[0] * .45, q[1] * .5, q[2] * .4), seed + 2, 4), (q[0] * 1.0, -q[1] * .5, 0)), at(fallen(M, 'rock', 9, q[0] * 1.3, q[1] * 1.3, seed, (.35, .3, .2)), (0, 0, 0))] + moss(M, [(-.1, .1, q[2] * .72, q[0] * .5, q[1] * .45)], seed), 'a boulder', dir=(-.5, -1, .3))
    return f


mr_boulder, mr_boulder_b = rockset(3, (1.5, 1.2, 1.25)), rockset(8, (1.15, 1.0, 2.0))


def mr_oreheap(): M = Lz(); R = random.Random(2); return done([at(boulder(M, 'orem' if k % 3 else 'rock', (.16 + .1 * R.random(), .13 + .08 * R.random(), .12 + .06 * R.random()), k, 3, .4), (.34 * math.cos(k * 2.4) * math.sqrt(k / 14), .34 * math.sin(k * 2.4) * math.sqrt(k / 14), .06 + .16 * (1 - k / 14))) for k in range(14)], 'good iron', dir=(-.5, -1, .6))


def mr_satchel():
    M, P = Lz(), []; P += [C.softbox('sb', (.42, .16, .30), radius=.05, step=.03, mat=M['hide'], loc=(0, 0, .15), deform=C.cushion_deform(top=.02)), C.softbox('fl', (.43, .03, .22), radius=.013, step=.03, mat=M['hide'], loc=(0, -.095, .20)), box(M, 'rust', (.05, .02, .06), (0, -.118, .12), .006, 1), pipe(M, 'hide', [(-.2, 0, .27), (-.3, .1, .1), (-.35, .3, .02), (0, .42, .02), (.35, .3, .02), (.3, .1, .1), (.2, 0, .27)], .014, True)] + [at(turned(M, 'wax', [(0, -.17), (.026, -.17), (.026, .17), (0, .17)], (0, 0, 0), None, 12), (-.1 + .07 * k, .0, .33), RY(80 + 8 * k)) for k in range(3)]
    return done(move(P, (0, 0, .0), RX(-14)), "the courier's satchel", dir=(-.5, -1, .5))


# ---------------------------------------------------------------- the Book he carries, and what comes when he calls (src/bible.js, src/faithHost.js)
def pageblock(M, sx, W=.082, Ht=.226, T=.024):
    """half the leaves of an open book: x from the gutter out, a soft swell and the dip at the gutter; the top is its own picture (mr_page)"""
    n, m = 22, 6; top = lambda x: -.0062 * math.exp(-x / .0075) + .0022 * math.sin(min(1, x / W) * math.pi) - .0016 * (x / W) ** 3; V, Fc, U = [], [], []
    for j in range(m + 1):
        for i in range(n + 1): x = W * (i / n) ** 1.25; V.append((sx * x, Ht * (.5 - j / m), top(x))); U.append((((i / n) ** 1.25) if sx > 0 else 1 - (i / n) ** 1.25, 1 - j / m))
    for j in range(m):
        for i in range(n): a = j * (n + 1) + i; q = (a, a + n + 1, a + n + 2, a + 1); Fc.append(q if sx > 0 else q[::-1])
    o = C.mesh_obj('pg', V, Fc, M['page'], True); L = (o.data.uv_layers.active or o.data.uv_layers.new(name='UVMap')).data
    for l in o.data.loops: L[l.index].uv = U[l.vertex_index]
    # the cut edges, gilt, a little hollow along the fore-edge as a rounded book has
    E, Fe = [], []; ring = [(W * (i / 14) ** 1.25, .5) for i in range(15)] + [(W, .5 - k / 8) for k in range(1, 8)] + [(W * ((14 - i) / 14) ** 1.25, -.5) for i in range(15)]; K = len(ring); D = 7
    for d in range(D + 1):
        for x, y in ring: k = d / D; z = top(x) * (1 - k) - T * k; E.append((sx * (x - (.0035 * math.sin(k * math.pi) if abs(x - W) < 1e-6 else 0)), y * Ht, z))
    for d in range(D):
        for i in range(K - 1): a = d * K + i; q = (a, a + 1, a + K + 1, a + K); Fe.append(q if sx > 0 else q[::-1])
    e = skin(M, 'gilt', E, Fe, 9.); return [o, e]


def bibleside(sx, front):
    def f():
        M = Lz(); W, Ht, T = .0875, .238, .024; P = pageblock(M, sx) + [box(M, 'calf', (W, Ht, .0042), (sx * W / 2, 0, -T - .0021), .0016, 3, uv=5.)]
        z = -T - .0042
        if front:   # a plain gilt cross and a ruled border, pressed into the leather
            P += [box(M, 'gilt', (.0085, .112, .0009), (sx * W / 2, -.002, z - .0002), .0003, 1), box(M, 'gilt', (.052, .0085, .0009), (sx * W / 2, .024, z - .0002), .0003, 1)]
        for a, b, c, d in ((W - .014, .0011, 0, Ht / 2 - .007), (W - .014, .0011, 0, -Ht / 2 + .007), (.0011, Ht - .014, W / 2 - .007, 0), (.0011, Ht - .014, -W / 2 + .007, 0)): P.append(box(M, 'gilt', (a, b, .0007), (sx * (W / 2 + c), d, z - .0001), .0002, 1))
        for y in (Ht / 2 - .006, -Ht / 2 + .006): P.append(at(box(M, 'gilt', (.016, .016, .0068), (0, 0, 0), .0012, 2), (sx * (W - .006), y, -T - .0021)))
        return done(P, "half of his Bible: black calf, gilt edges", dir=(.2, -.8, .9))
    return f


mr_bible_l, mr_bible_r = bibleside(-1, True), bibleside(1, False)


def mr_bible_spine():
    M = Lz(); V, Fc = [], []; w, h, n = .0272, .238, 14
    for y in (-.5, .5):
        for r in (1., .84):
            for i in range(n + 1): a = math.pi * i / n; V.append((-math.cos(a) * w * r, y * h, -math.sin(a) * .0085 * r))
    k = n + 1
    for i in range(n): Fc += [(i, i + 1, i + 2 * k + 1, i + 2 * k), (i + k, i + 3 * k, i + 3 * k + 1, i + k + 1), (i, i + k, i + k + 1, i + 1), (i + 2 * k, i + 2 * k + 1, i + 3 * k + 1, i + 3 * k)]
    P = [skin(M, 'calf', V, Fc, 5., True)] + [box(M, 'gilt', (.036, .0022, .0014), (0, y, -.0085), .0004, 1) for y in (-.085, -.045, .045, .085)]
    P += [at(skin(M, 'ribbon', [(q + (.0035 if s else -.0035), y, z) for q, y, z in ((0, .118, .001), (.001, .0, .0022), (.0, -.110, .0012), (.004, -.135, -.012), (.001, -.165, -.034), (.005, -.182, -.056)) for s in (0, 1)], [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(5)], 9., True), (0, 0, 0))]
    return done(P, 'its spine and ribbon', dir=(.2, -.8, .9))


def mr_bible_leaf():
    """one leaf, for turning"""
    M = Lz(); W, Ht = .081, .224; V, Fc, U = [], [], []
    for j in range(3):
        for i in range(13): V.append((W * i / 12, Ht * (.5 - j / 2), .004 * math.sin(i / 12 * math.pi))); U.append((i / 12, 1 - j / 2))
    for j in range(2):
        for i in range(12): a = j * 13 + i; Fc.append((a, a + 13, a + 14, a + 1))
    o = C.mesh_obj('lf', V, Fc, M['page'], True); L = (o.data.uv_layers.active or o.data.uv_layers.new(name='UVMap')).data
    for l in o.data.loops: L[l.index].uv = U[l.vertex_index]
    return done([o], 'a leaf of it', dir=(.2, -.8, .9))


def mr_chariot():
    """a two-wheeled war chariot, light and open behind; the pole runs forward to the yoke. Forward is -Y, the axle under his feet"""
    M, P = Lz(), []; ax = .66
    for s in (-1, 1):
        P += [at(turned(M, 'bronze', [(.60, -.035), (.655, -.038), (.672, -.02), (.672, .02), (.655, .038), (.60, .035), (.588, 0), (.60, -.035)], (0, 0, 0), None, 48), (s * .74, 0, ax), RY(90)), at(turned(M, 'bronze', [(0, -.13), (.05, -.13), (.085, -.09), (.095, -.03), (.095, .03), (.085, .09), (.05, .15), (0, .19)], (0, 0, 0), None, 24), (s * .74, 0, ax), RY(90 * s))]
        for k in range(8): P.append(at(turned(M, 'beam', [(.026, .07), (.019, .2), (.022, .34), (.017, .46), (.028, .60)], (0, 0, 0), None, 10), (s * .74, 0, ax), RX(k * 45 + 11)))
        P.append(pipe(M, 'bronze', [(s * .47, .52, 1.12), (s * .50, .40, 1.36), (s * .49, .05, 1.42), (s * .42, -.38, 1.52), (s * .22, -.60, 1.62), (0, -.66, 1.64)], .021, True))
    P += [pipe(M, 'beam', [(-.80, 0, ax), (.80, 0, ax)], .036), box(M, 'beam', (.98, 1.02, .06), (0, -.02, .78), .015, 2)]
    # the body: one bent wall, high in front, sweeping down behind, with a sun on it
    n, m = 40, 8; V, Fc = [], []
    for w in (0, 1):
        for i in range(n + 1):
            a = -math.pi * .5 + (i / n - .5) * math.pi * 1.10; e = abs(i / n - .5) * 2; ht = .80 - .32 * e ** 2.2; r = 1 - .035 * w
            for j in range(m + 1): t = j / m; V.append((math.cos(a) * (.47 + .03 * t) * r, math.sin(a) * (.56 + .07 * t) * r + .02 + .42 * max(0, e - .82), .80 + ht * t))
    k = m + 1; B = (n + 1) * k
    for i in range(n):
        for j in range(m): a = i * k + j; Fc += [(a, a + k, a + k + 1, a + 1), (B + a, B + a + 1, B + a + k + 1, B + a + k)]
        a = i * k + m; Fc.append((a, a + k, B + a + k, B + a))
    P.append(skin(M, 'bronze', V, Fc, 1.2, True)); P.append(at(turned(M, 'gilt', [(0, .03), (.10, .026), (.12, .012), (.15, .014), (.16, 0), (0, 0)], (0, 0, 0), None, 40), (0, -.60, 1.18), RX(90)))
    for q in range(12): P.append(at(box(M, 'gilt', (.018, .012, .10), (0, 0, .23), .004, 1), (0, -.605, 1.18), RY(q * 30)))
    P += [pipe(M, 'beam', [(0, .30, .74), (0, -.60, .72), (0, -1.5, .86), (0, -2.5, 1.12), (0, -3.05, 1.20)], .040, True), pipe(M, 'beam', [(-.46, -2.92, 1.10), (-.30, -2.95, 1.26), (0, -2.98, 1.22), (.30, -2.95, 1.26), (.46, -2.92, 1.10)], .032, True)]
    return done(P, 'a chariot', dir=(-1, -.8, .35))


BUILDERS = {k: v for k, v in globals().items() if k.startswith('mr_') and callable(v)}
if __name__ == '__main__':
    C.run(BUILDERS)
