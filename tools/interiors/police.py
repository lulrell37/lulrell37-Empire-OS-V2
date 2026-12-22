"""The police precinct's furniture (src/precinct.js puts it in the building). Fronts face -Y; metres; real construction, no stand-in blocks.
    .tools/blender.sh -b -t 2 --python tools/interiors/police.py -- all | pd_counter pd_bars …
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import common as C
KEEP = (C.OUT_DIR, C.CATALOG, C.PREVIEW_DIR)
sys.path.insert(0, os.path.join(HERE, '..', 'city'))
import fronts as F
C.OUT_DIR, C.CATALOG, C.PREVIEW_DIR = KEEP
from fronts import box, turned, pipe, letters, at, flat, glow, RX, RY, RZ, TAU
from common import softbox, lathe, tube, loft, pbr

MAKE = {
    'oak': lambda: pbr('pd_oak', asset='Wood049', tint=(0.42, 0.25, 0.13), mix=0.6, rough=0.4, normal=0.5, size=512),
    'steel': lambda: pbr('pd_steel', asset='Metal049A', tint=(0.60, 0.61, 0.63), mix=0.6, rough=0.42, rough_tex=False, metal=0.9, normal=0.3, size=512),
    'grey': lambda: pbr('pd_greypaint', asset='Metal032', tint=(0.36, 0.39, 0.42), mix=0.92, rough=0.5, metal=0.1, normal=0.25, size=512),
    'navy': lambda: pbr('pd_navypaint', asset='Metal032', tint=(0.05, 0.09, 0.18), mix=0.94, rough=0.45, metal=0.1, normal=0.25, size=512),
    'cell': lambda: pbr('pd_cellpaint', asset='Metal032', tint=(0.50, 0.53, 0.50), mix=0.9, rough=0.5, metal=0.15, normal=0.4, size=512),
    'black': lambda: flat('pd_black', (0.02, 0.02, 0.023), 0.45),
    'rubber': lambda: flat('pd_rubber', (0.03, 0.03, 0.03), 0.85),
    'white': lambda: flat('pd_white', (0.88, 0.88, 0.86), 0.4),
    'paper': lambda: flat('pd_paper', (0.86, 0.84, 0.78), 0.8),
    'manila': lambda: flat('pd_manila', (0.72, 0.56, 0.32), 0.75),
    'card': lambda: pbr('pd_cardboard', asset='Fabric026', tint=(0.55, 0.40, 0.25), mix=0.95, rough=0.85, normal=0.2, size=512),
    'cork': lambda: pbr('pd_cork', asset='Fabric026', tint=(0.58, 0.38, 0.20), mix=0.8, rough=0.95, normal=0.5, size=512),
    'green': lambda: pbr('pd_blanket', asset='Fabric026', tint=(0.16, 0.20, 0.14), mix=0.8, rough=0.95, normal=0.8, size=512),
    'tick': lambda: pbr('pd_mattress', asset='Fabric026', tint=(0.30, 0.36, 0.48), mix=0.85, rough=0.9, normal=0.6, size=512),
    'fabric': lambda: pbr('pd_seat', asset='Fabric026', tint=(0.10, 0.13, 0.20), mix=0.85, rough=0.9, normal=0.7, size=512),
    'gold': lambda: pbr('pd_gold', asset='Metal049A', tint=(0.86, 0.62, 0.24), rough=0.28, metal=1.0, normal=0.3, size=512),
    'screen': lambda: glow('pd_screen', (0.05, 0.16, 0.30), (0.10, 0.34, 0.62), 0.9),
    'led': lambda: glow('pd_led', (0.2, 0.9, 0.4), (0.2, 0.9, 0.4), 1.6),
    'amber': lambda: glow('pd_amber', (1, 0.6, 0.15), (1, 0.6, 0.15), 1.4),
    'lit': lambda: glow('pd_lit', (0.95, 0.97, 1.0), (0.9, 0.95, 1.0), 1.1),
    'glass': lambda: flat('pd_glass', (0.75, 0.86, 0.9), 0.05, alpha=0.24),
    'red': lambda: flat('pd_red', (0.62, 0.04, 0.03), 0.5),
    'blue': lambda: flat('pd_blue', (0.05, 0.13, 0.42), 0.55),
    'yellow': lambda: flat('pd_yellow', (0.93, 0.66, 0.06), 0.5),
    'skin': lambda: flat('pd_photo', (0.45, 0.32, 0.24), 0.5),
    'map': lambda: flat('pd_mapgreen', (0.62, 0.72, 0.55), 0.7),
    'stone': lambda: pbr('pd_marble', asset='Marble012', tint=(0.13, 0.14, 0.15), mix=0.7, rough=0.22, normal=0.2, size=512),
    'resin': lambda: flat('pd_epoxy', (0.05, 0.055, 0.06), 0.3),
}


class Lz(dict):
    def __missing__(self, k):
        self[k] = MAKE[k]()
        return self[k]


def sheet(M, m, w, h, loc, rz=0, t=0.0012):
    """a sheet of paper lying flat"""
    return at(C.rbox('sh', (w, h, t), (0, 0, 0), M[m], bev=0.0003, segs=1), loc, RZ(rz))


def pinned(M, m, w, h, x, z, y, tilt=0, pin='red'):
    """paper / photo on a board facing -Y, with its pin"""
    r = RY(tilt)
    ps = [at(C.rbox('pp', (w, 0.0016, h), (0, 0, 0), M[m], bev=0.0004, segs=1), (x, y, z), r)]
    if pin:
        ps.append(turned(M, pin, [(0, 0), (0.005, 0), (0.0035, 0.006), (0.006, 0.012), (0, 0.014)], (x, y - 0.001, z + h * 0.42), RX(90), 10))
    return ps


def lines(M, x, z, y, w, n, dz=0.012, m='black', h=0.0022, seed=1):
    r = random.Random(seed)
    out = []
    for k in range(n):
        ww = w * (0.55 + 0.45 * r.random())
        out.append(C.rbox('ln', (ww, 0.0006, h), (x - (w - ww) / 2, y, z - k * dz), M[m], bev=0.0001, segs=1))
    return out


def monitor(M, x, y, z, w=0.54, rz=0):
    h = w * 0.58
    ps = [softbox('mon', (w, 0.028, h), radius=0.008, step=0.03, mat=M['black'], loc=(0, 0, 0.13 + h / 2)),
          C.rbox('scr', (w - 0.016, 0.002, h - 0.022), (0, -0.0148, 0.135 + h / 2), M['screen'], bev=0.0005, segs=1),
          C.rbox('neck', (0.05, 0.02, 0.2), (0, 0.03, 0.12), M['black'], bev=0.006),
          softbox('foot', (0.23, 0.17, 0.012), radius=0.005, step=0.03, mat=M['black'], loc=(0, 0.03, 0.006))]
    for k in range(5):
        ps.append(C.rbox('wl', (w * (0.3 + 0.1 * (k * 7 % 4)), 0.0006, 0.007), (-w * 0.12, -0.0162, 0.18 + h * 0.15 * (k + 0.4)), M['lit'], bev=0.0002, segs=1))
    return [at(p, (x, y, z), RZ(rz)) for p in ps]


def keyboard(M, x, y, z, rz=0):
    ps = [softbox('kb', (0.44, 0.13, 0.016), radius=0.005, step=0.03, mat=M['black'], loc=(0, 0, 0.008))]
    for r in range(5):
        for c in range(14):
            ps.append(C.rbox('k', (0.025, 0.019, 0.006), (-0.198 + c * 0.0304, -0.046 + r * 0.023, 0.019), M['grey'], bev=0.0015, segs=1))
    ps.append(softbox('ms', (0.06, 0.1, 0.034), radius=0.014, step=0.012, mat=M['black'], loc=(0.3, 0, 0.017)))
    return [at(p, (x, y, z), RZ(rz)) for p in ps]


def phone(M, x, y, z, rz=0):
    ps = [softbox('ph', (0.19, 0.2, 0.045), radius=0.012, step=0.02, mat=M['black'], loc=(0, 0, 0.028)),
          softbox('hs', (0.05, 0.2, 0.034), radius=0.014, step=0.014, mat=M['black'], loc=(-0.062, 0, 0.066)),
          C.rbox('ds', (0.09, 0.045, 0.002), (0.035, 0.06, 0.0515), M['screen'], bev=0.0005, segs=1)]
    for r in range(4):
        for c in range(3):
            ps.append(C.rbox('b', (0.017, 0.012, 0.005), (0.012 + c * 0.023, 0.018 - r * 0.02, 0.0525), M['white'], bev=0.0015, segs=1))
    ps.append(tube('cord', [(-0.062 + 0.012 * math.sin(k * 1.3), -0.1 - 0.006 * k, 0.05 - 0.004 * k) for k in range(9)], radius=0.0028, mat=M['black'], res=4, bevel_res=2))
    return [at(p, (x, y, z), RZ(rz)) for p in ps]


def star(M, m, r, loc, t=0.02, n=7, r2=0.52):
    """a sheriff-style star with ball tips, facing -Y (extruded polygon with a raised ridge)"""
    pts = []
    for k in range(n * 2):
        a = math.pi / 2 + k * math.pi / n
        q = r if k % 2 == 0 else r * r2
        pts.append((q * math.cos(a), q * math.sin(a)))
    ring = lambda s, y: [(p[0] * s, y, p[1] * s) for p in pts]
    ob = loft('star', [ring(1, 0), ring(1, -t * 0.5), ring(0.5, -t)], M[m], cap_start=True, cap_end=True, smooth=False)
    ps = [at(ob, loc)]
    for k in range(n):
        a = math.pi / 2 + k * TAU / n
        ps.append(turned(M, m, [(0, 0), (r * 0.07, 0), (r * 0.06, t * 0.6), (0, t * 0.8)], (loc[0] + r * math.cos(a), loc[1] - t * 0.1, loc[2] + r * math.sin(a)), RX(90), 14))
    return ps


def seal(M, r, loc):
    """the city police seal: a stepped bronze disc with its raised rim, the star, the skyline, lettering round"""
    x, y, z = loc
    ps = [turned(M, 'navy', [(0, 0), (r, 0), (r, 0.018), (r * 0.97, 0.024), (0, 0.024)], loc, RX(90), 72),
          turned(M, 'gold', [(r * 0.955, 0.02), (r, 0.02), (r * 1.01, 0.03), (r * 0.985, 0.042), (r * 0.955, 0.034), (r * 0.955, 0.02)], loc, RX(90), 72),
          turned(M, 'gold', [(r * 0.66, 0.02), (r * 0.69, 0.02), (r * 0.69, 0.032), (r * 0.66, 0.032), (r * 0.66, 0.02)], loc, RX(90), 64)]
    ps += star(M, 'gold', r * 0.55, (x, y - 0.024, z), 0.03)
    ps.append(turned(M, 'navy', [(0, 0), (r * 0.2, 0), (r * 0.2, 0.008), (0, 0.01)], (x, y - 0.05, z), RX(90), 40))
    for bx, bh in ((-0.09, 0.09), (-0.045, 0.16), (0, 0.24), (0.045, 0.14), (0.09, 0.07)):
        ps.append(C.rbox('sk', (r * 0.07, 0.006, r * bh * 1.0), (x + bx * r * 1.6, y - 0.062, z - r * 0.1 + r * bh / 2), M['gold'], bev=0.001, segs=1))
    for txt, sgn in (('EMPIRE CITY', 1), ('POLICE', -1)):
        step = 0.235 if sgn > 0 else 0.26
        for i, ch in enumerate(txt):
            if ch == ' ':
                continue
            a = (i - (len(txt) - 1) / 2) * step * (1 if sgn > 0 else -1)
            ang = math.pi / 2 - a if sgn > 0 else -math.pi / 2 - a
            l = letters(ch, r * 0.2, M['gold'], (0, 0, 0), depth=0.006, bevel=0.0015)
            ps.append(at(l, (x + r * 0.82 * math.cos(ang), y - 0.026, z + r * 0.82 * math.sin(ang)), RY(math.degrees(a) if sgn > 0 else -math.degrees(-a))))
    return ps


# =============================================================================== the pieces
def b_counter():
    """The front desk, 9.7 m: raised-panel oak front on a steel kick, a marble transaction shelf, a lower work top behind, a ballistic
    glass screen in steel posts over the middle, two workstations, and a swing gate at the right-hand end."""
    M, P = Lz(), []
    W = 9.7
    L = W - 1.2                      # the desk; the gate takes the last 1.2 m
    x0 = -W / 2
    cx = x0 + L / 2
    P.append(box(M, 'steel', (L - 0.06, 0.6, 0.1), (cx, 0.06, 0.05), 0.004))
    P.append(box(M, 'oak', (L, 0.045, 0.98), (cx, -0.3, 0.6), 0.004, uv=0.9))
    n = 9
    pw = L / n
    for k in range(n):               # raised panels with their bolection moulding
        x = x0 + pw * (k + 0.5)
        P.append(C.rbox('fld', (pw - 0.2, 0.02, 0.62), (x, -0.325, 0.6), M['oak'], bev=0.009, segs=2, uv=0.9))
        for s in (-1, 1):
            P.append(box(M, 'oak', (0.022, 0.03, 0.72), (x + s * (pw / 2 - 0.08), -0.33, 0.6), 0.008, 3))
            P.append(box(M, 'oak', (pw - 0.138, 0.03, 0.022), (x, -0.33, 0.6 + s * 0.35), 0.008, 3))
    for k in range(n + 1):           # pilasters
        x = min(max(x0 + pw * k, x0 + 0.04), x0 + L - 0.04)
        P.append(box(M, 'oak', (0.085, 0.04, 0.96), (x, -0.335, 0.6), 0.006))
        P.append(box(M, 'oak', (0.11, 0.055, 0.07), (x, -0.34, 0.14), 0.006))
        P.append(box(M, 'oak', (0.11, 0.055, 0.045), (x, -0.34, 1.05), 0.008))
    P.append(box(M, 'stone', (L + 0.06, 0.4, 0.035), (cx, -0.26, 1.115), 0.01, 3, uv=1.2))
    P.append(box(M, 'oak', (L, 0.62, 0.03), (cx, 0.12, 0.755), 0.006, uv=0.9))
    for x in (x0 + 0.02, cx, x0 + L - 0.02):
        P.append(box(M, 'oak', (0.035, 0.7, 1.06), (x, 0.03, 0.56), 0.004, uv=0.9))
    for x in (x0 + 0.5, x0 + L - 0.5, cx - 1.0):       # drawer pedestals behind
        for z in (0.2, 0.42, 0.62):
            P.append(box(M, 'oak', (0.42, 0.02, 0.19), (x, 0.43, z), 0.004, uv=0.9))
            P.append(C.bar_pull('pl', 0.14, (x, 0.44, z + 0.03), M['steel']) if False else box(M, 'steel', (0.14, 0.018, 0.012), (x, 0.446, z + 0.04), 0.004))
    # the screen
    for x in (cx - 2.0, cx - 0.67, cx + 0.67, cx + 2.0):
        P.append(softbox('post', (0.045, 0.045, 0.95), radius=0.012, step=0.05, mat=M['steel'], loc=(x, -0.2, 1.6)))
    for x in (cx - 1.335, cx, cx + 1.335):
        P.append(box(M, 'glass', (1.28, 0.018, 0.78), (x, -0.2, 1.62), 0.002, 1))
        P.append(turned(M, 'steel', [(0.055, 0), (0.075, 0), (0.075, 0.03), (0.055, 0.03), (0.055, 0)], (x, -0.185, 1.6), RX(90), 28))
        P.append(box(M, 'steel', (0.42, 0.2, 0.012), (x, -0.2, 1.136), 0.004))
    P.append(softbox('rail', (4.06, 0.05, 0.05), radius=0.014, step=0.08, mat=M['steel'], loc=(cx, -0.2, 2.07)))
    P += monitor(M, x0 + 1.95, 0.12, 0.77, 0.5, 180)
    P += keyboard(M, x0 + 1.95, 0.32, 0.77, 180)
    P += monitor(M, cx + 1.7, 0.12, 0.77, 0.5, 180)
    P += keyboard(M, cx + 1.7, 0.32, 0.77, 180)
    P += phone(M, x0 + 2.75, 0.2, 0.77, 170)
    P += phone(M, cx + 0.8, 0.2, 0.77, 190)
    P += [sheet(M, 'paper', 0.21, 0.297, (cx - 0.9 + k * 0.03, 0.22, 0.772 + k * 0.0014), 6 * k) for k in range(5)]
    P.append(box(M, 'manila', (0.24, 0.32, 0.02), (cx - 0.35, 0.2, 0.782), 0.002))
    # visitors' log, pen on a chain, brass bell on the marble
    P.append(box(M, 'navy', (0.44, 0.3, 0.012), (x0 + 1.0, -0.27, 1.139), 0.003))
    P.append(box(M, 'paper', (0.41, 0.28, 0.01), (x0 + 1.0, -0.27, 1.149), 0.003))
    P.append(pipe(M, 'gold', [(x0 + 1.05, -0.33, 1.158), (x0 + 1.17, -0.24, 1.158)], 0.004))
    P.append(turned(M, 'gold', [(0, 0), (0.045, 0), (0.045, 0.008), (0.04, 0.012), (0.036, 0.032), (0.02, 0.045), (0.005, 0.048), (0.005, 0.056), (0, 0.058)], (x0 + 1.55, -0.3, 1.133), segs=28))
    for tx, x in (('INFORMATION', cx - 1.335), ('REPORTS', cx), ('BAIL & RELEASE', cx + 1.335)):
        P.append(box(M, 'navy', (1.0, 0.014, 0.12), (x, -0.215, 2.17), 0.004))
        P.append(letters(tx, 0.075, M['white'], (x, -0.223, 2.168), depth=0.0015, bevel=0.0004))
        for s in (-1, 1):
            P.append(pipe(M, 'steel', [(x + s * 0.42, -0.21, 2.09), (x + s * 0.42, -0.21, 2.12)], 0.006))
    # the gate
    gx = x0 + L + 0.06
    P.append(softbox('gp', (0.09, 0.09, 1.06), radius=0.015, step=0.05, mat=M['oak'], loc=(W / 2 - 0.045, -0.2, 0.53)))
    P.append(box(M, 'oak', (0.98, 0.04, 0.72), (gx + 0.53, -0.2, 0.56), 0.008, 3, uv=0.9))
    P.append(C.rbox('gf', (0.76, 0.055, 0.5), (gx + 0.53, -0.2, 0.56), M['oak'], bev=0.01, segs=2, uv=0.9))
    P.append(box(M, 'gold', (0.03, 0.075, 0.14), (gx + 0.98, -0.2, 0.75), 0.006))
    return P, 'precinct front desk', {'origin': (0, 0, 0)}


def b_bench():
    """A beam bench: three moulded steel seats on a square beam, floor plates."""
    M, P = Lz(), []
    P.append(box(M, 'black', (1.75, 0.07, 0.07), (0, 0.02, 0.33), 0.01))
    for x in (-0.6, 0.6):
        P.append(softbox('leg', (0.06, 0.06, 0.3), radius=0.012, step=0.04, mat=M['black'], loc=(x, 0.02, 0.16)))
        P.append(softbox('ft', (0.07, 0.5, 0.025), radius=0.01, step=0.04, mat=M['black'], loc=(x, 0.0, 0.0125)))
    prof = [(-0.26, 0.42), (-0.22, 0.435), (-0.1, 0.425), (0.06, 0.41), (0.16, 0.42), (0.21, 0.47), (0.245, 0.6), (0.27, 0.76), (0.285, 0.84), (0.31, 0.845)]
    for i in (-1, 0, 1):
        x = i * 0.58
        rings = []
        for u, dz in ((-0.265, 0.02), (-0.245, 0.004), (-0.13, -0.006), (0, -0.01), (0.13, -0.006), (0.245, 0.004), (0.265, 0.02)):
            rings.append([(x + u, p[0], p[1] + dz) for p in prof] + [(x + u, p[0], p[1] + dz - 0.012) for p in reversed(prof)])
        P.append(loft('seat', rings, M['steel'], cap_start=True, cap_end=True))
        for r in range(3):
            for c in range(5):
                P.append(turned(M, 'black', [(0, 0), (0.011, 0), (0, 0.0006)], (x - 0.12 + c * 0.06, -0.12 + r * 0.06, 0.421 - r * 0.004), segs=10))
        P.append(box(M, 'black', (0.3, 0.12, 0.03), (x, 0.02, 0.385), 0.005))
    for x in (-0.89, 0.89):
        P.append(tube('arm', [(x, -0.16, 0.37), (x, -0.2, 0.5), (x, -0.17, 0.62), (x, 0.0, 0.64), (x, 0.2, 0.63)], radius=0.014, mat=M['black'], res=8, bevel_res=3))
        P.append(box(M, 'black', (0.05, 0.06, 0.06), (x * 0.985, 0.02, 0.35), 0.006))
        P.append(tube('arm2', [(x, -0.16, 0.37), (x, 0.02, 0.345)], radius=0.014, mat=M['black'], res=2, bevel_res=3))
    return P, 'steel beam bench, three seats', {'origin': (0, 0, 0)}


def b_notice():
    M, P = Lz(), []
    W, H = 1.5, 1.05
    P.append(box(M, 'cork', (W - 0.06, 0.014, H - 0.06), (0, 0, H / 2), 0.002, 1, uv=0.4))
    for s in (-1, 1):
        P.append(box(M, 'steel', (0.035, 0.03, H), (s * (W / 2 - 0.0175), -0.004, H / 2), 0.006, 3))
        P.append(box(M, 'steel', (W, 0.03, 0.035), (0, -0.004, H / 2 + s * (H / 2 - 0.0175)), 0.006, 3))
    r = random.Random(4)
    P += letters_row(M, 'WANTED', -0.36, 0.93)
    for i in range(3):
        x = -0.58 + i * 0.23
        z = 0.7
        P += pinned(M, 'paper', 0.2, 0.28, x, z, -0.009, r.uniform(-3, 3))
        P.append(C.rbox('ph', (0.12, 0.001, 0.13), (x, -0.0105, z + 0.03), M['skin'], bev=0.0002, segs=1))
        P += bust(M, x, z + 0.025, -0.0112)
        P += lines(M, x, z - 0.075, -0.0102, 0.14, 4, seed=i)
        P += pinned(M, 'white' if i % 2 else 'paper', 0.2, 0.26, x, 0.34, -0.009, r.uniform(-4, 4), 'blue')
        P += lines(M, x, 0.42, -0.0102, 0.15, 11, seed=10 + i)
    P += letters_row(M, 'COMMUNITY', 0.38, 0.93)
    for i, m in enumerate(('blue', 'white', 'yellow', 'paper')):
        x, z = 0.22 + (i % 2) * 0.32, 0.66 - (i // 2) * 0.4
        P += pinned(M, m, 0.26, 0.34, x, z, -0.009, r.uniform(-3, 3), 'red')
        P += lines(M, x, z + 0.06, -0.0102, 0.19, 9, m='white' if m == 'blue' else 'black', seed=20 + i)
    return P, 'notice board: wanted and community', {'origin': (0, 0, 0)}


def letters_row(M, t, x, z):
    return [letters(t, 0.065, M['black'], (x, -0.0085, z), depth=0.0008, bevel=0.0002)]


def bust(M, x, z, y):
    """a tiny head-and-shoulders relief for a photograph"""
    return [turned(M, 'black', [(0, 0), (0.021, 0), (0, 0.0012)], (x, y, z + 0.028), RX(90), 16),
            at(turned(M, 'navy', [(0, 0), (0.044, 0), (0, 0.001)], (0, 0, 0), RX(90), 18), (x, y, z - 0.035), Matrix_scale(1, 1, 0.62, z - 0.035))]


def Matrix_scale(sx, sy, sz, about):
    from mathutils import Matrix
    return Matrix.Diagonal((sx, sy, sz, 1))


def b_flags():
    """Two flags on brass-tipped staffs in weighted bases, hanging in real folds."""
    M, P = Lz(), []
    for i, (x, field, stripe) in enumerate(((-0.36, 'navy', 'gold'), (0.36, 'red', 'white'))):
        P.append(turned(M, 'gold', [(0, 0), (0.15, 0), (0.155, 0.02), (0.13, 0.045), (0.06, 0.06), (0.035, 0.1), (0.022, 0.13), (0, 0.13)], (x, 0, 0), segs=36))
        P.append(turned(M, 'oak', [(0, 0.12), (0.015, 0.12), (0.014, 2.3), (0, 2.3)], (x, 0, 0), segs=20))
        P.append(turned(M, 'gold', [(0, 2.29), (0.02, 2.29), (0.026, 2.31), (0.014, 2.33), (0.022, 2.36), (0.016, 2.4), (0.003, 2.47), (0, 2.475)], (x, 0, 0), segs=20))
        rows, cols = 26, 64
        rings = []
        for r in range(rows + 1):
            t = r / rows
            z = 2.24 - t * 1.32
            ring = []
            for c in range(cols + 1):
                u = c / cols
                sw = (0.05 + 0.2 * t ** 0.7)
                f = math.sin(u * math.pi * 7 + i) * (0.03 + 0.035 * t)
                ring.append((x + (u - 0.12) * sw + 0.012 * math.sin(t * 5 + u * 9), f - 0.012, z - u * 0.26 * (1 - t * 0.35)))
            rings.append(ring)
        for a, b, m in ((0, 9, field), (9, 11, stripe), (11, 24, field), (24, 26, stripe)):
            q = loft('flag', rings[a:b + 1], M[m], closed=False)
            C.solidify(q, 0.003, 0)
            P.append(q)
    return P, 'two flags on staffs', {'origin': (0, 0, 0)}


def b_seal():
    M = Lz()
    return seal(M, 0.62, (0, 0, 0.64)), 'Empire City Police seal', {'origin': (0, 0, 0)}


def b_files():
    """Two four-drawer steel filing cabinets, a stack of folders on top."""
    M, P = Lz(), []
    for i, x in enumerate((-0.235, 0.235)):
        P.append(C.rbox('cab', (0.462, 0.62, 1.32), (x, 0.01, 0.67), M['grey'], bev=0.006, segs=2, uv=0.8))
        for k in range(4):
            z = 0.175 + k * 0.322
            P.append(C.rbox('dr', (0.43, 0.022, 0.305), (x, -0.31, z), M['grey'], bev=0.005, segs=2, uv=0.8))
            P.append(softbox('pull', (0.13, 0.02, 0.028), radius=0.007, step=0.02, mat=M['steel'], loc=(x, -0.33, z + 0.05)))
            P.append(box(M, 'steel', (0.09, 0.005, 0.045), (x, -0.323, z + 0.105), 0.002, 1))
            P.append(box(M, 'paper', (0.076, 0.002, 0.032), (x, -0.3265, z + 0.105), 0.0004, 1))
        P.append(turned(M, 'steel', [(0, 0), (0.011, 0), (0.011, 0.006), (0, 0.007)], (x + 0.17, -0.32, 1.3), RX(90), 14))
    r = random.Random(3)
    for k in range(7):
        P.append(at(C.rbox('fo', (0.31, 0.235, 0.012 + 0.006 * (k % 2)), (0, 0, 0), M['manila'], bev=0.002, segs=1), (-0.2 + r.uniform(-.01, .01), 0, 1.34 + k * 0.016), RZ(r.uniform(-6, 6))))
    P.append(C.rbox('bx', (0.32, 0.4, 0.26), (0.23, 0.02, 1.462), M['card'], bev=0.003, segs=1))
    P.append(C.rbox('lid', (0.336, 0.416, 0.05), (0.23, 0.02, 1.575), M['card'], bev=0.003, segs=1))
    P.append(box(M, 'white', (0.16, 0.002, 0.08), (0.23, -0.181, 1.46), 0.0005, 1))
    P += lines(M, 0.23, 1.485, -0.1825, 0.13, 4, seed=2)
    return P, 'filing cabinets', {'origin': (0, 0, 0)}


def b_desk():
    """A detective's desk: linoleum top with a steel edge, pedestals of drawers, screen, papers, lamp-lit clutter."""
    M, P = Lz(), []
    W, D = 1.6, 0.78
    P.append(softbox('top', (W, D, 0.032), radius=0.012, step=0.05, mat=M['oak'], loc=(0, 0, 0.744)))
    P.append(box(M, 'steel', (W + 0.008, D + 0.008, 0.014), (0, 0, 0.738), 0.004))
    for s in (-1, 1):
        P.append(C.rbox('ped', (0.4, D - 0.1, 0.64), (s * (W / 2 - 0.23), 0, 0.41), M['navy'], bev=0.006, segs=2, uv=0.8))
        P.append(box(M, 'black', (0.36, D - 0.16, 0.09), (s * (W / 2 - 0.23), 0, 0.045), 0.004))
        for k, (z, h) in enumerate(((0.63, 0.15), (0.46, 0.15), (0.24, 0.26))):
            P.append(C.rbox('dr', (0.375, 0.016, h), (s * (W / 2 - 0.23), D / 2 - 0.045, z), M['navy'], bev=0.004, segs=2, uv=0.8))
            P.append(softbox('pl', (0.12, 0.018, 0.016), radius=0.005, step=0.02, mat=M['steel'], loc=(s * (W / 2 - 0.23), D / 2 - 0.03, z + h * 0.2)))
    P.append(box(M, 'navy', (W - 0.86, 0.018, 0.45), (0, -0.28, 0.5), 0.003))
    P += monitor(M, -0.18, -0.08, 0.76, 0.52, 180)
    P += keyboard(M, -0.18, 0.2, 0.76, 180)
    P += phone(M, 0.58, 0.12, 0.76, 160)
    r = random.Random(8)
    for k in range(6):
        P.append(sheet(M, 'manila' if k % 3 == 0 else 'paper', 0.23 if k % 3 == 0 else 0.21, 0.31, (0.36 + r.uniform(-.02, .02), -0.12, 0.761 + k * 0.004), r.uniform(-12, 12), 0.003))
    for k in range(3):               # the letter tray
        z = 0.77 + k * 0.065
        P.append(box(M, 'black', (0.26, 0.34, 0.004), (-0.63, -0.14, z), 0.001, 1))
        for sx in (-1, 1):
            P.append(pipe(M, 'black', [(-0.63 + sx * 0.128, -0.3, z), (-0.63 + sx * 0.128, 0.02, z)], 0.004))
            for yy in (-0.3, 0.02):
                P.append(pipe(M, 'black', [(-0.63 + sx * 0.128, yy, z), (-0.63 + sx * 0.128, yy, z + 0.065)], 0.003))
        P.append(box(M, 'paper', (0.21, 0.297, 0.018), (-0.63, -0.14, z + 0.011), 0.001, 1))
    P.append(lathe('mug', [(0, 0), (0.036, 0), (0.04, 0.004), (0.041, 0.095), (0.038, 0.095), (0.036, 0.01), (0, 0.01)], segs=28, mat=M['white']))
    P[-1] = at(P[-1], (-0.62, 0.2, 0.76))
    P.append(tube('h', [(-0.62 - 0.04, 0.2, 0.78), (-0.62 - 0.068, 0.2, 0.79), (-0.62 - 0.07, 0.2, 0.825), (-0.62 - 0.04, 0.2, 0.84)], radius=0.005, mat=M['white'], res=6, bevel_res=2))
    P.append(turned(M, 'black', [(0, 0), (0.037, 0), (0, 0.0005)], (-0.62, 0.2, 0.84), segs=20))
    P.append(at(C.rbox('np', (0.24, 0.05, 0.05), (0, 0, 0.025), M['oak'], bev=0.006, segs=2), (0.02, -0.33, 0.76)))
    P.append(box(M, 'gold', (0.2, 0.002, 0.03), (0.02, -0.3565, 0.786), 0.0005, 1))
    P.append(letters('DETECTIVE', 0.022, M['black'], (0.02, -0.358, 0.786), depth=0.0005, bevel=0.0001))
    return P, 'detective desk with its clutter', {'origin': (0, 0, 0)}


