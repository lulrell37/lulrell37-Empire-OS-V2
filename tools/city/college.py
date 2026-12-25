"""Collegetown: the two student blocks across College Avenue from Empire University's gate (src/universityPlan.js TOWN stands them).
Limestone ground floor of real shops, red brick flats above: ct_a four floors with stepped gables, ct_b two floors and a slate mansard.
    .tools/blender.sh -b -t 3 --python tools/city/college.py -- ct_a ct_b
Built with East Avenue's kit (rstreet.py). Fronts face -Y, origin = the middle of the front wall on the ground, the building runs back in +Y.
"""
import os, sys, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import rstreet as RS
from rstreet import C, F, K, ST, W, at, flat, letters, pipe, RX, RZ, R
import latveria as LV
C.MAX_BYTES = 16 * 1024 * 1024


def pbr(name, asset, tint, mix, rough, normal=1.0):
    return lambda: C.pbr(name, asset=asset, tint=tint, mix=mix, rough=rough, normal=normal, size=1024, nsize=1024)


F.Lazy.MAKE.update({
    'col': pbr('ct_brick', 'Bricks101', (0.36, 0.165, 0.115), 0.5, 0.88, 1.1),
    'cast': pbr('ct_brick', 'Bricks101', (0.36, 0.165, 0.115), 0.5, 0.88, 1.1),
    'pale': pbr('ct_limestone', 'Travertine009', (0.66, 0.60, 0.50), 0.72, 0.85, 0.8),
    'slate': pbr('ct_slate', 'RoofingTiles003', (0.25, 0.265, 0.295), 0.8, 0.65, 1.1),
    'crimson': lambda: C.pbr('canvas_ct_crimson', asset='Fabric026', tint=(0.25, 0.022, 0.035), mix=0.92, rough=0.88, normal=0.7, size=1024, nsize=1024),
    'navy': lambda: C.pbr('canvas_ct_navy', asset='Fabric026', tint=(0.028, 0.05, 0.13), mix=0.92, rough=0.88, normal=0.7, size=1024, nsize=1024),
})
RS.SCAN.update({'col': 1.5, 'cast': 1.5, 'pale': 2.2})


def coping(w, L, z, gable=()):
    """a stone cornice, the brick parapet on it, and stepped gables over the bays named"""
    k = round(L / 2.4)
    for i in range(k):
        x, l = -L / 2 + L * (i + .5) / k, L / k - .01
        w.b('pale', (l, .75, .24), (x, .16, z + .12), .02, own=True)
        w.b('pale', (l, .95, .14), (x, .13, z + .31), .02, own=True)
        w.b('col', (l, .35, .7), (x, .30, z + .73), .008, own=True)
        w.b('pale', (l, .48, .10), (x, .30, z + 1.13), .012, own=True)
    for u, wd in gable:
        for n in range(4):
            ww = wd * (1 - n * .22)
            w.b('col', (ww, .42, .8), (u, .28, z + 1.18 + .4 + n * .8), .008, own=True)
            for q in (-1, 1):
                w.b('pale', (wd * .11 + .1, .56, .09), (u + q * (ww / 2 - wd * .055), .28, z + 1.18 + (n + 1) * .8 + .04), .012, own=True)
        w.b('pale', (wd * .34 + .1, .56, .12), (u, .28, z + 4.44), .015, own=True)
        w.b('pale', (.9, .1, .9), (u, .06, z + 2.6), .03, own=True)
        w.put(letters('1927', .24, w.M['brz'], (u, .0, z + 2.6), depth=.012, bevel=.003, spacing=1.05))


