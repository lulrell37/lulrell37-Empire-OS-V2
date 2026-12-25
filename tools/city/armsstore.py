"""Empire Arms, the gun store and range (owner, 2026-12-22). A low brick works turned shop: steel windows with bars, a blackened canopy, a lit sign.
    .tools/blender.sh -b -t 3 --python tools/city/armsstore.py -- ea_store
The front faces -Y (the game's +Z); origin = the middle at ground level. Inside: src/armoryIn.js, tools/interiors/armory.py.
"""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import dealer as DL
from dealer import K, F, C, ST, box, at, flat, glow, letters, RX, RY, RZ, TAU, Matrix, Vector, acunit, bake
W, D, H = 22.6, 22.6, 5.6
F.Lazy.MAKE.update({
    'eabrick': lambda: C.pbr('ea_brick', asset='Bricks102', tint=(.17, .10, .078), mix=.45, rough=.9, normal=1.4),
    'eabase': lambda: C.pbr('ea_base', asset='Concrete034', tint=(.20, .20, .205), mix=.7, rough=.85, normal=.9),
    'eacap': lambda: C.pbr('ea_cap', asset='Concrete034', tint=(.46, .45, .42), mix=.6, rough=.8, normal=.8),
    'eablack': lambda: C.pbr('ea_black_steel', asset='Metal032', tint=(.035, .037, .04), mix=.9, rough=.45, metal=.6, normal=.5),
    'eadoor': lambda: C.pbr('ea_door', asset='Wood051', tint=(.15, .085, .045), mix=.6, rough=.45, normal=.7),
    'eayard': lambda: C.pbr('ea_yard', asset='Concrete034', tint=(.42, .415, .40), mix=.6, rough=.88, normal=.9),
    'eabrass': lambda: flat('ea_brass', (.72, .52, .24), .28, metal=.95),
})


def pier(q, x, y, w=.62, d=.5):
    q('eabrick', (w, d, H + .1), (x, y, H / 2 + .05), .012, 1.1)
    q('eabase', (w + .1, d + .1, .62), (x, y, .31), .02, 1.0)
    q('eacap', (w + .12, d + .12, .16), (x, y, H + .16), .02, 1.0)


def window(M, P, q, x, y, w, z0, z1, T=None):
    """a deep steel window: brick reveal, cill, glazing bars, a round-bar grille in front"""
    g = lambda m, s, l, b=.004, uv=.8: ST.add(m, s, l, b, T or Matrix(), uv)
    h, zc = z1 - z0, (z0 + z1) / 2
    g('dark', (w, .03, h), (x, y + .30, zc), 0)
    g('eabase', (w + .3, .42, .11), (x, y - .02, z0 - .055), .015)
    g('eablack', (w + .24, .16, .22), (x, y + .0, z1 + .10), .01)
    for i in range(5):
        g('eablack', (.05 if i in (0, 4) else .028, .07, h), (x - w / 2 + i * w / 4, y + .16, zc))
    for k in range(4):
        g('eablack', (w, .06, .05 if k in (0, 3) else .026), (x, y + .16, z0 + k * h / 3))
    g('clear', (w - .04, .012, h - .04), (x, y + .17, zc), 0)
    n = round(w / .13)
    for i in range(n + 1):
        g('eablack', (.016, .016, h + .06), (x - w / 2 + .02 + i * (w - .04) / n, y - .03, zc), .006)
    for k in range(3):
        g('eablack', (w + .06, .03, .012), (x, y - .03, z0 + .12 + k * (h - .24) / 2), .003)


