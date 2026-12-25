"""Inside Afterglow, the nightclub downtown (src/glowIn.js furnishes it; owner, 2026-12-25: "take out the dance floor and put it in the regular club";
"look up real examples of thes places … dont just guess"). What real big clubs have (photos of Marquee Singapore, Rebel Toronto, Avry, Yojimbo):
a black room whose light IS the architecture, round booths on lit steps, stone bottle tables, one huge ring of light sticks over the floor, an
arched screen behind the DJ, a mirrored tunnel to come in by. Our own design: everything is a sunset, amber into rose into violet.
Fronts face -Y; metres; origin on the floor in the middle (hanging pieces: their lowest point).
    .tools/blender.sh -b -t 3 --python tools/interiors/glow_in.py -- all | ag_nest ag_halo ...
"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import night_in as N
from night_in import (C, D, Lz, rb, turned, pipe, at, flat, glow, RX, RY, RZ, TAU, softbox, pbr, ring, ball, cylx, plan_prism, bottle, glass, T, SCRIPT, DECO, GL, ME, LE, VL)

D.MAKE.update({
    'stone': lambda: pbr('ag_stone', asset='Marble016', tint=(0.10, 0.075, 0.07), mix=0.35, rough=0.16, normal=0.2, size=1024),
    'hide': LE('ag_hide', (0.23, 0.032, 0.040), 0.40), 'plumv': VL('ag_plum', (0.05, 0.012, 0.07)), 'rust': VL('ag_rust', (0.20, 0.045, 0.02)),
    'fil': ME('ag_bronze', (0.42, 0.24, 0.13), 0.24), 'smoke': lambda: flat('ag_smoke', (0.02, 0.018, 0.024), 0.05, alpha=0.55),
    's1': GL('ag_amber', (1.0, 0.66, 0.26), (1.0, 0.46, 0.09), 2.6), 's2': GL('ag_coral', (1.0, 0.42, 0.30), (1.0, 0.20, 0.10), 2.6),
    's3': GL('ag_rose', (1.0, 0.34, 0.60), (1.0, 0.09, 0.38), 2.6), 's4': GL('ag_violet', (0.66, 0.36, 1.0), (0.42, 0.10, 1.0), 2.6),
    's5': GL('ag_night', (0.30, 0.34, 1.0), (0.09, 0.12, 1.0), 2.4),
    'soft': GL('ag_soft', (0.55, 0.30, 0.14), (0.9, 0.42, 0.14), 0.55), 'seam': GL('ag_seam', (0.75, 0.24, 0.46), (0.9, 0.12, 0.42), 1.1),
})
SUN = ('s1', 's2', 's3', 's4', 's5')
A = lambda d: math.radians(d)


def arc_sofa(M, m, R, a0, a1, n, back=0.86, seat=0.44, z=0.0, deep=0.58):
    """a curved bench seen from its middle: upright channels, a rolled top, split seat cushions, a dark shell behind it with bronze ribs"""
    P, w = [], TAU * R * (a1 - a0) / 360
    for k in range(n):
        a = a0 + (a1 - a0) * (k + 0.5) / n
        x, y = math.cos(A(a)), math.sin(A(a))
        P.append(at(softbox('bk', (w / n * 0.98, 0.17, back - seat + 0.10), 0.05, 0.045, M[m]), (x * R, y * R, z + seat - 0.06 + (back - seat + 0.10) / 2), RZ(a + 90) @ RX(6)))
        P.append(at(rb(M, 'lac', (w / n * 1.09, 0.035, back - 0.03), (0, 0, 0), 0.004), (x * (R + 0.125), y * (R + 0.125), z + (back - 0.03) / 2), RZ(a + 90)))
        if k % 2 == 0:
            P.append(at(rb(M, 'fil', (0.03, 0.02, back - 0.06), (0, 0, 0), 0.004), (x * (R + 0.15), y * (R + 0.15), z + (back - 0.06) / 2), RZ(a + 90)))
    q = max(3, round(w / 0.75))
    for k in range(q):
        a, rr = a0 + (a1 - a0) * (k + 0.5) / q, R - 0.08 - deep / 2
        x, y = math.cos(A(a)), math.sin(A(a))
        L = TAU * rr * (a1 - a0) / 360 / q
        P.append(at(softbox('st', (L * 1.02, deep, 0.18), 0.06, 0.05, M[m], deform=C.cushion_deform(0.015, 0.01, 0.004)), (x * rr, y * rr, z + seat - 0.08), RZ(a + 90)))
        P.append(at(rb(M, 'blk', (L * 1.0, deep - 0.10, seat - 0.16), (0, 0, 0), 0.004), (x * (rr + 0.03), y * (rr + 0.03), z + (seat - 0.16) / 2), RZ(a + 90)))
    top = [(math.cos(A(a0 + (a1 - a0) * k / 40)) * (R + 0.06), math.sin(A(a0 + (a1 - a0) * k / 40)) * (R + 0.06), z + back + 0.01) for k in range(41)]
    P.append(pipe(M, 'fil', top, 0.022))
    P.append(pipe(M, 's2', [(x * (R - deep + 0.02) / (R + 0.06), y * (R - deep + 0.02) / (R + 0.06), z + 0.05) for x, y, _ in top], 0.012))
    return P


def service(M, x, y, z, seed=1):
    """a table set for a bottle: a steel bucket of ice and two bottles, a second bucket, tumblers, a candle"""
    R = random.Random(seed)
    P = [turned(M, 'chr', [(0, 0.01), (0.10, 0.01), (0.135, 0.2), (0.15, 0.215), (0.14, 0.222), (0.125, 0.2), (0.095, 0.03), (0, 0.03)], (x, y, z), None, 32)]
    for a, b in ((-0.05, 'b2'), (0.05, 'b5')):
        P += [at(o, (x + a, y, z + 0.05), RY(a * 170)) for o in bottle(M, b, 0, 0, 0, 0.34, 0.042, 'gold')]
    P += [at(rb(M, 'gls2', (0.032, 0.032, 0.032), (0, 0, 0), 0.005), (x + 0.09 * math.cos(k * 2.4) * R.random(), y + 0.09 * math.sin(k * 2.4), z + 0.205), RZ(k * 37)) for k in range(14)]
    P += [glass(M, x + 0.34 * math.cos(a), y + 0.30 * math.sin(a), z, 1.15) for a in (0.4, 1.2, 2.4, 3.5, 4.3, 5.4)]
    P += [turned(M, 'smoke', [(0.03, 0), (0.035, 0.09), (0.03, 0.09), (0.026, 0.01)], (x - 0.26, y - 0.02, z), None, 18), turned(M, 's1', [(0, 0.05), (0.008, 0.035), (0.005, 0.02), (0, 0.02)], (x - 0.26, y - 0.02, z), None, 8)]
    return P


def stone_cube(M, w, d, h, loc):
    x, y, z = loc
    return [rb(M, 'lac', (w - 0.08, d - 0.08, h - 0.07), (x, y, z + (h - 0.07) / 2 + 0.02), 0.006), rb(M, 's2', (w - 0.06, d - 0.06, 0.012), (x, y, z + 0.022), 0.0), rb(M, 'stone', (w, d, 0.055), (x, y, z + h - 0.028), 0.01),
            rb(M, 'fil', (w - 0.05, d - 0.05, 0.014), (x, y, z + h - 0.064), 0.002)] + [rb(M, 'fil', (0.016, 0.012, h - 0.12), (x + s * (w / 2 - 0.045), y + t * (d / 2 - 0.045), z + h / 2 - 0.03), 0.003) for s in (-1, 1) for t in (-1, 1)]


def b_nest():
    """a round booth raised on two steps with light under each edge, its stone table set"""
    M, P = Lz(), []
    for r, z0, z1 in ((2.02, 0.0, 0.16), (1.72, 0.16, 0.32)):
        P += [turned(M, 'lac', [(0, z1), (r - 0.02, z1), (r, z1 - 0.014), (r, z1 - 0.045), (r - 0.06, z1 - 0.05), (r - 0.06, z0), (0, z0)], (0, 0, 0), None, 96), ring(M, 's1' if z0 == 0 else 's2', r - 0.035, 0.012, (0, 0, z1 - 0.062), n=96), ring(M, 'fil', r - 0.004, 0.007, (0, 0, z1 - 0.004), n=96)]
    P += arc_sofa(M, 'hide', 1.46, -28, 208, 30, back=0.98, z=0.32)
    P += [turned(M, 'fil', [(0, 0), (0.26, 0), (0.27, 0.012), (0.10, 0.05), (0.07, 0.10), (0.07, 0.56), (0.22, 0.63), (0, 0.64)], (0, -0.05, 0.32), None, 40), turned(M, 'stone', [(0, 0.69), (0.50, 0.69), (0.52, 0.678), (0.52, 0.64), (0, 0.64)], (0, -0.05, 0.32), None, 64), ring(M, 'fil', 0.522, 0.006, (0, -0.05, 0.98), n=64)]
    return P + service(M, 0, -0.05, 1.01, 4), 'a round booth', {}


def b_long():
    """a long bench against a wall or a rail, two stone cubes before it"""
    M, P, L = Lz(), [], 4.4
    n = 24
    for k in range(n):
        P.append(at(softbox('bk', (L / n * 0.97, 0.17, 0.52), 0.05, 0.045, M['plumv']), (-L / 2 + (k + 0.5) * L / n, 0.72, 0.64), RX(6)))
    P += [rb(M, 'lac', (L + 0.06, 0.05, 0.92), (0, 0.835, 0.46), 0.006), rb(M, 'fil', (L + 0.08, 0.07, 0.025), (0, 0.815, 0.93), 0.006), rb(M, 'blk', (L - 0.05, 0.5, 0.27), (0, 0.42, 0.135), 0.006), rb(M, 's3', (L - 0.1, 0.012, 0.012), (0, 0.155, 0.035), 0.0)]
    P += [softbox('st', (L / 5 * 1.0, 0.62, 0.18), 0.06, 0.05, M['plumv'], loc=(-L / 2 + (k + 0.5) * L / 5, 0.40, 0.36), deform=C.cushion_deform(0.015, 0.01, 0.004)) for k in range(5)]
    for s in (-1, 1):
        P += stone_cube(M, 0.9, 0.62, 0.62, (s * 1.05, -0.42, 0)) + service(M, s * 1.05, -0.42, 0.62, 7 + s)
    return P, 'a bottle table', {}


def ell(a, b, k, n):
    return a * math.cos(TAU * k / n), b * math.sin(TAU * k / n)


FA, FB = 4.7, 3.7


def b_floor():
    """the dance floor: an oval of black glass cut like a sun, light in the joints, a bronze edge"""
    M, P = Lz(), []
    P += [plan_prism(M, 'seam', [ell(FA - 0.05, FB - 0.05, k, 120) for k in range(120)], 0.0, 0.010)]
    f = [0.0, 0.16, 0.34, 0.52, 0.70, 0.86, 0.985]
    cnt = [1, 8, 14, 20, 26, 32]
    g = 0.011
    for i in range(6):
        c = cnt[i]
        for k in range(c):
            t0, t1 = k / c + 0.5 * (i % 2) / c, (k + 1) / c + 0.5 * (i % 2) / c
            m = max(2, 40 // c)
            if i == 0:
                pts = [((FA * f[1] - g) * math.cos(TAU * j / 40), (FB * f[1] - g) * math.sin(TAU * j / 40)) for j in range(40)]
            else:
                w = g / (FA * f[i] * TAU + 1e-6) * 1.2
                w1 = g / (FA * f[i + 1] * TAU) * 1.2
                pts = [((FA * f[i + 1] - g) * math.cos(TAU * (t0 + w1 + (t1 - t0 - 2 * w1) * j / m)), (FB * f[i + 1] - g) * math.sin(TAU * (t0 + w1 + (t1 - t0 - 2 * w1) * j / m))) for j in range(m + 1)]
                pts += [((FA * f[i] + g) * math.cos(TAU * (t1 - w - (t1 - t0 - 2 * w) * j / m)), (FB * f[i] + g) * math.sin(TAU * (t1 - w - (t1 - t0 - 2 * w) * j / m))) for j in range(m + 1)]
            P.append(plan_prism(M, 'lac', pts, 0.004, 0.018))
    P.append(pipe(M, 'fil', [(*ell(FA + 0.02, FB + 0.02, k, 120), 0.010) for k in range(121)], 0.022))
    P.append(pipe(M, 's1', [(*ell(FA + 0.10, FB + 0.10, k, 120), 0.004) for k in range(121)], 0.012))
    return P, 'the dance floor', {}


def b_halo():
    """over it: three rings of black truss, a sun in the middle and a hundred and twenty sticks of light running out from it"""
    M, P = Lz(), []
    R3 = ((4.1, 1.55, 72), (2.75, 0.95, 48), (1.45, 0.38, 28))
    for r, z, n in R3:
        for dr, dz in ((-0.13, -0.13), (0.13, -0.13), (-0.13, 0.13), (0.13, 0.13)):
            P.append(ring(M, 'blkm', r + dr, 0.022, (0, 0, z + dz), n=96))
        for k in range(n):
            a, b = TAU * k / n, TAU * (k + 0.5) / n
            P.append(pipe(M, 'blkm', [((r - 0.13) * math.cos(a), (r - 0.13) * math.sin(a), z - 0.13), ((r + 0.13) * math.cos(b), (r + 0.13) * math.sin(b), z + 0.13)], 0.009))
            P.append(pipe(M, 'blkm', [((r + 0.13) * math.cos(a), (r + 0.13) * math.sin(a), z - 0.13), ((r - 0.13) * math.cos(b), (r - 0.13) * math.sin(b), z + 0.13)], 0.009))
    P += [ring(M, m, r, 0.022, (0, 0, z - 0.165), n=96) for (r, z, _), m in zip(R3, ('s4', 's3', 's1'))]
    for k in range(60):                              # the sticks: amber by the sun, rose, then violet at the rim; every other one rides higher
        a, up = TAU * k / 60, 0.0 if k % 2 else 0.16
        for (r0, z0), (r1, z1), m in (((0.80, 0.34), (1.28, 0.52), 's1'), ((1.64, 0.60), (2.58, 1.02), 's2' if k % 2 else 's3'), ((2.94, 1.16), (3.92, 1.60), 's4')):
            P.append(pipe(M, m, [(r0 * math.cos(a), r0 * math.sin(a), z0 + up), (r1 * math.cos(a), r1 * math.sin(a), z1 + up)], 0.013))
    P += [turned(M, 's1', [(0, 0.0), (0.34, 0.03), (0.52, 0.11), (0.58, 0.2), (0, 0.2)], (0, 0, 0.02), None, 64), turned(M, 'blkm', [(0, 0.34), (0.60, 0.34), (0.66, 0.24), (0.62, 0.2), (0.58, 0.2)], (0, 0, 0.02), None, 64), ring(M, 'fil', 0.61, 0.02, (0, 0, 0.21), n=72)]
    for k in range(4):                               # chains and the four arms that hold the rings together
        a = TAU * (k + 0.5) / 4
        P.append(pipe(M, 'blkm', [(0.5 * math.cos(a), 0.5 * math.sin(a), 0.34), (4.1 * math.cos(a), 4.1 * math.sin(a), 1.70)], 0.028))
        P.append(pipe(M, 'blkm', [(4.0 * math.cos(a), 4.0 * math.sin(a), 1.68), (4.0 * math.cos(a), 4.0 * math.sin(a), 2.6)], 0.014))
    for k in range(16):                              # moving heads under the outer ring
        a = TAU * k / 16
        x, y = 4.1 * math.cos(a), 4.1 * math.sin(a)
        P += [at(rb(M, 'blkm', (0.24, 0.24, 0.08), (0, 0, 0), 0.012), (x, y, 1.36), RZ(math.degrees(a)))] + [at(rb(M, 'blkm', (0.03, 0.10, 0.22), (0, s * 0.125, -0.12), 0.01), (x, y, 1.36), RZ(math.degrees(a))) for s in (-1, 1)]
        h = [turned(M, 'blk', [(0, 0.15), (0.07, 0.145), (0.09, 0.08), (0.095, -0.11), (0.085, -0.14), (0, -0.14)], (0, 0, 0), None, 20), turned(M, ('s1', 's3', 's4', 's5')[k % 4], [(0, -0.142), (0.075, -0.142)], (0, 0, 0), None, 20)]
        P += [at(o, (x, y, 1.17), RZ(math.degrees(a)) @ RY(24)) for o in h]
    return P, 'the ring of light', {}


def b_portal():
    """behind the DJ: a half sun seven metres wide, five arcs of light stepping out of the wall round the screen (the show draws on it)"""
    M, P = Lz(), []
    def arch(r, n=72):
        return [(r * math.cos(math.pi * k / n), r * math.sin(math.pi * k / n)) for k in range(n + 1)]
    face = plan_prism(M, 'lac', [(x, -z) for x, z in arch(3.36)][::-1] if False else arch(3.36), 0.0, 0.05)
    P.append(at(face, (0, 0.16, 0), RX(90)))
    for i, (r, m) in enumerate(((3.46, 's1'), (3.70, 's2'), (3.94, 's3'), (4.18, 's4'), (4.42, 's5'))):
        y = 0.14 - i * 0.07
        P.append(pipe(M, 'blkm', [(x, y + 0.02, z) for x, z in arch(r)], 0.075))
        P.append(pipe(M, m, [(x, y - 0.062, z) for x, z in arch(r)], 0.016))
    return P, 'the sun wall', {}


def b_stage():
    """the DJ's stage: a black deck with ribs of light up its front, the booth, two wedges, steps at the side"""
    M, P = Lz(), []
    W, L, H = 8.0, 2.7, 0.85
    P += [rb(M, 'blk', (W - 0.1, L - 0.1, H - 0.08), (0, 0.03, (H - 0.08) / 2), 0.004), rb(M, 'deck', (W, L, 0.08), (0, 0, H - 0.04), 0.008), rb(M, 'fil', (W + 0.02, 0.02, 0.05), (0, -L / 2 - 0.005, H - 0.03), 0.004)]
    n = 80
    for k in range(n):
        x = -W / 2 + 0.05 + (W - 0.1) * k / (n - 1)
        t = abs(k / (n - 1) - 0.5) * 2
        P.append(rb(M, 'fil', (0.028, 0.05, H - 0.14), (x, -L / 2 + 0.01, (H - 0.14) / 2 + 0.03), 0.004))
        if k < n - 1:
            P.append(rb(M, SUN[min(4, int(t * 5))], (0.014, 0.012, (H - 0.18) * (0.35 + 0.65 * (0.5 + 0.5 * math.cos(k * 0.55)))), (x + (W - 0.1) / (n - 1) / 2, -L / 2 + 0.03, 0.05 + (H - 0.18) * (0.35 + 0.65 * (0.5 + 0.5 * math.cos(k * 0.55))) / 2), 0.0))
    dj = N.b_dj(False)[0]
    for o in dj:
        o.location.z += H
        o.location.y += 0.15
    P += dj
    for s in (-1, 1):
        P += [at(softbox('wd', (0.62, 0.42, 0.34), 0.012, 0.06, M['blk']), (s * 2.5, 0.35, H + 0.20), RZ(-s * 24) @ RX(28)), at(rb(M, 'gun', (0.56, 0.012, 0.28), (0, -0.215, 0), 0.004), (s * 2.5, 0.35, H + 0.20), RZ(-s * 24) @ RX(28))]
        for k in range(3):
            P += [rb(M, 'deck', (0.9, 0.3, 0.06), (s * (W / 2 - 0.55), L / 2 + 0.16 + (2 - k) * 0.0, 0.0), 0.0)] if False else []
        P += [turned(M, 'blkm', [(0, 0), (0.18, 0), (0.18, 0.02), (0.02, 0.03), (0.018, 1.9), (0, 1.9)], (s * 3.5, 0.7, H), None, 20)] + [rb(M, SUN[j], (0.07, 0.05, 0.30), (s * 3.5, 0.67, H + 0.35 + j * 0.33), 0.012) for j in range(5)]
    return P, 'the stage', {}


