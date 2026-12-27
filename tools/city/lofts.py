"""Press Row, the arts and lofts district north of downtown (src/pressPlan.js places it).
    .tools/blender.sh -b -t 6 --python tools/city/lofts.py -- pr_loft_a
Fronts face -Y (the game's +Z), origin = the middle of the building on the ground. Looked up first (2026-12-27, links in PROGRESS.md): floors and doors three to three and a half feet up, the height of a truck bed,
behind a dock with a flat steel canopy hung on rods; five to seven storeys of brick with wide segmental-arched windows of small steel panes; signs painted on the end walls; tanks on the roof;
one dock turned into a gallery you can see from the street; food halls and breweries in the sheds; plain new flats squeezed between; the last garage. Every name, sign and painting is our own.
"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mainst as H_
from mainst import K, E, F, C, ST, Wall, box, at, flat, glow, pipe, turned, RX, RY, RZ, TAU, Matrix, Vector, BR, PT, done, new, iron, sash, door, soldier, letters, shopwall, shopdoor, signbox, neon, shelves, can, pot, flower, acunit, skin, goose, cafe_set, aboard, bar, lamp, fern, clipped, Rn
import bpy

F.Lazy.MAKE.update({'pr_red': BR('pr_brick_red', (.30, .105, .07), .85), 'pr_brown': BR('pr_brick_brown', (.225, .125, .09), .85), 'pr_buff': BR('pr_brick_buff', (.46, .35, .235), .85), 'pr_wht': BR('pr_brick_white', (.70, .68, .63), .9),
    'dockc': lambda: C.pbr('pr_dock_concrete', asset='Concrete034', tint=(.46, .45, .42), mix=.8, rough=.92, normal=.9), 'frame': lambda: C.pbr('pr_frame_concrete', asset='Concrete034', tint=(.60, .575, .52), mix=.85, rough=.9, normal=.7),
    'blk': lambda: C.pbr('pr_steel_black', asset='Metal032', tint=(.028, .03, .033), mix=.9, rough=.5, metal=.4, normal=.4), 'cor': lambda: C.pbr('pr_corten', asset='Metal032', tint=(.27, .10, .04), mix=.9, rough=.85, metal=.15, normal=1.0),
    'stave': lambda: C.pbr('pr_tank_wood', asset='Wood051', tint=(.24, .165, .11), mix=.9, rough=.9, normal=1.0), 'deckw': lambda: C.pbr('pr_deck', asset='Wood051', tint=(.36, .25, .165), mix=.85, rough=.75, normal=.7),
    'pnl_g': lambda: flat('pr_panel_charcoal', (.075, .08, .085), .55), 'pnl_o': lambda: flat('pr_panel_ochre', (.50, .26, .05), .55), 'pnl_w': lambda: flat('pr_panel_white', (.66, .66, .64), .5), 'artwall': lambda: glow('pr_gallery_wall', (.82, .82, .80), (1, .97, .92), .35),
    'gold2': lambda: flat('pr_brass', (.55, .38, .12), .3, metal=.9), 'zinc': lambda: C.pbr('pr_zinc', asset='Metal032', tint=(.40, .42, .44), mix=.85, rough=.45, metal=.6, normal=.4), 'pbl': PT('pr_paint_blue', (.03, .16, .42), .8), 'ppk': PT('pr_paint_pink', (.75, .20, .33), .8), 'pyl': PT('pr_paint_yellow', (.82, .53, .06), .8),
    'pgr': PT('pr_paint_green', (.04, .30, .20), .8), 'por': PT('pr_paint_orange', (.78, .24, .04), .8), 'pcr': PT('pr_paint_cream', (.80, .74, .60), .8), 'pnv': PT('pr_paint_navy', (.02, .04, .12), .8), 'psk': PT('pr_paint_sky', (.28, .56, .66), .8), 'pvi': PT('pr_paint_violet', (.22, .08, .36), .8)})


# ---------------------------------------------------------------- the parts these buildings share
def arched(w, o, bk, cols, rise=.34):
    """the head of an opening as a flat arch: brick fills the corners over the curve, a ring of bricks on edge follows it"""
    u, wd, z0, z1 = o; a = wd / 2; R = (a * a + rise * rise) / (2 * rise); zc = z1 - R; n = 14; V, Q = [], []; f = lambda x: zc + math.sqrt(max(0, R * R - x * x))
    for y in (-.004, .3):
        k = len(V); V += [p for i in range(n + 1) for p in ((u - a + wd * i / n, y, f(-a + wd * i / n)), (u - a + wd * i / n, y, z1 + .004))]; Q += [(k + 2 * i, k + 2 * i + 2, k + 2 * i + 3, k + 2 * i + 1)[::1 if y < 0 else -1] for i in range(n)]
    Q += [(2 * i, 2 * i + 2 * (n + 1), 2 * i + 2 * (n + 1) + 2, 2 * i + 2) for i in range(n)]
    me = bpy.data.meshes.new('ar'); me.from_pydata(V, [], Q); me.update(); q = bpy.data.objects.new('ar', me); bpy.context.collection.objects.link(q); me.materials.append(w.M[bk]); C.uv_box(q, 1.8); w.put(q)
    t = math.asin(a / R); m = max(9, round(2 * t * R / .1))
    for k in range(m + 1): b = -t + 2 * t * k / m; w.b(cols[k % 2], (2 * t * R / m - .012, .09, .36), (u + (R + .17) * math.sin(b), .025, zc + (R + .17) * math.cos(b)), .004, tilt=RY(math.degrees(b)))
    w.b('limew', (wd + .24, .3, .12), (u, .02, z0 - .06), .014, 2)


def panes(w, o, r, m='blk', px=.42, pz=.5, lit=.55, deep=.2, hop=True):
    """a big window of small steel panes, one leaf tipped open, what a loft has behind it: a blind, a plant, a lamp, or just the glow"""
    u, wd, z0, z1 = o; h = z1 - z0; zc = (z0 + z1) / 2; nx, nz = max(2, round(wd / px)), max(2, round(h / pz)); y = deep
    [w.b(m, (.06, .08, h), (u + s * (wd / 2 - .03), y, zc), .004) for s in (-1, 1)]; [w.b(m, (wd, .08, .06), (u, y, z), .004) for z in (z0 + .03, z1 - .03)]; [w.b(m, (.024 if k % 2 or nx < 4 else .05, .045, h), (u - wd / 2 + k * wd / nx, y, zc), 0) for k in range(1, nx)]; [w.b(m, (wd, .045, .024), (u, y, z0 + k * h / nz), 0) for k in range(1, nz)]
    w.b('clear', (wd - .08, .008, h - .06), (u, y + .015, zc), 0); on = r.random() < lit; w.b('winglow' if on else 'black', (wd + .5, .02, h), (u, 2.4, zc), 0); [w.b('cream', (.02, 2.1, h), (u + s * (wd / 2 + .02), y + 1.1, zc), 0) for s in (-1, 1)]; w.b('cream', (wd, 2.1, .02), (u, y + 1.1, z1 - .01), 0)
    if hop and nx > 2: a = u - wd / 2 + (r.randrange(nx - 1) + .5) * wd / nx; [w.b(m, sz, (a + dx, y - .12, z0 + h / nz * 1.5 + dz), 0, tilt=RX(-16)) for sz, dx, dz in (((wd / nx, .03, .03), 0, h / nz / 2), ((wd / nx, .03, .03), 0, -h / nz / 2), ((.03, .03, h / nz), -wd / nx / 2, 0), ((.03, .03, h / nz), wd / nx / 2, 0))]
    k = r.randrange(5)
    if k == 0: d = h * r.choice((.3, .5, .75)); w.b('cream', (wd - .1, .01, d), (u, y + .12, z1 - .06 - d / 2), 0)
    elif k == 1: fern(w.M, None, w, u + r.uniform(-.3, .3) * wd, y + .35, z0 + .05, r.randrange(30))
    elif k == 2: x = u + r.uniform(-.25, .25) * wd; w.put(pipe(w.M, 'ironk', [(x, 1.1, z1), (x, 1.1, z1 - .7)], .006)); w.put(turned(w.M, 'porchl', [(0, .12), (.1, .08), (.13, 0), (0, -.02)], (x, 1.1, z1 - .85), segs=14))
    elif k == 3: [w.b(c, (.5, .03, .62), (u + (i - .5) * .8, 2.32, z0 + 1.35), .01) for i, c in enumerate(r.sample(['ppk', 'psk', 'pyl', 'pgr', 'por', 'pnv'], 2))]


def dock(M, P, w, x0, x1, zf, out, cany=None, stair=0, m='dockc', rail_=True):
    """the loading dock kept as the front step: a worn slab, its steel edge, rubber bumpers, a stair, a rail; the flat canopy hung over it on rods. The wall's own frame (u, y, z)"""
    L = x1 - x0; u = (x0 + x1) / 2; w.b(m, (L, out, zf), (u, -out / 2, zf / 2), .012, uv=.6); w.b('blk', (L + .02, .06, .16), (u, -out, zf - .08), .008)
    for k in range(max(2, round(L / 1.9))): w.b('rubber', (.26, .09, .42), (x0 + (k + .5) * L / max(2, round(L / 1.9)), -out - .06, zf - .42), .02)
    if rail_:
        p0, p1 = (x0 + (1.6 if stair < 0 else .06)), (x1 - (1.6 if stair > 0 else .06)); [w.put(pipe(M, 'blk', [(p0, -out + .08, zf + z), (p1, -out + .08, zf + z)], .018 if z > .9 else .009)) for z in (1.02, .8, .6, .4, .2)]; n = max(2, round((p1 - p0) / 1.5)); [w.b('blk', (.04, .04, 1.04), (p0 + k * (p1 - p0) / n, -out + .08, zf + .52), .004) for k in range(n + 1)]
    if stair:
        x = x1 - .8 if stair > 0 else x0 + .8; n = max(3, round(zf / .18)); [w.b(m, (1.4, .3, zf * (n - k) / (n + 1)), (x, -out - .15 - k * .3, zf * (n - k) / (n + 1) / 2), .012) for k in range(n)]
        for s in (-1, 1): w.put(pipe(M, 'blk', [(x + s * .7, -out + .05, zf + .95), (x + s * .7, -out - n * .3, .95)], .02)); w.put(pipe(M, 'blk', [(x + s * .7, -out - n * .3, 0), (x + s * .7, -out - n * .3, .95)], .02)); w.put(pipe(M, 'blk', [(x + s * .7, -out + .05, zf), (x + s * .7, -out + .05, zf + .95)], .02))
    if cany:
        z, o2 = cany; w.b('blk', (L + .2, o2, .05), (u, -o2 / 2, z), .004); w.b('blk', (L + .2, .09, .26), (u, -o2, z), .01); [w.b('blk', (.09, o2, .26), (u + s * (L / 2 + .06), -o2 / 2, z), .01) for s in (-1, 1)]; n = max(2, round(L / 3))
        for k in range(n + 1): x = x0 + .1 + k * (L - .2) / n; w.b('blk', (.07, o2, .16), (x, -o2 / 2, z + .08), .004); w.put(pipe(M, 'blk', [(x, -o2 + .15, z + .12), (x, -.02, z + 1.45)], .016)); w.b('blk', (.2, .04, .2), (x, -.02, z + 1.45), .01)
        for k in range(n): x = x0 + (k + .5) * L / n; w.put(turned(M, 'porchl', [(0, 0), (.14, 0), (.12, -.05), (0, -.06)], (x, -o2 * .5, z - .03), segs=16))


