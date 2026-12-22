"""Empire University's furniture (src/universityIn.js puts it in the four buildings). Fronts face -Y; metres; real construction.
    .tools/blender.sh -b -t 2 --python tools/interiors/university.py -- all | un_stack un_rtable …
Library: un_stack un_bookwall un_rtable un_circ un_card un_globe un_carrel un_wing un_case un_paint1-4
Science: un_theatre un_boards un_demo un_scope un_skeleton un_ammonite un_planets un_fume
Founders: un_admit un_banner un_hightable un_longtable un_flags un_crest   Residence hall: un_bed un_ddesk un_robe un_post un_wash un_foos un_poster1-3
university2.py: the skeleton, dome, glass roof, planets and other big pieces. university3.py: un_seal un_settle un_pdesk un_chester un_aeasel1-3 un_astool un_still un_arack
"""
import os, sys, math, random
import bpy
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import school as S
from school import D, C, F, Lz, sheet, monitor, keyboard, phone, box, turned, pipe, letters, at, flat, glow, RX, RY, RZ, TAU, softbox, lathe, tube, loft, pbr, soft, move, book, globe

D.MAKE.update({
    'dkoak': lambda: pbr('un_oak', asset='Wood049', tint=(0.23, 0.115, 0.05), mix=0.68, rough=0.38, normal=0.45, size=512),
    'leather': lambda: pbr('un_leather', asset='Leather026', tint=(0.27, 0.055, 0.04), mix=0.85, rough=0.45, normal=0.6, size=512),
    'baize': lambda: pbr('un_baize', asset='Fabric026', tint=(0.05, 0.20, 0.12), mix=0.93, rough=0.95, normal=0.5, size=512),
    'crimson': lambda: pbr('un_crimson', asset='Fabric026', tint=(0.40, 0.02, 0.045), mix=0.93, rough=0.9, normal=0.6, size=512),
    'plaid': lambda: pbr('un_blanket', asset='Fabric026', tint=(0.10, 0.17, 0.33), mix=0.9, rough=0.95, normal=0.8, size=512),
    'slate': lambda: flat('un_chalkboard', (0.045, 0.085, 0.07), 0.75),
    'chalk': lambda: flat('un_chalk', (0.86, 0.87, 0.83), 0.95),
    'bone': lambda: flat('un_bone', (0.80, 0.73, 0.58), 0.6),
    'rock': lambda: pbr('un_rock', asset='Marble012', tint=(0.40, 0.33, 0.25), mix=0.8, rough=0.75, normal=0.7, size=512),
    'gilt': lambda: pbr('un_gilt', asset='Metal049A', tint=(0.72, 0.50, 0.19), rough=0.38, metal=0.95, normal=0.5, size=512),
    'lampg': lambda: flat('un_lampglass', (0.02, 0.22, 0.11), 0.12, coat=0.6),
    'case': lambda: flat('un_caseglass', (0.85, 0.92, 0.94), 0.04, alpha=0.1),
    'bk_ox': lambda: flat('un_bkoxblood', (0.17, 0.018, 0.02), 0.6),
    'bk_green': lambda: flat('un_bkgreen', (0.022, 0.075, 0.045), 0.6),
    'bk_navy': lambda: flat('un_bknavy', (0.02, 0.035, 0.10), 0.6),
    'bk_tan': lambda: flat('un_bktan', (0.30, 0.16, 0.07), 0.6),
    'bk_brown': lambda: flat('un_bkbrown', (0.10, 0.045, 0.022), 0.6),
    'bk_ochre': lambda: flat('un_bkochre', (0.40, 0.25, 0.06), 0.65),
    'bk_grey': lambda: flat('un_bkgrey', (0.17, 0.18, 0.19), 0.7),
    'bk_cream': lambda: flat('un_bkcream', (0.55, 0.47, 0.33), 0.75),
    'bk_teal': lambda: flat('un_bkteal', (0.03, 0.12, 0.14), 0.6),
    'sun': lambda: glow('un_sun', (1.0, 0.72, 0.25), (1.0, 0.62, 0.18), 1.7),
})
R0 = random.Random


def rb(M, m, size, loc, bev=0.004, rot=None):
    o = C.rbox('rb', size, (0, 0, 0), M[m], bev=min(bev, min(size) * 0.45), segs=2)
    return at(o, loc, rot)


class Boxes:
    """thousands of small bevelled boxes gathered into one mesh a material (books, keys, tiles): the same shape as rbox, without an object each"""
    CS = [(a, b, c) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]

    def __init__(self):
        self.g = {}
        ix = {}
        for n, (a, b, c) in enumerate(self.CS):
            for k in range(3):                                # each corner is three points, one on each face
                ix[(a, b, c), k] = n * 3 + k
        F = []
        for k in range(3):
            o = [q for q in range(3) if q != k]
            for sg in (-1, 1):
                def cn(u, v):
                    t = [0, 0, 0]
                    t[k], t[o[0]], t[o[1]] = sg, u, v
                    return tuple(t)
                F.append(([ix[cn(u, v), k] for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))], cn(0, 0)))
        for e in range(3):                                    # the twelve bevelled edges
            o = [q for q in range(3) if q != e]
            for u in (-1, 1):
                for v in (-1, 1):
                    def cn(w):
                        t = [0, 0, 0]
                        t[e], t[o[0]], t[o[1]] = w, u, v
                        return tuple(t)
                    F.append(([ix[cn(-1), o[0]], ix[cn(1), o[0]], ix[cn(1), o[1]], ix[cn(-1), o[1]]], cn(0)))
        for c in self.CS:
            F.append(([ix[c, 0], ix[c, 1], ix[c, 2]], c))
        unit = self.pts((2, 2, 2), 0.2)
        self.F, self.S = [], []
        for f, out in F:                                      # wind every face outward
            a, b, c = (np.array(unit[q]) for q in f[:3])
            self.F.append(f if np.dot(np.cross(b - a, c - a), np.array(out, float)) > 0 else f[::-1])
            if out[1] < 1 and out[2] > -1:
                self.S.append(self.F[-1])

    def pts(self, size, bev):
        h = [q / 2 for q in size]
        return [[c[i] * (h[i] if i == k else h[i] - bev) for i in range(3)] for c in self.CS for k in range(3)]

    def add(self, m, size, loc, bev=0.003, lean=0.0, pivot=None, shelf=False):
        """lean: degrees about the Y axis through pivot (the foot of a book)"""
        V, F = self.g.setdefault(m, ([], []))
        n, ca, sa = len(V), math.cos(math.radians(lean)), math.sin(math.radians(lean))
        px, pz = pivot or (loc[0], loc[2])
        for x, y, z in self.pts(size, min(bev, min(size) * 0.4)):
            x, y, z = x + loc[0] - px, y + loc[1], z + loc[2] - pz
            V.append((px + x * ca + z * sa, y, pz - x * sa + z * ca))
        F.extend([[n + q for q in f] for f in (self.F if not shelf else self.S)])

    def label(self, m, w, h, loc, lean=0.0, pivot=None):
        """a flat band facing -Y (gilt lines, title labels): one face"""
        V, F = self.g.setdefault(m, ([], []))
        n, ca, sa = len(V), math.cos(math.radians(lean)), math.sin(math.radians(lean))
        px, pz = pivot or (loc[0], loc[2])
        for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            x, z = loc[0] + a * w / 2 - px, loc[2] + b * h / 2 - pz
            V.append((px + x * ca + z * sa, loc[1], pz - x * sa + z * ca))
        F.append([n, n + 1, n + 2, n + 3])

    def done(self, M):
        out = []
        for m, (V, F) in self.g.items():
            me = bpy.data.meshes.new('bx')
            me.from_pydata(V, [], F)
            me.uv_layers.new(name='UVMap')
            me.materials.append(M[m])
            o = bpy.data.objects.new('bx', me)
            bpy.context.collection.objects.link(o)
            out.append(o)
        self.g = {}
        return out


