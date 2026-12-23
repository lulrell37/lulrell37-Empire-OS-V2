"""Inside Castle Doom (src/castleIn.js furnishes it): the throne, columns, fires and iron lights, the war table with Latveria on it, the forge and the
armoury, the banquet, the library, Doom's bed, his time platform. Fronts face -Y; metres; origin on the floor in the middle (hanging pieces: their lowest point).
    .tools/blender.sh -b -t 3 --python tools/interiors/castle_in.py -- cx_throne cx_warmap ...
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'city'))
import castle as K
from castle import F, C, at, box, turned, pipe, RX, RY, RZ, TAU, Vector, Matrix, mesh, archivolt, arch_h, rise, pinnacle, finial, crocket, flat, glow, surf, shield, hanging, corbel, lancet, move
ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
C.OUT_DIR = os.path.join(ROOT, 'assets', 'models', 'interior'); C.CATALOG = os.path.join(C.OUT_DIR, 'catalog.json'); C.PREVIEW_DIR = os.path.join(ROOT, 'scratch', 'office-look3', 'out', 'fixtures')
C.MAX_BYTES = 4 * 1024 * 1024
F.Lazy.MAKE.update({
    'stone': lambda: surf('cx_stone', 'castle', rough=.85, tint=(.46, .45, .42), mix=.45), 'carved': lambda: C.pbr('cx_carved', asset='Travertine009', tint=(.44, .43, .40), mix=.8, rough=.7, normal=.6),
    'marb': lambda: C.pbr('cx_marble', asset='Marble012', tint=(.035, .045, .04), mix=.8, rough=.18, normal=.2), 'dko': lambda: C.pbr('cx_oak', asset='Wood051', tint=(.105, .052, .026), mix=.8, rough=.36, normal=.6, size=1024),
    'ston': lambda: C.pbr('cx_step', asset='Travertine009', tint=(.33, .33, .31), mix=.75, rough=.45, normal=.5), 'wax': lambda: flat('cx_wax', (.86, .80, .66), .5), 'steel': lambda: C.pbr('cx_steel', asset='Metal049A', tint=(.62, .64, .66), rough=.24, metal=1., normal=.25, size=512),
    'dst': lambda: C.pbr('cx_ironsteel', asset='Metal032', tint=(.13, .135, .14), rough=.38, metal=.85, normal=.5, size=512), 'bras': lambda: C.pbr('cx_brass', asset='Metal049A', tint=(.76, .54, .22), rough=.26, metal=1., normal=.2, size=512),
    'lea': lambda: C.pbr('cx_leather', asset='Leather026', tint=(.12, .058, .03), mix=.9, rough=.5, normal=.7, size=512), 'velv': lambda: C.pbr('cx_velvet', asset='Fabric048', tint=(.03, .15, .075), mix=.95, rough=.9, normal=.7, size=512),
    'lin': lambda: C.pbr('cx_linen', asset='Fabric026', tint=(.80, .77, .69), mix=.9, rough=.9, normal=.4, size=512), 'wine': lambda: flat('cx_wine', (.16, .008, .016), .1), 'bread': lambda: flat('cx_bread', (.52, .28, .10), .8), 'meat': lambda: flat('cx_roast', (.30, .11, .035), .42),
    'app': lambda: flat('cx_apple', (.46, .03, .02), .3), 'grap': lambda: flat('cx_grape', (.12, .02, .12), .3), 'leafg': lambda: flat('cx_leaf', (.08, .20, .05), .6), 'land': lambda: flat('cx_land', (.17, .24, .09), .9), 'rockm': lambda: flat('cx_mount', (.30, .29, .27), .9), 'snow': lambda: flat('cx_snow', (.85, .87, .90), .7),
    'riv': lambda: flat('cx_river', (.08, .22, .30), .15), 'bk1': lambda: flat('cx_book1', (.20, .035, .03), .55), 'bk2': lambda: flat('cx_book2', (.03, .12, .07), .55), 'bk3': lambda: flat('cx_book3', (.13, .075, .035), .55), 'bk4': lambda: flat('cx_book4', (.05, .06, .13), .55), 'page': lambda: flat('cx_page', (.74, .67, .52), .85),
    'pane2': lambda: glow('cx_glow', (.30, 1., .62), (.12, 1., .48), 2.4), 'scr': lambda: glow('cx_screen', (.06, .30, .18), (.05, .55, .28), 1.1), 'redc': lambda: flat('cx_redcross', (.52, .025, .02), .6), 'tab': lambda: C.pbr('cx_tabard', asset='Fabric026', tint=(.85, .83, .77), mix=.9, rough=.9, normal=.5, size=512),
    'heat': lambda: glow('cx_heat', (.10, .05, .03), (1., .28, .05), 1.0), 'ivor': lambda: flat('cx_ivory', (.80, .74, .60), .28), 'ebon': lambda: flat('cx_ebony', (.012, .032, .022), .22),
    'inkb': lambda: flat('cx_black', (.016, .017, .018), .6), 'parch': lambda: flat('cx_parchment', (.66, .55, .36), .85)})
Lz = F.Lazy
R = random.Random(8)
E = lambda P, d, **k: (P, d, {}, None, k) if k else (P, d, {})


def spirelet(M, loc, h, w, m='dko'):
    """a small carved pinnacle: a square shaft, a moulded cap, a steep four-sided spire with crockets and a gilt tip"""
    x, y, z = loc; b = h * .3; r = w * .5
    P = [box(M, m, (w, w, b), (x, y, z + b / 2), w * .08, 2), box(M, m, (w * 1.3, w * 1.3, w * .22), (x, y, z + b), w * .07, 2)]
    P.append(C.loft('sp', [[(x + a * r * g, y + c * r * g, z + b + zz) for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for zz, g in ((0, 1.0), (h * .62, .16))], M[m], cap_end=True, smooth=False))
    P += [crocket(M, (x + a * r * (1 - .84 * t), y + c * r * (1 - .84 * t), z + b + h * .62 * t), w * .13, m) for a, c in ((-1, -1), (1, -1), (1, 1), (-1, 1)) for t in (.2, .45, .7)]
    return P + [finial(M, (x, y, z + b + h * .58), h * .2, 'gild')]


def arms(M, s, loc):
    """his shield as a small carved badge, its depth scaled with it; loc = the surface it sits on"""
    P = [at(o, (0, .16, 0), None) for o in shield(M, 0, 1.0)]
    for o in P: o.data.transform(Matrix.Diagonal((s, s, s, 1)))
    return move(P, loc)


def flames(M, x, y, z, s=1.0, n=7, seed=1):
    q, P = random.Random(seed), []
    for k in range(n):
        a, r, h = q.random() * TAU, q.random() * .16 * s, (.35 + q.random() * .5) * s; w = (.05 + q.random() * .05) * s; cx, cy, t = x + r * math.cos(a), y + r * math.sin(a), q.random() * TAU
        P.append(C.loft('fl', [[(cx + .06 * s * math.sin(t + j * 1.1) * (j / 7) + w * g * math.cos(b), cy + .06 * s * math.cos(t + j * .9) * (j / 7) + w * g * math.sin(b), z + h * j / 7) for b in [TAU * i / 9 for i in range(9)]] for j, g in enumerate((.5, 1, 1.12, .98, .75, .5, .25, .02))], M['fire'], cap_start=True))
    return P


def coals(M, x, y, z, r, n=40, seed=3):
    q, P = random.Random(seed), []
    for k in range(n):
        a, d = q.random() * TAU, r * math.sqrt(q.random()); s = .03 + q.random() * .035
        P.append(at(C.lathe('co', [(0, -s * .8), (s * .8, -s * .5), (s, .1 * s), (s * .6, s * .7), (0, s * .8)], segs=6, mat=M['coal' if k % 3 else 'soot'], smooth=False), (x + d * math.cos(a), y + d * math.sin(a), z + q.random() * .05), RX(q.random() * 90) @ RY(q.random() * 90)))
    return P


def candle(M, x, y, z, h=.2, r=.018):
    return [turned(M, 'wax', [(0, 0), (r, 0), (r, h * .92), (r * .8, h), (0, h * .97)], (x, y, z), None, 12), C.loft('fl', [[(x + w * math.cos(b), y + w * math.sin(b), z + h + zz) for b in [TAU * i / 8 for i in range(8)]] for zz, w in ((0, .003), (.014, .0085), (.03, .006), (.055, .0006))], M['fire'], cap_start=True)]


def lion(M, m, x, y, z, s=1.0, yaw=0):
    """a couched lion's head and mane, for arm ends"""
    P = [C.softbox('h', (.13 * s, .17 * s, .13 * s), radius=.05 * s, step=.02 * s, mat=M[m], loc=(0, -.03 * s, 0)), C.softbox('mz', (.08 * s, .08 * s, .07 * s), radius=.028 * s, step=.015 * s, mat=M[m], loc=(0, -.13 * s, -.022 * s))]
    for k in range(13):
        a = TAU * k / 13; P.append(C.tube('mn', [(.05 * s * math.cos(a), 0, .05 * s * math.sin(a)), (.105 * s * math.cos(a), .03 * s, .105 * s * math.sin(a)), (.12 * s * math.cos(a + .3), .09 * s, .12 * s * math.sin(a + .3))], radius=.024 * s, mat=M[m], res=3, bevel_res=2))
    for q in (-1, 1): P.append(turned(M, m, [(0, 0), (.022 * s, 0), (.016 * s, .03 * s), (0, .038 * s)], (q * .055 * s, .02 * s, .06 * s), None, 10)); P.append(turned(M, 'pane2', [(0, 0), (.011 * s, 0), (0, .006 * s)], (q * .032 * s, -.118 * s, .024 * s), RX(90), 10))
    return [at(o, (x, y, z), RZ(yaw)) for o in P]


# ------------------------------------------------------------------------------------------ the throne room
def cx_throne():
    M, P = Lz(), []
    for k, (w, d) in enumerate(((7.4, 5.2), (6.4, 4.5), (5.4, 3.8))): P += [box(M, 'marb', (w, d, .19), (0, (5.2 - d) / 2, .095 + .19 * k), .02, 2), box(M, 'gild', (w - .1, .02, .025), (0, (5.2 - d) / 2 - d / 2 - .004, .15 + .19 * k), .003, 1)]
    z = .57; P.append(box(M, 'velv', (1.7, 3.0, .018), (0, -.35, z + .009), .004, 1))
    Y = 1.05
    P += [box(M, 'inkb', (1.62, 1.25, .2), (0, Y, z + .1), .03, 3), box(M, 'dst', (1.36, 1.05, .30), (0, Y + .05, z + .32), .03, 3), box(M, 'gild', (1.40, 1.09, .03), (0, Y + .05, z + .455), .008, 2)]
    P += [C.softbox('seat', (1.02, .92, .16), radius=.06, step=.05, mat=M['velv'], loc=(0, Y - .02, z + .54), deform=C.cushion_deform(top=.02)), box(M, 'velv', (.94, .07, 1.9), (0, Y + .46, z + 1.5), .03, 3)]
    for i in range(3):
        for j in range(6): P.append(turned(M, 'gild', [(0, 0), (.017, 0), (.014, .009), (0, .013)], (-.3 + .3 * i, Y + .423, z + .80 + .29 * j), RX(90), 12))
    for s in (-1, 1):                                                   # arms on carved uprights, a lion at each end
        P += [box(M, 'dst', (.2, 1.02, .13), (s * .66, Y + .02, z + .93), .035, 3), box(M, 'velv', (.15, .7, .04), (s * .66, Y + .08, z + 1.0), .015, 2), box(M, 'dst', (.17, .15, .5), (s * .66, Y - .42, z + .66), .03, 2), box(M, 'dst', (.17, .15, .5), (s * .66, Y + .42, z + .66), .03, 2)]
        P += [archivolt(M, 'gild', 0, .52, z + .72, 'gothic', 0, .035, .04, n=8, jamb=z + .5)] and [at(archivolt(M, 'gild', 0, .52, .72, 'gothic', 0, .035, .04, n=8, jamb=.5), (s * .75, Y, z), RZ(s * 90))]
        P += lion(M, 'gild', s * .66, Y - .50, z + .97, 1.2)
        P += [box(M, 'dst', (.17, .19, 2.5), (s * .62, Y + .52, z + 1.75), .03, 2)] + move(spirelet(M, (0, 0, 0), .95, .2, 'dst'), (s * .62, Y + .52, z + 3.0))
        P += [box(M, 'dst', (.12, .14, 1.7), (s * .86, Y + .56, z + 1.2), .025, 2)] + move(spirelet(M, (0, 0, 0), .6, .15, 'dst'), (s * .86, Y + .56, z + 2.05))
        P += [turned(M, 'gild', [(0, 0), (.05, .01), (.05, .03), (.02, .06), (.045, .12), (.045, .6), (.02, .66), (.05, .7), (0, .74)], (s * .5, Y + .405, z + 1.0 + .8 * j), None, 14) for j in range(2)]
    P += [archivolt(M, 'dst', 0, 1.06, z + 2.45, 'gothic', Y + .44, .14, .16, n=16, jamb=z + 2.0), archivolt(M, 'gild', 0, 1.0, z + 2.45, 'gothic', Y + .36, .03, .05, n=16, jamb=z + .75)]
    P += [mesh(M, 'inkb', [[(-.55, Y + .46, z + 2.35), (.55, Y + .46, z + 2.35)] + [((1 - 2 * k / 12) * .55, Y + .46, z + 2.45 + arch_h(1 - 2 * k / 12, 1.06, 'gothic')) for k in range(13)]], 1)] + move(shield(M, 0, .30), (0, Y + .43, z + 2.74))
    for s in (-1, 1): P += [crocket(M, (s * (.6 - .5 * t), Y + .5, z + 2.75 + .85 * t), .085, 'gild') for t in (.1, .35, .6, .85)]
    P.append(finial(M, (0, Y + .5, z + 3.55), .7, 'gild'))
    P += [box(M, 'inkb', (1.0, .42, .15), (0, Y - .95, z + .1), .03, 3), C.softbox('fs', (.96, .38, .1), radius=.04, step=.04, mat=M['velv'], loc=(0, Y - .95, z + .22))]
    return E(P, "Doom's throne on its dais", dir=(-.45, -1, .28), zoom=.9)


