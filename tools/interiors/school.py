"""The two schools' furniture (src/schools.js puts it in Riverside Elementary and Empire High). Fronts face -Y; metres; real construction.
    .tools/blender.sh -b -t 2 --python tools/interiors/school.py -- all | sc_desk sc_lockers …
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import hospital as H
from hospital import D, C, F, Lz, sheet, monitor, keyboard, phone, box, turned, pipe, letters, at, flat, glow, RX, RY, RZ, TAU, softbox, lathe, tube, loft, pbr, soft

D.MAKE.update({
    'lam': lambda: pbr('sc_laminate', asset='Wood049', tint=(0.78, 0.62, 0.42), mix=0.72, rough=0.35, normal=0.15, size=512),
    'beech': lambda: pbr('sc_beech', asset='Wood049', tint=(0.72, 0.50, 0.30), mix=0.6, rough=0.42, normal=0.3, size=512),
    'court': lambda: pbr('sc_court', asset='Wood049', tint=(0.70, 0.46, 0.24), mix=0.55, rough=0.3, normal=0.2, size=512),
    'royal': lambda: pbr('sc_locker', asset='Metal032', tint=(0.04, 0.13, 0.36), mix=0.93, rough=0.42, metal=0.1, normal=0.25, size=512),
    'royal_d': lambda: pbr('sc_locker_d', asset='Metal032', tint=(0.025, 0.08, 0.24), mix=0.93, rough=0.5, metal=0.1, normal=0.25, size=512),
    'plum': lambda: pbr('sc_curtain', asset='Fabric026', tint=(0.34, 0.03, 0.05), mix=0.93, rough=0.95, normal=0.7, size=512),
    'orange': lambda: flat('sc_orange', (0.85, 0.30, 0.04), 0.5),
    'lime2': lambda: flat('sc_green', (0.10, 0.45, 0.16), 0.5),
    'sky': lambda: flat('sc_sky', (0.16, 0.45, 0.78), 0.5),
    'marker': lambda: flat('sc_whiteboard', (0.93, 0.94, 0.94), 0.16, coat=0.4),
    'ocean': lambda: flat('sc_ocean', (0.10, 0.32, 0.60), 0.3, coat=0.4),
    'land': lambda: flat('sc_land', (0.42, 0.55, 0.22), 0.5),
    'epoxy': lambda: flat('sc_labtop', (0.035, 0.038, 0.042), 0.28, coat=0.2),
    'net': lambda: flat('sc_net', (0.85, 0.85, 0.83), 0.8),
    'digit': lambda: glow('sc_digit', (1.0, 0.16, 0.05), (1.0, 0.14, 0.04), 2.2),
})
PRIM = ['red', 'yellow', 'sky', 'lime2', 'orange', 'blue']
R0 = random.Random


def shell_chair(M, m, s=1.0):
    """a school chair facing -Y: one moulded shell, a bent-tube sled frame, glides"""
    prof = [(-0.2, 0.445), (-0.185, 0.46), (-0.05, 0.452), (0.1, 0.44), (0.165, 0.45), (0.2, 0.5), (0.225, 0.6), (0.245, 0.72), (0.25, 0.8)]
    rg = [[(u * (0.2 + 0.015 * math.sin(i * 0.7)) * s, (y - 0.035 * u * u * (z > 0.48)) * s, (z + 0.012 * u * u * (z < 0.48)) * s) for u in [-1 + 2 * j / 12 for j in range(13)]] for i, (y, z) in enumerate(prof)]
    o = loft('ch', rg, M[m], closed=False)
    C.solidify(o, 0.012 * s, 0)
    P = [o]
    for q in (-1, 1):
        P.append(tube('lg', [(q * 0.21 * s, -0.2 * s, 0.012), (q * 0.175 * s, -0.15 * s, 0.39 * s), (q * 0.17 * s, -0.1 * s, 0.42 * s), (q * 0.17 * s, 0.09 * s, 0.415 * s), (q * 0.175 * s, 0.15 * s, 0.385 * s), (q * 0.21 * s, 0.24 * s, 0.012)], radius=0.0095 * s, mat=M['steel'], res=6, bevel_res=3))
        for y in (-0.2, 0.24):
            P.append(turned(M, 'rubber', [(0, 0), (0.015 * s, 0), (0.014 * s, 0.022), (0, 0.022)], (q * 0.21 * s, y * s, 0), segs=12))
    P.append(pipe(M, 'steel', [(-0.17 * s, 0, 0.417 * s), (0.17 * s, 0, 0.417 * s)], 0.008 * s))
    return P


def move(P, x, y, z=0.0, rz=0):
    return [at(p, (x, y, z), RZ(rz)) for p in P]


def book(M, x, y, z, w, d, t, m, rz=0):
    """a book lying flat: boards, a rounded spine, the block of pages"""
    P = [C.rbox('pg', (w - 0.008, d - 0.008, t - 0.006), (0.003, 0, t / 2), M['paper'], bev=0.0008, segs=1),
         C.rbox('b1', (w, d, 0.003), (0, 0, 0.0015), M[m], bev=0.001, segs=1), C.rbox('b2', (w, d, 0.003), (0, 0, t - 0.0015), M[m], bev=0.001, segs=1),
         C.rbox('sp', (0.004, d, t), (-w / 2 + 0.001, 0, t / 2), M[m], bev=0.0015, segs=2)]
    return move(P, x, y, z, rz)


def spines(M, x0, x1, y, z, hmax, seed, d=0.17):
    """a shelf of standing books, facing -Y: every one its own height, thickness and lean, with title bands"""
    r, P, x = R0(seed), [], x0
    cols = ['red', 'navy', 'green2', 'manila', 'teal', 'white', 'black', 'orange', 'blue', 'plum', 'yellow']
    while x < x1 - 0.05:
        if r.random() < 0.05:
            x += 0.07 + r.random() * 0.06
            continue
        t, h = r.uniform(0.016, 0.044), hmax * r.uniform(0.66, 0.95)
        m = r.choice(cols)
        o = C.rbox('bk', (t, d * r.uniform(0.85, 1), h), (0, 0, h / 2), M[m], bev=0.003, segs=1)
        lean = RY(r.uniform(4, 9)) if r.random() < 0.07 else RY(0)
        P.append(at(o, (x + t / 2, y, z), lean))
        if t > 0.024:
            P.append(at(C.rbox('bn', (t * 0.8, 0.001, h * 0.1), (0, -d / 2 - 0.0004, h * r.choice((0.7, 0.8, 0.3))), M['gold' if r.random() < 0.4 else 'paper'], bev=0.0002, segs=1), (x + t / 2, y, z), lean))
        x += t + 0.0015
    return P


# =============================================================================== classrooms
def b_desk():
    """a pupil's desk and chair (the pupil looks toward -Y): laminate top with a rubber edge and pencil groove, a book box, tube legs"""
    M, P = Lz(), []
    y0 = -0.36
    P.append(soft(M, 'rubber', (0.66, 0.5, 0.022), (0, y0, 0.735), 0.01, 0.06))
    P.append(soft(M, 'lam', (0.645, 0.485, 0.024), (0, y0, 0.7362), 0.009, 0.06))
    P.append(soft(M, 'black', (0.4, 0.014, 0.002), (0, y0 - 0.2, 0.7482), 0.0009, 0.03))
    for z, h in ((0.61, 0.006),):
        P.append(soft(M, 'grey', (0.54, 0.36, h), (0, y0 - 0.01, z), 0.002, 0.08))
    P.append(soft(M, 'grey', (0.54, 0.006, 0.12), (0, y0 - 0.19, 0.665), 0.002, 0.08))
    for s in (-1, 1):
        P.append(soft(M, 'grey', (0.006, 0.36, 0.12), (s * 0.27, y0 - 0.01, 0.665), 0.002, 0.08))
        P.append(tube('lg', [(s * 0.3, y0 - 0.24, 0.016), (s * 0.3, y0 + 0.2, 0.016), (s * 0.3, y0 + 0.23, 0.03), (s * 0.3, y0 + 0.05, 0.3), (s * 0.29, y0, 0.45), (s * 0.29, y0, 0.72)], radius=0.0145, mat=M['steel'], res=8, bevel_res=3))
        P.append(pipe(M, 'steel', [(s * 0.29, y0 - 0.19, 0.715), (s * 0.29, y0 + 0.19, 0.715)], 0.01))
    P.append(pipe(M, 'steel', [(-0.29, y0 - 0.02, 0.42), (0.29, y0 - 0.02, 0.42)], 0.011))
    P += book(M, -0.12, y0 - 0.02, 0.614, 0.19, 0.26, 0.03, 'navy', 4) + book(M, 0.13, y0 - 0.02, 0.614, 0.2, 0.27, 0.022, 'red', -6)
    P += book(M, -0.12, y0 + 0.02, 0.748, 0.2, 0.26, 0.012, 'teal', 7)
    P.append(sheet(M, 'paper', 0.2, 0.27, (0.12, y0 + 0.04, 0.7488), -5))
    P.append(at(turned(M, 'yellow', [(0, 0), (0.0036, 0.002), (0.0036, 0.16), (0, 0.175)], (0, 0, 0), RX(90), 6), (0.24, y0 + 0.12, 0.752), RZ(12)))
    P += move(shell_chair(M, 'royal'), 0, 0.17)
    return P, "pupil's desk and chair", {'origin': (0, 0, 0)}


def b_ktable():
    """the little ones' round table, six small chairs in six colours, crayons, a drawing at every place"""
    M, P = Lz(), []
    P.append(turned(M, 'lam', [(0, 0.545), (0.595, 0.545), (0.6, 0.55), (0.6, 0.565), (0.594, 0.571), (0, 0.572)], (0, 0, 0), segs=64))
    P.append(turned(M, 'sky', [(0.596, 0.543), (0.61, 0.547), (0.612, 0.558), (0.61, 0.569), (0.596, 0.573)], (0, 0, 0), segs=64))
    for k in range(4):
        a = TAU * (k + 0.5) / 4
        P.append(tube('lg', [(0.4 * math.cos(a), 0.4 * math.sin(a), 0.545), (0.41 * math.cos(a), 0.41 * math.sin(a), 0.3), (0.45 * math.cos(a), 0.45 * math.sin(a), 0.012)], radius=0.016, mat=M['steel'], res=4, bevel_res=3))
        P.append(turned(M, 'rubber', [(0, 0), (0.024, 0), (0.022, 0.02), (0, 0.022)], (0.45 * math.cos(a), 0.45 * math.sin(a), 0), segs=16))
    P.append(turned(M, 'steel', [(0.37, 0.52), (0.41, 0.52), (0.41, 0.545), (0.37, 0.545), (0.37, 0.52)], (0, 0, 0), segs=48))
    r = R0(4)
    for k in range(6):
        rz = 60 * k + 30
        P += [at(o, (0, 0, 0), RZ(rz) @ RZ(0)) for o in move(shell_chair(M, PRIM[k], 0.7), 0, 0.72)]
        a = math.radians(rz + 90)
        P.append(sheet(M, 'paper', 0.21, 0.28, (0.4 * math.cos(a), 0.4 * math.sin(a), 0.5728), rz + r.uniform(-8, 8)))
        c = (0.4 * math.cos(a), 0.4 * math.sin(a))      # a child's sun / house / flower in crayon
        e = 0.05
        P.append(tube('dr', [(c[0] + e * math.cos(t * TAU / 14), c[1] + e * math.sin(t * TAU / 14), 0.5745) for t in range(14)], radius=0.0022, mat=M[PRIM[(k + 1) % 6]], closed=True, res=1, bevel_res=1))
        for j in range(7):
            b = TAU * j / 7
            P.append(tube('ry', [(c[0] + 0.058 * math.cos(b), c[1] + 0.058 * math.sin(b), 0.5745), (c[0] + 0.078 * math.cos(b), c[1] + 0.078 * math.sin(b), 0.5745)], radius=0.002, mat=M[PRIM[(k + 3) % 6]], res=1, bevel_res=1))
    P.append(turned(M, 'red', [(0, 0), (0.05, 0), (0.058, 0.09), (0.054, 0.09), (0.047, 0.006), (0, 0.006)], (0, 0, 0.572), segs=28))
    for k in range(16):
        a, q = k * 2.4, 0.012 + 0.0022 * k
        P.append(at(turned(M, PRIM[k % 6], [(0, 0), (0.0048, 0), (0.0048, 0.085), (0.0018, 0.098), (0, 0.099)], (0, 0, 0), segs=10), (q * math.cos(a), q * math.sin(a), 0.58), RZ(math.degrees(a)) @ RY(12)))
    return P, "children's table with six chairs", {'origin': (0, 0, 0)}


