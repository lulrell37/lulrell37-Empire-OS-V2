"""S.T.E.P.H.A.N.I.E.'s house by the lake (owner, 2026-12-22: "big big modern house with a lot of tech ... a garden in the back that is growing
money trees ... her house should be by some water"). Numbers: src/hillsLayout.js STEPH. Front faces -Y, the lake is behind (+Y).
    .tools/blender.sh -b -t 3 --python tools/city/steph.py -- steph_house money_tree steph_jetty steph_gate steph_kennel
Two wide storeys and a roof level between white decks that run like water: no straight edge on any of them, a line of light under each. Solar roof
over the sky lounge, an observatory dome, a landing pad for her drones.
"""
import os, sys, math, random
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import hills as H
from hills import F, C, bake, flat, glow, letters, pipe, turned, bx, turn, rr, at, bay, glazing, room, curtain, fins, clad, RX, RY, RZ, TAU


def bill(u, v):
    """our own money: a green note with a frame, a medallion and 100 in the corners"""
    n = np.sin(u * 160 + 6 * np.sin(v * 22)) * np.sin(v * 120 + 5 * np.sin(u * 30))
    c = np.stack([0.74 + 0.03 * n, 0.86 + 0.025 * n, 0.68 + 0.03 * n], -1)
    ink = np.array([0.12, 0.40, 0.22])
    e = np.minimum(np.minimum(u, 1 - u) * 2.3, np.minimum(v, 1 - v))
    m = (e > 0.06) & (e < 0.08)
    o = ((u - 0.5) * 2.3) ** 2 + (v - 0.5) ** 2
    m |= (o > 0.075) & (o < 0.1) | (o < 0.055) & (np.sin(np.arctan2(v - 0.5, (u - 0.5) * 2.3) * 12) > 0.1)

    def digit(cx, cy, k):
        x, y = (u - cx) * 2.3, v - cy
        return (abs(x) < 0.014) & (abs(y) < 0.075) if k else ((x / 0.045) ** 2 + (y / 0.078) ** 2 < 1) & ((x / 0.02) ** 2 + (y / 0.05) ** 2 > 1)
    for cy in (0.25, 0.75):
        for cx in (0.13, 0.76):
            m |= digit(cx, cy, 1) | digit(cx + 0.045, cy, 0) | digit(cx + 0.093, cy, 0)
    return np.where(m[..., None], ink, c)


F.Lazy.MAKE.update({
    'shell': lambda: C.pbr('steph_shell', asset='Concrete034', tint=(0.93, 0.93, 0.94), mix=0.97, rough=0.42, normal=0.12),
    'slate': lambda: C.pbr('steph_slate', asset='Concrete034', tint=(0.10, 0.11, 0.13), mix=0.93, rough=0.45, normal=0.6),
    'softwood': lambda: C.pbr('steph_ash', asset='Wood049', tint=(0.55, 0.40, 0.27), mix=0.6, rough=0.5, normal=0.6),
    'pinklight': lambda: glow('steph_pink_light', (1.0, 0.45, 0.72), (1.0, 0.25, 0.6), 2.4),
    'bluelight': lambda: glow('steph_blue_light', (0.5, 0.85, 1.0), (0.2, 0.65, 1.0), 2.2),
    'solar': lambda: C.pbr('steph_solar', color=(0.015, 0.03, 0.09), rough=0.12, rough_tex=False, normal_tex=False, metal=0.35, coat=1.0),
    'dome': lambda: C.pbr('steph_dome', asset='Metal049A', tint=(0.86, 0.87, 0.9), rough=0.3, metal=0.75, normal=0.15),
    'bill': lambda: C.pbr('steph_bill', rough=0.6, maps={'Color': C.gen_map('steph_bill3', 512, bill)}, normal_tex=False, rough_tex=False),
    'billbark': lambda: C.pbr('steph_bark', asset='Wood049', tint=(0.25, 0.17, 0.11), mix=0.6, rough=0.85, normal=1.6),
    'coin': lambda: C.pbr('steph_coin', asset='Metal049A', tint=(1.0, 0.72, 0.24), rough=0.24, metal=1.0, normal=0.15),
    'moss': lambda: flat('steph_moss', (0.10, 0.17, 0.05), 0.95),
    'cream': lambda: flat('steph_cream', (0.86, 0.80, 0.74), 0.9),
    'pinkfab': lambda: flat('steph_pinkfab', (0.86, 0.38, 0.55), 0.85),
})
X, Y = 21.0, 12.0
HF = 0.45
LV = [HF, HF + 4.4, HF + 8.6]            # ground, first floor, the roof terrace
TOP = LV[2] + 3.6
SL = 0.5


def flow(b, r, waves, z, d=0.0):
    """a rounded rectangle whose sides swell and draw in: waves = [(size, how many, phase)]; pulled in by d"""
    base = rr(*b, r, 0, 12)
    pts = []
    for (x0, y0, _), (x1, y1, _) in zip(base, base[1:] + base[:1]):
        n = max(1, int(math.hypot(x1 - x0, y1 - y0) / 0.9))
        pts += [(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n) for k in range(n)]
    N = len(pts)
    acc, run = [], 0
    for i in range(N):
        acc.append(run)
        run += math.hypot(pts[(i + 1) % N][0] - pts[i][0], pts[(i + 1) % N][1] - pts[i][1])

    def push(ps, f):
        o = []
        for i in range(N):
            (ax, ay), (cx, cy) = ps[i - 2], ps[(i + 2) % N]
            l = math.hypot(cx - ax, cy - ay) or 1
            k = f(i)
            o.append((ps[i][0] + (cy - ay) / l * k, ps[i][1] - (cx - ax) / l * k))
        return o
    ps = push(pts, lambda i: sum(a * math.sin(TAU * n * acc[i] / run + p) for a, n, p in waves))
    if d:
        ps = push(ps, lambda i: -d)
    return [(x, y, z) for x, y in ps]