def mould(M, m, x0, x1, y, z, prof):
    """a moulding run along x: prof = (out toward -Y, up) points"""
    return loft('mo', [[(x, y - a, z + b) for a, b in prof] for x in (x0, x1)], M[m], closed=True, cap_start=True, cap_end=True, smooth=False)


CORN = [(0, 0), (0.012, 0), (0.016, 0.02), (0.03, 0.035), (0.034, 0.055), (0.055, 0.07), (0.062, 0.095), (0.062, 0.11), (0, 0.11)]
PLIN = [(0, 0), (0.03, 0), (0.03, 0.1), (0.02, 0.115), (0.012, 0.13), (0, 0.135)]


def panel(M, m, w, h, x, y, z, t=0.022, f=0.07):
    """a framed panel facing -Y: stiles, rails, a raised field with a bevelled edge"""
    P = [rb(M, m, (f, t, h), (x + s * (w / 2 - f / 2), y, z + h / 2), 0.003) for s in (-1, 1)]
    P += [rb(M, m, (w - 2 * f, t, f), (x, y, z + (f / 2 if s < 0 else h - f / 2)), 0.003) for s in (-1, 1)]
    a, b = w / 2 - f, h / 2 - f
    ring = lambda k, yy: [(x - a + k, yy, z + h / 2 - b + k), (x + a - k, yy, z + h / 2 - b + k), (x + a - k, yy, z + h / 2 + b - k), (x - a + k, yy, z + h / 2 + b - k)]
    k = min(0.05, a * 0.4, b * 0.4)
    P.append(loft('pf', [ring(0, y + t * 0.3), ring(0.006, y + t * 0.25), ring(k, y - t * 0.3), ring(k + 0.004, y - t * 0.3)], M[m], closed=True, cap_end=True, smooth=False))
    return P


def lamp(M, x, y, z, w=0.17):
    """a brass banker's lamp with a green glass shade"""
    P = [turned(M, 'gold', [(0, 0), (0.08, 0), (0.083, 0.01), (0.062, 0.02), (0.016, 0.03), (0.01, 0.06), (0.014, 0.08), (0.009, 0.1), (0.009, 0.3), (0, 0.302)], (x, y, z), segs=24)]
    rg = [[(x + u, y + 0.075 * k * math.cos(t), z + 0.29 + 0.07 * k * math.sin(t)) for t in [math.pi * i / 14 for i in range(15)]] for u, k in ((-w, 0.7), (-w + 0.005, 0.95), (-w * 0.7, 1), (w * 0.7, 1), (w - 0.005, 0.95), (w, 0.7))]
    o = loft('shd', rg, M['lampg'], closed=False)
    C.solidify(o, 0.004, 0)
    return P + [o, rb(M, 'bright', (w * 1.5, 0.036, 0.012), (x, y, z + 0.305))]


def openbook(M, x, y, z, rz=0, s=1.0, cover='navy'):
    P = []
    for q in (-1, 1):
        rg = [[(q * u * s, v * s, 0.004 + 0.02 * math.sin(math.pi * min(1, (u / 0.15)) ** 0.6) * (1 - 0.5 * u / 0.15)) for v in (-0.11, 0.11)] for u in [0.15 * k / 8 for k in range(9)]]
        o = loft('pg', rg, M['paper'], closed=False)
        C.solidify(o, 0.003, 0)
        P.append(o)
        for k in range(7):
            P.append(rb(M, 'black', (0.09 * s, 0.0022, 0.0006), (q * 0.075 * s, (0.075 - k * 0.022) * s, 0.0235), 0.0002))
    P.append(soft(M, cover, (0.32 * s, 0.235 * s, 0.004), (0, 0, 0.001), 0.0015, 0.05))
    return move(P, x, y, z, rz)


def chair(M, x, y, rz=0, seat=None, arms=False):
    """a turned oak college chair facing -Y: shaped seat, splayed legs with stretchers, six spindles under a bowed crest rail"""
    P = [soft(M, 'dkoak', (0.45, 0.43, 0.036), (0, 0, 0.445), 0.016, 0.05)]
    if seat:
        P.append(soft(M, seat, (0.40, 0.38, 0.035), (0, 0, 0.475), 0.016, 0.05))
    foot = {}
    for sx in (-1, 1):
        for sy in (-1, 1):
            a, b = (sx * 0.16, sy * 0.15, 0.435), (sx * 0.215, sy * 0.205, 0.0)
            foot[sx, sy] = [a[i] + (b[i] - a[i]) * 0.62 for i in range(3)]
            P.append(tube('lg', [a, [a[i] + (b[i] - a[i]) * 0.5 for i in range(3)], b], radius=0.0155, mat=M['dkoak'], res=2, bevel_res=3))
    for sx in (-1, 1):
        P.append(tube('st', [foot[sx, -1], foot[sx, 1]], radius=0.01, mat=M['dkoak'], res=1, bevel_res=2))
    P.append(tube('st', [(foot[-1, 1][0], 0, foot[1, 1][2]), (foot[1, 1][0], 0, foot[1, 1][2])], radius=0.01, mat=M['dkoak'], res=1, bevel_res=2))
    top = lambda u: (u * 0.215, 0.265 - 0.035 * u * u * 1.0, 0.86)
    for k in range(6):
        u = -0.8 + k * 0.32
        P.append(tube('sp', [(u * 0.19, 0.185, 0.46), (u * 0.2, 0.215, 0.65), top(u)], radius=0.0075, mat=M['dkoak'], res=2, bevel_res=2))
    rg = []
    for i in range(11):
        u = -1.08 + 2.16 * i / 10
        tx, ty, tz = top(u)
        h = 0.045 * (1 - 0.35 * abs(u) ** 3)
        rg.append([(tx, ty + b, tz + a * h) for a, b in ((-1, 0.004), (-0.8, 0.012), (0.8, 0.012), (1.15, 0.0), (0.8, -0.012), (-0.8, -0.012))])
    P.append(loft('cr', rg, M['dkoak'], closed=True, cap_start=True, cap_end=True))
    if arms:
        for s in (-1, 1):
            P.append(tube('arm', [(s * 0.21, 0.23, 0.68), (s * 0.255, 0.08, 0.675), (s * 0.255, -0.1, 0.665), (s * 0.235, -0.17, 0.66)], radius=0.014, mat=M['dkoak'], res=4, bevel_res=3))
            P.append(tube('ap', [(s * 0.25, -0.1, 0.66), (s * 0.215, -0.08, 0.46)], radius=0.011, mat=M['dkoak'], res=1, bevel_res=2))
    return move(P, x, y, 0, rz)


def spines(M, x0, x1, y, z, hmax, seed, d=0.17):
    """a shelf of old cloth and leather books facing -Y, in runs of matching volumes, with gilt bands and labels"""
    r, Q, x = R0(seed), Boxes(), x0
    cols = ['bk_ox', 'bk_green', 'bk_navy', 'bk_tan', 'bk_brown', 'bk_brown', 'bk_ochre', 'bk_grey', 'bk_cream', 'bk_teal', 'bk_ox', 'black']
    run = 0
    while x < x1 - 0.05:
        if run <= 0:
            if r.random() < 0.09:
                x += 0.05 + r.random() * 0.06
                continue
            run = r.choice((1, 1, 1, 2, 3, 4, 6))             # a set: same size, same cloth, same label
            t, h, m, dd, lab, lz = r.uniform(0.018, 0.046), hmax * r.uniform(0.66, 0.95), r.choice(cols), d * r.uniform(0.85, 1), r.random(), r.choice((0.72, 0.8, 0.66))
            solo = run == 1
        run -= 1
        lean, cx = r.uniform(4, 9) if solo and r.random() < 0.12 else 0, x + t / 2
        Q.add(m, (t, dd, h), (cx, y, z + h / 2), 0.003, lean, (cx, z), True)
        if t > 0.02:
            f = -dd / 2 - 0.0004
            for zz, hh, mm in (((lz, 0.10, 'gilt' if lab < 0.5 else 'paper'), (0.16, 0.012, 'gilt')) if lab < 0.75 else ((0.9, 0.01, 'gilt'), (0.55, 0.01, 'gilt'), (0.12, 0.01, 'gilt'))):
                Q.label(mm, t * 0.84, h * hh, (cx, y + f - 0.0006, z + h * zz), lean, (cx, z))
        x += t + 0.0015
    return Q.done(M)


