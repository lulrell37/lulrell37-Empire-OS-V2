"""Jackie's house on the hillside (owner, 2026-12-22: "modern, not a box, give it some shape"; black, red and grey; the pool and the view).
Numbers: src/hillsLayout.js JACKIE; the glass is where src/jackieIn.js has it. Front faces -Y (the road), the drop and the view are behind (+Y). z = 0 is
the front court; the lower floor stands at -3.4 and walks out to the pool terrace.
    .tools/blender.sh -b -t 3 --python tools/city/jackie.py -- jackie_house jackie_deck1 jackie_deck2 jackie_terrace jackie_garage jackie_pond jackie_gate jackie_planter
Three volumes that don't line up: a low stone wing on the left, the living room pushed forward on the right, and her floor above hung out over both, each
under its own slanting roof; one long slate wall cuts through the middle beside the front door.
"""
import os, sys, math, random
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import hills as H
from hills import F, C, bake, flat, glow, pipe, turned, bx, turn, rr, at, glazing, room, clad, balustrade, slab, lounger, RX, RY, RZ, TAU

F.Lazy.MAKE.update({
    'render': lambda: C.pbr('jk_render', asset='Concrete034', tint=(0.80, 0.80, 0.81), mix=0.96, rough=0.7, normal=0.25),
    'char': lambda: C.pbr('jk_charcoal', asset='Concrete034', tint=(0.075, 0.078, 0.086), mix=0.95, rough=0.5, normal=0.35),
    'bluestone': lambda: C.pbr('jk_bluestone', asset='Concrete034', tint=(0.235, 0.24, 0.252), mix=0.9, rough=0.7, normal=0.9),
    'pave': lambda: C.pbr('jk_paver', asset='Concrete034', tint=(0.37, 0.385, 0.41), mix=0.85, rough=0.75, normal=0.7),
    'timber': lambda: C.pbr('jk_timber', asset='Wood049', tint=(0.36, 0.21, 0.125), mix=0.6, rough=0.5, normal=0.7),
    'redlac': lambda: C.pbr('jk_reddoor', color=(0.40, 0.012, 0.014), rough=0.2, rough_tex=False, normal_tex=False, coat=1.0),
    'redcush': lambda: flat('jk_redcush', (0.42, 0.02, 0.022), 0.85),
    'ltile': lambda: C.pbr('jk_pooltile', asset='Tiles074', tint=(0.05, 0.30, 0.44), mix=0.82, rough=0.25, normal=0.5),
    'rock0': lambda: C.pbr('jk_rock', asset='Concrete034', tint=(0.33, 0.32, 0.31), mix=0.7, rough=0.85, normal=1.6),
    'pondw': lambda: C.pbr('jk_pondwater', color=(0.05, 0.13, 0.15), rough=0.05, rough_tex=False, normal_tex=False, coat=1.0),
    'fallw': lambda: flat('jk_fall', (0.80, 0.90, 0.95), 0.12, alpha=0.55),
    'lav': lambda: flat('jk_lavender', (0.70, 0.66, 0.80), 0.55), 'gravel': lambda: C.pbr('jk_gravel', asset='Concrete034', tint=(0.55, 0.54, 0.53), mix=0.7, rough=0.95, normal=1.8),
})
L0, L1, L2 = -3.4, 0.3, 4.2
C0, C1, C2 = 3.3, 3.4, 3.3
BED = -5.5                                             # how far down the walls go


def face(M, m, x0, x1, z0, z1, glass=(), wins=(), depth=4.2, seed=0, course=1.15):
    """one stretch of wall facing -Y: glass = [(a, b, room, door bay or None)] floor to ceiling, wins = [(a, b, sill, head)] in the wall"""
    P, x = [], x0
    for k, g in enumerate(sorted(glass) + [(x1, x1, None, None)]):
        a, b, kind, door = g
        if a - x > 0.03:
            ops = [(p, q, z0 + s, z0 + h) for p, q, s, h in wins if p > x - 1e-3 and q < a + 1e-3]
            P += clad(M, m, x, a, z0, z1, ops, course=course)
            for i, (p, q, s, h) in enumerate(ops):
                P += turn(glazing(M, p, q, s, h, 1.3), (0, 0.08, 0)) + turn(room(M, p, q, s, h, min(3, depth), 'plain', seed + i), (0, 0.1, 0))
        if kind:
            P += glazing(M, a, b, z0, z1, 1.6, door) + room(M, a, b, z0, z1, depth, kind, seed + k)
        x = b
    return P


def front(P, y): return turn(P, (0, y, 0))
def back(P, y): return turn(P, (0, y, 0), 180)
def west(P, x): return turn(P, (x, 0, 0), -90)
def east(P, x): return turn(P, (x, 0, 0), 90)


