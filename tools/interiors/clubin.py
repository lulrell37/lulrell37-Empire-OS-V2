"""Inside the Empire Hills Country Club (src/clubIn.js furnishes it): old-money California: limestone, oak, oxblood and green leather, brass.
Fronts face -Y; metres.
    .tools/blender.sh -b -t 2 --python tools/interiors/clubin.py -- all | ci_fire ci_sofa ...
Lounge: ci_fire ci_sofa ci_wing ci_low ci_rug ci_chand ci_honours ci_cups   Hall: ci_desk   Dining: ci_dtable ci_host
Lockers: ci_lock ci_bench   Pro shop: ci_clubs ci_shirts ci_till ci_bags
"""
import os, sys, math, random
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import jackie as J
import dion as DI
from jackie import tex_rug, grain
from steph import (D, C, Lz, rb, turned, pipe, at, flat, glow, RX, RY, RZ, TAU, softbox, loft, pbr, fab, ring)

D.MAKE.update({
    'ox': lambda: pbr('ci_oxblood', asset='Leather026', tint=(0.235, 0.030, 0.022), mix=0.92, rough=0.36, normal=0.5, size=512),
    'gleath': lambda: pbr('ci_greenleather', asset='Leather026', tint=(0.022, 0.085, 0.048), mix=0.92, rough=0.38, normal=0.5, size=512),
    'cog': lambda: pbr('ci_cognac', asset='Leather026', tint=(0.40, 0.17, 0.065), mix=0.90, rough=0.40, normal=0.5, size=512),
    'oak': lambda: pbr('ci_oak', asset='Wood051', tint=(0.33, 0.185, 0.090), mix=0.72, rough=0.40, normal=0.5, size=1024),
    'doak': lambda: pbr('ci_darkoak', asset='Wood051', tint=(0.125, 0.062, 0.031), mix=0.75, rough=0.34, normal=0.5, size=1024),
    'lime': lambda: pbr('ci_limestone', asset='Travertine009', tint=(0.66, 0.59, 0.47), mix=0.85, rough=0.72, normal=0.5, size=1024),
    'soot': lambda: pbr('ci_firebrick', asset='Concrete034', tint=(0.050, 0.040, 0.036), mix=0.85, rough=0.95, normal=1.0, size=512),
    'iron': lambda: pbr('ci_iron', asset='Metal049A', tint=(0.030, 0.028, 0.027), mix=0.95, rough=0.55, metal=0.3, normal=0.5, size=512),
    'brs': lambda: pbr('ci_brass', asset='Metal049A', tint=(0.76, 0.54, 0.22), rough=0.26, metal=1.0, normal=0.15, size=512),
    'steelc': lambda: pbr('ci_clubsteel', asset='Metal049A', tint=(0.72, 0.73, 0.76), rough=0.20, metal=1.0, normal=0.1, size=512),
    'silv': lambda: flat('ci_silver', (0.88, 0.88, 0.90), 0.13, metal=1.0), 'gilt': lambda: flat('ci_gilt', (0.86, 0.62, 0.24), 0.26, metal=1.0),
    'bark': lambda: pbr('ci_log', asset='Wood049', tint=(0.16, 0.10, 0.065), mix=0.6, rough=0.95, normal=1.3, size=512), 'ember': lambda: glow('ci_ember', (1.0, 0.26, 0.04), (1.0, 0.20, 0.02), 2.6),
    'fl': lambda: glow('ci_flame', (1.0, 0.62, 0.18), (1.0, 0.50, 0.10), 3.0), 'candle': lambda: glow('ci_candle', (1.0, 0.86, 0.62), (1.0, 0.74, 0.42), 2.6), 'wax': lambda: flat('ci_wax', (0.86, 0.80, 0.66), 0.5),
    'cloth': fab('ci_cloth', (0.84, 0.83, 0.80), 0.95, 0.45), 'chairf': fab('ci_chairgreen', (0.040, 0.105, 0.068), 0.92), 'nap': fab('ci_napkin', (0.045, 0.13, 0.085), 0.9, 0.5),
    'pol0': fab('ci_polo0', (0.80, 0.80, 0.79)), 'pol1': fab('ci_polo1', (0.030, 0.12, 0.075)), 'pol2': fab('ci_polo2', (0.025, 0.045, 0.12)), 'pol3': fab('ci_polo3', (0.62, 0.36, 0.38)), 'pol4': fab('ci_polo4', (0.46, 0.60, 0.70)), 'pol5': fab('ci_polo5', (0.66, 0.55, 0.30)),
    'grip': lambda: flat('ci_grip', (0.018, 0.018, 0.02), 0.85), 'graph': lambda: flat('ci_graphite', (0.02, 0.022, 0.026), 0.25, coat=0.6), 'whitep': lambda: flat('ci_white', (0.84, 0.84, 0.82), 0.35), 'boxg': lambda: flat('ci_box', (0.035, 0.14, 0.09), 0.45), 'boxw': lambda: flat('ci_boxw', (0.80, 0.80, 0.77), 0.5),
    'glassv': lambda: flat('ci_glass', (0.84, 0.92, 0.92), 0.03, alpha=0.08), 'warmst': lambda: glow('ci_strip', (1.0, 0.86, 0.62), (1.0, 0.78, 0.50), 1.7), 'paperc': lambda: flat('ci_paper', (0.78, 0.74, 0.64), 0.9),
})
ball = DI.ball


def panel(M, m, w, h, x, y, z, t=0.022, bw=0.075):
    """a frame-and-panel door or panel, its middle raised: centre at x, z; its face at y - t/2"""
    P = [rb(M, m, (bw, t, h), (x + s * (w / 2 - bw / 2), y, z), 0.003) for s in (-1, 1)] + [rb(M, m, (w - 2 * bw, t, bw), (x, y, z + s * (h / 2 - bw / 2)), 0.003) for s in (-1, 1)]
    a, b = w / 2 - bw + 0.003, h / 2 - bw + 0.003
    R = lambda k, d: [(x - a + k, y + d, z - b + k), (x + a - k, y + d, z - b + k), (x + a - k, y + d, z + b - k), (x - a + k, y + d, z + b - k)]
    P.append(loft('pn', [R(0, t / 2), R(0, 0.002), R(0.028, -t / 2 + 0.004), R(0.034, -t / 2 + 0.004)], M[m], cap_end=True, smooth=False))
    C.uv_box(P[-1], 1.2)
    return P


def crown(M, m, w, d, z, h=0.09, y=0.0):
    """a cornice run round three sides: stepped and coved"""
    pr = [(0, 0), (0.010, 0.004), (0.012, 0.020), (0.022, 0.034), (0.040, 0.052), (0.058, 0.060), (0.060, 0.075), (0.070, 0.078), (0.070, h)]
    R = [[(-w / 2 - o, y + d / 2, z + u), (-w / 2 - o, y - d / 2 - o, z + u), (w / 2 + o, y - d / 2 - o, z + u), (w / 2 + o, y + d / 2, z + u)] for o, u in pr]
    o = loft('crown', R, M[m], cap_start=True, cap_end=True, smooth=False)
    C.uv_box(o, 1.2)
    return [o]


# ---------------------------------------------------------------- seats: one leather shell swept round the back and both arms
def shell(M, m, W, Dp, t, top, z0, roll, cols, rows=3, rc=0.17, deep=0.026):
    """top(u): the height along the way round (u 0 = one arm's front, 1 = the other's). The inside is buttoned."""
    a, y0, y1 = W / 2 - t / 2, -Dp / 2 + 0.02, Dp / 2 - t / 2
    path, c = [], rc
    def line(p, q, n):
        for k in range(n):
            f = k / n
            path.append((p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f))
    n1, n2 = max(8, round((y1 - c - y0) / 0.022)), max(10, round((2 * a - 2 * c) / 0.022))
    line((-a, y0), (-a, y1 - c), n1)
    path += [(-a + c - c * math.cos(q), y1 - c + c * math.sin(q)) for q in [k * math.pi / 2 / 10 for k in range(10)]]
    line((-a + c, y1), (a - c, y1), n2)
    path += [(a - c + c * math.sin(q), y1 - c + c * math.cos(q)) for q in [k * math.pi / 2 / 10 for k in range(10)]]
    line((a, y1 - c), (a, y0), n1)
    path.append((a, y0))
    S = [0.0]
    for p, q in zip(path, path[1:]):
        S.append(S[-1] + math.hypot(q[0] - p[0], q[1] - p[1]))
    L, rings = S[-1], []
    for i, (x, y) in enumerate(path):
        p, q = path[max(0, i - 1)], path[min(len(path) - 1, i + 1)]
        dx, dy = q[0] - p[0], q[1] - p[1]
        l = math.hypot(dx, dy)
        nx, ny = dy / l, -dx / l                             # to the inside
        u = S[i] / L
        H = top(u)
        rr = roll
        sec = [(-t / 2, z0), (-t / 2 - 0.004, z0 + 0.10), (-t / 2 - 0.006, (z0 + H) / 2), (-t / 2 - 0.012, H - 2 * rr)]
        sec += [(-0.014 + rr * math.cos(b), H - rr + rr * math.sin(b)) for b in [math.radians(205 - k * 235 / 16) for k in range(17)]]
        z1, zs = H - 1.62 * rr, z0 + 0.12
        for k in range(17):                                  # down the inside, buttoned in diamonds
            f = k / 16
            z = z1 + (zs - z1) * f
            cu, cv = u * cols, (1 - f) * rows
            row = math.floor(cv)
            fu, fv = abs(((cu + (row % 2) * 0.5) % 1) - 0.5) * 2, abs((cv % 1) - 0.5) * 2
            dim = math.exp(-(math.hypot((1 - fu) * L / cols / 2, (1 - fv) * (z1 - zs) / rows / 2) / 0.030) ** 2)
            seam = math.exp(-((1 - fu) * L / cols / 2 / 0.012) ** 2) * 0.28
            fade = min(1, u * 14, (1 - u) * 14, f * 5 + 0.2, (1 - f) * 6)
            sec.append((t / 2 - 0.012 + 0.012 * math.cos(fu * math.pi / 2) * fade - deep * max(dim, seam) * fade, z))
        sec.append((t / 2 - 0.02, z0))
        rings.append([(x + nx * o, y + ny * o, z) for o, z in sec])
    P = [loft('shell', rings, M[m], cap_start=True, cap_end=True)]
    C.uv_box(P[0], 1.4)
    for i in (0, -1):                                        # the arm fronts: a pleated scroll and a row of brass nails round it
        x, y = path[i]
        H = top(0)
        P.append(at(turned(M, m, [(0, -0.012), (roll * 0.94, -0.012), (roll * 0.99, 0.0), (roll * 0.84, 0.010), (roll * 0.72, 0.004), (0.022, 0.010), (0.018, 0.016), (0, 0.018)], (0, 0, 0), None, 36), (x + (0.014 if i == 0 else -0.014) * -1 * 1, y - 0.006, H - roll), RX(90)))
        P += [ball(M, 'brs', 0.0062, (x + s * (t / 2 - 0.014), y - 0.004, z0 + 0.03 + k * (H - 2.1 * roll - z0 - 0.03) / 15), 10) for s in (-1, 1) for k in range(16)]
    P += [ball(M, 'brs', 0.0062, (-W / 2 + t + 0.02 + k * (W - 2 * t - 0.04) / max(1, round((W - 2 * t) / 0.03)), -Dp / 2 + 0.030, z0 + 0.022), 8) for k in range(round((W - 2 * t) / 0.03) + 1)]
    return P


