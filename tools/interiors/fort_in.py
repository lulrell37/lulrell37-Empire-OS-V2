"""Inside Fort Empire (src/fortIn.js furnishes it): the two-high bunk with its foot locker, the campaign map table, the armoury's rifle rack, the
steam-table mess line. Fronts face -Y; metres.    .tools/blender.sh -b -t 3 --python tools/interiors/fort_in.py -- all | ft_bunk ...
"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import works_in as W
from works_in import D, C, Lz, rb, turned, pipe, at, flat, RX, RY, RZ, TAU, loft, pbr, fab, Z
D.MAKE.update({
    'pine': lambda: pbr('ft_pine', asset='Wood049', tint=(.42, .25, .12), mix=.8, rough=.42, normal=.5, size=1024), 'wal': lambda: pbr('ft_wal', asset='Wood049', tint=(.17, .075, .032), mix=.85, rough=.36, normal=.45, size=1024),
    'wool': fab('ft_wool', (.27, .30, .14)), 'sheet': fab('ft_sheet', (1.0, 1.0, .97)), 'ticking': fab('ft_tick', (.60, .60, .55)), 'web': fab('ft_web', (.20, .19, .10)),
    'odp': lambda: pbr('ft_od', (.075, .09, .04), rough=.45, metal=.25), 'odk': lambda: pbr('ft_odk', (.035, .042, .02), rough=.5, metal=.2), 'gunm': lambda: pbr('ft_gun', (.018, .019, .021), rough=.34, metal=.85),
    'red': lambda: flat('ft_red', (.62, .03, .025), .5), 'nav': lambda: flat('ft_nav', (.03, .07, .22), .5), 'org': lambda: flat('ft_orange', (.80, .28, .03), .5),
    'sea': lambda: flat('ft_sea', (.10, .23, .29), .55), 'grn': lambda: flat('ft_grn', (.20, .27, .10), .85), 'hil': lambda: flat('ft_hil', (.33, .29, .15), .9), 'roadc': lambda: flat('ft_road', (.62, .56, .42), .8)})
R = random.Random(12)


def soft(M, m, w, d, h, x, y, z, puff=.02, wob=.004, n=26):
    """a mattress, pillow or folded blanket: rounded, slightly uneven"""
    secs = []
    for k, (zz, g) in enumerate(((0, .86), (h * .12, .97), (h * .5, 1), (h * .86, .975), (h, .88))):
        ring = []
        for i in range(56):
            a = TAU * i / 56; c, s = math.cos(a), math.sin(a); e = .22
            ring.append((x + w / 2 * g * math.copysign(abs(c) ** e, c) + R.uniform(-wob, wob) * .4, y + d / 2 * g * math.copysign(abs(s) ** e, s) + R.uniform(-wob, wob) * .4, z + zz + (puff * (1 - (abs(c) ** 4 + abs(s) ** 4) * .5) if k == 4 else 0)))
        secs.append(ring)
    return loft('soft', secs, M[m], cap_start=True, cap_end=True)


def b_bunk():
    """two-high steel bunk, 0.95 x 2.05, head at +Y: blankets drawn tight, white collars, a ladder, a towel, a foot locker and boots at the foot"""
    M, P = Lz(), []
    W2, L2 = .46, 1.0
    for sx in (-1, 1):
        for sy in (-1, 1):
            P += [pipe(M, 'odp', [(sx * W2, sy * L2, .02), (sx * W2, sy * L2, 1.72)], .021), turned(M, 'blk', [(0, 0), (.032, 0), (.03, .035), (.022, .04)], (sx * W2, sy * L2, 0), None, 20), turned(M, 'odp', [(.0, .03), (.014, .026), (.022, .012), (.022, 0)], (sx * W2, sy * L2, 1.72), None, 18)]
            for z in (.42, 1.3): P.append(turned(M, 'odk', [(.022, -.035), (.028, -.03), (.028, .03), (.022, .035)], (sx * W2, sy * L2, z), None, 18))
    for z in (.42, 1.3):
        for s in (-1, 1):
            P += [rb(M, 'odp', (.03, 2 * L2, .045), (s * W2, 0, z), .005), rb(M, 'odp', (2 * W2, .03, .045), (0, s * L2, z), .005)]
        for i in range(9): P.append(pipe(M, 'stl', [(-W2 + .02, -.9 + i * .225, z + .004), (W2 - .02, -.9 + i * .225, z + .004)], .003))
        for i in range(5): P.append(pipe(M, 'stl', [(-.32 + i * .16, -L2 + .02, z + .008), (-.32 + i * .16, L2 - .02, z + .008)], .003))
        for s in (-1, 1):
            t = z + (.36 if s > 0 else .27)
            P.append(pipe(M, 'odp', [(-W2, s * L2, t), (W2, s * L2, t)], .013))
            P += [pipe(M, 'odp', [(-.24 + i * .16, s * L2, z), (-.24 + i * .16, s * L2, t)], .007) for i in range(4)]
        P += [soft(M, 'ticking', .88, 1.93, .13, 0, 0, z + .03, .008), soft(M, 'wool', .915, 1.50, .125, 0, -.215, z + .042, .012), soft(M, 'sheet', .92, .20, .127, 0, .5, z + .043, .013), soft(M, 'sheet', .62, .36, .10, 0, .77, z + .155, .035),
              soft(M, 'wool', .56, .30, .05, 0, -.72, z + .175, .008), soft(M, 'wool', .555, .295, .045, 0, -.72, z + .226, .01)]
    for x in (.12, .40): P.append(pipe(M, 'odp', [(x + .0, -L2 - .035, .06), (x, -L2 - .035, 1.55)], .012))
    for i in range(5): P.append(pipe(M, 'odp', [(.12, -L2 - .035, .3 + i * .27), (.40, -L2 - .035, .3 + i * .27)], .011))
    P.append(pipe(M, 'odp', [(W2, -.35, 1.32), (W2, -.35, 1.6), (W2, -.3, 1.64), (W2, .3, 1.64), (W2, .35, 1.6), (W2, .35, 1.32)], .012))
    # a towel squared over the lower head rail, the foot locker, boots in line under the edge
    P += [rb(M, 'sheet', (.34, .012, .30), (-.18, -L2 - .016, 1.44), .004), rb(M, 'odp', (.80, .40, .34), (0, -1.33, .2), .012), rb(M, 'odk', (.82, .42, .07), (0, -1.33, .395), .014), rb(M, 'web', (.05, .43, .012), (-.26, -1.33, .435), .003), rb(M, 'web', (.05, .43, .012), (.26, -1.33, .435), .003)]
    for x in (-.26, .26): P.append(rb(M, 'stl', (.05, .02, .07), (x, -1.545, .355), .004))
    P += [rb(M, 'brs2', (.07, .018, .08), (0, -1.545, .35), .005), at(Z('EMPIRE', .06, 'pap', M, (0, 0, 0), .001), (0, -1.532, .19))]
    for x, y in ((-.39, -1.329), (.39, -1.329)): P.append(pipe(M, 'stl', [(x * 1.03, y - .06, .27), (x * 1.09, y - .05, .24), (x * 1.09, y + .05, .24), (x * 1.03, y + .06, .27)], .006))
    for x in (-.30, -.17):
        P += [loft('boot', [[(x + a * math.cos(q), -.78 + b0 + b * math.sin(q), z) for q in [TAU * j / 22 for j in range(22)]] for z, a, b, b0 in ((.0, .044, .135, 0), (.025, .046, .138, 0), (.06, .044, .12, .008), (.095, .041, .075, .05), (.13, .04, .055, .068), (.24, .047, .058, .072), (.25, .044, .054, .072), (.24, .040, .05, .072), (.12, .03, .04, .07))], M['blk'])]
    return P, 'bunk bed', {}


def b_map():
    """the campaign table: a relief of the coast and the city's hills under a brass rail, blocks and pennants for the units, a lamp over it"""
    M, P = Lz(), []
    w, d = 2.6, 1.6
    P += [rb(M, 'wal', (w, d, .07), (0, 0, .85), .016), rb(M, 'wal', (w - .16, d - .16, .13), (0, 0, .75), .008), rb(M, 'pine', (w - .1, d - .1, .012), (0, 0, .888), .002)]
    for sx in (-1, 1):
        for sy in (-1, 1): P += [turned(M, 'wal', [(0, 0), (.045, 0), (.05, .03), (.035, .06), (.045, .14), (.055, .4), (.045, .6), (.056, .63), (.056, .7), (0, .7)], (sx * (w / 2 - .15), sy * (d / 2 - .15), 0), None, 30)]
        P.append(rb(M, 'wal', (.05, d - .3, .06), (sx * (w / 2 - .15), 0, .2), .008))
    P.append(rb(M, 'wal', (w - .3, .05, .06), (0, 0, .2), .008))
    hills = [(R.uniform(-1.1, 1.1), R.uniform(-.6, .65), R.uniform(.12, .3), R.uniform(.02, .085)) for _ in range(16)]
    def hz(x, y):
        c = .32 * math.sin(x * 2.1) - .28 + .07 * math.sin(x * 7); e = max(0, min(1, (y - c) / .14)); e = e * e * (3 - 2 * e)
        return .896 + e * (.012 + sum(h * math.exp(-((x - a) ** 2 + (y - b) ** 2) / (2 * (r * .5) ** 2)) for a, b, r, h in hills))
    X, Y = [-1.2 + 2.4 * i / 90 for i in range(91)], [-.7 + 1.4 * j / 54 for j in range(55)]
    P.append(loft('relief', [[(x, y, hz(x, y)) for x in X] for y in Y], M['grn'], closed=False)); P.append(rb(M, 'sea', (2.4, 1.4, .006), (0, 0, .8975), .0))
    for a, b, r, h in hills:
        if h > .05 and hz(a, b) > .94: P.append(loft('cap', [[(a + q * .33 * r * math.cos(t), b + q * .33 * r * math.sin(t), hz(a + q * .33 * r * math.cos(t), b + q * .33 * r * math.sin(t)) + .0016) for t in [TAU * k / 28 for k in range(28)]] for q in (.01, .3, .6, .85, 1)], M['hil']))
    for pts in ([(-1.18, .1), (-.7, .22), (-.2, .15), (.3, .3), (.8, .2), (1.18, .34)], [(-.2, .15), (-.1, .42), (.05, .69)], [(.3, .3), (.45, .02), (.6, -.05)]):
        fine = [(a[0] + (b[0] - a[0]) * t / 10, a[1] + (b[1] - a[1]) * t / 10) for a, b in zip(pts, pts[1:]) for t in range(10)]; P.append(pipe(M, 'roadc', [(x, y, hz(x, y) + .003) for x, y in fine], .004))
    for i in range(34):
        x, y = R.gauss(-.2, .17), R.gauss(.24, .1); s = R.uniform(.016, .03); h = R.uniform(.02, .075); P.append(rb(M, ('wht', 'pap', 'stl')[i % 3], (s, s, h), (x, y, hz(x, y) + h / 2), .002))
    for i, (x, y, m) in enumerate([(-.9, .4, 'red'), (-.75, .52, 'red'), (.1, .5, 'red'), (.7, .45, 'nav'), (.85, .1, 'nav'), (.55, .56, 'nav'), (1.0, .55, 'nav')]):
        z = hz(x, y); P += [rb(M, m, (.075, .05, .022), (x, y, z + .012), .004), pipe(M, 'brs2', [(x, y, z), (x, y, z + .13)], .002), rb(M, m, (.055, .0015, .034), (x + .029, y, z + .112), 0)]
    for z in (.955,):
        P += [pipe(M, 'brs2', [(-1.24, -.74, z), (1.24, -.74, z), (1.24, .74, z), (-1.24, .74, z), (-1.24, -.74, z)], .007)] + [turned(M, 'brs2', [(.012, 0), (.007, .008), (.006, .06), (.011, .068), (0, .075)], (x, y, .886), None, 14) for x in (-1.24, -.62, 0, .62, 1.24) for y in (-.74, .74)]
    P += [pipe(M, 'pine', [(.15, -.62, .905), (1.05, -.40, .915)], .009), rb(M, 'pine', (.17, .05, .02), (.13, -.625, .908), .004, RZ(14)), rb(M, 'pap', (.30, .21, .004), (-.95, -.5, .904), .001, RZ(-9)), rb(M, 'pap', (.30, .21, .004), (-.90, -.53, .908), .001, RZ(12))]
    return P, 'map table', {}


