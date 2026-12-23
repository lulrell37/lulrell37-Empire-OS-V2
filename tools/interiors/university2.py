"""Empire University's furniture, the second half: the science hall, Founders Hall and the residence halls (university.py has the library and the
shared tools). Fronts face -Y; metres.    .tools/blender.sh -b -t 3 --python tools/interiors/university2.py -- all | un_dino un_bed …
"""
import os, sys, math, random
import bpy
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import university as U
from university import D, C, Lz, S, rb, Boxes, mould, panel, lamp, openbook, chair, sheet, monitor, keyboard, turned, pipe, letters, at, flat, glow, RX, RY, RZ, TAU, softbox, tube, loft, pbr, soft, move, book, _noise
R0 = random.Random
D.MAKE.update({
    'chrome': lambda: pbr('un_chrome', asset='Metal049A', tint=(0.78, 0.79, 0.80), rough=0.14, rough_tex=False, metal=1.0, normal=0.05, size=512),
    'relic': lambda: pbr('un_relic', asset='Marble012', tint=(0.50, 0.38, 0.24), mix=0.72, rough=0.6, normal=0.5, size=512),
    'steelw': lambda: pbr('un_enamel', asset='Metal032', tint=(0.80, 0.81, 0.79), mix=0.93, rough=0.35, metal=0.1, normal=0.15, size=512),
    'ochre': lambda: pbr('un_goldcloth', asset='Fabric026', tint=(0.62, 0.40, 0.08), mix=0.93, rough=0.85, normal=0.6, size=512),
    'forest': lambda: pbr('un_greencloth', asset='Fabric026', tint=(0.03, 0.16, 0.08), mix=0.93, rough=0.9, normal=0.6, size=512),
    'royalc': lambda: pbr('un_bluecloth', asset='Fabric026', tint=(0.03, 0.07, 0.28), mix=0.93, rough=0.9, normal=0.6, size=512),
    'sheetw': lambda: pbr('un_linen', asset='Fabric026', tint=(0.82, 0.81, 0.77), mix=0.9, rough=0.95, normal=0.5, size=512),
    'maple': lambda: pbr('un_maple', asset='Wood049', tint=(0.60, 0.40, 0.22), mix=0.62, rough=0.42, normal=0.3, size=512),
    'telew': lambda: flat('un_telescope', (0.83, 0.83, 0.80), 0.28, coat=0.5),
    'fossil': lambda: pbr('un_fossil', asset='Marble012', tint=(0.36, 0.25, 0.15), mix=0.8, rough=0.6, normal=0.6, size=512),
    'gas': lambda: flat('un_gasgiant', (0.72, 0.50, 0.30), 0.55), 'mars': lambda: flat('un_mars', (0.60, 0.20, 0.09), 0.7),
    'venus': lambda: flat('un_venus', (0.80, 0.66, 0.42), 0.6), 'neptune': lambda: flat('un_neptune', (0.10, 0.22, 0.62), 0.5),
    'uranus': lambda: flat('un_uranus', (0.45, 0.70, 0.72), 0.5), 'moon': lambda: flat('un_mercury', (0.38, 0.36, 0.34), 0.8), 'ring': lambda: flat('un_ring', (0.66, 0.56, 0.42), 0.6),
})


def rod(M, m, pts, rad, segs=10, squash=1.0):
    """a limb along a path with its own radius at each point (bones, shells, tapering tubes), closed at both ends"""
    p = np.array(pts, float)
    t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1)[:, None]
    up = np.array((0, 0, 1.0)) if abs(t[0][2]) < 0.9 else np.array((0, 1.0, 0))
    rg = []
    for q, d, r in zip(p, t, rad):
        a = np.cross(d, up)
        a /= np.linalg.norm(a)
        b = np.cross(a, d)
        up = b
        rg.append([tuple(q + r * (math.cos(TAU * k / segs) * a * squash + math.sin(TAU * k / segs) * b)) for k in range(segs)])
    return loft('rod', rg, M[m], cap_start=True, cap_end=True, closed=True)


def bone(M, a, b, r0, r1, m='relic'):
    """a long bone: a shaft that waists in the middle and swells to a knuckle at each end"""
    a, b = np.array(a, float), np.array(b, float)
    T = (0, 0.04, 0.1, 0.2, 0.5, 0.8, 0.9, 0.96, 1)
    W = (0.5, 1.0, 1.05, 0.7, 0.55, 0.65, 1.0, 1.0, 0.5)
    return rod(M, m, [a + (b - a) * t for t in T], [(r0 + (r1 - r0) * t) * w for t, w in zip(T, W)], 10)


def plate(M, m, outer, holes=(), t=0.02, bev=0.004):
    """a flat piece cut to an outline (in X and Z), with holes, standing upright at y 0"""
    cu = bpy.data.curves.new('pl', 'CURVE')
    cu.dimensions, cu.fill_mode, cu.extrude, cu.bevel_depth, cu.bevel_resolution = '2D', 'BOTH', max(0.0005, t / 2 - bev), bev, 2
    for pts in (outer, *holes):
        sp = cu.splines.new('BEZIER')
        sp.bezier_points.add(len(pts) - 1)
        for bp, q in zip(sp.bezier_points, pts):
            bp.co = (q[0], q[1], 0)
            bp.handle_left_type = bp.handle_right_type = 'VECTOR' if len(q) > 2 else 'AUTO'
        sp.use_cyclic_u, sp.resolution_u = True, 5
    cu.materials.append(M[m])
    o = C.link(bpy.data.objects.new('pl', cu))
    o = at(o, (0, 0, 0), RX(90))
    C.uv_box(o, 0.6)
    return o


# =============================================================================== the science hall
def b_dino():
    """a mounted hunting dinosaur, five metres nose to tail, on an oak plinth with its label"""
    M, P, r = Lz(), [], R0(3)
    # the backbone, tail tip to skull
    K = np.array([(2.75, 1.52), (2.3, 1.46), (1.8, 1.47), (1.2, 1.52), (0.6, 1.60), (0.1, 1.64), (-0.4, 1.60), (-0.85, 1.58), (-1.15, 1.72), (-1.32, 1.93), (-1.52, 2.06)])
    s = np.linspace(0, len(K) - 1, 400)
    def cr(v):
        o = []
        for q in s:
            i = min(int(q), len(K) - 2)
            f = q - i
            a, b, c, d = K[max(i - 1, 0), v], K[i, v], K[i + 1, v], K[min(i + 2, len(K) - 1), v]
            o.append(0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f ** 3))
        return np.array(o)
    X, Z = cr(0), cr(1)
    L = np.concatenate([[0], np.cumsum(np.hypot(np.diff(X), np.diff(Z)))])
    pt = lambda d: (np.interp(d, L, X), np.interp(d, L, Z))
    sway = lambda x: 0.10 * math.sin(max(0, x - 0.4) * 1.5)
    d, V = 0.0, []
    while d < L[-1] - 0.05:
        x, z = pt(d)
        big = np.interp(x, [-1.5, -0.9, 0.2, 0.9, 2.75], [0.040, 0.045, 0.058, 0.046, 0.010])
        x2, z2 = pt(d + big * 1.7)
        V.append((x, sway(x), z, big))
        P.append(rod(M, 'relic', [(x + (x2 - x) * t, sway(x), z + (z2 - z) * t) for t in (0, 0.08, 0.3, 0.6, 0.85, 0.94)], [big * w for w in (0.8, 1, 0.68, 0.68, 1, 0.8)], 12))
        up = np.interp(x, [-1.5, -1.0, -0.2, 0.7, 2.2, 2.7], [0.05, 0.08, 0.17, 0.17, 0.05, 0.012])
        tx, tz = -(z2 - z) / math.hypot(x2 - x, z2 - z), (x2 - x) / math.hypot(x2 - x, z2 - z)
        if tz < 0:
            tx, tz = -tx, -tz
        cx, cz = (x + x2) / 2, (z + z2) / 2
        lean = 0.05 if x > -0.9 else 0
        P.append(rod(M, 'relic', [(cx + tx * big * 0.7, sway(x), cz + tz * big * 0.7), (cx + tx * (big + up * 0.5) + lean * 0.4, sway(x), cz + tz * (big + up * 0.5)), (cx + tx * (big + up) + lean, sway(x), cz + tz * (big + up))], [big * 0.42, big * 0.36, big * 0.42], 8, 0.35))
        if x < 2.0:
            for q in (-1, 1):
                w = big * (1.9 if x < 0.9 else 1.3)
                P.append(rod(M, 'relic', [(cx, sway(x) + q * big * 0.5, cz + big * 0.45), (cx + 0.02, sway(x) + q * w, cz + big * 0.7)], [big * 0.26, big * 0.14], 6))
        if 0.75 < x < 2.2:                                    # chevrons under the tail
            P.append(rod(M, 'relic', [(cx, sway(x), cz - big), (cx + 0.05, sway(x), cz - big - 0.13 * (2.4 - x) / 1.6)], [big * 0.25, big * 0.14], 6))
        d += big * 1.9
    # the ribs
    for k in range(13):
        x = 0.02 - k * 0.075
        z = float(Z[np.argmin(abs(X - x))])
        deep = (0.36, 0.46, 0.55, 0.62, 0.67, 0.70, 0.71, 0.71, 0.69, 0.65, 0.58, 0.48, 0.36)[k]
        for q in (-1, 1):
            pts = [(x, q * 0.03, z), (x + 0.02, q * 0.15, z + 0.015), (x + 0.05, q * 0.235, z - deep * 0.28), (x + 0.075, q * 0.225, z - deep * 0.62), (x + 0.07, q * 0.11, z - deep)]
            P.append(tube('rib', pts, radius=0.0145, mat=M['relic'], res=7, bevel_res=2, taper=(1.0, 0.45)))
    for k in range(9):                                        # belly ribs
        x = -0.72 + k * 0.085
        z = 0.90 + 0.02 * k + 0.006 * k * k * 0.5
        P.append(tube('ga', [(x + 0.03, -0.15, z + 0.06), (x - 0.02, 0, z), (x + 0.03, 0.15, z + 0.06)], radius=0.0065, mat=M['relic'], res=5, bevel_res=1))
    # the hips
    for q in (-1, 1):
        o = plate(M, 'relic', [(0.98, 1.66), (0.86, 1.84), (0.5, 1.90), (0.18, 1.80), (0.12, 1.62), (0.30, 1.60), (0.38, 1.50), (0.52, 1.56), (0.66, 1.50), (0.72, 1.60)], [[(0.44 + 0.05 * math.cos(a), 1.62 + 0.05 * math.sin(a)) for a in (0, 1.57, 3.14, 4.71)]], 0.026, 0.008)
        P.append(at(o, (0, q * 0.10, 0), RZ(q * 3)))
        P.append(rod(M, 'relic', [(0.40, q * 0.10, 1.53), (0.20, q * 0.05, 1.22), (0.10, q * 0.02, 1.02), (0.0, q * 0.02, 0.98), (0.26, q * 0.02, 0.98)], [0.036, 0.022, 0.026, 0.02, 0.026], 9))
        P.append(rod(M, 'relic', [(0.60, q * 0.10, 1.53), (0.80, q * 0.05, 1.27), (0.94, q * 0.02, 1.08)], [0.034, 0.018, 0.026], 9))
        # shoulder blade and the short arm
        P.append(rod(M, 'relic', [(-0.30, q * 0.25, 1.60), (-0.55, q * 0.27, 1.45), (-0.80, q * 0.22, 1.24)], [0.05, 0.028, 0.05], 10, 0.4))
        e, w = (-0.68, q * 0.27, 1.02), (-0.90, q * 0.25, 0.96)
        P += [bone(M, (-0.80, q * 0.22, 1.24), e, 0.030, 0.026), bone(M, e, w, 0.017, 0.016), bone(M, (e[0] + 0.01, e[1] + q * 0.025, e[2] - 0.01), (w[0], w[1] + q * 0.02, w[2] - 0.01), 0.014, 0.013)]
        for j in (-1, 0, 1):
            a = np.array(w) + (0, j * 0.022, 0)
            P += [bone(M, a, a + (-0.08, j * 0.012, -0.03), 0.012, 0.010), bone(M, a + (-0.08, j * 0.012, -0.03), a + (-0.14, j * 0.016, -0.08), 0.010, 0.009),
                  rod(M, 'fossil', [a + (-0.14, j * 0.016, -0.08), a + (-0.175, j * 0.017, -0.125), a + (-0.165, j * 0.017, -0.175)], [0.012, 0.009, 0.001], 8)]
        # the legs: mid stride
        hip, knee, ank, toe = ((0.44, q * 0.17, 1.60), (0.02, q * 0.22, 1.14), (0.47, q * 0.20, 0.62), (0.24, q * 0.20, 0.25)) if q < 0 else ((0.44, q * 0.17, 1.60), (0.30, q * 0.22, 1.02), (0.92, q * 0.20, 0.68), (0.80, q * 0.20, 0.25))
        P += [bone(M, hip, knee, 0.066, 0.064), bone(M, knee, ank, 0.052, 0.044), bone(M, (knee[0] + 0.03, knee[1] + q * 0.045, knee[2] - 0.04), (ank[0], ank[1] + q * 0.03, ank[2] + 0.04), 0.022, 0.016)]
        for j in (-1, 0, 1):
            a, b = np.array(ank) + (0, j * 0.03, -0.02), np.array(toe) + (0, j * 0.055, 0)
            P.append(bone(M, a, b, 0.027, 0.03))
            for n, (u, v) in enumerate(((0.12, -0.04), (0.10, -0.012), (0.075, 0.0))):
                c = b + (-u, j * u * 0.45, v)
                P.append(bone(M, b, c, 0.026 - n * 0.004, 0.022 - n * 0.004))
                b = c
            P.append(rod(M, 'fossil', [b, b + (-0.05, j * 0.02, 0.008), b + (-0.10, j * 0.035, -0.03)], [0.018, 0.013, 0.001], 8))
    n0 = len(P)
    # the skull: two pierced sides leaning together, a roof, the jaw hanging open, and teeth
    up = [(0.0, 0.05), (-0.03, 0.17), (-0.10, 0.255), (-0.22, 0.265), (-0.30, 0.24), (-0.45, 0.20), (-0.58, 0.14), (-0.63, 0.06), (-0.60, 0.0), (-0.42, 0.012), (-0.22, 0.0), (-0.12, -0.03), (-0.03, -0.05)]
    ell = lambda x, z, a, b, k=7, t=0.0: [(x + a * math.cos(q) * math.cos(t) - b * math.sin(q) * math.sin(t), z + a * math.cos(q) * math.sin(t) + b * math.sin(q) * math.cos(t)) for q in [TAU * i / k for i in range(k)]]
    for q in (-1, 1):
        sk = plate(M, 'relic', up, [ell(-0.055, 0.10, 0.022, 0.07), ell(-0.165, 0.155, 0.042, 0.068, 8, -0.2), ell(-0.32, 0.115, 0.075, 0.058, 7, 0.3), ell(-0.55, 0.095, 0.034, 0.02, 7, -0.6)], 0.02, 0.006)
        P.append(at(at(sk, (0, 0, 0), RZ(q * 7.5)), (-1.53, q * 0.105, 1.93)))
        jw = plate(M, 'relic', [(0.0, 0.0), (-0.02, 0.055), (-0.13, 0.06), (-0.22, 0.03), (-0.42, 0.012), (-0.56, 0.02), (-0.575, -0.025), (-0.50, -0.055), (-0.30, -0.052), (-0.12, -0.062)], [ell(-0.16, 0.0, 0.036, 0.018)], 0.02, 0.006)
        P.append(at(at(at(jw, (0, 0, 0), RY(-17)), (0, 0, 0), RZ(q * 7)), (-1.55, q * 0.10, 1.86)))
        for i in range(13):
            f = 0.24 + i * 0.028
            y = q * (0.105 - f * math.tan(math.radians(7.5)))
            h = 0.05 * (1 - 0.4 * abs(i - 5) / 8) * r.uniform(0.75, 1.1)
            zz = 1.93 + (0.005 if f < 0.5 else 0.004)
            P.append(rod(M, 'fossil', [(-1.53 - f, y, zz), (-1.53 - f - 0.002, y, zz - h * 0.6), (-1.53 - f + 0.012, y, zz - h)], [0.0085, 0.0065, 0.0008], 8))
            if i < 12:
                g = 0.2 + i * 0.029
                ca, sa = math.cos(math.radians(17)), math.sin(math.radians(17))
                P.append(rod(M, 'fossil', [(-1.55 - g * ca, q * (0.10 - g * 0.123), 1.86 - g * sa + 0.02), (-1.55 - g * ca + 0.012, q * (0.10 - g * 0.123), 1.86 - g * sa + 0.02 + h * 0.8)], [0.007, 0.0008], 8))
    for a, b, ra, rbb in (((-1.56, 2.17), (-1.80, 2.19), 0.085, 0.075), ((-1.80, 2.19), (-2.12, 2.06), 0.072, 0.036)):
        P.append(rod(M, 'relic', [(a[0] + (b[0] - a[0]) * t, 0, a[1] + (b[1] - a[1]) * t - 0.012) for t in (0, 0.3, 0.7, 1)], [0.016] * 4, 12, ra / 0.016 if ra > 0.08 else 3.4))
    P.append(soft(M, 'relic', (0.10, 0.17, 0.13), (-1.57, 0, 2.06), 0.04, 0.03))
    for i in range(n0, len(P)):                               # drawn small: the head of a hunter this long is bigger
        P[i] = C.apply_mods(P[i])
        for v in P[i].data.vertices:
            v.co = ((v.co.x + 1.5) * 1.32 - 1.5, v.co.y * 1.25, (v.co.z - 2.0) * 1.32 + 2.02)
    # steel stand, plinth, boulders, label
    for x in (-0.55, 0.62):
        z = float(Z[np.argmin(abs(X - x))]) - 0.07
        P += [pipe(M, 'black', [(x, 0, 0.2), (x, 0, z)], 0.017), turned(M, 'black', [(0, 0), (0.09, 0), (0.09, 0.012), (0.03, 0.02), (0, 0.02)], (x, 0, 0.2), None, 24), rb(M, 'black', (0.09, 0.12, 0.012), (x, 0, z), 0.003)]
    P += [pipe(M, 'black', [(2.0, 0.02, 0.2), (2.0, 0.07, 1.42)], 0.011)]
    P += [rb(M, 'dkoak', (3.3, 1.35, 0.17), (0.42, 0, 0.085), 0.012), rb(M, 'rock', (3.16, 1.21, 0.03), (0.42, 0, 0.185), 0.01)]
    P.append(mould(M, 'dkoak', -1.235, 2.075, -0.674, 0.0, [(0, 0), (0.03, 0), (0.03, 0.05), (0.012, 0.07), (0, 0.075)]))
    for k in range(9):
        x, y, a = r.uniform(-1.0, 1.9), r.choice((-1, 1)) * r.uniform(0.38, 0.52), r.uniform(0.05, 0.13)
        o = soft(M, 'rock', (a * 1.6, a * 1.2, a), (0, 0, 0), a * 0.42, a * 0.3, RZ(r.uniform(0, 180)))
        for v in o.data.vertices:
            v.co *= 1 + 0.16 * math.sin(v.co.x * 41 + k) * math.cos(v.co.y * 37 + v.co.z * 23)
        P.append(at(o, (x, y, 0.2 + a * 0.3)))
    P += [rb(M, 'gold', (0.72, 0.012, 0.10), (0.42, -0.682, 0.115), 0.003), at(letters('IMPERATOR FEROX', 0.036, M['black'], (0, 0, 0), depth=0.001, bevel=0.0002), (0.42, -0.6895, 0.128)), at(letters('LATE JURASSIC  ·  EMPIRE QUARRY, 1924', 0.016, M['black'], (0, 0, 0), depth=0.001, bevel=0.0002), (0.42, -0.6895, 0.088))]
    return P, 'mounted dinosaur skeleton', {}


