"""Empire International Airport from the outside (src/airport.js places it).
    .tools/blender.sh -b -t 2 --python tools/city/airport.py -- airliner airliner_b bizjet
Aircraft: nose toward -Y (the game's +Z), origin on the ground under the middle of the body. All our own shapes and livery.
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy
import bmesh
import numpy as np
import civic as V
from civic import F, C, ST, box, at, flat, glow, letters, pipe, turned, RX, RY, RZ, TAU, Matrix, Vector
from schools import bake

F.Lazy.MAKE.update({
    'skin': lambda: flat('jet_white', (0.83, 0.84, 0.85), 0.24, coat=0.6), 'belly': lambda: flat('jet_grey', (0.42, 0.45, 0.49), 0.35, coat=0.4),
    'jnavy': lambda: flat('jet_navy', (0.012, 0.035, 0.13), 0.22, coat=0.7), 'jgold': lambda: flat('jet_gold', (0.72, 0.47, 0.13), 0.28, metal=0.7),
    'jteal': lambda: flat('jet_teal', (0.0, 0.25, 0.32), 0.22, coat=0.7), 'jcoral': lambda: flat('jet_coral', (0.86, 0.24, 0.13), 0.28, coat=0.6),
    'jblack': lambda: flat('jet_black', (0.012, 0.013, 0.016), 0.2, coat=0.8), 'wing': lambda: flat('jet_wing', (0.55, 0.58, 0.61), 0.35, metal=0.25),
    'jglass': lambda: flat('jet_glass', (0.012, 0.016, 0.022), 0.05, metal=0.35), 'cabin': lambda: glow('lat_window', (0.16, 0.19, 0.23), (1.0, 0.86, 0.62), 0.5),
    'lip': lambda: flat('jet_lip', (0.75, 0.76, 0.78), 0.16, metal=1.0), 'hot': lambda: flat('jet_exhaust', (0.23, 0.2, 0.18), 0.38, metal=0.9),
    'fan': lambda: flat('jet_fan', (0.1, 0.105, 0.115), 0.3, metal=0.85), 'panel': lambda: flat('jet_panel', (0.3, 0.32, 0.35), 0.5),
    'jrubber': lambda: flat('jet_tyre', (0.02, 0.02, 0.021), 0.85), 'strut': lambda: flat('jet_strut', (0.6, 0.61, 0.62), 0.3, metal=0.6),
    'navr': lambda: glow('neon_red_tail', (0.6, 0.02, 0.01), (1.0, 0.05, 0.02), 0.9), 'navg': lambda: glow('neon_green_nav', (0.02, 0.5, 0.12), (0.05, 1.0, 0.25), 0.9),
})


def interp(T, y):
    """smooth (monotone cubic) read of a table [(y, a, b, …)]"""
    n = len(T)
    if y <= T[0][0]:
        return T[0][1:]
    if y >= T[-1][0]:
        return T[-1][1:]
    i = max(k for k in range(n) if T[k][0] <= y)
    i = min(i, n - 2)
    h = T[i + 1][0] - T[i][0]
    t = (y - T[i][0]) / h
    out = []
    for c in range(1, len(T[0])):
        d = lambda k: (T[k + 1][c] - T[k][c]) / (T[k + 1][0] - T[k][0])

        def m(k):
            if k == 0 or k == n - 1:
                return d(0) if k == 0 else d(n - 2)
            a, b = d(k - 1), d(k)
            return 0 if a * b <= 0 else 2 * a * b / (a + b)
        a, b, ma, mb = T[i][c], T[i + 1][c], m(i) * h, m(i + 1) * h
        out.append((2 * t**3 - 3 * t**2 + 1) * a + (t**3 - 2 * t**2 + t) * ma + (-2 * t**3 + 3 * t**2) * b + (t**3 - t**2) * mb)
    return out


class Body:
    """a fuselage: table of (y, half width, half height, centre z); angle 0 = keel, pi = crown"""
    def __init__(self, T):
        self.T = T
        self.y0, self.y1 = T[0][0], T[-1][0]

    def p(self, y, a, s=1, out=0.0):
        w, h, z = interp(self.T, y)
        return (s * (w + out) * math.sin(a), y, z - (h + out) * math.cos(a))

    def stations(self, n):
        # closer together at the nose, where it curves fastest
        return [self.y0 + (self.y1 - self.y0) * (t ** 1.7 if t < 0.2 else 0.2 ** 1.7 + (t - 0.2) / 0.8 * (1 - 0.2 ** 1.7)) for t in [k / n for k in range(n + 1)]]

    def skin(self, M, bands, n=90):
        """bands(y) -> [(top angle, material, columns), …]: the paint is the skin itself, cut on its own lines"""
        P, ys = [], self.stations(n)
        for s in (-1, 1):
            for b in range(len(bands(0))):
                rings = []
                for y in ys:
                    L = bands(y)
                    a0, a1 = (L[b - 1][0] if b else 0.0), L[b][0]
                    k = L[b][2]
                    rings.append([self.p(y, a0 + (a1 - a0) * j / k, s) for j in range(k + 1)])
                P.append(C.loft('skin', rings, M[bands(0)[b][1]], closed=False))
        return P

    def patch(self, M, m, y0, y1, a0, a1, s=1, out=0.012, ny=3, na=3, r=0.0):
        """a piece lying on the skin; r rounds its corners (share of the smaller side)"""
        rings = []
        for i in range(ny + 1):
            v = i / ny
            e = 0.0
            if r:
                q = min(v, 1 - v) / r
                e = 0 if q >= 1 else (1 - math.sqrt(max(0.0, 1 - (1 - q) ** 2))) * 0.5
            rings.append([self.p(y0 + (y1 - y0) * v, a0 + (a1 - a0) * (e + (1 - 2 * e) * j / na), s, out) for j in range(na + 1)])
        return C.loft('pt', rings, M[m], closed=False)

    def pane(self, M, m, q, s, out=0.014, n=8, r=0.0):
        """a four-cornered pane on the skin; q = (y, angle) round its edge"""
        rings = []
        for i in range(n + 1):
            v = i / n
            e = 0.5 * (abs(2 * v - 1) ** 9) * 0.10
            row = []
            for j in range(n + 1):
                u = e + (1 - 2 * e) * j / n
                y, a = (q[0][k] * (1 - u) * (1 - v) + q[1][k] * u * (1 - v) + q[2][k] * u * v + q[3][k] * (1 - u) * v for k in (0, 1))
                row.append(self.p(y, a, s, out))
            rings.append(row)
        return C.loft('pa', rings, M[m], closed=False)

    def frame(self, M, m, y0, y1, a0, a1, s, wd=0.03, out=0.014):
        """the shut line round a door"""
        w, h, _ = interp(self.T, (y0 + y1) / 2)
        da = wd / h
        return [self.patch(M, m, y0, y1, a0, a0 + da, s, out, 4, 1), self.patch(M, m, y0, y1, a1 - da, a1, s, out, 4, 1),
                self.patch(M, m, y0, y0 + wd, a0, a1, s, out, 1, 8), self.patch(M, m, y1 - wd, y1, a0, a1, s, out, 1, 8)]

    def text(self, M, m, t, size, y, z, s, spacing=1.05):
        """a name painted along the side, bent to the skin"""
        o = letters(t, size, M[m], (0, 0, 0), depth=0.0, bevel=0.0, spacing=spacing)
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        me.transform(o.matrix_world)
        bpy.data.objects.remove(o)
        bm = bmesh.new()
        bm.from_mesh(me)
        for k in range(-8, 9):                              # cut across so the letters can follow the curve
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, k * size / 12), plane_no=(0, 0, 1))
        bm.to_mesh(me)
        bm.free()
        for v in me.vertices:
            yy, zz = y + s * v.co.x, z + v.co.z
            w, h, zc = interp(self.T, yy)
            q = max(-0.98, min(0.98, (zz - zc) / h))
            v.co = (s * (w * math.sqrt(1 - q * q) + 0.014), yy, zz)
        if not len(me.materials):
            me.materials.append(M[m])
        return C.link(bpy.data.objects.new('txt', me))


FOIL = [(1.0, 0.0), (0.92, 0.012), (0.78, 0.032), (0.6, 0.052), (0.42, 0.062), (0.26, 0.059), (0.14, 0.047), (0.06, 0.032), (0.018, 0.017), (0.0, 0.0),
        (0.018, -0.014), (0.06, -0.024), (0.14, -0.032), (0.26, -0.037), (0.42, -0.036), (0.6, -0.026), (0.78, -0.012), (0.92, -0.004)]


def foil(M, m, secs, thick=1.0, tip=True):
    """a wing, fin or blade: secs = [(leading edge point, chord, unit direction of its thickness, thickness)] , chord runs aft (+Y)"""
    rings = []
    for (x, y, z), c, up, t in secs:
        rings.append([(x + up[0] * b * c * t * thick, y + a * c, z + up[2] * b * c * t * thick) for a, b in FOIL])
    return C.loft('foil', rings, M[m], cap_start=False, cap_end=tip)


def engine(M, x, y, z, r, L, m='skin', ring='jgold', ground=True):
    """a turbofan: nacelle with a polished lip, a fan with real blades and a spinner, the core and its plug"""
    P = []
    prof = [(0.80, 0.09), (0.84, 0.03), (0.90, 0.0), (0.95, 0.012), (0.985, 0.05), (1.03, 0.14), (1.06, 0.3), (1.05, 0.5), (0.98, 0.68), (0.86, 0.82), (0.83, 0.82), (0.86, 0.66)]
    lip, cowl = prof[:6], prof[5:]
    f = lambda pr: [(a * r, b * L) for a, b in pr]
    P.append(turned(M, 'lip', f(lip), (x, y, z), RX(-90), 44))
    P.append(turned(M, m, f(cowl), (x, y, z), RX(-90), 44))
    if ring:
        P.append(turned(M, ring, f([(1.064, 0.33), (1.068, 0.34), (1.066, 0.375), (1.06, 0.38)]), (x, y, z), RX(-90), 44))
    P.append(turned(M, 'panel', f([(0.80, 0.09), (0.81, 0.2), (0.83, 0.3)]), (x, y, z), RX(-90), 40))
    P.append(turned(M, 'jblack', f([(0, 0.3), (0.83, 0.3)]), (x, y, z), RX(-90), 32))
    P.append(turned(M, 'fan', f([(0, 0.085), (0.05, 0.09), (0.12, 0.125), (0.2, 0.19), (0.24, 0.27)]), (x, y, z), RX(-90), 24))
    P.append(C.tube('sw', [(x + 0.17 * r * math.cos(t) * (1 - t / 9), y + (0.115 + 0.012 * t) * L, z + 0.17 * r * math.sin(t) * (1 - t / 9)) for t in [k * 0.4 for k in range(12)]], radius=0.012 * r, mat=M['skin'], res=2, bevel_res=1))
    n = 20
    for k in range(n):                                     # twisted, swept blades
        a0 = TAU * k / n
        rings = []
        for q in range(6):
            u = q / 5
            rr = r * (0.2 + 0.6 * u)
            tw = math.radians(28 + 34 * u)
            a = a0 + 0.10 * math.sin(u * math.pi) - 0.12 * u * u
            c = r * (0.17 + 0.08 * math.sin(u * 2.4))
            cx, cz = math.cos(a), math.sin(a)
            tx, tz = -cz, cx
            row = []
            for sg, th in ((-0.5, 0.0), (0.0, 0.035), (0.5, 0.0), (0.0, -0.02)):
                d, e = sg * c * math.sin(tw) + th * c * math.cos(tw), sg * c * math.cos(tw) - th * c * math.sin(tw)
                row.append((x + rr * cx + d * tx, y + 0.23 * L + e, z + rr * cz + d * tz))
            rings.append(row)
        P.append(C.loft('bl', rings, M['fan'], cap_end=True))
    P.append(turned(M, 'hot', f([(0.62, 0.66), (0.62, 0.84), (0.5, 0.98), (0.47, 0.98), (0.5, 0.86)]), (x, y, z), RX(-90), 36))
    P.append(turned(M, 'hot', f([(0.34, 0.84), (0.33, 0.96), (0.2, 1.08), (0.0, 1.16)]), (x, y, z), RX(-90), 30))
    return P


def gearwheel(M, x, y, r, w):
    t = w / 2
    prof = [(r * 0.56, -t * 0.7), (r * 0.62, -t), (r * 0.88, -t), (r * 0.97, -t * 0.72), (r, -t * 0.35), (r, t * 0.35), (r * 0.97, t * 0.72), (r * 0.88, t), (r * 0.62, t), (r * 0.56, t * 0.7)]
    P = [turned(M, 'jrubber', prof, (x, y, r), RY(90), 32)]
    for s in (-1, 1):
        P.append(turned(M, 'strut', [(0, s * t * 0.85), (r * 0.12, s * t * 0.85), (r * 0.16, s * t * 0.5), (r * 0.4, s * t * 0.35), (r * 0.5, s * t * 0.7), (r * 0.58, s * t * 0.75)], (x, y, r), RY(90), 26))
    return P


def gear(M, x, y, top, r, gap, w, doorx=0.0, lean=0.0):
    P = []
    for s in (-1, 1):
        P += gearwheel(M, x + s * gap / 2, y, r, w)
    P.append(pipe(M, 'strut', [(x - gap / 2 - w * 0.2, y, r), (x + gap / 2 + w * 0.2, y, r)], r * 0.16))
    P.append(pipe(M, 'lip', [(x, y, r), (x + lean * 0.4, y, r + (top - r) * 0.45)], r * 0.14))
    P.append(pipe(M, 'strut', [(x + lean * 0.4, y, r + (top - r) * 0.4), (x + lean, y, top)], r * 0.23))
    P.append(pipe(M, 'strut', [(x + lean * 0.3, y, r + (top - r) * 0.42), (x + lean, y - (top - r) * 0.55, top)], r * 0.09))
    P.append(pipe(M, 'strut', [(x, y + r * 0.1, r * 1.25), (x + lean * 0.2, y + r * 0.75, r * 1.7), (x + lean * 0.4, y + r * 0.2, r + (top - r) * 0.42)], r * 0.07))   # scissor link
    return P


LIVERY = {'empire': dict(tail='jnavy', line='jgold', name='EMPIRE', col='jnavy', cowl='jnavy', emblem='jgold'),
          'islander': dict(tail='jteal', line='jcoral', name='ISLANDER', col='jteal', cowl='jteal', emblem='skin')}


def airliner(liv='empire'):
    """a 150-seat twin jet, 37.5 m long, 34 m across"""
    L = LIVERY[liv]
    ST.by.clear()
    M, P = F.Lazy(), []
    Z = 3.72
    B = Body([(-18.7, 0.02, 0.02, 3.3), (-18.5, 0.42, 0.40, 3.32), (-18.0, 0.80, 0.78, 3.38), (-17.0, 1.25, 1.25, 3.50), (-15.8, 1.62, 1.68, 3.62), (-14.2, 1.88, 1.97, 3.70),
              (-12.4, 1.975, 2.07, Z), (6.0, 1.975, 2.07, Z), (9.0, 1.90, 1.93, 3.85), (12.0, 1.58, 1.55, 4.18), (15.0, 1.02, 1.02, 4.60), (17.6, 0.46, 0.48, 4.98), (18.7, 0.2, 0.22, 5.12), (18.85, 0.04, 0.04, 5.13)])

    def bands(y):
        lo = 0.72
        u = max(0.0, min(1.0, (y - 3.5) / 9.5))
        up = lo + (math.pi - lo) * (u * u * (3 - 2 * u))
        g = 0.075 + 0.1 * math.sin(math.pi * u)
        a, b = min(up, math.pi - 1e-3), min(up + g, math.pi)
        return [(lo, 'belly', 7), (a, L['tail'], 12), (b, L['line'], 2), (math.pi, 'skin', 16)]
    P += B.skin(M, bands)
    # ---- the wing: root, kink, tip, winglet, one skin
    up = (0, 0, 1)
    for s in (-1, 1):
        W = [((s * 0.6, -4.6, 2.35), 7.4, up, 1.25), ((s * 1.9, -3.9, 2.42), 6.5, up, 1.15), ((s * 6.3, -1.45, 2.80), 3.95, up, 1.0), ((s * 11.0, 1.0, 3.20), 2.75, up, 0.92), ((s * 15.6, 3.35, 3.60), 1.6, up, 0.88)]
        for a in range(1, 7):                              # the winglet curls up out of the tip
            t = math.radians(a * 13)
            R = 0.95
            W.append(((s * (15.6 + R * math.sin(t)), 3.35 + a * 0.14, 3.60 + R * (1 - math.cos(t))), 1.6 - a * 0.07, (-s * math.sin(t), 0, math.cos(t)), 0.85))
        t = math.radians(78)
        W.append(((s * 16.85, 5.05, 5.55), 0.55, (-s * math.sin(t), 0, math.cos(t)), 0.8))
        P.append(foil(M, 'wing', W[:-4]))
        P.append(foil(M, L['tail'], W[-5:]))
        # flap and slat lines, spoilers, the fairings under the trailing edge
        for x0, x1, c0, c1 in ((2.2, 6.2, 0.74, 0.70), (6.5, 11.3, 0.70, 0.70), (11.6, 14.9, 0.74, 0.74)):
            def pt(x, f, dz):
                k = [(1.9, -3.9, 2.42, 6.5), (6.3, -1.45, 2.80, 3.95), (11.0, 1.0, 3.20, 2.75), (15.6, 3.35, 3.60, 1.6)]
                i = max(0, min(2, sum(1 for q in k[1:3] if x > q[0])))
                a, b = k[i], k[i + 1]
                u = (x - a[0]) / (b[0] - a[0])
                y, z, c = (a[j] + (b[j] - a[j]) * u for j in (1, 2, 3))
                th = np.interp(f, [0, 0.14, 0.42, 0.6, 0.78, 1], [0, 0.047, 0.062, 0.052, 0.032, 0]) * c
                return (s * x, y + f * c, z + th * (1.08 - 0.012 * x) + dz)
            P.append(pipe(M, 'panel', [pt(x0 + (x1 - x0) * k / 5, c0 + (c1 - c0) * k / 5, 0.0) for k in range(6)], 0.016))
            for x in (x0, x1):
                P.append(pipe(M, 'panel', [pt(x, c0 + (0.985 - c0) * k / 3, 0.0) for k in range(4)], 0.012))
        for x, y, z, ln in ((4.0, 1.0, 2.5, 2.7), (7.9, 1.35, 2.82, 2.3), (11.2, 2.3, 3.1, 1.8)):
            P.append(C.loft('ff', [[(s * x + 0.17 * w * math.cos(q), y + v * ln, z - 0.05 * v + 0.23 * w * math.sin(q) - 0.02) for q in [TAU * j / 12 for j in range(12)]] for v, w in ((0, 0.03), (0.08, 0.5), (0.25, 0.9), (0.5, 1.0), (0.75, 0.75), (0.92, 0.35), (1, 0.03))], M['wing']))
        # engines on their pylons
        ex, ey, ez = s * 5.75, -5.35, 1.72
        P += engine(M, ex, ey, ez, 1.02, 3.7, L['cowl'], L['line'])
        P.append(foil(M, 'skin', [((ex, ey + 1.0, ez + 0.98), 4.0, (1, 0, 0), 0.95), ((ex, ey + 2.4, ez + 1.32), 3.6, (1, 0, 0), 0.8)]))
        # tailplane
        P.append(foil(M, 'wing', [((s * 0.35, 13.2, 4.95), 3.5, up, 0.9), ((s * 6.1, 16.6, 5.5), 1.35, up, 0.8), ((s * 6.25, 16.95, 5.52), 0.9, up, 0.5)]))
        P.append(C.loft('nl', [[(s * 15.75 + 0.05 * math.cos(q), 3.45 + v, 3.62 + 0.05 * math.sin(q)) for q in [TAU * j / 8 for j in range(8)]] for v in (-0.1, 0.12)], M['navr' if s > 0 else 'navg'], cap_start=True, cap_end=True))
    # belly fairing where the wings go through
    P.append(C.loft('bf', [[(w * math.sin(q), y, 2.05 + (h * math.cos(q) if math.cos(q) < 0 else 0.55 * math.cos(q))) for q in [TAU * j / 32 for j in range(32)]] for y, w, h in ((-6.2, 0.1, 0.02), (-5.6, 1.1, 0.35), (-4.2, 1.82, 0.62), (-2, 2.05, 0.72), (2, 2.05, 0.72), (3.6, 1.7, 0.6), (5.2, 0.9, 0.3), (6.0, 0.1, 0.02))], M['belly']))
    # ---- the fin, in the tail's colour, with the crown on it
    fin = [((0, 10.3, 5.3), 6.6, (1, 0, 0), 0.8), ((0, 11.7, 6.1), 5.5, (1, 0, 0), 0.8), ((0, 15.7, 10.4), 2.6, (1, 0, 0), 0.75), ((0, 16.15, 11.0), 2.1, (1, 0, 0), 0.7), ((0, 16.6, 11.12), 1.3, (1, 0, 0), 0.4)]
    P.append(foil(M, L['tail'], fin))
    P.append(foil(M, L['line'], [((0, 11.2, 5.95), 0.001, (1, 0, 0), 0.8), ((0, 11.15, 5.78), 6.0, (1, 0, 0), 0.88), ((0, 11.45, 5.95), 5.7, (1, 0, 0), 0.88), ((0, 11.5, 5.97), 0.001, (1, 0, 0), 0.8)], tip=False))
    for s in (-1, 1):
        # emblem: a crown of three points over a bar, lying just on the fin
        fx = lambda y, z: s * (0.034 + 0.062 * 0.8 * np.interp(z, [6.1, 10.4], [5.5, 2.6]) * (1 - abs((y - np.interp(z, [6.1, 10.4], [11.7, 15.7])) / np.interp(z, [6.1, 10.4], [5.5, 2.6]) - 0.42) * 0.7))
        cy, cz, k = 15.05, 8.35, 0.95
        out = [(-1, -.55), (1, -.55), (1.18, .55), (.55, -.02), (0, .85), (-.55, -.02), (-1.18, .55)]
        me = [(fx(cy + a * k, cz + b * k), cy + a * k, cz + b * k) for a, b in out]
        P.append(C.mesh_obj('em', me, [(0, 3, 6), (6, 3, 5)][:0] + [(0, 1, 3), (1, 2, 3), (0, 3, 5), (0, 5, 6), (3, 4, 5)], M[L['emblem']]))
        for a, b in ((-1.18, .55), (0, .85), (1.18, .55)):
            P.append(at(C.lathe('jw', [(0, 0.012), (0.17, 0.01), (0.18, 0)], segs=18, mat=M[L['emblem']]), (fx(cy + a * k, cz + b * k + .1), cy + a * k, cz + b * k + 0.12), RY(90 * s)))
        # ---- cabin windows, each in its frame
        y = -12.6
        while y < 11.6:
            if not (-0.5 < y < 0.75) and not (y > 9.6 and y > 10.6):
                z = 4.32
                w, h, zc = interp(B.T, y)
                a = math.acos(max(-1, min(1, (zc - z) / h)))
                P.append(B.patch(M, 'belly', y - 0.15, y + 0.15, a - 0.235 / h, a + 0.235 / h, s, 0.006, 6, 2, 0.48))
                P.append(B.patch(M, 'cabin', y - 0.112, y + 0.112, a - 0.19 / h, a + 0.19 / h, s, 0.012, 6, 2, 0.48))
            y += 0.533
        # doors: two big ones, one over the wing, the cargo hatches
        for y0, wd, z0, z1 in ((-14.6, 0.86, 3.42, 5.2), (11.25, 0.78, 3.95, 5.35), (-0.15, 0.52, 4.0, 5.0)):
            w, h, zc = interp(B.T, y0)
            a0, a1 = (math.acos(max(-1, min(1, (zc - q) / h))) for q in (z0, z1))
            P += B.frame(M, 'panel', y0 - wd / 2, y0 + wd / 2, a0, a1, s)
            am = (a0 + a1) / 2
            if wd > 0.6:
                P.append(B.patch(M, 'jglass', y0 - 0.09, y0 + 0.09, am + 0.16, am + 0.29, s, 0.014, 6, 2, 0.48))
                P.append(B.patch(M, 'strut', y0 - 0.16, y0 + 0.16, am - 0.03, am, s, 0.02, 1, 1))
        if s > 0:
            for y0 in (-9.0, 6.9):
                P += B.frame(M, 'panel', y0 - 0.95, y0 + 0.95, 0.62, 1.16, s)
        # flight deck: the raked panes and their posts
        P.append(B.pane(M, 'panel', ((-17.36, 3.1416), (-16.36, 3.1416), (-15.86, 2.26), (-16.56, 1.86)), s, 0.008))
        P.append(B.pane(M, 'panel', ((-16.56, 1.86), (-15.90, 2.28), (-15.20, 2.17), (-15.42, 1.82)), s, 0.008))
        for q in (((-17.28, 3.105), (-16.42, 3.105), (-16.24, 2.58), (-16.96, 2.40)), ((-16.92, 2.355), (-16.20, 2.54), (-15.92, 2.285), (-16.52, 1.925)), ((-16.44, 1.905), (-15.86, 2.245), (-15.29, 2.145), (-15.47, 1.86))):
            P.append(B.pane(M, 'jglass', q, s, 0.018))
        # the name, high on the front of the body
        P.append(B.text(M, L['col'], L['name'], 1.15, -8.2, 5.13, s, 1.12))
    # ---- wheels
    P += gear(M, 0, -13.1, 1.9, 0.39, 0.46, 0.22)
    for s in (-1, 1):
        P += gear(M, s * 3.75, 1.05, 2.55, 0.58, 0.92, 0.4, lean=-s * 0.25)
        P.append(at(C.softbox('gd', (0.05, 1.3, 1.15), radius=0.02, step=0.2, mat=M['belly']), (s * 4.12, 1.0, 2.0), RY(s * 8)))
        P.append(at(C.softbox('nd', (0.03, 1.5, 0.5), radius=0.012, step=0.2, mat=M['skin']), (s * 0.42, -13.4, 1.55), RY(s * 10)))
    # beacon, antennas, the tail cone's outlet
    P.append(turned(M, 'navr', [(0, 0.14), (0.06, 0.12), (0.09, 0.03), (0.1, 0)], (0, -1.0, 5.78), segs=16))
    for y in (-9.5, -4.0, 3.5):
        P.append(foil(M, 'skin', [((0, y, 5.74), 0.45, (1, 0, 0), 0.6), ((0, y + 0.2, 6.12), 0.24, (1, 0, 0), 0.5)]))
    P.append(turned(M, 'hot', [(0.0, -0.02), (0.13, -0.02), (0.19, 0.02), (0.2, -0.06)], (0, 18.8, 5.12), RX(-90), 20))
    P = bake(P + ST.build(M))
    return P, 'twin-jet airliner, %s livery' % liv, {'door': (-1.95, -14.6, 3.45)}, {'_keep_origin': True}, {'dir': (0.62, -1.0, 0.3), 'zoom': 0.36, 'offset': (0, -13.5 if N == 1 else -6.0, 0.4)} if (N := NOSE) else {'dir': (0.9, -1.0, 0.38), 'zoom': 1.0}


def bizjet():
    """a private jet, 19 m: black over white, gold line, engines on the tail"""
    ST.by.clear()
    M, P = F.Lazy(), []
    B = Body([(-9.6, 0.02, 0.02, 1.62), (-9.4, 0.22, 0.2, 1.64), (-8.8, 0.48, 0.44, 1.72), (-7.8, 0.78, 0.78, 1.88), (-6.6, 1.0, 1.05, 2.02), (-5.2, 1.1, 1.17, 2.08),
              (2.2, 1.1, 1.17, 2.08), (4.4, 1.02, 1.05, 2.18), (6.6, 0.7, 0.72, 2.42), (8.6, 0.28, 0.3, 2.68), (9.2, 0.03, 0.03, 2.74)])

    def bands(y):
        u = max(0.0, min(1.0, (y + 9.6) / 18.8))
        a = 1.12 + 0.55 * math.sin(math.pi * u * 0.5) ** 3
        return [(a, 'jblack', 12), (a + 0.05, 'jgold', 2), (math.pi, 'skin', 14)]
    P += B.skin(M, bands, 70)
    up = (0, 0, 1)
    for s in (-1, 1):
        W = [((s * 0.4, -1.6, 1.3), 4.3, up, 1.1), ((s * 1.1, -1.2, 1.33), 3.7, up, 1.05), ((s * 8.0, 2.6, 1.85), 1.25, up, 0.9)]
        for a in range(1, 6):
            t = math.radians(a * 15)
            W.append(((s * (8.0 + 0.5 * math.sin(t)), 2.6 + a * 0.1, 1.85 + 0.5 * (1 - math.cos(t))), 1.25 - a * 0.05, (-s * math.sin(t), 0, math.cos(t)), 0.85))
        W.append(((s * 8.72, 3.75, 2.95), 0.5, (-s * math.sin(1.31), 0, math.cos(1.31)), 0.8))
        P.append(foil(M, 'skin', W[:-3]))
        P.append(foil(M, 'jblack', W[-4:]))
        P += engine(M, s * 1.78, 3.0, 2.72, 0.56, 2.5, 'skin', 'jgold')
        P.append(foil(M, 'skin', [((s * 0.75, 3.5, 2.62), 1.7, up, 0.6), ((s * 1.35, 3.6, 2.72), 1.5, up, 0.6)], tip=False))
        P.append(foil(M, 'skin', [((0, 8.0, 5.5), 1.7, up, 0.8), ((s * 3.5, 9.3, 5.42), 0.8, up, 0.8), ((s * 3.6, 9.5, 5.42), 0.5, up, 0.5)]))
        for k in range(7):
            y = -4.0 + k * 1.02
            P.append(B.patch(M, 'lip', y - 0.27, y + 0.27, 1.76, 2.13, s, 0.006, 8, 3, 0.48))
            P.append(B.patch(M, 'cabin', y - 0.225, y + 0.225, 1.79, 2.10, s, 0.013, 8, 3, 0.48))
        P.append(B.pane(M, 'panel', ((-8.62, 3.1416), (-7.62, 3.1416), (-7.12, 2.27), (-7.86, 1.80)), s, 0.006))
        P.append(B.pane(M, 'panel', ((-7.86, 1.80), (-7.16, 2.30), (-6.42, 2.16), (-6.66, 1.76)), s, 0.006))
        for q in (((-8.55, 3.09), (-7.67, 3.09), (-7.22, 2.36), (-7.95, 1.92)), ((-7.76, 1.86), (-7.12, 2.24), (-6.50, 2.12), (-6.70, 1.81))):
            P.append(B.pane(M, 'jglass', q, s, 0.013))
        P += gear(M, s * 1.95, 1.0, 1.42, 0.36, 0.42, 0.2)
        P.append(C.loft('nl', [[(s * 8.05 + 0.035 * math.cos(q), 2.75 + v, 1.87 + 0.035 * math.sin(q)) for q in [TAU * j / 8 for j in range(8)]] for v in (-0.1, 0.08)], M['navr' if s > 0 else 'navg'], cap_start=True, cap_end=True))
    P += B.frame(M, 'panel', -5.75, -4.95, 1.0, 2.35, 1, 0.022)
    P.append(foil(M, 'jblack', [((0, 5.2, 2.95), 3.9, (1, 0, 0), 0.9), ((0, 6.0, 3.4), 3.3, (1, 0, 0), 0.9), ((0, 8.0, 5.5), 1.9, (1, 0, 0), 0.9)]))
    P.append(turned(M, 'jblack', [(0, -0.7), (0.06, -0.6), (0.12, -0.2), (0.13, 0.6), (0.08, 1.3), (0, 1.5)], (0, 8.4, 5.5), RX(-90), 18))
    P += gear(M, 0, -6.6, 1.15, 0.25, 0.3, 0.14)
    P.append(turned(M, 'navr', [(0, 0.1), (0.04, 0.09), (0.06, 0.02), (0.07, 0)], (0, -0.5, 3.24), segs=14))
    P = bake(P + ST.build(M))
    return P, 'private jet', {'door': (1.1, -5.35, 1.4)}, {'_keep_origin': True}, {'dir': (0.62, -1.0, 0.3), 'zoom': 0.36, 'offset': (0, -13.5 if N == 1 else -6.0, 0.4)} if (N := NOSE) else {'dir': (0.9, -1.0, 0.38), 'zoom': 1.0}


F.Lazy.MAKE.update({
    'roofw': lambda: C.pbr('term_roof', asset='Metal032', tint=(0.72, 0.74, 0.76), mix=0.9, rough=0.4, metal=0.35, normal=0.3), 'slat': lambda: C.pbr('term_soffit', asset='Wood049', tint=(0.55, 0.34, 0.17), mix=0.6, rough=0.5, normal=0.4),
    'conc': lambda: C.pbr('term_concrete', asset='Concrete034', tint=(0.66, 0.65, 0.62), rough=0.8, normal=0.6), 'cglass': lambda: C.pbr('term_glass', color=(0.05, 0.085, 0.105), rough=0.06, metal=0.45),
    'steelw': lambda: flat('term_steel', (0.78, 0.79, 0.8), 0.35, metal=0.3), 'mull': lambda: flat('term_mullion', (0.13, 0.145, 0.16), 0.35, metal=0.7),
    'corr': lambda: C.pbr('hangar_cladding', asset='Metal032', tint=(0.60, 0.64, 0.67), mix=0.9, rough=0.5, metal=0.3, normal=0.4), 'corr_n': lambda: C.pbr('hangar_navy', asset='Metal032', tint=(0.03, 0.07, 0.19), mix=0.92, rough=0.45, metal=0.3, normal=0.4),
    'hiv': lambda: flat('ground_yellow', (0.92, 0.52, 0.02), 0.35, coat=0.4), 'dgrey': lambda: flat('ground_dark', (0.06, 0.065, 0.07), 0.5),
    'bag1': lambda: flat('bag_navy', (0.03, 0.06, 0.18), 0.55), 'bag2': lambda: flat('bag_red', (0.42, 0.04, 0.04), 0.5), 'bag3': lambda: flat('bag_tan', (0.42, 0.26, 0.13), 0.6), 'bag4': lambda: flat('bag_green', (0.05, 0.2, 0.14), 0.55),
})
NOSE = int(os.environ.get('NOSE', 0))                      # 1 / 2: preview the airliner's / the jet's nose close up
GF, UF = 0.0, 3.75                                        # the terminal's two floors


def quad(M, m, pts, uv=0.25):
    """a flat piece through its corners, its photo laid by size"""
    o = C.mesh_obj('q', pts, [tuple(range(len(pts)))], M[m])
    C.uv_box(o, 1 / uv if uv > 1 else uv)
    return o


def curtain(M, x0, x1, z0, z1, y, face=-1, bay=1.8, rows=(), P=None, skip=()):
    """a glass wall: panes set back in dark mullions with deeper fins outside. face -1 looks to -Y"""
    P.append(box(M, 'lounge', (x1 - x0, 0.05, z1 - z0), ((x0 + x1) / 2, y - face * 0.08, (z0 + z1) / 2), 0.0))
    n = round((x1 - x0) / bay)
    for k in range(n + 1):
        x = x0 + (x1 - x0) * k / n
        if any(a < x < b for a, b in skip):
            continue
        P.append(box(M, 'mull', (0.07, 0.2, z1 - z0), (x, y, (z0 + z1) / 2), 0.012))
        P.append(box(M, 'steelw', (0.035, 0.16, z1 - z0), (x, y + face * 0.17, (z0 + z1) / 2), 0.008))
    for z in (z0 + 0.04, *rows, z1 - 0.04):
        P.append(box(M, 'mull', (x1 - x0, 0.16, 0.08), ((x0 + x1) / 2, y, z), 0.012))


def under(o):
    """a sheet seen from below or from inside"""
    o.data.flip_normals()
    return o


def sheetroof(M, P, x0, x1, f, y0, y1, n=26, t=0.42, m='roofw', soffit='slat', ribs=None):
    """a curved roof along X: f(y) = its top; thin at the eaves, timber slats under it, standing seams over it"""
    ys = [y0 + (y1 - y0) * k / n for k in range(n + 1)]
    th = lambda y: 0.10 + t * min(1.0, 3.2 * min(y - y0, y1 - y) / (y1 - y0))
    top = C.loft('rf', [[(x, y, f(y)) for y in ys] for x in (x0, x1)], M[m], closed=False)
    C.uv_box(top, 0.4)
    P.append(top)
    und = C.loft('ru', [[(x, y, f(y) - th(y)) for y in ys] for x in (x1, x0)], M['mull'], closed=False)
    P.append(under(und))
    for a, b in ((x0, x0), (x1, x1)):
        P.append(C.loft('re', [[(a, y, f(y) + 0.03) for y in ys], [(a, y, f(y) - th(y) - 0.03) for y in ys]], M['steelw'], closed=False))
    for y in (y0, y1):
        P.append(box(M, 'steelw', (x1 - x0 + 0.1, 0.09, 0.2), ((x0 + x1) / 2, y, f(y) - 0.05), 0.03))
    for k in range(1, round((x1 - x0) / 1.5)):
        x = x0 + (x1 - x0) * k / round((x1 - x0) / 1.5)
        P.append(C.loft('sm', [[(x - 0.02, y, f(y)), (x - 0.012, y, f(y) + 0.07), (x + 0.012, y, f(y) + 0.07), (x + 0.02, y, f(y))] for y in ys[::2]], M[m], closed=False))
    return th


def slats(M, P, x0, x1, f, th, y0, y1, step=0.42):
    n = int((y1 - y0) / step)
    for k in range(n):
        y = y0 + (k + 0.5) * (y1 - y0) / n
        sl = (f(y + 0.05) - th(y + 0.05) - f(y - 0.05) + th(y - 0.05)) / 0.1
        P.append(at(C.rbox('sl', (x1 - x0, 0.2, 0.05), (0, 0, 0), M['slat'], bev=0.0, segs=1, uv=1.0), ((x0 + x1) / 2, y, f(y) - th(y) - 0.05), RX(math.degrees(math.atan(sl)))))


def terminal():
    """the passenger terminal: a tall wave-roofed hall (68 x 24 m, two floors) and a glazed concourse either side; the drop-off side is -Y"""
    ST.by.clear()
    M, P = F.Lazy(), []
    HW, Y0, Y1, CW = 34.0, -12.0, 12.0, 74.0
    # the wave: high over the drop-off, a dip, a lift again toward the runway
    f = lambda y: 9.6 + 3.1 / (1 + math.exp((y + 6.5) / 3.0)) + 1.0 / (1 + math.exp(-(y - 8.5) / 1.8)) + 0.05 * abs(y) * 0.2
    y0, y1 = -21.0, 16.0
    th = sheetroof(M, P, -36.0, 36.0, f, y0, y1, 34, 0.62)
    slats(M, P, -35.8, 35.8, f, th, y0 + 0.4, Y0 - 0.3)
    slats(M, P, -35.8, 35.8, f, th, Y1 + 0.3, y1 - 0.3)
    # skylights: long lenses in the roof
    for k in range(7):
        x = -27 + k * 9
        P.append(C.loft('sk', [[(x + 1.1 * math.cos(q) * w, y + 0.0, f(y) + 0.02 + 0.42 * w * math.sin(q)) for q in [math.pi * j / 10 for j in range(11)]] for y, w in [(-7 + 13 * t, max(0.02, math.sin(math.pi * t) ** 0.6)) for t in [j / 14 for j in range(15)]]], M['cglass'], closed=False))
    # ---- the front: glass from the pavement to the roof
    lvl = f(Y0) - th(Y0) - 0.06
    curtain(M, -HW, HW, 0.0, lvl, Y0, -1, 1.7, (2.95, UF + 0.05, 6.3, 8.9), P)
    P.append(box(M, 'steelw', (2 * HW, 0.3, 0.42), (0, Y0 - 0.05, UF - 0.24), 0.03))
    # the airside: glass above, concrete and rolling doors below
    la = f(Y1) - th(Y1) - 0.06
    curtain(M, -HW, HW, UF, la, Y1, 1, 1.7, (UF + 1.0, 6.5), P)
    P.append(box(M, 'conc', (2 * HW, 0.4, UF), (0, Y1 - 0.12, UF / 2), 0.02, uv=0.3))
    P.append(box(M, 'steelw', (2 * HW, 0.3, 0.36), (0, Y1 + 0.12, UF - 0.1), 0.03))
    for s in (-1, 1):                                       # the ends of the hall above the concourse roofs
        ys = [Y0 + (Y1 - Y0) * k / 16 for k in range(17)]
        P.append(C.loft('end', [[(s * HW, y, 0) for y in ys], [(s * HW, y, f(y) - th(y)) for y in ys]], M['lounge'], closed=False))
        for y in ys[::2]:
            P.append(box(M, 'mull', (0.2, 0.08, f(y) - th(y)), (s * (HW + 0.03), y, (f(y) - th(y)) / 2), 0.012))
        for z in (3.7, 6.3, 8.9):
            P.append(box(M, 'mull', (0.18, Y1 - Y0, 0.1), (s * (HW + 0.03), 0, z), 0.012))
    # ---- tree columns hold the roof out over the road and the apron
    for x in (-31.5, -22.5, -13.5, -4.8, 4.8, 13.5, 22.5, 31.5):
        yb = -17.2
        P.append(turned(M, 'conc', [(0, 0), (0.55, 0), (0.55, 0.5), (0.46, 0.62), (0, 0.62)], (x, yb, 0), segs=28))
        P.append(C.tube('tr', [(x, yb, 0.5), (x, yb, 5.6)], radius=0.24, mat=M['steelw'], res=2, bevel_res=5, smooth_path=False))
        P.append(turned(M, 'steelw', [(0.24, 0), (0.34, 0.1), (0.34, 0.35), (0.2, 0.55), (0, 0.6)], (x, yb, 5.4), segs=24))
        for dx in (-2.6, 2.6):
            for dy in (-2.4, 2.4):
                yy = yb + dy
                P.append(C.tube('br', [(x, yb, 5.7), (x + dx * 0.45, yb + dy * 0.45, 5.7 + (f(yy) - th(yy) - 5.75) * 0.52), (x + dx, yy, f(yy) - th(yy) - 0.05)], radius=0.115, mat=M['steelw'], res=6, bevel_res=3))
    for x in (-30, -18, -6, 6, 18, 30):
        P.append(C.tube('ab', [(x, 14.4, 0), (x, 14.4, UF + 1.5)], radius=0.2, mat=M['steelw'], res=2, bevel_res=4, smooth_path=False))
        for dx in (-1.6, 1.6):
            P.append(C.tube('ab2', [(x, 14.4, UF + 1.4), (x + dx, 14.4, f(14.4) - th(14.4))], radius=0.1, mat=M['steelw'], res=2, bevel_res=3, smooth_path=False))
    # ---- doors: revolving in the middle of each group, sliding pairs beside
    for x, big in ((0, True), (-20, False), (20, False)):
        w = 7.0 if big else 5.0
        P.append(box(M, 'steelw', (w + 0.5, 1.9, 0.32), (x, Y0 - 0.8, 2.98), 0.06, 3))
        P.append(box(M, 'winglow', (w, 0.04, 2.7), (x, Y0 - 0.02, 1.4), 0.0))
        n = 4 if big else 2
        for k in range(n):
            cx = x - w / 2 + (k + 0.5) * w / n
            for e in (-1, 1):
                P.append(box(M, 'mull', (0.07, 0.12, 2.75), (cx + e * (w / n / 2 - 0.05), Y0 - 0.26, 1.4), 0.012))
                P.append(box(M, 'cglass', (w / n / 2 - 0.1, 0.03, 2.5), (cx + e * w / n / 4, Y0 - 0.2, 1.36), 0.004))
                P.append(box(M, 'lip', (0.04, 0.05, 1.0), (cx + e * 0.1, Y0 - 0.25, 1.1), 0.012))
            P.append(box(M, 'mull', (w / n, 0.12, 0.1), (cx, Y0 - 0.26, 2.72), 0.012))
        P.append(letters(('DEPARTURES' if big else 'ARRIVALS' if x < 0 else 'TICKETING'), 0.36, M['letterglow'], (x, Y0 - 1.77, 2.98), depth=0.02, bevel=0.0, spacing=1.1))
        P.append(box(M, 'granite', (w + 1.4, 2.2, 0.03), (x, Y0 - 1.1, 0.02), 0.005))
    # the name, on a rail along the front of the roof
    P.append(pipe(M, 'steelw', [(-24, y0 + 1.6, f(y0 + 1.6) + 0.42), (24, y0 + 1.6, f(y0 + 1.6) + 0.42)], 0.06))
    for k in range(13):
        P.append(pipe(M, 'steelw', [(-24 + 4 * k, y0 + 1.6, f(y0 + 1.6) - 0.1), (-24 + 4 * k, y0 + 1.6, f(y0 + 1.6) + 0.42)], 0.04))
    P.append(letters('EMPIRE INTERNATIONAL', 2.5, M['goldlit'], (0, y0 + 1.55, f(y0 + 1.6) + 1.45), depth=0.14, bevel=0.02, spacing=1.12))
    # ---- the concourses
    g = lambda y: 6.9 + 1.9 * math.sqrt(max(0.0, 1 - (y / 13.4) ** 2))
    for s in (-1, 1):
        a, b = sorted((s * HW, s * CW))
        t2 = sheetroof(M, P, a - (0.0 if s > 0 else 1.4), b + (1.4 if s > 0 else 0.0), g, -10.6, 13.2, 22, 0.36)
        for y, face in ((-8.6, -1), (Y1, 1)):
            curtain(M, a, b, UF, g(y) - t2(y) - 0.05, y, face, 2.0, (UF + 1.0, 6.2), P)
            P.append(box(M, 'conc', (b - a, 0.4, UF), ((a + b) / 2, y - face * 0.12, UF / 2), 0.02, uv=0.3))
            P.append(box(M, 'steelw', (b - a, 0.3, 0.34), ((a + b) / 2, y + face * 0.12, UF - 0.1), 0.03))
        ys = [-8.6 + 20.6 * k / 12 for k in range(13)]
        P.append(C.loft('en', [[(s * CW, y, 0) for y in ys], [(s * CW, y, UF) for y in ys]], M['conc'], closed=False))
        P.append(C.loft('en', [[(s * CW, y, UF) for y in ys], [(s * CW, y, g(y) - t2(y)) for y in ys]], M['lounge'], closed=False))
        for y in ys:
            P.append(box(M, 'mull', (0.2, 0.08, g(y) - t2(y) - UF), (s * (CW + 0.03), y, (g(y) - t2(y) + UF) / 2), 0.012))
        for z in (UF, 6.2):
            P.append(box(M, 'mull', (0.2, 20.6, 0.12), (s * (CW + 0.03), 1.7, z), 0.012))
        # planted ledge and louvres along the landside wall
        for k in range(9):
            x = s * (HW + 3 + k * 4.4)
            for j in range(9):
                P.append(at(C.rbox('lv', (3.0, 0.16, 0.03), (0, 0, 0), M['steelw'], bev=0.006, segs=1), (x, -8.78, 0.95 + j * 0.24), RX(35)))
            P.append(box(M, 'dark', (3.1, 0.05, 2.3), (x, -8.62, 1.9), 0.0))
    # ---- the ramp level: baggage doors, gate stubs with their numbers, bumpers, pipes, lamps
    r = random.Random(4)
    for k, x in enumerate((-60, -20, 20, 60)):
        P.append(box(M, 'steelw', (3.0, 2.2, 2.9), (x + 4.4, Y1 + 1.1, UF + 1.42), 0.06, 3))
        P.append(box(M, 'mull', (2.2, 0.06, 2.4), (x + 4.4, Y1 + 2.22, UF + 1.3), 0.01))
        P.append(C.tube('gs', [(x + 4.4, Y1 + 1.4, 0), (x + 4.4, Y1 + 1.4, UF)], radius=0.28, mat=M['steelw'], res=2, bevel_res=4, smooth_path=False))
        P.append(box(M, 'jnavy', (1.9, 0.12, 1.9), (x, Y1 + 0.42, 2.45), 0.05, 3))
        P.append(at(letters('A%d' % (k + 1), 1.15, M['hiv'], (0, 0, 0), depth=0.015, bevel=0.0), (x, Y1 + 0.5, 2.45), RZ(180)))
        for dx in (-4.6, -9.6):
            P.append(box(M, 'dgrey', (4.0, 0.08, 3.1), (x + dx, Y1 + 0.1, 1.55), 0.0))
            for j in range(12):
                P.append(box(M, 'corr', (3.9, 0.05, 0.235), (x + dx, Y1 + 0.16, 0.14 + j * 0.255), 0.012, 1))
            for e in (-2.15, 2.15):
                P.append(turned(M, 'hiv', [(0, 0), (0.1, 0), (0.1, 0.95), (0.07, 1.02), (0, 1.03)], (x + dx + e, Y1 + 0.75, 0), segs=16))
        P.append(pipe(M, 'zinc', [(x - 12.4, Y1 + 0.35, 0.1), (x - 12.4, Y1 + 0.35, 3.5)], 0.07))
        P.append(box(M, 'lightbox', (0.7, 0.24, 0.1), (x - 2.2, Y1 + 0.55, 3.35), 0.02))
    # roof plant on the concourses
    for s in (-1, 1):
        for x in (44, 53, 64):
            z = g(0) + 0.1
            P.append(box(M, 'zinc', (3.4, 2.0, 1.1), (s * x, 0.5, z + 0.62), 0.05, 3))
            for e in (-0.8, 0.8):
                P.append(turned(M, 'dgrey', [(0, 0.02), (0.55, 0.02), (0.6, 0.0), (0.64, 0.1), (0.6, 0.18), (0.56, 0.1)], (s * x + e, 0.5, z + 1.16), segs=24))
            for j in range(6):
                P.append(box(M, 'mull', (3.0, 0.03, 0.05), (s * x, -0.52, z + 0.3 + j * 0.13), 0.004, 1))
    P = bake(P + ST.build(M))
    return P, 'airport terminal', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.45, -1.0, 0.42), 'zoom': 0.8}


def jetbridge():
    """a boarding bridge: from the gate stub (0, 0) out to the aeroplane's door, on its wheeled lift. Runs toward +Y, 13 m, turned cab at its end"""
    ST.by.clear()
    M, P = F.Lazy(), []
    zf = lambda y: 3.8 - 0.35 * y / 13
    P.append(turned(M, 'steelw', [(0, 0), (1.75, 0), (1.8, 0.05), (1.8, 2.75), (1.7, 2.95), (0, 3.1)], (0, 1.2, 3.7), segs=36))
    def drum(cy, cz, r, hh, a0, a1, n):
        # a clad round head: upright ribs, a window in each bay, the airline's stripe, a gutter and a skirt; open where the tunnel joins (a0..a1 = the clad arc, degrees)
        for k in range(n + 1):
            a = math.radians(a0 + (a1 - a0) * k / n); P.append(at(C.rbox('rb', (0.07, 0.06, hh - 0.12), (0, 0, 0), M['steelw'], bev=0.014, segs=2), (math.cos(a) * (r + 0.015), cy + math.sin(a) * (r + 0.015), cz + hh / 2), RZ(math.degrees(a) + 90)))
        arc = lambda q, k0, k1, m=7: [(math.cos(t) * q, cy + math.sin(t) * q) for t in [k0 + (k1 - k0) * i / m for i in range(m + 1)]]
        for k in range(n):
            g0, g1 = [math.radians(a0 + (a1 - a0) * (k + u) / n) for u in (0.11, 0.89)]
            for m, z0, z1, q in (('cglass', 1.05, 1.95, 0.016), ('jnavy', 0.42, 0.66, 0.02)):
                o, i = arc(r + q, g0, g1), arc(r - 0.02, g0, g1)
                P.append(C.loft('wd', [[(x, y, cz + z) for x, y in o + i[::-1]] for z in (z0, z1)], M[m], cap_start=True, cap_end=True, smooth=False))
        for z, q in ((0.03, 0.05), (hh - 0.02, 0.06)):
            P.append(C.tube('gt', [(math.cos(TAU * i / 40) * (r + q - 0.02), cy + math.sin(TAU * i / 40) * (r + q - 0.02), cz + z) for i in range(41)], radius=0.05, mat=M['dgrey'], res=2, bevel_res=3))
    drum(1.2, 3.7, 1.8, 2.75, 128, 412, 11)
    P.append(turned(M, 'steelw', [(0, 0), (0.95, 0), (0.95, 0.05), (0.5, 0.12), (0.42, 0.3), (0.42, 3.3), (0.6, 3.5), (1.3, 3.72)], (0, 1.2, 0), segs=36))
    for i in range(10): P.append(turned(M, 'dgrey', [(0, 0), (0.035, 0), (0.035, 0.05), (0, 0.055)], (math.cos(TAU * i / 10) * 0.78, 1.2 + math.sin(TAU * i / 10) * 0.78, 0.07), segs=6))
    for w, h, y0, y1, m in ((1.5, 2.55, 2.6, 8.2, 'steelw'), (1.32, 2.36, 7.8, 12.6, 'skin')):
        rings = []
        for y in (y0, y1):
            z = zf(y)
            rings.append([(px, y, z + pz) for px, pz in [(-w, 0.15), (-w + 0.1, 0), (w - 0.1, 0), (w, 0.15), (w, h - 0.15), (w - 0.1, h), (-w + 0.1, h), (-w, h - 0.15)]])
        o = C.loft('tn', rings, M[m], cap_start=True, cap_end=True, smooth=False)
        P.append(o)
        n = int((y1 - y0) / 0.62)
        for k in range(n + 1):
            y = y0 + (y1 - y0) * k / n
            for s in (-1, 1):
                P.append(box(M, m, (0.07, 0.09, h - 0.2), (s * (w + 0.02), y, zf(y) + h / 2), 0.02, 1))
        for s in (-1, 1):
            P.append(at(C.rbox('gl', (0.03, y1 - y0 - 0.8, 0.8), (0, 0, 0), M['cglass'], bev=0.01, segs=1), (s * (w + 0.012), (y0 + y1) / 2, zf((y0 + y1) / 2) + 1.45), RX(-1.5)))
            P.append(at(C.rbox('st', (0.03, y1 - y0 - 0.1, 0.24), (0, 0, 0), M['jnavy'], bev=0.01, segs=1), (s * (w + 0.03), (y0 + y1) / 2, zf((y0 + y1) / 2) + 0.55), RX(-1.5)))
    z = zf(13)
    # the cab: a rounded head with its folding canopy against the aeroplane (which stands to +X)
    P.append(turned(M, 'steelw', [(0, 0), (1.7, 0), (1.76, 0.06), (1.76, 2.5), (1.66, 2.68), (0, 2.8)], (0, 13.4, z), segs=36))
    drum(13.4, z, 1.76, 2.5, 100, 238, 5)
    for k in range(6):
        w, h, x = 1.45 - k * 0.012, 2.6 - 0.02 * k, 1.35 + k * 0.15
        P.append(C.tube('cn', [(x, 13.4 - w, z + 0.05), (x, 13.4 - w, z + h - 0.5), (x, 13.4 - w + 0.5, z + h), (x, 13.4 + w - 0.5, z + h), (x, 13.4 + w, z + h - 0.5), (x, 13.4 + w, z + 0.05)], radius=0.095, mat=M['dgrey'], res=3, bevel_res=2, smooth_path=False))
    P.append(box(M, 'winglow', (0.1, 2.2, 2.1), (1.4, 13.4, z + 1.15), 0.0))
    P.append(box(M, 'dgrey', (0.75, 2.5, 0.1), (1.85, 13.4, z - 0.02), 0.03))
    P.append(box(M, 'cglass', (1.5, 0.06, 0.9), (-0.2, 15.13, z + 1.6), 0.02))
    # the lift: two screw columns on a wheeled bogie
    for s in (-1, 1):
        P.append(C.tube('lc', [(s * 1.75, 10.2, 0.7), (s * 1.75, 10.2, zf(10.2) + 0.6)], radius=0.15, mat=M['steelw'], res=2, bevel_res=4, smooth_path=False))
        P.append(C.tube('lc2', [(s * 1.75, 10.2, zf(10.2) + 0.4), (s * 1.75, 10.2, zf(10.2) + 3.0)], radius=0.21, mat=M['hiv'], res=2, bevel_res=4, smooth_path=False))
        P += gearwheel(M, s * 0.85, 10.2, 0.5, 0.34)
    P.append(box(M, 'hiv', (4.0, 0.42, 0.34), (0, 10.2, 0.78), 0.05, 3))
    P.append(box(M, 'hiv', (3.9, 0.36, 0.26), (0, 10.2, zf(10.2) - 0.18), 0.05, 3))
    # the stairs down to the ramp, with their rails
    for k in range(16):
        P.append(box(M, 'zinc', (0.85, 0.27, 0.035), (-2.25, 12.2 - k * 0.27, 3.3 - k * 0.21), 0.006, 1))
    for e in (-2.7, -1.8):
        P.append(pipe(M, 'zinc', [(e, 12.35, 3.3), (e, 8.0, 0.05)], 0.045))
        P.append(pipe(M, 'hiv', [(e, 12.35, 4.3), (e, 8.0, 1.05), (e, 7.95, 0.1)], 0.028))
        for k in range(0, 17, 4):
            P.append(pipe(M, 'hiv', [(e, 12.3 - k * 0.27, 3.3 - k * 0.21), (e, 12.3 - k * 0.27, 4.28 - k * 0.21)], 0.022))
    P = bake(P + ST.build(M))
    for o in P if isinstance(P, (list, tuple)) else [P]:      # the plane stands to -X (boarding is on the pilot's left)
        o.data.transform(o.matrix_world)
        o.matrix_world = Matrix.Identity(4)
        o.data.transform(Matrix.Scale(-1, 4, (1, 0, 0)))
        o.data.flip_normals()
    return P, 'jet bridge', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (-1.0, 0.8, 0.4), 'zoom': 0.95}


