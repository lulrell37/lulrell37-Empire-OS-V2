"""Inside the car dealerships (src/showroomIn.js furnishes them). Fronts face -Y; metres; origin on the floor in the middle
(hanging pieces: their lowest point; wall pieces: their back is +Y).
    .tools/blender.sh -b -t 3 --python tools/interiors/showroom.py -- all | sh_desk sh_wheels ...
"""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import night_in as N
from night_in import (D, C, Lz, rb, turned, pipe, at, flat, glow, RX, RY, RZ, TAU, softbox, T, cyl, V, ME, WD, LE, GL)
from mathutils import Matrix
D.MAKE.update({
    'shw': lambda: flat('sh_solid_white', (.84, .84, .82), .18, coat=.6), 'shg': lambda: flat('sh_solid_grey', (.12, .125, .135), .3, coat=.3), 'shbr': ME('sh_brushed', (.62, .63, .65), .3),
    'shline': GL('sh_line', (.96, .97, 1.0), (.94, .97, 1.0), 2.6), 'shwarm': GL('sh_warmline', (1.0, .84, .55), (1.0, .72, .38), 2.0),
    **{f'chip{i}': (lambda c=c, i=i: flat(f'sh_chip{i}', c, .1, metal=.35, coat=1.0)) for i, c in enumerate([(.80, .44, .0), (.46, .008, .012), (.006, .042, .19), (.21, .43, .012), (.69, .083, .012), (.81, .8, .76), (.004, .004, .006), (.32, .36, .4), (.056, .014, .146), (.012, .029, .125), (.79, .21, .34), (.28, .55, .42)])},
})


def wheel(M, P, X, style, rim, r=.36, w=.25):
    """a road wheel, its face to -Y: tyre with shoulders and tread blocks, a dished rim, spokes with a chamfer, a disc and caliper behind"""
    R = r * .74
    Q = X @ RX(90)
    P.append(at(C.lathe('ty', [(R, -w * .45), (R + .02, -w / 2), (r - .03, -w / 2), (r - .006, -w * .41), (r, -w * .3), (r, w * .3), (r - .006, w * .41), (r - .03, w / 2), (R + .02, w / 2), (R, w * .45)], segs=72, mat=M['rub']), (0, 0, 0), Q))
    for k in range(48):
        for s in (-1, 1):
            P.append(at(rb(M, 'rub', (.030, .012, w * .30), (0, 0, 0), .003), (0, 0, 0), Q @ RZ(k * 7.5 + s * 1.9) @ Matrix.Translation((0, r + .001, s * w * .22)) @ RY(s * 18)))
    o = C.lathe('ri', [(R + .004, w * .47), (R - .008, w * .49), (R - .022, w * .44), (R - .034, w * .1), (R - .034, -w * .44)], segs=72, mat=M[rim], cap=False)
    C.solidify(o, .005)
    P.append(at(o, (0, 0, 0), Q))
    n = (5, 10, 7, 20, 6)[style % 5]
    wd = (.075, .03, .05, .014, .07)[style % 5]
    for k in range(n):
        for s in ((-1, 1) if style % 5 in (0, 2) else (0,)):
            rings = []
            for j in range(9):
                u = j / 8
                rr = .05 + (R - .075) * u + .02 * u
                half = wd * (.62 - .3 * math.sin(math.pi * u * .9)) / (2 if s else 1)
                a = s * (.05 + .16 * u) + (.18 * u if style % 5 == 1 else 0)
                c, d = math.cos(a), math.sin(a)
                z = w * (.36 + .10 * u * u)
                rings.append([(rr * c - e * half * d, rr * d + e * half * c, z + dz) for e, dz in ((-1, -.03), (-1, -.006), (-.55, 0), (.55, 0), (1, -.006), (1, -.03))])
            P.append(at(C.loft('sp', rings, M[rim], smooth=False), (0, 0, 0), Q @ RZ(360 * k / n)))
    P.append(at(cyl(M, rim, .062, .05, (0, 0, w * .32), 32, .008), (0, 0, 0), Q))
    P.append(at(cyl(M, 'gun', .03, .01, (0, 0, w * .32 + .046), 28, .003), (0, 0, 0), Q))
    for k in range(5):
        P.append(at(cyl(M, 'chr', .0085, .014, (.045 * math.cos(TAU * k / 5), .045 * math.sin(TAU * k / 5), w * .32 + .046), 6, .002), (0, 0, 0), Q))
    P.append(at(cyl(M, 'shbr', R * .82, .02, (0, 0, -w * .1), 56, .002), (0, 0, 0), Q))


