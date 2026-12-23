"""Lakeside's shore: the Boathouse, docks, boats you row and paddle, the green (src/lakePlan.js places them).
    .tools/blender.sh -b -t 3 --python tools/city/lakeside.py -- lk_rowboat lk_boathouse
Fronts face -Y (the game's +Z). Boats: bow toward -Y, waterline at z 0. Docks: they start at y 0 and run toward -Y, the deck at z 0.
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'homes'))
_argv = list(sys.argv)
import lakehomes as LH
import marine
import homekit as K
import hills as Q
from hills import F, C, bake, flat, glow, pipe, turned, bx, turn, RX, RY, RZ, TAU
from civic import ST, box, at, letters
from homekit import rbox, railing, lantern
import bpy
from mathutils import Matrix, Vector
C.OUT_DIR = os.path.join(F.ROOT, 'assets', 'models', 'fronts') if not os.path.isdir(os.path.join(F.ROOT, 'scratch/office-look3/assets/models/fronts')) else os.path.join(F.ROOT, 'scratch/office-look3/assets/models/fronts')
C.CATALOG = os.path.join(C.OUT_DIR, 'catalog.json')
C.PREVIEW_DIR = os.path.join(F.ROOT, 'scratch', 'office-look3', 'out', 'fronts')
C.MAX_BYTES = 12 * 1024 * 1024
W5 = 'Wood051'
F.Lazy.MAKE.update({
    'plank': lambda: C.pbr('lk_deck', asset='Planks037A', tint=(0.62, 0.55, 0.46), mix=0.5, rough=0.75, normal=1.0),
    'pile': lambda: C.pbr('lk_pile', asset=W5, tint=(0.33, 0.27, 0.21), mix=0.8, rough=0.85, normal=1.2),
    'wet': lambda: C.pbr('lk_pile_wet', asset=W5, tint=(0.07, 0.07, 0.045), mix=0.85, rough=0.35, normal=1.2),
    'cedarhull': lambda: C.pbr('lk_varnish', asset='Wood049', tint=(0.55, 0.27, 0.1), mix=0.55, rough=0.22, normal=0.35, coat=0.6),
    'ash': lambda: C.pbr('lk_ash', asset='Wood049', tint=(0.78, 0.6, 0.38), mix=0.55, rough=0.35, normal=0.4, coat=0.3),
    'hullgreen': lambda: flat('lk_hull_green', (0.02, 0.12, 0.07), 0.28, coat=0.5),
    'hullwhite': lambda: C.pbr('lk_hull_white', asset=W5, tint=(0.9, 0.89, 0.84), mix=0.92, rough=0.35, normal=0.5, coat=0.3),
    'hullred': lambda: flat('lk_hull_red', (0.5, 0.03, 0.02), 0.28, coat=0.5),
    'orange': lambda: flat('lk_kayak', (0.95, 0.3, 0.02), 0.3, coat=0.4),
    'cane': lambda: C.pbr('lk_cane', asset='Fabric026', tint=(0.78, 0.6, 0.36), mix=0.8, rough=0.7, normal=1.0),
    'brass': lambda: flat('lk_brass', (0.72, 0.5, 0.2), 0.28, metal=1.0),
    'fieldstone': lambda: C.pbr('lk_stone', asset='Bricks102', tint=(0.5, 0.48, 0.44), rough=0.9, normal=1.6),
    'boulder': lambda: C.pbr('lk_boulder', asset='Concrete034', tint=(0.40, 0.38, 0.35), mix=0.75, rough=0.95, normal=2.2),
    'ashbed': lambda: C.pbr('lk_ashes', asset='Concrete034', tint=(0.12, 0.11, 0.105), mix=0.9, rough=1.0, normal=1.4),
    'char': lambda: C.pbr('lk_char', asset=W5, tint=(0.035, 0.03, 0.028), mix=0.9, rough=0.9, normal=1.6),
    'bark': lambda: C.pbr('lk_bark', asset=W5, tint=(0.22, 0.14, 0.09), mix=0.8, rough=0.95, normal=1.8),
    'endgrain': lambda: flat('lk_endgrain', (0.62, 0.45, 0.27), 0.7),
    'signwood': lambda: C.pbr('lk_signwood', asset='Wood049', tint=(0.05, 0.14, 0.13), mix=0.85, rough=0.5, normal=0.7),
    'gilt': lambda: flat('lk_gilt', (0.85, 0.6, 0.2), 0.3, metal=1.0),
    'copper': lambda: C.pbr('lk_copper', asset='Metal032', tint=(0.2, 0.38, 0.33), mix=0.85, rough=0.6, metal=0.3, normal=0.5),
})
KEEP = ({'origin': (0, 0, 0)}, {'_keep_origin': True, '_keep_z': True})


def fin(M, P, desc, **cam):
    o = bake([p for p in P if p] + ST.build(M)); ST.by.clear()
    return o, desc, *KEEP, cam or {'dir': (-0.7, -1.0, 0.5), 'zoom': 1.0}


# ------------------------------------------------------------------------------------------------ open boats
def shell_boat(M, L, B, D, draft, out, inn, tran=0.0, bow=0.25, stern=0.12, full=1.0, laps=0, n=36, m=9, th=0.018):
    """an open hull with an inside and an outside skin, a gunwale all round. tran = transom half-width as a share (0 = both ends sharp). Returns parts and half(y, z), sheer(y)"""
    def beam(t):
        a = math.sin(math.pi * min(t, 1 - t if not tran else 1)) if not tran else math.sin(math.pi / 2 * min(1, t / .58)) * (1 - (1 - tran) * max(0, (t - .58) / .42) ** 1.7)
        return max(.006, B / 2 * max(0, a) ** (.72 / full))
    def sheer(t): return D - draft + bow * max(0, 1 - t / .5) ** 2 + stern * max(0, (t - .5) / .5) ** 2
    def keel(t): return -draft + (D * .75) * max(0, 1 - t / .13) ** 2.6 + (0 if tran else (D * .75) * max(0, 1 - (1 - t) / .13) ** 2.6) + (.1 * max(0, (t - .6) / .4) ** 2 if tran else 0)
    rings, inner = [], []
    for i in range(n + 1):
        t = i / n; y = -L / 2 + L * t; b, s, k = beam(t), sheer(t), keel(t)
        def pt(u, o=0.0):                                  # u 0 at the keel .. 1 at the gunwale
            a = u * math.pi / 2
            x = b * math.sin(a) ** .62
            z = k + (s - k) * (1 - math.cos(a)) ** .9
            if laps: x += .010 * (1 - (u * laps) % 1) * (b / (B / 2))
            return (max(0.0, x - o), y, z + o * (1 - u) * 1.0)
        us = [j / m for j in range(m + 1)] if not laps else sorted([j / laps for j in range(laps + 1)] + [j / laps - .012 for j in range(1, laps + 1)])
        h = [pt(u) for u in us]; q = [pt(u, th) for u in us]
        rings.append([(-x, a, z) for x, a, z in h[::-1]] + h[1:]); inner.append([(x, a, z) for x, a, z in q[::-1]] + [(-x, a, z) for x, a, z in q[1:]])
    P = [C.loft('out', rings, M[out], closed=False, smooth=True), C.loft('in', inner, M[inn], closed=False, smooth=True)]
    for o in P: C.smooth_by_angle(o, 28); C.uv_box(o, .8)
    for q in (-1, 1):
        pts = [(q * (beam(i / n) + .004), -L / 2 + L * i / n, sheer(i / n)) for i in range(n + 1)]
        P.append(C.tube('gun', pts, radius=.022, mat=M['ash'], res=3, bevel_res=3))
    for e in ((0,) if tran else (0, n)):                       # the stem: a sawn post the planks run into
        st = [(0, -L / 2 + L * e / n + (-.012 if e == 0 else .012), z) for _, _, z in rings[e][len(rings[e]) // 2:]]
        P.append(C.tube('stem', st[::-1], radius=.021, mat=M['cedarhull' if inn == 'cedarhull' else 'ash'], res=3, bevel_res=3))
    if tran:
        r = rings[-1]; c = [(x, a + .0, z) for x, a, z in r]
        P.append(C.mesh_obj('tr', c + [(x, a - .035, z) for x, a, z in c], [tuple(range(len(c))), tuple(range(2 * len(c) - 1, len(c) - 1, -1)), (0, len(c), 2 * len(c) - 1, len(c) - 1)], M['cedarhull']))
        C.uv_box(P[-1], .7)
    half = lambda y, z: beam((y + L / 2) / L) * math.sin(math.acos(max(0, min(1, 1 - max(0, (z - keel((y + L / 2) / L)) / max(.01, sheer((y + L / 2) / L) - keel((y + L / 2) / L))) ** (1 / .9))))) ** .62
    return P, half, lambda y: sheer((y + L / 2) / L)


def ribs(M, half, sheer, ys, z0=-.1, m='ash', w=.03):
    P = []
    for y in ys:
        zs = [z0 + (sheer(y) - .01 - z0) * k / 9 for k in range(10)]
        a = [(half(y, z) - .03, y, z) for z in zs]
        pts = [(x, b, z) for x, b, z in a[::-1]] + [(-x, b, z) for x, b, z in a]
        P.append(C.tube('rib', pts, radius=w / 2, mat=M[m], res=3, bevel_res=2))
    return P


def lk_rowboat(paint='hullgreen'):
    """a 4.3 m lapstrake pulling boat: two thwarts, a stern seat with a slatted back, bottom boards, bronze oarlocks"""
    M = F.Lazy()
    P, half, sheer = shell_boat(M, 4.3, 1.42, .62, .16, 'hullwhite', 'cedarhull', tran=.62, laps=6, full=1.15)
    P += ribs(M, half, sheer, [-1.5 + k * .3 for k in range(12)])
    for y, z in ((-1.05, .2), (.1, .2)):
        w = half(y, z) * 2 - .05; box(M, 'cedarhull', (w, .24, .03), (0, y, z), .008, uv=.8); box(M, 'ash', (.05, .05, .3), (0, y, z - .16), .008)
        for q in (-1, 1): box(M, 'ash', (.03, .2, .11), (q * (w / 2 - .03), y, z + .06), .01)
    for k in range(5): w = half(1.45 + k * .13, .2) * 2 - .06; box(M, 'cedarhull', (w, .115, .024), (0, 1.42 + k * .13, .2), .006, uv=.8)
    for k in range(5): box(M, 'cedarhull', (.09, .022, .34), (-.36 + k * .18, 2.03, .43), .008, uv=.6)
    box(M, 'ash', (.98, .03, .06), (0, 2.02, .6), .01)
    for k in range(5): box(M, 'ash', (.13, 2.5, .016), (-.3 + k * .15, .35, -.085), .004, uv=.8)
    for y in (.62, ): box(M, 'ash', (.7, .05, .06), (0, y + .22, -.05), .01)                  # the stretcher his feet push on
    for q in (-1, 1):
        x = half(.42, .47) ; z = sheer(.42)
        box(M, 'ash', (.05, .3, .05), (q * (x - .0), .42, z + .03), .012)
        P += [pipe(M, 'brass', [(q * x, .42, z), (q * x, .42, z + .1)], .009), pipe(M, 'brass', [(q * x, .375, z + .2), (q * x, .365, z + .14), (q * x, .42, z + .095), (q * x, .475, z + .14), (q * x, .465, z + .2)], .009, True)]
    P += [pipe(M, 'brass', [(0, -2.12 + .03 * math.cos(a / 12 * TAU), .5 + .035 * math.sin(a / 12 * TAU)) for a in range(13)], .006)]
    P += [pipe(M, 'rope', [(.15 * math.cos(a / 14 * TAU) * (1 - a / 200), -1.55 + .15 * math.sin(a / 14 * TAU) * (1 - a / 200), .1 + a * .0012) for a in range(60)], .009)]
    return fin(M, P, 'lapstrake rowboat, 4.3 m', dir=(-.8, -1, .8))


def lk_oar():
    """a 2.45 m spoon oar along Y: grip at +Y, collar at the origin, blade at -Y"""
    M = F.Lazy()
    P = [C.tube('loom', [(0, .78, 0), (0, .3, 0), (0, -.9, 0), (0, -1.25, 0)], radius=.021, mat=M['ash'], res=4, bevel_res=5), C.tube('grip', [(0, .76, 0), (0, .9, 0)], radius=.016, mat=M['cedarhull'], res=3, bevel_res=5),
         C.tube('col', [(0, .07, 0), (0, -.07, 0)], radius=.028, mat=M['cedarhull'], res=2, bevel_res=5)]
    R = []
    for i in range(29):
        t = i / 28; y = -1.05 - .62 * t; w = (.022 + .062 * min(1, t * 2.2) ** .8) * (1 if t < .8 else max(.35, math.sqrt(max(0, 1 - ((t - .8) / .21) ** 2)))); d = .02 * (1 - t) + .006; c = .014 * math.sin(t * math.pi * .55)
        R.append([(w * math.cos(a / 12 * TAU), y, d * math.sin(a / 12 * TAU) - c * (1 - (math.cos(a / 12 * TAU)) ** 2) * t) for a in range(12)])
    P.append(C.loft('blade', R, M['ash'], cap_start=True, cap_end=True)); C.uv_box(P[-1], .6)
    return fin(M, P, 'spoon oar', dir=(-.6, -.6, 1))


def lk_canoe():
    """a 5 m cedar canoe: green canvas, cedar ribs, ash gunwales, two cane seats, a yoke"""
    M = F.Lazy()
    P, half, sheer = shell_boat(M, 5.0, .92, .5, .12, 'hullgreen', 'cedarhull', bow=.24, stern=.24, full=1.35, n=44)
    P += ribs(M, half, sheer, [-2.0 + k * .16 for k in range(26)], z0=-.09, w=.022)
    for y, d in ((-1.35, .24), (1.2, .28)):
        w = half(y, .22) * 2 - .02
        for a in (-1, 1): box(M, 'ash', (w, .035, .03), (0, y + a * d / 2, .23), .008)
        for a in (-1, 1): box(M, 'ash', (.035, d, .028), (a * min(.21, w / 2 - .05), y, .23), .008)
        box(M, 'cane', (min(.42, w - .1), d, .008), (0, y, .242), .002, uv=.15)
    w = half(-.05, .36) * 2
    P.append(C.tube('yoke', [(-w / 2, -.05, .35), (-w / 4, -.05, .34), (-.08, .0, .34), (.08, .0, .34), (w / 4, -.05, .34), (w / 2, -.05, .35)], radius=.022, mat=M['ash'], res=6, bevel_res=3))
    for q in (-1, 1): box(M, 'ash', (.16, .3, .02), (0, q * 2.27, sheer(q * 2.3) - .005), .008)
    return fin(M, P, 'cedar and canvas canoe, 5 m', dir=(-.8, -1, .8))


def lk_kayak():
    """a 3.6 m touring kayak: closed deck, cockpit coaming, moulded seat, bungees, hatches"""
    M = F.Lazy()
    L, B = 3.6, .64; R = []
    bm = lambda t: max(.005, B / 2 * math.sin(math.pi * t) ** .75)
    zd = lambda t: .19 + .12 * max(0, 1 - t / .4) ** 2 + .07 * max(0, (t - .65) / .35) ** 2
    zk = lambda t: -.1 + .26 * max(0, 1 - t / .16) ** 2.4 + .22 * max(0, 1 - (1 - t) / .14) ** 2.4
    for i in range(41):
        t = i / 40; b, d, k, y = bm(t), zd(t), zk(t), -L / 2 + L * t; g = (d + k) / 2 + .03
        R.append([(b * math.cos(a / 20 * TAU), y, g + (d - g if math.sin(a / 20 * TAU) > 0 else g - k) * (abs(math.sin(a / 20 * TAU)) ** .85) * (1 if math.sin(a / 20 * TAU) > 0 else -1)) for a in range(20)])
    h = C.loft('kayak', R, M['orange'], cap_start=True, cap_end=True)
    cut = C.lathe('cut', [(0, -.2), (1, -.2), (1, .5), (0, .5)], segs=36); cut.data.transform(Matrix.Diagonal((.225, .42, 1, 1))); cut.data.transform(Matrix.Translation((0, .12, .155)))
    mo = h.modifiers.new('b', 'BOOLEAN'); mo.object = cut; mo.operation = 'DIFFERENCE'; h = C.apply_mods(h); bpy.data.objects.remove(cut); C.smooth_by_angle(h, 45); C.uv_box(h, .8)
    P = [h, C.tube('coam', [(.235 * math.cos(a / 28 * TAU), .12 + .43 * math.sin(a / 28 * TAU), .205 - .015 * math.sin(a / 28 * TAU)) for a in range(29)], radius=.017, mat=M['black'], res=2, bevel_res=3)]
    P += [C.softbox('seat', (.38, .36, .06), radius=.025, step=.02, mat=M['black'], loc=(0, .3, .0)), at(C.softbox('back', (.36, .05, .24), radius=.022, step=.02, mat=M['black']), (0, .5, .14), RX(-14)), C.softbox('floor', (.4, .8, .02), radius=.008, step=.03, mat=M['black'], loc=(0, .1, -.06))]
    for y in (-1.05, 1.1): P.append(at(turned(M, 'black', [(0, .03), (.09, .028), (.105, .012), (.105, 0)], segs=28), (0, y, zd((y + L / 2) / L) - .004)))
    for a, b in ((-.72, -.52), (-.52, -.32)):
        for q in (-1, 1): P.append(pipe(M, 'black', [(-q * .16, a, zd(.33) - .02), (0, (a + b) / 2, zd(.35) + .012), (q * .16, b, zd(.37) - .02)], .005))
    for y in (-1.72, 1.72): P.append(pipe(M, 'black', [(-.05, y, .3), (0, y * 1.0, .36), (.05, y, .3)], .009))
    return fin(M, P, 'touring kayak, 3.6 m', dir=(-.8, -1, .8))


def blade(M, m, y, s, w=.085, l=.46):
    R = []
    for i in range(13):
        t = i / 12; ww = .016 + (w - .016) * math.sin(min(1, t * 1.5) * math.pi / 2) * (1 if t < .85 else 1 - .5 * ((t - .85) / .15) ** 2); d = .014 * (1 - t) + .004
        R.append([(ww * math.cos(a / 12 * TAU), y + s * l * t, d * math.sin(a / 12 * TAU)) for a in range(12)])
    o = C.loft('blade', R, M[m], cap_start=True, cap_end=True); C.uv_box(o, .5); return o


def lk_paddle():
    """a single-blade canoe paddle along Y: the pear grip at +Y, the lower hand at the origin, blade at -Y"""
    M = F.Lazy()
    return fin(M, [C.tube('s', [(0, .66, 0), (0, -.32, 0)], radius=.015, mat=M['ash'], res=3, bevel_res=5), at(C.softbox('g', (.1, .06, .034), radius=.016, step=.008, mat=M['cedarhull']), (0, .68, 0)), blade(M, 'ash', -.28, -1, .1, .52)], 'canoe paddle', dir=(-.6, -.6, 1))


def lk_paddle2():
    """a double-bladed kayak paddle along X's partner axis Y, the middle at the origin"""
    M = F.Lazy()
    return fin(M, [C.tube('s', [(0, -.72, 0), (0, .72, 0)], radius=.015, mat=M['black'], res=3, bevel_res=5), blade(M, 'orange', -.68, -1), blade(M, 'orange', .68, 1)], 'kayak paddle', dir=(-.6, -.6, 1))