def ribbon(M, sh, z0, z1, m='shell', under='softwood', light='pinklight'):
    """a floor plate on a flowing outline: a full, rounded nose, timber under it, a line of light tucked behind the edge"""
    t = z1 - z0
    # open underneath: the timber closes it. (A white plate 2 cm above the timber showed through it in patches from a distance.)
    prof = [(z0, 0.70), (z0, 0.42), (z0 + 0.03 * t, 0.2), (z0 + 0.16 * t, 0.07), (z0 + 0.42 * t, 0.0), (z0 + 0.7 * t, 0.012), (z0 + 0.92 * t, 0.08), (z1, 0.16)]
    o = C.loft('rib', [flow(*sh, z, d) for z, d in prof], M[m], cap_start=False, cap_end=True)
    C.smooth_by_angle(o, 50)
    C.uv_box(o, 2.6)
    u = C.loft('sof', [flow(*sh, z, 0.62) for z in (z0 - 0.025, z0 + 0.01)], M[under], cap_start=True, smooth=False)
    C.uv_box(u, 1.6)
    q = flow(*sh, z0 - 0.012, 0.5)
    return [o, u, pipe(M, light, q + q[:1], 0.026)]


def rail(M, sh, z, d=0.3, h=1.08):
    q = [(p[0], p[1]) for p in flow(*sh, 0, d)]
    return H.balustrade(M, q + q[:1], z, h)


P1 = ((-23.8, -15.4, 24.6, 16.0), (7, 5.5, 8, 6), [(0.7, 5, 0.4), (0.35, 9, 1.7)])
P2 = ((-23.0, -15.0, 23.8, 16.6), (5.5, 8, 6, 8), [(0.8, 4, 2.1), (0.3, 7, 0.2)])
P3 = ((-11.6, -7.6, 11.4, 10.2), (5, 4, 6, 5), [(0.5, 3, 1.0), (0.22, 7, 0.5)])
FACES = {   # level: front, back, west, east, as in hills.py; stephIn.js has the same glass
    0: ([(-21, -19.6, 'plain'), (-19.6, -6.4, 'lounge'), (-6.4, -5, 'dark2'), (5, 6.4, 'dark2'), (6.4, 9.4, 'ash'), (9.4, 19.6, 'wood'), (19.6, 21, 'plain')],
        [(-21, -19.6, 'plain'), (-19.6, -8, 'dining'), (-8, -6.6, 'dark2'), (-6.6, 6.6, 'lounge'), (6.6, 8, 'dark2'), (8, 19.6, 'art'), (19.6, 21, 'plain')],
        [(-12, -10.8, 'plain'), (-10.8, -1, 'dining'), (-1, 1, 'ash'), (1, 10.8, 'lounge'), (10.8, 12, 'plain')],
        [(-12, -10.8, 'plain'), (-10.8, -3, 'ash'), (-3, 4.5, 'screen'), (4.5, 10.8, 'art'), (10.8, 12, 'plain')]),
    1: ([(-21, -19.6, 'plain'), (-19.6, -7, 'bed'), (-7, -5, 'ash'), (5, 7, 'ash'), (7, 19.6, 'art'), (19.6, 21, 'plain')],
        [(-21, -19.6, 'plain'), (-19.6, -5, 'bed'), (-5, -3, 'dark2'), (-3, 3, 'lounge'), (3, 5, 'dark2'), (5, 19.6, 'bed'), (19.6, 21, 'plain')],
        [(-12, -10.8, 'plain'), (-10.8, -2, 'bed'), (-2, 2, 'ash'), (2, 10.8, 'art'), (10.8, 12, 'plain')],
        [(-12, -10.8, 'plain'), (-10.8, -2, 'art'), (-2, 2, 'dark2'), (2, 10.8, 'bed'), (10.8, 12, 'plain')]),
}


def screenwall(M, x0, x1, z0, z1):
    """a wall of lit six-sided panels over slate: the house showing its mood"""
    P = clad(M, 'slate', x0, x1, z0, z1, course=99)
    r = 0.42
    dx, dz = r * 1.5 * 1.04, r * math.sqrt(3) * 1.04
    R = random.Random(9)
    i = 0
    x = x0 + 0.55
    while x < x1 - 0.45:
        z = z0 + 0.6 + (dz / 2 if i % 2 else 0)
        while z < z1 - 0.45:
            k = R.random()
            h = 0.03 + 0.05 * R.random()
            m = 'pinklight' if k < 0.16 else 'bluelight' if k < 0.25 else 'shell' if k < 0.62 else 'dome'
            ring = lambda rad, y: [(x + rad * math.cos(a * TAU / 6), y, z + rad * math.sin(a * TAU / 6)) for a in range(6)]
            P.append(C.loft('hex', [ring(r * 0.95, 0.0), ring(r * 0.95, -h), ring(r * 0.9, -h - 0.012)], M[m], cap_end=True, smooth=False))
            z += dz
        x += dx
        i += 1
    return P


def seg(M, s, z0, z1, depth, seed, door=None):
    x0, x1, w = s
    if w == 'plain':
        return clad(M, 'shell', x0, x1, z0, z1, course=99)
    if w == 'dark2':
        return clad(M, 'slate', x0, x1, z0, z1, course=1.1)
    if w == 'ash':
        n = int((x1 - x0) / 0.24)
        return clad(M, 'slate', x0, x1, z0, z1, t=0.3, course=99) + [bx(M, 'softwood', (0.06, 0.05 + 0.16 * (0.5 + 0.5 * math.sin(i * 0.5 + seed)), z1 - z0), (x0 + (i + 0.5) * (x1 - x0) / n, -0.06, (z0 + z1) / 2), 0.006) for i in range(n)]
    if w == 'screen':
        return screenwall(M, x0, x1, z0, z1)
    return glazing(M, x0, x1, z0, z1, 2.4, door) + room(M, x0, x1, z0, z1, depth, w, seed)


