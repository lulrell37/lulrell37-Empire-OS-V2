"""Latveria made bigger (owner, 2026-12-23: "latveria needs to be much bigger than it is now", "his statue is wayy too small"): the
Colossus of Doom, 36 m of bronze over King's Square, and the city wall that goes round it all. Same materials and builders as latveria.py.

    .tools/blender.sh -b -t 2 --python tools/city/latveria2.py -- [all | lat_colossus lat_gate lat_wall lat_walltower lat_bridge]

Fronts face -Y (the game's +Z). Output like fronts.py.
"""
import os
import sys
import math
import random

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import latveria as L
from latveria import (F, C, at, box, turned, pipe, letters, RX, RY, RZ, TAU, SERIF, Vector, Matrix, mesh, wall, archivolt, beam, window, door,
                      roof_side, ridge, shell, bracket_lantern, lion, mask, gable_roof, gable_wall, chimney, framing, jetty)

F.Lazy.MAKE.update({
    'bronze': lambda: C.pbr('lat_colossus_bronze', asset='Metal032', tint=(0.105, 0.150, 0.118), mix=0.9, rough=0.5, metal=0.7, normal=0.9),
    'coals': lambda: F.glow('lat_coals', (1.0, 0.45, 0.12), (1.0, 0.42, 0.10), 4.0),
})
g1 = lambda x, c, w: math.exp(-((x - c) / w) ** 2)
sm = lambda t: (lambda u: u * u * (3 - 2 * u))(max(0.0, min(1.0, t)))


def ip(tab, z):
    """Smooth interpolation in a table [(z, a, b, ...)]."""
    if z <= tab[0][0]:
        return tab[0][1:]
    for p, q in zip(tab, tab[1:]):
        if z <= q[0]:
            t = sm((z - p[0]) / (q[0] - p[0]))
            return tuple(a + (b - a) * t for a, b in zip(p[1:], q[1:]))
    return tab[-1][1:]


def limb(M, m, path, prof, segs=28, bump=None, n=40, cap=True):
    """A limb: rings square to a bent path; prof [(t, rx, ry)]; bump(t, a) adds to the radius (a = 0 at the ring's own front)."""
    P = [Vector(p) for p in path]
    ln = [0]
    for a, b in zip(P, P[1:]):
        ln.append(ln[-1] + (b - a).length)

    def pos(t):
        s = t * ln[-1]
        for i in range(1, len(P)):
            if s <= ln[i] or i == len(P) - 1:
                return P[i - 1].lerp(P[i], (s - ln[i - 1]) / (ln[i] - ln[i - 1]))
    soft = lambda t: sum((pos(max(0, min(1, t + d))) for d in (-0.05, -0.025, 0, 0.025, 0.05)), Vector()) / 5 if 0.05 < t < 0.95 else pos(t)
    rings = []
    for i in range(n + 1):
        t = i / n
        c, d = soft(t), (soft(min(1, t + 0.02)) - soft(max(0, t - 0.02))).normalized()
        u = d.cross(Vector((0, -1, 0)))
        u = (u if u.length > 0.2 else d.cross(Vector((0, 0, 1)))).normalized()
        v = u.cross(d).normalized()                        # towards the front
        rx, ry = ip(prof, t)
        ring = []
        for k in range(segs):
            a = TAU * k / segs
            b = bump(t, a) if bump else 0
            ring.append(tuple(c + u * (math.sin(a) * (rx + b)) + v * (math.cos(a) * (ry + b))))
        rings.append(ring)
    return C.loft('limb', rings, M[m], cap_start=cap, cap_end=cap)


def angd(a, c):
    return abs((a - c + math.pi) % TAU - math.pi)


def gauntlet(M, w, d, front, side, open_=True, m='bronze'):
    """An armoured hand at the wrist w. d: along the forearm, front: the way the palm faces, side: towards the thumb."""
    w, d, f, s = Vector(w), Vector(d).normalized(), Vector(front).normalized(), Vector(side).normalized()
    R = Matrix((s, -f, d)).transposed().to_4x4()
    P = [at(C.softbox('palm', (0.19, 0.075, 0.2), radius=0.034, step=0.02, mat=M[m]), tuple(w + d * 0.1), R)]
    P.append(at(box(M, m, (0.17, 0.03, 0.12), (0, 0, 0), 0.012, 2), tuple(w + d * 0.105 - f * 0.045), R))      # plate on the back of the hand
    for k in range(4):
        x = 0.069 - 0.046 * k
        ln = (0.93, 1.0, 0.95, 0.78)[k]
        o = w + d * 0.19 + s * x
        if open_:
            fan = s * (0.028 - 0.0185 * k)
            q = [o, o + d * 0.075 * ln + fan * 0.6 + f * 0.004, o + d * 0.135 * ln + fan * 1.3 + f * 0.022, o + d * 0.18 * ln + fan * 1.7 + f * 0.05]
        else:
            q = [o - d * 0.01, o + d * 0.055 - f * 0.01, o + d * 0.062 + f * 0.065, o - d * 0.012 + f * 0.088]
        P.append(C.tube('finger', [tuple(p) for p in q], radius=0.0235, mat=M[m], res=6, bevel_res=3, taper=[1.08, 0.82]))
        for j in (1, 2):   # knuckle plates
            c = q[j] - f * 0.012
            P.append(at(C.softbox('kn', (0.05, 0.045, 0.05), radius=0.017, step=0.012, mat=M[m]), tuple(c), R))
    t0 = w + d * 0.06 + s * 0.085 + f * 0.01
    q = [t0, t0 + s * 0.055 + d * 0.05 + f * 0.02, t0 + s * 0.075 + d * 0.125 + f * 0.035] if open_ else [t0, t0 + d * 0.07 + f * 0.05 + s * 0.012, t0 + d * 0.09 + f * 0.095 - s * 0.05]
    P.append(C.tube('thumb', [tuple(p) for p in q], radius=0.028, mat=M[m], res=6, bevel_res=3, taper=[1.1, 0.8]))
    return P


