"""Empire University from the outside: Collegiate Gothic (after Princeton's Holder and Yale's Harkness), dark red brick with limestone
dressings, slate laid in courses, stone-mullioned windows with leaded glass (src/universityPlan.js the site, src/university*.js the insides).
    .tools/blender.sh -b -t 2 --python tools/city/university.py -- uni_founders uni_library uni_science uni_hall uni_gate uni_sphere uni_board
Fronts face -Y (the game's +Z), origin = the middle of the building on the ground. Windows are cut where the rooms have them (FW, LW, SW, HW).
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import civic as V                                    # first: it swaps in the quick `at` everything below uses
import latveria as L
from civic import F, C, ST, bake, flat, glow, letters, pipe, turned, RX, RY, RZ, TAU, Matrix, Vector, bed_of
at, mesh, archivolt, wallx, roof_side, pinnacle = V.at, L.mesh, L.archivolt, L.wall, L.roof_side, L.pinnacle
SERIF = L.SERIF

F.Lazy.MAKE.update({
    'ub': lambda: C.pbr('uni_brick', asset='Bricks101', tint=(0.35, 0.155, 0.11), mix=0.58, rough=0.88, normal=1.1),
    'dressed': lambda: C.pbr('uni_limestone', asset='Travertine009', tint=(0.70, 0.64, 0.53), mix=0.72, rough=0.8, normal=0.8),
    'ashlar': lambda: C.pbr('uni_ashlar', asset='Travertine009', tint=(0.60, 0.545, 0.45), mix=0.72, rough=0.85, normal=0.9),
    'slate': lambda: C.pbr('uni_slate', asset='RoofingTiles003', tint=(0.27, 0.285, 0.315), mix=0.8, rough=0.6, normal=1.1),
    'leadc': lambda: flat('uni_lead', (0.05, 0.05, 0.055), 0.5, metal=0.6),
    'pane_lit': lambda: glow('uni_window_lit', (0.045, 0.047, 0.05), (1.0, 0.58, 0.2), 0.34),
    'pane_dim': lambda: glow('uni_pane_dim', (0.035, 0.045, 0.055), (0.5, 0.62, 0.8), 0.03),
    'odoor': lambda: C.pbr('uni_oak_door', asset='Wood049', tint=(0.20, 0.105, 0.05), mix=0.75, rough=0.5, normal=0.9),
    'copperg': lambda: C.pbr('uni_copper', asset='Metal032', tint=(0.20, 0.36, 0.29), mix=0.9, rough=0.6, metal=0.3, normal=0.6),
    'dial': lambda: glow('warm_dial', (0.93, 0.89, 0.78), (1.0, 0.88, 0.62), 0.5),
    'crimson': lambda: flat('uni_crimson', (0.30, 0.015, 0.03), 0.6),
    'greenglass': lambda: flat('uni_glasshouse', (0.55, 0.75, 0.68), 0.05, alpha=0.3, ior=1.5),
    'inlay': lambda: flat('uni_navy', (0.02, 0.035, 0.12), 0.5),
})
R = random.Random(11)


def bx(M, m, size, loc, bev=0.015, uv=0.9):
    """a block as its own object, so a whole face can be turned with `turn`"""
    return C.rbox('b', size, loc, M[m], bev=bev, segs=1, uv=uv)


def turn(P, loc, rz=0):
    return [at(o, loc, RZ(rz)) for o in P if o is not None]


def lights(M, x0, x1, z0, z1, n, rows=1, lit=True, y=0.0, t=0.34, hood=True, arch=True):
    """a stone-mullioned window: quoined jambs, n lights in `rows` tiers with little pointed heads, leaded panes, a drip mould over it"""
    w, h, cx = x1 - x0, z1 - z0, (x0 + x1) / 2
    P, yg = [], y + t - 0.1
    P.append(mesh(M, 'pane_lit' if lit else 'pane_dim', [[(x0, yg + 0.03, z0), (x1, yg + 0.03, z0), (x1, yg + 0.03, z1), (x0, yg + 0.03, z1)]], 1.0, 'glass'))
    k = int(h / 0.3)
    for i in range(k):                                # jamb stones, long and short, bonded into the brick
        for s in (-1, 1):
            q = 0.34 if i % 2 else 0.2
            P.append(bx(M, 'dressed', (q, t, h / k - 0.012), (cx + s * (w / 2 + q / 2 - 0.05), y + t / 2 - 0.025, z0 + (i + 0.5) * h / k), 0.012))
    P.append(bx(M, 'dressed', (w + 0.6, t + 0.1, 0.14), (cx, y + t / 2 - 0.08, z0 - 0.06), 0.03))
    P.append(bx(M, 'dressed', (w + 0.5, t, 0.2), (cx, y + t / 2 - 0.025, z1 + 0.09), 0.02))
    m, th = 0.11, h / rows
    lw = (w - m * (n - 1)) / n
    for i in range(1, n):
        P.append(C.loft('mul', [[(x0 + i * (lw + m) - m / 2 + a, yg + b, z) for a, b in ((-0.055, 0.02), (-0.055, -0.05), (-0.02, -0.13), (0.02, -0.13), (0.055, -0.05), (0.055, 0.02))] for z in (z0, z1)], M['dressed'], closed=True, smooth=False, uv=0.9))
    for r in range(1, rows):
        P.append(bx(M, 'dressed', (w, 0.15, 0.11), (cx, yg - 0.045, z0 + r * th), 0.02))
    Q, LQ = [], []
    for r in range(rows):
        za, zb = z0 + r * th + (0.055 if r else 0), z0 + (r + 1) * th - (0.055 if r < rows - 1 else 0)
        for i in range(n):
            a = x0 + i * (lw + m)
            if arch:                                  # the pointed head: stone filling the corners of the light
                hh, N = lw * 0.62, 7
                sp = zb - hh
                f = lambda s: sp + hh * (1 - abs(s) ** 1.7)
                for j in range(2 * N):
                    s0, s1 = -1 + j / N, -1 + (j + 1) / N
                    p, q = a + (s0 + 1) * lw / 2, a + (s1 + 1) * lw / 2
                    Q.append([(p, yg - 0.05, f(s0)), (q, yg - 0.05, f(s1)), (q, yg - 0.05, zb), (p, yg - 0.05, zb)])
                    Q.append([(p, yg - 0.05, f(s0)), (p, yg + 0.03, f(s0)), (q, yg + 0.03, f(s1)), (q, yg - 0.05, f(s1))])
            nx, nz = max(2, round(lw / 0.2)), max(2, round((zb - za) / 0.27))
            for j in range(1, nx):
                u = a + j * lw / nx
                LQ.append([(u - 0.007, yg + 0.015, za), (u + 0.007, yg + 0.015, za), (u + 0.007, yg + 0.015, zb), (u - 0.007, yg + 0.015, zb)])
            for j in range(1, nz):
                z = za + j * (zb - za) / nz
                LQ.append([(a, yg + 0.015, z - 0.007), (a + lw, yg + 0.015, z - 0.007), (a + lw, yg + 0.015, z + 0.007), (a, yg + 0.015, z + 0.007)])
    if Q:
        P.append(mesh(M, 'dressed', Q, 0.9, 'heads'))
    P.append(mesh(M, 'leadc', LQ, 1.0, 'leads'))
    if hood:                                          # the drip mould: along the top, down each side, turned out at the ends
        P.append(bx(M, 'dressed', (w + 0.86, 0.16, 0.1), (cx, y - 0.05, z1 + 0.26), 0.03))
        for s in (-1, 1):
            P.append(bx(M, 'dressed', (0.1, 0.13, 0.42), (cx + s * (w / 2 + 0.38), y - 0.04, z1 + 0.08), 0.025))
            P.append(bx(M, 'dressed', (0.2, 0.15, 0.09), (cx + s * (w / 2 + 0.43), y - 0.05, z1 - 0.14), 0.025))
    return P


def quoins(M, x, z0, z1, y=0.0, s=1):
    """corner stones, long and short"""
    P, n = [], round((z1 - z0) / 0.36)
    for i in range(n):
        q = 0.62 if i % 2 else 0.38
        P.append(bx(M, 'dressed', (q, 0.12, (z1 - z0) / n - 0.012), (x + s * q / 2 - s * 0.03, y + 0.03, z0 + (i + 0.5) * (z1 - z0) / n), 0.014))
    return P


def buttress(M, x, z1, y=0.0, w=0.62, d=0.85):
    """a stepped buttress: brick with sloped stone weatherings"""
    P, a = [], 0.0
    for za, dd in ((z1 * 0.45, d), (z1 * 0.78, d * 0.66), (z1, d * 0.36)):
        P.append(bx(M, 'ub', (w, dd, za - a), (x, y - dd / 2 + 0.02, (a + za) / 2), 0.0, 1.6))
        P.append(C.loft('wx', [[(x + sx, y - dd - 0.05, za - 0.02), (x + sx, y - dd - 0.05, za + 0.07), (x + sx, y - dd * 0.45, za + 0.42), (x + sx, y + 0.02, za + 0.42), (x + sx, y + 0.02, za - 0.02)] for sx in (-w / 2 - 0.05, w / 2 + 0.05)], M['dressed'], closed=True, smooth=False, uv=0.9, cap_start=True, cap_end=True))
        a = za
    P.append(bx(M, 'ashlar', (w + 0.1, d + 0.08, 0.7), (x, y - d / 2 + 0.02, 0.35), 0.03))
    return P


def face(M, W, z1, wins, seed, ops=(), plinth=0.75, strings=(), quo=(1, 1), t=0.34, gable=None, m='ub'):
    """one whole face, x from -W/2 to W/2 on the plane y=0: ashlar plinth, brick with every window cut, string courses, quoins.
    wins = (centre, width, sill, head, lights, tiers); gable = height of a gable on top"""
    r, P = random.Random(seed), []
    cut = [(c - w / 2, c + w / 2, a, b) for c, w, a, b, *_ in wins] + list(ops)
    P.append(wallx(M, m, -W / 2, W / 2, 0, z1, cut, 0.0, t, 1.6))
    segs, x = [], -W / 2                               # the plinth stops at doorways and at windows that reach down to it
    for o in sorted(o for o in cut if o[2] < plinth):
        segs.append((x, o[0] - 0.22)); x = o[1] + 0.22
    segs.append((x, W / 2))
    for a, b in segs:
        if b - a > 0.1:
            n = max(1, round((b - a) / 1.15))
            for k in range(n):
                for j in range(2):
                    P.append(bx(M, 'ashlar', ((b - a) / n - 0.012, 0.16, plinth / 2 - 0.012), (a + (k + 0.5) * (b - a) / n, -0.03, (j + 0.5) * plinth / 2), 0.02))
            P.append(C.loft('pc', [[(q, 0.02, plinth), (q, -0.12, plinth), (q, -0.12, plinth + 0.04), (q, 0.02, plinth + 0.16)] for q in (a, b)], M['dressed'], closed=True, smooth=False, uv=0.9, cap_start=True, cap_end=True))
    for z in strings:
        P.append(C.loft('st', [[(q, 0.02, z - 0.1), (q, -0.07, z - 0.06), (q, -0.12, z), (q, -0.12, z + 0.05), (q, 0.02, z + 0.13)] for q in (-W / 2 - 0.02, W / 2 + 0.02)], M['dressed'], closed=True, smooth=False, uv=0.9, cap_start=True, cap_end=True))
    for s, on in ((-1, quo[0]), (1, quo[1])):
        if on:
            P += quoins(M, s * W / 2, plinth + 0.16, z1, 0.0, -s)
    for c, w, a, b, n, tiers in wins:
        P += lights(M, c - w / 2, c + w / 2, a, b, n, tiers, r.random() < 0.62, t=t)
    if gable:                                          # stepped-up coping, kneelers at the foot, a finial, a vent slit
        P.append(L.gable_wall(M, m, -W / 2, W / 2, z1, z1 + gable, 0.0))
        for s in (-1, 1):
            a, b = Vector((s * (W / 2 + 0.16), 0.02, z1 + 0.02)), Vector((0, 0.02, z1 + gable + 0.22))
            n = round((b - a).length / 0.75)
            rot = RY(-math.degrees(math.atan2(b.z - a.z, b.x - a.x)))
            for k in range(n):
                P.append(at(C.rbox('cp', ((b - a).length / n - 0.012, 0.46, 0.15), (0, 0, 0), M['dressed'], bev=0.025, segs=1, uv=0.9), a.lerp(b, (k + 0.5) / n), rot))
            P.append(bx(M, 'dressed', (0.6, 0.5, 0.5), (s * (W / 2 - 0.1), 0.04, z1 - 0.12), 0.05))
        P.append(L.finial(M, (0, 0.02, z1 + gable + 0.2), 1.0))
    return P


def cornice(M, x0, x1, y, z, ry=0):
    """stone eaves on small corbels, a lead gutter, at the head of a wall facing -Y"""
    P, n = [], max(2, round((x1 - x0) / 0.62))
    for k in range(n + 1):
        P.append(bx(M, 'dressed', (0.17, 0.2, 0.2), (x0 + 0.12 + k * (x1 - x0 - 0.24) / n, y - 0.08, z - 0.24), 0.03))
    P.append(C.loft('cor', [[(q, y + 0.05, z - 0.14), (q, y - 0.16, z - 0.13), (q, y - 0.24, z - 0.04), (q, y - 0.3, z), (q, y - 0.3, z + 0.1), (q, y + 0.05, z + 0.1)] for q in (x0, x1)], M['dressed'], closed=True, smooth=False, uv=0.9, cap_start=True, cap_end=True))
    P.append(C.loft('gut', [[(q, y - 0.1, z + 0.1), (q, y - 0.36, z + 0.1), (q, y - 0.4, z + 0.24), (q, y - 0.36, z + 0.24), (q, y - 0.32, z + 0.14), (q, y - 0.1, z + 0.14)] for q in (x0, x1)], M['copperg'], closed=True, smooth=False, cap_start=True, cap_end=True))
    return P


def roof_x(M, x0, x1, y0, y1, ze, zr, step=0.36):
    """slates laid in courses either side of a ridge that runs along x"""
    yc = (y0 + y1) / 2
    P = [roof_side(M, 'slate', (x0, y0 - 0.32, ze + 0.12), (x1, y0 - 0.32, ze + 0.12), (x1, yc, zr), (x0, yc, zr), step),
         roof_side(M, 'slate', (x1, y1 + 0.32, ze + 0.12), (x0, y1 + 0.32, ze + 0.12), (x0, yc, zr), (x1, yc, zr), step)]
    P.append(pipe(M, 'copperg', [(x0, yc, zr + 0.04), (x1, yc, zr + 0.04)], 0.1))
    return P


def roof_y(M, x0, x1, y0, yend, ze, zr, step=0.36):
    """a cross gable's roof: ridge along y from its gable (y0) until it dies into the main roof at yend(z)"""
    c = (x0 + x1) / 2
    a, b = yend(ze + 0.12), yend(zr)
    P = [roof_side(M, 'slate', (x0 - 0.05, a, ze + 0.12), (x0 - 0.05, y0, ze + 0.12), (c, y0, zr), (c, b, zr), step),
         roof_side(M, 'slate', (x1 + 0.05, y0, ze + 0.12), (x1 + 0.05, a, ze + 0.12), (c, b, zr), (c, y0, zr), step)]
    P.append(pipe(M, 'copperg', [(c, y0, zr + 0.04), (c, b, zr + 0.04)], 0.1))
    return P