def steph_house():
    M, P = F.Lazy(), []
    P += [bx(M, 'slate', (42.6, 24.6, HF + 0.1), (0, 0, HF / 2 - 0.06), 0.03, 2.0)]
    P += ribbon(M, ((-23.0, -13.8, 23.0, 14.0), 5, [(0.5, 5, 1.2)]), 0.02, HF, under='slate', light='bluelight')
    for i in (0, 1):
        z0, z1 = LV[i] - 0.005, LV[i + 1] - SL + 0.01
        fr, bk, we, ea = FACES[i]
        for k, s in enumerate(fr):
            P += turn(seg(M, s, z0, z1, 4.4, i * 40 + k, 2 if s[2] in ('lounge', 'bed') else None), (0, -Y, 0))
        for k, s in enumerate(bk):
            P += turn(seg(M, (-s[1], -s[0], s[2]), z0, z1, 4.8, i * 40 + 10 + k, 2 if s[1] - s[0] > 6 or i else None), (0, Y, 0), 180)
        for k, s in enumerate(we):
            P += turn(seg(M, s, z0, z1, 3.4, i * 40 + 20 + k), (-X, 0, 0), -90)
        for k, s in enumerate(ea):
            P += turn(seg(M, s, z0, z1, 3.4, i * 40 + 30 + k), (X, 0, 0), 90)
        P.append(bx(M, 'roomdark', (33, 13.6, z1 - z0), (0, 0.2, (z0 + z1) / 2), 0.002))
    # ---- the way in: two storeys of glass, a ring of light he walks through, a door that slides
    z1 = LV[2] - SL
    P += turn(glazing(M, -5, 5, HF, z1, 1.67, tr=HF + 3.5), (0, -Y, 0))
    P.append(bx(M, 'roomwall', (10, 0.1, z1 - HF), (0, -Y + 6.8, (HF + z1) / 2), 0.002))
    for s in (-1, 1):
        P.append(bx(M, 'roomwall', (0.1, 6.6, z1 - HF), (s * 5, -Y + 3.4, (HF + z1) / 2), 0.002))
    c = (0, HF + 1.42)
    for rad, y, w, m in ((2.12, -13.05, 0.24, 'shell'), (1.9, -13.2, 0.035, 'pinklight'), (1.9, -12.9, 0.035, 'pinklight')):
        ring = [(rad * math.sin(a), y, c[1] + rad * math.cos(a)) for a in [k * TAU / 72 for k in range(72)]]
        if m == 'shell':       # a fat, soft-cornered hoop
            o = C.loft('hoop', [[((rad + w * math.cos(b)) * math.sin(a), y + 0.42 * math.copysign(abs(math.sin(b)) ** 0.6, math.sin(b)), c[1] + (rad + w * math.cos(b)) * math.cos(a)) for b in [j * TAU / 20 for j in range(20)]] for a in [k * TAU / 72 for k in range(73)]], M[m])
            C.uv_box(o, 1.0)
            P.append(o)
        else:
            P.append(pipe(M, m, ring + ring[:1], w))
    P.append(bx(M, 'slate', (4.6, 1.6, 0.12), (0, -13.1, HF + 0.02), 0.03))
    for s in (-1, 1):
        P += [bx(M, 'frame', (1.28, 0.09, 2.96), (s * 0.66, -Y - 0.1, HF + 1.5), 0.02), bx(M, 'dome', (1.16, 0.03, 2.82), (s * 0.66, -Y - 0.15, HF + 1.5), 0.008), bx(M, 'pinklight', (0.02, 0.012, 2.4), (s * 0.12, -Y - 0.17, HF + 1.5), 0.002)]
    P += [bx(M, 'frame', (0.3, 0.06, 0.5), (2.9, -Y - 0.09, HF + 1.45), 0.03), bx(M, 'bluelight', (0.22, 0.02, 0.3), (2.9, -Y - 0.13, HF + 1.5), 0.01)]
    # a helix of light rods hanging in the hall
    for k in range(46):
        a, t = k * 0.55, k / 45
        x, y, z = 1.5 * math.cos(a), -Y + 3.4 + 1.5 * math.sin(a), HF + 3.0 + 4.0 * t
        P += [bx(M, 'pinklight' if k % 4 == 0 else 'cove', (0.03, 0.03, 0.62), (x, y, z), 0.008), pipe(M, 'chrome', [(x, y, z + 0.3), (x, y, z1)], 0.003)]
    # broad low steps up to the door
    for k in range(3):
        P.append(bx(M, 'shell', (9 + k * 1.2, 0.9, 0.15), (0, -14.5 - k * 0.55, HF - 0.08 - k * 0.15), 0.03, 1.4))
    # columns under the deep ends of the decks: leaning, tapered
    for x, y, lean in ((-22.0, -11.5, 0.5), (22.4, -11.0, -0.5), (-21.9, 12.6, 0.5), (22.8, 12.4, -0.5)):
        P.append(C.loft('col', [[(x + lean * t + r * math.cos(b), y + r * 0.7 * math.sin(b), HF + (LV[1] - SL - HF) * t) for b in [j * TAU / 24 for j in range(24)]] for t, r in ((0, 0.3), (0.35, 0.2), (0.7, 0.24), (1, 0.44))], M['shell']))
    # ---- the roof: the sky lounge, all glass, under a solar wing
    rt = LV[2]
    P += turn(glazing(M, -9, 9, rt, TOP - 0.3, 2.25, 3), (0, -5, 0)) + turn(glazing(M, -9, 9, rt, TOP - 0.3, 2.25, 3), (0, 7, 0), 180)
    P += turn(glazing(M, -7, 5, rt, TOP - 0.3, 2.4), (-9, 0, 0), -90) + turn(glazing(M, -5, 7, rt, TOP - 0.3, 2.4), (9, 0, 0), 90)
    P += [bx(M, 'slate', (4.6, 1.5, 3.2), (4.4, 2.2, rt + 1.65), 0.04), bx(M, 'softwood', (3.6, 0.7, 1.05), (-4.5, 4.2, rt + 0.55), 0.05), bx(M, 'shell', (3.9, 0.95, 0.06), (-4.5, 4.2, rt + 1.1), 0.02)]
    for x in (-5.6, 0.8):
        P += [C.softbox('s', (2.6, 0.95, 0.42), radius=0.12, step=0.16, mat=M['sofa'], loc=(x, -2.2, rt + 0.26)), C.softbox('s', (2.6, 0.26, 0.45), radius=0.1, step=0.16, mat=M['sofa'], loc=(x, -1.8, rt + 0.62))]
    P += ribbon(M, P3, TOP - 0.3, TOP + 0.1)
    for i in range(9):
        for j in range(5):
            x, y = -7.6 + i * 1.9, -4.4 + j * 2.6
            th = math.radians(9)
            q = [bx(M, 'solar', (1.72, 2.3, 0.04), (0, 0, 0), 0.01), bx(M, 'chrome', (1.78, 2.36, 0.03), (0, 0, -0.02), 0.006)]
            q += [bx(M, 'chrome', (0.008, 2.3, 0.004), (-0.86 + 0.287 * k, 0, 0.021), 0.001) for k in range(1, 6)] + [bx(M, 'chrome', (1.72, 0.008, 0.004), (0, -1.15 + 0.383 * k, 0.021), 0.001) for k in range(1, 6)]
            P += [at(o, (x, y, TOP + 0.36), RX(math.degrees(th))) for o in q]
    P = bake(P)
    return P, "S.T.E.P.H.A.N.I.E.'s house by the lake: flowing white decks, a solar roof, an observatory", {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.55, -1.0, 0.42), 'zoom': 0.9}


