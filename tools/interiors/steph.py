"""S.T.E.P.H.A.N.I.E.'s house and the lab under it (src/stephIn.js, src/labIn.js furnish them): the pieces only she has. Fronts face -Y; metres.
    .tools/blender.sh -b -t 3 --python tools/interiors/steph.py -- all | st_holo st_core …
House: st_holo st_media st_server st_dock st_case st_lift st_vr   Puppy: st_pupbed st_pupbowl st_puptoys
Lab: st_core st_station st_chamber st_decon st_tank st_scan   Bedrooms: st_bedblue st_bedgreen st_neonblue st_neongreen st_rugblue st_ruggreen st_vanity st_pod st_spockbed st_firebowl
The robot stations hold parts only: the robots themselves wait for his pick (REQUESTS.md).
"""
import os, sys, math, random
import bpy
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dion as DN
from dion import (D, C, U, V, BR, Lz, rb, monitor, keyboard, turned, pipe, letters, at, flat, glow, RX, RY, RZ, TAU, softbox, tube, loft, pbr, ball, cylx, cyly, fab, art_map)

D.MAKE.update({
    'white': lambda: pbr('st_white', asset='Metal049A', tint=(0.86, 0.87, 0.89), mix=0.96, rough=0.32, metal=0.0, normal=0.08, size=512),
    'grey': lambda: pbr('st_grey', asset='Metal049A', tint=(0.34, 0.36, 0.40), rough=0.4, metal=0.7, normal=0.2, size=512),
    'dark': lambda: pbr('st_dark', asset='Metal032', tint=(0.035, 0.038, 0.048), rough=0.42, metal=0.55, normal=0.35, size=512),
    'alu': lambda: pbr('st_alu', asset='Metal049A', tint=(0.74, 0.75, 0.78), rough=0.28, metal=1.0, normal=0.15, size=512),
    'copper': lambda: pbr('st_copper', asset='Metal049A', tint=(0.78, 0.36, 0.20), rough=0.28, metal=1.0, normal=0.15, size=512),
    'pinkl': lambda: glow('st_pinkl', (1.0, 0.42, 0.72), (1.0, 0.22, 0.58), 2.6), 'cyanl': lambda: glow('st_cyanl', (0.5, 0.92, 1.0), (0.18, 0.75, 1.0), 2.4),
    'bluel': lambda: glow('st_bluel', (0.35, 0.62, 1.0), (0.12, 0.38, 1.0), 2.6), 'greenl': lambda: glow('st_greenl', (0.45, 1.0, 0.5), (0.12, 0.95, 0.25), 2.2), 'whitel': lambda: glow('st_whitel', (1, 0.97, 0.93), (1, 0.95, 0.9), 2.4),
    'amberl': lambda: glow('st_amberl', (1.0, 0.7, 0.25), (1.0, 0.55, 0.1), 2.2),
    'holo': lambda: flat('st_holo', (0.35, 0.9, 1.0), 0.3, alpha=0.32, emit=(0.15, 0.7, 1.0), emit_strength=1.1), 'holop': lambda: flat('st_holop', (1.0, 0.5, 0.8), 0.3, alpha=0.4, emit=(1.0, 0.25, 0.6), emit_strength=1.2),
    'glassc': lambda: flat('st_glass', (0.82, 0.92, 0.96), 0.04, alpha=0.12), 'gel': lambda: flat('st_gel', (0.30, 0.95, 0.45), 0.15, alpha=0.5, emit=(0.08, 0.6, 0.18), emit_strength=0.6),
    'plasma': lambda: glow('st_plasma', (1.0, 0.55, 0.85), (1.0, 0.2, 0.62), 3.4), 'liquid': lambda: flat('st_liquid', (0.25, 0.75, 0.9), 0.05, alpha=0.35, emit=(0.05, 0.35, 0.5), emit_strength=0.4),
    'pinkf': fab('stpink', (0.80, 0.24, 0.44), 0.95), 'cream': fab('stcream', (0.80, 0.74, 0.66), 0.95), 'bluef': fab('stblue', (0.10, 0.30, 0.78), 0.9), 'greenf': fab('stgreen', (0.12, 0.52, 0.20), 0.9),
    'bone': lambda: flat('st_bone', (0.88, 0.82, 0.70), 0.6), 'wick': lambda: pbr('st_wicker', asset='Wood049', tint=(0.52, 0.36, 0.20), mix=0.6, rough=0.8, normal=1.4, size=512), 'kib': lambda: flat('st_kibble', (0.28, 0.14, 0.06), 0.9),
    'leaf': lambda: flat('st_leaf', (0.10, 0.42, 0.14), 0.5), 'leaf2': lambda: flat('st_leaf2', (0.36, 0.16, 0.52), 0.5), 'stone': lambda: pbr('st_stone', asset='Concrete034', tint=(0.16, 0.13, 0.12), mix=0.85, rough=0.8, normal=0.9, size=512),
    'flamel': lambda: glow('st_flame', (1.0, 0.55, 0.15), (1.0, 0.45, 0.08), 3.0), 'hazard': lambda: flat('st_hazard', (0.95, 0.66, 0.05), 0.5),
})
ring = lambda M, m, R, r, loc, rot=None, n=64: at(C.lathe('ring', [(R + r * math.cos(a), r * math.sin(a)) for a in [k * TAU / 12 for k in range(13)]], segs=n, mat=M[m]), loc, rot)
circ = lambda R, z, n=48, a0=0.0, a1=TAU, cx=0.0, cy=0.0: [(cx + R * math.cos(a0 + (a1 - a0) * k / n), cy + R * math.sin(a0 + (a1 - a0) * k / n), z) for k in range(n + 1)]


def tall(M, m, outline, z0, z1, bev=0.02):
    """a prism on a floor outline [(x, y)] with eased top and bottom edges"""
    cx, cy = sum(p[0] for p in outline) / len(outline), sum(p[1] for p in outline) / len(outline)
    f = lambda k, z: [(cx + (x - cx) * k, cy + (y - cy) * k, z) for x, y in outline]
    e = 1 - bev
    o = loft('prism', [f(e, z0), f(1, z0 + bev), f(1, z1 - bev), f(e, z1)], M[m], cap_start=True, cap_end=True)
    C.smooth_by_angle(o, 40)
    C.uv_box(o, 1.0)
    return o


# ================================================================ the house
def b_holo():
    """the hologram table: her land and the lake, the house standing on it, turning rings of light"""
    M, P = Lz(), []
    P += [turned(M, 'dark', [(0, 0), (0.42, 0), (0.44, 0.03), (0.30, 0.12), (0.22, 0.4), (0.28, 0.68), (0.62, 0.8), (0.62, 0.84), (0, 0.84)], segs=56), turned(M, 'white', [(0.5, 0.80), (0.86, 0.82), (0.92, 0.86), (0.92, 0.92), (0.88, 0.95), (0.74, 0.95), (0.72, 0.93), (0.5, 0.93)], segs=72),
          turned(M, 'lacq', [(0, 0.925), (0.73, 0.925)], segs=60), ring(M, 'pinkl', 0.895, 0.008, (0, 0, 0.90)), ring(M, 'cyanl', 0.735, 0.006, (0, 0, 0.947)), ring(M, 'pinkl', 0.35, 0.008, (0, 0, 0.09))]
    R = random.Random(3)
    n = 26
    vs, fs = [], []
    h = lambda x, y: 0.06 * math.exp(-((x + .35) ** 2 + (y - .3) ** 2) * 9) + 0.05 * math.sin(x * 5) * math.cos(y * 4) * 0.5 - 0.05 * math.exp(-((x - .1) ** 2 + (y - .38) ** 2) * 16)
    for j in range(n + 1):
        for i in range(n + 1):
            x, y = -0.66 + 1.32 * i / n, -0.66 + 1.32 * j / n
            k = min(1, 0.68 / max(1e-6, math.hypot(x, y)))
            vs.append((x * k, y * k, 1.06 + h(x * k, y * k)))
    for j in range(n):
        for i in range(n):
            a = j * (n + 1) + i
            fs.append((a, a + 1, a + n + 2, a + n + 1))
    P.append(C.mesh_obj('land', vs, fs, M['holo'], smooth=True))
    for j in range(0, n + 1, 2):
        P.append(pipe(M, 'cyanl', [vs[j * (n + 1) + i] for i in range(n + 1)], 0.0011))
        P.append(pipe(M, 'cyanl', [vs[i * (n + 1) + j] for i in range(n + 1)], 0.0011))
    for z, a, b, m in ((1.13, 0.23, 0.14, 'holop'), (1.17, 0.22, 0.13, 'holop'), (1.21, 0.12, 0.09, 'holop')):
        P.append(loft('fl', [C.superellipse(a, b, 3.2, 40, 0, -0.12, z + d) for d in (0, 0.012)], M[m], cap_start=True, cap_end=True))
    P += [rb(M, 'holo', (0.36, 0.2, 0.09), (0, -0.12, 1.15), 0.01), turned(M, 'holop', [(0.045, 0), (0.045, 0.02), (0.032, 0.045), (0, 0.055)], (0.13, -0.12, 1.185), segs=24)]
    for k in range(16):
        a, d = R.random() * TAU, 0.3 + 0.32 * R.random()
        x, y = d * math.cos(a), d * math.sin(a)
        P.append(turned(M, 'holo', [(0.0, 0.03), (0.022, 0.035), (0.026, 0.06), (0.0, 0.11)], (x, y, 1.05 + h(x, y)), segs=8))
    P += [ring(M, 'cyanl', 0.6, 0.003, (0, 0, 1.42), RX(12)), ring(M, 'pinkl', 0.45, 0.003, (0, 0, 1.52), RX(-16))]
    return P, "The hologram table: her land, the lake and the house in light", {}