def b_theatre():
    """one bank of a lecture theatre: four stepped rows of curved oak benches with writing ledges and tip-up seats"""
    M, P, W = Lz(), [], 4.1
    for k in range(4):
        y0, h = k * 0.98, 0.2 * k
        if k:
            P.append(rb(M, 'maple', (W, 0.98 * (4 - k) + 0.0, 0.2), (0, y0 + 0.98 * (4 - k) / 2, h - 0.1), 0.006))
            P.append(rb(M, 'gold', (W, 0.03, 0.006), (0, y0 + 0.012, h + 0.002), 0.002))
        yb = y0 + 0.16                                         # the desk: a panelled front, a sloped ledge with a lip
        P.append(rb(M, 'dkoak', (W - 0.1, 0.028, 0.66), (0, yb, h + 0.36), 0.004))
        for i in range(5):
            P += panel(M, 'dkoak', 0.72, 0.5, -1.6 + i * 0.8, yb - 0.014, h + 0.12)
        P.append(at(C.rbox('ld', (W - 0.06, 0.34, 0.026), (0, 0, 0), M['dkoak'], bev=0.006, segs=2), (0, yb + 0.14, h + 0.73), RX(-5)))
        P.append(rb(M, 'dkoak', (W - 0.06, 0.016, 0.03), (0, yb + 0.305, h + 0.725), 0.005))
        for s in (-1, 0, 1):
            P.append(rb(M, 'dkoak', (0.034, 0.3, 0.68), (s * (W / 2 - 0.07), yb + 0.14, h + 0.36), 0.005))
        for i in range(6):                                     # tip-up seats
            x = -1.7 + i * 0.68
            yy = y0 + 0.80
            up = (i * 7 + k * 5) % 4 != 0
            P.append(at(soft(M, 'crimson', (0.52, 0.06, 0.40), (0, 0, 0.2), 0.025, 0.14), (x, yy + 0.06, h + 0.46), RX(-9)))
            P.append(at(C.rbox('sb', (0.55, 0.02, 0.44), (0, 0, 0.2), M['dkoak'], bev=0.008, segs=2), (x, yy + 0.10, h + 0.46), RX(-9)))
            st = soft(M, 'crimson', (0.50, 0.38, 0.06), (0, -0.2, 0.0), 0.025, 0.14)
            sb = C.rbox('su', (0.51, 0.39, 0.016), (0, -0.2, -0.038), M['dkoak'], bev=0.006, segs=2)
            for o in (st, sb):
                P.append(at(o, (x, yy + 0.02, h + 0.44), RX(-74 if up else 0)))
        for i in range(7):
            x = -2.04 + i * 0.68
            P += [rb(M, 'black', (0.022, 0.05, 0.62), (x, y0 + 0.80, h + 0.31), 0.005), rb(M, 'dkoak', (0.05, 0.27, 0.028), (x, y0 + 0.70, h + 0.63), 0.01)]
        rr = R0(k + 5)
        for i in range(2):
            x = rr.uniform(-1.7, 1.7)
            P.append(sheet(M, 'paper', 0.21, 0.297, (x, yb + 0.15, h + 0.747), rr.uniform(-12, 12)))
    return P, 'lecture theatre seating', {}


FORM = (('E = mc²', -1.42, 0.62, 0.17), ('F = G m₁m₂ / r²', -1.42, 0.34, 0.105), ('∇·E = ρ / ε₀', -0.36, 0.68, 0.10), ('∇·B = 0', -0.36, 0.5, 0.10), ('∇×E = −∂B/∂t', -0.36, 0.32, 0.10))


def b_boards():
    """a pair of sliding slate boards in an oak frame, full of working, with the ledge, chalk and dusters"""
    M, P, W, Z0 = Lz(), [], 4.3, 0.78
    P += [rb(M, 'dkoak', (W + 0.2, 0.05, 2.5), (0, 0.02, Z0 + 1.22), 0.005)]
    for s in (-1, 1):
        P.append(rb(M, 'dkoak', (0.11, 0.13, 2.62), (s * (W / 2 + 0.06), -0.03, Z0 + 1.24), 0.008))
        for z in (0.12, 2.32):
            P.append(turned(M, 'gold', [(0, 0), (0.035, 0), (0.04, 0.008), (0.03, 0.02), (0, 0.024)], (s * (W / 2 + 0.06), -0.095, Z0 + z), RX(90), 24))
    P.append(mould(M, 'dkoak', -W / 2 - 0.16, W / 2 + 0.16, -0.09, Z0 + 2.5, [(0.12, 0), (0, 0), (-0.02, 0.02), (-0.035, 0.05), (-0.06, 0.07), (-0.06, 0.09), (0.12, 0.09)]))
    for y, z, n in ((-0.03, Z0 + 1.28, 0), (-0.062, Z0 + 0.06, 1)):
        P += [rb(M, 'slate', (W - 0.08, 0.016, 1.12), (0, y, z + 0.58), 0.002)]
        for zz in (z + 0.01, z + 1.15):
            P.append(rb(M, 'maple', (W, 0.03, 0.05), (0, y - 0.004, zz), 0.005))
        for s in (-1, 1):
            P.append(rb(M, 'maple', (0.05, 0.03, 1.17), (s * (W / 2 - 0.025), y - 0.004, z + 0.58), 0.005))
        wr = lambda t, x, h, q, a='LEFT': P.append(at(letters(t, q, M['chalk'], (0, 0, 0), depth=0.0004, bevel=0.0, align=a), (x, y - 0.0092, z + h)))
        ln = lambda pts, rr=0.0035: P.append(tube('ch', [(a, y - 0.0085, z + b) for a, b in pts], radius=rr, mat=M['chalk'], res=6, bevel_res=0))
        if n == 0:
            wr('E = mc²', -2.0, 0.92, 0.17), wr('F = G m1 m2 / r²', -2.0, 0.66, 0.10), wr('v = √(2GM / r)', -2.0, 0.44, 0.10), wr('= 11.2 km/s', -1.72, 0.25, 0.10)
            ln([(0.32 + 0.52 * math.cos(a), 0.60 + 0.30 * math.sin(a)) for a in np.linspace(0, TAU, 25)])
            ln([(0.62 + 0.055 * math.cos(a), 0.60 + 0.055 * math.sin(a)) for a in np.linspace(0, TAU, 15)], 0.006)
            ln([(-0.12 + 0.02 * math.cos(a), 0.76 + 0.02 * math.sin(a)) for a in np.linspace(0, TAU, 9)], 0.007)
            ln([(0.62, 0.60), (-0.12, 0.76)]), ln([(0.62, 0.60), (-0.02, 0.38)])
            wr('Kepler II: equal areas,', 1.02, 0.92, 0.075), wr('equal times', 1.02, 0.81, 0.075), wr('T² = 4π² a³ / GM', 1.02, 0.58, 0.095), wr('HW: ch. 7, 1-12 (due Fri)', 1.02, 0.25, 0.062)
        else:
            ln([(-1.95, 0.2), (-1.95, 1.02)]), ln([(-1.95, 0.2), (-0.75, 0.2)])
            ln([(x, 0.24 + 0.68 * math.exp(-((x + 1.38) / 0.2) ** 2)) for x in np.linspace(-1.92, -0.8, 22)], 0.0045)
            wr('ψ(x)', -1.18, 0.88, 0.08), wr('x', -0.72, 0.17, 0.07)
            wr('iħ ∂ψ/∂t = Ĥψ', -0.45, 0.86, 0.125), wr('Δx Δp ≥ ħ / 2', -0.45, 0.60, 0.125), wr('do not erase!', -0.45, 0.26, 0.08)
            for k in range(6):                                 # benzene
                a, b = math.radians(60 * k + 30), math.radians(60 * k + 90)
                ln([(1.45 + 0.27 * math.cos(a), 0.6 + 0.27 * math.sin(a)), (1.45 + 0.27 * math.cos(b), 0.6 + 0.27 * math.sin(b))], 0.0045)
                if k % 2:
                    ln([(1.45 + 0.215 * math.cos(a), 0.6 + 0.215 * math.sin(a)), (1.45 + 0.215 * math.cos(b), 0.6 + 0.215 * math.sin(b))], 0.0045)
            wr('OH', 1.83, 0.99, 0.08), ln([(1.68, 0.735), (1.81, 0.94)], 0.0045)
    P.append(rb(M, 'dkoak', (W + 0.1, 0.16, 0.03), (0, -0.11, Z0), 0.006))
    P.append(rb(M, 'dkoak', (W + 0.1, 0.014, 0.03), (0, -0.185, Z0 + 0.022), 0.004))
    for x, c in ((-1.5, 'chalk'), (-1.38, 'chalk'), (-1.29, 'yellow'), (0.7, 'chalk'), (0.82, 'sky')):
        P.append(turned(M, c, [(0, 0), (0.0055, 0), (0.0055, 0.07), (0, 0.07)], (x, -0.12, Z0 + 0.021), RY(90), 10))
    for x in (-0.6, 1.4):
        P += [rb(M, 'maple', (0.15, 0.05, 0.02), (x, -0.12, Z0 + 0.05), 0.006), rb(M, 'fabric', (0.15, 0.05, 0.024), (x, -0.12, Z0 + 0.028), 0.006)]
    return P, 'sliding chalkboards', {}, {'_keep_z': True}


def flask(M, x, y, z, m, s=1.0, kind=0):
    """glassware with something in it: a flask, a beaker or a round-bottomed one"""
    pr = ([(0, 0), (0.05, 0), (0.054, 0.006), (0.02, 0.085), (0.017, 0.125), (0.021, 0.13)], [(0, 0), (0.036, 0), (0.039, 0.004), (0.039, 0.095), (0.043, 0.1)], [(0, 0), (0.02, 0.004), (0.045, 0.03), (0.05, 0.055), (0.04, 0.085), (0.016, 0.105), (0.015, 0.16), (0.019, 0.163)])[kind]
    lq = ([(0, 0.003), (0.047, 0.003), (0.034, 0.045), (0, 0.045)], [(0, 0.004), (0.035, 0.004), (0.035, 0.06), (0, 0.06)], [(0, 0.005), (0.018, 0.007), (0.042, 0.031), (0.046, 0.055), (0, 0.056)])[kind]
    return [turned(M, 'glass', [(a * s, b * s) for a, b in pr], (x, y, z), None, 20), turned(M, m, [(a * s, b * s) for a, b in lq], (x, y, z), None, 18)]


