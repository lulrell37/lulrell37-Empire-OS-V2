"""The Empire Hills Country Club's clubhouse (owner's list: "country club with golf and tennis"; "hollywood rich beverly hills vibe"): Spanish Revival,
like the old Beverly Hills clubs. White stucco, clay barrel tiles, a bell tower by the door, a covered drive, an arcade over the terrace and the course.
Numbers: src/clubPlan.js CLUB; the openings are where src/clubIn.js has them (OPEN). Front faces -Y (the road), the course is behind (+Y). z = 0 is the ground.
    .tools/blender.sh -b -t 3 --python tools/city/club.py -- club_house club_porch club_terrace club_table
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import hills as H
import latveria as L
from hills import F, C, bake, flat, glow, pipe, turned, bx, turn, rr, at, room, slab, RX, RY, RZ, TAU
from mathutils import Vector

clay = lambda n, t: (lambda: C.pbr('club_clay%d' % n, asset='Concrete034', tint=t, mix=0.82, rough=0.82, normal=0.6))
F.Lazy.MAKE.update({
    'white': lambda: C.pbr('club_stucco', asset='Concrete034', tint=(0.90, 0.87, 0.80), mix=0.94, rough=0.85, normal=0.8),
    'clay0': clay(0, (0.64, 0.31, 0.155)), 'clay1': clay(1, (0.55, 0.245, 0.115)), 'clay2': clay(2, (0.72, 0.42, 0.23)),
    'stone': lambda: C.pbr('club_stone', asset='Travertine009', tint=(0.74, 0.66, 0.53), mix=0.6, rough=0.7, normal=0.7),
    'pave': lambda: C.pbr('club_paver', asset='Travertine009', tint=(0.66, 0.50, 0.37), mix=0.75, rough=0.75, normal=0.6),
    'beam': lambda: C.pbr('club_beam', asset='Wood049', tint=(0.17, 0.085, 0.04), mix=0.75, rough=0.6, normal=0.9),
    'oakd': lambda: C.pbr('club_door', asset='Wood049', tint=(0.26, 0.13, 0.06), mix=0.7, rough=0.45, normal=0.9),
    'green': lambda: flat('club_green', (0.012, 0.075, 0.045), 0.45), 'iron': lambda: flat('club_iron', (0.02, 0.02, 0.022), 0.45, metal=0.7),
    'gold': lambda: flat('club_brass', (0.70, 0.46, 0.16), 0.28, metal=1.0), 'canvas': lambda: flat('club_canvas', (0.86, 0.82, 0.72), 0.9),
    'tile_b': lambda: C.pbr('club_blue', asset='Tiles074', tint=(0.03, 0.16, 0.36), mix=0.75, rough=0.25, normal=0.5),
    'white2': lambda: flat('club_white', (0.82, 0.82, 0.78), 0.45), 'orange': lambda: flat('club_orange', (0.75, 0.16, 0.02), 0.4), 'ball': lambda: flat('club_ball', (0.55, 0.75, 0.06), 0.85),
    'screen': lambda: flat('club_screen', (0.010, 0.050, 0.030), 0.92),
    'soilc': lambda: flat('club_soil', (0.05, 0.032, 0.02), 0.95), 'boug': lambda: flat('club_boug', (0.62, 0.02, 0.22), 0.8), 'leafd': lambda: flat('club_leaf', (0.035, 0.12, 0.03), 0.75),
})
B = 0.15                                              # the floor
EC, EW = 6.1, 5.0                                     # eaves: the middle block, the wings
PITCH = 0.42
# every opening: face -> [(centre, width, sill, springing, 'w' window | 'd' door, what is behind, depth)]; a round head sits on the springing.
# x along the front and back as the plan has it; along the sides y (the plan's -z)
OPEN = {
    'front': [(-5.4, 1.7, 0.75, 2.75, 'w', 'plain', 3.5), (5.4, 1.7, 0.75, 2.75, 'w', 'plain', 3.5)],
    'frontW': [(-17.6, 1.2, 1.15, 2.6, 'w', 'plain', 2.5), (-14.2, 1.2, 1.15, 2.6, 'w', 'plain', 2.5)],
    'frontE': [(10.4, 1.9, 0.6, 2.6, 'w', 'wood', 3.5), (14.0, 1.9, 0.6, 2.6, 'w', 'art', 3.5), (17.6, 1.9, 0.6, 2.6, 'w', 'wood', 3.5)],
    'loggia': [(-6.0, 1.9, B, 2.65, 'd', 'lounge', 5), (-3.0, 1.9, B, 2.65, 'd', 'wood', 5), (0.0, 1.9, B, 2.65, 'd', 'lounge', 5), (3.0, 1.9, B, 2.65, 'd', 'wood', 5), (6.0, 1.9, B, 2.65, 'd', 'lounge', 5)],
    'backW': [(-17.6, 2.3, B, 2.55, 'd', 'dining', 5), (-14.0, 2.3, B, 2.55, 'd', 'dining', 5), (-10.4, 2.3, B, 2.55, 'd', 'dining', 5)],
    'backE': [(10.4, 2.3, B, 2.55, 'd', 'wood', 4.5), (14.0, 2.3, B, 2.55, 'd', 'lounge', 4.5), (17.6, 2.3, B, 2.55, 'd', 'wood', 4.5)],
    'west': [(-5.0, 1.1, 1.3, 2.6, 'w', 'plain', 2), (0.6, 1.9, 0.75, 2.6, 'w', 'dining', 3), (4.4, 1.9, 0.75, 2.6, 'w', 'dining', 3), (8.2, 1.9, 0.75, 2.6, 'w', 'dining', 3)],
    'east': [(-5.6, 1.9, 0.6, 2.6, 'w', 'art', 3), (5.2, 1.9, 0.75, 2.6, 'w', 'wood', 3), (8.6, 1.9, 0.75, 2.6, 'w', 'lounge', 3)],
}


def head(c, w, spr, n=16, k=1.0):
    return [(c - w / 2 * k * math.cos(math.pi * i / n), spr + w / 2 * k * math.sin(math.pi * i / n)) for i in range(n + 1)]


def opening(M, o, seed, y=0.0, t=0.4, trim=True):
    """a round-headed window or pair of garden doors: glass, dark green bars, a fan over it, a stone band round it, the room behind"""
    c, w, s, spr, kind, what, depth = o
    P, yg, top = [], y + t - 0.12, spr + w / 2
    rim = [(c - w / 2, s)] + head(c, w, spr) + [(c + w / 2, s)]
    P.append(C.mesh_obj('gl', [(x, yg + 0.02, z) for x, z in rim], [tuple(range(len(rim)))], M['pane']))
    band = [(c - w / 2 + 0.035, s + 0.03)] + head(c, w - 0.07, spr) + [(c + w / 2 - 0.035, s + 0.03)]
    P.append(C.tube('fr', [(x, yg, z) for x, z in band], radius=0.045, mat=M['green'], res=1, bevel_res=0, smooth_path=False))
    bar = lambda a, b, q=0.022: P.append(pipe3(M, 'green', [(a[0], yg, a[1]), (b[0], yg, b[1])], q))
    P.append(bx(M, 'green', (w, 0.09, 0.09), (c, yg, spr), 0.008))
    for k in (1, 2, 3, 4, 5):                              # the fan
        a = math.pi * k / 6
        bar((c + 0.18 * math.cos(a), spr + 0.18 * math.sin(a)), (c + (w / 2 - 0.04) * math.cos(a), spr + (w / 2 - 0.04) * math.sin(a)), 0.016)
    P.append(C.tube('fan', [(x, yg, z) for x, z in head(c, 0.36, spr, 8)], radius=0.018, mat=M['green'], res=1, bevel_res=1, smooth_path=False))
    if kind == 'd':
        for q in (-1, 1):
            m = c + q * w / 4
            P += [bx(M, 'green', (0.09, 0.07, spr - s), (c + q * 0.05, yg - 0.01, (s + spr) / 2), 0.008), bx(M, 'green', (0.09, 0.07, spr - s), (c + q * (w / 2 - 0.08), yg - 0.01, (s + spr) / 2), 0.008), bx(M, 'green', (w / 2 - 0.1, 0.06, 0.42), (m, yg, s + 0.24), 0.008), bx(M, 'green', (w / 2 - 0.36, 0.075, 0.24), (m, yg, s + 0.24), 0.02)]
            for z in (0.36, 0.68):
                bar((c + q * 0.09, s + 0.45 + (spr - s - 0.45) * z), (c + q * (w / 2 - 0.1), s + 0.45 + (spr - s - 0.45) * z))
            bar((m, s + 0.45), (m, spr))
            P += [pipe(M, 'gold', [(c + q * 0.05, yg - 0.05, s + 1.02), (c + q * 0.05, yg - 0.09, s + 1.02), (c + q * 0.17, yg - 0.09, s + 1.02)], 0.010)]
    else:
        n = 2 if w < 1.4 else 4
        for k in range(1, n):
            bar((c - w / 2 + w * k / n, s), (c - w / 2 + w * k / n, spr), 0.035 if k * 2 == n else 0.02)
        for k in range(1, 4):
            bar((c - w / 2, s + (spr - s) * k / 4), (c + w / 2, s + (spr - s) * k / 4), 0.02)
        P += [bx(M, 'stone', (w + 0.42, 0.34, 0.12), (c, y - 0.02, s - 0.06), 0.03)]
        if w < 1.4:                                         # an iron grille with a belly, as the old houses have
            for k in range(5):
                x = c - w / 2 + 0.1 + (w - 0.2) * k / 4
                P.append(pipe(M, 'iron', [(x, y - 0.06, s + 0.04), (x, y - 0.20, s + 0.22), (x, y - 0.22, s + 0.55), (x, y - 0.08, s + 1.0), (x, y - 0.08, spr + 0.1)], 0.010, True))
            for z in (0.22, 1.0, spr - s):
                P.append(pipe(M, 'iron', [(c - w / 2, y - (0.20 if z < 0.5 else 0.08), s + z), (c + w / 2, y - (0.20 if z < 0.5 else 0.08), s + z)], 0.012))
    if trim:
        P.append(L.archivolt(M, 'stone', c, w, spr, 'round', y, 0.17, 0.05, 20, jamb=s))
        P.append(C.loft('key', [[(c - 0.10, y - 0.09, top - 0.02), (c + 0.10, y - 0.09, top - 0.02), (c + 0.15, y - 0.09, top + 0.28), (c - 0.15, y - 0.09, top + 0.28)], [(c - 0.10, y, top - 0.02), (c + 0.10, y, top - 0.02), (c + 0.15, y, top + 0.28), (c - 0.15, y, top + 0.28)]], M['stone'], cap_start=True, cap_end=True, smooth=False))
    P += turn(behind(M, c, w, max(B, s - 0.7), min(4.3, top + 0.35), depth, what, seed), (0, y + t - 0.1, 0))
    return P


def behind(M, c, w, z0, z1, depth, what, seed):
    """what shows through a window from outside: the room's walls and light, a laid table, a leather armchair and a lamp"""
    P = room(M, c - w / 2 - 0.3, c + w / 2 + 0.3, z0, z1, depth, 'plain' if what in ('dining', 'lounge', 'wood') else what, seed)
    P.append(bx(M, 'beam', (w + 0.6, depth - 0.1, 0.03), (c, depth / 2 + 0.08, z0 + 0.012), 0.0))   # the floor, or the lawn under the house shows
    if what == 'dining':
        P += [turned(M, 'canvas', [(0, 0.76), (0.50, 0.76), (0.52, 0.74), (0.54, 0.40), (0.50, 0.40)], (c, 1.7, z0), segs=20), turned(M, 'cove', [(0, 0), (0.05, 0.02), (0.055, 0.12), (0, 0.16)], (c, 1.7, z0 + 0.77), segs=10)]
        for q in (-1, 1):
            P += [bx(M, 'beam', (0.44, 0.44, 0.07), (c + q * 0.74, 1.7, z0 + 0.46), 0.02), bx(M, 'beam', (0.05, 0.42, 0.50), (c + q * 0.95, 1.7, z0 + 0.74), 0.02)] + [bx(M, 'beam', (0.04, 0.04, 0.44), (c + q * 0.74 + a, 1.7 + b, z0 + 0.22), 0.0) for a in (-0.18, 0.18) for b in (-0.18, 0.18)]
    elif what in ('lounge', 'wood'):
        P.append(bx(M, 'walnut', (w + 0.5, 0.06, 1.3), (c, depth - 0.1, z0 + 0.65), 0.004))
        if what == 'lounge':
            P += [bx(M, 'beam', (0.80, 0.74, 0.30), (c, 2.1, z0 + 0.30), 0.06), bx(M, 'beam', (0.80, 0.20, 0.52), (c, 2.44, z0 + 0.64), 0.07), bx(M, 'beam', (0.17, 0.74, 0.30), (c - 0.42, 2.1, z0 + 0.48), 0.06), bx(M, 'beam', (0.17, 0.74, 0.30), (c + 0.42, 2.1, z0 + 0.48), 0.06)]
        P += [turned(M, 'cove', [(0, 0), (0.17, 0.02), (0.2, 0.2), (0.13, 0.34), (0, 0.35)], (c + w * 0.38, depth - 0.7, z0 + 1.35), segs=14), pipe3(M, 'iron', [(c + w * 0.38, depth - 0.7, z0), (c + w * 0.38, depth - 0.7, z0 + 1.4)], 0.014)]
    return P


