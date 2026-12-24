"""Gotham's landmarks (src/gothamPlan.js LANDMARKS, WORKS, FAIR, the asylum): built from gotham.py's kit.
    .tools/blender.sh -b -t 3 --python tools/city/gotham_marks.py -- gt_cathedral gt_clock ...
Fronts face -Y (the game's +Z), origin = the middle at ground level.
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import gotham as G_
from gotham import *
from gotham import _beast
F.Lazy.MAKE.update({
    'rose': lambda: glow('gt_rose', (.42, .10, .12), (.9, .22, .16), .9), 'roseb': lambda: glow('gt_rose_blue', (.06, .12, .34), (.15, .35, .95), .9), 'rosea': lambda: glow('gt_rose_amber', (.6, .34, .06), (1., .6, .12), .9),
    'face': lambda: glow('gt_clockface', (.86, .74, .48), (1., .80, .46), 1.2), 'glass': lambda: flat('gt_greenhouse', (.10, .17, .14), .08, alpha=.42, ior=1.5), 'leaf': lambda: flat('gt_leaf', (.045, .12, .035), .6), 'leafd': lambda: flat('gt_leaf_dark', (.02, .065, .03), .6), 'bloom': lambda: flat('gt_bloom', (.45, .04, .09), .5),
    'toxic': lambda: glow('gt_toxic', (.32, .85, .12), (.35, 1., .10), 2.2), 'redl': lambda: glow('gt_red_lamp', (1., .10, .06), (1., .05, .03), 4), 'tin': lambda: C.pbr('gt_tin', asset='CorrugatedSteel005', tint=(.17, .165, .155), mix=.8, rough=.75, metal=.3, normal=1.2),
    'pyel': lambda: C.pbr('gt_paint_yellow', asset='WoodSiding009', tint=(.42, .29, .06), mix=.82, rough=.85, normal=1.1), 'pred': lambda: C.pbr('gt_paint_red', asset='WoodSiding009', tint=(.30, .035, .03), mix=.82, rough=.85, normal=1.1), 'pteal': lambda: C.pbr('gt_paint_teal', asset='WoodSiding009', tint=(.035, .19, .19), mix=.82, rough=.85, normal=1.1), 'pwht': lambda: C.pbr('gt_paint_white', asset='WoodSiding009', tint=(.52, .49, .42), mix=.82, rough=.85, normal=1.1),
    'canvas': lambda: C.pbr('gt_canvas_red', asset='Fabric026', tint=(.27, .035, .03), mix=.9, rough=.95, normal=.8), 'canvasw': lambda: C.pbr('gt_canvas_white', asset='Fabric026', tint=(.42, .39, .32), mix=.9, rough=.95, normal=.8), 'rock': lambda: C.pbr('gt_rock', asset='Rock030', tint=(.12, .125, .13), mix=.8, rough_bias=.2, normal=1.5), 'ice': lambda: flat('gt_ice', (.62, .78, .86), .12), 'beam': lambda: glow('gt_searchlight', (1., .95, .82), (1., .93, .75), 5),
})
UV.update({'pyel': 1.6, 'pred': 1.6, 'pteal': 1.6, 'pwht': 1.6, 'tin': 1.8, 'rock': 3.})
KP = lambda: [dict(k) for k in KEEP]


def tri_wall(G, m, x0, x1, y, z, h, f=-1):
    p = [(x0, y, z), (x1, y, z), ((x0 + x1) / 2, y, z + h)]; G.face(m, *(p if f < 0 else p[::-1]))


def gable(G, m, x0, x1, y0, y1, z, h, over=.4):
    """a ridged roof along y"""
    c = (x0 + x1) / 2; k = over * h / ((x1 - x0) / 2); G.face(m, (x0 - over, y1, z - k), (x0 - over, y0, z - k), (c, y0, z + h), (c, y1, z + h)); G.face(m, (x1 + over, y0, z - k), (x1 + over, y1, z - k), (c, y1, z + h), (c, y0, z + h))


def rose(M, loc, r, rot=None, n=12):
    """a wheel window: stained glass, stone petals"""
    P = []; R = ['rose', 'roseb', 'rosea']
    for k in range(n):
        a0, a1 = TAU * k / n, TAU * (k + 1) / n
        for j, (u, v) in enumerate(((.22, .58), (.58, .92))):
            ring = [[(r * q_ * math.cos(a0 + (a1 - a0) * t), 0, r * q_ * math.sin(a0 + (a1 - a0) * t)) for t in (0, .33, .67, 1)] for q_ in (u, v)]; P.append(C.loft('rs', ring, M[R[(k + j) % 3]], closed=False, smooth=False))
        a = a0; P.append(pipe(M, 'trim', [(r * .2 * math.cos(a), -.06, r * .2 * math.sin(a)), (r * .95 * math.cos(a), -.06, r * .95 * math.sin(a))], .055 * r / 2)); am = (a0 + a1) / 2; P.append(C.poly_tube('pt', [(r * .75 * math.cos(am) + r * .17 * math.cos(t), -.05, r * .75 * math.sin(am) + r * .17 * math.sin(t)) for t in [TAU * i / 12 for i in range(12)]], .04 * r / 2, M['trim'], closed=True, sides=6))
    for q_, w in ((.21, .06), (.58, .04), (.97, .11)): P.append(C.poly_tube('rg', [(r * q_ * math.cos(t), -.06, r * q_ * math.sin(t)) for t in [TAU * i / 36 for i in range(36)]], w * r / 2, M['trim'], closed=True, sides=8))
    P.append(turned(M, 'gilt', [(0, 0), (.2 * r, 0), (.12 * r, .08), (0, .1)], (0, 0, 0), RX(90), 18)); return [at(o, loc, rot) for o in P]


def buttress(G, S, s, z0, z1, d, w=1.1, m='lime', fly=None):
    """a stepped buttress on a wall, with a pinnacle on it; fly: the height and depth of an arch from it to an inner wall"""
    for k in range(3): S.bar(m, s - w / 2, s + w / 2, z0 + (z1 - z0) * k / 3, z0 + (z1 - z0) * (k + 1) / 3, 0, d * (1 - .2 * k), 'flr'); S.cap('trim', s - w / 2, s + w / 2, z0 + (z1 - z0) * (k + 1) / 3 - .0, z0 + (z1 - z0) * (k + 1) / 3 + .5, d * (.8 - .2 * k), d * (1 - .2 * k)) if k < 2 else None
    x, y, z = S.p(s, z1, d * .3); spike(G, 'trim', x, y, z, .36, 5.2)
    if fly:
        zi, di = fly; N = 8; top = [S.p(s, z1 - .4 + (zi - z1) * t, d * .3 + (-di - d * .3) * t) for t in [i / N for i in range(N + 1)]]; bot = [S.p(s, z1 - .4 + (zi - z1) * t - .7 - 1.8 * (1 - math.sin(math.pi / 2 * t)), d * .3 + (-di - d * .3) * t) for t in [i / N for i in range(N + 1)]]; u = [c * .28 for c in (*S.u, 0)]
        for i in range(N):
            a, b, c, e = top[i], top[i + 1], bot[i + 1], bot[i]; A = lambda p, k: (p[0] + u[0] * k, p[1] + u[1] * k, p[2])
            G.face('trim', A(a, 1), A(b, 1), A(b, -1), A(a, -1)); G.face(m, A(a, -1), A(b, -1), A(c, -1), A(e, -1)); G.face(m, A(e, 1), A(c, 1), A(b, 1), A(a, 1)); G.face(m, A(e, -1), A(c, -1), A(c, 1), A(e, 1))


def lancets(G, S, xs, w, z0, z1, q, full, wall, deep=.5, mats=('rose', 'roseb', 'rosea'), cols=2, rows=5):
    """tall pointed windows of coloured glass; the wall between them is the caller's"""
    for i, c in enumerate(xs):
        m = mats[i % len(mats)]; s0, s1 = c - w / 2, c + w / 2; S.quad(m, s0, s1, z0, z1, -deep if full else .02)
        if full: qq = random.Random(1); window(S, s0, s1, z0, z1, _Fix(m), True, 'gothic', wall=wall, deep=deep, cols=cols, rows=rows, fr='iron')
        else: h = w * .82; [S.G.face(wall, *(p if d > 0 else p[::-1])) for d, p in ((1, [S.p(s0, z1 - h, .03), S.p(s0 + w * .16, z1 - h * .42, .03), S.p(c, z1, .03), S.p(s0, z1, .03)]), (-1, [S.p(s1, z1 - h, .03), S.p(s1 - w * .16, z1 - h * .42, .03), S.p(c, z1, .03), S.p(s1, z1, .03)]))]


class _Fix:
    """picks one glass every time (pane() asks a random source)"""
    def __init__(self, m): self.m = m
    def random(self): return self


_pane = G_.pane
G_.pane = lambda q, k=.17: q.m if isinstance(q, _Fix) else _pane(q, k)


def wall_with(S, m, holes, z0, z1, L=None):
    """a wall with upright openings [(s0, s1, a, b)] left out"""
    L = L or S.L; s = 0
    for a, b, u, v in sorted(holes): S.quad(m, s, a, z0, z1); S.quad(m, a, b, z0, u); S.quad(m, a, b, v, z1); s = b
    S.quad(m, s, L, z0, z1)