def controltower():
    """the control tower: a tapering ribbed shaft, a glass cab leaning outward under a flat cap, radar and aerials; offices at its foot"""
    ST.by.clear()
    M, P = F.Lazy(), []
    prof = [(3.6, 0), (3.3, 2), (2.75, 9), (2.45, 18), (2.45, 24), (2.9, 27), (4.4, 29.6)]
    P.append(turned(M, 'conc', prof, segs=48))
    for k in range(12):                                      # fins that flare out to carry the cab
        a = TAU * k / 12
        c, s = math.cos(a), math.sin(a)
        P.append(C.loft('fn', [[((r + e) * c - w * s, (r + e) * s + w * c, z) for e, w in ((-0.1, -0.11), (0.32, -0.08), (0.32, 0.08), (-0.1, 0.11))] for r, z in prof], M['steelw']))
    for z, r in ((29.6, 4.9), (30.1, 5.0)):
        P.append(turned(M, 'steelw', [(0, z - 0.2), (r, z - 0.2), (r + 0.12, z - 0.1), (r + 0.12, z + 0.1), (r, z + 0.2), (0, z + 0.2)], segs=48))
    P.append(turned(M, 'jnavy', [(4.75, 29.7), (4.75, 31.2)], segs=48))
    # the walkway and rail
    P.append(turned(M, 'zinc', [(4.7, 31.15), (6.0, 31.15), (6.0, 31.3), (4.7, 31.3)], segs=48))
    n = 32
    for h in (0.55, 1.05):
        P.append(C.tube('rl', [(5.92 * math.cos(TAU * k / n), 5.92 * math.sin(TAU * k / n), 31.3 + h) for k in range(n)], radius=0.03, mat=M['steelw'], res=2, bevel_res=2, closed=True))
    for k in range(n):
        a = TAU * k / n
        P.append(pipe(M, 'steelw', [(5.92 * math.cos(a), 5.92 * math.sin(a), 31.3), (5.92 * math.cos(a), 5.92 * math.sin(a), 32.35)], 0.022))
    # the cab: eight leaning panes a side of twelve, posts between
    N, rb, rt, zb, zt = 12, 4.35, 5.35, 31.3, 34.7
    P.append(turned(M, 'winglow', [(0, 31.36), (4.1, 31.36)], segs=36))
    for k in range(N):
        a, b = TAU * k / N, TAU * (k + 1) / N
        q = [(rb * math.cos(a), rb * math.sin(a), zb + 0.8), (rb * math.cos(b), rb * math.sin(b), zb + 0.8), (rt * math.cos(b), rt * math.sin(b), zt), (rt * math.cos(a), rt * math.sin(a), zt)]
        P.append(quad(M, 'cglass', q))
        P.append(quad(M, 'steelw', [(rb * math.cos(a), rb * math.sin(a), zb), (rb * math.cos(b), rb * math.sin(b), zb), q[1], q[0]]))
        P.append(C.tube('ps', [q[0], q[3]], radius=0.075, mat=M['steelw'], res=1, bevel_res=2, smooth_path=False))
    P.append(turned(M, 'steelw', [(0, 34.65), (5.6, 34.65), (6.1, 34.85), (6.15, 35.05), (5.9, 35.2), (1.8, 35.6), (0, 35.65)], segs=48))
    P.append(turned(M, 'slat', [(5.3, 34.64), (5.95, 34.8)], segs=48))
    # radar bar, dishes, whips, a red beacon
    P.append(turned(M, 'zinc', [(0, 0), (0.7, 0), (0.7, 0.3), (0.35, 0.5), (0.3, 1.6), (0, 1.65)], (0, 0, 35.6), segs=28))
    P.append(C.loft('rd', [[(x, 0.32 * math.cos(q) - 0.25 * (1 - (x / 2.6) ** 2), 37.75 + 0.62 * math.sin(q)) for q in [math.pi * (0.15 + 0.7 * j / 10) - math.pi / 2 for j in range(11)]] for x in [-2.6 + 0.4 * k for k in range(14)]], M['hiv'], closed=False))
    o = C.solidify(P[-1], 0.08)
    P.append(pipe(M, 'zinc', [(0, 0.1, 37.0), (0, 0.1, 37.8)], 0.09))
    for x, y, h in ((2.8, 1.2, 4.2), (-2.6, 1.8, 3.4), (-1.6, -2.8, 2.6), (2.4, -2.2, 3.0)):
        P.append(C.tube('wh', [(x, y, 35.2), (x, y, 35.4 + h)], radius=0.035, mat=M['skin'], res=1, bevel_res=2, smooth_path=False))
        P.append(turned(M, 'navr', [(0, 0.16), (0.06, 0.14), (0.08, 0)], (x, y, 35.4 + h), segs=14))
    # ---- the base building
    P.append(box(M, 'conc', (17, 10, 4.2), (0, 1.0, 2.1), 0.05, 2, uv=0.3))
    P.append(box(M, 'steelw', (17.6, 10.6, 0.34), (0, 1.0, 4.3), 0.05, 2))
    curtain(M, -7.6, -1.6, 0.6, 3.6, -4.14, -1, 1.5, (2.9,), P)
    curtain(M, 1.6, 7.6, 0.6, 3.6, -4.14, -1, 1.5, (2.9,), P)
    P.append(box(M, 'winglow', (2.2, 0.05, 2.5), (0, -4.0, 1.27), 0.0))
    for e in (-1, 1):
        P.append(box(M, 'mull', (0.08, 0.14, 2.6), (e * 1.1, -4.08, 1.3), 0.012))
        P.append(box(M, 'cglass', (0.95, 0.04, 2.4), (e * 0.52, -4.08, 1.25), 0.004))
    P.append(box(M, 'mull', (0.08, 0.1, 2.5), (0, -4.1, 1.27), 0.012))
    P.append(box(M, 'steelw', (3.4, 1.7, 0.18), (0, -4.8, 2.85), 0.05, 2))
    P.append(letters('AIR TRAFFIC CONTROL', 0.42, M['jnavy'], (0, -4.05, 3.92), depth=0.03, bevel=0.0, spacing=1.1))
    P = bake(P + ST.build(M))
    return P, 'control tower', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.7, -1.0, 0.25), 'zoom': 1.0}