def lk_rod():
    """a spinning rod along -Y from the grip at the origin, 2.1 m, the reel hanging under it"""
    M = F.Lazy()
    P = [C.lathe('butt', [(0, -.22), (.014, -.215), (.013, -.03), (.011, 0), (.014, .03), (.015, .2), (.008, .24), (0, .24)], segs=16, mat=M['cane'])]
    P.append(C.lathe('blank', [(.006, .2), (.0045, .8), (.0028, 1.4), (.0012, 2.0), (0, 2.02)], segs=10, mat=M['black']))
    for z in (.5, .82, 1.1, 1.34, 1.56, 1.76, 1.92): P.append(at(pipe(M, 'steel', [(0, .012 + .012 * (2 - z) * (math.cos(a / 10 * TAU)) + .008, z + .0) if 0 else (.010 * (2.1 - z) * math.sin(a / 10 * TAU), .006 + .010 * (2.1 - z) * (1 - math.cos(a / 10 * TAU)), z) for a in range(11)], .0016), (0, 0, 0)))
    P += [C.rbox('foot', (.012, .06, .1), (0, .035, .02), M['black'], bev=.004), at(C.lathe('spool', [(0, -.03), (.024, -.03), (.024, -.022), (.018, -.015), (.018, .012), (.026, .018), (.026, .026), (0, .028)], segs=24, mat=M['steel']), (0, .085, .05)), C.softbox('body', (.03, .045, .05), radius=.012, step=.006, mat=M['black'], loc=(0, .085, -.005)),
          pipe(M, 'steel', [(.02, .085, -.005), (.055, .085, -.005), (.06, .085, -.05)], .004), C.rbox('knob', (.012, .012, .03), (.066, .085, -.055), M['black'], bev=.004)]
    for o in P: at(o, (0, 0, 0), RX(90))
    return fin(M, P, 'spinning rod and reel', dir=(-1, -.5, .4))