def b_chair():
    """A steel stacking chair with a padded seat and back."""
    M, P = Lz(), []
    for s in (-1, 1):
        x = s * 0.21
        P.append(tube('f', [(x, 0.24, 0.012), (x, 0.2, 0.25), (x, 0.17, 0.44), (x, 0.2, 0.62), (x * 0.95, 0.25, 0.82)], radius=0.011, mat=M['steel'], res=8, bevel_res=3))
        P.append(tube('f2', [(x, -0.23, 0.012), (x, -0.2, 0.25), (x, -0.18, 0.415), (x, -0.12, 0.435), (x, 0.17, 0.425)], radius=0.011, mat=M['steel'], res=8, bevel_res=3))
        for y in (0.24, -0.23):
            P.append(turned(M, 'rubber', [(0, 0), (0.017, 0), (0.016, 0.03), (0, 0.032)], (x, y, 0), segs=14))
    for y, z in ((-0.17, 0.42), (0.15, 0.42)):
        P.append(pipe(M, 'steel', [(-0.21, y, z), (0.21, y, z)], 0.009))
    P.append(softbox('seat', (0.43, 0.42, 0.055), radius=0.024, step=0.03, mat=M['fabric'], loc=(0, -0.01, 0.462), deform=C.cushion_deform(top=0.012)))
    P.append(at(softbox('bk', (0.42, 0.04, 0.28), radius=0.018, step=0.03, mat=M['fabric']), (0, 0.205, 0.7), RX(-13)))
    return P, 'padded steel chair', {'origin': (0, 0, 0)}