def hangar():
    """a maintenance hangar, 46 x 40 m, an arched roof on trusses, its doors slid open; the inside is really there. Opens to -Y"""
    ST.by.clear()
    M, P = F.Lazy(), []
    W, Dp, E = 23.0, 40.0, 8.0
    f = lambda x: E + 5.6 * math.sqrt(max(0.0, 1 - (x / (W + 0.9)) ** 2))
    xs = [-W - 0.6 + (2 * W + 1.2) * k / 44 for k in range(45)]
    for dz, m in ((0.0, 'corr'), (-0.22, 'steelw')):
        o = C.loft('hr', [[(x, y, f(x) + dz) for x in xs] for y in ((-0.8, Dp + 0.4) if not dz else (Dp + 0.4, -0.8))], M[m], closed=False)
        P.append(under(o) if dz else o)
    for k in range(27):                                      # ribs over the roof
        y = -0.4 + 1.55 * k
        P.append(C.loft('rb', [[(x, y - 0.05, f(x)), (x, y - 0.03, f(x) + 0.09), (x, y + 0.03, f(x) + 0.09), (x, y + 0.05, f(x))] for x in xs[::2]], M['corr'], closed=False))
    P.append(C.loft('fa', [[(x, -0.82, f(x) + 0.12) for x in xs], [(x, -0.82, f(x) - 0.55) for x in xs]], M['jnavy'], closed=False))
    for s in (-1, 1):
        P.append(box(M, 'corr', (0.24, Dp, E), (s * W, Dp / 2, E / 2), 0.0, uv=0.3))
        for k in range(26):
            P.append(box(M, 'corr', (0.1, 0.12, E - 0.1), (s * (W + 0.15), 0.8 + k * 1.54, E / 2), 0.03, 1))
        P.append(box(M, 'jnavy', (0.1, Dp, 0.7), (s * (W + 0.18), Dp / 2, E - 1.0), 0.02))
        for k in range(8):
            P.append(box(M, 'cglass', (0.12, 2.6, 1.1), (s * (W + 0.16), 3.8 + k * 4.62, 5.4), 0.02))
        # the doors: tall leaves stacked at each side
        for k in range(4):
            x = s * (W - 1.6 - k * 0.5)
            P.append(box(M, 'corr_n' if k % 2 else 'corr', (3.0, 0.14, 8.6), (x, -0.45 + k * 0.2, 4.35), 0.02, 1, uv=0.3))
            for j in range(5):
                P.append(box(M, 'steelw', (0.07, 0.06, 8.4), (x - 1.3 + j * 0.65, -0.55 + k * 0.2, 4.3), 0.012, 1))
    P.append(C.loft('bk', [[(x, Dp, 0) for x in xs[1:-1]], [(x, Dp, f(x) - 0.1) for x in xs[1:-1]]], M['corr'], closed=False))
    P.append(under(C.loft('bk', [[(x, Dp - 0.12, 0) for x in reversed(xs[1:-1])], [(x, Dp - 0.12, f(x) - 0.1) for x in reversed(xs[1:-1])]], M['corr'], closed=False)))
    P.append(under(C.loft('fb', [[(x, -0.7, f(x) + 0.05) for x in reversed(xs)], [(x, -0.7, f(x) - 0.55) for x in reversed(xs)]], M['steelw'], closed=False)))
    P.append(box(M, 'epoxyf', (2 * W, Dp, 0.05), (0, Dp / 2, 0.03), 0.0, uv=0.25))
    for x in (-0.09, ):
        P.append(box(M, 'hiv', (0.16, Dp - 3, 0.012), (0, Dp / 2, 0.062), 0.0))
    # trusses, lights, a crane beam
    for y in (1.0, 9.0, 17.0, 25.0, 33.0):
        top = [(x, y, f(x) - 0.45) for x in xs[2:-2:4]]
        bot = [(x, y, f(x) - 1.75) for x in xs[4:-4:4]]
        P.append(C.tube('tt', top, radius=0.09, mat=M['steelw'], res=2, bevel_res=2))
        P.append(C.tube('tb', bot, radius=0.09, mat=M['steelw'], res=2, bevel_res=2))
        for a, b in zip(bot, top[1:]):
            P.append(pipe(M, 'steelw', [a, b], 0.045))
        for a, b in zip(bot, top):
            P.append(pipe(M, 'steelw', [a, b], 0.045))
        for x in (-13, -4.5, 4.5, 13):
            P.append(turned(M, 'zinc', [(0.42, 0), (0.36, 0.12), (0.12, 0.3), (0.05, 0.42), (0, 0.42)], (x, y + 3, f(x) - 2.0), segs=24))
            P.append(turned(M, 'lightbox', [(0, 0.03), (0.38, 0.03)], (x, y + 3, f(x) - 2.0), segs=20))
        for s in (-1, 1):
            P.append(box(M, 'steelw', (0.34, 0.24, E), (s * (W - 0.35), y, E / 2), 0.03, 1))
    # what stands inside: tool chests, a work platform, drums, benches along the back
    r = random.Random(8)
    for k in range(6):
        x = -18 + k * 3.2
        P.append(box(M, 'bag2' if k % 3 else 'dgrey', (1.5, 0.7, 1.25), (x, Dp - 1.0, 0.78), 0.03, 2))
        for j in range(5):
            P.append(box(M, 'zinc', (1.3, 0.03, 0.04), (x, Dp - 1.37, 0.35 + j * 0.2), 0.01, 1))
        for e in (-0.6, 0.6):
            P.append(turned(M, 'jrubber', [(0, -0.03), (0.07, -0.03), (0.08, 0), (0.07, 0.03), (0, 0.03)], (x + e, Dp - 1.0, 0.1), RY(90), 14))
    for k in range(7):
        x, y = 15 + (k % 4) * 0.72, Dp - 1.2 - (k // 4) * 0.72
        P.append(turned(M, 'royal' if k % 2 else 'hiv', [(0, 0), (0.29, 0), (0.3, 0.03), (0.285, 0.05), (0.285, 0.29), (0.3, 0.31), (0.285, 0.33), (0.285, 0.58), (0.3, 0.6), (0.285, 0.62), (0.285, 0.85), (0.3, 0.88), (0.27, 0.88), (0, 0.86)], (x, y, 0.06), segs=26))
    for lv in (0, 1):
        z = 2.2 + lv * 2.0
        P.append(box(M, 'zinc', (5.0, 2.2, 0.08), (-18.4, 14, z), 0.01))
        for a in (-20.8, -16.0):
            for b in (12.95, 15.05):
                P.append(pipe(M, 'hiv', [(a, b, 0.05), (a, b, z + 1.05)], 0.045))
        for b in (12.95, 15.05):
            P.append(pipe(M, 'hiv', [(-20.8, b, z + 1.05), (-16.0, b, z + 1.05)], 0.035))
            P.append(pipe(M, 'hiv', [(-20.8, b, z + 0.55), (-16.0, b, z + 0.55)], 0.025))
    P.append(letters('EMPIRE AVIATION', 1.7, M['goldlit'], (0, -0.9, f(0) - 1.62), depth=0.08, bevel=0.015, spacing=1.12))
    P.append(box(M, 'jnavy', (24, 0.12, 2.5), (0, -0.78, f(0) - 1.62), 0.04))
    P = bake(P + ST.build(M))
    return P, 'aircraft hangar', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.45, -1.0, 0.3), 'zoom': 0.9}