def b_bar():
    """nine metres of bar: tubes of amber glass standing in a row under black stone, a bronze rail, the well behind"""
    M, P, L = Lz(), [], 9.0
    P += [rb(M, 'blk', (L - 0.1, 0.5, 0.1), (0, 0.08, 0.05), 0.004), rb(M, 'lac', (L - 0.04, 0.46, 0.95), (0, 0.11, 0.55), 0.004), rb(M, 'soft', (L - 0.1, 0.01, 0.86), (0, -0.128, 0.55), 0.0)]
    n = 90
    for k in range(n):
        x = -L / 2 + 0.07 + (L - 0.14) * k / (n - 1)
        P.append(turned(M, 'b1' if k % 9 else 'fil', [(0, 0.11), (0.042, 0.11), (0.045, 0.125), (0.045, 0.985), (0.042, 1.0), (0, 1.0)], (x, -0.19, 0), None, 14))
    P += [rb(M, 'stone', (L + 0.12, 0.86, 0.07), (0, 0.0, 1.085), 0.014), rb(M, 'fil', (L + 0.13, 0.014, 0.02), (0, -0.432, 1.06), 0.003), rb(M, 's1', (L - 0.08, 0.014, 0.012), (0, -0.34, 1.043), 0.0), rb(M, 's3', (L - 0.08, 0.014, 0.012), (0, -0.21, 0.10), 0.0)]
    P.append(pipe(M, 'fil', [(-L / 2 + 0.1, -0.44, 0.2), (L / 2 - 0.1, -0.44, 0.2)], 0.024))
    for k in range(10):
        x = -L / 2 + 0.3 + k * (L - 0.6) / 9
        P += [pipe(M, 'fil', [(x, -0.24, 0.2), (x, -0.44, 0.2)], 0.014), ball(M, 'fil', 0.03, (x, -0.44, 0.2), 14)]
    P += [rb(M, 'stl', (L - 0.3, 0.3, 0.03), (0, 0.48, 0.86), 0.004), rb(M, 'stl', (L - 0.3, 0.02, 0.8), (0, 0.36, 0.45), 0.003)]
    for x0 in (-3.4, 1.9):
        P += sum([bottle(M, ('b1', 'b3', 'b2', 'b4', 'b3', 'b1')[k % 6], x0 + k * 0.105, 0.48, 0.875, 0.29, 0.036, ('pap', 'red', 'gold', 'blu', 'wht', 'yel')[k % 6]) for k in range(13)], [])
    for x0 in (-2.4, 0.2, 2.9):                      # mats of upturned glasses, a bowl of limes, a till screen
        P += [rb(M, 'rub', (0.62, 0.24, 0.008), (x0, 0.2, 1.125), 0.002)] + [turned(M, 'gls2', [(0.034, 0.0), (0.03, 0.1), (0, 0.1)], (x0 - 0.25 + (k % 7) * 0.083, 0.15 + (k // 7) * 0.09, 1.13), None, 14) for k in range(14)]
    P += [turned(M, 'gls2', [(0, 0), (0.07, 0), (0.09, 0.09), (0.085, 0.09), (0.065, 0.01)], (1.1, 0.14, 1.121), None, 24)] + [ball(M, 'grn', 0.026, (1.1 + 0.035 * math.cos(k * 1.9), 0.14 + 0.035 * math.sin(k * 1.9), 1.15 + 0.012 * (k % 3)), 12) for k in range(7)]
    for x in (-4.0, 4.0):
        P += [rb(M, 'blk', (0.34, 0.28, 0.03), (x, 0.24, 1.135), 0.006), at(rb(M, 'scr', (0.32, 0.008, 0.22), (0, 0, 0.12), 0.002), (x, 0.14, 1.15), RZ(180) @ RX(-24))]
    P += [glass(M, -3.7 + k * 1.05, -0.24 + 0.05 * (k % 3), 1.12, 1.15) for k in range(8)]
    return P, 'the bar', {}


def b_back():
    """behind it, the bottle wall: niches lit amber at the bottom through rose to violet at the top, fridges under"""
    M, P, L, H0 = Lz(), [], 8.8, 0.95
    R = random.Random(31)
    P += [rb(M, 'lac', (L, 0.5, 0.9), (0, 0.02, 0.45), 0.004), rb(M, 'stone', (L + 0.04, 0.56, 0.05), (0, 0, 0.925), 0.008), rb(M, 'lac', (L, 0.04, 2.5), (0, 0.25, 2.2), 0.0), rb(M, 'lac', (L + 0.06, 0.36, 0.16), (0, 0.1, 3.42), 0.012), rb(M, 'fil', (L + 0.08, 0.02, 0.025), (0, -0.085, 3.35), 0.003)]
    for k in range(9):
        x = -L / 2 + 0.49 + k * 0.978
        P += [rb(M, 'gls', (0.9, 0.012, 0.76), (x, -0.235, 0.48), 0.002), rb(M, 'blkm', (0.94, 0.02, 0.04), (x, -0.24, 0.88), 0.003), rb(M, 'blkm', (0.94, 0.02, 0.04), (x, -0.24, 0.09), 0.003), rb(M, 'fil', (0.02, 0.03, 0.4), (x + 0.4, -0.26, 0.5), 0.005), rb(M, 's1', (0.86, 0.01, 0.014), (x, -0.215, 0.84), 0.0)]
        for z in (0.12, 0.48):
            for j in range(8):
                P += bottle(M, ('b2', 'b1', 'b3')[(j // 3 + k) % 3], x - 0.34 + j * 0.095, -0.19, z, 0.24, 0.03, ('red', 'wht', 'blu')[(j // 3 + k) % 3])[:2]
    cols, rows = 8, 5
    cw, rh = L / cols, 0.475
    for i in range(cols + 1):
        P.append(rb(M, 'fil', (0.022, 0.30, rows * rh), (-L / 2 + i * cw, 0.10, H0 + rows * rh / 2), 0.003))
    for j in range(rows):
        z = H0 + j * rh
        P += [rb(M, 'fil', (L, 0.30, 0.018), (0, 0.10, z + 0.009), 0.002), rb(M, SUN[j], (L - 0.03, 0.012, 0.016), (0, 0.226, z + 0.03), 0.0), rb(M, SUN[j], (L - 0.03, 0.010, 0.010), (0, -0.045, z + rh - 0.008), 0.0)]
        for i in range(cols):
            x, e = -L / 2 + i * cw + 0.09, -L / 2 + (i + 1) * cw - 0.08
            while x < e:
                m, h, q, lab = R.choice(('b1', 'b2', 'b3', 'b4', 'b5')), R.uniform(0.27, 0.38), R.uniform(0.034, 0.048), R.choice(('pap', 'red', 'blu', 'gold', 'blk', 'wht'))
                for _ in range(R.choice((2, 3, 4))):
                    if x < e:
                        P += bottle(M, m, x, 0.09, z + 0.018, h, q, lab)
                    x += q * 2 + 0.024
                x += 0.05
    P += [glass(M, -1.4 + k * 0.12, -0.08, 0.95, 1.1) for k in range(24)]
    return P, 'the bottle wall', {}


def b_post():
    """a standing table: a fluted bronze column with a light in its throat, two drinks left on it"""
    M, P = Lz(), []
    P += [turned(M, 'fil', [(0, 0), (0.27, 0), (0.275, 0.012), (0.22, 0.03), (0.17, 0.05), (0.13, 0.12), (0, 0.12)], (0, 0, 0), None, 48), turned(M, 'lac', [(0.105, 0.1), (0.105, 1.0)], (0, 0, 0), None, 32)]
    P += [turned(M, 'chr', [(0, 0.1), (0.014, 0.1), (0.014, 0.98), (0, 0.98)], (0.118 * math.cos(TAU * k / 22), 0.118 * math.sin(TAU * k / 22), 0), None, 8) for k in range(22)]
    P += [turned(M, 's3', [(0, 1.02), (0.15, 1.02), (0.15, 0.995), (0, 0.995)], (0, 0, 0), None, 40), turned(M, 'stone', [(0, 1.075), (0.30, 1.075), (0.315, 1.062), (0.315, 1.025), (0, 1.02)], (0, 0, 0), None, 56), ring(M, 'fil', 0.317, 0.006, (0, 0, 1.045), n=64)]
    P += [glass(M, 0.12, 0.06, 1.076, 1.15), glass(M, -0.10, -0.12, 1.076, 1.15)] + bottle(M, 'b1', -0.08, 0.12, 1.076, 0.23, 0.03, 'red')
    return P, 'a standing table', {}


def b_tunnel():
    """one arch of the way in: polished bronze-black ribs with a line of sunset inside; five of them make the tunnel"""
    M, P = Lz(), []
    def path(w, h, r, n=14):
        q = [(-w / 2, 0), (-w / 2, h - r)] + [(-w / 2 + r - r * math.cos(math.pi / 2 * k / n), h - r + r * math.sin(math.pi / 2 * k / n)) for k in range(1, n + 1)]
        return q + [(-x, z) for x, z in q[::-1][0:]]
    for (w, h, r, y, m) in ((3.56, 3.0, 0.8, 0.0, None), (3.36, 2.9, 0.75, 0.0, 's'),):
        pts = path(w, h, r)
        if m is None:
            for dy in (-0.16, 0.16):
                P.append(pipe(M, 'fil', [(x, dy, z) for x, z in pts], 0.03))
            for a, b in zip(pts, pts[1:]):
                L = math.dist(a, b)
                if L > 1e-4:
                    P.append(at(rb(M, 'mir', (L + 0.01, 0.30, 0.02), (0, 0, 0), 0.0), ((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2), RY(-math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])))))
        else:
            n = len(pts)
            seg = [(0, 2, 's1'), (1, n // 2 + 1, 's3'), (n // 2, n - 1, 's3'), (n - 2, n, 's1')]
            for i, j, c in seg:
                P.append(pipe(M, c, [(x, 0, z) for x, z in pts[i:j]], 0.018))
    return P, 'an arch of the way in', {}


def b_scale():
    """a wall of bronze and smoked mirror scales, each tipped a little its own way, lit from below"""
    M, P = Lz(), []
    R = random.Random(8)
    W, H, s = 3.0, 2.7, 0.15
    P += [rb(M, 'lac', (W, 0.03, H), (0, 0.045, H / 2), 0.0)]
    for i in range(int(W / s)):
        for j in range(int(H / s)):
            m = 'mir' if R.random() < 0.18 else ('fil' if R.random() < 0.6 else 'gun')
            P.append(at(rb(M, m, (s * 0.94, 0.012, s * 0.94), (0, 0, 0), 0.0), (-W / 2 + (i + 0.5) * s, 0.0, 0.05 + (j + 0.5) * s), RX(R.uniform(-13, 13)) @ RZ(R.uniform(-13, 13))))
    P += [rb(M, 's1', (W - 0.05, 0.02, 0.02), (0, -0.05, 0.03), 0.0), rb(M, 'fil', (W, 0.09, 0.03), (0, 0, H), 0.004), rb(M, 'fil', (W, 0.11, 0.02), (0, 0, 0.01), 0.004)]
    return P, 'a mirrored wall', {}


def b_desk():
    """the way-in desk: a slab of stone with a light behind it, two screens, a card reader, wristbands"""
    M, P = Lz(), []
    P += [rb(M, 'lac', (2.6, 0.55, 1.0), (0, 0.06, 0.52), 0.006), rb(M, 'stone', (2.5, 0.05, 0.86), (0, -0.27, 0.55), 0.01), rb(M, 'stone', (2.72, 0.74, 0.06), (0, 0, 1.06), 0.012), rb(M, 's2', (2.52, 0.012, 0.012), (0, -0.236, 0.105), 0.0), rb(M, 's1', (2.52, 0.012, 0.012), (0, -0.236, 1.005), 0.0)]
    for s in (-1, 1):
        P += [rb(M, 'fil', (0.03, 0.06, 0.9), (s * 1.27, -0.27, 0.55), 0.004), rb(M, 'blk', (0.2, 0.16, 0.012), (s * 0.62, 0.12, 1.096), 0.003), rb(M, 'blk', (0.03, 0.03, 0.16), (s * 0.62, 0.14, 1.17), 0.004), at(rb(M, 'blk', (0.44, 0.02, 0.28), (0, 0, 0), 0.006), (s * 0.62, 0.12, 1.35), RX(8)), at(rb(M, 'scr', (0.41, 0.004, 0.25), (0, 0.013, 0), 0.0), (s * 0.62, 0.12, 1.35), RX(8))]
    P += [at(rb(M, 'blk', (0.085, 0.16, 0.03), (0, 0, 0), 0.008), (0.12, -0.18, 1.115), RX(14)), rb(M, 'scr', (0.06, 0.05, 0.003), (0.12, -0.15, 1.139), 0.0)] + [ring(M, ('pnk', 'yel', 'pur')[k % 3], 0.035, 0.008, (-0.2 + (k % 4) * 0.06, -0.16 + (k // 4) * 0.06, 1.10 + 0.008 * (k % 2)), n=20) for k in range(12)]
    return P, 'the way-in desk', {}


def sun(M, r, loc, y=0.0):
    """our mark: a half sun going down in bars"""
    x0, _, z0 = loc
    P, zs = [], 0.0
    for i, h in enumerate((0.055, 0.085, 0.12, 0.17, 0.57)):
        a = zs + 0.035
        b = min(a + h, 0.999)
        zs = b
        pts = [(-math.sqrt(max(0, 1 - a * a)), a)] + [(-math.sqrt(max(0, 1 - t * t)), t) for t in [a + (b - a) * k / 10 for k in range(1, 11)]]
        pts = pts + [(-x, z) for x, z in pts[::-1]]
        o = plan_prism(M, SUN[4 - i] if i < 4 else 's1', [(x * r, z * r) for x, z in pts][::-1], 0, 0.02)
        P.append(at(o, (x0, y, z0), RX(90)))
    return P


def b_sign():
    """the name in light under the sun going down"""
    M, P = Lz(), []
    P += [rb(M, 'lac', (2.7, 0.05, 1.7), (0, 0.05, 0.85), 0.012)] + [rb(M, 'fil', (2.76, 0.06, 0.03), (0, 0.045, z), 0.004) for z in (0.0, 1.7)] + [rb(M, 'fil', (0.03, 0.06, 1.73), (s * 1.365, 0.045, 0.85), 0.004) for s in (-1, 1)]
    P += sun(M, 0.62, (0, 0, 0.80), 0.0) + [T(M, 'Afterglow', 0.46, 's3', (0, -0.006, 0.30), font=SCRIPT, d=0.018)]
    return P, 'the sign', {}


def b_ribbon():
    """two metres of the balcony's face: a screen of lines from amber to violet in a black frame, a bronze lip"""
    M, P, L = Lz(), [], 2.0
    P += [rb(M, 'lac', (L, 0.10, 0.78), (0, 0.05, 0.39), 0.0), rb(M, 'fil', (L, 0.16, 0.03), (0, 0.03, 0.785), 0.004), rb(M, 'fil', (L, 0.13, 0.025), (0, 0.04, 0.0), 0.003)]
    for k in range(40):
        u = (k + 0.5) / 40
        h = 0.20 + 0.46 * (0.5 + 0.5 * math.sin(u * TAU) * math.cos(u * TAU * 2 + 0.6))
        z = 0.06
        for i, m in enumerate(SUN):
            d = h / 5
            P.append(rb(M, m, (L / 40 * 0.52, 0.008, d * 0.92), (-L / 2 + u * L, -0.004, z + d / 2), 0.0))
            z += d
    return P, 'the balcony face', {}


def b_stool():
    """a bar stool: a rust velvet seat with a low wrapped back on a bronze stem"""
    M, P = Lz(), []
    P += [N.cush(M, 'rust', 0.2, 0.745, 0.83), turned(M, 'fil', [(0, 0.745), (0.17, 0.745), (0.17, 0.725), (0.03, 0.71), (0.03, 0.03), (0.2, 0.015), (0.205, 0), (0, 0)], (0, 0, 0), None, 40), ring(M, 'fil', 0.16, 0.011, (0, 0, 0.3), n=48)]
    P += [pipe(M, 'fil', [(0.16 * math.cos(a), 0.16 * math.sin(a), 0.3), (0.02 * math.cos(a), 0.02 * math.sin(a), 0.3)], 0.008) for a in (0.5, 2.6, 4.7)]
    P += [at(softbox('b', (0.085, 0.06, 0.2), 0.026, 0.03, M['rust']), (0.185 * math.cos(a), 0.185 * math.sin(a), 0.93), RZ(math.degrees(a) + 90)) for a in [A(35 + 110 * k / 5) for k in range(6)]]
    return P, 'a bar stool', {}


BUILDERS = {'ag_' + n[2:]: f for n, f in list(globals().items()) if n.startswith('b_') and callable(f) and getattr(f, '__module__', '') == __name__}
if __name__ == '__main__':
    C.run(BUILDERS)
