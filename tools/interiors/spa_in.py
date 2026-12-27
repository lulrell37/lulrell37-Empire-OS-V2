"""Inside the Ice House, the bathhouse on Press Row (src/spaIn.js furnishes it; the building is tools/city/icehouse.py). Looked up first (2026-12-27, links in PROGRESS.md): a soda factory in Brooklyn
and its like turned into baths: hot pool, cold plunge, warm pool close together under one tall room, dark timber sauna with tiered benches and light from behind them, tiled steam room, then somewhere to rest.
Fronts face -Y; metres; origin on the floor in the middle, wall pieces with their back at y = 0, hung pieces from the ceiling down.
    .tools/blender.sh -b -t 6 --python tools/interiors/spa_in.py -- all | sp_pool ...
"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import museum_in as Z
from museum_in import (C, D, Lz, rb, turned, pipe, at, flat, glow, RX, RY, RZ, TAU, softbox, ring, ball, cylx, plan_prism, cyl, T, DECO, GL, ME, fab, pbr, loft, blob, limb)
A = math.radians
TL = lambda n, t, r=.16: (lambda: flat('sp_tile_' + n, t, r, coat=.7))
D.MAKE.update({
    'ced': lambda: pbr('sp_cedar', asset='Wood051', tint=(.40, .195, .085), mix=.86, rough=.62, normal=.5, size=1024), 'ald': lambda: pbr('sp_alder', asset='Wood051', tint=(.115, .052, .026), mix=.88, rough=.6, normal=.5, size=1024), 'tek': lambda: pbr('sp_teak', asset='Wood051', tint=(.34, .20, .10), mix=.86, rough=.55, normal=.5, size=1024),
    'trv': lambda: pbr('sp_travertine', asset='Marble012', tint=(.66, .57, .45), mix=.72, rough=.42, normal=.25, size=1024), 'bas': lambda: pbr('sp_basalt', asset='Concrete034', tint=(.075, .078, .08), mix=.88, rough=.6, normal=.8, size=512), 'grt': lambda: flat('sp_grout', (.10, .12, .12), .9),
    'g1': TL('g1', (.012, .105, .085)), 'g2': TL('g2', (.018, .145, .115)), 'g3': TL('g3', (.03, .19, .15)), 'g4': TL('g4', (.008, .07, .062)), 'b1t': TL('b1', (.02, .08, .17)), 'b2t': TL('b2', (.03, .12, .24)), 'b3t': TL('b3', (.05, .17, .32)), 'b4t': TL('b4', (.012, .05, .12)),
    'c1': TL('c1', (.62, .50, .36)), 'c2': TL('c2', (.70, .58, .43)), 'c3': TL('c3', (.55, .42, .29)), 'c4': TL('c4', (.76, .66, .52)),
    'wat': lambda: flat('sp_water', (.045, .30, .29), .035, alpha=.72, coat=1.0), 'wac': lambda: flat('sp_watercold', (.03, .15, .30), .03, alpha=.80, coat=1.0), 'foa': lambda: flat('sp_foam', (.80, .90, .90), .5, alpha=.6), 'gQ': GL('sp_pool', (.35, .95, .85), (.10, .85, .70), 1.5), 'gI': GL('sp_ice', (.45, .75, 1.0), (.12, .45, 1.0), 1.7), 'gA': GL('sp_amber', (1.0, .72, .36), (1.0, .50, .14), 1.5), 'gS': GL('sp_salt', (1.0, .55, .28), (1.0, .36, .12), .85), 'ember': GL('sp_ember', (1.0, .38, .08), (1.0, .22, .02), 2.4),
    'tow': fab('sptowel', (.80, .77, .71), .96, 1.0), 'tow2': fab('sptowelsand', (.55, .44, .32), .96, 1.0), 'lin': fab('splinen', (.66, .60, .50), .95, .8), 'olv2': fab('spolive', (.15, .17, .09), .95, .8), 'rst2': fab('sprust', (.32, .12, .055), .95, .8), 'mata': lambda: flat('sp_mat_a', (.10, .19, .17), .9), 'matb': lambda: flat('sp_mat_b', (.34, .14, .075), .9),
    'saltp': lambda: pbr('sp_saltrose', asset='Marble012', tint=(.80, .50, .40), mix=.62, rough=.42, normal=.8, size=512, emit=(1.0, .46, .28), emit_strength=.22), 'salta': lambda: pbr('sp_saltamber', asset='Marble012', tint=(.70, .29, .13), mix=.66, rough=.42, normal=.8, size=512, emit=(1.0, .34, .10), emit_strength=.38), 'saltg': lambda: pbr('sp_saltpale', asset='Marble012', tint=(.88, .70, .60), mix=.55, rough=.40, normal=.8, size=512, emit=(1.0, .60, .42), emit_strength=.55),
    'saltb': lambda: pbr('sp_saltblock', asset='Marble012', tint=(.62, .27, .17), mix=.85, rough=.45, normal=.5, size=512), 'mud': lambda: pbr('sp_mud', asset='Concrete034', tint=(.10, .072, .052), mix=.9, rough=.35, normal=1.0, size=512), 'clay': lambda: pbr('sp_clay', asset='Concrete034', tint=(.42, .19, .11), mix=.85, rough=.8, normal=.5, size=512), 'plas': lambda: flat('sp_lime', (.60, .53, .44), .85), 'pet': lambda: flat('sp_petal', (.74, .20, .26), .7), 'lea': lambda: flat('sp_leaf', (.055, .15, .05), .6)})


def tiles(M, u0, u1, v0, v1, place, cols, s=(.10, .10), seed=1, d=.012, brick=False):
    """hand-made tiles, every one its own shade: place(u, v) -> (point, rotation) of a tile's middle; the wall behind is grout"""
    r = random.Random(seed); n, m = max(1, round((u1 - u0) / s[0])), max(1, round((v1 - v0) / s[1])); a, b = (u1 - u0) / n, (v1 - v0) / m; by = {}
    for i in range(n):
        for j in range(m):
            p, q = place(u0 + (i + .5) * a, v0 + (j + .5) * b); by.setdefault(r.choice(cols), []).append((p, q, r.uniform(-.7, .7), r.uniform(-.7, .7)))
    P = []
    import bpy
    from mathutils import Matrix, Vector
    for c, L in by.items():                                            # one mesh a shade: a tile is a slab with its edge eased
        V, F = [], []; w, h, e = a / 2 - .003, b / 2 - .003, .005
        for p, q, ta, tb in L:
            Q = Matrix.Translation(p) @ (q or Matrix()) @ RX(ta) @ RZ(tb); k = len(V); V += [tuple(Q @ Vector(v)) for v in [(-w, 0, -h), (w, 0, -h), (w, 0, h), (-w, 0, h), (-w + e, -d, -h + e), (w - e, -d, -h + e), (w - e, -d, h - e), (-w + e, -d, h - e)]]; F += [tuple(k + x for x in f) for f in ((4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7))]
        me = bpy.data.meshes.new('ti'); me.from_pydata(V, [], F); me.update(); o = bpy.data.objects.new('ti', me); bpy.context.collection.objects.link(o); me.materials.append(M[c]); C.uv_box(o, 1.0); P.append(o)
    return P


def towel(M, m, w, d, h, loc, rot=None, roll=False):
    if roll: return [at(o, loc, rot) for o in [cylx(M, m, d / 2, w, (0, 0, d / 2))] + [pipe(M, m, [(s * (w / 2 + .001), (d / 2 - .012) * k * math.cos(t * .5), d / 2 + (d / 2 - .012) * k * math.sin(t * .5)) for t, k in ((i, 1 - i / 26) for i in range(24))], .005) for s in (-1, 1)]]
    return [at(o, loc, rot) for o in [softbox('tw', (w, d, h), radius=h * .45, step=.05, mat=M[m], loc=(0, 0, h / 2)), pipe(M, m, [(-w / 2 + .01, -d / 2 - .002, h * .5), (w / 2 - .01, -d / 2 - .002, h * .5)], .004)]]


def stack(M, loc, n=4, w=.34, d=.24, m='tow'):
    return [o for i in range(n) for o in towel(M, m if i % 3 else ('tow2' if n > 3 and i == 0 else m), w - .01 * (i % 2), d, .055, (loc[0] + .004 * (i % 3 - 1), loc[1], loc[2] + i * .055))]