def shed(M, x0, y0, x1, y1, zf, zb, t=0.34, zl=0.0, zr=0.0):
    """a slanting roof: zf at the front edge, zb at the back, a tilt from left to right; dark on top, timber underneath, a light line in the soffit"""
    q = lambda x, y, d=0: zf + (zb - zf) * (y - y0) / (y1 - y0) + zl + (zr - zl) * (x - x0) / (x1 - x0) + d
    rg = lambda i, d: [(x, y, q(x, y, d)) for x, y in ((x0 + i, y0 + i), (x1 - i, y0 + i), (x1 - i, y1 - i), (x0 + i, y1 - i))]
    o = C.loft('roof', [rg(0.10, 0), rg(0.0, 0.05), rg(0.0, t - 0.03), rg(0.03, t)], M['char'], cap_start=True, cap_end=True, smooth=False)
    C.uv_box(o, 2.2)
    u = C.loft('soffit', [rg(0.32, -0.03), rg(0.32, 0.01)], M['timber'], cap_start=True, smooth=False)
    C.uv_box(u, 1.4)
    e = rg(0.5, -0.045)
    P = [o, u, pipe(M, 'cove', e + e[:1], 0.014)]
    n = int((x1 - x0) / 0.62)                             # standing seams
    for k in range(1, n):
        x = x0 + (x1 - x0) * k / n
        P.append(C.loft('seam', [[(x + a, y, q(x, y, t - 0.005) + b) for a, b in ((-0.012, 0), (-0.012, 0.035), (0.012, 0.035), (0.012, 0))] for y in (y0 + 0.06, y1 - 0.06)], M['char'], cap_start=True, cap_end=True, smooth=False))
    return P, q


def gable(M, m, x, ya, yb, z0, q, s, t=0.3):
    """the triangle of wall between a flat ceiling line and the slanting roof, on a side wall"""
    a, b = (x, x - s * t)
    pr = lambda xx: [(xx, ya, z0), (xx, yb, z0), (xx, yb, q(xx, yb) + 0.02), (xx, ya, q(xx, ya) + 0.02)]
    o = C.loft('gable', [pr(a), pr(b)], M[m], cap_start=True, cap_end=True, smooth=False)
    C.uv_box(o, 1.6)
    return o