def cx_column():
    M, P = Lz(), []
    P += [box(M, 'marb', (1.3, 1.3, .34), (0, 0, .17), .03, 2), turned(M, 'carved', [(.6, .34), (.62, .42), (.56, .5), (.5, .54), (.54, .62), (.47, .7), (.42, .76)], (0, 0, 0), None, 40)]
    for k in range(8):                                                  # a bundled pier: a core and eight shafts
        a = TAU * k / 8; P.append(turned(M, 'stone', [(.115, .74), (.115, 5.75)], (.37 * math.cos(a), .37 * math.sin(a), 0), None, 16)); P.append(turned(M, 'gild', [(.118, 3.2), (.14, 3.22), (.14, 3.3), (.118, 3.32)], (.37 * math.cos(a), .37 * math.sin(a), 0), None, 16))
    P += [turned(M, 'stone', [(.36, .7), (.36, 5.75)], (0, 0, 0), None, 24), turned(M, 'carved', [(.49, 5.7), (.52, 5.76), (.49, 5.84), (.50, 5.95), (.58, 6.3), (.78, 6.62), (.8, 6.7)], (0, 0, 0), None, 40), box(M, 'carved', (1.62, 1.62, .22), (0, 0, 6.8), .04, 2)]
    for ring, (n, r, z, s) in enumerate(((12, .52, 5.98, .2), (12, .62, 6.28, .25))):
        for k in range(n):
            a = TAU * (k + .5 * ring) / n; P.append(C.tube('lf', [(r * math.cos(a), r * math.sin(a), z), ((r + .07) * math.cos(a), (r + .07) * math.sin(a), z + s * .7), ((r + .19) * math.cos(a), (r + .19) * math.sin(a), z + s), ((r + .2) * math.cos(a), (r + .2) * math.sin(a), z + s * .72)], radius=.045, mat=M['carved'], res=4, bevel_res=2, taper=None))
    return E(P, 'a bundled stone pier with a leafed capital', dir=(-.5, -1, .12), zoom=.95)


def cx_brazier():
    M, P = Lz(), []
    for k in range(3):
        a = TAU * k / 3 + .5; c, s = math.cos(a), math.sin(a); P.append(C.tube('lg', [(.36 * c, .36 * s, .02), (.28 * c, .28 * s, .3), (.12 * c, .12 * s, .62), (.24 * c, .24 * s, .95), (.40 * c, .40 * s, 1.12)], radius=.026, mat=M['iron'], res=8, bevel_res=3)); P.append(turned(M, 'iron', [(0, 0), (.06, 0), (.055, .03), (0, .05)], (.37 * c, .37 * s, 0), None, 14))
        P.append(C.tube('sc', [(.20 * c, .20 * s, .48), (.30 * c, .30 * s, .55), (.31 * c, .31 * s, .67), (.22 * c, .22 * s, .68)], radius=.013, mat=M['iron'], res=6, bevel_res=2))
    P += [turned(M, 'iron', [(.12, .60), (.15, .60), (.15, .64), (.12, .64)], (0, 0, 0), None, 24), turned(M, 'iron', [(0, .93), (.18, .95), (.36, 1.04), (.45, 1.17), (.49, 1.18), (.49, 1.21), (.43, 1.21), (.34, 1.09), (0, 1.0)], (0, 0, 0), None, 36)]
    for k in range(12): a = TAU * k / 12; P.append(at(turned(M, 'iron', [(.02, 0), (.028, .03), (0, .15)], (0, 0, 0), None, 8), (.465 * math.cos(a), .465 * math.sin(a), 1.2)))
    return E(P + coals(M, 0, 0, 1.12, .36, 60) + flames(M, 0, 0, 1.14, 1.0, 11), 'a standing brazier, burning')


def cx_chand():
    """two iron rings of candles on chains, 2.6 m across; hangs from z 3.4"""
    M, P = Lz(), []
    for r, z, n in ((1.25, .35, 16), (.72, 1.0, 8)):
        P += [at(C.lathe('rg', [(r - .02, -.055), (r + .02, -.055), (r + .02, .055), (r - .02, .055), (r - .02, -.055)], segs=64, mat=M['iron'], cap=False), (0, 0, z))]
        for k in range(n):
            a = TAU * k / n; c, s = math.cos(a), math.sin(a); P += [turned(M, 'iron', [(0, .05), (.055, .06), (.065, .085), (.03, .085), (.03, .12), (0, .12)], (r * c, r * s, z), None, 16), at(turned(M, 'iron', [(.018, 0), (.022, -.03), (0, -.16)], (0, 0, 0), None, 8), (r * c, r * s, z - .05))] + candle(M, r * c, r * s, z + .1, .17 + .03 * (k * 7 % 3))
        for k in range(4):
            a = TAU * k / 4 + .39; P.append(pipe(M, 'iron', [(r * math.cos(a), r * math.sin(a), z), (.05 * math.cos(a), .05 * math.sin(a), 2.35)], .012))
    P += [pipe(M, 'iron', [(-1.23, 0, .35), (1.23, 0, .35)], .018), pipe(M, 'iron', [(0, -1.23, .35), (0, 1.23, .35)], .018), turned(M, 'iron', [(0, 2.2), (.09, 2.3), (.05, 2.42), (0, 2.5)], (0, 0, 0), None, 16), turned(M, 'gild', [(0, .1), (.1, .25), (.06, .4), (0, .5)], (0, 0, 0), None, 20)]
    for k in range(11): P.append(at(C.lathe('ln', [(.026, -.007), (.04, 0), (.026, .007)], segs=14, mat=M['iron'], cap=False), (0, 0, 2.52 + .08 * k), RZ(90 * (k % 2)) @ RX(90)))
    return E(P, 'an iron chandelier of candles', dir=(-.4, -1, -.2))


def cx_banner(): M = Lz(); return E(hanging(M, 1.7, 0, 5.2, 0, 4), "Doom's banner, 5 m")


def cx_fire():
    """a great stone fireplace 3.6 m wide, its hood running up the wall; back on +Y .55"""
    M, P = Lz(), []
    P += [box(M, 'marb', (4.0, 1.7, .1), (0, -.25, .05), .02, 2), mesh(M, 'soot', [[(-1.4, .5, .1), (1.4, .5, .1), (1.4, .5, 2.1), (-1.4, .5, 2.1)], [(-1.4, .5, .1), (-1.4, .5, 2.1), (-1.4, -.4, 2.1), (-1.4, -.4, .1)], [(1.4, -.4, .1), (1.4, -.4, 2.1), (1.4, .5, 2.1), (1.4, .5, .1)]], 1)]
    for s in (-1, 1):
        P += [box(M, 'stone', (.42, 1.0, 1.75), (s * 1.6, .05, .97), .03, 2, uv=2.0), turned(M, 'carved', [(0, .1), (.17, .1), (.17, .2), (.1, .28), (.1, 1.5), (.17, 1.62), (.19, 1.8), (0, 1.8)], (s * 1.6, -.56, 0), None, 20), box(M, 'carved', (.5, 1.25, .16), (s * 1.6, -.1, 1.88), .04, 2)] + lion(M, 'carved', s * 1.6, -.72, 2.12, 1.5)
        P += [pipe(M, 'iron', [(s * .75, -.55, .1), (s * .75, -.52, .62)], .022), pipe(M, 'iron', [(s * .75, -.5, .24), (s * .75, .35, .24)], .02), turned(M, 'bras', [(0, 0), (.05, .03), (.05, .07), (0, .11)], (s * .75, -.52, .62), None, 16)]
    P += [box(M, 'carved', (3.9, 1.35, .3), (0, -.12, 2.1), .05, 3), box(M, 'carved', (4.1, 1.5, .1), (0, -.15, 2.3), .03, 2)]
    P.append(C.loft('hd', [[(-w, -d, z), (w, -d, z), (w, .55, z), (-w, .55, z)] for z, w, d in ((2.35, 1.9, .75), (2.6, 1.8, .68), (4.6, .95, .15), (6.4, .8, .05))], M['stone'], cap_end=True, smooth=False, uv=.5)); P += [at(o, (0, -.52, 3.35), RX(-16)) for o in shield(M, 0, .55)]
    q = random.Random(3)
    for k, (x, y, z, r) in enumerate(((-.3, 0, .32, .1), (.25, .1, .33, .11), (0, -.15, .33, .09), (.02, .02, .52, .1))): P.append(at(turned(M, 'bark' if 'bark' in M.MAKE else 'dko', [(0, -.7), (r * .93, -.7), (r, -.66), (r, .66), (r * .93, .7), (0, .7)], (0, 0, 0), RY(90), 14), (x * .3, y, z), RZ(q.uniform(-14, 14))))
    return E(P + coals(M, 0, 0, .16, .55, 80) + flames(M, -.3, 0, .35, 1.2, 9, 2) + flames(M, .32, .03, .35, 1.35, 9, 5), 'the great fireplace', dir=(-.4, -1, .16))


