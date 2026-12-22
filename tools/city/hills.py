"""Empire Hills' homes from the outside (src/hillsLayout.js the lots, src/hillsHomes.js the ground and pools).
    .tools/blender.sh -b -t 3 --python tools/city/hills.py -- dion_house dion_terrace dion_gate
Fronts face -Y (the game's +Z); origin = the middle of the house on its lawn. Every height is above the lawn.
Dion's mansion: three storeys of long white slabs with round ends, sliding past each other, on a stone terrace 1.5 m up with the pool
all round the house; the fourth level is the roof: a full basketball court and a glass bar. Rooms show through the glass.
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import civic as V
from civic import F, C, bake, flat, glow, letters, pipe, turned, RX, RY, RZ, TAU, Matrix, Vector
at = V.at
F.Lazy.MAKE.update({
    'stucco': lambda: C.pbr('hill_stucco', asset='Concrete034', tint=(0.86, 0.85, 0.82), mix=0.93, rough=0.75, normal=0.35),
    'trav': lambda: C.pbr('hill_travertine', asset='Travertine009', tint=(0.72, 0.64, 0.52), mix=0.55, rough=0.6, normal=0.7),
    'deck': lambda: C.pbr('hill_deckstone', asset='Travertine009', tint=(0.76, 0.72, 0.65), mix=0.8, rough=0.7, normal=0.5),
    'basalt': lambda: C.pbr('hill_basalt', asset='Concrete034', tint=(0.16, 0.16, 0.17), mix=0.9, rough=0.55, normal=0.9),
    'walnut': lambda: C.pbr('hill_walnut', asset='Wood049', tint=(0.34, 0.18, 0.09), mix=0.65, rough=0.5, normal=0.7),
    'frame': lambda: flat('hill_frame', (0.035, 0.032, 0.03), 0.38, metal=0.6),
    'pane': lambda: flat('clear_pane', (0.62, 0.74, 0.78), 0.03, alpha=0.28, ior=1.5),
    'rail': lambda: flat('clear_pane', (0.62, 0.74, 0.78), 0.03, alpha=0.28, ior=1.5),
    'chrome': lambda: C.pbr('hill_steel', asset='Metal049A', tint=(0.78, 0.79, 0.8), rough=0.22, metal=1.0, normal=0.2),
    'roomwall': lambda: glow('hill_room', (0.62, 0.55, 0.46), (1.0, 0.72, 0.42), 0.35),
    'roomdark': lambda: glow('hill_room_dark', (0.24, 0.17, 0.12), (1.0, 0.66, 0.36), 0.12),
    'cove': lambda: glow('warm_light', (0.95, 0.85, 0.65), (1.0, 0.8, 0.5), 2.0),
    'sheer': lambda: flat('hill_curtain', (0.80, 0.76, 0.69), 0.9),
    'sofa': lambda: flat('hill_sofa', (0.55, 0.50, 0.44), 0.9),
    'mosaic': lambda: C.pbr('hill_mosaic', asset='Tiles074', tint=(0.07, 0.42, 0.52), mix=0.8, rough=0.25, normal=0.5),
    'court': lambda: C.pbr('hill_court', asset='Concrete034', tint=(0.10, 0.17, 0.34), mix=0.96, rough=0.7, normal=0.3),
    'courtkey': lambda: C.pbr('hill_court_key', asset='Concrete034', tint=(0.48, 0.10, 0.07), mix=0.96, rough=0.7, normal=0.3),
    'line': lambda: flat('hill_line', (0.9, 0.9, 0.87), 0.6),
    'net': lambda: flat('hill_net', (0.88, 0.88, 0.86), 0.9),
})
T, HF = 1.5, 1.65                       # the terrace, the ground floor
LV = [HF, HF + 4.2, HF + 8.2, HF + 12.2]    # the four levels
SL = 0.5                                # a slab's depth


def bx(M, m, size, loc, bev=0.012, uv=0.9):
    return C.rbox('b', size, loc, M[m], bev=bev, segs=1, uv=uv)


def turn(P, loc, rz=0):
    return [at(o, loc, RZ(rz)) for o in P if o is not None]


def rr(x0, y0, x1, y1, r, z, n=10, d=0.0):
    """a rounded rectangle at height z, pulled in by d; r = (sw, se, ne, nw)"""
    r = r if isinstance(r, (tuple, list)) else (r,) * 4
    x0, y0, x1, y1 = x0 + d, y0 + d, x1 - d, y1 - d
    o = []
    for (cx, cy, a), q in zip(((x0, y0, 180), (x1, y0, 270), (x1, y1, 0), (x0, y1, 90)), r):
        q = max(0.02, q - d)
        cx += q if cx == x0 else -q
        cy += q if cy == y0 else -q
        o += [(cx + q * math.cos(math.radians(a + 90 * k / n)), cy + q * math.sin(math.radians(a + 90 * k / n)), z) for k in range(n + 1)]
    return o


def slab(M, m, x0, y0, x1, y1, r, z0, z1, under=None, lip=0.05):
    """a floor plate with an eased edge; its underside can be another material (a timber soffit)"""
    o = C.loft('slab', [rr(x0, y0, x1, y1, r, z, d=d) for z, d in ((z0, lip), (z0 + lip * 0.6, 0.012), (z0 + lip * 1.4, 0.0), (z1 - lip, 0.0), (z1 - lip * 0.4, 0.014), (z1, lip))], M[m], cap_start=True, cap_end=True, smooth=False)
    C.smooth_by_angle(o, 40)
    C.uv_box(o, 2.2)
    P = [o]
    if under:
        u = C.loft('soffit', [rr(x0, y0, x1, y1, r, z, d=0.22) for z in (z0 - 0.02, z0 + 0.01)], M[under], cap_start=True, smooth=False)
        C.uv_box(u, 1.6)
        P.append(u)
    return P


def ringed(M, m, outer, inner, z, uv=2.0):
    """flat ground between two rounded rectangles (both from rr, same point count)"""
    n = len(outer)
    vs = [(p[0], p[1], z) for p in outer] + [(p[0], p[1], z) for p in inner]
    o = C.mesh_obj('ring', vs, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], M[m])
    C.uv_box(o, uv)
    return o


def wall_strip(M, m, path, z0, z1, uv=1.4, out=True):
    n = len(path)
    vs = [(p[0], p[1], z0) for p in path] + [(p[0], p[1], z1) for p in path]
    fs = [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = C.mesh_obj('strip', vs, fs if out else [f[::-1] for f in fs], M[m])
    C.uv_box(o, uv)
    return o


def balustrade(M, pts, z, h=1.08):
    """frameless glass in a steel shoe, a slim round rail on top; pts = a plan polyline"""
    P = [pipe(M, 'chrome', [(x, y, z + h) for x, y in pts], 0.022), pipe(M, 'chrome', [(x, y, z + 0.035) for x, y in pts], 0.03)]
    vs = [(x, y, z + 0.05) for x, y in pts] + [(x, y, z + h - 0.02) for x, y in pts]
    n = len(pts)
    P.append(C.mesh_obj('glass', vs, [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], M['rail'], smooth=True))
    run = 0
    for (a, b), (c, d) in zip(pts, pts[1:]):                 # a post fitting every couple of metres
        l = math.hypot(c - a, d - b)
        k = 0
        while run + (l - k) >= 1.9:
            k += 1.9 - run
            run = 0
            x, y = a + (c - a) * k / l, b + (d - b) * k / l
            P.append(turned(M, 'chrome', [(0, 0), (0.05, 0), (0.05, 0.012), (0.018, 0.03), (0.018, h), (0, h)], (x, y, z), segs=10))
        run += l - k
    return P


def arcs(x0, y0, x1, y1, r, sides, n=10):
    """part of a rounded rectangle's outline as a polyline: `sides` = which corners to go round, in order sw se ne nw"""
    ring = rr(x0, y0, x1, y1, r, 0, n)
    o = []
    for k in sides:
        o += [(p[0], p[1]) for p in ring[k * (n + 1):(k + 1) * (n + 1)]]
    return o