def b_demo(lab=False):
    """the lecturer's bench: panelled oak, a black top, a sink with a swan-neck tap, gas, glassware on a stand, a cradle of steel balls"""
    M, P, W, Dd, H = Lz(), [], 3.4, 0.9, 0.92
    P += [rb(M, 'black', (W - 0.12, Dd - 0.14, 0.1), (0, 0, 0.05), 0.004), rb(M, 'dkoak', (W - 0.04, Dd - 0.06, H - 0.14), (0, 0, 0.1 + (H - 0.14) / 2), 0.006), rb(M, 'epoxy', (W, Dd, 0.04), (0, 0, H - 0.02), 0.008)]
    for i in range(5):
        P += panel(M, 'dkoak', 0.58, 0.64, -1.3 + i * 0.65, -Dd / 2 + 0.03, 0.17)
    for s in (-1, 1):
        P.append(rb(M, 'dkoak', (0.07, 0.03, H - 0.14), (s * (W / 2 - 0.055), -Dd / 2 + 0.025, 0.1 + (H - 0.14) / 2), 0.006))
    for i in range(4):                                         # the lecturer's side: drawers and doors
        x = -1.2 + i * 0.8
        for z, h in ((0.72, 0.15), (0.38, 0.46)):
            P += [rb(M, 'dkoak', (0.74, 0.022, h), (x, Dd / 2 - 0.024, z), 0.006), pipe(M, 'gold', [(x - 0.06, Dd / 2 + 0.018, z + h * 0.28), (x + 0.06, Dd / 2 + 0.018, z + h * 0.28)], 0.005)]
    # the sink
    x = 1.3
    P += [rb(M, 'white', (0.44, 0.36, 0.012), (x, 0.1, H + 0.002), 0.006), rb(M, 'black', (0.38, 0.30, 0.004), (x, 0.1, H + 0.0085), 0.002), turned(M, 'chrome', [(0, 0), (0.022, 0), (0.02, 0.003), (0, 0.003)], (x, 0.1, H + 0.011), None, 20)]
    P += [turned(M, 'chrome', [(0, 0), (0.03, 0), (0.03, 0.012), (0.013, 0.02), (0.013, 0.05), (0, 0.05)], (x, 0.33, H), None, 24), tube('tp', [(x, 0.33, H + 0.04), (x, 0.33, H + 0.28), (x, 0.27, H + 0.36), (x, 0.18, H + 0.33), (x, 0.17, H + 0.27)], radius=0.011, mat=M['chrome'], res=10, bevel_res=4)]
    for s, c in ((-1, 'red'), (1, 'blue')):
        P += [turned(M, 'chrome', [(0, 0), (0.014, 0), (0.012, 0.045), (0, 0.045)], (x + s * 0.07, 0.33, H), None, 16), rb(M, 'chrome', (0.06, 0.012, 0.01), (x + s * 0.07, 0.33, H + 0.05), 0.003), turned(M, c, [(0, 0), (0.009, 0), (0.009, 0.004), (0, 0.004)], (x + s * 0.07, 0.33, H + 0.055), None, 12)]
    # gas taps and a burner, with its flame
    for gx in (-0.35, 0.75):
        P += [turned(M, 'gold', [(0, 0), (0.024, 0), (0.024, 0.008), (0.01, 0.014), (0.01, 0.09), (0, 0.09)], (gx, 0.3, H), None, 18)]
        for s in (-1, 1):
            P += [tube('gt', [(gx, 0.3, H + 0.07), (gx + s * 0.05, 0.3, H + 0.075), (gx + s * 0.10, 0.3, H + 0.06)], radius=0.006, mat=M['gold'], res=5, bevel_res=2), rb(M, 'yellow', (0.012, 0.045, 0.01), (gx + s * 0.045, 0.3, H + 0.088), 0.003)]
    bx = -0.62
    P += [turned(M, 'chrome', [(0, 0), (0.045, 0), (0.045, 0.01), (0.012, 0.022), (0.012, 0.03), (0.017, 0.03), (0.017, 0.05), (0.0095, 0.05), (0.0095, 0.14), (0, 0.14)], (bx, 0.02, H), None, 24), turned(M, 'neptune', [(0, 0), (0.009, 0.004), (0.012, 0.03), (0.006, 0.07), (0, 0.10)], (bx, 0.02, H + 0.14), None, 14),
          tube('hs', [(bx + 0.03, 0.02, H + 0.016), (bx + 0.12, 0.10, H + 0.01), (bx + 0.1, 0.24, H + 0.02), (-0.45, 0.3, H + 0.06)], radius=0.007, mat=M['orange'], res=8, bevel_res=3)]
    P += [rb(M, 'black', (0.17, 0.24, 0.014), (bx - 0.02, 0.1, H + 0.007), 0.004), pipe(M, 'chrome', [(bx - 0.02, 0.17, H), (bx - 0.02, 0.17, H + 0.56)], 0.006), pipe(M, 'chrome', [(bx - 0.02, 0.19, H + 0.26), (bx - 0.02, 0.09, H + 0.26)], 0.005)]
    P.append(at(tube('rg', [(bx + 0.055 * math.cos(a), 0.03 + 0.055 * math.sin(a), H + 0.26) for a in np.linspace(0, TAU, 13)[:-1]], radius=0.004, mat=M['chrome'], res=4, bevel_res=2, closed=True), (0, 0, 0)))
    P += flask(M, bx, 0.03, H + 0.263, 'neptune', 1.25, 2)
    for i, (fx, fy, c, k) in enumerate(((-1.42, 0.12, 'green2', 0), (-1.28, -0.02, 'orange', 1), (-1.14, 0.16, 'red', 0), (-1.0, 0.0, 'sky', 1), (-1.36, 0.28, 'yellow', 2))):
        P += flask(M, fx, fy, H, c, 1.15, k)
    if lab:                                                    # S.T.E.P.H.A.N.I.E.'s: that end stays clear, the experiments happen there (labScene.js)
        return P, 'demonstration bench, the working end clear', {}
    # the cradle
    cx, cy = 0.2, -0.05
    P.append(rb(M, 'dkoak', (0.36, 0.2, 0.024), (cx, cy, H + 0.012), 0.006))
    for s in (-1, 1):
        P.append(pipe(M, 'chrome', [(cx - 0.15, cy + s * 0.075, H + 0.02), (cx - 0.15, cy + s * 0.075, H + 0.29), (cx + 0.15, cy + s * 0.075, H + 0.29), (cx + 0.15, cy + s * 0.075, H + 0.02)], 0.005))
    for i in range(5):
        x0 = cx + (i - 2) * 0.036
        a = math.radians(-34) if i == 0 else 0
        px, pz = x0 + 0.2 * math.sin(a), H + 0.29 - 0.2 * math.cos(a)
        P.append(turned(M, 'chrome', [(0.018 * math.sin(math.pi * k / 12), -0.018 * math.cos(math.pi * k / 12)) for k in range(13)], (px, cy, pz), None, 20))
        for s in (-1, 1):
            P.append(pipe(M, 'steel', [(x0, cy + s * 0.075, H + 0.29), (px, cy, pz + 0.017)], 0.0008))
    P += openbook(M, 0.75, -0.08, H, 6, 1.0, 'green2')
    return P, 'demonstration bench', {}


def b_scope():
    """the observatory's great refractor: a four-metre white tube with brass ends on an iron pier, its wheel, clock drive and counterweight"""
    M, P = Lz(), []
    # the pier: a round cast column with a flared foot and a bolted flange
    P.append(turned(M, 'black', [(0, 0), (0.46, 0), (0.46, 0.05), (0.42, 0.08), (0.27, 0.2), (0.21, 0.42), (0.19, 1.05), (0.21, 1.25), (0.26, 1.31), (0.26, 1.38), (0, 1.38)], (0, 0, 0), None, 48))
    for k in range(8):
        a = TAU * k / 8
        P.append(turned(M, 'steel', [(0, 0), (0.026, 0), (0.026, 0.018), (0.02, 0.024), (0, 0.024)], (0.405 * math.cos(a), 0.405 * math.sin(a), 0.07), None, 6))
        P.append(rb(M, 'black', (0.02, 0.13, 0.24), (0.27 * math.cos(a + 0.39), 0.27 * math.sin(a + 0.39), 0.2), 0.006, RZ(math.degrees(a + 0.39) - 90)))
    P += [rb(M, 'gold', (0.2, 0.01, 0.1), (0, -0.2, 0.86), 0.004), at(letters('EMPIRE OBSERVATORY', 0.014, M['black'], (0, 0, 0), depth=0.001, bevel=0.0002), (0, -0.206, 0.878)), at(letters('1903', 0.026, M['black'], (0, 0, 0), depth=0.001, bevel=0.0002), (0, -0.206, 0.842))]
    # polar axis: a housing tipped to the pole, the hour circle, the drive wheel
    T = lambda o: at(at(o, (0, 0, 0), RX(-39 + 90 - 90)), (0, 0, 1.62))
    ax = RX(-39)
    P.append(at(soft(M, 'black', (0.30, 0.74, 0.27), (0, 0, 0), 0.05, 0.05), (0, 0.02, 1.52), RX(39)))
    dy, dz = math.cos(math.radians(39)), math.sin(math.radians(39))
    q = lambda t: (0, 0.02 + dy * t, 1.52 + dz * t)
    P.append(at(turned(M, 'gold', [(0, 0), (0.31, 0), (0.32, 0.008), (0.32, 0.03), (0.31, 0.038), (0.10, 0.04), (0, 0.04)], (0, 0, 0), None, 72), q(0.36), RX(-51)))
    P.append(at(turned(M, 'black', [(0, 0), (0.15, 0), (0.15, 0.17), (0.11, 0.2), (0, 0.2)], (0, 0, 0), None, 40), q(0.40), RX(-51)))
    P.append(at(turned(M, 'gold', [(0, 0), (0.17, 0), (0.18, 0.006), (0.18, 0.02), (0.05, 0.022), (0, 0.022)], (0, 0, 0), None, 56), q(-0.42), RX(-51)))
    hd = np.array(q(0.62))                                     # the head; the declination axis runs left to right through it
    P.append(at(turned(M, 'black', [(0, -0.34), (0.10, -0.34), (0.12, -0.3), (0.12, 0.26), (0.17, 0.3), (0.17, 0.34), (0, 0.34)], (0, 0, 0), None, 40), tuple(hd), RY(90)))
    P.append(at(turned(M, 'gold', [(0, 0), (0.21, 0), (0.215, 0.006), (0.215, 0.022), (0, 0.022)], (0, 0, 0), None, 60), tuple(hd + (0.27, 0, 0)), RY(90)))
    P.append(pipe(M, 'steel', [tuple(hd + (-0.3, 0, 0)), tuple(hd + (-1.0, 0, 0))], 0.036))
    for k, w in enumerate((0.17, 0.17, 0.13)):
        P.append(at(turned(M, 'black', [(0, 0), (w - 0.012, 0), (w, 0.012), (w, 0.095), (w - 0.012, 0.107), (0, 0.107)], (0, 0, 0), None, 40), tuple(hd + (-0.95 + k * 0.12, 0, 0)), RY(90)))
    # the tube, up through the slit: axis tilted 48 degrees in the Y-Z plane, eyepiece low at -Y
    c = hd + (0.52, 0, 0)
    el = math.radians(48)
    u = np.array((0, math.cos(el), math.sin(el)))
    def ring(prof, m, t0, segs=56, off=(0, 0)):
        o = turned(M, m, prof, (0, 0, 0), None, segs)
        n = np.array((0, -math.sin(el), math.cos(el)))
        b = c + u * t0 + n * off[1] + np.array((1, 0, 0)) * off[0]
        P.append(at(o, tuple(b), RX(-(90 - 48))))
    ring([(0, 0), (0.115, 0), (0.17, 0.12), (0.175, 0.14), (0.175, 2.95), (0, 2.95)], 'telew', -1.35)
    ring([(0.176, 0), (0.205, 0.0), (0.205, 0.03), (0.215, 0.05), (0.215, 0.62), (0.205, 0.63), (0.185, 0.63), (0.18, 0.3)], 'telew', 1.55)
    ring([(0.17, 0), (0.224, 0), (0.228, 0.008), (0.228, 0.045), (0.224, 0.053), (0.17, 0.053)], 'gold', 1.56)
    ring([(0.17, 0), (0.224, 0), (0.224, 0.03), (0.17, 0.03)], 'gold', 2.15)
    ring([(0, 0), (0.10, 0.004), (0.17, 0.016), (0.17, 0.02), (0, 0.02)], 'case', 1.7)
    for t in (-1.2, -0.42, 0.4, 1.1):
        ring([(0.17, 0), (0.187, 0), (0.19, 0.005), (0.19, 0.035), (0.187, 0.04), (0.17, 0.04)], 'gold', t)
    P.append(at(soft(M, 'black', (0.2, 0.5, 0.16), (0, 0, 0), 0.03, 0.04), tuple(hd + (0.41, 0, 0)), RX(48)))
    # the eye end: focuser, wheel, eyepiece, a finder riding on top
    ring([(0, 0), (0.05, 0), (0.05, 0.16), (0.115, 0.18), (0.115, 0.2), (0, 0.2)], 'gold', -1.54)
    ring([(0, 0), (0.03, 0), (0.036, 0.008), (0.036, 0.05), (0.024, 0.06), (0.024, 0.18), (0, 0.18)], 'black', -1.71)
    n = np.array((0, -math.sin(el), math.cos(el)))
    e = c + u * -1.46
    for s in (-1, 1):
        P += [pipe(M, 'gold', [tuple(e + (s * 0.04, 0, 0)), tuple(e + (s * 0.12, 0, 0))], 0.008), at(turned(M, 'gold', [(0, 0), (0.034, 0), (0.036, 0.004), (0.036, 0.016), (0, 0.02)], (0, 0, 0), None, 24), tuple(e + (s * 0.11, 0, 0)), RY(90 * s))]
    ring([(0, 0), (0.028, 0), (0.028, 0.78), (0.04, 0.8), (0.04, 1.0), (0, 1.0)], 'telew', -1.3, 24, (0, 0.25))
    ring([(0, 0), (0.016, 0), (0.02, 0.006), (0.014, 0.05), (0.014, 0.1), (0, 0.1)], 'gold', -1.4, 20, (0, 0.25))
    for t in (-1.05, -0.5):
        b = c + u * t
        P.append(pipe(M, 'gold', [tuple(b + n * 0.17), tuple(b + n * 0.23)], 0.011))
    wh = c + u * -1.02                                         # the guiding wheel, a ship's wheel in brass
    P.append(at(tube('wh', [(0.15 * math.cos(a), 0.15 * math.sin(a), 0) for a in np.linspace(0, TAU, 17)[:-1]], radius=0.009, mat=M['gold'], res=5, bevel_res=3, closed=True), tuple(wh - n * 0.30), RX(48)))
    for k in range(6):
        a = TAU * k / 6
        P.append(at(pipe(M, 'gold', [(0, 0, 0), (0.19 * math.cos(a), 0.19 * math.sin(a), 0)], 0.006), tuple(wh - n * 0.30), RX(48)))
    P.append(pipe(M, 'gold', [tuple(wh - n * 0.31), tuple(wh - n * 0.17)], 0.012))
    # the clock drive in its glass case on the pier
    P += [rb(M, 'dkoak', (0.26, 0.2, 0.03), (0, -0.28, 1.0), 0.005), rb(M, 'case', (0.24, 0.18, 0.26), (0, -0.28, 1.145), 0.002), rb(M, 'dkoak', (0.26, 0.2, 0.025), (0, -0.28, 1.285), 0.005)]
    for k, (gx, gz, gr) in enumerate(((-0.05, 1.12, 0.055), (0.04, 1.16, 0.036), (0.03, 1.08, 0.028), (-0.02, 1.21, 0.026))):
        P += [turned(M, 'gold', [(0, 0), (gr, 0), (gr, 0.007), (0, 0.007)], (gx, -0.27 - k * 0.012, gz), RX(90), 24)]
        for j in range(16):
            a = TAU * j / 16
            P.append(rb(M, 'gold', (0.005, 0.007, 0.007), (gx + (gr + 0.002) * math.cos(a), -0.2735 - k * 0.012, gz + (gr + 0.002) * math.sin(a)), 0.001, RY(-math.degrees(a))))
    return P, 'observatory telescope', {}


def b_ammonite():
    """a great ammonite standing on a slate-grey plinth, lit from its base"""
    M, P = Lz(), []
    N, turns = 320, 4.6
    rg, S0, seg = [], 0.42, 14
    pts, rad = [], []
    for i in range(N):
        t = i / (N - 1)
        a = turns * TAU * t
        g = math.exp(0.105 * (a - turns * TAU))               # grows by the same factor every turn
        R = 0.40 * g
        rb_ = 0.138 * g * (1 + 0.05 * math.cos(a * 17))       # the ribs across the shell
        pts.append((R * math.cos(a), R * math.sin(a), rb_))
    for i, (x, z, w) in enumerate(pts):
        l = math.hypot(x, z) or 1e-6
        ex, ez = x / l, z / l
        rg.append([(x + ex * math.cos(q) * w * 1.12, math.sin(q) * w * 0.86, z + ez * math.cos(q) * w * 1.12) for q in [TAU * k / seg for k in range(seg)]])
    sh = loft('am', rg, M['fossil'], cap_start=True, cap_end=True, closed=True)
    P.append(at(sh, (0, 0, 1.52), RY(-28)))
    P += [rb(M, 'stone', (0.86, 0.5, 0.86), (0, 0, 0.47), 0.012), rb(M, 'stone', (0.94, 0.58, 0.06), (0, 0, 0.03), 0.01), rb(M, 'stone', (0.92, 0.56, 0.05), (0, 0, 0.925), 0.012)]
    P += [rb(M, 'black', (0.34, 0.16, 0.05), (0, 0, 0.972), 0.012), pipe(M, 'black', [(-0.07, 0.1, 0.99), (-0.1, 0.12, 1.45)], 0.01), pipe(M, 'black', [(0.07, 0.1, 0.99), (0.1, 0.12, 1.45)], 0.01), rb(M, 'black', (0.12, 0.13, 0.03), (0, 0, 1.005), 0.01)]
    P += [rb(M, 'gold', (0.46, 0.008, 0.12), (0, -0.253, 0.62), 0.003), at(letters('AMMONITE', 0.034, M['black'], (0, 0, 0), depth=0.001, bevel=0.0002), (0, -0.258, 0.642)), at(letters('180 million years old. You may touch it.', 0.0155, M['black'], (0, 0, 0), depth=0.001, bevel=0.0002), (0, -0.258, 0.59))]
    return P, 'giant ammonite on a plinth', {}