def b_tdesk():
    """the teacher's desk (sits at +Y, looks at the class toward -Y): modesty panel, drawers, screen, marking, an apple, pens, globe"""
    M, P = Lz(), []
    P.append(soft(M, 'beech', (1.6, 0.76, 0.032), (0, 0, 0.744), 0.01, 0.08))
    P.append(soft(M, 'beech', (1.36, 0.02, 0.5), (0, -0.3, 0.47), 0.005, 0.1))
    for s in (-1, 1):
        P.append(soft(M, 'beech', (0.42, 0.66, 0.64), (s * 0.55, 0, 0.41), 0.008, 0.1))
        P.append(box(M, 'black', (0.4, 0.62, 0.09), (s * 0.55, 0, 0.045), 0.004, 1))
        for j, (z, h) in enumerate(((0.64, 0.14), (0.48, 0.15), (0.25, 0.27))):
            P.append(soft(M, 'beech', (0.39, 0.02, h - 0.012), (s * 0.55, 0.337, z), 0.005, 0.08))
            P.append(tube('h', [(s * 0.55 - 0.06, 0.345, z + 0.02), (s * 0.55 - 0.06, 0.372, z + 0.02), (s * 0.55 + 0.06, 0.372, z + 0.02), (s * 0.55 + 0.06, 0.345, z + 0.02)], radius=0.0055, mat=M['steel'], res=4, bevel_res=2))
    P += monitor(M, -0.42, -0.1, 0.76, 0.5, 200) + keyboard(M, -0.36, 0.17, 0.76, 190)
    for k in range(9):
        P.append(sheet(M, 'paper', 0.21, 0.297, (0.22 + 0.004 * (k % 3), 0.12, 0.7612 + k * 0.0014), k * 3 - 8))
    P += D.lines(M, 0, 0, 0, 0.01, 0) if False else []
    P += book(M, 0.28, -0.2, 0.76, 0.19, 0.25, 0.036, 'green2', 8) + book(M, 0.285, -0.2, 0.796, 0.17, 0.23, 0.028, 'red', -4) + book(M, 0.28, -0.195, 0.824, 0.16, 0.22, 0.022, 'navy', 12)
    P.append(turned(M, 'red', [(0, 0.012), (0.012, 0.004), (0.026, 0.004), (0.038, 0.022), (0.041, 0.042), (0.034, 0.062), (0.018, 0.07), (0.006, 0.064), (0, 0.06)], (0.28, -0.19, 0.846), segs=30))
    P.append(tube('st', [(0.28, -0.19, 0.906), (0.282, -0.19, 0.922), (0.288, -0.188, 0.934)], radius=0.0022, mat=M['oak'], res=3, bevel_res=1))
    P.append(at(soft(M, 'lime2', (0.03, 0.014, 0.002), (0.016, 0, 0), 0.0009, 0.006), (0.284, -0.19, 0.924), RY(-20)))
    P.append(turned(M, 'navy', [(0, 0), (0.038, 0), (0.04, 0.1), (0.036, 0.1), (0.034, 0.006), (0, 0.006)], (0.03, -0.24, 0.76), segs=28))
    for k in range(7):
        P.append(at(turned(M, ('yellow', 'red', 'blue', 'black')[k % 4], [(0, 0), (0.004, 0), (0.004, 0.15), (0, 0.165)], (0, 0, 0), segs=8), (0.03 + 0.012 * math.cos(k * 1.7), -0.24 + 0.012 * math.sin(k * 1.7), 0.768), RZ(k * 97) @ RY(8)))
    P += move(globe(M), 0.62, -0.16, 0.76)
    return P, "teacher's desk", {'origin': (0, 0, 0)}


def globe(M, r=0.12):
    """a globe on its tilted meridian: raised continents over the sea"""
    P = []
    P.append(turned(M, 'oak', [(0, 0), (0.09, 0), (0.095, 0.008), (0.088, 0.018), (0.03, 0.026), (0.016, 0.04), (0.014, 0.06), (0, 0.062)], (0, 0, 0), segs=36))
    cz = 0.06 + r + 0.02
    prof = [(r * math.sin(math.pi * k / 24), -r * math.cos(math.pi * k / 24)) for k in range(25)]
    P.append(turned(M, 'ocean', prof, (0, 0, cz), segs=48))
    T = math.radians(23)
    P.append(tube('mer', [((r + 0.012) * math.cos(a), 0, cz + (r + 0.012) * math.sin(a)) for a in [T - math.pi * 0.5 + math.pi * k / 24 - 0.0 for k in range(25)]], radius=0.0045, mat=M['gold'], res=3, bevel_res=2))
    rr = R0(9)
    for lon, lat, a, b, tw in ((-100, 45, 26, 20, 10), (-88, 18, 10, 10, 40), (-60, -15, 15, 24, -12), (20, 8, 21, 22, 0), (24, -20, 12, 15, 0), (15, 50, 18, 11, 10), (70, 52, 42, 19, 0), (78, 22, 10, 13, 0), (105, 28, 20, 13, -10), (134, -25, 17, 12, 0), (-42, 72, 13, 9, 0), (115, -2, 14, 5, 10)):
        n, rings = 26, []
        for q, lift in ((1.0, 1.001), (0.9, 1.009), (0.5, 1.012), (0.02, 1.013)):
            ring = []
            for j in range(n):
                t = TAU * j / n
                w = 1 + 0.17 * math.sin(3 * t + lon) + 0.12 * math.sin(5 * t + lat) + 0.05 * math.sin(9 * t)
                u, v = q * a * w * math.cos(t), q * b * w * math.sin(t)
                c, s = math.cos(math.radians(tw)), math.sin(math.radians(tw))
                la = math.radians(max(-88, min(88, lat + u * s + v * c)))
                lo = math.radians(lon + (u * c - v * s) / max(0.35, math.cos(math.radians(lat))))
                ring.append((r * lift * math.cos(la) * math.cos(lo), r * lift * math.cos(la) * math.sin(lo), cz + r * lift * math.sin(la)))
            rings.append(ring)
        P.append(loft('ld', rings, M['land'], cap_end=True))
    return P


def script(M, m, pts, y, r=0.0045, sm=True):
    """a stroke of chalk on a board"""
    r *= 1.7
    return tube('mk', [(x, y, z) for x, z in pts], radius=r, mat=M[m], res=5 if sm else 1, bevel_res=1, smooth_path=sm)


D.MAKE.update({'slate': lambda: C.pbr('school_slate', asset='Plaster001', tint=(0.035, 0.12, 0.085), mix=0.9, rough=0.8, normal=0.25),
    **{'ck_' + k: (lambda c=c, k=k: flat('chalk_' + k, c, 0.95)) for k, c in dict(w=(0.86, 0.87, 0.84), r=(0.9, 0.42, 0.42), b=(0.45, 0.68, 0.9), g=(0.5, 0.82, 0.48), y=(0.95, 0.8, 0.35), t=(0.7, 0.5, 0.33)).items()}})


class Chalk:
    """the board's inks, as chalk"""
    MAP = {'black': 'ck_w', 'red': 'ck_r', 'blue': 'ck_b', 'lime2': 'ck_g', 'orange': 'ck_y', 'oak': 'ck_t'}

    def __init__(self, M):
        self.M = M

    def __getitem__(self, k):
        return self.M[self.MAP.get(k, k)]


def b_white(kind='math'):
    """a green chalkboard in an oak frame, with its tray, chalk, eraser, the day's lesson on it, and a roll-down screen above. Back at y 0"""
    M, P = Lz(), []
    K = Chalk(M)
    W, Hh = 3.6, 1.2
    P.append(soft(M, 'slate', (W, 0.016, Hh), (0, -0.012, Hh / 2), 0.004, 0.2))
    for s in (-1, 1):
        P.append(soft(M, 'oak', (0.028, 0.03, Hh + 0.05), (s * (W / 2 + 0.008), -0.015, Hh / 2), 0.007, 0.1))
    P.append(soft(M, 'oak', (W + 0.04, 0.03, 0.028), (0, -0.015, Hh + 0.012), 0.007, 0.1))
    P.append(soft(M, 'oak', (W + 0.04, 0.09, 0.014), (0, -0.05, -0.012), 0.005, 0.1))
    P.append(soft(M, 'oak', (W + 0.04, 0.008, 0.022), (0, -0.092, -0.004), 0.003, 0.1))
    for k, m in enumerate(('ck_w', 'ck_r', 'ck_b', 'ck_y')):
        P.append(at(turned(M, m, [(0, 0), (0.007, 0), (0.008, 0.002), (0.008, 0.07 + 0.012 * k), (0.005, 0.074 + 0.012 * k), (0, 0.075 + 0.012 * k)], (0, 0, 0), RY(90), 14), (0.35 + k * 0.17, -0.052, 0.004), RZ(k * 5 - 8)))
    P.append(soft(M, 'navy', (0.14, 0.05, 0.03), (-0.25, -0.05, 0.012), 0.006, 0.02))
    y = -0.0215
    if kind == 'math':
        for t, x, z, h in (('TODAY: QUADRATICS', -0.98, 1.06, 0.095), ('y = ax² + bx + c', -0.95, 0.84, 0.12), ('b² - 4ac > 0', -1.05, 0.6, 0.1), ('HOMEWORK  p. 142  #1-15', -0.86, 0.12, 0.075)):
            P.append(letters(t, h, K['blue' if 'TODAY' in t else 'black' if 'HOME' not in t else 'red'], (x, y, z), depth=0.0015, bevel=0.0004))
        P.append(script(K, 'black', [(0.35, 0.3), (1.65, 0.3)], y))
        P.append(script(K, 'black', [(0.95, 0.12), (0.95, 1.08)], y))
        P.append(script(K, 'red', [(0.95 + u, 0.2 + 1.9 * u * u) for u in [-0.62 + 1.24 * k / 16 for k in range(17)]], y, 0.006))
        for u in (-0.23, 0.23):
            P.append(turned(K, 'blue', [(0, 0), (0.016, 0), (0, 0.002)], (0.95 + u, y, 0.3), RX(90), 18))
    elif kind == 'kids':
        for t, x, z, h, m in (('Good Morning!', -0.85, 1.0, 0.15, 'red'), ('1 + 2 = 3', -1.0, 0.72, 0.13, 'blue'), ('4 + 4 = 8', -1.0, 0.5, 0.13, 'lime2'), ('cat  hat  bat', -0.95, 0.22, 0.13, 'black')):
            P.append(letters(t, h, K[m], (x, y, z), depth=0.0015, bevel=0.0004))
        c = (0.55, 0.62)                                  # a house, a tree, the sun
        P.append(script(K, 'red', [(c[0] - 0.22, 0.2), (c[0] - 0.22, 0.55), (c[0], 0.8), (c[0] + 0.22, 0.55), (c[0] + 0.22, 0.2), (c[0] - 0.22, 0.2)], y, 0.006, False))
        P.append(script(K, 'black', [(c[0] - 0.05, 0.2), (c[0] - 0.05, 0.4), (c[0] + 0.05, 0.4), (c[0] + 0.05, 0.2)], y, 0.0045, False))
        P.append(script(K, 'lime2', [(1.25 + (0.17 + 0.025 * math.sin(7 * t)) * math.cos(t), 0.66 + (0.17 + 0.025 * math.sin(7 * t)) * math.sin(t)) for t in [TAU * k / 40 for k in range(41)]], y, 0.006))
        for s in (-1, 1):
            P.append(script(K, 'oak', [(1.25 + s * 0.03, 0.5), (1.25 + s * 0.035, 0.2)], y, 0.006))
        P.append(script(K, 'orange', [(1.55 + 0.09 * math.cos(t), 1.02 + 0.09 * math.sin(t)) for t in [TAU * k / 20 for k in range(21)]], y, 0.006))
        for k in range(8):
            a = TAU * k / 8
            P.append(script(K, 'orange', [(1.55 + 0.115 * math.cos(a), 1.02 + 0.115 * math.sin(a)), (1.55 + 0.16 * math.cos(a), 1.02 + 0.16 * math.sin(a))], y, 0.005))
    else:
        for t, x, z, h, m in (('CELL RESPIRATION', -0.95, 1.05, 0.1, 'lime2'), ('C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O + ATP', -0.42, 0.82, 0.095, 'black'), ('LAB REPORT DUE FRIDAY', -0.95, 0.14, 0.08, 'red')):
            P.append(letters(t, h, K[m], (x, y, z), depth=0.0015, bevel=0.0004))
        for q, m in ((1, 'blue'), (0.86, 'blue')):
            P.append(script(K, m, [(1.1 + 0.42 * q * math.cos(t), 0.42 + 0.22 * q * math.sin(t)) for t in [TAU * k / 40 for k in range(41)]], y, 0.005))
        P.append(script(K, 'red', [(0.8 + 0.6 * k / 30, 0.42 + 0.12 * math.sin(k * 1.35)) for k in range(31)], y, 0.005))
    P.append(turned(M, 'white', [(0, -1.3), (0.045, -1.3), (0.05, -1.29), (0.05, 1.29), (0.045, 1.3), (0, 1.3)], (0, -0.07, Hh + 0.16), RY(90), 28))
    P.append(tube('cd', [(0, -0.11, Hh + 0.13), (0, -0.115, Hh + 0.0), (0, -0.115, Hh - 0.06)], radius=0.002, mat=M['white'], res=3, bevel_res=1))
    P.append(turned(M, 'black', [(0, 0), (0.008, 0.003), (0.008, 0.02), (0, 0.024)], (0, -0.115, Hh - 0.084), segs=12))
    return P, 'chalkboard', {'origin': (0, 0, 0)}