def glazing(M, x0, x1, z0, z1, bay=2.2, door=None, tr=None):
    """floor-to-ceiling glass in slim dark frames, facing -Y at y=0; door = index of a sliding pair; tr = a transom height"""
    w, h = x1 - x0, z1 - z0
    n = max(1, round(w / bay))
    s = w / n
    P = [bx(M, 'pane', (w, 0.02, h), ((x0 + x1) / 2, 0.06, (z0 + z1) / 2), 0.002)]
    for zz, hh in ((z0 + 0.05, 0.1), (z1 - 0.05, 0.1)) + (((tr, 0.07),) if tr else ()):
        P.append(bx(M, 'frame', (w, 0.14, hh), ((x0 + x1) / 2, 0.06, zz), 0.008))
    for i in range(n + 1):
        P.append(bx(M, 'frame', (0.075 if 0 < i < n else 0.11, 0.16, h), (x0 + i * s, 0.06, (z0 + z1) / 2), 0.01))
    if door is not None:
        for q in (0, 1):
            cx = x0 + (door + q + 0.5) * s
            for a in (-1, 1):
                P.append(bx(M, 'frame', (0.07, 0.07, 2.7), (cx + a * (s / 2 - 0.07), -0.03, z0 + 1.42), 0.008))
            for zz in (0.12, 2.75):
                P.append(bx(M, 'frame', (s - 0.08, 0.07, 0.08), (cx, -0.03, z0 + zz), 0.008))
        P.append(pipe(M, 'chrome', [(x0 + (door + 1) * s - 0.14, -0.1, z0 + 0.8), (x0 + (door + 1) * s - 0.14, -0.1, z0 + 1.6)], 0.014))
    return P


def curtain(M, x0, x1, z0, z1, y=0.5):
    n = max(8, int((x1 - x0) / 0.07))
    f = lambda i: (x0 + (x1 - x0) * i / n, y + 0.055 * math.sin(i * 1.45) + 0.02 * math.sin(i * 0.5))
    vs = [(*f(i), z) for z in (z0, z1) for i in range(n + 1)]
    return C.mesh_obj('curt', vs, [(i, i + 1, n + 2 + i, n + 1 + i) for i in range(n)], M['sheer'], smooth=True)


def room(M, x0, x1, z0, z1, depth, kind, seed=0):
    """what shows through the glass: the back wall, side walls, a cove of light, curtains drawn to the sides, a few pieces of furniture"""
    r = random.Random(seed)
    w, cx = x1 - x0, (x0 + x1) / 2
    P = [bx(M, 'roomwall', (w, 0.1, z1 - z0), (cx, depth, (z0 + z1) / 2), 0.002), bx(M, 'cove', (w - 0.6, 0.05, 0.05), (cx, depth - 0.12, z1 - 0.12), 0.004)]
    for x in (x0, x1):
        P.append(bx(M, 'roomwall', (0.1, depth - 0.2, z1 - z0), (x, depth / 2 + 0.12, (z0 + z1) / 2), 0.002))
    for a, b in ((x0 + 0.12, x0 + 0.12 + min(1.0, w * 0.14)), (x1 - 0.12 - min(1.0, w * 0.14), x1 - 0.12)):
        P.append(curtain(M, a, b, z0 + 0.03, z1 - 0.06))
    d = depth
    if kind == 'wood':
        P.append(bx(M, 'walnut', (w * 0.62, 0.08, z1 - z0 - 0.5), (cx, d - 0.1, (z0 + z1) / 2 - 0.1), 0.004))
    if kind in ('lounge', 'wood'):
        for s, y in ((1, d - 1.3),):
            P += [C.softbox('sofa', (min(3.4, w * 0.5), 0.95, 0.42), radius=0.1, step=0.16, mat=M['sofa'], loc=(cx, y, z0 + 0.26)),
                  C.softbox('sofa', (min(3.4, w * 0.5), 0.26, 0.5), radius=0.1, step=0.16, mat=M['sofa'], loc=(cx, y + 0.4, z0 + 0.62))]
        P.append(turned(M, 'cove', [(0, 0), (0.17, 0.02), (0.2, 0.2), (0.13, 0.34), (0, 0.35)], (cx + w * 0.33, d - 0.8, z0 + 1.35), segs=18))
        P.append(pipe(M, 'frame', [(cx + w * 0.33, d - 0.8, z0), (cx + w * 0.33, d - 0.8, z0 + 1.4)], 0.014))
    if kind == 'dining':
        P.append(C.softbox('tab', (min(4.2, w * 0.6), 1.15, 0.07), radius=0.03, step=0.2, mat=M['walnut'], loc=(cx, d * 0.5, z0 + 0.74)))
        for k in range(5):
            P.append(turned(M, 'cove', [(0, 0), (0.09, 0.05), (0.09, 0.14), (0.02, 0.2), (0, 0.2)], (cx - 1.4 + k * 0.7, d * 0.5, z0 + 1.8 + 0.12 * (k % 2)), segs=14))
            P.append(pipe(M, 'frame', [(cx - 1.4 + k * 0.7, d * 0.5, z0 + 2.0), (cx - 1.4 + k * 0.7, d * 0.5, z1)], 0.006))
        for k in range(4):
            for q in (-1, 1):
                P.append(C.softbox('ch', (0.46, 0.1, 0.5), radius=0.04, step=0.1, mat=M['sofa'], loc=(cx - 1.35 + k * 0.9, d * 0.5 + q * 0.95, z0 + 0.72)))
                P.append(C.softbox('ch', (0.46, 0.46, 0.09), radius=0.04, step=0.1, mat=M['sofa'], loc=(cx - 1.35 + k * 0.9, d * 0.5 + q * 0.72, z0 + 0.46)))
    if kind == 'bed':
        bw = min(3.0, w * 0.45)
        P += [bx(M, 'roomdark', (bw + 1.4, 0.1, 1.5), (cx, d - 0.1, z0 + 0.95), 0.01),
              C.softbox('bed', (bw, 2.0, 0.5), radius=0.12, step=0.2, mat=M['sheer'], loc=(cx, d - 1.2, z0 + 0.38))]
        for s in (-1, 1):
            P.append(turned(M, 'cove', [(0, 0), (0.13, 0), (0.09, 0.22), (0, 0.22)], (cx + s * (bw / 2 + 0.4), d - 0.4, z0 + 0.85), segs=16))
    if kind == 'art' or r.random() < 0.35:
        P.append(bx(M, 'roomdark', (min(2.2, w * 0.3), 0.05, 1.3), (cx - w * 0.22, d - 0.08, z0 + 1.75), 0.006))
    return P


def fins(M, x0, x1, z0, z1, step=0.3, d=0.22):
    """a screen of upright walnut fins"""
    n = int((x1 - x0) / step)
    return [bx(M, 'walnut', (0.055, d, z1 - z0), (x0 + (i + 0.5) * (x1 - x0) / n, -d / 2, (z0 + z1) / 2), 0.006) for i in range(n)]