def tank(M, P, x, y, z, R=1.7, H=3.4, leg=2.6):
    """the wooden roof tank: staves and hoops, a shingled cone, on braced steel legs"""
    pts = [(x + R * .72 * a, y + R * .72 * b) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; [box(M, 'blk', (.14, .14, leg), (*p, z + leg / 2), .006) for p in pts]
    for p, q in zip(pts, pts[1:] + pts[:1]): iron(M, P, [(*p, z + .1), (*q, z + leg - .1)], .015, 'blk'); iron(M, P, [(*q, z + .1), (*p, z + leg - .1)], .015, 'blk'); bar(M, P, (*p, z + leg - .08), (*q, z + leg - .08), .16, .1, 'blk')
    [box(M, 'stave', (2 * R, .16, .12), (x, y + (k - 3) * R * .3, z + leg + .06), .006) for k in range(7)]; n = 40; zb = z + leg + .12
    for k in range(n): a = TAU * k / n; ST.add('stave', (TAU * R / n - .008, .06, H), (0, 0, 0), .008, Matrix.Translation((x + R * math.cos(a), y + R * math.sin(a), zb + H / 2)) @ RZ(math.degrees(a) + 90))
    P.append(turned(M, 'black', [(0, .05), (R - .03, .05), (R - .03, H - .05), (0, H - .05)], (x, y, zb), segs=30)); [P.append(C.tube('hp', [(x + (R + .035) * math.cos(TAU * k / 36), y + (R + .035) * math.sin(TAU * k / 36), zb + H * q) for k in range(36)], radius=.018, mat=M['blk'], res=1, bevel_res=1, closed=True)) for q in (.05, .15, .27, .41, .57, .76, .95)]
    P.append(turned(M, 'shg_a', [(R + .22, H - .06), (R + .2, H + .02), (.14, H + 1.25), (0, H + 1.3)], (x, y, zb), segs=30)); iron(M, P, [(x + R + .12, y, z), (x + R + .12, y, zb + H)], .02, 'blk'); [iron(M, P, [(x + R + .12, y - .2, z + .3 + k * .3), (x + R + .12, y + .2, z + .3 + k * .3)], .011, 'blk') for k in range(int((leg + H) / .3))]; iron(M, P, [(x, y, z), (x, y, zb)], .09, 'blk')


def roofs(M, P, W, D, z, seed, garden=True):
    """what is on a loft's roof: gravel, vents, the stair house, a deck with chairs and planters"""
    r = Rn(seed); box(M, 'gravelr', (W - .6, D - .6, .06), (0, 0, z), 0); box(M, 'pr_brown', (3.0, 3.4, 2.7), (-W * .3, D * .22, z + 1.35), .004, uv=1.8); box(M, 'blk', (3.3, 3.7, .12), (-W * .3, D * .22, z + 2.75), .01); box(M, 'd_black', (.95, .05, 2.05), (-W * .3 + .3, D * .22 - 1.72, z + 1.05), .006); [acunit(M, P, -W * .05 + k * 1.7, D * .3, z) for k in range(3)]
    [P.append(turned(M, 'galv', [(0, .9), (.26, .84), (.26, .7), (.16, .66), (.16, 0), (0, 0)], (r.uniform(-.42, .42) * W, r.uniform(-.1, .1) * D, z), segs=14)) for k in range(4)]
    if garden:
        x0, y0 = W * .05, -D * .4; box(M, 'deckw', (W * .36, D * .3, .12), (x0 + W * .18, y0 + D * .15, z + .12), .008, uv=.8); [box(M, 'cor', (1.7, .5, .5), (x0 + .9 + k * 1.95, y0 + .1, z + .4), .01) for k in range(int(W * .36 / 1.95))]
        for k in range(int(W * .36 / 1.95) * 9): x, h = x0 + .2 + k * .215, r.uniform(.3, .8); [ST.add(('leaf', 'leaf_lite')[k % 2], (.01, .03, h), (0, 0, 0), 0, Matrix.Translation((x + r.uniform(-.1, .1), y0 + .1 + r.uniform(-.15, .15), z + .62)) @ RX(r.uniform(-22, 22)) @ RY(r.uniform(-22, 22)) @ Matrix.Translation((0, 0, h / 2))) for _ in range(5)]
        T = [(x0 + .3, y0 + .5), (x0 + W * .36 - .3, y0 + .5), (x0 + W * .36 - .3, y0 + D * .29), (x0 + .3, y0 + D * .29)]; [iron(M, P, [(*p, z), (*p, z + 2.7)], .03, 'blk') for p in T]; [lights(M, P, (*a, z + 2.65), (*b, z + 2.65)) for a, b in zip(T, T[1:] + T[:1])]; cafe_set(M, P, x0 + W * .1, y0 + D * .17, 20) if False else None


def lights(M, P, a, b, sag=.28, step=.42):
    """a string of bulbs hung between two points"""
    a, b = Vector(a), Vector(b); L = (b - a).length; n = max(3, round(L / step)); f = lambda t: a + (b - a) * t - Vector((0, 0, sag * 4 * t * (1 - t))); P.append(C.tube('wr', [tuple(f(k / n)) for k in range(n + 1)], radius=.006, mat=M['ironk'], res=1, bevel_res=0)); [P.append(turned(M, 'porchl', [(0, 0), (.02, -.02), (.034, -.07), (.02, -.105), (0, -.11)], tuple(f((k + .5) / n)), segs=8)) for k in range(n)]


def paint(w, y0=-.02):
    """flat painted shapes on a wall: poly(material, points, layer), disc(...), swoosh(...)"""
    def poly(m, pts, d=0):
        me = bpy.data.meshes.new('pt'); me.from_pydata([(a, y0 - d * .0012, b) for a, b in pts], [], [tuple(range(len(pts)))]); me.update(); o = bpy.data.objects.new('pt', me); bpy.context.collection.objects.link(o); me.materials.append(w.M[m]); C.uv_box(o, 1.0)
        if o.data.polygons[0].normal.y > 0: o.data.flip_normals()
        w.put(o)
    disc = lambda m, x, z, r, d=0, n=32, a0=0, a1=TAU: poly(m, [(x + r * math.cos(a0 + (a1 - a0) * i / n), z + r * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + (0 if a1 - a0 > 6.28 else 1))], d)
    def swoosh(m, pts, wd, d=0):                                     # a tapering ribbon along a smooth line
        S = [];
        for i in range(len(pts) - 1):
            a, b, c, e = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(len(pts) - 1, i + 2)]
            for j in range(8): t = j / 8; S.append(tuple(.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + e[k]) * t ** 3) for k in (0, 1)))
        S.append(pts[-1]); n = len(S) - 1; Lf, Rt = [], []
        for i, p in enumerate(S): a, b = S[max(0, i - 1)], S[min(n, i + 1)]; l = math.hypot(b[0] - a[0], b[1] - a[1]) or 1; h = (wd(i / n) if callable(wd) else wd) / 2; nx, nz = -(b[1] - a[1]) / l * h, (b[0] - a[0]) / l * h; Lf.append((p[0] + nx, p[1] + nz)); Rt.append((p[0] - nx, p[1] - nz))
        [poly(m, [Lf[i], Lf[i + 1], Rt[i + 1], Rt[i]], d) for i in range(n)]
    return poly, disc, swoosh


def heron(w, u, z0, W, H):
    """a painting four storeys high: a great white heron standing in reeds against a low sun, our own"""
    poly, disc, sw = paint(w); X = lambda x: u + x * W; Z = lambda z: z0 + z * H; S = min(W, H)
    [poly(m, [(X(-.5), Z(a)), (X(.5), Z(a)), (X(.5), Z(b)), (X(-.5), Z(b))]) for m, a, b in (('pnv', 0, .16), ('pbl', .16, .3), ('psk', .3, .48), ('pcr', .48, .62), ('pyl', .62, .76), ('por', .76, .88), ('ppk', .88, 1))]; disc('pcr', X(.2), Z(.66), .17 * S, 1); disc('por', X(.2), Z(.66), .145 * S, 2); [poly('pcr', [(X(.2) - .13 * S + k * .01, Z(.3 - k * .045)), (X(.2) + .13 * S - k * .01, Z(.3 - k * .045)), (X(.2) + .11 * S, Z(.285 - k * .045)), (X(.2) - .11 * S, Z(.285 - k * .045))], 1) for k in range(5)]
    r = Rn(5)
    for k in range(34): x = -.48 + k * .029; h = r.uniform(.2, .46); b = r.uniform(-.05, .05); sw(('pgr', 'pnv', 'pvi')[k % 3], [(X(x), Z(0)), (X(x + b * .4), Z(h * .5)), (X(x + b), Z(h))], lambda t: .018 * W * (1.02 - t), 3 + k % 2)
    for q in (-.02, .045): sw('pnv', [(X(-.09 + q), Z(.36)), (X(-.1 + q * 1.4), Z(.2)), (X(-.09 + q), Z(.02))], .012 * W, 5)
    sw('pcr', [(X(-.33), Z(.37)), (X(-.2), Z(.41)), (X(-.07), Z(.47)), (X(.02), Z(.53))], lambda t: S * (.03 + .2 * math.sin(math.pi * min(1, t * .9 + .05))), 6); [sw(m, [(X(-.36 + k * .02), Z(.33 + k * .012)), (X(-.2), Z(.385 + k * .02)), (X(-.05), Z(.45 + k * .018))], lambda t: S * .035 * math.sin(math.pi * min(1, t + .08)), 7 + k) for k, m in enumerate(('psk', 'pbl', 'psk', 'pcr'))]
    sw('pcr', [(X(0), Z(.52)), (X(.06), Z(.6)), (X(-.03), Z(.68)), (X(-.05), Z(.77)), (X(.02), Z(.835))], lambda t: S * (.075 - .04 * t), 8); disc('pcr', X(.03), Z(.838), .032 * S, 9); poly('pyl', [(X(.045), Z(.85)), (X(.25), Z(.822)), (X(.045), Z(.82))], 9); sw('pnv', [(X(.05), Z(.852)), (X(0), Z(.86)), (X(-.11), Z(.835))], lambda t: S * .016 * (1 - t) + .01, 10); disc('pnv', X(.042), Z(.843), .006 * S, 11)