# ------------------------------------------------------------------------------------------ the war room, the armoury
def cx_warmap():
    """a heavy round-cornered table 3.4 x 2.2 with Latveria modelled on it: the valley, its river, the ranges, the town and the castle, banners stuck in it"""
    M, P = Lz(), []; W, D = 3.4, 2.2; q = random.Random(11)
    P += [box(M, 'dko', (W, D, .1), (0, 0, .87), .025, 3), box(M, 'dko', (W - .3, D - .3, .14), (0, 0, .76), .01, 1), box(M, 'gild', (W + .01, D + .01, .012), (0, 0, .885), .003, 1)]
    for x in (-1.25, 1.25):
        for y in (-.75, .75): P.append(turned(M, 'dko', [(0, 0), (.13, 0), (.13, .1), (.07, .16), (.12, .34), (.13, .44), (.07, .58), (.1, .66), (.1, .72), (0, .72)], (x, y, 0), None, 28))
    P += [box(M, 'dko', (2.5, .12, .1), (0, s * .75, .13), .02, 2) for s in (-1, 1)] + [box(M, 'dko', (.12, 1.5, .1), (s * 1.25, 0, .13), .02, 2) for s in (-1, 1)]
    nx, ny, X, Y = 96, 62, 1.52, .92
    pk = [(-1.3, .6, .30, .3), (-.8, .75, .36, .28), (-.2, .82, .42, .3), (.45, .8, .34, .26), (1.05, .66, .38, .3), (1.4, .1, .26, .25), (-1.42, -.1, .24, .26), (1.3, -.6, .16, .3), (-1.25, -.7, .14, .28)]; riv = lambda x: -.32 + .16 * math.sin(x * 2.3) + .05 * math.sin(x * 6)
    def H(x, y):
        h = .02 + sum(a * max(0, 1 - math.hypot(x - u, y - v) / r) ** 1.25 for u, v, a, r in pk) + .012 * math.sin(x * 9 + 2) * math.cos(y * 11); h += .02 * math.sin(x * 31) * math.sin(y * 27) * min(1, h * 5); d = abs(y - riv(x)); c = max(0, 1 - math.hypot(x, y - .22) / .24); h = h * (1 - min(1, c * 2)) + .10 * min(1, c * 2)
        return .92 + (h if d > .07 else h * d / .07 * .6)
    V = [(-X + 2 * X * i / nx, -Y + 2 * Y * j / ny) for j in range(ny + 1) for i in range(nx + 1)]; V = [(x, y, H(x, y)) for x, y in V]; f = lambda i, j: j * (nx + 1) + i
    sets = {'land': [], 'rockm': [], 'snow': []}
    for j in range(ny):
        for i in range(nx):
            fc = (f(i, j), f(i + 1, j), f(i + 1, j + 1), f(i, j + 1)); z = sum(V[k][2] for k in fc) / 4 - .92; sl = max(V[k][2] for k in fc) - min(V[k][2] for k in fc); sets['snow' if z > .25 else 'rockm' if z > .13 or sl > .035 else 'land'].append(fc)
    for m, fs in sets.items():
        use = sorted({k for t in fs for k in t}); ix = {k: n for n, k in enumerate(use)}; P.append(C.mesh_obj('ld', [V[k] for k in use], [tuple(ix[k] for k in t) for t in fs], M[m], smooth=True))
    P += [C.loft('rv', [[(-X + 2 * X * k / 60, riv(-X + 2 * X * k / 60) + s * .045, .9265) for s in (-1, 1)] for k in range(61)], M['riv'], closed=False)]
    for s in (-1, 1): P += [box(M, 'dko', (2 * X + .1, .05, .07), (0, s * (Y + .025), .95), .01, 2), box(M, 'dko', (.05, 2 * Y, .07), (s * (X + .025), 0, .95), .01, 2)]
    for k in range(150):                                                # woods, a town, the castle in little
        x, y = q.uniform(-1.4, 1.4), q.uniform(-.85, .6)
        if H(x, y) > 1.06 or abs(y - riv(x)) < .1 or math.hypot(x, y - .1) < .36: continue
        P.append(turned(M, 'leafg', [(.018, 0), (.012, .02), (0, .05 + q.random() * .02)], (x, y, H(x, y) - .003), None, 6))
    for k in range(26):
        x, y = q.uniform(-.24, .24), q.uniform(-.17, .02); r = .012; h = .022; P.append(at(C.loft('hs', [[(-r, -.016, 0), (r, -.016, 0), (r, .016, 0), (-r, .016, 0)], [(-r, -.016, h), (r, -.016, h), (r, .016, h), (-r, .016, h)], [(-.001, -.016, h + .014), (.001, -.016, h + .014), (.001, .016, h + .014), (-.001, .016, h + .014)]], M['parch' if k % 3 else 'bk1'], cap_end=True, smooth=False), (x, y, H(x, y)), RZ(q.choice((0, 90, 12)))))
    zc = 1.018; P += [box(M, 'steel', (.17, .10, .045), (0, .23, zc + .02), .003, 1), box(M, 'steel', (.07, .06, .1), (0, .24, zc + .05), .003, 1)]
    for x, y, h in ((-.1, .17, .07), (.1, .17, .07), (-.1, .29, .07), (.1, .29, .07), (0, .29, .15)): P += [turned(M, 'steel', [(.016, 0), (.016, h), (0, h)], (x, y, zc), None, 12), turned(M, 'verdigris', [(.02, h), (0, h + .055)], (x, y, zc), None, 12)]
    for k, (x, y) in enumerate(((-.9, .1), (.75, -.1), (.35, -.62), (-.5, -.6), (1.1, .3), (-.2, .5))): z = H(x, y); m = 'velv' if k % 2 else 'redc'; P += [pipe(M, 'bras', [(x, y, z), (x, y, z + .17)], .0035), mesh(M, m, [[(x, y, z + .165), (x + .075, y + .012, z + .14), (x, y, z + .11)], [(x, y, z + .11), (x + .075, y + .012, z + .14), (x, y, z + .165)]], 1), turned(M, 'bras', [(0, 0), (.014, 0), (.014, .004), (0, .006)], (x, y, z), None, 12)]
    P += [box(M, 'parch', (.3, .2, .002), (-1.35, -1.0, .922), 0, 1)] if False else []
    return E(P, 'the war table: Latveria in relief', dir=(-.4, -1, .75), zoom=.95)


def cx_forge():
    """a stone hearth 2.6 x 1.5 under an iron hood, a bed of coals, great leather bellows, tongs on its rail"""
    M, P = Lz(), []
    P += [box(M, 'stone', (2.6, 1.5, .82), (0, 0, .41), .04, 2, uv=2.0), box(M, 'carved', (2.72, 1.62, .1), (0, 0, .86), .03, 2), box(M, 'soot', (1.5, 1.0, .05), (-.25, .05, .9), .02, 1)]
    for x, y, w, d in ((-.25, -.5, 1.7, .12), (-.25, .6, 1.7, .12), (-1.05, .05, .12, 1.0), (.55, .05, .12, 1.0)): P.append(box(M, 'stone', (w, d, .16), (x, y, .97), .02, 1, uv=2.0))
    P += coals(M, -.25, .05, .93, .46, 130) + flames(M, -.25, .1, .97, .7, 9)
    P += [C.loft('hood', [[(-w + ox, -d + .05, z), (w + ox, -d + .05, z), (w + ox, d + .05, z), (-w + ox, d + .05, z)] for z, w, d, ox in ((1.75, 1.15, .72, -.25), (1.9, 1.15, .72, -.25), (2.9, .42, .36, -.25), (5.2, .36, .32, -.25))], M['dst'], cap_end=True, smooth=False, uv=.5)] + [box(M, 'iron', (2.36, .05, .1), (-.25, -.69, 1.82), .01, 1)]
    P += [turned(M, 'iron', [(0, 0), (.022, 0), (.018, .014), (0, .02)], (-1.35 + .22 * k, -.715, 1.82), RX(90), 10) for k in range(11)] + [box(M, 'iron', (.09, .09, .95), (x, y, 1.35), .01, 1) for x in (-1.3, .8) for y in (-.6, .68)]
    P.append(C.loft('bel', [[(1.05 + (.02 if k % 2 else .0) + .0, .05 + w * math.cos(a) * (1 if k % 2 else .88), 1.02 + .36 * k / 8 + 0 * a) if False else (1.45 + .62 * math.cos(a) * (1 if k % 2 else .86), .1 + .42 * math.sin(a) * (1 if k % 2 else .86), .98 + .052 * k) for a in [TAU * j / 28 for j in range(28)]] for w in (1,) for k in range(9)], M['lea'], cap_start=True, cap_end=True))
    for z in (.95, 1.43): P.append(C.loft('bd', [[(1.45 + .66 * math.cos(a), .1 + .46 * math.sin(a), z + t) for a in [TAU * j / 28 for j in range(28)]] for t in (0, .045)], M['dko'], cap_start=True, cap_end=True))
    P += [C.tube('noz', [(.85, .1, 1.0), (.62, .08, .98), (.42, .06, .96)], radius=.05, mat=M['iron'], res=4, bevel_res=3), pipe(M, 'dko', [(1.9, .1, 1.5), (2.2, -.1, 1.62)], .025), box(M, 'dko', (.12, .7, .95), (1.75, .1, .47), .02, 1), pipe(M, 'iron', [(-1.2, -.86, .74), (1.2, -.86, .74)], .014)]
    for k in range(6): x = -1.0 + .3 * k; P += [pipe(M, 'iron', [(x - .02, -.875, .78), (x + .015, -.885, .5), (x - .02, -.88, .22)], .009), pipe(M, 'iron', [(x + .02, -.875, .78), (x - .015, -.885, .5), (x + .025, -.88, .2)], .009)]
    P += [pipe(M, 'coal', [(-.4, -.75, 1.06), (-.3, -.2, 1.0)], .016), pipe(M, 'steel', [(-.52, -1.25, 1.08), (-.4, -.75, 1.06)], .016)]
    return E(P, 'the forge', dir=(-.4, -1, .4))


def cx_anvil():
    M, P = Lz(), []
    P += [turned(M, 'dko', [(0, 0), (.33, 0), (.35, .05), (.33, .5), (.31, .54), (0, .55)], (0, 0, 0), None, 28)] + [turned(M, 'iron', [(.335, z), (.355, z + .01), (.35, z + .05), (.33, z + .06)], (0, 0, 0), None, 28) for z in (.1, .4)]
    P += [C.loft('av', [[(-w, -d, z), (w, -d, z), (w, d, z), (-w, d, z)] for z, w, d in ((.55, .2, .15), (.61, .19, .14), (.68, .1, .07), (.76, .11, .075), (.82, .25, .085), (.92, .27, .09))], M['dst'], cap_end=True, smooth=False), at(turned(M, 'dst', [(.066, 0), (.058, .1), (.03, .24), (0, .32)], (0, 0, 0), RY(90), 20), (.26, 0, .868)), box(M, 'steel', (.5, .165, .008), (0, 0, .923), .002, 1)]
    P += [at(o, (.95, .25, 0)) for o in [turned(M, 'dko', [(.24, 0), (.29, .3), (.25, .62), (.225, .62), (.26, .3), (.215, .04), (0, .04)], (0, 0, 0), None, 28), turned(M, 'riv', [(0, .54), (.236, .54)], (0, 0, 0), None, 28)] + [turned(M, 'iron', [(r, z), (r + .012, z + .01), (r + .012, z + .04), (r, z + .05)], (0, 0, 0), None, 28) for r, z in ((.26, .1), (.268, .46))]]
    return E(P, 'anvil on its block, the quench tub', dir=(-.5, -1, .5))


def sword(M, L=.92, g=.2, grip=.17, hilt='bras'):
    """point down, pommel up; the guard at z 0"""
    P = [C.loft('bl', [[(w, 0, -z), (0, -t, -z), (-w, 0, -z), (0, t, -z)] for z, w, t in ((0, .026, .0045), (L * .5, .022, .004), (L * .9, .016, .003), (L, .001, .0005))], M['steel'], smooth=False), box(M, hilt, (g, .022, .022), (0, 0, .008), .006, 2), turned(M, 'lea', [(.0, .02), (.013, .02), (.016, grip * .5), (.012, grip), (0, grip)], (0, 0, 0), None, 12), turned(M, hilt, [(0, grip), (.024, grip + .012), (.028, grip + .03), (.018, grip + .052), (0, grip + .058)], (0, 0, 0), None, 16)]
    return P + [turned(M, hilt, [(0, -.018), (.017, 0), (0, .018)], (s * g / 2, 0, .008), RY(90), 10) for s in (-1, 1)]


