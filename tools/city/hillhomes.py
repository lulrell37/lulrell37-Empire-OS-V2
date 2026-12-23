"""Three more homes for the hillsides of Empire Hills (owner: "hollywood rich beverly hills vibe"; "a few other hillside homes"): a Mediterranean villa, a white
Georgian with a columned porch, and a long glass house, each with its own pool garden. src/hillsAround.js puts them on their lots.
Fronts face -Y, the gardens and the view are behind (+Y). z = 0 is the level lawn.
    .tools/blender.sh -b -t 3 --python tools/city/hillhomes.py -- hh_villa hh_villa_garden hh_georgian hh_georgian_garden hh_glass hh_glass_garden
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import club as K
import hills as H
import latveria as L
from hills import F, C, bake, flat, glow, pipe, turned, bx, turn, rr, at, room, slab, glazing, clad, bay, balustrade, lounger, ringed, wall_strip, RX, RY, RZ, TAU
from mathutils import Vector

slate = lambda n, t: (lambda: C.pbr('hh_slate%d' % n, asset='Concrete034', tint=t, mix=0.85, rough=0.72, normal=0.9))
F.Lazy.MAKE.update({
    'slate0': slate(0, (0.105, 0.115, 0.13)), 'slate1': slate(1, (0.14, 0.145, 0.155)), 'slate2': slate(2, (0.085, 0.09, 0.105)),
    'limew': lambda: C.pbr('hh_limewash', asset='Bricks101', tint=(0.86, 0.85, 0.81), mix=0.9, rough=0.8, normal=0.9),
    'trimw': lambda: flat('hh_trim', (0.88, 0.87, 0.83), 0.5), 'shut': lambda: flat('hh_shutter', (0.018, 0.022, 0.026), 0.4),
    'poolw': lambda: flat('hh_water', (0.03, 0.30, 0.38), 0.04), 'poolt': lambda: C.pbr('hh_pooltile', asset='Tiles074', tint=(0.10, 0.38, 0.46), mix=0.8, rough=0.25, normal=0.5),
    'drive': lambda: C.pbr('hh_drive', asset='Concrete034', tint=(0.40, 0.36, 0.31), mix=0.8, rough=0.92, normal=0.8), 'hleaf': lambda: flat('hh_hedge_leaf', (0.045, 0.125, 0.030), 0.7),
    'hedge': lambda: flat('hh_hedge', (0.012, 0.036, 0.010), 0.95), 'cush': lambda: flat('hh_cushion', (0.80, 0.76, 0.68), 0.9),
})
CAM = {'dir': (0.55, -1.0, 0.36), 'zoom': 0.92}
BACK = {'dir': (-0.5, 1.0, 0.45), 'zoom': 0.92}
KEEP = ({'origin': (0, 0, 0)}, {'_keep_origin': True})


def up(P, z):
    return turn(P, (0, 0, z))


def hedge(M, a, b, h=1.1, t=0.7, seed=0):
    """a clipped hedge from a to b: a leafy skin over a dark core"""
    r = random.Random(seed)
    a, b = Vector((*a, 0)), Vector((*b, 0))
    d, l = (b - a).normalized(), (b - a).length
    s = Vector((-d.y, d.x, 0))
    P = [at(bx(M, 'hedge', (l, t * 0.86, h * 0.94), (0, 0, 0), 0.08), tuple((a + b) / 2 + Vector((0, 0, h * 0.47))), RZ(math.degrees(math.atan2(d.y, d.x))))]
    vs, fs = [], []
    n = int(l * (h * 2 + t) * 95)
    for _ in range(n):
        u, q = r.random() * l, r.random() * (2 * h + t)
        if q < h: c, nn = a + d * u + s * (t / 2) + Vector((0, 0, q)), s
        elif q < 2 * h: c, nn = a + d * u - s * (t / 2) + Vector((0, 0, q - h)), -s
        else: c, nn = a + d * u + s * (q - 2 * h - t / 2) + Vector((0, 0, h)), Vector((0, 0, 1))
        e = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(0, 1)))
        e = (e - nn * e.dot(nn) * 0.55).normalized() * r.uniform(0.07, 0.11)
        w = nn.cross(e).normalized() * r.uniform(0.026, 0.042)
        k = len(vs)
        c = c + nn * 0.012
        vs += [tuple(c - e * 0.3), tuple(c + e * 0.4 + w), tuple(c + e), tuple(c + e * 0.4 - w)]
        fs.append((k, k + 1, k + 2, k + 3) if w.cross(e).dot(nn) > 0 else (k + 3, k + 2, k + 1, k))
    P.append(C.mesh_obj('hl', vs, fs, M['hleaf']))
    return P


def pool(M, x0, y0, x1, y1, z=0.14, r=0.3, m='stone'):
    """a pool set in its paving: a stone lip, tiled sides, water a hand below, steps in one corner, lights under the water"""
    inn, out = rr(x0, y0, x1, y1, r, 0, 8), rr(x0 - 0.4, y0 - 0.4, x1 + 0.4, y1 + 0.4, r + 0.3, 0, 8)
    P = [ringed(M, 'stone', out, inn, z + 0.03), wall_strip(M, 'stone', out, z - 0.05, z + 0.03), wall_strip(M, 'poolt', inn, z - 0.4, z + 0.03, out=False)]
    n, q = len(inn), r + 0.3
    for cx, cy, sx, sy in ((x0 - .4, y0 - .4, 1, 1), (x1 + .4, y0 - .4, -1, 1), (x1 + .4, y1 + .4, -1, -1), (x0 - .4, y1 + .4, 1, -1)):   # the paving round its rounded corners
        a = sorted([p for p in out if -1e-4 < (p[0] - cx) * sx < q + 1e-3 and -1e-4 < (p[1] - cy) * sy < q + 1e-3], key=lambda p: math.atan2((p[1] - cy) * sy, (p[0] - cx) * sx))
        for i in range(len(a) - 1):
            t = [(cx, cy, z), (a[i][0], a[i][1], z), (a[i + 1][0], a[i + 1][1], z)]
            P.append(C.mesh_obj('corner', t if sx * sy > 0 else t[::-1], [(0, 1, 2)], M[m]))
    P.append(C.mesh_obj('water', [(p[0], p[1], z - 0.09) for p in inn], [tuple(range(n))], M['poolw']))
    for k in range(3):
        P.append(pipe(M, 'chrome', [(x0 + 0.5 + k * 0.0, y0 + 0.9 + q, z + 0.03) for q in (0,)] + [(x0 + 0.5, y0 + 0.9, z + 0.75), (x0 + 0.05, y0 + 0.9, z + 0.8), (x0 - 0.3, y0 + 0.9, z + 0.7), (x0 - 0.35, y0 + 0.9, z + 0.03)], 0.02, True) if k == 0 else None)
    return [p for p in P if p]


def paving(M, x0, y0, x1, y1, hole=None, z=0.14, m='pave', step=1.2):
    """a paved terrace with open joints, round a pool if there is one"""
    P = []
    X = sorted({x0, x1, *([hole[0], hole[2]] if hole else [])})
    Y = sorted({y0, y1, *([hole[1], hole[3]] if hole else [])})
    for a, b in zip(X, X[1:]):
        for c, d in zip(Y, Y[1:]):
            if hole and a >= hole[0] - 1e-6 and b <= hole[2] + 1e-6 and c >= hole[1] - 1e-6 and d <= hole[3] + 1e-6:
                continue
            P.append(bx(M, m, (b - a, d - c, 0.5), ((a + b) / 2, (c + d) / 2, z - 0.25), 0.0, 1.4))
    ins = lambda x, y: hole and hole[0] - 0.05 < x < hole[2] + 0.05 and hole[1] - 0.05 < y < hole[3] + 0.05
    for vert in (0, 1):
        a0, a1, b0, b1 = (x0, x1, y0, y1) if vert else (y0, y1, x0, x1)
        for k in range(1, int((a1 - a0) / step)):
            q = a0 + k * step
            cut = [(hole[1], hole[3]) if vert else (hole[0], hole[2])] if hole and ((hole[0] < q < hole[2]) if vert else (hole[1] < q < hole[3])) else []
            s = b0
            for c, d in cut + [(b1, b1)]:
                if c - s > 0.1:
                    P.append(bx(M, 'soilc', (0.012, c - s, 0.003) if vert else (c - s, 0.012, 0.003), (q, (s + c) / 2, z + 0.0015) if vert else ((s + c) / 2, q, z + 0.0015), 0.0))
                s = d
    return P


def parasol(M, x, y, z, m='canvas', r=1.5):
    P = [pipe(M, 'beam', [(x, y, z), (x, y, z + 2.6)], 0.028), turned(M, 'stone', [(0, 0), (0.28, 0), (0.28, 0.07), (0.06, 0.1), (0, 0.1)], (x, y, z), segs=20)]
    n = 8
    ring = lambda k, h: [(x + r * k * math.cos(TAU * (i + .5) / n), y + r * k * math.sin(TAU * (i + .5) / n), z + h) for i in range(n)]
    P.append(C.loft('par', [ring(1, 2.10), ring(1, 2.22), ring(0.5, 2.48), ring(0.03, 2.66)], M[m], cap_end=True, smooth=False))
    P.append(C.loft('par', [ring(0.03, 2.63), ring(0.5, 2.45), ring(0.99, 2.19)], M[m], smooth=False))
    return P + [pipe(M, 'beam', [(x, y, z + 2.1), (x + r * 0.9 * math.cos(TAU * (i + .5) / n), y + r * 0.9 * math.sin(TAU * (i + .5) / n), z + 2.2)], 0.009) for i in range(n)]


def tub(M, x, y, z, seed=0, tree=False):
    P = [turned(M, 'stone', [(0, 0), (0.24, 0), (0.27, 0.05), (0.23, 0.1), (0.31, 0.44), (0.36, 0.5), (0.34, 0.55), (0.29, 0.53), (0.27, 0.48), (0, 0.48)], (x, y, z), segs=24)]
    if tree:
        P += [pipe(M, 'beam', [(x, y, z + 0.45), (x + 0.02, y, z + 1.1), (x, y, z + 1.5)], 0.028)] + F.shrub(M, (x, y, z + 1.3), 0.42, 0.8, seed=seed, n=60)
    else:
        P += F.shrub(M, (x, y, z + 0.46), 0.36, 0.6, seed=seed, n=46)
    return P


# ---------------------------------------------------------------- the villa
def hh_villa():
    M, P = F.Lazy(), []
    B, e, e2, Z = K.B, 6.6, 3.9, 3.35
    W = lambda x, w=1.25, s=0.75, sp=2.35, k='w', what='plain': (x, w, s, sp, k, what, 3)
    def face(x0, x1, ztop, low, high, seed, base=True, door=None):
        """one wall: openings below, smaller ones above (built as if on the ground, then lifted a storey)"""
        ops = [(o[0] - o[1] / 2, o[0] + o[1] / 2, o[2], o[3], 'round') for o in low] + [(o[0] - o[1] / 2, o[0] + o[1] / 2, o[2] + Z, o[3] + Z, 'round') for o in high] + ([(door - 1.2, door + 1.2, B, 2.55, 'round')] if door is not None else [])
        Q = [L.wall(M, 'white', x0, x1, -0.3, ztop, ops, 0.0, 0.4, 1.8)]
        for k, o in enumerate(low): Q += K.opening(M, o, seed + k)
        for k, o in enumerate(high): Q += up(K.opening(M, o, seed + 20 + k), Z)
        x = x0
        for a, b in sorted((o[0] - o[1] / 2 - 0.17, o[0] + o[1] / 2 + 0.17) for o in low + ([(door, 2.6, B)] if door is not None else []) if o[2] < 0.5) + [(x1, x1)]:
            if base and a - x > 0.05: Q.append(bx(M, 'stone', (a - x, 0.09, 0.55), ((a + x) / 2, 0.0, 0.12), 0.02))
            x = b
        return Q
    # ---- the main block, two storeys: x -10..6, y -6..6
    P += turn(face(-10, 6, e, [W(-8, 1.1), W(-5.2, 1.5, 0.6, 2.5, 'w', 'lounge'), W(4.0, 1.5, 0.6, 2.5, 'w', 'dining')], [W(-8, .95, .55, 1.7), W(-5.2, 1.1, .55, 1.75), W(-1.2, 1.5, B, 1.9, 'd'), W(4.0, 1.1, .55, 1.75)], 1, door=-1.2), (0, -6, 0))
    P += turn(face(-6, 10, e, [W(-4.2, 2.0, B, 2.35, 'd', 'dining'), W(-0.6, 2.0, B, 2.35, 'd', 'lounge'), W(3.0, 2.0, B, 2.35, 'd', 'lounge'), W(7.6, 1.4, .7, 2.4, 'w', 'wood')], [W(-4.2, 1.3, B, 1.85, 'd'), W(-0.6, 1.3, B, 1.85, 'd'), W(3.0, 1.3, B, 1.85, 'd'), W(7.6, 1.0, .55, 1.75)], 5), (0, 6, 0), 180)
    P += turn(face(-6, 6, e, [W(-3, 1.2), W(2.6, 1.5, .6, 2.5, 'w', 'wood')], [W(-3, 1.0, .55, 1.7), W(2.6, 1.0, .55, 1.7)], 9), (-10, 0, 0), -90)
    P += turn(face(-6, 6, e, [], [W(-3, 1.0, .75, 1.75), W(3, 1.0, .75, 1.75)], 13), (6, 0, 0), 90)
    # ---- the front door, deep in a stone frame, a balcony over it
    P += turn(K.front_door(M, 0), (-1.2, -6.02, 0)) + [bx(M, 'stone', (4.0, 1.2, 0.16), (-1.2, -6.6, 0.06), 0.03), bx(M, 'stone', (4.8, 1.8, 0.12), (-1.2, -6.8, -0.02), 0.03)]
    P += slab(M, 'stone', -3.0, -7.0, 0.6, -5.9, 0.05, Z + B - 0.22, Z + B - 0.04)
    for q in (-2.6, 0.2): P.append(C.loft('br', [[(q - 1.2 * 0 + a, -6.0 - d, h) for d, h in ((0, Z - .62), (0, Z - .08), (.85, Z - .08), (.8, Z - .2), (.25, Z - .32))] for a in (-.08, .08)], M['stone'], cap_start=True, cap_end=True, smooth=False))
    iron = lambda pts, h: [pipe(M, 'iron', [(x, y, h + 1.0) for x, y in pts], 0.022), pipe(M, 'iron', [(x, y, h + 0.08) for x, y in pts], 0.014)] + [pipe(M, 'iron', [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, h), (a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, h + 1.0)], 0.009) for a, b in zip(pts, pts[1:]) for n in [max(2, round(math.hypot(b[0] - a[0], b[1] - a[1]) / 0.13))] for k in range(n + 1)]
    P += iron([(-2.95, -6.0), (-2.95, -6.94), (0.55, -6.94), (0.55, -6.0)], Z + B - 0.04)
    # ---- the low wing: kitchen and garages, x 6..17, y -3.5..7
    P += turn(face(6, 17, e2, [W(8.0, 1.2, .8, 2.2)], [], 17), (0, -3.5, 0))
    for c in (11.0, 14.6):                                    # two timber garage doors under flat arches
        P += [bx(M, 'oakd', (2.7, 0.1, 2.35), (c, -3.56, 1.2), 0.01)] + [bx(M, 'oakd', (0.6, 0.05, 0.62), (c - 1.02 + .68 * i, -3.62, 0.5 + .74 * j), 0.03) for i in range(4) for j in range(2)] + [bx(M, 'pane', (0.52, 0.02, 0.36), (c - 1.02 + .68 * i, -3.62, 2.05), 0.004) for i in range(4)] + [bx(M, 'beam', (3.2, 0.2, 0.28), (c, -3.58, 2.52), 0.03)] + [bx(M, 'stone', (0.22, 0.14, 2.6), (c + s * 1.5, -3.55, 1.2), 0.02) for s in (-1, 1)]
    P += turn(face(-17, -6, e2, [W(-14.4, 2.0, B, 2.2, 'd', 'dining'), W(-10.6, 2.0, B, 2.2, 'd', 'dining'), W(-7.6, 1.1, .8, 2.2)], [], 19), (0, 7, 0), 180)
    P += turn(face(-3.5, 7, e2, [W(0, 1.2, .8, 2.2), W(4, 1.2, .8, 2.2)], [], 23), (17, 0, 0), 90)
    P += turn([L.wall(M, 'white', -7, -6, -0.3, e2, [], 0, 0.3, 1.8)], (6, 0, 0), -90)
    # ---- roofs
    r, zr = K.hip(M, -10, -6, 6, 6, e, over=0.7, seed=3)
    P += r
    und = lambda x, y, z: x < 6.35 and -6.4 < y < 6.4
    r, _ = K.hip(M, 0, -3.5, 17, 7, e2, over=0.6, seed=6, ends=(0, 1), skip=und, cut=lambda px, py: px < 6.5)
    P += r
    # ---- the stair tower between them, its own little cap
    cx, cy, w = 7.4, -4.4, 3.4
    for k in range(4):
        P += turn([L.wall(M, 'white', -w / 2, w / 2, -0.3, 8.6, [(-.35, .35, 2.0, 3.2, 'round'), (-.35, .35, 5.6, 6.9, 'round')] if k in (0, 1) else [], 0, 0.35, 1.8), bx(M, 'stone', (w + .16, .14, .16), (0, -.02, 7.7), .03)] + ([bx(M, 'roomwall', (.9, .04, 5.6), (0, .5, 4.5), .002)] + [bx(M, 'pane', (.7, .02, 1.7), (0, .25, q), .002) for q in (2.75, 6.4)] if k in (0, 1) else []), (cx + w / 2 * math.sin(math.radians(90 * k)), cy - w / 2 * math.cos(math.radians(90 * k)), 0), 90 * k)
    r, zt = K.hip(M, cx - w / 2, cy - w / 2, cx + w / 2, cy + w / 2, 8.6, pitch=0.5, over=0.5, seed=9)
    P += r + [turned(M, 'stone', [(0, 0), (.14, 0), (.1, .1), (.05, .16), (.1, .3), (0, .44)], (cx, cy, zt - .03), segs=16)]
    # ---- the loggia at the back with a balcony on it
    cs = [-3.0, 0.6, 4.2]
    P += turn(K.arcade(M, cs, 3.0, 2.0, Z - .1, -4.8, 6.0, .45), (0, 9.4, 0), 180)
    for x in (4.65, 1.2, -2.4, -5.85): P += K.column(M, x, 9.4, B, 2.02, .19)
    P += [bx(M, 'white', (10.8, 3.4, .16), (-.6, 7.75, Z - .02), .01), bx(M, 'pave', (11.0, 3.8, .3), (-.6, 7.9, 0), .01, 1.2), bx(M, 'pave', (10.8, 3.5, .06), (-.6, 7.75, Z + .09), .005, 1.2)] + [bx(M, 'beam', (.14, 3.2, .18), (-5.5 + k * .9, 7.7, Z - .18), .01) for k in range(12)]
    P += iron([(-5.95, 6.0), (-5.95, 9.5), (4.75, 9.5), (4.75, 6.0)], Z + .12)
    # ---- chimneys, lanterns, flowers
    for x, y, a, b in ((-7.4, 1.6, 7.0, 10.0), (13.0, 3.0, 4.6, 7.0)):
        P += [bx(M, 'white', (1.2, .85, b - a), (x, y, (a + b) / 2), .03, 1.8), bx(M, 'stone', (1.4, 1.05, .12), (x, y, b), .03)] + [turned(M, 'clay0', [(0, 0), (.15, 0), (.13, .4), (.16, .44), (0, .44)], (x + q, y, b + .05), segs=14) for q in (-.3, .3)]
    for x in (-3.4, 1.0): P += K.lamp(M, x, -6.02, 2.5)
    P += turn(K.vine(M, 0, 0, 0, 5.6, 4, .9, 620), (-9.5, -6.04, 0)) + turn(K.vine(M, 0, 0, 0, 3.4, 6, .8, 420), (16.2, 7.04, 0), 180) + turn(K.vine(M, 0, 0, 0, 3.1, 8, .8, 420), (-5.9, 9.66, 0), 180)
    P += [bx(M, 'roomdark', (15, 5.4, 6), (-2, 0, 3.2), .002), bx(M, 'roomdark', (9.6, 4, 3.4), (11.6, 1.6, 1.8), .002)]
    return bake(P), "A Mediterranean villa on the hill", *KEEP, CAM


def hh_villa_garden():
    M, P = F.Lazy(), []
    P += paving(M, -11, 9.8, 13, 21, (-5.4, 12.4, 6.4, 17.4), m='stone') + pool(M, -5, 12.8, 6, 17)
    for k in range(4): P += lounger(M, 8.8 + (k % 2) * 1.6 * 0 , 11.4 + k * 1.9, .14, 90)
    P += parasol(M, 10.8, 12.4, .14) + parasol(M, 10.8, 16.2, .14)
    for x, y in ((-10.4, 10.4), (-10.4, 20.4), (12.4, 20.4), (0.7, 20.4)): P += tub(M, x, y, .14, int(x * 3 + y), True)
    P += hedge(M, (-12, 22), (14, 22), 1.0, .7, 1) + hedge(M, (-12, 10), (-12, 22), 1.0, .7, 2) + hedge(M, (14, 9), (14, 22), 1.0, .7, 3)
    # the drive court: gravel-coloured paving, a round bed and a fountain bowl
    P += [turned(M, 'drive', [(0, 0), (7.5, 0), (7.5, .095), (0, .095)], (-1.2, -14.5, 0), segs=64), bx(M, 'drive', (18, 5, .1), (8, -8.6, .025), 0, 1.4), bx(M, 'drive', (4.6, 9, .1), (-1.2, -24, .03), 0, 1.4)]
    P += [turned(M, 'stone', [(0, 0), (1.9, 0), (1.9, .42), (1.75, .5), (1.6, .42), (1.6, .25), (0, .25)], (-1.2, -14.5, .05), segs=48), turned(M, 'poolw', [(0, .36), (1.62, .36)], (-1.2, -14.5, .05), segs=32), turned(M, 'stone', [(0, 0), (.3, 0), (.2, .2), (.14, .6), (.2, .9), (.85, 1.1), (.9, 1.18), (.8, 1.16), (.2, 1.02), (.1, 1.3), (.14, 1.5), (0, 1.62)], (-1.2, -14.5, .25), segs=32)]
    for a, b in (((-9.6, -8.6), (-5.0, -8.6)), ((2.4, -8.6 + .0), (5.0, -8.6))): P += hedge(M, a, b, .6, .5, int(a[0]))
    return bake(P), "The villa's pool garden and drive", *KEEP, BACK


# ---------------------------------------------------------------- the Georgian
def slates(M, poly, seed=0):
    """a slate roof slope: courses of thin slates, each lapping the one below. poly: the first two corners are the eave"""
    r, V = random.Random(seed), [Vector(p) for p in poly]
    A = V[0]; ux = (V[1] - A).normalized(); n = ux.cross(V[2] - A).normalized()
    if n.z < 0: n = -n
    vy = n.cross(ux); vy = -vy if vy.z < 0 else vy
    pts = [((q - A).dot(ux), (q - A).dot(vy)) for q in V]; top = max(p[1] for p in pts); c = .30
    vs, fs = [[], [], []], [[], [], []]
    def span(v):
        h = [a[0] + (b[0] - a[0]) * (v - a[1]) / (b[1] - a[1]) for a, b in zip(pts, pts[1:] + pts[:1]) if (a[1] < v) != (b[1] < v)]
        return (min(h), max(h)) if len(h) > 1 else None
    for k in range(int(top / c) + 1):
        v0, v1 = k * c, min(top - .001, (k + 1) * c + .05)
        s0, s1 = span(v0 + .001), span(v1 - .001)
        if not s0 or not s1: continue
        u = s0[0] - (.17 if k % 2 else 0)
        while u < s0[1]:
            w = r.uniform(.27, .36); a, b = max(s0[0], u), min(s0[1], u + w - .006); u += w
            if b - a < .03: continue
            a2, b2 = max(a, min(b, s1[0])), min(b, max(a, s1[1])); m = r.choice((0, 0, 1, 2)); q = len(vs[m]); l = .026 + r.uniform(-.004, .006)
            if b2 - a2 < .004: b2 = a2 + .004
            p = lambda x, y, z: tuple(A + ux * x + vy * y + n * z)
            vs[m] += [p(a, v0, l), p(b, v0, l), p(b2, v1, .006), p(a2, v1, .006), p(a, v0, l - .016), p(b, v0, l - .016)]
            fs[m] += [(q, q + 1, q + 2, q + 3), (q + 4, q + 5, q + 1, q)]
    P = []
    for m in range(3):
        if fs[m]:
            o = C.mesh_obj('slates', vs[m], fs[m], M['slate%d' % m], smooth=False); C.uv_box(o, 1.1); P.append(o)
    T = V if (V[1] - V[0]).cross(V[2] - V[0]).dot(n) > 0 else V[::-1]; k = len(T)
    return P + [C.mesh_obj('und', [tuple(p) for p in T] + [tuple(p - n * .04) for p in reversed(T)], [tuple(range(k)), tuple(range(k, 2 * k))], M['trimw'])]


def slate_hip(M, x0, y0, x1, y1, z, q=.62, over=.35, seed=0):
    x0, y0, x1, y1 = x0 - over, y0 - over, x1 + over, y1 + over
    h = min(x1 - x0, y1 - y0) / 2; yc = (y0 + y1) / 2; a, b, zr = x0 + h, x1 - h, z + h * q
    P = slates(M, [(x0, y0, z), (x1, y0, z), (b, yc, zr), (a, yc, zr)], seed) + slates(M, [(x1, y1, z), (x0, y1, z), (a, yc, zr), (b, yc, zr)], seed + 1) + slates(M, [(x0, y1, z), (x0, y0, z), (a, yc, zr)], seed + 2) + slates(M, [(x1, y0, z), (x1, y1, z), (b, yc, zr)], seed + 3)
    for s, t in (((x0, y0, z), (a, yc, zr)), ((x0, y1, z), (a, yc, zr)), ((x1, y0, z), (b, yc, zr)), ((x1, y1, z), (b, yc, zr)), ((a, yc, zr), (b, yc, zr))): P.append(pipe(M, 'slate1', [(s[0], s[1], s[2] + .04), (t[0], t[1], t[2] + .04)], .06))
    return P, zr


def cornice(M, x0, x1, z, d=.34):
    """a moulded cornice with its row of little blocks, on a wall facing -Y"""
    pr = [(0, -.42), (-.05, -.42), (-.06, -.30), (-.11, -.26), (-.11, -.16), (-d * .8, -.12), (-d, -.04), (-d, .02), (0, .02)]
    P = [C.loft('cor', [[(x, y, z + h) for y, h in pr] for x in (x0 - d, x1 + d)], M['trimw'], cap_start=True, cap_end=True, smooth=False)]
    n = int((x1 - x0) / .26)
    return P + [bx(M, 'trimw', (.12, .14, .10), (x0 + (k + .5) * (x1 - x0) / n, -.17, z - .20), .006) for k in range(n)]


def sash(M, c, w, s, h, shut=True, lit=.3, seed=0, head=True):
    """a sash window: six panes over six, a stone sill, a keystoned head, panelled shutters thrown back"""
    P = [bx(M, 'pane', (w, .02, h), (c, .20, s + h / 2), .002), bx(M, 'roomwall', (w + .5, .05, h + .4), (c, 2.2, s + h / 2), .002), bx(M, 'roomdark', (w + .5, 2.0, .04), (c, 1.2, s - .1), .0), H.curtain(M, c - w / 2, c - w / 2 + w * .2, s, s + h, .42), H.curtain(M, c + w / 2 - w * .2, c + w / 2, s, s + h, .42)]
    for sd in (-1, 1): P += [bx(M, 'trimw', (.09, .16, h), (c + sd * (w / 2 - .045), .13, s + h / 2), .008), bx(M, 'roomwall', (.05, 2, h + .4), (c + sd * (w / 2 + .25), 1.2, s + h / 2), .0)]
    for z, t in ((s + .05, .10), (s + h - .045, .09), (s + h / 2, .07)): P.append(bx(M, 'trimw', (w, .16, t), (c, .13, z), .008))
    P += [bx(M, 'trimw', (.026, .07, h), (c + w * q, .17, s + h / 2), .004) for q in (-1 / 6, 1 / 6)] + [bx(M, 'trimw', (w, .07, .026), (c, .17, s + h * q), .004) for q in (.25, .75)]
    P.append(bx(M, 'trimw', (w + .34, .26, .10), (c, .0, s - .05), .02))
    if head: P += [C.loft('hd', [[(c - w / 2 - .02, y, s + h), (c + w / 2 + .02, y, s + h), (c + w / 2 + .16, y, s + h + .26), (c - w / 2 - .16, y, s + h + .26)] for y in (-.05, .02)][::-1], M['trimw'], cap_start=True, cap_end=True, smooth=False), C.loft('key', [[(c - .07, y, s + h - .02), (c + .07, y, s + h - .02), (c + .11, y, s + h + .32), (c - .11, y, s + h + .32)] for y in (-.09, .0)][::-1], M['trimw'], cap_start=True, cap_end=True, smooth=False)]
    if shut:
        sw = w * .48
        for sd in (-1, 1):
            x = c + sd * (w / 2 + sw / 2 + .05)
            P += [bx(M, 'shut', (sw, .05, h), (x, -.03, s + h / 2), .006)] + [bx(M, 'shut', (.05, .03, h), (x + q * (sw / 2 - .025), -.06, s + h / 2), .004) for q in (-1, 1)] + [bx(M, 'shut', (sw, .03, .07), (x, -.06, s + z), .004) for z in (.035, h * .5, h - .035)]
            P += [at(bx(M, 'shut', (sw - .1, .012, .05), (0, 0, 0), .002), (x, -.062, s + .10 + k * .062), RX(-28)) for k in range(int((h - .2) / .062)) if abs(.10 + k * .062 - h * .5) > .06]
    return P


def fluted(M, x, y, z0, z1, r=.36):
    """a tall fluted column with an Ionic head"""
    h, n = z1 - z0, 20
    ring = lambda z, k: [(x + r * k * (1 - (.055 if j % 3 == 1 else .02 if j % 3 == 2 else 0)) * math.cos(TAU * j / (n * 3)), y + r * k * (1 - (.055 if j % 3 == 1 else .02 if j % 3 == 2 else 0)) * math.sin(TAU * j / (n * 3)), z) for j in range(n * 3)]
    P = [C.loft('shaft', [ring(z0 + .36, 1.0), ring(z0 + h * .35, 1.0), ring(z0 + h * .7, .93), ring(z1 - .46, .85)], M['trimw'], smooth=False)]
    P += [bx(M, 'trimw', (r * 2.9, r * 2.9, .14), (x, y, z0 + .07), .01), turned(M, 'trimw', [(0, .14), (r * 1.36, .14), (r * 1.42, .19), (r * 1.34, .24), (r * 1.14, .26), (r * 1.2, .31), (r * 1.1, .36), (0, .36)], (x, y, z0), segs=40), turned(M, 'trimw', [(0, 0), (r * .86, 0), (r * .92, .04), (r * .86, .07), (r * 1.08, .2), (0, .2)], (x, y, z1 - .47), segs=40), bx(M, 'trimw', (r * 2.5, r * 2.5, .09), (x, y, z1 - .045), .01)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            c = [(x + sx * (r * .98 + .15 * (1 - t) * math.cos(t * 13)), y + sy * r * .98, z1 - .24 + .15 * (1 - t) * math.sin(t * 13) * 1.0) for t in [k / 26 for k in range(27)]]
            P.append(pipe(M, 'trimw', c, .026, True))
        P.append(at(turned(M, 'trimw', [(0, 0), (.13, 0), (.10, r * .98), (.13, r * 1.96), (0, r * 1.96)], (0, 0, 0), segs=16), (x + sx * r * .98, y + r * .98, z1 - .24), RX(90)))
    return P


def hh_georgian():
    M, P = F.Lazy(), []
    F1, F2, E = .55, 4.35, 7.7
    LO, HI = (F1 + .75, 2.05), (F2 + .7, 1.65)
    def face(x0, x1, xs, doors=(), seed=0, w=1.15, ztop=E, high=True, corn=True, m='limew', shut=True):
        ops = [(x - w / 2, x + w / 2, LO[0], LO[0] + LO[1]) for x in xs] + ([(x - w / 2, x + w / 2, HI[0], HI[0] + HI[1]) for x in [*xs, *[d[0] for d in doors]]] if high else []) + [(d[0] - d[1] / 2, d[0] + d[1] / 2, F1, F1 + d[2]) for d in doors]
        Q = [L.wall(M, m, x0, x1, -.3, ztop, ops, 0, .35, 1.2)]
        for k, x in enumerate(xs): Q += sash(M, x, w, *LO, shut, seed=seed + k)
        if high:
            for k, x in enumerate([*xs, *[d[0] for d in doors]]): Q += sash(M, x, w, *HI, shut, seed=seed + 20 + k)
        for d in doors:                                          # French doors
            Q += glazing(M, d[0] - d[1] / 2, d[0] + d[1] / 2, F1, F1 + d[2], d[1] / 4) if 0 else []
            n = max(2, round(d[1] / .75)); s = d[1] / n
            Q += [bx(M, 'pane', (d[1], .02, d[2]), (d[0], .2, F1 + d[2] / 2), .002), bx(M, 'trimw', (d[1], .16, .12), (d[0], .13, F1 + d[2] - .06), .01)] + [bx(M, 'trimw', (.085, .14, d[2]), (d[0] - d[1] / 2 + s * k, .14, F1 + d[2] / 2), .008) for k in range(n + 1)] + [bx(M, 'trimw', (s, .1, .36), (d[0] - d[1] / 2 + s * (k + .5), .15, F1 + .18), .01) for k in range(n)] + [bx(M, 'trimw', (d[1], .06, .026), (d[0], .17, F1 + d[2] * q), .003) for q in (.38, .58, .78)]
            Q += turn(K.behind(M, d[0], d[1], F1, F1 + d[2] + .2, 3.6, d[3], seed), (0, .3, 0)) + [bx(M, 'trimw', (d[1] + .5, .1, .3), (d[0], -.03, F1 + d[2] + .17), .02)]
        Q += [bx(M, 'trimw', (x1 - x0, .08, .2), ((x0 + x1) / 2, -.02, F2 - .1), .015)] if high else []
        x = x0
        for a, b in sorted((d[0] - d[1] / 2, d[0] + d[1] / 2) for d in doors) + [(x1, x1)]:
            if a > x: Q.append(bx(M, 'stone', (a - x, .1, F1 + .2), ((a + x) / 2, -.01, F1 / 2 - .1), .015))
            x = b
        return Q + (cornice(M, x0, x1, ztop) if corn else [])
    # ---- the main block x -11..11, y -5.5..5.5
    P += turn(face(-11, 11, [-9, -6.1, 6.1, 9], seed=1), (0, -5.5, 0))
    P += turn(face(-11, 11, [-9.2, 9.2], [(-5.4, 3.0, 2.75, 'dining'), (0, 3.0, 2.75, 'lounge'), (5.4, 3.0, 2.75, 'lounge')], 30), (0, 5.5, 0), 180)
    for s in (-1, 1): P += turn(face(-5.5, 5.5, [-3, 3], seed=50, corn=True), (s * 11, 0, 0), 90 * s)
    P += [bx(M, 'trimw', (.42, .12, E - .2), (s * 10.8, y * 5.53, (E - .2) / 2), .02) for s in (-1, 1) for y in (-1, 1)]
    r, zr = slate_hip(M, -11, -5.5, 11, 5.5, E, .60, .36, 3)
    P += r
    # ---- the portico: four columns two storeys tall, a pediment with a round window, stone steps
    Y = -8.6
    for x in (-3.6, -1.35, 1.35, 3.6): P += fluted(M, x, Y, F1, E - .5)
    P += [bx(M, 'stone', (8.8, 3.6, F1 + .3), (0, -7.15, F1 / 2 - .15), .02, 1.4)] + [bx(M, 'stone', (6.4 + .5 * k, .4, .15), (0, -9.1 - .36 * k, F1 - .19 - .14 * k), .015) for k in range(4)]
    P += [bx(M, 'trimw', (8.6, .82, .62), (0, Y, E - .19), .02), bx(M, 'trimw', (.7, 3.2, .6), (-3.95, -7.1, E - .2), .02), bx(M, 'trimw', (.7, 3.2, .6), (3.95, -7.1, E - .2), .02), bx(M, 'trimw', (8.2, 3.2, .06), (0, -7.1, E - .42), .002)]
    P += turn(cornice(M, -4.3, 4.3, E + .5), (0, Y - .41, 0))
    g = 1.75
    tri = lambda y, k=1: [(-4.5 * k, y, E + .5), (4.5 * k, y, E + .5), (0, y, E + .5 + g * k)]
    P += [C.loft('ped', [tri(Y - .30), tri(Y - .22)], M['trimw'], cap_start=True, cap_end=True, smooth=False)]
    for s in (-1, 1):
        P.append(C.loft('rk', [[(q[0], Y - .75 + a, q[1] + b) for a, b in ((0, 0), (0, .16), (.9, .16), (.9, 0))] for q in ((s * 4.75, E + .48), (0, E + .5 + g + .08))], M['trimw'], cap_start=True, cap_end=True, smooth=False))
        P += slates(M, [(s * 4.75, Y - .8, E + .66), (s * 4.75, -1.0, E + .66), (0, -1.0, E + .5 + g + .25), (0, Y - .8, E + .5 + g + .25)] if s > 0 else [(-4.75, -1.0, E + .66), (-4.75, Y - .8, E + .66), (0, Y - .8, E + .5 + g + .25), (0, -1.0, E + .5 + g + .25)], 12 + s)
    P += [turned(M, 'trimw', [(.36, 0), (.52, 0), (.52, .08), (.44, .12), (.36, .08)], (0, Y - .30, E + 1.12), RX(90), 32), turned(M, 'pane', [(0, 0), (.37, 0), (.37, .02), (0, .02)], (0, Y - .31, E + 1.12), RX(90), 28)] + [at(bx(M, 'trimw', (.026, .04, .74), (0, 0, 0), .003), (0, Y - .35, E + 1.12), RY(a)) for a in (0, 45, 90, 135)]
    # the door: black, six panels, sidelights, a fan over it; the windows over the porch
    P += turn([L.wall(M, 'limew', -1.35, 1.35, F1, F1 + 3.3, [(-1.15, 1.15, F1, F1 + 2.4)], -.02, .06, 1.2)], (0, -5.52, 0)) if 0 else []
    D = [bx(M, 'shut', (1.12, .08, 2.35), (0, -.06, F1 + 1.18), .01)] + [bx(M, 'shut', (.4, .05, h), (s * .26, -.115, F1 + z), .03) for s in (-1, 1) for z, h in ((.42, .5), (1.2, .85), (1.98, .42))] + [turned(M, 'gold', [(0, 0), (.035, .01), (.04, .05), (0, .07)], (.44, -.13, F1 + 1.05), RX(90), 14), turned(M, 'gold', [(.05, 0), (.075, .0), (.075, .02), (.05, .02)], (0, -.15, F1 + 1.62), RX(90), 20)]
    for s in (-1, 1): D += [bx(M, 'cove', (.34, .02, 2.2), (s * .86, -.03, F1 + 1.2), .002), bx(M, 'trimw', (.14, .14, 2.45), (s * .64, -.06, F1 + 1.22), .01), bx(M, 'trimw', (.2, .2, 2.5), (s * 1.16, -.08, F1 + 1.25), .015)] + [bx(M, 'trimw', (.34, .04, .026), (s * .86, -.05, F1 + z), .002) for z in (.55, 1.1, 1.65)]
    D += [bx(M, 'trimw', (2.6, .24, .16), (0, -.1, F1 + 2.52), .02), C.mesh_obj('fan', [(x, -.03, z) for x, z in K.head(0, 2.1, F1 + 2.6)], [tuple(range(17))], M['cove']), L.archivolt(M, 'trimw', 0, 2.1, F1 + 2.6, 'round', 0, .16, .09, 20)] + [pipe(M, 'trimw', [(.2 * math.cos(math.pi * k / 7), -.06, F1 + 2.6 + .2 * math.sin(math.pi * k / 7)), (1.04 * math.cos(math.pi * k / 7), -.06, F1 + 2.6 + 1.04 * math.sin(math.pi * k / 7))], .014) for k in range(1, 7)]
    P += turn(D, (0, -5.5, 0))
    P += turn(sum([sash(M, x, 1.0, F2 + .7, 1.6, False) for x in (0,)], []), (0, -5.86, 0)) if 0 else []
    P += turn([bx(M, 'trimw', (1.3, .1, 1.9), (0, -.02, F2 + 1.5), .02), bx(M, 'cove', (.98, .02, 1.56), (0, -.08, F2 + 1.5), .002)] + [bx(M, 'trimw', (.026, .05, 1.56), (x, -.09, F2 + 1.5), .003) for x in (-.16, .16)] + [bx(M, 'trimw', (.98, .05, .03), (0, -.09, F2 + 1.5 + z), .003) for z in (-.39, 0, .39)], (0, -5.5, 0))
    P += [pipe(M, 'iron', [(0, -7.2, E - .45), (0, -7.2, 4.6)], .012), turned(M, 'iron', [(0, .62), (.05, .6), (.26, .42), (.24, .40), (0, .40)], (0, -7.2, 3.98), segs=6), turned(M, 'cove', [(0, 0), (.14, 0), (.22, .4), (0, .4)], (0, -7.2, 3.98), segs=6)] + [pipe(M, 'iron', [(.145 * math.cos(TAU * k / 6), -7.2 + .145 * math.sin(TAU * k / 6), 3.98), (.225 * math.cos(TAU * k / 6), -7.2 + .225 * math.sin(TAU * k / 6), 4.38)], .009) for k in range(6)]
    # ---- lower wings either side, a balustrade round their flat roofs
    for s in (-1, 1):
        x0, x1 = (11, 16.5) if s > 0 else (-16.5, -11)
        c = (x0 + x1) / 2
        P += turn(face(x0, x1, [c], seed=60, w=1.7, ztop=4.3, high=False), (0, -3.6, 0)) + turn(face(-x1, -x0, [], [(-c, 3.2, 2.6, 'wood')], 70, ztop=4.3, high=False), (0, 4.6, 0), 180)
        P += turn(face(-3.6 if s > 0 else -4.6, 4.6 if s > 0 else 3.6, [-1.6 * 1, 1.9], seed=80, ztop=4.3, high=False), (s * 16.5, 0, 0), 90 * s)
        P += [bx(M, 'trimw', (5.4, 8.1, .1), (c, .5, 4.28), .0)]
        pts = [(s * 11.2, -3.5), (s * 16.4, -3.5), (s * 16.4, 4.5), (s * 11.2, 4.5)]
        for a, b in zip(pts, pts[1:]):
            l = math.hypot(b[0] - a[0], b[1] - a[1]); rz = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])); n = round(l / .27)
            P += [at(bx(M, 'trimw', (l, .24, .1), (0, 0, 0), .02), ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 4.38), RZ(rz)), at(bx(M, 'trimw', (l, .28, .11), (0, 0, 0), .02), ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 5.14), RZ(rz))] + [turned(M, 'trimw', [(0, 0), (.07, 0), (.07, .05), (.045, .08), (.08, .24), (.035, .5), (.065, .58), (.065, .66), (0, .66)], (a[0] + (b[0] - a[0]) * (k + .5) / n, a[1] + (b[1] - a[1]) * (k + .5) / n, 4.43), segs=8) for k in range(n)]
        P += [bx(M, 'trimw', (.4, .4, .95), (x, y, 4.75), .02) for x, y in pts]
        P += [bx(M, 'limew', (.95, 1.5, zr + 1.5 - 7), (s * 10.1, 0, (zr + 8.5) / 2), .02, 1.2), bx(M, 'trimw', (1.15, 1.7, .16), (s * 10.1, 0, zr + .75), .03)] + [turned(M, 'clay1', [(0, 0), (.15, 0), (.12, .42), (.16, .48), (0, .48)], (s * 10.1, q, zr + .8), segs=14) for q in (-.45, 0, .45)]
        # dormers
        for y0, rz in ((-5.86, 0), (5.86, 180)):
            Q = [bx(M, 'trimw', (1.3, 1.7, 1.55), (0, 1.5, .95), .01), bx(M, 'cove', (.76, .02, 1.05), (0, .63, 1.0), .002), bx(M, 'trimw', (.9, .06, .05), (0, .62, 1.0), .003), bx(M, 'trimw', (.03, .06, 1.05), (0, .62, 1.0), .003)] + [C.loft('dp', [[(-.82, y, 1.68), (.82, y, 1.68), (0, y, 2.2)] for y in (.5, 2.9)], M['trimw'], cap_start=True, cap_end=True, smooth=False)]
            Q += slates(M, [(.88, .42, 1.69), (.88, 3.2, 1.69), (0, 3.2, 2.27), (0, .42, 2.27)], 1) + slates(M, [(-.88, 3.2, 1.69), (-.88, .42, 1.69), (0, .42, 2.27), (0, 3.2, 2.27)], 2)
            P += turn(Q, (s * 6.8, y0, E + .1), rz)
    P += [bx(M, 'roomdark', (20, 5.4, 6.8), (0, 0, 3.9), .002)]
    return bake(P), "A white Georgian on the hill", *KEEP, CAM


def hh_georgian_garden():
    M, P = F.Lazy(), []
    P += paving(M, -11.5, 5.6, 11.5, 21, (-7.4, 11.4, 7.4, 16.6), m='stone') + pool(M, -7, 11.8, 7, 16.2, r=1.6) + [bx(M, 'stone', (23.4, .5, .3), (0, 5.95, .3), .02)]
    for x in (-9.6, 9.6):
        for y in (12.0, 14.0, 16.0): P += lounger(M, x, y, .14, 90 if x < 0 else -90)
    for s in (-1, 1):
        P += tub(M, s * 2.4, 7.2, .14, 5 + s, True) + tub(M, s * 11, 20.4, .14, 9 + s, True) + tub(M, s * 2.9, -10.4, 0, 11 + s, True)
        P += hedge(M, (s * 13, 6), (s * 13, 22.6), 1.2, .8, 3 + s) + hedge(M, (s * 13.4, 22.6), (s * 2.0, 22.6), 1.2, .8, 6 + s)
        # box parterres either side of the drive
        for k in range(2):
            a, b = 5.2 + k * 5.4, 9.8 + k * 5.4
            for p, q in (((a, -17.5), (b, -17.5)), ((a, -12.2), (b, -12.2)), ((a, -17.5), (a, -12.2)), ((b, -17.5), (b, -12.2))): P += hedge(M, (s * p[0], p[1]), (s * q[0], q[1]), .5, .4, int(a + k))
            P += F.shrub(M, (s * (a + b) / 2, -14.85, 0), .7, 1.5, seed=20 + k, n=120)
    P += [bx(M, 'drive', (6.4, 17, .1), (0, -19.6, .02), 0, 1.4), bx(M, 'drive', (33, 2.6, .1), (0, -9.9, .035), 0, 1.4)]
    return bake(P), "The Georgian's garden", *KEEP, BACK


# ---------------------------------------------------------------- the glass house
def hh_glass():
    M, P = F.Lazy(), []
    G, S2, TP = .45, 4.05, 7.55
    # ---- plates: a long low floor, the storey over it turned across it and reaching out past the slope, a thin roof
    P += slab(M, 'deck', -17, -5.6, 13, 6.2, .1, .0, G) + slab(M, 'stucco', -18.2, -6.8, 14.2, 7.6, (.2, .2, .2, .2), S2 - .5, S2, 'walnut')
    P += slab(M, 'stucco', -6.6, -8.4, 6.6, 11.6, .15, TP - .45, TP, 'walnut') + slab(M, 'stucco', -5.9, -7.6, 5.9, 10.8, .1, S2 - .02, S2 + .16)
    def run(segs, y, rz, x, z0, z1, d, seed, door=None):
        return turn(sum([bay(M, s, z0, z1, d, seed + k, door if s[1] - s[0] > 5 else None) for k, s in enumerate(segs)], []), (x, y, 0), rz)
    z0, z1 = G - .005, S2 - .49
    P += run([(-16, -10, 'stone'), (-10, -3.2, 'wood'), (3.0, 4.6, 'dark'), (4.6, 12, 'dining')], -4.8, 0, 0, z0, z1, 4, 1)
    P += run([(-12, -5, 'dining'), (-5, 3, 'lounge'), (3, 8.6, 'lounge'), (8.6, 10, 'stone'), (10, 16, 'bed')], 5.4, 180, 0, z0, z1, 4, 10, 1)
    P += run([(-5.4, 0, 'art'), (0, 4.8, 'stone')], 0, -90, -16, z0, z1, 3, 20) + run([(-4.8, 1, 'dining'), (1, 5.4, 'lounge')], 0, 90, 12, z0, z1, 3, 24)
    u0, u1 = S2 + .15, TP - .44
    P += run([(-5.2, -2, 'fins'), (-2, 5.2, 'bed')], -6.8, 0, 0, u0, u1, 4, 30) + run([(-5.2, 5.2, 'lounge')], 9.4, 180, 0, u0, u1, 5, 33, 1)
    P += run([(-9.4, -2, 'bed'), (-2, 3, 'fins'), (3, 6.8, 'white')], 0, -90, -5.2, u0, u1, 3, 36) + run([(-6.8, -3, 'white'), (-3, 2, 'fins'), (2, 9.4, 'bed')], 0, 90, 5.2, u0, u1, 3, 40)
    # ---- the way in: a stone wall that runs out to meet you, a walnut door between glass
    P += [bx(M, 'trav', (.5, 7.4, 3.2), (3.0 - .25, -8.4, 1.9), .01, 1.6), bx(M, 'trav', (.5, 3, 3.1), (-3.2, -6.3, 1.9), .01, 1.6)]
    P += turn(glazing(M, -2.95, -1.2, G, z1, .9) + glazing(M, 1.2, 2.5, G, z1, 1.3) + [bx(M, 'walnut', (2.3, .12, z1 - G - .05), (0, 0, (G + z1) / 2), .012, .8), bx(M, 'chrome', (.05, .05, 2.2), (.85, -.12, G + 1.5), .02), bx(M, 'roomwall', (5.6, .1, 3), (0, 4, 2), .002), bx(M, 'cove', (4.6, .05, .05), (0, 3.9, 3.3), .003)], (0, -4.8, 0))
    P += [bx(M, 'deck', (4.6 + .0, .9, .16), (-.2, -8.9 + k * 1.05, .02 + k * .12), .01) for k in range(4)]
    # ---- the chimney: a slab of dark stone through both floors; the carport on two steel blades
    P += [bx(M, 'basalt', (1.0, 3.2, 9.0), (-8.6, 1.6, 4.5), .012, 1.2), bx(M, 'frame', (.7, 2.6, .3), (-8.6, 1.6, 9.1), .01)]
    P += [bx(M, 'frame', (.14, .7, S2 - .5), (x, y, (S2 - .5) / 2), .01) for x, y in ((-17.6, -6.0), (13.6, -6.0), (13.6, 6.6), (-17.6, 6.6))]
    P += [bx(M, 'frame', (.16, .5, S2), (s * 4.9, 11.0, S2 / 2), .01) for s in (-1, 1)]
    # ---- terraces: glass rails round the roof of the long floor and the bedroom's deck over the view
    P += balustrade(M, [(-6.0, -6.5), (-17.9, -6.5), (-17.9, 7.3), (-6.0, 7.3)], S2) + balustrade(M, [(6.0, -6.5), (13.9, -6.5), (13.9, 7.3), (6.0, 7.3)], S2) + balustrade(M, [(-5.8, 9.5), (-5.8, 10.7), (5.8, 10.7), (5.8, 9.5)], S2 + .15)
    P += [bx(M, 'cove', (12.4, .04, .03), (0, -8.2, TP - .5), .002), bx(M, 'cove', (31.6, .04, .03), (-2, 7.4, S2 - .55), .002), bx(M, 'cove', (31.6, .04, .03), (-2, -6.6, S2 - .55), .002)]
    # planters and chairs up there
    for x in (-15.5, -11.5, 10.5): P += [bx(M, 'basalt', (2.0, .6, .5), (x, 6.6, S2 + .25), .015)] + sum([F.shrub(M, (x - .6 + .6 * k, 6.6, S2 + .46), .3, .5, seed=int(x) + k, n=34) for k in range(3)], [])
    P += lounger(M, -13.4, 2.2, S2, 90) + lounger(M, -13.4, .2, S2, 90)
    P += [bx(M, 'roomdark', (24, 1.4, 3), (-2, .4, 2), .002), bx(M, 'roomdark', (3.6, 8, 2.9), (0, 1, 5.7), .002)]
    return bake(P), "A glass house on the hill", *KEEP, {'dir': (-0.6, -1.0, 0.34), 'zoom': 0.92}


def hh_glass_garden():
    M, P = F.Lazy(), []
    # a long pool whose far edge is a sheet of water; steel fire bowl, a sunken seat
    P += paving(M, -17, 7.6, 14, 20.4, (-14.4, 13.4, 6.4, 18.6), m='deck', step=1.5) + pool(M, -14, 13.8, 6, 18.2, r=.05)
    for k in range(4): P += lounger(M, -12 + k * 2.6, 11.6, .14, 0)
    for k in range(3): P += at_list(M, 9.6, 14.6 + .0, k)
    P += [turned(M, 'basalt', [(0, 0), (.4, 0), (.75, .42), (.78, .48), (.70, .46), (0, .36)], (9.8, 15.2, .14), segs=32), turned(M, 'cove', [(0, .36), (.5, .40), (.3, .5), (.12, .8), (0, .9)], (9.8, 15.2, .14), segs=12)]
    P += parasol(M, -4.2, 10.4, .14, 'cush', 1.6)
    P += hedge(M, (-18, 21.4), (15, 21.4), .8, .7, 1) + hedge(M, (15, 8), (15, 21.4), .8, .7, 2)
    P += [bx(M, 'drive', (12, 13, .1), (9, -13.6, .02), 0, 1.6), bx(M, 'drive', (5, 9, .1), (9, -24, .02), 0, 1.6)] + [bx(M, 'deck', (1.4, .8, .12), (.1, -10.2 - k * 1.0 * 0 - .0, .03), .01) for k in range(1)]
    for k in range(5): P += [bx(M, 'basalt', (.7, .7, .5), (-15 + k * 2.6, -9.6, .25), .015)] + F.shrub(M, (-15 + k * 2.6, -9.6, .46), .5, .8, seed=k, n=70)
    return bake(P), "The glass house's pool garden", *KEEP, BACK


def at_list(M, x, y, k):
    """three low curved seats round the fire"""
    a = TAU * k / 3 + .5
    P = [C.softbox('seat', (2.1, .8, .38), radius=.1, step=.18, mat=M['cush'], loc=(0, 0, .3)), C.softbox('bk', (2.1, .24, .5), radius=.1, step=.18, mat=M['cush'], loc=(0, .36, .58)), bx(M, 'walnut', (2.0, .74, .1), (0, 0, .08), .01)]
    return turn(P, (x + .2 + 2.0 * math.sin(a), y + .6 + 2.0 * math.cos(a), .14), -math.degrees(a))


BUILDERS = {k: v for k, v in list(globals().items()) if k.startswith('hh_') and callable(v)}
if __name__ == '__main__':
    C.run(BUILDERS)
