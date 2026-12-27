"""Backbone Ridge Trail Park (src/trailPlan.js places them): the arch, the trailhead shop, air and wash, the map board, the obstacle posts, tables, a trailer.
    .tools/blender.sh -b -t 3 --python tools/city/trail.py -- tr_shop tr_arch
Fronts face -Y (the game's +Z). Our own designs. The board's map is the real loop (out/trail-loop.json, written by trailPlan.js).
"""
import os, sys, math, random, json
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '..', 'homes'))
_argv = list(sys.argv)
import lakeside as LS
from lakeside import K, F, C, bake, flat, glow, pipe, turned, turn, RX, RY, RZ, TAU, ST, box, at, letters, rbox, fin, Matrix, Vector
W5 = 'Wood051'
F.Lazy.MAKE.update({
    'logw': lambda: C.pbr('tr_log', asset=W5, tint=(.40, .25, .14), mix=.72, rough=.8, normal=1.6),
    'trbark': lambda: C.pbr('tr_bark', asset=W5, tint=(.17, .12, .085), mix=.85, rough=.96, normal=2.4),
    'board': lambda: C.pbr('tr_board', asset='Planks037A', tint=(.30, .19, .11), mix=.6, rough=.82, normal=1.3),
    'postw': lambda: C.pbr('tr_post', asset=W5, tint=(.36, .27, .18), mix=.75, rough=.88, normal=1.5),
    'tin': lambda: C.pbr('tr_tin', asset='Metal032', tint=(.30, .13, .07), mix=.7, rough=.62, metal=.35, normal=.8),
    'galv': lambda: C.pbr('tr_galv', asset='Metal032', tint=(.55, .57, .58), mix=.55, rough=.42, metal=.85, normal=.5),
    'slab': lambda: C.pbr('tr_slab', asset='Concrete034', tint=(.46, .44, .41), mix=.6, rough=.9, normal=1.2),
    'iron_': lambda: flat('tr_iron', (.03, .03, .032), .5, metal=.6),
    'orange_': lambda: flat('tr_orange', (.78, .22, .03), .42, coat=.3),
    'cream_': lambda: flat('tr_cream', (.80, .74, .60), .6),
    'green_': lambda: flat('tr_green', (.03, .30, .09), .45, coat=.3), 'blue_': lambda: flat('tr_blue', (.03, .12, .50), .45, coat=.3), 'black_': lambda: flat('tr_black', (.015, .015, .017), .45, coat=.3),
    'rub': lambda: flat('tr_rubber', (.022, .022, .024), .82), 'redh': lambda: flat('tr_hose', (.42, .03, .02), .55), 'white_': lambda: flat('tr_white', (.82, .82, .80), .5),
    'pglass': lambda: C.pbr('tr_glass', color=(.05, .07, .07), rough=.05, metal=0, alpha=.45, coat=1.0, rough_tex=False, normal_tex=False),
    'warmb': lambda: glow('tr_bulb', (1, .8, .55), (1, .62, .28), 5.0), 'paper_': lambda: flat('tr_paper', (.78, .72, .55), .85), 'tarp': lambda: C.pbr('tr_tarp', asset='Fabric026', tint=(.10, .17, .13), mix=.8, rough=.85, normal=.9),
})
def hose(M, pts, r=.012, m='redh'):
    """a hose hangs in a curve"""
    return C.tube('hose', pts, radius=r, mat=M[m], res=10, bevel_res=3, smooth_path=True)


LG = lambda M, a, b, r, m='logw': [C.tube('lg', [a, b], radius=r, mat=M[m], res=6, bevel_res=4, smooth_path=False)]


def log(M, a, b, r, m='logw', seed=0):
    """a real log: not quite round, not quite straight, its rings at the ends"""
    A, B = Vector(a), Vector(b); L = (B - A).length; R = random.Random(seed); n = max(5, int(L / .28)); s = 18; ph = [R.random() * TAU for _ in range(4)]
    prof = [(r * (1 + .035 * math.sin(i * .9 + ph[0]) - .05 * i / n), L * i / n) for i in range(n + 1)]
    o = C.lathe('log', prof, segs=s, mat=M[m], cap=False)
    for v in o.data.vertices:
        t = math.atan2(v.co.y, v.co.x); k = 1 + .045 * math.sin(3 * t + ph[1] + v.co.z * .5) + .03 * math.sin(7 * t + ph[2] - v.co.z); v.co.x *= k; v.co.y *= k; v.co.x += .012 * L * math.sin(v.co.z / L * math.pi) * math.cos(ph[3])
    P = [o]
    for z, q in ((.002, 0), (L - .002, 1)): P.append(C.lathe('end', [(0, z), (r * (.97 - .05 * q), z)] if q else [(r * .97, z), (0, z)], segs=s, mat=M['endgrain'], cap=False))
    q = (B - A).to_track_quat('Z', 'Y').to_matrix().to_4x4(); T = Matrix.Translation(A) @ q
    for p in P: p.matrix_basis = T @ p.matrix_basis
    return P



