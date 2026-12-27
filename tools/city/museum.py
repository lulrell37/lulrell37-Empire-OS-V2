"""Empire City Museum, at the head of Freight Lane on Press Row (src/pressPlan.js places it).
    .tools/blender.sh -b -t 6 --python tools/city/museum.py -- mz_museum mz_heron mz_banner
Fronts face -Y (the game's +Z), origin = the middle of the building on the ground. Looked up first (2026-12-27): New Orleans Museum of Art (cream limestone, a recessed Ionic portico of six columns, rooms round a skylit
sculpture hall: SAH Archipedia), Art Institute of Chicago (limestone, a central portico between two matched wings, bronzes either side of the steps), Muskegon (a hipped roof with skylights over the galleries).
Our own: the frieze is the city's work, a printer's roller, a ship, a wheel, a book; bronze herons off the river stand where others have lions.
"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mainst as S
from mainst import E, F, C, ST, Wall, box, at, flat, glow, pipe, turned, RX, RY, RZ, TAU, Matrix, Vector, done, new, iron, letters, skin, clipped, flower, acunit, lantern_

F.Lazy.MAKE.update({'stone': lambda: C.pbr('mz_limestone', asset='Travertine009', tint=(.70, .655, .56), mix=.8, rough=.82, normal=.7), 'stone2': lambda: C.pbr('mz_limestone_base', asset='Travertine009', tint=(.55, .51, .43), mix=.82, rough=.88, normal=1.0),
    'bronze': lambda: C.pbr('mz_bronze', asset='Metal032', tint=(.10, .125, .095), mix=.9, rough=.45, metal=.75, normal=.5), 'bronzeh': lambda: C.pbr('mz_bronze_rubbed', asset='Metal032', tint=(.42, .28, .12), mix=.85, rough=.3, metal=.9, normal=.3), 'copr': lambda: C.pbr('mz_copper_roof', asset='Metal032', tint=(.25, .43, .36), mix=.9, rough=.62, metal=.25, normal=.5),
    'sky': lambda: glow('lat_window_sky', (.42, .5, .55), (1, .9, .72), .28), 'ban_t': lambda: C.pbr('mz_banner_teal', asset='Fabric026', tint=(.02, .16, .17), mix=.9, rough=.85, normal=.4), 'ban_r': lambda: C.pbr('mz_banner_red', asset='Fabric026', tint=(.42, .06, .04), mix=.9, rough=.85, normal=.4),
    'ban_g': lambda: C.pbr('mz_banner_gold', asset='Fabric026', tint=(.62, .38, .08), mix=.9, rough=.85, normal=.4), 'hallw': lambda: glow('lat_window_hall', (.55, .48, .38), (1, .80, .52), .5)})
ZF, H, W, D = 1.8, 11.0, 40.0, 25.0      # floor, top of the walls, width, depth
COLX = [-7.25 + 2.9 * i for i in range(6)]


def order(M, P, x, y, z0, h, r=.46, n=20):
    """an Ionic column: moulded base, fluted shaft that swells and draws in, a capital with its two scrolls front and back"""
    box(M, 'stone', (r * 2.9, r * 2.9, .16), (x, y, z0 + .08), .012, 2)
    P.append(turned(M, 'stone', [(r * 1.38, .16), (r * 1.43, .2), (r * 1.43, .26), (r * 1.36, .3), (r * 1.18, .33), (r * 1.15, .38), (r * 1.26, .42), (r * 1.26, .47), (r * 1.1, .5), (r * 1.02, .56)], (x, y, z0), segs=36))
    N = n * 6; R = []
    for k in range(9):
        t = k / 8; q = r * (1.02 - .17 * t ** 1.8); z = z0 + .56 + (h - 1.16) * t; R.append([(x + (q - (.052 * max(0, math.sin(math.pi * ((i % 6) / 6))) ** .7 if 0 < k < 8 else 0)) * math.cos(i / N * TAU), y + (q - (.052 * max(0, math.sin(math.pi * ((i % 6) / 6))) ** .7 if 0 < k < 8 else 0)) * math.sin(i / N * TAU), z) for i in range(N)])
    P.append(C.loft('shaft', R, M['stone'], closed=True, smooth=True, uv=.6)); zc = z0 + h - .6
    P.append(turned(M, 'stone', [(r * .85, 0), (r * .93, .03), (r * .86, .07), (r * .9, .1), (r * 1.12, .24), (r * 1.0, .3)], (x, y, zc), segs=36))
    for s in (-1, 1):
        for e in (-1, 1):                               # a scroll: a flat ribbon wound two and a half times
            V = []
            for i in range(41):
                a = i / 40 * TAU * 2.4; q = .27 * (1 - i / 40) + .035; V.append((x + s * (r * 1.02 + .02) - s * q * math.sin(a) * -1 * .92, y + e * (r * .93), zc + .22 + q * math.cos(a) * .92))
            P.append(C.tube('vol', V, radius=.036, mat=M['stone'], res=1, bevel_res=1)); P.append(at(turned(M, 'stone', [(0, -.05), (.27, -.05), (.27, 0), (0, 0)] if e > 0 else [(0, 0), (.27, 0), (.27, .05), (0, .05)], segs=24), (x + s * (r * 1.02 + .02), y + e * r * .9, zc + .22), RX(-90)))
        P.append(at(turned(M, 'stone', [(.25, -r * .86), (.17, -r * .4), (.14, 0), (.17, r * .4), (.25, r * .86)], segs=20), (x + s * (r * 1.02 + .02), y, zc + .22), RX(-90)))
    box(M, 'stone', (r * 2.5, r * 1.95, .1), (x, y, zc + .4), .01); box(M, 'stone', (r * 2.75, r * 2.75, .12), (x, y, zc + .54), .025, 3)


def entab(w, z, L=None, u=0, dent=True, text=None):
    """the band over the columns: three-step architrave, plain frieze, teeth, a deep cornice, a parapet"""
    L = L or w.L; [w.b('stone', (L + .02 + .05 * i, .3, .22), (u, .1 - .03 * i, z + .11 + .22 * i), .006) for i in range(3)]; w.b('stone', (L + .2, .3, .08), (u, .04, z + .7), .02, 2); w.b('stone', (L + .02, .3, .66), (u, .1, z + 1.06), .004)
    if dent: n = int(L / .3); [w.b('stone', (.17, .16, .17), (u - L / 2 + (k + .5) * L / n, -.12, z + 1.5), .008) for k in range(n)]
    w.b('stone', (L + .3, .4, .1), (u, -.02, z + 1.43), .01, 2); w.b('stone', (L + .8, .75, .14), (u, -.12, z + 1.66), .02, 2); w.b('stone', (L + 1.0, .85, .12), (u, -.17, z + 1.79), .04, 3)
    if text: w.put(letters(text, .46, M_['bronze'], (u, -.06, z + 1.05), depth=.035, bevel=.006))


M_ = None


def rustic(w, z0, z1, ops=()):
    """big channelled stones at the foot of the walls"""
    n = max(1, round((z1 - z0) / .45)); h = (z1 - z0) / n
    for j in range(n):
        m = max(1, round(w.L / 1.3)); s = w.L / m
        for i in range(m + (j % 2)):
            a, b = -w.L / 2 + (i - (.5 if j % 2 else 0)) * s, -w.L / 2 + (i + 1 - (.5 if j % 2 else 0)) * s; a, b = max(a, -w.L / 2), min(b, w.L / 2); z = z0 + (j + .5) * h
            if b - a > .1 and not any(o[0] - o[1] / 2 < b and o[0] + o[1] / 2 > a and o[2] < z + h / 2 and o[3] > z - h / 2 for o in ops): w.b('stone2', (b - a - .025, .16, h - .025), ((a + b) / 2, -.03, z), .016, 2)


def museum():
    """the city museum: limestone, a six-column porch up a broad flight of steps, a carved gable, two still wings with tall windows and niches, lanterns of glass over the galleries"""
    global M_
    M, P = new(); M_ = M; y0 = -D / 2; f, b = Wall(M, P, W, ((0, y0, 0), 0), 1), Wall(M, P, W, ((0, D / 2, 0), 180), 2); L, R_ = Wall(M, P, D - .9, ((-W / 2, 0, 0), -90), 3), Wall(M, P, D - .9, ((W / 2, 0, 0), 90), 4); zt = 9.1
    wn = [(s * u, 1.9, ZF + 1.0, ZF + 5.4) for s in (-1, 1) for u in (11.6, 17.0)]; en = [(u, 2.0, ZF, ZF + 4.2) for u in (-4.35, 0, 4.35)]; sd = [(u, 1.7, ZF + 1.2, ZF + 5.0) for u in (-7.5, -2.5, 2.5, 7.5)]; dk = (11.5, 3.2, .1, 3.3)
    for q, O in ((f, wn + en), (L, sd), (R_, sd), (b, [dk])):
        skin(q, 'stone', 0, zt, O, .42); rustic(q, .02, ZF - .02, O); q.b('stone', (q.L + .3, .34, .16), (0, -.05, ZF + .02), .03, 3)
        entab(q, zt, text=None, dent=q is not b); q.b('stone', (q.L, .4, .95), (0, .2, H + .4), .01); q.b('stone', (q.L + .2, .52, .13), (0, .18, H + .94), .03, 3)
    # courses scored lightly into the ashlar, corner piers
    for q in (f, L, R_, b):
        for s in (-1, 1): q.b('stone', (1.1, .16, zt - ZF - .1), (s * (q.L / 2 - .5), -.05, (zt + ZF) / 2 + .05), .014, 2); q.b('stone', (1.24, .22, .22), (s * (q.L / 2 - .5), -.07, zt - .12), .02, 2); q.b('stone', (1.24, .22, .26), (s * (q.L / 2 - .5), -.07, ZF + .24), .02, 2)
    def window(q, o):
        u, wd, z0, z1 = o; [q.b('stone', (.26, .2, z1 - z0), (u + s * (wd / 2 + .1), -.05, (z0 + z1) / 2), .012, 2) for s in (-1, 1)]; q.b('stone', (wd + .8, .34, .16), (u, -.09, z0 - .08), .02, 2); [q.b('stone', (.2, .24, .34), (u + s * wd / 2, -.07, z0 - .32), .03, 3) for s in (-1, 1)]
        q.b('stone', (wd + .5, .22, .34), (u, -.05, z1 + .17), .012, 2); q.b('stone', (wd + 1.0, .5, .13), (u, -.16, z1 + .42), .03, 3); g = C.loft('pd', [[(u - wd / 2 - .5, y, z1 + .49), (u + wd / 2 + .5, y, z1 + .49), (u, y, z1 + .98)] for y in (-.36, .06)], M['stone'], closed=True, cap_start=True, cap_end=True, smooth=False, uv=.6); q.put(g)
        for e in (-1, 1): q.b('bronze', (.09, .1, z1 - z0), (u + e * (wd / 2 - .045), .24, (z0 + z1) / 2), .006); q.b('bronze', (.045, .08, z1 - z0), (u + e * wd / 6, .24, (z0 + z1) / 2), .004)
        [q.b('bronze', (wd, .08, .045), (u, .24, z0 + (z1 - z0) * k / 6), .004) for k in range(1, 6)]; [q.b('bronze', (wd, .1, .09), (u, .24, z), .006) for z in (z0 + .045, z1 - .045)]; q.b('clear', (wd - .1, .01, z1 - z0 - .1), (u, .27, (z0 + z1) / 2), 0)
        # a shallow room behind: a warm wall with a picture on it, its lamp
        q.b('hallw', (wd + .6, .03, z1 - z0 + .2), (u, 1.9, (z0 + z1) / 2), 0); [q.b('cream', (.03, 1.5, z1 - z0), (u + e * (wd / 2 + .02), 1.15, (z0 + z1) / 2), 0) for e in (-1, 1)]; k = int(abs(u) * 7) % 3; q.b('gold', (1.1, .06, .9), (u, 1.84, z0 + 1.2), .02, 2); q.b(('mu_teal', 'mu_plum', 'mu_red')[k], (.96, .02, .76), (u, 1.8, z0 + 1.2), 0); q.b(('mu_gold', 'cream', 'mu_teal')[k], (.4, .01, .4), (u - .12, 1.785, z0 + 1.25), 0, tilt=RY(20 + 25 * k))
    [window(f, o) for o in wn]; [window(q, o) for q in (L, R_) for o in sd]
    # the porch: floor, steps, cheek blocks, columns, inner pilasters, three bronze doors under fanlights
    pw, pd = 16.6, 4.6; yp = y0 - pd; box(M, 'stone', (pw, pd, .12), (0, y0 - pd / 2, ZF - .06), .01); box(M, 'stone2', (pw - .1, pd, ZF - .12), (0, y0 - pd / 2, (ZF - .12) / 2), .01)
    for i in range(6):
        for j in range(2): box(M, ('stone2', 'stone')[(i + j) % 2], (2.6, 2.1, .014), (-6.9 + 2.76 * i, y0 - 1.3 - 2.15 * j, ZF + .003), 0)
    n = 12; [box(M, 'stone', (13.0, .37, ZF * (n - k) / n), (0, yp - .36 * k - .18, ZF * (n - k) / n / 2), .014, 2) for k in range(1, n)]; box(M, 'stone', (13.0, .4, ZF), (0, yp - .1, ZF / 2), .014)
    for s in (-1, 1):
        for x in (3.4,): iron(M, P, [(s * x, yp - .2, ZF + .92), (s * x, yp - 4.1, .95)], .024, 'bronze'); [iron(M, P, [(s * x, yp - q, z), (s * x, yp - q, z + .92)], .02, 'bronze') for q, z in ((.2, ZF), (2.1, ZF * .5), (4.1, .03))]
        x = s * 7.45; box(M, 'stone2', (1.9, 4.7, ZF - .1), (x, yp - 2.1, (ZF - .1) / 2), .03, 3); box(M, 'stone', (2.1, 4.9, .2), (x, yp - 2.1, ZF), .04, 3); box(M, 'stone', (1.4, 2.5, .5), (x, yp - 2.6, ZF + .35), .03, 3); box(M, 'stone', (1.55, 2.65, .1), (x, yp - 2.6, ZF + .63), .03, 3)
        P.append(turned(M, 'bronze', [(0, 0), (.34, 0), (.34, .08), (.2, .14), (.12, .3), (.09, .6), (.075, 1.9), (.13, 1.96), (.09, 2.04), (.2, 2.16), (.2, 2.2), (0, 2.2)], (x, yp - .55, ZF + .1), segs=24)); P.append(turned(M, 'porchl', [(0, 0), (.2, .05), (.28, .26), (.2, .48), (0, .54)], (x, yp - .55, ZF + 2.3), segs=24))
    zc = zt - ZF
    for x in COLX: order(M, P, x, yp + .75, ZF, zc)
    for x in COLX: f.b('stone', (.82, .2, zc), (x, -.08, ZF + zc / 2), .012, 2); f.b('stone', (1.0, .28, .3), (x, -.1, ZF + .2), .02, 2); f.b('stone', (1.02, .3, .34), (x, -.1, zt - .2), .03, 3)
    fr = Wall(M, P, pw, ((0, yp + .3, 0), 0), 6); entab(fr, zt, text='EMPIRE CITY MUSEUM')
    for s in (-1, 1): sidew = Wall(M, P, pd - .1, ((s * pw / 2, y0 - pd / 2 + .15, 0), 90 * s), 7); entab(sidew, zt)
    box(M, 'stone', (pw - .4, pd - .3, .1), (0, y0 - pd / 2 + .15, zt + .02), 0); [box(M, 'stone', (.3, pd - .4, .22), (x, y0 - pd / 2 + .15, zt - .08), .01) for x in COLX]
    for i in range(5):
        x = (COLX[i] + COLX[i + 1]) / 2; [box(M, 'stone', (2.2 - .5 * k, 3.4 - .5 * k, .05), (x, y0 - pd / 2, zt - .05 + .02 * k), .01) for k in range(2)]
        if i % 2 == 0: iron(M, P, [(x, y0 - pd / 2, zt - .1), (x, y0 - pd / 2, zt - 1.3)], .014, 'bronze'); P.append(turned(M, 'bronze', [(0, .16), (.06, .12), (.24, 0), (.24, -.04), (.2, -.04)], (x, y0 - pd / 2, zt - 1.45), segs=8)); P.append(turned(M, 'porchl', [(.2, 0), (.24, -.5), (.12, -.62), (0, -.62)], (x, y0 - pd / 2, zt - 1.49), segs=8)); [iron(M, P, [(x + .21 * math.cos(a), y0 - pd / 2 + .21 * math.sin(a), zt - 1.49), (x + .25 * math.cos(a), y0 - pd / 2 + .25 * math.sin(a), zt - 1.99)], .008, 'bronze') for a in [k * TAU / 8 for k in range(8)]]
    # the gable: raking cornices, and the city at work carved in it
    zg, rise, hw = H - .14, 2.75, pw / 2 + .55; yg = yp - .1
    P.append(C.loft('tym', [[(-hw + .4, y, zg), (hw - .4, y, zg), (0, y, zg + rise - .15)] for y in (yg + .55, y0 + 1.5)], M['stone'], closed=True, cap_start=True, cap_end=True, smooth=False, uv=.5)); l = math.hypot(hw, rise); a = math.degrees(math.atan2(rise, hw))
    for s in (-1, 1):
        T = Matrix.Translation((s * hw / 2, 0, zg + rise / 2)) @ RY(s * a)
        ST.add('stone', (l + .1, .75, .16), (0, yg + .3, .02), .02, T, 2); ST.add('stone', (l + .16, .9, .13), (0, yg + .24, .16), .04, T, 3); [ST.add('stone', (.16, .16, .15), (-l / 2 + .5 + k * .3, yg + .5, -.12), .008, T) for k in range(int(l / .3) - 3)]
        slabs = C.loft('gr', [[(s * hw, yg - .1, zg + .22), (0, yg - .1, zg + rise + .24)], [(s * hw, y0 + 1.5, zg + .22), (0, y0 + 1.5, zg + rise + .24)]], M['copr'], closed=False, smooth=False, uv=.6); C.solidify(slabs, .05); P.append(slabs)
    yr = yg + .5; rel = lambda m, prof, x, z, rot=None, seg=28: P.append(at(turned(M, m, prof, segs=seg), (x, yr, z), RX(90) if rot is None else rot))
    rel('stone', [(0, .16), (.52, .14), (.6, .08), (.66, 0)], 0, zg + 1.15); [box(M, 'stone', (1.16, .16, .06), (0, yr - .06, zg + 1.15), .01, tilt=RY(k * 45)) if False else ST.add('stone', (1.16, .1, .07), (0, 0, 0), .012, Matrix.Translation((0, yr - .13, zg + 1.15)) @ RY(k * 45)) for k in range(4)]; rel('stone', [(0, .26), (.13, .24), (.15, 0)], 0, zg + 1.15)
    for s in (-1, 1):
        # an open book, a ship's prow (left), a printer's roller and sheets (right), long leaves running to the corners
        for e in (-1, 1): ST.add('stone', (.55, .1, .75), (e * .28, 0, 0), .02, Matrix.Translation((s * 1.45, yr - .05, zg + .62)) @ RZ(e * 14), 2); [ST.add('stone', (.4, .03, .025), (e * .28, -.07, .22 - k * .11), 0, Matrix.Translation((s * 1.45, yr - .05, zg + .62)) @ RZ(e * 14)) for k in range(5)]
        for k in range(9):
            x = s * (4.6 + k * .36); hh = max(.12, rise * (1 - abs(x) / hw) - .32); lf = C.loft('lf', [[(x + s * (t - .5) * .5 + q * .1 * math.sin(math.pi * t) , yr - .02 - .1 * math.sin(math.pi * t) * (1 - abs(q)), zg + .12 + hh * (.15 + .7 * t) + q * .07 * math.sin(math.pi * t)) for q in (-1, 0, 1)] for t in [i / 6 for i in range(7)]], M['stone'], closed=False, smooth=True, uv=.5); C.solidify(lf, .04); P.append(lf)
    hull = C.loft('hull', [[(-3.9 + t * 1.5, yr - .02 - .22 * math.sin(math.pi * min(1, t * .9 + .1)) * w_, zg + .2 + q * (.5 + .25 * t)) for q, w_ in ((0, .3), (.4, .9), (1, 1))] for t in [i / 8 for i in range(9)]], M['stone'], closed=False, smooth=True, uv=.5); C.solidify(hull, .05); P.append(hull); [ST.add('stone', (.07, .07, z), (x, yr - .06, zg + .75 + z / 2), .01) for x, z in ((-3.35, .62), (-2.85, .85))]; [ST.add('stone', (.42, .05, .3), (x, yr - .1, zg + z), .03, None, 2) if False else box(M, 'stone', (.42, .06, .3), (x, yr - .1, zg + z), .03, 2) for x, z in ((-3.35, 1.1), (-2.85, 1.2), (-2.85, 1.52))]
    P.append(at(turned(M, 'stone', [(0, -.55), (.22, -.55), (.24, -.45), (.24, .45), (.22, .55), (0, .55)], segs=24), (3.1, yr - .02, zg + .75), RY(90))); box(M, 'stone', (1.3, .1, .06), (3.1, yr - .16, zg + 1.05), .01); [ST.add('stone', (.62, .05, .5), (0, 0, 0), .01, Matrix.Translation((3.1 + e * .3, yr - .04, zg + .3)) @ RY(e * 8)) for e in (-1, 1)]
    # doors
    for u, wd, z0, z1 in en:
        f.b('stone', (wd + .7, .26, .3), (u, -.06, z1 + .15), .02, 2); [f.b('stone', (.3, .24, z1 - z0), (u + s * (wd / 2 + .12), -.05, (z0 + z1) / 2), .014, 2) for s in (-1, 1)]; f.b('bronze', (wd, .14, .12), (u, .24, z0 + 3.0), .01); f.b('hallw', (wd + 2.4, .03, 4.6), (u, 4.2, z0 + 2.2), 0); f.b('stone', (wd + 2.4, 4.0, .02), (u, 2.2, z0 + .01), 0)
        for s in (-1, 1):
            f.b('bronze', (wd / 2 - .02, .08, .16), (u + s * wd / 4, .24, z0 + .1), .006); f.b('bronze', (wd / 2 - .02, .08, .12), (u + s * wd / 4, .24, z0 + 2.88), .006); [f.b('bronze', (.09, .08, 2.9), (u + s * (.05 + e * (wd / 2 - .11)), .24, z0 + 1.48), .006) for e in (0, 1)]; f.b('clear', (wd / 2 - .2, .012, 2.7), (u + s * wd / 4, .24, z0 + 1.5), 0); f.put(pipe(M, 'bronzeh', [(u + s * .13, .13, z0 + .8), (u + s * .13, .13, z0 + 1.7)], .022)); [f.b('bronze', (wd / 2 - .2, .04, .03), (u + s * wd / 4, .24, z0 + z), 0) for z in (.75, 2.2)]
        f.b('clear', (wd, .012, 1.1), (u, .24, z0 + 3.6), 0); [f.b('bronze', (.03, .06, 1.1), (u + (k - 3) * wd / 7, .24, z0 + 3.6), 0) for k in range(7)]; f.b('bronze', (wd, .08, .07), (u, .24, z1 - .04), .004)
    # niches between the wing windows with a bronze figure each; the names cut under the cornice
    for s in (-1, 1):
        u = s * 14.3; f.b('stone', (1.7, .24, 4.6), (u, -.04, ZF + 3.0), .016, 2); q = C.loft('ni', [[(u + .6 * math.cos(a), .16 - .36 * 1 + .02 - .32 * math.sin(a) * -1 - .32, z) for a in [math.pi * i / 10 for i in range(11)]] for z in (ZF + 1.3, ZF + 4.4)], M['stone2'], closed=False, smooth=True, uv=.6) if False else None
        f.b('stone2', (1.1, .03, 3.3), (u, -.17, ZF + 3.0), .0); f.b('stone', (1.5, .7, .2), (u, -.3, ZF + .95), .03, 3); [f.b('stone', (.24, .5, .5), (u + e * .45, -.22, ZF + .62), .05, 3) for e in (-1, 1)]
        # an urn with laurel
        f.put(turned(M, 'bronze', [(0, 0), (.26, 0), (.26, .06), (.12, .14), (.1, .3), (.2, .4), (.38, .7), (.42, 1.0), (.36, 1.2), (.24, 1.34), (.24, 1.44), (.34, 1.52), (.34, 1.56), (0, 1.56)], (u, -.36, ZF + 1.06), segs=30)); [f.put(C.tube('hd', [(u + e * .38, -.36, ZF + 1.8), (u + e * .58, -.36, ZF + 2.0), (u + e * .56, -.36, ZF + 2.35), (u + e * .3, -.36, ZF + 2.45)], radius=.03, mat=M['bronze'], res=3, bevel_res=2)) for e in (-1, 1)]
        f.b('stone', (1.9, .4, .14), (u, -.12, ZF + 5.4), .03, 3)
    for q, names in ((L, ('PAINTERS  ·  PRINTERS  ·  BUILDERS',)), (R_, ('SAILORS  ·  MAKERS  ·  FLYERS',))): q.put(letters(names[0], .42, M['bronze'], (0, -.055, zt + 1.05), depth=.03, bevel=.005))
    # the back: the art dock, a steel door, a lamp, bins kept by it
    b.b('d_black', (3.1, .08, 3.1), (dk[0], .2, 1.7), 0); [b.b('galv', (3.0, .05, .28), (dk[0], .14, .35 + k * .31), .01) for k in range(10)]; b.b('concr', (3.8, 1.6, .9), (dk[0], -.85, .02), .02); b.b('d_black', (4.2, 1.7, .12), (dk[0], -.8, 3.6), .02); b.b('porchl', (.5, .12, .08), (dk[0], -.3, 3.48), .01); b.put(letters('ART RECEIVING', .2, M['ink'], (dk[0], -1.66, 3.6), depth=.004, bevel=0)) if False else None
    # roof: a low hip of copper behind the parapet, three glass lanterns over the galleries
    box(M, 'silver', (W - .9, D - .9, .08), (0, 0, H + .1), 0)
    for x, wx, dy in ((0, 9.0, 13.0), (-13.4, 8.0, 15.0), (13.4, 8.0, 15.0)):
        box(M, 'stone', (wx + .5, dy + .5, 1.0), (x, 1.2, H + .6), .02); q = [(-wx / 2, -dy / 2), (wx / 2, -dy / 2), (wx / 2, dy / 2), (-wx / 2, dy / 2)]; zz = H + 1.1; rg = dy / 2 - wx / 2; hh = wx * .27; e = [(x - wx / 2, 1.2 - dy / 2, zz), (x + wx / 2, 1.2 - dy / 2, zz), (x + wx / 2, 1.2 + dy / 2, zz), (x - wx / 2, 1.2 + dy / 2, zz)]; t0, t1 = (x, 1.2 - rg, zz + hh), (x, 1.2 + rg, zz + hh)
        o = C.mesh_obj('box', e + [t0, t1], [(0, 1, 4), (1, 2, 5, 4), (2, 3, 5), (3, 0, 4, 5)], M['sky']); C.uv_box(o, 1); P.append(o)
        for s in (-1, 1):
            m = 14; [iron(M, P, [(x + s * wx / 2, 1.2 + yy, zz + .03), (x + s * max(0, wx / 2 - (dy / 2 - abs(yy)) ) if abs(yy) > rg else x, 1.2 + yy, zz + .03 + hh * min(1, (dy / 2 - abs(yy)) / (wx / 2)))], .03, 'copr') for yy in [-dy / 2 + (k + .5) * dy / m for k in range(m)]]
            [iron(M, P, [(x + xx, 1.2 + s * dy / 2, zz + .03), (x + xx, 1.2 + s * (dy / 2 - (wx / 2 - abs(xx))), zz + .03 + hh * (wx / 2 - abs(xx)) / (wx / 2))], .03, 'copr') for xx in [-wx / 2 + (k + .5) * wx / 8 for k in range(8)]]
            for y1 in (-1, 1): iron(M, P, [(x + s * wx / 2, 1.2 + y1 * dy / 2, zz + .04), (x, 1.2 + y1 * rg, zz + hh + .04)], .06, 'copr')
        iron(M, P, [(x, 1.2 - rg, zz + hh + .05), (x, 1.2 + rg, zz + hh + .05)], .08, 'copr'); [box(M, 'copr', (wx + .2, .1, .12), (x, 1.2 + s * dy / 2, zz + .03), .02) or box(M, 'copr', (.1, dy + .2, .12), (x + s * wx / 2, 1.2, zz + .03), .02) for s in (-1, 1)]
    acunit(M, P, 7, 9, H + .14); acunit(M, P, -6.8, 9.4, H + .14)
    # green against the stone
    for s in (-1, 1): [clipped(M, P, s * (10.0 + i * 1.12), y0 - 1.0, .56, .95, 21 + i + s * 9) for i in range(9)]; box(M, 'stone', (10.6, .22, .3), (s * 14.4, y0 - 1.95, .15), .02, 2); box(M, 'soil', (10.4, 1.7, .12), (s * 14.4, y0 - 1.0, .08), .02); [flower(M, P, s * (9.6 + i * .42), y0 - 1.65 - .1 * (i % 2), .12, .22, i, ('petalw', 'petalv')) for i in range(24)]
    return done(M, P, 'the city museum', dir=(.42, -1, .2), zoom=1.0)


def taper(M, m, pts, rs, n=16, k=5):
    """a tube through the points whose thickness changes along it"""
    V = [Vector(p) for p in pts]; path = []
    for i in range(len(V) - 1):
        a, b, c, d = V[max(0, i - 1)], V[i], V[i + 1], V[min(len(V) - 1, i + 2)]
        for j in range(k + (i == len(V) - 2)):
            t = j / k; path.append((.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3), rs[i] + (rs[i + 1] - rs[i]) * (t * t * (3 - 2 * t))))
    R = []
    for i, (p, r) in enumerate(path):
        t = (path[min(i + 1, len(path) - 1)][0] - path[max(0, i - 1)][0]).normalized(); u = Vector((1, 0, 0)); w = t.cross(u).normalized()
        R.append([tuple(p + (u * math.cos(q) + w * math.sin(q)) * r) for q in [e / n * TAU for e in range(n)]])
    return C.loft('tp', R, M[m], closed=True, cap_start=True, cap_end=True, smooth=True, uv=.6)


def heron():
    """a bronze river heron, one foot drawn up, its breast rubbed bright by every child who passes"""
    M, P = new(); box(M, 'stone', (1.1, 1.7, .12), (0, 0, .06), .02, 2); Q = lambda pts, rs, m='bronze', n=16: P.append(C.loft('hb', [[(x + r * math.cos(a), y + r * .9 * math.sin(a) * cy, z + r * math.sin(a) * cz) for a in [i / n * TAU for i in range(n)]] for (x, y, z), r, cy, cz in ((p, q[0], q[1], q[2]) for p, q in zip(pts, rs))], M[m], closed=True, cap_start=True, cap_end=True, smooth=True, uv=.6))
    # body: rings along its length, tail (+y) to breast (-y)
    body = [(0, .95, 1.52, .02), (0, .78, 1.55, .10), (0, .5, 1.66, .19), (0, .2, 1.8, .255), (0, -.08, 1.93, .27), (0, -.3, 2.03, .23), (0, -.44, 2.1, .16), (0, -.5, 2.16, .1)]
    ringd = lambda c, r, d, sx=1: [(c[0] + r * sx * math.cos(a), c[1] + r * math.sin(a) * d[1], c[2] + r * math.sin(a) * d[2]) for a in [i / 18 * TAU for i in range(18)]]
    P.append(C.loft('body', [ringd((x, y, z), r, (0, .35, .94), .82) for x, y, z, r in body], M['bronze'], closed=True, cap_start=True, cap_end=True, smooth=True, uv=.6))
    neck = [(0, -.34, 2.03), (0, -.6, 2.17), (0, -.74, 2.42), (0, -.6, 2.62), (0, -.44, 2.8), (0, -.42, 3.02), (0, -.54, 3.18)]; [P.append(taper(M, 'bronze', neck, [.2, .15, .105, .086, .074, .066, .07]))]; P.append(at(turned(M, 'bronze', [(0, -.2), (.09, -.13), (.13, 0), (.1, .14), (.05, .24)], segs=18), (0, -.5, 2.17), RX(35)))
    P.append(at(turned(M, 'bronze', [(0, -.13), (.055, -.1), (.082, -.02), (.075, .07), (.04, .15), (.026, .2), (.016, .36), (0, .56)], segs=16), (0, -.56, 3.2), RX(97))); P.append(C.tube('cr', [(0, -.5, 3.27), (0, -.3, 3.3), (0, -.08, 3.2)], radius=.012, mat=M['bronze'], res=5, bevel_res=2)); [P.append(at(turned(M, 'ink', [(0, -.012), (.014, 0), (0, .012)], segs=10), (s * .066, -.62, 3.235))) for s in (-1, 1)]
    for s in (-1, 1):                                    # a folded wing of long feathers
        for k in range(11):
            t = k / 10; a0, b0 = (s * (.2 + .02 * math.sin(3 * t)), -.28 + .3 * t, 2.12 - .1 * t), (s * (.1 - .05 * t), .62 + .42 * t - .5 * (1 - t) * .4, 1.72 - .2 * t - .16 * (1 - t)); lf = C.loft('fe', [[tuple(Vector(a0).lerp(Vector(b0), u) + Vector((s * (.045 * math.sin(math.pi * u) + .012 * (10 - k) * .2), 0, q * .062 * math.sin(math.pi * min(1, u * .8 + .16))))) for q in (-1, 0, 1)] for u in [i / 7 for i in range(8)]], M['bronze'], closed=False, smooth=True, uv=.5); C.solidify(lf, .012); P.append(lf)
    lg = lambda pts: P.append(C.tube('lg', pts, radius=.026, mat=M['bronze'], res=2, bevel_res=3)); lg([(.07, .05, 1.62), (.07, .0, .95), (.07, .05, .14)]); lg([(-.07, .08, 1.62), (-.07, -.28, 1.22), (-.07, .04, .84)]); [P.append(at(turned(M, 'bronze', [(0, -.045), (.04, 0), (0, .045)], segs=12), p)) for p in ((.07, .0, .95), (-.07, -.28, 1.22))]
    [P.append(C.tube('toe', [(.07, .05, .15), (.07 + .24 * math.sin(a), .05 - .26 * math.cos(a), .135)], radius=.014, mat=M['bronze'], res=1, bevel_res=2)) for a in (-.7, 0, .7, math.pi)]; [P.append(C.tube('toe', [(-.07, .04, .84), (-.07 + .1 * math.sin(a), .12, .7)], radius=.012, mat=M['bronze'], res=1, bevel_res=2)) for a in (-.6, 0, .6)]
    P.append(at(turned(M, 'bronzeh', [(0, .012), (.1, .006), (.13, 0)], segs=20), (0, -.63, 2.2), RX(70))); [P.append(C.tube('rd', [(x, y, .12), (x + dx * .4, y, .6), (x + dx, y - .05, z)], radius=.012, mat=M['bronze'], res=4, bevel_res=2)) for x, y, dx, z in ((-.3, .3, -.08, 1.1), (-.36, .22, -.2, .9), (-.26, .4, .06, 1.25), (.34, .42, .14, .85))]
    [P.append(at(turned(M, 'bronze', [(0, 0), (.026, .02), (.028, .16), (0, .19)], segs=10), p)) for p in ((-.38, .25, 1.08), (-.2, .35, 1.23))]
    return done(M, P, 'a bronze heron', dir=(.8, -1, .3))


def banner():
    """a tall cloth banner on its bronze pole for what is on now"""
    M, P = new(); P.append(turned(M, 'bronze', [(0, 0), (.24, 0), (.24, .06), (.12, .12), (.07, .4), (.05, 6.2), (.09, 6.25), (.06, 6.35), (0, 6.5)], (0, 0, 0), segs=20))
    for s, m, t in ((-1, 'ban_t', ('THE', 'IRONCLADS')), (1, 'ban_r', ('BONES', 'OF THE BAY'))):
        iron(M, P, [(0, 0, 5.9), (s * 1.12, 0, 5.9)], .022, 'bronze'); iron(M, P, [(0, 0, 2.7), (s * 1.12, 0, 2.7)], .018, 'bronze'); o = C.loft('cl', [[(s * (.1 + .96 * u), .05 * math.sin(3 * v + 2.2 * u) * math.sin(math.pi * v), 5.88 - 3.16 * v) for u in [i / 8 for i in range(9)]] for v in [j / 14 for j in range(15)]], M[m], closed=False, smooth=True, uv=.7); C.solidify(o, .012); P.append(o)
        for e in (-1, 1):
            y = e * .075; r = RZ(0 if e < 0 else 180); P.append(at(letters(t[0], .24 if len(t[0]) > 3 else .15, M['cream'], (0, 0, 0), depth=.003, bevel=0), (s * .58, y, 3.55), r)); P.append(at(letters(t[1], .125, M['cream'], (0, 0, 0), depth=.003, bevel=0), (s * .58, y, 3.24), r)); P.append(at(letters('CITY MUSEUM', .07, M['ban_g'], (0, 0, 0), depth=.003, bevel=0), (s * .58, y, 2.94), r))
            if s < 0: [ST.add('cream', (a, .004, .07), (s * .58, y, z), .0) for a, z in ((.8, 4.4), (.66, 4.5), (.3, 4.62), (.16, 4.72))]
            else: [P.append(C.tube('rb', [(s * .58 + q * .34 * math.sin(k), y, 4.1 + .16 * i + .1 * math.cos(k)) for k in [j / 8 * math.pi * .55 for j in range(9)]], radius=.016, mat=M['cream'], res=1, bevel_res=1)) for i in range(7) for q in (-1, 1)]; ST.add('cream', (.05, .006, 1.2), (s * .58, y, 4.62), 0)
    return done(M, P, 'a museum banner', dir=(.3, -1, .2))


BUILD = dict(mz_museum=museum, mz_heron=heron, mz_banner=banner)
if __name__ == '__main__':
    C.run(BUILD)
