"""Plants for every room (owner, 2026-12-25: "lets d insides too"): the game had two potted plants for all its homes and lobbies. Our own kentia palm and
fiddle fig, and beds, troughs and hanging bowls filled with the photo-scanned ferns and calatheas (Poly Haven, CC0; tools/interiors/planters.py brings them in).
    .tools/blender.sh -b -t 2 --python tools/interiors/greens.py -- all | gr_palm gr_fig gr_trough gr_hang gr_bed"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import common as C
KEEP = (C.OUT_DIR, C.CATALOG, C.PREVIEW_DIR, C.MAX_BYTES)
sys.path.insert(0, os.path.join(HERE, '..', 'city'))
import rstreet as RS
C.OUT_DIR, C.CATALOG, C.PREVIEW_DIR, C.MAX_BYTES = KEEP
import planters as PL
from mathutils import Vector
import bpy
PL.PH = os.path.join(C.ROOT, 'scratch', 'office-look3', 'assets', 'city', 'ph')
TAU = math.tau
CAL = ['calathea_orbifolia_01_' + k for k in 'abcde']


def M():
    return {'leaf': C.pbr('gr_frond', color=(.045, .115, .03), rough=.42, normal_tex=False, rough_tex=False),
            'stem': C.pbr('gr_stem', color=(.13, .20, .06), rough=.55, normal_tex=False, rough_tex=False),
            'bark': C.pbr('gr_bark', asset='Bark012', tint=(.27, .20, .14), mix=.6, rough=.95, normal=1.1, size=512),
            'glaze': C.pbr('gr_glaze', color=(.028, .030, .032), rough=.24, coat=.7),
            'white': C.pbr('gr_white', asset='Plaster001', tint=(.80, .77, .71), mix=.9, rough=.7, normal=.4, size=512),
            'brass': C.pbr('gr_brass', color=(.62, .44, .20), rough=.28, metal=1, normal_tex=False, rough_tex=False),
            'trav': C.pbr('gr_travertine', asset='Concrete034', tint=(.70, .62, .50), mix=.7, rough=.6, normal=.5, size=1024),
            'soil': C.pbr('gr_soil', asset='Ground037', tint=(.085, .06, .045), mix=.7, rough=1, normal=1.2, size=512)}


def pot(m, mat, r, h, x=0, y=0):
    P = [C.lathe('pot', [(0, 0), (r * .62, 0), (r * .66, .012), (r * .82, h * .30), (r * .97, h * .74), (r, h * .97), (r * .985, h), (r * .92, h), (r * .90, h * .93), (r * .88, h * .86), (0, h * .86)], 56, m[mat]),
         C.lathe('soil', [(0, h * .90), (r * .5, h * .905), (r * .9, h * .885)], 40, m['soil'])]
    for o in P:
        C.place(o, (x, y, 0))
    return P


def palm(m, r, at, n, tall, reach):
    """a kentia: canes from the soil, each a frond that rises and hangs, a row of folded leaflets down both sides"""
    P, V, F = [], [], []
    for k in range(n):
        a = TAU * k / n * 2.4 + r.uniform(-.25, .25)
        up, out = tall * r.uniform(.72, 1.05), reach * r.uniform(.7, 1.05)
        s = Vector(at) + Vector((.05 * math.cos(a), .05 * math.sin(a), 0))
        side = Vector((-math.sin(a), math.cos(a), 0))

        def q(t):
            return s + Vector((math.cos(a) * out * t ** 2.1, math.sin(a) * out * t ** 2.1, up * (1.28 * t - .46 * t ** 3.2)))
        P.append(C.tube('cane', [tuple(q(i / 9)) for i in range(10)], .0095, m['stem'], res=2, bevel_res=2, taper=[1, .28]))
        cnt = 21
        for i in range(cnt):
            t = .40 + .59 * i / (cnt - 1)
            p, d = q(t), (q(min(1, t + .02)) - q(t - .02)).normalized()
            l = .40 * reach * (math.sin(math.pi * (.18 + .74 * (i / (cnt - 1)))) ** .8) * r.uniform(.9, 1.08)
            for sg in (1, -1):
                dr = (side * sg * .86 + d * .55 + Vector((0, 0, .10))).normalized()
                w = d * .016 * (1 + reach * .5)
                b = len(V)
                for u, dz, wd in ((0, 0, .35), (.35, .012, 1), (.72, -.045, .85), (1, -.15 * r.uniform(.7, 1.4), .06)):
                    c = p + dr * l * u + Vector((0, 0, dz * l / .3))
                    V += [c - w * wd + Vector((0, 0, .006 * wd)), c, c + w * wd + Vector((0, 0, .006 * wd))]
                for j in range(3):
                    for e in (0, 1):
                        F.append((b + j * 3 + e, b + j * 3 + e + 1, b + j * 3 + e + 4, b + j * 3 + e + 3))
    P.append(C.mesh_obj('leaflets', [tuple(v) for v in V], F, m['leaf'], smooth=True))
    return P


def fig(m, r, at, tall, count):
    """a fiddle fig: two bare stems, big scanned leaves up the top half"""
    P, L = [], RS.Leafage()
    for k in range(2):
        a = 2.2 * k + .5
        pts = [Vector(at) + Vector((.03 * math.cos(a) + .10 * k * t * math.cos(a) + .025 * math.sin(t * 7 + k), .03 * math.sin(a) + .10 * t * math.sin(a), tall * (1 - .2 * k) * t)) for t in [i / 10 for i in range(11)]]
        P.append(C.tube('stem', [tuple(p) for p in pts], .021, m['bark'], res=3, bevel_res=3, taper=[1, .4]))
        for i in range(count // 2):
            t = .34 + .66 * (i + .5) / (count // 2)
            j = min(9, int(t * 10))
            p = pts[j].lerp(pts[j + 1], t * 10 - j)
            b = i * 2.39996 + k
            up = -.1 + .95 * t ** 3
            d = Vector((math.cos(b), math.sin(b), up)).normalized()
            stalk = p + d * .06
            P.append(C.tube('stalk', [tuple(p), tuple(stalk)], .0035, m['stem'], res=1, bevel_res=1))
            L.leaf(stalk, d, Vector((0, 0, 1)), r.uniform(.22, .31), r=r)
    P.append(L.build(RS.F.Lazy()['leaves']))
    return P


def scans(name, keep, h, z, x, y, spread=.09, turn=0):
    o = PL.import_plant(name, h, z, keep, spread)
    for q in o:
        q.location.x += x
        q.location.y += y
    bpy.context.view_layer.update()
    return o


def gr_palm():
    m, r = M(), random.Random(5)
    return pot(m, 'glaze', .27, .44) + palm(m, r, (0, 0, .38), 11, 1.75, .85), 'Kentia palm, 2.2 m, in a black glazed pot.', {}


def gr_fig():
    m, r = M(), random.Random(8)
    return pot(m, 'white', .24, .40) + fig(m, r, (0, 0, .34), 1.55, 74), 'Fiddle fig, 1.9 m, in a pale plaster pot.', {}


def trough(m, w, d, h, foot):
    P = [C.rbox('body', (w, d, h), (0, 0, foot + h / 2), m['trav'], bev=.012, uv=.9), C.rbox('soil', (w - .06, d - .06, .02), (0, 0, foot + h - .004), m['soil'], bev=.004, uv=.5)]
    P += [C.rbox('rim', (w + .012, .012, .022), (0, s * d / 2, foot + h - .016), m['brass'], bev=.003) for s in (1, -1)] + [C.rbox('rim', (.012, d + .012, .022), (s * w / 2, 0, foot + h - .016), m['brass'], bev=.003) for s in (1, -1)]
    if foot > .02:
        P += [C.lathe('foot', [(0, 0), (.022, 0), (.024, .008), (.016, foot * .5), (.026, foot)], 20, m['brass']) for _ in range(4)]
        for o, (x, y) in zip(P[-4:], [(a * (w / 2 - .08), b * (d / 2 - .07)) for a in (1, -1) for b in (1, -1)]):
            C.place(o, (x, y, 0))
    return P


def gr_trough():
    m = M()
    P = trough(m, 1.5, .36, .40, .10)
    for i, x in enumerate((-.52, .02, .54)):
        P += scans('fern_02', ['fern_02_b', 'fern_02_d'] if i != 1 else ['fern_02_a', 'fern_02_c'], .44, .50, x, 0, .03) if i != 1 else scans('calathea_orbifolia_01', CAL, .46, .50, x, 0, .09)
    return P, 'Long travertine planter on brass feet: ferns either side of a calathea.', {}


def gr_hang():
    m = M()
    P = [C.lathe('bowl', [(0, 0), (.05, .004), (.13, .035), (.185, .10), (.20, .17), (.194, .175), (.18, .13), (0, .13)], 48, m['brass']), C.lathe('soil', [(0, .150), (.185, .148)], 32, m['soil'])]
    P += scans('fern_02', ['fern_02_a', 'fern_02_b', 'fern_02_d'], .40, .15, 0, 0, .05)
    for k in range(3):
        a = TAU * k / 3
        P.append(C.tube('wire', [(.196 * math.cos(a), .196 * math.sin(a), .17), (.01 * math.cos(a), .01 * math.sin(a), .98)], .0024, m['brass'], res=1, bevel_res=1))
    P += [C.tube('rod', [(0, 0, .97), (0, 0, 1.5)], .004, m['brass'], res=1, bevel_res=2), C.lathe('cap', [(0, 1.5), (.05, 1.5), (.05, 1.488), (.012, 1.47), (0, 1.47)], 24, m['brass'])]
    return P, 'Fern in a hanging brass bowl, 1.5 m from bowl to ceiling.', {}


def gr_bed():
    m, r = M(), random.Random(12)
    P = trough(m, 3.0, 1.2, .46, 0)
    P += palm(m, r, (-.75, .12, .42), 12, 2.1, 1.05) + fig(m, r, (.85, .15, .42), 1.75, 76)
    P += scans('calathea_orbifolia_01', CAL, .50, .46, .12, -.22, .12) + scans('calathea_orbifolia_01', CAL, .44, .46, -1.22, -.28, .10)
    P += scans('fern_02', ['fern_02_a', 'fern_02_b', 'fern_02_d'], .46, .46, -.55, -.36, .06) + scans('fern_02', ['fern_02_c', 'fern_02_d'], .46, .46, .72, -.38, .05) + scans('fern_02', ['fern_02_a', 'fern_02_b'], .44, .46, 1.24, -.18, .05)
    return P, 'A planted bed for a winter garden: kentia, fiddle fig, calatheas and ferns in travertine with a brass rim.', {}


if __name__ == '__main__':
    C.run({k: v for k, v in globals().items() if k.startswith('gr_')})