def dormer(M, x, yf, z, lit, w=1.7, h=1.45, pitch=1.1, run=1.0):
    """a stone dormer with its own slated gable; `run` = the main roof's rise per metre, so the cheeks stop at the slates"""
    P = [wallx(M, 'dressed', x - w / 2, x + w / 2, z, z + h, [(x - w / 2 + 0.24, x + w / 2 - 0.24, z + 0.3, z + h - 0.12)], yf, 0.2, 0.9)]
    P += lights(M, x - w / 2 + 0.24, x + w / 2 - 0.24, z + 0.3, z + h - 0.12, 2, 1, lit, yf, 0.26, hood=False)
    g = w / 2 * pitch
    d0, d1 = h / run, (h + g) / run
    for s in (-1, 1):
        q = [(x + s * w / 2, yf, z), (x + s * w / 2, yf, z + h), (x + s * w / 2, yf + d0, z + h)]
        P.append(mesh(M, 'copperg', [q if s < 0 else q[::-1]], 1, 'cheek'))
    P.append(L.gable_wall(M, 'dressed', x - w / 2, x + w / 2, z + h, z + h + g, yf, uv=0.9))
    o = 0.14
    P.append(roof_side(M, 'slate', (x - w / 2 - o, yf + d0, z + h - o * pitch), (x - w / 2 - o, yf - o, z + h - o * pitch), (x, yf - o, z + h + g), (x, yf + d1, z + h + g), 0.3, 0.03))
    P.append(roof_side(M, 'slate', (x + w / 2 + o, yf - o, z + h - o * pitch), (x + w / 2 + o, yf + d0, z + h - o * pitch), (x, yf + d1, z + h + g), (x, yf - o, z + h + g), 0.3, 0.03))
    P.append(L.finial(M, (x, yf - 0.06, z + h + g), 0.42))
    return P


def stack(M, x, y, z0, z1, n=3):
    """a clustered chimney: a brick base, n eight-sided shafts with moulded caps"""
    w = n * 0.72 + 0.2
    P = [bx(M, 'ub', (w, 1.0, z1 - z0 - 2.2), (x, y, (z0 + z1 - 2.2) / 2), 0.0, 1.6), bx(M, 'dressed', (w + 0.2, 1.2, 0.2), (x, y, z1 - 2.15), 0.04)]
    for k in range(n):
        c = x - (n - 1) * 0.36 + k * 0.72
        P.append(at(C.lathe('sh', [(0.36, 0), (0.36, 0.2), (0.28, 0.28), (0.28, 1.75), (0.34, 1.85), (0.34, 1.95), (0.4, 2.03), (0.4, 2.15), (0.24, 2.15), (0.22, 1.9), (0, 1.9)], segs=8, mat=M['ub'], smooth=False), (c, y, z1 - 2.06), RZ(22.5)))
    return P


def battlement(M, x0, x1, y, z, m='dressed', w=0.62, gap=0.5, h=0.72):
    """a crenellated parapet on a wall facing -Y"""
    P = [bx(M, m, (x1 - x0, 0.36, 0.5), ((x0 + x1) / 2, y + 0.18, z + 0.25), 0.02)]
    n = max(1, round((x1 - x0 + gap) / (w + gap)))
    p = (x1 - x0 + gap) / n
    for k in range(n):
        c = x0 + (p - gap) / 2 + k * p
        P.append(bx(M, m, (p - gap, 0.36, h), (c, y + 0.18, z + 0.5 + h / 2), 0.02))
        P.append(bx(M, m, (p - gap + 0.12, 0.48, 0.1), (c, y + 0.18, z + 0.5 + h + 0.04), 0.03))
    return P


