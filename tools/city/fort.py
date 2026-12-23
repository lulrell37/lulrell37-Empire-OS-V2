"""Fort Empire's buildings (src/fortPlan.js places them; vehicles, course, range and camp are in fortgear.py).
    .tools/blender.sh -b -t 3 --python tools/city/fort.py -- ft_hq ft_gate
Fronts face -Y (the game's +Z), origin = the middle at ground level. Brick, limestone and olive steel; the fort's own mark is a gold keep.
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy
import fortgear as G
from fortgear import fin, crest, log, bag, lamp, prism
from works import sash, roller, corners
from civic import F, C, ST, box, at, flat, glow, letters, pipe, turned, RX, RY, RZ, TAU, Matrix, Vector, Wall, acunit, bed_of, moulding
from schools import skin, soldier, sill, doors, MW, flag, slope, ridge
from airport import quad, under
from port import beam, sheet, print_, rails, stair

F.Lazy.MAKE.update({
    'fbrick': lambda: C.pbr('fort_brick', asset='Bricks102', tint=(0.43, 0.2, 0.13), mix=0.55, rough=0.9, normal=1.2),
    'fbrickd': lambda: C.pbr('fort_brick_dark', asset='Bricks102', tint=(0.23, 0.11, 0.08), mix=0.65, rough=0.9, normal=1.2),
    'froof': lambda: C.pbr('fort_roof', asset='Metal032', tint=(0.1, 0.125, 0.085), mix=0.9, rough=0.5, metal=0.15, normal=0.3),
    'fclad': lambda: C.pbr('fort_clad', asset='Metal032', tint=(0.4, 0.4, 0.3), mix=0.9, rough=0.55, metal=0.05, normal=0.3),
})


def faces(HW, HD):
    return {'s': (2 * HW, ((0, -HD, 0), 0)), 'n': (2 * HW, ((0, HD, 0), 180)), 'w': (2 * HD, ((-HW, 0, 0), -90)), 'e': (2 * HD, ((HW, 0, 0), 90))}


def brickhouse(M, P, HW, HD, H, ops, base=.7, seed=1, bays=None, wins=2, plain=()):
    """four brick walls on a stone plinth: windows with flat arches and sills, piers between bays, a corbelled stone band and cornice.
    ops = {face: [(u, width, sill, head)]}; plain = openings to leave open (doors), as (face, index)"""
    cols = ('fbrick', 'fbrickd')
    for k, (L, fr) in faces(HW, HD).items():
        w = Wall(M, P, L, fr, seed * 7 + ord(k)); O = ops.get(k, [])
        w.courses(0, base, 2, 'lime', O, .46, .06, .02, 1.3)
        skin(w, 'fbrick', base, H - .5, O, .4)
        w.b('lime', (L + .1, .16, .16), (0, .0, base + .06), .03, 2)
        w.b('lime', (L + .06, .14, .3), (0, .02, H - .36), .025, 2)
        for i in range(round(L / .5)):
            w.b('lime', (.2, .16, .16), (-L / 2 + (i + .5) * L / round(L / .5), -.05, H - .1), .012)
        for u in (bays or {}).get(k, []):
            w.b('fbrick', (.62, .16, H - .5 - base), (u, -.05, (base + H - .5) / 2), .012, uv=1.8); w.b('lime', (.76, .24, .2), (u, -.06, H - .62), .025, 2)
        for i, o in enumerate(O):
            if (k, i) in plain:
                continue
            MW(w, o, w.r.random() < .55, wins); sill(w, o[0], o[1], o[2]); soldier(w, o[0], o[1], o[3], cols, key='lime')
    moulding(M, P, [(0, H), (.12, H + .02), (.2, H + .14), (.34, H + .2), (.36, H + .32), (.1, H + .36), (-.3, H + .36)], -HW, HW, -HD, HD)


def hip(M, P, HW, HD, z, rise, over=.55):
    """a hipped standing-seam roof with its gutters and downpipes"""
    x, y, r = HW + over, HD + over, HW - HD
    a, b = (-r, 0, z + rise), (r, 0, z + rise)
    slope(M, P, (-x, -y, z), (x, -y, z), a, b, 'froof'); slope(M, P, (x, y, z), (-x, y, z), b, a, 'froof')
    slope(M, P, (x, -y, z), (x, y, z), b, b, 'froof'); slope(M, P, (-x, y, z), (-x, -y, z), a, a, 'froof')
    ridge(M, P, a, b, 'froof')
    for c in ((-x, -y), (x, -y), (x, y), (-x, y)):
        ridge(M, P, (*c, z), a if c[0] < 0 else b, 'froof')
    P.append(under(quad(M, 'steelw', [(-x, -y, z - .04), (x, -y, z - .04), (x, y, z - .04), (-x, y, z - .04)])))
    for s in (-1, 1):
        beam('olived', (-x, s * y, z - .06), (x, s * y, z - .06), .14, .13, .03); beam('olived', (s * x, -y, z - .06), (s * x, y, z - .06), .14, .13, .03)
        for e in (-1, 1):
            P.append(pipe(M, 'olived', [(e * (x - .1), s * (y), z - .1), (e * (HW + .1), s * (HD + .12), z - .55), (e * (HW + .1), s * (HD + .12), .15)], .05))


def lanternw(M, P, x, y, z):
    box(M, 'dark', (.16, .08, .26), (x, y - .03, z), .015); P.append(pipe(M, 'dark', [(x, y - .05, z + .08), (x, y - .24, z + .14), (x, y - .24, z + .04)], .014))
    P.append(turned(M, 'dark', [(0, .06), (.03, .05), (.12, -.02), (.12, -.04), (0, -.04)], (x, y - .24, z), segs=16)); P.append(turned(M, 'winglow', [(0, 0), (.075, 0), (.06, -.2), (0, -.2)], (x, y - .24, z - .04), segs=16)); P.append(turned(M, 'dark', [(0, 0), (.065, 0), (.03, -.05), (0, -.05)], (x, y - .24, z - .24), segs=16))


def ft_hq():
    """headquarters: two storeys of brick on a limestone base, a portico of six columns with a pediment, a hipped roof with a glazed lantern"""
    M, P = F.Lazy(), []
    HW, HD, H = 15.0, 8.0, 8.6
    U = [-13.0, -10.2, -7.4]
    lo, up = (1.15, 3.35), (5.0, 7.1)
    S = [(s * u, 1.35, *q) for s in (-1, 1) for u in U for q in (lo, up)] + [(s * 2.7, 1.3, *q) for s in (-1, 1) for q in (lo,)] + [(u, 1.3, *up) for u in (-2.7, 0, 2.7)] + [(0, 2.6, 0.0, 3.4)]
    N = [(u, 1.35, *q) for u in (-13, -10.2, -7.4, -4.6, 4.6, 7.4, 10.2, 13) for q in (lo, up)] + [(0, 2.4, 3.2, 6.6)]
    E = [(u, 1.35, *q) for u in (-5.2, -1.75, 1.75, 5.2) for q in (lo, up)]
    brickhouse(M, P, HW, HD, H, {'s': S, 'n': N, 'e': E, 'w': E}, seed=3, bays={'s': [-14.6, -5.6, 5.6, 14.6], 'n': [-14.6, -2.6, 2.6, 14.6], 'e': [-7.6, 0, 7.6], 'w': [-7.6, 0, 7.6]}, plain={('s', len(S) - 1)})
    for k, (L, fr) in faces(HW, HD).items():
        Wall(M, P, L, fr, 1).b('lime', (L + .04, .1, .26), (0, .0, 4.25), .02, 2)
    doors(M, P, 0, -HD + .1, .0, 2.5, 2.7, 'bronze')
    hip(M, P, HW, HD, H + .36, 3.4)
    # the portico: steps, six fluted columns, entablature with the name, a pediment carrying the mark
    for k in range(3):
        box(M, 'granite', (10.0 + .7 * (2 - k), 3.0 + .36 * (2 - k), .11), (0, -HD - 1.5 - .18 * (2 - k), .055 + .11 * k), .015)
    y = -HD - 2.5
    for i in range(6):
        x = -4.2 + i * 1.68
        P.append(turned(M, 'lime', [(0, 0), (.36, 0), (.36, .1), (.33, .13), (.36, .2), (.31, .26), (.285, .32)], (x, y, .33), segs=32))
        n = 60
        P.append(C.loft('fc', [[((r - (.018 if j % 3 == 0 else 0)) * math.cos(TAU * j / n), (r - (.018 if j % 3 == 0 else 0)) * math.sin(TAU * j / n), z) for j in range(n)] for z, r in ((.32, .28), (1.6, .278), (3.0, .262), (4.35, .24))], M['lime'], smooth=False, uv=.5)); at(P[-1], (x, y, .33))
        P.append(turned(M, 'lime', [(.24, 4.35), (.27, 4.38), (.24, 4.42), (.24, 4.5), (.32, 4.62), (.33, 4.68)], (x, y, .33), segs=32)); box(M, 'lime', (.74, .74, .1), (x, y, 5.06), .02)
    box(M, 'lime', (9.5, .7, .62), (0, y, 5.42), .02); box(M, 'lime', (9.5, 2.2, .5), (0, -HD - 1.3, 5.45), .02); box(M, 'lime', (9.9, 3.3, .14), (0, -HD - 1.5, 5.8), .03)
    P.append(letters('FORT EMPIRE  ·  HEADQUARTERS', .36, M['bronze'], (0, y - .36, 5.42), depth=.02, bevel=.006, spacing=1.08))
    top = 7.35
    P.append(C.loft('pd', [[(-4.95, yy, 5.86), (4.95, yy, 5.86), (0, yy, top)] for yy in (y - .3, -HD + .1)], M['lime'], cap_start=True, cap_end=True, smooth=False, uv=.5))
    for s in (-1, 1):
        beam('lime', (s * 5.15, y - .42, 5.9), (0, y - .42, top + .06), .3, .2, .03); 
        P.append(C.loft('pr', [[(s * 5.2, yy, 5.98), (0, yy, top + .17)] for yy in (y - .6, -HD + .1)][::(1 if s < 0 else -1)], M['froof'], closed=False)); C.solidify(P[-1], .04, 0)
    crest(M, P, (0, y - .33, 6.42), .4)
    for s in (-1, 1):
        lanternw(M, P, s * 1.75, -HD - .06, 2.6)
        P.append(turned(M, 'bronze', [(0, 0), (.3, 0), (.32, .05), (.2, .12), (.24, .5), (.36, .72), (.38, .8), (.33, .8), (0, .74)], (s * 4.6, -HD - 3.9, .15 - .15), segs=30)); bed_of(M, P, s * 10.2, -HD - .85, 7.6, 1.1, 5 + s, 26)
        P.append(pipe(M, 'bronze', [(s * 2.2, -HD - 3.35, .0), (s * 2.2, -HD - 3.35, .92), (s * 2.2, -HD - 2.8, 1.2), (s * 2.2, -HD - 2.8, .33)], .022))
    # the lantern on the ridge
    z = H + .36 + 3.25
    box(M, 'lime', (2.5, 2.5, .8), (0, 0, z), .03)
    for a in range(8):
        q = TAU * (a + .5) / 8
        beam('lime', (1.0 * math.cos(q), 1.0 * math.sin(q), z + .4), (1.0 * math.cos(q), 1.0 * math.sin(q), z + 2.1), .16, .16, .015)
    P.append(turned(M, 'winglow', [(.86, z + .42), (.86, z + 2.05)], segs=8)); P.append(turned(M, 'lime', [(0, 2.1), (1.2, 2.1), (1.26, 2.2), (1.2, 2.3), (0, 2.3)], (0, 0, z), segs=40))
    P.append(turned(M, 'froof', [(1.14, 2.3), (1.05, 2.7), (.78, 3.1), (.36, 3.38), (.1, 3.46), (.05, 3.9), (0, 4.6)], (0, 0, z), segs=40))
    for x in (-9.5, 9.5):
        box(M, 'fbrick', (.9, .7, 2.6), (x, 2.0, H + 2.6), .01, uv=1.8); box(M, 'lime', (1.1, .9, .14), (x, 2.0, H + 3.95), .02)
        for e in (-.2, .2):
            P.append(turned(M, 'terra' if 'terra' in M.MAKE else 'fbrickd', [(.13, 0), (.11, .4), (.13, .42), (.1, .42), (.09, 0)], (x + e, 2.0, H + 4.0), segs=18))
    return fin(M, P, 'fort headquarters', dir=(-.5, -1.0, .36), zoom=.95)


def ft_barracks():
    """a two-storey barracks, 34 x 13 m: brick bays, a covered stoop, an outside stair at each end, a gabled seam roof with vents"""
    M, P = F.Lazy(), []
    HW, HD, H = 17.0, 6.5, 6.6
    us = [-15.2 + 3.04 * k for k in range(11)]
    lo, up = (1.1, 2.7), (4.25, 5.75)
    S = [(u, 1.5, *q) for u in us if abs(u) > .1 for q in (lo, up)] + [(0, 1.5, *up), (0, 2.3, 0, 3.0)]
    N = [(u, 1.5, *q) for u in us for q in (lo, up)]
    E = [(-3.6, 1.2, *lo), (3.6, 1.2, *lo), (0, 1.1, 3.45, 5.65)]
    bays = [-16.65] + [(a + b) / 2 for a, b in zip(us, us[1:])][1::2] + [16.65]
    brickhouse(M, P, HW, HD, H, {'s': S, 'n': N, 'e': E, 'w': E}, seed=5, bays={'s': [b for b in bays if abs(b) > 2], 'n': bays}, plain={('s', len(S) - 1), ('e', 2), ('w', 2)})
    doors(M, P, 0, -HD + .1, .0, 2.2, 2.4, 'olived')
    # gabled roof
    z, x, y, r = H + .34, HW + .5, HD + .7, 2.7
    slope(M, P, (-x, -y, z), (x, -y, z), (-x, 0, z + r), (x, 0, z + r), 'froof'); slope(M, P, (x, y, z), (-x, y, z), (x, 0, z + r), (-x, 0, z + r), 'froof'); ridge(M, P, (-x, 0, z + r), (x, 0, z + r), 'froof')
    for s in (-1, 1):
        g = quad(M, 'fbrick', [(s * HW, -HD, z), (s * HW, HD, z), (s * HW, 0, z + r * HD / y)], 1.8); C.solidify(g, .1, 0); P.append(g)
        P.append(turned(M, 'lime', [(.5, -.06), (.72, -.06), (.72, .06), (.5, .06)], (s * (HW + .04), 0, z + 1.0), RY(90), 32)); P.append(turned(M, 'olived', [(0, 0), (.52, 0)], (s * (HW + .06), 0, z + 1.0), RY(90 * s), 28))
        for k in range(7):
            box(M, 'olive', (.05, .92 - abs(k - 3) * .1, .03), (s * (HW + .1), 0, z + .67 + k * .11), .005)
        beam('steelw', (s * x, -y, z), (s * x, 0, z + r), .1, .26, .02); beam('steelw', (s * x, y, z), (s * x, 0, z + r), .1, .26, .02)
        beam('olived', (-x, s * y, z - .06), (x, s * y, z - .06), .14, .13, .03)
        P.append(under(quad(M, 'steelw', [(-x, s * y, z - .05), (x, s * y, z - .05), (x, s * (HD - .1), z - .05), (-x, s * (HD - .1), z - .05)][::s])))
        for u in (-16.2, 0.9 if False else 16.2):
            P.append(pipe(M, 'olived', [(u, s * y, z - .1), (u, s * (HD + .1), z - .6), (u, s * (HD + .1), .15)], .05))
        # the end stair and its door
        X = s * (HW + .1)
        w = Wall(M, P, 2 * HD, ((s * HW, 0, 0), 90 * s), 3)
        w.b('olived', (1.0, .06, 2.1), (0, .22, 4.5), .01); w.b('clear', (.5, .07, .7), (0, .21, 5.0), .005); w.b('winglow', (.5, .02, .7), (0, .3, 5.0), 0.0); w.b('steel', (.05, .1, .14), (.38, .17, 4.45), .008)
        box(M, 'grate', (1.3, 1.5, .05), (X + s * .65, 0, 3.42), .004, uv=1.2)
        rails(M, P, [(X, .75, 3.44), (X + s * 1.28, .75, 3.44), (X + s * 1.28, -.7, 3.44)], m='olive', r=.02)
        stair(M, P, (X + s * .75, -5.6, 0), (X + s * .75, -.75, 3.42), .95, rail='olive')
        for a, b in ((.7, 1.2), (-.7, 1.2), (.7, .1)):
            beam('olive', (X + s * b, a, 0), (X + s * b, a, 3.4), .09, .09, .01)
    # stoop
    box(M, 'lime', (4.6, 1.9, .14), (0, -HD - .95, .07), .02)
    for a in (-1.9, 1.9):
        box(M, 'fbrick', (.4, .4, .9), (a, -HD - 1.6, .57), .01, uv=1.8); box(M, 'lime', (.5, .5, .08), (a, -HD - 1.6, 1.05), .02); P.append(turned(M, 'steelw', [(0, 0), (.12, 0), (.1, .06), (.085, .12), (.08, 1.75), (.11, 1.8), (.12, 1.86), (0, 1.86)], (a, -HD - 1.6, 1.09), segs=22))
    slope(M, P, (-2.5, -HD - 2.05, 3.05), (2.5, -HD - 2.05, 3.05), (-2.5, -HD + .02, 3.65), (2.5, -HD + .02, 3.65), 'froof'); box(M, 'steelw', (4.9, .16, .24), (0, -HD - 1.6, 3.02), .015); P.append(under(quad(M, 'steelw', [(-2.45, -HD - 2.0, 3.0), (2.45, -HD - 2.0, 3.0), (2.45, -HD, 3.0), (-2.45, -HD, 3.0)])))
    crest(M, P, (0, -HD - .02, 3.95), .22) if False else None
    for a in (-1.45, 1.45):
        lanternw(M, P, a, -HD - .02, 2.4)
    for k in range(5):
        P.append(turned(M, 'zinc', [(.16, 0), (.16, .5), (.3, .52), (.3, .7), (.05, .86), (0, .86)], (-12 + k * 6, 1.2, z + r - 1.0), segs=20))
    for s in (-1, 1):
        bed_of(M, P, s * 9.6, -HD - .7, 12.0, .9, 3 + s, 30)
    return fin(M, P, 'barracks', dir=(-.55, -1.0, .36), zoom=.95)


def ft_mess():
    """the mess hall: one tall storey, big steel windows, a raised rooflight along the ridge, a kitchen end with its flues, a covered queue at the front"""
    M, P = F.Lazy(), []
    HW, HD, H = 15.0, 9.0, 5.0
    big = (1.0, 3.9)
    S = [(u, 3.0, *big) for u in (-12.6, -8.6, 4.6 + 4.0, 12.6)] + [(-4.2, 2.2, *big), (4.2, 2.2, *big), (0, 3.4, 0, 3.2)]
    N = [(u, 3.0, *big) for u in (-12.0, -8.0, -4.0, 0)] + [(6.5, 2.6, 0, 2.9), (11, 1.4, 2.4, 3.8)]
    E = [(-5.8, 3.0, *big), (0, 3.0, *big), (5.8, 3.0, *big)]
    brickhouse(M, P, HW, HD, H, {'s': S, 'n': N, 'e': E, 'w': [(4.5, 1.4, 2.4, 3.8), (-4.5, 1.4, 2.4, 3.8)]}, seed=8, wins=3, bays={'s': [-14.6, -10.6, -6.1, 6.1, 10.6, 14.6], 'e': [-8.6, -2.9, 2.9, 8.6], 'n': [-14.6, -10, -6, -2, 14.6]}, plain={('s', 6), ('n', 4)})
    doors(M, P, 0, -HD + .1, 0, 3.2, 2.6, 'olived')
    w = Wall(M, P, 2 * HW, ((0, HD, 0), 180), 4); roller(w, 6.5, 2.6, 2.9, m='roller')
    z, x, y, r = H + .34, HW + .5, HD + .6, 2.6
    cy, cz = 1.7, z + r * (1 - 1.7 / y)                             # the clerestory's foot
    for s in (-1, 1):
        q = [(-x * s, -s * -1 * -y if False else s * y, z), (x * s, s * y, z)] if False else None
    slope(M, P, (-x, -y, z), (x, -y, z), (-x, -cy, cz), (x, -cy, cz), 'froof'); slope(M, P, (x, y, z), (-x, y, z), (x, cy, cz), (-x, cy, cz), 'froof')
    L = 11.5
    for s in (-1, 1):
        box(M, 'steelw', (2 * L, .12, 1.3), (0, s * cy, cz + .5), .01)
        for k in range(10):
            box(M, 'winglow', (1.9, .04, .8), (-L + 1.2 + k * 2.35, s * (cy + .06), cz + .55), 0.0)
            for e in (-.97, 0, .97):
                box(M, 'olived', (.05, .08, .86), (-L + 1.2 + k * 2.35 + e, s * (cy + .08), cz + .55), .005)
        g = quad(M, 'fbrick', [(s * HW, -HD, z), (s * HW, HD, z), (s * HW, cy, cz), (s * HW, -cy, cz)], 1.8); C.solidify(g, .1, 0); P.append(g); box(M, 'steelw', (.12, 2 * cy, 1.9), (s * L, 0, cz + .3), .01)
        beam('steelw', (s * x, -y, z), (s * x, -cy, cz), .1, .26, .02); beam('steelw', (s * x, y, z), (s * x, cy, cz), .1, .26, .02); beam('olived', (-x, s * y, z - .06), (x, s * y, z - .06), .14, .13, .03)
        slope(M, P, (-L - .5 if s < 0 else L + .5, s * (cy + .5), cz + 1.15), (L + .5 if s < 0 else -L - .5, s * (cy + .5), cz + 1.15), (-L - .5 if s < 0 else L + .5, 0, cz + 1.75), (L + .5 if s < 0 else -L - .5, 0, cz + 1.75), 'froof')
        P.append(under(quad(M, 'steelw', [(-x, s * y, z - .05), (x, s * y, z - .05), (x, s * (HD - .1), z - .05), (-x, s * (HD - .1), z - .05)][::s])))
        for e in (L, 0):
            P.append(quad(M, 'froof', [(s * x, -cy, cz), (s * x, cy, cz), (s * L, cy, cz), (s * L, -cy, cz)][::s])) if e else None
    ridge(M, P, (-L - .5, 0, cz + 1.75), (L + .5, 0, cz + 1.75), 'froof')
    for k, (a, h) in enumerate(((-13.6, 1.8), (-12.6, 2.3))):
        P.append(turned(M, 'steel', [(.24, 0), (.24, h), (.36, h + .05), (.36, h + .25), (0, h + .5)], (a, 4.4, z + .9), segs=26))
    acunit(M, P, -13, .0, cz - .15)
    # the canopy over the queue, its rail, the sign
    for a in (-5.4, -1.8, 1.8, 5.4):
        P.append(turned(M, 'olived', [(0, 0), (.16, 0), (.15, .04), (.07, .08), (.06, 3.1), (0, 3.1)], (a, -HD - 2.6, 0), segs=20))
    slope(M, P, (-6.0, -HD - 2.9, 3.05), (6.0, -HD - 2.9, 3.05), (-6.0, -HD + .02, 3.5), (6.0, -HD + .02, 3.5), 'froof'); P.append(under(quad(M, 'steelw', [(-5.95, -HD - 2.85, 3.0), (5.95, -HD - 2.85, 3.0), (5.95, -HD, 3.44), (-5.95, -HD, 3.44)]))); beam('olived', (-6, -HD - 2.6, 3.05), (6, -HD - 2.6, 3.05), .1, .18, .01)
    P.append(C.tube('qr', [(-5.4, -HD - 1.6, 0), (-5.4, -HD - 1.6, .95), (-2.2, -HD - 1.6, .95), (-2.2, -HD - 1.6, 0)], radius=.024, mat=M['steel'], res=3, bevel_res=3, smooth_path=False))
    box(M, 'olived', (5.4, .08, .62), (0, -HD - 2.72, 3.5), .02); P.append(letters('MESS HALL', .42, M['keep'], (0, -HD - 2.77, 3.5), depth=.02, bevel=.005, spacing=1.15))
    box(M, 'granite', (12.2, 3.0, .05), (0, -HD - 1.4, .025), .01)
    return fin(M, P, 'mess hall', dir=(-.5, -1.0, .38), zoom=.95)


def ft_pool():
    """the motor pool: an open-fronted workshop of five bays, 44 x 16 m, a truss roof, benches, a gantry hoist, jacks, drums, racks of tyres; it is all really there"""
    M, P = F.Lazy(), []; R = random.Random(12)
    HW, HD, E, r = 22.0, 8.0, 5.4, 2.0
    f = lambda y: E + r * (1 - abs(y) / (HD + .6))
    box(M, 'tilt', (2 * HW, 2 * HD, .1), (0, 0, .03), .02)
    box(M, 'fbrick', (2 * HW, .4, 1.6), (0, HD - .2, .8), .0, uv=1.8); P.append(under(at(sheet(M, 'fclad', -HW, HW, 1.6, E, HD - .02, .4, .05, face=1), (0, 0, 0)))) if False else None
    for s, y, fc in ((1, HD, 1), (-1, HD - .1, -1)):
        P.append(sheet(M, 'fclad', -HW, HW, 1.6, E + .2, y, .4, .05, face=fc))
    for s in (-1, 1):
        box(M, 'fbrick', (.4, 2 * HD, 1.6), (s * (HW - .2), 0, .8), .0, uv=1.8)
        for x, fc in ((s * HW, s), (s * (HW - .1), -s)):
            P.append(sheet(M, 'fclad', -HD, HD, 1.6, E, x, .4, .05, face=fc, axis='y'))
            g = quad(M, 'fclad', [(x, -HD, E), (x, HD, E), (x, 0, f(0) - .1)], .5); C.solidify(g, .02, 0); P.append(g)
        for y in (-4.5, 0, 4.5):
            box(M, 'winglow', (.03, 2.2, 1.0), (s * (HW + .04), y, 3.9), 0.0); P.append(C.poly_tube('wf', [(s * (HW + .06), y + a * 1.12, 3.9 + b * .52) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], .035, M['olived']))
    # roof
    x, y = HW + .5, HD + .6
    slope(M, P, (-x, -y, E), (x, -y, E), (-x, 0, E + r), (x, 0, E + r), 'froof'); slope(M, P, (x, y, E), (-x, y, E), (x, 0, E + r), (-x, 0, E + r), 'froof'); ridge(M, P, (-x, 0, E + r), (x, 0, E + r), 'froof')
    for s in (-1, 1):
        P.append(under(quad(M, 'steelw', [(-x, s * y, E - .06), (x, s * y, E - .06), (x, 0, E + r - .06), (-x, 0, E + r - .06)][::s]))); beam('olived', (-x, s * y, E - .05), (x, s * y, E - .05), .14, .14, .03)
    for k in range(6):
        X = -HW + .3 + k * (2 * HW - .6) / 5
        for yy in (-HD + .3, HD - .5):
            beam('olive', (X, yy, 0), (X, yy, E - .1), .26, .26, .015); box(M, 'yell', (.32, .32, 1.1), (X, yy, .6), .02) if yy < 0 else None
        beam('olive', (X, -HD + .1, E - .25), (X, HD - .3, E - .25), .12, .14, .01)
        for s in (-1, 1):
            beam('olive', (X, s * HD, E - .15), (X, 0, E + r - .25), .12, .14, .01)
        for q in range(-3, 4):
            yy = q * 2.3
            beam('olive', (X, yy, E - .25), (X, yy, f(yy) - .25), .06, .06, 0.0); beam('olive', (X, yy, E - .25), (X, yy + 2.3 * (-1 if q > 0 else 1), f(yy + 2.3 * (-1 if q > 0 else 1)) - .25), .05, .05, 0.0) if abs(q) else None
    beam('olive', (-HW, -HD + .3, E - .1), (HW, -HD + .3, E - .1), .22, .5, .015)
    for b in range(5):
        X = -HW + .3 + (b + .5) * (2 * HW - .6) / 5
        box(M, 'olived', (1.0, .06, .62), (X, -HD + .14, E - .1), .015); P.append(print_(M, str(b + 1), .5, (X, -HD + .1, E - .1), m='white'))
        for yy in (-4.2, 2.2):
            P.append(turned(M, 'zinc', [(.34, 0), (.28, .12), (.1, .26), (.05, .36), (0, .36)], (X, yy, 4.6), segs=22)); P.append(turned(M, 'lightbox', [(0, .02), (.31, .02)], (X, yy, 4.6), RX(180) if False else None, 18)); P.append(pipe(M, 'dark', [(X, yy, 4.95), (X, yy, f(yy) - .1)], .01))
        for e in (-1.9, 1.9):
            P.append(box(M, 'yell', (.1, 11.0, .012), (X + e, -1.2, .088), 0.0))
        # the back wall: a bench with a vice, a tool board, a chest
        Y = HD - .95
        box(M, 'timber', (3.6, .75, .07), (X - .6, Y, .92), .01)
        for a in (-1.65, 0, 1.65):
            for e in (-.3, .3):
                box(M, 'olive', (.07, .07, .86), (X - .6 + a, Y + e, .5), .005)
        box(M, 'olive', (3.4, .6, .04), (X - .6, Y, .3), .005)
        box(M, 'ply', (3.4, .03, 1.2), (X - .6, HD - .2 - .26, 1.85), .005)
        for k in range(16):
            h, xx = R.uniform(.15, .42), X - 2.15 + k * .205
            P.append(pipe(M, 'steel', [(xx, HD - .5, 2.3), (xx, HD - .5, 2.3 - h)], .012)); P.append(turned(M, 'steel' if k % 3 else 'redt', [(0, -.012), (.035, -.012), (.035, .012), (0, .012)], (xx, HD - .5, 2.3 - h), RX(90), 8 if k % 2 else 14))
        box(M, 'gun', (.16, .34, .12), (X - 1.8, Y - .3, 1.03), .02); box(M, 'gun', (.2, .05, .14), (X - 1.8, Y - .44, 1.12), .01); box(M, 'gun', (.2, .05, .14), (X - 1.8, Y - .33, 1.12), .01); P.append(pipe(M, 'steel', [(X - 1.94, Y - .56, 1.06), (X - 1.66, Y - .56, 1.06)], .01))
        box(M, 'redt', (.9, .5, 1.05), (X + 1.75, Y + .1, .68), .02)
        for k in range(6):
            box(M, 'steel', (.8, .02, .025), (X + 1.75, Y - .16, .32 + k * .155), .004)
        for k in range(3):
            P.append(C.softbox('cn', (.18, .13, .26), radius=.02, step=.05, mat=M[('olive', 'yell', 'royal')[k]], loc=(X - .9 + k * .5, Y + .1, 1.09)))
    # the hoist on its beam over bay 3, an engine hanging from it; tyre racks; drums; a jack
    beam('yell', (-4.3, -1.5, 4.55), (4.3, -1.5, 4.55), .16, .3, .01); box(M, 'redt', (.5, .4, .36), (.4, -1.5, 4.2), .04)
    for k in range(20):
        P.append(C.tube('ch', [(.4 + (.02 * math.cos(q) if k % 2 else 0), -1.5 + (0 if k % 2 else .02 * math.cos(q)), 3.98 - k * .075 + .045 * math.sin(q)) for q in [TAU * j / 10 for j in range(10)]], radius=.008, mat=M['steel'], res=1, bevel_res=1, closed=True))
    P.append(C.softbox('eb', (.62, 1.0, .6), radius=.06, step=.1, mat=M['cast'], loc=(.4, -1.5, 2.1)))
    for s in (-1, 1):
        P.append(at(C.softbox('hd', (.24, .96, .2), radius=.04, step=.08, mat=M['olive']), (.4 + s * .28, -1.5, 2.45), RY(s * 32)))
        for k in range(4):
            P.append(C.tube('mf', [(.4 + s * .38, -1.86 + k * .24, 2.38), (.4 + s * .52, -1.86 + k * .24, 2.26), (.4 + s * .52, -1.86 + k * .2, 2.05)], radius=.03, mat=M['rust'], res=3, bevel_res=2))
    P.append(turned(M, 'gun', [(0, .1), (.2, .1), (.22, .06), (.22, 0), (0, 0)], (.4, -2.02, 2.05), RX(90), 26)); P.append(turned(M, 'gun', [(0, .1), (.1, .1), (.1, 0)], (.4, -2.02, 2.42), RX(90), 20))
    for b, X in ((0, -20.7), (4, 20.7)):
        for lv in range(2):
            for e in (-.3, .3):
                beam('olive', (X + e, -5.0, .5 + lv * 1.25), (X + e, 3.0, .5 + lv * 1.25), .05, .07, .005)
            for k in range(8):
                rr = .56; P.append(turned(M, 'tread', [(rr * .54, -.14), (rr * .62, -.18), (rr * .9, -.18), (rr, -.1), (rr, .1), (rr * .9, .18), (rr * .62, .18), (rr * .54, .14), (rr * .54, -.14)], (X, -4.5 + k * .95, .5 + lv * 1.25 + rr * .87), RX(90), 28))
        for yy in (-5.0, -1.0, 3.0):
            for e in (-.42, .42):
                beam('olive', (X + e, yy, 0), (X + e, yy, 2.9), .06, .06, .005)
    for k in range(6):
        P.append(turned(M, ('olive', 'royal', 'redt')[k % 3], [(0, 0), (.29, 0), (.3, .03), (.285, .05), (.285, .29), (.3, .31), (.285, .33), (.285, .58), (.3, .6), (.285, .62), (.285, .85), (.3, .88), (.27, .88), (0, .86)], (12.4 + (k % 3) * .68, 5.3 - (k // 3) * .68, .08), segs=26))
    box(M, 'olived', (12.0, .1, .95), (0, -HD - .52, E + .42), .02); P.append(letters('MOTOR POOL', .66, M['keep'], (0, -HD - .58, E + .42), depth=.025, bevel=.006, spacing=1.2)); crest(M, P, (-5.0, -HD - .585, E + .42), .34); crest(M, P, (5.0, -HD - .585, E + .42), .34)
    return fin(M, P, 'motor pool', dir=(-.4, -1.0, .24), zoom=.95)


def ft_armoury():
    """the armoury: heavy cut-stone walls with slit windows behind bars, a vault-like steel door between buttresses, an earth berm at its back, sod on the roof"""
    M, P = F.Lazy(), []
    HW, HD, H = 10.0, 7.0, 4.6
    ops = {'s': [(-6.4, .8, 2.3, 3.4), (-3.9, .8, 2.3, 3.4), (3.9, .8, 2.3, 3.4), (6.4, .8, 2.3, 3.4), (0, 3.0, 0, 3.1)], 'e': [(-3, .8, 2.3, 3.4), (3, .8, 2.3, 3.4)], 'w': [(-3, .8, 2.3, 3.4), (3, .8, 2.3, 3.4)]}
    for k, (L, fr) in faces(HW, HD).items():
        w = Wall(M, P, L, fr, ord(k)); O = ops.get(k, [])
        w.courses(0, H, 10, 'lime', O, .7, 0, .03, 1.15); w.b('lime', (L + .3, .9, .3), (0, .2, H + .15), .05, 2)
        for i, o in enumerate(O):
            if o[2] > 0:
                w.window(o, True, bars=True, trans=False); w.b('lime', (1.3, .3, .3), (o[0], .02, o[3] + .16), .03, 2)
        for u in ([-9.4, -5.15, -2.2, 2.2, 5.15, 9.4] if k == 's' else [-6.2, 0, 6.2]):
            for z0, z1, d in ((0, 1.6, .7), (1.6, 3.0, .5), (3.0, 4.0, .3)):
                w.b('lime_b', (.8, d, z1 - z0), (u, -d / 2 + .05, (z0 + z1) / 2), .035, 2)
    for ex in (-1, 1):                                              # quoins, long and short, and a capstone on each corner
        for ey in (-1, 1):
            for c in range(10):
                qx, qy = (.62, .44) if c % 2 else (.44, .62)
                box(M, 'lime_b' if c % 3 else 'lime', (qx, qy, .445), (ex * (HW + .05 - qx / 2), ey * (HD + .05 - qy / 2), .23 + c * .46), .018, 2)
            box(M, 'lime', (1.06, 1.06, .34), (ex * (HW + .28 - .53), ey * (HD + .28 - .53), H + .15), .05, 2)
    # the doors: two riveted leaves, hinges, a wheel, a lamp cage over them
    y = -HD + .25
    for s in (-1, 1):
        box(M, 'olived', (1.44, .16, 3.0), (s * .74, y, 1.52), .02)
        for z in (.35, 1.52, 2.7):
            box(M, 'gun', (1.3, .06, .16), (s * .74, y - .1, z), .012)
            for k in range(6):
                P.append(turned(M, 'steel', [(0, .02), (.018, .016), (.028, 0)], (s * .74 - .52 + k * .21, y - .13, z), RX(90), 10))
            P.append(turned(M, 'gun', [(0, -.14), (.05, -.14), (.05, .14), (0, .14)], (s * 1.46, y - .1, z), segs=14))
        box(M, 'lime', (.4, .5, 3.4), (s * 1.75, -HD - .05, 1.7), .04)
    P.append(at(C.tube('wh', [(.24 * math.cos(TAU * k / 28), .24 * math.sin(TAU * k / 28), 0) for k in range(28)], radius=.02, mat=M['steel'], res=2, bevel_res=3, closed=True), (.32, y - .26, 1.12), RX(90)))
    for k in range(3):
        P.append(at(pipe(M, 'steel', [(-.24, 0, 0), (.24, 0, 0)], .013), (.32, y - .26, 1.12), RX(90) @ RZ(60 * k)))
    P.append(pipe(M, 'steel', [(.32, y, 1.12), (.32, y - .27, 1.12)], .03)); box(M, 'gun', (.22, .08, .34), (1.0, y - .1, 1.15), .015); box(M, 'redglow', (.05, .02, .03), (1.0, y - .15, 1.26), 0.0)
    box(M, 'lime', (4.2, .7, .55), (0, -HD - .1, 3.45), .05); P.append(letters('ARMOURY', .32, M['bronze'], (0, -HD - .47, 3.45), depth=.02, bevel=.005, spacing=1.25))
    lanternw(M, P, -1.75, -HD - .3, 2.5); lanternw(M, P, 1.75, -HD - .3, 2.5)
    # roof: gravel tray, vents; the grassed bank behind
    P.append(box(M, 'roof', (2 * HW - .4, 2 * HD - .4, .2), (0, 0, H + .05), 0.0, uv=.2)); acunit(M, P, 5.0, 2.0, H + .1)
    for a in (-6, -2):
        P.append(turned(M, 'olived', [(.2, 0), (.2, .8), (.34, .82), (.34, 1.05), (.06, 1.2), (0, 1.2)], (a, 1.5, H + .1), segs=22))
    return fin(M, P, 'armoury', dir=(-.5, -1.0, .36), zoom=.95)


def ft_hangar():
    """a helicopter hangar, 38 x 28 m, a barrel roof on trusses, doors slid open to -Y"""
    M, P = F.Lazy(), []
    W, D, E = 19.0, 14.0, 6.2
    g = lambda x: E + 5.0 * math.sqrt(max(0.0, 1 - (x / (W + .8)) ** 2))
    xs = [-W - .5 + (2 * W + 1.0) * k / 40 for k in range(41)]
    for dz, m, ys in ((0, 'froof', (-D - .8, D + .3)), (-.2, 'steelw', (D + .3, -D - .8))):
        o = C.loft('rf', [[(x, y, g(x) + dz) for x in xs] for y in ys], M[m], closed=False, uv=.5); P.append(under(o) if dz else o)
    for k in range(20):
        y = -D - .6 + k * 1.5
        P.append(C.loft('rb', [[(x, y - .05, g(x)), (x, y - .03, g(x) + .08), (x, y + .03, g(x) + .08), (x, y + .05, g(x))] for x in xs[::2]], M['froof'], closed=False))
    for y in (-D - .8, D + .3):
        P.append(C.loft('fa', [[(x, y, g(x) + .1) for x in xs], [(x, y, g(x) - .5) for x in xs]], M['olived'], closed=False)); C.solidify(P[-1], .06, 0)
    for s in (-1, 1):
        for x, fc in ((s * W, s), (s * (W - .1), -s)):
            P.append(sheet(M, 'fclad', -D, D, 1.3, E + .3, x, .4, .05, face=fc, axis='y'))
        box(M, 'fbrick', (.4, 2 * D, 1.3), (s * (W - .15), 0, .65), 0.0, uv=1.8)
        for k in range(5):
            y = -10.5 + k * 5.2
            box(M, 'winglow', (.03, 3.0, 1.0), (s * (W + .05), y, 4.7), 0.0); P.append(C.poly_tube('wf', [(s * (W + .07), y + a * 1.52, 4.7 + b * .52) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], .04, M['olived']))
        for k in range(3):                                         # door leaves stacked at each side
            x = s * (W - 1.7 - k * .4)
            box(M, 'olive' if k % 2 else 'olived', (3.0, .12, 7.0), (x, -D - .5 + k * .2, 3.55), .015)
            for j in range(5):
                box(M, 'olive', (.07, .06, 6.8), (x - 1.3 + j * .65, -D - .59 + k * .2, 3.5), .01)
    P.append(C.loft('bk', [[(x, D, 0) for x in xs[1:-1]], [(x, D, g(x) - .1) for x in xs[1:-1]]], M['fclad'], closed=False, uv=.5)); C.solidify(P[-1], .1, 0)
    for k in range(26):
        x = -W + .8 + k * 1.46; box(M, 'olive', (.08, .1, g(x) - .4), (x, D - .1, (g(x) - .4) / 2), .01)
    P.append(box(M, 'epoxyf', (2 * W, 2 * D, .05), (0, 0, .03), 0.0, uv=.25)); P.append(box(M, 'yell', (.14, 24, .012), (0, 0, .062), 0.0))
    P.append(C.tube('ci', [(4.4 * math.cos(TAU * k / 48), 4.4 * math.sin(TAU * k / 48) - 1.0, .055) for k in range(48)], radius=.05, mat=M['yell'], res=1, bevel_res=1, closed=True))
    for y in (-12.5, -6.2, 0, 6.2, 12.5):
        t, b = [(x, y, g(x) - .4) for x in xs[2:-2:4]], [(x, y, g(x) - 1.5) for x in xs[4:-4:4]]
        P.append(C.tube('tt', t, radius=.08, mat=M['steelw'], res=2, bevel_res=2)); P.append(C.tube('tb', b, radius=.08, mat=M['steelw'], res=2, bevel_res=2))
        for p, q in list(zip(b, t[1:])) + list(zip(b, t)):
            P.append(pipe(M, 'steelw', [p, q], .04))
        for x in (-11, 0, 11):
            P.append(turned(M, 'zinc', [(.4, 0), (.34, .12), (.12, .3), (.05, .42), (0, .42)], (x, y + 2.4, g(x) - 1.8), segs=22)); P.append(turned(M, 'lightbox', [(0, .03), (.36, .03)], (x, y + 2.4, g(x) - 1.8), segs=18))
        for s in (-1, 1):
            box(M, 'steelw', (.3, .24, E), (s * (W - .5), y, E / 2), .02)
    for k in range(6):                                              # chests, a bench, steps to a rotor head, drums, a tug
        x = -15 + k * 1.9
        box(M, 'redt' if k % 2 else 'olive', (1.5, .7, 1.2), (x, D - .9, .68), .03)
        for j in range(5):
            box(M, 'steel', (1.3, .02, .03), (x, D - 1.27, .3 + j * .2), .006)
    for s in (-1, 1):
        for a in (-1.0, 1.0):
            P.append(pipe(M, 'yell', [(9.6 + a, 1.0 + s * .9, .05), (9.6 + a, 1.0 + s * .9, 3.6)], .035))
    box(M, 'grate', (2.1, 1.9, .06), (9.6, 1.0, 2.55), .005, uv=1.2); rails(M, P, [(10.6, .1, 2.58), (10.6, 1.9, 2.58), (8.6, 1.9, 2.58)], m='yell', r=.018); stair(M, P, (9.6, -2.6, 0), (9.6, .1, 2.55), .8)
    for k in range(6):
        P.append(turned(M, 'olive' if k % 2 else 'royal', [(0, 0), (.29, 0), (.3, .03), (.285, .05), (.285, .29), (.3, .31), (.285, .33), (.285, .58), (.3, .6), (.285, .62), (.285, .85), (.3, .88), (.27, .88), (0, .86)], (13 + k % 3 * .7, D - 1.0 - k // 3 * .7, .05), segs=24))
    box(M, 'olived', (15, .1, 1.7), (0, -D - .9, g(0) - 1.35), .03); P.append(letters('FORT EMPIRE AVIATION', .82, M['keep'], (0, -D - .96, g(0) - 1.35), depth=.03, bevel=.008, spacing=1.12))
    for s in (-1, 1):
        crest(M, P, (s * 9.3, -D - .9, g(9.3) - 1.45), .62)
    return fin(M, P, 'helicopter hangar', dir=(-.4, -1.0, .28), zoom=.95)


def ft_watch():
    """a watchtower: a log-braced steel tower, a glazed cabin with a walkway, a hipped roof, a searchlight, a ladder"""
    M, P = F.Lazy(), []
    Z, B, T = 8.0, 1.85, 1.35
    q = lambda z: B + (T - B) * z / Z
    for sx in (-1, 1):
        for sy in (-1, 1):
            beam('olive', (sx * B, sy * B, 0), (sx * T, sy * T, Z), .17, .17, .01); box(M, 'tilt', (.6, .6, .3), (sx * B, sy * B, .1), .03)
    lv = [.2, 2.8, 5.4, Z]
    for a, b in zip(lv, lv[1:]):
        for s in (-1, 1):
            for k in (0, 1):
                w = lambda u, z: (u * q(z), s * q(z), z) if k else (s * q(z), u * q(z), z)
                beam('olive', w(-1, a), w(1, b), .08, .08, 0.0); beam('olive', w(1, a), w(-1, b), .08, .08, 0.0); beam('olive', w(-1, b), w(1, b), .1, .1, 0.0)
    box(M, 'grate', (4.4, 4.4, .08), (0, 0, Z + .1), .01, uv=1.2); rails(M, P, [(-2.15, -2.15, Z + .14), (2.15, -2.15, Z + .14), (2.15, 2.15, Z + .14), (-2.15, 2.15, Z + .14), (-2.15, -2.15, Z + .14)], m='olive', r=.022)
    H = 1.35; z = Z + .14
    for s in (-1, 1):
        for a, b in (((H * 2, .08), (0, s * H)), ((.08, H * 2), (s * H, 0))):
            box(M, 'olive', (*a, 1.0), (*b, z + .5), .01); box(M, 'olived', (a[0] + .06, a[1] + .06, .1), (*b, z + 1.02), .015); box(M, 'clear', (max(.02, a[0] - .1), max(.02, a[1] - .1), 1.1), (*b, z + 1.6), 0.0); box(M, 'olived', (a[0] + .06, a[1] + .06, .12), (*b, z + 2.2), .015)
        for e in (-1, 1):
            beam('olived', (s * H, e * H, z), (s * H, e * H, z + 2.25), .1, .1, .01)
        for e in (-.45, .45):
            box(M, 'olived', (.05, .05, 1.1), (e, s * H, z + 1.6), .004); box(M, 'olived', (.05, .05, 1.1), (s * H, e, z + 1.6), .004)
    c, e = (0, 0, z + 3.25), 2.0
    for k, (a, b) in enumerate((((-e, -e), (e, -e)), ((e, -e), (e, e)), ((e, e), (-e, e)), ((-e, e), (-e, -e)))):
        slope(M, P, (*a, z + 2.3), (*b, z + 2.3), c, c, 'froof'); ridge(M, P, (*a, z + 2.3), c, 'froof')
    P.append(under(quad(M, 'steelw', [(-e, -e, z + 2.27), (e, -e, z + 2.27), (e, e, z + 2.27), (-e, e, z + 2.27)]))); P.append(turned(M, 'lightbox', [(0, 0), (.2, 0), (.16, .08), (0, .1)], (0, 0, z + 2.14), segs=20)); P.append(turned(M, 'navr', [(0, .22), (.08, .18), (.09, 0)], (0, 0, z + 3.3), segs=16))
    # the searchlight on its yoke
    P.append(turned(M, 'gun', [(0, 0), (.16, 0), (.12, .06), (.04, .1), (.04, .5)], (0, -1.85, z + .02 + 1.0), segs=18)); P.append(C.tube('yk', [(-.36, -1.85, z + 1.85), (-.36, -1.85, z + 1.5), (.36, -1.85, z + 1.5), (.36, -1.85, z + 1.85)], radius=.025, mat=M['gun'], res=2, bevel_res=2))
    L = RX(78); P.append(at(turned(M, 'olive', [(0, -.32), (.2, -.28), (.32, -.05), (.34, .22), (.31, .22), (.29, .1)], segs=30), (0, -1.85, z + 1.86), L)); P.append(at(turned(M, 'lightbox', [(0, .16), (.3, .16)], segs=26), (0, -1.85, z + 1.86), L))
    box(M, 'olive', (.12, .5, .1), (0, -1.75, z + 1.0), .01)
    x = 0.55                                                        # the ladder up the back, through its hoops
    for s in (-1, 1):
        beam('yell', (s * .22, 2.35, 0), (s * .22, 2.35, Z + 1.2), .05, .03, .003)
    for k in range(30):
        P.append(pipe(M, 'yell', [(-.22, 2.35, .3 + k * .28), (.22, 2.35, .3 + k * .28)], .014))
    for k in range(7):
        P.append(C.tube('hp', [(.38 * math.cos(a), 2.38 + .62 * math.sin(a), 2.4 + k * .95) for a in [math.pi * j / 12 for j in range(13)]], radius=.013, mat=M['yell'], res=1, bevel_res=1))
    return fin(M, P, 'watchtower', dir=(-.7, -1.0, .1), zoom=.95)


def ft_gate():
    """the main gate over two lanes: brick towers with battlements, a lattice span with the name, a glazed guard house on the island, arms, lane lights. Traffic runs along Y"""
    M, P = F.Lazy(), []
    for s in (-1, 1):
        cx = s * 8.6
        for k, (L, fr) in {'s': (1.7, ((cx, -3.4, 0), 0)), 'n': (1.7, ((cx, 3.4, 0), 180)), 'w': (6.8, ((cx - .85, 0, 0), -90)), 'e': (6.8, ((cx + .85, 0, 0), 90))}.items():
            w = Wall(M, P, L, fr, 11 + ord(k)); O = [(-1.6, .7, 1.4, 3.0), (1.6, .7, 1.4, 3.0)] if L > 5 else []
            w.courses(0, .9, 2, 'lime', O, .4, .06, .02, 1.2); skin(w, 'fbrick', .9, 7.0, O, .35); w.b('lime', (L + .1, .16, .16), (0, 0, .95), .03, 2); w.b('lime', (L + .2, .24, .3), (0, 0, 5.6), .03, 2); w.b('lime', (L + .3, .4, .24), (0, .02, 7.1), .04, 2)
            for o in O:
                w.window(o, True, trans=False); soldier(w, o[0], o[1], o[3], ('fbrick', 'fbrickd'), key='lime')
            n = 6 if L > 5 else 2
            for i in range(n):
                u = -L / 2 + (i + .5) * L / n; w.b('fbrick', (L / n * .52, .36, .7), (u, .16, 7.55), .01, uv=1.8); w.b('lime', (L / n * .52 + .1, .46, .12), (u, .16, 7.95), .025, 2)
        for ex in (-1, 1):                                          # corner piers: the walls' ends would lie in one plane
            for ey in (-1, 1):
                box(M, 'fbrick', (.34, .34, 6.3), (cx + ex * (.85 + .025 - .17), ey * (3.4 + .025 - .17), 4.05), 0.0, uv=1.8); box(M, 'lime', (.4, .4, .92), (cx + ex * (.85 + .09 - .2), ey * (3.4 + .09 - .2), .46), .02)
        P.append(box(M, 'roof', (1.5, 6.6, .1), (cx, 0, 7.15), 0.0)); crest(M, P, (cx, -3.5, 6.35), .5); crest(M, P, (cx, 3.5, 6.35), .5, 180); lanternw(M, P, cx, -3.46, 3.4)
    for y in (-1.2, 1.2):                                           # the span
        for z in (5.4, 6.9):
            beam('olive', (-7.8, y, z), (7.8, y, z), .16, .18, .01)
        for k in range(10):
            a = -7.8 + k * 1.56; beam('olive', (a, y, 5.4 if k % 2 else 6.9), (a + 1.56, y, 6.9 if k % 2 else 5.4), .08, .08, 0.0)
    for k in range(9):
        a = -7.0 + k * 1.75; beam('olive', (a, -1.2, 6.9), (a, 1.2, 6.9), .08, .08, 0.0)
    P.append(C.loft('cn', [[(x, y, 7.05 + .1 * (1 - (y / 1.7) ** 2)) for y in (-1.7, -.85, 0, .85, 1.7)] for x in (-7.8, 7.8)], M['froof'], closed=False)); C.solidify(P[-1], .05, 0)
    for s in (-1, 1):
        box(M, 'olived', (12.4, .1, 1.25), (0, s * 1.38, 6.15), .03); P.append(at(letters('FORT EMPIRE' if s < 0 else 'WELL DONE. GO SAFE.', .86 if s < 0 else .62, M['keep'], (0, 0, 0), depth=.035, bevel=.01, spacing=1.2), (0, s * 1.46, 6.15), RZ(0 if s < 0 else 180)))
        for x, m in ((-4.4, 'navg'), (4.4, 'redglow')):
            box(M, 'jblack', (.5, .12, .5), (x * -s * -1, s * 1.4, 5.05), .04); P.append(turned(M, m, [(0, .03), (.17, .02), (.18, 0)], (x, s * 1.47, 5.05), RX(90 * -s), 20))
        for x in (-4.4, 4.4):
            box(M, 'lightbox', (1.4, .3, .06), (x, s * .6, 5.28), .02)
    # the island, its guard house
    P.append(C.loft('is', [[(1.05 * k * math.copysign(abs(math.cos(a)) ** .5, math.cos(a)), 6.4 * k2 * math.sin(a), z) for a in [TAU * j / 36 for j in range(36)]] for z, k, k2 in ((0, 1, 1), (.14, 1, 1), (.17, .97, .99), (.17, .01, .01))], M['tilt'], smooth=False))
    z = .17
    for s in (-1, 1):
        box(M, 'fbrick', (.12, 3.4, 1.0), (s * .8, 0, z + .5), 0.0, uv=1.8); box(M, 'fbrick', (1.6, .12, 1.0), (0, s * 1.7, z + .5), 0.0, uv=1.8); box(M, 'lime', (.22, 3.6, .08), (s * .8, 0, z + 1.03), .015); box(M, 'lime', (1.7, .22, .08), (0, s * 1.7, z + 1.03), .015)
        for y in (-1.68, -.56, .56, 1.68):
            beam('olived', (s * .8, y, z + 1.0), (s * .8, y, z + 2.5), .07, .07, .005)
        P.append(quad(M, 'clear', [(s * .81, -1.65, z + 1.07), (s * .81, 1.65, z + 1.07), (s * .81, 1.65, z + 2.45), (s * .81, -1.65, z + 2.45)][::s])); P.append(quad(M, 'clear', [(-.78, s * 1.71, z + 1.07), (.78, s * 1.71, z + 1.07), (.78, s * 1.71, z + 2.45), (-.78, s * 1.71, z + 2.45)][::-s]))
        for y in (-5.6, 5.6):
            pass
        P.append(turned(M, 'yell', [(0, 0), (.15, 0), (.15, 1.0), (.1, 1.08), (0, 1.1)], (0, s * 5.7, z), segs=20))
        for k in range(2):
            P.append(turned(M, 'redt', [(.153, .3 + k * .36), (.153, .46 + k * .36)], (0, s * 5.7, z), segs=20))
    moulding(M, P, [(0, z + 2.5), (.35, z + 2.52), (.4, z + 2.62), (.34, z + 2.72), (-.6, z + 2.8)], -.8, .8, -1.7, 1.7, 'olived'); P.append(box(M, 'olived', (1.0, 2.8, .06), (0, 0, z + 2.78), 0.0)); box(M, 'lightbox', (.3, 1.6, .05), (0, 0, z + 2.48), .01)
    box(M, 'timber', (1.3, .55, .05), (0, -1.3, z + .92), .01); box(M, 'gun', (.5, .06, .34), (.2, -1.35, z + 1.2), .01); box(M, 'winglow', (.44, .01, .28), (.2, -1.315, z + 1.2), 0.0); P.append(C.softbox('ph', (.16, .2, .07), radius=.02, step=.05, mat=M['jblack'], loc=(-.35, -1.3, z + .98)))
    for s in (-1, 1):                                               # the arms: striped, a counterweight, a lamp
        y = s * 3.1; box(M, 'olive', (.4, .4, 1.05), (0, y, z + .52), .04); T = Matrix.Translation((0, y - s * .28, z + .95)) @ RY(0 if s < 0 else 180)
        up = -72 if s > 0 else -74
        T = Matrix.Translation((0, y - s * .28, z + .95)) @ RZ(0 if s > 0 else 180) @ RY(up)
        for k in range(8):
            ST.add('redt' if k % 2 else 'white', (.78, .05, .12), (.5 + k * .78, 0, 0), .01, T, .5)
        ST.add('gun', (.5, .1, .3), (-.35, 0, 0), .02, T, .5)
    for s in (-1, 1):                                               # stop boards facing whoever is coming
        P.append(pipe(M, 'zinc', [(s * -.0 + .0, s * 4.6, z), (0, s * 4.6, z + 2.1)], .03)); P.append(at(C.loft('oc', [[(.36 * math.cos(TAU * (k + .5) / 8), y, .36 * math.sin(TAU * (k + .5) / 8)) for k in range(8)] for y in (-.01, .01)], M['redt'], cap_start=True, cap_end=True, smooth=False), (0, s * 4.63, z + 1.85))); P.append(at(print_(M, 'STOP', .22, (0, 0, 0), m='white'), (0, s * 4.65, z + 1.85), RZ(0 if s < 0 else 180)))
    return fin(M, P, 'fort main gate', dir=(-.5, -1.0, .28), zoom=.95)


def ft_sign():
    """the fort's sign: a limestone wall with bronze letters between brick piers, the gold keep, planting at its foot"""
    M, P = F.Lazy(), []
    w = Wall(M, P, 5.8, ((0, -.3, 0), 0), 2); w.courses(.3, 1.9, 5, 'lime', [], .6, 0, .02, 1.1); box(M, 'lime', (6.2, .8, .3), (0, 0, .15), .04); box(M, 'lime', (6.1, .78, .14), (0, 0, 1.97), .04)
    for s in (-1, 1):
        box(M, 'fbrick', (.8, .8, 2.3), (s * 3.3, 0, 1.15), .005, uv=1.8); box(M, 'lime', (1.0, 1.0, .16), (s * 3.3, 0, 2.38), .04); P.append(turned(M, 'lime', [(0, 0), (.12, 0), (.1, .06), (.16, .12), (.24, .28), (.2, .46), (0, .54)], (s * 3.3, 0, 2.46), segs=26))
    P.append(letters('FORT EMPIRE', .56, M['bronze'], (.5, -.33, 1.35), depth=.03, bevel=.008, spacing=1.12)); P.append(letters('1ST EMPIRE GUARD  ·  VISITORS STOP AT THE GATE', .15, M['bronze'], (.5, -.33, .8), depth=.012, bevel=.003, spacing=1.08)); crest(M, P, (-2.3, -.32, 1.2), .42)
    bed_of(M, P, 0, -1.0, 7.0, 1.1, 4, 34)
    return fin(M, P, 'fort sign', dir=(-.4, -1.0, .25), zoom=.95)