def pipe3(M, m, pts, r):
    return C.tube('b', pts, radius=r, mat=M[m], res=1, bevel_res=0, smooth_path=False)


def wall(M, x0, x1, z1, ops, seed, t=0.4, z0=-0.3, base=True):
    P = [L.wall(M, 'white', x0, x1, z0, z1, [(o[0] - o[1] / 2, o[0] + o[1] / 2, o[2], o[3], 'round') for o in ops], 0.0, t, 1.8)]
    for k, o in enumerate(ops):
        P += opening(M, o, seed + k)
    if base:                                               # a stone foot, stopping at the doors
        x = x0
        for a, b in sorted((o[0] - o[1] / 2 - 0.17, o[0] + o[1] / 2 + 0.17) for o in ops if o[2] < 0.5) + [(x1, x1)]:
            if a - x > 0.05:
                P.append(bx(M, 'stone', (a - x, 0.09, 0.62), ((a + x) / 2, 0.0, 0.16), 0.02))
            x = b
    return P


def tiles(M, poly, skip=None, pw=0.34, cl=0.52, seed=0):
    """clay barrel tiles on one slope. poly: corners in space, the first two are the eave. Each tile is a half round that laps the one below"""
    r = random.Random(seed)
    V = [Vector(p) for p in poly]
    A = V[0]
    ux = (V[1] - A).normalized()
    nrm = None
    for q in V[2:]:
        c = ux.cross(q - A)
        if c.length > 1e-6:
            nrm = c.normalized(); break
    if nrm.z < 0:
        nrm = -nrm
    vy = nrm.cross(ux)
    if vy.z < 0:
        vy = -vy
    pts = [((q - A).dot(ux), (q - A).dot(vy)) for q in V]
    u0, u1 = min(p[0] for p in pts), max(p[0] for p in pts)
    n = max(1, round((u1 - u0) / pw))
    w = (u1 - u0) / n
    prof = [(-0.5, 0.0), (-0.32, 0.080), (0.0, 0.112), (0.32, 0.080), (0.5, 0.0)]
    N = len(prof)
    vs, fs = [[], [], []], [[], [], []]
    for i in range(n):
        u = u0 + (i + 0.5) * w
        hit = []
        for a, b in zip(pts, pts[1:] + pts[:1]):
            if (a[0] < u) != (b[0] < u):      # (a column right under the peak counts too)
                hit.append(a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0]))
        if len(hit) < 2:
            continue
        lo, hi = min(hit), max(hit)
        k = 0
        while lo + k * cl < hi - 0.02:
            a, b = lo + k * cl - (0.05 if k == 0 else 0.0), min(hi, lo + (k + 1) * cl + 0.05)
            k += 1
            mid = A + ux * u + vy * ((a + b) / 2)
            if skip and skip(mid.x, mid.y, mid.z):
                continue
            m = r.choice((0, 0, 0, 1, 1, 2))
            d, tw = r.uniform(-0.006, 0.006), r.uniform(-0.008, 0.008)
            base = len(vs[m])
            for v, lift, s in ((a, 0.052, 1.06), (b, 0.0, 0.94)):
                vs[m] += [tuple(A + ux * (u + p * w * s + tw * (v == a)) + vy * v + nrm * (h * s + lift + d)) for p, h in prof]
            vs[m] += [tuple(A + ux * (u + p * w * 0.86 + tw) + vy * (a + 0.004) + nrm * (h * 0.80 + 0.034 + d)) for p, h in prof]
            for j in range(N - 1):
                fs[m].append((base + j, base + j + 1, base + N + 1 + j, base + N + j))
                fs[m].append((base + 2 * N + j, base + 2 * N + 1 + j, base + 1 + j, base + j))
    P = []
    for m in range(3):
        if fs[m]:
            o = C.mesh_obj('tiles', vs[m], fs[m], M['clay%d' % m], smooth=False)
            C.uv_box(o, 1.2)
            P.append(o)
    top = V if (V[1] - V[0]).cross(V[2] - V[0]).dot(nrm) > 0 else V[::-1]                          # the boards the tiles lie on: seen from above between them and from below at the eaves
    n = len(top)
    under = C.mesh_obj('under', [tuple(p) for p in top] + [tuple(p - nrm * 0.03) for p in reversed(top)], [tuple(range(n)), tuple(range(n, 2 * n))], M['beam'])
    return P + [under]


def caps(M, a, b, seed=0):
    """the row of tiles along a hip or a ridge"""
    a, b, r, P = Vector(a), Vector(b), random.Random(seed), []
    n = max(1, round((b - a).length / 0.42))
    d = (b - a).normalized()
    side = d.cross(Vector((0, 0, 1))).normalized()
    up = side.cross(d)
    for k in range(n):
        p, q = a.lerp(b, k / n) - d * 0.03, a.lerp(b, (k + 1) / n) + d * 0.03
        ring = lambda c, s, l: [tuple(c + side * (0.15 * s * math.cos(t)) + up * (0.13 * s * math.sin(t) + l)) for t in [math.pi * j / 6 for j in range(7)]]
        o = C.loft('cap', [ring(p, 0.86, 0.02), ring(p, 1.08, 0.06), ring(q, 0.95, 0.01)], M['clay%d' % r.choice((0, 0, 1, 2))], closed=False, smooth=False)
        C.uv_box(o, 1.2)
        P.append(o)
    return P