# =============================================================================== the library
def b_stack():
    """a tall double-sided oak stack: panelled ends with a brass range card, a moulded cornice, six shelves a side full of books"""
    M, P = Lz(), []
    W, H, d = 2.4, 2.36, 0.62
    for s in (-1, 1):
        P.append(rb(M, 'dkoak', (0.035, d, H), (s * (W / 2 - 0.018), 0, H / 2)))
        T = panel(M, 'dkoak', d - 0.04, 1.0, 0, 0, 0.18, 0.018, 0.06) + panel(M, 'dkoak', d - 0.04, 0.95, 0, 0, 1.24, 0.018, 0.06)
        T += [rb(M, 'gold', (0.15, 0.006, 0.1), (0, -0.012, 1.55), 0.002), rb(M, 'paper', (0.13, 0.002, 0.08), (0, -0.0158, 1.55), 0.0005)]
        T += [rb(M, 'black', (0.09 - 0.02 * k, 0.0008, 0.007), (0, -0.0172, 1.572 - k * 0.018), 0.0002) for k in range(3)]
        P += [at(o, (s * (W / 2 + 0.008), 0, 0), RZ(90 * s)) for o in T]
    P += [rb(M, 'dkoak', (W - 0.07, 0.014, H - 0.1), (0, 0, H / 2)), rb(M, 'dkoak', (W + 0.06, d + 0.06, 0.03), (0, 0, H))]
    for q in (0, 1):
        T = [mould(M, 'dkoak', -W / 2 - 0.02, W / 2 + 0.02, -d / 2, H - 0.1, CORN[:7] + [(0.062, 0.085), (0, 0.085)]), rb(M, 'dkoak', (W, 0.03, 0.12), (0, -d / 2 + 0.02, 0.06))]
        for h in (0, 1):
            xa = -W / 2 + 0.035 if h == 0 else 0.012
            xb = -0.012 if h == 0 else W / 2 - 0.035
            for j in range(6):
                z = 0.14 + j * 0.355
                if h == 0:
                    T.append(rb(M, 'dkoak', (W - 0.07, d / 2 - 0.02, 0.022), (0, -d / 4 + 0.004, z), 0.004))
                T += spines(M, xa, xb - (0.25 if (j * 3 + h + q) % 5 == 1 else 0), -d / 4 - 0.02, z + 0.011, 0.31, 100 * q + 10 * j + h, 0.19)
        T.append(rb(M, 'dkoak', (0.024, d / 2 - 0.02, H - 0.16), (0, -d / 4 + 0.004, H / 2 + 0.02), 0.004))
        P += T if not q else [at(o, (0, 0, 0), RZ(180)) for o in T]
    return P, 'university library stack', {'origin': (0, 0, 0)}


def b_bookwall():
    """a wall of books: a panelled cupboard base, five shelves between fluted pilasters, a deep cornice, the ladder on its brass rail"""
    M, P = Lz(), []
    W, H, d = 3.0, 3.35, 0.42
    P += [rb(M, 'dkoak', (W, 0.02, H), (0, d - 0.01, H / 2)), rb(M, 'dkoak', (W, d, 0.03), (0, d / 2, 0.88), 0.01), mould(M, 'dkoak', -W / 2, W / 2, 0.0, 0.0, PLIN), rb(M, 'dkoak', (W, d - 0.02, 0.8), (0, d / 2 + 0.02, 0.47))]
    for k in range(4):
        P += panel(M, 'dkoak', 0.7, 0.68, -1.095 + k * 0.73, 0.004, 0.16)
        P.append(turned(M, 'gold', [(0, 0), (0.007, 0), (0.006, 0.014), (0.015, 0.024), (0.012, 0.034), (0, 0.037)], (-1.095 + k * 0.73 + (0.29 if k % 2 == 0 else -0.29), -0.008, 0.55), RX(90), 14))
    for x in (-W / 2 + 0.06, 0, W / 2 - 0.06):
        P += [rb(M, 'dkoak', (0.12, d - 0.06, H - 1.0), (x, d / 2 + 0.03, 0.9 + (H - 1.0) / 2)), rb(M, 'dkoak', (0.15, 0.04, 0.07), (x, 0.045, 0.94), 0.008), rb(M, 'dkoak', (0.15, 0.04, 0.06), (x, 0.045, H - 0.19), 0.008)]
        for k in range(4):
            P.append(tube('fl', [(x - 0.036 + k * 0.024, 0.058, 1.0), (x - 0.036 + k * 0.024, 0.058, H - 0.26)], radius=0.0075, mat=M['dkoak'], res=1, bevel_res=2))
    for h in (0, 1):
        xa, xb = (-W / 2 + 0.125, -0.065) if h == 0 else (0.065, W / 2 - 0.125)
        for j in range(6):
            z = 0.9 + j * 0.375
            if j:
                P.append(rb(M, 'dkoak', (xb - xa, d - 0.1, 0.024), ((xa + xb) / 2, d / 2 + 0.03, z), 0.004))
            P += spines(M, xa + 0.005, xb - (0.3 if (j + 2 * h) % 4 == 2 else 0.005), 0.18, z + 0.012, 0.32, 900 + 10 * j + h, 0.2)
    P += [mould(M, 'dkoak', -W / 2 - 0.03, W / 2 + 0.03, 0.05, H - 0.14, [(a * 1.6, b * 1.3) for a, b in CORN]), rb(M, 'dkoak', (W, d - 0.05, 0.03), (0, d / 2 + 0.025, H - 0.015))]
    P.append(pipe(M, 'gold', [(-W / 2 + 0.05, -0.03, 2.72), (W / 2 - 0.05, -0.03, 2.72)], 0.012))
    for x in (-1.44, 0, 1.44):
        P.append(pipe(M, 'gold', [(x, -0.03, 2.72), (x, 0.05, 2.72)], 0.008))
    lx = 0.78                                                # the ladder, hooked over the rail, on two small wheels
    for s in (-1, 1):
        P += [tube('la', [(lx + s * 0.21, -0.62, 0.04), (lx + s * 0.19, -0.05, 2.74)], radius=0.019, mat=M['dkoak'], res=1, bevel_res=3),
              tube('hk', [(lx + s * 0.19, -0.05, 2.7), (lx + s * 0.19, -0.05, 2.76), (lx + s * 0.19, -0.02, 2.77), (lx + s * 0.19, -0.005, 2.73)], radius=0.007, mat=M['gold'], res=4, bevel_res=2),
              turned(M, 'black', [(0, -0.012), (0.036, -0.012), (0.04, -0.006), (0.04, 0.006), (0.036, 0.012), (0, 0.012)], (lx + s * 0.235, -0.625, 0.04), RY(90), 20)]
    for k in range(8):
        t = (0.3 + k * 0.31) / 2.7
        P.append(rb(M, 'dkoak', (0.39, 0.085, 0.022), (lx, -0.62 + 0.57 * t, 0.04 + 2.7 * t), 0.006))
    return P, 'wall of books with its ladder', {'origin': (0, 0, 0)}


