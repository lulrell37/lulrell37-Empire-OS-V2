"""The inside of Westgate Mall (src/mallIn.js lays it out). Fronts face -Y; metres; real construction, no stand-in blocks.
    .tools/blender.sh -b -t 2 --python tools/interiors/mall_in.py -- all | ml_rack1 ml_escalator …
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import airport_in as A
from airport_in import D, C, F, Lz, sheet, monitor, box, turned, pipe, letters, at, flat, glow, RX, RY, RZ, TAU, softbox, tube, loft, pbr, soft, T, move, R0

sin, cos, pi = math.sin, math.cos, math.pi


def cl(n, t):
    return lambda: pbr('ml_' + n, asset='Fabric026', tint=t, mix=0.94, rough=0.9, normal=0.6, size=512)


D.MAKE.update({
    'c_navy': cl('navy', (0.03, 0.05, 0.13)), 'c_white': cl('white', (0.86, 0.85, 0.82)), 'c_camel': cl('camel', (0.50, 0.31, 0.15)), 'c_black': cl('black', (0.03, 0.03, 0.033)),
    'c_red': cl('red', (0.42, 0.04, 0.05)), 'c_olive': cl('olive', (0.15, 0.17, 0.08)), 'c_denim': cl('denim', (0.07, 0.13, 0.27)), 'c_blush': cl('blush', (0.70, 0.40, 0.38)), 'c_grey': cl('grey', (0.33, 0.34, 0.36)),
    'c_bear': cl('bear', (0.45, 0.25, 0.11)), 'velvet': cl('velvet', (0.30, 0.02, 0.045)),
    'mirror': lambda: pbr('ml_mirror', color=(0.36, 0.40, 0.44), metal=1.0, rough=0.06),
    'earth': lambda: flat('ml_earth', (0.045, 0.03, 0.02), 0.95),
    'caseglass': lambda: flat('ml_case_glass', (0.92, 0.96, 0.97), 0.03, alpha=0.1),
    'gem': lambda: glow('ml_gem', (0.75, 0.9, 1.0), (0.7, 0.88, 1.0), 0.7), 'ruby': lambda: flat('ml_ruby', (0.6, 0.01, 0.05), 0.08, coat=0.6), 'emerald': lambda: flat('ml_emerald', (0.0, 0.32, 0.14), 0.08, coat=0.6),
    'ballo': lambda: flat('ml_ball', (0.62, 0.20, 0.05), 0.65), 'lime2': lambda: flat('ml_lime', (0.55, 0.75, 0.05), 0.6), 'purple': lambda: flat('ml_purple', (0.22, 0.06, 0.42), 0.4, coat=0.3),
    'corn': lambda: flat('ml_popcorn', (0.95, 0.80, 0.42), 0.85), 'crust': lambda: flat('ml_crust', (0.60, 0.33, 0.10), 0.75), 'cheese': lambda: flat('ml_cheese', (0.95, 0.60, 0.10), 0.45), 'meat': lambda: flat('ml_meat', (0.16, 0.06, 0.03), 0.6),
    'leaf2': lambda: flat('ml_lettuce', (0.18, 0.42, 0.06), 0.55), 'water': lambda: flat('ml_water', (0.10, 0.30, 0.34), 0.04, coat=0.8),
    'film': lambda: glow('ml_film', (0.02, 0.05, 0.16), (0.03, 0.09, 0.30), 1.0), 'film2': lambda: glow('ml_film_sun', (1.0, 0.62, 0.25), (1.0, 0.55, 0.2), 1.2), 'film3': lambda: glow('ml_film_far', (0.10, 0.17, 0.36), (0.10, 0.18, 0.42), 0.9),
})
O = {'origin': (0, 0, 0)}
_soft = soft


def soft(M, m, size, loc, r=0.02, step=0.04, rot=None):
    """joinery (boards, plinths, counters, frames) is a crisp bevelled board; only cloth, cushions and big soft radii stay upholstered"""
    if m.startswith('c_') or m in ('velvet', 'hide') or r > 0.045:
        return _soft(M, m, size, loc, r, step, rot)
    return at(C.rbox('bd', size, (0, 0, 0), M[m], bev=min(r, 0.42 * min(size)), segs=3), loc, rot)


def leg(M, m, x, y, z0, z1, r=0.018):
    return [pipe(M, m, [(x, y, z0), (x, y, z1)], r), turned(M, 'black', [(0, 0), (r * 1.6, 0), (r * 1.6, 0.012), (0, 0.014)], (x, y, z0), segs=18)]


# ---------------------------------------------------------------- clothes
def garment(M, m, L=0.72, w=0.23, sleeve=0.58, seed=0, coat=False, dress=False):
    """one garment on its hanger, seen edge-on along X: shoulders sloping from the collar, a body with folds, sleeves hanging, the hook at z=0"""
    r = R0(seed)
    ph = r.random() * 6
    rings, n = [], 11
    for i in range(n):
        t = i / (n - 1)
        z = -0.085 - t * L
        hw = w * (0.30 + 0.70 * min(1, t * 7) ** 0.55) * (1 + (0.55 * t if dress else 0.07 * t))
        d = (0.030 if coat else 0.019) * (0.55 + 0.45 * min(1, t * 6)) * (1 + (0.9 * t if dress else 0.25 * t))
        z += -0.05 * (1 - min(1, t * 7)) * 0
        rings.append([(d * sin(a) * (1 + 0.35 * sin(3 * cos(a) * 3 + ph + t * 2) * t), hw * cos(a), z - 0.055 * abs(cos(a)) * (1 - min(1, t * 5))) for a in [TAU * k / 18 for k in range(18)]])
    P = [loft('gm', rings, M[m], cap_start=True, cap_end=True, closed=True)]
    if sleeve:
        for s in (-1, 1):
            rg = []
            for i in range(7):
                t = i / 6
                y, z = s * (w * 0.93 + 0.035 * sin(t * 2.4)), -0.14 - t * sleeve
                q = (0.045 if coat else 0.036) * (1 - 0.35 * t)
                rg.append([(q * 0.62 * sin(a) + 0.004 * sin(t * 9 + ph), y + q * cos(a), z) for a in [TAU * k / 10 for k in range(10)]])
            P.append(loft('sl', rg, M[m], cap_start=True, cap_end=True, closed=True))
    if coat:                                                    # collar, zip and buttons on the front edge
        P.append(tube('co', [(0.0, -0.09, -0.10), (0.03, 0, -0.075), (0.0, 0.09, -0.10)], radius=0.016, mat=M[m], res=5, bevel_res=2))
    P.append(tube('hg', [(0, -w * 0.86, -0.135), (0, -0.03, -0.075), (0, 0, -0.068), (0, 0.03, -0.075), (0, w * 0.86, -0.135)], radius=0.007, mat=M['walnut'], res=3, bevel_res=2))
    P.append(tube('hk', [(0, 0, -0.07), (0, 0, -0.028), (0, 0.018, -0.012), (0, 0.022, 0.008), (0, 0.004, 0.02), (0, -0.016, 0.012)], radius=0.0028, mat=M['steel'], res=4, bevel_res=2))
    return P


def b_rack(v=0):
    """a two-way walnut and steel rail of real garments, a shelf of folded knits over it"""
    M, P = Lz(), []
    W, r = 1.7, R0(v + 5)
    for s in (-1, 1):
        P += leg(M, 'black', s * W / 2, -0.26, 0, 1.42) + leg(M, 'black', s * W / 2, 0.26, 0, 1.42)
        P += [pipe(M, 'black', [(s * W / 2, -0.26, 1.42), (s * W / 2, 0.26, 1.42)], 0.018), pipe(M, 'black', [(s * W / 2, -0.26, 0.12), (s * W / 2, 0.26, 0.12)], 0.013)]
    P += [pipe(M, 'steel', [(-W / 2, 0, 1.36), (W / 2, 0, 1.36)], 0.014), soft(M, 'walnut', (W + 0.06, 0.56, 0.035), (0, 0, 1.455), 0.01, 0.08)]
    kinds = [dict(L=0.70, coat=True, sleeve=0.56), dict(L=0.66, sleeve=0.20), dict(L=0.98, w=0.18, sleeve=0, dress=True)][v]
    cols = [('c_navy', 'c_camel', 'c_black', 'c_olive'), ('c_white', 'c_denim', 'c_red', 'c_grey'), ('c_blush', 'c_black', 'c_red', 'c_white')][v]
    n = 20 if v == 0 else 24
    for k in range(n):
        P += move(garment(M, cols[k * 4 // n], seed=k + v * 40, **kinds), -W / 2 + 0.1 + k * (W - 0.2) / (n - 1), 0, 1.355, r.uniform(-7, 7))
    for k in range(4):
        P += move(stack(M, [cols[k], cols[(k + 1) % 4]], 5, 0.30, 0.34, k), -0.62 + k * 0.415, 0, 1.473)
    return P, 'clothes rail', O


def stack(M, ms, n, w, d, seed=0, h=0.026):
    """folded clothes: each with its rounded front fold and a slight offset"""
    r, P = R0(seed + 77), []
    for i in range(n):
        z = i * h
        pr = [(d / 2, 0.001), (-d / 2 + h / 2, 0.001), (-d / 2 + 0.003, h * 0.25), (-d / 2, h / 2), (-d / 2 + 0.003, h * 0.75), (-d / 2 + h / 2, h - 0.002), (d / 2, h - 0.002)]
        ox, oy, b = r.uniform(-0.006, 0.006), r.uniform(-0.006, 0.006), 0.012
        P.append(loft('fd', [[(x + ox, y * (1 if e else 0.97) + oy, z + (q if e else h / 2 + (q - h / 2) * 0.55)) for y, q in pr] for x, e in ((-w / 2, 0), (-w / 2 + b, 1), (0, 1), (w / 2 - b, 1), (w / 2, 0))], M[ms[i % len(ms)]], cap_start=True, cap_end=True, closed=True))
    return P


def b_table():
    """a two-level oak display table: jeans and knits folded in stacks"""
    M, P = Lz(), []
    for W, Dp, z, y in ((1.9, 1.05, 0.62, 0), (1.35, 0.55, 0.92, 0.12)):
        P.append(soft(M, 'maple', (W, Dp, 0.045), (0, y, z), 0.012, 0.08))
        for sx in (-1, 1):
            for sy in (-1, 1):
                P += leg(M, 'black', sx * (W / 2 - 0.07), y + sy * (Dp / 2 - 0.07), 0 if z < 0.7 else 0.643, z - 0.02, 0.016)
    cs = ['c_denim', 'c_navy', 'c_grey', 'c_black', 'c_denim']
    for k in range(5):
        P += move(stack(M, [cs[k]], 6, 0.29, 0.36, k, 0.03), -0.74 + k * 0.37, -0.30, 0.643)
    for k in range(3):
        P += move(stack(M, [['c_camel', 'c_white', 'c_red'][k], ['c_white', 'c_blush', 'c_grey'][k]], 5, 0.33, 0.38, k + 9, 0.034), -0.43 + k * 0.43, 0.12, 0.943)
    P += [soft(M, 'black', (0.2, 0.05, 0.14), (0.79, 0.2, 0.72), 0.008, 0.05), T(M, 'NEW IN', 0.045, 'txw', 0.79, 0.72, 0.1735)]
    return P, 'display table', O


def b_forms():
    """two tailor's forms on turned stands, dressed: a wool overcoat and a dress"""
    M, P = Lz(), []
    R = [(0.0, .055, .05), (.05, .06, .055), (.09, .13, .075), (.14, .20, .095), (.24, .195, .12), (.36, .175, .115), (.47, .145, .10), (.56, .165, .11), (.66, .19, .125), (.74, .185, .12)]
    for s, m, dress in ((-1, 'c_camel', False), (1, 'c_red', True)):
        x0 = s * 0.42
        zt = 1.58
        rg = [[(x0 + a * cos(q), b * sin(q), zt - z) for q in [TAU * k / 28 for k in range(28)]] for z, a, b in R[:3]]
        P.append(loft('nk', rg, M['c_white'], cap_start=True, closed=True))
        P.append(turned(M, 'walnut', [(0, 0), (0.05, 0), (0.054, 0.012), (0.03, 0.03), (0.014, 0.045), (0.02, 0.07), (0, 0.082)], (x0, 0, zt), segs=26))
        body = [(z, a * 1.05, b * 1.08) for z, a, b in R[2:]]
        body += [(0.74 + 0.1 * i, (0.20 + (0.045 if dress else 0.012) * i), (0.135 + (0.045 if dress else 0.012) * i)) for i in range(1, 6 if dress else 5)]
        cr = lambda p0, p1, p2, p3, t: 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)
        g = lambda i: body[max(0, min(len(body) - 1, i))]
        body = [tuple(cr(g(i - 1)[c], g(i)[c], g(i + 1)[c], g(i + 2)[c], j / 4) for c in range(3)) for i in range(len(body) - 1) for j in range(4)] + [body[-1]]
        rg = []
        for i, (z, a, b) in enumerate(body):
            f = max(0, z - 0.6) * (0.12 if dress else 0.03)
            rg.append([(x0 + a * cos(q) * (1 + f * cos(9 * q)), b * sin(q) * (1 + f * cos(9 * q)), zt - z) for q in [TAU * k / 108 for k in range(108)]])
        P.append(loft('bd', rg, M[m], cap_start=False, closed=True))
        if not dress:
            for e in (-1, 1):
                sl = [[(x0 + e * (0.195 + 0.055 * t) + (0.062 - 0.018 * t) * cos(q), 0.02 * sin(t * 3) + (0.066 - 0.02 * t) * sin(q), zt - 0.13 - 0.56 * t) for q in [TAU * k / 18 for k in range(18)]] for t in [j / 8 for j in range(9)]]
                P.append(loft('sv', sl, M[m], cap_start=True, cap_end=True, closed=True))
                P.append(loft('lp', [[(x0 + e * 0.02, -0.105, zt - 0.16), (x0 + e * 0.105, -0.098, zt - 0.13)], [(x0 + e * 0.012, -0.138, zt - 0.30), (x0 + e * 0.10, -0.128, zt - 0.24)], [(x0 + e * 0.004, -0.133, zt - 0.42), (x0 + e * 0.012, -0.133, zt - 0.40)]], M['c_black'], closed=False))
            for k in range(3):
                P.append(turned(M, 'black', [(0, 0), (0.012, 0), (0.012, 0.004), (0, 0.006)], (x0 + 0.03, -0.128 - 0.004 * k, zt - 0.46 - k * 0.13), RX(90), 16))
        else:
            P.append(tube('blt', [(x0 + 0.158 * cos(q), 0.112 * sin(q), zt - 0.47) for q in [TAU * k / 30 for k in range(31)]], radius=0.012, mat=M['gold'], res=2, bevel_res=2))
        P += [pipe(M, 'gold', [(x0, 0, 0.04), (x0, 0, 0.9)], 0.014), turned(M, 'walnut', [(0, 0), (0.17, 0), (0.17, 0.018), (0.14, 0.034), (0.03, 0.045), (0, 0.05)], (x0, 0, 0), segs=36)]
    return P, 'dressed forms', O