def b_turn():
    """the turntable the best car stands on: a stone-topped disc, a brushed edge, a lit ring at the floor"""
    M = Lz()
    P = [turned(M, 'shg', [(0, 0), (2.92, 0), (2.92, .055), (0, .055)], (0, 0, 0), None, 128), turned(M, 'mrb', [(0, .06), (2.9, .06), (2.93, .075), (2.93, .10), (2.915, .112), (0, .112)], (0, 0, .02), None, 128),
         turned(M, 'shbr', [(2.935, .078), (2.955, .082), (2.955, .118), (2.935, .122)], (0, 0, 0), None, 128), turned(M, 'shline', [(2.925, .02), (2.95, .022), (2.95, .048), (2.925, .05)], (0, 0, 0), None, 128)]
    P += [turned(M, 'shbr', [(r, .1325), (r + .012, .1335), (r + .024, .1325)], (0, 0, 0), None, 128) for r in (1.2, 2.2)]
    return P, 'the turntable', {}


def b_desk():
    """the reception: a long curved counter, fluted oak under a white solid top, a lit shadow line, a raised shelf, a screen behind"""
    M = Lz()
    P, R, a0 = [], 4.2, .46
    arc = lambda r, n=36, z=0.0, e=0: [(r * math.sin(-a0 - e + (2 * a0 + 2 * e) * k / n), R - r * math.cos(-a0 - e + (2 * a0 + 2 * e) * k / n), z) for k in range(n + 1)]
    def slab(m, r0, r1, z0, z1, e=0.0, b=.012):
        rings = []
        for p, q in zip(arc(r1, e=e), arc(r0, e=e)):
            rings.append([(p[0], p[1], z0 + b), (p[0] + (q[0] - p[0]) * .02, p[1] + (q[1] - p[1]) * .02, z0), (q[0], q[1], z0), (q[0], q[1], z1), (p[0] + (q[0] - p[0]) * .02, p[1] + (q[1] - p[1]) * .02, z1), (p[0], p[1], z1 - b)])
        P.append(C.loft('sl', rings, M[m], cap_start=True, cap_end=True, smooth=False))
    slab('shg', R - .55, R - .02, 0, .1)
    slab('wal', R - .52, R + .02, .13, .98)
    slab('shwarm', R - .4, R + .005, .1, .128)
    slab('shw', R - .62, R + .09, .98, 1.03, .015)
    slab('shw', R - .16, R + .09, 1.13, 1.165, .015)
    slab('gls2', R - .02, R + .0, 1.03, 1.13)
    for k in range(97):
        t = -a0 + 2 * a0 * (k + .5) / 97
        P.append(at(softbox('fl', (.022, .03, .82), .009, .05, M['wal'], loc=(0, 0, 0)), (0, 0, 0), Matrix.Translation(((R + .03) * math.sin(t), R - (R + .03) * math.cos(t), .555)) @ RZ(math.degrees(t))))
    for x in (-.85, .75):
        P += [rb(M, 'blkm', (.56, .02, .34), (x, .32, 1.36), .008), rb(M, 'scr', (.53, .003, .31), (x, .332, 1.36), .0), rb(M, 'blkm', (.05, .03, .2), (x, .315, 1.13), .006), cyl(M, 'blkm', .11, .012, (x, .32, 1.03), 36, .004),
              rb(M, 'blkm', (.42, .13, .014), (x, .5, 1.038), .004), softbox('ms', (.06, .1, .03), .014, .02, M['blkm'], loc=(x + .3, .5, 1.045))]
    P += [rb(M, 'pap', (.21, .29, .012), (-.05 + .02 * k, .34 + .01 * k, 1.037 + .012 * k), .001) for k in range(3)] + [turned(M, 'shw', [(0, 0), (.05, 0), (.062, .02), (.075, .2), (.07, .2), (.055, .03), (0, .025)], (1.45, .2, 1.03), None, 36)]
    for k in range(9):                 # white orchids in it
        a = k * 2.4
        P.append(pipe(M, 'grn', [(1.45, .2, 1.06), (1.45 + .05 * math.cos(a), .2 + .05 * math.sin(a), 1.32), (1.45 + .16 * math.cos(a), .2 + .16 * math.sin(a), 1.5 + .03 * (k % 3))], .004))
        for j in range(5):
            P.append(at(softbox('pt', (.05, .034, .008), .004, .012, M['wht'], loc=(.022, 0, 0)), (1.45 + .16 * math.cos(a), .2 + .16 * math.sin(a), 1.5 + .03 * (k % 3)), RZ(72 * j) @ RY(-24)))
    return P, 'the reception desk', {}


