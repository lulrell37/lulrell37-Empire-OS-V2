"""Downtown's buildings, all out (owner, 2026-12-25: "looks better. lets go all out all entire game"): East Avenue's way of building for every
block. Replaces facade_kit.py; the pieces keep its names, bay (3.0 x 3.6 m) and frame (wall plane y=0 facing -Y, bottom z=0, centred on x=0).
    .tools/blender.sh -b -t 3 --python tools/city/facade_kit2.py -- [kit] [bake] [look] [only=<piece>]
kit  : assets/models/city/facade_kit2.glb: every piece twice, <name> (every edge chamfered) and <name>_lo (the same without)
bake : the same pieces photographed flat for the towers far off: .tools/tex-cache/kit/bake_<piece>_{col,nrm,rwp}.png (kit_pack.sh joins them)
look : scratch/office-look3/out/real2/kit-<style>.png
Window panes carry no picture: material kit_room / kit_shop with uv = the place in the bay; src/windows.js puts a real room behind them.
"""
import os, sys, math, random, json
import bpy
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import civic as K
import fronts as F
import common as C
from fronts import flat, glow, pipe, turned, RX, RZ
ROOT = F.ROOT
OUT = os.path.join(ROOT, 'assets', 'models', 'city')
KIT = '/home/runner/workspace/.tools/tex-cache/kit'
LOOK = os.path.join(ROOT, 'scratch', 'office-look3', 'out', 'real2')
B, FH, PI = 3.0, 3.6, math.pi
YP = 0.20                       # the glass stands this far behind the wall plane
ST = K.Stones()
R = random.Random(3)


def scan(name, asset, **k):
    k.setdefault('size', 2048)
    k.setdefault('nsize', 2048)
    return lambda: C.pbr(name, asset=asset, **k)


F.Lazy.MAKE.update({
    # painted render: the weathered pale concrete with its colour taken out, so the building's paint keeps the streaks and stains
    'wall': scan('paint_wall_render', 'rs_pale', tint=(.86, .86, .85), mix=.96, normal=.7, rough=.85),
    'acc': scan('paint_accent_render', 'rs_pale', tint=(.86, .86, .85), mix=.96, normal=.7, rough=.85, size=1024, nsize=1024),
    'trim': lambda: C.pbr('paint_trim_metal', asset='Metal032', tint=(.80, .80, .79), mix=.94, rough=.45, normal=.4, metal=.1, size=1024, nsize=1024),
    'brick': scan('paint_wall_brick', 'Bricks101', rough=.9, normal=1.5, size=1024, nsize=1024),
    'cast': scan('kit_cast', 'rs_cast', normal=.9),
    'col': scan('paint_wall_stone', 'rs_col', normal=1.0),
    'pale': scan('kit_pale', 'rs_pale', normal=.9),
    'plinth': lambda: C.pbr('kit_plinth', asset='Concrete034', tint=(.17, .165, .16), mix=.85, rough=.5, normal=.8),
    'alu': lambda: C.pbr('kit_alu', asset='Metal032', tint=(.20, .195, .185), mix=.9, rough=.4, metal=.75, normal=.35),
    'brz': lambda: C.pbr('kit_bronze', asset='Metal032', tint=(.13, .10, .075), mix=.92, rough=.38, metal=.8, normal=.4),
    'fin': lambda: C.pbr('kit_fin', asset='Metal032', tint=(.44, .46, .48), mix=.9, rough=.34, metal=.85, normal=.3),
    'iron': lambda: C.pbr('kit_iron', asset='Metal032', tint=(.035, .042, .040), mix=.94, rough=.42, metal=.35, normal=.9),
    'canvas': lambda: C.pbr('paint_accent_canvas', asset='Fabric026', tint=(.74, .74, .73), mix=.9, rough=.88, normal=.7),
    'room': lambda: flat('kit_room', (.10, .11, .12), .05),
    'shop': lambda: flat('kit_shop', (.10, .11, .12), .05),
    'span': lambda: flat('kit_spandrel', (.055, .072, .085), .10, coat=.6),
    'dark': lambda: flat('kit_dark', (.02, .02, .02), .9),
    'spot': lambda: glow('kit_spot', (.95, .9, .8), (1.0, .80, .52), 1.0),
    'acw': lambda: C.pbr('kit_ac', asset='Metal032', tint=(.58, .58, .55), mix=.85, rough=.55, metal=.3, normal=.5),
})
SCAN = {'col': 2.6, 'pale': 2.6, 'cast': 3.2, 'wall': 3.0, 'acc': 2.4, 'plinth': 1.6, 'brick': 1.15, 'fin': 1.6}