def b_itable():
    M, P = Lz(), []
    P.append(softbox('top', (1.25, 0.76, 0.035), radius=0.014, step=0.05, mat=M['steel'], loc=(0, 0, 0.745)))
    P.append(box(M, 'steel', (1.1, 0.6, 0.05), (0, 0, 0.705), 0.006))
    for sx in (-1, 1):
        for sy in (-1, 1):
            P.append(softbox('l', (0.055, 0.055, 0.7), radius=0.008, step=0.06, mat=M['steel'], loc=(sx * 0.53, sy * 0.28, 0.355)))
            P.append(softbox('pl', (0.12, 0.12, 0.012), radius=0.005, step=0.04, mat=M['steel'], loc=(sx * 0.53, sy * 0.28, 0.006)))
            for q in (-1, 1):
                P.append(turned(M, 'black', [(0, 0), (0.01, 0), (0.01, 0.007), (0, 0.009)], (sx * 0.53 + q * 0.043, sy * 0.28 + 0.043 * q, 0.012), segs=6))
        P.append(pipe(M, 'steel', [(sx * 0.53, -0.28, 0.18), (sx * 0.53, 0.28, 0.18)], 0.012))
    # the cuff ring in the middle and the cuffs on it
    P.append(tube('ring', [(0.05 * math.cos(a), 0, 0.762 + 0.045 * math.sin(a)) for a in [math.pi * k / 12 for k in range(13)]], radius=0.007, mat=M['steel'], res=4, bevel_res=3))
    for s in (-1, 1):
        P.append(tube('cuff', [(s * 0.13 + 0.036 * math.cos(a), 0.03 + 0.036 * math.sin(a), 0.77) for a in [TAU * k / 20 for k in range(20)]], radius=0.0055, mat=M['steel'], closed=True, res=3, bevel_res=2))
        P.append(tube('chain', [(s * 0.095, 0.02, 0.77), (s * 0.06, 0.005, 0.769), (s * 0.02, 0.0, 0.795)], radius=0.004, mat=M['steel'], res=5, bevel_res=2))
    P.append(box(M, 'manila', (0.235, 0.31, 0.012), (0.38, 0.12, 0.769), 0.002))
    P.append(sheet(M, 'paper', 0.21, 0.29, (0.385, 0.115, 0.777), 5))
    P.append(softbox('rec', (0.07, 0.13, 0.025), radius=0.007, step=0.02, mat=M['black'], loc=(-0.4, 0.12, 0.775)))
    P.append(turned(M, 'led', [(0, 0), (0.004, 0), (0, 0.002)], (-0.4, 0.07, 0.788), segs=8))
    return P, 'interview table with its cuff ring', {'origin': (0, 0, 0)}