def b_rtable():
    """a long reading table: turned legs on a moulded plinth rail, a leather-edged top, three banker's lamps, six chairs, books left open"""
    M, P = Lz(), []
    W, d, h = 3.2, 1.15, 0.76
    P += [soft(M, 'dkoak', (W, d, 0.04), (0, 0, h - 0.02), 0.014, 0.12)]
    for s in (-1, 1):
        P.append(rb(M, 'leather', (W - 0.3, 0.36, 0.003), (0, s * 0.34, h + 0.0012), 0.001))
        P.append(rb(M, 'gilt', (W - 0.27, 0.004, 0.0036), (0, s * 0.155, h + 0.001), 0.001))
        P.append(rb(M, 'gilt', (W - 0.27, 0.004, 0.0036), (0, s * 0.525, h + 0.001), 0.001))
        P.append(rb(M, 'dkoak', (W - 0.24, 0.026, 0.1), (0, s * (d / 2 - 0.1), h - 0.09)))
    leg = [(0, 0), (0.05, 0), (0.05, 0.05), (0.032, 0.07), (0.028, 0.1), (0.045, 0.2), (0.05, 0.3), (0.036, 0.42), (0.03, 0.45), (0.045, 0.47), (0.045, 0.49), (0.03, 0.51), (0.05, 0.56), (0.05, 0.72), (0, 0.72)]
    for x in (-W / 2 + 0.16, 0, W / 2 - 0.16):
        P.append(rb(M, 'dkoak', (0.026, d - 0.22, 0.1), (x, 0, h - 0.09)))
        for y in (-1, 1):
            P.append(turned(M, 'dkoak', leg, (x, y * (d / 2 - 0.12), 0), segs=20))
        P.append(rb(M, 'dkoak', (0.05, d - 0.3, 0.05), (x, 0, 0.12), 0.01))
    P.append(rb(M, 'dkoak', (W - 0.34, 0.07, 0.045), (0, 0, 0.12), 0.01))
    for x in (-1.05, 0, 1.05):
        P += lamp(M, x, 0, h)
    for i, x in enumerate((-1.05, 0, 1.05)):
        P += chair(M, x, 0.80, 0 if i != 1 else 9) + chair(M, x, -0.80, 180 if i else 170)
    P += openbook(M, -1.03, -0.36, h + 0.003, 182, 1, 'red') + openbook(M, 0.02, 0.34, h + 0.003, 4, 1.05, 'navy') + openbook(M, 1.12, 0.33, h + 0.003, -8, 0.95, 'green2')
    z = h + 0.003
    for k, (m, t) in enumerate((('navy', 0.035), ('red', 0.028), ('manila', 0.022))):
        P += book(M, -0.62, 0.3, z, 0.17, 0.24, t, m, 12 - 9 * k)
        z += t
    P += book(M, 0.6, -0.36, h + 0.003, 0.16, 0.22, 0.03, 'teal', 74) + [sheet(M, 'white', 0.21, 0.29, (0.98, -0.35, h + 0.004), 6), at(turned(M, 'yellow', [(0, 0), (0.0035, 0.012), (0.0035, 0.15), (0, 0.152)], (0, 0, 0), RX(90), 8), (1.12, -0.32, h + 0.008), RZ(25))]
    return P, 'long library reading table', {'origin': (0, 0, 0)}


def b_circ():
    """the circulation desk: a bowed panelled counter with a marble top, LIBRARY in gilt letters, two screens, a stamp, books on a cart shelf"""
    M, P = Lz(), []
    n, R, a0 = 7, 4.2, 0.42
    pt = lambda a, r: (r * math.sin(a), R - r * math.cos(a))
    for i in range(n):
        a, b = -a0 + 2 * a0 * i / n, -a0 + 2 * a0 * (i + 1) / n
        m = (a + b) / 2
        x, y = pt(m, R)
        w = 2 * R * math.sin((b - a) / 2)
        T = panel(M, 'dkoak', w - 0.05, 0.78, 0, 0.012, 0.14) + [rb(M, 'dkoak', (0.06, 0.05, 0.98), (w / 2, 0.005, 0.52), 0.008), mould(M, 'dkoak', -w / 2, w / 2, 0.01, 0, PLIN), mould(M, 'dkoak', -w / 2, w / 2, 0.012, 0.93, CORN), rb(M, 'dkoak', (w + 0.01, 0.03, 1.0), (0, 0.035, 0.52))]
        P += [at(o, (x, y, 0), RZ(math.degrees(m))) for o in T]
    A = [-a0 - 0.02 + (2 * a0 + 0.04) * i / 28 for i in range(29)]
    sec = [(R + 0.07, 1.04), (R + 0.085, 1.055), (R + 0.07, 1.078), (R - 0.36, 1.078), (R - 0.37, 1.06), (R - 0.36, 1.04)]
    P.append(loft('top', [[(*pt(a, r), z) for r, z in sec] for a in A], M['stone'], closed=True, cap_start=True, cap_end=True, smooth=False))
    sec = [(R - 0.2, 0.73), (R - 0.2, 0.76), (R - 0.92, 0.76), (R - 0.92, 0.73)]
    P.append(loft('wk', [[(*pt(a, r), z) for r, z in sec] for a in A], M['dkoak'], closed=True, cap_start=True, cap_end=True, smooth=False))
    for s in (-1, 1):
        x, y = pt(s * (a0 - 0.02), R - 0.5)
        P.append(rb(M, 'dkoak', (0.035, 0.86, 1.03), (x, y, 0.515), 0.004, RZ(math.degrees(s * a0))))
        x, y = pt(s * 0.2, R - 0.52)
        P += monitor(M, x, y, 0.76, 0.5, 180 + math.degrees(s * 0.2)) + keyboard(M, *pt(s * 0.2, R - 0.76), 0.76, 180 + math.degrees(s * 0.2))
    for i, c in enumerate('LIBRARY'):                        # bent round the front, letter by letter
        a = -0.15 + 0.05 * i
        x, y = pt(a, R + 0.02)
        P.append(at(letters(c, 0.17, M['gilt'], (0, 0, 0), depth=0.01, bevel=0.002), (x, y, 0.5), RZ(math.degrees(a))))
    x, y = pt(0.02, R - 0.14)
    P += [turned(M, 'gold', [(0, 0), (0.045, 0), (0.045, 0.006), (0.036, 0.022), (0.012, 0.04), (0.006, 0.043), (0.007, 0.052), (0, 0.055)], (x, y, 1.078), segs=24)]
    z = 1.078
    for k, (m, t) in enumerate((('red', 0.04), ('navy', 0.03), ('green2', 0.034), ('manila', 0.024))):
        P += book(M, *pt(-0.3, R - 0.15), z, 0.17, 0.24, t, m, 14 - 11 * k)
        z += t
    P += lamp(M, *pt(0.33, R - 0.16), 1.078)
    return P, 'library circulation desk', {'origin': (0, 0, 0)}


def b_card():
    """the old card catalogue: thirty-six oak drawers with brass pulls and label frames on a turned stand, one drawer left open"""
    M, P = Lz(), []
    W, d = 1.5, 0.45
    P += [rb(M, 'dkoak', (W, d, 0.86), (0, 0, 1.0), 0.008), rb(M, 'dkoak', (W + 0.06, d + 0.05, 0.03), (0, 0, 1.445), 0.01), mould(M, 'dkoak', -W / 2 - 0.02, W / 2 + 0.02, -d / 2, 0.55, PLIN[:3] + [(0, 0.1)])]
    for x in (-1, 1):
        for y in (-1, 1):
            P.append(turned(M, 'dkoak', [(0, 0), (0.026, 0), (0.03, 0.03), (0.02, 0.06), (0.032, 0.3), (0.038, 0.42), (0.026, 0.47), (0.036, 0.5), (0.036, 0.57), (0, 0.57)], (x * (W / 2 - 0.07), y * (d / 2 - 0.06), 0), segs=18))
    for i in range(6):
        for j in range(6):
            x, z = -W / 2 + 0.13 + i * 0.248, 0.715 + j * 0.128
            o = 0.2 if (i, j) == (3, 3) else 0
            P += [rb(M, 'dkoak', (0.236, 0.018 + o, 0.118), (x, -d / 2 - 0.004 - o / 2, z), 0.004), rb(M, 'gold', (0.09, 0.003, 0.044), (x, -d / 2 - 0.0145 - o, z + 0.022), 0.001), rb(M, 'paper', (0.078, 0.002, 0.032), (x, -d / 2 - 0.0156 - o, z + 0.022), 0.0004),
                  turned(M, 'gold', [(0, 0), (0.006, 0), (0.005, 0.012), (0.012, 0.02), (0.009, 0.028), (0, 0.03)], (x, -d / 2 - 0.013 - o, z - 0.03), RX(90), 12)]
            if o:
                P += [rb(M, 'paper', (0.2, 0.0012, 0.1), (x, -d / 2 - 0.02 - k * 0.011, z + 0.022 + 0.004 * (k % 3)), 0.0002) for k in range(15)]
    P += book(M, -0.45, 0.02, 1.46, 0.2, 0.27, 0.05, 'red', 8) + book(M, -0.45, 0.02, 1.51, 0.18, 0.25, 0.04, 'navy', -12) + lamp(M, 0.42, 0.03, 1.46)
    return P, 'card catalogue', {'origin': (0, 0, 0)}