class Pc:
    """one piece. fine = chamfers and the small things; else the same shape from plain blocks"""

    def __init__(s, fine):
        s.fine, s.M, s.P = fine, F.Lazy(), []
        ST.by.clear()

    def b(s, m, size, loc, bev=.01, tilt=None, own=False):
        T = Matrix()
        if tilt is not None:
            T, loc = Matrix.Translation(Vector(loc)) @ tilt, (0, 0, 0)
        n = len(ST.by[m][2]) if m in ST.by else 0
        ST.add(m, size, loc, bev if s.fine else 0, T, SCAN.get(m, 1.2))
        if own:
            u, a, c = ST.by[m][2], R.random(), R.random()
            for i in range(n, len(u)):
                u[i] = (u[i][0] + a, u[i][1] + c)

    def pane(s, m, u, z0, w, h, y=YP):
        v, f, uv = ST.by.setdefault(m, ([], [], []))
        n = len(v)
        for a, c in ((-1, 0), (1, 0), (1, 1), (-1, 1)):
            x, z = u + a * w / 2, z0 + c * h
            v.append(Vector((x, y, z)))
            uv.append((min(.999, max(.001, (x + B / 2) / B)), z / FH))
        f.append([n, n + 1, n + 2, n + 3])

    def put(s, o):
        s.P.append(o)

    def wall(s, m, holes, y=0.0, t=.30, own=False):
        """the bay's wall with its openings, laid as the blocks around them"""
        xs = sorted({-B / 2, B / 2, *[q for h in holes for q in h[:2]]})
        for a, c in zip(xs, xs[1:]):
            mid = (a + c) / 2
            hs = sorted([h for h in holes if h[0] < mid < h[1]], key=lambda h: h[2])
            z = 0
            for h in hs + [(0, 0, FH, FH)]:
                if h[2] - z > .001:
                    s.b(m, (c - a, t, h[2] - z), (mid, y + t / 2, (z + h[2]) / 2), 0)
                z = h[3]

    def reveal(s, m, x0, x1, z0, z1, d=.24):
        """the return of the wall into the opening, rounded at the arris"""
        if not s.fine:
            return
        for x in (x0, x1):
            s.b(m, (.05, d, z1 - z0), (x, d / 2 - .012, (z0 + z1) / 2), .014)
        s.b(m, (x1 - x0, d, .05), ((x0 + x1) / 2, d / 2 - .012, z1), .014)

    def win(s, u, w, z0, h, fr='alu', sash='h', bar=.055, y=YP, room='room', cols=1):
        bv = .006
        for q in (-1, 1):
            s.b(fr, (bar, .12, h), (u + q * (w / 2 - bar / 2), y - .03, z0 + h / 2), bv)
            s.b(fr, (w - bar * 2, .12, bar), (u, y - .03, z0 + h / 2 + q * (h / 2 - bar / 2)), bv)
        if sash == 'h':                                  # double hung: the lower sash stands in front of the upper
            s.b(fr, (w - bar * 2, .075, .05), (u, y - .05, z0 + h * .5), bv)
            if s.fine:
                for q in (-1, 1):
                    s.b(fr, (.035, .05, h * .5), (u + q * (w / 2 - bar - .017), y - .055, z0 + h * .25), .004)
                s.b(fr, (w - bar * 2, .05, .05), (u, y - .055, z0 + bar + .02), .004)
        for k in range(1, cols):
            s.b(fr, (.045, .09, h - bar * 2), (u - w / 2 + w * k / cols, y - .035, z0 + h / 2), bv)
        s.pane(room, u, z0 + bar, w - bar * 2, h - bar * 2, y)

    def sill(s, m, u, w, z, out=.12, h=.08):
        s.b(m, (w + .18, out + .2, h), (u, (.2 - out) / 2, z - h / 2), .014, own=True)
        if s.fine:
            s.b(m, (w + .12, .025, .02), (u, -out + .035, z - h - .008), .004)

    def rail(s, x0, x1, y0, z, m='iron', step=.115):
        """a balcony's railing round three sides, standing at y0 out from the wall"""
        w = x1 - x0
        for zz in (1.05, .12):
            s.b(m, (w, .045, .04), ((x0 + x1) / 2, y0, z + zz), .008)
            for x in (x0, x1):
                s.b(m, (.04, -y0, .04), (x, y0 / 2, z + zz), .008)
        n = int(w / step) if s.fine else int(w / (step * 2))
        for k in range(n + 1):
            s.b(m, (.014, .014, .93), (x0 + w * k / n, y0, z + .585), 0)
        k2 = max(1, int(-y0 / step))
        for x in (x0, x1):
            for k in range(1, k2 if s.fine else 1):
                s.b(m, (.014, .014, .93), (x, y0 * k / k2, z + .585), 0)

    def ac(s, u, z):
        """a window air conditioner on its bracket"""
        s.b('acw', (.56, .46, .36), (u, -.10, z + .19), .015)
        if s.fine:
            for k in range(7):
                s.b('dark', (.46, .01, .018), (u, -.334, z + .07 + k * .038), 0)
        s.b('iron', (.03, .3, .03), (u - .2, -.12, z - .015), 0)
        s.b('iron', (.03, .3, .03), (u + .2, -.12, z - .015), 0)

    def done(s, name):
        o = K.bake(s.P + ST.build(s.M))[0]
        o.name = o.data.name = name
        return o