def doom_figure(M):
    """Doom, 3.3 units to the point of the hood, feet at 0: plate armour, belted tunic, the cloak thrown back off one arm; that hand is
    raised open over the city, the other holds the cloak shut. He looks down at whoever stands in the square."""
    b, P = 'bronze', []
    # ---- legs in plate: a ridge down the shin, a fluted knee cop, plates over the thigh; one foot forward
    for s, fy in ((-1, -0.20), (1, 0.05)):
        hip, knee, ank = (s * 0.16, 0.0, 1.5), (s * 0.215, fy * 0.75 - 0.05, 0.86), (s * 0.245, fy + 0.03, 0.13)

        def bump(t, a):
            fr = angd(a, 0)
            r = 0.022 * g1(fr, 0, 0.20) * sm((t - 0.56) / 0.08) + 0.012 * g1(t, 0.70, 0.07) * g1(fr, math.pi, 1.0)
            for c in (0.14, 0.24, 0.34, 0.88, 0.93):
                r += 0.009 * sm(1 - abs(t - c) / 0.018)
            return r
        P.append(limb(M, b, [hip, knee, ank], [(0, 0.17, 0.18), (0.25, 0.155, 0.165), (0.43, 0.115, 0.12), (0.5, 0.118, 0.125), (0.62, 0.12, 0.132), (0.72, 0.118, 0.135), (0.9, 0.082, 0.09), (1, 0.095, 0.10)], 36, bump, 64))
        k = Vector(knee)
        P.append(at(C.lathe('cop', [(0.0, 0.085), (0.05, 0.075), (0.10, 0.04), (0.125, 0.0), (0.135, -0.02), (0.12, -0.03)], segs=28, mat=M[b]), tuple(k + Vector((0, -0.075, 0.0))), RX(90)))
        for q in (-1, 1):
            P.append(at(C.lathe('wing', [(0.075, 0), (0.07, 0.018), (0.02, 0.03), (0, 0.03)], segs=20, mat=M['gold']), tuple(k + Vector((q * 0.125, -0.01, 0))), RY(q * 90)))
        # the boot: sole, a lapped sabaton of five plates, heel
        yaw = RZ(s * 13)
        P.append(at(C.softbox('sole', (0.21, 0.52, 0.06), radius=0.028, step=0.025, mat=M[b]), (ank[0] + s * 0.02, ank[1] - 0.11, 0.03), yaw))
        for i in range(6):
            t = i / 5
            P.append(at(C.softbox('sab', (0.205 - 0.045 * t * t, 0.15, 0.155 - 0.085 * t), radius=0.045 - 0.012 * t, step=0.02, mat=M[b]), (ank[0] + s * (0.0 + 0.075 * t), ank[1] + 0.05 - 0.33 * t, 0.10 - 0.035 * t), yaw))
    # ---- the tunic: pleats hanging from the belt, a gilt hem
    def skirt(z, e=0.0):
        a_, b_, d_ = ip([(0.86, 0.40, 0.34, 0.034), (1.2, 0.345, 0.285, 0.026), (1.52, 0.275, 0.215, 0.006)], z)
        ring = []
        for k in range(144):
            a = TAU * k / 144
            f = d_ * (abs(math.sin(a * 10 + 0.35 * math.sin(z * 4))) ** 0.7 * 2 - 1.1) + e
            ring.append(((a_ + f) * math.cos(a), -0.03 + (b_ + f) * math.sin(a), z))
        return ring
    P.append(C.loft('skirt', [skirt(0.86 + 0.66 * i / 14) for i in range(15)], M[b]))
    P.append(C.loft('hem', [skirt(0.855, -0.012), skirt(0.855, 0.010), skirt(0.93, 0.010), skirt(0.935, -0.004)], M['gold']))
    # ---- the cuirass, sculpted
    tors = [(1.44, 0.272, 0.205), (1.58, 0.262, 0.20), (1.72, 0.285, 0.213), (1.95, 0.345, 0.245), (2.18, 0.395, 0.268), (2.34, 0.405, 0.258), (2.48, 0.36, 0.225), (2.58, 0.25, 0.185), (2.66, 0.155, 0.150), (2.80, 0.135, 0.138)]
    rings = []
    for i in range(70):
        z = 1.44 + 1.36 * i / 69
        a_, b_ = ip(tors, z)
        ring = []
        for k in range(96):
            a = TAU * k / 96
            x = a_ * math.cos(a)
            fr = max(0, -math.sin(a)) ** 0.5
            bk = max(0, math.sin(a)) ** 0.5
            r = 0.0
            r += fr * 0.050 * (g1(x, 0.165, 0.115) + g1(x, -0.165, 0.115)) * g1(z, 2.235, 0.135)      # the breast
            r -= fr * 0.020 * g1(x, 0, 0.020) * sm((z - 1.62) / 0.05) * sm((2.45 - z) / 0.08)        # the seam
            r -= fr * 0.018 * g1(z, 2.055 + 0.25 * abs(x), 0.017)                                      # under the breast plate
            for c in (1.70, 1.82, 1.94):
                r -= fr * 0.014 * g1(z, c, 0.010) * sm((0.27 - abs(x)) / 0.05)
            r += fr * 0.016 * (g1(x, 0.085, 0.055) + g1(x, -0.085, 0.055)) * sum(g1(z, c, 0.045) for c in (1.76, 1.88, 1.995))
            r += bk * 0.030 * (g1(x, 0.17, 0.10) + g1(x, -0.17, 0.10)) * g1(z, 2.25, 0.16)
            ring.append(((a_ + r) * math.cos(a), -0.02 + (b_ + r) * math.sin(a), z))
        rings.append(ring)
    P.append(C.loft('cuirass', rings, M[b]))
    P.append(at(C.sweep_se('belt', 0.292, 0.228, [(-0.03, 1.455), (0.012, 1.462), (0.018, 1.48), (0.018, 1.565), (0.012, 1.583), (-0.03, 1.59)], n=2.1, segs=64, mat=M['gold'], cy=-0.02), (0, 0, 0)))
    P.append(at(C.lathe('buckle', [(0.105, 0), (0.105, 0.022), (0.088, 0.036), (0.07, 0.024), (0.045, 0.024), (0.03, 0.045), (0, 0.05)], segs=36, mat=M['gold']), (0, -0.262, 1.522), RX(90)))
    P.append(C.sweep_se('gorget', 0.165, 0.158, [(0.055, 2.575), (0.06, 2.60), (0.02, 2.66), (0.0, 2.74), (0.02, 2.765)], n=2.0, segs=48, mat=M['gold'], cy=-0.015))
    # ---- arms
    def arm(s, sh, el, wr, palm, thumb, open_):
        sh, el, wr = Vector(sh), Vector(el), Vector(wr)
        tot = (el - sh).length + (wr - el).length
        te = (el - sh).length / tot

        def bump(t, a):
            r = 0
            for c in (te * 0.55, te * 0.78, te + (1 - te) * 0.30, te + (1 - te) * 0.46, te + (1 - te) * 0.62):
                r += 0.011 * sm(1 - abs(t - c) / 0.022)
            return r + 0.012 * g1(angd(a, 0), 0, 0.3) * sm((t - te - 0.1) / 0.1)
        L_ = [limb(M, b, [sh, el, wr], [(0, 0.135, 0.14), (te * 0.5, 0.118, 0.125), (te * 0.93, 0.095, 0.10), (te + 0.06, 0.103, 0.11), (te + (1 - te) * 0.4, 0.105, 0.11), (0.93, 0.066, 0.07), (1, 0.066, 0.07)], 32, bump, 60)]
        d = (wr - el).normalized()
        q = d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        L_.append(at(C.lathe('cowter', [(0.0, 0.10), (0.05, 0.085), (0.095, 0.045), (0.112, 0.0), (0.104, -0.02)], segs=24, mat=M[b]), tuple(el - (d - (el - sh).normalized()).normalized() * 0.05), (-(d - (el - sh).normalized())).to_track_quat('Z', 'Y').to_matrix().to_4x4()))
        L_.append(at(C.lathe('cuff', [(0.076, 0.0), (0.10, 0.02), (0.118, 0.10), (0.142, 0.155), (0.146, 0.17), (0.132, 0.172), (0.10, 0.12)][::1], segs=36, mat=M['gold'], cap=False), tuple(wr - d * 0.02), q @ RX(180)))
        up = (el - sh).normalized()
        qs = (Vector((s * 0.75, -0.12, 0.62))).to_track_quat('Z', 'Y').to_matrix().to_4x4()
        for i, (rr, o) in enumerate(((0.215, 0.0), (0.198, -0.085), (0.178, -0.16))):   # three lapped pauldron plates down the arm
            c = sh + up * (0.085 * i) + Vector((s * 0.02, 0, 0.035 - 0.012 * i))
            L_.append(at(C.lathe('pauldron', [(rr * math.cos(t), rr * 0.86 * math.sin(t)) for t in [math.radians(x) for x in (-14, -6, 6, 20, 34, 48, 62, 76)]] + [(0, rr * 0.86)], segs=40, mat=M[b]), tuple(c), qs if i == 0 else (Vector((s * 0.9, -0.1, 0.35)).lerp(-up, 0.12 * i)).to_track_quat('Z', 'Y').to_matrix().to_4x4()))
        L_.append(at(C.lathe('rim', [(0.21, -0.055), (0.226, -0.04), (0.224, -0.018), (0.208, -0.012)], segs=40, mat=M['gold'], cap=False), tuple(sh + Vector((s * 0.02, 0, 0.035))), qs))
        return L_ + gauntlet(M, wr, d, palm, thumb, open_)
    P += arm(1, (0.43, 0.0, 2.43), (0.70, -0.20, 2.17), (0.80, -0.56, 2.47), (0.1, -0.86, -0.5), (-1, -0.05, 0.1), True)
    P += arm(-1, (-0.43, 0.0, 2.43), (-0.60, -0.10, 1.98), (-0.27, -0.40, 1.86), (0.25, 0.9, -0.25), (0.1, 0.1, 1), False)
    # ---- the cloak: heavy cusped folds; open on the raised arm's side, drawn across to the fist on the other
    rows, cols = 84, 220
    rx_ = [(0.0, 0.64, 0.60, 1.0), (0.12, 0.62, 0.575, 0.95), (0.6, 0.565, 0.50, 0.78), (1.2, 0.515, 0.42, 0.55), (1.8, 0.50, 0.36, 0.32), (2.2, 0.515, 0.335, 0.17), (2.42, 0.50, 0.30, 0.09), (2.55, 0.40, 0.25, 0.04), (2.68, 0.245, 0.205, 0.0)]
    a0 = [(0.0, -28), (0.7, -14), (1.5, 6), (2.1, 14), (2.35, 2), (2.55, -38), (2.68, -58)]
    a1 = [(0.0, 238), (0.9, 243), (1.6, 252), (1.88, 256), (2.2, 236), (2.45, 226), (2.68, 236)]
    rings = []
    for i in range(rows + 1):
        z = 2.68 * i / rows
        rx, ry, d = ip(rx_, z)
        lo, hi = ip(a0, z)[0], ip(a1, z)[0]
        ring = []
        for k in range(cols + 1):
            u = k / cols
            a = math.radians(lo + (hi - lo) * u)
            ph = u * math.pi * 13 + 0.55 * math.sin(z * 1.7 + u * 9) + 0.2 * z
            fold = 1 - abs(math.sin(ph)) ** 0.62                              # sharp ridges, round valleys
            f2 = 0.5 - 0.5 * math.cos(u * TAU * 5 + z * 1.3)
            r = d * (0.115 * fold - 0.045 + 0.035 * f2)
            lift = 0.05 * d * g1(z, 0, 0.18) * math.sin(u * TAU * 6.5)            # an uneven hem
            sw = 0.10 * (1 - z / 2.68) ** 2                                      # a breath of wind towards the open side
            ring.append(((rx + r) * math.cos(a) + sw, 0.03 + (ry + r) * math.sin(a) + 0.4 * sw, z + max(0, lift) + 0.004))
        rings.append(ring)
    ck = C.loft('cloak', rings, M[b], closed=False)
    C.solidify(ck, 0.03)
    P.append(ck)
    for e in (0, cols):   # a gilt cord down both edges
        P.append(C.tube('cord', [rings[i][e] for i in range(0, rows + 1, 4)], radius=0.014, mat=M['gold'], res=3, bevel_res=2))
    for s in (-1, 1):   # the clasps and the chain between them
        P.append(at(C.lathe('clasp', [(0.092, 0), (0.092, 0.018), (0.078, 0.034), (0.055, 0.03), (0.035, 0.05), (0, 0.06)], segs=32, mat=M['gold']), (s * 0.235, -0.235, 2.475), RZ(s * 24) @ RX(68)))
    for dz, r in ((0.115, 0.017), (0.19, 0.013)):
        n = 26
        for k in range(n):
            t = (k + 0.5) / n
            x, y, z = -0.2 + 0.4 * t, -0.31 - 0.055 * math.sin(math.pi * t), 2.47 - dz * 4 * t * (1 - t)
            P.append(at(C.lathe('link', [(r * 1.15, -r * 0.4), (r * 1.5, 0), (r * 1.15, r * 0.4), (r * 0.8, 0), (r * 1.15, -r * 0.4)], segs=10, mat=M['gold'], cap=False), (x, y, z), RY(90 if k % 2 else 0) @ RX(90)))
    # ---- the head, bent a little: the iron face deep in the hood
    H, hz = [], 0.0
    hood, N = [], 56
    for i, (y, r, dz, k) in enumerate(((-0.235, 0.225, 0.012, 1.10), (-0.262, 0.250, 0.018, 1.14), (-0.258, 0.272, 0.024, 1.17), (-0.20, 0.292, 0.030, 1.18), (-0.10, 0.302, 0.032, 1.16), (0.02, 0.300, 0.022, 1.12), (0.13, 0.272, 0.0, 1.08), (0.22, 0.215, -0.03, 1.04), (0.285, 0.13, -0.06, 1.0), (0.31, 0.02, -0.08, 1.0))):
        ring = []
        for j in range(N):
            a = TAU * j / N
            up = max(0, math.sin(a))
            wr_ = 0.010 * math.sin(a * 9 + y * 14) * sm((y + 0.2) / 0.15) * (1 - sm((y - 0.2) / 0.1))
            peak = 0.055 * up ** 7
            ring.append(((r + wr_) * math.cos(a) * 0.84, y - 0.075 * up ** 3 * (1 if i < 4 else 0.4) + 0.05 * max(0, -math.sin(a)), dz + (r + wr_ + peak) * math.sin(a) * k))
        hood.append(ring)
    hd = C.loft('hood', hood, M[b])
    C.solidify(hd, 0.022)
    H.append(hd)
    H.append(C.tube('hoodcord', [hood[1][j] for j in range(0, N, 2)], radius=0.011, mat=M['gold'], res=2, bevel_res=2, closed=True))
    H += [at(o, (0, 0, 0), Matrix.Scale(1.08, 4)) for o in mask(M, (0, -0.105, -0.012))]
    P += [at(o, (0, -0.03, 2.955), RX(9)) for o in H]
    # the hood's cloth falling into the cloak
    fall = []
    for i in range(9):
        t = i / 8
        rx, ry, z, d = 0.232 + 0.125 * sm(t), 0.225 + 0.045 * sm(t), 2.80 - 0.23 * t, 0.013 * t
        fall.append([((rx + d * math.sin(a * 12)) * math.cos(a), 0.035 + (ry + d * math.sin(a * 12)) * math.sin(a), z + 0.03 * math.sin(a)) for a in [math.radians(-52 + 284 * k / 80) for k in range(81)]])
    fo = C.loft('fall', fall, M[b], closed=False)
    C.solidify(fo, 0.02)
    P.append(fo)
    return P