def ft_flags():
    """three flagpoles on a stone step: the country's in the middle, the city's and the fort's beside it"""
    M, P = F.Lazy(), []
    box(M, 'granite', (10.4, 2.2, .12), (0, 0, .06), .02)
    flag(M, P, 0, 0, 13.0)
    for s in (-1, 1):
        h = 10.5; x = s * 4
        P.append(turned(M, 'granite', [(0, 0), (.45, 0), (.45, .3), (.38, .34), (0, .34)], (x, 0, .1), segs=30)); P.append(turned(M, 'alu', [(0, .34), (.14, .34), (.075, .44), (.07, 1.2), (.045, h), (.06, h + .05), (0, h + .07)], (x, 0, 0), segs=22)); P.append(turned(M, 'gold', [(0, h + .06)] + [(.08 * math.sin(math.radians(t)), h + .14 - .08 * math.cos(math.radians(t))) for t in range(20, 180, 20)] + [(0, h + .22)], (x, 0, 0), segs=18))
        f = lambda u, v: (x + .06 + u * 1.8, .1 * math.sin(u * 7 + v * 1.2 + s) * (.25 + u), h - .1 - v * 1.1 - .16 * u * u)
        P.append(C.loft('fl', [[f(i / 24, k / 8) for i in range(25)] for k in range(9)], M['canvas' if s > 0 else 'flagblue'], closed=False)); C.solidify(P[-1], .006, 0)
        for y in (-1, 1):                                           # the mark, laid on the cloth's own waves
            def on(a, b): u, v = .5 + a / 1.8, .5 - b / 1.1; q = f(u, v); return (q[0], q[1] + y * .008, q[2])
            for cx, cy, ww, hh in ((0, -.04, .3, .2), (-.12, .11, .07, .1), (0, .11, .07, .1), (.12, .11, .07, .1), (0, -.17, .4, .05)):
                P.append(C.loft('mk', [[on(cx - ww / 2 + ww * i / 6, cy + b) for i in range(7)] for b in (-hh / 2, hh / 2)], M['keep'], closed=False)); C.solidify(P[-1], .003, 0)
        P.append(pipe(M, 'rope', [(x + .07, 0, h - .02), (x + .085, -.02, 1.4)], .005))
    return fin(M, P, 'fort flagpoles', dir=(-.4, -1.0, .15), zoom=.95)