# ------------------------------------------------------------------------------------------------ Miami deco: painted render
def deco_wall(p, holes):
    p.wall('wall', holes)
    for h in holes:
        p.reveal('wall', *h)


def deco_lines(p):
    for i in range(3):
        p.b('acc', (B, .045, .05), (0, -.02, .20 + i * .105), .016)


def deco_brow(p, w, z):
    p.b('acc', (w, .52, .075), (0, -.24, z), .03, own=True)
    if p.fine:
        p.b('acc', (w - .05, .02, .018), (0, -.45, z - .045), .004)


def deco_bay(p):
    z0, h, w = .82, 1.95, .98
    deco_wall(p, [(-.56 - w / 2, -.56 + w / 2, z0, z0 + h), (.56 - w / 2, .56 + w / 2, z0, z0 + h)])
    for q in (-1, 1):
        p.win(q * .56, w, z0, h, 'trim')
    p.sill('acc', 0, 2.1, z0)
    deco_brow(p, 2.6, z0 + h + .2)
    deco_lines(p)


def deco_balcony(p):
    z0, h, w = .16, 2.62, 2.1
    deco_wall(p, [(-w / 2, w / 2, z0, z0 + h)])
    p.win(0, w, z0, h, 'trim', sash=None, cols=3)
    p.b('acc', (B - .1, 1.02, .16), (0, -.50, .08), .03, own=True)
    p.rail(-B / 2 + .12, B / 2 - .12, -.95, .16)
    deco_brow(p, 2.6, z0 + h + .24)


def deco_port(p):
    z0, h, w = .82, 1.95, 1.7
    deco_wall(p, [(-w / 2, w / 2, z0, z0 + h)])
    p.win(0, w, z0, h, 'trim', sash=None, cols=4)
    for k in (1, 2):
        p.b('trim', (w - .1, .06, .03), (0, YP - .04, z0 + h * k / 3), .004)
    p.sill('acc', 0, w, z0)
    deco_brow(p, 2.4, z0 + h + .2)
    for q in (-1, 1):                                    # three proud flutes each side
        for k in range(3):
            p.b('acc', (.07, .07, FH), (q * (1.1 + k * .135), -.03, FH / 2), .025)


def shopglass(p, w, z0, h, fr, cols=2, door=None):
    p.win(0, w, z0, h, fr, sash=None, cols=cols, room='shop', bar=.06, y=.18)
    if door is not None and p.fine:                      # a pull on the door leaf
        p.put(pipe(p.M, 'fin', [(door, .06, z0 + .75), (door, .06, z0 + 1.45)], .016))


def deco_shop(p):
    w, z0, h = 2.56, .42, 2.45
    p.wall('wall', [(-w / 2, w / 2, z0, z0 + h)])
    shopglass(p, w, z0, h, 'trim')
    p.b('plinth', (B, .10, z0 - .03), (0, -.03, (z0 - .03) / 2), .015, own=True)
    p.b('acc', (B, .95, .15), (0, -.45, z0 + h + .22), .035, own=True)
    for i in range(3):
        p.b('trim', (B, .03, .025), (0, -.93, z0 + h + .175 + i * .045), .006)
    p.b('spot', (1.2, .12, .012), (0, -.5, z0 + h + .138), 0)