def b_media():
    """the smart wall: a 3.4 m screen between lit niches, slatted ash, a floating bench, speakers"""
    M, P = Lz(), []

    def scene(u, v):
        s = np.stack([0.95 - 0.55 * v, 0.45 - 0.1 * v + 0.1 * np.sin(v * 9), 0.62 + 0.2 * v], -1)
        for k, (b, c) in enumerate(((0.52, (0.42, 0.24, 0.50)), (0.42, (0.24, 0.14, 0.38)), (0.33, (0.10, 0.07, 0.22)))):
            m = v < b + 0.06 * np.sin(u * (7 + 5 * k) + k * 2) + 0.025 * np.sin(u * (23 + 9 * k))
            s[m] = c
        w = v < 0.24
        s[w] = (np.stack([0.75 - 0.6 * (0.24 - v) * 3, 0.35 - 0.2 * (0.24 - v) * 3, 0.55 + 0 * v], -1) * (0.8 + 0.2 * np.sin(v * 420 + np.sin(u * 40)))[..., None])[w]
        s[(u - 0.68) ** 2 * 3 + (v - 0.66) ** 2 < 0.006] = (1, 0.93, 0.8)
        return np.clip(s, 0, 1)
    t = art_map('st_dusk', scene, 1024)
    M_scr = pbr('st_mediascreen', rough=0.15, maps={'Color': t}, normal_tex=False, rough_tex=False, emit=(0.5, 0.3, 0.42), emit_strength=0.35, hero=True)
    P.append(rb(M, 'dark', (5.2, 0.06, 2.95), (0, -0.03, 1.48), 0.006))
    n = 24
    for s in (-1, 1):
        for k in range(12):
            P.append(rb(M, 'walnut', (0.036, 0.03, 2.9), (s * (1.82 + k * 0.064), -0.075, 1.48), 0.004))
    P += [rb(M, 'lacq', (3.46, 0.05, 1.98), (0, -0.095, 1.66), 0.012)]
    q = C.mesh_obj('scr', [(-1.7, -0.122, 0.70), (1.7, -0.122, 0.70), (1.7, -0.122, 2.62), (-1.7, -0.122, 2.62)], [(0, 1, 2, 3)], M_scr)
    uv = (q.data.uv_layers or [q.data.uv_layers.new(name='UVMap')])[0] if len(q.data.uv_layers) else q.data.uv_layers.new(name='UVMap')
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[i].uv = c
    P.append(q)
    P += [rb(M, 'white', (4.9, 0.44, 0.07), (0, -0.25, 0.42), 0.02), rb(M, 'white', (4.9, 0.42, 0.22), (0, -0.24, 0.27), 0.02), pipe(M, 'pinkl', [(-2.42, -0.42, 0.145), (2.42, -0.42, 0.145)], 0.009)]
    for x in (-1.62, -0.81, 0, 0.81, 1.62):
        P.append(rb(M, 'dark', (0.004, 0.006, 0.2), (x, -0.452, 0.27), 0.001))
    for s in (-1, 1):
        for z in (0.95, 1.55, 2.15):
            P += [rb(M, 'white', (0.62, 0.26, 0.035), (s * 2.24 - s * 0.02, -0.21, z), 0.01), pipe(M, 'pinkl', [(s * 1.95, -0.325, z - 0.021), (s * 2.5, -0.325, z - 0.021)], 0.004)]
        P += U.spines(M, s * 2.22 - 0.26, s * 2.22 + 0.1, -0.12, 0.968, 0.24, 5 + s, 0.17)
        P += [turned(M, 'pearl', [(0, 0), (0.05, 0), (0.09, 0.1), (0.05, 0.22), (0.035, 0.27), (0.05, 0.3), (0.04, 0.3), (0.025, 0.27)], (s * 2.3, -0.21, 1.568), segs=30), ball(M, 'copper', 0.075, (s * 2.12, -0.21, 2.243)), ball(M, 'pearl', 0.05, (s * 2.32, -0.22, 2.218))]
        P += [softbox('spk', (0.2, 0.2, 0.3), radius=0.05, step=0.05, mat=M['foam'], loc=(s * 1.35, -0.25, 0.61)), ring(M, 'alu', 0.07, 0.006, (s * 1.35, -0.352, 0.62), RX(90), 32)]
    P += [rb(M, 'lacq', (1.1, 0.1, 0.065), (0, -0.3, 0.49), 0.02)]
    return P, "The smart wall: a 3.4 m screen, lit niches, a floating bench", {}


def b_server():
    """the house's brain: three racks behind glass, blades and lights, cooling pipes over the top"""
    M, P, R = Lz(), [], random.Random(6)
    P += [rb(M, 'dark', (2.5, 0.85, 0.1), (0, 0, 0.05), 0.015), rb(M, 'dark', (2.5, 0.85, 0.12), (0, 0, 2.16), 0.015)]
    for k in range(4):
        P.append(rb(M, 'white', (0.06, 0.85, 2.1), (-1.22 + k * 0.813, 0, 1.1), 0.012))
    for k in range(3):
        x = -0.813 + k * 0.813
        P.append(rb(M, 'dark', (0.75, 0.6, 2.0), (x, 0.08, 1.1), 0.01))
        z = 0.2
        while z < 1.98:
            h = R.choice((0.045, 0.045, 0.09, 0.135))
            P.append(rb(M, R.choice(('grey', 'dark', 'grey')), (0.66, 0.03, h - 0.006), (x, -0.235, z + h / 2), 0.003))
            if h < 0.05:
                for j in range(8):
                    P.append(rb(M, R.choice(('cyanl', 'cyanl', 'greenl', 'pinkl', 'dark')), (0.014, 0.006, 0.008), (x - 0.28 + j * 0.03, -0.252, z + h / 2), 0.001))
            else:
                for j in range(9):
                    P.append(rb(M, 'dark', (0.05, 0.008, h - 0.03), (x - 0.27 + j * 0.067, -0.252, z + h / 2), 0.002))
                P.append(rb(M, 'pinkl', (0.012, 0.006, h - 0.04), (x + 0.31, -0.252, z + h / 2), 0.001))
            z += h
        P += [rb(M, 'glassc', (0.74, 0.012, 1.98), (x, -0.4, 1.1), 0.003), rb(M, 'alu', (0.02, 0.03, 0.3), (x + 0.31, -0.42, 1.1), 0.006), pipe(M, 'copper', [(x - 0.2, 0.2, 2.2), (x - 0.2, 0.2, 2.4), (x + 0.1, 0.2, 2.46), (1.2, 0.2, 2.46)], 0.022, True)]
        for j in range(5):
            P.append(pipe(M, R.choice(('pinkf', 'bluef', 'char')), [(x - 0.25 + j * 0.02, -0.25, 1.9 - j * 0.3), (x - 0.33, -0.31, 1.7 - j * 0.25), (x - 0.33, -0.31, 1.2 - j * 0.2), (x - 0.22, -0.25, 0.9 - j * 0.12)], 0.005, True))
    P += [pipe(M, 'cyanl', [(-1.24, -0.43, 0.115), (1.24, -0.43, 0.115)], 0.006)]
    return P, "The house's computers: three glass-front racks", {}


def b_dock():
    """where Kayla charges: a pad on the floor, a back plate with a cradle, a ring of light over it"""
    M, P = Lz(), []
    P += [turned(M, 'white', [(0, 0.06), (0.46, 0.06), (0.52, 0.045), (0.55, 0), (0, 0)], (0, -0.1, 0), segs=60), ring(M, 'pinkl', 0.43, 0.009, (0, -0.1, 0.062)), turned(M, 'dark', [(0, 0.066), (0.3, 0.066), (0.31, 0.06)], (0, -0.1, 0), segs=48)]
    out = [(x, y) for x, y in ((-0.45, 0.44), (0.45, 0.44), (0.45, 0.36), (0.3, 0.27), (0, 0.24), (-0.3, 0.27), (-0.45, 0.36))]
    P.append(tall(M, 'white', out, 0.02, 2.2, 0.03))
    P += [rb(M, 'dark', (0.34, 0.05, 1.5), (0, 0.24, 1.15), 0.03), rb(M, 'copper', (0.05, 0.03, 0.16), (-0.06, 0.205, 1.2), 0.008), rb(M, 'copper', (0.05, 0.03, 0.16), (0.06, 0.205, 1.2), 0.008), rb(M, 'cyanl', (0.18, 0.01, 0.24), (0, 0.212, 1.62), 0.01)]
    for s in (-1, 1):
        P.append(pipe(M, 'pinkl', [(s * 0.36, 0.29, 0.12), (s * 0.36, 0.29, 2.1)], 0.008))
        P.append(pipe(M, 'alu', [(s * 0.2, 0.24, 1.0), (s * 0.3, 0.05, 1.0), (s * 0.27, -0.08, 1.0)], 0.018, True))
    P += [pipe(M, 'white', [(0, 0.36, 2.15), (0, 0.3, 2.34), (0, -0.1, 2.36)], 0.035, True), ring(M, 'white', 0.36, 0.035, (0, -0.1, 2.36)), ring(M, 'pinkl', 0.36, 0.012, (0, -0.1, 2.328))]
    return P, "The robot's charging dock", {}


def b_case():
    """the bookcase that is a door: books, a lamp, her red book on the third shelf; a hair of pink light at its edge gives it away"""
    M, P = Lz(), []
    W, H, Dp = 1.7, 2.75, 0.4
    P += [rb(M, 'walnut', (W, 0.03, H), (0, Dp / 2 - 0.015, H / 2), 0.004)] + [rb(M, 'walnut', (0.05, Dp, H), (s * (W / 2 - 0.025), 0, H / 2), 0.006) for s in (-1, 1)] + [rb(M, 'walnut', (W, Dp + 0.03, 0.06), (0, -0.01, H - 0.03), 0.01), rb(M, 'walnut', (W, Dp, 0.12), (0, 0, 0.06), 0.006)]
    zs = (0.12, 0.56, 0.98, 1.40, 1.82, 2.24)
    for z in zs[1:]:
        P.append(rb(M, 'walnut', (W - 0.1, Dp - 0.03, 0.03), (0, 0, z), 0.004))
    for i, z in enumerate(zs):
        a = (-0.78, 0.78) if i in (0, 5) else (-0.78, 0.25) if i % 2 else (-0.3, 0.78)
        P += U.spines(M, a[0], a[1], 0.02, z + 0.016, 0.33, 11 + i, 0.21)
    P += [rb(M, 'wine', (0.045, 0.22, 0.27), (0.36, -0.045, 1.555), 0.006), rb(M, 'brassb', (0.03, 0.004, 0.05), (0.36, -0.157, 1.6), 0.002)]
    P += [ball(M, 'copper', 0.09, (0.55, 0, 0.665)), turned(M, 'pearl', [(0, 0), (0.06, 0), (0.08, 0.1), (0.04, 0.2), (0.05, 0.23), (0.03, 0.23)], (-0.55, 0, 1.0), segs=28), turned(M, 'pearl', [(0, 0), (0.05, 0), (0.05, 0.02), (0.012, 0.03), (0.012, 0.16), (0, 0.16)], (-0.55, 0, 1.836), segs=24), turned(M, 'warml', [(0.05, 0.15), (0.075, 0.15), (0.05, 0.24), (0.045, 0.24)], (-0.55, 0, 1.836), segs=24)]
    P += [pipe(M, 'pinkl', [(W / 2 + 0.006, 0.0, 0.02), (W / 2 + 0.006, 0.0, H - 0.05)], 0.004)]
    # the arc its corner has worn into the floor
    P.append(pipe(M, 'brassb', [(-W / 2 + (W - 0.05) * math.cos(a), Dp / 2 - (W - 0.05) * math.sin(a), 0.002) for a in [k / 14 * 1.1 for k in range(15)]], 0.003))
    return P, "The bookcase that hides the elevator", {}