def inkhand(w, u, z0, W, H):
    """a painting of the trade that was here: big wooden letters tumbling, a hand setting one, our own"""
    poly, disc, sw = paint(w); r = Rn(11); poly('pnv', [(u - W / 2, z0), (u + W / 2, z0), (u + W / 2, z0 + H), (u - W / 2, z0 + H)]); n = 9
    for k in range(n): x = u - W / 2 + W * k / n; poly(('por', 'ppk', 'pyl', 'psk', 'pgr', 'pcr', 'pvi', 'por', 'pbl')[k], [(x, z0), (x + W / n, z0), (x + W / n, z0 + H * (.24 + .1 * math.sin(k * 1.3))), (x, z0 + H * (.24 + .1 * math.sin((k - 1) * 1.3)))], 1)
    for k, ch in enumerate('MAKE NOISE'):
        if ch == ' ': continue
        i, row = (k, 0) if k < 4 else (k - 5, 1); s = H * (.40 if row == 0 else .32); x = u - W * .40 + (i + .5) * (W * .8 / (4 if row == 0 else 5)); z = z0 + H * (.72 if row == 0 else .38); c = ('pcr', 'por', 'pyl', 'ppk', 'psk', 'pcr', 'pyl', 'pgr', 'por')[k % 9]; q = r.uniform(-7, 7)
        w.b(c, (s * .74, .003, s * .98), (x, -.026, z), 0, tilt=RY(q)); w.put(at(letters(ch, s * .8, w.M['pnv'], (0, 0, 0), depth=.002, bevel=0), (x, -.031, z), RY(q)))


def ghostsign(w, u, z, rows, m='pcr', bk='pr_red', W=9, H=4.5, seed=1):
    r = Rn(seed); [w.b(m, (W, .004, .1), (u, -.012, z + s * H / 2), 0) for s in (-1, 1)]; [w.b(m, (.1, .004, H), (u + s * W / 2, -.012, z), 0) for s in (-1, 1)]; q = z + H / 2 - .3
    for t, s in rows: q -= s * .82; w.put(letters(t, s, w.M[m], (u, -.012, q + s * .32), depth=.001, bevel=0)); q -= s * .36
    for k in range(int(W * H * 5)): a = r.uniform(.04, .2); w.b(bk, (a * r.uniform(1, 2.4), .003, a * .5), (u + r.uniform(-.5, .5) * W, -.0165, z + r.uniform(-.51, .51) * H), 0, uv=1.8)


def escape(M, P, w, u, zs, wd=3.2):
    """an iron fire escape: a balcony at each floor, the slant stairs between, the drop ladder"""
    for i, z in enumerate(zs):
        [w.b('blk', (wd, .045, .03), (u, -.08 - k * .1, z), 0) for k in range(11)]; [w.b('blk', (.05, 1.15, .07), (u + s * wd / 2, -.58, z - .04), 0) for s in (-1, 1)]
        for h in (1.0, .55): w.put(pipe(M, 'blk', [(u - wd / 2, 0, z + h), (u - wd / 2, -1.12, z + h), (u + wd / 2, -1.12, z + h), (u + wd / 2, 0, z + h)], .016))
        n = round(wd / .16); [w.b('blk', (.014, .014, 1.0), (u - wd / 2 + k * wd / n, -1.12, z + .5), 0) for k in range(n + 1)]; [w.put(pipe(M, 'blk', [(u + s * wd / 2, 0, z - .95), (u + s * wd / 2, -1.05, z - .05)], .02)) for s in (-1, 1)]
        if i:
            s = 1 if i % 2 else -1; a, b = Vector((u - s * wd * .32, -.75, zs[i - 1])), Vector((u + s * wd * .32, -.75, z)); [w.put(pipe(M, 'blk', [tuple(a + Vector((0, q, 0))), tuple(b + Vector((0, q, 0)))], .022)) for q in (-.28, .28)]; m = int((z - zs[i - 1]) / .22); [w.b('blk', (.2, .56, .02), tuple(a + (b - a) * (k + 1) / (m + 1)), 0) for k in range(m)]; w.put(pipe(M, 'blk', [tuple(a + Vector((0, -.28, .85))), tuple(b + Vector((0, -.28, .85)))], .014))
    z = zs[0]; [w.put(pipe(M, 'blk', [(u + wd * .36 + s * .2, -1.0, z), (u + wd * .36 + s * .2, -1.0, z - 1.7)], .016)) for s in (-1, 1)]; [w.put(pipe(M, 'blk', [(u + wd * .36 - .2, -1.0, z - k * .28), (u + wd * .36 + .2, -1.0, z - k * .28)], .01)) for k in range(7)]