def gt_cathedral():
    """St. Alban's: 58 m long, two west towers, a nave with flying buttresses, a crossing spire of 92 m"""
    M, G, L = Lz(), Mass(), Mass(); P = []; m = 'soot'
    for g, full in ((G, True), (L, False)):
        # nave walls (long way = x, the front looks to -x end: the west front is on the left as drawn; the model is turned in the plan)
        N, H1, H2 = 9., 11., 23.; x0, x1 = -17., 27.
        for S in (Side(g, (x0, -15.5), (1, 0), x1 - x0), Side(g, (x1, 15.5), (-1, 0), x1 - x0)):      # aisles
            n = 8; w = S.L / n; hs = [(w * (i + .5) - 1.25, w * (i + .5) + 1.25, 2.6, 9.2) for i in range(n)]; wall_with(S, m, hs, 0, H1); lancets(g, S, [w * (i + .5) for i in range(n)], 2.5, 2.6, 9.2, 0, full, m, cols=3, rows=5)
            for i in range(n + 1): buttress(g, S, min(max(i * w, .6), S.L - .6), 0, H1 + 3.5, 1.9, 1.1, m, fly=(H2 - 3.2, 8.4) if full else None)
            S.bar('trim', 0, S.L, H1, H1 + .5, -.4, .25)
        for S in (Side(g, (x0, -7.4), (1, 0), x1 - x0), Side(g, (x1, 7.4), (-1, 0), x1 - x0)):          # clerestory
            n = 8; w = S.L / n; hs = [(w * (i + .5) - 1.1, w * (i + .5) + 1.1, 15.2, 21.4) for i in range(n)]; wall_with(S, m, hs, H1, H2); lancets(g, S, [w * (i + .5) for i in range(n)], 2.2, 15.2, 21.4, 0, full, m, mats=('roseb', 'rosea', 'rose'), cols=2, rows=4); S.bar('trim', 0, S.L, H2, H2 + .7, -.4, .35)
            if full: [S.bar('trim', k * .9 + .2, k * .9 + .6, H2 + .7, H2 + 1.3, -.3, .3, 'flrtb') for k in range(int(S.L / .9))]
        g.face('slate', (x0, -15.8, H1 + .4), (x1, -15.8, H1 + .4), (x1, -7.4, H1 + 3.6), (x0, -7.4, H1 + 3.6)); g.face('slate', (x1, 15.8, H1 + .4), (x0, 15.8, H1 + .4), (x0, 7.4, H1 + 3.6), (x1, 7.4, H1 + 3.6))
        g.face('slate', (x0, -7.7, H2 + .6), (x1, -7.7, H2 + .6), (x1, 0, H2 + 10.5), (x0, 0, H2 + 10.5)); g.face('slate', (x1, 7.7, H2 + .6), (x0, 7.7, H2 + .6), (x0, 0, H2 + 10.5), (x1, 0, H2 + 10.5))
        E = Side(g, (x1, -15.5), (0, 1), 31.); g.face(m, (x1, -15.5, 0), (x1, 15.5, 0), (x1, 15.5, H1), (x1, -15.5, H1)); wall_with(Side(g, (x1, -7.4), (0, 1), 14.8), m, [], H1, H2); g.face(m, (x1, -7.7, H2), (x1, 7.7, H2), (x1, 0, H2 + 10.5)); lancets(g, Side(g, (x1 + .05, -7.4), (0, 1), 14.8), [3.4, 7.4, 11.4], 2.6, 5, 18, 0, False, m)
        # transepts
        for sy in (-1, 1):
            c = 7.5; a, b = c - 6.2, c + 6.2; yy = sy * 19.6
            S = Side(g, (a, yy), (1, 0), 12.4) if sy < 0 else Side(g, (b, yy), (-1, 0), 12.4); wall_with(S, m, [], 0, H2); g.face(m, *([(a, yy, H2), (b, yy, H2), (c, yy, H2 + 9.5)][::1 if sy < 0 else -1])); lancets(g, Side(g, (S.o[0], S.o[1] + sy * .06), S.u, 12.4), [2.6, 6.2, 9.8], 2., 2.6, 9.4, 0, False, m)
            for e, u in ((a, -1), (b, 1)): g.face(m, *([(e, sy * 7.4, 0), (e, yy, 0), (e, yy, H2), (e, sy * 7.4, H2)][::(1 if u * sy > 0 else -1)]))
            g.face('slate', *([(a - .3, sy * 5, H2 + .3), (a - .3, yy, H2 + .3), (c, yy, H2 + 9.7), (c, 0, H2 + 9.7)][::(-1 if sy < 0 else 1) * -1])); g.face('slate', *([(b + .3, yy, H2 + .3), (b + .3, sy * 5, H2 + .3), (c, 0, H2 + 9.7), (c, yy, H2 + 9.7)][::(-1 if sy < 0 else 1) * -1]))
            for e in (.6, 11.8): buttress(g, S, e, 0, H2 + 1, 1.6, 1.3, m)
            if full: P += rose(M, (c, yy + sy * .1, 16.6), 3.7, RZ(0 if sy < 0 else 180))
        # the crossing lantern and the great spire
        block(g, 4.6, 4.6, H2 + 6, H2 + 20, random.Random(4), full, {**BASE, 'wall': m, 'pier': m, 'spand': m, 'head': 'gothic', 'bay': 2.7, 'wh': 7.5, 'sill': 2.2, 'fh': 14, 'pr': .45, 'over': 1.6, 'k': .9}, 7.5, 0); r, z0 = 4.7, H2 + 21
        for k in range(8): a0, a1 = TAU * (k - .5) / 8, TAU * (k + .5) / 8; g.face('cop', (7.5 + r * math.cos(a0), r * math.sin(a0), z0), (7.5 + r * math.cos(a1), r * math.sin(a1), z0), (7.5, 0, z0 + 46)); full and P.append(C.poly_tube('hp', [(7.5 + r * math.cos(a0), r * math.sin(a0), z0), (7.5, 0, z0 + 46)], .11, M['cop'], closed=False, sides=5))
        for sx in (-1, 1):
            for sy in (-1, 1): spike(g, 'trim', 7.5 + sx * 4.4, sy * 4.4, H2 + 20, .6, 11)
        # the west front: two towers, three doors, the wheel
        for sy in (-1, 1):
            block(g, 5.6, 5.6, 0.2, 38, random.Random(9 + sy), full, {**BASE, 'wall': m, 'pier': m, 'spand': m, 'head': 'gothic', 'bay': 4.7, 'pw': 1.9, 'wh': 7.6, 'sill': 2.4, 'fh': 12.6, 'pr': .7, 'over': 2.2, 'k': .5, 'cols': 2, 'rows': 5, 'near': 99}, -21.6, sy * 11.2)
            for sx in (-1, 1):
                for sz in (-1, 1): spike(g, 'trim', -21.6 + sx * 5, sy * 11.2 + sz * 5, 38, .75, 10)
            hip(g, 'cop', 4.2, 4.2, 39, 17, .03, -21.6, sy * 11.2, 0)
        W = Side(g, (-26.2, 5.8), (0, -1), 11.6); W.quad(m, 0, 11.6, 0, 27); g.face(m, (-26.2, 5.8, 27), (-26.2, -5.8, 27), (-26.2, 0, 34)); g.face('slate', (-26.2, -5.8, 27), (x0, -5.8, 27), (x0, 0, 34), (-26.2, 0, 34)); g.face('slate', (x0, 5.8, 27), (-26.2, 5.8, 27), (-26.2, 0, 34), (x0, 0, 34)); W.bar('trim', 0, 11.6, 9.8, 10.3, 0, .5); W.bar('trim', 0, 11.6, 22.6, 23.1, 0, .5)
        if full:
            P += rose(M, (-26.35, 0, 16.6), 4.6, RZ(-90), 16); P += doorway(M, G, W, 5.8, 3.4, 6.6, 'trim', True, 4)
            for k in range(9): c = .9 + k * 1.22; P.append(turned(M, 'trim', [(0, 0), (.3, 0), (.3, .1), (.2, .2), (.24, 1.0), (.16, 1.5), (.1, 1.62), (.15, 1.75), (.12, 1.98), (0, 2.05)], W.p(c, 10.3, .3), None, 12))
        [g.box('gran', (-28.2 + k * .45, -8 + k * .3, 0), (-26, 8 - k * .3, .16 * (k + 1))) for k in range(3)]
    for sy in (-1, 1): P += [at(o, (-26.6, sy * 5.2, 27.3), RZ(-90)) for o in beast(M, 'soot', 2.)] + [at(o, (-21.6 - 5.4, sy * 16.4, 26), RZ(-90)) for o in beast(M, 'soot', 1.8)]
    for x in (-11, -.5, 21.): P += [at(o, (x, s * 17.6, 14.6), RZ(0 if s < 0 else 180)) for s in (-1, 1) for o in beast(M, 'soot', 1.4)]
    P.append(turned(M, 'gilt', [(0, 0), (.3, .3), (.12, .8), (.1, 3.4), (0, 3.6)], (7.5, 0, 89.4), None, 10)); P.append(box(M, 'gilt', (.2, 1.9, .2), (7.5, 0, 92.), .03, 1))
    return done(P, G, M, 'Gotham: the cathedral of St. Alban', L, 'gt_cathedral', dir=(-1., -.8, .25), zoom=.95)


def portico(M, G, x0, x1, y, z, h, n, m='lime', d=3.2, ped=3.2, r=.55, title=None, size=.9):
    """columns across a front, their entablature and pediment"""
    P = []
    for i in range(n): c = x0 + r + .2 + (x1 - x0 - 2 * r - .4) * i / (n - 1); P.append(C.lathe('co', [(r * 1.35, 0), (r * 1.35, .16), (r * 1.2, .2), (r * 1.25, .34), (r, .46), (r * .97, h * .4), (r * .84, h - .7), (r * .9, h - .62), (r * 1.0, h - .5), (r * 1.3, h - .2), (r * 1.4, h - .18), (r * 1.4, h)], segs=20, mat=M[m], cap=False)); P[-1] = at(P[-1], (c, y - d + r + .3, z))
    G.box(m, (x0 - .2, y - d - .1, z + h), (x1 + .2, y, z + h + 1.1)); G.box('trim', (x0 - .5, y - d - .4, z + h + 1.1), (x1 + .5, y, z + h + 1.4)); yy = y - d; c = (x0 + x1) / 2; zz = z + h + 1.4; G.face(m, (x0, yy + .3, zz), (x1, yy + .3, zz), (c, yy + .3, zz + ped)); G.face('trim', (x0 - .5, yy - .4, zz), (c, yy - .4, zz + ped + .3), (c, y, zz + ped + .3), (x0 - .5, y, zz)); G.face('trim', (c, yy - .4, zz + ped + .3), (x1 + .5, yy - .4, zz), (x1 + .5, y, zz), (c, y, zz + ped + .3))
    for s, a in ((-1, x0 - .5), (1, x1 + .5)): G.face('trim', *([(a, yy - .4, zz), (c, yy - .4, zz + ped - .15), (c, yy - .4, zz + ped + .3), (a, yy - .4, zz + .35)][::-s]))
    if title: P.append(at(F.letters(title, size, M['gilt'], (0, 0, 0), font=DECO, depth=.05, bevel=.01, spacing=1.15), (c, yy - .13, z + h + .52)))
    return P


def steps(G, x0, x1, y, n, h=.16, t=.36, m='gran'): [G.box(m, (x0 - (n - k) * .15, y - (n - k) * t, 0), (x1 + (n - k) * .15, y, h * (k + 1))) for k in range(n)]


def mass_block(name, desc, hw, hd, h, st, seed, make, roofs=None, gh=None, plan=None, **cam):
    """a landmark on a half block: ground storey, storeys above, and whatever make(M, G, q, full) puts on it"""
    M, G, L = Lz(), Mass(), Mass(); s = {**BASE, 'near': 40., **st}; q = random.Random(seed); P = ground(M, G, hw, hd, gh or 5.4, s, q, plan or [['win']] * 4, L); z = (gh or 5.4) + .5
    if h > z + 1: block(G, hw, hd, z, h, random.Random(seed), True, s); block(L, hw, hd, z, h, random.Random(seed), False, {**s, 'flute': 0, 'rib': 0})
    P += make(M, G, random.Random(seed + 1), True) or []; make(M, L, random.Random(seed + 1), False); return done(P, G, M, desc, L, name, **cam)


def gt_cityhall():
    st = dict(wall='lime', pier='lime', spand='lime', bay=3.9, pw=1.4, wh=3., sill=.8, fh=4.6, pr=.5, over=.4, cols=2, rows=3, head='gothic')
    def mk(M, G, q, full):
        z = 20.; block(G, 6.4, 6.4, z, z + 9, q, full, {**BASE, **st, 'bay': 2.7, 'pw': .9, 'fh': 9, 'wh': 5.4, 'sill': 1.6, 'near': 60}); r = 6.; P = []
        for k in range(16): a, b = TAU * k / 16, TAU * (k + 1) / 16; T = [(r * math.cos(t), 1.25 * r * math.sin(t)) for t in [math.pi / 2 * i / 7 for i in range(8)]]; [G.face('cop', (u[0] * math.cos(a), u[0] * math.sin(a), z + 10 + u[1]), (u[0] * math.cos(b), u[0] * math.sin(b), z + 10 + u[1]), (v[0] * math.cos(b), v[0] * math.sin(b), z + 10 + v[1]), (v[0] * math.cos(a), v[0] * math.sin(a), z + 10 + v[1])) for u, v in zip(T, T[1:])]; full and P.append(C.poly_tube('rb', [(1.015 * u[0] * math.cos(a), 1.015 * u[0] * math.sin(a), z + 10 + u[1] * 1.015) for u in T], .09, M['cop'], closed=False, sides=5))
        spike(G, 'cop', 0, 0, z + 17.2, .9, 7)
        if not full: G.box('lime', (-13, -14.4, 1), (13, -11.5, 12.5)); return
        steps(G, -12.5, 12.5, -11.9 if False else -11.6, 6); P += portico(M, G, -12.5, 12.5, -11.6, .96, 9.2, 8, 'lime', 2.0, 3.4, .5, 'CITY  OF  GOTHAM', 1.)
        return P + [at(o, (0, 0, z + 23.4)) for o in figure(M, 'gilt', 1.5)] + [at(o, (s * 24.6, -9.6, 21.1)) for s in (-1, 1) for o in beast(M, 'soot', 1.7)]
    return mass_block('gt_cityhall', 'Gotham: City Hall', 26.6, 11.6, 20., st, 31, mk, gh=6.2, plan=[['win'], ['win'], ['wall', 'load', 'win'], ['win']], dir=(.5, -1, .2))


def figure(M, m='cop', s=1.):
    """a robed woman, blindfold, scales in one hand and a sword in the other"""
    P = [turned(M, m, [(0, 0), (.5, 0), (.46, .3), (.36, 1.1), (.27, 1.55), (.31, 1.9), (.30, 2.15), (.12, 2.33), (.10, 2.45), (0, 2.45)], (0, 0, 0), None, 24), turned(M, m, [(0, 0), (.12, .04), (.165, .17), (.15, .3), (.08, .37), (0, .38)], (0, -.01, 2.42), None, 18), turned(M, m, [(.168, 0), (.172, .03), (.168, .06)], (0, -.01, 2.60), None, 18)]
    for k in range(12): a = TAU * k / 12; P.append(pipe(M, m, [(.47 * math.cos(a), .47 * math.sin(a), .02), (.33 * math.cos(a), .33 * math.sin(a), 1.2), (.27 * math.cos(a), .27 * math.sin(a), 1.6)], .035))
    P += [C.tube('ar', [(-.28, 0, 2.18), (-.55, -.1, 2.3), (-.72, -.18, 2.7)], radius=.075, mat=M[m], res=8, bevel_res=3), C.tube('al', [(.28, 0, 2.18), (.5, -.08, 1.85), (.55, -.3, 1.6)], radius=.075, mat=M[m], res=8, bevel_res=3), box(M, m, (.07, .025, 1.7), (.55, -.34, .85), .008, 1), box(M, m, (.36, .05, .06), (.55, -.34, 1.66), .01, 1), box(M, m, (1.1, .035, .035), (-.72, -.18, 2.74), .008, 1)]
    for e in (-.52, .52): P += [pipe(M, m, [(-.72 + e, -.18, 2.74), (-.72 + e + d, -.18, 2.3)], .008) for d in (-.17, .17)] + [turned(M, m, [(0, 0), (.14, .03), (.2, .1), (.19, .1), (0, .05)], (-.72 + e, -.18, 2.2), None, 18)]
    return [at(o, (0, 0, 0), Matrix.Scale(s, 4)) for o in P]


def gt_statue():
    M, G = Lz(), Mass(); G.box('gran', (-1.6, -1.6, 0), (1.6, 1.6, .3)); G.box('gran', (-1.3, -1.3, .3), (1.3, 1.3, .55)); G.box('lime', (-1., -1., .55), (1., 1., 2.6)); G.box('trim', (-1.15, -1.15, 2.6), (1.15, 1.15, 2.85))
    return [at(o, (0, 0, 2.85), None) for o in figure(M, 'cop', 1.25)] + [at(F.letters('JUSTICE IS PATIENT', .19, M['gilt'], (0, 0, 0), font=DECO, depth=.02, bevel=.004), (0, -1.01, 1.7))] + G.out(M), 'Gotham: Justice', *KP(), {'dir': (.4, -1, .15)}


