"""The shop fit-out of Westgate Mall: what fills the rooms round the goods in mall_in.py. Fronts face -Y; metres; real construction.
    .tools/blender.sh -b -t 2 --python tools/interiors/mall_fit.py -- all | ml_bay1 ml_stalls …
"""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import mall_in as I
from mall_in import D, C, box, turned, pipe, letters, at, flat, glow, RX, RY, RZ, TAU, softbox, tube, loft, pbr, soft, T, move, R0, Lz, O, cl, leg, garment, stack, shoe, UPS, ball, bear, sin, cos, pi

D.MAKE.update({
    'scent1': lambda: flat('ml_scent_amber', (0.78, 0.42, 0.10), 0.06, coat=0.8), 'scent2': lambda: flat('ml_scent_rose', (0.80, 0.42, 0.44), 0.06, coat=0.8), 'scent3': lambda: flat('ml_scent_clear', (0.74, 0.82, 0.84), 0.05, coat=0.8), 'scent4': lambda: flat('ml_scent_navy', (0.03, 0.07, 0.22), 0.06, coat=0.8),
    'glaze0': lambda: flat('ml_glaze_white', (0.88, 0.88, 0.86), 0.12, coat=0.7), 'glaze1': lambda: flat('ml_glaze_teal', (0.05, 0.24, 0.27), 0.14, coat=0.7), 'glaze2': lambda: flat('ml_glaze_blush', (0.66, 0.38, 0.33), 0.14, coat=0.7),
    'plaster': lambda: flat('ml_plaster', (0.86, 0.84, 0.79), 0.7), 'steelw': lambda: flat('ml_steel_white', (0.80, 0.81, 0.80), 0.38, coat=0.2), 'roofglass': lambda: flat('ml_roof_glass', (0.70, 0.84, 0.90), 0.04, alpha=0.16),
    'cream': lambda: flat('ml_cream', (0.80, 0.75, 0.64), 0.42), 'forest': lambda: flat('ml_forest', (0.035, 0.085, 0.07), 0.4), 'ink': lambda: flat('ml_ink', (0.012, 0.018, 0.035), 0.4),
    'tan': cl('tan_leather', (0.42, 0.20, 0.08)), 'burg': cl('burgundy_leather', (0.22, 0.02, 0.04)), 'sky': lambda: flat('ml_sky', (0.10, 0.42, 0.62), 0.5), 'grassy': lambda: flat('ml_grass', (0.10, 0.36, 0.08), 0.8),
    'skin1': lambda: flat('ml_art_skin', (0.30, 0.15, 0.08), 0.6), 'shade': lambda: glow('ml_shade', (1.0, 0.86, 0.62), (1.0, 0.72, 0.40), 0.9),
    'marblek': lambda: pbr('ml_marblek', asset='Marble012', tint=(0.045, 0.045, 0.05), mix=0.9, rough=0.2, normal=0.1, size=512), 'marbler': lambda: pbr('ml_marbler', asset='Marble012', tint=(0.33, 0.11, 0.07), mix=0.88, rough=0.2, normal=0.1, size=512),
})
A = math.radians


def shape(M, pts, m, y=0.0, d=0.004):
    """a flat cut-out (pts x,z) standing `d` proud of y, facing -Y, its edge turned back so it has a thickness"""
    n = len(pts)
    o = loft('sh', [[(x, y, z) for x, z in pts], [(x, y - d, z) for x, z in pts]], M[m], cap_start=False, cap_end=False, closed=True, smooth=False)
    f = C.mesh_obj('f', [(x, y - d, z) for x, z in pts], [tuple(range(n))], M[m])
    if f.data.polygons[0].normal.y > 0: f.data.flip_normals()
    return [o, f]


disc = lambda x, z, r, n=36, a0=0, a1=TAU, rz=None: [(x + r * cos(a0 + (a1 - a0) * k / n), z + (rz or r) * sin(a0 + (a1 - a0) * k / n)) for k in range(n + (0 if a1 - a0 >= TAU - 1e-6 else 1))]


def moulding(M, m, x0, x1, y, z, prof):
    """a run of moulding along X: prof = (out toward -Y, up)"""
    return loft('mo', [[(x, y - a, z + b) for a, b in prof] for x in (x0, x1)], M[m], cap_start=True, cap_end=True, closed=True, smooth=False)


CORN = [(0, 0), (0.02, 0), (0.025, 0.02), (0.04, 0.035), (0.062, 0.07), (0.095, 0.10), (0.105, 0.105), (0.105, 0.135), (0.12, 0.14), (0.12, 0.165), (0, 0.165)]
PLIN = [(0, 0), (0.03, 0), (0.03, 0.09), (0.022, 0.1), (0.016, 0.12), (0, 0.125)]


def limb(M, m, path, n=18, squash=1.0):
    """a sleeve or an arm: rings square to a path in the XZ plane; path = [(x, y, z, radius)], eased between the points"""
    cr = lambda p0, p1, p2, p3, t: 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)
    g = lambda i: path[max(0, min(len(path) - 1, i))]
    q = [tuple(cr(g(i - 1)[c], g(i)[c], g(i + 1)[c], g(i + 2)[c], j / 5) for c in range(4)) for i in range(len(path) - 1) for j in range(5)] + [path[-1]]
    rg = []
    for i, (x, y, z, r) in enumerate(q):
        a, b = q[max(0, i - 1)], q[min(len(q) - 1, i + 1)]
        dx, dz = b[0] - a[0], b[2] - a[2]; l = math.hypot(dx, dz) or 1
        rg.append([(x + r * cos(t) * dz / l, y + r * squash * sin(t), z - r * cos(t) * dx / l) for t in [TAU * k / n for k in range(n)]])
    return loft('lm', rg, M[m], cap_start=True, cap_end=True, closed=True)


def bag(M, m, w=0.3, h=0.21, d=0.12, handle=0.13):
    """a structured handbag: body swelling at the base, a flap with a turn-lock, piping, two rolled handles on rings"""
    n = 30
    sq = lambda q, a, b, e=0.45: (a * math.copysign(abs(cos(q)) ** e, cos(q)), b * math.copysign(abs(sin(q)) ** e, sin(q)))
    rg = []
    for t in [0, 0.04, 0.15, 0.4, 0.7, 0.92, 1.0]:
        k = (1 - 0.14 * t) * (0.93 if t == 0 else 1)
        dd = d / 2 * (1 - 0.45 * t ** 1.4) * (0.9 if t == 0 else 1)
        rg.append([(*sq(TAU * j / n, w / 2 * k, dd), h * t + 0.006) for j in range(n)])
    P = [loft('bg', rg, M[m], cap_start=True, cap_end=True, closed=True)]
    fl = []
    for t in [0, 0.12, 0.3, 0.65, 1.0]:
        z = h * (1.0 - 0.48 * max(0, t - 0.12) / 0.88) + 0.013 * (1 - t)
        y = 0.012 - (d / 2 * 0.62) * min(1, t / 0.12) - 0.02 * max(0, t - 0.12)
        ww = w * 0.43 * (1 if t < 0.65 else 0.86)
        fl.append([(ww * u, y - 0.004 * (1 - u * u), z - (0.02 * (1 - u * u) if t == 1.0 else 0)) for u in [-1 + k / 6 for k in range(13)]])
    o = loft('fl', fl, M[m], closed=False); C.solidify(o, 0.005, 0); P.append(o)
    yf = fl[-1][6][1]
    P += [box(M, 'gold', (0.034, 0.006, 0.024), (0, yf - 0.006, h * 0.55), 0.002, 2), at(turned(M, 'gold', [(0, 0), (0.008, 0), (0.008, 0.008), (0, 0.010)], (0, 0, 0), RX(90), 16), (0, yf - 0.008, h * 0.55))]
    for s in (-1, 1):
        y = s * d * 0.2
        P.append(tube('hd', [(-w * 0.24, y, h * 0.93), (-w * 0.235, y * 1.1, h + handle * 0.6), (0, y * 1.2, h + handle), (w * 0.235, y * 1.1, h + handle * 0.6), (w * 0.24, y, h * 0.93)], radius=0.0065, mat=M[m], res=8, bevel_res=3))
        for x in (-w * 0.24, w * 0.24):
            P.append(tube('rg', [(x + 0.012 * cos(q), y - s * 0.001, h * 0.95 + 0.012 * sin(q)) for q in [TAU * k / 14 for k in range(15)]], radius=0.0022, mat=M['gold'], res=1, bevel_res=2))
    return P


def pump(M, m):
    """a court shoe on a slim heel, heel at +Y, toe at -Y"""
    n = 14
    lift = lambda t: 0.075 * max(0, 1 - t / 0.62) ** 1.25 + 0.004
    wd = lambda t: 0.028 + 0.012 * sin(pi * min(1, max(0, (t - 0.3) / 0.7)) ** 0.8)
    e = lambda t: min(1, min(t, 1 - t) / 0.09 + 0.06) ** 0.5
    y = lambda t: 0.115 - 0.235 * t
    ht = lambda t: (0.052 if t < 0.12 else 0.052 - 0.030 * min(1, (t - 0.12) / 0.4)) if t < 0.72 else 0.022 + 0.014 * sin(pi * (t - 0.72) / 0.28)
    rg = [[(wd(t) * e(t) * math.copysign(abs(cos(a)) ** 0.7, cos(a)), y(t), lift(t) + 0.004 + ht(t) * e(t) ** 0.5 * sin(a) ** 0.8) for a in [pi * k / 12 for k in range(13)]] for t in [i / n for i in range(n + 1)]]
    P = [loft('pu', rg, M[m], cap_start=True, cap_end=True, closed=True)]
    P.append(loft('hl', [[(0.022 * k * cos(q), 0.092 + 0.016 * k * sin(q) + 0.006 * (1 - z / 0.07), z) for q in [TAU * j / 14 for j in range(14)]] for z, k in ((0.0, 0.36), (0.02, 0.34), (0.05, 0.6), (0.078, 1.05))], M[m], cap_start=True, cap_end=True, closed=True))
    return P