def portal(M, c, w, spr, y, d=1.1, orders=4, key=True, dark=True):
    """a deep pointed doorway: nested moulded orders on slim shafts, oak doors with iron straps, a leaded fanlight"""
    P = []
    for k in range(orders):
        q, yy = w + 0.36 * (orders - 1 - k), y + d * k / orders
        P.append(archivolt(M, 'dressed', c, q, spr, 'gothic', yy, 0.2, 0.0, 22, jamb=0.15))
        for s in (-1, 1):
            P.append(turned(M, 'dressed', [(0.13, 0.15), (0.13, 0.3), (0.075, 0.42), (0.065, 0.5), (0.065, spr - 0.24), (0.09, spr - 0.2), (0.07, spr - 0.16), (0.13, spr - 0.02), (0.13, spr + 0.06), (0, spr + 0.06)], (c + s * (q / 2 + 0.02), yy + 0.02, 0), segs=12))
        N = 22                                          # the soffit back to the next order
        k2 = 1.0
        pts = [(c - q / 2, 0.15)] + [(c + (-1 + 2 * i / N) * q / 2 * k2, spr + L.arch_h(-1 + 2 * i / N, q, 'gothic')) for i in range(N + 1)] + [(c + q / 2, 0.15)]
        P.append(mesh(M, 'dressed', [[(a[0], yy, a[1]), (a[0], yy + d / orders + 0.02, a[1]), (b[0], yy + d / orders + 0.02, b[1]), (b[0], yy, b[1])] for a, b in zip(pts, pts[1:])], 0.9, 'soffit'))
    P.append(archivolt(M, 'dressed', c, w + 0.36 * (orders - 1) + 0.36, spr, 'gothic', y, 0.17, 0.12, 22, jamb=spr - 0.3))
    yb, n = y + d, 12
    for s in (-1, 1):                                   # two leaves of upright boards
        for k in range(n // 2):
            x = s * (0.03 + (k + 0.5) * (w / 2 - 0.03) / (n // 2))
            z = spr - 0.05
            P.append(bx(M, 'odoor', ((w / 2 - 0.03) / (n // 2) - 0.008, 0.08, z - 0.16), (c + x, yb, 0.16 + (z - 0.16) / 2), 0.008))
        for z in (0.55, spr * 0.52, spr - 0.35):
            P.append(bx(M, 'leadc', (w / 2 - 0.2, 0.025, 0.07), (c + s * (w / 4 + 0.03), yb - 0.05, z), 0.006))
        P.append(at(C.lathe('rg', [(0.075, -0.013), (0.09, 0), (0.075, 0.013), (0.06, 0), (0.075, -0.013)], segs=20, mat=M['bronze'], cap=False), (c + s * 0.16, yb - 0.09, 1.12), RX(90)))
    P.append(bx(M, 'dressed', (w, 0.16, 0.16), (c, yb, spr + 0.02), 0.02))
    N = 16
    P.append(mesh(M, 'pane_lit', [[(c + (-1 + 2 * i / N) * w / 2, yb + 0.03, spr), (c + (-1 + 2 * (i + 1) / N) * w / 2, yb + 0.03, spr), (c + (-1 + 2 * (i + 1) / N) * w / 2, yb + 0.03, spr + L.arch_h(-1 + 2 * (i + 1) / N, w, 'gothic')), (c + (-1 + 2 * i / N) * w / 2, yb + 0.03, spr + L.arch_h(-1 + 2 * i / N, w, 'gothic'))] for i in range(N)], 1, 'fan'))
    top = spr + L.rise(w, 'gothic')
    for x in (-w / 4, 0, w / 4):
        P.append(bx(M, 'dressed', (0.08, 0.1, L.arch_h(x / (w / 2), w, 'gothic')), (c + x, yb, spr + L.arch_h(x / (w / 2), w, 'gothic') / 2), 0.015))
    return P


def ringed(M, m, x, y, z, r, t, d, rx=90, n=40):
    return at(C.lathe('rn', [(r - t, -d), (r, -d), (r + t * 0.4, 0), (r, d), (r - t, d), (r - t, -d)], segs=n, mat=M[m], cap=False), (x, y, z), RX(rx))


def clock(M, x, y, z, r=1.25):
    """a lit dial in a moulded stone ring: bronze numerals' bars, minute dots, hands at ten past ten"""
    P = [at(C.lathe('cd', [(r, 0.0), (0, 0.0)], segs=48, mat=M['dial']), (x, y - 0.04, z), RX(90)), ringed(M, 'dressed', x, y - 0.02, z, r + 0.2, 0.22, 0.1), ringed(M, 'bronze', x, y - 0.06, z, r * 0.98, 0.05, 0.03), ringed(M, 'bronze', x, y - 0.05, z, r * 0.66, 0.02, 0.012)]
    for k in range(60):
        a = TAU * k / 60
        big = k % 5 == 0
        P.append(at(C.rbox('tk', (0.075 if k % 15 == 0 else 0.05 if big else 0.018, 0.02, r * 0.26 if big else 0.06), (0, 0, r * (0.8 if big else 0.9)), M['bronze'], bev=0.002, segs=1), (x, y - 0.05, z), RY(math.degrees(a))))
    for l, a, w in ((0.55, 305, 0.09), (0.82, 60, 0.06)):
        P.append(at(C.loft('hd', [[(-w / 2, 0, -0.2 * r), (w / 2, 0, -0.2 * r), (w, 0, l * r * 0.6), (0, 0, l * r), (-w, 0, l * r * 0.6)], [(-w / 2, -0.03, -0.2 * r), (w / 2, -0.03, -0.2 * r), (w, -0.03, l * r * 0.6), (0, -0.03, l * r), (-w, -0.03, l * r * 0.6)]], M['bronze'], closed=True, smooth=False, cap_start=True, cap_end=True), (x, y - 0.075, z), RY(a)))
    P.append(at(C.lathe('cb', [(0, 0.06), (0.09, 0.05), (0.1, 0)], segs=16, mat=M['bronze']), (x, y - 0.08, z), RX(90)))
    return P


def shield(M, x, y, z, s=1.0):
    """the university's arms: a stone shield, a crimson field, an open book under a gold crown of three points"""
    out = lambda k, yy: [(x + a * s * k, yy, z + b * s * k) for a, b in ((-0.5, 0.6), (0, 0.55), (0.5, 0.6), (0.5, 0.05), (0.38, -0.35), (0, -0.7), (-0.38, -0.35), (-0.5, 0.05))]
    P = [C.loft('sh', [out(1.14, y + 0.02), out(1.14, y - 0.09), out(1.02, y - 0.13)], M['dressed'], closed=True, smooth=False, cap_end=True, uv=0.9), C.loft('sf', [out(1.0, y - 0.12), out(0.97, y - 0.145)], M['crimson'], closed=True, smooth=False, cap_end=True)]
    for q in (-1, 1):
        P.append(C.loft('bk', [[(x + q * s * (0.02 + 0.32 * t), y - 0.16 - 0.05 * math.sin(t * math.pi) * s, z + s * (v + 0.05 * math.sin(t * math.pi))) for t in (0, 0.25, 0.5, 0.75, 1)] for v in (-0.3, 0.08)], M['white'], closed=False))
    P.append(C.loft('cr', [[(x + s * a, yy, z + s * b) for a, b in ((-0.24, 0.2), (0.24, 0.2), (0.28, 0.46), (0.12, 0.32), (0, 0.5), (-0.12, 0.32), (-0.28, 0.46))] for yy in (y - 0.13, y - 0.17)], M['gold'], closed=True, smooth=False, cap_end=True))
    return P


def steps(M, x0, x1, y, n, h=0.15, d=0.36):
    return [bx(M, 'granite', (x1 - x0 + 2 * d * (n - 1 - k), 0.1 + d * (n - k), h), ((x0 + x1) / 2, y - d * (n - k) / 2 + 0.05, h * (k + 0.5)), 0.02) for k in range(n)]


def lantern(M, x, y, z):
    return L.bracket_lantern(M, x, y, z, 0.6)


def drain(M, x, y, z1):
    P = [pipe(M, 'copperg', [(x, y - 0.12, 0.15), (x, y - 0.12, z1 - 0.5)], 0.055), bx(M, 'copperg', (0.36, 0.26, 0.34), (x, y - 0.14, z1 - 0.42), 0.04)]
    for k in range(int(z1 / 2.2)):
        P.append(bx(M, 'copperg', (0.2, 0.14, 0.06), (x, y - 0.08, 1 + k * 2.2), 0.01))
    return P


# ------------------------------------------------------------------------------------------------ Founders Hall
# (centre, width, sill, head, lights, tiers); south and north by x as the plan has them, west / east by z. Second floor 4.35 up.
FL = 4.35
FS = [(-21, 4.6, 0.9, 3.3, 5, 2), (-13.4, 2.7, 0.9, 3.2, 3, 2), (-9.6, 2.7, 0.9, 3.2, 3, 2), (-6, 1.7, 0.9, 3.2, 2, 2), (6, 1.7, 0.9, 3.2, 2, 2), (9.6, 2.7, 0.9, 3.2, 3, 2), (13.4, 2.7, 0.9, 3.2, 3, 2), (21, 4.6, 0.9, 3.3, 5, 2)]
FN = [(x, 2.7, 0.9, 3.2, 3, 2) for x in (-23, -18.6, -13.4, -9.2, 9.2, 13.4, 18.6, 23)]
FE = [(z, 2.4, 0.9, 3.2, 3, 2) for z in (-5.6, 5.6)]
up = lambda W, d: [(c, w, a + d, b + d, n, t) for c, w, a, b, n, t in W]


def uni_founders():
    """Founders Hall: a long two-storey range with a gabled wing at each end and a clock tower over the pointed door in the middle"""
    ST.by.clear()
    M, P = F.Lazy(), []
    HW_, Y0, Y1, EZ, ZR = 26.0, -10.0, 10.0, 8.9, 18.2
    run = (ZR - EZ - 0.12) / (Y1 + 0.32)
    B = 0.15
    sh = lambda W, d=0: [(c, w, a + B + d, b + B + d, n, t) for c, w, a, b, n, t in W]
    two = lambda W: sh(W) + sh(W, FL)
    st = (B + FL - 0.12,)
    mid = [w for w in two(FS) if abs(w[0]) < 15 and abs(w[0]) > 4]
    P += turn(face(M, 32, EZ, mid, 21, ops=[(-4, 4, -0.01, EZ + 0.01)], strings=st, quo=(0, 0)), (0, Y0, 0))
    for s in (-1, 1):                                   # the wings, 2 m forward of the range
        wing = [(0, w, a, b, n, t) for c, w, a, b, n, t in two(FS) if abs(c) > 20 and c * s > 0]
        P += turn(face(M, 10, EZ, wing, 30 + s, strings=(*st, EZ), gable=7.3), (s * 21, Y0 - 2, 0))
        P += turn(lights(M, -0.8, 0.8, EZ + 1.4, EZ + 3.3, 2, 1, True), (s * 21, Y0 - 2.28, 0))
        P += turn(shield(M, 0, 0, EZ + 4.9, 0.8), (s * 21, Y0 - 2.02, 0))
        for q in (-1, 1):
            P += turn(buttress(M, q * 5.0 - q * 0.31, EZ - 1.2), (s * 21, Y0 - 2, 0))
        P += turn(face(M, 2, EZ, [], 34 + s, strings=st, quo=(0, 0)), (s * 16, Y0 - 1, 0), -90 if s > 0 else 90)
        P += roof_y(M, s * 21 - 5, s * 21 + 5, Y0 - 1.8, lambda z: Y0 - 0.32 + (z - EZ - 0.12) / run, EZ, EZ + 7.1)
        # the end of the range: its own great gable
        P += turn(face(M, 20, EZ, two(FE), 40 + s, strings=(*st, EZ), gable=ZR - EZ - 0.1), (s * HW_, 0, 0), 90 * s)
        P += turn(face(M, 2, EZ, [], 44 + s, strings=st, quo=(0, 0)), (s * HW_, Y0 - 1, 0), 90 * s)
        P += turn(lights(M, -1.5, 1.5, EZ + 1.5, EZ + 4.6, 3, 2, True), (s * (HW_ + 0.28), 0, 0), 90 * s)
        P += stack(M, s * 15.2, 1.6, 14.5, 21.2)
        P += cornice(M, min(s * 4, s * 16), max(s * 4, s * 16), Y0, EZ)
        for x, lit in ((7.6, 1), (11.5, s > 0)):
            P += dormer(M, s * x, Y0 + 0.75, EZ + 0.12 + 1.07 * run, lit, run=run)
        for x in (4.6, 15.6):
            P += drain(M, s * x, Y0, EZ)
    P += turn(face(M, 52, EZ, [(-c, *q) for c, *q in two(FN)], 50, ops=[(-1.1, 1.1, B, B + 2.5)], strings=st), (0, Y1, 0), 180)
    P += turn(cornice(M, -26, 26, 0, EZ), (0, Y1, 0), 180)
    P += turn([bx(M, 'odoor', (1.06, 0.08, 2.4), (q * 0.54, 0.2, B + 1.2), 0.01) for q in (-1, 1)] + [bx(M, 'dressed', (2.9, 0.4, 0.3), (0, 0.05, B + 2.65), 0.04)] + lights(M, -1.6, 1.6, B + 3.4, B + 7.2, 4, 3, True) + steps(M, -1.2, 1.2, 0, 1), (0, Y1 + 0.0, 0), 180)
    for x in (-19, -11, 11, 19):
        P += turn(dormer(M, x, 0.75, EZ + 0.12 + 1.07 * run, x % 2 == 1, run=run), (0, Y1, 0), 180)
    P += roof_x(M, -HW_ + 0.2, HW_ - 0.2, Y0, Y1, EZ, ZR)
    # ---- the tower: 8 m square, standing 4 m out of the front
    TY, TZ = -14.0, 27.5
    big = [(0, 2.6, 5.0, 8.6, 3, 2)]
    P += turn(face(M, 8, TZ, [(0, 3.4, 6.1, 10.6, 4, 2)], 60, ops=[(-1.9, 1.9, -0.01, 2.6, 'gothic')], strings=(5.4, 11.6, 18.4), t=0.5), (0, TY, 0))
    P += turn(portal(M, 0, 2.4, 2.45, 0.0, 1.3), (0, TY, 0))
    P += steps(M, -2.2, 2.2, TY, 1)
    P += [archivolt(M, 'dressed', 0, 3.8, 2.6, 'gothic', TY, 0.2, 0.14, 24, jamb=2.1)]
    P += turn(shield(M, 0, -0.05, 15.0, 1.7), (0, TY, 0))
    P.append(letters('SAPIENTIA ET LABOR', 0.3, M['bronze'], (0, TY - 0.07, 12.35), font=SERIF, depth=0.03, bevel=0.004, spacing=1.1))
    for s in (-1, 1):
        P += turn(face(M, 8, TZ, [(-s * 2.4, 1.3, 12.4, 16.6, 2, 2)], 62 + s, strings=(11.6, 18.4)), (s * 4, TY + 4, 0), 90 * s)
        P += lantern(M, s * 2.75, TY - 0.05, 3.7)
    P += turn(face(M, 8, TZ, [], 66, strings=(18.4,)), (0, TY + 8, 0), 180)
    for rz, (x, y) in ((0, (0, TY)), (90, (4, TY + 4)), (180, (0, TY + 8)), (-90, (-4, TY + 4))):
        Q = clock(M, 0, -0.02, 20.4, 1.2)
        for s in (-1, 1):                                # the belfry: a pair of louvred lancets in each face
            c = s * 1.35
            Q.append(mesh(M, 'black', [[(c - 0.6, -0.012, 22.6), (c + 0.6, -0.012, 22.6), (c + 0.6, -0.012, 25.4), (c, -0.012, 26.35), (c - 0.6, -0.012, 25.4)]], 1, 'bel'))
            Q.append(archivolt(M, 'dressed', c, 1.2, 25.3, 'gothic', -0.0, 0.2, 0.13, 14, jamb=22.6))
            Q.append(bx(M, 'dressed', (1.8, 0.3, 0.16), (c, -0.06, 22.52), 0.03))
            for k in range(10):
                Q.append(at(C.rbox('lv', (1.16, 0.22, 0.03), (0, 0, 0), M['slate'], bev=0.004, segs=1), (c, -0.05, 22.8 + k * 0.27), RX(-32)))
        Q += battlement(M, -3.5, 3.5, -0.12, TZ)
        for k in range(12):
            Q.append(bx(M, 'dressed', (0.26, 0.3, 0.3), (-3.6 + k * 7.2 / 11, -0.08, TZ - 0.2), 0.04))
        Q.append(bx(M, 'dressed', (8.3, 0.5, 0.16), (0, 0.1, TZ + 0.02), 0.03))
        P += turn(Q, (x, y, 0), rz)
        # an eight-sided corner turret with a crocketed spirelet
        tx, ty = (4 if rz in (0, 90) else -4), (TY if rz in (0, -90) else TY + 8)
        P.append(at(C.lathe('tu', [(0.95, 0.0), (0.95, 0.75), (0.82, 0.92), (0.82, 5.3), (0.9, 5.36), (0.9, 5.5), (0.78, 5.62), (0.78, 11.5), (0.86, 11.56), (0.86, 11.7), (0.72, 11.82), (0.72, 18.3), (0.8, 18.36), (0.8, 18.5), (0.68, 18.62), (0.68, TZ + 1.6), (0.86, TZ + 1.75), (0.86, TZ + 1.95), (0.6, TZ + 2.05), (0.05, TZ + 5.0), (0, TZ + 5.0)], segs=8, mat=M['dressed'], smooth=False), (tx, ty, 0), RZ(22.5)))
        for k in range(8):
            a = TAU * k / 8 + TAU / 16
            for t in (0.2, 0.42, 0.64, 0.84):
                r_ = 0.6 * (1 - t) + 0.05
                P.append(L.crocket(M, (tx + r_ * math.cos(a), ty + r_ * math.sin(a), TZ + 2.05 + 2.95 * t), 0.075))
        P.append(L.finial(M, (tx, ty, TZ + 4.9), 1.0))
    P.append(bx(M, 'copperg', (7.4, 7.4, 0.1), (0, TY + 4, TZ + 0.12), 0.0))
    P.append(pipe(M, 'alu', [(0, TY + 4, TZ), (0, TY + 4, TZ + 9.5)], 0.06))
    fl = lambda u, v: (0.07 + u * 2.7, TY + 4 + 0.16 * math.sin(u * 6.5 + v) * (0.25 + u), TZ + 9.3 - v * 1.6 - 0.2 * u * u)
    o = C.loft('flag', [[fl(i / 24, v / 6) for i in range(25)] for v in range(7)], M['crimson'], closed=False)
    C.solidify(o, 0.008, 0)
    P.append(o)
    P = bake(P + ST.build(M))
    return P, 'Empire University: Founders Hall', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.45, -1.0, 0.32), 'zoom': 1.0}


# ------------------------------------------------------------------------------------------------ the library
LS = [(x, 3.0, 1.5, 8.4, 4, 3) for x in (-16.4, -11.2, -6, 6, 11.2, 16.4)]
LN = [(x, 1.8, a, b, 2, 1) for x in (-17.5, -13.3, -9.1, -4.9, 4.9, 9.1, 13.3, 17.5) for a, b in ((0.9, 3.0), (5.2, 7.4))]
LE = [(-5.4, 4.6, 1.5, 8.4, 5, 3), (4.4, 1.8, 0.9, 3.0, 2, 1), (8.2, 1.8, 0.9, 3.0, 2, 1), (4.4, 1.8, 5.2, 7.4, 2, 1), (8.2, 1.8, 5.2, 7.4, 2, 1)]


def uni_library():
    """the library: one tall reading room behind great windows, buttresses between them, a gabled porch, a copper fleche on the ridge"""
    ST.by.clear()
    M, P = F.Lazy(), []
    HW_, Y0, Y1, EZ, ZR, B = 20.0, -11.0, 11.0, 9.8, 18.6, 0.15
    run = (ZR - EZ - 0.12) / (Y1 + 0.32)
    sh = lambda W: [(c, w, a + B, b + B, n, t) for c, w, a, b, n, t in W]
    P += turn(face(M, 40, EZ, sh(LS), 71, ops=[(-1.3, 1.3, -0.01, 3.2)], strings=(9.0,), t=0.5), (0, Y0, 0))
    for x in (-19.45, -13.8, -8.6, -3.55, 3.55, 8.6, 13.8, 19.45):
        P += buttress(M, x, 8.3, Y0, 0.7, 1.25)
        P += pinnacle(M, (x, Y0 - 0.18, 8.7), 3.0, 0.42)
    P += battlement(M, -20, 20, Y0 - 0.1, EZ - 0.05, h=0.55)
    # the porch: a gabled bay with a deep door and the name cut over it
    PY = Y0 - 3.4
    P += turn(face(M, 6.4, 5.4, [], 72, ops=[(-1.7, 1.7, -0.01, 2.3, 'gothic')], strings=(5.4,), gable=3.6, t=0.5), (0, PY, 0))
    P += turn(portal(M, 0, 2.2, 2.2, 0.0, 1.2, 4), (0, PY, 0))
    P += turn(shield(M, 0, -0.03, 7.1, 1.0), (0, PY, 0))
    for s in (-1, 1):
        P += turn(face(M, 3.4, 5.4, [(0, 1.1, 1.4, 3.8, 2, 1)], 73, strings=(5.4,), quo=(0, 0)), (s * 3.2, PY + 1.7, 0), 90 * s)
        P += turn(buttress(M, s * 2.9, 4.4, 0, 0.55, 0.7), (0, PY, 0))
        P += lantern(M, s * 2.35, PY - 0.05, 3.6)
    P += roof_y(M, -3.2, 3.2, PY + 0.2, lambda z: Y0 + 0.1, 5.4, 8.8)
    P += steps(M, -2.0, 2.0, PY, 1)
    P += turn(lights(M, -1.6, 1.6, 0, 0.01, 1, 1, False), (0, 50, -5)) if False else []
    for s in (-1, 1):                                    # the ends: a great window each, on the reading room's half
        P += turn(face(M, 22, EZ, sh([(s * c, *q) for c, *q in LE]), 74 + s, strings=(9.0,), gable=ZR - EZ - 0.1, t=0.5), (s * HW_, 0, 0), 90 * s)
        P += turn(lights(M, -1.5, 1.5, EZ + 1.6, EZ + 4.6, 3, 2, True), (s * (HW_ + 0.28), 0, 0), 90 * s)
        P += pinnacle(M, (s * (HW_ - 0.3), Y1 - 0.3, EZ), 3.2, 0.5)
    P += turn(face(M, 40, EZ, sh([(-c, *q) for c, *q in LN]), 77, strings=(4.6, 9.0)), (0, Y1, 0), 180)
    P += turn(cornice(M, -20, 20, 0, EZ), (0, Y1, 0), 180)
    for x in (-14, -7, 0, 7, 14):
        P += turn(dormer(M, x, 0.75, EZ + 0.12 + 1.07 * run, x != 7, run=run), (0, Y1, 0), 180)
    P += roof_x(M, -HW_ + 0.2, HW_ - 0.2, Y0, Y1, EZ, ZR)
    P += stack(M, 13.5, 3.2, 14, 20.6, 2)
    # the fleche: a slated foot, an open eight-sided lantern, a copper spire
    z = ZR - 0.9
    P.append(at(C.lathe('f0', [(1.75, 0), (1.45, 0.5), (1.3, 1.5), (1.42, 1.56), (1.42, 1.72), (1.1, 1.78)], segs=8, mat=M['copperg'], smooth=False), (0, 0, z), RZ(22.5)))
    for k in range(8):
        a = TAU * k / 8 + TAU / 16
        P.append(pipe(M, 'dressed', [(1.12 * math.cos(a), 1.12 * math.sin(a), z + 1.7), (1.12 * math.cos(a), 1.12 * math.sin(a), z + 4.0)], 0.09))
        Q = [archivolt(M, 'dressed', 0, 0.62, 1.55, 'gothic', 0, 0.09, 0.06, 8, jamb=0.0)]
        P += turn(Q, (1.06 * math.cos(a + TAU / 16), 1.06 * math.sin(a + TAU / 16), z + 1.75), math.degrees(a + TAU / 16) + 90)
    P.append(at(C.lathe('f1', [(1.34, 0), (1.34, 0.16), (1.06, 0.3), (0.62, 2.0), (0.3, 4.2), (0.07, 6.4), (0, 6.4)], segs=8, mat=M['copperg'], smooth=False), (0, 0, z + 3.95), RZ(22.5)))
    P.append(at(C.lathe('f2', [(0, 0), (0.5, 0), (0.5, 1.3), (0, 1.5)], segs=16, mat=M['bronze']), (0, 0, z + 2.0)))
    P.append(turned(M, 'gold', [(0, 0), (0.05, 0), (0.04, 0.3), (0.16, 0.42), (0.16, 0.5), (0.04, 0.62), (0.02, 1.7), (0, 1.75)], (0, 0, z + 10.3), segs=16))
    P = bake(P + ST.build(M))
    return P, 'Empire University: the library', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.45, -1.0, 0.32), 'zoom': 1.0}


# ------------------------------------------------------------------------------------------------ the science hall
SS = [(x, 2.9, 0.9, 3.3, 4, 2) for x in (-19, -14.6, -10.2, -5.8, 5.8, 10.2)]
SS1 = [(x, 2.9, 0.9, 3.3, 4, 2) for x in (-19, -14.6, -10.2, -5.8, 0, 5.8, 10.2)]
SN = [(x, 2.9, 0.9, 3.3, 4, 2) for x in (-19, -14.2, -9.4, -4.6, 4.6, 9.4, 14.2, 19)]
SE = [(z, 2.6, 0.9, 3.3, 3, 2) for z in (-4.6, 4.6)]


def uni_science():
    """the science hall: battlements round a flat roof, a glasshouse on it, and a round corner tower under a copper observatory dome"""
    ST.by.clear()
    M, P = F.Lazy(), []
    HW_, Y0, Y1, EZ, B = 22.0, -9.0, 9.0, 9.0, 0.15
    sh = lambda W, d=0: [(c, w, a + B + d, b + B + d, n, t) for c, w, a, b, n, t in W]
    st = (B + FL - 0.12, EZ - 0.35)
    P += turn(face(M, 44, EZ, sh(SS) + sh(SS1, FL), 81, ops=[(-1.7, 1.7, -0.01, 2.2, 'gothic')], strings=st, quo=(1, 0), t=0.5), (0, Y0, 0))
    P += turn(portal(M, 0, 2.2, 2.1, 0.0, 1.1, 3), (0, Y0, 0))
    P += steps(M, -1.9, 1.9, Y0, 1)
    P.append(archivolt(M, 'dressed', 0, 3.4, 2.2, 'gothic', Y0, 0.2, 0.14, 20, jamb=1.8))
    for x in (-21.6, -16.8, -12.4, -8, -3.6, 3.6, 8, 12.6):
        P += buttress(M, x, 7.4, Y0, 0.6, 0.75)
    for s in (-1, 1):
        P += lantern(M, s * 2.7, Y0 - 0.05, 3.7)
        P += turn(face(M, 18, EZ, sh([(s * c, *q) for c, *q in SE]) + sh([(s * c, *q) for c, *q in SE], FL), 82 + s, strings=st), (s * HW_, 0, 0), 90 * s)
        P += turn(battlement(M, -9, 9, -0.1, EZ), (s * HW_, 0, 0), 90 * s)
    n2 = [(-c, *q) for c, *q in SN]
    P += turn(face(M, 44, EZ, sh(n2) + sh(n2, FL), 85, ops=[(-1.0, 1.0, B, B + 2.4)], strings=st), (0, Y1, 0), 180)
    P += turn([bx(M, 'odoor', (0.96, 0.08, 2.3), (q * 0.49, 0.2, B + 1.15), 0.01) for q in (-1, 1)] + [bx(M, 'dressed', (2.6, 0.4, 0.3), (0, 0.05, B + 2.55), 0.04)] + battlement(M, -22, 22, -0.1, EZ), (0, Y1, 0), 180)
    P += battlement(M, -22, 13, Y0 - 0.1, EZ)
    P.append(bx(M, 'pad', (43.6, 17.6, 0.1), (0, 0, EZ - 0.05), 0.0, 2.0))
    # ---- the glasshouse: white ribs, panes, a door, benches of green inside
    gx0, gx1, gy, gh, gr = -17.5, -3.5, 3.0, 2.3, 1.7
    P.append(bx(M, 'dressed', (gx1 - gx0 + 0.3, 2 * gy + 0.3, 0.6), ((gx0 + gx1) / 2, 0.5, EZ + 0.3), 0.03))
    z0 = EZ + 0.6
    prof = [(-gy, 0), (-gy, gh)] + [(-gy * math.cos(math.radians(t)), gh + gr * math.sin(math.radians(t))) for t in (18, 36, 54, 72, 90, 108, 126, 144, 162)] + [(gy, gh), (gy, 0)]
    P.append(C.loft('gg', [[(x, 0.5 + a, z0 + b) for a, b in prof] for x in (gx0, gx1)], M['greenglass'], closed=False, smooth=False))
    for k in range(15):
        x = gx0 + k * (gx1 - gx0) / 14
        P.append(C.tube('gr', [(x, 0.5 + a, z0 + b) for a, b in prof], radius=0.04, mat=M['white'], res=1, bevel_res=1, smooth_path=False))
    for a, b in prof[1:-1]:
        P.append(pipe(M, 'white', [(gx0, 0.5 + a, z0 + b), (gx1, 0.5 + a, z0 + b)], 0.028))
    for x in (gx0, gx1):
        P.append(mesh(M, 'greenglass', [[(x, 0.5 + a, z0 + b) for a, b in prof]], 1, 'ge'))
        for y in (-1.8, -0.6, 0.6, 1.8):
            P.append(pipe(M, 'white', [(x, 0.5 + y, z0), (x, 0.5 + y, z0 + gh + gr * math.sqrt(max(0, 1 - (y / gy) ** 2)))], 0.03))
    for k in range(9):
        for y in (-1.6, 2.6):
            P += V.boxwood(M, (gx0 + 1.1 + k * 1.48, y, z0 + 0.35), 0.42, 0.55 + 0.35 * ((k * 7) % 3) / 2, 500 + k + int(y * 3))
        P.append(bx(M, 'alu', (1.4, 1.0, 0.06), (gx0 + 1.1 + k * 1.48, -1.6, z0 + 0.32), 0.01))
    # ---- the observatory: a round brick tower on the front corner, stone rings, a ribbed copper dome with its shutter open
    tx, ty, tr = 17.0, Y0 + 2.6, 4.3
    n = 48
    P.append(at(C.lathe('tw', [(tr, 0.8), (tr, 13.6)], segs=n, mat=M['ub'], cap=False), (tx, ty, 0)))
    C.uv_box(P[-1], 1.6)
    P.append(at(C.lathe('tp', [(tr + 0.12, 0), (tr + 0.12, 0.8), (tr, 0.95)], segs=n, mat=M['ashlar'], cap=False), (tx, ty, 0)))
    for z in (B + FL - 0.12, EZ - 0.35, 12.9):
        P.append(at(C.lathe('ts', [(tr - 0.05, -0.12), (tr + 0.12, -0.05), (tr + 0.16, 0.04), (tr - 0.05, 0.16)], segs=n, mat=M['dressed'], cap=False), (tx, ty, z)))
    P.append(at(C.lathe('tc', [(tr - 0.1, 0), (tr + 0.14, 0.05), (tr + 0.36, 0.22), (tr + 0.42, 0.34), (tr + 0.42, 0.5), (tr + 0.1, 0.56), (0, 0.56)], segs=n, mat=M['dressed'], cap=False), (tx, ty, 13.5)))
    for k, a in enumerate((-90, -48, -6, -132)):         # windows set flat into the drum
        for z in (B + 0.9, B + FL + 0.9, 9.6):
            if a == -132 and z < 9:
                continue
            c, q = math.cos(math.radians(a)), math.sin(math.radians(a))
            P += turn(lights(M, -0.75, 0.75, z, z + 2.3, 2, 2, (k + int(z)) % 3 != 0, hood=False), (tx + c * (tr + 0.02), ty + q * (tr + 0.02), 0), a + 90)
    dz, dr = 14.06, 4.15
    P.append(at(C.lathe('dr', [(dr, 0), (dr, 0.9), (dr + 0.1, 0.92), (dr + 0.1, 1.04), (dr, 1.06)], segs=n, mat=M['copperg'], cap=False), (tx, ty, dz)))
    P.append(at(C.lathe('dm', [(dr * math.cos(math.radians(t)), dr * math.sin(math.radians(t))) for t in range(0, 91, 6)], segs=n, mat=M['copperg'], cap=False), (tx, ty, dz + 1.05)))
    for k in range(24):
        a = TAU * k / 24
        P.append(C.tube('rb', [(tx + (dr + 0.02) * math.cos(math.radians(t)) * math.cos(a), ty + (dr + 0.02) * math.cos(math.radians(t)) * math.sin(a), dz + 1.05 + (dr + 0.02) * math.sin(math.radians(t))) for t in range(0, 85, 12)], radius=0.035, mat=M['copperg'], res=1, bevel_res=1))
    Q = []                                               # the slit, its track and the telescope looking out of it
    arc = lambda r_, x: [(x, -r_ * math.cos(math.radians(t)), dz + 1.05 + r_ * math.sin(math.radians(t))) for t in range(8, 97, 8)]
    Q.append(C.loft('sl', [arc(dr + 0.05, -0.6), arc(dr + 0.05, 0.6)], M['black'], closed=False))
    for x in (-0.68, 0.68):
        Q.append(C.tube('tr', arc(dr + 0.08, x), radius=0.075, mat=M['copperg'], res=2, bevel_res=2))
    Q.append(C.loft('dor', [arc(dr + 0.12, 0.78), arc(dr + 0.12, 2.0)], M['copperg'], closed=False))
    Q.append(at(C.lathe('tel', [(0, 0), (0.28, 0), (0.28, 3.2), (0.36, 3.25), (0.36, 3.7), (0.3, 3.7), (0.3, 3.5), (0, 3.5)], segs=28, mat=M['white']), (0, -1.4, dz + 2.7), RX(48)))
    P += turn(Q, (tx, ty, 0), 28)
    for q in (0, 1):
        P.append(V.acunit(M, P, 4 + q * 3.2, 4.5, EZ) if False else None)
    V.acunit(M, P, 5.0, 4.4, EZ)
    V.acunit(M, P, 8.6, 4.4, EZ)
    P = bake(P + ST.build(M))
    return P, 'Empire University: the science hall and observatory', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.45, -1.0, 0.32), 'zoom': 1.0}


# ------------------------------------------------------------------------------------------------ a residence hall
HF = 3.35
HS0 = [(x, 1.7, 0.85, 2.6, 2, 1) for x in (-17.6, -13.4, -9.2, -5, 5, 9.2, 13.4, 17.6)]
HE = [(0, 1.5, 0.85, 2.6, 2, 1)]


def uni_hall():
    """a residence hall: three floors of students' rooms, an oriel over the pointed door, dormers, chimneys, ivy up one end"""
    ST.by.clear()
    M, P = F.Lazy(), []
    HW_, Y0, Y1, EZ, ZR, B = 20.0, -7.0, 7.0, 10.3, 16.6, 0.15
    run = (ZR - EZ - 0.12) / (Y1 + 0.32)
    sh = lambda W, d=0: [(c, w, a + B + d, b + B + d, n, t) for c, w, a, b, n, t in W]
    three = lambda W: sh(W) + sh(W, HF) + sh(W, 2 * HF)
    st = (B + HF - 0.1, B + 2 * HF - 0.1)
    P += turn(face(M, 40, EZ, three(HS0), 91, ops=[(-1.5, 1.5, -0.01, 1.75, 'gothic')], strings=st), (0, Y0, 0))
    P += turn(portal(M, 0, 1.9, 1.75, 0.0, 0.9, 3), (0, Y0, 0))
    P.append(archivolt(M, 'dressed', 0, 3.0, 1.75, 'gothic', Y0, 0.18, 0.13, 20, jamb=1.4))
    P += steps(M, -1.6, 1.6, Y0, 1)
    # the oriel: a canted stone bay on a corbelled foot, two floors high, with its own battlements
    foot = [(1.1, 0.15, 4.35), (1.5, 0.6, 4.6), (1.9, 0.95, 4.85)]
    plan = lambda w, d, z: [(-w, Y0, z), (-w * 0.62, Y0 - d, z), (w * 0.62, Y0 - d, z), (w, Y0, z)]
    P.append(C.loft('or', [plan(*q) for q in foot], M['dressed'], closed=False, smooth=False, uv=0.9))
    z0, z1 = 4.85, 10.2
    ow, od = 1.9, 0.95
    P += turn(face(M, 2 * ow * 0.62, z1 - z0, [(0, 1.9, 0.25, 2.2, 3, 1), (0, 1.9, 3.1, 5.0, 3, 1)], 92, plinth=0.0, quo=(0, 0), m='dressed', t=0.3), (0, Y0 - od, z0))
    ln, an = math.hypot(ow * 0.38, od), math.degrees(math.atan2(od, ow * 0.38))
    for s in (-1, 1):
        P += turn(face(M, ln, z1 - z0, [(0, 0.66, 0.25, 2.2, 1, 1), (0, 0.66, 3.1, 5.0, 1, 1)], 93, plinth=0.0, quo=(0, 0), m='dressed', t=0.24), (s * ow * 0.81, Y0 - od / 2, z0), s * an)
    P.append(C.loft('ot', [plan(ow + 0.1, od + 0.1, z1), plan(ow + 0.18, od + 0.18, z1 + 0.12), plan(ow + 0.1, od + 0.1, z1 + 0.24), [(-0.6, Y0 + 0.9, z1 + 1.2), (-0.35, Y0 + 0.5, z1 + 1.2), (0.35, Y0 + 0.5, z1 + 1.2), (0.6, Y0 + 0.9, z1 + 1.2)]], M['copperg'], closed=False, smooth=False))
    P += turn(shield(M, 0, -0.02, 2.62, 0.42), (0, Y0 - od, z0))
    for s in (-1, 1):
        P += lantern(M, s * 2.5, Y0 - 0.05, 3.2)
        P += turn(face(M, 14, EZ, three(HE), 94 + s, strings=(*st, EZ), gable=ZR - EZ - 0.1), (s * HW_, 0, 0), 90 * s)
        P += turn(lights(M, -0.9, 0.9, EZ + 1.2, EZ + 3.2, 2, 1, True), (s * (HW_ + 0.28), 0, 0), 90 * s)
        P += stack(M, s * 7.2, 1.2, 13.4, 18.8, 3)
        for x in (7.1, 15.5):
            P += drain(M, s * x, Y0, EZ)
        for x in (4.4, 9.2, 13.6):
            P += dormer(M, s * x, Y0 + 0.75, EZ + 0.12 + 1.07 * run, (x * 10 + s) % 3 < 1.6, run=run)
    nw = [(-c, *q) for c, *q in HS0]
    P += turn(face(M, 40, EZ, three(nw), 97, ops=[(-0.6, 0.6, B, B + 2.3)], strings=st), (0, Y1, 0), 180)
    P += turn([bx(M, 'odoor', (1.16, 0.08, 2.26), (0, 0.2, B + 1.13), 0.01), bx(M, 'dressed', (1.8, 0.4, 0.26), (0, 0.05, B + 2.42), 0.03)] + cornice(M, -20, 20, 0, EZ), (0, Y1, 0), 180)
    for x in (-13, -5, 5, 13):
        P += turn(dormer(M, x, 0.75, EZ + 0.12 + 1.07 * run, x > 0, run=run), (0, Y1, 0), 180)
    P += cornice(M, -20, -1.95, Y0, EZ) + cornice(M, 1.95, 20, Y0, EZ)
    P += roof_x(M, -HW_ + 0.2, HW_ - 0.2, Y0, Y1, EZ, ZR)
    # ivy: stems that climb and fork, a leaf every few centimetres, thinning toward the top, kept off the windows
    r, V_, Q = random.Random(5), [w for w in three(HS0)], []
    for k in range(3400):
        t = r.random() ** 0.8
        z = 0.2 + t * 8.6
        x = -19.8 + abs(r.gauss(0, 1)) * (3.4 * (1 - t) ** 0.7 + 0.35) + 0.4 * math.sin(z * 1.7)
        if x > -8 or any(abs(x - w[0]) < w[1] / 2 + 0.16 and w[2] - 0.12 < z < w[3] + 0.2 for w in V_):
            continue
        a, l = r.uniform(-0.9, 0.9), r.uniform(0.09, 0.17)
        y = Y0 - 0.05 - r.random() * 0.12
        c_, s_ = math.cos(a) * l, math.sin(a) * l
        Q.append(((x, y + 0.03, z + l * 0.5), (x - c_ * 0.8, y - 0.05, z + s_ * 0.5), (x + s_ * 0.3, y - 0.08, z - l), (x + c_ * 0.8, y - 0.05, z - s_ * 0.5), k % 5))
    for i, m in enumerate(('leaf', 'leaf_lite', 'leaf_deep')):
        P.append(mesh(M, m, [list(q[:4]) for q in Q if (q[4] in ((0, 3), (1,), (2, 4))[i])], 1, 'ivy'))
    P = bake(P + ST.build(M))
    return P, 'Empire University: a residence hall', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (-0.45, -1.0, 0.32), 'zoom': 1.0}