# ---------------------------------------------------------------- the buildings
def loft_a(v=0):
    """six storeys of red brick: a gallery on its old dock behind glass, homes over it, a tank and a garden on the roof, a heron four storeys high on its west end"""
    BK = 'pr_buff' if v else 'pr_red'; M, P = new(); r = Rn(27 if v else 21); W, D, zf, fl, n = 26.0, 16.0, 1.1, 3.75, (5 if v else 6); top = zf + n * fl + .2; f, b = Wall(M, P, W, ((0, -D / 2, 0), 0), 1), Wall(M, P, W, ((0, D / 2, 0), 180), 2); L, R_ = Wall(M, P, D - .72, ((-W / 2, 0, 0), -90), 3), Wall(M, P, D - .72, ((W / 2, 0, 0), 90), 4)
    us = [-10.4 + k * 4.16 for k in range(6)]; up = [(u, 2.7, zf + k * fl + .85, zf + k * fl + 3.2) for k in range(1, n) for u in us]; g = [(u, 3.1, zf + .02, zf + 3.35) for u in us]; col = ('pr_brown', BK)
    skin(f, BK, 0, top + 1.0, g + up, .42); [arched(f, o, BK, col) for o in up]; [arched(f, o, BK, col, .4) for o in g]; [panes(f, (o[0], o[1], o[2], o[3]), r) for o in up]
    for k in range(7): f.b(BK, (.7, .22, top - 1.2), (-12.5 + k * 4.167 if 0 < k < 6 else (-12.64 if k == 0 else 12.64), -.09, (top - 1.2) / 2), .006, uv=1.8)
    f.b('limew', (W + .1, .34, .2), (0, -.1, zf + fl + .1), .016, 2); [f.b('pr_brown', (W + .06 + k * .1, .12 + k * .09, .14), (0, -.03 - k * .045, top - 1.1 + k * .14), .004, uv=1.8) for k in range(4)]; [f.b('pr_brown', (.22, .3, .4), (-W / 2 + .4 + k * .8, -.12, top - .32), .006, uv=1.8) for k in range(33)]; f.b('limew', (W + .3, .62, .16), (0, .06, top + 1.06), .018, 2)
    # the dock and what is behind it: the gallery in four bays, the way up to the homes, a frame shop
    dock(M, P, f, -12.4, 12.4, zf, 2.5, (zf + 3.95, 2.7), 1)
    for i, o in enumerate(g):
        u = o[0]
        if i == 4: door(f, u, 1.1, zf, zf + 2.5, 'd_black', 'blk', trans=True, num=None, light=False); [panes(f, (u + s * 1.07, .9, zf + .1, zf + 3.1), r, px=.45, lit=1, hop=False) for s in (-1, 1)]; f.b('blk', (1.2, .12, .75), (u, .15, zf + 2.95), .006); f.put(letters('375' if v else '412', .3, M['gold2'], (u, .06, zf + 2.95), depth=.03, bevel=.004)); f.b('steel', (.26, .06, .4), (u + .95, .06, zf + 1.45), .01); continue
        shopwall(f, u - 1.52, u + 1.52, zf + .12, zf + 3.1, 'blk', 2, room=None if i < 4 else 'sg_w', base='blk', trans=0) if i != 1 else (shopdoor(f, u, 1.7, 2.75, 'blk', .3, zf), f.b('clear', (3.0, .01, .5), (u, .3, zf + 3.0), 0), [f.b('clear', (.62, .01, 2.7), (u + s * 1.2, .3, zf + 1.4), 0) for s in (-1, 1)])
    if v:
        f.b('pr_brown', (16.2, .05, 3.5), (-4.1, 4.6, zf + 1.75), 0, uv=1.8); f.b('deckw', (16.2, 4.6, .02), (-4.1, 2.4, zf + .02), 0, uv=.7); f.b('blk', (16.2, 4.6, .02), (-4.1, 2.4, zf + 3.5), 0); [f.b('pr_brown', (.05, 4.4, 3.5), (x, 2.5, zf + 1.75), 0, uv=1.8) for x in (-12.2, -4.2, 4.0)]
        f.b('d_wood', (6.4, .7, 1.1), (-8.4, 3.2, zf + .55), .02, 2); f.b('gold2', (6.6, .85, .05), (-8.4, 3.15, zf + 1.13), .01); shelves(f, -11.6, -5.2, 4.35, zf + 1.4, 5, 4, ('gold2', 'pgr', 'por', 'cream', 'mu_brown')); f.b('winglow', (6.4, .02, 1.6), (-8.4, 4.54, zf + 2.1), 0)
        for k in range(8): f.put(turned(M, 'wine', [(0, .7), (.18, .7), (.19, .76), (0, .79)], (-11.3 + k * .82, 2.3, zf), segs=18)); f.put(turned(M, 'blk', [(0, 0), (.19, 0), (.02, .04), (.02, .7), (0, .7)], (-11.3 + k * .82, 2.3, zf), segs=12))
        for y in (1.2, 2.8): f.put(pipe(M, 'blk', [(-3.6, y, zf + 1.65), (3.4, y, zf + 1.65)], .018)); [f.b(r.choice(('ppk', 'pnv', 'pyl', 'cream', 'pgr', 'pvi', 'por', 'd_blue', 'ink')), (.06, .45, r.uniform(.6, 1.0)), (-3.5 + k * .105, y, zf + 1.18), .02) for k in range(66)]; [f.put(pipe(M, 'blk', [(x, y, zf), (x, y, zf + 1.65)], .018)) for x in (-3.6, -.1, 3.4)]
        for x in (-9.8, -7.0, -2, 1.6): f.put(pipe(M, 'ironk', [(x, 2.0, zf + 3.5), (x, 2.0, zf + 2.8)], .006)); f.put(turned(M, 'porchl', [(0, .14), (.13, .08), (.17, 0), (0, -.02)], (x, 2.0, zf + 2.65), segs=16))
    else:
        f.b('artwall', (16.2, .05, 3.5), (-4.1, 4.6, zf + 1.75), 0); f.b('deckw', (16.2, 4.6, .02), (-4.1, 2.4, zf + .02), 0, uv=.7); f.b('cream', (16.2, 4.6, .02), (-4.1, 2.4, zf + 3.5), 0); [f.b('artwall', (.05, 4.4, 3.5), (x, 2.5, zf + 1.75), 0) for x in (-12.2, 4.0)]
        arts = (('pnv', 'por', 'pcr'), ('ppk', 'pyl', 'pnv'), ('pcr', 'pgr', 'por'), ('pbl', 'pcr', 'ppk'), ('pyl', 'pvi', 'psk'))
        for i, (a, c, e) in enumerate(arts):
            x = -10.9 + i * 3.3; hh = (1.9, 1.5, 2.1, 1.6, 1.9)[i]; ww = (1.5, 2.1, 1.4, 2.2, 1.6)[i]; f.b('blk', (ww + .08, .05, hh + .08), (x, 4.52, zf + 1.75), .004); f.b(a, (ww, .02, hh), (x, 4.49, zf + 1.75), 0); f.b(c, (ww * .5, .012, hh * .62), (x - ww * .12, 4.475, zf + 1.68), 0, tilt=RY(14 * (-1) ** i)); f.put(at(turned(M, e, [(0, .004), (hh * .24, 0)], segs=28), (x + ww * .16, 4.46, zf + 1.95), RX(90)))
            f.put(turned(M, 'white', [(0, 0), (.05, 0), (.07, -.16), (.05, -.16), (0, -.05)], (x, 3.5, zf + 3.42), segs=12))
        for x, k in ((-8.6, 0), (-2.2, 1)): f.b('white', (.55, .55, .95), (x, 2.4, zf + .5), .006); f.put(turned(M, 'cor' if k else 'gold2', [(0, 0), (.16, .02), (.07, .2), (.2, .42), (.05, .62), (.13, .78), (0, .9)], (x, 2.4, zf + .97), segs=24))
    f.b('blk', (8.2 if v else 5.6, .06, .62), (-4.1, -2.72, zf + 4.15), .008); f.put(letters('NIGHT SHIFT  ·  SECOND SKIN' if v else 'THE DOCK GALLERY', .4, M['pcr'], (-4.1, -2.76, zf + 4.15), depth=.03, bevel=.004)); f.b('por', (2.3, .06, .5), (10.4, -.03, zf + 3.62), .01); f.put(letters('KEYS & DRUMS' if v else 'GOOD FRAMES', .23, M['pcr'], (10.4, -.065, zf + 3.62), depth=.008, bevel=0)); neon(f, 'BAR' if v else 'OPEN', -.2, .08, zf + 2.6, .22, 'openb')
    # the ends and the back
    so = [(q, 1.5, zf + k * fl + .95, zf + k * fl + 2.95) for k in range(1, n) for q in (-5.6, 5.6)]; skin(L, BK, 0, top + .7, [], .4); skin(R_, BK, 0, top + .7, so, .4); [(panes(R_, o, r), arched(R_, o, BK, col, .2)) for o in so]; (ghostsign(L, 0, 12.0, [('CARRAWAY', 1.0), ('PAPER COMPANY', .74), ('BOXES  ·  BAGS', .66)], bk=BK, m='pnv', W=9.4, H=4.4, seed=6) if v else heron(L, 0, 1.6, 12.6, 19.6)); v or ghostsign(R_, 0, 14.4, [('HOLLOWAY & SONS', .82), ('PRINTERS', 1.05), ('BINDERS  ·  INK', .72)], W=8.6, H=4.6)
    bo = [(u, 2.2, zf + k * fl + .95, zf + k * fl + 3.0) for k in range(1, n) for u in us] + [(u, 2.6, zf, zf + 2.9) for u in (-8.3, 4.2)] + [(-1.0, 1.1, zf, zf + 2.2)]; skin(b, 'pr_brown', 0, top + .5, bo, .4); [(panes(b, o, r, hop=False), arched(b, o, 'pr_brown', col, .28)) for o in bo[:-3]]
    for o in bo[-3:-1]: [b.b('zinc', (2.5, .05, .145), (o[0], .18, zf + 2.85 - (k + .5) * .16), .018) for k in range(18)]
    b.b('d_black', (1.1, .06, 2.2), (-1.0, .14, zf + 1.1), .006); dock(M, P, b, -11, 8, zf, 1.6, None, 1, rail_=False); escape(M, P, b, 10.4, [zf + k * fl + .3 for k in range(1, n)], 2.6); [q.b('limew', (q.L + .06, .5, .1), (0, .16, top + z), .014, 2) for q, z in ((L, .75), (R_, .75), (b, .55))]
    roofs(M, P, W, D, top, 6 if v else 4, not v); tank(M, P, W * .36, D * .26, top); return done(M, P, 'a six-storey brick loft building with a gallery on its dock', dir=(-.6, -1, .3), zoom=1.05)


def loft_b():
    """four storeys of concrete frame and glass, the bindery: a coffee roaster in the corner, a printmaker's shop, a glass storey added on the roof, big tumbling letters painted on its end"""
    M, P = new(); r = Rn(33); W, D, zf, fl, n = 24.0, 15.0, .5, 4.1, 4; top = zf + n * fl; f, b = Wall(M, P, W, ((0, -D / 2, 0), 0), 1), Wall(M, P, W, ((0, D / 2, 0), 180), 2); L, R_ = Wall(M, P, D - .72, ((-W / 2, 0, 0), -90), 3), Wall(M, P, D - .72, ((W / 2, 0, 0), 90), 4)
    bays = [-9.6 + k * 4.8 for k in range(5)]
    for w, xs, bw in ((f, bays, 4.1), (R_, [-4.8, 0, 4.8], 4.1)):
        ops = [(u, bw, zf + k * fl + .95, zf + k * fl + 3.65) for k in range(1, n) for u in xs] + ([(u, bw, zf + .02, zf + 3.6) for u in xs] if w is f else [(u, bw, zf + .95, zf + 3.6) for u in xs]); skin(w, 'frame', 0, top + .9, ops, .4)
        [w.b('pr_buff', (bw, .1, .82), (u, .06, zf + k * fl + .49), .004, uv=1.8) for k in range(1, n) for u in xs]; [w.b('limew', (bw + .1, .24, .09), (u, .0, zf + k * fl + .94), .012, 2) for k in range(1, n) for u in xs]; [panes(w, o, r, px=.46, pz=.54, lit=.6) for o in ops if o[2] > 2 or w is R_]
        [w.b('frame', (.62, .16, top + .5), (x, -.07, (top + .5) / 2), .012, uv=.6) for x in ([u - 2.4 for u in xs] + [xs[-1] + 2.4])]; [w.b('pbl', (.34, .06, .34), (x, -.17, top + .1), .01, tilt=RY(45)) for x in [u - 2.4 for u in xs[1:]]]; w.b('frame', (w.L + .24, .6, .16), (0, .04, top + .98), .02, 2)
    dock(M, P, f, -11.8, 11.8, zf, 1.9, (zf + 3.85, 2.2), 0, rail_=False); f.b('dockc', (23.6, .36, zf / 2), (0, -2.08, zf / 4), .012)
    for i, u in enumerate(bays):
        if i == 2: door(f, u, 1.2, zf, zf + 2.6, 'd_black', 'blk', trans=True, light=False); [panes(f, (u + s * 1.33, 1.4, zf + .06, zf + 3.5), r, lit=1, hop=False) for s in (-1, 1)]; f.b('pbl', (1.3, .1, .85), (u, .15, zf + 3.05), .006); f.put(letters('THE BINDERY', .15, M['pcr'], (u, .09, zf + 3.05), depth=.012, bevel=0)); continue
        s = 1 if i in (0, 3) else -1; c = 'blk' if i < 2 else 'pgr'; (shopwall(f, u - 2.0, u + 2.0, zf + .5, zf + 3.55, c, 4, base=c) if i in (0, 4) else (shopwall(f, u - 2.0 if s < 0 else u - .55, u + .55 if s < 0 else u + 2.0, zf + .5, zf + 3.55, c, 2, base=c), shopdoor(f, u + (1.3 if s < 0 else -1.3), 1.4, 3.5, c, .25, zf)))
    f.b('blk', (6.4, .06, .56), (-7.2, -2.24, zf + 4.02), .008); f.put(letters('SMALL FIRE COFFEE', .36, M['pyl'], (-7.2, -2.28, zf + 4.02), depth=.03, bevel=.004)); f.b('pgr', (6.4, .06, .56), (7.2, -2.24, zf + 4.02), .008); f.put(letters('PULP & PLATE PRINTS', .33, M['pcr'], (7.2, -2.28, zf + 4.02), depth=.03, bevel=.004)); neon(f, 'ROASTING NOW', -9.7, .1, zf + 2.9, .17, 'openr')
    f.put(turned(M, 'steel', [(0, 0), (.52, 0), (.52, .9), (0, .9)], (-9.6, 2.1, zf + .7), RX(0), 26)); f.put(turned(M, 'gold2', [(.52, 0), (.2, .35), (.2, .55), (.5, .9), (0, .9)], (-9.6, 2.1, zf + 1.6), segs=24)); f.put(pipe(M, 'steel', [(-9.6, 2.1, zf + 2.4), (-9.6, 2.1, zf + 3.6)], .12)); f.b('d_wood', (3.6, .6, 1.1), (-5.2, 2.2, zf + .55), .02, uv=1.); [f.b('mu_brown', (.6, .4, .7), (-11.0 + k * .62, 1.0, zf + .85), .1, 3) for k in range(2)]
    [f.b(c, (.7, .012, .95), (5.7 + k * .88, .7, zf + 2.0), .002) for k, c in enumerate(('por', 'psk', 'pyl', 'ppk'))]; [f.b(c, (.5, .014, .4), (5.7 + k * .88, .69, zf + 2.05), 0, tilt=RY(30 * k)) for k, c in enumerate(('pnv', 'pcr', 'pvi', 'pgr'))]; f.b('blk', (1.5, .9, .9), (9.4, 1.5, zf + .5), .04, 2); f.put(turned(M, 'blk', [(0, 0), (.5, 0), (.5, .1), (0, .1)], (9.4 - .8, 1.5, zf + 1.1), RY(90), 24)); f.put(turned(M, 'steel', [(0, -.6), (.17, -.6), (.17, .6), (0, .6)], (9.4, 1.5, zf + 1.15), RY(90), 20))
    skin(L, 'pr_buff', 0, top + .6, [], .4); inkhand(L, 0, 1.4, 13.0, 14.2); bo = [(u, 3.0, zf + k * fl + 1.0, zf + k * fl + 3.4) for k in range(1, n) for u in bays] + [(-9.6, 2.8, zf, zf + 3.0), (4.8, 1.1, zf, zf + 2.2)]; skin(b, 'pr_buff', 0, top + .5, bo, .4); [panes(b, o, r, hop=False) for o in bo[:-2]]; [b.b('zinc', (2.7, .05, .145), (-9.6, .18, zf + 2.95 - (k + .5) * .16), .018) for k in range(18)]; b.b('d_black', (1.1, .06, 2.2), (4.8, .14, zf + 1.1), .006); escape(M, P, b, 2.4, [zf + k * fl + .3 for k in range(1, n)], 1.6)
    [q.b('limew', (q.L + .06, .5, .1), (0, .16, top + z), .014, 2) for q, z in ((L, .65), (b, .55))]
    # the glass storey set back on the roof
    box(M, 'gravelr', (W - .6, D - .6, .06), (0, 0, top), 0); w = Wall(M, P, 15, ((2, -D / 2 + 3.4, 0), 0), 9)
    for x0, x1, y0, y1 in ((-5.5, 9.5, -D / 2 + 3.4, D / 2 - 2.5),): box(M, 'blk', (x1 - x0 + 1.4, y1 - y0 + 1.6, .26), ((x0 + x1) / 2, (y0 + y1) / 2 - .2, top + 3.2), .02); box(M, 'pnl_g', (x1 - x0, y1 - y0 - .3, 3.0), ((x0 + x1) / 2, (y0 + y1) / 2 + .3, top + 1.55), .004); [w.b('blk', (.08, .12, 3.05), (-7.5 + k * 1.5, -.1, top + 1.55), .004) for k in range(11)]; w.b('clear', (14.9, .01, 2.9), (0, -.08, top + 1.6), 0); w.b('winglow', (14.8, .01, 2.8), (0, .13, top + 1.6), 0)
    box(M, 'deckw', (15, 2.6, .1), (2, -D / 2 + 1.95, top + .12), .006, uv=.8); [box(M, 'cor', (1.6, .5, .55), (-4 + k * 2.6, -D / 2 + 1.0, top + .4), .01) for k in range(6)]; [clipped(M, P, -4 + k * 2.6 + q, -D / 2 + 1.0, .26, .5, k * 3 + int(q > 0)) and None for k in range(6) for q in (-.4, .4)]
    acunit(M, P, -8.5, 1, top); acunit(M, P, -8.5, 3.4, top); return done(M, P, 'the bindery: concrete and glass lofts', dir=(-.5, -1, .3), zoom=1.05)


