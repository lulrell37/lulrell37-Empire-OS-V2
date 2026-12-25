"""Dion's two houses downtown, outside (owner, 2026-12-25: "finish the city, we need record lable and strp club"): the Velvet Crown, the biggest club in
the city, and Lyman Records.
    .tools/blender.sh -b -t 3 --python tools/city/night.py -- nt_crown nt_label
The front faces -Y (the game's +Z); origin = the middle at ground level. Doors and windows stand where src/nightIn.js has them. Inside:
src/nightIn.js, furniture tools/interiors/night_in.py. Posters and signs carry names only, never a figure.
"""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import dealer as DL
from dealer import K, F, C, ST, box, at, flat, glow, letters, RX, RY, RZ, TAU, Matrix, Vector, acunit, bake
FN = os.path.join(HERE, 'fonts')
SCRIPT, DECO = os.path.join(FN, 'Pacifico-Regular.ttf'), os.path.join(FN, 'PoiretOne-Regular.ttf')
F.Lazy.MAKE.update({
    'nstone': lambda: C.pbr('nt_black_stone', asset='Marble016', tint=(.05, .048, .055), mix=.6, rough=.16, normal=.2),
    'nbrick': lambda: C.pbr('nt_brick', asset='Bricks102', tint=(.085, .06, .066), mix=.5, rough=.85, normal=1.5),
    'nplum': lambda: C.pbr('nt_plum_tile', asset='Tiles108', tint=(.12, .02, .07), mix=.7, rough=.14, normal=.5),
    'nbronze': lambda: C.pbr('nt_bronze', asset='Metal032', tint=(.17, .11, .055), mix=.85, rough=.36, metal=.85, normal=.4),
    'nbrass': lambda: flat('nt_brass', (.76, .54, .24), .2, metal=.97),
    'nblack': lambda: C.pbr('nt_black_steel', asset='Metal032', tint=(.03, .03, .034), mix=.9, rough=.42, metal=.6, normal=.4),
    'nlime': lambda: C.pbr('nt_limestone', asset='Concrete034', tint=(.70, .655, .57), mix=.4, rough=.8, normal=.6),
    'nlimed': lambda: C.pbr('nt_limestone_dark', asset='Concrete034', tint=(.33, .31, .285), mix=.5, rough=.75, normal=.7),
    'nwalnut': lambda: C.pbr('nt_walnut', asset='Wood051', tint=(.21, .115, .06), mix=.55, rough=.4, normal=.6),
    'ncarpet': lambda: C.pbr('nt_red_carpet', asset='Fabric026', tint=(.36, .012, .03), mix=.8, rough=.95, normal=.9),
    'nroof': lambda: C.pbr('nt_roof', asset='Concrete034', tint=(.13, .13, .135), mix=.7, rough=.95, normal=.8),
    'nvinyl': lambda: flat('nt_vinyl', (.012, .012, .014), .22, coat=.7),
    'npink': lambda: glow('neon_rose', (1.0, .45, .72), (1.0, .10, .42), 3.4), 'nviolet': lambda: glow('neon_violet', (.78, .55, 1.0), (.42, .12, 1.0), 3.2),
    'nboard': lambda: glow('crown_board', (.90, .85, .74), (1.0, .80, .50), .34),   # the letter boards: lit, dim enough to read
    'ngold': lambda: glow('neon_gold', (1.0, .86, .55), (1.0, .60, .16), 3.2), 'nbulb': lambda: glow('lit_bulb', (1.0, .90, .70), (1.0, .72, .38), 3.0),
    'nroom': lambda: glow('hill_room', (.16, .12, .09), (1.0, .72, .42), .9),
})


def walls4(q, W, D, H, m, base, uv=1.0, front=True, bh=.6):
    """back and sides (and the front as one piece where nothing opens in it)"""
    for x in (-1, 1):
        q(m, (.4, D, H), (x * (W / 2 - .2), 0, H / 2), 0, uv)
        q(base, (.5, D + .1, bh), (x * (W / 2 - .2), 0, bh / 2), .02, uv)
    q(m, (W, .4, H), (0, D / 2 - .2, H / 2), 0, uv)
    q(base, (W + .1, .5, bh), (0, D / 2 - .2, bh / 2), .02, uv)


def open_wall(q, W, yf, z0, z1, m, opens, uv=1.0, t=.4):
    """the front wall between two heights with its openings (x, w, a, b) left out"""
    xs = sorted([-W / 2, W / 2] + [v for x, w, *_ in opens for v in (x - w / 2, x + w / 2)])
    for a, b in zip(xs[::2], xs[1::2]):
        if b - a > .01:
            q(m, (b - a, t, z1 - z0), ((a + b) / 2, yf + t / 2, (z0 + z1) / 2), 0, uv)
    for x, w, a, b in opens:
        if a - z0 > .01:
            q(m, (w, t, a - z0), (x, yf + t / 2, (a + z0) / 2), 0, uv)
        if z1 - b > .01:
            q(m, (w, t, z1 - b), (x, yf + t / 2, (b + z1) / 2), 0, uv)


def sash(q, x, yf, w, z0, z1, frame='nbronze', nx=2, nz=(.68,), room='nroom', depth=.24, sill='nlime'):
    """a deep window: reveal, glass, bars, a lit room behind, a cill"""
    zc, h = (z0 + z1) / 2, z1 - z0
    q(room, (w, .03, h), (x, yf + .38, zc), 0)
    q('clear', (w - .06, .014, h - .06), (x, yf + depth, zc), 0)
    for s in (-1, 1):
        q(frame, (.075, .12, h), (x + s * (w / 2 - .037), yf + depth, zc), .008)
    for z in (z0 + .037, z1 - .037):
        q(frame, (w, .12, .075), (x, yf + depth, z), .008)
    for i in range(1, nx):
        q(frame, (.045, .09, h), (x - w / 2 + i * w / nx, yf + depth, zc), .006)
    for f in nz:
        q(frame, (w, .09, .045), (x, yf + depth, z0 + h * f), .006)
    if sill and z0 > .2:
        q(sill, (w + .28, .5, .12), (x, yf + .08, z0 - .06), .02)


