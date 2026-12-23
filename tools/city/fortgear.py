"""Fort Empire's vehicles, obstacle course, rifle range and field camp (src/fortPlan.js places them; the buildings are in fort.py).
    .tools/blender.sh -b -t 3 --python tools/city/fortgear.py -- ft_truck ft_wall
Vehicles: nose toward -Y, wheels on z 0. Course pieces run along Y (he comes from +Y). Our own markings: a gold keep on green, no real army's.
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy
import works as W
from civic import F, C, ST, box, at, flat, glow, letters, pipe, turned, RX, RY, RZ, TAU, Matrix, Vector
from schools import bake
from airport import quad, under
from port import beam, sheet, print_, rails, stair

OLIVE = (0.2, 0.22, 0.105)
F.Lazy.MAKE.update({
    'olive': lambda: C.pbr('fort_olive', asset='Metal032', tint=OLIVE, mix=0.93, rough=0.7, metal=0.0, normal=0.35),
    'olived': lambda: C.pbr('fort_olive_dark', asset='Metal032', tint=(0.095, 0.108, 0.055), mix=0.93, rough=0.75, metal=0.0, normal=0.35),
    'canvas': lambda: C.pbr('fort_canvas', asset='Fabric026', tint=(0.27, 0.27, 0.155), mix=0.9, rough=0.95, normal=1.0),
    'canvast': lambda: C.pbr('fort_canvas_tan', asset='Fabric026', tint=(0.44, 0.37, 0.24), mix=0.88, rough=0.95, normal=1.0),
    'tread': lambda: C.pbr('fort_tyre', asset='Concrete034', tint=(0.028, 0.028, 0.03), mix=0.92, rough=0.95, normal=0.8),
    'gun': lambda: C.pbr('fort_gunmetal', asset='Metal032', tint=(0.035, 0.037, 0.04), mix=0.9, rough=0.42, metal=0.7, normal=0.3),
    'stock': lambda: C.pbr('fort_walnut', asset='Wood049', tint=(0.27, 0.13, 0.06), mix=0.6, rough=0.4, normal=0.6, coat=0.2),
    'timber': lambda: C.pbr('fort_timber', asset='Wood051', tint=(0.44, 0.37, 0.28), mix=0.88, rough=0.85, normal=1.2),
    'logs': lambda: C.pbr('fort_log', asset='Wood051', tint=(0.33, 0.27, 0.2), mix=0.88, rough=0.9, normal=1.5),
    'ply': lambda: C.pbr('fort_ply', asset='Wood049', tint=(0.56, 0.42, 0.25), mix=0.7, rough=0.75, normal=0.6),
    'hemp': lambda: C.pbr('fort_hemp', asset='Fabric026', tint=(0.5, 0.39, 0.23), mix=0.85, rough=0.95, normal=1.6),
    'mud': lambda: C.pbr('fort_mud', asset='Asphalt010', tint=(0.2, 0.135, 0.075), mix=0.85, rough=0.55, normal=1.6),
    'sandy': lambda: C.pbr('fort_sand', asset='Asphalt010', tint=(0.52, 0.42, 0.28), mix=0.85, rough=1.0, normal=1.0),
    'bag': lambda: C.pbr('fort_sandbag', asset='Fabric026', tint=(0.42, 0.35, 0.23), mix=0.85, rough=1.0, normal=1.4),
    'keep': lambda: flat('fort_gold', (0.72, 0.47, 0.1), 0.45, metal=0.3),
    'white': lambda: flat('fort_white', (0.82, 0.82, 0.78), 0.6),
    'redt': lambda: flat('fort_red', (0.6, 0.05, 0.03), 0.6),
    'lampg': lambda: flat('fort_lamp', (0.75, 0.78, 0.78), 0.12, metal=0.4),
})
KEEP = ({'origin': (0, 0, 0)}, {'_keep_origin': True, '_keep_z': True})


def fin(M, P, desc, **cam):
    o = bake([p for p in P if p] + ST.build(M)); ST.by.clear()
    return o, desc, *KEEP, cam or {'dir': (-0.75, -1.0, 0.42), 'zoom': 0.95}


def prism(M, m, prof, hw, bev=0.05, x=0.0, top=None):
    """a plate-built body: the side outline (y, z) drawn across X, its long edges chamfered; top = half-width at the highest point (tumblehome)"""
    cy, cz = sum(p[0] for p in prof) / len(prof), sum(p[1] for p in prof) / len(prof)
    sy, sz = max(p[0] for p in prof) - min(p[0] for p in prof), max(p[1] for p in prof) - min(p[1] for p in prof)
    z0, z1 = min(p[1] for p in prof), max(p[1] for p in prof)
    wide = lambda z: hw if top is None else hw + (top - hw) * (z - z0) / (z1 - z0)
    rings = []
    for s, k in ((-1, 1), (-1, 0), (1, 0), (1, 1)):
        rings.append([(x + s * (wide(z) - (0 if k else bev)), cy + (y - cy) * (1 - 2 * bev * k / sy), cz + (z - cz) * (1 - 2 * bev * k / sz)) for y, z in prof])
    return C.loft('pr', rings, M[m], cap_start=True, cap_end=True, smooth=False, uv=0.6)


def wheel(M, P, x, y, r=0.55, w=0.36, lugs=26, m='olive'):
    """a cross-country tyre: rounded carcass, chevron lugs round the tread, a dished steel rim with its nuts"""
    s, t = (1 if x > 0 else -1), w / 2
    P.append(turned(M, 'tread', [(r * .54, -t * .75), (r * .62, -t), (r * .84, -t), (r * .95, -t * .8), (r * .965, 0), (r * .95, t * .8), (r * .84, t), (r * .62, t), (r * .54, t * .75)], (x, y, r), RY(90), 36))
    for k in range(lugs):
        for e in (-1, 1):
            ST.add('tread', (t * .98, .065 * r / .55, .05), (0, 0, 0), .008, Matrix.Translation((x + e * t * .5, y, r)) @ RX(360 * (k + (.5 if e > 0 else 0)) / lugs) @ Matrix.Translation((0, 0, r * .965)) @ RZ(e * 24), .5)
    P.append(turned(M, m, [(0, t * .34), (r * .2, t * .34), (r * .23, t * .1), (r * .4, 0), (r * .5, t * .55), (r * .575, t * .8), (r * .575, -t * .8)], (x, y, r), RY(90 * s), 28))
    P.append(turned(M, 'olived', [(0, t * .95), (r * .12, t * .9), (r * .14, t * .34)], (x, y, r), RY(90 * s), 18))
    for k in range(8):
        a = TAU * k / 8
        P.append(turned(M, 'gun', [(0, .03), (.02, .03), (.02, 0)], (x + s * t * .14, y + r * .31 * math.cos(a), r + r * .31 * math.sin(a)), RY(90 * s), 6))


def crest(M, P, loc, r=.22, rz=0.0, rx=90):
    """the fort's mark: a gold keep with three battlements in a ring"""
    T = Matrix.Translation(loc) @ RZ(rz) @ RX(rx)
    P.append(at(C.tube('cr', [(r * math.cos(TAU * k / 32), r * math.sin(TAU * k / 32), 0) for k in range(32)], radius=r * .055, mat=M['keep'], res=2, bevel_res=2, closed=True), (0, 0, 0), T))
    for cx, cy, w, h in ((0, -.12, .74, .5), (-.29, .24, .16, .26), (0, .24, .16, .26), (.29, .24, .16, .26), (0, -.42, .98, .12)):
        ST.add('keep', (w * r, h * r, .012), (cx * r, cy * r, 0), .003, T, .5)
    ST.add('olived', (.2 * r, .3 * r, .02), (0, -.21 * r, 0), .003, T, .5)


def lamp(M, P, x, y, z, r=.1, s=-1, m='lampg'):
    P.append(turned(M, 'olived', [(0, 0), (r * 1.15, 0), (r * 1.2, .05), (r * 1.1, .12), (0, .14)], (x, y - s * .1, z), RX(90 * -s), 22))
    P.append(turned(M, m, [(0, .03), (r * .7, .022), (r, 0)], (x, y + s * .0, z), RX(90 * -s) @ RX(180) if False else RX(90 if s < 0 else -90), 22))


def glass(M, P, pts):
    P.append(quad(M, 'jglass', pts))


def cabglass(M, P, prof, hw):
    pass