def clad(M, m, x0, x1, z0, z1, ops=(), t=0.35, course=0.9):
    """stone panels with open joints, cut round the openings [(x0, x1, z0, z1)], facing -Y"""
    P = []
    zs = sorted({z0, z1, *[o[2] for o in ops], *[o[3] for o in ops]})
    for a, b in zip(zs, zs[1:]):
        cuts = sorted([(o[0], o[1]) for o in ops if o[2] <= a + 1e-3 and o[3] >= b - 1e-3])
        x = x0
        for c0, c1 in cuts + [(x1, x1)]:
            if c0 - x > 0.05:
                P.append(bx(M, m, (c0 - x, t, b - a), ((x + c0) / 2, t / 2, (a + b) / 2), 0.006, 1.6))
            x = max(x, c1)
    z = z0 + course
    while z < z1 - 0.2:                                        # shadow joints
        segs, x = [], x0
        for c0, c1 in sorted([(o[0], o[1]) for o in ops if o[2] < z < o[3]]) + [(x1, x1)]:
            if c0 - x > 0.05:
                segs.append((x, c0))
            x = max(x, c1)
        P += [bx(M, 'frame', (b - a, 0.02, 0.014), ((a + b) / 2, -0.001, z), 0.001) for a, b in segs]
        z += course
    return P


# the walls, by level: [x0, x1, what] along each face. Front y=-13, back y=13, sides x=-18 / 18
X, Y = 18.0, 13.0
FY3 = -6.0                               # the third floor stands back behind a terrace


def bay(M, seg, z0, z1, depth, seed, door=None):
    x0, x1, what = seg
    if what == 'stone':
        return clad(M, 'trav', x0, x1, z0, z1)
    if what == 'dark':
        return clad(M, 'basalt', x0, x1, z0, z1)
    if what == 'white':
        return clad(M, 'stucco', x0, x1, z0, z1, course=99)
    if what == 'fins':
        return clad(M, 'basalt', x0, x1, z0, z1, t=0.3, course=99) + fins(M, x0 + 0.05, x1 - 0.05, z0, z1)
    if what.startswith('slot'):                                # a tall slot window in stone
        c = (x0 + x1) / 2
        return clad(M, 'trav', x0, x1, z0, z1, [(c - 0.55, c + 0.55, z0 + 0.5, z1 - 0.25)]) + glazing(M, c - 0.55, c + 0.55, z0 + 0.5, z1 - 0.25, 1.1) + [bx(M, 'roomwall', (1.1, 0.05, z1 - z0 - 0.75), (c, 0.6, (z0 + z1) / 2 + 0.1), 0.002)]
    return glazing(M, x0, x1, z0, z1, 2.2, door) + room(M, x0, x1, z0, z1, depth, what, seed)


FACES = {   # level: (front, back, west, east); each a list of segments; the sides read left to right seen from outside
    0: ([(-18, -16.4, 'stone'), (-16.4, -6.4, 'lounge'), (-6.4, -4.6, 'stone'), (4.6, 6.4, 'stone'), (6.4, 16.4, 'dining'), (16.4, 18, 'stone')],
        [(-18, -16.8, 'stone'), (-16.8, -8, 'dining'), (-8, 7.2, 'lounge'), (7.2, 8.4, 'stone'), (8.4, 16.8, 'wood'), (16.8, 18, 'stone')],
        [(-13, -8, 'fins'), (-8, -5.6, 'slot'), (-5.6, 1.4, 'art'), (1.4, 3, 'stone'), (3, 11.8, 'lounge'), (11.8, 13, 'stone')],
        [(-13, -11.8, 'stone'), (-11.8, -4, 'art'), (-4, 2, 'fins'), (2, 4.4, 'slot'), (4.4, 6.8, 'slot'), (6.8, 13, 'dark')]),
    1: ([(-18, -17, 'white'), (-17, -6.4, 'bed'), (-6.4, -4.6, 'stone'), (4.6, 6.4, 'stone'), (6.4, 17, 'wood'), (17, 18, 'white')],
        [(-18, -17, 'white'), (-17, -3.4, 'bed'), (-3.4, -1, 'fins'), (-1, 7, 'lounge'), (7, 9.4, 'fins'), (9.4, 17, 'bed'), (17, 18, 'white')],
        [(-13, -12, 'white'), (-12, -3, 'bed'), (-3, 3, 'fins'), (3, 12, 'art'), (12, 13, 'white')],
        [(-13, -12, 'white'), (-12, -6, 'art'), (-6, 1, 'fins'), (1, 12, 'bed'), (12, 13, 'white')]),
    2: ([(-18, -17, 'white'), (-17, -7.6, 'bed'), (-7.6, -5, 'fins'), (-5, 5, 'lounge'), (5, 7.6, 'fins'), (7.6, 17, 'wood'), (17, 18, 'white')],
        [(-18, -17, 'white'), (-17, -9, 'bed'), (-9, -7, 'fins'), (-7, 1, 'bed'), (1, 3, 'fins'), (3, 17, 'art'), (17, 18, 'white')],
        [(-13, -12, 'white'), (-12, -6, 'bed'), (-6, -2, 'fins'), (-2, 5, 'art'), (5, 6, 'white')],
        [(-6, -5, 'white'), (-5, 3, 'art'), (3, 8, 'fins'), (8, 12, 'lounge'), (12, 13, 'white')]),
}