F.Lazy.MAKE.update({
    'rwyw': lambda: glow('field_white', (0.75, 0.74, 0.7), (1.0, 0.93, 0.78), 0.5), 'taxib': lambda: glow('field_blue', (0.02, 0.07, 0.5), (0.05, 0.22, 1.0), 0.5),
    'goldlit': lambda: C.pbr('sign_gold_lit', color=(0.72, 0.46, 0.12), rough=0.28, metal=0.6, emit=(1.0, 0.66, 0.2), emit_strength=0.05),
    'papir': lambda: glow('field_red', (0.6, 0.03, 0.02), (1.0, 0.06, 0.03), 0.8), 'sock': lambda: flat('windsock_orange', (0.85, 0.2, 0.02), 0.75), 'signg': lambda: flat('road_sign_blue', (0.01, 0.055, 0.22), 0.4),
    'reflw': lambda: flat('road_sign_white', (0.85, 0.86, 0.84), 0.4), 'lounge': lambda: C.pbr('term_glass_lit', color=(0.06, 0.09, 0.11), rough=0.07, metal=0.4, emit=(1.0, 0.8, 0.52), emit_strength=0.05),
})
F.Lazy.MAKE['epoxyf'] = lambda: C.pbr('hangar_floor', asset='Concrete034', tint=(0.5, 0.52, 0.53), mix=0.7, rough=0.25, normal=0.15)