# ------------------------------------------------------------------------------------------------ the grounds
def uni_gate():
    """the main gate on College Avenue: brick and stone piers with ball finials, curved wing walls, a wrought iron overthrow with the name"""
    ST.by.clear()
    M, P = F.Lazy(), []
    for s in (-1, 1):
        for x, w, h in ((4.2, 1.15, 4.3), (7.3, 0.85, 3.1)):
            P.append(bx(M, 'ub', (w, w, h - 0.7), (s * x, 0, 0.7 + (h - 0.7) / 2), 0.0, 1.6))
            P.append(bx(M, 'ashlar', (w + 0.2, w + 0.2, 0.62), (s * x, 0, 0.31), 0.03))
            P.append(bx(M, 'dressed', (w + 0.12, w + 0.12, 0.12), (s * x, 0, 0.68), 0.03))
            for z in (h - 0.55, h):
                P.append(bx(M, 'dressed', (w + 0.24, w + 0.24, 0.16), (s * x, 0, z), 0.05))
            P.append(bx(M, 'dressed', (w + 0.05, w + 0.05, 0.4), (s * x, 0, h - 0.28), 0.02))
            P.append(turned(M, 'dressed', [(0, 0), (w * 0.46, 0), (w * 0.46, 0.1), (w * 0.2, 0.2), (w * 0.16, 0.32), (w * 0.26, 0.4)] + [(w * 0.42 * math.sin(math.radians(t)), 0.4 + w * 0.42 * (1 - math.cos(math.radians(t)))) for t in range(40, 181, 14)] + [(0, 0.4 + w * 0.84)], (s * x, 0, h + 0.08), segs=32))
        P += turn(shield(M, 0, 0, 2.3, 0.62), (s * 4.2, -0.6, 0))
        pts = [(s * (7.7 + 5.4 * math.sin(math.radians(t))), -2.6 * (1 - math.cos(math.radians(t))) * 1.1) for t in range(0, 91, 9)]
        for (a, b), (c, d) in zip(pts, pts[1:]):
            l, rz = math.hypot(c - a, d - b), math.degrees(math.atan2(d - b, c - a))
            Q = [bx(M, 'ub', (l + 0.03, 0.42, 1.5), (0, 0, 0.95), 0.0, 1.6), bx(M, 'ashlar', (l + 0.04, 0.54, 0.3), (0, 0, 0.15), 0.02), bx(M, 'dressed', (l + 0.03, 0.58, 0.14), (0, 0, 1.76), 0.03)]
            P += turn(Q, ((a + c) / 2, (b + d) / 2, 0), rz)
        x0, x1 = s * 4.85, s * 6.8                       # the foot gate stands open; railings over the low wall between the piers
        for k in range(9):
            x = x0 + (x1 - x0) * k / 8
            P.append(pipe(M, 'leadc', [(x, 0, 2.65), (x, 0, 3.0 + 0.25 * math.sin(k / 8 * math.pi))], 0.014))
        P.append(pipe(M, 'leadc', [(x0, 0, 2.65), (x1, 0, 2.65)], 0.03))
        # the great leaves, folded back against the piers' inner side
        Q = [pipe(M, 'leadc', [(k * 0.17, 0, 0.12), (k * 0.17, 0, 2.5 + 0.55 * (k / 18) ** 1.6)], 0.014) for k in range(19)]
        Q += [pipe(M, 'leadc', [(0, 0, z), (3.06, 0, z)], 0.026) for z in (0.16, 1.05, 1.25, 2.4)]
        Q += [at(C.lathe('rg', [(0.066, -0.01), (0.085, 0), (0.066, 0.01)], segs=16, mat=M['gold'], cap=False), (0.085 + k * 0.17, 0, 1.15), RX(90)) for k in range(18)]
        Q += [turned(M, 'gold', [(0, 0), (0.03, 0.02), (0.02, 0.06), (0.028, 0.09), (0, 0.24)], (k * 0.17, 0, 2.5 + 0.55 * (k / 18) ** 1.6), segs=8) for k in range(19)]
        P += turn(Q, (s * 3.6, 0.3, 0), 90)
    arc = lambda r_, z: [(r_ * math.cos(math.radians(t)), 0, z + r_ * 0.42 * math.sin(math.radians(t))) for t in range(0, 181, 9)]
    P.append(C.tube('ov', arc(3.66, 3.7), radius=0.045, mat=M['leadc'], res=2, bevel_res=2))
    P.append(C.tube('ov', arc(3.66, 4.5), radius=0.045, mat=M['leadc'], res=2, bevel_res=2))
    word = 'EMPIRE UNIVERSITY'                           # the name, each letter standing square to the arch
    for i, ch in enumerate(word):
        t = math.radians(154 - 128 * i / (len(word) - 1))
        if ch != ' ':
            P.append(at(letters(ch, 0.5, M['gold'], (0, 0, 0), font=SERIF, depth=0.03, bevel=0.005), (3.66 * math.cos(t), -0.05, 4.1 + 3.66 * 0.42 * math.sin(t)), RY(-math.degrees(math.atan2(-math.cos(t) * 0.42, math.sin(t))))))
    P.append(pipe(M, 'leadc', [(0, 0, 6.02), (0, 0, 6.5)], 0.03))
    P += L.lamp_head(M, (0, 0, 6.5), 1.3)
    P = bake(P + ST.build(M))
    return P, 'Empire University: the main gate', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.3, -1.0, 0.2), 'zoom': 1.0}