def hip(M, x0, y0, x1, y1, ze, pitch=PITCH, over=0.75, seed=0, skip=None, ends=(1, 1), tails=True, cut=None):
    """a hipped roof. ends: hipped (1) or run on straight (0) at each end of the long way"""
    x0, y0, x1, y1 = x0 - over * (ends[0] if x1 - x0 > y1 - y0 else 1), y0 - over * (1 if x1 - x0 > y1 - y0 else ends[0]), x1 + over * (ends[1] if x1 - x0 > y1 - y0 else 1), y1 + over * (1 if x1 - x0 > y1 - y0 else ends[1])
    z = ze - over * pitch
    P = []
    if x1 - x0 > y1 - y0:
        h = (y1 - y0) / 2
        yc, a, b, zr = (y0 + y1) / 2, x0 + h * ends[0], x1 - h * ends[1], z + h * pitch
        P += tiles(M, [(x0, y0, z), (x1, y0, z), (b, yc, zr), (a, yc, zr)], skip, seed=seed) + tiles(M, [(x1, y1, z), (x0, y1, z), (a, yc, zr), (b, yc, zr)], skip, seed=seed + 1)
        if ends[0]: P += tiles(M, [(x0, y1, z), (x0, y0, z), (a, yc, zr)], skip, seed=seed + 2) + caps(M, (x0, y0, z), (a, yc, zr), 3) + caps(M, (x0, y1, z), (a, yc, zr), 4)
        if ends[1]: P += tiles(M, [(x1, y0, z), (x1, y1, z), (b, yc, zr)], skip, seed=seed + 3) + caps(M, (x1, y0, z), (b, yc, zr), 5) + caps(M, (x1, y1, z), (b, yc, zr), 6)
        P += caps(M, (a, yc, zr), (b, yc, zr), 7) if b - a > 0.1 else []
    else:
        h = (x1 - x0) / 2
        xc, a, b, zr = (x0 + x1) / 2, y0 + h * ends[0], y1 - h * ends[1], z + h * pitch
        P += tiles(M, [(x1, y0, z), (x1, y1, z), (xc, b, zr), (xc, a, zr)], skip, seed=seed) + tiles(M, [(x0, y1, z), (x0, y0, z), (xc, a, zr), (xc, b, zr)], skip, seed=seed + 1)
        if ends[0]: P += tiles(M, [(x0, y0, z), (x1, y0, z), (xc, a, zr)], skip, seed=seed + 2) + caps(M, (x0, y0, z), (xc, a, zr), 3) + caps(M, (x1, y0, z), (xc, a, zr), 4)
        if ends[1]: P += tiles(M, [(x1, y1, z), (x0, y1, z), (xc, b, zr)], skip, seed=seed + 3) + caps(M, (x0, y1, z), (xc, b, zr), 5) + caps(M, (x1, y1, z), (xc, b, zr), 6)
        P += caps(M, (xc, a, zr), (xc, b, zr), 7) if b - a > 0.1 else []
    if tails:                                              # carved rafter ends under the eaves
        for (ax, ay), (bx_, by), n in (((x0, y0), (x1, y0), (0, 1)), ((x1, y0), (x1, y1), (-1, 0)), ((x1, y1), (x0, y1), (0, -1)), ((x0, y1), (x0, y0), (1, 0))):
            l = math.hypot(bx_ - ax, by - ay)
            for k in range(1, int(l / 0.62)):
                f = k / int(l / 0.62)
                px, py = ax + (bx_ - ax) * f, ay + (by - ay) * f
                if cut and cut(px, py):
                    continue
                s = [(0.10, -0.03), (0.10, -0.10), (0.18, -0.17), (0.95, -0.17 + 0.8 * pitch), (0.95, -0.03 + 0.85 * pitch)]
                P.append(C.loft('raft', [[(px + n[0] * d + n[1] * w, py + n[1] * d + n[0] * w, z + q) for d, q in s] for w in (-0.045, 0.045)], M['beam'], cap_start=True, cap_end=True, smooth=False))
    return P, zr


def lamp(M, x, y, z):
    """an iron lantern on a scrolled arm, on a wall facing -Y"""
    P = [bx(M, 'iron', (0.12, 0.03, 0.34), (x, y - 0.015, z + 0.1), 0.01), pipe(M, 'iron', [(x, y - 0.02, z + 0.2), (x, y - 0.18, z + 0.32), (x, y - 0.32, z + 0.26), (x, y - 0.34, z + 0.12)], 0.013, True)]
    P += [turned(M, 'iron', [(0, 0.12), (0.03, 0.10), (0.13, 0.0), (0.12, -0.02), (0, -0.02)], (x, y - 0.34, z), segs=6), turned(M, 'cove', [(0, -0.36), (0.07, -0.36), (0.105, -0.02), (0, -0.02)], (x, y - 0.34, z), segs=6), turned(M, 'iron', [(0, -0.42), (0.03, -0.40), (0.085, -0.37), (0.08, -0.35), (0, -0.35)], (x, y - 0.34, z), segs=6)]
    for k in range(6):
        a = TAU * k / 6
        P.append(pipe3(M, 'iron', [(x + 0.072 * math.cos(a), y - 0.34 + 0.072 * math.sin(a), z - 0.36), (x + 0.108 * math.cos(a), y - 0.34 + 0.108 * math.sin(a), z - 0.02)], 0.007))
    return P


def column(M, x, y, z0, z1, r=0.2):
    h = z1 - z0
    P = [turned(M, 'stone', [(0, 0), (r * 1.5, 0), (r * 1.5, 0.05), (r * 1.35, 0.09), (r * 1.42, 0.13), (r * 1.1, 0.18), (r, 0.24), (r * 1.02, h * 0.4), (r * 0.88, h - 0.42), (r * 0.98, h - 0.40), (r * 0.98, h - 0.36), (r * 0.88, h - 0.34), (r * 0.95, h - 0.26), (r * 1.42, h - 0.12), (0, h - 0.12)], (x, y, z0), segs=28)]
    P += [bx(M, 'stone', (r * 3.1, r * 3.1, 0.12), (x, y, z1 - 0.06), 0.02), bx(M, 'stone', (r * 3.2, r * 3.2, 0.10), (x, y, z0 + 0.02), 0.02)]
    for k in range(8):                                     # leaves round the capital
        a = TAU * k / 8
        P.append(at(C.loft('lf', [[(-0.05, 0, 0), (0, 0.012, 0), (0.05, 0, 0)], [(-0.055, 0.03, 0.10), (0, 0.05, 0.10), (0.055, 0.03, 0.10)], [(-0.02, 0.10, 0.17), (0, 0.11, 0.165), (0.02, 0.10, 0.17)]], M['stone'], closed=False), (x + r * 0.9 * math.cos(a), y + r * 0.9 * math.sin(a), z1 - 0.32), RZ(math.degrees(a) - 90)))
    return P


def arcade(M, cs, w, spr, top, x0, x1, t=0.5, y=0.0):
    """round arches on columns"""
    P = [L.wall(M, 'white', x0, x1, spr, top, [(c - w / 2, c + w / 2, spr, spr, 'round') for c in cs], y - t / 2, t, 1.8), turn([L.wall(M, 'white', -x1, -x0, spr, top, [(-c - w / 2, -c + w / 2, spr, spr, 'round') for c in cs], 0, 0.01, 1.8)], (0, y + t / 2, 0), 180)[0]]
    P += [L.archivolt(M, 'stone', c, w, spr, 'round', y - t / 2, 0.15, 0.045, 20) for c in cs]
    return P


def vine(M, x, y, z0, z1, seed, spread=0.7, n=420):
    """bougainvillea climbing a post: a twisting stem, leaves, clusters of papery flowers, heavier at the top"""
    r = random.Random(seed)
    stem = [(x + 0.12 * math.sin(k * 0.9 + seed), y - 0.05 + 0.05 * math.cos(k * 1.3), z0 + (z1 - z0) * k / 12) for k in range(13)]
    P = [pipe(M, 'beam', stem, 0.022, True)]
    Q = {'leafd': ([], []), 'boug': ([], [])}
    for k in range(n):
        f = r.random() ** 0.55
        z, s = z0 + 0.3 + (z1 - z0) * f, spread * (0.25 + 0.75 * f)
        px, py, pz = x + r.gauss(0, 0.5) * s, y - abs(r.gauss(0, 0.16)) - 0.04, z + r.gauss(0, 0.12)
        m = 'boug' if r.random() < 0.25 + 0.5 * f else 'leafd'
        vs, fs = Q[m]
        for j in range(3):
            a, l, w = r.random() * TAU, r.uniform(0.06, 0.11), r.uniform(0.028, 0.046)
            e = Vector((math.cos(a), r.uniform(-0.8, 0.1), math.sin(a))).normalized() * l
            sd = e.cross(Vector((r.random(), 1, r.random()))).normalized() * w
            c = Vector((px + r.gauss(0, 0.03), py + r.gauss(0, 0.02), pz + r.gauss(0, 0.03)))
            b = len(vs)
            vs += [tuple(c), tuple(c + e * 0.5 + sd), tuple(c + e), tuple(c + e * 0.5 - sd)]
            fs.append((b, b + 1, b + 2, b + 3))
            g = e.cross(sd).normalized() * 0.002           # (its back: its own corners, or the two sides' normals cancel out)
            vs += [tuple(Vector(q) - g) for q in vs[b:b + 4]]
            fs.append((b + 7, b + 6, b + 5, b + 4))
    return P + [C.mesh_obj('vine', vs, fs, M[m]) for m, (vs, fs) in Q.items() if fs]