def b_console():
    """The observation desk: two screens on arms, a recorder rack, headphones."""
    M, P = Lz(), []
    P.append(softbox('t', (1.8, 0.65, 0.032), radius=0.012, step=0.05, mat=M['black'], loc=(0, 0, 0.744)))
    for x in (-0.84, 0.84):
        P.append(box(M, 'grey', (0.035, 0.58, 0.728), (x, 0, 0.364), 0.005))
    P.append(box(M, 'grey', (1.66, 0.02, 0.4), (0, -0.25, 0.5), 0.004))
    P += monitor(M, -0.45, -0.1, 0.76, 0.6, 172)
    P += monitor(M, 0.22, -0.1, 0.76, 0.6, 188)
    P += keyboard(M, -0.12, 0.17, 0.76, 180)
    P.append(C.rbox('rk', (0.36, 0.38, 0.3), (0.68, -0.06, 0.91), M['black'], bev=0.006, segs=2))
    for k in range(4):
        z = 0.8 + k * 0.068
        P.append(box(M, 'grey', (0.33, 0.008, 0.058), (0.68, 0.134, z), 0.003, 1))
        P.append(box(M, 'led' if k % 2 else 'amber', (0.09, 0.002, 0.012), (0.62, 0.139, z + 0.008), 0.0005, 1))
        for j in range(3):
            P.append(turned(M, 'steel', [(0, 0), (0.011, 0), (0.01, 0.012), (0, 0.013)], (0.72 + j * 0.033, 0.138, z), RX(-90), 14))
    hp = [(0.09 * math.cos(a), 0, 0.09 * math.sin(a) + 0.05) for a in [math.pi * k / 12 for k in range(13)]]
    P.append(at(tube('hb', hp, radius=0.007, mat=M['black'], res=4, bevel_res=2), (-0.74, 0.12, 0.775), RX(72)))
    for s in (-1, 1):
        P.append(at(lathe('ear', [(0, 0), (0.038, 0), (0.042, 0.012), (0.036, 0.03), (0, 0.032)], segs=22, mat=M['black']), (-0.74 + s * 0.09, 0.1, 0.765)))
    return P, 'observation console', {'origin': (0, 0, 0)}


def b_height():
    """The height wall: a painted panel ruled every inch, feet and half feet numbered, a line on the floor plate."""
    M, P = Lz(), []
    P.append(box(M, 'white', (1.3, 0.012, 2.3), (0, 0, 1.15), 0.002, 1))
    for k in range(36, 88):
        z = k * 0.0254
        ft = k % 12 == 0
        hf = k % 6 == 0
        w = 1.26 if ft else 0.8 if hf else 0.09
        for x in ((0,) if ft or hf else (-0.55, 0.55)):
            P.append(C.rbox('r', (w, 0.0012, 0.006 if ft else 0.003), (x, -0.0066, z), M['black'], bev=0.0002, segs=1))
        if ft or hf:
            for x in (-0.53, 0.53):
                P.append(letters(f"{k // 12}'" + ('' if ft else '6"'), 0.055, M['black'], (x, -0.0068, z + 0.034), depth=0.0006, bevel=0.0001))
    return P, 'booking height wall', {'origin': (0, 0, 0)}


def b_camera():
    M, P = Lz(), []
    P.append(turned(M, 'black', [(0, 0), (0.2, 0), (0.2, 0.012), (0.05, 0.03), (0.03, 0.06), (0, 0.06)], segs=36))
    P.append(turned(M, 'steel', [(0, 0.05), (0.02, 0.05), (0.02, 1.36), (0, 1.36)], segs=20))
    P.append(softbox('cam', (0.16, 0.1, 0.11), radius=0.014, step=0.02, mat=M['black'], loc=(0, 0, 1.45)))
    P.append(turned(M, 'black', [(0, 0), (0.041, 0), (0.041, 0.05), (0.036, 0.09), (0.032, 0.09), (0.028, 0.07), (0, 0.068)], (0, -0.045, 1.45), RX(90), 32))
    P.append(turned(M, 'glass', [(0, 0), (0.028, 0), (0.018, 0.008), (0, 0.011)], (0, -0.114, 1.45), RX(90), 24))
    P.append(softbox('fl', (0.4, 0.05, 0.28), radius=0.02, step=0.03, mat=M['black'], loc=(0, 0.02, 1.76)))
    P.append(box(M, 'lit', (0.36, 0.004, 0.24), (0, -0.007, 1.76), 0.001, 1))
    P.append(pipe(M, 'steel', [(0, 0.02, 1.5), (0, 0.02, 1.64)], 0.012))
    P.append(tube('w', [(0.03, 0.02, 1.4), (0.07, 0.03, 1.0), (0.05, 0.03, 0.4), (0.09, 0.06, 0.05), (0.2, 0.18, 0.008)], radius=0.004, mat=M['black'], res=10, bevel_res=2))
    return P, 'booking camera and light', {'origin': (0, 0, 0)}


def b_scan():
    """Live-scan fingerprint kiosk."""
    M, P = Lz(), []
    P.append(C.rbox('b', (0.62, 0.5, 0.86), (0, 0.03, 0.47), M['grey'], bev=0.016, segs=3))
    P.append(box(M, 'black', (0.58, 0.46, 0.05), (0, 0.03, 0.025), 0.005))
    P.append(at(softbox('dk', (0.64, 0.42, 0.06), radius=0.014, step=0.04, mat=M['black']), (0, -0.05, 0.95), RX(9)))
    P.append(at(box(M, 'led', (0.16, 0.13, 0.004), (0, 0, 0), 0.001, 1), (-0.14, -0.07, 0.982), RX(9)))
    P.append(at(box(M, 'steel', (0.2, 0.17, 0.012), (0, 0, 0), 0.004), (-0.14, -0.07, 0.975), RX(9)))
    P.append(pipe(M, 'steel', [(0, 0.2, 0.95), (0, 0.2, 1.3)], 0.022))
    P += [at(p, (0, 0, 0)) for p in monitor(M, 0, 0.14, 1.12, 0.46, 0)]
    P.append(box(M, 'navy', (0.5, 0.004, 0.12), (0, -0.222, 0.7), 0.001, 1))
    P.append(letters('LIVE SCAN', 0.06, M['white'], (0, -0.2245, 0.7), depth=0.0008, bevel=0.0002))
    return P, 'fingerprint live-scan kiosk', {'origin': (0, 0, 0)}