def steph_deck1():
    """the curved floor plate and balcony round the upper storey: its own piece, so it stays when he is inside up there"""
    M = F.Lazy()
    P = bake(ribbon(M, P1, LV[1] - SL, LV[1]) + rail(M, P1, LV[1]))
    return P, "The curved balcony of S.T.E.P.H.A.N.I.E.'s house", {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.55, -1.0, 0.5), 'zoom': 0.9}


def steph_deck2():
    """the roof terrace: its floor and rail, the observatory with its telescope, the drones' landing pad"""
    M, rt = F.Lazy(), LV[2]
    P = ribbon(M, P2, LV[2] - SL, LV[2]) + rail(M, P2, LV[2])
    # ---- the observatory: a drum, a ring track, the dome with its slit open, the telescope looking out of it
    ox, oy, r = 15.0, 1.0, 3.7
    arc = [math.pi + math.radians(11.5) + k / 60 * (TAU - math.radians(23)) for k in range(61)]      # a doorway toward the sky lounge
    sec = [(r + 0.1, 0), (r + 0.1, 0.12), (r, 0.2), (r, 2.14), (r - 0.16, 2.14), (r - 0.16, 0)]
    o = C.loft('drum', [[(ox + a * math.cos(t), oy + a * math.sin(t), rt + b) for a, b in sec] for t in arc], M['shell'], cap_start=True, cap_end=True)
    C.smooth_by_angle(o, 40)
    C.uv_box(o, 2.0)
    P += [o, turned(M, 'shell', [(r - 0.16, 2.14), (r + 0.1, 2.14), (r + 0.16, 2.2), (r + 0.16, 2.42), (r - 0.05, 2.46), (r - 0.16, 2.46), (r - 0.16, 2.14)], (ox, oy, rt), segs=64)]
    for q in (-1, 1):
        t = math.pi + q * math.radians(11.5)
        P.append(bx(M, 'pinklight', (0.03, 0.03, 2.1), (ox + (r + 0.02) * math.cos(t), oy + (r + 0.02) * math.sin(t), rt + 1.06), 0.006))
    P.append(turned(M, 'pinklight', [(r + 0.165, 2.27), (r + 0.19, 2.3), (r + 0.165, 2.33)], (ox, oy, rt), segs=64))
    n, half = 72, 7                            # the slit takes this many of the 72 slices, toward the lake
    vs, fs = [], []
    for j in range(17):
        ph = j / 16 * TAU / 4
        for i in range(n + 1):
            a = i / n * TAU
            vs.append((ox + r * math.cos(ph) * math.cos(a), oy + r * math.cos(ph) * math.sin(a), rt + 2.46 + r * math.sin(ph)))
    mid = n // 4
    for j in range(16):
        w = half if j < 11 else half + (j - 10) * 3
        for i in range(n):
            if abs(i + 0.5 - mid) < w and 1 < j:
                continue
            fs.append((j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i))
    d = C.mesh_obj('dome', vs, fs, M['dome'], smooth=True)
    C.solidify(d, 0.06)
    C.uv_box(d, 1.6)
    P.append(d)
    for i in range(0, n, 6):                   # ribs
        if abs(i - mid) > half:
            P.append(pipe(M, 'chrome', [(ox + (r + 0.015) * math.cos(p) * math.cos(i / n * TAU), oy + (r + 0.015) * math.cos(p) * math.sin(i / n * TAU), rt + 2.46 + (r + 0.015) * math.sin(p)) for p in [k * TAU / 4 / 14 for k in range(12)]], 0.018))
    tube = [turned(M, 'shell', [(0.0, -1.6), (0.36, -1.6), (0.38, -1.5), (0.38, 1.9), (0.44, 1.95), (0.44, 2.25), (0.39, 2.25), (0.39, 1.9)], segs=36), turned(M, 'pane', [(0, 2.1), (0.39, 2.12)], segs=30), turned(M, 'pinklight', [(0.385, 1.2), (0.395, 1.22), (0.385, 1.24)], segs=36)]
    P += [at(o, (ox, oy + 0.3, rt + 2.9), RX(-48)) for o in tube]
    P.append(turned(M, 'slate', [(0.7, 0), (0.7, 0.1), (0.32, 0.3), (0.26, 2.4), (0, 2.5)], (ox, oy, rt), segs=30))
    # ---- the drones' landing pad, one of them home
    dx, dy = -16.5, 1.5
    P += [turned(M, 'slate', [(0, 0.12), (2.7, 0.12), (2.8, 0.09), (2.9, 0)], (dx, dy, rt), segs=56), turned(M, 'pinklight', [(2.35, 0.125), (2.35, 0.135), (2.45, 0.135), (2.45, 0.125)], (dx, dy, rt), segs=56)]
    for s in (-1, 1):
        P.append(bx(M, 'line', (0.22, 1.7, 0.01), (dx + s * 0.55, dy, rt + 0.127), 0.002))
    P.append(bx(M, 'line', (1.0, 0.22, 0.01), (dx, dy, rt + 0.127), 0.002))
    P.append(C.softbox('dr', (0.75, 1.0, 0.26), radius=0.12, step=0.08, mat=M['shell'], loc=(dx, dy, rt + 0.62)))
    P.append(bx(M, 'bluelight', (0.4, 0.03, 0.05), (dx, dy - 0.5, rt + 0.64), 0.01))
    for sx in (-1, 1):
        P.append(pipe(M, 'frame', [(dx + sx * 0.3, dy - 0.45, rt + 0.15), (dx + sx * 0.34, dy - 0.2, rt + 0.5), (dx + sx * 0.34, dy + 0.2, rt + 0.5), (dx + sx * 0.3, dy + 0.45, rt + 0.15)], 0.02, True))
        for sy in (-1, 1):
            q = (dx + sx * 0.85, dy + sy * 0.85, rt + 0.72)
            P += [pipe(M, 'slate', [(dx + sx * 0.25, dy + sy * 0.3, rt + 0.64), q], 0.035), turned(M, 'frame', [(0, -0.05), (0.06, -0.05), (0.06, 0.06), (0, 0.08)], q, segs=16)]
            P.append(pipe(M, 'shell', [(q[0] + 0.46 * math.cos(a), q[1] + 0.46 * math.sin(a), q[2] + 0.03) for a in [k * TAU / 36 for k in range(37)]], 0.022))
            for b in (0.4, 0.4 + math.pi):
                P.append(C.loft('bl', [[(q[0] + math.cos(b) * t - math.sin(b) * w * s_, q[1] + math.sin(b) * t + math.cos(b) * w * s_, q[2] + 0.07 + 0.02 * s_) for s_ in (-1, 0, 1)] + [(q[0] + math.cos(b) * t, q[1] + math.sin(b) * t, q[2] + 0.062)] for t, w in ((0.04, 0.02), (0.18, 0.045), (0.42, 0.025))], M['frame'], cap_end=True))
    # a dish, two masts
    P += [turned(M, 'slate', [(0, 0), (0.25, 0), (0.12, 0.2), (0.08, 1.5), (0, 1.5)], (-19.4, 9.0, rt), segs=20), at(C.lathe('dish', [(0.0, 0.0), (0.4, 0.05), (0.8, 0.2), (1.1, 0.42), (1.12, 0.42), (0.8, 0.17), (0.4, 0.02), (0, -0.03)], segs=48, mat=M['shell']), (-19.4, 9.0, rt + 1.7), RX(-40)),
          at(pipe(M, 'chrome', [(0, 0, 0), (0, 0, 0.95)], 0.015), (-19.4, 9.0, rt + 1.7), RX(-40))]
    P = bake(P)
    return P, "The roof terrace of S.T.E.P.H.A.N.I.E.'s house: observatory and drone pad", {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (-0.55, -1.0, 0.6), 'zoom': 0.9}