def club_house():
    M, P = F.Lazy(), []
    # ---- the middle block and the two wings
    door = (0.0, 2.4, B, 2.55)
    P += turn([L.wall(M, 'white', -8, 8, -0.3, EC, [(o[0] - o[1] / 2, o[0] + o[1] / 2, o[2], o[3], 'round') for o in OPEN['front']] + [(-1.2, 1.2, B, door[3], 'round')], 0, 0.4, 1.8)] + [q for k, o in enumerate(OPEN['front']) for q in opening(M, o, 1 + k)]
              + [bx(M, 'stone', (6.4, 0.09, 0.62), (s * 4.8, 0, 0.16), 0.02) for s in (-1, 1)], (0, -11, 0))
    P += front_door(M, -11)
    for s, f, b, sd in ((-1, 'frontW', 'backW', 'west'), (1, 'frontE', 'backE', 'east')):
        x0, x1 = (-20, -8) if s < 0 else (8, 20)
        P += turn(wall(M, x0, x1, EW, OPEN[f], 10 + s), (0, -8, 0))
        P += turn(wall(M, -x1, -x0, EW, [(-o[0], *o[1:]) for o in OPEN[b]], 20 + s), (0, 11, 0), 180)
        # the side walls: seen from outside, left to right is -y..y on the east, y..-y on the west
        P += turn(wall(M, -8 if s > 0 else -11, 11 if s > 0 else 8, EW, [((o[0] if s > 0 else -o[0]), *o[1:]) for o in OPEN[sd]], 30 + s), (s * 20, 0, 0), 90 * s)
        # the middle block's own sides, over the wings' roofs and in front of them; the wing's inner side along the arcade
        P += turn([L.wall(M, 'white', -11 if s > 0 else -8, 8 if s > 0 else 11, -0.3, EC, [], 0, 0.3, 1.8)], (s * 8, 0, 0), 90 * s)
        P += turn([L.wall(M, 'white', -11 if s > 0 else 8, -8 if s > 0 else 11, -0.3, EW, [], 0, 0.3, 1.8)], (s * 8, 0, 0), -90 * s)
    P += turn(wall(M, -8, 8, EC, [(-o[0], *o[1:]) for o in OPEN['loggia']], 40), (0, 8, 0), 180)
    # ---- the roofs: one long hip front to back over the middle, a hip out over each wing that runs in under it
    under = lambda x, y, z: abs(x) < 8.75 and -11.7 < y < 8.7 and z < EC - 0.75 * PITCH + min(8.75 - abs(x), y + 11.75, 8.75 - y) * PITCH - 0.12
    a, zc = hip(M, -8, -11, 8, 8, EC, seed=70)
    P += a
    for s in (-1, 1):
        x0, x1 = (-20, 0) if s < 0 else (0, 20)
        a, _ = hip(M, x0, -8, x1, 11, EW, seed=80 + s * 3, skip=under, ends=(1, 0) if s < 0 else (0, 1), cut=lambda px, py: abs(px) < 8.4)
        P += a
    # a moulded band under the eaves
    for x0, x1, y, z, rz in ((-8, 8, -11, EC, 0), (-20, -12, -8, EW, 0), (8, 20, -8, EW, 0)):
        P.append(bx(M, 'stone', (x1 - x0, 0.10, 0.14), ((x0 + x1) / 2, y - 0.03, z - 0.62), 0.03))
    P += [bx(M, 'stone', (0.10, 19, 0.14), (s * 20.03, 1.5, EW - 0.62), 0.03) for s in (-1, 1)] + [bx(M, 'stone', (12, 0.10, 0.14), (s * 14, 11.03, EW - 0.62), 0.03) for s in (-1, 1)]
    P += tower(M, -10.0, -9.95)
    # ---- chimneys with little tiled houses on top
    for x, y, z0, z1 in ((4.4, 2.4, 7.0, 10.6), (-15.6, 3.6, 6.4, 10.2), (15.2, 3.0, 6.4, 10.2)):
        P += [bx(M, 'white', (1.3, 0.95, z1 - z0), (x, y, (z0 + z1) / 2), 0.03, 1.8), bx(M, 'stone', (1.5, 1.15, 0.12), (x, y, z1), 0.03)]
        P += [bx(M, 'white', (0.18, 0.95, 0.42), (x + q * 0.55, y, z1 + 0.26), 0.01) for q in (-1, 0, 1)]
        P += tiles(M, [(x - 0.85, y - 0.72, z1 + 0.44), (x + 0.85, y - 0.72, z1 + 0.44), (x + 0.85, y, z1 + 0.80), (x - 0.85, y, z1 + 0.80)], cl=0.4) + tiles(M, [(x + 0.85, y + 0.72, z1 + 0.44), (x - 0.85, y + 0.72, z1 + 0.44), (x - 0.85, y, z1 + 0.80), (x + 0.85, y, z1 + 0.80)], cl=0.4) + caps(M, (x - 0.85, y, z1 + 0.80), (x + 0.85, y, z1 + 0.80))
    # ---- lanterns by the doors, flowers up the walls
    for x in (-3.2, 3.2):
        P += lamp(M, x, -11.02, 2.7)
    for s in (-1, 1):
        for x in (12.2, 15.8):
            P += turn(lamp(M, 0, 0, 2.75), (s * x, 11.02, 0), 180)
    for x, y, rz, z1, sd in ((8.0, 11.04, 180, 4.3, 3), (-8.0, 11.04, 180, 4.3, 5), (19.4, -8.04, 0, 4.2, 7), (-19.4, -8.04, 0, 4.2, 9)):
        P += turn(vine(M, 0, 0, 0, z1, sd), (x, y, 0), rz)
    P.append(bx(M, 'roomdark', (15, 9, 4), (0, -2.6, 2.3), 0.002))
    P = bake(P)
    return P, "The Empire Hills Country Club", {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (-0.6, -1.0, 0.42), 'zoom': 0.95}


def front_door(M, y):
    """a pair of tall carved oak doors under a round fanlight, a band of blue tiles and stone round them"""
    P, w, spr = [], 2.4, 2.55
    yb = y + 0.26
    for s in (-1, 1):
        P.append(bx(M, 'oakd', (w / 2 - 0.02, 0.09, spr - B), (s * w / 4, yb, (B + spr) / 2), 0.01))
        for i in range(2):
            for j in range(4):
                P.append(bx(M, 'oakd', (0.42, 0.05, 0.44), (s * (0.34 + i * 0.52), yb - 0.055, B + 0.42 + j * 0.56), 0.035))
                P.append(turned(M, 'iron', [(0.035, 0), (0.03, 0.02), (0, 0.035)], (s * (0.34 + i * 0.52), yb - 0.08, B + 0.42 + j * 0.56), RX(90), 10))
        P.append(pipe(M, 'gold', [(s * 0.09, yb - 0.06, B + 0.85), (s * 0.09, yb - 0.13, B + 0.90), (s * 0.09, yb - 0.13, B + 1.35), (s * 0.09, yb - 0.06, B + 1.40)], 0.014))
    P.append(bx(M, 'oakd', (w, 0.14, 0.14), (0, yb, spr + 0.02), 0.02))
    rim = head(0, w, spr)
    P.append(C.mesh_obj('gl', [(x, yb + 0.02, z) for x, z in rim], [tuple(range(len(rim)))], M['pane']))
    for k in range(1, 8):
        a = math.pi * k / 8
        P.append(pipe(M, 'iron', [(0.25 * math.cos(a), yb, spr + 0.25 * math.sin(a)), (1.18 * math.cos(a), yb, spr + 1.18 * math.sin(a))], 0.014))
    P += [C.tube('fan', [(x, yb, z) for x, z in head(0, q, spr)], radius=0.016, mat=M['iron'], res=1, bevel_res=1, smooth_path=False) for q in (0.5, 1.5)]
    P.append(bx(M, 'roomwall', (3.2, 0.05, 3.8), (0, y + 2.6, 2.05), 0.002))
    P += [L.archivolt(M, 'tile_b', 0, w, spr, 'round', y, 0.20, 0.03, 24, jamb=B), L.archivolt(M, 'stone', 0, w + 0.40, spr, 'round', y, 0.26, 0.09, 24, jamb=B)]
    return P


def crest(M, x, y, z, s=1.0):
    """the club's arms: a green shield, a gold rim, two crossed clubs, a ball over them"""
    out = lambda k, yy: [(x + a * s * k, yy, z + b * s * k) for a, b in ((-0.5, 0.6), (0, 0.55), (0.5, 0.6), (0.5, 0.05), (0.38, -0.35), (0, -0.7), (-0.38, -0.35), (-0.5, 0.05))]
    P = [C.loft('sh', [out(1.1, y), out(1.1, y - 0.07), out(1.02, y - 0.09)], M['gold'], cap_end=True, smooth=False), C.loft('sf', [out(1.0, y - 0.085), out(0.98, y - 0.105)], M['green'], cap_end=True, smooth=False)]
    for q in (-1, 1):
        P += [pipe(M, 'gold', [(x - q * 0.30 * s, y - 0.13, z + 0.36 * s), (x + q * 0.24 * s, y - 0.13, z - 0.34 * s)], 0.018 * s), C.softbox('hd', (0.20 * s, 0.05, 0.10 * s), radius=0.03 * s, step=0.05, mat=M['gold'], loc=(x + q * 0.31 * s, y - 0.13, z - 0.37 * s))]
    P.append(turned(M, 'canvas', [(0.09 * s * math.cos(t), 0.09 * s * math.sin(t)) for t in [-math.pi / 2 + math.pi * k / 12 for k in range(13)]], (x, y - 0.12, z + 0.34 * s), None, 20))
    return P