def cx_arms():
    """a wall rack 2.6 m wide: swords, axes, a hammer, a mace, spears, a kite, a heater and a tower shield. Back on y .16"""
    M, P = Lz(), []
    P += [box(M, 'dko', (2.6, .06, 2.1), (0, .13, 1.25), .012, 1)] + [box(M, 'dko', (.12, .12, 2.4), (s * 1.3, .1, 1.2), .02, 2) for s in (-1, 1)] + [box(M, 'dko', (2.72, .14, .1), (0, .09, z), .015, 2) for z in (.35, 1.55, 2.32)] + [box(M, 'dko', (2.72, .4, .08), (0, -.03, .06), .015, 2)]
    for k, L in enumerate((.92, 1.02, .86, 1.2)): x = -1.1 + .2 * k; P += [at(o, (x, -.03, 1.62)) for o in sword(M, L, .19 + .02 * k, .17 + .06 * (k == 3), 'bras' if k % 2 else 'dst')] + [box(M, 'iron', (.02, .14, .02), (x + s * .05, .02, 1.60), .004, 1) for s in (-1, 1)]
    def head(x, kind):
        G = [pipe(M, 'dko', [(x, -.03, .5), (x, -.03, 1.72)], .017), turned(M, 'iron', [(0, 0), (.024, 0), (.02, .05), (0, .06)], (x, -.03, .46), None, 12)]
        if kind == 'axe':
            for s in (-1, 1): G.append(C.loft('ax', [[(x + s * a, -.03 - t, z0), (x + s * a, -.03 + t, z0), (x + s * a, -.03 + t, z1), (x + s * a, -.03 - t, z1)] for a, z0, z1, t in ((.01, 1.53, 1.65, .02), (.08, 1.50, 1.68, .012), (.17, 1.42, 1.77, .005), (.2, 1.40, 1.79, .001))], M['steel'], cap_end=True, smooth=False))
        elif kind == 'ham': G += [box(M, 'dst', (.26, .11, .12), (x, -.03, 1.66), .02, 2), box(M, 'steel', (.03, .125, .135), (x + .13, -.03, 1.66), .012, 2), at(turned(M, 'steel', [(.045, 0), (0, .15)], (0, 0, 0), None, 4), (x - .13, -.03, 1.66), RY(-90))]
        else: G += [turned(M, 'dst', [(0, 1.56), (.05, 1.58), (.06, 1.66), (.05, 1.74), (0, 1.78)], (x, -.03, 0), None, 16)] + [at(C.loft('fl', [[(.05, -.005, 1.58), (.05, .005, 1.58), (.05, .005, 1.76), (.05, -.005, 1.76)], [(.12, -.003, 1.64), (.12, .003, 1.64), (.12, .003, 1.70), (.12, -.003, 1.70)]], M['steel'], cap_end=True, smooth=False), (x, -.03, 0), RZ(60 * j)) for j in range(6)]
        return G
    P += head(-.22, 'axe') + head(.12, 'ham') + head(.36, 'mace')
    for k in range(3): x = .62 + .09 * k; P += [pipe(M, 'dko', [(x, -.06, .1), (x, .02, 2.45)], .015), at(C.loft('sp', [[(w, 0, z), (0, -.008, z), (-w, 0, z), (0, .008, z)] for z, w in ((0, .012), (.07, .034), (.28, .001))], M['steel'], smooth=False), (x, .02, 2.45))]
    def sh(pts, x, z, m, y=0.0):
        n = len(pts); return [C.loft('sh', [[(x + a * g, y - d, z + b * g) for a, b in pts] for g, d in ((1, 0), (1, .02), (.92, .035), (.5, .075), (.05, .085))], M[m], cap_end=True), C.tube('rm', [(x + a, y - .012, z + b) for a, b in pts], radius=.013, mat=M['dst'], res=1, bevel_res=2, closed=True, smooth_path=False), turned(M, 'bras', [(0, 0), (.05, 0), (.04, .03), (0, .045)], (x, y - .08, z), RX(90), 16)]
    kite = [(.26 * math.cos(a), .24 * math.sin(a)) for a in [math.pi * k / 12 for k in range(13)]] + [(-.22, -.25), (-.12, -.5), (0, -.68), (.12, -.5), (.22, -.25)]
    P += sh(kite, 1.06, 1.72, 'velv', -.02) + sh([(-.2, .24), (.2, .24), (.21, 0), (.14, -.2), (0, -.34), (-.14, -.2), (-.21, 0)], 1.06, .72, 'bk1', -.06)
    return E(P, 'the weapon rack', dir=(-.3, -1, .15))


class Parts(list):
    """a list that remembers which part of the harness each thing belongs to (tools/city/harness.py cuts it up to be worn)"""
    def __init__(self): super().__init__(); self.tag, self.tags = 'stand', []
    def append(self, o): self.tags.append(self.tag); super().append(o)
    def __iadd__(self, L):
        for o in L: self.append(o)
        return self


def stand(kind, worn=False):
    """a full harness on its stand, 1.85 m. kind = the set (combatSim.js SETS); worn = give back the parts"""
    def f():
        M, P = Lz(), Parts(); mt = {'cross': 'steel', 'iron': 'dst', 'ash': 'dst', 'bell': 'bras', 'crown': 'gild'}[kind]; tr = {'cross': 'steel', 'iron': 'iron', 'ash': 'coal', 'bell': 'dst', 'crown': 'steel'}[kind]
        P += [box(M, 'dko', (.62, .5, .06), (0, 0, .03), .015, 2), box(M, 'dko', (.5, .38, .05), (0, 0, .085), .012, 2), pipe(M, 'dko', [(0, .02, .1), (0, .02, 1.6)], .03)]
        el = lambda secs, m=mt, n=26, e=2.3: P.append(C.loft('pl', [[(cx + a * math.copysign(abs(math.cos(t)) ** (2 / e), math.cos(t)), cy + b * math.copysign(abs(math.sin(t)) ** (2 / e), math.sin(t)), z) for t in [TAU * i / n for i in range(n)]] for z, cx, cy, a, b in secs], M[m], cap_start=False, cap_end=False))
        P.tag = 'chest'
        # breastplate with its keel, plackart, faulds in lames, mail under it, gorget
        P.append(C.loft('br', [[(a * math.cos(t) * (1 if math.sin(t) > 0 else 1), b * math.sin(t) * (1.0 if math.sin(t) > 0 else 1.12 + .16 * max(0, -math.sin(t)) ** 8), z) for t in [TAU * i / 40 for i in range(40)]] for z, a, b in ((.98, .150, .115), (1.04, .158, .125), (1.14, .178, .145), (1.26, .195, .152), (1.36, .19, .140), (1.44, .150, .11), (1.48, .105, .09))], M[mt]))
        P.append(C.loft('pk', [[(a * math.cos(t), b * math.sin(t) * (1.14 + .16 * max(0, -math.sin(t)) ** 8), z + (.07 * max(0, -math.sin(t)) ** 5 if top else 0)) for t in [TAU * i / 40 for i in range(40)]] for z, a, b, top in ((.975, .157, .121, 0), (1.03, .164, .13, 0), (1.10, .176, .143, 1), (1.102, .17, .138, 1))], M[mt]))
        P.tag = 'fauld'
        for k in range(4): z = .985 - .055 * k; el([(z, 0, 0, .158 + .012 * k, .126 + .012 * k), (z - .035, 0, 0, .166 + .012 * k, .134 + .012 * k), (z - .068, 0, 0, .170 + .012 * k, .138 + .012 * k)], tr if k == 3 else mt)
        el([(.80, 0, 0, .185, .15), (.66, 0, 0, .20, .165), (.655, 0, 0, .195, .16)], 'iron'); P.tag = 'chest'; el([(1.45, 0, 0, .13, .115), (1.5, 0, 0, .092, .09), (1.56, 0, 0, .082, .085)]); el([(1.44, 0, 0, .135, .12), (1.455, 0, 0, .14, .125), (1.47, 0, 0, .13, .115)], tr)
        for s in (-1, 1):                                               # spaulders in lames, rerebrace, couter, vambrace, gauntlet
            S_ = 'L' if s > 0 else 'R'; P.tag = 'spaulder' + S_
            for k in range(4):
                a0 = 62 - 17 * k; P.append(at(C.lathe('sp', [(.004, .098), (.045, .092), (.08, .068), (.1, .03), (.106, -.008), (.103, -.012)] if k == 0 else [(.098 - .004 * k, .012), (.106 - .004 * k, -.02), (.106 - .004 * k, -.05), (.102 - .004 * k, -.053)], segs=26, mat=M[mt], cap=False), (s * (.232 + .012 * k), 0, 1.405 - .042 * k), RY(s * (18 - 3 * k))))
            P.append(at(turned(M, tr, [(0, 0), (.03, 0), (.022, .012), (0, .018)], (0, 0, 0), None, 14), (s * .262, 0, 1.5), RY(s * 20)))
            P.tag = 'arm' + S_; el([(1.24, s * .272, 0, .057, .06), (1.16, s * .278, 0, .06, .062), (1.09, s * .284, 0, .052, .055)]); el([(1.105, s * .285, .0, .05, .052), (1.075, s * .288, -.005, .066, .068), (1.04, s * .289, -.008, .068, .07), (1.01, s * .29, 0, .05, .052)], mt); P.append(at(turned(M, mt, [(.075, 0), (.05, .025), (0, .04)], (0, 0, 0), None, 18), (s * .345, 0, 1.055), RY(s * 90)))
            P.tag = 'vambrace' + S_; el([(1.02, s * .292, -.004, .05, .052), (.93, s * .296, -.012, .053, .054), (.80, s * .30, -.026, .04, .043)]); P.tag = 'gauntlet' + S_; el([(.835, s * .30, -.026, .062, .064), (.79, s * .302, -.03, .044, .047), (.74, s * .303, -.034, .05, .036), (.69, s * .303, -.036, .046, .034)], tr if kind != 'cross' else mt)
            P.tag = 'fingers' + S_
            for j in range(4): P.append(C.tube('fg', [(s * .303 + (-.033 + .022 * j), -.05, .70), (s * .303 + (-.034 + .022 * j), -.062, .655), (s * .303 + (-.034 + .022 * j), -.04, .615)], radius=.0115, mat=M[mt], res=3, bevel_res=2))
            # tassets, cuisses, poleyns with their wings, greaves, sabatons
            P.tag = 'tasset' + S_; P.append(at(C.loft('ts', [[(x * w, -.0 - .03 * (1 - x * x), z) for x in (-1, -.6, -.2, .2, .6, 1)] for z, w in ((0, .062), (-.08, .075), (-.16, .07), (-.2, .03))], M[mt], closed=False), (s * .10, -.165, .80), RX(6))); C.solidify(P[-1], .005)
            P.tag = 'cuisse' + S_; el([(.80, s * .098, 0, .083, .09), (.66, s * .10, -.004, .08, .086), (.53, s * .102, -.006, .062, .068)]); P.tag = 'greave' + S_; el([(.545, s * .102, -.006, .062, .07), (.51, s * .102, -.014, .07, .084), (.465, s * .102, -.016, .07, .086), (.42, s * .102, -.006, .058, .066)]); P.append(at(turned(M, mt, [(.07, 0), (.055, .014), (0, .022)], (0, 0, 0), None, 18), (s * .168, .0, .485), RY(s * 90)))
            el([(.435, s * .102, -.004, .06, .067), (.33, s * .103, .006, .065, .076), (.2, s * .104, .0, .046, .052), (.135, s * .104, -.004, .052, .06)])
            P.tag = 'sabaton' + S_
            for k in range(6): u = k / 5; P.append(C.loft('sb', [[(s * .106 + (.052 - .012 * u * u) * math.cos(t), .02 - .175 * u + dy, .112 + max(0, math.sin(t)) * (.085 - .055 * u) * g) for t in [math.pi * i / 12 for i in range(13)]] for dy, g in ((.028, .97), (0, 1.0), (-.022, .98))], M[mt], closed=False))
        z = 1.55; P.tag = 'helm'
        if kind == 'cross':                                             # a great helm with its cross and a white tabard with a red cross: Doom's old gift
            el([(z, 0, 0, .098, .115), (z + .08, 0, 0, .103, .122), (z + .19, 0, 0, .10, .118), (z + .27, 0, 0, .088, .103), (z + .285, 0, 0, .02, .03)]); P += [box(M, 'soot', (.075, .01, .011), (s * .047, -.119, z + .165), .002, 1) for s in (-1, 1)] + [box(M, 'bras', (.02, .012, .24), (0, -.122, z + .13), .003, 1), box(M, 'bras', (.19, .012, .022), (0, -.118, z + .185), .003, 1)] + [turned(M, 'soot', [(0, 0), (.0045, 0), (0, .002)], (x, -.115, z + .05 + .022 * j), RX(90), 8) for x in (-.03, -.05, -.07, .03, .05, .07) for j in range(3)]
            P.tag = 'tabard'
            FR = ((1.485, .10, .118), (1.40, .155, .182), (1.30, .172, .214), (1.18, .18, .216), (1.06, .178, .200), (.985, .178, .192), (.9, .19, .212), (.78, .205, .238), (.66, .215, .246), (.52, .228, .252)); BK = tuple((zz, w, d * .86) for zz, w, d in FR)
            fold = lambda u, zz: .013 * math.sin(u * 9.2 + .6) * max(0, 1.02 - zz) * 1.9
            def cloth(f_, T, lift, m, us, z0=0, z1=9, nn=26):
                """a panel hung over the plates: u -1..1 across, its depth read off T"""
                zs = [T[0][0] + (T[-1][0] - T[0][0]) * i / nn for i in range(nn + 1)]; zs = [q for q in zs if z0 <= q <= z1] if z1 < 9 else zs
                if z1 < 9: zs = [z1] + [q for q in zs if z0 + .004 < q < z1 - .004] + [z0]
                def ip(zz):
                    for (a, wa, da), (b_, wb, db) in zip(T, T[1:]):
                        if zz >= b_ - 1e-6: t = (a - zz) / (a - b_); t = t * t * (3 - 2 * t); return wa + (wb - wa) * t, da + (db - da) * t
                    return T[-1][1:]
                rows = []
                for zz in zs: w, d = ip(zz); rows.append([(x if m != 'tab' else x * w, f_ * (d * (1 - .22 * abs((x / w) if m != 'tab' else x) ** 3) + fold((x / w) if m != 'tab' else x, zz) + lift), zz) for x in us])
                P.append(C.loft('tb', rows, M[m], closed=False))
            for f_, T in ((-1, FR), (1, BK)):
                U = [-1 + 2 * i / 24 for i in range(25)]; P.tag = 'tabard'; cloth(f_, T, 0, 'tab', U, .975, 1.485); C.solidify(P[-1], .004); P.tag = 'skirtF' if f_ < 0 else 'skirtB'; cloth(f_, T, 0, 'tab', U, .52, .975); C.solidify(P[-1], .004)
            P.tag = 'tabard'
            for f_, T in ((-1, FR), (1, BK)): cloth(f_, T, .006, 'redc', [-.027 + .009 * i for i in range(7)], 1.03, 1.42); cloth(f_, T, .0075, 'redc', [-.112 + .014 * i for i in range(17)], 1.243, 1.297)
            P.tag = 'belt'; el([(.998, 0, 0, .192, .206), (.956, 0, 0, .192, .206)], 'lea'); P.append(box(M, 'bras', (.06, .014, .055), (0, -.212, .978), .005, 2))
        else:
            el([(z, 0, .005, .092, .11), (z + .06, 0, .005, .10, .122), (z + .16, 0, .008, .104, .126), (z + .235, 0, .01, .088, .108), (z + .28, 0, .012, .05, .065), (z + .298, 0, .012, .004, .006)])
            P.append(C.loft('vz', [[(.103 * w * math.sin(t), -.02 - (.115 + pr) * math.cos(t) ** 1.0 * (1 + .18 * max(0, math.cos(t)) ** 6), zz) for t in [math.radians(-84 + 14 * i) for i in range(13)]] for zz, w, pr in ((z + .02, .92, .0), (z + .07, 1.0, .022), (z + .115, 1.05, .03), (z + .15, 1.06, .016), (z + .19, 1.04, .006))], M[mt], closed=False)); C.solidify(P[-1], .005)
            P += [at(box(M, 'soot', (.075, .012, .012), (0, 0, 0), .002, 1), (s * .046, -.155, z + .152), RZ(s * 20)) for s in (-1, 1)] + [turned(M, tr, [(0, 0), (.02, 0), (.014, .012), (0, .016)], (s * .107, -.005, z + .16), RY(s * 90), 14) for s in (-1, 1)] + [turned(M, 'soot', [(0, 0), (.0045, 0), (0, .002)], (x, -.166 + abs(x) * .35, z + .07 + .018 * j), RX(90), 8) for x in (-.045, -.025, .025, .045) for j in range(3)]
            if kind == 'iron': P.append(C.tube('cr', [(0, -.1, z + .25), (0, 0, z + .315), (0, .1, z + .26)], radius=.01, mat=M['iron'], res=6, bevel_res=2))
            if kind == 'ash': P += [C.tube('hn', [(s * .09, 0, z + .2), (s * .17, -.02, z + .27), (s * .19, -.06, z + .38)], radius=.02, mat=M['soot'], res=6, bevel_res=3) for s in (-1, 1)] + [pipe(M, 'coal', [(-.09 + .05 * k, -.205 + .012 * abs(k - 1.8), 1.1), (-.05 + .03 * k, -.21, 1.3)], .0035) for k in range(4)]
            if kind == 'bell': P += [turned(M, 'bras', [(0, 0), (.03, .01), (.022, .05), (.05, .11), (.06, .15), (.05, .15), (0, .06)], (0, .012, z + .28), RX(180) if False else None, 20)] + [turned(M, 'dst', [(.012, .0), (.02, .02), (.03, .045), (0, .045)], (-.15 + .06 * k, -.17 + .006 * (k - 2.5) ** 2, .76), None, 12) for k in range(6)]
            if kind == 'crown':
                P += [at(turned(M, 'steel', [(.012, 0), (.014, .03), (0, .1)], (0, 0, 0), None, 8), (.1 * math.cos(a), .012 + .118 * math.sin(a), z + .21), RX(-8 * math.sin(a)) @ RY(8 * math.cos(a))) for a in [TAU * k / 9 for k in range(9)]]
                P.tag = 'cape'; P += [C.loft('cp', [[((-1 + 2 * i / 16) * w, .13 + dd + .022 * math.sin(i * 1.9 + zz) , zz) for i in range(17)] for zz, w, dd in ((1.46, .17, 0), (1.2, .22, .06), (.8, .26, .09), (.2, .31, .12))], M['velv'], closed=False)]
        if worn: return M, P
        return E(P, 'armour on its stand: ' + kind, dir=(-.4, -1, .1))
    return f