def foodhall():
    """a long brick freight shed turned food hall: a monitor of glass down the roof, five big doors open to the walk, stalls inside, its name in lights on a steel frame"""
    M, P = new(); r = Rn(8); W, D, H = 34.0, 18.0, 6.2; f, b = Wall(M, P, W, ((0, -D / 2, 0), 0), 1), Wall(M, P, W, ((0, D / 2, 0), 180), 2); L, R_ = Wall(M, P, D - .72, ((-W / 2, 0, 0), -90), 3), Wall(M, P, D - .72, ((W / 2, 0, 0), 90), 4); us = [-13.4 + k * 6.7 for k in range(5)]; col = ('pr_brown', 'pr_wht')
    g = [(u, 4.6, .02, 4.3) for u in us]; sm = [(u + 3.35, .9, 1.4, 3.4) for u in us[:-1]]; skin(f, 'pr_wht', 0, H + .9, g + sm, .42); [arched(f, o, 'pr_wht', col, .5) for o in g]; [(arched(f, o, 'pr_wht', col, .16), panes(f, o, r, lit=1, hop=False)) for o in sm]
    f.b('pnv', (W, .02, .9), (0, -.012, .45), 0) if False else None; [f.b('pr_brown', (W + .06 + k * .1, .12 + k * .08, .13), (0, -.03 - k * .04, H + .1 + k * .13), .004, uv=1.8) for k in range(3)]; f.b('limew', (W + .2, .6, .14), (0, .05, H + .97), .016, 2)
    for i, u in enumerate(g):                                          # a glazed steel door in each, folded half open
        u = u[0]; y = .3; [f.b('blk', (.09, .12, 4.0), (u + s * 2.25, y, 2.0), .006) for s in (-1, 1)]; f.b('blk', (4.6, .12, .1), (u, y, 3.05), .006); [f.b('blk', (.05, .06, .9), (u - 2.3 + k * .92, y, 3.55), 0) for k in range(1, 5)]; f.b('clear', (4.5, .01, .95), (u, y + .02, 3.55), 0)
        for s in (-1, 1):
            for k in range(2): T = Matrix.Translation((u + s * (2.2 - .3 * k), y - .05 - .0 * k, 1.52)) @ RZ(s * (78 - 6 * k)); [f.b('blk', sz, tuple(T @ Vector(lo)), 0, tilt=RZ(s * (78 - 6 * k))) for sz, lo in (((1.05, .05, .07), (0 - s * .0, 0, 1.45)), ((1.05, .05, .07), (0, 0, -1.45)), ((1.05, .05, .05), (0, 0, 0)), ((.06, .05, 2.95), (.5, 0, 0)), ((.06, .05, 2.95), (-.5, 0, 0)))]; f.b('clear', (1.0, .008, 2.9), tuple(T @ Vector((0, 0, 0))), 0, tilt=RZ(s * (78 - 6 * k)))
    # inside: a floor, lamps, five stalls with counters, tables down the middle
    f.b('dockc', (W - 1, 8.4, .03), (0, 4.6, .02), 0, uv=.5); f.b('pr_brown', (W - 1, .1, H - .6), (0, 8.8, (H - .6) / 2), 0, uv=1.8); f.b('blk', (W - 1, 8.4, .05), (0, 4.6, H - .5), 0); f.b('winglow', (W - 2, .04, .5), (0, 8.7, 4.6), 0)
    st = (('HOT CHICKEN', 'por'), ('DUMPLINGS', 'ppk'), ('OYSTERS', 'pbl'), ('TACOS', 'pyl'), ('SWEET TOOTH', 'pgr'))
    for u, (t, c) in zip(us, st):
        f.b(c, (4.8, .7, 1.1), (u, 6.4, .55), .02, 2); f.b('limew', (5.0, .85, .06), (u, 6.35, 1.13), .01, 2); f.b(c, (5.0, .16, .7), (u, 6.3, 3.0), .02, 2); f.put(letters(t, .38, M['pcr'], (u, 6.2, 3.0), depth=.03, bevel=.003)); [f.b('blk', (.06, .06, 1.6), (u + s * 2.4, 6.3, 1.95), 0) for s in (-1, 1)]; shelves(f, u - 2.2, u + 2.2, 8.2, 1.4, int(u) + 40, 3); [f.put(turned(M, 'porchl', [(0, .14), (.12, .08), (.16, 0), (0, -.02)], (u + q, 6.2, 2.35), segs=14)) for q in (-1.4, 0, 1.4)]
        for q in (-1.3, 1.3): f.put(pipe(M, 'ironk', [(u + q, 3.2, H - .5), (u + q, 3.2, 3.5)], .008)); f.put(turned(M, 'blk', [(.03, .3), (.08, .26), (.3, 0), (.28, 0), (.06, .22)], (u + q, 3.2, 3.2), segs=22)); f.put(turned(M, 'porchl', [(0, .1), (.09, .08), (0, .02)], (u + q, 3.2, 3.2), segs=12))
        f.b('d_wood', (3.6, .8, .06), (u, 3.2, .78), .012, uv=1.); [f.b('d_wood', (3.6, .3, .05), (u, 3.2 + s * .78, .46), .01, uv=1.) for s in (-1, 1)]; [f.b('blk', (.06, 1.7, .04), (u + s * 1.4, 3.2, .42), 0) or f.b('blk', (.06, .06, .76), (u + s * 1.4, 3.2, .38), 0) for s in (-1, 1)]
    # the sign on the roof edge: channel letters with bulbs on a steel frame
    z = H + 1.1; [f.b('blk', (.07, .07, 2.3), (-7.5 + k * 2.5, .3, z + 1.15), 0) for k in range(7)]; [f.b('blk', (15.4, .06, .07), (0, .3, z + q), 0) for q in (.3, 2.1)]; [f.put(pipe(M, 'blk', [(-7.5 + k * 2.5, .3, z + 2.2), (-7.5 + k * 2.5, 2.2, z - .2)], .025)) for k in range(7)]; f.put(letters('FREIGHT HALL', 1.65, M['por'], (0, .14, z + 1.25), depth=.16, bevel=.012)); f.put(letters('FREIGHT HALL', 1.65, M['mqwhite'], (0, .03, z + 1.25), depth=.02, bevel=0)) if False else None; [f.put(turned(M, 'porchl', [(0, 0), (.05, 0), (.045, .05), (0, .06)], (-7.6 + k * .4, .16, z + .33), segs=8)) for k in range(39)]
    # its roof: a low slope, the glass monitor along the ridge
    box(M, 'zinc', (W - .6, D - .6, .08), (0, 0, H), 0); [ST.add('zinc', (.04, D - .7, .05), (0, 0, 0), 0, Matrix.Translation((-W / 2 + .5 + k * .6, 0, H + .06))) for k in range(int((W - 1) / .6) + 1)]; mw, mh = 5.0, 2.0
    for s in (-1, 1): w = Wall(M, P, W - 8, ((0, s * mw / 2, 0), 0 if s < 0 else 180), 7); o = (0, W - 8.2, H + .5, H + mh); panes(w, o, r, px=.8, pz=.7, lit=1, deep=.02, hop=False); w.b('blk', (W - 8, .12, .5), (0, .04, H + .27), 0)
    [box(M, 'blk', (.1, mw, mh + .2), (s * (W / 2 - 4), 0, H + mh / 2), 0) for s in (-1, 1)]; box(M, 'zinc', (W - 7, mw + 1.0, .12), (0, 0, H + mh + .15), .01)
    skin(R_, 'pr_red', 0, H + .6, [(0, 1.4, .1, 2.6)], .4); skin(L, 'pr_red', 0, H + .6, [], .4); shopdoor(R_, 0, 1.4, 2.5, 'blk', .2, .08); ghostsign(L, 0, 3.7, [('EASTERN FREIGHT', .8), ('AND TRANSFER CO.', .62)], W=10, H=2.8, seed=3); bo = [(u, 3.0, .6, 3.6) for u in us]; skin(b, 'pr_brown', 0, H + .4, bo, .4); dock(M, P, b, -16, 16, .6, 1.8, (4.3, 2.0), 1, rail_=False)
    for o in bo: [b.b('zinc', (2.9, .05, .145), (o[0], .18, 3.55 - (k + .5) * .16), .018) for k in range(18)]
    [q.b('limew', (q.L + .06, .5, .1), (0, .16, H + z), .014, 2) for q, z in ((L, .65), (R_, .65), (b, .45))]; [P.append(turned(M, 'galv', [(0, 1.6), (.45, 1.5), (.45, 1.25), (.28, 1.2), (.28, 0), (0, 0)], (x, 5.6, H), segs=18)) for x in us]; return done(M, P, 'a freight shed turned food hall', dir=(.45, -1, .32), zoom=1.05)