def b_plaque():
    """the stand beside each car: a weighted foot, a slim post, a tilted glass panel with its lit edge and the printed sheet inside"""
    M = Lz()
    X = Matrix.Translation((0, 0, 1.08)) @ RX(-28)
    P = [cyl(M, 'shbr', .17, .016, (0, 0, 0), 56, .005), cyl(M, 'shbr', .022, 1.05, (0, .03, .012), 28, .003)]
    P += [at(rb(M, 'blkm', (.44, .02, .32), (0, 0, 0), .008), (0, 0, 0), X), at(rb(M, 'pap', (.40, .003, .28), (0, -.0112, 0), .0), (0, 0, 0), X), at(rb(M, 'gls', (.43, .005, .31), (0, -.016, 0), .002), (0, 0, 0), X), at(rb(M, 'shwarm', (.42, .012, .006), (0, 0, -.163), .001), (0, 0, 0), X)]
    P += [at(rb(M, 'shg', (w, .001, h), (x, -.0132, z), .0), (0, 0, 0), X) for w, h, x, z in ((.24, .028, -.06, .10), (.16, .010, -.10, .068), (.34, .002, 0, .05), *[(.13, .008, -.105, .03 - .022 * k) for k in range(6)], *[(.08, .008, .12, .03 - .022 * k) for k in range(6)])]
    return P, 'the price stand', {}