# ------------------------------------------------------------------------------------------ the banquet, the library, his rooms
def cx_feast():
    """a banquet table 6 x 1.5 laid for a state dinner: runner, candelabra, roasts, fruit, bread, places down both sides"""
    M, P = Lz(), []; q = random.Random(5)
    P += [box(M, 'dko', (6.0, 1.5, .08), (0, 0, .76), .02, 3), box(M, 'dko', (5.6, 1.2, .1), (0, 0, .67), .01, 1), box(M, 'velv', (6.02, .52, .006), (0, 0, .804), .002, 1)]
    for x in (-2.6, 0, 2.6): P += [box(M, 'dko', (.18, 1.15, .1), (x, 0, .05), .025, 2), box(M, 'dko', (.16, 1.15, .08), (x, 0, .6), .02, 2)] + [turned(M, 'dko', [(0, .1), (.09, .1), (.05, .17), (.09, .33), (.09, .4), (.05, .52), (.08, .57), (0, .57)], (x, s * .36, 0), None, 24) for s in (-1, 1)]
    P += [box(M, 'dko', (5.3, .1, .07), (0, 0, .17), .015, 2)] + [mesh(M, 'velv', [[(s * 3.015, -.26, .806), (s * 3.015, .26, .806), (s * 3.02, .26, .5), (s * 3.02, 0, .4), (s * 3.02, -.26, .5)][::s]], 1) for s in (-1, 1)]
    Z = .8
    for i in range(7):
        for s in (-1, 1):
            x = -2.55 + .85 * i; y = s * .53; P += [turned(M, 'bras', [(0, .004), (.09, .004), (.14, .014), (.15, .02), (.15, .024), (.09, .009), (0, .008)], (x, y, Z), None, 32), turned(M, 'lin', [(0, 0), (.025, 0), (.04, .05), (0, .13)], (x, y, Z + .01), None, 10)]
            P += [turned(M, 'steel', [(0, 0), (.036, .002), (.034, .008), (.008, .016), (.008, .07), (.035, .09), (.042, .15), (.039, .15), (.03, .095), (0, .085)], (x + .2, y - s * .13, Z), None, 20), turned(M, 'wine', [(0, .13), (.037, .13)], (x + .2, y - s * .13, Z), None, 16)]
            P += [box(M, 'steel', (.02, .2, .004), (x + .19, y, Z + .004), .0015, 1), box(M, 'steel', (.014, .19, .004), (x - .19, y, Z + .004), .0015, 1), box(M, 'steel', (.03, .05, .004), (x - .19, y - s * .09, Z + .005), .0015, 1)]
    for x in (-1.9, 0, 1.9):                                            # five-branched candelabra
        P += [turned(M, 'bras', [(0, 0), (.11, 0), (.1, .02), (.03, .05), (.02, .1), (.035, .16), (.02, .22), (.018, .42), (.03, .45), (0, .46)], (x, 0, Z), None, 24)] + candle(M, x, 0, Z + .45, .17)
        for s in (-1, 1):
            for r, h in ((.15, .4), (.27, .36)): P += [C.tube('br', [(x, 0, Z + .2), (x + s * r * .7, 0, Z + .21), (x + s * r, 0, Z + .28), (x + s * r, 0, Z + h)], radius=.008, mat=M['bras'], res=8, bevel_res=2), turned(M, 'bras', [(0, 0), (.028, .008), (.028, .018), (0, .018)], (x + s * r, 0, Z + h - .01), None, 16)] + candle(M, x + s * r, 0, Z + h, .15)
    for x, sc in ((-1.0, 1.0), (2.7, .8)):                              # a roast on its dish with greens
        P += [turned(M, 'steel', [(0, .006), (.2, .006), (.27, .03), (.275, .034), (.2, .014), (0, .014)], (x, 0, Z), None, 36), C.softbox('rs', (.34 * sc, .2 * sc, .15 * sc), radius=.07 * sc, step=.025, mat=M['meat'], loc=(x, 0, Z + .09 * sc))] + [at(turned(M, 'meat', [(0, 0), (.045, .02), (.035, .08), (.012, .13), (.012, .17), (.02, .19), (0, .2)], (0, 0, 0), None, 14), (x + s * .1 * sc, -.09 * sc, Z + .1), RX(62)) for s in (-1, 1)] + [turned(M, 'leafg', [(0, 0), (.03, .01), (.02, .035), (0, .04)], (x + .21 * math.cos(a), .19 * math.sin(a), Z + .02), None, 7) for a in [TAU * k / 16 for k in range(16)]]
    for x in (.95, -2.75):
        P += [turned(M, 'bras', [(0, 0), (.08, 0), (.03, .03), (.03, .09), (.14, .13), (.2, .18), (.195, .18), (.12, .14), (0, .11)], (x, 0, Z), None, 32)] + [turned(M, 'app', [(0, 0), (.026, .004), (.038, .03), (.03, .06), (.008, .066), (0, .058)], (x + .1 * math.cos(a) * (k > 0), .1 * math.sin(a) * (k > 0), Z + .145 + .035 * (k == 0)), None, 16) for k, a in enumerate([0] + [TAU * j / 6 for j in range(6)])]
        P += [C.softbox('gp', (.018, .018, .018), radius=.0088, step=.009, mat=M['grap'], loc=(x + .17 + q.uniform(-.03, .05), q.uniform(-.05, .05), Z + .19 - k * .0045)) for k in range(26)]
    for x in (-.5, 1.4): P += [box(M, 'dko', (.36, .2, .02), (x, 0, Z + .012), .005, 2)] + [C.softbox('bd', (.26, .11, .09), radius=.044, step=.018, mat=M['bread'], loc=(x, 0, Z + .065))]
    return E(P, 'the state table', dir=(-.5, -1, .5))


def cx_bench():
    M, P = Lz(), []
    P += [box(M, 'dko', (2.6, .38, .06), (0, 0, .45), .015, 3), box(M, 'dko', (2.2, .06, .08), (0, 0, .2), .012, 1), C.softbox('pd', (2.4, .33, .045), radius=.02, step=.05, mat=M['velv'], loc=(0, 0, .5))] + [box(M, 'dko', (.08, .34, .42), (s * 1.1, 0, .21), .015, 2) for s in (-1, 1)]
    return E(P, 'a banquet bench')


def cx_books():
    """a gothic bookcase 3 m wide, 4.2 m high, full of old bindings. Back on y .22"""
    M, P = Lz(), []; q = random.Random(9); H = 3.55
    P += [box(M, 'dko', (3.1, .5, .22), (0, 0, .11), .02, 2), box(M, 'dko', (3.0, .03, H), (0, .2, H / 2 + .1), .003, 1), box(M, 'dko', (3.16, .54, .14), (0, 0, H + .1), .03, 3)]
    for x in (-1.5, -.5, .5, 1.5): P += [box(M, 'dko', (.09, .46, H - .15), (x, 0, H / 2 + .1), .012, 2), turned(M, 'dko', [(0, .22), (.05, .22), (.05, .3), (.028, .36), (.028, 2.9), (.05, 2.98), (.05, 3.1), (0, 3.1)], (x, -.25, 0), None, 16)] + spirelet(M, (x, -.05, H + .17), .75, .13, 'dko')
    for c in range(3):
        x0 = -1.455 + c; P += [archivolt(M, 'dko', x0 + .455, .8, H - .5, 'gothic', -.19, .06, .06, n=10, jamb=H - .7)]
        for r in range(8):
            z = .24 + r * .405; P.append(box(M, 'dko', (.91, .42, .03), (x0 + .455, 0, z), .004, 1)); x = x0 + .015
            while x < x0 + .86:
                w = .018 + q.random() * .034; h = .21 + q.random() * .13; d = .2 + q.random() * .08; m = q.choice(('bk1', 'bk2', 'bk3', 'bk4', 'bk3'))
                if q.random() < .05: x += .05; continue
                tl = RY(-10) if q.random() < .06 else None
                P.append(at(box(M, m, (w - .002, d, h), (0, 0, h / 2), .003, 1), (x + w / 2, -.17 + d / 2, z + .015), tl))
                if w > .03: P += [box(M, 'gild', (w - .001, .004, .006), (x + w / 2, -.171, z + .015 + h * t), 0, 1) for t in (.2, .8)]
                x += w + (.03 if tl else .0)
    return E(P, 'a wall of old books', dir=(-.35, -1, .1))