def b_planets():
    """an orrery hung from the ceiling: the sun and the planets on brass arms (origin at the ceiling)"""
    M, P, z = Lz(), [], -1.25
    ball = lambda r, m, x, y, zz, s=32: turned(M, m, [(r * math.sin(math.pi * k / 18), -r * math.cos(math.pi * k / 18)) for k in range(19)], (x, y, zz), None, s)
    P += [turned(M, 'gold', [(0, 0), (0.14, 0), (0.14, -0.015), (0.05, -0.05), (0.02, -0.07), (0, -0.07)], (0, 0, 0), None, 36), pipe(M, 'gold', [(0, 0, -0.05), (0, 0, z + 0.2)], 0.014), ball(0.21, 'sun', 0, 0, z, 40)]
    for k in range(4):
        P.append(turned(M, 'gold', [(0.014, 0), (0.05, 0), (0.054, 0.006), (0.05, 0.016), (0.014, 0.018)], (0, 0, z + 0.24 + k * 0.035), None, 32))
    pl = (('moon', 0.036, 0.40, 20), ('venus', 0.058, 0.58, 140), ('ocean', 0.062, 0.80, 250), ('mars', 0.046, 1.0, 330), ('gas', 0.135, 1.32, 75), ('venus', 0.11, 1.68, 195), ('uranus', 0.08, 1.95, 290), ('neptune', 0.078, 2.2, 30))
    for i, (m, r, d, a) in enumerate(pl):
        a = math.radians(a)
        x, y, h = d * math.cos(a), d * math.sin(a), z + 0.25 + (i // 2) * 0.035
        P += [tube('arm', [(0, 0, h), (x * 0.5, y * 0.5, h + 0.015), (x, y, h)], radius=0.007, mat=M['gold'], res=6, bevel_res=3), pipe(M, 'gold', [(x, y, h), (x, y, z + r)], 0.004), ball(r, m, x, y, z, 28), turned(M, 'gold', [(0, 0), (0.012, 0), (0.012, 0.012), (0, 0.016)], (x, y, h), None, 12)]
        P.append(tube('orb', [(d * math.cos(q), d * math.sin(q), z) for q in np.linspace(0, TAU, 41)[:-1]], radius=0.0028, mat=M['gold'], res=2, bevel_res=1, closed=True))
        if i == 2:
            P += [ball(0.017, 'moon', x + 0.11, y, z + 0.02, 14), tube('mo', [(x + 0.11 * math.cos(q), y + 0.11 * math.sin(q), z + 0.02 * math.cos(q)) for q in np.linspace(0, TAU, 17)[:-1]], radius=0.0016, mat=M['gold'], res=3, bevel_res=1, closed=True)]
            for q in range(5):
                P.append(at(soft(M, 'land', (0.05, 0.04, 0.012), (0, 0, 0.056), 0.005, 0.012), (x, y, z), RY(40 + q * 61) @ RZ(q * 77)))
        if i == 4:
            for zz, w in ((-0.06, 0.9), (0.0, 1.0), (0.055, 0.92)):
                P.append(turned(M, 'mars', [(r * w * 0.98, -0.009), (r * w * 1.008, -0.004), (r * w * 1.008, 0.004), (r * w * 0.98, 0.009)], (x, y, z + zz), None, 32))
        if i == 5:
            for r0, r1 in ((1.3, 1.62), (1.68, 2.05)):
                P.append(at(turned(M, 'ring', [(r * r0, -0.002), (r * r1, -0.002), (r * r1, 0.002), (r * r0, 0.002)], (0, 0, 0), None, 48), (x, y, z), RX(22)))
    return P, 'hanging orrery', {}, {'_keep_z': True}


def b_fume():
    """a fume cupboard: enamel case, sliding sash, lit chamber with a distillation running, cupboards under it"""
    M, P, W = Lz(), [], 1.8
    P += [rb(M, 'black', (W - 0.08, 0.66, 0.1), (0, 0.03, 0.05), 0.004), rb(M, 'steelw', (W, 0.74, 0.76), (0, 0, 0.48), 0.006), rb(M, 'epoxy', (W + 0.02, 0.84, 0.04), (0, -0.02, 0.88), 0.008)]
    for s in (-1, 1):
        P += [rb(M, 'steelw', (0.84, 0.02, 0.68), (s * 0.435, -0.375, 0.48), 0.006), pipe(M, 'chrome', [(s * 0.08, -0.41, 0.42), (s * 0.08, -0.41, 0.6)], 0.006), rb(M, 'yellow', (0.13, 0.003, 0.11), (s * 0.435, -0.386, 0.66), 0.001), rb(M, 'steelw', (0.12, 0.776, 1.218), (s * (W / 2 - 0.061), 0, 1.51), 0.01)]
        P.append(at(letters(('FLAMMABLE', 'ACIDS')[s > 0], 0.017, M['black'], (0, 0, 0), depth=0.0008, bevel=0.0), (s * 0.435, -0.3885, 0.66)))
        for k in range(4):
            P += [turned(M, ('yellow', 'blue', 'green2', 'red')[k], [(0, 0), (0.02, 0), (0.022, 0.006), (0.018, 0.022), (0, 0.024)], (s * (W / 2 - 0.06), -0.39, 1.05 + k * 0.09), RX(90), 16)]
    P += [rb(M, 'steelw', (W, 0.78, 0.36), (0, 0, 2.30), 0.01), rb(M, 'white', (W - 0.24, 0.03, 1.22), (0, 0.36, 1.51), 0.004), rb(M, 'bright', (W - 0.4, 0.16, 0.012), (0, 0, 2.114), 0.003)]
    P += [rb(M, 'case', (W - 0.26, 0.01, 0.86), (0, -0.33, 1.66), 0.002), rb(M, 'chrome', (W - 0.24, 0.03, 0.035), (0, -0.335, 1.225), 0.006), rb(M, 'black', (0.34, 0.012, 0.13), (0.55, -0.392, 2.3), 0.003), rb(M, 'digit', (0.12, 0.003, 0.035), (0.48, -0.4, 2.31), 0.001), at(letters('AIR FLOW', 0.024, M['white'], (0, 0, 0), depth=0.001, bevel=0.0), (0.62, -0.4, 2.31)), at(letters('FUME CUPBOARD 1', 0.055, M['navy'], (0, 0, 0), depth=0.002, bevel=0.0), (-0.35, -0.392, 2.3))]
    for s in (-1, 1):
        P.append(pipe(M, 'chrome', [(s * 0.5, 0.2, 0.9), (s * 0.5, 0.2, 1.75)], 0.007))
    P.append(pipe(M, 'chrome', [(-0.62, 0.2, 1.5), (0.62, 0.2, 1.5)], 0.006))
    P += flask(M, -0.32, 0.05, 1.12, 'orange', 1.9, 2) + flask(M, 0.42, 0.0, 0.9, 'gas', 1.6, 0) + flask(M, 0.12, 0.1, 0.9, 'green2', 1.2, 1) + flask(M, -0.62, 0.0, 0.9, 'red', 1.2, 1)
    P += [turned(M, 'chrome', [(0, 0), (0.09, 0), (0.09, 0.05), (0.075, 0.06), (0, 0.06)], (-0.32, 0.05, 0.9), None, 28), turned(M, 'black', [(0.05, 0.06), (0.1, 0.16), (0.095, 0.225), (0.085, 0.225), (0.05, 0.1)], (-0.32, 0.05, 0.9), None, 28)]
    P.append(tube('cond', [(-0.32, 0.05, 1.42), (-0.32, 0.05, 1.56), (-0.22, 0.05, 1.58), (0.1, 0.03, 1.38), (0.4, 0.0, 1.2), (0.42, 0.0, 1.1)], radius=0.011, mat=M['glass'], res=8, bevel_res=4))
    P.append(tube('jk', [(-0.17, 0.045, 1.548), (0.3, 0.012, 1.262)], radius=0.026, mat=M['case'], res=2, bevel_res=5))
    for a, b in (((-0.1, 0.045, 1.53), (-0.05, 0.3, 1.2)), ((0.24, 0.016, 1.3), (0.3, 0.3, 1.1))):
        P.append(tube('ho', [a, ((a[0] + b[0]) / 2, 0.2, a[2] - 0.12), b], radius=0.006, mat=M['orange'], res=8, bevel_res=3))
    P += [turned(M, 'steelw', [(0, 0), (0.15, 0), (0.15, 0.24), (0, 0.24)], (0, 0.05, 2.48), None, 32)]
    return P, 'fume cupboard', {}


B = {'un_dino': b_dino, 'un_theatre': b_theatre, 'un_boards': b_boards, 'un_demo': b_demo, 'un_demolab': lambda: b_demo(True), 'un_scope': b_scope, 'un_ammonite': b_ammonite, 'un_planets': b_planets, 'un_fume': b_fume}
def main(B):
    import traceback
    want = [a for a in C.args() if a in B] or list(B)
    for nm in want:
        try:
            sys.argv = sys.argv[:sys.argv.index('--') + 1] + [nm] if '--' in sys.argv else sys.argv
            C.run({nm: B[nm]})
        except Exception:
            print('FAILED', nm)
            traceback.print_exc()


# =============================================================================== Founders Hall
def b_admit():
    """the admissions counter: five metres of panelled oak with fluted ends, gilt lettering, lamps, a ledger and a bell"""
    M, P = Lz(), []
    W, Dd, H = 5.0, 0.86, 1.08
    P += [rb(M, 'dkoak', (W - 0.1, Dd - 0.1, 0.12), (0, 0, 0.06), 0.006), rb(M, 'dkoak', (W - 0.14, Dd - 0.14, H - 0.16), (0, 0, 0.12 + (H - 0.16) / 2), 0.004), rb(M, 'stone', (W + 0.06, Dd + 0.06, 0.036), (0, 0, H - 0.018), 0.01)]
    yf = -Dd / 2 + 0.07
    P.append(mould(M, 'dkoak', -W / 2 + 0.03, W / 2 - 0.03, yf, H - 0.146, U.CORN))
    P.append(mould(M, 'dkoak', -W / 2 + 0.03, W / 2 - 0.03, yf, 0, U.PLIN))
    for i in range(7):
        P += panel(M, 'dkoak', 0.6, 0.56, -1.92 + i * 0.64, yf - 0.008, 0.19)
    for s in (-1, 1):
        x = s * (W / 2 - 0.12)
        P.append(rb(M, 'dkoak', (0.15, 0.05, H - 0.3), (x, yf - 0.012, 0.13 + (H - 0.3) / 2), 0.004))
        for k in range(4):
            P.append(tube('fl', [(x - 0.045 + k * 0.03, yf - 0.04, 0.2), (x - 0.045 + k * 0.03, yf - 0.04, H - 0.24)], radius=0.008, mat=M['dkoak'], res=1, bevel_res=3))
    P.append(at(letters('ADMISSIONS  ·  REGISTRAR', 0.095, M['gold'], (0, 0, 0), font=S_SERIF, depth=0.004, bevel=0.0015, spacing=1.12), (0, yf - 0.012, 0.845)))
    P += lamp(M, -1.9, -0.05, H) + lamp(M, 1.9, -0.05, H)
    P += monitor(M, -0.75, 0.1, H, 0.5, 180) + monitor(M, 1.0, 0.1, H, 0.5, 180) + openbook(M, 0.1, -0.12, H, 180, 1.25, 'crimson')
    P += [turned(M, 'gold', [(0, 0), (0.045, 0), (0.045, 0.008), (0.04, 0.012), (0.036, 0.03), (0.02, 0.043), (0.006, 0.047), (0.006, 0.054), (0, 0.056)], (0.62, -0.25, H), None, 28)]
    for k in range(3):
        P.append(sheet(M, 'paper', 0.21, 0.297, (-1.35 + k * 0.03, -0.12, H + 0.001 + k * 0.0014), 5 - k * 4))
    P += [rb(M, 'dkoak', (0.36, 0.1, 0.02), (1.45, -0.27, H + 0.01), 0.004)]
    for k in range(4):
        P.append(at(rb(M, ('crimson', 'navy', 'forest', 'ochre')[k], (0.075, 0.002, 0.17), (0, 0, 0.09), 0.0005), (1.32 + k * 0.088, -0.27, H + 0.02), RX(-9)))
    return P, 'admissions counter', {}


S_SERIF = D.F.SERIF if hasattr(D, 'F') and hasattr(D.F, 'SERIF') else __import__('fronts').SANS
SHIELD = lambda s=1.0: [(-0.5 * s, 0.58 * s, 1), (0.5 * s, 0.58 * s, 1), (0.5 * s, 0.12 * s), (0.36 * s, -0.24 * s), (0.0, -0.62 * s, 1), (-0.36 * s, -0.24 * s), (-0.5 * s, 0.12 * s)]


def star(n, r0, r1, x=0, z=0):
    return [(x + (r0 if k % 2 == 0 else r1) * math.sin(math.pi * k / n), z + (r0 if k % 2 == 0 else r1) * math.cos(math.pi * k / n), 1) for k in range(2 * n)]


def crest(M, field, metal, charge, s=1.0, relief=0.03):
    """a shield with a rim and its house's charge"""
    P = [at(plate(M, metal, SHIELD(s), (), relief, relief * 0.25), (0, 0, 0)), at(plate(M, field, SHIELD(s * 0.9), (), relief, relief * 0.2), (0, -relief * 0.45, 0.004 * s))]
    y = -relief * 1.0
    add = lambda o: P.append(at(o, (0, y, 0)))
    if charge == 'tower':
        add(plate(M, metal, [(a * s, b * s, 1) for a, b in ((-0.2, -0.26), (0.2, -0.26), (0.2, 0.2), (0.25, 0.2), (0.25, 0.36), (0.15, 0.36), (0.15, 0.29), (0.05, 0.29), (0.05, 0.36), (-0.05, 0.36), (-0.05, 0.29), (-0.15, 0.29), (-0.15, 0.36), (-0.25, 0.36), (-0.25, 0.2), (-0.2, 0.2))],
                  [[(a * s, b * s, c) for a, b, c in ((-0.07, -0.26 + 0.01, 1), (0.07, -0.25, 1), (0.07, -0.06, 1), (0, 0.03, 1), (-0.07, -0.06, 1))]], relief, relief * 0.25))
    elif charge == 'star':
        add(plate(M, metal, star(8, 0.3 * s, 0.11 * s, 0, 0.05 * s), [star(8, 0.08 * s, 0.05 * s, 0, 0.05 * s)], relief, relief * 0.25))
    elif charge == 'oak':
        lf = [(0, -0.3), (0.05, -0.2), (0.17, -0.17), (0.12, -0.06), (0.25, 0.0), (0.16, 0.1), (0.24, 0.22), (0.1, 0.24), (0.0, 0.42), (-0.1, 0.24), (-0.24, 0.22), (-0.16, 0.1), (-0.25, 0.0), (-0.12, -0.06), (-0.17, -0.17), (-0.05, -0.2)]
        add(plate(M, metal, [(a * s, b * s) for a, b in lf], (), relief, relief * 0.25))
        add(tube('vein', [(0, -relief * 0.5, -0.3 * s), (0, -relief * 0.5, 0.34 * s)], radius=0.009 * s, mat=M[field], res=2, bevel_res=2))
    else:                                                      # an open book under a crown
        for q in (-1, 1):
            add(plate(M, 'sheetw', [(a * q * s, b * s, 1) for a, b in ((0.012, -0.2), (0.30, -0.13), (0.30, 0.13), (0.012, 0.06))], (), relief, relief * 0.25))
            for k in range(4):
                add(rb(M, field, (0.2 * s, 0.004, 0.012 * s), (q * 0.155 * s, -relief * 0.5, (0.05 - k * 0.055) * s), 0.001, RY(-q * 13)))
        add(plate(M, metal, [(a * s, b * s, 1) for a, b in ((-0.17, 0.2), (0.17, 0.2), (0.22, 0.42), (0.1, 0.31), (0, 0.45), (-0.1, 0.31), (-0.22, 0.42))], (), relief, relief * 0.25))
    return P


HOUSES = (('crimson', 'gold', 'tower', 'TOWER'), ('royalc', 'chrome', 'star', 'NORTHSTAR'), ('forest', 'gold', 'oak', 'OAKHURST'), ('ochre', 'black', 'book', 'SCRIPTOR'))


def b_banner(i):
    """a house banner: heavy cloth with a swallow tail and a gold fringe, the arms in applique, on a turned pole"""
    M, P = Lz(), []
    f, m, ch, nm = HOUSES[i]
    W, L, nx, nz = 1.15, 2.7, 26, 44
    V, Fc = [], []
    for a in range(nz + 1):
        for b in range(nx + 1):
            u, v = b / nx, a / nz
            tail = 0.34 * abs(u - 0.5) * 2 * max(0, (v - 0.85) / 0.15)
            V.append(((u - 0.5) * W, 0.018 * math.sin(u * 15 + i) * (0.25 + v) + 0.012 * math.sin(u * 31 + v * 4), 2.75 - v * (L - 0.34) - tail))
    for a in range(nz):
        for b in range(nx):
            k = a * (nx + 1) + b
            Fc.append((k, k + nx + 1, k + nx + 2, k + 1))
    o = C.mesh_obj('cl', V, Fc, M[f], smooth=True)
    C.solidify(o, 0.006, 0)
    o = C.apply_mods(o)
    C.uv_box(o, 0.5)
    P.append(o)
    P.append(tube('fr', [(x, 0.0, z - 0.012) for x, _, z in V[-(nx + 1):]], radius=0.016, mat=M[m if m != 'black' else 'gold'], res=2, bevel_res=2))
    for s in (-1, 1):
        P.append(tube('ed', [(s * (W / 2 - 0.03), -0.014, 2.72), (s * (W / 2 - 0.03), -0.02, 1.5), (s * (W / 2 - 0.03), -0.022, 0.3)], radius=0.005, mat=M[m], res=3, bevel_res=2))
    P += [at(p, (0, -0.05, 1.72)) for p in crest(M, f, m, ch, 0.72, 0.022)]
    P.append(at(letters(nm, 0.125 if len(nm) < 7 else 0.105, M[m], (0, 0, 0), font=S_SERIF, depth=0.004, bevel=0.001), (0, -0.045, 1.05)))
    P += [pipe(M, 'dkoak', [(-W / 2 - 0.1, 0, 2.77), (W / 2 + 0.1, 0, 2.77)], 0.021)]
    for s in (-1, 1):
        P += [turned(M, 'gold', [(0, 0), (0.028, 0), (0.034, 0.012), (0.02, 0.024), (0.034, 0.05), (0.022, 0.08), (0, 0.1)], (s * (W / 2 + 0.09), 0, 2.77), RY(90 * s), 20), tube('cd', [(s * W / 2, 0, 2.79), (0, 0.0, 3.02)], radius=0.006, mat=M['gold'], res=2, bevel_res=2)]
    return P, 'house banner ' + nm.lower(), {}, {'_keep_z': True}


def b_crest():
    """the university's arms in carved oak and gilt, with a scroll"""
    M, P = Lz(), []
    P += [at(p, (0, 0, 1.0)) for p in crest(M, 'crimson', 'gold', 'book', 1.15, 0.06)]
    rg = []
    for k in range(25):
        u = -1 + k / 12
        z, y = 0.18 + 0.10 * u * u + 0.02 * math.sin(u * 7), -0.05 - 0.03 * math.cos(u * 4)
        rg.append([(u * 0.92, y, z - 0.075), (u * 0.92, y - 0.012, z - 0.07), (u * 0.92, y - 0.012, z + 0.07), (u * 0.92, y, z + 0.075)])
    P.append(loft('sc', rg, M['gilt'], closed=True, cap_start=True, cap_end=True, smooth=False))
    for i, c in enumerate('LUX  ET  LABOR'):
        if c != ' ':
            u = (i - 6.5) / 7.6
            P.append(at(letters(c, 0.1, M['black'], (0, 0, 0), font=S_SERIF, depth=0.002, bevel=0.0003), (u * 0.92, -0.0655 - 0.03 * math.cos(u * 4), 0.18 + 0.10 * u * u + 0.02 * math.sin(u * 7))))
    for s in (-1, 1):                                          # laurel up each side
        P.append(tube('stem', [(s * (0.68 + 0.14 * math.cos(t)), -0.02, 0.95 + 0.62 * math.sin(t)) for t in [math.radians(-66 + k * 14) for k in range(10)]], radius=0.009, mat=M['gilt'], res=4, bevel_res=2))
        for k in range(9):
            a = math.radians(-62 + k * 15)
            x, z = s * (0.68 + 0.14 * math.cos(a)), 0.95 + 0.62 * math.sin(a)
            for q in (-1, 1):
                P.append(at(plate(M, 'gilt', [(0, 0, 1), (0.034, 0.055), (0.03, 0.11), (0, 0.18, 1), (-0.03, 0.11), (-0.034, 0.055)], (), 0.014, 0.005), (x, -0.02 - 0.008 * q, z), RY(s * (-(k * 9) + 30 + q * 34)) @ RX(-10)))
    return P, 'carved arms', {}


def setting(M, x, y, z, s=1):
    """a place laid for dinner: plate, side plate, knife, fork, a glass"""
    P = [turned(M, 'white', [(0, 0), (0.075, 0), (0.09, 0.006), (0.133, 0.018), (0.133, 0.021), (0.09, 0.011), (0, 0.008)], (x, y, z), None, 30), turned(M, 'gold', [(0.1285, 0.0185), (0.1335, 0.0215), (0.1285, 0.0205)], (x, y, z), None, 30)]
    P += [rb(M, 'steel', (0.017, 0.21, 0.003), (x + s * 0.17, y, z + 0.0025), 0.001), rb(M, 'steel', (0.02, 0.19, 0.003), (x - s * 0.17, y, z + 0.0025), 0.001)]
    P.append(turned(M, 'glass', [(0, 0), (0.03, 0), (0.03, 0.002), (0.005, 0.006), (0.004, 0.06), (0.03, 0.08), (0.035, 0.115), (0.03, 0.145)], (x + s * 0.17, y - s * -0.16, z), None, 18))
    return P


def candle(M, x, y, z):
    """a brass lamp with a pleated cream shade, as on every table in the hall"""
    n = 40
    rg = [[(x + (r + 0.003 * (k % 2)) * math.cos(TAU * k / n), y + (r + 0.003 * (k % 2)) * math.sin(TAU * k / n), z + h) for k in range(n)] for r, h in ((0.075, 0.25), (0.046, 0.37))]
    return [turned(M, 'gold', [(0, 0), (0.06, 0), (0.062, 0.008), (0.03, 0.02), (0.01, 0.035), (0.013, 0.07), (0.008, 0.1), (0.008, 0.27), (0, 0.27)], (x, y, z), None, 24), loft('sh', rg, M['bright'], closed=True, smooth=False)]


def b_longtable():
    """a refectory table with its two benches, laid down both sides"""
    M, P = Lz(), []
    L, W = 5.6, 0.92
    P += [rb(M, 'dkoak', (W, L, 0.055), (0, 0, 0.745), 0.01)]
    for s in (-1, 1):
        P.append(rb(M, 'dkoak', (0.03, L - 0.7, 0.10), (s * (W / 2 - 0.12), 0, 0.67), 0.004))
    for y in (-L / 2 + 0.45, 0, L / 2 - 0.45):
        P += [rb(M, 'dkoak', (W - 0.1, 0.09, 0.08), (0, y, 0.68), 0.01), rb(M, 'dkoak', (W - 0.06, 0.12, 0.07), (0, y, 0.035), 0.014)]
        for s in (-1, 1):
            P.append(turned(M, 'dkoak', [(0, 0), (0.045, 0), (0.05, 0.02), (0.035, 0.05), (0.058, 0.16), (0.06, 0.24), (0.034, 0.36), (0.042, 0.40), (0.03, 0.44), (0.042, 0.5), (0.042, 0.57), (0, 0.57)], (s * 0.26, y, 0.07), None, 24))
    P.append(rb(M, 'dkoak', (0.07, L - 0.9, 0.05), (0, 0, 0.16), 0.008))
    for s in (-1, 1):
        P.append(rb(M, 'dkoak', (0.31, L - 0.1, 0.042), (s * 0.79, 0, 0.44), 0.01))
        P.append(rb(M, 'dkoak', (0.03, L - 0.7, 0.07), (s * 0.79, 0, 0.385), 0.004))
        for y in (-L / 2 + 0.4, 0, L / 2 - 0.4):
            P += [at(plate(M, 'dkoak', [(-0.13, 0.42, 1), (0.13, 0.42, 1), (0.10, 0.25), (0.135, 0.0, 1), (0.05, 0.0, 1), (0.0, 0.09), (-0.05, 0.0, 1), (-0.135, 0.0, 1), (-0.10, 0.25)], (), 0.045, 0.004), (s * 0.79, y, 0))]
        for k in range(7):
            P += [at(o, (0, 0, 0)) for o in move(setting(M, 0, -0.27, 0), 0, -2.4 + k * 0.8, 0.7725, s * 90)]
    for y in (-1.6, 0, 1.6):
        P += candle(M, 0, y, 0.7725)
    for y in (-0.8, 0.8):
        P += [turned(M, 'chrome', [(0, 0), (0.05, 0), (0.09, 0.02), (0.13, 0.07), (0.127, 0.072), (0.085, 0.026), (0, 0.012)], (0, y, 0.7725), None, 36)]
        r = R0(int(y * 10) + 20)
        for k in range(7):
            a = TAU * k / 6
            c = ('red', 'green2', 'orange')[k % 3]
            P.append(turned(M, c, [(0, 0.004), (0.02, 0), (0.036, 0.022), (0.034, 0.05), (0.018, 0.064), (0, 0.058)], (0.06 * math.cos(a) if k < 6 else 0, y + (0.06 * math.sin(a) if k < 6 else 0), 0.795 + (0.03 if k == 6 else 0)), None, 16))
    return P, 'refectory table and benches', {}


def b_hightable():
    """High Table on its dais: white linen to the step, nine carved high-backed chairs, the head's the tallest"""
    M, P = Lz(), []
    W = 7.6
    P += [rb(M, 'maple', (9.4, 2.7, 0.17), (0, 0.25, 0.085), 0.012), rb(M, 'maple', (9.0, 0.32, 0.085), (0, -1.24, 0.0425), 0.01)]
    z = 0.17
    P += [rb(M, 'sheetw', (W, 0.96, 0.012), (0, -0.2, z + 0.776), 0.004)]
    for y, s in ((-0.68, -1), (0.28, 1)):                      # the cloth falls in folds
        rg = []
        for k in range(161):
            u = k / 160
            x = (u - 0.5) * W
            f = 0.016 * math.sin(u * 150) + 0.01 * math.sin(u * 61 + 1)
            rg.append([(x, y, z + 0.78), (x, y + s * (0.012 + f * 0.3), z + 0.68), (x, y + s * (0.03 + f), z + (0.08 if s < 0 else 0.46))])
        P.append(loft('cl', rg, M['sheetw'], closed=False))
    for s in (-1, 1):
        rg = [[(s * W / 2, -0.68 + 0.96 * k / 20, z + 0.78), (s * (W / 2 + 0.03 + 0.012 * math.sin(k * 1.9)), -0.68 + 0.96 * k / 20, z + 0.08)] for k in range(21)]
        P.append(loft('ce', rg, M['sheetw'], closed=False))
    P.append(rb(M, 'crimson', (W + 0.02, 0.34, 0.004), (0, -0.2, z + 0.7845), 0.001))
    for i in range(9):
        x = (i - 4) * 0.82
        P += setting(M, x, 0.06, z + 0.784, -1)
        hd = i == 4
        t = 1.62 if hd else 1.38
        q = []
        for a in (-1, 1):
            q.append(rb(M, 'dkoak', (0.055, 0.055, t), (a * 0.25, 0.24, t / 2), 0.006))
            q.append(turned(M, 'gold' if hd else 'dkoak', [(0, 0), (0.026, 0), (0.014, 0.016), (0.03, 0.045), (0.018, 0.075), (0, 0.09)], (a * 0.25, 0.24, t), None, 18))
            q.append(turned(M, 'dkoak', [(0, 0), (0.028, 0), (0.024, 0.06), (0.032, 0.2), (0.02, 0.3), (0.03, 0.42), (0, 0.42)], (a * 0.24, -0.2, 0), None, 18))
            q += [rb(M, 'dkoak', (0.05, 0.46, 0.035), (a * 0.25, 0.0, 0.69), 0.01), turned(M, 'dkoak', [(0, 0), (0.018, 0), (0.024, 0.1), (0.016, 0.2), (0, 0.24)], (a * 0.25, -0.19, 0.45), None, 14)]
        q += [rb(M, 'dkoak', (0.54, 0.5, 0.045), (0, 0.0, 0.44), 0.008), soft(M, 'crimson', (0.46, 0.44, 0.06), (0, -0.01, 0.485), 0.026, 0.09), soft(M, 'crimson', (0.4, 0.05, 0.62), (0, 0.222, 0.9), 0.022, 0.12), rb(M, 'dkoak', (0.45, 0.025, t - 0.62), (0, 0.25, 0.6 + (t - 0.62) / 2), 0.004)]
        q.append(at(plate(M, 'dkoak', [(-0.25, 0, 1), (0.25, 0, 1), (0.25, 0.05, 1), (0.13, 0.11), (0.0, 0.19, 1), (-0.13, 0.11), (-0.25, 0.05, 1)], [[(0.03 * math.cos(a), 0.075 + 0.03 * math.sin(a)) for a in (0, 1.57, 3.14, 4.71)]], 0.035, 0.005), (0, 0.24, t - 0.1)))
        P += move(q, x, 0.78, z, 0)
    for x in (-3.0, -1.0, 1.0, 3.0):
        P.append(turned(M, 'gold', [(0, 0), (0.08, 0), (0.082, 0.01), (0.03, 0.03), (0.014, 0.05), (0.022, 0.12), (0.012, 0.2), (0.016, 0.3), (0, 0.3)], (x, -0.2, z + 0.787), None, 28))
        for a in (-1, 0, 1):
            zz = z + 0.787 + (0.36 if a == 0 else 0.3)
            P += [tube('ar', [(x, -0.2, z + 1.03), (x + a * 0.09, -0.2, z + 1.0), (x + a * 0.15, -0.2, zz)], radius=0.007, mat=M['gold'], res=6, bevel_res=2), turned(M, 'gold', [(0, 0), (0.022, 0.004), (0.026, 0.012), (0, 0.012)], (x + a * 0.15, -0.2, zz), None, 16), turned(M, 'sheetw', [(0, 0), (0.011, 0), (0.0105, 0.17), (0, 0.172)], (x + a * 0.15, -0.2, zz + 0.01), None, 12), turned(M, 'sun', [(0, 0), (0.006, 0.008), (0.004, 0.022), (0, 0.036)], (x + a * 0.15, -0.2, zz + 0.185), None, 10)]
    return P, 'High Table', {}


# =============================================================================== the residence halls
def b_dbed():
    """a dormitory bed, raised on its frame with drawers under it: mattress, tucked sheet, plaid blanket, two pillows, a clip lamp"""
    M, P = Lz(), []
    W, L = 1.0, 2.06
    for y, h in ((L / 2 + 0.03, 1.12), (-L / 2 - 0.03, 0.94)):
        for s in (-1, 1):
            P.append(rb(M, 'maple', (0.055, 0.055, h), (s * W / 2, y, h / 2), 0.01))
        for z in ((0.62, 0.8, 0.98) if y > 0 else (0.6, 0.76)):
            P.append(rb(M, 'maple', (W - 0.04, 0.024, 0.1), (0, y, z), 0.006))
        P.append(rb(M, 'maple', (W + 0.055, 0.06, 0.05), (0, y, h - 0.02), 0.012))
    for s in (-1, 1):
        P.append(rb(M, 'maple', (0.03, L, 0.14), (s * W / 2, 0, 0.54), 0.006))
    for i, x in enumerate((-0.5, 0.5)):                        # a chest of drawers under each half
        P.append(rb(M, 'maple', (W - 0.1, 0.92, 0.44), (0, x, 0.245), 0.005))
        for z in (0.135, 0.355):
            P += [rb(M, 'maple', (0.018, 0.88, 0.2), (-W / 2 + 0.045, x, z), 0.005), pipe(M, 'black', [(-W / 2 + 0.018, x - 0.07, z + 0.03), (-W / 2 + 0.018, x + 0.07, z + 0.03)], 0.006)]
            P += [pipe(M, 'black', [(-W / 2 + 0.018, x + q * 0.07, z + 0.03), (-W / 2 + 0.04, x + q * 0.07, z + 0.03)], 0.005) for q in (-1, 1)]
    P.append(at(softbox('mt', (W - 0.05, L - 0.04, 0.2), radius=0.05, step=0.1, mat=M['sheetw']), (0, 0, 0.68)))
    rg = []                                                    # the blanket, rumpled, turned down at the top
    r = R0(4)
    for a in range(30):
        v = a / 29
        y = -L / 2 + 0.03 + v * 1.45
        row = []
        for b in range(27):
            u = b / 26 * 2 - 1
            x = u * (W / 2 + 0.05)
            z = 0.795 + 0.008 * math.sin(u * 5 + v * 9) + 0.009 * math.sin(v * 21 + u * 3.3) + 0.006 * math.sin(u * 13 - v * 7)
            e = max(0, abs(u) - 0.86) / 0.14
            z -= 0.26 * e ** 1.6 if abs(u) > 0.86 else 0
            row.append((x if abs(u) <= 0.93 else math.copysign(W / 2 + 0.055 + 0.01 * math.sin(v * 25), u), y, z))
        rg.append(row)
    o = loft('bl', rg, M['plaid'], closed=False)
    C.solidify(o, 0.014, 0)
    P.append(C.apply_mods(o))
    P.append(at(softbox('fd', (W + 0.05, 0.24, 0.045), radius=0.02, step=0.06, mat=M['sheetw']), (0, 0.42, 0.805)))
    for k, (x, ry) in enumerate(((-0.02, 3), (0.05, -5))):
        P.append(at(softbox('pw', (0.66, 0.42, 0.15), radius=0.07, step=0.05, mat=M['sheetw' if k == 0 else 'plaid'], deform=C.pillow_deform()), (x, 0.79 - k * 0.1, 0.86 + k * 0.075), RZ(ry) @ RX(12 + k * 14)))
    P += [rb(M, 'black', (0.05, 0.04, 0.05), (0.36, L / 2 + 0.02, 1.13), 0.006), tube('cl', [(0.36, L / 2 + 0.02, 1.15), (0.37, L / 2 + 0.0, 1.32), (0.30, L / 2 - 0.12, 1.38)], radius=0.007, mat=M['black'], res=8, bevel_res=3), at(turned(M, 'black', [(0.016, 0), (0.02, 0.01), (0.055, 0.1), (0.052, 0.1), (0.014, 0.014)], (0, 0, 0), None, 24), (0.30, L / 2 - 0.12, 1.385), RX(140))]
    return P, 'dormitory bed', {}


def b_ddesk():
    """a student's desk and hutch: books, a corkboard with notes, a laptop, a lamp, a mug of pens, headphones, and its chair"""
    M, P = Lz(), []
    W, Dd, H = 1.16, 0.6, 0.76
    P += [rb(M, 'maple', (W, Dd, 0.03), (0, 0, H - 0.015), 0.006)]
    for s in (-1, 1):
        P.append(rb(M, 'maple', (0.028, Dd - 0.03, H - 0.03), (s * (W / 2 - 0.02), 0.01, (H - 0.03) / 2), 0.004))
        P.append(rb(M, 'maple', (0.026, 0.27, 0.74), (s * (W / 2 - 0.02), Dd / 2 - 0.145, H + 0.37), 0.004))
    P += [rb(M, 'maple', (W - 0.06, 0.016, 0.4), (0, Dd / 2 - 0.02, 0.52), 0.003), rb(M, 'maple', (W, 0.28, 0.026), (0, Dd / 2 - 0.145, H + 0.753), 0.005), rb(M, 'maple', (W - 0.06, 0.26, 0.022), (0, Dd / 2 - 0.145, H + 0.42), 0.004), rb(M, 'cork', (W - 0.06, 0.012, 0.39), (0, Dd / 2 - 0.02, H + 0.21), 0.002), rb(M, 'maple', (W - 0.05, 0.012, 0.33), (0, Dd / 2 - 0.012, H + 0.585), 0.002)]
    for z in (0.63, 0.45):
        P += [rb(M, 'maple', (0.36, 0.018, 0.165), (W / 2 - 0.225, -Dd / 2 + 0.03, z), 0.004), pipe(M, 'black', [(W / 2 - 0.28, -Dd / 2 + 0.003, z + 0.03), (W / 2 - 0.17, -Dd / 2 + 0.003, z + 0.03)], 0.005)]
    P.append(rb(M, 'maple', (0.38, Dd - 0.08, 0.38), (W / 2 - 0.23, 0.02, 0.54), 0.004))
    P += U.spines(M, -W / 2 + 0.06, 0.12, Dd / 2 - 0.06 - 0.09, H + 0.431, 0.28, 71, 0.16)
    P += [at(o, (0, 0, 0)) for o in book(M, 0.3, Dd / 2 - 0.15, H + 0.431, 0.17, 0.23, 0.03, 'bk_teal', 4) + book(M, 0.3, Dd / 2 - 0.15, H + 0.461, 0.16, 0.22, 0.024, 'bk_ochre', -6)]
    r = R0(9)
    for k in range(9):                                         # notes, a photo or two, a ticket
        c = ('yellow', 'paper', 'sky', 'white', 'orange')[k % 5]
        P.append(at(C.rbox('nt', (r.uniform(0.07, 0.11), 0.0012, r.uniform(0.07, 0.12)), (0, 0, 0), M[c], bev=0.0004, segs=1), (-0.45 + (k % 5) * 0.21 + r.uniform(-0.02, 0.02), Dd / 2 - 0.0275, H + (0.3 if k < 5 else 0.15)), RY(r.uniform(-9, 9))))
        P.append(turned(M, ('red', 'blue')[k % 2], [(0, 0), (0.006, 0), (0.005, 0.006), (0, 0.007)], (-0.45 + (k % 5) * 0.21, Dd / 2 - 0.028, H + (0.34 if k < 5 else 0.19)), RX(90), 10))
    P += [rb(M, 'steel', (0.33, 0.225, 0.014), (-0.08, -0.08, H + 0.008), 0.005), rb(M, 'black', (0.29, 0.1, 0.002), (-0.08, -0.03, H + 0.0158), 0.001), at(rb(M, 'steel', (0.33, 0.007, 0.215), (0, 0, 0.107), 0.004), (-0.08, 0.035, H + 0.012), RX(-14)), at(rb(M, 'screen', (0.31, 0.002, 0.195), (0, -0.0046, 0.107), 0.0006), (-0.08, 0.035, H + 0.012), RX(-14))]
    P += [turned(M, 'navy', [(0, 0), (0.038, 0), (0.04, 0.1), (0.036, 0.1), (0.034, 0.006), (0, 0.006)], (0.3, 0.05, H), None, 24)]
    for k in range(5):
        P.append(tube('pn', [(0.3 + r.uniform(-0.015, 0.015), 0.05, H + 0.01), (0.3 + r.uniform(-0.04, 0.04), 0.05 + r.uniform(-0.03, 0.03), H + 0.17)], radius=0.0035, mat=M[('yellow', 'red', 'black', 'blue', 'yellow')[k]], res=1, bevel_res=2))
    P += [turned(M, 'red', [(0, 0), (0.075, 0), (0.077, 0.012), (0.012, 0.02), (0.008, 0.03), (0, 0.03)], (-0.45, 0.02, H), None, 28), tube('la', [(-0.45, 0.02, H + 0.02), (-0.45, 0.1, H + 0.22), (-0.42, -0.02, H + 0.37)], radius=0.007, mat=M['red'], res=8, bevel_res=3), at(turned(M, 'red', [(0.014, 0), (0.02, 0.012), (0.062, 0.09), (0.058, 0.09), (0.012, 0.016)], (0, 0, 0), None, 28), (-0.42, -0.02, H + 0.385), RX(150))]
    P += [tube('hp', [(0.4, -0.12, H + 0.02), (0.41, -0.03, H + 0.03), (0.33, 0.0 - 0.03, H + 0.03), (0.3, -0.13, H + 0.02)], radius=0.008, mat=M['black'], res=10, bevel_res=3)]
    for x in (0.4, 0.3):
        P.append(turned(M, 'black', [(0, 0), (0.034, 0), (0.038, 0.01), (0.034, 0.026), (0, 0.028)], (x, -0.14, H), None, 20))
    P += chair(M, -0.12, -0.52, 172, 'plaid')
    return P, "student's desk", {}


def b_robe():
    """a dormitory wardrobe with one door ajar: shirts on the rail, trainers below, a case on top"""
    M, P = Lz(), []
    W, Dd, H = 1.0, 0.58, 2.02
    for s in (-1, 1):
        P.append(rb(M, 'maple', (0.022, Dd, H), (s * (W / 2 - 0.011), 0, H / 2), 0.004))
    P += [rb(M, 'maple', (W, Dd, 0.024), (0, 0, H - 0.012), 0.004), rb(M, 'maple', (W - 0.04, Dd - 0.02, 0.022), (0, 0, 0.1), 0.003), rb(M, 'maple', (W - 0.04, 0.02, 0.09), (0, -Dd / 2 + 0.04, 0.045), 0.003), rb(M, 'maple', (W - 0.04, 0.01, H - 0.12), (0, Dd / 2 - 0.01, H / 2 + 0.04), 0.002), rb(M, 'maple', (0.02, Dd - 0.03, H - 0.14), (0, 0.005, H / 2 + 0.04), 0.003), rb(M, 'maple', (W / 2 - 0.02, Dd - 0.04, 0.018), (-W / 4, 0, 1.72), 0.002)]
    P.append(rb(M, 'maple', (W / 2 - 0.008, 0.02, H - 0.14), (W / 4, -Dd / 2 - 0.011, H / 2 + 0.05), 0.004))
    P.append(pipe(M, 'black', [(0.05, -Dd / 2 - 0.045, 0.95), (0.05, -Dd / 2 - 0.045, 1.13)], 0.006))
    P.append(at(rb(M, 'maple', (W / 2 - 0.008, 0.02, H - 0.14), (W / 4 - 0.004, 0, 0), 0.004), (-W / 2 + 0.002, -Dd / 2 - 0.011, H / 2 + 0.05), RZ(-68)))
    P.append(pipe(M, 'steel', [(-W / 2 + 0.02, 0, 1.62), (0, 0, 1.62)], 0.011))
    for k, c in enumerate(('navy', 'sheetw', 'crimson', 'forest', 'plaid', 'black', 'royalc')):
        x = -0.44 + k * 0.062
        P.append(tube('hg', [(x, 0, 1.6), (x, 0, 1.645), (x, 0.012, 1.655), (x, 0.02, 1.64)], radius=0.0022, mat=M['steel'], res=4, bevel_res=1))
        rg = [[(x + w * math.cos(a) * 0.5, d * math.sin(a), z) for a in [TAU * j / 16 for j in range(16)]] for z, w, d in ((1.59, 0.02, 0.04), (1.555, 0.034, 0.17), (1.5, 0.042, 0.215), (1.2, 0.046, 0.205), (0.86, 0.05, 0.215))]
        P.append(loft('sh', rg, M[c], cap_start=True, cap_end=True, closed=True))
        for q in (-1, 1):
            P.append(rod(M, c, [(x, q * 0.185, 1.52), (x, q * 0.225, 1.3), (x, q * 0.215, 1.02)], [0.03, 0.03, 0.026], 10, 0.6))
    for k in range(2):
        for q in (-1, 1):
            x = -0.36 + k * 0.2 + q * 0.045
            P += [soft(M, 'white', (0.08, 0.26, 0.026), (x, -0.05, 0.126), 0.012, 0.03), soft(M, ('red', 'black')[k], (0.076, 0.24, 0.06), (x, -0.045, 0.16), 0.028, 0.025), soft(M, ('red', 'black')[k], (0.07, 0.11, 0.05), (x, 0.02, 0.2), 0.022, 0.02)]
    P += [at(softbox('cs', (0.66, 0.42, 0.2), radius=0.03, step=0.08, mat=M['navy']), (0.1, 0.02, H + 0.1)), tube('ch', [(0.02, -0.19, H + 0.1), (0.03, -0.225, H + 0.13), (0.17, -0.225, H + 0.13), (0.18, -0.19, H + 0.1)], radius=0.008, mat=M['black'], res=6, bevel_res=2)]
    return P, 'dormitory wardrobe', {}


def b_post():
    """the hall's post: forty brass-fronted boxes with their numbers and keyholes, a parcel shelf below"""
    M, P = Lz(), []
    W, H = 2.2, 1.92
    P += [rb(M, 'dkoak', (W, 0.38, 0.66), (0, 0, 0.33), 0.006), rb(M, 'dkoak', (W, 0.34, H - 0.66), (0, 0.02, 0.66 + (H - 0.66) / 2), 0.006), mould(M, 'dkoak', -W / 2 - 0.03, W / 2 + 0.03, -0.15, H, U.CORN), rb(M, 'dkoak', (W + 0.02, 0.42, 0.03), (0, 0, 0.675), 0.006)]
    P += [rb(M, 'black', (W - 0.2, 0.01, 0.44), (0, -0.187, 0.36), 0.002)]
    for k, (x, w, h) in enumerate(((-0.75, 0.34, 0.24), (-0.36, 0.26, 0.17), (0.1, 0.42, 0.3), (0.62, 0.3, 0.2))):
        P += [rb(M, 'card', (w, 0.1, h), (x, -0.2, 0.15 + h / 2), 0.004), rb(M, 'paper', (0.09, 0.002, 0.06), (x + 0.03, -0.251, 0.15 + h * 0.6), 0.0005)]
    for j in range(5):
        for i in range(8):
            x, z = -0.945 + i * 0.27, 1.77 - j * 0.225
            P += [rb(M, 'gilt', (0.25, 0.014, 0.205), (x, -0.155, z), 0.004), rb(M, 'gold', (0.21, 0.006, 0.165), (x, -0.163, z), 0.003), rb(M, 'case', (0.085, 0.004, 0.055), (x, -0.167, z + 0.035), 0.002), turned(M, 'gold', [(0, 0), (0.013, 0), (0.011, 0.007), (0, 0.008)], (x, -0.166, z - 0.045), RX(90), 14), rb(M, 'black', (0.0025, 0.002, 0.009), (x, -0.1745, z - 0.045), 0.0005)]
            P.append(at(letters(str(101 + j * 8 + i), 0.026, M['black'], (0, 0, 0), depth=0.0006, bevel=0.0), (x + 0.075, -0.1665, z - 0.05)))
            if (i * 5 + j * 3) % 4 == 0:
                P.append(rb(M, 'paper', (0.07, 0.003, 0.04), (x, -0.1662, z + 0.032), 0.0005))
    P += [rb(M, 'dkoak', (0.62, 0.03, 0.16), (0, -0.215, H + 0.06), 0.008), at(letters('P O S T', 0.085, M['gold'], (0, 0, 0), font=S_SERIF, depth=0.004, bevel=0.001), (0, -0.233, H + 0.06))]
    return P, 'post boxes', {}


def b_wash():
    """a washer and a dryer stacked, with a coin box, glass doors and a wash turning inside"""
    M, P = Lz(), []
    for k in range(2):
        z0 = k * 0.88
        P += [rb(M, 'steelw', (0.68, 0.7, 0.86), (0, 0, z0 + 0.45), 0.018), rb(M, 'black', (0.62, 0.012, 0.13), (0, -0.352, z0 + 0.79), 0.005)]
        P += [turned(M, 'chrome', [(0.17, 0), (0.24, 0), (0.25, 0.012), (0.245, 0.034), (0.2, 0.046), (0.17, 0.03)], (0, -0.345, z0 + 0.4), RX(90), 48), turned(M, 'black', [(0, 0.004), (0.19, 0.004), (0.19, 0.01), (0, 0.01)], (0, -0.345, z0 + 0.4), RX(90), 40), turned(M, 'glass', [(0.19, 0.03), (0.15, 0.05), (0.08, 0.066), (0, 0.07)], (0, -0.345, z0 + 0.4), RX(90), 40), rb(M, 'chrome', (0.03, 0.035, 0.12), (0.235, -0.385, z0 + 0.4), 0.008)]
        r = R0(k)
        for j in range(8):
            a = r.uniform(3.4, 6.0)
            P.append(at(softbox('sk', (0.12, 0.04, 0.08), radius=0.018, step=0.03, mat=M[('navy', 'white', 'crimson', 'sky', 'sheetw')[j % 5]]), (0.1 * math.cos(a), -0.372, z0 + 0.4 + 0.1 * math.sin(a)), RY(r.uniform(0, 180))))
        P += [turned(M, 'chrome', [(0, 0), (0.032, 0), (0.028, 0.025), (0, 0.027)], (-0.22, -0.358, z0 + 0.79), RX(90), 24), rb(M, 'digit', (0.1, 0.003, 0.034), (0.02, -0.3595, z0 + 0.795), 0.001)]
        for j in range(3):
            P.append(turned(M, ('led', 'white', 'amber')[j], [(0, 0), (0.011, 0), (0.01, 0.005), (0, 0.006)], (0.15 + j * 0.05, -0.358, z0 + 0.79), RX(90), 14))
        P.append(at(letters(('WASH', 'DRY')[k], 0.028, M['white'], (0, 0, 0), depth=0.0008, bevel=0.0), (0.02, -0.359, z0 + 0.755)))
    for s in (-1, 1):
        P += [rb(M, 'black', (0.05, 0.05, 0.02), (s * 0.29, -0.28, 0.01), 0.005), rb(M, 'black', (0.05, 0.05, 0.02), (s * 0.29, 0.28, 0.01), 0.005)]
    return P, 'washer and dryer', {}


def b_foos():
    """a table football game: green pitch, eight steel rods with grips, twenty-two moulded players, counters and a ball"""
    M, P = Lz(), []
    L, W, H = 1.42, 0.76, 0.9
    for s in (-1, 1):
        P += [rb(M, 'dkoak', (L, 0.035, 0.26), (0, s * (W / 2 - 0.0175), H - 0.13), 0.008), rb(M, 'dkoak', (0.035, W, 0.26), (s * (L / 2 - 0.0175), 0, H - 0.13), 0.008)]
        for q in (-1, 1):
            P += [at(rb(M, 'dkoak', (0.09, 0.09, 0.68), (0, 0, 0.36), 0.01), (s * (L / 2 - 0.1), q * (W / 2 - 0.09), 0), None), turned(M, 'black', [(0, 0), (0.04, 0), (0.035, 0.02), (0, 0.02)], (s * (L / 2 - 0.1), q * (W / 2 - 0.09), 0), None, 18)]
        P += [rb(M, 'black', (0.004, 0.22, 0.09), (s * (L / 2 - 0.036), 0, H - 0.155), 0.001), rb(M, 'dkoak', (0.03, W - 0.18, 0.1), (s * (L / 2 - 0.1), 0, 0.3), 0.005)]
        P.append(rb(M, 'gold', (0.004, 0.3, 0.12), (s * (L / 2 + 0.002), 0, H - 0.12), 0.001))
        P.append(pipe(M, 'steel', [(s * (L / 2 - 0.02), -0.16, H + 0.03), (s * (L / 2 - 0.02), 0.16, H + 0.03)], 0.003))
        P += [rb(M, 'black', (0.016, 0.012, 0.045), (s * (L / 2 - 0.02), q * 0.162, H + 0.016), 0.003) for q in (-1, 1)]
        for k in range(10):
            P.append(rb(M, 'red' if s < 0 else 'navy', (0.02, 0.022, 0.022), (s * (L / 2 - 0.02), -0.13 + k * 0.026 - (0.03 if k < 7 else 0), H + 0.03), 0.004))
    P += [rb(M, 'forest', (L - 0.06, W - 0.06, 0.012), (0, 0, H - 0.21), 0.002), rb(M, 'white', (0.006, W - 0.08, 0.001), (0, 0, H - 0.2035), 0.0002)]
    P.append(tube('ci', [(0.1 * math.cos(a), 0.1 * math.sin(a), H - 0.2035) for a in np.linspace(0, TAU, 25)[:-1]], radius=0.0025, mat=M['white'], res=2, bevel_res=1, closed=True))
    for i, (n, t, sd) in enumerate(((1, 0, -1), (2, 0, -1), (3, 1, 1), (5, 0, -1), (5, 1, 1), (3, 0, -1), (2, 1, 1), (1, 1, 1))):
        x, zr = -L / 2 + 0.145 + i * 0.1614, H - 0.075
        P.append(pipe(M, 'chrome', [(x, sd * (W / 2 + 0.06) - sd * 0.0, zr), (x, -sd * (W / 2 + 0.16), zr)], 0.007))
        P.append(at(turned(M, 'black', [(0, 0), (0.014, 0), (0.017, 0.02), (0.014, 0.05), (0.017, 0.09), (0.012, 0.115), (0, 0.118)], (0, 0, 0), None, 16), (x, sd * (W / 2 + 0.05), zr), RX(-90 * sd)))
        for q in (-1, 1):
            P.append(turned(M, 'black', [(0.0075, 0), (0.02, 0), (0.02, 0.01), (0.0075, 0.012)], (x, q * (W / 2 + 0.001), zr), RX(-90 * q), 18))
        tilt = (i * 37) % 23 - 11
        for j in range(n):
            y = (j - (n - 1) / 2) * (0.6 / max(n, 3))
            c = ('red', 'navy')[t]
            m_ = [turned(M, 'skin', [(0, -0.013), (0.011, -0.008), (0.013, 0.0), (0.009, 0.011), (0, 0.014)], (0, 0, 0.036), None, 12), soft(M, c, (0.026, 0.036, 0.046), (0, 0, 0.0), 0.009, 0.012), soft(M, 'white', (0.024, 0.032, 0.024), (0, 0, -0.03), 0.007, 0.012), soft(M, c, (0.018, 0.024, 0.052), (0, 0, -0.064), 0.006, 0.012), soft(M, 'black', (0.032, 0.026, 0.02), (0.003, 0, -0.092), 0.006, 0.01)]
            P += [at(o, (x, y, zr), RY(tilt)) for o in m_]
    P.append(turned(M, 'white', [(0, 0), (0.012, 0.005), (0.017, 0.017), (0.012, 0.029), (0, 0.034)], (0.06, 0.12, H - 0.203), None, 16))
    return P, 'table football', {}


def b_poster(i):
    """a poster taped to a dormitory wall"""
    M, P = Lz(), []
    W, H = 0.61, 0.91

    def art(u, v):
        v = v                              # v 0 at the foot
        o = np.zeros(u.shape + (3,), np.float32)
        def put(mask, c):
            o[mask] = c
        n = C.noise2(u, v, 3, 5 + i)
        if i == 1:                                             # a sunset drive: striped sun, palms of hills, road
            o[:] = np.stack([0.10 + 0.75 * (1 - v), 0.04 + 0.18 * (1 - v), 0.24 + 0.16 * v], -1)
            d = np.hypot((u - 0.5) * 0.67, v - 0.56)
            sun = (d < 0.2) & ~((v < 0.58) & (np.mod(v * 34, 1) < 0.36))
            o[sun] = np.stack([np.full(u.shape, 0.98), 0.35 + 1.4 * np.clip(v - 0.36, 0, 0.4), np.full(u.shape, 0.25)], -1)[sun]
            for k, (h, c) in enumerate(((0.44, (0.30, 0.06, 0.30)), (0.38, (0.16, 0.03, 0.22)))):
                put(v < h + 0.06 * np.sin(u * 9 + k * 2) + 0.035 * np.sin(u * 23 + k), c)
            put(v < 0.31, (0.05, 0.015, 0.10))
            w = 0.02 + (0.31 - v) * 0.9
            put((v < 0.31) & (abs(u - 0.5) < w), (0.09, 0.06, 0.16))
            put((v < 0.31) & (abs(u - 0.5) < w * 0.04 + 0.002) & (np.mod(1 / (0.36 - v), 1.6) < 0.8), (0.98, 0.75, 0.3))
        elif i == 2:                                           # a jazz night: overlapping discs, a trumpet's long line
            o[:] = (0.93, 0.87, 0.72)
            for x, y, r, c in ((0.34, 0.60, 0.27, (0.80, 0.20, 0.10)), (0.66, 0.68, 0.21, (0.08, 0.28, 0.38)), (0.58, 0.44, 0.17, (0.93, 0.62, 0.12))):
                put(np.hypot((u - x) * 0.67, v - y) < r * 0.8, c)
            put(np.hypot((u - 0.34) * 0.67, v - 0.60) < 0.045, (0.93, 0.87, 0.72))
            for r in (0.075, 0.105, 0.135, 0.165):
                put(abs(np.hypot((u - 0.34) * 0.67, v - 0.60) - r) < 0.0022, (0.42, 0.06, 0.04))
            a = (v - 0.50) - (u - 0.1) * 0.28
            put((abs(a) < 0.008) & (u > 0.12) & (u < 0.74), (0.06, 0.06, 0.08))
            put((u >= 0.74) & (u < 0.9) & (abs(a) < 0.008 + 1.9 * (u - 0.74) ** 1.6), (0.06, 0.06, 0.08))
            for x in (0.40, 0.47, 0.54):
                put((abs(u - x) < 0.013) & (abs(a + 0.0) < 0.06), (0.06, 0.06, 0.08))
        else:                                                  # homecoming: maroon and gold rays behind a ball
            t = np.arctan2(v - 0.52, (u - 0.5) * 0.67)
            o[:] = (0.36, 0.03, 0.06)
            put(np.mod(t * 14 / TAU, 1) < 0.5, (0.45, 0.05, 0.08))
            x, y = (u - 0.5) * 0.67, v - 0.52
            c_, s_ = math.cos(0.5), math.sin(0.5)
            a, b = x * c_ + y * s_, -x * s_ + y * c_
            e = (a / 0.235) ** 2 + (abs(b) / 0.145) ** 1.7
            o[e < 1] = (np.array((0.50, 0.24, 0.09)) * (0.75 + 0.5 * np.clip(0.5 + b * 4, 0, 1))[..., None])[e < 1]
            put((e < 1) & (abs(abs(a) - 0.155) < 0.010), (0.94, 0.90, 0.82))
            put((abs(b - 0.03) < 0.0035) & (abs(a) < 0.085), (0.94, 0.90, 0.82))
            put((abs(b - 0.03) < 0.018) & (abs(a) < 0.08) & (np.mod(a * 48, 1) < 0.22), (0.94, 0.90, 0.82))
        o *= (0.94 + 0.12 * n)[..., None]
        fade = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v))
        return np.where((fade < 0.018)[..., None], np.float32((0.93, 0.91, 0.86)), o)
    nx, nz = 10, 14
    V = [((a / nx - 0.5) * W, -0.004 - 0.010 * max(0, (abs(a / nx - 0.5) - 0.36)) * 8 * max(0, abs(b / nz - 0.5) - 0.3), b / nz * H) for b in range(nz + 1) for a in range(nx + 1)]
    Fc = [(b * (nx + 1) + a, b * (nx + 1) + a + 1, (b + 1) * (nx + 1) + a + 1, (b + 1) * (nx + 1) + a) for b in range(nz) for a in range(nx)]
    o = C.mesh_obj('po', V, Fc, pbr('un_poster%d' % i, rough=0.5, coat=0.1, maps={'Color': C.gen_map('un_poster_v1_%d' % i, 512, art)}), smooth=True)
    uv = o.data.uv_layers.new(name='UVMap') if not o.data.uv_layers else o.data.uv_layers[0]
    for l in o.data.loops:
        c = o.data.vertices[l.vertex_index].co
        uv.data[l.index].uv = (c.x / W + 0.5, c.z / H)
    P.append(o)
    T = ((('SUNDOWN COAST', 0.052, 0.82, 'orange'), ('drive until the radio fades', 0.021, 0.775, 'white')), (('MIDTOWN JAZZ', 0.062, 0.115, 'black'), ('FRIDAY  ·  9 PM  ·  THE CELLAR', 0.022, 0.06, 'black')), (('HOMECOMING', 0.066, 0.815, 'yellow'), ('EMPIRE  vs  RIVERSIDE', 0.034, 0.125, 'white'), ('SATURDAY · KICKOFF 1 PM', 0.021, 0.075, 'white')))[i - 1]
    for t, q, z, c in T:
        P.append(at(letters(t, q, M[c], (0, 0, 0), depth=0.0004, bevel=0.0), (0, -0.0055, z)))
    for s in (-1, 1):
        for z, q in ((H - 0.012, -1), (0.012, 1)):
            P.append(at(rb(M, 'white', (0.06, 0.0012, 0.02), (0, 0, 0), 0.0003), (s * (W / 2 - 0.012), -0.0075, z), RY(s * q * 45)))
    return P, 'poster %d' % i, {}


