"""The police helicopter that comes at four stars (REQUESTS.md: "4 helicopter and tactical"). A light single-turbine machine on skids, our own design and markings.
    .tools/blender.sh -b -t 3 --python tools/city/policeheli.py -- po_heli po_rotor po_tail
Nose toward -Y, skids on z 0. The rotors are their own models, centred on their hubs, so src/heli.js can turn them:
the main hub sits at (0, 0, 2.98), the tail hub at (-.17, 6.62, 2.12), its axle along X.
"""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy
import fortgear as G
from fortgear import F, C, ST, box, at, flat, pipe, turned, RX, RY, RZ, TAU, Matrix, Vector, print_, fin

F.Lazy.MAKE.update({
    'pnavy': lambda: C.pbr('po_navy', asset='Metal032', tint=(.012, .022, .058), mix=.96, rough=.28, metal=.1, normal=.12, coat=.6),
    'pwhite': lambda: C.pbr('po_white', asset='Metal032', tint=(.80, .81, .82), mix=.96, rough=.3, metal=.05, normal=.12, coat=.6),
    'pgold': lambda: flat('po_gold', (.80, .56, .14), .35, metal=.6),
    'pblade': lambda: C.pbr('po_blade', asset='Metal032', tint=(.05, .052, .056), mix=.93, rough=.6, metal=.1, normal=.3),
})
# (y, half width, z bottom, z top, squareness)
S = [(-2.72, .05, 1.0, 1.08, 2.0), (-2.62, .34, .82, 1.26, 2.1), (-2.3, .62, .66, 1.55, 2.2), (-1.8, .82, .56, 1.92, 2.35), (-1.1, .94, .5, 2.22, 2.6), (-.3, .97, .48, 2.3, 2.8), (.7, .95, .5, 2.28, 2.8), (1.35, .8, .66, 2.22, 2.5), (1.95, .52, 1.08, 2.1, 2.2), (2.5, .29, 1.46, 2.02, 2.0), (3.4, .22, 1.58, 1.99, 2.0), (6.3, .13, 1.76, 2.02, 2.0), (6.5, .03, 1.84, 1.95, 2.0)]


def at_y(y):
    for A, B in zip(S, S[1:]):
        if A[0] <= y <= B[0]:
            t = (y - A[0]) / (B[0] - A[0])
            t = t * t * (3 - 2 * t) if A[0] > -1.2 and A[0] < 2.6 else t
            return tuple(a + (b - a) * t for a, b in zip(A, B))
    return S[-1]


def skin(y, deg, e=0.0):
    _, w, a, b, n = at_y(y)
    q, c, h = math.radians(deg), (a + b) / 2, (b - a) / 2
    f = lambda v: math.copysign(abs(v) ** (2 / n), v)
    return ((w + e) * f(math.cos(q)), y, c + (h + e) * f(math.sin(q)))


def patch(m, M, y0, y1, a0, a1, s, e=.01, ny=16, na=14):
    """a panel lying on the skin; a0/a1 = angles from the side (0) to the roof (90), numbers or functions of y"""
    g = lambda a, y: a(y) if callable(a) else a
    rows = []
    for i in range(ny + 1):
        y, r = y0 + (y1 - y0) * i / ny, []
        for j in range(na + 1):
            p = skin(y, g(a0, y) + (g(a1, y) - g(a0, y)) * j / na, e)
            r.append((s * p[0], p[1], p[2]))
        rows.append(r)
    return C.loft('pt', rows if s > 0 else [r[::-1] for r in rows], M[m], closed=False)


def seam(M, P, m, y0, y1, a0, a1, s, r=.012, n=14):
    g = lambda a, y: a(y) if callable(a) else a
    q = [skin(y0, g(a0, y0) + (g(a1, y0) - g(a0, y0)) * k / n, .012) for k in range(n)]
    q += [skin(y0 + (y1 - y0) * k / n, g(a1, y0 + (y1 - y0) * k / n), .012) for k in range(n)]
    q += [skin(y1, g(a1, y1) + (g(a0, y1) - g(a1, y1)) * k / n, .012) for k in range(n)]
    q += [skin(y1 + (y0 - y1) * k / n, g(a0, y1 + (y0 - y1) * k / n), .012) for k in range(n)]
    P.append(C.poly_tube('sm', [(s * x, y, z) for x, y, z in q], r, M[m], sides=6))


