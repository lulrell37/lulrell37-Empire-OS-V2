"""Empire University, the pieces the first look asked for: the front hall's inlaid seal and oak settles, the president's desk and chesterfield, and a
real painting studio (university.py and university2.py have the rest). Fronts face -Y; metres.
    .tools/blender.sh -b -t 3 --python tools/interiors/university3.py -- all | un_seal un_pdesk …
"""
import os, sys, math
import bpy
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import university2 as V
import university as U
from university2 import (D, C, Lz, rb, mould, panel, lamp, openbook, sheet, turned, pipe, letters, at, flat, RX, RY, RZ, TAU, softbox, tube, loft, pbr, soft, move, plate, star, crest, S_SERIF)

D.MAKE.update({
    'blackm': lambda: pbr('un_blackmarble', asset='Marble012', tint=(0.035, 0.035, 0.04), mix=0.8, rough=0.12, normal=0.05, size=512),
    'redm': lambda: pbr('un_redmarble', asset='Marble012', tint=(0.30, 0.05, 0.05), mix=0.72, rough=0.14, normal=0.05, size=512),
    'creamm': lambda: pbr('un_creammarble', asset='Marble012', tint=(0.74, 0.68, 0.56), mix=0.6, rough=0.14, normal=0.05, size=512),
    'inlay': lambda: pbr('un_inlaybrass', asset='Metal049A', tint=(0.78, 0.56, 0.24), rough=0.24, metal=1.0, normal=0.1, size=512),
    'oxgreen': lambda: pbr('un_greenleather', asset='Leather026', tint=(0.035, 0.115, 0.07), mix=0.88, rough=0.42, normal=0.55, size=512),
    'beech': lambda: pbr('un_beech', asset='Wood049', tint=(0.55, 0.36, 0.20), mix=0.7, rough=0.55, normal=0.4, size=512),
    'cotton': lambda: pbr('un_canvascloth', asset='Fabric026', tint=(0.74, 0.69, 0.58), mix=0.9, rough=0.95, normal=0.5, size=512),
    'drape': lambda: pbr('un_drape', asset='Fabric026', tint=(0.14, 0.20, 0.30), mix=0.92, rough=0.95, normal=0.6, size=512),
    'glaze': lambda: flat('un_glaze', (0.12, 0.26, 0.42), 0.12, coat=0.8), 'copper': lambda: pbr('un_copper', asset='Metal049A', tint=(0.72, 0.32, 0.18), rough=0.25, metal=1.0, normal=0.2, size=512),
    'apple': lambda: flat('un_apple', (0.50, 0.035, 0.03), 0.28, coat=0.4), 'pear': lambda: flat('un_pear', (0.52, 0.50, 0.10), 0.4), 'grape': lambda: flat('un_grape', (0.10, 0.02, 0.10), 0.25, coat=0.3), 'lemon': lambda: flat('un_lemon', (0.80, 0.58, 0.05), 0.4),
    'pblue': lambda: flat('un_pblue', (0.03, 0.09, 0.42), 0.35), 'pyel': lambda: flat('un_pyellow', (0.82, 0.52, 0.04), 0.35), 'pred': lambda: flat('un_pred', (0.55, 0.03, 0.03), 0.35), 'pgrn': lambda: flat('un_pgreen', (0.05, 0.22, 0.08), 0.35), 'pwht': lambda: flat('un_pwhite', (0.85, 0.84, 0.80), 0.4),
})


# =============================================================================== the front hall
def disc(M, m, r0, r1, z, t=0.004, segs=128):
    """a flat ring let into the floor"""
    c = lambda r, y: [(r * math.sin(TAU * k / segs), r * math.cos(TAU * k / segs), y) for k in range(segs)]
    if r0 <= 0:
        return loft('dc', [c(r1, z), c(r1, z + t), ], M[m], closed=True, cap_end=True, smooth=False)
    return loft('dc', [c(r1, z), c(r1, z + t), c(r0, z + t), c(r0, z)], M[m], closed=True, smooth=False)


def b_seal():
    """the university's seal let into the floor: marble rings, brass lettering, a compass star and the arms"""
    M, P = Lz(), []
    up = RX(-90)
    P += [disc(M, 'inlay', 1.84, 1.90, 0), disc(M, 'blackm', 1.36, 1.84, 0), disc(M, 'inlay', 1.32, 1.36, 0.0005), disc(M, 'creamm', 0, 1.32, 0), disc(M, 'inlay', 1.20, 1.225, 0.0012)]
    txt = 'EMPIRE UNIVERSITY  ·  LUX ET LABOR  ·  '
    for i, c in enumerate(txt):
        if c != ' ':
            a = TAU * i / len(txt) + math.radians(-62)
            P.append(at(letters(c, 0.235, M['inlay'], (0, 0, 0), font=S_SERIF, depth=0.006, bevel=0.0012), (1.515 * math.sin(a), 1.515 * math.cos(a), 0.0085), RZ(-math.degrees(a)) @ up))
    for r, m, rot, z in ((1.16, 'blackm', 22.5, 0.0050), (1.16, 'redm', 0, 0.0070)):           # two compass stars, each arm split light and dark
        for k in range(8):
            a = math.radians(k * 45 + rot)
            if m == 'redm' and k % 2:
                continue
            ln = r
            w = 0.21 if m == 'redm' else 0.15
            for s in (-1, 1):
                tri = [(0, 0, 1), (s * w, w * 1.15, 1), (0, ln, 1)]
                tri = tri if s > 0 else [tri[0], tri[2], tri[1]]
                P.append(at(plate(M, m if s < 0 else 'inlay', tri, (), 0.002, 0.0003), (0, 0, z + 0.001), RZ(-math.degrees(a)) @ up))
    P += [disc(M, 'inlay', 0.50, 0.53, 0.0062), disc(M, 'creamm', 0, 0.50, 0.0060)]
    P += [at(p, (0, -0.02, 0.0125), up) for p in crest(M, 'crimson', 'gold', 'book', 0.72, 0.005)]
    return P, 'inlaid university seal', {}