def b_lift():
    """the elevator car: a round glass cabin, a lit floor, a panel with two buttons, rails"""
    M, P = Lz(), []
    R = 1.0
    P += [turned(M, 'white', [(0, 0.05), (R - 0.05, 0.05), (R, 0.03), (R, 0), (0, 0)], segs=64), ring(M, 'pinkl', R - 0.14, 0.009, (0, 0, 0.052)), turned(M, 'white', [(0, 2.62), (R - 0.02, 2.62), (R + 0.02, 2.66), (R + 0.02, 2.8), (R - 0.1, 2.86), (0, 2.86)], segs=64), ring(M, 'whitel', R - 0.2, 0.014, (0, 0, 2.614)), ring(M, 'pinkl', 0.35, 0.01, (0, 0, 2.614))]
    a0, a1 = math.radians(-90 + 40), math.radians(270 - 40)
    g = loft('gl', [circ(R - 0.03, z, 60, a0, a1) for z in (0.05, 2.64)], M['glassc'], closed=False)
    P.append(g)
    for a in (a0, a1):
        P.append(pipe(M, 'alu', [((R - 0.03) * math.cos(a), (R - 0.03) * math.sin(a), 0.03), ((R - 0.03) * math.cos(a), (R - 0.03) * math.sin(a), 2.66)], 0.03))
    for b in (30, 90, 150):
        a = math.radians(b)
        P.append(pipe(M, 'alu', [((R - 0.01) * math.cos(a), (R - 0.01) * math.sin(a), 0.03), ((R - 0.01) * math.cos(a), (R - 0.01) * math.sin(a), 2.66)], 0.018))
    P.append(pipe(M, 'alu', circ(R - 0.1, 0.95, 40, math.radians(-10), math.radians(190)), 0.02))
    P += [at(rb(M, 'dark', (0.18, 0.05, 0.42), (0, 0, 0), 0.02), (0.72, -0.3, 1.25), RZ(-68)), at(cyly(M, 'pinkl', 0.032, 0.02, (0, -0.028, 0.08)), (0.72, -0.3, 1.25), RZ(-68)), at(cyly(M, 'cyanl', 0.032, 0.02, (0, -0.028, -0.06)), (0.72, -0.3, 1.25), RZ(-68))]
    return P, "The elevator down to the lab", {}


def b_vr():
    """the VR deck: a dished running surface, a waist ring on two arms, the headset and gloves waiting on it"""
    M, P = Lz(), []
    P += [turned(M, 'dark', [(0, 0.05), (0.5, 0.07), (0.74, 0.14), (0.8, 0.17)], segs=64), turned(M, 'white', [(0.8, 0.17), (0.88, 0.17), (0.96, 0.1), (0.98, 0), (0.7, 0)], segs=64), ring(M, 'cyanl', 0.84, 0.008, (0, 0, 0.174)), ring(M, 'pinkl', 0.45, 0.004, (0, 0, 0.07)), ring(M, 'pinkl', 0.22, 0.004, (0, 0, 0.058))]
    for s in (-1, 1):
        P.append(tube('arm', [(s * 0.9, 0, 0.1), (s * 0.94, 0, 0.5), (s * 0.78, 0, 0.92), (s * 0.44, 0, 0.98)], radius=0.035, mat=M['white']))
    P += [ring(M, 'dark', 0.4, 0.045, (0, 0, 0.99)), ring(M, 'cyanl', 0.4, 0.006, (0, 0, 1.036))]
    P += [softbox('hs', (0.2, 0.11, 0.11), radius=0.04, step=0.03, mat=M['white'], loc=(-0.08, -0.4, 1.09)), rb(M, 'lacq', (0.175, 0.012, 0.085), (-0.08, -0.455, 1.09), 0.02), ring(M, 'char', 0.09, 0.012, (-0.08, -0.32, 1.1), RX(12), 32)]
    for x in (0.14, 0.24):
        P += [softbox('gl', (0.08, 0.13, 0.045), radius=0.02, step=0.02, mat=M['char'], loc=(x, -0.38, 1.055)), rb(M, 'cyanl', (0.03, 0.04, 0.004), (x, -0.36, 1.08), 0.002)]
    P += [pipe(M, 'white', [(0, 0.94, 0.05), (0, 0.98, 1.6), (0, 0.85, 2.3), (0, 0.3, 2.4)], 0.035, True), pipe(M, 'char', [(0, 0.3, 2.4), (0, 0.1, 2.1), (-0.02, -0.1, 1.6), (-0.06, -0.25, 1.16)], 0.007, True)]
    return P, "The VR running deck", {}


# ================================================================ the puppy
def b_pupbed():
    M, P = Lz(), []
    P += [turned(M, 'wick', [(0.36, 0.0), (0.44, 0.01), (0.47, 0.08), (0.46, 0.15), (0.42, 0.17), (0.38, 0.14), (0.36, 0.06)], segs=60)]
    for z in (0.03, 0.06, 0.09, 0.12):
        P.append(tube('w', [((0.468 + 0.006 * math.sin(k * 1.57)) * math.cos(k * TAU / 90), (0.468 + 0.006 * math.sin(k * 1.57)) * math.sin(k * TAU / 90), z) for k in range(90)], radius=0.009, mat=M['wick'], closed=True, res=2, bevel_res=2))
    prof = lambda a: 0.085 if not (-2.2 < a < -0.95) else 0.05
    rg = []
    for k in range(61):
        a = -math.pi + k * TAU / 60
        r = prof(a)
        rg.append([((0.36 + r * math.cos(b)) * math.cos(a), (0.36 + r * math.cos(b)) * math.sin(a), 0.16 + r * math.sin(b) * 0.95 + 0.004 * math.sin(k * 2)) for b in [j * TAU / 14 for j in range(14)]])
    o = loft('bol', rg, M['cream'])
    C.uv_box(o, 0.4)
    P += [o, C.softbox('cu', (0.62, 0.6, 0.14), radius=0.06, step=0.05, mat=M['pinkf'], loc=(0, 0, 0.13)), softbox('bl', (0.3, 0.24, 0.035), radius=0.015, step=0.03, mat=M['bluef'], loc=(0.14, 0.08, 0.215))]
    P += [rb(M, 'bone', (0.1, 0.012, 0.035), (0, -0.485, 0.1), 0.006)] + [ball(M, 'bone', 0.02, (s * 0.052, -0.485, 0.1 + q), 14) for s in (-1, 1) for q in (-0.014, 0.014)]
    return P, "The puppy's bed", {}


def b_pupbowl():
    """his bowls in a stand, and the feeder that fills them on time"""
    M, P, R = Lz(), [], random.Random(4)
    P += [softbox('st', (0.66, 0.3, 0.1), radius=0.03, step=0.05, mat=M['white'], loc=(0, 0, 0.055)), pipe(M, 'pinkl', [(-0.3, -0.153, 0.05), (0.3, -0.153, 0.05)], 0.004)]
    for x, m in ((-0.16, 'kib'), (0.16, 'liquid')):
        P += [turned(M, 'chrome', [(0, 0.06), (0.08, 0.062), (0.1, 0.11), (0.112, 0.118), (0.118, 0.108)], (x, -0.02, 0), segs=36), turned(M, m, [(0, 0.098), (0.094, 0.096)], (x, -0.02, 0), segs=24)]
    for k in range(40):
        a, d = R.random() * TAU, 0.08 * math.sqrt(R.random())
        P.append(ball(M, 'kib', 0.009, (-0.16 + d * math.cos(a), -0.02 + d * math.sin(a), 0.103), 8))
    P += [turned(M, 'white', [(0, 0.1), (0.085, 0.1), (0.09, 0.12), (0.09, 0.2), (0.0, 0.2)], (-0.16, 0.2, 0), segs=36), turned(M, 'glassc', [(0.086, 0.2), (0.086, 0.42)], (-0.16, 0.2, 0), segs=36), turned(M, 'kib', [(0, 0.2), (0.08, 0.2), (0.08, 0.34), (0, 0.36)], (-0.16, 0.2, 0), segs=24), turned(M, 'white', [(0.09, 0.42), (0.092, 0.44), (0.07, 0.47), (0, 0.475), (0, 0.42)], (-0.16, 0.2, 0), segs=36), rb(M, 'white', (0.08, 0.14, 0.05), (-0.16, 0.12, 0.15), 0.02), rb(M, 'cyanl', (0.05, 0.004, 0.02), (-0.16, 0.108, 0.185), 0.002)]
    return P, "The puppy's bowls and feeder", {}