def jackie_house():
    M, P = F.Lazy(), []
    # ---- what it stands on: slate walls stepping down the slope
    P += west(clad(M, 'bluestone', -5.6, 8, BED, L0, course=0.55), -13) + east(clad(M, 'bluestone', -8, 5.6, BED, L0, course=0.55), 13)
    # ---- the lower floor: all glass to the pool, the ends in slate
    z0, z1 = L0 - 0.01, L0 + C0 + 0.02
    P += back(face(M, 'bluestone', -13, 13, z0, z1, [(-12.6, -8.8, 'bed', 0), (-8, -3.6, 'lounge', None), (-3, 4.6, 'lounge', 1), (5.4, 12.6, 'art', None)], seed=3, course=0.55), 8)
    P += west(face(M, 'bluestone', -8, 5.6, z0, z1, [(-7.6, -3, 'art', None)], depth=3, seed=11, course=0.55), -13)
    P += east(face(M, 'bluestone', -5.6, 8, z0, z1, [(3, 7.6, 'bed', None)], depth=3, seed=12, course=0.55), 13)
    P.append(bx(M, 'roomdark', (18, 6, C0), (0, 0.2, (z0 + z1) / 2), 0.002))
    P += slab(M, 'char', -13.25, -5.5, 13.25, 8.25, 0.05, L0 + C0, L1 - 0.02)
    # ---- the middle floor: a slate wing on the left, the light living room pushed forward on the right
    z0, z1 = L1 - 0.03, L1 + C1 + 0.02
    P += front(face(M, 'bluestone', -13, -4.4, z0, z1, wins=[(-10.75, -9.65, 0.14, 3.1)], depth=3, seed=20, course=0.55), -5.6)
    P += front(face(M, 'char', -4.4, 3.1, z0, z1, [(-1.6, 1.6, 'wood', None)], depth=3.2, seed=21, course=99), -5.6)
    P += front(face(M, 'render', 3.4, 13, z0, z1, [(3.8, 6.6, 'plain', None), (7.0, 9.8, 'art', None), (10.2, 12.8, 'plain', None)], depth=5.4, seed=22, course=99), -8)
    P += back(face(M, 'bluestone', -13, 13, z0, z1, [(-0.7, 3.1, 'lounge', 0), (3.8, 12.7, 'dining', 2)], [(-11.85, -10.75, 0.14, 3.1), (-5.55, -3.65, 1.12, 1.84), (-3.2, -1.3, 1.12, 1.84)], seed=24, course=0.55), 8)
    P += west(face(M, 'bluestone', -8, 5.6, z0, z1, [(-7.6, 1.4, 'dining', None)], depth=3, seed=30, course=0.55), -13)
    P += east(face(M, 'render', -8, 8, z0, z1, [(-1.4, 1.8, 'art', None)], [(-4.25, -3.15, 0.14, 3.1), (-6.65, -5.55, 0.14, 3.1), (4.35, 5.45, 0.14, 3.1)], depth=3, seed=31, course=99), 13)
    P += west(clad(M, 'render', 5.6, 8, z0, z1, course=99), 3.4)
    P.append(bx(M, 'roomdark', (19, 5.4, C1), (0, 0.6, (z0 + z1) / 2), 0.002))
    # ---- upstairs: her floor hangs out 1.2 m over the living room and 1.4 past its side; the left half sits back
    P += slab(M, 'char', 3.2, -9.4, 14.6, 8.2, 0.04, L1 + C1, L2 - 0.02, 'timber') + slab(M, 'char', -9.2, -5.8, 3.3, 8.2, 0.04, L1 + C1, L2 - 0.02, 'timber')
    z0, z1 = L2 - 0.03, L2 + C2 + 0.02
    P += front(face(M, 'char', 3.4, 14.4, z0, z1, [(8.8, 14.0, 'bed', None)], [(4.8, 6.6, 1.5, 2.3)], depth=4.4, seed=40, course=99), -9.2)
    P += front(face(M, 'render', -9, 3.4, z0, z1, [(-8.6, -3, 'plain', None)], [(-0.4, 1.4, 1.5, 2.3)], depth=3.6, seed=41, course=99), -5.6)
    P += back(face(M, 'char', -14.4, 9, z0, z1, [(-14, -8.8, 'bed', 1), (-8, 1.6, 'lounge', 3), (2.4, 8.6, 'bed', None)], seed=42, course=99), 8)
    P += west(face(M, 'render', -8, 5.6, z0, z1, [(-7.4, -4.4, 'bed', None)], [(2.75, 3.85, 0.14, 3.1)], depth=3, seed=43, course=99), -9)
    P += east(face(M, 'char', -9.2, 8, z0, z1, [(-8.8, -4, 'art', None), (3.2, 7.6, 'bed', None)], depth=3, seed=44, course=99), 14.4)
    P += west(clad(M, 'char', 5.6, 9.2, z0, z1, course=99), 3.4)
    P.append(bx(M, 'roomdark', (16, 6, C2), (3, 0.4, (z0 + z1) / 2), 0.002))
    # ---- the roofs: each its own way. Hers rises to the view; the left one rises to the front; the stone wing's comes up to meet the wall
    hi = L2 + C2 + 0.1
    a, qa = shed(M, 2.3, -11.2, 15.9, 10.8, hi + 0.05, hi + 2.1)
    P += a
    P += [gable(M, 'char', 14.4, -9.2, 8, hi - 0.1, qa, 1), gable(M, 'char', 3.4, -9.2, 8, hi - 0.1, qa, -1)]
    b, qb = shed(M, -10.4, -7.0, 3.36, 9.3, hi + 1.25, hi + 0.05)
    P += b
    P += [gable(M, 'render', -9, -5.6, 8, hi - 0.1, qb, -1)]
    for q, x0, x1, y, m, r in ((qa, 3.4, 14.4, 8, 'char', 1), (qb, -9, 3.36, -5.6, 'render', 0)):   # a strip of high glass under the raised edge
        zt = q(0, y) - 0.02
        P += (back if r else front)([bx(M, 'pane', (x1 - x0 - 0.3, 0.03, zt - hi), (-(x0 + x1) / 2 if r else (x0 + x1) / 2, 0.12, (zt + hi) / 2), 0.002), bx(M, 'cove', (x1 - x0 - 1, 0.04, 0.05), (-(x0 + x1) / 2 if r else (x0 + x1) / 2, 0.7, hi + 0.1), 0.004)]
                                   + [bx(M, 'frame', (0.07, 0.16, zt - hi), ((-1 if r else 1) * (x0 + 0.12 + (x1 - x0 - 0.24) * k / 6), 0.12, (zt + hi) / 2), 0.006) for k in range(7)], y)
    c, qc = shed(M, -14.2, -7.2, -9.02, 9.2, L1 + C1 + 0.12, L1 + C1 + 0.12, zl=0.0, zr=1.1)
    P += c
    o = C.loft('wedge', [[(-13, y, L1 + C1), (-9.0, y, L1 + C1), (-9.0, y, qc(-9.0, y) + 0.02), (-13, y, qc(-13, y) + 0.02)] for y in (-5.6, 8)], M['bluestone'], cap_start=True, cap_end=True, smooth=False)
    C.uv_box(o, 1.6)
    P.append(o)
    # ---- the long wall: slate, from in front of the door up through both roofs, a slot of light down its edge
    top = hi + 3.0
    P += [bx(M, 'bluestone', (0.55, 6.2, top + 0.6), (3.1, -7.6, top / 2 - 0.3), 0.02, 1.2), bx(M, 'cove', (0.05, 0.03, top - 1.2), (3.1, -10.715, top / 2 + 0.2), 0.004), bx(M, 'bluestone', (0.55, 3.4, 2.6), (3.1, 5.4, top - 1.6), 0.02, 1.2)]
    z = 0.0
    while z < top - 0.3:                                   # its courses
        P.append(bx(M, 'frame', (0.56, 6.21, 0.012), (3.1, -7.6, z + 0.45), 0.001))
        z += 0.55
    # ---- the front door: tall, black, a red stripe down it and a long steel bar; a canopy; a line of light at the step
    P += [bx(M, 'frame', (1.62, 0.12, 2.86), (0, -5.66, L1 + 1.42), 0.02), bx(M, 'char', (1.42, 0.09, 2.74), (0, -5.72, L1 + 1.38), 0.012, 1.0), bx(M, 'redlac', (0.24, 0.025, 2.74), (-0.36, -5.775, L1 + 1.38), 0.004), pipe(M, 'chrome', [(0.44, -5.86, L1 + 0.45), (0.44, -5.86, L1 + 2.25)], 0.02)]
    P += [pipe(M, 'chrome', [(0.44, -5.76, L1 + zz), (0.44, -5.86, L1 + zz)], 0.012) for zz in (0.62, 2.08)]
    P += slab(M, 'char', -3.9, -9.0, 2.82, -5.4, 0.04, L1 + 3.0, L1 + 3.22, 'timber')
    P += [pipe(M, 'cove', [(-3.4, -8.7, L1 + 2.97), (2.5, -8.7, L1 + 2.97)], 0.014), pipe(M, 'frame', [(-3.6, -8.7, 0), (-3.6, -8.7, L1 + 3.02)], 0.055), pipe(M, 'frame', [(-3.6, -8.7, 0), (-2.9, -8.7, L1 + 3.02)], 0.04)]
    # the porch and two broad steps; the beds either side that cover the cut
    P += slab(M, 'pave', -4, -8.6, 2.83, -5.4, 0.03, -2.2, L1) + slab(M, 'pave', -4, -9.05, 2.83, -8.5, 0.03, -0.4, 0.2) + slab(M, 'pave', -4, -9.5, 2.83, -9.0, 0.03, -0.4, 0.1)
    P += [bx(M, 'cove', (6.4, 0.02, 0.02), (-0.6, -9.07 + 0.01, 0.155), 0.002), bx(M, 'cove', (6.4, 0.02, 0.02), (-0.6, -8.61, 0.26), 0.002)]
    R = random.Random(3)
    for x0, x1, y0, y1 in ((-15.2, -4.05, -8.8, -5.5), (3.4, 16.3, -10.6, -8.1)):
        P += [bx(M, 'bluestone', (x1 - x0, y1 - y0, 2.7), ((x0 + x1) / 2, (y0 + y1) / 2, -0.95), 0.02, 1.2), bx(M, 'gravel' if x0 > 0 else 'soil', (x1 - x0 - 0.3, y1 - y0 - 0.3, 0.05), ((x0 + x1) / 2, (y0 + y1) / 2, 0.40), 0.004, 0.8)]
    P.append(bx(M, 'bluestone', (3.6, 3.2, 2.6), (14.7, -6.6, -1.0), 0.02, 1.2))
    for k in range(17):
        P += F.shrub(M, (-14.6 + k * 0.62, -7.2 + 0.7 * math.sin(k * 1.9), 0.42), 0.36 + 0.1 * R.random(), 0.55 + 0.35 * R.random(), seed=k, n=40)
    # house number, lamps
    for x, y in ((-3.0, -5.68), (-13.1, -5.72), (4.0, -5.7)):
        if x > 3.4:
            continue
        P += [bx(M, 'frame', (0.12, 0.09, 0.62), (x, y, L1 + 2.0), 0.01), bx(M, 'cove', (0.07, 0.03, 0.5), (x, y - 0.05, L1 + 2.0), 0.006)]
    P = bake(P)
    return P, "Jackie's house", {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (-0.55, -1.0, 0.35), 'zoom': 0.95}


