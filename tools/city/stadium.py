"""Empire Stadium on the river (src/stadiumPlan.js places it): bays of ten metres and wedges of fifteen degrees that make the horseshoe, and what stands round it.
    .tools/blender.sh -b -t 6 --python tools/city/stadium.py -- st_south
Looked up first (2026-12-27, links in PROGRESS.md): compact riverside grounds with a steep bowl (33 to 35 degrees) and cantilevered steel roofs on two sides; the old college horseshoes with their arcades of arches, brick and concrete,
walks along the top; a field 120 by 53 1/3 yards, posts 18 ft 6 in apart on a gooseneck, a bar ten feet up. A bay's origin: the wall round the field, on the ground; s metres back from it is -Y (the street side is the front). Every name is our own.
"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lofts as L_
from lofts import F, C, ST, Wall, box, at, flat, glow, pipe, turned, RX, RY, RZ, Matrix, Vector, done, new, iron, soldier, letters, skin, arched, PT, BR
import bpy

ROW, RISE, ROWS, FIRST, WALK, WALL_R = .8, .42, 24, 1.3, 4.8, 34.0
STOP, TOP = ROWS * ROW, FIRST + ROWS * RISE; DEEP = STOP + WALK
UP = dict(s=16.4, y=12.9, row=.78, rise=.55, n=17); SD = 31.0
F.Lazy.MAKE.update({'st_conc': lambda: C.pbr('st_concrete', asset='Concrete034', tint=(.50, .485, .45), mix=.85, rough=.9, normal=.9), 'st_step': lambda: C.pbr('st_step', asset='Concrete034', tint=(.40, .39, .365), mix=.85, rough=.95, normal=.7), 'st_brick': BR('st_brick', (.285, .125, .085), .85), 'st_trim': lambda: C.pbr('st_stone', asset='Concrete034', tint=(.62, .575, .48), mix=.8, rough=.8, normal=.5),
    'st_navy': PT('st_navy', (.018, .034, .095), .5), 'st_brass': lambda: flat('st_brass', (.62, .36, .10), .32, metal=.85), 'st_steel': lambda: C.pbr('st_steelwhite', asset='Metal032', tint=(.60, .62, .64), mix=.9, rough=.45, metal=.3, normal=.3), 'st_yel': lambda: flat('st_postyellow', (.86, .55, .02), .4), 'st_grn': PT('st_green', (.05, .16, .08), .7),
    'st_lamp': lambda: glow('st_floodlamp', (.95, .97, 1.0), (.92, .96, 1.0), 9.0), 'st_warm': lambda: glow('st_warmlamp', (1.0, .80, .52), (1.0, .72, .40), 5.0), 'st_menu': lambda: glow('st_menu', (.98, .88, .66), (1.0, .82, .52), 1.8), 'st_scr': lambda: flat('st_screenblack', (.008, .009, .011), .35), 'st_deck': lambda: C.pbr('st_roofdeck', asset='Metal032', tint=(.42, .45, .47), mix=.9, rough=.5, metal=.5, normal=.4),
    'st_bronze': lambda: C.pbr('st_bellbronze', asset='Metal032', tint=(.30, .185, .075), mix=.9, rough=.38, metal=.9, normal=.3), 'st_cop': lambda: C.pbr('st_copper', asset='Metal032', tint=(.24, .42, .36), mix=.9, rough=.7, metal=.2, normal=.5), 'st_white': PT('st_white', (.78, .77, .73), .6), 'st_red': PT('st_red', (.42, .035, .025), .5), 'st_ice': PT('st_ice', (.22, .42, .62), .4), 'st_leather': lambda: flat('st_leather', (.20, .075, .03), .55), 'st_black': lambda: flat('st_black', (.02, .02, .022), .5)})


def slab(M, P, m, prof, x0, x1, uv=2.2):
    """a section (s, z) run along the bay from x0 to x1: concrete that is one casting. A list of x gives each end its own bearing (wedges)"""
    n = len(prof); V = [(x0, -s, z) for s, z in prof] + [(x1, -s, z) for s, z in prof]; Q = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    me = bpy.data.meshes.new('slab'); me.from_pydata(V, [], Q); me.update(); o = bpy.data.objects.new('slab', me); bpy.context.collection.objects.link(o); me.materials.append(M[m])
    bm = __import__('bmesh').new(); bm.from_mesh(me); __import__('bmesh').ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); C.uv_box(o, uv); P.append(o); return o


def swept(M, P, m, prof, seg=4, uv=2.2, half=math.pi / 24):
    """the same section swept round the end of the horseshoe: r = 34 + s"""
    n = len(prof); V, Q = [], []
    for k in range(seg + 1):
        t = -half + 2 * half * k / seg; V += [((WALL_R + s) * math.sin(t), -(WALL_R + s) * math.cos(t), z) for s, z in prof]
    for k in range(seg): Q += [(k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i) for i in range(n)]
    Q += [tuple(range(n))[::-1], tuple(range(seg * n, seg * n + n))]
    me = bpy.data.meshes.new('swept'); me.from_pydata(V, [], Q); me.update(); o = bpy.data.objects.new('swept', me); bpy.context.collection.objects.link(o); me.materials.append(M[m])
    bm = __import__('bmesh').new(); bm.from_mesh(me); __import__('bmesh').ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); C.uv_box(o, uv); P.append(o); return o


def stairs_prof(n, row, rise, s0, z0, th=.32):
    p = []
    for r in range(n): p += [(s0 + r * row, z0 + r * rise), (s0 + (r + 1) * row, z0 + r * rise)]
    return p + [(s0 + n * row, z0 + (n - 1) * rise - th), (s0, z0 - th)]


ADS = ['LAST PRESS BREWING', 'EMPIRE MOTORCARS', 'FREIGHT HALL', 'NIGHT SHIFT KARAOKE', 'BLUE HERON BIRCH BEER', 'WESTGATE MALL', 'EASTERN FREIGHT']


def lower(M, P, r, put, ad=0):
    """the lower tier: the padded wall round the field, its row fronts, the aisle's half steps at each edge, the walk and its rail. put(m, prof) lays a section along the bay or round the end"""
    put('st_conc', [(0, 0), (.24, 0), (.24, FIRST - .02), (0, FIRST - .02)]); put('st_navy', [(-.13, .06), (0, .06), (0, 1.14), (-.13, 1.14)]); put('st_trim', [(-.05, FIRST - .02), (.28, FIRST - .02), (.28, FIRST + .06), (-.05, FIRST + .06)])
    put('st_step', stairs_prof(ROWS, ROW, RISE, 0, FIRST)); put('st_conc', [(STOP - .02, TOP), (DEEP, TOP), (DEEP, TOP - .4), (STOP - .02, TOP - .4)])
    put('st_steel', [(.02, FIRST + .92), (.07, FIRST + .92), (.07, FIRST + .97), (.02, FIRST + .97)]); put('st_steel', [(.03, FIRST + .5), (.055, FIRST + .5), (.055, FIRST + .525), (.03, FIRST + .525)])
    put('st_steel', [(STOP + .1, TOP + 1.0), (STOP + .15, TOP + 1.0), (STOP + .15, TOP + 1.05), (STOP + .1, TOP + 1.05)]); put('st_steel', [(STOP + .11, TOP + .55), (STOP + .135, TOP + .55), (STOP + .135, TOP + .575), (STOP + .11, TOP + .575)])


