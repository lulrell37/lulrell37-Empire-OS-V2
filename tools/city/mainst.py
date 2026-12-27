"""Alder Heights, the middle-income main street south of Harbor Boulevard (src/mainPlan.js places it).
    .tools/blender.sh -b -t 6 --python tools/city/mainst.py -- mh_double_a
Fronts face -Y (the game's +Z), origin = the middle of the building on the ground. Looked up first (2026-12-27): 12th and Newton Streets NE in Brookland, Washington (Wikimedia Commons, April 2011).
A three-storey red brick corner store with white stone bands and a deep white cornice, tall windows in pairs over boxes of flowers; low brick shops under cloth awnings; houses of pale lap boards,
doubles behind one full-width porch on round columns with lattice under it, dormers, clipped box; one half being re-boarded, its ladders up. Every name and sign here is our own.
"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import courts as K
from courts import E, F, C, ST, Wall, box, at, flat, glow, pipe, turned, RX, RY, RZ, TAU, Matrix, Vector, BR, PT, done, new, iron, sash, door, soldier, letters, shopwall, shopdoor, signbox, neon, shelves, can, pot, flower, acunit, skin
import bpy

WD = lambda n, t, r=.62: (lambda: C.pbr(n, asset='Wood051', tint=t, mix=.95, rough=r, normal=.45))
CL = lambda n, t: (lambda: C.pbr(n, asset='Fabric026', tint=t, mix=.95, rough=.88, normal=.5))
F.Lazy.MAKE.update({
    'lp_white': WD('mh_lap_white', (.74, .73, .69)), 'lp_yell': WD('mh_lap_yellow', (.70, .60, .37)), 'lp_blue': WD('mh_lap_blue', (.29, .38, .45)), 'lp_sage': WD('mh_lap_sage', (.39, .45, .36)), 'lp_grey': WD('mh_lap_grey', (.43, .44, .44)), 'lp_red': WD('mh_lap_barn', (.33, .10, .075)),
    'lp_old': WD('mh_lap_bare', (.42, .37, .31), .9), 'trimw': WD('mh_trim_white', (.8, .79, .75), .5), 'porchf': WD('mh_porch_floor', (.27, .29, .30), .55), 'ceil': WD('mh_porch_ceiling', (.52, .65, .68), .6), 'sheath': lambda: C.pbr('mh_sheathing', asset='Wood051', tint=(.46, .35, .22), mix=.85, rough=.95, normal=.8),
    'wrap': lambda: flat('mh_house_wrap', (.78, .8, .8), .55), 'found': BR('mh_foundation', (.32, .29, .26), .85), 'shg_a': lambda: C.pbr('mh_shingle_grey', asset='RoofingTiles003', tint=(.2, .2, .205), mix=.8, rough=.95, normal=1.3), 'shg_b': lambda: C.pbr('mh_shingle_brown', asset='RoofingTiles003', tint=(.23, .175, .135), mix=.8, rough=.95, normal=1.3),
    'shg_g': lambda: C.pbr('mh_shingle_green', asset='RoofingTiles003', tint=(.12, .19, .15), mix=.8, rough=.95, normal=1.3), 'cl_green': CL('mh_awning_green', (.03, .16, .09)), 'cl_red': CL('mh_awning_red', (.42, .05, .04)), 'cl_navy': CL('mh_awning_navy', (.03, .06, .17)), 'cl_cream': CL('mh_awning_cream', (.78, .72, .58)), 'cl_gold': CL('mh_awning_gold', (.62, .38, .06)),
    'limew': lambda: C.pbr('mh_limestone', asset='Concrete034', tint=(.68, .65, .57), mix=.85, rough=.85, normal=.7), 'bk_main': BR('mh_brick_main', (.345, .125, .085), .7), 'bk_tan': BR('mh_brick_tan', (.47, .35, .24), .84), 'alum': lambda: C.pbr('mh_ladder', asset='Metal032', tint=(.66, .67, .69), mix=.85, rough=.38, metal=.85, normal=.4),
    'bikeb': PT('mh_bike_blue', (.02, .22, .30), .35), 'bread': PT('mh_bread', (.55, .28, .09), .75), 'bread2': PT('mh_bread_dark', (.34, .15, .05), .75), 'petalp': PT('mh_petal_pink', (.8, .25, .42), .6), 'petalw': PT('mh_petal_white', (.85, .84, .78), .6), 'petalv': PT('mh_petal_violet', (.3, .13, .5), .6)})
Rn = random.Random
F.Lazy.MAKE.setdefault('winglow', lambda: glow('lat_window', (.2, .22, .24), (1, .82, .55), .6))
F.Lazy.MAKE.setdefault('mqwhite', lambda: glow('mh_marquee_light', (1, .93, .78), (1, .90, .70), 2.2))


# ---------------------------------------------------------------- wood houses
def lap(w, m, z0, z1, ops, gable=None, course=.118, x0=None, x1=None):
    """lap boards as one mesh: every board leans out over the one below, stops at the openings, and is cut to the rake where the wall is a gable (gable = (z of the eave, half width there, z of the ridge))"""
    a, b = (-w.L / 2 if x0 is None else x0), (w.L / 2 if x1 is None else x1); n = max(1, round((z1 - z0) / course)); h = (z1 - z0) / n; V, Q = [], []
    hw = lambda z: 1e9 if gable is None or z <= gable[0] else gable[1] * max(0, (gable[2] - z) / (gable[2] - gable[0]))
    for k in range(n):
        lo, hi = z0 + k * h, z0 + (k + 1) * h; cuts = sorted((o[0] - o[1] / 2, o[0] + o[1] / 2) for o in ops if o[2] < hi - .02 and o[3] > lo + .02); s = a; seg = []
        for c0, c1 in cuts: seg.append((s, c0)); s = max(s, c1)
        for p, q in seg + [(s, b)]:
            p0, q0, p1, q1 = max(p, -hw(lo)), min(q, hw(lo)), max(p, -hw(hi)), min(q, hw(hi))
            if q0 - p0 < .03: continue
            if q1 < p1: p1 = q1 = (p0 + q0) / 2
            i = len(V); V += [(p0, -.024, lo), (q0, -.024, lo), (q1, -.006, hi), (p1, -.006, hi), (p0, .0, lo), (q0, .0, lo)]; Q += [(i, i + 1, i + 2, i + 3), (i + 4, i + 5, i + 1, i)]
    me = bpy.data.meshes.new('lap'); me.from_pydata(V, [], Q); me.update(); o = bpy.data.objects.new('lap', me); bpy.context.collection.objects.link(o); me.materials.append(w.M[m]); C.uv_box(o, 1.5); w.put(o)


def slab(M, P, p0, p1, e1, e0, m='shg_a', t=.1):
    """one plane of a shingle roof with its thickness: eave p0->p1, top e0->e1"""
    o = C.loft('rf', [[tuple(p0), tuple(p1)], [tuple(e0), tuple(e1)]], M[m], closed=False, smooth=False, uv=.9)
    if sum(q.normal.z * q.area for q in o.data.polygons) < 0: o.data.flip_normals()
    C.solidify(o, t); P.append(o)


def bar(M, P, a, b, wd, t, m='trimw'):
    """a board from a to b, standing on its edge (rakes, hips, braces)"""
    a, b = Vector(a), Vector(b); d = b - a; o = C.box('bar', (d.length, t, wd), bevel=.006, segs=1, mat=M[m]) if False else None
    q = d.to_track_quat('X', 'Z'); ST.add(m, (d.length, t, wd), (0, 0, 0), .006, Matrix.Translation((a + b) / 2) @ q.to_matrix().to_4x4())


def casing(w, o, m='trimw', head=.14, shut=None):
    """flat boards round a window or door, a drip cap over it, a sill under it"""
    u, wd, z0, z1 = o; [w.b(m, (.115, .05, z1 - z0 + .02), (u + s * (wd / 2 + .05), -.03, (z0 + z1) / 2), .006) for s in (-1, 1)]; w.b(m, (wd + .24, .055, head), (u, -.032, z1 + head / 2), .006); w.b(m, (wd + .3, .1, .035), (u, -.055, z1 + head + .015), .008, 2)
    w.b(m, (wd + .3, .13, .05), (u, -.06, z0 - .025), .01, 2); w.b(m, (wd + .2, .045, .09), (u, -.028, z0 - .095), .006)
    if shut:
        q = min(.44, wd / 2)
        for s in (-1, 1):
            x = u + s * (wd / 2 + .13 + q / 2); w.b(shut, (q, .03, z1 - z0), (x, -.045, (z0 + z1) / 2), .006); n = int((z1 - z0 - .2) / .055)
            [w.b(shut, (q - .11, .012, .046), (x, -.064, z0 + .12 + k * .055), 0, tilt=RX(28)) for k in range(n)]; [w.b(shut, (.055, .022, z1 - z0), (x + e * (q / 2 - .027), -.062, (z0 + z1) / 2), .004) for e in (-1, 1)]


def column(M, P, x, y, z0, z1, r=.115, sq=False):
    """a round porch column, a little fuller below the middle, on a square plinth; or a box post"""
    h = z1 - z0; box(M, 'trimw', (r * 2.9, r * 2.9, .1), (x, y, z0 + .05), .008); box(M, 'trimw', (r * 2.8, r * 2.8, .07), (x, y, z1 - .035), .008)
    if sq: box(M, 'trimw', (r * 1.9, r * 1.9, h - .1), (x, y, z0 + h / 2), .01); [box(M, 'trimw', (r * 2.3, r * 2.3, .05), (x, y, z), .008) for z in (z0 + .16, z1 - .18)]; return
    P.append(turned(M, 'trimw', [(r * 1.32, .1), (r * 1.36, .13), (r * 1.3, .165), (r * 1.08, .18), (r * 1.05, .22), (r * 1.03, h * .3), (r * .98, h * .55), (r * .86, h - .22), (r * .84, h - .2), (r * .98, h - .185), (r * .98, h - .16), (r * .86, h - .15), (r * .9, h - .11), (r * 1.2, h - .07)], (x, y, z0), segs=22))


def balus(M, P, a, b, z, h=.82, m='trimw'):
    """a porch rail between two posts: moulded top, bottom rail, square balusters"""
    a, b = Vector((*a, 0)), Vector((*b, 0)); d = b - a; L = d.length; T = Matrix.Translation((a + b) / 2 + Vector((0, 0, z))) @ RZ(math.degrees(math.atan2(d.y, d.x)))
    ST.add(m, (L, .085, .045), (0, 0, h), .012, T); ST.add(m, (L, .05, .06), (0, 0, h - .05), .004, T); ST.add(m, (L, .05, .055), (0, 0, .11), .006, T); n = max(2, round(L / .115)); [ST.add(m, (.032, .032, h - .19), (-L / 2 + (k + .5) * L / n, 0, .135 + (h - .19) / 2), 0, T) for k in range(n)]


def lattice(M, P, a, b, z0, z1, m='trimw'):
    """crossed laths in a frame under the porch floor"""
    a, b = Vector((*a, 0)), Vector((*b, 0)); d = b - a; L = d.length; h = z1 - z0; T = Matrix.Translation((a + b) / 2 + Vector((0, 0, (z0 + z1) / 2))) @ RZ(math.degrees(math.atan2(d.y, d.x)))
    ST.add('black', (L, .01, h), (0, .06, 0), 0, T); [ST.add(m, (L, .035, .07), (0, -.012, s * (h / 2 - .035)), .004, T) for s in (-1, 1)]; nn = max(1, round(L / 1.6)); [ST.add(m, (.07, .035, h), (-L / 2 + .035 + k * (L - .07) / nn, -.012, 0), .004, T) for k in range(nn + 1)]
    n = int((L + h) / .125)
    for s in (-1, 1):
        for k in range(n):
            x = -L / 2 - h / 2 + (k + .5) * .125; t0, t1 = max(-h / 2, -L / 2 - x), min(h / 2, L / 2 - x)      # a lath runs up at 45 degrees; cut to the frame
            if t1 - t0 > .05: ST.add(m, ((t1 - t0) * 1.414, .008, .036), (s * (x + (t0 + t1) / 2), .008 * s + .004, (t0 + t1) / 2), 0, T @ Matrix.Identity(4), 0, ) if False else ST.add(m, ((t1 - t0) * 1.414, .008, .036), (0, 0, 0), 0, T @ Matrix.Translation((s * (x + (t0 + t1) / 2), .008 * s + .006, (t0 + t1) / 2)) @ RY(-45 * s))


def dormer(M, P, x, yf, z0, wd, h, m, roof, yb, pitch=.62, seed=1):
    """a gabled dormer standing on the roof: its own boards, corner boards, a sash window, a little roof running back into the big one"""
    w = Wall(M, P, wd, ((x, yf, 0), 0), seed); o = (0, wd * .52, z0 + .42, z0 + h - .14); zr = z0 + h + wd / 2 * pitch; lap(w, m, z0, zr, [o], (z0 + h, wd / 2, zr)); casing(w, o); sash(w, o, 'sashw'); [w.b('trimw', (.12, .05, h), (s * (wd / 2 - .055), -.025, z0 + h / 2), .006) for s in (-1, 1)]
    for s in (-1, 1): q = C.loft('ck', [[(x + s * wd / 2, yf, z0 - .3), (x + s * wd / 2, yb, z0 - .3)], [(x + s * wd / 2, yf, z0 + h), (x + s * wd / 2, yb, z0 + h)]], M[m], closed=False, smooth=False, uv=.7); C.solidify(q, .02); P.append(q)
    ov, e = .2, wd / 2 + .2; ze = z0 + h - .2 * pitch
    for s in (-1, 1):
        slab(M, P, (x + s * e, yf - ov, ze + .1), (x + s * e, yb, ze + .1), (x, yb, zr + .1), (x, yf - ov, zr + .1), roof, .07); bar(M, P, (x + s * e, yf - ov + .02, ze - .03), (x, yf - ov + .02, zr - .03), .15, .03)
    box(M, roof, (.16, yb - yf + ov, .05), (x, (yf - ov + yb) / 2, zr + .11), .02)


def lamp(M, P, x, y, z): P.append(turned(M, 'ironk', [(0, 0), (.09, 0), (.1, -.03), (.03, -.05)], (x, y, z), segs=14)); P.append(turned(M, 'porchl', [(.03, -.05), (.085, -.08), (.1, -.15), (.07, -.21), (0, -.23)], (x, y, z), segs=14))


def swing(M, P, x, y, z, zc):
    """a slatted porch swing on its chains"""
    for k in range(5): box(M, 'trimw', (1.25, .07, .022), (x, y - .2 + k * .095, z + .44), .005)
    for k in range(4): box(M, 'trimw', (1.25, .02, .075), (x, y + .24 + k * .022, z + .54 + k * .105), .005)
    for s in (-1, 1): box(M, 'trimw', (.05, .55, .05), (x + s * .62, y, z + .4), .006); box(M, 'trimw', (.05, .5, .035), (x + s * .62, y - .02, z + .68), .006); [iron(M, P, [(x + s * .64, y + q, z + .42), (x + s * .64, y + q * .4, zc)], .008, 'galv') for q in (-.22, .24)]


def rocker(M, P, x, y, z, rz, m='trimw'):
    T = Matrix.Translation((x, y, z)) @ RZ(rz); [ST.add(m, (.5, .055, .02), (0, -.22 + k * .09, .42 + .005 * k), .004, T) for k in range(6)]; [ST.add(m, (.05, .018, .72), (-.2 + k * .1, .3, .8), .004, T @ Matrix.Translation((0, .3, .45)) @ RX(-13) @ Matrix.Translation((0, -.3, -.45))) for k in range(5)]
    for s in (-1, 1):
        [ST.add(m, (.04, .04, .4 if q < 0 else .36), (s * .25, q, .24), .004, T) for q in (-.22, .22)]; ST.add(m, (.07, .5, .022), (s * .27, .0, .64), .006, T); ST.add(m, (.035, .035, .24), (s * .27, -.2, .53), .004, T)
        P.append(at(C.tube('rk', [(s * .25, .5 * math.sin(a), .56 - .52 * math.cos(a)) for a in [(-.95 + i * .19) for i in range(11)]], radius=.02, mat=M[m], res=1, bevel_res=1), (0, 0, 0), T))


def clipped(M, P, x, y, r, h, seed):
    """a clipped box shrub: a dark heart, a skin of small leaves"""
    q = Rn(seed); P.append(turned(M, 'leaf_deep', [(0, 0), (r * .8, .02), (r * .93, h * .4), (r * .8, h * .78), (r * .45, h * .93), (0, h * .96)], (x, y, 0), segs=14))
    # small pointed leaves folded along the rib, one mesh for each of the three greens
    G = {c: ([], []) for c in ('leaf', 'leaf_lite', 'leaf_deep')}
    for k in range(int(1900 * r * h / .35)):
        a, t = q.uniform(0, TAU), q.random(); R = r * (.95 if t < .55 else math.cos((t - .55) / .45 * 1.45)) * (1 + .05 * math.sin(3 * a + seed) + .04 * math.sin(7 * a + 9 * t)) + q.uniform(-.015, .035); Z = h * (t * 1.35 if t < .55 else .74 + .26 * math.sin((t - .55) / .45 * 1.57)) + q.uniform(-.01, .03)
        X = Matrix.Translation((x + R * math.cos(a), y + R * math.sin(a), max(Z, .03))) @ RZ(math.degrees(a) + q.uniform(-60, 60)) @ RY(q.uniform(-65, 25)) @ RX(q.uniform(-45, 45)); l = q.uniform(.036, .058); w = l * .27; V, Q = G[('leaf', 'leaf', 'leaf_lite', 'leaf_deep')[k % 4]]; n = len(V)
        V += [X @ Vector(v) for v in ((0, 0, 0), (l * .45, w, w * .5), (l, 0, 0), (l * .45, -w, w * .5))]; Q += [(n, n + 1, n + 2), (n, n + 2, n + 3)]
    for c, (V, Q) in G.items(): o = C.mesh_obj('box', V, Q, M[c]); C.uv_box(o, 1); P.append(o)


def gutter(M, P, x0, x1, y, z, s=-1, down=(), zf=.1, wy=None):
    o = C.loft('gt', [[(x, y + s * a, z + b) for a, b in ((0, .0), (0, -.09), (.05, -.11), (.1, -.08), (.12, .01), (.11, .01), (.09, -.07), (.05, -.095), (.012, -.08), (.012, 0))] for x in (x0, x1)], M['trimw'], cap_start=True, cap_end=True, closed=True, smooth=False); P.append(o)
    for x in down: P.append(pipe(M, 'trimw', [(x, y + s * .05, z - .1), (x, y + s * .05, z - .2), (x, wy, z - .5), (x, wy, zf + .15), (x, wy + s * .16, zf)], .038))


def basement(M, P, W, D, z, seed):
    """the foundation: brick, small windows in it"""
    for k, (L, org, rot) in enumerate(((W, (0, -D / 2, 0), 0), (W, (0, D / 2, 0), 180), (D - .72, (-W / 2, 0, 0), -90), (D - .72, (W / 2, 0, 0), 90))):
        w = Wall(M, P, L, (org, rot), seed + k); O = [] if k == 0 else [(-L * .27, .8, .24, z - .12), (L * .27, .8, .24, z - .12)]; skin(w, 'found', 0, z, O, .3, -.03)
        for o in O: w.b('trimw', (.8, .05, .05), (o[0], .08, o[2] + .02), .004); w.b('glass', (.8, .01, o[3] - o[2]), (o[0], .1, (o[2] + o[3]) / 2), 0); w.b('trimw', (.04, .05, o[3] - o[2]), (o[0], .08, (o[2] + o[3]) / 2), 0)
        w.b('trimw', (L + .06, .06, .16), (0, -.01, z + .06), .008)


def flues(M, P, x, y, z0, z1, m='bk_red'):
    box(M, m, (.62, .62, z1 - z0), (x, y, (z0 + z1) / 2), .004, uv=1.8); [box(M, m, (.62 + .1 * k, .62 + .1 * k, .075), (x, y, z1 - .2 + k * .075), .004, uv=1.8) for k in (1, 2)]; box(M, 'concr', (.7, .7, .06), (x, y, z1 + .04), .012); [P.append(turned(M, 'bk_orange', [(.09, 0), (.11, 0), (.1, .26), (.08, .26)], (x + s * .15, y, z1 + .05), segs=14)) for s in (-1, 1)]


def double(col, roof, seed, reno=False, sq=False, cols2=None):
    """two homes under one roof: ridge along the street, two dormers, two front doors side by side behind one porch across the whole width"""
    def go():
        M, P = new(); r = Rn(seed); W, D, zf, H = 11.6, 9.4, .82, 6.7; zr = H + D / 2 * .62; f, b = Wall(M, P, W, ((0, -D / 2, 0), 0), seed), Wall(M, P, W, ((0, D / 2, 0), 180), seed + 1); L, R_ = Wall(M, P, D, ((-W / 2, 0, 0), -90), seed + 2), Wall(M, P, D, ((W / 2, 0, 0), 90), seed + 3)
        basement(M, P, W, D, zf, seed); dr = [(s * .95, 1.0, zf + .02, zf + 2.55) for s in (-1, 1)]; lo = [(s * u, 1.02, zf + .62, zf + 2.4) for u in (2.85, 4.45) for s in (-1, 1)]; hi = [(s * u, .98, 4.35, 5.95) for u in (1.5, 4.1) for s in (-1, 1)]
        c2 = cols2 or col
        for s, c in ((-1, col), (1, c2)):
            a, e = (-W / 2, 0) if s < 0 else (0, W / 2); O = dr + lo + hi
            if reno and s > 0:                                           # this half is being re-boarded: bare sheathing above, wrap round the middle, new boards from the bottom up
                lap(f, 'lp_blue', zf + .1, zf + 1.98, O, None, .118, a, e)
                for m_, z0, z1, y in (('wrap', zf + 1.9, 5.2, .012), ('sheath', 5.1, H, .012)):
                    cut = sorted({a, e, *[x for o in O for x in (o[0] - o[1] / 2, o[0] + o[1] / 2) if a <= x <= e]})
                    for x0, x1 in zip(cut, cut[1:]):
                        z = z0
                        for p, q in sorted((o[2], o[3]) for o in O if abs((x0 + x1) / 2 - o[0]) < o[1] / 2) + [(z1, z1)]:
                            if min(p, z1) - z > .02: f.b(m_, (x1 - x0, .02, min(p, z1) - z), ((x0 + x1) / 2, y, (z + min(p, z1)) / 2), 0, uv=1.2)
                            z = max(z, q)
                for k in range(5): f.b('cl_red', (.5, .004, .1), (1.2 + k * 1.05, -.001, 3.75), 0)       # the wrap's printed band
            else: lap(f, c, zf + .1, H, O, None, .118, a, e)
        f.b('trimw', (.16, .05, H - zf), (0, -.03, (H + zf) / 2), .006)
        bo = [(u, .9, z, z + 1.3) for z in (zf + .95, 4.5) for u in (-4.3, -1.8, 1.8, 4.3)]; bd = [(-3.1, .95, zf + .02, zf + 2.2), (3.1, .95, zf + .02, zf + 2.2)]; lap(b, col, zf + .1, H, bo + bd)
        so = [(-2.3, .9, zf + .8, zf + 2.3), (1.7, .9, zf + .8, zf + 2.3), (-2.3, .9, 4.4, 5.85), (1.7, .9, 4.4, 5.85), (0, .7, H + .7, H + 1.75)]
        for q, c in ((L, col), (R_, c2 if not reno else 'lp_old')): lap(q, c, zf + .1, zr, so, (H, D / 2, zr))
        for q, O in ((f, lo + hi), (b, bo), (L, so), (R_, so)):
            for n, o in enumerate(O): sash(q, o, 'sashw', ac=q is not f and n == 2 and seed % 2 == 0); casing(q, o, shut=('d_green' if seed % 2 else 'd_black') if q is f and o in hi and not reno else None)
        for q in (f, b, L, R_): [q.b('trimw', (.13, .05, H - zf), (s * (q.L / 2 - .055), -.03, (H + zf) / 2), .006) for s in (-1, 1)]
        dc = ('d_red', 'd_green', 'd_blue', 'd_wood', 'd_yellow'); [(door(f, o[0], 1.0, zf, zf + 2.53, dc[(seed + k * 2) % 5], 'sashw', trans=True, num=str(1300 + seed * 12 + k * 2), storm=k == seed % 2, light=False), casing(f, (o[0], 1.0, zf + .1, zf + 2.55))) for k, o in enumerate(dr)]
        for o in bd: door(b, o[0], .95, zf, zf + 2.18, 'd_white', 'sashw', trans=False, storm=True); E.steps(M, P, -o[0], -0, zf, 1.1, 4, 'concr') if False else None; box(M, 'concr', (1.3, 1.1, zf), (-o[0], D / 2 + .55, zf / 2), .012); [box(M, 'concr', (1.2, .3, zf - .2 * (k + 1)), (-o[0], D / 2 + 1.1 + .15 + .3 * k, (zf - .2 * (k + 1)) / 2), .01) for k in range(3)]
        ov = .42; ze = H - ov * .62
        for s in (-1, 1):                                                # the big roof, its soffit, fascia, gutter
            slab(M, P, (-W / 2 - .32, s * (D / 2 + ov), ze + .16), (W / 2 + .32, s * (D / 2 + ov), ze + .16), (W / 2 + .32, 0, zr + .16), (-W / 2 - .32, 0, zr + .16), roof, .1)
            box(M, 'trimw', (W + .6, ov, .03), (0, s * (D / 2 + ov / 2), ze - .02), 0); box(M, 'trimw', (W + .62, .03, .17), (0, s * (D / 2 + ov), ze + .02), .006); gutter(M, P, -W / 2 - .3, W / 2 + .3, s * (D / 2 + ov + .015), ze + .09, s, (-W / 2 + .12, W / 2 - .12) if s > 0 else (), .1, s * (D / 2 + .05))
            for e in (-1, 1): bar(M, P, (e * (W / 2 + .3), s * (D / 2 + ov), ze + .0), (e * (W / 2 + .3), 0, zr + .0), .2, .035); bar(M, P, (e * (W / 2 + .15), s * (D / 2 + ov), ze - .06), (e * (W / 2 + .15), 0, zr - .06), .03, .3)
        box(M, roof, (W + .64, .22, .05), (0, 0, zr + .17), .02)
        for s, c in ((-1, col), (1, c2)): dormer(M, P, s * 2.95, -D / 2 + 1.0, H + .55, 1.75, 1.3, c if not (reno and s > 0) else 'lp_old', roof, .6, seed=seed + 7)
        flues(M, P, 0, .9, zr - 1.0, zr + 1.05)
        # the porch
        pd = 2.35; y0, y1 = -D / 2, -D / 2 - pd; zc = zf + 2.72; n = 6
        for k in range(int(pd / .1)): box(M, 'porchf', (W - .1, .094, .035), (0, y0 - (k + .5) * .1, zf - .018), .003, uv=.8)
        box(M, 'trimw', (W - .06, .05, .2), (0, y1 + .02, zf - .13), .006); [box(M, 'trimw', (.05, pd, .2), (s * (W / 2 - .06), (y0 + y1) / 2, zf - .13), .006) for s in (-1, 1)]
        xs = [-W / 2 + .22, -3.4, -1.75, 1.75, 3.4, W / 2 - .22]; [column(M, P, x, y1 + .2, zf, zc, .115, sq) for x in xs]
        box(M, 'trimw', (W - .1, .22, .26), (0, y1 + .2, zc + .13), .01); [box(M, 'trimw', (.2, pd - .2, .26), (s * (W / 2 - .2), (y0 + y1) / 2 + .1, zc + .13), .01) for s in (-1, 1)]; box(M, 'ceil', (W - .3, pd - .2, .03), (0, (y0 + y1) / 2, zc + .2), 0, uv=.8)
        zp = zc + .3; hp = zp + .74; slab(M, P, (-W / 2 - .16, y1 - .14, zp), (W / 2 + .16, y1 - .14, zp), (W / 2 + .16, y0, hp), (-W / 2 - .16, y0, hp), roof, .08); gutter(M, P, -W / 2 - .15, W / 2 + .15, y1 - .15, zp - .01, -1, (-W / 2 + .1, W / 2 - .1), .1, y1 + .06)
        for s in (-1, 1): q = C.loft('pe', [[(s * (W / 2 - .1), y1, zc + .26), (s * (W / 2 - .1), y0, zc + .26)], [(s * (W / 2 - .1), y1, zp - .01), (s * (W / 2 - .1), y0, hp - .06)]], M[col], closed=False, smooth=False, uv=.7); C.solidify(q, .03); P.append(q); bar(M, P, (s * (W / 2 + .14), y1 - .14, zp - .07), (s * (W / 2 + .14), y0, hp - .07), .13, .03)
        st = (-2.58, 2.58)                                               # a stair to each home, between two columns
        for a, c in zip(xs, xs[1:]):
            m_ = (a + c) / 2
            if any(abs(m_ - q) < .3 for q in st): continue
            balus(M, P, (a + .14, y1 + .2), (c - .14, y1 + .2), zf)
        [balus(M, P, (s * (W / 2 - .22), y1 + .32), (s * (W / 2 - .22), y0 - .05), zf) for s in (-1, 1)]; balus(M, P, (0, y1 + .3), (0, y0 - .06), zf)
        column(M, P, 0, y1 + .2, zf, zc, .115, sq)
        for x in st:
            for k in range(4): h = zf * (4 - k) / 5; box(M, 'porchf', (1.36, .33, .045), (x, y1 - .16 - .29 * k, h), .008, uv=.8); box(M, 'trimw', (1.3, .025, zf / 5), (x, y1 - .03 - .29 * k, h + .08 - .0), .003)
            for s in (-1, 1):
                q = C.loft('sg', [[(x + s * .67, y1 + .0, zf - .06), (x + s * .67, y1 - 1.2, .1)], [(x + s * .67, y1 + .0, zf - .36), (x + s * .67, y1 - 1.0, 0)]], M['trimw'], closed=False, smooth=False); C.solidify(q, .04); P.append(q)
                box(M, 'trimw', (.1, .1, 1.0), (x + s * .67, y1 - 1.2, .5), .008); box(M, 'trimw', (.14, .14, .04), (x + s * .67, y1 - 1.2, 1.02), .01); bar(M, P, (x + s * .67, y1 + .12, zf + .84), (x + s * .67, y1 - 1.2, .92), .05, .07); [box(M, 'trimw', (.03, .03, .78), (x + s * .67, y1 - .1 - .15 * k, zf + .39 - .1 * k * .98), 0) for k in range(8)]
        e = [-W / 2 + .1, -3.28, -1.9, 1.9, 3.28, W / 2 - .1]; [lattice(M, P, (a, y1 + .06), (c, y1 + .06), .02, zf - .24) for a, c in ((e[0], e[1]), (e[2], e[3]), (e[4], e[5]))]; [lattice(M, P, (s * (W / 2 - .06), y0 - .05 if s > 0 else y1 + .06), (s * (W / 2 - .06), y1 + .06 if s > 0 else y0 - .05), .02, zf - .24) for s in (1, -1)]
        for s in (-1, 1): lamp(M, P, s * 1.9, y0 - 1.1, zc + .19); f.b('mailb', (.3, .11, .2), (s * 1.66, -.07, zf + 1.35), .014, 2)
        k = seed % 3
        if not reno or True: (swing(M, P, -4.3, y0 - 1.0, zf, zc + .2) if k == 0 else (rocker(M, P, -4.5, y0 - 1.15, zf, 12), rocker(M, P, -3.5, y0 - 1.2, zf, -14)))
        if not reno: rocker(M, P, 4.2, y0 - 1.1, zf, 6, 'd_green'); [pot(M, P, x, y1 + .5, zf, .15, seed + i, cols=('petalp', 'petalw')) for i, x in enumerate((3.05, 1.98))]
        [pot(M, P, x, y1 + .5, zf, .16, seed + i) for i, x in enumerate((-3.05, -1.98))]
        for i, x in enumerate((-5.1, -4.1, -.95, .95, 4.1, 5.1)):
            if not (reno and x > 3): clipped(M, P, x, y1 - .55, .42 + .06 * (i % 2), .72 + .1 * ((i + seed) % 2), seed * 9 + i)
        [flower(M, P, -4.6 + i * .31, y1 - 1.15, 0, .2, seed + i, ('petalp', 'mu_gold', 'petalw')) for i in range(5)]; can(M, P, W / 2 + .55, D / 2 - .7, -90, 'cs_k', 0, seed); can(M, P, W / 2 + .55, D / 2 - 1.5, -90, 'cs_b', 0, seed)
        [q.b('galv', (.24, .15, .38), (-3.4, -.08, zf + .9), .02, 2) for q in (L, R_)]; acunit_g(M, P, -W / 2 - .7, 2.6); acunit_g(M, P, W / 2 + .7, 1.2)
        if reno:
            for x, dx in ((3.1, .15), (5.2, -.1)): ladder(M, P, x, y1 - 1.7 if x < 4 else y1 - 1.7, x + dx, y0 - .32 if False else y1 - .28, 6.6 if False else 4.4)
            ladder(M, P, 2.6, y0 - .95, 2.7, y0 - .08, 3.1, base=hp + .0 - .35); scaffold(M, P, 3.4, y1 - 2.7)
            for k in range(7): box(M, 'lp_blue', (3.6, .2, .02), (3.6 + .02 * k, y1 - 4.3 + .02 * (k % 3), .16 + k * .022), .002); [box(M, 'pine', (.09, .5, .09), (x, y1 - 4.3, .05), .004) for x in (2.3, 4.9)]
            skip_(M, P, 1.4 - 6.2, y1 - 4.2)
        return done(M, P, 'a double house behind its porch', dir=(.55, -1, .32), zoom=1.05)
    return go


def acunit_g(M, P, x, y): box(M, 'concr', (.95, .95, .08), (x, y, .04), .01); box(M, 'galv', (.78, .78, .78), (x, y, .49), .03, 3); [box(M, 'dark', (.79, .79, .012), (x, y, .16 + k * .05), 0) for k in range(13)]; P.append(turned(M, 'dark', [(0, .01), (.3, .01), (.33, .0)], (x, y, .885), segs=22))


def ladder(M, P, x0, y0, x1, y1, z, base=0.0):
    """an aluminium extension ladder leaned from (x0, y0) on the ground up to (x1, y1, z)"""
    a, b = Vector((x0, y0, base)), Vector((x1, y1, z + base)); d = (b - a); u = d.normalized(); s = Vector((1, 0, 0))
    for e in (-1, 1): bar(M, P, a + s * e * .2, b + s * e * .2, .075, .028, 'alum'); bar(M, P, a + d * .4 + s * e * .165 + Vector((0, .04, 0)), b + u * .5 + s * e * .165 + Vector((0, .04, 0)), .07, .026, 'alum'); ST.add('rubber', (.05, .12, .04), (0, 0, 0), .01, Matrix.Translation(a + s * e * .2 + Vector((0, 0, .02))))
    n = int(d.length / .3); [P.append(pipe(M, 'alum', [tuple(a + u * (.25 + k * .3) - s * .2), tuple(a + u * (.25 + k * .3) + s * .2)], .014)) for k in range(n)]


def scaffold(M, P, x, y):
    """a painter's trestle and plank with the tins on it"""
    for s in (-1, 1): [bar(M, P, (x + s * 1.1, y + e * .45, 0), (x + s * 1.1, y + e * .12, 1.25), .06, .04, 'pine') for e in (-1, 1)]; bar(M, P, (x + s * 1.1, y - .3, .5), (x + s * 1.1, y + .3, .5), .06, .03, 'pine'); box(M, 'pine', (.08, .5, .07), (x + s * 1.1, y, 1.27), .004)
    box(M, 'ply', (2.9, .42, .035), (x, y, 1.32), .004, uv=1.); P.append(turned(M, 'white', [(0, 0), (.09, 0), (.09, .2), (0, .2)], (x + .5, y, 1.34), segs=18)); P.append(turned(M, 'lp_blue', [(0, 0), (.09, 0), (.09, .2), (.08, .2), (.08, .18), (0, .18)], (x + .25, y - .05, 1.34), segs=18)); box(M, 'ply', (1.2, .3, .02), (x - .6, y, 1.35), 0)