def awn(p, w, z, drop=.95, out=1.25):
    n, k = (26, 8) if p.fine else (8, 2)
    rg = []
    for i in range(k + 1):
        t = i / k
        rg.append([((j / n - .5) * w, -.05 - out * t, z - drop * t - (.028 * math.sin(PI * ((j / n * 3) % 1)) + .010 * math.sin(j * 1.7 + i)) * math.sin(PI * t)) for j in range(n + 1)])
    for i in range(1, 4 if p.fine else 2):
        t = i / (3 if p.fine else 1)
        rg.append([((j / n - .5) * w, -.05 - out - .012 - .02 * t * math.sin(j * 1.15), z - drop - .25 * t - .012 * t * math.sin(j * 1.15 + 1)) for j in range(n + 1)])
    o = C.loft('awn', rg, p.M['canvas'], closed=False, uv=.5)
    C.solidify(o, .008, 0)
    p.put(o)
    if p.fine:
        for q in range(3):
            x = (q / 2 - .5) * (w - .08)
            p.put(pipe(p.M, 'iron', [(x, -.02, z - .05), (x, -.03 - out, z - drop - .035), (x, -.02, z - drop - .035)], .013))


def deco_awning(p):
    w, z0, h = 2.56, .42, 2.45
    p.wall('wall', [(-w / 2, w / 2, z0, z0 + h)])
    shopglass(p, w, z0, h, 'trim')
    p.b('plinth', (B, .10, z0 - .03), (0, -.03, (z0 - .03) / 2), .015, own=True)
    awn(p, 2.8, 3.25)


def deco_corner(p):
    p.b('wall', (.60, .5, FH), (0, .02, FH / 2), .05)
    for dx in (-.17, 0, .17):
        p.b('acc', (.09, .09, FH), (dx, -.25, FH / 2), .035)


def deco_cornice(p):
    for d, z, h in ((.22, 0, .5), (.14, .5, .36), (.07, .86, .30)):
        p.b('wall', (B, d + .25, h), (0, (.25 - d) / 2, z + h / 2), .02)
    p.b('acc', (B, .44, .09), (0, .06, 1.20), .03)
    for i in range(3):
        p.b('acc', (B, .04, .05), (0, -.23, .13 + i * .1), .015)


# ------------------------------------------------------------------------------------------------ brick loft
def brick_side(p):
    for x in (-B / 2 + .19, B / 2 - .19):
        p.b('brick', (.38, .14, FH), (x, -.05, FH / 2), .006)


def brick_bay(p, ac=False):
    z0, h, w = .78, 2.05, .92
    H = [(q * .56 - w / 2, q * .56 + w / 2, z0, z0 + h) for q in (-1, 1)]
    p.wall('brick', H)
    for x in H:
        p.reveal('brick', *x)
    brick_side(p)
    for q in (-1, 1):
        p.win(q * .56, w, z0, h, 'iron')
        p.b('cast', (w + .26, .30, .24), (q * .56, .08, z0 + h + .12), .012, own=True)     # stone head and sill
        p.sill('cast', q * .56, w, z0)
    p.b('cast', (B, .20, .13), (0, -.03, .10), .015, own=True)
    if ac:
        p.ac(.56, z0 + .03)