def b_settle():
    """an oak hall settle: a tall panelled back under a cornice, scrolled arms, turned legs, a red leather squab"""
    M, P = Lz(), []
    W, Dd = 1.9, 0.56
    yb = Dd / 2 - 0.045
    P += [rb(M, 'dkoak', (W, 0.036, 0.95), (0, yb, 0.42 + 0.475), 0.004), rb(M, 'dkoak', (W, Dd - 0.05, 0.036), (0, -0.01, 0.40), 0.008), rb(M, 'dkoak', (W - 0.1, 0.026, 0.1), (0, -Dd / 2 + 0.05, 0.335), 0.004), rb(M, 'dkoak', (W - 0.1, 0.026, 0.1), (0, yb, 0.335), 0.004)]
    for i in range(4):
        P += panel(M, 'dkoak', 0.44, 0.72, -0.675 + i * 0.45, yb - 0.026, 0.52)
    P.append(mould(M, 'dkoak', -W / 2 - 0.02, W / 2 + 0.02, yb - 0.01, 1.33, U.CORN))
    P.append(rb(M, 'dkoak', (W + 0.06, 0.1, 0.02), (0, yb - 0.03, 1.449), 0.006))
    P += [at(p, (0, yb - 0.02, 1.62)) for p in crest(M, 'crimson', 'gilt', 'book', 0.26, 0.016)]
    P.append(soft(M, 'leather', (W - 0.16, Dd - 0.12, 0.075), (0, -0.015, 0.455), 0.03, 0.035))
    P += [turned(M, 'leather', [(0, 0), (0.013, 0), (0.011, 0.006), (0, 0.009)], (-0.72 + k * 0.24, -0.015, 0.489), None, 12) for k in range(7)]
    for s in (-1, 1):
        x = s * (W / 2 - 0.045)
        pr = [(Dd / 2 - 0.06, 0.70), (0.08, 0.715), (-0.10, 0.70), (-0.21, 0.665), (-0.262, 0.625), (-0.262, 0.585), (-0.232, 0.565), (-0.205, 0.585), (-0.212, 0.61)]
        P.append(loft('arm', [[(x - 0.036, y, z - 0.017), (x + 0.036, y, z - 0.017), (x + 0.036, y, z + 0.017), (x - 0.036, y, z + 0.017)] for y, z in pr], M['dkoak'], closed=True, cap_start=True, cap_end=True))
        for y in (-Dd / 2 + 0.07, ):
            P.append(turned(M, 'dkoak', [(0, 0), (0.024, 0), (0.024, 0.02), (0.018, 0.03), (0.026, 0.07), (0.032, 0.12), (0.022, 0.16), (0.02, 0.2), (0.03, 0.24)], (x, y, 0.418), segs=20))
            P.append(turned(M, 'dkoak', [(0, 0), (0.026, 0), (0.034, 0.03), (0.026, 0.06), (0.02, 0.08), (0.034, 0.16), (0.036, 0.2), (0.024, 0.25), (0.036, 0.27), (0.036, 0.385), (0, 0.385)], (x, y, 0), segs=22))
        P.append(rb(M, 'dkoak', (0.07, 0.07, 1.33), (x, yb + 0.005, 0.665), 0.005))
        P.append(turned(M, 'dkoak', [(0, 0), (0.026, 0), (0.03, 0.01), (0.016, 0.02), (0.032, 0.05), (0.024, 0.08), (0.01, 0.095), (0, 0.11)], (x, yb - 0.02, 1.455), segs=20))
        P.append(rb(M, 'dkoak', (0.036, Dd - 0.14, 0.036), (x, 0, 0.12), 0.006))
    P.append(rb(M, 'dkoak', (W - 0.12, 0.036, 0.036), (0, 0, 0.12), 0.006))
    return P, 'oak hall settle', {}