def b_puptoys():
    M, P, R = Lz(), [], random.Random(8)
    P += [turned(M, 'wick', [(0, 0.01), (0.16, 0.01), (0.2, 0.2), (0.21, 0.21), (0.2, 0.22), (0.185, 0.2), (0.15, 0.03), (0, 0.03)], segs=44)]
    for z in (0.05, 0.09, 0.13, 0.17):
        r = 0.166 + (z - 0.01) * 0.2
        P.append(tube('w', [((r + 0.005 * math.sin(k * 1.57)) * math.cos(k * TAU / 72), (r + 0.005 * math.sin(k * 1.57)) * math.sin(k * TAU / 72), z) for k in range(72)], radius=0.008, mat=M['wick'], closed=True, res=2, bevel_res=2))

    def bone(m, loc, rot, s=1.0):
        o = [tube('b', [(-0.08 * s, 0, 0), (0, 0, 0.004), (0.08 * s, 0, 0)], radius=0.018 * s, mat=M[m])] + [ball(M, m, 0.025 * s, (q * 0.088 * s, t * 0.02 * s, 0), 16) for q in (-1, 1) for t in (-1, 1)]
        return [at(k, loc, rot) for k in o]
    P += bone('bone', (0.04, 0.02, 0.24), RY(-35) @ RZ(30)) + bone('pinkf', (0.4, -0.12, 0.028), RZ(35))
    P += [ball(M, 'greenf', 0.06, (-0.07, 0.03, 0.2)), ball(M, 'pinkf', 0.05, (0.06, -0.08, 0.2)), ball(M, 'hazard', 0.055, (-0.36, -0.2, 0.055)), ring(M, 'bluef', 0.075, 0.02, (0.33, 0.2, 0.022), None, 36)]
    P.append(tube('rope', [(-0.45, 0.16, 0.02), (-0.36, 0.1, 0.02), (-0.28, 0.2, 0.024), (-0.2, 0.26, 0.02)], radius=0.016, mat=M['cream']))
    for q in ((-0.45, 0.16), (-0.2, 0.26)):
        P.append(ball(M, 'cream', 0.032, (*q, 0.03), 16))
    # a stuffed duck, half out of the basket
    P += [softbox('d', (0.16, 0.11, 0.1), radius=0.045, step=0.03, mat=M['hazard'], loc=(-0.08, -0.08, 0.27)), ball(M, 'hazard', 0.045, (-0.15, -0.09, 0.35)), softbox('bk', (0.05, 0.035, 0.015), radius=0.007, step=0.01, mat=M['orangeb'], loc=(-0.205, -0.095, 0.345)), ball(M, 'lacq', 0.007, (-0.178, -0.125, 0.365), 10)]
    return P, "The puppy's toys", {}


# the puppy himself: a cream-and-caramel fluff ball in four pieces, so pup.js can move them (body, head, one leg used four times, tail)
def fur(name, rings, m, seed, amp=0.006):
    """a soft body through superellipse rings [(y, z, rx, rz)], its surface broken into tufts"""
    R = random.Random(seed)
    n = 40
    rg = []
    rr = []
    for a, b in zip(rings, rings[1:]):                       # smooth it: 6 rings between two given ones
        for k in range(6):
            t = k / 6
            t = t * t * (3 - 2 * t) * 0.5 + t * 0.5
            rr.append([p + (q - p) * t for p, q in zip(a, b)])
    rr.append(list(rings[-1]))
    for i, (y, z, rx, rz) in enumerate(rr):
        rg.append([((rx + amp * math.sin(j * 7.3 + i * 2.1) * math.sin(i * 3.7 + j) + amp * (R.random() - 0.5)) * math.cos(j * TAU / n), y - amp * 1.4 * R.random(), z + (rz + amp * math.sin(j * 5.1 - i * 2.7) + amp * (R.random() - 0.5)) * math.sin(j * TAU / n)) for j in range(n)])
    o = loft(name, rg, m, cap_start=True, cap_end=True)
    C.uv_box(o, 0.12)
    return o


D.MAKE.update({'furc': fab('pupcream', (0.80, 0.66, 0.46), 1.0, 1.6), 'furb': fab('pupcaramel', (0.52, 0.27, 0.10), 1.0, 1.6), 'nose': lambda: flat('st_nose', (0.015, 0.012, 0.012), 0.25, coat=1.0), 'tongue': lambda: flat('st_tongue', (0.80, 0.22, 0.28), 0.4)})


def b_pupbody():
    M = Lz()
    P = [fur('body', [(-0.150, 0.215, 0.02, 0.02), (-0.135, 0.212, 0.062, 0.066), (-0.08, 0.2, 0.088, 0.092), (0.0, 0.192, 0.082, 0.084), (0.09, 0.19, 0.088, 0.088), (0.14, 0.192, 0.064, 0.064), (0.158, 0.194, 0.02, 0.02)], M['furc'], 1),
         fur('sad', [(-0.05, 0.226, 0.03, 0.02), (-0.03, 0.226, 0.072, 0.056), (0.03, 0.22, 0.078, 0.064), (0.1, 0.222, 0.066, 0.060), (0.125, 0.222, 0.03, 0.02)], M['furb'], 2),
         at(ring(M, 'pinkf', 0.071, 0.009, (0, 0, 0)), (0, -0.132, 0.232), RX(62)), at(turned(M, 'brassb', [(0, 0), (0.015, 0), (0.015, 0.004), (0, 0.004)], segs=20), (0, -0.186, 0.176), RX(80))]
    return P, "The puppy's body", {'origin': (0, 0, 0)}


def b_puphead():
    """origin at the neck"""
    M = Lz()
    P = [fur('head', [(0.045, 0.045, 0.02, 0.02), (0.03, 0.05, 0.062, 0.06), (-0.02, 0.062, 0.084, 0.078), (-0.065, 0.058, 0.074, 0.066), (-0.09, 0.045, 0.046, 0.04), (-0.125, 0.034, 0.036, 0.030), (-0.148, 0.034, 0.028, 0.024), (-0.158, 0.034, 0.008, 0.008)], M['furc'], 3, 0.004)]
    P += [softbox('n', (0.03, 0.02, 0.02), radius=0.009, step=0.006, mat=M['nose'], loc=(0, -0.158, 0.046)), softbox('t', (0.022, 0.03, 0.007), radius=0.003, step=0.006, mat=M['tongue'], loc=(0, -0.14, 0.008))]
    for s in (-1, 1):
        P += [ball(M, 'nose', 0.0135, (s * 0.036, -0.083, 0.083), 20), ball(M, 'pearl', 0.0035, (s * 0.033, -0.095, 0.089), 8)]
        P.append(fur('br', [(-0.09, 0.106, 0.004, 0.003), (-0.08, 0.108, 0.013, 0.005), (-0.068, 0.110, 0.004, 0.003)], M['furb'], 5, 0.001))
        P[-1].location.x += s * 0.036
        # an ear that folds down the side of the head
        rg = []
        for i in range(12):
            t = i / 11
            w = 0.036 * math.sin(math.pi * (0.16 + 0.8 * t)) + 0.004
            x, z = s * (0.058 + 0.044 * math.sin(t * 2.2)), 0.112 - 0.112 * t ** 1.25
            rg.append([(x + s * 0.010 * math.cos(b) + 0.002 * math.sin(i * 5 + b * 3), -0.005 + 0.012 * t + w * math.sin(b), z) for b in [j * TAU / 18 for j in range(18)]])
        o = loft('ear', rg, M['furb'], cap_start=True, cap_end=True)
        C.uv_box(o, 0.12)
        P.append(o)
    return P, "The puppy's head", {'origin': (0, 0, 0)}


def b_pupleg():
    """origin at the hip, reaching down .15"""
    M = Lz()
    f = lambda n, rr, m, sd: at(fur(n, rr, M[m], sd, 0.003), (0, 0, 0), RX(90))
    # a loft down -z: rings given along y then stood up
    P = [f('leg', [(-0.03, 0, 0.02, 0.02), (-0.015, 0, 0.034, 0.038), (0.03, 0, 0.033, 0.035), (0.08, 0, 0.025, 0.026), (0.115, 0, 0.026, 0.028), (0.128, 0, 0.018, 0.018)], 'furc', 7), softbox('paw', (0.056, 0.074, 0.036), radius=0.016, step=0.012, mat=M['furc'], loc=(0, -0.011, -0.131))]
    P += [rb(M, 'furb', (0.004, 0.018, 0.012), (x, -0.045, -0.132), 0.0015) for x in (-0.011, 0.011)]
    return P, "A puppy leg", {'origin': (0, 0, 0)}


def b_puptail():
    M = Lz()
    pts = [(0, 0.17 * t, 0.10 * t + 0.09 * t * t) for t in [k / 14 for k in range(15)]]
    R = random.Random(9)
    rg = []
    for i, (x, y, z) in enumerate(pts):
        r = 0.013 + 0.024 * math.sin(math.pi * min(1, 0.12 + i / 15)) ** 0.8
        rg.append([(r * math.cos(b) + 0.004 * R.random(), y + r * 0.6 * math.sin(b), z - r * 0.75 * math.sin(b) + 0.004 * R.random()) for b in [j * TAU / 16 for j in range(16)]])
    o = loft('tail', rg, M['furc'], cap_start=True, cap_end=True)
    C.uv_box(o, 0.12)
    return [o], "The puppy's tail", {'origin': (0, 0, 0)}