def brazier(M, loc, s=1.0):
    x, y, z = loc
    P = [turned(M, 'iron', [(0, 0), (0.42 * s, 0), (0.42 * s, 0.08 * s), (0.2 * s, 0.16 * s), (0.11 * s, 0.3 * s), (0.09 * s, 0.9 * s), (0.14 * s, 0.96 * s), (0.09 * s, 1.04 * s), (0.10 * s, 1.25 * s), (0.34 * s, 1.42 * s), (0.52 * s, 1.66 * s), (0.56 * s, 1.72 * s), (0.50 * s, 1.72 * s), (0.40 * s, 1.58 * s), (0, 1.55 * s)], (x, y, z), segs=24),
         turned(M, 'gold', [(0.555 * s, 1.68 * s), (0.60 * s, 1.72 * s), (0.555 * s, 1.76 * s), (0.49 * s, 1.74 * s)], (x, y, z), segs=24)]
    R = random.Random(int(x * 7 + y * 3))
    for k in range(26):
        a, r = R.random() * TAU, 0.42 * s * math.sqrt(R.random())
        P.append(at(C.softbox('coal', (0.15 * s, 0.13 * s, 0.11 * s), radius=0.035 * s, step=0.05 * s, mat=M['coals' if k % 3 else 'iron']), (x + r * math.cos(a), y + r * math.sin(a), z + 1.62 * s + 0.12 * s * R.random()), RZ(R.random() * 90)))
    return P