def skip_(M, P, x, y):
    """the rubbish skip on the drive with the old boards in it"""
    r = Rn(4); W, D, h = 3.4, 1.7, 1.15; o = C.loft('sk', [[(x + a * w, y + b * d, z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for w, d, z in ((W * .36, D / 2, .12), (W / 2, D / 2, h), (W / 2 - .05, D / 2 - .05, h), (W * .36 - .05, D / 2 - .05, .2))], M['aw_g'], cap_start=True, cap_end=True, smooth=False); P.append(o)
    [box(M, 'aw_g', (.07, D + .1, h - .2), (x + q, y, .66), .01) for q in (-.8, 0, .8)]; [box(M, 'aw_g', (W + .1, .08, .09), (x, y + s * D / 2, h), .012) for s in (-1, 1)]
    for k in range(38): ST.add(('lp_old', 'lp_white', 'sheath', 'lp_old')[k % 4], (r.uniform(.7, 2.3), .15, .018), (0, 0, 0), 0, Matrix.Translation((x + r.uniform(-.5, .5), y + r.uniform(-.5, .5), h - .1 + r.uniform(-.2, .28))) @ RZ(r.uniform(-28, 28)) @ RY(r.uniform(-14, 14)) @ RX(r.uniform(-30, 30)))


def foursquare(col, roof, seed, pier='bk_red'):
    """the square house of its time: a hipped roof with wide eaves and one hipped dormer, a deep porch on brick piers with tapered posts"""
    def go():
        M, P = new(); W, D, zf, H = 8.6, 9.2, .9, 6.75; f, b = Wall(M, P, W, ((0, -D / 2, 0), 0), seed), Wall(M, P, W, ((0, D / 2, 0), 180), seed + 1); L, R_ = Wall(M, P, D, ((-W / 2, 0, 0), -90), seed + 2), Wall(M, P, D, ((W / 2, 0, 0), 90), seed + 3); basement(M, P, W, D, zf, seed)
        s_ = 1 if seed % 2 else -1; dr = (s_ * 2.4, 1.05, zf + .02, zf + 2.5); fo = [(-s_ * 1.5, 2.3, zf + .7, zf + 2.4), (-2.3, 1.05, 4.5, 6.05), (2.3, 1.05, 4.5, 6.05), (0, .62, 4.85, 5.95)]; bo = [(-2.4, 1.0, zf + .9, zf + 2.3), (1.9, 1.5, zf + 1.0, zf + 2.3), (-2.4, 1.0, 4.5, 6.0), (2.2, 1.0, 4.5, 6.0)]; so = [(-2.7, .95, zf + .8, zf + 2.3), (2.4, .95, zf + .8, zf + 2.3), (-2.7, .95, 4.5, 6.0), (.2, .6, 3.4, 4.5), (2.4, .95, 4.5, 6.0)]
        for q, O in ((f, fo + [dr]), (b, bo), (L, so), (R_, so)):
            lap(q, col, zf + .1, 4.02, O); q.b('trimw', (q.L + .06, .06, .16), (0, -.02, 4.1), .008); q.b('trimw', (q.L + .1, .1, .035), (0, -.05, 4.19), .008); lap(q, col, 4.2, H, O, None, .15); [q.b('trimw', (.14, .05, H - zf), (s * (q.L / 2 - .06), -.03, (H + zf) / 2), .006) for s in (-1, 1)]
            for o in O:
                if o is dr: continue
                n = 3 if o[1] > 2 else 2 if o[1] > 1.4 else 1; casing(q, o); [sash(q, (o[0] + (k - (n - 1) / 2) * o[1] / n, o[1] / n, o[2], o[3]), 'sashw') for k in range(n)]
        door(f, dr[0], 1.05, zf, zf + 2.48, 'd_wood', 'sashw', trans=True, num=str(1200 + seed * 14), light=False); casing(f, (dr[0], 1.05, zf + .1, zf + 2.5))
        ov = .75; ze, zr = H - .1, H + 2.75; a, c = W / 2 + ov, D / 2 + ov; k0 = c - a; pk = [(0, -max(.3, k0), zr), (0, max(.3, k0), zr)]
        slab(M, P, (-a, -c, ze + .16), (a, -c, ze + .16), pk[0], pk[0], roof); slab(M, P, (a, c, ze + .16), (-a, c, ze + .16), pk[1], pk[1], roof); slab(M, P, (a, -c, ze + .16), (a, c, ze + .16), pk[1], pk[0], roof); slab(M, P, (-a, c, ze + .16), (-a, -c, ze + .16), pk[0], pk[1], roof)
        for x, y, q in ((-a, -c, 0), (a, -c, 0), (a, c, 1), (-a, c, 1)): bar(M, P, (x, y, ze + .2), tuple(Vector(pk[q]) + Vector((0, 0, .04))), .05, .2, roof)
        box(M, 'trimw', (2 * a, 2 * c, .03), (0, 0, ze + .0), 0); [box(M, 'trimw', (2 * a, .035, .18), (0, s * c, ze + .06), .006) or gutter(M, P, -a, a, s * (c + .015), ze + .13, s, (-W / 2 + .1,), .1, s * (D / 2 + .05)) for s in (-1, 1)]; [box(M, 'trimw', (.035, 2 * c, .18), (s * a, 0, ze + .06), .006) for s in (-1, 1)]
        n = 15; [box(M, 'trimw', (.07, ov - .06, .12), (-W / 2 + .2 + k * (W - .4) / n, s * (D / 2 + ov / 2), ze - .07), .006) for k in range(n + 1) for s in (-1, 1)]; [box(M, 'trimw', (ov - .06, .07, .12), (s * (W / 2 + ov / 2), -D / 2 + .2 + k * (D - .4) / n, ze - .07), .006) for k in range(n + 1) for s in (-1, 1)]
        # the hipped dormer
        yd, zd, dw, dh = -D / 2 + .9, H + .55, 2.6, 1.05; w = Wall(M, P, dw, ((0, yd, 0), 0), seed + 9); O = [(-.6, .85, zd + .22, zd + .95), (.6, .85, zd + .22, zd + .95)]; lap(w, col, zd - .1, zd + dh, O); [(casing(w, o, head=.08), w.b('clear', (o[1], .01, o[3] - o[2]), (o[0], .06, (o[2] + o[3]) / 2), 0), w.b('winglow', (o[1], .01, o[3] - o[2]), (o[0], .3, (o[2] + o[3]) / 2), 0), [w.b('sashw', (.035, .04, o[3] - o[2]), (o[0] + e * o[1] / 2 * .96, .04, (o[2] + o[3]) / 2), 0) for e in (-1, 0, 1)]) for o in O]
        for s in (-1, 1): q = C.loft('ck', [[(s * dw / 2, yd, zd - .4), (s * dw / 2, yd + 2.2, zd - .4)], [(s * dw / 2, yd, zd + dh), (s * dw / 2, yd + 2.2, zd + dh)]], M[col], closed=False, smooth=False, uv=.7); C.solidify(q, .02); P.append(q)
        e, zz, pt, pb = dw / 2 + .32, zd + dh, (0, yd + 1.2, zd + dh + .85), (0, yd + 3.0, zd + dh + .85); slab(M, P, (-e, yd - .32, zz + .05), (e, yd - .32, zz + .05), pt, pt, roof, .07); [slab(M, P, (s * e, yd - .32, zz + .05), (s * e, yd + 2.6, zz + .05), pb, pt, roof, .07) for s in (-1, 1)]; box(M, 'trimw', (2 * e, 2.4, .04), (0, yd + .9, zz - .03), .004)
        flues(M, P, -s_ * (W / 2 - 1.3), 1.2, H + .6, zr + .75)
        # the porch: piers, tapered posts, solid boarded rail
        pd = 2.7; y0, y1 = -D / 2, -D / 2 - pd; zc = zf + 2.7
        for k in range(int(pd / .1)): box(M, 'porchf', (W - .1, .094, .035), (0, y0 - (k + .5) * .1, zf - .018), .003, uv=.8)
        box(M, 'found', (W - .1, .3, zf - .06), (0, y1 + .17, (zf - .06) / 2), 0, uv=1.8); [box(M, 'found', (.3, pd - .3, zf - .06), (s * (W / 2 - .2), (y0 + y1) / 2 + .1, (zf - .06) / 2), 0, uv=1.8) for s in (-1, 1)]; box(M, 'trimw', (W, .06, .12), (0, y1 + .01, zf - .09), .006)
        sx = s_ * 2.4; ps = [-W / 2 + .32, W / 2 - .32, sx - s_ * 1.02]
        for x in ps:
            box(M, pier, (.56, .56, 1.0 + zf), (x, y1 + .32, (1.0 + zf) / 2), .004, uv=1.8); box(M, 'limew', (.68, .68, .08), (x, y1 + .32, zf + 1.04), .014); P.append(at(C.loft('tp', [[(a * q, b * q, z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for q, z in ((.19, 0), (.13, zc - zf - 1.2))], M['trimw'], cap_start=True, cap_end=True, smooth=False), (x, y1 + .32, zf + 1.08))); [box(M, 'trimw', (.3 + .1 * k, .3 + .1 * k, .05), (x, y1 + .32, zc - .1 + k * .05), .006) for k in (0, 1)]
        box(M, 'trimw', (W - .1, .26, .28), (0, y1 + .32, zc + .14), .01); [box(M, 'trimw', (.24, pd - .4, .28), (s * (W / 2 - .3), (y0 + y1) / 2 + .2, zc + .14), .01) for s in (-1, 1)]; box(M, 'ceil', (W - .4, pd - .3, .03), (0, (y0 + y1) / 2, zc + .22), 0, uv=.8)
        zp, hp, e = zc + .3, zc + 1.12, .45; slab(M, P, (-W / 2 - e, y1 - .4, zp), (W / 2 + e, y1 - .4, zp), (W / 2 - 1.3, y0, hp), (-W / 2 + 1.3, y0, hp), roof, .08); [slab(M, P, (s * (W / 2 + e), y1 - .4, zp), (s * (W / 2 + e), y0, zp), (s * (W / 2 - 1.3), y0, hp), (s * (W / 2 - 1.3), y0, hp), roof, .08) for s in (-1, 1)]
        box(M, 'trimw', (W + 2 * e, pd + .4, .03), (0, (y0 + y1) / 2 - .2, zp - .1), 0); gutter(M, P, -W / 2 - e, W / 2 + e, y1 - .41, zp + .0, -1)
        for a_, c_ in sorted([(min(ps[2], p), max(ps[2], p)) for p in ps[:2]]):
            if a_ < sx < c_: continue
            box(M, 'trimw', (c_ - a_ - .56, .1, .05), ((a_ + c_) / 2, y1 + .32, zf + .86), .01); w = Wall(M, P, c_ - a_ - .56, (((a_ + c_) / 2, y1 + .27, 0), 0), 3); lap(w, col, zf + .04, zf + .84, []); w = Wall(M, P, c_ - a_ - .56, (((a_ + c_) / 2, y1 + .37, 0), 180), 3); lap(w, col, zf + .04, zf + .84, [])
        [balus(M, P, (s * (W / 2 - .32), y1 + .6), (s * (W / 2 - .32), y0 - .05), zf) for s in (-1, 1)]
        for k in range(5): h = zf * (5 - k) / 6; box(M, 'concr', (1.42, .32 + .0, h), (sx, y1 - .15 - .3 * k, h / 2), .012)
        for s in (-1, 1): box(M, pier, (.3, 1.3, .62), (sx + s * .88, y1 - .62, .31), .004, uv=1.8); box(M, 'limew', (.38, 1.4, .07), (sx + s * .88, y1 - .62, .65), .012); pot(M, P, sx + s * .88, y1 - 1.05, .69, .15, seed + s + 3, cols=('petalv', 'petalw'))
        lamp(M, P, sx, y0 - 1.2, zc + .21); f.b('mailb', (.3, .11, .2), (sx - s_ * .85, -.07, zf + 1.35), .014, 2); swing(M, P, -s_ * 1.9, y0 - 1.0, zf, zc + .2) if seed % 2 else (rocker(M, P, -s_ * 1.4, y0 - 1.1, zf, 8), rocker(M, P, -s_ * 2.6, y0 - 1.1, zf, -10))
        [clipped(M, P, -s_ * (.1 + i * .98), y1 - .55, .45, .75 + .12 * (i % 2), seed * 7 + i) for i in range(5) if abs(-s_ * (.1 + i * .98)) < W / 2]; [flower(M, P, -s_ * (.2 + i * .33), y1 - 1.2, 0, .2, seed + i, ('petalp', 'petalv', 'petalw')) for i in range(11)]
        can(M, P, W / 2 + .55, D / 2 - .7, -90, 'cs_k', 0, seed); can(M, P, W / 2 + .55, D / 2 - 1.5, -90, 'cs_b', 0, seed); acunit_g(M, P, -W / 2 - .7, 2.4); L.b('galv', (.24, .15, .38), (-3.6, -.08, zf + .9), .02, 2)
        door(b, .4, .95, zf, zf + 2.15, 'd_white', 'sashw', trans=False, storm=True); box(M, 'concr', (1.3, 1.1, zf), (-.4, D / 2 + .55, zf / 2), .012); [box(M, 'concr', (1.2, .3, zf - .22 * (k + 1)), (-.4, D / 2 + 1.25 + .3 * k, (zf - .22 * (k + 1)) / 2), .01) for k in range(3)]
        return done(M, P, 'a square old house with a deep porch', dir=(.55, -1, .32), zoom=1.05)
    return go


def cottage(col, roof, seed):
    """a storey and a half: the big roof comes down in one sweep over the porch, a wide dormer in the middle of it"""
    def go():
        M, P = new(); W, D, zf, H = 9.8, 8.4, .75, 3.75; pd = 2.5; pit = .7; y0, y1 = -D / 2, -D / 2 - pd; ry = -.6; zr = H + (D / 2 - ry) * pit; f, b = Wall(M, P, W, ((0, y0, 0), 0), seed), Wall(M, P, W, ((0, D / 2, 0), 180), seed + 1); basement(M, P, W, D, zf, seed)
        dr = (0, 1.05, zf + .02, zf + 2.4); fo = [(-3.0, 2.0, zf + .65, zf + 2.25), (3.0, 2.0, zf + .65, zf + 2.25)]; bo = [(-3.2, 1.0, zf + .9, zf + 2.2), (-.6, 1.0, zf + .9, zf + 2.2), (3.2, 1.3, zf + .9, zf + 2.2)]; lap(f, col, zf + .1, H + .5, fo + [dr]); lap(b, col, zf + .1, H, bo)
        for s in (-1, 1):                                                # the gable ends, their ridge set forward of the middle
            w = Wall(M, P, D, ((s * W / 2, 0, 0), 90 * s), seed + 3 + s); k = -s * ry * -1; so = [(-2.4, .95, zf + .8, zf + 2.2), (1.9, .95, zf + .8, zf + 2.2)]; up = [(s * ry - .6, .85, H + .7, H + 1.95), (s * ry + .6, .85, H + .7, H + 1.95)]
            lap(w, col, zf + .1, H, so); V = []; g = C.loft('gb', [[(s * (-D / 2) if False else -D / 2, 0, H), (D / 2, 0, H)], [(-D / 2, 0, H), (D / 2, 0, H)]], M[col], closed=False) if False else None
            n = round((zr - H) / .15); hh = (zr - H) / n                 # shingled gable: courses cut to both slopes
            for q in range(n):
                z = H + q * hh; lf, rt = [(ry - (zr - z_) / pit, ry + (zr - z_) / pit) for z_ in (z, z + hh)]; ya, yb = max(lf[0], -D / 2), min(lf[1], D / 2); ya2, yb2 = max(rt[0], -D / 2), min(rt[1], D / 2)
                segs = [(ya, yb, ya2, yb2)]
                if up[0][2] - .02 < z + hh / 2 < up[0][3]: segs = [(ya, ry - 1.02, ya2, ry - 1.02), (ry + 1.02, yb, ry + 1.02, yb2)]
                for a, c, a2, c2 in segs:
                    if c - a > .05: x = s * (W / 2 + .024); x2 = s * (W / 2 + .006); P.append(C.loft('sh', [[(x, a, z), (x, c, z)], [(x2, a2, z + hh), (x2, max(a2, c2), z + hh)]] if s > 0 else [[(x, c, z), (x, a, z)], [(x2, max(a2, c2), z + hh), (x2, a2, z + hh)]], M[col], closed=False, smooth=False, uv=.7))
            [(sash(w, o, 'sashw'), casing(w, o)) for o in so + up]; w.b('trimw', (D, .06, .14), (0, -.02, H), .006); [w.b('trimw', (.13, .05, H - zf), (e * (D / 2 - .055), -.03, (H + zf) / 2), .006) for e in (-1, 1)]
        for q, O in ((f, fo), (b, bo)): [(casing(q, o), [sash(q, (o[0] + (k - .5) * o[1] / 2, o[1] / 2, o[2], o[3]), 'sashw') for k in range(2)] if o[1] > 1.2 else sash(q, o, 'sashw')) for o in O]
        door(f, 0, 1.05, zf, zf + 2.38, ('d_red', 'd_green', 'd_yellow')[seed % 3], 'sashw', trans=False, light=False); casing(f, (0, 1.05, zf + .1, zf + 2.4)); f.put(letters(str(1100 + seed * 16), .14, M['ink'], (-.95, -.05, zf + 1.75), depth=.008, bevel=0))
        oh = .4; ye0, ye1 = y1 - oh, D / 2 + oh; z0, z1 = zr - (ry - ye0) * pit, zr - (ye1 - ry) * pit; e = W / 2 + .42
        slab(M, P, (-e, ye0, z0 + .16), (e, ye0, z0 + .16), (e, ry, zr + .16), (-e, ry, zr + .16), roof); slab(M, P, (e, ye1, z1 + .16), (-e, ye1, z1 + .16), (-e, ry, zr + .16), (e, ry, zr + .16), roof); box(M, roof, (2 * e, .22, .05), (0, ry, zr + .17), .02)
        for s in (-1, 1):
            for ya, za in ((ye0, z0), (ye1, z1)): bar(M, P, (s * (e - .02), ya, za), (s * (e - .02), ry, zr), .22, .04); bar(M, P, (s * (e - .2), ya, za - .04), (s * (e - .2), ry, zr - .04), .03, .38)
            for yy in (-3.0, ry, 2.4): zz = zr - abs(yy - ry) * pit - .3; bar(M, P, (s * W / 2, yy, zz), (s * (e - .04), yy, zz), .1, .1); bar(M, P, (s * W / 2, yy, zz - .5), (s * (e - .1), yy, zz - .04), .08, .08)     # knee braces
        gutter(M, P, -e, e, ye0 - .01, z0 + .1, -1); gutter(M, P, -e, e, ye1 + .01, z1 + .1, 1, (-W / 2 + .1, W / 2 - .1), .1, D / 2 + .05)
        # the wide dormer
        dw, yd = 4.0, y0 - .1; zd = zr - (ry - yd) * pit; w = Wall(M, P, dw, ((0, yd, 0), 0), seed + 9); O = [(k * 1.15, 1.0, zd + .55, zd + 1.55) for k in (-1, 0, 1)]; lap(w, col, zd - .1, zd + 1.85, O); [(sash(w, o, 'sashw'), casing(w, o, head=.1)) for o in O]
        zt = zd + 1.85; yb = ry - .15; [P.append(C.loft('ck', [[(s * dw / 2, yd, zd - .2), (s * dw / 2, yb, zr - .1)], [(s * dw / 2, yd, zt), (s * dw / 2, yb, zr + .0)]][::1 if s < 0 else -1], M[col], closed=False, smooth=False, uv=.7)) for s in (-1, 1)]
        slab(M, P, (-dw / 2 - .3, yd - .4, zt + .02), (dw / 2 + .3, yd - .4, zt + .02), (dw / 2 + .3, yb + .2, zr + .2 + max(0, zt - zr)), (-dw / 2 - .3, yb + .2, zr + .2 + max(0, zt - zr)), roof, .08); box(M, 'trimw', (dw + .6, .035, .15), (0, yd - .4, zt - .05), .006); [w.b('trimw', (.13, .05, 1.85), (s * (dw / 2 - .055), -.03, zd + .92), .006) for s in (-1, 1)]
        zc = z0 - .02 + .1; xs = (-W / 2 + .3, -1.35, 1.35, W / 2 - .3)
        for k in range(int(pd / .1)): box(M, 'porchf', (W - .1, .094, .035), (0, y0 - (k + .5) * .1, zf - .018), .003, uv=.8)
        box(M, 'trimw', (W - .06, .05, .2), (0, y1 + .02, zf - .13), .006); [box(M, 'trimw', (.05, pd, .2), (s * (W / 2 - .06), (y0 + y1) / 2, zf - .13), .006) for s in (-1, 1)]; zb = z0 + oh * pit - .1
        for x in xs: box(M, 'found', (.5, .5, 1.0 + zf), (x, y1 + .3, (1.0 + zf) / 2), .004, uv=1.8); box(M, 'limew', (.6, .6, .07), (x, y1 + .3, zf + 1.03), .012); [box(M, 'trimw', (.13, .13, zb - zf - 1.25), (x + d, y1 + .3, (zb + zf + 1.0 - .18) / 2 + .02), .006) for d in (-.1, .1)]; box(M, 'trimw', (.42, .3, .07), (x, y1 + .3, zb - .21), .006)
        box(M, 'trimw', (W, .2, .22), (0, y1 + .3, zb - .09), .008); box(M, 'ceil', (W - .2, pd, .03), (0, (y0 + y1) / 2 + .1, zb + .03), 0, uv=.8)
        [balus(M, P, (a + .26, y1 + .3), (c - .26, y1 + .3), zf, .78) for a, c in ((xs[0], xs[1]), (xs[2], xs[3]))]; [balus(M, P, (s * (W / 2 - .3), y1 + .56), (s * (W / 2 - .3), y0 - .05), zf, .78) for s in (-1, 1)]; [lattice(M, P, (a, y1 + .06), (c, y1 + .06), .02, zf - .24) for a, c in ((-W / 2 + .1, -1.0), (1.0, W / 2 - .1))]
        [lattice(M, P, (s * (W / 2 - .06), y0 - .05 if s > 0 else y1 + .06), (s * (W / 2 - .06), y1 + .06 if s > 0 else y0 - .05), .02, zf - .24) for s in (1, -1)]
        for k in range(4): h = zf * (4 - k) / 5; box(M, 'bk_red', (1.9, .34, h - .05), (0, y1 - .16 - .31 * k, (h - .05) / 2), .004, uv=1.8); box(M, 'limew', (2.0, .36, .055), (0, y1 - .17 - .31 * k, h - .02), .01)
        lamp(M, P, 0, y0 - 1.1, zb + .02); rocker(M, P, -3.4, y0 - 1.1, zf, 10, 'd_red'); rocker(M, P, -2.2, y0 - 1.15, zf, -12, 'd_red'); swing(M, P, 3.0, y0 - 1.0, zf, zb); flues(M, P, W / 2 - 1.6, ry + 1.4, zr - 1.4, zr + .8)
        [clipped(M, P, s * (1.6 + i * .95), y1 - .5, .42, .62 + .1 * (i % 2), seed * 5 + i + (s > 0) * 9) for i in range(4) for s in (-1, 1)]; [flower(M, P, s * (1.5 + i * .34), y1 - 1.1, 0, .2, seed + i, ('petalp', 'mu_gold', 'petalw')) for i in range(9) for s in (-1, 1)]
        [pot(M, P, s * 1.35, y1 - .85, 0, .2, seed + s + 4, cols=('petalv', 'petalw')) for s in (-1, 1)]; can(M, P, W / 2 + .75, D / 2 - .7, -90, 'cs_k', 0, seed); can(M, P, W / 2 + .75, D / 2 - 1.5, -90, 'cs_b', 0, seed); acunit_g(M, P, -W / 2 - .8, 2.2)
        door(b, 1.3, .95, zf, zf + 2.15, 'd_white', 'sashw', trans=False, storm=True); box(M, 'concr', (1.3, 1.1, zf), (-1.3, D / 2 + .55, zf / 2), .012); [box(M, 'concr', (1.2, .3, zf - .2 * (k + 1)), (-1.3, D / 2 + 1.25 + .3 * k, (zf - .2 * (k + 1)) / 2), .01) for k in range(3)]
        return done(M, P, 'a storey-and-a-half cottage', dir=(.55, -1, .32), zoom=1.05)
    return go


# ---------------------------------------------------------------- the shops
def cloth(w, u, wd, z, out=1.15, drop=.75, m='cl_green', m2=None, text=None, tc='cl_cream', val=.24, sides=True):
    """a cloth awning on its frame: the sheet sags a little between the ribs, a cut valance with the shop's name"""
    n = max(4, round(wd / .34)); rows = 5
    for k in range(n):
        x0, x1 = u - wd / 2 + k * wd / n, u - wd / 2 + (k + 1) * wd / n; mm = m if not m2 or k % 2 == 0 else m2; R = []
        for i in range(rows + 1):
            t = i / rows; R.append([(x0 + (x1 - x0) * q / 4, -.03 - out * t, z - drop * t - .018 * math.sin(math.pi * t) - .008 * math.sin(math.pi * q / 4)) for q in range(5)])
        w.put(C.loft('aw', R, w.M[mm], closed=False, smooth=True, uv=.5)); o = C.loft('av', [[(x0 + (x1 - x0) * q / 6, -out - .035, z - drop) for q in range(7)], [(x0 + (x1 - x0) * q / 6, -out - .045, z - drop - val + .05 * abs(math.cos(math.pi * q / 6)) ** 2) for q in range(7)]], w.M[mm], closed=False, smooth=False, uv=.5); w.put(o)
    for s in (-1, 1):
        X = u + s * wd / 2
        if sides: w.put(C.loft('as', [[(X, -.03, z), (X, -.03, z - drop - .1)], [(X, -.03 - out, z - drop), (X, -.03 - out, z - drop - .1)]], w.M[m], closed=False, smooth=False, uv=.5))
        w.put(pipe(w.M, 'ironk', [(X - s * .02, -.02, z - drop - .02), (X - s * .02, -out - .02, z - drop - .02)], .014)); w.put(pipe(w.M, 'ironk', [(X - s * .02, -.02, z - .03), (X - s * .02, -out - .02, z - drop - .03)], .014))
    w.put(pipe(w.M, 'ironk', [(u - wd / 2, -out - .02, z - drop - .02), (u + wd / 2, -out - .02, z - drop - .02)], .014))
    if text: w.put(letters(text, val * .62, w.M[tc], (u, -out - .052, z - drop - val * .5), depth=.003, bevel=0))


def window_box(w, u, wd, z, seed):
    w.b('trimw', (wd + .1, .26, .22), (u, -.16, z - .13), .012, 2); r = Rn(seed)
    for k in range(int(wd * 24)):
        x, y, h = u + r.uniform(-wd / 2, wd / 2), -.16 + r.uniform(-.13, .12), r.uniform(.02, .2); w.b(('leaf', 'leaf_lite', 'leaf', 'petalp', 'petalw')[k % 5], (.07, .05, .004) if k % 5 < 3 else (.045, .045, .025), (x, y, z + h), .0, tilt=RX(r.uniform(-60, 60)) @ RY(r.uniform(-60, 60)) @ RZ(r.uniform(0, 180)))
    for k in range(int(wd * 7)): x = u - wd / 2 + (k + .5) / int(wd * 7) * wd; [w.b('leaf_lite', (.05, .004, .05), (x + r.uniform(-.03, .03), -.305, z - .05 - j * .055), 0, tilt=RY(r.uniform(-40, 40)) @ RX(12)) for j in range(r.randrange(2, 6))]


def pair(w, u, z0, z1, bx=False, seed=1):
    """two tall windows under one white stone head, as the corner store has them"""
    for s in (-1, 1): sash(w, (u + s * .58, .92, z0, z1), 'sashw')
    w.b('limew', (2.5, .16, .3), (u, -.03, z1 + .15), .014, 2); w.b('limew', (2.62, .22, .07), (u, -.06, z1 + .33), .014, 2); w.b('limew', (2.44, .26, .12), (u, -.05, z0 - .06), .016, 2)
    if bx: window_box(w, u, 2.1, z0 + .02, seed)


def crown(w, z, L=None, m='trimw', k0=.62):
    """the deep white cornice: a panelled frieze, brackets in pairs, a wide moulded shelf"""
    L = L or w.L; w.b(m, (L + .04, .1, .62), (0, -.04, z + .1), .008); w.b(m, (L + .1, .18, .07), (0, -.07, z - .22), .014, 2); w.b(m, (L + 2 * k0, k0 + .1, .11), (0, -k0 / 2 + .02, z + .5), .016, 2); w.b(m, (L + 2 * k0 + .16, k0 + .2, .06), (0, -k0 / 2 - .02, z + .585), .018, 2); w.b('silver', (L + 2 * k0 + .1, k0 + .1, .012), (0, -k0 / 2, z + .622), 0)
    n = max(2, round(L / 1.35))
    for i in range(n + 1):
        x = -L / 2 + .16 + i * (L - .32) / n
        for e in ((-.09, .09) if 0 < i < n else (0,)): [w.b(m, (.1, d, h), (x + e, y, zz), .024, 2) for y, zz, d, h in ((-.28, z + .38, .46, .13), (-.19, z + .24, .28, .17), (-.12, z + .03, .13, .3))]
        if i < n: w.b(m, ((L - .32) / n - .42, .022, .27), (x + (L - .32) / n / 2, -.1, z + .1), .012, 2)
    q = round(L / .16); [w.b(m, (.08, .08, .08), (-L / 2 + (i + .5) * L / q, -.12, z + .4), .003) for i in range(q)]


def fascia(w, u, z, wd, h, text, m='trimw', c='ink', size=None, sub=None, out=.14):
    w.b(m, (wd, out, h), (u, -out / 2 + .02, z), .01, 2); w.b(m, (wd + .1, out + .14, .07), (u, -out / 2 - .03, z + h / 2 + .03), .014, 2); w.b(m, (wd + .04, out + .06, .06), (u, -out / 2, z - h / 2 - .02), .012, 2)
    w.put(letters(text, size or h * .5, w.M[c], (u, -out + .005, z + (.07 if sub else 0)), depth=.018, bevel=.003)); sub and w.put(letters(sub, h * .2, w.M[c], (u, -out + .01, z - h * .3), depth=.006, bevel=0))


def goose(w, u, wd, z, n):
    for k in range(n):
        x = u - wd / 2 + (k + .5) * wd / n; w.put(pipe(w.M, 'ironk', [(x, 0, z), (x, -.25, z + .24), (x, -.56, z + .2), (x, -.64, z + .06)], .014, True)); w.put(turned(w.M, 'ironk', [(.02, .13), (.05, .11), (.16, 0), (.15, 0), (.04, .1)], (x, -.64, z - .05), segs=18)); w.put(turned(w.M, 'porchl', [(0, .03), (.06, .04), (0, .07)], (x, -.64, z - .07), segs=12))


def cafe_set(M, P, x, y, rz=0, m='cl_green'):
    """a small round table and two bent-iron chairs"""
    P.append(turned(M, 'limew', [(0, .715), (.33, .715), (.345, .73), (.33, .745), (0, .745)], (x, y, 0), segs=26)); P.append(turned(M, 'ironk', [(0, 0), (.24, 0), (.23, .02), (.035, .05), (.028, .7), (.12, .715), (0, .715)], (x, y, 0), segs=16))
    for s in (-1, 1):
        T = Matrix.Translation((x, y, 0)) @ RZ(rz + (0 if s < 0 else 180)) @ Matrix.Translation((0, -.62, 0)); P.append(at(turned(M, 'd_wood', [(0, .44), (.19, .44), (.2, .455), (.19, .47), (0, .47)], segs=20), (0, 0, 0), T))
        for a, b in ((-.15, .13), (.15, .13), (-.15, -.14), (.15, -.14)): P.append(at(C.tube('lg', [(a, b, .44), (a * 1.3, b * 1.4, 0)], radius=.011, mat=M['ironk'], res=1, bevel_res=1), (0, 0, 0), T))
        P.append(at(C.tube('bk', [(-.17, -.13, .45), (-.18, -.2, .75), (-.1, -.23, .9), (.1, -.23, .9), (.18, -.2, .75), (.17, -.13, .45)], radius=.011, mat=M['ironk'], res=3, bevel_res=1), (0, 0, 0), T)); P.append(at(C.tube('bk2', [(-.09, -.15, .46), (-.1, -.21, .72), (0, -.23, .82), (.1, -.21, .72), (.09, -.15, .46)], radius=.008, mat=M['ironk'], res=3, bevel_res=1), (0, 0, 0), T))
    P.append(turned(M, 'white', [(0, 0), (.03, 0), (.042, .07), (.036, .07), (0, .015)], (x + .1, y + .08, .745), segs=14)); P.append(turned(M, 'white', [(0, 0), (.07, .004), (.075, .012), (0, .006)], (x + .1, y + .08, .744), segs=16))


def aboard(M, P, x, y, rz, lines, m='chalk'):
    """a chalkboard that folds out on the pavement"""
    for s in (-1, 1):
        T = Matrix.Translation((x, y, 0)) @ RZ(rz + (0 if s < 0 else 180)) @ Matrix.Translation((0, -.2, 0)) @ RX(-13); ST.add('d_wood', (.62, .03, 1.0), (0, 0, .52), .006, T); ST.add(m, (.52, .012, .84), (0, -.018, .56), .002, T)
        for i, (t, q) in enumerate(lines): P.append(at(letters(t, q, M['cl_cream' if i else 'mu_gold'], (0, -.026, .86 - i * .16), depth=.002, bevel=0), (0, 0, 0), T))


def hardware():
    """the corner store: three storeys of red brick, white stone bands, a deep white cornice round both streets, big show windows below. Corner = its right front (+X, -Y)"""
    M, P = new(); W, D, H = 12.6, 15.0, 11.6; f, b = Wall(M, P, W, ((0, -D / 2, 0), 0), 1), Wall(M, P, W, ((0, D / 2, 0), 180), 2); L, R_ = Wall(M, P, D - .72, ((-W / 2, 0, 0), -90), 3), Wall(M, P, D - .72, ((W / 2, 0, 0), 90), 4)
    pf = [-3.9, 0, 3.9]; pr = [-5.2, -1.75, 1.75, 5.2]; ops = lambda xs: [(u + s * .58, .92, z, z + 2.1) for u in xs for z in (5.15, 8.55) for s in (-1, 1)]
    fo = [(-3.2, 5.4, 0, 3.45), (.55, 1.7, 0, 3.45), (3.85, 4.5, 0, 3.45)]; ro = [(-4.1, 5.0, 0, 3.45)]
    skin(f, 'bk_main', 0, H, fo + ops(pf), .36); skin(R_, 'bk_main', 0, H, ro + ops(pr) + [(3.4, 1.1, .1, 2.5)], .36); skin(L, 'bk_back', 0, H, [], .34); bo = [(-3.6, 1.05, .15, 2.35), *[(u, 1.0, z, z + 1.8) for u in (-3.4, 0, 3.4) for z in (5.3, 8.7)]]; skin(b, 'bk_back', 0, H, bo, .34)
    shopwall(f, -5.9, -.5, .62, 3.4, 'd_green', 3, base='d_green'); shopwall(f, 1.6, 6.1, .62, 3.4, 'd_green', 3, base='d_green'); shopdoor(f, .55, 1.6, 3.35, 'd_green', .9); shopwall(R_, -6.6, -1.6, .62, 3.4, 'd_green', 3, base='d_green')
    for w, xs in ((f, pf), (R_, pr)):
        w.b('limew', (w.L + .06, .2, .3), (0, -.03, 4.55), .014, 2); w.b('limew', (w.L + .12, .3, .08), (0, -.07, 4.74), .016, 2); w.b('limew', (w.L + .04, .1, .2), (0, -.02, 7.98), .01, 2)
        for z in (5.15, 8.55): [pair(w, u, z, z + 2.1, z < 6, int(u * 3 + z)) for u in xs]
        for s in (-1, 1): [w.b('limew', (.42 if k % 2 else .62, .07, .3), (s * (w.L / 2 - (.2 if k % 2 else .3)), -.02, 4.95 + k * .31), .008) for k in range(21)]     # quoins
    f.b('trimw', (W, .16, .72), (0, -.05, 3.92), .01, 2); R_.b('trimw', (R_.L, .16, .72), (0, -.05, 3.92), .01, 2); f.put(letters('ALDER HARDWARE', .46, M['d_green'], (0, -.135, 3.92), depth=.03, bevel=.004)); R_.put(letters('PAINT  ·  TOOLS  ·  KEYS CUT  ·  SEED', .27, M['d_green'], (-1.2, -.135, 3.92), depth=.02, bevel=.003)); goose(f, 0, W - 1, 4.38, 5); goose(R_, -3, 8, 4.38, 3)
    for w in (f, R_, b, L): (crown(w, H - .1) if w in (f, R_) else w.b('limew', (w.L + .08, .42, .09), (0, .14, H + .03), .012, 2))
    box(M, 'silver', (W - .5, D - .5, .06), (0, 0, H - .5), 0); acunit(M, P, 1.5, 2, H - .5); acunit(M, P, -2.5, 3.5, H - .5); [P.append(turned(M, 'galv', [(0, .9), (.26, .84), (.26, .7), (.16, .66), (.16, 0), (0, 0)], (x, 5, H - .5), segs=16)) for x in (-4, 3.8)]
    box(M, 'bk_back', (2.6, 2.2, 2.3), (-4.4, 5.2, H + .6), .004, uv=1.8); box(M, 'silver', (2.8, 2.4, .08), (-4.4, 5.2, H + 1.8), .01)
    # what the windows show
    shelves(f, -5.7, -.8, 1.9, .7, 2, 5, ('sg_r', 'sg_y', 'mu_teal', 'galv', 'fr_o', 'milk')); shelves(f, 1.8, 6.0, 1.9, .7, 3, 5, ('d_wood', 'galv', 'sg_r', 'white', 'aw_g')); shelves(R_, -6.4, -1.8, 1.9, .7, 4, 5, ('white', 'mu_teal', 'mu_gold', 'fr_r', 'milk', 'mu_plum'))
    for k in range(5): f.put(turned(M, ('white', 'mu_teal', 'white', 'fr_r', 'white')[k], [(0, 0), (.1, 0), (.1, .22), (0, .22)], (2.2 + (k % 3) * .25 + (k // 3) * .12, .6, .66 + (k // 3) * .22), segs=16))
    r = Rn(9)
    for k in range(4): f.b('sg_r', (.34, .22, .2), (-5.3 + k * .62, .55, .78), .02, 2); f.put(pipe(M, 'ironk', [(-5.42 + k * .62, .55, .88), (-5.42 + k * .62, .55, .98), (-5.18 + k * .62, .55, .98), (-5.18 + k * .62, .55, .88)], .012))
    neon(f, 'OPEN', -1.2, .08, 2.7, .2, 'openr'); neon(f, 'KEYS', 5.2, .08, 2.7, .2, 'openb')
    o = (3.4, 1.1, .1, 2.5); door(R_, o[0], 1.1, .1, 2.48, 'd_wood', 'sashw', trans=True, num='1201A', light=True); box(M, 'limew', (1.0, 1.5, .12), (W / 2 + .5, 3.4, .06), .012)
    for o in bo[1:]: sash(b, o, 'sashw'); soldier(b, o[0], o[1], o[3], ('bk_back', 'bk_deep'), .2, .008); b.b('concr', (1.2, .2, .07), (o[0], .03, o[2] - .035), .01)
    o = bo[0]; b.b('d_green', (1.05, .06, 2.2), (o[0], .12, 1.25), .006); b.b('porchl', (.2, .1, .07), (o[0], -.14, 2.62), .01); b.put(pipe(M, 'galv', [(5.4, -.08, H - .2), (5.4, -.08, .2)], .05))
    zz = 4.0
    for k in range(3):                                                   # the fire stair down the yard side
        z = 7.9 - k * 3.2 if k < 2 else None
        if z is None: break
        for i in range(12): b.b('ironk', (3.4, .06, .03), (1.8, -.1 - i * .095, z), 0)
        iron(M, P, [(-1.8 - 1.7, D / 2 + 1.2, z + 1.0), (-1.8 + 1.7, D / 2 + 1.2, z + 1.0)], .02); [iron(M, P, [(-1.8 + q, D / 2 + 1.2, z), (-1.8 + q, D / 2 + 1.2, z + 1.0)], .012) for q in [-1.7 + j * .2 for j in range(18)]]; [iron(M, P, [(-1.8 + s * 1.7, D / 2 + .02, z - 1.0), (-1.8 + s * 1.7, D / 2 + 1.15, z)], .025) for s in (-1, 1)]
    [iron(M, P, [(-1.8 - 1.4 + s, D / 2 + .7, 4.7), (-1.8 + 1.1 + s, D / 2 + .7, 7.9)], .03) for s in (0, .55)]; [box(M, 'ironk', (.6, .22, .03), (-3.2 + .28 + k * .195, D / 2 + .7, 4.7 + k * .25), 0) for k in range(13)]
    # and what stands out front
    yf = -D / 2 - .62
    for k in range(7): x = -5.7 + k * .1; iron(M, P, [(x, yf + .1 * (k % 2), .1), (x + .12, yf + .42, 1.5)], .015, 'pine'); box(M, ('ironk', 'fr_r', 'galv')[k % 3], (.24, .03, .16), (x + .125, yf + .43, 1.55), .01)     # rakes and shovels in a barrel
    P.append(turned(M, 'galv', [(0, 0), (.27, 0), (.32, .62), (.34, .64), (.32, .65), (.27, .04), (0, .04)], (-5.4, yf + .1, 0), segs=26)); wheelbarrow(M, P, -4.0, yf - .05, 12, 'fr_r'); wheelbarrow(M, P, -2.9, yf - .05, 12, 'aw_g')
    for k in range(6): P.append(at(C.softbox('bg', (.62, .4, .13), radius=.06, step=.05, mat=M[('mu_gold', 'white')[k // 3]]), (2.4 + (k // 3) * .7, yf + .12, .07 + (k % 3) * .125), RZ((-1) ** k * 3)))
    for i, (x, h) in enumerate(((4.1, .42), (4.1, .78), (4.1, 1.14))): box(M, 'pine', (1.9, .36, .03), (x + .5, yf + .32 - i * .2 + .1, h), .004); [flower(M, P, x - .25 + k * .3, yf + .4 - i * .2, h + .1, .13, i * 9 + k, ('petalp', 'petalw', 'petalv', 'mu_gold')[(k + i) % 4:][:2]) or P.append(turned(M, 'bk_orange', [(0, 0), (.08, 0), (.11, .14), (0, .14)], (x - .25 + k * .3, yf + .4 - i * .2, h + .015), segs=12)) for k in range(6)]
    [box(M, 'pine', (.05, .8, 1.2), (4.6 + s * .93, yf + .22, .6), .004) for s in (-1, 1)]
    return done(M, P, 'the corner hardware store', dir=(.75, -1, .28), zoom=1.05)


def wheelbarrow(M, P, x, y, rz, m):
    T = Matrix.Translation((x, y, 0)) @ RZ(rz); P.append(at(C.loft('tb', [[(a * w, b * d + o, z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for w, d, z, o in ((.2, .25, .33, 0), (.33, .43, .6, .03), (.34, .44, .6, .03), (.21, .26, .35, 0))], M[m], cap_start=True, cap_end=True, smooth=False), (0, 0, 0), T))
    [P.append(at(C.tube('h', [(s * .1, -.62, .2), (s * .2, -.2, .3), (s * .26, .4, .36), (s * .28, 1.0, .58)], radius=.017, mat=M['pine'], res=1, bevel_res=1), (0, 0, 0), T)) for s in (-1, 1)]; [P.append(at(C.tube('l', [(s * .22, .22, .34), (s * .25, .3, 0), (s * .24, .42, .36)], radius=.012, mat=M['ironk'], res=1, bevel_res=1), (0, 0, 0), T)) for s in (-1, 1)]
    P.append(at(turned(M, 'rubber', [(.05, -.03), (.16, -.04), (.19, -.02), (.19, .02), (.16, .04), (.05, .03)], segs=22), (0, 0, 0), T @ Matrix.Translation((0, -.62, .19)) @ RY(90)))


def lowrow(v=0):
    """four one-storey shops in one low brick building: coffee, bread, flowers, books, each its own front and awning"""
    M, P = new(); B_ = 5.4; W, D, H = 4 * B_, 11.0, 4.7; f, b = Wall(M, P, W, ((0, -D / 2, 0), 0), 1), Wall(M, P, W, ((0, D / 2, 0), 180), 2); L, R_ = Wall(M, P, D - .72, ((-W / 2, 0, 0), -90), 3), Wall(M, P, D - .72, ((W / 2, 0, 0), 90), 4); us = [-W / 2 + (k + .5) * B_ for k in range(4)]
    dx = [u + (1.75 if k % 2 == 0 else -1.75) for k, u in enumerate(us)]; wx = [u + (-.75 if k % 2 == 0 else .75) for k, u in enumerate(us)]; O = [(u, B_ - .5, 0, 3.15) for u in us]; bks = ('bk_tan', 'bk_main', 'bk_tan', 'bk_white')
    skin(f, 'bk_iron' if v else 'bk_main', 0, H + .9, O, .36); bo = [(u, 1.05, .15, 2.35) for u in us]; skin(b, 'bk_back', 0, H + .4, bo, .3); [skin(q, 'bk_back', 0, H + .9, [], .34) for q in (L, R_)]
    f.b('limew', (W + .04, .1, .16), (0, -.02, 4.55), .01, 2); f.b('limew', (W + .06, .44, .1), (0, .12, H + .94), .014, 2); [q.b('concr', (q.L + .06, .42, .08), (0, .15, H + k), .012, 2) for q, k in ((b, .44), (L, .94), (R_, .94))]; [f.b('limew', (.5, .5, .3), (x, .1, H + 1.08), .016, 2) for x in (-W / 2 + .25, -B_, 0, B_, W / 2 - .25)]
    for k in range(4): [f.b(('bk_deep', 'bk_tan')[(i + j) % 2], (.17, .06, .17), (us[k] - 1.7 + i * .38, -.005, 4.86 + j * .2), .004, tilt=RY(45)) for i in range(10) for j in range(2)]      # brick set in diamonds over each shop
    fr = ('d_black', 'd_white', 'd_green', 'd_blue')
    for k, u in enumerate(us):
        s = 1 if k % 2 == 0 else -1; x0, x1 = sorted((u - s * 2.45, u + s * 1.02)); shopwall(f, x0, x1, .55, 3.1, fr[k], 2 if k != 3 else 3, base=fr[k]); shopdoor(f, dx[k], 1.35, 3.05, fr[k], .55); [f.b('bk_iron' if v else 'bk_main', (.46, .3, 4.4), (u + e * (B_ / 2 - (.23 if abs(u + e * B_ / 2) > W / 2 - .1 else 0)), .1, 2.2), .004, uv=1.8) for e in ((-1, 1) if k == 3 else (-1,))]   # one pier between two shops, never two in the same place
    fr = fr if not v else ('d_red', 'd_yellow', 'd_white', 'd_black')
    names = (('THE COPPER KETTLE', 'd_red', 'cl_cream', 'cl_red', 'cl_cream'), ('TWO SCOOPS', 'trimw', 'd_blue', 'petalp', 'cl_cream'), ('FERN HOUSE PLANTS', 'd_white', 'd_green', 'cl_green', None), ('NEEDLE DROP RECORDS', 'd_black', 'mu_gold', 'cl_navy', None)) if v else (('COMMON GROUNDS', 'd_black', 'cl_cream', 'cl_navy', None), ('SWEET ALDER BAKERY', 'trimw', 'd_red', 'cl_red', 'cl_cream'), ('PETAL & STEM', 'd_green', 'cl_cream', 'cl_green', None), ('SECOND CHAPTER BOOKS', 'd_blue', 'mu_gold', 'cl_gold', 'cl_cream'))
    for u, (n, m, c, a, a2) in zip(us, names): fascia(f, u, 3.55, B_ - .5, .6, n, m, c, min(.34, 5.0 / len(n))); cloth(f, u, B_ - .55, 3.2, 1.2, .68, a, a2); goose(f, u, B_ - .9, 4.02, 2)
    # coffee: the counter, the machine, bags on shelves, stools at the window
    u = us[0]; f.b('d_wood', (3.0, .6, 1.05), (u - .6, 2.3, .55), .02, uv=1.); f.b('limew', (3.1, .7, .05), (u - .6, 2.3, 1.1), .01); f.b('steel', (.8, .45, .42), (u - 1.3, 2.3, 1.34), .03, 2); [f.put(turned(M, 'steel', [(0, 0), (.03, 0), (.03, .1), (0, .1)], (u - 1.55 + i * .2, 2.03, 1.24), segs=10)) for i in range(3)]; shelves(f, u - 2.3, u + .9, 2.55, 1.55, 5, 3, ('mu_brown', 'ink', 'cl_cream', 'white'))
    f.b('d_wood', (3.2, .34, .05), (u - .72, .55, 1.0), .01, uv=1.); [f.put(turned(M, 'd_wood', [(0, .68), (.17, .68), (.17, .72), (0, .73)], (u - 1.9 + i * .72, 1.0, 0), segs=18)) or f.put(turned(M, 'ironk', [(0, 0), (.17, 0), (.02, .04), (.02, .68), (0, .68)], (u - 1.9 + i * .72, 1.0, 0), segs=12)) for i in range(4)]; neon(f, 'PIE' if v else 'COFFEE', u - .7, .09, 2.75, .2, 'openr' if v else 'openb')
    # bread: tiers of loaves and cakes in the window
    u = us[1]; r = Rn(3)
    for j in range(4):
        f.b('d_white', (3.2, .4, .03), (u + .72, .45 + j * .34, .72 + j * .3), .004)
        for i in range(11):
            x = u + .72 - 1.45 + i * .29; m = r.choice(('bread', 'bread2', 'bread')); h = r.choice((.08, .11, .06))
            if j == 0: f.put(turned(M, ('petalp', 'cream', 'petalw', 'bread2')[i % 4], [(0, 0), (.1, 0), (.1, h + .03), (.07, h + .05), (0, h + .05)], (x, .45, .74), segs=16)); f.put(turned(M, 'fr_r', [(0, 0), (.018, .01), (0, .03)], (x, .45, .79 + h), segs=8))
            else: f.put(at(C.softbox('lf', (.24, .15 if j != 2 else .1, h), radius=.045, step=.03, mat=M[m]), (x, .45 + j * .34, .74 + j * .3 + h / 2), RZ(r.uniform(-12, 12) + (90 if j == 3 else 0))))
    f.b('d_white', (2.6, .6, 1.1), (u + .5, 2.35, .55), .02); shelves(f, u - .9, u + 2.3, 2.58, 1.4, 6, 3, ('bread', 'bread2', 'cream', 'bread')); neon(f, 'CONES' if v else 'FRESH', u + .8, .09, 2.72, .2, 'openr')
    # flowers: buckets inside and out on steps
    u = us[2]
    for i in range(16): x, y, z = u - 2.2 + (i % 8) * .4, .5 + (i // 8) * .5, .55 + (i // 8) * .4; (fern if v else bucket)(M, P, f, x, y, z, i)
    for i in range(12): x, y, z = u - 2.3 + (i % 6) * .5, -.95 + (i // 6) * .45, .02 + (i // 6) * .36; (fern if v else bucket)(M, P, f, x, y, z, i + 20)
    f.b('pine', (3.1, .42, .36), (u - 1.05, -.5, .18), .006, uv=1.)
    # books: a window full of them, a barrow of them outside
    u = us[3]; v and [f.b(('mu_red', 'mu_teal', 'mu_gold', 'mu_plum', 'ink', 'cream')[(k * 5 + j) % 6], (.31, .012, .31), (u - .7 + k * .36, .42, .95 + j * .36), .002, tilt=RX(-6)) for k in range(9) for j in range(4)]; bookrow(f, u - .9, u + 2.35, .5, .6, 1, 2); [bookrow(f, u - 1.0, u + 2.4, 2.4, z, z_, 1) for z_, z in enumerate((.5, .9, 1.3, 1.7, 2.1))]; f.b('d_wood', (1.5, .5, .06), (u + 1.3, -.7, .75), .01, uv=1.); [f.b('d_wood', (.05, .05, .75), (u + 1.3 + a * .7, -.7 + e * .2, .38), .004) for a in (-1, 1) for e in (-1, 1)]; bookrow(f, u + .6, u + 2.0, -.7, .78, 9, 1); f.b('sg_y', (.5, .02, .24), (u + 1.3, -.97, .62), .004); f.put(letters('$5 LPs' if v else '$2 EACH', .1, M['ink'], (u + 1.3, -.985, .62), depth=.002, bevel=0))
    for k, u in enumerate(us): o = bo[k]; b.b('d_black', (1.05, .06, 2.2), (o[0], .12, 1.25), .006); b.b('porchl', (.2, .1, .07), (o[0], -.14, 2.6), .01); b.b('galv', (.34, .2, .6), (o[0] + 1.5, -.1, 1.5), .02, 2); acunit(M, P, u, 2, H)
    box(M, 'silver', (W - .5, D - .5, .06), (0, 0, H), 0); [P.append(turned(M, 'galv', [(0, .9), (.26, .84), (.26, .7), (.16, .66), (.16, 0), (0, 0)], (u + 1.4, -1.5, H), segs=16)) for u in us]
    cafe_set(M, P, us[0] - 1.7, -D / 2 - 1.75, 90); cafe_set(M, P, us[0] + .5, -D / 2 - 1.8, 78)
    A_ = ((('ALL DAY', .11), ('EGGS + GRITS $9', .06), ('APPLE PIE', .09), ('come in', .08)), (('FLAVORS', .11), ('BUTTER PECAN', .07), ('PEACH', .09), ('MINT CHIP', .08))) if v else ((('COLD BREW', .1), ('HOT CIDER', .085), ('PUMPKIN BREAD', .065), ('come sit', .08)), (('TODAY', .11), ('SWEET POTATO PIE', .055), ('SOURDOUGH', .08), ('ROLLS 6 / $5', .07)))
    aboard(M, P, us[0] + 2.2, -D / 2 - 1.5, 14, A_[0]); aboard(M, P, us[1] + .9, -D / 2 - 1.5, -12, A_[1]); v and cafe_set(M, P, us[1] - 1.2, -D / 2 - 1.7, 86, 'd_yellow')
    return done(M, P, 'four low shops under their awnings', dir=(.45, -1, .3), zoom=1.05)


def fern(M, P, w, x, y, z, i):
    """a house plant in a clay pot: long arching leaves, or a stem of broad ones"""
    r = Rn(i + 90); w.put(turned(M, ('bk_orange', 'white', 'mu_teal')[i % 3], [(0, 0), (.09, 0), (.13, .2), (.145, .2), (.145, .24), (.12, .24), (.11, .2), (0, .2)], (x, y, z), segs=18)); w.put(turned(M, 'soil', [(0, .205), (.115, .2)], (x, y, z), segs=14)); L, V, Q = (r.uniform(.3, .5), [], [])
    for k in range(26 if i % 3 else 12):
        a, bd, wd = r.uniform(0, TAU), r.uniform(.5, 1.3), (.016 if i % 3 else .05); c, q = math.cos(a), math.sin(a); n = len(V); l = L * r.uniform(.7, 1.1)
        for j in range(6): t = j / 5; X, Z = l * t * (.35 + .5 * bd * t), l * (t * 1.25 - .75 * bd * t * t); h = wd * math.sin(math.pi * min(1, t * .9 + .1)) + .002; V += [(c * X - q * h, q * X + c * h, .2 + Z), (c * X + q * h, q * X - c * h, .2 + Z)]
        Q += [(n + 2 * j, n + 2 * j + 1, n + 2 * j + 3, n + 2 * j + 2) for j in range(5)]
    me = bpy.data.meshes.new('fern'); me.from_pydata(V, [], Q); me.update(); o = bpy.data.objects.new('fern', me); bpy.context.collection.objects.link(o); me.materials.append(M['leaf' if i % 2 else 'leaf_lite']); C.uv_box(o, 2); w.put(at(o, (x, y, z)))


def bucket(M, P, w, x, y, z, i):
    r = Rn(i + 50); w.put(turned(M, 'galv', [(0, 0), (.1, 0), (.135, .27), (.145, .28), (.13, .28), (.09, .03), (0, .03)], (x, y, z), segs=18)); c = ('petalp', 'petalw', 'petalv', 'mu_gold', 'fr_r', 'fr_o')[i % 6]
    for k in range(18):
        a, q = r.uniform(0, TAU), .17 * math.sqrt(r.random()); X, Y, Z = x + q * math.cos(a), y + q * math.sin(a), z + .42 + r.uniform(0, .16) - q * .5; w.put(turned(M, c, [(0, .035), (.028, .03), (.04, .008), (.02, -.012), (0, -.016)], (X, Y, Z), segs=7)); w.b('leaf', (.006, .006, .3), (x + q * .7 * math.cos(a), y + q * .7 * math.sin(a), z + .28), 0)
        if k % 2: w.b('leaf_lite', (.09, .035, .003), (X + .03, Y, Z - .06), 0, tilt=RZ(math.degrees(a)) @ RY(35))


def bookrow(w, x0, x1, y, z, seed, rows=1):
    r = Rn(seed * 7); x = x0 + .04
    while x < x1 - .06:
        t, h = r.uniform(.022, .055), r.uniform(.19, .29); w.b(r.choice(('mu_red', 'mu_teal', 'mu_gold', 'mu_plum', 'd_blue', 'd_green', 'cream', 'mu_brown', 'ink')), (t - .003, .17, h), (x + t / 2, y, z + h / 2 + .012), .002, tilt=RY(r.choice((0, 0, 0, 0, 5)))); x += t + (.03 if r.random() < .07 else 0)
    w.b('d_wood', (x1 - x0, .24, .024), ((x0 + x1) / 2, y, z), .002, uv=1.)


def tworow(v=0):
    """three two-storey brick shops with flats over them behind bay windows: a pizza place, a barber, a cleaner's"""
    M, P = new(); B_ = 6.2; W, D, H = 3 * B_, 12.0, 7.7; f, b = Wall(M, P, W, ((0, -D / 2, 0), 0), 1), Wall(M, P, W, ((0, D / 2, 0), 180), 2); L, R_ = Wall(M, P, D - .72, ((-W / 2, 0, 0), -90), 3), Wall(M, P, D - .72, ((W / 2, 0, 0), 90), 4); us = [-B_, 0, B_]; bk = ('bk_main', 'bk_tan', 'bk_red') if v else ('bk_tan', 'bk_main', 'bk_iron')
    for k, u in enumerate(us):                                           # each house front its own brick
        w = Wall(M, P, B_, ((u, -D / 2, 0), 0), 10 + k); O = [(0, B_ - .6, 0, 3.2), (0, 2.5, 4.4, 6.75)]; skin(w, bk[k], 0, H + .6, O, .36); w.b('limew', (B_ - .1, .18, .16), (0, -.04, 4.12), .014, 2); fr = ('d_red', 'd_black', 'd_green')[k]; s = (1, -1, 1)[k]
        x0, x1 = sorted((-s * 2.75, s * .75)); shopwall(w, x0, x1, .55, 3.1, fr, 2, base=fr); shopdoor(w, s * 1.45, 1.25, 3.05, fr, .55); door(w, s * 2.42, .95, .02, 2.6, ('d_wood', 'd_blue', 'd_red')[k], 'sashw', trans=True, num=str((1236 if v else 1215) + k * 2) + 'A', light=False); w.b('trimw', (.95, .3, .5), (s * 2.42, .15, 2.87), .01)
        bay(M, P, w, 2.5, 4.28, 6.9, ('trimw', 'd_green', 'd_blue')[k], k); (crown(w, H - .1, B_ - .5, ('trimw', 'corn_g', 'corn_b')[k], .45))
        n, m, c, a = (('GOLDEN LADLE NOODLES', 'd_black', 'mu_gold', 'cl_red'), ('ALDER VISION', 'd_blue', 'cl_cream', 'cl_navy'), ('THREAD & THIMBLE', 'd_yellow', 'ink', 'cl_gold'))[k] if v else (('ALDER AVENUE PIZZA', 'd_red', 'cl_cream', 'cl_red'), ("CUTS BY MARLOWE", 'd_black', 'mu_gold', 'cl_navy'), ('SPRING CLEANERS', 'd_green', 'cl_cream', 'cl_green'))[k]; fascia(w, -s * .35, 3.58, B_ - 1.4, .58, n, m, c, min(.33, 4.6 / len(n))); cloth(w, -s * .98, 3.7, 3.22, 1.15, .66, a, 'cl_cream' if k == 0 else None); goose(w, -s * .35, B_ - 1.8, 4.0, 2)
        if k == 0: w.b('d_red', (2.6, .6, 1.05), (-1.2, 2.3, .55), .02); w.b('steel', (2.6, .9, 1.7), (-1.2, 2.55, 1.1), .02) if False else None; [w.b('sg_w', (.7, .03, .5), (-2.2 + i * .78, 2.5, 2.4), .006) for i in range(3)]; [w.put(turned(M, 'bread', [(0, 0), (.23, 0), (.24, .02), (.2, .02), (0, .015)], (-2.2 + i * .6, .6, .6 + .001), segs=26)) or w.put(turned(M, 'fr_r', [(0, .016), (.2, .021), (0, .024)], (-2.2 + i * .6, .6, .6), segs=22)) for i in range(4)]; neon(w, 'NOODLES' if v else 'SLICES', -1.2, .09, 2.72, .2, 'openr'); [w.b(('fr_r', 'white')[(i + j) % 2], (.24, .012, .16), (-2.3 + i * .24, .32, .68 + j * .16), 0) for i in range(9) for j in range(2)]
        if k == 1 and v:
            shelves(w, -.6, 2.6, 2.3, .8, 7, 4, ('sg_b', 'cream', 'white', 'mu_teal')); neon(w, 'EYES', 1.0, .09, 2.75, .2, 'openb'); [w.put(pipe(M, 'ironk', [(-.4 + i * .3 + .05 * math.cos(q * .5), .6, 1.0 + (i % 2) * .4 + .04 * math.sin(q * .5)) for q in range(14)], .006)) for i in range(10)]; w.b('white', (3.0, .3, .03), (1.0, .62, .93), .004); w.b('white', (3.0, .3, .03), (1.0, .62, 1.33), .004)
        if k == 1 and not v:
            for u_ in (.0, 1.5): w.b('wine', (.55, .55, .14), (u_ + .3, 1.4, .62), .05, 2); w.b('wine', (.52, .14, .66), (u_ + .3, 1.7, .98), .05, 2); w.put(turned(M, 'steel', [(0, 0), (.3, 0), (.3, .04), (.07, .08), (.07, .55), (0, .55)], (u_ + .3, 1.4, 0), segs=20)); w.b('glass', (.85, .02, 1.0), (u_ + .3, 2.5, 1.75), .004); w.b('porchl', (.95, .03, .05), (u_ + .3, 2.48, 2.32), .004)
            [w.put(turned(M, ('sg_r', 'white', 'sg_b')[i % 3], [(0, 0), (.075, 0), (.075, .1), (0, .1)], (-.72, -.16, 1.6 + i * .1), segs=16)) for i in range(9)]; [w.put(turned(M, 'steel', [(0, 0), (.1, 0), (.1, .06), (0, .1)], (-.72, -.16, zz), segs=16)) for zz in (1.54, 2.5)]
        if k == 2: [w.b(('white', 'ink', 'mu_teal', 'cream', 'd_blue', 'mu_plum')[i % 6], (.07, .5, .95), (-2.5 + i * .1, 1.6, 1.75), .02) for i in range(31)]; w.put(pipe(M, 'steel', [(-2.7, 1.6, 2.28), (.7, 1.6, 2.28)], .02)); w.b('d_green', (2.6, .6, 1.05), (-1.2, .95, .55), .02); neon(w, 'TAILOR' if v else 'SAME DAY', -1.0, .09, 2.75, .18, 'openb')
    bo = [*[(u, 1.05, .15, 2.35) for u in us], *[(u + q, .95, 4.5, 6.1) for u in us for q in (-1.6, 1.6)]]; skin(b, 'bk_back', 0, H + .2, bo, .3); [skin(q, 'bk_back', 0, H + .6, [], .34) for q in (L, R_)]; [q.b('concr', (q.L + .06, .42, .08), (0, .15, H + k), .012, 2) for q, k in ((b, .24), (L, .64), (R_, .64))]
    for o in bo[3:]: sash(b, o, 'sashw'); b.b('concr', (1.15, .2, .07), (o[0], .03, o[2] - .035), .01)
    for o in bo[:3]: b.b('d_black', (1.05, .06, 2.2), (o[0], .12, 1.25), .006); b.b('porchl', (.2, .1, .07), (o[0], -.14, 2.6), .01); b.b('galv', (.34, .2, .6), (o[0] + 1.3, -.1, 1.5), .02, 2)
    box(M, 'silver', (W - .5, D - .5, .06), (0, 0, H), 0); [acunit(M, P, u, 2.5, H) or flues(M, P, u - B_ / 2 + .5, 1, H, H + 1.5) for u in us]; cafe_set(M, P, us[0] - 1.9, -D / 2 - 1.7, 90, 'cl_red'); cafe_set(M, P, us[0] - .2, -D / 2 - 1.7, 84, 'cl_red'); aboard(M, P, us[1] + .9, -D / 2 - 1.4, 10, (('EYE EXAMS', .1), ('WALK INS OK', .08), ('NEW FRAMES', .08), ('ask inside', .07)) if v else (('WALK INS', .11), ('KIDS $18', .09), ('BEARD TRIM $12', .06), ('SAT 7 - 5', .08)))
    return done(M, P, 'three brick shops with flats behind bay windows', dir=(-.45, -1, .3), zoom=1.05)


def bay(M, P, w, wd, z0, z1, m, seed):
    """a panelled wooden bay window hung on the front, three sides of glass, a little copper roof"""
    out, k = .62, .5; pts = [(-wd / 2, 0), (-wd / 2 + k, -out), (wd / 2 - k, -out), (wd / 2, 0)]
    for a, b in zip(pts, pts[1:]):
        a, b = Vector((*a, 0)), Vector((*b, 0)); d = b - a; q = d.length; mid = (a + b) / 2; T = Matrix.Translation(mid) @ RZ(math.degrees(math.atan2(d.y, d.x)))
        def part(mm, size, loc, bev=.006): w.b(mm, size, tuple(T @ Vector(loc)), bev, 2, tilt=RZ(math.degrees(math.atan2(d.y, d.x))))
        part(m, (q, .06, .5), (0, .03, z0 + .25)); part(m, (q - .16, .02, .3), (0, -.005, z0 + .25), .012); part(m, (q + .03, .1, .06), (0, .0, z0 + .52)); part(m, (q, .08, .3), (0, .03, z1 - .15)); part(m, (q + .06, .16, .07), (0, -.02, z1 - .02), .014)
        for s in (-1, 1): part(m, (.09, .09, z1 - z0), (s * (q / 2 - .04), .02, (z0 + z1) / 2))
        g0, g1 = z0 + .55, z1 - .3; part('clear', (q - .16, .008, g1 - g0), (0, .04, (g0 + g1) / 2), 0); part('sashw', (q - .14, .04, .05), (0, .035, (g0 + g1) / 2)); [part('sashw', (q - .14, .04, .045), (0, .035, z)) for z in (g0 + .02, g1 - .02)]; [part('sashw', (.045, .04, g1 - g0), (s * (q / 2 - .1), .035, (g0 + g1) / 2)) for s in (-1, 1)]; part('lace', (q - .2, .006, (g1 - g0) * .5), (0, .1, g1 - (g1 - g0) * .25), 0)
    w.b('winglow', (wd - .1, .02, z1 - z0 - .8), (0, .6, (z0 + z1) / 2), 0); w.b(m, (wd - .5, .5, .05), (0, -.24, z0 - .0), .01); P_ = [[(x, y, z1 + .02) for x, y in ((-wd / 2 - .08, .02), (-wd / 2 + k - .05, -out - .1), (wd / 2 - k + .05, -out - .1), (wd / 2 + .08, .02))], [(x, y, z1 + .34) for x, y in ((-wd / 2 + .35, .02), (-wd / 2 + k + .2, -.05), (wd / 2 - k - .2, -.05), (wd / 2 - .35, .02))]]
    w.put(C.loft('br', P_, M['greenc'], closed=False, smooth=False, uv=.6)); [w.b(m, (.1, .4, .12), (s * .8, -.16, z0 - .08), .02, 2) for s in (-1, 1)]


def library():
    """the branch library: one tall storey of tan brick and limestone, three great arched windows, steps, lamps, books in rows inside"""
    M, P = new(); W, D, H, zf = 17.0, 12.0, 6.3, 1.0; f, b = Wall(M, P, W, ((0, -D / 2, 0), 0), 1), Wall(M, P, W, ((0, D / 2, 0), 180), 2); L, R_ = Wall(M, P, D - .72, ((-W / 2, 0, 0), -90), 3), Wall(M, P, D - .72, ((W / 2, 0, 0), 90), 4); us = (-5.7, 5.7); ar = [(u + e, 1.3, zf + .9, zf + 3.9) for u in us for e in (-1.4, 0, 1.4)]
    en = (0, 2.3, zf, zf + 3.4); so = [(u, 1.3, zf + .9, zf + 3.9) for u in (-3.2, 0, 3.2)]
    for q, O in ((f, ar + [en]), (b, so), (L, so), (R_, so)):
        skin(q, 'limew', 0, zf, [o for o in O if o[2] < zf], .4); skin(q, 'bk_tan', zf, H, O, .38); q.b('limew', (q.L + .1, .2, .14), (0, -.03, zf + .02), .016, 2); q.b('limew', (q.L + .06, .14, .34), (0, -.03, H - .55), .012, 2); q.b('limew', (q.L + .5, .5, .16), (0, -.12, H - .28), .02, 2); q.b('bk_tan', (q.L, .36, .5), (0, .18, H + .25), 0, uv=1.8); q.b('limew', (q.L + .1, .46, .1), (0, .14, H + .54), .014, 2)
        for o in O:
            if o is en: continue
            u, wd, z0, z1 = o; ov = .1 if q is f else .34; q.b('limew', (wd + ov, .3, .12), (u, -.02, z0 - .06), .014, 2); q.b('limew', (wd + ov, .14, .3), (u, -.03, z1 + .15), .014, 2); q.b('limew', (.22, .2, .4), (u, -.06, z1 + .18), .02, 2)
            [q.b('d_green', (.06, .08, z1 - z0), (u + e * (wd / 2 - .03), .16, (z0 + z1) / 2), .005) for e in (-1, 1)]; [q.b('d_green', (wd, .08, .06), (u, .16, z), .005) for z in (z0 + .03, z1 - .03, z1 - .85)]; [q.b('d_green', (.03, .05, z1 - z0), (u + e * wd / 6, .16, (z0 + z1) / 2), 0) for e in (-1, 1)]; [q.b('d_green', (wd, .05, .025), (u, .16, z0 + j * .5), 0) for j in range(1, 5)]
            q.b('clear', (wd - .1, .008, z1 - z0), (u, .18, (z0 + z1) / 2), 0); q.b('winglow', (wd + .3, .02, z1 - z0), (u, 2.2, (z0 + z1) / 2), 0); [q.b('cream', (.02, 2.0, z1 - z0), (u + e * (wd / 2 + .01), 1.2, (z0 + z1) / 2), 0) for e in (-1, 1)]; [bookrow(q, u - wd / 2, u + wd / 2, 1.7, z0 - .3 + j * .42, int(u * 9) + j + 40, 1) for j in range(5)]
    u, wd, z0, z1 = en
    for s in (-1, 1): f.b('limew', (.62, .34, 4.1), (s * 1.62, -.1, zf + 2.05), .02, 2); f.b('limew', (.74, .46, .18), (s * 1.62, -.14, zf + .09), .02, 2); f.b('limew', (.76, .48, .2), (s * 1.62, -.14, zf + 4.05), .024, 2); lantern_(M, P, s * 1.62, -D / 2 - .42, zf + 2.6)
    f.b('limew', (4.3, .5, .55), (0, -.14, zf + 4.42), .02, 2); f.put(letters('ALDER HEIGHTS LIBRARY', .24, M['ink'], (0, -.4, zf + 4.42), depth=.006, bevel=0)); P.append(C.loft('pd', [[(-2.4, -D / 2 - .42, zf + 4.7), (2.4, -D / 2 - .42, zf + 4.7), (0, -D / 2 - .42, zf + 5.5)], [(-2.4, -D / 2 + .1, zf + 4.7), (2.4, -D / 2 + .1, zf + 4.7), (0, -D / 2 + .1, zf + 5.5)]], M['limew'], cap_start=True, cap_end=True, smooth=False, uv=.9))
    [shopdoor(f, s * .57, 1.1, 2.7, 'd_green', .5, zf) for s in (-1, 1)]; f.b('clear', (wd, .01, .62), (0, .52, zf + 3.05), 0); f.b('d_green', (wd, .08, .06), (0, .5, zf + 3.36), .005)
    for k in range(6): h = zf * (6 - k) / 6; box(M, 'limew', (4.6, .34 if k else 1.3, h), (0, -D / 2 - (.65 if k == 0 else 1.3 + .33 * (k - 1) + .17), h / 2), .012)
    for s in (-1, 1): box(M, 'limew', (.5, 3.1, zf + .1), (s * 2.55, -D / 2 - 1.55, (zf + .1) / 2), .014); box(M, 'limew', (.62, 3.2, .1), (s * 2.55, -D / 2 - 1.55, zf + .14), .016); iron(M, P, [(s * .0 + s * .9, -D / 2 - 1.4, zf + .9), (s * .9, -D / 2 - 3.0, .95)], .022); [iron(M, P, [(s * .9, -D / 2 - y, z), (s * .9, -D / 2 - y, z + .9)], .018) for y, z in ((1.4, zf), (3.0, .05))]; clipped(M, P, s * 2.55, -D / 2 - 2.6, .3, .5, 7 + s) if False else None
    for s in (-1, 1): [clipped(M, P, s * (3.6 + i * .95), -D / 2 - .7, .46, .8, 11 + i + s * 5) for i in range(5)]; [flower(M, P, s * (3.3 + i * .36), -D / 2 - 1.4, 0, .2, i, ('petalw', 'petalv')) for i in range(14)]
    box(M, 'milk', (.7, .55, 1.15), (3.4, -D / 2 - 2.4, .62), .05, 3); box(M, 'dark', (.5, .02, .09), (3.4, -D / 2 - 2.685, .98), .004); P.append(letters('BOOK RETURN', .075, M['white'], (3.4, -D / 2 - 2.69, .8), depth=.002, bevel=0)); box(M, 'silver', (W - .5, D - .5, .06), (0, 0, H - .05), 0); acunit(M, P, 3, 2, H); acunit(M, P, -4, 2.5, H)
    x = -7.6; P.append(turned(M, 'galv', [(0, 0), (.06, 0), (.035, 7), (0, 7)], (x, -D / 2 - 2.6, 0), segs=12)); P.append(turned(M, 'gold', [(0, .16), (.08, .08), (0, 0)], (x, -D / 2 - 2.6, 7), segs=12))
    return done(M, P, 'the branch library', dir=(.45, -1, .28), zoom=1.05)


def lantern_(M, P, x, y, z):
    iron(M, P, [(x, y + .28, z - .1), (x, y, z - .16), (x, y, z)], .02, s=True); P.append(turned(M, 'ironk', [(0, 0), (.09, 0), (.1, .03), (0, .03)], (x, y, z), segs=6)); P.append(turned(M, 'porchl', [(.07, .03), (.1, .36), (0, .36)], (x, y, z), segs=6)); P.append(turned(M, 'ironk', [(.13, .36), (.12, .4), (.04, .5), (0, .56)], (x, y, z), segs=6))


def theatre():
    """the neighbourhood picture house: buff brick with stone trim, its lit marquee over the walk, a tall blade sign, a ticket booth between the doors, posters of our own pictures"""
    M, P = new(); W, D, H = 14.0, 20.0, 9.6; y0 = -D / 2; f, b = Wall(M, P, W, ((0, y0, 0), 0), 1), Wall(M, P, W, ((0, D / 2, 0), 180), 2); L, R_ = Wall(M, P, D - .72, ((-W / 2, 0, 0), -90), 3), Wall(M, P, D - .72, ((W / 2, 0, 0), 90), 4)
    en = (0, 7.6, 0, 3.3); up = [(u, 1.1, 5.7, 8.0) for u in (-3.4, 0, 3.4)]; skin(f, 'bk_tan', 0, H, [en] + up, .38); [skin(q, 'bk_back', 0, H - .8, [], .34) for q in (L, R_)]; bo = [(4.4, 1.9, .15, 2.4)]; skin(b, 'bk_back', 0, H - .8, bo, .3)
    # stone piers and a stepped top, green tile between
    for s in (-1, 1):
        for x, w_ in ((6.4, 1.0), (4.95, .55)): f.b('limew', (w_, .2, H - (0 if x > 6 else .2)), (s * x, -.07, H / 2), .02, 2)
        f.b('limew', (.7, .26, .9), (s * 6.4, -.1, H + .3), .03, 3)
    f.b('limew', (W + .1, .4, .2), (0, .05, H + .05), .02, 2); f.b('bk_tan', (8.6, .38, 1.1), (0, .19, H + .6), .004, uv=1.8); f.b('limew', (8.9, .46, .18), (0, .15, H + 1.2), .02, 2); f.b('bk_tan', (4.4, .38, .7), (0, .19, H + 1.6), .004, uv=1.8); f.b('limew', (4.7, .46, .2), (0, .15, H + 2.0), .024, 2)
    [f.b('mu_teal', (.34, .05, .34), (-3.4 + i * .85, -.02, H + .6), .01, tilt=RY(45)) for i in range(9)]; f.put(letters('1927', .42, M['limew'], (0, -.03, H + 1.58), depth=.05, bevel=.008))
    for o in up: sash(f, o, 'sashw', lamp='winglow') if False else sash(f, o, 'sashw'); f.b('limew', (1.5, .16, .28), (o[0], -.04, o[3] + .14), .016, 2); f.b('limew', (1.4, .24, .12), (o[0], -.05, o[2] - .06), .016, 2); [f.b('mu_teal', (.16, .05, .16), (o[0] + e * .5, -.03, o[3] + .5), .004, tilt=RY(45)) for e in (-1, 0, 1)]
    # the way in, set back: doors, the booth, poster cases down its sides
    yb = 2.4; f.b('limew', (7.6, yb, .02), (0, yb / 2, .015), 0); [f.b(('mu_teal', 'cream')[(i + j) % 2], (.63, .6, .008), (-3.48 + i * .633, .3 + j * .6, .028), 0) for i in range(12) for j in range(4)]; f.b('cream', (7.6, yb, .04), (0, yb / 2, 3.28), 0); [f.b('cream', (.06, yb, 3.3), (s * 3.8, yb / 2, 1.65), 0) for s in (-1, 1)]
    for x in (-2.55, -1.45, 1.45, 2.55): f.b('gold', (.07, .07, 2.5), (x - .5, yb, 1.25), .006); f.b('gold', (.07, .07, 2.5), (x + .5, yb, 1.25), .006); f.b('gold', (1.0, .07, .1), (x, yb, 2.48), .006); f.b('gold', (1.0, .07, .22), (x, yb, .11), .006); f.b('clear', (.94, .01, 2.2), (x, yb, 1.32), 0); f.put(pipe(M, 'gold', [(x + .36, yb - .06, .85), (x + .36, yb - .06, 1.45)], .016))
    f.b('cream', (7.6, .05, .76), (0, yb + .02, 2.92), 0); f.b('cream', (1.6, .05, 3.3), (0, yb + .02, 1.65), 0); [f.b('cream', (.62, .05, 2.6), (s * 3.5, yb + .02, 1.3), 0) for s in (-1, 1)]; f.b('wine', (7.4, .06, 3.2), (0, yb + 3.2, 1.6), 0); f.b('winglow', (6.4, .02, 1.0), (0, yb + 3.15, 2.4), 0); f.b('d_wood', (3.4, .6, 1.1), (0, yb + 2.4, .55), .03, 2)
    q = [(-.62, 1.9), (-.62, .75), (-.4, .4), (.4, .4), (.62, .75), (.62, 1.9)]
    for m, z0, z1, e in (('mu_teal', 0, 1.0, 0), ('gold', 1.0, 1.06, .02), ('gold', 2.2, 2.27, .02), ('mu_teal', 2.27, 2.75, 0)): o = C.loft('bt', [[(x * (1 + e * 1.6), y - e * 2, z) for x, y in q] for z in (z0, z1)], M[m], cap_start=True, cap_end=True, smooth=False, uv=.5); f.put(o)
    o = C.loft('bg', [[(x * .97, y + .01, z) for x, y in q] for z in (1.06, 2.2)], M['clear'], closed=False, smooth=False); f.put(o); f.b('winglow', (1.1, .02, 1.1), (0, 1.85, 1.63), 0); f.put(letters('TICKETS', .14, M['gold'], (0, .385, 2.5), depth=.012, bevel=.002)); [f.b('gold', (.05, .05, 1.14), (s * .4, .4, 1.63), .004) for s in (-1, 1)]
    films = (('THE LONG', 'WAY HOME', 'mu_teal', 'mu_gold'), ('MIDNIGHT', 'ON 9TH ST', 'mu_plum', 'cream'), ('BIG', 'WEATHER', 'mu_gold', 'ink'), ('HER LAST', 'ENCORE', 'mu_red', 'cream'))
    for i, (t1, t2, m, c) in enumerate(films):
        x = (-5.68, 5.68, -3.72, 3.72)[i]; T = None
        if i < 2: f.b('gold', (.98, .08, 1.42), (x, -.2, 1.75), .012, 2); f.b(m, (.86, .02, 1.3), (x, -.245, 1.75), 0); f.b(c, (.5, .006, .5), (x, -.257, 1.9), .0, tilt=RY(45 if i else 0)); f.put(letters(t1, .11, M[c], (x, -.262, 1.42), depth=.003, bevel=0)); f.put(letters(t2, .11, M[c], (x, -.262, 1.27), depth=.003, bevel=0)); f.b('porchl', (.9, .06, .05), (x, -.26, 2.5), .006)
        else: f.b('gold', (.06, .98, 1.42), (x, 1.2, 1.75), .012); f.b(m, (.075, .86, 1.3), (x, 1.2, 1.75), 0); f.b(c, (.085, .44, .44), (x, 1.2, 1.95), 0, tilt=RX(45))
    [f.put(turned(M, 'porchl', [(0, 0), (.13, 0), (.12, -.05), (0, -.07)], (x, y, 3.26), segs=14)) for x in (-2.7, -.9, .9, 2.7) for y in (.4, 1.4)]
    # the marquee: a box of light with two slant faces, its letter board, chaser bulbs, a stamped ceiling with lamps
    out, z0, z1 = 2.5, 3.5, 4.75; q = [(-4.6, 0), (-3.7, -out), (3.7, -out), (4.6, 0)]
    f.put(C.loft('mq', [[(x, y, z) for x, y in q] for z in (z0, z1)], M['mu_teal'], cap_start=True, cap_end=True, smooth=False, uv=.5))
    for a, c in zip(q, q[1:]):
        a, c = Vector((*a, 0)), Vector((*c, 0)); d = c - a; l = d.length; T = Matrix.Translation((a + c) / 2) @ RZ(math.degrees(math.atan2(d.y, d.x))); tl = RZ(math.degrees(math.atan2(d.y, d.x)))
        w = lambda m, sz, lo, bev=0: f.b(m, sz, tuple(T @ Vector(lo)), bev, 2, tilt=tl); w('mqwhite', (l - .34, .03, .86), (0, -.02, (z0 + z1) / 2)); [w('gold', (l, .09, .07), (0, -.03, z), .012) for z in (z0 + .04, z0 + .17, z1 - .17, z1 - .03)]; [w('ironk', (l - .36, .012, .012), (0, -.045, z0 + .24 + j * .26)) for j in range(4)]; n = int(l / .19)
        [f.put(at(turned(M, 'porchl', [(0, .03), (.022, .02), (.026, 0), (0, 0)], segs=8), tuple(T @ Vector((-l / 2 + (k + .5) * l / n, -.03, z))), tl @ RX(90))) for k in range(n) for z in (z0 + .105, z1 - .1)]
        for t, z in ((('THE LONG WAY HOME', z0 + .82), ('MIDNIGHT ON 9TH ST', z0 + .56), ('MATINEE SAT 2:00', z0 + .3)) if l > 5 else (('NOW', z0 + .72), ('SHOWING', z0 + .42))): f.put(at(letters(t, .2 if l > 5 else .19, M['ink'], (0, 0, 0), depth=.004, bevel=0), tuple(T @ Vector((0, -.05, z))), tl))
    [f.put(at(turned(M, 'porchl', [(0, 0), (.05, 0), (.045, -.04), (0, -.05)], segs=8), (x, y, z0))) for x in [-3.5 + i * .7 for i in range(11)] for y in (-.4, -1.1, -1.8)]
    [f.put(pipe(M, 'ironk', [(s * 3.2, -out + .3, z1), (s * 3.2, -.02, z1 + 1.9)], .022)) for s in (-1, 1)]
    # the blade
    f.b('mu_teal', (.36, 1.15, 5.6), (0, -.78, 7.9), .05, 3); [f.b('gold', (.42, 1.22, .1), (0, -.78, z), .03, 2) for z in (5.12, 10.68)]; f.b('gold', (.4, .1, 5.6), (0, -1.37, 7.9), .02, 2); f.put(turned(M, 'gold', [(0, .7), (.05, .5), (.16, .3), (.2, 0), (0, 0)], (0, -.78, 10.73), segs=16))
    for i, ch in enumerate('ALDER'):
        for s in (-1, 1): f.put(at(letters(ch, .78, M['mqwhite'], (0, 0, 0), depth=.05, bevel=.006), (s * .2, -.76, 10.0 - i * 1.02), RZ(90 * s)))
    [f.put(at(turned(M, 'porchl', [(0, .03), (.024, .02), (.028, 0), (0, 0)], segs=8), (s * .18, -1.27, 5.3 + k * .2), RY(90 * s))) for k in range(27) for s in (-1, 1)]
    for o in bo: b.b('d_black', (1.9, .06, 2.25), (o[0], .12, 1.27), .006); b.b('porchl', (.2, .1, .07), (o[0], -.14, 2.7), .01)
    [q_.b('concr', (q_.L + .06, .42, .08), (0, .15, H - .76), .012, 2) for q_ in (L, R_, b)]; box(M, 'silver', (W - .5, D - .5, .06), (0, 0, H - 1.0), 0); acunit(M, P, 2, 4, H - 1); acunit(M, P, -3, 6, H - 1); L.put(pipe(M, 'galv', [(7, -.08, H - 1), (7, -.08, .2)], .05)); R_.put(pipe(M, 'galv', [(7, -.08, H - 1), (7, -.08, .2)], .05))
    return done(M, P, 'the neighbourhood picture house', dir=(.5, -1, .25), zoom=1.05)


def bikes():
    """a dock of hire bicycles with its pay post (our own: ROLL)"""
    M, P = new(); box(M, 'galv', (7.4, .75, .05), (0, .1, .025), .008)
    for k in range(8):
        x = -3.1 + k * .78; box(M, 'ironk', (.16, .34, .72), (x, .3, .38), .03, 3); box(M, 'bikeb', (.17, .03, .22), (x, .12, .56), .01); P.append(turned(M, 'sg_g', [(0, 0), (.018, 0), (0, .01)], (x, .105, .6), RX(90), 10))
        if k in (2, 6): continue
        r_ = .33
        for y in (-.02, -1.02): P.append(at(C.lathe('w', [(r_ - .035, -.02), (r_ - .01, -.024), (r_, 0), (r_ - .01, .024), (r_ - .035, .02)], segs=30, mat=M['rubber'], cap=False), (x, y, r_ + .02), RY(90))); [iron(M, P, [(x, y, r_ + .02), (x, y + (r_ - .03) * math.cos(a), r_ + .02 + (r_ - .03) * math.sin(a))], .0025, 'galv') for a in [i * TAU / 14 for i in range(14)]]; P.append(at(C.tube('md', [(x, y + (r_ + .045) * math.cos(a), r_ + .02 + (r_ + .045) * math.sin(a)) for a in [math.radians(15 + i * 15) for i in range(11)]], radius=.026, mat=M['bikeb'], res=1, bevel_res=2), (0, 0, 0)))
        T = lambda *q: [(x, a, b) for a, b in q]; [P.append(C.tube('fr', T(*q), radius=t, mat=M['bikeb'], res=3, bevel_res=2)) for q, t in ((((-.1, .86), (-.3, .5), (-.62, .36), (-.72, .8)), .03), (((-.02, .35), (-.1, .86), (-.12, .98)), .022), (((-.62, .34), (-1.02, .35)), .018), (((-.7, .7), (-1.02, .35)), .014))]
        P.append(C.tube('hb', [(x - .27, -.32, 1.02), (x - .2, -.18, 1.04), (x, -.1, 1.03), (x + .2, -.18, 1.04), (x + .27, -.32, 1.02)], radius=.013, mat=M['ironk'], res=3, bevel_res=2)); P.append(at(C.softbox('st', (.19, .27, .08), radius=.035, step=.03, mat=M['black']), (x, -.76, .92))); iron(M, P, [(x, -.72, .78), (x, -.75, .9)], .013, 'galv'); box(M, 'ironk', (.3, .2, .2), (x, .1, .93), .02) if False else [iron(M, P, [(x - .16, .02 + q, .84), (x + .16, .02 + q, .84), (x + .19, .02 + q, 1.02), (x - .19, .02 + q, 1.02), (x - .16, .02 + q, .84)], .006) for q in (.0, .11, .22)]; [iron(M, P, [(x + s * .19, .02, 1.02), (x + s * .19, .24, 1.02)], .006) for s in (-1, 1)]
        P.append(at(turned(M, 'galv', [(0, -.01), (.09, -.01), (.09, .01), (0, .01)], segs=18), (x + .05, -.62, .36), RY(90))); [iron(M, P, [(x + s * .06, -.62, .36), (x + s * .07, -.62 + s * .16, .36 - s * .06)], .01) or box(M, 'ink', (.1, .08, .025), (x + s * .13, -.62 + s * .16, .36 - s * .06), .006) for s in (-1, 1)]; box(M, 'sg_r', (.06, .02, .04), (x, -1.4, .6), .008)
    x = 3.35; box(M, 'ironk', (.5, .28, 1.75), (x, .25, .9), .03, 3); box(M, 'sg_b', (.36, .012, .26), (x, .105, 1.4), .006); box(M, 'bikeb', (.5, .29, .34), (x, .25, 1.92), .03, 3); P.append(letters('ROLL', .17, M['white'], (x, .1, 1.92), depth=.004, bevel=0)); ST.add('galv', (.5, .3, .04), (0, 0, 0), .006, Matrix.Translation((x, .25, 2.6)) @ RX(-20)) ; iron(M, P, [(x, .25, 2.05), (x, .25, 2.6)], .025, 'galv'); [box(M, 'dark', (.14, .02, .05), (x, .105, 1.15 - k * .12), .004) for k in range(2)]
    return done(M, P, 'a dock of hire bicycles', dir=(-.5, -1, .4))


def sign():
    """the neighbourhood's sign on its brick base among flowers"""
    M, P = new(); box(M, 'bk_main', (3.2, .6, .6), (0, 0, .3), .004, uv=1.8); box(M, 'limew', (3.4, .74, .1), (0, 0, .65), .016); [box(M, 'trimw', (.2, .2, 1.9), (s * 1.4, 0, 1.6), .01) or P.append(turned(M, 'trimw', [(0, 0), (.13, 0), (.14, .05), (.06, .09), (.12, .18), (.12, .24), (0, .34)], (s * 1.4, 0, 2.55), segs=20)) for s in (-1, 1)]
    box(M, 'd_green', (2.6, .08, 1.15), (0, 0, 1.75), .012); [box(M, 'trimw', (2.6, .1, .06), (0, 0, z), .008) for z in (1.16, 2.34)]
    for s in (-1, 1): [P.append(at(letters(t, q, M[c], (0, -.045, z), depth=.012, bevel=.002), (0, 0, 0), RZ(0 if s < 0 else 180))) for t, q, z, c in (('ALDER HEIGHTS', .27, 1.88, 'mu_gold'), ('a neighborhood since 1911', .125, 1.5, 'mu_gold'))]
    [flower(M, P, -1.9 + k * .32, -.6 - .28 * (k % 2), 0, .22, k, ('petalp', 'petalw', 'petalv')) for k in range(13)]; [clipped(M, P, s * 2.1, 0, .4, .62, 4 + s) for s in (-1, 1)]; box(M, 'soil', (4.9, 1.9, .05), (0, -.2, .025), .02)
    return done(M, P, 'the neighbourhood sign', dir=(.4, -1, .3))


BUILD = dict(mh_double_a=double('lp_white', 'shg_a', 3), mh_double_b=double('lp_yell', 'shg_b', 4, cols2='lp_sage', sq=True), mh_double_c=double('lp_white', 'shg_a', 5, reno=True), mh_square_a=foursquare('lp_grey', 'shg_a', 3), mh_square_b=foursquare('lp_sage', 'shg_b', 6, 'bk_orange'), mh_cottage_a=cottage('lp_blue', 'shg_a', 2), mh_cottage_b=cottage('lp_red', 'shg_g', 3),
             mh_hardware=hardware, mh_lowrow=lowrow, mh_lowrow_b=lambda: lowrow(1), mh_tworow=tworow, mh_tworow_b=lambda: tworow(1), mh_theatre=theatre, mh_library=library, mh_bikes=bikes, mh_sign=sign)
if __name__ == '__main__':
    C.run(BUILD)