def candle(M, x, y, z, h=.09, r=.03):
    return [cyl(M, 'crm' if False else 'pap', r, h, (x, y, z), 20, .004), turned(M, 'gA', [(0, .035), (.006, .022), (.0085, .010), (.005, .001), (0, 0)], (x, y, z + h + .004), None, 10), pipe(M, 'ink', [(x, y, z + h - .002), (x, y, z + h + .008)], .0012)]


def pebbles(M, n, x0, x1, y0, y1, z, seed, r=(.03, .06), m='bas'):
    q = random.Random(seed); return [blob(M, m, (q.uniform(x0, x1), q.uniform(y0, y1), z + r[0] * .3), (q.uniform(*r), q.uniform(*r) * .8, q.uniform(*r) * .55), RZ(q.uniform(0, 180)), i, .05, 12) for i in range(n)]


def basin_(M, P, W, D_, H, cols, cope='trv', water='wat', light='gQ', deep=.1, seed=1, lip=.34, band=None):
    """a raised pool W x D: tiled outside and in, a stone coping to sit on, light under the lip, the water a hand below it"""
    for s in (-1, 1): P += [rb(M, 'grt', (W, .30, H - .05), (0, s * (D_ / 2 - .15), (H - .05) / 2), 0), rb(M, 'grt', (.30, D_ - .6, H - .05), (s * (W / 2 - .15), 0, (H - .05) / 2), 0)]
    P += tiles(M, -W / 2, W / 2, .0, H - .06, lambda u, v: ((u, -D_ / 2, v), None), cols, seed=seed) + tiles(M, -W / 2, W / 2, 0, H - .06, lambda u, v: ((u, D_ / 2, v), RZ(180)), cols, seed=seed + 1) + tiles(M, -D_ / 2, D_ / 2, 0, H - .06, lambda u, v: ((W / 2, u, v), RZ(90)), cols, seed=seed + 2) + tiles(M, -D_ / 2, D_ / 2, 0, H - .06, lambda u, v: ((-W / 2, u, v), RZ(-90)), cols, seed=seed + 3)
    for s in (-1, 1): P += [rb(M, cope, (W + .06, lip, .06), (0, s * (D_ / 2 + .03 - lip / 2), H - .03), .012), rb(M, cope, (lip, D_ + .06 - 2 * lip, .06), (s * (W / 2 + .03 - lip / 2), 0, H - .03), .012)]
    w, d = W - .6, D_ - .6; P += [rb(M, cols[0], (w, d, .02), (0, 0, .05), 0)]; zi = H - .06
    P += tiles(M, -w / 2, w / 2, .06, zi, lambda u, v: ((u, d / 2, v), None), cols, seed=seed + 4) + tiles(M, -w / 2, w / 2, .06, zi, lambda u, v: ((u, -d / 2, v), RZ(180)), cols, seed=seed + 5) + tiles(M, -d / 2, d / 2, .06, zi, lambda u, v: ((-w / 2, u, v), RZ(90)), cols, seed=seed + 6) + tiles(M, -d / 2, d / 2, .06, zi, lambda u, v: ((w / 2, u, v), RZ(-90)), cols, seed=seed + 7)
    z = H - .13; q = random.Random(seed); n = max(6, round(w / .16)); m = max(6, round(d / .16)); R = []
    for i in range(n + 1): R.append([(-w / 2 + w * i / n, -d / 2 + d * j / m, z + .006 * math.sin(i * .9 + j * .35 + seed) * math.cos(j * .8 - i * .3) + .003 * math.sin(i * 2.3 + j * 1.7)) for j in range(m + 1)])
    P.append(loft('wa', R, M[water], closed=False, smooth=True, uv=.5))
    P += [pipe(M, light, [(sx * (w / 2 - .02), -d / 2 + .02, zi - .115), (sx * (w / 2 - .02), d / 2 - .02, zi - .115)], .008) for sx in (-1, 1)] + [pipe(M, light, [(-w / 2 + .02, sy * (d / 2 - .02), zi - .115), (w / 2 - .02, sy * (d / 2 - .02), zi - .115)], .008) for sy in (-1, 1)]
    return z


def handrail(M, x, y, z0, h=.92, run=1.0, m='bra'):
    """a bent brass rail over the edge of a pool, along Y"""
    return [pipe(M, m, [(x, y - run, 0), (x, y - run, h - .1), (x, y - run + .1, h), (x, y - .1, h), (x, y, h - .1), (x, y, z0)], .019), cyl(M, m, .042, .012, (x, y - run, 0), 20, .003)]


def steps(M, P, x, y, w, H, n=3, m='trv', gl='gA'):
    """steps up to a pool's edge, coming from -Y, light under each nose"""
    for k in range(n):
        h = H * (k + 1) / (n + 1); d = .32; P += [rb(M, 'grt', (w - .04, d, h - .045), (x, y - (n - k - .5) * d, (h - .045) / 2), 0), rb(M, m, (w, d + .03, .045), (x, y - (n - k - .5) * d - .01, h - .0225), .008), pipe(M, gl, [(x - w / 2 + .05, y - (n - k) * d + .006, h - .052), (x + w / 2 - .05, y - (n - k) * d + .006, h - .052)], .005)]
    return P


def b_pool():
    """the hot pool, seven metres by four and a half, green hand-made tile, steps at the front between brass rails, a bench along the far side under water"""
    M, P = Lz(), []; H = .84; z = basin_(M, P, 7.0, 4.5, H, ['g1', 'g2', 'g3', 'g4'], seed=3); steps(M, P, 0, -2.25, 1.7, H); P += handrail(M, -.92, -2.02, H) + handrail(M, .92, -2.02, H)
    P += [rb(M, 'g4', (6.3, .5, .34), (0, 1.62, .24), .01)] + stack(M, (-3.0, 2.06, H), 3) + stack(M, (3.05, -2.06, H), 2) + candle(M, 2.2, 2.1, H) + candle(M, 2.33, 2.07, H, .06) + candle(M, 2.27, 2.0, H, .045, .035)
    q = random.Random(5); P += [blob(M, 'foa', (q.uniform(-2.8, 2.8), q.uniform(-1.6, 1.6), z + .006), (r_, r_, .004), None, i, 0, 10) for i, r_ in enumerate([q.uniform(.01, .028) for _ in range(46)])]
    return P, 'the hot pool', {}


def b_plunge():
    """the cold plunge: a round tub of charred timber hooped in brass, blue tile, a ladder over the side, ice floating in it"""
    M, P = Lz(), []; R, H, n = 1.22, 1.06, 44
    for k in range(n): P.append(at(rb(M, 'char' if k % 3 else 'ald', (TAU * R / n - .006, .06, H), (0, -R, H / 2), .008), (0, 0, 0), RZ(360 * k / n)))
    P += [turned(M, 'bra', [(R + .032, 0), (R + .038, .004), (R + .038, .046), (R + .032, .05)], (0, 0, z), None, 64) for z in (.14, .50, .86)] + [turned(M, 'trv', [(R - .12, H - .01), (R + .07, H - .01), (R + .075, H), (R + .075, H + .045), (R + .065, H + .055), (R - .11, H + .055), (R - .12, H + .045), (R - .12, H - .01)], (0, 0, 0), None, 64)]
    ri = R - .075; P += tiles(M, 0, TAU * ri, .06, H - .01, lambda u, v: ((ri * math.sin(u / ri), ri * math.cos(u / ri), v), RZ(-math.degrees(u / ri))), ['b1t', 'b2t', 'b3t', 'b4t'], seed=8) + [turned(M, 'b4t', [(0, .06), (ri, .06)], (0, 0, 0), None, 40), turned(M, 'wac', [(0, H - .10), (ri * .5, H - .104), (ri + .01, H - .10)], (0, 0, 0), None, 48), turned(M, 'gI', [(ri - .004, H - .165), (ri - .012, H - .155), (ri - .004, H - .145)], (0, 0, 0), None, 48)]
    q = random.Random(2)
    for i in range(26): a, r_ = q.uniform(0, TAU), q.uniform(0, .95) ** .6 * (ri - .12); s = q.uniform(.03, .06); P.append(at(rb(M, 'gls2', (s, s * q.uniform(.7, 1.2), s * .8), (0, 0, 0), s * .16), (r_ * math.cos(a), r_ * math.sin(a), H - .10), RZ(q.uniform(0, 90)) @ RX(q.uniform(-20, 20))))
    for s in (-1, 1): P += [pipe(M, 'bra', [(s * .24, -R - .52, 0), (s * .24, -R - .20, H + .30), (s * .24, -R - .06, H + .46), (s * .24, -R + .12, H + .46), (s * .24, -R + .22, H + .30), (s * .24, -R + .22, .30)], .018)]
    P += [rb(M, 'tek', (.50, .16, .032), (0, -R - .52 + .32 * z / (H + .30), z), .006) for z in (.26, .52, .78, 1.02)] + [rb(M, 'tek', (.46, .09, .028), (0, -R + .22, z), .006) for z in (.40, .66)]
    return P, 'the cold plunge', {}