def rifle(M):
    """the training rifle, simplified for the rack: butt at z 0, muzzle up, bolt toward -Y"""
    P = [loft('st', [[(x0 + a * math.cos(q), b0 + b * math.sin(q), z) for q in [TAU * j / 16 for j in range(16)]] for z, a, b, b0, x0 in ((0, .02, .062, .0, 0), (.01, .022, .064, 0, 0), (.22, .019, .04, -.018, 0), (.3, .017, .024, -.028, 0), (.36, .02, .03, -.024, 0), (.5, .022, .032, -.022, 0), (.8, .019, .022, -.024, 0), (.96, .013, .015, -.026, 0), (.965, .002, .002, -.026, 0))], M['wal'])]
    P += [pipe(M, 'gunm', [(0, -.05, .36), (0, -.05, .56)], .016), pipe(M, 'gunm', [(0, -.045, .5), (0, -.045, 1.16)], .0092), pipe(M, 'stl', [(0, -.056, .34), (0, -.056, .42)], .008), pipe(M, 'stl', [(0, -.056, .38), (.045, -.066, .375), (.06, -.07, .36)], .005), rb(M, 'gunm', (.006, .02, .012), (0, -.06, 1.13), .001), pipe(M, 'gunm', [(0, .006, .40), (0, .035, .38), (0, .035, .33), (0, .006, .31)], .0035), pipe(M, 'web', [(-.012, .03, .1), (-.02, .05, .4), (-.018, .02, .75)], .006)]
    return P