def tire(M, x, y, z, r=.4, w=.26, lie=True, seed=0):
    p = [(r * .56, -w * .42), (r * .62, -w * .5), (r * .9, -w * .48), (r * .985, -w * .36), (r, 0), (r * .985, w * .36), (r * .9, w * .48), (r * .62, w * .5), (r * .56, w * .42), (r * .5, 0), (r * .56, -w * .42)]
    P = [C.lathe('t', p, segs=36, mat=M['rub'], cap=False)]
    for k in range(26):
        for s in (-1, 1): P.append(at(C.rbox('k', (.022, .05, w * .36), (0, 0, 0), M['rub'], bev=0), (0, 0, 0), RZ(k * 360 / 26 + (7 if s > 0 else 0)) @ Matrix.Translation((r + .002, 0, s * w * .24))))
    T = Matrix.Translation((x, y, z)) @ RZ(seed * 37) @ (Matrix() if lie else RX(90))
    for o in P: o.matrix_basis = T @ o.matrix_basis
    return P


def tr_log():
    M = F.Lazy(); P = log(M, (-3.05, 0, 0), (3.05, 0, 0), .17, 'trbark', 3)
    for x, a in ((-1.9, .5), (.7, 2.2), (2.2, 1.1)): P += log(M, (x, 0, 0), (x + .06, .2 * math.cos(a), .2 * math.sin(a)), .045, 'trbark', 4)
    return fin(M, P, 'a log of the ladder', dir=(-.5, -1, .5))


def tr_arch():
    """two pairs of peeled logs, a crossbeam, a slab sign hung on chains"""
    M = F.Lazy(); P = []
    for q in (-1, 1):
        P += log(M, (q * 4.3, 0, -.3), (q * 4.3, 0, 5.0), .22, seed=q + 5) + log(M, (q * 4.3, 0, .05), (q * 4.3, .001, .06), .3, seed=2)[:0] + log(M, (q * 3.3, 0, 4.72), (q * 4.3, 0, 3.7), .11, seed=q + 8) + log(M, (q * 4.3, 1.15, -.2), (q * 4.3, .1, 3.0), .12, seed=q + 11)
        for k in range(11):
            a = k * TAU / 11; o = C.softbox('st', (.34, .3, .26), radius=.1, step=.045, mat=M['boulder'], uv=.7); P.append(at(o, (q * 4.3 + math.cos(a) * .42, math.sin(a) * .42, .1 + .05 * (k % 3)), RZ(math.degrees(a))))
        P += [at(C.lathe('band', [(.232, -.03), (.236, 0), (.232, .03)], segs=24, mat=M['iron_'], cap=False), (q * 4.3, 0, 4.55))]
    P += log(M, (-5.1, 0, 5.12), (5.1, 0, 5.12), .2, seed=21)
    for q in (-1, 1): P.append(C.tube('chain', [(q * 1.9, 0, 4.95), (q * 1.9, 0, 4.42)], radius=.013, mat=M['iron_'], res=2, bevel_res=1, smooth_path=False))
    box(M, 'board', (4.6, .09, .95), (0, 0, 3.95), .03, uv=1.1)
    for z in (3.5, 4.4): box(M, 'iron_', (4.62, .1, .035), (0, 0, z), .006)
    for s, rz in ((-1, 0), (1, 180)): P += [at(letters('BACKBONE RIDGE', .40, M['cream_'], (0, 0, 0), depth=.02), (0, s * .055, 4.0), RZ(rz)), at(letters('TRAIL PARK  ·  OPEN SUNRISE TO SUNSET', .125, M['orange_'], (0, 0, 0), depth=.012, spacing=1.15), (0, s * .055, 3.66), RZ(rz))]
    return fin(M, P, 'the way in: a log arch and its sign', dir=(-.4, -1, .15))