def lk_fork():
    """a toasting fork along -Y, 1.05 m: a turned handle, a twisted steel shaft, two tines; the grip at the origin"""
    M = F.Lazy()
    P = [C.lathe('h', [(0, -.1), (.011, -.098), (.014, -.08), (.0115, -.04), (.0135, 0), (.0125, .06), (.009, .1), (0, .101)], segs=20, mat=M['cedarhull'])]
    P.append(pipe(M, 'steel', [(.0016 * math.cos(i * .9), .0016 * math.sin(i * .9), .1 + .84 * i / 80) for i in range(81)], .0032))
    P.append(pipe(M, 'steel', [(0, .016 * math.cos(a / 14 * TAU), -.115 + .016 * math.sin(a / 14 * TAU)) for a in range(15)], .002))
    for q in (-1, 1): P.append(pipe(M, 'steel', [(0, 0, .935), (q * .006, 0, .955), (q * .008, 0, .975), (q * .008, 0, 1.055)], .0018))
    for o in P: at(o, (0, 0, 0), RX(90))
    return fin(M, P, 'toasting fork', dir=(-1, -.5, .4))


# ------------------------------------------------------------------------------------------------ docks
def pier(M, P, hw, L, head, rails, lamp=False, step=2.6, low=-3.6, seed=0):
    """boards on joists on round piles; from y 0 to y -L, a cross head at the end (width, depth)"""
    r = random.Random(seed)
    def boards(x0, x1, y0, y1):
        n = int(abs(y1 - y0) / .145)
        for i in range(n): box(M, 'plank', (x1 - x0 + r.uniform(-.01, .012), .136, .04), ((x0 + x1) / 2, y0 + (y1 - y0) * (i + .5) / n, -.02 + r.uniform(-.002, .002)), .006, uv=1.1)
        for x in (x0 + .05, x1 - .05, *([(x0 + x1) / 2] if x1 - x0 > 1.5 else [])): box(M, 'pile', (.07, abs(y1 - y0), .2), (x, (y0 + y1) / 2, -.145), .01, uv=1)
    boards(-hw, hw, 0, -(L - head[1])); boards(-head[0] / 2, head[0] / 2, -(L - head[1]), -L)
    def pile(x, y, top):
        P.append(turned(M, 'pile', [(.115, -.95), (.115, top - .02), (.1, top), (0, top + .02)], (x, y, 0), segs=16)); P.append(turned(M, 'wet', [(.12, low), (.12, -.4), (.114, -.38)], (x, y, 0), segs=16))
    k = max(1, round((L - head[1] - .4) / step))
    for i in range(k + 1):
        y = -.4 - (L - head[1] - .6) * i / k
        for q in (-1, 1): pile(q * (hw + .1), y, .02 if not rails else -.05)
        box(M, 'pile', (2 * hw + .4, .1, .18), (0, y, -.33), .01, uv=1)
    for x in ([-head[0] / 2 - .1, head[0] / 2 + .1] + ([-1.6, 1.6] if head[0] > 6 else [])):
        for y in (-(L - head[1]) - .3, -L + .3): pile(x, y, .95 if not rails and abs(x) > head[0] / 2 else -.05)
    if rails:
        def rail(a, b):
            A, B = Vector((*a, 0)), Vector((*b, 0)); d = (B - A).length; n = max(1, round(d / 1.7)); rz = math.degrees(math.atan2(B.y - A.y, B.x - A.x))
            for i in range(n + 1): p = A.lerp(B, i / n); box(M, 'pile', (.1, .1, 1.1), (p.x, p.y, .5), .012, uv=.8)
            for z, w, h in ((1.06, .14, .045), (.62, .04, .1), (.24, .04, .1)): ST.add('pile', (d, w, h), (0, 0, 0), .01, Matrix.Translation((A + B) / 2 + Vector((0, 0, z))) @ RZ(rz), 1)
        a, b, w = -.3, -(L - head[1]), head[0] / 2 - .07
        for q in (-1, 1): rail((q * (hw - .06), a), (q * (hw - .06), b)); rail((q * (hw - .06), b - .07), (q * w, b - .07)); rail((q * w, b - .07), (q * w, -L + .07)); rail((q * w, -L + .07), (q * 1.1, -L + .07))
        for q in (-1, 1):                                      # a ladder down to the water in the gap, two benches, lamps
            P.append(pipe(M, 'steel', [(q * .24, -L + .3, .75), (q * .24, -L - .08, .85), (q * .24, -L - .12, .1), (q * .24, -L - .12, -1.5)], .02, True))
        for i in range(5): P.append(pipe(M, 'steel', [(-.24, -L - .12, -.15 - i * .28), (.24, -L - .12, -.15 - i * .28)], .016))
        for q in (-1, 1):
            for i in range(4): box(M, 'plank', (1.7, .1, .035), (q * 2.9, -L + head[1] - .42 - i * .115, .45), .008, uv=1)
            for i in range(3): box(M, 'plank', (1.7, .03, .1), (q * 2.9, -L + head[1] - .27, .6 + i * .13), .008, uv=1)
            for x in (-.7, .7): box(M, 'dark', (.05, .5, .05), (q * 2.9 + x, -L + head[1] - .55, .41), .008); box(M, 'dark', (.05, .05, .42), (q * 2.9 + x, -L + head[1] - .75, .21), .008); box(M, 'dark', (.05, .05, .95), (q * 2.9 + x, -L + head[1] - .3, .47), .008)
    else:
        for q in (-1, 1):
            for y in (-(L - head[1]) - .25, -L + .25): P += [turned(M, 'steel', [(0, 0), (.05, 0), (.05, .012), (0, .014)], (q * (head[0] / 2 - .14), y, 0), segs=12), pipe(M, 'steel', [(q * (head[0] / 2 - .14), y - .11, .055), (q * (head[0] / 2 - .14), y - .06, .06), (q * (head[0] / 2 - .14), y + .06, .06), (q * (head[0] / 2 - .14), y + .11, .055)], .012), pipe(M, 'steel', [(q * (head[0] / 2 - .14), y, 0), (q * (head[0] / 2 - .14), y, .06)], .014)]
        for i in range(5): P.append(pipe(M, 'steel', [(.5, -L - .1, -.1 - i * .27), (.95, -L - .1, -.1 - i * .27)], .015))
        for x in (.5, .95): P.append(pipe(M, 'steel', [(x, -L + .35, .02), (x, -L + .3, .7), (x, -L - .06, .75), (x, -L - .1, .1), (x, -L - .1, -1.35)], .019, True))
    if lamp:
        for x, y in lamp:
            box(M, 'pile', (.11, .11, 2.5), (x, y, 1.25), .012, uv=.8); box(M, 'dark', (.34, .05, .05), (x - math.copysign(.14, x), y, 2.4), .008)
            P += [turned(M, 'dark', [(0, .1), (.03, .1), (.05, .05), (.15, 0), (.145, 0), (.04, .04)], (x - math.copysign(.28, x), y, 2.26), segs=20), turned(M, 'warm', [(0, -.05), (.04, -.03), (.045, .02), (0, .04)], (x - math.copysign(.28, x), y, 2.26), segs=12)]
    return P