def b_rack():
    """ten rifles upright behind a locked bar, 1.5 wide, against a wall (+Y)"""
    M, P = Lz(), []
    w = 1.5
    P += [rb(M, 'odp', (w, .30, .1), (0, 0, .05), .008), rb(M, 'pine', (w - .06, .26, .03), (0, 0, .115), .004), rb(M, 'odp', (w, .03, 1.42), (0, .15, .76), .006), rb(M, 'odp', (w, .16, .07), (0, .075, .98), .008), rb(M, 'odk', (w - .02, .02, .05), (0, -.092, .98), .004), rb(M, 'brs2', (.07, .04, .09), (w / 2 - .06, -.115, .98), .008), pipe(M, 'stl', [(w / 2 - .085, -.115, 1.02), (w / 2 - .085, -.115, 1.06), (w / 2 - .035, -.115, 1.06), (w / 2 - .035, -.115, 1.02)], .006)]
    for s in (-1, 1): P += [rb(M, 'odp', (.035, .32, 1.44), (s * w / 2, 0, .74), .008)]
    for i in range(10):
        x = -w / 2 + .1 + i * (w - .2) / 9; P += [at(o, (x, .02, .13)) for o in rifle(M)]; P += [rb(M, 'blk', (.008, .13, .05), (x + s * .028, -.01, .985), .002) for s in (-1, 1)] + [rb(M, 'pap', (.045, .003, .022), (x, -.1035, .98), 0)]
    P += [rb(M, 'odk', (w, .02, .13), (0, .13, 1.40), .004), at(Z('RACK 1  ·  TRAINING RIFLES', .05, 'pap', M, (0, 0, 0), .001), (0, .118, 1.40))]
    return P, 'rifle rack', {}