def tower(M, cx, cy, h=9.6, w=3.9):
    """the bell tower: plain white below, a clock, then an open belfry of paired arches, a tiled cap and a gilded golfer's flag"""
    P, r = [], w / 2
    for k in range(4):
        rz = 90 * k
        ops = [(-0.45, 0.45, 5.6, 6.5, 'round')] if k == 0 else []
        P += turn([L.wall(M, 'white', -r, r, -0.3, h, ops, 0, 0.4, 1.8), bx(M, 'stone', (w + 0.16, 0.12, 0.66), (0, 0, 0.16), 0.02), bx(M, 'stone', (w + 0.36, 0.26, 0.16), (0, -0.06, h - 0.05), 0.04), bx(M, 'stone', (w + 0.2, 0.16, 0.10), (0, -0.02, h - 0.22), 0.03)], (cx + r * math.sin(math.radians(rz)), cy - r * math.cos(math.radians(rz)), 0), rz)
        # the belfry's side
        P += turn([L.wall(M, 'white', -r + 0.15, r - 0.15, h, h + 2.7, [(-1.42, -0.12, h + 0.55, h + 1.55, 'round'), (0.12, 1.42, h + 0.55, h + 1.55, 'round')], 0, 0.34, 1.8), turn([L.wall(M, 'white', -r + 0.4, r - 0.4, h, h + 2.7, [(-1.42, -0.12, h + 0.55, h + 1.55, 'round'), (0.12, 1.42, h + 0.55, h + 1.55, 'round')], 0, 0.02, 1.8)], (0, 0.36, 0), 180)[0],
                   L.archivolt(M, 'stone', -0.77, 1.3, h + 1.55, 'round', 0, 0.12, 0.04, 16), L.archivolt(M, 'stone', 0.77, 1.3, h + 1.55, 'round', 0, 0.12, 0.04, 16), bx(M, 'stone', (w - 0.1, 0.30, 0.10), (0, 0.02, h + 0.52), 0.02)],
                  (cx + (r - 0.15) * math.sin(math.radians(rz)), cy - (r - 0.15) * math.cos(math.radians(rz)), 0), rz)
        for x in (-1.6, 0, 1.6):
            P += turn([turned(M, 'stone', [(0, 0), (0.12, 0), (0.12, 0.05), (0.08, 0.10), (0.075, 0.75), (0.12, 0.92), (0.13, 0.98), (0, 0.98)], (x, -0.02, h + 0.57), segs=14)], (cx + (r - 0.15) * math.sin(math.radians(rz)), cy - (r - 0.15) * math.cos(math.radians(rz)), 0), rz)
        if k in (0, 3, 1):                                  # the clock, on the sides you can see it from
            q = [turned(M, 'canvas', [(0, 0), (0.72, 0), (0.72, 0.03), (0, 0.03)], (0, 0, 7.75), RX(90), 40), at(C.lathe('rn', [(0.70, 0), (0.86, 0), (0.86, 0.07), (0.78, 0.10), (0.70, 0.07)], segs=40, mat=M['stone'], cap=False), (0, 0, 7.75), RX(90))]
            q += [at(bx(M, 'iron', (0.05 if j % 3 else 0.075, 0.015, 0.15), (0, 0, 0.56), 0.002), (0, -0.04, 7.75), RY(30 * j)) for j in range(12)]
            q += [at(bx(M, 'iron', (0.055, 0.015, 0.40), (0, 0, 0.15), 0.004), (0, -0.05, 7.75), RY(-55)), at(bx(M, 'iron', (0.04, 0.015, 0.58), (0, 0, 0.24), 0.004), (0, -0.06, 7.75), RY(60))]
            P += turn(q, (cx + r * math.sin(math.radians(rz)), cy - r * math.cos(math.radians(rz)), 0), rz)
    P += turn([bx(M, 'roomwall', (0.9, 0.04, 1.6), (0, 0.5, 6.3), 0.002), bx(M, 'pane', (0.9, 0.02, 1.4), (0, 0.3, 6.25), 0.002)] + [pipe(M, 'iron', [(x, 0.05, 5.62), (x, 0.05, 6.5 + math.sqrt(max(0, 0.2025 - x * x)))], 0.012) for x in (-0.3, -0.1, 0.1, 0.3)]
              + [bx(M, 'stone', (1.3, 0.5, 0.12), (0, -0.16, 5.54), 0.03), L.archivolt(M, 'stone', 0, 0.9, 6.5, 'round', 0, 0.13, 0.04, 16, jamb=5.6)], (cx, cy - r, 0))
    P += turn(crest(M, 0, 0, 0, 0.95), (cx, cy - r - 0.02, 3.9))
    P.append(bx(M, 'white', (w - 0.5, w - 0.5, 0.2), (cx, cy, h + 0.02), 0.01))
    P += [turned(M, 'gold', [(0, 0.62), (0.10, 0.60), (0.17, 0.48), (0.22, 0.22), (0.34, 0.03), (0.33, 0), (0.29, 0.03), (0, 0.4)], (cx, cy, h + 1.0), segs=32), pipe(M, 'beam', [(cx - 1.6, cy, h + 1.78), (cx + 1.6, cy, h + 1.78)], 0.07), turned(M, 'gold', [(0, 0), (0.05, 0.03), (0.05, 0.08), (0, 0.11)], (cx, cy, h + 0.93), segs=14)]
    a, zr = hip(M, cx - r + 0.15, cy - r + 0.15, cx + r - 0.15, cy + r - 0.15, h + 2.7, pitch=0.55, over=0.5, seed=95)
    P += a
    P += [turned(M, 'stone', [(0, 0), (0.2, 0), (0.16, 0.12), (0.07, 0.2), (0.13, 0.34), (0.11, 0.46), (0, 0.54)], (cx, cy, zr - 0.03), segs=20), pipe(M, 'gold', [(cx, cy, zr + 0.4), (cx, cy, zr + 1.7)], 0.018), turned(M, 'gold', [(0, 0), (0.055, 0.03), (0.055, 0.08), (0, 0.11)], (cx, cy, zr + 1.66), segs=14)]
    fl = [[(cx + 0.02 + 0.8 * t, cy + 0.05 * math.sin(t * 5), zr + 1.62 - 0.05 * t - u * (0.42 - 0.12 * t)) for t in [k / 10 for k in range(11)]] for u in (0, 0.5, 1)]
    n = 11
    P.append(C.mesh_obj('flag', [p for q in fl for p in q], [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(2) for i in range(n - 1)] + [((j + 1) * n + i, (j + 1) * n + i + 1, j * n + i + 1, j * n + i) for j in range(2) for i in range(n - 1)], M['green'], smooth=True))
    return P


def club_loggia():
    """the arcade along the back, its own piece so it still stands outside the glass while he is in the lounge"""
    M, P = F.Lazy(), []
    # ---- the arcade over the terrace: five arches on stone columns, a beamed ceiling, lanterns, its own lean-to of tiles
    cs, w, spr, top = [-6.24, -3.12, 0, 3.12, 6.24], 2.62, 2.75, 4.42
    P += turn(arcade(M, cs, w, spr, top, -8, 8), (0, 10.75, 0), 180)
    for x in [-7.8, -4.68, -1.56, 1.56, 4.68, 7.8]:
        P += column(M, x, 10.75, B, spr + 0.02)
    P += [bx(M, 'pave', (16, 3.2, 0.3), (0, 9.5, 0.0), 0.01, 1.2), bx(M, 'white', (15.6, 2.9, 0.06), (0, 9.4, 4.36), 0.002)] + [bx(M, 'beam', (0.16, 2.8, 0.2), (-7.4 + k * 0.925, 9.4, 4.24), 0.015) for k in range(17)]
    for x in cs[1:4:2]:
        P += [pipe(M, 'iron', [(x, 9.4, 4.3), (x, 9.4, 3.62)], 0.010), turned(M, 'iron', [(0, 0.10), (0.16, 0.0), (0.15, -0.02), (0, -0.02)], (x, 9.4, 3.6), segs=8), turned(M, 'cove', [(0, -0.4), (0.10, -0.4), (0.14, -0.02), (0, -0.02)], (x, 9.4, 3.6), segs=8), turned(M, 'iron', [(0, -0.46), (0.11, -0.42), (0.11, -0.40), (0, -0.40)], (x, 9.4, 3.6), segs=8)]
    P += tiles(M, [(8, 11.6, 4.36), (-8, 11.6, 4.36), (-8, 8.0, 4.36 + 3.6 * 0.36), (8, 8.0, 4.36 + 3.6 * 0.36)], seed=60)
    P += [C.loft('raft', [[(-7.7 + k * 0.62 + q, y, z) for y, z in ((11.5, 4.33), (11.5, 4.26), (11.42, 4.19), (10.9, 4.36), (10.9, 4.56))] for q in (-0.045, 0.045)], M['beam'], cap_start=True, cap_end=True, smooth=False) for k in range(25)]
    P = bake(P)
    return P, "The clubhouse's arcade on the terrace", {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.5, 1.0, 0.2), 'zoom': 0.95}