def cx_bed():
    """Doom's bed: a carved four-poster 2.4 x 2.5, green hangings. Head at +Y"""
    M, P = Lz(), []
    P += [box(M, 'marb', (3.1, 3.1, .12), (0, 0, .06), .02, 2), box(M, 'dko', (2.3, 2.45, .3), (0, 0, .36), .03, 2), C.softbox('mt', (2.14, 2.24, .3), radius=.09, step=.09, mat=M['lin'], loc=(0, -.02, .63)), C.softbox('cv', (2.24, 1.6, .2), radius=.08, step=.08, mat=M['velv'], loc=(0, -.4, .74), deform=C.cushion_deform(top=.03)), box(M, 'gild', (2.2, .05, .012), (0, .37, .845), .004, 1)]
    for x in (-.55, .55): P += [C.softbox('pl', (.85, .5, .2), radius=.09, step=.05, mat=M['lin'], loc=(x, .82, .88), deform=C.pillow_deform(puff=1.0)), C.softbox('pl2', (.7, .4, .18), radius=.08, step=.05, mat=M['velv'], loc=(x, .58, .96), deform=C.pillow_deform(puff=1.0))]
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * 1.16, sy * 1.22; P += [turned(M, 'dko', [(0, .12), (.11, .12), (.11, .55), (.07, .62), (.1, .8), (.1, .95), (.05, 1.1), (.055, 1.9), (.045, 2.5), (.08, 2.6), (.08, 2.7), (0, 2.7)], (x, y, 0), None, 28), finial(M, (x, y, 2.95), .5, 'gild')]
            n = 22; P.append(C.loft('hg', [[(x - sx * (.02 + (.42 if zz > .5 else .3) * i / n * g), y - sy * .0 + .035 * math.sin(i * 1.9) * (1.1 if zz < 1 else .9), zz) for i in range(n + 1)] for zz, g in ((2.66, 1.0), (1.9, .7), (1.5, .42), (1.44, .36), (1.3, .5), (.18, .72))], M['velv'], closed=False, uv=1.0)); C.solidify(P[-1], .01, 0)
            P.append(turned(M, 'gild', [(.05, 0), (.1, .01), (.1, .05), (.05, .06)], (x - sx * .09, y, 1.44), None, 20))
    P += [box(M, 'dko', (2.52, .1, .28), (0, s * 1.22, 2.8), .03, 3) for s in (-1, 1)] + [box(M, 'dko', (.1, 2.5, .28), (s * 1.16, 0, 2.8), .03, 3) for s in (-1, 1)] + [box(M, 'velv', (2.3, 2.44, .03), (0, 0, 2.86), .004, 1), box(M, 'gild', (2.54, .02, .03), (0, -1.275, 2.7), .004, 1)]
    P += [box(M, 'dko', (2.24, .1, 1.6), (0, 1.2, 1.1), .02, 2)] + [archivolt(M, 'gild', x, .6, 1.35, 'gothic', 1.14, .035, .04, n=10, jamb=.95) for x in (-.72, 0, .72)] + move(shield(M, 0, .3), (0, 1.27, 2.25))
    return E(P, "Doom's bed", dir=(-.6, -1, .35))


def cx_desk():
    M, P = Lz(), []
    P += [box(M, 'dko', (2.5, 1.15, .07), (0, 0, .79), .02, 3), box(M, 'lea', (1.7, .75, .006), (0, -.0, .828), .002, 1)]
    for s in (-1, 1):
        P += [box(M, 'dko', (.62, .98, .7), (s * .88, 0, .4), .015, 2)] + [box(M, 'dko', (.5, .02, .18), (s * .88, .495, .2 + .21 * k), .008, 2) for k in range(3)] + [turned(M, 'bras', [(0, 0), (.02, 0), (.016, .02), (0, .026)], (s * .88, .51, .2 + .21 * k), RX(-90), 12) for k in range(3)] + [archivolt(M, 'dko', s * .88 + d, .2, .45, 'gothic', -.49, .025, .03, n=6, jamb=.14) for d in (-.15, .15)]
    P += [box(M, 'dko', (1.2, .04, .55), (0, -.4, .48), .008, 1)] + move(shield(M, 0, .2), (0, -.36, .48))
    P += [turned(M, 'bras', [(0, 0), (.09, 0), (.08, .02), (.02, .04), (.018, .22), (0, .22)], (-.95, -.25, .825), None, 20)] + candle(M, -.95, -.25, 1.04, .2)
    for i, (w, d, h, m, t) in enumerate(((.3, .22, .06, 'bk1', 8), (.28, .2, .05, 'bk2', -6), (.25, .18, .045, 'bk4', 15))): P += [at(box(M, m, (w, d, h), (0, 0, 0), .006, 2), (.92, -.2, .855 + .055 * i), RZ(t)), at(box(M, 'page', (w - .012, d - .008, h - .014), (.007, 0, 0), .002, 1), (.92, -.2, .855 + .055 * i), RZ(t))]
    P += [at(box(M, 'parch', (.42, .3, .002), (0, 0, 0), 0, 1), (.05, .1, .834), RZ(6)), at(box(M, 'parch', (.36, .27, .002), (0, 0, 0), 0, 1), (-.4, .05, .833), RZ(-14)), turned(M, 'inkb', [(0, 0), (.035, 0), (.035, .03), (.015, .045), (.018, .06), (0, .06)], (.5, -.1, .83), None, 16), C.tube('ql', [(.5, -.1, .86), (.53, -.12, .98), (.59, -.13, 1.1)], radius=.004, mat=M['lin'], res=4, bevel_res=2)]
    P += [at(C.lathe('gl', [(0, -.13), (.05, -.12), (.1, -.083), (.13, 0), (.1, .083), (.05, .12), (0, .13)], segs=28, mat=M['pane2']), (.98, .28, 1.02)), turned(M, 'dst', [(0, 0), (.1, 0), (.09, .02), (.03, .04), (.06, .07), (.05, .08), (0, .08)], (.98, .28, .825), None, 20)]
    return E(P, "Doom's desk", dir=(-.4, -1, .5))


def cx_platform():
    """the time platform: a stepped steel disc 3.4 m across under a ring that stands on three curved arms, its console beside it"""
    M, P = Lz(), []
    P += [turned(M, 'dst', [(0, 0), (1.75, 0), (1.75, .1), (1.7, .13), (1.55, .13), (1.55, .24), (1.5, .27), (0, .27)], (0, 0, 0), None, 72), turned(M, 'pane2', [(1.3, .272), (1.36, .272), (1.36, .278), (1.3, .278)], (0, 0, 0), None, 72), turned(M, 'pane2', [(.0, .272), (.32, .272), (.32, .277), (0, .277)], (0, 0, 0), None, 40), turned(M, 'pane2', [(1.752, .04), (1.757, .04), (1.757, .065), (1.752, .065)], (0, 0, 0), None, 72)]
    for k in range(24): a = 15 * k; P += [at(box(M, 'steel', (.5 if k % 2 else .8, .02, .006), (.85, 0, .273), .002, 1), (0, 0, 0), RZ(a))]
    for k in range(12): P.append(at(box(M, 'bras', (.16, .05, .012), (1.44, 0, .275), .004, 1), (0, 0, 0), RZ(30 * k + 15)))
    for k in range(3):
        G = [C.tube('arm', [(1.62, 0, .1), (1.95, 0, .9), (1.9, 0, 2.0), (1.35, 0, 2.75)], radius=.085, mat=M['dst'], res=14, bevel_res=4), C.tube('gl', [(1.55, 0, .3), (1.86, 0, .95), (1.81, 0, 1.95), (1.33, 0, 2.62)], radius=.02, mat=M['pane2'], res=14, bevel_res=2), box(M, 'dst', (.4, .34, .22), (1.66, 0, .11), .03, 3)] + [turned(M, 'bras', [(.09, 0), (.115, .01), (.115, .06), (.09, .07)], (0, 0, 0), None, 20)] [:0]
        P += [at(o, (0, 0, 0), RZ(120 * k + 90)) for o in G]
    P += [at(C.lathe('rg', [(1.25, -.09), (1.42, -.09), (1.46, 0), (1.42, .09), (1.25, .09), (1.21, 0), (1.25, -.09)], segs=72, mat=M['dst'], cap=False), (0, 0, 2.8)), at(C.lathe('rg', [(1.24, -.092), (1.32, -.1), (1.40, -.092)], segs=72, mat=M['pane2'], cap=False), (0, 0, 2.8))]
    for k in range(12): P.append(at(turned(M, 'bras', [(0, -.16), (.045, -.12), (.06, .1), (.04, .14), (0, .15)], (1.33, 0, 0), None, 14), (0, 0, 2.8), RZ(30 * k)))
    C2 = [box(M, 'dst', (.7, .45, .85), (0, 0, .42), .03, 3), at(box(M, 'dst', (.78, .55, .08), (0, 0, 0), .02, 2), (0, -.03, .92), RX(24)), at(box(M, 'scr', (.42, .3, .01), (0, 0, 0), .004, 1), (-.13, -.045, .968), RX(24))] + [at(turned(M, ('pane2', 'coal', 'bras')[(i + j) % 3], [(0, 0), (.018, 0), (.015, .014), (0, .018)], (0, 0, 0), None, 12), (.16 + .06 * i, -.12 + .075 * j, .925 + .034 * j + .02), RX(24)) for i in range(3) for j in range(3)] + [pipe(M, 'bras', [(.31, -.02, .97), (.31, -.1, 1.14)], .01), turned(M, 'inkb', [(0, -.025), (.025, 0), (0, .025)], (.31, -.1, 1.15), None, 14)]
    P += [at(o, (2.35, -1.2, 0), RZ(-40)) for o in C2] + [C.tube('cb', [(2.4, -.95, .08), (2.1, -.6, .04), (1.72, -.35, .06)], radius=.035, mat=M['inkb'], res=8, bevel_res=3)]
    return E(P, 'the time platform', dir=(-.5, -1, .45))


def cx_coffer():
    """a stone sarcophagus with an effigy of an old king, for the crypt"""
    M, P = Lz(), []
    P += [box(M, 'carved', (1.2, 2.5, .14), (0, 0, .07), .03, 2), box(M, 'stone', (1.0, 2.3, .6), (0, 0, .44), .02, 1, uv=2.), box(M, 'carved', (1.16, 2.46, .12), (0, 0, .8), .035, 3)]
    for s in (-1, 1): P += [at(archivolt(M, 'carved', -.92 + .46 * k, .34, .48, 'gothic', 0, .04, .05, n=8, jamb=.2), (s * .5, 0, 0), RZ(s * 90)) for k in range(5)]
    S = lambda secs: P.append(C.loft('ef', [[(x0 + a * math.cos(t), y, .86 + b * max(0, math.sin(t))) for t in [math.pi * i / 16 for i in range(17)]] for y, x0, a, b in secs], M['carved'], closed=False))
    S([(-1.05, 0, .10, .16), (-.98, 0, .14, .24), (-.85, 0, .17, .15), (-.3, 0, .2, .17), (.1, 0, .2, .2), (.45, 0, .25, .24), (.62, 0, .22, .2), (.68, 0, .09, .16)]); S([(.68, 0, .08, .15), (.76, 0, .1, .22), (.88, 0, .105, .24), (.98, 0, .07, .17), (1.0, 0, .01, .02)])
    P += [C.softbox('pw', (.5, .34, .1), radius=.04, step=.04, mat=M['carved'], loc=(0, .9, .9))] + [at(o, (0, .32, 1.12), RX(-90)) for o in sword(M, .95, .24, .2, 'carved')] + [at(turned(M, 'carved', [(.012, 0), (.012, .03), (0, .07)], (0, 0, 0), None, 8), (.1 * math.cos(a), .97, .9 + .2 * math.sin(a)), RX(-90)) for a in [math.pi * k / 6 for k in range(7)]]
    return E(P, 'the tomb of an old king', dir=(-.6, -1, .6))