def b_line():
    """the mess line: a steam table with six pans and what is in them, sneeze glass, tray rails, trays stacked at the right"""
    M, P = Lz(), []
    w = 4.6
    P += [rb(M, 'stl', (w, .72, .82), (0, .06, .47), .008), rb(M, 'blk', (w - .1, .6, .08), (0, .08, .04), 0), rb(M, 'stl', (w + .04, .78, .035), (0, .06, .895), .008)] + [rb(M, 'odp', (w / 4 - .02, .012, .62), (-w / 2 + w / 8 + i * w / 4, -.305, .5), .004) for i in range(4)]
    for y in (-.62, -.53, -.44): P.append(pipe(M, 'stl', [(-w / 2, y, .87), (w / 2, y, .87)], .012))
    for i in range(6): P.append(pipe(M, 'stl', [(-w / 2 + .1 + i * (w - .2) / 5, -.3, .78), (-w / 2 + .1 + i * (w - .2) / 5, -.4, .845), (-w / 2 + .1 + i * (w - .2) / 5, -.63, .855)], .009))
    food = [('fl_pot', (.86, .80, .62)), ('fl_grn', (.12, .32, .06)), ('fl_stew', (.30, .13, .05)), ('fl_corn', (.88, .58, .08)), ('fl_roll', (.62, .36, .14)), ('fl_pie', (.55, .17, .06))]
    for i, (n, c) in enumerate(food):
        D.MAKE[n] = (lambda n=n, c=c: flat(n, c, .5)); x = -1.75 + i * .62
        P += [rb(M, 'stl', (.56, .02, .03), (x, -.2 + q * .5, .925), .006) for q in (0, 1)] + [rb(M, 'stl', (.02, .5, .03), (x + s * .27, .05, .925), .006) for s in (-1, 1)] + [rb(M, 'blk', (.52, .48, .004), (x, .05, .914), 0)]
        if n == 'fl_roll':
            for a in range(6):
                for b in range(5): P.append(turned(M, n, [(0, .05), (.022, .047), (.038, .034), (.045, .015), (.04, 0), (0, 0)], (x - .21 + a * .084, -.13 + b * .09, .915), None, 16))
        elif n in ('fl_corn', 'fl_grn', 'fl_stew'):
            P.append(rb(M, n, (.52, .48, .018), (x, .05, .918), .002)); k = {'fl_corn': (.011, 260), 'fl_grn': (.016, 170), 'fl_stew': (.026, 80)}[n]
            for _ in range(k[1]): r = k[0] * R.uniform(.8, 1.2); P.append(turned(M, n if R.random() < .8 or n != 'fl_stew' else 'org', [(0, r), (r * .8, r * .6), (r, 0), (r * .7, -r * .6), (0, -r * .7)], (x + R.uniform(-.24, .24), .05 + R.uniform(-.22, .22), .93 + R.uniform(0, .012)), None, 8))
        else:
            P.append(loft('mash', [[(x - .25 + .5 * a / 22, -.18 + .46 * b / 20, .925 + .014 * math.sin(a * 1.3 + b * .7) + .012 * math.cos(b * 1.1 - a * .5)) for a in range(23)] for b in range(21)], M[n], closed=False))
        P += [pipe(M, 'stl', [(x + .1, -.02, .95), (x + .16, -.2, 1.02), (x + .2, -.3, 1.06)], .007), turned(M, 'stl', [(0, -.02), (.03, -.012), (.042, .008), (.038, .008), (.027, -.008), (0, -.014)], (x + .09, 0, .95), None, 18)]
        P += [rb(M, 'pap', (.2, .004, .06), (x, -.345, .925), .001, RX(-18))]
    for x in (-w / 2 + .15, -.2, 1.75): P += [pipe(M, 'stl', [(x, .2, .9), (x, .16, 1.32), (x, .1, 1.40), (x, -.12, 1.42)], .013)]
    P += [rb(M, 'gls', (w - .5, .008, .36), (-.2, -.2, 1.27), 0, RX(-24)), rb(M, 'stl', (w - .5, .32, .02), (-.2, .02, 1.425), .004), rb(M, 'lmp', (w - .8, .05, .012), (-.2, .04, 1.41), .003)]
    for i in range(18): P.append(rb(M, 'odk' if i % 2 else 'odp', (.42, .32, .009), (2.02 + R.uniform(-.004, .004), .04 + R.uniform(-.004, .004), .918 + i * .0125), .004))
    return P, 'mess line', {}


