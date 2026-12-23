"""Inside the Boathouse at Lakeside (src/boathouseIn.js furnishes it; the canoes, oars and kayaks in it are lakeside.py's own). Fronts face -Y; metres.
    .tools/blender.sh -b -t 3 --python tools/interiors/boathouse_in.py -- all | bh_desk ...
"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Vector
import works_in as W
from works_in import D, C, Lz, rb, turned, pipe, at, flat, RX, RY, RZ, TAU, loft, pbr, fab, ring, Z, cyl, beam, bottle
D.MAKE.update({
    'pine': lambda: pbr('bh_pine', asset='Wood049', tint=(.50, .31, .15), mix=.8, rough=.42, normal=.5, size=1024), 'wte': lambda: pbr('bh_white', asset='Wood049', tint=(.88, .87, .82), mix=.92, rough=.45, normal=.35, size=512),
    'bteal': lambda: pbr('bh_teal', asset='Wood049', tint=(.05, .19, .21), mix=.92, rough=.45, normal=.35, size=512), 'jor': fab('bh_orange', (.86, .20, .03)), 'jye': fab('bh_yellow', (.86, .55, .05)), 'jna': fab('bh_navy', (.03, .07, .18)), 'web': lambda: flat('bh_web', (.03, .03, .035), .8)})
R = random.Random(4)


def boards(M, m, w, h, x, y, z, n, t=.022):
    """tongue-and-groove, upright; its front at y"""
    p = w / n
    return [rb(M, m, (p - .004, t, h), (x - w / 2 + p * (i + .5), y + t / 2, z + h / 2), .004) for i in range(n)]


def can(M, x, y, z, r=.05, h=.07, lid='wte', body='wht'):
    return [turned(M, body, [(0, 0), (r * .86, 0), (r, h), (0, h)], (x, y, z), None, 20), turned(M, lid, [(0, h), (r * 1.06, h), (r * 1.06, h + .012), (r * .9, h + .016), (0, h + .016)], (x, y, z), None, 20)]


def book(M, w, d, x, y, z, rz=0):
    P = [rb(M, 'pap', (w / 2 - .01, d, .016), (s * w / 4, 0, .012), .003) for s in (-1, 1)] + [rb(M, 'bteal', (w + .02, d + .02, .006), (0, 0, .003), .002)]
    P += [rb(M, 'blk', (w * .38 * R.uniform(.6, 1), .0025, .001), (s * w / 4 - .01, d / 2 - .04 - i * .024, .0207), 0) for s in (-1, 1) for i in range(9)]
    for o in P: at(o, (x, y, z), RZ(rz))
    return P


def b_desk():
    M, P = Lz(), []
    P += boards(M, 'bteal', 3.0, .86, 0, -.36, .1, 20) + boards(M, 'bteal', .7, .86, 0, 0, .1, 5)[:0] + [rb(M, 'bteal', (3.0, .7, .9), (0, .02, .52), .006), rb(M, 'blk', (2.96, .62, .1), (0, .03, .05), .002), rb(M, 'wte', (3.04, .03, .09), (0, -.378, .92), .006), rb(M, 'pine', (3.2, .86, .05), (0, 0, 1.0), .014)]
    P += [at(Z('BOATS FOR HIRE', .16, 'brs2', M, (0, 0, 0), .008), (0, -.374, .55))]
    P += [rb(M, 'pine', (.012, .012, .012), (0, 0, .9), .001)] + book(M, .5, .34, -.55, -.06, 1.025, 6) + [pipe(M, 'brs2', [(-.2, -.12, 1.035), (-.06, .02, 1.035)], .005)]
    # the bell, the till, a jar of floats, the key board of numbered paddles' tags
    P += [turned(M, 'brs2', [(0, .05), (.02, .05), (.045, .035), (.055, .008), (.058, 0), (.05, 0)], (.15, -.2, 1.032), None, 28), turned(M, 'brs2', [(0, .062), (.007, .062), (.007, .05)], (.15, -.2, 1.03), None, 14), turned(M, 'blk', [(0, 0), (.062, 0), (.062, .008), (0, .008)], (.15, -.2, 1.025), None, 24)]
    P += [rb(M, 'dwd', (.42, .4, .14), (1.05, .05, 1.1), .014), rb(M, 'brs2', (.4, .3, .012), (1.05, -.02, 1.19), .004, RX(24)), rb(M, 'brs2', (.42, .08, .22), (1.05, .2, 1.28), .02)] + [turned(M, 'wht', [(0, .02), (.013, .02), (.015, .012), (.015, 0)], (.92 + i * .066, -.13 + j * .062, 1.155 + j * .028), RX(24), 14) for i in range(5) for j in range(4)] + [turned(M, 'brs2', [(0, .012), (.008, .01), (.008, -.012)], (1.05, -.155, 1.1), RX(90), 14)]
    P += [turned(M, 'b3', [(0, 0), (.07, 0), (.076, .02), (.076, .15), (.055, .175), (.055, .2), (.05, .2), (.05, .172), (.07, .148), (.07, .01), (0, .008)], (.52, .05, 1.025), None, 28)]
    for i in range(16): P.append(C.ico('fl', .019, 2, M[('red', 'wht', 'jye')[i % 3]]) if hasattr(C, 'ico') else turned(M, ('red', 'wht', 'org')[i % 3], [(0, -.019), (.013, -.013), (.019, 0), (.013, .013), (0, .019)], (.52 + R.uniform(-.04, .04), .05 + R.uniform(-.04, .04), 1.052 + (i // 6) * .034), None, 14))
    # a chalkboard with the prices
    P += [rb(M, 'pine', (.62, .03, .5), (-1.2, .1, 1.29), .008, RX(-10)), rb(M, 'blk', (.55, .032, .43), (-1.2, .098, 1.29), .003, RX(-10))]
    for i, (a, b) in enumerate((('ROWBOAT', '$12'), ('CANOE', '$10'), ('KAYAK', '$10'))):
        for s, x in ((a, -1.29), (b, -1.01)): P.append(at(Z(s, .055, 'pap', M, (0, 0, 0), .002), (x, .058 - (.13 - i * .11) * -.17, 1.4 - i * .11), RX(-10)))
    return P, 'hire desk', {}


def b_bait():
    M, P = Lz(), []
    w, d, h = 1.3, .68, 1.98
    P += [rb(M, 'wte', (.04, d, h), (s * (w / 2 - .02), 0, h / 2 + .06), .008) for s in (-1, 1)] + [rb(M, 'wte', (w, d, .26), (0, 0, h - .07), .012), rb(M, 'wte', (w, d, .16), (0, 0, .14), .01), rb(M, 'wte', (w, .03, h), (0, d / 2 - .015, h / 2 + .06), .004), rb(M, 'blk', (w - .1, d - .12, .06), (0, .02, .03), .003), rb(M, 'blk', (w - .2, .01, .08), (0, -d / 2 - .002, .14), .002)]
    P += [at(Z('BAIT & ROOT BEER', .1, 'red', M, (0, 0, 0), .006), (0, -d / 2 - .004, h - .1))] + [rb(M, 'lmp', (.02, .02, 1.45), (s * (w / 2 - .06), -d / 2 + .1, 1.0), .004) for s in (-1, 1)]
    for s in (-1, 1):
        x = s * .3
        P += [rb(M, 'stl', (.035, .04, 1.6), (x + q * .29, -d / 2 - .02, 1.02), .006) for q in (-1, 1)] + [rb(M, 'stl', (.61, .04, .035), (x, -d / 2 - .02, z), .006) for z in (.235, 1.805)] + [rb(M, 'gls', (.55, .008, 1.55), (x, -d / 2 - .02, 1.02), 0), pipe(M, 'stl', [(s * .055, -d / 2 - .04, .8), (s * .055, -d / 2 - .085, .83), (s * .055, -d / 2 - .085, 1.23), (s * .055, -d / 2 - .04, 1.26)], .009)]
    for k, z in enumerate((.26, .66, 1.04, 1.42)):
        P += [pipe(M, 'stl', [(-.59, y, z), (.59, y, z)], .004) for y in (-.26, -.13, 0, .13, .26)] + [pipe(M, 'stl', [(x, -.28, z - .006), (x, .29, z - .006)], .003) for x in (-.55, -.28, 0, .28, .55)]
        for i in range(9 if k > 1 else 8):
            for y in (-.2, -.04):
                x = -.52 + i * (.13 if k > 1 else .148)
                if k > 1: P += bottle(M, 'b1', x, y, z + .005, .24, .032, 'red' if k == 3 else 'brs2')
                elif k == 1: P += can(M, x, y, z + .005, .055, .08, 'grn') + (can(M, x, y, z + .108, .055, .08, 'grn') if (i * 7 + k) % 3 else [])
                else: P += can(M, x, y, z + .005, .062, .13, 'org' if i % 2 else 'blu')
    return P, 'bait and root beer fridge', {}


def b_barrel():
    M, P = Lz(), []
    r = lambda t: .27 + .055 * math.sin(math.pi * t)
    n, L = 22, .82
    B = []
    for i in range(n):
        a0, a1 = i / n * TAU, (i + .965) / n * TAU
        B.append(loft('st', [[(rr * math.cos(a), rr * math.sin(a), t * L - L / 2) for a, rr in ((a0, r(t)), ((a0 + a1) / 2, r(t) * 1.003), (a1, r(t)), (a1, r(t) - .03), (a0, r(t) - .03))] for t in [j / 10 for j in range(11)]], M['wd'], closed=True, smooth=False)); C.uv_box(B[-1], .8)
    for t in (.03, .16, .3, .7, .84, .97): B.append(turned(M, 'zn', [(r(t - .02) + .002, t * L - L / 2 - .018), (r(t - .02) + .005, t * L - L / 2 - .018), (r(t + .02) + .005, t * L - L / 2 + .018), (r(t + .02) + .002, t * L - L / 2 + .018)], (0, 0, 0), None, 44))
    for s in (-1, 1): B += [turned(M, 'wd', [(0, s * (L / 2 - .035)), (r(0) - .02, s * (L / 2 - .035)), (r(0) - .02, s * (L / 2 - .055))] if s > 0 else [(r(0) - .02, -L / 2 + .055), (r(0) - .02, -L / 2 + .035), (0, -L / 2 + .035)], (0, 0, 0), None, 36)]
    for o in B: at(o, (0, 0, 1.02), RX(90))
    P += B + [beam(M, 'dwd', (s * .36, y, 0), (s * .22, y, .8), .07, .07) for s in (-1, 1) for y in (-.26, .26)] + [beam(M, 'dwd', (-.42, y, .72), (.42, y, .72), .07, .09) for y in (-.26, .26)] + [beam(M, 'dwd', (s * .3, -.3, .3), (s * .3, .3, .3), .05, .05) for s in (-1, 1)] + [rb(M, 'pine', (.7, .62, .03), (0, 0, .335), .006)]
    P += [pipe(M, 'brs2', [(0, -.38, .83), (0, -.5, .83), (0, -.52, .81), (0, -.52, .76)], .014), turned(M, 'brs2', [(0, 0), (.02, 0), (.02, .03), (.01, .05), (.01, .08)], (0, -.47, .83), None, 18), rb(M, 'dwd', (.1, .018, .022), (0, -.47, .92), .006), cyl(M, 'brs2', .03, .012, (0, -.385, .83), RX(90))]
    P += [at(Z('ROOT BEER', .085, 'wht', M, (0, 0, 0), .003), (0, -.378, 1.12)), at(Z('HOUSE MADE', .045, 'wht', M, (0, 0, 0), .003), (0, -.378, .99))]
    for i, x in enumerate((-.24, -.12, 0, .13, .25)):
        P += [turned(M, 'b3', [(0, .012), (.03, .012), (.034, .02), (.036, .125), (.04, .125), (.038, .01), (.036, 0), (0, 0)], (x, -.18 + (i % 2) * .12, .35), None, 24), pipe(M, 'b3', [(x + .037, -.18 + (i % 2) * .12, .45), (x + .068, -.18 + (i % 2) * .12, .44), (x + .068, -.18 + (i % 2) * .12, .385), (x + .037, -.18 + (i % 2) * .12, .375)], .006)]
    return P, 'root beer barrel', {}


def b_rods():
    M, P = Lz(), []
    P += [rb(M, 'pine', (2.3, .04, .1), (0, -.02, z), .008) for z in (.42, 1.4)] + [rb(M, 'pine', (2.3, .16, .035), (0, -.08, .42), .006), rb(M, 'pine', (2.3, .1, .03), (0, -.06, 1.4), .006)]
    for i in range(9):
        x = -1.0 + i * .25
        h = 2.0 + .16 * math.sin(i * 2.3)
        P += [turned(M, 'cork', [(0, 0), (.013, 0), (.015, .02), (.012, .1), (.015, .2), (.013, .34), (.008, .36)], (x, -.1, .44), None, 16), pipe(M, ('dkg', 'grn', 'red')[i % 3], [(x, -.1, .78), (x, -.1, .44 + h)], .0045), turned(M, 'stl', [(.0085, .24), (.0165, .25), (.0165, .3), (.0085, .31)], (x, -.1, .44), None, 16)]
        P += [at(turned(M, 'zn', [(0, -.022), (.03, -.022), (.034, -.018), (.022, -.012), (.022, .012), (.034, .018), (.03, .022), (0, .022)], (0, 0, 0), None, 24), (x, -.165, .7), RY(90)), pipe(M, 'stl', [(x + .024, -.165, .7), (x + .045, -.165, .7), (x + .045, -.2, .72)], .004), turned(M, 'blk', [(0, 0), (.008, 0), (.008, .022), (0, .022)], (x + .034, -.2, .72), RY(90), 12)]
        P += [ring(M, 'stl', .011 - k * .0013, .0014, (x, -.114, 1.1 + k * .24), None, 18) for k in range(5)]
    P += [rb(M, 'pine', (1.5, .03, .26), (0, -.02, 2.72), .01), at(Z('LAKE SERENE', .12, 'brs2', M, (0, 0, 0), .006), (0, -.037, 2.72))]
    return P, 'rod rack', {}


def b_jackets():
    M, P = Lz(), []
    P += [rb(M, 'pine', (2.5, .035, .13), (0, -.018, 1.72), .01)]
    for i in range(7):
        x, m = -1.05 + i * .35, ('jor', 'jye', 'jor', 'jna', 'jor', 'jye', 'jor')[i]
        P += [turned(M, 'pine', [(0, 0), (.014, 0), (.012, .07), (.02, .085), (.018, .1), (0, .105)], (x, -.03, 1.72), RX(68), 14)]
        s0 = .9 if i in (3, 5) else 1.0
        def pad(cx, w, z0, z1, y0, n=8):
            S = []
            for k in range(n + 1):
                t = k / n
                ww, dd = w / 2 * (1 - .12 * (2 * t - 1) ** 4), .042 * (math.sin(math.pi * (.06 + .88 * t)) ** .4)
                S.append([(cx + ww * math.copysign(abs(math.cos(a)) ** .45, math.cos(a)), y0 + dd * math.copysign(abs(math.sin(a)) ** .6, math.sin(a)), z0 + (z1 - z0) * t) for a in [q / 18 * TAU for q in range(18)]])
            return loft('pad', S, M[m], closed=True, smooth=True, cap=True) if False else loft('pad', S, M[m], closed=True, smooth=True)
        P += [pad(x, .30 * s0, 1.13, 1.64, -.075), pad(x - .078 * s0, .14 * s0, 1.13, 1.6, -.165), pad(x + .078 * s0, .14 * s0, 1.13, 1.6, -.165)]
        P += [pipe(M, m, [(x + q * .085, -.16, 1.58), (x + q * .09, -.13, 1.68), (x + q * .085, -.08, 1.62)], .02) for q in (-1, 1)] + [rb(M, 'web', (.31 * s0, .008, .032), (x, -.212, z), .002) for z in (1.24, 1.42)] + [rb(M, 'blk', (.05, .018, .044), (x, -.217, z), .004) for z in (1.24, 1.42)]
    return P, 'life jackets on their pegs', {}


def b_trestle():
    """two padded trestles for a canoe on its keel, a pot of varnish, brushes, a lamp clamp; the canoe itself is lk_canoe"""
    M, P = Lz(), []
    for y in (-1.25, 1.25):
        P += [beam(M, 'pine', (s * .52, y + q * .26, 0), (s * .4, y + q * .05, .74), .07, .045) for s in (-1, 1) for q in (-1, 1)] + [beam(M, 'pine', (-.56, y, .74), (.56, y, .74), .09, .09), beam(M, 'pine', (-.47, y, .25), (.47, y, .25), .05, .05)]
        P += [pipe(M, 'jna', [(-.5, y, .79), (-.25, y, .765), (0, y, .757), (.25, y, .765), (.5, y, .79)], .032)] + [rb(M, 'pine', (.05, .09, .2), (s * .53, y, .87), .008) for s in (-1, 1)]
    P += [turned(M, 'zn', [(0, 0), (.055, 0), (.055, .12), (.058, .122), (.052, .122), (.052, .09), (0, .09)], (.75, .1, 0), None, 26), rb(M, 'wd', (.03, .012, .12), (.75, .1, .15), .004, RX(18)), rb(M, 'cork', (.032, .02, .05), (.75, .115, .09), .004, RX(18))]
    return P, 'varnishing trestles', {}


BUILDERS = {'bh_' + n[2:]: f for n, f in list(globals().items()) if n.startswith('b_') and callable(f) and f.__module__ == __name__}
if __name__ == '__main__':
    C.run(BUILDERS)