def deck(M, x0, y0, x1, y1, z, posts, zp):
    """a timber deck on a dark steel frame: boards, a glass rail on the open sides, posts down to what is under it"""
    P = slab(M, 'char', x0, y0, x1, y1, 0.04, z - 0.32, z - 0.03, 'timber')
    n = int((y1 - y0) / 0.145)
    P += [bx(M, 'timber', (x1 - x0 - 0.06, 0.135, 0.035), ((x0 + x1) / 2, y0 + (k + 0.5) * (y1 - y0) / n, z - 0.0055), 0.004, 1.2) for k in range(n)]
    P += balustrade(M, [(x0 + 0.1, y0 + 0.05), (x0 + 0.1, y1 - 0.1), (x1 - 0.1, y1 - 0.1), (x1 - 0.1, y0 + 0.05)], z - 0.03)
    for x, y in posts:
        P += [bx(M, 'frame', (0.2, 0.2, z - 0.3 - zp), (x, y, (z - 0.3 + zp) / 2), 0.012), bx(M, 'bluestone', (0.46, 0.46, 0.3), (x, y, zp + 0.15), 0.02)]
    q = [(x0 + 0.4, y1 - 0.4, z - 0.36), (x1 - 0.4, y1 - 0.4, z - 0.36)]
    return P + [pipe(M, 'cove', q, 0.014)]


def jackie_deck1():
    """the lower deck, off the dining room and the kitchen"""
    M = F.Lazy()
    P = bake(deck(M, -13, 8.0, 13, 12.5, L1, [(x, 12.0) for x in (-12.4, -6.2, 0, 6.2, 12.4)], -3.45))
    return P, "Jackie's lower deck", {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (-0.5, 1.0, 0.4), 'zoom': 0.95}


def jackie_deck2():
    """the upper balcony, off her bedroom and the loft, two leaning steel arms carrying its end"""
    M = F.Lazy()
    P = deck(M, -1.6, 8.0, 14.4, 10.7, L2, [], 0)
    P += [pipe(M, 'frame', [(x, 10.3, L2 - 0.3), (x, 8.1, L2 - 2.5)], 0.06) for x in (-1.0, 4.4, 9.4, 13.8)]
    return bake(P), "Jackie's upper balcony", {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (-0.5, 1.0, 0.4), 'zoom': 0.95}