def cx_mission():
    """the board of missions by the war table: an iron-bound oak board on two posts, parchments with seals pinned all over it"""
    M, P = Lz(), []; q = random.Random(12)
    for s in (-1, 1): P += [box(M, 'dko', (.13, .13, 2.45), (s * 1.12, 0, 1.22), .02, 2), box(M, 'dko', (.18, .62, .1), (s * 1.12, 0, .05), .025, 2)] + move(spirelet(M, (0, 0, 0), .4, .12, 'dko'), (s * 1.12, 0, 2.44)) + [pipe(M, 'dko', [(s * 1.12, f * .26, .1), (s * 1.12, 0, .6)], .025) for f in (-1, 1)]
    P += [box(M, 'dko', (.262, .05, 1.35), (-.92 + .263 * k, .0, 1.5), .006, 2) for k in range(8)] + [box(M, 'dko', (2.3, .1, .1), (0, 0, z), .02, 2) for z in (.8, 2.2)]
    P += [box(M, 'iron', (.07, .012, 1.35), (x, -.032, 1.5), .004, 1) for x in (-.62, .62)] + [turned(M, 'iron', [(0, 0), (.018, 0), (.012, .01), (0, .014)], (x, -.036, 1.0 + .25 * k), RX(90), 10) for x in (-.62, .62) for k in range(5)]
    P += [mesh(M, 'dko', [[(-1.35, -.34, 2.42), (1.35, -.34, 2.42), (1.35, 0, 2.66), (-1.35, 0, 2.66)], [(-1.35, 0, 2.66), (1.35, 0, 2.66), (1.35, .34, 2.42), (-1.35, .34, 2.42)], [(-1.35, .34, 2.39), (1.35, .34, 2.39), (1.35, 0, 2.62), (-1.35, 0, 2.62)], [(-1.35, 0, 2.62), (1.35, 0, 2.62), (1.35, -.34, 2.39), (-1.35, -.34, 2.39)]], 1.0)]
    for i, (x, z, w, h) in enumerate(((-.78, 1.82, .3, .42), (-.4, 1.86, .28, .36), (.0, 1.78, .42, .54), (.42, 1.86, .27, .36), (.8, 1.8, .3, .44), (-.8, 1.3, .32, .38), (-.4, 1.33, .3, .44), (.02, 1.2, .3, .38), (.4, 1.32, .32, .42), (.8, 1.27, .28, .4))):
        T = RY(q.uniform(-5, 5)); n = 6; y = -.034
        S = C.loft('pm', [[(-w / 2 + w * a / n, -.012 * abs(math.sin(a * 1.1 + i)) - (.028 * (1 - b / n) ** 3 if (i + a) % 3 else .01), -h / 2 + h * b / n) for a in range(n + 1)] for b in range(n + 1)], M['parch'], closed=False); C.solidify(S, .0015, 0); G = [S]
        G += [box(M, 'inkb', (w * q.uniform(.45, .76), .001, .005), (-w * .04, -.030, h * (.16 - .085 * j)), 0, 1) for j in range(5)] + [box(M, 'inkb', (w * .5, .001, .018), (0, -.030, h * .33), 0, 1)]
        G += [turned(M, 'redc', [(0, 0), (.024, 0), (.021, .006), (0, .008)], (w * .24, -.031, -h * .34), RX(90), 14), turned(M, 'bras', [(0, 0), (.009, .001), (.006, .008), (0, .01)], (0, -.012, h * .45), RX(90), 10)]
        P += [at(o, (x, y, z), T) for o in G]
    return E(P, 'the board of missions', dir=(-.4, -1, .12))


def cx_chair():
    """a high-backed gothic armchair, green velvet"""
    M, P = Lz(), []
    for s in (-1, 1):
        P += [turned(M, 'dko', [(0, 0), (.04, 0), (.045, .05), (.028, .1), (.042, .2), (.03, .3), (.045, .38), (0, .38)], (s * .31, -.29, 0), None, 18), box(M, 'dko', (.065, .07, 1.5), (s * .31, .29, .75), .012, 2)] + move(spirelet(M, (0, 0, 0), .32, .08, 'dko'), (s * .31, .29, 1.49))
        P += [turned(M, 'dko', [(0, .46), (.035, .46), (.022, .52), (.032, .6), (.022, .66), (0, .68)], (s * .31, -.24, 0), None, 16), box(M, 'dko', (.085, .66, .05), (s * .31, -.03, .70), .02, 3), box(M, 'velv', (.07, .4, .025), (s * .31, 0, .73), .01, 2)] + lion(M, 'gild', s * .31, -.34, .71, .42) + [box(M, 'dko', (.04, .56, .05), (s * .31, 0, .16), .01, 1)]
    P += [box(M, 'dko', (.68, .66, .08), (0, 0, .41), .015, 2), box(M, 'dko', (.6, .04, .05), (0, 0, .16), .01, 1), C.softbox('st', (.6, .58, .1), radius=.04, step=.035, mat=M['velv'], loc=(0, -.01, .49), deform=C.cushion_deform(top=.02)), box(M, 'dko', (.6, .05, .1), (0, .29, .62), .012, 2)]
    P += [C.softbox('bk', (.5, .07, .72), radius=.03, step=.04, mat=M['velv'], loc=(0, .265, 1.04)), box(M, 'dko', (.6, .03, .82), (0, .3, 1.04), .008, 1), archivolt(M, 'dko', 0, .56, 1.42, 'gothic', .3, .05, .06, n=12, jamb=1.36), mesh(M, 'dko', [[(-.28, .3, 1.40), (.28, .3, 1.40)] + [((1 - 2 * k / 10) * .28, .3, 1.42 + arch_h(1 - 2 * k / 10, .56, 'gothic')) for k in range(11)]], 1), mesh(M, 'dko', [([(-.28, .31, 1.40), (.28, .31, 1.40)] + [((1 - 2 * k / 10) * .28, .31, 1.42 + arch_h(1 - 2 * k / 10, .56, 'gothic')) for k in range(11)])[::-1]], 1)] + arms(M, .1, (0, .296, 1.56))
    P += [turned(M, 'bras', [(0, 0), (.008, .001), (.006, .006), (0, .008)], (s * .235, .228, .74 + .06 * k), RX(90), 8) for s in (-1, 1) for k in range(11)]
    return E(P, 'a high-backed chair', dir=(-.5, -1, .3))


def cx_aisle():
    """a 3 m length of the throne hall's green carpet, 2 m wide, gold borders; lengths join end to end"""
    M, P = Lz(), []
    P += [box(M, 'velv', (2.0, 3.0, .014), (0, 0, .007), .003, 1)] + [box(M, 'gild', (w, 3.0, .002), (s * x, 0, .015), 0, 1) for s in (-1, 1) for x, w in ((.93, .05), (.84, .014))]
    for k in range(4):
        y = -1.125 + .75 * k
        P += [mesh(M, 'gild', [[(s * .72 + .055 * math.cos(TAU * j / 4), y + .11 * math.sin(TAU * j / 4), .0165) for j in range(4)]], 1) for s in (-1, 1)] + [mesh(M, 'gild', [[(s * .72 + .02, y + .375 - .02, .0165), (s * .72 + .02, y + .375 + .02, .0165), (s * .72 - .02, y + .375 + .02, .0165), (s * .72 - .02, y + .375 - .02, .0165)]], 1) for s in (-1, 1)]
    return E(P, 'the green carpet', dir=(-.5, -1, .8))


def cx_lab():
    """Doom's workbench: iron and slate, retorts and coils, a glowing condenser, an open book, a clamped gauntlet"""
    M, P = Lz(), []; q = random.Random(4)
    P += [box(M, 'marb', (2.6, 1.0, .06), (0, 0, .92), .012, 2), box(M, 'dst', (2.5, .9, .05), (0, 0, .865), .01, 1), box(M, 'dst', (2.3, .75, .03), (0, 0, .22), .008, 1)] + [box(M, 'dst', (.09, .09, .85), (x, y, .43), .015, 2) for x in (-1.15, 0, 1.15) for y in (-.38, .38)] + [archivolt(M, 'dst', x, .98, .5, 'gothic', y, .03, .03, n=10, jamb=.45) for x in (-.575, .575) for y in (-.38, .38)]
    P += [box(M, 'dst', (2.3, .1, .03), (0, .43, 1.62), .006, 1)] + [pipe(M, 'dst', [(x, .43, .95), (x, .43, 1.64)], .018) for x in (-1.1, 0, 1.1)]
    for i in range(9): h = .1 + q.random() * .1; P += [turned(M, ('pane2', 'wine', 'bras', 'grap')[i % 4], [(0, 0), (.035, 0), (.038, h * .7), (.014, h * .82), (.014, h), (0, h)], (-1.0 + .25 * i, .43, 1.636), None, 16), turned(M, 'dko', [(0, 0), (.012, 0), (.015, .02), (0, .02)], (-1.0 + .25 * i, .43, 1.634 + h), None, 10)]
    for x, s in ((-.85, 1.0), (-.5, .75)):                               # flasks on burners, a coil between them
        P += [turned(M, 'bras', [(0, 0), (.07, 0), (.06, .02), (.018, .04), (.018, .12), (.03, .13), (0, .13)], (x, 0, .95), None, 20), turned(M, 'pane2', [(0, 0), (.06 * s, .01), (.1 * s, .06 * s), (.1 * s, .11 * s), (.05 * s, .17 * s), (.02, .2 * s), (.02, .3 * s), (.028, .31 * s), (0, .31 * s)], (x, 0, 1.15), None, 28)] + [pipe(M, 'iron', [(x + .09 * math.cos(a), .09 * math.sin(a), .95), (x + .07 * math.cos(a), .07 * math.sin(a), 1.15)], .005) for a in (0, 2.1, 4.2)]
    P.append(C.tube('co', [(-.85, 0, 1.44), (-.8, 0, 1.52), (-.68, 0, 1.5)] + [(-.62 + .07 * math.cos(.7 * k) + .004 * k, .07 * math.sin(.7 * k), 1.48 - .008 * k) for k in range(18)] + [(-.5, 0, 1.40)], radius=.008, mat=M['bras'], res=4, bevel_res=2))
    P += [box(M, 'dst', (.5, .4, .1), (.15, .1, 1.0), .015, 2)] + [turned(M, 'pane2', [(0, 0), (.035, 0), (.035, .32), (0, .32)], (.0 + .15 * k, .1, 1.06), None, 18) for k in range(3)] + [turned(M, 'bras', [(0, 0), (.045, 0), (.045, .025), (.02, .05), (0, .05)], (.15 * k, .1, z), None, 18) for k in range(3) for z in (1.05, 1.375)] + [C.tube('cl', [(.05 * math.cos(1.1 * j) + .15 * k, .1 + .05 * math.sin(1.1 * j), 1.08 + .0055 * j) for j in range(50)], radius=.006, mat=M['bras'], res=2, bevel_res=1) for k in range(3)]
    P += [box(M, 'bk2', (.44, .3, .02), (.6, -.25, .962), .004, 1)] + [C.loft('pg', [[(.6 + s * .21 * k / 8, y, .975 + .03 * math.sin(math.pi * min(1, k / 8 * .9 + .12))) for k in range(9)][::s] for y in (-.385, -.115)], M['page'], closed=False) for s in (-1, 1)] + [box(M, 'inkb', (.13, .003, .001), (.6 + s * .11, -.35 + .03 * j, 1.0035), 0, 1) for s in (-1, 1) for j in range(7)]
    P += [box(M, 'iron', (.16, .12, .07), (1.05, 0, .985), .012, 2), box(M, 'iron', (.03, .12, .12), (1.0, 0, 1.07), .006, 1), box(M, 'iron', (.03, .12, .12), (1.12, 0, 1.07), .006, 1), pipe(M, 'iron', [(1.14, 0, 1.06), (1.25, 0, 1.06)], .01)]
    P += [turned(M, 'steel', [(.075, 0), (.06, .06), (.047, .13), (.05, .16), (0, .17)], (1.06, 0, 1.06), None, 20), C.softbox('hd', (.1, .05, .1), radius=.02, step=.015, mat=M['steel'], loc=(1.06, 0, 1.27))] + [C.tube('fg', [(1.022 + .025 * k, 0, 1.31), (1.018 + .027 * k, -.01, 1.36), (1.02 + .027 * k, -.045, 1.385)], radius=.011, mat=M['steel'], res=4, bevel_res=2) for k in range(4)] + [C.tube('th', [(1.11, -.01, 1.25), (1.14, -.035, 1.29), (1.13, -.06, 1.32)], radius=.012, mat=M['steel'], res=4, bevel_res=2)]
    return E(P, "Doom's workbench", dir=(-.4, -1, .4))