def uni_sphere():
    """the middle of the quad: a bronze armillary sphere on an eight-sided stone pedestal, in a round pool with a seat-high rim"""
    ST.by.clear()
    M, P = F.Lazy(), []
    F.Lazy.MAKE.setdefault('water', lambda: flat('lat_water', (0.035, 0.06, 0.058), 0.04, metal=0.2))
    P.append(at(C.lathe('rim', [(3.3, 0), (3.3, 0.36), (3.4, 0.4), (3.42, 0.46), (3.38, 0.52), (2.84, 0.52), (2.8, 0.46), (2.86, 0.4), (2.86, 0.08), (0, 0.08)], segs=64, mat=M['dressed'], cap=False), (0, 0, 0)))
    P.append(at(C.lathe('wt', [(0, 0.34), (2.87, 0.34)], segs=48, mat=M['water']), (0, 0, 0)))
    for k in range(16):                                  # the rim's joints
        P.append(at(C.rbox('jt', (0.6, 0.012, 0.012), (3.11, 0, 0.518), M['ashlar'], bev=0.002, segs=1), (0, 0, 0), RZ(k * 22.5)))
    P.append(at(C.lathe('ped', [(0.95, 0.08), (0.95, 0.5), (0.8, 0.6), (0.7, 0.66), (0.66, 1.5), (0.72, 1.56), (0.86, 1.66), (0.9, 1.72), (0.9, 1.84), (0, 1.84)], segs=8, mat=M['dressed'], smooth=False), (0, 0, 0), RZ(22.5)))
    for k in range(4):                                   # a jet of water from a bronze mouth on four sides
        a = TAU * k / 4 + TAU / 8
        c, s = math.cos(a), math.sin(a)
        P.append(at(C.lathe('ms', [(0, 0.1), (0.07, 0.09), (0.12, 0.03), (0.13, 0)], segs=16, mat=M['bronze']), (0.63 * c, 0.63 * s, 1.15), RZ(math.degrees(a)) @ RY(90)))
        P.append(C.tube('jet', [(c * (0.7 + 0.9 * t), s * (0.7 + 0.9 * t), 1.15 + 0.12 * t - 0.95 * t * t) for t in (0, 0.2, 0.4, 0.6, 0.8, 1)], radius=0.022, mat=M['clear'], res=3, bevel_res=2))
        for q in (0.12, 0.26, 0.42):
            P.append(at(C.lathe('rp', [(q - 0.015, 0), (q, 0.008), (q + 0.015, 0)], segs=24, mat=M['clear'], cap=False), (c * 1.6, s * 1.6, 0.342)))
    z, r = 3.3, 1.2
    P.append(turned(M, 'bronze', [(0.34, 0), (0.34, 0.06), (0.16, 0.12), (0.08, 0.2), (0.07, 0.32), (0.12, 0.36), (0.05, 0.42), (0, 0.42)], (0, 0, 1.84), segs=24))
    band = lambda rr, w, t, n=72: C.lathe('bd', [(rr, -w), (rr + t, -w), (rr + t, w), (rr, w), (rr, -w)], segs=n, mat=M['bronze'], cap=False)
    tilt = RY(51)                                        # the axis points at the pole star for this latitude (Washington, 38.9 north)
    P.append(at(band(r, 0.03, 0.03), (0, 0, z), RX(90)))
    P.append(at(band(r * 0.98, 0.075, 0.02), (0, 0, z), tilt))
    P.append(at(band(r * 0.96, 0.03, 0.02), (0, 0, z), tilt @ RX(90)))
    for q in (0.4, -0.4):
        P.append(at(band(r * math.sqrt(1 - q * q) * 0.96, 0.022, 0.02), Vector((0, 0, z)) + (tilt @ Vector((0, 0, r * q * 0.96))), tilt))
    P.append(at(band(r * 1.03, 0.09, 0.02), (0, 0, z), tilt @ RX(23.4)))
    for k in range(24):
        P.append(at(C.rbox('hr', (0.02, 0.012, 0.09 if k % 6 == 0 else 0.05), (r + 0.006, 0, 0), M['gold'], bev=0.002, segs=1), (0, 0, z), tilt @ RZ(k * 15)))
    ax = tilt @ Vector((0, 0, 1))
    P.append(pipe(M, 'gold', [Vector((0, 0, z)) - ax * 1.62, Vector((0, 0, z)) + ax * 1.72], 0.022))
    P.append(at(C.lathe('ar', [(0, 0.34), (0.1, 0), (0.03, 0.04), (0, 0.04)], segs=4, mat=M['gold'], smooth=False), Vector((0, 0, z)) + ax * 1.7, tilt))
    for a in (0, 90):
        P.append(at(C.loft('fl', [[(0, 0.02, -0.02), (0.2, 0.02, -0.26), (0.2, 0.02, -0.5), (0, 0.02, -0.3)], [(0, -0.0, -0.02), (0.2, -0.0, -0.26), (0.2, -0.0, -0.5), (0, -0.0, -0.3)]], M['gold'], closed=True, smooth=False, cap_start=True, cap_end=True), Vector((0, 0, z)) - ax * 1.2, tilt @ RZ(a)))
    P.append(at(C.lathe('gl', [(0.2 * math.sin(math.radians(t)), -0.2 * math.cos(math.radians(t))) for t in range(0, 181, 12)], segs=28, mat=M['gold']), (0, 0, z)))
    P = bake(P + ST.build(M))
    return P, 'Empire University: the armillary sphere', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.45, -1.0, 0.35), 'zoom': 1.0}