def jackie_terrace():
    """the pool terrace over the drop: slate retaining walls in two steps, grey-blue pavers, a black-tiled pool whose far edge is the view, a round
    spa, loungers with red cushions, a fire table, and the outside steps down the side of the house"""
    M, P = F.Lazy(), []
    x0, x1, y0, y1, z = -15.5, 19.2, 7.6, 26.0, -3.45
    pool, spa = (-10, 15.0, 6, 23.4), (10.6, 19.6, 2.0)
    # deck: strips round the pool, the spa's square cut in with a ring
    hole = lambda a, b, c, d: [(a, b, z), (c, b, z), (c, d, z), (a, d, z)]
    for a, b, c, d in ((x0, y0, x1, pool[1]), (x0, pool[1], pool[0], pool[3]), (x0, pool[3], x1, y1), (pool[2], pool[1], spa[0] - 2.6, pool[3]), (spa[0] + 2.6, pool[1], x1, pool[3]), (spa[0] - 2.6, pool[1], spa[0] + 2.6, spa[1] - 2.6), (spa[0] - 2.6, spa[1] + 2.6, spa[0] + 2.6, pool[3])):
        nx, ny = max(1, round((c - a) / 0.92)), max(1, round((d - b) / 0.92))
        w, h = (c - a) / nx, (d - b) / ny
        P.append(bx(M, 'char', (c - a, d - b, 0.05), ((a + c) / 2, (b + d) / 2, z - 0.045), 0.001))
        P += [bx(M, 'pave', (w - 0.014, h - 0.014, 0.05), (a + (i + 0.5) * w, b + (j + 0.5) * h, z - 0.025), 0.006, 1.1) for i in range(nx) for j in range(ny)]
    N = 64
    sq = []
    for k in range(N):                                     # the square's edge, matched to the ring's angle
        a = k * TAU / N
        q = 2.6 / max(abs(math.cos(a)), abs(math.sin(a)))
        sq.append((spa[0] + q * math.cos(a), spa[1] + q * math.sin(a), z))
    cr = lambda r, zz: [(spa[0] + r * math.cos(k * TAU / N), spa[1] + r * math.sin(k * TAU / N), zz) for k in range(N)]
    P.append(H.ringed(M, 'pave', sq, cr(2.28, z), z, 1.1))
    P.append(C.loft('cop', [cr(2.28, z), cr(2.28, z + 0.12), cr(2.24, z + 0.15), cr(2.02, z + 0.15), cr(1.98, z + 0.12), cr(1.98, -3.75)], M['char'], smooth=False))
    o = C.loft('bowl', [cr(1.99, -3.70), cr(1.97, -4.05), cr(1.5, -4.07), cr(1.45, -4.10), cr(1.42, -4.9), cr(0.02, -4.95)], M['ltile'], smooth=False)
    C.uv_box(o, 0.9)
    P.append(o)
    # the basin
    a, b, c, d = pool
    o = C.loft('basin', [rr(a, b, c, d, 0.5, zz, 8, dd) for zz, dd in ((z - 0.06, 0), (-4.9, 0.0), (-5.0, 0.1), (-5.0, 3.0))], M['ltile'], cap_end=True, smooth=False)
    C.uv_box(o, 1.1)
    P.append(o)
    cp = [rr(a, b, c, d, 0.5, zz, 8, dd) for zz, dd in ((z - 0.01, -0.36), (z + 0.03, -0.35), (z + 0.035, 0.02), (z + 0.01, 0.05), (z - 0.08, 0.05))]
    o = C.loft('coping', cp, M['char'], smooth=False)
    C.uv_box(o, 1.2)
    P.append(o)
    P += [bx(M, 'ltile', (3.0, 0.42, 0.95 - k * 0.27), (-8.0, 15.24 + k * 0.42, -5.0 + (0.95 - k * 0.27) / 2), 0.02, 0.9) for k in range(4)]
    P += [at(C.lathe('pl', [(0, 0), (0.09, 0), (0.09, 0.02), (0.11, 0.025), (0.11, 0), (0, 0)], segs=16, mat=M['bulb']), (x, 23.38, -4.15), RX(90)) for x in (-8, -4.7, -1.4, 1.9, 4.8)]
    # the walls that hold it up: two steps of slate, planting on the ledge between
    lo = -9.2
    for m, X0, X1, Y1, zt, zb in (('bluestone', x0, x1, y1, z - 0.05, -6.6), ('char', x0 - 1.3, x1 + 1.3, y1 + 1.4, -6.3, lo)):
        P += back(clad(M, m, -X1, -X0, zb, zt, course=0.55), Y1) + west(clad(M, m, -Y1, -y0 - 0.8, zb, zt, course=0.55), X0) + east(clad(M, m, y0 + 0.8, Y1, zb, zt, course=0.55), X1)
    P.append(bx(M, 'soil', (x1 - x0 + 2.2, 1.2, 0.2), ((x0 + x1) / 2, y1 + 0.7, -6.42), 0.004))
    P += [bx(M, 'soil', (1.2, y1 - y0, 0.2), (x, (y0 + y1) / 2, -6.42), 0.004) for x in (x0 - 0.65, x1 + 0.65)]
    for k in range(34):
        P += F.shrub(M, (x0 + 0.4 + k * 1.02, y1 + 0.72 + 0.15 * math.sin(k * 2.3), -6.34), 0.46, 0.75 + 0.3 * abs(math.sin(k * 1.7)), seed=k + 50, n=34)
    P += slab(M, 'char', x0 - 0.12, y1 - 0.3, x1 + 0.12, y1 + 0.14, 0.03, z - 0.08, z + 0.03)
    P += balustrade(M, [(x0 + 0.12, y0 + 0.9), (x0 + 0.12, y1 - 0.12), (x1 - 0.12, y1 - 0.12), (x1 - 0.12, y0 + 0.9)], z)
    # ---- loungers with red cushions, a small table each pair
    for x in (-8.7, -6.9, -4.9, -3.1):
        P += lounger(M, x, 12.4, z + 0.01, 180)
        P.append(C.softbox('cu', (0.5, 0.32, 0.13), radius=0.05, step=0.06, mat=M['redcush'], loc=(x, 11.75, z + 0.62)))
    for x in (-7.8, -4.0):
        P.append(turned(M, 'frame', [(0, 0), (0.2, 0), (0.2, 0.02), (0.04, 0.05), (0.04, 0.4), (0.26, 0.42), (0.26, 0.45), (0, 0.45)], (x, 12.0, z + 0.01), segs=22))
    # ---- the fire table and an L of red cushions
    P += [bx(M, 'char', (1.7, 0.8, 0.42), (11.9, 11.2, z + 0.21), 0.02), bx(M, 'gravel', (1.2, 0.3, 0.03), (11.9, 11.2, z + 0.43), 0.005)]
    R = random.Random(5)
    for k in range(13):
        fx, fy, h = 11.4 + k * 0.085, 11.2 + R.uniform(-0.06, 0.06), 0.14 + R.random() * 0.2
        P.append(C.loft('flame', [[(fx + 0.03 * math.sin(t * 5 + k) + w * math.cos(q), fy + w * math.sin(q), z + 0.43 + h * t) for q in [j * TAU / 6 for j in range(6)]] for t, w in ((0, 0.02), (0.3, 0.036), (0.7, 0.018), (1, 0.002))], M['cove'], cap_start=True, cap_end=True))
    for cx, cy, rz, w in ((11.9, 12.9, 0, 3.4), (13.9, 11.0, -90, 2.4)):
        n = round(w / 1.15)
        q = [bx(M, 'timber', (w, 0.86, 0.2), (0, 0, 0.14), 0.012, 1.0)]
        for k in range(n):
            x = -w / 2 + (k + 0.5) * w / n
            q += [C.softbox('s', (w / n - 0.03, 0.8, 0.2), radius=0.07, step=0.12, mat=M['redcush'], loc=(x, -0.02, 0.34)), C.softbox('s', (w / n - 0.03, 0.22, 0.42), radius=0.08, step=0.12, mat=M['redcush'], loc=(x, 0.32, 0.60))]
        P += turn(q, (cx, cy, z + 0.01), rz)
    # ---- the outside steps: down the right side of the house between slate walls, a light at every third
    X0, X1, Y0, Y1, n = 16.4, 18.8, -7.4, 8.4, 21
    for k in range(n):
        zt = z * (k + 1) / n
        yy = Y0 + (k + 0.5) * (Y1 - Y0) / n
        P += [bx(M, 'pave', (X1 - X0, (Y1 - Y0) / n + 0.02, 0.09), ((X0 + X1) / 2, yy, zt - 0.045 + 0.08), 0.01, 1.1), bx(M, 'char', (X1 - X0, (Y1 - Y0) / n + 0.01, 1.4), ((X0 + X1) / 2, yy + 0.01, zt - 0.72), 0.002)]
        if k % 3 == 1:
            P.append(bx(M, 'cove', (0.03, 0.28, 0.05), (X0 + 0.02, yy, zt + 0.34), 0.004))
    for x in (X0 - 0.18, X1 + 0.18):
        o = C.loft('swall', [[(x + a, Y0 - 0.3, zz) for a, zz in ((-0.17, BED), (0.17, BED), (0.17, 0.55), (-0.17, 0.55))], [(x + a, Y1, zz) for a, zz in ((-0.17, BED), (0.17, BED), (0.17, z + 0.62), (-0.17, z + 0.62))]], M['bluestone'], cap_start=True, cap_end=True, smooth=False)
        C.uv_box(o, 1.2)
        P.append(o)
        P.append(pipe(M, 'chrome', [(x, Y0 - 0.2, 0.98), (x, Y1 - 0.2, z + 1.05)], 0.022))
        P += [pipe(M, 'chrome', [(x, y, 0.5 + (z + 0.07) * (y - Y0) / (Y1 - Y0)), (x, y, 1.0 + (z + 0.07) * (y - Y0) / (Y1 - Y0))], 0.014) for y in [Y0 + 0.2 + k * 2.55 for k in range(7)]]
    P.append(bx(M, 'pave', (2.4, 1.4, 0.5), (17.6, -8.0, -0.23), 0.012, 1.1))
    P = bake(P)
    return P, "Jackie's pool terrace", {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (-0.6, 1.0, 0.7), 'zoom': 0.95}