def b_warm():
    """the warm pool: three metres square in sand-coloured tile, water coming in over a stone lip from a brick pier, bubbles where it lands"""
    M, P = Lz(), []; H = .66; z = basin_(M, P, 3.1, 3.1, H, ['c1', 'c2', 'c3', 'c4'], seed=12, light='gA'); steps(M, P, -.6, -1.55, 1.2, H, 2); P += handrail(M, .12, -1.34, H, run=.7)
    P += [rb(M, 'grt', (1.5, .34, 1.72), (0, 1.72, .86), 0)] + tiles(M, -.75, .75, H + .02, 1.70, lambda u, v: ((u, 1.55, v), None), ['c1', 'c3', 'c2'], (.20, .066), 4) + tiles(M, 1.55, 1.89, 0, 1.70, lambda u, v: ((.75, u, v), RZ(90)), ['c1', 'c3', 'c2'], (.17, .066), 5) + tiles(M, 1.55, 1.89, 0, 1.70, lambda u, v: ((-.75, u, v), RZ(-90)), ['c1', 'c3', 'c2'], (.17, .066), 6) + [rb(M, 'trv', (1.6, .44, .06), (0, 1.70, 1.75), .012), rb(M, 'bra', (.74, .22, .03), (0, 1.47, 1.26), .006)]
    P += [loft('wf', [[(-.33 + .66 * i / 12, 1.36 - .10 * t ** .5 - .02 * math.sin(i * 1.7 + t * 5), 1.262 - (1.262 - z) * t) for i in range(13)] for t in [k / 9 for k in range(10)]], M['gls2'], closed=False, smooth=True, uv=.5)]
    q = random.Random(9); P += [blob(M, 'foa', (q.gauss(0, .24), 1.18 + q.gauss(0, .10), z + .008), (r_, r_, r_ * .35), None, i, .1, 10) for i, r_ in enumerate([q.uniform(.02, .06) for _ in range(44)])] + stack(M, (1.36, -1.36, H), 2)
    return P, 'the warm pool', {}


def slat(M, P, m, x0, x1, y, z, d, t=.026, w=.09, gap=.016):
    n = max(1, round(d / (w + gap))); [P.append(rb(M, m, (x1 - x0, d / n - gap, t), ((x0 + x1) / 2, y + (k + .5) * d / n, z - t / 2), .005)) for k in range(n)]


def b_sauna():
    """the great sauna's benches: three tiers of cedar along seven metres, light from behind the back rests, a lattice at the wall; its back at y = 0, it comes out 1.9"""
    M, P = Lz(), []; W = 6.9
    for i, (y, z) in enumerate(((-1.86, .42), (-1.24, .84), (-.62, 1.26))):
        slat(M, P, 'ced', -W / 2, W / 2, y, z, .60); P += [rb(M, 'ced', (W, .024, .10), (0, y + .012, z - .076), .004)] + [rb(M, 'ald', (W, .02, .038), (0, y + .03, z - .16 - k * .075), .003) for k in range(3)] + [pipe(M, 'gA', [(-W / 2 + .05, y + .05, z - .035), (W / 2 - .05, y + .05, z - .035)], .006)]
        P += [rb(M, 'ald', (.06, .06, z - .03), (x, y + .30, (z - .03) / 2), .004) for x in (-3.3, -1.65, 0, 1.65, 3.3)]
    for x0 in (-3.42, -1.68, .06, 1.80): P += [at(rb(M, 'ced', (1.62, .022, .07), (0, 0, 0), .005), (x0 + .81, -.085 - .02 * k, 1.78 - k * .095), RX(8)) for k in range(4)] + [rb(M, 'ald', (.04, .06, .40), (x0 + s, -.06, 1.63), .004) for s in (.2, 1.42)] + [pipe(M, 'gA', [(x0 + .05, -.03, 1.86), (x0 + 1.57, -.03, 1.86)], .007)]
    P += towel(M, 'tow', .5, .9, .02, (-2.3, -.31 - .02, 1.262)) + towel(M, 'tow2', .5, .55, .02, (1.1, -.94, .842)) + [at(o, (2.9, -1.55, .42)) for o in pail(M)] + [rb(M, 'ced', (.34, .24, .05), (x, -.28, 1.29), .02) for x in (.6, 2.6)]
    return P, 'the sauna benches', {}


def pail(M):
    """a cedar pail with a copper ladle"""
    n = 18; P = [at(rb(M, 'ced', (TAU * .13 / n - .003, .016, .22), (0, -.13, .11), .003), (0, 0, 0), RZ(360 * k / n)) for k in range(n)] + [turned(M, 'cop', [(.139, z), (.142, z + .002), (.142, z + .016), (.139, z + .018)], (0, 0, 0), None, 32) for z in (.03, .17)] + [turned(M, 'wat', [(0, .17), (.124, .17)], (0, 0, 0), None, 24), turned(M, 'ced', [(0, .01), (.125, .01)], (0, 0, 0), None, 24)]
    return P + [pipe(M, 'cop', [(-.13, 0, .21), (-.11, 0, .31), (0, 0, .36), (.11, 0, .31), (.13, 0, .21)], .006), pipe(M, 'ced', [(.02, .02, .16), (.16, .05, .46)], .010), turned(M, 'cop', [(0, 0), (.035, .008), (.045, .04), (.042, .04), (.032, .012), (0, .006)], (.02, .02, .14), RY(20), 20)]


def b_stove():
    """the sauna's heater: a black iron cage a metre high full of river stones, glowing low down, a cedar guard round it and the pail"""
    M, P = Lz(), []; q = random.Random(4); P += [turned(M, 'irn', [(0, 0), (.34, 0), (.34, .06), (.30, .08), (0, .08)], (0, 0, 0), None, 40), turned(M, 'ember', [(.20, .10), (.23, .2), (.22, .42), (.12, .5)], (0, 0, 0), None, 24)] + [turned(M, 'irn', [(.30, z), (.315, z), (.315, z + .018), (.30, z + .018)], (0, 0, 0), None, 40) for z in (.10, .34, .58, .82, .98)] + [pipe(M, 'irn', [(.306 * math.cos(a), .306 * math.sin(a), .06), (.306 * math.cos(a), .306 * math.sin(a), 1.0)], .006) for a in [TAU * k / 26 for k in range(26)]]
    for j in range(11):
        z = .14 + j * .083; n = 11 if j < 10 else 8
        for k in range(n): a = TAU * (k + .5 * (j % 2)) / n; r_ = .235 if j < 10 else .17; P.append(blob(M, 'bas', (r_ * math.cos(a), r_ * math.sin(a), z), (q.uniform(.052, .072), q.uniform(.045, .062), q.uniform(.038, .05)), RZ(q.uniform(0, 180)) @ RX(q.uniform(-25, 25)), j * 20 + k, .06, 10))
    P += [blob(M, 'bas', (q.uniform(-.12, .12), q.uniform(-.12, .12), 1.04), (.06, .05, .04), RZ(k * 50), 300 + k, .06, 10) for k in range(5)]
    for s in (-1, 1): P += [rb(M, 'ced', (.05, .05, .86), (s * .52, y, .43), .006) for y in (-.52, .30)] + [rb(M, 'ced', (.022, .84, .07), (s * .52, -.11, z), .004) for z in (.38, .60, .82)]
    P += [rb(M, 'ced', (1.06, .022, .07), (0, -.52, z), .004) for z in (.38, .60, .82)] + [at(o, (.78, -.40, 0)) for o in pail(M)]
    return P, 'the sauna stove', {}