def suitcase(M, m, w, d, h, loc, rz=0.0, lay=False):
    Q = [C.softbox('sc', (w, d, h), radius=0.05, step=0.3, mat=M[m], loc=(0, 0, h / 2 + 0.03))]
    for s in (-1, 1):
        Q.append(C.rbox('stp', (0.03, d + 0.012, h * 0.86), (s * w * 0.28, 0, h / 2 + 0.03), M['dgrey'], bev=0.0, segs=1))
        Q.append(turned(M, 'dgrey', [(0, -0.02), (0.03, -0.02), (0.03, 0.02), (0, 0.02)], (s * w * 0.36, 0, 0.03), RY(90), 12))
    Q.append(C.tube('hd', [(-0.09, 0, h + 0.02), (-0.08, 0, h + 0.075), (0.08, 0, h + 0.075), (0.09, 0, h + 0.02)], radius=0.012, mat=M['dgrey'], res=3, bevel_res=1))
    R = RX(90 if lay else 0)
    return [at(o, loc, RZ(rz) @ R) for o in Q]


def bagtrain():
    """a baggage tug and two loaded carts, 9 m, nose toward -Y"""
    ST.by.clear()
    M, P = F.Lazy(), []
    P.append(C.softbox('tb', (1.35, 2.5, 0.62), radius=0.1, step=0.12, mat=M['skin'], loc=(0, -3.4, 0.62)))
    P.append(C.softbox('th', (1.3, 0.95, 0.34), radius=0.12, step=0.1, mat=M['jnavy'], loc=(0, -4.15, 1.02)))
    P.append(C.softbox('se', (1.1, 0.5, 0.14), radius=0.05, step=0.08, mat=M['dgrey'], loc=(0, -2.75, 1.03)))
    P.append(at(C.softbox('sb', (1.1, 0.14, 0.5), radius=0.05, step=0.08, mat=M['dgrey']), (0, -2.45, 1.32), RX(-8)))
    P.append(C.tube('stw', [(0.19 * math.cos(q) - 0.3, -3.35 + 0.06 * math.sin(q), 1.42 + 0.17 * math.sin(q)) for q in [TAU * k / 20 for k in range(20)]], radius=0.016, mat=M['jblack'], res=2, bevel_res=2, closed=True))
    P.append(pipe(M, 'dgrey', [(-0.3, -3.36, 1.42), (-0.3, -3.62, 1.12)], 0.024))
    for x in (-0.6, 0.6):
        for y in (-4.25, -2.55):
            P += gearwheel(M, x, y, 0.33, 0.2)
        for y in (-3.75, -2.35):
            P.append(pipe(M, 'dgrey', [(x, y, 0.95), (x, y + 0.08, 2.05)], 0.03))
        P.append(turned(M, 'lightbox', [(0, 0.0), (0.09, 0.0), (0.1, -0.03)], (x * 0.75, -4.66, 0.86), RX(90), 18))
        P.append(box(M, 'tail', (0.16, 0.03, 0.08), (x * 0.8, -2.14, 0.8), 0.01))
    P.append(C.softbox('rf', (1.4, 1.75, 0.09), radius=0.04, step=0.15, mat=M['skin'], loc=(0, -2.98, 2.1)))
    P.append(turned(M, 'amber', [(0, 0.16), (0.06, 0.14), (0.08, 0)], (0.35, -2.7, 2.14), segs=16))
    r = random.Random(3)
    for c in (0.0, 3.3):
        P.append(box(M, 'zinc', (1.6, 2.5, 0.1), (0, c, 0.56), 0.02))
        P.append(pipe(M, 'dgrey', [(0, c - 1.25, 0.5), (0, c - 2.0, 0.42)], 0.04))
        for x in (-0.62, 0.62):
            for y in (c - 0.85, c + 0.85):
                P += gearwheel(M, x, y, 0.24, 0.14)
        for x in (-0.76, 0.76):
            for y in (c - 1.2, c + 1.2):
                P.append(pipe(M, 'zinc', [(x, y, 0.58), (x, y, 1.95)], 0.028))
        P.append(C.loft('cv', [[(x, y, 1.95 + 0.16 * (1 - (x / 0.84) ** 2)) for x in [-0.84 + 0.14 * k for k in range(13)]] for y in (c - 1.3, c + 1.3)], M['jnavy'], closed=False))
        C.solidify(P[-1], 0.03)
        for lv in range(2):
            for i in range(4):
                for j in range(2):
                    P += suitcase(M, 'bag%d' % r.randint(1, 4), 0.46 + r.random() * 0.16, 0.24 + r.random() * 0.05, 0.62 + r.random() * 0.08, (-0.36 + j * 0.72, c - 1.2 + i * 0.62 + 0.62, 0.74 + lv * 0.3), 90 * 0 + r.uniform(-7, 7), True)
    P = bake(P + ST.build(M))
    return P, 'baggage tug and carts', {'origin': (0, 0, 0)}, {'_keep_origin': True}