def ft_truck():
    """a six-wheel cargo truck, 8.0 m: a slab-sided cab with a split screen, a bed with bows and a canvas cover, spare wheel, ladder, tow hooks"""
    M, P = F.Lazy(), []
    for s in (-1, 1):
        beam('olived', (s * .42, -3.7, .92), (s * .42, 3.85, .92), .1, .26, .015)
        for y in (-2.75, 1.35, 2.72):
            wheel(M, P, s * .98, y, .6, .4)
    for y in (-2.75, 1.35, 2.72):
        P.append(pipe(M, 'olived', [(-.9, y, .6), (.9, y, .6)], .085))
        P.append(turned(M, 'olived', [(0, -.2), (.2, -.14), (.24, 0), (.2, .14), (0, .2)], (0, y, .6), RX(90), 20))
        for s in (-1, 1):
            for q in range(5):
                box(M, 'gun', (.09, 1.0 - q * .17, .022), (s * .55, y, .72 + q * .026), 0.0)
    P.append(pipe(M, 'olived', [(0, -1.9, .85), (0, 2.6, .62)], .06))
    # cab: bonnet, screen, roof, all plates
    P.append(prism(M, 'olive', [(-3.98, .95), (-3.98, 1.62), (-3.86, 1.78), (-2.55, 1.86), (-2.55, .95)], .92, .05))
    P.append(prism(M, 'olive', [(-2.56, .95), (-2.56, 1.86), (-2.34, 2.62), (-1.28, 2.66), (-1.24, .95)], 1.18, .05))
    for s in (-1, 1):                                              # wings over the front wheels, steps, tanks
        P.append(C.loft('wg', [[(s * (.98 + e), -2.75 + q[0], q[1]) for q in ((-.98, .98), (-.9, 1.24), (-.62, 1.42), (.62, 1.42), (.86, 1.2), (.9, .95))] for e in (-.24, .26)], M['olive'], closed=False, smooth=False))
        ob = P[-1]; C.solidify(ob, .03, 0)
        glass(M, P, [(s * 1.187, -2.32, 1.86), (s * 1.187, -2.13, 2.48), (s * 1.187, -1.42, 2.5), (s * 1.187, -1.42, 1.86)][::(1 if s < 0 else -1)])
        box(M, 'olived', (.02, .02, 1.5), (s * 1.186, -2.42, 1.75), 0.0)
        box(M, 'olived', (.02, .02, 1.5), (s * 1.186, -1.36, 1.75), 0.0)
        box(M, 'gun', (.03, .16, .035), (s * 1.2, -1.54, 1.68), .008)
        P.append(pipe(M, 'gun', [(s * 1.14, -2.4, 1.95), (s * 1.46, -2.5, 2.0), (s * 1.46, -2.5, 2.42)], .014))
        P.append(C.softbox('mr', (.05, .2, .34), radius=.02, step=.08, mat=M['olived'], loc=(s * 1.46, -2.5, 2.22)))
        box(M, 'gun', (.3, .5, .04), (s * 1.12, -1.75, .62), .01)
        for e in (-.2, .2):
            beam('gun', (s * 1.2, -1.75 + e, .62), (s * 1.1, -1.75 + e, .95), .025, .025, 0.0)
        P.append(turned(M, 'olive', [(0, -.42), (.24, -.42), (.27, -.38), (.27, .38), (.24, .42), (0, .42)], (s * .98, -.55, .82), RX(90), 26))
        for e in (-.24, .24):
            P.append(C.tube('st', [(s * .98 + .278 * math.cos(q), -.55 + e, .82 + .278 * math.sin(q)) for q in [TAU * j / 20 for j in range(20)]], radius=.012, mat=M['gun'], res=1, bevel_res=1, closed=True))
        lamp(M, P, s * .68, -4.02, 1.36, .115)
        box(M, 'amber', (.13, .04, .08), (s * .68, -4.0, 1.62), .01)
        P.append(C.tube('hk', [(s * .5, -4.1, .86), (s * .5, -4.3, .86), (s * .5, -4.33, .78), (s * .5, -4.22, .74)], radius=.026, mat=M['redt'], res=3, bevel_res=2))
    for x in (-.5, .5):                                            # split screen with its wipers
        q = [(x - .46, -2.548, 1.93), (x + .46, -2.548, 1.93), (x + .46, -2.36, 2.54), (x - .46, -2.36, 2.54)]
        glass(M, P, q)
        P.append(C.poly_tube('wf', [(a, b - .01, c) for a, b, c in q], .02, M['olived']))
        P.append(pipe(M, 'gun', [(x - .1, -2.58, 1.92), (x + .12, -2.5, 2.2)], .008))
    box(M, 'olived', (2.3, .2, .28), (0, -4.08, .84), .04)
    for k in range(9):
        box(M, 'gun', (.045, .05, .5), (-.4 + k * .1, -3.985, 1.36), .008)
    P.append(pipe(M, 'gun', [(1.0, -1.12, 1.0), (1.0, -1.12, 2.75), (1.0, -1.0, 2.9)], .06))
    P.append(turned(M, 'olive', [(0, 0), (.13, 0), (.13, .4), (.2, .44), (.2, .6), (0, .64)], (-1.0, -1.1, 1.9), segs=22))
    # the bed: planked sides with stakes, drop tail, five bows under canvas laced along its hem
    box(M, 'olive', (2.4, 4.85, .1), (0, 1.42, 1.32), .02)
    for y in (-.8, .4, 1.4, 2.4, 3.6):
        box(M, 'olived', (2.3, .1, .16), (0, y, 1.2), .01)
    for s in (-1, 1):
        for z in range(3):
            box(M, 'olive', (.045, 4.85, .19), (s * 1.2, 1.42, 1.48 + z * .205), .012)
        for k in range(6):
            box(M, 'olived', (.05, .08, .72), (s * 1.24, -.9 + k * .93, 1.66), .01)
        box(M, 'tail', (.16, .04, .1), (s * .95, 3.93, 1.0), .01)
        P.append(C.loft('mf', [[(s * .98 + e, 3.35, .35), (s * .98 + e, 3.3, 1.1)] for e in (-.24, .24)], M['tread'], closed=False)); C.solidify(P[-1], .015, 0)
    for y in (-1.0, 3.84):
        for z in range(3):
            box(M, 'olive', (2.36, .045, .19), (0, y, 1.48 + z * .205), .012)
    N, r = 27, random.Random(3)
    def arch(y, k=1.0, z0=1.98):
        o = []
        for i in range(N):
            a = math.pi * i / (N - 1)
            x, z = -1.24 * math.copysign(abs(math.cos(a)) ** .42, math.cos(a)), 1.22 * max(0.0, math.sin(a)) ** .5
            o.append((x * (.985 + .015 * k), y, z0 + z * (.955 + .045 * k)))
        return o
    ys = [-1.02 + 4.88 * j / 40 for j in range(41)]
    P.append(C.loft('cv', [arch(y, math.cos((y + 1.02) / 4.88 * 4 * TAU) * .5 + .5) for y in ys], M['canvas'], closed=False, uv=.5))
    for y, sgn in ((-1.02, 1), (3.86, -1)):
        P.append(C.loft('ce', [arch(y), [(x * .97, y + sgn * .02, z - .12 if z > 2.2 else z) for x, _, z in arch(y)]], M['canvas'], closed=False))
    P.append(C.loft('cf', [[(x, -.99, z) for x, _, z in arch(-1.02)], [(x * .001, -.99, 2.0) for x, _, z in arch(0)]], M['canvas'], closed=False)); C.solidify(P[-1], .012, 0)
    P.append(C.loft('cb', [[(x * .97, 3.7, z - .02) for x, _, z in arch(0)], [(x * .001, 3.7, 2.0) for x, _, z in arch(0)]], M['olived'], closed=False)); C.solidify(P[-1], .012, 0)
    for s in (-1, 1):
        for k in range(24):
            y = -.9 + k * .2
            P.append(pipe(M, 'hemp', [(s * 1.255, y, 2.07), (s * 1.268, y + .1, 1.92), (s * 1.255, y + .2, 2.07)], .006))
        crest(M, P, (s * 1.19, -1.85, 1.33), .15, 90 * s)
    crest(M, P, (0, -3.93, 1.72), .1, 0, 60) if False else None
    P.append(at(print_(M, 'FE 207', .17, (0, 0, 0), m='white'), (0, -4.19, .86)))
    P.append(at(print_(M, 'FE 207', .17, (0, 0, 0), m='white'), (0, 3.87, 1.66), RZ(180)))
    P.append(pipe(M, 'gun', [(0, 3.85, .92), (0, 4.06, .92)], .05))
    return fin(M, P, 'fort cargo truck')


