"""What the city's festivals are made of (src/festPlan.js places it on the days of src/occasions.js FESTS).
    .tools/blender.sh -b -t 6 --python tools/city/fest.py -- fs_hut_cocoa
Fronts face -Y (the game's +Z), origin on the ground. Looked up first (2026-12-27, links in PROGRESS.md): market huts are three metres by a little over two, eaves at 1.9 m, ridge at 2.4, a porch over the counter, flaps
that swing up; street tents are ten feet square; aisles ten to twenty feet; a small stage is twenty feet square on a two-foot riser. Every name and sign is our own.
"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lofts as L_
from lofts import H_, F, C, ST, Wall, box, at, flat, glow, pipe, turned, RX, RY, RZ, TAU, Matrix, Vector, BR, PT, done, new, iron, letters, bar, lights, table, Rn, flower, aboard
import bpy
wood = lambda n, t, a='Wood051': (lambda: C.pbr(n, asset=a, tint=t, mix=.85, rough=.78, normal=.9))
cl = lambda n, t: (lambda: C.pbr(n, asset='Fabric026', tint=t, mix=.95, rough=.85, normal=.6))
F.Lazy.MAKE.update({'pine': wood('fs_pine', (.52, .33, .17)), 'pined': wood('fs_pine_dark', (.25, .14, .07)), 'shake': wood('fs_shakes', (.17, .11, .075)), 'needle': lambda: flat('fs_needle_leaf', (.03, .115, .04), .75), 'needle2': lambda: flat('fs_needle_leaf2', (.05, .16, .06), .75), 'bark': wood('fs_bark', (.13, .085, .055)),
    'b_red': lambda: flat('fs_ball_red', (.55, .02, .02), .12, coat=.8), 'b_gold': lambda: flat('fs_ball_gold', (.78, .50, .10), .2, metal=.9), 'b_silver': lambda: flat('fs_ball_silver', (.75, .77, .80), .15, metal=.9), 'b_blue': lambda: flat('fs_ball_blue', (.03, .10, .42), .12, coat=.8), 'b_green': lambda: flat('fs_ball_green', (.02, .22, .08), .12, coat=.8),
    'ribbon': cl('canvas_ribbon_red', (.62, .02, .03)), 'wool_r': cl('canvas_wool_red', (.50, .05, .05)), 'wool_g': cl('canvas_wool_green', (.06, .23, .12)), 'wool_c': cl('canvas_wool_cream', (.82, .75, .62)), 'wool_b': cl('canvas_wool_blue', (.07, .13, .30)),
    'mug': lambda: flat('fs_mug', (.55, .06, .05), .25, coat=.6), 'cocoa': lambda: flat('fs_cocoa', (.10, .04, .02), .4), 'marsh': lambda: flat('fs_marshmallow', (.93, .90, .85), .7), 'ginger': lambda: flat('fs_gingerbread', (.36, .17, .06), .8), 'icing': lambda: flat('fs_icing', (.94, .93, .90), .5), 'crust': lambda: flat('fs_crust', (.60, .34, .12), .7), 'berry': lambda: flat('fs_berry', (.24, .02, .05), .3, coat=.5),
    'ice': lambda: flat('fs_ice', (.62, .74, .80), .08, coat=.6), 'lantr': lambda: glow('lantern_red', (.75, .04, .02), (1, .16, .05), 1.2), 'lanty': lambda: glow('lantern_gold', (.90, .48, .06), (1, .55, .12), 1.2), 'cv_r': cl('canvas_fest_red', (.66, .05, .04)), 'cv_w': cl('canvas_fest_white', (.90, .87, .80)), 'cv_b': cl('canvas_fest_blue', (.05, .16, .40)), 'cv_g': cl('canvas_fest_green', (.05, .30, .14)), 'cv_o': cl('canvas_fest_orange', (.80, .32, .04)), 'cv_y': cl('canvas_fest_gold', (.85, .58, .10)),
    'pump': lambda: flat('fs_pumpkin', (.78, .24, .02), .45, coat=.3), 'pump2': lambda: flat('fs_pumpkin_pale', (.82, .68, .42), .5, coat=.2), 'pstem': lambda: flat('fs_stem', (.17, .16, .05), .9), 'straw': lambda: C.pbr('fs_straw', asset='Fabric048', tint=(.72, .54, .22), mix=.9, rough=.95, normal=1.2), 'corn': lambda: flat('fs_corn_leaf', (.42, .34, .12), .85), 'corn2': lambda: flat('fs_corn_leaf2', (.52, .43, .20), .85), 'ear': lambda: flat('fs_corn_ear', (.86, .60, .08), .5),
    'crab': lambda: flat('fs_crab', (.66, .13, .03), .4, coat=.3), 'paper': lambda: flat('fs_paper', (.62, .59, .52), .9), 'speck': lambda: flat('fs_seasoning', (.42, .10, .03), .9), 'grille_': lambda: flat('fs_speaker_mesh', (.03, .03, .032), .7), 'skin_d': lambda: flat('fs_drumhead', (.88, .86, .80), .5), 'shell_r': lambda: flat('fs_drum_red', (.45, .02, .03), .2, coat=.8), 'brass_': lambda: flat('fs_brass', (.72, .50, .16), .25, metal=1),
    'spot_w': lambda: glow('fs_spot_warm', (1, .82, .55), (1, .70, .35), 2.5), 'spot_c': lambda: glow('fs_spot_cool', (.65, .80, 1), (.40, .62, 1), 2.5), 'spot_p': lambda: glow('fs_spot_pink', (1, .4, .7), (1, .18, .55), 2.5), 'steam': lambda: flat('fs_pot', (.42, .43, .45), .3, metal=.9), 'grn': lambda: flat('fs_greens', (.10, .28, .05), .6), 'skew': lambda: flat('fs_grilled', (.34, .12, .04), .45, coat=.3)})


def ball(M, P, m, x, y, z, r, sx=1.0, sz=1.0): P.append(turned(M, m, [(0, r * sz)] + [(r * sx * math.sin(math.pi * k / 7), r * sz * math.cos(math.pi * k / 7)) for k in range(1, 7)] + [(0, -r * sz)], (x, y, z), segs=12))


def swag(M, P, a, b, sag=.16, m='needle', r=.055, n=34, seed=1, balls=True):
    """a rope of cut pine from a to b, with a bauble here and there"""
    a, b, R = Vector(a), Vector(b), Rn(seed); f = lambda t: a + (b - a) * t - Vector((0, 0, sag * 4 * t * (1 - t))); n = max(6, round((b - a).length * n)); P.append(C.tube('sw', [tuple(f(k / 12)) for k in range(13)], radius=r * .35, mat=M[m], res=1, bevel_res=1))
    for k in range(n * 3): p = f(R.random()); q = Matrix.Translation(p) @ RX(R.uniform(0, 360)) @ RZ(R.uniform(0, 360)) @ Matrix.Translation((0, 0, r * .6)); ST.add((m, 'needle2')[k % 3 == 0], (.007, .012, r * 1.5), (0, 0, 0), 0, q)
    if balls: [ball(M, P, ('b_red', 'b_gold')[k % 2], *(f((k + .5) / max(2, round((b - a).length * 2.2))) - Vector((0, .05, .05))), .035) for k in range(max(2, round((b - a).length * 2.2)))]


def wreath(M, P, x, y, z, R=.2, seed=1):
    r = Rn(seed)
    for k in range(230): t = r.uniform(0, TAU); q = Matrix.Translation((x + R * math.cos(t), y, z + R * math.sin(t))) @ RY(-math.degrees(t) + r.uniform(-60, 60)) @ RX(r.uniform(-70, 70)) @ Matrix.Translation((0, 0, .03)); ST.add(('needle', 'needle2')[k % 3 == 0], (.008, .012, .1), (0, 0, 0), 0, q)
    [ball(M, P, 'berry', x + R * math.cos(t), y - .05, z + R * math.sin(t), .016) for t in (r.uniform(0, TAU) for _ in range(9))]; [ST.add('ribbon', (.05, .012, .17), (0, 0, 0), .004, Matrix.Translation((x + s * .045, y - .05, z - R - .05)) @ RY(-s * 18)) for s in (-1, 1)]; [ST.add('ribbon', (.1, .02, .06), (0, 0, 0), .02, Matrix.Translation((x + s * .055, y - .06, z - R + .03)) @ RY(s * 24)) for s in (-1, 1)]


# ---------------------------------------------------------------- what is on the counters. g(M, P, x0, x1, y0, y1, z): a board from x0..x1, its front edge y0, top at z
def g_cocoa(M, P, x0, x1, y0, y1, z):
    for k in range(9): x, y = x0 + .15 + (k % 5) * .15, y0 + .1 + (k // 5) * .15; P.append(turned(M, 'mug', [(0, 0), (.036, 0), (.04, .09), (.034, .09), (.032, .02)], (x, y, z), segs=14)); P.append(turned(M, 'cocoa', [(0, .078), (.034, .078)], (x, y, z), segs=12)); P.append(C.tube('hd', [(x + .038, y, z + .075), (x + .068, y, z + .06), (x + .066, y, z + .03), (x + .038, y, z + .02)], radius=.006, mat=M['mug'], res=2, bevel_res=1)); [box(M, 'marsh', (.016, .016, .014), (x + a, y + b, z + .084), .004) for a, b in ((.012, 0), (-.01, .012), (-.004, -.014))]
    for x, c in ((x1 - .75, 'steam'), (x1 - .3, 'steam')): P.append(turned(M, c, [(0, 0), (.17, 0), (.18, .04), (.18, .34), (.12, .42), (.03, .44), (.03, .48), (0, .49)], (x, (y0 + y1) / 2, z), segs=28)); P.append(pipe(M, 'brass_', [(x, (y0 + y1) / 2 - .17, z + .09), (x, (y0 + y1) / 2 - .25, z + .09), (x, (y0 + y1) / 2 - .25, z + .05)], .012, True))
    P.append(turned(M, 'clear', [(.09, 0), (.095, .2), (.07, .22)], (x0 + 1.05, y0 + .16, z), segs=18)); box(M, 'pine', (.46, .32, .03), (x0 + 1.45, y0 + .22, z + .015), .006); [P.append(turned(M, 'skew', [(.016, .012), (.026, .026), (.043, .026), (.05, .012), (.043, 0), (.026, 0), (.016, .012)], (x0 + 1.3 + (k % 4) * .1, y0 + .12 + (k // 4) * .1, z + .03 + (k // 8) * .026), segs=14)) for k in range(12)]; [P.append(turned(M, 'mug', [(0, 0), (.036, 0), (.04, .09), (.034, .09)], (x0 + .12 + (k % 4) * .1, y1 - .1, z + (k // 4) * .092), segs=12)) for k in range(12)]; r = Rn(3); [box(M, 'marsh', (.03, .03, .03), (x0 + 1.05 + r.uniform(-.055, .055), y0 + .16 + r.uniform(-.055, .055), z + .02 + r.uniform(0, .14)), .008) for _ in range(40)]


def g_toys(M, P, x0, x1, y0, y1, z):
    r = Rn(5); n = round((x1 - x0) / .115)
    for k in range(n):
        x = x0 + (k + .5) * (x1 - x0) / n
        for j in range(3): c = r.choice(('b_red', 'b_gold', 'b_silver', 'b_blue', 'b_green')); y = y0 + .08 + j * .13; box(M, 'pine', (.1, .11, .03), (x, y, z + .015 + j * .05), .003); ball(M, P, c, x, y, z + .075 + j * .05, .042); P.append(turned(M, 'brass_', [(0, .02), (.012, .018), (.012, 0)], (x, y, z + .112 + j * .05), segs=8))
    for k in range(4): x = x0 + .3 + k * (x1 - x0 - .6) / 3; y = y1 - .1; P.append(turned(M, ('b_red', 'b_blue')[k % 2], [(0, 0), (.05, 0), (.052, .13), (.03, .14), (0, .14)], (x, y, z + .06), segs=14)); ball(M, P, 'marsh', x, y, z + .235, .038); P.append(turned(M, 'black', [(.045, 0), (.047, .11), (0, .11)], (x, y, z + .26), segs=14)); box(M, 'pined', (.12, .1, .06), (x, y, z + .03), .006)


def g_bake(M, P, x0, x1, y0, y1, z):
    r = Rn(6); n = round((x1 - x0) / .5)
    for k in range(n):
        x = x0 + (k + .5) * (x1 - x0) / n; box(M, 'pine', (.44, .34, .02), (x, y0 + .2, z + .012), .004); kind = k % 4
        for i in range(12):
            a, b = x - .165 + (i % 4) * .11, y0 + .09 + (i // 4) * .11
            if kind == 0: [box(M, 'ginger', s, (a + dx, b + dy, z + .03), .006) for s, dx, dy in (((.03, .075, .012), 0, 0), ((.075, .024, .012), 0, .012))]; P.append(turned(M, 'ginger', [(0, .012), (.019, .008), (.019, 0)], (a, b + .045, z + .024), segs=12)); [box(M, 'icing', (.007, .007, .004), (a, b + q, z + .038), .001) for q in (-.015, 0, .015)]
            elif kind == 1: P.append(turned(M, 'crust', [(0, .035), (.03, .032), (.047, .015), (.044, 0)], (a, b, z + .022), segs=14)); P.append(turned(M, 'icing', [(0, .042), (.02, .039), (.034, .03)], (a, b, z + .022), segs=12))
            elif kind == 2: P.append(turned(M, 'skew', [(.018, .012), (.026, .026), (.043, .026), (.05, .012), (.043, 0), (.026, 0), (.018, .012)], (a, b, z + .024), segs=16))
            else: P.append(turned(M, 'crust', [(.05, 0), (.054, .03), (.048, .032), (0, .026)], (a, b, z + .022), segs=16)); P.append(turned(M, 'berry', [(0, .034), (.038, .029)], (a, b, z + .022), segs=12))


def g_wool(M, P, x0, x1, y0, y1, z):
    r = Rn(8); c = ('wool_r', 'wool_g', 'wool_c', 'wool_b'); n = round((x1 - x0) / .33)
    for k in range(n): x = x0 + (k + .5) * (x1 - x0) / n; [box(M, c[(k + j) % 4], (.29 - r.uniform(0, .02), .34, .045), (x + r.uniform(-.008, .008), (y0 + y1) / 2, z + .025 + j * .046), .02, 3) for j in range(r.randint(2, 4))]
    for k in range(9): x = x0 + .12 + k * (x1 - x0 - .24) / 8; q = c[k % 4]; [box(M, q, (.13, .018, h), (x, y1 - .06 + s * .02, 1.78 - h / 2), .008) for s, h in ((-1, r.uniform(.45, .6)), (1, r.uniform(.4, .55)))]; [box(M, c[(k + 1) % 4], (.132, .022, .03), (x, y1 - .08, 1.78 - .1 - j * .1), .006) for j in range(3)]
    iron(M, P, [(x0, y1 - .06, 1.785), (x1, y1 - .06, 1.785)], .012, 'pined')


def hut(goods, title, seed, price='$5'):
    """a wooden market hut: pine boards, a shingled roof run out over the counter, its flap swung up and hung with pine and bulbs"""
    M, P = new(); W, D, E_, R_ = 3.0, 2.15, 1.98, 2.62; r = Rn(seed); n = 24
    for k in range(n):
        x = -W / 2 + (k + .5) * W / n; box(M, 'pine', (W / n - .004, .03, E_ + (R_ - E_) * (1 - abs(x) / (W / 2))), (x, D / 2, (E_ + (R_ - E_) * (1 - abs(x) / (W / 2))) / 2), .003, uv=.8); box(M, 'pine', (W / n - .004, .03, .92), (x, -D / 2, .46), .003, uv=.8)
        h = (R_ - E_) * (1 - abs(x) / (W / 2)) + .02; box(M, 'pine', (W / n - .004, .03, h), (x, -D / 2, E_ + h / 2 - .02), .003, uv=.8)
    for s in (-1, 1):
        for k in range(17): y = -D / 2 + (k + .5) * D / 17; box(M, 'pine', (.03, D / 17 - .004, E_), (s * W / 2, y, E_ / 2), .003, uv=.8)
        for y in (-D / 2, D / 2): box(M, 'pined', (.1, .1, E_), (s * (W / 2 - .01), y, E_ / 2), .008)
        # the roof: rows of cut shingles, out past the counter
        sl = math.degrees(math.atan2(R_ - E_, W / 2)); T = Matrix.Translation((0, -.24, R_ + .05)) @ RY(s * sl); Ln = math.hypot(R_ - E_, W / 2) + .24
        ST.add('pined', (Ln, D + .72, .03), (s * Ln / 2, 0, 0), .004, T)
        for i in range(9):
            y = -(D + .74) / 2
            while y < (D + .74) / 2 - .02: w = min(r.uniform(.09, .17), (D + .74) / 2 - y); ST.add('shake', (.21, w - .006, .016), (0, 0, 0), .003, T @ Matrix.Translation((s * (.1 + i * (Ln - .1) / 8.6), y + w / 2, .032 + r.uniform(0, .006))) @ RY(s * 4)); y += w
        ST.add('pined', (Ln + .02, .035, .15), (s * Ln / 2, -(D + .74) / 2, -.03), .006, T); ST.add('pined', (Ln + .02, .035, .15), (s * Ln / 2, (D + .74) / 2, -.03), .006, T)
        P.append(C.tube('br', [(s * (W / 2 - .06), -D / 2 - .02, 1.55), (s * (W / 2 - .06), -D / 2 - .5, E_ + .02)], radius=.028, mat=M['pined'], res=1, bevel_res=0))
    box(M, 'pined', (.14, D + .76, .05), (0, -.24, R_ + .1), .012); box(M, 'pined', (W + .1, .52, .045), (0, -D / 2 - .12, .945), .012, uv=.9); box(M, 'pined', (W, .08, .1), (0, -D / 2, E_ - .03), .008); [box(M, 'pined', (.05, .3, .05), (x, -D / 2 - .2, .85), .006) for x in (-1.2, 0, 1.2)]
    box(M, 'pined', (W - .1, D - .1, .05), (0, 0, .025), 0); box(M, 'pined', (W - .3, .3, .035), (0, D / 2 - .19, 1.3), .006); box(M, 'pined', (W - .3, .3, .035), (0, D / 2 - .19, 1.65), .006); r2 = Rn(seed + 4)
    for z in (1.32, 1.67):
        for k in range(15): x = -1.3 + k * .185; c = r2.choice(('mug', 'steam', 'crust', 'b_green', 'wool_c', 'b_gold')); P.append(turned(M, c, [(0, 0), (.05, 0), (.055, .1), (.045, .16), (.02, .17), (0, .17)], (x, D / 2 - .2, z), segs=12))
    goods(M, P, -W / 2 + .12, W / 2 - .12, -D / 2 - .34, -D / 2 + .1, .968)
    zf = lambda x: R_ + .05 - abs(x) * (R_ - E_) / (W / 2); y = -D / 2 - .63
    for s in (-1, 1): swag(M, P, (0, y, zf(0) - .04), (s * 1.66, y, zf(1.66) - .04), .05, seed=seed + s, r=.06); lights(M, P, (0, y - .06, zf(0) - .1), (s * 1.66, y - .06, zf(1.66) - .1), .03, .16)
    wreath(M, P, 0, y - .05, R_ - .2, .15, seed); box(M, 'pined', (2.5, .035, .4), (0, -D / 2 - .035, .5), .012, uv=.9); [box(M, 'b_gold', (2.42, .01, .012), (0, -D / 2 - .056, .5 + q), .002) for q in (-.165, .165)]; P.append(letters(title, .24 if len(title) < 11 else .2, M['icing'], (0, -D / 2 - .055, .5), depth=.008, bevel=.002)); [swag(M, P, (-1.5 + k * 1.0, -D / 2 - .4, .93), (-.5 + k * 1.0, -D / 2 - .4, .93), .1, r=.04, n=40, seed=seed + 7 + k) for k in range(3)]; [(ball(M, P, 'b_red', -1.0 + k, -D / 2 - .42, .9, .05), [ST.add('ribbon', (.03, .01, .16), (0, 0, 0), .003, Matrix.Translation((-1.0 + k + e * .03, -D / 2 - .42, .8)) @ RY(-e * 14)) for e in (-1, 1)]) for k in range(3)]
    for x in (-.7, .7): iron(M, P, [(x, -D / 2 + .3, E_ + .1), (x, -D / 2 + .3, E_ - .12)], .006); P.append(turned(M, 'porchl', [(0, 0), (.05, -.03), (.065, -.09), (.04, -.15), (0, -.16)], (x, -D / 2 + .3, E_ - .12), segs=16))
    aboard(M, P, W / 2 + .45, -D / 2 - .5, -14, (('TODAY', .11), (title.split()[-1], .085), (price, .15)))
    return done(M, P, 'a wooden market hut', dir=(.45, -1, .3))


def f_skewers(M, P, x0, x1, y0, y1, z):
    box(M, 'black', (1.3, .4, .16), (x0 + .75, (y0 + y1) / 2, z + .09), .02); [iron(M, P, [(x0 + .14 + k * .055, y0 + .06, z + .18), (x0 + .14 + k * .055, y1 - .06, z + .18)], .004) for k in range(23)]
    for k in range(13): x = x0 + .2 + k * .092; iron(M, P, [(x, y0 - .02, z + .2), (x, y1 - .04, z + .2)], .003, 'pine'); [box(M, ('skew', 'skew', 'grn', 'cv_r')[(j + k) % 4], (.036, .036, .03), (x, y0 + .08 + j * .045, z + .205), .01) for j in range(6)]
    r = Rn(2)
    for k in range(5): P.append(turned(M, ('cv_r', 'cv_y')[k % 2], [(0, 0), (.028, 0), (.028, .14), (.01, .17), (.006, .2), (0, .2)], (x1 - .16 - k * .08, y0 + .1, z), segs=12))
    [box(M, 'paper', (.17, .12, .035), (x1 - .85 + (k % 3) * .2, y0 + .12 + (k // 3) * .15, z + .02), .012) for k in range(6)]; [box(M, 'crust', (.13, .05, .035), (x1 - .85 + (k % 3) * .2, y0 + .12 + (k // 3) * .15, z + .05), .016, 3) for k in range(6)]


def f_produce(M, P, x0, x1, y0, y1, z):
    r = Rn(4); C_ = ('b_red', 'pump', 'ear', 'grn', 'berry', 'crust')
    for k in range(6):
        x = x0 + (k + .5) * (x1 - x0) / 6; wd = (x1 - x0) / 6 - .04
        for s, l in (((wd, .02, .13), (0, -.19)), ((wd, .02, .13), (0, .19)), ((.02, .38, .13), (-wd / 2, 0)), ((.02, .38, .13), (wd / 2, 0))): box(M, 'pine', s, (x + l[0], (y0 + y1) / 2 + l[1], z + .065), .003)
        for i in range(34): c = C_[k]; ball(M, P, c, x + r.uniform(-wd / 2 + .05, wd / 2 - .05), (y0 + y1) / 2 + r.uniform(-.14, .14), z + .09 + r.uniform(0, .06), r.uniform(.032, .044), 1, 1.0 if c != 'ear' else 1.7)


def f_pies(M, P, x0, x1, y0, y1, z):
    n = 7
    for k in range(n * 2):
        x = x0 + (k % n + .5) * (x1 - x0) / n; j = k // n; y = y0 + .13 + j * .27; h = z + j * .1; box(M, 'cv_w', (.3, .26, .1), (x, y, z + .05), .004) if j else None
        P.append(turned(M, 'steam', [(0, 0), (.09, 0), (.125, .035), (.13, .038)], (x, y, h + .005), segs=24)); c = ('berry', 'pump', 'crust')[k % 3]; P.append(turned(M, 'crust', [(.13, .036), (.135, .05), (.118, .056), (.108, .044)], (x, y, h + .005), segs=26)); P.append(turned(M, c, [(0, .05), (.112, .045)], (x, y, h + .005), segs=22))
        if k % 3 != 1: [ST.add('crust', (.21 - abs(q) * .9, .014, .006), (0, 0, 0), .002, Matrix.Translation((x, y, h + .058)) @ RZ(rz) @ Matrix.Translation((0, q, 0))) for rz in (45, -45) for q in (-.06, -.02, .02, .06)]


def tent(goods, title, a, b, seed):
    """a ten-foot street tent: steel legs, a peaked cloth top in two colours with a cut valance, a clothed table of food"""
    M, P = new(); H, h, W = 3.05, 2.15, 3.0; w2 = W / 2; n = 5
    for s in range(4):
        T = RZ(90 * s)
        for k in range(n * 2):
            x0, x1 = -w2 + k * W / (n * 2), -w2 + (k + 1) * W / (n * 2); m = M[(a, b)[k % 2]]; G = []
            for i in range(7): t = i / 6; q = 1 - t; zz = h + (H - h) * (t ** 1.25); G.append([tuple(T @ Vector(((x0 + (x1 - x0) * u / 3) * q, -w2 * q, zz - .02 * math.sin(math.pi * u / 3) * q))) for u in range(4)])
            P.append(C.loft('tt', G, m, closed=False, smooth=True, uv=.5)); P.append(C.loft('tv', [[tuple(T @ Vector((x0 + (x1 - x0) * u / 6, -w2 - .012, h)))for u in range(7)], [tuple(T @ Vector((x0 + (x1 - x0) * u / 6, -w2 - .02, h - .2 - .06 * math.sin(math.pi * u / 6)))) for u in range(7)]], m, closed=False, smooth=False, uv=.5))
    for x in (-1, 1):
        for y in (-1, 1): box(M, 'galv', (.045, .045, h), (x * (w2 - .03), y * (w2 - .03), h / 2), .004); box(M, 'dark', (.16, .16, .012), (x * (w2 - .03), y * (w2 - .03), .006), .002); P.append(turned(M, 'concr', [(0, 0), (.15, 0), (.15, .16), (0, .17)], (x * (w2 - .03), y * (w2 - .2), 0), segs=16))
        [iron(M, P, [(x * (w2 - .03), -w2 + k * .37, h - .32 * (k % 2) - .04), (x * (w2 - .03), -w2 + (k + 1) * .37, h - .32 * ((k + 1) % 2) - .04)], .012, 'galv') for k in range(8)]
    ball(M, P, 'b_gold', 0, 0, H + .03, .05); z = .92; ty = -w2 + .38; box(M, 'pine', (2.7, .56, .03), (0, ty, z - .015), .004)
    for k in range(18): x = -1.35 + (k + .5) * 2.7 / 18; P.append(C.loft('dr', [[(x + (u - 1.5) * .05, ty - .285 - (.022 if u in (1, 2) else 0) * t, z - .01 - (z - .03) * t) for u in range(4)] for t in (0, .3, 1)], M[a if seed % 2 else 'cv_w'], closed=False, smooth=True, uv=.5))
    [P.append(C.loft('ds', [[(s * 1.352, ty + q, z - .01 - (z - .03) * t) for q in (-.28, .28)] for t in (0, 1)], M[a if seed % 2 else 'cv_w'], closed=False, smooth=False, uv=.5)) for s in (-1, 1)]; goods(M, P, -1.28, 1.28, ty - .25, ty + .22, z)
    box(M, 'cv_w', (2.1, .012, .4), (0, -w2 - .035, h + .16), .004); P.append(letters(title, .2 if len(title) < 13 else .15, M[a], (0, -w2 - .045, h + .16), depth=.004, bevel=0)); box(M, 'galv', (2.0, .5, .74), (0, 1.0, .37), .012); box(M, 'milk', (.62, .42, .4), (-.6, 1.0, .95), .03); box(M, 'b_blue', (.62, .43, .07), (-.6, 1.0, 1.17), .02); [box(M, 'paper', (.42, .34, .3), (.35 + k * .5, 1.0, .9), .008) for k in range(2)]
    lights(M, P, (-w2, -w2 - .04, h - .26), (w2, -w2 - .04, h - .26), .06, .2); return done(M, P, 'a street food tent', dir=(.45, -1, .28))


def drum(M, P, x, y, z, r, h, tilt=0, m='shell_r'):
    T = RX(tilt); L = [turned(M, m, [(r, 0), (r, h)], segs=30), turned(M, 'skin_d', [(0, h + .004), (r, h)], segs=30), turned(M, 'skin_d', [(r, 0), (0, -.002)], segs=30)] + [turned(M, 'silver', [(r + .001, q - .012), (r + .014, q - .012), (r + .014, q + .012), (r + .001, q + .012)], segs=30) for q in (.015, h - .015)]; [P.append(at(o, (x, y, z), T)) for o in L]


def stage():
    """a street stage: twenty feet of deck two feet up, a truss roof with a cloth top, stacks of speakers, lamps, a drum kit and mikes set up"""
    M, P = new(); W, D, Z, H = 6.6, 5.4, .62, 4.5
    [box(M, 'black', (W / 5 - .01, D / 4 - .01, .06), (-W / 2 + (i + .5) * W / 5, -D / 2 + (j + .5) * D / 4, Z - .03), .004) for i in range(5) for j in range(4)]; [iron(M, P, [(x, y, 0), (x, y, Z)], .025, 'galv') for x in (-3.1, -1, 1, 3.1) for y in (-2.5, 0, 2.5)]
    for k in range(44): x = -W / 2 + (k + .5) * W / 44; P.append(C.loft('sk', [[(x - .075, -D / 2 - .01, q), (x, -D / 2 - .05, q), (x + .075, -D / 2 - .01, q)] for q in (Z - .02, .02)], M['black'], closed=False, smooth=True, uv=0))
    for s in (-1, 1): [box(M, 'black', (.03, D, Z - .04), (s * W / 2, 0, Z / 2), 0)]; [box(M, 'black', (1.0, .28, Z * (k + 1) / 4), (s * (W / 2 - .7), D / 2 + .95 - k * .28, Z * (k + 1) / 8), .006) for k in range(3)] if s > 0 else None
    def truss(a, b, w=.26):
        a, b = Vector(a), Vector(b); d = (b - a); n = max(2, round(d.length / .5)); u = Vector((0, 0, 1)) if abs(d.normalized().z) < .9 else Vector((1, 0, 0)); v = d.normalized().cross(u).normalized() * w / 2; u = v.cross(d.normalized()).normalized() * w / 2; Q = [u + v, u - v, -u - v, v - u]
        [iron(M, P, [tuple(a + q), tuple(b + q)], .022, 'silver') for q in Q]
        for k in range(n):
            p, e = a + d * k / n, a + d * (k + 1) / n; [iron(M, P, [tuple((p if (k + i) % 2 else e) + Q[i]), tuple((e if (k + i) % 2 else p) + Q[(i + 1) % 4])], .009, 'silver') for i in range(4)]
    X, Y = W / 2 + .22, D / 2 + .05
    for x in (-X, X):
        for y in (-Y, Y): truss((x, y, .05), (x, y, H)); box(M, 'dark', (.7, .7, .03), (x, y, .015), .004); box(M, 'concr', (.55, .55, .3), (x, y + (.45 if y > 0 else -.0), .18), .02) if y > 0 else None
        truss((x, -Y, H), (x, Y, H))
    [truss((-X, y, H), (X, y, H)) for y in (-Y, 0, Y)]
    for s in (-1, 1): P.append(C.loft('rf', [[(s * (X + .35) * q, y, H + .22 + .95 * (1 - q) - (.03 if 0 < q < 1 else 0)) for q in (0, .25, .5, .75, 1)] for y in (-Y - .5, 0, Y + .3)], M['cv_b'], closed=False, smooth=True, uv=.5)); P.append(C.loft('rv', [[(s * (X + .35) * q, -Y - .5, H + .22 + .95 * (1 - q)) for q in (0, .5, 1)], [(s * (X + .35) * q, -Y - .5, H + .02 + .95 * (1 - q)) for q in (0, .5, 1)]], M['cv_y'], closed=False, smooth=False, uv=.5))
    for k in range(26): x = -X + .2 + k * (2 * X - .4) / 25; P.append(C.loft('bd', [[(x - .14, Y - .22, q), (x, Y - .29, q), (x + .14, Y - .22, q)] for q in (H - .2, Z)], M['cv_b'], closed=False, smooth=True, uv=.5))
    for k in range(11):   # lamps on the front and middle bars
        x = -2.9 + k * .58; y = -Y if k % 2 else 0; c = ('spot_w', 'spot_c', 'spot_p')[k % 3]; T = RX(-150 if y else -165); [P.append(at(o, (x, y, H - .28), T)) for o in (turned(M, 'black', [(.05, -.2), (.09, -.18), (.1, .06), (.12, .1)], segs=18), turned(M, c, [(0, .05), (.095, .06)], segs=18))]; iron(M, P, [(x, y, H - .12), (x, y, H - .28)], .012, 'dark')
    for s in (-1, 1):
        x = s * (W / 2 + 1.05); [box(M, 'black', (.72, .72, .62), (x, -D / 2 + .1, .31 + k * .63), .02) for k in range(2)]; [box(M, 'grille_', (.66, .012, .56), (x, -D / 2 - .262, .31 + k * .63), .006) for k in range(2)]
        for k in range(3): ST.add('black', (.68, .42, .38), (0, 0, 0), .015, Matrix.Translation((x, -D / 2 + .02 + k * .02, 1.48 + k * .4)) @ RX(-3 * k)); ST.add('grille_', (.64, .012, .34), (0, -.215, 0), .004, Matrix.Translation((x, -D / 2 + .02 + k * .02, 1.48 + k * .4)) @ RX(-3 * k))
    # the band's things
    y = 1.1; P.append(turned(M, 'wool_b', [(0, .012), (1.15, .012), (1.15, 0)], (0, y, Z), segs=36)); o = [turned(M, 'shell_r', [(.28, -.2), (.28, .2)], segs=34), turned(M, 'skin_d', [(0, .2), (.28, .2)], segs=34), turned(M, 'skin_d', [(.28, -.2), (0, -.2)], segs=34)]; [P.append(at(q, (0, y - .15, Z + .3), RX(90))) for q in o]
    drum(M, P, -.2, y - .15, Z + .62, .15, .2, 14); drum(M, P, .2, y - .15, Z + .62, .16, .22, 14); drum(M, P, .62, y + .3, Z + .3, .2, .36); drum(M, P, -.52, y + .28, Z + .55, .18, .13); [iron(M, P, [(-.52 + .16 * math.cos(t), y + .28 + .16 * math.sin(t), Z), (-.52, y + .28, Z + .55)], .009, 'silver') for t in (.4, 2.5, 4.6)]
    for x, yy, z, q in ((-.78, y, .98, .2), (.72, y - .25, 1.12, .24), (-.4, y - .4, 1.2, .22)): iron(M, P, [(x, yy, Z), (x, yy, Z + z)], .009, 'silver'); P.append(at(turned(M, 'brass_', [(0, .03), (.04, .02), (q, 0), (.04, .014)], segs=30), (x, yy, Z + z), RX(8)))
    P.append(turned(M, 'black', [(0, .5), (.17, .5), (.17, .44), (.03, .42), (.03, .03), (.2, .02), (.2, 0)], (0, y + .62, Z), segs=18))
    for x, yy in ((0, -1.9), (-1.8, -1.6), (1.8, -1.6)): iron(M, P, [(x, yy, Z), (x, yy, Z + 1.5)], .011, 'dark'); P.append(turned(M, 'dark', [(0, .025), (.15, .02), (.16, 0)], (x, yy, Z), segs=18)); iron(M, P, [(x, yy, Z + 1.5), (x, yy - .16, Z + 1.55)], .009, 'dark'); [P.append(at(q, (x, yy - .16, Z + 1.55), RX(75))) for q in (turned(M, 'dark', [(.012, -.13), (.02, 0)], segs=12), turned(M, 'galv', [(.02, 0), (.028, .02), (.024, .05), (0, .06)], segs=14))]
    for x in (-2.2, 2.2): box(M, 'black', (.62, .3, .56), (x, .5, Z + .3), .02); box(M, 'grille_', (.56, .01, .4), (x, .345, Z + .26), .004); [P.append(at(turned(M, 'silver', [(0, .02), (.012, .018), (.012, 0)], segs=8), (x - .22 + k * .09, .35, Z + .52), RX(90))) for k in range(6)]
    for x in (-1.0, 1.0): ST.add('black', (.56, .36, .28), (0, 0, 0), .02, Matrix.Translation((x, -2.3, Z + .15)) @ RX(35)); ST.add('grille_', (.5, .01, .22), (0, .185, 0), .004, Matrix.Translation((x, -2.3, Z + .15)) @ RX(35))
    return done(M, P, 'a street stage', dir=(.42, -1, .3))


def tree():
    """the tree in the middle of the winter market: nine metres of real boughs, strings of lights wound round it, glass balls, a star"""
    M, P = new(); r = Rn(11); H = 9.0; P.append(turned(M, 'bark', [(.17, 0), (.13, 2), (.02, H - .3)], (0, 0, .3), segs=12)); box(M, 'pined', (1.5, 1.5, .5), (0, 0, .25), .02); [box(M, 'ribbon', (1.52, 1.52, .09), (0, 0, z), .01) for z in (.12, .4)]
    rad = lambda z: 2.35 * (1 - (z - .9) / (H - .7)) ** .92 + .05; z = .95; k = 0
    while z < H - .15:
        R = rad(z); n = max(5, round(9 + R * 9))
        for i in range(n):
            t = (i + r.random() * .7) / n * TAU + k * .7; L = R * r.uniform(.86, 1.06); up = -8 - 14 * R / 2.4 + 34 * (z / H) ** 2; T = Matrix.Translation((0, 0, z + r.uniform(-.07, .07))) @ RZ(math.degrees(t)) @ RY(-up); ST.add('bark', (L * .95, .018, .018), (L * .475, 0, 0), 0, T); m = max(5, round((L - .15) / .085))
            for j in range(m):
                q = (j + .6) / m; x = max(.12, L * q); s = .30 * (1 - q * .55) * min(1, .5 + R / 2)
                for sd in (-1, 1): ST.add(('needle', 'needle2')[(i + j) % 3 == 0], (s, .036, .010), (s / 2, 0, 0), 0, T @ Matrix.Translation((x, 0, 0)) @ RZ(sd * r.uniform(38, 60)) @ RY(r.uniform(-4, 22)) @ RX(r.uniform(-40, 40)))
                ST.add('needle2' if j % 2 else 'needle', (.17, .034, .010), (.06, 0, .02), 0, T @ Matrix.Translation((x, 0, 0)) @ RY(-r.uniform(18, 50)) @ RX(r.uniform(-50, 50)))
        z += .17 + .07 * R / 2.4; k += 1
    n = 520
    for i in range(n): q = i / n; z = 1.0 + (H - 1.3) * q; t = 17 * TAU * q; R = rad(z) * .97; P.append(turned(M, 'bulb' if i % 4 else 'porchl', [(0, .03), (.02, .012), (.02, -.008), (0, -.02)], (R * math.cos(t), R * math.sin(t), z - .03), segs=6))
    for i in range(130): q = r.random() ** 1.3; z = 1.05 + (H - 1.9) * q; t = r.uniform(0, TAU); R = rad(z) * r.uniform(.84, .97); ball(M, P, r.choice(('b_red', 'b_gold', 'b_silver', 'b_red', 'b_gold')), R * math.cos(t), R * math.sin(t), z - .1, r.uniform(.06, .1))
    for a in range(2):
        V = []; [V.append(((.42 if i % 2 == 0 else .17) * math.sin(i * math.pi / 5), 0, (.42 if i % 2 == 0 else .17) * math.cos(i * math.pi / 5))) for i in range(10)]; me = bpy.data.meshes.new('st'); me.from_pydata([(0, -.09, 0), (0, .09, 0)] + V, [], [(0, 2 + i, 2 + (i + 1) % 10) for i in range(10)] + [(1, 2 + (i + 1) % 10, 2 + i) for i in range(10)]); me.materials.append(M['lanty']); o = C.link(bpy.data.objects.new('st', me)); P.append(at(o, (0, 0, H + .32), RZ(90 * a)))
    for i in range(11): t = r.uniform(0, TAU); s = r.uniform(.26, .5); q = r.uniform(1.15, 1.6); c, b = r.choice((('cv_r', 'b_gold'), ('cv_g', 'ribbon'), ('cv_b', 'b_silver'), ('cv_w', 'ribbon'))); T = Matrix.Translation((q * math.cos(t), q * math.sin(t), s * .4)) @ RZ(r.uniform(0, 90)); ST.add(c, (s, s, s * .8), (0, 0, 0), .006, T); [ST.add(b, d, (0, 0, 0), .003, T) for d in ((s + .008, .05, s * .8 + .008), (.05, s + .008, s * .8 + .008))]; [ST.add(b, (.13, .05, .05), (0, 0, 0), .02, T @ Matrix.Translation((e * .06, 0, s * .4 + .03)) @ RY(-e * 28)) for e in (-1, 1)]
    return done(M, P, 'the market tree', dir=(.4, -1, .2))


def rink():
    """a skating rink: a sheet of cut-up ice inside white boards with a rail, a gate, benches and a rack of hired skates"""
    M, P = new(); W, D = 15.0, 9.0; R = 2.2; r = Rn(7); pts = []
    for cx, cy, a0 in ((W / 2 - R, D / 2 - R, 0), (-W / 2 + R, D / 2 - R, 90), (-W / 2 + R, -D / 2 + R, 180), (W / 2 - R, -D / 2 + R, 270)): pts += [(cx + R * math.cos(math.radians(a0 + k * 15)), cy + R * math.sin(math.radians(a0 + k * 15))) for k in range(7)]
    me = bpy.data.meshes.new('ice'); me.from_pydata([(x, y, .09) for x, y in pts], [], [tuple(range(len(pts)))]); me.materials.append(M['ice']); P.append(C.link(bpy.data.objects.new('ice', me)))
    for k in range(70):   # what the blades leave
        x, y, q, a = r.uniform(-6.6, 6.6), r.uniform(-3.7, 3.7), r.uniform(1.2, 3.4), r.uniform(0, TAU); A = [(x + q * math.cos(a + t * .12), y + q * math.sin(a + t * .12)) for t in range(9)]; A = [p for p in A if abs(p[0]) < W / 2 - .7 and abs(p[1]) < D / 2 - .7]
        if len(A) > 3: P.append(C.loft('cu', [[(p[0], p[1], .0925), (p[0] + .012, p[1] + .012, .0925)] for p in A], M['icing'], closed=False, smooth=False, uv=0))
    Q = pts + pts[:1]; seg = []
    for a, b in zip(Q, Q[1:]): d = math.hypot(b[0] - a[0], b[1] - a[1]); n = max(1, round(d / 1.5)); seg += [((a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n), (a[0] + (b[0] - a[0]) * (i + 1) / n, a[1] + (b[1] - a[1]) * (i + 1) / n)) for i in range(n)]
    for a, b in seg:
        mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2; q = math.hypot(b[0] - a[0], b[1] - a[1])
        if my < -D / 2 + .1 and abs(mx) < .9: continue
        T = Matrix.Translation((mx, my, 0)) @ RZ(math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))); ST.add('milk', (q + .02, .05, .86), (0, 0, .5), .004, T); ST.add('b_blue', (q + .03, .09, .05), (0, 0, .95), .012, T); ST.add('cv_y', (q + .02, .056, .16), (0, 0, .16), .003, T); ST.add('galv', (.05, .05, .9), (0, .06, .45), .004, T)
    for s in (-1, 1): box(M, 'galv', (.07, .07, 1.05), (s * 1.0, -D / 2, .52), .006)
    for cx in (-W / 2 + .1, W / 2 - .1):
        for cy in (-D / 2 + .1, D / 2 - .1): iron(M, P, [(cx * 1.03, cy * 1.05, 0), (cx * 1.03, cy * 1.05, 4.4)], .045, 'pined'); lights(M, P, (cx * 1.03, cy * 1.05, 4.3), (0, 0, 5.3), .7, .4)
    iron(M, P, [(0, D / 2 + .3, 0), (0, D / 2 + .3, 5.2)], .05, 'pined'); lights(M, P, (0, D / 2 + .3, 5.1), (0, 0, 5.3), .3, .4); [lights(M, P, (s * W / 2 * 1.02, -D / 2 * 1.03, 4.3), (s * W / 2 * 1.02, D / 2 * 1.03, 4.3), .6, .4) for s in (-1, 1)]; [lights(M, P, (-W / 2 * 1.02, s * D / 2 * 1.03, 4.3), (W / 2 * 1.02, s * D / 2 * 1.03, 4.3), .9, .4) for s in (-1, 1)]
    for x in (-3.6, 3.6): [box(M, 'pine', (2.2, .11, .04), (x, -D / 2 - 1.2 + k * .13, .45), .006) for k in range(3)]; [box(M, 'pined', (.07, .4, .43), (x + s * .9, -D / 2 - 1.07, .215), .006) for s in (-1, 1)]
    box(M, 'pined', (1.8, .5, 1.5), (6.6, -D / 2 - 1.2, .75), .01)
    for i in range(6):
        for j in range(3): x, z = 6.6 - .72 + i * .288, .28 + j * .46; box(M, 'black', (.25, .02, .4), (x, -D / 2 - 1.455, z), 0); [(box(M, ('milk', 'black')[i % 2], (.075, .22, .09), (x + s * .055, -D / 2 - 1.5, z - .09), .02), box(M, ('milk', 'black')[i % 2], (.075, .09, .2), (x + s * .055, -D / 2 - 1.44, z - .02), .02), box(M, 'silver', (.008, .27, .03), (x + s * .055, -D / 2 - 1.5, z - .155), .002)) for s in (-1, 1)]
    return done(M, P, 'the skating rink', dir=(.4, -1, .5))


def string_(paper=False):
    """two posts in tubs and what hangs between them: bulbs, or paper lanterns"""
    M, P = new(); W = 8.0
    for s in (-1, 1): x = s * W / 2; P.append(turned(M, 'pined', [(0, .5), (.32, .5), (.36, .52), (.3, 0), (0, 0)], (x, 0, 0), segs=18)); P.append(turned(M, 'soil', [(0, .47), (.3, .47)], (x, 0, 0), segs=16)); iron(M, P, [(x, 0, .3), (x, 0, 4.2)], .035, 'pined'); [flower(M, P, x + .17 * math.cos(k * 1.26), .17 * math.sin(k * 1.26), .47, .18, k, ('fr_r', 'mu_gold')) for k in range(5)]
    if not paper: [lights(M, P, (-W / 2, y, 4.1), (W / 2, y, 4.1), g, .36) for y, g in ((-.05, .55), (.05, .3))]
    else:
        f = lambda t: 4.1 - .55 * 4 * t * (1 - t); P.append(C.tube('ln', [(-W / 2 + W * k / 14, 0, f(k / 14)) for k in range(15)], radius=.008, mat=M['ironk'], res=1, bevel_res=0))
        for k in range(8):
            t = (k + .5) / 8; x, z = -W / 2 + W * t, f(t) - .14; R = .2 if k % 2 else .16; c = ('lantr', 'lanty')[k % 3 == 2]; prof = [(.07, 0)]; [prof.append((R * math.sin(math.pi * (.12 + .76 * j / 16)) * (1 if j % 2 else .955), -R * 1.7 * j / 16 - .01)) for j in range(17)]; P.append(turned(M, c, prof + [(.07, -R * 1.7 - .02)], (x, 0, z), segs=20)); [P.append(turned(M, 'ink', [(.075, q), (.08, q), (.08, q - .025), (.075, q - .025)], (x, 0, z), segs=14)) for q in (.015, -R * 1.7 - .005)]; iron(M, P, [(x, 0, z + .14), (x, 0, z)], .004); [iron(M, P, [(x + a, b, z - R * 1.7 - .02), (x + a * 1.3, b * 1.3, z - R * 1.7 - .2)], .003, 'lantr') for a, b in ((0, 0), (.012, 0), (-.012, 0), (0, .012), (0, -.012))]
    return done(M, P, 'a string of lanterns' if paper else 'a string of bulbs', dir=(.35, -1, .15))


def pumpkin(M, P, x, y, z, R, seed, m='pump'):
    r = Rn(seed); n = 40; g = r.choice((8, 9, 10)); K = []; sq = r.uniform(.72, .9); ph = r.uniform(0, TAU)
    for j in range(11): t = math.pi * (.06 + .9 * j / 10); K.append([(R * math.sin(t) * (1 - .085 * abs(math.cos(g * a / 2 + ph)) ** 6) * math.cos(a), R * math.sin(t) * (1 - .085 * abs(math.cos(g * a / 2 + ph)) ** 6) * math.sin(a), R * sq * (math.cos(t) - .28 * math.exp(-(math.sin(t) / .3) ** 2) * (1 if t < 1.5 else -1))) for a in (TAU * i / n for i in range(n))])
    P.append(at(C.loft('pk', K, M[m], closed=True, smooth=True, cap_start=True, cap_end=True, uv=0), (x, y, z + R * sq * .72), RX(r.uniform(-12, 12)) @ RY(r.uniform(-12, 12)))); P.append(C.tube('st', [(x, y, z + R * sq * 1.4), (x + .01, y, z + R * sq * 1.72), (x + R * .22 * r.choice((-1, 1)), y, z + R * sq * 1.98)], radius=R * .1, mat=M['pstem'], res=2, bevel_res=1))


def bale(M, x, y, z, rz=0, seed=1):
    r = Rn(seed); T = Matrix.Translation((x, y, z + .22)) @ RZ(rz); ST.add('straw', (.95, .46, .44), (0, 0, 0), .03, T, .35); [ST.add('rope', (.012, .47, .45), (q, 0, 0), .002, T) for q in (-.22, .22)]
    for k in range(120): f = r.choice((0, 1, 2)); p = (r.uniform(-.47, .47), r.choice((-1, 1)) * .232 if f else r.uniform(-.22, .22), r.uniform(-.2, .2) if f else .222); ST.add('straw', (r.uniform(.05, .16), .004, .004), (0, 0, 0), 0, T @ Matrix.Translation(p) @ RZ(r.uniform(-90, 90)) @ RY(r.uniform(-30, 30)))


def patch():
    """the pumpkin patch: heaps of them round bales of straw, a flat wagon piled up, a scarecrow over it all"""
    M, P = new(); r = Rn(9)
    for x, y, rz, z in ((-2.3, .9, 8, 0), (-1.3, 1.0, -4, 0), (-1.8, .95, 3, .44), (2.4, 1.0, 88, 0), (2.9, .4, 80, 0)): bale(M, x, y, z, rz, int(x * 10) + 50)
    for x, y, rz in ((-.9, .4, 0), (.9, .4, 0)): pass
    [box(M, 'pine', (2.4, .17, .03), (.3, .5 + (k - 3.5) * .18, .62), .005) for k in range(8)]; [box(M, 'pined', (2.4, .035, .22), (.3, .5 + s * .73, .74), .005) for s in (-1, 1)]; [box(M, 'pined', (.035, 1.46, .22), (.3 + s * 1.2, .5, .74), .005) for s in (-1, 1)]
    for x in (-.5, 1.1):
        for y in (-.32, 1.32): P.append(at(turned(M, 'pined', [(.24, -.035), (.28, -.035), (.28, .035), (.24, .035), (.24, -.035)], segs=28), (x, y, .28), RX(90))); [ST.add('pined', (.5, .02, .035), (0, 0, 0), .004, Matrix.Translation((x, y, .28)) @ RY(q)) for q in (0, 60, 120)]
        iron(M, P, [(x, -.32, .28), (x, 1.32, .28)], .025, 'dark'); box(M, 'pined', (.1, 1.2, .3), (x, .5, .45), .006)
    for k in range(26): pumpkin(M, P, .3 + r.uniform(-1, 1), .5 + r.uniform(-.55, .55), .63 + (k // 13) * .19, r.uniform(.11, .17), k, 'pump2' if k % 7 == 3 else 'pump')
    for k in range(52):
        t = r.uniform(0, TAU); q = r.uniform(.55, 1); x, y = 3.4 * q * math.cos(t), -1.4 + 1.25 * q * math.sin(t)
        if abs(x - .3) < 1.4 and y > -.5: continue
        pumpkin(M, P, x, y, 0, r.uniform(.12, .25), 60 + k, 'pump2' if k % 9 == 4 else 'pump')
    x, y = -1.8, 1.7; iron(M, P, [(x, y, 0), (x, y, 1.95)], .03, 'pined'); iron(M, P, [(x - .75, y, 1.42), (x + .75, y, 1.42)], .024, 'pined'); box(M, 'wool_r', (.42, .22, .62), (x, y, 1.2), .07, 3); [ST.add('wool_r', (.5, .13, .14), (0, 0, 0), .05, Matrix.Translation((x + s * .42, y, 1.4))) for s in (-1, 1)]; box(M, 'wool_b', (.4, .22, .5), (x, y, .72), .06, 3); ball(M, P, 'straw', x, y, 1.72, .16); P.append(turned(M, 'crust', [(0, .2), (.1, .19), (.13, .03), (.29, 0), (.28, -.012)], (x, y, 1.82), segs=26))
    for k in range(60): s = r.choice((-1, 1)); ST.add('straw', (r.uniform(.12, .24), .006, .006), (0, 0, 0), 0, Matrix.Translation((x + s * .74, y, 1.4)) @ RX(r.uniform(-180, 180)) @ RZ(r.uniform(-35, 35)))
    box(M, 'pine', (1.5, .04, .34), (2.6, 1.6, 1.35), .01, uv=.9); [iron(M, P, [(2.6 + s * .6, 1.63, 0), (2.6 + s * .6, 1.63, 1.55)], .03, 'pined') for s in (-1, 1)]; P.append(letters('PUMPKINS', .2, M['icing'], (2.6, 1.575, 1.35), depth=.006, bevel=0)); return done(M, P, 'the pumpkin patch', dir=(.4, -1, .45))


def cornwall():
    """three metres of standing corn, dried on the stalk: the maze is made of these"""
    M, P = new(); r = Rn(13)
    for k in range(34):
        x, y = -1.5 + (k + .5) * 3 / 34 + r.uniform(-.03, .03), r.uniform(-.24, .24); h = r.uniform(1.95, 2.5); lx, ly = r.uniform(-.1, .1), r.uniform(-.1, .1); P.append(C.tube('stk', [(x, y, 0), (x + lx * .4, y + ly * .4, h * .5), (x + lx, y + ly, h)], radius=.013, mat=M['corn2'], res=1, bevel_res=0))
        for j in range(9):
            z = .25 + j * (h - .5) / 8; t = r.uniform(0, TAU); L = r.uniform(.45, .75); dr = r.uniform(.3, .6); a = (math.cos(t), math.sin(t)); q = [(x + lx * z / h + a[0] * L * u, y + ly * z / h + a[1] * L * u * .55, z + .34 * math.sin(math.pi * min(1, u * 1.25)) * .7 - dr * u * u) for u in (0, .25, .5, .75, 1)]; w = (.0, .032, .034, .024, .002); P.append(C.loft('lf', [[(p[0] - a[1] * wd, p[1] + a[0] * wd, p[2]), (p[0], p[1], p[2] - .012), (p[0] + a[1] * wd, p[1] - a[0] * wd, p[2])] for p, wd in zip(q, w)], M[('corn', 'corn2')[j % 2]], closed=False, smooth=True, uv=0))
        if k % 3 == 0: P.append(at(turned(M, 'ear' if k % 2 else 'corn2', [(0, .22), (.02, .2), (.032, .08), (.026, 0), (0, 0)], segs=10), (x + .03, y, h * .48), RY(24)))
        for j in range(5): P.append(C.tube('ts', [(x + lx, y + ly, h - .02), (x + lx + r.uniform(-.09, .09), y + ly + r.uniform(-.09, .09), h + r.uniform(.12, .24))], radius=.004, mat=M['corn'], res=1, bevel_res=0))
    return done(M, P, 'a wall of corn', dir=(.4, -1, .2))


def crabtable():
    """a crab feast table: brown paper rolled down it, heaps of steamed crabs, mallets, corn, rolls of paper towel"""
    M, P = new(); r = Rn(15); [table(M, P, x, 0, 0, 'pine') for x in (-1.2, 1.2)]; box(M, 'paper', (4.7, .82, .008), (0, 0, .777), .002)
    def crab(x, y, z, rz):
        T = Matrix.Translation((x, y, z)) @ RZ(rz) @ RX(r.uniform(-14, 14)); o = turned(M, 'crab', [(0, .034), (.04, .03), (.066, .014), (.06, 0), (0, -.012)], segs=16); o.scale = (1.35, .82, 1); P.append(at(o, (0, 0, 0))); o.matrix_world = T @ Matrix.Diagonal((1.35, .82, 1, 1)); [ST.add('crab', (.03, .012, .012), (0, 0, 0), .004, T @ Matrix.Translation((s * .098, .008, .012))) for s in (-1, 1)]
        for s in (-1, 1):
            [(ST.add('crab', (.06, .011, .012), (0, 0, 0), .004, T @ Matrix.Translation((s * .085, -.03 + k * .022, .012)) @ RZ(s * (-20 + k * 18)) @ RY(s * -20)), ST.add('crab', (.05, .008, .009), (0, 0, 0), .003, T @ Matrix.Translation((s * .125, -.045 + k * .03, .0)) @ RZ(s * (-26 + k * 22)) @ RY(s * 34))) for k in range(4)]; ST.add('crab', (.07, .022, .022), (0, 0, 0), .008, T @ Matrix.Translation((s * .085, .06, .014)) @ RZ(s * 38)); ST.add('crab', (.075, .034, .028), (0, 0, 0), .012, T @ Matrix.Translation((s * .075, .105, .014)) @ RZ(s * 140))
        [ST.add('speck', (.006, .006, .003), (0, 0, 0), 0, T @ Matrix.Translation((r.uniform(-.06, .06), r.uniform(-.03, .03), .033))) for _ in range(8)]
    for cx in (-1.7, -.55, .65, 1.75):
        for k in range(11): a = r.uniform(0, TAU); q = r.uniform(0, .2) if k < 7 else r.uniform(0, .08); crab(cx + q * math.cos(a) * 1.3, q * math.sin(a), .80 + (.045 if k >= 7 else 0) + (.035 if k == 10 else 0), r.uniform(0, 360))
        for s in (-1, 1): x, y = cx + .5, s * .22; P.append(at(turned(M, 'pine', [(0, -.045), (.026, -.045), (.026, .045), (0, .045)], segs=14), (x, y, .81), RX(90))); iron(M, P, [(x, y, .81), (x + .17, y + s * .02, .795)], .008, 'pine'); [P.append(at(turned(M, 'ear', [(0, .09), (.018, .08), (.024, 0), (.018, -.08), (0, -.09)], segs=12), (cx - .42, y + q * .06, .8), RY(90) @ RX(r.uniform(-20, 20)))) for q in (0, 1)]
    for x in (-1.1, 1.2): iron(M, P, [(x, 0, .78), (x, 0, 1.08)], .008, 'dark'); P.append(turned(M, 'milk', [(.02, 0), (.062, 0), (.062, .24), (.02, .24)], (x, 0, .8), segs=20))
    for k in range(8): P.append(turned(M, ('b_blue', 'cv_r')[k % 2], [(0, 0), (.03, 0), (.036, .11), (.032, .11)], (-2.2 + k * .62, r.choice((-1, 1)) * .33, .78), segs=12))
    return done(M, P, 'a crab feast table', dir=(.4, -1, .5))


def grillpit():
    """the block party's pit: a big barrel smoker on wheels, racks of ribs, a table of sides"""
    M, P = new(); r = Rn(17); T = RY(90)
    P.append(at(turned(M, 'black', [(0, -.85), (.36, -.85), (.38, -.83)] + [(.38, .83), (.36, .85), (0, .85)], segs=30), (0, 0, .95), T)) if False else None
    for a0, a1, c in ((180, 360, 'black'),): K = [[(x, .38 * math.cos(math.radians(a0 + (a1 - a0) * i / 14)), .95 + .38 * math.sin(math.radians(a0 + (a1 - a0) * i / 14))) for i in range(15)] for x in (-.85, .85)]; P.append(C.loft('pt', K, M[c], closed=False, smooth=True, uv=0)); [P.append(C.loft('pe', [K[e], [(K[e][0][0], 0, .95)] * 15], M[c], closed=False, smooth=False, uv=0)) for e in (0, 1)]
    Q = RX(72); K = [[(x, .38 * math.cos(math.radians(180 * i / 14)), .38 * math.sin(math.radians(180 * i / 14))) for i in range(15)] for x in (-.85, .85)]; Lid = Matrix.Translation((0, .38, .97)) @ RX(-78) @ Matrix.Translation((0, -.38, 0)); K = [[tuple(Lid @ Vector(p)) for p in k] for k in K]; P.append(C.loft('ld', K, M['black'], closed=False, smooth=True, uv=0)); [P.append(C.loft('le', [K[e], [tuple(Lid @ Vector(((-.85, .85)[e], 0, 0)))] * 15], M['black'], closed=False, smooth=False, uv=0)) for e in (0, 1)]
    [iron(M, P, [(-.83 + k * .046, -.36, .97), (-.83 + k * .046, .36, .97)], .005, 'galv') for k in range(37)]; box(M, 'spot_w', (1.5, .4, .02), (0, 0, .68), .01)
    for k in range(4): x = -.62 + k * .41; [ST.add('skew', (.34, .034, .04), (0, 0, 0), .014, Matrix.Translation((x, -.22 + j * .04, .995 + .008 * math.sin(j)))) for j in range(11)]
    for s in (-1, 1): [iron(M, P, [(s * .7, y, .62), (s * .74, y * 1.2, .1)], .022, 'black') for y in (-.24, .24)]; [P.append(at(turned(M, 'rubber', [(0, -.04), (.12, -.04), (.14, -.02), (.14, .02), (.12, .04), (0, .04)], segs=22), (s * .74, y * 1.2, .14), T)) for y in (-.24, .24)]
    P.append(turned(M, 'black', [(.07, 0), (.07, .8), (.1, .82), (.1, .86), (0, .92)], (.98, .1, .95), segs=18)); box(M, 'pine', (1.7, .3, .035), (0, -.55, .9), .006)
    [box(M, 'cv_r', (1.9, .72, .02), (2.5, 0, .78), .004)]; [iron(M, P, [(2.5 + s * .85, y, 0), (2.5 + s * .85, y, .77)], .015, 'galv') for s in (-1, 1) for y in (-.28, .28)]; [P.append(C.loft('tc', [[(1.55 + i * 1.9 / 24, e * .365 + (.015 * (i % 2)) * e, q) for i in range(25)] for q in (.785, .45)], M['cv_r'], closed=False, smooth=True, uv=.5)) for e in (-1, 1)]
    for k, c in enumerate(('ear', 'grn', 'crust', 'marsh', 'berry')): x = 1.75 + k * .37; box(M, 'silver', (.32, .5, .07), (x, .02, .82), .01); [ball(M, P, c, x + r.uniform(-.11, .11), .02 + r.uniform(-.19, .19), .86 + r.uniform(0, .02), r.uniform(.025, .038)) for _ in range(36)]
    return done(M, P, 'the pit', dir=(.4, -1, .45))