# =============================================================================== the president
def b_pdesk():
    """a partners' desk: two pedestals of drawers with brass swan handles, a green leather top tooled in gold, lamp, blotter, pens, papers"""
    M, P = Lz(), []
    W, Dd, H = 2.1, 1.05, 0.78
    P += [rb(M, 'dkoak', (W, Dd, 0.036), (0, 0, H - 0.018), 0.012), rb(M, 'dkoak', (W - 0.05, Dd - 0.05, 0.03), (0, 0, H - 0.05), 0.008), rb(M, 'oxgreen', (W - 0.24, Dd - 0.24, 0.003), (0, 0, H + 0.0008), 0.001)]
    a, b = W / 2 - 0.15, Dd / 2 - 0.15
    for q in (0, 0.018):
        P.append(pipe(M, 'inlay', [(-a + q, -b + q, H + 0.0025), (a - q, -b + q, H + 0.0025), (a - q, b - q, H + 0.0025), (-a + q, b - q, H + 0.0025), (-a + q, -b + q, H + 0.0025)], 0.0014 if q else 0.0024))
    hw = 0.56
    pull = lambda x, y, z, f: [at(p, (x, y, z), RZ(0 if f < 0 else 180)) for p in (
        [turned(M, 'inlay', [(0, 0), (0.013, 0), (0.011, 0.006), (0.005, 0.012), (0, 0.014)], (q * 0.045, 0, 0), RX(90), 14) for q in (-1, 1)] +
        [tube('sw', [(-0.045, -0.012, 0), (-0.05, -0.018, -0.018), (-0.03, -0.022, -0.032), (0, -0.023, -0.028), (0.03, -0.022, -0.032), (0.05, -0.018, -0.018), (0.045, -0.012, 0)], radius=0.0036, mat=M['inlay'], res=5, bevel_res=3), plate(M, 'inlay', [(-0.062, 0.0), (-0.04, 0.02), (0, 0.014), (0.04, 0.02), (0.062, 0.0), (0.04, -0.014), (0, -0.02), (-0.04, -0.014)], (), 0.003, 0.001)])]
    for s in (-1, 1):
        x = s * (W / 2 - 0.06 - hw / 2)
        P += [rb(M, 'dkoak', (hw, Dd - 0.14, H - 0.15), (x, 0, 0.09 + (H - 0.15) / 2), 0.004), rb(M, 'dkoak', (hw + 0.03, Dd - 0.11, 0.09), (x, 0, 0.045), 0.008)]
        for f in (-1, 1):
            y = f * (Dd / 2 - 0.07)
            for z, h in ((0.115, 0.215), (0.345, 0.165), (0.525, 0.14)):
                P.append(rb(M, 'dkoak', (hw - 0.07, 0.022, h), (x, y, z + h / 2), 0.006))
                P.append(rb(M, 'dkoak', (hw - 0.13, 0.012, h - 0.05), (x, y + f * 0.013, z + h / 2), 0.005))
                P += pull(x, y + f * 0.02, z + h / 2 + 0.008, f)
        P += [at(p, (s * (W / 2 - 0.06), 0, 0), RZ(90 * s)) for p in panel(M, 'dkoak', Dd - 0.2, 0.53, 0, -0.008, 0.12)]
        for f in (-1, 1):                                    # a reeded quarter column on each corner
            for k in range(3):
                P.append(pipe(M, 'dkoak', [(s * (W / 2 - 0.066), f * (Dd / 2 - 0.10 - k * 0.0), 0.1), (s * (W / 2 - 0.066), f * (Dd / 2 - 0.10), 0.69)], 0.013) if k == 1 else pipe(M, 'dkoak', [(s * (W / 2 - 0.062 - 0.018 * (k == 0)), f * (Dd / 2 - 0.085 - 0.022 * (k == 2)), 0.1), (s * (W / 2 - 0.062 - 0.018 * (k == 0)), f * (Dd / 2 - 0.085 - 0.022 * (k == 2)), 0.69)], 0.009))
    P += [rb(M, 'dkoak', (W - 2 * hw - 0.1, 0.022, 0.12), (0, f * (Dd / 2 - 0.08), 0.655), 0.005) for f in (-1, 1)]
    P += pull(0, -(Dd / 2 - 0.066), 0.665, -1) + pull(0, Dd / 2 - 0.066, 0.665, 1)
    P += lamp(M, -0.72, 0.16, H) + openbook(M, 0.62, -0.16, H + 0.002, 170, 1.0, 'crimson')
    # the president's side is +Y: a blotter with letters to sign, the pen stand, a name plate facing the visitors
    P += [rb(M, 'leather', (0.62, 0.42, 0.006), (0, 0.24, H + 0.005), 0.003), rb(M, 'paper', (0.52, 0.38, 0.001), (0, 0.24, H + 0.0088), 0.0004)] + [rb(M, 'leather', (0.05, 0.42, 0.005), (q * 0.285, 0.24, H + 0.0105), 0.002) for q in (-1, 1)]
    P += [sheet(M, 'paper', 0.21, 0.297, (0.05 + k * 0.012, 0.25, H + 0.0100 + k * 0.0012), 184 + k * 5) for k in range(3)]
    P += [rb(M, 'blackm', (0.3, 0.12, 0.022), (0.02, -0.12, H + 0.013), 0.006)] + [turned(M, 'inlay', [(0, 0), (0.017, 0), (0.014, 0.01), (0.008, 0.018), (0, 0.018)], (0.02 + q * 0.08, -0.12, H + 0.024), None, 18) for q in (-1, 1)]
    P += [pipe(M, m, [(0.02 + q * 0.08, -0.12, H + 0.036), (0.02 + q * 0.11, -0.06, H + 0.175)], 0.0052) for q, m in ((-1, 'black'), (1, 'bk_ox'))]
    P += [turned(M, 'glaze', [(0, 0), (0.026, 0), (0.03, 0.01), (0.026, 0.03), (0.016, 0.036), (0.016, 0.042), (0, 0.042)], (0.02, -0.12, H + 0.024), None, 20)]
    P += [at(rb(M, 'inlay', (0.3, 0.006, 0.058), (0, 0, 0.03), 0.002), (0, -0.40, H + 0.004), RX(-18)), at(letters('OFFICE OF THE PRESIDENT', 0.0165, M['black'], (0, 0, 0), font=S_SERIF, depth=0.0008, bevel=0.0001), (0, -0.4045, H + 0.033), RX(-18))]
    for k, m in enumerate(('bk_navy', 'bk_tan', 'bk_ox')):
        P += [at(rb(M, m, (0.24 - k * 0.012, 0.17, 0.034), (0, 0, 0), 0.004), (-0.42, -0.27, H + 0.021 + k * 0.035), RZ(8 - k * 11)), at(rb(M, 'paper', (0.232 - k * 0.012, 0.164, 0.027), (0.006, -0.004, 0), 0.001), (-0.42, -0.27, H + 0.021 + k * 0.035), RZ(8 - k * 11))]
    return P, "president's partners' desk", {}