def ft_jeep():
    """an open scout car, 4.4 m: flat wings, slotted grille, folded screen frame, roll bar, seats, jerrican, whip aerial"""
    M, P = F.Lazy(), []
    for s in (-1, 1):
        beam('olived', (s * .36, -2.0, .55), (s * .36, 2.1, .55), .07, .14, .01)
        for y in (-1.42, 1.3):
            wheel(M, P, s * .76, y, .42, .26, 22)
    for y in (-1.42, 1.3):
        P.append(pipe(M, 'olived', [(-.7, y, .42), (.7, y, .42)], .055))
        P.append(turned(M, 'olived', [(0, -.14), (.13, -.1), (.16, 0), (.13, .1), (0, .14)], (.12, y, .42), RX(90), 18))
    P.append(prism(M, 'olive', [(-2.02, .62), (-2.02, 1.06), (-1.9, 1.13), (-.62, 1.2), (-.62, .62)], .55, .03))
    # tub: floor, sides dipping at the doors, back
    box(M, 'olive', (1.5, 2.7, .05), (0, .72, .62), .01)
    for s in (-1, 1):
        side = [(-.62, .6), (-.62, 1.2), (-.42, 1.2), (-.3, .86), (.45, .86), (.6, 1.16), (2.08, 1.16), (2.08, .6)]
        rows = [[(s * .76, y, z) for y, z in side], [(s * .72, y, z) for y, z in side]]
        P.append(C.loft('sd', rows, M['olive'], cap_start=False, smooth=False))
        for x in (.76, .72):
            for q in (side[:4] + [(-.3, .6)], [(-.3, .6), (-.3, .86), (.45, .86), (.45, .6)], [(.45, .6), (.45, .86), (.6, 1.16), (2.08, 1.16), (2.08, .6)]):
                o = quad(M, 'olive', [(s * x, y, z) for y, z in q])
                C.solidify(o, .006, 0); P.append(o)
        P.append(C.loft('wg', [[(s * (.55 + e), y, z) for y, z in ((-2.0, .84), (-1.93, .98), (-.92, .98), (-.62, .7))] for e in (0, .33)], M['olive'], closed=False, smooth=False)); C.solidify(P[-1], .025, 0)
        P.append(C.loft('wr', [[(s * (.74 + e), 1.3 + .56 * math.cos(a), .5 + .5 * math.sin(a)) for a in [math.radians(8 + 164 * k / 14) for k in range(15)]] for e in (0, .16)], M['olive'], closed=False)); C.solidify(P[-1], .02, 0)
        lamp(M, P, s * .4, -2.05, .9, .095)
        box(M, 'amber', (.1, .03, .06), (s * .72, -2.0, .9), .008)
        box(M, 'tail', (.1, .03, .08), (s * .62, 2.1, .95), .008)
        crest(M, P, (s * .768, 1.6, .99), .1, 90 * s)
        P.append(pipe(M, 'gun', [(s * .74, -.52, 1.2), (s * .92, -.56, 1.26)], .01))
        P.append(turned(M, 'jglass', [(0, .012), (.07, .01), (.075, 0)], (s * .95, -.55, 1.29), RX(-90), 18))
        # seats: canvas over a tube frame
        for y in ((.12,) if s < 0 else (.12,)):
            P.append(C.softbox('sc', (.5, .5, .12), radius=.05, step=.06, mat=M['canvas'], loc=(s * .36, y, .94)))
            P.append(at(C.softbox('sb', (.5, .1, .52), radius=.045, step=.06, mat=M['canvas']), (s * .36, y + .3, 1.2), RX(-12)))
            for e in (-.23, .23):
                P.append(pipe(M, 'olived', [(s * .36 + e, y - .22, .65), (s * .36 + e, y - .22, .87), (s * .36 + e, y + .24, .87), (s * .36 + e, y + .37, 1.44)], .014))
    P.append(C.softbox('rs', (1.1, .42, .12), radius=.05, step=.07, mat=M['canvas'], loc=(0, 1.32, 1.02)))
    P.append(at(C.softbox('rb', (1.1, .1, .42), radius=.045, step=.07, mat=M['canvas']), (0, 1.6, 1.24), RX(-10)))
    for k in range(7):
        box(M, 'gun', (.055, .03, .34), (-.27 + k * .09, -2.03, .88), .012)
    box(M, 'olived', (1.6, .12, .16), (0, -2.14, .56), .02)
    box(M, 'olived', (1.5, .1, .14), (0, 2.16, .56), .02)
    # the screen in its frame, the dash, wheel, levers
    q = [(-.68, -.6, 1.2), (.68, -.6, 1.2), (.66, -.42, 1.72), (-.66, -.42, 1.72)]
    P.append(C.poly_tube('wf', q, .024, M['olive']))
    P.append(pipe(M, 'olive', [(0, -.6, 1.2), (0, -.42, 1.72)], .016))
    glass(M, P, [(x * .97, y, z) for x, y, z in q])
    box(M, 'olive', (1.44, .06, .24), (0, -.56, 1.06), .01)
    for x in (.2, .34, .48):
        P.append(turned(M, 'gun', [(0, .012), (.045, .012), (.055, 0)], (x, -.53, 1.08), RX(-90), 18))
    c = Vector((.36, -.22, 1.2))
    P.append(at(C.tube('sw', [(.19 * math.cos(TAU * k / 28), .19 * math.sin(TAU * k / 28), 0) for k in range(28)], radius=.013, mat=M['gun'], res=2, bevel_res=2, closed=True), c, RX(62)))
    for k in range(3):
        a = TAU * k / 3 + .5
        P.append(at(pipe(M, 'gun', [(0, 0, 0), (.19 * math.cos(a), .19 * math.sin(a), 0)], .009), c, RX(62)))
    P.append(pipe(M, 'gun', [c, (.36, -.55, 1.02)], .018))
    for x, h in ((.02, .36), (.1, .24)):
        P.append(pipe(M, 'gun', [(x, .02, .65), (x, .08, .65 + h)], .01)); P.append(turned(M, 'gun', [(0, .03), (.02, .015), (0, -.02)], (x, .085, .66 + h), segs=12))
    P.append(C.tube('rb', [(-.7, 1.02, 1.12), (-.7, 1.02, 1.68), (-.62, 1.02, 1.82), (.62, 1.02, 1.82), (.7, 1.02, 1.68), (.7, 1.02, 1.12)], radius=.028, mat=M['olive'], res=4, bevel_res=3))
    for s in (-1, 1):
        P.append(pipe(M, 'olive', [(s * .62, 1.02, 1.78), (s * .62, 1.85, 1.16)], .022))
    # behind: the spare, a jerrican, the aerial
    wm = len(P); wheel(M, P, .0001, 0, .4, .22, 20)
    st = [p for p in P[wm:]]
    for p in st:
        at(p, (.2, 2.28, .92), Matrix.Translation((0, 0, 0)) @ RZ(90) @ Matrix.Translation((0, 0, -.4)))
    P.append(C.softbox('jc', (.34, .16, .46), radius=.03, step=.06, mat=M['olive'], loc=(-.45, 2.24, .95)))
    for e in (-.08, 0, .08):
        P.append(pipe(M, 'olive', [(-.45 + e, 2.2, 1.17), (-.45 + e, 2.2, 1.22), (-.45 + e, 2.28, 1.22), (-.45 + e, 2.28, 1.17)], .009))
    P.append(C.tube('ae', [(-.66, 1.98, 1.16), (-.66, 2.0, 2.0), (-.66, 2.12, 2.9)], radius=.006, mat=M['gun'], res=6, bevel_res=1))
    P.append(at(print_(M, 'FE 31', .11, (0, 0, 0), m='white'), (0, -2.21, .56)))
    return fin(M, P, 'fort scout car')


