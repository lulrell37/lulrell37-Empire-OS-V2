"""What stands in downtown's yards, pocket parks and along its kerbs (owner, 2026-12-25: "the objects as well … go all out"; src/downtownPlan.js says where).
Looked at first: New York's pocket parks (a wall of water, loose chairs under thin trees, bowls of flowers), Boise's and Minneapolis' street
standards (brick strip by the kerb, trees in iron grates about 9 m apart), courtyards with seat-wall beds. Our own designs.
    .tools/blender.sh -b -t 3 --python tools/city/downtown.py -- [look] [dt_bed dt_beds dt_grate dt_cafe dt_parasol dt_water dt_bowl dt_kiosk dt_post]
Front to -Y (the game's +Z), origin in the middle on the ground.
"""
import os, sys, math, random
import bpy
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import rstreet as S
from rstreet import C, F, K, at, ST, flat, glow, letters, pipe, turned, RX, RY, RZ, TAU, Leafage, bromeliad
C.PREVIEW_DIR = os.path.join(F.ROOT, 'scratch', 'office-look3', 'out', 'dt')
os.makedirs(C.PREVIEW_DIR, exist_ok=True)
pbr = lambda n, a, t, **k: (lambda: C.pbr(n, asset=a, tint=t, size=1024, nsize=1024, **k))
F.Lazy.MAKE.update({
    'gran': pbr('dt_granite', 'Concrete034', (0.40, 0.385, 0.36), mix=0.55, rough=0.62, normal=0.7),
    'grand': pbr('dt_granite_dark', 'Concrete034', (0.12, 0.118, 0.115), mix=0.8, rough=0.35, normal=0.5),
    'slate': pbr('dt_slate', 'Rock035', (0.17, 0.155, 0.14), mix=0.6, rough=0.4, normal=1.3),
    'teak': pbr('dt_teak', 'Wood049', (0.40, 0.24, 0.13), mix=0.55, rough=0.55, normal=0.8),
    'powder': lambda: flat('dt_powder_green', (0.05, 0.10, 0.08), 0.42, coat=0.25),
    'cream': pbr('canvas_dt_cream', 'Fabric026', (0.72, 0.66, 0.54), mix=0.85, rough=0.9, normal=0.6),
    'blade': lambda: flat('dt_leaf_blade', (0.115, 0.17, 0.045), 0.6),
    'straw': lambda: flat('dt_leaf_straw', (0.36, 0.29, 0.13), 0.75),
    'plume': lambda: flat('dt_leaf_plume', (0.42, 0.20, 0.22), 0.9),
    'pet_y': lambda: flat('dt_petal_yellow', (0.80, 0.46, 0.03), 0.6),
    'pet_p': lambda: flat('dt_petal_pink', (0.62, 0.07, 0.17), 0.6),
    'pet_w': lambda: flat('dt_petal_white', (0.78, 0.76, 0.70), 0.6),
    'lit': lambda: glow('rs_shoplight', (0.95, 0.92, 0.85), (1.0, 0.86, 0.66), 1.0),
})
ORIGIN = {'origin': (0, 0, 0)}


def leaves(M, P, pts, r, l0, n=1):
    """leaves on short stems, thick enough that the soil only shows in places. pts: (x, y, z of the soil, height of the plant)"""
    L = Leafage()
    for x, y, z, h in pts:
        for k in range(n):
            a = r.random() * TAU
            u = r.random() ** .6
            q = Vector((x + r.gauss(0, .07), y + r.gauss(0, .07), z + h * u))
            d = Vector((math.cos(a), math.sin(a), r.uniform(-.1, .7))).normalized()
            L.leaf(q, d, Vector((d.x * .5, d.y * .5, 1)).normalized(), l0 * r.uniform(.7, 1.3), r=r)
    P.append(L.build(M['leaves']))