def lk_dock():
    M = F.Lazy(); return fin(M, pier(M, [], .9, 18.4, (4.4, 2.6), False, [(-2.0, -16.2)], seed=3), 'house dock, 18.4 m', dir=(-1, -.6, .5))


def lk_pier():
    M = F.Lazy(); return fin(M, pier(M, [], 1.3, 28, (9, 4.4), True, [(-1.24, -6), (1.24, -14), (-1.24, -22.5), (4.36, -27.6), (-4.36, -27.6)], seed=5), 'public pier, 28 m', dir=(-1, -.6, .5))


# ------------------------------------------------------------------------------------------------ the shore's furniture
def lk_chair():
    M = F.Lazy(); X = {'shutter': M['wood_white']}; return fin(M, LH.adirondack(X, 0, 0, 0, 0), 'Adirondack chair')


def lk_fire():
    """a fire ring of field stones, a crossed log fire that has burned down in the middle, split logs stacked by it"""
    M = F.Lazy(); r = random.Random(4); P = []
    for ring_, z, n in ((1.0, .13, 15), (1.0, .36, 14)):
        for k in range(n):
            a = (k + (.5 if z > .2 else 0)) / n * TAU; s = (.36 + r.uniform(-.03, .04), .34 + r.uniform(-.04, .04), .25 + r.uniform(-.02, .03))
            o = C.softbox('st', s, radius=.11, step=.035, mat=M['boulder'], uv=.7)
            for v in o.data.vertices: v.co += Vector((math.sin(v.co.y * 17 + k), math.sin(v.co.z * 19 + k * 2), math.sin(v.co.x * 15 + k * 3))) * .016
            P.append(at(o, (math.cos(a) * ring_, math.sin(a) * ring_, z), RZ(math.degrees(a) + r.uniform(-8, 8))))
    P.append(turned(M, 'ashbed', [(0, .17), (.3, .15), (.7, .08), (.95, .05)], segs=32))
    for k in range(7):
        a = k / 7 * TAU + .2; P.append(pipe(M, 'char' if k % 2 else 'bark', [(math.cos(a) * .62, math.sin(a) * .62, .15), (math.cos(a) * .08, math.sin(a) * .08, .58)], .055 + r.uniform(-.01, .012)))
    for k in range(9): P.append(at(C.softbox('em', (.09, .08, .06), radius=.02, step=.02, mat=M['pinkneon'] if 0 else M['ember'] if 'ember' in F.Lazy.MAKE else M['warm']), (r.uniform(-.25, .25), r.uniform(-.25, .25), .18), RZ(r.uniform(0, 90))))
    for row in range(4):
        for k in range(7 - row):
            x = 2.1 + 0; y = -.6 + k * .19 + row * .095; z = .1 + row * .165; R = .088
            P.append(at(C.lathe('log', [(0, -.24), (R, -.24), (R * 1.02, 0), (R, .24), (0, .24)], segs=9, mat=M['bark']), (x, y, z), RY(90))); P.append(at(C.lathe('lg', [(0, .242), (R * .9, .242), (R * .9, .238)], segs=9, mat=M['endgrain']), (x, y, z), RY(90))); P.append(at(C.lathe('lg', [(0, .242), (R * .9, .242), (R * .9, .238)], segs=9, mat=M['endgrain']), (x, y, z), RY(-90)))
    return fin(M, P, 'fire ring with a wood stack', dir=(-.7, -1, .8))