def dion_house():
    M, P = F.Lazy(), []
    # ---- floor plates: each with round ends, each slid a little past the one under it; timber under every overhang
    P += slab(M, 'deck', -18.4, -13.4, 18.4, 13.4, 0.5, T - 0.02, HF)
    P += slab(M, 'stucco', -21.5, -15.6, 19.6, 15.2, (4.5, 1.6, 3.5, 2.2), LV[1] - SL, LV[1], 'walnut')
    P += slab(M, 'stucco', -19.8, -16.4, 22, 14.6, (1.8, 5, 2.2, 3.5), LV[2] - SL, LV[2], 'walnut')
    P += slab(M, 'stucco', -21, -8.4, 19.6, 15, (4, 1.8, 3.8, 2), LV[3] - SL, LV[3], 'walnut')
    for i, (y0, y1) in ((0, (-Y, Y)), (1, (-Y, Y)), (2, (FY3, Y))):
        z0, z1 = LV[i] - 0.005, LV[i + 1] - SL + 0.01
        front, back, west, east = FACES[i]
        for k, s in enumerate(front):
            P += turn(bay(M, s, z0, z1, 4.6, i * 40 + k, 1 if s[2] == 'lounge' or i else None), (0, y0, 0))
        for k, s in enumerate(back):
            P += turn(bay(M, (-s[1], -s[0], s[2]), z0, z1, 5.2, i * 40 + 10 + k, 2 if s[1] - s[0] > 7 else None), (0, y1, 0), 180)
        for k, s in enumerate(west):
            P += turn(bay(M, s, z0, z1, 3.4, i * 40 + 20 + k), (-X, 0, 0), -90)
        for k, s in enumerate(east):
            P += turn(bay(M, s, z0, z1, 3.4, i * 40 + 30 + k), (X, 0, 0), 90)
        # the middle of the house, so nobody sees straight through
        P.append(bx(M, 'roomdark', (26.4, (y1 - y0) - 9.6, z1 - z0), (0, (y0 + y1) / 2 + 0.2, (z0 + z1) / 2), 0.002))
    # ---- the entrance: two storeys of glass between stone, a walnut pivot door, a floating stair and a long chandelier behind it
    z1 = LV[2] - SL
    P += turn(glazing(M, -4.6, 4.6, HF, z1, 1.53, tr=HF + 3.1), (0, -Y, 0))
    P.append(bx(M, 'roomwall', (9.2, 0.1, z1 - HF), (0, -Y + 6.6, (HF + z1) / 2), 0.002))
    for s in (-1, 1):
        P.append(bx(M, 'roomwall', (0.1, 6.4, z1 - HF), (s * 4.6, -Y + 3.4, (HF + z1) / 2), 0.002))
    P.append(bx(M, 'frame', (2.5, 0.2, 3.1), (0, -Y - 0.02, HF + 1.55), 0.02))
    P.append(bx(M, 'walnut', (2.3, 0.1, 2.94), (0, -Y - 0.12, HF + 1.5), 0.01, 0.8))
    for k in range(9):
        P.append(bx(M, 'frame', (2.3, 0.012, 0.012), (0, -Y - 0.172, HF + 0.32 + k * 0.32), 0.001))
    P.append(bx(M, 'chrome', (0.05, 0.05, 2.0), (0.85, -Y - 0.24, HF + 1.5), 0.02))
    for zz in (0.8, 2.2):
        P.append(bx(M, 'chrome', (0.03, 0.1, 0.03), (0.85, -Y - 0.2, HF + zz), 0.006))
    n = 24
    for k in range(n):                                                        # the stair, treads out of the back wall
        P.append(bx(M, 'walnut', (0.32, 1.5, 0.08), (-3.6 + k * 0.3, -Y + 5.7, HF + (k + 1) * 4.2 / n), 0.01))
    P.append(pipe(M, 'chrome', [(-3.7, -Y + 4.95, HF + 1.05), (-3.6 + n * 0.3, -Y + 4.95, HF + 5.25)], 0.02))
    rnd = random.Random(5)
    for k in range(34):
        a, d = k * 2.4, 0.95 * math.sqrt((k + 0.5) / 34)
        x, y, z = d * math.cos(a), -Y + 2.9 + d * math.sin(a), HF + 3.4 + 2.7 * rnd.random()
        P.append(turned(M, 'cove', [(0, 0), (0.05, 0.02), (0.065, 0.075), (0.04, 0.13), (0, 0.14)], (x, y, z), segs=10))
        P.append(pipe(M, 'chrome', [(x, y, z + 0.13), (x, y, z1)], 0.004))
    # a thin canopy over the door, held by two raking blades
    P += slab(M, 'stucco', -3.4, -18.6, 3.4, -Y, (1.2, 1.2, 0.1, 0.1), HF + 3.25, HF + 3.5, 'walnut')
    P.append(bx(M, 'cove', (5.6, 0.05, 0.04), (0, -17.2, HF + 3.22), 0.004))
    for s in (-1, 1):
        P.append(C.loft('blade', [[(s * 2.75 + a, -16.9 + b + (1.0 if z else 0), HF + (3.26 if z else -0.02)) for a, b in ((-0.07, -0.35), (0.07, -0.35), (0.07, 0.35), (-0.07, 0.35))] for z in (0, 1)], M['trav'], cap_start=True, cap_end=True, smooth=False))
        P.append(bx(M, 'cove', (0.12, 0.06, 1.4), (s * 5.5, -Y - 0.06, HF + 1.9), 0.02))   # the lamps either side
        P.append(bx(M, 'chrome', (0.2, 0.05, 1.6), (s * 5.5, -Y - 0.03, HF + 1.9), 0.02))
    # ---- balconies
    P += balustrade(M, arcs(-21.35, -15.45, 19.45, 15.05, (4.35, 1.45, 3.35, 2.05), (3, 0, 1, 2)), LV[1])
    P += balustrade(M, arcs(-19.65, -16.25, 21.85, 14.45, (1.65, 4.85, 2.05, 3.35), (3, 0, 1, 2)), LV[2])
    rt = LV[3]          # the court itself is dion_court
    # the bar at the east end: glass on three sides under its own round-ended roof
    P += slab(M, 'stucco', 11.2, -8.0, 20.2, 14.6, (1.6, 3, 3.4, 1.6), rt + 3.3, rt + 3.65, 'walnut')
    P += turn(glazing(M, 12.2, 18, rt, rt + 3.31, 1.93, 0), (0, FY3, 0))
    P += turn(glazing(M, -13, 6, rt, rt + 3.31, 2.1, 3), (12.2, 0, 0), -90)
    P += turn(glazing(M, -6, 13, rt, rt + 3.31, 2.1), (18, 0, 0), 90)
    P += turn(clad(M, 'trav', -18, -12.2, rt, rt + 3.31), (0, 13, 0), 180)
    P += [bx(M, 'walnut', (0.7, 7, 1.08), (15.6, 3, rt + 0.54), 0.02), bx(M, 'basalt', (0.95, 7.3, 0.06), (15.55, 3, rt + 1.11), 0.012), bx(M, 'cove', (0.04, 6.8, 0.04), (15.23, 3, rt + 1.05), 0.004),
          bx(M, 'roomdark', (0.12, 7, 2.6), (17.7, 3, rt + 1.35), 0.01), bx(M, 'roomwall', (5.6, 0.1, 3.2), (15.1, 9.2, rt + 1.6), 0.002)]
    for z in (0.95, 1.4, 1.85, 2.3):
        P += [bx(M, 'cove', (0.03, 6.6, 0.02), (17.62, 3, rt + z - 0.03), 0.002), bx(M, 'pane', (0.24, 6.8, 0.02), (17.5, 3, rt + z), 0.002)]
        for k in range(22):
            P.append(turned(M, ('glass', 'red', 'basalt', 'gold')[k * 7 % 4], [(0, 0), (0.036, 0), (0.038, 0.17), (0.014, 0.23), (0.014, 0.3), (0, 0.3)], (17.5, -0.2 + k * 0.3, rt + z + 0.01), segs=8))
    for k in range(6):
        P += [turned(M, 'chrome', [(0, 0), (0.2, 0), (0.2, 0.015), (0.025, 0.04), (0.025, 0.7), (0, 0.7)], (14.7, 0.4 + k * 1.05, rt), segs=16),
              C.softbox('st', (0.4, 0.4, 0.08), radius=0.035, step=0.1, mat=M['sofa'], loc=(14.7, 0.4 + k * 1.05, rt + 0.74))]
    P = bake(P)
    return P, "Dion's mansion: four levels, the roof a basketball court", {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.55, -1.0, 0.36), 'zoom': 0.9}