def bun(M, x, y, h, m='doak'):
    return turned(M, m, [(0, 0), (0.024, 0), (0.028, 0.006), (0.030, h * 0.30), (0.043, h * 0.55), (0.043, h * 0.74), (0.030, h * 0.90), (0.034, h), (0, h)], (x, y, 0), None, 28)


def seat(M, m, W, Dp, t, seats, z0, zt=0.44):
    P, inner = [], W - 2 * t + 0.02
    P.append(softbox('rail', (inner, Dp - t - 0.06, 0.16), radius=0.02, step=0.08, mat=M[m], loc=(0, -t / 2 + 0.05, z0 + 0.08)))
    w = inner / seats
    for k in range(seats):
        def crownd(co, half, r):
            co = co.copy()
            f = np.clip(1 - (co[:, 0] / half[0]) ** 2, 0, 1) * np.clip(1 - (co[:, 1] / half[1]) ** 2, 0, 1)
            co[:, 2] += np.where(co[:, 2] > 0, 0.024, 0) * f ** 0.6
            return co
        x = -inner / 2 + w * (k + 0.5)
        P.append(softbox('cush', (w - 0.006, Dp - t - 0.03, zt - z0 - 0.15), radius=0.05, step=0.03, mat=M[m], loc=(x, -t / 2 + 0.03, (zt + z0 + 0.15) / 2), deform=crownd))
        for z in (z0 + 0.175, zt - 0.02):                    # piping round the cushion's front
            P.append(pipe(M, m, [(x - w / 2 + 0.02, -Dp / 2 + 0.05, z), (x - w / 2 + 0.05, -Dp / 2 + 0.030, z), (x + w / 2 - 0.05, -Dp / 2 + 0.030, z), (x + w / 2 - 0.02, -Dp / 2 + 0.05, z)], 0.005))
    return P


def b_sofa():
    """a chesterfield in oxblood leather: the back and arms one height, rolled, buttoned; three cushions; brass nails; turned feet"""
    M, W, Dp, t = Lz(), 2.3, 0.94, 0.20
    P = shell(M, 'ox', W, Dp, t, lambda u: 0.735, 0.13, 0.092, 24) + seat(M, 'ox', W, Dp, t, 3, 0.13)
    P += [bun(M, sx * (W / 2 - 0.11), sy, 0.135) for sx in (-1, 1) for sy in (-Dp / 2 + 0.10, Dp / 2 - 0.10)]
    return P, 'An oxblood leather chesterfield', {}


def b_wing():
    """a wing chair in green leather, high back, a loose cushion, brass nails, turned feet"""
    M, W, Dp, t = Lz(), 0.86, 0.90, 0.13
    sm = lambda a, b, v: (lambda k: k * k * (3 - 2 * k))(max(0, min(1, (v - a) / (b - a))))
    top = lambda u: 0.66 + 0.46 * sm(0.17, 0.31, min(u, 1 - u)) + 0.045 * math.cos((u - 0.5) * 3.0) * sm(0.28, 0.4, min(u, 1 - u))
    P = shell(M, 'gleath', W, Dp, t, top, 0.15, 0.058, 11, 5, rc=0.13, deep=0.020) + seat(M, 'gleath', W, Dp, t, 1, 0.15, 0.47)
    P += [bun(M, sx * (W / 2 - 0.09), sy, 0.155) for sx in (-1, 1) for sy in (-Dp / 2 + 0.09, Dp / 2 - 0.09)]
    return P, 'A green leather wing chair', {}


def b_low():
    """a low dark oak table on turned legs, a brass tray with a decanter and two glasses, golf books, a silver bowl"""
    M, P = Lz(), []
    L, W, H = 1.35, 0.80, 0.44
    P += [rb(M, 'doak', (L, W, 0.035), (0, 0, H - 0.0175), 0.010), rb(M, 'doak', (L - 0.14, W - 0.14, 0.075), (0, 0, H - 0.07), 0.004), rb(M, 'doak', (L - 0.16, W - 0.16, 0.022), (0, 0, 0.13), 0.004)]
    for sx in (-1, 1):
        for sy in (-1, 1):
            P.append(turned(M, 'doak', [(0, 0), (0.018, 0), (0.026, 0.02), (0.026, 0.05), (0.018, 0.065), (0.030, 0.085), (0.034, 0.12), (0.034, 0.145), (0.022, 0.165), (0.030, 0.20), (0.031, 0.27), (0.022, 0.31), (0.034, 0.325), (0.034, 0.40), (0, 0.40)], (sx * (L / 2 - 0.085), sy * (W / 2 - 0.085), 0), None, 28))
    P.append(turned(M, 'brs', [(0, 0), (0.20, 0), (0.215, 0.012), (0.218, 0.022), (0.212, 0.022), (0.198, 0.006), (0, 0.005)], (0.33, 0.02, H), None, 56))
    P += [turned(M, 'crys', [(0, 0), (0.05, 0), (0.055, 0.01), (0.056, 0.10), (0.03, 0.14), (0.016, 0.155), (0.016, 0.20), (0.024, 0.21), (0, 0.21)], (0.30, 0.09, H + 0.006), None, 26), turned(M, 'amberg', [(0, 0.004), (0.047, 0.005), (0.05, 0.075), (0, 0.076)], (0.30, 0.09, H + 0.006), None, 26), ball(M, 'crys', 0.022, (0.30, 0.09, H + 0.236), 16)]
    for x, y in ((0.40, -0.05), (0.27, -0.07)):
        P += [turned(M, 'crys', [(0, 0), (0.034, 0), (0.039, 0.004), (0.041, 0.085), (0.0385, 0.085), (0.036, 0.010), (0, 0.009)], (x, y, H + 0.006), None, 22), turned(M, 'amberg', [(0, 0.011), (0.034, 0.011), (0.0355, 0.032), (0, 0.032)], (x, y, H + 0.006), None, 22)]
    for i, (m, a, k) in enumerate((('boxg', 3, 1.0), ('paperc', -5, 0.94), ('ox', 8, 0.82))):
        P += [at(rb(M, m, (0.30 * k, 0.23 * k, 0.026), (0, 0, 0), 0.003), (-0.36, 0.04, H + 0.013 + i * 0.027), RZ(a)), at(rb(M, 'paperc', (0.29 * k, 0.222 * k, 0.020), (0.008, -0.004, 0), 0.001), (-0.36, 0.04, H + 0.013 + i * 0.027), RZ(a))]
    P.append(turned(M, 'silv', [(0, 0), (0.036, 0), (0.030, 0.010), (0.014, 0.018), (0.05, 0.04), (0.082, 0.075), (0.086, 0.082), (0.078, 0.078), (0.045, 0.045), (0, 0.03)], (-0.34, 0.03, H + 0.081), None, 40))
    P += [ball(M, 'whitep', 0.0214, (-0.34 + 0.03 * math.cos(k * 2.1), 0.03 + 0.03 * math.sin(k * 2.1), H + 0.143 + 0.012 * (k == 3)), 18) for k in range(4)]
    return P, 'A low oak table with a decanter tray', {}


