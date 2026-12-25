"""Westgate Mall from the outside (src/westgate.js places it; the inside is src/mallIn.js).
    .tools/blender.sh -b -t 2 --python tools/city/mall.py -- mall mallpylon
Front faces -Y (the game's +Z), origin in the middle on the ground. Glass barrel vault over the court, brick shop wings, the cinema's
marquee on the west wing, Burrus & Co. in limestone across the back. Every name is one of ours.
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import airport as A
from airport import quad, curtain, under
from civic import F, C, ST, Wall, box, bed_of, acunit, at, flat, glow, pipe, turned, moulding, RX, RY, RZ, TAU, Matrix, Vector
from schools import bake, letters, skin, corbel, soldier

F.Lazy.MAKE.update({
    'mbrick': lambda: C.pbr('mall_brick', asset='Bricks101', tint=(0.43, 0.24, 0.17), mix=0.6, rough=0.85, normal=1.0),
    'mbuff': lambda: C.pbr('mall_buff', asset='Bricks101', tint=(0.7, 0.58, 0.43), mix=0.8, rough=0.85, normal=1.0),
    'cl_green': lambda: C.pbr('canvas_mall_green', asset='Fabric026', tint=(0.04, 0.2, 0.12), mix=0.95, rough=0.85, normal=0.6),
    'cl_plum': lambda: C.pbr('canvas_mall_plum', asset='Fabric026', tint=(0.24, 0.04, 0.14), mix=0.95, rough=0.85, normal=0.6),
    'bulb': lambda: glow('warm_bulb', (1.0, 0.85, 0.55), (1.0, 0.8, 0.45), 1.6),
    'cinered': lambda: flat('cinema_red', (0.4, 0.015, 0.02), 0.28, coat=0.5),
    'cineglow': lambda: glow('neon_red_sign', (0.8, 0.06, 0.05), (1.0, 0.08, 0.05), 1.2),
    'oak': lambda: C.pbr('mall_oak', asset='Wood049', tint=(0.62, 0.43, 0.25), mix=0.5, rough=0.5, normal=0.6),
    'nook': lambda: C.pbr('mall_window_back', color=(0.55, 0.47, 0.37), rough=0.9, emit=(1.0, 0.8, 0.55), emit_strength=0.35),
})
# the target photo's materials (owner, 2026-12-25: "thats what everything should look like"): East Avenue's scanned stone for the trim and the store, brick
# that shows its scan, plain dark canvas on the awnings, rooms you can see into behind the glass
import rstreet as RS
F.Lazy.MAKE.update({
    'lime': RS.con('rs_wall_pale', 'rs_pale', normal=0.9), 'lime_b': RS.con('rs_wall_col', 'rs_col', normal=1.0), 'granite': F.Lazy.MAKE['plinth'],
    'mbrick': lambda: C.pbr('mall_brick', asset='Bricks101', tint=(0.27, 0.125, 0.085), mix=0.42, rough=0.88, normal=1.5, size=2048, nsize=2048),
    'mbuff': lambda: C.pbr('mall_buff', asset='Bricks101', tint=(0.42, 0.33, 0.235), mix=0.55, rough=0.88, normal=1.5, size=2048, nsize=2048),
    'cv_g': F.Lazy.MAKE['canvas'], 'cv_k': lambda: C.pbr('canvas_mall_black', asset='Fabric026', tint=(0.03, 0.032, 0.036), mix=0.94, rough=0.88, normal=0.7),
    'cv_r': lambda: C.pbr('canvas_mall_wine', asset='Fabric026', tint=(0.16, 0.022, 0.026), mix=0.94, rough=0.88, normal=0.7),
})
CANVAS = {'cl_plum': 'cv_r', 'flagblue': 'cv_k', 'cloth_teal': 'cv_g', 'cloth_red': 'cv_r', 'cl_green': 'cv_g'}
_b, _rr = Wall.b, random.Random(5)


def own_b(s, m, size, loc, bev=0.012, segs=1, uv=0.45, tilt=None):
    """every block its own piece of the stone scan, so no two are alike"""
    n = len(ST.by[m][2]) if m in ST.by else 0
    _b(s, m, size, loc, bev, segs, 2.6 if m in ('lime', 'lime_b') else 1.6 if m == 'granite' else uv, tilt)
    if m in ('lime', 'lime_b', 'granite'):
        u, a, b = ST.by[m][2], _rr.random(), _rr.random()
        for i in range(n, len(u)):
            u[i] = (u[i][0] + a, u[i][1] + b)


Wall.b = own_b


def pane(w, u, y, z0, z1, wd, lit=0.6):
    """behind a window: one room of East Avenue's picture, lit or dark"""
    m, cell = ('roomlit' if _rr.random() < lit else 'room'), _rr.randrange(8)
    o, rz = w.frame
    T = Matrix.Translation(Vector(o)) @ RZ(rz)
    v, f, uv = ST.by.setdefault(m, ([], [], []))
    n = len(v)
    for a, b in ((-1, 0), (1, 0), (1, 1), (-1, 1)):
        v.append(T @ Vector((u + a * wd / 2, y, z1 if b else z0)))
    f.append([n, n + 1, n + 2, n + 3])
    cx, cy, e = cell % 4, cell // 4, .004
    uv.extend([((cx + (e if a == 0 else 1 - e)) / 4, (cy + (e if b == 0 else 1 - e)) / 2) for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))])


HW, YF, YB, YD = 30.0, -20.0, 22.0, 7.0          # half width, the wings' front, the back, where the department store starts
H2, TOP, VR, SPR = 5.2, 10.4, 7.0, 10.6           # upper floor, wing parapet, the vault's radius and the height it springs from
VY0, VY1 = -23.5, 7.0


def awning(M, P, x, y, z, w, m, out=1.5, drop=0.85):
    """striped cloth over a steel frame: a gentle belly, a scalloped valance"""
    n = max(4, round(w / 0.36))
    sw = w / n
    prof = [(0, 0), (0.35, -0.12), (0.7, -0.33), (1, -0.62)]
    for k in range(n):
        mm = CANVAS.get(m, m)
        a, b = x - w / 2 + k * sw, x - w / 2 + (k + 1) * sw
        o = C.loft('aw', [[(q, y - out * t, z + drop * d / 0.62) for t, d in prof] for q in (a, b)], M[mm], closed=False)
        C.solidify(o, 0.012)
        P.append(o)
        arc = [(a + sw * j / 6, y - out - 0.004, z - drop - 0.16 - 0.1 * math.sin(math.pi * j / 6)) for j in range(7)]
        v = C.loft('vl', [[(q[0], y - out - 0.004, z - drop + 0.012) for q in arc], arc], M[mm], closed=False)
        C.solidify(v, 0.01)
        P.append(v)
    for s in (-1, 1):
        e = x + s * (w / 2 - 0.03)
        P.append(pipe(M, 'mull', [(e, y, z - 0.05), (e, y - out, z - drop - 0.02), (e, y, z - drop - 0.35)], 0.02))
    P.append(pipe(M, 'mull', [(x - w / 2, y - out, z - drop - 0.01), (x + w / 2, y - out, z - drop - 0.01)], 0.02))