def crest(M, w):
    """A crowned shield in a laurel wreath, facing -Y, about w wide, centred at 0."""
    P, k = [], w / 2.0
    sh = [(-0.5, 0.55), (-0.25, 0.60), (0, 0.66), (0.25, 0.60), (0.5, 0.55), (0.52, 0.1), (0.42, -0.3), (0.22, -0.58), (0, -0.74), (-0.22, -0.58), (-0.42, -0.3), (-0.52, 0.1)]
    ring = lambda s, y: [(x * s * k, y * k, z * s * k) for x, z in sh]
    P.append(C.loft('shield', [ring(1.0, 0.02), ring(1.0, -0.13), ring(0.93, -0.17), ring(0.88, -0.12), ring(0.0, -0.18)], M['bronze'], smooth=False))
    P.append(letters('D', 0.95 * k, M['gold'], (0, -0.16 * k, 0.0), font=SERIF, depth=0.04 * k, bevel=0.012 * k))
    pts = [(-0.36, 0.72), (-0.44, 1.08), (-0.2, 0.90), (0, 1.18), (0.2, 0.90), (0.44, 1.08), (0.36, 0.72)]
    P.append(C.loft('crown', [[(x * k, y * k, z * k) for x, z in pts] for y in (0.02, -0.12)], M['gold'], cap_start=True, cap_end=True, smooth=False))
    for x, z in ((-0.44, 1.1), (0, 1.2), (0.44, 1.1)):
        P.append(turned(M, 'gold', [(0, -0.06 * k), (0.045 * k, -0.03 * k), (0.06 * k, 0), (0.045 * k, 0.03 * k), (0, 0.06 * k)], (x * k, -0.05 * k, z * k + 0.03 * k), segs=12))
    for s in (-1, 1):
        for i in range(13):
            a = math.radians(-82 + 128 * i / 12)
            c = Vector((s * 0.86 * k * math.cos(a), 0, 0.86 * k * math.sin(a) - 0.02 * k))
            for q in (-1, 1):
                rot = RY(-s * (math.degrees(a)) - s * q * 34 + (0 if s > 0 else 0))
                lf = C.loft('lf', [[(0, -0.02 * k, -0.02 * k)] * 6, [(0.055 * k * math.cos(t), (-0.03 + 0.025 * math.sin(t)) * k, 0.10 * k) for t in [TAU * j / 6 for j in range(6)]], [(0.035 * k * math.cos(t), (-0.045 + 0.018 * math.sin(t)) * k, 0.19 * k) for t in [TAU * j / 6 for j in range(6)]], [(0, -0.05 * k, 0.26 * k)] * 6], M['bronze'])
                P.append(at(lf, tuple(c), rot))
    return P