def b_fire():
    """the great room's fireplace: a limestone surround with fluted pilasters and a carved shield, a hood rising to the ceiling, a firebrick box, logs burning
    on iron dogs, a brass fender, tongs and a basket of logs"""
    M, P = Lz(), []
    W, H, ow, oh = 2.7, 1.52, 1.44, 1.02
    # the back and sides of the firebox, splayed; the hearth
    B = [(-ow / 2, -0.14), (-ow / 2 + 0.16, 0.30), (ow / 2 - 0.16, 0.30), (ow / 2, -0.14)]
    box = loft('box', [[(x, y, z) for x, y in B] for z in (0.05, 0.45, 0.85, 1.12)], M['soot'], closed=False, smooth=False)
    C.uv_box(box, 0.9)
    P += [box, rb(M, 'soot', (ow, 0.5, 0.05), (0, 0.08, 1.10), 0.002), rb(M, 'lime', (W + 0.5, 0.62, 0.07), (0, -0.40, 0.035), 0.014), rb(M, 'soot', (ow - 0.02, 0.46, 0.012), (0, 0.08, 0.066), 0.002)]
    for s in (-1, 1):                                        # jambs: plinth, fluted shaft, capital
        x = s * (ow / 2 + 0.29)
        P += [rb(M, 'lime', (0.60, 0.46, 0.17), (x, -0.01, 0.155), 0.012), rb(M, 'lime', (0.54, 0.36, 0.80), (x, 0.03, 0.62), 0.006), rb(M, 'lime', (0.60, 0.44, 0.06), (x, 0.0, 1.03), 0.014), rb(M, 'lime', (0.56, 0.41, 0.035), (x, 0.015, 0.985), 0.010)]
        for k in range(6):
            P.append(at(turned(M, 'lime', [(0, 0), (0.030, 0.0), (0.030, 0.70), (0, 0.70)], (0, 0, 0), None, 16), (x - 0.20 + k * 0.08, -0.150, 0.26)))
        P += [rb(M, 'lime', (0.62, 0.16, 0.030), (x, -0.16, 0.20), 0.010)]
    P += [rb(M, 'lime', (W, 0.42, 0.30), (0, 0.0, 1.21), 0.010), rb(M, 'lime', (W + 0.05, 0.47, 0.035), (0, -0.02, 1.375), 0.012), rb(M, 'lime', (W + 0.12, 0.54, 0.05), (0, -0.05, 1.42), 0.016), rb(M, 'lime', (W + 0.22, 0.62, 0.055), (0, -0.085, H - 0.045), 0.018)]
    # the lintel's carving: a moulded frame, two rosettes, the club's shield with crossed clubs
    for s in (-1, 1):
        P += [rb(M, 'lime', (0.86, 0.018, 0.018), (s * 0.72, -0.215, 1.21 + q * 0.095), 0.006) for q in (-1, 1)] + [rb(M, 'lime', (0.018, 0.018, 0.21), (s * (0.72 + q * 0.43), -0.215, 1.21), 0.006) for q in (-1, 1)]
        P.append(at(turned(M, 'lime', [(0, -0.01), (0.062, -0.01), (0.062, 0.006), (0.050, 0.014), (0.044, 0.006), (0.020, 0.010), (0.014, 0.022), (0, 0.026)], (0, 0, 0), None, 40), (s * 0.72, -0.214, 1.21), RX(90)))
        P += [at(softbox('pet', (0.030, 0.012, 0.050), radius=0.005, step=0.012, mat=M['lime']), (s * 0.72 + 0.036 * math.cos(a), -0.226, 1.21 + 0.036 * math.sin(a)), RY(90 - math.degrees(a))) for a in [k * TAU / 8 for k in range(8)]]
    sh = [(-0.13, 0.13), (-0.05, 0.15), (0, 0.135), (0.05, 0.15), (0.13, 0.13), (0.135, 0.0), (0.10, -0.09), (0, -0.165), (-0.10, -0.09), (-0.135, 0.0)]
    P.append(loft('shield', [[(x * k, -0.21 - d, 1.215 + z * k) for x, z in sh] for k, d in ((1, 0), (1, 0.030), (0.94, 0.042), (0.84, 0.042), (0.80, 0.030))], M['lime'], cap_end=True, smooth=False))
    P += [pipe(M, 'gilt', [(s * 0.075, -0.246, 1.30), (-s * 0.060, -0.246, 1.135), (-s * 0.088, -0.246, 1.128)], 0.0055) for s in (-1, 1)] + [ball(M, 'gilt', 0.016, (0, -0.250, 1.15 + 0.115), 14)]
    # the hood: plastered, tapering, a limestone band at its foot and at the ceiling
    hz = lambda k: [(-1.16 + 0.34 * k, 0.21, H + 2.76 * k), (-1.16 + 0.34 * k, -0.16 + 0.19 * k, H + 2.76 * k), (1.16 - 0.34 * k, -0.16 + 0.19 * k, H + 2.76 * k), (1.16 - 0.34 * k, 0.21, H + 2.76 * k)]
    P += [loft('hood', [hz(0), hz(0.5), hz(1)], M['plas'], smooth=False), rb(M, 'lime', (2.40, 0.42, 0.08), (0, 0.015, H + 0.03), 0.014), rb(M, 'lime', (1.76, 0.26, 0.10), (0, 0.10, H + 2.76), 0.014)]
    # a landscape over the mantel in a gilt frame
    P += C and picture(M, 1.30, 0.86, (0, -0.125, H + 0.80), 'ci_paint_course', course_art, tilt=-3.9)
    # fire: two iron dogs, a grate, five logs, embers, flames
    for s in (-1, 1):
        P += [pipe(M, 'iron', [(s * 0.34, -0.12, 0.075), (s * 0.34, -0.12, 0.40)], 0.012), ball(M, 'brs', 0.030, (s * 0.34, -0.12, 0.425), 18), pipe(M, 'iron', [(s * 0.34, -0.12, 0.17), (s * 0.34, 0.24, 0.17), (s * 0.34, 0.24, 0.07)], 0.011), pipe(M, 'iron', [(s * 0.42, -0.14, 0.07), (s * 0.34, -0.12, 0.13), (s * 0.26, -0.14, 0.07)], 0.011)]
    r = random.Random(3)
    def log(a, b, rad):
        d = [b[k] - a[k] for k in range(3)]
        l = math.sqrt(sum(v * v for v in d))
        ux, uy = d[0] / l, d[1] / l
        q = []
        for i in range(7):
            f = i / 6
            c = [a[k] + d[k] * f for k in range(3)]
            rr = rad * (1 + 0.05 * math.sin(i * 2.3 + rad * 90))
            q.append([(c[0] - uy * rr * math.cos(t) * (1 + 0.05 * math.sin(3 * t + i)), c[1] + ux * rr * math.cos(t), c[2] + rr * math.sin(t) * (1 + 0.06 * math.cos(2 * t))) for t in [j * TAU / 16 for j in range(16)]])
        return [loft('log', q, M['bark']), loft('e0', [q[0], [tuple(a[k] + (p[k] - a[k]) * 0.3 for k in range(3)) for p in q[0]]], M['oak'], cap_end=True), loft('e1', [q[-1][::-1], [tuple(b[k] + (p[k] - b[k]) * 0.3 for k in range(3)) for p in q[-1][::-1]]], M['oak'], cap_end=True)]
    for a, b, rad in (((-0.46, 0.14, 0.245), (0.45, 0.17, 0.250), 0.072), ((-0.40, -0.03, 0.235), (0.47, -0.01, 0.240), 0.064), ((-0.36, 0.06, 0.365), (0.38, 0.10, 0.360), 0.060), ((-0.20, -0.04, 0.44), (0.30, 0.17, 0.455), 0.046)):
        P += log(a, b, rad)
    P += [at(softbox('coal', (0.07 + 0.05 * r.random(), 0.06, 0.035), radius=0.014, step=0.03, mat=M['ember' if k % 3 else 'soot']), (r.uniform(-0.40, 0.40), r.uniform(-0.06, 0.20), 0.088), RZ(r.uniform(0, 180))) for k in range(26)]
    for k in range(17):
        x, y, h = r.uniform(-0.32, 0.32), r.uniform(0.0, 0.16), r.uniform(0.18, 0.44)
        h *= 1 - abs(x) * 1.1
        w = r.uniform(0.026, 0.046)
        q = [[(x + 0.03 * math.sin(f * 5 + k) * f + w * p * math.cos(a), y + w * 0.5 * p * math.sin(a), 0.34 + h * f) for a in [j * TAU / 10 for j in range(10)]] for f, p in ((0, 0.35), (0.12, 0.9), (0.3, 1.0), (0.55, 0.62), (0.8, 0.26), (1, 0.02))]
        P.append(loft('flame', q, M['fl' if k % 4 else 'ember'], cap_start=True, cap_end=True))
    # the fender, the irons, the log basket
    fx, fy = 0.86, -0.62
    path = [(-fx, -0.24, 0.0), (-fx, fy, 0.0), (fx, fy, 0.0), (fx, -0.24, 0.0)]
    P += [pipe(M, 'brs', [(x, y, z) for x, y, _ in path], rad) for z, rad in ((0.10, 0.012), (0.33, 0.016))]
    n = 40
    P += [turned(M, 'brs', [(0, 0), (0.0055, 0), (0.0055, 0.07), (0.010, 0.09), (0.0055, 0.11), (0.0055, 0.23), (0, 0.23)], (-fx + 2 * fx * k / n, fy, 0.10), None, 10) for k in range(n + 1)]
    P += [turned(M, 'brs', [(0, 0), (0.026, 0), (0.028, 0.012), (0.012, 0.028), (0.012, 0.04), (0, 0.04)], (s * fx, y, 0.068), None, 22) for s in (-1, 1) for y in (fy, -0.24)]
    x = -1.22
    P += [turned(M, 'brs', [(0, 0), (0.12, 0), (0.12, 0.014), (0.02, 0.03), (0.009, 0.05), (0.009, 0.66), (0.022, 0.69), (0, 0.72)], (x, -0.48, 0.07), None, 30), pipe(M, 'brs', [(x - 0.085, -0.48, 0.70), (x + 0.085, -0.48, 0.70)], 0.006)]
    for k in range(4):
        px = x - 0.075 + 0.05 * k
        P += [pipe(M, 'iron', [(px, -0.50, 0.12), (px, -0.50, 0.68)], 0.0055), turned(M, 'brs', [(0, 0), (0.008, 0.0), (0.014, 0.03), (0.010, 0.07), (0, 0.075)], (px, -0.50, 0.675), None, 14)]
    P += [rb(M, 'iron', (0.075, 0.006, 0.10), (x - 0.075, -0.50, 0.13), 0.003), at(turned(M, 'grip', [(0, 0), (0.03, 0), (0.036, 0.10), (0.012, 0.12), (0, 0.12)], (0, 0, 0), None, 18), (x + 0.075, -0.50, 0.09))]
    bx_ = 1.26
    P += [loft('bask', [[(bx_ + a * k * math.cos(t), -0.46 + a * 0.8 * k * math.sin(t), z) for t in [j * TAU / 44 for j in range(44)]] for k, z in ((0.80, 0.07), (0.92, 0.17), (1.0, 0.30), (1.03, 0.34), (0.97, 0.34), (0.90, 0.17), (0.78, 0.09))], M['wick'], cap_start=True, cap_end=True) for a in (0.24,)]
    for k in range(6):
        P += log((bx_ - 0.24, -0.58 + 0.055 * (k % 5) + 0.02 * (k == 5), 0.36 + 0.09 * (k // 3) - 0.03 * (k % 2)), (bx_ + 0.24, -0.56 + 0.055 * (k % 5), 0.37 + 0.09 * (k // 3) - 0.03 * (k % 2)), 0.048)
    # on the mantel: a carriage clock, two candlesticks, a silver cup
    z = H - 0.018
    P += [rb(M, 'brs', (0.15, 0.11, 0.02), (0, -0.23, z + 0.01), 0.004), rb(M, 'brs', (0.15, 0.11, 0.02), (0, -0.23, z + 0.21), 0.004), rb(M, 'whitep', (0.10, 0.02, 0.13), (0, -0.255, z + 0.115), 0.002), rb(M, 'glassv', (0.125, 0.09, 0.18), (0, -0.23, z + 0.11), 0.002), pipe(M, 'brs', [(-0.05, -0.23, z + 0.22), (-0.045, -0.23, z + 0.26), (0.045, -0.23, z + 0.26), (0.05, -0.23, z + 0.22)], 0.005)]
    P += [pipe(M, 'brs', [(sx * 0.066, -0.23 + sy * 0.047, z + 0.02), (sx * 0.066, -0.23 + sy * 0.047, z + 0.20)], 0.006) for sx in (-1, 1) for sy in (-1, 1)] + [rb(M, 'iron', (0.003, 0.002, 0.045), (0, -0.267, z + 0.135), 0), at(rb(M, 'iron', (0.003, 0.002, 0.034), (0, 0, 0.015), 0), (0, -0.267, z + 0.115), RY(70)), ]
    for s in (-1, 1):
        P += [turned(M, 'silv', [(0, 0), (0.05, 0), (0.052, 0.008), (0.02, 0.022), (0.011, 0.05), (0.017, 0.10), (0.009, 0.13), (0.009, 0.20), (0.022, 0.225), (0.022, 0.235), (0, 0.235)], (s * 0.62, -0.23, z), None, 28), turned(M, 'wax', [(0, 0), (0.0105, 0), (0.0105, 0.16), (0, 0.166)], (s * 0.62, -0.23, z + 0.235), None, 14)]
    P += cup(M, 1.02, -0.23, z, 0.30, 'silv') + cup(M, -1.02, -0.23, z, 0.24, 'silv')
    return P, 'A limestone fireplace, burning', {'origin': (0, 0, 0)}


def cup(M, x, y, z, h, m='silv', base=True):
    """a two-handled trophy cup on a dark plinth"""
    b = h * 0.20 if base else 0
    k = (h - b) / 0.30
    P = [turned(M, 'doak', [(0, 0), (0.062 * k, 0), (0.062 * k, b * 0.9), (0.055 * k, b), (0, b)], (x, y, z), None, 30)] if base else []
    P.append(turned(M, m, [(0, 0), (0.046 * k, 0), (0.044 * k, 0.010 * k), (0.018 * k, 0.026 * k), (0.012 * k, 0.05 * k), (0.021 * k, 0.062 * k), (0.012 * k, 0.074 * k), (0.030 * k, 0.092 * k), (0.062 * k, 0.13 * k), (0.074 * k, 0.18 * k), (0.071 * k, 0.24 * k), (0.082 * k, 0.262 * k), (0.078 * k, 0.263 * k), (0.066 * k, 0.24 * k), (0.066 * k, 0.18 * k), (0, 0.11 * k)], (x, y, z + b), None, 40))
    P += [pipe(M, m, [(x + s * q * k, y, z + b + u * k) for q, u in ((0.070, 0.225), (0.098, 0.245), (0.122, 0.225), (0.118, 0.18), (0.092, 0.148), (0.066, 0.140))], 0.0048 * k) for s in (-1, 1)]
    if base:
        P.append(rb(M, m, (0.06 * k, 0.003, b * 0.55), (x, y - 0.0625 * k, z + b * 0.48), 0.0))
    return P


def course_art(u, v):
    """an oil painting of the course: hills, a lake, a green with its flag, big trees, evening light"""
    r = np.random.default_rng(9)
    n = sum(np.kron(r.random((2 ** k, 2 ** k)), np.ones((1024 // 2 ** k,) * 2)) / 2 ** (k - 3) for k in (4, 5, 6, 7)) / 1.9
    y = v + (n - 0.5) * 0.02
    x = u
    sky = np.stack([0.80 - 0.36 * np.clip((y - 0.55) / 0.45, 0, 1), 0.62 - 0.14 * np.clip((y - 0.55) / 0.45, 0, 1), 0.42 + 0.20 * np.clip((y - 0.55) / 0.45, 0, 1)], -1)
    cl = np.clip(np.sin(x * 9 + 6 * n) * np.sin(y * 21 + 3 * n) * 1.4 - 0.4, 0, 1)[..., None] * np.clip((y - 0.6) * 5, 0, 1)[..., None]
    c = sky * (1 - 0.35 * cl) + np.array((0.95, 0.80, 0.62)) * 0.35 * cl
    def lay(mask, col, k=0.30):
        nonlocal c
        m = np.clip(mask * 90, 0, 1)[..., None]
        c = c * (1 - m) + np.array(col) * (1 - k / 2 + k * n[..., None]) * m
    lay(0.62 + 0.05 * np.sin(x * 5 + 1) + 0.02 * np.sin(x * 13) - y, (0.36, 0.40, 0.42))
    lay(0.55 + 0.05 * np.sin(x * 4 + 3) + 0.015 * np.sin(x * 17) - y, (0.22, 0.31, 0.22))
    lay(0.46 + 0.02 * np.sin(x * 6) - y, (0.27, 0.40, 0.13))
    lay(1 - np.hypot((x - 0.66) / 0.30, (y - 0.37) / 0.045), (0.44, 0.50, 0.50), 0.5)
    lay(0.30 + 0.05 * np.sin(x * 3 + 0.4) - y, (0.20, 0.34, 0.08), 0.5)
    lay(1 - np.hypot((x - 0.34) / 0.20, (y - 0.24) / 0.055), (0.36, 0.52, 0.16), 0.2)
    lay(1 - np.hypot((x - 0.56) / 0.07, (y - 0.19) / 0.022), (0.80, 0.70, 0.48), 0.2)
    for tx, ty, s in ((0.10, 0.52, 0.17), (0.02, 0.44, 0.15), (0.90, 0.50, 0.15), (0.97, 0.40, 0.13), (0.80, 0.46, 0.07), (0.20, 0.45, 0.07)):
        lay(0.006 * s / 0.1 - np.abs(x - tx) - np.clip(y - ty, 0, 1) * 9 - np.clip(ty - 0.26 * s / 0.12 - y, 0, 1) * 9, (0.12, 0.08, 0.05))
        lay(1 - np.hypot((x - tx) / s, (y - ty) / (s * 0.85)) + (n - 0.5) * 0.9, (0.13, 0.21, 0.07), 0.9)
    lay(0.0022 - np.abs(x - 0.35) - np.clip(0.245 - y, 0, 1) * 9 - np.clip(y - 0.37, 0, 1) * 9, (0.85, 0.83, 0.78))
    lay(np.minimum(0.022 - np.abs(x - 0.373), 0.013 - np.abs(y - 0.357)), (0.62, 0.07, 0.04))
    return np.clip(c, 0, 1)


def picture(M, w, h, loc, name, art, tilt=0.0):
    """a painting in a carved gilt frame, front to -y, its middle at loc"""
    q = C.mesh_obj('cv', [(-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2)], [(0, 1, 2, 3)], pbr(name, rough=0.55, maps={'Color': C.gen_map(name + '_v1', 1024, art)}))
    uv = q.data.uv_layers.new(name='UVMap')
    for i, t in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[i].uv = t
    F = [(0.0, 0.004), (0.006, 0.012), (0.018, 0.016), (0.030, 0.010), (0.046, 0.030), (0.066, 0.040), (0.082, 0.034), (0.090, 0.018), (0.092, -0.012)]
    fr = loft('fr', [[(-w / 2 - o, -d, -h / 2 - o), (w / 2 + o, -d, -h / 2 - o), (w / 2 + o, -d, h / 2 + o), (-w / 2 - o, -d, h / 2 + o)] for o, d in F], M['gilt'], smooth=False)
    P = [q, fr]
    for sx in (-1, 1):
        for sz in (-1, 1):
            P.append(at(turned(M, 'gilt', [(0, 0), (0.05, 0), (0.046, 0.010), (0.024, 0.014), (0.018, 0.006), (0.010, 0.018), (0, 0.02)], (0, 0, 0), None, 24), (sx * (w / 2 + 0.052), -0.034, sz * (h / 2 + 0.052)), RX(90)))
    return [at(p, loc, RX(tilt)) for p in P]


D.MAKE['plas'] = lambda: pbr('ci_plaster', asset='Concrete034', tint=(0.80, 0.77, 0.69), mix=0.93, rough=0.9, normal=0.5, size=512)


def b_rug():
    """the hall and lounge carpet: a wool rug in deep red and navy, a medallion, a field of small flowers, three borders"""
    W, H = 4.6, 3.2
    def art(u, v):
        x, y = (u - 0.5) * W, (v - 0.5) * H
        ax, ay = np.abs(x), np.abs(y)
        e = np.minimum(W / 2 - ax, H / 2 - ay)
        red, navy, iv, gold, gr = (np.array(q) for q in ((0.23, 0.030, 0.028), (0.030, 0.040, 0.095), (0.62, 0.54, 0.40), (0.42, 0.26, 0.09), (0.09, 0.14, 0.09)))
        c = np.ones(u.shape + (3,)) * red
        put = lambda m, q: np.where(m[..., None], q, c)
        k = 0.23                                            # the field: rosettes on a lattice, leaves between
        gx, gy = (x / k + 0.5) % 1 - 0.5, (y / k + 0.5) % 1 - 0.5
        rr, th = np.hypot(gx, gy), np.arctan2(gy, gx)
        c = put(rr < 0.20 + 0.06 * np.cos(6 * th), navy); c = put(rr < 0.13 + 0.03 * np.cos(6 * th), gold); c = put(rr < 0.055, iv)
        hx, hy = (x / k) % 1 - 0.5, (y / k) % 1 - 0.5
        c = put((np.abs(hx) * 1.0 + np.abs(hy) * 2.6 < 0.24), gr); c = put((np.abs(hx) * 2.6 + np.abs(hy) < 0.24), gr)
        d, th = np.hypot(x / 1.15, y / 0.82), np.arctan2(y / 0.82, x / 1.15)   # the medallion
        lob = 1 + 0.07 * np.cos(16 * th)
        for q, col in ((1.0, iv), (0.965, navy), (0.80, gold), (0.775, red), (0.50, iv), (0.475, navy), (0.27, gold), (0.245, red), (0.10, iv)):
            c = put(d < q * lob, col)
        pet = np.abs(((th / TAU * 16) % 1) - 0.5) * 2
        c = put((d > 0.83) & (d < 0.93) & (pet < 0.45), gold); c = put((d > 0.53) & (d < 0.74) & (pet < 0.40 * np.sin((d - 0.53) / 0.21 * np.pi)), iv); c = put((d > 0.29) & (d < 0.45) & (pet < 0.5), gold)
        a = np.hypot(np.maximum(0, W / 2 - 0.44 - ax) / 0.62, np.maximum(0, H / 2 - 0.44 - ay) / 0.62)   # corner quarters
        c = put((a < 1 + 0.06 * np.cos(14 * np.arctan2(ay - H / 2, ax - W / 2))) & (e > 0.44), navy); c = put((a < 0.72) & (e > 0.44), gold); c = put((a < 0.68) & (e > 0.44), red)
        for lo, hi, col in ((0.0, 0.05, navy), (0.05, 0.065, iv), (0.065, 0.14, red), (0.14, 0.155, iv), (0.155, 0.36, navy), (0.36, 0.375, iv), (0.375, 0.43, red), (0.43, 0.445, gold)):
            c = put((e >= lo) & (e < hi), col)
        s = np.where(W / 2 - ax < H / 2 - ay, y, x)        # what runs along the borders
        q = 0.205
        g1, g2 = (s / q) % 1 - 0.5, (e - 0.2575) / q
        rr, th = np.hypot(g1, g2), np.arctan2(g2, g1)
        B = (e > 0.16) & (e < 0.355)
        c = put(B & (rr < 0.34 + 0.05 * np.cos(8 * th)), red); c = put(B & (rr < 0.23 + 0.05 * np.cos(8 * th)), iv); c = put(B & (rr < 0.12), gold); c = put(B & (np.abs(np.abs(g1) - 0.5) + np.abs(g2) * 0.7 < 0.12), gold)
        c = put((e > 0.08) & (e < 0.125) & (np.abs((s / 0.075) % 1 - 0.5) < 0.24), gold); c = put((e > 0.388) & (e < 0.418) & (np.abs((s / 0.06) % 1 - 0.5) < 0.24), iv)
        return grain(12, c * (0.93 + 0.09 * np.sin(y * 420))[..., None], 0.30)
    M = Lz()
    P = tex_rug('ci_rug1', W, H, art, 2048)
    P += [rb(M, 'paperc', (0.05, 0.007, 0.004), (s * (W / 2 + 0.024), -H / 2 + 0.02 + k * (H - 0.04) / 150, 0.004), 0.0) for s in (-1, 1) for k in range(151)]
    return P, 'A red and navy wool rug', {'origin': (0, 0, 0)}


def b_chand():
    """a wrought iron chandelier: two rings, twelve candles, straps and scrolls, a chain up to its rose (1.75 m tall in all)"""
    M, P = Lz(), []
    T = 1.75
    for R, z, n in ((0.62, 0.20, 8), (0.30, 0.62, 4)):
        P += [C.lathe('hoop', [(R - 0.006, z - 0.028), (R + 0.006, z - 0.028), (R + 0.006, z + 0.028), (R - 0.006, z + 0.028), (R - 0.006, z - 0.028)], segs=72, mat=M['iron'])]
        for k in range(n):
            a = (k + 0.5) * TAU / n
            x, y = (R + 0.035) * math.cos(a), (R + 0.035) * math.sin(a)
            P += [turned(M, 'iron', [(0, 0), (0.010, 0.0), (0.012, 0.03), (0.046, 0.046), (0.050, 0.056), (0.044, 0.054), (0.016, 0.050), (0.016, 0.066), (0, 0.066)], (x, y, z - 0.01), None, 22), turned(M, 'wax', [(0, 0), (0.0125, 0), (0.0125, 0.10), (0.006, 0.104), (0, 0.104)], (x, y, z + 0.052), None, 16),
                  turned(M, 'candle', [(0, 0), (0.007, 0.006), (0.0105, 0.020), (0.006, 0.040), (0, 0.054)], (x, y, z + 0.156), None, 14)]
    for k in range(4):
        a = k * TAU / 4
        c, s = math.cos(a), math.sin(a)
        P += [pipe(M, 'iron', [(0.62 * c, 0.62 * s, 0.20), (0.57 * c, 0.57 * s, 0.36), (0.42 * c, 0.42 * s, 0.52), (0.30 * c, 0.30 * s, 0.62), (0.18 * c, 0.18 * s, 0.80), (0.05 * c, 0.05 * s, 0.96)], 0.0085), pipe(M, 'iron', [(0.62 * c, 0.62 * s, 0.20), (0.32 * c, 0.32 * s, 0.10), (0, 0, 0.055)], 0.0085)]
        P.append(pipe(M, 'iron', [((0.50 + 0.075 * q * math.cos(b)) * c, (0.50 + 0.075 * q * math.cos(b)) * s, 0.30 + 0.075 * q * math.sin(b)) for q, b in [(1 - j / 26, j * 0.36) for j in range(24)]], 0.0055))
    P += [turned(M, 'iron', [(0, 0), (0.016, 0.012), (0.03, 0.04), (0.014, 0.075), (0.010, 0.10), (0, 0.10)], (0, 0, 0), None, 24), turned(M, 'iron', [(0, 0.92), (0.03, 0.93), (0.055, 0.97), (0.03, 1.01), (0.012, 1.03), (0, 1.03)], (0, 0, 0), None, 28)]
    n = 15
    for k in range(n):                                       # the chain, link by link
        z = 1.05 + k * (T - 0.06 - 1.05) / n
        L = [(0.011 * math.cos(t), 0, 0.028 * math.sin(t)) for t in [j * TAU / 14 for j in range(15)]]
        P.append(at(pipe(M, 'iron', L, 0.0036), (0, 0, z + 0.012), RZ(90 * (k % 2))))
    P.append(turned(M, 'iron', [(0, T - 0.05), (0.012, T - 0.05), (0.03, T - 0.035), (0.075, T - 0.022), (0.085, T), (0, T)], (0, 0, 0), None, 40))
    return P, 'A wrought iron candle chandelier', {'origin': (0, 0, 0)}


NAMES = ('1987  H. WHITLOCK', '1988  R. ALVAREZ', '1989  J. OKAFOR', '1990  S. LINDQVIST', '1991  R. ALVAREZ', '1992  D. MERCER', '1993  P. NAKAMURA', '1994  T. BELLAMY', '1995  H. WHITLOCK', '1996  C. DUBOIS', '1997  M. FERRARO', '1998  J. OKAFOR')
NAMES2 = ('1999  L. ABERNATHY', '2000  K. SINGH', '2001  D. MERCER', '2002  V. ROMANO', '2003  E. HASTINGS', '2004  K. SINGH', '2005  B. CALLOWAY', '2006  A. PETROV', '2007  M. FERRARO', '2008  G. TREMAINE', '2009  E. HASTINGS', '2010  N. BRANDT')


def text(M, m, s, size, loc, ext=0.002):
    return at(D.letters(M, m, s, size, ext), loc) if hasattr(D, 'letters') else DI.letters(M, m, s, size, loc, ext)


def b_honours():
    """the club champions' board: dark oak, a pediment, three panels of gilt names"""
    M, P = Lz(), []
    W, H = 1.9, 1.5
    P += [rb(M, 'doak', (W, 0.03, H), (0, 0.02, H / 2), 0.003)] + crown(M, 'doak', W, 0.05, H - 0.02, 0.09, 0.01) + [rb(M, 'doak', (W + 0.06, 0.07, 0.05), (0, 0.0, 0.02), 0.012)]
    P += [rb(M, 'doak', (0.07, 0.05, H - 0.05), (x, 0.005, H / 2), 0.008) for x in (-W / 2 + 0.035, W / 2 - 0.035)] + [rb(M, 'doak', (0.05, 0.04, H - 0.36), (0, 0.008, (H - 0.36) / 2 + 0.05), 0.006), rb(M, 'doak', (W - 0.10, 0.04, 0.04), (0, 0.008, H - 0.30), 0.006)] + [rb(M, 'gilt', (W / 2 - 0.13, 0.004, 0.004), (s * W / 4, -0.001 + 0.004, z), 0) for s in (-1, 1) for z in (H - 0.265, 0.10)]
    P += lines(M, 'gilt', ['CLUB CHAMPIONS'], 0.085, 0, H - 0.17, 0, 0.0)
    for s, N in ((-1, NAMES), (1, NAMES2)):
        P += lines(M, 'gilt', N, 0.052, s * W / 4, H - 0.37, 0.087, 0.003)
    return P, "The club champions' board", {}


def lines(M, m, L, size, x, z, step, y):
    import bpy
    out = []
    for i, s in enumerate(L):
        cu = bpy.data.curves.new('t', 'FONT')
        cu.body, cu.size, cu.align_x, cu.align_y, cu.extrude, cu.resolution_u = s, size, 'CENTER', 'CENTER', 0.0012, 2
        if DI.V.S_SERIF:
            try:
                cu.font = bpy.data.fonts.load(DI.V.S_SERIF, check_existing=True)
            except Exception:
                pass
        o = bpy.data.objects.new('t', cu)
        bpy.context.collection.objects.link(o)
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(o)
        q = bpy.data.objects.new('txt', me)
        bpy.context.collection.objects.link(q)
        me.materials.clear()
        me.materials.append(M[m])
        out.append(at(q, (x, y, z - i * step), RX(90)))
    return out


def b_cups():
    """the trophy cabinet: dark oak and glass, lit shelves, silver cups, plates and an old ball under a dome"""
    M, P = Lz(), []
    W, Dp, H = 1.9, 0.46, 2.35
    P += [rb(M, 'doak', (W, Dp, 0.10), (0, 0, 0.05), 0.006), rb(M, 'doak', (W, Dp, 0.62), (0, 0.0, 0.41), 0.004), rb(M, 'doak', (W + 0.04, Dp + 0.03, 0.035), (0, -0.01, 0.735), 0.010), rb(M, 'doak', (W, Dp, 0.05), (0, 0, H - 0.12), 0.004), rb(M, 'chairf', (W - 0.06, 0.012, H - 0.85), (0, Dp / 2 - 0.025, 1.49), 0.0), rb(M, 'doak', (W, 0.014, H - 0.8), (0, Dp / 2 - 0.008, 1.49), 0.0)]
    P += crown(M, 'doak', W, Dp, H - 0.10, 0.09)
    for k in range(3):
        P += panel(M, 'doak', 0.60, 0.54, (k - 1) * 0.62, -Dp / 2 - 0.008, 0.41)
        P.append(ball(M, 'brs', 0.013, ((k - 1) * 0.62 + (0.24 if k < 2 else -0.24), -Dp / 2 - 0.030, 0.44), 14))
    P += [rb(M, 'doak', (0.05, Dp, H - 0.85), (s * (W / 2 - 0.025), 0, 1.49), 0.004) for s in (-1, 1)] + [rb(M, 'doak', (0.035, 0.03, H - 0.87), (s * 0.31, -Dp / 2 + 0.015, 1.49), 0.004) for s in (-1, 1)] + [rb(M, 'glassv', (W - 0.10, 0.005, H - 0.89), (0, -Dp / 2 + 0.016, 1.49), 0.0)]
    r = random.Random(5)
    for j in range(3):
        z = 0.757 + j * 0.49
        if j:
            P.append(rb(M, 'glassv', (W - 0.10, Dp - 0.08, 0.010), (0, 0.01, z - 0.006), 0.001))
        P.append(rb(M, 'warmst', (W - 0.12, 0.010, 0.010), (0, -Dp / 2 + 0.045, z + 0.462), 0.002))
        for k in range(6):
            x = -0.77 + k * 0.308 + r.uniform(-0.02, 0.02)
            if (k + j) % 4 == 3:                             # a salver on a stand
                P += [at(turned(M, 'silv', [(0, 0), (0.09, 0), (0.115, 0.008), (0.118, 0.013), (0.09, 0.006), (0, 0.004)], (0, 0, 0), None, 44), (x, 0.045, z + 0.125), RX(76)), rb(M, 'doak', (0.14, 0.07, 0.014), (x, 0.03, z + 0.007), 0.003)]
            else:
                P += cup(M, x, 0.0, z, (0.22, 0.34, 0.28, 0.40, 0.25, 0.31)[(k * 5 + j * 2) % 6], 'gilt' if (k * 3 + j) % 5 == 0 else 'silv')
    return P, "The club's trophy cabinet", {}


def b_desk():
    """the front desk: panelled oak, a green marble top, a brass bell, a ledger, a lamp, a screen, a vase of white flowers, keys behind"""
    M, P = Lz(), []
    W, Dp, H = 2.6, 0.72, 1.08
    P += [rb(M, 'oak', (W - 0.06, Dp - 0.10, H - 0.10), (0, 0.02, (H - 0.10) / 2 + 0.05), 0.004), rb(M, 'oak', (W, Dp - 0.02, 0.12), (0, 0, 0.06), 0.012), rb(M, 'gmarb', (W + 0.10, Dp + 0.06, 0.045), (0, 0, H - 0.0225), 0.012), rb(M, 'oak', (W + 0.02, Dp - 0.02, 0.05), (0, 0, H - 0.07), 0.014)]
    for k in range(4):
        P += panel(M, 'oak', 0.60, 0.80, (k - 1.5) * 0.62, -Dp / 2 + 0.058, 0.55)
    for s in (-1, 1):
        P += [at(q, (s * (W / 2 - 0.032), 0.02, 0), RZ(90 * s)) for q in panel(M, 'oak', 0.52, 0.80, 0, 0, 0.55)]
    P += [turned(M, 'brs', [(0, 0), (0.045, 0), (0.045, 0.006), (0.040, 0.010), (0.041, 0.022), (0.030, 0.040), (0.008, 0.050), (0.006, 0.060), (0, 0.062)], (-0.35, -0.18, H), None, 36), rb(M, 'boxg', (0.34, 0.25, 0.022), (0.05, -0.12, H + 0.011), 0.003), rb(M, 'paperc', (0.33, 0.24, 0.016), (0.05, -0.12, H + 0.018), 0.002), pipe(M, 'brs', [(0.10, -0.16, H + 0.031), (0.20, -0.06, H + 0.033)], 0.0035)]
    # the banker's lamp
    x = 0.55
    P += [turned(M, 'brs', [(0, 0), (0.08, 0), (0.08, 0.012), (0.02, 0.026), (0.009, 0.05), (0.009, 0.30), (0, 0.30)], (x, 0.02, H), None, 36), at(loft('shade', [[(0.13 * q * math.cos(a) * 1.0, 0.055 * q * math.sin(a), z) for a in [k * TAU / 40 for k in range(40)]] for q, z in ((1.0, 0.0), (1.02, 0.02), (0.9, 0.055), (0.55, 0.082), (0.2, 0.09))], M['lampg'], cap_end=True), (x, -0.02, H + 0.27)), rb(M, 'warmst', (0.16, 0.02, 0.012), (x, -0.02, H + 0.285), 0.003)]
    # flowers
    x = -0.95
    P += [turned(M, 'crys', [(0, 0), (0.06, 0), (0.065, 0.01), (0.05, 0.10), (0.075, 0.22), (0.072, 0.22), (0.046, 0.10), (0, 0.02)], (x, 0.0, H), None, 34)]
    r = random.Random(8)
    for k in range(34):
        a, q = k * 2.4, 0.19 * math.sqrt((k + 0.5) / 34)
        X, Y, Z = x + q * math.cos(a), q * math.sin(a), H + 0.42 - q * 0.75 + r.uniform(-0.02, 0.03)
        P.append(pipe(M, 'leaf', [(x + 0.2 * q * math.cos(a), 0.2 * q * math.sin(a), H + 0.05), ((x + X) / 2, Y / 2, H + 0.27), (X, Y, Z)], 0.0022))
        w = 0.026 + 0.010 * r.random()
        P.append(at(turned(M, 'wax' if k % 3 else 'whitep', [(0, 0), (w * 0.6, 0.002), (w, w * 0.5), (w * 1.05, w), (w * 0.8, w * 1.15), (w * 0.7, w * 0.8), (w * 0.45, w * 1.2), (w * 0.25, w * 0.8), (0, w * 1.25)], (0, 0, 0), None, 14), (X, Y, Z), RX(-q * 220 * math.sin(a)) @ RY(q * 220 * math.cos(a))))
        if k % 2:
            P.append(at(softbox('lf', (0.035, 0.10, 0.003), radius=0.0014, step=0.02, mat=M['leaf']), (x + 1.05 * q * math.cos(a + 0.6), 1.05 * q * math.sin(a + 0.6), Z - 0.05), RZ(math.degrees(a) - 60) @ RX(-25)))
    P += [at(rb(M, 'lacq', (0.46, 0.018, 0.28), (0, 0, 0), 0.006), (0.98, 0.10, H + 0.25), RX(-8) @ RZ(180)), rb(M, 'lacq', (0.18, 0.14, 0.012), (0.98, 0.12, H + 0.006), 0.004), rb(M, 'lacq', (0.04, 0.02, 0.12), (0.98, 0.125, H + 0.07), 0.004)]
    return P, 'The front desk', {}


D.MAKE['gmarb'] = lambda: pbr('ci_greenmarble', asset='Marble012', tint=(0.022, 0.085, 0.058), mix=0.72, rough=0.12, normal=0.05, size=1024)
D.MAKE['lampg'] = lambda: flat('ci_lampgreen', (0.015, 0.20, 0.09), 0.12, coat=0.8, emit=(0.02, 0.22, 0.09), emit_strength=0.5)


def dchair(M, x, y, rz):
    """a dining chair: dark oak frame, green seat and a padded oval back"""
    P = [softbox('s', (0.48, 0.46, 0.085), radius=0.035, step=0.03, mat=M['chairf'], loc=(0, 0, 0.455)), rb(M, 'doak', (0.46, 0.43, 0.05), (0, 0.005, 0.40), 0.010)]
    for s in (-1, 1):
        P += [turned(M, 'doak', [(0, 0), (0.012, 0), (0.014, 0.02), (0.020, 0.26), (0.013, 0.275), (0.024, 0.29), (0.024, 0.385), (0, 0.385)], (s * 0.20, -0.18, 0), None, 18), pipe(M, 'doak', [(s * 0.20, 0.27, 0.0), (s * 0.20, 0.215, 0.20), (s * 0.20, 0.20, 0.42), (s * 0.185, 0.225, 0.60)], 0.017)]
    ov = lambda k, d: [(0.225 * k * math.copysign(abs(math.cos(a)) ** 0.85, math.cos(a)), d, 0.225 * k * math.copysign(abs(math.sin(a)) ** 0.85, math.sin(a))) for a in [j * TAU / 36 for j in range(36)]]
    B = [loft('fr', [ov(0.86, -0.018), ov(0.93, -0.030), ov(1.0, -0.024), ov(1.03, 0.0), ov(1.0, 0.022), ov(0.86, 0.022)], M['doak']), loft('pd', [ov(0.88, -0.016), ov(0.80, -0.038), ov(0.45, -0.050), ov(0.1, -0.052)], M['chairf'], cap_end=True), loft('pb', [ov(0.1, 0.032), ov(0.5, 0.030), ov(0.88, 0.018)], M['chairf'], cap_start=True)]
    P += [at(q, (0, 0.265, 0.80), RX(-9)) for q in B]
    return [at(q, (x, y, 0), RZ(rz)) for q in P]


def b_dtable():
    """a round table for four in a floor-length white cloth, laid, a low bowl of flowers, four green chairs"""
    M, P = Lz(), []
    R, H = 0.60, 0.755
    N = 144
    rg = []
    for f in range(16):                                      # the cloth: flat on top, then hanging in twelve soft folds that open towards the floor
        t = max(0, (f - 3) / 12)
        rr = (0.2, 0.45, 0.58, 0.60)[f] if f < 4 else 0.602 + 0.05 * t
        rg.append([((rr + 0.052 * t ** 0.8 * math.cos(12 * a + 0.5 * math.sin(3 * a))) * math.cos(a), (rr + 0.052 * t ** 0.8 * math.cos(12 * a + 0.5 * math.sin(3 * a))) * math.sin(a), (H if f < 3 else H - 0.006 if f == 3 else H - 0.006 - (H - 0.03) * t)) for a in [k * TAU / N for k in range(N)]])
    cl = loft('cloth', rg, M['cloth'], cap_start=True)
    P.append(cl)
    for k in range(4):
        P += DI.place_setting(M, 0.36 * math.sin(k * TAU / 4), -0.36 * math.cos(k * TAU / 4), H, k * 90)
        P += dchair(M, 0.86 * math.sin(k * TAU / 4), -0.86 * math.cos(k * TAU / 4), k * 90 + 180)
    P.append(turned(M, 'silv', [(0, 0), (0.04, 0), (0.032, 0.012), (0.05, 0.03), (0.072, 0.055), (0.068, 0.056), (0.04, 0.034), (0, 0.03)], (0, 0, H), None, 36))
    r = random.Random(2)
    for k in range(22):
        a, q = k * 2.4, 0.075 * math.sqrt((k + 0.5) / 22)
        w = 0.017 + 0.006 * r.random()
        P.append(at(turned(M, ('wax', 'pol3', 'whitep')[k % 3], [(0, 0), (w * 0.6, 0.002), (w, w * 0.5), (w * 1.05, w), (w * 0.8, w * 1.15), (w * 0.5, w * 0.8), (w * 0.3, w * 1.2), (0, w * 1.2)], (0, 0, 0), None, 12), (q * math.cos(a), q * math.sin(a), H + 0.095 - q * 0.45), RX(-q * 500 * math.sin(a)) @ RY(q * 500 * math.cos(a))))
    for s in (-1, 1):
        P += [turned(M, 'crys', [(0, 0), (0.03, 0), (0.034, 0.05), (0.031, 0.05), (0.027, 0.006), (0, 0.005)], (s * 0.13, 0.02 * s, H), None, 20), turned(M, 'candle', [(0, 0.012), (0.006, 0.018), (0.004, 0.034), (0, 0.042)], (s * 0.13, 0.02 * s, H), None, 10), turned(M, 'wax', [(0, 0.006), (0.024, 0.006), (0.024, 0.018), (0, 0.018)], (s * 0.13, 0.02 * s, H), None, 18)]
    return P, 'A round table laid for four', {'origin': (0, 0, 0)}


def b_host():
    """the dining room's host stand: a sloped oak desk with the book open under a brass lamp"""
    M, P = Lz(), []
    P += [rb(M, 'oak', (0.62, 0.44, 0.08), (0, 0, 0.04), 0.010), rb(M, 'oak', (0.54, 0.36, 0.92), (0, 0, 0.53), 0.004), rb(M, 'oak', (0.62, 0.44, 0.04), (0, 0, 1.005), 0.012)] + panel(M, 'oak', 0.50, 0.82, 0, -0.188, 0.53)
    P += [at(rb(M, 'oak', (0.60, 0.44, 0.03), (0, 0, 0), 0.006), (0, 0, 1.085), RX(12)), at(rb(M, 'boxg', (0.42, 0.29, 0.02), (0, 0, 0), 0.003), (0, 0.0, 1.112), RX(12))]
    P += [at(softbox('pg', (0.195, 0.27, 0.016), radius=0.007, step=0.03, mat=M['paperc']), (s * 0.10, 0.0, 1.127), RX(12)) for s in (-1, 1)] + [rb(M, 'oak', (0.56, 0.30, 0.06), (0, -0.03, 1.045), 0.004)]
    P += [pipe(M, 'brs', [(0.24, -0.17, 1.03), (0.24, -0.19, 1.30), (0.18, -0.16, 1.40), (0.06, -0.12, 1.40)], 0.006), at(turned(M, 'brs', [(0.018, 0), (0.022, 0.0), (0.022, 0.22), (0.018, 0.22), (0.018, 0)], (0, 0, 0), None, 24), (-0.08, -0.12, 1.40), RY(90)), rb(M, 'warmst', (0.18, 0.02, 0.010), (0.03, -0.12, 1.382), 0.002)]
    return P, 'The host stand', {}


def b_lock():
    """a bank of six members' lockers: oak doors with slatted tops, brass numbers and turn-knobs, a cornice; one stands open on a jacket and shoes"""
    M, P = Lz(), []
    W, Dp, H, n = 3.0, 0.56, 2.15, 6
    w = W / n
    P += [rb(M, 'oak', (W, Dp, 0.12), (0, 0.01, 0.06), 0.004), rb(M, 'oak', (W, Dp - 0.02, 0.03), (0, 0.01, H - 0.05), 0.002), rb(M, 'oak', (W, 0.014, H - 0.15), (0, Dp / 2 - 0.007, H / 2 + 0.04), 0)] + crown(M, 'oak', W, Dp - 0.02, H - 0.04, 0.09, 0.01)
    P += [rb(M, 'oak', (0.024, Dp - 0.03, H - 0.16), (-W / 2 + 0.012 + k * (W - 0.024) / n, 0.01, H / 2 + 0.03), 0.002) for k in range(n + 1)]
    y = -Dp / 2 + 0.012
    for k in range(n):
        x = -W / 2 + w * (k + 0.5)
        def door():
            Q = [rb(M, 'oak', (0.055, 0.024, H - 0.20), (s * (w / 2 - 0.034), 0, H / 2 + 0.035), 0.003) for s in (-1, 1)] + [rb(M, 'oak', (w - 0.12, 0.024, 0.07), (0, 0, z), 0.003) for z in (0.17, 1.30, H - 0.10)]
            Q += [at(rb(M, 'oak', (w - 0.115, 0.034, 0.008), (0, 0, 0), 0.002), (0, 0.0, 1.365 + 0.034 * j), RX(-38)) for j in range(19)]
            Q += [q for q in panel(M, 'oak', w - 0.10, 1.10, 0, 0.004, 0.735, 0.018, 0.02)]
            Q += [rb(M, 'brs', (0.075, 0.004, 0.034), (0, -0.0135, 1.30), 0.001)] + lines(M, 'iron', [str(41 + k)], 0.026, 0, 1.30, 0, -0.0165)
            Q += [at(turned(M, 'brs', [(0, 0), (0.020, 0), (0.020, 0.004), (0.008, 0.008), (0.008, 0.022), (0.017, 0.030), (0.016, 0.040), (0, 0.043)], (0, 0, 0), None, 24), (w / 2 - 0.034, -0.012, 1.02), RX(90))]
            return Q
        Q = door()
        if k == 3:                                           # open, swung on its left edge
            P += [at(at(q, (w / 2 - 0.006, 0, 0)), (x - w / 2 + 0.006, y, 0), RZ(-104)) for q in Q]
            P += [pipe(M, 'brs', [(x - w / 2 + 0.03, 0.02, H - 0.24), (x + w / 2 - 0.03, 0.02, H - 0.24)], 0.010), rb(M, 'oak', (w - 0.03, Dp - 0.06, 0.018), (x, 0.01, 0.42), 0.002), rb(M, 'oak', (w - 0.03, Dp - 0.06, 0.018), (x, 0.01, H - 0.16), 0.002)]
            jk = [[(x + 0.02 + a_ * q * math.cos(a), 0.02 + 0.17 * q2 * math.sin(a), z) for a in [j * TAU / 28 for j in range(28)]] for a_, q, q2, z in ((0.05, 1, 0.35, 1.80), (0.055, 1, 0.9, 1.755), (0.065, 1, 1.12, 1.66), (0.06, 1, 1.05, 1.4), (0.055, 1, 1.0, 1.16), (0.05, 1, 0.98, 1.04))]
            P += [loft('jacket', jk, M['pol2'], cap_start=True, cap_end=True), pipe(M, 'brs', [(x + 0.02, 0.02, 1.80), (x + 0.02, 0.02, 1.89), (x + 0.02, 0.035, 1.92)], 0.004)]
            for s in (-1, 1):
                P += shoe(M, x + s * 0.075, -0.02, 0.12)
            P += [softbox('tow', (0.30, 0.24, 0.055), radius=0.02, step=0.03, mat=M['cloth'], loc=(x, 0.0, 0.46)), softbox('tow', (0.30, 0.24, 0.05), radius=0.02, step=0.03, mat=M['pol1'], loc=(x, 0.0, 0.512))]
        else:
            P += [at(q, (x, y, 0)) for q in Q]
    return P, "Members' lockers", {}


def shoe(M, x, y, z, m='whitep'):
    """a golf shoe, toe to -y"""
    sec = lambda v, w, h, z0=0.012: [(x + w * math.copysign(abs(math.cos(a)) ** 0.8, math.cos(a)), y + v, z + z0 + h * max(0, math.sin(a)) ** 0.9) for a in [math.pi * j / 14 for j in range(15)]]
    return [loft('up', [sec(-0.145, 0.012, 0.018), sec(-0.135, 0.034, 0.038), sec(-0.10, 0.047, 0.052), sec(-0.04, 0.045, 0.070), sec(0.02, 0.037, 0.095), sec(0.08, 0.036, 0.088), sec(0.125, 0.033, 0.080), sec(0.143, 0.018, 0.06)], M[m], closed=False, cap_start=True, cap_end=True),
            softbox('sole', (0.092, 0.295, 0.018), radius=0.008, step=0.03, mat=M['cog'], loc=(x, y, z + 0.010)), softbox('sad', (0.088, 0.075, 0.066), radius=0.03, step=0.02, mat=M['cog'], loc=(x, y - 0.015, z + 0.045))]


def b_bench():
    """the locker room bench: a green leather pad on a dark oak frame, a folded towel at one end"""
    M, P = Lz(), []
    L = 1.7
    P += [softbox('pad', (L, 0.42, 0.085), radius=0.03, step=0.03, mat=M['gleath'], loc=(0, 0, 0.435), deform=J.tuft(2, 1, 9, 2, 0.016, False)), rb(M, 'doak', (L - 0.02, 0.40, 0.06), (0, 0, 0.365), 0.008), rb(M, 'doak', (L - 0.24, 0.05, 0.05), (0, 0, 0.13), 0.006)]
    for s in (-1, 1):
        P += [turned(M, 'doak', [(0, 0), (0.020, 0), (0.028, 0.02), (0.028, 0.06), (0.018, 0.08), (0.032, 0.10), (0.032, 0.16), (0.018, 0.18), (0.030, 0.24), (0.020, 0.30), (0.032, 0.315), (0.032, 0.34), (0, 0.34)], (s * (L / 2 - 0.09), q * 0.14, 0), None, 24) for q in (-1, 1)] + [rb(M, 'doak', (0.05, 0.28, 0.05), (s * (L / 2 - 0.09), 0, 0.13), 0.006)]
    P += [softbox('t', (0.30, 0.34, 0.045), radius=0.018, step=0.03, mat=M['cloth'], loc=(L / 2 - 0.22, 0, 0.51)), softbox('t2', (0.29, 0.33, 0.04), radius=0.018, step=0.03, mat=M['cloth'], loc=(L / 2 - 0.215, 0.005, 0.552))]
    return P, 'A locker room bench', {}


def golfclub(M, x, y, z, kind, L=1.02):
    """one club standing head down against the wall: grip up"""
    P = [turned(M, 'graph' if kind == 'w' else 'steelc', [(0, 0), (0.0046, 0), (0.0060, L - 0.27), (0, L - 0.27)], (x, y, z + 0.02), None, 10), turned(M, 'grip', [(0, 0), (0.0095, 0.004), (0.0132, 0.24), (0.0132, 0.262), (0, 0.266)], (x, y, z + L - 0.255), None, 14), turned(M, 'whitep', [(0.0062, 0), (0.0078, 0), (0.0074, 0.02), (0.0060, 0.02)], (x, y, z + 0.055), None, 12)]
    if kind == 'w':                                          # a driver: a pear-shaped crown
        S = []
        for q, h in ((0.0, 0), (0.55, 0.004), (0.9, 0.014), (1.0, 0.030), (0.92, 0.046), (0.62, 0.060), (0.2, 0.066)):
            S.append([(x - 0.045 + 0.060 * q * math.cos(a) * (1.0 + 0.12 * math.sin(a)), y - 0.030 + 0.056 * q * math.sin(a), z + h) for a in [j * TAU / 26 for j in range(26)]])
        P += [loft('hd', S, M['graph'], cap_start=True, cap_end=True), rb(M, 'steelc', (0.085, 0.004, 0.036), (x - 0.045, y - 0.088, z + 0.030), 0.001)]
    elif kind == 'i':
        pr = [(0.012, 0.0), (0.014, 0.045), (-0.055, 0.062), (-0.078, 0.052), (-0.080, 0.014), (-0.060, 0.0)]
        P.append(at(loft('bl', [[(a, d, b) for a, b in pr] for d in (-0.007, 0.007)], M['steelc'], cap_start=True, cap_end=True, smooth=False), (x, y - 0.004, z), RX(-16)))
    else:
        P += [rb(M, 'steelc', (0.105, 0.026, 0.024), (x - 0.045, y - 0.006, z + 0.013), 0.005), rb(M, 'iron', (0.092, 0.003, 0.017), (x - 0.045, y - 0.020, z + 0.013), 0)]
    return P


def b_clubs():
    """the pro shop's club wall: an oak back with brass rails, drivers over irons and putters, lit from above, a price card under each group"""
    M, P = Lz(), []
    W, H = 3.0, 2.5
    P += [rb(M, 'oak', (W, 0.03, H), (0, 0.19, H / 2), 0.003)] + crown(M, 'oak', W, 0.34, H - 0.09, 0.09, 0.03) + [rb(M, 'warmst', (W - 0.14, 0.03, 0.012), (0, -0.06, H - 0.098), 0.003), rb(M, 'oak', (W, 0.36, 0.10), (0, 0.02, 0.05), 0.006), rb(M, 'oak', (W, 0.34, 0.03), (0, 0.03, H - 0.10), 0.003)]
    P += [rb(M, 'oak', (0.05, 0.34, H - 0.14), (x, 0.03, H / 2 - 0.02), 0.004) for x in (-W / 2 + 0.025, -0.5, 0.5, W / 2 - 0.025)]
    P += [rb(M, 'chairf', (0.94, 0.006, H - 0.24), ((k - 1) * 0.99, 0.172, H / 2), 0) for k in range(3)]
    for k in range(3):
        cx = (k - 1) * 0.99
        for z0, kind, n, L in ((0.13, 'ipi'[k], 9, 0.96), (1.29, 'wiw'[k], 7, 1.06)):
            P += [rb(M, 'oak', (0.92, 0.24, 0.025), (cx, 0.055, z0 - 0.0125), 0.004), pipe(M, 'brs', [(cx - 0.45, 0.055, z0 + L - 0.30), (cx + 0.45, 0.055, z0 + L - 0.30)], 0.007)]
            for j in range(n):
                x = cx - 0.36 + j * 0.76 / (n - 1)
                P += golfclub(M, x, 0.075, z0, kind, L) + [at(ring(M, 'brs', 0.013, 0.0028, (0, 0, 0), None, 18), (x, 0.075, z0 + L - 0.30))]
            P.append(at(rb(M, 'paperc', (0.13, 0.002, 0.06), (0, 0, 0), 0), (cx, -0.055, z0 + 0.032), RX(-18)))
    return P, 'A wall of golf clubs', {}


def b_shirts():
    """folded polos in oak pigeonholes by color, caps on a rail over them, belts and gloves"""
    M, P = Lz(), []
    W, Dp, H = 2.0, 0.44, 2.3
    P += [rb(M, 'oak', (W, 0.016, H), (0, Dp / 2 - 0.008, H / 2), 0.002), rb(M, 'oak', (W, Dp, 0.10), (0, 0, 0.05), 0.004), rb(M, 'oak', (W, Dp, 0.03), (0, 0, H - 0.09), 0.003)] + crown(M, 'oak', W, Dp, H - 0.08, 0.09)
    cols = 4
    P += [rb(M, 'oak', (0.024, Dp, H - 0.18), (-W / 2 + 0.012 + k * (W - 0.024) / cols, 0, H / 2 + 0.01), 0.003) for k in range(cols + 1)]
    r = random.Random(4)
    for j in range(5):
        z = 0.10 + j * 0.335
        P.append(rb(M, 'oak', (W - 0.03, Dp - 0.02, 0.022), (0, 0, z + 0.011), 0.003))
        for k in range(cols):
            x = -W / 2 + (k + 0.5) * W / cols
            for q in range(4 + (k + j) % 3):
                m = 'pol' + str((k * 2 + j + (q > 3)) % 6)
                zz = z + 0.022 + 0.020 + q * 0.041
                P.append(at(softbox('sh', (0.34, 0.33, 0.040), radius=0.016, step=0.12, mat=M[m], k=2), (x + r.uniform(-0.008, 0.008), -0.01 + r.uniform(-0.01, 0.01), zz), RZ(r.uniform(-1.5, 1.5))))
            top = zz + 0.022                                 # the collar of the one on top
            P += [at(softbox('col', (0.10, 0.055, 0.014), radius=0.006, step=0.05, mat=M[m], k=2), (x + s * 0.04, -0.12, top), RZ(s * 28)) for s in (-1, 1)] + [ball(M, 'whitep', 0.0045, (x, -0.10 + 0.03 * b, top - 0.001), 10) for b in range(2)]
    P.append(rb(M, 'oak', (W - 0.03, Dp - 0.02, 0.022), (0, 0, 0.10 + 5 * 0.335 + 0.011), 0.003))
    z = 0.10 + 5 * 0.335 + 0.022
    for k in range(8):                                       # caps
        x, m = -W / 2 + 0.15 + k * (W - 0.30) / 7, 'pol' + str((k * 5 + 1) % 6)
        dome = [[(x + 0.082 * q * math.cos(a), 0.03 + 0.098 * q * math.sin(a), z + h) for a in [j * TAU / 24 for j in range(24)]] for q, h in ((1.0, 0.0), (1.02, 0.03), (0.95, 0.07), (0.72, 0.105), (0.35, 0.123), (0.06, 0.127))]
        P += [loft('cap', dome, M[m], cap_end=True), ball(M, m, 0.008, (x, 0.03, z + 0.128), 10)]
        br = lambda k_, dz: [(x + 0.078 * k_ * math.sin(a), 0.03 - 0.085 * math.cos(a) * 1 - 0.075 * k_ * max(0, math.cos(a)) ** 0.7, z + dz - 0.012 * (k_ - 1) - 0.010 * math.sin(a) ** 2 * k_) for a in [math.radians(-80 + 160 * j / 14) for j in range(15)]]
        P.append(loft('brim', [br(0.98, 0.012), br(1.0, 0.016), br(1.05, 0.014), br(1.0, 0.008), br(0.98, 0.006)], M[m], closed=False))
    return P, 'Polo shirts and caps', {}


def b_till():
    """the pro shop counter: glass front and top, sleeves of balls, gloves, tees; the till on it"""
    M, P = Lz(), []
    W, Dp, H = 2.1, 0.62, 1.0
    P += [rb(M, 'oak', (W, Dp, 0.36), (0, 0, 0.18), 0.006), rb(M, 'oak', (W, 0.02, H - 0.36), (0, Dp / 2 - 0.01, 0.68), 0.002), rb(M, 'glassv', (W - 0.05, 0.008, H - 0.40), (0, -Dp / 2 + 0.012, 0.68), 0), rb(M, 'glassv', (W, Dp, 0.012), (0, 0, H - 0.006), 0.002), rb(M, 'glassv', (W - 0.05, Dp - 0.10, 0.008), (0, 0, 0.68), 0)]
    P += [rb(M, 'oak', (0.035, Dp, H - 0.375), (s * (W / 2 - 0.0175), 0, 0.673), 0.003) for s in (-1, 1)] + [rb(M, 'brs', (W, 0.022, 0.022), (0, -Dp / 2 + 0.011, H - 0.022), 0.003), rb(M, 'warmst', (W - 0.10, 0.012, 0.010), (0, -Dp / 2 + 0.036, H - 0.040), 0.002)]
    for k in range(3):
        P += panel(M, 'oak', 0.66, 0.30, (k - 1) * 0.68, -Dp / 2 - 0.006, 0.19, bw=0.05)
    r = random.Random(6)
    for z in (0.361, 0.685):
        for k in range(9):
            x = -W / 2 + 0.16 + k * (W - 0.32) / 8
            if (k + (z > 0.5)) % 3 == 0:                     # an open box of a dozen balls
                P.append(rb(M, 'boxg', (0.19, 0.15, 0.022), (x, -0.08, z + 0.012), 0.002))
                P += [ball(M, 'whitep', 0.0214, (x - 0.066 + 0.044 * a, -0.124 + 0.044 * b, z + 0.040), 14) for a in range(4) for b in range(3)]
            elif (k + (z > 0.5)) % 3 == 1:                   # sleeves of three, stacked
                P += [at(rb(M, ('boxw', 'boxg', 'pol5')[(a + k) % 3], (0.046, 0.140, 0.046), (0, 0, 0), 0.002), (x - 0.05 + 0.05 * (a % 3), -0.08, z + 0.025 + 0.047 * (a // 3))) for a in range(6 if k % 2 else 3)]
            else:                                            # a glove, laid flat; a dish of tees
                P += [softbox('pm', (0.085, 0.095, 0.012), radius=0.005, step=0.02, mat=M['whitep'], loc=(x, -0.08, z + 0.008))] + [at(softbox('fg', (0.019, 0.075, 0.011), radius=0.005, step=0.012, mat=M['whitep']), (x - 0.031 + 0.0205 * a, -0.158 - 0.004 * (a in (1, 2)), z + 0.008), RZ((a - 1.5) * 5)) for a in range(4)] + [at(softbox('th', (0.02, 0.06, 0.011), radius=0.005, step=0.012, mat=M['whitep']), (x + 0.054, -0.10, z + 0.008), RZ(-38))]
    x = 0.55
    P += [rb(M, 'lacq', (0.30, 0.30, 0.09), (x, 0.08, H + 0.045), 0.008), at(rb(M, 'lacq', (0.32, 0.02, 0.22), (0, 0, 0), 0.006), (x, 0.03, H + 0.24), RX(16)), rb(M, 'lacq', (0.05, 0.05, 0.10), (x, 0.08, H + 0.13), 0.006), rb(M, 'lacq', (0.08, 0.14, 0.035), (x - 0.30, -0.12, H + 0.018), 0.006), rb(M, 'scr2', (0.06, 0.05, 0.002), (x - 0.30, -0.09, H + 0.037), 0)]
    P += [turned(M, 'glassv', [(0, 0), (0.085, 0), (0.09, 0.01), (0.09, 0.19), (0.086, 0.19), (0.085, 0.012), (0, 0.010)], (-0.62, 0, H), None, 34)]
    P += [ball(M, 'whitep' if k % 5 else 'pol5', 0.0214, (-0.62 + 0.055 * math.cos(k * 2.4) * (0.25 + 0.75 * ((k * 0.37) % 1)), 0.055 * math.sin(k * 2.4) * (0.25 + 0.75 * ((k * 0.37) % 1)), H + 0.034 + 0.034 * (k // 7)), 14) for k in range(33)]
    return P, 'The pro shop counter', {}


def b_bags():
    """two golf bags on their stands, clubs in them with knitted covers"""
    M, P = Lz(), []
    r = random.Random(9)
    for i, (x, m, m2) in enumerate(((-0.34, 'gleath', 'cog'), (0.34, 'pol0', 'pol2'))):
        T = []
        el = lambda k, z: [(0.125 * k * math.cos(a), 0.110 * k * math.sin(a), z) for a in [j * TAU / 32 for j in range(32)]]
        T += [loft('bg', [el(0.90, 0.0), el(1.0, 0.015), el(1.0, 0.05), el(0.96, 0.10), el(0.98, 0.45), el(0.97, 0.80), el(1.06, 0.82), el(1.08, 0.87), el(1.0, 0.885), el(0.95, 0.86), el(0.93, 0.70)], M[m], cap_start=True, cap_end=True)]
        T += [ring(M, m2, 0.1, 0.008, (0, 0, 0), None, 40)] if False else [loft('bd', [el(1.0, z0), el(1.03, z0 + 0.006), el(1.03, z0 + 0.03), el(1.0, z0 + 0.036)], M[m2]) for z0 in (0.05, 0.42, 0.76)]
        T += [softbox('pk', (0.17, 0.075, 0.30), radius=0.03, step=0.03, mat=M[m], loc=(0, -0.125, 0.24)), softbox('pk2', (0.15, 0.06, 0.16), radius=0.025, step=0.03, mat=M[m], loc=(0, -0.120, 0.55)), pipe(M, 'brs', [(-0.06, -0.165, 0.375), (0.06, -0.165, 0.375)], 0.003), pipe(M, 'brs', [(-0.055, -0.152, 0.615), (0.055, -0.152, 0.615)], 0.003)]
        T += [pipe(M, m2, [(0.10, 0.06, 0.78), (0.20, 0.03, 0.70), (0.235, 0.0, 0.52), (0.20, 0.0, 0.34), (0.11, 0.02, 0.26)], 0.014)]
        for k in range(11):
            a, q = k * 2.4, 0.075 * math.sqrt((k + 0.5) / 11)
            cx, cy, h = q * math.cos(a), q * math.sin(a), 0.20 + 0.10 * r.random() + (0.10 if k < 4 else 0)
            T.append(turned(M, 'steelc' if k > 3 else 'graph', [(0, 0), (0.0055, 0), (0.0055, h), (0, h)], (cx, cy, 0.80), None, 10))
            if k < 4:                                        # a knitted cover with a pompom
                c = ('pol1', 'pol0', 'pol2', 'pol5')[k]
                T += [turned(M, c, [(0.012, 0), (0.022, 0.004), (0.024, 0.04), (0.040, 0.09), (0.046, 0.13), (0.036, 0.17), (0.012, 0.185), (0, 0.186)], (cx, cy, 0.80 + h - 0.05), None, 20), ball(M, 'pol0' if k % 2 == 0 else 'pol1', 0.022, (cx, cy, 0.80 + h + 0.15), 14)] + [loft('st', [[(cx + (0.0245 + 0.018 * f) * math.cos(b), cy + (0.0245 + 0.018 * f) * math.sin(b), 0.80 + h - 0.01 + 0.055 * f + d) for b in [j * TAU / 20 for j in range(20)]] for d in (0, 0.008)], M['pol0' if k != 1 else 'pol1']) for f in (0.0, 0.5)]
            else:
                T.append(at(rb(M, 'steelc', (0.070, 0.012, 0.046), (-0.03, 0, 0), 0.005), (cx, cy, 0.80 + h), RZ(k * 47) @ RY(20)))
        P += [at(q, (x, 0.02, 0.03), RX(-13)) for q in T]
        for s in (-1, 1):                                    # the stand's two legs
            P += [pipe(M, 'iron', [(x + s * 0.06, -0.02, 0.74), (x + s * 0.20, -0.42, 0.012)], 0.008), ball(M, 'grip', 0.014, (x + s * 0.20, -0.42, 0.014), 12)]
    return P, 'Two golf bags', {}


BUILDERS = {'ci_' + n[2:]: f for n, f in list(globals().items()) if n.startswith('b_') and callable(f) and getattr(f, '__module__', '') == __name__}
if __name__ == '__main__':
    C.run(BUILDERS)