# ------------------------------------------------------------------------------ the money tree
def tree(M, seed, size=1.0):
    R = random.Random(seed)
    P, tips = [], []

    def limb(p, d, l, r, k):
        pts, v = [p], C.np.array(d, float)
        for i in range(5):
            v = v + C.np.array([R.uniform(-.16, .16), R.uniform(-.16, .16), 0.07 if k else 0.02])
            v = v / C.np.linalg.norm(v)
            pts.append(tuple(C.np.array(pts[-1]) + v * l / 5))
        rad = lambda t: r * (1 - 0.42 * t)
        rings = []
        for i, q in enumerate(pts):
            a = C.np.array(pts[min(i + 1, 5)]) - C.np.array(pts[max(i - 1, 0)])
            a = a / C.np.linalg.norm(a)
            u = C.np.cross(a, [0.3, 1, 0.1])
            u /= C.np.linalg.norm(u)
            w = C.np.cross(a, u)
            n = 14 if k < 2 else 8
            flare = 1 + (0.7 * max(0, 0.5 - i) if k == 0 else 0)
            rings.append([tuple(C.np.array(q) + (u * math.cos(b) + w * math.sin(b)) * rad(i / 5) * flare * (1 + (0.1 * math.sin(b * 5 + i) if k == 0 else 0))) for b in [j * TAU / n for j in range(n)]])
        o = C.loft('limb', rings, M['billbark'], cap_end=True)
        C.uv_box(o, 0.6)
        P.append(o)
        if k == 3:
            tips.append((pts[2], v))
            tips.append((pts[4], v))
            tips.append((pts[5], v))
            return
        m = 5 if k == 0 else 4 if k == 1 else 3
        t0 = R.random() * TAU
        for j in range(m):
            a = t0 + j * TAU / m + R.uniform(-.3, .3)
            sp = 0.85 if k == 0 else 0.8
            nd = v * 0.75 + C.np.array([math.cos(a) * sp, math.sin(a) * sp, 0.18])
            q = pts[5] if j < m - 1 or k == 0 else pts[3]
            limb(q, tuple(nd / C.np.linalg.norm(nd)), l * R.uniform(.6, .75), rad(1) * 0.68, k + 1)
    limb((0, 0, 0), (0.05, 0.02, 1), 1.55 * size, 0.17 * size, 0)
    # the notes: each a curled slip hung from its twig, in sprays
    vs, fs, uv = [], [], []
    for (p, v) in tips:
        for _ in range(6):
            a, tilt = R.random() * TAU, R.uniform(-1.1, 0.35)
            L, W = R.uniform(.27, .34), R.uniform(.12, .145)
            q = [p[i] + R.uniform(-.17, .17) for i in range(3)]
            f = C.np.array([math.cos(a) * math.cos(tilt), math.sin(a) * math.cos(tilt), math.sin(tilt)])
            s = C.np.array([-math.sin(a), math.cos(a), R.uniform(-.4, .4)])
            s /= C.np.linalg.norm(s)
            up = C.np.cross(f, s)
            curl = R.uniform(-.09, .09)
            b = len(vs)
            for i in range(5):
                t = i / 4
                for e in (-1, 1):
                    vs.append(tuple(C.np.array(q) + f * L * t + s * W / 2 * e + up * (curl * math.sin(t * 3.1) + 0.012 * e * math.sin(t * 5))))
                    uv.append((t, 0.5 + 0.5 * e))
            fs += [(b + i * 2, b + i * 2 + 2, b + i * 2 + 3, b + i * 2 + 1) for i in range(4)]
    o = C.mesh_obj('notes', vs, fs, M['bill'], smooth=True)
    l = o.data.uv_layers.new(name='UVMap') if not o.data.uv_layers else o.data.uv_layers[0]
    for lp in o.data.loops:
        l.data[lp.index].uv = uv[lp.vertex_index]
    M['bill'].use_backface_culling = False
    P.append(o)
    # and the fruit: gold coins on their stalks
    for (p, v) in tips[::4]:
        q = (p[0] + R.uniform(-.1, .1), p[1] + R.uniform(-.1, .1), p[2] - R.uniform(.14, .24))
        c = C.lathe('coin', [(0, -0.008), (0.042, -0.008), (0.046, -0.012), (0.055, -0.012), (0.057, 0), (0.055, 0.012), (0.046, 0.012), (0.042, 0.008), (0, 0.008)], segs=20, mat=M['coin'])
        P += [at(c, q, RZ(R.random() * 360) @ RX(90)), pipe(M, 'moss', [p, (q[0], q[1], q[2] + 0.055)], 0.0035)]
    return P