def dion_court():
    """The rooftop court on its own: it stays when the house is taken away to show the rooms, and he plays on it (src/hoops.js)."""
    M, P = F.Lazy(), []
    # ---- the roof: the court, a parapet of glass with tall netting frames behind each hoop
    rt = LV[3]
    ccx, ccy = -4.6, 3.4
    P.append(bx(M, 'courtkey', (30, 17.2, 0.03), (ccx + 0.2, ccy, rt + 0.015), 0.004, 2.0))
    P.append(bx(M, 'court', (28, 15, 0.03), (ccx, ccy, rt + 0.022), 0.004, 2.0))
    q = rt + 0.041

    def line(pts, w=0.05):
        o = []
        for (a, b), (c, d) in zip(pts, pts[1:]):
            l = math.hypot(c - a, d - b) or 1
            nx, ny = -(d - b) / l * w / 2, (c - a) / l * w / 2
            o.append(C.mesh_obj('ln', [(a + nx, b + ny, q), (a - nx, b - ny, q), (c - nx, d - ny, q), (c + nx, d + ny, q)], [(0, 1, 2, 3)], M['line']))
        return o
    P += line([(ccx - 14, ccy - 7.5), (ccx + 14, ccy - 7.5), (ccx + 14, ccy + 7.5), (ccx - 14, ccy + 7.5), (ccx - 14, ccy - 7.5)]) + line([(ccx, ccy - 7.5), (ccx, ccy + 7.5)])
    circ = lambda x, y, r, a0=0, a1=360, n=36: [(x + r * math.cos(math.radians(a0 + (a1 - a0) * k / n)), y + r * math.sin(math.radians(a0 + (a1 - a0) * k / n))) for k in range(n + 1)]
    P += line(circ(ccx, ccy, 1.8))
    P.append(at(letters('DION', 0.95, M['line'], (0, 0, 0), depth=0.002, bevel=0), (ccx, ccy - 0.33, q), RX(-90)))
    for s in (-1, 1):
        e = ccx + s * 14
        P.append(bx(M, 'courtkey', (5.8, 4.9, 0.012), (e - s * 2.9, ccy, rt + 0.034), 0.002, 2.0))
        P += line([(e, ccy - 2.45), (e - s * 5.8, ccy - 2.45), (e - s * 5.8, ccy + 2.45), (e, ccy + 2.45)])
        P += line(circ(e - s * 5.8, ccy, 1.8, 90 if s > 0 else -90, 270 if s > 0 else 90))
        r3 = 6.75
        a = math.degrees(math.asin(6.6 / r3))
        P += line([(e, ccy - 6.6), (e - s * 2.99, ccy - 6.6)]) + line([(e, ccy + 6.6), (e - s * 2.99, ccy + 6.6)])
        P += line(circ(e - s * 1.575, ccy, r3, 180 - a if s > 0 else -a, 180 + a if s > 0 else a))
        # the hoop: a padded steel mast with a gooseneck, glass board, rim and net
        bxx = e + s * 0.9
        P.append(turned(M, 'frame', [(0, 0), (0.3, 0), (0.3, 0.03), (0.11, 0.06), (0.11, 2.6), (0.085, 2.65), (0.085, 3.0), (0, 3.0)], (bxx, ccy, rt), segs=20))
        P.append(C.softbox('pad', (0.42, 0.42, 1.9), radius=0.1, step=0.2, mat=M['courtkey'], loc=(bxx, ccy, rt + 1.02)))
        P.append(pipe(M, 'frame', [(bxx, ccy, rt + 2.9), (bxx - s * 0.12, ccy, rt + 3.25), (bxx - s * 0.7, ccy, rt + 3.42), (e - s * 1.12, ccy, rt + 3.42)], 0.07, True))
        P.append(bx(M, 'pane', (0.03, 1.8, 1.05), (e - s * 1.2, ccy, rt + 3.42), 0.004))
        for y, z, a_, b_ in ((0, 2.9, 1.86, 0.05), (0, 3.95, 1.86, 0.05), (-0.92, 3.42, 0.05, 1.08), (0.92, 3.42, 0.05, 1.08), (0, 3.1, 0.6, 0.045), (0, 3.52, 0.6, 0.045), (-0.29, 3.31, 0.045, 0.42), (0.29, 3.31, 0.045, 0.42)):
            P.append(bx(M, 'line', (0.045, a_, b_), (e - s * 1.2, ccy + y, rt + z), 0.004))
        hx = e - s * 1.575
        P.append(C.tube('rim', [(hx + 0.23 * math.cos(k * TAU / 28), ccy + 0.23 * math.sin(k * TAU / 28), rt + 3.05) for k in range(28)], radius=0.011, mat=M['red'], res=2, bevel_res=2, closed=True, smooth_path=False))
        P.append(bx(M, 'red', (0.14, 0.12, 0.06), (e - s * 1.28, ccy, rt + 3.05), 0.01))
        for k in range(12):
            for d in (-1, 1):
                pts = [(hx + (0.225 - 0.085 * t) * math.cos((k + d * t * 1.5) * TAU / 12), ccy + (0.225 - 0.085 * t) * math.sin((k + d * t * 1.5) * TAU / 12), rt + 3.04 - 0.42 * t) for t in (0, 0.33, 0.66, 1)]
                P.append(C.tube('net', pts, radius=0.0045, mat=M['net'], res=1, bevel_res=0, smooth_path=False))
        # ball netting on posts behind it
        ex = e + s * 1.75
        for y in (-7.8, -2.6, 2.6, 7.8):
            P.append(turned(M, 'frame', [(0, 0), (0.09, 0), (0.09, 0.02), (0.035, 0.04), (0.035, 3.6), (0, 3.62)], (ex, ccy + y, rt), segs=10))
        for z in (0.1, 1.85, 3.58):
            P.append(pipe(M, 'frame', [(ex, ccy - 7.8, rt + z), (ex, ccy + 7.8, rt + z)], 0.016))
        for k in range(40):
            for d in (-1, 1):
                y0 = -7.8 + k * 0.4
                y1 = y0 + d * 3.48
                a0, a1 = max(-7.8, min(7.8, y0)), max(-7.8, min(7.8, y1))
                if abs(a1 - a0) < 0.1:
                    continue
                z0_, z1_ = rt + 0.1 + abs(a0 - y0), rt + 0.1 + abs(a1 - y0)
                P.append(C.tube('nt', [(ex, ccy + a0, z0_), (ex, ccy + a1, z1_)], radius=0.004, mat=M['net'], res=1, bevel_res=0, smooth_path=False))
    P += balustrade(M, arcs(-20.85, -8.25, 19.45, 14.85, (3.85, 1.65, 3.65, 1.85), (3, 0, 1, 2)), rt)
    # courtside benches and planters along the front
    for x in (-13, -4.6, 3.8):
        P += [bx(M, 'walnut', (2.8, 0.45, 0.07), (x, -6.9, rt + 0.45), 0.012), bx(M, 'basalt', (0.12, 0.4, 0.42), (x - 1.1, -6.9, rt + 0.21), 0.01), bx(M, 'basalt', (0.12, 0.4, 0.42), (x + 1.1, -6.9, rt + 0.21), 0.01)]
    P = bake(P)
    return P, "Dion's rooftop court: hoops, netting, benches, a glass parapet", {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.55, -1.0, 0.6), 'zoom': 0.9}


# ------------------------------------------------------------------------------ the terrace, the pool that goes right round the house
OUT, RO = (-32.0, -27.0, 32.0, 32.0), 5.0       # terrace
PO, RP = (-28.0, -22.0, 28.0, 27.0), 6.0        # pool, outer edge
PI_, RI = (-21.5, -16.5, 21.5, 16.5), 4.0       # pool, inner edge (the island)
WATER = T - 0.09


def lounger(M, x, y, z, rz=0):
    P = [C.softbox('cus', (0.68, 1.3, 0.12), radius=0.05, step=0.12, mat=M['line'], loc=(0, 0.3, 0.34))]
    b = C.softbox('cus', (0.68, 0.8, 0.12), radius=0.05, step=0.12, mat=M['line'], loc=(0, 0.4, 0))
    P.append(at(b, (0, 0.93, 0.36), RX(38)))
    P.append(at(C.softbox('pil', (0.5, 0.24, 0.1), radius=0.045, step=0.08, mat=M['teal'], loc=(0, 0.6, 0.1)), (0, 0.93, 0.36), RX(38)))
    for s in (-1, 1):
        P.append(bx(M, 'walnut', (0.05, 1.9, 0.07), (s * 0.35, 0.55, 0.24), 0.01))
        for q in (-0.3, 1.4):
            P.append(bx(M, 'walnut', (0.05, 0.05, 0.24), (s * 0.35, q, 0.12), 0.008))
    return turn(P, (x, y, z), rz)