def b_property():
    """A steel-topped property counter with drawers, evidence bags and trays."""
    M, P = Lz(), []
    P.append(softbox('t', (2.0, 0.7, 0.036), radius=0.01, step=0.06, mat=M['steel'], loc=(0, 0, 0.902)))
    P.append(C.rbox('c', (1.94, 0.62, 0.78), (0, 0.01, 0.49), M['grey'], bev=0.006, segs=2))
    P.append(box(M, 'black', (1.86, 0.54, 0.1), (0, 0.02, 0.05), 0.004))
    for k in range(4):
        x = -0.72 + k * 0.48
        for z, h in ((0.77, 0.17), (0.58, 0.17), (0.3, 0.36)):
            P.append(C.rbox('d', (0.455, 0.018, h), (x, -0.306, z), M['grey'], bev=0.004, segs=2))
            P.append(softbox('p', (0.15, 0.02, 0.016), radius=0.006, step=0.02, mat=M['steel'], loc=(x, -0.322, z + h * 0.25)))
    r = random.Random(5)
    for k in range(2):
        x = -0.62 + k * 0.42
        P.append(box(M, 'black', (0.34, 0.26, 0.006), (x, 0, 0.924), 0.002, 1))
        for s in (-1, 1):
            P.append(box(M, 'black', (0.34, 0.006, 0.05), (x, s * 0.13, 0.946), 0.002, 1))
            P.append(box(M, 'black', (0.006, 0.26, 0.05), (x + s * 0.17, 0, 0.946), 0.002, 1))
    P.append(softbox('wal', (0.1, 0.085, 0.022), radius=0.007, step=0.02, mat=M['oak'], loc=(-0.65, 0.02, 0.94)))
    P.append(tube('key', [(-0.24 + 0.018 * math.cos(a), 0.03 + 0.018 * math.sin(a), 0.931) for a in [TAU * k / 16 for k in range(16)]], radius=0.002, mat=M['steel'], closed=True, res=3, bevel_res=2))
    for k in range(3):
        P.append(at(softbox('bag', (0.2, 0.28, 0.024), radius=0.01, step=0.03, mat=M['glass'] if k == 1 else M['manila']), (0.32 + k * 0.23, 0.02, 0.934), RZ(r.uniform(-12, 12))))
        P.append(at(box(M, 'red', (0.18, 0.03, 0.002), (0, 0, 0), 0.0004, 1), (0.32 + k * 0.23, 0.12, 0.9475), RZ(r.uniform(-8, 8))))
    return P, 'property counter', {'origin': (0, 0, 0)}


def b_sally():
    """The steel door to the sally port: hollow-metal frame, a rivetted leaf with a wired glass light, a mag lock and card reader."""
    M, P = Lz(), []
    for s in (-1, 1):
        P.append(box(M, 'navy', (0.09, 0.1, 2.24), (s * 0.565, 0, 1.12), 0.008))
    P.append(box(M, 'navy', (1.22, 0.1, 0.09), (0, 0, 2.245), 0.008))
    P.append(C.rbox('leaf', (1.03, 0.045, 2.18), (0, -0.01, 1.1), M['grey'], bev=0.003, segs=2, uv=0.9))
    P.append(box(M, 'glass', (0.2, 0.05, 0.62), (0.26, -0.01, 1.55), 0.001, 1))
    for k in range(9):
        P.append(pipe(M, 'steel', [(0.16, -0.035, 1.27 + k * 0.07), (0.36, -0.035, 1.27 + k * 0.07)], 0.0016))
    for s in (-1, 1):
        P.append(box(M, 'grey', (0.03, 0.062, 0.68), (0.26 + s * 0.115, -0.01, 1.55), 0.005))
        P.append(box(M, 'grey', (0.26, 0.062, 0.03), (0.26, -0.01, 1.55 + s * 0.325), 0.005))
        for z in (0.1, 0.5, 0.9, 1.3, 1.7, 2.1):
            P.append(turned(M, 'steel', [(0, 0), (0.011, 0), (0.008, 0.005), (0, 0.007)], (s * 0.48, -0.032, z), RX(90), 12))
    P.append(box(M, 'steel', (0.95, 0.008, 0.26), (0, -0.036, 0.16), 0.002, 1))
    P.append(softbox('bar', (0.86, 0.05, 0.06), radius=0.012, step=0.05, mat=M['steel'], loc=(0, -0.08, 1.0)))
    for s in (-1, 1):
        P.append(box(M, 'steel', (0.06, 0.07, 0.1), (s * 0.42, -0.06, 1.0), 0.008))
    P.append(softbox('rd', (0.09, 0.03, 0.14), radius=0.01, step=0.02, mat=M['black'], loc=(0.72, -0.03, 1.15)))
    P.append(turned(M, 'red', [(0, 0), (0.005, 0), (0, 0.003)], (0.72, -0.046, 1.19), RX(90), 10))
    P.append(box(M, 'yellow', (0.8, 0.008, 0.15), (0, -0.052, 2.42), 0.003))
    P.append(letters('SALLY PORT', 0.085, M['black'], (0, -0.0565, 2.42), depth=0.001, bevel=0.0002))
    return P, 'sally port door', {'origin': (0, 0, 0)}


def b_bars():
    """A cell front, 3.43 x 3.3 m: round bars through flat cross rails between channel posts, a sliding barred door standing open 1 m to
    the right of centre-left, its lock box and the food pass."""
    M, P = Lz(), []
    W, H = 3.43, 3.28
    for x in (-W / 2 + 0.04, 0.0, 1.0, W / 2 - 0.04):
        P.append(softbox('post', (0.08, 0.08, H), radius=0.012, step=0.12, mat=M['cell'], loc=(x, 0, H / 2)))
    P.append(box(M, 'cell', (W, 0.1, 0.09), (0, 0, H - 0.045), 0.008))
    P.append(box(M, 'cell', (W, 0.13, 0.05), (0, -0.08, 2.32), 0.008))              # the door's track
    P.append(box(M, 'cell', (W, 0.06, 0.03), (0, 0, 2.24), 0.004))

    def run(a, b, y, z0, z1, rails, r=0.0125, step=0.115):
        n = max(1, round((b - a) / step))
        for k in range(1, n):
            x = a + (b - a) * k / n
            P.append(turned(M, 'cell', [(0, z0), (r, z0), (r, z1), (0, z1)], (x, y, 0), segs=10))
            for z in rails:
                P.append(turned(M, 'cell', [(r, -0.019), (r + 0.004, -0.017), (r + 0.004, -0.013), (r, -0.012)], (x, y, z), segs=10))
        for z in rails:
            P.append(box(M, 'cell', (b - a, 0.05, 0.012), ((a + b) / 2, y, z), 0.003, 1))
    run(-W / 2 + 0.08, -0.04, 0, 0.03, 2.24, (0.05, 0.75, 1.5))
    run(1.04, W / 2 - 0.08, 0, 0.03, 2.24, (0.05, 0.75, 1.5))
    run(-W / 2 + 0.08, W / 2 - 0.08, 0, 2.26, H - 0.09, (2.75,))
    # the door, slid open to the left in front of the fixed bars
    a, b, y = -1.02, 0.0, -0.09
    for x in (a, b):
        P.append(softbox('st', (0.05, 0.05, 2.2), radius=0.01, step=0.1, mat=M['cell'], loc=(x, y, 1.14)))
    for z in (0.06, 2.22):
        P.append(softbox('rl', (b - a, 0.05, 0.05), radius=0.01, step=0.1, mat=M['cell'], loc=((a + b) / 2, y, z)))
    run(a + 0.02, b - 0.02, y, 0.08, 2.2, (0.7, 1.55))
    P.append(softbox('lock', (0.16, 0.075, 0.26), radius=0.012, step=0.03, mat=M['steel'], loc=(b - 0.06, y - 0.01, 1.1)))
    P.append(turned(M, 'gold', [(0, 0), (0.026, 0), (0.026, 0.006), (0.02, 0.009), (0, 0.009)], (b - 0.06, y - 0.047, 1.12), RX(90), 20))
    P.append(box(M, 'black', (0.007, 0.003, 0.022), (b - 0.06, y - 0.057, 1.12), 0.001, 1))
    P.append(tube('hdl', [(b - 0.17, y - 0.02, 1.0), (b - 0.17, y - 0.07, 1.02), (b - 0.17, y - 0.07, 1.22), (b - 0.17, y - 0.02, 1.24)], radius=0.009, mat=M['steel'], res=6, bevel_res=2))
    for x in (a + 0.12, b - 0.12):
        P.append(turned(M, 'steel', [(0, -0.012), (0.032, -0.012), (0.026, 0), (0.032, 0.012), (0, 0.012)], (x, y, 2.28), RX(90), 18))
    P.append(box(M, 'cell', (0.34, 0.14, 0.012), (1.36, -0.05, 0.98), 0.004))
    for s in (-1, 1):
        P.append(box(M, 'cell', (0.012, 0.05, 0.15), (1.36 + s * 0.17, 0, 1.05), 0.003))
    return P, 'cell front with its sliding door open', {'origin': (0, 0, 0)}


def b_bunk():
    """A wall bunk: folded steel pan on gusset brackets, a ticking mattress, a made-up blanket and pillow; the upper bunk above."""
    M, P = Lz(), []
    for z in (0.42, 1.42):
        P.append(softbox('pan', (1.98, 0.76, 0.05), radius=0.014, step=0.06, mat=M['cell'], loc=(0, 0, z)))
        P.append(box(M, 'cell', (1.98, 0.016, 0.09), (0, -0.375, z + 0.015), 0.005))
        for x in (-0.8, 0, 0.8):
            tri = [[(x - 0.006, 0.37, z - 0.03), (x - 0.006, -0.3, z - 0.03), (x - 0.006, 0.37, z - 0.3)], [(x + 0.006, 0.37, z - 0.03), (x + 0.006, -0.3, z - 0.03), (x + 0.006, 0.37, z - 0.3)]]
            P.append(loft('gs', tri, M['cell'], cap_start=True, cap_end=True, smooth=False))
        P.append(softbox('mat', (1.92, 0.7, 0.1), radius=0.035, step=0.04, mat=M['tick'], loc=(0, 0, z + 0.075), deform=C.cushion_deform(top=0.012)))
        P.append(softbox('bl', (1.25, 0.735, 0.03), radius=0.013, step=0.03, mat=M['green'], loc=(0.33, 0, z + 0.135), deform=C.cushion_deform(top=0.016)))
        P.append(softbox('blf', (1.25, 0.022, 0.1), radius=0.01, step=0.03, mat=M['green'], loc=(0.33, -0.362, z + 0.095)))
        P.append(softbox('fold', (0.16, 0.735, 0.022), radius=0.01, step=0.03, mat=M['white'], loc=(-0.25, 0, z + 0.148)))
        P.append(softbox('pil', (0.36, 0.52, 0.1), radius=0.045, step=0.03, mat=M['white'], loc=(-0.72, 0.02, z + 0.165), deform=C.pillow_deform(puff=1.0)))
    for x in (0.86, 0.62):
        P.append(pipe(M, 'cell', [(x, -0.4, 0.06), (x, -0.4, 1.46)], 0.014))
    for k in range(4):
        P.append(pipe(M, 'cell', [(0.62, -0.4, 0.3 + k * 0.3), (0.86, -0.4, 0.3 + k * 0.3)], 0.012))
    for x in (0.86, 0.62):
        P.append(turned(M, 'cell', [(0, 0), (0.045, 0), (0.045, 0.01), (0.016, 0.02), (0.014, 0.07), (0, 0.07)], (x, -0.4, 0), segs=16))
    return P, 'steel double bunk', {'origin': (0, 0, 0)}