F.Lazy.MAKE['ember'] = lambda: glow('lk_ember', (.5, .08, .01), (1, .22, .03), 2.4)


def lk_rack():
    """a timber rack with canoes and a kayak on its arms"""
    M = F.Lazy()
    for y in (-1.2, 1.2):
        box(M, 'pile', (.14, .14, 2.3), (0, y, 1.15), .014, uv=.8); box(M, 'pile', (1.3, .14, .12), (0, y, .06), .014, uv=.8)
        for z in (.5, 1.15, 1.8): box(M, 'pile', (1.7, .1, .1), (0, y, z), .012, uv=.8); box(M, 'cloth_teal', (1.72, .13, .02), (0, y, z + .055), .006)
        for q in (-1, 1): ST.add('pile', (.08, .09, .62), (0, 0, 0), .01, Matrix.Translation((q * .27, y, .28)) @ RY(q * -40), .8)
    box(M, 'pile', (.1, 2.5, .1), (0, 0, 2.25), .012, uv=.8)
    for q, z, f in ((-1, .5, 'hullred'), (1, .5, 'hullgreen'), (-1, 1.15, 'hullgreen'), (1, 1.15, 'hullred'), (-1, 1.8, 'hullwhite')):
        p, half, sheer = shell_boat(M, 4.6, .8, .44, .1, f, 'cedarhull', bow=.2, stern=.2, full=1.3, n=26); P_.extend(at(o, (q * .45, 0, z + .4), RY(180)) for o in p)
    P = list(P_); P_.clear()
    return fin(M, P, 'canoe rack, loaded', dir=(-1, -.6, .5))


P_ = []