def arch(text, a, b, tc='cv_w'):
    """the way in: two dressed posts and a painted board across the path"""
    M, P = new(); W, H = 6.4, 3.7
    for s in (-1, 1):
        x = s * W / 2; box(M, 'pined', (.3, .3, H + .5), (x, 0, (H + .5) / 2), .012, uv=.9); box(M, 'pined', (.62, .62, .44), (x, 0, .22), .016, uv=.9); box(M, a, (.44, .44, .06), (x, 0, H + .53), .012); ball(M, P, 'b_gold', x, 0, H + .7, .14)
        for k in range(5): P.append(C.loft('bn', [[(x + s * .16 + s * .0 + q * .0 + (u - .5) * .56 * (1 if j < 4 else 1), -.17 - .02 * math.sin(j + u * 5), H - .15 - j * .42) for u in (0, .25, .5, .75, 1)] for j in range(5)] + [[(x + s * .16 + (u - .5) * .56, -.17, H - .15 - 1.68 - .28 + abs(u - .5) * .4) for u in (0, .25, .5, .75, 1)]], M[a], closed=False, smooth=True, uv=.5)) if k == 0 else None
    n = 24; crv = lambda t: H - .05 + .5 * math.sin(math.pi * t); up = [(-W / 2 + W * k / n, crv(k / n) + .42) for k in range(n + 1)]; lo = [(-W / 2 + W * k / n, crv(k / n) - .3) for k in range(n + 1)]
    for y, sg in ((-.05, 1), (.05, -1)): P.append(C.loft('ab', [[(x, y, z) for x, z in lo], [(x, y, z) for x, z in up]], M[b], closed=False, smooth=False, uv=0))
    for L in (up, lo): P.append(C.tube('ae', [(x, 0, z) for x, z in L], radius=.055, mat=M['pined'], res=1, bevel_res=1))
    sz = min(.5, 6.6 / len(text)); t = len(text); wd = .66 * sz
    for i, c in enumerate(text):
        x = (i - (t - 1) / 2) * wd * 1.12; u = (x + W / 2) / W; q = letters(c, sz, M[tc], (0, 0, 0), depth=.02, bevel=.004); P.append(at(q, (x, -.06, crv(u) + .06), RY(-math.degrees(math.atan2(.5 * math.pi / W * math.cos(math.pi * u), 1))))) if c != ' ' else None
    [P.append(turned(M, 'bulb', [(0, .045), (.03, .02), (.03, -.02), (0, -.045)], (x, -.09, z + .0), segs=10)) for L in (up, lo) for x, z in L]; return done(M, P, 'the way in: ' + text, dir=(.3, -1, .12))