def lat_colossus():
    M = F.Lazy()
    P = []
    # ---- the round steps, then the black marble block with its mouldings
    prof = [(0, 0.0)]
    for i in range(6):
        r = 9.2 - 0.36 * i
        prof += [(r, 0.18 * i), (r, 0.18 * i + 0.155), (r - 0.025, 0.18 * (i + 1))]
    P.append(turned(M, 'granite', prof + [(0, 1.08)], segs=96))
    sq = lambda w, h, z, m='stone', bv=0.05: box(M, m, (w, w, h), (0, 0, z + h / 2), bv, 3, uv=2.2)
    P += [sq(10.6, 0.5, 1.06, bv=0.08), sq(10.2, 0.28, 1.56, bv=0.12), sq(9.5, 5.1, 1.84, bv=0.04), sq(10.0, 0.26, 6.90, bv=0.1), sq(10.5, 0.30, 7.14, bv=0.12), sq(11.0, 0.42, 7.42, bv=0.06)]
    for i in range(4):   # dentils under the cornice, a bronze band of laurel over the base
        for k in range(17):
            P.append(at(box(M, 'stone', (0.30, 0.22, 0.20), (0, 0, 0), 0.015, 1), (0, 0, 0), RZ(0)))
            P[-1] = at(at(P[-1], (-4.8 + 0.6 * k, -5.02, 7.04)), (0, 0, 0), RZ(90 * i))
        P.append(at(box(M, 'gold', (9.62, 0.10, 0.12), (0, -4.78, 2.02), 0.02, 2), (0, 0, 0), RZ(90 * i)))
        P.append(at(box(M, 'gold', (9.62, 0.10, 0.12), (0, -4.78, 6.74), 0.02, 2), (0, 0, 0), RZ(90 * i)))
        for s in (-1, 1):   # fluted corner strips
            for k in range(4):
                P.append(at(turned(M, 'stone', [(0.085, 0), (0.085, 4.4), (0, 4.44)], (s * (4.62 - 0.21 * k), -4.76, 2.16), segs=10), (0, 0, 0), RZ(90 * i)))
    fr = lambda i: RZ(90 * i)
    P.append(letters('DOOM', 1.95, M['gold'], (0, -4.76, 4.95), font=SERIF, depth=0.09, bevel=0.03, spacing=1.08))
    P.append(letters('MONARCH  OF  LATVERIA', 0.50, M['gold'], (0, -4.76, 3.25), font=SERIF, depth=0.045, bevel=0.012, spacing=1.05))
    P.append(box(M, 'gold', (5.4, 0.05, 0.05), (0, -4.77, 3.75), 0.01, 1))
    P.append(letters('WHAT  I  GUARD  STANDS', 0.36, M['gold'], (0, -4.76, 2.62), font=SERIF, depth=0.035, bevel=0.01, spacing=1.05))
    for i in (1, 2, 3):
        P += [at(at(o, (0, -4.74, 4.25)), (0, 0, 0), fr(i)) for o in crest(M, 3.5)]
    # ---- four fires on the steps, two gilt lions on guard at the front
    for i in range(4):
        a = math.radians(45 + 90 * i)
        P.append(turned(M, 'stone', [(0, 0), (0.62, 0), (0.62, 0.7), (0.7, 0.74), (0.7, 0.86), (0, 0.86)], (8.05 * math.cos(a), 8.05 * math.sin(a), 0.5), segs=8))
        P += brazier(M, (8.05 * math.cos(a), 8.05 * math.sin(a), 1.36), 0.95)
    for s in (-1, 1):
        P.append(box(M, 'stone', (1.35, 1.9, 1.3), (s * 3.35, -7.05, 1.2), 0.05, 2, uv=2))
        P += [at(o, (s * 3.35, -7.05, 1.85), Matrix.Scale(1.7, 4)) for o in lion(M, (0, 0, 0))]
    # ---- and him
    P.append(turned(M, 'bronze', [(0, 7.8), (5.35, 7.8), (5.4, 7.88), (5.4, 8.02), (5.3, 8.12), (0, 8.16)], segs=72))
    fig = [at(o, (0, 0, 8.12), Matrix.Scale(8.3, 4)) for o in doom_figure(M)]
    for o in fig:
        C.uv_box(o, 3.0)
    P += fig
    return P, 'Latveria: the Colossus of Doom', {'origin': (0, 0, 0)}, {}, {'dir': (0.42, -1.0, 0.02), 'zoom': 0.82}


# ------------------------------------------------------------------------------------------------ the city wall
def merlons(M, x0, x1, y, z, n, m='rubble', d=0.55, h=1.0):
    P, w = [], (x1 - x0) / n
    for k in range(n):
        c = x0 + (k + 0.5) * w
        P += [box(M, m, (w * 0.58, d, h), (c, y, z + h / 2), 0.03, 1, uv=2.0), box(M, 'dressed', (w * 0.58 + 0.12, d + 0.12, 0.1), (c, y, z + h + 0.04), 0.02, 1)]
    return P


def lat_wall():
    """Eight metres of town wall: rubble with a battered foot and gun loops outside (-Y), a roofed timber gallery on arches inside (+Y)."""
    M = F.Lazy()
    R = random.Random(41)
    W, H, T = 8.0, 6.6, 1.7
    x0, x1 = -W / 2, W / 2
    ops = [(-2.75, -2.55, 3.2, 4.5), (2.5, 2.7, 3.2, 4.5)] + [(c - 0.42, c + 0.42, H + 0.95, H + 1.85) for c in (-2.7, 0, 2.7)]
    P = [wall(M, 'rubble', x0, x1, 0, H + 2.6, ops, 0, 0.55, 2.6), mesh(M, 'rubble', [[(x0, -0.75, 0), (x1, -0.75, 0), (x1, 0.0, 2.2), (x0, 0.0, 2.2)]], 2.6), box(M, 'dressed', (W, 0.16, 0.16), (0, -0.03, 2.22), 0.03, 2), box(M, 'dressed', (W, 0.2, 0.18), (0, -0.06, H + 0.1), 0.03, 2)]
    for o in ops[:2]:
        P += [box(M, 'dressed', (0.62, 0.14, 0.2), ((o[0] + o[1]) / 2, -0.03, o[2] - 0.08), 0.02, 1), box(M, 'dressed', (0.62, 0.14, 0.2), ((o[0] + o[1]) / 2, -0.03, o[3] + 0.08), 0.02, 1), mesh(M, 'black', [[(o[0], 0.5, o[2]), (o[1], 0.5, o[2]), (o[1], 0.5, o[3]), (o[0], 0.5, o[3])]], 1)]
    for o in ops[2:]:
        c = (o[0] + o[1]) / 2
        P += [box(M, 'dressed', (1.05, 0.2, 0.12), (c, -0.05, o[2] - 0.05), 0.02, 1), box(M, 'dressed', (1.05, 0.2, 0.18), (c, -0.05, o[3] + 0.08), 0.02, 1)]
    # inside: blind arches carrying the walk
    ib = [(-3.55, -0.45, 0, 3.4, 'round'), (0.45, 3.55, 0, 3.4, 'round')]
    L_ = [wall(M, 'rubble', x0, x1, 0, H, ib, 0, 0.7, 2.6)] + [archivolt(M, 'dressed', (a + b) / 2, b - a, z, 'round', 0, 0.28, 0.06, jamb=0) for a, b, _, z, _ in ib]
    L_.append(mesh(M, 'rubble', [[(x0, 0.7, 0), (x1, 0.7, 0), (x1, 0.7, H - 1), (x0, 0.7, H - 1)]], 2.6))
    P += [at(o, (0, T, 0), RZ(180)) for o in L_]
    # the gallery: plank floor on brackets, posts with braces, a rail, a tiled roof leaning on the parapet
    y1 = T + 0.75
    for k in range(18):
        P.append(box(M, 'plank', (W / 18 - 0.02, y1 - 0.4, 0.07), (x0 + (k + 0.5) * W / 18, (0.5 + y1) / 2, H + 0.05), 0.01, 1))
    P.append(box(M, 'oak', (W, 0.2, 0.22), (0, y1 - 0.1, H - 0.08), 0.02, 1))
    for k in range(4):
        x = x0 + 1 + 2 * k
        P += [box(M, 'oak', (0.2, 0.2, 2.35), (x, y1 - 0.12, H + 1.2), 0.02, 1), box(M, 'oak', (0.18, 1.0, 0.2), (x, T + 0.3, H - 0.18), 0.02, 1), C.tube('knee', [(x, T + 0.02, H - 1.1), (x, T + 0.3, H - 0.75), (x, y1 - 0.15, H - 0.25)], radius=0.075, mat=M['oak'], res=4, bevel_res=1)]
        for s in (-1, 1):
            P.append(at(box(M, 'oak', (0.12, 0.12, 0.85), (0, 0, 0), 0.015, 1), (x + s * 0.32, y1 - 0.12, H + 2.05), RY(s * 45)))
    for z in (0.5, 1.02):
        P.append(box(M, 'oak', (W, 0.09, 0.11), (0, y1 - 0.12, H + z), 0.015, 1))
    P.append(box(M, 'oak', (W, 0.2, 0.2), (0, y1 - 0.12, H + 2.42), 0.02, 1))
    zr, ze = H + 3.75, H + 2.3
    P += [roof_side(M, 'tile', (x1, y1 + 0.45, ze), (x0, y1 + 0.45, ze), (x0, 0.35, zr), (x1, 0.35, zr), tooth=0.05), roof_side(M, 'tile', (x0, -0.45, H + 2.75), (x1, -0.45, H + 2.75), (x1, 0.35, zr), (x0, 0.35, zr), tooth=0.05)]
    P += ridge(M, 'tile', (x0, 0.35, zr + 0.03), (x1, 0.35, zr + 0.03))
    P.append(mesh(M, 'oak', [[(x0, y1 + 0.45, ze - 0.02), (x1, y1 + 0.45, ze - 0.02), (x1, 0.35, zr - 0.03), (x0, 0.35, zr - 0.03)], [(x1, -0.45, H + 2.73), (x0, -0.45, H + 2.73), (x0, 0.35, zr - 0.03), (x1, 0.35, zr - 0.03)]], 1.0))
    return P, 'Latveria: city wall, one bay', {'origin': (0, 0, 0)}, {}, {'dir': (0.5, 1.0, 0.25), 'zoom': 0.8}