def doorset(M, P, q, x, y, w, h, frame, leaf, pull, z=.1, panes=True):
    """a pair of doors, glazed or panelled, long pulls, a light over"""
    for s in (-1, 1):
        cx, lw = x + s * w / 4, w / 2 - .04
        if panes:
            q('clear', (lw - .16, .016, h - .34), (cx, y, z + h / 2 + .04), 0)
            for e in (-1, 1):
                q(leaf, (.10, .06, h), (cx + e * (lw / 2 - .05), y, z + h / 2), .008)
            for zz, t in ((z + .13, .26), (z + h - .06, .12)):
                q(leaf, (lw, .06, t), (cx, y, zz), .008)
        else:
            q(leaf, (lw, .07, h), (cx, y, z + h / 2), .008)
            for k in range(3):
                for a, b in ((.72, .02), (.62, .035)):
                    q(leaf, (lw * a, .03 + b, h * .27 * a / .72), (cx, y - .035, z + h * (.19 + k * .31)), .012)
        P.append(C.tube('pull', [(x + s * .13, y - .05, z + .75), (x + s * .13, y - .13, z + .8), (x + s * .13, y - .13, z + h - .5), (x + s * .13, y - .05, z + h - .45)], radius=.02, mat=M[pull], res=4, bevel_res=3))
        q(frame, (.11, .16, h + .5), (x + s * (w / 2 + .055), y, z + h / 2 + .25), .01)
    q(frame, (w + .22, .16, .1), (x, y, z + h + .05), .01)
    q('clear', (w, .014, .36), (x, y, z + h + .28), 0)
    q(frame, (w + .22, .16, .1), (x, y, z + h + .5), .01)


def tube(M, P, m, pts, r=.022, smooth=True):
    P.append(C.tube('neon', pts, radius=r, mat=M[m], res=6 if smooth else 1, bevel_res=2) if smooth else C.poly_tube('neon', pts, r, M[m], closed=False))


def crown_neon(M, P, q, cx, y, z, w, m, back, r=.034):
    """a crown drawn in glass tube: band, five points, a jewel on each"""
    X = lambda u, v: (cx + u * w / 2, y, z + v * w * .62)
    top = [(-1, .72), (-.5, .95), (0, 1.12), (.5, .95), (1, .72)]
    line = [(-.84, 0)]
    for i, (u, v) in enumerate(top):
        line.append((u, v))
        if i < 4:
            a = top[i + 1]
            line.append(((u + a[0]) / 2 * .86, .40))
    line.append((.84, 0))
    P.append(C.poly_tube('neon', [X(*p) for p in line], r, M[m], closed=False))
    P.append(C.poly_tube('neon', [X(-.84, 0), X(.84, 0)], r, M[m], closed=False))
    P.append(C.poly_tube('neon', [X(-.86, .13), X(.86, .13)], r * .7, M['npink'], closed=False))
    for u, v in top:
        o = C.lathe('jewel', [(0, -.105), (.07, -.075), (.1, 0), (.07, .075), (0, .105)], segs=24, mat=M['npink' if abs(u) in (0, 1) else m])
        p = X(u, v + .10)
        o.location = (p[0], p[1], p[2])
        P.append(o)
    if back:                      # steel stand-offs holding the glass off the wall
        for u, v in line[1:-1] + [(-.5, 0), (.5, 0)]:
            a = X(u, v)
            P.append(C.poly_tube('off', [a, (a[0], a[1] + .34, a[2])], .014, M['nblack'], closed=False))


def bulbs(M, P, pts, r=.045, m='nbulb'):
    import bpy
    base = C.lathe('bulb', [(0, 0), (r * .55, .0), (r, r * .8), (r * .8, r * 1.55), (0, r * 1.95)], segs=10, mat=M[m])
    base.data.transform(RX(90))
    for p in pts:
        o = bpy.data.objects.new('bulb', base.data.copy())
        bpy.context.collection.objects.link(o)
        o.location = p
        P.append(o)
    base.location = pts[0]
    P.append(base)


def poster(M, P, q, x, y, z, w, h, l1, l2, m='nplum', acc='ngold'):
    q('nbrass', (w + .16, .1, h + .16), (x, y, z), .015)
    q(m, (w, .05, h), (x, y - .04, z), 0)
    q(acc, (w - .1, .02, .02), (x, y - .075, z + h / 2 - .07), .003)
    q(acc, (w - .1, .02, .02), (x, y - .075, z - h / 2 + .07), .003)
    for k, t in enumerate(l1):
        P.append(letters(t, w * .17, M['ngold'], (x, y - .07, z + h * .2 - k * w * .22), depth=.012, bevel=.002, spacing=1.08))
    P.append(letters(l2, w * .075, M['lightbox'], (x, y - .07, z - h * .36), depth=.01, bevel=.001, spacing=1.25))