def dion_terrace():
    M, P = F.Lazy(), []
    ring = lambda b, r, z=0, d=0: rr(*b, r, z, 12, d)
    # the outer wall of the terrace: basalt with a dressed coping, and the deck
    P.append(wall_strip(M, 'basalt', ring(OUT, RO), -0.6, T - 0.12))
    P.append(ringed(M, 'deck', ring(OUT, RO), ring(PO, RP), T, 1.9))
    for b, r, s in ((OUT, RO, 1), (PO, RP, -1), (PI_, RI, 1)):                  # copings, eased
        prof = ((0.05, -0.12), (0.05, -0.03), (0.02, 0.012), (-0.36, 0.012), (-0.38, 0.0))
        n = len(ring(b, r))
        rings = [ring(b, r, T + z, -s * d) for d, z in prof]
        o = C.mesh_obj('cope', [p for q in rings for p in q], [((k * n + i), (k * n + (i + 1) % n), ((k + 1) * n + (i + 1) % n), ((k + 1) * n + i)) if s > 0 else ((k * n + i), ((k + 1) * n + i), ((k + 1) * n + (i + 1) % n), (k * n + (i + 1) % n)) for k in range(len(prof) - 1) for i in range(n)], M['trav'])
        C.uv_box(o, 1.3)
        P.append(o)
    # the island the house stands on
    P.append(ringed(M, 'deck', ring(PI_, RI), rr(-17.5, -12.5, 17.5, 12.5, 0.5, T, 12), T, 1.9))
    # the basin: mosaic floor and walls, a bench of steps at two corners
    P.append(ringed(M, 'mosaic', ring(PO, RP), ring(PI_, RI), 0.06, 1.2))
    P.append(wall_strip(M, 'mosaic', ring(PO, RP), 0.06, T - 0.1, 1.2, out=False))
    P.append(wall_strip(M, 'mosaic', ring(PI_, RI), 0.06, T - 0.1, 1.2))
    for k in range(4):                                                        # broad steps into the water at the back, from the outer deck
        P.append(bx(M, 'mosaic', (7.0, 0.42, T - 0.32 - k * 0.27), (-14, 26.8 - k * 0.42, (T - 0.32 - k * 0.27) / 2 + 0.05), 0.02, 1.2))
    for s in (-1, 1):
        P.append(C.tube('grab', [(-14 + s * 3.2, 27.6, T), (-14 + s * 3.2, 27.6, T + 0.8), (-14 + s * 3.2, 26.9, T + 0.85), (-14 + s * 3.2, 25.5, T - 0.05), (-14 + s * 3.2, 25.4, T - 0.6)], radius=0.022, mat=M['chrome'], res=8, bevel_res=3))
    # lights under the water line
    for x in range(-24, 25, 8):
        for y, r_ in ((-21.96, 0), (26.96, 180)):
            P.append(at(C.lathe('pl', [(0, 0), (0.09, 0), (0.09, 0.02), (0.11, 0.025), (0.11, 0), (0, 0)], segs=16, mat=M['bulb']), (x, y, 0.75), RX(-90 if r_ == 0 else 90)))
    # the front bridge and the back one: stone planks a hand above the water, lit from under, water between them
    for x0, x1, ya, yb in ((-2.6, 2.6, -22.0, -16.5), (9.4, 13.0, 16.5, 27.0)):
        n = max(3, round((yb - ya) / 1.35))
        for k in range(n):
            y = ya + (k + 0.5) * (yb - ya) / n
            P.append(bx(M, 'trav', (x1 - x0, (yb - ya) / n - 0.1, 0.14), ((x0 + x1) / 2, y, T - 0.05), 0.02, 1.3))
        for s in (x0 + 0.5, x1 - 0.5):
            P += [bx(M, 'basalt', (0.3, yb - ya, 0.12), (s, (ya + yb) / 2, T - 0.2), 0.01), bx(M, 'cove', (0.04, yb - ya - 0.2, 0.03), (s + 0.17, (ya + yb) / 2, T - 0.17), 0.003)]
    # the way up: ten broad steps at the front, planters stepping down either side
    n = 10
    for k in range(n):
        P.append(bx(M, 'trav', (9.0, 0.44, T - k * T / n), (0, -27.2 - k * 0.42, (T - k * T / n) / 2), 0.018, 1.3))
        if k % 2:
            P.append(bx(M, 'cove', (8.4, 0.02, 0.02), (0, -27.42 - k * 0.42, T - k * T / n - 0.045), 0.002))
    for s in (-1, 1):
        for k, (h, l) in enumerate(((T + 0.45, 1.5), (T - 0.05, 1.5), (T - 0.6, 1.4))):
            y = -27.6 - k * 1.5
            P += [bx(M, 'basalt', (1.3, l, h), (s * 5.25, y, h / 2), 0.02, 1.4), bx(M, 'trav', (1.4, l + 0.06, 0.07), (s * 5.25, y, h), 0.015, 1.3), bx(M, 'soil', (1.06, l - 0.24, 0.03), (s * 5.25, y, h + 0.03), 0.004)]
            for q in (-0.35, 0.35):
                P += F.shrub(M, (s * 5.25, y + q, h + 0.02), 0.42, 0.62, seed=k * 5 + int(q > 0) + (s > 0) * 31, n=46)
        P += balustrade(M, [(s * 4.6, -26.85), (s * 26.9, -26.85)], T + 0.01)
        P += balustrade(M, [(p[0], p[1]) for p in rr(*OUT, RO, 0, 10, 0.15)][(0 if s < 0 else 11):(11 if s < 0 else 22)], T + 0.01)
        P += balustrade(M, [(s * 31.85, -22), (s * 31.85, 27)], T + 0.01)
        P += balustrade(M, [(p[0], p[1]) for p in rr(*OUT, RO, 0, 10, 0.15)][(33 if s < 0 else 22):(44 if s < 0 else 33)], T + 0.01)
    P += balustrade(M, [(-27, 31.85), (27, 31.85)], T + 0.01)
    # the back deck: loungers under parasols, a fire pit with a round sofa
    for k, x in enumerate((-24.5, -22.3, -6.4, -4.2, -1.2, 1.0)):
        P += lounger(M, x, 28.6, T + 0.01, 0)
    for x in (-23.4, -5.3, -0.1):
        P.append(turned(M, 'basalt', [(0, 0), (0.34, 0), (0.34, 0.06), (0.05, 0.1), (0.03, 0.12), (0.03, 2.55), (0, 2.6)], (x, 29.5, T + 0.01), segs=20))
        P.append(F.at(C.lathe('sh', [(1.5, 2.1), (1.48, 2.06), (0.75, 2.36), (0.0, 2.62)], segs=8, mat=M['cloth_white'], smooth=False), (x, 29.5, T)))
        P.append(turned(M, 'trav', [(0, 0), (0.2, 0), (0.2, 0.02), (0.04, 0.05), (0.04, 0.4), (0.26, 0.42), (0.26, 0.46), (0, 0.46)], (x, 28.9, T + 0.01), segs=20))
    fx, fy = 21.5, 29.4
    P.append(turned(M, 'basalt', [(0.32, 0.32), (0.36, 0.42), (0.62, 0.42), (0.66, 0.38), (0.5, 0.05), (0.45, 0), (0, 0)], (fx, fy, T + 0.01), segs=36))
    R = random.Random(8)
    for k in range(26):
        a, d = R.random() * TAU, 0.3 * math.sqrt(R.random())
        P.append(C.softbox('coal', (0.1, 0.09, 0.07), radius=0.03, step=0.04, mat=M['basalt'], loc=(fx + d * math.cos(a), fy + d * math.sin(a), T + 0.36 + R.random() * 0.05)))
    for k in range(12):
        a, d = R.random() * TAU, 0.2 * R.random()
        h = 0.2 + R.random() * 0.28
        P.append(C.loft('flame', [[(fx + d * math.cos(a) + 0.05 * math.sin(t * 5 + k) + w * math.cos(b), fy + d * math.sin(a) + w * math.sin(b), T + 0.38 + h * t) for b in [j * TAU / 6 for j in range(6)]] for t, w in ((0, 0.03), (0.3, 0.05), (0.7, 0.025), (1, 0.002))], M['flame'], cap_end=True))
    for k in range(5):
        a = math.radians(-20 + k * 55)
        P += turn([C.softbox('s', (1.45, 0.75, 0.24), radius=0.09, step=0.14, mat=M['sofa'], loc=(0, 0, 0.34)), C.softbox('s', (1.45, 0.22, 0.42), radius=0.09, step=0.14, mat=M['sofa'], loc=(0, 0.34, 0.6)), bx(M, 'walnut', (1.4, 0.7, 0.18), (0, 0, 0.13), 0.02)], (fx + 1.75 * math.cos(a), fy + 1.75 * math.sin(a), T + 0.01), math.degrees(a) - 90)
    P = bake(P)
    return P, "Dion's terrace, with the pool all round the house", {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.5, -1.0, 0.6), 'zoom': 0.9}