def dressed(M, P, x, y, z, m, dress, rz):
    """a shop-window figure on its stand"""
    if dress:
        pr = [(0.05, 0.0), (0.33, 0.0), (0.27, 0.3), (0.18, 0.55), (0.135, 0.66), (0.17, 0.82), (0.185, 0.95), (0.14, 1.06), (0.05, 1.1)]
    else:
        pr = [(0.05, 0.0), (0.2, 0.0), (0.2, 0.3), (0.175, 0.55), (0.185, 0.75), (0.215, 0.93), (0.17, 1.05), (0.06, 1.1)]
    o = turned(M, m, pr, (0, 0, 0), segs=22)
    o.scale = (1.0, 0.68, 1.0)
    P.append(at(o, (x, y, z + 0.55), RZ(rz)))
    P.append(turned(M, 'cream', [(0.05, 0), (0.05, 0.1), (0.085, 0.17), (0.095, 0.26), (0.07, 0.35), (0, 0.38)], (x, y, z + 1.63), segs=16))
    P.append(turned(M, 'steel', [(0, 0), (0.17, 0), (0.17, 0.015), (0.02, 0.03), (0.018, 0.6), (0, 0.6)], (x, y, z), segs=18))
    if not dress:
        for s in (-1, 1):
            P.append(at(C.tube('arm', [(s * 0.18, 0, 1.52), (s * 0.25, 0.01, 1.3), (s * 0.25, -0.05, 1.02)], radius=0.052, mat=M[m], res=5, bevel_res=3), (x, y, z), RZ(rz)))


def shopwindow(M, P, w, o, kind, R):
    """a display window: bronze frame on a granite stall, a lit nook behind the glass with something in it"""
    u, wd, z0, z1 = o
    h, zc = z1 - z0, (z0 + z1) / 2
    for s in (-1, 1):
        w.b('bronze', (0.08, 0.16, h), (u + s * (wd / 2 - 0.04), 0.16, zc), 0.01, 2)
        w.b('bronze', (wd, 0.16, 0.08), (u, 0.16, zc + s * (h / 2 - 0.04)), 0.01, 2)
        w.b('nook', (0.03, 1.2, h), (u + s * (wd / 2 + 0.01), 0.82, zc), 0.0)
    n = max(1, round(wd / 1.7))
    for k in range(1, n):
        w.b('bronze', (0.045, 0.1, h), (u - wd / 2 + wd * k / n, 0.16, zc), 0.008, 2)
    w.b('bronze', (wd, 0.1, 0.045), (u, 0.16, z1 - 0.62), 0.008, 2)
    w.b('clear', (wd - 0.06, 0.012, h - 0.06), (u, 0.16, zc), 0.0)
    w.b('nook', (wd, 0.03, h), (u, 1.4, zc), 0.0)
    w.b('nook', (wd, 1.2, 0.03), (u, 0.8, z1 + 0.01), 0.0)
    w.b('oak', (wd, 1.24, 0.06), (u, 0.8, z0 - 0.03), 0.006)
    w.b('granite', (wd + 0.02, 0.34, z0), (u, 0.13, z0 / 2), 0.014, 2)
    w.b('lightbox', (wd - 0.3, 0.07, 0.04), (u, 0.4, z1 - 0.03), 0.006)
    (ox, oy, _), rz = w.frame
    T = Matrix.Translation(Vector((ox, oy, 0))) @ RZ(rz)
    cloth = ['cloth_red', 'flagblue', 'cl_green', 'cl_plum', 'cream', 'cloth_teal']
    for k in range(n):
        q = u - wd / 2 + (k + 0.5) * wd / n
        p = T @ Vector((q, 0.85, z0))
        if kind == 'forms':
            dressed(M, P, p.x - 0.26, p.y, z0, R.choice(cloth), True, rz + R.uniform(-20, 20))
            dressed(M, P, p.x + 0.3, p.y + 0.12, z0, R.choice(cloth), False, rz + R.uniform(-20, 20))
        else:                                              # plinths with boxes, bags and a lamp
            for j, (dx, hh) in enumerate(((-0.45, 0.42), (0.02, 0.8), (0.48, 0.56))):
                P.append(C.softbox('pl', (0.38, 0.38, hh), radius=0.02, step=0.3, mat=M['cream'], loc=(p.x + dx, p.y, z0 + hh / 2)))
                m2 = R.choice(cloth)
                if (j + k) % 3 == 0:
                    P.append(turned(M, m2, [(0, 0), (0.09, 0), (0.14, 0.12), (0.12, 0.26), (0.05, 0.36), (0.065, 0.42), (0.05, 0.42), (0, 0.4)], (p.x + dx, p.y, z0 + hh), segs=22))
                elif (j + k) % 3 == 1:
                    P.append(C.softbox('bg', (0.32, 0.14, 0.24), radius=0.045, step=0.05, mat=M[m2], loc=(p.x + dx, p.y, z0 + hh + 0.12)))
                    P.append(C.tube('hd', [(p.x + dx - 0.09, p.y, z0 + hh + 0.22), (p.x + dx - 0.06, p.y, z0 + hh + 0.37), (p.x + dx + 0.06, p.y, z0 + hh + 0.37), (p.x + dx + 0.09, p.y, z0 + hh + 0.22)], radius=0.011, mat=M[m2], res=5, bevel_res=2))
                else:
                    for e in range(2):
                        P.append(C.softbox('bx', (0.3 - 0.06 * e, 0.22, 0.12), radius=0.012, step=0.1, mat=M[cloth[(j + e + k) % 6]], loc=(p.x + dx, p.y, z0 + hh + 0.06 + 0.122 * e)))


def lantern(M, P, x, y, z, rz=0):
    """a wall lantern on a scrolled bracket"""
    g = [C.tube('lb', [(0, 0, 0), (0, -0.16, 0.12), (0, -0.34, 0.1), (0, -0.36, 0.0)], radius=0.016, mat=M['mull'], res=8, bevel_res=2),
         turned(M, 'mull', [(0, 0.02), (0.03, 0.0), (0.15, -0.1), (0.13, -0.12), (0, -0.1)], (0, -0.36, 0), segs=6),
         turned(M, 'bulb', [(0, -0.12), (0.1, -0.12), (0.075, -0.42), (0, -0.42)], (0, -0.36, 0), segs=6),
         turned(M, 'mull', [(0, -0.42), (0.09, -0.42), (0.05, -0.47), (0.015, -0.52), (0, -0.54)], (0, -0.36, 0), segs=6), turned(M, 'mull', [(0, 0), (0.07, 0), (0.06, 0.03), (0, 0.035)], (0, 0, 0), segs=16)]
    g[-1].matrix_basis = Matrix.Translation(Vector((0, 0, 0))) @ RX(90)
    for k in range(6):
        a = TAU * k / 6
        g.append(pipe(M, 'mull', [(0.135 * math.cos(a), -0.36 + 0.135 * math.sin(a), -0.12), (0.085 * math.cos(a), -0.36 + 0.085 * math.sin(a), -0.42)], 0.008))
    P += [at(o, (x, y, z), RZ(rz)) for o in g]


def coping(M, P, w, z, m='lime'):
    w.b(m, (w.L + 0.3, 0.62, 0.14), (0, 0.16, z), 0.03, 2)
    w.b(m, (w.L + 0.16, 0.5, 0.09), (0, 0.16, z - 0.115), 0.02, 2)