def b_combi():
    """The stainless toilet and basin in one casting."""
    M, P = Lz(), []
    P.append(C.rbox('cab', (0.62, 0.3, 1.0), (0, 0.22, 0.5), M['steel'], bev=0.025, segs=3, uv=0.8))
    se = C.superellipse
    bowl = [se(0.13, 0.15, 2.4, 40, 0, -0.06, 0.02), se(0.14, 0.17, 2.4, 40, 0, -0.07, 0.15), se(0.19, 0.24, 2.3, 40, 0, -0.13, 0.33), se(0.2, 0.26, 2.3, 40, 0, -0.14, 0.4), se(0.195, 0.255, 2.3, 40, 0, -0.14, 0.415),
            se(0.14, 0.19, 2.2, 40, 0, -0.14, 0.41), se(0.12, 0.16, 2.2, 40, 0, -0.14, 0.32), se(0.06, 0.08, 2, 40, 0, -0.12, 0.22)]
    P.append(loft('bowl', bowl, M['steel'], cap_start=True, cap_end=True))
    P.append(turned(M, 'glass', [(0, 0), (0.09, 0), (0, 0.001)], (0, -0.12, 0.27), segs=24))
    basin = [se(0.29, 0.13, 3, 40, 0, 0.21, 1.0), se(0.3, 0.14, 3, 40, 0, 0.21, 1.02), se(0.22, 0.1, 2.5, 40, 0, 0.19, 1.02), se(0.17, 0.08, 2.3, 40, 0, 0.19, 0.93), se(0.03, 0.03, 2, 40, 0, 0.19, 0.91)]
    P.append(loft('bas', basin, M['steel'], cap_end=True))
    P.append(tube('tap', [(0, 0.33, 1.02), (0, 0.33, 1.1), (0, 0.29, 1.13), (0, 0.24, 1.1)], radius=0.012, mat=M['steel'], res=8, bevel_res=3))
    for s in (-1, 1):
        P.append(turned(M, 'steel', [(0, 0), (0.022, 0), (0.02, 0.012), (0, 0.016)], (s * 0.07, 0.07, 0.86), RX(90), 20))
    P.append(box(M, 'steel', (0.14, 0.01, 0.14), (0.19, 0.068, 0.62), 0.005))
    P.append(turned(M, 'white', [(0.02, -0.05), (0.05, -0.05), (0.05, 0.05), (0.02, 0.05), (0.02, -0.05)], (0.19, 0.03, 0.62), RY(90), 24))
    return P, 'stainless cell toilet and basin', {'origin': (0, 0, 0)}


def b_case():
    """The case board: photographs, a street map, notes and red string from pin to pin."""
    M, P = Lz(), []
    W, H = 2.3, 1.3
    P.append(box(M, 'cork', (W - 0.06, 0.014, H - 0.06), (0, 0, H / 2), 0.002, 1, uv=0.4))
    for s in (-1, 1):
        P.append(box(M, 'oak', (0.045, 0.034, H), (s * (W / 2 - 0.022), -0.004, H / 2), 0.008, 3))
        P.append(box(M, 'oak', (W, 0.034, 0.045), (0, -0.004, H / 2 + s * (H / 2 - 0.022)), 0.008, 3))
    r = random.Random(12)
    P += pinned(M, 'map', 0.72, 0.56, 0.1, 0.62, -0.0085, 0, 'blue')
    for k in range(7):
        P.append(C.rbox('st', (0.7, 0.0008, 0.006 if k % 3 else 0.012), (0.1, -0.0098, 0.38 + k * 0.08), M['white'], bev=0.0001, segs=1))
        P.append(C.rbox('st', (0.006 if k % 2 else 0.012, 0.0008, 0.54), (-0.2 + k * 0.1, -0.0099, 0.62), M['white'], bev=0.0001, segs=1))
    P.append(at(C.rbox('rv', (0.7, 0.0008, 0.05), (0, 0, 0), M['blue'], bev=0.0001, segs=1), (0.1, -0.0101, 0.45), RY(8)))
    spots = [(-0.95, 1.02), (-0.68, 1.05), (-0.41, 1.02), (0.62, 1.05), (0.92, 1.0), (-0.92, 0.6), (0.72, 0.58), (0.98, 0.52)]
    for i, (x, z) in enumerate(spots):
        P += pinned(M, 'white', 0.17, 0.21, x, z, -0.009, r.uniform(-5, 5), 'red')
        P.append(C.rbox('ph', (0.145, 0.001, 0.15), (x, -0.0105, z + 0.015), M['skin'], bev=0.0002, segs=1))
        P += bust(M, x, z + 0.015, -0.0112)
    for i, (x, z, m) in enumerate(((-0.55, 0.62, 'yellow'), (-0.62, 0.3, 'paper'), (-0.93, 0.25, 'paper'), (0.7, 0.26, 'yellow'), (0.98, 0.22, 'paper'), (0.15, 1.1, 'paper'), (-0.12, 1.12, 'yellow'))):
        w, h = (0.1, 0.1) if m == 'yellow' else (0.19, 0.24)
        P += pinned(M, m, w, h, x, z, -0.009, r.uniform(-7, 7), 'blue')
        P += lines(M, x, z + h * 0.25, -0.0103, w * 0.75, 4 if m == 'yellow' else 9, seed=40 + i)
    hub = (0.18, 0.66)
    for x, z in spots:
        q = (x, z + 0.088)
        mid = ((q[0] + hub[0]) / 2, -0.026, (q[1] + hub[1]) / 2 - 0.02)
        P.append(tube('s', [(q[0], -0.02, q[1]), mid, (hub[0], -0.02, hub[1])], radius=0.0016, mat=M['red'], res=6, bevel_res=1))
    P.append(turned(M, 'red', [(0, 0), (0.007, 0), (0.005, 0.01), (0.009, 0.018), (0, 0.02)], (hub[0], -0.01, hub[1]), RX(90), 12))
    return P, 'case board', {'origin': (0, 0, 0)}


def b_board():
    """A whiteboard with its tray, markers and duty roster."""
    M, P = Lz(), []
    W, H = 2.2, 1.15
    P.append(box(M, 'white', (W - 0.04, 0.012, H - 0.04), (0, 0, H / 2), 0.002, 1))
    for s in (-1, 1):
        P.append(box(M, 'steel', (0.03, 0.028, H), (s * (W / 2 - 0.015), -0.004, H / 2), 0.006, 3))
        P.append(box(M, 'steel', (W, 0.028, 0.03), (0, -0.004, H / 2 + s * (H / 2 - 0.015)), 0.006, 3))
    P.append(box(M, 'steel', (1.4, 0.07, 0.012), (0, -0.045, 0.03), 0.004))
    for k, m in enumerate(('red', 'blue', 'black')):
        P.append(turned(M, m, [(0, 0), (0.008, 0), (0.008, 0.11), (0.005, 0.13), (0, 0.13)], (-0.3 + k * 0.17, -0.05, 0.045), RY(90), 12))
    P.append(softbox('er', (0.12, 0.045, 0.03), radius=0.008, step=0.02, mat=M['black'], loc=(0.45, -0.05, 0.052)))
    P.append(letters('TODAY', 0.09, M['blue'], (-0.72, -0.0068, 1.0), depth=0.0006, bevel=0.0001))
    for k, t in enumerate(('BEAT 1  DOWNTOWN', 'BEAT 2  BRICKELL', 'BEAT 3  WATERFRONT', 'BEAT 4  SUBURBS')):
        P.append(letters(t, 0.055, M['black'], (-1.0, -0.0068, 0.84 - k * 0.13), depth=0.0005, bevel=0.0001, align='LEFT'))
    for z in (0.92, 0.5):
        P.append(C.rbox('l', (0.9, 0.0008, 0.004), (0.55, -0.0068, z), M['blue'], bev=0.0001, segs=1))
    P += lines(M, 0.55, 0.85, -0.0068, 0.8, 4, 0.08, 'red', 0.006, 3) + lines(M, 0.55, 0.42, -0.0068, 0.8, 4, 0.08, 'black', 0.006, 4)
    return P, 'whiteboard with the day\'s beats', {'origin': (0, 0, 0)}


def b_map():
    M, P = Lz(), []
    W, H = 1.9, 1.3
    P.append(box(M, 'map', (W - 0.04, 0.01, H - 0.04), (0, 0, H / 2), 0.002, 1))
    for s in (-1, 1):
        P.append(box(M, 'oak', (0.04, 0.03, H), (s * (W / 2 - 0.02), -0.004, H / 2), 0.008, 3))
        P.append(box(M, 'oak', (W, 0.03, 0.04), (0, -0.004, H / 2 + s * (H / 2 - 0.02)), 0.008, 3))
    rv = [(-0.93, 0.36), (-0.5, 0.33), (0, 0.38), (0.5, 0.33), (0.93, 0.4)]
    P.append(loft('riv', [[(x, -0.0062, z - 0.035), (x, -0.0062, z + 0.035)] for x, z in rv], M['blue'], closed=False, smooth=False))
    for k in range(6):
        P.append(C.rbox('a', (1.8, 0.0008, 0.008), (0, -0.0068, 0.5 + k * 0.13), M['white'], bev=0.0001, segs=1))
        P.append(C.rbox('b', (0.008, 0.0008, 0.76), (-0.75 + k * 0.3, -0.0069, 0.83), M['white'], bev=0.0001, segs=1))
    P.append(C.rbox('c', (0.018, 0.0008, 1.22), (0.02, -0.0071, 0.65), M['yellow'], bev=0.0001, segs=1))
    for x, z, m in ((-0.62, 0.9, 'blue'), (0.02, 0.63, 'red'), (0.4, 0.75, 'red'), (0.1, 0.2, 'yellow'), (-0.3, 0.8, 'red'), (0.7, 1.0, 'yellow')):
        P.append(turned(M, m, [(0, 0), (0.012, 0), (0.008, 0.012), (0.014, 0.024), (0, 0.027)], (x, -0.006, z), RX(90), 14))
    P.append(letters('EMPIRE CITY', 0.08, M['black'], (-0.55, -0.0068, 0.13), depth=0.0006, bevel=0.0001))
    return P, 'framed beat map', {'origin': (0, 0, 0)}


def b_lectern():
    M, P = Lz(), []
    rings = [[(-0.26, -0.2, 0.06), (0.26, -0.2, 0.06), (0.26, 0.2, 0.06), (-0.26, 0.2, 0.06)], [(-0.24, -0.18, 1.06), (0.24, -0.18, 1.06), (0.24, 0.18, 0.98), (-0.24, 0.18, 0.98)]]
    b = loft('bd', rings, M['oak'], cap_start=True, cap_end=True, smooth=False, uv=0.8)
    C.bevel(b, 0.008, 2)
    P.append(b)
    P.append(softbox('base', (0.64, 0.5, 0.06), radius=0.014, step=0.05, mat=M['oak'], loc=(0, 0, 0.03)))
    P.append(at(softbox('top', (0.62, 0.48, 0.03), radius=0.01, step=0.05, mat=M['oak']), (0, 0, 1.06), RX(-10)))
    P.append(at(box(M, 'oak', (0.56, 0.02, 0.035), (0, 0, 0), 0.006), (0, 0.22, 1.045), RX(-10)))
    P.append(at(sheet(M, 'paper', 0.21, 0.297, (0, 0, 0)), (-0.06, 0.02, 1.0765), RX(-10)))
    P.append(tube('mic', [(0.2, -0.16, 1.08), (0.2, -0.17, 1.22), (0.18, -0.1, 1.34), (0.14, 0.0, 1.38)], radius=0.005, mat=M['black'], res=10, bevel_res=2))
    P.append(at(lathe('mh', [(0, 0), (0.012, 0), (0.016, 0.02), (0.014, 0.05), (0, 0.055)], segs=16, mat=M['black']), (0.14, 0.0, 1.38), RX(-70)))
    P += [at(p, (0, 0, 0)) for p in seal(M, 0.17, (0, -0.193, 0.68))]
    return P, 'briefing lectern', {'origin': (0, 0, 0)}