def brewery():
    """a one-storey works with a stepped parapet: the brewhouse behind glass, a big door up, a grain silo at its side, long tables under strings of bulbs"""
    M, P = new(); r = Rn(6); W, D, H = 18.0, 13.0, 5.6; f, b = Wall(M, P, W, ((0, -D / 2, 0), 0), 1), Wall(M, P, W, ((0, D / 2, 0), 180), 2); L, R_ = Wall(M, P, D - .72, ((-W / 2, 0, 0), -90), 3), Wall(M, P, D - .72, ((W / 2, 0, 0), 90), 4); O = [(-5.6, 4.6, .5, 4.1), (.2, 4.2, .02, 4.1), (5.6, 3.4, .5, 4.1)]
    skin(f, 'pr_brown', 0, H + .7, O, .42); f.b('pr_brown', (9, .42, .9), (0, .21, H + 1.15), 0, uv=1.8); f.b('pr_brown', (4.4, .42, .7), (0, .21, H + 1.95), 0, uv=1.8); [f.b('limew', (l, .52, .12), (x, .19, z), .014, 2) for l, x, z in ((4.6, 6.75, H + .76), (4.6, -6.75, H + .76), (2.5, 3.4, H + 1.66), (2.5, -3.4, H + 1.66), (4.6, 0, H + 2.36))]; [f.b('limew', (o[1] + .4, .2, .24), (o[0], -.03, o[3] + .12), .012, 2) for o in O]
    panes(f, O[0], r, px=.76, pz=.72, lit=1, hop=False); panes(f, O[2], r, px=.68, pz=.72, lit=1, hop=False); f.b('blk', (4.2, .3, .4), (.2, .2, 3.9), .01); [f.b('zinc', (4.1, .05, .15), (.2, .2, 3.62 - k * .16), .018) for k in range(3)]; f.b('dockc', (W - 1, 7, .03), (0, 4.0, .02), 0, uv=.5); f.b('winglow', (W - 1, .04, 4.6), (0, 7.6, 2.5), 0)
    for k in range(5):                                                 # the tanks, steel and copper
        x = -7.2 + k * 1.55; m = 'gold2' if k == 1 else 'steel'; f.put(turned(M, m, [(0, .5), (.18, .55), (.62, 1.1), (.62, 2.9), (.5, 3.2), (.14, 3.4), (.14, 3.7), (0, 3.7)], (x, 2.6, 0), segs=28)); [f.put(pipe(M, 'steel', [(x + .45 * math.cos(a), 2.6 + .45 * math.sin(a), 0), (x + .5 * math.cos(a), 2.6 + .5 * math.sin(a), 1.1)], .04)) for a in (.8, 2.4, 3.9, 5.5)]
    f.put(pipe(M, 'steel', [(-7.2, 2.6, 3.7), (-7.2, 2.6, 4.2), (-1.0, 2.6, 4.2), (-1.0, 2.6, 3.7)], .05)); f.b('d_wood', (6.4, .7, 1.12), (4.6, 4.2, .56), .02, uv=1.); f.b('limew', (6.6, .85, .06), (4.6, 4.15, 1.15), .012); [f.put(turned(M, ('por', 'blk', 'pyl', 'pgr', 'ppk')[k % 5], [(0, 0), (.03, 0), (.045, .3), (0, .34)], (2.6 + k * .42, 4.4, 1.45), segs=10)) for k in range(10)]; f.b('steel', (4.4, .1, .1), (4.5, 4.45, 1.4), .02)
    f.b('blk', (8.6, .08, .95), (0, -.06, H + .98), .01); f.put(letters('LAST PRESS BREWING CO.', .5, M['pcr'], (0, -.12, H + .98), depth=.04, bevel=.005)); f.b('pyl', (1.0, .06, 1.0), (0, -.05, H + 1.9), .02, tilt=RY(45)); goose(f, 0, 8.4, H + 1.6, 4)
    skin(L, 'pr_brown', 0, H + .4, [], .4); skin(R_, 'pr_brown', 0, H + .4, [], .4); skin(b, 'pr_brown', 0, H + .4, [(5, 1.1, .1, 2.3), (-4, 3.0, .1, 3.2)], .4); b.b('d_black', (1.1, .06, 2.2), (5, .14, 1.2), .006); [b.b('zinc', (2.9, .05, .145), (-4, .18, 3.12 - (k + .5) * .16), .018) for k in range(19)]; [q.b('limew', (q.L + .06, .5, .1), (0, .16, H + .45), .014, 2) for q in (L, R_, b)]; box(M, 'silver', (W - .5, D - .5, .06), (0, 0, H - .1), 0); acunit(M, P, 3, 3, H - .1); acunit(M, P, -3, 3, H - .1)
    poly, disc, sw = paint(L); [sw(c, [(-6, .8 + k * .52), (-2.5, 1.7 + k * .52 + (k % 2) * .3), (1.5, .9 + k * .52), (6.1, 2.1 + k * .5)], .5, k) for k, c in enumerate(('pnv', 'pbl', 'psk', 'pcr', 'pyl', 'por', 'ppk'))]; sx, sy = W / 2 + 1.6, 2.5
    P.append(turned(M, 'zinc', [(0, 1.2), (.2, 1.25), (1.15, 2.7), (1.15, 7.4), (1.0, 7.7), (.25, 8.3), (0, 8.35)], (sx, sy, 0), segs=40)); [iron(M, P, [(sx + 1.0 * a, sy + 1.0 * c, 0), (sx + 1.0 * a, sy + 1.0 * c, 3.0)], .07, 'zinc') for a, c in ((.7, .7), (-.7, .7), (.7, -.7), (-.7, -.7))]; [P.append(C.tube('sr', [(sx + 1.17 * math.cos(TAU * k / 32), sy + 1.17 * math.sin(TAU * k / 32), z) for k in range(32)], radius=.025, mat=M['zinc'], res=1, bevel_res=1, closed=True)) for z in (2.8, 3.9, 5.0, 6.1, 7.2)]
    P.append(at(letters('LP', 1.1, M['pnv'], (0, 0, 0), depth=.02, bevel=0), (sx, sy - 1.17, 5.5))); y0 = -D / 2; pts = [(-8.6, y0 - 6.2), (-2.9, y0 - 6.2), (2.9, y0 - 6.2), (8.6, y0 - 6.2)]
    for x, y in pts: iron(M, P, [(x, y, 0), (x, y, 3.4)], .045, 'blk'); P.append(turned(M, 'cor', [(0, 0), (.34, 0), (.4, .6), (.36, .6), (.3, .5), (0, .5)], (x, y, 0), segs=20))
    for (x, y), nx in zip(pts, pts[1:] + [None]): lights(M, P, (x, y, 3.35), (x, y0 - .02, 4.5), .5); nx and lights(M, P, (x, y, 3.35), (*nx, 3.35), .4)
    for i, x in enumerate((-5.8, 5.8)): [table(M, P, x + q, y0 - 2.6 - 2.1 * j, 0) for q in (0,) for j in (0, 1)]
    return done(M, P, 'a brewery in an old works', dir=(.45, -1, .32), zoom=1.05)


def table(M, P, x, y, z, m='deckw'):
    """a long picnic table"""
    [box(M, m, (2.4, .13, .045), (x, y + (k - 2.5) * .14, z + .75), .006, uv=.9) for k in range(6)]; [box(M, m, (2.4, .13, .045), (x, y + s * (.72 + k * .14), z + .45), .006, uv=.9) for s in (-1, 1) for k in (0, 1)]
    for q in (-.85, .85): [bar(M, P, (x + q, y + s * .3, z + .73), (x + q, y + s * .62, z), .1, .045, 'blk') for s in (-1, 1)]; box(M, 'blk', (.05, 1.7, .08), (x + q, y, z + .39), .004); box(M, 'blk', (.05, .8, .06), (x + q, y, z + .7), .004)