def wing(M, P, s, R):
    """a shop wing on the front: four bays between brick piers. s -1 west (dark brick), +1 east (buff brick)"""
    x0, x1 = 9.2, HW
    L = x1 - x0
    br = 'mbrick' if s < 0 else 'mbuff'
    w = Wall(M, P, L, ((s * (x0 + x1) / 2, YF, 0), 0), 31 + s)
    bay = L / 4
    us = [-L / 2 + (k + 0.5) * bay for k in range(4)]
    lo = [(u, bay - 1.25, 0.55, 3.35) for u in us]
    hi = [(u, bay - 1.9, H2 + 0.95, H2 + 3.65) for u in us]
    skin(w, br, 0, H2 - 0.25, lo)
    w.courses(H2 - 0.25, H2 + 0.12, 1, 'lime', [], 0.5, 0.1, 0.02, 2.6, 0.006)
    skin(w, br, H2 + 0.12, TOP, hi)
    signs = {-1: [None, None, ('CROWN & THREAD', 'cl_plum'), ('SOLE DISTRICT', 'flagblue')], 1: [('VOLTAGE', 'cloth_teal'), ('OVERTIME', 'cloth_red'), ('TOYBOX', 'flagblue'), ('CHAPTER ONE', 'cl_green')]}[s]
    for k, u in enumerate(us):
        X = s * (x0 + x1) / 2 + u
        shopwindow(M, P, w, lo[k], 'forms' if (k + (s > 0)) % 2 == 0 else 'goods', R)
        # the window above: a tall three-light with a stone surround and an arched head
        a, wd, z0, z1 = hi[k]
        for q in (-1, 1):
            w.b('lime', (0.2, 0.2, z1 - z0 + 0.1), (a + q * (wd / 2 + 0.08), 0.02, (z0 + z1) / 2), 0.018, 2)
            w.b('bronze', (0.07, 0.12, z1 - z0), (a + q * (wd / 2 - 0.035), 0.2, (z0 + z1) / 2), 0.008, 2)
            w.b('bronze', (wd, 0.12, 0.07), (a, 0.2, (z0 + z1) / 2 + q * ((z1 - z0) / 2 - 0.035)), 0.008, 2)
        for q in (-1, 1):
            w.b('bronze', (0.05, 0.1, z1 - z0), (a + q * wd / 6, 0.2, (z0 + z1) / 2), 0.008, 2)
        for q in (0.36, 0.72):
            w.b('bronze', (wd, 0.09, 0.04), (a, 0.2, z0 + (z1 - z0) * q), 0.006, 2)
        w.b('clear', (wd, 0.012, z1 - z0), (a, 0.2, (z0 + z1) / 2), 0)
        pane(w, a, 0.42, z0, z1, wd)
        w.b('lime', (wd + 0.6, 0.4, 0.14), (a, 0.02, z0 - 0.07), 0.025, 2)
        soldier(w, a, wd + 0.2, z1 + 0.02, ('lime', 'lime_b'), h=0.36, key='lime')
        for q in (-1, 1):
            w.b('lime', (0.16, 0.22, 0.24), (a + q * wd * 0.42, -0.02, z0 - 0.26), 0.03, 2)
        # a panel of herringbone under the sill
        for i in range(int((wd - 0.2) / 0.17)):
            for j in (-1, 1):
                w.b('lime_b' if (i + j) % 3 else 'lime', (0.2, 0.05, 0.075), (a - wd / 2 + 0.18 + i * 0.17, -0.004, z0 - 0.49 + j * 0.055), 0.006, 1, tilt=RY(j * 45))
        if signs[k]:
            nm, cl = signs[k]
            awning(M, P, X, YF - 0.02, 3.5, bay - 1.0, cl)
            P.append(box(M, 'mull', (bay - 1.0, 0.12, 0.66), (X, YF - 0.06, 4.15), 0.03, 3))
            sz = min(0.4, (bay - 1.5) / (0.78 * len(nm)))
            P.append(letters(nm, sz, M['letterglow'], (X, YF - 0.13, 4.15), depth=0.03, bevel=0.006, spacing=1.06))
    for k in range(5):                                     # piers: stone feet, brick shaft with a recessed panel, a capital under the parapet
        u = -L / 2 + k * bay + (0.36 if k == 0 else -0.36 if k == 4 else 0)
        w.b(br, (0.72, 0.26, TOP - 1.2), (u, -0.13, 0.9 + (TOP - 1.2) / 2 - 0.3), 0.0, uv=1.8)
        w.b('granite', (0.86, 0.4, 0.5), (u, -0.14, 0.25), 0.025, 2)
        w.b('lime', (0.82, 0.36, 0.14), (u, -0.14, 0.57), 0.03, 2)
        for z, q in ((H2 - 0.1, 0.0), (TOP - 0.62, 0.0), (TOP - 0.46, 0.06)):
            w.b('lime', (0.84 + q * 2, 0.38 + q, 0.15), (u, -0.14, z), 0.03, 2)
        w.b('lime', (0.34, 0.06, 0.34), (u, -0.27, TOP - 0.98), 0.03, 2, tilt=RY(45))
        if 0 < k < 4 or s > 0:
            lantern(M, P, s * (x0 + x1) / 2 + u, YF - 0.27, 3.55)
    corbel(w, TOP - 0.42, ('lime', 'lime_b'))
    skin(w, br, TOP, TOP + 0.75, [], 0.36)
    coping(M, P, w, TOP + 0.86)
    return us, bay


def flank(M, P, s, R):
    """a side wall of the shops: brick with blind arcading, ivy frames, a service door"""
    L = YD - YF
    w = Wall(M, P, L, ((s * HW, (YF + YD) / 2, 0), 90 * s), 50 + s)
    br = 'mbrick' if s < 0 else 'mbuff'
    ops = [(q * s, 2.6, H2 + 1.1, H2 + 3.5) for q in (-10.1, -3.4, 3.4, 10.1)]
    skin(w, br, 0, H2 - 0.25, [])
    w.courses(H2 - 0.25, H2 + 0.12, 1, 'lime', [], 0.5, 0.1, 0.02, 2.6, 0.006)
    skin(w, br, H2 + 0.12, TOP, ops)
    from civic import mwin
    for o in ops:
        mwin(w, o, True, 3)
        w.b('lime', (o[1] + 0.3, 0.36, 0.13), (o[0], 0.03, o[2] - 0.07), 0.025, 2)
        soldier(w, o[0], o[1], o[3], ('lime', 'lime_b'), h=0.3, key='lime')
    for k in range(5):
        u = -L / 2 + 0.36 + k * (L - 0.72) / 4
        w.b(br, (0.72, 0.26, TOP - 1.2), (u, -0.13, 0.6 + (TOP - 1.2) / 2), 0.0, uv=1.8)
        w.b('granite', (0.86, 0.4, 0.5), (u, -0.14, 0.25), 0.025, 2)
        for z in (0.57, H2 - 0.1, TOP - 0.55):
            w.b('lime', (0.84, 0.38, 0.15), (u, -0.14, z), 0.03, 2)
    for k in range(4):                                     # between the piers: a stone-framed poster case, lit from its hood
        u = -L / 2 + 0.36 + (k + 0.5) * (L - 0.72) / 4
        w.b('lime', (2.9, 0.14, 3.0), (u, -0.02, 2.2), 0.03, 2)
        w.b('mull', (2.5, 0.12, 2.6), (u, -0.07, 2.2), 0.03, 2)
        w.b(('cinered', 'teal', 'navy', 'signg')[(k + (s > 0)) % 4], (2.3, 0.05, 2.4), (u, -0.12, 2.2), 0.0)
        w.b('mull', (2.5, 0.3, 0.07), (u, -0.2, 3.56), 0.02, 2)
        w.b('lightbox', (2.2, 0.06, 0.03), (u, -0.28, 3.515), 0.0)
        a, b = [('NIGHT', 'AT THE MOVIES'), ('NEW', 'THIS SEASON'), ('GIFTS', 'FOR EVERYONE'), ('TASTE', 'THE FOOD COURT')][(k + (s > 0)) % 4]
        o, rz = w.frame
        T = Matrix.Translation(Vector(o)) @ RZ(rz)
        for tx, sz, z in ((a, 0.52, 2.5), (b, 0.2, 1.95)):
            P.append(at(letters(tx, sz, M['cream'], (0, 0, 0), depth=0.008, bevel=0.0), T @ Vector((u, -0.15, z)), RZ(rz)))
        w.b('hiv', (1.6, 0.01, 0.03), (u, -0.15, 1.68), 0.0)
    corbel(w, TOP - 0.42, ('lime', 'lime_b'))
    skin(w, br, TOP, TOP + 0.75, [], 0.36)
    coping(M, P, w, TOP + 0.86)