def gt_police():
    st = dict(wall='soot', pier='soot', spand='soot', bay=3.5, pw=1.15, wh=2.6, sill=.7, fh=3.9, pr=.45, over=.8, cols=2, rows=3, flute=1, k=.42)
    def mk(M, G, q, full):
        [G.box('soot', (sx * 19 - 3, -11.6, 25.4), (sx * 19 + 3, -6, 29.4)) for sx in (-1, 1)]; G.box('soot', (-5, -2, 25.4), (5, 6, 29)); G.box('trim', (-5.3, -2.3, 29), (5.3, 6.3, 29.3))
        if not full: return
        S = sides(G, 23.1, 11.6)[0]; steps(G, -5, 5, -11.6, 4); P = doorway(M, G, S, 23.1, 3., 4.6, 'trim', True, 1)
        P += [at(F.letters('GOTHAM CITY POLICE', .95, M['lit'], (0, 0, 0), font=DECO, depth=.05, bevel=.01, spacing=1.12), (0, -12.3, 6.25))] + [at(turned(M, 'nblu', [(0, 0), (.2, .02), (.26, .2), (.2, .38), (0, .42)], (0, 0, 0), None, 18), (s * 2.9, -12.4, 3.9)) for s in (-1, 1)] + [pipe(M, 'iron', [(s * 2.9, -11.7, 3.7), (s * 2.9, -12.4, 3.75), (s * 2.9, -12.4, 3.9)], .035) for s in (-1, 1)]
        # the lamp on the roof, on its trunnions, tipped to the clouds (towards the front)
        T = Matrix.Translation((0, -7.6, 28.)) @ RX(-28); lampp = [turned(M, 'iron', [(1.25, -.1), (1.3, 0), (1.3, 1.15), (1.36, 1.2), (1.36, 1.3), (1.24, 1.3), (1.2, 1.1), (.0, .75)], (0, 0, 0), RX(0), 32), turned(M, 'iron', [(0, -.75), (.5, -.72), (1.05, -.35), (1.25, -.1)], (0, 0, 0), None, 32), turned(M, 'beam', [(0, .98), (1.19, 1.05)], (0, 0, 0), None, 32)] + [turned(M, 'iron', [(1.3, z), (1.36, z + .04), (1.3, z + .08)], (0, 0, 0), None, 32) for z in (.2, .5, .8)] + [box(M, 'black', o, p, .01, 1) for o, p in (((1.1, .26, .03), (0, .02, 1.12)), ((.34, .5, .03), (0, .02, 1.12)))]
        P += [at(o, (0, 0, 0), T) for o in lampp] + [box(M, 'iron', (.14, .5, 2.), (s * 1.48, -7.6, 27.2), .02, 1) for s in (-1, 1)] + [turned(M, 'iron', [(0, 0), (1.9, 0), (1.9, .2), (1.5, .3), (1.5, .55), (0, .55)], (0, -7.6, 25.5), None, 30)] + [at(o, (s * 22, -10.9, 26.5)) for s in (-1, 1) for o in beast(M, 'soot', 1.6)]
        return P + [pipe(M, 'iron', [(9 + k * 1.5, 3, 25.4), (9 + k * 1.5, 3, 34 + k * 2)], .05) for k in range(3)]
    return mass_block('gt_police', 'Gotham: police headquarters', 23.1, 11.6, 25.4, st, 37, mk, gh=5.8, plan=[['win', 'win', 'win', 'win', 'win', ('wall', 3), 'win', 'win', 'win', 'win', 'win'], ['win'], ['load', 'wall', 'load', 'win'], ['win']], dir=(.5, -1, .25))


def gt_wayne():
    """the tallest thing in the city: granite and bronze, 140 m, a W-shouldered crown with a lit lantern"""
    st = dict(wall='gran', pier='gran', spand='cop', bay=2.9, pw=.9, wh=2.7, sill=.5, fh=3.8, pr=.6, over=1.8, trim='soot', cols=2, rows=3, rib=1, flute=1, k=.3, near=34.)
    def mk(M, G, q, full):
        z = 34.; P = []
        for hw, hd, t in ((17, 10.4, 78), (11.5, 8.6, 112), (6.8, 6.8, 132)):
            block(G, hw, hd, z, t, q, full, {**BASE, **st}); z = t
            for sx in (-1, 1):
                for sy in (-1, 1): spike(G, 'cop', sx * (hw - .6), sy * (hd - .6), t, .7, 9)
        G.box('lit', (-4., -4., 132), (4., 4., 139)); [G.box('cop', (x - .3, y - .3, 132), (x + .3, y + .3, 141)) for x in (-4.1, -1.4, 1.4, 4.1) for y in (-4.1, 4.1)]; [G.box('cop', (x - .3, y - .3, 132), (x + .3, y + .3, 141)) for y in (-1.4, 1.4) for x in (-4.1, 4.1)]; G.box('cop', (-4.6, -4.6, 140), (4.6, 4.6, 141)); hip(G, 'cop', 4., 4., 141, 9, .05, over=0); spike(G, 'iron', 0, 0, 149, .25, 16)
        if not full: return
        steps(G, -6, 6, -11.6, 3); P += doorway(M, G, sides(G, 24.6, 11.6)[0], 24.6, 4.2, 6.2, 'cop', True, 1); P += [at(F.letters('WAYNE', 1.5, M['lit'], (0, 0, 0), font=DECO, depth=.08, bevel=.015, spacing=1.4), (0, -12.55, 7.4))]
        return P + corners(M, 17, 10.4, 79, 'gran', 2.4) + corners(M, 24.6, 11.6, 35.1, 'gran', 2.2)
    return mass_block('gt_wayne', 'Gotham: Wayne Tower', 24.6, 11.6, 34., st, 41, mk, gh=7.6, plan=[['win'] * 7 + [('wall', 3)] + ['win'] * 7, ['win'], ['load', 'win', 'wall'], ['win']], dir=(.6, -1, .15), zoom=.95)


def gt_clock():
    st = dict(wall='lime', pier='lime', spand='soot', bay=3.5, pw=1.2, wh=2.8, sill=.7, fh=4., pr=.5, over=.8, head='gothic', cols=2, rows=3, flute=1)
    def mk(M, G, q, full):
        P = []; H_ = 62.; block(G, 7.2, 7.2, 22, H_, q, full, {**BASE, **st, 'bay': 4.4, 'pw': 1.9, 'pr': .8, 'fh': 5, 'wh': 3.4, 'near': 30}, 0, -1.0); G.box('trim', (-7.9, -8.9, H_), (7.9, 6.9, H_ + 1.)); G.box('lime', (-7.3, -8.3, H_ + 1), (7.3, 6.3, H_ + 15)); G.box('trim', (-8., -9., H_ + 15), (8., 7., H_ + 16.2)); hip(G, 'slate', 6.9, 6.9, H_ + 16.2, 21, .1, 0, -1, 0); spike(G, 'gilt', 0, -1, H_ + 37, .5, 8)
        for sx in (-1, 1):
            for sy in (-1, 1): spike(G, 'trim', sx * 7.2, -1 + sy * 7.2, H_ + 16, .8, 11)
        for k in range(4):
            T = Matrix.Translation((0, -1, H_ + 8)) @ RZ(90 * k) @ Matrix.Translation((0, -7.34, 0)); R = 5.4
            if not full: a = [TAU * i / 20 for i in range(20)]; G.face('face', *[tuple(T @ Vector((R * math.cos(t), -.05, R * math.sin(t)))) for t in a]); [G.face('black', *[tuple(T @ Vector(p)) for p in pts]) for pts in ([(-.16, -.1, -.6), (.16, -.1, -.6), (.1, -.1, 4.4), (-.1, -.1, 4.4)], [(-.6, -.1, -.2), (-.6, -.1, .2), (3, -.1, 1.9), (3.1, -.1, 1.6)])]; continue
            D = [turned(M, 'face', [(0, .02), (R, .02), (R, 0)], (0, 0, 0), RX(90), 48), C.poly_tube('rm', [(R * math.cos(t), -.12, R * math.sin(t)) for t in [TAU * i / 48 for i in range(48)]], .32, M['gilt'], closed=True, sides=8), C.poly_tube('r2', [(R * .72 * math.cos(t), -.1, R * .72 * math.sin(t)) for t in [TAU * i / 48 for i in range(48)]], .05, M['black'], closed=True, sides=5)]
            for i in range(60): a = TAU * i / 60; r0, r1, w = (R * .74, R * .93, .16) if i % 5 == 0 else (R * .88, R * .93, .05); D.append(at(box(M, 'black', (w, .05, r1 - r0), (0, 0, (r0 + r1) / 2), 0, 1), (0, -.1, 0), RY(math.degrees(a))))
            for a, l, w in ((-58, R * .55, .34), (0, R * .84, .22)): D.append(at(C.loft('hd', [[(-w * .5, y, -.9), (w * .5, y, -.9), (w, y, l * .55), (0, y, l), (-w, y, l * .55)] for y in (-.03, .03)], M['black'], cap_start=True, cap_end=True, smooth=False), (0, -.2, 0), RY(a)))
            D.append(turned(M, 'gilt', [(0, 0), (.4, 0), (.3, .2), (0, .26)], (0, -.18, 0), RX(90), 18)); P += [at(o, (0, 0, 0), T) for o in D]
        if not full: return
        S = sides(G, 24.6, 11.6)[0]; steps(G, -3.4, 3.4, -11.6, 3); P += doorway(M, G, S, 24.6, 3., 5., 'trim', True, 1); P.append(at(F.letters('THE MERIDIAN', .95, M['gilt'], (0, 0, 0), font=DECO, depth=.05, bevel=.01, spacing=1.2), (0, -12.3, 6.4)))
        for k in range(4): T = Matrix.Translation((0, -1, H_ + 1.2)) @ RZ(90 * k + 45) @ Matrix.Translation((0, -10.4, 0)); P += [at(o, (0, 0, 0), T) for o in beast(M, 'soot', 2.1)]
        return P + [at(o, (s * 23.8, -10.8, 23.1)) for s in (-1, 1) for o in beast(M, 'soot', 1.6)]
    return mass_block('gt_clock', 'Gotham: the Meridian Clock', 24.6, 11.6, 22., st, 43, mk, gh=6., plan=[['win'] * 6 + [('wall', 2)] + ['win'] * 6, ['win'], ['load', 'wall'], ['win']], dir=(.6, -1, .15))


def marquee(M, G, w, y, z, d, title, lines, neon='namb'):
    """a theatre's sign out over the pavement: bulbs round its edge, letters on three sides"""
    P = [box(M, 'gran', (w, d, 1.7), (0, y - d / 2, z + .85), .06, 2), box(M, 'lit', (w - .5, .05, 1.15), (0, y - d - .01, z + .8), .01, 1)] + [at(box(M, 'lit', (d - .4, .05, 1.15), (0, 0, 0), .01, 1), (s * (w / 2 + .01), y - d / 2, z + .8), RZ(90 * s)) for s in (-1, 1)] + [box(M, 'lamp', (w - .8, d - .6, .03), (0, y - d / 2, z - .02), .005, 1)]
    for i, l in enumerate(lines): P.append(at(F.letters(l, .42, M['black'], (0, 0, 0), font=DECO, depth=.02, bevel=.008), (0, y - d - .05, z + 1.1 - .5 * i)))
    V = []; n = int(w / .28); V += [(-w / 2 + (k + .5) * w / n, y - d - .06, zz) for k in range(n) for zz in (z + .1, z + 1.6)]; m = int(d / .28); V += [(s * (w / 2 + .06), y - (k + .5) * d / m, zz) for k in range(m) for zz in (z + .1, z + 1.6) for s in (-1, 1)]; a = []; 
    for x, yy, zz in V: G.box('lamp', (x - .045, yy - .045, zz - .045), (x + .045, yy + .045, zz + .045))
    P += [pipe(M, 'iron', [(s * w * .4, y, z + 5.2), (s * w * .4, y - d * .8, z + 1.7)], .04) for s in (-1, 1)]; P.append(at(F.letters(title, 1.5, M[neon], (0, 0, 0), font=DECO, depth=.08, bevel=.025, spacing=1.15), (0, y - d + .3, z + 2.55))); return P