def tr_shop():
    """the trailhead shop: board and batten on stone, a rusted tin roof, a deep log porch with a counter, gear, tyres, a cooler"""
    M = F.Lazy(); P = []; W, D, H = 8.0, 5.2, 2.9
    box(M, 'fieldstone', (W + .1, D + .1, .5), (0, .8, .2), .03, uv=1); box(M, 'board', (W, D, H), (0, .8, .4 + H / 2), .02, uv=1.2)
    for k in range(27):
        x = -W / 2 + .1 + k * (W - .2) / 26
        for y in (.8 - D / 2 - .015, .8 + D / 2 + .015): box(M, 'postw', (.05, .03, H), (x, y, .4 + H / 2), .004, uv=.8)
    for k in range(17):
        y = .8 - D / 2 + .1 + k * (D - .2) / 16
        for x in (-W / 2 - .015, W / 2 + .015): box(M, 'postw', (.03, .05, H), (x, y, .4 + H / 2), .004, uv=.8)
    f = .8 - D / 2
    for x in (-2.55, 2.45):                                                # windows: glass you see into, shelves behind it
        box(M, 'iron_', (1.7, .06, 1.25), (x, f - .03, 1.75), .01); box(M, 'pglass', (1.54, .02, 1.09), (x, f - .066, 1.75), .002)
        for z in (1.35, 1.72, 2.05):
            for i in range(7): box(M, ('orange_', 'cream_', 'redh', 'green_', 'blue_')[(i * 3 + int(z * 9)) % 5], (.13, .015, .16 + .05 * (i % 3)), (x - .62 + i * .205, f - .062, z - .05), .004)
        box(M, 'postw', (.045, .05, 1.1), (x, f - .075, 1.75), .006); box(M, 'postw', (1.9, .16, .07), (x, f - .1, 1.09), .01)
    box(M, 'postw', (1.14, .08, 2.2), (0, f - .03, 1.5), .012); box(M, 'green_', (.94, .05, 2.04), (0, f - .07, 1.46), .012); box(M, 'pglass', (.68, .02, .85), (0, f - .1, 1.95), .003); P.append(pipe(M, 'iron_', [(.36, f - .1, 1.25), (.36, f - .16, 1.27), (.36, f - .16, 1.5), (.36, f - .1, 1.52)], .013))
    # the porch: a deck, log posts and beam, a low tin roof
    box(M, 'plank', (W + .2, 2.7, .12), (0, f - 1.3, .36), .01, uv=1); box(M, 'postw', (2.0, .34, .17), (0, f - 2.8, .12), .01, uv=.8)
    for x in (-3.85, -1.3, 1.3, 3.85): P += log(M, (x, f - 2.45, .1), (x, f - 2.45, 2.78), .11, seed=int(x * 3))
    P += log(M, (-4.35, f - 2.45, 2.86), (4.35, f - 2.45, 2.86), .12, seed=31)
    for x0, x1 in ((-3.75, -1.4), (1.4, 3.75)):
        for z in (.75, 1.2): P += log(M, (x0, f - 2.45, z), (x1, f - 2.45, z), .05, seed=int(x0 * 7 + z * 9))
    def tin(a, b, c, d, n):                                             # a corrugated sheet between four corners (a b the eave)
        V, Fc, m = [], [], 8 * n
        A, B, Cc, Dd = map(Vector, (a, b, c, d)); N = (B - A).cross(Dd - A).normalized()
        for j in (0, 1):
            for i in range(m + 1):
                t = i / m; p = (A if j == 0 else Dd).lerp(B if j == 0 else Cc, t) + N * (.018 * math.sin(i * math.pi / 2)); V.append(p)
        me = LS.bpy.data.meshes.new('tin'); me.from_pydata(V, [], [(i, i + 1, m + 2 + i, m + 1 + i) for i in range(m)]); uv = me.uv_layers.new()
        for l in me.loops: q = V[l.vertex_index]; uv.data[l.index].uv = (q.x / 1.6, q.y / 1.6)
        me.materials.append(M['tin']); me.polygons.foreach_set('use_smooth', [True] * m); o = C.link(LS.bpy.data.objects.new('tin', me)); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .012; return o
    y0, y1, ym, z0, zr = f - .45, .8 + D / 2 + .5, .8, .4 + H + .02, .4 + H + 1.55
    P += [tin((-4.5, y0, z0 - .12), (4.5, y0, z0 - .12), (4.5, ym, zr), (-4.5, ym, zr), 12), tin((4.5, y1, z0 - .12), (-4.5, y1, z0 - .12), (-4.5, ym, zr), (4.5, ym, zr), 12), tin((-4.5, f - 2.95, 2.88), (4.5, f - 2.95, 2.88), (4.5, f + .05, 3.42), (-4.5, f + .05, 3.42), 12)]
    P.append(C.tube('ridge', [(-4.52, ym, zr + .02), (4.52, ym, zr + .02)], radius=.07, mat=M['tin'], res=2, bevel_res=2, smooth_path=False))
    for q in (-1, 1):                                                    # gables
        me = LS.bpy.data.meshes.new('gb'); x = q * W / 2; T = [(x, .8 - D / 2, .4 + H - .02), (x, .8 + D / 2, .4 + H - .02), (x, ym, zr - .1)]; me.from_pydata(T, [], [(0, 1, 2) if q > 0 else (2, 1, 0)]); u = me.uv_layers.new()
        for l in me.loops: v = T[l.vertex_index]; u.data[l.index].uv = (v[1] / 1.2, v[2] / 1.2)
        me.materials.append(M['board']); P.append(C.link(LS.bpy.data.objects.new('gb', me)))
        for y in (y0, y1): P.append(K.beam('barge', (q * 4.42, y, z0 - .16), (q * 4.42, ym, zr - .06), .05, .17, M['postw']))
    box(M, 'fieldstone', (.8, .8, 2.4), (2.7, 1.7, zr - .5), .03, uv=1); box(M, 'slab', (.95, .95, .1), (2.7, 1.7, zr + .72), .02)
    box(M, 'board', (4.3, .07, .62), (0, f - 2.62, 3.32), .02, uv=1); P += [letters('TRAILHEAD', .36, M['cream_'], (0, f - 2.665, 3.35), depth=.02), letters('RECOVERY  ·  PARTS  ·  COLD DRINKS', .10, M['orange_'], (0, f - 2.665, 3.09), depth=.01, spacing=1.15)]
    for x in (-1.75, 1.75): P += [pipe(M, 'iron_', [(x, f - 2.6, 3.66), (x, f - 2.95, 3.78), (x, f - 3.02, 3.66)], .013), at(C.lathe('sh', [(.03, .08), (.05, .06), (.14, -.02), (.145, -.03)], segs=20, mat=M['orange_'], cap=False), (x, f - 3.02, 3.58)), at(C.lathe('bl', [(0, -.045), (.03, -.03), (.03, .02), (0, .03)], segs=12, mat=M['warmb']), (x, f - 3.02, 3.55))]
    for k in range(4): P += tire(M, -3.35, f - .62, .55 + k * .255, .43, .25, True, k)
    for k in range(3): P += tire(M, -2.4 + .02 * k, f - .5, .55 + k * .255, .39, .25, True, k + 5)
    box(M, 'white_', (1.15, .62, .82), (3.1, f - .5, .84), .05); box(M, 'blue_', (1.17, .64, .1), (3.1, f - .5, 1.28), .03); P.append(letters('ICE', .3, M['blue_'], (3.1, f - .82, .86), depth=.006))
    for k, c in enumerate(('redh', 'orange_', 'redh')):                 # recovery straps and a jack on the wall
        P.append(at(C.lathe('coil', [(.12, -.02), (.2, -.03), (.2, .03), (.12, .02)], segs=22, mat=M[c]), (-1.15 + k * .0, f - .06, 1.35 + k * .47), RX(90)))
    P += [pipe(M, 'redh', [(1.2, f - .06, .55), (1.2, f - .06, 1.75)], .022), pipe(M, 'iron_', [(1.2, f - .07, .95), (1.2, f - .3, 1.02)], .02)]
    box(M, 'postw', (1.7, .36, .06), (-.0, f - 2.18, .83), .01)
    for q in (-.7, .7): box(M, 'postw', (.07, .3, .42), (q, f - 2.18, .6), .008)
    return fin(M, P, 'the trailhead shop', dir=(-.55, -1, .28))