def aisle(T):
    """the steps up an aisle's middle line (half of each side belongs to the neighbour): T places a point at s back from the wall"""
    for q in range(6): ST.add('st_step', (1.44, 1.9 - q * .317, .217), (0, 0, 0), .006, T @ Matrix.Translation((0, (1.9 - q * .317) / 2, .108 + q * .2166)), 2.2)
    for s in (-.74, .74): [ST.add('st_steel', z, (0, 0, 0), .004, T @ Matrix.Translation(p) @ R) for z, p, R in (((.04, .04, .95), (s, 1.85, .5), Matrix()), ((.04, .04, .95), (s, .1, 1.75), Matrix()), ((.04, 2.2, .04), (s, .97, 1.6), RX(-34.4)))]
    for r in range(ROWS):
        ST.add('st_step', (1.16, .4, RISE / 2), (0, 0, 0), .006, T @ Matrix.Translation((0, -(r * ROW + .6), FIRST + r * RISE + RISE / 4)), 2.2); ST.add('st_yel', (1.12, .045, .012), (0, 0, 0), 0, T @ Matrix.Translation((0, -(r * ROW + .425), FIRST + r * RISE + RISE / 2 + .004)))
    for s in range(3, ROWS, 5): z = FIRST + s * RISE; [ST.add('st_steel', q, (0, 0, 0), .004, T @ Matrix.Translation(p) @ R) for q, p, R in (((.04, .04, .95), (0, -(s * ROW + .1), z + .47), Matrix()), ((.04, .04, .95), (0, -(s * ROW + 1.7), z + .47 + 2 * RISE), Matrix()), ((.04, 1.85, .04), (0, -(s * ROW + .9), z + .95 + RISE), RX(-27.7)))]


def posts(T0, xs):
    for x in xs:
        for s, z, h in ((.045, FIRST, .95), (STOP + .125, TOP, 1.03)): ST.add('st_steel', (.045, .045, h), (0, 0, 0), .004, T0 @ Matrix.Translation((x, -s, z + h / 2)))


SHOPS = [('SMOKED LINKS', ('LINK & BUN 9', 'DOUBLE 14', 'KRAUT 1')), ('COLD DRINKS', ('BIRCH BEER 6', 'LAGER 11', 'WATER 4')), ('SOFT PRETZELS', ('SALTED 7', 'CHEESE 9', 'MUSTARD 1'))]