def ft_stand():
    """the reviewing stand: a timber deck with bunting rail and a lectern, four rows of benches either side, a canvas shade"""
    M, P = F.Lazy(), []
    box(M, 'timber', (5.0, 3.6, .1), (0, .2, 1.0), .015, uv=1.0)
    for k in range(24):
        box(M, 'dark', (.008, 3.6, .004), (-2.4 + k * .208, .2, 1.052), 0.0)
    for s in (-1, 1):
        box(M, 'timber', (5.0, .06, .9), (0, .2 + s * 1.77, .5), .01, uv=1.0); box(M, 'timber', (.06, 3.6, .9), (s * 2.47, .2, .5), .01, uv=1.0)
        for y in (-1.5, 1.9):
            beam('olived', (s * 2.35, y, 1.0), (s * 2.35, y, 3.7 if y < 0 else 4.1), .09, .09, .01)
        for r in range(4):                                          # the benches, stepping back
            x, y, z = s * 4.75, -1.4 + r * .8, .42 + r * .3
            box(M, 'timber', (4.2, .3, .05), (x, y, z), .012, uv=1.0); box(M, 'timber', (4.2, .5, .04), (x, y + .4, z - .12), .01, uv=1.0) if r < 3 else None
        for e in (-2.0, 0, 2.0):
            x = s * 4.75 + e; beam('olived', (x, -1.6, .2), (x, 1.2, 1.25), .06, .1, .005)
            for y, h in ((-1.4, .4), (-.2, .84), (1.0, 1.3)):
                beam('olived', (x, y, 0), (x, y, h), .06, .06, 0.0)
        for k in range(4):
            box(M, 'timber', (.9, .3, .05), (s * 1.7, 2.35 + (3 - k) * .3, .2 + k * .22), .01) if s > 0 else None
    rails(M, P, [(-2.4, -1.55, 1.05), (2.4, -1.55, 1.05)], m='olived', r=.02)
    for k in range(4):                                              # bunting: half-round swags in the city's navy and gold
        cx = -1.8 + k * 1.2
        for r0, r1, m in ((.0, .2, 'keep'), (.2, .4, 'cloth_white'), (.4, .58, 'flagblue')):
            P.append(C.loft('bn', [[(cx + r * math.cos(a), -1.62 - .03 * math.cos(a * 14) * r, 2.05 - r * math.sin(a) * .95) for a in [math.pi * j / 40 for j in range(41)]] for r in (max(.01, r0), r1)], M[m], closed=False)); C.solidify(P[-1], .004, 0)
    P.append(C.loft('sh', [[(-2.7 + 5.4 * i / 20, y, 3.72 + (y + 1.8) * .11 - .1 * math.sin(math.pi * i / 20) - .05 * math.sin(math.pi * j / 6)) for i in range(21)] for j, y in enumerate([-1.8 + 4.0 * j / 6 for j in range(7)])], M['canvas'], closed=False)); C.solidify(P[-1], .01, 0)
    P.append(C.loft('lc', [[(x * k, y * k + -.95, z) for x, y in ((-.3, -.2), (.3, -.2), (.3, .2), (-.3, .2))] for z, k in ((1.05, 1.1), (1.12, 1.1), (1.13, .9), (2.05, .95), (2.1, 1.15))], M['stock'], smooth=False, cap_end=True)); crest(M, P, (0, -1.15, 1.6), .17); P.append(pipe(M, 'gun', [(.1, -.95, 2.1), (.1, -1.0, 2.3), (.08, -.92, 2.42)], .007)); P.append(turned(M, 'gun', [(0, .05), (.02, .035), (.02, -.03), (0, -.04)], (.08, -.91, 2.44), RX(-30), 12))
    return fin(M, P, 'reviewing stand', dir=(-.5, -1.0, .35), zoom=.95)


if __name__ == '__main__':
    C.run({f.__name__: f for f in (ft_hq, ft_barracks, ft_mess, ft_pool, ft_armoury, ft_hangar, ft_watch, ft_gate, ft_sign, ft_flags, ft_stand)})