def tr_air():
    """air for tyres let down on the rocks: a cabinet, a tank, two reels, gauges, a board with the pressures"""
    M = F.Lazy(); P = []; box(M, 'slab', (1.9, 1.1, .1), (0, 0, .05), .015)
    box(M, 'orange_', (.62, .5, 1.25), (-.38, 0, .73), .03)
    for k in range(6): box(M, 'iron_', (.42, .01, .022), (-.38, -.253, .35 + k * .05), .002)
    P.append(at(C.lathe('tank', [(.215 * math.cos(a), -.32 - .15 * math.sin(a)) for a in [math.pi / 2 * (1 - i / 8) for i in range(9)]] + [(.215, 0)] + [(.215 * math.cos(a), .32 + .15 * math.sin(a)) for a in [math.pi / 2 * i / 8 for i in range(9)]], segs=36, mat=M['galv']), (.42, .12, .74)))
    for q in (0, 1, 2): a = .5 + q * TAU / 3; P.append(pipe(M, 'iron_', [(.42 + .19 * math.cos(a), .12 + .19 * math.sin(a), .5), (.42 + .22 * math.cos(a), .12 + .22 * math.sin(a), .1)], .016))
    for z in (.46, 1.02): P.append(at(C.lathe('band', [(.217, -.02), (.222, -.015), (.222, .015), (.217, .02)], segs=36, mat=M['iron_'], cap=False), (.42, .12, z)))
    P += [pipe(M, 'iron_', [(.42, .12, 1.2), (.42, .12, 1.27), (-.06, .12, 1.27), (-.12, .12, 1.2)], .014)]
    for x in (-.52, -.24): P += [at(C.lathe('ga', [(0, .02), (.06, .02), (.07, .012), (.07, -.02), (0, -.02)], segs=22, mat=M['white_']), (x, -.262, 1.12), RX(90)), at(C.rbox('nd', (.006, .004, .05), (0, 0, 0), M['redh'], bev=0), (x + .012, -.285, 1.135), RY(35))]
    for q in (-1, 1): P += [pipe(M, 'postw', [(q * .84, .3, .05), (q * .84, .3, 2.35)], .05)]
    box(M, 'board', (1.86, .06, .72), (0, .28, 2.0), .015, uv=1); P += [letters('FREE AIR', .24, M['cream_'], (0, .245, 2.12), depth=.012), letters('ROCKS 15   ·   MUD 18   ·   ROAD 35', .085, M['orange_'], (0, .245, 1.8), depth=.008, spacing=1.1)]
    for k, x in enumerate((.42, -.38)):
        z = 1.52 if k == 0 else 1.55
        P += [at(C.lathe('rl', [(.06, -.07), (.2, -.07), (.2, -.055), (.07, -.05), (.07, .05), (.2, .055), (.2, .07), (.06, .07)], segs=28, mat=M['iron_'], cap=False), (x, .1 if k else 0, z), RX(90))]
        P += [at(C.lathe('hs', [(.085 + j * .026, y) for j in range(1) for y in (-.045, .045)] + [(.165, .045), (.165, -.045)], segs=28, mat=M['redh'], cap=False), (x, .1 if k else 0, z), RX(90)), hose(M, [(x + .165, 0, z), (x + .175, -.06, z - .35), (x + .19, -.2, z - .8), (x + .14, -.32, z - 1.12), (x + .05, -.33, z - 1.05), (x, -.31, z - .8)] if not k else [(x + .1, -.03, z - .16), (x + .12, -.16, 1.395), (x + .14, -.275, 1.34), (x + .16, -.3, 1.0), (x + .1, -.31, .62), (x, -.31, .56), (x - .06, -.3, .7), (x - .03, -.285, .86)], .011)]
        for w in (-.085, .085): P.append(at(C.lathe('hub', [(0, -.006), (.075, -.006), (.075, .006), (0, .006)], segs=24, mat=M['galv']), (x, (.1 if k else 0) + w, z), RX(90)))
        P += [pipe(M, 'iron_', [(x, -.1, z), (x, .3, z)], .02), pipe(M, 'iron_', [(x, .27, z), (x, .27, 1.75)], .022)]
    return fin(M, P, 'free air', dir=(-.5, -1, .3))