def ft_apc():
    """an eight-wheel carrier, 7.4 m: sloped plates, periscopes, hatches, a small unarmed lookout cupola, side bins, rear doors"""
    M, P = F.Lazy(), []
    for s in (-1, 1):
        for y in (-2.45, -1.2, 1.0, 2.25):
            wheel(M, P, s * 1.2, y, .56, .38)
            P.append(pipe(M, 'olived', [(s * .8, y, .56), (s * 1.1, y, .56)], .08))
    P.append(prism(M, 'olive', [(-3.72, 1.12), (-3.2, .52), (3.3, .52), (3.6, .98), (3.6, 1.12)], .92, .04))
    up = [(-3.72, 1.12), (-2.2, 1.78), (-1.7, 2.12), (3.35, 2.12), (3.6, 1.12)]
    lo, hi = 1.42, 1.02
    rings = [[(s * ((lo + (hi - lo) * (z - 1.12)) - b), y * (1 - .004 * k), z) for y, z in up] for s, b, k in ((-1, 0, 1), (-1, .05, 0), (1, .05, 0), (1, 0, 1))]
    P.append(C.loft('hl', rings, M['olive'], cap_start=True, cap_end=True, smooth=False, uv=.6))
    for s in (-1, 1):
        box(M, 'olived', (.5, 6.3, .05), (s * 1.18, -.05, 1.14), .01)
        for y in (-2.45, -1.2, 1.0, 2.25):
            P.append(C.loft('ar', [[(s * (1.42 + e), y + .7 * math.cos(a), .56 + .62 * math.sin(a)) for a in [math.radians(20 + 140 * k / 12) for k in range(13)]] for e in (-.34, .02)], M['olive'], closed=False)); C.solidify(P[-1], .02, 0)
        for y, l in ((-.05, .8), (1.65, .5), (3.0, .7)):
            box(M, 'olive', (.16, l, .4), (s * 1.38, y, 1.42), .02)
            for e in (-1, 1):
                box(M, 'gun', (.02, .06, .05), (s * 1.468, y + e * l * .3, 1.55), .006)
        lamp(M, P, s * .78, -3.5, 1.38, .1); P.append(C.tube('lg', [(s * .66, -3.42, 1.24), (s * .66, -3.66, 1.3), (s * .66, -3.62, 1.52), (s * .9, -3.62, 1.52), (s * .9, -3.66, 1.3), (s * .9, -3.42, 1.24)], radius=.013, mat=M['olived'], res=2, bevel_res=1))
        box(M, 'tail', (.14, .04, .1), (s * 1.15, 3.6, 1.25), .01)
        P.append(C.tube('tw', [(s * .6, -3.5, .92), (s * .6, -3.72, .92), (s * .6, -3.76, .84), (s * .6, -3.64, .8)], radius=.03, mat=M['redt'], res=3, bevel_res=2))
        crest(M, P, (s * 1.245, .75, 1.72), .2, 90 * s, 68)
        for k in range(3):
            box(M, 'gun', (.16, .04, .04), (s * 1.3, 2.4, 1.3 + k * .24 if k else 1.3), .008)
    # driver's hatch and periscopes, engine louvres, cupola, roof hatches, rear doors, aerials
    for x in (-.45, .45):
        P.append(at(turned(M, 'olive', [(0, .06), (.27, .06), (.3, .03), (.3, 0)], segs=30), (x, -1.55, 2.13)))
        for k in range(3):
            P.append(at(C.rbox('pp', (.2, .1, .1), (0, .33, .05), M['olived'], bev=.012), (x, -1.55, 2.12), RZ(180 + (k - 1) * 42)))
            P.append(at(C.rbox('pg', (.15, .012, .05), (0, .385, .06), M['jglass'], bev=0), (x, -1.55, 2.12), RZ(180 + (k - 1) * 42)))
    for k in range(9):
        T = Matrix.Translation((.0, -2.9 + k * .085, 1.52 + k * .037)) @ RX(24)
        ST.add('olived', (1.1, .05, .03), (0, 0, 0), .006, T, .5)
    P.append(turned(M, 'olive', [(0, .5), (.3, .5), (.36, .46), (.44, .1), (.52, .05), (.54, 0)], (0, .15, 2.12), segs=36))
    for k in range(6):
        a = TAU * k / 6
        P.append(at(C.rbox('cw', (.2, .03, .12), (0, -.41, .3), M['jglass'], bev=.004), (0, .15, 2.12), RZ(math.degrees(a)) @ RX(-10) if False else RZ(math.degrees(a))))
    P.append(turned(M, 'olived', [(0, .08), (.24, .08), (.27, .05), (.27, 0)], (0, .15, 2.62), segs=30))
    for x in (-.45, .45):
        box(M, 'olive', (.74, 1.3, .06), (x, 2.2, 2.15), .02)
        for y in (1.75, 2.65):
            P.append(pipe(M, 'gun', [(x - .34, y, 2.2), (x - .2, y, 2.2)], .025))
        P.append(C.softbox('dr', (.72, .06, 1.2), radius=.02, step=.15, mat=M['olive'], loc=(x * .86, 3.57, 1.42), ))
        P[-1].matrix_basis = Matrix.Translation((0, 3.5, 1.42)) @ RX(12) @ Matrix.Translation((0, -3.5, -1.42)) @ P[-1].matrix_basis
        P.append(pipe(M, 'gun', [(x * .3, 3.6, 1.2), (x * .3, 3.66, 1.24), (x * .3, 3.6, 1.55)], .014))
    for x in (-.9, .9):
        P.append(turned(M, 'olived', [(0, .12), (.03, .1), (.045, 0)], (x, 3.0, 2.12), segs=12))
        P.append(C.tube('ae', [(x, 3.0, 2.2), (x, 3.03, 3.2), (x, 3.2, 4.3)], radius=.007, mat=M['gun'], res=6, bevel_res=1))
    beam('timber', (-1.0, 3.2, 2.26), (1.0, 3.2, 2.26), .11, .11, .02)
    P.append(at(print_(M, 'FE 512', .2, (0, 0, 0), m='white'), (0, -3.44, 1.2), RX(-48) if False else RX(0)))
    P.append(at(print_(M, '512', .3, (0, 0, 0), m='white'), (0, 3.7, .84), RZ(180)))
    return fin(M, P, 'fort eight-wheel carrier')