# ================================================================ the lab
def b_core():
    """the reactor under the house: a column of pink plasma held between coils, on a stepped base with a rail"""
    M, P = Lz(), []
    P += [turned(M, 'dark', [(0, 0.3), (2.0, 0.3), (2.05, 0.26), (2.05, 0.18), (2.4, 0.16), (2.45, 0.12), (2.45, 0)], segs=72), ring(M, 'pinkl', 2.06, 0.012, (0, 0, 0.22)), ring(M, 'cyanl', 2.46, 0.01, (0, 0, 0.07)), turned(M, 'white', [(0.6, 0.3), (1.15, 0.3), (1.2, 0.36), (1.12, 0.72), (0.86, 0.95), (0.6, 1.0)], segs=64)]
    P.append(turned(M, 'white', [(0.6, 3.75), (0.86, 3.8), (1.14, 4.05), (1.2, 4.4), (1.15, 4.5), (0, 4.5)], segs=64))
    pl = [(0.0, 0.7)] + [(0.24 + 0.10 * math.sin(k * 0.9) * math.sin(k / 24 * math.pi), 0.95 + k * 0.118) for k in range(25)] + [(0, 3.95)]
    P += [turned(M, 'plasma', pl, segs=40), turned(M, 'glassc', [(0.62, 0.98), (0.62, 3.78)], segs=60)]
    for k in range(7):
        z = 1.2 + k * 0.39
        P += [ring(M, 'copper', 0.74, 0.05, (0, 0, z), None, 60), ring(M, 'dark', 0.74, 0.018, (0, 0, z + 0.075), None, 48)]
    for k in range(4):
        a = math.radians(45 + 90 * k)
        c, s = math.cos(a), math.sin(a)
        P.append(loft('fin', [[(c * r - s * w, s * r + c * w, z) for r, w in ((r0, -0.06), (r1, -0.06), (r1, 0.06), (r0, 0.06))] for z, r0, r1 in ((0.3, 1.0, 1.5), (0.9, 0.95, 1.22), (2.4, 0.9, 1.04), (3.8, 0.95, 1.24), (4.45, 1.0, 1.4))], M['white'], cap_start=True, cap_end=True, smooth=False))
        P.append(pipe(M, 'pinkl', [(c * 1.51, s * 1.51, 0.36), (c * 1.23, s * 1.23, 0.9), (c * 1.05, s * 1.05, 2.4), (c * 1.25, s * 1.25, 3.8)], 0.01, True))
        b = a + math.radians(45)
        P += [tube('hose', [(1.1 * math.cos(b), 1.1 * math.sin(b), 0.6), (1.5 * math.cos(b), 1.5 * math.sin(b), 0.62), (1.75 * math.cos(b), 1.75 * math.sin(b), 0.3)], radius=0.06, mat=M['grey']), turned(M, 'alu', [(0, 0), (0.12, 0), (0.12, 0.05), (0.08, 0.08), (0, 0.08)], (1.75 * math.cos(b), 1.75 * math.sin(b), 0.3), segs=24)]
    # the rail round it, open at the front for the console
    a0, a1 = math.radians(-90 + 24), math.radians(270 - 24)
    P += [pipe(M, 'alu', circ(2.3, 1.12, 60, a0, a1), 0.022), pipe(M, 'alu', circ(2.3, 0.66, 60, a0, a1), 0.012)]
    for k in range(13):
        a = a0 + (a1 - a0) * k / 12
        P.append(pipe(M, 'alu', [(2.3 * math.cos(a), 2.3 * math.sin(a), 0.14), (2.3 * math.cos(a), 2.3 * math.sin(a), 1.12)], 0.018))
    P += [tall(M, 'white', [(-0.62, -2.18), (0.62, -2.18), (0.5, -1.9), (-0.5, -1.9)], 0.14, 1.02, 0.02), at(rb(M, 'dark', (1.3, 0.42, 0.05), (0, 0, 0), 0.02), (0, -2.08, 1.08), RX(24)), at(rb(M, 'cyanl', (0.7, 0.26, 0.004), (-0.2, 0, 0.026), 0.004), (0, -2.08, 1.08), RX(24)), at(cylx(M, 'pinkl', 0.05, 0.001, (0, 0, 0)), (0.42, -2.1, 1.1), RY(90) @ RX(0))]
    P.append(at(turned(M, 'pinkl', [(0, 0), (0.055, 0), (0.055, 0.025), (0.045, 0.035), (0, 0.035)], segs=28), (0.42, -2.09, 1.098), RX(24)))      # the pink button nobody may touch
    return P, "The reactor, its console and the pink button", {}


def arm(M, x, y, z, a, b, c, rz):
    """a jointed assembly arm: base, shoulder, elbow, wrist, a gripper"""
    o = [turned(M, 'dark', [(0, 0), (0.15, 0), (0.15, 0.04), (0.11, 0.08), (0.1, 0.2), (0, 0.2)], segs=36)]
    p0 = (0, 0, 0.24)
    p1 = (0, -0.62 * math.cos(a), 0.24 + 0.62 * math.sin(a))
    p2 = (0, p1[1] - 0.52 * math.cos(b), p1[2] + 0.52 * math.sin(b))
    p3 = (0, p2[1] - 0.16 * math.cos(c), p2[2] + 0.16 * math.sin(c))
    for p, q, r0, r1 in ((p0, p1, 0.075, 0.055), (p1, p2, 0.055, 0.04)):
        d = math.atan2(q[2] - p[2], -(q[1] - p[1]))
        rg = [C.superellipse(rr, rr * 0.85, 2.8, 24, 0, 0, t * math.dist(p, q)) for t, rr in ((0.05, r0 * .8), (0.12, r0), (0.6, (r0 + r1) / 2), (0.9, r1), (0.96, r1 * .8))]
        o.append(at(loft('l', rg, M['white'], cap_start=True, cap_end=True), p, RX(90 - math.degrees(d))))
        o.append(pipe(M, 'char', [(0.05, p[1], p[2] + 0.05), (0.075, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2 + 0.09), (0.05, q[1], q[2] + 0.04)], 0.011, True))
    for p, r in ((p0, 0.1), (p1, 0.075), (p2, 0.052)):
        o += [cylx(M, 'dark', r, 0.17 * r / 0.1 + 0.05, p, 30), cylx(M, 'pinkl', r * 0.55, 0.17 * r / 0.1 + 0.056, p, 24)]
    o.append(pipe(M, 'alu', [p2, p3], 0.03))
    for s in (-1, 1):
        o.append(pipe(M, 'alu', [p3, (s * 0.045, p3[1] - 0.05 * math.cos(c), p3[2] + 0.05 * math.sin(c)), (s * 0.018, p3[1] - 0.13 * math.cos(c), p3[2] + 0.13 * math.sin(c))], 0.01))
    return [at(k, (x, y, z), RZ(rz)) for k in o]


def b_station():
    """a robot building station: a round assembly plate between two jointed arms under a ring of light, a wall of tools and drawers, parts laid out on the bench"""
    M, P = Lz(), []
    P += [rb(M, 'grey', (3.3, 2.3, 0.08), (0, 0, 0.04), 0.03), turned(M, 'dark', [(0, 0.3), (0.52, 0.3), (0.56, 0.27), (0.6, 0.1), (0.66, 0.08), (0, 0.08)], (0, -0.35, 0), segs=60), ring(M, 'pinkl', 0.565, 0.01, (0, -0.35, 0.27)), turned(M, 'white', [(0, 0.315), (0.44, 0.315), (0.45, 0.3)], (0, -0.35, 0), segs=48), ring(M, 'cyanl', 0.3, 0.005, (0, -0.35, 0.317))]
    for s in (-1, 1):
        for y in (-1.05, 1.05):
            P.append(rb(M, 'hazard', (0.5, 0.05, 0.004), (s * 1.35, y, 0.082), 0.001))
    P += arm(M, -1.05, -0.25, 0.08, 1.15, 0.05, -0.75, 90) + arm(M, 1.05, -0.45, 0.08, 0.9, 0.35, -0.6, -90)
    # the back: bench, drawers, a pegged tool wall, a screen, the gantry ring overhead
    P += [rb(M, 'white', (3.1, 0.6, 0.05), (0, 0.8, 0.95), 0.015)]
    for k in range(5):
        x = -1.24 + k * 0.62
        P.append(rb(M, 'white', (0.6, 0.54, 0.82), (x, 0.82, 0.5), 0.012))
        for j, (z, h) in enumerate(((0.78, 0.18), (0.57, 0.2), (0.28, 0.34))):
            P += [rb(M, 'grey', (0.55, 0.02, h), (x, 0.545, z), 0.006), rb(M, 'alu', (0.26, 0.022, 0.014), (x, 0.53, z + h / 2 - 0.035), 0.004)]
    P += [rb(M, 'dark', (3.1, 0.04, 1.35), (0, 1.1, 1.68), 0.01)]
    R = random.Random(5)
    for k in range(13):
        x = -1.42 + k * 0.105
        L = 0.16 + 0.14 * R.random()
        P += [rb(M, R.choice(('pinkf', 'char', 'bluef')), (0.026, 0.026, 0.1), (x, 1.06, 2.1), 0.01), pipe(M, 'alu', [(x, 1.06, 2.05), (x, 1.06, 2.05 - L)], 0.006)]
        if k % 3 == 0:
            P.append(ring(M, 'alu', 0.022, 0.007, (x, 1.06, 2.03 - L), RX(90), 20))
    P += [rb(M, 'lacq', (1.1, 0.05, 0.68), (0.85, 1.04, 1.75), 0.015), rb(M, 'cyanl', (0.5, 0.004, 0.012), (0.65, 1.012, 1.98), 0.001)] + [rb(M, 'cyanl' if k % 3 else 'pinkl', (0.2 + 0.6 * R.random(), 0.004, 0.012), (0.75, 1.012, 1.9 - k * 0.05), 0.001) for k in range(8)] + [ring(M, 'pinkl', 0.1, 0.004, (1.2, 1.012, 1.8), RX(90), 40)]
    # parts: a hand, a forearm, joint balls, a coil of wire, a tray of screws
    P += [softbox('p', (0.09, 0.11, 0.03), radius=0.013, step=0.02, mat=M['white'], loc=(-1.1, 0.72, 0.995))] + [pipe(M, 'alu', [(-1.135 + j * 0.022, 0.67, 1.0), (-1.137 + j * 0.024, 0.61, 1.012), (-1.139 + j * 0.026, 0.575, 1.0)], 0.007, True) for j in range(4)]
    P += [cylx(M, 'white', 0.045, 0.3, (-0.72, 0.75, 1.02)), cylx(M, 'pinkl', 0.046, 0.012, (-0.62, 0.75, 1.02))] + [ball(M, 'alu', 0.045 - 0.006 * j, (-0.42 + j * 0.1, 0.7, 1.02 - 0.006 * j)) for j in range(3)] + [ring(M, 'copper', 0.07, 0.014, (-0.05, 0.78, 0.99 + j * 0.022), None, 36) for j in range(3)] + [rb(M, 'grey', (0.24, 0.16, 0.03), (0.3, 0.75, 0.99), 0.006)]
    for s in (-1, 1):
        P.append(pipe(M, 'white', [(s * 1.5, 1.0, 0.95), (s * 1.5, 1.0, 2.6), (s * 1.3, 0.5, 2.86), (s * 0.62, -0.35, 2.86)], 0.05, True))
    P += [ring(M, 'white', 0.62, 0.055, (0, -0.35, 2.86)), ring(M, 'whitel', 0.62, 0.02, (0, -0.35, 2.808)), pipe(M, 'alu', [(0, -0.35 + 0.6, 2.86), (0, -0.35, 2.8), (0, -0.35, 2.35)], 0.02), turned(M, 'cyanl', [(0, 0), (0.025, 0.05), (0, 0.05)], (0, -0.35, 2.3), segs=16)]
    return P, "A robot building station: assembly plate, two arms, bench and tools", {}


