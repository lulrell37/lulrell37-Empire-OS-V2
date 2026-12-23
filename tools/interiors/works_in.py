"""Inside the port (src/portIn.js furnishes it): The Anchor and the Dockworkers' Hall, the Empire Works car plant, Warehouse 7.
Fronts face -Y; metres; origin on the floor in the middle (hanging pieces: their lowest point).
    .tools/blender.sh -b -t 2 --python tools/interiors/works_in.py -- all | pw_bar pw_robot ...
"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector, Matrix
import dion as DI
from university2 import letters
from steph import (D, C, Lz, rb, turned, pipe, at, flat, glow, RX, RY, RZ, TAU, softbox, loft, pbr, fab, ring)

ST = lambda n, t, r=0.45, m=0.0, k=0.5: (lambda: pbr('pw_' + n, asset='Metal032', tint=t, mix=0.88, rough=r, metal=m, normal=k, size=512))
D.MAKE.update({
    'nav': ST('navy', (0.025, 0.07, 0.17)), 'yel': ST('yellow', (0.72, 0.42, 0.02)), 'org': ST('orange', (0.78, 0.22, 0.02), 0.35), 'red': ST('red', (0.50, 0.035, 0.022)), 'grn': ST('green', (0.05, 0.20, 0.11)),
    'gry': ST('grey', (0.34, 0.36, 0.37)), 'lgr': ST('lightgrey', (0.60, 0.62, 0.62)), 'dkg': ST('darkgrey', (0.07, 0.075, 0.08)), 'blu': ST('blue', (0.04, 0.16, 0.40)), 'mach': ST('machine', (0.20, 0.34, 0.33), 0.4),
    'zn': lambda: pbr('pw_zinc', asset='Metal049A', tint=(0.60, 0.61, 0.62), rough=0.42, metal=0.8, normal=0.5, size=512), 'stl': lambda: pbr('pw_steel', asset='Metal049A', tint=(0.72, 0.73, 0.75), rough=0.24, metal=1.0, normal=0.2, size=512),
    'cst': lambda: pbr('pw_cast', asset='Metal032', tint=(0.045, 0.045, 0.048), rough=0.7, metal=0.3, normal=1.0, size=512), 'brs2': lambda: pbr('pw_brass', asset='Metal049A', tint=(0.76, 0.54, 0.22), rough=0.24, metal=1.0, normal=0.15, size=512),
    'wd': lambda: pbr('pw_oak', asset='Wood051', tint=(0.27, 0.145, 0.068), mix=0.75, rough=0.38, normal=0.5, size=1024), 'dwd': lambda: pbr('pw_darkoak', asset='Wood051', tint=(0.10, 0.05, 0.026), mix=0.78, rough=0.36, normal=0.5, size=1024),
    'ply': lambda: pbr('pw_ply', asset='Wood051', tint=(0.55, 0.38, 0.21), mix=0.8, rough=0.7, normal=0.4, size=512), 'pal': lambda: pbr('pw_pallet', asset='Wood049', tint=(0.42, 0.29, 0.17), mix=0.7, rough=0.9, normal=0.8, size=512),
    'lea': lambda: pbr('pw_leather', asset='Leather026', tint=(0.24, 0.035, 0.024), mix=0.92, rough=0.4, normal=0.6, size=512), 'crd': lambda: flat('pw_card', (0.43, 0.29, 0.165), 0.88), 'crd2': lambda: flat('pw_card2', (0.36, 0.235, 0.13), 0.9), 'tap': lambda: flat('pw_tape', (0.60, 0.47, 0.29), 0.3),
    'blk': lambda: flat('pw_black', (0.018, 0.018, 0.02), 0.55), 'rub': lambda: flat('pw_rubber', (0.022, 0.022, 0.024), 0.85), 'wht': lambda: flat('pw_white', (0.82, 0.82, 0.80), 0.4), 'pap': lambda: flat('pw_paper', (0.80, 0.78, 0.72), 0.8), 'gls': lambda: flat('pw_glass', (0.84, 0.92, 0.92), 0.03, alpha=0.10),
    'wrap': lambda: flat('pw_wrap', (0.86, 0.90, 0.92), 0.12, alpha=0.22), 'lmp': lambda: glow('pw_lamp', (1.0, 0.92, 0.78), (1.0, 0.86, 0.66), 3.0), 'nb': lambda: glow('pw_neonblue', (0.25, 0.65, 1.0), (0.12, 0.5, 1.0), 3.2), 'nr': lambda: glow('pw_neonred', (1.0, 0.25, 0.2), (1.0, 0.12, 0.08), 3.0),
    'ny': lambda: glow('pw_neonamber', (1.0, 0.72, 0.25), (1.0, 0.56, 0.1), 2.6), 'gg': lambda: glow('pw_green', (0.2, 1.0, 0.4), (0.1, 0.9, 0.3), 2.2), 'scrn': lambda: glow('pw_screen', (0.10, 0.28, 0.42), (0.08, 0.26, 0.42), 1.0), 'vest': fab('pw_vest', (0.86, 0.36, 0.02), 0.9, 0.5), 'refl': lambda: flat('pw_reflect', (0.80, 0.82, 0.78), 0.2, metal=0.4),
    'b1': lambda: flat('pw_bottle1', (0.24, 0.11, 0.02), 0.06, alpha=0.75), 'b2': lambda: flat('pw_bottle2', (0.03, 0.15, 0.06), 0.06, alpha=0.8), 'b3': lambda: flat('pw_bottle3', (0.70, 0.80, 0.80), 0.05, alpha=0.35), 'b4': lambda: flat('pw_bottle4', (0.45, 0.18, 0.03), 0.06, alpha=0.8),
    'mir': lambda: flat('pw_mirror', (0.75, 0.78, 0.80), 0.04, metal=1.0), 'rope': lambda: pbr('pw_rope', asset='Wood049', tint=(0.50, 0.38, 0.22), mix=0.85, rough=1.0, normal=1.2, size=512), 'cork': lambda: flat('pw_cork', (0.33, 0.20, 0.10), 0.95),
    'biw': lambda: pbr('pw_bodywhite', asset='Metal049A', tint=(0.52, 0.54, 0.56), rough=0.42, metal=0.85, normal=0.2, size=512),
})
Z = lambda s, h, m, M, loc, d=0.004, rot=None: at(letters(s, h, M[m], (0, 0, 0), depth=d, bevel=0.0), loc, rot)
cyl = lambda M, m, r, h, loc, rot=None, n=24: turned(M, m, [(0, h / 2), (r * 0.94, h / 2), (r, h / 2 - r * 0.06), (r, -h / 2 + r * 0.06), (r * 0.94, -h / 2), (0, -h / 2)], loc, rot, n)
V = Vector


def beam(M, m, a, b, w=0.06, d=0.06, bev=0.004):
    """a square tube from a to b"""
    a, b = V(a), V(b)
    q = b - a
    o = rb(M, m, (w, d, q.length), (0, 0, 0), bev)
    return at(o, (a + b) / 2, q.to_track_quat('Z', 'Y').to_matrix().to_4x4())


def corr(M, m, w, h, x, y, z, pitch=0.14, deep=0.03):
    """a pressed-steel panel facing -Y, its ribs upright; bottom middle at x, z"""
    n = round(w / pitch)
    pts, p = [], w / n
    for i in range(n):
        u = -w / 2 + i * p
        pts += [(u, 0), (u + p * 0.32, 0), (u + p * 0.5, -deep), (u + p * 0.82, -deep)]
    pts.append((w / 2, 0))
    o = loft('co', [[(x + u, y + v, z + k) for u, v in pts] for k in (0, h)], M[m], closed=False, smooth=False)
    C.uv_box(o, 0.6)
    return o


def bottle(M, m, x, y, z, h=0.29, r=0.038, lab=None):
    P = [turned(M, m, [(0, 0), (r, 0), (r, h * 0.55), (r * 0.9, h * 0.64), (r * 0.36, h * 0.76), (r * 0.34, h * 0.96), (0, h * 0.96)], (x, y, z), None, 14), turned(M, 'blk' if lab != 'brs2' else 'brs2', [(0, h * 1.03), (r * 0.42, h * 1.03), (r * 0.42, h * 0.93), (0, h * 0.93)], (x, y, z), None, 10)]
    if lab:
        P.append(turned(M, 'pap' if lab == 'brs2' else lab, [(r * 1.02, h * 0.14), (r * 1.02, h * 0.42)], (x, y, z), None, 14))
    return P


def b_bar():
    """6 m of bar: the front is a container's side, an oak top with a rolled edge, brass rail, five taps"""
    M, P, L = Lz(), [], 6.0
    P += [corr(M, 'nav', L - 0.12, 0.86, 0, -0.30, 0.12), rb(M, 'dkg', (L, 0.62, 0.12), (0, 0.02, 0.06), 0.005), rb(M, 'nav', (L, 0.07, 0.07), (0, -0.31, 1.0), 0.006), rb(M, 'dwd', (L - 0.1, 0.5, 0.02), (0, 0.08, 0.98), 0.0)]
    for x in (-L / 2 + 0.03, L / 2 - 0.03, -1.0, 1.0):
        P.append(rb(M, 'nav', (0.09, 0.1, 0.92), (x, -0.31, 0.56), 0.006))
        for z in (0.17, 0.95):
            P.append(rb(M, 'cst', (0.12, 0.13, 0.09), (x, -0.31, z), 0.012))
    for s in (-1, 1):
        P.append(rb(M, 'nav', (0.05, 0.6, 0.98), (s * (L / 2 - 0.03), 0.0, 0.5), 0.004))
    P += [rb(M, 'wd', (L + 0.16, 0.74, 0.055), (0, -0.03, 1.075), 0.012), rb(M, 'wd', (L + 0.18, 0.06, 0.09), (0, -0.41, 1.07), 0.028), Z('EMPIRE LINE', 0.34, 'wht', M, (0, -0.336, 0.44), 0.003)]
    P.append(pipe(M, 'brs2', [(-L / 2 + 0.1, -0.5, 0.2), (L / 2 - 0.1, -0.5, 0.2)], 0.025))
    for k in range(5):
        P.append(pipe(M, 'brs2', [(-2.7 + k * 1.35, -0.33, 0.2), (-2.7 + k * 1.35, -0.5, 0.2)], 0.016))
    # taps on a ship's rail of brass
    for s in (-0.55, 0.55):
        P.append(turned(M, 'brs2', [(0.07, 0), (0.07, 0.015), (0.035, 0.03), (0.032, 0.36), (0, 0.36)], (s, 0.08, 1.1), None, 20))
    P.append(pipe(M, 'brs2', [(-0.68, 0.08, 1.42), (0.68, 0.08, 1.42)], 0.042))
    for k, c in enumerate(('red', 'nav', 'yel', 'grn', 'wht')):
        x = -0.5 + k * 0.25
        P += [pipe(M, 'stl', [(x, 0.04, 1.42), (x, -0.07, 1.41), (x, -0.09, 1.33)], 0.012), turned(M, 'stl', [(0, 0.03), (0.014, 0.03), (0.02, 0), (0, 0)], (x, 0.04, 1.45), None, 12), turned(M, c, [(0, 0.24), (0.02, 0.235), (0.028, 0.2), (0.018, 0.02), (0.01, 0)], (x, 0.02, 1.47), RX(8), 16)]
    P.append(rb(M, 'stl', (1.4, 0.2, 0.012), (0, -0.09, 1.108), 0.003))
    r = random.Random(4)
    for x in (-2.5, -1.7, 1.4, 2.3):
        P += [turned(M, 'b3', [(0, 0.004), (0.034, 0.004), (0.042, 0.145), (0.04, 0.145), (0.031, 0.012)], (x, -0.12, 1.1), None, 20), turned(M, 'b4', [(0, 0.008), (0.031, 0.012), (0.037, 0.11), (0, 0.11)], (x, -0.12, 1.1), None, 20), turned(M, 'wht', [(0, 0.125), (0.03, 0.123), (0.037, 0.11)], (x, -0.12, 1.1), None, 20)]
        P.append(rb(M, 'cork', (0.1, 0.1, 0.006), (x, -0.12, 1.103), 0.002))
    for x in (-2.1, 1.9):
        P += [rb(M, 'blk', (0.16, 0.1, 0.13), (x, 0.1, 1.17), 0.006), rb(M, 'pap', (0.13, 0.05, 0.1), (x, 0.09, 1.23), 0.002)]
    P.append(rb(M, 'blk', (0.36, 0.3, 0.02), (2.62, 0.1, 1.11), 0.004))
    P.append(at(rb(M, 'scrn', (0.34, 0.012, 0.24), (0, 0, 0), 0.004), (2.62, 0.05, 1.28), RZ(180) @ RX(-14)))
    P.append(at(rb(M, 'blk', (0.36, 0.022, 0.26), (0, 0, 0), 0.006), (2.62, 0.035, 1.28), RZ(180) @ RX(-14)))
    return P, 'The Anchor bar', {}