def facade(M, P, w, kind, H, seed=1):
    """the arcade on the street side: brick arches two storeys high on stone feet, pairs of openings over them, a cornice; what is in the arches is the concourse, lit"""
    W = w.L; n = 3 if W > 12 else 2; p = W / n; us = [-W / 2 + (k + .5) * p for k in range(n)]; aw = 3.5; r = random.Random(seed)
    big = [(u, aw, .02, 6.1) for u in us]; up = [(u + q * .95, 1.35, 7.5, 9.7) for u in us for q in (-1, 1)]; skin(w, 'st_brick', 0, H, big + up, .55); [arched(w, o, 'st_brick', ('st_brick', 'st_trim'), 1.35) for o in big]; [arched(w, o, 'st_brick', ('st_brick', 'st_trim'), .34) for o in up]
    for u in [-W / 2 + k * p for k in range(n + 1)]:                    # piers between the arches: half of the end ones is the neighbour's
        e = abs(u) > W / 2 - .1; ww = .62 if e else 1.24; x = u - math.copysign(.31, u) if e else u
        w.b('st_trim', (ww + .06, .34, .7), (x, -.13, .35), .03, 2); w.b('st_brick', (ww - .1, .24, 9.6), (x, -.1, 5.5), .01, uv=1.8); w.b('st_trim', (ww + .02, .32, .26), (x, -.12, 10.3), .03, 2)
        if not e: w.b('st_navy', (.62, .03, 2.5), (x, -.27, 5.1), .004); w.b('st_brass', (.62, .035, .06), (x, -.27, 6.35), 0); w.put(letters('E', .5, M['st_brass'], (x, -.29, 5.5), depth=.012, bevel=.002)); w.b('st_brass', (.9, .04, .04), (x, -.26, 6.42), .01)
        else: w.b('ironk', (.05, .3, .05), (x, -.34, 4.4), 0); w.b('st_warm', (.16, .16, .3), (x, -.5, 4.3), .02)
    for z, d, h, m in ((6.75, .16, .2, 'st_trim'), (10.65, .22, .16, 'st_trim'), (10.85, .32, .14, 'st_trim'), (11.05, .42, .16, 'st_trim'), (H + .06, .1, .16, 'st_trim')): w.b(m, (W + .02, .5 + d, h), (0, .1 - d / 2, z), .012)
    [w.b('st_trim', (.24, .3, .2), (-W / 2 + (k + .5) * W / round(W / .62), -.12, 10.47), .012) for k in range(round(W / .62))]
    # the concourse behind: floor, back wall in two paints, lamps, a beam in every arch
    D = 6.2; w.b('st_step', (W, D, .05), (0, .35 + D / 2, .015), 0, uv=2.2); w.b('st_white', (W, .1, 6.4), (0, D + .3, 3.2), 0); w.b('st_navy', (W, .03, 1.25), (0, D + .24, .65), 0); w.b('st_brass', (W, .035, .07), (0, D + .235, 1.32), 0); w.b('st_conc', (W, D, .3), (0, .35 + D / 2, 6.55), 0, uv=2.2)
    for u in us: w.b('st_steel', (.35, D, .5), (u, .35 + D / 2, 6.2), .01); w.b('st_warm', (.22, 2.4, .07), (u + 1.2, 3.2, 6.32), 0); w.b('st_warm', (.22, 2.4, .07), (u - 1.2, 3.2, 6.32), 0)
    for u, *_ in up: w.b('st_navy', (.05, .06, 2.1), (u, .3, 8.6), 0); w.b('st_navy', (1.35, .06, .05), (u, .3, 8.5), 0); w.b('dark', (1.35, .02, 2.2), (u, .52, 8.6), 0); w.b('clear', (1.3, .01, 2.1), (u, .33, 8.6), 0)
    for k, u in enumerate(us):
        if kind == 'gate':                                             # two leaves folded back, a row of turnstiles, the gate's sign in the arch
            for s in (-1, 1): [w.b('st_navy', (.03, .03, 3.6), (u + s * (aw / 2 - .05), .5 + q * .16, 1.9), 0) for q in range(9)]; [w.b('st_navy', (.04, 1.4, .05), (u + s * (aw / 2 - .05), 1.1, z), 0) for z in (.2, 1.9, 3.65)]
            for q in (-1.15, 0, 1.15): w.b('st_steel', (.2, 1.1, .98), (u + q, 1.6, .5), .03, 2); w.b('st_navy', (.22, 1.0, .05), (u + q, 1.6, 1.01), .01); [w.b('st_steel', (.42, .035, .035), (u + q + .3, 1.6 + math.sin(a) * .12, .8 + math.cos(a) * .12), .01) for a in (.3, 2.4, 4.5)] if q < 1 else None
            w.b('st_navy', (2.7, .12, .72), (u, .2, 4.4), .02, 2); w.put(letters('GATE ' + 'ABCDEFG'[(seed + k) % 7], .44, M['st_menu'], (u, .13, 4.4), depth=.02, bevel=.002))
        elif kind == 'shop':                                           # a counter in the arch: striped cloth, a lit board, what is on it
            t, menu = SHOPS[(k + seed) % 3]; w.b('st_navy', (aw - .1, .6, 1.06), (u, .5, .54), .02, 2); w.b('st_steel', (aw - .05, .75, .05), (u, .46, 1.1), .01, 2); w.b('st_navy', (aw - .2, .14, .66), (u, .32, 3.72), .02, 2); w.put(letters(t, .36, M['st_menu'], (u, .24, 3.72), depth=.02, bevel=.002))
            [w.b(('st_white', 'st_navy')[q % 2], (.29, 1.25, .02), (u - aw / 2 + .16 + q * .29, -.1, 3.05), 0, tilt=RX(28)) for q in range(12)]; w.b('st_menu', (2.6, .05, .9), (u, 2.6, 2.75), 0); [w.put(letters(q, .16, M['st_black'], (u, 2.56, 3.03 - i * .27), depth=.006, bevel=0)) for i, q in enumerate(menu)]
            w.b('st_white', (aw, .06, 3.4), (u, 2.75, 1.7), 0); w.b('st_steel', (2.4, .6, .95), (u, 2.4, .5), .01, 2); [w.b('st_red' if q % 3 else 'st_white', (.09, .09, .16), (u - 1.4 + q * .13, .4, 1.21), .012) for q in range(8)]; [w.b(('st_brass', 'st_leather')[q % 2], (.2, .09, .05), (u + .4 + (q % 4) * .26, .32 + (q // 4) * .17, 1.16), .02, 2) for q in range(8)]
            w.b('clear', (1.2, .02, .4), (u + .8, .2, 1.33), 0); [w.b('st_steel', (.05, .05, .5), (u - .3 + q * .12, .55, 1.36), .01) for q in range(3)]
        else:                                                          # doors, a framed team picture, bins
            w.b(('st_navy', 'st_brass')[k % 2], (1.0, .06, 2.2), (u - .7, D + .2, 1.1), .01); w.b('st_brass', (1.5, .05, 1.0), (u + .95, D + .22, 2.4), .01); w.b('st_grn', (1.36, .05, .86), (u + .95, D + .2, 2.4), 0); [w.b('st_navy', (.09, .04, .3), (u + .45 + q * .125, D + .17, 2.25 + (q % 2) * .16), .02) for q in range(9)]; [w.b('d_wood' if False else 'st_white', (.07, .04, .08), (u + .45 + q * .125, D + .165, 2.46 + (q % 2) * .16), .02) for q in range(9)]


def ads(M, P, k, y0, T=None, deg=180):
    t = ADS[k % len(ADS)]; P.append(at(letters(t, .5, M['st_white'], (0, 0, 0), depth=.008, bevel=0), tuple((T or Matrix()) @ Vector((0, y0, .6))), RZ(deg)))


def bay(kind='', south=False, box_=False, seed=1):
    def f():
        M, P = new(); r = random.Random(seed); I = Matrix(); hw = 5.0; put = lambda m, prof: slab(M, P, m, prof, -hw, hw); lower(M, P, r, put); [aisle(Matrix.Translation((s * hw, 0, 0))) for s in (-1,)]; posts(I, [-hw + 1.25 * k for k in range(1, 8)]); ads(M, P, seed, .14)
        for s in (-1, 1): slab(M, P, 'st_conc', [(3.2, 0), (4.0, 0), (4.0, 2.6), (17.4, 9.6), (17.4, 0), (18.0, 0), (18.0, TOP - .4), (STOP, TOP - .4), (STOP, TOP - .9), (3.2, 2.5)], s * hw - (.42 if s > 0 else 0), s * hw + (0 if s > 0 else .42))
        if not south:
            w = Wall(M, P, 10.0, ((0, -DEEP, 0), 0), seed); facade(M, P, w, kind, 12.45, seed)
            for q in (-2.5, 2.5): [ST.add('st_navy', z, (0, 0, 0), .01, Matrix.Translation(p)) for z, p in (((.07, .07, 3.6), (q, -DEEP + .1, 14.2)), ((.9, .02, 1.3), (q + .5, -DEEP + .1, 15.2)))]
            return done(M, P, 'a bay of the river stand', dir=(.5, -1, .4), zoom=1.05)
        # ---- the south side: the arcade further out, a glazed hall over it, the upper tier and the roof
        w = Wall(M, P, 10.0, ((0, -SD, 0), 0), seed); facade(M, P, w, kind, 11.4, seed); put('st_conc', [(DEEP - .1, TOP), (SD - .3, TOP), (SD - .3, TOP - .4), (DEEP - .1, TOP - .4)]); Z1 = 23.4; H0 = 11.95
        [w.b('st_brick', (.7, .5, Z1 - 11.2), (s * 4.65, .12, (Z1 + 11.2) / 2), .01, uv=1.8) for s in (-1, 1)]; [w.b('st_trim', (.86, .62, .3), (s * 4.6, .08, z), .02, 2) for s in (-1, 1) for z in (11.5, 17.4, Z1)]
        w.b('winglow', (8.6, .02, 4.9), (0, 1.4, 14.7), 0); w.b('clear', (8.6, .02, 5.2), (0, .3, 14.6), 0); [w.b('st_navy', (.07, .12, 5.2), (-4.3 + k * 1.075, .28, 14.6), 0) for k in range(9)]; [w.b('st_navy', (8.6, .12, .07), (0, .28, z), 0) for z in (12.0, 13.7, 15.4, 17.15)]
        w.b('st_navy', (8.6, .1, 5.6), (0, .4, 20.2), 0); [w.b('st_deck', (.42, .05, 5.5), (-4.05 + k * .54, .32, 20.2), .008) for k in range(16)]; w.b('st_trim', (10.02, .8, .3), (0, .1, Z1 + .15), .02, 2)
        if box_:                                                       # the press box and the suites: three floors of glass looking down the middle of the field, the name of the place on their roof
            s0 = UP['s'] + .6; put('st_conc', [(s0, 12.6), (SD - 1.8, 12.6), (SD - 1.8, 12.9), (s0, 12.9)])
            for k in range(3):
                z = 12.9 + k * 3.3; put('st_trim', [(s0 - .5 + k * .5, z - .1), (SD - 1.8, z - .1), (SD - 1.8, z + .2), (s0 - .5 + k * .5, z + .2)]); y = -(s0 + .3 + k * .5); box(M, 'clear', (9.7, .02, 2.9), (0, y, z + 1.7), 0); box(M, 'winglow', (9.7, .02, 1.5), (0, y - 3.4, z + 2.1), 0); [box(M, 'st_navy', (.06, .1, 2.9), (-4.85 + q * 1.617, y, z + 1.7), 0) for q in range(7)]
                box(M, 'st_navy', (9.8, .08, .06), (0, y, z + 1.15), 0); [box(M, 'st_navy', (.5, .5, .95), (-4.2 + q * 1.4, y - 1.1, z + .7), .03, 2) for q in range(7)]; box(M, 'st_steel', (9.7, .4, .05), (0, y - .5, z + 1.05), .01); box(M, 'st_navy', (9.96, .1, 3.3), (0, -(SD - 1.9), z + 1.6), 0)
            put('st_deck', [(s0 - .6, 22.7), (SD - .4, 23.3), (SD - .4, 23.6), (s0 - .6, 23.0)]); P.append(at(letters(('STADIUM', 'EMPIRE')[seed % 2], 1.5, M['st_brass'], (0, 0, 0), depth=.12, bevel=.01), (0, -(s0 - .4), 23.95), RZ(180)))
        else:
            put('st_step', stairs_prof(UP['n'], UP['row'], UP['rise'], UP['s'], UP['y'], .4)); e = UP['s'] + UP['n'] * UP['row']; ze = UP['y'] + UP['n'] * UP['rise']; put('st_conc', [(UP['s'] - .12, UP['y'] - .5), (UP['s'] + .1, UP['y'] - .5), (UP['s'] + .1, UP['y'] + .5), (UP['s'] - .12, UP['y'] + .5)]); put('st_navy', [(UP['s'] - .17, UP['y'] - .42), (UP['s'] - .12, UP['y'] - .42), (UP['s'] - .12, UP['y'] + .4), (UP['s'] - .17, UP['y'] + .4)])
            put('st_conc', [(e, ze - .5), (SD - .4, ze - .5), (SD - .4, ze - .2), (e, ze - .2)]); [put('st_steel', [(UP['s'], UP['y'] + q), (UP['s'] + .05, UP['y'] + q), (UP['s'] + .05, UP['y'] + q + .05), (UP['s'], UP['y'] + q + .05)]) for q in (.75, 1.0)]
            for k in range(UP['n']):
                s, z = UP['s'] + k * UP['row'], UP['y'] + k * UP['rise']; [ST.add('st_step', (1.16, .39, UP['rise'] / 2), (0, 0, 0), .006, Matrix.Translation((-hw, -(s + .58), z + UP['rise'] / 4)), 2.2), ST.add('st_yel', (1.12, .045, .012), (0, 0, 0), 0, Matrix.Translation((-hw, -(s + .41), z + UP['rise'] / 2 + .004)))]
        for s in (-1, 1):                                              # rakers and columns under it, the truss of the roof over it (each half at the bay's edge)
            x0, x1 = s * hw - (.4 if s > 0 else 0), s * hw + (0 if s > 0 else .4)
            if not box_: slab(M, P, 'st_conc', [(UP['s'] + .2, UP['y'] - 1.1), (UP['s'] + 1.4, UP['y'] - 1.1), (SD - 1.6, 21.2), (SD - 1.6, 22.0), (UP['s'] + .2, UP['y'] - .3)], x0, x1)
            slab(M, P, 'st_conc', [(23.3, 0), (24.0, 0), (24.0, 16.6), (23.3, 16.1)], x0, x1); slab(M, P, 'st_conc', [(SD - 1.7, 0), (SD - 1.0, 0), (SD - 1.0, 25.2), (SD - 1.7, 25.2)], x0, x1)
            x = s * (hw - .16); B = [(SD - 1.3, 25.0), (SD - 1.3, 30.6), (7.0, 28.3), (7.0, 27.6)]; iron(M, P, [(x, -a, z) for a, z in (B[0], (18.0, 27.3), B[3])], .13, 'st_steel'); iron(M, P, [(x, -a, z) for a, z in (B[1], B[2])], .15, 'st_steel'); iron(M, P, [(x, -a, z) for a, z in (B[0], B[1])], .16, 'st_steel')
            for k in range(9):
                a, b = SD - 1.3 - k * 2.55, SD - 1.3 - (k + 1) * 2.55; zt = lambda q: 30.6 + (28.3 - 30.6) * (SD - 1.3 - q) / (SD - 8.3); zb = lambda q: 25.0 + 2.3 * (SD - 1.3 - q) / 11.7 if q > 18 else 27.3 + .3 * (18 - q) / 11; iron(M, P, [(x, -a, zt(a)), (x, -b, zb(b)), (x, -b, zt(b))], .06, 'st_steel')
        put('st_deck', [(6.4, 28.35), (SD + .4, 30.75), (SD + .4, 30.95), (6.4, 28.55)]); [box(M, 'st_steel', (10.0, .1, .18), (0, -a, 30.62 - 2.3 * (SD - 1.3 - a) / (SD - 8.3) + .02), 0) for a in range(9, 31, 3)]; [ST.add('st_deck', (.05, 24.9, .06), (0, 0, 0), 0, Matrix.Translation((-4.8 + k * .8, -(6.4 + SD + .4) / 2, 29.8)) @ RX(-5.5)) for k in range(13)]
        put('st_navy', [(6.1, 27.6), (6.4, 27.6), (6.4, 28.75), (6.1, 28.75)]); put('st_brass', [(6.05, 27.62), (6.1, 27.62), (6.1, 27.74), (6.05, 27.74)])
        for k in range(8): ST.add('st_steel', (.8, .5, .34), (0, 0, 0), .02, Matrix.Translation((-4.37 + k * 1.25, -7.2, 27.5)) @ RX(24)); ST.add('st_lamp', (.72, .03, .28), (0, 0, 0), 0, Matrix.Translation((-4.37 + k * 1.25, -6.95, 27.38)) @ RX(24))
        for k in range(4): ST.add('st_warm', (1.6, .2, .06), (0, 0, 0), 0, Matrix.Translation((-3.75 + k * 2.5, -21.5, 16.0)))
        return done(M, P, 'a bay of the south stand', dir=(.5, 1, .35) if box_ else (.55, -1, .3), zoom=1.05)
    return f


def wedge(kind='', seed=1):
    def f():
        M, P = new(); r = random.Random(seed); h = math.pi / 24; put = lambda m, prof: swept(M, P, m, prof); lower(M, P, r, put); T = lambda t: RZ(math.degrees(t)) @ Matrix.Translation((0, -WALL_R, 0)); aisle(T(-h)); [posts(T(t), [0]) for t in [-h + 2 * h * k / 8 for k in range(1, 8)]]
        ads(M, P, seed + 3, -WALL_R + .06)
        o = slab(M, P, 'st_conc', [(3.2, 0), (4.0, 0), (4.0, 2.6), (17.4, 9.6), (17.4, 0), (18.0, 0), (18.0, TOP - .4), (STOP, TOP - .4), (STOP, TOP - .9), (3.2, 2.5)], -.25, .25); at(o, (0, 0, 0)); o.data.transform(T(0))
        R = WALL_R + DEEP; W = 2 * R * math.sin(h); w = Wall(M, P, W, ((0, -R * math.cos(h), 0), 0), seed); facade(M, P, w, kind, 12.45, seed); swept(M, P, 'st_conc', [(DEEP - .75, TOP - .01), (DEEP - .02, TOP - .01), (DEEP - .02, TOP - .39), (DEEP - .75, TOP - .39)])
        for q in (-1, 0, 1): x = q * W / 3; [ST.add('st_navy', z, (0, 0, 0), .01, Matrix.Translation(p)) for z, p in (((.07, .07, 3.6), (x, -R * math.cos(h) + .1, 14.2)), ((.9, .02, 1.3), (x + .5, -R * math.cos(h) + .1, 15.2)))]
        return done(M, P, 'a wedge of the closed end', dir=(.5, -1, .4), zoom=1.05)
    return f


def end(kind):
    """where a stand stops: its cut end faced in concrete, a brick stair tower with the ramp of the seats showing beside it"""
    def f():
        M, P = new(); s = 1 if kind != 'w' else -1; x = lambda a: s * a; so = kind != 'n'; H = 26.5 if so else 14.6; d0, d1 = ((19.6, 31.2) if so else (17.6, 24.4))
        prof = [(0, 0), (d0, 0), (d0, TOP + 1.1), (STOP, TOP + 1.1), (0, FIRST + 1.0)]
        if kind != 'w': slab(M, P, 'st_conc', prof, 0, .35); aisle(Matrix.Translation((0, 0, 0))) if True else None; slab(M, P, 'st_trim', [(0, FIRST + 1.0), (STOP, TOP + 1.1), (STOP, TOP + 1.25), (0, FIRST + 1.15)], -.05, .42); P.append(at(letters('IRONCLADS', 2.1, M['st_navy'], (0, 0, 0), depth=.02, bevel=0), (.37, -12.2, 3.1), RZ(90)))
        if kind == 's': slab(M, P, 'st_conc', [(UP['s'], UP['y'] - .5), (d0, UP['y'] - .5), (d0, 16.2), (UP['s'], UP['y'] + 1.0)], 0, .35)
        if kind == 'w': d0 = 24.6; slab(M, P, 'st_conc', [(UP['s'], UP['y'] - .9), (d0, UP['y'] - .9), (d0, 19.6), (UP['s'], UP['y'] + 1.0)], -.35, 0)
        W, D = 4.4, d1 - d0; X = x(W / 2) if kind != 'w' else -W / 2; yc = -(d0 + d1) / 2
        for k, (o, rz, l) in enumerate((((X, -d1, 0), 0, W), ((X, -d0, 0), 180, W), ((X + W / 2, yc, 0), 90, D - .8), ((X - W / 2, yc, 0), -90, D - .8))):
            w = Wall(M, P, l, (o, rz), k); ops = [(0, 1.7, 3.2 + q * 5.2, 6.4 + q * 5.2) for q in range(int((H - 4) / 5.2))]; skin(w, 'st_brick', 0, H, ops, .45); [arched(w, q, 'st_brick', ('st_brick', 'st_trim'), .4) for q in ops]
            for q in ops: w.b('winglow', (1.7, .02, 3.2), (q[0], .5, q[2] + 1.6), 0); w.b('clear', (1.7, .02, 3.2), (q[0], .26, q[2] + 1.6), 0); [w.b('st_navy', (.05, .07, 3.2), (q[0] + c, .25, q[2] + 1.6), 0) for c in (-.42, 0, .42)]; [w.b('st_navy', (1.7, .07, .05), (q[0], .25, q[2] + c), 0) for c in (.8, 1.6, 2.4)]
            [w.b('st_trim', (l + .1 + c * 2 + (.8 if k > 1 else 0), .5, h), (0, .16 - c, z), .02, 2) for z, h, c in ((.35, .7, .08), (H - 1.6, .24, .1), (H - .1, .3, .22), (H + .2, .3, .1))]; w.b('st_brass', (min(l, 2.4), .05, .1), (0, -.1, H - 1.0), .01)
        box(M, 'st_deck', (W, D, .2), (X, yc, H + .1), 0); iron(M, P, [(X, yc, H), (X, yc, H + 7)], .06, 'st_steel'); box(M, 'st_navy', (2.6, .02, 1.6), (X + 1.35, yc, H + 6.0), 0); box(M, 'st_brass', (2.6, .025, .3), (X + 1.35, yc, H + 6.0), 0)
        return done(M, P, 'the end of a stand', dir=(1 * s, -.7, .35), zoom=1.05)
    return f


def board():
    """the big board over the open end: a steel frame on two brick legs, the screen's black face (the game draws on it), side panels, the name in brass"""
    M, P = new(); W, H, z0 = 20.0, 9.0, 7.6; zc = z0 + H / 2
    for s in (-1, 1): box(M, 'st_trim', (2.0, 2.0, .7), (s * 9, 0, .35), .04, 2); box(M, 'st_brick', (1.6, 1.6, 6.4), (s * 9, 0, 3.6), .01, uv=1.8); box(M, 'st_trim', (1.9, 1.9, .4), (s * 9, 0, 6.9), .04, 2); [iron(M, P, [(s * 9 + a, b, 7.0), (s * 9 + a, b, z0 + H + 3)], .11, 'st_steel') for a in (-.5, .5) for b in (.4, 1.4)]
    box(M, 'st_navy', (W + 1.6, .9, H + 1.2), (0, .55, zc), .05, 2); box(M, 'st_scr', (W, .06, H), (0, .07, zc), 0); [box(M, 'st_brass', a, b, .02) for a, b in (((W + .5, .16, .16), (0, .04, z0 - .1)), ((W + .5, .16, .16), (0, .04, z0 + H + .1)), ((.16, .16, H + .36), (-W / 2 - .15, .04, zc)), ((.16, .16, H + .36), (W / 2 + .15, .04, zc)))]
    box(M, 'st_navy', (W + 1.6, .8, 2.2), (0, .55, z0 + H + 1.9), .05, 2); P.append(letters('EMPIRE STADIUM', 1.45, M['st_brass'], (0, .1, z0 + H + 1.9), depth=.12, bevel=.012)); [P.append(turned(M, 'st_warm', [(0, 0), (.07, 0), (.06, .07), (0, .08)], (-W / 2 + k * .5, .1, z0 + H + .82), segs=8)) for k in range(41)]
    for k in range(9): iron(M, P, [(-10 + k * 2.5, 1.05, z0 - .3), (-10 + (k + (1 if k < 8 else 0)) * 2.5, 1.05, z0 + H + 2.8)], .05, 'st_steel')
    box(M, 'st_steel', (W + 1, .8, .06), (0, 1.5, z0 - .2), 0); iron(M, P, [(-10.4, 1.9, z0 + .9), (10.4, 1.9, z0 + .9)], .025, 'st_steel'); [iron(M, P, [(-10.4 + k * 2.6, 1.9, z0 - .2), (-10.4 + k * 2.6, 1.9, z0 + .9)], .02, 'st_steel') for k in range(9)]
    for s, t in ((-1, 'BLUE HERON'), (1, 'LAST PRESS')): box(M, 'st_white', (3.6, .3, 3.0), (s * 13.0, .5, zc + 1), .03, 2); box(M, 'st_navy', (3.4, .02, 2.8), (s * 13.0, .33, zc + 1), 0); P.append(letters(t, .48, M['st_white'], (s * 13.0, .31, zc + 1.35), depth=.01, bevel=0)); P.append(letters(('BIRCH BEER', 'BREWING CO.')[s > 0], .34, M['st_brass'], (s * 13.0, .31, zc + .6), depth=.01, bevel=0))
    return done(M, P, 'the big board', dir=(.35, -1, .1), zoom=1.05)


def gate():
    """the front door from the city: three brick portals, the name between their stone caps, lanterns, iron leaves standing open"""
    M, P = new(); H = 7.4; X = (-13.6, -4.6, 4.6, 13.6)
    for x in X:
        box(M, 'st_trim', (2.2, 2.2, .8), (x, 0, .4), .05, 2); box(M, 'st_brick', (1.8, 1.8, H - .8), (x, 0, (H + .8) / 2), .01, uv=1.8); [box(M, 'st_trim', (2.0 + q * .2, 2.0 + q * .2, .2), (x, 0, H + q * .2), .03, 2) for q in range(3)]; box(M, 'st_navy', (.9, .04, 2.4), (x, -.92, 4.2), .01); P.append(letters('E', .7, M['st_brass'], (x, -.95, 4.5), depth=.03, bevel=.004)); box(M, 'st_brass', (.9, .05, .08), (x, -.93, 5.45), .01)
        P.append(turned(M, 'st_warm', [(0, 0), (.26, .05), (.34, .35), (.2, .72), (0, .76)], (x, 0, H + .75), segs=16)); P.append(turned(M, 'ironk', [(.3, 0), (.36, .04), (.12, .12), (0, .12)], (x, 0, H + .65), segs=16)); P.append(turned(M, 'ironk', [(.22, 0), (.06, .2), (0, .42)], (x, 0, H + 1.45), segs=16))
    for a, b in zip(X, X[1:]):
        w = b - a - 1.8; c = (a + b) / 2; n = 16; pts = [(c - w / 2 + w * k / n, 0, 5.2 + 1.5 * math.sin(math.pi * k / n)) for k in range(n + 1)]; [iron(M, P, [(x, y + q, z + e) for x, y, z in pts], .06, 'st_navy') for q in (-.25, .25) for e in (0, .8)]; [iron(M, P, [(x, q, z), (x, q, z + .8)], .025, 'st_navy') for x, _, z in pts for q in (-.25, .25)]
        for s in (-1, 1):                                              # a leaf folded back
            hx = c + s * w / 2; [iron(M, P, [(hx, q, .1), (hx, q, 3.6 + .5 * math.sin(q * 1.1))], .018, 'st_navy') for q in [.95 + .17 * k for k in range(17)]]; [iron(M, P, [(hx, .9, z), (hx, 3.75, z)], .028, 'st_navy') for z in (.25, 1.7, 3.3)]
    P.append(letters('EMPIRE STADIUM', 1.05, M['st_brass'], (0, -.33, 7.25), depth=.12, bevel=.012)); box(M, 'st_navy', (7.4, .1, .12), (0, -.2, 6.6), 0)
    for s, t in ((-1, 'TICKETS'), (1, 'GAME DAY')): P.append(letters(t, .55, M['st_brass'], (s * 9.1, -.33, 6.85), depth=.06, bevel=.006))
    return done(M, P, 'the east gate', dir=(.35, -1, .18), zoom=1.05)


def bell():
    """the bell of the last ironclad built upriver: rung once for every win"""
    M, P = new(); P.append(at(turned(M, 'st_trim', [(0, 0), (2.0, 0), (2.0, .3), (1.6, .3), (1.6, .6), (1.2, .6), (1.2, .95), (0, .95)], segs=8), (0, 0, 0), RZ(22.5)))   # a flat side to the front: its corner stood through the plaque
    for s in (-1, 1): box(M, 'st_brick', (.55, .8, 2.6), (s * 1.05, 0, 2.2), .01, uv=1.8); box(M, 'st_trim', (.7, .95, .18), (s * 1.05, 0, 3.55), .02, 2)
    box(M, 'st_navy', (2.9, .3, .34), (0, 0, 3.8), .03, 2); P.append(turned(M, 'st_bronze', [(0, 1.42), (.16, 1.42), (.22, 1.34), (.36, 1.22), (.42, .9), (.47, .5), (.6, .18), (.72, 0), (.66, 0), (.5, .3), (.38, .9), (0, 1.2)], (0, 0, 2.12), segs=40)); [P.append(turned(M, 'st_bronze', [(r_ - .02, z), (r_ + .02, z + .02), (r_ - .02, z + .04)], (0, 0, 2.12), segs=40)) for r_, z in ((.66, .1), (.49, .46), (.44, .86))]
    P.append(turned(M, 'ironk', [(0, 0), (.11, .03), (.12, .14), (.05, .22), (.03, .9), (0, .9)], (0, 0, 2.0), segs=14)); iron(M, P, [(0, 0, 2.0), (.05, -.1, 1.7), (.1, -.35, 1.35)], .02, 'st_white', True); P.append(letters('IRONCLAD', .17, M['st_brass'], (0, -.61, 2.72), depth=.01, bevel=.001)); box(M, 'st_brass', (1.5, .03, .42), (0, -1.12, .78), .008); P.append(letters('RUNG ONCE FOR EVERY WIN', .085, M['st_black'], (0, -1.14, .78), depth=.004, bevel=0))
    return done(M, P, 'the victory bell', dir=(.3, -1, .3))


def goal():
    M, P = new(); b, w, t = 3.05, 5.64 / 2, 13.8; P.append(pipe(M, 'st_yel', [(0, -1.9, 0), (0, -1.9, 1.7), (0, -1.75, 2.5), (0, -1.2, 2.95), (0, -.5, b), (0, 0, b)], .1, True)); iron(M, P, [(-w, 0, b), (w, 0, b)], .075, 'st_yel'); [iron(M, P, [(s * w, 0, b), (s * w, 0, t)], .05, 'st_yel') for s in (-1, 1)]; P.append(turned(M, 'st_navy', [(0, 0), (.32, 0), (.34, .05), (.34, 1.85), (.3, 1.95), (0, 1.95)], (0, -1.9, 0), segs=24))
    P.append(at(letters('E', .7, M['st_brass'], (0, 0, 0), depth=.01, bevel=0), (0, -1.55, 1.1), RZ(180))); [box(M, 'por', (.02, .3, .07), (s * w, -.2, t - .1), 0) for s in (-1, 1)]; return done(M, P, 'goal posts', dir=(.4, 1, .1))


def bench():
    M, P = new(); r = random.Random(5); box(M, 'st_navy', (9.6, .5, .07), (0, 0, .5), .02, 2); box(M, 'st_navy', (9.6, .07, .34), (0, .27, .92), .02, 2); [box(M, 'st_steel', (.06, .5, .5), (-4.4 + k * 1.76, 0, .25), .01) or box(M, 'st_steel', (.05, .05, .7), (-4.4 + k * 1.76, .27, .75), .01) for k in range(6)]
    for x in (-5.6, 5.6): P.append(turned(M, 'por', [(0, 0), (.24, 0), (.27, .6), (.28, .62), (0, .66)], (x, .1, .72), segs=20)); box(M, 'st_white', (1.1, .6, .72), (x, .1, .36), .02, 2); [P.append(turned(M, 'st_white', [(.03, 0), (.04, .11), (.036, .11), (0, .01)], (x + .32, -.12 + q * .1, .73), segs=10)) for q in range(3)]
    for k in range(4): P.append(at(helmet_mesh(M), (-3.4 + k * 2.1 + r.uniform(-.3, .3), .02, .66), RZ(r.uniform(-60, 60))))
    for x in (-2.2, 1.6): box(M, 'st_white', (.55, .34, .02), (x, -.02, .55), .008, tilt=None) if False else ST.add('st_white', (.5, .3, .05), (0, 0, 0), .02, Matrix.Translation((x, 0, .56)) @ RZ(20))
    ST.add('st_leather', (.28, .16, .16), (0, 0, 0), .07, Matrix.Translation((.4, -.5, .09))); box(M, 'st_navy', (1.5, .7, .5), (3.6, 1.1, .25), .04, 2); box(M, 'st_steel', (.9, .5, 1.5), (-3.8, 1.2, .75), .03, 2); P.append(turned(M, 'ironk', [(.36, 0), (.36, .06), (.05, .08), (.05, .25), (0, .25)], (-3.8, .92, 1.0), RX(90), segs=20))
    return done(M, P, 'a team bench', dir=(.4, -1, .5))


def tower():
    M, P = new(); H = 36.0; w0, w1 = 1.0, .55; q = lambda z: w0 + (w1 - w0) * z / H; [P.append(turned(M, 'st_conc', [(0, 0), (.34, 0), (.34, .6), (0, .6)], (a, b, 0), segs=16)) for a in (-1, 1) for b in (-1, 1)]; [iron(M, P, [(a * w0, b * w0, .5), (a * w1, b * w1, H)], .085, 'st_steel') for a in (-1, 1) for b in (-1, 1)]; n = 12
    for k in range(n):
        z0, z1 = .6 + (H - .8) * k / n, .6 + (H - .8) * (k + 1) / n; a, b = q(z0), q(z1)
        for i in range(4): R = RZ(90 * i); iron(M, P, [tuple(R @ Vector(p)) for p in ((-a, -a, z0), (b, -b, z1), (-b, -b, z1))], .035, 'st_steel')
    box(M, 'st_steel', (7.6, 1.6, .08), (0, .3, H - .2), 0); [iron(M, P, [(-3.8, s, H + e), (3.8, s, H + e)], .025, 'st_steel') for s in (-.5, 1.1) for e in (.5, 1.0)]
    for j in range(5):                                                 # the lamps look at the field: +Y
        z = H + .7 + j * .95; iron(M, P, [(-3.6, .7, z - .1), (3.6, .7, z - .1)], .05, 'st_steel')
        for k in range(8): T = Matrix.Translation((-3.15 + k * .9, 1.0, z)) @ RX(-26); [ST.add(m, s, (0, 0, 0), .03 if m != 'st_lamp' else 0, T @ Matrix.Translation(p)) for m, s, p in (('st_steel', (.74, .36, .74), (0, 0, 0)), ('st_lamp', (.64, .02, .64), (0, .19, 0)))]
    [iron(M, P, [(x, .7, H - .2), (x, .7, H + 4.9)], .06, 'st_steel') for x in (-3.4, 0, 3.4)]; [iron(M, P, [(w0 + .12 - .4 * z / H, s * .2, 2.2), (w0 + .12 - .42, s * .2, H)], .015, 'st_steel') for s in (-1, 1) for z in (0,)]
    return done(M, P, 'a floodlight tower', dir=(.45, 1, .1))


def booth():
    M, P = new(); W, D, H = 3.4, 2.4, 2.9
    for k, (o, rz, l) in enumerate((((0, -D / 2, 0), 0, W), ((0, D / 2, 0), 180, W), ((-W / 2, 0, 0), -90, D - .5), ((W / 2, 0, 0), 90, D - .5))):
        w = Wall(M, P, l, (o, rz), k); ops = [(q, 1.0, 1.1, 2.35) for q in (-.75, .75)] if k == 0 else [(0, .9, .05, 2.2)] if k == 1 else [(0, 1.1, 1.1, 2.35)]; skin(w, 'st_brick', 0, H, ops, .25); w.b('st_trim', (l + .1, .34, .3), (0, .06, .15), .02, 2)
        for u, a, z0, z1 in ops: w.b('winglow' if k != 1 else 'st_navy', (a, .02, z1 - z0), (u, .5 if k != 1 else .12, (z0 + z1) / 2), 0); w.b('clear', (a, .012, z1 - z0), (u, .12, (z0 + z1) / 2), 0); [w.b('st_navy', s, p, .006) for s, p in (((a, .08, .05), (u, .1, z1 - .025)), ((.05, .08, z1 - z0), (u - a / 2 + .025, .1, (z0 + z1) / 2)), ((.05, .08, z1 - z0), (u + a / 2 - .025, .1, (z0 + z1) / 2)))]
        if k == 0: w.b('st_steel', (2.9, .34, .05), (0, -.12, 1.07), .01, 2); w.b('st_navy', (3.0, .1, .5), (0, -.08, 2.68), .02, 2); w.put(letters('TICKETS', .32, M['st_menu'], (0, -.14, 2.68), depth=.02, bevel=.002)); [w.b('st_menu', (.7, .02, .3), (q, .3, 2.05), 0) for q in (-.75, .75)]
    [box(M, 'st_trim', (W + .3 + q * .2, D + .3 + q * .2, .1), (0, 0, H + .05 + q * .1), .02, 2) for q in range(3)]; V = [(-W / 2 - .3, -D / 2 - .3, H + .32), (W / 2 + .3, -D / 2 - .3, H + .32), (W / 2 + .3, D / 2 + .3, H + .32), (-W / 2 - .3, D / 2 + .3, H + .32), (-.5, 0, H + 1.5), (.5, 0, H + 1.5)]; me = bpy.data.meshes.new('rf'); me.from_pydata(V, [], [(0, 1, 5, 4), (1, 2, 5), (2, 3, 4, 5), (3, 0, 4), (3, 2, 1, 0)]); me.update(); o = bpy.data.objects.new('rf', me); bpy.context.collection.objects.link(o); me.materials.append(M['st_cop']); C.uv_box(o, 1.2); P.append(o)
    [P.append(turned(M, 'st_brass', [(0, 0), (.06, .02), (.09, .12), (.03, .22), (0, .4)], (x, 0, H + 1.48), segs=14)) for x in (-.5, .5)]; return done(M, P, 'a ticket booth', dir=(.45, -1, .3))


def tailgate():
    """a family's corner of the lot on game day: a pop-up roof, a smoker going, a table laid, chairs, a cooler, boards to toss bags at"""
    M, P = new(); r = random.Random(3); h = 2.15; q = 1.45
    for a in (-1, 1):
        for b in (-1, 1): iron(M, P, [(a * q, b * q, 0), (a * q, b * q, h)], .022, 'st_white'); box(M, 'st_white', (.14, .14, .02), (a * q, b * q, .01), 0)
    V = [(-q - .05, -q - .05, h), (q + .05, -q - .05, h), (q + .05, q + .05, h), (-q - .05, q + .05, h), (0, 0, h + .85)] + [(a * (q + .06), b * (q + .06), h - .26) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; me = bpy.data.meshes.new('tp'); me.from_pydata(V, [], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4), (5, 6, 1, 0), (6, 7, 2, 1), (7, 8, 3, 2), (8, 5, 0, 3)]); me.update(); o = bpy.data.objects.new('tp', me); bpy.context.collection.objects.link(o); me.materials.append(M['st_navy']); C.uv_box(o, 1.0); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .012; P.append(o); P.append(letters('GO CLADS', .22, M['st_brass'], (0, -q - .085, h - .13), depth=.004, bevel=0))
    box(M, 'st_white', (1.8, .75, .04), (0, .5, .74), .012, 2); [iron(M, P, [(a, .5 + b, 0), (a, .5 + b, .73)], .014, 'st_steel') for a in (-.8, .8) for b in (-.3, .3)]; [P.append(turned(M, m, [(0, 0), (rr, .02), (rr + .03, .09), (rr + .02, .09), (0, .03)], (x, y, .765), segs=18)) for m, rr, x, y in (('st_red', .14, -.6, .5), ('st_white', .16, -.15, .6), ('st_navy', .13, .3, .45))]; [ST.add('st_leather', (.16, .06, .05), (0, 0, 0), .02, Matrix.Translation((.55 + (k % 2) * .18, .35 + (k // 2) * .1, .79)) @ RZ(r.uniform(-15, 15))) for k in range(6)]; [P.append(turned(M, 'st_red', [(.03, 0), (.045, .12), (.04, .12), (0, .01)], (-.75 + k * .12, .25, .765), segs=10)) for k in range(4)]
    P.append(at(turned(M, 'st_black', [(0, -.55), (.26, -.54), (.3, -.48), (.3, .48), (.26, .54), (0, .55)], segs=24), (1.0, -.75, .95), RY(90))); [iron(M, P, [(1.0 + a, -.75 + b, 0), (1.0 + a * .8, -.75 + b * .6, .75)], .02, 'st_black') for a in (-.4, .4) for b in (-.25, .25)]; P.append(turned(M, 'st_black', [(0, 0), (.06, 0), (.06, .5), (.09, .52), (0, .56)], (1.38, -.75, 1.2), segs=14)); box(M, 'st_steel', (.7, .04, .04), (1.0, -1.1, 1.0), .012); box(M, 'st_leather', (.9, .25, .03), (1.0, -1.15, .82), .01)
    box(M, 'st_red', (.75, .42, .4), (-1.0, -.55, .22), .04, 2); box(M, 'st_white', (.77, .44, .09), (-1.0, -.55, .46), .03, 2)
    for x, y, a in ((-.5, -1.35, 160), (.25, -1.5, 200), (-1.5, .9, 80)):  # folding chairs in the team's cloth
        T = Matrix.Translation((x, y, 0)) @ RZ(a); ST.add('st_navy', (.5, .46, .02), (0, 0, 0), .006, T @ Matrix.Translation((0, 0, .42)) @ RX(6)); ST.add('st_navy', (.5, .02, .5), (0, 0, 0), .006, T @ Matrix.Translation((0, .26, .7)) @ RX(-12)); [iron(M, P, [tuple(T @ Vector(p)) for p in ((c * .26, -.22, 0), (c * .26, .24, .44), (c * .26, .32, .98))], .012, 'st_steel') or iron(M, P, [tuple(T @ Vector(p)) for p in ((c * .26, .26, 0), (c * .26, -.24, .44))], .012, 'st_steel') for c in (-1, 1)]
    return done(M, P, 'a tailgate', dir=(.45, -1, .45))


# ---------------------------------------------------------------- what the players wear (put on the light bodies in matchKit.js)
def helmet_mesh(M):
    """a shell with ear holes, a stripe, a cage: front = -Y, the middle of the head at the origin"""
    import bmesh
    me = bpy.data.meshes.new('hm'); b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=28, v_segments=18, radius=1)
    for v in b.verts:
        x, y, z = v.co; v.co = (x * .122, y * (.15 if y > 0 else .138) + .004, z * (.146 if z > 0 else .14) + .012)
    bmesh.ops.delete(b, geom=[f for f in b.faces if (lambda c: c.z < -.085 or c.y < -.062 and c.z < .058)(f.calc_center_median())], context='FACES'); b.to_mesh(me); b.free(); o = bpy.data.objects.new('hm', me); bpy.context.collection.objects.link(o); me.materials.append(M['fb_shell']); me.materials.append(M['fb_stripe'])
    for f in me.polygons: f.use_smooth = True; f.material_index = 1 if abs(f.center.x) < .018 and f.center.z > .03 else 0
    s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .012; Q = [o]; w = .008
    for z, y, x in ((-.005, -.165, .085), (-.045, -.172, .088), (-.085, -.162, .08)): Q.append(C.tube('cg', [(-.118, -.055, z + .02), (-x, y + .03, z), (0, y, z), (x, y + .03, z), (.118, -.055, z + .02)], radius=w * .6, mat=M['fb_cage'], res=5, bevel_res=1, smooth_path=True))
    for x in (-.04, .04): Q.append(C.tube('cg', [(x, -.163, 0), (x, -.172, -.045), (x, -.158, -.085)], radius=w * .55, mat=M['fb_cage'], res=3, bevel_res=1, smooth_path=True))
    bpy.context.view_layer.update(); return bake_(Q)


def bake_(Q):
    from civic import bake
    return C.join(bake(Q), 'j') if hasattr(C, 'join') else bake(Q)[0]


F.Lazy.MAKE.update({'fb_shell': lambda: flat('fb_shell', (.018, .034, .095), .22), 'fb_stripe': lambda: flat('fb_stripe', (.62, .36, .10), .3), 'fb_cage': lambda: flat('fb_cage', (.62, .62, .60), .4), 'fb_ball': lambda: C.pbr('fb_ball', asset='Metal032', tint=(.23, .085, .035), mix=.95, rough=.6, metal=0, normal=.8)})


def helmet(): M, P = new(); P.append(helmet_mesh(M)); return done(M, P, 'a helmet', dir=(.6, -1, .2))


def pads():
    """shoulder pads under the shirt: origin between the shoulders, front = -Y"""
    M, P = new(); import bmesh
    for s in (-1, 1):
        me = bpy.data.meshes.new('pd'); b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=18, v_segments=12, radius=1); [setattr(v, 'co', Vector((v.co.x * .125 + s * .175, v.co.y * .145, v.co.z * .085 - abs(v.co.x * .125 + s * .175 - s * .1) * .28))) for v in b.verts]; bmesh.ops.delete(b, geom=[f for f in b.faces if f.calc_center_median().z < -.075], context='FACES'); b.to_mesh(me); b.free(); o = bpy.data.objects.new('pd', me); bpy.context.collection.objects.link(o); me.materials.append(M['fb_shell']); [setattr(f, 'use_smooth', True) for f in me.polygons]; P.append(o)
    return done(M, P, 'shoulder pads', dir=(.6, -1, .4))


def ball():
    M, P = new(); a = .14; r = .085; n = 14; P.append(at(turned(M, 'fb_ball', [(max(0, r * (1 - (abs(t) ** 2.1))) if abs(t) < 1 else 0, a * t) for t in [-1 + 2 * k / n for k in range(n + 1)]], segs=24), (0, 0, 0), RY(90))); [ST.add('st_white', (.008, .036, .006), (0, 0, 0), .002, Matrix.Translation((-.035 + k * .01, 0, .084))) for k in range(8)]; box(M, 'st_white', (.09, .007, .006), (0, 0, .083), .002)
    for s in (-1, 1): P.append(at(turned(M, 'st_white', [(.0615, -.006), (.063, 0), (.0605, .006)], segs=24), (s * .078, 0, 0), RY(90)))
    return done(M, P, 'a football', dir=(.5, -1, .5))


BUILD = dict(st_south=bay('', True, seed=1), st_south_gate=bay('gate', True, seed=2), st_south_box=bay('shop', True, True, seed=3), st_north=bay('shop', seed=4), st_north_gate=bay('gate', seed=5), st_wedge=wedge('', 1), st_wedge_shop=wedge('shop', 2), st_wedge_gate=wedge('gate', 3), st_end_s=end('s'), st_end_n=end('n'), st_end_w=end('w'),
    st_board=board, st_gate=gate, st_bell=bell, st_goal=goal, st_bench=bench, st_tower=tower, st_booth=booth, st_tailgate=tailgate, fb_helmet=helmet, fb_pads=pads, fb_ball=ball)
if __name__ == '__main__':
    C.run(BUILD)