def brick_arch(p):
    z0, h, w = .55, 2.0, 1.62
    p.wall('brick', [(-w / 2, w / 2, z0, z0 + h + .42)])
    p.reveal('brick', -w / 2, w / 2, z0, z0 + h)
    brick_side(p)
    p.win(0, w, z0, h, 'iron', sash=None, cols=3)
    for k in (1, 2):
        p.b('iron', (w - .1, .05, .03), (0, YP - .04, z0 + h * k / 3), .004)
    n, r = (11 if p.fine else 7), w * .62                # a ring of voussoirs over a segment head, the tympanum in brick
    a0 = math.asin(w / 2 / r)
    for k in range(n):
        a = -a0 + 2 * a0 * (k + .5) / n
        p.b('cast' if k == n // 2 else 'brick', (2 * a0 * r / n - .012, .34, .34), (math.sin(a) * (r + .15), .10, z0 + h + (math.cos(a) - math.cos(a0)) * r + .15 * math.cos(a)), .01, tilt=Matrix.Rotation(a, 4, 'Y'))
    p.b('brick', (w, .06, .42), (0, .16, z0 + h + .2), 0)
    p.sill('cast', 0, w, z0)
    p.b('cast', (B, .20, .13), (0, -.03, .10), .015, own=True)


def brick_shopfront(p):
    w, z0, h = 2.44, .55, 2.35
    p.wall('brick', [(-w / 2, w / 2, .02, z0 + h)])
    p.win(0, w, z0, h * .74, 'iron', sash=None, cols=2, room='shop', bar=.07, y=.18)
    p.win(0, w, z0 + h * .74, h * .26, 'iron', sash=None, cols=5, room='shop', bar=.05, y=.18)
    p.b('iron', (w, .16, z0), (0, .12, z0 / 2), .012)
    if p.fine:
        for q in (-1, 1):
            p.b('iron', (w / 2 - .22, .03, z0 - .2), (q * w / 4, .035, z0 / 2), .014)
    for x in (-w / 2 - .02, w / 2 + .02):                # cast columns: base, shaft with a reed, capital
        p.b('iron', (.20, .20, 2.9), (x, -.02, 1.45), .03)
        p.b('iron', (.29, .29, .20), (x, -.02, .10), .02)
        p.b('iron', (.30, .30, .13), (x, -.02, 2.92), .03)
    p.b('iron', (B, .24, .46), (0, 0, 3.24), .02)
    p.b('iron', (B, .34, .07), (0, -.03, 3.50), .02)


def brick_shop(p):
    brick_shopfront(p)
    if p.fine:                                           # a gooseneck lamp over the sign band
        p.put(pipe(p.M, 'iron', [(0, -.10, 3.40), (0, -.34, 3.62), (0, -.62, 3.58), (0, -.66, 3.44)], .014, True))
        p.put(turned(p.M, 'iron', [(.02, .16), (.05, .14), (.15, 0), (.14, 0), (.04, .12), (0, .13)], (0, -.66, 3.28), segs=20))
        p.put(turned(p.M, 'spot', [(0, .03), (.10, .03), (.09, .04), (0, .05)], (0, -.66, 3.28), segs=14))


def brick_awning(p):
    brick_shopfront(p)
    awn(p, 2.8, 3.2)


def brick_corner(p):
    p.b('brick', (.60, .50, FH), (0, .02, FH / 2), .008)
    for i in range(6):
        w = .68 if i % 2 == 0 else .50
        p.b('cast', (w, .56, FH / 6 - .03), (0, .02, (i + .5) * FH / 6), .018, own=True)


def brick_cornice(p):
    p.b('trim', (B, .30, .55), (0, .06, .28), .012)
    p.b('trim', (B, .74, .15), (0, -.12, .86), .02)
    p.b('trim', (B, .84, .08), (0, -.15, .98), .03)
    p.b('trim', (B, .46, .10), (0, -.02, .73), .03)
    for x in (-1, 0, 1):
        for y0, z, d, h in ((-.18, .62, .26, .16), (-.14, .46, .18, .18), (-.11, .28, .10, .20)):
            p.b('trim', (.15, d, h), (x, y0, z), .03)
    if p.fine:
        for i in range(15):
            p.b('trim', (.10, .09, .10), (-B / 2 + .1 + i * .2, -.13, .60), .008)


# ------------------------------------------------------------------------------------------------ stone and precast
def modern_bay(p):
    z0, h = .74, 2.16
    w = 1.13
    for x in (-B / 2, B / 2):
        p.b('col', (.42, .62, FH - .012), (x + (.21 if x < 0 else -.21), 0, FH / 2), .02)
    t = z0 + h - .02
    p.b('pale', (B, .42, FH - t), (0, .05, (FH + t) / 2), .016, own=True)
    p.b('col', (B - .84, .34, z0 - .06), (0, .08, (z0 - .06) / 2 + .03), .016, own=True)
    p.b('col', (.2, .36, h + .1), (0, .05, z0 + h / 2), .016)
    for q in (-1, 1):
        x = q * (.1 + .98 / 2)
        p.win(x, .98, z0, h + .02, 'alu')
        p.sill('pale', x, .86, z0, out=.10)


def modern_balcony(p):
    h, z0 = 2.86, .16
    for x in (-B / 2, B / 2):
        p.b('col', (.42, .62, FH - .012), (x + (.21 if x < 0 else -.21), 0, FH / 2), .02)
    t = z0 + h - .02
    p.b('pale', (B, .42, FH - t), (0, .05, (FH + t) / 2), .016, own=True)
    p.win(0, B - .84, z0, h, 'alu', sash=None, cols=3)
    p.b('pale', (B, 1.05, .17), (0, -.42, .085), .02, own=True)
    p.rail(-B / 2 + .08, B / 2 - .08, -.88, .17, 'brz')


def modern_shop(p):
    h, z0 = 2.75, .12
    for x in (-B / 2, B / 2):
        p.b('col', (.44, .66, 3.1), (x + (.22 if x < 0 else -.22), 0, 1.55), .022)
        p.b('plinth', (.48, .70, .16), (x + (.24 if x < 0 else -.24), -.01, .08), .02)
    shopglass(p, B - .88, z0, h, 'brz')
    p.b('plinth', (B, .40, z0), (0, .05, z0 / 2), .01)
    p.b('col', (B, .56, .40), (0, .02, 3.02), .018, own=True)
    p.b('pale', (B, .74, .16), (0, -.05, 3.31), .02, own=True)
    p.b('pale', (B, .56, .20), (0, .02, 3.49), .02, own=True)
    p.b('spot', (.10, .10, .012), (0, -.20, 2.815), 0)


def modern_corner(p):
    p.b('col', (.66, .62, FH - .012), (0, 0, FH / 2), .024)


def modern_cornice(p):
    p.b('pale', (B, .66, .26), (0, -.03, .13), .02, own=True)
    p.b('pale', (B, .86, .13), (0, -.10, .33), .02, own=True)
    p.b('col', (B, .34, .72), (0, .10, .75), .012, own=True)
    p.b('pale', (B, .46, .10), (0, .08, 1.15), .012, own=True)


# ------------------------------------------------------------------------------------------------ curtain wall
def glass_bay(p):
    sp = .92
    for q in (-1, 1):
        p.pane('room', q * B / 4, sp, B / 2 - .06, FH - sp - .03, .12)
    p.b('span', (B, .04, sp), (0, .13, sp / 2), 0)
    for x in (-B / 2, 0, B / 2):                         # mullions: a deep cap with a shadow gap behind it
        p.b('fin', (.065, .20, FH), (x + (.0325 if x < 0 else -.0325 if x > 0 else 0), .04, FH / 2), .008)
        p.b('fin', (.045 if x == 0 else .03, .16, FH), (x + (.015 if x < 0 else -.015 if x > 0 else 0), -.13, FH / 2), .010)
    for z in (.03, sp, FH - .03):
        p.b('fin', (B, .15, .06), (0, .06, z), .008)
    if p.fine:
        p.b('fin', (B, .10, .04), (0, .05, sp + 1.95), .006)


def glass_shop(p):
    h = 3.05
    shopglass(p, B, .10, h, 'fin', cols=2)
    p.b('plinth', (B, .34, .10), (0, .05, .05), .01)
    p.b('fin', (B, 1.5, .10), (0, -.62, 3.24), .02)
    p.b('spot', (B - .5, .05, .012), (0, -.75, 3.185), 0)
    p.b('span', (B, .30, .36), (0, .05, FH - .18), .01)


def glass_corner(p):
    p.b('fin', (.62, .34, FH), (0, .08, FH / 2), .02)
    for x in (-.2, 0, .2):
        p.b('fin', (.05, .16, FH), (x, -.15, FH / 2), .012)


def glass_cornice(p):
    p.b('fin', (B, .30, .95), (0, .06, .47), .012)
    p.b('fin', (B, .62, .12), (0, -.05, 1.0), .02)
    p.b('span', (B, .02, .5), (0, -.10, .45), 0)


def door(p, fr, h=2.52, w=1.06, steel='fin', y=-.02):
    """a shop's door, standing in front of its window: frame, stiles, kick plate, glass, transom, a long pull, hinges, a mat well and a step"""
    for q in (-1, 1):
        p.b(fr, (.09, .26, h), (q * (w / 2 + .045), y + .10, h / 2), .012)
        p.b(fr, (.10, .055, 2.02), (q * (w / 2 - .055), y, 1.05), .008)
    p.b(fr, (w + .18, .26, .09), (0, y + .10, h - .045), .012)
    p.b(fr, (w, .10, .06), (0, y + .02, 2.10), .008)
    p.b(fr, (w - .2, .055, .24), (0, y, .16), .008)
    p.b(fr, (w - .2, .055, .10), (0, y, 2.01), .008)
    p.b('dark', (w, .02, h - .1), (0, y + .20, h / 2), 0)
    p.pane('shop', 0, .28, w - .2, 1.68, y)
    p.pane('shop', 0, 2.13, w - .02, h - 2.13 - .09, y + .02)
    p.b('plinth', (w + .3, .36, .035), (0, -.12, .0175), .01)
    if p.fine:
        x = w / 2 - .06
        p.put(pipe(p.M, steel, [(x, y - .03, .82), (x, y - .085, .86), (x, y - .085, 1.36), (x, y - .03, 1.40)], .013))
        p.b(steel, (w - .22, .012, .20), (0, y - .034, .16), .003)
        for z in (.35, 1.05, 1.80):
            p.b(steel, (.02, .02, .11), (-w / 2 + .002, y - .03, z), .004)
        p.b(steel, (.30, .05, .05), (-.22, y - .045, 2.015), .008)


def deco_door(p):
    door(p, 'trim', y=-.10)


def brick_door(p):
    door(p, 'iron', 2.86, 1.10, 'alu')


def modern_door(p):
    door(p, 'brz', 2.76, 1.12, y=-.17)


def glass_door(p):
    door(p, 'fin', 2.96, 1.16, 'alu', y=-.14)


PIECES = {k: globals()[k] for k in ('deco_bay deco_balcony deco_port deco_shop deco_awning deco_corner deco_cornice brick_bay brick_arch brick_shop brick_awning '
          'brick_corner brick_cornice modern_bay modern_balcony modern_shop modern_corner modern_cornice glass_bay glass_shop glass_corner glass_cornice deco_door brick_door modern_door glass_door').split()}
PIECES['brick_ac'] = lambda p: brick_bay(p, True)


def make(name, fine=True):
    p = Pc(fine)
    R.seed(sum(map(ord, name)))
    PIECES[name](p)
    return p.done(name if fine else name + '_lo')


def kit():
    objs, cat = [], {}
    for n in PIECES:
        for fine in (True, False):
            o = make(n, fine)
            objs.append(o)
            cat[o.name] = C.tri_count(o)
    path = os.path.join(OUT, 'facade_kit2.glb')
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_image_format='JPEG', export_image_quality=88,
                              export_jpeg_quality=88, export_yup=True, export_texcoords=True, export_normals=True, export_tangents=False, export_materials='EXPORT',
                              export_animations=False, export_extras=False)
    C.quantize(path)
    print('KIT', round(os.path.getsize(path) / 1e6, 1), 'MB', cat, flush=True)
    for o in objs:
        bpy.data.objects.remove(o)