BUILD = dict(fs_hut_cocoa=lambda: hut(g_cocoa, 'HOT COCOA', 1), fs_hut_toys=lambda: hut(g_toys, 'GLASS & TOYS', 2, '$18'), fs_hut_bake=lambda: hut(g_bake, 'THE BAKEHOUSE', 3, '$4'), fs_hut_wool=lambda: hut(g_wool, 'HILL WOOL', 4, '$30'),
    fs_tent_fire=lambda: tent(f_skewers, 'FIRE & SMOKE', 'cv_r', 'cv_w', 1), fs_tent_farm=lambda: tent(f_produce, 'FARM STAND', 'cv_g', 'cv_w', 2), fs_tent_pies=lambda: tent(f_pies, 'PIES', 'cv_o', 'cv_w', 3), fs_tent_blue=lambda: tent(f_skewers, 'HARBOR GRILL', 'cv_b', 'cv_w', 5), fs_tent_gold=lambda: tent(f_pies, 'SWEET THINGS', 'cv_y', 'cv_r', 6),
    fs_stage=stage, fs_tree=tree, fs_rink=rink, fs_string=string_, fs_lantern=lambda: string_(True), fs_patch=patch, fs_corn=cornwall, fs_crabs=crabtable, fs_pit=grillpit,
    fs_arch_winter=lambda: arch('WINTER MARKET', 'cv_r', 'cv_g', 'icing'), fs_arch_lantern=lambda: arch('LANTERN NIGHT', 'cv_y', 'cv_r', 'b_gold'), fs_arch_blossom=lambda: arch('BLOSSOM WEEK', 'ribbon', 'cv_w', 'ribbon'), fs_arch_crab=lambda: arch('CRAB FEAST', 'cv_b', 'cv_y', 'cv_b'), fs_arch_block=lambda: arch('BLOCK PARTY', 'cv_o', 'cv_b', 'cv_y'), fs_arch_taste=lambda: arch('TASTE OF THE CITY', 'cv_r', 'cv_y', 'cv_r'), fs_arch_harvest=lambda: arch('HARVEST FAIR', 'cv_g', 'cv_o', 'cv_w'))
if __name__ == '__main__':
    C.run(BUILD)