def cone(M, m, r0, r1, z0, z1, n=16, courses=22, flare=0.5):
    """A round tower's roof laid in stepped courses, flared at the eave."""
    prof = []
    for i in range(courses + 1):
        t = i / courses
        r = r1 + (r0 - r1) * (1 - t) + flare * (1 - t) ** 5
        z = z0 + (z1 - z0) * t
        prof += [(r + 0.05, z), (r + 0.035, z + 0.02)] if i < courses else [(max(r, 0.02), z)]
    return turned(M, m, prof, segs=n * 3)


def lat_walltower():
    """A round wall tower: battered rubble drum, a jettied fighting gallery on stone corbels, a steep tiled cone with a gilt vane."""
    M = F.Lazy()
    P = [turned(M, 'rubble', [(4.7, 0), (4.15, 2.6), (4.0, 3.0), (4.0, 11.2)], segs=40), turned(M, 'dressed', [(4.0, 2.86), (4.22, 2.9), (4.22, 3.08), (4.0, 3.14)], segs=40), turned(M, 'dressed', [(4.0, 7.2), (4.12, 7.24), (4.12, 7.4), (4.0, 7.44)], segs=40)]
    C.uv_cyl(P[0], 3.0)
    for k in range(20):
        a = 360 * k / 20
        P.append(at(C.loft('corb', [[(x, y, z) for y, z in ((0.1, -1.2), (-0.12, -1.1), (-0.32, -0.7), (-0.42, -0.6), (-0.62, -0.2), (-0.72, 0), (0.1, 0))] for x in (-0.17, 0.17)], M['dressed'], cap_start=True, cap_end=True, smooth=False), (0, -4.0, 11.2), None))
        P[-1] = at(P[-1], (0, 0, 0), RZ(a))
    P.append(turned(M, 'rubble', [(4.0, 11.15), (4.72, 11.2), (4.72, 11.5), (4.62, 11.55), (4.62, 14.2)], segs=40))
    C.uv_cyl(P[-1], 3.0)
    P.append(turned(M, 'dressed', [(4.62, 14.1), (4.78, 14.14), (4.78, 14.3), (4.6, 14.34)], segs=40))
    for k in range(10):
        a = 36 * k + 18
        w = [box(M, 'black', (0.62, 0.1, 0.95), (0, -4.60, 12.95), 0.01, 1), box(M, 'dressed', (0.95, 0.2, 0.14), (0, -4.62, 12.4), 0.02, 1), box(M, 'dressed', (0.95, 0.2, 0.18), (0, -4.62, 13.5), 0.02, 1), box(M, 'dressed', (0.16, 0.16, 1.0), (-0.38, -4.62, 12.95), 0.02, 1), box(M, 'dressed', (0.16, 0.16, 1.0), (0.38, -4.62, 12.95), 0.02, 1)]
        P += [at(o, (0, 0, 0), RZ(a)) for o in w]
    for k, z in ((0, 5.0), (3, 5.6), (6, 4.6), (9, 5.3), (1, 9.0), (4, 9.4), (7, 8.8), (10, 9.2)):
        w = [box(M, 'black', (0.2, 0.1, 1.3), (0, -3.98, z), 0.005, 1), box(M, 'dressed', (0.6, 0.18, 0.2), (0, -4.0, z - 0.75), 0.02, 1), box(M, 'dressed', (0.6, 0.18, 0.2), (0, -4.0, z + 0.75), 0.02, 1)]
        P += [at(o, (0, 0, 0), RZ(30 * k + 10)) for o in w]
    P.append(cone(M, 'tile', 5.0, 0.0, 14.2, 23.4))
    C.uv_cyl(P[-1], 2.4)
    P.append(turned(M, 'oak', [(4.6, 14.22), (5.5, 14.12), (5.5, 14.2)], segs=40))
    P += [turned(M, 'gold', [(0, 23.2), (0.16, 23.3), (0.24, 23.55), (0.16, 23.8), (0.04, 23.9), (0.03, 25.4), (0, 25.4)], segs=14), C.loft('vane', [[(x, y, z) for x, z in ((0, 24.5), (1.1, 24.6), (0.85, 24.85), (1.1, 25.15), (0, 25.1))] for y in (-0.02, 0.02)], M['gold'], cap_start=True, cap_end=True, smooth=False)]
    return P, 'Latveria: round wall tower', {'origin': (0, 0, 0)}, {}, {'dir': (0.6, -1.0, 0.12), 'zoom': 0.9}


