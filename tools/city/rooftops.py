"""What stands on downtown's roofs (src/world.js puts them there): packaged air units, a cooling tower, a cedar water tank on its steel frame,
the stair house, vents and fans, and a guyed lattice mast. Until 2026-12-25 they were plain boxes and sticks. Origin = middle of the foot, on the roof.
    bash /home/runner/workspace/.tools/game-checks/bake.sh tools/city/rooftops.py "rt_ahu rt_tower rt_tank rt_stair rt_vents rt_mast"
"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fronts as F
from fronts import C, at, box, turned, pipe, flat, glow, RX, RY, RZ, TAU
from mathutils import Matrix, Vector

F.Lazy.MAKE.update({
    'panel': lambda: C.pbr('rt_panel', asset='Metal032', tint=(0.60, 0.61, 0.59), mix=0.85, rough=0.55, metal=0.0, normal=0.35),
    'galv': lambda: C.pbr('rt_galv', asset='Metal032', tint=(0.50, 0.52, 0.54), rough=0.48, metal=0.8, normal=0.6),
    'steelp': lambda: C.pbr('rt_steel', asset='Metal032', tint=(0.17, 0.165, 0.16), mix=0.8, rough=0.6, metal=0.3, normal=0.6),
    'void': lambda: flat('rt_void', (0.015, 0.016, 0.018), 0.9),
    'stave': lambda: C.pbr('rt_cedar', asset='Wood049', tint=(0.30, 0.22, 0.155), mix=0.75, rough=0.85, normal=1.0),
    'stucco': lambda: C.pbr('rt_stucco', asset='Concrete034', tint=(0.60, 0.565, 0.50), mix=0.7, rough=0.9, normal=0.9),
    'cap': lambda: C.pbr('rt_cap', asset='Metal032', tint=(0.30, 0.31, 0.32), mix=0.7, rough=0.5, metal=0.6, normal=0.4),
    'door': lambda: flat('rt_door', (0.20, 0.27, 0.27), 0.5),
    'white': lambda: flat('rt_white', (0.80, 0.80, 0.78), 0.45),
    'foil': lambda: C.pbr('rt_foil', asset='Metal049A', tint=(0.66, 0.66, 0.66), rough=0.42, metal=0.8, normal=0.9),
    'beacon': lambda: glow('rs_red', (0.7, 0.05, 0.03), (1.0, 0.10, 0.05), 3.0),
    'lamp': lambda: glow('warm_light', (0.95, 0.85, 0.65), (1.0, 0.8, 0.5), 2.0),
})


def louver(M, P, w, h, loc, yaw=0, n=None, m='galv'):
    """a louvred opening facing -Y (turned by yaw round its own middle): dark behind, sloped blades, a frame"""
    n = n or max(4, int(h / .13)); T = Matrix.Translation(Vector(loc)) @ RZ(yaw)
    def put(o): o = C.apply_mods(o); o.data.transform(T); o.data.update(); P.append(o)
    put(box(M, 'void', (w - .06, .02, h - .06), (0, .02, 0), 0))
    for i in range(n):
        o = at(box(M, m, (w - .08, .10, .016), (0, 0, 0), 0), (0, -.03, 0), None)
        o.data.transform(RX(-38)); o.data.transform(Matrix.Translation((0, -.01, -h / 2 + h * (i + .5) / n))); put(o)
    for q in (-1, 1):
        put(box(M, m, (.06, .12, h), (q * (w / 2 - .03), -.03, 0), .006)); put(box(M, m, (w, .12, .06), (0, -.03, q * (h / 2 - .03)), .006))


def fan(M, P, loc, r, h=.35, blades=6, m='galv'):
    x, y, z = loc
    P.append(turned(M, m, [(r, 0), (r + .05, h * .5), (r + .03, h), (r - .02, h), (r - .02, 0)], loc, segs=36))
    P.append(turned(M, 'void', [(0, .02), (r, .02), (r, .03), (0, .03)], loc, segs=24))
    P.append(turned(M, 'steelp', [(0, h * .75), (.14 * r + .04, h * .75), (.14 * r + .04, .05), (0, .05)], loc, segs=16))
    for i in range(blades):
        o = box(M, 'panel', (r * .82, r * .30, .02), (r * .52, 0, 0), .004)
        o = C.apply_mods(o); o.data.transform(RX(22)); o.data.transform(RZ(360 * i / blades)); o.data.transform(Matrix.Translation((x, y, z + h * .5))); P.append(o)
    for k in range(1, 6):   # the wire guard
        P.append(ring(M, 'galv', r * k / 5, (x, y, z + h + .015), .008, 28))
    for i in range(6):
        a = TAU * i / 6; P.append(pipe(M, 'galv', [(x, y, z + h + .02), (x + r * math.cos(a), y + r * math.sin(a), z + h + .01)], .009))


def ring(M, m, r, loc, t, n=32):
    pts = [(loc[0] + r * math.cos(TAU * i / n), loc[1] + r * math.sin(TAU * i / n), loc[2]) for i in range(n + 1)]
    return pipe(M, m, pts, t)


def ladder(M, P, x, y, z0, z1, cage=False, m='galv'):
    for q in (-.22, .22):
        P.append(pipe(M, m, [(x + q, y, z0), (x + q, y, z1 + .9)], .022))
    for i in range(int((z1 - z0) / .3)):
        P.append(pipe(M, m, [(x - .22, y, z0 + .25 + i * .3), (x + .22, y, z0 + .25 + i * .3)], .013))
    if cage:
        for i in range(int((z1 - z0 - 2.0) / .8) + 1):
            z = z0 + 2.2 + i * .8
            P.append(pipe(M, m, [(x + .36 * math.sin(a), y - .7 * math.cos(a / 2) ** 2 if abs(a) < 3 else y, z) for a in [-3.1, -2.4, -1.6, -.8, 0, .8, 1.6, 2.4, 3.1]], .014))


def beam(M, P, a, b, w=.16, m='steelp'):
    a, b = Vector(a), Vector(b); d = b - a; L = d.length; R = d.to_track_quat('X', 'Z').to_matrix().to_4x4(); T = Matrix.Translation((a + b) / 2) @ R
    for s, z in (((L, w, .018), w / 2), ((L, w, .018), -w / 2), ((L, .014, w), 0)):   # an I section
        o = C.apply_mods(box(M, m, s, (0, 0, z), 0)); o.data.transform(T); o.data.update(); P.append(o)


def rt_ahu():
    M, P = F.Lazy(), []; L, W, H, z0 = 8.4, 2.3, 2.15, .42
    for y in (-.85, .85): beam(M, P, (-L / 2 - .1, y, .24), (L / 2 + .1, y, .24), .24)
    for i in range(7): beam(M, P, (-L / 2 + .2 + i * (L - .4) / 6, -1.0, .37), (-L / 2 + .2 + i * (L - .4) / 6, 1.0, .37), .08)
    P.append(box(M, 'void', (L - .1, W - .1, H - .06), (0, 0, z0 + H / 2), 0))
    n = 7
    for i in range(n):
        x = -L / 2 + L * (i + .5) / n; w = L / n - .02
        for q in (-1, 1):
            if q < 0 and i in (0, 1): louver(M, P, w, H - .1, (x, -W / 2, z0 + H / 2)); continue
            P.append(box(M, 'panel', (w, .05, H - .02), (x, q * W / 2, z0 + H / 2), .012))
            if i in (3, 5):
                P.append(box(M, 'panel', (w - .16, .04, H - .3), (x, q * (W / 2 + .035), z0 + H / 2), .012))
                for zz in (.5, H - .5): P.append(box(M, 'steelp', (.05, .07, .13), (x + w * .36, q * (W / 2 + .07), z0 + zz), .008))
        P.append(box(M, 'panel', (w, W + .08, .05), (x, 0, z0 + H + .01), .012))
    for q in (-1, 1): P.append(box(M, 'panel', (.05, W, H), (q * L / 2, 0, z0 + H / 2), .012))
    for x in (-3.2, -1.7, -.2): fan(M, P, (x, 0, z0 + H + .03), .62, .3)
    P.append(at(box(M, 'panel', (1.7, 1.5, .05), (0, 0, 0), .01), (L / 2 + .55, 0, z0 + H - .15), RY(32)))   # the fresh air hood
    for q in (-1, 1): P.append(box(M, 'panel', (.9, .04, .8), (L / 2 + .42, q * .84, z0 + H - .75), .01))
    louver(M, P, 1.5, .9, (L / 2 + .06, 0, z0 + H - 1.0), 90)
    d = .8                                                                       # the duct, wrapped, down into the roof
    P.append(box(M, 'foil', (d * 1.5, 1.6, d), (2.6, W / 2 + .8, z0 + 1.2), .05)); P.append(box(M, 'foil', (d * 1.5, d, 1.7), (2.6, W / 2 + 1.5, .85), .05)); P.append(box(M, 'cap', (d * 1.5 + .3, d + .3, .16), (2.6, W / 2 + 1.5, .08), .02))
    for q in (0, .16): P.append(pipe(M, 'foil', [(-L / 2 - .02, .3 + q, 1.0), (-L / 2 - .5, .3 + q, 1.0), (-L / 2 - .5, .3 + q, .22), (-L / 2 - .5, -2.0, .22)], .055))
    P.append(box(M, 'white', (.5, .2, .7), (1.2, -W / 2 - .12, z0 + 1.2), .02)); P.append(pipe(M, 'galv', [(1.2, -W / 2 - .12, z0 + .85), (1.2, -W / 2 - .12, .06), (1.2, -2.4, .06)], .028))
    return P, 'packaged rooftop air unit with its fans, duct and pipes'


def rt_tower():
    M, P = F.Lazy(), []; L, W, z0, H = 7.4, 3.7, .75, 3.3
    for x in (-3.3, 0, 3.3):
        beam(M, P, (x, -W / 2 - .3, .6), (x, W / 2 + .3, .6), .28)
        for y in (-1.5, 1.5): P.append(box(M, 'stucco', (.5, .5, .46), (x, y, .23), .02))
    P.append(box(M, 'void', (L - .1, W - .1, H - .1), (0, 0, z0 + H / 2), 0))
    P.append(box(M, 'panel', (L, W, .5), (0, 0, z0 + .25), .02))                 # basin
    for c in (-1, 1):
        for q in (-1, 1):
            louver(M, P, L / 2 - .16, 1.7, (c * L / 4, q * W / 2, z0 + 1.4), 0 if q < 0 else 180, 11)
            P.append(box(M, 'panel', (L / 2 - .04, .06, 1.0), (c * L / 4, q * W / 2, z0 + 2.8), .012))
            for k in range(4): P.append(box(M, 'panel', (.05, .05, 1.0), (c * L / 4 - 1.3 + k * .87, q * (W / 2 + .05), z0 + 2.8), .008))
        P.append(box(M, 'panel', (.06, W, H - .5), (c * L / 2, 0, z0 + .5 + (H - .5) / 2), .012))
        for k in range(5): P.append(box(M, 'panel', (.05, .06, H - .5), (c * (L / 2 + .05), -W / 2 + .3 + k * .78, z0 + .5 + (H - .5) / 2), .008))
        fan(M, P, (c * L / 4, 0, z0 + H + .04), 1.42, .95, 7, 'panel')
    for x in (-L / 2, 0, L / 2):
        for q in (-1, 1): P.append(box(M, 'panel', (.12, .12, H), (x, q * W / 2, z0 + H / 2), .012))
    P.append(box(M, 'galv', (L + .1, W + .1, .07), (0, 0, z0 + H), .012))
    top = z0 + H                                                                 # rail round the deck
    for zz in (.55, 1.05): P.append(pipe(M, 'galv', [(-L / 2, -W / 2, top + zz), (L / 2, -W / 2, top + zz), (L / 2, W / 2, top + zz), (-L / 2, W / 2, top + zz), (-L / 2, -W / 2, top + zz)], .021))
    for i in range(5):
        for q in (-1, 1): P.append(pipe(M, 'galv', [(-L / 2 + L * i / 4, q * W / 2, top), (-L / 2 + L * i / 4, q * W / 2, top + 1.05)], .021))
    ladder(M, P, 1.2, -W / 2 - .2, 0, top, True)
    for x, r in ((-1.0, .17), (-.5, .17)):
        P.append(pipe(M, 'foil', [(x, W / 2, z0 + .3), (x, W / 2 + .7, z0 + .3), (x, W / 2 + .7, .1)], r)); P.append(ring(M, 'steelp', r + .03, (x, W / 2 + .7, .5), .03, 20))
    return P, 'two-cell cooling tower on its steel'


def rt_tank():
    M, P = F.Lazy(), []; r, h, z0 = 1.85, 3.5, 3.3; R = random.Random(4)
    leg = 1.35
    for x in (-leg, leg):
        for y in (-leg, leg):
            beam(M, P, (x, y, 0), (x, y, z0 - .3), .2); P.append(box(M, 'stucco', (.5, .5, .22), (x, y, .11), .02))
    for q in (-leg, leg):
        for z in (z0 - .35, 1.55): beam(M, P, (-leg, q, z), (leg, q, z), .16); beam(M, P, (q, -leg, z), (q, leg, z), .16)
        for a, b in ((.15, 1.5), (1.5, z0 - .4)):
            for s in (-1, 1):
                P.append(pipe(M, 'steelp', [(-leg * s, q, a), (leg * s, q, b)], .022)); P.append(pipe(M, 'steelp', [(q, -leg * s, a), (q, leg * s, b)], .022))
    for i in range(7): P.append(box(M, 'stave', (.14, 2 * math.sqrt(max(.1, (r + .1) ** 2 - ((i - 3) * .58) ** 2)), .2), ((i - 3) * .58, 0, z0 - .14), .01))
    P.append(turned(M, 'stave', [(0, 0), (r - .04, 0), (r - .04, .08), (0, .08)], (0, 0, z0 - .04), segs=40))
    n = 44
    for i in range(n):
        a = TAU * i / n; o = C.apply_mods(box(M, 'stave', (.075, TAU * r / n - .006, h + R.uniform(-.02, .02)), (0, 0, 0), .008, uv=.5 + R.random() * .2)); o.data.transform(RZ(math.degrees(a)) @ Matrix.Identity(4)); o.data.transform(Matrix.Translation((r * math.cos(a), r * math.sin(a), z0 + h / 2))); P.append(o)
    P.append(turned(M, 'void', [(0, 0), (r - .05, 0), (r - .05, h - .1), (0, h - .1)], (0, 0, z0 + .04), segs=32))
    for k in range(11):                                                          # hoops, closer together at the bottom where the water pushes
        z = z0 + .12 + h * .94 * (k / 10) ** 1.25; P.append(ring(M, 'steelp', r + .05, (0, 0, z), .014, 44)); a = k * 1.1; P.append(box(M, 'steelp', (.1, .1, .07), ((r + .07) * math.cos(a), (r + .07) * math.sin(a), z), .01))
    zc = z0 + h; m = 14
    P.append(turned(M, 'stave', [(0, 1.15), (r + .28, 0), (r + .28, -.05), (0, 1.05)], (0, 0, zc), segs=m))
    for i in range(m): a = TAU * i / m; P.append(pipe(M, 'stave', [((r + .28) * math.cos(a), (r + .28) * math.sin(a), zc + .01), (0, 0, zc + 1.17)], .028))
    P.append(turned(M, 'cap', [(0, .34), (.12, .3), (.2, .02), (.2, 0), (0, 0)], (0, 0, zc + 1.08), segs=16))
    ladder(M, P, 0, -r - .18, .1, zc - .5)
    P.append(pipe(M, 'foil', [(0, 0, z0 - .1), (0, 0, .05)], .13)); P.append(pipe(M, 'steelp', [(.5, .3, z0 - .1), (.5, .3, .05)], .05))
    return P, 'cedar water tank on its steel frame'


def rt_stair():
    M, P = F.Lazy(), []; L, W, H = 5.2, 3.3, 2.95
    P.append(box(M, 'stucco', (L, W, H), (0, 0, H / 2), .03, uv=1.6)); P.append(box(M, 'cap', (L + .24, W + .24, .1), (0, 0, H + .05), .015)); P.append(box(M, 'cap', (L + .08, W + .08, .22), (0, 0, .11), .01))
    x = -1.3; y = -W / 2
    P.append(box(M, 'steelp', (1.16, .12, 2.26), (x, y, 1.25), .01)); P.append(box(M, 'door', (1.0, .08, 2.12), (x, y - .05, 1.22), .012)); P.append(box(M, 'void', (.26, .02, .6), (x + .22, y - .09, 1.75), 0))
    P.append(pipe(M, 'galv', [(x - .38, y - .09, 1.1), (x - .38, y - .15, 1.1), (x - .2, y - .15, 1.1)], .014)); P.append(box(M, 'stucco', (1.7, 1.1, .16), (x, y - .55, .08), .02))
    P.append(box(M, 'cap', (1.5, .8, .06), (x, y - .4, 2.52), .01)); P.append(box(M, 'lamp', (.22, .1, .12), (x + .85, y - .06, 2.2), .02)); P.append(box(M, 'steelp', (.28, .12, .05), (x + .85, y - .06, 2.29), .01))
    louver(M, P, 1.5, 1.2, (1.2, y - .02, 1.75)); louver(M, P, 1.3, .9, (L / 2 + .02, .3, 1.9), 90)
    ladder(M, P, 0, W / 2 + .22, 0, H); P.append(box(M, 'white', (.45, .16, .6), (2.25, y - .08, 1.3), .02)); P.append(pipe(M, 'galv', [(2.25, y - .08, 1.0), (2.25, y - .08, .05)], .022))
    fan(M, P, (1.3, 0, H + .1), .5, .4)
    P.append(turned(M, 'galv', [(.1, 0), (.1, .9), (.22, .95), (.2, 1.1), (0, 1.2)], (-1.8, .8, H + .1), segs=18))
    return P, 'stair house with its door, louvres and lamp'


def rt_vents():
    M, P = F.Lazy(), []
    def mushroom(x, y, s=1.0):
        P.append(box(M, 'cap', (.9 * s, .9 * s, .3), (x, y, .15), .02)); P.append(turned(M, 'galv', [(.3, 0), (.3, .34), (.52, .38), (.54, .5), (.42, .68), (.18, .78), (0, .8)], (x, y, .3), segs=28))
    mushroom(-1.9, .5); mushroom(-.8, -.6, 1.1); mushroom(2.6, 1.0, .9)
    for x, y, h in ((-2.6, -1.1, .9), (.2, 1.3, .7), (3.0, -.9, 1.1)):
        P.append(turned(M, 'cap', [(.16, 0), (.09, .1), (.06, .1), (.06, 0)], (x, y, 0), segs=16)); P.append(pipe(M, 'steelp', [(x, y, 0), (x, y, h)], .05))
    P.append(pipe(M, 'galv', [(.6, -1.2, 0), (.6, -1.2, .8), (.64, -1.24, .95), (.76, -1.36, 1.0), (.88, -1.48, .95), (.9, -1.5, .72)], .11))
    for i in range(2):                                                           # split units on a rail
        x = 1.0 + i * 1.15
        P.append(box(M, 'panel', (.95, .42, 1.0), (x, .1, .66), .03)); P.append(at(turned(M, 'void', [(0, 0), (.34, 0), (.34, .01), (0, .01)], segs=24), (x - .1, -.115, .7), RX(90)))
        for k in range(1, 5): P.append(at(ring(M, 'galv', .085 * k, (0, 0, 0), .007, 22), (x - .1, -.125, .7), RX(90)))
        for q in (-.36, .36): P.append(box(M, 'steelp', (.08, .6, .12), (x + q, .1, .06), .01))
        P.append(pipe(M, 'foil', [(x + .4, .32, .5), (x + .4, .5, .4), (x + .4, .5, .06), (x + .4, 1.6, .06)], .03))
    P.append(box(M, 'cap', (1.5, 1.1, .28), (-2.3, 1.7, .14), .02)); P.append(at(box(M, 'glass', (1.4, 1.0, .05), (0, 0, 0), .01), (-2.3, 1.7, .36), RX(7)))
    return P, 'roof fans, vent pipes, split units and a skylight'


def rt_mast():
    M, P = F.Lazy(), []; H, s = 15.0, .42
    P.append(box(M, 'stucco', (1.4, 1.4, .4), (0, 0, .2), .03))
    ang = [math.radians(a) for a in (90, 210, 330)]
    def c(i, z): k = s * (1 - .45 * max(0, z - 9) / 6); return (k * math.cos(ang[i % 3]), k * math.sin(ang[i % 3]), z)
    for i in range(3): P.append(pipe(M, 'galv', [c(i, .4), c(i, 9), c(i, H)], .035))
    n = 22
    for k in range(n):
        z, z2 = .5 + (H - .6) * k / n, .5 + (H - .6) * (k + 1) / n
        for i in range(3): P.append(pipe(M, 'galv', [c(i + k % 2, z), c(i + 1 - k % 2, z2)], .013)); P.append(pipe(M, 'galv', [c(i, z), c(i + 1, z)], .012))
    P.append(pipe(M, 'galv', [(0, 0, H - .2), (0, 0, H + 3.2)], .03))
    P.append(turned(M, 'beacon', [(0, 0), (.09, 0), (.1, .16), (.06, .26), (0, .28)], (0, 0, H + 3.2), segs=16))
    for i in range(3):
        a = ang[i] + math.pi / 3
        for z in (7.5, 12.5): P.append(pipe(M, 'steelp', [(.2 * math.cos(a), .2 * math.sin(a), z), (3.6 * math.cos(a), 3.6 * math.sin(a), .25)], .010))
        P.append(box(M, 'stucco', (.4, .4, .26), (3.6 * math.cos(a), 3.6 * math.sin(a), .13), .02))
        for q in (-.28, .28):                                                    # sector aerials on their brackets
            t = Matrix.Translation((0, 0, 10.4)) @ RZ(math.degrees(a) + 90); o = C.apply_mods(box(M, 'white', (.26, .12, 1.7), (q, -.72, 0), .03)); o.data.transform(t); P.append(o)
            o = C.apply_mods(box(M, 'steelp', (.05, .5, .05), (q, -.45, .5), 0)); o.data.transform(t); P.append(o)
    for z, r, a in ((6.2, .6, -60), (4.4, .42, 40)):
        o = turned(M, 'white', [(0, 0), (r * .5, .05), (r * .85, .16), (r, .27), (r, .30), (r * .84, .19), (r * .5, .08), (0, .03)], segs=36); o.data.transform(RX(90)); o.data.transform(Matrix.Translation((0, -.45, z))); o.data.transform(RZ(a)); P.append(o)
        o = pipe(M, 'steelp', [(0, -.2, z), (0, -.47, z)], .05); o = C.apply_mods(o); o.data.transform(RZ(a)); P.append(o)
    return P, 'guyed lattice mast with aerials and a red lamp'


B = {'rt_ahu': rt_ahu, 'rt_tower': rt_tower, 'rt_tank': rt_tank, 'rt_stair': rt_stair, 'rt_vents': rt_vents, 'rt_mast': rt_mast}
if __name__ == '__main__':
    for nm in [a for a in C.args() if a in B] or list(B):
        C.reset(); C.MATS.clear(); random.seed(nm); P, desc = B[nm]()
        if 'look' in C.args():
            import rstreet as RS
            RS.shoot(C.join([C.apply_mods(o) for o in P], nm), nm, [((9, -13, 7), (0, 0, 2 if nm != 'rt_mast' else 8), 30 if nm != 'rt_mast' else 20)]); continue
        C.finish(nm, P, desc, {'origin': (0, 0, 0)}, lod_ratio=.2, extra={'_keep_origin': True}, cam={'dir': (.6, -1, .45), 'zoom': .9})