def club_porch():
    """the covered drive before the front door: three arches wide, one deep, beams and lanterns, the club's name along it"""
    M, P = F.Lazy(), []
    X, Y0, Y1, spr, top = 5.4, -18.4, -11.5, 3.1, 4.9        # 6.9 m deep, so a car stops under it
    P += turn(arcade(M, [-3.5, 0, 3.5], 3.0, 2.7, top, -X, X, 0.55), (0, Y0 + 0.28, 0))
    for s in (-1, 1):
        P += turn(arcade(M, [0], 5.3, 2.25, top, -3.45, 3.45, 0.55), (s * (X - 0.27), (Y0 + Y1) / 2, 0), 90 * s)
        for x in (1.75, 5.1):
            P += column(M, s * x, Y0 + 0.28, 0.0, 2.72, 0.22)
        P += column(M, s * 5.1, Y1 - 0.4, 0.0, 2.27, 0.22)
    P += [bx(M, 'beam', (2 * X - 0.6, 0.18, 0.24), (0, Y0 + 0.9 + k * 0.86, 4.62), 0.015) for k in range(7)] + [bx(M, 'white', (2 * X - 0.5, Y1 - Y0 - 0.5, 0.05), (0, (Y0 + Y1) / 2, 4.77), 0.002)]
    a, _ = hip(M, -X, Y0, X, Y1, top, pitch=0.36, over=0.6, seed=110)
    P += a
    P += [bx(M, 'pave', (2 * X, Y1 - Y0 + 0.5, 0.2), (0, (Y0 + Y1) / 2 + 0.25, -0.07), 0.01, 1.2), bx(M, 'stone', (5.2, 0.9, 0.16), (0, -11.42, 0.07), 0.03)]
    o = pipe(M, 'iron', [(0, -14.9, 4.7), (0, -14.9, 4.0)], 0.014)
    P += [o, C.tube('hoop', [(0.62 * math.cos(TAU * k / 24), -14.9 + 0.62 * math.sin(TAU * k / 24), 3.72) for k in range(25)], radius=0.022, mat=M['iron'], res=2, bevel_res=2, smooth_path=False)]
    for k in range(6):
        a = TAU * k / 6
        x, y = 0.62 * math.cos(a), -14.9 + 0.62 * math.sin(a)
        P += [pipe(M, 'iron', [(0, -14.9, 4.05), (x, y, 3.72)], 0.009), turned(M, 'stone', [(0, 0), (0.03, 0), (0.028, 0.14), (0, 0.14)], (x, y, 3.73), segs=10), turned(M, 'cove', [(0, 0), (0.025, 0.03), (0.02, 0.07), (0, 0.13)], (x, y, 3.87), segs=8)]
    P += name(M, 'EMPIRE HILLS COUNTRY CLUB', (0, Y0 - 0.03, 4.42), 0.36)
    for s in (-1, 1):
        P += turn(lamp(M, 0, 0, 3.4), (s * 1.75, Y0, 0))
        P += turn(vine(M, 0, 0, 0, 3.9, 21 + s, 0.8, 520), (s * 5.1, Y0 - 0.02, 0))
        # stone tubs of clipped box by the door
        P += [turned(M, 'stone', [(0, 0), (0.27, 0), (0.30, 0.06), (0.25, 0.12), (0.34, 0.5), (0.40, 0.56), (0.38, 0.62), (0.32, 0.6), (0.30, 0.55), (0, 0.55)], (s * 2.35, -11.75, 0.0), segs=28), turned(M, 'soilc', [(0, 0), (0.30, 0)], (s * 2.35, -11.75, 0.56), segs=20)]
        P += F.shrub(M, (s * 2.35, -11.75, 0.55), 0.42, 0.75, seed=30 + s, n=70)
    P = bake(P)
    return P, "The clubhouse's covered drive", {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (-0.5, -1.0, 0.2), 'zoom': 0.95}


def name(M, text, loc, size):
    import bpy
    cu = bpy.data.curves.new('nm', 'FONT')
    cu.body, cu.size, cu.extrude, cu.align_x, cu.align_y, cu.space_character = text, size, 0.018, 'CENTER', 'CENTER', 1.12
    for p in (getattr(L, 'SERIF', None), '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'):
        if p and os.path.exists(str(p)):
            cu.font = bpy.data.fonts.load(str(p)); break
    o = bpy.data.objects.new('nm', cu)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o)
    bpy.data.objects.remove(o)
    q = bpy.data.objects.new('name', me)
    bpy.context.scene.collection.objects.link(q)
    me.materials.clear()
    me.materials.append(M['gold'])
    return [at(q, loc, RX(90))]


def baluster(M, x, y, z):
    return turned(M, 'stone', [(0, 0), (0.075, 0), (0.075, 0.05), (0.045, 0.08), (0.085, 0.24), (0.075, 0.34), (0.036, 0.52), (0.05, 0.58), (0.07, 0.61), (0.07, 0.66), (0, 0.66)], (x, y, z), segs=10)


def club_terrace():
    """the terrace over the course: warm pavers, a stone balustrade, broad steps down to the first tee, urns of flowers"""
    M, P = F.Lazy(), []
    X, Y0, Y1 = 20.0, 11.0, 18.0
    P += slab(M, 'pave', -X, Y0, X, Y1, 0.05, -0.6, B, None, 0.03)
    for x in [-X + 2 * k for k in range(1, 20)]:             # joints
        P.append(bx(M, 'soilc', (0.014, Y1 - Y0 - 0.1, 0.004), (x, (Y0 + Y1) / 2, B + 0.0005), 0.0))
    for k in range(1, 5):
        P.append(bx(M, 'soilc', (2 * X - 0.1, 0.014, 0.004), (0, Y0 + 1.4 * k, B + 0.0005), 0.0))

    def rail(a, b):
        l = math.hypot(b[0] - a[0], b[1] - a[1])
        n, out, rz = round(l / 0.26), [], math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
        for z, hh, w in ((B + 0.06, 0.12, 0.26), (B + 0.85, 0.12, 0.30)):
            out.append(at(bx(M, 'stone', (l, w, hh), (0, 0, 0), 0.03), ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z), RZ(rz)))
        out += [baluster(M, a[0] + (b[0] - a[0]) * (k + 0.5) / n, a[1] + (b[1] - a[1]) * (k + 0.5) / n, B + 0.12) for k in range(n)]
        return out
    y = Y1 - 0.2
    posts = [(-19.8, 11.6), (-19.8, y), (-13.2, y), (-8.0, y), (-3.0, y), (3.0, y), (8.0, y), (13.2, y), (19.8, y), (19.8, 11.6)]
    for a, b in zip(posts, posts[1:]):
        if not (a[0] == -3.0 and b[0] == 3.0):
            P += rail(a, b)
    R = random.Random(4)
    for k, (x, yy) in enumerate(posts):
        P += [bx(M, 'stone', (0.46, 0.46, 1.0), (x, yy, B + 0.5), 0.03), bx(M, 'stone', (0.58, 0.58, 0.10), (x, yy, B + 1.03), 0.03)]
        P += [turned(M, 'stone', [(0, 0), (0.13, 0), (0.13, 0.04), (0.06, 0.10), (0.07, 0.14), (0.20, 0.26), (0.25, 0.42), (0.28, 0.46), (0.24, 0.47), (0.20, 0.42), (0, 0.42)], (x, yy, B + 1.08), segs=26)]
        P += F.shrub(M, (x, yy, B + 1.48), 0.26, 0.34, seed=50 + k, n=36)
        vs, fs = [], []
        for j in range(60):
            a, r = R.random() * TAU, 0.26 * math.sqrt(R.random())
            c = Vector((x + r * math.cos(a), yy + r * math.sin(a), B + 1.62 + 0.24 * (1 - (r / 0.28) ** 2) * R.uniform(0.7, 1.1)))
            for q in range(5):
                t = TAU * q / 5 + j
                e, sd = Vector((math.cos(t), math.sin(t), 0.35)) * 0.036, Vector((-math.sin(t), math.cos(t), 0)) * 0.018
                b = len(vs)
                vs += [tuple(c), tuple(c + e * 0.6 + sd), tuple(c + e), tuple(c + e * 0.6 - sd)]
                fs += [(b, b + 1, b + 2, b + 3), (b + 3, b + 2, b + 1, b)]
        P.append(C.mesh_obj('fl', vs, fs, M['boug']))
    P += [bx(M, 'stone', (6.2 + 0.4 * k, 0.42, 0.14), (0, Y1 + 0.18 + 0.38 * k, B - 0.07 - 0.13 * (k + 1) + 0.06), 0.02) for k in range(2)]
    P = bake(P)
    return P, "The clubhouse terrace", {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (-0.4, 1.0, 0.5), 'zoom': 0.95}