def b_cooler():
    M, P = Lz(), []
    P.append(softbox('b', (0.32, 0.32, 0.98), radius=0.03, step=0.05, mat=M['white'], loc=(0, 0, 0.5)))
    P.append(box(M, 'black', (0.22, 0.02, 0.2), (0, -0.158, 0.78), 0.008))
    P.append(box(M, 'steel', (0.2, 0.08, 0.012), (0, -0.17, 0.68), 0.004))
    for s, m in ((-1, 'blue'), (1, 'red')):
        P.append(at(softbox('tp', (0.03, 0.05, 0.05), radius=0.008, step=0.015, mat=M[m]), (s * 0.05, -0.18, 0.84)))
    P.append(turned(M, 'glass', [(0.0, 0.99), (0.05, 0.99), (0.06, 1.03), (0.13, 1.08), (0.138, 1.12), (0.132, 1.16), (0.138, 1.2), (0.132, 1.24), (0.138, 1.28), (0.136, 1.4), (0.11, 1.44), (0, 1.445)], segs=36))
    P.append(turned(M, 'white', [(0, 0.98), (0.09, 0.98), (0.085, 1.0), (0, 1.0)], segs=30))
    return P, 'water cooler', {'origin': (0, 0, 0)}


def b_printer():
    M, P = Lz(), []
    P.append(softbox('b', (0.6, 0.6, 0.52), radius=0.03, step=0.05, mat=M['white'], loc=(0, 0.02, 0.62)))
    for k in range(3):
        P.append(softbox('t', (0.56, 0.05, 0.105), radius=0.01, step=0.04, mat=M['white'], loc=(0, -0.28, 0.42 - k * 0.115 + 0.02)))
        P.append(box(M, 'black', (0.2, 0.012, 0.022), (0, -0.305, 0.46 - k * 0.115), 0.004))
    P.append(softbox('lid', (0.6, 0.52, 0.08), radius=0.02, step=0.05, mat=M['grey'], loc=(0, 0.05, 0.98)))
    P.append(box(M, 'black', (0.5, 0.3, 0.05), (0, -0.1, 0.85), 0.006))
    P.append(box(M, 'white', (0.58, 0.2, 0.12), (0, 0.2, 0.91), 0.012))
    P.append(box(M, 'white', (0.1, 0.46, 0.12), (-0.24, 0.05, 0.91), 0.012))
    P += [sheet(M, 'paper', 0.297, 0.21, (0.01 * k, -0.16, 0.878 + k * 0.002), 3 * k) for k in range(4)]
    P.append(at(softbox('pn', (0.24, 0.12, 0.02), radius=0.006, step=0.03, mat=M['black']), (0.16, -0.27, 1.02), RX(25)))
    P.append(at(box(M, 'screen', (0.12, 0.075, 0.002), (0, 0, 0), 0.0005, 1), (0.13, -0.273, 1.032), RX(25)))
    P.append(box(M, 'black', (0.56, 0.54, 0.06), (0, 0.02, 0.03), 0.005))
    P.append(softbox('bs', (0.58, 0.58, 0.32), radius=0.02, step=0.05, mat=M['grey'], loc=(0, 0.02, 0.21)))
    return P, 'office printer', {'origin': (0, 0, 0)}