def money_tree():
    M = F.Lazy()
    P = tree(M, 4)
    # her bed for it: a white ring, moss, a feed line and a sensor that reads the roots
    P += [turned(M, 'shell', [(0.86, 0), (0.98, 0), (1.03, 0.06), (1.03, 0.34), (0.98, 0.4), (0.9, 0.4), (0.86, 0.34)], segs=56), turned(M, 'pinklight', [(1.034, 0.05), (1.044, 0.06), (1.034, 0.07)], segs=56),
          turned(M, 'moss', [(0, 0.36), (0.4, 0.35), (0.87, 0.3)], segs=40)]
    R = random.Random(2)
    for k in range(34):
        a, d = R.random() * TAU, 0.3 + 0.5 * R.random()
        P.append(C.softbox('m', (0.15, 0.14, 0.08), radius=0.036, step=0.05, mat=M['moss'], loc=(d * math.cos(a), d * math.sin(a), 0.33)))
    P += [pipe(M, 'frame', [(0.75, -0.3, 0.3), (0.75, -0.3, 0.72)], 0.012), C.softbox('sn', (0.13, 0.05, 0.17), radius=0.02, step=0.03, mat=M['shell'], loc=(0.75, -0.3, 0.8)), bx(M, 'bluelight', (0.09, 0.006, 0.07), (0.75, -0.328, 0.82), 0.003)]
    P = bake(P)
    return P, 'A money tree: notes for leaves, gold coins for fruit, in its own fed and measured bed', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.5, -1.0, 0.25), 'zoom': 0.95}


# ------------------------------------------------------------------------------ the jetty: from her garden out over the lake (y = 0 the shore end, +Y out)
JD = 0.42