def jackie_garage():
    """two cars under a slanting roof that follows the house's, dark ribbed doors with a line of glass"""
    M, P = F.Lazy(), []
    X, Y, Hh = 5.2, 3.6, 3.0
    P += slab(M, 'pave', -X - 0.2, -Y - 0.2, X + 0.2, Y + 0.2, 0.05, -1.2, 0.04)
    P += front(clad(M, 'bluestone', -X, X, 0, Hh, [(-4.5, -0.35, 0, 2.62), (0.35, 4.5, 0, 2.62)], course=0.55), -Y)
    for c in (-2.42, 2.42):
        n = 15
        P += [bx(M, 'char', (4.12, 0.05, 2.6 / n - 0.012), (c, -Y + 0.2, (k + 0.5) * 2.6 / n), 0.006, 1.0) for k in range(n) if k not in (11, 12)]
        P += [bx(M, 'pane', (4.1, 0.02, 0.36), (c, -Y + 0.2, 2.08), 0.002), bx(M, 'cove', (3.6, 0.05, 0.05), (c, -Y + 1.4, 2.5), 0.004), bx(M, 'chrome', (0.5, 0.03, 0.03), (c, -Y + 0.15, 0.62), 0.006)]
    P += west(clad(M, 'bluestone', -Y, Y, 0, Hh, course=0.55), -X) + east(clad(M, 'bluestone', -Y, Y, 0, Hh, course=0.55), X) + back(clad(M, 'bluestone', -X, X, 0, Hh, course=0.55), Y)
    a, q = shed(M, -X - 1.0, -Y - 1.5, X + 1.0, Y + 0.7, Hh + 0.08, Hh + 0.08, 0.3, zl=0.0, zr=1.15)
    P += a
    o = C.loft('wedge', [[(-X, y, Hh), (X, y, Hh), (X, y, q(X, y) + 0.02), (-X, y, q(-X, y) + 0.02)] for y in (-Y + 0.05, Y - 0.05)], M['render'], cap_start=True, cap_end=True, smooth=False)
    C.uv_box(o, 1.6)
    P.append(o)
    for x in (-4.85, 0, 4.85):
        P += [bx(M, 'frame', (0.12, 0.09, 0.62), (x, -Y - 0.05, 2.0), 0.01), bx(M, 'cove', (0.07, 0.03, 0.5), (x, -Y - 0.1, 2.0), 0.006)]
    return bake(P), "Jackie's garage", {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.4, -1.0, 0.35), 'zoom': 0.95}