def tr_wash():
    """the wash rack: a slab with a drain down the middle, a corrugated splash wall, a hose on a boom, a brush, a mud line up the wall"""
    M = F.Lazy(); P = []; box(M, 'slab', (5.4, 6.2, .1), (0, 0, .03), .02, uv=1.4)
    for k in range(38): box(M, 'iron_', (.26, .035, .014), (0, -2.8 + k * .15, .087), .002)
    for q in (-1, 1): box(M, 'iron_', (.02, 5.7, .02), (q * .14, 0, .087), .002); box(M, 'slab', (.14, 6.2, .14), (q * 2.68, 0, .13), .03)
    for k in range(5): box(M, 'postw', (.13, .13, 2.7), (-2.5 + k * 1.25, 2.68, 1.35), .012, uv=.8)
    for k in range(44): P.append(at(C.lathe('rib', [(.032, 0), (.032, 2.2)], segs=8, mat=M['galv'], cap=False), (-2.58 + k * .12, 2.59, .25)))
    box(M, 'galv', (5.2, .02, 2.2), (0, 2.6, 1.35), .002, uv=1.5); box(M, 'postw', (5.4, .16, .12), (0, 2.66, 2.62), .012)
    P += [pipe(M, 'iron_', [(1.9, 2.5, .1), (1.9, 2.5, 3.1), (1.6, 1.9, 3.3), (.5, .2, 3.32)], .032), hose(M, [(.5, .2, 3.3), (.55, .25, 2.75), (.9, .75, 1.7), (1.6, 1.7, .95), (2.15, 2.3, 1.0), (2.35, 2.45, 1.5)], .015), pipe(M, 'iron_', [(2.35, 2.45, 1.5), (2.3, 2.4, .9)], .014)]
    box(M, 'orange_', (.5, .28, .72), (-1.9, 2.42, 1.35), .02); P.append(letters('RINSE', .12, M['white_'], (-1.9, 2.275, 1.5), depth=.004)); box(M, 'board', (3.1, .05, .46), (.1, 2.52, 2.16), .012, uv=1); P.append(letters('LEAVE THE MUD HERE', .2, M['cream_'], (.1, 2.49, 2.16), depth=.012, spacing=1.08))
    P += [pipe(M, 'postw', [(-1.2, 2.45, .15), (-1.05, 2.5, 1.5)], .014)]; box(M, 'white_', (.3, .07, .09), (-1.21, 2.45, .16), .01)
    return fin(M, P, 'the wash rack', dir=(-.5, -1, .4))