def club_table():
    """a round iron table under a canvas parasol with a scalloped edge, four chairs with cushions, laid for lunch"""
    M, P = F.Lazy(), []
    P += [turned(M, 'stone', [(0, 0), (0.56, 0), (0.575, 0.012), (0.56, 0.03), (0, 0.03)], (0, 0, 0.71), segs=48), turned(M, 'iron', [(0.30, 0), (0.30, 0.02), (0.05, 0.05), (0.035, 0.12), (0.035, 0.7), (0.2, 0.71), (0, 0.71)], (0, 0, 0), segs=30), pipe(M, 'beam', [(0, 0, 0.72), (0, 0, 2.62)], 0.024)]
    n, N, up, rim = 8, 64, [], 1.42
    rad = lambda t, k: rim * t * (1 - 0.045 * math.sin(math.pi * ((k / N * n) % 1)) * t)
    rows = [[(rad(t, k) * math.cos(TAU * k / N), rad(t, k) * math.sin(TAU * k / N), 2.62 - 0.50 * t ** 1.25 - 0.03 * math.sin(math.pi * ((k / N * n) % 1)) * t) for k in range(N)] for t in (0.02, 0.2, 0.4, 0.6, 0.8, 1.0)]
    sk = [(p[0], p[1], p[2] - 0.12 - 0.05 * abs(math.sin(math.pi * k / N * n * 3))) for k, p in enumerate(rows[-1])]
    rows.append(sk)
    vs = [p for r in rows for p in r]
    q = [(j * N + k, j * N + (k + 1) % N, (j + 1) * N + (k + 1) % N, (j + 1) * N + k) for j in range(len(rows) - 1) for k in range(N)]
    for m, pick in (('canvas', 0), ('green', 1)):
        f = [t for i, t in enumerate(q) if ((i % N) * n // N) % 2 == pick]
        P.append(C.mesh_obj('par', vs, [t[::-1] for t in f], M[m], smooth=True))
        P.append(C.mesh_obj('par', [(p[0] * 0.994, p[1] * 0.994, p[2] - 0.006) for p in vs], f, M[m], smooth=True))    # its underside
    P += [pipe(M, 'beam', [(0.03 * math.cos(a), 0.03 * math.sin(a), 2.56), (1.38 * math.cos(a), 1.38 * math.sin(a), 2.08)], 0.010) for a in [TAU * k / n for k in range(n)]] + [turned(M, 'gold', [(0, 0), (0.035, 0.02), (0.03, 0.07), (0, 0.11)], (0, 0, 2.6), segs=14)]
    for k in range(4):
        a = 45 + 90 * k
        c = []
        for s in (-1, 1):
            c += [pipe(M, 'iron', [(s * 0.21, 0.20, 0), (s * 0.21, 0.19, 0.44), (s * 0.20, 0.24, 0.86)], 0.012), pipe(M, 'iron', [(s * 0.22, -0.20, 0), (s * 0.22, -0.19, 0.64), (s * 0.22, 0.20, 0.66)], 0.012)]
        c += [pipe(M, 'iron', [(-0.20, 0.24, 0.86), (-0.12, 0.25, 0.93), (0, 0.255, 0.95), (0.12, 0.25, 0.93), (0.20, 0.24, 0.86)], 0.012, True)] + [pipe(M, 'iron', [(x, 0.20, 0.46), (x * 1.3, 0.22, 0.66), (x, 0.25, 0.93)], 0.007, True) for x in (-0.1, 0, 0.1)]
        c += [pipe(M, 'iron', [(-0.21, y, 0.44), (0.21, y, 0.44)], 0.011) for y in (-0.19, 0, 0.19)] + [C.softbox('cu', (0.43, 0.42, 0.07), radius=0.03, step=0.06, mat=M['canvas'], loc=(0, 0, 0.485))]
        P += turn(c, (0.98 * math.sin(math.radians(a)), 0.98 * math.cos(math.radians(a)), 0), -a)
        x, y = 0.36 * math.sin(math.radians(a)), 0.36 * math.cos(math.radians(a))
        P += [turned(M, 'canvas', [(0, 0), (0.07, 0), (0.125, 0.012), (0.12, 0.015), (0.07, 0.005), (0, 0.005)], (x, y, 0.741), segs=30), turned(M, 'pane', [(0.0, 0), (0.032, 0), (0.006, 0.01), (0.005, 0.08), (0.034, 0.115), (0.036, 0.17), (0.028, 0.20)], (x * 0.55 + y * 0.42, y * 0.55 - x * 0.42, 0.741), segs=18)]
    P = bake(P)
    return P, "A terrace table", {'origin': (0, 0, 0)}


def club_tennis():
    """what stands on the two tennis courts (clubPlan.js CLUB.tennis, 20 m apart; the middle is between them): nets on wound posts, the fence with its
    wind screens and two gates, umpire's chairs, player benches with towels and a cooler, eight floodlights, baskets of balls"""
    M, P = F.Lazy(), []
    CX, FX, FY, HF = 10.0, 19.6, 18.75, 3.0
    # ---- the nets: 0.914 m in the middle, 1.07 m at the posts; cords every 13 cm drawn as thin strips, a white band on top, the centre strap
    for c in (-CX, CX):
        W = 6.4
        zt = lambda x: 0.914 + (1.07 - 0.914) * (abs(x) / W) ** 1.3
        vs, fs = [], []
        strip = lambda a, b: (fs.append(tuple(range(len(vs), len(vs) + 4))), fs.append(tuple(range(len(vs) + 7, len(vs) + 3, -1))), vs.extend([a[0], a[1], b[1], b[0]] + [(q[0], q[1] + 0.002, q[2]) for q in (a[0], a[1], b[1], b[0])]))
        n = 98
        for k in range(n + 1):
            x = -W + 2 * W * k / n
            strip(((c + x - 0.003, 0, 0.04), (c + x + 0.003, 0, 0.04)), ((c + x - 0.003, 0, zt(x)), (c + x + 0.003, 0, zt(x))))
        for j in range(8):
            for k in range(14):
                x0, x1 = -W + 2 * W * k / 14, -W + 2 * W * (k + 1) / 14
                z0, z1 = 0.04 + (zt(x0) - 0.04) * j / 8, 0.04 + (zt(x1) - 0.04) * j / 8
                strip(((c + x0, 0, z0 - 0.003), (c + x0, 0, z0 + 0.003)), ((c + x1, 0, z1 - 0.003), (c + x1, 0, z1 + 0.003)))
        P.append(C.mesh_obj('net', vs, fs, M['iron'], smooth=False))
        secs = [[(c + x, y, zt(x) + z) for y, z in ((-0.012, 0.01), (-0.012, -0.055), (0.012, -0.055), (0.012, 0.01))] for x in [-W + 2 * W * k / 20 for k in range(21)]]
        P.append(C.loft('band', secs, M['canvas'], cap_start=True, cap_end=True, smooth=False))
        P.append(bx(M, 'canvas', (0.05, 0.026, 0.91), (c, 0, 0.46), 0.003))
        for q in (-1, 1):
            P += [turned(M, 'green', [(0, 0), (0.055, 0), (0.055, 0.02), (0.038, 0.04), (0.038, 1.08), (0.045, 1.09), (0.03, 1.13), (0, 1.14)], (c + q * W, 0, 0), segs=18)]
        P += [bx(M, 'iron', (0.07, 0.10, 0.12), (c + W + 0.05, 0, 0.86), 0.01), pipe3(M, 'iron', [(c + W + 0.09, 0, 0.86), (c + W + 0.09, 0.16, 0.95)], 0.008), pipe3(M, 'beam', [(c + W + 0.08, 0.16, 0.95), (c + W + 0.17, 0.16, 0.95)], 0.012)]
        # the umpire's chair: a tall timber seat with a step ladder, on the outer side of the net
        ux = c + (W + 0.75) * (1 if c > 0 else -1)
        U = []
        for q in (-1, 1):
            U += [pipe3(M, 'white2', [(q * 0.34, -0.42, 0), (q * 0.24, -0.20, 1.52)], 0.028), pipe3(M, 'white2', [(q * 0.34, 0.50, 0), (q * 0.24, 0.22, 1.52)], 0.028), pipe3(M, 'white2', [(q * 0.24, 0.24, 1.52), (q * 0.24, 0.32, 2.22)], 0.022), pipe3(M, 'white2', [(q * 0.27, -0.20, 1.78), (q * 0.27, 0.27, 1.80)], 0.024), pipe3(M, 'white2', [(q * 0.25, -0.18, 1.52), (q * 0.27, -0.18, 1.78)], 0.018)]
        U += [bx(M, 'white2', (0.56, 0.03, 0.05), (0, -0.42 + 0.22 * k / 5 + 0.03, 0.22 + 0.25 * k), 0.008) for k in range(5)] + [bx(M, 'green', (0.54, 0.075, 0.025), (0, -0.17 + 0.095 * k, 1.545), 0.008) for k in range(5)] + [bx(M, 'green', (0.50, 0.022, 0.085), (0, 0.262 + 0.02 * k, 1.78 + 0.12 * k), 0.008) for k in range(4)]
        U += [bx(M, 'white2', (0.56, 0.03, 0.05), (0, 0.42 - 0.06 * k, 0.4 + 0.5 * k), 0.008) for k in range(2)]
        P += turn(U, (ux, 0, 0), -90 if c > 0 else 90)
        # two slatted benches between the ends, a towel over one, a cooler, a hopper of balls
        for y in (-2.6, 2.6):
            U = [bx(M, 'beam', (1.7, 0.085, 0.03), (0, -0.18 + 0.105 * k, 0.45), 0.008) for k in range(4)] + [bx(M, 'beam', (1.7, 0.028, 0.09), (0, 0.24 + 0.02 * k, 0.60 + 0.12 * k), 0.008) for k in range(3)]
            for q in (-0.7, 0.7):
                U += [pipe3(M, 'iron', [(q, -0.20, 0), (q, -0.18, 0.43)], 0.018), pipe3(M, 'iron', [(q, 0.22, 0), (q, 0.20, 0.44)], 0.018), pipe3(M, 'iron', [(q, 0.20, 0.42), (q, 0.29, 0.90)], 0.018), pipe3(M, 'iron', [(q, -0.20, 0.43), (q, 0.22, 0.43)], 0.018)]
            if y > 0:
                U += [C.loft('towel', [[(x, 0.215 + 0.016 * k + (0.03 if k > 0 else 0), 0.50 + 0.12 * k) for x in (0.2, 0.34, 0.5)] for k in range(4)], M['canvas'], closed=False, smooth=True), turned(M, 'canvas', [(0, 0), (0.05, 0), (0.055, 0.14), (0.02, 0.17), (0.02, 0.2), (0, 0.2)], (-0.5, 0, 0.465), segs=14)]
            P += turn(U, (ux, y, 0), -90 if c > 0 else 90)
        P += [turned(M, 'orange', [(0, 0), (0.17, 0), (0.18, 0.05), (0.19, 0.42), (0.18, 0.44)], (ux, -1.25, 0.32), segs=26), turned(M, 'canvas', [(0, 0.06), (0.185, 0.04), (0.195, 0.0), (0.185, -0.01)], (ux, -1.25, 0.77), segs=26), bx(M, 'beam', (0.42, 0.42, 0.32), (ux, -1.25, 0.16), 0.015)]
        hx, hy = c - 5.0 * (1 if c > 0 else -1), 14.6
        P += [pipe3(M, 'iron', [(hx + q * 0.16, hy + r * 0.12, 0), (hx + q * 0.16, hy + r * 0.12, 0.86)], 0.007) for q in (-1, 1) for r in (-1, 1)] + [bx(M, 'iron', (0.33, 0.25, 0.01), (hx, hy, 0.52), 0.001)]
        P += [pipe3(M, 'iron', [(hx - 0.16, hy + r * 0.12, z), (hx + 0.16, hy + r * 0.12, z)], 0.005) for r in (-1, 1) for z in (0.56, 0.64, 0.72, 0.8)] + [pipe3(M, 'iron', [(hx + q * 0.16, hy - 0.12, z), (hx + q * 0.16, hy + 0.12, z)], 0.005) for q in (-1, 1) for z in (0.56, 0.64, 0.72, 0.8)]
        R = random.Random(8 + int(c))
        P += [turned(M, 'ball', [(0, -0.033), (0.023, -0.023), (0.033, 0), (0.023, 0.023), (0, 0.033)], (hx + R.uniform(-0.12, 0.12), hy + R.uniform(-0.08, 0.08), 0.56 + 0.05 * (k // 9)), segs=9) for k in range(30)]
        P += [turned(M, 'ball', [(0, -0.033), (0.023, -0.023), (0.033, 0), (0.023, 0.023), (0, 0.033)], (c + R.uniform(-7, 7), R.choice((-1, 1)) * R.uniform(15, 18), 0.034), segs=9) for k in range(4)]
    # ---- the fence: posts every three metres, a top and bottom rail, wire diamonds, dark green screens to two metres, a gate on each side
    gates = [((FX, 0.0), 1.2), ((-FX, 0.0), 1.2)]
    runs = [((-FX, -FY), (FX, -FY)), ((FX, -FY), (FX, FY)), ((FX, FY), (-FX, FY)), ((-FX, FY), (-FX, -FY))]
    for (ax, ay), (cx, cy) in runs:
        l = math.hypot(cx - ax, cy - ay)
        ux, uy = (cx - ax) / l, (cy - ay) / l
        at_ = lambda t, z, d=0.0: (ax + ux * t - uy * d, ay + uy * t + ux * d, z)
        gate = l / 2 if abs(ux) < 0.5 else None
        spans = [(0, l)] if gate is None else [(0, gate - 0.6), (gate + 0.6, l)]
        for t0, t1 in spans:
            n = max(1, round((t1 - t0) / 3.0))
            for k in range(n + 1):
                t = t0 + (t1 - t0) * k / n
                P.append(turned(M, 'green', [(0, 0), (0.034, 0), (0.034, HF), (0.040, HF + 0.01), (0.02, HF + 0.05), (0, HF + 0.055)], at_(t, 0), segs=10))
            P += [pipe3(M, 'green', [at_(t0, z), at_(t1, z)], 0.021) for z in (0.08, HF - 0.03)]
            for k in range(n):
                a, b = t0 + (t1 - t0) * k / n + 0.05, t0 + (t1 - t0) * (k + 1) / n - 0.05
                m = 6
                for sd in (1, -1):                          # its two sides, a hair apart
                    f = [(j * (m + 1) + i, j * (m + 1) + i + 1, (j + 1) * (m + 1) + i + 1, (j + 1) * (m + 1) + i) for j in range(2) for i in range(m)]
                    P.append(C.mesh_obj('screen', [at_(a + (b - a) * i / m, z, 0.012 - 0.003 * sd + 0.016 * math.sin(math.pi * i / m)) for z in (0.12, 1.0, 1.95) for i in range(m + 1)], f if sd > 0 else [q[::-1] for q in f], M['screen'], smooth=True))
            vs, fs = [], []                                # the wire over the screens: crossing diagonals
            g, h0, h1 = 0.16, 1.95, HF - 0.04
            k = -int((h1 - h0) / g)
            while t0 + k * g < t1:
                for sg in (1, -1):
                    a, b = t0 + k * g, t0 + k * g + (h1 - h0)
                    za, zb = (h0, h1) if sg > 0 else (h1, h0)
                    if a < t0:
                        za += (zb - za) * (t0 - a) / (b - a); a = t0
                    if b > t1:
                        zb -= (zb - za) * (b - t1) / (b - a); b = t1
                    if b - a < 0.02:
                        continue
                    i = len(vs)
                    for d in (0.0, 0.003):
                        vs += [at_(a, za - 0.005, d), at_(a, za + 0.005, d), at_(b, zb + 0.005, d), at_(b, zb - 0.005, d)]
                    fs += [(i, i + 1, i + 2, i + 3), (i + 7, i + 6, i + 5, i + 4)]
                k += 1
            P.append(C.mesh_obj('wire', vs, fs, M['green'], smooth=False))
        if gate is not None:                               # the gateway, its leaf standing open
            P += [pipe3(M, 'green', [at_(gate - 0.6, 2.2), at_(gate + 0.6, 2.2)], 0.024), pipe3(M, 'green', [at_(gate - 0.6, HF - 0.03), at_(gate + 0.6, HF - 0.03)], 0.021)]
            Z = [at_(gate - 0.58, 0), at_(gate - 0.58, 0, -1.08)]
            for z in (0.1, 1.1, 2.12):
                P.append(pipe3(M, 'green', [(Z[0][0], Z[0][1], z), (Z[1][0], Z[1][1], z)], 0.019))
            P += [pipe3(M, 'green', [(q[0], q[1], 0.1), (q[0], q[1], 2.12)], 0.019) for q in Z]
            for sd in (1, -1):
                q = [(Z[0][0], Z[0][1] + 0.004 * sd, 0.12), (Z[1][0], Z[1][1] + 0.004 * sd, 0.12), (Z[1][0], Z[1][1] + 0.004 * sd, 2.1), (Z[0][0], Z[0][1] + 0.004 * sd, 2.1)]
                f = (0, 1, 2, 3)
                nrm = (Vector(q[1]) - Vector(q[0])).cross(Vector(q[2]) - Vector(q[0])).y
                P.append(C.mesh_obj('screen', q, [f if nrm * sd > 0 else f[::-1]], M['screen'], smooth=False))
    # ---- the floodlights: tapered poles, a cross arm, two hooded heads each
    for x in (-FX + 0.35, 0, FX - 0.35):
        for y in (-10.5, 10.5):
            P.append(turned(M, 'green', [(0, 0), (0.20, 0), (0.20, 0.03), (0.09, 0.06), (0.085, 0.3), (0.05, 6.9), (0.055, 6.95), (0, 7.0)], (x, y, 0), segs=16))
            for q in ((1, -1) if x == 0 else ((1,) if x < 0 else (-1,))):
                P += [pipe3(M, 'green', [(x, y, 6.75), (x + q * 0.95, y, 6.98)], 0.028)]
                for dy in (-0.36, 0.36):
                    U = [bx(M, 'green', (0.62, 0.44, 0.13), (0, 0, 0), 0.03), bx(M, 'cove', (0.50, 0.34, 0.012), (0, 0, -0.068), 0.002)]
                    P += turn(U, (x + q * 1.05, y + dy, 7.0), 0)
                P.append(pipe3(M, 'green', [(x + q * 0.95, y - 0.5, 7.02), (x + q * 0.95, y + 0.5, 7.02)], 0.024))
    P = bake(P)
    return P, "The tennis courts", {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (-0.5, -1.0, 0.5), 'zoom': 0.95}


BUILDERS = {k: v for k, v in list(globals().items()) if k.startswith('club_') and callable(v)}
if __name__ == '__main__':
    C.run(BUILDERS)