def scene(px, py, samples, view='Raw'):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = view != 'Raw'
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = px, py, 100
    sc.view_settings.view_transform = view
    sc.render.image_settings.file_format = 'PNG'
    w = sc.world or bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    return sc, w.node_tree.nodes['Background']


def bake(only):
    """each piece straight on, 512 px a bay: its colour with the dark of its corners, its relief, and (rough, glass, paint)"""
    for n in PIECES:
        if only and n not in only or n.endswith('_door'):       # doors only stand near him: the far picture has none
            continue
        o = make(n, True)
        sc, bg = scene(512, 512, 24)
        bg.inputs[1].default_value = 0
        cam = bpy.data.cameras.new('c')
        cam.type, cam.ortho_scale = 'ORTHO', FH
        co = bpy.data.objects.new('c', cam)
        co.location, co.rotation_euler = (0, -8, FH / 2), (PI / 2, 0, 0)
        C.link(co)
        sc.camera = co
        sc.render.pixel_aspect_x, sc.render.pixel_aspect_y = 1, 1
        o.scale.x = FH / B * (B / .6 if n.endswith('corner') else 1)      # the picture is square: the bay is drawn stretched to it
        ms = [m for m in o.data.materials]
        for mode in ('col', 'nrm', 'rwp'):
            for m in ms:
                nt = m.node_tree
                b = next(q for q in nt.nodes if q.type == 'BSDF_PRINCIPLED')
                out = next(q for q in nt.nodes if q.type == 'OUTPUT_MATERIAL')
                e = nt.nodes.get('bk') or nt.nodes.new('ShaderNodeEmission')
                e.name = 'bk'
                for l in list(e.inputs[0].links):
                    nt.links.remove(l)
                nt.links.new(e.outputs[0], out.inputs['Surface'])
                src = lambda k: b.inputs[k].links[0].from_socket if b.inputs[k].is_linked else None
                if mode == 'col':
                    ao = nt.nodes.new('ShaderNodeAmbientOcclusion')
                    ao.inputs['Distance'].default_value = .7
                    ao.samples = 8
                    if src('Base Color'):
                        nt.links.new(src('Base Color'), ao.inputs['Color'])
                    else:
                        ao.inputs['Color'].default_value = b.inputs['Base Color'].default_value
                    g = nt.nodes.new('ShaderNodeGamma')
                    g.inputs[1].default_value = 1 / 2.2
                    nt.links.new(ao.outputs['Color'], g.inputs[0])
                    nt.links.new(g.outputs[0], e.inputs[0])
                elif mode == 'nrm':
                    ge = nt.nodes.new('ShaderNodeNewGeometry')
                    v = nt.nodes.new('ShaderNodeVectorMath')
                    v.operation = 'MULTIPLY_ADD'
                    v.inputs[1].default_value, v.inputs[2].default_value = (.5, -.5, .5), (.5, .5, .5)
                    nt.links.new(src('Normal') or ge.outputs['Normal'], v.inputs[0])
                    nt.links.new(v.outputs[0], e.inputs[0])
                else:
                    glass = 1.0 if m.name.startswith(('kit_room', 'kit_shop')) else 0
                    paint = 1.0 if m.name.startswith('paint_wall') else .667 if m.name.startswith('paint_acc') else .333 if m.name.startswith('paint_trim') else 0
                    cm = nt.nodes.new('ShaderNodeCombineColor')
                    cm.inputs[1].default_value, cm.inputs[2].default_value = glass, paint
                    if src('Roughness'):
                        nt.links.new(src('Roughness'), cm.inputs[0])
                    else:
                        cm.inputs[0].default_value = b.inputs['Roughness'].default_value
                    nt.links.new(cm.outputs[0], e.inputs[0])
            sc.render.filepath = f'{KIT}/bake_{n}_{mode}.png'
            bpy.ops.render.render(write_still=True)
        print('BAKED', n, flush=True)
        C.reset()
        F.Lazy.MATS = {} if hasattr(F.Lazy, 'MATS') else None
        C.MATS.clear()