def b_vend():
    """A lit snack machine: glass front, five shelves of coiled rows, keypad and tray."""
    M, P = Lz(), []
    P.append(C.rbox('c', (0.98, 0.8, 1.86), (0, 0.03, 0.96), M['navy'], bev=0.018, segs=3))
    P.append(box(M, 'black', (0.7, 0.05, 1.4), (-0.1, -0.355, 1.08), 0.004))
    r = random.Random(6)
    for s in range(5):
        z = 0.5 + s * 0.27
        P.append(box(M, 'white', (0.66, 0.04, 0.02), (-0.1, -0.365, z - 0.02), 0.003, 1))
        for k in range(6):
            m = r.choice(['red', 'yellow', 'blue', 'manila', 'white', 'led', 'amber'])
            P.append(softbox('sn', (0.082, 0.03, 0.14 + 0.03 * (s % 2)), radius=0.011, step=0.02, mat=M['red' if m in ('led', 'amber') else m], loc=(-0.375 + k * 0.11, -0.385, z + 0.075)))
            P.append(box(M, 'paper', (0.05, 0.002, 0.03), (-0.375 + k * 0.11, -0.4005, z + 0.09), 0.0005, 1))
    P.append(box(M, 'lit', (0.66, 0.01, 0.03), (-0.1, -0.386, 1.765), 0.002, 1))
    P.append(box(M, 'glass', (0.7, 0.012, 1.4), (-0.1, -0.415, 1.08), 0.002, 1))
    for s in (-1, 1):
        P.append(box(M, 'steel', (0.022, 0.03, 1.44), (-0.1 + s * 0.36, -0.405, 1.08), 0.005))
        P.append(box(M, 'steel', (0.74, 0.03, 0.022), (-0.1, -0.405, 1.08 + s * 0.71), 0.005))
    P.append(softbox('kp', (0.16, 0.03, 0.5), radius=0.01, step=0.04, mat=M['black'], loc=(0.375, -0.375, 1.25)))
    P.append(box(M, 'screen', (0.12, 0.003, 0.05), (0.375, -0.392, 1.43), 0.0005, 1))
    for k in range(12):
        P.append(C.rbox('k', (0.028, 0.006, 0.022), (0.34 + (k % 3) * 0.036, -0.393, 1.35 - (k // 3) * 0.032), M['steel'], bev=0.003, segs=1))
    P.append(box(M, 'steel', (0.05, 0.008, 0.012), (0.375, -0.393, 1.16), 0.002, 1))
    P.append(box(M, 'black', (0.6, 0.02, 0.16), (-0.1, -0.375, 0.22), 0.008))
    return P, 'snack machine', {'origin': (0, 0, 0)}


def b_shelf():
    """A bay of evidence shelving: slotted uprights, five steel shelves, tagged boxes and bags."""
    M, P = Lz(), []
    W, D = 2.1, 0.5
    for sx in (-1, 1):
        for sy in (-1, 1):
            P.append(box(M, 'grey', (0.045, 0.003, 2.3), (sx * (W / 2 - 0.022), sy * D / 2, 1.15), 0.001, 1))
            P.append(box(M, 'grey', (0.003, 0.045, 2.3), (sx * W / 2, sy * (D / 2 - 0.022), 1.15), 0.001, 1))
            for k in range(18):
                P.append(C.rbox('sl', (0.012, 0.0045, 0.026), (sx * (W / 2 - 0.022), sy * D / 2, 0.15 + k * 0.122), M['black'], bev=0.0005, segs=1))
        P.append(at(box(M, 'grey', (0.003, 0.02, 0.62), (0, 0, 0), 0.001, 1), (sx * W / 2, 0, 1.9), RX(38)))
    r = random.Random(21)
    for s in range(5):
        z = 0.1 + s * 0.46
        P.append(box(M, 'grey', (W - 0.01, D - 0.01, 0.004), (0, 0, z + 0.03), 0.001, 1))
        for sy in (-1, 1):
            P.append(box(M, 'grey', (W - 0.01, 0.004, 0.04), (0, sy * (D / 2 - 0.004), z + 0.012), 0.001, 1))
        x = -W / 2 + 0.07
        while x < W / 2 - 0.3:
            w = r.choice([0.3, 0.32, 0.38])
            if x + w > W / 2 - 0.04:
                break
            if r.random() < 0.16:
                P.append(at(softbox('bag', (w * 0.8, 0.2, 0.2), radius=0.06, step=0.04, mat=M['manila']), (x + w / 2, 0, z + 0.13)))
            else:
                h = r.choice([0.2, 0.26, 0.3])
                y = r.uniform(-0.03, 0.03)
                P.append(C.rbox('bx', (w, 0.4, h), (x + w / 2, y, z + 0.034 + h / 2), M['card'], bev=0.003, segs=1))
                P.append(C.rbox('ld', (w + 0.012, 0.412, 0.045), (x + w / 2, y, z + 0.034 + h - 0.012), M['card'], bev=0.003, segs=1))
                P.append(box(M, 'white', (0.15, 0.002, 0.08), (x + w / 2, y - 0.2015, z + 0.034 + h * 0.42), 0.0004, 1))
                P += lines(M, x + w / 2, z + 0.056 + h * 0.42, y - 0.203, 0.12, 4, seed=r.randint(0, 999))
                P.append(box(M, 'red', (w * 0.99, 0.002, 0.018), (x + w / 2, y - 0.2075, z + 0.034 + h - 0.014), 0.0004, 1) if r.random() < .5 else box(M, 'black', (0.07, 0.002, 0.022), (x + w / 2, y - 0.2075, z + 0.034 + h - 0.012), 0.0004, 1))
            x += w + r.uniform(0.02, 0.09)
    return P, 'evidence shelving', {'origin': (0, 0, 0)}


def b_lock():
    """Three full-height lockers: louvred doors, recessed latches, number plates, sloping tops."""
    M, P = Lz(), []
    P.append(C.rbox('c', (0.915, 0.5, 1.8), (0, 0.01, 1.0), M['navy'], bev=0.004, segs=2, uv=0.8))
    P.append(box(M, 'black', (0.9, 0.46, 0.1), (0, 0.02, 0.05), 0.003))
    sl = [[(-0.4575, -0.24, 1.9), (0.4575, -0.24, 1.9), (0.4575, 0.26, 1.9), (-0.4575, 0.26, 1.9)], [(-0.4575, -0.24, 1.905), (0.4575, -0.24, 1.905), (0.4575, 0.26, 2.06), (-0.4575, 0.26, 2.06)]]
    P.append(loft('sl', sl, M['navy'], cap_start=True, cap_end=True, smooth=False))
    for k in (-1, 0, 1):
        x = k * 0.302
        P.append(C.rbox('d', (0.288, 0.018, 1.76), (x, -0.249, 1.0), M['navy'], bev=0.004, segs=2, uv=0.8))
        for z0 in (0.24, 1.6):
            for j in range(6):
                P.append(at(box(M, 'navy', (0.16, 0.012, 0.012), (0, 0, 0), 0.003, 1), (x, -0.261, z0 + j * 0.03), RX(35)))
        P.append(softbox('lt', (0.05, 0.012, 0.15), radius=0.005, step=0.02, mat=M['steel'], loc=(x + 0.1, -0.261, 1.08)))
        P.append(turned(M, 'steel', [(0, 0), (0.019, 0), (0.019, 0.016), (0.014, 0.02), (0, 0.02)], (x + 0.1, -0.266, 1.0), RX(90), 20))
        P.append(box(M, 'steel', (0.06, 0.003, 0.03), (x, -0.2595, 1.53), 0.001, 1))
        P.append(letters(str(24 + k), 0.02, M['black'], (x, -0.2615, 1.53), depth=0.0004, bevel=0.0001))
    return P, 'three lockers', {'origin': (0, 0, 0)}


def b_lbench():
    M, P = Lz(), []
    for y in (-0.1, 0.0, 0.1):
        P.append(softbox('sl', (2.0, 0.088, 0.034), radius=0.01, step=0.05, mat=M['oak'], loc=(0, y, 0.443)))
    for x in (-0.75, 0.75):
        P.append(turned(M, 'steel', [(0, 0), (0.1, 0), (0.1, 0.008), (0.03, 0.016), (0.024, 0.03), (0.024, 0.41), (0.05, 0.424), (0, 0.426)], (x, 0, 0), segs=28))
        P.append(box(M, 'steel', (0.05, 0.27, 0.01), (x, 0, 0.424), 0.003))
    return P, 'locker-room bench', {'origin': (0, 0, 0)}


def b_guns():
    """The armoury's locked rack: a steel cabinet with a mesh door, long guns upright in padded rests, ammunition drawers under."""
    M, P = Lz(), []
    P.append(C.rbox('bk', (1.6, 0.03, 2.05), (0, 0.21, 1.03), M['grey'], bev=0.003, segs=1))
    for s in (-1, 1):
        P.append(C.rbox('sd', (0.03, 0.44, 2.05), (s * 0.785, 0, 1.03), M['grey'], bev=0.003, segs=1))
    for z in (0.02, 0.5, 2.04):
        P.append(C.rbox('sh', (1.6, 0.44, 0.03), (0, 0, z), M['grey'], bev=0.003, segs=1))
    for k in range(3):
        P.append(C.rbox('dr', (0.5, 0.02, 0.42), (-0.517 + k * 0.517, -0.21, 0.26), M['grey'], bev=0.004, segs=2))
        P.append(softbox('pl', (0.16, 0.022, 0.018), radius=0.006, step=0.02, mat=M['steel'], loc=(-0.517 + k * 0.517, -0.228, 0.38)))
    for z in (0.62, 1.42):
        P.append(softbox('rs', (1.5, 0.08, 0.05), radius=0.018, step=0.05, mat=M['rubber'], loc=(0, 0.12, z)))
    for k in range(7):
        x = -0.63 + k * 0.21
        P.append(turned(M, 'black', [(0, 1.02), (0.0125, 1.02), (0.0115, 1.82), (0.008, 1.82), (0.008, 1.8), (0, 1.8)], (x, 0.06, 0), segs=16))
        P.append(turned(M, 'black', [(0, 1.05), (0.011, 1.05), (0.011, 1.66), (0, 1.67)], (x, 0.03, 0), segs=14))
        P.append(softbox('rc', (0.036, 0.075, 0.24), radius=0.01, step=0.02, mat=M['black'], loc=(x, 0.055, 0.98)))
        P.append(softbox('fe', (0.042, 0.05, 0.17), radius=0.016, step=0.02, mat=M['rubber'], loc=(x, 0.03, 1.32)))
        stock = [[(x + a * 0.018, 0.055 + b * 0.028 + 0.0, 0.88) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(x + a * 0.018, 0.075 + b * 0.055, 0.7) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(x + a * 0.02, 0.085 + b * 0.065, 0.535) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]]
        q = loft('stk', stock, M['rubber'], cap_start=True, cap_end=True, smooth=False)
        C.bevel(q, 0.008, 2)
        P.append(q)
        P.append(tube('tg', [(x, 0.018, 0.93), (x, -0.012, 0.92), (x, -0.012, 0.88), (x, 0.02, 0.87)], radius=0.003, mat=M['black'], res=5, bevel_res=2))
    for s in (-1, 1):                 # the mesh doors
        cx = s * 0.39
        for e in (-1, 1):
            P.append(box(M, 'grey', (0.035, 0.025, 1.5), (cx + e * 0.365, -0.21, 1.27), 0.005))
            P.append(box(M, 'grey', (0.76, 0.025, 0.035), (cx, -0.21, 1.27 + e * 0.735), 0.005))
        for k in range(14):
            P.append(pipe(M, 'steel', [(cx - 0.35 + k * 0.0538, -0.21, 0.55), (cx - 0.35 + k * 0.0538, -0.21, 1.99)], 0.002))
        for k in range(27):
            P.append(pipe(M, 'steel', [(cx - 0.35, -0.213, 0.56 + k * 0.0545), (cx + 0.35, -0.213, 0.56 + k * 0.0545)], 0.002))
    P.append(softbox('kp', (0.09, 0.035, 0.15), radius=0.01, step=0.02, mat=M['black'], loc=(0.03, -0.235, 1.2)))
    P.append(turned(M, 'red', [(0, 0), (0.006, 0), (0, 0.003)], (0.03, -0.253, 1.25), RX(90), 10))
    return P, 'locked armoury rack', {'origin': (0, 0, 0)}


def b_lab():
    """A crime-lab bench: epoxy top, cupboards, a sink tap, glassware, an evidence light and a rack of tubes."""
    M, P = Lz(), []
    P.append(softbox('t', (2.4, 0.86, 0.035), radius=0.008, step=0.08, mat=M['resin'], loc=(0, 0, 0.9)))
    P.append(C.rbox('c', (2.32, 0.74, 0.77), (0, 0, 0.495), M['white'], bev=0.005, segs=2))
    P.append(box(M, 'black', (2.24, 0.66, 0.11), (0, 0, 0.055), 0.004))
    for sy in (-1, 1):
        for k in range(4):
            x = -0.87 + k * 0.58
            P.append(C.rbox('d', (0.565, 0.018, 0.55), (x, sy * 0.375, 0.4), M['white'], bev=0.004, segs=2))
            P.append(C.rbox('d2', (0.565, 0.018, 0.17), (x, sy * 0.375, 0.775), M['white'], bev=0.004, segs=2))
            P.append(softbox('p', (0.18, 0.02, 0.014), radius=0.005, step=0.02, mat=M['steel'], loc=(x, sy * 0.392, 0.8)))
            P.append(softbox('p', (0.014, 0.02, 0.18), radius=0.005, step=0.02, mat=M['steel'], loc=(x + 0.23, sy * 0.392, 0.52)))
    r = random.Random(2)
    for k in range(5):                # flasks and beakers
        x, y = 0.72 + (k % 3) * 0.14, 0.12 + (k // 3) * 0.15
        if k % 2:
            pr = [(0, 0), (0.045, 0), (0.05, 0.006), (0.02, 0.09), (0.016, 0.13), (0.02, 0.135), (0.018, 0.135), (0.014, 0.13), (0.018, 0.09), (0.046, 0.008), (0, 0.004)]
        else:
            pr = [(0, 0), (0.036, 0), (0.038, 0.004), (0.038, 0.1), (0.041, 0.104), (0.036, 0.1), (0.036, 0.006), (0, 0.004)]
        P.append(turned(M, 'glass', pr, (x, y, 0.918), segs=28))
        P.append(turned(M, r.choice(['blue', 'amber', 'red']), [(0, 0.005), (0.033, 0.006), (0.032 if k % 2 == 0 else 0.026, 0.05), (0, 0.05)], (x, y, 0.918), segs=24))
    P.append(box(M, 'white', (0.3, 0.09, 0.006), (0.86, -0.24, 0.98), 0.002, 1))
    for s in (-1, 1):
        P.append(box(M, 'white', (0.006, 0.09, 0.08), (0.86 + s * 0.15, -0.24, 0.956), 0.002, 1))
    for k in range(8):
        P.append(turned(M, 'glass', [(0, 0.003), (0.006, 0.0), (0.0075, 0.008), (0.0075, 0.12), (0.0065, 0.12), (0.0065, 0.01), (0, 0.008)], (0.735 + k * 0.036, -0.24, 0.92), segs=12))
        P.append(turned(M, 'red' if k % 3 else 'blue', [(0, 0.118), (0.009, 0.118), (0.008, 0.135), (0, 0.136)], (0.735 + k * 0.036, -0.24, 0.92), segs=12))
    P.append(tube('tap', [(-0.98, 0.2, 0.92), (-0.98, 0.2, 1.2), (-0.98, 0.12, 1.27), (-0.98, 0.03, 1.22), (-0.98, 0.03, 1.17)], radius=0.011, mat=M['steel'], res=10, bevel_res=3))
    P.append(box(M, 'steel', (0.42, 0.34, 0.006), (-0.98, 0.04, 0.92), 0.002, 1))
    P.append(box(M, 'black', (0.36, 0.28, 0.004), (-0.98, 0.04, 0.924), 0.001, 1))
    P.append(tube('arm', [(0.05, 0.3, 0.92), (0.05, 0.32, 1.25), (0.05, 0.2, 1.5), (0.05, 0.0, 1.46)], radius=0.01, mat=M['steel'], res=10, bevel_res=3))
    P.append(at(softbox('hd', (0.34, 0.1, 0.03), radius=0.012, step=0.03, mat=M['white']), (0.05, -0.02, 1.45)))
    P.append(box(M, 'lit', (0.3, 0.07, 0.004), (0.05, -0.02, 1.433), 0.001, 1))
    P.append(sheet(M, 'paper', 0.4, 0.3, (0.05, -0.08, 0.919)))
    P.append(at(softbox('ev', (0.16, 0.22, 0.02), radius=0.008, step=0.02, mat=M['manila']), (0.0, -0.08, 0.931), RZ(12)))
    P += lines(M, 0.7, 0.7, -0.386, 0.01, 1)
    return P, 'crime-lab bench', {'origin': (0, 0, 0)}


B = {'pd_counter': b_counter, 'pd_bench': b_bench, 'pd_notice': b_notice, 'pd_flags': b_flags, 'pd_seal': b_seal, 'pd_files': b_files, 'pd_desk': b_desk, 'pd_chair': b_chair,
     'pd_itable': b_itable, 'pd_console': b_console, 'pd_height': b_height, 'pd_camera': b_camera, 'pd_scan': b_scan, 'pd_property': b_property, 'pd_sally': b_sally, 'pd_bars': b_bars,
     'pd_bunk': b_bunk, 'pd_combi': b_combi, 'pd_case': b_case, 'pd_board': b_board, 'pd_map': b_map, 'pd_lectern': b_lectern, 'pd_cooler': b_cooler, 'pd_printer': b_printer,
     'pd_vend': b_vend, 'pd_shelf': b_shelf, 'pd_lock': b_lock, 'pd_lbench': b_lbench, 'pd_guns': b_guns, 'pd_lab': b_lab}
if __name__ == '__main__':
    import traceback
    for nm in ([a for a in C.args() if a in B] or list(B)):
        try:
            sys.argv = sys.argv[:sys.argv.index('--') + 1] + [nm] if '--' in sys.argv else sys.argv
            C.run({nm: B[nm]})
        except Exception:
            print('FAILED', nm)
            traceback.print_exc()