def penthouse(M, P, cx, cy, z):
    """the plant room on the department store's roof: a stone kerb, louvred bays between zinc posts, a stair door with a cage light, a seamed hipped roof;
    beside it two cooling towers on steel dunnage, pipes with flanges and elbows, a duct run on goosenecks and a ship's ladder"""
    W, D, H = 9.6, 5.2, 3.0
    P.append(box(M, 'conc', (W + 0.5, D + 0.5, 0.22), (cx, cy, z + 0.11), 0.03, 2))
    P.append(box(M, 'dark', (W - 0.3, D - 0.3, H - 0.1), (cx, cy, z + 0.2 + H / 2), 0.01))
    for rz, L, off in ((0, W, D / 2), (180, W, D / 2), (90, D, W / 2), (-90, D, W / 2)):
        T = Matrix.Translation(Vector((cx, cy, z + 0.22))) @ RZ(rz)
        b = lambda m, size, loc, bev=0.01, segs=2, rx=0: P.append(at(C.rbox('ph', size, (0, 0, 0), M[m], bev=bev, segs=segs), T @ Vector(loc), RZ(rz) @ RX(rx)))
        n = round(L / 1.6)
        for k in range(n + 1):
            b('zinc', (0.14, 0.18, H), (-L / 2 + k * L / n, -off + 0.02, H / 2), 0.02, 3)
        b('zinc', (L + 0.1, 0.2, 0.16), (0, -off + 0.02, 0.08), 0.02, 3)
        b('zinc', (L + 0.1, 0.22, 0.2), (0, -off + 0.02, H - 0.1), 0.02, 3)
        for k in range(n):
            u = -L / 2 + (k + 0.5) * L / n
            w = L / n - 0.16
            if rz == 0 and k == n - 1:                     # the way out on to the roof
                b('dgrey', (w - 0.1, 0.06, 2.14), (u, -off + 0.06, 1.2), 0.012, 3)
                b('mull', (w - 0.5, 0.02, 0.5), (u, -off + 0.02, 1.75), 0.008, 2)
                b('steel', (0.5, 0.05, 0.05), (u + 0.1, -off - 0.03, 1.1), 0.02, 3)
                b('zinc', (w, 0.05, H - 2.6), (u, -off + 0.06, 2.4 + (H - 2.6) / 2 - 0.06), 0.01, 2)
                P.append(at(turned(M, 'bulb', [(0, 0), (0.06, 0), (0.075, -0.06), (0.05, -0.15), (0, -0.17)], (0, 0, 0), segs=18), T @ Vector((u, -off - 0.1, 2.62))))
                P.append(at(turned(M, 'mull', [(0, 0.03), (0.09, 0.0), (0.09, -0.012), (0, 0.0)], (0, 0, 0), segs=18), T @ Vector((u, -off - 0.1, 2.63))))
                b('conc', (1.5, 0.8, 0.14), (u, -off - 0.5, -0.06), 0.02, 2)
                continue
            for j in range(19):                            # sloped blades
                b('zinc', (w, 0.15, 0.012), (u, -off + 0.07, 0.26 + j * (H - 0.62) / 18), 0.004, 1, 38)
    # the roof: hipped, standing seams, a ridge cap
    e, r, zz = 0.4, 1.25, z + 0.22 + H
    q = [(cx - W / 2 - e, cy - D / 2 - e, zz), (cx + W / 2 + e, cy - D / 2 - e, zz), (cx + W / 2 + e, cy + D / 2 + e, zz), (cx - W / 2 - e, cy + D / 2 + e, zz)]
    a, b2 = (cx - W / 2 + D / 2, cy, zz + r), (cx + W / 2 - D / 2, cy, zz + r)
    P += [quad(M, 'zinc', [q[0], q[1], b2, a]), quad(M, 'zinc', [q[2], q[3], a, b2]), quad(M, 'zinc', [q[1], q[2], b2]), quad(M, 'zinc', [q[3], q[0], a])]
    P.append(box(M, 'zinc', (W + 2 * e + 0.06, D + 2 * e + 0.06, 0.16), (cx, cy, zz - 0.07), 0.03, 3))
    for k in range(27):
        x = q[0][0] + 0.2 + k * (W + 2 * e - 0.4) / 26
        t = min(1.0, (x - q[0][0]) / (a[0] - q[0][0]), (q[1][0] - x) / (q[1][0] - b2[0]))
        for s in (-1, 1):
            y0 = cy + s * (D / 2 + e)
            P.append(pipe(M, 'zinc', [(x, y0, zz + 0.02), (x, y0 + (cy - y0) * t, zz + 0.02 + r * t)], 0.018))
    for k in range(13):
        y = q[0][1] + 0.25 + k * (D + 2 * e - 0.5) / 12
        t = 1 - abs(y - cy) / (D / 2 + e)
        for s, c in ((-1, a), (1, b2)):
            x0 = cx + s * (W / 2 + e)
            P.append(pipe(M, 'zinc', [(x0, y, zz + 0.02), (x0 + (c[0] - x0) * t, y, zz + 0.02 + r * t)], 0.018))
    for u, v in ((q[0], a), (q[3], a), (q[1], b2), (q[2], b2), (a, b2)):
        P.append(pipe(M, 'steel', [(u[0], u[1], u[2] + 0.03), (v[0], v[1], v[2] + 0.03)], 0.05))
    # two cooling towers
    for i, x in enumerate((cx + 8.2, cx + 11.6)):
        for s in (-1, 1):
            P.append(box(M, 'dgrey', (2.9, 0.16, 0.3), (x, cy + s * 1.0, z + 0.15), 0.02, 2))
        P.append(C.softbox('ct', (2.7, 2.7, 2.1), radius=0.06, step=0.2, mat=M['zinc'], loc=(x, cy, z + 1.4)))
        for s in (-1, 1):
            for j in range(15):
                P.append(at(C.rbox('lv', (2.4, 0.13, 0.014), (0, 0, 0), M['steel'], bev=0.004, segs=1), (x, cy + s * 1.37, z + 0.62 + j * 0.115), RX(s * -36)))
        P.append(turned(M, 'zinc', [(1.12, 0), (1.2, 0), (1.12, 0.16), (1.1, 0.42), (1.17, 0.62), (1.11, 0.62), (1.05, 0.42), (1.06, 0.1)], (x, cy, z + 2.45), segs=56))
        P.append(turned(M, 'dgrey', [(0, 0), (0.2, 0), (0.18, 0.14), (0, 0.18)], (x, cy, z + 2.72), segs=24))
        for k in range(6):
            P.append(at(C.rbox('bl', (0.86, 0.26, 0.02), (0.6, 0, 0), M['dgrey'], bev=0.008, segs=2), (x, cy, z + 2.8), RZ(60 * k + i * 20) @ RX(20)))
        for rr in (0.35, 0.6, 0.85, 1.08):
            P.append(C.tube('gd', [(x + rr * math.cos(TAU * k / 36), cy + rr * math.sin(TAU * k / 36), z + 3.06) for k in range(37)], radius=0.009, mat=M['steel'], res=1, bevel_res=1))
        for k in range(8):
            P.append(pipe(M, 'steel', [(x, cy, z + 3.06), (x + 1.12 * math.cos(TAU * k / 8), cy + 1.12 * math.sin(TAU * k / 8), z + 3.06)], 0.009))
        for s in (-0.5, 0.5):                              # supply and return
            m = 'steel' if s < 0 else 'jgreen' if 'jgreen' in F.Lazy.MAKE else 'zinc'
            y = cy + 1.3
            P.append(C.tube('pp', [(x + s, y, z + 0.8), (x + s, y + 0.55, z + 0.8), (x + s, y + 0.62 + (0.25 if s > 0 else 0), z + 0.45), (cx + W / 2, y + 0.62 + (0.25 if s > 0 else 0), z + 0.45)], radius=0.11, mat=M[m], res=6, bevel_res=5, smooth_path=False))
            P.append(at(turned(M, 'dgrey', [(0.1, -0.025), (0.185, -0.025), (0.185, 0.025), (0.1, 0.025)], (0, 0, 0), segs=24), (x + s, y + 0.2, z + 0.8), RX(90)))
    # the duct run west, on frames, with two goosenecks
    for x in (cx - 6.4, cx - 9.0, cx - 11.6):
        for s in (-0.42, 0.42):
            P.append(pipe(M, 'steel', [(x, cy + s, z), (x, cy + s, z + 0.62)], 0.03))
        P.append(box(M, 'steel', (0.08, 1.0, 0.07), (x, cy, z + 0.62), 0.012, 2))
    P.append(box(M, 'zinc', (7.9, 0.78, 0.6), (cx - 8.6, cy, z + 0.96), 0.03, 3))
    for k in range(8):
        P.append(box(M, 'zinc', (0.05, 0.86, 0.68), (cx - 5.1 - k * 1.0, cy, z + 0.96), 0.01, 2))
    for x in (cx - 7.6, cx - 10.4):
        P.append(C.tube('gn', [(x, cy, z + 1.2), (x, cy, z + 1.9), (x, cy - 0.1, z + 2.15), (x, cy - 0.38, z + 2.22), (x, cy - 0.66, z + 2.1), (x, cy - 0.74, z + 1.86)], radius=0.2, mat=M['zinc'], res=6, bevel_res=6))