def b_specimens():
    """a museum cabinet: three lit glass shelves of crystals, geodes, fossils and jars, drawers of trays beneath, every one labelled"""
    M, P, W, Dd, H = Lz(), [], 1.8, 0.46, 2.16
    r = R0(33)
    P += [rb(M, 'dkoak', (W, Dd, 0.62), (0, 0, 0.39), 0.006), rb(M, 'black', (W - 0.06, Dd - 0.06, 0.08), (0, 0.01, 0.04), 0.004), rb(M, 'dkoak', (W + 0.04, Dd + 0.03, 0.035), (0, 0, 0.715), 0.008), rb(M, 'dkoak', (W, 0.02, H - 0.72), (0, Dd / 2 - 0.01, 0.72 + (H - 0.72) / 2), 0.003), rb(M, 'dkoak', (W, Dd, 0.1), (0, 0, H - 0.05), 0.005), mould(M, 'dkoak', -W / 2 - 0.03, W / 2 + 0.03, -Dd / 2, H - 0.03, U.CORN)]
    for j in range(3):
        for i in range(3):
            x, z = -0.59 + i * 0.59, 0.61 - j * 0.185
            P += [rb(M, 'dkoak', (0.56, 0.018, 0.165), (x, -Dd / 2 - 0.007, z), 0.005), rb(M, 'gold', (0.1, 0.004, 0.04), (x, -Dd / 2 - 0.018, z + 0.03), 0.001), rb(M, 'paper', (0.085, 0.004, 0.028), (x, -Dd / 2 - 0.0195, z + 0.03), 0.0005), turned(M, 'gold', [(0, 0), (0.007, 0), (0.007, 0.012), (0.014, 0.02), (0.01, 0.028), (0, 0.03)], (x, -Dd / 2 - 0.016, z - 0.035), RX(90), 16)]
    for s in (-1, 1):
        for y in (-1, 1):
            P.append(rb(M, 'dkoak', (0.04, 0.04, H - 0.8), (s * (W / 2 - 0.02), y * (Dd / 2 - 0.02), 0.73 + (H - 0.82) / 2), 0.004))
        P.append(rb(M, 'case', (0.005, Dd - 0.08, H - 0.86), (s * (W / 2 - 0.02), 0, 0.74 + (H - 0.86) / 2), 0.0005))
        P.append(rb(M, 'case', (W / 2 - 0.05, 0.005, H - 0.86), (s * (W / 4 - 0.01), -Dd / 2 + 0.02, 0.74 + (H - 0.86) / 2), 0.0005))
    P += [rb(M, 'dkoak', (0.03, 0.03, H - 0.84), (0, -Dd / 2 + 0.018, 0.74 + (H - 0.86) / 2), 0.004), rb(M, 'bright', (W - 0.14, 0.03, 0.01), (0, -0.1, H - 0.106), 0.002)]
    zs = (0.735, 1.18, 1.6)
    for z in zs[1:]:
        P.append(rb(M, 'case', (W - 0.09, Dd - 0.08, 0.008), (0, 0, z - 0.004), 0.002))

    def crystal(x, y, z, m, n, q):
        """a cluster of six-sided points on a lump of matrix"""
        P.append(at(soft(M, 'relic', (q * 1.5, q * 1.2, q * 0.5), (0, 0, q * 0.2), q * 0.2, q * 0.4), (x, y, z)))
        for k in range(n):
            a, t, l, w = r.uniform(0, TAU), r.uniform(0, 0.75), q * r.uniform(0.7, 1.5), q * r.uniform(0.12, 0.24)
            rg = [[(w * f * math.cos(TAU * j / 6), w * f * math.sin(TAU * j / 6), h) for j in range(6)] for f, h in ((1, 0), (0.95, l * 0.78), (0.03, l))]
            o = loft('cx', rg, M[m], closed=True, cap_end=True, smooth=False)
            P.append(at(o, (x + q * 0.35 * math.cos(a) * t, y + q * 0.3 * math.sin(a) * t, z + q * 0.3), RZ(math.degrees(a)) @ RY(math.degrees(t) * 0.8)))

    def label(x, z):
        P.append(at(rb(M, 'paper', (0.1, 0.0015, 0.045), (0, 0, 0.0225), 0.0004), (x, -Dd / 2 + 0.06, z + 0.001), RX(-24)))
    for i, (m, n, q) in enumerate((('royalc', 11, 0.1), ('crimson', 9, 0.09), ('forest', 12, 0.1), ('ochre', 8, 0.11), ('sheetw', 13, 0.1))):
        crystal(-0.7 + i * 0.35, 0.03, zs[1], m, n, q)
        label(-0.7 + i * 0.35, zs[1])
    for i, x in enumerate((-0.66, -0.22, 0.24, 0.68)):          # split geodes, stood open to the front
        q = 0.105 + 0.02 * (i % 2)
        prof = [(0, 0), (q * 0.55, 0.012), (q * 0.86, 0.05), (q, 0.1), (q * 0.93, 0.104), (q * 0.78, 0.07), (q * 0.45, 0.045), (0, 0.04)]
        P.append(turned(M, 'relic', prof[:5], (x, 0.12, zs[0] + q), RX(82), 30))
        P.append(turned(M, ('royalc', 'ochre', 'crimson', 'forest')[i], prof[4:], (x, 0.12, zs[0] + q), RX(82), 30))
        for k in range(26):
            a, t = r.uniform(0, TAU), r.uniform(0.1, 0.8) * q
            o = loft('gx', [[(0.012 * f * math.cos(TAU * j / 5), 0.012 * f * math.sin(TAU * j / 5), h) for j in range(5)] for f, h in ((1, 0), (0.05, 0.035))], M[('royalc', 'ochre', 'crimson', 'forest')[i]], closed=True, smooth=False)
            P.append(at(o, (x + t * math.cos(a), 0.075 + 0.0 * k, zs[0] + q + t * math.sin(a)), RX(82) @ RY(r.uniform(-25, 25))))
        label(x, zs[0])
    for i, x in enumerate((-0.68, -0.34)):                      # trilobites
        for k in range(12):
            t = k / 11
            w = 0.075 * math.sin(math.pi * (0.18 + 0.74 * t)) ** 0.7
            P.append(tube('tl', [(x + w * u, 0.02 + (t - 0.5) * 0.2, zs[2] + 0.012 + 0.028 * (1 - u * u) + (0.01 if abs(u) < 0.3 else 0)) for u in (-1, -0.6, -0.3, 0, 0.3, 0.6, 1)], radius=0.0095, mat=M['relic'], res=2, bevel_res=2))
        label(x, zs[2])
    for i, x in enumerate((0.0, 0.17)):                         # fossil eggs in sand
        P.append(turned(M, 'relic', [(0, 0), (0.035, 0.008), (0.056, 0.045), (0.05, 0.09), (0.028, 0.125), (0, 0.137)], (x, 0.03, zs[2]), RX(10 - 25 * i), 26))
    label(0.08, zs[2])
    for i, x in enumerate((0.42, 0.57, 0.72)):                  # stoppered jars
        P += [turned(M, 'glass', [(0, 0), (0.05, 0), (0.052, 0.01), (0.052, 0.15), (0.036, 0.17), (0.036, 0.185)], (x, 0.03, zs[2]), None, 28), turned(M, ('ochre', 'forest', 'crimson')[i], [(0, 0.004), (0.047, 0.004), (0.047, 0.1 + 0.015 * i), (0, 0.1 + 0.015 * i)], (x, 0.03, zs[2]), None, 24), turned(M, 'dkoak', [(0, 0.178), (0.034, 0.178), (0.038, 0.2), (0, 0.202)], (x, 0.03, zs[2]), None, 20)]
        label(x, zs[2])
    return P, 'specimen cabinet', {}