def crown():
    ST.by.clear()
    W, D, H, HF = 38.0, 26.0, 8.2, 10.6
    M, P = F.Lazy(), []
    yf = -D / 2
    q = lambda m, s, l, b=.01, uv=1.0: ST.add(m, s, l, b, Matrix(), uv)
    # the shell and the front: an old picture palace in the target photo's stone (owner, 2026-12-25: "thats what everything should look like"): piers of
    # rough blocks with a lamp down each, fluted stone up the tower, tall windows with velvet drawn across them, a stepped and carved top
    import rstreet as RS
    F.Lazy.MAKE.update({'ncurt': lambda: C.pbr('nt_velvet', asset='Fabric026', tint=(.22, .010, .035), mix=.86, rough=.9, normal=.9, emit=(1.0, .10, .06), emit_strength=.10), 'nvlit': lambda: glow('nt_velvet_lit', (.34, .05, .06), (1.0, .22, .12), .22)})
    RS.R.seed(77)
    G, cw, dp = 4.6, 1.45, 1.1
    f, e_, w_, b_ = RS.W(M, P, (0, yf, 0), 0), RS.W(M, P, (W / 2, 0, 0), 90), RS.W(M, P, (-W / 2, 0, 0), -90), RS.W(M, P, (0, D / 2, 0), 180)
    us = [6.35, 10.3, 14.25, W / 2 - cw / 2]
    top, mid = HF - 1.6, HF + 1.5
    def ashlar(w, a, c, z0, z1, y, d, m='col', bw=1.15, bh=.52):
        """a wall laid in courses: every block its own piece of the stone, joints broken course to course"""
        n = max(1, round((z1 - z0) / bh))
        for k in range(n):
            off = (k % 2) * .5
            nb = max(1, round((c - a) / bw))
            xs = [a] + [a + (c - a) * (i + off) / nb for i in range(1 - (k % 2), nb + 1) if a + .2 < a + (c - a) * (i + off) / nb < c - .2] + [c]
            for u, v in zip(xs, xs[1:]):
                w.b(m, (v - u - .012, d, (z1 - z0) / n - .012), ((u + v) / 2, y + d / 2 + RS.R.uniform(-.004, .004), z0 + (z1 - z0) * (k + .5) / n), .012, own=True)
        w.b('dark', (c - a - .06, d * .6, z1 - z0), ((a + c) / 2, y + d * .55, (z0 + z1) / 2), 0)
    def drape(w, u, wd, z0, h, y, full=True):
        rg = [[(u + wd / 2 - wd * t, y + .05 * math.sin(t * wd * 21) + .02 * math.sin(t * wd * 9), z0 + h * k / 5) for t in [i / 60 for i in range(61)]] for k in range(6)]
        o = C.loft('drape', rg, M['ncurt'], closed=False, uv=.6)
        C.solidify(o, .01)
        w.put(o)
    def cornice(w, a, c, z, y=.16):
        k = max(1, round((c - a) / 1.7))
        for i in range(k):
            x, qq = a + (c - a) * (i + .5) / k, (c - a) / k
            w.b('pale', (qq - .01, .75, .24), (x, y, z + .12), .018, own=True)
            for t in range(max(1, int(qq / .34))):       # dentils
                w.b('pale', (.15, .16, .16), (x - qq / 2 + .17 + t * .34, y - .42, z + .13), .012, own=True)
            w.b('pale', (qq - .01, 1.02, .12), (x, y - .05, z + .30), .018, own=True)
            w.b('col', (qq - .01, .35, .62), (x, y + .14, z + .67), .01, own=True)
            w.b('pale', (qq - .01, .48, .09), (x, y + .14, z + 1.025), .01, own=True)
    for s in (-1, 1):
        for i, u in enumerate(us):
            RS.column(f, s * u, cw, cw if i == 3 else dp, G)
            RS.sconce(f, s * u, 3.3)
        ashlar(f, *sorted((s * 2.68, s * (us[0] - cw / 2))), 0, 4.15, .30, .5)     # beside the door, behind the poster
        for a, c in zip([us[0]] + us[1:], us[1:]):       # a bay: a deep window on a stone sill, velvet drawn behind the glass, a brass rail
            m_, wd = s * (a + c) / 2, c - a - cw
            f.b('plinth', (wd, .5, .62), (m_, dp - .25, .31), .015, own=True)
            f.b('pale', (wd + .02, .62, .10), (m_, dp - .32, .67), .014, own=True)
            z0, h, y = .74, 3.0, dp - .22
            for e in (-1, 1):
                f.b('nbrass', (.07, .13, h), (m_ + e * (wd / 2 - .035), y, z0 + h / 2), .008)
                f.b('nbrass', (wd, .13, .07), (m_, y, z0 + h / 2 + e * (h / 2 - .035)), .008)
            for e in (-1, 0, 1):
                f.b('nbrass', (.035, .08, h - .1), (m_ + e * wd / 4, y, z0 + h / 2), .005)
            f.b('nbrass', (wd, .08, .035), (m_, y, z0 + h * .74), .005)
            f.b('dark', (wd, .02, h), (m_, y + .52, z0 + h / 2), 0)
            drape(f, m_, wd - .04, z0, h, y + .30)
            f.b('glz', (wd - .1, .012, h - .1), (m_, y + .01, z0 + h / 2), 0)
            f.b('nbrass', (wd - .2, .03, .03), (m_, y + .17, z0 + .05), 0)
            f.b('col', (wd, .4, G - .42 - z0 - h), (m_, dp - .2, (G - .42 + z0 + h) / 2), .01, own=True)
            if a != us[0] or s < 0:
                RS.awning(f, m_, wd + .34, 4.02, drop=.8, out=1.35)
        RS_L = us[3] + cw / 2 - (us[0] - cw / 2)         # the beam over the piers and the ledge
        x0 = us[0] - cw / 2
        n = 6
        for k in range(n):
            x = s * (x0 + RS_L * (k + .5) / n)
            f.b('col', (RS_L / n - .02, dp, .40), (x, dp / 2, G - .21), .018, own=True)
            f.b('col', (RS_L / n - .012, .62, .16), (x, .12, G + .08), .015, own=True)
            f.b('col', (RS_L / n - .012, .42, .11), (x, .10, G + .215), .02, own=True)
        z = G + .27
        for i, u in enumerate(us):                       # upstairs: fluted piers on their blocks
            w2, hh = (cw - .25, top - z) if i else (cw, mid - z)
            f.b('col', (w2, .8, .5), (s * u, .42, z + .25), .02, own=True)
            for k in range(3):
                f.b('col', (w2 - .06, .5, (hh - .9) / 3 - .02), (s * u, .52, z + .5 + (hh - .9) / 3 * (k + .5)), .014, own=True)
                for t in range(5):
                    f.b('col', ((w2 - .06) / 5 - .07, .16, (hh - .9) / 3 - .02), (s * (u - (w2 - .06) / 2 + (w2 - .06) * (t + .5) / 5), .22, z + .5 + (hh - .9) / 3 * (k + .5)), .03, own=True)
            f.b('pale', (w2 + .06, .85, .36), (s * u, .42, z + hh - .20), .02, own=True)
            for t in (-1, 0, 1):                         # a carved cap: three bosses
                f.b('pale', (.2, .10, .2), (s * u + t * .3, -.02, z + hh - .20), .03, own=True, tilt=RY(45))
        for a, c in zip(us, us[1:]):
            m_, wd, z1 = s * (a + c) / 2, c - a - cw + .25, z + .62
            f.b('col', (wd, .4, .52), (m_, .62, z + .27), .012, own=True)
            f.b('pale', (wd + .1, .5, .10), (m_, .52, z + .57), .014, own=True)
            h, y = top - z1 - .62, .70
            f.b('pale', (wd, .5, .62), (m_, .60, top - .31), .014, own=True)
            for t in range(5):                           # a carved fan over the window
                f.b('pale', (.06, .06, .42), (m_ + (t - 2) * .16, .32, top - .32), .012, own=True, tilt=RY((t - 2) * 16))
            f.b('dark', (wd, .02, h), (m_, y + .5, z1 + h / 2), 0)
            drape(f, m_, wd - .02, z1, h, y + .28)
            for e in (-1, 1):
                f.b('nbrass', (.07, .12, h), (m_ + e * (wd / 2 - .035), y, z1 + h / 2), .006)
                f.b('nbrass', (wd, .12, .07), (m_, y, z1 + h / 2 + e * (h / 2 - .035)), .006)
                f.b('nbrass', (.035, .08, h), (m_ + e * wd / 6, y, z1 + h / 2), .005)
            for t in (.34, .67):
                f.b('nbrass', (wd, .08, .035), (m_, y, z1 + h * t), .005)
            f.b('glz', (wd - .1, .012, h - .1), (m_, y + .01, z1 + h / 2), 0)
            f.b('nbrass', (.3, .12, .09), (m_, .42, z1 + .04), .01)
            f.b('spot', (.24, .08, .01), (m_, .42, z1 + .09), 0)
        cornice(f, *sorted((s * (us[0] + cw / 2), s * W / 2)), top)
        poster(M, P, q, s * 4.15, yf + .22, 2.15, 1.5, 2.3, ['THE', 'CROWN', 'ROOM'] if s < 0 else ['LIVE', 'EVERY', 'NIGHT'], 'BOTTLES   BOOTHS   MUSIC' if s < 0 else 'DOORS AT NINE')
    ti = us[0] - cw / 2
    for s in (-1, 1):                                    # over the door the wall starts above the lobby's mouth
        ashlar(f, *sorted((s * 2.68, s * ti)), 4.15, 6.2, .30, .5)
    ashlar(f, -2.68, 2.68, 4.15, 6.2, .30, .5)
    ashlar(f, -ti, -ti + 1.0, 6.2, mid - .9, .30, .5)
    ashlar(f, ti - 1.0, ti, 6.2, mid - .9, .30, .5)
    ashlar(f, -ti, ti, mid - .9, mid, .30, .5, 'pale', 1.3, .9)
    f.b('nplum', (ti * 2 - 2.0, .3, mid - 7.1), (0, .72, (mid - .9 + 6.2) / 2), 0)       # a panel of plum tile let into it behind the neon
    for s in (-1, 1):
        f.b('nbrass', (.07, .3, mid - 7.1), (s * (ti - 1.03), .44, (mid - .9 + 6.2) / 2), .01)
    for z in (6.22, mid - .93):
        f.b('nbrass', (ti * 2 - 2.0, .3, .07), (0, .44, z), .01)
    cornice(f, -us[0] - cw / 2 - .1, us[0] + cw / 2 + .1, mid, .20)
    for k in range(9):                                   # the crest: a stepped stone fan on the tower's top
        t = k - 4
        f.b('pale', (.5, .42, 1.5 - abs(t) * .26), (t * .54, .34, mid + 1.05 + (1.5 - abs(t) * .26) / 2), .03, own=True)
    for w, LL in ((e_, D), (w_, D), (b_, W)):            # the sides and the back: cast panels between piers, vents, pipes
        n = 6 if LL == D else 8
        for i in range(n):
            x, qq = -LL / 2 + LL * (i + .5) / n, LL / n
            for k in range(3):
                w.b('cast', (qq - .02, .4, top / 3 - .02), (x, .22, top / 3 * (k + .5)), .012, own=True)
            w.b('plinth', (qq - .02, .5, .5), (x, .18, .25), .02, own=True)
            if i % 2:
                w.b('galv', (1.3, .08, .7), (x, 0, 6.6), .01)
                for k in range(8):
                    w.b('dark', (1.2, .03, .03), (x, -.045, 6.32 + k * .08), 0, tilt=RX(30))
        for i in range(n + 1):
            w.b('col', (.7, .5, top - .5), (max(-LL / 2 + .36, min(LL / 2 - .36, -LL / 2 + LL * i / n)), .13, (top - .5) / 2 + .5), .02, own=True)
        w.b('dark', (LL - .3, .1, top - .2), (0, .5, top / 2), 0)
        cornice(w, -LL / 2, LL / 2, top)
        w.put(RS.pipe(M, 'pale', [(LL / 2 - 1.4, -.10, .15), (LL / 2 - 1.4, -.10, top - .3)], .055))
    q('nroof', (W - .6, D - 2.2, .12), (0, .9, top - .1), 0, 2.0)
    for s in (-1, 1):
        q('nroof', (W / 2 - 7.0, 1.7, .12), (s * (W / 4 + 3.3), yf + 1.1, top - .1), 0, 2.0)
    q('col', (13.4, .4, mid - top + .4), (0, yf + 1.4, (mid + top) / 2), .01, .5)
    for s in (-1, 1):
        q('col', (.4, 1.4, mid - top + .4), (s * 6.7, yf + .8, (mid + top) / 2), .01, .5)
    # ---- the way in: a deep lobby mouth lined in plum tile and mirrored brass, three steps of light in the ceiling, bronze doors
    for s in (-1, 1):
        q('nplum', (.12, 2.0, 4.1), (s * 2.62, yf + 1.4, 2.05), 0, 1.2)
        q('nbrass', (.16, .16, 4.1), (s * 2.60, yf + .5, 2.05), .02)
        for k in range(3):
            q('npink', (.03, .03, 3.4), (s * 2.52, yf + .85 + k * .5, 2.1), .005)
    for k in range(4):
        q('nbronze', (5.2, .55, .10), (0, yf + .7 + k * .5, 4.02 - k * .13), .01)
        q('ngold', (4.9, .03, .03), (0, yf + .46 + k * .5, 3.99 - k * .13), .004)
    q('dark', (5.2, .05, 4.1), (0, yf + 2.42, 2.05), 0)
    q('nstone', (5.2, 2.4, .1), (0, yf + 1.2, .05), 0, .6)
    doorset(M, P, q, 0, yf + 2.2, 2.6, 2.75, 'nbrass', 'nbronze', 'nbrass')
    for s in (-1, 1):
        q('nwalnut', (1.05, .06, 3.2), (s * 2.0, yf + 2.3, 1.7), .01, .7)
    # ---- the marquee: a wedge reaching over the pavement, letter boards on its sides, running bulbs under and round it
    y1 = yf - 3.4
    q('nblack', (9.4, 3.5, .16), (0, yf - 1.72, 4.32), .02)
    q('nblack', (9.4, 3.5, .12), (0, yf - 1.72, 5.94), .02)
    for sx, sy, x, y in ((9.5, .14, 0, y1), (.14, 3.5, -4.7, yf - 1.7), (.14, 3.5, 4.7, yf - 1.7)):
        q('nblack', (sx, sy, 1.5), (x, y, 5.13), .01)
        for z in (4.42, 5.84):
            q('nbrass', (sx + .06, sy + .06, .10), (x, y, z), .015)
    q('nboard', (8.7, .05, 1.06), (0, y1 - .08, 5.13), .004)
    P.append(letters('THE VELVET CROWN', .66, M['nblack'], (0, y1 - .11, 5.24), depth=.02, bevel=.003, spacing=1.06))
    P.append(letters('TONIGHT   LIVE ON THE MAIN STAGE   DOORS AT NINE', .22, M['nblack'], (0, y1 - .11, 4.80), depth=.012, bevel=.002, spacing=1.1))
    for s in (-1, 1):
        T = Matrix.Translation((s * 4.79, yf - 1.7, 0)) @ RZ(90 * s)
        ST.add('nboard', (3.0, .05, 1.06), (0, 0, 5.13), .004, T)
        o = at(letters('VIP', .62, M['nplum'], (0, 0, 0), depth=.02, bevel=.003, spacing=1.2), (s * 4.83, yf - 1.7, 4.92), RZ(90 * s))
        P.append(o)
    ring = [(-4.6 + i * .4, y1 - .1, z) for i in range(24) for z in (4.42, 5.84)] + [(s * 4.8, yf - .15 - i * .4, z) for i in range(9) for z in (4.42, 5.84) for s in (-1, 1)]
    bulbs(M, P, ring, .05)
    for i in range(12):                          # the ceiling of it: a grid of bulbs
        for j in range(5):
            q('nbulb', (.09, .09, .06), (-4.2 + i * .765, yf - .4 - j * .68, 4.215), .025)
    for x in (-3.9, 3.9):
        for e in (0, 1):
            P.append(C.poly_tube('stay', [(x, y1 + .5 + e * 1.4, 5.98), (x, yf + .02, 8.1)], .022, M['nbrass'], closed=False))
    # ---- the neon over it: the crown, and the name in script
    crown_neon(M, P, q, 0, yf - .34, 8.2, 4.2, 'ngold', True, .042)
    P.append(letters('Velvet Crown', .95, M['npink'], (0, yf - .30, 7.18), font=SCRIPT, depth=.05, bevel=.022, spacing=1.04))
    # ---- the blade: eleven metres of sign on the corner
    bx = W / 2 - 1.6
    q('nblack', (.42, 1.9, 9.6), (bx, yf - 1.15, 8.2), .03)
    q('nbrass', (.5, 2.0, .16), (bx, yf - 1.15, 3.4), .03)
    q('nbrass', (.5, 2.0, .16), (bx, yf - 1.15, 13.0), .03)
    for z in (4.6, 8.2, 11.2):
        q('nblack', (.16, .6, .16), (bx, yf - .1, z), .01)
    for s in (-1, 1):
        for i, ch in enumerate('CROWN'):
            o = at(letters(ch, 1.32, M['ngold'], (0, 0, 0), depth=.05, bevel=.02), (bx + s * .25, yf - 1.15, 11.0 - i * 1.52), RZ(90 * s))
            P.append(o)
        pts = [(yf - 2.02, 3.6), (yf - 2.02, 12.8), (yf - .28, 12.8), (yf - .28, 3.6)]
        P.append(C.poly_tube('neon', [(bx + s * .235, a, b) for a, b in pts + pts[:1]], .024, M['npink'], closed=False))
        bulbs_y = [(bx + s * .2, yf - 2.12, 3.8 + k * .5) for k in range(19)]
        bulbs(M, P, bulbs_y, .045)
    # ---- the pavement of it: red carpet, ropes, a doorman's stand, planters, bollards
    q('ncarpet', (2.7, 5.2, .02), (0, yf - 1.5, .115), .003, .8)
    q('nbrass', (.05, 5.2, .03), (-1.38, yf - 1.5, .115), .004)
    q('nbrass', (.05, 5.2, .03), (1.38, yf - 1.5, .115), .004)
    for s in (-1, 1):
        ys = [yf - .4, yf - 1.9, yf - 3.4]
        for y in ys:
            o = C.lathe('post', [(0, 0), (.17, 0), (.17, .02), (.05, .05), (.024, .07), (.024, .88), (.045, .9), (.045, .94), (.02, .96), (.045, 1.0), (.03, 1.04), (0, 1.05)], segs=28, mat=M['nbrass'])
            o.location = (s * 1.75, y, .1)
            P.append(o)
        for a, b in zip(ys, ys[1:]):
            P.append(C.tube('rope', [(s * 1.75, a + (b - a) * t, 1.0 - .26 * math.sin(math.pi * t)) for t in [i / 8 for i in range(9)]], radius=.026, mat=M['ncarpet'], res=3, bevel_res=3))
        P += F.planter(M, (s * 5.6, yf - .7, .1), .42, .7, seed=3 + s, m='nblack', tall=1.3)
    q('nwalnut', (.6, .45, 1.1), (2.55, yf - 1.9, .65), .02, .7)
    q('nbrass', (.66, .5, .04), (2.55, yf - 1.9, 1.22), .01)
    nx, ny = 25, 3
    for i in range(nx):                                  # the pavement: worn slabs, each its own piece of the stone, sat a hair high or low
        for j_ in range(ny):
            f.b('cast', (W / nx - .012, 4.6 / ny - .012, .1), (-W / 2 + (i + .5) * W / nx, -4.6 + (j_ + .5) * 4.6 / ny, .055 + RS.R.uniform(-.003, .002)), .006, own=True)
    f.b('dark', (W, 4.6, .08), (0, -2.3, .045), 0)
    # ---- sides, back and roof: brick bays, an alley door under a lamp, extract, plant, a skylight glowing violet, a fire stair
    for s in (-1, 1):
        for i in range(6):
            y = yf + 2.6 + i * 4.2
            q('nbrick', (.18, .8, H - .5), (s * (W / 2 + .07), y, (H - .5) / 2), .012, 1.1)
            q('nlimed', (.24, .9, .14), (s * (W / 2 + .07), y, H - .45), .015)
            if i < 5:
                for k in range(3):
                    q('nbrick', (.1 + k * .05, 3.4, .1), (s * (W / 2 + .02), y + 2.1, H - .8 + k * .11), .005, 1.1)
                q('dark', (.03, 1.5, .8), (s * (W / 2 + .012), y + 2.1, 5.6), 0)
                for j in range(9):
                    q('nblack', (.05, 1.5, .02), (s * (W / 2 + .035), y + 2.1, 5.24 + j * .09), .002)
                q('nlimed', (.14, 1.7, .08), (s * (W / 2 + .04), y + 2.1, 5.14), .01)
    back = Matrix.Translation((0, D / 2, 0)) @ RZ(180)
    b = lambda m, s, l, e=.01, uv=.9: ST.add(m, s, l, e, back, uv)
    for x, w in ((-12, 1.3), (3, 1.0), (13, 3.2)):
        b('nblack', (w + .2, .14, 2.5), (x, -.04, 1.35), .012)
        b('nbronze', (w, .08, 2.35), (x, -.1, 1.28), .01)
        b('nblack', (w + .9, .8, .08), (x, -.4, 2.85), .01)
        b('dlstrip', (.4, .14, .1), (x, -.14, 2.68), .01)
    b('zinc', (2.6, 1.3, 1.5), (-5.5, -.75, .85), .04)
    b('nblack', (2.7, 1.4, .08), (-5.5, -.75, 1.64), .02)
    for x, y in ((-13, 3), (-13, 7), (12, 7)):
        acunit(M, P, x, y, H - .24)
    q('zinc', (7.5, .9, .8), (-5, 8.5, H + .3), .03)
    P.append(C.tube('duct', [(-1.3, 8.5, H + .3), (.2, 8.5, H + .3), (.7, 8.5, H + .7), (.7, 8.5, H + 1.9)], radius=.34, mat=M['zinc'], res=8, bevel_res=8))
    for i in range(6):
        for s in (-1, 1):
            ST.add('nviolet' if i % 2 else 'npink', (1.2, 1.35, .03), (0, 0, 0), 0, Matrix.Translation((2.6 + i * 1.3, .5 + s * .6, H + .55)) @ RX(-s * 28), .8)
        q('nblack', (.06, 2.7, .06), (1.95 + i * 1.3, .5, H + .28), .005)
    q('nblack', (7.9, 2.7, .3), (5.85, .5, H - .05), .02)
    for x in (-W / 2 + .5, W / 2 - .5):
        P.append(C.poly_tube('pipe', [(x, D / 2 + .1, .1), (x, D / 2 + .1, H - .1)], .06, M['nblack'], closed=False))
    return bake([p for p in P if p] + ST.build(M)), 'The Velvet Crown, a club', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (-.42, -1.0, .24), 'zoom': .95}