def b_abc():
    """the alphabet strip that runs over a primary classroom's board"""
    M, P = Lz(), []
    soft = lambda M, m, size, loc, r=0.004, step=0: box(M, m, size, loc, min(r, min(size) * 0.45), 1 if max(size) < 0.1 else 2)
    w = 0.142
    for k in range(26):
        x = (k - 12.5) * w
        P.append(soft(M, 'white', (w - 0.006, 0.006, 0.22), (x, -0.004, 0.11), 0.002, 0.05))
        P.append(soft(M, PRIM[k % 6], (w - 0.006, 0.003, 0.03), (x, -0.0082, 0.2), 0.001, 0.05))
        P.append(letters(chr(65 + k) + chr(97 + k), 0.1, M['black'], (x, -0.0078, 0.1), depth=0.0012, bevel=0.0))
    return P, 'alphabet strip', {'origin': (0, 0, 0)}


def b_bulletin():
    """a corridor bulletin board: cork, a scalloped paper border, children's paintings, stars, a heading"""
    M, P = Lz(), []
    soft = lambda M, m, size, loc, r=0.004, step=0: box(M, m, size, loc, min(r, min(size) * 0.45), 1 if max(size) < 0.1 else 2)
    W, Hh = 2.4, 1.2
    P.append(soft(M, 'cork', (W, 0.02, Hh), (0, -0.01, Hh / 2), 0.005, 0.1))
    for x, z, w, h in ((0, 0.015, W + 0.06, 0.045), (0, Hh - 0.015, W + 0.06, 0.045), (-W / 2, Hh / 2, 0.045, Hh + 0.02), (W / 2, Hh / 2, 0.045, Hh + 0.02)):
        P.append(soft(M, 'beech', (w, 0.035, h), (x, -0.0175, z), 0.007, 0.1))
    for k in range(27):
        x = -W / 2 + 0.07 + k * (W - 0.14) / 26
        for z in (0.07, Hh - 0.07):
            P.append(turned(M, 'sky' if k % 2 else 'yellow', [(0, 0), (0.044, 0), (0.044, 0.0014), (0, 0.0016)], (x, -0.0205, z), RX(90), 20))
    P.append(letters('OUR AMAZING WORK', 0.13, M['red'], (0, -0.022, 1.0), depth=0.004, bevel=0.0008, spacing=1.08))
    r = R0(11)
    for k in range(10):
        x, z = -0.96 + (k % 5) * 0.48, 0.7 - (k // 5) * 0.4
        w, h, tilt = 0.36, 0.28, r.uniform(-4, 4)
        T = [soft(M, PRIM[k % 6], (w + 0.03, 0.0015, h + 0.03), (0, 0, 0), 0.0006, 0.06), soft(M, 'paper', (w, 0.0015, h), (0, -0.0016, 0), 0.0006, 0.06),
             soft(M, 'lime2', (w * 0.94, 0.001, 0.05), (0, -0.0028, -h / 2 + 0.034), 0.0004, 0.03)]
        a = PRIM[(k + 2) % 6]
        if k % 3 == 0:
            T += [tube('f', [(0, -0.0035, -h / 2 + 0.05), (0.006, -0.0035, 0)], radius=0.003, mat=M['lime2'], res=2, bevel_res=1)]
            T += [turned(M, a, [(0, 0), (0.024, 0), (0, 0.002)], (0.034 * math.cos(j * TAU / 6), -0.0035, 0.03 + 0.034 * math.sin(j * TAU / 6)), RX(90), 14) for j in range(6)]
            T += [turned(M, 'yellow', [(0, 0), (0.02, 0), (0, 0.003)], (0, -0.005, 0.03), RX(90), 14)]
        elif k % 3 == 1:
            T += [tube('h', [(-0.06, -0.0035, -0.08), (-0.06, -0.0035, 0.0), (0, -0.0035, 0.06), (0.06, -0.0035, 0.0), (0.06, -0.0035, -0.08)], radius=0.004, mat=M[a], res=1, bevel_res=1, smooth_path=False), turned(M, 'yellow', [(0, 0), (0.028, 0), (0, 0.002)], (0.12, -0.0035, 0.08), RX(90), 18)]
        else:
            for sx in (-0.07, 0.03, 0.11):
                T += [turned(M, 'skin', [(0, 0), (0.018, 0), (0, 0.002)], (sx, -0.0035, 0.03), RX(90), 14), tube('b', [(sx, -0.0035, 0.01), (sx, -0.0035, -0.04), (sx - 0.018, -0.0035, -0.08)], radius=0.003, mat=M[a], res=1, bevel_res=1),
                      tube('b', [(sx, -0.0035, -0.04), (sx + 0.018, -0.0035, -0.08)], radius=0.003, mat=M[a], res=1, bevel_res=1), tube('b', [(sx - 0.028, -0.0035, 0.004), (sx, -0.0035, -0.01), (sx + 0.028, -0.0035, 0.004)], radius=0.003, mat=M[a], res=1, bevel_res=1)]
        P += [at(o, (x, -0.0225, z), RY(tilt)) for o in T]
        P.append(turned(M, 'red', [(0, 0), (0.006, 0), (0.005, 0.006), (0, 0.009)], (x, -0.026, z + h / 2 - 0.01), RX(90), 10))
    return P, 'corridor bulletin board', {'origin': (0, 0, 0)}


def b_cubby():
    """the coat cubbies: six bays with a shelf over, hooks, hanging jackets and backpacks, shoes below, name cards"""
    M, P = Lz(), []
    n, w = 6, 0.32
    W, Hh, dd = n * w + 0.02, 1.35, 0.36
    P.append(soft(M, 'beech', (W, 0.012, Hh), (0, dd / 2 - 0.006, Hh / 2), 0.003, 0.1))
    for k in range(n + 1):
        P.append(soft(M, 'beech', (0.018, dd, Hh), (-W / 2 + 0.009 + k * (W - 0.018) / n, 0, Hh / 2), 0.004, 0.1))
    for z in (0.03, 0.3, 1.02, Hh - 0.009):
        P.append(soft(M, 'beech', (W, dd, 0.018), (0, 0, z), 0.004, 0.1))
    r = R0(3)
    for k in range(n):
        x = -W / 2 + 0.01 + (k + 0.5) * w
        P.append(soft(M, PRIM[k], (0.18, 0.003, 0.05), (x, -dd / 2 - 0.001, Hh - 0.05), 0.001, 0.03))
        P.append(letters(('MIA', 'NOAH', 'ZOE', 'LIAM', 'AVA', 'ELI')[k], 0.036, M['white'], (x, -dd / 2 - 0.0028, Hh - 0.05), depth=0.001, bevel=0.0002))
        P.append(tube('hk', [(x, 0.17, 0.93), (x, 0.13, 0.925), (x, 0.11, 0.935), (x, 0.108, 0.955)], radius=0.005, mat=M['steel'], res=4, bevel_res=2))
        m = PRIM[(k + 2) % 6]                             # a backpack: body, pocket, zips, straps, top loop
        T = [soft(M, m, (0.24, 0.14, 0.34), (0, 0, 0.17), 0.055, 0.06), soft(M, ('navy', 'black', 'blue')[k % 3], (0.18, 0.05, 0.16), (0, -0.075, 0.1), 0.022, 0.05),
             tube('zp', [(-0.085, -0.082, 0.16), (-0.06, -0.09, 0.182), (0.06, -0.09, 0.182), (0.085, -0.082, 0.16)], radius=0.0028, mat=M['steel'], res=4, bevel_res=1),
             tube('zq', [(-0.115, -0.03, 0.2), (-0.1, -0.045, 0.3), (0, -0.05, 0.335), (0.1, -0.045, 0.3), (0.115, -0.03, 0.2)], radius=0.003, mat=M['black'], res=6, bevel_res=1),
             tube('lp', [(-0.03, 0.03, 0.33), (-0.02, 0.03, 0.375), (0.02, 0.03, 0.375), (0.03, 0.03, 0.33)], radius=0.006, mat=M['black'], res=5, bevel_res=2)]
        P += [at(o, (x, 0.03, 0.56 + r.uniform(-0.01, 0.01)), RY(r.uniform(-4, 4))) for o in T]
        for s in (-1, 1):                                # little shoes
            T = [soft(M, PRIM[(k + 4) % 6], (0.062, 0.17, 0.05), (0, 0, 0.034), 0.022, 0.035), soft(M, 'white', (0.066, 0.175, 0.014), (0, 0, 0.008), 0.006, 0.02), soft(M, 'white', (0.03, 0.05, 0.006), (0, -0.02, 0.06), 0.002, 0.01)]
            P += [at(o, (x + s * 0.045, 0.0, 0.039), RZ(r.uniform(-8, 8))) for o in T]
        if k % 2:
            P.append(soft(M, PRIM[(k + 1) % 6], (0.22, 0.12, 0.17), (x, 0.0, 1.115), 0.03, 0.03))
            P.append(tube('lh', [(x - 0.05, 0, 1.19), (x - 0.045, 0, 1.225), (x + 0.045, 0, 1.225), (x + 0.05, 0, 1.19)], radius=0.006, mat=M['black'], res=5, bevel_res=2))
        else:
            for j in range(3):
                P += book(M, x, 0.0, 1.03 + j * 0.024, 0.2, 0.26, 0.024, PRIM[(k + j) % 6], r.uniform(-6, 6))
    return P, 'coat cubbies with backpacks', {'origin': (0, 0, 0)}


def b_easel():
    """a double painting easel with a picture clipped on, a tray of paint pots and brushes"""
    M, P = Lz(), []
    for q in (-1, 1):
        for s in (-1, 1):
            P.append(at(soft(M, 'beech', (0.035, 0.02, 1.2), (0, 0, 0.6), 0.004, 0.1), (s * 0.31, q * 0.29, 0), RX(q * 13)))
        P.append(at(soft(M, 'marker', (0.6, 0.01, 0.6), (0, 0, 0.82), 0.003, 0.1), (0, q * 0.302, 0), RX(q * 13)))
        P.append(soft(M, 'beech', (0.66, 0.11, 0.02), (0, q * 0.22, 0.5), 0.005, 0.06))
        P.append(soft(M, 'beech', (0.66, 0.014, 0.06), (0, q * 0.275, 0.515), 0.004, 0.06))
        for k in range(5):
            x = -0.22 + k * 0.11
            P.append(turned(M, 'white', [(0, 0), (0.034, 0), (0.036, 0.08), (0.032, 0.08), (0.031, 0.05), (0, 0.05)], (x, q * 0.215, 0.51), segs=22))
            P.append(turned(M, PRIM[k], [(0, 0.052), (0.031, 0.052), (0.031, 0.056), (0, 0.058)], (x, q * 0.215, 0.51), segs=22))
            P.append(at(turned(M, PRIM[(k + 1) % 6], [(0, 0), (0.0035, 0), (0.005, 0.1), (0.004, 0.14), (0.007, 0.15), (0.001, 0.18), (0, 0.18)], (0, 0, 0), segs=8), (x + 0.01, q * 0.215, 0.53), RY(12) @ RX(k * 4)))
        T = [soft(M, 'paper', (0.46, 0.002, 0.5), (0, -0.0075 * -q, 0.83), 0.0008, 0.08)]
        yy = q * 0.0095
        for k, m in enumerate(('red', 'orange', 'yellow', 'lime2', 'sky', 'blue')):     # a rainbow over grass
            rr = 0.19 - k * 0.018
            T.append(tube('rb', [(rr * math.cos(t), yy, 0.72 + rr * math.sin(t) * 1.15) for t in [math.pi * j / 18 for j in range(19)]], radius=0.0088, mat=M[m], res=2, bevel_res=1))
        T.append(soft(M, 'lime2', (0.44, 0.003, 0.09), (0, yy, 0.665), 0.001, 0.05))
        for s in (-1, 1):
            T.append(soft(M, 'steel', (0.03, 0.018, 0.04), (s * 0.15, yy, 1.08), 0.004, 0.02))
        P += [at(o, (0, q * 0.302, 0), RX(q * 13)) for o in T]
    P.append(turned(M, 'steel', [(0, -0.33), (0.008, -0.33), (0.008, 0.33), (0, 0.33)], (0, 0, 1.16), RY(90), 14))
    return P, 'painting easel', {'origin': (0, 0, 0)}


def b_srug():
    """the story rug: a deep round rug of colour rings with the numbers 1 to 12, bound at the edge"""
    M, P = Lz(), []
    M['rugA'] = pbr('sc_rug_sky', asset='Fabric026', tint=(0.16, 0.36, 0.60), mix=0.9, rough=1.0, normal=1.2, size=512)
    M['rugB'] = pbr('sc_rug_cream', asset='Fabric026', tint=(0.80, 0.72, 0.52), mix=0.9, rough=1.0, normal=1.2, size=512)
    M['rugC'] = pbr('sc_rug_red', asset='Fabric026', tint=(0.62, 0.12, 0.09), mix=0.9, rough=1.0, normal=1.2, size=512)
    M['rugD'] = pbr('sc_rug_green', asset='Fabric026', tint=(0.16, 0.40, 0.20), mix=0.9, rough=1.0, normal=1.2, size=512)
    e = [(0, 'rugC'), (0.42, 'rugB'), (0.62, 'rugD'), (0.92, 'rugB'), (1.42, 'rugA'), (1.62, 'rugC'), (1.7, None)]
    for (a, m), (b, _) in zip(e, e[1:]):
        P.append(turned(M, m, [(a, 0.002), (a, 0.012), (a + 0.01, 0.014), (b - 0.01, 0.014), (b, 0.012), (b, 0.002)], (0, 0, 0), segs=80))
    for k in range(12):
        t = TAU * k / 12
        o = letters(str(k + 1), 0.26, M[PRIM[k % 6]], (0, 0, 0), depth=0.003, bevel=0.0008)
        P.append(at(o, (1.17 * math.sin(t), -1.17 * math.cos(t), 0.0155), RZ(math.degrees(t)) @ RX(-90)))
    return P, 'story rug', {'origin': (0, 0, 0)}


# =============================================================================== corridors, office
def b_lockers():
    """a bank of six two-tier steel lockers: pressed doors with louvres, recessed latches, number plates, a sloping top, a padlock here and there"""
    M, P = Lz(), []
    soft = lambda M, m, size, loc, r=0.004, step=0: box(M, m, size, loc, min(r, min(size) * 0.45), 1 if max(size) < 0.2 else 2)
    n, w, Hh, dd = 6, 0.305, 1.8, 0.38
    W = n * w
    P.append(soft(M, 'black', (W - 0.02, dd - 0.04, 0.1), (0, 0.01, 0.05), 0.004, 0.2))
    P.append(soft(M, 'royal_d', (W, dd - 0.02, Hh), (0, 0.01, 0.1 + Hh / 2), 0.004, 0.2))
    P.append(at(soft(M, 'royal_d', (W, dd + 0.02, 0.02), (0, 0, 0), 0.004, 0.2), (0, 0, 0.1 + Hh + 0.045), RX(14)))
    for s in (-1, 1):
        pr = [(-dd / 2, 0.1 + Hh), (dd / 2, 0.1 + Hh), (dd / 2, 0.1 + Hh + 0.09)]
        P.append(loft('tri', [[(s * (W / 2 - 0.012), y, z) for y, z in pr], [(s * W / 2, y, z) for y, z in pr]], M['royal_d'], cap_start=True, cap_end=True, smooth=False))
    r = R0(6)
    for k in range(n):
        for t in range(2):
            x, z = -W / 2 + (k + 0.5) * w, 0.1 + Hh / 4 + t * Hh / 2
            h, y = Hh / 2 - 0.012, -dd / 2 - 0.002
            P.append(soft(M, 'royal', (w - 0.012, 0.016, h), (x, y, z), 0.005, 0.08))
            for j in range(4):
                for zz in (z + h / 2 - 0.1 - j * 0.026, z - h / 2 + 0.075 + j * 0.026):
                    P.append(at(soft(M, 'royal', (0.15, 0.012, 0.012), (0, 0, 0), 0.004, 0.03), (x, y - 0.0095, zz), RX(32)))
                    P.append(box(M, 'black', (0.146, 0.002, 0.007), (x, y - 0.0083, zz - 0.009), 0.0004, 1))
            P.append(soft(M, 'black', (0.052, 0.004, 0.12), (x + w / 2 - 0.05, y - 0.0085, z), 0.0015, 0.03))
            P.append(soft(M, 'steel', (0.02, 0.018, 0.085), (x + w / 2 - 0.05, y - 0.014, z), 0.006, 0.02))
            P.append(soft(M, 'steel', (0.056, 0.003, 0.024), (x, y - 0.009, z + h / 2 - 0.045 - 0.12), 0.001, 0.02))
            P.append(letters(str(101 + k * 2 + t), 0.018, M['black'], (x, y - 0.0108, z + h / 2 - 0.045 - 0.12), depth=0.0006, bevel=0.0001))
            for q in (-1, 1):
                P.append(turned(M, 'steel', [(0, -0.03), (0.005, -0.03), (0.005, 0.03), (0, 0.03)], (x - w / 2 + 0.008, y - 0.008, z + q * h * 0.36), segs=6))
            if r.random() < 0.6:
                c = (x + w / 2 - 0.05, y - 0.03, z - 0.075)
                P.append(turned(M, 'steel', [(0, 0), (0.021, 0), (0.023, 0.004), (0.023, 0.013), (0.02, 0.016), (0, 0.016)], (c[0], c[1] + 0.008, c[2]), RX(90), 14))
                P.append(turned(M, 'black', [(0, 0), (0.014, 0), (0.012, 0.006), (0, 0.006)], (c[0], c[1] - 0.008, c[2]), RX(90), 12))
                P.append(tube('sh', [(c[0] - 0.013, c[1], c[2] + 0.015), (c[0] - 0.013, c[1], c[2] + 0.036), (c[0], c[1], c[2] + 0.048), (c[0] + 0.013, c[1], c[2] + 0.036), (c[0] + 0.013, c[1], c[2] + 0.015)], radius=0.0032, mat=M['steel'], res=3, bevel_res=1))
    return P, 'student lockers', {'origin': (0, 0, 0)}


def b_counter(word='MAIN OFFICE'):
    """the school office / library counter: beech panels in a reveal, a solid top, a low end, a screen, trays, a bell"""
    M, P = Lz(), []
    W = 3.4
    P.append(box(M, 'black', (W - 0.08, 0.5, 0.09), (0, 0.06, 0.045), 0.004, 1))
    for k in range(6):
        P.append(soft(M, 'beech', (W / 6 - 0.012, 0.03, 0.9), (-W / 2 + (k + 0.5) * W / 6, -0.28, 0.55), 0.006, 0.1))
    P.append(soft(M, 'royal', (W - 0.02, 0.012, 0.92), (0, -0.262, 0.55), 0.003, 0.2))
    P.append(soft(M, 'counter', (W + 0.06, 0.42, 0.036), (0, -0.2, 1.05), 0.013, 0.08))
    P.append(soft(M, 'beech', (W, 0.6, 0.028), (0, 0.08, 0.74), 0.008, 0.1))
    for x in (-W / 2 + 0.014, 0, W / 2 - 0.014):
        P.append(soft(M, 'beech', (0.028, 0.62, 0.98), (x, 0.05, 0.55), 0.005, 0.1))
    P.append(letters(word, 0.17, M['royal'], (0, -0.297, 0.62), depth=0.014, bevel=0.003, spacing=1.16))
    P += monitor(M, -0.95, 0.03, 0.754, 0.5, 180) + keyboard(M, -0.95, 0.25, 0.754, 180) + phone(M, -0.3, 0.2, 0.754, 175)
    for j in range(3):                                    # a stack of in-trays
        z = 0.76 + j * 0.075
        P.append(soft(M, 'black', (0.27, 0.33, 0.006), (0.9, 0.12, z), 0.002, 0.08))
        for s in (-1, 1):
            P.append(soft(M, 'black', (0.005, 0.33, 0.05), (0.9 + s * 0.135, 0.12, z + 0.025), 0.002, 0.08))
        P += [sheet(M, 'paper', 0.21, 0.297, (0.9 + 0.002 * i, 0.12, z + 0.004 + i * 0.0013), i * 2 - 3) for i in range(5)]
    P.append(turned(M, 'gold', [(0, 0.05), (0.012, 0.05), (0.014, 0.044), (0.034, 0.036), (0.044, 0.016), (0.045, 0.008), (0.05, 0.004), (0.05, 0), (0, 0)], (0.45, -0.22, 1.068), segs=32))
    P += book(M, 1.25, -0.2, 1.068, 0.22, 0.29, 0.02, 'navy', 5)
    P.append(sheet(M, 'paper', 0.21, 0.28, (-0.4, -0.22, 1.0686), 4))
    P.append(turned(M, 'white', [(0, 0), (0.05, 0), (0.06, 0.09), (0.055, 0.1), (0.05, 0.09), (0, 0.085)], (-1.45, -0.2, 1.068), segs=28))
    r = R0(8)                                            # tulips in a pot
    for k in range(9):
        a, q = k * 2.4, 0.012 + 0.004 * k
        x, y = -1.45 + q * math.cos(a), -0.2 + q * math.sin(a)
        X, Y, Z = x + 0.05 * math.cos(a), y + 0.05 * math.sin(a), 1.068 + r.uniform(0.24, 0.33)
        P.append(tube('sm', [(x, y, 1.15), ((x + X) / 2, (y + Y) / 2, 1.24), (X, Y, Z)], radius=0.0028, mat=M['lime2'], res=5, bevel_res=1))
        P.append(turned(M, ('red', 'yellow', 'pink')[k % 3], [(0, 0), (0.012, 0.004), (0.018, 0.018), (0.016, 0.034), (0.011, 0.044), (0.008, 0.036), (0, 0.02)], (X, Y, Z), segs=14))
    return P, word.lower() + ' counter', {'origin': (0, 0, 0)}


def cup(M, m, s, base='black'):
    """a trophy cup on a stepped plinth, two handles"""
    P = [soft(M, base, (0.11 * s, 0.11 * s, 0.05 * s), (0, 0, 0.025 * s), 0.006 * s, 0.03), soft(M, 'gold', (0.07 * s, 0.002, 0.022 * s), (0, -0.056 * s, 0.026 * s), 0.0008, 0.02),
         turned(M, m, [(a * s, b * s) for a, b in [(0, 0.05), (0.04, 0.05), (0.042, 0.058), (0.015, 0.075), (0.01, 0.1), (0.017, 0.112), (0.01, 0.124), (0.022, 0.14), (0.046, 0.175), (0.058, 0.23), (0.064, 0.27), (0.068, 0.275), (0.062, 0.277), (0.054, 0.23), (0.03, 0.17), (0, 0.16)]], (0, 0, 0), segs=34)]
    for q in (-1, 1):
        P.append(tube('hd', [(q * 0.057 * s, 0, 0.255 * s), (q * 0.095 * s, 0, 0.262 * s), (q * 0.104 * s, 0, 0.225 * s), (q * 0.078 * s, 0, 0.188 * s), (q * 0.046 * s, 0, 0.178 * s)], radius=0.0045 * s, mat=M[m], res=8, bevel_res=2))
    return P


def b_trophy():
    """the trophy case: oak plinth and cornice, a mirrored back, glass doors on hinges, lit shelves of cups, a game ball, a signed jersey photo"""
    M, P = Lz(), []
    W, Hh, dd = 2.4, 2.1, 0.45
    P.append(soft(M, 'oak', (W, dd, 0.42), (0, 0, 0.21), 0.008, 0.2))
    for k in range(4):
        P.append(C.rbox('pn', (W / 4 - 0.12, 0.02, 0.26), (-W / 2 + (k + 0.5) * W / 4, -dd / 2 - 0.004, 0.22), M['oak'], bev=0.009, segs=2))
    P.append(soft(M, 'oak', (W + 0.06, dd + 0.05, 0.03), (0, -0.01, 0.435), 0.01, 0.2))
    P.append(soft(M, 'oak', (W + 0.02, dd + 0.02, 0.17), (0, 0, Hh - 0.085), 0.01, 0.2))
    P.append(soft(M, 'oak', (W + 0.1, dd + 0.07, 0.035), (0, -0.015, Hh), 0.012, 0.2))
    P.append(box(M, 'navy', (W - 0.04, 0.012, Hh - 0.62), (0, dd / 2 - 0.01, 0.45 + (Hh - 0.62) / 2), 0.002, 1))
    for s in (-1, 1):
        P.append(soft(M, 'oak', (0.04, dd, Hh - 0.6), (s * (W / 2 - 0.02), 0, 0.45 + (Hh - 0.6) / 2), 0.005, 0.2))
    P.append(box(M, 'lit', (W - 0.12, 0.03, 0.012), (0, -0.12, Hh - 0.177), 0.003, 1))
    for z in (0.95, 1.42):
        P.append(box(M, 'glass', (W - 0.09, dd - 0.07, 0.01), (0, 0.01, z), 0.002, 1))
    for s in (-1, 1):
        P.append(box(M, 'glass', (W / 2 - 0.03, 0.006, Hh - 0.64), (s * (W / 4 - 0.005), -dd / 2 + 0.01, 0.45 + (Hh - 0.62) / 2), 0.001, 1))
        P.append(tube('h', [(s * 0.05, -dd / 2 + 0.006, 1.1), (s * 0.05, -dd / 2 - 0.022, 1.1), (s * 0.05, -dd / 2 - 0.022, 1.3), (s * 0.05, -dd / 2 + 0.006, 1.3)], radius=0.006, mat=M['steel'], res=4, bevel_res=2))
    P.append(letters('HOME OF THE EMPERORS', 0.095, M['gold'], (0, -dd / 2 - 0.018, Hh - 0.09), depth=0.006, bevel=0.0015, spacing=1.14))
    r = R0(2)
    for z in (0.452, 0.956, 1.426):
        for k in range(6):
            x = -W / 2 + 0.26 + k * (W - 0.52) / 5
            if z == 0.956 and k in (2, 3):
                continue
            P += move(cup(M, 'gold' if r.random() < 0.65 else 'steel', r.uniform(0.95, 1.4)), x, 0.03 + r.uniform(-0.03, 0.04), z, r.uniform(-12, 12))
    P += move(ball(M), 0, 0.02, 0.956 + 0.135)
    P.append(turned(M, 'black', [(0.05, 0), (0.07, 0), (0.06, 0.02), (0.05, 0.02), (0.05, 0)], (0, 0.02, 0.956), segs=30))
    return P, 'trophy case', {'origin': (0, 0, 0)}


def ball(M, r=0.12):
    """a basketball with its seams"""
    P = [turned(M, 'orange', [(r * math.sin(math.pi * k / 26), -r * math.cos(math.pi * k / 26)) for k in range(27)], (0, 0, 0), segs=44)]
    q = r * 1.001
    c = [[(q * math.cos(t), q * math.sin(t), 0) for t in [TAU * k / 48 for k in range(48)]], [(0, q * math.cos(t), q * math.sin(t)) for t in [TAU * k / 48 for k in range(48)]]]
    for s in (-1, 1):
        c.append([(s * q * math.sqrt(max(0, 1 - (0.80 * math.cos(t)) ** 2 - (0.80 * math.sin(t)) ** 2 * 0.8)), q * 0.80 * math.cos(t), q * 0.8944 * 0.80 * math.sin(t) * 1.118) for t in [TAU * k / 48 for k in range(48)]])
    for pts in c:
        n = [(x / math.sqrt(x * x + y * y + z * z) * q, y / math.sqrt(x * x + y * y + z * z) * q, z / math.sqrt(x * x + y * y + z * z) * q) for x, y, z in pts]
        P.append(tube('sm', n, radius=0.0021, mat=M['black'], closed=True, res=1, bevel_res=1))
    return P


def b_fountain():
    """a pair of stainless drinking fountains, one lower, with a bottle filler on the back panel"""
    M, P = Lz(), []
    P.append(soft(M, 'steel', (1.0, 0.02, 1.5), (0, -0.01, 0.85), 0.006, 0.1))
    for x, z in ((-0.25, 0.68), (0.25, 0.86)):
        rg = []
        for hh, a, b, dy in ((-0.24, 0.17, 0.12, -0.13), (-0.2, 0.2, 0.17, -0.17), (-0.03, 0.215, 0.2, -0.2), (0, 0.215, 0.2, -0.2), (0.004, 0.2, 0.185, -0.2), (-0.02, 0.18, 0.165, -0.2), (-0.05, 0.05, 0.05, -0.2)):
            rg.append([(x + a * math.copysign(abs(math.cos(t)) ** 0.5, math.cos(t)), dy + b * math.copysign(abs(math.sin(t)) ** 0.5, math.sin(t)), z + hh) for t in [TAU * k / 44 for k in range(44)]])
        P.append(loft('bw', rg, M['steel'], cap_start=True, cap_end=True))
        P.append(turned(M, 'black', [(0, 0), (0.026, 0), (0.026, 0.003), (0, 0.003)], (x, -0.2, z - 0.05), segs=20))
        P.append(tube('sp', [(x - 0.13, -0.1, z), (x - 0.13, -0.1, z + 0.05), (x - 0.11, -0.12, z + 0.075), (x - 0.08, -0.14, z + 0.07)], radius=0.01, mat=M['steel'], res=6, bevel_res=3))
        P.append(soft(M, 'steel', (0.12, 0.016, 0.04), (x, -0.402, z - 0.06), 0.006, 0.02))
    P.append(soft(M, 'black', (0.24, 0.03, 0.36), (0.25, -0.022, 1.28), 0.012, 0.04))
    P.append(soft(M, 'steel', (0.05, 0.05, 0.03), (0.25, -0.05, 1.42), 0.01, 0.02))
    P.append(soft(M, 'led', (0.06, 0.003, 0.014), (0.25, -0.039, 1.36), 0.001, 0.02))
    return P, 'drinking fountains', {'origin': (0, 0, 0)}


# =============================================================================== library
def b_libshelf():
    """a double-sided library stack: beech ends with a label holder, three shelves a side full of books, a face-out display on top"""
    M, P = Lz(), []
    W, Hh, dd = 1.8, 1.45, 0.56
    for s in (-1, 1):
        P.append(soft(M, 'beech', (0.03, dd, Hh), (s * (W / 2 - 0.015), 0, Hh / 2), 0.008, 0.1))
        P.append(soft(M, 'white', (0.004, 0.18, 0.1), (s * (W / 2 + 0.001), 0, Hh - 0.2), 0.0015, 0.04))
    P.append(box(M, 'beech', (W - 0.06, 0.016, Hh - 0.12), (0, 0, Hh / 2), 0.002, 1))
    P.append(soft(M, 'beech', (W + 0.03, dd + 0.03, 0.028), (0, 0, Hh), 0.01, 0.1))
    P.append(box(M, 'black', (W - 0.08, dd - 0.06, 0.08), (0, 0, 0.04), 0.003, 1))
    for q in (0, 1):
        T = []
        for j in range(4):
            z = 0.09 + j * 0.335
            T.append(soft(M, 'beech', (W - 0.06, dd / 2 - 0.01, 0.02), (0, -dd / 4, z), 0.005, 0.1))
            T.append(soft(M, 'steel', (W - 0.06, 0.003, 0.024), (0, -dd / 2 + 0.002, z), 0.001, 0.1))
            T += spines(M, -W / 2 + 0.04, W / 2 - 0.04 - 0.3 * ((j + q) % 3 == 1), -dd / 4, z + 0.011, 0.3, 10 * q + j)
            if (j + q) % 3 == 1:
                T.append(tube('be', [(W / 2 - 0.32, -0.2, z + 0.013), (W / 2 - 0.32, -0.1, z + 0.013), (W / 2 - 0.33, -0.1, z + 0.16)], radius=0.003, mat=M['steel'], res=2, bevel_res=1))
        P += T if not q else [at(o, (0, 0, 0), RZ(180)) for o in T]
    for k in range(5):
        x = -0.68 + k * 0.34
        T = [C.rbox('bk', (0.17, 0.02, 0.24), (0, 0, 0.12), M[PRIM[k]], bev=0.002, segs=1), C.rbox('tt', (0.12, 0.001, 0.03), (0, -0.0106, 0.18), M['white'], bev=0.0003, segs=1), C.rbox('ar', (0.1, 0.001, 0.07), (0, -0.0106, 0.09), M[PRIM[(k + 3) % 6]], bev=0.0003, segs=1)]
        P += [at(o, (x, 0.0, Hh + 0.014), RZ((k % 2) * 180) @ RX(-14)) for o in T]
        P.append(at(soft(M, 'steel', (0.06, 0.1, 0.012), (0, 0, 0.006), 0.003, 0.03), (x, 0, Hh + 0.014)))
    return P, 'library stack', {'origin': (0, 0, 0)}


def b_ltable():
    """a library reading table with four chairs, two green reading lamps, open books"""
    M, P = Lz(), []
    W, dd = 1.8, 1.0
    P.append(soft(M, 'oak', (W, dd, 0.036), (0, 0, 0.742), 0.012, 0.08))
    for s in (-1, 1):
        P.append(soft(M, 'oak', (W - 0.22, 0.022, 0.09), (0, s * (dd / 2 - 0.09), 0.68), 0.005, 0.1))
        P.append(soft(M, 'oak', (0.022, dd - 0.2, 0.09), (s * (W / 2 - 0.1), 0, 0.68), 0.005, 0.1))
        for q in (-1, 1):
            P.append(turned(M, 'oak', [(0, 0), (0.022, 0), (0.028, 0.03), (0.024, 0.06), (0.026, 0.4), (0.036, 0.52), (0.03, 0.56), (0.038, 0.6), (0.038, 0.725), (0, 0.725)], (s * (W / 2 - 0.1), q * (dd / 2 - 0.09), 0), segs=24))
        x = s * 0.42                                       # a banker's lamp
        P.append(turned(M, 'gold', [(0, 0), (0.075, 0), (0.078, 0.008), (0.06, 0.018), (0.014, 0.026), (0.009, 0.05), (0.009, 0.3), (0, 0.302)], (x, 0, 0.76), segs=30))
        rg = [[(x + u, 0.075 * w * math.cos(t), 0.76 + 0.29 + 0.07 * w * math.sin(t)) for t in [math.pi * k / 18 for k in range(19)]] for u, w in ((-0.17, 0.75), (-0.165, 0.95), (-0.12, 1), (0.12, 1), (0.165, 0.95), (0.17, 0.75))]
        o = loft('shd', rg, M['green2'], closed=False)
        C.solidify(o, 0.004, 0)
        P.append(o)
        P.append(box(M, 'bright', (0.26, 0.04, 0.012), (x, 0, 1.066), 0.004, 1))
        for q in (-1, 1):
            P += move(shell_chair(M, 'royal', 1.02), x, q * 0.72, 0, 0 if q > 0 else 180)
    for x, y, rz in ((-0.4, -0.3, 180), (0.46, 0.3, 6)):   # an open book: two swelling page blocks
        for s in (-1, 1):
            rg = [[(s * u, v, 0.004 + 0.02 * math.sin(math.pi * min(1, (u / 0.15)) ** 0.6) * (1 - 0.5 * u / 0.15)) for v in (-0.11, 0.11)] for u in [0.15 * k / 10 for k in range(11)]]
            o = loft('pg', rg, M['paper'], closed=False)
            C.solidify(o, 0.003, 0)
            P.append(at(o, (x, y, 0.762), RZ(rz)))
        P.append(at(soft(M, 'navy', (0.32, 0.23, 0.004), (0, 0, 0.002), 0.0015, 0.05), (x, y, 0.7602), RZ(rz)))
    P += book(M, 0.05, 0.28, 0.76, 0.16, 0.23, 0.03, 'red', 20) + book(M, 0.05, 0.28, 0.79, 0.15, 0.21, 0.024, 'green2', 6)
    return P, 'library reading table', {'origin': (0, 0, 0)}


# =============================================================================== science
def microscope(M):
    P = [soft(M, 'white', (0.13, 0.2, 0.03), (0, 0, 0.015), 0.01, 0.03), tube('arm', [(0, 0.07, 0.02), (0, 0.085, 0.14), (0, 0.07, 0.24), (0, 0.02, 0.29)], radius=0.017, mat=M['white'], res=8, bevel_res=4),
         soft(M, 'black', (0.12, 0.12, 0.012), (0, -0.015, 0.12), 0.004, 0.03), at(turned(M, 'black', [(0, 0), (0.016, 0), (0.016, 0.1), (0.02, 0.104), (0.02, 0.13), (0, 0.13)], (0, 0, 0), segs=20), (0, 0.0, 0.27), RX(-32)),
         turned(M, 'steel', [(0, 0), (0.007, 0), (0.011, 0.03), (0.011, 0.055), (0.024, 0.06), (0.024, 0.075), (0, 0.075)], (0, -0.015, 0.165), segs=20), turned(M, 'lit', [(0, 0), (0.018, 0), (0.014, 0.012), (0, 0.014)], (0, -0.015, 0.03), segs=18)]
    for s in (-1, 1):
        P.append(turned(M, 'black', [(0, 0), (0.021, 0), (0.021, 0.014), (0, 0.016)], (s * 0.018, 0.08, 0.1), RY(s * 90), 18))
    return P


def b_lab():
    """a science bench for four: epoxy top with a lipped edge, a drop-in sink and gooseneck tap, gas turrets, cupboards, microscope, glassware, stools"""
    M, P = Lz(), []
    W, dd = 2.4, 1.1
    P.append(soft(M, 'epoxy', (W, dd, 0.036), (0, 0, 0.9), 0.01, 0.08))
    P.append(box(M, 'black', (W - 0.5, 0.5, 0.1), (0, 0, 0.05), 0.004, 1))
    P.append(soft(M, 'beech', (W - 0.4, 0.56, 0.78), (0, 0, 0.49), 0.006, 0.2))
    for q in (-1, 1):
        for k in range(4):
            x = (k - 1.5) * (W - 0.44) / 4
            P.append(soft(M, 'beech', ((W - 0.44) / 4 - 0.01, 0.02, 0.72), (x, q * 0.288, 0.49), 0.005, 0.1))
            P.append(tube('h', [(x + 0.17 * (-1) ** k * -1, q * 0.298, 0.72), (x + 0.17 * (-1) ** k * -1, q * 0.324, 0.72), (x + 0.17 * (-1) ** k * -1, q * 0.324, 0.6), (x + 0.17 * (-1) ** k * -1, q * 0.298, 0.6)], radius=0.005, mat=M['steel'], res=4, bevel_res=2))
    rg = [[(a * math.copysign(abs(math.cos(t)) ** 0.35, math.cos(t)), b * math.copysign(abs(math.sin(t)) ** 0.35, math.sin(t)), z) for t in [TAU * k / 44 for k in range(44)]] for a, b, z in ((0.2, 0.16, 0.9185), (0.2, 0.16, 0.926), (0.185, 0.145, 0.927), (0.18, 0.14, 0.9195), (0.03, 0.03, 0.9192))]
    P.append(loft('sk', rg, M['steel'], cap_end=True))
    P.append(turned(M, 'black', [(0, 0), (0.022, 0), (0.022, 0.002), (0, 0.002)], (0, 0, 0.9195), segs=20))
    P.append(tube('tap', [(0, 0.2, 0.918), (0, 0.2, 1.16), (0, 0.17, 1.24), (0, 0.1, 1.26), (0, 0.04, 1.22), (0, 0.03, 1.16)], radius=0.011, mat=M['steel'], res=8, bevel_res=3))
    for s in (-1, 1):
        P.append(tube('hd', [(s * 0.05, 0.21, 0.918), (s * 0.05, 0.21, 0.96), (s * 0.095, 0.21, 0.968)], radius=0.008, mat=M['steel'], res=4, bevel_res=2))
        x = s * 0.62
        P.append(turned(M, 'steel', [(0, 0), (0.035, 0), (0.035, 0.008), (0.018, 0.02), (0.016, 0.1), (0.022, 0.11), (0, 0.13)], (x, 0, 0.918), segs=24))
        for q in (-1, 1):
            P.append(tube('gs', [(x, q * 0.01, 0.99), (x, q * 0.06, 0.99), (x, q * 0.075, 0.985), (x, q * 0.1, 0.975)], radius=0.007, mat=M['steel'], res=4, bevel_res=2))
            P.append(soft(M, 'yellow', (0.045, 0.012, 0.012), (x, q * 0.05, 1.008), 0.004, 0.01))
    P += move(microscope(M), -0.95, -0.3, 0.918, 0) + move(microscope(M), 0.95, 0.3, 0.918, 180)
    P.append(turned(M, 'glass', [(0, 0), (0.05, 0), (0.055, 0.006), (0.02, 0.085), (0.017, 0.13), (0.022, 0.134), (0.015, 0.134), (0.013, 0.09), (0.05, 0.008), (0, 0.004)], (0.4, -0.35, 0.918), segs=30))
    P.append(turned(M, 'lime2', [(0, 0.004), (0.048, 0.006), (0.034, 0.045), (0, 0.045)], (0.4, -0.35, 0.918), segs=30))
    P.append(turned(M, 'glass', [(0, 0), (0.038, 0), (0.04, 0.004), (0.04, 0.1), (0.043, 0.104), (0.038, 0.1), (0.037, 0.005), (0, 0.004)], (0.54, -0.3, 0.918), segs=28))
    P.append(turned(M, 'sky', [(0, 0.005), (0.036, 0.005), (0.036, 0.06), (0, 0.06)], (0.54, -0.3, 0.918), segs=28))
    P.append(soft(M, 'beech', (0.26, 0.06, 0.012), (-0.4, 0.34, 0.99), 0.003, 0.04))       # a test-tube rack
    P.append(soft(M, 'beech', (0.26, 0.06, 0.014), (-0.4, 0.34, 0.925), 0.003, 0.04))
    for s in (-1, 1):
        P.append(soft(M, 'beech', (0.012, 0.06, 0.08), (-0.4 + s * 0.127, 0.34, 0.957), 0.003, 0.04))
    for k in range(6):
        x = -0.5 + k * 0.04
        P.append(turned(M, 'glass', [(0, 0), (0.007, 0.004), (0.008, 0.012), (0.008, 0.12), (0.0095, 0.122), (0, 0.122)], (x, 0.34, 0.932), segs=14))
        P.append(turned(M, PRIM[k], [(0, 0.003), (0.0066, 0.009), (0.0066, 0.03 + 0.008 * (k % 4)), (0, 0.03 + 0.008 * (k % 4))], (x, 0.34, 0.932), segs=12))
    for x in (-0.75, 0.75):
        for q in (-1, 1):                                 # stools
            c = (x, q * 0.78)
            P.append(turned(M, 'beech', [(0, 0.6), (0.15, 0.6), (0.165, 0.608), (0.165, 0.624), (0.15, 0.632), (0, 0.628)], (*c, 0), segs=36))
            for j in range(4):
                a = TAU * (j + 0.5) / 4
                P.append(tube('sl', [(c[0] + 0.1 * math.cos(a), c[1] + 0.1 * math.sin(a), 0.6), (c[0] + 0.19 * math.cos(a), c[1] + 0.19 * math.sin(a), 0.008)], radius=0.0105, mat=M['steel'], res=2, bevel_res=3))
            P.append(tube('sr', [(c[0] + 0.162 * math.cos(TAU * j / 28), c[1] + 0.162 * math.sin(TAU * j / 28), 0.2) for j in range(28)], radius=0.008, mat=M['steel'], closed=True, res=1, bevel_res=2))
    return P, 'science bench', {'origin': (0, 0, 0)}


def b_periodic():
    """the periodic table, one raised tile an element"""
    M, P = Lz(), []
    soft = lambda M, m, size, loc, r=0.004, step=0: box(M, m, size, loc, min(r, min(size) * 0.45), 1 if max(size) < 0.1 else 2)
    W, Hh = 2.0, 1.15
    P.append(soft(M, 'white', (W, 0.012, Hh), (0, -0.006, Hh / 2), 0.003, 0.1))
    for z in (0, Hh):
        P.append(soft(M, 'black', (W + 0.03, 0.022, 0.026), (0, -0.011, z), 0.008, 0.1))
    P.append(letters('PERIODIC TABLE OF THE ELEMENTS', 0.055, M['black'], (0, -0.0125, Hh - 0.065), depth=0.001, bevel=0.0002, spacing=1.08))
    rows = ['H                He', 'LiBe          B C N O F Ne', 'NaMg          AlSiP S ClAr', 'K CaScTiV CrMnFeCoNiCuZnGaGeAsSeBrKr', 'RbSrY ZrNbMoTcRuRhPdAgCdInSnSbTeI Xe', 'CsBaLaHfTaW ReOsIrPtAuHgTlPbBiPoAtRn', 'FrRaAcRfDbSgBhHsMtDsRgCnNhFlMcLvTsOg']
    rows[0] = 'H ' + '  ' * 16 + 'He'
    rows[1] = 'LiBe' + '  ' * 10 + 'B C N O F Ne'
    rows[2] = 'NaMg' + '  ' * 10 + 'AlSiP S ClAr'
    f = ['CePrNdPmSmEuGdTbDyHoErTmYbLu', 'ThPaU NpPuAmCmBkCfEsFmMdNoLr']
    s = 0.104
    cm = lambda c, r: 'red' if c == 0 else 'orange' if c == 1 else 'yellow' if c < 12 else 'sky' if c == 17 else 'lime2' if c > 14 else 'teal'
    for R, line in enumerate(rows + [None] + f):
        if not line:
            continue
        off = 0 if R < 7 else 2
        for c in range(len(line) // 2):
            e = line[2 * c:2 * c + 2].strip()
            if not e:
                continue
            x, z = -W / 2 + 0.115 + (c + off) * s, Hh - 0.17 - (R if R < 7 else R - 0.6) * s * 1.02
            P.append(C.rbox('t', (s - 0.008, 0.003, s - 0.008), (x, -0.0135, z), M['blue' if R > 7 else cm(c, R)], bev=0.0008, segs=1))
            P.append(letters(e, 0.05, M['white' if R > 7 or c == 0 else 'black'], (x, -0.0152, z), depth=0.0008, bevel=0.0))
    return P, 'periodic table', {'origin': (0, 0, 0)}


# =============================================================================== cafeteria, hall
def b_lunch():
    """a folding lunch table with eight stools joined to its frame, trays of lunch on it"""
    M, P = Lz(), []
    soft = lambda M, m, size, loc, r=0.004, step=0: box(M, m, size, loc, min(r, min(size) * 0.45), 1 if max(size) < 0.1 else 2)
    W = 3.0
    for s in (-1, 1):
        P.append(soft(M, 'lam', (W / 2 - 0.006, 0.76, 0.028), (s * W / 4, 0, 0.74), 0.01, 0.1))
        P.append(soft(M, 'royal', (W / 2, 0.775, 0.018), (s * W / 4, 0, 0.738), 0.008, 0.1))
        for x in (0.25, 1.15):
            P.append(tube('u', [(s * x, -0.3, 0.05), (s * x, -0.28, 0.12), (s * x, -0.2, 0.72), (s * x, 0.2, 0.72), (s * x, 0.28, 0.12), (s * x, 0.3, 0.05)], radius=0.016, mat=M['steel'], res=5, bevel_res=3, smooth_path=False))
        P.append(pipe(M, 'steel', [(s * 0.25, 0, 0.35), (s * 1.15, 0, 0.35)], 0.013))
        P += [turned(M, 'rubber', [(0, -0.014), (0.036, -0.014), (0.042, -0.008), (0.042, 0.008), (0.036, 0.014), (0, 0.014)], (s * x, q * 0.3, 0.042), RY(90), 22) for x in (0.25, 1.15) for q in (-1, 1)]
    for k in range(4):
        x = -1.14 + k * 0.76
        for q in (-1, 1):
            P.append(tube('arm', [(x, 0.0, 0.3), (x, q * 0.35, 0.3), (x, q * 0.58, 0.33), (x, q * 0.62, 0.4), (x, q * 0.62, 0.43)], radius=0.0155, mat=M['steel'], res=6, bevel_res=3))
            P.append(turned(M, 'royal' if (k + (q > 0)) % 2 else 'yellow', [(0, 0.425), (0.14, 0.425), (0.162, 0.435), (0.166, 0.448), (0.158, 0.458), (0.1, 0.452), (0, 0.45)], (x, q * 0.62, 0), segs=36))
    P.append(pipe(M, 'steel', [(-1.14, 0, 0.3), (1.14, 0, 0.3)], 0.016))
    for k, (x, q, m) in enumerate(((-1.14, -1, 'sky'), (-0.38, 1, 'orange'), (0.38, -1, 'lime2'), (1.14, 1, 'sky'))):
        T = [soft(M, m, (0.36, 0.26, 0.014), (0, 0, 0.008), 0.006, 0.03), soft(M, m, (0.37, 0.27, 0.01), (0, 0, 0.018), 0.0045, 0.03) if False else tube('rim', [(-0.17, -0.12, 0.017), (0.17, -0.12, 0.017), (0.17, 0.12, 0.017), (-0.17, 0.12, 0.017)], radius=0.006, mat=M[m], closed=True, res=2, bevel_res=2, smooth_path=False),
             soft(M, 'manila', (0.11, 0.11, 0.03), (-0.09, -0.03, 0.03), 0.012, 0.02), soft(M, 'lime2', (0.115, 0.115, 0.007), (-0.09, -0.03, 0.046), 0.003, 0.02), soft(M, 'manila', (0.11, 0.11, 0.022), (-0.09, -0.03, 0.06), 0.01, 0.02),
             soft(M, 'white', (0.06, 0.06, 0.1), (0.12, 0.06, 0.066), 0.005, 0.02), soft(M, 'red', (0.0605, 0.0605, 0.03), (0.12, 0.06, 0.06), 0.004, 0.02),
             turned(M, 'red', [(0, 0.006), (0.024, 0.002), (0.034, 0.028), (0.028, 0.055), (0.008, 0.06), (0, 0.055)], (0.02, 0.07, 0.016), segs=24)]
        T += [at(soft(M, 'yellow', (0.008, 0.07, 0.008), (0, 0, 0), 0.002, 0.02), (0.06 + 0.012 * (j % 5), -0.06, 0.022 + 0.007 * (j // 5)), RZ(j * 13 - 40)) for j in range(12)]
        P += move(T, x, q * 0.22, 0.754, 0 if q < 0 else 180)
    return P, 'lunch table', {'origin': (0, 0, 0)}


def b_stage():
    """a hall stage: a boarded platform with steps, a panelled front, drawn velvet curtains under a swagged pelmet, a lectern microphone. Back at y +"""
    M, P = Lz(), []
    W, dd, zf = 7.0, 2.6, 0.6
    P.append(box(M, 'black', (W - 0.1, dd - 0.1, zf - 0.04), (0, 0.02, zf / 2 - 0.02), 0.004, 1))
    n = 26
    for k in range(n):
        y = -dd / 2 + (k + 0.5) * dd / n
        P.append(C.rbox('fl', (W, dd / n - 0.003, 0.03), (0, y, zf - 0.015), M['court'], bev=0.002, segs=1))
    P.append(soft(M, 'oak', (W + 0.02, 0.05, 0.05), (0, -dd / 2, zf - 0.02), 0.014, 0.2))
    for k in range(8):
        P.append(C.rbox('pn', (W / 8 - 0.07, 0.022, zf - 0.17), (-W / 2 + (k + 0.5) * W / 8, -dd / 2 + 0.03, zf / 2 - 0.02), M['oak'], bev=0.008, segs=2))
    P.append(box(M, 'oak', (W, 0.03, zf - 0.03), (0, -dd / 2 + 0.05, zf / 2 - 0.015), 0.003, 1))
    for s in (-1, 1):
        for j in range(3):
            P.append(soft(M, 'oak', (0.9, 0.3, 0.035), (s * (W / 2 - 0.6), -dd / 2 - 0.15 - (2 - j) * 0.28, 0.15 * (j + 1) - 0.0), 0.01, 0.1))
            P.append(box(M, 'oak', (0.86, 0.02, 0.15), (s * (W / 2 - 0.6), -dd / 2 - 0.29 - (2 - j) * 0.28 + 0.01, 0.15 * j + 0.066), 0.002, 1))
        for q in (-1, 1):
            pr = [(-dd / 2, 0), (-dd / 2 - 0.86, 0), (-dd / 2 - 0.86, 0.13), (-dd / 2 - 0.58, 0.13), (-dd / 2 - 0.58, 0.28), (-dd / 2 - 0.3, 0.28), (-dd / 2 - 0.3, 0.43), (-dd / 2, 0.43)]
            x = s * (W / 2 - 0.6) + q * 0.43
            P.append(loft('str', [[(x - 0.012, y, z) for y, z in pr], [(x + 0.012, y, z) for y, z in pr]], M['oak'], cap_start=True, cap_end=True, smooth=False))
    def drape(x0, x1, y, z0, z1, folds, amp, m='plum', gather=0.0):
        nx, nz, rg = folds * 8, 14, []
        for i in range(nz + 1):
            z = z1 + (z0 - z1) * i / nz
            g = gather * math.sin(math.pi * i / nz)
            rg.append([(x0 + (x1 - x0) * (j / nx) * (1 - g), y + amp * math.sin(TAU * folds * j / nx + 0.4 * math.sin(i * 0.5)) * (0.7 + 0.3 * i / nz), z) for j in range(nx + 1)])
        o = loft('dr', rg, M[m], closed=False)
        C.solidify(o, 0.006, 0)
        return o
    zt = 3.12
    for s in (-1, 1):
        P.append(drape(s * W / 2, s * (W / 2 - 1.25), -0.5, zf + 0.01, zt, 7, 0.06, gather=0.18))
        P.append(tube('tie', [(s * W / 2, -0.5, 1.75), (s * (W / 2 - 0.5), -0.6, 1.68), (s * (W / 2 - 1.05), -0.5, 1.78)], radius=0.016, mat=M['gold'], res=8, bevel_res=2))
    P.append(drape(-W / 2, W / 2, 1.15, zf + 0.01, zt, 30, 0.05, 'plum'))
    for k in range(5):                                    # the swags of the pelmet
        x0, x1, rg = -W / 2 + k * W / 5, -W / 2 + (k + 1) * W / 5, []
        for i in range(9):
            q = i / 8
            rg.append([(x0 + (x1 - x0) * j / 24, -0.62 - 0.05 * math.sin(q * math.pi * 3), zt - q * (0.16 + 0.3 * math.sin(math.pi * j / 24))) for j in range(25)])
        o = loft('sw', rg, M['plum'], closed=False)
        C.solidify(o, 0.008, 0)
        P.append(o)
        P.append(tube('fr', [(x0 + (x1 - x0) * j / 24, -0.622, zt - (0.16 + 0.3 * math.sin(math.pi * j / 24))) for j in range(25)], radius=0.014, mat=M['gold'], res=2, bevel_res=2))
    P.append(soft(M, 'oak', (W, 0.12, 0.09), (0, -0.6, zt + 0.02), 0.012, 0.2))
    P.append(turned(M, 'black', [(0, 0), (0.13, 0), (0.135, 0.01), (0.02, 0.026), (0.01, 0.04), (0.01, 1.2), (0, 1.2)], (0.9, -0.85, zf), segs=30))
    P.append(tube('mic', [(0.9, -0.85, zf + 1.2), (0.9, -0.93, zf + 1.36)], radius=0.008, mat=M['black'], res=2, bevel_res=2))
    P.append(at(turned(M, 'steel', [(0, 0), (0.012, 0), (0.016, 0.1), (0.026, 0.115), (0.028, 0.14), (0.018, 0.165), (0, 0.17)], (0, 0, 0), segs=22), (0.9, -0.92, zf + 1.34), RX(38)))
    return P, 'hall stage', {'origin': (0, 0, 0)}


# =============================================================================== the gym
def b_hoop():
    """a wall-mounted basketball goal: steel brackets, a glass board with its square, padding, a sprung rim, a knotted net. Rim at 0.35 over the origin"""
    M, P = Lz(), []
    yb = -1.2
    P.append(box(M, 'glass', (1.8, 0.012, 1.05), (0, yb, 0.725), 0.002, 1))
    for x, z, w, h in ((0, 0.2, 1.84, 0.04), (0, 1.25, 1.84, 0.04), (-0.9, 0.725, 0.04, 1.07), (0.9, 0.725, 0.04, 1.07)):
        P.append(soft(M, 'steel', (w, 0.04, h), (x, yb, z), 0.008, 0.1))
    for x, z, w, h in ((0, 0.42, 0.61, 0.05), (0, 0.86, 0.61, 0.05), (-0.28, 0.64, 0.05, 0.45), (0.28, 0.64, 0.05, 0.45)):
        P.append(box(M, 'white', (w, 0.003, h), (x, yb - 0.008, z), 0.0006, 1))
    P.append(soft(M, 'royal', (1.86, 0.07, 0.07), (0, yb, 0.17), 0.02, 0.06))
    for s in (-1, 1):
        P.append(soft(M, 'royal', (0.06, 0.07, 0.36), (s * 0.905, yb, 0.32), 0.02, 0.06))
        for z in (0.35, 1.1):
            P.append(pipe(M, 'steel', [(s * 0.7, yb + 0.02, z), (s * 0.7, 0, z)], 0.028))
            P.append(turned(M, 'steel', [(0, 0), (0.07, 0), (0.07, 0.01), (0, 0.012)], (s * 0.7, 0, z), RX(90), 22))
        P.append(pipe(M, 'steel', [(s * 0.7, yb + 0.02, 1.1), (s * 0.7, 0, 0.35)], 0.018))
        P.append(pipe(M, 'steel', [(s * 0.7, yb + 0.06, 0.35 if s < 0 else 1.1), (-s * 0.7, yb + 0.06, 1.1 if s < 0 else 0.35)], 0.016))
    r, cy, cz = 0.2286, yb - 0.38, 0.35
    P.append(tube('rim', [(r * math.cos(TAU * k / 40), cy + r * math.sin(TAU * k / 40), cz) for k in range(40)], radius=0.0095, mat=M['orange'], closed=True, res=1, bevel_res=3))
    P.append(soft(M, 'orange', (0.17, 0.02, 0.14), (0, yb - 0.016, cz), 0.005, 0.03))
    for s in (-1, 1):
        P.append(tube('br', [(s * 0.06, yb - 0.02, cz), (s * 0.1, cy + r * 0.9, cz)], radius=0.009, mat=M['orange'], res=2, bevel_res=2))
        P.append(tube('bs', [(s * 0.05, yb - 0.02, cz - 0.06), (s * 0.08, cy + r * 0.93, cz - 0.004)], radius=0.007, mat=M['orange'], res=2, bevel_res=2))
    lv = [(0, r), (0.09, 0.205), (0.19, 0.165), (0.29, 0.135), (0.4, 0.14)]
    for d in (1, -1):
        for k in range(12):
            P.append(tube('nt', [(q * math.cos(TAU * (k + d * i * 0.5) / 12), cy + q * math.sin(TAU * (k + d * i * 0.5) / 12), cz - z) for i, (z, q) in enumerate(lv)], radius=0.0032, mat=M['net'], res=3, bevel_res=1))
    return P, 'basketball goal', {'origin': (0, 0, 0)}


def b_bleach():
    """telescopic gym bleachers, five rows: moulded seats on boards, treads, closed risers with a cross-braced understructure showing at the ends, a rail"""
    M, P = Lz(), []
    W, n, g, rise = 4.2, 5, 0.56, 0.28
    for k in range(n):
        y, z = -g * n / 2 + (k + 0.5) * g, rise * (k + 1)
        P.append(soft(M, 'court', (W, g * 0.62, 0.03), (0, y - g * 0.0 + 0.1, z - 0.13), 0.006, 0.2))
        P.append(box(M, 'grey', (W, 0.012, rise - 0.02), (0, y - 0.1, z - 0.13 - rise / 2 + 0.0), 0.002, 1))
        m = 9
        for j in range(m):
            x = -W / 2 + (j + 0.5) * W / m
            rg = []
            for v, zz in ((-0.12, 0.10), (-0.13, 0.13), (-0.11, 0.15), (0.0, 0.142), (0.1, 0.146), (0.13, 0.16), (0.14, 0.15), (0.13, 0.12)):
                rg.append([(x + u * (W / m / 2 - 0.006), y - 0.14 + v, z + zz - 0.13 + 0.008 * u * u) for u in [-1 + 2 * i / 8 for i in range(9)]])
            o = loft('st', rg, M['royal' if j not in (4,) else 'yellow'], closed=False)
            C.solidify(o, 0.008, 0)
            P.append(o)
        P.append(box(M, 'steel', (W, 0.05, 0.05), (0, y - 0.14, z - 0.055), 0.006, 1))
        for s in (-1, 1):
            P.append(pipe(M, 'steel', [(s * (W / 2 - 0.05), y + 0.22, 0.02), (s * (W / 2 - 0.05), y + 0.22, z - 0.14)], 0.022))
            P.append(turned(M, 'rubber', [(0, -0.02), (0.035, -0.02), (0.035, 0.02), (0, 0.02)], (s * (W / 2 - 0.05), y + 0.22, 0.035), RY(90), 18))
            if k:
                P.append(pipe(M, 'steel', [(s * (W / 2 - 0.05), y + 0.22, 0.06), (s * (W / 2 - 0.05), y + 0.22 - g, z - 0.14 - rise)], 0.011))
    yb = g * n / 2
    for x in [-W / 2 + 0.05 + (W - 0.1) * k / 4 for k in range(5)]:
        P.append(pipe(M, 'steel', [(x, yb - 0.02, rise * n - 0.12), (x, yb - 0.02, rise * n + 0.95)], 0.018))
    for z in (0.35, 0.65, 0.95):
        P.append(pipe(M, 'steel', [(-W / 2 + 0.05, yb - 0.02, rise * n + z), (W / 2 - 0.05, yb - 0.02, rise * n + z)], 0.016))
    return P, 'gym bleachers', {'origin': (0, 0, 0)}


def b_score():
    """the gym scoreboard"""
    M, P = Lz(), []
    W, Hh = 2.6, 1.15
    P.append(soft(M, 'royal', (W, 0.12, Hh), (0, -0.06, Hh / 2), 0.02, 0.1))
    P.append(letters('EMPIRE HIGH', 0.15, M['yellow'], (0, -0.122, Hh - 0.12), depth=0.004, bevel=0.001, spacing=1.15))
    seg = {'0': 'abcdef', '1': 'bc', '2': 'abged', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '8': 'abcdefg', '3': 'abgcd', '7': 'abc', '9': 'abcfgd'}
    def digit(ch, x, z, h):
        w, t = h * 0.5, h * 0.1
        c = {'a': (0, h / 2, 1), 'g': (0, 0, 1), 'd': (0, -h / 2, 1), 'b': (w / 2, h / 4, 0), 'c': (w / 2, -h / 4, 0), 'f': (-w / 2, h / 4, 0), 'e': (-w / 2, -h / 4, 0)}
        return [at(C.rbox('sg', (w - t if hz else t, 0.004, t if hz else h / 2 - t), (0, 0, 0), M['digit'], bev=0.0015, segs=1), (x + dx, -0.13, z + dz)) for s, (dx, dz, hz) in c.items() if s in seg[ch]]
    for x, w, h, z, t, lab in ((-0.86, 0.6, 0.38, 0.55, '58', 'HOME'), (0.86, 0.6, 0.38, 0.55, '42', 'GUEST'), (0, 0.78, 0.32, 0.6, '0415', 'TIME'), (0, 0.24, 0.24, 0.2, '4', 'PERIOD')):
        P.append(soft(M, 'black', (w, 0.012, h), (x, -0.123, z), 0.004, 0.06))
        P.append(letters(lab, 0.06, M['white'], (x, -0.122, z + h / 2 + 0.05), depth=0.002, bevel=0.0004, spacing=1.1) if lab != 'PERIOD' else letters(lab, 0.05, M['white'], (x + 0.28, -0.122, z), depth=0.002, bevel=0.0004))
        s = h * 0.62
        for i, ch in enumerate(t):
            P += digit(ch, x + (i - (len(t) - 1) / 2) * s * 0.78, z, s)
    for q in (-0.03, 0.03):
        P.append(soft(M, 'digit', (0.018, 0.004, 0.018), (0, -0.13, 0.6 + q), 0.002, 0.01))
    return P, 'gym scoreboard', {'origin': (0, 0, 0)}


def b_court():
    """the painted lines of the court, 9.4 x 19: boundary, half way, centre circle with the school's E, keys, three-point arcs"""
    M, P = Lz(), []
    X, Y, w, t = 4.7, 9.5, 0.05, 0.003
    def ln(pts, m='white', ww=w, closed=False):
        n = len(pts)
        rg = []
        for i in range(n + (1 if closed else 0)):
            x, y = pts[i % n]
            a, b = (pts[(i - 1) % n] if closed or i else pts[i]), (pts[(i + 1) % n] if closed or i < n - 1 else pts[i])
            dx, dy = b[0] - a[0], b[1] - a[1]
            d = math.hypot(dx, dy)
            nx, ny = -dy / d * ww / 2, dx / d * ww / 2
            rg.append([(x + nx, y + ny, t), (x - nx, y - ny, t)])
        P.append(loft('ln', rg, M[m], closed=False, smooth=False))
    def fill(pts, m, z=0.0015):
        P.append(loft('fl', [[(x, y, z) for x, y in pts], [(x * 0.999, y * 0.999, z + 0.0002) for x, y in pts]], M[m], cap_end=True, smooth=False))
    arc = lambda cx, cy, r, a0, a1, n=48: [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * k / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * k / n))) for k in range(n + 1)]
    for s in (-1, 1):
        ln([(s * X, -Y), (s * X, Y)])
        ln([(-X - w / 2, s * Y), (X + w / 2, s * Y)])
        q = [(-1.8, s * Y), (1.8, s * Y), (1.8, s * (Y - 5.8)), (-1.8, s * (Y - 5.8))]
        fill(q if s < 0 else q[::-1], 'royal')
        for x in (-1.8, 1.8):
            ln([(x, s * Y), (x, s * (Y - 5.8))])
        ln([(-1.8, s * (Y - 5.8)), (1.8, s * (Y - 5.8))])
        ln(arc(0, s * (Y - 5.8), 1.8, 0, 360)[:-1], closed=True)
        ln(arc(0, s * (Y - 1.6), 4.4, 180 if s > 0 else 0, 360 if s > 0 else 180))
        for x in (-4.4, 4.4):
            ln([(x, s * Y), (x, s * (Y - 1.6))])
    ln([(-X, 0), (X, 0)])
    fill(arc(0, 0, 1.8, 0, 360)[:-1], 'royal', 0.002)
    ln(arc(0, 0, 1.8, 0, 360)[:-1], closed=True)
    P.append(at(letters('E', 2.2, M['yellow'], (0, 0, 0), depth=0.002, bevel=0.0), (0, 0, 0.0035), RX(-90)))
    return P, 'court lines', {'origin': (0, 0, 0)}


def b_ballrack():
    """a rolling rack of basketballs"""
    M, P = Lz(), []
    for z in (0.3, 0.66, 1.02):
        for y in (-0.09, 0.09):
            P.append(pipe(M, 'steel', [(-0.58, y, z), (0.58, y, z)], 0.012))
        for k in range(4):
            if z > 1 and k == 2:
                continue
            P += [at(o, (-0.42 + k * 0.28, 0, z + 0.088), RZ(40 * k + 100 * z) @ RX(35 * k)) for o in ball(M)]
    for s in (-1, 1):
        for y in (-0.09, 0.09):
            P.append(pipe(M, 'steel', [(s * 0.58, y, 0.1), (s * 0.58, y, 1.12)], 0.014))
        P.append(pipe(M, 'steel', [(s * 0.58, -0.2, 0.1), (s * 0.58, 0.2, 0.1)], 0.016))
        P += H.castor(M, s * 0.58, -0.18, 0.04) + H.castor(M, s * 0.58, 0.18, 0.04)
    return P, 'basketball rack', {'origin': (0, 0, 0)}


def b_music():
    """a band chair with its music stand and a trumpet resting across the seat"""
    M, P = Lz(), []
    P += move(shell_chair(M, 'black', 1.03), 0, 0.3)
    P.append(turned(M, 'black', [(0, 0.05), (0.012, 0.05), (0.012, 0.6), (0.009, 0.605), (0.009, 1.02), (0, 1.02)], (0, -0.35, 0), segs=16))
    for k in range(3):
        a = TAU * k / 3 + 0.5
        P.append(tube('ft', [(0, -0.35, 0.16), (0.12 * math.cos(a), -0.35 + 0.12 * math.sin(a), 0.1), (0.24 * math.cos(a), -0.35 + 0.24 * math.sin(a), 0.01)], radius=0.009, mat=M['black'], res=5, bevel_res=2))
    T = [soft(M, 'black', (0.5, 0.006, 0.33), (0, 0, 0.165), 0.002, 0.08), soft(M, 'black', (0.5, 0.06, 0.006), (0, 0.03, 0.0), 0.002, 0.08)]
    for s in (-1, 1):
        T.append(soft(M, 'paper', (0.215, 0.002, 0.29), (s * 0.11, 0.005, 0.152), 0.0008, 0.08))
        for j in range(5):
            for i in range(5):
                T.append(C.rbox('sf', (0.18, 0.0006, 0.0008), (s * 0.11, 0.0064, 0.265 - j * 0.052 - i * 0.006), M['black'], bev=0.0001, segs=1))
            for i in range(5):
                T.append(turned(M, 'black', [(0, 0), (0.0042, 0), (0, 0.0006)], (s * 0.11 - 0.07 + i * 0.034, 0.0064, 0.262 - j * 0.052 - 0.006 * ((i * 3 + j) % 4)), RX(-90), 8))
    P += [at(o, (0, -0.35, 0.98), RX(18)) for o in T]
    z = 0.505                                             # the trumpet
    T = [tube('tr', [(-0.2, 0, 0), (0.1, 0, 0), (0.17, 0, -0.03), (0.17, 0, -0.09), (0.1, 0, -0.12), (-0.02, 0, -0.12), (-0.08, 0, -0.09), (-0.08, 0, -0.03), (-0.02, 0, 0.0)], radius=0.006, mat=M['gold'], res=8, bevel_res=3),
         turned(M, 'gold', [(0.006, 0), (0.007, 0.06), (0.012, 0.13), (0.026, 0.18), (0.058, 0.215), (0.06, 0.217), (0.055, 0.215), (0.02, 0.17), (0.006, 0.1)], (-0.02, 0, -0.12), RY(-90), 34),
         turned(M, 'steel', [(0, 0), (0.012, 0), (0.013, 0.008), (0.006, 0.03), (0, 0.04)], (0.0, 0, 0), RY(90), 18)]
    for k in range(3):
        T.append(turned(M, 'gold', [(0, -0.14), (0.0115, -0.14), (0.0115, 0.01), (0.005, 0.014), (0.004, 0.045), (0.011, 0.046), (0.011, 0.052), (0, 0.054)], (0.03 + k * 0.03, 0, 0), segs=18))
    P += [at(o, (0.0, 0.27, z - 0.02), RZ(25) @ RX(90)) for o in T]
    return P, 'band chair and music stand', {'origin': (0, 0, 0)}


B = {'sc_desk': b_desk, 'sc_ktable': b_ktable, 'sc_tdesk': b_tdesk, 'sc_white': b_white, 'sc_wkids': lambda: b_white('kids'), 'sc_wsci': lambda: b_white('sci'), 'sc_abc': b_abc, 'sc_bulletin': b_bulletin,
     'sc_cubby': b_cubby, 'sc_easel': b_easel, 'sc_srug': b_srug, 'sc_lockers': b_lockers, 'sc_counter': b_counter, 'sc_libdesk': lambda: b_counter('LIBRARY'), 'sc_trophy': b_trophy, 'sc_fountain': b_fountain,
     'sc_libshelf': b_libshelf, 'sc_ltable': b_ltable, 'sc_lab': b_lab, 'sc_periodic': b_periodic, 'sc_lunch': b_lunch, 'sc_stage': b_stage, 'sc_hoop': b_hoop, 'sc_bleach': b_bleach, 'sc_score': b_score,
     'sc_ballrack': b_ballrack, 'sc_court': b_court, 'sc_music': b_music}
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