def store(M, P, R):
    """Burrus & Co.: limestone, giant pilasters, tall bronze windows; its own doors on both sides, the docks at the back"""
    H = 12.4
    for s in (-1, 1):
        L = YB - YD
        w = Wall(M, P, L, ((s * (HW + 0.6), (YB + YD) / 2, 0), 90 * s), 60 + s)
        ops = [(q, 2.3, 0.9, 4.3) for q in (-5.6, 5.6)] + [(0, 3.6, 0.0, 3.5)]
        hi = [(q, 2.3, 5.9, 10.2) for q in (-5.6, 0, 5.6)]
        w.courses(0, 0.9, 1, 'granite', ops, 0.5, 0.1, 0.02, 1.6, 0.006)
        w.courses(0.9, 5.4, 6, 'lime', ops, 0.45, 0.04, 0.016, 1.5, 0.008)
        w.courses(5.4, H - 1.2, 7, 'lime', hi, 0.45, 0.0, 0.012, 1.5, 0.005)
        for o in ops[:2]:
            shopwindow(M, P, w, o, 'forms', R)
        for o in hi:
            w.window(o, True)
        for u in (-7.1, -4.1, 4.1, 7.1) + (-2.5, 2.5):
            if abs(u) > 3:
                w.b('lime', (0.7, 0.24, H - 1.3), (u, -0.12, (H - 1.3) / 2 + 0.05), 0.03, 2)
                w.b('lime', (0.9, 0.36, 0.55), (u, -0.15, 0.27), 0.04, 2)
                for z, q in ((H - 1.75, 0.0), (H - 1.55, 0.08), (H - 1.36, 0.16)):
                    w.b('lime', (0.8 + q, 0.34 + q, 0.17), (u, -0.13, z), 0.04, 2)
        # doors under a bronze canopy hung on rods
        o, rz = w.frame
        T = Matrix.Translation(Vector(o)) @ RZ(rz)
        w.b('winglow', (3.6, 0.03, 3.5), (0, 0.9, 1.75), 0)
        for q in (-1, 1):
            w.b('dark', (0.04, 0.8, 3.5), (q * 1.8, 0.5, 1.75), 0)
            for e in (-1, 1):
                w.b('bronze', (0.09, 0.09, 2.6), (q * 0.88 + e * 0.8, 0.3, 1.3), 0.01, 2)
            w.b('clear', (1.6, 0.014, 2.5), (q * 0.88, 0.3, 1.28), 0)
            w.b('bronze', (1.6, 0.07, 0.3), (q * 0.88, 0.3, 0.17), 0.01, 2)
            w.b('jgold', (0.035, 0.05, 1.1), (q * 0.16, 0.22, 1.25), 0.015, 2)
        w.b('bronze', (3.6, 0.14, 0.12), (0, 0.28, 2.64), 0.012, 2)
        w.b('clear', (3.5, 0.014, 0.76), (0, 0.3, 3.08), 0)
        w.b('bronze', (5.0, 1.9, 0.24), (0, -0.95, 3.75), 0.05, 3)
        w.b('jgold', (5.06, 0.04, 0.05), (0, -1.9, 3.86), 0.012, 2)
        for i in range(6):
            w.b('lightbox', (0.5, 0.5, 0.02), (-2 + i * 0.8, -0.95, 3.622), 0.02, 2)
        for q in (-1, 1):
            P.append(pipe(M, 'bronze', [tuple(T @ Vector((q * 2.2, -1.7, 3.85))), tuple(T @ Vector((q * 2.2, 0.0, 5.3)))], 0.025))
        w.b('granite', (4.2, 1.8, 0.04), (0, -0.7, 0.02), 0.004)
        P.append(at(letters('BURRUS & CO.', 0.95, M['goldlit'], (0, 0, 0), depth=0.08, bevel=0.015, spacing=1.08), T @ Vector((0, -0.12, H - 0.72)), RZ(rz)))
        w.courses(H - 1.2, H, 2, 'lime', [], 0.5, 0.06, 0.012, 2.4, 0.004)
    # the front of the taller block, seen over the shops
    w = Wall(M, P, 2 * HW + 1.2, ((0, YD, 0), 0), 63)
    w.courses(TOP - 0.2, H, 3, 'lime', [], 0.45, 0.0, 0.012, 2.2, 0.005)
    # the back: stone base, panels, docks
    w = Wall(M, P, 2 * HW + 1.2, ((0, YB, 0), 180), 64)
    dk = [(-18, 3.4, 1.1, 4.7), (-13.6, 3.4, 1.1, 4.7), (-9.2, 3.4, 1.1, 4.7)]
    sm = [(6, 1.1, 0.0, 2.3), (20, 1.1, 0.0, 2.3)]
    hi = [(q, 2.0, 6.4, 9.4) for q in (-26, -20, -14, -8, -2, 4, 10, 16, 22, 27)]
    w.courses(0, 5.4, 6, 'lime', dk + sm, 0.45, 0.04, 0.016, 1.9, 0.008)
    w.courses(5.4, H, 8, 'lime_b', hi, 0.45, 0.0, 0.012, 1.9, 0.005)
    for o in hi:
        w.window(o, R.random() < 0.6)
    for u, wd, z0, z1 in dk:
        w.b('dgrey', (wd, 0.05, z1 - z0), (u, 0.3, (z0 + z1) / 2), 0)
        for j in range(14):
            w.b('corr', (wd - 0.1, 0.05, 0.235), (u, 0.24, z0 + 0.14 + j * 0.257), 0.012, 1)
        w.b('conc', (wd + 0.7, 1.5, 1.08), (u, -0.75, 0.54), 0.03, 2)
        for q in (-1, 1):
            w.b('jrubber', (0.32, 0.22, z1 - z0 + 0.1), (u + q * (wd / 2 + 0.08), -0.08, (z0 + z1) / 2), 0.05, 3)
            w.b('jrubber', (0.26, 0.2, 0.5), (u + q * 1.35, -1.58, 0.74), 0.04, 2)
        w.b('jrubber', (wd + 0.5, 0.24, 0.45), (u, -0.1, z1 + 0.2), 0.05, 3)
        w.b('hiv', (wd + 0.7, 0.04, 0.1), (u, -1.5, 1.05), 0.01, 1)
    w.b('mull', (13.5, 2.6, 0.18), (-13.6, -1.3, 5.35), 0.04, 2)
    w.b('lightbox', (12, 0.12, 0.05), (-13.6, -1.6, 5.24), 0.01)
    for u, wd, z0, z1 in sm:
        w.b('zinc', (wd, 0.07, z1), (u, 0.2, z1 / 2), 0.012, 2)
        w.b('steel', (0.7, 0.05, 0.05), (u, 0.14, 1.05), 0.015, 2)
        w.b('mull', (wd + 0.7, 0.8, 0.09), (u, -0.36, 2.55), 0.02, 2)
    prof = [(0.0, H - 0.05), (0.1, H - 0.05), (0.14, H + 0.06), (0.34, H + 0.18), (0.46, H + 0.24), (0.46, H + 0.38), (0.36, H + 0.44), (-0.35, H + 0.44), (-0.35, H - 0.3)]
    moulding(M, P, prof, -HW - 0.6, HW + 0.6, YD, YB)
    n = 118
    for k in range(n):                                     # dentils under the cornice, front and back
        x = -HW - 0.4 + k * (2 * HW + 0.8) / (n - 1)
        for y in (YD - 0.08, YB + 0.08):
            box(M, 'lime', (0.24, 0.2, 0.16), (x, y, H - 0.14), 0.012)
    box(M, 'roof', (2 * HW + 0.6, YB - YD - 0.5, 0.1), (0, (YB + YD) / 2, H + 0.02), 0.01)
    for x, y in ((-24.5, 14), (-20.5, 14), (14, 14), (18, 14), (24, 14)):
        acunit(M, P, x, y, H + 0.06)
    penthouse(M, P, -4, 14.6, H + 0.06)