def b_steam():
    """the steam room's seats: a tiled U in two steps with rounded corners, a stone bowl in the middle with a brass tap over it, small lights like stars in the riser. 3.7 wide, comes out 3"""
    M, P = Lz(), []; cols = ['b1t', 'b2t', 'b3t', 'b4t']; W, L = 3.7, 2.7
    def block(x0, x1, y0, y1, h):
        P.append(rb(M, 'grt', (x1 - x0, y1 - y0, h), ((x0 + x1) / 2, (y0 + y1) / 2, h / 2), .02))
    for d, h, k in ((1.0, .44, 0), (.52, .86, 1)):
        block(-W / 2, W / 2, -d, 0, h); [block(*(sorted((s * W / 2, s * (W / 2 - d)))), -L, -d, h) for s in (-1, 1)]; i = W / 2 - d
        P += tiles(M, -i, i, 0, h, lambda u, v: ((u, -d, v), None), cols, (.05, .05), 20 + k) + [o for s in (-1, 1) for o in tiles(M, -L, -d, 0, h, lambda u, v, s=s: ((s * i, u, v), RZ(-90 * s)), cols, (.05, .05), 22 + k + s) + tiles(M, min(s * W / 2, s * i), max(s * W / 2, s * i), 0, h, lambda u, v: ((u, -L, v), None), cols, (.05, .05), 26 + k + s)]
        P += tiles(M, -W / 2, W / 2, 0, d, lambda u, v: ((u, -d + v, h), RX(-90)), cols, (.05, .05), 30 + k) + [o for s in (-1, 1) for o in tiles(M, min(s * W / 2, s * i), max(s * W / 2, s * i), 0, L - d, lambda u, v: ((u, -L + v, h), RX(-90)), cols, (.05, .05), 32 + k + s)]
        P += [ball(M, 'gI', .008, (-i + (n + .5) * 2 * i / 8, -d - .012, h - .10), 8) for n in range(8)]
    P += [turned(M, 'trv', [(0, 0), (.20, 0), (.17, .05), (.12, .12), (.12, .48), (.20, .60), (.37, .70), (.40, .78), (.38, .80), (.33, .74), (.18, .66), (0, .64)], (0, -1.9, 0), None, 48), turned(M, 'wat', [(0, .755), (.35, .755)], (0, -1.9, 0), None, 32), pipe(M, 'bra', [(.30, -1.62, .80), (.30, -1.62, 1.05), (.22, -1.70, 1.12), (.10, -1.82, 1.10), (.08, -1.84, 1.02)], .014), cyl(M, 'bra', .03, .02, (.30, -1.62, .78), 16, .004)] + [at(turned(M, 'cop', [(0, 0), (.06, .01), (.09, .05), (.087, .05), (.055, .014), (0, .006)], (0, 0, 0), None, 24), (-.24, -2.06, .80), RY(-12))]
    return P, 'the steam room seats', {}


def b_bed():
    """a treatment table: a pale oak chest under a deep pad, linen and a folded cover, a cradle for the face, a bolster, a sprig on the towel"""
    M, P = Lz(), []; P += [rb(M, 'blk', (.60, 1.60, .08), (0, .02, .04), .004), rb(M, 'oak', (.66, 1.72, .46), (0, .02, .31), .008)] + [rb(M, 'oak', (.018, .50, .18), (s * .336, .02 + k * .54, z), .004) for s in (-1, 1) for k in (-1, 0, 1) for z in (.20, .41)] + [pipe(M, 'bra', [(s * .352, .02 + k * .54 - .07, z), (s * .352, .02 + k * .54 + .07, z)], .006) for s in (-1, 1) for k in (-1, 0, 1) for z in (.24, .45)]
    P += [softbox('pd', (.80, 1.92, .12), radius=.05, step=.06, mat=M['lin'], loc=(0, 0, .60)), softbox('cv', (.86, 1.16, .05), radius=.022, step=.05, mat=M['tow'], loc=(0, -.34, .675)), softbox('fd', (.87, .22, .04), radius=.018, step=.05, mat=M['olv2'], loc=(0, .20, .70)), rb(M, 'tow', (.012, 1.12, .34), (.434, -.34, .52), .005), rb(M, 'tow', (.012, 1.12, .34), (-.434, -.34, .52), .005)]
    P += [turned(M, 'lin', [(.075 + .045 + .045 * math.cos(t), .045 * math.sin(t)) for t in [TAU * k / 14 for k in range(15)]], (0, 1.10, .62), None, 32), rb(M, 'gun', (.05, .24, .02), (0, .98, .57), .004)] + towel(M, 'tow', .56, .15, .15, (0, -.72, .70), None, True)
    P += [limb(M, 'lea', [(-.10, .20, .725, .002), (0, .21, .735, .0025), (.12, .19, .728, .001)], 6, 4)] + [at(blob(M, 'lea', (0, 0, 0), (.030, .010, .003), None, k, 0, 8), (-.08 + k * .028, .20 + (-1) ** k * .014, .734), RZ((-1) ** k * 50)) for k in range(7)] + [blob(M, 'pet', (.13, .19, .735), (.022, .022, .010), None, 1, .15, 10)]
    return P, 'a treatment table', {}


def b_oils():
    """the therapist's cabinet: three shelves of oils in brown glass, warm stones in a steel bowl, rolled towels, a lamp; back at y = 0"""
    M, P = Lz(), []; q = random.Random(6); P += [rb(M, 'oak', (1.30, .42, .04), (0, -.21, .88), .006), rb(M, 'blk', (1.2, .36, .06), (0, -.19, .03), .003), rb(M, 'oak', (1.26, .40, .80), (0, -.20, .46), .006)] + [rb(M, 'oak', (.405, .018, .74), (x, -.409, .46), .004) for x in (-.415, 0, .415)] + [pipe(M, 'bra', [(x + .15, -.426, .50), (x + .15, -.426, .64)], .006) for x in (-.415, 0, .415)]
    P += [rb(M, 'oak', (1.2, .16, .026), (0, -.085, z), .004) for z in (1.32, 1.64)] + [rb(M, 'bra', (.012, .15, .03), (s * .52, -.08, z - .026), .002) for s in (-1, 1) for z in (1.32, 1.64)] + [pipe(M, 'gA', [(-.55, -.02, z - .02), (.55, -.02, z - .02)], .006) for z in (1.32, 1.64)]
    for z in (1.333, 1.653):
        x = -.54
        while x < .5: h = q.uniform(.10, .19); r_ = q.uniform(.02, .032); P += Z.N.bottle(M, q.choice(['b1', 'b1', 'b2']), x, -.09, z, h, r_, 'pap', q.choice(['blk', 'gold'])); x += r_ * 2 + q.uniform(.02, .05)
    P += [turned(M, 'stl', [(0, .004), (.10, .006), (.15, .06), (.155, .10), (.15, .10), (.143, .06), (.095, .012), (0, .01)], (-.34, -.24, .90), None, 32)] + [blob(M, 'bas', (-.34 + .07 * math.cos(k * 1.3), -.24 + .06 * math.sin(k * 1.3), .955 + .012 * (k % 3)), (.036, .028, .014), RZ(k * 40), k, .02, 12) for k in range(8)] + [o for k in range(5) for o in towel(M, 'tow', .24, .085, .085, (.34, -.13 - .085 * (k % 3) - (.042 if k > 2 else 0), .90 + (.075 if k > 2 else 0)), None, True)] + candle(M, .02, -.25, .90)
    return P, 'the oils', {}