LAND = [(-100, 45, 26, 16), (-95, 62, 30, 9), (-80, 35, 12, 9), (-102, 22, 9, 8), (-60, -8, 16, 15), (-65, -32, 9, 16), (-42, 72, 13, 9), (18, 12, 17, 14), (22, -12, 12, 18), (8, 48, 10, 6), (22, 54, 14, 9), (45, 58, 24, 11), (75, 52, 26, 13), (100, 62, 34, 10), (105, 35, 16, 13), (78, 20, 7, 11), (48, 25, 10, 9), (134, -25, 16, 10), (114, 0, 10, 4)]


def b_globe():
    """a library floor globe: raised continents on a deep blue sea, a brass meridian, an oak horizon ring on four turned legs"""
    M, P = Lz(), []
    r, cz = 0.36, 0.86
    T = [turned(M, 'ocean', [(0, -r)] + [(r * math.cos(t), r * math.sin(t)) for t in [-math.pi / 2 + math.pi * k / 32 for k in range(1, 32)]] + [(0, r)], (0, 0, 0), segs=56)]
    rnd = R0(5)
    for lo, la, a, b in LAND:                                 # each land mass a low cap on the sphere with a broken coast
        rg = []
        J = [rnd.uniform(0.72, 1.15) for _ in range(22)]
        for q, k in ((1.0, 1.0), (0.94, 1.009), (0.6, 1.013), (0.2, 1.015)):
            g = []
            for i in range(22):
                t = TAU * i / 22
                lt = math.radians(la + b * q * J[i] * math.sin(t))
                ln = math.radians(lo + a * q * J[i] * math.cos(t))
                g.append((r * k * math.cos(lt) * math.cos(ln), r * k * math.cos(lt) * math.sin(ln), r * k * math.sin(lt)))
            rg.append(g)
        T.append(loft('ld', rg, M['land'], closed=True, cap_end=True))
    for la in (-60, -30, 0, 30, 60):
        t = math.radians(la)
        T.append(tube('pa', [(r * 1.002 * math.cos(t) * math.cos(TAU * k / 40), r * 1.002 * math.cos(t) * math.sin(TAU * k / 40), r * math.sin(t)) for k in range(40)], radius=0.0012, mat=M['gold'], res=1, bevel_res=0, closed=True))
    P += [at(o, (0, 0, cz), RY(23)) for o in T]
    ringp = lambda R1, k=48: [(R1 * math.cos(TAU * i / k), 0, R1 * math.sin(TAU * i / k)) for i in range(k)]
    P.append(at(tube('mer', ringp(r + 0.035), radius=0.009, mat=M['gold'], res=1, bevel_res=2, closed=True), (0, 0, cz)))
    P.append(turned(M, 'dkoak', [(r + 0.055, 0), (r + 0.15, 0), (r + 0.16, 0.01), (r + 0.15, 0.028), (r + 0.055, 0.028), (r + 0.055, 0)], (0, 0, cz - 0.014), segs=56))
    for k in range(4):
        a = TAU * (k + 0.5) / 4
        x, y = (r + 0.1) * math.cos(a), (r + 0.1) * math.sin(a)
        P.append(turned(M, 'dkoak', [(0, 0), (0.02, 0), (0.03, 0.03), (0.018, 0.07), (0.026, 0.18), (0.024, 0.2), (0.036, 0.22), (0.026, 0.25), (0.036, 0.5), (0.03, 0.66), (0.042, 0.7), (0.026, 0.74), (0.036, 0.8), (0.036, 0.85), (0, 0.85)], (x, y, 0), segs=20))
        P.append(tube('sx', [(x, y, 0.22), (0, 0, 0.2)], radius=0.014, mat=M['dkoak'], res=1, bevel_res=2))
    P += [turned(M, 'dkoak', [(0, 0.12), (0.03, 0.13), (0.055, 0.17), (0.055, 0.23), (0.03, 0.27), (0.02, 0.4), (0.012, 0.45), (0, 0.46)], (0, 0, 0), segs=24)]
    return P, 'library floor globe', {'origin': (0, 0, 0)}


def b_carrel():
    """a study carrel: high oak sides, a shelf of books over the desk, a strip light under it, a laptop and notes, the chair"""
    M, P = Lz(), []
    W, d, H = 1.05, 0.68, 1.34
    for s in (-1, 1):
        g = [(s * W / 2, d / 2, 0), (s * W / 2, -d / 2 + 0.06, 0), (s * W / 2, -d / 2 + 0.06, 0.7), (s * W / 2, -d / 2, 0.76), (s * W / 2, -d / 2 + 0.02, 0.95), (s * W / 2, -0.06, H), (s * W / 2, d / 2, H)]
        P.append(loft('sd', [g, [(x - s * 0.028, y, z) for x, y, z in g]], M['dkoak'], closed=True, cap_start=True, cap_end=True, smooth=False))
    P += [rb(M, 'dkoak', (W - 0.05, 0.02, 0.98), (0, d / 2 - 0.012, 0.85)), rb(M, 'dkoak', (W - 0.05, d - 0.03, 0.032), (0, -0.01, 0.745), 0.008), rb(M, 'baize', (W - 0.16, 0.42, 0.003), (0, -0.1, 0.7625), 0.001), rb(M, 'dkoak', (W - 0.05, 0.24, 0.022), (0, d / 2 - 0.13, 1.1)), rb(M, 'dkoak', (W - 0.05, 0.02, 0.05), (0, d / 2 - 0.25, 1.085)), rb(M, 'bright', (0.7, 0.03, 0.012), (0, d / 2 - 0.2, 1.083))]
    P += spines(M, -W / 2 + 0.05, W / 2 - 0.22, d / 2 - 0.12, 1.112, 0.22, 77, 0.16)
    T = [soft(M, 'steel', (0.32, 0.22, 0.014), (0, 0, 0.007), 0.005, 0.03), rb(M, 'black', (0.28, 0.1, 0.002), (0, 0.035, 0.0145), 0.0005), at(soft(M, 'steel', (0.32, 0.008, 0.21), (0, 0, 0.105), 0.003, 0.03), (0, 0.11, 0.012), RX(-16)), at(rb(M, 'screen', (0.3, 0.002, 0.185), (0, -0.0055, 0.107), 0.0004), (0, 0.11, 0.012), RX(-16))]
    P += move(T, 0.1, -0.08, 0.764, -4) + [sheet(M, 'white', 0.21, 0.29, (-0.28, -0.12, 0.765), 8)] + D.lines(M, -0.28, 0, 0, 0.0, 0) + chair(M, 0.05, -0.62, 176)
    return P, 'study carrel', {'origin': (0, 0, 0)}