def grass(M, P, x, y, z, h, r, n=46, plumes=5):
    """a clump of fountain grass: arching blades, a few dry, feathery heads on thin stems. One mesh a colour"""
    for m, cnt in (('blade', n), ('straw', n // 5), ('plume', plumes)):
        V, Q = [], []
        for k in range(cnt):
            a, lean = r.random() * TAU, r.uniform(.12, .75)
            hh = h * r.uniform(.7, 1.1) * (1.2 if m == 'plume' else 1)
            w = .005 if m != 'plume' else .003
            b = len(V)
            for i in range(6):
                t = i / 5
                d = .05 + hh * lean * t ** 1.7
                zz = z + hh * (t - .42 * lean * t ** 3)
                ww = w * (1 - t * .85) if m != 'plume' else (.003 if t < .7 else .016 * math.sin(math.pi * min(1, (t - .62) / .4)) + .003)
                V += [(x + d * math.cos(a) - ww * math.sin(a), y + d * math.sin(a) + ww * math.cos(a), zz), (x + d * math.cos(a) + ww * math.sin(a), y + d * math.sin(a) - ww * math.cos(a), zz)]
            for i in range(5):
                c = b + i * 2
                Q += [(c, c + 1, c + 3, c + 2), (c + 2, c + 3, c + 1, c)]
        if V:
            me = bpy.data.meshes.new('gr')
            me.from_pydata(V, [], Q)
            me.materials.append(M[m])
            me.uv_layers.new(name='UVMap')
            P.append(C.link(bpy.data.objects.new('gr', me)))


def blooms(M, P, pts, m, r, s=.03):
    """small open flowers: five petals round a point, each its own tilt"""
    V, Q = [], []
    for x, y, z in pts:
        t = Matrix.Translation((x, y, z)) @ RZ(r.uniform(0, 360)) @ RX(r.uniform(-35, 35)) @ RY(r.uniform(-35, 35))
        for k in range(5):
            a = TAU * k / 5
            b = len(V)
            for d, u, h in ((.1, 0, 0), (.7, -.42, .25), (1.1, 0, .3), (.7, .42, .25)):
                V.append(tuple(t @ Vector((s * (d * math.cos(a) - u * math.sin(a)), s * (d * math.sin(a) + u * math.cos(a)), s * h))))
            Q += [(b, b + 1, b + 2, b + 3), (b + 3, b + 2, b + 1, b)]
    me = bpy.data.meshes.new('fl')
    me.from_pydata(V, [], Q)
    me.materials.append(M[m])
    me.uv_layers.new(name='UVMap')
    P.append(C.link(bpy.data.objects.new('fl', me)))


def bed(L, W, seed):
    """a raised bed you can sit on: granite wall in blocks with open joints, a thick worn coping, a teak seat along the front, dense planting; the tree is the game's own"""
    def make():
        ST.by.clear()
        M, P, r = F.Lazy(), [], random.Random(seed)
        H, t = .40, .20
        for s in (-1, 1):                                                # the wall, block by block
            for ln, dr in ((L, 0), (W - 2 * t, 1)):
                n = max(1, round(ln / 1.2))
                for k in range(n):
                    u, w = -ln / 2 + (k + .5) * ln / n, ln / n - .007
                    P.append(C.rbox('wl', (w, t, H - .02) if not dr else (t, w, H - .02), (u, s * (W / 2 - t / 2), H / 2) if not dr else (s * (L / 2 - t / 2), u, H / 2), M['gran'], bev=.008, segs=2))
                    c = .36
                    P.append(C.rbox('cp', (w if n > 1 else w, c, .075) if not dr else (c, w - (.16 * 2 / n), .075), (u, s * (W / 2 - c / 2 + .04), H + .0375) if not dr else (s * (L / 2 - c / 2 + .04), u, H + .0375), M['gran'], bev=.016, segs=3))
        n = 6                                                            # the seat
        for k in range(n):
            P.append(C.rbox('st', (min(2.4, L * .45), .052, .034), (-L * .22, -W / 2 - .02 + k * .062, H + .108), M['teak'], bev=.006, segs=2))
        for q in (-1, 1):
            P.append(C.rbox('sb', (.05, .36, .02), (-L * .22 + q * min(1.05, L * .19), -W / 2 + .13, H + .085), M['iron'], bev=.003, segs=1))
        o = C.grid('soil', L - 2 * t, W - 2 * t, int(L * 7), int(W * 7), 0, mat=M['earth'])
        for v in o.data.vertices:
            v.co.z += H - .05 + .10 * (1 - (2 * v.co.x / L) ** 4) * (1 - (2 * v.co.y / W) ** 4) + r.uniform(-.012, .012)
        P.append(o)
        z = H + .02
        pts = []
        for i in range(int((L - .5) * (W - .5) * 62)):
            x, y = r.uniform(-L / 2 + .27, L / 2 - .27), r.uniform(-W / 2 + .27, W / 2 - .27)
            if math.hypot(x, y) < .26:
                continue
            pts.append((x, y, z, .10 + .16 * (.5 + .5 * math.sin(x * 2.1 + seed) * math.cos(y * 3 + 1))))
        leaves(M, P, pts, r, .075, 13)
        for k in range(int(L * W * .62)):
            x, y = r.uniform(-L / 2 + .45, L / 2 - .45), r.uniform(-W / 2 + .5, W / 2 - .42)
            if math.hypot(x, y) > .55:
                grass(M, P, x, y, z, r.uniform(.55, .85), r)
        for k in range(int(L * 1.3)):
            x, y = r.uniform(-L / 2 + .4, L / 2 - .4), -W / 2 + r.uniform(.36, .5)
            bromeliad(M, P, (x, y, z + .05), r.uniform(.75, 1.05), r, 11)
        for m in ('pet_w', 'pet_p'):
            c = [(r.uniform(-L / 2 + .5, L / 2 - .5), r.uniform(-W / 2 + .45, W / 2 - .45)) for _ in range(max(2, int(L * .7)))]
            blooms(M, P, [(x + r.gauss(0, .13), y + r.gauss(0, .10), z + r.uniform(.17, .30)) for x, y in c for _ in range(20)], m, r)
        return K.bake(P), 'a raised granite bed with a teak seat, planted', ORIGIN
    return make


def dt_grate():
    """a cast-iron tree grate, 1.5 m, two halves: slots fanning out from the trunk, a rim let into the paving"""
    ST.by.clear()
    M, P = F.Lazy(), []
    P.append(C.rbox('sl', (1.44, 1.44, .012), (0, 0, .006), M['earth'], bev=0))
    b = lambda s, l, **k: P.append(at(C.rbox('g', s, (0, 0, 0), M['iron'], bev=.003, segs=1), l, k.get('rot')))
    for q in (-1, 1):
        b((1.50, .05, .03), (0, q * .725, .016))
        b((.05, 1.40, .03), (q * .725, 0, .016))
    P.append(turned(M, 'iron', [(.24, .004), (.24, .03), (.245, .033), (.285, .033), (.29, .03), (.29, .004)], (0, 0, 0), segs=48))
    P.append(turned(M, 'iron', [(.47, .004), (.47, .029), (.505, .029), (.505, .004)], (0, 0, 0), segs=48))
    for k in range(48):
        a = TAU * k / 48
        c, s = abs(math.cos(a)), abs(math.sin(a))
        e = min(.71 / max(c, s), .97)
        b((e - .28, .026 if k % 12 else .05, .026), ((e + .28) / 2 * math.cos(a), (e + .28) / 2 * math.sin(a), .016), rot=RZ(math.degrees(a)))
    return K.bake(P), 'cast-iron tree grate', ORIGIN


def chair(M, P, T):
    """a park chair: bent steel frame, slatted seat and back"""
    n0 = len(P)
    tb = lambda p, rad=.0095: P.append(C.tube('c', p, rad, M['powder'], res=4, bevel_res=2))
    for s in (-1, 1):
        x = s * .20
        tb([(x, -.21, .01), (x, -.185, .24), (x, -.17, .43), (x, -.10, .452), (x, .12, .44), (x, .19, .47), (x, .225, .62), (x, .275, .83)])
        tb([(x, .13, .435), (x, .19, .22), (x, .25, .01)])
        tb([(x * 1.02, -.17, .43), (x * 1.2, -.18, .58), (x * 1.22, -.12, .645), (x * 1.2, .08, .645), (x * 1.02, .232, .63)], .008)
        for y in (-.21, .25):
            P.append(turned(M, 'black', [(0, 0), (.016, 0), (.016, .02), (0, .02)], (x, y, 0), segs=10))
    for k in range(8):
        P.append(C.rbox('s', (.42, .030, .009), (0, -.165 + k * .040, .460 - .0012 * (3.5 - abs(k - 3.5)) * 3), M['powder'], bev=.003, segs=1))
    for k in range(6):
        P.append(at(C.rbox('s', (.42, .034, .009), (0, 0, 0), M['powder'], bev=.003, segs=1), (0, .212 + k * .0105, .575 + k * .046), RX(77)))
    for o in P[n0:]:
        o.data.transform(T @ o.matrix_basis)
        o.matrix_world = Matrix()


def dt_cafe():
    """a round table and four loose chairs, none quite straight, a cup left on it"""
    ST.by.clear()
    M, P, r = F.Lazy(), [], random.Random(3)
    P.append(turned(M, 'powder', [(0, .722), (.365, .722), (.38, .728), (.382, .738), (.376, .746), (0, .746)], segs=56))
    P.append(turned(M, 'powder', [(.03, .05), (.03, .60), (.05, .68), (.11, .72), (0, .72)], segs=20))
    for k in range(3):
        a = TAU * k / 3 + .3
        c, s = math.cos(a), math.sin(a)
        P.append(C.tube('l', [(.02 * c, .02 * s, .20), (.16 * c, .16 * s, .10), (.29 * c, .29 * s, .018), (.31 * c, .31 * s, .012)], .014, M['powder'], res=5, bevel_res=2))
    P.append(turned(M, 'paper', [(0, 0), (.029, 0), (.040, .10), (.042, .102), (.042, .108), (.012, .112), (0, .112)], (.14, -.06, .747), segs=20))
    for k, (a, d, t) in enumerate(((10, .74, 4), (102, .80, -14), (195, .70, 8), (287, .96, 22))):
        q = math.radians(a)
        chair(M, P, Matrix.Translation((d * math.sin(q), -d * math.cos(q), 0)) @ RZ(a + 180 + t))
    return K.bake(P), 'a cafe table with four loose chairs', ORIGIN


def dt_parasol():
    """a market umbrella: teak pole and ribs, eight cloth panels sagging between them with a short valance, a stone foot"""
    ST.by.clear()
    M, P = F.Lazy(), []
    P.append(C.rbox('ft', (.52, .52, .10), (0, 0, .05), M['grand'], bev=.02, segs=3))
    P.append(turned(M, 'iron', [(.035, .10), (.035, .34), (.028, .35), (.024, .35)], segs=20))
    P.append(turned(M, 'teak', [(.024, .1), (.024, 2.74), (.03, 2.76), (.03, 2.80), (.014, 2.85), (0, 2.86)], segs=18))
    n, sub, R_, zt, ze = 8, 6, 1.42, 2.70, 2.16
    rows = []
    for j in range(9):
        t = j / 8
        ring = []
        for i in range(n * sub):
            a, f = TAU * i / (n * sub), (i % sub) / sub
            sag = math.sin(math.pi * f)
            d = (.03 + (R_ - .03) * t) * (1 - .055 * sag * t)
            ring.append((d * math.cos(a), d * math.sin(a), zt + (ze - zt) * (t ** 1.12) - .055 * sag * math.sin(math.pi * t) ** .8 - .012 * sag * t))
        rows.append(ring)
    rows.append([(x * 1.004, y * 1.004, z - .15 - .012 * math.sin(i * 2.2)) for i, (x, y, z) in enumerate(rows[-1])])
    o = C.loft('cloth', rows, M['cream'], uv=.6)
    C.solidify(o, .004, 0)
    P.append(o)
    for k in range(n):
        a = TAU * k / n
        c, s = math.cos(a), math.sin(a)
        P.append(C.tube('rb', [(.03 * c, .03 * s, zt - .03), (.7 * c, .7 * s, zt - .25), (1.38 * c, 1.38 * s, ze - .012)], .009, M['teak'], res=2, bevel_res=1))
        P.append(C.tube('sp', [(.035 * c, .035 * s, 2.02), (.70 * c, .70 * s, zt - .26)], .007, M['teak'], res=1, bevel_res=1))
    P.append(turned(M, 'teak', [(.024, 1.98), (.05, 1.99), (.05, 2.05), (.024, 2.06)], segs=20))
    return K.bake(P), 'a cream market umbrella', ORIGIN


def dt_water():
    """a wall of water, 7.2 x 3.3 m: split slate courses between granite piers, a lip along the top it runs over, a trough with a wide edge. The water is the game's (downtownGround.js)"""
    ST.by.clear()
    M, P, r = F.Lazy(), [], random.Random(12)
    b = lambda m, s, l, bv=.012: P.append(C.rbox('b', s, l, M[m], bev=bv, segs=2))
    W_, H = 7.2, 3.3
    for s in (-1, 1):
        for k in range(6):
            b('gran', (.62, .92, H / 6 + .06 if k == 5 else H / 6 - .008), (s * (W_ / 2 + .0), .30, H / 6 * (k + .5) + (.03 if k == 5 else 0)))
    b('gran', (W_ + .9, 1.06, .14), (0, .32, H + .14), .02)
    z = .30
    while z < H - .16:
        h = r.uniform(.07, .16)
        x = -W_ / 2 + .31
        while x < W_ / 2 - .31:
            w = min(r.uniform(.3, .95), W_ / 2 - .31 - x)
            b('slate', (w - .004, .30, h - .003), (x + w / 2, .36 + r.uniform(-.022, .022), z + h / 2), .006)
            x += w
        z += h
    b('grand', (W_ - .62, .34, .10), (0, .30, H - .10), .02)
    b('grand', (W_ - .62, .8, .03), (0, -.18, .17), 0)
    for s, l in (((W_ + .5, .34, .46), (0, -.72, .23)), ((.34, .56, .46), (-W_ / 2 + .02, -.30, .23)), ((.34, .56, .46), (W_ / 2 - .02, -.30, .23))):
        b('gran', s, l, .022)
    for k in range(9):
        P.append(turned(M, 'lit', [(0, 0), (.05, 0), (.05, .02), (0, .02)], (-2.9 + k * .725, -.42, .186), segs=16))
    return K.bake(P), 'a wall of water between granite piers', ORIGIN


def dt_bowl():
    """a low cast bowl of yellow flowers"""
    ST.by.clear()
    M, P, r = F.Lazy(), [], random.Random(9)
    P.append(turned(M, 'pot', [(0, 0), (.24, 0), (.27, .02), (.40, .14), (.50, .30), (.535, .43), (.54, .47), (.53, .49), (.49, .49), (.475, .46), (.46, .40), (0, .40)], segs=64))
    P.append(turned(M, 'earth', [(0, .46), (.3, .45), (.465, .42)], segs=32))
    pts = []
    for i in range(210):
        a, d = r.random() * TAU, .47 * math.sqrt(r.random())
        pts.append((d * math.cos(a), d * math.sin(a), .44, .08 + .26 * (1 - (d / .5) ** 2)))
    leaves(M, P, pts, r, .06, 6)
    blooms(M, P, [(x * 1.08 + r.gauss(0, .03), y * 1.08 + r.gauss(0, .03), z + h + r.uniform(.0, .06)) for x, y, z, h in pts for _ in range(2)], 'pet_y', r, .034)
    return K.bake(P), 'a cast bowl of yellow flowers', ORIGIN


def dt_kiosk():
    """a news and coffee kiosk, 3.4 x 2.2 m: ribbed green panels, a zinc roof with a deep eave, the front open over a counter, papers in racks, lit inside"""
    ST.by.clear()
    M, P, r = F.Lazy(), [], random.Random(31)
    b = lambda m, s, l, bv=.006: P.append(C.rbox('b', s, l, M[m], bev=bv, segs=2))
    L, D, H = 3.4, 2.2, 2.55
    b('grand', (L + .12, D + .12, .12), (0, 0, .06), .012)
    for x in (-1, 1):
        for y in (-1, 1):
            b('iron', (.10, .10, H), (x * (L / 2 - .05), y * (D / 2 - .05), .12 + H / 2), .012)
    b('powder', (L - .2, .05, H), (0, D / 2 - .06, .12 + H / 2))
    for s in (-1, 1):
        b('powder', (.05, D - .2, H), (s * (L / 2 - .06), 0, .12 + H / 2))
        for k in range(13):
            b('powder', (.022, .055, H - .5), (s * (L / 2 - .024), -.9 + k * .15, .12 + H / 2), .008)
    for k in range(20):
        b('powder', (.055, .022, H - .5), (-1.52 + k * .16, D / 2 - .024, .12 + H / 2), .008)
    for s in (-1, 1):                                                     # brass-coloured sill lines round it
        b('brz', (.03, D - .2, .05), (s * (L / 2 - .015), 0, .95), .004)
        b('brz', (.03, D - .2, .05), (s * (L / 2 - .015), 0, 2.30), .004)
    b('powder', (L - .2, .06, .86), (0, -D / 2 + .08, .55))
    for k in range(5):
        b('powder', (.52, .03, .62), (-1.24 + k * .62, -D / 2 + .045, .56), .012)
    b('teak', (L + .04, .46, .045), (0, -D / 2 + .02, 1.02), .01)
    b('iron', (L - .2, .08, .10), (0, -D / 2 + .06, 2.42))
    b('plaster', (L - .24, D - .24, .03), (0, 0, 2.60), 0)
    b('lit', (2.4, .10, .03), (0, -.45, 2.57), .004)
    b('lit', (2.4, .10, .03), (0, .45, 2.57), .004)
    b('floorw', (L - .24, D - .24, .02), (0, 0, .13), 0)
    b('teak', (L - .3, .34, .9), (0, D / 2 - .28, .57), .006)              # back counter, machine, cups, shelves
    b('galv', (.72, .36, .42), (-.75, D / 2 - .30, 1.24), .03)
    b('black', (.60, .02, .14), (-.75, D / 2 - .49, 1.30), .006)
    for k in range(2):
        P.append(turned(M, 'black', [(0, 0), (.035, 0), (.035, .05), (0, .05)], (-.90 + k * .3, D / 2 - .47, 1.13), segs=16))
    for z in (1.62, 1.98):
        b('teak', (L - .3, .24, .025), (0, D / 2 - .22, z), .004)
    cols = ['paper', 'canvas', 'pet_y', 'pet_p', 'cream', 'slat', 'pot', 'pet_w']
    for z in (1.645, 2.005):
        x = -1.45
        while x < 1.4:
            w = r.uniform(.05, .11)
            b(cols[r.randrange(8)], (w, .12, r.uniform(.14, .25)), (x + w / 2, D / 2 - .24, z + .10), .004)
            x += w + r.uniform(.004, .05)
    for q in range(2):                                                     # racks of papers and magazines under the window and on the ends
        for k in range(9):
            b(cols[(k * 3 + q) % 8], (.23, .012, .30), (-1.2 + k * .30, -D / 2 - .10 - q * .10, .66 - q * .26), .002)
            b('paper', (.17, .004, .045), (-1.2 + k * .30, -D / 2 - .108 - q * .10, .76 - q * .26), 0)
    for z, y in ((.50, -D / 2 - .10), (.24, -D / 2 - .20)):
        P.append(C.tube('rk', [(-1.42, y + .04, z), (-1.42, y - .03, z), (1.42, y - .03, z), (1.42, y + .04, z)], .007, M['galv'], res=1, bevel_res=1))
        b('galv', (2.84, .12, .008), (0, y + .02, z - .01), 0)
    for x in (-1.1, 1.05):
        for k in range(4):
            P.append(turned(M, 'paper', [(0, 0), (.032, 0), (.044, .11), (.044, .115), (0, .115)], (x, -D / 2 + .06, 1.045 + k * .02), segs=16))
    b('glz', (.62, .30, .30), (.55, -D / 2 + .06, 1.20), .008)
    for k in range(5):
        P.append(turned(M, 'slat', [(0, 0), (.04, .004), (.055, .025), (.04, .05), (0, .058)], (.36 + k * .095, -D / 2 + .06, 1.055), segs=14))
    for k, (s, z, h) in enumerate(((.42, 2.67, .06), (.50, 2.74, .09), (.34, 2.86, .05))):   # the roof: eave, fascia, a low hipped top
        b(('powder', 'powder', 'galv')[k], (L + s * 2, D + s * 2, h), (0, 0, z), .02)
    rows = [[(x * (L / 2 + .3 - q), y * (D / 2 + .3 - q * .8), z) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for q, z in ((0, 2.88), (.9, 3.22), (.98, 3.23))]
    P.append(C.loft('rf', rows, M['galv'], cap_end=True, uv=.6))
    for k in range(15):
        x = -1.9 + k * .27
        q = max(0, abs(x) - 1.02)
        P.append(C.tube('sm', [(x, -(D / 2 + .3), 2.90), (x * .56 if q else x, -(D / 2 + .3) + .72, 3.235)], .010, M['galv'], res=1, bevel_res=1))
        P.append(C.tube('sm', [(x, (D / 2 + .3), 2.90), (x * .56 if q else x, (D / 2 + .3) - .72, 3.235)], .010, M['galv'], res=1, bevel_res=1))
    P.append(letters('NEWS  ·  COFFEE', .19, M['letters'], (0, -D / 2 - .512, 2.745), depth=.012, bevel=.002))
    for x in (-1.1, 0, 1.1):
        P.append(turned(M, 'spot', [(0, 0), (.045, 0), (.045, .012), (0, .012)], (x, -D / 2 - .25, 2.628), segs=16))
    return K.bake(P), 'a news and coffee kiosk', ORIGIN


def dt_post():
    """a bollard light: fluted cast shaft, a ring of light under its cap"""
    ST.by.clear()
    M, P = F.Lazy(), []
    P.append(turned(M, 'iron', [(0, 0), (.115, 0), (.12, .01), (.12, .05), (.095, .08), (.085, .11)], segs=36))
    P.append(C.loft('fl', [S.flute(q, 16, .007, z, 4) for q, z in ((.078, .11), (.070, .5), (.066, .78))], M['iron'], uv=1))
    P.append(turned(M, 'iron', [(.066, .78), (.082, .79), (.082, .805), (.058, .815)], segs=36))
    P.append(turned(M, 'lampglass', [(.058, .815), (.062, .82), (.062, .895), (.058, .90)], segs=32))
    P.append(turned(M, 'iron', [(.05, .895), (.098, .90), (.10, .912), (.088, .94), (.05, .965), (.014, .972), (.014, .985), (0, .99)], segs=36))
    return K.bake(P), 'a bollard light', ORIGIN


def dt_fountain():
    """the roundabout's centrepiece, 12.6 m across: a ring of yellow flowers, a granite basin with a seat-wide rim, a panelled pedestal with bronze shells, two bowls
    one over the other and a bronze bud. Looked at first: the fountain in Coral Gables' De Soto circle (a pedestal, flowers all round, lit at night); the design is ours.
    The water is the game's (downtownGround.js fountain): rims at r 2.02 z 2.50 and r 1.12 z 4.02, the pool at z .52"""
    ST.by.clear()
    M, P, r = F.Lazy(), [], random.Random(31)
    b = lambda m, s, l, rot=None, bv=.012: P.append(at(C.rbox('b', s, (0, 0, 0), M[m], bev=bv, segs=2), l, rot))
    # the flower ring: a low kerb, earth, three rows of planting
    P.append(turned(M, 'gran', [(6.02, 0), (6.30, 0), (6.30, .24), (6.27, .27), (6.05, .27), (6.02, .24), (6.02, .10)], segs=128))
    P.append(turned(M, 'earth', [(4.62, .20), (5.3, .25), (6.03, .19)], segs=96))
    pts = []
    for i in range(1500):
        a, d = r.random() * TAU, math.sqrt(r.uniform(4.75 ** 2, 5.95 ** 2)); q = 1 - abs(d - 5.35) / .62
        pts.append((d * math.cos(a), d * math.sin(a), .20, .10 + .20 * q))
    leaves(M, P, pts, r, .085, 4)
    blooms(M, P, [(x + r.gauss(0, .04), y + r.gauss(0, .04), z + h + r.uniform(.01, .07)) for x, y, z, h in pts for _ in range(2)], 'pet_y', r, .042)
    # the basin: a plinth step, a bowed wall, a wide rounded rim, the floor dark so the water reads deep
    P.append(turned(M, 'gran', [(4.62, 0), (4.62, .12), (4.56, .15), (4.44, .16), (4.40, .22), (4.44, .34), (4.50, .46), (4.52, .50), (4.60, .52), (4.64, .56), (4.64, .60), (4.60, .635), (4.10, .635), (4.06, .60), (4.06, .20)], segs=144))
    P.append(turned(M, 'grand', [(4.08, .20), (1.2, .20)], segs=96))
    for k in range(24):                                              # the joints of the rim's stones
        a = TAU * k / 24
        b('grand', (.56, .008, .004), (4.35 * math.cos(a), 4.35 * math.sin(a), .636), RZ(math.degrees(a)), 0)
    for k in range(16):                                              # lights in the floor, under the falling water
        a = TAU * (k + .5) / 16; q = 2.15 if k % 2 else 3.35
        P.append(turned(M, 'iron', [(0, .20), (.12, .20), (.12, .25), (.095, .26)], (q * math.cos(a), q * math.sin(a), 0), segs=20))
        P.append(turned(M, 'lit', [(0, .262), (.092, .262)], (q * math.cos(a), q * math.sin(a), 0), segs=20))
    # the pedestal: eight sides, sunk panels, a shell of bronze on every other one
    oct_ = lambda R, z0, z1, m='gran': P.append(turned(M, m, [(0, z0), (R, z0), (R, z1), (0, z1)], segs=8))
    P.append(turned(M, 'gran', [(1.42, .20), (1.42, .58), (1.36, .64), (1.22, .68), (1.10, .78), (.70, .79)], segs=8))
    P.append(turned(M, 'gran', [(1.02, .76), (.94, .82), (.90, 1.92), (.98, 1.98), (1.10, 2.02), (1.10, 2.08), (.80, 2.12)], segs=8))
    for k in range(8):
        a = TAU * (k + .5) / 8; q = .845
        rot = RZ(math.degrees(a) + 90)
        for s in (-1, 1):
            b('gran', (.045, .05, .90), (q * math.cos(a) - s * .27 * math.sin(a), q * math.sin(a) + s * .27 * math.cos(a), 1.36), rot, .01)
        for z in (.93, 1.79):
            b('gran', (.585, .05, .045), (q * math.cos(a), q * math.sin(a), z), rot, .01)
        if k % 2 == 0:                                               # a scallop: thirteen ribs opening from the hinge, the spout below
            for j in range(13):
                t = (j - 6) / 6 * 1.15; l = .25 - .035 * abs(j - 6) / 6
                dx, dz = math.sin(t) * l, math.cos(t) * l
                o = lambda u, z, y: ((q + y) * math.cos(a) - u * math.sin(a), (q + y) * math.sin(a) + u * math.cos(a), z)
                P.append(pipe(M, 'bronze', [o(0, 1.30, .03), o(dx * .5, 1.30 + dz * .5, .085), o(dx, 1.30 + dz, .05)], .017))
            P.append(pipe(M, 'bronze', [((q + .02) * math.cos(a), (q + .02) * math.sin(a), 1.27), ((q + .16) * math.cos(a), (q + .16) * math.sin(a), 1.25)], .032))
    # the bowls: gadrooned underneath, thin at the lip
    def bowl(R, z, rise, n):
        prof = [(.30 * R, z), (.42 * R, z + .04), (.66 * R, z + rise * .34), (.88 * R, z + rise * .74), (.97 * R, z + rise * .93)]
        P.append(turned(M, 'gran', prof + [(R, z + rise), (R, z + rise + .045), (.985 * R, z + rise + .06), (.93 * R, z + rise + .045), (.88 * R, z + rise - .05), (.5 * R, z + rise * .42 + .06), (0, z + rise * .36 + .06)], segs=96))
        for k in range(n):
            a = TAU * k / n
            P.append(pipe(M, 'gran', [(d * math.cos(a), d * math.sin(a), h - .012) for d, h in prof[1:]], .045 * R / 2 + .012))
    bowl(2.0, 2.06, .40, 32)
    P.append(turned(M, 'gran', [(.46, 2.24), (.46, 2.62), (.40, 2.68), (.28, 2.76), (.23, 2.95), (.21, 3.2), (.24, 3.42), (.33, 3.52), (.40, 3.56), (.40, 3.62), (.30, 3.66)], segs=40))
    for k in range(10):
        a = TAU * k / 10
        P.append(pipe(M, 'bronze', [(q * math.cos(a), q * math.sin(a), z) for q, z in ((.44, 2.66), (.34, 2.74), (.27, 2.92), (.31, 3.06))], .022))
    bowl(1.1, 3.62, .36, 24)
    P.append(turned(M, 'bronze', [(.20, 3.78), (.20, 4.05), (.14, 4.10), (.10, 4.2), (.13, 4.27), (.21, 4.36), (.235, 4.48), (.20, 4.62), (.12, 4.76), (.04, 4.85), (0, 4.87)], segs=32))
    for k in range(9):
        a = TAU * k / 9
        P.append(pipe(M, 'bronze', [(q * math.cos(a + t), q * math.sin(a + t), z) for q, z, t in ((.15, 4.28, 0), (.235, 4.38, .15), (.25, 4.50, .35), (.20, 4.64, .55), (.10, 4.79, .75))], .018))
    return K.bake(P), 'the fountain on the roundabout', ORIGIN


B = {'dt_fountain': dt_fountain, 'dt_bed': bed(5.6, 2.0, 4), 'dt_beds': bed(2.8, 1.7, 7), 'dt_grate': dt_grate, 'dt_cafe': dt_cafe, 'dt_parasol': dt_parasol, 'dt_water': dt_water, 'dt_bowl': dt_bowl, 'dt_kiosk': dt_kiosk, 'dt_post': dt_post}
VIEWS = {'dt_fountain': [((6.5, -12.5, 3.2), (0, 0, 1.7), 40), ((2.6, -5.4, 1.7), (0, 0, 1.9), 40)], 'dt_bed': [((2.4, -4.6, 1.7), (0, 0, .45), 30)], 'dt_beds': [((1.6, -3.2, 1.6), (0, 0, .45), 32)], 'dt_grate': [((.6, -1.6, 1.5), (0, 0, 0), 35)], 'dt_cafe': [((1.3, -2.6, 1.6), (0, 0, .4), 35)],
         'dt_parasol': [((2.2, -4.4, 1.6), (0, 0, 1.6), 32)], 'dt_water': [((3.4, -8, 1.7), (0, 0, 1.6), 30)], 'dt_bowl': [((.9, -1.9, 1.3), (0, 0, .4), 38)], 'dt_kiosk': [((2.6, -5.2, 1.7), (0, 0, 1.5), 30)], 'dt_post': [((.5, -1.6, 1.1), (0, 0, .5), 38)]}

if __name__ == '__main__':
    import time
    for nm in [a for a in C.args() if a not in ('all', 'look')] or list(B):
        t0 = time.time()
        C.reset(); C.MATS.clear(); random.seed(nm)
        objs, desc, anchors = B[nm]()
        n = C.tri_count(objs[0])
        if 'look' in C.args():
            S.shoot(objs[0], nm, VIEWS[nm])
        else:
            C.finish(nm, objs, desc, anchors, lod_ratio=0.22, render=False, extra={'_keep_origin': True})
        print('TRIS', nm, n, round(time.time() - t0), 's')