def b_lounger():
    """a rest lounger: a long teak curve to lie back in, a pad on it, a rolled towel at the head, a throw over the foot"""
    M, P = Lz(), []; S = [(-.98, .30), (-.62, .34), (-.30, .43), (.02, .36), (.26, .33), (.44, .42), (.72, .66), (.98, .86)]
    def mid(t):
        k = min(len(S) - 2, int(t * (len(S) - 1))); f = t * (len(S) - 1) - k; f = f * f * (3 - 2 * f); return S[k][0] + (S[k + 1][0] - S[k][0]) * (t * (len(S) - 1) - k), S[k][1] + (S[k + 1][1] - S[k][1]) * f
    R = [mid(k / 40) for k in range(41)]
    for s in (-1, 1): P += [loft('sd', [[(s * .33 - .02, y, z - .02), (s * .33 + .02, y, z - .02), (s * .33 + .02, y, z + .045), (s * .33 - .02, y, z + .045)] for y, z in R], M['tek'], closed=True, cap_start=True, cap_end=True, smooth=False, uv=.6)] + [pipe(M, 'tek', [(s * .33, a, b), (s * .33, c, 0)], .021) for a, b, c in ((-.68, .33, -.74), (.62, .56, .76), (.05, .35, .05))]
    P += [rb(M, 'tek', (.66, .04, .03), (0, y, .10), .005) for y in (-.72, .74)]
    P += [at(rb(M, 'tek', (.64, .048, .018), (0, 0, 0), .003), (0, R[k][0], R[k][1] + .042), RX(math.degrees(math.atan2(R[min(40, k + 1)][1] - R[max(0, k - 1)][1], R[min(40, k + 1)][0] - R[max(0, k - 1)][0])))) for k in range(1, 40, 1)]
    P += [loft('pdl', [[(-.29, y, z + .055), (.29, y, z + .055), (.31, y, z + .085), (.29, y, z + .118), (-.29, y, z + .118), (-.31, y, z + .085)] for y, z in R[1:-1]], M['lin'], closed=True, cap_start=True, cap_end=True, smooth=True, uv=.6)] + towel(M, 'tow', .46, .15, .15, (0, .84, .93), None, True)
    P += [loft('th', [[(-.36, y, z + .10), (-.33, y, z + .128), (.33, y, z + .128), (.36, y, z + .10), (.37, y, z - .10 - .03 * math.sin(y * 30))] for y, z in R[4:15]], M['rst2'], closed=False, smooth=True, uv=.6)]
    return P, 'a rest lounger', {}


def b_hearth():
    """the boiler's door kept and made the fire: a black iron front in a brick breast, rivets, a glass door, flames on a bed of stones, logs either side; back at y = 0, 3 wide, 3.6 high"""
    M, P = Lz(), []; q = random.Random(7); P += [rb(M, 'grt', (3.0, .50, 3.6), (0, -.25, 1.8), 0)] + tiles(M, -1.5, 1.5, .34, 3.6, lambda u, v: ((u, -.50, v), None), ['rst', 'clay', 'clay', 'clay'], (.22, .072), 3) + [o for s in (-1, 1) for o in tiles(M, -.50, 0, .34, 3.6, lambda u, v, s=s: ((s * 1.5, u, v), RZ(90 * s)), ['rst', 'clay', 'clay'], (.22, .072), 5 + s)]
    P += [rb(M, 'trv', (3.3, .95, .10), (0, -.475, .29), .014), rb(M, 'grt', (3.2, .88, .24), (0, -.44, .12), 0)] + [turned(M, 'irn', [(0, 0), (.80, 0), (.80, .05), (.74, .08), (.60, .09), (.60, .03), (0, .03)], (0, -.50, 1.30), RX(90), 56), ring(M, 'irn', .70, .018, (0, -.585, 1.30), RX(90), n=48)] + [ball(M, 'irn', .02, (.76 * math.cos(a), -.565, 1.30 + .76 * math.sin(a)), 10) for a in [TAU * k / 24 for k in range(24)]]
    P += [turned(M, 'ember', [(0, 0), (.57, 0)], (0, -.535, 1.30), RX(90), 32), rb(M, 'char', (1.06, .05, .16), (0, -.555, .86), .01)]
    for k in range(9): x = -.42 + k * .105; h = q.uniform(.30, .62) * (1 - abs(x) * .9); P.append(at(turned(M, 'gA' if k % 2 else 'ember', [(0, 0), (.055, .06), (.05, h * .4), (.022, h * .78), (0, h)], (0, 0, 0), None, 10), (x, -.56 - .012 * (k % 2), .90), RY(q.uniform(-9, 9))))
    P += [at(cylx(M, 'char', .055, .5, (0, 0, 0)), (-.12, -.575, .94), RY(8)), at(cylx(M, 'char', .05, .5, (0, 0, 0)), (.16, -.58, .97), RY(-11)), turned(M, 'gls', [(0, 0), (.60, 0)], (0, -.605, 1.30), RX(90), 40)] + [rb(M, 'irn', (.16, .05, .10), (-.80, -.57, z), .008) for z in (.98, 1.62)] + [pipe(M, 'bra', [(.70, -.60, 1.42), (.70, -.68, 1.42), (.70, -.68, 1.18), (.70, -.60, 1.18)], .012)]
    P += [T(M, 'BOILER No. 2', .10, 'bra', (0, -.525, 2.22), font=DECO, d=.012, sp=1.1), T(M, 'EMPIRE ICE CO. 1911', .062, 'bra', (0, -.525, 2.08), font=DECO, d=.010, sp=1.1), cyl(M, 'bra', .11, .03, (0, -.50, 2.56), 32, .004, RX(90)), cyl(M, 'pap', .092, .032, (0, -.5005, 2.56), 32, .001, RX(90)), at(rb(M, 'red2', (.006, .002, .07), (0, 0, .03), 0), (0, -.535, 2.56), RY(-40))]
    for s in (-1, 1):
        for i in range(4):
            for j in range(4 - i): P.append(at(cyl(M, 'tek', .055, .36, (0, 0, 0), 14, .004), (s * 1.16 + (j - (3 - i) / 2) * .115, -.52, .395 + i * .10), RX(90)))
    return P, 'the boiler fire', {}