def b_chester():
    """a green leather chesterfield: rolled arms level with the back, deep buttoning, brass nails, bun feet"""
    M, P = Lz(), []
    W, Dd, H = 2.1, 0.92, 0.74
    P += [soft(M, 'oxgreen', (W - 0.1, Dd - 0.1, 0.22), (0, 0, 0.2), 0.04, 0.05)]
    P += [soft(M, 'oxgreen', (0.80, 0.62, 0.17), (q * 0.405, -0.1, 0.385), 0.06, 0.035) for q in (-1, 1)]
    P += [at(softbox('bk', (W - 0.12, 0.17, 0.44), radius=0.07, step=0.04, mat=M['oxgreen']), (0, 0.29, 0.50), RX(-7)), at(softbox('br', (W - 0.02, 0.21, 0.19), radius=0.093, step=0.035, mat=M['oxgreen']), (0, 0.345, H - 0.09))]
    for s in (-1, 1):
        x = s * (W / 2 - 0.115)
        P += [soft(M, 'oxgreen', (0.15, Dd - 0.08, 0.46), (x, -0.005, 0.38), 0.05, 0.04), at(softbox('ar', (0.23, Dd - 0.05, 0.2), radius=0.097, step=0.035, mat=M['oxgreen']), (x, 0.0, H - 0.095))]
        P.append(turned(M, 'oxgreen', [(0, 0), (0.088, 0), (0.088, 0.006), (0.05, 0.014), (0.012, 0.012), (0.010, 0.018), (0, 0.02)], (x, -Dd / 2 + 0.03, H - 0.095), RX(90), 28))
        P += [turned(M, 'inlay', [(0, 0), (0.006, 0), (0, 0.005)], (x + 0.083 * math.cos(TAU * k / 22), -Dd / 2 + 0.024, H - 0.095 + 0.083 * math.sin(TAU * k / 22)), RX(90), 8) for k in range(22)]
        P += [turned(M, 'inlay', [(0, 0), (0.006, 0), (0, 0.005)], (x + q * 0.046, -Dd / 2 + 0.036, 0.18 + k * 0.03), RX(90), 8) for q in (-1, 1) for k in range(13)]
        for y in (-0.36, 0.34):
            P.append(turned(M, 'dkoak', [(0, 0), (0.026, 0), (0.044, 0.02), (0.046, 0.04), (0.034, 0.06), (0.03, 0.07), (0.036, 0.095), (0, 0.095)], (s * (W / 2 - 0.12), y, 0), segs=24))
    for r in range(3):                                       # the buttons, each in its own pleat
        for k in range(9 + (r % 2)):
            x, z = (k - (8 + r % 2) / 2) * 0.185, 0.47 + r * 0.082
            y = 0.196 + (z - 0.5) * 0.12
            P.append(at(turned(M, 'oxgreen', [(0, 0), (0.013, 0), (0.011, 0.006), (0, 0.009)], (0, 0, 0), RX(90), 14), (x, y, z)))
            for q in (-1, 1):
                if r < 2 and abs(x + q * 0.0925) < 0.86:
                    P.append(tube('pl', [(x, y + 0.001, z), (x + q * 0.046, y + 0.004, z + 0.041), (x + q * 0.0925, y + 0.011, z + 0.082)], radius=0.0032, mat=M['oxgreen'], res=2, bevel_res=2))
    P += [turned(M, 'inlay', [(0, 0), (0.006, 0), (0, 0.005)], (-0.78 + k * 0.03, -Dd / 2 + 0.05, 0.115), RX(90), 8) for k in range(53)]
    return P, 'green chesterfield', {'origin': (0, 0, 0)}