def newflats():
    """the new one: five storeys of dark and ochre panels over a glass ground floor, balconies hung on it, a yoga studio and a leasing office"""
    M, P = new(); r = Rn(14); W, D, zf, fl, n = 22.0, 15.0, .15, 3.1, 5; g = 4.3; top = g + (n - 1) * fl; f, b = Wall(M, P, W, ((0, -D / 2, 0), 0), 1), Wall(M, P, W, ((0, D / 2, 0), 180), 2); L, R_ = Wall(M, P, D - .72, ((-W / 2, 0, 0), -90), 3), Wall(M, P, D - .72, ((W / 2, 0, 0), 90), 4); us = [-9.2 + k * 3.68 for k in range(6)]
    O = [(u, 1.9 if (i + k) % 2 else 2.4, g + k * fl + .12, g + k * fl + 2.55) for k in range(n - 1) for i, u in enumerate(us)]; skin(f, 'pnl_g', g, top + .9, O, .3)
    for k in range(n - 1):
        for i, u in enumerate(us):
            o = O[k * 6 + i]; wd = o[1]; f.b('pnl_g', (wd, .08, .06), (u, .1, o[2] + .03), 0); [f.b('blk', (.06, .08, 2.43), (u + s * (wd / 2 - .03), .1, (o[2] + o[3]) / 2), 0) for s in (-1, 0, 1)]; f.b('blk', (wd, .08, .06), (u, .1, o[3] - .03), 0); f.b('clear', (wd - .1, .008, 2.4), (u, .12, (o[2] + o[3]) / 2), 0); f.b('winglow' if r.random() < .5 else 'black', (wd + .3, .02, 2.45), (u, 2.2, (o[2] + o[3]) / 2), 0); r.random() < .5 and f.b('cream', (wd * .46, .02, 2.35), (u - wd * .25, .22, (o[2] + o[3]) / 2), 0)
            if (i + k) % 2 == 0:                                       # a balcony: slab, glass front, what people keep there
                z = g + k * fl + .06; f.b('pnl_w', (2.9, 1.35, .16), (u, -.68, z), .01); [f.b('blk', (.05, .05, 1.05), (u + q, -1.3, z + .6), 0) for q in (-1.4, 0, 1.4)]; f.b('clear', (2.8, .014, .9), (u, -1.3, z + .58), 0); f.b('blk', (2.9, .07, .05), (u, -1.3, z + 1.12), .006); [f.b('clear', (.014, 1.25, .9), (u + s * 1.42, -.68, z + .58), 0) for s in (-1, 1)]; c = r.randrange(4); (fern(M, P, f, u - 1.0, -.9, z + .08, k * 6 + i) if c < 2 else f.b('bikeb', (1.3, .1, .5), (u + .4, -1.0, z + .5), .05, 3) if c == 2 else f.b('d_wood', (.6, .5, .45), (u + .7, -.8, z + .3), .03, 2))
            else: f.b('pnl_o' if (i * 3 + k) % 4 < 2 else 'pnl_w', (1.1, .05, fl - .06), (u + (1.55 if i < 5 else -1.6), -.025, g + (k + .5) * fl), .004)
    [f.b('black', (W, .012, .02), (0, -.004, g + k * fl), 0) for k in range(n)]; [f.b('black', (.02, .012, top - g), (-W / 2 + k * 1.84, -.004, (g + top) / 2), 0) for k in range(1, 12)]
    f.b('pnl_w', (W + .3, 1.0, .35), (0, -.2, g - .15), .012); [f.b('blk', (.3, .3, g - .3), (-W / 2 + .3 + k * (W - .6) / 6, .2, (g - .3) / 2), .01) for k in range(7)]; f.b('dockc', (W, 1.0, zf), (0, -.1, zf / 2), 0)
    for i in range(6):
        u = -W / 2 + .3 + (i + .5) * (W - .6) / 6
        if i in (1, 4): shopdoor(f, u, 1.7, 3.4, 'blk', .4, zf); [f.b('clear', (.8, .01, 3.5), (u + s * 1.27, .4, zf + 1.8), 0) for s in (-1, 1)]; f.b('clear', (3.3, .01, .4), (u, .4, zf + 3.65), 0)
        else: shopwall(f, u - 1.62, u + 1.62, zf + .1, zf + 3.85, 'blk', 2, base='blk', trans=0)
    f.put(letters('STILLWATER YOGA', .3, M['white'], (-7.2, -.72, g - .15), depth=.02, bevel=0)); f.put(letters('THE GALLEY  ·  NOW LEASING', .3, M['white'], (5.2, -.72, g - .15), depth=.02, bevel=0)); [f.b(c, (.6, .02, 1.7), (-9.4 + k * .8, 1.2, zf + .9), .01) for k, c in enumerate(('ppk', 'pvi', 'psk', 'pgr'))]; f.b('por', (2.2, .014, 1.6), (9.1, .12, zf + 2.2), 0); f.put(letters('1 MONTH', .3, M['white'], (9.1, .11, zf + 2.45), depth=.002, bevel=0)); f.put(letters('FREE', .42, M['white'], (9.1, .11, zf + 1.95), depth=.002, bevel=0))
    for q in (L, R_, b):
        xs = (-4.6, 0, 4.6) if q is not b else us; oo = [(u, 1.7, g + k * fl + .7, g + k * fl + 2.5) for k in range(n - 1) for u in xs] if q is not L else []; bk = [(us[1], 3.0, .1, 3.2), (us[4], 1.1, .1, 2.3)] if q is b else []; skin(q, 'pr_buff', 0, g, bk, .3); skin(q, 'pnl_w' if q is not L else 'pnl_g', g, top + .9, oo, .3)
        for o in oo: [q.b('blk', (.06, .08, 1.8), (o[0] + s * .82, .1, (o[2] + o[3]) / 2), 0) for s in (-1, 0, 1)]; [q.b('blk', (1.7, .08, .06), (o[0], .1, z), 0) for z in (o[2] + .03, o[3] - .03)]; q.b('clear', (1.6, .008, 1.7), (o[0], .12, (o[2] + o[3]) / 2), 0); q.b('winglow' if r.random() < .5 else 'black', (1.7, .02, 1.8), (o[0], .8, (o[2] + o[3]) / 2), 0)
        [q.b('black', (q.L, .012, .02), (0, -.004, g + k * fl), 0) for k in range(n)]; bk and ([q.b('zinc', (2.9, .05, .145), (us[1], .18, 3.12 - (k + .5) * .16), .018) for k in range(19)], q.b('d_black', (1.1, .06, 2.2), (us[4], .14, 1.2), .006))
    [q.b('blk', (q.L + .1, .4, .08), (0, .14, top + .94), .01) for q in (f, L, R_, b)]; roofs(M, P, W, D, top, 9); return done(M, P, 'new flats over shops', dir=(.5, -1, .3), zoom=1.05)


def garage():
    """the last garage on the street: two bays, one door up with a car on the lift, tyres, an office with a hand-painted sign; the owner won't sell"""
    M, P = new(); r = Rn(2); W, D, H = 15.0, 10.0, 4.5; f, b = Wall(M, P, W, ((0, -D / 2, 0), 0), 1), Wall(M, P, W, ((0, D / 2, 0), 180), 2); L, R_ = Wall(M, P, D - .72, ((-W / 2, 0, 0), -90), 3), Wall(M, P, D - .72, ((W / 2, 0, 0), 90), 4); O = [(-4.9, 3.6, .02, 3.3), (-.7, 3.6, .02, 3.3), (4.7, 3.4, 1.0, 2.7), (2.2, 1.0, .02, 2.3)]
    skin(f, 'pr_wht', 0, H + .4, O, .3); f.b('pbl', (W, .012, 1.0), (0, -.008, 3.98), 0); [f.b('pbl', (x1 - x0, .012, .95), ((x0 + x1) / 2, -.008, .475), 0) for x0, x1 in ((-7.5, -6.7), (-3.1, -2.5), (1.1, 1.7), (2.7, 7.5))]; f.put(letters("MOSES AUTO REPAIR", .62, M['pyl'], (0, -.016, 4.02), depth=.002, bevel=0)); f.put(letters('BRAKES · TUNE UPS · STATE INSPECTION', .2, M['pbl'], (4.7, -.012, 3.05), depth=.002, bevel=0)); f.put(letters('NOT FOR SALE', .3, M['por'], (4.7, -.016, .5), depth=.002, bevel=0))
    [f.b('pcr', (3.5, .05, .5), (-4.9, .15, 3.0 - k * .52), .02) for k in range(6)]; [f.b('clear', (.7, .012, .3), (-4.9 + q * 1.1, .12, 1.96), 0) for q in (-1, 0, 1)]; [f.b('pcr', (3.5, .5, .05), (-.7, .4 + k * .52, 3.2), .02) for k in range(5)]
    f.b('dockc', (8.6, 7.5, .03), (-2.8, 4, .02), 0, uv=.5); f.b('pr_buff', (8.6, .1, 4), (-2.8, 7.6, 2), 0, uv=1.8); [f.b('pr_buff', (.1, 7.5, 4), (x, 4, 2), 0, uv=1.8) for x in (-7.0, 1.5)]; f.b('winglow', (7.6, .3, .06), (-2.8, 3.6, 3.95), 0)
    for s in (-1, 1): f.b('pbl', (.22, .3, 3.0), (-.7 + s * 1.45, 3.6, 1.5), .02); [f.b('pbl', (1.0, .1, .08), (-.7 + s * .9, 3.6 + q * 1.0, 1.55), .01) for q in (-1, 1)]
    o = C.loft('car', [[(-.7 + a * .86 * k, y, 1.65 + z) for a, z in ((-1, .28), (-.98, .75), (-.72, .8 + h), (.72, .8 + h), (.98, .75), (1, .28))] for y, k, h in ((1.3, .9, .02), (2.5, 1, .06), (3.0, 1, .5), (4.5, 1, .52), (5.2, 1, .1), (5.9, .92, .05))], M['mu_red'], cap_start=True, cap_end=True, smooth=False); f.put(o); [f.put(at(turned(M, 'rubber', [(0, -.1), (.2, -.1), (.33, -.09), (.33, .09), (.2, .1), (0, .1)], segs=22), (-.7 + s * .8, y, 1.7), RY(90))) for s in (-1, 1) for y in (2.0, 5.0)]
    f.b('sg_r', (1.1, .5, 1.2), (-2.2, 6.9, .6), .02, 2); [f.b('steel', (1.0, .02, .015), (-2.2, 6.64, .2 + k * .2), 0) for k in range(5)]; shelves(f, -6.6, -3.0, 7.3, .8, 3, 5, ('blk', 'sg_y', 'sg_r', 'white', 'pbl')); sash(f, O[2], 'vinyl', bars=True); neon(f, 'OPEN', 5.6, .06, 2.35, .2, 'openr'); door(f, 2.2, 1.0, 0, 2.28, 'd_blue', 'sashw', trans=False, light=True)
    for k in range(3): [P.append(turned(M, 'rubber', [(.2, 0), (.33, .02), (.35, .06), (.35, .16), (.33, .2), (.2, .22), (.2, 0)], (3.4 + k * .8 + r.uniform(-.03, .03), -D / 2 - .5, j * .225), segs=22)) for j in range((5, 4, 6)[k])]
    skin(L, 'pr_wht', 0, H + .3, [], .3); skin(R_, 'pr_wht', 0, H + .3, [], .3); skin(b, 'pr_wht', 0, H + .3, [(2, 1.0, .1, 2.2)], .3); b.b('d_black', (1.0, .06, 2.1), (2, .12, 1.15), .006); [q.b('concr', (q.L + .06, .4, .08), (0, .12, H + z), .012, 2) for q, z in ((f, .44), (L, .34), (R_, .34), (b, .34))]; box(M, 'silver', (W - .5, D - .5, .06), (0, 0, H - .1), 0); acunit(M, P, 4, 2, H - .1)
    P.append(turned(M, 'galv', [(0, 0), (.1, 0), (.08, 5.6), (0, 5.6)], (6.6, -D / 2 - 2.0, 0), segs=14)); box(M, 'pbl', (.24, 1.9, 1.5), (6.6, -D / 2 - 2.0, 5.2), .05, 3); [P.append(at(letters(t, q, M['pyl'], (0, 0, 0), depth=.004, bevel=0), (6.6 + s * .123, -D / 2 - 2.0, z), RZ(90 * s))) for t, q, z in (('MOSES', .5, 5.45), ('AUTO', .42, 4.95)) for s in (-1, 1)]
    return done(M, P, 'the last garage on the street', dir=(-.4, -1, .3), zoom=1.05)