def po_heli():
    """a light police helicopter on skids: bubble nose, four doors, searchlight, camera ball, tail boom and fins (rotors separate)"""
    M, P = F.Lazy(), []
    ys = []
    for A, B in zip(S, S[1:]):
        k = max(2, int((B[0] - A[0]) / .11))
        ys += [A[0] + (B[0] - A[0]) * i / k for i in range(k)]
    ys.append(S[-1][0])
    P.append(C.loft('fu', [[skin(y, 360 * j / 56) for j in range(56)] for y in ys], M['pnavy'], cap_start=True, cap_end=True, uv=.6))
    for s in (-1, 1):
        # the white sweep down each side and along the boom
        P.append(patch('pwhite', M, -2.3, 2.2, lambda y: -30 + 5 * y, lambda y: -8 + 3 * y, s, .006, 40, 6))
        P.append(patch('pgold', M, -2.3, 2.2, lambda y: -7 + 3 * y, lambda y: -4 + 3 * y, s, .007, 40, 2))
        P.append(patch('pwhite', M, 2.6, 6.2, -14, 22, s, .005, 24, 4))
        # windscreen half, roof light, chin window, front and rear door glass
        for y0, y1, a0, a1 in ((-2.42, -1.22, lambda y: 6 + 9 * (y + 2.42), 86), (-1.12, -.5, 63, 84), (-2.5, -1.95, -62, -26), (-1.02, -.16, 5, 52), (-.02, .86, 5, 52)):
            P.append(patch('jglass', M, y0, y1, a0, a1, s, .012))
            seam(M, P, 'gun', y0, y1, a0, a1, s, .014)
        for y0, y1 in ((-1.1, -.1), (-.06, .95)):
            seam(M, P, 'gun', y0, y1, -54, 58, s, .007)
        for y in (-.3, .74):
            p = skin(y, -3, .012)
            box(M, 'gun', (.03, .17, .045), (s * (p[0] + .012), y, p[2]), .012)
        for y in (-1.04, 0.0):
            for d in (-36, 30):
                p = skin(y, d, .01)
                box(M, 'gun', (.03, .06, .08), (s * p[0], y, p[2]), .008)
        # skids: a long tube turned up at the front, a tread on it, two bowed cross tubes, a step
        P.append(C.poly_tube('sk', [(s * 1.12, -2.5, .36), (s * 1.12, -2.38, .2), (s * 1.12, -2.15, .08), (s * 1.12, -1.8, .045), (s * 1.12, 1.55, .045), (s * 1.12, 1.62, .05)], .045, M['gun'], sides=14, closed=False))
        box(M, 'pblade', (.07, 2.6, .02), (s * 1.12, -.2, .012), .004)
        P.append(C.poly_tube('stp', [(s * .8, -.72, .5), (s * 1.02, -.72, .38), (s * 1.2, -.72, .38), (s * 1.2, .1, .38), (s * 1.02, .1, .38), (s * .8, .1, .5)], .018, M['gun'], sides=10, closed=False))
        box(M, 'pblade', (.16, .8, .02), (s * 1.12, -.31, .39), .006)
        # engine air intakes, exhaust side vents
        P.append(at(turned(M, 'gun', [(0, -.02), (.12, -.02), (.13, .03), (.155, .03), (.165, 0)], segs=26), (s * .42, -.38, 2.5), RX(90)))
        for k in range(5):
            box(M, 'gun', (.012, .05, .16), (s * .5, .3 + k * .09, 2.48), .004)
        # tail plane with its end plates
        P.append(C.loft('tp', [[(s * x, 5.35 + yy * c, 1.9 + zz) for yy, zz in ((-.24, 0), (-.16, .03), (0, .034), (.24, .006), (.24, -.006), (0, -.03), (-.16, -.027))] for x, c in ((.1, 1), (1.02, .86), (1.05, .7))], M['pnavy'], cap_end=True))
        P.append(C.loft('ep', [[(s * (1.05 + xx), 5.4 + yy * c + (z - 1.9) * .35, z) for xx, yy in ((0, -.24), (.014, -.1), (.012, .12), (0, .24), (-.012, .12), (-.014, -.1))] for z, c in ((1.6, .5), (1.66, .8), (1.9, 1), (2.3, .8), (2.36, .5))], M['pwhite'], cap_start=True, cap_end=True))
        # words and the badge
        P.append(at(print_(M, 'POLICE', .27, (0, 0, 0), m='pnavy'), (s * .235, 4.05, 1.79), RZ(90 * s) @ RZ(-1.8 * s)))
        T = Matrix.Translation((s * .985, .43, 1.02)) @ RZ(90 * s) @ RX(90)
        star = [(.2 * (1 if k % 2 == 0 else .46) * math.sin(TAU * k / 12), .2 * (1 if k % 2 == 0 else .46) * math.cos(TAU * k / 12)) for k in range(12)]
        P.append(at(C.loft('st', [[(x * c, y * c, z) for x, y in star] for z, c in ((0, 1), (.012, .96), (.02, .3))], M['pgold'], cap_end=True, smooth=False), (0, 0, 0), T))
        P.append(at(C.tube('rg', [(.215 * math.cos(TAU * k / 32), .215 * math.sin(TAU * k / 32), .004) for k in range(32)], radius=.012, mat=M['pgold'], res=2, bevel_res=2, closed=True), (0, 0, 0), T))
        # position lamps, landing lamps
        P.append(turned(M, 'redt' if s < 0 else 'lampg', [(0, .04), (.03, .03), (.035, 0)], (s * 1.07, 5.1, 1.95), RX(90), 14))
        P.append(turned(M, 'lampg', [(0, .03), (.07, .02), (.085, 0), (.085, -.05)], (s * .26, -2.42, .74), RX(70), 20))
    for y in (-1.25, 1.0):
        P.append(C.poly_tube('xt', [(-1.12, y, .05), (-1.06, y, .22), (-.8, y, .44), (-.4, y, .5), (.4, y, .5), (.8, y, .44), (1.06, y, .22), (1.12, y, .05)], .038, M['gun'], sides=14, closed=False))
    # cabin seen through the glass: floor, panel, two pilots' seats, a bench
    # engine deck, cowl, mast, exhaust
    P.append(C.loft('dk', [[(w * math.copysign(abs(math.cos(q)) ** .75, math.cos(q)), y, 2.16 + h * max(-.15, math.copysign(abs(math.sin(q)) ** .75, math.sin(q)))) for q in [TAU * j / 40 for j in range(40)]] for y, w, h in ((-1.0, .02, .02), (-.86, .26, .26), (-.5, .46, .48), (.2, .5, .56), (1.1, .46, .5), (1.8, .34, .34), (2.3, .2, .12), (2.42, .02, .02))], M['pnavy'], uv=.6))
    P.append(at(turned(M, 'gun', [(.13, -.3), (.135, .1), (.15, .16), (.13, .165), (.11, 0), (0, -.1)], segs=26), (0, 1.75, 2.5), RX(-68)))
    P.append(turned(M, 'gun', [(.16, 0), (.12, .06), (.07, .1), (.06, .34), (.11, .36), (.12, .42), (0, .44)], (0, 0, 2.58), segs=26))
    P.append(pipe(M, 'gun', [(0, 1.05, 2.68), (0, 1.05, 2.96), (0, 1.5, 3.04)], .012))
    # belly: searchlight on its yoke, camera ball in front, wire cutters, aerials
    P.append(turned(M, 'gun', [(0, .3), (.12, .29), (.18, .2), (.2, 0), (.185, 0)], (.52, .05, .3), RX(118), 28)); P.append(turned(M, 'lampg', [(0, .02), (.12, .015), (.185, 0)], (.52, .03, .29), RX(118) @ RX(180), 24))
    for x in (.3, .74):
        box(M, 'gun', (.02, .05, .3), (x, .1, .42), .004)
    box(M, 'gun', (.48, .06, .03), (.52, .1, .56), .006)
    P.append(turned(M, 'gun', [(0, 0), (.1, .02), (.17, .1), (.185, .18), (.15, .27), (.09, .32), (.09, .42)], (0, -2.0, .24), segs=28)); P.append(turned(M, 'lampg', [(0, .01), (.06, .008), (.07, 0)], (0, -2.18, .42), RX(98), 20))
    P.append(C.poly_tube('wc', [(0, -1.5, 2.06), (0, -1.62, 2.32), (0, -1.28, 2.2)], .014, M['gun'], sides=8, closed=False))
    for y, z, h in ((3.0, 2.0, .34), (4.4, 2.0, .26)):
        P.append(C.loft('ae', [[(a * .012, y + b * .05 + (k * .12), z + h * k) for a, b in ((0, -1), (1, 0), (0, 1), (-1, 0))] for k in (0, 1)], M['pwhite'], cap_end=True, smooth=False))
    # fins at the end of the boom, the tail skid
    P.append(C.loft('fn', [[(xx, y0 + yy * c, z) for xx, yy in ((0, -.5), (.04, -.25), (.036, .15), (.006, .5), (-.006, .5), (-.036, .15), (-.04, -.25))] for z, y0, c in ((1.0, 6.95, .42), (1.06, 6.9, .5), (1.88, 6.35, .82), (2.75, 6.95, .56), (2.8, 7.0, .46))], M['pwhite'], cap_start=True, cap_end=True))
    P.append(C.poly_tube('ts', [(0, 6.3, 1.72), (0, 6.9, .92), (0, 7.2, .86)], .018, M['gun'], sides=8, closed=False))
    P.append(at(turned(M, 'gun', [(0, .17), (.05, .165), (.075, .1), (.08, 0)], segs=18), (0, 6.62, 2.12), RY(-90)))
    P.append(turned(M, 'redt', [(0, .07), (.035, .05), (.045, 0)], (0, 7.0, 2.8), None, 14))
    return fin(M, P, 'police helicopter (rotors separate)', dir=(-.8, -1.0, .35), zoom=.95)