def dion_gate():
    """the drive's gate: two stone wing walls curving out to the road, piers with lanterns, a pair of bronze-black leaves standing open"""
    M, P = F.Lazy(), []
    for s in (-1, 1):
        pts = [(s * (3.6 + 4.6 * math.sin(math.radians(a))), -4.6 * (1 - math.cos(math.radians(a)))) for a in range(0, 81, 10)]
        prof = ((-0.24, 0), (-0.24, 1.9), (0.24, 1.9), (0.24, 0))
        rows = []
        for i, (x, y) in enumerate(pts):
            a = pts[max(0, i - 1)]
            b = pts[min(len(pts) - 1, i + 1)]
            l = math.hypot(b[0] - a[0], b[1] - a[1])
            nx, ny = -(b[1] - a[1]) / l, (b[0] - a[0]) / l
            rows.append([(x + nx * u, y + ny * u, z) for u, z in prof])
        o = C.loft('wing', rows, M['trav'], closed=False, cap_end=False, smooth=False)
        C.uv_box(o, 1.4)
        P.append(o)
        o = C.loft('cope', [[(x + (r[0][0] - x) * f, y + (r[0][1] - y) * f, z) for f, z in ((-1.35, 1.88), (-1.35, 1.96), (-1.2, 2.0), (1.2, 2.0), (1.35, 1.96), (1.35, 1.88))] for (x, y), r in zip(pts, rows)], M['basalt'], closed=False, smooth=False)
        C.uv_box(o, 1.0)
        P.append(o)
        P += F.pier(M, s * 3.6, 0, 2.7, 0.9) + F.pier(M, pts[-1][0] + s * 0.3, pts[-1][1], 2.3, 0.75)
        leaf = [bx(M, 'frame', (0.08, 0.08, 2.1), (0.06, 0, 1.1), 0.01), bx(M, 'frame', (0.08, 0.08, 2.1), (2.94, 0, 1.1), 0.01)]
        leaf += [bx(M, 'frame', (2.9, 0.06, 0.09), (1.5, 0, z), 0.01) for z in (0.12, 1.1, 2.1)]
        leaf += [bx(M, 'walnut', (0.14, 0.035, 0.84), (0.2 + k * 0.186, 0, z), 0.006) for k in range(15) for z in (0.6, 1.6)]
        leaf.append(at(letters('L', 0.55, M['gold'], (0, 0, 0), font=V.L.SERIF if hasattr(V, 'L') else F.SANS, depth=0.02, bevel=0.004), (1.5, -0.06, 1.32)))
        P += [at(o, (s * 3.15, 0.1, 0), RZ(90 - s * 14)) for o in leaf]
        for k in range(7):
            x, y = pts[k + 1]
            P += F.shrub(M, (x - s * 0.1, y - 0.62, 0), 0.42, 0.55, seed=k + (s > 0) * 20, n=44)
    P += [bx(M, 'frame', (0.18, 0.12, 1.25), (-4.7, -3.2, 0.62), 0.02), bx(M, 'bulb', (0.1, 0.02, 0.06), (-4.7, -3.27, 1.12), 0.004)]
    P = bake(P)
    return P, "Dion's gate", {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.3, -1.0, 0.35), 'zoom': 0.8}