def fueltruck():
    """an airfield refueller, 8.6 m, nose toward -Y"""
    ST.by.clear()
    M, P = F.Lazy(), []
    P.append(C.softbox('cb', (2.3, 1.9, 1.5), radius=0.16, step=0.16, mat=M['skin'], loc=(0, -3.2, 1.55)))
    P.append(C.loft('wsn', [[(x, y, z) for x in [-1.0 + 0.25 * k for k in range(9)]] for y, z in ((-4.165, 1.62), (-4.16, 1.95), (-4.1, 2.18))], M['jglass'], closed=False))
    P.append(C.softbox('gr', (1.5, 0.05, 0.34), radius=0.02, step=0.2, mat=M['dgrey'], loc=(0, -4.17, 1.15)))
    P.append(C.softbox('bm', (2.35, 0.24, 0.3), radius=0.06, step=0.15, mat=M['dgrey'], loc=(0, -4.2, 0.66)))
    P.append(C.loft('tk', [[(1.12 * math.sin(q) * k, y, 1.95 + 0.92 * math.cos(q) * k) for q in [TAU * j / 36 for j in range(36)]] for y, k in ((-1.95, 0.02), (-1.93, 0.75), (-1.85, 0.94), (-1.7, 1.0), (3.7, 1.0), (3.85, 0.94), (3.93, 0.75), (3.95, 0.02))], M['skin']))
    P.append(C.loft('ts', [[(1.13 * math.sin(q), y, 1.95 + 0.93 * math.cos(q)) for q in [TAU * j / 36 for j in range(36)]] for y in (0.4, 1.0)], M['jgold']))
    P.append(box(M, 'dgrey', (0.95, 8.0, 0.22), (0, -0.1, 0.86), 0.03))
    for s in (-1, 1):
        P.append(C.softbox('dw', (0.03, 0.95, 0.55), radius=0.012, step=0.2, mat=M['jglass'], loc=(s * 1.155, -3.35, 1.88)))
        P.append(C.softbox('mr', (0.1, 0.16, 0.36), radius=0.03, step=0.08, mat=M['dgrey'], loc=(s * 1.42, -3.95, 1.85)))
        P.append(pipe(M, 'dgrey', [(s * 1.1, -3.9, 1.9), (s * 1.4, -3.95, 1.9)], 0.02))
        P.append(turned(M, 'lightbox', [(0, 0), (0.12, 0), (0.13, -0.03)], (s * 0.88, -4.2, 1.08), RX(90), 20))
        P.append(box(M, 'tail', (0.22, 0.04, 0.12), (s * 0.85, 4.02, 0.95), 0.012))
        for y in (-3.1, 1.6, 2.75):
            P += gearwheel(M, s * 0.98, y, 0.48, 0.3)
        P.append(C.softbox('cbn', (0.4, 1.7, 0.8), radius=0.04, step=0.2, mat=M['corr'], loc=(s * 0.93, -0.6, 0.92)))
        o = letters('JET A', 0.55, M['jnavy'], (0, 0, 0), depth=0.012, bevel=0.0)
        P.append(at(o, (s * 1.13, 2.4, 1.95), RZ(90 * s)))
    for k in range(5):
        P.append(C.tube('hs', [(1.16 + 0.02, -0.6 + 0.3 * math.cos(q) * (1 - k * 0.12), 0.95 + 0.3 * math.sin(q) * (1 - k * 0.12)) for q in [TAU * j / 20 for j in range(20)]], radius=0.022, mat=M['jblack'], res=2, bevel_res=1, closed=True))
    P.append(box(M, 'zinc', (0.6, 4.6, 0.04), (0, 1.0, 2.9), 0.01))
    P.append(turned(M, 'amber', [(0, 0.17), (0.07, 0.15), (0.09, 0)], (0, -3.0, 2.3), segs=16))
    P = bake(P + ST.build(M))
    return P, 'fuel truck', {'origin': (0, 0, 0)}, {'_keep_origin': True}