def uni_board():
    """a covered notice board: oak posts, a slated hood, cork behind glass with the week's notices pinned up"""
    ST.by.clear()
    M, P = F.Lazy(), []
    F.Lazy.MAKE.setdefault('cork', lambda: C.pbr('uni_cork', asset='Asphalt010', tint=(0.45, 0.28, 0.14), mix=0.92, rough=0.95, normal=0.6))
    for s in (-1, 1):
        P.append(bx(M, 'odoor', (0.14, 0.14, 2.3), (s * 0.95, 0, 1.15), 0.015))
        P.append(bx(M, 'dressed', (0.26, 0.26, 0.16), (s * 0.95, 0, 0.08), 0.02))
        P.append(roof_side(M, 'slate', (s * -1.3, s * -0.42, 2.18), (s * 1.3, s * -0.42, 2.18), (s * 1.3, 0, 2.52), (s * -1.3, 0, 2.52), 0.14, 0.02))
        P.append(bx(M, 'odoor', (0.06, 0.7, 0.07), (s * 1.12, 0, 2.17), 0.01))
    P.append(pipe(M, 'copperg', [(-1.3, 0, 2.53), (1.3, 0, 2.53)], 0.04))
    P.append(bx(M, 'cork', (1.76, 0.05, 1.12), (0, 0, 1.45), 0.0))
    for z in (0.86, 2.04):
        P.append(bx(M, 'odoor', (1.9, 0.12, 0.09), (0, 0, z), 0.012))
    r = random.Random(3)
    cols = ('cream', 'white', 'yellow', 'poster_b', 'teal', 'crimson', 'poster_a', 'white')
    for sd in (-1, 1):
        Q = []
        for i in range(6):
            for j in range(2):
                w, h = r.uniform(0.18, 0.25), r.uniform(0.27, 0.36)
                x, z = -0.72 + i * 0.288 + r.uniform(-0.02, 0.02), 1.18 + j * 0.5 + r.uniform(-0.03, 0.03)
                c = cols[r.randrange(8)]
                Q.append(at(C.rbox('pp', (w, 0.004, h), (0, 0, 0), M[c], bev=0.0, segs=1), (x, -0.031 - 0.001 * (i % 2), z), RY(r.uniform(-4, 4))))
                for k in range(5):
                    Q.append(bx(M, 'black' if c in ('cream', 'white', 'yellow') else 'white', (w * r.uniform(0.4, 0.78), 0.002, 0.02 if k else 0.04), (x, -0.036, z + h * (0.32 - 0.15 * k)), 0.0))
                Q.append(at(C.lathe('pin', [(0, 0.016), (0.011, 0.01), (0.012, 0)], segs=10, mat=M['red']), (x, -0.036, z + h * 0.44), RX(90)))
        Q.append(letters('THIS WEEK', 0.1, M['gold'], (0, -0.062, 2.04), font=SERIF, depth=0.006, bevel=0.001))
        P += turn(Q, (0, 0, 0), 0 if sd < 0 else 180)
    P = bake(P + ST.build(M))
    return P, 'Empire University: notice board', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.4, -1.0, 0.3), 'zoom': 1.0}