def b_fit():
    """three fitting rooms: walnut walls, velvet curtains on a brass rail (one open), a mirror, hooks and a stool inside"""
    M, P = Lz(), []
    W, dp, H = 3.6, 1.25, 2.35
    for k in range(4):
        P.append(soft(M, 'walnut', (0.05, dp, H), (-W / 2 + k * W / 3, 0, H / 2), 0.008, 0.12))
    P += [soft(M, 'walnut', (W + 0.05, 0.05, H), (0, dp / 2 - 0.02, H / 2), 0.008, 0.12), soft(M, 'walnut', (W + 0.12, 0.12, 0.2), (0, -dp / 2 + 0.02, H - 0.02), 0.012, 0.1), pipe(M, 'gold', [(-W / 2, -dp / 2 + 0.1, 2.12), (W / 2, -dp / 2 + 0.1, 2.12)], 0.013)]
    P.append(T(M, 'FITTING ROOMS', 0.1, 'gold', 0, H - 0.02, -dp / 2 - 0.042, depth=0.006))
    for k in range(3):
        cx = -W / 2 + (k + 0.5) * W / 3
        P += [soft(M, 'gold', (0.62, 0.018, 1.62), (cx, dp / 2 - 0.056, 1.12), 0.006, 0.1), box(M, 'mirror', (0.57, 0.004, 1.57), (cx, dp / 2 - 0.067, 1.12), 0.001, 1), box(M, 'lit', (0.5, 0.02, 0.03), (cx, dp / 2 - 0.07, 2.02), 0.004, 2)]
        P += [turned(M, 'c_camel', [(0, 0.4), (0.19, 0.4), (0.2, 0.42), (0.2, 0.455), (0.17, 0.475), (0, 0.48)], (cx + 0.32, 0.28, 0), segs=30)] + [pipe(M, 'gold', [(cx + 0.32 + 0.17 * cos(a), 0.28 + 0.17 * sin(a), 0), (cx + 0.32 + 0.13 * cos(a), 0.28 + 0.13 * sin(a), 0.41)], 0.009) for a in (0.6, 2.7, 4.8)]
        for h in (-0.14, 0.14):
            P.append(tube('hk', [(cx - 0.565, h, 1.74), (cx - 0.52, h, 1.73), (cx - 0.505, h, 1.75), (cx - 0.503, h, 1.775)], radius=0.006, mat=M['gold'], res=5, bevel_res=3))
        a, b = (cx - 0.57, cx + 0.57) if k != 1 else (cx - 0.57, cx - 0.30)
        n = 60 if k != 1 else 44
        wv = 11 if k != 1 else 8
        line = [(a + (b - a) * i / n, -dp / 2 + 0.1 + (0.032 if k != 1 else 0.045) * sin(TAU * wv * i / n)) for i in range(n + 1)]
        P.append(loft('cu', [[(x, y, z) for x, y in line] for z in (0.06, 1.0, 2.09)], M['velvet'], closed=False)); C.solidify(P[-1], 0.006, 0)
        for i in range(wv):
            x = a + (b - a) * (i + 0.5) / wv
            P.append(tube('rg', [(x, -dp / 2 + 0.1 + 0.022 * cos(q), 2.112 + 0.022 * sin(q)) for q in [TAU * j / 12 for j in range(13)]], radius=0.0035, mat=M['gold'], res=1, bevel_res=1))
    return P, 'fitting rooms', O


def b_mirror():
    """a full-length mirror leaning in a brass frame"""
    M, P = Lz(), []
    Q = [soft(M, 'gold', (0.86, 0.04, 2.0), (0, 0, 1.0), 0.012, 0.08), box(M, 'mirror', (0.79, 0.004, 1.93), (0, -0.0215, 1.0), 0.001, 1)]
    P += [at(q, (0, 0, 0), RX(-6)) for q in Q]
    return P, 'mirror', O


# ---------------------------------------------------------------- shoes
def shoe(M, up, sole='white', acc='black', high=False):
    """a sneaker, heel at +Y, toe at -Y, 29 cm: a shaped sole, the upper lofted heel to toe, tongue, laces, a side stripe"""
    n = 13
    wd = lambda t: 0.036 + 0.014 * sin(pi * min(1, max(0, (t - 0.25) / 0.75)) ** 0.85) - 0.004 * sin(pi * t * 2)
    end = lambda t: min(1, (min(t, 1 - t) / 0.1 + 0.05)) ** 0.5
    y = lambda t: 0.145 - 0.29 * t
    P = []
    prof = [[(wd(t) * end(t) * 1.06 * cos(a), y(t), 0) for a in (0, pi)] for t in [i / 24 for i in range(25)]]
    ring = [p[0] for p in prof] + [p[1] for p in reversed(prof)]
    P.append(loft('so', [[(x, yy * 0.985, z) for x, yy, _ in ring] if z in (0.0, 0.027) else [(x * 1.03, yy, z) for x, yy, _ in ring] for z in (0.0, 0.005, 0.022, 0.027)], M[sole], cap_start=True, cap_end=True, closed=True))
    rg = []
    for i in range(n):
        t = i / (n - 1)
        hh = (0.14 if high else 0.082) if t < 0.32 else (0.14 if high else 0.082) - ((0.14 if high else 0.082) - 0.042) * min(1, (t - 0.32) / 0.42) ** 0.8
        hh = hh * (0.75 + 0.25 * end(t)) if t < 0.5 else hh * end(t) ** 0.8
        w = wd(t) * end(t) * 0.98
        rg.append([(w * math.copysign(abs(cos(a)) ** 0.75, cos(a)) * (1 - 0.32 * sin(a) ** 2 * (1 if t < 0.6 else 0.3)), y(t) * 0.965, 0.024 + hh * sin(a) ** 0.8) for a in [pi * k / 12 for k in range(13)]])
    P.append(loft('up', rg, M[up], cap_start=True, cap_end=True, closed=True))
    top = 0.024 + (0.14 if high else 0.082)
    P.append(at(turned(M, 'black', [(0, 0), (0.021, 0), (0.0235, 0.002), (0.021, 0.004), (0, 0.003)], (0, 0, 0), segs=20), (0, 0.075, top - 0.001)))
    P[-1].scale = (1, 1.9, 1)
    for k in range(4):
        t = 0.42 + k * 0.075
        z = 0.024 + (0.14 if high else 0.082) - ((0.14 if high else 0.082) - 0.042) * min(1, (t - 0.32) / 0.42) ** 0.8
        P.append(at(C.rbox('lc', (0.040, 0.007, 0.004), (0, 0, 0), M[sole], bev=0.0015, segs=1), (0, y(t) * 0.965, z + 0.0015), RX(26)))
    for s in (-1, 1):
        P.append(tube('st', [(s * wd(0.3) * 0.99, y(0.24), 0.07), (s * wd(0.4) * 1.0, y(0.38), 0.047), (s * wd(0.55) * 1.0, y(0.56), 0.04)], radius=0.004, mat=M[acc], res=4, bevel_res=2))
    return P


UPS = [('c_white', 'white', 'red'), ('c_black', 'white', 'yellow'), ('c_red', 'white', 'black'), ('c_navy', 'white', 'orange'), ('c_grey', 'white', 'teal2'), ('c_black', 'black', 'red'), ('c_camel', 'manila', 'black'), ('c_olive', 'white', 'orange')]


def b_shoewall():
    """the sneaker wall: pairs on lit glass-edge shelves in front of slatted walnut"""
    M, P = Lz(), []
    W, H = 2.6, 2.5
    P += [soft(M, 'black', (W, 0.05, H), (0, 0.17, H / 2), 0.008, 0.12), soft(M, 'walnut', (W, 0.4, 0.34), (0, 0, 0.19), 0.02, 0.08), soft(M, 'black', (W, 0.42, 0.1), (0, 0.0, H - 0.03), 0.01, 0.08), box(M, 'lit', (W - 0.1, 0.02, 0.012), (0, -0.17, H - 0.084), 0.003, 1)]
    for k in range(27):
        P.append(C.rbox('sl', (0.045, 0.018, H - 0.5), (-W / 2 + 0.06 + k * (W - 0.12) / 26, 0.138, 0.36 + (H - 0.5) / 2), M['walnut'], bev=0.004, segs=1))
    P += [T(M, 'SOLE DISTRICT', 0.055, 'txw', 0, H - 0.03, -0.212)]
    for row in range(6):
        z = 0.5 + row * 0.315
        P += [soft(M, 'black', (W - 0.06, 0.28, 0.018), (0, 0.0, z), 0.005, 0.08), box(M, 'lit', (W - 0.1, 0.006, 0.008), (0, -0.142, z), 0.002, 1)]
        for k in range(7):
            u = UPS[(k + row * 3) % 8]
            P += [q for p in [move(shoe(M, *u, high=(row == 4)), 0, 0, 0)] for q in [at(p1, (-W / 2 + 0.2 + k * 0.367, 0.0, z + 0.01), RZ(58)) for p1 in p]]
    for k in range(6):
        P += [soft(M, ['orange', 'white', 'red', 'black', 'white', 'orange'][k], (0.34, 0.22, 0.13), (-1.05 + k * 0.42, -0.02, 0.43), 0.006, 0.08), soft(M, ['black', 'red', 'black', 'orange', 'black', 'black'][k], (0.346, 0.226, 0.035), (-1.05 + k * 0.42, -0.02, 0.483), 0.006, 0.08)]
    return P, 'sneaker wall', O


def b_bench():
    """a long tufted leather bench on brass legs"""
    M, P = Lz(), []
    W, Dp = 1.8, 0.62
    n, m = 45, 17
    top = []
    for j in range(m + 1):
        row = []
        for i in range(n + 1):
            x, y = -W / 2 + W * i / n, -Dp / 2 + Dp * j / m
            e = min(1, min(i, n - i) / 2.2, min(j, m - j) / 2.2) if min(i, n - i, j, m - j) else 0
            tf = min(((x - (a - 3.5) * 0.225) ** 2 + (y - (b - 0.5) * 0.24) ** 2) ** 0.5 for a in range(8) for b in range(2))
            row.append((x, y, 0.40 + 0.075 * e ** 0.45 - 0.028 * math.exp(-(tf / 0.035) ** 2)))
        top.append(row)
    P.append(loft('tp', top, M['c_camel'], closed=False))
    if P[-1].data.polygons[0].normal.z < 0: P[-1].data.flip_normals()
    P += [soft(M, 'c_camel', (W, Dp, 0.12), (0, 0, 0.345), 0.02, 0.05), soft(M, 'gold', (W - 0.03, Dp - 0.03, 0.02), (0, 0, 0.277), 0.004, 0.08)]
    for a in range(8):
        for b in range(2):
            P.append(turned(M, 'c_camel', [(0, 0), (0.011, 0), (0.009, 0.005), (0, 0.007)], ((a - 3.5) * 0.225, (b - 0.5) * 0.24, 0.447), segs=12))
    for sx in (-1, 1):
        for sy in (-1, 1):
            P.append(pipe(M, 'gold', [(sx * (W / 2 - 0.1), sy * (Dp / 2 - 0.09), 0.27), (sx * (W / 2 - 0.05), sy * (Dp / 2 - 0.05), 0)], 0.013))
    return P, 'leather bench', O