def b_wing():
    """a leather wing chair: buttoned back, rolled arms, brass nails, turned feet"""
    M, P = Lz(), []
    P += [soft(M, 'leather', (0.62, 0.62, 0.2), (0, 0.02, 0.27), 0.05), soft(M, 'leather', (0.54, 0.58, 0.15), (0, -0.04, 0.42), 0.06)]
    back = softbox('bk', (0.62, 0.17, 0.74), radius=0.07, step=0.03, mat=M['leather'])
    P.append(at(back, (0, 0.3, 0.80), RX(-9)))
    for i in range(3):
        for j in range(3 if i != 1 else 4):
            P.append(at(turned(M, 'leather', [(0, 0), (0.015, 0), (0.013, 0.008), (0, 0.011)], (0, 0, 0), RX(90), 14), ((i - 1) * 0.17, 0.215 + 0.13 * (0.62 + j * 0.15 - 0.6 + (0 if i == 1 else 0.075)), 0.62 + j * 0.15 + (0 if i == 1 else 0.075))))
    for s in (-1, 1):
        P += [soft(M, 'leather', (0.12, 0.66, 0.36), (s * 0.35, 0.02, 0.36), 0.05), at(softbox('ar', (0.15, 0.66, 0.15), radius=0.07, step=0.03, mat=M['leather']), (s * 0.355, 0.01, 0.57)), at(softbox('wg', (0.09, 0.3, 0.5), radius=0.042, step=0.03, mat=M['leather']), (s * 0.335, 0.2, 0.90), RZ(s * 12) @ RX(-9))]
        for y in (-0.24, 0.27):
            P.append(turned(M, 'dkoak', [(0, 0), (0.017, 0), (0.026, 0.05), (0.03, 0.1), (0.022, 0.12), (0.034, 0.14), (0.034, 0.18), (0, 0.18)], (s * 0.29, y, 0), segs=18))
        for k in range(10):
            a = TAU * k / 10
            P.append(turned(M, 'gold', [(0, 0), (0.006, 0), (0, 0.005)], (s * 0.355 + 0.03 * math.cos(a), -0.3125, 0.57 + 0.03 * math.sin(a)), RX(90), 8))
    P += [turned(M, 'gold', [(0, 0), (0.0055, 0), (0, 0.005)], (-0.27 + k * 0.027, -0.2895, 0.245), RX(90), 8) for k in range(21)]
    return P, 'leather wing chair', {'origin': (0, 0, 0)}


def b_case():
    """a table display case: an illuminated manuscript open on velvet, a rolled map, a seal, under glass on turned legs"""
    M, P = Lz(), []
    W, d = 1.5, 0.8
    P += [rb(M, 'dkoak', (W, d, 0.12), (0, 0, 0.8), 0.01), rb(M, 'crimson', (W - 0.08, d - 0.08, 0.01), (0, 0, 0.863))]
    for x in (-1, 1):
        for y in (-1, 1):
            P.append(turned(M, 'dkoak', [(0, 0), (0.024, 0), (0.032, 0.04), (0.02, 0.08), (0.03, 0.4), (0.038, 0.6), (0.026, 0.65), (0.038, 0.69), (0.038, 0.75), (0, 0.75)], (x * (W / 2 - 0.07), y * (d / 2 - 0.07), 0), segs=18))
            P.append(rb(M, 'gold', (0.018, 0.018, 0.26), (x * (W / 2 - 0.012), y * (d / 2 - 0.012), 0.99)))
    for y in (-1, 1):
        P += [rb(M, 'gold', (W, 0.018, 0.018), (0, y * (d / 2 - 0.012), 1.125)), rb(M, 'case', (W - 0.04, 0.005, 0.25), (0, y * (d / 2 - 0.012), 0.99), 0.001)]
    for x in (-1, 1):
        P += [rb(M, 'gold', (0.018, d, 0.018), (x * (W / 2 - 0.012), 0, 1.125)), rb(M, 'case', (0.005, d - 0.04, 0.25), (x * (W / 2 - 0.012), 0, 0.99), 0.001)]
    P.append(rb(M, 'case', (W - 0.02, d - 0.02, 0.006), (0, 0, 1.13), 0.001))
    P += [at(soft(M, 'crimson', (0.62, 0.42, 0.05), (0, 0, 0), 0.02, 0.05), (-0.25, 0, 0.9), RX(12))]
    T = openbook(M, 0, 0, 0, 0, 1.6, 'leather') + [rb(M, 'gilt', (0.055, 0.055, 0.0012), (-0.19, 0.1, 0.0246), 0.0004), rb(M, 'red', (0.038, 0.038, 0.0016), (-0.19, 0.1, 0.025), 0.0004)]
    T += [rb(M, 'gilt', (0.006, 0.3, 0.0012), (0.215, 0, 0.0245), 0.0004)] + [rb(M, ('red', 'blue', 'gilt')[k % 3], (0.012, 0.012, 0.0014), (0.215, -0.13 + k * 0.037, 0.025), 0.0004) for k in range(8)]
    P += [at(o, (-0.25, 0, 0.93), RX(12)) for o in T]
    P += [at(turned(M, 'paper', [(0, 0), (0.022, 0), (0.022, 0.46), (0, 0.46)], (0, 0, 0), RY(90), 20), (0.18, 0.18, 0.89)), rb(M, 'paper', (0.42, 0.24, 0.0015), (0.4, 0.05, 0.87), 0.0004)]
    P += [tube('cst', [(0.24 + 0.032 * k, 0.04 + 0.05 * math.sin(k * 1.3) + 0.02 * math.cos(k * 2.9), 0.8715) for k in range(11)], radius=0.0012, mat=M['dkoak'], res=4, bevel_res=1)]
    P += [turned(M, 'red', [(0, 0), (0.034, 0), (0.036, 0.006), (0.026, 0.01), (0.024, 0.007), (0, 0.008)], (0.4, -0.2, 0.868), segs=24), rb(M, 'gold', (0.2, 0.06, 0.004), (-0.25, -0.3, 0.872))]
    return P, 'rare book display case', {'origin': (0, 0, 0)}


def _noise(rng, n, u, v, octv=5, ax=1.0, ay=1.0):
    """smooth fractal noise 0..1 sampled at u, v"""
    out, amp, tot = 0, 1.0, 0.0
    for o in range(octv):
        k = n * 2 ** o
        g = rng.random((k + 3, k + 3)).astype(np.float32)
        x, y = (u * ax * k) % (k + 1), (v * ay * k) % (k + 1)
        xi, yi = x.astype(int), y.astype(int)
        fx, fy = x - xi, y - yi
        fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
        out = out + amp * ((g[yi, xi] * (1 - fx) + g[yi, xi + 1] * fx) * (1 - fy) + (g[yi + 1, xi] * (1 - fx) + g[yi + 1, xi + 1] * fx) * fy)
        tot += amp
        amp *= 0.5
    return out / tot