# =============================================================================== the painting studio
def stage(i, size=768):
    """a canvas part way through: 1 a charcoal drawing on toned ground, 2 the colour blocked in with bare edges, 3 nearly done"""
    def fn(u, v):
        k = (4, 1, 2)[i - 1]
        src = U._scene(k, u, v)
        lum = src.mean(-1)
        gy, gx = np.gradient(lum)
        rng = np.random.default_rng(40 + i)
        n = np.kron(rng.random((size // 4, size // 4)), np.ones((4, 4))) * 0.5 + rng.random((size, size)) * 0.5
        ground = np.array((0.70, 0.60, 0.45), np.float32)[None, None] * (0.94 + 0.10 * n[..., None])
        e = np.clip(np.hypot(gx, gy) * 26, 0, 1)
        tone = np.clip((0.42 - lum) * 2.2, 0, 1) * (0.55 + 0.45 * np.sin((u + v) * 330)) * 0.5
        char = np.clip(e * 0.9 + tone, 0, 0.9) * (0.45 + 0.55 * n)
        drawn = ground * (1 - char[..., None]) + np.array((0.07, 0.06, 0.06)) * char[..., None]
        if i == 1:
            return drawn
        # laid in with the brush: broad strokes only for the block-in, finer ones over them on the nearly finished one
        for _ in range(3):
            gx, gy = [(g + np.roll(g, 3, 0) + np.roll(g, -3, 0) + np.roll(g, 3, 1) + np.roll(g, -3, 1)) / 5 for g in (gx, gy)]
        paint = src * 0.95
        jy = rng.random((size, size))
        for n2, L, W in ((2600, 34, 11), (3600, 22, 7)) if i == 2 else ((2600, 26, 8), (8000, 14, 4), (9000, 8, 2.4)):
            px, py, jit = rng.integers(0, size, n2), rng.integers(0, size, n2), rng.normal(0, 0.03, (n2, 3)) + rng.normal(0, 0.035, (n2, 1))
            for q in range(n2):
                x, y = px[q], py[q]
                t = math.atan2(gx[y, x], -gy[y, x]) if abs(gx[y, x]) + abs(gy[y, x]) > 0.004 else rng.normal(0, 0.4)
                x0, x1, y0, y1 = max(0, x - L - 1), min(size, x + L + 2), max(0, y - L - 1), min(size, y + L + 2)
                yy, xx = np.mgrid[y0:y1, x0:x1]
                a2, b2 = (xx - x) * math.cos(t) + (yy - y) * math.sin(t), -(xx - x) * math.sin(t) + (yy - y) * math.cos(t)
                m2 = (np.clip((1 - (a2 / L) ** 4 - (b2 / W) ** 2) * 2.2, 0, 1) * 0.92)[..., None]
                paint[y0:y1, x0:x1] = paint[y0:y1, x0:x1] * (1 - m2) + np.clip(src[y, x] + jit[q], 0, 1) * (1 + 0.06 * np.sin(b2 * 2.1 + q) + 0.05 * (b2 / W))[..., None] * m2
        edge = np.minimum(np.minimum(u, 1 - u) * 1.0, np.minimum(v, 1 - v)) + 0.05 * np.sin(u * 23 + v * 9) + 0.04 * np.sin(v * 31) + 0.02 * (jy - 0.5) + 0.05 * np.sin(u * 61 + np.sin(v * 40) * 2)
        m = np.clip((edge - (0.16 if i == 2 else 0.0)) * 14, 0, 1)
        if i == 2:
            m = m * np.clip((v + 0.12 * np.sin(u * 7) - 0.30) * 9, 0, 1)     # the ground at the foot of it is still only drawn
        return drawn * (1 - m[..., None]) + paint * m[..., None]
    return C.gen_map('un_stage_v2_%d' % i, size, fn)


def tubepaint(M, m, x, y, z, rz):
    return move([turned(M, 'chrome', [(0, 0), (0.011, 0), (0.011, 0.055), (0.006, 0.066), (0, 0.066)], (0, 0, 0.011), RX(90), 12), turned(M, m, [(0, 0), (0.0114, 0), (0.0114, 0.026), (0, 0.026)], (0, -0.014, 0.011), RX(90), 12), turned(M, 'black', [(0, 0), (0.007, 0), (0.007, 0.012), (0, 0.012)], (0, -0.064, 0.011), RX(90), 10)], x, y, z, rz)


def b_aeasel(i):
    """a beech studio easel on castors with a canvas in progress, its tray of tubes, a palette and brushes"""
    M, P = Lz(), []
    w = 0.29
    for s in (-1, 1):
        P += [rb(M, 'beech', (0.05, 0.62, 0.045), (s * w, 0.05, 0.085), 0.006), rb(M, 'beech', (0.045, 0.036, 1.12), (s * w, 0.06, 0.10 + 0.56), 0.005)]
        P.append(tube('br', [(s * w, 0.33, 0.11), (s * w, 0.08, 0.86)], radius=0.013, mat=M['beech'], res=1, bevel_res=3))
        for y in (-0.22, 0.32):
            P += [turned(M, 'black', [(0, -0.012), (0.026, -0.012), (0.028, -0.006), (0.028, 0.006), (0.026, 0.012), (0, 0.012)], (s * w, y, 0.028), RY(90), 20), rb(M, 'chrome', (0.034, 0.02, 0.035), (s * w, y, 0.046), 0.004)]
    P += [rb(M, 'beech', (2 * w, 0.045, 0.045), (0, 0.06, z), 0.005) for z in (0.13, 0.55, 1.2)] + [rb(M, 'beech', (0.05, 0.03, 1.72), (0, 0.022, 0.2 + 0.86), 0.005)]
    for k in range(18):
        P.append(rb(M, 'chrome', (0.012, 0.004, 0.03), (0, 0.041, 0.62 + k * 0.05), 0.001))
    P += [rb(M, 'beech', (0.86, 0.15, 0.02), (0, -0.055, 0.70), 0.005), rb(M, 'beech', (0.86, 0.014, 0.035), (0, -0.128, 0.714), 0.004), rb(M, 'beech', (0.16, 0.075, 0.04), (0, -0.02, 1.665), 0.008)]
    P += [turned(M, 'black', [(0, 0), (0.02, 0), (0.024, 0.008), (0.02, 0.02), (0, 0.022)], (0, 0.06, 1.24), RX(-90), 6), turned(M, 'chrome', [(0, 0), (0.009, 0), (0.009, 0.08), (0, 0.08)], (w + 0.03, 0.06, 0.55), RY(90), 14), pipe(M, 'chrome', [(w + 0.11, 0.06, 0.55), (w + 0.11, -0.03, 0.55)], 0.006)]
    CW, CH = 1.06, 0.82
    P += [rb(M, 'cotton', (CW, 0.03, CH), (0, -0.018, 0.73 + CH / 2), 0.003)] + [rb(M, 'beech', (0.045, 0.012, CH - 0.02), (s * (CW / 2 - 0.024), 0.002, 0.73 + CH / 2), 0.002) for s in (-1, 1)]
    me = bpy.data.meshes.new('cv')
    a = CW / 2 - 0.004
    me.from_pydata([(-a, -0.0338, 0.734), (a, -0.0338, 0.734), (a, -0.0338, 0.726 + CH), (-a, -0.0338, 0.726 + CH)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name='UVMap')
    for l, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[l].uv = c
    me.materials.append(pbr('un_study%d' % i, rough=0.55, coat=0.05 * (i - 1), maps={'Color': stage(i)}))
    o = bpy.data.objects.new('cv', me)
    bpy.context.collection.objects.link(o)
    P.append(o)
    for k, m in enumerate(('pblue', 'pyel', 'pred', 'pgrn', 'pwht')):
        P += tubepaint(M, m, -0.38 + k * 0.05, -0.075, 0.711, -12 + k * 7)
    # a kidney palette on the tray's end with its dabs, and a jar of brushes
    pal = plate(M, 'dkoak', [(0.15, 0.0), (0.12, 0.085), (0.02, 0.11), (-0.09, 0.09), (-0.15, 0.02), (-0.12, -0.06), (-0.04, -0.045), (0.02, -0.085), (0.11, -0.07)], [star(10, 0.016, 0.016, -0.085, 0.015)], 0.006, 0.002)
    P.append(at(pal, (0.10, -0.09, 0.80), RX(-24)))
    for k, m in enumerate(('pwht', 'pyel', 'pred', 'pblue', 'pgrn', 'pwht')):
        t = math.radians(20 + k * 24)
        P.append(at(softbox('dab', (0.026, 0.01, 0.022), radius=0.0048, step=0.006, mat=M[m]), (0.10 + 0.105 * math.cos(t), -0.096 + 0.075 * math.sin(t) * 0.4 - 0.006, 0.80 + 0.075 * math.sin(t) * 0.91), RX(-24)))
    P.append(turned(M, 'glaze', [(0, 0), (0.034, 0), (0.038, 0.02), (0.036, 0.075), (0.04, 0.085), (0.034, 0.085), (0.032, 0.02), (0, 0.018)], (0.34, -0.07, 0.711), None, 24))
    for k in range(7):
        a = TAU * k / 7
        x1, y1 = 0.34 + 0.05 * math.cos(a), -0.07 + 0.045 * math.sin(a)
        x0, y0 = 0.34 - 0.012 * math.cos(a), -0.07 - 0.012 * math.sin(a)
        L = 0.24 + 0.03 * (k % 3)
        f = lambda t: (x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 0.735 + L * t)
        P += [pipe(M, ('beech', 'bk_ox', 'bk_navy')[k % 3], [f(0), f(0.74)], 0.0036), pipe(M, 'chrome', [f(0.74), f(0.85)], 0.0046), V.rod(M, 'bk_tan', [f(0.85), f(0.92), f(1.0)], [0.0045, 0.0065, 0.001], 8)]
    return P, 'studio easel %d' % i, {'origin': (0, 0, 0)}


def b_astool():
    """a beech studio stool: a dished round seat on four splayed legs with turned stretchers, paint on the seat's edge"""
    M, P = Lz(), []
    P.append(turned(M, 'beech', [(0, 0.606), (0.10, 0.609), (0.15, 0.619), (0.168, 0.615), (0.172, 0.602), (0.16, 0.586), (0, 0.584)], (0, 0, 0), None, 40))
    foot = lambda k, z: ((0.10 + 0.10 * (1 - z / 0.59)) * math.cos(math.radians(45 + 90 * k)), (0.10 + 0.10 * (1 - z / 0.59)) * math.sin(math.radians(45 + 90 * k)), z)
    for k in range(4):
        P.append(V.rod(M, 'beech', [foot(k, z) for z in (0, 0.05, 0.2, 0.32, 0.45, 0.59)], [0.011, 0.0135, 0.0175, 0.0185, 0.016, 0.0125], 14))
        z = 0.2 if k % 2 else 0.28
        a, b = np.array(foot(k, z)), np.array(foot((k + 1) % 4, z))
        P.append(V.rod(M, 'beech', [a + (b - a) * t for t in (0, 0.2, 0.5, 0.8, 1)], [0.0065, 0.009, 0.0115, 0.009, 0.0065], 12))
    P += [at(softbox('sp', (0.03, 0.02, 0.004), radius=0.0018, step=0.005, mat=M[m]), (0.13 * math.cos(a), 0.13 * math.sin(a), 0.6165), RZ(a * 50)) for m, a in (('pblue', 0.6), ('pred', 2.1), ('pyel', 4.4))]
    return P, 'studio stool', {'origin': (0, 0, 0)}


def b_still():
    """the still life they are all painting: a draped round table with a glazed jug, a copper bowl of fruit, a candlestick, books and grapes"""
    M, P = Lz(), []
    n, H = 96, 0.86
    def ring(r, z, w):
        return [((r + w * math.sin(k * TAU / n * 11 + 0.8 * math.sin(k * TAU / n * 2))) * math.cos(TAU * k / n), (r + w * math.sin(k * TAU / n * 11 + 0.8 * math.sin(k * TAU / n * 2))) * math.sin(TAU * k / n), z + (0 if z > H - 0.05 else 0.012 * math.sin(k * TAU / n * 11))) for k in range(n)]
    P.append(loft('cl', [ring(0.44, H, 0), ring(0.452, H - 0.004, 0.001), ring(0.458, H - 0.016, 0.004), ring(0.462, H - 0.06, 0.012), ring(0.475, H - 0.2, 0.026), ring(0.495, H - 0.45, 0.036), ring(0.515, 0.16, 0.044), ring(0.53, 0.03, 0.05), ring(0.522, 0.03, 0.05)], M['drape'], closed=True, cap_start=True))
    # the jug, with a handle and a pouring lip
    jug = turned(M, 'glaze', [(0, 0), (0.055, 0), (0.06, 0.008), (0.085, 0.06), (0.09, 0.11), (0.075, 0.17), (0.05, 0.215), (0.046, 0.25), (0.058, 0.285), (0.052, 0.285), (0.04, 0.25), (0, 0.24)], (-0.14, 0.12, H), None, 40)
    P += [jug, tube('jh', [(-0.19, 0.12, H + 0.262), (-0.25, 0.12, H + 0.262), (-0.272, 0.12, H + 0.2), (-0.255, 0.12, H + 0.13), (-0.222, 0.12, H + 0.1)], radius=0.0095, mat=M['glaze'], res=6, bevel_res=4)]
    P.append(turned(M, 'copper', [(0, 0), (0.05, 0), (0.05, 0.012), (0.035, 0.022), (0.09, 0.045), (0.128, 0.085), (0.135, 0.088), (0.128, 0.09), (0.085, 0.052), (0, 0.036)], (0.12, 0.04, H), None, 44))
    ap = lambda m, x, y, z, s=1, r=None: [turned(M, m, [(0, 0.006), (0.012, 0), (0.026, 0.006), (0.036, 0.026), (0.037, 0.042), (0.028, 0.06), (0.012, 0.066), (0.003, 0.058), (0, 0.056)], (x, y, z), r, 24)] + ([] if m != 'apple' else [tube('st', [(x, y, z + 0.056), (x + 0.004, y, z + 0.078)], radius=0.0016, mat=M['dkoak'], res=1, bevel_res=2)])
    for x, y, z, m in ((0.07, 0.03, 0.05, 'apple'), (0.15, 0.09, 0.05, 'apple'), (0.17, 0.0, 0.052, 'lemon'), (0.11, 0.05, 0.095, 'apple')):
        P += ap(m, x, y, H + z)
    P += [turned(M, 'pear', [(0, 0.002), (0.014, 0), (0.032, 0.014), (0.036, 0.034), (0.028, 0.06), (0.015, 0.082), (0.012, 0.096), (0.004, 0.103), (0, 0.103)], (-0.08, -0.12, H + 0.034), RY(82) @ RZ(20), 24)] + ap('apple', 0.02, -0.17, H)
    rng = np.random.default_rng(3)
    for k in range(34):                                      # grapes spilling over the bowl's lip
        t = k / 33
        q = rng.normal(0, 0.016 * (1.15 - t), 3)
        P.append(at(softbox('gr', (0.023, 0.023, 0.025), radius=0.0112, step=0.007, mat=M['grape']), (0.2 + 0.09 * t + q[0], -0.05 - 0.09 * t + q[1], H + max(0.012, 0.095 * (1 - t) ** 1.4 + 0.012 + abs(q[2])))))
    P += [turned(M, 'inlay', [(0, 0), (0.055, 0), (0.058, 0.008), (0.03, 0.02), (0.012, 0.035), (0.02, 0.06), (0.01, 0.08), (0.01, 0.16), (0.018, 0.18), (0.024, 0.2), (0.014, 0.205), (0, 0.205)], (0.06, 0.27, H), None, 30), turned(M, 'pwht', [(0, 0), (0.0115, 0), (0.0115, 0.13), (0.008, 0.138), (0, 0.134)], (0.06, 0.27, H + 0.203), None, 18), pipe(M, 'black', [(0.06, 0.27, H + 0.33), (0.062, 0.27, H + 0.35)], 0.001)]
    for k, m in enumerate(('bk_ox', 'bk_tan')):
        P += [at(rb(M, m, (0.2, 0.14, 0.03), (0, 0, 0), 0.004), (-0.26, -0.05, H + 0.016 + k * 0.031), RZ(28 + k * 17)), at(rb(M, 'paper', (0.193, 0.134, 0.023), (0.006, -0.004, 0), 0.001), (-0.26, -0.05, H + 0.016 + k * 0.031), RZ(28 + k * 17))]
    return P, 'still life', {'origin': (0, 0, 0)}


def b_arack():
    """the studio's rack: canvases filed upright below, a bench top with jars, rolls of paper and a mannequin above"""
    M, P = Lz(), []
    W, Dd, H = 1.9, 0.6, 1.0
    P += [rb(M, 'beech', (W, Dd, 0.035), (0, 0, H - 0.018), 0.006), rb(M, 'beech', (W - 0.04, Dd - 0.02, 0.025), (0, 0, 0.09), 0.004)] + [rb(M, 'beech', (0.05, 0.05, H - 0.035), (s * (W / 2 - 0.035), f * (Dd / 2 - 0.035), (H - 0.035) / 2), 0.005) for s in (-1, 1) for f in (-1, 1)]
    rng = np.random.default_rng(8)
    for k in range(9):
        P.append(rb(M, 'beech', (0.014, Dd - 0.08, 0.85), (-0.8 + k * 0.2, 0, 0.53), 0.003))
    for k in range(26):
        x = -0.86 + k * 0.068
        if min(abs(x - (-0.8 + j * 0.2)) for j in range(9)) < 0.022:
            continue
        h, d = 0.42 + 0.36 * rng.random(), 0.42 + 0.12 * rng.random()
        P += [at(rb(M, 'cotton', (0.022, d, h), (0, 0, 0), 0.002), (x, -(Dd / 2 - d / 2) + 0.03 + 0.04 * rng.random(), 0.105 + h / 2 + 0.004), RY(rng.normal(0, 1.1)))]
    jar = lambda x, y, m, h=0.11, r=0.036: turned(M, m, [(0, 0), (r * 0.95, 0), (r, 0.01), (r, h - 0.012), (r * 0.93, h), (r * 0.85, h), (r * 0.85, 0.012), (0, 0.01)], (x, y, H), None, 24)
    for k, (x, m) in enumerate(((-0.82, 'glaze'), (-0.72, 'copper'), (-0.6, 'pwht'))):
        P.append(jar(x, 0.12, m))
        for q in range(6):
            a = TAU * q / 6
            top = (x + 0.045 * math.cos(a), 0.12 + 0.045 * math.sin(a), H + 0.25 + 0.02 * (q % 3))
            P += [pipe(M, ('beech', 'bk_navy', 'bk_ox')[(q + k) % 3], [(x - 0.01 * math.cos(a), 0.12 - 0.01 * math.sin(a), H + 0.02), top], 0.0036), V.rod(M, 'bk_brown', [top, (top[0] + 0.003 * math.cos(a), top[1] + 0.003 * math.sin(a), top[2] + 0.014), (top[0] + 0.006 * math.cos(a), top[1], top[2] + 0.034)], [0.0045, 0.006, 0.001], 8)]
    for k, m in enumerate(('pblue', 'pred', 'pyel', 'pgrn', 'pwht', 'black')):
        P += [jar(-0.42 + k * 0.085, 0.16, m, 0.085, 0.032), turned(M, 'black', [(0, 0), (0.0335, 0), (0.0335, 0.018), (0, 0.02)], (-0.42 + k * 0.085, 0.16, H + 0.083), None, 24)]
    for k in range(5):
        P.append(at(turned(M, 'paper' if k % 2 else 'cotton', [(0, -0.25), (0.031, -0.25), (0.031, 0.25), (0, 0.25)], (0, 0, 0), RX(90), 24), (0.62 + (k % 3) * 0.064 + (0.032 if k > 2 else 0), 0.0, H + 0.032 + (0.055 if k > 2 else 0))))
    # the jointed wooden mannequin every studio has
    mx, my = 0.30, -0.08
    J = lambda p, r=0.0075: at(softbox('jt', (r * 2, r * 2, r * 2), radius=r * 0.95, step=0.005, mat=M['dkoak']), p)
    B = lambda a, b, r: V.rod(M, 'beech', [np.array(a) + (np.array(b) - np.array(a)) * t for t in (0, 0.15, 0.5, 0.85, 1)], [r * 0.55, r, r * 1.08, r * 0.8, r * 0.45], 12)
    z = H
    P += [turned(M, 'beech', [(0, 0), (0.05, 0), (0.05, 0.012), (0.044, 0.018), (0, 0.018)], (mx, my, z), None, 28), pipe(M, 'chrome', [(mx, my + 0.026, z + 0.018), (mx, my + 0.026, z + 0.16), (mx, my + 0.008, z + 0.166)], 0.002)]
    hip, ch = (mx, my, z + 0.165), (mx, my, z + 0.225)
    P += [B((mx, my, z + 0.148), (mx, my, z + 0.182), 0.022), J((mx, my, z + 0.188)), B((mx, my, z + 0.192), (mx, my, z + 0.255), 0.027), J((mx, my, z + 0.261), 0.006), V.rod(M, 'beech', [(mx, my, z + 0.264), (mx, my - 0.002, z + 0.275), (mx, my - 0.002, z + 0.295), (mx, my, z + 0.314)], [0.007, 0.0155, 0.017, 0.006], 14)]
    for s, kn, an, el, hd in ((-1, (-0.02, -0.03, 0.09), (-0.02, 0.005, 0.022), (-0.06, 0.0, 0.2), (-0.09, -0.03, 0.235)), (1, (0.018, 0.002, 0.088), (0.022, 0.0, 0.022), (0.05, 0.005, 0.205), (0.04, -0.03, 0.165))):
        g = lambda q: (mx + q[0], my + q[1], z + q[2])
        P += [B((mx + s * 0.012, my, z + 0.15), g(kn), 0.0115), J(g(kn)), B(g(kn), g(an), 0.0095), J(g(an), 0.006), B(g(an), (g(an)[0], g(an)[1] - 0.026, z + 0.022), 0.006), J((mx + s * 0.028, my, z + 0.244), 0.0065), B((mx + s * 0.03, my, z + 0.244), g(el), 0.0085), J(g(el), 0.006), B(g(el), g(hd), 0.007), J(g(hd), 0.0055)]
    return P, 'studio rack', {}


B = {'un_seal': b_seal, 'un_settle': b_settle, 'un_pdesk': b_pdesk, 'un_chester': b_chester, 'un_aeasel1': lambda: b_aeasel(1), 'un_aeasel2': lambda: b_aeasel(2), 'un_aeasel3': lambda: b_aeasel(3), 'un_astool': b_astool, 'un_still': b_still, 'un_arack': b_arack}
if __name__ == '__main__':
    V.main(B)