def b_chamber():
    """the test chamber: a blast-glass cell with an emitter at one end and a target at the other, a desk outside to fire it from"""
    M, P = Lz(), []
    W, Dp, H = 6.0, 3.4, 3.0
    P += [rb(M, 'grey', (W, Dp, 0.12), (0, 0.4, 0.06), 0.02), rb(M, 'white', (W, Dp, 0.16), (0, 0.4, H), 0.03)]
    for x in (-3, -1, 1, 3):
        for y in (-1.3, 2.1):
            P.append(rb(M, 'white', (0.12, 0.12, H), (x * 0.98, y, H / 2), 0.02))
    P += [rb(M, 'glassc', (W, 0.04, H - 0.2), (0, -1.3, H / 2), 0.004), rb(M, 'white', (W, 0.06, H - 0.2), (0, 2.1, H / 2), 0.01)] + [rb(M, 'glassc', (0.04, Dp, H - 0.2), (s * 2.95, 0.4, H / 2), 0.004) for s in (-1, 1)]
    for y in (-1.37,):
        P.append(pipe(M, 'cyanl', [(-2.95, y, 0.14), (2.95, y, 0.14)], 0.01))
        for k in range(12):
            P.append(at(rb(M, 'hazard' if k % 2 else 'dark', (0.5, 0.012, 0.09), (0, 0, 0), 0.002), (-2.75 + k * 0.5, -1.33, 2.86)))
    # the emitter: barrel, coils, a lens; on a yoke
    P += [turned(M, 'dark', [(0, 0), (0.42, 0), (0.42, 0.06), (0.2, 0.14), (0.16, 0.7), (0, 0.7)], (-2.1, 0.4, 0.12), segs=40)]
    for s in (-1, 1):
        P.append(pipe(M, 'white', [(-2.1, 0.4, 0.75), (-2.1, 0.4 + s * 0.3, 0.95), (-2.1, 0.4 + s * 0.3, 1.45)], 0.05, True))
    P += [at(turned(M, 'white', [(0, -0.55), (0.16, -0.55), (0.24, -0.45), (0.24, 0.1), (0.17, 0.2), (0.15, 0.7), (0.19, 0.74), (0.19, 0.84), (0.13, 0.84), (0.1, 0.7)], segs=40), (-2.1, 0.4, 1.45), RY(90)), at(turned(M, 'pinkl', [(0, 0.76), (0.12, 0.76)], segs=30), (-2.1, 0.4, 1.45), RY(90))]
    P += [ring(M, 'copper', 0.19, 0.03, (-2.1 + 0.28 + 0.1 * k, 0.4, 1.45), RY(90), 40) for k in range(4)]
    # the target: rings on a plate, scorched in the middle
    P += [at(turned(M, m, [(0, z), (r, z), (r, z - 0.05)], segs=48), (2.35, 0.4, 1.45), RY(-90)) for r, z, m in ((0.75, 0.0, 'white'), (0.56, 0.012, 'pinkf'), (0.38, 0.024, 'white'), (0.2, 0.036, 'pinkf'), (0.1, 0.048, 'char'))]
    P += [rb(M, 'grey', (0.2, 0.5, 0.75), (2.5, 0.4, 0.45), 0.03), rb(M, 'grey', (0.1, 0.12, 1.4), (2.48, 0.4, 1.2), 0.02)]
    for k in range(3):
        P.append(rb(M, 'whitel', (1.4, 0.16, 0.02), (-1.9 + 1.9 * k, 0.4, H - 0.09), 0.006))
    # the desk in front
    P += [tall(M, 'white', [(-0.95, -2.2), (0.95, -2.2), (0.8, -1.85), (-0.8, -1.85)], 0, 0.95, 0.02), at(rb(M, 'dark', (1.95, 0.5, 0.05), (0, 0, 0), 0.02), (0, -2.08, 1.0), RX(18)), at(rb(M, 'cyanl', (0.7, 0.28, 0.004), (-0.45, 0, 0.027), 0.004), (0, -2.08, 1.0), RX(18)), at(rb(M, 'amberl', (0.34, 0.12, 0.004), (0.2, 0.05, 0.027), 0.004), (0, -2.08, 1.0), RX(18)), at(turned(M, 'pinkl', [(0, 0), (0.05, 0), (0.05, 0.03), (0, 0.035)], segs=24), (0.7, -2.08, 1.02), RX(18))]
    return P, "The test chamber: emitter, target, blast glass and the firing desk", {}


def b_decon():
    """the decontamination arch between the changing room and the showers: jets and light all the way round"""
    M, P = Lz(), []
    W, H = 1.9, 2.5
    path = lambda k: [(-W / 2 - k, 0), (-W / 2 - k, H - 0.5)] + [(-(W / 2 - 0.5) - (0.5 + k) * math.cos(a), H - 0.5 + (0.5 + k) * math.sin(a)) for a in [j / 8 * math.pi / 2 for j in range(1, 9)]] + [((W / 2 - 0.5) + (0.5 + k) * math.sin(a), H - 0.5 + (0.5 + k) * math.cos(a)) for a in [j / 8 * math.pi / 2 for j in range(0, 9)]] + [(W / 2 + k, 0)]
    A, B = path(0), path(0.2)
    P.append(loft('arch', [[(a[0], -0.45, a[1]), (a[0], 0.45, a[1]), (b[0], 0.45, b[1]), (b[0], -0.45, b[1])] for a, b in zip(A, B)], M['white'], cap_start=True, cap_end=True, smooth=False))
    for y in (-0.3, 0, 0.3):
        P.append(pipe(M, 'cyanl', [(x * 0.995, y, z) for x, z in path(-0.012)], 0.01))
        for x, z in path(-0.02)[1:-1:2] + [(s * (W / 2 - 0.02), q) for s in (-1, 1) for q in (0.5, 1.0, 1.5)]:
            P.append(ball(M, 'alu', 0.022, (x, y + 0.15 if y < 0.3 else y - 0.15, z), 12))
    P += [rb(M, 'grey', (W + 0.3, 1.0, 0.05), (0, 0, 0.025), 0.01)] + [rb(M, 'dark', (W - 0.2, 0.02, 0.006), (0, -0.4 + k * 0.1, 0.051), 0.001) for k in range(9)]
    P += [letters('DECON', 0.16, M['pinkl'], (0, -0.462, H + 0.1), depth=0.006)] if 0 else []
    return P, "The decontamination arch", {}


def b_tank():
    """a growing tank: lit water, tall weeds and corals from somewhere else, bubbles"""
    M, P, R = Lz(), [], random.Random(12)
    P += [turned(M, 'white', [(0, 0), (0.72, 0), (0.74, 0.03), (0.7, 0.4), (0.62, 0.46), (0, 0.46)], segs=56), ring(M, 'cyanl', 0.722, 0.009, (0, 0, 0.12)), turned(M, 'glassc', [(0.6, 0.46), (0.6, 2.4)], segs=56), turned(M, 'liquid', [(0, 2.22), (0.58, 2.22), (0.58, 0.48)], segs=48), turned(M, 'white', [(0, 2.4), (0.63, 2.4), (0.68, 2.46), (0.66, 2.62), (0.5, 2.72), (0, 2.72)], segs=56), ring(M, 'whitel', 0.4, 0.02, (0, 0, 2.39)), turned(M, 'stone', [(0, 0.6), (0.3, 0.56), (0.56, 0.5), (0.56, 0.46), (0, 0.46)], segs=40)]
    for k in range(18):
        a, d, h = R.random() * TAU, 0.44 * math.sqrt(R.random()), 0.6 + 0.95 * R.random()
        x, y = d * math.cos(a), d * math.sin(a)
        ph = R.random() * 6
        rg = []
        for i in range(9):
            t = i / 8
            w = 0.035 * math.sin(math.pi * min(1, t * 0.92 + 0.08)) + 0.002
            cx, cy = x + 0.05 * math.sin(t * 5 + ph), y + 0.05 * math.cos(t * 4 + ph)
            b = ph + t * 2.2
            rg.append([(cx - w * math.cos(b), cy - w * math.sin(b), 0.52 + h * t), (cx + 0.004 * math.sin(b), cy - 0.004 * math.cos(b), 0.52 + h * t), (cx + w * math.cos(b), cy + w * math.sin(b), 0.52 + h * t), (cx - 0.004 * math.sin(b), cy + 0.004 * math.cos(b), 0.52 + h * t)])
        P.append(loft('weed', rg, M['leaf' if k % 3 else 'leaf2'], cap_end=True))
    for k in range(26):
        a, d = R.random() * TAU, 0.45 * R.random()
        P.append(ball(M, 'crys', 0.008 + 0.012 * R.random(), (d * math.cos(a), d * math.sin(a), 0.7 + 1.45 * R.random()), 10))
    return P, "A growing tank", {}


def b_scan():
    """the debriefing screen: a table for eight with a lit map let into it"""
    M, P = Lz(), []
    top = [(1.9 * math.copysign(abs(math.cos(a)) ** 0.55, math.cos(a)), 0.78 * math.copysign(abs(math.sin(a)) ** 0.55, math.sin(a))) for a in [k * TAU / 72 for k in range(72)]]
    P += [tall(M, 'white', top, 0.72, 0.77, 0.012), tall(M, 'lacq', [(x * 0.62, y * 0.5) for x, y in top], 0.765, 0.775, 0.003), pipe(M, 'pinkl', [(x * 0.62, y * 0.5, 0.777) for x, y in top + top[:1]], 0.004)]
    for s in (-1, 1):
        P.append(loft('leg', [C.superellipse(a, b, 3, 36, s * 0.95, 0, z) for z, a, b in ((0, 0.38, 0.34), (0.05, 0.36, 0.32), (0.35, 0.16, 0.2), (0.72, 0.3, 0.3))], M['dark'], cap_start=True, cap_end=True))
    R = random.Random(2)
    for k in range(6):
        y = -0.3 + k * 0.12
        P.append(pipe(M, 'cyanl', [(-1.05 + i * 0.105, y + 0.035 * math.sin(i * 0.9 + k * 1.3), 0.781 + 0.0) for i in range(21)], 0.0018))
    P += [ring(M, 'holop', 0.2, 0.004, (0.3, 0.05, 0.9)), ring(M, 'holo', 0.32, 0.003, (0.3, 0.05, 0.84)), loft('hb', [C.superellipse(0.15, 0.09, 3, 32, 0.3, 0.05, z) for z in (0.95, 0.99)], M['holop'], cap_start=True, cap_end=True), loft('hb', [C.superellipse(0.13, 0.08, 3, 32, 0.3, 0.05, z) for z in (1.02, 1.05)], M['holo'], cap_start=True, cap_end=True)]
    return P, "The debriefing table with a map of light in it", {}