def ft_heli():
    """a twin-engine transport helicopter, 13.4 m: a lofted cabin, glazed nose, sliding doors, wheeled struts, four blades drooping at rest, canted tail rotor"""
    M, P = F.Lazy(), []
    # (y, half width, z bottom, z top, squareness)
    S = [(-4.55, .06, 1.12, 1.2, 2.0), (-4.42, .42, .86, 1.42, 2.1), (-4.0, .78, .66, 1.72, 2.3), (-3.4, .98, .54, 2.16, 2.6), (-2.7, 1.12, .48, 2.46, 3.0), (-1.6, 1.18, .46, 2.52, 3.4), (1.2, 1.18, .46, 2.52, 3.4), (2.1, 1.05, .6, 2.5, 3.0), (3.0, .74, .98, 2.42, 2.6), (4.2, .44, 1.42, 2.3, 2.3), (6.6, .27, 1.76, 2.22, 2.1), (7.6, .2, 1.88, 2.2, 2.0), (7.8, .02, 2.0, 2.06, 2.0)]
    def ring(y, w, a, b, n, k=1.0, e=0.0):
        c, h = (a + b) / 2, (b - a) / 2
        o = []
        for j in range(44):
            q = TAU * j / 44
            o.append(((w + e) * math.copysign(abs(math.cos(q)) ** (2 / n), math.cos(q)), y, c + (h + e) * math.copysign(abs(math.sin(q)) ** (2 / n), math.sin(q))))
        return o
    fine = []
    for A, B in zip(S, S[1:]):
        for t in (0, .5):
            fine.append(tuple(a + (b - a) * t for a, b in zip(A, B)))
    fine.append(S[-1])
    P.append(C.loft('fu', [ring(*s) for s in fine], M['olive'], cap_start=True, cap_end=True, uv=.6))
    def at_y(y):
        for A, B in zip(S, S[1:]):
            if A[0] <= y <= B[0]:
                t = (y - A[0]) / (B[0] - A[0]); return tuple(a + (b - a) * t for a, b in zip(A, B))
    def patch(m, y0, y1, a0, a1, s, e=.012, ny=8, na=10, th=0):
        rows = []
        for i in range(ny + 1):
            y = y0 + (y1 - y0) * i / ny
            _, w, a, b, n = at_y(y)
            c, h, r = (a + b) / 2, (b - a) / 2, []
            for j in range(na + 1):
                q = math.radians(a0(y) + (a1(y) - a0(y)) * j / na if callable(a0) else a0 + (a1 - a0) * j / na)
                r.append((s * (w + e) * abs(math.cos(q)) ** (2 / n) * (1 if math.cos(q) >= 0 else -1), y, c + (h + e) * math.copysign(abs(math.sin(q)) ** (2 / n), math.sin(q))))
            rows.append(r)
        return C.loft('pt', rows, M[m], closed=False)
    def trim(m, y0, y1, a0, a1, s, r=.018):
        q = []
        o = patch(m, y0, y1, a0, a1, s, .012)
        v = [tuple(x.co) for x in o.data.vertices]; bpy.data.objects.remove(o)
        nn = 11; g = [v[i * nn:(i + 1) * nn] for i in range(9)] if len(v) == 99 else None
        if not g:
            return
        q = g[0] + [k[-1] for k in g[1:]] + g[-1][::-1][1:] + [k[0] for k in g[::-1]][1:-1]
        P.append(C.poly_tube('tr', q, r, M[m], sides=6))
    for s in (-1, 1):                                              # screens, chin windows, crew doors' and cabin doors' glass
        for y0, y1, a0, a1 in ((-3.98, -3.02, 24, 84), (-4.3, -3.6, -52, -16), (-2.86, -2.12, 6, 52), (-1.2, -.3, 8, 44), (.1, 1.0, 8, 44)):
            P.append(patch('jglass', y0, y1, a0, a1, s)); trim('olived', y0, y1, a0, a1, s)
        for y0, y1 in ((-2.98, -1.98), (-1.42, 1.32)):
            trim('olived', y0, y1, -58, 56, s, .01)
        for z in (.62, 1.75):
            P.append(pipe(M, 'gun', [(s * 1.2, -1.4, z), (s * 1.2, 2.3, z)], .02))
        box(M, 'gun', (.03, .2, .05), (s * 1.205, -1.25, 1.32), .01)
        # engines: intake, cowl, exhaust
        P.append(at(C.loft('en', [[(r * math.cos(q) * 1.1, y, r * math.sin(q)) for q in [TAU * j / 28 for j in range(28)]] for y, r in ((-1.5, .2), (-1.52, .29), (-1.4, .33), (.2, .36), (1.3, .33), (1.9, .26), (2.0, .25), (2.0, .2), (1.6, .19))], M['olive'], uv=.6), (s * .66, 0, 2.72)))
        P.append(at(turned(M, 'gun', [(0, 0), (.21, .0)], segs=24), (s * .66, -1.44, 2.72), RX(90)))
        P.append(at(turned(M, 'cast', [(.2, 0), (.235, .0), (.24, .32), (.21, .34), (.19, .1)], segs=26), (s * .7, 1.92, 2.72), RX(-90) @ RY(s * 14)))
        P.append(at(turned(M, 'jblack', [(0, 0), (.2, 0)], segs=20), (s * .7, 1.8, 2.72), RX(-90)))
        # main struts and wheels
        P.append(pipe(M, 'olive', [(s * .95, -.2, .8), (s * 1.42, -.55, .42)], .06)); P.append(pipe(M, 'lampg', [(s * 1.12, -.35, 1.35), (s * 1.42, -.55, .45)], .035)); P.append(pipe(M, 'olive', [(s * 1.1, -.3, 1.42), (s * 1.27, -.45, .9)], .055))
        wheel(M, P, s * 1.52, -.56, .33, .2, 1 + 0, 'white')
        # stabiliser
        P.append(C.loft('sf', [[(s * x, 6.95 + yy * c, 1.98 + zz * c) for yy, zz in ((-.36, 0), (-.25, .05), (0, .055), (.36, .01), (.36, -.01), (0, -.05), (-.25, -.045))] for x, c in ((.05, 1), (1.72, .82), (1.76, .6))], M['olive'], cap_end=True))
        crest(M, P, (s * 1.196, 1.62, 1.36), .2, 90 * s)
        P.append(at(print_(M, 'FORT EMPIRE', .24, (0, 0, 0), m='keep'), (s * (.46 if False else .43), 5.0, 1.94), RZ(90 * s) @ RZ(-3.2 * s)))
    for q in ((0, -4.36, 1.2, .1),):
        P.append(turned(M, 'lampg', [(0, .05), (q[3] * .7, .04), (q[3], 0)], (q[0], -3.7, .56), RX(150), 20))
    # doghouse, mast, hub, blades drooping under their own weight
    P.append(C.loft('dh', [[(w * math.copysign(abs(math.cos(q)) ** .8, math.cos(q)), y, 2.44 + h * abs(math.sin(q)) ** .8 * (1 if math.sin(q) > 0 else -.1)) for q in [TAU * j / 32 for j in range(32)]] for y, w, h in ((-1.35, .02, .02), (-1.2, .34, .36), (-.6, .46, .58), (.6, .46, .6), (1.6, .36, .42), (2.8, .14, .1), (2.9, .01, .01))], M['olive'], uv=.6))
    P.append(turned(M, 'gun', [(0, 0), (.13, 0), (.1, .2), (.1, .5), (.24, .53), (.26, .66), (.12, .7), (.1, .84), (0, .86)], (0, -.1, 2.96), segs=28))
    for k in range(4):
        a = RZ(45 + 90 * k)
        P.append(at(pipe(M, 'gun', [(0, .1, 0), (0, .85, 0)], .05), (0, -.1, 3.55), a))
        n = 20
        P.append(at(C.loft('bl', [[(x * c, r, -.52 * ((r - .7) / 6) ** 2 + z * c) for x, z in ((-.12, 0), (-.06, .028), (.06, .024), (.3, 0), (.06, -.02), (-.06, -.024))] for r, c in [(.7 + 5.9 * i / n, .9 if i < n else .7) for i in range(n + 1)]], M['olived'], cap_start=True, cap_end=True), (0, -.1, 3.55), a))
        P.append(at(C.loft('bt', [[(x * .92, r, -.52 * ((r - .7) / 6) ** 2 + z * .96) for x, z in ((-.122, 0), (-.06, .03), (.06, .026), (.302, 0), (.06, -.022), (-.06, -.026))] for r in (6.2, 6.4)], M['keep']), (0, -.1, 3.55), a))
        P.append(at(pipe(M, 'gun', [(.14, .1, -.32), (.12, .62, -.03)], .013), (0, -.1, 3.55), a))
    # fin, tail rotor, tail wheel
    P.append(C.loft('fn', [[(xx, y0 + yy, z) for xx, yy in ((0, -c * .5), (.06, -c * .2), (.05, c * .2), (.01, c * .5), (-.01, c * .5), (-.05, c * .2), (-.06, -c * .2))] for z, y0, c in ((1.85, 7.15, 1.5), (2.5, 7.45, 1.15), (3.7, 8.1, .85), (3.76, 8.13, .6))], M['olive'], cap_end=True))
    P.append(pipe(M, 'gun', [(0, 8.0, 3.45), (.36, 8.0, 3.45)], .06))
    for k in range(4):
        P.append(at(C.loft('tr', [[(z * .8, x, r) for x, z in ((-.08, 0), (-.02, .02), (.1, 0), (-.02, -.02))] for r in (.1, 1.18)], M['olived'], cap_end=True), (.38, 8.0, 3.45), RX(20 + 90 * k)))
    P.append(pipe(M, 'olive', [(0, 6.2, 1.85), (0, 6.55, .5)], .05)); P.append(pipe(M, 'olive', [(0, 5.5, 1.75), (0, 6.5, .6)], .035)); wheel(M, P, .001, 6.58, .22, .14, 1, 'white')
    P.append(turned(M, 'navr', [(0, .1), (.05, .08), (.06, 0)], (0, 3.2, 2.42), segs=14))
    return fin(M, P, 'fort transport helicopter', dir=(-.8, -1.0, .35), zoom=.95)


# ------------------------------------------------------------------------------------------------ the obstacle course (along Y, he comes from +Y)
def log(M, P, a, b, r=.11, m='logs'):
    a, b = Vector(a), Vector(b); n = 9; R = random.Random(int(abs(a.x * 91 + a.y * 57 + b.z * 33)))
    P.append(C.tube('lg', [a.lerp(b, k / n) + Vector((R.uniform(-.006, .006), R.uniform(-.006, .006), R.uniform(-.006, .006))) for k in range(n + 1)], radius=r, mat=M[m], res=2, bevel_res=5))


def rope(M, P, a, b, r=.018, sag=0.0, m='hemp', n=None):
    """three strands laid round each other"""
    a, b = Vector(a), Vector(b); L = (b - a).length; n = n or max(6, int(L / .05))
    d = (b - a).normalized(); s = d.cross(Vector((0, 0, 1)) if abs(d.z) < .9 else Vector((1, 0, 0))).normalized(); u = d.cross(s)
    for k in range(3):
        P.append(C.tube('rp', [a.lerp(b, i / n) - Vector((0, 0, sag * 4 * (i / n) * (1 - i / n))) + (s * math.cos(q) + u * math.sin(q)) * r * .55 for i in range(n + 1) for q in [TAU * k / 3 + i * 1.1]], radius=r * .58, mat=M[m], res=1, bevel_res=1))


def board(M, P, t, x=1.55, y=0, z=1.5):
    """the station's painted board on a post"""
    log(M, P, (x, y, -.3), (x, y, z + .25), .05, 'timber'); box(M, 'olived', (.62, .03, .34), (x, y + .07, z), .01); P.append(at(print_(M, t, .15, (0, 0, 0), m='white'), (x, y + .092, z), RZ(180)))


def ft_hurdles():
    M, P = F.Lazy(), []
    for k in range(3):
        y = 3 - 3 * k; h = .62 + .08 * k
        for s in (-1, 1):
            log(M, P, (s * 1.5, y, -.4), (s * 1.5, y, h + .22), .1)
        log(M, P, (-1.78, y, h), (1.78, y, h), .1)
        for s in (-1, 1):
            for e in (-.07, 0, .07):
                P.append(C.tube('la', [(s * 1.5 + e + .125 * math.cos(q) * .2, y + .125 * math.cos(q), h + .125 * math.sin(q)) for q in [TAU * j / 14 for j in range(14)]], radius=.014, mat=M['hemp'], res=1, bevel_res=1, closed=True))
    board(M, P, '1  HURDLES', 2.0, 4.1)
    return fin(M, P, 'obstacle course: log hurdles')


def ft_tires():
    M, P = F.Lazy(), []; R = random.Random(4)
    for k in range(10):
        s = -1 if k % 2 else 1; y = 3.6 - k * .8; r = .4 + R.uniform(-.02, .02)
        P.append(turned(M, 'tread', [(r * .56, .02), (r * .62, 0), (r * .9, 0), (r, .05), (r * 1.01, .1), (r, .15), (r * .9, .2), (r * .62, .2), (r * .55, .17), (r * .7, .15), (r * .8, .1), (r * .7, .05), (r * .56, .02)], (s * .42 + R.uniform(-.02, .02), y, 0), RZ(R.uniform(0, 90)), 34))
        for j in range(22):
            ST.add('tread', (.05, .05, .17), (0, 0, 0), .008, Matrix.Translation((s * .42, y, .1)) @ RZ(j * 360 / 22) @ Matrix.Translation((r * 1.0, 0, 0)), .5)
    board(M, P, '2  TIRES', 1.55, 4.0)
    return fin(M, P, 'obstacle course: tyre run')