def store():
    ST.by.clear()
    M, P = F.Lazy(), []
    q = lambda m, s, l, b=.01, uv=1.0: ST.add(m, s, l, b, Matrix(), uv)
    yf = -D / 2
    q('eabase', (W + .2, D + .2, .14), (0, 0, .07), .02)
    # the four walls, the front one with its openings left out
    opens = [(-7.3, 3.6, 1.0, 3.5), (0, 3.4, .0, 3.1), (7.3, 3.6, 1.0, 3.5)]
    xs = sorted([-W / 2, W / 2] + [v for x, w, *_ in opens for v in (x - w / 2, x + w / 2)])
    for a, b in zip(xs[::2], xs[1::2]):
        q('eabrick', (b - a, .36, H), ((a + b) / 2, yf + .18, H / 2), 0, 1.1)
        q('eabase', (b - a + .02, .44, .55), ((a + b) / 2, yf + .18, .28), .015)
    for x, w, z0, z1 in opens:
        q('eabrick', (w, .36, H - z1), (x, yf + .18, (H + z1) / 2), 0, 1.1)
        if z0:
            q('eabrick', (w, .36, z0), (x, yf + .18, z0 / 2), 0, 1.1)
            q('eabase', (w, .44, .55), (x, yf + .18, .28), .015)
            window(M, P, q, x, yf, w - .02, z0, z1)
    for T, L, wins in ((Matrix.Translation((-W / 2, 0, 0)) @ RZ(-90), D, (-6.6, -2.2)), (Matrix.Translation((W / 2, 0, 0)) @ RZ(90), D, (2.2, 6.6)), (Matrix.Translation((0, D / 2, 0)) @ RZ(180), W, ())):
        ST.add('eabrick', (L, .36, H), (0, .18, H / 2), 0, T, 1.1)
        ST.add('eabase', (L + .04, .44, .55), (0, .18, .28), .015, T, 1.0)
        for i in range(6):
            x = -L / 2 + .4 + i * (L - .8) / 5
            ST.add('eabrick', (.62, .16, H), (x, -.07, H / 2), .01, T, 1.1)
            ST.add('eabase', (.7, .22, .55), (x, -.07, .28), .015, T, 1.0)
        for x in wins:                                 # high strips of glass along the shop, none by the range
            ST.add('dark', (2.6, .02, .7), (x, -.005, 3.6), 0, T)
            ST.add('eabase', (2.8, .2, .08), (x, -.06, 3.2), .01, T)
            ST.add('eablack', (2.8, .12, .14), (x, -.04, 4.02), .008, T)
            ST.add('clear', (2.6, .01, .7), (x, -.03, 3.6), 0, T)
            for i in range(20):
                ST.add('eablack', (.016, .016, .74), (x - 1.27 + i * .1337, -.07, 3.6), .006, T)
    for x in (-W / 2 + .25, -4.6, -2.35, 2.35, 4.6, W / 2 - .25):
        pier(q, x, yf + .04)
    # corbelled courses, the parapet with its stone cap
    for k, (o, h) in enumerate(((.05, .10), (.10, .10), (.15, .10))):
        q('eabrick', (W + 2 * o, .4, h), (0, yf + .18 - o, H - .62 + k * .11), .006, 1.1)
    for i in range(58):
        q('eabrick', (.11, .12, .16), (-W / 2 + .3 + i * (W - .6) / 57, yf - .10, H - .82), .006, 1.1)
    for sx, sy, x, y in ((W + .3, .5, 0, yf + .16), (W + .3, .5, 0, D / 2 - .16), (.5, D, -W / 2 + .16, 0), (.5, D, W / 2 - .16, 0)):
        q('eabrick', (sx - .1, sy - .1, .7), (x, y, H + .3), .0, 1.1)
        q('eacap', (sx + .06, sy + .06, .13), (x, y, H + .71), .025)
    q('tar' if 'tar' in F.Lazy.MAKE else 'eabase', (W - .6, D - .6, .1), (0, 0, H + .02), 0, 2.0)
    # the way in: a recess, double doors in oak with long brass pulls, a glazed light over, a mat
    q('dark', (3.4, .04, 3.1), (0, yf + 1.02, 1.55), 0)
    for s in (-1, 1):
        q('eabrick', (.1, .8, 3.1), (s * 1.70, yf + .6, 1.55), 0, 1.1)
        x = s * .72
        q('eadoor', (1.38, .07, 2.42), (x, yf + .92, 1.36), .006, .7)
        for k in range(3):
            q('eadoor', (1.06, .03, .56), (x, yf + .876, .52 + k * .74), .012, .6)
        q('eablack', (1.38, .02, .22), (x, yf + .872, .27), .002)
        P.append(C.tube('pull', [(s * .14, yf + .86, .9), (s * .14, yf + .79, .93), (s * .14, yf + .79, 1.95), (s * .14, yf + .86, 1.98)], radius=.017, mat=M['eabrass'], res=4, bevel_res=3))
        q('eablack', (.09, .12, 3.0), (s * 1.48, yf + .90, 1.6), .006)
        # lanterns beside the door
        q('eablack', (.05, .22, .05), (s * 2.35, yf - .32, 2.62), .006)
        q('eablack', (.2, .2, .04), (s * 2.35, yf - .46, 2.60), .008)
        P.append(C.lathe('lamp', [(0, 0), (.062, 0), (.075, .05), (.075, .27), (.06, .30), (0, .30)], segs=28, mat=M['dlgoldlit']))
        P[-1].location = (s * 2.35, yf - .46, 2.26)
        for a in range(6):
            q('eablack', (.012, .012, .34), (s * 2.35 + .092 * math.cos(a * TAU / 6), yf - .46 + .092 * math.sin(a * TAU / 6), 2.42), .003)
        q('eablack', (.2, .2, .03), (s * 2.35, yf - .46, 2.24), .008)
    q('eablack', (3.0, .12, .08), (0, yf + .90, 2.62), .006)
    q('clear', (2.9, .012, .40), (0, yf + .92, 2.86), 0)
    q('dlgoldlit', (2.8, .02, .02), (0, yf + .98, 3.02), .003)
    q('rubber' if 'rubber' in F.Lazy.MAKE else 'eablack', (2.6, .8, .02), (0, yf + .4, .15), .004)
    # the canopy on its rods, the sign over it
    q('eablack', (6.2, 1.7, .12), (0, yf - .78, 3.36), .012)
    q('eablack', (6.3, .06, .34), (0, yf - 1.64, 3.40), .008)
    for s in (-1, 1):
        q('eablack', (.06, 1.7, .34), (s * 3.12, yf - .80, 3.40), .008)
        for x in (1.1, 2.8):
            P.append(C.poly_tube('rod', [(s * x, yf - 1.5, 3.42), (s * x, yf + .02, 4.55)], .013, M['eablack'], closed=False))
    for i in range(6):
        P.append(C.lathe('dl', [(0, 0), (.07, 0), (.085, .012), (.085, .04)], segs=20, mat=M['dlstrip']))
        P[-1].location = (-2.5 + i, yf - .8, 3.285)
    q('eablack', (11.4, .10, 1.25), (0, yf - .22, 4.52), .012)
    for z in (3.93, 5.11):
        q('eabrass', (11.2, .03, .03), (0, yf - .285, z), .004)
    P.append(letters('EMPIRE ARMS', .74, M['lightbox'], (0, yf - .285, 4.62), depth=.05, bevel=.01, spacing=1.16))
    P.append(letters('GUNS     RANGE     GUNSMITH', .20, M['dlgold'], (0, yf - .285, 4.08), depth=.02, bevel=.004, spacing=1.3))
    # a blade sign on the corner: a target, its rings lit
    q('eablack', (.12, 1.1, .1), (-W / 2 + .3, yf - .55, 5.0), .01)
    for r0, m in ((.62, 'dlredlit'), (.40, 'lightbox'), (.17, 'dlredlit')):
        o = C.lathe('disc', [(0, -.10 - (.62 - r0) * .05), (r0, -.10 - (.62 - r0) * .05), (r0 + .012, 0), (r0, .10 + (.62 - r0) * .05), (0, .10 + (.62 - r0) * .05)], segs=64, mat=M[m])
        o.data.transform(Matrix.Translation((-W / 2 + .3, yf - .62, 4.28)) @ RY(90))
        P.append(o)
    # the forecourt, bollards, the plant and the range's big extract on the roof, downpipes, meters
    n, m = 9, 4
    for i in range(n):
        for j in range(m):
            q('eayard', (W / n - .02, 9.0 / m - .02, .07), (-W / 2 + (i + .5) * W / n, yf - .12 - (j + .5) * 9.0 / m, .0), .006, .6)
    for x in (-9.6, -7.3, -5.0, 5.0, 7.3, 9.6):
        P.append(C.lathe('bol', [(0, 0), (.10, 0), (.10, .84), (.092, .90), (.05, .95), (0, .96)], segs=28, mat=M['eablack']))
        P[-1].location = (x, yf - 1.5, .03)
        P.append(C.lathe('band', [(.1015, .70), (.1015, .78)], segs=28, mat=M['eabrass'], cap=False))
        P[-1].location = (x, yf - 1.5, .03)
    for x, y in ((-6, 3), (-6, 7)):
        acunit(M, P, x, y, H + .08)
    q('zinc', (2.2, 5.5, 1.3), (4.5, 6.2, H + .75), .03)
    for k in range(3):
        P.append(C.lathe('fan', [(0, 0), (.42, 0), (.46, .12), (.40, .40), (.5, .62), (.47, .64), (.37, .42), (0, .36)], segs=40, mat=M['zinc']))
        P[-1].location = (4.5, 4.4 + k * 1.8, H + 1.4)
    P.append(C.tube('duct', [(3.4, 8.0, H + .7), (1.8, 8.0, H + .7), (1.3, 8.0, H + .5), (1.3, 8.0, H - .1)], radius=.26, mat=M['zinc'], res=8, bevel_res=8))
    for x, y in ((-W / 2 - .14, -6.9), (W / 2 + .14, -6.9), (-W / 2 - .14, 6.9), (W / 2 + .14, 6.9)):
        P.append(C.poly_tube('pipe', [(x, y, .1), (x, y, H - .2)], .05, M['eablack'], closed=False))
        for z in (1, 2.6, 4.2):
            q('eablack', (.16, .14, .05), (x, y, z), .004)
    back = Matrix.Translation((0, D / 2, 0)) @ RZ(180)
    ST.add('eablack', (1.2, .1, 2.2), (-6, -.05, 1.15), .012, back)
    ST.add('dlstrip', (.5, .16, .10), (-6, -.12, 2.5), .01, back)
    for k in range(3):
        ST.add('zinc', (.5, .24, .7), (4 + k * .7, -.12, 1.3), .02, back)
    return bake([p for p in P if p] + ST.build(M)), 'EMPIRE ARMS, a gun store and range', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (-.42, -1.0, .24), 'zoom': .95}


BUILD = {'ea_store': store}
if __name__ == '__main__':
    C.run(BUILD)