def _scene(i, u, v):
    """what the painting shows (v up): 1 the hills at sunset over a river, 2 a mountain lake, 3 ships off a stormy coast, 4 an avenue in autumn"""
    r = np.random.default_rng(40 + i)
    c3 = lambda *a: np.array(a, np.float32)[None, None, :]
    mixc = lambda a, b, t: a * (1 - t[..., None]) + b * t[..., None]
    st = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))
    pal = {1: ((0.96, 0.72, 0.38), (0.25, 0.34, 0.50), (0.99, 0.86, 0.62)), 2: ((0.86, 0.84, 0.76), (0.30, 0.45, 0.62), (0.97, 0.95, 0.90)), 3: ((0.70, 0.68, 0.58), (0.16, 0.21, 0.28), (0.88, 0.82, 0.66)), 4: ((0.93, 0.82, 0.60), (0.48, 0.58, 0.66), (0.99, 0.93, 0.78))}[i]
    hz = {1: 0.42, 2: 0.40, 3: 0.36, 4: 0.36}[i]
    img = mixc(c3(*pal[0]), c3(*pal[1]), st(hz, 1.0, v))
    cl = _noise(r, 3, u, v * 2.4, 6)
    img = mixc(img, c3(*pal[2]), st(0.48, 0.72, cl) * 0.8 * st(hz, hz + 0.2, v))
    img = mixc(img, c3(*pal[1]) * 0.72, st(0.55, 0.8, _noise(r, 3, u + 0.31, v * 2.2 + 0.1, 5)) * 0.65 * st(hz + 0.1, 0.95, v))
    sx, sy = {1: (0.64, 0.50), 2: (0.2, 0.86), 3: (0.32, 0.66), 4: (0.5, 0.52)}[i]
    d = np.sqrt((u - sx) ** 2 * 1.9 + (v - sy) ** 2)
    img = mixc(img, c3(1.0, 0.93, 0.70), np.exp(-(d / 0.055) ** 2) * (0.95 if i == 1 else 0.6))
    img = mixc(img, c3(1.0, 0.82, 0.50), np.exp(-(d / 0.26) ** 2) * 0.45)
    line = lambda n, base, amp, o=5: base + amp * (_noise(r, n, u, np.zeros_like(u), o) - 0.5)
    def ridge(h, col, hi, tex=8, haze=0.0):
        nonlocal img
        m = np.clip((h - v) * 90, 0, 1) * (v > hz - 0.02)
        t = _noise(r, tex, u, v * 1.6, 4)
        k = mixc(c3(*col), c3(*hi), st(0.42, 0.66, t))
        k = k * (1 - haze) + c3(*pal[0]) * haze
        img = mixc(img, k, m)
    if i == 1:
        ridge(line(3, 0.56, 0.20), (0.36, 0.36, 0.48), (0.56, 0.46, 0.46), haze=0.35)
        ridge(line(4, 0.49, 0.16), (0.20, 0.26, 0.24), (0.52, 0.42, 0.24), haze=0.08)
    if i == 2:
        pk = np.maximum.reduce([0.86 - np.abs(u - 0.62) * 1.15, 0.72 - np.abs(u - 0.30) * 0.95, 0.68 - np.abs(u - 0.93) * 1.0]) + 0.10 * (_noise(r, 9, u, v * 0.2, 4) - 0.5)
        ridge(pk, (0.32, 0.37, 0.46), (0.52, 0.52, 0.55), 10, 0.12)
        snow = np.clip((pk - v) * 90, 0, 1) * st(0.56, 0.66, v + 0.16 * (_noise(r, 10, u * 1.5 + v, v, 4) - 0.5)) * st(0.38, 0.52, _noise(r, 7, u * 1.4 + v * 0.8, v, 4))
        img = mixc(img, c3(0.95, 0.95, 0.96), snow)
        tl = line(40, 0.455, 0.075, 2)
        ridge(tl, (0.07, 0.15, 0.11), (0.17, 0.27, 0.16), 26)
    if i == 3:
        ridge(hz - 0.03 + (0.13 + 0.16 * (_noise(r, 4, u, u * 0, 5) - 0.5)) * st(0.46, 0.04, u), (0.20, 0.21, 0.20), (0.40, 0.37, 0.28), 8, 0.12)
    if i == 4:
        ridge(line(5, 0.44, 0.08), (0.42, 0.44, 0.38), (0.66, 0.58, 0.38), haze=0.3)
    if i != 4:                                                # water: the sky turned over, broken up by ripples
        y = np.clip(hz - v, 0, 1)
        rip = (_noise(r, 12, u * 0.6, v * 6, 4) - 0.5) * (0.05 + y * 0.20)
        rows = np.clip(((hz + y * 1.1 + rip) * u.shape[0]).astype(int), 0, u.shape[0] - 1)
        cols = np.clip((u + rip * 0.4) * u.shape[1], 0, u.shape[1] - 1).astype(int)
        w = img[rows, cols] * 0.74 + c3(*pal[1]) * 0.16
        cr = st(0.60, 0.74, _noise(r, 10, u * 0.5, v * (5 if i != 3 else 3.2), 5))
        w = mixc(w, c3(*pal[2]), cr * (0.45 if i != 3 else 0.8))
        if i == 3:
            w = mixc(w, c3(0.07, 0.15, 0.17), st(0.44, 0.30, _noise(r, 5, u, v * 3, 4)) * 0.75)
        img = mixc(img, w, (v < hz).astype(np.float32))
    if i == 1:                                                # the near bank, reeds and a leaning oak
        bk = 0.15 + 0.13 * st(0.5, 0.0, u) + 0.04 * (_noise(r, 12, u, u * 0, 4) - 0.5)
        img = mixc(img, mixc(c3(0.10, 0.11, 0.05), c3(0.40, 0.31, 0.10), st(0.4, 0.7, _noise(r, 22, u, v * 0.5, 3))), np.clip((bk - v) * 70, 0, 1))
        tr = np.clip(1 - np.abs(u - (0.17 + 0.05 * np.sin(v * 5))) / (0.016 + 0.02 * st(0.45, 0.15, v)), 0, 1) * (v > 0.15) * (v < 0.72)
        img = mixc(img, c3(0.12, 0.08, 0.05), np.clip(tr * 4, 0, 1))
        lf = np.exp(-(((u - 0.18) / 0.20) ** 2 + ((v - 0.76) / 0.19) ** 2) * 1.3) * (0.5 + _noise(r, 12, u, v, 4))
        img = mixc(img, mixc(c3(0.13, 0.15, 0.06), c3(0.62, 0.44, 0.14), st(0.42, 0.66, _noise(r, 18, u, v, 3))), st(0.47, 0.55, lf))
    if i == 2:
        bk = 0.10 + 0.10 * st(0.55, 1.0, u) + 0.03 * (_noise(r, 14, u, u * 0, 4) - 0.5)
        img = mixc(img, mixc(c3(0.16, 0.18, 0.11), c3(0.52, 0.48, 0.32), st(0.42, 0.68, _noise(r, 20, u, v, 3))), np.clip((bk - v) * 70, 0, 1))
        for q, hgt in ((0.88, 0.62), (0.96, 0.50), (0.80, 0.40)):   # three tall pines
            e = (hgt - v) / (hgt - 0.12)
            m = (np.abs(u - q) < 0.062 * np.clip(e, 0, 1) * (0.45 + 0.85 * ((e * 9) % 1)) + 0.002) * (v > 0.12) * (v < hgt)
            img = mixc(img, mixc(c3(0.04, 0.10, 0.07), c3(0.16, 0.27, 0.15), st(0.45, 0.7, _noise(r, 30, u, v, 2))), m.astype(np.float32))
    if i == 3:
        for q, b, s in ((0.60, 0.29, 1.0), (0.83, 0.35, 0.45)):   # two ships under sail
            X, Y = (u - q) / s, (v - b) / s
            hull = (np.abs(X) < 0.105 + Y * 0.35) & (Y > -0.012) & (Y < 0.05) & (Y < 0.032 + X * X * 1.2)
            img = mixc(img, c3(0.13, 0.08, 0.05), hull.astype(np.float32))
            for mx, mh in ((-0.062, 0.24), (0.0, 0.30), (0.062, 0.23)):
                img = mixc(img, c3(0.12, 0.08, 0.05), ((np.abs(X - mx) < 0.0032) & (Y > 0) & (Y < mh)).astype(np.float32))
                for lo, hi, wd in ((0.055, 0.135, 0.036), (0.145, 0.205, 0.028), (0.212, 0.262, 0.019)):
                    if hi < mh:
                        t = (Y - lo) / (hi - lo)
                        sail = (t > 0) & (t < 1) & (np.abs(X - mx - 0.012 * np.sin(np.clip(t, 0, 1) * 3.14)) < wd * (1.1 - 0.2 * t))
                        img = mixc(img, mixc(c3(0.62, 0.56, 0.44), c3(0.96, 0.91, 0.78), st(-0.03, 0.03, X - mx)), sail.astype(np.float32))
    if i == 4:                                                # the avenue: a path to the vanishing point, elms in gold either side
        gr = mixc(c3(0.36, 0.34, 0.14), c3(0.70, 0.46, 0.14), st(0.40, 0.68, _noise(r, 14, u, v * 3, 4)))
        img = mixc(img, gr, (v < hz).astype(np.float32))
        e = np.clip(hz - v, 0, 1)
        img = mixc(img, mixc(c3(0.62, 0.53, 0.40), c3(0.86, 0.77, 0.60), st(0.4, 0.65, _noise(r, 9, u, v * 5, 4))), ((np.abs(u - 0.5) < 0.012 + e * 0.62) & (v < hz)).astype(np.float32))
        for k in range(7):
            z = 1.0 / (1 + (6 - k) * 0.62)
            for sd in (-1, 1):
                x0, y0, s = 0.5 + sd * (0.03 + 0.46 * z), hz - 0.30 * z, z
                X, Y = (u - x0) / s, (v - y0) / s
                img = mixc(img, c3(0.16, 0.10, 0.07) * (1 - z) * 0.6 + c3(0.13, 0.08, 0.05), ((np.abs(X - 0.02 * np.sin(Y * 7)) < 0.022 + 0.02 * np.clip(0.1 - Y, 0, 1)) & (Y > 0) & (Y < 0.5)).astype(np.float32))
                lf = np.exp(-((X / 0.27) ** 2 + ((Y - 0.62) / 0.30) ** 2) * 1.2) * (0.5 + _noise(r, 10 + 2 * (6 - k), u, v, 4))
                hue = ((0.86, 0.50, 0.10), (0.78, 0.30, 0.08), (0.90, 0.66, 0.18))[(k + (sd > 0)) % 3]
                img = mixc(img, mixc(c3(*hue) * 0.42, c3(*hue), st(0.38, 0.66, _noise(r, 24, u, v, 3))), st(0.46, 0.56, lf))
                img = mixc(img, c3(0.20, 0.16, 0.08), 0.45 * np.exp(-((X / 0.3) ** 2 + (Y / 0.035) ** 2)))
    return np.clip(img, 0, 1)