def b_dome():
    """the inside of the observatory: a round panelled drum with a doorway, a deep blue dome with brass ribs and gilt stars, its shutter open"""
    M, P, r, hd, g = Lz(), [], 3.42, 2.5, 0.68
    a0 = math.asin(g / r)
    az = [a0 + (TAU - 2 * a0) * k / 72 for k in range(73)]     # the doorway is at -Y
    pt = lambda a, q, z: (q * math.sin(a), -q * math.cos(a), z)

    def inward(o):
        """one skin, seen only from inside (so the camera can look in over the wall)"""
        me = o.data
        if sum(f.normal.dot(-f.center + __import__('mathutils').Vector((0, 0, min(f.center.z, hd)))) for f in me.polygons) < 0:
            me.flip_normals()
        return o
    band = lambda m, prof: P.append(inward(loft('dr', [[pt(a, r - d, z) for d, z in prof] for a in az], M[m], closed=False)))
    band('dkoak', [(0.05, 0), (0.05, 0.14), (0.03, 0.16), (0.03, 0.96), (0.07, 0.98), (0.07, 1.03), (0.0, 1.05)])
    band('navy', [(0, 1.05), (0, hd - 0.16)])
    band('gold', [(0, hd - 0.16), (0.05, hd - 0.14), (0.07, hd - 0.05), (0.07, hd), (0, hd)])
    for k in range(24):                                        # raised panels round the drum
        a = a0 + 0.06 + (TAU - 2 * a0 - 0.12) * (k + 0.5) / 24
        ring = lambda i, d: [pt(a + (0.31 - i) / r * (j / 4 - 1), r - d, 0.26 + i) for j in range(9)] + [pt(a + (0.31 - i) / r * (1 - j / 4), r - d, 0.86 - i) for j in range(9)]
        P.append(inward(loft('pn', [ring(0, 0.03), ring(0.004, 0.05), ring(0.022, 0.056), ring(0.034, 0.046), ring(0.05, 0.046), ring(0.09, 0.062), ring(0.094, 0.062)], M['dkoak'], closed=True, smooth=False)))
        P.append(inward(loft('pf', [[pt(a + (0.31 - 0.094) / r * (j / 4 - 1), r - 0.062, z) for j in range(9)] for z in (0.354, 0.766)], M['dkoak'], closed=False)))
    over = [-a0 + 2 * a0 * k / 8 for k in range(9)]            # the wall over the door, and its frame
    P.append(inward(loft('ov', [[pt(a, r, 2.14), pt(a, r, hd)] for a in over], M['navy'], closed=False)))
    for s in (-1, 1):
        x, y, _ = pt(s * a0, r, 0)
        P += [rb(M, 'dkoak', (0.13, 0.24, 2.2), (x, y + 0.02, 1.1), 0.012), rb(M, 'gold', (0.15, 0.26, 0.05), (x, y + 0.02, 0.2), 0.006)]
    P.append(rb(M, 'dkoak', (2 * g + 0.3, 0.26, 0.16), (0, pt(a0, r, 0)[1] + 0.02, 2.2), 0.014))
    P.append(at(letters('OBSERVATORY', 0.09, M['gold'], (0, 0, 0), font=S_SERIF, depth=0.004, bevel=0.001), (0, pt(a0, r, 0)[1] + 0.153, 2.2), RZ(180)))
    w, n = 0.6, 14                                             # the dome: slices parallel to the slit, so its sides are straight
    arc = lambda x, t0, t1, q=r: [(x, -math.sqrt(max(0, q * q - x * x)) * math.cos(t0 + (t1 - t0) * k / 32), hd + math.sqrt(max(0, q * q - x * x)) * math.sin(t0 + (t1 - t0) * k / 32)) for k in range(33)]
    for s in (-1, 1):
        P.append(inward(loft('dm', [arc(s * r * math.sin(math.asin(w / r) + (math.pi / 2 - math.asin(w / r)) * k / n), 0, math.pi) for k in range(n + 1)], M['navy'], closed=False)))
        P.append(tube('tr', arc(s * w, 0, math.pi, r - 0.04), radius=0.045, mat=M['gold'], res=2, bevel_res=2))
    P.append(inward(loft('db', [arc(x, 0, math.radians(82)) for x in (-w, 0, w)], M['navy'], closed=False)))
    P.append(tube('sh', [(x, arc(0, 0, math.radians(82), r - 0.05)[-1][1], arc(0, 0, math.radians(82), r - 0.05)[-1][2]) for x in (-w, 0, w)], radius=0.04, mat=M['gold'], res=2, bevel_res=2))
    for k in range(1, 12):                                     # brass ribs from the drum to the crown
        a = math.pi * k / 12
        for s in (-1, 1):
            q = [(s * (r - 0.03) * math.cos(t) * math.sin(a), -(r - 0.03) * math.cos(t) * math.cos(a), hd + (r - 0.03) * math.sin(t)) for t in [math.radians(3 + 79 * j / 14) for j in range(15)]]
            q = [c for c in q if abs(c[0]) > w]
            if len(q) > 2:
                P.append(tube('rb', q, radius=0.022, mat=M['gold'], res=1, bevel_res=2))
    rr = R0(12)
    for k in range(110):
        a, t = rr.uniform(0, TAU), math.asin(rr.uniform(0.08, 0.93))
        x, y, z = (r - 0.02) * math.cos(t) * math.cos(a), (r - 0.02) * math.cos(t) * math.sin(a), hd + (r - 0.02) * math.sin(t)
        if abs(x) < w + 0.08:
            continue
        q = rr.choice((0.02, 0.028, 0.045))
        o = plate(M, 'gold', star(4 if q < 0.04 else 5, q, q * 0.36), (), 0.004, 0)
        P.append(at(o, (x, y, z), RZ(math.degrees(a) + 90 + 180) @ RX(-math.degrees(t))))
    P += [rb(M, 'black', (0.16, 0.1, 0.24), pt(1.9, r - 0.07, 1.42), 0.01, RZ(math.degrees(1.9))), at(rb(M, 'red', (0.05, 0.02, 0.05), (0, 0.06, 0), 0.008), pt(1.9, r - 0.07, 1.47), RZ(math.degrees(1.9)))]
    return P, 'observatory drum and dome', {}, {'_keep_z': True}