# ---------------------------------------------------------------- wall bays
def b_bay(v=0):
    """a fitted wall bay, floor to cornice: a hanging side on two rails, a shelved side lit from above, drawers under, a cornice and plinth"""
    M, P = Lz(), []
    W, H, Dp = 2.5, 3.05, 0.52
    wd, bk = (('walnut', 'forest'), ('cream', 'c_blush'))[v]
    y0 = Dp / 2
    P += [box(M, bk, (W - 0.06, 0.012, H - 0.12), (0, y0 - 0.012, H / 2), 0.001, 1)]
    for x in (-W / 2 + 0.025, 0.0, W / 2 - 0.025):
        P.append(C.rbox('up', (0.05, Dp - 0.03, H - 0.16), (x, 0.0, 0.02 + (H - 0.16) / 2), M[wd], bev=0.006, segs=3))
        # a reeded face on each upright
        for k in (-1, 0, 1): P.append(at(turned(M, 'gold' if k == 0 else wd, [(0, 0), (0.006, 0), (0.006, H - 0.42), (0, H - 0.42)], (0, 0, 0), segs=12), (x + k * 0.014, -Dp / 2 + 0.013, 0.14)))
    P += [moulding(M, wd, -W / 2 - 0.02, W / 2 + 0.02, -Dp / 2 + 0.03, 0.0, PLIN), moulding(M, wd, -W / 2 - 0.03, W / 2 + 0.03, -Dp / 2 + 0.04, H - 0.165, CORN), C.rbox('tp', (W, Dp, 0.05), (0, 0, H - 0.14), M[wd], bev=0.004, segs=2), C.rbox('lid', (W + 0.1, Dp + 0.06, 0.02), (0, -0.02, H + 0.004), M[wd], bev=0.005, segs=2), box(M, 'lit', (W - 0.14, 0.02, 0.014), (0, -Dp / 2 + 0.07, H - 0.175), 0.003, 1)]
    cx = (-W / 4, W / 4)
    hw = W / 2 - 0.075
    # the drawers under both halves: frame-and-panel fronts with cup pulls
    P.append(C.rbox('dt', (W - 0.06, Dp - 0.02, 0.035), (0, 0, 0.62), M[wd], bev=0.006, segs=3))
    for c in cx:
        P.append(C.rbox('cb', (hw, Dp - 0.06, 0.48), (c, 0.01, 0.36), M[wd], bev=0.004, segs=2))
        for i in (-1, 1):
            for j in (0, 1):
                x, z = c + i * hw / 4, 0.245 + j * 0.235
                P += [C.rbox('df', (hw / 2 - 0.014, 0.02, 0.222), (x, -Dp / 2 + 0.032, z), M[wd], bev=0.005, segs=2), C.rbox('dp', (hw / 2 - 0.09, 0.008, 0.15), (x, -Dp / 2 + 0.02, z), M[wd], bev=0.006, segs=2)]
                P.append(at(turned(M, 'gold', [(0.0, 0.0), (0.03, 0.0), (0.028, 0.012), (0.018, 0.02), (0, 0.022)], (0, 0, 0), RX(90), 20), (x, -Dp / 2 + 0.017, z)))
    # the hanging side: a rail on turned brackets, clothes, a hat shelf over
    a = cx[v]; b = cx[1 - v]
    P += [pipe(M, 'gold', [(a - hw / 2, -0.02, 2.12), (a + hw / 2, -0.02, 2.12)], 0.014), C.rbox('hs', (hw, Dp - 0.08, 0.03), (a, 0.01, 2.26), M[wd], bev=0.006, segs=3), box(M, 'lit', (hw - 0.08, 0.012, 0.01), (a, -Dp / 2 + 0.07, 2.24), 0.002, 1)]
    r = R0(40 + v)
    cols = [('c_navy', 'c_grey', 'c_black', 'c_camel'), ('c_white', 'c_blush', 'c_red', 'c_black')][v]
    kw = [dict(L=0.78, coat=True, sleeve=0.58), dict(L=1.12, w=0.18, sleeve=0, dress=True)][v]
    n = 13 if v == 0 else 14
    for k in range(n): P += move(garment(M, cols[k * 4 // n], seed=k + 90 + v * 30, **kw), a - hw / 2 + 0.09 + k * (hw - 0.18) / (n - 1), -0.02, 2.113, r.uniform(-6, 6))
    if v == 0:
        for k in range(3):                                         # fedoras
            x, m = a - 0.36 + k * 0.36, ('c_camel', 'c_black', 'c_grey')[k]
            q = turned(M, m, [(0, 0.115), (0.05, 0.12), (0.078, 0.108), (0.085, 0.06), (0.09, 0.012), (0.12, 0.004), (0.155, 0.012), (0.156, 0.016), (0.12, 0.009), (0.092, 0.006)], (0, 0, 0), segs=40)
            P += [at(q, (x, 0.0, 2.276)), at(turned(M, 'c_black' if m != 'c_black' else 'c_red', [(0.0905, 0.013), (0.0925, 0.014), (0.0895, 0.042), (0.0875, 0.042)], (0, 0, 0), segs=40), (x, 0.0, 2.276))]
    else:
        for k in range(3):                                         # hat boxes
            x = a - 0.36 + k * 0.36
            P += [turned(M, ('c_white', 'c_blush', 'c_black')[k], [(0, 0), (0.145, 0), (0.145, 0.15), (0, 0.15)], (x, 0, 2.276), segs=44), turned(M, 'gold', [(0.15, 0.128), (0.152, 0.13), (0.152, 0.172), (0.146, 0.178), (0, 0.18), ], (x, 0, 2.276), segs=44)]
            P.append(tube('hc', [(x - 0.07, 0, 2.452), (x - 0.05, 0, 2.50), (x + 0.05, 0, 2.50), (x + 0.07, 0, 2.452)], radius=0.005, mat=M['c_black'], res=6, bevel_res=2))
    # the shelved side
    zs = (0.64, 1.10, 1.52, 1.94, 2.36)
    for z in zs[1:]:
        P += [C.rbox('sf', (hw, Dp - 0.08, 0.03), (b, 0.01, z - 0.015), M[wd], bev=0.006, segs=3), box(M, 'lit', (hw - 0.08, 0.012, 0.008), (b, -Dp / 2 + 0.075, z - 0.034), 0.002, 1)]
    if v == 0:
        for k in range(3): P += move(stack(M, [('c_navy', 'c_camel', 'c_white')[k], ('c_grey', 'c_olive', 'c_denim')[k]], 8, 0.29, 0.34, k, 0.03), b - 0.37 + k * 0.37, 0, 0.64)
        for k in range(4): P += [at(q, (b - 0.42 + k * 0.28, 0.02, 1.10), RZ(28)) for q in shoe(M, ('tan', 'c_black', 'burg', 'tan')[k], 'black', 'c_black')]
        for k in range(3): P += move(stack(M, [('c_white', 'c_blush', 'c_grey')[k]], 7, 0.27, 0.33, k + 4, 0.026), b - 0.37 + k * 0.37, 0, 1.52)
        for k in range(2): P += move(bag(M, ('tan', 'c_black')[k], 0.42, 0.27, 0.13, 0.08), b - 0.27 + k * 0.54, 0, 1.94)
        for k in range(3): P += move(stack(M, [('c_denim', 'c_black', 'c_denim')[k]], 6, 0.28, 0.34, k + 8, 0.03), b - 0.37 + k * 0.37, 0, 2.36)
    else:
        for i, z in enumerate((1.10, 1.52, 1.94)):
            for k in range(3): P += move(bag(M, ('tan', 'c_black', 'burg', 'c_white', 'c_camel')[(k + i * 2) % 5], 0.29 if i != 1 else 0.24, 0.20 if i != 1 else 0.17, 0.12, 0.12), b - 0.37 + k * 0.37, 0, z, R0(i * 3 + k).uniform(-14, 14))
        for k in range(4): P += [at(q, (b - 0.42 + k * 0.28 + e * 0.045, 0.0, 0.64), RZ(18)) for e in (-1, 1) for q in pump(M, ('c_red', 'c_black', 'tan', 'c_blush')[k])]
        for k in range(3): P += move(stack(M, [('c_white', 'c_blush', 'c_grey')[k]], 6, 0.28, 0.33, k + 14, 0.028), b - 0.37 + k * 0.37, 0, 2.36)
    return P, ('menswear bay', 'ladies bay')[v], O


def b_bags():
    """a round three-tier display of handbags and court shoes: stone drums rimmed in brass, the top one a glass cloche of perfume height"""
    M, P = Lz(), []
    for r, z0, z1, m in ((0.86, 0.0, 0.46, 'solid'), (0.56, 0.46, 0.82, 'marblek'), (0.27, 0.82, 1.14, 'solid')):
        P += [turned(M, m, [(0, z0), (r - 0.05, z0), (r - 0.05, z0 + 0.05), (r - 0.012, z0 + 0.052), (r - 0.012, z1 - 0.05), (r, z1 - 0.044), (r + 0.004, z1 - 0.02), (r, z1 - 0.004), (r - 0.008, z1), (0, z1)], (0, 0, 0), segs=72), turned(M, 'gold', [(r - 0.05, z0 + 0.05), (r - 0.004, z0 + 0.05), (r - 0.004, z0 + 0.064), (r - 0.05, z0 + 0.064)], (0, 0, 0), segs=72)]
        for k in range(int(r * 58)):                                # fluting
            q = TAU * k / int(r * 58)
            P.append(at(turned(M, m, [(0, 0), (0.017, 0), (0.017, z1 - z0 - 0.125), (0, z1 - z0 - 0.125)], (0, 0, 0), segs=10), ((r - 0.016) * cos(q), (r - 0.016) * sin(q), z0 + 0.066)))
    cs = ('tan', 'c_black', 'burg', 'c_white', 'c_camel', 'c_red', 'c_navy')
    for k in range(7):
        q = TAU * k / 7
        P += move(bag(M, cs[k], 0.28, 0.2, 0.11, 0.12) if k % 2 == 0 else [p for e in (-1, 1) for p in move(pump(M, cs[k]), e * 0.05, 0)], 0.71 * sin(q), -0.71 * cos(q), 0.46, math.degrees(q))
    for k in range(5):
        q = TAU * (k + 0.5) / 5
        P += move(bag(M, cs[(k + 3) % 7], 0.21, 0.15, 0.09, 0.1), 0.41 * sin(q), -0.41 * cos(q), 0.82, math.degrees(q))
    P += move(bag(M, 'burg', 0.31, 0.23, 0.13, 0.14), 0, 0, 1.14)
    return P, 'handbag display', O


# ---------------------------------------------------------------- sport
def b_sforms():
    """two athletic forms on steel stands: a basketball kit with a ball under the arm, a tracksuit"""
    M, P = Lz(), []
    n = 40
    sup = lambda q, a, b, e: (a * math.copysign(abs(cos(q)) ** e, cos(q)), b * math.copysign(abs(sin(q)) ** e, sin(q)))
    ring = lambda x0, z, a, b, w=0, e=0.9, f=9: [(x0 + p[0] * (1 + w * cos(f * q)), p[1] * (1 + w * cos(f * q)), z) for q in [TAU * k / n for k in range(n)] for p in [sup(q, a, b, e)]]
    for s, top, bot, tr in ((-1, 'c_red', 'c_red', False), (1, 'c_navy', 'c_navy', True)):
        x = s * 0.47
        P += [turned(M, 'steel', [(0, 0), (0.2, 0), (0.2, 0.008), (0.19, 0.014), (0, 0.016)], (x, 0, 0), segs=44), pipe(M, 'steel', [(x, 0.0, 0.0), (x, 0.0, 0.92)], 0.012)]
        P.append(loft('nk', [ring(x, z, a, b) for z, a, b in ((1.50, .10, .075), (1.54, .062, .058), (1.60, .055, .055), (1.63, .05, .05))], M['black'], cap_start=True, cap_end=True, closed=True))
        P.append(loft('to', [ring(x, z, a, b, w) for z, a, b, w in ((0.88, .195, .135, .02), (0.96, .185, .128, .02), (1.08, .172, .118, .012), (1.20, .182, .124, .006), (1.33, .205, .135, 0), (1.43, .212, .128, 0), (1.49, .175, .10, 0), (1.525, .085, .072, 0))], M[top], cap_start=True, closed=True))
        P.append(loft('hp', [ring(x, z, a, b, w) for z, a, b, w in ((0.76, .20, .14, .015), (0.84, .19, .135, .01), (0.93, .172, .122, 0))], M[bot], cap_start=True, cap_end=True, closed=True))
        for e in (-1, 1):
            lx = x + e * 0.098
            if not tr:
                P.append(loft('sh', [ring(lx, z, a, b, w, 0.95, 7) for z, a, b, w in ((0.44, .118, .125, .05), (0.52, .114, .124, .045), (0.66, .104, .122, .02), (0.80, .092, .115, 0))], M[bot], cap_start=True, cap_end=True, closed=True))
                P.append(loft('lg', [ring(lx, z, a, b) for z, a, b in ((0.07, .038, .042), (0.12, .036, .04), (0.28, .052, .058), (0.40, .05, .056), (0.50, .066, .072))], M['c_white'], cap_start=True, cap_end=True, closed=True))
                P.append(loft('bd', [ring(lx, z, a, b, .05, 0.95, 7) for z, a, b in ((0.437, .1195, .1265), (0.462, .1185, .1258))], M['c_white'], closed=True))
                P.append(limb(M, 'black', [(x + e * 0.10, 0, 1.47, .05), (x + e * 0.17, 0, 1.455, .056), (x + e * 0.225, 0, 1.40, .052), (x + e * 0.262, 0.01, 1.22, .042), (x + e * 0.262, -0.02 - 0.1 * (e > 0), 1.05, .037), (x + e * 0.245, -0.05 - 0.15 * (e > 0), 0.98, .032)]))
            else:
                P.append(loft('lg', [ring(lx, z, a, b, w, 1, 5) for z, a, b, w in ((0.075, .045, .05, .05), (0.10, .062, .068, .05), (0.3, .068, .078, .03), (0.55, .08, .092, .02), (0.80, .094, .115, 0))], M[bot], cap_start=True, cap_end=True, closed=True))
                P.append(tube('st', [(lx + e * 0.064, 0, 0.11), (lx + e * 0.070, 0, 0.3), (lx + e * 0.082, 0, 0.55), (lx + e * 0.094, 0, 0.78)], radius=0.007, mat=M['white'], res=6, bevel_res=2))
                P += [limb(M, top, [(x + e * 0.08, 0, 1.478, .055), (x + e * 0.16, 0, 1.462, .066), (x + e * 0.222, 0, 1.40, .066), (x + e * 0.255, 0.012, 1.25, .058), (x + e * 0.272, 0.0, 1.08, .052), (x + e * 0.275, -0.025, 0.93, .045), (x + e * 0.273, -0.03, 0.90, .036)]), limb(M, 'black', [(x + e * 0.273, -0.03, 0.91, .03), (x + e * 0.272, -0.034, 0.86, .034), (x + e * 0.268, -0.045, 0.79, .026), (x + e * 0.264, -0.052, 0.745, .012)], squash=0.62)]
            P += [at(q, (lx, -0.03, 0.0), None) for q in shoe(M, *(UPS[0] if not tr else UPS[4]), high=not tr)]
        if not tr:
            P += ball(M, 'ballo', 0.119, x + 0.33, -0.02, 1.02)
            P += [T(M, 'EMPIRE', 0.06, 'white', x, 1.375, -0.139, depth=0.003), T(M, '23', 0.17, 'white', x, 1.215, -0.133, depth=0.003)]
        else:
            P += [tube('zp', [(x, -0.107, 1.49), (x, -0.137, 1.40), (x, -0.127, 1.2), (x, -0.121, 1.08), (x, -0.137, 0.89)], radius=0.005, mat=M['white'], res=8, bevel_res=2), loft('cl', [ring(x, z, a, b) for z, a, b in ((1.49, .092, .078), (1.53, .078, .072), (1.565, .072, .068), (1.565, .064, .06), (1.53, .066, .062))], M[top], closed=True), T(M, 'EMPIRE', 0.034, 'white', x + 0.085, 1.33, -0.1335, depth=0.003)]
    return P, 'athletic forms', O


def b_track():
    """a sports rail: hoodies and track tops in team colours on a steel frame, shoeboxes and caps on the shelf above"""
    M, P = Lz(), []
    W = 1.7
    for s in (-1, 1):
        P += leg(M, 'steel', s * W / 2, -0.26, 0, 1.44) + leg(M, 'steel', s * W / 2, 0.26, 0, 1.44)
        P += [pipe(M, 'steel', [(s * W / 2, -0.26, z), (s * W / 2, 0.26, z)], 0.013) for z in (0.12, 1.42)]
    P += [pipe(M, 'steel', [(-W / 2, 0, 1.37), (W / 2, 0, 1.37)], 0.015), C.rbox('sh', (W + 0.06, 0.56, 0.03), (0, 0, 1.455), M['black'], bev=0.008, segs=3)]
    for k in range(18):
        m = ('c_red', 'c_white', 'c_navy', 'c_black', 'c_grey', 'c_red')[k // 3]
        P += move(garment(M, m, seed=k + 200, L=0.62, w=0.25, coat=k % 6 < 3, sleeve=0.55), -W / 2 + 0.1 + k * (W - 0.2) / 17, 0, 1.363, R0(k).uniform(-6, 6))
    for k in range(3):
        x = -0.62 + k * 0.34
        for j in range(2 + (k == 1)):
            P += [C.rbox('bx', (0.31, 0.2, 0.105), (x, 0.08, 1.525 + j * 0.122), M[('orange', 'black', 'white')[(k + j) % 3]], bev=0.003, segs=2), C.rbox('ld', (0.316, 0.206, 0.03), (x, 0.08, 1.567 + j * 0.122), M[('black', 'red', 'royal')[(k + j) % 3]], bev=0.003, segs=2)]
    for k in range(3):                                              # caps
        x = 0.36 + k * 0.2
        m = ('c_navy', 'c_red', 'c_black')[k]
        P += [turned(M, m, [(0.088 * cos(a), 0.105 * sin(a)) for a in [pi / 2 * j / 9 for j in range(10)]], (x, 0.05, 1.472), segs=30), turned(M, 'white', [(0, 0), (0.008, 0), (0, 0.006)], (x, 0.05, 1.577), segs=12)]
        o = loft('pk', [[(x + 0.082 * u, 0.05 - 0.088 * math.sqrt(max(0, 1 - (0.9 * u) ** 2)) - d * math.sqrt(max(0, 1 - u * u)), 1.480 - d * 0.16 - 0.018 * u * u) for u in [-1 + j / 6 for j in range(13)]] for d in (-0.01, 0.03, 0.075)], M[m], closed=False); C.solidify(o, 0.004, 0); P.append(o)
    return P, 'team rail', O


def b_hoop():
    """a wall-mounted basketball hoop: a glass board with a painted square, a steel rim and a knotted net"""
    M, P = Lz(), []
    P += [box(M, 'caseglass', (1.8, 0.02, 1.05), (0, 0.1, 0.62), 0.003, 1)]
    for a, b, c, d in ((-0.9, 0.9, 0.095, 0.095), (-0.9, 0.9, 1.145, 1.145)): P.append(C.rbox('fr', (1.86, 0.045, 0.045), (0, 0.1, c), M['steel'], bev=0.008, segs=3))
    for x in (-0.905, 0.905): P.append(C.rbox('fr', (0.045, 0.045, 1.09), (x, 0.1, 0.62), M['steel'], bev=0.008, segs=3))
    for x in (-0.3, 0.3): P.append(C.rbox('sq', (0.05, 0.004, 0.46), (x, 0.087, 0.53), M['white'], bev=0.0015, segs=1))
    for z in (0.30, 0.76): P.append(C.rbox('sq', (0.65, 0.004, 0.05), (0, 0.087, z), M['white'], bev=0.0015, segs=1))
    P += [C.rbox('mt', (0.22, 0.03, 0.2), (0, 0.075, 0.28), M['orange'], bev=0.006, segs=3)]
    for x in (-0.6, 0.6): P += [pipe(M, 'steel', [(x, 0.12, 0.25), (x, 0.5, 0.1)], 0.024), pipe(M, 'steel', [(x, 0.12, 0.98), (x, 0.5, 0.98)], 0.024)]
    ry = -0.29
    P.append(tube('rim', [(0.229 * cos(a), ry + 0.229 * sin(a), 0.33) for a in [TAU * k / 40 for k in range(41)]], radius=0.0095, mat=M['orange'], res=1, bevel_res=4))
    for x in (-0.09, 0.09): P.append(tube('br', [(x, 0.07, 0.24), (x * 1.2, -0.03, 0.27), (x * 1.3, ry + 0.205, 0.322)], radius=0.009, mat=M['orange'], res=6, bevel_res=3))
    lv = [(0.33, .225), (0.25, .195), (0.17, .165), (0.09, .145), (0.02, .135), (-0.06, .14)]
    for k in range(12):
        for d in (-1, 1): P.append(tube('nt', [(r * cos(TAU * (k + d * i / 2) / 12), ry + r * sin(TAU * (k + d * i / 2) / 12), z) for i, (z, r) in enumerate(lv)], radius=0.0032, mat=M['white'], res=2, bevel_res=1))
    return P, 'basketball hoop', O


# ---------------------------------------------------------------- toys
def b_ttable():
    """a play table: a wooden railway looping through a painted country, an engine with three wagons, a block castle, a tunnel hill, trees"""
    M, P = Lz(), []
    W, Dp, z = 2.1, 1.3, 0.52
    P += [C.rbox('tp', (W, Dp, 0.05), (0, 0, z - 0.03), M['maple'], bev=0.012, segs=3), C.rbox('gr', (W - 0.1, Dp - 0.1, 0.006), (0, 0, z - 0.004), M['grassy'], bev=0.002, segs=1)]
    for s, (w, d, x, y) in enumerate(((W, 0.04, 0, -Dp / 2 + 0.02), (W, 0.04, 0, Dp / 2 - 0.02), (0.04, Dp - 0.08, -W / 2 + 0.02, 0), (0.04, Dp - 0.08, W / 2 - 0.02, 0))): P.append(C.rbox('rm', (w, d, 0.075), (x, y, z + 0.012), M[('red', 'red', 'yellow', 'yellow')[s]], bev=0.012, segs=3))
    for sx in (-1, 1):
        for sy in (-1, 1): P.append(turned(M, ('red', 'yellow', 'sky', 'lime2')[(sx > 0) + 2 * (sy > 0)], [(0, 0), (0.038, 0), (0.042, 0.01), (0.034, 0.05), (0.05, 0.09), (0.034, 0.13), (0.03, 0.30), (0.05, 0.36), (0.05, z - 0.055), (0, z - 0.055)], (sx * (W / 2 - 0.1), sy * (Dp / 2 - 0.1), 0), segs=30))
    tr = lambda q: (0.76 * math.copysign(abs(cos(q)) ** 0.75, cos(q)), 0.40 * math.copysign(abs(sin(q)) ** 0.75, sin(q)))
    N = 88
    pts = [tr(TAU * k / N) for k in range(N)]
    nor = lambda k: (lambda a, b: ((b[1] - a[1]) / math.hypot(b[0] - a[0], b[1] - a[1]), -(b[0] - a[0]) / math.hypot(b[0] - a[0], b[1] - a[1])))(pts[(k - 1) % N], pts[(k + 1) % N])
    rg = []
    for k in range(N + 1):                                          # the grooved wooden track
        (x, y), (nx, ny) = pts[k % N], nor(k % N)
        rg.append([(x + nx * o, y + ny * o, z + h) for o, h in ((-.042, 0), (-.042, .013), (-.030, .013), (-.030, .008), (-.020, .008), (-.020, .013), (.020, .013), (.020, .008), (.030, .008), (.030, .013), (.042, .013), (.042, 0))])
    P.append(loft('tk', rg, M['maple'], closed=False, smooth=False))
    for k in range(4):                                              # engine and wagons
        i = 60 + k * -5
        (x, y), (nx, ny) = pts[i % N], nor(i % N)
        rz = math.degrees(math.atan2(ny, nx)) + 0
        m = ('red', 'sky', 'yellow', 'lime2')[k]
        Q = [C.rbox('ch', (0.06, 0.118, 0.014), (0, 0, 0.036), M['black'], bev=0.003, segs=2)]
        for sx in (-1, 1):
            for yy in (-0.038, 0.038): Q.append(at(turned(M, 'black', [(0, -0.005), (0.014, -0.005), (0.016, 0), (0.014, 0.005), (0, 0.005)], (0, 0, 0), RY(90), 20), (sx * 0.029, yy, 0.024)))
        if k == 0: Q += [at(turned(M, m, [(0, -0.045), (0.022, -0.045), (0.025, -0.04), (0.025, 0.03), (0, 0.03)], (0, 0, 0), RX(90), 24), (0, -0.012, 0.068)), C.rbox('cb', (0.056, 0.042, 0.066), (0, 0.036, 0.076), M[m], bev=0.005, segs=3), C.rbox('rf', (0.066, 0.054, 0.008), (0, 0.036, 0.113), M['black'], bev=0.003, segs=2), turned(M, 'gold', [(0, 0), (0.007, 0), (0.007, 0.022), (0.013, 0.036), (0, 0.036)], (0, -0.036, 0.088), segs=18), turned(M, 'gold', [(0, 0), (0.008, 0), (0.006, 0.012), (0, 0.014)], (0, -0.006, 0.09), segs=16)]
        else: Q += [C.rbox('wg', (0.058, 0.104, 0.034), (0, 0, 0.06), M[m], bev=0.005, segs=3)] + [turned(M, ('orange', 'maple', 'white')[k - 1], [(0, 0), (0.014, 0.001), (0.018, 0.012), (0.012, 0.024), (0, 0.027)], (u * 0.015, v * 0.024, 0.074), segs=14) for u in (-1, 1) for v in (-1, 0, 1)]
        P += move(Q, x, y, z, rz)
    # the hill with its tunnel, over the track at the far side
    hx, hy = pts[22]
    P.append(loft('hl', [[(hx + a * cos(q), hy + 0.02 + b * sin(q), z + h) for q in [pi * k / 24 for k in range(25)]] for a, b, h in ((0.26, 0.15, 0), (0.25, 0.145, 0.07), (0.20, 0.12, 0.13), (0.12, 0.08, 0.17), (0.02, 0.012, 0.185))], M['grassy'], closed=False))
    ar = [(-0.066, 0), (0.066, 0)] + [(0.066 * cos(a), 0.05 + 0.066 * sin(a)) for a in [pi * k / 14 for k in range(15)]]
    for yy, m in ((hy + 0.012, 'black'),): P += [at(q, (hx, yy, z), None) for q in shape(M, ar, m, 0, 0.004)]
    P += [at(C.rbox('st', (0.024, 0.02, 0.026), (0, 0, 0), M['steel'], bev=0.004, segs=2), (hx + 0.08 * cos(a), hy + 0.008, z + 0.052 + 0.08 * sin(a)), RY(-math.degrees(a))) for a in [pi * k / 9 for k in range(10)]]
    # the block castle in the middle
    cs = ('red', 'yellow', 'sky', 'lime2', 'orange')
    n = 0
    for x in (-0.22, 0.22):
        for y in (-0.11, 0.13):
            for i in range(3): P.append(C.rbox('bk', (0.075, 0.075, 0.075), (x, y, z + 0.039 + i * 0.076), M[cs[n % 5]], bev=0.005, segs=3)); n += 1
            P.append(turned(M, cs[(n + 1) % 5], [(0, 0), (0.05, 0), (0.05, 0.006), (0, 0.095)], (x, y, z + 0.23), segs=30))
    for y in (-0.11, 0.13):
        for i in range(2): P += [C.rbox('bk', (0.115, 0.055, 0.055), (x, y, z + 0.03 + i * 0.056), M[cs[(n + i) % 5]], bev=0.005, segs=3) for x in (-0.12, 0.12)]; n += 1
        P.append(C.rbox('bk', (0.36, 0.06, 0.04), (0, y, z + 0.134), M['maple'], bev=0.005, segs=3))
    for x, y in ((-0.93, 0.5), (0.93, -0.5), (0.45, 0.02), (-0.47, -0.08), (0.95, 0.42), (-0.42, 0.12)): P += [turned(M, 'maple', [(0, 0), (0.026, 0), (0.026, 0.008), (0.009, 0.01), (0.009, 0.05), (0, 0.05)], (x, y, z), segs=16), turned(M, 'lime2', [(0, 0.045), (0.05, 0.05), (0.032, 0.085), (0.04, 0.09), (0.022, 0.125), (0.028, 0.13), (0, 0.18)], (x, y, z), segs=22)]
    return P, 'railway play table', O


def b_bigbear():
    """the big bear who greets you: 1.5 m, sitting on a striped drum with a balloon"""
    M, P = Lz(), []
    P += [turned(M, 'white', [(0, 0), (0.62, 0), (0.62, 0.27), (0, 0.27)], (0, 0, 0), segs=60), turned(M, 'red', [(0.6, 0), (0.645, 0.0), (0.65, 0.02), (0.645, 0.045), (0.6, 0.05)], (0, 0, 0), segs=60), turned(M, 'red', [(0.6, 0.235), (0.645, 0.24), (0.65, 0.262), (0.64, 0.28), (0, 0.285)], (0, 0, 0), segs=60)]
    for k in range(12): P.append(loft('sr', [[(0.6235 * cos(q), 0.6235 * sin(q), z) for q in [TAU * (k + j / 16) / 12 for j in range(9)]] for z in (0.046, 0.237)], M['red'], closed=False)); C.solidify(P[-1], 0.004, 0)
    Q = bear(M, 'c_bear', 1.0)
    import mathutils
    for o in Q: o.matrix_world = mathutils.Matrix.Translation((0, 0.06, 0.28)) @ mathutils.Matrix.Scale(3.9, 4) @ o.matrix_world
    P += Q
    P += [tube('st', [(0.41, -0.18, 0.62), (0.5, -0.16, 1.1), (0.46, -0.1, 1.62)], radius=0.003, mat=M['white'], res=10, bevel_res=2), turned(M, 'sky', [(0, 0), (0.02, 0.004), (0.012, 0.016), (0.07, 0.07), (0.135, 0.19), (0.15, 0.28), (0.12, 0.37), (0.06, 0.41), (0, 0.42)], (0.46, -0.1, 1.6), segs=40)]
    return P, 'the big bear', O


# ---------------------------------------------------------------- electronics
def b_acc():
    """an accessories wall: boxed headphones, speakers, controllers and cables on backlit shelves and hooks"""
    M, P = Lz(), []
    W, H = 2.6, 2.6
    P += [C.rbox('bk', (W, 0.05, H), (0, 0.2, H / 2), M['black'], bev=0.008, segs=3), C.rbox('bs', (W, 0.44, 0.2), (0, 0, 0.1), M['black'], bev=0.01, segs=3), C.rbox('hd', (W, 0.3, 0.26), (0, 0.07, H - 0.13), M['black'], bev=0.012, segs=3), box(M, 'lit', (W - 0.06, 0.012, 0.012), (0, -0.075, H - 0.27), 0.003, 1), T(M, 'SOUND  ·  PLAY  ·  POWER', 0.085, 'cyan', 0, H - 0.13, -0.083, depth=0.004)]
    for s in (-1, 1): P.append(C.rbox('sd', (0.04, 0.42, H - 0.26), (s * (W / 2 - 0.02), 0.01, (H - 0.26) / 2), M['black'], bev=0.006, segs=3))
    zs = (0.22, 0.66, 1.08, 1.5)
    for z in zs[1:]: P += [C.rbox('sh', (W - 0.08, 0.36, 0.022), (0, 0.0, z - 0.011), M['black'], bev=0.005, segs=2), box(M, 'blueglow', (W - 0.1, 0.006, 0.01), (0, -0.183, z - 0.011), 0.002, 1)]
    for k in range(8):                                              # boxed headphones, a window showing them
        x = -1.1 + k * 0.315
        m = ('white', 'black', 'royal', 'white')[k % 4]
        P += [C.rbox('bx', (0.24, 0.11, 0.27), (x, 0, 0.22 + 0.137), M[m], bev=0.004, segs=2), C.rbox('wi', (0.17, 0.004, 0.15), (x, -0.056, 0.375), M['boardbk'], bev=0.001, segs=1), tube('hb', [(x - 0.052, -0.062, 0.35), (x - 0.05, -0.062, 0.41), (x, -0.062, 0.437), (x + 0.05, -0.062, 0.41), (x + 0.052, -0.062, 0.35)], radius=0.006, mat=M['steel'], res=6, bevel_res=2)]
        for s in (-1, 1): P.append(at(turned(M, ('red', 'orange', 'white', 'teal2')[k % 4], [(0, 0), (0.023, 0), (0.021, 0.012), (0, 0.014)], (0, 0, 0), RX(90), 20), (x + s * 0.05, -0.056, 0.335)))
        P.append(T(M, 'VOLTAGE', 0.022, 'txw' if m != 'white' else 'royal', x, 0.262, -0.0565))
    for k in range(6):                                              # speakers: fabric cylinders and a boombox pair
        x = -1.0 + k * 0.4
        if k % 2: P += [turned(M, ('c_black', 'c_grey', 'c_red')[k // 2], [(0, 0), (0.075, 0), (0.085, 0.012), (0.085, 0.2), (0.075, 0.212), (0, 0.212)], (x, 0, 0.66), segs=36), turned(M, 'cyan', [(0.05, 0.2125), (0.056, 0.214), (0.05, 0.2155)], (x, 0, 0.66), segs=32)]
        else:
            P += [_o for _o in [softbox('sp', (0.32, 0.14, 0.17), radius=0.05, step=0.03, mat=M[('c_navy', 'c_black', 'c_olive')[k // 2]], loc=(x, 0, 0.66 + 0.086))]]
            for s in (-1, 1): P += [at(turned(M, 'steel', [(0.05, 0), (0.056, 0.004), (0.05, 0.008), (0.028, 0.0), (0, 0.008)], (0, 0, 0), RX(90), 30), (x + s * 0.082, -0.068, 0.746))]
            P.append(tube('hd', [(x - 0.12, 0, 0.82), (x - 0.1, 0, 0.875), (x + 0.1, 0, 0.875), (x + 0.12, 0, 0.82)], radius=0.008, mat=M['steel'], res=6, bevel_res=3))
    for k in range(7):                                              # controllers on little stands
        x, m = -1.05 + k * 0.35, ('white', 'black', 'red', 'royal', 'white', 'purple', 'black')[k]
        pr = [(0.0, 0.032), (0.045, 0.036), (0.075, 0.03), (0.088, 0.0), (0.094, -0.045), (0.08, -0.068), (0.062, -0.06), (0.045, -0.022), (0.0, -0.016)]
        ol = pr + [(-a, b) for a, b in reversed(pr[1:-1])]
        Q = [loft('ct', [[(a * f, y, b * f) for a, b in ol] for y, f in ((0.018, 0.9), (0.010, 1), (-0.010, 1), (-0.018, 0.9))], M[m], cap_start=True, cap_end=True, closed=True)]
        for s in (-1, 1): Q.append(at(turned(M, 'black', [(0, 0), (0.006, 0), (0.006, 0.008), (0.012, 0.012), (0.011, 0.016), (0, 0.014)], (0, 0, 0), RX(90), 18), (s * 0.026, -0.016, -0.004)))
        for a in range(4): Q.append(at(turned(M, ('lime2', 'red', 'sky', 'yellow')[a], [(0, 0), (0.0055, 0), (0.0045, 0.003), (0, 0.0035)], (0, 0, 0), RX(90), 12), (0.056 + 0.011 * cos(a * pi / 2), -0.0165, 0.012 + 0.011 * sin(a * pi / 2))))
        P += [at(q, (x, -0.02, 1.08 + 0.115), RX(-18)) for q in Q] + [C.rbox('sd', (0.09, 0.09, 0.012), (x, 0, 1.086), M['steel'], bev=0.003, segs=2), at(C.rbox('sb', (0.05, 0.006, 0.08), (0, 0, 0), M['steel'], bev=0.002, segs=1), (x, 0.012, 1.122), RX(-18))]
    for k in range(8):                                              # small boxed kit
        x = -1.1 + k * 0.315
        for j in range(1 + k % 3): P += [C.rbox('sb', (0.2, 0.16, 0.07), (x, 0, 1.5 + 0.036 + j * 0.0715), M[('white', 'royal', 'black', 'teal2')[(k + j) % 4]], bev=0.003, segs=2), T(M, ('POWER 20K', 'CHARGE', 'LINK', 'BEAM')[(k + j) % 4], 0.024, 'royal' if (k + j) % 4 == 0 else 'txw', x, 1.536 + j * 0.0715, -0.0805)]
    for r in range(2):                                              # cables and cases on hooks
        for k in range(12):
            x, z = -1.12 + k * 0.204, 2.24 - r * 0.27
            P += [pipe(M, 'steel', [(x, 0.175, z), (x, 0.03, z + 0.006)], 0.0035)]
            m = ('white', 'black', 'red', 'royal', 'orange', 'teal2')[(k + r) % 6]
            if (k // 3 + r) % 2: P += [C.rbox('cs', (0.085, 0.012, 0.165), (x, 0.055 + j * 0.02, z - 0.085), M[m], bev=0.005, segs=3) for j in range(3)]
            else: P += [tube('cb', [(x + 0.036 * cos(q) * (1 - 0.0 * q), 0.05 + 0.0012 * q * 4, z - 0.075 + 0.05 * sin(q)) for q in [TAU * 3 * j / 48 for j in range(49)]], radius=0.0032, mat=M[m], res=1, bevel_res=2), C.rbox('cd', (0.09, 0.002, 0.04), (x, 0.045, z - 0.012), M['white'], bev=0.0006, segs=1)]
    return P, 'accessories wall', O


# ---------------------------------------------------------------- pictures on the walls
def b_art(v=0):
    """a big framed graphic for a shop's wall, cut in layers"""
    M, P = Lz(), []
    W, H = (2.2, 1.5) if v != 1 else (2.6, 1.3)
    fr = ('gold', 'black', 'gold', 'black', 'maple')[v]
    bg = ('forest', 'boardbk', 'ink', 'ballo', 'sky')[v]
    for s in (-1, 1): P += [C.rbox('fr', (W + 0.1, 0.05, 0.05), (0, 0, s * (H / 2 + 0.02)), M[fr], bev=0.012, segs=3), C.rbox('fr', (0.05, 0.05, H), (s * (W / 2 + 0.02), 0, 0), M[fr], bev=0.012, segs=3)]
    P.append(C.rbox('bg', (W, 0.012, H), (0, 0.008, 0), M[bg], bev=0.001, segs=1))
    laid = [0]

    def S(pts, m, k=0):                                             # each cut-out lies a hair proud of the one before: two at one depth fight where they overlap (black slivers)
        laid[0] += 1; P.extend(shape(M, pts, m, 0.002 - k * 0.003, 0.003 + laid[0] * 0.00002))

    def spline(pts, n=8, closed=False):                             # a smooth line through the points
        m, out = len(pts), []
        g = (lambda i: pts[i % m]) if closed else (lambda i: pts[min(m - 1, max(0, i))])
        for i in range(m if closed else m - 1):
            a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
            for j in range(n):
                t = j / n
                out.append(tuple(0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3) for q in range(len(b))))
        return out if closed else out + [pts[-1]]

    def ribbon(path, n=7, cut=False):                               # (x, z, half-width) along a limb -> one outline, round ends unless cut
        q = spline(path, n); L, R = [], []
        for i, (x, z, w) in enumerate(q):
            a, b = q[max(0, i - 1)], q[min(len(q) - 1, i + 1)]; l = math.hypot(b[0] - a[0], b[1] - a[1]) or 1; nx, nz = -(b[1] - a[1]) / l, (b[0] - a[0]) / l
            L.append((x + nx * w, z + nz * w)); R.append((x - nx * w, z - nz * w))
        def end(c, frm, w): h = math.atan2(frm[1] - c[1], frm[0] - c[0]); return [] if cut else [(c[0] + w * cos(h - pi * j / 8), c[1] + w * sin(h - pi * j / 8)) for j in range(1, 8)]
        return L + end(q[-1], L[-1], q[-1][2]) + R[::-1] + end(q[0], R[0], q[0][2])

    def puff(cs, base=None):                                        # one outline round several discs (a cloud, a tree's crown)
        cx, cz = sum(c[0] for c in cs) / len(cs), sum(c[1] for c in cs) / len(cs); out = []
        for j in range(96):
            q = TAU * j / 96; dx, dz, far = cos(q), sin(q), 0
            for x, z, rr in cs:
                ox, oz = x - cx, z - cz; b = ox * dx + oz * dz; e = b * b - (ox * ox + oz * oz - rr * rr)
                if e > 0: far = max(far, b + math.sqrt(e))
            zz = cz + dz * far; out.append((cx + dx * far, max(base, zz) if base is not None else zz))
        return out
    rect = lambda x, z, w, h: [(x - w / 2, z - h / 2), (x + w / 2, z - h / 2), (x + w / 2, z + h / 2), (x - w / 2, z + h / 2)]
    if v == 0:                                                      # tailoring: a coat, a tape, the crown
        S(disc(-0.45, 0.0, 0.62), 'c_camel', 0)
        S([(-0.86, -0.75), (-0.80, -0.1), (-0.76, 0.26), (-0.62, 0.40), (-0.55, 0.46), (-0.35, 0.46), (-0.28, 0.40), (-0.14, 0.26), (-0.10, -0.1), (-0.04, -0.75)], 'c_navy', 1)
        S([(-0.55, 0.46), (-0.45, 0.02), (-0.35, 0.46)], 'c_white', 2); S([(-0.475, 0.40), (-0.425, 0.40), (-0.41, 0.12), (-0.45, 0.05), (-0.49, 0.12)], 'c_red', 3)
        S([(-0.62, 0.40), (-0.55, 0.47), (-0.445, 0.02), (-0.45, -0.75), (-0.47, -0.75), (-0.47, -0.02), (-0.60, 0.16), (-0.55, 0.22), (-0.66, 0.24)], 'ink', 3); S([(-0.28, 0.40), (-0.35, 0.47), (-0.455, 0.02), (-0.30, 0.16), (-0.35, 0.22), (-0.24, 0.24)], 'ink', 3)
        for z in (-0.15, -0.33, -0.51): S(disc(-0.42, z, 0.016, 16), 'gold', 4)
        S([(-0.72, 0.02), (-0.62, 0.02), (-0.62, 0.035), (-0.72, 0.035)], 'ink', 3); S([(-0.70, 0.03), (-0.64, 0.03), (-0.65, 0.09), (-0.69, 0.08)], 'c_white', 3)
        P += [T(M, 'CUT TO', 0.2, 'gold', 0.5, 0.3, -0.004, depth=0.008), T(M, 'LAST', 0.34, 'gold', 0.5, -0.02, -0.004, depth=0.008), T(M, 'CROWN & THREAD  ·  WESTGATE', 0.055, 'white', 0.5, -0.36, -0.004, depth=0.004)]
        S([(0.34, 0.50), (0.66, 0.50), (0.69, 0.66), (0.58, 0.58), (0.50, 0.70), (0.42, 0.58), (0.31, 0.66)], 'gold', 1)
    elif v == 1:                                                    # the sneaker in speed lines
        for k in range(9): S([(-1.3, -0.5 + k * 0.12), (0.1 + 0.09 * k % 0.5, -0.5 + k * 0.12), (0.06 + 0.09 * k % 0.5, -0.47 + k * 0.12), (-1.3, -0.47 + k * 0.12)], ('orange', 'red', 'orange')[k % 3], 0)
        S(disc(0.62, 0.05, 0.52, 48), 'orange', 1)
        so = [(-0.52, -0.36), (0.98, -0.36), (1.08, -0.30), (1.06, -0.22), (0.96, -0.20), (-0.50, -0.20), (-0.56, -0.26)]
        S(so, 'white', 2)
        S([(-0.50, -0.20), (-0.55, 0.10), (-0.50, 0.26), (-0.42, 0.30), (-0.30, 0.22), (-0.12, 0.27), (0.02, 0.34), (0.12, 0.30), (0.42, 0.02), (0.72, -0.06), (0.95, -0.10), (1.05, -0.20)], 'red', 3)
        S([(-0.50, -0.20), (-0.54, 0.06), (-0.28, 0.02), (-0.18, -0.20)], 'white', 4); S([(0.66, -0.20), (0.74, -0.065), (0.95, -0.10), (1.05, -0.20)], 'white', 4)
        S([(-0.24, -0.06), (0.36, 0.05), (0.52, -0.02), (0.02, -0.14), (-0.12, -0.13)], 'black', 5)
        for k in range(5): S([(0.06 + k * 0.075, 0.27 - k * 0.062), (0.16 + k * 0.075, 0.35 - k * 0.062), (0.175 + k * 0.075, 0.33 - k * 0.062), (0.075 + k * 0.075, 0.25 - k * 0.062)], 'white', 5)
        for k in range(14): S(rect(-0.46 + k * 0.11, -0.335, 0.05, 0.03), 'black', 3)
        P += [T(M, 'RUN THE CITY', 0.17, 'white', -0.62, 0.45, -0.004, depth=0.006), T(M, 'SOLE DISTRICT', 0.07, 'orange', -0.98, -0.52, -0.004, depth=0.004)]
    elif v == 2:                                                    # a cut stone, its facets, rays of light
        for k in range(18):
            a = TAU * k / 18
            S([(0, 0), (1.05 * cos(a - 0.03), min(0.74, max(-0.74, 1.05 * sin(a - 0.03)))), (1.05 * cos(a + 0.03), min(0.74, max(-0.74, 1.05 * sin(a + 0.03))))], 'royal', 0)
        t = [(-0.32, 0.34), (-0.16, 0.34), (0, 0.34), (0.16, 0.34), (0.32, 0.34)]; g = [(-0.52, 0.12), (-0.25, 0.12), (0, 0.12), (0.25, 0.12), (0.52, 0.12)]; b = (0, -0.46)
        F = [([t[0], g[0], g[1]], 'cyan'), ([t[0], t[1], g[1]], 'white'), ([t[1], t[2], g[2], g[1]], 'sky'), ([t[2], t[3], g[3], g[2]], 'white'), ([t[3], t[4], g[3]], 'cyan'), ([t[4], g[4], g[3]], 'white'), ([g[0], g[1], b], 'sky'), ([g[1], g[2], b], 'white'), ([g[2], g[3], b], 'cyan'), ([g[3], g[4], b], 'sky')]
        for q, m in F:
            c = (sum(p[0] for p in q) / len(q), sum(p[1] for p in q) / len(q))
            S([(c[0] + (x - c[0]) * 0.955, c[1] + (z - c[1]) * 0.955) for x, z in q], m, 1)
        P += [T(M, 'REGALIA', 0.12, 'gold', 0, -0.6, -0.004, depth=0.008), T(M, 'FOR THE ONES WHO MADE IT', 0.05, 'white', 0, 0.58, -0.004, depth=0.004)]
    elif v == 3:                                                    # a player going up over the rim
        for a in [A(38 + q * 14) for q in range(11)]: S([(0.52 + 0.56 * cos(a - 0.035), 0.10 + 0.56 * sin(a - 0.035)), (0.52 + 0.56 * cos(a + 0.035), 0.10 + 0.56 * sin(a + 0.035)), (0.52 + 0.68 * cos(a + 0.02), min(0.74, 0.10 + 0.68 * sin(a + 0.02))), (0.52 + 0.68 * cos(a - 0.02), min(0.74, 0.10 + 0.68 * sin(a - 0.02)))][:4], 'yellow', 0)
        S(disc(0.52, 0.10, 0.52, 64), 'yellow', 0)
        # the floor, its boards and the lane
        S([(-1.1, -0.75), (1.1, -0.75), (1.1, -0.50), (-1.1, -0.60)], 'black', 0)
        for x in (-0.9, -0.5, -0.1, 0.3, 0.7): S([(x, -0.75), (x + 0.012, -0.75), (x * 0.86 + 0.09, -0.555), (x * 0.86 + 0.084, -0.555)], 'c_grey', 1)
        # backboard, rim and net
        S([(0.98, 0.16), (1.09, 0.13), (1.09, 0.72), (0.98, 0.69)], 'white', 1); S([(1.0, 0.27), (1.075, 0.255), (1.075, 0.50), (1.0, 0.49)], 'red', 2); S([(1.012, 0.29), (1.063, 0.28), (1.063, 0.478), (1.012, 0.47)], 'white', 3)
        S(ribbon([(0.98, 0.262, 0.012), (0.80, 0.262, 0.012), (0.63, 0.262, 0.012)]), 'red', 4)
        nt = lambda u, t: (0.80 + (u - 0.5) * (0.32 - 0.15 * t), 0.25 - 0.25 * t)
        for k in range(7):
            for d in (1, -1):
                z = [nt(min(1, max(0, k / 6 + d * t * 0.34)), t) for t in (0, 0.25, 0.5, 0.75, 1)]; S(ribbon([(x, y, 0.0036) for x, y in z], 4), 'white', 3 if d > 0 else 4)
        # him: far arm and far leg first, then the body, then the near side
        S(ribbon([(-0.13, 0.27, .058), (-0.24, 0.225, .062), (-0.345, 0.155, .044), (-0.33, 0.07, .046), (-0.265, -0.045, .029)]), 'skin1', 1)
        S(ribbon([(-0.265, -0.045, .030), (-0.235, -0.085, .036), (-0.205, -0.105, .026)]), 'skin1', 1)
        for k in range(3): S(ribbon([(-0.225 + k * 0.012, -0.075 - k * 0.012, .011), (-0.19 + k * 0.008, -0.115 - k * 0.012, .010), (-0.195 + k * 0.004, -0.14 - k * 0.008, .008)]), 'skin1', 1)
        S(ribbon([(-0.10, -0.12, .100), (-0.21, -0.22, .098), (-0.315, -0.315, .064), (-0.42, -0.325, .067), (-0.545, -0.375, .034), (-0.60, -0.40, .030)]), 'skin1', 1)
        S(ribbon([(-0.475, -0.347, .055), (-0.535, -0.371, .042), (-0.60, -0.40, .036)]), 'white', 2)
        S(spline([(-0.575, -0.355), (-0.60, -0.345), (-0.655, -0.385), (-0.70, -0.46), (-0.745, -0.545), (-0.74, -0.575), (-0.70, -0.575), (-0.655, -0.51), (-0.60, -0.452), (-0.565, -0.42)], 5, True), 'red', 3)
        S(spline([(-0.655, -0.385), (-0.70, -0.46), (-0.745, -0.545), (-0.762, -0.578), (-0.735, -0.590), (-0.70, -0.575), (-0.728, -0.555), (-0.688, -0.468)], 4, True), 'white', 4)
        S(ribbon([(0.03, -0.13, .102), (0.15, -0.19, .100), (0.275, -0.245, .068), (0.27, -0.34, .068), (0.215, -0.47, .035), (0.195, -0.525, .030)]), 'skin1', 2)
        S(ribbon([(0.235, -0.415, .054), (0.21, -0.475, .041), (0.195, -0.525, .036)]), 'white', 3)
        S(spline([(0.150, -0.485), (0.158, -0.545), (0.160, -0.600), (0.20, -0.606), (0.29, -0.600), (0.355, -0.590), (0.362, -0.566), (0.31, -0.545), (0.255, -0.520), (0.240, -0.488)], 5, True), 'red', 4)
        S(spline([(0.156, -0.588), (0.158, -0.616), (0.25, -0.619), (0.35, -0.610), (0.366, -0.590), (0.28, -0.598)], 5, True), 'white', 5)
        S(ribbon([(0.195, -0.565, .010), (0.245, -0.562, .012), (0.30, -0.575, .005)]), 'white', 5)
        S(ribbon([(0.005, 0.34, .046), (0.02, 0.42, .040)]), 'skin1', 2)
        S(spline([(-0.155, 0.31), (-0.09, 0.372), (-0.045, 0.375), (0.0, 0.325), (0.055, 0.378), (0.10, 0.372), (0.165, 0.335), (0.125, 0.22), (0.135, 0.08), (0.145, -0.10), (0.0, -0.13), (-0.17, -0.09), (-0.155, 0.06), (-0.135, 0.20)], 6, True), 'white', 3)
        S(spline([(-0.155, 0.31), (-0.132, 0.33), (-0.112, 0.20), (-0.132, 0.06), (-0.145, -0.095), (-0.17, -0.09), (-0.155, 0.06), (-0.135, 0.20)], 5, True), 'red', 4)
        for q in ([(-0.02, 0.02, .004), (0.05, -0.02, .006), (0.125, -0.025, .002)], [(-0.09, -0.01, .003), (-0.04, -0.05, .006), (0.03, -0.075, .002)], [(0.115, 0.27, .003), (0.07, 0.24, .005), (0.045, 0.235, .002)]): S(ribbon(q, 5), 'c_grey', 4)
        S(spline([(-0.175, -0.075), (0.0, -0.105), (0.148, -0.085), (0.205, -0.10), (0.268, -0.165), (0.215, -0.30), (0.10, -0.285), (0.005, -0.205), (-0.035, -0.225), (-0.155, -0.375), (-0.255, -0.345), (-0.315, -0.235), (-0.22, -0.13)], 6, True), 'red', 5)
        S(ribbon([(-0.17, -0.082, .012), (0.0, -0.112, .013), (0.146, -0.092, .012)]), 'white', 6)
        for q in ([(0.235, -0.135, .013), (0.225, -0.21, .012), (0.185, -0.285, .010)], [(-0.275, -0.20, .013), (-0.235, -0.28, .012), (-0.185, -0.355, .010)]): S(ribbon(q, 6), 'white', 6)
        for q in ([(-0.02, -0.13, .003), (-0.035, -0.17, .006), (-0.03, -0.215, .002)], [(0.05, -0.15, .003), (0.12, -0.19, .006), (0.175, -0.19, .002)]): S(ribbon(q, 5), 'black', 6)
        # head: jaw, ear, brow, headband, short hair with a taper
        S(spline([(-0.052, 0.555), (-0.058, 0.49), (-0.030, 0.425), (0.015, 0.388), (0.062, 0.385), (0.092, 0.410), (0.100, 0.440), (0.116, 0.462), (0.100, 0.490), (0.100, 0.550), (0.040, 0.590)], 6, True), 'skin1', 4)
        S(spline([(-0.066, 0.500), (-0.076, 0.565), (-0.045, 0.625), (0.020, 0.643), (0.080, 0.618), (0.104, 0.560), (0.060, 0.565), (0.0, 0.560), (-0.028, 0.530), (-0.036, 0.480), (-0.052, 0.462)], 6, True), 'black', 5)
        S(ribbon([(-0.062, 0.530, .016), (0.02, 0.548, .017), (0.104, 0.540, .015)]), 'red', 6); S(spline([(-0.022, 0.515), (-0.036, 0.490), (-0.024, 0.462), (-0.008, 0.476), (-0.006, 0.505)], 5, True), 'skin1', 6)
        S(ribbon([(0.058, 0.510, .004), (0.092, 0.508, .003)]), 'black', 5); S(disc(0.080, 0.492, 0.0075, 14), 'white', 5); S(disc(0.083, 0.492, 0.0045, 12), 'black', 6); S(ribbon([(0.066, 0.424, .003), (0.094, 0.428, .003)]), 'black', 5)
        # the near arm, up, and the ball on his fingertips
        S(disc(0.590, 0.625, 0.098, 48), 'orange', 3)
        S(ribbon([(0.115, 0.285, .062), (0.215, 0.365, .064), (0.315, 0.440, .044), (0.395, 0.495, .046), (0.485, 0.560, .028)]), 'skin1', 4); S(ribbon([(0.385, 0.488, .050), (0.415, 0.510, .045)], 4, True), 'white', 5)
        S(ribbon([(0.480, 0.556, .029), (0.515, 0.585, .037), (0.540, 0.602, .030)]), 'skin1', 4)
        for a, b in (((0.530, 0.622), (0.560, 0.676)), ((0.545, 0.612), (0.592, 0.652)), ((0.552, 0.598), (0.604, 0.622)), ((0.545, 0.586), (0.594, 0.590))): S(ribbon([(a[0], a[1], .0125), ((a[0] + b[0]) / 2 - 0.003, (a[1] + b[1]) / 2 + 0.004, .0118), (b[0], b[1], .0095)], 5), 'skin1', 5)
        for q in ([(0.500, 0.665, .003), (0.590, 0.640, .003), (0.682, 0.655, .003)], [(0.628, 0.713, .003), (0.622, 0.625, .003), (0.640, 0.545, .003)], [(0.560, 0.532, .003), (0.610, 0.570, .003), (0.684, 0.600, .003)]): S(ribbon(q, 6), 'black', 4)
        for z, x0, l in ((0.02, -0.98, .42), (-0.06, -0.90, .28), (-0.20, -1.02, .30), (-0.28, -0.94, .16)): S(ribbon([(x0, z, .003), (x0 + l / 2, z - 0.004, .009), (x0 + l, z + 0.004, .002)], 5), 'white', 0)
        P += [T(M, '23', 0.15, 'red', 0.0, 0.10, -0.0125, depth=0.003), T(M, 'NO', 0.30, 'white', -0.76, 0.46, -0.004, depth=0.008), T(M, 'DAYS OFF', 0.145, 'white', -0.735, 0.22, -0.004, depth=0.008), T(M, 'OVERTIME  ·  WESTGATE', 0.06, 'white', -0.62, -0.675, -0.004, depth=0.004)]
    else:                                                           # the toy town
        for q in range(14): a = TAU * q / 14; S([(0.78 + 0.185 * cos(a - 0.09), 0.46 + 0.185 * sin(a - 0.09)), (0.78 + 0.185 * cos(a + 0.09), 0.46 + 0.185 * sin(a + 0.09)), (0.78 + 0.26 * cos(a), 0.46 + 0.26 * sin(a))], 'yellow', 0)
        S(disc(0.78, 0.46, 0.165, 48), 'yellow', 0)
        for x in (0.73, 0.83): S(disc(x, 0.485, 0.013, 18), 'black', 1)
        S(ribbon([(0.705, 0.43, .006), (0.78, 0.39, .008), (0.855, 0.43, .006)]), 'black', 1)
        for cs in (((-0.76, 0.46, .09), (-0.63, 0.51, .13), (-0.48, 0.48, .105), (-0.38, 0.45, .07)), ((0.14, 0.58, .06), (0.23, 0.61, .085), (0.33, 0.585, .065)), ((-0.20, 0.33, .045), (-0.13, 0.35, .06), (-0.06, 0.33, .045))): S(puff(cs, min(c[1] - c[2] * 0.55 for c in cs)), 'white', 0)
        hill = lambda pts: [(-1.1, -0.75), (1.1, -0.75)] + spline(pts, 10)[::-1]
        S(hill([(-1.1, -0.02), (-0.8, 0.07), (-0.4, -0.10), (0.05, 0.03), (0.5, -0.08), (0.85, 0.04), (1.1, -0.04)]), 'teal2', 0)
        S(hill([(-1.1, -0.24), (-0.7, -0.15), (-0.2, -0.24), (0.4, -0.18), (0.8, -0.24), (1.1, -0.16)]), 'lime2', 1)
        S([(-1.1, -0.75), (1.1, -0.75)] + [(1.1, -0.50), (-1.1, -0.50)], 'c_grey', 2)
        for k in range(9): S(rect(-0.98 + k * 0.245, -0.625, 0.12, 0.014), 'white', 3)
        S(rect(0, -0.502, 2.2, 0.018), 'white', 3)
        # a round-topped tree and two firs behind the houses
        def tree(x, z, k, m, fir=False):
            S(rect(x, z + 0.06 * k, 0.03 * k, 0.12 * k), 'c_camel', 2)
            if fir:
                for i, (w, h) in enumerate(((.13, .15), (.105, .14), (.075, .13))): S([(x - w * k, z + (0.09 + i * 0.085) * k), (x + w * k, z + (0.09 + i * 0.085) * k), (x, z + (0.09 + i * 0.085 + h) * k)], m, 2)
            else:
                S(puff([(x - .055 * k, z + .17 * k, .07 * k), (x + .055 * k, z + .17 * k, .07 * k), (x, z + .235 * k, .08 * k)]), m, 2)
                for a, b in ((-.05, .19), (.045, .15), (.01, .25)): S(disc(x + a * k, z + b * k, 0.013 * k, 14), 'red', 3)
        tree(-0.96, -0.30, 1.25, 'forest', True); tree(-0.44, -0.33, 1.0, 'forest'); tree(0.47, -0.30, 1.3, 'forest', True); tree(0.96, -0.32, 1.1, 'forest')
        z0 = -0.47
        for x, w, h, m, rf, dr, kind in ((-0.70, .30, .46, 'red', 'royal', 'yellow', 0), (-0.235, .30, .34, 'yellow', 'red', 'teal2', 1), (0.055, .20, .62, 'purple', 'yellow', 'red', 2), (0.31, .26, .36, 'orange', 'teal2', 'royal', 0)):
            S(rect(x, z0 + h / 2, w, h), m, 3); S(rect(x, z0 + 0.012, w + 0.03, 0.024), 'c_grey', 4)
            t = z0 + h
            if kind == 0:
                S(rect(x + w * 0.27, t + w * 0.36, 0.045, 0.16), m, 2); S(rect(x + w * 0.27, t + w * 0.36 + 0.08, 0.06, 0.02), 'white', 3)
                S([(x - w * .62, t), (x + w * .62, t), (x + w * 0.10, t + w * .66), (x - w * 0.10, t + w * .66)], rf, 4)
                for i in range(1, 4): f = i / 4; S(rect(x, t + w * .66 * f, 2 * w * (.62 - .52 * f) - 0.01, 0.006), 'white', 5)
                S(disc(x, t + w * 0.28, 0.032, 24), 'white', 5); S(disc(x, t + w * 0.28, 0.023, 24), 'sky', 6)
            elif kind == 1:                                             # the corner shop: a scalloped awning and a round pediment
                S(disc(x, t - 0.002, w * 0.32, 32, 0, pi), rf, 4); S(rect(x, t + 0.008, w + 0.05, 0.03), 'white', 5); S(disc(x, t + w * 0.14, 0.024, 20), 'yellow', 5)
            else:                                                       # the clock tower
                S([(x - w * .66, t), (x + w * .66, t), (x, t + 0.21)], rf, 4); S(disc(x, t + 0.215, 0.018, 18), 'red', 5); S(rect(x, t - 0.005, w + 0.05, 0.022), 'white', 5)
                S(disc(x, t - 0.10, 0.066, 36), 'white', 4); S(disc(x, t - 0.10, 0.054, 36), 'yellow', 5); S(ribbon([(x, t - 0.10, .005), (x, t - 0.06, .004)], 3), 'black', 6); S(ribbon([(x, t - 0.10, .005), (x + 0.028, t - 0.112, .004)], 3), 'black', 6)
            S(rect(x, z0 + .075, .082, .15), 'white', 4); S(disc(x, z0 + .15, .041, 20, 0, pi), 'white', 4); S(rect(x, z0 + .072, .062, .142), dr, 5); S(disc(x, z0 + .143, .031, 20, 0, pi), dr, 5); S(disc(x + 0.02, z0 + .075, .006, 12), 'gold', 6)
            for zz in ((z0 + h * .74,) if kind != 2 else (z0 + h * .60, z0 + h * .40)):
                for i in ((-1, 1) if kind != 2 else (0,)):
                    wx = x + i * w * .27; S(rect(wx, zz, .078, .092), 'white', 4); S(rect(wx, zz, .060, .074), 'sky', 5); S(rect(wx, zz, .006, .074), 'white', 6); S(rect(wx, zz, .060, .006), 'white', 6)
                    S(rect(wx, zz - .056, .092, .018), 'c_camel', 5); [S(disc(wx + e, zz - .042, .010, 12), c, 6) for e, c in ((-.026, 'red'), (0, 'yellow'), (.026, 'white'))]
            if kind == 1:
                for i in range(6): xx = x - w / 2 + w * (i + .5) / 6; S([(xx - w / 12, z0 + .235), (xx + w / 12, z0 + .235), (xx + w / 12 * 1.1, z0 + .185)] + disc(xx, z0 + .185, w / 12 * 1.1, 10, 0, -pi)[1:], 'white' if i % 2 else rf, 6)
        for k in range(8): S([(-0.545 + k * 0.032 - .010, z0), (-0.545 + k * 0.032 + .010, z0), (-0.545 + k * 0.032 + .010, z0 + .075), (-0.545 + k * 0.032, z0 + .09), (-0.545 + k * 0.032 - .010, z0 + .075)], 'white', 4)
        S(rect(-0.433, z0 + .05, .25, .010), 'white', 3)
        # the car with somebody's dog in it, and the bus
        cz = -0.585
        S(spline([(0.62, cz - .02), (0.60, cz + .06), (0.66, cz + .095), (0.74, cz + .105), (0.79, cz + .185), (0.95, cz + .185), (1.00, cz + .10), (1.055, cz + .085), (1.06, cz - .02)], 5) + [(0.62, cz - .02)], 'red', 4)
        S(spline([(0.765, cz + .105), (0.80, cz + .165), (0.862, cz + .167), (0.862, cz + .105)], 4), 'white', 5); S(spline([(0.878, cz + .105), (0.878, cz + .167), (0.940, cz + .165), (0.975, cz + .105)], 4), 'white', 5)
        S(disc(0.915, cz + .128, .022, 20), 'c_camel', 6); S(ribbon([(0.900, cz + .145, .008), (0.893, cz + .120, .009)], 4), 'black', 6); S(disc(0.930, cz + .124, .005, 10), 'black', 6)
        S(rect(0.845, cz + .035, .42, .012), 'white', 5); S(disc(0.628, cz + .055, .016, 16), 'yellow', 5); S(rect(0.875, cz + .075, .035, .008), 'white', 5)
        S(rect(-0.56, cz + .085, .56, .19), 'yellow', 4); S(disc(-0.84, cz + .06, .045, 20, pi / 2, 3 * pi / 2, rz=.075), 'yellow', 4)
        for k in range(4): S(rect(-0.735 + k * 0.115, cz + .115, .088, .080), 'white', 5); S(disc(-0.735 + k * 0.115, cz + .100, .022, 20), ('skin1', 'c_camel', 'skin1', 'c_camel')[k], 6); S(disc(-0.735 + k * 0.115, cz + .108, .0235, 16, 0, pi), ('black', 'red', 'orange', 'black')[k], 7)
        S(rect(-0.56, cz + .040, .56, .012), 'black', 5); S(rect(-0.56, cz + .186, .50, .014), 'white', 5)
        for x in (0.715, 0.965, -0.74, -0.40): S(disc(x, cz - .02, .046, 32), 'black', 6); S(disc(x, cz - .02, .026, 24), 'white', 7); S(disc(x, cz - .02, .011, 16), 'c_grey', 8)
        # a kite on its string
        S([(-0.98, 0.20), (-0.92, 0.30), (-0.86, 0.20), (-0.92, 0.06)], 'orange', 1); S([(-0.98, 0.20), (-0.92, 0.30), (-0.92, 0.06)], 'yellow', 2); S(ribbon([(-0.92, 0.06, .0025), (-0.88, -0.02, .0025), (-0.94, -0.10, .0025), (-0.89, -0.17, .0025)]), 'white', 2)
        for x, z, m in ((-0.885, -0.01, 'red'), (-0.935, -0.09, 'purple')): S([(x, z), (x - .025, z + .014), (x - .025, z - .014)], m, 3); S([(x, z), (x + .025, z + .014), (x + .025, z - .014)], m, 3)
        P.append(T(M, 'PLAY ALL DAY', 0.105, 'white', 0.13, -0.69, -0.012, depth=0.008))
    return P, 'shop graphic', O


# ---------------------------------------------------------------- lights, court, cinema, food court, restrooms, books
def b_pend(v=0):
    """hung lights: three brass domes at different heights (0), a two-tier ring chandelier of glass rods (1)"""
    M, P = Lz(), []
    H = 1.5
    if v == 0:
        P += [turned(M, 'gold', [(0, H), (0.3, H), (0.3, H - 0.02), (0.28, H - 0.03), (0, H - 0.032)], (0, 0, 0), segs=48)]
        for k in range(3):
            q = TAU * k / 3 + 0.4
            x, y, z = 0.2 * cos(q), 0.2 * sin(q), 0.0 + k * 0.32
            P += [pipe(M, 'black', [(x, y, z + 0.27), (x, y, H - 0.03)], 0.004), turned(M, 'gold', [(0.0, 0.27), (0.022, 0.268), (0.026, 0.2), (0.05, 0.185), (0.10, 0.15), (0.135, 0.09), (0.15, 0.02), (0.152, 0.0), (0.146, 0.0), (0.13, 0.088), (0.095, 0.143), (0, 0.17)], (x, y, z), segs=44), turned(M, 'lit', [(0, 0.03), (0.035, 0.045), (0.045, 0.08), (0.03, 0.115), (0, 0.13)], (x, y, z), segs=24)]
    else:
        P += [turned(M, 'gold', [(0, H), (0.16, H), (0.16, H - 0.02), (0.05, H - 0.05), (0, H - 0.05)], (0, 0, 0), segs=48), pipe(M, 'gold', [(0, 0, 0.72), (0, 0, H - 0.04)], 0.012)]
        for R, z, n in ((0.62, 0.42, 44), (0.36, 0.12, 26)):
            for s in (-1, 1): P.append(tube('rg', [((R + s * 0.022) * cos(q), (R + s * 0.022) * sin(q), z + 0.2) for q in [TAU * k / 64 for k in range(65)]], radius=0.010, mat=M['gold'], res=1, bevel_res=3))
            P.append(tube('lt', [(R * cos(q), R * sin(q), z + 0.195) for q in [TAU * k / 64 for k in range(65)]], radius=0.013, mat=M['shade'], res=1, bevel_res=2))
            for k in range(n):
                q = TAU * k / n
                P.append(turned(M, 'glass', [(0, -0.02), (0.008, -0.005), (0.0105, 0.01), (0.0105, 0.19), (0, 0.195)], (R * cos(q), R * sin(q), z - 0.02 * (k % 2)), segs=8))
            for k in range(4): q = TAU * (k + 0.5) / 4; P.append(pipe(M, 'gold', [(R * cos(q), R * sin(q), z + 0.2), (0.02 * cos(q), 0.02 * sin(q), 0.86 if R > 0.5 else 0.74)], 0.005))
    return P, ('brass pendants', 'ring chandelier')[v], O


def b_medal():
    """the compass let into the court floor round the fountain: rings of black and red marble, a sixteen-point star, brass strips"""
    M, P = Lz(), []
    R = 2.75
    z = 0.004
    fan = lambda pts, m, h=z: (lambda o: (o.data.flip_normals() if o.data.polygons[0].normal.z < 0 else None, o)[1])(C.mesh_obj('f', [(x, y, h) for x, y in pts], [tuple(range(len(pts)))], M[m]))

    def ring(r0, r1, m, h=z, n=96):
        return loft('r', [[(r * cos(q), r * sin(q), h) for q in [TAU * k / n for k in range(n)]] for r in (r1, r0)], M[m], closed=True)
    for r0, r1, m in ((2.45, 2.72, 'marblek'), (2.05, 2.41, 'solid'), (1.86, 2.03, 'marbler')): P.append(ring(r0, r1, m))
    for r in (2.735, 2.43, 2.04, 1.85): P.append(ring(r - 0.012, r + 0.012, 'gold', z + 0.0012))
    P.append(ring(1.0, 1.84, 'solid', z - 0.001))
    for k in range(32):                                             # a dentil of lozenges in the pale ring
        q = TAU * (k + 0.5) / 32; c, s = cos(q), sin(q)
        P.append(fan([(c * 2.12, s * 2.12), (2.23 * cos(q + 0.045), 2.23 * sin(q + 0.045)), (c * 2.34, s * 2.34), (2.23 * cos(q - 0.045), 2.23 * sin(q - 0.045))], 'marbler' if k % 2 else 'marblek', z + 0.001))
    for k in range(16):
        q = TAU * k / 16; L = (2.7, 2.2, 2.42)[0 if k % 4 == 0 else 2 if k % 2 == 0 else 1] if False else (1.82 if k % 4 == 0 else 1.7 if k % 2 == 0 else 1.52)
        for s, m in ((1, 'marblek'), (-1, 'marbler')):
            P.append(fan([(1.0 * cos(q), 1.0 * sin(q)), (L * cos(q), L * sin(q)), (1.12 * cos(q + s * TAU / 32), 1.12 * sin(q + s * TAU / 32))], m, z + 0.001 + (k % 4 == 0) * 0.0004))
    return P, 'compass floor', O


def b_kiosk():
    """the court's coffee kiosk: a round-ended walnut bar under a striped canopy on brass posts, an espresso machine, a cake dome, cups, a menu"""
    M, P = Lz(), []
    n = 72
    cap = lambda a, r: [(math.copysign(a, cos(q)) + r * cos(q) if abs(cos(q)) > 1e-9 else r * cos(q), r * sin(q)) for q in [TAU * k / n + 1e-4 for k in range(n)]]
    P += [loft('bs', [[(x, y, z) for x, y in cap(0.75, r)] for z, r in ((0, .60), (0.1, .60))], M['black'], closed=True), loft('bd', [[(x, y, z) for x, y in cap(0.75, r)] for z, r in ((0.1, .60), (0.1, .655), (0.12, .66), (0.98, .66), (0.99, .64))], M['walnut'], closed=True)]
    for k, (x, y) in enumerate(cap(0.75, 0.664)): P.append(at(turned(M, 'walnut', [(0, 0), (0.016, 0), (0.016, 0.8), (0, 0.8)], (0, 0, 0), segs=8), (x, y, 0.15)))
    o0, o1 = cap(0.75, 0.72), cap(0.75, 0.30)
    P += [loft('ct', [[(x, y, z) for x, y in q] for q, z in ((o1, 0.99), (cap(0.75, .705), 0.99), (o0, 1.0), (o0, 1.025), (cap(0.75, .71), 1.035), (o1, 1.035), (o1, 0.99))], M['solid'], closed=True, smooth=False), loft('br', [[(x, y, z) for x, y in q] for q, z in ((cap(0.75, .667), 0.12), (cap(0.75, .672), 0.125), (cap(0.75, .672), 0.14), (cap(0.75, .667), 0.145))], M['gold'], closed=True)]
    P.append(C.mesh_obj('fl', [(x, y, 0.985) for x, y in o1], [tuple(range(n))], M['black']))
    if P[-1].data.polygons[0].normal.z < 0: P[-1].data.flip_normals()
    for x in (-0.95, 0.95):
        for y in (-0.38, 0.38): P += [pipe(M, 'gold', [(x, y, 1.03), (x, y, 2.32)], 0.017), turned(M, 'gold', [(0, 0), (0.04, 0), (0.036, 0.012), (0.02, 0.025), (0, 0.025)], (x, y, 1.035), segs=24)]
    # the canopy: a scalloped striped drum with a shallow crown
    for k in range(24):
        q0, q1 = k * 3, k * 3 + 3
        c0, c1 = cap(0.75, 0.78), cap(0.75, 0.80)
        seg = lambda q: [q[j % n] for j in range(q0, q1 + 1)]
        m = 'c_red' if k % 2 else 'c_white'
        lo = [(x, y, 2.18 - 0.05 * sin(pi * i / 3)) for i, (x, y) in enumerate(seg(c1))]
        o = loft('cn', [lo, [(x, y, 2.30) for x, y in seg(c1)], [(x, y, 2.36) for x, y in seg(c0)], [(x * 0.62, y * 0.5, 2.52) for x, y in seg(c0)], [(x * 0.30, y * 0.02, 2.60) for x, y in seg(c0)]], M[m], closed=False); C.solidify(o, 0.006, 0); P.append(o)
    P += [turned(M, 'gold', [(0, 0), (0.05, 0), (0.03, 0.03), (0.045, 0.07), (0.02, 0.11), (0, 0.13)], (0, 0, 2.6), segs=26), box(M, 'lit', (1.5, 0.7, 0.012), (0, 0, 2.285), 0.004, 1)]
    P += [C.rbox('sg', (1.3, 0.03, 0.2), (0, -0.80, 2.36), M['forest'], bev=0.01, segs=3), T(M, 'CROWN COFFEE', 0.115, 'gold', 0, 2.36, -0.817, depth=0.01)]
    # the espresso machine, chrome, two groups, cups warming on top
    P += [at(softbox('em', (0.62, 0.34, 0.2), radius=0.05, step=0.03, mat=M['steel']), (0.42, 0.1, 1.33)), C.rbox('eb', (0.58, 0.34, 0.06), (0.42, 0.08, 1.075), M['steel'], bev=0.012, segs=3), C.rbox('ek', (0.56, 0.12, 0.2), (0.42, 0.2, 1.18), M['black'], bev=0.01, segs=3)]
    for x in (0.28, 0.56): P += [turned(M, 'steel', [(0, 0), (0.034, 0), (0.036, 0.05), (0, 0.05)], (x, -0.0, 1.19), segs=26), pipe(M, 'black', [(x, -0.03, 1.205), (x, -0.17, 1.19)], 0.012), turned(M, 'white', [(0, 0), (0.02, 0), (0.034, 0.05), (0.031, 0.05), (0.018, 0.006), (0, 0.006)], (x, -0.01, 1.105), segs=22), at(turned(M, 'txg', [(0, 0), (0.008, 0), (0, 0.003)], (0, 0, 0), RX(90), 12), (x, -0.072, 1.36))]
    for i in range(5):
        for j in range(2): P.append(turned(M, 'white', [(0, 0), (0.02, 0), (0.034, 0.05), (0.031, 0.05), (0.018, 0.006), (0, 0.006)], (0.2 + i * 0.11, 0.05 + j * 0.1, 1.43), segs=18))
    for s in (0.09, 0.75): P.append(tube('sw', [(s, -0.05, 1.36), (s - 0.02 * (1 if s < 0.4 else -1), -0.11, 1.33), (s - 0.02 * (1 if s < 0.4 else -1), -0.13, 1.15)], radius=0.005, mat=M['steel'], res=6, bevel_res=2))
    P += [turned(M, 'gold', [(0, 0), (0.1, 0), (0.1, 0.008), (0.02, 0.016), (0.016, 0.08), (0.17, 0.09), (0.175, 0.1), (0, 0.102)], (-0.35, -0.05, 1.035), segs=48), turned(M, 'caseglass', [(0.168, 0.0), (0.168, 0.12), (0.13, 0.19), (0.06, 0.225), (0, 0.23)], (-0.35, -0.05, 1.137), segs=44), turned(M, 'gold', [(0, 0), (0.012, 0.0), (0.008, 0.012), (0.014, 0.024), (0, 0.032)], (-0.35, -0.05, 1.366), segs=16)]
    for k in range(6):
        q = TAU * k / 6; P += [turned(M, 'crust', [(0, 0), (0.026, 0), (0.036, 0.032), (0, 0.032)], (-0.35 + 0.095 * cos(q), -0.05 + 0.095 * sin(q), 1.138), segs=18), turned(M, ('meat', 'rose', 'cheese')[k % 3], [(0.04, 0.03), (0.042, 0.042), (0.024, 0.06), (0, 0.066)], (-0.35 + 0.095 * cos(q), -0.05 + 0.095 * sin(q), 1.138), segs=18)]
    P += I.monitor(M, -0.8, 0.12, 1.035, 0.28, 180)
    for k in range(3):
        for i in range(9): P.append(turned(M, 'white', [(0.030, i * 0.012), (0.043, 0.10 + i * 0.012), (0.045, 0.102 + i * 0.012), (0.041, 0.1 + i * 0.012)], (-1.08 + k * 0.0, -0.2 + k * 0.12, 1.037), segs=22))
    return P, 'coffee kiosk', O


def b_rope():
    """four brass posts with velvet ropes, a run of 3.6 m"""
    M, P = Lz(), []
    X = [-1.8, -0.6, 0.6, 1.8]
    for x in X: P.append(turned(M, 'gold', [(0, 0), (0.16, 0), (0.165, 0.012), (0.12, 0.035), (0.04, 0.05), (0.024, 0.07), (0.022, 0.86), (0.034, 0.875), (0.034, 0.93), (0.02, 0.945), (0.036, 0.965), (0.042, 0.995), (0.03, 1.025), (0, 1.036)], (x, 0, 0), segs=40))
    for a, b in zip(X, X[1:]):
        P.append(tube('rp', [(a + 0.05 + (b - a - 0.1) * t, 0, 0.90 - 0.27 * (1 - (2 * t - 1) ** 2)) for t in [k / 14 for k in range(15)]], radius=0.021, mat=M['velvet'], res=3, bevel_res=5))
        for x in (a + 0.05, b - 0.05): P.append(at(turned(M, 'gold', [(0, 0), (0.026, 0), (0.026, 0.05), (0, 0.05)], (0, 0, 0), RY(90 if x < (a + b) / 2 else -90), 20), (x - (0.02 if x < (a + b) / 2 else -0.02), 0, 0.90)))
    return P, 'velvet ropes', O


def b_sconce():
    """a cinema wall light: a fan of ribbed glass in stepped brass"""
    M, P = Lz(), []
    n = 11
    for k in range(n):
        a = -75 + 150 * k / (n - 1)
        h = 0.36 * cos(A(a) * 0.55)
        P.append(at(loft('fn', [[(w * u, -0.05 * math.sqrt(max(0, 1 - u * u)) * t2 + 0.03, z) for u in [-1 + j / 4 for j in range(9)]] for z, w, t2 in ((0.05, 0.012, .5), (h * 0.6, 0.030, .9), (h, 0.036, 1), (h + 0.012, 0.022, .6))], M['shade'], closed=False), (0, 0, 0.12), RY(a * 0.62)))
    for w, d, z0, h in ((0.24, .09, 0.05, .09), (0.17, .115, 0.0, .11), (0.10, .135, -0.08, .15), (0.05, .10, -0.2, .14)):
        P.append(loft('st', [[(w / 2 * cos(q), 0.03 - d * abs(sin(q)) ** 0.8, z) for q in [pi * k / 16 for k in range(17)]] for z in (z0, z0 + 0.008, z0 + h - 0.008, z0 + h)], M['gold'], cap_start=True, cap_end=True, closed=True))
    return P, 'fan sconce', O


def b_booth():
    """a banquette booth for four: channelled leather backs, a stone table on a brass pedestal, a lamp"""
    M, P = Lz(), []
    W = 1.35
    for s in (-1, 1):
        Q = [C.rbox('pl', (W, 0.52, 0.1), (0, 0.02, 0.05), M['black'], bev=0.008, segs=2), C.rbox('bs', (W, 0.6, 0.26), (0, 0, 0.23), M['walnut'], bev=0.012, segs=3), C.rbox('fr', (W + 0.06, 0.075, 1.14), (0, 0.32, 0.57), M['walnut'], bev=0.016, segs=3), at(softbox('se', (W - 0.03, 0.56, 0.15), radius=0.055, step=0.04, mat=M['forest2']), (0, -0.02, 0.42))]
        nc = 9
        for k in range(nc): Q.append(at(softbox('ch', ((W - 0.03) / nc, 0.12, 0.62), radius=0.05, step=0.035, mat=M['forest2']), (-W / 2 + 0.015 + (k + 0.5) * (W - 0.03) / nc, 0.235, 0.79), RX(-6)))
        P += move(Q, 0, s * 0.72, 0, 0 if s > 0 else 180)
    P += [C.rbox('tt', (1.2, 0.72, 0.035), (0, 0, 0.745), M['solid'], bev=0.012, segs=3), C.rbox('te', (1.205, 0.725, 0.01), (0, 0, 0.724), M['gold'], bev=0.003, segs=2), turned(M, 'gold', [(0, 0), (0.24, 0), (0.24, 0.012), (0.06, 0.035), (0.04, 0.07), (0.04, 0.66), (0.1, 0.71), (0, 0.72)], (0, 0, 0), segs=44)]
    P += [turned(M, 'gold', [(0, 0), (0.05, 0), (0.05, 0.008), (0.008, 0.016), (0.007, 0.17), (0, 0.17)], (0.45, 0, 0.762), segs=26), turned(M, 'shade', [(0.075, 0.12), (0.045, 0.215), (0.042, 0.215), (0.072, 0.12)], (0.45, 0, 0.762), segs=30)] + [C.rbox('mn', (0.16, 0.004, 0.23), (0.1, 0.1 * k, 0.88), M['c_red'], bev=0.001, segs=1) for k in (0,)]
    return P, 'booth', O


D.MAKE['forest2'] = cl('green_leather', (0.03, 0.12, 0.08))


def b_tray():
    """the tray station: two bin doors with swing flaps, a rail of trays on top, sauces and napkins"""
    M, P = Lz(), []
    W = 1.5
    P += [C.rbox('pl', (W - 0.06, 0.5, 0.1), (0, 0.02, 0.05), M['black'], bev=0.006, segs=2), C.rbox('bd', (W, 0.58, 1.0), (0, 0, 0.6), M['walnut'], bev=0.02, segs=3), C.rbox('tp', (W + 0.05, 0.64, 0.04), (0, 0, 1.12), M['solid'], bev=0.012, segs=3)]
    for x, t, m in ((-0.5, 'LANDFILL', 'black'), (0.0, 'RECYCLE', 'royal'), (0.5, 'COMPOST', 'olive')):
        P += [C.rbox('dr', (0.45, 0.02, 0.88), (x, -0.294, 0.6), M['walnut'], bev=0.008, segs=3), C.rbox('fp', (0.34, 0.02, 0.2), (x, -0.306, 0.88), M['steel'], bev=0.008, segs=3), C.rbox('hl', (0.28, 0.008, 0.14), (x, -0.318, 0.88), M['steel'], bev=0.003, segs=2), T(M, 'PUSH', 0.035, 'black', x, 0.88, -0.3225), C.rbox('lb', (0.34, 0.006, 0.08), (x, -0.306, 0.68), M[m], bev=0.002, segs=2), T(M, t, 0.04, 'txw', x, 0.68, -0.3095), pipe(M, 'gold', [(x + 0.17, -0.33, 0.36), (x + 0.17, -0.33, 0.52)], 0.007)]
        for z in (0.36, 0.52): P.append(pipe(M, 'gold', [(x + 0.17, -0.33, z), (x + 0.17, -0.3, z)], 0.007))
    for i in range(9): P.append(at(C.rbox('ty', (0.42, 0.32, 0.012), (0, 0, 0), M[('red', 'teal2', 'red')[i % 3]], bev=0.005, segs=3), (-0.45, 0.02, 1.15 + i * 0.016), RZ(R0(i).uniform(-3, 3))))
    for k, m in enumerate(('red', 'yellow', 'meat')): P.append(turned(M, m, [(0, 0), (0.034, 0), (0.036, 0.01), (0.036, 0.13), (0.02, 0.155), (0.008, 0.165), (0.005, 0.2), (0, 0.2)], (0.05 + k * 0.1, 0.0, 1.14), segs=24))
    P += [C.rbox('nb', (0.17, 0.14, 0.17), (0.52, 0.0, 1.226), M['steel'], bev=0.012, segs=3), C.rbox('np', (0.13, 0.004, 0.09), (0.52, -0.071, 1.225), M['black'], bev=0.001, segs=1), loft('nk', [[(0.52 - 0.055, -0.072, 1.21), (0.52 + 0.055, -0.072, 1.21)], [(0.52 - 0.05, -0.098, 1.20), (0.52 + 0.05, -0.098, 1.205)], [(0.52 - 0.045, -0.106, 1.17), (0.52 + 0.047, -0.106, 1.178)]], M['white'], closed=False)]
    return P, 'tray station', O


def b_stalls():
    """a run of four restroom cubicles: laminate partitions on steel feet, a head rail, doors on hinges (two ajar), latches, paper holders and coat hooks inside"""
    M, P = Lz(), []
    pit, dp, n = 1.5, 1.62, 4
    W = pit * n
    z0, h = 0.15, 1.95
    zc = z0 + h / 2
    for k in range(n + 1):
        x = -W / 2 + k * pit
        P.append(C.rbox('pt', (0.028, dp, h), (x, 0, zc), M['teal2'], bev=0.005, segs=3))
        for y in (-dp / 2 + 0.06, dp / 2 - 0.12): P += [pipe(M, 'steel', [(x, y, 0.0), (x, y, z0 + 0.03)], 0.014), turned(M, 'steel', [(0, 0), (0.036, 0), (0.034, 0.008), (0.018, 0.014), (0, 0.014)], (x, y, 0), segs=22)]
        w = 0.32 if 0 < k < n else 0.17
        P.append(C.rbox('pl', (w, 0.03, h), (x + (0.075 if k == 0 else -0.075 if k == n else 0), -dp / 2, zc), M['teal2'], bev=0.005, segs=3))
    P += [C.rbox('hr', (W + 0.05, 0.045, 0.05), (0, -dp / 2, z0 + h + 0.024), M['steel'], bev=0.01, segs=3)]
    for k in range(n):
        x0, x1 = -W / 2 + k * pit + (0.16), -W / 2 + (k + 1) * pit - 0.16
        dw = x1 - x0 - 0.012
        Q = [C.rbox('dr', (dw, 0.028, h - 0.04), (dw / 2, 0, h / 2), M['cream'], bev=0.005, segs=3), C.rbox('lk', (0.075, 0.012, 0.055), (dw - 0.06, -0.02, 0.92), M['steel'], bev=0.005, segs=3), at(turned(M, 'txr' if k == 1 else 'txg', [(0, 0), (0.014, 0), (0.014, 0.002), (0, 0.002)], (0, 0, 0), RX(90), 18), (dw - 0.06, -0.0265, 0.92)), tube('pu', [(dw - 0.06, -0.014, 1.02), (dw - 0.06, -0.05, 1.03), (dw - 0.06, -0.05, 1.17), (dw - 0.06, -0.014, 1.18)], radius=0.007, mat=M['steel'], res=6, bevel_res=3), T(M, str(k + 1), 0.09, 'teal2', dw / 2, 1.55, -0.0145)]
        Q += [C.rbox('hg', (0.035, 0.036, 0.09), (0.0, 0, z), M['steel'], bev=0.006, segs=2) for z in (0.25, 0.95, 1.65)]
        Q += [tube('ch', [(dw / 2, 0.014, 1.62), (dw / 2, 0.05, 1.61), (dw / 2, 0.06, 1.635)], radius=0.006, mat=M['steel'], res=5, bevel_res=3)]
        P += move(Q, x0 + 0.006, -dp / 2, z0 + 0.02, (72, 0, 12, 66)[k])
        P += [at(turned(M, 'white', [(0.02, -0.05), (0.055, -0.05), (0.055, 0.05), (0.02, 0.05)], (0, 0, 0), RX(90), 28), (x1 + 0.16 - 0.08, 0.12, 0.72)), at(turned(M, 'steel', [(0, -0.056), (0.06, -0.056), (0.06, -0.052), (0, -0.052)], (0, 0, 0), RX(90), 28), (x1 + 0.16 - 0.08, 0.12, 0.72)), pipe(M, 'steel', [(x1 + 0.13, 0.12, 0.72), (x1 + 0.08, 0.12, 0.72)], 0.008)]
    return P, 'restroom cubicles', O


def b_bookwall():
    """a wall of books to the cornice: turned pilasters, five shelves, cupboards under, a brass rail and a rolling ladder"""
    M, P = Lz(), []
    W, H, Dp = 2.9, 3.2, 0.4
    r = R0(12)
    P += [box(M, 'forest', (W - 0.04, 0.012, H - 0.1), (0, Dp / 2 - 0.01, H / 2), 0.001, 1), C.rbox('cb', (W, Dp + 0.08, 0.74), (0, -0.04, 0.37), M['walnut'], bev=0.006, segs=3), C.rbox('ct', (W + 0.05, Dp + 0.13, 0.035), (0, -0.05, 0.757), M['walnut'], bev=0.01, segs=3), moulding(M, 'walnut', -W / 2 - 0.02, W / 2 + 0.02, -Dp / 2 - 0.075, 0, PLIN), moulding(M, 'walnut', -W / 2 - 0.04, W / 2 + 0.04, -Dp / 2 + 0.02, H - 0.165, CORN), C.rbox('tp', (W, Dp, 0.12), (0, 0, H - 0.14), M['walnut'], bev=0.004, segs=2), C.rbox('lid', (W + 0.1, Dp + 0.08, 0.02), (0, -0.03, H + 0.004), M['walnut'], bev=0.005, segs=2)]
    bw = W / 3
    for k in range(4):
        x = -W / 2 + k * bw + (0.02 if k == 0 else -0.02 if k == 3 else 0)
        P += [C.rbox('up', (0.04, Dp - 0.01, H - 0.9), (x, 0, 0.77 + (H - 0.9) / 2), M['walnut'], bev=0.005, segs=3)]
        for q in (-0.01, 0.01): P.append(at(turned(M, 'walnut', [(0, 0), (0.0075, 0), (0.0075, H - 1.15), (0, H - 1.15)], (0, 0, 0), segs=10), (x + q, -Dp / 2 + 0.005, 0.86)))
    for k in range(3):
        cx = -W / 2 + (k + 0.5) * bw
        for s in (-1, 1): P += [C.rbox('dr', (bw / 2 - 0.03, 0.022, 0.56), (cx + s * bw / 4, -Dp / 2 - 0.085, 0.43), M['walnut'], bev=0.005, segs=2), C.rbox('dp', (bw / 2 - 0.13, 0.012, 0.44), (cx + s * bw / 4, -Dp / 2 - 0.095, 0.43), M['walnut'], bev=0.009, segs=3), at(turned(M, 'gold', [(0, 0), (0.006, 0), (0.006, 0.012), (0.013, 0.018), (0.011, 0.026), (0, 0.028)], (0, 0, 0), RX(90), 16), (cx + s * 0.035, -Dp / 2 - 0.096, 0.47))]
        for i in range(6):
            z = 0.775 + i * 0.372
            if i: P.append(C.rbox('sh', (bw - 0.04, Dp - 0.05, 0.026), (cx, 0.01, z - 0.013), M['walnut'], bev=0.005, segs=2))
            x = cx - bw / 2 + 0.035
            while x < cx + bw / 2 - 0.05:
                if r.random() < 0.08 and x < cx + bw / 2 - 0.24:    # a flat pile with something on it
                    zz = z
                    for j in range(3): t = r.uniform(.022, .04); P.append(C.rbox('bk', (0.2, 0.15, t), (x + 0.105, 0, zz + t / 2), M[r.choice(('c_red', 'c_navy', 'c_olive', 'c_camel'))], bev=0.004, segs=2)); zz += t
                    x += 0.225; continue
                t, hh, d = r.uniform(.02, .048), r.uniform(.20, .30), r.uniform(.14, .19)
                m = r.choice(('c_red', 'c_navy', 'c_olive', 'c_camel', 'c_black', 'c_grey', 'burg', 'forest2', 'c_white', 'c_denim'))
                if x + t > cx + bw / 2 - 0.03: break
                lean = 0 if r.random() > 0.06 else 7
                bk = loft('bk', [[(sx * t / 2 * (1 if ys > -d / 2 else 0.6), ys, zz) for sx, ys in ((-1, d / 2), (-1, -d / 2 + 0.006), (-1, -d / 2 - 0.001), (1, -d / 2 - 0.001), (1, -d / 2 + 0.006), (1, d / 2))] for zz in (0, hh)], M[m], cap_start=True, cap_end=True, closed=True, smooth=False)
                P.append(at(bk, (x + t / 2, 0.0, z), RY(lean)))
                if t > 0.026 and r.random() < 0.6: P.append(at(C.rbox('gb', (t * 0.72, 0.0012, 0.006), (0, -d / 2 - 0.0012, hh * 0.8), M['gold'], bev=0.0003, segs=1), (x + t / 2, 0.0, z), RY(lean)))
                x += t + 0.0015 + (0.02 if lean else 0)
    P += [pipe(M, 'gold', [(-W / 2, -Dp / 2 - 0.05, 2.62), (W / 2, -Dp / 2 - 0.05, 2.62)], 0.014)] + [pipe(M, 'gold', [(-W / 2 + k * bw, -Dp / 2, 2.62), (-W / 2 + k * bw, -Dp / 2 - 0.05, 2.62)], 0.009) for k in range(4)]
    lx = 0.72
    foot, head = (-Dp / 2 - 0.62, 0.05), (-Dp / 2 - 0.075, 2.66)
    ln = lambda t: (foot[0] + (head[0] - foot[0]) * t, foot[1] + (head[1] - foot[1]) * t)
    for s in (-1, 1):
        o = C.rbox('st', (0.03, 0.07, math.dist(foot, head)), (0, 0, 0), M['maple'], bev=0.008, segs=3); mid = ln(0.5)
        P += [at(o, (lx + s * 0.21, mid[0], mid[1]), RX(-math.degrees(math.atan2(head[0] - foot[0], head[1] - foot[1])))), at(turned(M, 'black', [(0, -0.012), (0.035, -0.012), (0.042, -0.006), (0.042, 0.006), (0.035, 0.012), (0, 0.012)], (0, 0, 0), RY(90), 28), (lx + s * 0.21, foot[0], 0.042)), tube('hk', [(lx + s * 0.21, head[0], head[1] - 0.06), (lx + s * 0.21, head[0] + 0.0, head[1] + 0.0), (lx + s * 0.21, head[0] + 0.035, head[1] - 0.005), (lx + s * 0.21, head[0] + 0.045, head[1] - 0.04)], radius=0.008, mat=M['gold'], res=6, bevel_res=3)]
    for i in range(8): y, z = ln(0.1 + i * 0.108); P.append(C.rbox('tr', (0.4, 0.09, 0.024), (lx, y, z), M['maple'], bev=0.006, segs=3))
    return P, 'wall of books', O


def b_vault():
    """the glass roof over the court, seen from inside (tools/city/mall.py vault() is the outside of it): a panelled upstand round the opening
    with its cornice, steel arches with tie rods, glazing bars, panes, a fan window at each end, three banners. z=0 is the ceiling's underside"""
    M, P = Lz(), []
    X, Y, S = 5.4, 8.56, 1.3                                        # half the opening, and the height the arches spring from

    def frame(m, prof, smooth=False):                               # a moulding run round the opening with mitred corners; prof = (out from the edge, z)
        P.append(loft('fr', [[(sx * (X + o), sy * (Y + o), z) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for o, z in prof], M[m], closed=True, smooth=smooth))
        for f in P[-1].data.polygons:                               # facing the opening
            c = f.center; n = f.normal
            if abs(n.z) < 0.9 and (n.x * c.x if abs(n.x) > abs(n.y) else n.y * c.y) > 0: f.flip()
    frame('plaster', [(0.32, 0.0), (0.30, -0.05), (0.10, -0.055), (0.05, -0.04), (0.02, -0.01), (0.0, 0.03), (0.0, 0.06), (0.035, 0.09), (0.05, 0.12), (0.05, 1.02), (0.03, 1.04), (0.0, 1.06), (-0.05, 1.10), (-0.075, 1.15), (-0.08, 1.20), (-0.13, 1.22), (-0.13, 1.27), (0.0, 1.29), (0.25, 1.29)])
    frame('gold', [(-0.002, 0.055), (-0.006, 0.066), (0.012, 0.078)])

    def panel(c, L, axis, s):                                       # a raised moulding round a sunk panel on the upstand
        w, z0, z1 = L / 2, 0.24, 0.90
        q = lambda u, z, o: (c + u, s * (Y + 0.05 - o), z) if axis == 'x' else (s * (X + 0.05 - o), c + u, z)
        for a, b in (((-w, z0), (w, z0)), ((w, z0), (w, z1)), ((w, z1), (-w, z1)), ((-w, z1), (-w, z0))):
            P.append(tube('pn', [q(a[0], a[1], 0.004), q(b[0], b[1], 0.004)], radius=0.020, mat=M['plaster'], res=1, bevel_res=2, smooth_path=False))
        d = 0.075
        for a, b in (((-w + d, z0 + d), (w - d, z0 + d)), ((w - d, z0 + d), (w - d, z1 - d)), ((w - d, z1 - d), (-w + d, z1 - d)), ((-w + d, z1 - d), (-w + d, z0 + d))):
            P.append(tube('pn', [q(a[0], a[1], 0.002), q(b[0], b[1], 0.002)], radius=0.007, mat=M['gold'], res=1, bevel_res=1, smooth_path=False))
    nb = 8; bay = 2 * Y / nb
    for s in (-1, 1):
        for k in range(nb): panel(-Y + bay * (k + 0.5), bay - 0.42, 'y', s)
        for k in range(5): panel(-X + 2 * X / 5 * (k + 0.5), 2 * X / 5 - 0.36, 'x', s)
        for k in range(int(2 * Y / 0.2)): P.append(C.rbox('de', (0.06, 0.095, 0.075), (s * (X + 0.02), -Y + 0.15 + k * 0.2, 1.075), M['plaster'], bev=0.006, segs=1))
        for k in range(int(2 * X / 0.2)): P.append(C.rbox('de', (0.095, 0.06, 0.075), (-X + 0.15 + k * 0.2, s * (Y + 0.02), 1.075), M['plaster'], bev=0.006, segs=1))
    # ---- the arches: an I section bent round, each foot on a scrolled bracket
    R = X - 0.10
    sec = lambda b, h, t: [(-b, 0), (b, 0), (b, t), (t * 0.45, t), (t * 0.45, h - t), (b, h - t), (b, h), (-b, h), (-b, h - t), (-t * 0.45, h - t), (-t * 0.45, t), (-b, t)]
    ys = [-Y + bay * k for k in range(nb + 1)]; ys[0] += 0.09; ys[-1] -= 0.09
    for k, y in enumerate(ys):
        P.append(loft('ar', [[((R + h) * cos(q), y + b, S + (R + h) * sin(q)) for b, h in sec(0.055, 0.17, 0.018)] for q in [pi * j / 40 for j in range(41)]], M['steelw'], cap_start=True, cap_end=True, closed=True, smooth=False))
        for s in (-1, 1):
            P.append(C.rbox('sh', (0.26, 0.20, 0.05), (s * (R + 0.03), y, S + 0.0), M['steelw'], bev=0.012, segs=2))
            if 0 < k < nb:
                br = [(0.0, 0.0), (0.20, 0.0), (0.205, -0.05), (0.165, -0.10), (0.10, -0.13), (0.085, -0.20), (0.095, -0.27), (0.06, -0.34), (0.02, -0.37), (0.0, -0.37)]
                P.append(loft('br', [[(s * (X + 0.05 - o), y + w, 1.02 + z) for o, z in br] for w in (-0.065, 0.065)], M['plaster'], cap_start=True, cap_end=True, closed=True, smooth=False))
                P.append(at(turned(M, 'gold', [(0, -0.075), (0.03, -0.075), (0.036, -0.066), (0.036, 0.066), (0.03, 0.075), (0, 0.075)], (0, 0, 0), RX(90), 18), (s * (X - 0.09), y, 0.965)))
        if 0 < k < nb and k % 2 == 1:                               # the tie: a rod between the feet, a ring, three hangers
            for s in (-1, 1): P.append(pipe(M, 'steelw', [(s * (R - 0.02), y, S + 0.10), (s * 0.16, y, S + 0.62)], 0.016))
            P.append(tube('ri', [(0.17 * cos(q), y, S + 0.64 + 0.17 * sin(q)) for q in [TAU * j / 32 for j in range(33)]], radius=0.02, mat=M['gold'], res=1, bevel_res=3))
            for a in (-0.42, 0.0, 0.42): P.append(pipe(M, 'steelw', [(0.17 * sin(a), y, S + 0.64 + 0.17 * cos(a)), (R * sin(a * 0.9), y, S + R * cos(a * 0.9))], 0.010))
    # ---- glazing bars: along the vault, and thin ones round it in every bay; the panes outside them
    N = 18; G = R + 0.15
    for j in range(1, N): q = pi * j / N; P.append(at(C.rbox('pu', (0.034, 2 * Y - 0.1, 0.07), (0, 0, 0), M['steelw'], bev=0.006, segs=1), ((G - 0.03) * cos(q), 0, S + (G - 0.03) * sin(q)), RY(90 - math.degrees(q))))
    for k in range(nb):
        for f in (1 / 3, 2 / 3): y = ys[k] + (ys[k + 1] - ys[k]) * f; P.append(tube('gb', [(G * cos(q), y, S + G * sin(q)) for q in [pi * j / 36 for j in range(37)]], radius=0.013, mat=M['steelw'], res=1, bevel_res=1))
    P.append(loft('gl', [[(G * cos(q), y, S + G * sin(q)) for q in [pi * j / 36 for j in range(37)]] for y in (-Y, Y)], M['roofglass'], closed=False))
    P.append(C.rbox('rd', (0.42, 2 * Y - 0.1, 0.10), (0, 0, S + G + 0.02), M['steelw'], bev=0.02, segs=2))
    # ---- the fan windows at the ends
    for s in (-1, 1):
        y = s * (Y - 0.03)
        for r, w in ((R * 0.30, 0.035), (R * 0.66, 0.026)): P.append(tube('fa', [(r * cos(q), y, S + r * sin(q)) for q in [pi * j / 36 for j in range(37)]], radius=w, mat=M['steelw'], res=1, bevel_res=2))
        for j in range(1, 14): q = pi * j / 14; P.append(pipe(M, 'steelw', [(R * 0.30 * cos(q), y, S + R * 0.30 * sin(q)), (R * cos(q), y, S + R * sin(q))], 0.022 if j % 2 == 0 else 0.013))
        P.append(C.rbox('si', (2 * R, 0.09, 0.09), (0, y, S + 0.045), M['steelw'], bev=0.012, segs=2))
        g = C.mesh_obj('fg', [(G * cos(q), y + s * 0.03, S + G * sin(q)) for q in [pi * j / 36 for j in range(37)]], [tuple(range(37))], M['roofglass']); P.append(g)
        P.append(at(turned(M, 'gold', [(0, 0), (0.34, 0), (0.36, 0.015), (0.33, 0.035), (0.20, 0.045), (0.12, 0.07), (0, 0.075)], (0, 0, 0), RX(90 * s), 40), (0, y - s * 0.02, S + 0.62)))
    # ---- three banners on the ties, a slow ripple in the cloth
    for k in (1, 3, 5):
        y = ys[k]; W, z1, L = 0.62, S + 0.30, 2.55
        P.append(pipe(M, 'gold', [(-W - 0.09, y, z1), (W + 0.09, y, z1)], 0.017))
        for s in (-1, 1): P += [turned(M, 'gold', [(0, -0.04), (0.03, -0.025), (0.036, 0), (0.03, 0.025), (0, 0.04)], (s * (W + 0.11), y, z1), segs=16), pipe(M, 'gold', [(s * (W - 0.08), y, z1), (s * 0.12, y, S + 0.52)], 0.004)]
        wv = lambda x, z: 0.030 * sin(x * 4.2 + z * 2.1 + k) * min(1, (z1 - z) / 1.2)
        for sd, m in ((1, 'c_navy'), (-1, 'c_navy')):
            vs, fs, nx, nz = [], [], 14, 26
            for i in range(nz + 1):
                for j in range(nx + 1):
                    x = -W + 2 * W * j / nx; dp = L - 0.34 * abs(x) / W if i == nz else L * i / nz
                    dp = (i / nz) * (L - 0.34 * abs(x) / W); z = z1 - dp; vs.append((x, y + wv(x, z) - sd * 0.003, z))
            for i in range(nz):
                for j in range(nx): a = i * (nx + 1) + j; f = (a, a + nx + 1, a + nx + 2, a + 1); fs.append(f if sd > 0 else f[::-1])
            P.append(C.mesh_obj('bn', vs, fs, M[m], smooth=True))
            P.append(at(letters('W', 0.62, M['gold'], (0, 0, 0), depth=0.006, bevel=0.0), (0, y + wv(0, z1 - 0.85) - sd * 0.034, z1 - 0.95), None if sd > 0 else RZ(180)))
            for q in range(3): P.append(C.rbox('bb', (0.62 - 0.16 * q, 0.004, 0.035), (0, y + wv(0, z1 - 1.5 - 0.14 * q) - sd * 0.034, z1 - 1.5 - 0.14 * q), M['gold'], bev=0.001, segs=1))
        P.append(tube('hm', [(x, y + wv(x, z1 - L + 0.34 * abs(x) / W), z1 - L + 0.34 * abs(x) / W) for x in [-W + 2 * W * j / 14 for j in range(15)]], radius=0.012, mat=M['gold'], res=1, bevel_res=2, smooth_path=False))
    return P, 'court glass roof', O


def ring(r, z, n=48, a0=0.0):
    return [(r * cos(a0 + TAU * k / n), r * sin(a0 + TAU * k / n), z) for k in range(n)]


def flask(M, x, y, z, k=0, s=1.0):
    """a scent bottle: a shaped glass body with the scent in it, a collar and its stopper"""
    q = ['scent1', 'scent2', 'scent3', 'scent4'][k % 4]
    if k % 3 == 0:
        P = [at(C.rbox('fb', (0.052 * s, 0.026 * s, 0.075 * s), (0, 0, 0), M[q], bev=0.007 * s, segs=3), (x, y, z + 0.0375 * s), RZ(k * 23))]
    else:
        pr = [(0, 0), (0.022, 0), (0.030, 0.008), (0.033, 0.03), (0.026, 0.055), (0.012, 0.068), (0.009, 0.075), (0, 0.075)] if k % 3 == 1 else [(0, 0), (0.018, 0), (0.021, 0.004), (0.021, 0.07), (0.016, 0.075), (0, 0.075)]
        P = [turned(M, q, [(a * s, b * s) for a, b in pr], (x, y, z), segs=22)]
    P.append(turned(M, 'gold', [(0, 0), (0.0095 * s, 0), (0.0095 * s, 0.012 * s), (0, 0.012 * s)], (x, y, z + 0.075 * s), segs=16))
    P.append(turned(M, ['black', 'gold', 'walnut'][k % 3], [(0, 0), (0.012 * s, 0.0), (0.0135 * s, 0.008 * s), (0.0125 * s, 0.024 * s), (0.006 * s, 0.031 * s), (0, 0.032 * s)], (x, y, z + 0.087 * s), segs=18))
    return P


def b_scent():
    """the fragrance island: a round fluted counter, three glass tiers on a brass stem, bottles all the way round, the big display flacon on top"""
    M, P = Lz(), []
    n = 144
    fl = lambda r, z: [((r + 0.010 * abs(sin(k * pi / 4))) * cos(TAU * k / n), (r + 0.010 * abs(sin(k * pi / 4))) * sin(TAU * k / n), z) for k in range(n)]
    P.append(turned(M, 'black', [(0, 0), (0.80, 0), (0.80, 0.08), (0, 0.08)], (0, 0, 0), segs=64))
    P.append(loft('fl', [fl(0.84, z) for z in (0.08, 0.5, 0.86)], M['plaster'], closed=True))
    for z in (0.085, 0.855): P.append(tube('bd', ring(0.862, z) + [ring(0.862, z)[0]], radius=0.010, mat=M['gold'], res=1, bevel_res=3))
    P.append(turned(M, 'solid', [(0, 0.86), (0.90, 0.86), (0.925, 0.868), (0.93, 0.885), (0.915, 0.90), (0, 0.90)], (0, 0, 0), segs=72))
    P.append(turned(M, 'gold', [(0, 0.90), (0.13, 0.90), (0.13, 0.912), (0.05, 0.93), (0.022, 0.96), (0.022, 1.66), (0, 1.66)], (0, 0, 0), segs=32))
    for i, (r, z) in enumerate(((0.56, 1.14), (0.40, 1.38), (0.24, 1.60))):
        P.append(turned(M, 'caseglass', [(0, z), (r, z), (r + 0.004, z + 0.005), (r, z + 0.010), (0, z + 0.010)], (0, 0, 0), segs=64))
        P.append(tube('rm', ring(r + 0.004, z + 0.005) + [ring(r + 0.004, z + 0.005)[0]], radius=0.0055, mat=M['gold'], res=1, bevel_res=2))
        for a in range(3): P.append(pipe(M, 'gold', [(0.02 * cos(a * TAU / 3), 0.02 * sin(a * TAU / 3), z - 0.10), (r * 0.7 * cos(a * TAU / 3), r * 0.7 * sin(a * TAU / 3), z - 0.002)], 0.005))
    k = 0
    for r, z, c, s in ((0.80, 0.90, 26, 1.15), (0.66, 0.90, 20, 1.3), (0.50, 1.15, 20, 1.0), (0.36, 1.15, 12, 1.2), (0.34, 1.39, 14, 1.0), (0.19, 1.61, 8, 1.0)):
        for j in range(c):
            if r == 0.80 and j % 7 == 6:                         # a tray of testing strips, a small card
                a = TAU * j / c; P += [at(C.rbox('tc', (0.085, 0.004, 0.06), (0, 0, 0), M['c_white'], bev=0.001, segs=1), (r * cos(a), r * sin(a), z + 0.03), RZ(math.degrees(a) + 90))]; continue
            a = TAU * (j + 0.3 * (k % 2)) / c; P += flask(M, r * cos(a), r * sin(a), z, k * 7 + j, s); k += 1
    P += [turned(M, 'scent2', [(0, 1.66), (0.06, 1.66), (0.10, 1.69), (0.125, 1.77), (0.11, 1.86), (0.05, 1.93), (0.03, 1.95), (0, 1.95)], (0, 0, 0), segs=48), turned(M, 'gold', [(0, 1.95), (0.036, 1.95), (0.036, 1.985), (0.02, 1.99), (0.05, 2.02), (0.055, 2.06), (0.03, 2.10), (0, 2.11)], (0, 0, 0), segs=32)]
    return P, 'fragrance island', O


def b_column():
    """a clad column of the big store: marble plinth, fluted plaster shaft with mirrors let in on four sides, gilt capital, up to a 4.4 m ceiling"""
    M, P = Lz(), []
    sq = lambda h, z, c=0.05: [(sx * (h - (c if q else 0)), sy * (h - (0 if q else c)), z) for sx, sy, o in ((1, 1, 0), (-1, 1, 1), (-1, -1, 0), (1, -1, 1)) for q in ((0, 1) if o == 0 else (1, 0))]
    pr = [('solid', [(0.43, 0), (0.43, 0.24), (0.42, 0.26), (0.40, 0.28), (0.40, 0.31)]), ('plaster', [(0.385, 0.31), (0.385, 0.34), (0.36, 0.37), (0.35, 0.40), (0.35, 3.72), (0.365, 3.74), (0.365, 3.78), (0.35, 3.80)]),
          ('gold', [(0.355, 3.80), (0.372, 3.815), (0.372, 3.835), (0.355, 3.85)]), ('plaster', [(0.35, 3.85), (0.352, 3.98), (0.375, 4.08), (0.42, 4.17), (0.47, 4.22), (0.47, 4.27), (0.50, 4.30), (0.52, 4.36), (0.52, 4.395)])]
    for m, q in pr: P.append(loft('cl', [sq(h, z) for h, z in q], M[m], closed=True, smooth=False))
    for a in range(4):
        R = RZ(90 * a)
        P.append(at(C.mesh_obj('mi', [(-0.232 + 0.116 * u, y, 0.518 + 0.4874 * v) for y in (-0.358, -0.349) for v in range(7) for u in range(5)], [f for v in range(6) for u in range(4) for a in [v * 5 + u] for f in ((a, a + 1, a + 6, a + 5), (a + 35, a + 40, a + 41, a + 36))], M['mirror']), (0, 0, 0), R))
        fr = [(-0.235, -0.356, 0.515), (0.235, -0.356, 0.515), (0.235, -0.356, 3.445), (-0.235, -0.356, 3.445)]
        for u, v in zip(fr, fr[1:] + fr[:1]): P.append(at(tube('mf', [u, v], radius=0.013, mat=M['gold'], res=1, bevel_res=3, smooth_path=False), (0, 0, 0), R))
        for x in (-0.16, 0.0, 0.16):                              # leaves round the capital
            lf = [[(x + w * hw, -0.352 - 0.07 * t ** 2.2 - 0.012 * (1 - abs(w)), 3.87 + 0.27 * t - 0.03 * t ** 6) for w in (-1, -0.5, 0, 0.5, 1)] for t, hw in ((0, 0.045), (0.2, 0.062), (0.45, 0.066), (0.7, 0.054), (0.88, 0.034), (1.0, 0.010))]
            q = loft('lf', lf, M['gold'], closed=False); C.solidify(q, 0.006, 0); P.append(at(q, (0, 0, 0), R))
    return P, 'store column', O


def mannequin(M, x, y, yaw, top, legs, coat=False, arm=0.0):
    """a full figure in matt white, dressed: jacket or coat with lapels and a shirt front, trousers with a crease, shoes, no face"""
    P = []
    el = lambda cx, cy, a, b, z, n=32: [(cx + a * cos(TAU * k / n), cy + b * sin(TAU * k / n), z) for k in range(n)]
    P.append(loft('hd', [el(0, y, a, b, z) for y, a, b, z in ((0.012, 0.060, 0.060, 1.47), (0.010, 0.047, 0.050, 1.51), (0.004, 0.044, 0.049, 1.555), (-0.008, 0.047, 0.062, 1.585), (-0.014, 0.058, 0.080, 1.612), (-0.012, 0.067, 0.091, 1.655), (-0.006, 0.073, 0.097, 1.71), (0.0, 0.074, 0.098, 1.755), (0.004, 0.066, 0.087, 1.80), (0.004, 0.044, 0.060, 1.832), (0.004, 0.012, 0.016, 1.846))], M['c_white'], cap_start=True, cap_end=True, closed=True))
    zb = 0.62 if coat else 0.80
    bd = [(0.060, 0.062, 1.515), (0.095, 0.074, 1.492), (0.145, 0.088, 1.468), (0.180, 0.102, 1.43), (0.196, 0.116, 1.37), (0.198, 0.125, 1.29), (0.186, 0.122, 1.18), (0.172, 0.114, 1.08), (0.182, 0.124, 0.97), (0.196, 0.138, 0.87)] + [(0.200 + 0.022 * coat, 0.144 + 0.022 * coat, zb)]
    P.append(loft('jk', [el(0, 0, a, b, z, 48) for a, b, z in bd], M[top], cap_end=True, closed=True))
    P.append(loft('sh', [[(w * t, -0.095 - 0.032 * min(1, (1.47 - z) / 0.12) - 0.002, z) for w in (-1, 0, 1)] for t, z in ((0.05, 1.485), (0.045, 1.42), (0.03, 1.33), (0.006, 1.22))], M['c_white'], closed=False))
    for s in (-1, 1):
        P.append(loft('lp', [[(s * (a + d), -0.100 - 0.032 * min(1, (1.50 - z) / 0.14) - 0.007 - 0.003 * (d > 0.03), z) for d in (0, 0.02, w)] for a, w, z in ((0.05, 0.03, 1.495), (0.046, 0.075, 1.42), (0.036, 0.085, 1.38), (0.020, 0.05, 1.29), (0.004, 0.012, 1.20))], M[top], closed=False)); C.solidify(P[-1], 0.004, 0)
        sw = arm * s
        P.append(loft('sl', [el(s * x_, -0.055 * u * u + sw * 0.16 * u, a, b, z, 24) for x_, a, b, z, u in ((0.140, 0.012, 0.016, 1.472, 0), (0.158, 0.036, 0.044, 1.462, 0), (0.176, 0.052, 0.062, 1.438, 0.02), (0.194, 0.060, 0.071, 1.40, 0.05), (0.212, 0.060, 0.072, 1.34, 0.13), (0.226, 0.056, 0.067, 1.25, 0.28), (0.238, 0.052, 0.060, 1.14, 0.46), (0.248, 0.048, 0.055, 1.03, 0.65), (0.257, 0.044, 0.050, 0.92, 0.84), (0.264, 0.041, 0.046, 0.825, 1.0))], M[top], cap_start=True, cap_end=True, closed=True))
        hx, hy = s * 0.264, -0.055 + sw * 0.16
        P.append(loft('hn', [el(hx, hy - 0.004 * i, a, b, z, 16) for i, (a, b, z) in enumerate(((0.024, 0.030, 0.83), (0.020, 0.040, 0.77), (0.017, 0.042, 0.72), (0.012, 0.030, 0.67), (0.004, 0.010, 0.645)))], M['c_white'], cap_start=True, cap_end=True, closed=True))
        P.append(loft('tr', [[(s * (0.084 + 0.026 * t) + a * cos(q), -s * 0.05 * t * (arm != 0) + b * sin(q) * (1 + 0.10 * max(0, -sin(q)) ** 6), 0.90 - 0.83 * t) for q in [TAU * k / 28 for k in range(28)]] for t, a, b in ((0, 0.084, 0.098), (0.15, 0.082, 0.096), (0.45, 0.070, 0.082), (0.75, 0.064, 0.076), (0.96, 0.062, 0.080), (1.0, 0.063, 0.082))], M[legs], cap_start=True, closed=True))
        fx, fy = s * 0.11, -s * 0.05 * (arm != 0)
        P.append(loft('so', [[(fx + a * cos(q), fy - 0.055 + b * sin(q), z) for q in [TAU * k / 26 for k in range(26)]] for a, b, z in ((0.040, 0.135, 0.0), (0.045, 0.142, 0.012), (0.044, 0.138, 0.035), (0.040, 0.105, 0.065), (0.036, 0.062, 0.10))], M['black'], cap_start=True, cap_end=True, closed=True))
    P += [turned(M, 'gold', [(0, 0), (0.008, 0), (0.007, 0.004), (0, 0.005)], (0.0, -0.128, z), RX(90), 12) for z in ((1.18, 1.08) if not coat else (1.18, 1.05, 0.92))]
    return [at(o, (x, y, 0), RZ(yaw)) for o in P]


def b_figures():
    """three dressed figures on a two-step stone plinth with a brass edge, a rail of light round the foot"""
    M, P = Lz(), []
    for r, z0, z1, m in ((1.02, 0.0, 0.05, 'black'), (1.08, 0.05, 0.17, 'solid'), (0.72, 0.17, 0.29, 'solid')):
        P.append(turned(M, m, [(0, z0), (r - 0.006, z0), (r, z0 + 0.006), (r, z1 - 0.012), (r - 0.012, z1), (0, z1)], (0, 0, 0), segs=80))
    for r, z in ((1.082, 0.055), (0.722, 0.176)): P.append(tube('eg', ring(r, z, 64) + [ring(r, z, 64)[0]], radius=0.007, mat=M['gold'], res=1, bevel_res=2))
    P += move(mannequin(M, 0, 0.18, 0, 'c_navy', 'c_grey', arm=1.0), 0, 0, 0.29)
    for x, yaw, t, l, c in ((-0.78, -24, 'c_camel', 'c_black', True), (0.78, 24, 'c_olive', 'c_denim', False)):
        P += move(mannequin(M, x, -0.18, yaw, t, l, coat=c, arm=0.6 if x < 0 else 0), 0, 0, 0.17)
    return P, 'dressed figures', O


def b_china():
    """a long oak table laid as for a dinner: plates, bowls, glasses, a tureen, candlesticks, folded linen, boxed sets underneath"""
    M, P = Lz(), []
    W, D_, H = 2.4, 1.1, 0.78
    P.append(soft(M, 'maple', (W, D_, 0.045), (0, 0, H - 0.0225), 0.01))
    P.append(soft(M, 'maple', (W - 0.2, D_ - 0.2, 0.03), (0, 0, 0.22), 0.008))
    for sx in (-1, 1):
        P.append(soft(M, 'maple', (0.03, D_ - 0.24, 0.09), (sx * (W / 2 - 0.09), 0, H - 0.09), 0.005)); P.append(soft(M, 'maple', (W - 0.24, 0.03, 0.09), (0, sx * (D_ / 2 - 0.09), H - 0.09), 0.005))
        for sy in (-1, 1): P.append(turned(M, 'maple', [(0, 0), (0.022, 0), (0.028, 0.02), (0.022, 0.05), (0.032, 0.12), (0.034, 0.2), (0.034, 0.25), (0.024, 0.29), (0.036, 0.42), (0.030, 0.58), (0.024, 0.63), (0.036, 0.66), (0.036, H - 0.045), (0, H - 0.045)], (sx * (W / 2 - 0.09), sy * (D_ / 2 - 0.09), 0), segs=28))
    rn = [[(x, y + 0.004 * sin(x * 9), H + 0.004 + (0 if abs(y) < 0.2 else 0)) for y in (-0.17, 0.17)] for x in [-W / 2 + 0.02 + (W - 0.04) * i / 30 for i in range(31)]]
    P.append(loft('rn', rn, M['c_navy'], closed=False)); C.solidify(P[-1], 0.003, 0)
    plate = lambda r: [(0, 0), (r * 0.55, 0), (r * 0.6, 0.004), (r * 0.72, 0.010), (r, 0.019), (r, 0.022), (r * 0.70, 0.014), (r * 0.58, 0.007), (0, 0.006)]
    bowl = lambda r: [(0, 0), (r * 0.45, 0), (r * 0.45, 0.008), (r * 0.75, 0.025), (r, 0.062), (r * 0.97, 0.064), (r * 0.70, 0.030), (r * 0.4, 0.012), (0, 0.010)]
    glass = [(0, 0), (0.034, 0), (0.034, 0.003), (0.006, 0.008), (0.004, 0.02), (0.004, 0.085), (0.02, 0.098), (0.038, 0.125), (0.040, 0.16), (0.033, 0.20), (0.031, 0.20), (0.037, 0.16), (0.035, 0.127), (0.018, 0.102), (0, 0.098)]
    for i, x in enumerate((-0.86, -0.29, 0.29, 0.86)):
        for s in (-1, 1):
            y = s * 0.345; g = ['glaze1', 'glaze2'][i % 2]
            P += [turned(M, 'glaze0', plate(0.145), (x, y, H), segs=44), turned(M, g, plate(0.110), (x, y, H + 0.009), segs=40), turned(M, 'glaze0', bowl(0.075), (x, y, H + 0.017), segs=36)]
            P.append(tube('gr', [(x + 0.144 * cos(q), y + 0.144 * sin(q), H + 0.0215) for q in [TAU * k / 36 for k in range(37)]], radius=0.0016, mat=M['gold'], res=1, bevel_res=1))
            P.append(turned(M, 'caseglass', glass, (x + 0.17, y - s * 0.14, H), segs=26))
            for d, L in ((-0.175, 0.19), (0.172, 0.20)): P.append(C.rbox('ct', (0.011, L, 0.003), (x + d, y, H + 0.003), M['steel'], bev=0.001, segs=1)); P.append(at(turned(M, 'steel', [(0, 0), (0.012, 0.001), (0.013, 0.003), (0, 0.004)], (0, 0, 0), None, 16), (x + d, y - s * L / 2 * -1, H + 0.002)))
    P += [turned(M, 'glaze0', [(0, 0), (0.07, 0), (0.075, 0.012), (0.05, 0.025), (0.12, 0.06), (0.15, 0.11), (0.145, 0.15), (0.13, 0.165), (0, 0.165)], (0, 0, H + 0.006), segs=48), turned(M, 'glaze0', [(0, 0.165), (0.14, 0.165), (0.13, 0.18), (0.08, 0.215), (0.02, 0.23), (0.012, 0.24), (0.022, 0.255), (0.014, 0.272), (0, 0.276)], (0, 0, H + 0.006), segs=48)]
    P.append(tube('gt', [(0.146 * cos(q), 0.146 * sin(q), H + 0.172) for q in [TAU * k / 40 for k in range(41)]], radius=0.003, mat=M['gold'], res=1, bevel_res=2))
    for s in (-1, 1): P.append(tube('hd', [(s * 0.142, 0, H + 0.13), (s * 0.185, 0, H + 0.145), (s * 0.19, 0, H + 0.115), (s * 0.15, 0, H + 0.09)], radius=0.007, mat=M['glaze0'], res=8, bevel_res=3))
    for x in (-0.58, 0.58):
        P.append(turned(M, 'gold', [(0, 0), (0.05, 0), (0.052, 0.008), (0.02, 0.022), (0.01, 0.05), (0.016, 0.08), (0.008, 0.11), (0.008, 0.19), (0.018, 0.21), (0.02, 0.235), (0.012, 0.235), (0, 0.23)], (x, 0, H + 0.006), segs=28)); P.append(turned(M, 'c_white', [(0, 0.23), (0.0105, 0.23), (0.009, 0.45), (0.004, 0.462), (0, 0.463)], (x, 0, H + 0.006), segs=16))
    r = R0(9)
    for i in range(6):                                          # boxed sets on the shelf under it, ribboned
        x = -0.85 + i * 0.34; h = 0.12 + 0.05 * r.random(); w = 0.27
        P.append(C.rbox('bx', (w, 0.30, h), (x, 0, 0.235 + h / 2), M[['c_navy', 'c_white', 'c_red'][i % 3]], bev=0.004, segs=2)); P += [C.rbox('rb', (0.022, 0.304, h + 0.004), (x, 0, 0.235 + h / 2), M['gold'], bev=0.001, segs=1), C.rbox('rb', (w + 0.004, 0.022, h + 0.004), (x, 0, 0.235 + h / 2), M['gold'], bev=0.001, segs=1)]
    return P, 'laid table', O


def b_vanity():
    """the public washroom counter, 4.6 m: a stone top with four basins let in, taps, soap, a lit mirror the whole length, splashback and brackets"""
    M, P = Lz(), []
    W, Dp, z = 4.6, 0.56, 0.86
    xs = [-1.68, -0.56, 0.56, 1.68]
    a, b = 0.235, 0.165; cy = -0.02
    n = 40                                                      # the top: a slab with four oval holes, each tile a ring from the hole out to its rectangle
    for i, x in enumerate(xs):
        x0, x1 = -W / 2 + i * W / 4, -W / 2 + (i + 1) * W / 4
        q = [TAU * (k + 0.5) / n for k in range(n)]
        def out(t):
            dx, dy = cos(t), sin(t); r = min(((x1 if dx > 0 else x0) - x) / dx if abs(dx) > 1e-6 else 9, ((Dp / 2 if dy > 0 else -Dp / 2) - cy) / dy if abs(dy) > 1e-6 else 9); return (x + dx * r, cy + dy * r)
        inn = [(x + a * cos(t), cy + b * sin(t)) for t in q]; ou = [out(t) for t in q]
        for cx_, cy_ in ((x0, -Dp / 2), (x1, -Dp / 2), (x0, Dp / 2), (x1, Dp / 2)):
            j = min(range(n), key=lambda k: (ou[k][0] - cx_) ** 2 + (ou[k][1] - cy_) ** 2); ou[j] = (cx_, cy_)
        P.append(C.mesh_obj('tp', [(u, v, z) for u, v in inn + ou], [(k, n + k, n + (k + 1) % n, (k + 1) % n) for k in range(n)], M['solid']))
        P.append(loft('bs', [[(x + a * s * cos(t), cy + b * s * sin(t), z - d) for t in q][::-1] for s, d in ((1.0, 0.0), (0.985, 0.012), (0.95, 0.05), (0.84, 0.095), (0.60, 0.118), (0.12, 0.125))], M['glaze0'], cap_end=True, closed=True))
        P.append(turned(M, 'steel', [(0, 0), (0.026, 0), (0.026, 0.003), (0.018, 0.004), (0, 0.002)], (x, cy, z - 0.125), segs=24))
        P += [turned(M, 'steel', [(0, 0), (0.026, 0), (0.026, 0.006), (0.017, 0.012), (0.016, 0.13), (0.013, 0.14), (0, 0.14)], (x, cy + 0.215, z), segs=26), tube('sp', [(x, cy + 0.215, z + 0.115), (x, cy + 0.17, z + 0.145), (x, cy + 0.09, z + 0.14), (x, cy + 0.065, z + 0.118)], radius=0.011, mat=M['steel'], res=8, bevel_res=4), pipe(M, 'steel', [(x, cy + 0.215, z + 0.142), (x + 0.045, cy + 0.215, z + 0.165)], 0.006)]
        sx = x + 0.36                                           # soap on the counter, its nozzle over the edge of the basin
        if i < 3: P += [turned(M, 'glaze1', [(0, 0), (0.034, 0), (0.037, 0.006), (0.037, 0.12), (0.028, 0.135), (0.012, 0.14), (0, 0.14)], (sx + 0.2 - 0.0, cy + 0.17, z), segs=28), turned(M, 'gold', [(0, 0.14), (0.013, 0.14), (0.013, 0.155), (0.005, 0.158), (0.005, 0.185), (0, 0.185)], (sx + 0.2, cy + 0.17, z), segs=16), pipe(M, 'gold', [(sx + 0.2, cy + 0.17, z + 0.183), (sx + 0.2, cy + 0.12, z + 0.178)], 0.005)]
        P += [pipe(M, 'steel', [(x, cy, z - 0.125), (x, cy, 0.52)], 0.018), turned(M, 'steel', [(0, 0), (0.030, 0), (0.034, 0.01), (0.034, 0.085), (0.026, 0.10), (0, 0.10)], (x, cy, 0.44), segs=22), pipe(M, 'steel', [(x, cy, 0.50), (x, Dp / 2, 0.50)], 0.016)]
    P.append(C.rbox('ap', (W, 0.022, 0.16), (0, -Dp / 2 + 0.011, z - 0.08), M['solid'], bev=0.004, segs=2))
    for s in (-1, 1): P.append(C.rbox('as', (0.022, Dp, 0.16), (s * (W / 2 - 0.011), 0, z - 0.08), M['solid'], bev=0.004, segs=2))
    P.append(C.rbox('up', (W, 0.02, 0.10), (0, Dp / 2 - 0.01, z + 0.05), M['solid'], bev=0.003, segs=2))
    for x in (-2.2, -1.12, 0, 1.12, 2.2): P.append(loft('bk', [[(x + w, y, q) for y, q in ((Dp / 2, z - 0.02), (-Dp / 2 + 0.05, z - 0.02), (-Dp / 2 + 0.05, z - 0.08), (Dp / 2 - 0.05, z - 0.42), (Dp / 2, z - 0.42))] for w in (-0.02, 0.02)], M['black'], cap_start=True, cap_end=True, closed=True, smooth=False))
    zm0, zm1 = 1.08, 2.18; yb = Dp / 2                              # the mirror: standing off the wall with light behind its edge
    P.append(C.rbox('lb', (W - 0.10, 0.02, zm1 - zm0 - 0.04), (0, yb - 0.012, (zm0 + zm1) / 2), M['lit'], bev=0.003, segs=1))
    for k in range(2): P.append(C.rbox('mi', (W / 2 - 0.05, 0.010, zm1 - zm0 - 0.10), ((k - 0.5) * (W / 2 - 0.044), yb - 0.036, (zm0 + zm1) / 2), M['mirror'], bev=0.003, segs=2))
    for u, v in (((-W / 2 + 0.045, zm0 + 0.045), (W / 2 - 0.045, zm0 + 0.045)), ((W / 2 - 0.045, zm0 + 0.045), (W / 2 - 0.045, zm1 - 0.045)), ((W / 2 - 0.045, zm1 - 0.045), (-W / 2 + 0.045, zm1 - 0.045)), ((-W / 2 + 0.045, zm1 - 0.045), (-W / 2 + 0.045, zm0 + 0.045))):
        P.append(tube('fr', [(u[0], yb - 0.040, u[1]), (v[0], yb - 0.040, v[1])], radius=0.010, mat=M['gold'], res=1, bevel_res=3, smooth_path=False))
    vz = [(0, 0), (0.035, 0), (0.05, 0.03), (0.045, 0.08), (0.022, 0.12), (0.03, 0.15), (0.026, 0.152), (0.018, 0.12), (0, 0.11)]
    P.append(turned(M, 'glaze2', vz, (2.12, 0.14, z), segs=28)); r = R0(4)
    for k in range(9):
        t = TAU * k / 9 + r.random(); L = 0.14 + 0.12 * r.random(); e = (2.12 + 0.07 * cos(t), 0.14 + 0.07 * sin(t), z + 0.14 + L); P.append(tube('st', [(2.12, 0.14, z + 0.12), (2.12 + 0.03 * cos(t), 0.14 + 0.03 * sin(t), z + 0.14 + L * 0.6), e], radius=0.0018, mat=M['leaf2'], res=5, bevel_res=1)); P.append(turned(M, 'c_white' if k % 2 else 'c_blush', [(0, 0), (0.012, 0.004), (0.020, 0.016), (0.017, 0.026), (0.008, 0.022), (0, 0.02)], e, segs=12))
    return P, 'washroom counter', O


def b_dryers():
    """along the washroom wall: two hand dryers with their splash plates, a towel cabinet with its bin, the baby-changing table, 2.9 m"""
    M, P = Lz(), []
    f = 0.0
    for x in (-1.15, -0.45):
        P.append(C.rbox('pl', (0.42, 0.006, 0.86), (x, -0.003, 0.82), M['steel'], bev=0.002, segs=1))
        P.append(loft('dr', [[(x + w * cos(q) if abs(cos(q)) > 0 else x, -0.006 - d * max(0, sin(q)) ** 0.7, z_) for q in [pi * k / 24 for k in range(25)]] for w, d, z_ in ((0.095, 0.10, 1.03), (0.125, 0.15, 1.06), (0.140, 0.19, 1.14), (0.142, 0.20, 1.24), (0.130, 0.18, 1.32), (0.095, 0.12, 1.37), (0.03, 0.04, 1.385))], M['glaze0'], cap_start=True, cap_end=True, closed=False))
        P += [at(turned(M, 'black', [(0, 0), (0.045, 0), (0.05, 0.004), (0.05, 0.012), (0, 0.012)], (0, 0, 0), None, 26), (x, -0.075, 1.018)), at(turned(M, 'gem', [(0, 0), (0.008, 0), (0.007, 0.003), (0, 0.004)], (0, 0, 0), RX(90), 14), (x, -0.204, 1.20)), at(letters('EMPIRE AIR', 0.022, M['black'], (0, 0, 0), depth=0.001, bevel=0.0), (x, -0.205, 1.25))]
    x = 0.12                                                       # towels over, bin under, one steel cabinet let into the wall
    P += [C.rbox('cb', (0.40, 0.11, 1.32), (x, -0.055, 0.98), M['steel'], bev=0.008, segs=3), C.rbox('ap', (0.30, 0.02, 0.05), (x, -0.105, 1.24), M['black'], bev=0.006, segs=2), C.rbox('bo', (0.32, 0.02, 0.16), (x, -0.105, 0.86), M['black'], bev=0.006, segs=2), C.rbox('sm', (0.402, 0.112, 0.004), (x, -0.055, 1.12), M['black'], bev=0.0005, segs=1)]
    P.append(loft('tw', [[(x + w, -0.108 - 0.02 * t, 1.245 - 0.075 * t - 0.012 * abs(w) * t * 5) for w in (-0.12, -0.04, 0.04, 0.12)] for t in (0, 0.4, 0.8, 1.0)], M['c_white'], closed=False)); C.solidify(P[-1], 0.002, 0)
    P.append(at(turned(M, 'gold', [(0, 0), (0.012, 0), (0.012, 0.006), (0, 0.006)], (0, 0, 0), RX(90), 16), (x + 0.15, -0.110, 1.52)))
    x = 1.0                                                        # the changing table, open: its shell on the wall, the tray, a mat with raised sides, the strap
    P += [C.rbox('sh', (0.86, 0.10, 0.52), (x, -0.05, 1.12), M['glaze0'], bev=0.03, segs=4), C.rbox('ty', (0.84, 0.46, 0.05), (x, -0.32, 0.86), M['glaze0'], bev=0.022, segs=4)]
    P.append(I._soft(M, 'c_grey', (0.72, 0.36, 0.035), (x, -0.31, 0.897), 0.016, 0.05))
    for s in (-1, 1): P += [C.rbox('sd', (0.035, 0.44, 0.09), (x + s * 0.40, -0.32, 0.905), M['glaze0'], bev=0.015, segs=3), pipe(M, 'steel', [(x + s * 0.415, -0.09, 1.05), (x + s * 0.415, -0.42, 0.88)], 0.008)]
    P.append(tube('sr', [(x, -0.12, 0.918), (x, -0.31, 0.945), (x, -0.50, 0.915)], radius=0.012, mat=M['c_navy'], res=8, bevel_res=1)); P.append(C.rbox('bk', (0.05, 0.035, 0.014), (x, -0.31, 0.955), M['black'], bev=0.004, segs=2))
    P.append(at(letters('BABY CHANGING', 0.045, M['c_navy'], (0, 0, 0), depth=0.002, bevel=0.0), (x, -0.102, 1.20)))
    x = 1.0
    P += [turned(M, 'steel', [(0, 0), (0.15, 0), (0.155, 0.01), (0.165, 0.56), (0.17, 0.57), (0.15, 0.60), (0.09, 0.62), (0.085, 0.60), (0, 0.58)], (x + 0.02, -0.20, 0), segs=40), turned(M, 'black', [(0.0, 0.0), (0.158, 0.0), (0.158, 0.03), (0, 0.03)], (x + 0.02, -0.20, 0), segs=40)]
    return P, 'dryers and changing table', O


B = {**{'ml_bay%d' % (n + 1): (lambda n=n: b_bay(n)) for n in range(2)}, 'ml_bags': b_bags, 'ml_sforms': b_sforms, 'ml_track': b_track, 'ml_hoop': b_hoop, 'ml_ttable': b_ttable, 'ml_bigbear': b_bigbear, 'ml_acc': b_acc,
     **{'ml_art%d' % (n + 1): (lambda n=n: b_art(n)) for n in range(5)}, 'ml_pend1': lambda: b_pend(0), 'ml_pend2': lambda: b_pend(1), 'ml_medal': b_medal, 'ml_kiosk': b_kiosk, 'ml_rope': b_rope, 'ml_sconce': b_sconce,
     'ml_booth': b_booth, 'ml_tray': b_tray, 'ml_stalls': b_stalls, 'ml_bookwall': b_bookwall, 'ml_vault': b_vault, 'ml_scent': b_scent, 'ml_column': b_column, 'ml_figures': b_figures, 'ml_china': b_china, 'ml_vanity': b_vanity, 'ml_dryers': b_dryers}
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