def _loop():
    f = os.path.join(F.ROOT, 'scratch/office-look3/out/trail-loop.json'); return json.load(open(f))


MARK = {'green': 'green_', 'blue': 'blue_', 'black': 'black_'}


def sign_mark(M, rate, x, y, z, s):
    if rate == 'green': return [at(C.lathe('mk', [(0, .006), (s * .5, .006), (s * .5, 0)], segs=36, mat=M['green_']), (x, y, z), RX(90))]
    return [at(C.rbox('mk', (s * .86, .012, s * .86), (0, 0, 0), M[MARK[rate]], bev=.004), (x, y - .003, z), RY(45 if rate == 'black' else 0))]


def tr_board():
    """the map under its own little roof: the loop as it runs, each obstacle's mark where it is, and the rules"""
    M = F.Lazy(); P = []; J = _loop()
    for q in (-1, 1): P += log(M, (q * 1.5, 0, -.2), (q * 1.5, 0, 2.75), .1, seed=q + 3)
    box(M, 'board', (2.8, .07, 1.6), (0, 0, 1.6), .015, uv=1); box(M, 'paper_', (1.72, .012, 1.36), (-.46, -.042, 1.6), .003)
    for q in (-1, 1): ST.add('tin', (3.6, .78, .03), (0, 0, 0), .006, Matrix.Translation((0, q * .33, 2.86)) @ RX(q * -28), 1)
    x0, z0, x1, z1 = J['box']; k = min(1.6 / (x1 - x0), 1.24 / (z1 - z0)); m = lambda x, z: (-.46 + (x - (x0 + x1) / 2) * k, -.052, 1.6 - (z - (z0 + z1) / 2) * k)
    P.append(C.tube('lp', [m(*p) for p in J['loop'][::3]], radius=.0085, mat=M['trbark'], res=1, bevel_res=1, smooth_path=False)); a, b, c, d = J['yard']; q = m((a + c) / 2, (b + d) / 2); box(M, 'cream_', ((c - a) * k, .006, (d - b) * k), q, .001)
    P.append(C.tube('ck', [m(*p) for p in J['creek']], radius=.007, mat=M['blue_'], res=1, bevel_res=1, smooth_path=False))
    for i, p in enumerate(J['parts']): x, y, z = m(*p['at']); P += sign_mark(M, p['rate'], x, y - .008, z, .062); P.append(letters(str(i + 1), .038, M['white_'], (x, y - .018, z - .013), depth=.002, bevel=0))
    for i, p in enumerate(J['parts']): z = 2.14 - i * .098; P += sign_mark(M, p['rate'], .52, -.042, z, .058); P.append(letters(f"{i + 1}  {p['name']}", .058, M['cream_'], (.6, -.04, z - .02), depth=.003, bevel=0, align='LEFT'))
    for i, t in enumerate(('Air down before you go.', 'One truck on an obstacle at a time.', 'Spotters out front. Tread lightly.')): P.append(letters(t, .044, M['orange_'], (.49, -.04, 1.27 - i * .085), depth=.003, bevel=0, align='LEFT'))
    P.append(letters('YOU ARE HERE', .036, M['redh'], (q[0], -.058, q[2] - .02), depth=.002, bevel=0)); return fin(M, P, 'the trail map', dir=(-.3, -1, .12))