def dion_garage():
    """a four-bay garage in the house's own hand: a long white slab with round ends over stone, glass roll doors with the bays lit behind"""
    M, P = F.Lazy(), []
    X, Yf, Yb, H = 13.6, -4.4, 4.4, 3.5
    P += slab(M, 'deck', -X - 0.3, Yf - 0.3, X + 0.3, Yb + 0.3, 0.3, -0.05, 0.05)
    P += slab(M, 'stucco', -X - 1.6, Yf - 1.9, X + 0.9, Yb + 0.6, (3.2, 1.4, 1.4, 2.4), H, H + 0.45, 'walnut')
    bays = [(-11.7 + k * 5.85, -11.7 + k * 5.85 + 4.95) for k in range(4)]
    edge = [-X] + [e for b in bays for e in b] + [X]
    for k in range(0, len(edge), 2):                                   # stone piers between the doors
        P += turn(clad(M, 'trav', edge[k], edge[k + 1], 0.05, H + 0.01, t=0.4), (0, Yf, 0))
    for k, (a, b) in enumerate(bays):
        c, w = (a + b) / 2, b - a
        P.append(bx(M, 'walnut', (w, 0.3, 0.62), (c, Yf + 0.16, H - 0.3), 0.012, 0.9))
        for s in (-1, 1):
            P.append(bx(M, 'frame', (0.09, 0.16, 2.86), (c + s * (w / 2 - 0.045), Yf + 0.14, 1.48), 0.01))
        for j in range(6):                                             # five rows of glass in slim frames, a rail between each
            P.append(bx(M, 'frame', (w - 0.16, 0.07, 0.07), (c, Yf + 0.14, 0.09 + j * 0.555), 0.008))
        for j in range(1, 4):
            P.append(bx(M, 'frame', (0.05, 0.06, 2.8), (a + w * j / 4, Yf + 0.14, 1.48), 0.006))
        P.append(bx(M, 'pane', (w - 0.18, 0.012, 2.74), (c, Yf + 0.14, 1.48), 0.001))
        P.append(bx(M, 'chrome', (0.34, 0.05, 0.03), (c, Yf + 0.08, 0.2), 0.008))
        # inside the bay: a light line round the ceiling, a workshop wall, a cabinet run with a tool chest
        P += [bx(M, 'roomdark', (w + 0.8, 0.06, 3.3), (c, Yb - 0.5, 1.7), 0.002), bx(M, 'cove', (w - 0.5, 0.05, 0.04), (c, Yf + 1.2, H - 0.12), 0.004), bx(M, 'cove', (w - 0.5, 0.05, 0.04), (c, Yf + 4.8, H - 0.12), 0.004)]
        P += [bx(M, 'basalt', (w - 0.4, 0.6, 0.9), (c, Yb - 0.85, 0.5), 0.015), bx(M, 'chrome', (w - 0.36, 0.64, 0.04), (c, Yb - 0.85, 0.97), 0.008)]
        for j in range(5):
            P.append(bx(M, 'chrome', (0.4, 0.02, 0.02), (a + 0.7 + j * 0.88, Yb - 1.17, 0.78), 0.004))
        if k % 2:
            P += [bx(M, 'red', (1.0, 0.5, 1.02), (c + 1.0, Yb - 1.6, 0.6), 0.03)] + [bx(M, 'chrome', (0.8, 0.02, 0.025), (c + 1.0, Yb - 1.86, 0.2 + q * 0.17), 0.005) for q in range(6)]
        else:                                                          # a rack of wheels
            for q in range(4):
                P.append(at(turned(M, 'frame', [(0.2, -0.1), (0.33, -0.1), (0.35, -0.06), (0.35, 0.06), (0.33, 0.1), (0.2, 0.1)], (0, 0, 0), segs=28), (a + 0.8 + q * 0.95, Yb - 0.75, 1.75), RX(90)))
                P.append(at(turned(M, 'chrome', [(0, 0.02), (0.06, 0.03), (0.19, 0.06), (0.2, 0.08), (0.2, -0.08), (0, -0.06)], (0, 0, 0), segs=28), (a + 0.8 + q * 0.95, Yb - 0.75, 1.75), RX(90)))
    for k in range(1, 4):                                              # walls between the bays
        P.append(bx(M, 'roomwall', (0.12, 7.6, 3.3), ((bays[k - 1][1] + bays[k][0]) / 2, 0.2, 1.7), 0.004))
    for s, x in ((-1, -X), (1, X)):
        P += turn(clad(M, 'trav', Yf if s > 0 else -Yb, Yb if s > 0 else -Yf, 0.05, H + 0.01), (x, 0, 0), 90 * s)
    P += turn(clad(M, 'stucco', -X, X, 0.05, H + 0.01, [(-9, -4, 2.2, 3.0), (4, 9, 2.2, 3.0)], course=99), (0, Yb, 0), 180)
    for x in (-6.5, 6.5):
        P += turn(glazing(M, -2.5, 2.5, 2.2, 3.0, 1.25), (x, Yb, 0), 180)
    P.append(at(letters('LYMAN', 0.34, M['chrome'], (0, 0, 0), depth=0.03, bevel=0.004), (0, Yf - 1.92, H + 0.06), RX(0)))
    for x in edge[2:-2:2]:                                             # a lamp on each pier
        P += [bx(M, 'cove', (0.09, 0.05, 0.9), (x + 0.45, Yf - 0.08, 1.9), 0.015), bx(M, 'chrome', (0.15, 0.04, 1.05), (x + 0.45, Yf - 0.03, 1.9), 0.012)]
    P = bake(P)
    return P, "Dion's garage, four bays", {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.35, -1.0, 0.3), 'zoom': 0.95}


def dion_fountain():
    """the middle of the motor court: a polished steel basketball on a basalt dish, water sheeting off the dish into a wide round basin"""
    M, P = F.Lazy(), []
    P.append(turned(M, 'trav', [(0, 0), (4.3, 0), (4.34, 0.05), (4.34, 0.46), (4.4, 0.5), (4.4, 0.58), (4.34, 0.62), (3.86, 0.62), (3.82, 0.58), (3.82, 0.1), (0, 0.1)], (0, 0, 0), segs=72))
    P.append(turned(M, 'mosaic', [(3.81, 0.56), (3.81, 0.12), (0, 0.12)], (0, 0, 0), segs=72))
    P.append(turned(M, 'water', [(3.8, 0.47), (1.0, 0.47)], (0, 0, 0), segs=72))
    P.append(turned(M, 'basalt', [(0.0, 0.1), (0.95, 0.1), (0.8, 0.5), (0.72, 0.9), (0.95, 1.2), (1.75, 1.42), (1.95, 1.5), (1.98, 1.56), (1.93, 1.6), (1.6, 1.53), (0.9, 1.46), (0, 1.44)], (0, 0, 0), segs=64))
    P.append(turned(M, 'water', [(1.86, 1.575), (0.7, 1.575)], (0, 0, 0), segs=64))
    rnd = random.Random(3)                                             # the sheet of water: broken strands, not a tube
    for k in range(60):
        a, w = k * TAU / 60 + rnd.random() * 0.05, 0.035 + rnd.random() * 0.075
        rows = []
        for t in range(7):
            f = t / 6
            r, z = 1.95 + 0.3 * f ** 0.6, 1.58 - 1.11 * f * f
            q = w * (1 - 0.45 * f)
            rows.append([(r * math.cos(a + d) , r * math.sin(a + d), z) for d in (-q / 2, q / 2)])
        P.append(C.mesh_obj('fall', [p for r in rows for p in r], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(6)], M['fallw']))
    # the ball, 1.15 m across the radius, its eight panels parted by black seams
    R0, cz = 1.15, 2.62
    ball = C.lathe('ball', [(R0 * math.sin(math.pi * k / 40), cz - R0 * math.cos(math.pi * k / 40)) for k in range(41)], segs=80, mat=M['chrome'])
    P.append(ball)
    tilt = RX(24) @ RZ(20)

    def seam(f, n=72):
        P.append(C.tube('seam', [tuple((tilt @ Vector(f(k * TAU / n))) * (R0 + 0.004) + Vector((0, 0, cz))) for k in range(n)], radius=0.022, mat=M['frame'], res=1, bevel_res=2, closed=True, smooth_path=False))
    seam(lambda a: (math.cos(a), math.sin(a), 0))
    seam(lambda a: (0, math.cos(a), math.sin(a)))
    for s in (-1, 1):                                                  # the two curved seams
        def curved(a, s=s):
            v = Vector((s * (0.62 + 0.2 * math.cos(2 * a)), math.cos(a) * 0.8, math.sin(a) * 0.8))
            return v.normalized()
        seam(curved)
    for k in range(10):
        a = k * TAU / 10
        P.append(turned(M, 'cove', [(0, 0), (0.07, 0), (0.07, 0.03), (0, 0.035)], (3.2 * math.cos(a), 3.2 * math.sin(a), 0.13), segs=14))
    P = bake(P)
    return P, "Dion's fountain, a steel basketball", {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.4, -1.0, 0.45), 'zoom': 0.95}


F.Lazy.MAKE.update({
    'water': lambda: flat('hill_water', (0.10, 0.42, 0.50), 0.04, alpha=0.62, ior=1.33),
    'fallw': lambda: flat('hill_fall', (0.82, 0.92, 0.95), 0.1, alpha=0.5, ior=1.33),
})
F.Lazy.MAKE.setdefault('flame', lambda: glow('lat_flame', (1.0, 0.5, 0.12), (1.0, 0.45, 0.08), 3.0))
BUILDERS = {'dion_house': dion_house, 'dion_court': dion_court, 'dion_terrace': dion_terrace, 'dion_gate': dion_gate, 'dion_garage': dion_garage, 'dion_fountain': dion_fountain}
if __name__ == '__main__':
    C.run(BUILDERS)