def ft_wall():
    """a 2.4 m plank wall on raking props, a rope over it with knots; +Y is the way up"""
    M, P = F.Lazy(), []
    for k in range(9):
        box(M, 'timber', (4.0, .09, .258), (0, 0, .13 + k * .265), .012, uv=1.0)
    box(M, 'timber', (4.1, .2, .09), (0, 0, 2.42), .025, uv=1.0)
    for x in (-1.9, -.65, .65, 1.9):
        box(M, 'logs', (.15, .15, 2.35), (x, -.12, 1.17), .015)
        beam('logs', (x, -.2, 2.0), (x, -1.35, 0), .12, .12, .015); beam('logs', (x, -.2, .08), (x, -1.4, .08), .12, .12, .015)
        for z in (.4, 1.2, 2.0):
            P.append(turned(M, 'gun', [(0, .02), (.018, .018), (.028, 0)], (x, .046, z), RX(-90), 10))
    for x in (-1.0, .9):
        rope(M, P, (x, .1, 2.44), (x, .13, .18), .02)
        rope(M, P, (x, .1, 2.44), (x, -.15, 2.44), .02); rope(M, P, (x, -.15, 2.44), (x, -.24, 1.8), .02)
        for z in (.45, .95, 1.45, 1.95):
            P.append(C.softbox('kn', (.085, .085, .09), radius=.04, step=.025, mat=M['hemp'], loc=(x, .125, z)))
    board(M, P, '3  WALL', 2.6, .5)
    return fin(M, P, 'obstacle course: the wall', dir=(-.6, 1.0, .4), zoom=.95)


def ft_beam():
    M, P = F.Lazy(), []
    log(M, P, (0, 4.4, .5), (0, -4.4, .5), .12)
    for y in (-4.0, -1.4, 1.4, 4.0):
        for s in (-1, 1):
            log(M, P, (s * .42, y, -.2), (-s * .12, y, .56), .07)
    log(M, P, (0, 5.5, .02), (0, 4.42, .5), .1)
    box(M, 'sandy', (3.4, 9.6, .06), (0, 0, .02), .02)
    board(M, P, '4  BEAM', 1.9, 4.6)
    return fin(M, P, 'obstacle course: the beam')


def ft_wire():
    """a crawl under wire: a mud bed between logs, wires at 0.62 m on pickets, crossing"""
    M, P = F.Lazy(), []; R = random.Random(2)
    n, m = 40, 14
    P.append(C.loft('md', [[(-1.75 + 3.5 * i / m, 6 - 12 * j / n, .05 + .035 * math.sin(i * 1.7 + j * .9) * math.sin(j * .53 + i) + R.uniform(-.008, .008)) for i in range(m + 1)] for j in range(n + 1)], M['mud'], closed=False, uv=.6))
    for s in (-1, 1):
        log(M, P, (s * 1.85, 6.1, .1), (s * 1.85, -6.1, .1), .12)
    ps = {}
    for j in range(7):
        y = 5.7 - j * 1.9
        for s in (-1, 0, 1):
            log(M, P, (s * 1.62, y, -.2), (s * 1.62, y, .7), .035, 'timber') if s else None
            ps[j, s] = (s * 1.62, y, .62)
    def wire(a, b):
        P.append(C.tube('wr', [a, tuple((q + w) / 2 for q, w in zip(a[:2], b[:2])) + (.6,), b], radius=.006, mat=M['zinc'], res=3, bevel_res=1))
        v = Vector(b) - Vector(a)
        for k in range(1, int(v.length / .28)):                    # soft training barbs: short twists
            q = Vector(a) + v * k / int(v.length / .28); q.z = .62 - .02 * math.sin(math.pi * k / int(v.length / .28))
            for t in (40, -40):
                ST.add('zinc', (.05, .006, .006), (0, 0, 0), 0.0, Matrix.Translation(q) @ RZ(R.uniform(0, 90)) @ RY(t), .5)
    for j in range(7):
        wire(ps[j, -1], ps[j, 1])
        if j < 6:
            wire(ps[j, -1], ps[j + 1, 1]); wire(ps[j, 1], ps[j + 1, -1]); wire(ps[j, -1], ps[j + 1, -1]); wire(ps[j, 1], ps[j + 1, 1])
    board(M, P, '5  CRAWL', 2.3, 6.2)
    return fin(M, P, 'obstacle course: the crawl')


def ft_bars():
    M, P = F.Lazy(), []
    for y in (3.4, 0, -3.4):
        for s in (-1, 1):
            log(M, P, (s * .62, y, -.4), (s * .62, y, 2.5), .085)
            log(M, P, (s * 1.3, y, -.1), (s * .66, y, 1.5), .055)
    for s in (-1, 1):
        log(M, P, (s * .62, 3.6, 2.5), (s * .62, -3.6, 2.5), .075)
    for k in range(17):
        y = 3.2 - k * .4
        P.append(pipe(M, 'steel', [(-.66, y, 2.5), (.66, y, 2.5)], .019))
    for y in (3.75, -3.75):
        box(M, 'timber', (1.3, .4, .1), (0, y, .42), .02)
        for s in (-1, 1):
            log(M, P, (s * .5, y, -.1), (s * .5, y, .4), .07)
    board(M, P, '6  BARS', 1.75, 3.6)
    return fin(M, P, 'obstacle course: monkey bars')


def ft_net():
    """a cargo net over a 3.6 m A-frame of logs; both faces netted, a deck board to cross at the top"""
    M, P = F.Lazy(), []
    H, D = 3.6, 2.0
    for s in (-1, 1):
        for e in (-1, 1):
            log(M, P, (s * 1.8, e * D, -.2), (s * 1.8, e * .12, H + .2), .11)
        log(M, P, (s * 1.8, -1.05, 1.75), (s * 1.8, 1.05, 1.75), .07)
    log(M, P, (-2.05, 0, H), (2.05, 0, H), .12)
    for e in (-1, 1):
        log(M, P, (-1.95, e * 1.9, .12), (1.95, e * 1.9, .12), .09)
        f = lambda x, t: (x, e * (1.92 - 1.82 * t), .16 + (H - .04) * t - .1 * math.sin(math.pi * t) * math.cos(x * .8))
        for k in range(12):
            x = -1.65 + k * .3
            P.append(C.tube('nv', [f(x, t / 14) for t in range(15)], radius=.017, mat=M['hemp'], res=1, bevel_res=2))
        for k in range(1, 13):
            P.append(C.tube('nh', [f(-1.72 + 3.44 * i / 14, k / 13) for i in range(15)], radius=.017, mat=M['hemp'], res=1, bevel_res=2))
            for i in range(12):
                q = f(-1.65 + i * .3, k / 13); ST.add('hemp', (.055, .055, .055), q, .016, Matrix(), .3)
    board(M, P, '7  NET', 2.6, 2.1)
    return fin(M, P, 'obstacle course: the cargo net')


def ft_pit():
    """a water ditch he leaps: log edges, dark water, planted lip"""
    M, P = F.Lazy(), []
    box(M, 'mud', (4.4, 3.4, .03), (0, 0, .012), 0.0); P.append(quad(M, 'jglass', [(-2.05, -1.35, .055), (2.05, -1.35, .055), (2.05, 1.35, .055), (-2.05, 1.35, .055)]))
    for e in (-1, 1):
        log(M, P, (-2.25, e * 1.5, .08), (2.25, e * 1.5, .08), .13); log(M, P, (e * 2.2, -1.5, .07), (e * 2.2, 1.5, .07), .11)
        for k in range(5):
            log(M, P, (-1.9 + k * .95, e * 1.68, -.2), (-1.9 + k * .95, e * 1.68, .22), .05, 'timber')
    board(M, P, '8  DITCH', 2.6, 2.0)
    return fin(M, P, 'obstacle course: the ditch')


def ft_rope():
    M, P = F.Lazy(), []
    for s in (-1, 1):
        for e in (-1, 1):
            log(M, P, (s * 1.75, e * .95, -.3), (s * 1.5, e * .06, 5.1), .1)
        log(M, P, (s * 1.65, -.5, 2.3), (s * 1.65, .5, 2.3), .06)
    log(M, P, (-1.85, 0, 5.0), (1.85, 0, 5.0), .12)
    for x in (-.8, 0, .8):
        rope(M, P, (x, 0, 4.9), (x, 0, .3), .021)
        P.append(C.softbox('kn', (.1, .1, .12), radius=.045, step=.03, mat=M['hemp'], loc=(x, 0, .34)))
        P.append(C.tube('lo', [(x, .13 * math.cos(q), 5.0 + .13 * math.sin(q)) for q in [TAU * j / 16 for j in range(16)]], radius=.02, mat=M['hemp'], res=1, bevel_res=2, closed=True))
    P.append(turned(M, 'brass' if 'brass' in M.MAKE else 'keep', [(0, .22), (.03, .2), (.05, .14), (.075, .03), (.085, 0), (0, 0)], (.0, .3, 4.55), segs=20)); P.append(pipe(M, 'gun', [(0, .3, 4.76), (0, .06, 4.98)], .008))
    box(M, 'sandy', (3.0, 1.9, .1), (0, 0, .04), .03)
    board(M, P, '9  ROPE', 2.6, .9)
    return fin(M, P, 'obstacle course: the rope climb')