# ---------------------------------------------------------------- jewellery, tills
def b_jewel():
    """a jeweller's case: walnut and brass, a glass top and front; rings in trays, watches on cuffs, necklaces on busts, all lit"""
    M, P = Lz(), []
    W, Dp = 2.0, 0.62
    P += [soft(M, 'black', (W - 0.08, Dp - 0.08, 0.1), (0, 0, 0.05), 0.01, 0.08), soft(M, 'walnut', (W, Dp, 0.52), (0, 0, 0.36), 0.02, 0.08), box(M, 'gold', (W + 0.01, Dp + 0.01, 0.015), (0, 0, 0.627), 0.003, 1), box(M, 'velvet', (W - 0.04, Dp - 0.04, 0.012), (0, 0, 0.64), 0.002, 1)]
    for k in range(3):
        P += [soft(M, 'gold', (0.58, 0.006, 0.38), ((k - 1) * 0.65, -Dp / 2 - 0.001, 0.36), 0.003, 0.1), soft(M, 'walnut', (0.56, 0.012, 0.36), ((k - 1) * 0.65, -Dp / 2 - 0.003, 0.36), 0.004, 0.1)]
    P += [box(M, 'caseglass', (W - 0.01, 0.008, 0.36), (0, -Dp / 2 + 0.01, 0.82), 0.001, 1), box(M, 'caseglass', (0.008, Dp - 0.02, 0.36), (-W / 2 + 0.01, 0, 0.82), 0.001, 1), box(M, 'caseglass', (0.008, Dp - 0.02, 0.36), (W / 2 - 0.01, 0, 0.82), 0.001, 1), box(M, 'caseglass', (W, Dp, 0.012), (0, 0, 1.006), 0.002, 1), soft(M, 'walnut', (W - 0.02, 0.02, 0.36), (0, Dp / 2 - 0.012, 0.82), 0.004, 0.1)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            P.append(box(M, 'gold', (0.018, 0.018, 0.37), (sx * (W / 2 - 0.009), sy * (Dp / 2 - 0.009), 0.82), 0.003, 1))
    P += [box(M, 'gold', (W + 0.004, 0.016, 0.022), (0, s * (Dp / 2 - 0.006), 0.994), 0.003, 1) for s in (-1, 1)] + [box(M, 'lit', (W - 0.08, 0.012, 0.01), (0, -Dp / 2 + 0.028, 0.985), 0.002, 1)]
    ring = lambda x, y, z, g: [at(tube('r', [(0.0095 * cos(q), 0, 0.0095 * sin(q)) for q in [TAU * j / 14 for j in range(15)]], radius=0.0014, mat=M['gold'], res=1, bevel_res=1), (x, y, z)), at(turned(M, g, [(0, 0), (0.0045, 0.004), (0.003, 0.0065), (0, 0.0068)], (0, 0, 0), segs=8), (x, y, z + 0.0095))]
    for b in range(3):                                              # ring trays
        x0 = -0.78 + b * 0.3
        P.append(soft(M, 'c_black', (0.25, 0.2, 0.03), (x0, -0.14, 0.661), 0.008, 0.05))
        for i in range(6):
            for j in range(4):
                P += ring(x0 - 0.1 + i * 0.04, -0.21 + j * 0.045, 0.683, ('gem', 'ruby', 'gem', 'emerald')[(i + j + b) % 4])
    for k in range(5):                                              # watches on cuffs
        x = 0.16 + k * 0.17
        P.append(at(turned(M, 'c_white', [(0, -0.035), (0.026, -0.035), (0.028, 0), (0.026, 0.035), (0, 0.035)], (0, 0, 0), RY(90), 22), (x, -0.13, 0.69)))
        P.append(tube('wb', [(x, -0.13 + 0.030 * cos(q), 0.69 + 0.030 * sin(q)) for q in [TAU * j / 22 for j in range(23)]], radius=0.0065, mat=M[('c_black', 'gold', 'steel', 'c_camel', 'gold')[k]], res=1, bevel_res=2))
        for m, r, d in ((('gold', 'gold', 'steel', 'steel', 'gold')[k], 0.0195, 0.0), (('white', 'black', 'royal', 'white', 'emerald')[k], 0.0165, 0.0045)):
            P.append(at(turned(M, m, [(0, 0), (r, 0), (r, 0.006), (r * 0.93, 0.008), (0, 0.008)], (0, 0, 0), segs=26), (x, -0.13 - (0.026 + d) * 0.6, 0.69 + (0.026 + d) * 0.8), RX(37)))
    for k in range(4):                                              # necklace busts at the back
        x = -0.7 + k * 0.46
        rg = [[(x + a * cos(q), 0.14 + b * sin(q) * 0.7, 0.646 + z) for q in [TAU * j / 22 for j in range(22)]] for z, a, b in ((0, 0.07, 0.05), (0.06, 0.078, 0.055), (0.13, 0.07, 0.05), (0.165, 0.035, 0.035), (0.2, 0.027, 0.03), (0.24, 0.03, 0.032))]
        P.append(loft('bs', rg, M['c_white' if k % 2 else 'c_black'], cap_start=True, cap_end=True, closed=True))
        P.append(tube('nl', [(x + 0.052 * sin(q), 0.14 - 0.030 - 0.012 * cos(q), 0.80 - 0.050 * (1 + cos(q)) / 2 * 1.3) for q in [-2.2 + 4.4 * j / 18 for j in range(19)]], radius=0.0024, mat=M['gold'], res=2, bevel_res=1))
        P.append(at(turned(M, ('gem', 'ruby', 'emerald', 'gem')[k], [(0, 0), (0.009, 0.005), (0.006, 0.010), (0, 0.0105)], (0, 0, 0), RX(90), 8), (x, 0.094, 0.728)))
    return P, 'jewellery case', O


def b_till():
    """a shop counter: fluted walnut under stone, a touch till, a card reader, carrier bags and tissue"""
    M, P = Lz(), []
    W = 2.2
    P += [soft(M, 'black', (W - 0.08, 0.6, 0.1), (0, 0, 0.05), 0.01, 0.08), soft(M, 'walnut', (W, 0.66, 0.82), (0, 0, 0.51), 0.03, 0.08), soft(M, 'solid', (W + 0.08, 0.76, 0.045), (0, 0, 0.945), 0.016, 0.08), box(M, 'gold', (W + 0.01, 0.67, 0.02), (0, 0, 0.115), 0.004, 1)]
    for k in range(40):
        P.append(C.rbox('fl', (0.032, 0.026, 0.78), (-W / 2 + 0.05 + k * (W - 0.1) / 39, -0.335, 0.52), M['walnut'], bev=0.011, segs=3))
    P += monitor(M, -0.55, 0.05, 0.968, 0.38, 180)
    P += [at(q, (-0.18, -0.2, 0.968), RX(24)) for q in (soft(M, 'black', (0.08, 0.16, 0.022), (0, 0, 0.03), 0.008, 0.02), box(M, 'blueglow', (0.06, 0.05, 0.001), (0, 0.04, 0.0415), 0.0002, 1))]
    for i in range(9):
        P.append(at(C.rbox('ky', (0.014, 0.010, 0.003), (0, 0, 0), M['white'], bev=0.001, segs=1), (-0.18 + (i % 3 - 1) * 0.019, -0.215 - (i // 3) * 0.013, 0.985 - (i // 3) * 0.006), RX(24)))
    for k in range(3):                                              # paper carriers with cord handles
        x, h, w = 0.35 + k * 0.24, 0.3 - k * 0.04, 0.22
        P += [C.rbox('bg', (w, 0.09, h), (x, 0.08, 0.968 + h / 2), M[('royal', 'c_white', 'black')[k]], bev=0.003, segs=1), T(M, 'WESTGATE', 0.026, 'gold' if k != 1 else 'royal', x, 0.968 + h * 0.55, 0.0335)]
        for y in (0.05, 0.11):
            P.append(tube('hd', [(x - 0.05, y, 0.965 + h), (x - 0.045, y, 1.03 + h), (x, y, 1.055 + h), (x + 0.045, y, 1.03 + h), (x + 0.05, y, 0.965 + h)], radius=0.003, mat=M['c_white'], res=5, bevel_res=2))
    return P, 'till counter', O


def b_perfume():
    """a department-store beauty counter: a lit glass case, bottles in three shapes, brushes, a round mirror"""
    M, P = Lz(), []
    W, r = 2.0, R0(8)
    P += [soft(M, 'black', (W - 0.08, 0.6, 0.1), (0, 0, 0.05), 0.01, 0.08), soft(M, 'solid', (W, 0.66, 0.78), (0, 0, 0.49), 0.05, 0.06), soft(M, 'solid', (W + 0.06, 0.72, 0.04), (0, 0, 0.90), 0.016, 0.08), box(M, 'gold', (W + 0.005, 0.665, 0.02), (0, 0, 0.115), 0.004, 1), box(M, 'gold', (W + 0.005, 0.665, 0.012), (0, 0, 0.865), 0.003, 1)]
    P.append(T(M, 'MAISON BURRUS', 0.075, 'gold', 0, 0.5, -0.335, depth=0.006))
    for lv, (z, w, y) in enumerate(((0.92, 1.2, 0.18), (1.08, 1.0, 0.2), (1.24, 0.8, 0.22))):
        P += [box(M, 'glass', (w, 0.2, 0.01), (0, y, z + (0.0 if lv else 0.002)), 0.001, 1), box(M, 'lit', (w - 0.02, 0.006, 0.006), (0, y - 0.1, z), 0.001, 1)]
        for s in (-1, 1):
            if lv: P.append(pipe(M, 'gold', [(s * (w / 2 - 0.03), y, z - 0.155), (s * (w / 2 - 0.03), y, z)], 0.007))
        n = int(w / 0.095)
        for k in range(n):
            x, kd = -w / 2 + 0.05 + k * (w - 0.1) / (n - 1), (k // 3 + lv) % 3
            m = ('cheese', 'pink', 'emerald', 'glass')[(k // 3 + lv * 2) % 4]
            if kd == 0: P += [soft(M, m, (0.05, 0.03, 0.075), (x, y, z + 0.045), 0.007, 0.015), turned(M, 'gold', [(0, 0), (0.012, 0), (0.012, 0.022), (0, 0.024)], (x, y, z + 0.083), segs=16)]
            elif kd == 1: P += [turned(M, m, [(0, 0), (0.024, 0), (0.03, 0.02), (0.026, 0.045), (0.009, 0.06), (0.009, 0.066), (0, 0.066)], (x, y, z + 0.007), segs=22), turned(M, 'gold', [(0, 0), (0.007, 0.002), (0.013, 0.013), (0.007, 0.024), (0, 0.026)], (x, y, z + 0.072), segs=16)]
            else: P += [turned(M, m, [(0, 0), (0.019, 0), (0.019, 0.085), (0.009, 0.092), (0, 0.092)], (x, y, z + 0.007), segs=20), turned(M, 'black', [(0, 0), (0.0105, 0), (0.0105, 0.02), (0, 0.021)], (x, y, z + 0.098), segs=16)]
    P += [pipe(M, 'gold', [(0.78, 0.05, 0.92), (0.78, 0.05, 1.14)], 0.008), turned(M, 'gold', [(0, 0), (0.08, 0), (0.08, 0.01), (0, 0.016)], (0.78, 0.05, 0.92), segs=28), at(turned(M, 'gold', [(0, 0), (0.13, 0), (0.136, 0.008), (0.13, 0.016), (0, 0.016)], (0, 0, 0), RX(80), 40), (0.78, 0.05, 1.27)), at(turned(M, 'mirror', [(0, 0), (0.122, 0), (0, 0.001)], (0, 0, 0), RX(80), 40), (0.78, 0.0335, 1.2729))]
    for k in range(9):                                              # lipsticks standing in a row
        P += [turned(M, 'gold', [(0, 0), (0.008, 0), (0.008, 0.035), (0, 0.035)], (-0.86 + k * 0.032, -0.2, 0.92), segs=14), turned(M, ('red', 'rose', 'velvet')[k % 3], [(0, 0), (0.006, 0), (0.006, 0.014), (0.002, 0.024), (0, 0.024)], (-0.86 + k * 0.032, -0.2, 0.955), segs=12)]
    return P, 'beauty counter', O


# ---------------------------------------------------------------- electronics
def b_tech():
    """a long oak table: laptops, tablets on stands, phones, headphones, each on its little plinth"""
    M, P = Lz(), []
    W = 2.4
    P.append(soft(M, 'maple', (W, 1.0, 0.06), (0, 0, 0.87), 0.014, 0.08))
    for sx in (-1, 1):
        P += [soft(M, 'maple', (0.07, 0.9, 0.84), (sx * (W / 2 - 0.12), 0, 0.42), 0.012, 0.08)]
    P.append(soft(M, 'maple', (W - 0.3, 0.05, 0.14), (0, 0, 0.77), 0.01, 0.08))
    for side in (0, 180):
        Q = []
        for x in (-0.78, 0.0):                                      # laptops
            Q += [soft(M, 'steel', (0.32, 0.22, 0.014), (x, -0.24, 0.908), 0.005, 0.03), box(M, 'black', (0.27, 0.095, 0.0012), (x, -0.205, 0.9156), 0.0003, 1), box(M, 'steel', (0.11, 0.065, 0.0008), (x, -0.305, 0.9155), 0.0003, 1)]
            Q += [at(q, (x, -0.128, 0.915), RX(-16)) for q in (soft(M, 'steel', (0.32, 0.008, 0.21), (0, 0, 0.105), 0.004, 0.03), box(M, 'blueglow', (0.3, 0.001, 0.188), (0, -0.0046, 0.107), 0.0002, 1), T(M, 'VOLTAGE', 0.03, 'txw', 0, 0.12, -0.0056), box(M, 'txy', (0.12, 0.0008, 0.004), (0, -0.0056, 0.085), 0.0002, 1))]
            for i in range(4):
                for j in range(12):
                    Q.append(C.rbox('k', (0.018, 0.017, 0.002), (x - 0.121 + j * 0.022, -0.235 + i * 0.021, 0.917), M['dark' if False else 'black'], bev=0.0006, segs=1))
        for k in range(3):                                          # phones on angled stands
            x = 0.42 + k * 0.15
            Q += [turned(M, 'steel', [(0, 0), (0.035, 0), (0.035, 0.006), (0, 0.009)], (x, -0.24, 0.9), segs=24), pipe(M, 'steel', [(x, -0.235, 0.905), (x, -0.22, 0.95)], 0.006)]
            Q += [at(q, (x, -0.24, 0.975), RX(-28)) for q in (soft(M, ('black', 'royal', 'rose')[k], (0.074, 0.008, 0.15), (0, 0, 0), 0.0038, 0.014), box(M, 'blueglow', (0.068, 0.0008, 0.143), (0, -0.0043, 0), 0.0002, 1), T(M, '12:22', 0.02, 'txw', 0, 0.04, -0.0052))]
        x = 0.95                                                    # headphones on a stand
        Q += [turned(M, 'walnut', [(0, 0), (0.06, 0), (0.06, 0.012), (0, 0.016)], (x, -0.22, 0.9), segs=28), pipe(M, 'walnut', [(x, -0.22, 0.91), (x, -0.22, 1.13)], 0.009), tube('hb', [(x + 0.078 * cos(q), -0.22, 1.065 + 0.085 * sin(q)) for q in [-0.35 + (pi + 0.7) * j / 20 for j in range(21)]], radius=0.0085, mat=M['c_black'], res=2, bevel_res=3)]
        for s in (-1, 1):
            Q += [at(turned(M, 'c_black', [(0, 0), (0.036, 0), (0.041, 0.01), (0.036, 0.024), (0, 0.024)], (0, 0, 0), RY(-90 * s), 24), (x + s * 0.082, -0.22, 1.02)), at(turned(M, 'gold', [(0, 0), (0.026, 0), (0.024, 0.005), (0, 0.006)], (0, 0, 0), RY(90 * s), 24), (x + s * 0.0825, -0.22, 1.02))]
        P += [at(q, (0, 0, 0), RZ(side)) for q in Q]
    return P, 'electronics table', O


def b_tvwall():
    """six televisions showing the same coast at dusk, speakers and a soundbar on the ledge under them"""
    M, P = Lz(), []
    W = 4.4
    P += [soft(M, 'black', (W, 0.06, 2.6), (0, 0.18, 1.3), 0.01, 0.12), soft(M, 'maple', (W, 0.42, 0.05), (0, 0, 0.5), 0.012, 0.08), soft(M, 'black', (W - 0.1, 0.36, 0.42), (0, 0.02, 0.26), 0.02, 0.08)]
    for i in range(3):
        for j in range(2):
            cx, cz, w, h = (i - 1) * 1.44, 1.14 + j * 0.86, 1.36, 0.78
            P += [soft(M, 'black', (w, 0.045, h), (cx, 0.12, cz), 0.008, 0.08), box(M, 'film', (w - 0.03, 0.002, h - 0.03), (cx, 0.0965, cz), 0.0002, 1)]
            y = 0.0950
            fl = lambda pts, m, d: C.mesh_obj('f', [(cx + a, y - d, cz + b) for a, b in pts], [tuple(range(len(pts)))], M[m])
            hw = w / 2 - 0.015
            P += [fl([(0.16 + 0.1 * cos(q), 0.02 + 0.1 * sin(q)) for q in [TAU * k / 26 for k in range(26)]], 'film2', 0.0002), fl([(-hw, -0.06), (-hw, 0.10), (-0.42, 0.21), (-0.27, 0.09), (-0.1, 0.14), (0.05, 0.02), (0.3, -0.02), (hw, 0.03), (hw, -0.06)][::1], 'film3', 0.0005), fl([(-hw, -h / 2 + 0.015), (hw, -h / 2 + 0.015), (hw, -0.06), (-hw, -0.06)], 'blueglow', 0.0008)]
            for k in range(5):
                q = 0.17 - k * 0.026
                P.append(fl([(0.16 - q, -0.09 - k * 0.05), (0.16 + q, -0.09 - k * 0.05), (0.16 + q * 0.8, -0.078 - k * 0.05), (0.16 - q * 0.8, -0.078 - k * 0.05)], 'film2', 0.0011))
    for o in P:
        if o.name.startswith('f') and len(o.data.polygons) == 1 and o.data.polygons[0].normal.y > 0: o.data.flip_normals()
    P.append(soft(M, 'black', (1.0, 0.1, 0.07), (0, -0.08, 0.562), 0.02, 0.03))
    for s in (-1, 1):
        for k, h in ((0, 0.34), (1, 0.24)):
            x = s * (1.75 - k * 0.42)
            P.append(soft(M, 'walnut', (0.2, 0.2, h), (x, -0.04, 0.525 + h / 2), 0.012, 0.04))
            for q, r in ((0.3, 0.07), (0.76, 0.035)):
                P.append(at(turned(M, 'black', [(0, 0.004), (r * 0.35, 0.012), (r * 0.5, 0.004), (r * 0.85, 0.012), (r, 0.014), (r * 1.08, 0.008), (r * 1.08, 0), (0, 0)], (0, 0, 0), RX(90), 30), (x, -0.139, 0.525 + h * q)))
    return P, 'television wall', O


# ---------------------------------------------------------------- sport
def ball(M, m, r, x, y, z, kind='b'):
    P = [turned(M, m, [(r * cos(a), r * sin(a)) for a in [-pi / 2 + pi * k / 18 for k in range(19)]], (x, y, z), segs=30)]
    if kind == 'b':
        for rot in (RX(90), RY(90), None):
            P.append(at(tube('sm', [(r * 1.001 * cos(a), r * 1.001 * sin(a), 0) for a in [TAU * k / 36 for k in range(37)]], radius=r * 0.016, mat=M['black'], res=1, bevel_res=1), (x, y, z), rot))
    return P


def b_sport():
    """a sports wall: basketballs and footballs on wire shelves, bats, rackets and jerseys hung on slat board"""
    M, P = Lz(), []
    W = 3.0
    P += [soft(M, 'black', (W, 0.05, 2.6), (0, 0.24, 1.3), 0.008, 0.12)] + [box(M, 'steel', (W - 0.04, 0.008, 0.012), (0, 0.212, 0.2 + k * 0.15), 0.002, 1) for k in range(16)]
    for row, z in enumerate((0.28, 0.66, 1.04)):
        for y in (-0.2, -0.05, 0.1, 0.2):
            P.append(pipe(M, 'steel', [(-W / 2 + 0.04, y, z), (0.35, y, z)], 0.006))
        P += [pipe(M, 'steel', [(x, -0.2, z), (x, 0.21, z)], 0.006) for x in [-W / 2 + 0.05 + k * 0.3 for k in range(7)]] + [pipe(M, 'steel', [(-W / 2 + 0.04, -0.2, z + 0.09), (0.35, -0.2, z + 0.09)], 0.006)]
        for k in range(7):
            x = -W / 2 + 0.19 + k * 0.255
            if row == 0: P += ball(M, 'ballo', 0.119, x, -0.03, z + 0.125)
            elif row == 1: P += ball(M, ('white', 'royal', 'white', 'red')[k % 4], 0.108, x, -0.03, z + 0.114, 'n') + [at(turned(M, 'black', [(0, 0), (0.026, 0), (0, 0.001)], (0, 0, 0), RX(90 + a), 5), (x + 0.108 * sin(b), -0.03 - 0.1075 * cos(b) * cos(math.radians(a)), z + 0.114 + 0.108 * sin(math.radians(a))), None) for a, b in ((8, 0),)]
            else:                                                   # footballs: a spindle with laces and stripes
                P.append(at(turned(M, 'meat', [(0.083 * max(0, cos(a)) ** 1.35, 0.14 * sin(a)) for a in [-pi / 2 + pi * j / 18 for j in range(19)]], (0, 0, 0), RY(90), 26), (x + (0.03 if k % 2 else 0), -0.03, z + 0.09)))
                for q in (-0.075, 0.075): P.append(at(tube('w', [(0, 0.066 * cos(a), 0.066 * sin(a)) for a in [TAU * j / 24 for j in range(25)]], radius=0.004, mat=M['white'], res=1, bevel_res=1), (x + (0.03 if k % 2 else 0) + q, -0.03, z + 0.09)))
                for j in range(6): P.append(C.rbox('l', (0.004, 0.022, 0.004), (x + (0.03 if k % 2 else 0) - 0.03 + j * 0.012, -0.045, z + 0.171), M['white'], bev=0.001, segs=1))
    for k in range(6):                                              # bats
        x = 0.6 + k * 0.13
        P.append(turned(M, ('maple', 'black', 'maple', 'red', 'maple', 'royal')[k], [(0, 0), (0.026, 0.002), (0.033, 0.02), (0.033, 0.28), (0.024, 0.46), (0.0135, 0.62), (0.0125, 0.80), (0.024, 0.82), (0.024, 0.835), (0, 0.838)], (x, 0.05, 0.12), segs=22))
    P += [pipe(M, 'steel', [(0.5, -0.0, 0.62), (1.35, -0.0, 0.62)], 0.007), soft(M, 'black', (0.95, 0.26, 0.1), (0.93, 0.06, 0.07), 0.01, 0.06)]
    for k in range(3):                                              # rackets
        x, z = 0.62 + k * 0.34, 1.32
        el = [(x + 0.12 * cos(a), 0.17, z + 0.155 * sin(a)) for a in [TAU * j / 32 for j in range(33)]]
        P += [tube('rk', el, radius=0.009, mat=M[('red', 'teal2', 'orange')[k]], res=1, bevel_res=3), pipe(M, 'c_black', [(x, 0.17, z - 0.27), (x, 0.17, z - 0.44)], 0.015), pipe(M, 'steel', [(x - 0.05, 0.17, z - 0.14), (x, 0.17, z - 0.27)], 0.007), pipe(M, 'steel', [(x + 0.05, 0.17, z - 0.14), (x, 0.17, z - 0.27)], 0.007)]
        for j in range(-4, 5):
            a = j * 0.025; b = 0.15 * math.sqrt(1 - (a / 0.12) ** 2); c = j * 0.032; d = 0.116 * math.sqrt(1 - (c / 0.155) ** 2)
            P += [pipe(M, 'white', [(x + a, 0.17, z - b), (x + a, 0.17, z + b)], 0.0012), pipe(M, 'white', [(x - d, 0.17, z + c), (x + d, 0.17, z + c)], 0.0012)]
    for k, m in enumerate(('c_red', 'c_navy', 'c_white', 'c_olive')):       # jerseys facing out along the top
        x = -1.1 + k * 0.72
        P += [at(q, (x, 0.13, 2.42), RZ(90)) for q in garment(M, m, L=0.66, w=0.25, sleeve=0.16, seed=k + 60)]
        P.append(T(M, ('23', '7', '10', '34')[k], 0.2, 'white' if m != 'c_white' else 'royal', x, 2.0, 0.103, depth=0.002))
    return P, 'sports wall', O


def b_weights():
    """a dumbbell rack: hex heads on two sloped rails, kettlebells underneath"""
    M, P = Lz(), []
    W = 1.9
    for s in (-1, 1):
        P += [soft(M, 'black', (0.06, 0.5, 0.05), (s * W / 2, 0, 0.03), 0.01, 0.04), pipe(M, 'black', [(s * W / 2, 0.16, 0.04), (s * W / 2, 0.2, 1.0)], 0.03)]
    for row, (z, y) in enumerate(((0.52, 0.04), (0.9, 0.12))):
        for q in (-0.1, 0.08): P.append(pipe(M, 'steel', [(-W / 2, y + q, z + q * 0.3), (W / 2, y + q, z + q * 0.3)], 0.02))
        for k in range(7):
            r, x = 0.045 + 0.005 * k + (0 if row else 0.012), -W / 2 + 0.16 + k * 0.265
            for e in (-1, 1):
                P.append(at(turned(M, 'rubber', [(0, -0.045), (r * 0.8, -0.045), (r, -0.03), (r, 0.03), (r * 0.8, 0.045), (0, 0.045)], (0, 0, 0), RX(90), 6), (x, y + e * 0.1, z + 0.02 + r)))
            P.append(at(turned(M, 'steel', [(0.011, -0.06), (0.015, 0), (0.011, 0.06)], (0, 0, 0), RX(90), 16), (x, y, z + 0.02 + r)))
    for k in range(5):
        r, x = 0.075 + k * 0.011, -0.72 + k * 0.36
        P += [turned(M, ('red', 'royal', 'olive', 'orange', 'black')[k], [(0, 0), (r * 0.6, 0), (r * 0.95, r * 0.45), (r, r * 0.9), (r * 0.8, r * 1.5), (r * 0.35, r * 1.85), (0, r * 1.9)], (x, -0.02, 0.0), segs=28), tube('kh', [(x - r * 0.5, -0.02, r * 1.6), (x - r * 0.62, -0.02, r * 2.2), (x - r * 0.35, -0.02, r * 2.62), (x + r * 0.35, -0.02, r * 2.62), (x + r * 0.62, -0.02, r * 2.2), (x + r * 0.5, -0.02, r * 1.6)], radius=0.015, mat=M['steel'], res=6, bevel_res=3)]
    return P, 'dumbbell rack', O


# ---------------------------------------------------------------- toys, books
def bear(M, m='c_bear', s=1.0):
    e = lambda mm, a, b, c, x, y, z, rot=None: at(turned(M, mm, [(cos(q), sin(q)) for q in [-pi / 2 + pi * k / 12 for k in range(13)]], (0, 0, 0), segs=20), (0, 0, 0)) and None
    P = []

    def ell(mm, a, b, c, x, y, z, tilt=0, n=20):
        rg = [[(a * cos(q) * cos(p), b * cos(q) * sin(p), c * sin(q)) for p in [TAU * i / n for i in range(n)]] for q in [-pi / 2 * 0.985 + pi * 0.985 * k / 11 for k in range(12)]]
        P.append(at(loft('el', rg, M[mm], cap_start=True, cap_end=True, closed=True), (x, y, z), RY(tilt)))
    ell(m, .085, .075, .10, 0, 0, .10); ell('c_white', .055, .03, .07, 0, -.052, .10); ell(m, .075, .07, .07, 0, -.005, .245); ell('c_white', .034, .03, .026, 0, -.066, .23); ell('black', .011, .009, .008, 0, -.095, .238, n=12)
    for k in (-1, 1):
        ell(m, .027, .018, .027, k * .058, 0, .305); ell(m, .032, .036, .07, k * .098, -.02, .135, k * -32); ell(m, .04, .075, .04, k * .062, -.075, .035); ell('c_white', .026, .008, .026, k * .062, -.146, .037, n=14); ell('black', .007, .006, .008, k * .027, -.066, .262, n=10)
    P.append(tube('bw', [(-.045, -.06, .19), (-.02, -.075, .182), (0, -.078, .187), (.02, -.075, .182), (.045, -.06, .19)], radius=.009, mat=M['red'], res=4, bevel_res=3))
    if s != 1.0:
        for o in P: at(o, (0, 0, 0)); o.scale = [q * s for q in o.scale]; o.location = [q * s for q in o.location]
    return P


def b_toys():
    """a toy shop wall: bears, robots, cars, stacking rings, blocks and boxed games on candy-coloured shelves"""
    M, P = Lz(), []
    W, r = 2.8, R0(3)
    P += [soft(M, 'yellow', (W, 0.04, 2.3), (0, 0.21, 1.15), 0.01, 0.12)] + [soft(M, ('red', 'royal', 'teal2')[k], (0.05, 0.46, 2.3), ((k - 1) * (W / 2 - 0.02), 0, 1.15), 0.02, 0.08) for k in range(3)] + [soft(M, 'red', (W, 0.46, 0.12), (0, 0, 0.06), 0.02, 0.08)]
    arc = [(-W / 2 + W * k / 24, 2.28 + 0.24 * sin(pi * k / 24) ** 0.7) for k in range(25)]
    P.append(loft('cr', [[(x, y, z) for x, z in [(-W / 2, 2.2)] + arc + [(W / 2, 2.2)]] for y in (-0.22, -0.17)], M['royal'], cap_start=True, cap_end=True, closed=True, smooth=False))
    cs = ('red', 'yellow', 'teal2', 'orange', 'lime2', 'white')
    P += [T(M, 'TOYBOX', 0.17, 'txw', 0, 2.34, -0.2225, depth=0.012)]
    zs = (0.13, 0.62, 1.06, 1.5, 1.9)
    for z in zs[1:]:
        P.append(soft(M, 'white', (W - 0.06, 0.4, 0.025), (0, 0.0, z - 0.014), 0.008, 0.08))
    for half in (-1, 1):
        cx = half * W / 4
        for row, z in enumerate(zs):
            kd = (row + (half > 0) * 2) % 5
            if kd == 0:
                for k in range(3): P += [at(q, (cx - 0.42 + k * 0.42, 0.02, z)) for q in bear(M, ('c_bear', 'c_white', 'c_blush')[k])] if z != 1.9 else []
                if z == 1.9:
                    for k in range(4): P += ball(M, cs[k], 0.1, cx - 0.45 + k * 0.3, 0, z + 0.1, 'n')
            elif kd == 1:                                           # robots
                for k in range(4):
                    x, c = cx - 0.45 + k * 0.3, cs[k]
                    P += [soft(M, c, (0.13, 0.08, 0.13), (x, 0, z + 0.145), 0.014, 0.03), soft(M, 'steel', (0.09, 0.075, 0.075), (x, 0, z + 0.25), 0.012, 0.03), pipe(M, 'steel', [(x, 0, z + 0.285), (x, 0, z + 0.325)], 0.003)] + ball(M, 'red', 0.008, x, 0, z + 0.33, 'n') + [soft(M, 'black', (0.07, 0.002, 0.05), (x, -0.041, z + 0.15), 0.0008, 0.05)]
                    for s in (-1, 1):
                        P += [soft(M, 'steel', (0.04, 0.06, 0.08), (x + s * 0.034, 0, z + 0.041), 0.008, 0.03), soft(M, c, (0.028, 0.035, 0.1), (x + s * 0.083, 0, z + 0.14), 0.01, 0.03), at(turned(M, 'txy', [(0, 0), (0.011, 0), (0.008, 0.006), (0, 0.007)], (0, 0, 0), RX(90), 14), (x + s * 0.02, -0.0375, z + 0.256))]
            elif kd == 2:                                           # cars
                for k in range(4):
                    x, c = cx - 0.45 + k * 0.3, cs[(k + 2) % 6]
                    pr = [(-0.12, 0.03), (-0.12, 0.062), (-0.105, 0.075), (-0.055, 0.082), (-0.03, 0.118), (0.045, 0.12), (0.08, 0.085), (0.115, 0.075), (0.12, 0.03)]
                    P.append(loft('cb', [[(x + s * w, y * k2, 0.03 + (q - 0.03) * k2 + z) for y, q in pr] for s, w, k2 in ((-1, 0.055, 0.93), (-1, 0.045, 1), (1, 0.045, 1), (1, 0.055, 0.93))], M[c], cap_start=True, cap_end=True, closed=True))
                    for s in (-1, 1):
                        P.append(C.rbox('wn', (0.002, 0.075, 0.024), (x + s * 0.0475, 0.008, z + 0.1), M['black'], bev=0.0006, segs=1))
                        for y in (-0.072, 0.072): P.append(at(turned(M, 'rubber', [(0, -0.012), (0.016, -0.012), (0.027, -0.009), (0.027, 0.009), (0.016, 0.012), (0, 0.012)], (0, 0, 0), RY(90), 22), (x + s * 0.055, y, z + 0.027)))
            elif kd == 3:                                           # stacking rings and letter blocks
                for k in range(2):
                    x = cx - 0.4 + k * 0.27
                    P.append(pipe(M, 'maple', [(x, 0, z), (x, 0, z + 0.24)], 0.009))
                    for i in range(5):
                        q = 0.085 - i * 0.011
                        P.append(tube('rg', [(x + q * 0.7 * cos(a), q * 0.7 * sin(a), z + 0.024 + i * 0.04) for a in [TAU * j / 16 for j in range(17)]], radius=0.021, mat=M[cs[i]], res=1, bevel_res=2))
                n = 0
                for i, cnt in enumerate((4, 3, 2)):
                    for k in range(cnt):
                        x = cx + 0.12 + (k + i * 0.5) * 0.1
                        P += [soft(M, 'maple', (0.09, 0.09, 0.09), (x, 0, z + 0.046 + i * 0.091), 0.008, 0.03), T(M, 'EMPIREABC'[n], 0.055, ('red', 'royal', 'olive', 'orange')[n % 4], x, z + 0.046 + i * 0.091, -0.0455)]; n += 1
            else:                                                   # boxed games in stacks
                for k in range(3):
                    x = cx - 0.4 + k * 0.4
                    for i in range(4 if z < 1.8 else 3):
                        P += [soft(M, cs[(i + k * 2) % 5], (0.33, 0.27, 0.055), (x + r.uniform(-.01, .01), 0, z + 0.029 + i * 0.057), 0.004, 0.08), T(M, ('EMPIRE!', 'CASTLES', 'SPACE RUN', 'KING ME')[(i + k) % 4], 0.03, 'white', x, z + 0.029 + i * 0.057, -0.137)]
    return P, 'toy wall', O


def b_bookt():
    """a round table of new books: stacks, some standing, one open on a stand"""
    M, P = Lz(), []
    r = R0(12)
    P += [turned(M, 'walnut', [(0, 0.72), (0.68, 0.72), (0.70, 0.735), (0.70, 0.752), (0.68, 0.765), (0, 0.765)], (0, 0, 0), segs=64), turned(M, 'walnut', [(0, 0), (0.33, 0), (0.33, 0.025), (0.12, 0.06), (0.06, 0.12), (0.055, 0.4), (0.09, 0.62), (0.22, 0.72), (0, 0.72)], (0, 0, 0), segs=40)]
    cs = ('red', 'royal', 'olive', 'orange', 'teal2', 'black', 'rose', 'purple')
    tt = ('CROWNS', 'THE LONG ROAD', 'STONE', 'NIGHT CITY', 'HARVEST', 'EMPIRE', 'RIVERS', 'KINGS')

    def book(c, t, w=0.15, h=0.22, d=0.032):
        return [C.rbox('pg', (w - 0.008, d - 0.006, h - 0.01), (0.002, 0, 0), M['paper'], bev=0.001, segs=1), C.rbox('cv', (w, 0.003, h), (0, -d / 2, 0), M[c], bev=0.001, segs=1), C.rbox('cv', (w, 0.003, h), (0, d / 2, 0), M[c], bev=0.001, segs=1), C.rbox('sp', (0.003, d, h), (-w / 2, 0, 0), M[c], bev=0.001, segs=1), T(M, t, min(0.022, 0.19 / len(t)), 'txw' if c != 'c_white' else 'black', 0, 0.045, -d / 2 - 0.0016), box(M, 'gold', (w * 0.6, 0.0006, 0.002), (0, -d / 2 - 0.0016, 0.015), 0.0002, 1)]
    for k in range(8):
        a = TAU * k / 8
        for i in range(3 + k % 3):
            Q = [at(q, (0, 0, 0), RX(-90)) for q in book(cs[k], tt[k])]
            P += [at(q, (0.48 * cos(a), 0.48 * sin(a), 0.782 + i * 0.0335), RZ(math.degrees(a) + 90 + r.uniform(-6, 6))) for q in Q]
    for k in range(5):
        a = TAU * k / 5
        P += [at(q, (0, 0, 0), RX(-10)) for q in []] + [at(q, (0.17 * cos(a), 0.17 * sin(a), 0.878), RZ(math.degrees(a) + 90)) for q in [at(q, (0, 0, 0), RX(-9)) for q in book(cs[(k * 3) % 8], tt[(k * 3) % 8])]]
    return P, 'book table', O


# ---------------------------------------------------------------- the food court
def burger(M, x, y, z, s=1.0):
    q = lambda m, pr, dz: turned(M, m, [(a * s, b * s) for a, b in pr], (x, y, z + dz * s), segs=26)
    P = [q('crust', [(0, 0), (.05, 0), (.055, .008), (.052, .016), (0, .016)], 0), q('meat', [(0, 0), (.055, 0), (.057, .007), (.055, .014), (0, .014)], .021), q('crust', [(.054, 0), (.056, .008), (.047, .027), (.028, .038), (0, .042)], .04)]
    P.append(loft('lt', [[(x + s * (.057 + .006 * sin(9 * a)) * w * cos(a), y + s * (.057 + .006 * sin(9 * a)) * w * sin(a), z + s * (.017 + .003 * sin(11 * a))) for a in [TAU * k / 54 for k in range(54)]] for w in (.2, 1.0)], M['leaf2'], closed=True)); C.solidify(P[-1], .002 * s, 0)
    P.append(at(C.rbox('ch', (.095 * s, .095 * s, .004 * s), (0, 0, 0), M['cheese'], bev=.001, segs=1), (x, y, z + .038 * s), RZ(20)))
    return P


FOOD = [('BIG CROWN BURGER', 'red', ('Crown burger  9.50', 'Double  12.00', 'Fries  4.00', 'Shake  5.50')), ('NAPOLI SLICE', 'olive', ('Margherita  5.00', 'Pepperoni  5.75', 'Whole pie  22.00', 'Garlic knots  4.50')),
        ('GOLDEN WOK', 'orange', ('Orange chicken  10.50', 'Lo mein  9.75', 'Fried rice  8.50', 'Spring rolls  5.00')), ('SWEET COURT', 'rose', ('Two scoops  6.00', 'Sundae  8.00', 'Waffle cone  7.00', 'Milkshake  6.50'))]


def b_food(v=0):
    """a food-court kitchen front: tiled counter, a sneeze guard over the food itself, a till, lit menus and the name above, the kitchen wall behind"""
    name, col, menu = FOOD[v]
    M, P = Lz(), []
    W = 4.2
    P += [soft(M, 'black', (W - 0.06, 0.66, 0.1), (0, 0, 0.05), 0.01, 0.08), soft(M, col, (W, 0.7, 0.8), (0, 0.02, 0.5), 0.02, 0.1), soft(M, 'solid', (W + 0.06, 0.84, 0.045), (0, 0, 0.925), 0.016, 0.08)]
    for i in range(28):                                             # glazed tiles in a running bond on the front
        for j in range(7):
            x = -W / 2 + 0.075 + i * 0.15 + (0.075 if j % 2 else 0)
            if x < W / 2 - 0.05: P.append(C.rbox('tl', (0.142, 0.012, 0.098), (x, -0.336, 0.17 + j * 0.106), M['white' if (i + j) % 5 else col], bev=0.004, segs=2))
    # the guard
    gx0, gx1 = -W / 2 + 0.15, 0.75
    pr = [(-0.33, 1.0), (-0.33, 1.2), (-0.28, 1.33), (-0.1, 1.4)]
    P.append(loft('gl', [[(x, y, z) for y, z in pr] for x in (gx1, gx0)], M['caseglass'], closed=False)); C.solidify(P[-1], 0.007, 0)
    P += [box(M, 'steel', (gx1 - gx0 + 0.05, 0.34, 0.02), ((gx0 + gx1) / 2, 0.04, 1.41), 0.004, 2), box(M, 'heat', (gx1 - gx0 - 0.1, 0.04, 0.02), ((gx0 + gx1) / 2, 0.05, 1.39), 0.005, 2)]
    for x in (gx0, (gx0 + gx1) / 2, gx1): P.append(pipe(M, 'steel', [(x, 0.1, 0.945), (x, 0.1, 1.41)], 0.013))
    n = 5
    for k in range(n):
        x, w = gx0 + (k + 0.5) * (gx1 - gx0) / n, (gx1 - gx0) / n - 0.04
        P += [soft(M, 'steel', (w, 0.42, 0.03), (x, -0.06, 0.958), 0.008, 0.06), box(M, 'black', (w - 0.03, 0.39, 0.004), (x, -0.06, 0.9735), 0.001, 1)]
        z, r = 0.976, R0(v * 9 + k)
        if v == 0:
            if k % 2 == 0:
                for i in range(3):
                    for j in range(2): P += burger(M, x - 0.13 + i * 0.13, -0.15 + j * 0.16, z, 1.02)
            else:
                for i in range(46): P.append(at(C.rbox('fr', (0.008, 0.075, 0.008), (0, 0, 0), M['cheese'], bev=0.0015, segs=1), (x + r.uniform(-.16, .16), -0.06 + r.uniform(-.13, .13), z + 0.008 + i * 0.0009), RZ(r.uniform(0, 180)) @ RX(r.uniform(-14, 14))))
        elif v == 1:
            P += [turned(M, 'crust', [(0, 0), (0.165, 0), (0.178, 0.008), (0.176, 0.02), (0.162, 0.024), (0.152, 0.014), (0, 0.014)], (x, -0.06, z), segs=48), turned(M, 'cheese' if k % 2 else 'red', [(0, 0), (0.153, 0), (0, 0.001)], (x, -0.06, z + 0.0145), segs=48)]
            for i in range(11):
                a, q = i * 2.4, 0.135 * math.sqrt((i + 0.6) / 11)
                P.append(turned(M, ('red' if k % 2 else 'white') if i % 4 else 'leaf2', [(0, 0), (0.019, 0), (0.018, 0.003), (0, 0.0035)], (x + q * cos(a), -0.06 + q * sin(a), z + 0.0155), segs=16))
            for i in range(4): P.append(at(C.rbox('ct', (0.33, 0.002, 0.003), (0, 0, 0), M['meat'], bev=0.0005, segs=1), (x, -0.06, z + 0.0158), RZ(45 * i)))
        elif v == 2:
            if k % 2:
                for i in range(16):
                    a = r.random() * 6; ax, ay = r.uniform(-.1, .1), r.uniform(-.09, .09)
                    P.append(tube('nd', [(x + ax + (.05 + .004 * j) * cos(a + j * .7), -0.06 + ay + (.045 + .003 * j) * sin(a + j * .7), z + .01 + .0022 * i + .006 * sin(j * 1.7)) for j in range(9)], radius=.0045, mat=M['cheese'], res=3, bevel_res=2))
            else:
                for i in range(34): P.append(softbox('ch', (0.035, 0.03, 0.026), radius=0.011, step=0.012, mat=M['orange' if k == 0 else 'crust' if k == 2 else 'meat'])); at(P[-1], (x + r.uniform(-.15, .15), -0.06 + r.uniform(-.14, .14), z + 0.014 + (i // 14) * 0.017), RZ(r.uniform(0, 180)))
        else:
            c = ('pink', 'corn', 'meat', 'leaf2', 'white')[k]
            rows = []
            for j in range(13):
                rows.append([(x - w / 2 + 0.03 + (w - 0.06) * i / 16, -0.24 + 0.36 * j / 12, z + (0.02 + 0.045 * sin(pi * i / 16) ** 0.5 * sin(pi * j / 12) ** 0.5 + 0.008 * sin(i * 1.3 + j * 0.9 + k)) * (1 if 0 < i < 16 and 0 < j < 12 else 0)) for i in range(17)])
            P.append(loft('ic', rows, M[c], closed=False))
            if P[-1].data.polygons[40].normal.z < 0: P[-1].data.flip_normals()
    P += monitor(M, 1.2, 0.05, 0.948, 0.36, 180) + [soft(M, 'black', (0.08, 0.15, 0.03), (1.2, -0.25, 0.97), 0.01, 0.02)]
    for k in range(3): P += [soft(M, 'tray', (0.42, 0.3, 0.014), (1.72, -0.05, 0.957 + k * 0.016), 0.006, 0.05)]
    for k in range(4): P.append(turned(M, ('white', col)[k % 2], [(0, 0), (0.03, 0), (0.042, 0.1), (0.044, 0.102), (0.038, 0.102), (0, 0.1)], (1.55 + (k % 2) * 0.1, 0.24, 0.948 + (k // 2) * 0.012), segs=20))
    # the kitchen wall, its hood and shelves, the menus, the name
    P += [soft(M, 'white', (W, 0.05, 3.1), (0, 1.95, 1.55), 0.008, 0.15), soft(M, 'steel', (W - 0.2, 0.7, 0.9), (0, 1.56, 0.45), 0.014, 0.08), soft(M, 'steel', (W - 0.16, 0.74, 0.04), (0, 1.54, 0.92), 0.01, 0.08)]
    hd = [(0.0, 0.0), (0.0, 0.14), (0.35, 0.5), (0.8, 0.5), (0.8, 0.0)]
    P.append(loft('hd', [[(x, 1.12 + a, 1.85 + b) for a, b in hd] for x in (-1.9, 0.3)], M['steel'], cap_start=True, cap_end=True, closed=True, smooth=False))
    for k in range(3):
        x = -1.55 + k * 0.6
        P += [turned(M, 'steel', [(0, 0), (0.15, 0), (0.155, 0.01), (0.155, 0.19), (0.162, 0.195), (0.15, 0.198), (0.145, 0.02), (0, 0.02)], (x, 1.5, 0.94), segs=32), pipe(M, 'black', [(x + 0.15, 1.5, 1.08), (x + 0.33, 1.42, 1.1)], 0.011)]
    for z in (1.35, 1.7):
        P.append(soft(M, 'steel', (1.4, 0.3, 0.02), (1.25, 1.78, z), 0.005, 0.08))
        for k in range(9): P.append(turned(M, ('white', col, 'manila')[k // 3], [(0, 0), (0.05, 0), (0.055, 0.02), (0.05, 0.16), (0.03, 0.175), (0, 0.178)], (0.66 + k * 0.145, 1.78, z + 0.011), segs=22))
    P += [soft(M, col, (W, 0.5, 0.55), (0, 0.12, 2.83), 0.03, 0.1), T(M, name, 0.26 if v else 0.225, 'txw', 0, 2.83, -0.132, depth=0.02), box(M, 'lit', (W - 0.2, 0.05, 0.015), (0, -0.05, 2.55), 0.003, 1)]
    for s in (-1, 1): P.append(soft(M, col, (0.1, 0.3, 2.6), (s * (W / 2 - 0.05), 0.24, 1.3), 0.02, 0.1))
    for k in range(3):
        x = (k - 1) * 1.28
        P += [soft(M, 'black', (1.2, 0.04, 0.5), (x, 0.2, 2.27), 0.01, 0.08), box(M, 'boardbk', (1.15, 0.003, 0.45), (x, 0.179, 2.27), 0.0006, 1)]
        if k == 1:
            Q = (burger(M, 0, 0, 0, 2.4) if v == 0 else [turned(M, 'crust', [(0, 0), (.17, 0), (.18, .014), (.16, .022), (0, .014)], (0, 0, 0), segs=40), turned(M, 'cheese', [(0, 0), (.155, 0), (0, .001)], (0, 0, .016), segs=40)] + [turned(M, 'red', [(0, 0), (.026, 0), (.024, .006), (0, .007)], (.1 * cos(i * 1.05), .1 * sin(i * 1.05), .0165), segs=16) for i in range(6)] if v == 1 else
                 [turned(M, 'red', [(0, 0), (.06, 0), (.09, .02), (.15, .11), (.145, .112), (.085, .03), (0, .02)], (0, 0, 0), segs=36), turned(M, 'cheese', [(0, .02), (.09, .01), (.137, 0), (0, 0)], (0, 0, .095), segs=30)] if v == 2 else [turned(M, 'crust', [(0, 0), (.055, .16), (.05, .16), (0, .01)], (0, 0, 0), segs=26)] + ball(M, 'pink', .058, 0, 0, .19, 'n') + ball(M, 'corn', .05, 0, 0, .27, 'n'))
            P += [at(q, (x, 0.02 if v in (0, 3) else 0.1, 2.12 if v != 1 else 2.27), RX(0 if v in (0, 2, 3) else 90)) for q in Q]
        else:
            for i, t in enumerate(menu[:2] if k == 0 else menu[2:]): P.append(T(M, t, 0.072, 'txw' if i else 'txy', x, 2.35 - i * 0.16, 0.177))
    return P, name.lower(), O


def b_ftable():
    """a food-court table for four: a round laminate top with a steel edge, moulded chairs on a shared pedestal frame"""
    M, P = Lz(), []
    P += [turned(M, 'maple', [(0, 0.725), (0.44, 0.725), (0.44, 0.755), (0, 0.757)], (0, 0, 0), segs=56), turned(M, 'steel', [(0.44, 0.724), (0.449, 0.726), (0.449, 0.754), (0.44, 0.756)], (0, 0, 0), segs=56), turned(M, 'steel', [(0, 0), (0.27, 0), (0.27, 0.012), (0.05, 0.03), (0.036, 0.06), (0.036, 0.68), (0.1, 0.72), (0, 0.722)], (0, 0, 0), segs=36)]
    for k in range(4):
        n, Q = 14, []
        rows = []
        for i in range(n + 1):                                      # one moulded shell: the seat rolling up into the back
            t = i / n
            y, z = (-0.2 + 0.40 * t / 0.5, 0.445 - 0.018 * sin(pi * t / 0.5)) if t < 0.5 else (0.2 + 0.075 * (1 - math.exp(-(t - 0.5) * 9)) + 0.05 * (t - 0.5), 0.445 + 0.41 * ((t - 0.5) / 0.5) ** 1.35)
            w = 0.215 - 0.03 * max(0, (t - 0.8) / 0.2) ** 2 * 2.4 - 0.03 * max(0, (0.08 - t) / 0.08) ** 2
            rows.append([(w * u, y - (0.03 * u * u if t > 0.5 else 0), z + (0.022 * u * u if t < 0.6 else 0)) for u in [-1 + 2 * j / 10 for j in range(11)]])
        o = loft('sh', rows, M[('red', 'c_white', 'royal', 'yellow')[k]], closed=False); C.solidify(o, 0.011, 0); Q.append(o)
        for s in (-1, 1): Q.append(tube('lg', [(s * 0.19, -0.2, 0), (s * 0.165, -0.15, 0.425), (s * 0.165, 0.13, 0.425), (s * 0.19, 0.24, 0)], radius=0.010, mat=M['steel'], res=5, bevel_res=3))
        Q.append(pipe(M, 'steel', [(-0.165, -0.12, 0.422), (0.165, -0.12, 0.422)], 0.008))
        a = 45 + 90 * k
        P += [at(q, (0.70 * sin(math.radians(a)), -0.70 * cos(math.radians(a)), 0), RZ(a + 180)) for q in Q]
    P += [turned(M, 'steel', [(0, 0), (0.05, 0), (0.05, 0.008), (0, 0.01)], (0, 0, 0.757), segs=26), soft(M, 'white', (0.07, 0.05, 0.09), (0, 0, 0.812), 0.006, 0.03)]
    return P, 'food-court table', O


# ---------------------------------------------------------------- the cinema
def b_ticket():
    """the box office: a curved velvet-red counter with brass ribs, two ticket screens, the times board above"""
    M, P = Lz(), []
    f = lambda r, a: (r * sin(a), 1.9 - r * cos(a))
    A2 = 0.78
    for m, r0, r1, z0, z1 in (('black', 1.72, 2.22, 0, 0.1), ('velvet', 1.7, 2.3, 0.1, 0.98), ('solid', 1.62, 2.4, 0.98, 1.03)):
        n = 30
        an = [-A2 + 2 * A2 * i / n for i in range(n + 1)]             # a cross-section swept round the curve, so the top is clean strips
        P.append(loft('ct', [[(*f(r, q), z) for r, z in ((r0, z0), (r1, z0), (r1, z1), (r0, z1))] for q in an], M[m], cap_start=True, cap_end=True, closed=True, smooth=False))
    for k in range(33):
        x, y = f(2.31, -A2 + 0.02 + (2 * A2 - 0.04) * k / 32); P.append(pipe(M, 'gold', [(x, y, 0.12), (x, y, 0.965)], 0.008))
    for a in (-0.36, 0.36):
        x, y = f(1.95, a); P += move(monitor(M, 0, 0, 1.032, 0.36, 180), x, y, 0, math.degrees(a))
        x, y = f(2.2, a); P += [at(turned(M, 'gold', [(0, 0), (0.075, 0), (0.075, 0.006), (0, 0.007)], (0, 0, 0), segs=28), (x, y, 1.031))]
    for s in (-1, 1): P.append(pipe(M, 'gold', [(s * 1.35, 0.55, 1.02), (s * 1.35, 0.55, 2.35)], 0.022))
    P += [soft(M, 'black', (3.3, 0.14, 0.95), (0, 0.55, 2.72), 0.03, 0.1), box(M, 'boardbk', (3.18, 0.003, 0.83), (0, 0.4795, 2.72), 0.0005, 1), T(M, 'NOW SHOWING', 0.13, 'txy', 0, 3.02, 0.476)]
    for i, (t, h) in enumerate((('CROWN OF THE CITY', '1:10  4:20  7:30'), ('LAST TRAIN NORTH', '2:00  5:15  8:40'), ('THE SAVAGE COAST', '12:45  3:30  9:10'))):
        P += [T(M, t, 0.095, 'txw', -1.48, 2.82 - i * 0.18, 0.476, left=True), T(M, h, 0.085, 'txg', 0.42, 2.82 - i * 0.18, 0.476, left=True)]
    for k in range(34):                                             # the running bulbs
        t = k / 34 * 8.3
        x, z = (-1.62 + t, 3.165) if t < 3.24 else (1.62, 3.165 - (t - 3.24)) if t < 4.14 else (1.62 - (t - 4.14), 2.265) if t < 7.38 else (-1.62, 2.265 + (t - 7.38))
        P += ball(M, 'lit', 0.017, x, 0.478, z, 'n')
    return P, 'box office', O


def b_popcorn():
    """the concession stand: a red and gold popcorn machine heaped full, a drinks tower, sweets under glass, buckets and cups"""
    M, P = Lz(), []
    W, r = 3.4, R0(6)
    P += [soft(M, 'black', (W - 0.06, 0.66, 0.1), (0, 0, 0.05), 0.01, 0.08), soft(M, 'velvet', (W, 0.7, 0.84), (0, 0.02, 0.52), 0.02, 0.08), soft(M, 'solid', (W + 0.06, 0.8, 0.045), (0, 0, 0.965), 0.016, 0.08)]
    for k in range(25): P.append(pipe(M, 'gold', [(-W / 2 + 0.07 + k * (W - 0.14) / 24, -0.338, 0.13), (-W / 2 + 0.07 + k * (W - 0.14) / 24, -0.338, 0.92)], 0.007))
    x, z = -0.95, 0.988                                            # the machine
    P += [soft(M, 'red', (0.8, 0.6, 0.14), (x, 0.02, z + 0.07), 0.02, 0.05), soft(M, 'red', (0.8, 0.6, 0.13), (x, 0.02, z + 0.95), 0.02, 0.05), T(M, 'POPCORN', 0.085, 'txy', x, z + 0.95, -0.2835, depth=0.004), box(M, 'lit', (0.6, 0.4, 0.01), (x, 0.02, z + 0.88), 0.002, 1)]
    for sx in (-1, 1):
        P.append(box(M, 'glass', (0.006, 0.52, 0.76), (x + sx * 0.375, 0.02, z + 0.51), 0.001, 1))
        for sy in (-1, 1): P.append(box(M, 'gold', (0.025, 0.025, 0.77), (x + sx * 0.375, 0.02 + sy * 0.275, z + 0.51), 0.005, 2))
    P.append(box(M, 'glass', (0.73, 0.006, 0.76), (x, -0.255, z + 0.51), 0.001, 1))
    hp = lambda u, v: 0.30 * (1 - (u * 0.75) ** 2) * (1 - (v * 0.8) ** 2) + 0.04
    P.append(loft('hp', [[(x + u * 0.355, 0.02 + v * 0.255, z + 0.14 + hp(u, v) - 0.012) for u in [-1 + 2 * i / 12 for i in range(13)]] for v in [-1 + 2 * j / 10 for j in range(11)]], M['corn'], closed=False))
    if P[-1].data.polygons[50].normal.z < 0: P[-1].data.flip_normals()
    for k in range(230):
        u, v = r.uniform(-.98, .98), r.uniform(-.98, .98); q = r.uniform(0.011, 0.017)
        P.append(at(softbox('pc', (q * 2, q * 1.7, q * 1.5), radius=q * 0.7, step=q * 2, k=1, mat=M['corn' if k % 4 else 'c_white']), (x + u * 0.35, 0.02 + v * 0.25, z + 0.14 + hp(u, v)), RZ(r.uniform(0, 180)) @ RX(r.uniform(-40, 40))))
    P += [turned(M, 'steel', [(0, 0), (0.12, 0), (0.135, 0.02), (0.135, 0.13), (0.09, 0.15), (0, 0.155)], (x, 0.06, z + 0.6), segs=32), pipe(M, 'steel', [(x, 0.06, z + 0.74), (x, 0.06, z + 0.89)], 0.012), at(turned(M, 'steel', [(0.0, 0), (0.05, 0.0), (0.135, 0.03), (0.132, 0.032), (0, 0.006)], (0, 0, 0), RX(35), 28), (x, 0.03, z + 0.585))]
    x = 0.3                                                         # drinks tower
    P += [soft(M, 'steel', (0.95, 0.42, 0.5), (x, 0.12, z + 0.44), 0.02, 0.06), soft(M, 'steel', (0.95, 0.55, 0.06), (x, 0.05, z + 0.03), 0.01, 0.06), box(M, 'black', (0.88, 0.22, 0.004), (x, -0.09, z + 0.062), 0.001, 1)]
    for k in range(6):
        q = x - 0.375 + k * 0.15
        P += [box(M, ('red', 'royal', 'orange', 'lime2', 'purple', 'white')[k], (0.12, 0.006, 0.2), (q, -0.092, z + 0.56), 0.003, 1), turned(M, 'black', [(0, 0), (0.017, 0), (0.021, 0.05), (0, 0.05)], (q, -0.12, z + 0.31), segs=18), soft(M, 'black', (0.03, 0.05, 0.05), (q, -0.11, z + 0.385), 0.008, 0.02)]
    for k in range(6):                                              # buckets and cups
        b = k < 3; q = 1.0 + (k % 3) * 0.24; y = 0.2 if b else -0.14; R1, h = (0.085, 0.19) if b else (0.042, 0.16)
        n = 24
        for i in range(n):
            a0, a1 = TAU * i / n, TAU * (i + 1) / n
            P.append(C.mesh_obj('bk', [(q + R1 * w * cos(a), y + R1 * w * sin(a), z + hh) for a, w, hh in ((a0, .78, 0), (a1, .78, 0), (a1, 1, h), (a0, 1, h))], [(0, 1, 2, 3)], M['red' if i % 4 < 2 else 'white']))
        if b:
            for i in range(26):
                a, w = r.random() * 6.28, R1 * 0.85 * math.sqrt(r.random()); P.append(at(softbox('pc', (0.028, 0.024, 0.02), radius=0.009, step=0.03, k=1, mat=M['corn' if i % 4 else 'c_white']), (q + w * cos(a), y + w * sin(a), z + h + 0.012 * r.random()), RZ(r.uniform(0, 180))))
        else: P += [turned(M, 'white', [(0, 0), (R1 * 1.06, 0), (R1 * 1.06, 0.008), (0, 0.01)], (q, y, z + h), segs=24), pipe(M, 'red', [(q, y, z + h), (q + 0.015, y, z + h + 0.09)], 0.004)]
    return P, 'concession stand', O


def b_cseats():
    """five cinema seats in a row: velvet, tall wrapped backs, wooden arms with cup rings, tip-up cushions"""
    M, P = Lz(), []
    n, s = 5, 0.62
    for k in range(n):
        x = (k - (n - 1) / 2) * s
        rg = []
        for i in range(12):                                         # the back: padded, waisted, its top rounded
            t = i / 11
            w = 0.255 * (1 - 0.10 * sin(pi * t)) * (1 if t < 0.85 else math.sqrt(max(0.02, 1 - ((t - 0.85) / 0.155) ** 2 * 0.75)))
            d = 0.062 * (1 if 0 < i < 11 else 0.55)
            y, z = 0.17 + 0.17 * t, 0.36 + 0.74 * t
            rg.append([(x + w * math.copysign(abs(cos(a)) ** 0.5, cos(a)), y + d * math.copysign(abs(sin(a)) ** 0.7, sin(a)) + (0.02 * cos(a) ** 4 * -1 if sin(a) < 0 else 0), z) for a in [TAU * j / 26 for j in range(26)]])
        P.append(loft('bk', rg, M['velvet'], cap_start=True, cap_end=True, closed=True))
        P.append(at(softbox('st', (0.49, 0.47, 0.13), radius=0.05, step=0.035, mat=M['velvet']), (x, -0.07, 0.41), RX(4)))
        P.append(soft(M, 'black', (0.44, 0.4, 0.03), (x, -0.05, 0.335), 0.01, 0.06))
    for k in range(n + 1):
        x = (k - n / 2) * s
        P += [soft(M, 'black', (0.055, 0.42, 0.56), (x, 0.02, 0.32), 0.02, 0.05), soft(M, 'walnut', (0.085, 0.44, 0.03), (x, -0.02, 0.625), 0.013, 0.04), soft(M, 'black', (0.11, 0.3, 0.018), (x, 0.03, 0.009), 0.005, 0.05), turned(M, 'black', [(0.034, 0), (0.044, 0), (0.044, 0.016), (0.034, 0.016), (0.034, 0)], (x, -0.24, 0.625), segs=24)]
    return P, 'cinema seats', O


def b_cscreen():
    """the big screen: a curved picture in black drapes, a city at night on it, gold footlights below"""
    M, P = Lz(), []
    W, H, z0 = 6.4, 2.75, 0.85
    y = lambda x: 0.12 - 0.012 * x * x
    n = 24
    xs = [-W / 2 + W * i / n for i in range(n + 1)]
    P.append(loft('sc', [[(x, y(x), z) for x in xs] for z in (z0, z0 + H)], M['film'], closed=False))
    r = R0(17)
    for lay, (m, base, hi, d) in enumerate((('film3', 0.35, 1.45, 0.004), ('black', 0.1, 0.85, 0.008))):
        x = -W / 2 + 0.03
        while x < W / 2 - 0.1:
            w = min(r.uniform(0.2, 0.46), W / 2 - 0.03 - x); h = base + (hi - base) * r.random() ** 1.3 * (1 - 0.35 * abs(x) / 3.2)
            pts = [(x, 0.02), (x + w, 0.02), (x + w, h), (x + w * 0.62, h), (x + w * 0.62, h + 0.08), (x + w * 0.38, h + 0.08), (x + w * 0.38, h), (x, h)]
            P.append(C.mesh_obj('f', [(a, y(a) - d, z0 + b) for a, b in pts], [tuple(range(8))], M[m]))
            if lay:
                for i in range(int(w / 0.07)):
                    for j in range(int(h / 0.1)):
                        if r.random() < 0.42: P.append(C.mesh_obj('f', [(a, y(a) - d - 0.002, z0 + b) for a, b in [(x + 0.03 + i * 0.07 + u, 0.06 + j * 0.1 + v) for u, v in ((0, 0), (0.028, 0), (0.028, 0.045), (0, 0.045))]], [(0, 1, 2, 3)], M['film2']))
            x += w + r.uniform(0.0, 0.05)
    P.append(C.mesh_obj('f', [(1.7 + 0.3 * cos(q), y(1.7 + 0.3 * cos(q)) - 0.002, z0 + 2.1 + 0.3 * sin(q)) for q in [TAU * k / 40 for k in range(40)]], [tuple(range(40))], M['corn']))
    for o in P[1:]:
        if o.data.polygons[0].normal.y > 0: o.data.flip_normals()
    if P[0].data.polygons[0].normal.y > 0: P[0].data.flip_normals()
    for a, b in ((-W / 2 - 0.62, -W / 2 + 0.05), (W / 2 - 0.05, W / 2 + 0.62)):
        k = 60
        ln = [(a + (b - a) * i / k, -0.02 + 0.045 * sin(TAU * 7 * i / k)) for i in range(k + 1)]
        P.append(loft('dr', [[(x, q, z) for x, q in ln] for z in (0.02, 1.9, 3.9)], M['velvet'], closed=False)); C.solidify(P[-1], 0.006, 0)
    k = 150
    ln = [(-W / 2 - 0.6 + (W + 1.2) * i / k, -0.09 + 0.03 * sin(TAU * 26 * i / k)) for i in range(k + 1)]
    P.append(loft('vl', [[(x, q, z - (0.0 if z > 3.7 else 0.10 * abs(sin(pi * 4 * (x + 3.8) / 7.6)))) for x, q in ln] for z in (3.66, 3.92)], M['velvet'], closed=False)); C.solidify(P[-1], 0.006, 0)
    P += [soft(M, 'black', (W + 1.3, 0.5, 0.5), (0, 0.12, 0.25), 0.02, 0.12), soft(M, 'walnut', (W + 1.34, 0.6, 0.05), (0, 0.08, 0.52), 0.014, 0.1)]
    for i in range(14): P.append(at(turned(M, 'gold', [(0.045, 0), (0.05, 0.05), (0.03, 0.08), (0, 0.085)], (0, 0, 0), RX(50), 20), (-3.25 + i * 0.5, -0.14, 0.56)))
    return P, 'cinema screen', O


MOV = [('CROWN OF THE CITY', 'gold', 'boardbk'), ('LAST TRAIN NORTH', 'white', 'teal2'), ('THE SAVAGE COAST', 'yellow', 'olive')]


def b_mposter(v=0):
    """a film poster in a lit brass case"""
    t, c, bg = MOV[v]
    M, P = Lz(), []
    P += [soft(M, 'gold', (1.06, 0.07, 1.56), (0, 0, 0), 0.014, 0.08), box(M, bg, (0.98, 0.004, 1.48), (0, -0.0365, 0), 0.0005, 1), box(M, 'lit', (0.96, 0.02, 0.02), (0, -0.044, 0.75), 0.003, 1)]
    fl = lambda pts, m, d: C.mesh_obj('f', [(a, -0.0388 - d, b) for a, b in pts], [tuple(range(len(pts)))], M[m])
    cir = lambda x, z, r: [(x + r * cos(q), z + r * sin(q)) for q in [TAU * k / 36 for k in range(36)]]
    Q = []
    if v == 0:
        Q += [fl(cir(0, 0.2, 0.33), 'orange', 0), *[fl([(x, -0.42), (x + w, -0.42), (x + w, h), (x, h)], 'black', 0.0005 + i * 1e-4) for i, (x, w, h) in enumerate(((-.47, .15, -.02), (-.31, .11, .16), (-.19, .14, .02), (-.04, .1, .3), (.07, .13, .08), (.21, .1, .2), (.32, .14, -.05)))]]
        Q += [fl([(-.2, .42), (.2, .42), (.24, .62), (.11, .52), (0, .67), (-.11, .52), (-.24, .62)], 'gold', 0.001)]
    elif v == 1:
        Q += [fl([(-.48, -.1), (-.3, .28), (-.17, .1), (.02, .42), (.2, .12), (.31, .25), (.48, -.05), (.48, -.42), (-.48, -.42)], 'white', 0), fl(cir(.26, .55, .07), 'yellow', 0), fl([(-.05, -.42), (.05, -.42), (.012, -.05), (-.012, -.05)], 'black', 0.0004), fl([(-.075, -.2), (.075, -.2), (.075, -.02), (.05, .03), (-.05, .03), (-.075, -.02)], 'red', 0.0008), fl(cir(0, -.09, .024), 'yellow', 0.0012)]
        for k in range(7): Q.append(fl([(-.075 + k * .008, -.4 + k * .045), (.075 - k * .008, -.4 + k * .045), (.073 - k * .008, -.392 + k * .045), (-.073 + k * .008, -.392 + k * .045)], 'walnut', 0.0006))
    else:
        Q += [fl(cir(0, .16, .27), 'orange', 0), fl([(-.48, -.12), (.48, -.12), (.48, -.42), (-.48, -.42)], 'teal2', 0.0004), fl([(-.48, -.12), (-.48, .12), (-.36, .3), (-.3, .12), (-.2, .05), (-.1, -.12)], 'black', 0.0006)]
        for x, h, l in ((.25, .42, 1), (.36, .3, 1)):
            Q.append(fl([(x - .014, -.2), (x + .014, -.2), (x + .035, h), (x + .02, h)], 'black', 0.0008))
            for a in (20, 65, 110, 155, 200): q = math.radians(a); Q.append(fl([(x + .027, h), (x + .027 + .1 * cos(q) - .02 * sin(q), h + .1 * sin(q) + .02 * cos(q)), (x + .027 + .19 * cos(q), h + .19 * sin(q) - .05), (x + .027 + .09 * cos(q), h + .09 * sin(q) - .02)], 'black', 0.001))
    for o in Q:
        if o.data.polygons[0].normal.y > 0: o.data.flip_normals()
    P += Q + [T(M, t, 0.082 if v else 0.078, c, 0, -0.53, -0.0405), T(M, 'AN EMPIRE PICTURE', 0.034, 'white', 0, -0.64, -0.0405)]
    return P, 'film poster', O


# ---------------------------------------------------------------- the court
ESC = {'rise': 4.9, 'run': 8.8, 'w': 1.0}


def b_escalator():
    """the escalator's body (its steps are drawn and moved by the game): origin = the foot of the flight, going up toward +Y"""
    M, P = Lz(), []
    R, L, w = ESC['rise'], ESC['run'], ESC['w']
    sl = R / L

    def path(off, h, a=-1.35, b=1.35, n=9):                          # flat landing, eased bend, the incline, bend, landing
        Q = []
        for i in range(n + 1):
            t = i / n; Q.append((a + (0.0 - a) * t * 0.72, h))
        for i in range(1, 9):
            t = i / 8; Q.append((-1.35 * 0.28 + 1.1 * t, h + sl * 0.72 * t * t * 0.5 * 0.98))
        x1, z1 = Q[-1]
        for i in range(1, 9):
            t = i / 8; q = L + 1.35 * 0.28 - 1.1; zz = h + R - (z1 - h); Q.append((x1 + (q - x1) * t, z1 + (zz - z1) * t))
        for i in range(1, 9):
            t = i / 8; Q.append((L + 1.35 * 0.28 - 1.1 + 1.1 * t, h + R - sl * 0.72 * (1 - t) ** 2 * 0.5 * 0.98))
        for i in range(1, n + 1):
            t = i / n; Q.append((L + 1.35 * 0.28 + (b - 1.35 * 0.28) * t, h + R))
        return Q
    for s in (-1, 1):
        x = s * (w / 2 + 0.16)
        up, lo = path(0, 0.12), path(0, -0.42)
        lo = [(q, max(0.0, z)) if q < 2 else (q, z) for q, z in lo]
        for xx, m in ((s * (w / 2 + 0.012), 'steel'), (s * (w / 2 + 0.31), 'steel')):      # skirts inside, cladding outside
            P.append(loft('sk', [[(xx - 0.008, q, z) for q, z in up], [(xx - 0.008, q, z) for q, z in lo], [(xx + 0.008, q, z) for q, z in lo], [(xx + 0.008, q, z) for q, z in up], [(xx - 0.008, q, z) for q, z in up]], M[m], closed=False, smooth=False))
        P.append(loft('dk', [[(s * (w / 2 + 0.004) , q, z + 0.004) for q, z in up], [(x, q, z + 0.028) for q, z in up], [(s * (w / 2 + 0.318), q, z + 0.004) for q, z in up]], M['steel'], closed=False)); C.solidify(P[-1], 0.004, 0)
        gl = path(0, 0.13, -1.2, 1.2); gt = path(0, 0.93, -1.2, 1.2)                      # glass, joints
        P.append(loft('gl', [[(x - 0.006, q, z) for q, z in gl], [(x - 0.006, q, z) for q, z in gt]], M['glass'], closed=False)); C.solidify(P[-1], 0.012, 0)
        for i in range(4, len(gl) - 3, 5): P.append(C.rbox('jt', (0.016, 0.006, 0.8), (x, gl[i][0], (gl[i][1] + gt[i][1]) / 2), M['steel'], bev=0.001, segs=1))
        P.append(tube('ls', [(x + s * -0.0, q, z - 0.02) for q, z in gt], radius=0.012, mat=M['steel'], res=2, bevel_res=2)); P.append(tube('li', [(x - s * 0.03, q, z + 0.03) for q, z in gl], radius=0.006, mat=M['lit'], res=2, bevel_res=1))
        hr = path(0, 0.96, -1.2, 1.2)                                                     # the rubber handrail, round its newels
        e0 = [(-1.2 - 0.36 * sin(a), 0.60 + 0.36 * cos(a)) for a in [pi * k / 12 for k in range(1, 13)]][::-1]; e1 = [(L + 1.2 + 0.36 * sin(a), R + 0.60 + 0.36 * cos(a)) for a in [pi * k / 12 for k in range(1, 13)]]
        hr = [(-0.95, 0.24)] + e0 + hr + e1 + [(L + 0.95, R + 0.24)]
        P.append(tube('hr', [(x, q, z) for q, z in hr], radius=0.032, mat=M['rubber'], res=2, bevel_res=4))
        for ex, ez, d in ((-1.2, 0.60, -1), (L + 1.2, R + 0.60, 1)):                       # glass newels
            P.append(loft('nw', [[(x + k, ex + d * 0.335 * sin(a), ez + 0.335 * cos(a)) for a in [pi * j / 14 for j in range(15)]] for k in (-0.006, 0.006)], M['glass'], cap_start=True, cap_end=True, closed=True, smooth=False))
        for ex, z in ((-1.05, 0), (L + 1.05, R)): P.append(soft(M, 'steel', (0.30, 0.5, 0.15), (x, ex, z + 0.075), 0.012, 0.05))
    for ex, z, d in ((-0.95, 0.0, 1), (L + 0.95, R, -1)):                                  # comb plates
        P += [box(M, 'steel', (w + 0.02, 0.98, 0.012), (0, ex - d * 0.0, z + 0.006), 0.003, 1)]
        for k in range(28): P.append(box(M, 'mull' if False else 'black', (0.008, 0.9, 0.001), (-w / 2 + 0.03 + k * (w - 0.06) / 27, ex, z + 0.0125), 0.0002, 1))
        P.append(box(M, 'yellow', (w - 0.01, 0.05, 0.004), (0, ex + d * 0.475, z + 0.0125), 0.001, 1))
        for k in range(30): P.append(C.rbox('cb', (0.012, 0.09, 0.008), (-w / 2 + 0.025 + k * (w - 0.05) / 29, ex + d * 0.52, z + 0.010), M['yellow'], bev=0.003, segs=1))
    # the underside: a panelled soffit with a light line
    sf = [(q, z) for q, z in path(0, -0.42) if z > 0.02 or q > 2]
    o = loft('uf', [[(-(w / 2 + 0.31), q, max(0.005, z)) for q, z in sf], [(w / 2 + 0.31, q, max(0.005, z)) for q, z in sf]], M['steel'], closed=False)
    C.solidify(o, 0.01, 0); P.append(o)
    P.append(tube('ul', [(0, q, z - 0.012) for q, z in sf if z > 1.2 and z < R - 0.45], radius=0.02, mat=M['lit'], res=2, bevel_res=2))
    return P, 'escalator', O, {'_keep_origin': True}


def b_fountain():
    """the court's fountain: a round stone basin with a seat-high rim, two bowls, water sheeting between them, coins on the floor"""
    M, P = Lz(), []
    r = R0(9)
    P += [turned(M, 'solid', [(1.52, 0), (1.55, 0.02), (1.55, 0.05), (1.48, 0.08), (1.46, 0.36), (1.52, 0.40), (1.58, 0.41), (1.58, 0.455), (1.55, 0.47), (1.22, 0.47), (1.19, 0.455), (1.19, 0.41), (1.24, 0.40), (1.26, 0.06), (0, 0.06)], (0, 0, 0), segs=80),
          turned(M, 'gold', [(1.475, 0.18), (1.49, 0.185), (1.49, 0.205), (1.475, 0.21)], (0, 0, 0), segs=80)]
    n, m = 72, 14
    P.append(loft('wt', [[(q * cos(a), q * sin(a), 0.33 + 0.006 * sin(q * 26) * math.exp(-q * 0.9) + 0.002 * sin(5 * a + q * 9)) for a in [TAU * i / n for i in range(n)]] for q in [0.16 + (1.245 - 0.16) * j / m for j in range(m + 1)]], M['water'], closed=True))
    if P[-1].data.polygons[10].normal.z < 0: P[-1].data.flip_normals()
    P += [turned(M, 'solid', [(0.26, 0.06), (0.26, 0.12), (0.17, 0.2), (0.12, 0.42), (0.11, 0.66), (0.15, 0.78), (0.34, 0.86), (0.62, 0.95), (0.75, 1.02), (0.77, 1.05), (0.74, 1.055), (0.60, 0.99), (0.30, 0.93), (0.14, 0.93), (0.09, 1.0), (0.075, 1.25), (0.1, 1.36), (0.24, 1.42), (0.36, 1.49), (0.375, 1.515), (0.355, 1.52), (0.2, 1.46), (0.07, 1.46), (0.055, 1.56), (0.075, 1.62), (0.04, 1.70), (0, 1.72)], (0, 0, 0), segs=64)]
    P += [turned(M, 'water', [(0, 1.035), (0.735, 1.035)], (0, 0, 0), segs=56), turned(M, 'water', [(0, 1.505), (0.35, 1.505)], (0, 0, 0), segs=48)]
    for o in P[-2:]:
        if o.data.polygons[0].normal.z < 0: o.data.flip_normals()
    for k in range(22):                                             # threads of falling water, wavering
        a = TAU * k / 22
        P.append(tube('th', [((0.765 + 0.10 * t) * cos(a + 0.02 * sin(t * 7 + k)), (0.765 + 0.10 * t) * sin(a + 0.02 * sin(t * 7 + k)), 1.05 - 0.72 * t * t) for t in [j / 8 for j in range(9)]], radius=0.006, mat=M['glass'], res=2, bevel_res=2))
        if k % 2 == 0: P.append(tube('th', [((0.37 + 0.06 * t) * cos(a), (0.37 + 0.06 * t) * sin(a), 1.515 - 0.48 * t * t) for t in [j / 6 for j in range(7)]], radius=0.0045, mat=M['glass'], res=2, bevel_res=2))
    for k in range(40): a, q = r.random() * 6.28, r.uniform(0.35, 1.15); P.append(turned(M, 'gold' if k % 3 else 'steel', [(0, 0), (0.013, 0), (0.013, 0.002), (0, 0.002)], (q * cos(a), q * sin(a), 0.336), segs=12))
    return P, 'fountain', O


def b_planter():
    """an oval planter of fluted stone with a slatted timber seat all round it (the plants are the game's own)"""
    M, P = Lz(), []
    n, a0, b0 = 90, 1.15, 0.55
    ov = lambda k, a, b: [(a * math.copysign(abs(cos(q)) ** 0.8, cos(q)), b * math.copysign(abs(sin(q)) ** 0.8, sin(q))) for q in [TAU * k2 / n for k2 in range(n)]]
    rg = [[(x, y, z) for x, y in ov(0, a0 + d, b0 + d)] for z, d in ((0, 0), (0.05, 0), (0.06, 0.02), (0.56, 0.02), (0.60, 0.05), (0.64, 0.05), (0.655, 0.03), (0.655, -0.05), (0.60, -0.06))]
    P.append(loft('pl', rg, M['solid'], closed=True))
    P.append(C.mesh_obj('so', [(x, y, 0.60) for x, y in ov(0, a0 - 0.05, b0 - 0.05)], [tuple(range(n))], M['earth']))
    if P[-1].data.polygons[0].normal.z < 0: P[-1].data.flip_normals()
    for d in (0.10, 0.185, 0.27, 0.355):
        o = ov(0, a0 + d, b0 + d); o2 = ov(0, a0 + d + 0.066, b0 + d + 0.066)
        P.append(loft('st', [[(x, y, z) for x, y in q] for q, z in ((o, 0.43), (o2, 0.43), (o2, 0.462), (o, 0.462), (o, 0.43))], M['maple'], closed=True, smooth=False))
    for k in range(10):
        q = TAU * (k + 0.5) / 10
        f = lambda e: (e[0] * math.copysign(abs(cos(q)) ** 0.8, cos(q)), e[1] * math.copysign(abs(sin(q)) ** 0.8, sin(q)))
        i, j = f((a0 + 0.02, b0 + 0.02)), f((a0 + 0.38, b0 + 0.38))
        P += [pipe(M, 'black', [(*i, 0.415), (*j, 0.415)], 0.014), pipe(M, 'black', [(*j, 0.415), (j[0] * 0.95, j[1] * 0.92, 0)], 0.014)]
    return P, 'planter seat', O


def b_dir():
    """the directory: a tall double-sided lit panel with both floors drawn on it"""
    M, P = Lz(), []
    P += [soft(M, 'black', (1.0, 0.5, 0.05), (0, 0, 0.025), 0.012, 0.06), soft(M, 'black', (0.92, 0.12, 2.1), (0, 0, 1.08), 0.03, 0.08)]
    L0 = (('CROWN & THREAD', 'c_navy'), ('SOLE DISTRICT', 'orange'), ('REGALIA', 'gold'), ('VOLTAGE', 'blue'), ('OVERTIME', 'red'), ('TOYBOX', 'yellow'), ('BURRUS & CO.', 'purple'))
    L1 = (('EMPIRE CINEMA', 'red'), ('CHAPTER ONE', 'olive'), ('HEARTH & HOME', 'teal2'), ('FOOD COURT', 'orange'))
    for rz in (0, 180):
        Q = [box(M, 'boardbk', (0.84, 0.003, 1.98), (0, -0.0605, 1.08), 0.0005, 1), T(M, 'WESTGATE MALL', 0.085, 'txw', 0, 1.95, -0.0625), box(M, 'gold', (0.72, 0.001, 0.006), (0, -0.0625, 1.87), 0.0003, 1)]
        for z, t, L in ((1.78, 'LEVEL 1', L0), (0.98, 'LEVEL 2', L1)):
            Q.append(T(M, t, 0.055, 'txy', -0.36, z, -0.0625, left=True))
            for i, (nm, c) in enumerate(L): Q += [box(M, c, (0.05, 0.002, 0.05), (-0.335, -0.0625, z - 0.1 - i * 0.085), 0.0004, 1), T(M, nm, 0.045, 'txw', -0.28, z - 0.1 - i * 0.085, -0.0625, left=True)]
        Q += [soft(M, 'blueglow', (0.74, 0.002, 0.34), (0, -0.0625, 0.36), 0.0008, 0.2)] + [box(M, c, (w, 0.001, h), (x, -0.064, 0.36 + z), 0.0003, 1) for c, x, z, w, h in (('orange', -.27, -.09, .16, .1), ('gold', -.27, .02, .16, .09), ('red', .27, -.09, .16, .1), ('yellow', .27, .02, .16, .09), ('purple', 0, .12, .68, .07), ('white', 0, -.03, .3, .16))]
        P += [at(q, (0, 0, 0), RZ(rz)) for q in Q]
    return P, 'directory', O


SIGNS = [('CROWN & THREAD', 'gold'), ('SOLE DISTRICT', 'txw'), ('REGALIA', 'gold'), ('VOLTAGE', 'cyan'), ('OVERTIME', 'txr'), ('TOYBOX', 'txy'), ('BURRUS & CO.', 'gold'), ('CHAPTER ONE', 'txw'), ('EMPIRE CINEMA', 'txy'), ('HEARTH & HOME', 'txw'), ('FOOD COURT', 'txy')]


def b_sign(v=0):
    """a shop's name in raised letters on its fascia"""
    t, m = SIGNS[v]
    M, P = Lz(), []
    W = 5.6 if v == 6 else 4.4
    P += [soft(M, 'walnut' if v in (0, 7, 9) else 'black', (W, 0.09, 0.56), (0, 0, 0), 0.014, 0.12), box(M, 'gold', (W - 0.02, 0.092, 0.012), (0, -0.001, -0.25), 0.003, 1), box(M, 'lit', (W - 0.3, 0.05, 0.012), (0, 0.0, -0.284), 0.003, 1)]
    P.append(T(M, t, 0.30 if len(t) < 13 else 0.27, m, 0, 0.02, -0.047, depth=0.03))
    return P, 'sign: ' + t.lower(), O


def b_home():
    """a furniture-shop vignette: lamps, vases and cushions on an open walnut shelf"""
    M, P = Lz(), []
    W = 2.4
    for x in (-W / 2, 0, W / 2): P.append(soft(M, 'walnut', (0.04, 0.36, 2.1), (x, 0, 1.05), 0.008, 0.08))
    for z in (0.08, 0.52, 0.96, 1.4, 1.84): P.append(soft(M, 'walnut', (W, 0.36, 0.035), (0, 0, z), 0.008, 0.08))
    P.append(soft(M, 'c_white', (W, 0.012, 2.05), (0, 0.176, 1.05), 0.004, 0.12))
    V = [[(0, 0), (.05, 0), (.085, .08), (.07, .16), (.03, .21), (.035, .24), (.028, .24), (.02, .2), (0, .02)], [(0, 0), (.06, 0), (.065, .02), (.045, .12), (.06, .25), (.054, .25), (.038, .12), (0, .02)], [(0, 0), (.04, 0), (.095, .05), (.095, .09), (.04, .14), (.038, .16), (.03, .16), (0, .03)]]
    cs = ('c_white', 'teal2', 'gold', 'rose', 'olive', 'black')
    for row, z in enumerate((0.1, 0.54, 0.98, 1.42)):
        for h in (-1, 1):
            cx, k = h * W / 4, (row * 2 + (h > 0)) % 4
            if k == 0:
                for i in range(4): P.append(turned(M, cs[(i + row) % 6], V[i % 3], (cx - 0.42 + i * 0.28, 0, z), segs=32))
            elif k == 1:                                            # table lamps, lit
                for i in (-1, 1): P += [turned(M, 'gold', [(0, 0), (.07, 0), (.07, .012), (.02, .03), (.012, .06), (.02, .1), (.012, .14), (0, .15)], (cx + i * 0.27, 0, z), segs=28), turned(M, 'lit', [(.115, .14), (.08, .33)], (cx + i * 0.27, 0, z), segs=32), turned(M, 'c_white', [(.118, .138), (.12, .14), (.083, .332), (.08, .33)], (cx + i * 0.27, 0, z), segs=32)]
            elif k == 2:
                for i in range(3): P.append(at(softbox('cu', (0.32, 0.13, 0.3), radius=0.06, step=0.03, mat=M[('c_blush', 'c_camel', 'c_navy')[i]]), (cx - 0.34 + i * 0.34, -0.02, z + 0.16), RX(-12)))
            else: P += [q for i in range(3) for q in move(stack(M, [('c_white', 'c_grey', 'c_blush')[i]], 6, 0.27, 0.3, i + row, 0.04), cx - 0.34 + i * 0.34, 0, z)]
    return P, 'homeware shelf', O


B = {**{'ml_rack%d' % (n + 1): (lambda n=n: b_rack(n)) for n in range(3)}, 'ml_table': b_table, 'ml_forms': b_forms, 'ml_fit': b_fit, 'ml_mirror': b_mirror, 'ml_shoewall': b_shoewall, 'ml_bench': b_bench, 'ml_jewel': b_jewel, 'ml_till': b_till, 'ml_perfume': b_perfume, 'ml_tech': b_tech, 'ml_tvwall': b_tvwall,
     'ml_sport': b_sport, 'ml_weights': b_weights, 'ml_toys': b_toys, 'ml_bookt': b_bookt, **{'ml_food%d' % (n + 1): (lambda n=n: b_food(n)) for n in range(4)}, 'ml_ftable': b_ftable, 'ml_ticket': b_ticket, 'ml_popcorn': b_popcorn, 'ml_cseats': b_cseats, 'ml_cscreen': b_cscreen,
     **{'ml_mposter%d' % (n + 1): (lambda n=n: b_mposter(n)) for n in range(3)}, 'ml_escalator': b_escalator, 'ml_fountain': b_fountain, 'ml_planter': b_planter, 'ml_dir': b_dir, **{'ml_sign%d' % (n + 1): (lambda n=n: b_sign(n)) for n in range(len(SIGNS))}, 'ml_home': b_home}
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