def boulder(M, p, r, seed, sq=0.7):
    R = random.Random(seed)
    ph = [R.uniform(0, TAU) for _ in range(6)]
    n, m = 14, 20
    k = lambda a, b: 1 + 0.13 * math.sin(2 * a + ph[0]) * math.sin(2 * b + ph[1]) + 0.09 * math.sin(4 * a + ph[2] + 2 * b) + 0.05 * math.sin(7 * a - 5 * b + ph[3])
    rg = []
    for i in range(n + 1):
        b = -math.pi / 2 + math.pi * i / n
        rg.append([(p[0] + r * k(a, b) * math.cos(b) * math.cos(a) * 1.15, p[1] + r * k(a, b) * math.cos(b) * math.sin(a), p[2] + r * sq * k(a, b) * math.sin(b)) for a in [j * TAU / m for j in range(m)]])
    o = C.loft('rock', rg[1:-1], M['rock0'], cap_start=True, cap_end=True)
    C.uv_box(o, 0.9)
    return o


def jackie_pond():
    """the rock pond from his picture: water coming down three ledges into a still pool, boulders all round, ferns between them"""
    M, P = F.Lazy(), []
    R = random.Random(12)
    rim = lambda d, z: [((3.5 + 0.35 * math.sin(2 * a + 1) + 0.2 * math.sin(3 * a) - d) * math.cos(a), (2.35 + 0.25 * math.sin(2 * a) - d) * math.sin(a), z) for a in [k * TAU / 44 for k in range(44)]]
    P += [C.loft('bed', [rim(-0.35, -0.3), rim(-0.3, 0.05), rim(0.05, 0.1), rim(0.35, -0.02)], M['rock0'], smooth=True), C.loft('water', [rim(0.12, 0.055), rim(1.9, 0.056)], M['pondw'], cap_end=True, smooth=False)]
    for k in range(26):
        a = k * TAU / 26 + R.uniform(-0.06, 0.06)
        if 1.1 < a < 2.05:
            continue
        r = 0.24 + 0.24 * R.random()
        P.append(boulder(M, (3.72 * math.cos(a), 2.55 * math.sin(a), 0.08), r, k))
    for i, (y, z, w, d) in enumerate(((1.75, 0.42, 2.0, 0.75), (2.25, 0.85, 1.6, 0.75), (2.75, 1.3, 1.2, 0.8))):      # the ledges, water over each
        P += [boulder(M, (s * (w / 2 + 0.2 + 0.1 * j), y + 0.1 + j * 0.2, z - 0.2 + 0.12 * j), 0.46 - 0.05 * i, 60 + i * 7 + j + (s > 0) * 3) for s in (-1, 1) for j in range(2)]
        n = 9
        P.append(C.loft('ledge', [[(-w / 2 + w * j / n, y + u + 0.05 * math.sin(j * 1.9 + i), z + v + 0.02 * math.sin(j * 2.7)) for j in range(n + 1)] for u, v in ((0.05, -0.45), (-0.02, -0.05), (0.02, 0.0), (d, 0.02))], M['rock0'], closed=False))
        P.append(C.loft('fall', [[(-w * 0.36 + w * 0.72 * j / n, y + u + 0.02 * math.sin(j * 3.1 + i + v * 8), z + v) for j in range(n + 1)] for u, v in ((0.5, 0.045), (0.04, 0.045), (-0.05, 0.02), (-0.09, -0.12), (-0.11, -0.42))], M['fallw'], closed=False))
    P += [boulder(M, (x, 3.2, 0.7), 0.75, 90 + int(x * 3), 0.95) for x in (-1.0, 0.1, 1.1)]
    for k in range(11):
        a = k * TAU / 11 + 0.3
        P += F.shrub(M, (4.1 * math.cos(a), 2.95 * math.sin(a), 0.0), 0.3, 0.42 + 0.2 * R.random(), seed=k + 9, n=36)
    P += [turned(M, 'moss2', [(0, 0), (0.16, 0.0), (0.17, 0.006), (0, 0.008)], (x, y, 0.06), None, 16) for x, y in ((1.6, -0.9), (1.95, -0.6), (-1.7, -1.0), (-2.1, 0.2), (1.2, -1.25))]
    return bake(P), "The rock pond by Jackie's living room", {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.25, -1.0, 0.5), 'zoom': 0.95}