def ft_arch():
    """the start and finish arch over both lanes, a clock on it"""
    M, P = F.Lazy(), []
    for s in (-1, 1):
        for e in (-.25, .25):
            log(M, P, (s * 6.4 + e, 0, -.4), (s * 6.4 + e, 0, 4.3), .1)
        for z in (.8, 2.2, 3.6):
            log(M, P, (s * 6.4 - .3, 0, z), (s * 6.4 + .3, 0, z), .05, 'timber')
    for z in (3.5, 4.35):
        log(M, P, (-6.9, 0, z), (6.9, 0, z), .1)
    for e in (-1, 1):
        box(M, 'olived', (9.6, .05, .72), (0, e * .13, 3.93), .02)
        P.append(at(letters('GAUNTLET', .56, M['keep'], (0, 0, 0), depth=.02, bevel=.006, spacing=1.3), (-1.4 * -e * -1, e * .175, 3.92), RZ(0 if e < 0 else 180)))
        crest(M, P, (e * 3.6 * -1, e * .17, 3.93), .26, 0 if e < 0 else 180)
    P.append(C.softbox('ck', (1.6, .2, .6), radius=.04, step=.1, mat=M['jblack'], loc=(3.2, 0, 4.85))); 
    for e in (-1, 1):
        P.append(at(letters('00:00', .42, M['redglow'], (0, 0, 0), depth=.004, bevel=0.0), (3.2, e * .108, 4.85), RZ(0 if e < 0 else 180)))
    return fin(M, P, 'obstacle course: the arch')


# ------------------------------------------------------------------------------------------------ the range and the camp
def bag(M, P, x, y, z, rz=0, r=None):
    R = r or random
    P.append(at(C.softbox('sb', (.52, .3, .17), radius=.075, step=.05, mat=M['bag'], deform=None), (x, y, z), RZ(rz + R.uniform(-5, 5)) @ RY(R.uniform(-3, 3))))


def ft_line():
    """the firing line's shelter, 30 m: steel posts, a pressed roof with lane numbers, a bench and a rest of sandbags for each of six lanes. Shooters face +Y"""
    M, P = F.Lazy(), []; R = random.Random(6)
    f = lambda y: 2.75 + (y + 2.3) * .11
    P.append(sheet(M, 'olive', -15.2, 15.2, -2.4, 2.5, 0, .3, .04, axis='z') if False else None)
    n = 100
    pts = [(-15.2 + 30.4 * k / n, .035 if k % 4 in (1, 2) else 0) for k in range(n + 1)]
    for flip in (0, 1):
        o = C.loft('rf', [[(x, y, f(y) + d - flip * .012) for x, d in pts] for y in ((-2.4, 2.5) if not flip else (2.5, -2.4))], M['olive' if not flip else 'steelw'], closed=False, smooth=False); P.append(o)
    for x in (-14.4, -9.2, -4.6, 0, 4.6, 9.2, 14.4):
        for y in (-1.9, 1.9):
            if abs(x) > 14 or y < 0:
                beam('olived', (x, y, 0), (x, y, f(y) - .12), .12, .12, .01); box(M, 'gun', (.26, .26, .02), (x, y, .012), .004)
        beam('olived', (x, -2.3, f(-2.3) - .1), (x, 2.4, f(2.4) - .1), .08, .16, .008)
    for y in (-1.9, 1.9):
        beam('olived', (-15.1, y, f(y) - .22), (15.1, y, f(y) - .22), .1, .18, .008)
    box(M, 'tilt', (30.0, 4.4, .06), (0, 0, .03), .01)
    P.append(box(M, 'redt', (29.6, .12, .012), (0, 1.75, .066), 0.0))
    for i in range(6):
        x = 11.5 - i * 4.6                                            # lane 1 is the northmost: local +X is north once it is turned west
        P.append(at(print_(M, str(i + 1), .5, (0, 0, 0), m='white'), (x, 2.42, f(2.4) + .32) if False else (x, -2.44, f(-2.4) - .32)))
        box(M, 'olived', (.8, .03, .62), (x, -2.42, f(-2.4) - .32), .01); P[-1].location.y -= .0
        box(M, 'timber', (1.7, .62, .05), (x, .95, .78), .01)
        for a in (-.75, .75):
            for b in (.72, 1.18):
                box(M, 'timber', (.07, .07, .74), (x + a, b, .4), .006)
        for a, z in ((-.28, .89), (.28, .89), (0, 1.03)):
            bag(M, P, x + a, 1.08, z, 0, R)
        box(M, 'canvas', (.75, 2.0, .035), (x - 1.4, .5, .08), .01)
        for a, z in ((-.24, .15), (.24, .15), (0, .29)):
            bag(M, P, x - 1.4 + a, 1.55, z, 0, R)
    P.append(C.softbox('bx', (1.6, .7, .8), radius=.03, step=.12, mat=M['olive'], loc=(-13.4, -1.2, .46)))
    P.append(at(print_(M, 'CEASE FIRE IS EVERYONE\'S CALL', .3, (0, 0, 0), m='white'), (-0.0, -2.46, f(-2.4) + .22) if False else (0, -1.965, 2.3)))
    box(M, 'redt', (8.2, .03, .46), (0, -1.94, 2.3), .01)
    return fin(M, P, 'rifle range firing line', dir=(-.5, -1.0, .35), zoom=.95)


def ft_target():
    """a pop-up target: steel plate silhouette, rings painted on, pivoting on a sprung base behind a low guard. Faces -Y, pivot on the ground"""
    M, P = F.Lazy(), []
    prof = [(-.26, .3), (-.26, .92), (-.2, 1.04), (-.1, 1.1), (-.12, 1.22), (-.09, 1.34), (0, 1.38), (.09, 1.34), (.12, 1.22), (.1, 1.1), (.2, 1.04), (.26, .92), (.26, .3)]
    P.append(C.loft('tg', [[(x, y, z) for x, z in prof] for y in (-.008, .008)], M['olived'], cap_start=True, cap_end=True, smooth=False))
    for r, m, d in ((.2, 'white', .010), (.135, 'redt', .012), (.065, 'white', .014)):
        P.append(turned(M, m, [(0, 0), (r, 0)], (0, -d, .74), RX(90), 28))
    box(M, 'gun', (.1, .05, .34), (0, .01, .2), .006); P.append(pipe(M, 'gun', [(-.3, .01, .1), (.3, .01, .1)], .03)); box(M, 'olive', (.7, .3, .1), (0, .05, .05), .02)
    return fin(M, P, 'pop-up target')


def ft_rifle():
    """a plain bolt-action training rifle with a walnut stock and iron sights: barrel toward +Y... origin at the grip, muzzle at -Y"""
    M, P = F.Lazy(), []
    sec = [(.36, .03, -.13, -.0), (.355, .022, -.125, -.005), (.1, .02, -.075, .012), (.04, .017, -.05, .01), (-.02, .019, -.045, .012), (-.12, .022, -.045, .018), (-.4, .021, -.03, .018), (-.62, .018, -.018, .016), (-.64, .012, -.01, .012)]
    P.append(C.loft('sk', [[(w * math.copysign(abs(math.cos(q)) ** .75, math.cos(q)), y, (a + b) / 2 + (b - a) / 2 * math.copysign(abs(math.sin(q)) ** .75, math.sin(q))) for q in [TAU * j / 20 for j in range(20)]] for y, w, a, b in sec], M['stock'], cap_start=True, cap_end=True))
    P.append(turned(M, 'gun', [(0, -.1), (.017, -.1), (.017, .22), (.013, .26), (.0095, .5), (.0085, .8), (.0105, .8), (.0105, .83), (.004, .83), (.004, .7)], (0, 0, .034), RX(90), 20))
    P.append(pipe(M, 'steel', [(0, .1, .036), (0, .17, .036)], .009)); P.append(C.tube('bh', [(0, .09, .036), (.045, .1, .02), (.062, .105, -.012)], radius=.0055, mat=M['steel'], res=4, bevel_res=2)); P.append(turned(M, 'steel', [(0, .012), (.012, 0), (0, -.012)], (.065, .106, -.016), segs=14))
    P.append(C.tube('tg', [(0, .005, -.045), (0, .0, -.08), (0, -.06, -.082), (0, -.075, -.045)], radius=.0035, mat=M['gun'], res=5, bevel_res=2)); P.append(C.tube('tr', [(0, -.035, -.045), (0, -.028, -.066), (0, -.036, -.074)], radius=.003, mat=M['steel'], res=3, bevel_res=1))
    box(M, 'gun', (.024, .1, .05), (0, -.14, -.055), .004); box(M, 'gun', (.012, .012, .024), (0, -.8, .055), .001); box(M, 'gun', (.026, .02, .02), (0, -.2, .06), .002); box(M, 'tread', (.05, .014, .13), (0, .366, -.065), .005)
    P.append(C.tube('sl', [(0, .28, -.105), (-.012, .1, -.17), (-.012, -.2, -.14), (0, -.5, -.03)], radius=.006, mat=M['canvas'], res=8, bevel_res=1))
    return fin(M, P, 'training rifle', dir=(-1.0, -.3, .25), zoom=.95)