def disc(M, m, r0, r1, z, n=96, a0=0, a1=TAU):
    """a flat inlay: the ring (or its slice) between two radii"""
    k = max(3, round(n * (a1 - a0) / TAU)); A = [a0 + (a1 - a0) * i / k for i in range(k + 1)]
    return loft('inlay', [[(r0 * math.cos(a), r0 * math.sin(a), z) for a in A], [(r1 * math.cos(a), r1 * math.sin(a), z) for a in A]], M[m], closed=False, smooth=False)


def b_seal():
    """the fort's seal set in the hall floor, 3.6 m across: rings of dark and pale stone with brass lines between, the castle in brass, the name round it"""
    M, P = Lz(), []
    D.MAKE.update({'stn': lambda: pbr('ft_stone', (.68, .62, .50), rough=.22), 'stg': lambda: pbr('ft_stoneg', (.035, .07, .035), rough=.18), 'stk': lambda: pbr('ft_stonek', (.02, .02, .022), rough=.16)})
    P += [turned(M, 'stk', [(0, 0), (1.8, 0), (1.8, .003), (1.79, .005), (0, .005)], (0, 0, 0), None, 96)]
    for m, r0, r1, z in (('stn', 1.24, 1.70, .0062), ('stg', 0.001, 1.18, .0062)): P.append(disc(M, m, r0, r1, z))
    for r in (1.735, 1.70, 1.24, 1.18): P.append(disc(M, 'brs2', r - .012, r + .012, .0074))
    for i in range(16):                                                     # a compass of thin rays behind the castle
        a = TAU * i / 16; L = 1.12 if i % 2 == 0 else .86; w = .055 if i % 2 == 0 else .03
        P.append(loft('ray', [[(math.cos(a - w) * .5, math.sin(a - w) * .5, .0070), (math.cos(a + w) * .5, math.sin(a + w) * .5, .0070)], [(math.cos(a - .003) * L, math.sin(a - .003) * L, .0070), (math.cos(a + .003) * L, math.sin(a + .003) * L, .0070)]], M['stn' if i % 2 else 'brs2'], closed=False, smooth=False))
    P.append(disc(M, 'stk', .001, .66, .0078)); P.append(disc(M, 'brs2', .65, .67, .0084))
    b = lambda x, y, w, h, m='brs2', z=.0088: P.append(rb(M, m, (w, h, .0012), (x, y, z), 0))
    b(0, -.12, .62, .34); b(0, -.31, .74, .06)
    for x, w, h in ((-.36, .17, .56), (.36, .17, .56), (0, .2, .66)):
        b(x, -.29 + h / 2, w, h)
        for k in (-1, 0, 1): b(x + k * w * .38, -.29 + h + .028, w * .23, .058)
        b(x, -.29 + h * .72, .034, .1, 'stk', .0102)
    for x in (-.2, -.13, .13, .2): b(x, .072, .042, .05)
    b(0, -.2, .11, .16, 'stk', .0102); P.append(turned(M, 'stk', [(0, 0), (.055, 0), (.055, .0012), (0, .0012)], (0, -.12, .0096), None, 28))
    for word, mid, flip in (('FORT EMPIRE', math.pi / 2, 1), ('WE HOLD THE LINE', -math.pi / 2, -1)):
        st = .165 if flip > 0 else .128; n = len(word)
        for i, ch in enumerate(word):
            if ch == ' ': continue
            a = mid - flip * (i - (n - 1) / 2) * st
            P.append(at(Z(ch, .19 if flip > 0 else .15, 'stk', M, (0, 0, 0), .0012), (1.47 * math.cos(a), 1.47 * math.sin(a), .0078), RZ(math.degrees(a) - 90 * flip) @ RX(-90)))
    for a in (0, math.pi):
        P += [rb(M, 'brs2', (.1, .1, .0014), (1.47 * math.cos(a), 0, .0078), 0, RZ(45))]
    return P, 'floor seal', {}