# ================================================================ the bedrooms under the house
def heart(s, z=0, n=48):
    return [(s * 0.0625 * 16 * math.sin(t) ** 3, 0, z + s * 0.0625 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))) for t in [k * TAU / n for k in range(n)]]


def star(s, z=0, n=5):
    return [((s if k % 2 == 0 else s * 0.45) * math.sin(k * math.pi / n), 0, z + (s if k % 2 == 0 else s * 0.45) * math.cos(k * math.pi / n)) for k in range(2 * n)]


def puffed(M, m, pts, d, y=0.0, x=0.0):
    cx, cz = sum(p[0] for p in pts) / len(pts), sum(p[2] for p in pts) / len(pts)
    f = lambda k, yy: [(x + cx + (p[0] - cx) * k, y + yy, cz + (p[2] - cz) * k) for p in pts]
    o = loft('puff', [f(0.9, 0), f(1.0, -d * 0.35), f(0.96, -d * 0.7), f(0.8, -d * 0.93), f(0.4, -d)], M[m], cap_start=True, cap_end=True)
    C.uv_box(o, 0.4)
    return o


def girl_bed(name, base, sheet, throw, m, shape, desc, seed):
    objs, d, a = BR.bed(name, 1.5, 2.05, ('Fabric061', base), ('Fabric045', sheet), 'Fabric061', '', channels=7, head_h=1.15, throw_col=throw, n_pillows=2, seed=seed)
    M = Lz()
    top = max(v.co.y for o in objs for v in o.data.vertices)
    P = list(objs)
    if shape == 'heart':
        P += [puffed(M, 'bluef', heart(0.62, 1.25), 0.13, top - 0.02)]
        for x, z, s in ((-0.66, 1.1, 0.2), (0.66, 1.1, 0.2)):
            P.append(puffed(M, 'cream', heart(s, z), 0.08, top - 0.03, x))
    else:
        P += [puffed(M, 'greenf', star(0.52, 1.32), 0.13, top - 0.02)]
        for x, z, s in ((-0.62, 1.15, 0.19), (0.62, 1.15, 0.19)):
            P.append(puffed(M, 'cream', star(s, z), 0.08, top - 0.03, x))
    return P, desc, a


b_bedblue = lambda: girl_bed('st_bedblue', (0.36, 0.60, 0.95), (0.80, 0.90, 1.0), (0.05, 0.22, 0.75), 'bluef', 'heart', "The blue clone's bed: hearts on the headboard", 31)
b_bedgreen = lambda: girl_bed('st_bedgreen', (0.20, 0.52, 0.26), (0.82, 0.96, 0.82), (0.03, 0.30, 0.08), 'greenf', 'star', "The green clone's bed: a star on the headboard", 32)


def b_neonblue():
    M, P = Lz(), []
    P += [pipe(M, 'bluel', heart(0.5) + heart(0.5)[:1], 0.014, True), pipe(M, 'cyanl', [(x * 0.62, 0, z * 0.62 + 0.03) for x, _, z in heart(0.5) + heart(0.5)[:1]], 0.009, True)]
    for x, z, r in ((-0.8, 0.28, 0.13), (-0.98, -0.02, 0.07), (-0.7, -0.22, 0.09), (0.78, -0.2, 0.14), (0.95, 0.12, 0.08), (0.7, 0.34, 0.06)):
        P += [ring(M, 'cyanl' if r < 0.1 else 'bluel', r, 0.009, (x, 0, z), RX(90), 40), pipe(M, 'cyanl', [(x + r * 0.55 * math.cos(a), 0, z + r * 0.55 * math.sin(a)) for a in (1.9, 2.3, 2.7)], 0.005, True)]
    return [at(o, (0, 0, 0.55)) for o in P], "Blue neon: a heart and bubbles", {}


def b_neongreen():
    M, P = Lz(), []
    bolt = [(0.1, 0, 0.6), (-0.3, 0, -0.05), (-0.04, 0, -0.05), (-0.16, 0, -0.6), (0.3, 0, 0.12), (0.04, 0, 0.12), (0.22, 0, 0.6), (0.1, 0, 0.6)]
    P += [pipe(M, 'greenl', bolt, 0.014)]
    for x, z, s in ((-0.72, 0.22, 0.17), (0.74, -0.16, 0.2), (-0.62, -0.32, 0.1), (0.62, 0.36, 0.1)):
        q = star(s, z)
        P.append(pipe(M, 'greenl', [(p[0] + x, 0, p[2]) for p in q + q[:1]], 0.009))
    return [at(o, (0, 0, 0.62)) for o in P], "Green neon: a bolt and stars", {}


def rug(kind):
    M, n = Lz(), 96
    if kind == 'blue':
        pts = [(1.2 * 1.05 * p[0], 1.2 * p[2]) for p in heart(1.0, 0, n)]
        m = 'bluef'
    else:
        q = star(1.35)
        pts = []
        for a, b in zip(q, q[1:] + q[:1]):
            pts += [(a[0] + (b[0] - a[0]) * t / 8, a[2] + (b[2] - a[2]) * t / 8) for t in range(8)]
        m = 'greenf'
    f = lambda k, z: [(x * k, y * k, z) for x, y in pts]
    P = [loft('rug', [f(0.985, 0), f(1, 0.008), f(0.98, 0.018), f(0.86, 0.02)], M[m]), loft('rug2', [f(0.86, 0.02), f(0.845, 0.024), f(0.6, 0.024), f(0.02, 0.024)], M['cream'], cap_end=True), loft('rug3', [f(0.55, 0.024), f(0.54, 0.03), f(0.3, 0.03), f(0.02, 0.03)], M[m], cap_end=True)]
    for o in P:
        C.uv_box(o, 0.5)
    return P, f"The {kind} clone's rug", {}


def b_vanity():
    """a dressing table with a round lit mirror, a pouf, her things"""
    M, P = Lz(), []
    P += [rb(M, 'white', (1.3, 0.46, 0.05), (0, 0, 0.76), 0.018)] + [rb(M, 'white', (0.36, 0.42, 0.24), (s * 0.45, 0.01, 0.615), 0.014) for s in (-1, 1)] + [ball(M, 'brassb', 0.013, (s * 0.45, -0.21, 0.62), 16) for s in (-1, 1)]
    for s in (-1, 1):
        for y in (-0.16, 0.17):
            P.append(pipe(M, 'brassb', [(s * 0.6, y, 0), (s * 0.55, y, 0.5)], 0.012))
    P += [at(turned(M, 'mirror' if 'mirror' in D.MAKE else 'chrome', [(0, 0.012), (0.33, 0.012), (0.34, 0)], segs=60), (0, 0.17, 1.24), RX(90)), ring(M, 'white', 0.35, 0.02, (0, 0.165, 1.24), RX(90)), ring(M, 'whitel', 0.35, 0.008, (0, 0.143, 1.24), RX(90)), pipe(M, 'white', [(0, 0.17, 0.78), (0, 0.17, 0.9)], 0.03)]
    P += [turned(M, m, [(0, 0), (r, 0), (r, h), (r * 0.5, h + 0.015), (r * 0.5, h + 0.04), (0, h + 0.04)], (x, y, 0.785), segs=20) for x, y, r, h, m in ((-0.5, 0.05, 0.025, 0.09, 'crys'), (-0.42, 0.1, 0.02, 0.12, 'pinkf'), (0.46, 0.08, 0.03, 0.06, 'pearl'), (0.54, 0.0, 0.018, 0.08, 'brassb'))]
    P += [softbox('pouf', (0.44, 0.44, 0.36), radius=0.12, step=0.07, mat=M['cream'], loc=(0, -0.5, 0.26)), turned(M, 'brassb', [(0, 0), (0.17, 0), (0.17, 0.05), (0, 0.05)], (0, -0.5, 0.03), segs=30)]
    return P, "A dressing table with a lit mirror", {}


def b_pod():
    """where the alien sleeps: an egg on its side, open along the top, full of warm green gel"""
    M, P = Lz(), []
    n, m = 40, 22
    prof = lambda t: (0.72 * (math.sin(math.pi * t) ** 0.62) * (1.06 - 0.16 * t), -1.25 + 2.5 * t)
    vs, fs = [], []
    for i in range(m + 1):
        r, y = prof(0.004 + 0.992 * i / m)
        vs += [(r * math.cos(j * TAU / n), y, 0.72 + r * 0.82 * math.sin(j * TAU / n)) for j in range(n)]
    for i in range(m):
        for j in range(n):
            a = (j + 0.5) / n * 360
            if 35 < a < 145 and 3 <= i < m - 3:
                continue
            fs.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    o = C.mesh_obj('egg', vs, fs, M['white'], smooth=True)
    C.solidify(o, 0.05)
    C.subsurf(o, 1)
    P.append(o)
    P.append(loft('gel', [[(0.9 * prof(t)[0] * math.cos(a), prof(t)[1], 0.72 + min(0.16, 0.9 * 0.82 * prof(t)[0] * math.sin(a)) + 0.01 * math.sin(t * 20 + a * 3)) for a in [j * TAU / 28 for j in range(28)]] for t in [0.06 + 0.88 * i / 18 for i in range(19)]], M['gel'], cap_start=True, cap_end=True))
    P.append(softbox('pl', (0.55, 0.34, 0.14), radius=0.06, step=0.05, mat=M['greenf'], loc=(0, 0.72, 0.92)))
    for k in range(5):                           # roots it stands on
        a = -0.6 + k * 0.3
        for s in (-1, 1):
            P.append(tube('root', [(s * 0.3, -0.85 + k * 0.42, 0.28), (s * 0.55, -0.9 + k * 0.45, 0.14), (s * (0.72 + 0.05 * (k % 2)), -0.95 + k * 0.48, 0.012)], radius=0.045, mat=M['white']))
    rim = [(0.985 * r * math.cos(math.radians(a)), y, 0.72 + 0.985 * r * 0.82 * math.sin(math.radians(a))) for r, y, a in [(*prof(0.14 + 0.72 * i / 20), 34) for i in range(21)] + [(*prof(0.86 - 0.72 * i / 20), 146) for i in range(21)]]
    P.append(pipe(M, 'greenl', rim + rim[:1], 0.012))
    return P, "The alien's sleeping pod", {}