F.Lazy.MAKE.setdefault('moss2', lambda: flat('jk_lilypad', (0.09, 0.22, 0.06), 0.6))


def jackie_planter():
    """a white square planter on a lavender base, a clipped ball in it"""
    M, P = F.Lazy(), []
    P += [bx(M, 'lav', (0.80, 0.80, 0.10), (0, 0, 0.45), 0.01), bx(M, 'line', (0.86, 0.86, 0.62), (0, 0, 0.80), 0.02), bx(M, 'soil', (0.72, 0.72, 0.03), (0, 0, 1.10), 0.004)]
    n = 1500
    R = random.Random(2)
    vs, fs = [], []
    for k in range(n):                                     # leaves on a sphere, each a folded pair of triangles
        u = 1 - 2 * (k + 0.5) / n
        a = k * 2.39996
        s = math.sqrt(1 - u * u)
        N = (s * math.cos(a), s * math.sin(a), u)
        t = (-math.sin(a), math.cos(a), 0)
        b = (N[1] * t[2] - N[2] * t[1], N[2] * t[0] - N[0] * t[2], N[0] * t[1] - N[1] * t[0])
        q = R.uniform(0, TAU)
        d = [t[i] * math.cos(q) + b[i] * math.sin(q) for i in range(3)]
        e = [-t[i] * math.sin(q) + b[i] * math.cos(q) for i in range(3)]
        r = 0.43 + R.uniform(-0.016, 0.022)
        c = [N[i] * r + (0, 0, 1.47)[i] for i in range(3)]
        i0 = len(vs)
        L, W = 0.04 + R.random() * 0.008, 0.017
        vs += [tuple(c[i] - d[i] * L for i in range(3)), tuple(c[i] + e[i] * W + N[i] * 0.012 for i in range(3)), tuple(c[i] + d[i] * L + N[i] * 0.02 for i in range(3)), tuple(c[i] - e[i] * W + N[i] * 0.012 for i in range(3))]
        fs.append((i0, i0 + 1, i0 + 2, i0 + 3))
    P += [C.mesh_obj('leaves', vs, fs, M['leaf2'], smooth=False), at(C.lathe('core', [(0.42 * math.sin(a), -0.42 * math.cos(a)) for a in [k * math.pi / 12 for k in range(13)]], segs=20, mat=M['leaf3']), (0, 0, 1.47))]
    return bake(P), 'A white planter with a clipped ball', {'origin': (0, 0, 0)}, {'_keep_origin': True}


F.Lazy.MAKE.setdefault('leaf2', lambda: flat('jk_ball', (0.10, 0.20, 0.055), 0.7))
F.Lazy.MAKE.setdefault('leaf3', lambda: flat('jk_ballcore', (0.035, 0.075, 0.02), 0.9))


def jackie_gate():
    """slate walls either side of the drive, a black slatted gate slid open behind one of them, red letterbox, lights"""
    M, P = F.Lazy(), []
    for s in (-1, 1):
        P += [bx(M, 'bluestone', (0.7, 0.7, 2.5), (s * 3.4, 0, 0.55), 0.02, 1.2), bx(M, 'char', (0.8, 0.8, 0.07), (s * 3.4, 0, 1.83), 0.012), bx(M, 'cove', (0.05, 0.03, 1.1), (s * 3.4, -0.36, 1.0), 0.004)]
        P += [bx(M, 'bluestone', (5.4, 0.4, 2.1), (s * 6.5, 0.05, 0.25), 0.02, 1.2), bx(M, 'char', (5.5, 0.5, 0.06), (s * 6.5, 0.05, 1.33), 0.01)]
        for k in range(8):
            P += F.shrub(M, (s * (4.2 + k * 0.66), -0.55, -0.4), 0.36, 0.55, seed=k + 20 * (s > 0), n=38)
    P += [bx(M, 'char', (0.05, 0.09, 1.5), (3.9 + k * 0.17, 0.42, 0.75), 0.006) for k in range(31)] + [bx(M, 'frame', (5.4, 0.06, 0.08), (6.5, 0.42, zz), 0.008) for zz in (0.1, 1.45)]
    P += [bx(M, 'redlac', (0.34, 0.14, 0.3), (-4.6, -0.2, 0.95), 0.015), bx(M, 'chrome', (0.24, 0.01, 0.03), (-4.6, -0.275, 1.0), 0.003)]
    return bake(P), "Jackie's gate", {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.2, -1.0, 0.35), 'zoom': 0.95}


BUILDERS = {k: v for k, v in list(globals().items()) if k.startswith('jackie_') and callable(v)}
if __name__ == '__main__':
    C.run(BUILDERS)