def lk_bandstand():
    """an eight-sided bandstand on a stone drum: turned posts, fretwork, a bell-cast shingle roof with a copper cap, benches round the inside"""
    M = F.Lazy(); H = K.mats(); H['shingle'] = C.pbr('lk_shingle_dark', asset='RoofingTiles003', tint=(.26, .28, .27), contrast=1.0, rough=.95, normal=1.6)
    R, G, P = 3.6, .75, []
    v = [Vector((math.cos((k + .5) / 8 * TAU) * R, math.sin((k + .5) / 8 * TAU) * R, 0)) for k in range(8)]
    oct_ = lambda r, z: [(math.cos((k + .5) / 8 * TAU) * r, math.sin((k + .5) / 8 * TAU) * r, z) for k in range(8)]
    drum = C.loft('drum', [oct_(R + .12, 0), oct_(R + .12, G - .08)], M['fieldstone'], smooth=False); C.uv_box(drum, 1.2); cap = C.loft('cap', [oct_(R + .22, G - .09), oct_(R + .24, G - .06), oct_(R + .24, G - .02), oct_(R + .2, G)], M['lime'], cap_end=True, smooth=False); C.uv_box(cap, 1); P += [drum, cap]
    for i in range(48):
        y = -R + .15 + i * (2 * R - .3) / 47; lim = min(R * math.cos(TAU / 16), (R / math.cos(0) - abs(y)) * 1.0 + 0) if abs(y) > R * math.sin(TAU / 16) else R * math.cos(TAU / 16)
        q = R * math.cos(TAU / 16); a = R * math.sin(TAU / 16); w = q if abs(y) <= a else max(.05, q - (abs(y) - a) * (q - a) / (q - a))
        box(M, 'plank', (2 * w - .06, .14, .03), (0, y, G + .012), .005, uv=1.1)
    for k in range(8):
        a, b = v[k], v[(k + 1) % 8]; m = (a + b) / 2; rz = math.degrees(math.atan2(b.y - a.y, b.x - a.x)); d = (b - a).length; front = k == 5
        P.append(turned(M, 'wood_white', [(.0, 0), (.11, 0), (.11, .5), (.085, .53), (.06, .6), (.075, .9), (.08, 1.4), (.065, 2.0), (.06, 2.1), (.09, 2.14), (.09, 2.2), (.11, 2.24), (.11, 2.75), (0, 2.75)], (a.x * .965, a.y * .965, G), segs=20))
        T = Matrix.Translation(m * .965 + Vector((0, 0, G))) @ RZ(rz); L = d * .965
        ST.add('wood_white', (L, .12, .24), (0, 0, 2.66), .012, T, .8); ST.add('wood_white', (L, .05, .05), (0, 0, 2.12), .008, T, .8)
        for i in range(12): x = -L / 2 + (i + .5) * L / 12; P.append(at(C.lathe('sp', [(0, 0), (.016, .02), (.03, .1), (.014, .18), (.03, .26), (.016, .36), (0, .4)], segs=8, mat=M['wood_white']), T @ Vector((x, 0, 2.14))))
        for q in (-1, 1): P.append(C.tube('br', [T @ Vector((q * (L / 2 - .08), 0, 1.75)), T @ Vector((q * (L / 2 - .14), 0, 1.98)), T @ Vector((q * (L / 2 - .5), 0, 2.1))], radius=.022, mat=M['wood_white'], res=6))
        if not front:
            for z, h in ((.86, .06), (.16, .06)): ST.add('wood_white', (L, .08, h), (0, 0, z), .012, T, .8)
            for i in range(13): x = -L / 2 + .1 + (i + .5) * (L - .2) / 13; P.append(at(C.lathe('bl', [(0, 0), (.022, 0), (.022, .08), (.034, .2), (.018, .42), (.018, .5), (.024, .56), (.022, .66), (0, .66)], segs=10, mat=M['wood_white']), T @ Vector((x, 0, .18))))
            for i in range(3): ST.add('plank', (L * .8, .11, .035), (0, .28 + i * .125, .44), .008, T, 1)
            for q in (-.6, .6): ST.add('dark', (.05, .36, .4), (q, .4, .22), .008, T, 1)
        # the roof: two pitches, laid as real shingle planes with a cap on every hip
        def ed(r, z): return [Vector((math.cos((j + .5) / 8 * TAU) * r, math.sin((j + .5) / 8 * TAU) * r, z)) for j in (k, k + 1)]
        E, F2, T3 = ed(R + .62, G + 2.68), ed(R - .7, G + 3.4), ed(.42, G + 5.1)
        P += [K.roof_plane('r', tuple(E[0]), tuple(E[1]), tuple(F2[1]), tuple(F2[0]), H['shingle'], .07), K.roof_plane('r', tuple(F2[0]), tuple(F2[1]), tuple(T3[1]), tuple(T3[0]), H['shingle'], .07)]
        P += [K.beam('hip', E[0] + Vector((0, 0, .09)), F2[0] + Vector((0, 0, .09)), .16, .035, H['shingle']), K.beam('hip', F2[0] + Vector((0, 0, .09)), T3[0] + Vector((0, 0, .09)), .16, .035, H['shingle']), K.beam('fas', E[0] - Vector((0, 0, .04)), E[1] - Vector((0, 0, .04)), .05, .2, M['wood_white'])]
        c = C.mesh_obj('ceil', [tuple(p - Vector((0, 0, .05))) for p in (E[0], E[1], F2[1], F2[0], T3[1], T3[0])], [(0, 3, 2, 1), (3, 5, 4, 2)], M['wood_white']); C.uv_box(c, .8); P.append(c)
    P += [turned(M, 'copper', [(.5, 0), (.46, .06), (.3, .3), (.26, .55), (.34, .6), (.3, .68), (.1, .95), (.05, 1.15), (.09, 1.22), (.09, 1.3), (.03, 1.38), (.012, 1.9), (0, 1.92)], (0, 0, G + 5.05), segs=8 * 3), pipe(M, 'dark', [(0, 0, G + 4.6), (0, 0, G + 3.0)], .012), turned(M, 'dark', [(.26, 0), (.24, .06), (.06, .16), (0, .18)], (0, 0, G + 2.86), segs=24), turned(M, 'warm', [(0, -.1), (.12, -.06), (.15, .02), (0, .04)], (0, 0, G + 2.88), segs=20)]
    for i in range(4): box(M, 'lime', (2.1, .36, .19 * (4 - i) - .01), (0, -R - .1 - i * .34 + .05, (.19 * (4 - i) - .01) / 2), .015, uv=.9)
    for q in (-1, 1): P.append(pipe(M, 'dark', [(q * 1.12, -R + .15, G + .95), (q * 1.12, -R - 1.25, .95), (q * 1.12, -R - 1.25, 0)], .022)); P.append(pipe(M, 'dark', [(q * 1.12, -R + .15, G + .95), (q * 1.12, -R + .15, G)], .022))
    return fin(M, P, 'bandstand on the green', dir=(-.5, -1, .25))


def lk_sign():
    """the way into Lakeside: two field-stone piers, a carved board with gilt letters, a small copper roof, planting"""
    M = F.Lazy(); P = []
    for q in (-1, 1): box(M, 'fieldstone', (.75, .75, 2.1), (q * 2.2, 0, 1.05), .03, uv=1); box(M, 'lime', (.95, .95, .12), (q * 2.2, 0, 2.16), .03, uv=.8); P += F.lantern(M, (q * 2.2, 0, 2.22))
    box(M, 'fieldstone', (3.7, .5, .55), (0, 0, .27), .03, uv=1); box(M, 'lime', (3.7, .6, .08), (0, 0, .58), .02, uv=.8)
    box(M, 'signwood', (3.6, .12, 1.15), (0, 0, 1.35), .03, uv=1.2)
    for q in (-1, 1):
        for z, w in ((.84, 3.4), (1.86, 3.4)): box(M, 'gilt', (w, .02, .025), (0, q * .065, z), .006)
        rz = 0 if q < 0 else 180
        P += [at(letters('LAKESIDE', .44, M['gilt'], (0, 0, 0), depth=.02), (0, q * .075, 1.46), RZ(rz)), at(letters('EMPIRE CITY', .15, M['gilt'], (0, 0, 0), depth=.012, spacing=1.3), (0, q * .072, 1.03), RZ(rz))]
    for q in (-1, 1): ST.add('copper', (3.9, .55, .04), (0, 0, 0), .01, Matrix.Translation((0, q * .2, 2.03)) @ RX(q * -26), 1)
    for k in range(9): P += F.shrub(M, (-1.8 + k * .45, -.75 - (k % 2) * .25, 0), .26, .5, seed=k, n=40)
    return fin(M, P, 'Lakeside entrance sign', dir=(-.5, -1, .3))


