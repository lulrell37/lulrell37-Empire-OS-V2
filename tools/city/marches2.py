"""The wider Marches (src/marchesPlan.js places these; 2026-12-24): the Weeping Fen in the west, the White Reach in the north, the Cinder Waste in the
east, and the Ossuary under the Ashen Abbey. Same stone, same hand as marches.py; our own designs.
    .tools/blender.sh -b -t 4 --python tools/city/marches2.py -- [all | mr_stilt mr_plank ...]
Fronts face -Y (the game's +Z), origin on the ground in the middle.
"""
import os, sys, math, random
import bpy
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import marches as M1
from marches import (F, C, K, at, move, box, turned, pipe, RX, RY, RZ, TAU, Vector, Matrix, mesh, flat, glow, done, noise, Lz, skin, stones, courses, ragged,
                     arc, fallen, boulder, limb, bent, tree, beam, flames, drumtower)

F.Lazy.MAKE.update({
    'wet': lambda: C.pbr('mr_wet_wood', asset='Wood049', tint=(.062, .060, .046), mix=.9, rough=.62, rough_tex=False, normal=1.5),
    'thatch': lambda: C.pbr('mr_reed_thatch', asset='ThatchedRoof001A', tint=(.17, .145, .085), mix=.72, rough=1., normal=1.6),
    'reed': lambda: flat('mr_reed', (.20, .19, .075), .85), 'reedh': lambda: flat('mr_reed_head', (.085, .045, .022), .95), 'net': lambda: flat('mr_net', (.12, .11, .08), .95),
    'algae': lambda: C.pbr('mr_wet_stone', asset='Rock030', tint=(.105, .125, .075), mix=.8, rough_bias=.12, normal=1.4),
    'snow': lambda: C.pbr('mr_snow', asset='Rock030', tint=(.80, .84, .90), mix=.97, rough=.85, rough_tex=False, normal=.35),
    'ice': lambda: flat('mr_ice', (.36, .55, .63), .09), 'log': lambda: C.pbr('mr_log', asset='Wood066', tint=(.10, .070, .046), mix=.85, rough=.9, rough_tex=False, normal=1.5),
    'pelt': lambda: C.pbr('mr_pelt', asset='Fabric048', tint=(.10, .080, .062), mix=.9, rough=1., normal=1.5),
    'brickb': lambda: C.pbr('mr_burnt_brick', asset='Bricks101', tint=(.115, .062, .045), mix=.75, rough=.92, rough_tex=False, normal=1.5),
    'slag': lambda: C.pbr('mr_slag', asset='Rock030', tint=(.045, .040, .042), mix=.9, rough=.42, rough_tex=False, normal=1.8),
    'boiler': lambda: C.pbr('mr_boiler_plate', asset='Metal032', tint=(.060, .046, .040), mix=.85, rough=.62, metal=.7, normal=1.3),
    'molten': lambda: glow('mr_coal', (.5, .12, .02), (1., .3, .05), 2.2), 'bone': lambda: C.pbr('mr_bone', asset='Rock030', tint=(.46, .40, .29), mix=.9, rough=.75, rough_tex=False, normal=.6),
    'dark': lambda: flat('mr_dark', (.006, .006, .007), 1.),
})


def drift(M, sx, sy, h, seed=1, n=26, k=10):
    """a pad of lying snow: a soft low mound with a wandering edge"""
    V, Fc = [(0, 0, h)], []
    for j in range(1, k + 1):
        t = j / k
        for i in range(n):
            a = TAU * i / n; e = 1 + .22 * noise.noise(Vector((math.cos(a) * 1.4 + seed, math.sin(a) * 1.4, seed))); V.append((math.cos(a) * sx * t * e, math.sin(a) * sy * t * e, h * (1 - t * t) ** .75 * (1 + .25 * noise.noise(Vector((math.cos(a) * t * 2, math.sin(a) * t * 2, seed * 3)))) - .05 * (t > .95)))
    for i in range(n): Fc.append((0, 1 + i, 1 + (i + 1) % n))
    for j in range(k - 1):
        for i in range(n): a, b = 1 + j * n + i, 1 + j * n + (i + 1) % n; Fc.append((a, a + n, b + n, b))
    return skin(M, 'snow', V, Fc, .5, True)


def snowcap(M, pts, th=.2, seed=1):
    """snow lying on a flat or sloping quad (four corners, seen from above, anticlockwise), rounded at its edges and heavier low down"""
    A, B, Cc, D = [Vector(p) for p in pts]; N = (B - A).cross(D - A).normalized(); nu, nv = max(4, int((B - A).length / .35)), max(4, int((D - A).length / .35)); V, Fc = [], []
    for j in range(nv + 1):
        for i in range(nu + 1):
            u, v = i / nu, j / nv; e = min(u, 1 - u) * nu / 2.2; g = min(v, 1 - v) * nv / 2.2; r = math.sqrt(max(0, 1 - max(0, 1 - e) ** 2)) * math.sqrt(max(0, 1 - max(0, 1 - g) ** 2)); p = A.lerp(B, u).lerp(D.lerp(Cc, u), v); V.append(p + N * (th * r * (.8 + .5 * noise.noise(p * 1.3 + Vector((seed * 3, 0, 0)))) - .015))
    for j in range(nv):
        for i in range(nu): a = j * (nu + 1) + i; Fc.append((a, a + 1, a + nu + 2, a + nu + 1))
    return skin(M, 'snow', V, Fc, .5, True)


def icicles(M, p, q, n, seed=1, L=.45):
    R = random.Random(seed); p, q = Vector(p), Vector(q); P = []
    for i in range(n): a = p.lerp(q, (i + R.random()) / n); l = L * (.3 + R.random() * .9); P.append(turned(M, 'ice', [(0, -l), (.007, -l * .8), (.018, -l * .4), (.034, 0), (0, .02)], tuple(a), None, 7))
    return P


def planks(M, m, x0, x1, y0, y1, z, w=.24, seed=1, gap=.06, miss=0.):
    """boards laid along X, their ends uneven, some gone"""
    R = random.Random(seed); P, y = [], y0
    while y < y1 - .05:
        q = w * (.8 + .4 * R.random())
        if R.random() >= miss: P.append(at(box(M, m, (x1 - x0 + R.gauss(0, .07), q - gap * R.random(), .055), (0, 0, 0), .010, 1), ((x0 + x1) / 2 + R.gauss(0, .03), y + q / 2, z + R.gauss(0, .008)), RZ(R.gauss(0, .9)) @ RX(R.gauss(0, 1.1))))
        y += q
    return P


# ---------------------------------------------------------------- the Weeping Fen
def reeds(M, n=60, r=.9, h=1.7, seed=1):
    R = random.Random(seed); V, Fc, Vh = [], [], []
    for k in range(n):
        a, q = R.random() * TAU, math.sqrt(R.random()) * r; x, y = math.cos(a) * q, math.sin(a) * q; H = h * (.6 + .5 * R.random()); b = R.random() * TAU; l = .10 + .3 * R.random(); w = .010 + .008 * R.random(); f = R.random() * TAU; cx, cy = math.cos(f) * w, math.sin(f) * w; i0 = len(V)
        for t, g in ((0, 1), (.35, 1), (.7, .75), (1, .08)): px, py, pz = x + math.cos(b) * l * t * t, y + math.sin(b) * l * t * t, H * t * (1 - .1 * t) - .15; V += [(px - cx * g, py - cy * g, pz), (px + cx * g, py + cy * g, pz)]
        for i in range(3): j = i0 + i * 2; Fc += [(j, j + 1, j + 3, j + 2), (j + 2, j + 3, j + 1, j)]
        if k % 5 == 0: Vh.append((x + math.cos(b) * l * .8, y + math.sin(b) * l * .8, H * .84 - .15))
    return [skin(M, 'reed', V, Fc, 1)] + [turned(M, 'reedh', [(0, 0), (.022, .02), (.026, .12), (.020, .20), (.005, .22), (.003, .32), (0, .33)], p, None, 7) for p in Vh]


def mr_reeds(): M = Lz(); return done(reeds(M, 110, 1.15, 1.9, 3), 'a stand of reeds', dir=(-.4, -1, .2))


def mr_plank():
    """four metres of causeway: boards on crossbeams on piles driven in the mud, a rail down one side, half gone. Runs along Y"""
    M = Lz(); P = []; R = random.Random(2); P += planks(M, 'wet', -1.05, 1.05, -2.02, 2.02, .33, .27, 4, .05, .05)
    for y in (-1.5, .1, 1.6):
        P.append(beam(M, (-1.25, y, .20), (1.25, y + .05, .21), .17, 'wet'))
        for s in (-1, 1): P.append(limb(M, 'wet', [(s * 1.05 + R.gauss(0, .04), y, -1.6), (s * 1.08, y, -.4), (s * 1.12, y + .02, .42 + .10 * R.random() + (.66 if s < 0 and y != .1 else 0))], [.10, .095, .085], 9, .08, 3))
    P += [beam(M, (-.7, -2.0, .27), (-.7, 2.0, .27), .11, 'wet'), beam(M, (.7, -2.0, .27), (.7, 2.0, .27), .11, 'wet'), pipe(M, 'net', [(-1.12, -1.5, .98), (-1.13, -.7, .80), (-1.12, .3, .76), (-1.12, 1.6, 1.0)], .018, True)]
    return done(P, 'a length of causeway', dir=(-.9, -1, .5))