def ft_tent():
    """a general-purpose tent, 6 x 8.6 m: a ridge on poles, walls, rolled door flaps, guys to pegs, a duckboard and cots inside"""
    M, P = F.Lazy(), []
    HW, HL, E, R_ = 2.75, 4.2, 1.7, 3.0
    def roof(x, y):
        t = 1 - abs(x) / (HW + .15); return E + (R_ - E) * t - .11 * math.sin(math.pi * t) - .05 * math.sin(math.pi * ((y + HL) / (2 * HL) * 3 % 1)) * math.sin(math.pi * t)
    X = [(-HW - .15) + (2 * HW + .3) * i / 28 for i in range(29)]
    P.append(C.loft('rf', [[(x, y, roof(x, y)) for x in X] for y in [-HL - .1 + (2 * HL + .2) * j / 30 for j in range(31)]], M['canvas'], closed=False, uv=.5)); C.solidify(P[-1], .012, 0)
    for s in (-1, 1):
        P.append(C.loft('wl', [[(s * (HW + .035 * math.sin(y * 3.1) * math.sin(math.pi * z / E)), y, z) for y in [-HL + 2 * HL * j / 40 for j in range(41)]] for z in (.02, .4, .85, 1.3, E + .02)], M['canvas'], closed=False, uv=.5)); C.solidify(P[-1], .01, 0)
        P.append(C.loft('vl', [[(s * (HW + .16), y, E - .02 - .16 * k - (.05 * abs(math.sin(y * 4)) if k else 0)) for y in [-HL - .1 + (2 * HL + .2) * j / 80 for j in range(81)]] for k in (0, 1)], M['canvas'], closed=False)); C.solidify(P[-1], .008, 0)
        for y in (-3.2, 0, 3.2):
            box(M, 'canvast', (.03, .9, .55), (s * (HW + .03), y, 1.15), .01)
        for y in (-HL, -1.4, 1.4, HL):
            rope(M, P, (s * (HW + .14), y, E), (s * (HW + 1.15), y, .04), .008, .03, n=14); log(M, P, (s * (HW + 1.1), y, -.1), (s * (HW + 1.2), y, .16), .018, 'timber')
            log(M, P, (s * (HW - .06), y * .98, 0), (s * (HW - .06), y * .98, E), .028, 'timber')
    for y, front in ((-HL, 1), (HL, 0)):
        for s in (-1, 1):
            a = .75 if front else .0
            P.append(C.loft('gb', [[(s * (a + (HW - a) * i / 10), y, .02 + (roof(a + (HW - a) * i / 10, y) - .03) * k / 6) for i in range(11)] for k in range(7)], M['canvas'], closed=False, uv=.5)); C.solidify(P[-1], .01, 0)
            if front:
                P.append(C.tube('fl', [(s * .82, y - .07, .1), (s * .84, y - .08, 1.2), (s * .8, y - .06, 2.25)], radius=.075, mat=M['canvast'], res=6, bevel_res=5))
                for z in (.6, 1.4, 2.05):
                    P.append(C.tube('ti', [(s * .83 + .083 * math.cos(q), y - .075 + .083 * math.sin(q), z) for q in [TAU * j / 14 for j in range(14)]], radius=.01, mat=M['hemp'], res=1, bevel_res=1, closed=True))
    P.append(C.loft('tr', [[(x, -HL, 2.3), (x, -HL, roof(x, -HL) - .02)] for x in [-.75 + 1.5 * k / 8 for k in range(9)]], M['canvas'], closed=False)); C.solidify(P[-1], .01, 0)
    for y in (-3.9, 0, 3.9):
        log(M, P, (0, y, 0), (0, y, R_ - .1), .04, 'timber')
    log(M, P, (0, -HL, R_ - .1), (0, HL, R_ - .1), .04, 'timber')
    for k in range(20):
        box(M, 'timber', (1.1, .1, .03), (0, -4.6 + k * .42, .05), .004)
    for s in (-1, 1):
        box(M, 'timber', (.06, 8.3, .05), (s * .45, -.5, .025), 0.0)
        for y in (-2.9, -.3, 2.3):                                     # cots with a blanket and pillow
            P.append(C.softbox('ct', (.72, 1.9, .05), radius=.02, step=.12, mat=M['canvast'], loc=(s * 1.95, y, .44))); P.append(C.softbox('bk', (.76, 1.2, .07), radius=.03, step=.1, mat=M['olived'], loc=(s * 1.95, y - .3, .48))); P.append(C.softbox('pl', (.5, .32, .12), radius=.055, step=.05, mat=M['white'], loc=(s * 1.95, y + .72, .52)))
            for a in (-.33, .33):
                P.append(pipe(M, 'timber', [(s * 1.95 + a, y - .95, .43), (s * 1.95 + a, y + .95, .43)], .02))
                for b in (-.8, 0, .8):
                    P.append(pipe(M, 'timber', [(s * 1.95 + a, y + b, .42), (s * 1.95 - a * .7, y + b, .02)], .015))
            P.append(C.softbox('fb', (.6, .42, .34), radius=.02, step=.1, mat=M['olive'], loc=(s * 1.2, y + .75, .2)))
    return fin(M, P, 'field tent', dir=(-.6, -1.0, .35), zoom=.95)


def ft_hesco():
    """six wire baskets of earth in a row, 6.6 m: welded mesh, a cloth liner bulging between the wires, heaped soil"""
    M, P = F.Lazy(), []; R = random.Random(9)
    n, w, h = 6, 1.1, 1.35
    for k in range(n):
        x0 = -3.3 + k * w
        for y, s in ((-.55, -1), (.55, 1)):
            P.append(C.loft('ln', [[(x0 + w * i / 8, y + s * .05 * math.sin(math.pi * i / 8) * math.sin(math.pi * min(1, j / 6)), h * j / 6) for i in range(9)] for j in range(7)], M['canvast'], closed=False, uv=.6)); C.solidify(P[-1], .008, 0)
        P.append(C.loft('so', [[(x0 + w * i / 8, -.56 + 1.12 * j / 8, h - .06 + .14 * math.sin(math.pi * i / 8) * math.sin(math.pi * j / 8) + R.uniform(-.015, .015)) for i in range(9)] for j in range(9)], M['mud' if False else 'sandy'], closed=False, uv=.6))
    for x in (-3.3, 3.3):
        P.append(C.loft('le', [[(x + (.05 if x > 0 else -.05) * math.sin(math.pi * i / 8), -.55 + 1.1 * i / 8, z) for i in range(9)] for z in (0, h)], M['canvast'], closed=False)); C.solidify(P[-1], .008, 0)
    for y in (-.62, .62):
        for k in range(int(6.6 / .11) + 1):
            box(M, 'zinc', (.008, .008, h), (-3.3 + k * .11, y, h / 2), 0.0)
        for k in range(13):
            box(M, 'zinc', (6.6, .008, .008), (0, y, .02 + k * (h - .04) / 12), 0.0)
    for k in range(7):
        for y in (-.62, .62):
            P.append(pipe(M, 'zinc', [(-3.3 + k * w, y, 0), (-3.3 + k * w, y, h + .04)], .012))
    return fin(M, P, 'earth-filled barrier')


def ft_barrier():
    """a concrete road barrier with its chamfered foot, reflectors and lifting eyes"""
    M, P = F.Lazy(), []
    pr = [(-.36, 0), (-.36, .09), (-.17, .32), (-.09, .92), (-.07, .95), (.07, .95), (.09, .92), (.17, .32), (.36, .09), (.36, 0)]
    P.append(C.loft('br', [[(x, y * k, z * (.985 if k < 1 else 1)) for y, z in pr] for x, k in ((-1.6, .95), (-1.57, 1), (1.57, 1), (1.6, .95))], M['tilt'], cap_start=True, cap_end=True, smooth=False, uv=.7))
    for s in (-1, 1):
        for k in range(8):
            T = Matrix.Translation((-1.4 + k * .4, s * .138, .62)) @ RX(s * 7.5) @ RY(0)
            ST.add('redt' if k % 2 else 'white', (.4, .012, .2), (0, 0, 0), 0.0, T, .5)
        P.append(C.tube('ey', [(s * 1.0 - .06, 0, .94), (s * 1.0 - .05, 0, 1.02), (s * 1.0 + .05, 0, 1.02), (s * 1.0 + .06, 0, .94)], radius=.011, mat=M['rust'], res=4, bevel_res=2))
    return fin(M, P, 'concrete barrier')


if __name__ == '__main__':
    C.run({f.__name__: f for f in (ft_truck, ft_jeep, ft_apc, ft_heli, ft_hurdles, ft_tires, ft_wall, ft_beam, ft_wire, ft_bars, ft_net, ft_pit, ft_rope, ft_arch, ft_line, ft_target, ft_rifle, ft_tent, ft_hesco, ft_barrier)})