def gt_orpheum():
    st = dict(wall='brickd', pier='sand', spand='brickd', bay=3.8, pw=1.0, wh=2.4, sill=.8, fh=4.2, pr=.35, over=.3, jamb=.3, k=.1, cols=2, rows=3)
    def mk(M, G, q, full):
        G.box('sand', (-9.5, -12.1, 6), (9.5, -11.4, 22)); [G.box('sand', (-9.5 + k * 1.6, -12.1, 22 + k * 1.3), (9.5 - k * 1.6, -11.3, 23.3 + k * 1.3)) for k in range(5)]; spike(G, 'gilt', 0, -11.7, 28.5, .5, 5); S = Side(G, (-9.5, -12.12), (1, 0), 19)
        for k in range(5): c = 1.9 + k * 3.8; S.bar('trim', c - 1.5, c - 1.2, 11, 20, 0, .3); S.bar('trim', c + 1.2, c + 1.5, 11, 20, 0, .3); window(S, c - 1.2, c + 1.2, 11.5, 19.6, _Fix('rosea' if k % 2 else 'rose'), False, 'gothic', wall='sand')
        if not full: G.box('lit', (-7, -15.6, 4.4), (7, -11.6, 6.)); return
        P = marquee(M, G, 15., -11.7, 4.3, 3.6, 'ORPHEUM', ['TONIGHT', 'THE MASK OF MIDNIGHT']); P += blade(M, Side(G, (-26.6, -11.6), (1, 0), 53.2), 15.2, 9, 'ORPHEUM', 'nred', 1.5, .5)
        for x in (-5.4, -1.8, 1.8, 5.4): G.box('lit', (x - 1.4, -11.72, .15), (x + 1.4, -11.69, 3.3)); [G.box('gilt', (x + e - .06, -11.86, .1), (x + e + .06, -11.7, 3.4)) for e in (-1.4, 0, 1.4)]; [G.box('gilt', (x + e - .02, -11.92, 1.), (x + e + .02, -11.86, 1.6)) for e in (-.2, .2)]
        P += [box(M, 'tank', (1.5, 1.2, 2.5), (0, -13.6, 1.25), .06, 2), box(M, 'lit', (1.1, .04, .9), (0, -14.22, 1.75), .01, 1), box(M, 'gilt', (1.7, 1.4, .1), (0, -13.6, 2.52), .02, 2)] + [at(o, (s * 9.4, -11.6, 23.)) for s in (-1, 1) for o in beast(M, 'sand', 1.5)]
        for x in (-9.6, 9.6): P += [box(M, 'gilt', (1.5, .1, 2.2), (x, -11.76, 1.9), .02, 2), box(M, 'cloth', (1.3, .06, 2.0), (x, -11.82, 1.9), .005, 1), at(F.letters('MIDNIGHT', .22, M['paper'], (0, 0, 0), font=DECO, depth=.005, bevel=0), (x, -11.86, 2.4))]
        return P
    return mass_block('gt_orpheum', 'Gotham: the Orpheum', 26.6, 11.6, 19., st, 47, mk, gh=5.6, plan=[[('TICKETS', 2), 'wall', ('wall', 7), 'wall', ('awn:LATE SUPPER', 2)], ['wall'], ['load', 'wall', 'load', 'wall'], ['wall', 'load']], dir=(.45, -1, .2))


def gt_cage():
    """the Gilded Cage: black stone, gold bars, a birdcage dome on the roof"""
    st = dict(wall='gran', pier='gran', spand='gran', bay=3.8, pw=1.1, wh=2.5, sill=.8, fh=4.2, pr=.4, over=.5, k=.55, cols=2, rows=3, flute=1, trim='soot')
    def mk(M, G, q, full):
        z = 15.; R, H_ = 7.5, 10.5; T = [(R * math.cos(t) ** .75 if t < 1.57 else 0, H_ * math.sin(t)) for t in [math.pi / 2 * i / 9 for i in range(10)]]; P = []; G.box('lit', (-4.6, -4.6, z), (4.6, 4.6, z + 4)); G.box('gran', (-5, -5, z + 4), (5, 5, z + 4.3))
        for k in range(24): a = TAU * k / 24; pts = [(r * math.cos(a), r * math.sin(a), z + zz) for r, zz in T]; P.append(C.poly_tube('br', pts, .07 if full else .16, M['gilt'], closed=False, sides=5)) if full else [G.face('gilt', u, v, (v[0] * .97, v[1] * .97, v[2] + .1), (u[0] * .97, u[1] * .97, u[2] + .1)) for u, v in zip(pts, pts[1:])]
        if not full: return
        P += [C.poly_tube('hr', [(r * math.cos(t), r * math.sin(t), z + zz) for t in [TAU * i / 48 for i in range(48)]], .1, M['gilt'], closed=True, sides=6) for r, zz in (T[0], T[3], T[6])] + [turned(M, 'gilt', [(0, 0), (.9, 0), (.7, .5), (.25, .7), (.2, 1.6), (.45, 1.9), (.2, 2.3), (0, 2.5)], (0, 0, z + H_ - .1), None, 18), C.poly_tube('lp', [(.8 * math.cos(t), 0, z + H_ + 3 + .8 * math.sin(t)) for t in [TAU * i / 20 for i in range(20)]], .12, M['gilt'], closed=True, sides=7)]
        S = sides(G, 26.6, 11.6)[0]; P += [box(M, 'gilt', (9., 3.2, .22), (0, -13.3, 4.2), .06, 2), box(M, 'lamp', (8.4, 2.8, .03), (0, -13.3, 4.07), .005, 1)] + [turned(M, 'gilt', [(.12, 0), (.12, .1), (.05, .16), (.05, 4.), (.1, 4.1)], (s * 4.2, -14.6, 0), None, 12) for s in (-1, 1)] + [at(F.letters('The Gilded Cage', 1.35, M['namb'], (0, 0, 0), font=SCRIPT, depth=.07, bevel=.03), (0, -14.0, 5.35))]
        G.box('cloth', (-1.3, -16.2, .0), (1.3, -11.6, .03)); P += doorway(M, G, S, 26.6, 3., 3.7, 'gilt', False, 1); P += [turned(M, 'gilt', [(0, 0), (.18, 0), (.04, .06), (.03, .9), (.06, .95), (0, 1.02)], (s * 1.6, -12.4 - k * 1.2, 0), None, 12) for s in (-1, 1) for k in range(3)] + [C.tube('rp', [(s * 1.6, -12.4 - k * 1.2, .9), (s * 1.6, -13. - k * 1.2, .68), (s * 1.6, -13.6 - k * 1.2, .9)], radius=.025, mat=M['cloth'], res=8, bevel_res=2) for s in (-1, 1) for k in range(2)]
        for x in [-22 + k * 3.8 for k in range(4)] + [10.6 + k * 3.8 for k in range(4)]: P += [pipe(M, 'gilt', [(x + e, -12.05, 1.), (x + e, -12.05, 4.2)], .025) for e in (-.9, -.45, 0, .45, .9)]
        return P + [at(o, (s * 25.6, -10.8, 16.1)) for s in (-1, 1) for o in beast(M, 'gran', 1.5)]
    return mass_block('gt_cage', 'Gotham: the Gilded Cage', 26.6, 11.6, 15., st, 53, mk, gh=5.4, plan=[['win'] * 5 + [('wall', 3)] + ['win'] * 5, ['win', 'wall'], ['load', 'wall', 'wall', 'load'], ['wall']], dir=(.45, -1, .25))


def leaves(M, m, pts, seed=1, s=.5):
    q = random.Random(seed); V, Fc = [], []
    for x, y, z in pts:
        for _ in range(5): a = q.random() * TAU; b = q.uniform(-.7, .9); d = Vector((math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b))); l = s * q.uniform(.6, 1.3); u = d.cross(Vector((0, 0, 1))).normalized() * l * .28; o = Vector((x, y, z)); k = len(V); V += [o, o + d * l * .5 + u, o + d * l + Vector((0, 0, -.15 * l)), o + d * l * .5 - u]; Fc += [(k, k + 1, k + 2, k + 3), (k + 3, k + 2, k + 1, k)]
    return C.mesh_obj('lv', V, Fc, M[m])


def gt_glass():
    """the Vane Conservatory: an iron and glass palm house gone wild from inside"""
    M, G, L = Lz(), Mass(), Mass(); P = []; q = random.Random(5); W, D = 23., 11.4
    for g in (G, L): [S.bar('soot', 0, S.L, 0, 1.3, -.4, 0) or S.bar('trim', -.05, S.L + .05, 1.3, 1.5, -.45, .1) for S in sides(g, W, D)]
    def vault(x0, x1, hw, z0, h, n):
        prof = [(-hw, z0)] + [(-hw * math.cos(t), z0 + 3.2 + h * math.sin(t)) for t in [math.pi * i / 14 for i in range(15)]] + [(hw, z0)]
        P.append(C.loft('gl', [[(x, y, z) for y, z in prof] for x in (x0, x1)], M['glass'], closed=False)); L.q.setdefault('dim', []); [L.face('glass', (x0, a[0], a[1]), (x1, a[0], a[1]), (x1, b[0], b[1]), (x0, b[0], b[1])) for a, b in zip(prof, prof[1:])]
        for k in range(n + 1): x = x0 + (x1 - x0) * k / n; P.append(C.poly_tube('rb', [(x, y, z) for y, z in prof], .075 if k % 3 == 0 else .035, M['cop'], closed=False, sides=5)); k % 3 == 0 and [L.face('cop', (x - .1, *a), (x + .1, *a), (x + .1, *b), (x - .1, *b)) for a, b in zip(prof, prof[1:])]
        for y, z in prof[1:-1:2]: P.append(pipe(M, 'cop', [(x0, y, z), (x1, y, z)], .035))
        for x, s in ((x0, -1), (x1, 1)): pts = [(x, y, z) for y, z in prof]; P.append(C.mesh_obj('en', pts, [tuple(range(len(pts)))[::s]], M['glass'])); [P.append(pipe(M, 'cop', [(x, y, z0), (x, y, z)], .03)) for y, z in prof[1:-1]]
    vault(-22.6, -7, 8.6, 1.5, 6.2, 12); vault(7, 22.6, 8.6, 1.5, 6.2, 12)
    r = 8.4; prof = [(r, 1.5), (r, 9)] + [(r * math.cos(t), 9 + 9.5 * math.sin(t)) for t in [math.pi / 2 * i / 9 for i in range(1, 9)]] + [(1.2, 18.6)]
    P.append(C.loft('dm', [[(a * math.cos(t), a * math.sin(t), z) for t in [TAU * i / 32 for i in range(32)]] for a, z in prof], M['glass'])); [L.face('glass', *[(a * math.cos(t), a * math.sin(t), z) for (a, z), t in ((u, t0), (u, t1), (v, t1), (v, t0))]) for u, v in zip(prof, prof[1:]) for t0, t1 in [(TAU * i / 16, TAU * (i + 1) / 16) for i in range(16)]]
    for k in range(32): t = TAU * k / 32; P.append(C.poly_tube('dr', [(a * math.cos(t), a * math.sin(t), z) for a, z in prof], .07 if k % 4 == 0 else .03, M['cop'], closed=False, sides=5))
    P += [C.poly_tube('dh', [(a * math.cos(t), a * math.sin(t), z) for t in [TAU * i / 32 for i in range(32)]], .06, M['cop'], closed=True, sides=5) for a, z in prof[::2]]; P += [turned(M, 'cop', [(1.3, 0), (1.3, 1.5), (1.6, 1.7), (.9, 2.8), (.2, 3.6), (.1, 5.6), (0, 5.8)], (0, 0, 18.6), None, 20)]; spike(L, 'cop', 0, 0, 18.6, 1., 6)
    S = Side(G, (-W, -D), (1, 0), 2 * W); G.box('soot', (-3.4, -11.6, 0), (3.4, -7.8, 6)); P += doorway(M, G, S, W, 2.6, 4.4, 'trim', True, 2); P.append(at(F.letters('VANE  CONSERVATORY', .62, M['gilt'], (0, 0, 0), font=DECO, depth=.04, bevel=.008, spacing=1.15), (0, -12.05, 5.5))); G.box('trim', (-3.7, -11.9, 6), (3.7, -7.6, 6.3))
    # what is growing: trunks that push up to the ribs, creepers out through the broken panes and down the walls
    for k in range(14):
        x = q.choice([-1, 1]) * q.uniform(1, 21) if k > 3 else q.uniform(-5, 5); y = q.uniform(-6, 6); h = q.uniform(5, 9) if abs(x) > 7 else q.uniform(10, 16); a = q.random() * TAU; pts = [(x + math.sin(t * 3 + a) * .7 * t, y + math.cos(t * 2.6 + a) * .7 * t, 1.2 + h * t) for t in [i / 7 for i in range(8)]]; P.append(C.tube('tk', pts, radius=.16, mat=M['tank'], res=4, bevel_res=2)); P.append(leaves(M, q.choice(['leaf', 'leafd']), [(pts[-1][0] + q.gauss(0, 1.1), pts[-1][1] + q.gauss(0, 1.1), pts[-1][2] - abs(q.gauss(0, 1.1))) for _ in range(38)], k, 1.0))
    for k in range(16):
        s = q.choice([-1, 1]); x = q.uniform(-21, 21); y = -8.6 if k % 3 else 8.6; f = -1 if y < 0 else 1; pts = [(x + math.sin(j * .9 + k) * .5 + j * .14 * s, y + f * (.15 + .32 * j * (j < 6) + (1.9 if j >= 6 else 0)), 7.4 - j * .85) for j in range(9)]; P.append(C.tube('vn', pts, radius=.06, mat=M['leafd'], res=4, bevel_res=2)); P.append(leaves(M, 'leaf', [(p[0] + q.gauss(0, .2), p[1] + f * .1, p[2] + q.gauss(0, .3)) for p in pts for _ in range(4)], 40 + k, .42)); P.append(leaves(M, 'bloom', [p for p in pts[2::3]], 90 + k, .3))
    return done(P, G, M, 'Gotham: the conservatory', L, 'gt_glass', dir=(.4, -1, .35))