def lat_gate():
    """A city gate: a square tower with a great arch through it, a portcullis drawn up, his crest and a gilt clock, half-timbered top, steep roof."""
    M = F.Lazy()
    R = random.Random(43)
    W, D, H = 11.0, 8.0, 15.0
    x0, x1 = -W / 2, W / 2
    arch = (-3.3, 3.3, 0, 3.6, 'gothic')
    P = []
    for face in (0, 1):
        ops = [arch] + [(c - 0.45, c + 0.45, z, z + 1.5) for z in (11.6,) for c in (-3.4, 3.4)] + [(-4.35, -4.15, 5.2, 6.6), (4.15, 4.35, 5.2, 6.6)]
        L_ = [wall(M, 'rubble', x0, x1, 0, H, ops, 0, 0.9, 2.6), archivolt(M, 'dressed', 0, 6.6, 3.6, 'gothic', 0, 0.5, 0.16, n=28, jamb=0)]
        for o in ops[1:3]:
            L_ += window(M, *o, y=0, t=0.4, bars=(1, 2), surround='dressed', R=R)
        for o in ops[3:]:
            L_ += [mesh(M, 'black', [[(o[0], 0.6, o[2]), (o[1], 0.6, o[2]), (o[1], 0.6, o[3]), (o[0], 0.6, o[3])]], 1), box(M, 'dressed', (0.6, 0.18, 0.22), ((o[0] + o[1]) / 2, -0.04, o[2] - 0.1), 0.02, 1), box(M, 'dressed', (0.6, 0.18, 0.22), ((o[0] + o[1]) / 2, -0.04, o[3] + 0.1), 0.02, 1)]
        for z in (10.75, H - 0.1):
            L_.append(box(M, 'dressed', (W + 0.3, 0.3, 0.26), (0, -0.05, z), 0.04, 2))
        for s in (-1, 1):   # quoins
            for k in range(20):
                w = 0.95 if k % 2 else 0.6
                L_.append(box(M, 'dressed', (w, 0.16, 0.66), (s * (W / 2 - w / 2 + 0.05), -0.03, 0.45 + 0.75 * k), 0.03, 1))
        if face == 0:   # outside: the clock over the crest
            L_ += [at(o, (0, -0.06, 10.05)) for o in []] + [at(o, (0, -0.05, 9.75)) for o in crest(M, 0.01)[:0]]
            L_ += [turned(M, 'dressed', [(1.75, 0), (1.75, 0.22), (1.55, 0.26), (1.5, 0.12)], (0, 0, 12.9), RX(90), 48), turned(M, 'green', [(1.52, 0.10), (0, 0.10)], (0, 0, 12.9), RX(90), 48)]
            for k in range(12):
                a = TAU * k / 12
                L_.append(at(box(M, 'gold', (0.11, 0.05, 0.34 if k % 3 else 0.46), (0, 0, 0), 0.01, 1), (1.2 * math.sin(a), -0.13, 12.9 + 1.2 * math.cos(a)), RY(math.degrees(a))))
            for a, l, w in ((-55, 0.75, 0.13), (48, 1.05, 0.09)):
                r = math.radians(a)
                L_.append(at(box(M, 'gold', (w, 0.04, l), (0, 0, 0), 0.01, 1), (l / 2 * math.sin(r), -0.17, 12.9 + l / 2 * math.cos(r)), RY(a)))
            L_.append(turned(M, 'gold', [(1.5, 0.2), (1.6, 0.27), (1.7, 0.2)], (0, 0, 12.9), RX(90), 48))
        else:
            L_ += [at(o, (0, -0.02, 12.6)) for o in crest(M, 2.0)]
        L_ += bracket_lantern(M, -4.4, 0, 4.2, 0.8) + bracket_lantern(M, 4.4, 0, 4.2, 0.8)
        P += [at(o, (0, 0, 0)) if face == 0 else at(o, (0, D, 0), RZ(180)) for o in L_]
    # the crest hangs over the outer arch on its own stone
    P += [at(o, (0, -0.14, 9.62), Matrix.Scale(0.62, 4)) for o in crest(M, 2.0)][:0]
    P.append(shell(M, 'rubble', x0, x1, 0, D, 0, H, 2.6))
    # the passage: side walls and a pointed vault
    n = 22
    V = [(-3.3, 0)] + [(6.6 / 2 * s, 3.6 + L.arch_h(s, 6.6, 'gothic')) for s in [-1 + 2 * k / n for k in range(n + 1)]] + [(3.3, 0)]
    P.append(mesh(M, 'rubble', [[(a[0], 0.85, a[1]), (a[0], D - 0.85, a[1]), (b[0], D - 0.85, b[1]), (b[0], 0.85, b[1])] for a, b in zip(V, V[1:])], 2.4))
    for y in (2.4, 4.0, 5.6):   # ribs
        P.append(archivolt(M, 'dressed', 0, 6.3, 3.6, 'gothic', y, 0.2, 0.3, n=22, jamb=0))
    top = 3.6 + L.rise(6.6, 'gothic')
    for k in range(9):   # the portcullis, drawn up
        x = -2.8 + 0.7 * k
        z1 = 3.6 + L.arch_h(x / 3.3, 6.6, 'gothic')
        P += [box(M, 'iron', (0.13, 0.13, max(0.2, z1 - 5.9)), (x, 1.35, (z1 + 5.9) / 2), 0.02, 1)] if z1 > 6.0 else []
        if z1 > 6.0:
            P.append(turned(M, 'iron', [(0, -0.4), (0.075, 0), (0, 0.02)], (x, 1.35, 5.9), segs=6))
    for z in (6.2, 6.9, 7.6, 8.3):
        w = max((abs(s) for s in [k / 60 for k in range(60)] if 3.6 + L.arch_h(s, 6.6, 'gothic') > z), default=0) * 3.3
        if w > 0.3:
            P.append(box(M, 'iron', (2 * w, 0.1, 0.12), (0, 1.35, z), 0.015, 1))
    for s in (-1, 1):   # oak leaves folded back against the walls
        P.append(box(M, 'plank', (0.14, 2.9, 4.6), (s * 3.1, 2.9 + 3.0, 2.35), 0.02, 1))
        for z in (0.8, 2.3, 3.9):
            P.append(box(M, 'iron', (0.05, 2.7, 0.13), (s * 3.01, 5.9, z), 0.01, 1))
    # the timber storey and the roof with its lantern
    z, h, ov = H, 2.9, 0.55
    for face in range(4):
        w, dp = (W, D) if face % 2 == 0 else (D, W)
        L_ = jetty(M, -w / 2, w / 2, 0, z + 0.02, ov, 9 if face % 2 == 0 else 7)
        ops = [(c - 0.5, c + 0.5, z + 1.0, z + 2.2) for c in ((-3.6, 0, 3.6) if face % 2 == 0 else (-2.1, 2.1))]
        L_.append(wall(M, 'lime', -w / 2 - ov, w / 2 + ov, z, z + h, ops, -ov, 0.22, 1.8))
        for o in ops:
            L_ += window(M, *o, y=-ov, t=0.2, bars=(1, 2), sill='oak', shutters='green', R=R)
        e = w / 2 + ov
        ps = [-e + 0.12, e - 0.12] + ([-2.0, -1.4, 1.4, 2.0] if face % 2 == 0 else [-0.45, 0.45])
        L_ += framing(M, -e, e, z, z + h, -ov, ps, [(-2.0 if face % 2 == 0 else -0.4, -1.4 if face % 2 == 0 else 0.4)], [(-e, e, z + 0.9)], R=R)
        off = {0: (0, 0, 0), 1: (W / 2, D / 2, 0), 2: (0, D, 0), 3: (-W / 2, D / 2, 0)}[face]
        P += [at(o, off, RZ(90 * face)) for o in L_]
    P.append(mesh(M, 'oak', [[(x0 - ov, -ov, z), (x0 - ov, D + ov, z), (x1 + ov, D + ov, z), (x1 + ov, -ov, z)]], 1.0))
    ze, zr, e = z + h, z + h + 7.6, 0.5
    a, b_, c, d = (x0 - ov - e, -ov - e, ze - 0.3), (x1 + ov + e, -ov - e, ze - 0.3), (x1 + ov + e, D + ov + e, ze - 0.3), (x0 - ov - e, D + ov + e, ze - 0.3)
    p, q = (-1.8, D / 2, zr), (1.8, D / 2, zr)
    P += [roof_side(M, 'tile', a, b_, q, p, tooth=0.05), roof_side(M, 'tile', c, d, p, q, tooth=0.05), roof_side(M, 'tile', b_, c, (1.8, D / 2 + 0.01, zr), (1.8, D / 2 - 0.01, zr)), roof_side(M, 'tile', d, a, (-1.8, D / 2 - 0.01, zr), (-1.8, D / 2 + 0.01, zr))]
    for u, v in ((a, p), (b_, q), (c, q), (d, p), (p, q)):
        P += ridge(M, 'tile', u, v)
    P.append(mesh(M, 'oak', [[a, d, c, b_]], 1.0))
    for s in (-1, 1):
        P.append(turned(M, 'gold', [(0.0, 0), (0.12, 0.05), (0.2, 0.3), (0.1, 0.55), (0.035, 0.62), (0.03, 1.9), (0, 1.95)], (s * 1.8, D / 2, zr), segs=14))
        P.append(C.loft('flag', [[(s * 1.8 + x, D / 2 + y, zr + zz) for x, zz in ((0, 1.2), (0.95, 1.28), (0.72, 1.5), (0.95, 1.75), (0, 1.7))] for y in (-0.02, 0.02)], M['gold'], cap_start=True, cap_end=True, smooth=False))
    # his banners either side of the arch, outside
    for s in (-1, 1):
        P += [box(M, 'canvas_g', (1.3, 0.05, 4.4), (s * 4.35, -0.42, 8.1), 0.015, 1, uv=1.4), box(M, 'gold', (1.3, 0.07, 0.18), (s * 4.35, -0.42, 5.98), 0.01, 1), letters('D', 1.0, M['gold'], (s * 4.35, -0.46, 8.5), font=SERIF, depth=0.012, bevel=0.004), pipe(M, 'iron', [(s * 4.35 - 0.8, -0.42, 10.34), (s * 4.35 + 0.8, -0.42, 10.34)], 0.045)]
    return P, 'Latveria: city gate', {'origin': (0, 0, 0)}, {}, {'dir': (0.5, -1.0, 0.1), 'zoom': 0.82}