def b_runner():
    """the hall runner, 1.5 x 5.4: deep green wool, a gold line, bound ends"""
    M, P = Lz(), []
    D.MAKE.update({'rgr': fab('ft_rgreen', (.10, .26, .09)), 'rgo': fab('ft_rgold', (.95, .62, .14)), 'rdk': fab('ft_rdark', (.05, .12, .05))})
    w, l = 1.5, 5.4
    P += [rb(M, 'rdk', (w, l, .012), (0, 0, .006), .005), rb(M, 'rgr', (w - .2, l - .2, .003), (0, 0, .0125), .001)]
    for s in (-1, 1):
        P += [rb(M, 'rgo', (.028, l - .15, .003), (s * (w / 2 - .075), 0, .0125), .001), rb(M, 'rgo', (w - .15, .028, .003), (0, s * (l / 2 - .075), .0125), .001), rb(M, 'rgo', (.01, l - .42, .003), (s * (w / 2 - .19), 0, .0135), .0005), rb(M, 'rgo', (w - .38, .01, .003), (0, s * (l / 2 - .19), .0135), .0005)]
    return P, 'runner', {}


def b_stall(door=True):
    """one toilet compartment, 1.5 wide, 1.56 deep, front -Y: the panel on its left, pilasters on steel shoes, the door ajar with its latch, the rail over it"""
    M, P = Lz(), []
    D.MAKE['stp'] = lambda: pbr('ft_partition', (.16, .20, .13), rough=.38)
    y0, y1 = -.78, .78
    if door:
        for x, w in ((-.62, .26), (.52, .46)): P += [rb(M, 'stp', (w, .032, 1.72), (x, y0 + .016, 1.0), .006), rb(M, 'stl', (w + .01, .044, .12), (x, y0 + .016, .06), .004), rb(M, 'stl', (.035, .02, .1), (x, y0 + .016, .12), .002)]
        P += [rb(M, 'stl', (1.5, .034, .036), (0, y0 + .016, 1.88), .006)]
        t = RZ(24); 
        g = [rb(M, 'stp', (.755, .026, 1.46), (.3775, 0, 1.06), .006), rb(M, 'stl', (.06, .05, .03), (.70, 0, 1.03), .004), rb(M, 'stl', (.03, .034, .06), (.71, -.02, 1.03), .004), pipe(M, 'stl', [(.38, .02, 1.6), (.38, .06, 1.6), (.38, .07, 1.63)], .006)]
        for z in (.42, 1.7): g.append(turned(M, 'stl', [(0, -.04), (.014, -.04), (.014, .04), (0, .04)], (0, 0, z), None, 16))
        P += [at(q, (-.485, y0 + .016, 0), t) for q in g]
    P += [rb(M, 'stp', (.026, y1 - y0 - .05, 1.5), (-.737, .015, 1.06), .006)]
    for y in (.6, -.1): P += [rb(M, 'stl', (.05, .06, .05), (-.725, y + .15 if y > 0 else y0 + .06, 1.4), .004)]
    P += [rb(M, 'stl', (.05, .13, .12), (-.70, -.02, .68), .02), turned(M, 'pap', [(0, -.05), (.052, -.05), (.052, .05), (0, .05)], (-.655, -.02, .68), RX(90), 24)]
    return P, 'stall' if door else 'stall end', {}


BUILDERS = {'ft_seal': b_seal, 'ft_runner': b_runner, 'ft_stall': b_stall, 'ft_stallend': lambda: b_stall(False), 'ft_bunk': b_bunk, 'ft_map': b_map, 'ft_rack': b_rack, 'ft_messline': b_line}
if __name__ == '__main__':
    C.run(BUILDERS)