def steph_jetty():
    M, P = F.Lazy(), []

    def boards(x0, x1, y0, y1, along=False):
        o, n = [], round(((x1 - x0) if along else (y1 - y0)) / 0.145)
        for k in range(n):
            t = (k + 0.5) / n
            size = ((x1 - x0) / n - 0.008, y1 - y0, 0.04) if along else (x1 - x0, (y1 - y0) / n - 0.008, 0.04)
            o.append(bx(M, 'softwood', size, (x0 + t * (x1 - x0), (y0 + y1) / 2, JD - 0.02) if along else ((x0 + x1) / 2, y0 + t * (y1 - y0), JD - 0.02), 0.005, 0.8))
        return o
    P += boards(-1.3, 1.3, 0, 14) + boards(-5, 5, 14, 19, True)
    for x in (-1.1, 0, 1.1):
        P.append(bx(M, 'softwood', (0.1, 14, 0.2), (x, 7, JD - 0.14), 0.01))
    for y in (14.2, 16.5, 18.8):
        P.append(bx(M, 'softwood', (9.8, 0.1, 0.2), (0, y, JD - 0.14), 0.01))
    for x, y in [(s * 1.18, y) for s in (-1, 1) for y in (1.5, 5, 8.5, 12)] + [(x, y) for x in (-4.8, -1.6, 1.6, 4.8) for y in (14.2, 18.8)]:
        top = 0.62 if y != 18.8 or abs(x) < 4 else 0.95
        P += [turned(M, 'billbark', [(0.12, -4.2), (0.12, top), (0.1, top + 0.03), (0, top + 0.04)], (x, y, 0), segs=18), turned(M, 'chrome', [(0.123, top - 0.16), (0.128, top - 0.15), (0.128, top - 0.1), (0.123, top - 0.09)], (x, y, 0), segs=18)]
    for s in (-1, 1):
        P.append(pipe(M, 'pinklight', [(s * 1.31, 0.2, JD - 0.06), (s * 1.31, 13.9, JD - 0.06)], 0.014))
    P.append(pipe(M, 'pinklight', [(-1.4, 13.99, JD - 0.06), (-5.01, 13.99, JD - 0.06), (-5.01, 19.01, JD - 0.06), (5.01, 19.01, JD - 0.06), (5.01, 13.99, JD - 0.06), (1.4, 13.99, JD - 0.06)], 0.014))
    # two loungers, a low table, a ladder down into the water, a ring buoy
    for x in (-3.6, -2.3):
        P += turn(H.lounger(M, 0, 0, 0), (x, 16.6, JD), 180)
    P += [turned(M, 'shell', [(0, 0), (0.2, 0), (0.05, 0.05), (0.05, 0.36), (0.27, 0.4), (0.27, 0.43), (0, 0.43)], (-2.95, 17.3, JD), segs=30)]
    for s in (-1, 1):
        P.append(pipe(M, 'chrome', [(3.4 + s * 0.24, 18.3, JD), (3.4 + s * 0.24, 18.35, JD + 0.8), (3.4 + s * 0.24, 18.95, JD + 0.85), (3.4 + s * 0.24, 19.12, JD), (3.4 + s * 0.24, 19.12, -1.5)], 0.02, True))
    for k in range(5):
        P.append(bx(M, 'chrome', (0.46, 0.09, 0.025), (3.4, 19.12, JD - 0.25 - k * 0.27), 0.006))
    P += [pipe(M, 'frame', [(4.7, 15.2, JD), (4.7, 15.2, JD + 1.15)], 0.03), at(C.lathe('buoy', [(0.3 + 0.075 * math.cos(a), 0.05 * math.sin(a)) for a in [k * TAU / 16 for k in range(17)]], segs=40, mat=M['pinkfab']), (4.62, 15.2, JD + 0.85), RY(90))]
    # her electric boat, moored alongside: a clinker-smooth white hull, timber deck, one bench, a dark windscreen
    bxx, byy = -3.0, 7.0
    ring = lambda t, w, dz, up: [(bxx + w * math.copysign(abs(math.cos(a)) ** 0.7, math.cos(a)), byy + t, -0.36 + up + (dz * (-abs(math.sin(a)) ** 0.8))) for a in [math.pi * k / 16 for k in range(17)]]
    st = [(-2.4, 0.78, 0.55, 0.42), (-1.6, 0.92, 0.6, 0.4), (0, 0.98, 0.62, 0.4), (1.3, 0.82, 0.58, 0.46), (2.2, 0.48, 0.46, 0.56), (2.75, 0.06, 0.2, 0.68)]
    hull = C.loft('hull', [ring(*s) for s in st], M['shell'], closed=False)
    C.solidify(hull, 0.05)
    P.append(hull)
    P.append(C.mesh_obj('stern', ring(*st[0]), [tuple(range(17))], M['shell']))
    dk = [(bxx + s * w, byy + t, -0.36 + up - 0.03) for t, w, _, up in st for s in (-1, 1)]
    P.append(C.mesh_obj('deck', dk[6:], [(0, 1, 3, 2), (2, 3, 5, 4)], M['softwood']))
    P += [bx(M, 'softwood', (1.5, 3.5, 0.03), (bxx, byy - 0.6, -0.32), 0.004), C.softbox('bench', (1.35, 0.5, 0.2), radius=0.07, step=0.1, mat=M['pinkfab'], loc=(bxx, byy - 1.5, -0.02)), C.softbox('bench', (1.35, 0.16, 0.36), radius=0.06, step=0.1, mat=M['pinkfab'], loc=(bxx, byy - 1.8, 0.2)),
          C.softbox('dash', (1.3, 0.3, 0.34), radius=0.07, step=0.1, mat=M['slate'], loc=(bxx, byy + 0.75, 0.0)), C.mesh_obj('ws', [(bxx - 0.66, byy + 0.8, 0.14), (bxx + 0.66, byy + 0.8, 0.14), (bxx + 0.52, byy + 0.55, 0.5), (bxx - 0.52, byy + 0.55, 0.5)], [(0, 1, 2, 3)], M['pane']),
          pipe(M, 'pinklight', [(bxx - 0.97, byy + 0.4, -0.02), (bxx - 0.99, byy - 0.6, -0.03), (bxx - 0.8, byy - 2.3, 0.0)], 0.01), pipe(M, 'cream', [(bxx + 0.8, byy + 1.3, 0.12), (bxx + 1.2, byy + 1.45, 0.05), (-1.18, 8.5, 0.55)], 0.012, True)]
    P = bake(P)
    return P, "Her jetty on Mirror Lake: loungers, a ladder into the water, the electric boat", {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.8, -0.8, 0.55), 'zoom': 0.9}