def mr_stilt():
    """a fen house on legs: a deck a metre and a half up with a ladder to it, wattle walls, a deep reed roof, a lamp left burning, nets out to dry"""
    M, P = Lz(), []; R = random.Random(6); W, D, z = 5.2, 4.4, 1.55
    for x in (-3.0, -1.0, 1.0, 3.0):
        for y in (-3.3, -1.1, 1.1, 2.6): P.append(limb(M, 'wet', [(x + R.gauss(0, .12), y + R.gauss(0, .1), -1.3), (x, y, .3), (x, y, z + (.02 if abs(x) < 2 or y > -3 else 1.0))], [.14, .125, .11], 9, .10, x + y))
    for y in (-3.3, -1.1, 1.1, 2.6): P.append(beam(M, (-3.3, y, z - .14), (3.3, y, z - .12), .20, 'wet'))
    P += planks(M, 'wet', -3.25, 3.25, -3.55, 2.8, z, .26, 8, .04, .02) + [beam(M, (-2.9, -1.2, .1), (-1.1, -1.1, z - .2), .11, 'wet'), beam(M, (2.9, 1.1, .1), (1.1, 1.1, z - .2), .11, 'wet')]
    x0, x1, y0, y1, h = -W / 2, W / 2, -1.7, 2.45, 2.15                 # the walls: posts, and withies woven between them
    def wattle(a, b, hole=None):
        a, b = Vector(a), Vector(b); L = (b - a).length; d = (b - a).normalized(); nrm = Vector((-d.y, d.x, 0)); n = int(L / .42); Q = []
        for k in range(n + 1): q = a + d * L * k / n; Q.append(pipe(M, 'wet', [(q.x, q.y, z), (q.x, q.y, z + h)], .032))
        for j in range(int(h / .085)):
            zz = z + .06 + j * .085; run = []
            for i in range(n * 3 + 1):
                s = L * i / (n * 3); p = a + d * s + nrm * (.045 * math.cos(math.pi * i / 3 + (math.pi if j % 2 else 0))); g = hole and hole[0] < s < hole[1] and hole[2] < zz - z < hole[3]
                if g:
                    if len(run) > 1: Q.append(pipe(M, 'bark', run, .036))
                    run = []
                else: run.append((p.x, p.y, zz + .012 * math.sin(i * 1.7 + j)))
            if len(run) > 1: Q.append(pipe(M, 'bark', run, .036))
        return Q
    P += wattle((x0, y0, 0), (x1, y0, 0), (2.1, 3.1, -1, 1.85)) + wattle((x1, y0, 0), (x1, y1, 0), (1.5, 2.3, .9, 1.6)) + wattle((x1, y1, 0), (x0, y1, 0)) + wattle((x0, y1, 0), (x0, y0, 0), (1.6, 2.4, .9, 1.6))
    P += [box(M, 'dark', (W - .3, y1 - y0 - .3, .04), (0, (y0 + y1) / 2, z + .06), 0, 1)] + [beam(M, (x, y0 - .06, z), (x, y0 - .06, z + 1.95), .12, 'wet') for x in (-.52, .52)] + [beam(M, (-.7, y0 - .06, z + 1.92), (.7, y0 - .06, z + 1.92), .14, 'wet')]
    P += move([box(M, 'wet', (.21, .05, 1.8), (.10 + .215 * k, 0, .92), .01, 1) for k in range(4)] + [box(M, 'rust', (.8, .03, .06), (.42, -.04, zz), .005, 1) for zz in (.4, 1.45)], (-.46, y0 - .1, z), RZ(-62))
    zr, ze, ov = z + h + 2.35, z + h - .28, .75                          # the roof: thick layered reed, ragged at the eaves, a ridge roll pegged down
    for s in (-1, 1):
        for j in range(7):
            t0, t1 = j / 7, (j + 1.35) / 7; V, Fc, n = [], [], 34; y_ = lambda t: (y0 + y1) / 2 + s * ((y1 - y0) / 2 + ov) * t
            for i in range(n + 1):
                x = x0 - .55 + (W + 1.1) * i / n; e = .10 * noise.noise(Vector((x * 3.1, j * 2.3, s))) + .05 * R.random(); t2 = min(1.06, t1 + e * .35)
                for t, up in ((t0, .10), (t2, .20), (t2, .02)): V.append((x, y_(t), zr + (ze - zr) * t + up - .06 * (abs(i / n - .5) * 2) ** 6))
            for i in range(n):
                for q in (0, 1): a = i * 3 + q; Fc += [(a, a + 3, a + 4, a + 1)] if s > 0 else [(a, a + 1, a + 4, a + 3)]
            P.append(skin(M, 'thatch', V, Fc, .5))
    P += [limb(M, 'thatch', [(x0 - .62, (y0 + y1) / 2, zr + .10), (x0 + 1, (y0 + y1) / 2, zr + .17), (x1 - 1, (y0 + y1) / 2, zr + .17), (x1 + .62, (y0 + y1) / 2, zr + .10)], [.2, .22, .22, .2], 12, .05, 2)] + [pipe(M, 'wet', [(x, (y0 + y1) / 2 - .42, zr - .30), (x + .05, (y0 + y1) / 2, zr + .40), (x, (y0 + y1) / 2 + .42, zr - .30)], .03) for x in (-2.2, -1.1, 0, 1.1, 2.2)]
    for x in (x0, x1): P.append(mesh(M, 'bark', [[(x, y0, z + h - .05), (x, y1, z + h - .05), (x, (y0 + y1) / 2, zr)], [(x, (y0 + y1) / 2, zr), (x, y1, z + h - .05), (x, y0, z + h - .05)]], .8))
    for s in (-1, 1): P.append(beam(M, (1.9 + s * .26, -3.6, .92 * 0 - .1), (1.9 + s * .26, -3.55, z + .75), .08, 'wet'))  # the ladder
    P += [beam(M, (1.62, -3.6, .28 + .30 * k), (2.18, -3.6, .28 + .30 * k), .06, 'wet') for k in range(5)]
    P += [pipe(M, 'net', [(-3.0, -3.3, z + .95), (-2, -3.3, z + .78), (-1.0, -3.3, z + .9)], .016, True)]
    for i in range(15): P.append(pipe(M, 'net', [(-3.0 + .14 * i, -3.31, z + .92 - .10 * math.sin(math.pi * i / 14)), (-2.95 + .14 * i, -3.42, z + .45), (-3.0 + .14 * i + .05 * math.sin(i), -3.36, z - .15 - .1 * (i % 3))], .006))
    for j in range(8): P.append(pipe(M, 'net', [(-3.0, -3.34, z + .80 - .115 * j), (-2.0, -3.40, z + .70 - .115 * j), (-1.05, -3.34, z + .80 - .115 * j)], .006, True))
    P += move([turned(M, 'rust', [(0, 0), (.09, .0), (.10, .03), (.03, .05), (0, .05)], (0, 0, 0), None, 8), turned(M, 'rust', [(.02, .34), (.11, .27), (.115, .25), (0, .25)], (0, 0, 0), None, 8)] + [pipe(M, 'rust', [(.085 * math.cos(a), .085 * math.sin(a), .03), (.085 * math.cos(a), .085 * math.sin(a), .26)], .008) for a in [TAU * k / 4 for k in range(4)]] + flames(M, 0, 0, .05, .15, 3, .03), (.95, y0 - .35, z + 1.55)) + [beam(M, (.95, y0, z + 2.0), (.95, y0 - .45, z + 2.02), .05, 'wet')]
    return done(P, 'a house on stilts', dir=(-.55, -1, .3))


def mr_punt():
    """a flat fen boat, pole and all, drawn up"""
    M, P = Lz(), []; n = 22; V, Fc = [], []
    for w, (dz, g) in enumerate(((0, 1.), (.035, .93))):
        for i in range(n + 1):
            t = i / n * 2 - 1; y = t * 2.35; hw = (.52 - .20 * abs(t) ** 3) * g; up = .42 * max(0, abs(t) - .55) ** 1.6 * 2.2
            V += [(-hw * 1.12, y, up + .40), (-hw, y, up + .04 + dz), (hw, y, up + .04 + dz), (hw * 1.12, y, up + .40)]
    k = 4 * (n + 1)
    for i in range(n):
        for j in range(3): a = i * 4 + j; Fc += [(a, a + 1, a + 5, a + 4), (k + a, k + a + 4, k + a + 5, k + a + 1)]
    for e, i in ((-1, 0), (1, n)): a = i * 4; Fc += [(a, a + 1, a + 2, a + 3), (a + 3, a + 2, a + 1, a)]
    P += [skin(M, 'wet', V, Fc, .8)] + [pipe(M, 'wet', [(s * (.52 - .20 * abs(t) ** 3) * 1.12, t * 2.35, .42 * max(0, abs(t) - .55) ** 1.6 * 2.2 + .41) for t in [q / 8 for q in range(-8, 9)]], .028, True) for s in (-1, 1)]
    P += [box(M, 'wet', (.98, .24, .045), (0, y, .31), .01, 1) for y in (-1.05, .85)] + [limb(M, 'bark', [(-.3, -2.5, .62), (.15, .2, .46), (.32, 2.9, .74)], [.03, .034, .028], 8, .06, 3)] + [at(turned(M, 'net', [(0, 0), (.24, 0), (.30, .10), (.20, .20), (0, .24)], (0, 0, 0), None, 14), (.05, .1, .08))]
    return done(move(P, (0, 0, .0), RY(6)), 'a punt', dir=(-.9, -1, .6))


def menhir(seed, H, w, m='algae'):
    def f():
        M = Lz(); R = random.Random(seed); V, Fc = [], []; n, k = 18, 13
        for j in range(k + 1):
            t = j / k; g = (1.12 - .42 * t ** 1.7) * (1 if t < .92 else .72); z = H * t - .35
            for i in range(n):
                a = TAU * i / n; q = 1 / max(abs(math.cos(a)) ** 1.0, abs(math.sin(a)) ** 1.0) * .80; p = Vector((math.cos(a), math.sin(a), t * 3)); e = 1 + .22 * noise.noise(p * 1.1 + Vector((seed, 0, 0))) + .09 * noise.noise(p * 3.3 + Vector((0, seed, 0))); V.append((math.cos(a) * q * e * g * w + .10 * H * t * t * math.sin(seed), math.sin(a) * q * e * g * w * .52, z + .16 * noise.noise(p * 2) * (t > .9)))
        for j in range(k):
            for i in range(n): a, b = j * n + i, j * n + (i + 1) % n; Fc.append((a, b, b + n, a + n))
        Fc.append(tuple(range(k * n, (k + 1) * n))); P = [skin(M, m, V, Fc, .5)]
        for q in range(3):                                            # rings cut in it by someone, long ago
            c = (.05 * (q - 1) + .10 * H * .5 * .5 * math.sin(seed), -w * .54, H * (.34 + .17 * q)); P.append(at(turned(M, 'cinder', [(.10 + .02 * q, -.004), (.125 + .02 * q, .004), (.15 + .02 * q, -.004)], (0, 0, 0), None, 26), c, RX(90)))
        return done(P + [at(fallen(M, m, 9, w * 1.5, w * 1.1, seed + 3, (.4, .3, .2)), (0, 0, -.05))], 'a standing stone', dir=(-.5, -1, .15))
    return f


mr_menhir, mr_menhir_b = menhir(3, 3.9, .62), menhir(8, 2.7, .74)