def b_tea():
    """the tea counter: a slab of travertine on dark slats, an urn of copper, clay pots and cups, jars of leaves on the wall behind lit from under the shelves; back at y = 0, 3.2 wide"""
    M, P = Lz(), []; q = random.Random(8); W = 3.2; P += [rb(M, 'blk', (W - .1, .56, .10), (0, -1.10, .05), 0), rb(M, 'ald', (W, .60, .86), (0, -1.10, .53), .006), rb(M, 'trv', (W + .12, .74, .06), (0, -1.12, .99), .012), pipe(M, 'gA', [(-W / 2 + .05, -1.43, .945), (W / 2 - .05, -1.43, .945)], .007)] + [rb(M, 'ald' if k % 2 else 'ced', (.030, .028, .84), (-W / 2 + .03 + k * (W - .06) / 63, -1.412, .52), .003) for k in range(64)]
    P += [rb(M, 'ald', (W, .40, .84), (0, -.20, .42), .006), rb(M, 'trv', (W, .42, .04), (0, -.21, .86), .006)] + [o for z in (1.36, 1.74, 2.12) for o in [rb(M, 'ced', (W - .2, .22, .032), (0, -.11, z), .004), pipe(M, 'gA', [(-W / 2 + .15, -.03, z - .024), (W / 2 - .15, -.03, z - .024)], .006)]]
    for z in (1.376, 1.756, 2.136):
        x = -W / 2 + .22
        while x < W / 2 - .2:
            k = q.random()
            if k < .5: P += [turned(M, 'gls2', [(0, 0), (.055, 0), (.06, .01), (.06, .16), (.05, .175), (0, .175)], (x, -.12, z), None, 20), turned(M, q.choice(['lea', 'clay', 'olv', 'mud', 'pet']), [(0, .008), (.052, .008), (.052, q.uniform(.07, .14)), (0, q.uniform(.08, .15))], (x, -.12, z), None, 16), cyl(M, 'ced', .056, .025, (x, -.12, z + .175), 20, .004)]; x += .16
            elif k < .8: P += [turned(M, q.choice(['clay', 'bas', 'plas']), [(0, 0), (.05, 0), (.075, .035), (.072, .085), (.04, .11), (.03, .115), (0, .12)], (x, -.12, z), None, 24), ball(M, 'ced', .010, (x, -.12, z + .127), 10), pipe(M, 'clay', [(x + .065, -.12, z + .045), (x + .10, -.12, z + .075), (x + .118, -.12, z + .095)], .009)]; x += .24
            else: P += [turned(M, 'plas', [(0, 0), (.026, 0), (.036, .055), (.033, .055), (.022, .006), (0, .006)], (x, -.12, z + j * .02), None, 18) for j in range(3)]; x += .11
    P += [turned(M, 'cop', [(0, 0), (.13, 0), (.13, .03), (.09, .05), (.09, .08), (.16, .12), (.175, .22), (.16, .38), (.10, .44), (.06, .45), (.06, .47), (.03, .50), (0, .51)], (-1.1, -1.12, 1.02), None, 40), pipe(M, 'bra', [(-1.1, -1.28, 1.17), (-1.1, -1.37, 1.17), (-1.1, -1.38, 1.13)], .012), ball(M, 'ebo', .018, (-1.1, -1.12, 1.54), 12)] + [pipe(M, 'cop', [(-1.1 + s * .17, -1.12, 1.30), (-1.1 + s * .23, -1.12, 1.27), (-1.1 + s * .23, -1.12, 1.20), (-1.1 + s * .165, -1.12, 1.17)], .010) for s in (-1, 1)]
    P += [rb(M, 'tek', (.62, .34, .022), (.1, -1.14, 1.032), .006), turned(M, 'clay', [(0, 0), (.06, 0), (.09, .045), (.085, .10), (.05, .13), (.03, .135), (0, .145)], (-.02, -1.12, 1.044), None, 28), pipe(M, 'clay', [(.065, -1.12, 1.10), (.115, -1.12, 1.135), (.135, -1.12, 1.165)], .011), pipe(M, 'ced', [(-.09, -1.12, 1.11), (-.15, -1.12, 1.135), (-.16, -1.12, 1.18), (-.10, -1.12, 1.19)], .008)] + [turned(M, 'plas', [(0, 0), (.026, 0), (.038, .05), (.035, .05), (.023, .006), (0, .006)], (.22 + (k % 2) * .11, -1.20 + (k // 2) * .12, 1.043), None, 20) for k in range(4)] + [turned(M, 'plas', [(0, 0), (.10, 0), (.15, .05), (.145, .05), (.09, .008), (0, .008)], (1.0, -1.12, 1.02), None, 32)] + [ball(M, q.choice(['olv', 'pet', 'yel']), .036, (1.0 + .06 * math.cos(k * 1.4), -1.12 + .06 * math.sin(k * 1.4), 1.07 + .02 * (k % 2)), 14) for k in range(5)] + candle(M, .66, -1.16, 1.02)
    return P, 'the tea counter', {}


def b_desk():
    """the front desk: one long block of travertine with a fold of brass let into it, a screen, a bowl of cool cloths, room keys on leather tags"""
    M, P = Lz(), []; W = 2.8; P += [rb(M, 'trv', (W, .70, 1.0), (0, 0, .5), .02), rb(M, 'blk', (W - .1, .64, .05), (0, 0, .025), 0), rb(M, 'trv', (W + .10, .80, .055), (0, 0, 1.025), .016)] + [rb(M, 'bra', (.012, .006, .92), (x, -.352, .51), .001) for x in (-.7, .7)] + [T(M, 'THE ICE HOUSE', .14, 'bra', (0, -.352, .52), font=DECO, d=.010, sp=1.14), T(M, 'BATHS', .062, 'bra', (0, -.352, .40), font=DECO, d=.008, sp=1.6)]
    P += [at(o, (-.85, .12, 1.052), RZ(170)) for o in (rb(M, 'blk', (.20, .13, .012), (0, 0, .006), .003), pipe(M, 'gun', [(0, .02, 0), (0, .03, .19)], .011), at(rb(M, 'blk', (.46, .02, .29), (0, 0, 0), .006), (0, 0, .29), RX(-8)), at(rb(M, 'scr', (.43, .002, .26), (0, -.0112, 0), 0), (0, 0, .29), RX(-8)))] + [rb(M, 'tan', (.36, .26, .012), (.55, -.10, 1.058), .003)] + [o for k in range(5) for o in [rb(M, 'tan', (.035, .075, .004), (.44 + k * .055, -.10, 1.066), .001), ring(M, 'bra', .010, .0015, (.44 + k * .055, -.055, 1.068))]]
    P += [turned(M, 'cop', [(0, 0), (.10, 0), (.17, .06), (.18, .09), (.174, .09), (.16, .06), (.095, .008), (0, .008)], (1.05, -.05, 1.052), None, 36)] + [o for k in range(4) for o in towel(M, 'tow', .16, .055, .055, (1.05, -.10 + k * .035, 1.085 + .018 * (k % 2)), RZ(k * 8), True)] + [turned(M, 'bas', [(0, 0), (.05, 0), (.075, .08), (.06, .22), (.03, .30), (.034, .34), (.028, .34), (.022, .30), (0, .3)], (-.32, -.12, 1.052), None, 28)]
    for k in range(5): a = k * 1.3; P += [pipe(M, 'lea', [(-.32, -.12, 1.36), (-.32 + .07 * math.cos(a), -.12 + .07 * math.sin(a), 1.56), (-.32 + .17 * math.cos(a), -.12 + .17 * math.sin(a), 1.70 + .04 * (k % 2))], .0035)] + [blob(M, 'pap', (-.32 + r_ * math.cos(a), -.12 + r_ * math.sin(a), 1.52 + r_ * 1.05 + .01 * k), (.022, .022, .018), None, k, .15, 10) for r_ in (.09, .13, .17)]
    return P, 'the front desk', {}


def b_towels():
    """an open cedar rack of towels and robes: stacks, rolls, four robes on pegs, a basket underneath; back at y = 0, 2 wide"""
    M, P = Lz(), []; P += [rb(M, 'ced', (.04, .42, 2.0), (x, -.21, 1.0), .004) for x in (-1.0, 0, 1.0)] + [rb(M, 'ced', (2.0, .42, .036), (0, -.21, z), .004) for z in (.10, 1.98)] + [rb(M, 'ced', (1.0, .40, .03), (-.5, -.21, z), .004) for z in (.56, 1.02, 1.48)] + [pipe(M, 'gA', [(-.95, -.05, z - .02), (-.05, -.05, z - .02)], .006) for z in (.56, 1.02, 1.48, 1.96)] + [rb(M, 'ald', (2.0, .02, 1.9), (0, -.012, 1.04), 0)]
    P += [o for x in (-.76, -.26) for z, n in ((.576, 5), (1.036, 4)) for o in stack(M, (x, -.22, z), n, .38, .28)] + [o for k in range(9) for o in towel(M, 'tow' if k % 4 else 'tow2', .30, .10, .10, (-.86 + (k % 5) * .18 + (.09 if k > 4 else 0), -.20, 1.496 + (.09 if k > 4 else 0)), RZ(90), True)]
    P += [pipe(M, 'bra', [(.05, -.20, 1.82), (.95, -.20, 1.82)], .012)]
    for k in range(4):
        x = .18 + k * .21; m = 'tow' if k % 2 else 'tow2'; R = []
        for z, w, d in ((1.70, .06, .03), (1.64, .21, .06), (1.50, .22, .075), (1.10, .19, .07), (1.02, .18, .065), (.70, .23, .08), (.42, .25, .085)): R.append([(x + d * (1.1 if abs(math.sin(a)) > .5 else 1) * math.cos(a) * (1 + .18 * math.sin(a * 5 + k)), -.20 + w * math.sin(a), z) for a in [TAU * j / 20 for j in range(20)]])
        P += [loft('rb', R, M[m], closed=True, cap_start=True, cap_end=False, smooth=True, uv=.6), pipe(M, 'bra', [(x, -.20, 1.70), (x, -.20, 1.77), (x, -.215, 1.80), (x, -.20, 1.835)], .004), ring(M, m, .075, .012, (x, -.20, 1.06), None, n=20)]
    P += [turned(M, 'tek', [(0, 0), (.20, 0), (.24, .30), (.225, .30), (.19, .02), (0, .02)], (-.5, -.22, .12), None, 28)] + [ring(M, 'tek', .20 + z * .13, .010, (-.5, -.22, .12 + z), None, n=28) for z in [.03 + k * .028 for k in range(10)]] + [blob(M, 'tow', (-.5 + .08 * math.cos(k * 2), -.22 + .08 * math.sin(k * 2), .40), (.12, .10, .06), RZ(k * 60), k, .12, 14) for k in range(3)]
    return P, 'towels and robes', {}


def b_lockers():
    """ten lockers in dark timber, brass numbers, one left open on a coat, a bench along the front; back at y = 0, 2.6 wide"""
    M, P = Lz(), []; W, n = 2.6, 5; P += [rb(M, 'ald', (W, .50, 2.06), (0, -.25, 1.07), .005), rb(M, 'blk', (W - .08, .44, .08), (0, -.24, .04), 0)]
    for i in range(n):
        for j in range(2):
            x = -W / 2 + (i + .5) * W / n; z = .58 + j * .99; op = (i, j) == (3, 1); num = str(i + 1 + j * n)
            if op: P += [rb(M, 'blk', (W / n - .05, .01, .93), (x, -.503, z), 0), at(rb(M, 'ced', (W / n - .02, .022, .97), ((W / n - .02) / 2, 0, 0), .004), (x - W / n / 2 + .01, -.51, z), RZ(-68)), at(blob(M, 'char' if False else 'olv2', (0, 0, 0), (.15, .02, .34), None, 3, .06, 16), (x + .02, -.515, z))]
            else: P += [rb(M, 'ced', (W / n - .02, .022, .97), (x, -.511, z), .004), T(M, num, .05, 'bra', (x, -.523, z + .36), font=DECO, d=.003), pipe(M, 'bra', [(x + .19, -.522, z - .04), (x + .19, -.545, z - .04), (x + .19, -.545, z + .04), (x + .19, -.522, z + .04)], .005)]
    slat(M, P, 'tek', -W / 2 + .1, W / 2 - .1, -1.30, .45, .36); P += [rb(M, 'gun', (.04, .32, .40), (x, -1.12, .215), .004) for x in (-1.0, 0, 1.0)] + towel(M, 'tow', .36, .26, .06, (-.6, -1.12, .45)) + [at(o, (.5, -1.10, .45), RZ(20)) for s in (-1, 1) for o in (rb(M, 'tan', (.085, .25, .018), (s * .055, 0, .009), .008), pipe(M, 'tan', [(s * .055 - .04, .02, .018), (s * .055, -.03, .06), (s * .055 + .04, .02, .018)], .010))]
    return P, 'the lockers', {}


def b_vanity():
    """a long washstand: two stone bowls on a timber slab, brass taps from the wall, a mirror ringed with light, cloths and soap; back at y = 0, 2.4 wide"""
    M, P = Lz(), []; W = 2.4; P += [rb(M, 'ald', (W, .54, .09), (0, -.27, .83), .008), rb(M, 'ald', (W - .2, .44, .03), (0, -.25, .30), .005)] + [rb(M, 'gun', (.04, .44, .78), (s * (W / 2 - .1), -.25, .39), .004) for s in (-1, 1)]
    for s in (-1, 1): x = s * .62; P += [turned(M, 'trv', [(0, 0), (.13, 0), (.21, .06), (.225, .13), (.215, .135), (.20, .07), (.12, .018), (0, .014)], (x, -.29, .875), None, 40), cyl(M, 'bra', .02, .004, (x, -.29, .891), 16, .001), pipe(M, 'bra', [(x, -.01, 1.16), (x, -.20, 1.16), (x, -.235, 1.145), (x, -.24, 1.11)], .012)] + [o for t in (-1, 1) for o in (cyl(M, 'bra', .022, .05, (x + t * .11, 0, 1.16), 16, .003, RX(90)), rb(M, 'bra', (.05, .010, .010), (x + t * .11, -.055, 1.16), .003))] + [turned(M, 'smir', [(0, 0), (.33, 0)], (x, -.030, 1.66), RX(90), 48), turned(M, 'bra', [(.33, 0), (.345, 0), (.345, .035), (.33, .035)], (x, 0, 1.66), RX(90), 48), ring(M, 'gA', .372, .009, (x, -.012, 1.66), RX(90), n=48)]
    P += stack(M, (0, -.28, .875), 3, .26, .18) + [o for k in range(4) for o in towel(M, 'tow', .30, .10, .10, (-.6 + k * .34, -.25, .315), RZ(90), True)] + Z.N.bottle(M, 'b1', .22, -.14, .875, .17, .03, 'pap', 'blk') + Z.N.bottle(M, 'b1', .30, -.14, .875, .17, .03, 'pap', 'blk') + [blob(M, 'lea', (-.22, -.16, .885), (.04, .028, .012), None, 2, .05, 12)]
    return P, 'the washstand', {}


def b_mats():
    """eight mats laid out for a class, blocks and a rolled blanket at each, the teacher's at the front with two singing bowls. 6 by 4.4 m, on the floor"""
    M, P = Lz(), []
    def mat(x, y, m, r_=0): return [at(o, (x, y, 0), RZ(r_)) for o in [rb(M, m, (.62, 1.76, .007), (0, 0, .0035), .002), rb(M, 'oak', (.10, .23, .075), (.40, .66, .0375), .010)] + towel(M, 'lin', .5, .13, .13, (0, .80, .007), None, True)]
    for i in range(4):
        for j in range(2): P += mat(-2.05 + i * 1.18, .35 + j * 1.98 - .98, 'mata' if (i + j) % 2 else 'matb')
    P += mat(2.45, .35, 'mata', 90) + [o for x, r_ in ((2.95, .15), (3.0, .11)) for o in [turned(M, 'bra', [(0, .02), (r_ * .6, .022), (r_ * .95, .06), (r_, r_ * .95), (r_ * .95, r_ * .95), (r_ * .88, .065), (r_ * .55, .03), (0, .028)], (x, -.45 if r_ > .12 else 1.05, .03), None, 40), ring(M, 'rst2', r_ * .6, .025, (x, -.45 if r_ > .12 else 1.05, .02))]]
    return P, 'mats for a class', {}


def b_salt():
    """a wall of rough salt blocks lit from behind, three metres by two and a half; back at y = 0. Real ones are uneven blocks from pale rose to deep amber,
    some let far more light through than others, with the light leaking round every one"""
    M, P = Lz(), []; q = random.Random(3); P += [rb(M, 'gS', (3.0, .02, 2.4), (0, -.02, 1.32), 0), rb(M, 'ald', (3.12, .16, .12), (0, -.08, .06), .006), rb(M, 'ald', (3.12, .16, .08), (0, -.08, 2.56), .006)] + [rb(M, 'ald', (.06, .16, 2.5), (s * 1.53, -.08, 1.30), .006) for s in (-1, 1)]
    z = .125
    while z < 2.48:
        h = min(q.choice((.10, .13, .155)), 2.515 - z); x = -1.5 - q.uniform(0, .16)
        while x < 1.49:
            w = q.uniform(.15, .31); a, b = max(x, -1.5), min(x + w, 1.5)
            if b - a > .05:
                o = rb(M, q.choice(('saltp', 'saltp', 'saltb', 'saltb', 'salta', 'saltg')), (b - a - .010, .075 + q.uniform(0, .05), h - .010), ((a + b) / 2, -.09, z + h / 2), .020)
                for v in o.data.vertices: v.co += v.co.normalized() * q.uniform(-.006, .004)
                P.append(o)
            x += w
        z += h
    return P, 'a wall of salt', {}


def b_mudbath():
    """a copper bath on a stone plinth, filled with warm mud, a cloth over the end, a brass hand shower, petals"""
    M, P = Lz(), []; S = [(0, .30), (.05, .40), (.20, .46), (.55, .50), (.60, .51)]; R = []
    for z, k in ((0, .70), (.06, .80), (.22, .95), (.46, 1.02), (.58, 1.06), (.60, 1.075), (.61, 1.06), (.59, 1.02), (.45, .97), (.22, .90), (.10, .75)): R.append([(.40 * k * math.cos(a), (.86 * k + (.05 * k if math.sin(a) > 0 else 0)) * math.sin(a), z + .11 + (.07 * (z / .6) * max(0, math.sin(a)) ** 3)) for a in [TAU * j / 48 for j in range(48)]])
    P += [loft('ba', R, M['cop'], closed=True, cap_start=True, cap_end=True, smooth=True, uv=.6), rb(M, 'trv', (.80, 1.46, .11), (0, 0, .055), .014)]
    P += [loft('mu', [[(.375 * r_ * math.cos(a), (.83 * r_) * math.sin(a), .585 + .012 * math.sin(a * 3 + r_ * 6) * r_) for a in [TAU * j / 32 for j in range(32)]] for r_ in (.02, .3, .6, .85, 1.0)], M['mud'], closed=True, cap_start=True, smooth=True, uv=.6)] + [blob(M, 'pet', (.24 * math.cos(k * 2.4) * (k % 5) / 5, .6 * math.sin(k * 2.4) * (k % 7) / 7, .603), (.022, .015, .003), RZ(k * 47), k, .1, 8) for k in range(16)]
    P += [softbox('cl', (.40, .24, .03), radius=.013, step=.04, mat=M['tow'], loc=(0, .87, .81)), pipe(M, 'bra', [(.56, .1, 0), (.56, .1, .92), (.50, .1, 1.0), (.36, .1, .98), (.33, .1, .90)], .016), cyl(M, 'bra', .05, .012, (.56, .1, 0), 20, .003), pipe(M, 'bra', [(.56, .1, .86), (.60, .02, .98), (.56, -.06, 1.06)], .010)]
    return P, 'the mud bath', {}


def b_lantern():
    """a big drum lantern of paper and cedar ribs; hangs from the ceiling, 1.4 across"""
    M, P = Lz(), []; R, h, z0 = .70, .62, -2.1; P += [turned(M, 'gA', [(R - .02, z0), (R, z0 + .05), (R, z0 + h - .05), (R - .02, z0 + h)], (0, 0, 0), None, 56), turned(M, 'gA', [(0, z0 + .03), (R - .03, z0 + .03)], (0, 0, 0), None, 40)] + [turned(M, 'ced', [(R - .02, z), (R + .02, z), (R + .02, z + .03), (R - .02, z + .03), (R - .02, z)], (0, 0, 0), None, 56) for z in (z0 - .01, z0 + h / 2 - .015, z0 + h - .02)] + [at(rb(M, 'ced', (.018, .02, h), (0, -R - .006, z0 + h / 2), .003), (0, 0, 0), RZ(k * 360 / 28)) for k in range(28)]
    P += [pipe(M, 'gun', [(.5 * math.cos(a), .5 * math.sin(a), z0 + h), (0, 0, z0 + h + .55)], .004) for a in (0, TAU / 3, 2 * TAU / 3)] + [pipe(M, 'gun', [(0, 0, z0 + h + .55), (0, 0, 0)], .005), cyl(M, 'gun', .06, .03, (0, 0, -.03), 20, .004)]
    return P, 'a paper lantern', {}


def b_shower():
    """a bucket shower: a cedar bucket on a beam that tips when you pull its rope, the wall tiled behind it; back at y = 0"""
    M, P = Lz(), []; P += [rb(M, 'grt', (1.2, .05, 2.5), (0, -.025, 1.25), 0)] + tiles(M, -.6, .6, 0, 2.5, lambda u, v: ((u, -.05, v), None), ['g1', 'g2', 'g4'], (.10, .10), 9) + [rb(M, 'ald', (1.3, .10, .10), (0, -.10, 2.62), .006)] + [rb(M, 'ald', (.07, .56, .08), (s * .24, -.36, 2.52), .005) for s in (-1, 1)]
    P += [at(o, (0, -.44, 2.26), RX(24)) for o in [at(rb(M, 'ced', (TAU * .17 / 20 - .003, .018, .32), (0, -.17, .16), .003), (0, 0, 0), RZ(18 * k)) for k in range(20)] + [turned(M, 'bra', [(.179, z), (.183, z), (.183, z + .02), (.179, z + .02)], (0, 0, 0), None, 36) for z in (.04, .25)] + [turned(M, 'ced', [(0, .01), (.165, .01)], (0, 0, 0), None, 24)]] + [pipe(M, 'bra', [(-.24, -.44, 2.42), (.24, -.44, 2.42)], .012), pipe(M, 'tek', [(.10, -.62, 2.36), (.12, -.62, 1.9), (.12, -.60, 1.36)], .008), ball(M, 'ced', .028, (.12, -.60, 1.33), 14), rb(M, 'gun', (.9, .8, .02), (0, -.5, .01), .004)] + [rb(M, 'blk', (.014, .70, .004), (-.36 + k * .06, -.5, .0215), 0) for k in range(13)]
    return P, 'the bucket shower', {}


def b_nails():
    """a wide leather chair with a stone foot basin at its feet and a little table of lacquers"""
    M, P = Lz(), []; P += [softbox('st', (.62, .60, .20), radius=.07, step=.05, mat=M['olv2'], loc=(0, .10, .50)), at(softbox('bk', (.66, .18, .74), radius=.07, step=.06, mat=M['olv2']), (0, .42, .90), RX(-12)), rb(M, 'ald', (.70, .64, .10), (0, .12, .35), .012)] + [softbox('ar', (.13, .62, .16), radius=.05, step=.05, mat=M['olv2'], loc=(s * .37, .10, .64)) for s in (-1, 1)] + [turned(M, 'ald', [(0, 0), (.022, 0), (.03, .30), (0, .30)], (s * .28, y, 0), None, 14) for s in (-1, 1) for y in (-.12, .36)]
    P += [turned(M, 'trv', [(0, 0), (.24, 0), (.30, .10), (.31, .22), (.295, .225), (.27, .12), (.20, .05), (0, .045)], (0, -.56, 0), None, 40), turned(M, 'wat', [(0, .165), (.284, .165)], (0, -.56, 0), None, 32)] + [blob(M, 'pet', (.15 * math.cos(k * 2.2), -.56 + .15 * math.sin(k * 2.2), .170), (.02, .014, .003), RZ(k * 50), k, .1, 8) for k in range(8)] + towel(M, 'tow', .40, .26, .05, (.62, -.62, 0))
    P += [turned(M, 'ald', [(0, .50), (.20, .50), (.20, .525), (0, .525)], (.66, .10, 0), None, 32), turned(M, 'gun', [(0, 0), (.13, 0), (.13, .012), (.014, .03), (.014, .50), (0, .50)], (.66, .10, 0), None, 24)] + [o for k, c in enumerate(['pet', 'red2', 'pap', 'tl', 'olv', 'ink']) for o in (cyl(M, c, .013, .03, (.60 + (k % 3) * .05, .04 + (k // 3) * .06, .525), 12, .003), cyl(M, 'blk', .007, .03, (.60 + (k % 3) * .05, .04 + (k // 3) * .06, .555), 10, .002))]
    return P, 'a chair for hands and feet', {}


def b_gong():
    """a bronze gong a metre across in a dark timber frame"""
    M, P = Lz(), []; P += [turned(M, 'brn', [(0, .02), (.10, .03), (.12, .012), (.40, .004), (.48, .0), (.50, -.04), (.49, -.045), (.47, -.008), (0, -.01)], (0, 0, 1.05), RX(90), 64), ring(M, 'bra', .30, .004, (0, -.008, 1.05), RX(90), n=48)] + [rb(M, 'ald', (.08, .08, 1.80), (s * .66, 0, .90), .008) for s in (-1, 1)] + [rb(M, 'ald', (1.62, .09, .10), (0, 0, 1.78), .012)] + [rb(M, 'ald', (.10, .60, .08), (s * .66, 0, .04), .008) for s in (-1, 1)] + [pipe(M, 'rst2', [(s * .22, 0, 1.74), (s * .26, 0, 1.49)], .008) for s in (-1, 1)] + [at(o, (.52, -.08, .62), RY(12)) for o in (pipe(M, 'tek', [(0, 0, 0), (0, 0, .34)], .011), ball(M, 'lin', .055, (0, 0, .36), 20))]
    return P, 'the gong', {}


BUILDERS = {'sp_' + n[2:]: f for n, f in list(globals().items()) if n.startswith('b_') and callable(f) and getattr(f, '__module__', '') == __name__}
if __name__ == '__main__':
    C.run(BUILDERS)