def steph_gate():
    M, P = F.Lazy(), []
    for s in (-1, 1):                         # two curved wings, a scanner in each
        pts = [(s * (4.0 + 6.5 * t), 1.6 * t * t) for t in [k / 14 for k in range(15)]]
        h = lambda t: 2.3 - 0.9 * t
        P.append(C.loft('wing', [[(x - 0.18, y, 0), (x + 0.18, y, 0)] if 0 else [(x, y - 0.17, 0), (x, y + 0.17, 0), (x, y + 0.17, h(k / 14) - 0.05), (x, y + 0.1, h(k / 14)), (x, y - 0.1, h(k / 14)), (x, y - 0.17, h(k / 14) - 0.05)] for k, (x, y) in enumerate(pts)], M['shell'], cap_start=True, cap_end=True))
        C.uv_box(P[-1], 1.4)
        P.append(pipe(M, 'pinklight', [(x, y - 0.18, h(k / 14) - 0.16) for k, (x, y) in enumerate(pts)], 0.014))
        P += [bx(M, 'slate', (0.62, 0.62, 2.6), (s * 3.75, 0, 1.3), 0.06), bx(M, 'bluelight', (0.3, 0.02, 0.42), (s * 3.75, -0.315, 1.45), 0.01), turned(M, 'frame', [(0, 0), (0.13, 0), (0.13, 0.05), (0.09, 0.11), (0, 0.13)], (s * 3.75, 0, 2.6), segs=20)]
        P.append(at(letters('S' if s < 0 else '∞', 0.8, M['chrome'], (0, 0, 0), depth=0.02), (s * 5.7, 0.09 - 0.2, 1.15), RX(0)))
        for k in range(15):                   # the leaves, drawn back behind the wings
            P.append(bx(M, 'softwood', (0.05, 0.06, 1.75), (s * (4.4 + k * 0.23), 0.62, 1.05), 0.008))
        for z in (0.16, 1.94):
            P.append(bx(M, 'frame', (3.5, 0.08, 0.07), (s * 6.0, 0.62, z), 0.012))
    P.append(bx(M, 'chrome', (7, 0.06, 0.012), (0, 0.62, 0.05), 0.003))
    P = bake(P)
    return P, "The gate to S.T.E.P.H.A.N.I.E.'s, open", {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.4, -1.0, 0.3), 'zoom': 0.95}


def steph_kennel():
    """the puppy's own little house in the garden: a pod with a round door, a cushion, his bowls and a ball"""
    M, P = F.Lazy(), []
    prof = [(0.0, 0.0), (0.62, 0.0), (0.72, 0.12), (0.74, 0.42), (0.6, 0.78), (0.34, 0.96), (0.0, 1.02)]
    n = 48
    vs, fs, K = [], [], []
    for k in range(25):                       # a smooth pod with the doorway left out of it
        t = k / 24
        i = min(int(t * 6), 5)
        f = t * 6 - i
        (r0, z0), (r1, z1) = prof[i], prof[i + 1]
        f = f if i in (0, 5) else f
        K.append((r0 + (r1 - r0) * f, z0 + (z1 - z0) * f))
    podr = lambda z: next((a[0] + (b[0] - a[0]) * (z - a[1]) / max(b[1] - a[1], 1e-6) for a, b in zip(K, K[1:]) if a[1] <= z <= b[1] and b[1] > a[1]), 0.7)
    for r, z in K:
        vs += [(r * 1.25 * math.cos(j * TAU / n), r * math.sin(j * TAU / n), z) for j in range(n)]
    for k in range(24):
        for j in range(n):
            q = [vs[a] for a in (k * n + j, k * n + (j + 1) % n, (k + 1) * n + (j + 1) % n, (k + 1) * n + j)]
            cx, cy, cz = (sum(p[i] for p in q) / 4 for i in range(3))
            if cy < -0.3 and cx * cx + (cz - 0.42) ** 2 < 0.34 ** 2:
                continue
            fs.append((k * n + j, k * n + (j + 1) % n, (k + 1) * n + (j + 1) % n, (k + 1) * n + j))
    o = C.mesh_obj('pod', vs, fs, M['shell'], smooth=True)
    C.solidify(o, 0.05)
    C.subsurf(o, 1)
    P.append(o)
    P.append(C.tube('trim', [(0.34 * math.cos(a), -podr(0.42 + 0.34 * math.sin(a)) * math.sqrt(max(0, 1 - (0.34 * math.cos(a) / (1.25 * podr(0.42 + 0.34 * math.sin(a)))) ** 2)) + 0.012, 0.42 + 0.34 * math.sin(a)) for a in [k * TAU / 40 for k in range(40)]], radius=0.04, mat=M['softwood'], closed=True, res=3, bevel_res=4))
    P += [C.softbox('cush', (0.95, 0.85, 0.16), radius=0.07, step=0.08, mat=M['pinkfab'], loc=(0, 0.02, 0.12)), pipe(M, 'pinklight', [(0.6 * 1.25 * 1.02 * math.cos(a), 0.615 * math.sin(a), 0.79) for a in [k * TAU / 48 for k in range(49)]], 0.01)]
    for x, m in ((0.95, 'moss'), (1.3, 'bluelight')):
        P += [turned(M, 'chrome', [(0.0, 0.02), (0.09, 0.02), (0.125, 0.1), (0.135, 0.1), (0.16, 0.0), (0, 0)], (x, -0.55, 0), segs=30), turned(M, 'billbark' if m == 'moss' else 'pane', [(0, 0.085), (0.112, 0.08)], (x, -0.55, 0), segs=24)]
    P.append(at(C.lathe('ball', [(0.07 * math.sin(a), -0.07 * math.cos(a)) for a in [k * math.pi / 14 for k in range(15)]], segs=22, mat=M['pinkfab']), (-1.1, -0.7, 0.07)))
    P = bake(P)
    return P, "The puppy's house in the garden", {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.5, -1.0, 0.35), 'zoom': 0.95}


BUILDERS = {'steph_house': steph_house, 'steph_deck1': steph_deck1, 'steph_deck2': steph_deck2, 'money_tree': money_tree, 'steph_jetty': steph_jetty, 'steph_gate': steph_gate, 'steph_kennel': steph_kennel}
if __name__ == '__main__':
    C.run(BUILDERS)