def cx_ward():
    """a gothic wardrobe 1.8 m wide; back on y .3"""
    M, P = Lz(), []
    P += [box(M, 'dko', (1.8, .6, .14), (0, 0, .07), .02, 2), box(M, 'dko', (1.7, .54, 2.2), (0, .01, 1.24), .012, 2), box(M, 'dko', (1.86, .64, .12), (0, 0, 2.4), .03, 3)] + [at(o, (0, -.2, 2.46)) for x in (-.8, 0, .8) for o in spirelet(M, (x, 0, 0), .55, .1, 'dko')]
    for s in (-1, 1):
        P += [box(M, 'dko', (.8, .03, 2.05), (s * .41, -.275, 1.24), .008, 2), archivolt(M, 'gild', s * .41, .6, 1.72, 'gothic', -.292, .02, .02, n=12, jamb=.35), pipe(M, 'gild', [(s * .41 - .3, -.297, .35), (s * .41 + .3, -.297, .35)], .01), turned(M, 'bras', [(0, 0), (.02, 0), (.014, .02), (.024, .035), (0, .045)], (s * .06, -.29, 1.2), RX(90), 14)]
        P += [box(M, 'iron', (.2, .008, .035), (s * .7, -.293, z), .003, 1) for z in (.5, 1.3, 2.05)] + arms(M, .13, (s * .41, -.291, 1.70))
    return E(P, 'a gothic wardrobe', dir=(-.5, -1, .25))


def cx_hammer():
    """a smith's hammer: the grip's middle on the origin, the shaft along +Z, the head's face toward -Y"""
    M, P = Lz(), []
    P += [turned(M, 'dko', [(0, -.075), (.014, -.075), (.0165, -.06), (.0145, .02), (.0125, .16), (.0145, .255), (0, .256)], (0, 0, 0), None, 20), box(M, 'dst', (.05, .125, .05), (0, 0, .235), .009, 3), at(turned(M, 'steel', [(0, 0), (.026, 0), (.0275, .004), (.025, .014), (0, .015)], (0, 0, 0), None, 24), (0, -.0745, .235), RX(-90)), box(M, 'iron', (.054, .016, .054), (0, .02, .235), .002, 1)]
    return E(P, "a smith's hammer", dir=(-1, -.6, .5))


def cx_billet():
    """a blade in work: 62 cm, its tang on the origin, along -Y, flat side up; the glowing part is its own material (cx_heat) so the game can set the heat"""
    M, P = Lz(), []
    S = [(0, .009, .006), (.10, .010, .006), (.115, .021, .0045), (.40, .020, .0042), (.55, .015, .0036), (.62, .0015, .0015)]
    def ring(y, w, h): return [(-w, -y, 0), (-w * .5, -y, h), (w * .5, -y, h), (w, -y, 0), (w * .5, -y, -h), (-w * .5, -y, -h)]
    P += [C.loft('tang', [ring(*q) for q in S[:3]], M['dst'], cap_start=True, cap_end=True, smooth=False), C.loft('hot', [ring(*q) for q in S[2:]], M['heat'], cap_start=True, cap_end=True, smooth=False)]
    P += [pipe(M, 'iron', [(q * .012, .42, .0), (q * .020, .22, .0), (q * .006, .08, 0), (q * .012, -.05, 0)], .006) for q in (-1, 1)]
    return E(P, 'a blade in the tongs', dir=(-1, -.6, .7))


def cx_goblet():
    """a gilt goblet, 17 cm, wine in it; the stem's middle on the origin"""
    M = Lz(); return E([turned(M, 'gild', [(0, -.055), (.036, -.055), (.037, -.051), (.012, -.042), (.007, -.02), (.011, 0), (.007, .012), (.016, .028), (.036, .055), (.041, .085), (.0385, .112), (.0365, .112), (.038, .085), (.033, .056), (0, .034)], (0, 0, 0), None, 32), turned(M, 'wine', [(0, .096), (.0375, .096)], (0, 0, 0), None, 32), turned(M, 'gild', [(.0415, .083), (.0435, .086), (.0415, .089)], (0, 0, 0), None, 32)], 'goblet', dir=(-.5, -1, .5))


def cx_ctable():
    """the chess table: a round oak top 84 cm across at 72 cm, a turned pedestal, three carved feet"""
    M, P = Lz(), []
    P += [turned(M, 'dko', [(0, .684), (.385, .684), (.412, .690), (.420, .702), (.414, .714), (.400, .720), (0, .720)], (0, 0, 0), None, 64), turned(M, 'gild', [(.402, .7203), (.392, .7212), (.382, .7203)], (0, 0, 0), None, 64), turned(M, 'dko', [(.16, .684), (.15, .665), (.06, .64), (.05, .60), (.085, .53), (.095, .46), (.07, .37), (.045, .33), (.06, .30), (.105, .27), (.11, .22), (.07, .18), (0, .17)], (0, 0, 0), None, 40)]
    for a in (90, 210, 330):
        c, q = math.cos(math.radians(a)), math.sin(math.radians(a)); P.append(C.loft('ft', [[(r * c - q * w * u, r * q + c * w * u, z + h * v) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for r, z, w, h in ((.04, .23, .035, .045), (.14, .20, .032, .04), (.24, .11, .028, .034), (.32, .045, .028, .028), (.37, .032, .034, .032))], M['dko'], cap_start=True, cap_end=True)); P.append(turned(M, 'gild', [(0, 0), (.02, .004), (.02, .016), (0, .02)], (.35 * c, .35 * q, .06), None, 12))
    return E(P, 'the chess table', dir=(-.5, -1, .5))


def cx_board():
    """Doom's chessboard, 8 x 6 cm squares, ebony and ivory in a gilt frame; its middle on the origin, the squares' top at z .032"""
    M, P = Lz(), []
    P += [box(M, 'dko', (.60, .60, .028), (0, 0, .014), .006, 2), box(M, 'gild', (.496, .496, .003), (0, 0, .0295), .001, 1)]
    P += [box(M, 'ivor' if (i + j) % 2 else 'ebon', (.0597, .0597, .004), (-.21 + .06 * i, -.21 + .06 * j, .030), .0006, 1) for i in range(8) for j in range(8)]
    P += [turned(M, 'gild', [(0, 0), (.016, 0), (.018, .006), (.01, .014), (0, .016)], (a * .278, b * .278, .027), None, 16) for a in (-1, 1) for b in (-1, 1)]
    return E(P, "Doom's chessboard", dir=(-.5, -1, .9))


def piece(k, col):
    """one chess piece, turned, on a felted foot; the knight is a carved horse's head facing -Y"""
    def f():
        M, P = Lz(), []; m = 'ivor' if col == 'w' else 'ebon'; H = {'p': .050, 'r': .056, 'n': .064, 'b': .070, 'q': .082, 'k': .094}[k]; r = {'p': .0165, 'r': .0195, 'n': .0195, 'b': .0195, 'q': .0215, 'k': .022}[k]
        foot = [(0, 0), (r * .96, 0), (r, .002), (r, .006), (r * .86, .0085), (r * .90, .0105), (r * .72, .014)]
        T = lambda pr, mm=m: turned(M, mm, pr, (0, 0, 0), None, 36)
        P.append(turned(M, 'gild', [(r * .90, .0095), (r * .93, .0102), (r * .90, .0109)], (0, 0, 0), None, 36))
        if k == 'p': P.append(T(foot + [(r * .42, .022), (r * .34, .030), (r * .60, .0335), (r * .62, .035), (r * .36, .0365), (.0085, .040), (.0098, .0445), (.0080, .0485), (0, .051)]))
        if k == 'r':
            P.append(T(foot + [(r * .52, .022), (r * .48, .038), (r * .74, .042), (r * .76, .046), (r * .76, .050), (r * .5, .050), (r * .5, .047), (0, .047)])); P += [at(box(M, m, (.0062, .0062, .007), (0, 0, 0), .0008, 1), (r * .63 * math.cos(a), r * .63 * math.sin(a), .0525), RZ(math.degrees(a))) for a in [TAU * j / 6 for j in range(6)]]
        if k == 'b': P.append(T(foot + [(r * .42, .024), (r * .32, .040), (r * .64, .0435), (r * .64, .0452), (r * .36, .047), (.0098, .053), (.0088, .0595), (.0040, .0655), (.0014, .067), (.0032, .069), (.0024, .0715), (0, .0725)])); P.append(at(box(M, 'soot', (.022, .0016, .010), (0, 0, 0), 0, 1), (0, -.0062, .0592), RX(38)))
        if k == 'q':
            P.append(T(foot + [(r * .46, .026), (r * .34, .050), (r * .66, .0545), (r * .66, .0565), (r * .38, .0585), (r * .46, .066), (r * .64, .0735), (r * .52, .0735), (0, .070)])); P += [turned(M, 'gild', [(0, 0), (.0021, .001), (.0021, .003), (0, .0042)], (r * .59 * math.cos(a), r * .59 * math.sin(a), .0732), None, 10) for a in [TAU * j / 9 for j in range(9)]]; P.append(turned(M, 'gild', [(0, .070), (.006, .073), (.0036, .0775), (.0044, .080), (0, .0835)], (0, 0, 0), None, 20))
        if k == 'k': P.append(T(foot + [(r * .48, .028), (r * .36, .056), (r * .68, .061), (r * .68, .063), (r * .40, .065), (r * .50, .0735), (r * .62, .080), (r * .40, .083), (0, .0845)])); P += [box(M, 'gild', (.0036, .0030, .014), (0, 0, .0905), .0006, 1), box(M, 'gild', (.0105, .0030, .0036), (0, 0, .0915), .0006, 1)]
        if k == 'n':
            P.append(T(foot + [(r * .66, .017), (r * .60, .020), (0, .021)]))
            S = [(.0195, .004, .0088, .0125), (.028, .0048, .0078, .0118), (.037, .0042, .0068, .0108), (.045, .0014, .0060, .0100), (.0515, -.0022, .0056, .0088), (.0570, -.0050, .0050, .0072)]   # the neck, swept back then over
            P.append(C.loft('nk', [[(w * math.cos(t), y + d * math.sin(t), z) for t in [TAU * i / 16 for i in range(16)]] for z, y, w, d in S], M[m], cap_start=True, cap_end=True))
            hd = [(.0, .0052, .0062), (.006, .0054, .0064), (.012, .0044, .0050), (.018, .0036, .0040), (.0225, .0036, .0038), (.0245, .0022, .0024)]   # the head, down and forward
            G = [C.loft('hd', [[(w * math.cos(t), -y, d * math.sin(t)) for t in [TAU * i / 14 for i in range(14)]] for y, w, d in hd], M[m], cap_start=True, cap_end=True)]; P += [at(o, (0, -.0035, .0545), RX(32)) for o in G]
            P += [at(turned(M, m, [(.0018, 0), (.0016, .003), (0, .0075)], (0, 0, 0), None, 8), (q * .0030, -.0015, .0585), RX(-8)) for q in (-1, 1)] + [turned(M, 'gild', [(0, 0), (.0011, .0003), (0, .0009)], (q * .0050, -.0085, .0525), RY(q * 90), 8) for q in (-1, 1)]
            P += [C.softbox('mn', (.0032, .0060, .0090), radius=.0014, step=.0016, mat=M[m], loc=(0, .0118 - .0022 * i + (.0012 if i < 2 else 0), .028 + .0072 * i)) for i in range(5)]
        return E(P, f'chess: {k} {col}', dir=(-.6, -1, .4))
    return f


BUILDERS = {k: v for k, v in globals().items() if k.startswith('cx_') and callable(v)}
BUILDERS.update({'cx_stand_' + k: stand(k) for k in ('cross', 'iron', 'ash', 'bell', 'crown')})
BUILDERS.update({'cx_chess_%s%s' % (k, c): piece(k, c) for k in 'pnbrqk' for c in 'wb'})
if __name__ == '__main__':
    C.run(BUILDERS)