def studios():
    """a row of low garage studios, each roll door painted by who works behind it; one is up on a painter at an easel"""
    M, P = new(); r = Rn(12); n, B_ = 6, 4.0; W, D, H = n * B_, 7.5, 3.9; f, b = Wall(M, P, W, ((0, -D / 2, 0), 0), 1), Wall(M, P, W, ((0, D / 2, 0), 180), 2); L, R_ = Wall(M, P, D - .72, ((-W / 2, 0, 0), -90), 3), Wall(M, P, D - .72, ((W / 2, 0, 0), 90), 4); us = [-W / 2 + (k + .5) * B_ for k in range(n)]; O = [(u, 3.0, .02, 2.95) for u in us]; skin(f, 'pr_brown', 0, H + .4, O, .3)
    cs = (('pnv', 'por', 'pyl'), ('ppk', 'pcr', 'pvi'), None, ('psk', 'pnv', 'pyl'), ('pgr', 'pcr', 'por'), ('pyl', 'pbl', 'ppk'))
    for k, u in enumerate(us):
        f.b('blk', (3.3, .3, .34), (u, .0, 3.12), .02, 2); f.b('steel', (.3, .03, .3), (u + 1.76, -.02, 2.2), .008); f.put(letters(str(k + 1), .22, M['pnv'], (u + 1.76, -.04, 2.2), depth=.004, bevel=0)); w = f
        if cs[k] is None:
            f.b('dockc', (3.8, 5.5, .03), (u, 3, .02), 0, uv=.5); f.b('artwall', (3.8, .06, 3.4), (u, 5.6, 1.7), 0); [f.b('artwall', (.06, 5.4, 3.4), (u + s * 1.85, 3, 1.7), 0) for s in (-1, 1)]; [f.b(c, (a, .05, h), (u + x, 5.52, z), .004) for c, a, h, x, z in (('ppk', .9, 1.2, -1.1, 1.9), ('psk', 1.2, .8, .2, 2.2), ('pyl', .7, .9, 1.3, 1.8))]
            f.b('pcr', (1.3, .05, 1.5), (u - .3, 2.6, 1.75), .006, tilt=RX(-8)); f.b('por', (.7, .012, .8), (u - .4, 2.55, 1.8), 0, tilt=RX(-8)); [f.b('d_wood', (.06, .05, 2.4), (u - .3 + s * .5, 2.75, 1.2), .004, tilt=RY(s * 9)) for s in (-1, 1)]; f.b('d_wood', (1.1, .6, .06), (u + 1.2, 2.2, .8), .01); [f.put(turned(M, c, [(0, 0), (.06, 0), (.06, .14), (0, .14)], (u + .85 + j * .17, 2.2, .83), segs=12)) for j, c in enumerate(('por', 'pbl', 'pyl', 'ppk', 'pgr'))]; [f.b('blk', (2.9, .05, .14), (u, .16, 2.85 - j * .15), .016) for j in range(2)]; continue
        a, c, e = cs[k]; [f.b(a, (2.9, .05, .145), (u, .16, 2.9 - (j + .5) * .16), .018) for j in range(18)]; poly, disc, sw = paint(f, .128)
        if k == 0: disc(c, u, 1.5, .95, 1); disc(a, u + .2, 1.65, .7, 2); disc(e, u + .75, 2.2, .16, 2)
        if k == 1: [sw((c, e)[j % 2], [(u - 1.42, .5 + j * .4), (u - .5, .85 + j * .4), (u + .5, .45 + j * .4), (u + 1.42, .8 + j * .4)], .2, 1) for j in range(5)]
        if k == 3: [poly((c, e)[j % 2], [(u - 1.2 + j * .6, .3), (u - .65 + j * .6, .3), (u - .1 + j * .3, 2.6), (u - .4 + j * .3, 2.6)], 1 + j) for j in range(4)]
        if k == 4: [disc((c, e)[(i + j) % 2], u - 1.0 + i * .66, .55 + j * .62, .25, 1, 20) for i in range(4) for j in range(4)]
        if k == 5: f.put(letters('PLAY', .92, M[c], (u, .122, 1.95), depth=.002, bevel=0)); f.put(letters('LOUD', .92, M[e], (u, .122, .95), depth=.002, bevel=0))
    [q.b('concr', (q.L + .06, .4, .08), (0, .12, H + .44), .012, 2) for q in (f, L, R_, b)]; [skin(q, 'pr_brown', 0, H + .4, [], .3) for q in (L, R_, b)]; box(M, 'silver', (W - .5, D - .5, .06), (0, 0, H), 0); goose(f, 0, W - 1, 3.6, n); return done(M, P, 'painted garage studios', dir=(.4, -1, .3), zoom=1.05)


def sculpt_a():
    """rings of rusted steel leaning on each other, on a concrete pad"""
    M, P = new(); P.append(turned(M, 'dockc', [(0, 0), (2.6, 0), (2.55, .28), (0, .3)], segs=40))
    for R, x, y, rx, rz in ((1.75, -.35, 0, 14, 20), (1.35, .75, .3, -18, -38), (.95, -.1, -.75, 24, 75)): T = Matrix.Translation((x, y, .28 + R * math.cos(math.radians(rx)) + .02)) @ RZ(rz) @ RX(rx); P.append(at(C.loft('rg', [[((R - q) * math.cos(TAU * k / 48), yy, (R - q) * math.sin(TAU * k / 48)) for q, yy in ((0, -.22), (0, .22), (.2, .22), (.2, -.22))] for k in range(48)], M['cor'], closed=True, loop=True, smooth=False) if False else C.tube('rg', [(R * .93 * math.cos(TAU * k / 56), 0, R * .93 * math.sin(TAU * k / 56)) for k in range(56)], radius=.15, mat=M['cor'], res=1, bevel_res=3, closed=True), (0, 0, 0), T))
    return done(M, P, 'a sculpture of steel rings', dir=(.5, -1, .3))


def sculpt_b():
    """a tall stack of painted blocks, each turned on the last"""
    M, P = new(); box(M, 'dockc', (1.8, 1.8, .3), (0, 0, .15), .02); z = .3; r = Rn(3)
    for k, c in enumerate(('por', 'pcr', 'pbl', 'pyl', 'ppk', 'pgr', 'pcr', 'pnv')): h = r.uniform(.45, .75); s = r.uniform(.55, .95); box(M, c, (s, s, h), (r.uniform(-.1, .1), r.uniform(-.1, .1), z + h / 2), .02, 2, rot=RZ(k * 17)) if False else ST.add(c, (s, s, h), (0, 0, 0), .02, Matrix.Translation((r.uniform(-.1, .1), r.uniform(-.1, .1), z + h / 2)) @ RZ(k * 17)); z += h
    return done(M, P, 'a stack of painted blocks', dir=(.5, -1, .2))


def yard():
    """a gravel yard's furniture as one piece: two long tables, planters of grass, poles with strings of bulbs over them"""
    M, P = new(); r = Rn(7); [table(M, P, x, 0, 0) for x in (-1.9, 1.9)]; pts = [(-3.8, -2.1), (3.8, -2.1), (3.8, 2.1), (-3.8, 2.1)]
    for x, y in pts:
        box(M, 'cor', (.8, .8, .62), (x, y, .31), .012); iron(M, P, [(x, y, .5), (x, y, 3.5)], .04, 'blk')
        for k in range(46): h = r.uniform(.4, .9); ST.add(('leaf', 'leaf_lite')[k % 2], (.01, .03, h), (0, 0, 0), 0, Matrix.Translation((x + r.uniform(-.3, .3), y + r.uniform(-.3, .3), .58)) @ RX(r.uniform(-24, 24)) @ RY(r.uniform(-24, 24)) @ Matrix.Translation((0, 0, h / 2)))
    [lights(M, P, (*a, 3.45), (*b, 3.45), .3) for a, b in zip(pts, pts[1:] + pts[:1])]; [lights(M, P, (*pts[a], 3.45), (*pts[b], 3.45), .45) for a, b in ((0, 2), (1, 3))]; return done(M, P, 'tables under strings of bulbs', dir=(.4, -1, .4))


def sign():
    """the district's marker: tall rusted steel letters standing on a rail bed"""
    M, P = new(); [box(M, 'stave', (.24, 1.5, .16), (-2.6 + k * .58, 0, .08), .012) for k in range(10)]; [box(M, 'zinc', (5.8, .07, .13), (0, s * .5, .225), .01) for s in (-1, 1)]; P.append(at(letters('PRESS ROW', 1.05, M['cor'], (0, 0, 0), depth=.24, bevel=.01), (0, .12, .85))); [box(M, 'blk', (5.4, .1, .06), (0, 0, z), .006) for z in (.31, )]
    return done(M, P, 'the district marker', dir=(.4, -1, .25))


BUILD = dict(pr_loft_a=loft_a, pr_loft_b=loft_b, pr_loft_c=lambda: loft_a(1), pr_foodhall=foodhall, pr_brewery=brewery, pr_newflats=newflats, pr_garage=garage, pr_studios=studios, pr_rings=sculpt_a, pr_stack=sculpt_b, pr_yard=yard, pr_sign=sign)
if __name__ == '__main__':
    C.run(BUILD)