def mr_sunken():
    """what stands of the sunken chapel: a gable with a round window, two bays of wall going down into the water"""
    M, P = Lz(), []; rose = lambda x, z: math.hypot(x, z - 5.3) < 1.12; door = lambda x, z: abs(x) < 1.0 and z < 2.5; g = lambda x: 9.2 - abs(x) * 1.42
    P += [stones(M, 'algae', courses(-4.1, 4.1, lambda x: min(g(x), ragged(8.9, 2.2, 5)(x)), .95, .74, .40, lambda x, z: rose(x, z) or door(x, z) or (abs(x) < 1.0 - (z - 2.5) * .8 and 2.5 <= z < 3.6), 7), 7, .035), arc(M, 'blk', 0, 2.4, 2.0, 1.3, 1.06, .32, 13, -.02, 1, 4)]
    P += [turned(M, 'blk', [(1.02, -.10), (1.26, -.14), (1.32, .0), (1.26, .10), (1.06, .10), (1.02, -.10)], (0, -.44, 5.3), RX(90), 40)] + [at(box(M, 'blk', (.11, .16, 1.05), (0, 0, .52), .02, 1), (0, -.40, 5.3), RY(a)) for a in (8, 68, 128, 188, 308)]
    for s in (-1, 1): P += [at(stones(M, 'algae', courses(-3.6, 3.6, lambda x, s=s: max(.4, 4.6 - (x * s * -1 + 3.6) * (.52 + .1 * s) + .5 * noise.noise(Vector((x, s, 2)))), .8, .7, .38, lambda x, z: abs(abs(x) - 1.7) < .4 and 1.4 < z < 3.3, 11 + s), 11 + s, .035), (s * 3.75, 4.0, 0), RZ(90)), at(stones(M, 'algae', courses(-.55, .55, ragged(4.4, 1.2, 4 + s), 1.2, .6, .42, None, 5), 5, .04), (s * 4.55, -.1, 0))]
    return done(P + [at(fallen(M, 'algae', 20, 2.4, 1.6, 6), (1.2, 3.2, -.1)), at(fallen(M, 'algae', 10, 1.4, .8, 9), (-2.4, -1.5, -.1))], 'the sunken chapel', dir=(-.5, -1, .25))


# ---------------------------------------------------------------- the White Reach
def mr_logs():
    """a north-country house: squared logs notched at the corners, a steep roof under a foot of snow, a stone chimney, wood stacked by the door"""
    M, P = Lz(), []; R = random.Random(5); W, D, h, r = 6.4, 5.4, 2.35, .135; n = int(h / (r * 1.86))
    for j in range(n):
        for k, (a, b, fr) in enumerate((((-W / 2, -D / 2), (W / 2, -D / 2), 1), ((-W / 2, D / 2), (W / 2, D / 2), 0), ((-W / 2, -D / 2), (-W / 2, D / 2), 0), ((W / 2, -D / 2), (W / 2, D / 2), 0))):
            z = r + j * r * 1.86 + (r * .93 if k > 1 else 0); d = Vector((b[0] - a[0], b[1] - a[1], 0)).normalized(); A, B = Vector((*a, z)) - d * .32, Vector((*b, z)) + d * .32; cuts = [(A, B)]
            if fr and z < 1.95: cuts = [(A, Vector((-1.0, a[1], z))), (Vector((.0, a[1], z)), B)] if not .85 < z < 1.65 else [(A, Vector((-1.0, a[1], z))), (Vector((.0, a[1], z)), Vector((1.35, a[1], z))), (Vector((2.25, a[1], z)), B)]
            if k == 2 and .85 < z < 1.65: cuts = [(A, Vector((a[0], -.45, z))), (Vector((a[0], .45, z)), B)]
            for p, q in cuts: P.append(limb(M, 'log', [p, p.lerp(q, .5) + Vector((0, 0, R.gauss(0, .008))), q], [r, r * 1.02, r], 10, .03, j + k)); P.append(at(turned(M, 'log', [(0, 0), (r, 0)], (0, 0, 0), None, 10), tuple(p), RZ(math.degrees(math.atan2(d.y, d.x))) @ RY(-90)))
    P += [box(M, 'log', (.16, .34, 1.98), (x, -D / 2, .99), .015, 1) for x in (-1.0, .0)] + [box(M, 'log', (1.3, .36, .16), (-.5, -D / 2, 2.02), .015, 1)] + [box(M, 'beam', (.205, .07, 1.85), (-.83 + .215 * k, -D / 2 + .03, .97), .01, 1) for k in range(4)] + [box(M, 'rust', (.8, .03, .08), (-.5, -D / 2 - .02, z), .006, 1) for z in (.5, 1.5)]
    P += [box(M, 'log', (.09, .34, .86), (x, -D / 2, 1.25), .01, 1) for x in (1.37, 2.23)] + [box(M, 'log', (1.06, .36, .1), (1.8, -D / 2, z), .012, 1) for z in (.84, 1.68)] + [box(M, 'fire' if 0 else 'dark', (.8, .04, .8), (1.8, -D / 2 + .10, 1.25), 0, 1)] + [box(M, 'log', (.04, .05, .8), (1.8, -D / 2 - .02, 1.25), .005, 1), box(M, 'log', (.8, .05, .04), (1.8, -D / 2 - .02, 1.25), .005, 1)]
    zr, ze, oy, ox = h + 3.05, h - .22, .62, .55; ym = D / 2 + oy
    for s in (-1, 1):
        q = [(-W / 2 - ox, s * ym, ze), (W / 2 + ox, s * ym, ze), (W / 2 + ox, 0, zr), (-W / 2 - ox, 0, zr)]; q = q if s < 0 else [q[1], q[0], q[3], q[2]]; P += [mesh(M, 'log', [q, q[::-1]], .8), snowcap(M, q, .30, 3 + s)] + icicles(M, (-W / 2 - ox + .2, s * (ym - .02), ze), (W / 2 + ox - .2, s * (ym - .02), ze), 22, 5 + s, .5)
        for x in (-W / 2 - ox, W / 2 + ox): P.append(beam(M, (x, s * (ym + .05), ze - .05), (x, -s * .32, zr + .30), .15, 'log'))
    for x in (-W / 2, W / 2): P.append(mesh(M, 'log', [[(x, -D / 2, h), (x, D / 2, h), (x, 0, zr - .12)], [(x, 0, zr - .12), (x, D / 2, h), (x, -D / 2, h)]], .8))
    P += [stones(M, 'blk', [((c[0] + 1.7, c[1] + .9, c[2] + 0), q, T) for c, q, T in courses(-.5, .5, lambda x: 6.6, .8, .44, .27, None, 7)], 7, .03), at(drift(M, .62, .5, .20, 3), (1.7, .9, 6.56))]
    for j in range(6):
        for k in range(9 - j % 2): P.append(at(turned(M, 'log', [(0, -.24), (.085, -.24), (.085, .24), (0, .24)], (0, 0, 0), None, 8), (-3.0 + .175 * k + .087 * (j % 2), -D / 2 - .50, .10 + .15 * j), RX(90)))
    P += [at(drift(M, .95, .42, .16, 6), (-2.3, -D / 2 - .5, .98)), at(drift(M, 3.6, .9, .42, 9), (.8, D / 2 + .6, -.04)), at(drift(M, .9, 2.6, .5, 11), (W / 2 + .7, .2, -.04)), at(drift(M, 1.5, .8, .26, 13), (2.4, -D / 2 - .7, -.04))]
    return done(P, 'a log house under snow', dir=(-.55, -1, .35))