def vault(M, P):
    """the glazed barrel over the court, the arched front, the doors"""
    N, Z = 20, SPR
    arc = lambda r, y, n=N: [(r * math.cos(math.pi * k / n), y, Z + r * math.sin(math.pi * k / n)) for k in range(n + 1)]
    ny = round((VY1 - VY0) / 1.9)
    ys = [VY0 + (VY1 - VY0) * k / ny for k in range(ny + 1)]
    P.append(C.loft('vg', [arc(VR - 0.06, y) for y in (VY0 + 0.1, VY1)], M['cglass'], closed=False))
    for k, y in enumerate(ys):                             # ribs, heavier every fourth
        P.append(C.tube('rb', arc(VR, y, 28), radius=0.13 if k % 4 == 0 else 0.055, mat=M['steelw'], res=2, bevel_res=3))
    for k in range(1, N):
        a = math.pi * k / N
        P.append(pipe(M, 'steelw', [(VR * math.cos(a), VY0, Z + VR * math.sin(a)), (VR * math.cos(a), VY1, Z + VR * math.sin(a))], 0.032))
    P.append(box(M, 'steelw', (0.5, VY1 - VY0, 0.12), (0, (VY0 + VY1) / 2, Z + VR + 0.12), 0.03, 3))
    for s in (-1, 1):                                      # the stone upstand it stands on, with its gutter
        P.append(box(M, 'lime', (0.7, VY1 - YF, 1.2), (s * (VR + 0.35), (YF + VY1) / 2, Z - 0.5), 0.04, 2))
        P.append(box(M, 'zinc', (0.45, VY1 - YF, 0.2), (s * (VR + 0.75), (YF + VY1) / 2, Z + 0.05), 0.05, 3))
    # ---- the front: two stone towers and an arch of cut stones between them
    f = VY0
    for s in (-1, 1):
        cx = s * (VR + 1.15)
        for rz, c, L in ((0, (cx, f), 2.3), (-90 * s * -1, (cx + s * 1.15, (f + YF) / 2), YF - f)):
            w = Wall(M, P, L, ((c[0], c[1], 0), rz), 70 + s)
            w.courses(0, 0.7, 1, 'granite', [], 0.6, 0.12, 0.03, 1.2, 0.006)
            w.courses(0.7, Z + 0.2, 16, 'lime', [], 0.55, 0.0, 0.028, 1.15, 0.012)
        w = Wall(M, P, 2.3, ((cx, f, 0), 0), 72)
        for z, q in ((Z + 0.28, 0.1), (Z + 0.46, 0.2), (Z + 0.62, 0.32)):
            box(M, 'lime', (2.3 + 2 * q, 2.0 + 2 * q, 0.18), (cx, f + 1.0, z), 0.03, 2)
        P.append(turned(M, 'lime', [(0, 0), (0.8, 0), (0.8, 0.12), (0.62, 0.2), (0.5, 0.42), (0.62, 0.75), (0.7, 0.95), (0.62, 1.1), (0.32, 1.22), (0.2, 1.34), (0.26, 1.5), (0.16, 1.68), (0, 1.74)], (cx, f + 1.0, Z + 0.7), segs=36))
        w.b('lime_b', (1.3, 0.06, 3.0), (0, -0.01, 7.4), 0.04, 2)
        P.append(quad(M, 'navy', [(cx - 0.55, f - 0.32, 5.0), (cx, f - 0.32, 4.6), (cx + 0.55, f - 0.32, 5.0), (cx + 0.55, f - 0.32, 8.8), (cx - 0.55, f - 0.32, 8.8)]))
        C.solidify(P[-1], 0.012, 0)
        P.append(pipe(M, 'jgold', [(cx - 0.68, f - 0.32, 8.82), (cx + 0.68, f - 0.32, 8.82)], 0.028))
        for e in (-1, 1):
            P.append(pipe(M, 'jgold', [(cx + e * 0.6, f, 8.82), (cx + e * 0.6, f - 0.34, 8.82)], 0.02))
            P.append(turned(M, 'jgold', [(0, -0.06), (0.05, -0.04), (0.055, 0.02), (0, 0.07)], (cx + e * 0.7, f - 0.32, 8.82), segs=12))
        P.append(letters('W', 0.8, M['hiv'], (cx, f - 0.345, 7.6), depth=0.006, bevel=0.0))
        for q in range(3):
            P.append(box(M, 'hiv', (0.7 - 0.16 * q, 0.012, 0.05), (cx, f - 0.332, 6.7 - 0.22 * q), 0.0))
        lantern(M, P, cx, f - 0.02, 3.7)
    n = 23
    for k in range(n):                                     # the arch stones
        a = math.pi * (k + 0.5) / n
        kk = 1.0 if k == n // 2 else 0.78
        r = VR + 0.02 + kk / 2
        box_o = C.rbox('vs', (math.pi * (VR + 0.4) / n - 0.015, 0.9 if k != n // 2 else 1.1, kk), (0, 0, 0), M['lime' if k % 3 else 'lime_b'], bev=0.03, segs=2, uv=0.45)
        P.append(at(box_o, (r * math.cos(a), f + 0.35, Z + r * math.sin(a)), RY(90 - math.degrees(a))))
    P.append(C.tube('am', arc(VR + 0.86, f + 0.0, 40), radius=0.1, mat=M['lime'], res=2, bevel_res=4))
    # the fan of glass in the arch, then the wall of glass under it
    P.append(C.loft('fg', [arc(VR - 0.05, f + 0.5), [(q[0], f + 0.5, Z) for q in arc(VR - 0.05, f)]], M['lounge'], closed=False))
    for k in range(1, 12):
        a = math.pi * k / 12
        P.append(pipe(M, 'bronze', [(1.7 * math.cos(a), f + 0.42, Z + 1.7 * math.sin(a)), (VR * math.cos(a), f + 0.42, Z + VR * math.sin(a))], 0.045))
    for r in (1.7, 4.3):
        P.append(C.tube('fr', arc(r, f + 0.42, 30), radius=0.05, mat=M['bronze'], res=2, bevel_res=3))
    P.append(turned(M, 'jgold', [(0, 0), (0.95, 0), (1.0, 0.05), (0.9, 0.1), (0, 0.14)], (0, 0, 0), segs=40))
    P[-1].matrix_basis = Matrix.Translation(Vector((0, f + 0.42, Z + 0.95))) @ RX(90)
    P.append(letters('W', 1.15, M['navy'], (0, f + 0.27, Z + 0.95), depth=0.02, bevel=0.0))
    curtain(M, -VR, VR, 4.1, Z, f + 0.5, -1, 1.75, (6.2, 8.3), P)
    box(M, 'lime', (2 * VR, 0.8, 1.5), (0, f + 0.3, Z - 0.35), 0.04, 2)
    box(M, 'lime', (2 * VR, 1.0, 0.16), (0, f + 0.25, Z - 1.12), 0.03, 2)
    P.append(letters('WESTGATE MALL', 1.08, M['goldlit'], (0, f - 0.12, Z - 0.33), depth=0.1, bevel=0.018, spacing=1.1))
    # the doors: four pairs in a bronze frame, a glass canopy over them on brackets
    P.append(box(M, 'winglow', (2 * VR, 0.03, 4.1), (0, f + 1.6, 2.05), 0.0))
    P.append(box(M, 'granite', (2 * VR, 3.6, 0.05), (0, f + 0.2, 0.025), 0.01))
    for k in range(9):
        x = -VR + k * 2 * VR / 8
        P.append(box(M, 'bronze', (0.12, 0.2, 4.1), (x, f + 0.5, 2.05), 0.015, 2))
    for z, d in ((2.75, 0.2), (4.06, 0.26), (0.06, 0.2)):
        P.append(box(M, 'bronze', (2 * VR, d, 0.12), (0, f + 0.5, z), 0.015, 2))
    P.append(box(M, 'clear', (2 * VR, 0.014, 4.0), (0, f + 0.5, 2.05), 0.0))
    for k in range(8):
        x = -VR + (k + 0.5) * 2 * VR / 8
        if k in (0, 7):
            continue
        for e in (-1, 1):
            P.append(box(M, 'bronze', (0.07, 0.07, 2.6), (x + e * 0.76, f + 0.44, 1.4), 0.01, 2))
        P.append(box(M, 'bronze', (1.55, 0.07, 0.28), (x, f + 0.44, 0.24), 0.01, 2))
        P.append(pipe(M, 'jgold', [(x + (0.55 if k % 2 else -0.55), f + 0.36, 0.75), (x + (0.55 if k % 2 else -0.55), f + 0.36, 1.85)], 0.022))
    for k in range(8):
        x = -VR + (k + 0.5) * 2 * VR / 8
        o = C.loft('cn', [[(x - 0.86, f + 0.4, 3.62), (x - 0.86, f - 2.2, 3.36)], [(x + 0.86, f + 0.4, 3.62), (x + 0.86, f - 2.2, 3.36)]], M['cglass'], closed=False)
        C.solidify(o, 0.02)
        P.append(o)
    for k in range(9):
        x = -VR + k * 2 * VR / 8
        P.append(C.tube('cb', [(x, f + 0.4, 2.9), (x, f - 0.4, 3.32), (x, f - 1.3, 3.42), (x, f - 2.25, 3.33)], radius=0.04, mat=M['bronze'], res=10, bevel_res=3))
    P.append(pipe(M, 'bronze', [(-VR - 0.1, f - 2.24, 3.35), (VR + 0.1, f - 2.24, 3.35)], 0.05))
    # the far end, over the department store's wall
    P.append(C.loft('fe', [arc(VR - 0.05, VY1), [(q[0], VY1, Z) for q in arc(VR - 0.05, 0)]], M['lounge'], closed=False))


def cinema(M, P):
    """the marquee: a wedge of lit letter boards on the west wing, bulbs in rows under it and along its edges, a tall blade sign"""
    x, y, z = -24.8, YF - 0.05, 3.7
    a = [(x - 4.7, y), (x - 3.9, y - 2.9), (x + 3.9, y - 2.9), (x + 4.7, y)]
    ring = lambda e, h: [(x + (p[0] - x) * (1 + e / 5), y + (p[1] - y) * (1 + e / 2.9), h) for p in a]
    P.append(C.loft('mq', [ring(0.0, z), ring(0.12, z + 0.05), ring(0.12, z + 0.2), ring(0.0, z + 0.25), ring(0.0, z + 1.5), ring(0.12, z + 1.55), ring(0.12, z + 1.7), ring(0, z + 1.75)], M['cinered'], closed=True, smooth=False, cap_start=True, cap_end=True))
    b = ring(0.02, 0)
    for i in range(3):                                     # the boards on its three faces
        p, q = Vector(b[i][:2]), Vector(b[i + 1][:2])
        d, L = (q - p).normalized(), (q - p).length
        rz = math.degrees(math.atan2(d.y, d.x))
        c = (p + q) / 2
        P.append(at(C.rbox('bd', (L - 0.35, 0.06, 1.16), (0, 0, 0), M['lightbox'], bev=0.012, segs=1), (c.x, c.y, z + 0.875), RZ(rz)))
        n = Vector((d.y, -d.x))
        for j in range(4):
            P.append(at(C.rbox('rl', (L - 0.38, 0.03, 0.014), (0, 0, 0), M['mull'], bev=0.0, segs=1), (c.x + n.x * 0.035, c.y + n.y * 0.035, z + 0.36 + j * 0.34), RZ(rz)))
        rows = [('CROWN OF THE CITY', 0.27, 1.2), ('LAST TRAIN NORTH', 0.25, 0.86), ('THE SAVAGE COAST', 0.25, 0.52)] if i == 1 else [('NOW', 0.3, 1.18), ('SHOWING', 0.28, 0.84), ('7 : 9 : 11', 0.26, 0.5)]
        for tx, sz, h in rows:
            P.append(at(letters(tx, sz, M['dark'], (0, 0, 0), depth=0.006, bevel=0.0, spacing=1.12), (c.x + n.x * 0.05, c.y + n.y * 0.05, z + h), RZ(rz)))
        m = round(L / 0.24)
        for j in range(m):                                 # bulbs along both edges
            for h in (z + 0.125, z + 1.625):
                w = p + d * (L * (j + 0.5) / m) + n * 0.09
                P.append(turned(M, 'bulb', [(0, -0.035), (0.03, -0.02), (0.035, 0), (0.03, 0.02), (0, 0.035)], (w.x, w.y, h), segs=8))
    for i in range(15):                                    # and under it, over the pavement
        for j in range(5):
            P.append(turned(M, 'bulb', [(0, -0.05), (0.035, -0.03), (0.04, 0.0), (0, 0.0)], (x - 3.5 + i * 0.5, y - 0.4 - j * 0.52, z), segs=8))
    # the name over it, the blade
    P.append(box(M, 'cinered', (7.4, 0.2, 1.0), (x, YF - 0.12, z + 2.55), 0.05, 3))
    P.append(letters('EMPIRE CINEMA', 0.66, M['cineglow'], (x, YF - 0.24, z + 2.55), depth=0.04, bevel=0.008, spacing=1.08))
    bx, by, z0, z1 = -29.2, YF - 0.95, 5.9, 13.4
    P.append(C.loft('bl', [[(bx - t, by + 0.75 * c, h) for t, c in ((-0.2, -1), (0.2, -1), (0.2, 1), (-0.2, 1))] for h, c0 in ((z0, 1), (z1, 1))], M['cinered'], closed=True, smooth=False, cap_start=True, cap_end=True))
    P.append(C.softbox('bf', (0.5, 1.7, 0.2), radius=0.04, step=0.3, mat=M['jgold'], loc=(bx, by, z0)))
    fan = [(math.cos(math.pi * k / 16) * 0.85, 0.75 * math.sin(math.pi * k / 16)) for k in range(17)]
    P.append(C.loft('bt', [[(bx - e, by + a, z1 + b) for a, b in fan] for e in (-0.22, 0.22)], M['jgold'], closed=False))
    for e in (-0.221, 0.221):
        P.append(quad(M, 'jgold', [(bx + e, by + a, z1 + b) for a, b in (fan if e < 0 else fan[::-1])]))
    for i, ch in enumerate('CINEMA'):
        for s in (-1, 1):
            P.append(at(letters(ch, 0.95, M['bulb'], (0, 0, 0), depth=0.04, bevel=0.0), (bx + s * 0.215, by, z1 - 0.75 - i * 1.18), RZ(90 * s)))
    for s in (-1, 1):
        for e in (-0.66, 0.66):
            for i in range(24):
                P.append(at(turned(M, 'bulb', [(0, 0), (0.032, 0), (0.026, 0.03), (0, 0.045)], (0, 0, 0), segs=8), (bx + s * 0.2, by + e, z0 + 0.3 + i * 0.3), RY(90 * s)))
    for h in (z0 + 0.6, z1 - 0.6):
        P.append(pipe(M, 'mull', [(bx, by + 0.6, h), (bx, YF + 0.1, h)], 0.06))


def mall():
    ST.by.clear()
    M, P = F.Lazy(), []
    R = random.Random(12)
    for s in (-1, 1):
        wing(M, P, s, R)
        flank(M, P, s, R)
        # the returns beside the portal
        w = Wall(M, P, 1.3, ((s * 9.2, YF + 0.65, 0), -90 * s), 80)
        # roof of the wing, its plant and skylights
        x = s * (VR + 0.7 + HW) / 2
        box(M, 'roof', (HW - VR - 0.8, YD - YF - 0.4, 0.1), (x, (YF + YD) / 2, TOP + 0.02), 0.01)
        for px, py in ((13, -12), (13, -7), (25, -3), (25, 1.5)):
            acunit(M, P, s * px, py, TOP + 0.05)
        for k in range(3):
            c = (s * 19, -14 + k * 6.5)
            box(M, 'lime', (3.0, 3.0, 0.5), (c[0], c[1], TOP + 0.3), 0.03, 2)
            pk = (c[0], c[1], TOP + 1.35)
            q = [(c[0] + a * 1.38, c[1] + b * 1.38, TOP + 0.56) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            for i in range(4):
                P.append(quad(M, 'cglass', [q[i], q[(i + 1) % 4], pk]))
                P.append(pipe(M, 'steelw', [q[i], pk], 0.04))
                P.append(pipe(M, 'steelw', [q[i], q[(i + 1) % 4]], 0.04))
        P.append(C.tube('dk', [(s * 16, -4, TOP + 0.5), (s * 16, 2, TOP + 0.5), (s * 16, 3.2, TOP + 0.5), (s * 16, 3.2, TOP + 0.1)], radius=0.24, mat=M['zinc'], res=6, bevel_res=5, smooth_path=False))
        # planting along the shop fronts' ends
        bed_of(M, P, s * 10.9, YF - 2.6, 2.6, 1.3, 90 + s, 4)
    store(M, P, R)
    vault(M, P)
    cinema(M, P)
    P = bake(P + ST.build(M))
    return P, 'westgate mall', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.42, -1.0, 0.34), 'zoom': 0.8}


def mallpylon():
    """the roadside sign: a stone base with planting, two bronze legs, the mall's name, lit boards for the shops"""
    ST.by.clear()
    M, P = F.Lazy(), []
    w = Wall(M, P, 5.2, ((0, -0.6, 0), 0), 5)
    for rz, c, L in ((0, (0, -0.65), 5.2), (180, (0, 0.65), 5.2), (90, (2.6, 0), 1.3), (-90, (-2.6, 0), 1.3)):
        w = Wall(M, P, L, ((c[0], c[1], 0), rz), 6)
        w.courses(0, 1.1, 3, 'lime', [], 0.3, 0.0, 0.03, 0.9, 0.012)
    box(M, 'lime', (5.5, 1.6, 0.16), (0, 0, 1.18), 0.04, 3)
    for s in (-1, 1):
        P.append(C.softbox('lg', (0.42, 0.5, 9.6), radius=0.06, step=0.8, mat=M['bronze'], loc=(s * 2.1, 0, 6.0)))
        P.append(turned(M, 'jgold', [(0, 0), (0.3, 0), (0.32, 0.06), (0.2, 0.14), (0.26, 0.34), (0.2, 0.5), (0, 0.58)], (s * 2.1, 0, 10.8), segs=28))
    fan = [(2.35 * math.cos(math.pi * k / 24), 9.9 + 1.7 * math.sin(math.pi * k / 24)) for k in range(25)]
    P.append(C.loft('ar', [[(a, y, b) for a, b in fan] for y in (-0.2, 0.2)], M['bronze'], closed=False))
    for y in (-0.2, 0.2):
        P.append(quad(M, 'navy', [(a, y, b) for a, b in (fan if y > 0 else fan[::-1])]))
        P.append(C.tube('ae', [(a, y, b) for a, b in fan], radius=0.05, mat=M['jgold'], res=2, bevel_res=3))
    P.append(box(M, 'navy', (3.9, 0.4, 1.7), (0, 0, 9.0), 0.04, 3))
    rows = ['BURRUS & CO.', 'EMPIRE CINEMA', 'VOLTAGE', 'SOLE DISTRICT', 'FOOD COURT']
    for y, rz in ((-1, 0), (1, 180)):
        P.append(at(letters('W', 1.1, M['goldlit'], (0, 0, 0), depth=0.03, bevel=0.008), (0, y * 0.22, 10.65), RZ(rz)))
        P.append(at(letters('WESTGATE', 0.6, M['goldlit'], (0, 0, 0), depth=0.03, bevel=0.008, spacing=1.05), (0, y * 0.22, 9.25), RZ(rz)))
        P.append(at(letters('MALL', 0.42, M['goldlit'], (0, 0, 0), depth=0.03, bevel=0.008, spacing=1.6), (0, y * 0.22, 8.55), RZ(rz)))
        for k, tx in enumerate(rows):
            z = 7.45 - k * 1.14
            P.append(C.softbox('bd', (3.7, 0.12, 0.98), radius=0.05, step=0.5, mat=M['lightbox'], loc=(0, y * 0.14, z)))
            P.append(at(letters(tx, 0.4 if len(tx) < 12 else 0.34, M[('jnavy', 'cinered', 'teal', 'dark', 'cinered')[k]], (0, 0, 0), depth=0.012, bevel=0.0), (0, y * 0.21, z), RZ(rz)))
    P.append(box(M, 'bronze', (3.8, 0.12, 6.0), (0, 0, 5.2), 0.02))
    for s in (-1, 1):
        bed_of(M, P, s * 4.1, 0, 2.6, 1.5, 40 + s, 4)
    return bake(P + ST.build(M)), 'mall road sign', {'origin': (0, 0, 0)}, {'_keep_origin': True}


if __name__ == '__main__':
    C.run({'mall': mall, 'mallpylon': mallpylon})