def blades(M, P, n, R0, R1, c, droop, th=.022, tip='pgold'):
    for k in range(n):
        a = RZ(360 * k / n + 20)
        N = 18
        sec = lambda g, q=1: [(x * c * g, z * g * q) for x, z in ((-.28, 0), (-.16, th / c), (.16, th * .8 / c), (.72, 0), (.16, -th * .6 / c), (-.16, -th * .8 / c))]
        line = lambda r: -droop * ((r - R0) / (R1 - R0)) ** 2
        P.append(at(C.loft('bl', [[(x, r, line(r) + z) for x, z in sec(.9 if i < N else .6)] for i, r in ((i, R0 + (R1 - R0) * i / N) for i in range(N + 1))], M['pblade'], cap_start=True, cap_end=True), (0, 0, 0), a))
        P.append(at(C.loft('bt', [[(x, r, line(r) + z) for x, z in sec(.93, 1.15)] for r in (R1 - .34, R1 - .12)], M[tip]), (0, 0, 0), a))


def po_rotor():
    """the main rotor, three blades drooping a little, centred on its hub"""
    M, P = F.Lazy(), []
    P.append(turned(M, 'gun', [(0, -.12), (.09, -.12), (.1, -.04), (.2, -.02), (.21, .05), (.1, .08), (.08, .17), (0, .19)], (0, 0, 0), segs=28))
    for k in range(3):
        a = RZ(120 * k + 20)
        P.append(at(pipe(M, 'gun', [(0, .1, 0), (0, .62, 0)], .042), (0, 0, 0), a))
        P.append(at(pipe(M, 'gun', [(.1, .12, -.26), (.09, .46, -.02)], .011), (0, 0, 0), a))
        ST.add('gun', (.13, .24, .05), (0, .6, 0), .012, a)
    blades(M, P, 3, .62, 5.1, .36, .16)
    return fin(M, P, 'main rotor')


def po_tail():
    """the tail rotor, two blades, turning in the Y-Z plane"""
    M, P = F.Lazy(), []
    P.append(turned(M, 'gun', [(0, -.05), (.06, -.05), (.07, .03), (0, .06)], (0, 0, 0), segs=20))
    blades(M, P, 2, .06, .92, .17, 0.0, .012, 'redt')
    for p in P:
        p.matrix_world = RY(90) @ p.matrix_world
    return fin(M, P, 'tail rotor')


if __name__ == '__main__':
    C.run({f.__name__: f for f in (po_heli, po_rotor, po_tail)})