def b_spockbed():
    """a plain platform, a folded blanket, a hard round pillow: nothing he does not need"""
    M, P = Lz(), []
    P += [rb(M, 'stone', (1.15, 2.15, 0.22), (0, 0, 0.16), 0.02), rb(M, 'dark', (0.95, 1.9, 0.06), (0, 0, 0.03), 0.01), softbox('mat', (1.05, 2.02, 0.16), radius=0.04, step=0.1, mat=M['char'], loc=(0, 0, 0.34)), softbox('bl', (1.06, 0.55, 0.05), radius=0.02, step=0.06, mat=M['bluef'], loc=(0, -0.6, 0.445)), cylx(M, 'cream', 0.085, 0.62, (0, 0.82, 0.49), 32, 0.03),
          rb(M, 'stone', (1.3, 0.1, 1.1), (0, 1.12, 0.55), 0.02), pipe(M, 'amberl', [(-0.6, 1.06, 1.02), (0.6, 1.06, 1.02)], 0.008)]
    return P, "The science officer's bed", {}


def b_firebowl():
    """his meditation place: a mat, a stone bowl with a small steady flame, a tall screen of overlapping circles behind it"""
    M, P = Lz(), []
    P += [softbox('mat', (1.0, 0.8, 0.07), radius=0.03, step=0.08, mat=M['wine'], loc=(0, -0.75, 0.035)), turned(M, 'stone', [(0, 0), (0.2, 0), (0.12, 0.1), (0.1, 0.3), (0.3, 0.42), (0.32, 0.45), (0.28, 0.45), (0.15, 0.38), (0, 0.37)], (0, 0, 0), segs=44)]
    for k in range(7):
        a = k * TAU / 7
        P.append(loft('fl', [[(0.07 * math.cos(a) * (1 - t) + 0.025 * math.sin(t * 5 + k) + 0.03 * (1 - t) ** 0.7 * math.cos(b), 0.07 * math.sin(a) * (1 - t) + 0.03 * (1 - t) ** 0.7 * math.sin(b), 0.37 + t * (0.2 + 0.03 * (k % 3))) for b in [j * TAU / 8 for j in range(8)]] for t in (0, 0.25, 0.5, 0.75, 0.97)], M['flamel'], cap_end=True))
    P += [rb(M, 'walnut', (1.5, 0.05, 0.06), (0, 0.42, z), 0.01) for z in (0.03, 1.95)] + [rb(M, 'walnut', (0.05, 0.05, 1.95), (s * 0.73, 0.42, 0.98), 0.01) for s in (-1, 1)]
    for i in range(4):
        for j in range(5):
            P.append(ring(M, 'copper', 0.24, 0.009, (-0.51 + i * 0.34, 0.42, 0.3 + j * 0.345), RX(90), 36))
    return P, "A place to meditate: mat, flame, a copper screen", {}


def b_wardrobe():
    """a modern wardrobe: white lacquer carcass, two reeded smoked-glass doors with light behind them, two white doors with long brass pulls"""
    M, P = Lz(), []
    w, h, d, t = 2.2, 2.36, 0.62, 0.032
    P += [rb(M, 'white', (w - 0.06, d - 0.08, 0.08), (0, 0.02, 0.04), 0.006), rb(M, 'white', (w, d, t), (0, 0, 0.096), 0.006), rb(M, 'white', (w, d, t), (0, 0, h - t / 2), 0.006), rb(M, 'white', (w, 0.02, h - 0.1), (0, d / 2 - 0.01, h / 2 + 0.04), 0.004)]
    P += [rb(M, 'white', (t, d, h - 0.1), (s * (w / 2 - t / 2), 0, h / 2 + 0.04), 0.006) for s in (-1, 1)] + [rb(M, 'white', (t, d - 0.05, h - 0.14), (0, 0.02, h / 2 + 0.04), 0.004)]
    fy = -d / 2 - 0.012
    # the right half: closed doors, a finger-wide shadow between them
    for x in (0.285, 0.815):
        P.append(rb(M, 'white', (0.522, 0.022, h - 0.13), (x, fy, h / 2 + 0.04), 0.005))
    for x in (0.51, 0.59):
        P += [pipe(M, 'brassb', [(x, fy - 0.045, 0.62), (x, fy - 0.045, 1.72)], 0.009)] + [pipe(M, 'brassb', [(x, fy, z), (x, fy - 0.045, z)], 0.006) for z in (0.72, 1.62)]
    # the left half: brass-framed reeded glass, clothes on a lit rail inside
    for x in (-0.815, -0.285):
        P += [rb(M, 'brassb', (0.522, 0.022, 0.018), (x, fy, z), 0.004) for z in (0.12, h - 0.04)] + [rb(M, 'brassb', (0.018, 0.022, h - 0.15), (x + s * 0.252, fy, h / 2 + 0.04), 0.004) for s in (-1, 1)]
        P += [pipe(M, 'crys', [(x - 0.232 + i * 0.0242, fy, 0.13), (x - 0.232 + i * 0.0242, fy, h - 0.05)], 0.0121) for i in range(20)]
    P += [pipe(M, 'brassb', [(-1.06, 0, 2.02), (-0.02, 0, 2.02)], 0.012), pipe(M, 'whitel', [(-1.06, -0.2, h - 0.045), (-0.02, -0.2, h - 0.045)], 0.007), rb(M, 'white', (1.03, d - 0.08, 0.024), (-0.545, 0.02, 0.62), 0.004)]
    tones = ['pinkf', 'cream', 'bluef', 'char', 'cream', 'pinkf', 'wine', 'cream', 'char']
    for i, m in enumerate(tones):
        x, ln = -0.98 + i * 0.108, 0.86 + 0.22 * ((i * 7) % 5) / 5
        P.append(loft('gar', [[(x + 0.034 * (0.7 + 0.5 * k) * math.cos(a) + 0.008 * math.sin(3 * a + i), (0.13 + 0.07 * k) * math.sin(a), 1.95 - ln * k) for a in [j * TAU / 18 for j in range(18)]] for k in (0, 0.12, 0.4, 0.7, 1.0)], M[m], cap_end=True))
    P += [softbox('fold', (0.3, 0.34, 0.06), radius=0.025, step=0.05, mat=M[m], loc=(-0.85 + k * 0.36, 0.0, 0.145 + q * 0.062)) for k in range(3) for q, m in enumerate(('cream', 'pinkf', 'char')[: 3 - k % 2])]
    return P, "A modern wardrobe with reeded glass doors", {}


def b_sofa():
    """a low modern sofa for two or three: rounded cream boucle on a steel sled base, loose back cushions"""
    M, P = Lz(), []
    L, D = 2.6, 1.0
    P += [rb(M, 'alu', (L - 0.36, 0.035, 0.035), (0, y, 0.0175), 0.006) for y in (-0.34, 0.36)] + [rb(M, 'alu', (0.035, 0.74, 0.035), (s * (L / 2 - 0.2), 0.01, 0.0175), 0.006) for s in (-1, 1)]
    P += [rb(M, 'alu', (0.035, 0.035, 0.13), (s * (L / 2 - 0.2), y, 0.08), 0.006) for s in (-1, 1) for y in (-0.34, 0.36)]
    P.append(softbox('base', (L - 0.1, D - 0.06, 0.17), radius=0.075, step=0.07, mat=M['boucle'], loc=(0, 0, 0.215)))
    w = (L - 0.5) / 2
    for s in (-1, 1):
        P.append(softbox('seat', (w - 0.01, 0.74, 0.17), radius=0.07, step=0.05, mat=M['boucle'], loc=(s * w / 2, -0.115, 0.365), deform=C.cushion_deform(0.02, 0.012, 0.004)))
        P.append(softbox('arm', (0.25, D, 0.44), radius=0.12, step=0.05, mat=M['boucle'], loc=(s * (L / 2 - 0.125), 0, 0.37)))
        P.append(at(softbox('bk', (w - 0.03, 0.2, 0.42), radius=0.09, step=0.05, mat=M['boucle'], deform=C.cushion_deform(0.02, 0.014, 0.006)), (s * w / 2, 0.2, 0.62), RX(-11)))
    P.append(softbox('back', (L - 0.1, 0.24, 0.52), radius=0.115, step=0.06, mat=M['boucle'], loc=(0, D / 2 - 0.12, 0.47)))
    for x, m, a, q in ((-0.86, 'pinkf', 12, 0.46), (-0.52, 'cream', -8, 0.38), (0.88, 'char', -11, 0.44)):
        P.append(at(softbox('cu', (q, q, 0.15), radius=0.07, step=0.03, mat=M[m], deform=C.pillow_deform(1.05, 0.09, 3.0, 0.1, int(x * 10) + 40), uv=0.3), (x, -0.03, 0.66), RX(66) @ RZ(a)))
    return P, "A low modern sofa in cream boucle", {}


BUILDERS = {'st_' + n[2:]: f for n, f in list(globals().items()) if n.startswith('b_') and callable(f) and getattr(f, '__module__', '') == __name__}
BUILDERS.update({'st_rugblue': lambda: rug('blue'), 'st_ruggreen': lambda: rug('green')})
for _n in ('st_pupbody', 'st_puphead', 'st_pupleg', 'st_puptail'):      # keep their own origins: they turn about them
    BUILDERS[_n] = (lambda f: lambda: (*f(), {'_keep_origin': True}))(BUILDERS[_n])
if __name__ == '__main__':
    C.run(BUILDERS)