def vat(M, G, L, x, y, r, h, m='tin', liquid=True):
    P = [turned(M, m, [(r, 0), (r, h)], (x, y, 1.2), None, 32), turned(M, 'rust', [(r + .05, h), (r + .12, h + .08), (r - .1, h + .08)], (x, y, 1.2), None, 32)] + [turned(M, 'rust', [(r + .01, z), (r + .07, z + .05), (r + .01, z + .1)], (x, y, 1.2), None, 32) for z in [h * k / 5 for k in range(5)]]
    if liquid: P.append(turned(M, 'toxic', [(0, h - .5), (r - .05, h - .5)], (x, y, 1.2), None, 28))
    for k in range(8): a = TAU * k / 8; G.box('iron', (x + r * .85 * math.cos(a) - .14, y + r * .85 * math.sin(a) - .14, 0), (x + r * .85 * math.cos(a) + .14, y + r * .85 * math.sin(a) + .14, 1.25))
    n = 12; [L.face(m, *[(x + r * math.cos(t), y + r * math.sin(t), z) for t, z in ((a, 0), (b, 0), (b, h + 1.2), (a, h + 1.2))]) for a, b in [(TAU * i / n, TAU * (i + 1) / n) for i in range(n)]]; L.face('toxic' if liquid else m, *[(x + r * math.cos(TAU * i / n), y + r * math.sin(TAU * i / n), h + .9) for i in range(n)]); return P


def catwalk(M, G, a, b, z, w=1.3):
    """a grating with rails between two points along x or y"""
    (x0, y0), (x1, y1) = a, b; L_ = math.hypot(x1 - x0, y1 - y0); u = Vector(((x1 - x0) / L_, (y1 - y0) / L_, 0)); n = Vector((-u.y, u.x, 0)); P = []; k = int(L_ / .22)
    for i in range(k): c = Vector((x0, y0, z)) + u * (i + .5) * L_ / k; P_ = [c - u * .05 - n * w / 2, c + u * .05 - n * w / 2, c + u * .05 + n * w / 2, c - u * .05 + n * w / 2]; G.face('iron', *[tuple(p) for p in P_]); G.face('iron', *[tuple(p) for p in P_[::-1]])
    for s in (-1, 1):
        o = n * s * w / 2; P += [pipe(M, 'iron', [tuple(Vector((x0, y0, z + h)) + o), tuple(Vector((x1, y1, z + h)) + o)], r) for h, r in ((0, .06), (.55, .022), (1.05, .028))]; m = max(1, int(L_ / 1.6)); P += [pipe(M, 'iron', [tuple(Vector((x0, y0, z)) + u * L_ * i / m + o), tuple(Vector((x0, y0, z + 1.05)) + u * L_ * i / m + o)], .022) for i in range(m + 1)]
    return P


def gt_chem():
    """Halloran Chemical: the process house over its vats, stacks, pipes everywhere"""
    M, G, L = Lz(), Mass(), Mass(); P = []; st = {**BASE, 'wall': 'brickd', 'pier': 'brick', 'spand': 'brickd', 'trim': 'trim', 'bay': 4.4, 'pw': 1.1, 'fh': 5.2, 'wh': 3.4, 'sill': 1., 'cols': 4, 'rows': 5, 'pr': .35, 'over': .3, 'k': .5, 'near': 60}
    for g, full in ((G, True), (L, False)):
        block(g, 28.4, 10., 0.1, 16, random.Random(2), full, st, 0, 14.4 if False else 14.); block(g, 9., 9., .1, 26, random.Random(3), full, st, -19.4, -14.6); gable(g, 'tin', -8, 28.4, 4.2, 23.8, 17, 5) if False else None
        for i in range(4): x0 = -26 + i * 13; g.face('slate', (x0, 4.4, 17), (x0 + 13, 4.4, 20.6), (x0 + 13, 23.6, 20.6), (x0, 23.6, 17)); g.face('lit', (x0 + 13, 4.4, 17), (x0 + 13, 23.6, 17), (x0 + 13, 23.6, 20.6), (x0 + 13, 4.4, 20.6)); tri_wall(g, 'brickd', x0, x0 + 26, 4.4, 17, 0); g.face('brickd', (x0, 4.4, 17), (x0 + 13, 4.4, 17), (x0 + 13, 4.4, 20.6))
        for x, y, h in ((-12, 20, 46), (4, 20, 54), (20, 20, 46)):
            if full: P += [turned(M, 'brickd', [(2.1, 0), (1.5, h - 3), (1.75, h - 2.4), (1.75, h), (1.2, h), (1.1, h - 6)], (x, y, 16), None, 24)] + [turned(M, 'iron', [(1.95 - .45 * k / 6, h * k / 7 + 3), (2.02 - .45 * k / 6, h * k / 7 + 3.1), (1.95 - .45 * k / 6, h * k / 7 + 3.2)], (x, y, 16), None, 24) for k in range(6)] + [at(turned(M, 'redl', [(0, 0), (.16, 0), (.12, .26), (0, .3)], (0, 0, 0), None, 10), (x, y - 1.75, 16 + h))]
            else: hip(g, 'brickd', 2., 2., 16, h, .75, x, y, 0)
    for x, y, r, h in ((-4.6, -4.6, 3.6, 4.4), (4.8, -4.6, 3.6, 4.4), (14.2, -4.6, 3.6, 4.4), (-4.6, -15.4, 3.6, 4.4), (4.8, -15.4, 3.6, 4.4), (14.2, -15.4, 3.6, 4.4)): P += vat(M, G, L, x, y, r, h)
    P += catwalk(M, G, (-9.6, -10), (18.6, -10), 6.6, 1.6) + catwalk(M, G, (9.5, -10), (9.5, 4), 6.6, 1.3) + catwalk(M, G, (0, -10), (0, 4), 6.6, 1.3)
    for x in (-9, 0, 9.5, 18): G.box('iron', (x - .1, -10.1, 0), (x + .1, -9.9, 6.6))
    for k, (r, m, z) in enumerate(((.34, 'rust', 9.4), (.22, 'cop', 10.2), (.28, 'tin', 11.1), (.16, 'rust', 8.6))): P += [C.poly_tube('pp', [(-10.2, -14 + k, z), (22 + k, -14 + k, z), (22 + k, 4.2, z)], r, M[m], closed=False, sides=12)] + [turned(M, 'iron', [(r, -.08), (r + .1, -.08), (r + .1, .08), (r, .08)], (x, -14 + k, z), RY(90), 14) for x in (-6, 3, 12, 19)]
    for x in (-8, 2, 12, 22.5): G.box('rust', (x - .16, -14.9, 0), (x + .16, -14.6, 11.8)); G.box('rust', (x - .16, -10.4, 6.6), (x + .16, -10.1, 11.8)); G.box('rust', (x - .12, -14.9, 8.1), (x + .12, -10.1, 8.3)); G.box('rust', (x - .12, -14.9, 11.6), (x + .12, -10.1, 11.8))
    P += [at(F.letters('HALLORAN', 2.1, M['ngrn'], (0, 0, 0), font=DECO, depth=.12, bevel=.03, spacing=1.2), (-19.4, -23.9, 21.4)), at(F.letters('CHEMICAL', 1.5, M['ngrn'], (0, 0, 0), font=DECO, depth=.1, bevel=.03, spacing=1.2), (-19.4, -23.9, 19.2))]
    for x in [20 + k * 1.1 for k in range(7)]: P.append(turned(M, 'toxic' if int(x * 3) % 4 == 0 else 'rust', [(0, 0), (.29, 0), (.3, .3), (.29, .6), (.3, .88), (0, .88)], (x, -20.5 + (int(x * 7) % 3) * .7, 0), None, 18))
    for x0, y0, x1, y1 in ((-10, -24, 28.4, -24), (28.4, -24, 28.4, 4)):                                  # the wall round the yard, wire on top
        P.append(box(M, 'soot', (abs(x1 - x0) or .3, abs(y1 - y0) or .3, 2.6), ((x0 + x1) / 2, (y0 + y1) / 2, 1.3), .02, 1)) if y0 != y1 else [P.append(box(M, 'soot', (b - a, .3, 2.6), ((a + b) / 2, y0, 1.3), .02, 1)) for a, b in ((-10, 1), (9, 28.4))]
    return done(P, G, M, 'Gotham: Halloran Chemical', L, 'gt_chem', dir=(.6, -1, .5))


def gt_vats():
    """the tank farm: spheres, columns, a flare"""
    M, G, L = Lz(), Mass(), Mass(); P = []
    for x, y in ((-20, -8), (-20, 9), (-4, 9)):
        r = 6.; P += [C.lathe('sp', [(r * math.sin(t), -r * math.cos(t)) for t in [math.pi * i / 16 for i in range(17)]], segs=32, mat=M['tin'], cap=False)]; P[-1] = at(P[-1], (x, y, 8.2)); P += [C.poly_tube('eq', [(x + (r + .1) * math.cos(t), y + (r + .1) * math.sin(t), 8.2) for t in [TAU * i / 36 for i in range(36)]], .16, M['rust'], closed=True, sides=6)]
        for k in range(8): a = TAU * k / 8; P.append(pipe(M, 'rust', [(x + r * .98 * math.cos(a), y + r * .98 * math.sin(a), 0), (x + r * .98 * math.cos(a), y + r * .98 * math.sin(a), 8.4)], .2)); b = TAU * (k + 1) / 8; P.append(pipe(M, 'rust', [(x + r * .98 * math.cos(a), y + r * .98 * math.sin(a), 1), (x + r * .98 * math.cos(b), y + r * .98 * math.sin(b), 6)], .05))
        for i in range(12):
            for j in range(6): t0, t1, p0, p1 = TAU * i / 12, TAU * (i + 1) / 12, math.pi * j / 6, math.pi * (j + 1) / 6; L.face('tin', *[(x + r * math.sin(p) * math.cos(t), y + r * math.sin(p) * math.sin(t), 8.2 - r * math.cos(p)) for t, p in ((t0, p0), (t1, p0), (t1, p1), (t0, p1))])
        L.box('rust', (x - 4, y - 4, 0), (x + 4, y + 4, 3.4))
    for x, h, r in ((8, 26, 1.5), (13, 31, 1.7), (18.4, 22, 1.4)):
        P += [turned(M, 'tin', [(r, 0), (r, h), (r * .7, h + 1), (.3, h + 1.5), (.3, h + 3), (0, h + 3)], (x, 14, 0), None, 24)]; L.box('tin', (x - r, 14 - r, 0), (x + r, 14 + r, h))
        for z in range(5, h, 6): P += [turned(M, 'iron', [(r, 0), (r + 1.1, 0), (r + 1.1, .08), (r, .08)], (x, 14, z), None, 24), C.poly_tube('rl', [(x + (r + 1.1) * math.cos(t), 14 + (r + 1.1) * math.sin(t), z + 1.05) for t in [TAU * i / 24 for i in range(24)]], .025, M['iron'], closed=True, sides=5)] + [pipe(M, 'iron', [(x + (r + 1.1) * math.cos(t), 14 + (r + 1.1) * math.sin(t), z), (x + (r + 1.1) * math.cos(t), 14 + (r + 1.1) * math.sin(t), z + 1.05)], .02) for t in [TAU * i / 8 for i in range(8)]]
        P += [pipe(M, 'iron', [(x + e, 14 - r - .25, 0), (x + e, 14 - r - .25, h)], .02) for e in (-.22, .22)] + [pipe(M, 'iron', [(x - .22, 14 - r - .25, .4 + k * .5), (x + .22, 14 - r - .25, .4 + k * .5)], .014) for k in range(int(h * 2) - 2)]
    P += vat(M, G, L, 10, -10, 5.4, 6) + vat(M, G, L, 22, -10, 5.4, 6) + truss(M, (25.4, 6, 0), (25.4, 6, 30), .5, 22) + [turned(M, 'iron', [(.3, 0), (.3, 30), (.5, 30.5), (.5, 32), (.3, 32)], (25.4, 6, 0), None, 14), turned(M, 'rosea', [(0, 0), (.35, .3), (.5, 1.1), (.28, 2.3), (.05, 3.6), (0, 3.7)], (25.4, 6, 31.8), None, 12)]
    P += [C.poly_tube('pp', [(-20, -2, 2 + k * .5), (-9 + k, -2, 2 + k * .5), (-9 + k, 0, 2 + k * .5), (20, 0 + k * .4, 2 + k * .5), (20, 13, 2 + k * .5)], .2 - .03 * k, M[m], closed=False, sides=10) for k, m in enumerate(('rust', 'cop', 'tin'))] + catwalk(M, G, (4.6, -10), (27.4, -10), 7.6, 1.2)
    return done(P, G, M, 'Gotham: the tank farm', L, 'gt_vats', dir=(.5, -1, .4))