PAL = {'deco': ((.93, .74, .70), (.36, .60, .58), 1), 'brick': ((1, .96, .92), (.10, .20, .16), (.16, .18, .16)), 'modern': ((1, 1, 1), 1, 1), 'glass': (1, 1, 1)}


def look(only):
    for st in ('deco', 'brick', 'modern', 'glass'):
        if only and st not in only:
            continue
        P = []
        V = {'deco': ['deco_bay', 'deco_balcony', 'deco_port'], 'brick': ['brick_bay', 'brick_arch', 'brick_ac'], 'modern': ['modern_bay', 'modern_balcony'], 'glass': ['glass_bay']}[st]
        S = {'deco': ['deco_shop', 'deco_awning'], 'brick': ['brick_shop', 'brick_awning']}.get(st, [st + '_shop'])
        have = {}

        def add(n, x, z):
            if n not in have:
                have[n] = make(n)
                have[n].hide_render = True
            o = have[n].copy()
            o.hide_render = False
            C.link(o)
            o.location = (x, 0, z)
        for f in range(4):
            for i in range(4):
                x = (i - 1.5) * B
                add(S[(i // 2) % len(S)] if f == 0 else V[(i + f) % len(V)], x, f * FH)
            for q in (-1, 1):
                add(st + '_corner', q * (2 * B + .3), f * FH)
        for i in range(4):
            add(st + '_cornice', (i - 1.5) * B, 4 * FH)
        C.rbox('g', (40, 20, .1), (0, -5, -.05), C.pbr('gr', color=(.3, .29, .27), rough=.9, rough_tex=False, normal_tex=False), bev=0)
        for m in bpy.data.materials:
            t = PAL[st][0] if m.name.startswith('paint_wall') else PAL[st][1] if m.name.startswith('paint_acc') else PAL[st][2] if m.name.startswith('paint_trim') else 1
            if t != 1:
                b = next(q for q in m.node_tree.nodes if q.type == 'BSDF_PRINCIPLED')
                if b.inputs['Base Color'].is_linked:
                    mx = m.node_tree.nodes.new('ShaderNodeVectorMath')
                    mx.operation = 'MULTIPLY'
                    mx.inputs[1].default_value = t
                    m.node_tree.links.new(b.inputs['Base Color'].links[0].from_socket, mx.inputs[0])
                    m.node_tree.links.new(mx.outputs[0], b.inputs['Base Color'])
        sc, bg = scene(1000, 900, 40, 'AgX')
        bg.inputs[0].default_value, bg.inputs[1].default_value = (.62, .74, .95, 1), .9
        sun = bpy.data.lights.new('s', 'SUN')
        sun.energy, sun.angle, sun.color = 4.2, .01, (1, .93, .82)
        so = bpy.data.objects.new('s', sun)
        so.rotation_euler = (math.radians(48), 0, math.radians(38))
        C.link(so)
        cam = bpy.data.cameras.new('c')
        cam.lens = 30
        co = bpy.data.objects.new('c', cam)
        co.location = (-9, -13, 2.0)
        co.rotation_euler = (Vector((.6, 0, 6.6)) - co.location).to_track_quat('-Z', 'Y').to_euler()
        C.link(co)
        sc.camera = co
        sc.render.filepath = f'{LOOK}/kit-{st}.png'
        bpy.ops.render.render(write_still=True)
        print('LOOK', st, flush=True)
        C.reset()
        C.MATS.clear()


a = C.args()
only = [x[5:] for x in a if x.startswith('only=')]
C.reset()
C.MATS.clear()
if 'look' in a:
    look(only)
if 'kit' in a:
    C.reset()
    C.MATS.clear()
    kit()
if 'bake' in a:
    C.reset()
    C.MATS.clear()
    bake(only)