def apronmast():
    """a 20 m floodlight mast with a ring of lamps"""
    ST.by.clear()
    M, P = F.Lazy(), []
    P.append(turned(M, 'zinc', [(0, 0), (0.42, 0), (0.42, 0.06), (0.28, 0.12), (0.26, 1.2), (0.11, 20), (0, 20.05)], segs=20))
    P.append(C.tube('rg', [(1.1 * math.cos(TAU * k / 24), 1.1 * math.sin(TAU * k / 24), 19.3) for k in range(24)], radius=0.05, mat=M['zinc'], res=2, bevel_res=2, closed=True))
    for k in range(8):
        a = TAU * k / 8
        c, s = math.cos(a), math.sin(a)
        P.append(pipe(M, 'zinc', [(0.1 * c, 0.1 * s, 19.5), (1.1 * c, 1.1 * s, 19.3)], 0.03))
        for o in (C.softbox('lh', (0.62, 0.5, 0.16), radius=0.05, step=0.4, mat=M['dgrey']), C.softbox('ll', (0.5, 0.38, 0.03), radius=0.01, step=0.2, mat=M['lightbox'], loc=(0, 0, -0.08))):
            P.append(at(o, (1.35 * c, 1.35 * s, 19.2), RZ(math.degrees(a) + 90) @ RX(28)))
    P.append(turned(M, 'navr', [(0, 0.2), (0.07, 0.17), (0.09, 0)], (0, 0, 20.05), segs=14))
    P = bake(P + ST.build(M))
    return P, 'apron floodlight mast', {'origin': (0, 0, 0)}, {'_keep_origin': True}