def b_chips():
    """the paint wall: twelve curved sample panels like little bonnets in a walnut frame, a lit line over them"""
    M = Lz()
    P = [rb(M, 'wal', (3.3, .06, 2.2), (0, .03, 1.35), .01), rb(M, 'shg', (3.16, .012, 2.06), (0, -.004, 1.35), .004), rb(M, 'shwarm', (3.1, .02, .02), (0, -.03, 2.42), .004), rb(M, 'wal', (3.3, .09, .05), (0, -.02, 2.45), .006)]
    for i in range(12):
        x, z = -1.17 + (i % 4) * .78, 2.02 - (i // 4) * .64
        rings = []
        for a in range(15):
            u = -1 + 2 * a / 14
            rings.append([(x + u * .33, -.05 - .10 * (1 - u * u) * (1 - .35 * v * v) - .012 * max(0, 1 - abs(abs(u) - .45) * 9), z + v * .25) for v in [-1 + 2 * b / 12 for b in range(13)]])
        g = C.loft('ch', rings, M[f'chip{i}'], closed=False)
        C.solidify(g, .006)
        P += [g, rb(M, 'shbr', (.2, .004, .035), (x, -.012, z - .285), .002)]
        P += [rb(M, 'shbr', (.02, .06, .02), (x + s * .3, -.03, z), .002) for s in (-1, 1)]
    return P, 'the paint wall', {}


def b_wheels():
    """six wheels on a dark wall panel, each on its own lit peg"""
    M = Lz()
    P = [rb(M, 'shg', (3.3, .06, 2.2), (0, .03, 1.35), .01), rb(M, 'shline', (3.2, .02, .02), (0, -.012, 2.42), .004)]
    for i, (st, rim) in enumerate(((0, 'chr'), (1, 'gun'), (3, 'gold'), (2, 'gun'), (4, 'shbr'), (1, 'chr'))):
        x, z = -1.06 + (i % 3) * 1.06, 1.87 - (i // 3) * 1.02
        P.append(rb(M, 'shbr', (.05, .12, .05), (x, -.05, z), .006))
        P.append(at(turned(M, 'shwarm', [(.40, 0), (.415, .004), (.43, 0)], (0, 0, 0), None, 72), (x, -.004, z), RX(90)))
        wheel(M, P, Matrix.Translation((x, -.19, z)), st, rim)
    return P, 'the wheel wall', {}


def b_halo():
    """a big ring of light over a car: a slim aluminium channel, the lit face below, three wires up"""
    M = Lz()
    prof = lambda r0, r1, z0, z1: [(r0, z0), (r1, z0), (r1, z1), (r0, z1), (r0, z0)]
    P = [turned(M, 'shbr', prof(1.72, 1.80, .012, .07), (0, 0, 0), None, 96), turned(M, 'shline', prof(1.73, 1.79, .0, .013), (0, 0, 0), None, 96)]
    P += [pipe(M, 'shbr', [(1.76 * math.cos(TAU * k / 3), 1.76 * math.sin(TAU * k / 3), .07), (.1 * math.cos(TAU * k / 3), .1 * math.sin(TAU * k / 3), 1.4)], .003) for k in range(3)] + [cyl(M, 'shbr', .13, .04, (0, 0, 1.39), 40, .008)]
    return P, 'the ring light', {}


def b_engine():
    """a V8 on a stand by the wall: block, heads, ribbed covers, intake trumpets, headers, pulleys and belt"""
    M = Lz()
    P = [rb(M, 'shg', (1.1, .8, .5), (0, 0, .25), .02), rb(M, 'shline', (1.04, .01, .012), (0, -.402, .06), .002)]
    Z = .98
    P += [softbox('bl', (.62, .34, .34), .03, .05, M['shbr'], loc=(0, 0, Z - .06)), softbox('pn', (.5, .26, .16), .04, .04, M['gun'], loc=(.03, 0, Z - .3))]
    for s in (-1, 1):
        X = Matrix.Translation((0, 0, Z)) @ RX(s * 45)
        P += [at(softbox('hd', (.6, .2, .16), .02, .04, M['shbr'], loc=(0, 0, .24)), (0, 0, 0), X), at(softbox('cv', (.56, .17, .08), .03, .03, M['red'], loc=(0, 0, .35)), (0, 0, 0), X)]
        P += [at(rb(M, 'shbr', (.5, .008, .012), (0, -.055 + .018 * k, .393), .002), (0, 0, 0), X) for k in range(7)]
        for k in range(4):
            x = -.21 + k * .14
            P += [at(pipe(M, 'gold', [(x, -s * -.10, .22), (x, -s * -.19, .20), (x + .02, -s * -.25, .10), (.1 + .02 * k, -s * -.24, -.06)], .021), (0, 0, 0), X), at(cyl(M, 'blkm', .012, .06, (x, 0, .39), 14, .002), (0, 0, 0), X)]
            P.append(turned(M, 'chr', [(.030, 0), (.030, .10), (.036, .14), (.050, .165), (.053, .163), (.040, .135), (.034, .10), (.034, 0)], (x + s * .02, s * .055, Z + .16), RX(-s * 10), 32))
    for y, z, r in ((0, Z - .12, .1), (-.13, Z + .06, .055), (.13, Z + .08, .06), (0, Z + .14, .05)):
        P.append(at(turned(M, 'gun', [(0, 0), (r, 0), (r, .01), (r - .01, .016), (r - .01, .03), (r, .036), (r, .046), (0, .046)], (0, 0, 0), None, 40), (-.33, y, z), RY(-90)))
    B = [(0, Z - .225), (-.16, Z - .0), (-.185, Z + .07), (-.12, Z + .12), (0, Z + .195), (.12, Z + .145), (.195, Z + .08), (.16, Z + .0)]
    P.append(C.poly_tube('belt', [(-.352, y, z) for y, z in B], .008, M['rub'], closed=True))
    P += [pipe(M, 'blkm', [(sx * .25, sy * .3, .5), (sx * .22, sy * .12, Z - .22)], .02) for sx in (-1, 1) for sy in (-1, 1)]
    return P, 'the engine on show', {}


def b_sign():
    """the word on the wall behind reception, lit from behind"""
    M = Lz()
    P = [T(M, 'SHOWROOM', .34, 'shw', (0, -.05, .2), None, None, .03, 1.25), rb(M, 'shwarm', (2.6, .012, .012), (0, -.012, -.06), .002), rb(M, 'shbr', (2.66, .03, .03), (0, .012, -.06), .004)]
    return P, 'the wall sign', {}


BUILDERS = {'sh_' + n[2:]: f for n, f in list(globals().items()) if n.startswith('b_') and callable(f) and f.__module__ == __name__}
if __name__ == '__main__':
    C.run(BUILDERS)