def b_glassroof():
    """one five-metre bay of the glasshouse roof: white iron ribs with scrolled brackets, putty bars, glass, a vent propped open at the ridge"""
    M, P, L, hz, h = Lz(), [], 5.0, 3.5, 1.9
    curve = lambda s, k, e=0: (s * hz * math.cos(k * math.pi / 2) * (1 - e), h * math.sin(k * math.pi / 2) ** 0.92 * (1 - e))
    for i in range(11):
        x = -L / 2 + i * 0.5
        big = i in (0, 5, 10)
        for s in (-1, 1):
            P.append(tube('rb', [(x, *curve(s, k / 14)) for k in range(15)], radius=0.035 if big else 0.012, mat=M['white'], res=1, bevel_res=2 if big else 1))
            if big:
                P.append(tube('br', [(x, s * (hz - 0.05), -0.5), (x, s * (hz - 0.25), -0.2), (x, s * (hz - 0.62), 0.02), (x, s * (hz - 0.7), 0.3), (x, s * (hz - 0.52), 0.42), (x, s * (hz - 0.4), 0.28), (x, s * (hz - 0.5), 0.18)], radius=0.016, mat=M['white'], res=5, bevel_res=2))
    for s in (-1, 1):
        for k in (0, 0.25, 0.5, 0.75):
            P.append(tube('pu', [(-L / 2, *curve(s, k)), (L / 2, *curve(s, k))], radius=0.02 if k else 0.05, mat=M['white'], res=1, bevel_res=2))
        P.append(loft('gl', [[(x, *curve(s, k / 14)) for k in range(15)] for x in (-L / 2, L / 2)], M['glass'], closed=False))
        P.append(pipe(M, 'white', [(-1.2, s * 0.25, h + 0.02), (-1.2, s * 0.95, h + 0.12), (1.2, s * 0.95, h + 0.12), (1.2, s * 0.25, h + 0.02)], 0.016))
        P.append(rod(M, 'steel', [(0, s * 0.8, h * 0.93), (0, s * 0.9, h + 0.11)], [0.008, 0.008], 8))
    P.append(tube('rd', [(-L / 2, 0, h), (L / 2, 0, h)], radius=0.055, mat=M['white'], res=1, bevel_res=3))
    for k in range(int(L / 0.25)):                             # the iron cresting along the ridge
        x = -L / 2 + 0.125 + k * 0.25
        P.append(turned(M, 'white', [(0, 0), (0.014, 0), (0.008, 0.03), (0.02, 0.06), (0.0, 0.12)], (x, 0, h + 0.05), None, 10))
    P.append(pipe(M, 'steel', [(-L / 2, 0.9, h * 0.86), (L / 2, 0.9, h * 0.86)], 0.012))
    for k in range(5):
        P.append(turned(M, 'gold', [(0, 0), (0.012, 0.004), (0.02, 0.03), (0.008, 0.05), (0, 0.05)], (-2 + k, 0.9, h * 0.86 - 0.055), None, 12))
    return P, 'glasshouse roof bay', {}, {'_keep_z': True}