def gt_icehouse():
    """the Northgate Ice House: white tile gone grey, frost creeping out round the doors"""
    M, G, L = Lz(), Mass(), Mass(); P = []; hw, hd, h = 23.8, 11.8, 12.
    for g, full in ((G, True), (L, False)):
        for k, S in enumerate(sides(g, hw, hd)):
            n = 6 if k % 2 == 0 else 3; w = S.L / n; hs = [(i * w + w / 2 - 1.9, i * w + w / 2 + 1.9, .05, 4.) for i in range(n) if k == 0 and i % 2 == 0]; wall_with(S, 'lime', hs, 0, h); S.bar('trim', 0, S.L, h, h + .6, -.3, .3); S.bar('roseb', 0, S.L, 8.4, 8.9, 0, .06)
            for i in range(n + 1): c = min(max(i * w, .5), S.L - .5); S.bar('trim', c - .5, c + .5, 0, h, 0, .35, 'flr')
            for i in range(n):
                c = i * w + w / 2
                if k == 0 and i % 2 == 0: S.quad('ice', c - 1.9, c + 1.9, .05, 4., -.35); [S.bar('iron', c - 1.9, c + 1.9, z, z + .16, -.35, -.25) for z in (.6, 2., 3.4)]; S.bar('iron', c + 1.2, c + 1.5, 1.6, 2.3, -.35, -.15)
                else: window(S, c - 1.6, c + 1.6, 5.6, 7.8, _Fix('cool' if i % 2 else 'dark'), full, 'flat', wall='lime', cols=4, rows=2)
        g.box('tar', (-hw, -hd, h), (hw, hd, h + .1)); [g.box('tin', (x - 2.4, 0, h), (x + 2.4, 6, h + 3.4)) for x in (-15, 0, 15)]
    q = random.Random(3)
    for x in (-15, 0, 15): P += [turned(M, 'iron', [(1.5, 0), (1.6, .1), (1.6, .5), (1.4, .5), (1.4, .1)], (x + e, 3, h + 3.4), None, 24) for e in (-.0,)] + [at(box(M, 'iron', (1.3, .24, .04), (.65, 0, 0), .01, 1), (x, 3, h + 3.65), RZ(a) @ RX(18)) for a in range(0, 360, 60)]
    for c in (-19.83, -3.97, 11.9):                                       # icicles on the lintels and rime on the ground
        P += [at(turned(M, 'ice', [(.05 + q.random() * .05, 0), (.03, -.3), (0, -.5 - q.random() * .7)], (0, 0, 0), None, 7), (c + 1.97 - 2 + q.uniform(-1.9, 1.9) + 2 - 1.97 + 0, -hd - .1, 4.1)) for _ in range(26)]; P += [turned(M, 'ice', [(0, .03), (r_ * .8, .02), (r_, 0)], (c + q.uniform(-1.6, 1.6), -hd - q.uniform(.4, 1.8), 0), None, 14) for r_ in (.9, .7, .5, 1.1)]
    P += [at(F.letters('NORTHGATE  ICE', 1.5, M['nblu'], (0, 0, 0), font=DECO, depth=.1, bevel=.03, spacing=1.2), (0, -hd - .5, 10.3))]
    for k, r in enumerate((.18, .12, .15)): P.append(C.poly_tube('pp', [(-22 + k * .5, -hd - .35, 0), (-22 + k * .5, -hd - .35, 4.8 + k * .3), (22, -hd - .35, 4.8 + k * .3)], r, M['ice' if k == 1 else 'cop'], closed=False, sides=10))
    return done(P, G, M, 'Gotham: the ice house', L, 'gt_icehouse', dir=(.45, -1, .3))


# ------------------------------------------------------------------------------------------------ out in the bay
def gt_isle():
    """a hump of black rock, flat on top, 92 x 80 m; its top 4.4 m over its foot"""
    # weathered, not cut: the edge wanders in coves and points, the face is split by gullies and stepped along its beds, and it is smooth shaded
    M = Lz(); n, H_ = 240, 4.4; rings = []; V3 = Vector; N = K.noise.noise
    def edge(a, z):
        c, d = math.cos(a), math.sin(a); face = 1 - max(0, (z - 3.6) / .8)
        cove = N(V3((c * 2.2, d * 2.2, 3))) * .08 + N(V3((c * 5.5, d * 5.5, 7))) * .035
        gully = -abs(N(V3((c * 13, d * 13, z * .12 + 11)))) * .05 * face
        bed = (abs(((z + N(V3((c * 4, d * 4, 1))) * .9) * 1.15) % 1 - .5) - .25) * .022 * face
        return cove + gully + bed + (N(V3((c * 46, d * 40, z * 1.7))) * .013 + N(V3((c * 100, d * 90, z * 3.8))) * .006) * face
    for k in range(23):
        z = -1.4 + k * (H_ + 1.4) / 22; t = max(0, z / H_); f = 1.10 - .135 * t ** .8 - (.025 * max(0, (t - .86) / .14) ** 2)
        rings.append([((f + edge(TAU * i / n, z)) * 46 * math.cos(TAU * i / n), (f + edge(TAU * i / n, z)) * 40 * math.sin(TAU * i / n), z) for i in range(n)])
    for f, w in ((.91, .5), (.86, .15), (.7, 0), (.35, 0), (.02, 0)): rings.append([((f + edge(TAU * i / n, H_) * w) * 46 * math.cos(TAU * i / n), (f + edge(TAU * i / n, H_) * w) * 40 * math.sin(TAU * i / n), H_) for i in range(n)])
    P = [C.loft('is', rings, M['rock'], closed=True, smooth=True, uv=.25)]; q = random.Random(7)
    for k in range(34): a = q.random() * TAU; s = q.uniform(.8, 2.8); o = K.boulder(M, 'rock', s, k) if False else rockk(M, s, k); P.append(at(o, (46 * 1.05 * math.cos(a), 40 * 1.05 * math.sin(a), q.uniform(-.3, .9))))
    return P, 'Gotham: the asylum rock', *KP(), {'dir': (.6, -1, .5)}


def rockk(M, s, seed):
    import bmesh
    b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=4, radius=1); q = random.Random(seed); f = [q.uniform(.7, 1.3) for _ in range(3)]; N = K.noise.noise; o3 = Vector((seed * 3.1, 0, 0))
    for v in b.verts:
        c = v.co.copy(); r = 1 + N(c * 1.3 + o3) * .6 - abs(N(c * 2.6 + o3)) * .28 + N(c * 7 + o3) * .07 + N(c * 17 + o3) * .025
        v.co = Vector((c.x * f[0], c.y * f[1], c.z * f[2] * .7)) * r * s
    for p in b.faces: p.smooth = True
    me = bpy.data.meshes.new('rk'); b.to_mesh(me); b.free(); o = C.link(bpy.data.objects.new('rk', me)); o.data.materials.append(M['rock']); C.uv_box(o, 2.4); return o


def gt_asylum():
    """Blackmere: a long gabled house with a square tower, barred windows, wings like arms"""
    M, G, L = Lz(), Mass(), Mass(); P = []; st = {**BASE, 'wall': 'soot', 'pier': 'soot', 'spand': 'soot', 'head': 'gothic', 'bay': 3.3, 'pw': 1.3, 'wh': 2.4, 'sill': .8, 'fh': 4., 'pr': .3, 'over': .5, 'k': .28, 'cols': 3, 'rows': 3, 'near': 60}
    for g, full in ((G, True), (L, False)):
        for cx, cy, hw, hd, h, s in ((0, 3, 26, 5.6, 12.5, 1), (-20, -4, 5.4, 8.4, 12.5, 2), (20, -4, 5.4, 8.4, 12.5, 3), (0, -3, 6.2, 5.4, 16.5, 4)):
            block(g, hw, hd, .1, h, random.Random(s), full, st, cx, cy, cornice=False)
            if hw > hd: g.face('slate', (cx - hw - .4, cy - hd - .5, h), (cx + hw + .4, cy - hd - .5, h), (cx + hw - 3, cy, h + 8), (cx - hw + 3, cy, h + 8)); g.face('slate', (cx + hw + .4, cy + hd + .5, h), (cx - hw - .4, cy + hd + .5, h), (cx - hw + 3, cy, h + 8), (cx + hw - 3, cy, h + 8)); g.face('slate', (cx - hw - .4, cy + hd + .5, h), (cx - hw - .4, cy - hd - .5, h), (cx - hw + 3, cy, h + 8)); g.face('slate', (cx + hw + .4, cy - hd - .5, h), (cx + hw + .4, cy + hd + .5, h), (cx + hw - 3, cy, h + 8))
            else: gable(g, 'slate', cx - hw, cx + hw, cy - hd - .5, cy + hd + .5, h, 8.5, .4); tri_wall(g, 'soot', cx - hw, cx + hw, cy - hd, h, 8.5); tri_wall(g, 'soot', cx - hw, cx + hw, cy + hd, h, 8.5, 1); spike(g, 'trim', cx, cy - hd - .2, h + 8, .3, 3.4); window(Side(g, (cx - 1, cy - hd - .02), (1, 0), 2), .2, 1.8, h + 1.6, h + 4.8, _Fix('lit'), False, 'gothic', wall='soot')
        block(g, 3.6, 3.6, 16, 32, random.Random(9), full, {**st, 'bay': 2.7, 'wh': 4.6, 'fh': 8., 'sill': 1.8, 'k': .8}, 0, 1); hip(g, 'slate', 3.4, 3.4, 33, 13, .02, 0, 1, .3); [spike(g, 'trim', sx * 3.4, 1 + sy * 3.4, 33, .4, 6) for sx in (-1, 1) for sy in (-1, 1)]; [g.box('brickd', (x - .7, 2.4, 14), (x + .7, 3.6, 23)) for x in (-17, -9, 9, 17)]
        [g.box('gran', (-4 + k * .4, -9.8 + k * .4, 0), (4 - k * .4, -8.3, .17 * (k + 1))) for k in range(4)]
    S = Side(G, (-6.2, -8.4), (1, 0), 12.4); P += doorway(M, G, S, 6.2, 2.6, 4.2, 'trim', True, 1); P.append(at(F.letters('BLACKMERE', .85, M['iron'], (0, 0, 0), font=DECO, depth=.08, bevel=.01, spacing=1.2), (0, -8.6, 5.4)))
    P += [at(o, (sx * 5.6, -8.2, 16.4)) for sx in (-1, 1) for o in beast(M, 'soot', 1.5)] + [at(o, (sx * 3.7, -2.7, 32.6), RZ(45 * sx)) for sx in (-1, 1) for o in beast(M, 'soot', 1.3)]
    for sx in (-1, 1): P.append(leaves(M, 'leafd', [(sx * 25.9 + sx * .1, -4 + random.uniform(-3, 9), random.uniform(0, 10) ** 1.0) for _ in range(150)], 5, .4))
    return done(P, G, M, 'Gotham: Blackmere Asylum', L, 'gt_asylum', dir=(.4, -1, .2))


def gt_asygate():
    M, G = Lz(), Mass(); P = []
    for s in (-1, 1):
        G.box('soot', (s * 4.6 - 1., -.9, 0), (s * 4.6 + 1., .9, 5.4)); G.box('trim', (s * 4.6 - 1.2, -1.1, 5.4), (s * 4.6 + 1.2, 1.1, 5.7)); G.box('gran', (s * 4.6 - 1.15, -1.05, 0), (s * 4.6 + 1.15, 1.05, .7)); P += [at(o, (s * 4.6, .2, 5.7)) for o in beast(M, 'soot', 1.5)] + lantern(M, (s * 3.4, -.5, 3.1), 1.3) + [pipe(M, 'iron', [(s * 3.6, -.5, 3.85), (s * 3.4, -.5, 3.85)], .03)]
        a = 62 * s; T = Matrix.Translation((s * 3.55, 0, 0)) @ RZ(a)                                       # each leaf stands open
        leaf = [pipe(M, 'iron', [(-s * k * .3, 0, .15), (-s * k * .3, 0, 3.3 + .9 * math.sin(k / 11 * math.pi / 2))], .022 if k not in (0, 11) else .045) for k in range(12)] + [pipe(M, 'iron', [(0, 0, z), (-s * 3.3, 0, z)], .03) for z in (.3, 1.6, 3.1)] + [turned(M, 'iron', [(0, 0), (.05, .04), (.03, .1), (0, .22)], (-s * k * .3, 0, 3.3 + .9 * math.sin(k / 11 * math.pi / 2)), None, 7) for k in range(12)]; P += [at(o, (0, 0, 0), T) for o in leaf]
    pts = [(-3.7 * math.cos(t), 0, 4.8 + 2.6 * math.sin(t)) for t in [math.pi * i / 20 for i in range(21)]]; P += [C.poly_tube('ar', [(x, 0, z + d) for x, _, z in pts], .05, M['iron'], closed=False, sides=6) for d in (0, .8)] + [pipe(M, 'iron', [(x, 0, z), (x, 0, z + .8)], .025) for x, _, z in pts[1:-1:2]] + [at(F.letters('BLACKMERE  ASYLUM', .5, M['iron'], (0, 0, 0), font=DECO, depth=.05, bevel=.01, spacing=1.05), (0, -.06, 5.3))]
    return P + G.out(M), 'Gotham: the asylum gate', *KP(), {'dir': (.4, -1, .15)}