def post(part):
    def f():
        M = F.Lazy(); P = []; p = next(q for q in _loop()['parts'] if q['key'] == part)
        P += log(M, (0, 0, -.3), (0, 0, 1.72), .075, 'postw', len(part)); box(M, 'board', (.98, .05, .30), (0, -.09, 1.42), .012, uv=1); box(M, 'cream_', (.36, .035, .36), (0, -.088, 1.03), .02)
        P += sign_mark(M, p['rate'], 0, -.108, 1.03, .27); P.append(letters(p['name'].upper(), min(.12, 1.32 / max(8, len(p['name']))), M['cream_'], (0, -.117, 1.385), depth=.006))
        P.append(at(C.lathe('cap', [(.0, .05), (.05, .035), (.085, .0), (.085, -.02)], segs=18, mat=M['orange_'], cap=False), (0, 0, 1.73)))
        return fin(M, P, 'post: ' + p['name'], dir=(-.35, -1, .15))
    return f


def tr_table():
    M = F.Lazy(); P = []
    for k in range(5): box(M, 'plank', (1.85, .145, .045), (0, -.31 + k * .155, .76), .008, uv=1)
    for q in (-1, 1):
        for k in range(2): box(M, 'plank', (1.85, .14, .045), (0, q * (.62 + k * .15), .45), .008, uv=1)
    for x in (-.65, .65):
        for q in (-1, 1): ST.add('postw', (.045, .1, .92), (0, 0, 0), .008, Matrix.Translation((x, q * .42, .37)) @ RX(q * 28), .8)
        box(M, 'postw', (.045, 1.5, .1), (x + .045, 0, .39), .008); box(M, 'postw', (.045, .75, .09), (x + .045, 0, .69), .008)
    return fin(M, P, 'picnic table', dir=(-.6, -1, .5))


def tr_seat():
    M = F.Lazy(); P = log(M, (-.95, 0, .42), (.95, 0, .42), .17, 'logw', 6)
    for o in P:                                                       # its top sawn flat, the cut ends with it
        for v in o.data.vertices:
            w = o.matrix_basis @ v.co
            if w.z > .47: w.z = .47; v.co = o.matrix_basis.inverted() @ w
    for q in (-1, 1): P += log(M, (q * .6, -.3, .14), (q * .6, .3, .14), .14, 'trbark', q + 9)
    return fin(M, P, 'a log to sit on', dir=(-.5, -1, .5))


def tr_flag():
    M = F.Lazy(); P = [pipe(M, 'galv', [(0, 0, -.2), (0, 0, 4.2)], .025), at(C.lathe('kn', [(0, .05), (.04, .03), (.045, 0), (.03, -.03)], segs=14, mat=M['orange_']), (0, 0, 4.22))]
    n, m, V = 18, 10, []
    for j in range(m + 1):
        for i in range(n + 1): u, v = i / n, j / m; V.append((.03 + u * 1.25, .13 * u * math.sin(u * 7 + v * 1.3), 4.05 - v * .78 - .12 * u * u))
    me = LS.bpy.data.meshes.new('fl'); me.from_pydata(V, [], [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(m) for i in range(n)]); me.uv_layers.new(); me.materials.append(M['orange_']); me.polygons.foreach_set('use_smooth', [True] * (n * m))
    o = C.link(LS.bpy.data.objects.new('fl', me)); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .006; P.append(o)
    for k in range(9): st = C.softbox('st', (.3, .26, .2), radius=.08, step=.05, mat=M['boulder'], uv=.7); P.append(at(st, (math.cos(k * .7) * .28, math.sin(k * .7) * .28, .06 + .1 * (k % 2)), RZ(k * 40)))
    return fin(M, P, 'the flag at the top', dir=(-.4, -1, .2))