def uni_lamp():
    """the campus lamp: a stone plinth, a fluted iron post with collars, a four-sided lantern under a crown finial, a banner arm"""
    M = F.Lazy()
    P = [turned(M, 'dressed', [(0, 0), (0.24, 0), (0.24, 0.1), (0.2, 0.14), (0.2, 0.3), (0.15, 0.36), (0, 0.36)], segs=8),
         turned(M, 'iron', [(0, 0.36), (0.12, 0.36), (0.13, 0.42), (0.08, 0.5), (0.07, 0.82), (0.095, 0.87), (0.095, 0.92), (0.055, 0.98), (0.042, 2.75), (0.075, 2.8), (0.075, 2.86), (0.05, 2.92), (0.1, 3.0), (0.03, 3.04), (0, 3.04)], segs=16)]
    for k in range(8):
        a = TAU * k / 8
        P.append(pipe(M, 'iron', [(0.052 * math.cos(a), 0.052 * math.sin(a), 1.0), (0.041 * math.cos(a), 0.041 * math.sin(a), 2.72)], 0.008))
    P += L.lamp_head(M, (0, 0, 3.05), 1.1)
    P.append(pipe(M, 'iron', [(0, 0, 2.62), (0.62, 0, 2.62)], 0.012))
    P.append(turned(M, 'gold', [(0, -0.03), (0.022, 0), (0, 0.03)], (0.64, 0, 2.62), segs=12))
    rows = [[(0.1 + 0.46 * i / 6, 0.012 * math.sin(i * 1.1 + z * 3), 2.6 - z) for i in range(7)] for z in (0, 0.25, 0.5, 0.75, 1.0)]
    rows.append([(0.1 + 0.46 * i / 6, 0.012 * math.sin(i * 1.1 + 3.6), 1.6 - 0.16 * (1 - abs(i - 3) / 3)) for i in range(7)])
    o = C.loft('ban', rows, M['crimson'], closed=False)
    C.solidify(o, 0.006)
    P.append(o)
    return P, 'Empire University: campus lamp', {'origin': (0, 0, 0)}, {}, {'dir': (0.3, -1.0, 0.2), 'zoom': 0.8}


BUILDERS = {k: v for k, v in list(globals().items()) if k.startswith('uni_') and callable(v)}
if __name__ == '__main__':
    C.run(BUILDERS)