def mr_toll():
    """the Toll Tower: a square watchtower four floors high, still whole; a stair up to its door, a timber gallery round the head, a beacon basket, snow on every ledge"""
    M, P = Lz(), []; w, H = 3.1, 13.2; slit = lambda x, z: abs(x) < .15 and any(a < z < a + 1.1 for a in (4.6, 7.6, 10.4)); door = lambda x, z: abs(x) < .62 and 2.05 < z < 4.0
    for i, rot in enumerate((0, 90, 180, 270)): P.append(at(stones(M, 'blk', courses(-w + (.5 if i % 2 else 0), w - (.5 if i % 2 else 0), lambda x: H, 1.0, .80, .42, (lambda x, z: slit(x, z) and z > 5 or door(x, z)) if i == 0 else slit, 5 + i), 5 + i, .035), (0, 0, 0), RZ(rot) @ Matrix.Translation((0, -w + .5, 0))))
    for a in (-1, 1):
        for b in (-1, 1): P.append(C.loft('bt', [[(a * (w + d) + sx * .6, b * (w + d) + sy * .6, z) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, d in ((-.2, .30), (3.2, .10), (3.6, -.28))], M['blkd'], cap_end=True, smooth=False, uv=.5))
    P += [box(M, 'beam', (.20, .10, 1.95), (-.5 + .2 * k, -w + .1, 3.0), .01, 1) for k in range(6)] + [box(M, 'rust', (1.2, .04, .1), (0, -w + .02, z), .006, 1) for z in (2.5, 3.5)] + [box(M, 'blkd', (1.7, 1.3, .22), (0, -w - .6, 1.94), .04, 2, uv=.7), box(M, 'dark', (1.2, .05, 2), (0, -w + .3, 3), 0, 1)]
    P.append(stones(M, 'blkd', [((.0 + .0 * k, -w - 1.45 - .36 * k, (1.82 - .23 * k) / 2), (1.7, .38, 1.82 - .23 * k), None) for k in range(8)], 4, .03)); P += [snowcap(M, [(-.8, -w - 1.62 - .36 * k, 1.83 - .23 * k), (.8, -w - 1.62 - .36 * k, 1.83 - .23 * k), (.8, -w - 1.30 - .36 * k, 1.83 - .23 * k), (-.8, -w - 1.30 - .36 * k, 1.83 - .23 * k)], .05, k) for k in range(8)]
    z = H - .3                                                          # the gallery on its brackets, boarded round, open slots, a hipped roof
    for rot in (0, 90, 180, 270):
        T = RZ(rot); Q = [beam(M, (x, -w + .1, z - 1.5), (x, -w - 1.15, z - .1), .2, 'log') for x in (-2.6, -.9, .9, 2.6)] + [beam(M, (x, -w + .6, z), (x, -w - 1.3, z), .2, 'log') for x in (-2.6, -.9, .9, 2.6)] + planks(M, 'log', -4.2, 4.2, -4.35, -3.0, z + .13, .27, rot, .04)
        for k in range(28): x = -4.05 + .30 * k; top = 2.35 if k % 4 else 1.05; Q.append(box(M, 'log', (.275, .07, top), (x, -4.25, z + .15 + top / 2), .01, 1))
        Q += [box(M, 'log', (8.6, .14, .15), (0, -4.18, z + zz), .012, 1) for zz in (.3, 1.2, 2.5)]; a = 4.95; q = [(-a, -a, z + 2.4), (a, -a, z + 2.4), (.7, -.7, z + 5.4), (-.7, -.7, z + 5.4)]; Q += [mesh(M, 'log', [q, q[::-1]], .8), snowcap(M, q, .30, rot + 2)] + icicles(M, (-a + .2, -a + .03, z + 2.42), (a - .2, -a + .03, z + 2.42), 26, rot + 1, .6)
        P += move(Q, (0, 0, 0), T)
    P += [turned(M, 'rust', [(.12, 0), (.55, .5), (.68, .95), (.63, .96), (.5, .54), (.1, .06)], (0, 0, z + 5.5), None, 20), box(M, 'log', (1.5, 1.5, .2), (0, 0, z + 5.4), .03, 1)] + flames(M, 0, 0, z + 5.9, 1.3, 10, .45)
    P += [at(drift(M, 4.6, 1.3, .55, 2), (.8, w + .7, -.05)), at(drift(M, 1.1, 3.6, .6, 4), (-w - .8, .4, -.05)), at(drift(M, 1.4, 1.0, .35, 6), (2.6, -w - 1.0, -.05))]
    return done(P, 'the Toll Tower', dir=(-.55, -1, .25))


def mr_wagon():
    """a covered wagon of a caravan the pass closed on: snowed to the hubs, its hoops bare, cloth in ribbons, chests broken open"""
    M, P = Lz(), []; R = random.Random(4)
    for x in (-.95, .95):
        for y in (-1.25, 1.25): P += move([turned(M, 'beam', [(.56, -.05), (.64, -.05), (.64, .05), (.56, .05), (.56, -.05)], (0, 0, 0), None, 30), turned(M, 'rust', [(.64, -.052), (.655, -.05), (.655, .05), (.64, .052)], (0, 0, 0), None, 30), turned(M, 'beam', [(0, -.14), (.09, -.12), (.10, 0), (.09, .12), (0, .14)], (0, 0, 0), None, 14)] + [beam(M, (.08 * math.cos(a), .08 * math.sin(a), 0), (.58 * math.cos(a), .58 * math.sin(a), 0), .05, 'beam') for a in [TAU * k / 10 for k in range(10)]], (x, y, .46), RY(90))
    P += planks(M, 'beam', -.82, .82, -2.0, 2.0, .80, .26, 3) + [box(M, 'beam', (.05, 4.0, .26), (s * .84, 0, .98 + .28 * k), .01, 1) for s in (-1, 1) for k in (0, 1)] + [beam(M, (-.9, y, .46), (.9, y, .46), .12, 'beam') for y in (-1.25, 1.25)] + [beam(M, (0, -2.0, .6), (.25, -4.2, .05), .11, 'beam')]
    hoop = lambda y, k=1.: [(.86 * math.cos(a), y, 1.28 + 1.05 * k * math.sin(a)) for a in [math.pi * i / 12 for i in range(13)]]
    for y in (-1.8, -.9, 0, .9, 1.8): P.append(pipe(M, 'beam', hoop(y), .024, True))
    V, Fc, n, k = [], [], 22, 16                                         # cloth over two thirds of it, torn away to the front
    for j in range(k + 1):
        y = -.55 + 2.5 * j / k
        for i in range(n + 1): a = math.pi * i / n; sag = .06 * abs(math.sin((y + 1.8) / .9 * math.pi)); V.append((.89 * math.cos(a), y + (.35 * noise.noise(Vector((i * .55, 1, 1))) if j == 0 else 0), 1.28 + (1.09 - sag) * math.sin(a)))
    for j in range(k):
        for i in range(n): a = j * (n + 1) + i; Fc += [(a, a + 1, a + n + 2, a + n + 1), (a, a + n + 1, a + n + 2, a + 1)]
    P += [skin(M, 'pelt', V, Fc, .6, True), at(drift(M, .62, 1.25, .20, 5), (0, .75, 2.32))]
    for p, a in (((1.9, -1.2, .0), 24), ((-1.7, -2.3, .0), -40)): P += move([box(M, 'beam', (.9, .52, .42), (0, 0, .22), .02, 1), box(M, 'rust', (.92, .54, .05), (0, 0, .30), .01, 1), box(M, 'dark', (.8, .42, .02), (0, 0, .44), 0, 1)] + [at(box(M, 'beam', (.9, .52, .07), (0, 0, 0), .02, 1), (0, .40, .62), RX(68))], p, RZ(a))
    P += [at(drift(M, 1.9, 2.9, .34, 7), (.1, .2, -.05)), at(drift(M, 1.2, .8, .30, 8), (1.6, 1.5, -.05))]
    return done(P, 'a wagon the snow kept', dir=(-.8, -1, .45))


def blanket(M, objs, x0, y0, x1, y1, deep=.16, step=.09, lee=(.25, 1.), bank=.42, reach=1.1):
    """snow that has come down on these things: lying on what is level, slid off what is steep, banked against the foot of them and feathering out over the ground"""
    import numpy as np
    from mathutils.bvhtree import BVHTree
    V, Fc = [], []
    for o in objs: b = len(V); V += [o.matrix_world @ v.co for v in o.data.vertices]; Fc += [tuple(b + i for i in p.vertices) for p in o.data.polygons]
    T = BVHTree.FromPolygons(V, Fc); nx, ny = int((x1 - x0) / step) + 1, int((y1 - y0) / step) + 1; top = np.full((ny, nx), 0.); on = np.zeros((ny, nx)); lev = np.ones((ny, nx))
    for j in range(ny):
        for i in range(nx):
            h = T.ray_cast(Vector((x0 + i * step, y0 + j * step, 20)), Vector((0, 0, -1)))
            if h[0] is not None and h[0].z > 0: top[j, i] = h[0].z; on[j, i] = 1; lev[j, i] = max(0, min(1, (abs(h[1].z) - .50) / .28))
    def blur(A, n):
        for _ in range(n): B = np.pad(A, 1, mode='edge'); A = (B[1:-1, 1:-1] * 4 + (B[:-2, 1:-1] + B[2:, 1:-1] + B[1:-1, :-2] + B[1:-1, 2:]) * 2 + B[:-2, :-2] + B[2:, 2:] + B[:-2, 2:] + B[2:, :-2]) / 16
        return A
    L = blur(lev, 3); near = blur(on, int((reach / step) ** 2 * .5)); sx, sy = int(lee[0] / step * .5), int(lee[1] / step * .5); wind = np.roll(np.roll(near, sy, 0), sx, 1); S = np.zeros((ny, nx))
    for j in range(ny):
        for i in range(nx):
            x, y = x0 + i * step, y0 + j * step; w = noise.noise(Vector((x * .9, y * .9, 3))) * .5 + noise.noise(Vector((x * 2.6, y * 2.6, 9))) * .2
            S[j, i] = blur_t(top, i, j) + deep * (1.1 + w) * L[j, i] - .16 * (1 - L[j, i]) if on[j, i] else bank * min(1, (near[j, i] * .75 + wind[j, i] * .75) * 1.5) * (1 + w * .7) - .15
    S = blur(S, 2); cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    for j in range(ny):
        for i in range(nx):
            if on[j, i]: continue
            x, y = x0 + i * step, y0 + j * step; r = math.hypot((x - cx) / (x1 - cx), (y - cy) / (y1 - cy)); a = math.atan2(y - cy, x - cx); r += .16 * noise.noise(Vector((math.cos(a) * 1.6, math.sin(a) * 1.6, 7))) + .05 * noise.noise(Vector((x * 2.2, y * 2.2, 1))); S[j, i] -= .55 * max(0, r - .62) ** 1.5
    keep = (S > np.where(on > 0, top - .07, -.12)); VV = [(x0 + i * step, y0 + j * step, float(S[j, i])) for j in range(ny) for i in range(nx)]; FF = []
    for j in range(ny - 1):
        for i in range(nx - 1):
            if keep[j:j + 2, i:i + 2].any(): a = j * nx + i; FF.append((a, a + 1, a + nx + 1, a + nx))
    u = sorted({i for f in FF for i in f}); ix = {v: k for k, v in enumerate(u)}
    return skin(M, 'snow', [VV[i] for i in u], [tuple(ix[i] for i in f) for f in FF], .5, True)


def blur_t(A, i, j): return float(A[max(0, j - 1):j + 2, max(0, i - 1):i + 2].mean() * .5 + A[j, i] * .5)


def mr_iceblock():
    """slabs of lake ice thrown up on edge"""
    M, P = Lz(), []; R = random.Random(9)
    for k in range(9):
        n = 6; Q = [(math.cos(TAU * i / n + R.gauss(0, .25)) * (.6 + R.random() * .8), math.sin(TAU * i / n) * (.5 + R.random() * .6)) for i in range(n)]; t = .16 + .16 * R.random(); o = C.loft('ic', [[(x * g, y * g, z) for x, y in Q] for z, g in ((-t, .95), (-t * .4, 1.02), (t * .7, 1.), (t, .93))], M['ice'], cap_end=True, smooth=False); a = R.random() * TAU; P.append(at(o, (math.cos(a) * 1.5 * R.random(), math.sin(a) * 1.0 * R.random(), .2 + .55 * R.random()), RZ(R.random() * 360) @ RX(25 + 55 * R.random())))
    bpy.context.view_layer.update(); return done(P + [blanket(M, P, -2.7, -2.1, 2.7, 2.1, .06, .1, (.2, .7), .34, .9)], 'thrown-up ice', dir=(-.5, -1, .4))


def mr_snowrock():
    M = Lz(); P = [at(boulder(M, 'rock', (2.1, 1.7, 1.6), 21, 4), (0, 0, .2)), at(boulder(M, 'rock', (1.1, .9, .8), 5, 3), (2.0, -.7, .1))]
    bpy.context.view_layer.update(); return done(P + [blanket(M, P, -3.2, -2.9, 4.1, 3.5, .17, .1)], 'a rock under snow', dir=(-.5, -1, .35))


# ---------------------------------------------------------------- the Cinder Waste
def mr_furnace():
    """a blast furnace of the Black Foundry: a battered brick stack banded in iron, its tapping arch split and still red inside, the charging bridge broken off"""
    M, P = Lz(), []; H = 9.4; R = random.Random(3)
    rad = lambda z: 3.3 - .13 * z - .22 * math.sin(min(1, z / H) * 3.1); V, Fc, n, k = [], [], 64, 40; top = lambda a: H - 1.9 * max(0, .5 + noise.noise(Vector((math.cos(a) * 1.3, math.sin(a) * 1.3, 4))) * 1.2)
    hole = lambda a, z: abs(math.atan2(math.sin(a + math.pi / 2), math.cos(a + math.pi / 2))) < .30 and z < 2.6 - 1.4 * (abs(math.atan2(math.sin(a + math.pi / 2), math.cos(a + math.pi / 2))) / .30) ** 2
    B = []; z = 0; j = 0
    while z < H:
        q = .235; m = 58; r = rad(z)
        for i in range(m):
            a = TAU * (i + .5 * (j % 2)) / m
            if hole(a, z + .1) or z > top(a): continue
            B.append(((math.cos(a) * r, math.sin(a) * r, z + q / 2), (.46, TAU * r / m - .012, q - .014), Matrix.Rotation(a + R.gauss(0, .012), 3, 'Z')))
        z += q; j += 1
    P += [stones(M, 'brickb', B, 3, .016, 1.1), turned(M, 'cinder', [(rad(0) - .3, 0), (rad(3) - .3, 3), (rad(6) - .3, 6), (rad(8) - .3, 8), (rad(8) - .7, 7.6), (0, 7.2)], (0, 0, 0), None, 40)]
    for z in (.9, 3.4, 5.4, 7.0): P.append(turned(M, 'boiler', [(rad(z) + .21, z), (rad(z) + .30, z + .02), (rad(z) + .30, z + .20), (rad(z) + .21, z + .22)], (0, 0, 0), None, 56)); P += [at(turned(M, 'rust', [(0, .05), (.04, .035), (.05, 0)], (0, 0, 0), None, 8), (math.cos(a) * (rad(z) + .29), math.sin(a) * (rad(z) + .29), z + .11), RZ(math.degrees(a)) @ RY(90)) for a in [TAU * i / 18 for i in range(18)]]
    P += [arc(M, 'blkd', 0, 1.25, 1.9, 1.4, 1.0, .42, 13, -rad(1) - .05, 1, 3), box(M, 'molten', (1.7, .1, 1.9), (0, -rad(1) + .55, .95), 0, 1), at(boulder(M, 'slag', (.9, 1.3, .32), 4, 4), (0, -rad(0) - .5, .05))]
    P += [mesh(M, 'molten', [[(-.16 + .05 * math.sin(i * 1.7), -rad(0) - .1 - .22 * i, .36 - .028 * i), (.16 + .05 * math.sin(i * 1.7), -rad(0) - .1 - .22 * i, .36 - .028 * i), (.16 + .05 * math.sin(i * 1.7 + 1.7), -rad(0) - .32 - .22 * i, .332 - .028 * i), (-.16 + .05 * math.sin(i * 1.7 + 1.7), -rad(0) - .32 - .22 * i, .332 - .028 * i)] for i in range(7)], 1)]
    for s in (-1, 1): P += [pipe(M, 'boiler', [(s * (rad(1) + .1), .3, 1.5), (s * 4.3, .3, 1.6), (s * 4.5, .8, 2.4), (s * 4.4, 2.2, 3.4), (s * 3.2, 3.0, 4.0)], .26, True)] + [at(turned(M, 'rust', [(.27, -.06), (.36, -.06), (.36, .06), (.27, .06)], (0, 0, 0), None, 18), (s * 4.0, .3, 1.58), RY(88))]
    P += [beam(M, (x, 2.6, 6.8), (x + .1, 6.4 - abs(x), 6.1), .22, 'char') for x in (-.7, .7)] + planks(M, 'char', -.9, .9, 2.7, 5.2, 6.75, .3, 6, .05, .3) + [beam(M, (x, 5.0, -.1), (x * .9, 4.9, 6.4), .26, 'char') for x in (-.8, .8)] + [at(fallen(M, 'brickb', 40, 1.9, 1.3, 7, (.44, .24, .22)), (2.5, -3.2, 0)), at(fallen(M, 'brickb', 26, 1.6, 1.1, 8, (.44, .24, .22)), (-2.8, 2.9, 0))]
    return done(P, 'a dead furnace', dir=(-.5, -1, .2))


def mr_stack():
    """a foundry chimney, tapered brick, broken off at the shoulder"""
    M, P = Lz(), []; R = random.Random(8); H = 15.5; B = []; z = 0; j = 0
    P.append(stones(M, 'blkd', [((x, y, .55), (1.34, 1.34, 1.1), None) for x in (-.68, .68) for y in (-.68, .68)] + [((x, y, 1.45), (1.18, 1.18, .72), None) for x in (-.6, .6) for y in (-.6, .6)], 3, .05))
    while z < H:
        q = .245; r = 1.12 - .032 * z; m = 22
        for i in range(m):
            a = TAU * (i + .5 * (j % 2)) / m; t = H - 3.2 * max(0, .4 + 1.1 * noise.noise(Vector((math.cos(a) * .9, math.sin(a) * .9, 7))))
            if z < t: B.append(((math.cos(a) * r, math.sin(a) * r, 1.8 + z + q / 2), (.36, TAU * r / m - .012, q - .014), Matrix.Rotation(a, 3, 'Z')))
        z += q; j += 1
    P += [stones(M, 'brickb', B, 5, .016, 1.1), turned(M, 'cinder', [(.92, 1.8), (.55, 13.2), (0, 13.2)], (0, 0, 0), None, 20)] + [turned(M, 'boiler', [(1.32 - .032 * z, 1.8 + z), (1.37 - .032 * z, 1.82 + z), (1.37 - .032 * z, 1.95 + z), (1.32 - .032 * z, 1.97 + z)], (0, 0, 0), None, 28) for z in (2.4, 5.6, 8.8)] + [at(fallen(M, 'brickb', 34, 2.1, 1.7, 7, (.40, .24, .22)), (1.6, -1.8, 0))]
    P += [pipe(M, 'rust', [(1.36 - .032 * z, 0, 1.8 + z), (1.55 - .032 * z, -.14, 1.8 + z), (1.55 - .032 * z, .14, 1.8 + z), (1.36 - .032 * z, 0, 1.8 + z)], .014) for z in [.6 + .42 * k for k in range(26)]]
    return done(P, 'a broken chimney', dir=(-.5, -1, .1))


def mr_crucible():
    """a casting ladle as tall as he is, tipped on its trunnions in a riveted yoke, the last of the pour gone hard over its lip"""
    M = Lz(); P = []; pot = [turned(M, 'boiler', [(0, -1.05), (.62, -1.05), (.74, -.95), (.98, .55), (1.0, .8), (1.06, .82), (1.06, .95), (.95, .95), (.90, .55), (.66, -.85), (0, -.9)], (0, 0, 0), None, 40), turned(M, 'molten', [(0, .28), (.86, .30)], (0, 0, 0), None, 32), turned(M, 'slag', [(.55, .335), (.72, .37), (.87, .33)], (0, 0, 0), None, 26)] + [turned(M, 'boiler', [(.90 + q, z), (.95 + q, z + .02), (.95 + q, z + .14), (.91 + q, z + .16)], (0, 0, 0), None, 40) for z, q in ((-.30, -.08), (.25, 0))]
    pot += [at(turned(M, 'rust', [(0, 0), (.16, 0), (.16, .42), (.10, .46), (0, .46)], (0, 0, 0), None, 16), (s * .90, 0, .1), RY(90 * s)) for s in (-1, 1)]; P += move(pot, (0, 0, 1.75), RX(34))
    for s in (-1, 1): P += [beam(M, (s * 1.28, -.75, -.1), (s * 1.24, 0, 1.95), .2, 'boiler'), beam(M, (s * 1.28, .85, -.1), (s * 1.24, 0, 1.95), .2, 'boiler'), box(M, 'boiler', (.26, .44, .4), (s * 1.24, 0, 1.87), .04, 2), box(M, 'blkd', (.6, 2.3, .22), (s * 1.28, .05, .08), .04, 2, uv=.7)]
    P += [at(boulder(M, 'slag', (.42, .85, .16), 5, 4), (0, -1.45, .06)), at(boulder(M, 'slag', (.30, .26, .5), 6, 3), (.0, -.95, 1.2))]
    return done(P, 'a casting ladle', dir=(-.6, -1, .4))


def slagheap(seed, sx, sy, h):
    def f():
        M = Lz(); P = []; R = random.Random(seed); P.append(boulder(M, 'slag', (sx, sy, h), seed, 5, .42, .9, -.12)); P += [at(boulder(M, 'slag', (.3 + .5 * R.random(), .3 + .4 * R.random(), .3 + .3 * R.random()), seed + k, 3, .4), (math.cos(a) * sx * 1.02, math.sin(a) * sy * 1.02, 0)) for k, a in enumerate([R.random() * TAU for _ in range(9)])]
        V, Fc = [], []                                                    # a few seams still hot between the plates
        for q in range(5):
            a = R.random() * TAU; p = Vector((math.cos(a) * sx * .98, math.sin(a) * sy * .98, .06)); d = Vector((-math.cos(a), -math.sin(a), .55))
            for i in range(6): w = .05 * (1 - i / 6) + .012; o = Vector((-math.sin(a), math.cos(a), 0)); c = p + d * .11 * i + o * .08 * math.sin(i * 2.1 + q) + Vector((math.cos(a), math.sin(a), .3)) * .06; V += [c - o * w, c + o * w]
            b = len(V) - 12; Fc += [f_ for i in range(5) for f_ in ((b + i * 2, b + i * 2 + 1, b + i * 2 + 3, b + i * 2 + 2), (b + i * 2 + 2, b + i * 2 + 3, b + i * 2 + 1, b + i * 2))]
        return done(P + [skin(M, 'molten', V, Fc, 1)], 'slag', dir=(-.5, -1, .4))
    return f


mr_slag, mr_slag_b = slagheap(4, 2.4, 1.9, 1.7), slagheap(13, 1.4, 1.7, .9)


def mr_glass():
    """black glass the fire made of the ground: a burst of leaning blades"""
    M, P = Lz(), []; R = random.Random(12); F.Lazy.MAKE.setdefault('obs', lambda: flat('mr_black_glass', (.010, .009, .012), .07))
    for k in range(16):
        a = R.random() * TAU; q = .15 + .75 * R.random(); L = (2.5 - q * 1.6) * (.6 + .6 * R.random()); w = .10 + .16 * R.random(); n = 5; Q = [(math.cos(TAU * i / n + .3 * R.random()) * w * (.7 + .5 * R.random()), math.sin(TAU * i / n) * w * (.6 + .4 * R.random())) for i in range(n)]
        o = C.loft('gl', [[(x * g + s * L * .05, y * g, z * L) for x, y in Q] for z, g, s in ((-.12, 1, 0), (.55, .9, .4), (.86, .5, .8), (1, .03, 1.2))], M['obs'], cap_end=True, smooth=False); P.append(at(o, (math.cos(a) * q, math.sin(a) * q, 0), RZ(math.degrees(a)) @ RY(38 * q + 6)))
    return done(P + [at(fallen(M, 'cinder', 12, 1.1, 1.0, 5, (.3, .24, .16)), (0, 0, -.04))], 'black glass', dir=(-.5, -1, .3))


def mr_burntree(): M = Lz(); return done(tree(M, 17, 6.2, .30, 'char', .8, 2), 'a burnt tree', dir=(-.5, -1, .1))


def brickstack(M, cx, cy, seed):
    """hearth and chimney, brick by brick in running bond: a breast 1.84 m wide with an arched hearth, shoulders stepping in, a flue of four walls, its top broken away and leaning"""
    R = random.Random(seed); B, mort = [], []; h, L, w = .080, .23, .11; hy = .52
    def course(hx, dy, z, j, front=None, cut=None):
        """one ring of bricks round a rectangle; each corner turned by the next course; front(x) = open there; cut(x, y) = fallen from there"""
        for s in (-1, 1):
            for along, half, off in ((0, hx, dy - w / 2), (1, dy, hx - w / 2)):
                a, b = (-half, half) if (j + along) % 2 else (-half + w, half - w); n = max(1, round((b - a) / L)); q = (b - a) / n
                sh = 0
                for k in range(n):
                    t = a + (k + .5) * q; x, y = (t, s * off) if not along else (s * off, t)
                    if not along and s < 0 and front and front(x, q): continue
                    if cut and cut(x, y): continue
                    size = (q - .011, w, h - .011) if not along else (w, q - .011, h - .011)
                    B.append(((cx + x + R.gauss(0, .0022), cy + y + R.gauss(0, .0022), z + h / 2), size, Matrix.Rotation(R.gauss(0, .007), 3, 'Z')))
    top = lambda x, y: 5.35 + .55 * x + .35 * y + .16 * math.sin(x * 9 + 1) + .1 * math.sin(y * 13); z, j = 0, 0
    while z < 6.0:
        if z < 2.05: hx = .92
        else: hx = max(.46, .92 - .046 * int((z - 2.05) / h + 1))       # shoulders: each course set in by a finger
        r = .46; op = (lambda x, q, zz=z: abs(x) < (r if zz < .72 else math.sqrt(max(0, r * r - (zz + h / 2 - .72) ** 2)) + .10)) if z < 1.24 else None
        course(hx, hy, z, j, op, (lambda x, y, zz=z: zz + R.gauss(0, .03) > top(x, y)) if z > 4.6 else None); mort.append((z, hx, op)); z += h; j += 1
    a0 = 11; arch = [((cx + .515 * math.cos(math.pi * (k + .5) / a0), cy - hy + w / 2 - .012, .72 + .515 * math.sin(math.pi * (k + .5) / a0)), (.21, w + .03, math.pi * .515 / a0 - .012), Matrix.Rotation(-math.pi * (k + .5) / a0, 3, 'Y')) for k in range(a0)]
    V, Fc = [], []; prof = [(z_, hx_) for z_, hx_, _ in mort if z_ < 5.0]                      # the mortar the bricks stand in, a finger behind their faces
    for z_, hx_ in prof: V += [(cx + sx * (hx_ - .014), cy + sy * (hy - .014), z_ + .04) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for k in range(len(prof) - 1):
        for e in range(4):
            if e == 0 and prof[k][0] < 1.24: continue
            a, b = 4 * k + e, 4 * k + (e + 1) % 4; Fc.append((a, b, b + 4, a + 4))
    P = [stones(M, 'brickb', B + arch, seed, .006, 1.1), skin(M, 'cinder', V, Fc, 1.1)]
    P += [box(M, 'cinder', (1.66, .10, 1.26), (cx, cy + hy - .20, .63), .01, 1), box(M, 'cinder', (1.0, .9, .05), (cx, cy - .05, .03), .01, 1)] + [box(M, 'cinder', (.05, .9, 1.24), (cx + s * .60, cy, .62), .008, 1) for s in (-1, 1)] + [box(M, 'ash', (2.1, .62, .14), (cx, cy - hy - .24, .07), .03, 2), box(M, 'ash', (2.04, .26, .11), (cx, cy - hy - .06, 1.42), .02, 2)]
    return P


def mr_burnthouse():
    """a house of Cinderholt: only the brick chimney and hearth stood; the frame is charcoal"""
    M = Lz(); P = []; W, D = 6.6, 5.4; R = random.Random(7); P += [stones(M, 'ash', courses(-W / 2, W / 2, ragged(1.2, .9, 3, 1.2), .5, .5, .26, lambda x, z: abs(x + .4) < .6, 3), 3), at(stones(M, 'ash', courses(-W / 2, W / 2, ragged(1.5, 1.1, 6, 1.2), .5, .5, .26, None, 4), 4), (0, D, 0))] + [at(stones(M, 'ash', courses(-D / 2 + .25, D / 2 - .25, ragged(1.4, 1.2, 8 + s, 1.2), .5, .5, .26, None, 6 + s), 6 + s), (s * (W / 2 - .25), D / 2, 0), RZ(90)) for s in (-1, 1)]
    for x, y, h, l in ((-W / 2 + .3, .1, 3.1, .1), (W / 2 - .3, .1, 2.2, -.1), (-W / 2 + .3, D - .1, 2.7, .05), (W / 2 - .3, D - .1, 3.3, 0), (0, D - .1, 1.8, .2)): P.append(beam(M, (x, y, -.1), (x + l, y + l, h), .22))
    P += [beam(M, (-W / 2 + .3, .1, 3.05), (.6, D * .4, .25), .20), beam(M, (W / 2 - .3, D - .1, 3.2), (-W / 2 + .4, D - .1, 2.7), .20), beam(M, (.4, D - .2, 2.9), (1.4, 1.0, .2), .17), beam(M, (-1.8, 3.8, .2), (1.2, 2.4, .32), .19), beam(M, (-2.2, 1.4, .15), (-.6, 3.6, .25), .16)]
    P += brickstack(M, 1.8, D - .75, 7) + [at(fallen(M, 'brickb', 34, 1.0, .8, 8, (.23, .11, .072)), (1.7, D - 1.7, 0)), at(fallen(M, 'cinder', 40, 2.4, 1.9, 5, (.40, .26, .16)), (-.3, D / 2, 0))] + [at(boulder(M, 'molten', (.07, .06, .03), k, 2, .4), (R.gauss(-.3, 1.0), D / 2 + R.gauss(0, .8), .26)) for k in range(12)]
    return done([at(o, (0, -D / 2, 0)) for o in P], 'a burnt house', dir=(-.55, -1, .5))


# ---------------------------------------------------------------- the Ossuary, under the abbey. Passages are 4 m wide inside, 3.7 m to the crown of the vault, in 4 m bays
def ribvault(M, y0, y1, w=2.0, zs=2.1, H=1.6, m='blkd'):
    """a barrel of cut stones over a passage along Y, its courses staggered"""
    n = 13; B = []; R = random.Random(int(y0 * 10) + 3); L = y1 - y0; ks = max(1, int(L / .8))
    for i in range(n):
        a = math.pi * (i + .5) / n; r = (w + .30, H + .30)
        for k in range(ks + 1):
            u0 = max(y0, y0 + (k - (.5 if i % 2 else 0)) * L / ks); u1 = min(y1, y0 + (k + 1 - (.5 if i % 2 else 0)) * L / ks)
            if u1 - u0 < .08: continue
            t = math.atan2(math.sin(a) * r[0], math.cos(a) * r[1]); B.append(((math.cos(a) * r[0], (u0 + u1) / 2, zs + math.sin(a) * r[1]), (math.pi * (r[0] + r[1]) / 2 / n + .035, u1 - u0 - .014, .56 + .05 * R.random()), Matrix.Rotation(-(a - math.pi / 2) * (r[1] / r[0]) ** .3, 3, 'Y')))
    return stones(M, m, B, int(y0) + 5, .02)


def flags(M, x0, x1, y0, y1, seed=1, q=.8):
    R = random.Random(seed); B = []; ny = max(1, round((y1 - y0) / q))
    for j in range(ny):
        x = x0 - (q * .5 if j % 2 else 0)
        while x < x1 - .02:
            w = q * (.8 + .5 * R.random()); a, b = max(x, x0), min(x + w, x1)
            if b - a > .06: B.append((((a + b) / 2, y0 + (j + .5) * (y1 - y0) / ny, -.10 + R.random() * .018), (b - a - .012, (y1 - y0) / ny - .012, .2), Matrix.Rotation(R.gauss(0, .006), 3, 'Z')))
            x += w
    return stones(M, 'blk', B, seed, .018)


def skull(M, p, yaw=0, k=1.):
    """a skull, small: dome, brow, sockets, the teeth a dark line"""
    V, Fc = [], []; n, m = 12, 8
    for j in range(m + 1):
        t = math.pi * j / m
        for i in range(n):
            a = TAU * i / n; x, y, z = math.sin(t) * math.cos(a) * .072, math.sin(t) * math.sin(a) * .092, math.cos(t) * .078; f = max(0, -y / .092)
            if z < -.01: x *= 1 - .30 * f - .12; y += -.012 * f; z *= 1.25
            V.append((x, y, z + .085))
    for j in range(m):
        for i in range(n): a, b = j * n + i, j * n + (i + 1) % n; Fc.append((a, a + n, b + n, b))
    return move([skin(M, 'bone', V, Fc, 2, True)] + [at(turned(M, 'dark', [(0, .012), (.013, .009), (.019, 0)], (0, 0, 0), None, 8), (s * .029, -.081, .083), RX(90) @ RY(s * 14)) for s in (-1, 1)] + [box(M, 'dark', (.014, .006, .016), (0, -.092, .054), 0, 1), box(M, 'dark', (.05, .006, .005), (0, -.076, .014), 0, 1)], p, RZ(yaw) @ Matrix.Scale(k, 4))


def longbone(M, p, q, r=.014):
    p, q = Vector(p), Vector(q); d = (q - p).normalized(); return [pipe(M, 'bone', [tuple(p), tuple(q)], r)] + [at(boulder(M, 'bone', (r * 1.9, r * 1.6, r * 1.7), 3, 1, .1, 0, -1), tuple(c)) for c in (p, q)]


def niches(M, s, y0, y1, seed):
    """a passage wall on side s: cut stone with three shelves of the dead let into it"""
    R = random.Random(seed); P, L = [], y1 - y0; hole = lambda x, z: abs(abs(x) - .98) < .78 and any(a < z < a + .52 for a in (.42, 1.12)); o = stones(M, 'blkd', courses(-L / 2, L / 2, lambda x: 2.24, .6, .62, .36, hole, seed), seed, .025); P.append(at(o, (s * 2.32, (y0 + y1) / 2, 0), RZ(90)))
    P.append(box(M, 'dark', (.06, L, 2.2), (s * 2.86, (y0 + y1) / 2, 1.1), 0, 1))
    for c in (-.98, .98):
        for z in (.40, 1.10):
            y = (y0 + y1) / 2 + c; P.append(box(M, 'blkd', (.66, 1.62, .06), (s * 2.52, y, z), .01, 1, uv=.7)); k = R.random()
            if k < .50:                                                  # one laid out in what is left of a shroud
                V, Fc, n, m = [], [], 9, 16
                for j in range(m + 1):
                    t = j / m; g = .10 + .09 * math.sin(math.pi * min(1, t * 1.15)) + .03 * math.sin(t * 9); h = .06 + .11 * math.sin(math.pi * min(1, .15 + t * .9)) + .02 * math.sin(t * 11)
                    for i in range(n): a = math.pi * i / (n - 1); V.append((s * 2.50 + math.cos(a) * g, y - .66 + 1.32 * t, z + .03 + math.sin(a) * h))
                for j in range(m):
                    for i in range(n - 1): a = j * n + i; Fc += [(a, a + 1, a + n + 1, a + n), (a, a + n, a + n + 1, a + 1)]
                P += [skin(M, 'net', V, Fc, 1.5, True)] + skull(M, (s * 2.48, y + .70 * (1 if k < .25 else -1), z + .04), s * -90, 1.1)
            elif k < .88: P += [o for i in range(7) for o in skull(M, (s * (2.42 + .16 * R.random()), y - .64 + .21 * i, z + .03 + (.13 if i % 3 == 1 else 0)), s * -90 + R.gauss(0, 16), .95)] + [o for i in range(9) for o in longbone(M, (s * 2.42, y - .6 + .14 * i, z + .05), (s * 2.70, y - .56 + .14 * i, z + .06 + .03 * R.random()))]
    return P


def candle(M, p, n=5, seed=1):
    R = random.Random(seed); P = []
    for i in range(n): h = .08 + .22 * R.random(); x, y = p[0] + R.gauss(0, .09), p[1] + R.gauss(0, .07); P += [turned(M, 'wax', [(0, 0), (.05, 0), (.036, .02), (.031, h * .7), (.028, h), (0, h - .01)], (x, y, p[2]), None, 9)] + flames(M, x, y, p[2] + h, .085, 1, .02)
    return P


def bay(seed, shelf=(1, 1), light=False):
    def f():
        M = Lz(); P = [flags_ for flags_ in []]; P = [flags(M, -2.2, 2.2, -2.0, 2.0, seed), box(M, 'blkd', (4.7, 4.0, .04), (0, 0, -.095), 0, 1, uv=.7), ribvault(M, -2.0, 2.0)]
        for s, on in zip((-1, 1), shelf): P += niches(M, s, -2.0, 2.0, seed + 3 * s) if on else [at(stones(M, 'blkd', courses(-2, 2, lambda x: 2.24, .6, .62, .36, None, seed + s), seed + s, .025), (s * 2.32, 0, 0), RZ(90))]
        P += [arc(M, 'blk', 0, 2.1, 4.0, 1.6, .5, .34, 17, -1.98, 1, seed)] + [stones(M, 'blk', [((s * 2.0, -1.98, .36 * k + .18), (.36, .5, .345), None) for k in range(6)], seed + 9, .025) for s in (-1, 1)]
        if light: P += candle(M, (-1.72, .9, 0), 7, 3) + candle(M, (1.74, -.9, 0), 5, 5)
        return done(P, 'a bay of the Ossuary', dir=(-.1, -1, .15))
    return f


mr_oss, mr_oss_b, mr_oss_c = bay(3, (1, 1)), bay(8, (0, 1), True), bay(12, (1, 0))


def mr_oss_cross():
    """where passages meet: 8 m square, a groined vault on four piers, open on all four sides (mr_oss_plug closes one)"""
    M = Lz(); P = []; P += [flags(M, -4, 4, -4, 4, 5), box(M, 'blkd', (8, 8, .04), (0, 0, -.095), 0, 1, uv=.7)]; zs, H, w = 2.1, 1.6, 2.0
    for a in (-1, 1):
        for b in (-1, 1):
            P += [stones(M, 'blkd', [((a * (2.0 + .5 + 1.0 * i), b * (2.0 + .5 + 1.0 * j), .20 + .40 * k), (.985, .985, .388), None) for i in (0, 1) for j in (0, 1) for k in range(12) if i == 0 or j == 0 or k > 9], 3 + a + b, .03), stones(M, 'blk', [((a * 2.02, b * 2.02, .36 * k + .18), (.44, .44, .345), Matrix.Rotation(math.pi / 4, 3, 'Z')) for k in range(6)], 4 + a * b, .03)]
    V, Fc, n = [], [], 28                                               # the vault: two barrels cut into each other
    zz = lambda x, y: zs + H * math.sqrt(max(0, 1 - min(1, (min(abs(x), abs(y)) / w)) ** 2))
    ck = lambda i: (lambda c: c if abs(c) >= w else w * math.sin(c / w * math.pi / 2))(-4 + 8 * i / (n * 2))   # finer where the vault springs
    for j in range(n * 2 + 1):
        for i in range(n * 2 + 1): x, y = ck(i), ck(j); V.append((x, y, zz(x, y) if min(abs(x), abs(y)) <= w else 4.4))
    N = n * 2 + 1
    for j in range(n * 2):
        for i in range(n * 2):
            x, y = -4 + 8 * (i + .5) / (n * 2), -4 + 8 * (j + .5) / (n * 2)
            if min(abs(x), abs(y)) < w: a = j * N + i; Fc.append((a, a + N, a + N + 1, a + 1))
    vt = C.mesh_obj('vt', V, Fc, M['blkd'], True); L = (vt.data.uv_layers[0] if vt.data.uv_layers else vt.data.uv_layers.new(name='UVMap')).data; arc_ = lambda t: 1.8 * math.asin(max(-1, min(1, t / w)))
    for p in vt.data.polygons:                                          # the stones laid round each barrel at their true size
        cx = sum(V[k][0] for k in p.vertices) / 4; cy = sum(V[k][1] for k in p.vertices) / 4; ax = abs(cx) < abs(cy)
        for li in p.loop_indices: v = V[vt.data.loops[li].vertex_index]; L[li].uv = (v[1] * .7, arc_(v[0]) * .7) if ax else (v[0] * .7, arc_(v[1]) * .7)
    P.append(vt)
    for s in (-1, 1): Q = [(s * t, t, zz(t, t) - .07) for t in [-2 + 4 * i / 20 for i in range(21)]]; P.append(limb(M, 'blk', Q, [.11] * 21, 6, 0, 2))
    P += [turned(M, 'blk', [(0, 3.40), (.18, 3.44), (.24, 3.56), (.2, 3.68)], (0, 0, 0), None, 16)] + [arc(M, 'blk', 0, 2.1, 4.0, 1.6, .5, .34, 17, 0, 1, 3)] * 0
    for a, b in ((-1, -1), (1, 1)): P += candle(M, (a * 1.72, b * 1.72, 0), 8, 4 + a)
    return done(P, 'where the passages meet', dir=(-.1, -1, .15))


def mr_oss_plug():
    """a passage end walled up with the dead: skulls and long bones laid in courses, a cross of them in the middle"""
    M = Lz(); P = [box(M, 'dark', (4.2, .1, 3.8), (0, .55, 1.9), 0, 1)]; R = random.Random(5); prof = lambda z: 2.0 if z < 2.1 else 2.0 * math.sqrt(max(0, 1 - ((z - 2.1) / 1.6) ** 2)); z, j = 0, 0
    while z < 3.62:
        w = prof(z + .06)
        if j % 3 == 0:
            n = int(2 * w / .165)
            for i in range(n): x = -w + .08 + (2 * w - .16) * i / max(1, n - 1); P += skull(M, (x + R.gauss(0, .006), -.02 + R.gauss(0, .012), z), R.gauss(0, 8), 1.05)
            z += .17
        else:
            n = int(2 * w / .072)
            for i in range(n): x = -w + .03 + (2 * w - .06) * i / max(1, n - 1); P += [turned(M, 'bone', [(0, -.05), (.024, -.044), (.035, -.018), (.033, .03)], (x, -.02 + R.gauss(0, .01), z + .03), RX(-90), 6)]
            z += .078
        j += 1
    P += [at(o, (0, -.09, 0)) for y, zq in [(0, 0)] for k in range(9) for o in skull(M, (0, 0, .95 + .16 * k), 0, 1.1)] + [at(o, (0, -.09, 0)) for k in (-3, -2, -1, 1, 2, 3) for o in skull(M, (.165 * k, 0, 1.75), 0, 1.1)]
    return done(P, 'a wall of the dead', dir=(-.2, -1, .1))


def mr_oss_door():
    """a passage end of plain stone, for where he comes in: the foot of the stair going up into grey light"""
    M = Lz(); P = []; P += [stones(M, 'blkd', [((0, .20 + .36 * k, (.24 * (k + 1)) / 2), (2.5, .38, .24 * (k + 1)), None) for k in range(9)], 4, .03), stones(M, 'blkd', courses(-2.1, 2.1, lambda x: 3.8, .5, .66, .38, lambda x, z: abs(x) < 1.27 and z < 3.3, 6), 6, .03), arc(M, 'blk', 0, 2.2, 2.54, 1.1, .6, .3, 13, -.02, 1, 3)] + [at(stones(M, 'blkd', courses(0, 3.4, lambda x: 4.2, .5, .66, .38, None, 8 + s), 8 + s, .03), (s * 1.52, 0, 0), RZ(90)) for s in (-1, 1)]
    P += [mesh(M, 'daylight' if 'daylight' in F.Lazy.MAKE else 'page', [[(-1.3, 3.3, 2.1), (1.3, 3.3, 2.1), (1.3, 3.3, 4.2), (-1.3, 3.3, 4.2)]], 1)]
    return done(P, 'the foot of the stair', dir=(-.1, -1, .1))


F.Lazy.MAKE['daylight'] = lambda: glow('mr_daylight', (.35, .4, .42), (.62, .70, .74), .55)


def mr_oss_hall():
    """the Charnel Hall, 24 m across: sixteen piers round a pit of a floor, a ring aisle behind them, a domed vault, its walls banked with bones; the way in is at -Y"""
    M, P = Lz(), []; R0, R1, n = 9.4, 12.6, 16; R = random.Random(3); fl = []
    for i in range(-17, 18):
        for k in range(-17, 18):
            x, y = i * .78 + (.39 if k % 2 else 0), k * .78
            if math.hypot(x, y) < R1 + .4: fl.append(((x, y, -.10 + R.random() * .018), (.768, .768, .2), None))
    P.append(stones(M, 'blk', fl, 6, .018)); B = []; z = 0
    for j in range(10):
        m = 92
        for i in range(m):
            a = TAU * (i + .5 * (j % 2)) / m
            if abs(math.atan2(math.sin(a + math.pi / 2), math.cos(a + math.pi / 2))) < math.asin(2.05 / R1) and j < 9: continue
            B.append(((math.cos(a) * (R1 + .3), math.sin(a) * (R1 + .3), .21 + .42 * j), (.6, TAU * (R1 + .3) / m - .012, .408), Matrix.Rotation(a, 3, 'Z')))
    P.append(stones(M, 'blkd', B, 4, .025))
    # the bed the floor is laid in and the core of the wall behind its face, so a joint is dark mortar and not a hole
    P += [turned(M, 'blkd', [(0, -.022), (R1 + .5, -.022)], (0, 0, 0), None, 48)]; ga = math.asin(2.05 / R1); cn = 60; ca = [-math.pi / 2 + ga + (TAU - 2 * ga) * i / cn for i in range(cn + 1)]
    P.append(skin(M, 'blkd', [(math.cos(a) * (R1 + .035), math.sin(a) * (R1 + .035), z) for z in (0, 4.35) for a in ca], [(i, i + cn + 1, i + cn + 2, i + 1) for i in range(cn)], .7))
    for k in range(n):
        a = TAU * (k + .5) / n; c = (math.cos(a) * R0, math.sin(a) * R0, 0); rot = RZ(math.degrees(a) + 90)
        P += move([stones(M, 'blk', [((0, 0, .32), (1.3, 1.3, .64), None)], k, .05), turned(M, 'blk', [(.52, .64), (.56, .72), (.50, .82), (.42, .90), (.40, 3.3), (.44, 3.36), (.42, 3.42), (.62, 3.86), (.70, 3.9), (.70, 4.1), (0, 4.1)], (0, 0, 0), None, 14)] + (candle(M, (.0, -.78, 0), 6, k) if k % 2 else []), c, rot)
        a2 = a + TAU / n / 2; w = 2 * R0 * math.sin(math.pi / n) - .9; ht = 1.5; rr = (ht * ht + (w / 2) ** 2) / w if ht > w / 2 else w / 2; top = lambda x: 4.1 + math.sqrt(max(0, (rr + .2) ** 2 - (abs(x) + rr - w / 2) ** 2)); hw = R0 * math.sin(math.pi / n) + .05
        sx = [-hw + 2 * hw * i / 24 for i in range(25)]; sp = [skin(M, 'blkd', [(x, y, z) for x in sx for z in (min(5.72, top(x)), 5.75)], [((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) if y < 0 else (2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2)) for i in range(24)], .7) for y in (-.3, .3)]   # the wall over each arch, both faces
        P += move(sp + [arc(M, 'blk', 0, 4.1, w, 1.5, .8, .40, 13, 0, 1, k)], (math.cos(a2) * R0 * .985, math.sin(a2) * R0 * .985, 0), RZ(math.degrees(a2) + 90))
    V, Fc, m, q = [], [], 64, 14                                        # the ring aisle's vault and the dome over the middle, seen from below
    for j in range(9):
        t = math.pi * j / 8
        for i in range(m): a = TAU * i / m; r = (R0 + R1) / 2 + math.cos(t) * (R1 - R0 + .8) / 2; V.append((math.cos(a) * r, math.sin(a) * r, 4.2 + math.sin(t) * 1.4))
    for j in range(8):
        for i in range(m): a, b = j * m + i, j * m + (i + 1) % m; Fc.append((a, a + m, b + m, b))
    b0 = len(V)
    for j in range(q + 1):
        t = math.pi / 2 * j / q
        for i in range(m): a = TAU * i / m; r = (R0 - .2) * math.cos(t) * (1 - .015 * (i % 4 == 0)) + .001; V.append((math.cos(a) * r, math.sin(a) * r, 5.7 + math.sin(t) * 5.2))
    for j in range(q):
        for i in range(m): a, b = b0 + j * m + i, b0 + j * m + (i + 1) % m; Fc.append((a, a + m, b + m, b))
    P += [skin(M, 'blkd', V, Fc, .7), turned(M, 'blkd', [(R0 - .22, 5.2), (R0 - .30, 5.6), (R0 - .15, 5.75)], (0, 0, 0), None, 64)]
    P += [limb(M, 'blk', [(math.cos(a) * (R0 - .3) * math.cos(t), math.sin(a) * (R0 - .3) * math.cos(t), 5.65 + math.sin(t) * 5.12) for t in [math.pi / 2 * i / 12 for i in range(13)]], [.15] * 13, 6, 0, 1) for a in [TAU * k / 8 for k in range(8)]] + [turned(M, 'blk', [(0, 10.4), (.6, 10.5), (.8, 10.8)], (0, 0, 0), None, 20)]
    for k in range(9):                                                   # bones heaped along the foot of the ring wall
        a = TAU * (k + 1) / 11 - math.pi / 2 + .28; c = (math.cos(a) * (R1 - .55), math.sin(a) * (R1 - .55), 0); Q = []
        for i in range(30): h = .55 * (1 - abs(i - 14.5) / 15); Q += skull(M, (-1.2 + .083 * i + R.gauss(0, .02), -.22 + .5 * R.random() - .0, h * R.random()), R.random() * 360, 1.05)
        for i in range(26): x = -1.2 + 2.4 * R.random(); g = R.random() * TAU; h = .10 + .35 * R.random() * (1 - abs(x) / 1.3); Q += longbone(M, (x, -.1 + .4 * R.random(), h), (x + .36 * math.cos(g), .05 + .2 * math.sin(g), h + .08 * R.gauss(0, 1) + .05), .016)
        P += move(Q + [at(boulder(M, 'bone', (1.25, .5, .5), k, 3, .3), (0, .15, 0))], c, RZ(math.degrees(a) - 90))
    P += [turned(M, 'bronze', [(3.4, 0), (3.42, .02), (3.62, .02), (3.64, 0)], (0, 0, 0), None, 64), turned(M, 'bronze', [(.9, 0), (.92, .02), (1.02, .02), (1.04, 0)], (0, 0, 0), None, 40)] + [at(box(M, 'bronze', (.10, 2.35, .02), (0, 0, 0), .004, 1), (2.22 * math.cos(a), 2.22 * math.sin(a), .010), RZ(math.degrees(a) + 90)) for a in [TAU * i / 8 for i in range(8)]]
    return done(P, 'the Charnel Hall', dir=(-.1, -1, .4))


def mr_tomb():
    """a carved tomb chest, its lid slid aside"""
    M = Lz(); P = []; P += [box(M, 'blkd', (1.3, 2.5, .16), (0, 0, .08), .03, 2, uv=.7), box(M, 'blk', (1.04, 2.2, .72), (0, 0, .52), .025, 2, uv=.7), box(M, 'dark', (.8, 1.96, .02), (0, 0, .885), 0, 1)] + [arc(M, 'blkd', 0, .42, .38, .22, .06, .05, 9, 0, 1, 2)] * 0
    for s in (-1, 1): P += [box(M, 'blkd', (.05, .12, .56), (s * .53, y, .52), .012, 1, uv=.7) for y in (-.96, -.48, 0, .48, .96)]
    lid = [C.loft('ld', [[(x * g, y * h, z) for x, y in ((-.6, -1.2), (.6, -1.2), (.6, 1.2), (-.6, 1.2))] for z, g, h in ((0, 1, 1), (.10, 1, 1), (.17, .86, .94))], M['blk'], cap_end=True, smooth=False, uv=.7), box(M, 'blkd', (.12, 1.7, .05), (0, 0, .19), .01, 1), box(M, 'blkd', (.66, .12, .05), (0, .42, .19), .01, 1)]
    return done(P + move(lid, (.42, .16, .86), RZ(13) @ RY(7)), 'a tomb', dir=(-.6, -1, .6))


def mr_crypt():
    """the way down, in the abbey's graveyard: a low stone house with an iron gate standing open on a black stair"""
    M = Lz(); P = []; g = lambda x: 2.75 + max(0, 1.15 - abs(x) * .62); P += [stones(M, 'blk', courses(-1.95, 1.95, g, .6, .56, .32, lambda x, z: abs(x) < .72 and z < 2.2, 5), 5, .03), arc(M, 'blkd', 0, 1.45, 1.44, .95, .68, .28, 11, -.02, 1, 2)] + [at(stones(M, 'blk', courses(-1.7, 1.7, lambda x: 2.75, .6, .56, .32, None, 7 + s), 7 + s, .03), (s * 1.68, 2.0, 0), RZ(90)) for s in (-1, 1)] + [at(stones(M, 'blk', courses(-1.95, 1.95, g, .5, .56, .32, None, 9), 9, .03), (0, 3.7, 0))]
    for s in (-1, 1): q = [(s * 2.3, -.45, 2.52), (s * 2.3, 4.1, 2.52), (0, 4.1, 3.98), (0, -.45, 3.98)]; P += [at(C.mesh_obj('rf', [Vector(p) + Vector((0, 0, d)) for d in (0, .16) for p in q], [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (3, 2, 6, 7), (0, 3, 7, 4)], M['blkd'], False), (0, 0, 0))]
    P += [box(M, 'dark', (1.5, .05, 2.4), (0, 1.4, 1.2), 0, 1), stones(M, 'blkd', [((0, .30 + .30 * k, -.05 - .16 * k), (1.44, .32, .3), None) for k in range(4)], 3, .02), K.F.box(M, 'blk', (.16, .16, .7), (0, -.2, 4.35), .02, 1) if hasattr(K, 'F') else box(M, 'blk', (.16, .16, .7), (0, -.2, 4.35), .02, 1), box(M, 'blk', (.5, .15, .15), (0, -.2, 4.42), .02, 1)]
    P += move([pipe(M, 'rust', [(.09 + .145 * k, 0, .1), (.09 + .145 * k, 0, 1.95 - .05 * abs(k - 2))], .013) for k in range(5)] + [box(M, 'rust', (.72, .03, .05), (.38, 0, z), .005, 1) for z in (.3, 1.05, 1.7)], (-.72, -.30, 0), RZ(-105)) + candle(M, (1.1, -.6, .0), 6, 4) + candle(M, (-1.2, -.55, .0), 4, 7)
    return done(P, 'the way down to the Ossuary', dir=(-.55, -1, .3))


BUILDERS = {k: v for k, v in globals().items() if k.startswith('mr_') and callable(v)}
if __name__ == '__main__':
    C.run(BUILDERS)
