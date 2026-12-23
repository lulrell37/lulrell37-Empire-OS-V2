"""Empire Beach's boardwalk, pier, wheel and everything on the sand (src/beachPlan.js places them; the hotels are in deco.py).
    .tools/blender.sh -b -t 3 --python tools/city/beach.py -- bc_wheel bc_pier
Fronts face -Y (the game's +Z = the water), origin at the foot unless said. Boats float: origin = the waterline.
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import hills as Q
from hills import F, C, bake, flat, glow, pipe, turned, RX, RY, RZ, TAU, Matrix, Vector
from civic import ST, box, at
import deco as D
from deco import FONT
C.MAX_BYTES = 9 * 1024 * 1024
sinr, cosr = (lambda a: math.sin(math.radians(a))), (lambda a: math.cos(math.radians(a)))
paint = lambda n, c, r=.28: (lambda: flat('bc_' + n, c, r, coat=.6))
wood = lambda n, c, a='Planks037A': (lambda: C.pbr('bc_' + n, asset=a, tint=c, mix=.72, rough=.75, normal=1.0))
cloth = lambda n, c: (lambda: C.pbr('bc_' + n, asset='Fabric026', tint=c, mix=.95, rough=.9, normal=.7))
F.Lazy.MAKE.update({
    'deckw': wood('deck', (.62, .50, .38)), 'pile': wood('pile', (.34, .28, .22)), 'palmw': wood('palmwood', (.47, .33, .21)), 'whitew': wood('whitewood', (.90, .89, .84)), 'pinkw': wood('pinkwood', (.94, .52, .55)), 'aquaw': wood('aquawood', (.30, .74, .72)), 'yelw': wood('yellowwood', (.96, .78, .30)), 'coralw': wood('coralwood', (.92, .38, .28)), 'bluew': wood('bluewood', (.16, .42, .68)),
    'pwhite': paint('white', (.92, .92, .90)), 'pred': paint('red', (.80, .07, .06)), 'pteal': paint('teal', (.02, .48, .50)), 'pyel': paint('yellow', (.98, .72, .05)), 'pblue': paint('blue', (.04, .20, .62)), 'ppink': paint('pink', (.96, .24, .46)), 'pblack': paint('black', (.02, .02, .025), .35), 'porange': paint('orange', (.98, .34, .03)), 'plime': paint('lime', (.52, .86, .08)),
    'steelw': lambda: flat('bc_steelwhite', (.88, .89, .90), .3, metal=.25), 'chrome': lambda: flat('bc_chrome', (.80, .81, .83), .12, metal=1.), 'seat': lambda: C.pbr('bc_seat', asset='Leather026', tint=(.05, .05, .06), mix=.9, rough=.55, normal=.6),
    'thatch': lambda: C.pbr('bc_thatch', asset='Wood066', tint=(.70, .56, .32), mix=.85, rough=.95, normal=1.4), 'bamboo': lambda: flat('bc_bamboo', (.72, .55, .27), .45), 'ropeb': lambda: C.pbr('bc_rope', asset='Fabric026', tint=(.70, .58, .40), mix=.9, rough=.95, normal=1.), 'wsand': lambda: C.pbr('bc_wetsand', asset='Concrete034', tint=(.64, .50, .34), mix=.8, rough=.92, normal=1.2),
    'cwhite': cloth('cl_white', (.93, .92, .88)), 'cpink': cloth('cl_pink', (.95, .38, .52)), 'caqua': cloth('cl_aqua', (.08, .62, .64)), 'cyel': cloth('cl_yellow', (.98, .76, .20)), 'ccoral': cloth('cl_coral', (.94, .33, .24)), 'cnavy': cloth('cl_navy', (.05, .12, .32)), 'gold': lambda: flat('bc_gold', (.85, .62, .22), .25, metal=1.),
    'bulb': lambda: glow('marquee_bulb', (1., .90, .70), (1., .78, .42), 5), 'lampg': lambda: glow('warm_light', (.98, .93, .82), (1., .84, .58), 3), 'led': lambda: glow('neon_teal', (.35, .98, .92), (.05, .95, .85), 4), 'npk': lambda: glow('neon_pink', (1., .36, .66), (1., .10, .50), 4),
    'board1': lambda: flat('bc_board1', (.95, .94, .90), .15, coat=1.), 'board2': lambda: flat('bc_board2', (.05, .55, .62), .15, coat=1.), 'board3': lambda: flat('bc_board3', (.97, .55, .12), .15, coat=1.), 'board4': lambda: flat('bc_board4', (.94, .30, .42), .15, coat=1.),
})
# what may hang in the air or go under the ground keeps its own zero
def fin(M, P, desc, **cam): o = bake([q for p in P if p for q in (p if isinstance(p, (list, tuple)) else [p])] + ST.build(M)); ST.by.clear(); return o, desc, {'origin': (0, 0, 0)}, {'_keep_origin': True, '_keep_z': True}, cam or {'dir': (.7, -1., .35), 'zoom': 1.0}
def B(M, m, s, l, b=.01, rot=None, uv=.7):
    o = C.rbox('b', s, (0, 0, 0), M[m], bev=b, segs=2, uv=uv); return at(o, l, rot)
def tube(M, m, pts, r, closed=False, sides=10): return C.poly_tube('t', pts, r, M[m], closed=closed, sides=sides)
def ring(M, m, R, r, y=0., n=96, z=0., sides=10): return tube(M, m, [(R * math.sin(TAU * i / n), y, z + R * math.cos(TAU * i / n)) for i in range(n)], r, True, sides)


# ------------------------------------------------------------------------------------------ the boardwalk
def bc_rail():
    M, P = F.Lazy(), []
    for x in (-1.5, 0, 1.5):
        P += [B(M, 'whitew', (.11, .11, 1.08), (x, 0, .54), .015), B(M, 'whitew', (.15, .15, .04), (x, 0, 1.1), .012), turned(M, 'pteal', [(0, 1.12), (.05, 1.13), (.062, 1.18), (.045, 1.23), (0, 1.245)], (x, 0, 0), None, 18)]
    P += [B(M, 'whitew', (3., .15, .05), (0, 0, 1.0), .014), B(M, 'whitew', (3., .05, .09), (0, 0, .16), .01)]
    for s in (-1, 1):                                       # each half: a sunburst in slats
        for a in range(-4, 5):
            x1 = s * .75 + .64 * a / 4; P.append(at(C.rbox('s', (.035, .03, math.hypot(x1 - s * .75, .76)), (0, 0, 0), M['whitew'], bev=.005, segs=1), ((x1 + s * .75) / 2, 0, .585), RY(math.degrees(math.atan2(x1 - s * .75, .76)))))
        P.append(C.loft('hub', [[(s * .75 + .13 * cosr(180 * k / 12), y, .2 + .13 * sinr(180 * k / 12)) for k in range(13)] for y in (-.03, .03)], M['pteal'], cap_start=True, cap_end=True, smooth=False))
    return fin(M, P, 'boardwalk railing with a sunburst')


def bc_steps():
    """from the boards (.5) down to the sand; origin on the edge of the boardwalk at ground level"""
    M, P = F.Lazy(), []
    for i in range(4):
        for j in range(3): P.append(B(M, 'deckw', (5.7, .17, .045), (0, -.12 - i * .56 - j * .18, .47 - i * .125), .008))
        P.append(B(M, 'whitew', (5.6, .03, .11), (0, -.03 - i * .56, .39 - i * .125), .004))
    for s in (-1, 1):
        P.append(C.loft('str', [[(s * 2.9 + e, y, z) for y, z in ((0, -.2), (0, .5), (-2.35, -.02), (-2.35, -.35))] for e in (-.05, .05)], M['whitew'], cap_start=True, cap_end=True, smooth=False, uv=.7))
        P += [B(M, 'whitew', (.1, .1, 1.3), (s * 2.9, -.08, .82), .015), B(M, 'whitew', (.1, .1, 1.3), (s * 2.9, -2.2, .3), .015), pipe(M, 'chrome', [(s * 2.9, .02, 1.42), (s * 2.9, -.1, 1.45), (s * 2.9, -2.22, .93), (s * 2.9, -2.36, .86)], .024)]
    return fin(M, P, 'steps to the sand')


def bc_shower():
    M = F.Lazy(); P = [B(M, 'terr', (1.3, 1.3, .16), (0, 0, .02), .03), turned(M, 'chrome', [(0, .1), (.06, .1), (.062, .104), (0, .106)], (0, -.3, 0), None, 24)]
    P += [turned(M, 'pteal', [(0, .08), (.16, .08), (.15, .14), (.09, .2), (.075, 2.0), (.09, 2.1), (.09, 2.35), (.05, 2.44), (0, 2.46)], (0, 0, 0), None, 36)]
    for s in (-1, 1): P += [pipe(M, 'chrome', [(0, s * .06, 2.22), (0, s * .28, 2.36), (0, s * .42, 2.34), (0, s * .46, 2.24)], .017, True), turned(M, 'chrome', [(0, .03), (.02, .03), (.075, .0), (.075, -.012), (0, -.012)], (0, s * .46, 2.22), RX(s * 12), 28), turned(M, 'chrome', [(0, 0), (.028, 0), (.03, .03), (.018, .04), (0, .04)], (0, s * .08, 1.12), RX(s * 90), 20)]
    P += [pipe(M, 'chrome', [(.07, 0, .42), (.16, 0, .42), (.17, 0, .36)], .015, True), F.letters('RINSE', .12, M['pwhite'], (0, -.09, 1.7), depth=.006)]
    return fin(M, P, 'beach shower')


def lamp(M, x=0, z=0):
    P = [turned(M, 'pteal', [(0, 0), (.2, 0), (.2, .06), (.13, .12), (.11, .5), (.075, .58), (.06, 3.5), (.08, 3.55), (.06, 3.62), (.045, 3.95), (0, 3.97)], (0, 0, 0), None, 32)]
    for s in (-1, 1):
        P += [pipe(M, 'pteal', [(0, 0, 3.45), (s * .3, 0, 3.74), (s * .62, 0, 3.74), (s * .74, 0, 3.56)], .024, True), turned(M, 'pteal', [(0, .2), (.05, .19), (.1, .1), (.28, .02), (.29, -.01), (.26, .0), (.09, .07), (0, .08)], (s * .74, 0, 3.38), None, 36), turned(M, 'lampg', [(0, .05), (.11, .03), (.145, -.05), (.1, -.15), (0, -.18)], (s * .74, 0, 3.38), None, 28)]
        P.append(C.loft('ban', [[(s * (.12 + .42 * t) , .015 * math.sin(t * 5 + z2), z2) for z2 in (1.95, 2.4, 2.85, 3.2)] for t in [k / 6 for k in range(7)]], M['ppink' if s < 0 else 'pyel'], closed=False)); C.solidify(P[-1], .008, 0); P.append(pipe(M, 'pteal', [(0, 0, 3.22), (s * .56, 0, 3.22)], .012)); P.append(pipe(M, 'pteal', [(0, 0, 1.93), (s * .56, 0, 1.93)], .012))
    return P
def bc_lamp(): M = F.Lazy(); return fin(M, lamp(M), 'boardwalk lamp with banners')


def bc_bench():
    M, P = F.Lazy(), []
    for i in range(5): P.append(B(M, 'aquaw', (1.9, .085, .032), (0, -.24 + i * .1, .44 + .012 * abs(i - 2)), .01))
    for i in range(5): P.append(B(M, 'aquaw', (1.9, .03, .085), (0, .24 + i * .032, .55 + i * .1), .01, RX(-14)))
    for x in (-.8, .8):
        P += [tube(M, 'pwhite', [(x, -.3, 0), (x, -.29, .40), (x, -.05, .425), (x, .2, .43), (x, .42, 1.03)], .026), tube(M, 'pwhite', [(x, .1, .42), (x, .3, 0)], .026), tube(M, 'pwhite', [(x, -.29, .40), (x, -.27, .62), (x, -.18, .67), (x, .27, .67)], .022)]
        for y in (-.3, .3): P.append(turned(M, 'pwhite', [(0, 0), (.06, 0), (.055, .02), (0, .025)], (x, y, 0), None, 18))
    return fin(M, P, 'boardwalk bench')


# ------------------------------------------------------------------------------------------ the pier
def bc_arch():
    M, P = F.Lazy(), []
    for s in (-1, 1):
        x = s * 6.7
        for w, h in ((.9, .5), (.72, 4.2), (.5, 5.6)): P.append(B(M, 'pwhite' if w != .72 else 'pteal', (w, w, h), (x, 0, h / 2), .04))
        P += [turned(M, 'bulb', [(0, 5.6), (.2, 5.68), (.26, 5.86), (.18, 6.05), (0, 6.12)], (x, 0, 0), None, 28)]
        for z in [.8 + .32 * k for k in range(11)]: P.append(turned(M, 'bulb', [(0, 0), (.035, .01), (.04, .035), (0, .07)], (x, -.36, z), RX(90), 12))
    arc = lambda R, y: [(R * math.cos(a) * 1.0, y, 3.9 + R * .36 * math.sin(a)) for a in [math.pi * k / 40 for k in range(41)]]
    face = C.loft('sign', [[(6.45 * math.cos(a), y, 4.35 + 2.0 * math.sin(a) + dz) for a in [math.pi * k / 40 for k in range(41)]] for y, dz in ((-.14, 0), (-.14, .0))], M['pteal'], closed=False)
    P.append(C.loft('band', [[(6.5 * math.cos(a) * q, y, zz + q2 * math.sin(a)) for q, y, zz, q2 in ((1, -.16, 4.1, 1.5), (1, -.16, 5.15, 1.9), (1, .16, 5.15, 1.9), (1, .16, 4.1, 1.5))] for a in [math.pi * k / 40 for k in range(41)]], M['pteal'], cap_start=True, cap_end=True, smooth=False)); bpyrm(face)
    for zz, q2 in ((4.1, 1.5), (5.15, 1.9)): P.append(tube(M, 'npk', [(6.5 * math.cos(a), -.19, zz + q2 * math.sin(a)) for a in [math.pi * k / 40 for k in range(41)]], .03))
    word = 'EMPIRE  PIER'; n = len(word)
    for i, c in enumerate(word):
        if c == ' ': continue
        a = math.pi * (.80 - .60 * i / (n - 1)); x, z = 6.5 * math.cos(a), 4.62 + 1.70 * math.sin(a); t = math.degrees(math.atan2(-1.7 * math.cos(a), 6.5 * math.sin(a)))
        o = F.letters(c, .86, M['pwhite'], (0, 0, 0), font=F.SANS, depth=.03, bevel=.01); P.append(at(o, (x, -.19, z), RY(-t)))
        o = F.letters(c, .86, M['pwhite'], (0, 0, 0), font=F.SANS, depth=.03, bevel=.01); P.append(at(o, (-x, .19, z), RZ(180) @ RY(-t)))
    for k in range(29): a = math.pi * k / 28; P.append(turned(M, 'bulb', [(0, 0), (.05, .02), (.055, .06), (0, .1)], (6.5 * math.cos(a), 0, 5.15 + 1.9 * math.sin(a)), None, 12))
    return fin(M, P, 'EMPIRE PIER arch in lights')
def bpyrm(o):
    import bpy; bpy.data.objects.remove(o)


def deck(M, P, W, L, seed=0, edge=True):
    """boards across, on joists and beams; top at 0"""
    q = random.Random(seed); n = round(L / .2)
    for i in range(n): P.append(B(M, 'deckw', (W, L / n - .012, .06), (0, -L / 2 + (i + .5) * L / n, -.03 - q.random() * .004), .006, None, .55))
    for x in [(-W / 2 + .3) + (W - .6) * k / 6 for k in range(7)]: P.append(B(M, 'pile', (.12, L, .28), (x, 0, -.20), .01))
    if edge:
        for s in (-1, 1): P.append(B(M, 'pile', (.1, L, .42), (s * (W / 2 - .03), 0, -.24), .012))
def piles(M, P, xs, y, top=-.34, L=9.5):
    for x in xs: P += [turned(M, 'pile', [(0, -L), (.2, -L), (.185, top), (0, top)], (x, y, 0), None, 20), turned(M, 'pblack', [(.206, -3.35), (.212, -3.3), (.205, -2.7), (.195, -2.68)], (x, y, 0), None, 20)]
    P.append(B(M, 'pile', (xs[-1] - xs[0] + .8, .34, .3), ((xs[0] + xs[-1]) / 2, y, top - .13), .015))
    for a, b in zip(xs, xs[1:]):
        for s in (-1, 1): P.append(tube(M, 'pile', [(a if s > 0 else b, y + s * .2, top - .3), (b if s > 0 else a, y + s * .2, -3.0)], .07, False, 8))
def bc_pier(): M, P = F.Lazy(), []; deck(M, P, 14, 12, 1); [piles(M, P, (-5.8, -1.95, 1.95, 5.8), y) for y in (-3, 3)]; return fin(M, P, 'twelve metres of pier', dir=(1, -.9, -.12))
def bc_pierramp():
    """the thirty metres that climb from the boardwalk (-Y end is the sea end: 2.1 m up) with its railings; boards follow src/beachPlan.js pierY"""
    M, P = F.Lazy(), []; L, W, H = 30.0, 14.0, 2.1; q = random.Random(4)
    up = lambda y: H * (lambda t: t * t * (3 - 2 * t))(max(0, min(1, (L / 2 - y) / L)))       # +Y end = the boardwalk
    sl = lambda y: math.degrees(math.atan2(up(y + .05) - up(y - .05), .1))
    n = 150
    for i in range(n):
        y = -L / 2 + (i + .5) * L / n; P.append(at(B(M, 'deckw', (W, L / n - .012, .06), (0, 0, 0), .006, None, .55), (0, y, up(y) - .03 - q.random() * .004), RX(sl(y))))
    m = 30
    for k in range(m):
        y = -L / 2 + (k + .5) * L / m; r = RX(sl(y)); ln = L / m / math.cos(math.radians(sl(y))) + .01
        for x in [(-W / 2 + .3) + (W - .6) * j / 6 for j in range(7)] + [-W / 2 + .03, W / 2 - .03]: P.append(at(B(M, 'pile', (.11, ln, .32), (0, 0, 0), 0), (x, y, up(y) - .22), r))
        for s in (-1, 1):
            X = s * (W / 2 - .12); P.append(at(B(M, 'palmw', (.13, ln, .045), (0, 0, 0), 0), (X, y, up(y) + 1.06), r))
            for z in (.14, .92): P.append(at(B(M, 'pteal', (.034, ln, .034), (0, 0, 0), 0), (X, y, up(y) + z), r))
            for j in range(7): yy = y - .5 + j / 7; P.append(tube(M, 'pteal', [(X, yy, up(yy) + .14), (X, yy, up(yy) + .92)], .009, False, 7))
            if k % 3 == 0: yy = y - .5; P += [B(M, 'pwhite', (.09, .09, 1.1), (X, yy, up(yy) + .55), .012), turned(M, 'bulb', [(0, 1.1), (.045, 1.12), (.06, 1.17), (.04, 1.22), (0, 1.235)], (X, yy, up(yy)), None, 16)]
    for y in (-12, -6, 0, 6): P += [at(o, (0, 0, up(y))) for o in []]; piles(M, P, (-5.8, -1.95, 1.95, 5.8), y, up(y) - .36, 5.0)
    return fin(M, P, 'the pier ramp', dir=(1, -.9, .3))
def bc_pierhead(): M, P = F.Lazy(), []; deck(M, P, 14.5, 23, 2, False); [piles(M, P, (-5.4, 0, 5.4), y) for y in (-9, -3, 3, 9)]; return fin(M, P, 'pier head deck', dir=(1, -.9, -.12))


def bc_prail():
    M, P = F.Lazy(), []
    for x in (-1.5, 1.5): P += [B(M, 'pwhite', (.09, .09, 1.1), (x, 0, .55), .012), turned(M, 'bulb', [(0, 1.1), (.045, 1.12), (.06, 1.17), (.04, 1.22), (0, 1.235)], (x, 0, 0), None, 16)]
    P += [B(M, 'palmw', (3., .13, .045), (0, 0, 1.06), .012)] + [tube(M, 'pteal', [(-1.5, 0, z), (1.5, 0, z)], .018) for z in (.14, .92)] + [tube(M, 'pteal', [(-1.5 + 3 * k / 22, 0, .14), (-1.5 + 3 * k / 22, 0, .92)], .009, False, 7) for k in range(1, 22)]
    return fin(M, P, 'pier railing')


def bc_scope():
    """the coin telescope: looks at the water (-Y)"""
    M = F.Lazy(); P = [turned(M, 'pteal', [(0, 0), (.26, 0), (.26, .05), (.15, .1), (.085, .2), (.07, .95), (.1, 1.0), (.1, 1.06), (0, 1.07)], (0, 0, 0), None, 36), B(M, 'chrome', (.12, .1, .16), (0, 0, 1.12), .02), C.softbox('body', (.36, .5, .25), radius=.09, step=.035, mat=M['chrome'], loc=(0, 0, 1.31))]
    for s in (-1, 1): P += [turned(M, 'chrome', [(0, .24), (.075, .24), (.085, .34), (.078, .34), (.07, .3), (0, .3)], (s * .09, 0, 1.31), RX(90), 28), turned(M, 'dark', [(0, .31), (.07, .31)], (s * .09, 0, 1.31), RX(90), 24), turned(M, 'dark', [(0, .24), (.04, .24), (.05, .3), (.035, .31), (0, .29)], (s * .036, 0, 1.33), RX(-90), 24), pipe(M, 'pteal', [(s * .2, 0, 1.12), (s * .24, .1, 1.1), (s * .24, .3, 1.12)], .02, True)]
    P += [B(M, 'dark', (.004, .06, .012), (.182, -.02, 1.3), .001), F.letters('25¢', .07, M['pwhite'], (0, -.09, .6), depth=.004)]
    return fin(M, P, 'coin telescope')


# ------------------------------------------------------------------------------------------ the Ferris wheel. The wheel turns about Y; origin = its hub
WR = 13.2
def bc_wheelbase():
    """two A-frames and the loading platform; origin on the deck under the hub (15.4 up)"""
    M, P, H = F.Lazy(), [], 15.4
    for y in (-2.1, 2.1):
        for s in (-1, 1): P += [C.loft('leg', [[(s * (6.4 * (1 - t) + .15 * t) + a * w, y * (1 + .22 * (1 - t)) + b * w, H * t) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for t, w in ((0, .3), (.5, .24), (1, .19))], M['pwhite'], cap_start=True, cap_end=True, smooth=False), B(M, 'steelw', (1.3, 1.3, .14), (s * 6.4, y * 1.22, .07), .02)]
        for t in (.22, .45, .68): w = 6.4 * (1 - t); P.append(tube(M, 'pwhite', [(-w, y * (1 + .22 * (1 - t)), H * t), (w, y * (1 + .22 * (1 - t)), H * t)], .1))
        P.append(turned(M, 'pteal', [(0, -.3), (.62, -.3), (.7, -.2), (.7, .2), (.62, .3), (0, .3)], (0, y, H), RX(90), 40))
        for s in (-1, 1):
            n = 34
            for k in range(n): t = (k + .5) / n; P.append(turned(M, 'bulb', [(0, 0), (.045, .01), (.05, .04), (0, .08)], (s * (6.4 * (1 - t) + .15 * t), y * (1 + .22 * (1 - t)) + math.copysign(.29 - .1 * t, y), H * t), RX(-90 if y > 0 else 90), 10))
    P.append(tube(M, 'chrome', [(0, -2.6, H), (0, 2.6, H)], .22, False, 24))
    P += [B(M, 'deckw', (6.4, 2.2, .1), (0, -2.35, .75), .02), B(M, 'pteal', (6.5, 2.3, .16), (0, -2.35, .62), .02)]
    for i in range(3): P.append(B(M, 'deckw', (2.2, .34, .06), (0, -3.6 - i * .33, .58 - i * .2), .01))
    for x in (-3.15, -1.2, 1.2, 3.15): P += [B(M, 'pwhite', (.08, .08, 1.05), (x, -3.4, 1.3), .01)]
    for s in (-1, 1): P += [tube(M, 'pteal', [(s * 1.2, -3.4, z), (s * 3.15, -3.4, z), (s * 3.15, -1.35, z)], .03) for z in (1.25, 1.8)]
    P += [B(M, 'pteal', (.5, .4, 1.0), (2.6, -1.6, 1.3), .03), B(M, 'chrome', (.44, .3, .03), (2.6, -1.66, 1.82), .01, RX(14)), pipe(M, 'pred', [(2.6, -1.66, 1.83), (2.6, -1.74, 2.05)], .014), turned(M, 'pred', [(0, 0), (.03, .01), (.036, .035), (0, .07)], (2.6, -1.75, 2.03), None, 18)]
    P.append(turned(M, 'pteal', [(0, 0), (.4, 0), (.4, .7), (0, .75)], (-2.3, 1.6, .1), None, 30)); P.append(B(M, 'pwhite', (1.6, 1.0, .9), (-3.6, 1.6, .5), .04))
    return fin(M, P, 'the Ferris wheel, frame', dir=(.5, -1., .1))


def bc_wheel():
    M, P = F.Lazy(), []
    for y in (-1.05, 1.05):
        P += [ring(M, 'pwhite', WR, .11, y), ring(M, 'pwhite', WR - 1.5, .075, y), ring(M, 'pteal', WR * .5, .07, y), turned(M, 'pteal', [(0, -.12), (1.15, -.12), (1.2, 0), (1.15, .12), (0, .12)], (0, y, 0), RX(90), 48)]
        for i in range(16):
            a = TAU * i / 16; u = lambda r, b=0.: (r * math.sin(a + b), y, r * math.cos(a + b)); P.append(tube(M, 'pwhite', [u(1.), u(WR)], .06, False, 8))
            for s in (-1, 1): P.append(tube(M, 'steelw', [u(WR - 1.5, s * TAU / 32), u(WR)], .035, False, 6)); P.append(tube(M, 'steelw', [u(WR * .5), u(WR - 1.5, s * TAU / 32)], .02, False, 6))
            P.append(tube(M, 'led' if i % 2 else 'npk', [(q[0], y * 1.07, q[2]) for q in (u(1.4), u(WR - .3))], .035, False, 7))
        for i in range(128): a = TAU * i / 128; P.append(turned(M, 'bulb', [(0, 0), (.045, .01), (.05, .05), (0, .09)], (WR * math.sin(a), y * 1.09, WR * math.cos(a)), RX(90 if y < 0 else -90), 8))
        st = [(.95 if k % 2 == 0 else .42) for k in range(16)]; P.append(C.loft('star', [[(st[k] * math.sin(TAU * k / 16), yy, st[k] * math.cos(TAU * k / 16)) for k in range(16)] for yy in (y * 1.12, y * 1.16)], M['pyel'], cap_start=True, cap_end=True, smooth=False))
    for i in range(16): a = TAU * i / 16; P += [tube(M, 'chrome', [(WR * math.sin(a), -1.1, WR * math.cos(a)), (WR * math.sin(a), 1.1, WR * math.cos(a))], .06, False, 14), tube(M, 'steelw', [((WR - 1.5) * math.sin(a), -1.05, (WR - 1.5) * math.cos(a)), ((WR - 1.5) * math.sin(a), 1.05, (WR - 1.5) * math.cos(a))], .035, False, 8)]
    return fin(M, P, 'the Ferris wheel, wheel', dir=(.4, -1., .1))


def bc_gondola():
    """hangs from its pin: origin = the pin. The floor is 2.05 below, two seats face each other along X"""
    M, P = F.Lazy(), []
    def tub(z, k): return [((.95 * k) * math.copysign(abs(math.cos(a)) ** .6, math.cos(a)), (.72 * k) * math.copysign(abs(math.sin(a)) ** .6, math.sin(a)), z) for a in [TAU * i / 40 for i in range(40)]]
    P += [C.loft('tub', [tub(-2.22, .55), tub(-2.2, .8), tub(-2.05, .95), tub(-1.6, 1.02), tub(-1.12, 1.05)], M['ppink'], cap_start=True, uv=.6), C.loft('tubi', [tub(-1.12, 1.01), tub(-1.6, .98), tub(-2.04, .91)], M['pwhite'], cap_end=True), C.poly_tube('lip', tub(-1.11, 1.03), .035, M['chrome'], closed=True), C.poly_tube('band', tub(-1.5, 1.04), .03, M['pyel'], closed=True), C.poly_tube('led', tub(-2.13, .9), .022, M['led'], closed=True)]
    for s in (-1, 1):
        P += [C.softbox('seat', (.4, 1.05, .12), radius=.05, step=.04, mat=M['seat'], loc=(s * .62, 0, -1.62)), C.softbox('back', (.1, 1.05, .5), radius=.045, step=.04, mat=M['seat'], loc=(s * .82, 0, -1.3)), B(M, 'pwhite', (.34, 1.0, .36), (s * .64, 0, -1.86), .03)]
        for y in (-.6, .6): P.append(tube(M, 'pwhite', [(s * .8, y, -1.12), (s * .74, y * .98, -.55), (s * .5, y * .8, -.3)], .026))
    P += [C.loft('roof', [[(1.18 * q * math.cos(a) * (1 + .05 * math.cos(8 * a)), .98 * q * math.sin(a) * (1 + .05 * math.cos(8 * a)), z) for a in [TAU * i / 64 for i in range(64)]] for q, z in ((1.0, -.42), (1.0, -.36), (.7, -.2), (.3, -.08), (.05, -.04))], M['pwhite'], cap_start=True, cap_end=True), C.poly_tube('rl', [(1.2 * math.cos(a), 1. * math.sin(a), -.4) for a in [TAU * i / 48 for i in range(48)]], .02, M['npk'], closed=True)]
    for y in (-.85, .85): P.append(tube(M, 'chrome', [(0, y * 1.1, 0), (0, y * .5, -.12)], .035))
    P += [tube(M, 'chrome', [(0, -1.0, 0), (0, 1.0, 0)], .05), turned(M, 'chrome', [(0, -.1), (.06, -.1), (.06, .1), (0, .1)], (0, 0, -.02), None, 16), turned(M, 'chrome', [(0, -2.05), (.05, -2.05), (.03, -1.5), (.25, -1.47), (.25, -1.44), (0, -1.44)], (0, 0, 0), None, 28)]
    return fin(M, P, 'Ferris wheel gondola')


# ------------------------------------------------------------------------------------------ the booths on the pier. 6 m wide, 4 deep; the counter faces -Y
def booth(name, a, b, sign, neon, fill):
    M, P = F.Lazy(), []; W, De = 5.6, 3.6
    P.append(B(M, 'deckw', (W, De, .12), (0, 0, .06), .02))
    for k in range(18):
        z = .16 + k * .155; m = a if k % 2 else 'whitew'; P.append(B(M, m, (W, .05, .15), (0, De / 2 - .03, z + .075), .008))
        for s in (-1, 1): P.append(B(M, m, (.05, De, .15), (s * (W / 2 - .03), 0, z + .075), .008))
        if k < 6: P.append(B(M, m, (W, .05, .15), (0, -De / 2 + .03, z + .075), .008))
    P.append(B(M, 'palmw', (W + .1, .55, .06), (0, -De / 2 + .02, 1.12), .02))
    for s in (-1, 1): P += [B(M, 'whitew', (.14, .14, 2.95), (s * (W / 2 - .05), -De / 2 + .04, 1.47), .015), B(M, 'whitew', (.14, .14, 2.95), (s * (W / 2 - .05), De / 2 - .04, 1.47), .015)]
    P.append(B(M, 'whitew', (W + .5, De + .3, .1), (0, 0, 2.98), .02))
    # the striped awning with its scallops
    n = 14
    for i in range(n):
        x0, x1 = -W / 2 - .15 + (W + .3) * i / n, -W / 2 - .15 + (W + .3) * (i + 1) / n; m = b if i % 2 else 'cwhite'
        P.append(C.loft('aw', [[(x, -De / 2 - 1.25 * t + .05, 2.92 - .62 * t - .1 * math.sin(math.pi * t)) for t in (0, .25, .5, .75, 1)] for x in (x0, x1)], M[m], closed=False, uv=.6)); C.solidify(P[-1], .012, 0)
        P.append(C.loft('sc', [[(x0 + (x1 - x0) * u, -De / 2 - 1.2, 2.3 - (0 if v == 0 else .1 + .1 * math.sin(math.pi * u))) for v in (0, 1)] for u in [k / 6 for k in range(7)]], M[m], closed=False)); C.solidify(P[-1], .01, 0)
    for s in (-1, 1): P.append(tube(M, 'steelw', [(s * W / 2, -De / 2, 2.25), (s * (W / 2 + .05), -De / 2 - 1.18, 2.31)], .02))
    # the sign, its bulbs
    P.append(C.loft('sg', [[(2.5 * math.copysign(abs(math.cos(q)) ** .5, math.cos(q)), y, 3.75 + .62 * math.copysign(abs(math.sin(q)) ** .5, math.sin(q))) for q in [TAU * k / 48 for k in range(48)]] for y in (-De / 2 - .02, -De / 2 - .16)], M['pteal'], cap_start=True, cap_end=True, smooth=False))
    for k in range(40): q = TAU * k / 40; P.append(turned(M, 'bulb', [(0, 0), (.035, .01), (.04, .035), (0, .07)], (2.4 * math.copysign(abs(math.cos(q)) ** .5, math.cos(q)), -De / 2 - .16, 3.75 + .54 * math.copysign(abs(math.sin(q)) ** .5, math.sin(q))), RX(90), 10))
    hh = type('H', (), {'M': M, 'P': P}); sz = min(.72, 6.2 / len(sign)); D.text(hh, sign, sz, 'pwhite', (0, -De / 2 - .19, 3.74), 'script', .02); D.outline(hh, sign, sz, neon, (0, -De / 2 - .23, 3.74), 'script', .009)
    for x in (-1.6, 0, 1.6): P.append(turned(M, 'lampg', [(0, 0), (.1, -.02), (.12, -.1), (0, -.16)], (x, -.4, 2.9), None, 20))
    fill(M, P, W, De); return fin(M, P, name, dir=(.35, -1., .12))
def in_games(M, P, W, De):
    """ring toss: rows of bottles on steps, prizes hanging behind"""
    for r in range(3):
        P.append(B(M, 'yelw', (W - .5, .42, .8 + .25 * r), (0, .1 + r * .42, (.8 + .25 * r) / 2 + .1), .01))
        for i in range(17): P.append(F.bottle(M, ('board2', 'board4', 'board3')[(i + r) % 3], (-2.3 + i * .287, .1 + r * .42, .91 + .25 * r), .26, .036))
    q = random.Random(3)
    for i in range(11):                                       # bears: body, head, ears, limbs, snout
        x, z, y, m = -2.45 + i * .49, 2.18 + .16 * (i % 2), 1.5, ('cpink', 'caqua', 'cyel', 'ccoral')[i % 4]
        for l, s in (((0, 0, 0), (.27, .22, .32)), ((0, -.02, .24), (.23, .2, .21)), ((-.09, -.01, .35), (.09, .05, .09)), ((.09, -.01, .35), (.09, .05, .09)), ((-.15, -.05, .06), (.11, .11, .2)), ((.15, -.05, .06), (.11, .11, .2)), ((-.09, -.12, -.13), (.12, .2, .12)), ((.09, -.12, -.13), (.12, .2, .12))): P.append(C.softbox('bear', s, radius=min(s) * .49, step=min(s) * .3, mat=M[m], loc=(x + l[0], y + l[1], z + l[2])))
        P.append(C.softbox('sn', (.1, .08, .08), radius=.038, step=.025, mat=M['cwhite'], loc=(x, y - .12, z + .22))); P += [turned(M, 'pblack', [(0, -.012), (.012, 0), (0, .012)], (x + e, y - .118, z + .275), None, 10) for e in (-.045, .045)]; P.append(turned(M, 'pblack', [(0, -.012), (.016, 0), (0, .012)], (x, y - .165, z + .235), None, 10))
    for i in range(6): P.append(tube(M, 'pred' if i % 2 else 'pblue', [(-1.8 + .06 * math.cos(TAU * k / 20), -1.7 + .06 * math.sin(TAU * k / 20), 1.16 + i * .014) for k in range(20)], .007, True, 6))
def in_floss(M, P, W, De):
    """cotton candy: the machine with its pan, sticks of floss on a rail, the popcorn case"""
    P += [B(M, 'ppink', (.75, .65, .45), (-1.3, -.7, 1.05), .04), turned(M, 'chrome', [(0, 0), (.34, 0), (.46, .24), (.47, .26), (.44, .25), (.32, .03), (0, .03)], (-1.3, -.7, 1.28), None, 40), turned(M, 'chrome', [(0, .02), (.09, .02), (.08, .13), (0, .14)], (-1.3, -.7, 1.28), None, 24)]
    q = random.Random(6)
    for i in range(13):
        x = -2.3 + i * .38; z = 2.28; P.append(tube(M, 'pwhite', [(x, -1.3, z - .42), (x, -1.3, z)], .006, False, 6))
        P.append(C.softbox('floss', (.27, .27, .34), radius=.13, step=.035, mat=M[('cpink', 'caqua', 'cwhite')[i % 3]], deform=lambda co, h, r: co * (1 + .06 * __import__('numpy').sin(co[:, 2:3] * 40 + co[:, 0:1] * 25)), loc=(x, -1.3, z + .05)))
    P.append(tube(M, 'chrome', [(-2.5, -1.3, 2.0), (2.5, -1.3, 2.0)], .012)); P += [B(M, 'pred', (.8, .6, .35), (1.2, -.6, 1.0), .03), B(M, 'clear_p', (.76, .56, .7), (1.2, -.6, 1.52), .01), B(M, 'pred', (.84, .64, .12), (1.2, -.6, 1.92), .03)]
    for i in range(150): P.append(C.softbox('pop', (.045, .05, .04), radius=.018, step=.02, mat=M['cwhite' if i % 5 else 'cyel'], loc=(1.2 + q.uniform(-.34, .34), -.6 + q.uniform(-.24, .24), 1.2 + q.random() ** 2 * .3)))
    P.append(B(M, 'pwhite', (W - .6, .6, .9), (0, 1.3, .55), .03))
def in_snacks(M, P, W, De):
    """hot dogs, fries and lemonade"""
    P += [B(M, 'chrome', (W - .5, .75, .95), (0, 1.25, .55), .02), B(M, 'chrome', (1.5, .6, .14), (-1.3, 1.25, 1.1), .02)]
    for i in range(6): P.append(F.hotdog(M, (-1.9 + i * .24, 1.2, 1.19), 90))
    for x, m in ((.6, 'board3'), (1.2, 'board4'), (1.8, 'board2')): P += [turned(M, m, [(0, 0), (.17, 0), (.18, .42), (0, .42)], (x, 1.25, 1.14), None, 32), turned(M, 'clear_p', [(.19, 0), (.2, .46), (0, .47)], (x, 1.25, 1.12), None, 32), turned(M, 'chrome', [(0, .46), (.2, .46), (.18, .54), (0, .56)], (x, 1.25, 1.12), None, 32), pipe(M, 'chrome', [(x, 1.04, 1.18), (x, .98, 1.18), (x, .97, 1.13)], .013)]
    for i in range(5): P.append(turned(M, 'pred', [(0, 0), (.035, 0), (.048, .14), (.044, .14), (.03, .01), (0, .01)], (-.4 - i * .13, -1.75, 1.15), None, 20))
    P += list(F.menu_board(M, 2.2, 1.0, (0, De / 2 - .1, 2.2), 'BOARDWALK', [('HOT DOG', '4'), ('FRIES', '3'), ('LEMONADE', '3')]))
F.Lazy.MAKE['clear_p'] = lambda: flat('clear_pane', (.8, .88, .9), .04, alpha=.22, ior=1.5)
def bc_booth_a(): return booth('ring toss booth', 'coralw', 'ccoral', 'Ring Toss', 'npk', in_games)
def bc_booth_b(): return booth('cotton candy booth', 'pinkw', 'cpink', 'Cotton Candy', 'npk', in_floss)
def bc_booth_c(): return booth('snack booth', 'aquaw', 'caqua', 'Hot Dogs', 'led', in_snacks)


def bc_ticket():
    M, P = F.Lazy(), []; n = 6
    pt = lambda r, k, z: (r * math.cos(TAU * (k + .5) / n), r * math.sin(TAU * (k + .5) / n), z)
    P += [C.loft('b', [[pt(1.05, k, z) for k in range(n)] for z in (0, 1.05)], M['pteal'], cap_start=True, cap_end=True, smooth=False, uv=.6), C.loft('ct', [[pt(r, k, z) for k in range(n)] for r, z in ((1.05, 1.05), (1.2, 1.06), (1.2, 1.12), (1.0, 1.13))], M['pwhite'], smooth=False), C.loft('gl', [[pt(.98, k, z) for k in range(n)] for z in (1.12, 2.35)], M['clear_p'], smooth=False), C.loft('inn', [[pt(.5, k, z) for k in range(n)] for z in (1.05, 1.3)], M['palmw'], cap_end=True, smooth=False), C.loft('rf', [[pt(r, k, z) for k in range(n)] for r, z in ((1.0, 2.3), (1.4, 2.34), (1.4, 2.6), (1.0, 2.75), (.5, 3.2), (.06, 3.9))], M['ppink'], cap_start=True, cap_end=True, smooth=False)]
    for k in range(n): P += [tube(M, 'pwhite', [pt(1.02, k, 0), pt(1.02, k, 2.35)], .05), tube(M, 'pyel', [pt(1.4, k, 2.6), pt(.5, k, 3.2), pt(.06, k, 3.9)], .025)] + [turned(M, 'bulb', [(0, 0), (.035, .01), (.04, .04), (0, .07)], tuple(a + (b - a) * t for a, b, t in zip(pt(1.42, k, 2.47), pt(1.42, k + 1, 2.47), (t,) * 3)), None, 10) for t in (.1, .3, .5, .7, .9)]
    P += [turned(M, 'gold', [(0, 3.85), (.09, 3.9), (.13, 4.02), (.09, 4.13), (0, 4.18)], (0, 0, 0), None, 24), F.letters('TICKETS', .3, M['pwhite'], (0, -1.24, 2.47), depth=.02), turned(M, 'dark', [(0, 0), (.09, 0), (.09, .01), (0, .01)], (0, -.86, 1.5), RX(90), 24)]
    return fin(M, P, 'ticket booth')


# ------------------------------------------------------------------------------------------ on the sand
def thatch(M, P, x0, x1, y0, y1, z0, zr, seed):
    """a hipped palm roof: courses of ragged fronds, thick at the eaves"""
    q = random.Random(seed); xm, ym = (x0 + x1) / 2, (y0 + y1) / 2; hl = max(0, (x1 - x0) - (y1 - y0)) / 2; n = 11
    for c in range(n):
        t0, t1 = c / n, min(1, (c + 1.7) / n)
        def ringp(t): a, b = (x1 - x0) / 2 * (1 - t) + hl * t, (y1 - y0) / 2 * (1 - t); return a, b
        for side in range(4):
            a0, b0 = ringp(t0); a1, b1 = ringp(t1); L = 2 * (a0 if side % 2 == 0 else b0); m = max(2, int(L / .13)); sg = -1 if side < 2 else 1
            for i in range(m):
                u = (i + .5) / m * 2 - 1; w = L / m * .85
                lo = (u * a0, sg * b0) if side % 2 == 0 else (-sg * a0, u * b0); hi = (max(-a1, min(a1, u * a1)), sg * b1) if side % 2 == 0 else (-sg * a1, max(-b1, min(b1, u * b1)))
                j = q.uniform(-.09, .03); zl, zh = z0 + (zr - z0) * t0 + j + .05, z0 + (zr - z0) * t1 + .05; ox, oy = (w / 2, 0) if side % 2 == 0 else (0, w / 2); dn = 1.03 + .02 * q.random()
                P.append(C.mesh_obj('fr', [(xm + lo[0] * dn - ox, ym + lo[1] * dn - oy, zl), (xm + lo[0] * dn + ox * .3, ym + lo[1] * dn + oy * .3, zl - .05), (xm + lo[0] * dn + ox, ym + lo[1] * dn + oy, zl + .02), (xm + hi[0] + ox, ym + hi[1] + oy, zh), (xm + hi[0], ym + hi[1], zh + .03), (xm + hi[0] - ox, ym + hi[1] - oy, zh)], [(0, 1, 4, 5), (1, 2, 3, 4)] if (side in (0, 3)) else [(5, 4, 1, 0), (4, 3, 2, 1)], M['thatch'])); C.uv_box(P[-1], .8); C.solidify(P[-1], .02, 0)
    P.append(tube(M, 'thatch', [(xm - hl - .15, ym, zr + .08), (xm + hl + .15, ym, zr + .08)], .13))


def bc_bar():
    """the Tiki bar: counter on three sides, stools, the back bar with its bottles; 8 x 5.6"""
    M, P = F.Lazy(), []; q = random.Random(12)
    P.append(B(M, 'deckw', (8.2, 5.8, .14), (0, .4, .05), .02))
    for x in (-3.8, 0, 3.8):
        for y in (-1.9, 2.9):
            if x == 0 and y < 0: continue
            P.append(turned(M, 'palmw', [(0, 0), (.15, 0), (.12, 1.2), (.115, 2.75), (0, 2.75)], (x, y, .1), None, 18)); [P.append(turned(M, 'ropeb', [(.125, 0), (.15, .02), (.15, .1), (.125, .12)], (x, y, zz), None, 18)) for zz in (.6, 2.5)]
    cnt = [(-3.1, 1.6), (-3.1, -1.5), (3.1, -1.5), (3.1, 1.6)]
    for (a, b), (c, d) in zip(cnt, cnt[1:]):
        L = math.hypot(c - a, d - b); n = round(L / .1); hz = abs(d - b) < .1
        for i in range(n): t = (i + .5) / n; P.append(turned(M, 'bamboo', [(0, .12), (.046, .12), (.044, .42), (.05, .44), (.044, .46), (.044, .8), (.05, .82), (.044, .84), (.044, 1.12), (0, 1.12)], (a + (c - a) * t, b + (d - b) * t, 0), None, 9))
        P.append(B(M, 'palmw', (L + .55, .55, .06) if hz else (.55, L + .3, .06), ((a + c) / 2, (b + d) / 2, 1.17), .025))
    for i in range(6): x = -2.5 + i; P += [turned(M, 'palmw', [(0, .74), (.19, .74), (.2, .77), (.19, .8), (0, .81)], (x, -2.2, 0), None, 28)] + [tube(M, 'bamboo', [(x + .11 * cosr(a), -2.2 + .11 * sinr(a), .75), (x + .2 * cosr(a), -2.2 + .2 * sinr(a), .1)], .02) for a in (45, 135, 225, 315)] + [tube(M, 'bamboo', [(x + .17 * cosr(a), -2.2 + .17 * sinr(a), .33) for a in range(0, 360, 30)], .012, True, 7)]
    P += [B(M, 'palmw', (5.6, .1, 2.2), (0, 2.7, 1.2), .01), B(M, 'palmw', (5.4, .6, .9), (0, 2.3, .55), .02)]
    for r in range(3):
        P.append(B(M, 'palmw', (5.2, .28, .04), (0, 2.52, 1.25 + r * .4), .01))
        for i in range(24): P.append(F.bottle(M, ('board2', 'board3', 'board4', 'board1', 'plime')[q.randrange(5)], (-2.45 + i * .213 + q.uniform(-.02, .02), 2.5, 1.27 + r * .4), q.uniform(.24, .32), .036))
    for x in (-2.4, -1.9, 2.3): P += [turned(M, 'clear_p', [(0, 0), (.03, .0), (.045, .14), (.04, .14), (.028, .01)], (x, -1.4, 1.2), None, 20), turned(M, 'board3', [(0, .01), (.027, .01), (.038, .11), (0, .11)], (x, -1.4, 1.2), None, 20), tube(M, 'ppink', [(x, -1.4, 1.22), (x + .03, -1.4, 1.42)], .004, False, 6)]
    P += [turned(M, 'chrome', [(0, 0), (.09, 0), (.08, .24), (.05, .26), (.04, .3), (0, .31)], (-.8, 2.25, 1.0), None, 24), B(M, 'chrome', (.6, .4, .05), (1.2, 2.2, 1.02), .01)]
    thatch(M, P, -4.7, 4.7, -2.9, 3.7, 2.75, 4.7, 7)
    for i in range(27): t = i / 26; x = -4.3 + 8.6 * t; P.append(turned(M, 'bulb', [(0, 0), (.04, -.02), (.045, -.07), (0, -.11)], (x, -2.75, 2.62 - .12 * abs(math.sin(t * 5 * math.pi))), None, 12))
    P.append(tube(M, 'pblack', [(-4.3 + 8.6 * k / 80, -2.75, 2.63 - .12 * abs(math.sin(k / 80 * 5 * math.pi))) for k in range(81)], .006, False, 5))
    P.append(C.loft('sg', [[(1.75 * math.cos(a), y, 3.15 + .42 * math.sin(a) * (1 + .1 * math.cos(3 * a))) for a in [TAU * k / 40 for k in range(40)]] for y in (-2.95, -3.02)], M['palmw'], cap_start=True, cap_end=True, smooth=False)); hh = type('H', (), {'M': M, 'P': P}); D.text(hh, 'High Tide', .56, 'pwhite', (0, -3.04, 3.16), 'script', .015); D.outline(hh, 'High Tide', .56, 'npk', (0, -3.07, 3.16), 'script', .01)
    return fin(M, P, 'the High Tide bar', dir=(.5, -1., .2))


def bc_table():
    M = F.Lazy()
    P = [turned(M, 'palmw', [(0, -.1), (.09, -.1), (.075, .7), (0, .7)], (0, 0, 0), None, 18), turned(M, 'palmw', [(0, .7), (.5, .7), (.51, .73), (.5, .76), (0, .76)], (0, 0, 0), None, 40)] + [at(p, (0, 0, 0)) for p in F.canopy(M, 1.3, 2.25, .5, ['caqua', 'cwhite'], sides=8, scallop=.09)] + [turned(M, 'bamboo', [(0, .7), (.022, .7), (.02, 2.3), (0, 2.32)], (0, 0, 0), None, 14)]
    for a in (0, 90, 180, 270): x, y = .82 * cosr(a), .82 * sinr(a); P += [turned(M, 'palmw', [(0, -.08), (.15, -.08), (.13, .38), (.17, .4), (.17, .44), (0, .45)], (x, y, 0), None, 22)]
    return fin(M, P, 'beach bar table')


def bc_hut():
    """surf and jet ski hire; 8 x 5"""
    M, P = F.Lazy(), []; W, De = 7.6, 4.4
    P.append(B(M, 'deckw', (W + .6, De + 1.4, .14), (0, -.3, .05), .02))
    for k in range(17):
        z = .14 + k * .16; m = ('bluew', 'whitew', 'yelw')[0 if k < 5 else 1 if k < 14 else 2]
        P.append(B(M, m, (W, .05, .152), (0, De / 2, z + .08), .008))
        for s in (-1, 1): P.append(B(M, m, (.05, De, .152), (s * W / 2, 0, z + .08), .008))
        if k < 6 or k > 14: P.append(B(M, m, (W, .05, .152), (0, -De / 2, z + .08), .008))
        else: [P.append(B(M, m, (1.1, .05, .152), (s * (W / 2 - .55), -De / 2, z + .08), .008)) for s in (-1, 1)]
    P += [B(M, 'palmw', (W - 2, .6, .06), (0, -De / 2 - .1, 1.13), .02)]
    P.append(C.loft('hatch', [[(x, -De / 2 - .03 - 1.5 * t, 2.5 + .25 * t) for t in (0, 1)] for x in (-W / 2 + 1.1, W / 2 - 1.1)], M['bluew'], closed=False, uv=.7)); C.solidify(P[-1], .05, 0); [P.append(tube(M, 'chrome', [(s * 2.4, -De / 2, 1.9), (s * 2.4, -De / 2 - 1.35, 2.68)], .018)) for s in (-1, 1)]
    for i in range(24): P.append(B(M, 'aquaw' if i % 2 else 'whitew', ((W + .9) / 24, De + 1.3, .05), (-(W + .9) / 2 + (i + .5) * (W + .9) / 24, 0, 3.14), .01, RX(-7)))
    lf = board_mesh(M, 'board4', 'board1', 2.6); [P.append(at(p, (0, -De / 2 - .5, 3.75), RX(90) @ RZ(0) @ RY(0) if 0 else RZ(90) @ RX(0) @ RY(-90))) for p in lf]
    hh = type('H', (), {'M': M, 'P': P}); D.text(hh, 'Surf & Ski', .62, 'pwhite', (0, -De / 2 - .7, 3.72), 'script', .02); D.outline(hh, 'Surf & Ski', .62, 'led', (0, -De / 2 - .74, 3.72), 'script', .01)
    for i in range(6): x = -2.6 + i * 1.04; m = ('porange', 'pyel', 'pred')[i % 3]; P += [C.softbox('vest', (.42, .14, .5), radius=.06, step=.045, mat=M[m], loc=(x, De / 2 - .14, 1.85)), B(M, 'pblack', (.44, .16, .035), (x, De / 2 - .14, 1.8), .01), B(M, 'pblack', (.44, .16, .035), (x, De / 2 - .14, 1.98), .01)]
    P += [B(M, 'dark', (1.3, .03, .9), (W / 2 - 1.0 - 3.0, De / 2 - .06, 1.0), .01)]
    for r, (a, b) in enumerate((('SURFBOARD', '12'), ('JET SKI', '45'), ('LESSON', '30'))): P += [F.letters(a, .11, M['pwhite'], (-W / 2 + .5, -De / 2 - .035, 2.0 - r * .22), depth=.004)]
    return fin(M, P, 'surf and jet ski hire', dir=(.5, -1., .2))


def board_mesh(M, top, bot, L=2.2, w=.56, th=.065, stripe=None):
    """a surfboard lying flat, nose to -Y, rocker at both ends, three fins; origin under its middle"""
    n = 30; rings = []
    for i in range(n + 1):
        t = i / n; y = -L / 2 + L * t; k = max(.012, math.sin(math.pi * min(1, max(0, (.02 + .96 * t)))) ** .52) * (1 - .16 * (t - .45)); hw = w / 2 * k; h = th * (.25 + .75 * math.sin(math.pi * (.06 + .88 * t)) ** .6); rk = .16 * max(0, .32 - t) ** 2 / .1 + .05 * max(0, t - .75) ** 2 / .06
        rings.append([(hw * c, y, rk + h * z) for c, z in ((-1, .5), (-.93, .18), (-.7, .02), (0, 0), (.7, .02), (.93, .18), (1, .5), (.93, .8), (.7, .96), (0, 1.05), (-.7, .96), (-.93, .8))])
    P = [C.loft('board', rings, M[top], cap_start=True, cap_end=True, uv=1.)]
    P.append(tube(M, 'palmw', [(0, -L / 2 + L * t, .16 * max(0, .32 - t) ** 2 / .1 + .05 * max(0, t - .75) ** 2 / .06 + th * (.25 + .75 * math.sin(math.pi * (.06 + .88 * t)) ** .6) * 1.05) for t in [.03 + .94 * k / 40 for k in range(41)]], .004, False, 6))
    for s, q in ((-1, .42), (1, .42), (-1, .30), (1, .30)):
        P.append(tube(M, bot, [(s * w * q * math.sin(math.pi * min(1, .06 + .9 * t)) ** .5, -L / 2 + L * t, .16 * max(0, .32 - t) ** 2 / .1 + .05 * max(0, t - .75) ** 2 / .06 + th * (.25 + .75 * math.sin(math.pi * (.06 + .88 * t)) ** .6) * .985) for t in [.12 + .76 * k / 30 for k in range(31)]], .009, False, 6))
    for x, y, h in ((0, L / 2 - .12, .13), (-.15, L / 2 - .36, .11), (.15, L / 2 - .36, .11)): P.append(C.loft('fin', [[(x - .004, y, 0.01), (x + .004, y, .01), (x + .004, y - .12, .01), (x - .004, y - .12, .01)], [(x - .002, y + .06, -h), (x + .002, y + .06, -h), (x + .002, y + .03, -h), (x - .002, y + .03, -h)]], M['pblack'], cap_start=True, cap_end=True, smooth=False))
    P.append(B(M, 'pblack', (.3, .24, .008), (0, L / 2 - .32, th * .95 + .012), .003))
    return P
def bc_board(): M = F.Lazy(); return fin(M, board_mesh(M, 'board1', 'board2'), 'surfboard')


def bc_boards():
    M, P = F.Lazy(), []
    for x in (-1.7, 1.7): P += [B(M, 'whitew', (.09, .09, 1.25), (x, .1, .5), .012), B(M, 'whitew', (.09, .7, .09), (x, -.05, .05), .012)]
    for z, y in ((.98, .1), (.2, .1)): P.append(B(M, 'whitew', (3.5, .07, .08), (0, y, z), .012))
    for i, (a, b, L) in enumerate((('board1', 'board4', 2.3), ('board3', 'board1', 2.0), ('board2', 'board3', 2.6), ('board4', 'board1', 2.1), ('board1', 'board2', 2.5), ('board2', 'board1', 1.9))): P += [at(p, (-1.4 + i * .56, -.12 + .0 * i, L / 2 - .03), RX(-84) @ RZ(0)) for p in board_mesh(M, a, b, L, .5)]
    return fin(M, P, 'rack of surfboards')


def bc_volley():
    M, P = F.Lazy(), []; W = 9.5; sag = lambda x: .06 * (1 - (2 * x / W) ** 2)
    for s in (-1, 1): P += [turned(M, 'pyel', [(0, -.4), (.06, -.4), (.055, 2.55), (.04, 2.6), (0, 2.6)], (s * W / 2, 0, 0), None, 24), C.softbox('pad', (.24, .24, 1.75), radius=.09, step=.06, mat=M['cnavy'], loc=(s * W / 2, 0, .98)), tube(M, 'ropeb', [(s * W / 2, 0, 2.5), (s * (W / 2 + 1.4), 0, .0)], .009, False, 6)]
    xs = [-W / 2 + .12 + (W - .24) * k / 24 for k in range(25)]
    for z in (2.43, 1.47): o = C.loft('bd', [[(x, 0, z - sag(x) + .04), (x, 0, z - sag(x) - .04)] for x in xs], M['cyel'], closed=False, uv=.4); C.solidify(o, .012, 0); P.append(o)
    for k in range(82): x = -W / 2 + .12 + (W - .24) * k / 81; P.append(tube(M, 'pblack', [(x, 0, 1.47 - sag(x)), (x, 0, 2.43 - sag(x))], .0035, False, 4))
    for j in range(1, 9): P.append(tube(M, 'pblack', [(x, 0, 1.47 + .96 * j / 9 - sag(x)) for x in xs], .0035, False, 4))
    return fin(M, P, 'beach volleyball net')
def bc_ball():
    """a volleyball, its panels in three colours"""
    import bpy, bmesh
    M = F.Lazy(); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=17, use_grid_fill=True); me = bpy.data.meshes.new('ball')
    ms = ['pwhite', 'pyel', 'pblue']
    for f in bm.faces:
        c = f.calc_center_median(); ax = max(range(3), key=lambda i: abs(c[i])); u = c[(ax + 1) % 3]; f.material_index = 0 if abs(u) < .333 else (1 if (ax + (u > 0)) % 2 else 2)
    seam = []
    for v in bm.verts:
        c = v.co.copy(); ax = max(range(3), key=lambda i: abs(c[i])); u = c[(ax + 1) % 3]; g = min(abs(abs(u) - .333), 1 - abs(u), 1 - abs(c[(ax + 2) % 3])); v.co = c.normalized() * .105 * (1 - .02 * max(0, 1 - g / .06))
    bm.to_mesh(me); [me.materials.append(M[m]) for m in ms]; [setattr(p, 'use_smooth', True) for p in me.polygons]; return fin(M, [C.link(bpy.data.objects.new('ball', me))], 'volleyball')


def guard(a, b, c, shape, no):
    """a lifeguard house on legs, each a different one: deck, ramp, rails, shutters, roof; 3.6 wide"""
    M, P = F.Lazy(), []; zf = 1.5
    for x in (-1.5, 1.5):
        for y in (-1.6, .2, 2.0): P += [B(M, 'whitew', (.17, .17, zf + .5), (x, y, zf / 2 - .25), .02)]
        P += [tube(M, 'whitew', [(x, -1.6, .2), (x, .2, zf - .1)], .05), tube(M, 'whitew', [(x, .2, zf - .1), (x, 2., .2)], .05)]
    for k in range(27): P.append(B(M, 'deckw', (3.5, .15, .045), (0, -1.95 + k * .16, zf), .008))
    y0, y1, hx, h = -.55, 2.05, 1.35, 2.1; n = 14
    for k in range(n):
        z = zf + .03 + (k + .5) * h / n; m = a if k % 4 < 2 else b; hh = h / n - .008; op = 4 <= k <= 10
        P.append(B(M, m, (hx * 2, .045, hh), (0, y1, z), .008))
        for s in (-1, 1):
            if op: P += [B(M, m, (.045, .5, hh), (s * hx, y0 + .25, z), .008), B(M, m, (.045, .5, hh), (s * hx, y1 - .25, z), .008)]
            else: P.append(B(M, m, (.045, y1 - y0, hh), (s * hx, (y0 + y1) / 2, z), .008))
            if k <= 11: P.append(B(M, m, (.32, .045, hh), (s * (hx - .16), y0, z), .008))
        if k < 5: P.append(B(M, m, (1.0, .045, hh), (.7, y0, z), .008))
        if k > 11: P.append(B(M, m, (hx * 2, .045, hh), (0, y0, z), .008))
    for s in (-1, 1): P.append(B(M, c, (.04, 1.5, 1.05), (s * (hx + .42), (y0 + y1) / 2, zf + 1.85), .01, RY(s * -52)))   # shutters propped open
    top = zf + h
    if shape == 0: prof = [(x, top + .12 + .75 * (1 - (x / 2.0) ** 2)) for x in [-2.0 + 4 * k / 20 for k in range(21)]]
    elif shape == 1: prof = [(-2.05, top + .02), (0, top + 1.05), (2.05, top + .02)]
    else: prof = [(-2., top + .85), (2., top + .1)]
    r = C.loft('roof', [[(x, y, z) for x, z in prof] for y in (-1.6, 2.5)], M[c], closed=False, smooth=shape == 0, uv=.7); C.solidify(r, .07, 0); P.append(r)
    for y in (y0, y1): P.append(C.loft('gab', [[(max(-hx, min(hx, x)), yy, top) for x, z in prof] if q else [(max(-hx, min(hx, x)), yy, z) for x, z in prof] for yy, q in ((y, 1), (y, 0))], M[b], closed=False, smooth=False, uv=.7)); C.solidify(P[-1], .04, 0)
    for s in (-1, 1): P.append(tube(M, 'whitew', [(s * 1.6, -1.8, zf), (s * 1.6, -1.8, top + (.4 if shape == 0 else .25))], .05))
    for s in (-1, 1): P += [tube(M, 'pwhite', [(s * 1.68, .0 - .55, z), (s * 1.68, -1.9, z), (s * .02 if s > 0 else -.0, -1.9, z)], .028) for z in (zf + .5, zf + .95)]
    for x in (-1.68, 0, 1.68): P.append(B(M, 'pwhite', (.07, .07, 1.0), (x, -1.9, zf + .5), .01))
    # the ramp down the left side towards the water, a rescue board, buoy, flag
    P.append(at(C.rbox('ramp', (1.0, 3.6, .07), (0, 0, 0), M['deckw'], bev=.01), (-2.25, .2, zf / 2 - .05), RX(-24.5))); [P.append(tube(M, 'pwhite', [(-2.25 + s * .5, -1.45 + .1, zf + .85), (-2.25 + s * .5, 1.85, .82)], .026)) for s in (-1,)]; [P.append(tube(M, 'pwhite', [(-2.75, y, z), (-2.75, y, z + .95)], .024)) for y, z in ((-1.3, zf - .1), (.25, .72), (1.8, .0))]; P.append(B(M, 'deckw', (.95, .8, .06), (-2.2, -1.65, zf - .01), .01)); P.append(B(M, 'whitew', (.12, .12, zf), (-2.6, -1.6, zf / 2 - .1), .01))
    P += [at(p, (1.62, .7, zf + .55), RY(90) @ RZ(0)) for p in board_mesh(M, 'board1', 'board4', 2.9, .52)]
    P.append(tube(M, 'pred', [(.7 + .27 * cosr(t), y0 - .06, zf + .62 + .27 * sinr(t)) for t in range(0, 360, 12)], .065, True, 12)); [P.append(tube(M, 'pwhite', [(.7 + .27 * cosr(t + d), y0 - .06, zf + .62 + .27 * sinr(t + d)) for d in (-9, -3, 3, 9)], .068, False, 12)) for t in (45, 135, 225, 315)]
    P += [tube(M, 'steelw', [(1.5, 2.2, top), (1.5, 2.2, top + 3.0)], .025), C.loft('flag', [[(1.5 + .95 * t, 2.2 + .09 * math.sin(t * 7), top + z + .06 * math.sin(t * 5)) for z in (2.3, 2.6, 2.9)] for t in [k / 14 for k in range(15)]], M[('cyel', 'ccoral', 'caqua')[no % 3]], closed=False)]; C.solidify(P[-1], .008, 0)
    P += [F.letters('LIFEGUARD', .24, M['pwhite'], (0, y0 - .03, zf + 1.96), depth=.015), F.letters(str(no), .8, M['pwhite'], (0, 2.09, 0), depth=.02)]; P[-1] = at(P[-1], (0, 0, zf + 1.1), None) if 0 else P[-1]
    P[-1].matrix_basis = Matrix.Translation(Vector((0, y1 + .04, zf + 1.1))) @ RZ(180) @ Matrix.Translation(Vector((0, -2.09, 0))) @ P[-1].matrix_basis
    P += [C.softbox('chair', (.6, .55, .08), radius=.035, step=.04, mat=M['cnavy'], loc=(-.6, -1.2, zf + .5)), C.softbox('chb', (.6, .08, .6), radius=.035, step=.04, mat=M['cnavy'], loc=(-.6, -.92, zf + .85))] + [tube(M, 'chrome', [(-.6 + s * .28, y, zf + .02), (-.6 + s * .28, -.2 - y - 2.2, zf + .5)], .014) for s in (-1, 1) for y in (-1.45, -.95)]
    return fin(M, P, 'lifeguard house', dir=(-.8, -1., .25))
def bc_guard_a(): return guard('pinkw', 'whitew', 'aquaw', 0, 1)
def bc_guard_b(): return guard('aquaw', 'yelw', 'coralw', 1, 2)
def bc_guard_c(): return guard('yelw', 'whitew', 'bluew', 2, 3)


def para(m1, m2, sides):
    M = F.Lazy(); P = [turned(M, 'pwhite', [(0, -.3), (.021, -.3), (.021, 2.2), (0, 2.2)], (0, 0, 0), None, 18)] + [at(p, (0, 0, 0), RX(5)) for p in F.canopy(M, 1.4, 2.3, .44, [m1, m2], sides=sides, scallop=.08)] + [turned(M, 'wsand', [(0, .07), (.06, .06), (.16, .02), (.26, -.03), (0, -.03)], (0, 0, 0), None, 24)]; return fin(M, P, 'beach umbrella')
def bc_parasol_a(): return para('cpink', 'cwhite', 8)
def bc_parasol_b(): return para('caqua', 'cyel', 8)
def bc_parasol_c(): return para('ccoral', 'cwhite', 10)
def towel(cs):
    M, P, q = F.Lazy(), [], random.Random(len(cs[0])); n, L, W = 12, 1.75, .85; f = lambda x, y: .014 + .012 * math.sin(x * 9 + y * 4) + .01 * math.sin(y * 13 + x * 3) + (.05 * max(0, y - .72) * 6 if x > .1 else 0)
    for i in range(n):
        ys = [-L / 2 + L * (i + k / 3) / n for k in range(4)]; P.append(C.loft('t', [[(x, y, f(x, y)) for y in ys] for x in [-W / 2 + W * k / 14 for k in range(15)]], M[cs[(0 if i % 4 else 1) if len(cs) == 2 else i % len(cs)]], closed=False, uv=.4)); C.solidify(P[-1], .008, 1)
    P += [C.softbox('bag', (.42, .2, .3), radius=.08, step=.04, mat=M['ccoral'], loc=(W / 2 + .3, .5, .14)), tube(M, 'ropeb', [(W / 2 + .18, .5, .26), (W / 2 + .2, .5, .44), (W / 2 + .4, .5, .44), (W / 2 + .42, .5, .26)], .011)] + [C.softbox('flip', (.095, .26, .022), radius=.01, step=.02, mat=M['pteal'], loc=(-W / 2 - .2 - s * .13, -.3 + s * .05, .015)) for s in (0, 1)]
    return fin(M, P, 'beach towel and bag')
def bc_towel_a(): return towel(['cpink', 'cwhite'])
def bc_towel_b(): return towel(['caqua', 'cyel', 'cwhite'])
def bc_cooler():
    M = F.Lazy(); P = [C.softbox('c', (.58, .36, .3), radius=.05, step=.03, mat=M['pteal'], loc=(0, 0, .16)), C.softbox('l', (.6, .38, .09), radius=.035, step=.03, mat=M['pwhite'], loc=(0, 0, .35)), tube(M, 'pwhite', [(-.3, 0, .24), (-.34, 0, .27), (-.34, 0, .44), (.34, 0, .44), (.34, 0, .27), (.3, 0, .24)], .012)] + [F.bottle(M, m, (x, -.34, 0), .24, .034) for x, m in ((-.1, 'board4'), (.03, 'plime'))]; return fin(M, P, 'cool box')
def bc_drink():
    """a tall glass from the High Tide: ice, a straw, a slice of lime, a paper umbrella. Origin where the hand closes; stands along Z"""
    M = F.Lazy(); P = [turned(M, 'clear_p', [(0, -.075), (.026, -.075), (.03, -.02), (.036, .085), (.034, .085), (.028, -.018), (.024, -.066), (0, -.066)], (0, 0, 0), None, 32), turned(M, 'board3', [(0, -.064), (.0235, -.064), (.0275, -.018), (.0325, .062), (0, .064)], (0, 0, 0), None, 32), tube(M, 'ppink', [(-.012, .004, -.05), (.012, -.004, .09), (.02, -.008, .15), (.036, -.012, .165)], .0032, False, 8)]
    P.append(at(C.loft('lime', [[(.026 * cosr(a), .026 * sinr(a), z) for a in range(0, 360, 12)] for z in (-.003, .003)], M['plime'], cap_start=True, cap_end=True), (-.033, 0, .088), RX(80) @ RY(18)))
    P += [tube(M, 'palmw', [(.0, .018, .03), (-.006, .034, .15)], .0014, False, 6), at(C.loft('umb', [[((.001 + .036 * q) * cosr(a) * (1 + .03 * math.cos(math.radians(a * 8))), (.001 + .036 * q) * sinr(a), .012 - .016 * q ** 1.4) for a in range(0, 360, 9)] for q in (0, .3, .6, 1)], M['pyel'], closed=True), (-.006, .034, .146), RX(-8))]
    for x, y, z in ((.008, .008, .05), (-.01, -.008, .044), (.002, -.014, .054)): P.append(at(C.softbox('ice', (.018, .018, .018), radius=.004, step=.006, mat=M['clear_p'], loc=(0, 0, 0)), (x, y, z), RZ(x * 3000) @ RX(20)))
    return fin(M, P, 'drink from the beach bar')
def bc_floss():
    """cotton candy on its paper cone; origin where the hand closes"""
    M = F.Lazy(); P = [turned(M, 'pwhite', [(0, -.11), (.004, -.11), (.026, .1), (.024, .1), (0, .08)], (0, 0, 0), None, 28)]; q = random.Random(4); rings = []
    for i in range(23):
        t = i / 22; r = .092 * math.sin(math.pi * (.06 + .92 * t)) ** .62 * (1.08 - .3 * t); rings.append([(r * (1 + .07 * math.sin(3 * math.radians(a) + t * 9) + .045 * math.sin(7 * math.radians(a) - t * 13)) * cosr(a), r * (1 + .07 * math.sin(3 * math.radians(a) + t * 9) + .045 * math.sin(7 * math.radians(a) - t * 13)) * sinr(a), .055 + .25 * t) for a in range(0, 360, 8)])
    P.append(C.loft('fl', rings, M['cpink'], cap_start=True, cap_end=True))
    for k in range(5): P.append(tube(M, 'cpink', [((.088 + .008 * math.sin(a * .11)) * math.sin(math.pi * (.1 + .8 * a / 900)) ** .6 * cosr(a + k * 72), (.088 + .008 * math.sin(a * .11)) * math.sin(math.pi * (.1 + .8 * a / 900)) ** .6 * sinr(a + k * 72), .07 + .22 * a / 900) for a in range(0, 901, 15)], .0045, False, 6))
    return fin(M, P, 'cotton candy')
def bc_dog():
    """a hot dog in its paper tray, along Y"""
    M = F.Lazy(); P = F.hotdog(M, (0, 0, .006)); P.append(C.loft('tray', [[(x * (1 + .1 * k), y, z) for x, z in ((-.05, .042), (-.036, .0), (0, -.004), (.036, .0), (.05, .042))] for k, y in ((1, -.095), (0, -.085), (0, .085), (1, .095))], M['pwhite'], closed=False)); C.solidify(P[-1], .0012, 0)
    for s in (-1, 1): P.append(tube(M, 'pred', [(s * .051, -.09, .042), (s * .051, .09, .042)], .002, False, 6))
    return fin(M, P, 'hot dog')
def bc_ring():
    M = F.Lazy(); return fin(M, [tube(M, 'pred', [(.06 * cosr(a), .06 * sinr(a), 0) for a in range(0, 360, 10)], .008, True, 12)], 'a ring for the ring toss')
def bc_buoy():
    M = F.Lazy(); return fin(M, [turned(M, 'porange', [(0, -.45), (.4, -.42), (.55, -.2), (.55, .12), (.42, .3), (.2, 1.25), (.12, 1.35), (0, 1.38)], (0, 0, 0), None, 40), turned(M, 'pwhite', [(.352, .5), (.36, .52), (.29, .82), (.285, .83)], (0, 0, 0), None, 40), turned(M, 'bulb', [(0, 1.36), (.06, 1.38), (.07, 1.46), (0, 1.54)], (0, 0, 0), None, 18)], 'race buoy')
def bc_bucket():
    M = F.Lazy(); return fin(M, [turned(M, 'pred', [(0, 0), (.085, 0), (.12, .2), (.128, .205), (.128, .22), (.112, .215), (.078, .012), (0, .012)], (0, 0, 0), None, 36), turned(M, 'wsand', [(0, .19), (.06, .185), (.108, .16)], (0, 0, 0), None, 24), tube(M, 'pyel', [(.12 * cosr(a), .02, .2 + .13 * sinr(a) * -1) for a in range(180, 361, 15)] if 0 else [(.122 * cosr(a), -.1 * sinr(a), .2 - .06 * sinr(a)) for a in range(0, 181, 12)], .006, False, 7)], 'bucket')
def bc_spade():
    M = F.Lazy(); return fin(M, [C.loft('bl', [[(x * w, y + .0, z + .012 * (1 - x * x)) for x in (-1, -.5, 0, .5, 1)] for y, w, z in ((-.17, .02, .02), (-.14, .05, .015), (-.02, .06, .02), (.02, .045, .03))], M['pyel'], closed=False), tube(M, 'pyel', [(0, .0, .03), (0, .3, .05)], .012), tube(M, 'pyel', [(-.05, .3, .05), (.05, .3, .05)], .013)] , 'spade')


# ------------------------------------------------------------------------------------------ the sandcastle, five stages
def castle(n):
    M, P, q = F.Lazy(), [], random.Random(5); rough = lambda r, z, k=.012: [(r, z)]
    def heap(r, h): return C.loft('hp', [[((r * k + .03 * math.sin(5 * a + k * 9) + .015 * math.sin(11 * a)) * math.cos(a), (r * k + .03 * math.sin(5 * a + k * 9) + .015 * math.sin(11 * a)) * math.sin(a), z) for a in [TAU * i / 48 for i in range(48)]] for k, z in ((1, -.05), (.92, h * .4), (.8, h * .85), (.66, h), (.3, h * 1.02))], M['wsand'], cap_end=True, uv=1.2)
    def tower(x, y, r, h, z=0, cone=True):
        pr = [(r * 1.06, z - .02)] + [(r * (1.05 - .1 * k / 8) + (.006 if k % 2 else 0), z + h * k / 8) for k in range(9)]; P.append(turned(M, 'wsand', pr + [(r * 1.12, z + h), (r * 1.12, z + h + .05), (0, z + h + .05)], (x, y, 0), None, 28))
        for k in range(8): a = TAU * k / 8; P.append(at(C.rbox('m', (r * .42, .04, .055), (0, 0, 0), M['wsand'], bev=.01), (x + r * 1.02 * math.cos(a), y + r * 1.02 * math.sin(a), z + h + .075), RZ(math.degrees(a) + 90)))
        if cone: P.append(turned(M, 'wsand', [(r * .8, z + h + .05), (r * .72, z + h + .08), (r * .3, z + h + r * 1.3), (.012, z + h + r * 2.1), (0, z + h + r * 2.12)], (x, y, 0), None, 24))
    P.append(heap(.95 if n > 1 else .7, .16 if n > 1 else .24))
    if n >= 2: [tower(sx * .55, sy * .55, .13, .34, .12, n >= 4) for sx in (-1, 1) for sy in ((-1, 1) if n >= 3 else (-1,))]
    if n >= 3:
        for a, b in (((-.55, -.55), (.55, -.55)), ((.55, -.55), (.55, .55)), ((.55, .55), (-.55, .55)), ((-.55, .55), (-.55, -.55))):
            hz = a[1] == b[1]; P.append(B(M, 'wsand', (.9, .13, .3) if hz else (.13, .9, .3), ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, .27), .02)); [P.append(B(M, 'wsand', (.08, .1, .06), ((a[0] + b[0]) / 2 + (i - 3) * .13 * hz, (a[1] + b[1]) / 2 + (i - 3) * .13 * (not hz), .44), .012)) for i in range(7)]
        P.append(C.loft('gate', [[(.11 * cosr(a), y, .17 + .2 * sinr(a)) for a in range(0, 181, 15)] for y in (-.64, -.5)], M['pile'], cap_start=True, cap_end=True, smooth=False))
    if n >= 4: tower(0, .05, .24, .62, .12); tower(-.26, .2, .1, .72, .12); tower(.25, .22, .1, .55, .12)
    if n >= 5:
        for x, y, z, m in ((0, .05, 1.28, 'cpink'), (-.26, .2, 1.08, 'caqua'), (.55, -.55, .76, 'cyel'), (-.55, -.55, .76, 'ccoral')): P += [tube(M, 'pwhite', [(x, y, z - .06), (x, y, z + .2)], .004, False, 6), C.loft('fl', [[(x + .13 * t, y + .01 * math.sin(t * 6), z + .19 - .035 * t), (x + .13 * t, y + .01 * math.sin(t * 6), z + .1 + .035 * t)] for t in (0, .33, .66, 1)], M[m], closed=False)]; C.solidify(P[-1], .003, 0)
        for i in range(30): a = TAU * i / 30; P.append(turned(M, 'pwhite', [(0, 0), (.028, .004), (.02, .02), (0, .026)], (.86 * math.cos(a), .86 * math.sin(a), .1), RZ(i * 40) @ RX(18), 10))
        P.append(tube(M, 'wsand', [(1.12 * math.cos(a), 1.12 * math.sin(a), -.01) for a in [TAU * k / 40 for k in range(40)]], .07, True, 10)); P.append(B(M, 'palmw', (.16, .4, .015), (0, -.86, .15), .004))
    return fin(M, P, 'sandcastle, stage %d' % n)


# ------------------------------------------------------------------------------------------ jet skis: 3.3 m, nose to -Y, origin = the waterline amidships
def ski(m1, m2, no):
    M, P = F.Lazy(), []; L = 3.3; N = 34
    # stations along the hull: half width of the bumper, keel depth, bumper height, deck height
    def st(t):                                                # t 0 nose, 1 stern
        w = .60 * min(1, (t / .42)) ** .62 * (1 - .10 * max(0, t - .7) / .3); return max(.02, w), -.34 + .42 * max(0, 1 - t / .34) ** 2, .16 + .22 * max(0, 1 - t / .5) ** 1.5
    lo, up = [], []
    for i in range(N + 1):
        t = i / N; y = -L / 2 + L * t; w, k, b = st(t); lo.append([(w * a, y, k + (b - k) * z) for a, z in ((-1, 1), (-.98, .8), (-.86, .52), (-.80, .48), (-.45, .22), (-.4, .24), (0, 0), (.4, .24), (.45, .22), (.80, .48), (.86, .52), (.98, .8), (1, 1))])
        hood = .40 * math.exp(-((t - .34) / .17) ** 2) + .17 * math.exp(-((t - .12) / .13) ** 2); ped = .33 / (1 + math.exp(-(t - .43) * 42)) * (1 - .25 * max(0, t - .8) / .2) if t > .3 else 0; top = b + .05 + max(hood, ped); foot = b + .04; wm = w * (.55 if t > .42 else .55 + .35 * (.42 - t) / .42)
        f = max(0, min(1, (t - .36) / .1)); ins = foot * f + (b + .05 + max(hood, ped) * .62) * (1 - f)
        up.append([(-w, y, b), (-w * .97, y, b + .05), (-w * .80, y, ins), (-wm, y, foot * f + (b + .05 + hood * .85) * (1 - f)), (-wm * .86, y, top - .06), (-wm * .5, y, top), (0, y, top + .02), (wm * .5, y, top), (wm * .86, y, top - .06), (wm, y, foot * f + (b + .05 + hood * .85) * (1 - f)), (w * .80, y, ins), (w * .97, y, b + .05), (w, y, b)])
    P += [C.loft('hull', lo, M[m1], closed=False, uv=1., cap_start=False), C.loft('deck', up, M['pwhite'], closed=False, uv=1.)]
    for r, m in ((lo[-1], m1), (up[-1], 'pwhite')): P.append(C.mesh_obj('tr', r, [tuple(range(len(r)))], M[m])); C.solidify(P[-1], .01, 0)
    P.append(tube(M, 'pblack', [(-w, -L / 2 + L * t, b) for t in [1 - i / N for i in range(N + 1)] for w, k, b in (st(t),)] + [(w, -L / 2 + L * t, b) for t in [i / N for i in range(1, N + 1)] for w, k, b in (st(t),)], .032, False, 10))
    for s in (-1, 1):
        P.append(C.loft('dec', [[(s * (st(t)[0] * .99 + .006), -L / 2 + L * t, st(t)[2] - .05 - .16 * u * min(1, (t - .1) * 4)) for u in (0, 1)] for t in [.12 + .8 * k / 20 for k in range(21)]], M[m2], closed=False)); C.solidify(P[-1], .006, 0)
        P.append(C.softbox('mat', (.17, 1.5, .02), radius=.009, step=.05, mat=M['pblack'], loc=(s * .44, .72, .215)))
        P += [tube(M, 'pblack', [(0, -.42, .80), (s * .12, -.38, .84), (s * .34, -.26, .86)], .02), tube(M, 'pblack', [(s * .24, -.315, .855), (s * .39, -.235, .862)], .027), C.softbox('mir', (.16, .07, .1), radius=.03, step=.02, mat=M[m1], loc=(s * .36, -.72, .62))]
    P += [C.softbox('seat', (.36, .66, .16), radius=.07, step=.035, mat=M['seat'], loc=(0, .12, .62)), C.softbox('seat2', (.34, .78, .16), radius=.07, step=.035, mat=M['seat'], loc=(0, .78, .66)), B(M, 'chrome', (.26, .035, .03), (0, 1.22, .6), .01)]
    P += [C.loft('col', [[(a * .10 * k, y + b * .09 * k, z) for a, b in [(cosr(q), sinr(q)) for q in range(0, 360, 30)]] for y, z, k in ((-.62, .52, 1.5), (-.52, .70, 1.05), (-.43, .82, .75))], M['pblack'], cap_end=True), C.loft('scr', [[(x, -.86 + .1 * (1 - (x / .3) ** 2) * -1 + dz * .5, .64 + dz) for x in [-.26 + .52 * k / 10 for k in range(11)]] for dz in (0, .07, .16)], M['clear_p'], closed=False), B(M, 'pblack', (.22, .12, .03), (0, -.62, .74), .01, RX(35)), B(M, 'led', (.14, .06, .006), (0, -.625, .762), .001, RX(35))]
    P += [turned(M, 'chrome', [(0, 0), (.09, 0), (.1, .1), (.08, .16), (.06, .16), (0, .05)], (0, L / 2 - .03, -.12), RX(-90), 28), F.letters(str(no), .24, M['pwhite'], (0, 0, 0), depth=.004)]; P[-1] = at(P[-1], (0, 0, 0)); P[-1].matrix_basis = Matrix.Translation(Vector((.625, .2, .02))) @ RZ(90) @ P[-1].matrix_basis
    P.append(tube(M, 'pblack', [(-.3, L / 2 + .02, .02), (-.3, L / 2 + .12, .0), (.3, L / 2 + .12, .0), (.3, L / 2 + .02, .02)], .018))
    return fin(M, P, 'jet ski', dir=(.9, -1., .35))
def bc_ski_a(): return ski('pteal', 'ppink', 1)
def bc_ski_b(): return ski('pyel', 'pblack', 2)
def bc_ski_c(): return ski('pred', 'pwhite', 3)


BUILD = {k: v for k, v in list(globals().items()) if k.startswith('bc_') and callable(v)}
for i in range(1, 6): BUILD['bc_castle%d' % i] = (lambda n: lambda: castle(n))(i)
if __name__ == '__main__':
    import traceback
    def safe(f):
        def g():
            try: return f()
            except Exception: traceback.print_exc(); print('FAILED', getattr(f, '__name__', '?')); raise
        return g
    names = [a for a in C.args() if a != 'all'] or list(BUILD)
    for n in names:
        old = C.args; C.args = lambda n=n: [n]
        try: F.C.run({n: safe(BUILD[n])})
        except Exception as e: print('SKIPPED', n, repr(e)[:200])
        C.args = old