def block(L, D, nf, kinds, names, lobby, canvas, mansard):
    ST.by.clear()
    RS.GOODS.clear()
    R.seed(int(L * 10) + nf)
    M, P = F.Lazy(), []
    M['canvas'] = M[canvas]
    G, cw, dp, fh = 4.9, 1.15, 1.0, 3.35
    f, b = W(M, P, (0, 0, 0), 0), W(M, P, (0, D, 0), 180)
    s, n = W(M, P, (-L / 2, D / 2, 0), -90), W(M, P, (L / 2, D / 2, 0), 90)
    k = len(kinds)
    us = [-L / 2 + cw / 2 + (L - cw) * i / k for i in range(k + 1)]
    vs = [-D / 2 + cw / 2 + (D - cw) * i / 3 for i in range(4)]
    for i, u in enumerate(us):
        RS.column(f, u, cw, cw if i in (0, k) else dp, G, m='pale')
        RS.sconce(f, u, 3.3)
    RS.lintel(f, L, G, us, m='pale')
    for i, kind in enumerate(kinds):
        m, wd = (us[i] + us[i + 1]) / 2, us[i + 1] - us[i] - cw
        RS.shop(f, m, wd, dp - .12, G, kind)
        if kind == 'lobby':
            f.b('brz', (wd + .5, 1.5, .14), (m, -.75, 3.3), .015)
            f.b('shoplight', (wd - .4, .12, .02), (m, -.85, 3.22), 0)
            for q in (-1, 1):
                f.put(pipe(M, 'brz', [(m + q * 1.3, -1.3, 3.36), (m + q * 1.3, 0, 4.35)], .018))
            f.put(letters(lobby, .22, M['letters'], (m, -1.52, 3.5), depth=.02, bevel=.004, spacing=1.08))
        else:
            RS.awning(f, m, wd + .3, 4.1, drop=.9, out=1.3)
            f.b('brz', (wd + .3, .09, .56), (m, -.05, G - .19), .012)      # a sign board: the names read from across the avenue
            f.put(letters(names[i], min(.36, (wd + .1) / (len(names[i]) * .74)), M['letters'], (m, -.1, G - .19), depth=.016, bevel=.004, spacing=1.06))
    for w, vv in ((s, vs), (n, vs)):
        for u in vv:
            RS.column(w, u, cw, .6, G, m='pale')
        RS.lintel(w, D, G, vv, dp=.6, m='pale')
        for a, c in zip(vv, vv[1:]):
            m, wd = (a + c) / 2, c - a - cw
            w.b('col', (wd, .4, .9), (m, .45, .45), .01, own=True)
            for q in (-1, 1):
                w.win(m + q * wd / 4, wd / 2, .9, 3.2, .45, True, sash=False, sill=None, lit=.7)
            w.b('col', (wd, .4, G - .42 - 4.1), (m, .45, (G - .42 + 4.1) / 2), .01, own=True)
    z = G + .27
    top = RS.upper(f, us, cw, z, nf, fh, bal=False)
    RS.upper(s, vs, cw, z, nf, fh, bal=False)
    RS.upper(n, vs, cw, z, nf, fh, bal=False)
    RS.upper(b, us, cw, z, nf, fh, bal=False)
    b.b('cast', (L - .3, .3, G), (0, .3, G / 2), 0, own=True)
    for x in (-L * .3, L * .3):                          # the yard doors and a lamp over each
        b.b('shutter', (1.2, .1, 2.2), (x, .12, 1.1), .01)
        RS.sconce(b, x, 2.4, .13)
    if mansard:
        for w, LL in ((f, L), (b, L), (s, D), (n, D)):
            j = round(LL / 2.4)
            for i in range(j):
                x, l = -LL / 2 + LL * (i + .5) / j, LL / j - .01
                w.b('pale', (l, .75, .24), (x, .16, top + .12), .02, own=True)
                w.b('pale', (l, .95, .14), (x, .13, top + .31), .02, own=True)
        zb, zt, i = top + .38, top + 3.5, 1.35
        x0, x1 = -L / 2 + .05, L / 2 - .05
        y0, y1 = .05, D - .05
        a, c = [(x0, y0, zb), (x1, y0, zb), (x1, y1, zb), (x0, y1, zb)], [(x0 + i, y0 + i, zt), (x1 - i, y0 + i, zt), (x1 - i, y1 - i, zt), (x0 + i, y1 - i, zt)]
        P.append(LV.mesh(M, 'slate', [[a[q], a[(q + 1) % 4], c[(q + 1) % 4], c[q]] for q in range(4)], .9))
        f.b('roofg', (L - 2 * i, D - 2 * i, .1), (0, D / 2, zt - .02), 0)
        for w, LL in ((f, L), (b, L), (s, D), (n, D)):
            w.b('pale', (LL - 2 * i + .2, .22, .2), (0, i + .05, zt + .04), .02)
        for w, uu in ((f, us), (b, us), (s, vs), (n, vs)):
            for p, q in zip(uu, uu[1:]):                 # a dormer over every bay: stone cheeks, a window, a small pediment
                m = (p + q) / 2
                w.win(m, 1.25, zb + .45, 1.75, .30, True, sill='pale')
                for e in (-1, 1):
                    w.b('pale', (.2, 1.25, 2.1), (m + e * .72, .84, zb + 1.3), .015, own=True)
                w.b('pale', (1.85, 1.45, .16), (m, .85, zb + 2.42), .015, own=True)
                w.b('slate', (1.75, 1.35, .1), (m, .88, zb + 2.55), .02)
        crest = zt
    else:
        coping(f, L, top, [(us[0] + (us[1] - us[0]) / 2, us[1] - us[0]), (us[-1] - (us[1] - us[0]) / 2, us[1] - us[0])])
        for w, LL in ((b, L), (s, D), (n, D)):
            coping(w, LL, top)
        f.b('roofg', (L - .6, D - .6, .1), (0, D / 2, top + .35), 0)
        crest = top + .4
    for x in (-L * .36, L * .36):                        # chimneys, and the machines on the roof
        f.b('col', (1.7, .8, 2.4), (x, D * .62, crest + 1.2), .012, own=True)
        f.b('pale', (1.9, 1.0, .16), (x, D * .62, crest + 2.45), .02, own=True)
        for q in (-1, 0, 1):
            f.put(RS.turned(M, 'pot', [(0, 0), (.13, 0), (.12, .4), (.15, .42), (.15, .5), (.1, .5), (.1, .1), (0, .1)], (x + q * .5, D * .62, crest + 2.5), segs=14))
    for x, y in ((-3, D * .6), (-1.4, D * .6), (4, D * .68)):
        RS.acbox(f, x, y, crest)
    RS.goods()
    return K.bake(P + ST.build(M))