def b_backbar():
    """the wall behind it: fridges below, bottles on lit shelves, a mirror and a neon anchor"""
    M, P, L = Lz(), [], 6.0
    r = random.Random(8)
    P += [rb(M, 'dwd', (L, 0.5, 0.08), (0, 0, 0.04), 0.004), rb(M, 'wd', (L + 0.04, 0.54, 0.05), (0, -0.01, 0.93), 0.01), rb(M, 'dwd', (L, 0.04, 2.0), (0, 0.24, 1.95), 0.0)]
    for k in range(6):
        x = -L / 2 + 0.5 + k
        if k in (1, 2, 4):
            P += [rb(M, 'blk', (0.94, 0.46, 0.8), (x, 0.03, 0.49), 0.004), rb(M, 'lmp', (0.8, 0.01, 0.02), (x, -0.19, 0.85), 0.0)]
            for z in (0.16, 0.5):
                P.append(rb(M, 'stl', (0.86, 0.006, 0.008), (x, -0.205, z), 0.0))
                for j in range(9):
                    P += bottle(M, ('b1', 'b2', 'b4')[(j // 3 + k) % 3], x - 0.37 + j * 0.092, -0.225, z, 0.24, 0.03, ('red', 'wht', 'nav')[(j // 3 + k) % 3])
            for s in (-0.235, 0.235):
                P += [rb(M, 'gls', (0.45, 0.012, 0.76), (x + s, -0.275, 0.5), 0.003), rb(M, 'stl', (0.018, 0.03, 0.3), (x + s * 0.2, -0.295, 0.55), 0.005)]
                P += [rb(M, 'dkg', (0.03, 0.03, 0.8), (x + s + q * 0.22, -0.275, 0.5), 0.003) for q in (-1, 1)]
        else:
            for s in (-0.24, 0.24):
                P += [rb(M, 'wd', (0.46, 0.022, 0.78), (x + s, -0.255, 0.5), 0.004), rb(M, 'dwd', (0.34, 0.012, 0.64), (x + s, -0.268, 0.5), 0.006), DI.ball(M, 'brs2', 0.014, (x + s * 0.25, -0.285, 0.62), 12)]
            P.append(rb(M, 'dwd', (0.96, 0.46, 0.8), (x, 0.0, 0.49), 0.0))
    # shelves either side of the mirror
    for sx in (-1, 1):
        for z in (1.3, 1.68, 2.06, 2.44):
            P += [rb(M, 'wd', (1.96, 0.24, 0.03), (sx * 1.98, 0.1, z), 0.004), rb(M, 'lmp', (1.88, 0.008, 0.012), (sx * 1.98, 0.21, z - 0.02), 0.0)]
            if z < 2.4:
                x = -0.9
                while x < 0.9:
                    n = r.choice((3, 4, 5))
                    m, h, q, lab = r.choice(('b1', 'b2', 'b3', 'b4')), r.uniform(0.23, 0.31), r.uniform(0.03, 0.043), r.choice(('pap', 'red', 'nav', 'yel', 'brs2', 'blk'))
                    for j in range(n):
                        if x > 0.92:
                            break
                        P += bottle(M, m, sx * 1.98 + x, 0.09 + r.uniform(-0.01, 0.01), z + 0.015, h, q, lab)
                        x += q * 2 + 0.018
                    x += 0.03
        for x in (0.98, 2.98):
            P.append(rb(M, 'dwd', (0.06, 0.28, 2.02), (sx * x, 0.1, 1.95), 0.006))
        for j in range(12):
            P.append(turned(M, 'b3', [(0, 0.004), (0.03, 0.004), (0.037, 0.13), (0.035, 0.13), (0.027, 0.012)], (sx * 1.98 - 0.86 + j * 0.156, 0.08, 2.456), None, 12))
    P += [rb(M, 'mir', (1.84, 0.012, 1.44), (0, 0.205, 1.9), 0.003), rb(M, 'dwd', (6.1, 0.34, 0.12), (0, 0.09, 2.98), 0.012), Z('THE ANCHOR', 0.2, 'brs2', M, (0, 0.18, 1.27), 0.01)]
    A = lambda pts: P.append(pipe(M, 'nb', pts, 0.016))
    c = 1.98
    A([(0, 0.16, c + 0.36), (0, 0.16, c - 0.4)])
    A([(-0.2, 0.16, c + 0.22), (0.2, 0.16, c + 0.22)])
    A([(-0.4, 0.16, c - 0.08), (-0.36, 0.16, c - 0.26), (-0.2, 0.16, c - 0.38), (0, 0.16, c - 0.42), (0.2, 0.16, c - 0.38), (0.36, 0.16, c - 0.26), (0.4, 0.16, c - 0.08)])
    A([(0.08 * math.cos(q), 0.16, c + 0.44 + 0.08 * math.sin(q)) for q in [TAU * k / 16 for k in range(17)]])
    P += [rb(M, 'stl', (0.5, 0.34, 0.36), (0.45, -0.02, 1.14), 0.02), rb(M, 'blk', (0.4, 0.02, 0.12), (0.45, -0.195, 1.24), 0.004), rb(M, 'blk', (0.42, 0.14, 0.03), (0.45, -0.22, 0.98), 0.006)] if False else [turned(M, 'stl', [(0, 0), (0.09, 0), (0.09, 0.2), (0.07, 0.24), (0, 0.24)], (0.55, 0.0, 0.955), None, 24)]
    return P, 'the back bar', {}


def b_booth():
    """two high-backed leather benches and the table between them (along X: he slides in from -Y)"""
    M, P = Lz(), []
    for s in (-1, 1):
        x = s * 0.86
        P += [rb(M, 'dwd', (0.56, 1.36, 0.34), (x, 0, 0.17), 0.006), softbox('seat', (0.54, 1.34, 0.14), radius=0.045, step=0.05, mat=M['lea'], loc=(x - s * 0.01, 0, 0.41)), rb(M, 'dwd', (0.07, 1.42, 1.28), (x + s * 0.3, 0, 0.64), 0.01), rb(M, 'wd', (0.11, 1.46, 0.05), (x + s * 0.3, 0, 1.3), 0.018)]
        for k in range(5):
            P.append(at(softbox('bk', (0.11, 0.262, 0.72), radius=0.045, step=0.04, mat=M['lea']), (x + s * 0.2, -0.53 + k * 0.265, 0.84), RY(s * 7)))
        P.append(rb(M, 'brs2', (0.02, 0.03, 0.5), (x + s * 0.3, -0.725, 1.0), 0.005))
    P += [rb(M, 'wd', (0.78, 1.3, 0.045), (0, 0, 0.75), 0.014), turned(M, 'cst', [(0, 0.03), (0.26, 0.03), (0.27, 0), (0, 0)], (0, 0, 0), None, 32), turned(M, 'cst', [(0.045, 0.02), (0.04, 0.68), (0.16, 0.72), (0.16, 0.728), (0, 0.728)], (0, 0, 0), None, 20)]
    P += [rb(M, 'blk', (0.1, 0.06, 0.1), (0, 0.52, 0.82), 0.004), rb(M, 'red', (0.035, 0.035, 0.15), (-0.09, 0.52, 0.848), 0.012), rb(M, 'yel', (0.035, 0.035, 0.15), (0.09, 0.52, 0.848), 0.012), at(rb(M, 'pap', (0.15, 0.004, 0.22), (0, 0, 0), 0.001), (0, 0.44, 0.88), RX(-12))]
    return P, 'a booth', {}


def b_high():
    """a round standing table made from a cable drum, three stools"""
    M, P = Lz(), []
    P += [turned(M, 'ply', [(0, 0.05), (0.43, 0.05), (0.44, 0.04), (0.44, 0.006), (0.43, 0), (0, 0)], (0, 0, 1.02), None, 48), turned(M, 'ply', [(0, 0.045), (0.36, 0.045), (0.37, 0.035), (0.37, 0), (0, 0)], (0, 0, 0), None, 48), turned(M, 'dwd', [(0.17, 0.04), (0.17, 1.03)], (0, 0, 0), None, 28)]
    for k in range(9):
        a = TAU * k / 9
        P.append(rb(M, 'pal', (0.1, 0.02, 0.98), (0, 0, 0), 0.003))
        at(P[-1], (0.175 * math.cos(a), 0.175 * math.sin(a), 0.53), RZ(math.degrees(a) + 90))
    for k in range(6):
        a = TAU * k / 6
        P.append(turned(M, 'cst', [(0, 0.016), (0.012, 0.014), (0.016, 0)], (0.31 * math.cos(a), 0.31 * math.sin(a), 1.068), None, 10))
    for k in range(3):
        a = TAU * k / 3 + 0.4
        x, y = 0.74 * math.cos(a), 0.74 * math.sin(a)
        P += [turned(M, 'lea', [(0, 0.075), (0.12, 0.073), (0.165, 0.055), (0.175, 0.025), (0.165, 0), (0, 0)], (x, y, 0.71), None, 32), turned(M, 'cst', [(0, 0), (0.15, 0), (0.15, 0.02), (0, 0.02)], (x, y, 0.695), None, 24), ring(M, 'cst', 0.19, 0.011, (x, y, 0.28))]
        for j in range(4):
            q = TAU * j / 4 + 0.78
            P.append(pipe(M, 'cst', [(x + 0.1 * math.cos(q), y + 0.1 * math.sin(q), 0.7), (x + 0.215 * math.cos(q), y + 0.215 * math.sin(q), 0.0)], 0.013))
    P += bottle(M, 'b1', 0.12, 0.05, 1.07, 0.24, 0.03, 'red') + bottle(M, 'b2', -0.16, -0.1, 1.07, 0.24, 0.03, 'wht')
    return P, 'a standing table', {}


def b_darts():
    """a dartboard in its cabinet, chalk scores either side"""
    M, P, c = Lz(), [], 1.73
    P += [rb(M, 'dwd', (0.62, 0.06, 0.62), (0, 0.0, c), 0.008), turned(M, 'rub', [(0, 0.03), (0.225, 0.03), (0.23, 0.025), (0.23, 0)], (0, -0.03, c), RX(90), 60)]
    y = -0.0615
    def sector(m, r0, r1, a0, a1, d):
        n = 4
        A = [a0 + (a1 - a0) * i / n for i in range(n + 1)]
        v = [(r1 * math.sin(a), y - d, c + r1 * math.cos(a)) for a in A] + [(r0 * math.sin(a), y - d, c + r0 * math.cos(a)) for a in reversed(A)]
        P.append(C.mesh_obj('sc', v, [tuple(reversed(range(len(v))))], M[m]))
    N = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5]
    for k in range(20):
        a0, a1 = TAU * (k - 0.5) / 20, TAU * (k + 0.5) / 20
        e = k % 2
        sector('wht' if e else 'blk', 0.016, 0.17, a0, a1, 0.0)
        sector('grn' if e else 'red', 0.099, 0.107, a0, a1, 0.0008)
        sector('grn' if e else 'red', 0.162, 0.17, a0, a1, 0.0008)
        a = TAU * k / 20
        P.append(Z(str(N[k]), 0.03, 'wht', M, (0.198 * math.sin(a), y - 0.001, c + 0.198 * math.cos(a) - 0.0), 0.002))
    P += [turned(M, 'grn', [(0, 0.003), (0.016, 0.003), (0.016, 0)], (0, y, c), RX(90), 20), turned(M, 'red', [(0, 0.005), (0.0064, 0.005), (0.0064, 0)], (0, y, c), RX(90), 16)]
    for s in (-1, 1):                    # the open doors with their slates
        P += [at(rb(M, 'dwd', (0.31, 0.03, 0.62), (0, 0, 0), 0.006), (s * 0.455, -0.03, c), RZ(s * 14)), at(rb(M, 'blk', (0.26, 0.006, 0.54), (0, 0, 0), 0.0), (s * 0.455 - s * 0.004, -0.048, c), RZ(s * 14))]
        for i, t in enumerate(('301', '241', '180', '96') if s < 0 else ('301', '261', '204', '143')):
            P.append(Z(t, 0.055, 'wht', M, (s * 0.455, -0.058, c + 0.18 - i * 0.11), 0.0008, RZ(s * 14)))
    for i, (x, z) in enumerate(((0.02, 0.1), (-0.05, 0.09), (0.03, -0.13))):
        P += [pipe(M, 'stl', [(x, y, c + z), (x, y - 0.06, c + z + 0.003)], 0.003), pipe(M, 'brs2', [(x, y - 0.03, c + z + 0.002), (x, y - 0.08, c + z + 0.004)], 0.005)]
        for q in range(4):
            P.append(at(rb(M, ('red', 'nav', 'red')[i], (0.0012, 0.04, 0.02), (0, 0, 0.011), 0.0), (x, y - 0.115, c + z + 0.005), RY(q * 90)))
    P += [rb(M, 'dkg', (0.6, 0.12, 0.03), (0, -0.05, c + 0.38), 0.006), rb(M, 'lmp', (0.5, 0.05, 0.008), (0, -0.06, c + 0.362), 0.0)]
    return P, 'a dartboard', {}


def b_juke():
    """a jukebox: arched, lit from inside, chrome ribs"""
    M, P = Lz(), []
    W, H, Dp = 0.86, 1.52, 0.58
    arch = lambda k, y, e=0.0: [(-W / 2 + k, y, 0.08 + e), (-W / 2 + k, y, 1.02)] + [((W / 2 - k) * -math.cos(math.pi * i / 48), y, 1.02 + (H - 1.02 - k) * math.sin(math.pi * i / 48)) for i in range(1, 48)] + [(W / 2 - k, y, 1.02), (W / 2 - k, y, 0.08 + e)]
    P += [loft('case', [arch(0, Dp / 2), arch(0, -Dp / 2 + 0.05), arch(0.03, -Dp / 2)], M['dwd'], cap_start=True, cap_end=True, smooth=False), rb(M, 'blk', (W - 0.06, Dp - 0.06, 0.09), (0, 0, 0.045), 0.0)]
    C.uv_box(P[0], 0.9)
    for k, m, r in ((0.05, 'nr', 0.02), (0.1, 'stl', 0.012), (0.145, 'ny', 0.02), (0.19, 'stl', 0.012)):
        pts = [(x, -Dp / 2 - 0.005, z) for x, _, z in arch(k, 0)]
        P.append(pipe(M, m, pts, r))
    P += [rb(M, 'scrn', (0.42, 0.02, 0.3), (0, -Dp / 2 - 0.004, 1.12), 0.004), rb(M, 'stl', (0.46, 0.03, 0.02), (0, -Dp / 2 - 0.012, 0.95), 0.004)]
    for i in range(9):
        P.append(rb(M, ('red', 'nav', 'yel', 'grn', 'wht')[i % 5], (0.036, 0.004, 0.24), (-0.17 + i * 0.0425, -Dp / 2 - 0.018, 1.12), 0.001))
    P.append(at(rb(M, 'stl', (0.48, 0.16, 0.02), (0, 0, 0), 0.004), (0, -Dp / 2 - 0.05, 0.86), RX(24)))
    for i in range(20):
        P.append(at(rb(M, 'wht' if i % 3 else 'nr', (0.032, 0.026, 0.012), (-0.19 + (i % 10) * 0.042, -0.03 + (i // 10) * 0.05, 0.014), 0.003), (0, -Dp / 2 - 0.05, 0.86), RX(24)))
    for i in range(9):
        P.append(rb(M, 'stl', (0.014, 0.02, 0.48), (-0.2 + i * 0.05, -Dp / 2 - 0.01, 0.46), 0.004))
    P += [rb(M, 'blk', (0.44, 0.012, 0.5), (0, -Dp / 2 - 0.002, 0.46), 0.0), rb(M, 'ny', (0.38, 0.004, 0.03), (0, -Dp / 2 - 0.01, 0.74), 0.0)]
    return P, 'a jukebox', {}


def b_lamp():
    """an enamel yard lamp on its flex: hangs, origin its rim"""
    M, P = Lz(), []
    P += [turned(M, 'nav', [(0.045, 0.24), (0.06, 0.2), (0.1, 0.17), (0.2, 0.08), (0.225, 0.02), (0.225, 0.0), (0.217, 0.0), (0.19, 0.07), (0.09, 0.155), (0, 0.17)], (0, 0, 0), None, 40), turned(M, 'wht', [(0.216, 0.004), (0.188, 0.072), (0.09, 0.15), (0, 0.16)], (0, 0, -0.002), None, 36), DI.ball(M, 'lmp', 0.048, (0, 0, 0.075), 18), turned(M, 'brs2', [(0, 0.33), (0.03, 0.32), (0.04, 0.24), (0, 0.24)], (0, 0, 0), None, 20), pipe(M, 'blk', [(0, 0, 0.32), (0, 0, 1.3)], 0.006), turned(M, 'nav', [(0, 1.3), (0.06, 1.3), (0.055, 1.27), (0, 1.26)], (0, 0, 0), None, 20)]
    return P, 'a yard lamp', {}


def b_anchor():
    """on the wall: an iron stock anchor hung with rope, and a ring buoy"""
    M, P = Lz(), []
    c = 1.75
    P += [pipe(M, 'cst', [(0, 0, c + 0.62), (0, 0, c - 0.6)], 0.04), pipe(M, 'cst', [(-0.4, -0.0, c + 0.42), (0.4, 0, c + 0.42)], 0.03)]
    for s in (-1, 1):
        pts = [(s * 0.62 * math.sin(a), 0, c + 0.05 - 0.66 * math.cos(a)) for a in [i * 0.17 for i in range(8)]]
        P.append(pipe(M, 'cst', pts, 0.045))
        e = V(pts[-1])
        P.append(loft('fl', [[tuple(e + V((s * a, b, d))) for a, b, d in q] for q in (((-0.13, -0.1, -0.1), (-0.13, 0.1, -0.1), (-0.1, 0.1, -0.12), (-0.1, -0.1, -0.12)), ((-0.02, -0.012, 0.2), (-0.02, 0.012, 0.2), (0.0, 0.012, 0.19), (0.0, -0.012, 0.19)))], M['cst'], cap_start=True, cap_end=True, smooth=False))
        P.append(DI.ball(M, 'cst', 0.045, (s * 0.4, 0, c + 0.42), 14))
    P.append(ring(M, 'cst', 0.11, 0.022, (0, 0, c + 0.74), RX(90)))
    P.append(C.tube('rp', [(0.0, -0.05, c + 0.86), (0.08, -0.06, c + 0.7), (-0.07, -0.07, c + 0.45), (0.08, -0.07, c + 0.2), (-0.07, -0.07, c - 0.05), (0.1, -0.06, c - 0.35), (0.35, -0.05, c - 0.5), (0.6, -0.04, c - 0.38)], radius=0.022, mat=M['rope'], res=10))
    x = 1.02
    P.append(ring(M, 'wht', 0.27, 0.07, (x, -0.02, c), RX(90)))
    for k in range(4):
        a = TAU * k / 4 + 0.78
        P.append(at(turned(M, 'red', [(0.078, -0.07), (0.078, 0.07)], (0, 0, 0), None, 20), (x + 0.27 * math.cos(a), -0.02, c + 0.27 * math.sin(a)), RY(-math.degrees(a))))
    P.append(ring(M, 'rope', 0.36, 0.01, (x, -0.02, c), RX(90)))
    return P, 'an anchor and a ring buoy', {}


# ---------------------------------------------------------------- the hiring hall
def b_hire():
    """the hiring window: a counter behind glass with two hatches, the sign over it, lit"""
    M, P, W = Lz(), [], 4.2
    P += [rb(M, 'nav', (W, 0.5, 1.02), (0, 0.05, 0.51), 0.006), rb(M, 'wd', (W + 0.06, 0.66, 0.05), (0, -0.01, 1.05), 0.012), rb(M, 'nav', (W, 0.16, 0.5), (0, 0.18, 2.72), 0.008), rb(M, 'cst', (W, 0.02, 0.12), (0, -0.21, 0.06), 0.0)]
    for k in range(4):
        P += [rb(M, 'dkg', (0.92, 0.012, 0.72), (-1.545 + k * 1.03, -0.206, 0.56), 0.004), rb(M, 'nav', (0.84, 0.012, 0.64), (-1.545 + k * 1.03, -0.214, 0.56), 0.006)]
    P.append(Z('HIRING HALL', 0.24, 'ny', M, (0, 0.092, 2.73), 0.02))
    for x in (-W / 2 + 0.04, -0.05, W / 2 - 0.04):
        P.append(rb(M, 'dkg', (0.07, 0.08, 1.42), (x, 0.18, 1.78), 0.004))
    for s in (-1, 1):
        x = s * 1.06
        P += [rb(M, 'gls', (1.92, 0.012, 1.0), (x, 0.18, 1.98), 0.002), rb(M, 'dkg', (1.98, 0.05, 0.04), (x, 0.18, 1.46), 0.003)]
        P += [rb(M, 'blk', (0.5, 0.34, 0.02), (x, 0.0, 1.085), 0.004), rb(M, 'pap', (0.21, 0.297, 0.012), (x - 0.42, -0.06, 1.082), 0.001), pipe(M, 'nav', [(x - 0.3, -0.12, 1.085), (x - 0.24, -0.02, 1.085)], 0.005)]
        P += [Z('WINDOW %d' % (1 if s < 0 else 2), 0.09, 'wht', M, (x, 0.17, 2.36), 0.002), rb(M, 'gg' if s < 0 else 'nr', (0.06, 0.03, 0.06), (x + 0.75, 0.15, 2.38), 0.01)]
        P += [ring(M, 'stl', 0.1, 0.008, (x + 0.35, 0.18, 1.72), RX(90))] + [pipe(M, 'stl', [(x + 0.35 + q * 0.03, 0.17, 1.72 - math.sqrt(0.0095 - (q * 0.03) ** 2)), (x + 0.35 + q * 0.03, 0.17, 1.72 + math.sqrt(0.0095 - (q * 0.03) ** 2))], 0.003) for q in (-2, -1, 0, 1, 2)]
    return P, 'the hiring window', {}


def b_shifts():
    """the shift board: berths and trades down the side, brass hooks with name tags"""
    M, P, W, H, c = Lz(), [], 3.0, 1.7, 1.75
    r = random.Random(3)
    P += [rb(M, 'wd', (W + 0.12, 0.05, H + 0.12), (0, 0.0, c), 0.012), rb(M, 'grn', (W, 0.012, H), (0, -0.028, c), 0.0), Z("TODAY'S SHIFTS", 0.15, 'wht', M, (0, -0.036, c + H / 2 - 0.17), 0.003)]
    rows = ('BERTH 1', 'BERTH 2', 'YARD', 'RAIL', 'WAREHOUSE', 'WORKS')
    for i, t in enumerate(rows):
        z = c + H / 2 - 0.46 - i * 0.205
        o = Z(t, 0.075, 'ny', M, (-1.12, -0.036, z), 0.002)
        P += [o, rb(M, 'wht', (W - 0.12, 0.002, 0.004), (0, -0.0345, z - 0.1), 0.0)]
        for k in range(8):
            x = -0.52 + k * 0.255
            P.append(pipe(M, 'brs2', [(x, -0.03, z + 0.05), (x, -0.055, z + 0.05), (x, -0.058, z + 0.066)], 0.004))
            if r.random() < 0.74:
                P += [at(rb(M, r.choice(('wht', 'yel', 'wht', 'red')), (0.17, 0.005, 0.085), (0, 0, 0), 0.003), (x, -0.05, z + 0.002), RY(r.uniform(-5, 5))), Z(r.choice(('MARCUS', 'DEE', 'RUIZ', 'KOFI', 'TESS', 'BIG AL', 'JUNE', 'OTIS', 'LENA', 'WHIT')), 0.034, 'blk', M, (x, -0.0545, z), 0.0008)]
    P += [rb(M, 'wd', (W, 0.09, 0.025), (0, -0.05, c - H / 2 - 0.02), 0.004), rb(M, 'wht', (0.09, 0.02, 0.02), (0.6, -0.06, c - H / 2 + 0.002), 0.004)]
    return P, 'the shift board', {}


def b_row():
    """five steel folding chairs in a row, facing -Y"""
    M, P = Lz(), []
    for k in range(5):
        x = -1.2 + k * 0.6
        seat = lambda e, d: [(x + a * (0.21 - e), y, 0.45 + z + d) for a, y, z in ((-1, -0.2 + e, 0.0), (1, -0.2 + e, 0.0), (1, 0.18 - e, -0.02), (-1, 0.18 - e, -0.02))]
        P += [loft('st', [seat(0, 0), seat(0, 0.012), seat(0.02, 0.016)], M['nav'], cap_start=True, cap_end=True, smooth=False)]
        P.append(loft('bk', [[(x + 0.21 * math.sin(a) * 1.05, 0.2 + 0.035 * math.cos(a * 1.6) + t, z) for a in [-1 + 0.25 * i for i in range(9)]] for z, t in ((0.66, 0.02), (0.7, 0.025), (0.86, 0.05), (0.89, 0.05))], M['nav'], closed=False))
        C.solidify(P[-1], 0.012)
        for s in (-1, 1):
            u = x + s * 0.225
            P += [pipe(M, 'dkg', [(u, 0.27, 0.89), (u, 0.2, 0.62), (u, -0.24, 0.0)], 0.011), pipe(M, 'dkg', [(u - s * 0.012, -0.14, 0.45), (u - s * 0.012, 0.24, 0.0)], 0.011)]
        P += [pipe(M, 'dkg', [(x - 0.225, -0.18, 0.09), (x + 0.225, -0.18, 0.09)], 0.008), pipe(M, 'dkg', [(x - 0.21, 0.17, 0.09), (x + 0.21, 0.17, 0.09)], 0.008)]
    return P, 'a row of folding chairs', {}


def b_lectern():
    """the union's lectern, its seal on the front, a microphone"""
    M, P = Lz(), []
    P += [rb(M, 'wd', (0.62, 0.42, 0.06), (0, 0, 0.03), 0.01), rb(M, 'wd', (0.5, 0.34, 1.07), (0, 0, 0.585), 0.008), at(rb(M, 'wd', (0.7, 0.5, 0.035), (0, 0, 0), 0.01), (0, 0.02, 1.115), RX(-14)), at(rb(M, 'pap', (0.42, 0.297, 0.012), (0, 0, 0.026), 0.001), (0, 0.02, 1.115), RX(-14)), at(rb(M, 'wd', (0.66, 0.02, 0.03), (0, 0.235, 0.03), 0.004), (0, 0.02, 1.115), RX(-14))]
    P += [turned(M, 'brs2', [(0, 0.014), (0.16, 0.014), (0.17, 0.008), (0.17, 0)], (0, -0.17, 0.7), RX(90), 48), turned(M, 'nav', [(0, 0.017), (0.145, 0.017), (0.145, 0.01)], (0, -0.17, 0.7), RX(90), 48)]
    y = -0.19
    P += [pipe(M, 'brs2', [(0, y, 0.77), (0, y, 0.63)], 0.007), pipe(M, 'brs2', [(-0.03, y, 0.745), (0.03, y, 0.745)], 0.006), pipe(M, 'brs2', [(-0.065, y, 0.68), (-0.045, y, 0.645), (0, y, 0.628), (0.045, y, 0.645), (0.065, y, 0.68)], 0.007), Z('LOCAL 214', 0.032, 'brs2', M, (0, -0.189, 0.585), 0.002)]
    P += [pipe(M, 'blk', [(0.16, 0.12, 1.12), (0.16, 0.14, 1.3), (0.1, 0.18, 1.42)], 0.006), turned(M, 'blk', [(0, 0.05), (0.016, 0.045), (0.018, 0.01), (0.01, 0), (0, 0)], (0.1, 0.18, 1.41), RX(-40), 16)]
    return P, 'the lectern', {}


def b_banner():
    """the union's banner on its pole: deep blue cloth, gold fringe"""
    M, P, W, H = Lz(), [], 2.6, 1.5
    c = 2.35
    f = lambda u, v: (u * W / 2, -0.03 - 0.02 * math.sin(u * 7) * v, c + H / 2 - v * H + 0.03 * v * math.cos(u * math.pi) * 0.4)
    o = loft('bn', [[f(-1 + 2 * i / 40, j / 12) for i in range(41)] for j in range(13)], M['nav'], closed=False)
    C.solidify(o, 0.006)
    P += [o, pipe(M, 'wd', [(-W / 2 - 0.12, -0.03, c + H / 2 + 0.01), (W / 2 + 0.12, -0.03, c + H / 2 + 0.01)], 0.02)] + [DI.ball(M, 'brs2', 0.035, (s * (W / 2 + 0.14), -0.03, c + H / 2 + 0.01), 16) for s in (-1, 1)]
    for i in range(66):
        u = -1 + 2 * (i + 0.5) / 66
        a = V(f(u, 1))
        P.append(rb(M, 'yel', (0.03, 0.008, 0.1), tuple(a + V((0, 0, -0.045))), 0.002))
    P += [Z('BUILT BY HANDS', 0.2, 'yel', M, (0, -0.062, c + 0.42), 0.004), Z("DOCKWORKERS' LOCAL 214", 0.11, 'wht', M, (0, -0.062, c - 0.5), 0.004), Z('EMPIRE CITY  ·  1921', 0.075, 'wht', M, (0, -0.062, c - 0.64), 0.004)]
    y = -0.066
    for pts in ([(0, y, c + 0.22), (0, y, c - 0.3)], [(-0.13, y, c + 0.12), (0.13, y, c + 0.12)], [(-0.27, y, c - 0.08), (-0.2, y, c - 0.23), (0, y, c - 0.31), (0.2, y, c - 0.23), (0.27, y, c - 0.08)]):
        P.append(pipe(M, 'yel', pts, 0.018))
    P.append(ring(M, 'yel', 0.05, 0.015, (0, y, c + 0.27), RX(90)))
    return P, "the local's banner", {}


def b_vests():
    """a rail of pegs: orange vests, hard hats on the shelf over them"""
    M, P, W = Lz(), [], 2.4
    P += [rb(M, 'wd', (W, 0.03, 0.14), (0, 0.0, 1.62), 0.006), rb(M, 'wd', (W, 0.28, 0.03), (0, -0.12, 1.86), 0.006)] + [rb(M, 'cst', (0.03, 0.22, 0.03), (x, -0.1, 1.83), 0.004) for x in (-1.1, 0, 1.1)]
    for k in range(6):
        x = -1.0 + k * 0.4
        P.append(pipe(M, 'brs2', [(x, -0.01, 1.62), (x, -0.08, 1.61), (x, -0.095, 1.645)], 0.007))
        prof = lambda z, w, d: [(x + w * math.cos(a), -0.1 + d * math.sin(a), z) for a in [TAU * i / 24 for i in range(24)]]
        o = loft('vs', [prof(0.98, 0.15, 0.062), prof(1.05, 0.155, 0.062), prof(1.3, 0.15, 0.056), prof(1.42, 0.135, 0.05), prof(1.54, 0.14, 0.036), prof(1.6, 0.075, 0.022)], M['vest'], cap_end=True)
        P.append(o)
        for z in (1.1, 1.2):
            P.append(loft('rf', [prof(z, 0.1575, 0.0645), prof(z + 0.05, 0.1565, 0.0635)], M['refl']))
        for s in (-1, 1):
            P.append(at(rb(M, 'refl', (0.035, 0.004, 0.32), (0, 0, 0), 0.0), (x + s * 0.075, -0.153, 1.4), RX(4)))
        m = ('yel', 'wht', 'yel', 'blu', 'yel', 'wht')[k]
        P += [turned(M, m, [(0, 0.155), (0.05, 0.15), (0.1, 0.115), (0.125, 0.05), (0.13, 0.012), (0.145, 0.004), (0.145, 0), (0, 0)], (x, -0.12, 1.877), None, 32), rb(M, m, (0.03, 0.2, 0.02), (x, -0.12, 2.03), 0.008), at(turned(M, m, [(0, 0.004), (0.12, 0.004), (0.12, 0)], (0, 0, 0), None, 24), (x, -0.2, 1.882), RX(6))]
    return P, 'vests and hard hats', {}


def b_lockers():
    """four steel lockers"""
    M, P = Lz(), []
    P.append(rb(M, 'dkg', (1.6, 0.46, 0.1), (0, 0, 0.05), 0.0))
    for k in range(4):
        x = -0.6 + k * 0.4
        P += [rb(M, 'blu', (0.396, 0.48, 1.8), (x, 0.0, 1.0), 0.003), rb(M, 'blu', (0.37, 0.016, 1.74), (x, -0.247, 1.0), 0.005), rb(M, 'stl', (0.022, 0.024, 0.14), (x + 0.13, -0.265, 1.02), 0.005), rb(M, 'wht', (0.09, 0.003, 0.045), (x, -0.257, 1.66), 0.001), Z(str(21 + k), 0.03, 'blk', M, (x, -0.259, 1.66), 0.0006)]
        for z in (1.74, 1.77, 1.8, 0.24, 0.27, 0.3):
            P.append(rb(M, 'dkg', (0.2, 0.004, 0.01), (x, -0.2555, z), 0.001))
        if k in (0, 2):
            P += [rb(M, 'brs2', (0.036, 0.016, 0.034), (x + 0.13, -0.285, 0.93), 0.005)]
    return P, 'four lockers', {}


# ---------------------------------------------------------------- the car plant
def b_line():
    """six metres of assembly conveyor along X: slat bed between skirts, a light curtain, foot plates"""
    M, P, L = Lz(), [], 6.0
    P += [rb(M, 'dkg', (L, 2.0, 0.12), (0, 0, 0.06), 0.0)]
    for s in (-1, 1):
        P += [rb(M, 'yel', (L, 0.12, 0.34), (0, s * 1.02, 0.17), 0.01), rb(M, 'stl', (L, 0.05, 0.02), (0, s * 1.02, 0.35), 0.003), rb(M, 'zn', (L, 0.62, 0.03), (0, s * 1.42, 0.035), 0.004)]
        for k in range(8):
            P.append(at(rb(M, 'blk', (0.12, 0.004, 0.36), (0, 0, 0), 0.0), (-L / 2 + 0.42 + k * 0.75, s * 1.0825, 0.17), RY(35)))
        for k in range(4):
            P.append(rb(M, 'rub', (1.42, 0.52, 0.012), (-L / 2 + 0.75 + k * 1.5, s * 1.42, 0.056), 0.004))
    for k in range(40):
        P.append(rb(M, 'gry', (0.142, 1.86, 0.03), (-L / 2 + 0.075 + k * 0.15, 0, 0.215), 0.004))
    for s in (-0.62, 0.62):
        P.append(rb(M, 'stl', (L, 0.06, 0.03), (0, s, 0.243), 0.003))
    return P, 'the line', {}


def carbody(keep, biw):
    """one of the game's own cars with parts left off, along X, its belly at z 0"""
    bpy.ops.import_scene.gltf(filepath=os.path.join(os.path.dirname(__file__), '..', '..', 'assets', 'models', 'vehicles', 'f_coupe_02.glb'))
    obs = [o for o in bpy.context.selected_objects if o.type == 'MESH']
    for o in list(bpy.context.selected_objects):
        if o.type != 'MESH':
            bpy.data.objects.remove(o)
    out = []
    M = Lz()
    for o in obs:
        o.data = o.data.copy()
        o.data.transform(o.matrix_world)
        o.parent = None
        o.matrix_world = Matrix()
        names = [m.name.split('.')[0] for m in o.data.materials]
        drop = {i for i, n in enumerate(names) if n not in keep}
        import bmesh
        b = bmesh.new()
        b.from_mesh(o.data)
        bmesh.ops.delete(b, geom=[f for f in b.faces if f.material_index in drop], context='FACES')
        bmesh.ops.remove_doubles(b, verts=b.verts, dist=0.0008)
        seen, kill = set(), []                     # the wheels' own arch rings: loose hoops as wide as they are high
        for v in b.verts:
            if v in seen:
                continue
            isl, st = [], [v]
            seen.add(v)
            while st:
                a = st.pop()
                isl.append(a)
                for e in a.link_edges:
                    n = e.other_vert(a)
                    if n not in seen:
                        seen.add(n)
                        st.append(n)
            d = sorted(max(q.co[k] for q in isl) - min(q.co[k] for q in isl) for k in range(3))
            if 0.35 < d[2] < 0.85 and d[1] > 0.8 * d[2] and d[0] < 0.3:
                kill += isl
        print('hoops', len(kill))
        if biw or True:
            bmesh.ops.delete(b, geom=kill, context='VERTS')
        b.to_mesh(o.data)
        b.free()
        if biw:
            for i, n in enumerate(names):
                o.data.materials[i] = M['biw'] if n in ('paint_body', 'underbody') else M['dkg']
        out.append(o)
    for i, o in enumerate(out):
        xs = [v.co for v in o.data.vertices]
        lo = [min(c[k] for c in xs) for k in range(3)]
        hi = [max(c[k] for c in xs) for k in range(3)]
        T = Matrix.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2]))
        o.data.transform(T)
        if hi[1] - lo[1] > hi[0] - lo[0]:
            o.data.transform(RZ(90))
    return M, out


def skid(M, P, h=0.42):
    for s in (-0.55, 0.55):
        P += [rb(M, 'org', (4.4, 0.1, 0.1), (0, s, 0.05), 0.008)]
        for x in (-1.45, 1.45):
            P += [rb(M, 'org', (0.1, 0.1, h - 0.06), (x, s, h / 2), 0.006), rb(M, 'rub', (0.16, 0.14, 0.03), (x, s, h - 0.02), 0.006)]
    for x in (-1.9, -0.6, 0.6, 1.9):
        P.append(rb(M, 'org', (0.08, 1.1, 0.08), (x, 0, 0.05), 0.006))


def b_shell():
    """a body in bare steel on its skid"""
    M, P = carbody({'paint_body', 'underbody'}, True)
    for o in P:
        o.data.transform(Matrix.Translation((0, 0, 0.42)))
    skid(M, P)
    return P, 'a bare body shell', {}


def b_painted():
    """the same car painted, glass and lamps in, waiting for its wheels"""
    M, P = carbody({'paint_body', 'glass_car', 'plastic_black', 'lamp_head', 'chrome', 'lamp_amber', 'lamp_tail', 'plate', 'underbody', 'rubber_trim', 'brake_disc', 'caliper'}, False)
    for o in P:
        o.data.transform(Matrix.Translation((0, 0, 0.42)))
    skid(M, P)
    return P, 'a painted car on its skid', {}


def b_robot():
    """a six-axis welding robot, arm reaching out to -Y"""
    M, P = Lz(), []
    c = 'org'
    P += [rb(M, 'dkg', (0.95, 0.95, 0.06), (0, 0, 0.03), 0.006), turned(M, c, [(0.36, 0.06), (0.36, 0.12), (0.3, 0.18), (0.28, 0.42), (0.33, 0.46), (0.33, 0.56), (0, 0.56)], (0, 0, 0), None, 40), turned(M, 'blk', [(0.335, 0.44), (0.345, 0.45), (0.345, 0.47), (0.335, 0.48)], (0, 0, 0), None, 40)]
    for a in range(4):
        P.append(turned(M, 'zn', [(0, 0.05), (0.03, 0.045), (0.035, 0)], (0.4 * (1 if a % 2 else -1), 0.4 * (1 if a > 1 else -1), 0.06), None, 6))
    sh, el, wr = V((0.0, -0.12, 0.86)), V((0.0, 0.42, 1.86)), V((0.0, -0.95, 2.12))
    P += [softbox('tr', (0.5, 0.6, 0.5), radius=0.1, step=0.06, mat=M[c], loc=(0, -0.02, 0.78)), cyl(M, c, 0.235, 0.62, sh, RY(90), 40), cyl(M, 'blk', 0.14, 0.68, sh, RY(90), 32)]
    def limb(a, b, w0, w1, x, t=0.16):
        q = (b - a).to_track_quat('Z', 'X').to_matrix().to_4x4()
        n = (b - a).length
        R = lambda w, z: [(tx * t / 2, w * math.cos(k) if False else 0, z) for tx, k in ()]
        prof = lambda w, z, e: [(w * math.cos(k) * (1 if abs(math.cos(k)) > 0.5 else 1.0), e * t / 2 * math.sin(k) ** 1, z) for k in [TAU * i / 28 for i in range(28)]]
        o = loft('lb', [prof(w0 * 0.96, 0, 1), prof(w0, 0.06, 1.0), prof((w0 + w1) / 2 * 0.86, n / 2, 0.9), prof(w1, n - 0.05, 1.0), prof(w1 * 0.95, n, 0.98)], M[c], cap_start=True, cap_end=True)
        return at(o, a + V((x, 0, 0)), q @ RZ(90))
    P += [limb(sh, el, 0.2, 0.15, 0.22, 0.17), limb(sh, el, 0.2, 0.15, -0.22, 0.17)]
    P += [cyl(M, c, 0.2, 0.52, el, RY(90), 40), cyl(M, 'blk', 0.12, 0.62, el, RY(90), 32), softbox('fb', (0.34, 0.5, 0.36), radius=0.08, step=0.05, mat=M[c], loc=tuple(el + V((0, 0.05, 0.12))))]
    d = (wr - el).normalized()
    q = d.to_track_quat('Z', 'X').to_matrix().to_4x4()
    n = (wr - el).length
    P += [at(turned(M, c, [(0.17, 0), (0.17, 0.2), (0.135, 0.3), (0.105, n - 0.12), (0.12, n - 0.08), (0.12, n), (0, n)], (0, 0, 0), None, 36), el, q), cyl(M, 'blk', 0.09, 0.3, wr, RY(90), 28), cyl(M, c, 0.105, 0.22, wr, RY(90), 32)]
    e = wr + V((0, -0.1, -0.34))
    P += [pipe(M, 'gry', [tuple(wr), tuple(wr + V((0, -0.08, -0.16))), tuple(e)], 0.06), cyl(M, 'blk', 0.085, 0.05, e, None, 28)]
    for s in (-1, 1):                     # the spot-welding gun: two jaws
        P.append(pipe(M, 'brs2', [tuple(e + V((0, 0.02, -0.03))), tuple(e + V((0, s * 0.16, -0.14))), tuple(e + V((0, s * 0.17, -0.42))), tuple(e + V((0, s * 0.03, -0.46)))], 0.024))
    P += [rb(M, 'gry', (0.16, 0.2, 0.14), tuple(e + V((0, 0, -0.1))), 0.02)]
    P.append(pipe(M, 'blk', [(0.3, 0.3, 0.1), (0.34, 0.42, 0.7), (0.36, 0.66, 1.4), (0.3, 0.62, 2.1), (0.12, 0.2, 2.34), (0.12, -0.4, 2.36), (0.1, -0.86, 2.3), (0.06, -1.05, 2.0), (0.04, -1.05, 1.8)], 0.034))
    P.append(at(Z('EMPIRE', 0.13, 'blk', M, (0, 0, 0), 0.003), (0.309, 0.13, 1.3), RZ(90) @ RY(-62)))
    P += [turned(M, 'ny', [(0, 0.09), (0.035, 0.08), (0.045, 0.01), (0.045, 0)], (0, 0.18, 2.16), None, 18)]
    return P, 'a welding robot', {}


def b_press():
    """a stamping press five metres high, a door skin half out of it"""
    M, P = Lz(), []
    W, Dp, H = 3.2, 2.2, 5.2
    P += [rb(M, 'mach', (W + 0.3, Dp + 0.3, 0.5), (0, 0, 0.25), 0.03), rb(M, 'mach', (W, Dp, 1.25), (0, 0, H - 0.62), 0.05), rb(M, 'cst', (W - 1.0, Dp - 0.5, 0.35), (0, -0.05, 0.67), 0.02)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            P.append(rb(M, 'mach', (0.52, 0.6, 3.52), (sx * (W / 2 - 0.26), sy * (Dp / 2 - 0.3), 2.21), 0.03))
            P.append(rb(M, 'yel', (0.05, 0.05, 1.7), (sx * (W / 2 - 0.55), sy * (Dp / 2 - 0.1), 1.6), 0.004))
    P += [rb(M, 'cst', (W - 1.1, Dp - 0.6, 0.5), (0, -0.05, 2.15), 0.02), rb(M, 'mach', (W - 1.1, Dp - 0.5, 1.1), (0, -0.02, 2.95), 0.03)]
    for sx in (-0.7, 0.7):
        P.append(cyl(M, 'stl', 0.15, 0.8, (sx, 0, 3.8), None, 32))
    P += [Z('EMPIRE WORKS', 0.3, 'wht', M, (0, -Dp / 2 - 0.004, H - 0.5), 0.008), Z('1200 T', 0.24, 'yel', M, (0, -Dp / 2 - 0.004, H - 0.95), 0.008)]
    for sx in (-1, 1):
        for k in range(9):
            P.append(at(rb(M, 'blk', (0.1, 0.004, 0.42), (0, 0, 0), 0.0), (sx * (W / 2 - 0.26), -Dp / 2 - 0.004, 0.75 + k * 0.3), RY(45)))
        P.append(turned(M, 'cst', [(0, 0.12), (0.5, 0.12), (0.56, 0.08), (0.56, -0.08), (0.5, -0.12), (0, -0.12)], (sx * (W / 2 + 0.14), 0.3, H - 0.7), RY(90), 48))
        P.append(turned(M, 'yel', [(0, 0.14), (0.12, 0.14), (0.12, 0.11)], (sx * (W / 2 + 0.14), 0.3, H - 0.7), RY(90 * sx), 32))
    # the panel: a door skin with its window cut
    pts = [(-0.7, -0.45), (0.6, -0.45), (0.68, -0.1), (0.66, 0.15), (-0.72, 0.15)]
    f = lambda k, z: [(a * k, -0.75 + b * k, z) for a, b in pts]
    P.append(loft('dr', [f(1, 0.87), f(0.96, 0.9), f(0.9, 0.93), f(0.3, 0.95)], M['stl'], cap_end=True, cap_start=True))
    P += [rb(M, 'gry', (0.5, 0.36, 1.1), (-W / 2 - 0.55, -Dp / 2 + 0.2, 0.55), 0.02), at(rb(M, 'dkg', (0.5, 0.4, 0.06), (0, 0, 0), 0.01), (-W / 2 - 0.55, -Dp / 2 + 0.17, 1.14), RX(20))]
    for k, m in enumerate(('gg', 'gg', 'nr')):
        P.append(at(turned(M, m, [(0, 0.05), (0.035, 0.045), (0.045, 0.02), (0.045, 0)], ((-0.15, 0.15, 0)[k], (-0.08, -0.08, 0.08)[k], 0.03), None, 18), (-W / 2 - 0.55, -Dp / 2 + 0.17, 1.14), RX(20)))
    P.append(pipe(M, 'blk', [(-W / 2 - 0.55, -Dp / 2 + 0.4, 0.1), (-W / 2 - 0.3, 0.2, 0.05), (-W / 2 - 0.1, 0.4, 0.3)], 0.03))
    return P, 'a stamping press', {}


def b_coils():
    """three rolls of sheet steel in their cradle"""
    M, P = Lz(), []
    for x, y, z in ((-0.72, 0, 0.62), (0.72, 0, 0.62), (0, 0, 1.82)):
        P += [turned(M, 'stl', [(0.24, 0.62), (0.665, 0.62), (0.69, 0.6), (0.69, -0.6), (0.665, -0.62), (0.24, -0.62), (0.24, 0.62)], (x, y, z + 0.08), RX(90), 72)]
        for k in range(8):
            r = 0.3 + k * 0.045
            P.append(ring(M, 'gry', r, 0.003, (x, y - 0.622, z + 0.08), RX(90)))
        for s in (-0.3, 0.3):
            P.append(turned(M, 'blk', [(0.694, 0.02), (0.694, -0.02)], (x, y + s, z + 0.08), RX(90), 64))
    for y in (-0.42, 0.42):
        P.append(rb(M, 'yel', (2.7, 0.14, 0.1), (0, y, 0.05), 0.006))
        for x in (-1.32, -0.12, 0.12, 1.32):
            P.append(at(rb(M, 'yel', (0.1, 0.14, 0.34), (0, 0, 0), 0.006), (x, y, 0.2), RY(28 * (1 if x in (-0.12, 1.32) else -1))))
    return P, 'coils of sheet steel', {}


def engine(M, x, y, z):
    """a V8 on its own: block, heads, covers, headers, intake, pulleys. Its crank along Y"""
    P = [softbox('bl', (0.42, 0.62, 0.36), radius=0.03, step=0.08, mat=M['cst'], loc=(x, y, z + 0.2)), rb(M, 'zn', (0.3, 0.56, 0.12), (x, y, z), 0.02)]
    for s in (-1, 1):
        R = Matrix.Translation((x, y, z + 0.32)) @ RY(s * 42)
        P += [at(rb(M, 'zn', (0.2, 0.6, 0.2), (0, 0, 0.17), 0.012), (0, 0, 0), R), at(softbox('cv', (0.17, 0.58, 0.09), radius=0.03, step=0.05, mat=M['red'], loc=(0, 0, 0.31)), (0, 0, 0), R)]
        for k in range(4):
            v = -0.21 + k * 0.14
            P += [pipe(M, 'brs2' if False else 'stl', [(x + s * 0.24, y + v, z + 0.4), (x + s * 0.36, y + v, z + 0.34), (x + s * 0.36, y + v * 0.6, z + 0.14), (x + s * 0.32, y + 0.2, z + 0.0)], 0.02), at(cyl(M, 'blk', 0.018, 0.1, (0.09, v, 0.31), None, 12), (0, 0, 0), R)]
    P += [softbox('in', (0.24, 0.5, 0.14), radius=0.04, step=0.05, mat=M['zn'], loc=(x, y, z + 0.6)), cyl(M, 'blk', 0.09, 0.1, (x, y - 0.3, z + 0.62), RX(90), 28)]
    for (a, b, r) in ((0, 0.1, 0.1), (0.17, 0.34, 0.06), (-0.17, 0.34, 0.06), (0.0, 0.42, 0.075)):
        P.append(turned(M, 'stl', [(0, 0.03), (r * 0.5, 0.03), (r * 0.6, 0.015), (r, 0.02), (r, -0.02), (0, -0.02)], (x + a, y - 0.35, z + b), RX(90), 32))
    P.append(pipe(M, 'rub', [(x - 0.1, y - 0.35, z + 0.1), (x - 0.23, y - 0.35, z + 0.34), (x - 0.17, y - 0.35, z + 0.4), (x, y - 0.35, z + 0.5), (x + 0.17, y - 0.35, z + 0.4), (x + 0.23, y - 0.35, z + 0.34), (x + 0.1, y - 0.35, z + 0.1), (x, y - 0.35, z), (x - 0.1, y - 0.35, z + 0.1)], 0.008))
    P.append(turned(M, 'cst', [(0, 0.04), (0.17, 0.04), (0.18, 0.02), (0.18, -0.02), (0, -0.02)], (x, y + 0.34, z + 0.12), RX(90), 40))
    return P


def b_engine():
    """an engine on a wheeled stand"""
    M = Lz()
    P = engine(M, 0, 0, 0.66)
    for s in (-1, 1):
        P += [rb(M, 'red', (0.08, 1.1, 0.08), (s * 0.3, 0.05, 0.13), 0.006), beam(M, 'red', (s * 0.3, 0.45, 0.16), (s * 0.1, 0.45, 0.8), 0.07, 0.07)] + [cyl(M, 'rub', 0.06, 0.035, (s * 0.3, y, 0.06), RY(90), 20) for y in (-0.44, 0.54)] + [beam(M, 'red', (s * 0.3, -0.3, 0.16), (s * 0.2, -0.16, 0.6), 0.05, 0.05)]
    P += [rb(M, 'red', (0.6, 0.08, 0.08), (0, 0.45, 0.13), 0.006), rb(M, 'red', (0.34, 0.06, 0.3), (0, 0.43, 0.78), 0.01), rb(M, 'zn', (0.5, 0.7, 0.03), (0, 0, 0.16), 0.004)]
    return P, 'an engine on its stand', {}


def b_bench():
    """a fitter's bench: oak top, vise, drawers, a board of tools with a light over it"""
    M, P, W = Lz(), [], 2.4
    P += [rb(M, 'wd', (W, 0.75, 0.06), (0, 0, 0.89), 0.006), rb(M, 'blu', (0.62, 0.66, 0.76), (-0.86, 0.02, 0.46), 0.006), rb(M, 'zn', (W - 0.75, 0.55, 0.03), (0.3, 0.02, 0.24), 0.003)]
    for k in range(5):
        h = (0.1, 0.1, 0.13, 0.16, 0.2)[k]
        z = 0.82 - sum((0.1, 0.1, 0.13, 0.16, 0.2)[:k]) - h / 2 - 0.0
        P += [rb(M, 'red', (0.58, 0.018, h - 0.014), (-0.86, -0.318, z), 0.004), rb(M, 'stl', (0.4, 0.022, 0.016), (-0.86, -0.336, z + h * 0.2), 0.004)]
    for x in (-0.48, 1.14):
        P += [rb(M, 'blu', (0.07, 0.6, 0.86), (x, 0.0, 0.43), 0.005)] if x > 0 else []
    P += [rb(M, 'gry', (W, 0.03, 0.95), (0, 0.36, 1.45), 0.004)]
    for i in range(22):
        for j in range(8):
            P.append(rb(M, 'blk', (0.012, 0.002, 0.012), (-1.1 + i * 0.105, 0.3445, 1.05 + j * 0.11), 0.0))
    y = 0.325
    for k in range(8):                     # spanners in order
        x, L = -1.05 + k * 0.095, 0.34 - k * 0.026
        P += [rb(M, 'stl', (0.018, 0.008, L), (x, y, 1.62), 0.003), ring(M, 'stl', 0.018, 0.007, (x, y, 1.62 + L / 2 + 0.012), RX(90)), turned(M, 'stl', [(0, 0.004), (0.02, 0.004), (0.02, -0.004), (0, -0.004)], (x, y, 1.62 - L / 2), RX(90), 6)]
    for k in range(6):                     # screwdrivers
        x = -0.2 + k * 0.08
        P += [pipe(M, 'stl', [(x, y, 1.66), (x, y, 1.5)], 0.004), turned(M, ('red', 'yel', 'blu')[k % 3], [(0, 0.11), (0.014, 0.105), (0.017, 0.05), (0.01, 0), (0, 0)], (x, y, 1.66), None, 12)]
    P += [pipe(M, 'wd', [(0.46, y, 1.44), (0.46, y, 1.74)], 0.014), rb(M, 'cst', (0.12, 0.036, 0.036), (0.46, y, 1.76), 0.006), pipe(M, 'wd', [(0.64, y, 1.42), (0.64, y, 1.72)], 0.014), rb(M, 'rub', (0.13, 0.06, 0.06), (0.64, y, 1.75), 0.01)]
    P += [rb(M, 'stl', (0.42, 0.003, 0.1), (0.96, y, 1.7), 0.0), rb(M, 'wd', (0.12, 0.024, 0.12), (1.13, y, 1.71), 0.02)]
    P += [ring(M, 'yel', 0.13, 0.014, (0.9, y, 1.36), RX(90)), ring(M, 'yel', 0.11, 0.014, (0.9, y - 0.02, 1.36), RX(90))]
    # the vise
    P += [turned(M, 'cst', [(0, 0.07), (0.07, 0.07), (0.1, 0.02), (0.1, 0), (0, 0)], (0.75, -0.22, 0.92), None, 24), rb(M, 'blu', (0.13, 0.2, 0.09), (0.75, -0.2, 1.03), 0.015), rb(M, 'blu', (0.14, 0.05, 0.12), (0.75, -0.27, 1.07), 0.01), rb(M, 'blu', (0.14, 0.05, 0.12), (0.75, -0.37, 1.07), 0.01), rb(M, 'stl', (0.15, 0.012, 0.035), (0.75, -0.297, 1.12), 0.002), rb(M, 'stl', (0.15, 0.012, 0.035), (0.75, -0.343, 1.12), 0.002), cyl(M, 'stl', 0.018, 0.16, (0.75, -0.44, 1.05), RX(90), 16), pipe(M, 'stl', [(0.65, -0.5, 1.02), (0.85, -0.5, 1.08)], 0.008)]
    P += [rb(M, 'dkg', (1.6, 0.14, 0.05), (0, 0.2, 2.02), 0.008), rb(M, 'lmp', (1.5, 0.07, 0.008), (0, 0.19, 1.993), 0.0)] + [rb(M, 'gry', (0.03, 0.05, 0.16), (s * 0.7, 0.34, 1.98), 0.004) for s in (-1, 1)]
    P += [rb(M, 'pap', (0.42, 0.3, 0.003), (0.1, -0.1, 0.922), 0.0), rb(M, 'zn', (0.3, 0.2, 0.08), (-0.6, 0.12, 0.96), 0.01), turned(M, 'wht', [(0, 0), (0.038, 0), (0.042, 0.09), (0.038, 0.09), (0.035, 0.01)], (0.36, 0.1, 0.92), None, 20)]
    return P, 'a workbench', {}


def b_bins():
    """parts shelving: rows of coloured bins"""
    M, P, W = Lz(), [], 2.0
    r = random.Random(6)
    for x in (-W / 2 + 0.02, W / 2 - 0.02):
        for y in (-0.22, 0.22):
            P.append(rb(M, 'blu', (0.04, 0.04, 2.2), (x, y, 1.1), 0.003))
    for i, z in enumerate((0.12, 0.48, 0.84, 1.2, 1.56, 1.92)):
        P.append(rb(M, 'gry', (W, 0.5, 0.03), (0, 0, z), 0.003))
        n = (5, 6, 8, 8, 8, 6)[i]
        m = ('blu', 'red', 'yel', 'grn', 'yel', 'gry')[i]
        w = (W - 0.1) / n
        for k in range(n):
            x, h = -W / 2 + 0.05 + (k + 0.5) * w, 0.2 if i < 5 else 0.24
            q = w - 0.02
            Rg = lambda e, zz, f: [(x - q / 2 + e, -0.25 + f + e, zz), (x + q / 2 - e, -0.25 + f + e, zz), (x + q / 2 - e, 0.2 - e, zz), (x - q / 2 + e, 0.2 - e, zz)]
            o = loft('bn', [Rg(0.01, z + 0.018, 0.02), Rg(0, z + h * 0.5, 0), Rg(0.006, z + h * 0.5, 0), Rg(0.012, z + 0.05, 0.02)], M[m], cap_start=True, cap_end=True, smooth=False)
            P += [o] + [rb(M, m, (0.008, 0.36, h * 0.5), (x + s * (q / 2 - 0.004), 0.02, z + h * 0.75), 0.001) for s in (-1, 1)] + [rb(M, 'wht', (q * 0.5, 0.003, 0.035), (x, -0.25, z + h * 0.32), 0.0)]
            for _ in range(4):
                P.append(turned(M, r.choice(('zn', 'stl', 'brs2', 'cst')), [(0, 0.03), (0.022, 0.028), (0.026, 0), (0, 0)], (x + r.uniform(-q * 0.3, q * 0.3), r.uniform(-0.16, 0.08), z + 0.06 + r.uniform(0, 0.03)), RX(r.uniform(0, 90)), 8))
    return P, 'parts bins', {}


def b_clock():
    """the time clock, cards in their racks either side"""
    M, P, c = Lz(), [], 1.45
    r = random.Random(2)
    P += [rb(M, 'wd', (1.7, 0.03, 0.95), (0, 0.02, c), 0.006), softbox('cl', (0.32, 0.18, 0.44), radius=0.03, step=0.05, mat=M['gry'], loc=(0, -0.07, c + 0.02)), turned(M, 'wht', [(0, 0.012), (0.11, 0.012), (0.12, 0)], (0, -0.155, c + 0.1), RX(90), 40), ring(M, 'stl', 0.12, 0.009, (0, -0.16, c + 0.1), RX(90))]
    for k in range(12):
        a = TAU * k / 12
        P.append(at(rb(M, 'blk', (0.006, 0.002, 0.02), (0, 0, 0.095), 0.0), (0, -0.1685, c + 0.1), RY(math.degrees(a))))
    P += [at(rb(M, 'blk', (0.009, 0.002, 0.06), (0, 0, 0.03), 0.0), (0, -0.1695, c + 0.1), RY(210)), at(rb(M, 'blk', (0.006, 0.002, 0.09), (0, 0, 0.045), 0.0), (0, -0.171, c + 0.1), RY(0)), rb(M, 'blk', (0.12, 0.03, 0.014), (0, -0.16, c - 0.08), 0.002), rb(M, 'wht', (0.085, 0.003, 0.1), (0, -0.166, c - 0.04), 0.0), rb(M, 'red', (0.07, 0.03, 0.03), (0, -0.165, c - 0.15), 0.008)]
    for s in (-1, 1):
        x0 = s * 0.51
        P += [rb(M, 'dwd', (0.56, 0.06, 0.88), (x0, -0.01, c), 0.004), Z('IN' if s > 0 else 'OUT', 0.055, 'wht', M, (x0, -0.045, c + 0.395), 0.002)]
        for i in range(5):
            for j in range(8):
                x, z = x0 - 0.21 + i * 0.105, c + 0.29 - j * 0.092
                if r.random() < (0.8 if s > 0 else 0.45):
                    P += [rb(M, 'pap', (0.085, 0.004, 0.09), (x, -0.045, z + 0.02), 0.0), rb(M, r.choice(('red', 'nav')), (0.085, 0.0045, 0.01), (x, -0.0452, z + 0.055), 0.0)]
                P.append(rb(M, 'zn', (0.095, 0.012, 0.045), (x, -0.048, z - 0.014), 0.001))
    return P, 'the time clock', {}


def b_console():
    """a line controller's desk: two screens, keys, the red stop"""
    M, P = Lz(), []
    P += [rb(M, 'lgr', (1.5, 0.55, 0.8), (0, 0.05, 0.4), 0.02), rb(M, 'dkg', (1.52, 0.5, 0.08), (0, 0.07, 0.04), 0.0), at(rb(M, 'lgr', (1.56, 0.6, 0.06), (0, 0, 0), 0.012), (0, -0.02, 0.88), RX(16)), rb(M, 'lgr', (1.5, 0.18, 0.62), (0, 0.27, 1.2), 0.02)]
    for s in (-1, 1):
        P += [rb(M, 'blk', (0.62, 0.02, 0.42), (s * 0.35, 0.175, 1.24), 0.008), rb(M, 'scrn', (0.57, 0.006, 0.37), (s * 0.35, 0.165, 1.24), 0.0)]
        for k in range(7):
            h = 0.05 + 0.18 * abs(math.sin(k * 1.3 + s))
            P.append(rb(M, 'gg' if k % 3 else 'ny', (0.04, 0.003, h), (s * 0.35 - 0.21 + k * 0.07, 0.161, 1.09 + h / 2), 0.0))
        P.append(Z('LINE 1' if s < 0 else 'PAINT', 0.035, 'wht', M, (s * 0.35, 0.162, 1.385), 0.001))
    R = lambda o: at(o, (0, -0.02, 0.88), RX(16))
    for i in range(6):
        for j in range(2):
            m = ('gg', 'gry', 'gry', 'ny', 'gry', 'gry')[(i + j * 2) % 6]
            P.append(R(turned(M, m, [(0, 0.03), (0.018, 0.028), (0.022, 0.012), (0.026, 0.012), (0.026, 0)], (-0.6 + i * 0.11, -0.12 + j * 0.13, 0.03), None, 18)))
    P += [R(rb(M, 'yel', (0.16, 0.16, 0.02), (0.55, -0.05, 0.04), 0.006)), R(turned(M, 'red', [(0, 0.075), (0.045, 0.07), (0.052, 0.05), (0.03, 0.04), (0.03, 0)], (0.55, -0.05, 0.05), None, 28)), R(rb(M, 'blk', (0.44, 0.15, 0.02), (0.17, -0.06, 0.04), 0.004))]
    for i in range(12):
        for j in range(4):
            P.append(R(rb(M, 'gry', (0.028, 0.026, 0.012), (-0.02 + i * 0.034, -0.11 + j * 0.032, 0.055), 0.003)))
    P += [pipe(M, 'zn', [(0.7, 0.3, 1.5), (0.7, 0.3, 1.85)], 0.016)] + [turned(M, m, [(0.034, 0), (0.034, 0.075), (0, 0.075)], (0.7, 0.3, 1.85 + k * 0.08), None, 20) for k, m in enumerate(('gg', 'ny', 'nr'))]
    return P, "the line controller's desk", {}


def b_hoist():
    """a portal over the line (6 m across Y) with an engine hanging from its hoist"""
    M, P, S, H = Lz(), [], 2.6, 3.9
    for s in (-1, 1):
        for x in (-0.55, 0.55):
            P.append(beam(M, 'yel', (x, s * S, 0.05), (x * 0.4, s * S, H), 0.14, 0.14, 0.01))
        P += [rb(M, 'yel', (1.5, 0.2, 0.12), (0, s * S, 0.06), 0.01), rb(M, 'yel', (0.9, 0.1, 0.1), (0, s * S, 1.6), 0.006)]
    P += [rb(M, 'yel', (0.3, 2 * S + 0.3, 0.05), (0, 0, H + 0.02), 0.004), rb(M, 'yel', (0.3, 2 * S + 0.3, 0.05), (0, 0, H + 0.36), 0.004), rb(M, 'yel', (0.03, 2 * S + 0.3, 0.32), (0, 0, H + 0.19), 0.0)]
    P += [at(Z('SAFE LOAD 2 T', 0.2, 'blk', M, (0, 0, 0), 0.004), (-0.02, 1.3, H + 0.19), RZ(-90)), at(Z('SAFE LOAD 2 T', 0.2, 'blk', M, (0, 0, 0), 0.004), (0.02, 1.3, H + 0.19), RZ(90))]
    y = -0.0
    P += [rb(M, 'red', (0.34, 0.5, 0.3), (0, y, H - 0.2), 0.03), cyl(M, 'cst', 0.12, 0.3, (0, y + 0.38, H - 0.2), RX(90), 28)] + [cyl(M, 'cst', 0.06, 0.03, (s * 0.1, y + q, H + 0.08), RY(90), 20) for s in (-1, 1) for q in (-0.15, 0.15)]
    ez = 1.72
    P += [pipe(M, 'cst', [(0, y, H - 0.35), (0, y, ez + 1.15)], 0.012), rb(M, 'yel', (0.12, 0.16, 0.2), (0, y, ez + 1.1), 0.03), pipe(M, 'cst', [(0, y, ez + 1.0), (0.05, y, ez + 0.95), (0.04, y, ez + 0.87), (-0.03, y, ez + 0.87), (-0.04, y, ez + 0.92)], 0.016)]
    for s in (-1, 1):
        for q in (-0.2, 0.2):
            P.append(pipe(M, 'cst', [(0, y, ez + 0.88), (s * 0.17, y + q, ez + 0.5)], 0.007))
    P += engine(M, 0, y, ez)
    P += [pipe(M, 'blk', [(0.12, y - 0.3, H - 0.3), (0.3, y - 0.6, 2.4), (0.3, y - 0.62, 1.6)], 0.01), rb(M, 'yel', (0.07, 0.06, 0.24), (0.3, y - 0.62, 1.5), 0.015), cyl(M, 'gg', 0.016, 0.02, (0.3, y - 0.655, 1.55), RX(90), 14), cyl(M, 'nr', 0.016, 0.02, (0.3, y - 0.655, 1.48), RX(90), 14)]
    return P, 'the engine hoist', {}


def b_guard():
    """two metres of yellow machine guard"""
    M, P = Lz(), []
    for x in (-1, 1):
        P += [rb(M, 'yel', (0.06, 0.06, 2.0), (x * 0.97, 0, 1.0), 0.004), rb(M, 'yel', (0.14, 0.14, 0.012), (x * 0.95, 0, 0.006), 0.002)]
    for z in (0.18, 1.94):
        P.append(rb(M, 'blk', (1.9, 0.03, 0.03), (0, 0, z), 0.003))
    for k in range(37):
        P.append(pipe(M, 'blk', [(-0.92 + k * 0.051, 0, 0.18), (-0.92 + k * 0.051, 0, 1.94)], 0.0022, 4) if False else rb(M, 'blk', (0.004, 0.004, 1.76), (-0.92 + k * 0.051, 0, 1.06), 0.0))
    for k in range(18):
        P.append(rb(M, 'blk', (1.88, 0.004, 0.004), (0, 0.003, 0.24 + k * 0.098), 0.0))
    P += [rb(M, 'yel', (0.36, 0.006, 0.26), (0, -0.02, 1.45), 0.006), Z('KEEP OUT', 0.055, 'blk', M, (0, -0.025, 1.52), 0.001), Z('ROBOT AT WORK', 0.034, 'blk', M, (0, -0.025, 1.4), 0.001)]
    return P, 'a machine guard', {}


def b_highbay():
    """a high-bay lamp: hangs, origin its rim"""
    M, P = Lz(), []
    P += [turned(M, 'zn', [(0.1, 0.36), (0.13, 0.34), (0.15, 0.24), (0.28, 0.06), (0.3, 0), (0.29, 0), (0.27, 0.06), (0.14, 0.23), (0, 0.24)], (0, 0, 0), None, 40), turned(M, 'lmp', [(0, 0.05), (0.26, 0.045), (0.275, 0.03)], (0, 0, 0), None, 36), turned(M, 'gry', [(0, 0.56), (0.08, 0.55), (0.1, 0.5), (0.1, 0.36), (0, 0.36)], (0, 0, 0), None, 28), pipe(M, 'zn', [(0, 0, 0.55), (0, 0, 1.6)], 0.01)]
    for k in range(10):
        a = TAU * k / 10
        P.append(at(rb(M, 'gry', (0.02, 0.006, 0.14), (0.108, 0, 0.44), 0.0), (0, 0, 0), RZ(math.degrees(a))))
    return P, 'a high-bay lamp', {}


# ---------------------------------------------------------------- the warehouse
def pallet(M, x, y, z):
    P = []
    for k in range(7):
        P.append(rb(M, 'pal', (1.18, 0.1, 0.02), (x, y - 0.44 + k * 0.147, z + 0.13), 0.002))
    for k in range(3):
        P += [rb(M, 'pal', (0.1, 0.98, 0.02), (x - 0.53 + k * 0.53, y, z + 0.108), 0.002), rb(M, 'pal', (0.1, 0.98, 0.018), (x - 0.53 + k * 0.53, y, z + 0.01), 0.002)]
        P += [rb(M, 'pal', (0.1, 0.1, 0.08), (x - 0.53 + k * 0.53, y + q, z + 0.058), 0.003) for q in (-0.43, 0, 0.43)]
    return P


def carton(M, w, d, h, x, y, z, m='crd', rz=0.0, lab=True):
    o = [rb(M, m, (w, d, h), (0, 0, h / 2), 0.004), rb(M, 'tap', (0.05, d + 0.002, h * 0.0 + 0.002), (0, 0, h + 0.0005), 0.0), rb(M, 'tap', (0.05, 0.0015, h * 0.3), (0, -d / 2 - 0.0005, h * 0.85), 0.0)]
    if lab:
        o += [rb(M, 'pap', (min(0.12, w * 0.4), 0.0015, min(0.09, h * 0.4)), (w * 0.22, -d / 2 - 0.0005, h * 0.4), 0.0), rb(M, 'blk', (min(0.09, w * 0.3), 0.0018, 0.018), (w * 0.22, -d / 2 - 0.0008, h * 0.36), 0.0)]
    return [at(q, (x, y, z), RZ(rz)) for q in o]


def load(M, r, x, y, z, kind, hmax=1.15):
    """what stands on a pallet: cartons in courses, drums, sacks; some wrapped in film"""
    P = pallet(M, x, y, z)
    z += 0.142
    if kind == 'drum':
        for a in (-0.29, 0.29):
            for b in (-0.23, 0.23) if False else (0.0,):
                pass
            for b in (-0.24, 0.24):
                m = r.choice(('blu', 'blu', 'red', 'grn'))
                P.append(turned(M, m, [(0, 0.86), (0.24, 0.86), (0.25, 0.875), (0.26, 0.86), (0.255, 0.6), (0.268, 0.585), (0.255, 0.57), (0.255, 0.31), (0.268, 0.295), (0.255, 0.28), (0.26, 0.015), (0.24, 0), (0, 0)], (x + a, y + b, z), None, 28) if False else at(turned(M, m, [(0, 0.86), (0.215, 0.86), (0.222, 0.875), (0.232, 0.86), (0.228, 0.6), (0.24, 0.585), (0.228, 0.57), (0.228, 0.31), (0.24, 0.295), (0.228, 0.28), (0.232, 0.015), (0.215, 0), (0, 0)], (0, 0, 0), None, 28), (x + a, y + b, z)))
        return P
    nx, ny = r.choice(((3, 2), (2, 2), (4, 3), (3, 3)))
    h = r.choice((0.24, 0.3, 0.36))
    n = max(1, int(r.uniform(0.6, 1.0) * hmax / h))
    w, d = 1.14 / nx, 0.94 / ny
    m = r.choice(('crd', 'crd2'))
    for k in range(n):
        for i in range(nx):
            for j in range(ny):
                if k and k == n - 1 and r.random() < 0.18:
                    continue
                if 0 < i < nx - 1 and 0 < j < ny - 1 and k < n - 1:
                    continue
                P += carton(M, w - 0.008, d - 0.008, h - 0.004, x - 0.57 + (i + 0.5) * w, y - 0.47 + (j + 0.5) * d, z + k * h, m, 0, j == 0)
    if r.random() < 0.45:
        P.append(softbox('wr', (1.17, 0.97, n * h + 0.02), radius=0.02, step=0.2, mat=M['wrap'], loc=(x, y, z + n * h / 2)))
    return P


def rack(seed):
    def f():
        """a bay of pallet racking, 2.75 wide, four levels, 7.4 m"""
        M, P, r = Lz(), [], random.Random(seed)
        W, Dp, H = 2.75, 1.05, 7.4
        for sx in (-1, 1):
            x = sx * W / 2
            for y in (-Dp / 2 + 0.05, Dp / 2 - 0.05):
                P += [rb(M, 'blu', (0.09, 0.08, H), (x, y, H / 2), 0.004), rb(M, 'zn', (0.16, 0.14, 0.012), (x, y, 0.006), 0.0)]
                P.append(rb(M, 'yel', (0.12, 0.11, 0.4), (x, y, 0.22), 0.01)) if y < 0 else None
            for k in range(7):
                a, b = (-Dp / 2 + 0.05, Dp / 2 - 0.05) if k % 2 else (Dp / 2 - 0.05, -Dp / 2 + 0.05)
                P.append(beam(M, 'zn', (x, a, 0.3 + k), (x, b, 1.3 + k if k < 6 else 7.2), 0.035, 0.02, 0.0))
        lv = (0.0, 1.85, 3.6, 5.35)
        for i, z in enumerate(lv):
            if i:
                for y in (-Dp / 2 + 0.05, Dp / 2 - 0.05):
                    P.append(rb(M, 'org', (W - 0.09, 0.05, 0.13), (0, y, z - 0.065), 0.006))
                for k in range(3):
                    P.append(rb(M, 'zn', (0.05, Dp - 0.15, 0.02), (-0.9 + k * 0.9, 0, z - 0.01), 0.0))
                P += [rb(M, 'yel', (0.2, 0.003, 0.07), (s * 0.66, -Dp / 2 + 0.022, z - 0.065), 0.0) for s in (-1, 1)]
            for s in (-1, 1):
                if r.random() < 0.9:
                    P += load(M, r, s * 0.66, 0, z, 'drum' if r.random() < 0.16 else 'box', 1.2)
        return [p for p in P if p], 'a bay of racking', {}
    return f


b_racka, b_rackb = rack(3), rack(17)


def b_shelf():
    """picking shelves: small parcels, each place numbered"""
    M, P, W, r = Lz(), [], 2.4, random.Random(5)
    for x in (-W / 2 + 0.02, 0, W / 2 - 0.02):
        for y in (-0.27, 0.27):
            P.append(rb(M, 'gry', (0.04, 0.04, 2.15), (x, y, 1.075), 0.003))
    for i, z in enumerate((0.12, 0.54, 0.96, 1.38, 1.8)):
        P += [rb(M, 'lgr', (W, 0.6, 0.03), (0, 0, z), 0.003), rb(M, 'yel', (W, 0.004, 0.035), (0, -0.302, z), 0.0)]
        x = -W / 2 + 0.08
        n = 0
        while x < W / 2 - 0.16:
            w = r.uniform(0.14, 0.36)
            w = min(w, W / 2 - 0.06 - x)
            h, d = r.uniform(0.1, 0.32), r.uniform(0.28, 0.5)
            P += carton(M, w, d, h, x + w / 2, -0.26 + d / 2, z + 0.016, r.choice(('crd', 'crd', 'crd2', 'wht')), r.uniform(-2, 2))
            if h < 0.17 and r.random() < 0.7:
                P += carton(M, w * 0.9, d * 0.9, h * 0.9, x + w / 2, -0.25 + d / 2, z + 0.018 + h, r.choice(('crd', 'crd2')), r.uniform(-4, 4))
            P += [rb(M, 'pap', (0.07, 0.003, 0.028), (x + w / 2, -0.3055, z), 0.0)]
            x += w + 0.03
    P += [rb(M, 'nav', (0.6, 0.03, 0.3), (0, -0.2, 2.34), 0.006), pipe(M, 'gry', [(0, -0.2, 2.12), (0, -0.2, 2.22)], 0.012)]
    return P, 'picking shelves', {}


def b_fork():
    """a forklift, forks to -Y, a pallet up"""
    M, P = Lz(), []
    P += [softbox('cw', (1.12, 0.62, 0.86), radius=0.14, step=0.08, mat=M['yel'], loc=(0, 0.98, 0.72)), softbox('bd', (1.06, 1.5, 0.42), radius=0.06, step=0.1, mat=M['yel'], loc=(0, 0.2, 0.5)), rb(M, 'dkg', (0.9, 1.6, 0.2), (0, 0.2, 0.26), 0.02), softbox('hd', (0.9, 0.8, 0.26), radius=0.06, step=0.08, mat=M['yel'], loc=(0, 0.72, 0.84)), rb(M, 'rub', (0.94, 0.5, 0.02), (0, -0.28, 0.715), 0.004)]
    for sx in (-1, 1):
        for y, R, w in ((-0.42, 0.34, 0.24), (0.98, 0.27, 0.2)):
            P += [turned(M, 'rub', [(R * 0.55, w / 2), (R * 0.93, w / 2), (R, w / 2 - 0.03), (R, -w / 2 + 0.03), (R * 0.93, -w / 2), (R * 0.55, -w / 2)], (sx * 0.52, y, R), RY(90), 40), turned(M, 'wht', [(0, w / 2 - 0.03), (R * 0.2, w / 2 - 0.02), (R * 0.5, w / 2 - 0.05), (R * 0.58, w / 2 - 0.01), (R * 0.58, -w / 2 + 0.01), (0, -w / 2 + 0.05)], (sx * 0.52, y, R), RY(90 * sx), 32)]
            for k in range(14):
                P.append(at(rb(M, 'rub', (w * 0.94, 0.04, 0.025), (0, 0, R + 0.004), 0.004), (sx * 0.52, y, R), RX(k * 360 / 14)))
        P += [pipe(M, 'blk', [(sx * 0.5, -0.5, 0.72), (sx * 0.48, -0.36, 1.5), (sx * 0.47, -0.2, 2.12), (sx * 0.47, 0.76, 2.16), (sx * 0.5, 0.98, 1.1)], 0.035)]
    for k in range(8):
        P.append(rb(M, 'blk', (0.94, 0.03, 0.045), (0, -0.14 + k * 0.125, 2.15), 0.004))
    P += [softbox('st', (0.5, 0.48, 0.12), radius=0.05, step=0.05, mat=M['blk'], loc=(0, 0.42, 1.02)), at(softbox('sb', (0.48, 0.11, 0.54), radius=0.05, step=0.05, mat=M['blk']), (0, 0.68, 1.28), RX(-10)), rb(M, 'blk', (0.9, 0.24, 0.5), (0, -0.46, 0.96), 0.03), pipe(M, 'blk', [(0.0, -0.4, 1.12), (0.0, -0.16, 1.34)], 0.022), at(ring(M, 'blk', 0.17, 0.016, (0, 0, 0)), (0, -0.15, 1.35), RX(-38))]
    P += [pipe(M, m, [(0.24 + k * 0.05, -0.36, 1.2), (0.24 + k * 0.05, -0.3, 1.34)], 0.008) for k, m in enumerate(('red', 'stl', 'stl'))] + [turned(M, 'ny', [(0, 0.12), (0.05, 0.11), (0.06, 0.01), (0.06, 0)], (0.3, 0.6, 2.18), None, 22)]
    # the mast
    for sx in (-1, 1):
        P += [rb(M, 'cst', (0.09, 0.14, 2.1), (sx * 0.36, -0.86, 1.15), 0.005), rb(M, 'cst', (0.07, 0.1, 2.0), (sx * 0.28, -0.88, 1.35), 0.004), pipe(M, 'stl', [(sx * 0.2, -0.82, 0.3), (sx * 0.2, -0.82, 2.0)], 0.03), pipe(M, 'cst', [(sx * 0.1, -0.9, 0.5), (sx * 0.1, -0.9, 2.2)], 0.012)]
    P += [rb(M, 'cst', (0.8, 0.12, 0.08), (0, -0.84, 2.18), 0.006), rb(M, 'cst', (0.74, 0.1, 0.1), (0, -0.84, 0.2), 0.006)]
    fz = 0.42
    P += [rb(M, 'cst', (0.96, 0.05, 0.09), (0, -0.98, fz + 0.08), 0.004), rb(M, 'cst', (0.96, 0.05, 0.09), (0, -0.98, fz + 0.48), 0.004)]
    for k in range(7):
        P.append(rb(M, 'cst', (0.03, 0.03, 0.75), (-0.45 + k * 0.15, -0.97, fz + 0.85), 0.003))
    P.append(rb(M, 'cst', (0.96, 0.03, 0.04), (0, -0.97, fz + 1.22), 0.003))
    for s in (-1, 1):
        P += [rb(M, 'cst', (0.11, 0.045, 0.56), (s * 0.27, -1.02, fz + 0.24), 0.005), rb(M, 'cst', (0.11, 1.06, 0.04), (s * 0.27, -1.54, fz), 0.008)]
    P += load(M, random.Random(12), 0, -1.6, fz - 0.03, 'box', 0.9)
    P += [Z('EMPIRE', 0.12, 'blk', M, (0, 0, 0), 0.003)]
    at(P[-1], (0.536, 0.35, 0.52), RZ(90))
    for s in (-1, 1):
        P.append(turned(M, 'lmp', [(0, 0.02), (0.05, 0.018), (0.06, 0)], (s * 0.42, -0.6, 1.9), RX(90), 20))
        P.append(turned(M, 'blk', [(0.07, 0.01), (0.075, -0.05), (0, -0.06)], (s * 0.42, -0.6, 1.9), RX(90), 20))
    return P, 'a forklift', {}


def b_pack():
    """a packing bench: flat boxes, tape, scales, the label printer and its screen"""
    M, P, W = Lz(), [], 2.2
    P += [rb(M, 'ply', (W, 0.85, 0.04), (0, 0, 0.9), 0.005), rb(M, 'zn', (W - 0.2, 0.6, 0.03), (0, 0.03, 0.25), 0.003), rb(M, 'gry', (W, 0.34, 0.03), (0, 0.26, 1.56), 0.003), rb(M, 'gry', (W, 0.03, 0.4), (0, 0.41, 1.2), 0.0)]
    for x in (-W / 2 + 0.05, W / 2 - 0.05):
        P += [rb(M, 'gry', (0.06, 0.06, 0.9), (x, -0.36, 0.45), 0.004), rb(M, 'gry', (0.06, 0.06, 2.0), (x, 0.38, 1.0), 0.004)]
    for k in range(9):
        P.append(at(rb(M, 'crd' if k % 2 else 'crd2', (0.012, 0.5, 0.42), (0, 0, 0.21), 0.001), (-0.9 + k * 0.022, 0.03, 0.27), RY(4)))
    for k in range(7):
        P.append(rb(M, 'crd', (0.5, 0.42, 0.012), (0.2, 0.05, 0.28 + k * 0.014), 0.001))
    P += carton(M, 0.42, 0.32, 0.26, -0.18, -0.08, 0.92, 'crd', 4) + carton(M, 0.3, 0.24, 0.16, 0.86, 0.26, 1.575, 'crd2') + carton(M, 0.36, 0.26, 0.2, 0.46, 0.26, 1.575)
    P += [rb(M, 'stl', (0.4, 0.4, 0.02), (0.5, -0.12, 0.99), 0.006), rb(M, 'blk', (0.36, 0.36, 0.05), (0.5, -0.12, 0.95), 0.01), rb(M, 'blk', (0.2, 0.04, 0.12), (0.5, 0.16, 1.02), 0.006), rb(M, 'gg', (0.12, 0.004, 0.04), (0.5, 0.138, 1.04), 0.0)]
    P += [softbox('pr', (0.26, 0.26, 0.2), radius=0.03, step=0.05, mat=M['lgr'], loc=(0.92, 0.1, 1.02)), rb(M, 'pap', (0.1, 0.1, 0.002), (0.92, -0.07, 1.0), 0.0)]
    P += [rb(M, 'red', (0.1, 0.16, 0.05), (-0.62, -0.2, 0.95), 0.01), turned(M, 'tap', [(0.03, 0.025), (0.06, 0.025), (0.06, -0.025), (0.03, -0.025)], (-0.62, -0.17, 1.0), RY(90), 28), turned(M, 'ply', [(0.03, 0.4), (0.12, 0.4), (0.12, -0.4), (0.03, -0.4)], (-0.55, 0.26, 1.71), RY(90), 32)]
    P += [pipe(M, 'gry', [(-0.05, 0.38, 1.1), (-0.05, 0.28, 1.3)], 0.015), at(rb(M, 'blk', (0.5, 0.03, 0.31), (0, 0, 0), 0.008), (-0.05, 0.25, 1.32), RX(-6)), at(rb(M, 'scrn', (0.46, 0.004, 0.27), (0, 0, 0), 0.0), (-0.05, 0.232, 1.318), RX(-6))]
    P += [Z('PACK 7', 0.045, 'wht', M, (-0.05, 0.222, 1.36), 0.001), rb(M, 'dkg', (1.9, 0.12, 0.05), (0, 0.1, 2.0), 0.006), rb(M, 'lmp', (1.8, 0.06, 0.008), (0, 0.1, 1.972), 0.0), pipe(M, 'gry', [(-1.05, 0.38, 1.98), (-0.9, 0.12, 2.0)], 0.012), pipe(M, 'gry', [(1.05, 0.38, 1.98), (0.9, 0.12, 2.0)], 0.012)]
    return P, 'a packing bench', {}


def b_belt():
    """four metres of parcel conveyor along X, parcels riding it"""
    M, P, L, r = Lz(), [], 4.0, random.Random(9)
    P += [rb(M, 'rub', (L, 0.66, 0.03), (0, 0, 0.8), 0.004), rb(M, 'gry', (L, 0.6, 0.08), (0, 0, 0.74), 0.0)]
    for s in (-1, 1):
        P += [rb(M, 'nav', (L, 0.05, 0.2), (0, s * 0.37, 0.79), 0.006), rb(M, 'yel', (L, 0.052, 0.02), (0, s * 0.37, 0.86), 0.0)]
        for x in (-1.4, 1.4):
            P += [rb(M, 'nav', (0.08, 0.06, 0.7), (x, s * 0.34, 0.35), 0.004), rb(M, 'zn', (0.16, 0.14, 0.012), (x, s * 0.34, 0.006), 0.0)]
    for x in (-1.4, 1.4):
        P.append(rb(M, 'nav', (0.05, 0.66, 0.05), (x, 0, 0.3), 0.004))
    P += [cyl(M, 'zn', 0.06, 0.66, (s * (L / 2 - 0.02), 0, 0.755), RX(90), 24) for s in (-1, 1)] + [rb(M, 'cst', (0.4, 0.2, 0.2), (0.4, 0.2, 0.58), 0.03)]
    x = -1.8
    while x < 1.6:
        w, d, h = r.uniform(0.22, 0.5), r.uniform(0.2, 0.42), r.uniform(0.1, 0.34)
        P += carton(M, w, d, h, x + w / 2, r.uniform(-0.05, 0.05), 0.815, r.choice(('crd', 'crd2', 'crd', 'wht')), r.uniform(-9, 9))
        x += w + r.uniform(0.12, 0.4)
    return P, 'a parcel conveyor', {}


def b_pallet():
    """a wrapped pallet waiting on the floor"""
    M = Lz()
    return load(M, random.Random(21), 0, 0, 0, 'box', 1.5), 'a loaded pallet', {}


def b_dock():
    """a loading door from inside: the shut panels, its seal, the leveller plate in the floor, lights and the number"""
    M, P = Lz(), []
    for k in range(6):
        P += [rb(M, 'lgr', (2.9, 0.05, 0.545), (0, 0.02, 0.28 + k * 0.55), 0.008)] + [rb(M, 'gry', (2.8, 0.056, 0.03), (0, 0.018, 0.16 + k * 0.55 + j * 0.12), 0.006) for j in range(3)]
    P += [rb(M, 'gls', (0.5, 0.06, 0.2), (0.8, 0.02, 1.65), 0.02), rb(M, 'dkg', (0.56, 0.052, 0.26), (0.8, 0.021, 1.65), 0.02)]
    for s in (-1, 1):
        P += [rb(M, 'yel', (0.14, 0.14, 3.5), (s * 1.56, 0.0, 1.75), 0.006), rb(M, 'zn', (0.06, 0.1, 3.4), (s * 1.46, -0.02, 1.7), 0.004), turned(M, 'yel', [(0, 1.05), (0.07, 1.03), (0.085, 0.98), (0.085, 0)], (s * 1.75, -0.35, 0), None, 24)]
        for z in (0.35, 0.65):
            P.append(turned(M, 'blk', [(0.0865, 0.05), (0.0865, -0.05)], (s * 1.75, -0.35, z), None, 24))
        for k in range(5):
            P.append(at(rb(M, 'blk', (0.05, 0.002, 0.2), (0, 0, 0), 0.0), (s * 1.56, -0.0715, 0.3 + k * 0.7), RY(40)))
    P += [rb(M, 'dkg', (3.3, 0.2, 0.3), (0, 0.0, 3.6), 0.01), cyl(M, 'zn', 0.09, 3.0, (0, -0.16, 3.6), RY(90), 24)]
    P += [rb(M, 'zn', (2.0, 1.7, 0.012), (0, -0.92, 0.008), 0.002)] + [rb(M, 'yel', (0.08, 1.7, 0.014), (s * 1.06, -0.92, 0.008), 0.0) for s in (-1, 1)]
    for i in range(12):
        for j in range(10):
            P.append(at(rb(M, 'stl', (0.06, 0.012, 0.004), (0, 0, 0), 0.0), (-0.9 + i * 0.163, -1.68 + j * 0.165, 0.016), RZ(45 if (i + j) % 2 else -45)))
    P += [rb(M, 'gry', (0.2, 0.1, 0.34), (2.0, 0.02, 1.35), 0.01), cyl(M, 'gg', 0.03, 0.03, (2.0, -0.04, 1.44), RX(90), 18), cyl(M, 'nr', 0.03, 0.03, (2.0, -0.04, 1.34), RX(90), 18), cyl(M, 'blk', 0.03, 0.03, (2.0, -0.04, 1.24), RX(90), 18)]
    P += [rb(M, 'blk', (0.18, 0.08, 0.34), (-1.95, -0.0, 2.0), 0.01), turned(M, 'nr', [(0, 0.03), (0.05, 0.025), (0.06, 0)], (-1.95, -0.04, 2.08), RX(90), 20), turned(M, 'gg', [(0, 0.03), (0.05, 0.025), (0.06, 0)], (-1.95, -0.04, 1.92), RX(90), 20)]
    return P, 'a loading door', {}


def b_cart():
    """a picker's trolley, a few parcels in, the list on its clip"""
    M, P, r = Lz(), [], random.Random(14)
    for z in (0.22, 0.72):
        P += [rb(M, 'zn', (0.6, 1.0, 0.02), (0, 0, z), 0.004)] + [rb(M, 'blu', (0.62, 0.03, 0.09), (0, s * 0.5, z + 0.04), 0.004) for s in (-1, 1)] + [rb(M, 'blu', (0.03, 1.0, 0.09), (s * 0.3, 0, z + 0.04), 0.004) for s in (-1, 1)]
    for sx in (-1, 1):
        P += [rb(M, 'blu', (0.04, 0.04, 0.6), (sx * 0.29, -0.49, 0.5), 0.003), pipe(M, 'blu', [(sx * 0.29, 0.49, 0.2), (sx * 0.29, 0.49, 0.95), (sx * 0.29, 0.6, 1.05)], 0.018)] + [turned(M, 'rub', [(0.02, 0.018), (0.065, 0.018), (0.07, 0.01), (0.07, -0.01), (0.065, -0.018), (0.02, -0.018)], (sx * 0.25, y, 0.07), RY(90), 24) for y in (-0.42, 0.42)] + [rb(M, 'zn', (0.05, 0.08, 0.1), (sx * 0.25, y, 0.15), 0.004) for y in (-0.42, 0.42)]
    P += [pipe(M, 'blu', [(-0.29, 0.6, 1.05), (0.29, 0.6, 1.05)], 0.02), at(rb(M, 'dwd', (0.22, 0.008, 0.3), (0, 0, 0), 0.002), (0, 0.56, 1.12), RX(-30)), at(rb(M, 'pap', (0.2, 0.004, 0.26), (0, -0.005, 0), 0.0), (0, 0.56, 1.12), RX(-30))]
    P += carton(M, 0.34, 0.26, 0.2, -0.08, -0.3, 0.732, 'crd', 6) + carton(M, 0.26, 0.3, 0.14, 0.1, 0.05, 0.732, 'crd2', -8) + carton(M, 0.42, 0.34, 0.28, 0, -0.2, 0.232, 'crd', 2) + carton(M, 0.3, 0.3, 0.2, 0.05, 0.26, 0.232, 'wht', 10)
    return P, "a picker's trolley", {}


# ---------------------------------------------------------------- the halls themselves
def b_truss():
    """9.5 m of roof truss along X, its top at the ceiling: hangs, origin its lowest point"""
    M, P, L, h = Lz(), [], 9.5, 0.9
    for z in (0.05, h):
        P += [rb(M, 'lgr', (L, 0.14, 0.02), (0, 0, z), 0.0), rb(M, 'lgr', (L, 0.03, 0.09), (0, 0, z + (0.05 if z < 0.5 else -0.05)), 0.0)]
    n = 10
    for k in range(n):
        a, b = -L / 2 + k * L / n, -L / 2 + (k + 1) * L / n
        P.append(beam(M, 'lgr', (a, 0, 0.1 if k % 2 else h - 0.05), (b, 0, h - 0.05 if k % 2 else 0.1), 0.05, 0.05, 0.0))
        P.append(rb(M, 'gry', (0.16, 0.18, 0.2), (a, 0, 0.1 if k % 2 else h - 0.06), 0.01))
    return P, 'a roof truss', {}


def b_column():
    """a steel column 8.4 m high, its foot bolted down and painted to head height, a hose reel and an extinguisher on it"""
    M, P, H = Lz(), [], 8.4
    for m, a, b in (('yel', 0.0, 1.8), ('lgr', 1.8, H)):
        P += [rb(M, m, (0.3, 0.025, b - a), (0, s * 0.14, (a + b) / 2), 0.0) for s in (-1, 1)] + [rb(M, m, (0.02, 0.27, b - a), (0, 0, (a + b) / 2), 0.0)]
    for k in range(4):
        P.append(rb(M, 'blk', (0.302, 0.285, 0.12), (0, 0, 0.4 + k * 0.38), 0.0))
    P += [rb(M, 'zn', (0.5, 0.5, 0.03), (0, 0, 0.015), 0.003)] + [turned(M, 'stl', [(0, 0.05), (0.02, 0.045), (0.026, 0)], (x, y, 0.03), None, 6) for x in (-0.2, 0.2) for y in (-0.2, 0.2)]
    P += [turned(M, 'red', [(0, 0.5), (0.03, 0.49), (0.04, 0.46), (0.075, 0.42), (0.08, 0.39), (0.08, 0.01), (0.07, 0), (0, 0)], (0.0, -0.25, 0.95), None, 28), pipe(M, 'blk', [(0.0, -0.25, 1.46), (0.08, -0.28, 1.42), (0.1, -0.29, 1.15)], 0.012), rb(M, 'blk', (0.03, 0.1, 0.03), (0, -0.27, 1.47), 0.006), rb(M, 'pap', (0.1, 0.003, 0.12), (0, -0.332, 1.16), 0.0), rb(M, 'red', (0.24, 0.006, 0.24), (0, -0.157, 1.72), 0.004), Z('FIRE', 0.06, 'wht', M, (0, -0.162, 1.72), 0.001)]
    return P, 'a steel column', {}


def b_paint():
    """the paint tunnel over the line, 6 m along X: glass sides, white light, filters in the roof, a gun arm each side"""
    M, P, L = Lz(), [], 6.0
    H, W = 3.3, 3.5
    for x in (-3, -1, 1, 3):
        P += [rb(M, 'wht', (0.12, 0.12, H - 0.03), (x * 0.98, s * W / 2, H / 2), 0.008) for s in (-1, 1)] + [rb(M, 'wht', (0.13, W + 0.13, 0.14), (x * 0.98, 0, H - 0.06), 0.008)]
    for s in (-1, 1):
        P += [rb(M, 'wht', (L, 0.1, 0.5), (0, s * W / 2, 0.25), 0.008), rb(M, 'wht', (L, 0.1, 0.4), (0, s * W / 2, H - 0.2), 0.008), rb(M, 'gls', (L - 0.2, 0.02, H - 1.0), (0, s * W / 2, 1.7), 0.0)]
        P += [rb(M, 'lmp', (1.7, 0.02, 0.12), (x, s * (W / 2 - 0.07), H - 0.24), 0.0) for x in (-2, 0, 2)]
        P += [pipe(M, 'org', [(0.6 * s, s * 1.5, 0.5), (0.6 * s, s * 1.5, 1.7), (0.6 * s - 0.35, s * 1.25, 2.1), (0.6 * s - 0.1, s * 1.05, 1.5)], 0.07), turned(M, 'stl', [(0, 0.2), (0.03, 0.2), (0.05, 0.1), (0.05, 0)], (0.6 * s - 0.1, s * 1.05, 1.42), RX(s * 60), 18), rb(M, 'dkg', (0.4, 0.3, 0.5), (0.6 * s, s * 1.52, 0.5), 0.02)]
        P.append(Z('PAINT', 0.28, 'nav', M, (0, -W / 2 - 0.056, H - 0.2), 0.004) if s < 0 else at(Z('PAINT', 0.28, 'nav', M, (0, 0, 0), 0.004), (0, W / 2 + 0.056, H - 0.2), RZ(180)))
    for k in range(6):
        P.append(rb(M, 'pap', (0.92, W - 0.3, 0.06), (-2.5 + k, 0, H - 0.03), 0.004))
    for x in (-L / 2, L / 2):                # strip curtains at both ends, tied back
        P += [rb(M, 'wrap', (0.01, 0.2, H - 0.7), (x, s * (1.55 - k * 0.14), 1.75), 0.0) for s in (-1, 1) for k in range(3)]
    P += [rb(M, 'zn', (0.9, 0.9, 0.5), (-1.4, 0, H + 0.25), 0.02), turned(M, 'zn', [(0.3, 0), (0.3, 1.4)], (-1.4, 0, H + 0.45), None, 28)]
    return P, 'the paint tunnel', {}


def gate(name, col):
    def f():
        """a closed booth over the end of the line, 5.4 m along X: ribbed walls, strip curtains, its name lit over both mouths"""
        M, P, L, H, W = Lz(), [], 5.4, 3.2, 3.6
        for s in (-1, 1):
            P.append(at(corr(M, col, L - 0.2, H - 0.5, 0, 0, 0.25), (0, s * (W / 2 + 0.02), 0), RZ(0 if s < 0 else 180)))
            P += [rb(M, col, (L - 0.1, 0.03, H - 0.1), (0, s * (W / 2 - 0.02), H / 2), 0.0), rb(M, 'dkg', (L, 0.12, 0.25), (0, s * W / 2, 0.125), 0.006), rb(M, 'dkg', (L, 0.12, 0.2), (0, s * W / 2, H - 0.11), 0.006)]
            P += [rb(M, 'dkg', (0.16, 0.16, H - 0.02), (q * (L / 2 - 0.06), s * W / 2, H / 2), 0.008) for q in (-1, 1)]
            P += [rb(M, 'gls', (0.9, 0.05, 0.5), (0.9, s * (W / 2 + 0.03), 1.75), 0.0), rb(M, 'blk', (1.0, 0.045, 0.6), (0.9, s * (W / 2 + 0.03), 1.75), 0.01), rb(M, 'yel', (0.5, 0.05, 0.36), (-1.2, s * (W / 2 + 0.03), 1.7), 0.006)]
            t = lambda o, z: at(o, (-1.2, s * (W / 2 + 0.058), z), RZ(0 if s < 0 else 180))
            P += [t(Z('CAUTION', 0.09, 'blk', M, (0, 0, 0), 0.001), 1.77), t(Z('MOVING LINE', 0.05, 'blk', M, (0, 0, 0), 0.001), 1.62)]
        P += [rb(M, 'gry', (L, W + 0.1, 0.1), (0, 0, H - 0.02), 0.006), rb(M, 'zn', (1.2, 1.2, 0.6), (0.6, 0.4, H + 0.3), 0.02), turned(M, 'zn', [(0.25, 0), (0.25, 1.6)], (0.6, 0.4, H + 0.55), None, 28)]
        for q in (-1, 1):
            x = q * (L / 2)
            P += [rb(M, 'dkg', (0.14, W, 0.62), (x - q * 0.04, 0, H - 0.4), 0.008), at(Z(name, 0.26, 'ny', M, (0, 0, 0), 0.01), (x + q * 0.04, 0, H - 0.4), RZ(90 * q))]
            n = 17
            for k in range(n):
                y = -1.62 + k * 3.24 / (n - 1)
                P.append(rb(M, 'blk', (0.012, 0.205, H - 0.74), (x - q * (0.05 + 0.014 * (k % 2)), y, (H - 0.74) / 2 + 0.03), 0.0))
        return P, 'a booth over the line', {}
    return f


b_gatein, b_gateout = gate('BODY SHOP', 'blu'), gate('ROAD TEST', 'grn')

BUILDERS = {'pw_' + n[2:]: f for n, f in list(globals().items()) if n.startswith('b_') and callable(f)}
if __name__ == '__main__':
    C.run(BUILDERS)