# ------------------------------------------------------------------------------------------------ the Boathouse
def boathouse(deck):
    """a shingle-style boathouse, 15 x 11: the front to the lane with a porch and a hire window, the back on piles with three boat doors to a low launching dock and a balcony over them"""
    M, L = LH.mats()
    pb = C.pbr
    M['shake'] = pb('bh_shake', asset='RoofingTiles003', tint=(.33, .36, .33), contrast=.5, rough=.9, normal=1.5)
    for k in ('trim', 'gutter', 'board'): M[k] = pb('bh_trim', asset='Wood049', tint=(.93, .91, .85), contrast=.12, rough=.45, normal=.3)
    M['door'] = pb('bh_door', asset='Wood049', tint=(.32, .05, .04), contrast=.3, rough=.35, normal=.3, coat=.4); M['shutter'] = M['door']
    M['shingle'] = pb('bh_roof', asset='RoofingTiles003', tint=(.2, .23, .21), contrast=1.1, rough=.95, normal=1.6)
    G, E, P = .16, 4.0, []
    A = LH.Body(M, L, -7.5, 7.5, -5.0, 5.4, G - .1, E, 'shake')
    A.door('S', 0, G, w=1.7, h=2.3, lites=.45, style='craftsman')
    A.win('S', -4.6, G + 1.0, 2.4, 1.3, style='casement', grid=(4, 2)); A.win('S', 4.6, G + .75, 2.4, 1.6, style='casement', grid=(4, 3))
    for sd in 'EW':
        for y in (-3.2, 0, 3.2): A.win(sd, y, G + .85, 1.3, 1.5, style='casement', grid=(3, 3))
    for i, x in enumerate((-4.7, 0, 4.7)): A.glass('N', x, G, 3.6, 2.7, 'dining' if i != 1 else 'lounge', 3.4, 1, 3 + i)
    P += A.done(found=('stone', .5))
    P += [rbox('fl', (14.4, 9.8, .1), (0, .2, G - .06), M['interior'], bev=0, uv=0)]
    P += K.gable_roof(M, -7.5, 7.5, -5.0, 5.4, E, 38, over=.7, rake=.6, axis='X', end_mat='shake', vent='round', brackets=True)
    # a cross gable each way: over the door with the name in it, over the balcony with a wide window
    P += K.gable_roof(M, -2.9, 2.9, -5.6, .2, E, 45, over=.5, rake=.5, axis='Y', end_mat='shake', gutters=False, vent=None, brackets=True, end_windows={-1: [(1.5, 1.0, E + 1.25, 0, dict(style='casement', grid=(4, 2), casing='flat', head='cap', curtain=False))]})
    P += K.gable_roof(M, -3.4, 3.4, .2, 6.2, E, 45, over=.5, rake=.5, axis='Y', end_mat='shake', gutters=False, vent=None, brackets=True, end_windows={1: [(2.6, 1.5, E + .9, 0, dict(style='casement', grid=(6, 3), casing='flat', head='cap', curtain=False))]})
    P += [rbox('pn', (5.7, .5, .1), (0, -5.3, E + .05), M['trim'], bev=.01, uv=1), rbox('pn', (6.7, .7, .1), (0, 5.85, E + .05), M['trim'], bev=.01, uv=1)]
    # the cupola: louvres, a bell roof of copper, a vane that is a fish
    zr = E + 5.9 * math.tan(math.radians(38)) + .1
    P += [rbox('cb', (1.5, 1.5, 1.2), (0, .2, zr - .1), M['trim'], bev=.02, uv=.8)] + [rbox('lv', (.95, .05, .05), (0, .2 + q * .77, zr + .0 + i * .08), M['shutter'], bev=.01, uv=.5) for q in (-1, 1) for i in range(6)] + [rbox('lv', (.05, .95, .05), (q * .77, .2, zr + i * .08), M['shutter'], bev=.01, uv=.5) for q in (-1, 1) for i in range(6)] + [rbox('cc', (1.75, 1.75, .1), (0, .2, zr + .55), M['trim'], bev=.02, uv=.6)]
    sq = lambda r, z: [(sx * r, .2 + sy * r, z) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    bell = C.loft('bell', [sq(.98 - .9 * (1 - (1 - i / 9) ** 1.9), zr + .6 + 1.15 * i / 9) for i in range(10)], L['copper'], cap_end=True, smooth=False); C.uv_box(bell, .8); P.append(bell)
    P += [pipe(L, 'dark', [(0, .2, zr + 1.7), (0, .2, zr + 2.6)], .014), pipe(L, 'dark', [(-.3, .2, zr + 2.05), (.3, .2, zr + 2.05)], .009)]
    fs = [(-.42, 0), (-.3, .09), (-.08, .13), (.12, .09), (.26, .02), (.42, .13), (.38, 0), (.42, -.12), (.26, -.02), (.1, -.08), (-.1, -.11), (-.3, -.07)]
    P.append(K.prism('fish', [(x, z + zr + 2.62) for x, z in fs], .19, .21, L['gilt'], uv=0))
    # the front porch, sign board, the hire window's shelf and awning, lamps
    P += K.porch(M, -7.5, 7.5, -5.0, 2.0, G, 3.0, cols=6, col='square' if 0 else 'tapered', rail='baluster', deck='deck', steps_at=0, steps_w=15.2, skirt=None, rail_skip=None) if False else []
    for x in (-7.2, -4.4, -1.6, 1.6, 4.4, 7.2): P += [rbox('po', (.2, .2, 2.85), (x, -6.95, G + 1.42), M['trim'], bev=.012, uv=.8), rbox('pb', (.3, .3, .3), (x, -6.95, G + .15), M['trim'], bev=.015, uv=.8)] + [K.beam('kn', (x + q * .1, -6.95, 2.35), (x + q * .55, -6.95, 2.85), .1, .12, M['trim']) for q in (-1, 1)]
    P += [rbox('pbm', (15.0, .24, .28), (0, -6.95, 3.0), M['trim'], bev=.012, uv=.8, uv_rot=True)] + K.shed_roof(M, -7.5, 7.5, -5.0, -7.35, 3.72, 3.1, mat='shingle', thick=.1, rake=.25)
    P += [rbox('sb', (5.0, .1, .62), (0, -7.22, 3.28), L['signwood'], bev=.02, uv=1)] + [at(letters('THE BOATHOUSE', .36, L['gilt'], (0, 0, 0), depth=.02, spacing=1.08), (0, -7.3, 3.29))]
    P += [rbox('sh', (2.7, .42, .05), (-4.6, -5.2, G + .97), M['deck'], bev=.01, uv=1)] + [at(letters('BOATS · BAIT · ROOT BEER', .13, L['gilt'], (0, 0, 0), depth=.01), (-4.6, -5.1, G + 2.62)), rbox('hb', (2.7, .04, .24), (-4.6, -5.05, G + 2.62), L['signwood'], bev=.01, uv=1)]
    for x in (-1.55, 1.55, -6.6, 6.6): P += K.place_side(lantern(M, 0, style='coach'), 'S', *A.box, x, G + 1.95)
    # oars on the wall, a bench, a life ring, flower tubs
    for i, x in enumerate((-2.75, -2.5)): P += [K.beam('oar', (x, -5.09, G + .35), (x, -5.09, G + 2.3), .04, .04, L['ash']), rbox('obl', (.13, .025, .5), (x, -5.09, G + 2.45), L['hullwhite'], bev=.01)]
    P.append(at(C.lathe('ring', [(.24 + .065 * math.cos(a / 12 * TAU), .065 * math.sin(a / 12 * TAU)) for a in range(13)], segs=36, mat=L['orange'], cap=False), (2.55, -5.12, G + 1.7), RX(90)))
    for i in range(4): P.append(rbox('bn', (2.2, .1, .04), (4.6, -5.55 - i * .115, G + .46), L['plank'], bev=.008, uv=1))
    for i in range(3): P.append(rbox('bn', (2.2, .03, .1), (4.6, -5.36, G + .62 + i * .13), L['plank'], bev=.008, uv=1))
    for x in (3.75, 5.45): P += [rbox('bl', (.06, .5, .44), (x, -5.7, G + .22), M['iron'], bev=.01), rbox('bl', (.06, .05, .9), (x, -5.38, G + .45), M['iron'], bev=.01)]
    for x in (-7.0, 7.0, -1.5, 1.5): P += [turned(L, 'pile', [(0, 0), (.26, 0), (.32, .4), (.3, .42), (.27, .38), (0, .38)], (x, -6.4, G), segs=18)] + F.shrub(L, (x, -6.4, G + .34), .3, .5, seed=int(x * 3), n=50)
    # the lake side: boat doors slid open at each side of the glass, the balcony over, stairs, the low launching deck on piles
    for x in (-4.7, 0, 4.7):
        for q in (-1, 1): P += [rbox('sd', (.42 if abs(x + q * 2.05) < 7 else .3, .07, 2.75), (x + q * 2.03, 5.47, G + 1.37), M['door'], bev=.008, uv=.8)]
        P.append(rbox('trk', (4.6, .06, .09), (x, 5.5, G + 2.83), M['iron'], bev=.01))
    P += [rbox('bf', (15.0, 1.7, .12), (0, 6.25, 3.32), M['deck'], bev=.01, uv=1.1), rbox('bb', (15.0, .2, .28), (0, 6.95, 3.14), M['trim'], bev=.01, uv=.8, uv_rot=True)] + railing(M, (-7.45, 7.0), (7.45, 7.0), 3.38, kind='baluster') + railing(M, (-7.45, 5.5), (-7.45, 7.0), 3.38, kind='baluster') + railing(M, (7.45, 5.5), (7.45, 7.0), 3.38, kind='baluster')
    for x in (-7.3, -2.4, 2.4, 7.3): P += [rbox('bp', (.22, .22, 3.7), (x, 6.95, 1.2), M['trim'], bev=.012, uv=.8)]
    lo = -.6
    house, P = P, [rbox('pd', (15.0, 2.2, .12), (0, -6.1, G - .06), M['deck'], bev=.01, uv=1.2)]      # from here on: what stays when the house steps aside for him to be inside it
    P += [rbox('dk', (15.0, 1.7, .1), (0, 6.25, G - .05), M['deck'], bev=.01, uv=1.1)]
    P += [rbox('st', (4.4, .36, .06), (x, 7.25 + i * .32, G - .19 * (i + 1)), M['deck'], bev=.008, uv=1, uv_rot=True) for x in (-4.7, 0, 4.7) for i in range(3)]
    n = 22
    P += [rbox('lb', (15.8, .138, .04), (0, 8.0 + .145 * i, lo - .02), L['plank'], bev=.005, segs=1, uv=1.1, uv_rot=True) for i in range(n)] + [rbox('lf', (15.8, .08, .26), (0, y, lo - .17), L['pile'], bev=.01, uv=.9, uv_rot=True) for y in (8.0, 11.1)]
    for x in (-7.8, -4.7, -1.6, 1.6, 4.7, 7.8):
        for y in (4.8, 8.1, 11.2):
            top = G - .1 if y < 5 else lo + (.9 if y > 11 and abs(x) > 7 else .02)
            P += [turned(L, 'pile', [(.13, -1.6), (.13, top - .03), (.1, top), (0, top)], (x, y, 0), segs=16), turned(L, 'wet', [(.136, -5), (.136, -1.0), (.13, -.98)], (x, y, 0), segs=16)]
    P += [rbox('sk', (15.0, .1, 1.1), (0, 5.42, -.45), L['pile'], bev=.01, uv=.9)]
    # the way down to the boats round the side: a boardwalk level with the porch, a ramp with battens, and the corner of the low dock
    rz = lambda y: .04 if y < 1.5 else lo if y > 8 else .04 + (lo - .04) * (y - 1.5) / 6.5
    for i in range(112):
        y = -5.2 + .145 * i
        P.append(rbox('gw', (1.5, .138, .04), (8.4, y, rz(y) - .02), L['plank'], bev=.005, segs=1, uv=1.1, uv_rot=True))
    for i in range(12): y = 1.9 + i * .52; P.append(rbox('gb', (1.3, .05, .025), (8.4, y, rz(y) + .012), L['pile'], bev=.006, uv=.8, uv_rot=True))
    for x in (7.72, 9.08):
        for y0, y1 in ((-5.2, 1.5), (1.5, 8.0), (8.0, 11.0)): P.append(K.beam('gs', (x, y0, rz(y0) - .16), (x, y1, rz(y1 - 1e-3) - .16), .08, .22, L['pile']))
        for y in (1.5, 4.8, 8.1, 11.2): P += [turned(L, 'pile', [(.12, -1.6), (.12, rz(y) - .06), (.1, rz(y) - .03), (0, rz(y) - .03)], (x, y, 0), segs=16), turned(L, 'wet', [(.126, -5), (.126, -1.0), (.12, -.98)], (x, y, 0), segs=16)]
    for y in (-3.4, -.95, 1.5, 3.7, 5.9, 8.1, 10.9): P += [rbox('gp', (.09, .09, 1.0), (9.1, y, rz(y) + .48), M['trim'], bev=.012, uv=.8), rbox('gc', (.14, .14, .04), (9.1, y, rz(y) + 1.0), M['trim'], bev=.012, uv=.8)]
    for y0, y1 in ((-3.4, 1.5), (1.5, 8.1), (8.1, 10.9)):
        for h, r in ((.93, .045), (.6, .03), (.3, .03)): P.append(K.beam('gr', (9.1, y0, rz(y0) + h), (9.1, y1, rz(y1) + h), r, r * 1.5, M['trim']))
    use, drop = (P, house) if deck else (house, P)
    for o in drop:
        if o: bpy.data.objects.remove(o, do_unlink=True)
    return [p for p in use if p], 'the Boathouse, Lakeside' + (': its porch floor and docks' if deck else ''), *KEEP, {'dir': (-.6, -1, .3), 'zoom': .95}


def lk_boathouse(): return boathouse(False)
def lk_boatdeck(): return boathouse(True)


def lk_bowrider():
    r = marine.bowrider(); return bake([p for p in r[0] if p]), r[1], *KEEP, r[4]


B = {k: v for k, v in list(globals().items()) if k.startswith('lk_')}
if __name__ == '__main__':
    a = _argv[_argv.index('--') + 1:]
    if '--view' in a:                                  # look only: no export
        for nm in [x for x in a if x in B]:
            K.reset(); C.MATS.clear(); P = B[nm]()[0]
            for vn, v in (('front', (.5, -1, .3)), ('back', (-.6, 1, .3))): K.preview(P, f'{nm}-{vn}', size=(900, 560), samples=24, cam_dir=v, zoom=1.15)
    else:
        sys.argv = _argv
        C.run(B)