def gt_cause():
    """12 m of causeway (its foot in the water, the road 2.35 m above it), along x"""
    M, G = Lz(), Mass(); P = []; z = 2.33
    G.box('soot', (-6, -3.7, z - .5), (6, 3.7, z - .02)); G.face('tar', (-6, -3.3, z), (6, -3.3, z), (6, 3.3, z), (-6, 3.3, z)); N = 12
    for y in (-3.7, 3.7):
        f = 1 if y > 0 else -1; A = [(4.8 * -math.cos(t), 1.9 * math.sin(t) - .3) for t in [math.pi * i / N for i in range(N + 1)]]
        for u, v in zip(A, A[1:]): q_ = [(u[0], y, u[1]), (v[0], y, v[1]), (v[0], y, z - .5), (u[0], y, z - .5)]; G.face('soot', *(q_ if f < 0 else q_[::-1])); G.face('soot', *([(u[0], -3.7, u[1]), (u[0], 3.7, u[1]), (v[0], 3.7, v[1]), (v[0], -3.7, v[1])]))
        for a, b in ((-6, -4.8), (4.8, 6)): G.box('soot', (a, min(y, y * .0) if False else y - .05, -2.5), (b, y + .05, z - .5))
        G.box('trim', (-6, y - .3, z - .1), (6, y + .3, z + .95)); G.box('lime', (-6, y - .38, z + .95), (6, y + .38, z + 1.12))
    for s in (-1, 1): G.box('gran', (s * 5.4 - .6, -4.3, -2.5), (s * 5.4 + .6, 4.3, z - .5))
    P += [turned(M, 'iron', [(.16, 0), (.16, .1), (.06, .2), (.05, 2.4), (.08, 2.45)], (0, 3.7, z + 1.1), None, 12)] + lantern(M, (0, 3.7, z + 3.6), 1.4)
    return P + G.out(M), 'Gotham: the causeway', *KP(), {'dir': (.4, -1, .3)}


# ------------------------------------------------------------------------------------------------ the dead fairground
def gt_fun_gate():
    """a laughing face six metres across, its mouth is the way in, half its bulbs out"""
    M, G = Lz(), Mass(); P = []; q = random.Random(9); R = 4.6; c = 6.2
    head_ = [(R * 1.05 * math.sin(t) * (1 + .06 * math.cos(2 * t)), c + R * math.cos(t)) for t in [TAU * i / 48 for i in range(48)]]; mouth = [(2.6 * math.cos(t), 2.4 + (2.35 if math.sin(t) > 0 else 2.4) * math.sin(t)) for t in [TAU * i / 48 for i in range(48)]]
    ang = lambda L_: sorted(L_, key=lambda p: math.atan2(p[1] - 3.2, p[0])); A, B = ang(head_), ang([(x, max(z, 0)) for x, z in mouth]); P.append(C.loft('fc', [[(x, -.25, z) for x, z in B], [(x, -.6, z) for x, z in [(b[0] * .5 + a[0] * .5, b[1] * .5 + a[1] * .5) for a, b in zip(A, B)]], [(x, -.3, z) for x, z in A], [(x, .2, z) for x, z in A], [(x, .2, z) for x, z in B]], M['pwht']))
    P.append(C.poly_tube('lp', [(x * 1.06, -.42, z) for x, z in B], .3, M['pred'], closed=True, sides=8))
    for k in range(9): x = -2. + k * .5; zt = 2.4 + 2.35 * math.sqrt(max(0, 1 - (x / 2.6) ** 2)); P.append(box(M, 'pwht', (.42, .2, .55), (x, -.4, zt - .3), .05, 2)) if k != 5 else None
    for s in (-1, 1): P += [turned(M, 'black', [(0, 0), (.85, 0), (.95, .1), (.8, .22), (0, .24)], (s * 1.75, -.55, 7.7), RX(90), 26), turned(M, 'namb' if s < 0 else 'black', [(0, .24), (.5, .24), (.46, .3), (0, .34)], (s * 1.75, -.55, 7.7), RX(90), 22), at(box(M, 'pteal', (2.2, .16, .34), (0, 0, 0), .08, 3), (s * 1.8, -.62, 9.1), RY(s * 22)), C.lathe('ck', [(0, 0), (.7, .05), (.95, .3), (.7, .55), (0, .6)], segs=24, mat=M['pred'], cap=False)]; P[-1] = at(P[-1], (s * 3.0, -.35, 5.9), RX(90))
    P += [C.lathe('ns', [(.85 * math.sin(t), -.85 * math.cos(t)) for t in [math.pi * i / 12 for i in range(13)]], segs=24, mat=M['pred'], cap=False)]; P[-1] = at(P[-1], (0, -1., 6.4))
    P += [C.loft('ht', [[(r * math.cos(t) + dx, .0 + r * .35 * math.sin(t), z) for t in [TAU * i / 24 for i in range(24)]] for r, z, dx in ((2.9, 9.9, .0), (2.2, 11.3, .3), (1.3, 13.0, .9), (.35, 14.8, 1.8), (.05, 15.1, 2.1))], M['pteal'])] + [C.lathe('pm', [(.5 * math.sin(t), -.5 * math.cos(t)) for t in [math.pi * i / 8 for i in range(9)]], segs=16, mat=M['pyel'], cap=False)]; P[-1] = at(P[-1], (2.2, 0, 15.3)); P.append(C.poly_tube('bd', [(3.05 * math.cos(t), 1.1 * math.sin(t), 9.95) for t in [TAU * i / 30 for i in range(30)]], .4, M['pyel'], closed=True, sides=8))
    for s in (-1, 1):
        G.box('pred', (s * 5.6 - 1.3, -1., 0), (s * 5.6 + 1.3, 1., 8.)); G.box('pyel', (s * 5.6 - 1.45, -1.15, 8.), (s * 5.6 + 1.45, 1.15, 8.4)); hip(G, 'pteal', 1.3, 1., 8.4, 3.6, .04, s * 5.6, 0, .2); [G.box('pyel', (s * 5.6 - 1.32, -1.02, z), (s * 5.6 + 1.32, 1.02, z + .3)) for z in (1.4, 3.2, 5., 6.8)]; spike(G, 'pyel', s * 5.6, 0, 11.8, .1, 1.8)
    P += [at(turned(M, 'lamp' if q.random() < .5 else 'black', [(0, 0), (.09, .03), (.1, .1), (0, .18)], (0, 0, 0), None, 9), (x * 1.0, -.42, z), RX(90)) for x, z in head_] + [box(M, 'pteal', (11., .3, 1.7), (0, -.2, 12.0 if False else -9), .05, 1)][:0]
    P += [at(box(M, 'pyel', (9.4, .25, 1.5), (0, 0, 0), .06, 2), (0, -1.2, 9.9), RY(3)), at(F.letters("JOLLY PIER", 1.2, M['nred'], (0, 0, 0), font=SCRIPT, depth=.08, bevel=.03), (0, -1.38, 9.85), RY(3))]
    return P + G.out(M), 'Gotham: the fairground gate', *KP(), {'dir': (.35, -1, .1)}


def gt_fun_house():
    """the fun house, 22 x 16: crooked boards, a stair of drunken steps, a moon with a face over the door"""
    M, G = Lz(), Mass(); P = []; q = random.Random(12); hw, hd = 10.6, 7.6
    for k, S in enumerate(sides(G, hw, hd)):
        n = int(S.L / 1.3); cols = ['pteal', 'pyel', 'pred', 'pwht']
        for i in range(n):
            a, b = S.L * i / n, S.L * (i + 1) / n; h = 7 + 1.6 * math.sin(i * .9 + k) + (2.4 if k == 0 and abs(i - n / 2) < 2.5 else 0); d = .08 * (i % 2)
            if k == 0 and abs((a + b) / 2 - hw) < 1.5: S.bar(cols[i % 4], a, b, 3.4, h, -.2, d); continue
            S.bar(cols[i % 4], a, b, 0, h, -.2, d)
    G.box('black', (-hw + .3, -hd + .3, 0), (hw - .3, hd - .3, 7.)); P += [C.poly_tube('dr', [(1.7 * math.cos(t), -hd - .2, 1.8 + 1.75 * math.sin(t)) for t in [TAU * i / 30 for i in range(30)]], .22, M['pyel'], closed=True, sides=8), at(F.letters('FUN HOUSE', 1.3, M['nred'], (0, 0, 0), font=SCRIPT, depth=.08, bevel=.03), (-.4, -hd - .45, 5.6), RY(-5))]
    P += [C.lathe('mn', [(0, 0), (1.5, 0), (1.7, .25), (1.4, .5), (0, .62)], segs=32, mat=M['rosea'], cap=False)]; P[-1] = at(P[-1], (0, -hd - .1, 9.6), RX(90)); P += [turned(M, 'black', [(0, 0), (.2, 0), (0, .1)], (s * .5, -hd - .68, 9.95), RX(90), 14) for s in (-1, 1)] + [C.tube('sm', [(-.8, -hd - .6, 9.4), (0, -hd - .75, 8.8), (.8, -hd - .6, 9.4)], radius=.07, mat=M['black'], res=10, bevel_res=2)]
    for i, (s, r) in enumerate(((-7.6, 9), (-4.6, -7), (4.6, 12), (7.6, -10))): P += [at(o, (s, -hd - .15, 3.2 + (i % 2) * .5), RY(r)) for o in [box(M, 'black', (1.5, .06, 1.9), (0, 0, 0), .01, 1), box(M, 'cool' if i == 1 else 'dim', (1.3, .02, 1.7), (0, -.04, 0), .005, 1)] + [box(M, 'pwht', (1.7, .14, .16), (0, -.05, z), .02, 1) for z in (-.95, .95)] + [box(M, 'pwht', (.16, .14, 1.9), (x, -.05, 0), .02, 1) for x in (-.78, 0, .78)]]
    [G.box('tank', (-2 + (.2 if k % 2 else -.1), -hd - 1.8 + k * .5, 0), (2 + (.1 if k % 2 else -.2), -hd, .1 + k * .14)) for k in range(4)]
    return P + G.out(M), 'Gotham: the fun house', *KP(), {'dir': (.4, -1, .2)}


def gt_fun_coaster():
    """52 x 22 of wooden coaster, one hill fallen in, a train left at the top of the lift"""
    M, G = Lz(), Mass(); P = []; N = 150; W, D = 24., 9.2
    def pt(t): a = TAU * t; x = W * math.cos(a) * (1 if abs(math.cos(a)) < .99 else 1); y = D * math.sin(a); h = 3.2 + 11.5 * max(0, math.sin(a * 1. + .5)) ** 2 * (1 if y > -2 else .55) + 3.2 * max(0, math.sin(a * 3 + .4)); return Vector((x, y, h))
    pts = [pt(i / N) for i in range(N)]; gap = lambda i: 96 < i < 105
    for i in range(N):
        a, b = pts[i], pts[(i + 1) % N]; t = (b - a).normalized(); n = Vector((-t.y, t.x, 0)).normalized()
        if gap(i): continue
        for s in (-.55, .55): G.box  # rails are pipes, below
        c = a; q_ = [c - t * .11 - n * .95, c + t * .11 - n * .95, c + t * .11 + n * .95, c - t * .11 + n * .95]; G.face('pwht', *[tuple(p) for p in q_]); G.face('pwht', *[tuple(p + Vector((0, 0, -.08))) for p in q_[::-1]])
        if i % 3 == 0:
            z = c.z; L_ = [c - n * .9, c + n * .9]; f = [p + n * (.9 if k else -.9) * z * .05 for k, p in enumerate(L_)]
            P += [pipe(M, 'pwht', [(f[k].x, f[k].y, 0), (L_[k].x, L_[k].y, z - .05)], .09) for k in (0, 1)]; m = max(1, int(z / 2.6))
            for j in range(m): z0, z1 = z * j / m, z * (j + 1) / m; e = lambda k, zz: f[k] + (L_[k] - f[k]) * (zz / z); u, v = e(0, z0), e(1, z1); P.append(pipe(M, 'pwht', [(u.x, u.y, z0), (v.x, v.y, z1)], .05)); u, v = e(0, z1), e(1, z1); P.append(pipe(M, 'pwht', [(u.x, u.y, z1), (v.x, v.y, z1)], .05))
            if i + 3 < N and not gap(i + 3): c2 = pts[i + 3]; P += [pipe(M, 'pwht', [(c.x + n.x * s, c.y + n.y * s, .2 if j % 2 else z * .5), (c2.x + n.x * s, c2.y + n.y * s, c2.z * .5 if j % 2 else .2)], .04) for s in (-.95, .95) for j in (0, 1)]
    for s in (-.5, .5):
        for R_ in ([i for i in range(105, N)] + [i for i in range(0, 97)],): P.append(C.poly_tube('rl', [tuple(pts[i] + Vector((-(pts[(i + 1) % N] - pts[i]).normalized().y, (pts[(i + 1) % N] - pts[i]).normalized().x, 0)) * s + Vector((0, 0, .08))) for i in R_], .05, M['rust'], closed=False, sides=6))
    q = random.Random(5); P += [at(box(M, 'pwht', (q.uniform(1.5, 3.4), .16, .16), (0, 0, 0), .02, 1), (pts[100].x + q.uniform(-2.4, 2.4), pts[100].y + q.uniform(-1.6, 1.6), .15 + k * .09), RZ(q.random() * 180) @ RY(q.uniform(-24, 24))) for k in range(24)]
    top = max(range(N), key=lambda i: pts[i].z)
    for k in range(3):
        i = (top - 3 - k * 3) % N; a, b = pts[i], pts[(i + 1) % N]; t = (b - a).normalized(); T = Matrix.Translation(a + Vector((0, 0, .2))) @ t.to_track_quat('X', 'Z').to_matrix().to_4x4(); P += [at(o, (0, 0, 0), T) for o in [C.loft('cr', [[(x, y * f, z) for y, z in ((-.6, 0), (.6, 0), (.66, .7), (-.66, .7))] for x, f in ((-.95, .9), (-.6, 1), (.6, 1), (1.05, .7))], M['pred' if k else 'pyel'], cap_start=True, cap_end=True, smooth=False), box(M, 'black', (.2, 1.1, .8), (-.6, 0, .9), .05, 2), box(M, 'iron', (.05, 1.1, .05), (.35, 0, .95), .02, 1)]]
    return P + G.out(M), 'Gotham: the broken coaster', *KP(), {'dir': (.35, -1, .35)}