def tr_loo():
    M = F.Lazy(); P = []; box(M, 'green_', (1.12, 1.12, 2.0), (0, 0, 1.12), .03); box(M, 'white_', (1.16, 1.16, .1), (0, 0, 2.16), .04); box(M, 'iron_', (1.18, 1.18, .12), (0, 0, .07), .02)
    P.append(C.softbox('dome', (1.1, 1.1, .3), radius=.13, step=.08, mat=M['white_'], loc=(0, 0, 2.22))); box(M, 'green_', (.82, .03, 1.78), (0, -.57, 1.12), .012)
    for k in range(3): box(M, 'white_', (.5, .008, .03), (0, -.59, 1.75 + k * .06), .003)
    box(M, 'white_', (.09, .03, .14), (.31, -.59, 1.12), .008); P += [pipe(M, 'iron_', [(.42, .42, 2.2), (.42, .42, 2.62)], .045), letters('WC', .16, M['white_'], (0, -.588, 1.42), depth=.004)]
    return fin(M, P, 'portable toilet', dir=(-.5, -1, .25))


def tr_trailer():
    """a car hauler: planked deck, two axles, ramps, a tongue on its jack"""
    M = F.Lazy(); P = []
    for q in (-1, 1):
        box(M, 'iron_', (.09, 5.6, .16), (q * 1.02, 0, .58), .01)
        g = [(-.86, .5), (-.78, .72), (-.6, .82), (-.4, .845), (1.1, .845), (1.3, .82), (1.48, .72), (1.56, .5)]     # one folded guard over both wheels, on brackets off the frame
        o = C.loft('grd', [[(q * x, y, z) for y, z in g] for x in (1.09, 1.39)], M['iron_'], closed=False, smooth=False); C.solidify(o, .012); P.append(o)
        for y in (-.6, .35, 1.3): box(M, 'iron_', (.34, .05, .035), (q * 1.2, y, .8 if y != .35 else .825), .004); box(M, 'iron_', (.04, .05, .24), (q * 1.05, y, .71), .004)
        [box(M, m_, (.05, .012, .035), (q * 1.36, y, .66), .004) for m_, y in (('orange_', -.875), ('redh', 1.575))]
    for k in range(9): box(M, 'iron_', (2.0, .06, .1), (0, -2.7 + k * .675, .58), .006)
    for k in range(11): box(M, 'plank', (.175, 5.5, .045), (-.92 + k * .184, 0, .68), .006, uv=1.2)
    for q in (-1, 1):
        for y in (-.12, .82): T = tire(M, 0, 0, 0, .355, .2, True, 0); [P.append(at(o, (q * 1.24, y, .36), RY(90))) for o in T]; P.append(at(C.lathe('rim', [(0, .02), (.05, .03), (.09, .0), (.17, .01), (.2, .06)], segs=26, mat=M['galv'], cap=False), (q * 1.31, y, .36), RY(q * 90)))
        P.append(pipe(M, 'iron_', [(q * 1.0, -2.8, .56), (0, -4.1, .54)], .05)); P.append(at(C.rbox('rmp', (.4, 1.6, .06), (0, 0, 0), M['iron_'], bev=.01), (q * .72, 3.45, .36), RX(-23)))
        for k in range(7): P.append(at(C.rbox('cl', (.38, .03, .03), (0, 0, .045), M['iron_'], bev=0), (q * .72, 3.45, .36), RX(-23) @ Matrix.Translation((0, -.66 + k * .22, 0))))
        box(M, 'redh', (.13, .03, .09), (q * .94, 2.83, .56), .01)
    P += [pipe(M, 'galv', [(.12, -3.75, .06), (.12, -3.75, .95)], .035), at(C.lathe('jf', [(0, 0), (.1, 0), (.1, .02), (0, .03)], segs=16, mat=M['galv']), (.12, -3.75, .02))]; box(M, 'orange_', (.6, .36, .34), (0, -3.15, .8), .02)
    return fin(M, P, 'a car hauler', dir=(-.7, -1, .35))


B = {k: v for k, v in list(globals().items()) if k.startswith('tr_')}
for k_ in ('whoops', 'mud', 'logs', 'mounds', 'climb', 'top', 'rocks', 'ford'): B['tr_post_' + k_] = post(k_)
if __name__ == '__main__': sys.argv = _argv; C.run(B)
