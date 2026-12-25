"""The Savage Land's growing things, stones, what he builds and what he makes (src/savagePlan.js, savageSim.js). Trees are whole: every leaf a leaf; the same model
is baked to a card for far away (bake-trees.mjs), so near and far are the one tree.
    .tools/blender.sh -b -t 3 --python tools/city/savage.py -- sv_kapok sv_floor hw_stoneaxe ...
The house is a 3 m grid 2.8 m high: a floor's top is z = 0, a wall stands on the edge at y = 0 with its outside to -Y, a roof's top is z = 0.
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import marches as K
from marches import F, C, at, move, box, turned, pipe, RX, RY, RZ, TAU, Vector, Matrix, flat, glow, limb, boulder, skin
from mathutils import noise
KEEP = ({'origin': (0, 0, 0)}, {'_none': 0}); GA = math.pi * (3 - math.sqrt(5))


def two(m): m.use_backface_culling = False; return m


F.Lazy.MAKE.update({
    'jbark': lambda: C.pbr('sv_bark', asset='Bark014', tint=(.20, .155, .115), mix=.45, rough=.92, rough_tex=False, normal=1.7), 'jpale': lambda: C.pbr('sv_bark_pale', asset='Bark006', tint=(.34, .32, .27), mix=.5, rough=.9, rough_tex=False, normal=1.3),
    'gone': lambda: C.pbr('sv_dead', asset='Bark012', tint=(.27, .255, .225), mix=.85, rough=.95, rough_tex=False, normal=1.6), 'pole': lambda: C.pbr('sv_pole', asset='Bark012', tint=(.31, .235, .15), mix=.72, rough=.85, rough_tex=False, normal=1.3), 'hewn': lambda: C.pbr('sv_hewn', asset='Wood049', tint=(.40, .29, .17), mix=.8, rough=.85, normal=1.3),
    'la': lambda: two(flat('sv_leaf_a', (.055, .155, .030), .48)), 'lb': lambda: two(flat('sv_leaf_b', (.105, .235, .045), .46)), 'lc': lambda: two(flat('sv_leaf_c', (.190, .310, .070), .5)), 'ld': lambda: two(flat('sv_leaf_d', (.026, .082, .024), .55)), 'fa': lambda: two(flat('sv_leaf_e', (.205, .105, .048), .92)), 'fb': lambda: two(flat('sv_leaf_f', (.120, .066, .034), .94)), 'fc': lambda: two(flat('sv_leaf_g', (.330, .205, .085), .9)), 'dry': lambda: two(flat('sv_dry', (.33, .25, .115), .9)), 'reedl': lambda: two(flat('sv_reed', (.20, .27, .085), .7)),
    'mossy': lambda: two(flat('sv_hang', (.20, .235, .125), .95)), 'berry': lambda: flat('sv_berry', (.17, .02, .11), .22), 'thatch': lambda: two(C.pbr('sv_thatch', asset='Wood049', tint=(.40, .31, .165), mix=.9, rough=1., rough_tex=False, normal=1.6)), 'rope': lambda: C.pbr('sv_rope', asset='Fabric026', tint=(.42, .33, .19), mix=.9, rough=.95, normal=1.2),
    'jrock': lambda: C.pbr('sv_rock', asset='Rock030', tint=(.27, .255, .225), mix=.72, rough=.95, normal=1.6), 'glass': lambda: flat('sv_obsidian', (.012, .011, .016), .10, metal=.2), 'ironr': lambda: C.pbr('sv_ironrock', asset='Rock030', tint=(.34, .17, .095), mix=.72, rough=.9, normal=1.6), 'flint': lambda: flat('sv_flint', (.085, .088, .092), .52),
    'fur': lambda: C.pbr('sv_hide', asset='Leather026', tint=(.27, .165, .085), mix=.9, rough=.85, normal=1.2), 'hidel': lambda: C.pbr('sv_hide_light', asset='Leather026', tint=(.46, .34, .21), mix=.88, rough=.85, normal=1.1), 'bonem': lambda: C.pbr('sv_bone', asset='Rock030', tint=(.66, .60, .47), mix=.9, rough=.7, normal=.5), 'smith': lambda: C.pbr('sv_iron', asset='Metal032', tint=(.20, .18, .165), mix=.8, rough=.5, metal=.75, normal=1.), 'ember': lambda: glow('sv_ember', (.5, .12, .02), (1., .32, .06), 2.0), 'charred': lambda: C.pbr('sv_char', asset='Bark014', tint=(.03, .027, .025), mix=.92, rough=.9, rough_tex=False, normal=1.5)})
C.MAX_BYTES = 6 * 1024 * 1024
Lz = F.Lazy
_box, _turned, _pipe, _at, _bake = box, turned, pipe, at, K.K.bake if hasattr(K, 'K') else __import__('schools').bake
_rot = lambda ax: lambda o, a: _at(o, (0, 0, 0), Matrix.Rotation(a, 4, ax))
def sp(Q, n):
    """a smooth line through a few points"""
    Q = [Vector(q) for q in Q]; Q = [Q[0] * 2 - Q[1]] + Q + [Q[-1] * 2 - Q[-2]]; o = []
    for i in range(n + 1): u = i / n * (len(Q) - 3); k = min(int(u), len(Q) - 4); t = u - k; a, b, c, d = Q[k:k + 4]; o.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return o


def limb(M, m, pts, rad, seg=10, knots=.12, seed=1, cap=True, uv=None):
    """a branch or pole, its bark running along it at its true size with no jump between rings"""
    P = [Vector(p) for p in pts]
    if 3 <= len(P) <= 7 and max((b - a).normalized().angle((c - b).normalized(), 0) for a, b, c in zip(P, P[1:], P[2:])) > .06: k = (len(P) - 1) * 4; rad = [q.x for q in sp([(v, 0, 0) for v in rad], k)]; P = sp(P, k)   # a few points are a curve, never a chain of straight sticks
    V, Fc, U = [], [], []; n = len(P); X = None; L = [0]
    for a, b in zip(P, P[1:]): L.append(L[-1] + (b - a).length)
    r0 = max(rad); nu = max(1, round(TAU * r0 / .55 * 2) / 2) if r0 > .06 else .5; nu = max(1, round(nu)) if r0 > .06 else .25; k_ = nu / (TAU * r0) if r0 > .06 else 3.; off = (seed * .37) % 1
    for i, p in enumerate(P):
        d = (P[min(n - 1, i + 1)] - P[max(0, i - 1)]).normalized(); X = (X - d * X.dot(d)).normalized() if X else d.orthogonal().normalized(); Y = d.cross(X)
        for k in range(seg): a = TAU * k / seg; r = rad[i] * (1 + knots * noise.noise(Vector((math.cos(a) * 1.7 + seed * 5, math.sin(a) * 1.7, L[i] * 1.4))) * 2 + knots * .4 * math.sin(a * 5 + L[i] * 2)); V.append(p + X * math.cos(a) * r + Y * math.sin(a) * r)
        if i:
            for k in range(seg): a, b = (i - 1) * seg + k, (i - 1) * seg + (k + 1) % seg; Fc.append((a, b, b + seg, a + seg)); u0, u1 = k / seg * nu + off, (k + 1) / seg * nu + off; U += [(u0, L[i - 1] * k_), (u1, L[i - 1] * k_), (u1, L[i] * k_), (u0, L[i] * k_)]
    if cap:
        for ring in (tuple(range((n - 1) * seg, n * seg)), tuple(range(seg))[::-1]): Fc.append(ring); U += [(math.cos(TAU * k / seg) * .06, math.sin(TAU * k / seg) * .06) for k in range(seg)]
    o = C.mesh_obj('limb', V, Fc, M[m], True); lay = o.data.uv_layers.new(name='UVMap').data
    if len(lay) == len(U):
        for i, q in enumerate(U): lay[i].uv = q
    else: C.uv_box(o, .5)
    return o
RX, RY, RZ = _rot('X'), _rot('Y'), _rot('Z')          # here they turn a part, in radians
def _name(M, m): return next(k for k, v in M.items() if v == m)
def box(m, x, y, z, w, d, h, bev=.01): return _box({'m': m}, 'm', (w, d, h), (x, y, z), bev, 2)
def turned(m, prof, segs=16): return _turned({'m': m}, 'm', prof, (0, 0, 0), None, segs)
def pipe(m, pts, r, res=6): return C.tube('p', [tuple(p) for p in pts], radius=r, mat=m, res=1, bevel_res=max(1, res // 2 - 1), smooth_path=False)
def at(P, x, y, z): return _at(P[0], (x, y, z))
def move(P, loc): return [_at(o, loc) for o in P]
def flatten(P): return [q for p in P for q in (flatten(p) if isinstance(p, (list, tuple)) else [p]) if q]
V3 = lambda a, e, r=1.: Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e))) * r
lerp = lambda a, b, t: a + (b - a) * t


class Leaves:
    """leaves gathered by their green, each a folded, drooping blade"""
    def __init__(s, M, R): s.M = M; s.R = R; s.B = {}
    def blade(s, p, d, L, w, mat='lb', droop=.35, n=2, fold=.3, up=None):
        V, Fc, U = s.B.setdefault(mat, ([], [], [])); s.n = getattr(s, 'n', 0) + 1; I = (s.n % 61) * 2; d = d.normalized(); u = (up or Vector((0, 0, 1))); x = d.cross(u); x = x.normalized() if x.length > 1e-3 else Vector((1, 0, 0)); nrm = x.cross(d); b = len(V); prof = (.10, .78, 1., .66) if n == 4 else (.14, .92, .74, .30) if n > 2 else (.2, 1.)
        for i in range(n):
            t = i / n; c = p + d * L * t - Vector((0, 0, 1)) * droop * L * t * t; ww = w * prof[min(i, len(prof) - 1)]; V += [c - x * ww + nrm * ww * fold, c, c + x * ww + nrm * ww * fold]; U += [(I, 1 - t), (I + .5, 1 - t), (I + 1, 1 - t)]
        V.append(p + d * L - Vector((0, 0, 1)) * droop * L); U.append((I + .5, 0)); e = len(V) - 1
        for i in range(n - 1): a = b + i * 3; Fc += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
        a = b + (n - 1) * 3; Fc += [(a, a + 1, e), (a + 1, a + 2, e)]
    def pinna(s, p, d, L, w, mat, droop=.4, teeth=5, up=None):
        """one side-leaf of a fern: cut nearly to its rib into leaflets that point to the tip"""
        V, Fc, U = s.B.setdefault(mat, ([], [], [])); s.n = getattr(s, 'n', 0) + 1; I = (s.n % 61) * 2; d = d.normalized(); x = d.cross(up or Vector((0, 0, 1))); x = x.normalized() if x.length > 1e-3 else Vector((1, 0, 0)); nrm = x.cross(d)
        at_ = lambda t: p + d * L * t - Vector((0, 0, 1)) * droop * L * t * t
        for i in range(teeth):
            a, m, e = i / teeth, (i + .86) / teeth, (i + 1) / teeth; ww = w * (1 - (i / teeth) ** 1.8 * .86) * (.80 if i == 0 else 1); b = len(V); V += [at_(a), at_(m)]; U += [(I + .5, 1 - a), (I + .5, 1 - m)]
            for sd in (-1, 1): V += [at_((i + .52) / teeth) + x * sd * ww * .92 - nrm * ww * .10, at_(min(1, (i + 1.12) / teeth)) + x * sd * ww * .84 - nrm * ww * .22]; U += [(I + .5 + sd * .46, 1 - (i + .52) / teeth), (I + .5 + sd * .42, 1 - min(1, (i + 1.12) / teeth))]
            Fc += [(b, b + 1, b + 3, b + 2), (b, b + 4, b + 5, b + 1)]
        b = len(V); V += [at_((teeth - .4) / teeth) - x * w * .10, at_((teeth - .4) / teeth) + x * w * .10, at_(1.05)]; U += [(I + .4, .1), (I + .6, .1), (I + .5, 0)]; Fc.append((b, b + 1, b + 2))
    def crown(s, c, r, n, L, flatz=.55, tones=('ld', 'la', 'lb', 'lc'), out=.9, seg=3):
        R = s.R
        for i in range(n):
            z = 1 - 1.72 * (i + .5) / n; a = i * GA + R.random() * .5; q = math.sqrt(max(0, 1 - z * z)); o = Vector((math.cos(a) * q, math.sin(a) * q, z)); k = .72 + .30 * R.random(); p = c + Vector((o.x * r * k, o.y * r * k, o.z * r * k * flatz)); d = (o * out + V3(R.random() * TAU, R.uniform(-.5, .5), .8)).normalized(); lit = cl(.5 * z + .45 + R.uniform(-.28, .28)); s.blade(p, d, L * R.uniform(.75, 1.25), L * .27, tones[min(len(tones) - 1, int(lit * len(tones)))], .35, seg)
    def done(s):
        o = []
        for m, (V, Fc, U) in s.B.items():
            ob = C.mesh_obj('leaves', V, Fc, s.M[m], True)
            if s.M[m].name.startswith('sv_leaf'):
                u = (ob.data.uv_layers.active or ob.data.uv_layers.new(name='UVMap')).data
                for l in ob.data.loops: u[l.index].uv = U[l.vertex_index]
            else: C.uv_box(ob, .5)
            o.append(ob)
        s.B = {}; return o


cl = lambda v: 0 if v < 0 else 1 if v > 1 else v
def curve(a, b, R, amt, n=7, lift=0): o = b - a; s = Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-.3, .3))) * o.length * amt; return [a + o * (i / n) + s * math.sin(i / n * math.pi) + Vector((0, 0, lift * math.sin(i / n * math.pi))) for i in range(n + 1)]
def tap(a, b, n): return [lerp(a, b, i / (n - 1)) for i in range(n)]
def out(P, desc, cam=None): return _bake(flatten(P)), desc, *KEEP, cam or {'dir': (.7, -1., .3), 'zoom': 1.}


def trunk(M, m, P, r0, r1, seg, seed, flare=0, roots=0):
    """a trunk whose foot spreads into roots like walls"""
    V, Fc = [], []; n = len(P); V_ = []
    rad = tap(r0, r1, n); X = Vector((1, 0, 0)); L = 0
    for i, p in enumerate(P):
        d = (P[min(n - 1, i + 1)] - P[max(0, i - 1)]).normalized(); X = (X - d * X.dot(d)).normalized(); Y = d.cross(X)
        for k in range(seg):
            a = TAU * k / seg; h = max(0, p.z); w = (max(0, math.cos(a * roots / 2 + seed)) ** 4 if roots else 0) * flare * math.exp(-h / (flare * 1.35)) if flare else 0; r = rad[i] * (1 + .07 * noise.noise(Vector((math.cos(a) * 2, math.sin(a) * 2, h * .5 + seed))) + .035 * math.sin(a * 9 + h)) + w; V.append(p + X * math.cos(a) * r + Y * math.sin(a) * r)
        if i:
            for k in range(seg): a, b = (i - 1) * seg + k, (i - 1) * seg + (k + 1) % seg; Fc.append((a, b, b + seg, a + seg))
    ob = C.mesh_obj('trunk', V, Fc, M[m], True); u = ob.data.uv_layers.new(name='UVMap').data
    for p in ob.data.polygons:
        for li in p.loop_indices: vi = ob.data.loops[li].vertex_index; k = vi % seg; kk = seg if k == 0 and any(ob.data.loops[q].vertex_index % seg == seg - 1 for q in p.loop_indices) else k; u[li].uv = (kk / seg * max(1, round(r0 * 4)), V[vi].z * .62)
    return ob


def kapok():
    M = Lz(); R = random.Random(2); P = []; L = Leaves(M, R); T = [Vector((.5 * math.sin(i * .5) * i / 14, .4 * math.sin(i * .37 + 1) * i / 14, -.6 + 18.6 * (i / 14) ** 1.25)) for i in range(15)]; P.append(trunk(M, 'jpale', T, .95, .52, 56, 1, 2.3, 7)); top = T[-1]
    for i in range(9):
        a = i * GA; e = top + V3(a, R.uniform(.22, .75), R.uniform(6, 8.4)); s = T[11 + i % 4]; Q = curve(s, e, R, .06, 8, .9); P.append(limb(M, 'jpale', Q, tap(.34, .10, 9), 9, .08, i))
        for j in range(3): f = Q[4 + j * 2] + V3(a + R.uniform(-1.2, 1.2), R.uniform(.1, .9), R.uniform(1.2, 2.4)); P.append(limb(M, 'jpale', curve(Q[3 + j * 2], f, R, .08, 3), tap(.10, .03, 4), 5, .05, i + j, False)); L.crown(f, R.uniform(2.0, 2.8), 190, .60, .5)
    for i in range(12): a = i * GA; L.crown(top + Vector((math.cos(a), math.sin(a), 0)) * math.sqrt(i / 12) * 5.6 + Vector((0, 0, 4.6 - 2.3 * i / 12)), 2.7, 230, .60, .5)
    for i in range(16):   # lianas, some down to the ground
        a = R.random() * TAU; r = R.uniform(1.6, 6); h = R.uniform(15, 19); lo = R.choice([.1, 3, 6, 8]); x = Vector((math.cos(a) * r, math.sin(a) * r, 0)); P.append(limb(M, 'jbark', [x + Vector((.22 * math.sin(k * .9 + i), .22 * math.cos(k * .7), h + (lo - h) * k / 8)) for k in range(9)], [.028 + .012 * (i % 3)] * 9, 5, .1, i, False))
        for k in range(9): L.blade(x + Vector((0, 0, lerp(lo, h, k / 9))), V3(k * GA, .1), .34, .10, 'la', .6)
    return out(P + L.done(), 'old giant: a kapok on roots like walls')


def jtree(seed, H, spread, tones, bark='jbark', vines=6):
    M = Lz(); R = random.Random(seed); P = []; L = Leaves(M, R); lean = V3(seed, 0, H * .06); T = [lean * (i / 11) ** 1.5 + Vector((.12 * math.sin(i + seed), .12 * math.cos(i * .8), -.4 + (H * .70 + .4) * i / 11)) for i in range(12)]; P.append(trunk(M, bark, T, H * .026, H * .013, 22, seed, H * .032, 5)); top = T[-1]
    for i in range(6):
        a = i * GA + R.random() * .4; s = T[7 + i % 5]; e = top + V3(a, R.uniform(.15, .8), H * spread * R.uniform(.75, 1.05)); Q = curve(s, e, R, .09, 6, .3); P.append(limb(M, bark, Q, tap(H * .010, H * .0032, 7), 7, .08, i, False))
        for q in (Q[4], Q[6]): L.crown(q + V3(R.random() * TAU, .4, H * .03), H * R.uniform(.080, .110), 112, .36, .6, tones)
    L.crown(top + Vector((0, 0, H * .15)), H * .16, 240, .37, .7, tones)
    for i in range(vines):
        q = T[4 + i % 7] + V3(i * GA, 0, H * .10 * R.random()); n = 7
        for k in range(n): L.blade(q - Vector((0, 0, k * .32)), V3(k * GA + i, -.2), .30, .09, 'la', .7)
        P.append(limb(M, 'jbark', [q + Vector((.04 * math.sin(k), 0, .1 - k * .42)) for k in range(6)], [.014] * 6, 4, .1, i, False))
    for i in range(10): p = T[1 + i % 6] + V3(i * GA, 0, H * .024); [L.blade(p, V3(i * GA + k * .5 - .5, .5), .42, .06, 'lb', .8, 3) for k in range(3)]   # ferns that sit on the trunk
    return P + L.done()


def frond(L, p, a, e, ln, wide, mats, n=13, droop=.55, up=.0, teeth=0):
    """one feathered leaf: a bending rib with a pair of blades at every step"""
    d = V3(a, e); x = V3(a + math.pi / 2, 0); prev = p
    for i in range(n):
        t = (i + 1) / n; c = p + d * ln * t + Vector((0, 0, up * ln * math.sin(t * math.pi) - droop * ln * t * t)); g = (c - prev).normalized(); w = wide * math.sin(min(1, t * 1.12) * math.pi * .93 + .12) ** .7 + .03; m = mats[i % len(mats)]
        for s in (1, -1):
            if teeth: L.pinna(prev.lerp(c, .5), x * s + g * .42 - Vector((0, 0, .14)), w, ln / n * .62, m, .26, max(2, round(teeth * (.45 + .55 * w / wide))))
            else: L.blade(prev.lerp(c, .5), x * s + g * .55 - Vector((0, 0, .18)), w, ln / n * .30, m, .42, 3)
        prev = c
def rib(M, m, p, a, e, ln, r, droop=.55, up=.0): d = V3(a, e); return limb(M, m, [p + d * ln * t + Vector((0, 0, up * ln * math.sin(t * math.pi) - droop * ln * t * t)) for t in (0, .2, .4, .6, .8, .97)], tap(r, r * .2, 6), 4, .02, 1, False)


def treefern():
    M = Lz(); R = random.Random(4); L = Leaves(M, R); P = [limb(M, 'jbark', [Vector((.18 * math.sin(i * .5), .1 * i / 7, -.3 + i * .56)) for i in range(8)], [.20, .155, .14, .13, .13, .135, .15, .17], 12, .25, 3)]; top = Vector((.18 * math.sin(3.5), .1, 3.6))
    for i in range(17): a = i * GA; e = 1.0 - .85 * i / 17; ln = R.uniform(2.1, 2.6); P.append(rib(M, 'jbark', top, a, e, ln, .02)); frond(L, top, a, e, ln, .50, ('la', 'lb', 'la', 'lb'), 25, teeth=7)
    for i in range(12): L.blade(top - Vector((0, 0, .1)), V3(i * GA, -.5), 1.1, .07, 'dry', .9, 3)
    return out(P + L.done(), 'tree fern')


def palm():
    M = Lz(); R = random.Random(5); L = Leaves(M, R); n = 16; T = [Vector((1.5 * (i / 15) ** 1.7, .25 * math.sin(i * .3), -.4 + 8.4 * i / 15)) for i in range(n)]; P = [limb(M, 'jpale', T, [.24 * math.exp(-i * .5) + .145 - .002 * i + (.012 if i % 2 else 0) for i in range(n)], 14, .05, 5, uv=(1, 1.2))]; top = T[-1]
    for i in range(17): a = i * GA; e = 1.15 - 1.35 * i / 17; ln = R.uniform(2.9, 3.5); P.append(rib(M, 'jpale', top, a, e, ln, .026, .5)); frond(L, top, a, e, ln, .70, ('lb', 'lc', 'la') if i < 14 else ('dry', 'lc'), 34, .5)
    for i in range(6): P += move([turned(M['jbark'], [(.004, -.11), (.07, -.09), (.105, 0), (.075, .09), (.004, .12)], 10)], tuple(top + V3(i * 1.05, -.9, .22)))
    return out(P + L.done(), 'palm, leaning to the sea')


def dead():
    M = Lz(); R = random.Random(6); P = [trunk(M, 'gone', [Vector((.25 * math.sin(i * .6), .2 * math.sin(i * .45), -.8 + i * .85)) for i in range(11)], .34, .10, 30, 2, .75, 8)]; top = Vector((.25 * math.sin(6), .2 * math.sin(4.5), 7.7)); L = Leaves(M, R)
    for i in range(9):
        a = i * GA; s = Vector((0, 0, 3.4 + i * .5)); e = s + V3(a, R.uniform(.1, .7), R.uniform(1.6, 3)); Q = curve(s, e, R, .12, 5); P.append(limb(M, 'gone', Q, tap(.095, .012, 6), 9, .15, i)); P.append(limb(M, 'gone', curve(Q[3], Q[3] + V3(a + 1.2, .5, .9), R, .1, 3), tap(.035, .004, 4), 6, .1, i))
        for q in Q[2:]:
            for k in range(5): L.blade(q + V3(R.random() * TAU, 0, .05), Vector((R.uniform(-.12, .12), R.uniform(-.12, .12), -1)), R.uniform(.5, 1.25), .035, 'mossy', .0, 3, .1, Vector((1, 0, 0)))
    for i in range(6): a = i * 1.1; r = R.uniform(1.1, 1.9); h = R.uniform(.35, .8); P.append(limb(M, 'gone', [V3(a, 0, r) + Vector((0, 0, z)) for z in (-.6, 0, h * .7, h)], [.15, .11, .075, .03], 7, .2, i))
    return out(P + L.done(), 'drowned tree, hung with moss')


def fern():
    M = Lz(); R = random.Random(7); L = Leaves(M, R); P = []
    for i in range(15): a = i * GA; e = 1.15 - .75 * i / 15; ln = R.uniform(.75, 1.1); P.append(rib(M, 'jbark', Vector((0, 0, .02)), a, e, ln, .008, .65)); frond(L, Vector((0, 0, .02)), a, e, ln, .20, ('la', 'lb', 'lb', 'lc'), 19, .65, teeth=4)
    return out(P + L.done(), 'fern')


def litter():
    """what the trees let fall: leaves gone brown and curling, twigs, a strip of bark"""
    M = Lz(); R = random.Random(21); L = Leaves(M, R); P = []
    for i in range(74):
        r = math.sqrt(R.random()) * .92; q = V3(R.random() * TAU, 0, r) + Vector((0, 0, .006 + .022 * R.random())); tilt = Vector((R.gauss(0, .30), R.gauss(0, .30), 1)).normalized(); d = V3(R.random() * TAU, 0); d = (d - tilt * d.dot(tilt)).normalized(); ln = R.uniform(.07, .19)
        L.blade(q, d, ln, ln * R.uniform(.20, .31), R.choice(('fa', 'fa', 'fb', 'fb', 'fc')), R.uniform(-.28, .12), 4, R.choice((1, 1, -1)) * R.uniform(.25, .75), tilt)
    for i in range(9):
        q = V3(R.random() * TAU, 0, .75 * R.random()); a = R.random() * TAU; ln = R.uniform(.16, .52); r = R.uniform(.004, .010); Q = curve(q + Vector((0, 0, r)), q + V3(a, 0, ln) + Vector((0, 0, r + .012)), R, .10, 5); P.append(limb(M, 'gone' if i % 3 else 'jbark', Q, tap(r, r * .4, 6), 5, .15, i))
        if i % 2: P.append(limb(M, 'gone', curve(Q[3], Q[3] + V3(a + .8, .1, ln * .35), R, .08, 3), tap(r * .55, r * .2, 4), 4, .1, i))
    return out(P + L.done(), 'fallen leaves and twigs', {'dir': (.4, -1, 1.1), 'zoom': .9})


def sprouts():
    """seedlings and creeping leaves a hand high"""
    M = Lz(); R = random.Random(22); L = Leaves(M, R); P = []
    for i in range(12):
        q = V3(i * GA, 0, .20 * math.sqrt(i)); h = R.uniform(.07, .30); t = q + Vector((R.uniform(-.04, .04), R.uniform(-.04, .04), h)); P.append(limb(M, 'lb', curve(q - Vector((0, 0, .03)), t, R, .06, 3), tap(.0035, .002, 4), 4, .05, i, False)); a0 = R.random() * TAU
        for k in range(R.choice((3, 4, 5, 6))): L.blade(q.lerp(t, 1 - k * .13), V3(a0 + k * GA, .35 - k * .08), h * .32 + .05, h * .085 + .014, ('lc', 'lb', 'lb', 'la')[k % 4], .45, 4, .25)
    for i in range(110):
        c = V3(R.random() * TAU, 0, math.sqrt(R.random()) * .78); s_ = .013 + .014 * R.random(); a = R.random() * TAU
        for k in range(3): L.blade(c + Vector((0, 0, .02 + s_ * .9)), V3(a + k * 2.094, .15), s_ * 1.7, s_ * .85, ('lb', 'la', 'lc')[i % 3], .25, 2, .2)
    return out(P + L.done(), 'seedlings', {'dir': (.4, -1, .9), 'zoom': .9})


def bush():
    M = Lz(); R = random.Random(8); L = Leaves(M, R); P = [limb(M, 'jbark', curve(Vector((0, 0, -.1)), V3(i * GA, .7, .75), R, .1, 4), tap(.022, .008, 5), 5, .1, i, False) for i in range(8)]
    for i in range(9): c = V3(i * GA, .55 + .1 * (i % 3), .42 + .05 * (i % 2)); L.crown(c, .34, 75, .15, .8, ('ld', 'la', 'lb', 'lb'), .9, 4)
    V, Fc = [], []
    for i in range(64):
        c = V3(i * GA, .15 + 1.1 * R.random(), .74 + R.random() * .10); b = len(V); r = .019
        for k in range(3):
            q = c + V3(k * 2.1, 0, .021) - Vector((0, 0, .02 * k)); b = len(V); V += [q + Vector(v) * r for v in ((1, 0, 0), (0, 1, 0), (-1, 0, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1))]; Fc += [(b + a, b + (a + 1) % 4, b + 4) for a in range(4)] + [(b + (a + 1) % 4, b + a, b + 5) for a in range(4)]
    o = C.mesh_obj('berries', V, Fc, M['berry'], True); C.uv_box(o, 1); return out(P + L.done() + [o], 'berry bush')


def reed():
    M = Lz(); R = random.Random(9); L = Leaves(M, R); P = []
    for i in range(70): r = math.sqrt(R.random()) * .42; a = R.random() * TAU; L.blade(V3(a, 0, r) - Vector((0, 0, .5)), Vector((R.uniform(-.16, .16), R.uniform(-.16, .16), 1)), R.uniform(1.5, 2.4), .016, R.choice(['reedl', 'reedl', 'lb', 'dry']), .06, 3, .3, V3(a, 0))
    for i in range(9): q = V3(i * GA, 0, .28 * R.random()); h = R.uniform(1.5, 1.95); P.append(pipe(M['reedl'], [(q.x, q.y, -.4), (q.x + .03, q.y, h + .2)], .006, 5)); P.append(at([turned(M['jbark'], [(.003, 0), (.021, .015), (.022, .17), (.003, .19)], 8)], q.x + .028, q.y, h - .05))
    return out(P + L.done(), 'reeds')


def ear(L, p, d, ln, w, mat, sag, R):
    """an elephant ear: heart shaped, lobed behind its stalk, the halves cupped along the rib, a wavy rim and a drip tip"""
    V, Fc, U = L.B.setdefault(mat, ([], [], [])); L.n = getattr(L, 'n', 0) + 1; I = (L.n % 61) * 2; d = d.normalized(); x = d.cross(Vector((0, 0, 1))).normalized(); n = x.cross(d); b = len(V); N, K = 11, 9; ph = R.random() * 9
    for i in range(N + 1):
        t = i / N; u = t * 1.24 - .24; c = p + d * ln * u - Vector((0, 0, 1)) * sag * ln * max(0, u) ** 1.9; ww = w * (math.sin(math.pi * min(1, (t + .02) / 1.02) ** .62) ** .8 * (1 - t ** 5 * .6) + .004)
        for k in range(K):
            v = k / (K - 1) * 2 - 1; U.append((I + .5 + v * .5, 1 - t)); notch = max(0, -u) * (1 - abs(v)) ** 2 * 2.6; edge = abs(v) ** 3; V.append(c + x * ww * v + d * ln * notch * .5 + n * (ww * (.30 * abs(v) - .16 * v * v) + edge * .035 * w * 3 * math.sin(t * 17 + ph + v * 2) + .012 * w * 3 * abs(math.sin(t * 15 - abs(v) * 5)) * (1 - edge)))
    for i in range(N):
        for k in range(K - 1): a = b + i * K + k; Fc.append((a, a + 1, a + K + 1, a + K))


def broad():
    M = Lz(); R = random.Random(10); L = Leaves(M, R); P = []
    for i in range(12):
        a = i * GA; h = R.uniform(.55, 1.55); s = V3(a, 0, .07); t = V3(a, 0, .28 + .34 * R.random()) + Vector((0, 0, h)); P.append(limb(M, 'lb', curve(s - Vector((0, 0, .1)), t, R, .06, 9, .06), tap(.026, .011, 10), 8, .02, i, False)); ear(L, t, V3(a + R.uniform(-.3, .3), -.30 + .35 * R.random()), R.uniform(.62, 1.0), R.uniform(.26, .38), ('lb', 'lc', 'la')[i % 3], R.uniform(.30, .55), R)
    return out(P + L.done(), 'elephant leaves')


def rocks(kind):
    def f():
        M = Lz(); R = random.Random(kind)
        if kind == 'rock': return out([at([boulder(M, 'jrock', (.95, .8, .85), 3, 4, .34, .6)], .1, 0, .15), at([boulder(M, 'jrock', (.48, .42, .4), 5, 3)], -.9, .4, .05), at([boulder(M, 'jrock', (.3, .34, .25), 8, 3)], .75, -.75, .04)], 'rock')
        if kind == 'boulder': return out([at([boulder(M, 'jrock', (1.9, 1.6, 1.9), 11, 5, .36, .65)], 0, 0, .4), at([boulder(M, 'jrock', (.7, .8, .6), 12, 4)], 1.7, .8, .1), at([boulder(M, 'jrock', (.5, .45, .4), 13, 3)], -1.7, -.7, .06)], 'boulder')
        if kind == 'loose': return out([at([boulder(M, 'jrock' if i % 3 else 'flint', (r, r * .85, r * .6), i + 20, 3)], *V3(i * GA, 0, .11 * math.sqrt(i))[:2], r * .1) for i, r in enumerate([.11, .08, .075, .09, .06, .07, .05, .055, .045])], 'loose stones')
        if kind == 'iron': return out([at([boulder(M, 'ironr', (1.0, .9, 1.15), 31, 4, .4, .7)], 0, 0, .2), at([boulder(M, 'jrock', (.62, .55, .5), 32, 4)], .95, .3, .08), at([boulder(M, 'ironr', (.42, .4, .36), 33, 3)], -.9, -.4, .05)], 'rust-streaked rock')
        P = [at([boulder(M, 'jrock', (.9, .85, .34), 41, 4)], 0, 0, .05)]
        for i in range(19):
            a = i * GA; r = .10 * math.sqrt(i) * 1.75; h = 1.55 * math.exp(-r * 1.6) * R.uniform(.7, 1.15) + .15; w = R.uniform(.10, .19); n = R.choice([5, 6]); d = Vector((math.cos(a) * r * .55, math.sin(a) * r * .55, 1)).normalized(); X = d.orthogonal().normalized(); Y = d.cross(X); V = []; c = V3(a, 0, r) - Vector((0, 0, .2)); sl = V3(R.random() * TAU, 0, .5)
            for z, k in ((0, 1), (h * .78, .82), (h, .0)):
                for q in range(n): an = q / n * TAU; p = X * math.cos(an) * w * k + Y * math.sin(an) * w * k; V.append(c + d * (z + .2 + (p.dot(sl) if z else 0)) + p)
            Fc = [(z * n + q, z * n + (q + 1) % n, (z + 1) * n + (q + 1) % n, (z + 1) * n + q) for z in (0, 1) for q in range(n)]; o = C.mesh_obj('shard', V, Fc, M['glass'], False); C.uv_box(o, 1); P.append(o)
        return out(P, 'obsidian')
    return f


def drift():
    M = Lz(); P = []; g = lambda Q, r, n, sd, k=.16: P.append(limb(M, 'gone', sp(Q, n), [float(q.x) for q in sp([(v, 0, 0) for v in r], n)], 14, k, sd))
    g([(-1.35, -.08, .10), (-.95, .06, .17), (-.4, .10, .19), (.1, -.02, .20), (.6, -.16, .17), (1.05, -.12, .21), (1.42, .02, .27)], [.075, .125, .135, .12, .10, .07, .03], 26, 1, .2)
    g([(.02, .02, .22), (.30, .20, .36), (.46, .42, .50), (.72, .58, .80)], [.062, .05, .035, .010], 16, 2); g([(.46, .42, .50), (.36, .62, .60), (.40, .80, .74)], [.026, .018, .005], 9, 7); g([(-.75, .1, .22), (-.92, -.16, .38), (-1.12, -.24, .62)], [.05, .034, .008], 11, 5)
    g([(-.85, .55, .05), (-.3, .44, .09), (.3, .50, .08), (.86, .70, .06)], [.035, .062, .05, .014], 18, 3); g([(-.5, -.52, .05), (.1, -.42, .075), (.6, -.50, .06), (1.0, -.66, .04)], [.018, .042, .034, .010], 15, 4)
    R = random.Random(12)
    for i in range(7): a = R.uniform(-1.2, 1.1); g([(a, R.uniform(-.75, .85), .02), (a + .16, R.uniform(-.7, .8), .035), (a + .34, R.uniform(-.75, .85), .015)], [.010, .014, .005], 6, 20 + i)
    return out(P, 'driftwood')


def ribs():
    """Bone Point: what is left of something bigger than any that live now"""
    M = Lz(); P = []; R = random.Random(13)
    for i in range(13): y = -5.2 + i * .86; z = .55 + .5 * math.sin(i / 12 * math.pi); o = boulder(M, 'bonem', (.34, .40, .36), i + 3, 3, .3); P += [move([o], (0, y, z)), move([limb(M, 'bonem', [(0, y, z), (0, y + .18, z + .55)], [.12, .05], 7, .1, i)], (0, 0, 0))]
    for i in range(9):
        y = -3.6 + i * .86; h = 2.5 * math.sin((i + 1.6) / 11.5 * math.pi) + .5
        for s in (1, -1):
            if (i, s) in ((3, 1), (6, -1)): continue
            P.append(limb(M, 'bonem', [(s * .25, y, .95), (s * h * .62, y + .1, .95 + h * .55), (s * h * .86, y + .16, h * .30), (s * h * .62, y + .3, -.35)], [.13, .12, .095, .05], 8, .08, i))
    P += [at([boulder(M, 'bonem', (.92, 1.25, .82), 77, 5, .16, .4, -.75)], 0, -6.55, .80), at([boulder(M, 'bonem', (.60, 1.35, .46), 79, 5, .14, .4, -.42)], 0, -8.0, .52), move([limb(M, 'bonem', [(.62, -6.5, .02), (.52, -7.6, -.06), (.26, -8.9, -.04), (0, -9.15, -.02), (-.26, -8.9, -.04), (-.52, -7.6, -.06), (-.62, -6.5, .02)], [.10, .13, .11, .10, .11, .13, .10], 9, .1, 5)], (0, 0, 0))]
    for s in (1, -1):
        P.append(move([boulder(M, 'charred', (.26, .32, .26), 78, 3, .1)], (s * .70, -6.9, 1.10)))
        for k in range(8): P.append(limb(M, 'bonem', [(s * (.52 - k * k * .006), -7.45 - k * .19, .36), (s * (.54 - k * k * .006), -7.47 - k * .19, .16), (s * (.51 - k * k * .006), -7.41 - k * .19, -.02)], [.07, .05, .01], 6, .05, k))
    return out(P, 'the bones on the point', {'dir': (1, -.7, .3), 'zoom': 1.})


# ---- the house
def pole(M, a, b, r, m='pole', seed=1, n=5): a, b = Vector(a), Vector(b); return limb(M, m, [a.lerp(b, i / (n - 1)) + Vector((noise.noise(Vector((i, seed, 1))), noise.noise(Vector((i, seed, 5))), 0)) * r * .3 for i in range(n)], [r * (1 + .1 * noise.noise(Vector((i * 1.3, seed, 9)))) for i in range(n)], 9, .10, seed)
def lash(M, c, ax, r, w=.07, n=5):
    """cord wound round a joint"""
    ax = Vector(ax).normalized(); X = ax.orthogonal().normalized(); Y = ax.cross(X); c = Vector(c); return pipe(M['rope'], [tuple(c + ax * (-w / 2 + w * i / (n * 8)) + (X * math.cos(i / 8 * TAU) + Y * math.sin(i / 8 * TAU)) * r) for i in range(n * 8 + 1)], .0065, 5)


def floor():
    M = Lz(); R = random.Random(1); P = []
    for x in (-1.36, 0, 1.36):
        P.append(pole(M, (x, -1.47, -.17), (x, 1.47, -.17), .075, seed=int(x * 9) + 40))
        for y in (-1.36, 1.36): P.append(pole(M, (x, y, -3.4), (x, y, -.10), .095, seed=int(x * 7 + y * 3) + 60)); P.append(at([boulder(M, 'jrock', (.2, .2, .12), int(x * 5 + y) + 70, 3)], x, y, -.30))
    for i in range(20): y = -1.425 + i * .15; P.append(at([RX(box(M['hewn'], 0, 0, 0, 2.98 - R.random() * .03, .142, .055, .012), R.uniform(-.012, .012))], 0, y, -.03 - R.random() * .006))
    return out(P, 'foundation', {'dir': (.8, -1, .5), 'zoom': .8})


def stakes(M, x0, x1, z0, z1, seed, y=0): R = random.Random(seed); o = []; x = x0; [None for _ in ()]; n = max(1, round((x1 - x0) / .135)); s = (x1 - x0) / n; return [pole(M, (x0 + (i + .5) * s, y, z0), (x0 + (i + .5) * s + R.uniform(-.008, .008), y, z1), s * .54, seed=seed + i, n=4) for i in range(n)]
def frame(M):
    P = [pole(M, (x, 0, 0), (x, 0, 2.8), .088, seed=int(x) + 90) for x in (-1.42, 1.42)] + [pole(M, (-1.5, -.09, z), (1.5, -.09, z), .05, seed=int(z * 3) + 95) for z in (.42, 2.45)]
    for x in (-1.42, 1.42): P += [lash(M, (x, -.045, z), (.3, 0, 1), .125) for z in (.42, 2.45)]
    return P
def wall(): M = Lz(); return out(frame(M) + stakes(M, -1.34, 1.34, .02, 2.78, 100), 'wall', {'dir': (.5, -1, .2), 'zoom': .9})
def window():
    M = Lz(); P = frame(M) + stakes(M, -1.34, -.55, .02, 2.78, 120) + stakes(M, .55, 1.34, .02, 2.78, 130) + stakes(M, -.55, .55, .02, 1.02, 140) + stakes(M, -.55, .55, 2.12, 2.78, 150) + [pole(M, (-.68, -.05, z), (.68, -.05, z), .055, seed=int(z * 9)) for z in (1.04, 2.10)]
    sh = [turned_ for turned_ in stakes(M, -.52, .52, -1.02, 0, 160)] + [pole(M, (-.5, -.05, z), (.5, -.05, z), .03, seed=int(-z * 9)) for z in (-.2, -.82)]; sh = move([RX(o, -.95) for o in sh], (0, -.10, 2.10)); return out(P + sh + [pole(M, (.45, -.08, 1.1), (.45, -.86, 1.62), .02, seed=3)], 'wall with a window', {'dir': (.5, -1, .2), 'zoom': .9})
def doorway(): M = Lz(); return out(frame(M)[:2] + frame(M)[3:4] + [pole(M, (a, -.09, .42), (b, -.09, .42), .05, seed=5 + int(a)) for a, b in ((-1.5, -.6), (.6, 1.5))] + stakes(M, -1.34, -.64, .02, 2.78, 170) + stakes(M, .64, 1.34, .02, 2.78, 180) + stakes(M, -.64, .64, 2.16, 2.78, 190) + [pole(M, (x, 0, 0), (x, 0, 2.2), .07, seed=int(x * 9) + 9) for x in (-.68, .68)] + [pole(M, (-.8, -.02, 2.13), (.8, -.02, 2.13), .07, seed=77)] + [lash(M, (x, -.045, z), (.3, 0, 1), .125) for x in (-1.42, 1.42) for z in (.42, 2.45)], 'doorway', {'dir': (.5, -1, .2), 'zoom': .9})
def door():
    """hinged on its left edge at the origin"""
    M = Lz(); P = move(stakes(M, .02, 1.22, .05, 2.04, 200), (0, 0, 0)); P += [pole(M, (.03, -.075, z), (1.20, -.075, z), .036, seed=int(z * 7)) for z in (.4, 1.05, 1.7)] + [pole(M, (.08, -.075, .45), (1.15, -.075, 1.66), .03, seed=9)] + [lash(M, (.02, 0, z), (0, 0, 1), .09, .09) for z in (.4, 1.7)] + [pipe(M['rope'], [(1.08, -.09, 1.18), (1.08, -.17, 1.1), (1.08, -.09, 1.0)], .012, 6)]; return out(P, 'door', {'dir': (.5, -1, .2), 'zoom': .9})
def roof():
    M = Lz(); R = random.Random(14); P = [pole(M, (x, -1.5, -.20), (x, 1.5, -.20), .062, seed=int(x * 5) + 220) for x in (-1.36, -.45, .45, 1.36)] + [pole(M, (-1.49, -1.42 + i * .149, -.105), (1.49, -1.42 + i * .149, -.105), .070, seed=i + 230, n=4) for i in range(20)]; L = Leaves(M, R)   # poles close enough to walk on, thatch hanging at the edges
    for s in range(4):
        for i in range(46): t = -1.5 + 3 * (i + R.random()) / 46; a = s * math.pi / 2; p = Vector((math.cos(a) * 1.44 - math.sin(a) * t, math.sin(a) * 1.44 + math.cos(a) * t, -.02 - .05 * R.random())); L.blade(p, V3(a + R.uniform(-.2, .2), -.75 - .3 * R.random()), R.uniform(.32, .52), .035, R.choice(['dry', 'dry', 'thatch', 'lc']), .3, 3, .1)
    for i in range(330): L.blade(Vector((R.uniform(-1.42, 1.42), R.uniform(-1.4, 1.4), -.028)), V3(R.gauss(-math.pi / 2, .35), .02), R.uniform(.35, .6), .03, R.choice(['dry', 'dry', 'thatch']), .06, 2, .05)
    return out(P + L.done(), 'roof', {'dir': (.8, -1, .7), 'zoom': .85})
def ramp():
    """steps up from the low edge at +Y (his way in, +z the game's back) to the top at -Y"""
    M = Lz(); P = [];
    for x in (-1.1, 1.1): P.append(pole(M, (x, 1.5, -.08), (x, -1.5, 2.72), .085, seed=int(x * 3) + 260)); P.append(pole(M, (x, -1.3, 0), (x, -1.3, 2.45), .07, seed=int(x * 3) + 265)); P.append(pole(M, (x * 1.06, 1.35, .95), (x * 1.06, -1.4, 3.52), .035, seed=int(x) + 270)); P += [pole(M, (x * 1.05, y, z), (x * 1.05, y, z + .95), .03, seed=int(y * 9)) for y, z in ((1.3, .08), (0, 1.30), (-1.35, 2.55))]
    for i in range(13): y = 1.5 - 3 * (i + .5) / 13; P.append(at([box(M['hewn'], 0, 0, 0, 2.25, .27, .05, .012)], 0, y, 2.8 * (i + 1) / 13 - .03))
    return out(P, 'steps', {'dir': (1, .8, .4), 'zoom': .9})
def fence():
    M = Lz(); R = random.Random(15); P = []
    for i in range(13):
        x = -1.4 + i * .233; h = R.uniform(1.55, 1.95); ln = -.55 - .1 * R.random(); a = Vector((x, .45, -.3)); b = Vector((x + R.uniform(-.05, .05), ln, h)); d = (b - a).normalized(); P.append(limb(M, 'pole', [a, a.lerp(b, .5), b - d * .28, b], [.068, .063, .058, .004], 8, .1, i))
    return out(P + [pole(M, (-1.5, -.02, .62), (1.5, -.02, .62), .05, seed=4), pole(M, (-1.45, .30, 0), (-1.45, -.30, .85), .05, seed=6), pole(M, (1.45, .30, 0), (1.45, -.30, .85), .05, seed=8)] + [lash(M, (-1.2 + i * .6, -.04, .62), (1, 0, 0), .11) for i in range(5)], 'stake wall', {'dir': (.7, -1, .3), 'zoom': .95})
def fire():
    M = Lz(); P = [at([boulder(M, 'jrock', (.15 + .03 * (i % 3), .13, .13), i + 50, 3)], *V3(i / 11 * TAU, 0, .55)[:2], .03) for i in range(11)]
    for i in range(7): a = i * GA; P.append(limb(M, 'charred' if i % 2 else 'pole', [tuple(V3(a, 0, .42) + Vector((0, 0, .04))), tuple(V3(a, 0, .16) + Vector((0, 0, .26))), tuple(V3(a, 0, -.04) + Vector((0, 0, .44)))], [.055, .05, .04], 8, .12, i))
    P.append(at([boulder(M, 'charred', (.42, .42, .09), 66, 4, .4)], 0, 0, .02)); P += [at([boulder(M, 'ember', (.022 + .016 * (i % 4), .020 + .012 * (i % 3), .018 + .008 * (i % 2)), i + 80, 2, .5)], *V3(i * GA, 0, .036 * i ** .5 * 1.5)[:2], .085 + .012 * (i % 3)) for i in range(38)]
    P += [pole(M, (x, 0, -.05), (x, 0, .98), .028, seed=int(x * 9)) for x in (-.68, .68)] + [pole(M, (-.8, 0, .99), (.8, 0, .99), .02, seed=5)]; return out(P, 'campfire, with a spit', {'dir': (.7, -1, .6), 'zoom': .9})
def quilt(M, m, w, d, h, seed, puff=.05):
    V, Fc = [], []; n, k = 22, 30
    for j in range(k + 1):
        for i in range(n + 1): u, v = i / n * 2 - 1, j / k * 2 - 1; e = (1 - abs(u) ** 5) * (1 - abs(v) ** 7); V.append((u * w / 2 * (1 + .04 * noise.noise(Vector((v * 3, seed, 1)))), v * d / 2 * (1 + .03 * noise.noise(Vector((u * 3, seed, 7)))), h * e ** .4 + puff * noise.noise(Vector((u * 2.2, v * 3.1, seed))) * e))
    for j in range(k):
        for i in range(n): a = j * (n + 1) + i; Fc.append((a, a + 1, a + n + 2, a + n + 1))
    return skin(M, m, V, Fc, .9, True)
def bed():
    M = Lz(); R = random.Random(16); L = Leaves(M, R); P = [quilt(M, 'fur', 1.15, 2.05, .11, 3), move([quilt(M, 'hidel', 1.05, 1.25, .07, 5, .035)], (0, -.32, .085)), move([limb(M, 'hidel', [(-.45, 0, 0), (-.2, .01, .01), (.15, 0, .01), (.45, 0, 0)], [.07, .115, .115, .07], 12, .1, 3)], (0, .82, .17))]
    for i in range(150): a = R.random() * TAU; q = Vector((math.copysign(.55, math.cos(a)) if R.random() < .6 else .55 * math.cos(a) * 1.3, R.uniform(-1.05, 1.05), .03)); L.blade(q, V3(a, .12), .24, .012, 'dry', .3, 2)
    return out(P + L.done(), 'bedroll of hides', {'dir': (.8, -1, .7), 'zoom': .85})
def chest():
    M = Lz(); P = []
    for i in range(5): z = .09 + i * .115; P += [at([box(M['hewn'], 0, 0, 0, 1.05, .05, .11, .012)], 0, y, z) for y in (-.31, .31)] + [at([box(M['hewn'], 0, 0, 0, .05, .60, .11, .012)], x, 0, z) for x in (-.50, .50)]
    P.append(at([box(M['hewn'], 0, 0, 0, 1.0, .62, .05, .01)], 0, 0, .05)); P += [at([RX(box(M['hewn'], 0, 0, 0, 1.1, .148, .05, .012), a)], 0, y, .665 + .045 * math.cos(y * 4)) for y, a in ((-.29, .2), (-.145, .1), (0, 0), (.145, -.1), (.29, -.2))]
    for x in (-.36, .36): P += [pipe(M['fur'], [(x, -.345, .02), (x, -.35, .62), (x, -.30, .72), (x, 0, .765), (x, .30, .72), (x, .35, .62), (x, .345, .02)], .022, 6), at([boulder(M, 'bonem', (.035, .02, .035), 5, 2)], x, -.37, .52)]
    return out(P, 'storage chest', {'dir': (.7, -1, .5), 'zoom': .9})
def bench():
    M = Lz(); P = [at([box(M['hewn'], 0, 0, 0, 1.9, .20, .09, .016)], 0, y, .90) for y in (-.22, 0, .22)] + [pole(M, (x, y, 0), (x * .95, y * .8, .87), .06, seed=int(x * 9 + y * 5)) for x in (-.8, .8) for y in (-.28, .28)] + [pole(M, (-.82, 0, .28), (.82, 0, .28), .04, seed=4)] + [lash(M, (x, y * 1, .28), (0, 0, 1), .07) for x in (-.79, .79) for y in (-.0,)]
    P.append(at([boulder(M, 'jrock', (.24, .20, .20), 9, 4, .2, .3)], -.55, .02, .99))
    T = move([RZ(RX(o, math.pi / 2), 1.1) for o in stoneaxe_parts(M, 'smith')], (.25, .05, 1.0)); P += T; P += [at([boulder(M, 'ironr', (.07, .06, .06), i, 2)], .62 + .09 * (i % 3), -.12 + .11 * (i // 3), .97) for i in range(6)] + [move([limb(M, 'hidel', [(-.16, 0, 0), (0, .01, 0), (.16, 0, 0)], [.05, .062, .05], 10, .1, 3)], (-.05, .2, 1.0))]
    return out(P, 'workbench', {'dir': (.7, -1, .5), 'zoom': .9})


# ---- in his hands: the grip at the origin, the length up +Z
def head(M, m, pts, th, chip=.35, seed=1):
    """a knapped or forged head: an outline thinned to its edges, its faces flaked"""
    n = len(pts); cx = sum(p[0] for p in pts) / n; cz = sum(p[1] for p in pts) / n; V, Fc = [], []
    for k, (s, t) in enumerate(((1, .10), (.72, .62), (.38, .95), (0.02, 1.))):
        for sd in (1, -1):
            for i, (x, z) in enumerate(pts): V.append((cx + (x - cx) * s, sd * th * t * (1 + chip * noise.noise(Vector((x * 40 + seed, z * 40, k * 3 + sd)))), cz + (z - cz) * s))
    for k in range(3):
        for sd in (0, 1):
            for i in range(n): a, b = (k * 2 + sd) * n, ((k + 1) * 2 + sd) * n; q = (a + i, a + (i + 1) % n, b + (i + 1) % n, b + i); Fc.append(q if sd else q[::-1])
    for i in range(n): Fc.append((i, n + i, n + (i + 1) % n, (i + 1) % n))
    o = C.mesh_obj('head', V, Fc, M[m], False); C.uv_box(o, 3); import bmesh; b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); return o
def haft(M, z0, z1, r, bow=.0, seed=1): return limb(M, 'pole', [(bow * math.sin((i / 7) * math.pi), 0, lerp(z0, z1, i / 7)) for i in range(8)], [r * (1.15 if i == 0 else 1) for i in range(8)], 10, .07, seed)
def wrap(M, z, r, w=.09, n=8, ax=(0, 0, 1)): return pipe(M['rope'], [(r * math.cos(i / 8 * TAU), r * math.sin(i / 8 * TAU), z - w / 2 + w * i / (n * 8)) for i in range(n * 8 + 1)], .0042, 5)
def cross(M, z, r, w): return [pipe(M['rope'], [(-r * s, -r, z - w), (r * s, -r * 1.2, z + w), (r * s, r, z + w), (-r * s, r * 1.2, z - w), (-r * s, -r, z - w)], .005, 5) for s in (1, -1)]
AX = [(-.03, .045), (.05, .055), (.13, .095), (.155, .02), (.145, -.06), (.05, -.035), (-.03, -.035), (-.06, .005)]
def stoneaxe_parts(M, m='flint'): h = head(M, m, [(x, .52 + z) for x, z in AX], .026 if m == 'flint' else .017, .35 if m == 'flint' else .1); return [haft(M, -.10, .60, .0155, .012), h, wrap(M, .46, .021, .05, 6), *cross(M, .52, .027, .038), wrap(M, 0, .018, .15, 14)]
hand = lambda P, d, z=.9: out(P, d, {'dir': (.35, -1, .15), 'zoom': z})
def stoneaxe(): return hand(stoneaxe_parts(Lz()), 'stone axe')
def ironaxe(): return hand(stoneaxe_parts(Lz(), 'smith'), 'iron axe')
def pick(m):
    def f():
        M = Lz(); P = [haft(M, -.10, .60, .016, .01), wrap(M, 0, .0185, .15, 14), *cross(M, .54, .03, .035)]
        P += [limb(M, m, [(-.20, 0, .47), (-.11, 0, .535), (0, 0, .555), (.12, 0, .53), (.235, 0, .45)], [.004, .02, .028, .021, .003], 7 if m == 'flint' else 10, .12 if m == 'flint' else .03, 3)]; return hand(P, 'pick')
    return f
def spear(m):
    def f(): M = Lz(); return hand([haft(M, -.85, 1.02, .0155, .008), head(M, m, [(0, 1.30), (.030, 1.20), (.038, 1.10), (.018, .99), (-.018, .99), (-.038, 1.10), (-.030, 1.20)], .012, .3 if m == 'flint' else .05), wrap(M, .99, .021, .09, 11), wrap(M, 0, .018, .22, 18)] + [limb(M, 'dry', [(.015, .01 * i, .93), (.05 + .01 * i, .02 * i, .84), (.055, .03 * i, .74)], [.004, .012, .002], 5, .1, i) for i in (-1, 0, 1)], 'spear')
    return f
def club(): M = Lz(); return hand([limb(M, 'jbark', [(0, 0, -.12), (.004, 0, .1), (0, .003, .3), (.006, 0, .46), (.004, 0, .58), (0, 0, .67)], [.017, .017, .022, .042, .062, .034], 13, .22, 4), wrap(M, 0, .021, .18, 15)] + [move([boulder(M, 'jbark', (.028, .028, .028), i, 2)], tuple(V3(i * GA, 0, .052) + Vector((0, 0, .46 + .03 * i)))) for i in range(6)], 'knotted club')
def torch(): M = Lz(); return hand([haft(M, -.16, .46, .0155), wrap(M, .40, .030, .13, 9), wrap(M, .41, .038, .10, 7), move([boulder(M, 'charred', (.035, .035, .05), 3, 3)], (0, 0, .47)), move([boulder(M, 'ember', (.022, .022, .03), 4, 2)], (0, 0, .50))], 'torch')
def np_x(Q, z): q = min(Q, key=lambda p: abs(p[2] - z)); return q[0]
def bow(big):
    def f():
        M = Lz(); h = .78 if big else .62; Q = [(-.02 - .20 * (abs(t) ** 1.7) + (.10 * max(0, abs(t) - .82) / .18 * (1 if big else .4)), 0, t * h) for t in [i / 10 - 1 for i in range(21)]]; Q = [(x + .02, y, z) for x, y, z in Q]   # its back to +X; the string is drawn in the game
        return hand([limb(M, 'bonem' if big else 'pole', Q, [.006 + .011 * (1 - abs(i / 10 - 1) ** 1.6) for i in range(21)], 9, .04, 2), wrap(M, 0, .021, .13, 14), *[move([wrap(M, z, .0165, .04, 5)], (np_x(Q, z), 0, 0)) for z in (h * .5, -h * .5, h * .93, -h * .93)]], 'horn bow' if big else 'hunting bow')
    return f
def arrow():
    M = Lz(); L = Leaves(M, random.Random(1)); [L.blade(Vector((0, 0, -.32)), V3(a, 1.45), .10, .014, 'dry', 0, 2, 0, V3(a + 1.57, 0)) for a in (0, 2.1, 4.2)]; return hand([limb(M, 'pole', [(0, 0, -.36), (0, 0, 0), (0, 0, .34)], [.0042] * 3, 6, .02, 1), head(M, 'flint', [(0, .39), (.011, .35), (.005, .325), (-.005, .325), (-.011, .35)], .004)] + L.done(), 'arrow')
def saddle(R0, ln, big):
    """laid over a back of radius R0: hides, a wooden seat, a girth, stirrups. The rider's seat is z = 0"""
    def f():
        M = Lz(); P = []; n, k = 26, 14
        for lay, (sc, dr, m, th) in enumerate(((1.0, 1.25, 'hidel', .0), (.82, 1.05, 'fur', .02))):
            V, Fc = [], []
            for j in range(k + 1):
                for i in range(n + 1): v = j / k * 2 - 1; a = (i / n * 2 - 1) * dr; r = R0 + .012 + th + .010 * noise.noise(Vector((a * 3, v * 3, lay))); V.append((math.sin(a) * r, v * ln / 2 * sc * (1 + .05 * noise.noise(Vector((a * 2, v, lay + 4)))), math.cos(a) * r - R0 - .10))
            for j in range(k):
                for i in range(n): q = j * (n + 1) + i; Fc.append((q, q + 1, q + n + 2, q + n + 1))
            o = skin(M, m, V, Fc, .9, True); C.solidify(o, .012); P.append(C.apply_mods(o))
        P.append(move([quilt(M, 'fur', .40, .52, .075, 4, .01)], (0, 0, -.075)))
        for y, h in ((-.30, .16), (.31, .20)): P.append(limb(M, 'pole', [(-.21, y, -.10), (-.12, y, h * .55 - .02), (0, y, h - .02), (.12, y, h * .55 - .02), (.21, y, -.10)], [.026, .03, .034, .03, .026], 9, .08, 3))   # the horn in front, the cantle behind
        for y in (-.16, .20): P.append(pipe(M['fur'], [(math.sin(a) * (R0 + .02), y, math.cos(a) * (R0 + .02) - R0 - .10) for a in [math.pi * (i / 40 - 1) + math.pi * i / 40 for i in range(41)]], .02, 7))
        for s in (1, -1): P += [pipe(M['fur'], [(s * .20, -.02, -.06), (s * (min(R0, .5) + .04), -.03, -.32), (s * (min(R0, .5) + .05), -.03, -.70)], .012, 6), pipe(M['pole'], [(s * (min(R0, .5) + .05), -.10, -.80), (s * (min(R0, .5) + .05), -.09, -.72), (s * (min(R0, .5) + .05), .04, -.72), (s * (min(R0, .5) + .05), .05, -.80), (s * (min(R0, .5) + .05), -.10, -.80)], .012, 7)]
        if big: P += [move([limb(M, 'hidel', [(-.3, 0, 0), (0, .01, .01), (.3, 0, 0)], [.09, .13, .09], 12, .1, 3)], (0, .62, .0))] + [move([boulder(M, 'fur', (.17, .24, .22), 5 + s, 4, .15, .2)], (s * (R0 * .92), .42, -.42)) for s in (1, -1)]
        return out(P, 'saddle', {'dir': (.9, -.7, .5), 'zoom': .9})
    return f


ALL = dict(sv_kapok=kapok, sv_tree=lambda: out(jtree(1, 13.5, .30, ('ld', 'la', 'lb', 'lc')), 'jungle tree'), sv_tree_b=lambda: out(jtree(3, 11, .36, ('la', 'lb', 'lb', 'lc'), 'jpale', 3), 'spreading tree'), sv_treefern=treefern, sv_palm=palm, sv_dead=dead, sv_fern=fern, sv_bush=bush, sv_reed=reed, sv_broad=broad, sv_litter=litter, sv_sprouts=sprouts, sv_rock=rocks('rock'), sv_boulder=rocks('boulder'), sv_loose=rocks('loose'), sv_iron=rocks('iron'), sv_obsidian=rocks('obsidian'), sv_drift=drift, sv_ribs=ribs,
           sv_floor=floor, sv_wall=wall, sv_window=window, sv_doorway=doorway, sv_door=door, sv_roof=roof, sv_ramp=ramp, sv_fence=fence, sv_fire=fire, sv_bed=bed, sv_chest=chest, sv_bench=bench, sv_saddle_s=saddle(.24, .70, 0), sv_saddle_l=saddle(.62, 1.15, 1), sv_saddle_x=saddle(.80, 1.4, 1),
           hw_stoneaxe=stoneaxe, hw_ironaxe=ironaxe, hw_stonepick=pick('flint'), hw_ironpick=pick('smith'), hw_flintspear=spear('flint'), hw_ironspear=spear('smith'), hw_club=club, hw_torch=torch, hw_bow=bow(0), hw_longbow=bow(1), hw_arrow=arrow)
if __name__ == '__main__': F.run_all(ALL) if hasattr(F, 'run_all') else C.run(ALL)