def painting(i, size=768):
    """the scene laid down in oil: about thirty thousand brush strokes, broad ones first, each one colour with bristle streaks and a ridge"""
    def fn(u, v):
        src = _scene(i, u, v)
        out = src * 0.9
        rng = np.random.default_rng(900 + i)
        lum = src.mean(-1)
        gy, gx = np.gradient(lum)
        for k in range(3):                                    # smooth the direction field a little
            gx, gy = [(g + np.roll(g, 3, 0) + np.roll(g, -3, 0) + np.roll(g, 3, 1) + np.roll(g, -3, 1)) / 5 for g in (gx, gy)]
        for n, L, W in ((3500, 26, 7), (10000, 14, 4), (17000, 7, 2)):
            px, py = rng.integers(0, size, n), rng.integers(0, size, n)
            jit = rng.normal(0, 0.028, (n, 3)) + rng.normal(0, 0.03, (n, 1))
            for q in range(n):
                x, y = px[q], py[q]
                a = math.atan2(gx[y, x], -gy[y, x]) if abs(gx[y, x]) + abs(gy[y, x]) > 0.004 else rng.normal(0, 0.35)
                R = L + 1
                x0, x1, y0, y1 = max(0, x - R), min(size, x + R + 1), max(0, y - R), min(size, y + R + 1)
                yy, xx = np.mgrid[y0:y1, x0:x1]
                s, t = (xx - x) * math.cos(a) + (yy - y) * math.sin(a), -(xx - x) * math.sin(a) + (yy - y) * math.cos(a)
                m = np.clip((1 - (s / L) ** 4 - (t / W) ** 2) * 2.2, 0, 1)
                br = 1 + 0.055 * np.sin(t * 2.4 + q) + 0.05 * (t / W)
                col = np.clip(src[y, x] + jit[q], 0, 1)
                m = (m * 0.9)[..., None]
                out[y0:y1, x0:x1] = out[y0:y1, x0:x1] * (1 - m) + col * br[..., None] * m
        return out * np.array([0.98, 0.93, 0.83], np.float32) * 0.92                    # a century of varnish
    return C.gen_map('un_oil_v%d_%d' % (3 if i == 3 else 2, i), size, fn)


def b_paint(i=1):
    """an oil landscape in a carved gilt frame with its brass plate and picture light"""
    M, P = Lz(), []
    W, H = 1.6, 1.16
    ring = lambda k, y: [(-W / 2 + k, y, k), (W / 2 - k, y, k), (W / 2 - k, y, H - k), (-W / 2 + k, y, H - k)]
    P.append(loft('fr', [ring(0, 0), ring(0, -0.03), ring(0.02, -0.055), ring(0.045, -0.05), ring(0.06, -0.03), ring(0.09, -0.036), ring(0.105, -0.02), ring(0.11, -0.012)], M['gilt'], closed=True, smooth=False))
    for x in (-1, 1):
        for z in (0, 1):
            for k in range(5):                                # acanthus corners
                a = math.radians(45 + (k - 2) * 26)
                P.append(at(soft(M, 'gilt', (0.026, 0.022, 0.085), (0, 0, 0.03), 0.01, 0.02), (x * (W / 2 - 0.05), -0.05, H * z + (0.05 if not z else -0.05)), RY(math.degrees(math.atan2(-x * math.cos(a), (1 if not z else -1) * math.sin(a))))))
        for k in range(9):                                    # a run of beads down each side
            P.append(turned(M, 'gilt', [(0, 0), (0.009, 0), (0.007, 0.006), (0, 0.009)], (x * (W / 2 - 0.075), -0.032, 0.2 + k * (H - 0.4) / 8), RX(90), 10))
    me = bpy.data.meshes.new('cv')
    a, b = W / 2 - 0.105, 0.105
    me.from_pydata([(-a, -0.014, b), (a, -0.014, b), (a, -0.014, H - b), (-a, -0.014, H - b)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name='UVMap')
    for l, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[l].uv = c
    me.materials.append(pbr('un_canvas%d' % i, rough=0.42, coat=0.15, maps={'Color': painting(i)}))
    o = bpy.data.objects.new('cv', me)
    bpy.context.collection.objects.link(o)
    P.append(o)
    P += [rb(M, 'gold', (0.3, 0.006, 0.045), (0, -0.056, 0.03), 0.002), at(letters(('THE EMPIRE RIVER, EVENING', 'THE HIGH LAKE', 'OFF THE POINT', 'COLLEGE WALK, OCTOBER')[i - 1], 0.017, M['black'], (0, 0, 0), depth=0.001, bevel=0.0002), (0, -0.0595, 0.03))]
    P.append(pipe(M, 'gold', [(-0.28, -0.12, H + 0.06), (0.28, -0.12, H + 0.06)], 0.014))
    for s in (-1, 1):
        P.append(tube('pl', [(s * 0.12, -0.12, H + 0.06), (s * 0.12, -0.08, H + 0.09), (s * 0.12, -0.02, H + 0.05), (s * 0.12, -0.01, H - 0.02)], radius=0.005, mat=M['gold'], res=4, bevel_res=2))
    P.append(rb(M, 'bright', (0.5, 0.012, 0.005), (0, -0.115, H + 0.0455), 0.002))
    return P, 'oil landscape %d' % i, {'origin': (0, 0, 0)}


B = {'un_stack': b_stack, 'un_bookwall': b_bookwall, 'un_rtable': b_rtable, 'un_circ': b_circ, 'un_card': b_card, 'un_globe': b_globe, 'un_carrel': b_carrel, 'un_wing': b_wing, 'un_case': b_case,
     **{'un_paint%d' % i: (lambda i=i: b_paint(i)) for i in (1, 2, 3, 4)}}
if __name__ == '__main__':
    import traceback
    want = [a for a in C.args() if a in B] or list(B)
    for nm in want:
        try:
            sys.argv = sys.argv[:sys.argv.index('--') + 1] + [nm] if '--' in sys.argv else sys.argv
            C.run({nm: B[nm]})
        except Exception:
            print('FAILED', nm)
            traceback.print_exc()