def horse(M, m, m2):
    P = [limb_(M, m, [(.55, 0, 1.15, .17), (.2, 0, 1.1, .2), (-.2, 0, 1.12, .2), (-.55, 0, 1.18, .2)]), limb_(M, m, [(.5, 0, 1.2, .15), (.75, 0, 1.55, .11), (.86, 0, 1.82, .1)]), limb_(M, m, [(.82, 0, 1.86, .1), (1.05, 0, 1.72, .075), (1.18, 0, 1.6, .06)])]
    for y, k in ((-.12, 0), (.12, 1)): P += [limb_(M, m, [(.55, y, 1.1, .09), (.8 - .2 * k, y, .8, .055), (.62 - .2 * k, y, .48, .045), (.66 - .2 * k, y, .4, .055)]), limb_(M, m, [(-.55, y, 1.12, .11), (-.62 - .2 * k, y, .8, .06), (-.85 - .1 * k, y, .5, .045), (-.95, y, .42, .055)])]
    P += [C.tube('tl', [(-.7, 0, 1.25), (-.95, 0, 1.25), (-1.1, 0, .95), (-1.02, 0, .7)], radius=.06, mat=M[m2], res=8, bevel_res=3), C.tube('mn', [(.86, 0, 1.98), (.68, 0, 1.72), (.45, 0, 1.4)], radius=.055, mat=M[m2], res=8, bevel_res=3), C.lathe('sd', [(0, 0), (.24, .0), (.22, .06), (0, .1)], segs=16, mat=M['pred'], cap=False)]; P[-1] = at(P[-1], (0, 0, 1.3)); return P


def limb_(M, m, pts):
    n = 14; R = []
    for i, (x, y, z, r) in enumerate(pts):
        a, b = Vector(pts[max(0, i - 1)][:3]), Vector(pts[min(len(pts) - 1, i + 1)][:3]); t = (b - a).normalized(); u = t.cross(Vector((0, 1, 0))).normalized(); v = Vector((0, 1, 0)); R.append([tuple(Vector((x, y, z)) + (u * math.cos(k * TAU / n) + v * math.sin(k * TAU / n)) * r) for k in range(n)])
    o = C.loft('lb', R, M[m], cap_start=True, cap_end=True); s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 1; return o


def gt_carousel():
    M, G = Lz(), Mass(); P = [turned(M, 'tank', [(0, 0), (6.2, 0), (6.2, .35), (0, .35)], (0, 0, 0), None, 48), turned(M, 'pyel', [(6.2, .08), (6.3, .12), (6.3, .3), (6.2, .36)], (0, 0, 0), None, 48), turned(M, 'pwht', [(1.3, .35), (1.3, 4.4)], (0, 0, 0), None, 16), turned(M, 'gilt', [(1.35, 1), (1.42, 1.1), (1.35, 1.2)], (0, 0, 0), None, 16)]
    for k in range(16):
        a0, a1 = TAU * k / 16, TAU * (k + 1) / 16; m = 'canvas' if k % 2 else 'canvasw'; n = 4; rows = [[(r * math.cos(a0 + (a1 - a0) * i / n), r * math.sin(a0 + (a1 - a0) * i / n), z) for i in range(n + 1)] for r, z in ((6.5, 4.4), (3.4, 5.6), (.3, 7.6))]
        if k != 11: P.append(C.loft('tp', rows, M[m], closed=False)); C.solidify(P[-1], .02)
        P.append(C.loft('vl', [[(6.5 * math.cos(a0 + (a1 - a0) * i / 6), 6.5 * math.sin(a0 + (a1 - a0) * i / 6), z - (.35 * math.sin(math.pi * i / 6) if j else 0)) for i in range(7)] for j, z in enumerate((4.8, 4.0))], M['pred' if k % 2 else 'pyel'], closed=False)); C.solidify(P[-1], .04); P.append(at(turned(M, 'lamp' if k % 3 else 'black', [(0, 0), (.08, .03), (.09, .1), (0, .17)], (0, 0, 0), None, 9), (6.45 * math.cos(a0), 6.45 * math.sin(a0), 3.95), RX(180)))
        P.append(pipe(M, 'iron', [(6.4 * math.cos(a0), 6.4 * math.sin(a0), 4.4), (.3 * math.cos(a0), .3 * math.sin(a0), 7.5)], .03))
    q = random.Random(2)
    for k in range(12):
        a = TAU * k / 12; r = 5.1 if k % 2 else 3.4; x, y = r * math.cos(a), r * math.sin(a); P.append(pipe(M, 'gilt', [(x, y, .35), (x, y, 4.9)], .032))
        if k in (4, 9): continue
        dz = .35 + .3 * math.sin(k * 2.1); P += [at(o, (x, y, dz), RZ(math.degrees(a) + 90)) for o in horse(M, ('pwht', 'black', 'pteal')[k % 3], ('pyel', 'pred')[k % 2])]
    P.append(turned(M, 'gilt', [(0, 0), (.4, 0), (.2, .3), (.3, .6), (.08, .9), (0, 1.6)], (0, 0, 7.5), None, 14)); return P, 'Gotham: the carousel', *KP(), {'dir': (.4, -1, .2)}


def gt_fun_wheel():
    """a small observation wheel, two cars gone and one hanging by a pin"""
    M = Lz(); P = []; R, c = 7.2, 8.4; n = 12
    for y in (-.7, .7):
        P += [C.poly_tube('rm', [(r * math.cos(t), y, c + r * math.sin(t)) for t in [TAU * i / 48 for i in range(48)]], .07, M['rust'], closed=True, sides=6) for r in (R, R * .82)]
        for k in range(n): a = TAU * k / n; b = TAU * (k + .5) / n; P += [pipe(M, 'rust', [(0, y * .5, c), (R * math.cos(a), y, c + R * math.sin(a))], .04), pipe(M, 'rust', [(R * .82 * math.cos(a), y, c + R * .82 * math.sin(a)), (R * math.cos(b), y, c + R * math.sin(b))], .03)]
        P += [pipe(M, 'pteal', [(s * 3.6, y * 1.9, 0), (0, y * 1.7, c)], .13) for s in (-1, 1)] + [pipe(M, 'pteal', [(-2., y * 1.8, 3.7), (2., y * 1.8, 3.7)], .07)]
    P.append(at(turned(M, 'iron', [(0, -1.5), (.4, -1.5), (.4, 1.5), (0, 1.5)], (0, 0, 0), None, 18), (0, 0, c), RX(90)))
    for k in range(n):
        if k in (3, 7): continue
        a = TAU * k / n; x, z = R * math.cos(a), c + R * math.sin(a); T = Matrix.Translation((x, 0, z)) @ RY(38 if k == 10 else 0); m = ('pred', 'pyel', 'pteal')[k % 3]
        P += [at(o, (0, 0, 0), T) for o in [pipe(M, 'iron', [(0, -.7, 0), (0, .7, 0)], .05), C.lathe('cn', [(0, -1.9), (.55, -1.85), (.75, -1.5), (.72, -1.15), (.66, -1.15), (.66, -1.45), (0, -1.7)], segs=20, mat=M[m], cap=False), C.lathe('cc', [(0, -.1), (.25, -.15), (.8, -.42), (.8, -.46), (0, -.3)], segs=20, mat=M['canvas' if k % 2 else 'canvasw'], cap=False)] + [pipe(M, 'iron', [(.68 * math.cos(t), .68 * math.sin(t), -1.2), (.68 * math.cos(t), .68 * math.sin(t), -.4)], .02) for t in (0, 1.57, 3.14, 4.71)]]
    return P, 'Gotham: the stopped wheel', *KP(), {'dir': (.35, -1, .15)}


def gt_fun_tent():
    M = Lz(); P = []; n = 14; R = 6.8
    for k in range(n):
        a0, a1 = TAU * k / n, TAU * (k + 1) / n; m = 'canvas' if k % 2 else 'canvasw'; j = 4; ring = lambda r, z, sag=0: [(r * math.cos(a0 + (a1 - a0) * i / j), r * math.sin(a0 + (a1 - a0) * i / j), z - sag * math.sin(math.pi * i / j)) for i in range(j + 1)]
        P.append(C.loft('rf', [ring(R, 3.4), ring(R * .62, 4.7, .22), ring(R * .3, 6.4, .14), ring(.25, 9., 0)], M[m], closed=False)); C.solidify(P[-1], .015); P.append(C.loft('vl', [ring(R + .02, 3.42), ring(R + .06, 2.9, -.0)[:2] + ring(R + .06, 2.6)[2:3] + ring(R + .06, 2.9)[3:]], M['pred' if k % 2 else 'pyel'], closed=False)); C.solidify(P[-1], .015)
        if k in (10, 11): continue                                           # the way in, towards the front
        P.append(C.loft('wl', [[(r * math.cos(t), r * math.sin(t), z) for t, r in [(a0 + (a1 - a0) * i / 8, R * (.975 + .015 * (i % 2))) for i in range(9)]] for z in (3.3, .0)], M[m], closed=False)); C.solidify(P[-1], .015); P += [pipe(M, 'tank', [(R * math.cos(a0), R * math.sin(a0), 3.4), ((R + 2.) * math.cos(a0), (R + 2.) * math.sin(a0), .05)], .015), at(turned(M, 'tank', [(0, 0), (.04, 0), (.04, .4), (0, .42)], (0, 0, 0), None, 8), ((R + 2.) * math.cos(a0), (R + 2.) * math.sin(a0), 0))]
    P += [turned(M, 'tank', [(0, 0), (.12, 0), (.1, 10.2), (0, 10.3)], (0, 0, 0), None, 12), C.loft('fl', [[(0, 0, z) for z in (9.6, 10.2)], [(.6, .1, z) for z in (9.6, 10.1)], [(1.4, -.1, 9.85), (1.4, -.1, 9.9)]], M['pteal'], closed=False)]
    for r, h in ((5.4, .45), (4.6, .9)): P += [C.poly_tube('bn', [(r * math.cos(t), r * math.sin(t), h) for t in [TAU * (.86 + .78 * i / 20) for i in range(21)]], .12, M['tank'], closed=False, sides=6)]
    P.append(turned(M, 'pred', [(2.6, 0), (2.6, .35), (2.75, .35), (2.75, 0)], (0, 0, 0), None, 36)); return P, 'Gotham: the show tent', *KP(), {'dir': (.35, -1, .25)}


def gt_fun_stall():
    """a shooting gallery: tin ducks on a chain, a shutter half down"""
    M, G = Lz(), Mass(); P = []; G.box('pred', (-2.1, 1.3, 0), (2.1, 1.45, 3)); [G.box('pyel', (s * 2.1 - .07, -1.4, 0), (s * 2.1 + .07, 1.4, 3)) for s in (-1, 1)]; G.box('pteal', (-2.1, -1.45, 0), (2.1, -1.25, 1.05)); G.box('tank', (-2.2, -1.6, 1.05), (2.2, -1.0, 1.12)); [G.box('tank', (-2.0, .5 + k * .3, .9 + k * .5), (2.0, .72 + k * .3, .96 + k * .5)) for k in range(3)]
    P += [C.loft('aw', [[(-2.3 + 4.6 * i / 12, y, z) for i in range(13)] for y, z in ((1.6, 3.7), (-1.4, 3.1), (-2.2, 2.7))], M['canvas'], closed=False)]; C.solidify(P[-1], .02)
    for k in range(3):
        for i in range(5):
            if (i * 3 + k) % 7 == 2: continue
            x = -1.6 + i * .8; y, z = .6 + k * .3, .98 + k * .5; P += [box(M, 'pyel', (.26, .03, .15), (x, y, z + .13), .012, 2), turned(M, 'pyel', [(0, 0), (.055, .03), (.05, .09), (0, .11)], (x + .12, y, z + .19), None, 10), box(M, 'pred', (.07, .025, .03), (x + .2, y, z + .24), .005, 1), box(M, 'iron', (.02, .02, .08), (x, y, z + .03), 0, 1)]
    P += [at(o, (x, -1.25, 1.17), RZ(a)) for x, a in ((-1.2, 80), (.3, 100)) for o in [pipe(M, 'iron', [(0, 0, .02), (.75, 0, .03)], .014), box(M, 'tank', (.36, .035, .09), (-.12, 0, .0), .012, 2)]] + [at(F.letters('TRY YOUR LUCK', .4, M['namb'], (0, 0, 0), font=DECO, depth=.03, bevel=.012), (0, -1.55, 2.45))]
    return P + G.out(M), 'Gotham: a stall', *KP(), {'dir': (.35, -1, .2)}


BUILDERS = {k: v for k, v in globals().items() if k.startswith('gt_') and callable(v) and v.__module__ == __name__}
if __name__ == '__main__':
    C.run(BUILDERS)