def record(M, P, x, y, z, r, m='nbrass'):
    """a gold record standing on the front, its grooves turned, the label dark"""
    prof = [(0, -.11), (r * .055, -.11), (r * .06, -.085), (r * .33, -.085), (r * .335, -.10), (r * .36, -.10)]
    n = 26
    for i in range(n):
        a = r * (.37 + .6 * i / n)
        prof += [(a, -.09), (a + r * .6 / n * .55, -.108)]
    prof += [(r, -.09), (r * 1.004, -.05), (r, 0), (0, 0)]
    o = C.lathe('record', prof, segs=128, mat=M[m])
    o.data.transform(Matrix.Translation((x, y, z)) @ RX(-90))
    P.append(o)
    o = C.lathe('lab', [(0, .012), (r * .32, .012), (r * .325, 0), (0, 0)], segs=64, mat=M['nvinyl'])
    o.data.transform(Matrix.Translation((x, y - .1, z)) @ RX(90))
    P.append(o)


def label():
    ST.by.clear()
    W, D, H, U = 30.0, 18.0, 8.3, 4.1
    M, P = F.Lazy(), []
    yf = -D / 2
    q = lambda m, s, l, b=.01, uv=1.0: ST.add(m, s, l, b, Matrix(), uv)
    walls4(q, W, D, H, 'nlime', 'nlimed', .8, bh=.7)
    q('nroof', (W - .6, D - .6, .12), (0, 0, H - .2), 0, 2.0)
    G = [(0, 2.9, 0, 3.35), (-3.7, 2.6, .3, 3.3), (3.7, 2.6, .3, 3.3)] + [(x, 1.7, .7, 3.1) for x in (-13, -10.5, -8, 11, 13.4)]
    UP = [(x, 1.7, U + .7, U + 2.75) for x in (-13, -10.5, -8, -4, -1.35, 1.35, 4, 11, 13.4)] + [(7.7, 1.4, U + .7, U + 2.75)]
    open_wall(q, W, yf, 0, U - .1, 'nlime', G, .8)
    open_wall(q, W, yf, U - .1, H, 'nlime', UP, .8)
    for x, w, a, b in G[1:3]:
        sash(q, x, yf, w, a, b, nx=2, nz=(.76,))
    for x, w, a, b in G[3:] + UP:
        sash(q, x, yf, w, a, b, nx=2, nz=(.72,))
    # the base, the string course, bronze spandrels between the storeys, slim fins the height of the front
    for a, b in ((-W / 2, -5.05), (5.05, W / 2)):
        q('nlimed', (b - a, .52, .62), ((a + b) / 2, yf + .18, .31), .02, .8)
    for z, o, h in ((U - .28, .10, .10), (U - .14, .18, .16), (U + .02, .10, .10)):
        q('nlime', (W + 2 * o, .5, h), (0, yf + .2 - o, z), .02, .8)
    for x in (-14.55, -11.75, -9.25, -6.6, 6.6, 9.5, 12.2, 14.55):
        q('nlime', (.5, .34, H - .7), (x, yf - .10, (H - .7) / 2 + .1), .02, .8)
        q('nlimed', (.62, .44, .7), (x, yf - .10, .35), .02, .8)
        q('nbronze', (.09, .16, H - 1.4), (x, yf - .32, (H - 1.4) / 2 + .8), .012)
        q('nlime', (.62, .44, .2), (x, yf - .10, H - .62), .03, .8)
    for x, w, a, b in UP:
        q('nlime', (w + .34, .14, .16), (x, yf - .05, b + .08), .02, .8)
        for k in range(5):
            q('nbronze', (.03, .05, .5), (x - w / 2 + .17 + k * (w - .34) / 4, yf + .02, a - .42), .004)
    # the cornice and parapet
    for k, (o, h) in enumerate(((.10, .12), (.24, .14), (.42, .12), (.50, .14))):
        q('nlime', (W + 2 * o, D + 2 * o, h), (0, 0, H + sum((.12, .14, .12, .14)[:k]) + h / 2), .025, .8)
    for i in range(74):
        q('nlime', (.18, .22, .18), (-W / 2 + .2 + i * (W - .4) / 73, yf - .19, H + .02), .012, .8)
    for sx, sy, x, y in ((W, .34, 0, yf + .2), (W, .34, 0, D / 2 - .2), (.34, D, -W / 2 + .2, 0), (.34, D, W / 2 - .2, 0)):
        q('nlime', (sx, sy, .8), (x, y, H + .85), .02, .8)
        q('nlimed', (sx + .12, sy + .12, .12), (x, y, H + 1.3), .025, .8)
    q('nroof', (W - .7, D - .7, .1), (0, 0, H + .5), 0, 2.0)
    # ---- the way in: a two-storey bronze and walnut surround, the great gold record over the door
    for s in (-1, 1):
        q('nwalnut', (.7, .5, 3.6), (s * 1.86, yf - .04, 1.8), .02, .7)
        q('nbronze', (.14, .62, 3.9), (s * 2.28, yf - .06, 1.95), .02)
        q('nbronze', (.14, .62, 3.9), (s * 1.48, yf - .06, 1.95), .02)
        # wall lanterns
        q('nbronze', (.16, .16, .95), (s * 1.88, yf - .42, 2.35), .02)
        q('nbulb', (.10, .19, .74), (s * 1.88, yf - .42, 2.35), .015)
        P += F.planter(M, (s * 3.0, yf - .75, .1), .40, .72, seed=5 + s, m='nblack', tall=1.2)
    doorset(M, P, q, 0, yf + .26, 2.4, 2.6, 'nbrass', 'nbronze', 'nbrass')
    q('dark', (2.9, .04, 3.4), (0, yf + .5, 1.7), 0)
    q('nbronze', (7.8, 1.9, .16), (0, yf - .9, 3.72), .02)
    q('nbrass', (7.9, .08, .34), (0, yf - 1.86, 3.76), .012)
    for s in (-1, 1):
        q('nbrass', (.08, 1.9, .34), (s * 3.92, yf - .9, 3.76), .012)
        P.append(C.poly_tube('rod', [(s * 3.1, yf - 1.7, 3.8), (s * 3.1, yf - .1, 5.6)], .018, M['nbrass'], closed=False))
    q('ngold', (7.6, .04, .04), (0, yf - 1.78, 3.62), .005)
    for i in range(8):
        P.append(C.lathe('dl', [(0, 0), (.075, 0), (.09, .012), (.09, .04)], segs=20, mat=M['nbulb']))
        P[-1].location = (-3.3 + i * .943, yf - .95, 3.625)
    q('nblack', (6.9, .07, .98), (0, yf - 1.84, 4.45), .012)      # the board its name stands on: gold on cream was lost in the light over the door
    for z in (3.985, 4.915):
        q('ngold', (6.9, .09, .03), (0, yf - 1.85, z), .005)
    P.append(letters('LYMAN RECORDS', .62, M['ngold'], (0, yf - 1.92, 4.34), font=DECO, depth=.08, bevel=.012, spacing=1.12))
    q('nblack', (6.7, .16, .06), (0, yf - 1.86, 3.95), .006)
    q('nblack', (5.6, .5, .3), (0, yf - .1, H + 1.5), .02)
    record(M, P, 0, yf - .30, H + 3.45, 2.05)
    for r_, m in ((2.18, 'ngold'), (2.32, 'nblack')):
        P.append(C.poly_tube('ring', [(r_ * math.cos(k * TAU / 96), yf - .32 + (.1 if m == 'nblack' else 0), H + 3.45 + r_ * math.sin(k * TAU / 96)) for k in range(96)], .03 if m == 'ngold' else .07, M[m], closed=True))
    P.append(letters('LYMAN', .27, M['nbrass'], (0, yf - .43, H + 3.62), depth=.012, bevel=.002, spacing=1.1))
    P.append(letters('SIDE A', .13, M['nbrass'], (0, yf - .43, H + 3.10), depth=.01, bevel=.001, spacing=1.2))
    for s in (-1, 1):                            # what holds it up
        for y in (yf + .1, yf + 1.7):
            P.append(C.poly_tube('leg', [(s * 1.5, yf - .02, H + 1.9 + (2.2 if y > yf + 1 else 0)), (s * 1.5, y, H + .55)], .05, M['nblack'], closed=False))
        P.append(C.poly_tube('leg', [(s * 1.5, yf - .02, H + 1.6), (s * 1.5, yf - .02, H + 5.0)], .05, M['nblack'], closed=False))
    # the blade at the corner: LYMAN down it in gold
    bx = -W / 2 + .7
    q('nblack', (.34, 1.4, 6.0), (bx, yf - 1.05, 5.6), .025)
    for z in (2.6, 8.62):
        q('nbrass', (.42, 1.5, .12), (bx, yf - 1.05, z), .02)
    for z in (3.6, 7.6):
        q('nblack', (.12, .5, .12), (bx, yf - .2, z), .01)
    for s in (-1, 1):
        for i, ch in enumerate('LYMAN'):
            o = at(letters(ch, .86, M['ngold'], (0, 0, 0), depth=.04, bevel=.012), (bx + s * .2, yf - 1.05, 7.45 - i * 1.10), RZ(90 * s))
            P.append(o)
    # framed sleeves in the ground-floor windows (names only)
    for x, t in ((-13, 'NO. 1'), (-10.5, 'LIVE'), (-8, 'GOLD'), (11, 'LP'), (13.4, '45')):
        q('nvinyl', (.95, .03, .95), (x, yf + .32, 1.75), .004)
        P.append(letters(t, .26, M['nbrass'], (x, yf + .295, 1.68), depth=.01, bevel=.001, spacing=1.1))
    # ---- sides, back, roof
    for s in (-1, 1):
        for i in range(5):
            y = yf + 2.2 + i * 3.5
            q('nlime', (.2, .5, H - .7), (s * (W / 2 + .06), y, (H - .7) / 2 + .1), .02, .8)
        for z in (U - .14,):
            q('nlime', (.34, D, .16), (s * (W / 2), 0, z), .02, .8)
        for z0 in (1.0, U + .8):
            for i in range(4):
                y = yf + 3.95 + i * 3.5
                q('dark', (.03, 1.3, 1.7), (s * (W / 2 + .01), y, z0 + .85), 0)
                q('nroom', (.02, 1.24, 1.64), (s * (W / 2 + .03), y, z0 + .85), 0)
                q('clear', (.012, 1.24, 1.64), (s * (W / 2 + .06), y, z0 + .85), 0)
                for e in (-1, 0, 1):
                    q('nbronze', (.09, .06, 1.74), (s * (W / 2 + .06), y + e * .64, z0 + .85), .006)
                for z in (0, 1.2, 1.7):
                    q('nbronze', (.09, 1.34, .06), (s * (W / 2 + .06), y, z0 + z), .006)
                q('nlime', (.26, 1.6, .1), (s * (W / 2 + .06), y, z0 - .08), .015, .8)
    back = Matrix.Translation((0, D / 2, 0)) @ RZ(180)
    b = lambda m, s, l, e=.01, uv=.9: ST.add(m, s, l, e, back, uv)
    b('nblack', (3.6, .12, 3.2), (-9, -.03, 1.7), .012)
    for i in range(14):
        b('zinc', (3.3, .05, .2), (-9, -.1 - .012 * (i % 2), .25 + i * .215), .012)
    b('nblack', (1.2, .12, 2.4), (4, -.03, 1.3), .012)
    b('nblack', (1.9, .8, .08), (4, -.4, 2.8), .01)
    b('dlstrip', (.4, .14, .1), (4, -.14, 2.62), .01)
    for x, y in ((-9, 3), (-5, 3), (9, 4)):
        acunit(M, P, x, y, H + .55)
    q('zinc', (5, .7, .6), (2.5, 4.2, H + .9), .03)
    for k in range(3):                           # the two echo chambers' vents and a mast
        P.append(C.lathe('vent', [(0, 0), (.22, 0), (.22, .5), (.34, .55), (.34, .72), (.0, .82)], segs=28, mat=M['zinc']))
        P[-1].location = (5 + k * 1.1, 6.6, H + .55)
    q('nlimed', (W, 3.2, .1), (0, yf - 1.6, .045), .01, .7)
    return bake([p for p in P if p] + ST.build(M)), 'Lyman Records, a record label', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (-.42, -1.0, .24), 'zoom': .95}


BUILD = {'nt_crown': crown, 'nt_label': label}
if __name__ == '__main__':
    C.run(BUILD)