def ct_a():
    return block(27.0, 15.0, 3, ['books', 'cafe', 'lobby', 'clothes', 'home'], ['CAMPUS BOOKS', 'FIRST BELL COFFEE', None, 'VARSITY', 'DORM & DESK'], 'GATE HALL', 'crimson', False), 'Collegetown: Gate Hall, shops under four floors of student flats', {'origin': (0, 0, 0)}


def ct_b():
    return block(32.4, 14.0, 2, ['cafe', 'clothes', 'home', 'lobby', 'books', 'cafe'], ['LATE NIGHT SLICE', 'THIRD BASE SPORT', 'GOOD NEIGHBOR', None, 'USED & RARE', 'NOODLE CLUB'], 'THE AVENUE', 'navy', True), 'Collegetown: the Avenue, six shopfronts under a slate mansard', {'origin': (0, 0, 0)}


B = {'ct_a': ct_a, 'ct_b': ct_b}
if __name__ == '__main__':
    for nm in [a for a in C.args() if a in B] or list(B):
        C.reset(); C.MATS.clear(); random.seed(nm)
        objs, desc, anchors = B[nm]()
        RS.shoot(objs[0], nm, [((9, -26, 1.9), (0, 0, 6), 24), ((-7, -7, 1.8), (-3, 1, 2.4), 26), ((26, -26, 24), (0, 6, 6), 30)])
        print('TRIS', nm, C.tri_count(objs[0]))
        if 'look' not in C.args():
            C.finish(nm, objs, desc, anchors, lod_ratio=.2, render=False, extra={'_keep_origin': True})