def lat_bridge():
    """The king's bridge: three segmental arches of dressed stone, cutwaters, a cobbled hump, parapets and four saints' lanterns. Origin: the middle, at bank level; it runs along Y."""
    M = F.Lazy()
    half, hw = 18.0, 4.6
    deck = lambda y: 0.02 + 1.25 * sm(1 - abs(y) / half)
    ar = [(-12.4, -4.6), (-3.9, 3.9), (4.6, 12.4)]
    spring = -1.9
    P = []

    def under(y):
        for a, b in ar:
            if a < y < b:
                s = (y - (a + b) / 2) / ((b - a) / 2)
                r = (deck((a + b) / 2) - 0.62) - spring
                return spring + r * math.sqrt(max(0, 1 - s * s)) ** 0.9
        return -3.2
    ys = sorted({-half, half, *[-half + 0.45 * k for k in range(81)], *[v for a, b in ar for v in (a, b, a + 1e-3, b - 1e-3, a + 0.12, b - 0.12)]})
    for s in (-1, 1):
        q = [[(s * hw, a, under(a + 1e-5)), (s * hw, b, under(b - 1e-5)), (s * hw, b, deck(b)), (s * hw, a, deck(a))][::s] for a, b in zip(ys, ys[1:])]
        P.append(mesh(M, 'rubble', q, 2.4))
        for a, b in ar:   # voussoirs
            for k in range(23):
                t = (k + 0.5) / 23
                y = a + (b - a) * t
                e = 0.02
                z = under(y)
                dz = (under(min(b - 0.01, y + e)) - under(max(a + 0.01, y - e))) / (2 * e)
                P.append(at(box(M, 'dressed', (0.18, (b - a) / 23 * math.sqrt(1 + min(dz * dz, 9)) * 0.96, 0.5), (0, 0, 0), 0.025, 1), (s * (hw + 0.02), y, z + 0.24), RX(math.degrees(math.atan(dz)))))
        for y in (-4.25, 4.25):   # cutwaters with sloped caps
            P.append(C.loft('cut', [[(s * hw, y - 0.95, z), (s * (hw + 1.5 * f), y, z), (s * hw, y + 0.95, z)] for z, f in ((-3.2, 1), (-0.5, 1), (0.25, 0.05))], M['dressed'], cap_end=True, smooth=False, closed=True))
        for z, w, h, m in ((0.09, 0.62, 0.2, 'dressed'), (0.58, 0.42, 0.8, 'rubble'), (1.04, 0.58, 0.16, 'dressed')):
            n = 24
            for k in range(n):
                y0, y1 = -half + 2 * half * k / n, -half + 2 * half * (k + 1) / n
                za, zb = deck(y0) + z - h / 2, deck(y1) + z - h / 2
                X = (s * (hw - 0.05) - w / 2, s * (hw - 0.05) + w / 2)
                P.append(C.loft('par', [[(X[0], y, zz), (X[1], y, zz), (X[1], y, zz + h), (X[0], y, zz + h)] for y, zz in ((y0, za), (y1, zb))], M[m], cap_start=k == 0, cap_end=k == n - 1, smooth=False))
                C.uv_box(P[-1], 1.8)
        for y in (-half + 0.2, -4.25, 4.25, half - 0.2):
            zz = deck(y)
            P += [box(M, 'dressed', (0.95, 0.95, 1.5), (s * (hw - 0.05), y, zz + 0.65), 0.04, 2), box(M, 'dressed', (1.12, 1.12, 0.16), (s * (hw - 0.05), y, zz + 1.45), 0.04, 2)]
            P += [turned(M, 'iron', [(0, 0), (0.16, 0), (0.16, 0.06), (0.06, 0.14), (0.045, 1.5), (0.08, 1.55), (0.03, 1.62)], (s * (hw - 0.05), y, zz + 1.52), segs=12)] + L.lamp_head(M, (s * (hw - 0.05), y, zz + 3.14), 1.15)
    # soffits, piers, the deck
    P.append(mesh(M, 'dressed', [[(-hw, a, under(a + 1e-5)), (hw, a, under(a + 1e-5)), (hw, b, under(b - 1e-5)), (-hw, b, under(b - 1e-5))] for a, b in zip(ys, ys[1:])], 2.0))
    P.append(mesh(M, 'cobble', [[(-hw + 0.1, a, deck(a)), (hw - 0.1, a, deck(a)), (hw - 0.1, b, deck(b)), (-hw + 0.1, b, deck(b))] for a, b in zip([-half + k for k in range(36)], [-half + k + 1 for k in range(36)])], 3.0))
    return P, 'Latveria: the stone bridge', {'origin': (0, 0, 0)}, {}, {'dir': (1.0, -0.75, 0.22), 'zoom': 0.8}


F.Lazy.MAKE['cobble'] = lambda: L.surf('lat_cobble', 'cobbles', rough=0.9)
BUILDERS = {k: v for k, v in globals().items() if k.startswith('lat_') and callable(v)}
if __name__ == '__main__':
    C.run(BUILDERS)