def b_potting():
    """a slatted potting bench: trays of seedlings under a grow lamp, orchids, terracotta, a can, a trowel, labels"""
    M, P, W, Dd, H = Lz(), [], 2.4, 0.8, 0.86
    r = R0(21)
    for k in range(8):
        P.append(rb(M, 'maple', (W, 0.084, 0.026), (0, -Dd / 2 + 0.05 + k * 0.1, H), 0.005))
        P.append(rb(M, 'maple', (W - 0.1, 0.084, 0.022), (0, -Dd / 2 + 0.05 + k * 0.1, 0.24), 0.005))
    for x in (-W / 2 + 0.06, 0, W / 2 - 0.06):
        for y in (-Dd / 2 + 0.05, Dd / 2 - 0.05):
            P.append(rb(M, 'steelw', (0.045, 0.045, H - 0.02), (x, y, (H - 0.02) / 2), 0.005))
        P.append(rb(M, 'steelw', (0.04, Dd - 0.06, 0.05), (x, 0, H - 0.045), 0.004))

    def leaf(b, d, l, w, m='green2'):
        """one arching leaf from b, out along angle d"""
        rg = []
        for j in range(6):
            t = j / 5
            c, q = l * t * (1 - 0.18 * t), l * (0.75 * t - 0.62 * t * t)
            hw = w * math.sin(math.pi * (0.08 + 0.92 * t)) * 0.5
            x, y, z = b[0] + c * math.cos(d), b[1] + c * math.sin(d), b[2] + q
            rg.append([(x - hw * math.sin(d), y + hw * math.cos(d), z + hw * 0.25), (x, y, z), (x + hw * math.sin(d), y - hw * math.cos(d), z + hw * 0.25)])
        o = loft('lf', rg, M[m], closed=False)
        C.solidify(o, 0.0014, 0)
        P.append(o)

    def pot(x, y, z, q):
        P.append(turned(M, 'relic', [(0, 0), (q * 0.72, 0), (q * 0.92, q * 1.3), (q * 1.06, q * 1.3), (q * 1.06, q * 1.65), (q * 0.94, q * 1.65), (q * 0.88, q * 1.4), (0, q * 1.4)], (x, y, z), None, 24))
        return z + q * 1.42
    for tx in (-0.85, -0.38):                                  # two trays of seedlings
        P += [rb(M, 'black', (0.42, 0.56, 0.05), (tx, 0, H + 0.04), 0.008)]
        for i in range(5):
            for j in range(7):
                b = (tx - 0.16 + i * 0.08, -0.23 + j * 0.077, H + 0.065)
                for k in range(3):
                    leaf(b, r.uniform(0, TAU), r.uniform(0.035, 0.07), 0.026)
    for s in (-1, 1):
        P.append(pipe(M, 'steel', [(-0.615 + s * 0.5, 0, H + 0.01), (-0.615 + s * 0.5, 0, H + 0.5)], 0.01))
    P += [rb(M, 'white', (1.06, 0.13, 0.045), (-0.615, 0, H + 0.51), 0.01), rb(M, 'bright', (1.0, 0.08, 0.008), (-0.615, 0, H + 0.485), 0.002)]
    for x, y, q in ((0.15, 0.17, 0.075), (0.5, 0.2, 0.085), (0.88, 0.14, 0.095)):
        z = pot(x, y, H + 0.013, q)
        for k in range(9):
            leaf((x, y, z), k * 2.4, r.uniform(0.16, 0.26), 0.055)
        if q < 0.09:                                           # an orchid's stem, bowed under its flowers
            st = [(x + 0.15 * t * t, y - 0.04 * t, z + 0.42 * t - 0.12 * t ** 3) for t in [j / 8 for j in range(9)]]
            P.append(tube('os', st, radius=0.0035, mat=M['green2'], res=2, bevel_res=2))
            for c in st[4:]:
                for k in range(5):
                    a = TAU * k / 5 + 0.3
                    P.append(at(soft(M, 'white' if x < 0.3 else 'crimson', (0.03, 0.006, 0.038), (0, 0, 0.02), 0.0028, 0.012), (c[0], c[1] - 0.012, c[2]), RY(math.degrees(a))))
                P.append(turned(M, 'yellow', [(0, 0), (0.007, 0.003), (0.004, 0.01), (0, 0.012)], (c[0], c[1] - 0.016, c[2]), RX(90), 10))
    for k in range(4):
        pot(0.55 + 0.0 * k, -0.2, H + 0.013 + k * 0.035, 0.07)
    P += [turned(M, 'forest', [(0, 0), (0.1, 0), (0.105, 0.01), (0.095, 0.2), (0.06, 0.225), (0.056, 0.225), (0.09, 0.195), (0, 0.19)], (0.95, -0.22, H + 0.013), None, 28), rod(M, 'forest', [(0.86, -0.22, H + 0.06), (0.74, -0.24, H + 0.15), (0.68, -0.25, H + 0.27)], [0.016, 0.011, 0.009], 12), turned(M, 'gold', [(0.008, 0), (0.028, 0.03), (0.026, 0.036), (0, 0.036)], (0.68, -0.25, H + 0.265), RY(-25), 18), tube('hn', [(1.04, -0.22, H + 0.05), (1.13, -0.22, H + 0.13), (1.08, -0.22, H + 0.23), (0.95, -0.22, H + 0.27), (0.9, -0.22, H + 0.22)], radius=0.008, mat=M['forest'], res=6, bevel_res=2)]
    P += [at(plate(M, 'steel', [(-0.03, 0, 1), (0.03, 0, 1), (0.032, 0.08), (0, 0.15, 1), (-0.032, 0.08)], (), 0.003, 0.0008), (0.2, -0.22, H + 0.017), RZ(-70) @ RX(-88)), rod(M, 'dkoak', [(0.2, -0.22, H + 0.025), (0.07, -0.27, H + 0.03)], [0.009, 0.013], 12)]
    for x, q in ((-0.8, 0.13), (-0.3, 0.16), (0.5, 0.14), (0.9, 0.11)):
        pot(x, 0.02, 0.251, q)
    P.append(at(softbox('bag', (0.42, 0.3, 0.2), radius=0.07, step=0.05, mat=M['cork'], deform=C.pillow_deform()), (0.1, 0, 0.35)))
    return P, 'potting bench', {}


B.update({'un_specimens': b_specimens, 'un_dome': b_dome, 'un_glassroof': b_glassroof, 'un_potting': b_potting, 'un_admit': b_admit, 'un_crest': b_crest, 'un_longtable': b_longtable, 'un_hightable': b_hightable, 'un_bed': b_dbed, 'un_ddesk': b_ddesk, 'un_robe': b_robe, 'un_post': b_post, 'un_wash': b_wash, 'un_foos': b_foos,
          **{'un_banner%d' % (i + 1): (lambda i=i: b_banner(i)) for i in range(4)}, **{'un_poster%d' % i: (lambda i=i: b_poster(i)) for i in (1, 2, 3)}})
if __name__ == '__main__':
    main(B)