def fieldlight(m, name):
    def f():
        """an elevated airfield light: a frangible stem, a cast collar and a domed lens"""
        ST.by.clear()
        M, P = F.Lazy(), []
        P.append(turned(M, 'hiv', [(0, 0), (0.15, 0), (0.16, 0.015), (0.15, 0.035), (0.045, 0.05), (0.035, 0.22), (0.075, 0.25), (0.08, 0.28), (0, 0.285)], segs=14))
        P.append(turned(M, m, [(0.062, 0.28), (0.07, 0.31), (0.06, 0.36), (0.03, 0.39), (0, 0.395)], segs=14))
        return bake(P), name, {'origin': (0, 0, 0)}, {'_keep_origin': True}
    return f


def papi():
    """glide-path lights: four boxed projectors on legs, two white, two red; they look toward -Y"""
    ST.by.clear()
    M, P = F.Lazy(), []
    for k in range(4):
        x = -4.5 + 3 * k
        P.append(C.softbox('pb', (0.75, 0.95, 0.34), radius=0.05, step=0.3, mat=M['hiv'], loc=(x, 0, 0.62)))
        P.append(C.softbox('ph', (0.8, 0.22, 0.05), radius=0.02, step=0.3, mat=M['dgrey'], loc=(x, -0.5, 0.81)))
        for e in (-0.2, 0.2):
            P.append(turned(M, 'rwyw' if k < 2 else 'papir', [(0, 0.03), (0.07, 0.022), (0.1, 0)], (x + e, -0.48, 0.62), RX(90), 18))
        for a in (-0.28, 0.28):
            for b in (-0.35, 0.35):
                P.append(pipe(M, 'zinc', [(x + a, b, 0), (x + a, b, 0.47)], 0.025))
        P.append(turned(M, 'conc', [(0, 0), (0.62, 0), (0.6, 0.05), (0, 0.05)], (x, 0, 0), segs=24))
    return bake(P), 'glide path lights', {'origin': (0, 0, 0)}, {'_keep_origin': True}


def windsock():
    """a windsock on its mast, blown toward +X, five rings of orange and white"""
    ST.by.clear()
    M, P = F.Lazy(), []
    P.append(turned(M, 'conc', [(0, 0), (0.5, 0), (0.48, 0.1), (0, 0.1)], segs=24))
    P.append(turned(M, 'skin', [(0.09, 0.1), (0.075, 3), (0.045, 6.4), (0, 6.45)], segs=16))
    P.append(C.tube('rg', [(0.12, 0.42 * math.cos(TAU * k / 20), 5.95 + 0.42 * math.sin(TAU * k / 20)) for k in range(20)], radius=0.02, mat=M['zinc'], res=2, bevel_res=2, closed=True))
    for e in (-0.42, 0.42):
        P.append(pipe(M, 'zinc', [(0, 0, 5.95 + e), (0.12, 0, 5.95 + e)], 0.018))
    c = lambda u: (0.12 + 3.5 * u - 0.12 * u * u, 0.10 * math.sin(4.2 * u) * u, 5.95 - 0.62 * u * u)
    R = lambda u, q: (0.42 - 0.2 * u) * (1 + 0.05 * math.sin(3 * q + 9 * u) * u)
    for b in range(5):
        rings = []
        for i in range(6):
            u = (b + i / 5) / 5
            x, y, z = c(u)
            rings.append([(x + 0.3 * u * R(u, q) * math.sin(q), y + R(u, q) * math.cos(q), z + R(u, q) * math.sin(q)) for q in [TAU * j / 24 for j in range(24)]])
        o = C.loft('sk', rings, M['skin' if b % 2 else 'sock'], smooth=True)
        C.solidify(o, 0.012)
        P.append(o)
    return bake(P), 'windsock', {'origin': (0, 0, 0)}, {'_keep_origin': True}


def roadsign():
    """the approach road's overhead sign: a curved mast each side, three panels. Reads from -Y; 15 m clear"""
    ST.by.clear()
    M, P = F.Lazy(), []
    for s in (-1, 1):
        P.append(turned(M, 'conc', [(0, 0), (0.45, 0), (0.43, 0.55), (0, 0.55)], (s * 8.2, 0, 0), segs=24))
        P.append(C.tube('ms', [(s * 8.2, 0, 0.5), (s * 8.2, 0, 5.2), (s * 7.9, 0, 6.3), (s * 6.9, 0, 6.75), (0, 0, 6.85)], radius=0.17, mat=M['steelw'], res=8, bevel_res=5))
    P.append(pipe(M, 'steelw', [(-8.2, 0, 5.05), (8.2, 0, 5.05)], 0.09))
    for x, w, a, b in ((-4.9, 4.7, 'ARRIVALS', 'BAGGAGE CLAIM'), (0, 4.7, 'DEPARTURES', 'TICKETING'), (4.9, 4.7, 'PARKING', 'SHORT STAY')):
        P.append(C.softbox('pn', (w, 0.07, 1.75), radius=0.03, step=0.6, mat=M['reflw'], loc=(x, -0.2, 5.95)))
        P.append(C.softbox('pf', (w - 0.12, 0.05, 1.63), radius=0.02, step=0.6, mat=M['signg'], loc=(x, -0.225, 5.95)))
        P.append(letters(a, 0.56, M['reflw'], (x, -0.265, 6.22), depth=0.01, bevel=0.0, spacing=1.06))
        P.append(letters(b, 0.34, M['hiv'], (x, -0.265, 5.52), depth=0.01, bevel=0.0, spacing=1.06))
        for e in (-1.4, 1.4):
            P.append(pipe(M, 'steelw', [(x + e, -0.14, 5.0), (x + e, -0.14, 6.85)], 0.04))
    return bake(P + ST.build(M)), 'airport road sign', {'origin': (0, 0, 0)}, {'_keep_origin': True}


if __name__ == '__main__':
    C.run({'airliner': airliner, 'airliner_b': lambda: airliner('islander'), 'bizjet': bizjet, 'terminal': terminal, 'jetbridge': jetbridge, 'controltower': controltower,
           'hangar': hangar, 'bagtrain': bagtrain, 'fueltruck': fueltruck, 'apronmast': apronmast, 'rwylight': fieldlight('rwyw', 'runway edge light'), 'taxilight': fieldlight('taxib', 'taxiway edge light'), 'papi': papi, 'windsock': windsock, 'roadsign': roadsign})
