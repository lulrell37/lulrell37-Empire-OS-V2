"""Gotham's streets (src/gothamPlan.js places them; the landmarks are in gotham_marks.py): stone and brick towers with piers that run up into pinnacles,
setbacks, beasts on the corners, fire escapes, tanks on the roofs, shops at the pavement.
    .tools/blender.sh -b -t 3 --python tools/city/gotham.py -- gt_a gt_b ...
Fronts face -Y (the game's +Z), origin = the middle at ground level. Each building has its own plain copy for far off (Low), drawn, not decimated.
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import marches as K
from marches import F, C, at, move, box, turned, pipe, RX, RY, RZ, TAU, Vector, Matrix, flat, glow, limb
import bpy
FN = os.path.join(HERE, 'fonts'); DECO = os.path.join(FN, 'PoiretOne-Regular.ttf'); SCRIPT = os.path.join(FN, 'Pacifico-Regular.ttf')
stone = lambda n, t, **k: (lambda: C.pbr('gt_' + n, asset='Concrete034', tint=t, mix=.86, rough_bias=.12, normal=1.1, **k))
def enamel(n, t): return lambda: C.pbr('gt_enamel_' + n, asset='Metal032', tint=t, mix=.96, rough=.42, metal=.08, normal=.5)


F.Lazy.MAKE.update({
    'lime': stone('lime', (.235, .23, .215)), 'soot': stone('soot', (.135, .137, .14)), 'gran': stone('granite', (.085, .09, .098)), 'sand': stone('sand', (.25, .205, .155)), 'trim': stone('trim', (.30, .295, .275)),
    'brick': lambda: C.pbr('gt_brick', asset='Bricks101', tint=(.23, .115, .085), mix=.6, rough_bias=.1, normal=1.2), 'brickd': lambda: C.pbr('gt_brick_dark', asset='Bricks102', tint=(.125, .092, .08), mix=.7, rough_bias=.1, normal=1.2),
    'iron': lambda: C.pbr('gt_iron', asset='Metal032', tint=(.045, .047, .05), mix=.9, rough=.55, metal=.6, normal=.6), 'rust': lambda: C.pbr('gt_rust', asset='Metal032', tint=(.13, .062, .035), mix=.85, rough=.85, metal=.3, normal=1.),
    'cop': lambda: C.pbr('gt_copper', asset='Metal032', tint=(.115, .235, .195), mix=.9, rough=.6, metal=.35, normal=.7), 'slate': lambda: C.pbr('gt_slate', asset='RoofingTiles003', tint=(.085, .09, .105), mix=.9, rough_bias=.05, normal=1.3),
    'tar': lambda: C.pbr('gt_tar', asset='Asphalt010', tint=(.07, .07, .072), mix=.85, rough=.95, normal=.9), 'tank': lambda: C.pbr('gt_tank', asset='Wood049', tint=(.11, .08, .058), mix=.88, rough=.9, normal=1.2), 'gilt': lambda: flat('gt_gilt', (.55, .36, .11), .34, metal=.95),
    'lit': lambda: glow('gt_lit', (.62, .46, .24), (1., .68, .30), 1.1), 'cool': lambda: glow('gt_lit_cool', (.34, .46, .42), (.55, .95, .80), .7), 'dim': lambda: glow('gt_dim', (.05, .055, .06), (.6, .55, .4), .03), 'dark': lambda: flat('gt_glass', (.012, .015, .02), .07, metal=.1),
    'pane': lambda: flat('clear_pane', (.30, .36, .38), .04, alpha=.22, ior=1.5), 'black': lambda: flat('gt_black', (.012, .012, .013), .7), 'cloth': lambda: C.pbr('gt_awning', asset='Fabric048', tint=(.12, .02, .022), mix=.92, rough=.9, normal=.6), 'clothg': lambda: C.pbr('gt_awning_green', asset='Fabric048', tint=(.018, .07, .05), mix=.92, rough=.9, normal=.6),
    'nred': lambda: glow('gt_neon_red', (1., .16, .10), (1., .06, .03), 4), 'ngrn': lambda: glow('gt_neon_green', (.25, 1., .55), (.05, 1., .35), 4), 'nblu': lambda: glow('gt_neon_blue', (.4, .66, 1.), (.1, .4, 1.), 4), 'namb': lambda: glow('gt_neon_amber', (1., .66, .22), (1., .45, .05), 4),
    'enr': enamel('red', (.17, .022, .018)), 'enc': enamel('cream', (.50, .46, .36)), 'eng': enamel('green', (.018, .085, .055)),
    'lamp': lambda: glow('gt_lamp', (1., .82, .52), (1., .72, .36), 3), 'paper': lambda: C.pbr('gt_paper', asset='Fabric048', tint=(.45, .42, .35), mix=.8, rough=.95),
})
C.MAX_BYTES = 9 * 1024 * 1024
KEEP = ({'origin': (0, 0, 0)}, {'_none': 0, '_keep_origin': True}); Lz = F.Lazy
UV = {'brick': 2.2, 'brickd': 2.2, 'slate': 2.4, 'tar': 4., 'cop': 1.6, 'iron': .8}
LOW = {}; _dup, _finish = C.dup, C.finish


def _d(ob, name): return LOW.pop(name) if name in LOW else _dup(ob, name)


def _f(name, objs, desc, anchors=None, *a, **k):
    if name + '_lod' in LOW: k['lod_ratio'] = 1.
    if a: k['lod_ratio'] = k.get('lod_ratio', a[0])
    _beast[0] = None; return _finish(name, objs, desc, anchors, **k)


C.dup, C.finish = _d, _f


class Mass:
    """quads gathered by material: thousands of windows end up as a few meshes"""
    def __init__(self): self.q = {}
    def face(self, m, *p): self.q.setdefault(m, []).append(p)
    def box(self, m, a, b, skip=''):
        (x0, y0, z0), (x1, y1, z1) = a, b; f = self.face
        if 's' not in skip: f(m, (x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1))
        if 'n' not in skip: f(m, (x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1))
        if 'e' not in skip: f(m, (x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1))
        if 'w' not in skip: f(m, (x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1))
        if 't' not in skip: f(m, (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1))
        if 'b' not in skip: f(m, (x0, y1, z0), (x1, y1, z0), (x1, y0, z0), (x0, y0, z0))
    def out(self, M):
        P = []
        for m, Q in self.q.items():
            V, Fc = [], []
            for p in Q: k = len(V); V += p; Fc.append(tuple(range(k, k + len(p))))
            o = C.mesh_obj('mass_' + m, V, Fc, M[m]); C.uv_box(o, UV.get(m, 1.7)); P.append(o)
        return P


class Side:
    """one face of a block: s runs along it left to right seen from outside, d is out of the wall"""
    def __init__(self, G, o, u, L): self.G, self.o, self.u, self.n, self.L = G, o, u, (u[1], -u[0]), L
    def p(self, s, z, d=0.): return (self.o[0] + self.u[0] * s + self.n[0] * d, self.o[1] + self.u[1] * s + self.n[1] * d, z)
    def quad(self, m, s0, s1, z0, z1, d=0.): self.G.face(m, self.p(s0, z0, d), self.p(s1, z0, d), self.p(s1, z1, d), self.p(s0, z1, d))
    def bar(self, m, s0, s1, z0, z1, d0, d1, f='flrtb'):
        p, F_ = self.p, self.G.face
        if 'f' in f: self.quad(m, s0, s1, z0, z1, d1)
        if 'l' in f: F_(m, p(s0, z0, d0), p(s0, z0, d1), p(s0, z1, d1), p(s0, z1, d0))
        if 'r' in f: F_(m, p(s1, z0, d1), p(s1, z0, d0), p(s1, z1, d0), p(s1, z1, d1))
        if 't' in f: F_(m, p(s0, z1, d1), p(s1, z1, d1), p(s1, z1, d0), p(s0, z1, d0))
        if 'b' in f: F_(m, p(s0, z0, d0), p(s1, z0, d0), p(s1, z0, d1), p(s0, z0, d1))
    def cap(self, m, s0, s1, z0, z1, d0, d1):
        """a pier's top: sloped back to the wall like a buttress"""
        p, F_ = self.p, self.G.face; F_(m, p(s0, z0, d1), p(s1, z0, d1), p(s1, z1, d0), p(s0, z1, d0)); F_(m, p(s0, z0, d0), p(s0, z0, d1), p(s0, z1, d0)); F_(m, p(s1, z0, d1), p(s1, z0, d0), p(s1, z1, d0))


def sides(G, hw, hd, cx=0., cy=0.):
    return [Side(G, (cx - hw, cy - hd), (1, 0), 2 * hw), Side(G, (cx + hw, cy - hd), (0, 1), 2 * hd), Side(G, (cx + hw, cy + hd), (-1, 0), 2 * hw), Side(G, (cx - hw, cy + hd), (0, -1), 2 * hd)]


def pane(q, k=.17):
    u = q.random(); return 'lit' if u < k * .72 else 'cool' if u < k else 'dim' if u < .55 else 'dark'


def window(S, s0, s1, z0, z1, q, full, head='flat', fr='iron', sill='trim', wall='lime', k=.17, deep=.34, cols=2, rows=2):
    """glass back in the wall, its reveals, the sash bars, a sill, and a pointed head if the house has them"""
    m = pane(q, k)
    if not full:                                                         # high up or far off: the same window, drawn flat
        w = s1 - s0; c = (s0 + s1) / 2; h = w * .82; S.quad(m, s0, s1, z0, z1, .012); S.quad(fr, c - .04, c + .04, z0, z1, .022); S.quad(fr, s0, s1, z0 + (z1 - z0) * .5 - .035, z0 + (z1 - z0) * .5 + .035, .022); S.quad(sill, s0 - .1, s1 + .1, z0 - .14, z0, .03)
        if head == 'gothic':
            for a, d in ((s0, 1), (s1, -1)): q_ = [S.p(a, z1 - h, .028), S.p(a + d * w * .16, z1 - h * .42, .028), S.p(c, z1, .028), S.p(a, z1, .028)]; S.G.face(wall, *(q_ if d > 0 else q_[::-1]))
        return
    S.quad(m, s0, s1, z0, z1, -deep); p, f = S.p, S.G.face
    f(wall, p(s0, z0, 0), p(s0, z0, -deep), p(s0, z1, -deep), p(s0, z1, 0)); f(wall, p(s1, z0, -deep), p(s1, z0, 0), p(s1, z1, 0), p(s1, z1, -deep)); f(wall, p(s0, z1, -deep), p(s1, z1, -deep), p(s1, z1, 0), p(s0, z1, 0))
    t = .05
    for i in range(1, cols): c = s0 + (s1 - s0) * i / cols; S.bar(fr, c - t / 2, c + t / 2, z0, z1, -deep, -deep + .07, 'flr')
    for j in range(1, rows): c = z0 + (z1 - z0) * j / rows; S.bar(fr, s0, s1, c - t / 2, c + t / 2, -deep, -deep + .085, 'ftb')
    for a, b in ((s0, s0 + t), (s1 - t, s1)): S.bar(fr, a, b, z0, z1, -deep, -deep + .08, 'flr')
    S.bar(sill, s0 - .1, s1 + .1, z0 - .14, z0, -deep, .13)
    if head == 'gothic':
        w = s1 - s0; c = (s0 + s1) / 2; h = w * .82; A = [(w / 2 * (1 - math.sin(a) ** 1.25), h * math.sin(a)) for a in [math.pi / 2 * i / 5 for i in range(6)]]      # half width left at each height
        zb = z1 - h; L_ = [(c - x, zb + y) for x, y in A]; R_ = [(c + x, zb + y) for x, y in A]
        f(wall, *[p(a, b, .0) for a, b in L_][::-1][:1], p(s0, z1, 0), p(s0, zb, 0), *[p(a, b, 0) for a, b in L_[1:-1]]); f(wall, p(s1, zb, 0), p(s1, z1, 0), *[p(a, b, 0) for a, b in R_[1:]][::-1])
        for X in (L_, R_[::-1]):
            for a, b in zip(X, X[1:]): f(sill, p(a[0], a[1], .06), p(b[0], b[1], .06), p(b[0], b[1], -deep), p(a[0], a[1], -deep))


def facade(S, z0, z1, q, full, st, first=False):
    """a stretch of wall between two levels: piers, storeys of windows, panels between them"""
    n = max(1, round((S.L - 1.2) / st['bay'])); m0 = (S.L - n * st['bay']) / 2; pw = st['pw']; fl = max(1, round((z1 - z0) / st['fh'])); h = (z1 - z0) / fl; w, wh, deep = st['wall'], st['wh'], st['deep']; pr = st['pr']
    for i in range(n):                                                   # the wall: everything that isn't glass
        a = m0 + i * st['bay'] + pw / 2; b = a + st['bay'] - pw; kk = st.get('pair')
        for j in range(fl):
            zb = z0 + j * h; s, e = zb + st['sill'], zb + st['sill'] + wh; near = full and zb < st.get('near', 1e9)
            if not near: S.quad(w, a, b, zb, zb + h, 0)
            else:
                S.quad(st['spand'], a, b, zb, s, 0); S.quad(w, a, b, e, zb + h, 0)
                if st.get('rib') and j:
                    for r in range(3): c = a + (b - a) * (r + .5) / 3; S.bar(st['spand'], c - .1, c + .1, zb - (h - st['sill'] - wh) + .1, s - .22, 0, .09)
            if kk:                                                       # two narrow lights to a bay
                g = .26; mid = (a + b) / 2
                if near: S.bar(w, mid - g / 2, mid + g / 2, s, e, -deep, 0, 'f'); S.quad(w, a, a + .12, s, e); S.quad(w, b - .12, b, s, e)
                for u, v in ((a + .12, mid - g / 2), (mid + g / 2, b - .12)): window(S, u, v, s, e, q, near, st['head'], wall=w, deep=deep, cols=1, rows=3, k=st['k'])
            else:
                if near and st.get('jamb'): S.quad(w, a, a + st['jamb'], s, e); S.quad(w, b - st['jamb'], b, s, e)
                J = st.get('jamb', 0); window(S, a + J, b - J, s, e, q, near, st['head'], wall=w, deep=deep, k=st['k'], cols=st.get('cols', 2), rows=st.get('rows', 2))
    ends = [(0, m0 + pw / 2)] + [(m0 + i * st['bay'] - pw / 2, m0 + i * st['bay'] + pw / 2) for i in range(1, n)] + [(S.L - m0 - pw / 2, S.L)]
    for i, (a, b) in enumerate(ends):
        S.bar(st['pier'], a, b, z0, z1 + st['over'], 0, pr, 'flr'); S.cap(st['trim'], a, b, z1 + st['over'], z1 + st['over'] + pr * 2.4, 0, pr)
        S.bar(st['pier'], a, b, z1, z1 + st['over'], -.3, 0, 'b' if False else 'lr')
        if full and st.get('flute') and 0 < i < len(ends) - 1: c = (a + b) / 2; S.bar(st['trim'], c - .07, c + .07, z0, z1 + st['over'] - .2, pr, pr + .07)


BASE = dict(bay=3.0, pw=.8, fh=3.6, wh=2.2, sill=.8, deep=.32, pr=.34, over=1.0, k=.17, head='flat', wall='lime', pier='lime', spand='lime', trim='trim')


def block(G, hw, hd, z0, z1, q, full, st, cx=0., cy=0., cornice=True, roof='tar'):
    for S in sides(G, hw, hd, cx, cy):
        facade(S, z0, z1, q, full, st)
        if cornice:                                                      # parapet and the courses under it
            S.bar(st['wall'], 0, S.L, z1, z1 + .9, -.32, 0, 'f'); G.face(st['wall'], S.p(S.L, z1, -.32), S.p(0, z1, -.32), S.p(0, z1 + .9, -.32), S.p(S.L, z1 + .9, -.32)); S.bar(st['trim'], -.06, S.L + .06, z1 + .9, z1 + 1.08, -.4, .10)
            if full:
                S.bar(st['trim'], 0, S.L, z1 - .18, z1 + .02, 0, .12); n = int(S.L / .75)
                if z1 < 40:
                    for i in range(n): c = (i + .5) * S.L / n; S.bar(st['trim'], c - .1, c + .1, z1 + .55, z1 + .9, 0, .2, 'flrb')
    G.face(roof, (cx - hw, cy - hd, z1 + .02), (cx + hw, cy - hd, z1 + .02), (cx + hw, cy + hd, z1 + .02), (cx - hw, cy + hd, z1 + .02))


def spike(G, m, x, y, z, w, h):
    """a pinnacle: a square post, a gabled cap, a needle"""
    b = h * .4; G.box(m, (x - w, y - w, z), (x + w, y + w, z + b), 'tb'); G.box(m, (x - w * 1.25, y - w * 1.25, z + b), (x + w * 1.25, y + w * 1.25, z + b + w * .4)); c = [(x - w, y - w), (x + w, y - w), (x + w, y + w), (x - w, y + w)]; zz = z + b + w * .4
    for i in range(4): G.face(m, (*c[i], zz), (*c[(i + 1) % 4], zz), (x, y, z + h))


def hip(G, m, hw, hd, z, h, top=0., cx=0., cy=0., over=.3):
    """a steep roof, flat on top if `top` > 0"""
    a = [(cx - hw - over, cy - hd - over), (cx + hw + over, cy - hd - over), (cx + hw + over, cy + hd + over), (cx - hw - over, cy + hd + over)]; tw, td = hw * top, hd * top; b = [(cx - tw, cy - td), (cx + tw, cy - td), (cx + tw, cy + td), (cx - tw, cy + td)]
    for i in range(4): j = (i + 1) % 4; G.face(m, (*a[i], z), (*a[j], z), (*b[j], z + h), (*b[i], z + h))
    if top: G.face('tar', *[(*p, z + h) for p in b])


_beast = [None]


def beast(M, m='soot', s=1.):
    """what crouches on the corners: wings folded back, elbows on the ledge, looking down into the street"""
    if not _beast[0]:
        mb = bpy.data.metaballs.new('gb'); mb.resolution = .055; mb.threshold = .55; o = C.link(bpy.data.objects.new('gb', mb))
        def e(x, y, z, r, sx=1., sy=1., sz=1.):
            for k in ((1, -1) if x else (1,)): b = mb.elements.new(); b.type = 'ELLIPSOID'; b.co = (x * k, y, z); b.radius = r * 1.5; b.size_x, b.size_y, b.size_z = sx, sy, sz
        e(0, .30, .42, .36, .9, 1.1, .9); e(0, .02, .66, .34, 1., .9, .95); e(0, -.22, .86, .26, 1.05, .9, .8); e(.24, .36, .30, .27, .75, 1.05, 1.); e(.30, .10, .13, .17, .8, 1.5, .7); e(.27, -.10, .06, .13, 1., 1.5, .6)
        e(.26, -.20, .76, .19); e(.31, -.36, .52, .14, .85, .9, 1.4); e(.28, -.48, .24, .12, .85, .9, 1.5); e(.27, -.56, .05, .12, 1.1, 1.4, .55)
        e(0, -.46, .98, .20, .95, 1.1, .9); e(0, -.64, .92, .15, .95, 1.3, .75); e(0, -.74, .84, .10, 1.2, 1., .55); e(.09, -.60, 1.05, .07, 1.2, 1., .6)
        bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o, do_unlink=True); _beast[0] = me
    o = C.link(bpy.data.objects.new('gb', _beast[0].copy())); o.data.materials.clear(); o.data.materials.append(M[m]); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = .34; o = C.apply_mods(o)
    for p in o.data.polygons: p.use_smooth = True
    C.uv_box(o, .8); P = [o]
    for k in (-1, 1):
        P.append(C.tube('hn', [(k * .10, -.42, 1.10), (k * .19, -.34, 1.26), (k * .20, -.22, 1.36)], radius=.045, mat=M[m], res=5, bevel_res=2, taper=None))
        ribs = [[(k * .16, .02, .92), (k * .40, .34, 1.62), (k * .30, .62, 1.10), (k * .22, .78, .42)], [(k * .16, .10, .86), (k * .52, .30, 1.36), (k * .50, .60, .90), (k * .40, .80, .30)], [(k * .16, .16, .78), (k * .56, .22, 1.02), (k * .62, .46, .66), (k * .56, .66, .18)]]
        P.append(C.loft('wg', ribs if k > 0 else ribs[::-1], M[m], closed=False)); C.solidify(P[-1], .035)
        for r in ribs: P.append(C.poly_tube('rb', r, .028, M[m], closed=False, sides=6))
        for e_ in (-.06, 0, .06): P.append(at(turned(M, m, [(.028, 0), (.02, .05), (0, .11)], (0, 0, 0), None, 6), (k * .27 + e_, -.70, .05), RX(100)))
    return [at(q, (0, 0, 0), Matrix.Scale(s, 4)) for q in P]


def tank(M, x, y, z, r=1.5, h=2.6):
    P = [turned(M, 'tank', [(0, 0), (r, 0), (r * .96, h)], (x, y, z + 2.2), None, 26), turned(M, 'cop', [(r * 1.08, 0), (r * 1.02, .06), (.08, 1.15), (0, 1.3)], (x, y, z + 2.2 + h), None, 26)]
    P += [turned(M, 'iron', [(r * 1.012, 0), (r * 1.03, .03), (r * 1.012, .06)], (x, y, z + 2.3 + h * k / 6), None, 26) for k in range(7)]
    for a in range(4):
        c, s = math.cos(a * TAU / 4 + .785), math.sin(a * TAU / 4 + .785); b = a * TAU / 4 + .785 + TAU / 4; P += [pipe(M, 'iron', [(x + r * 1.1 * c, y + r * 1.1 * s, z), (x + r * .8 * c, y + r * .8 * s, z + 2.25)], .07), pipe(M, 'iron', [(x + r * 1.1 * c, y + r * 1.1 * s, z + .1), (x + r * .82 * math.cos(b), y + r * .82 * math.sin(b), z + 2.1)], .03), pipe(M, 'iron', [(x + r * 1.1 * math.cos(b), y + r * 1.1 * math.sin(b), z + .1), (x + r * .82 * c, y + r * .82 * s, z + 2.1)], .03)]
    return P + [box(M, 'tank', (2 * r, .16, .14), (x, y + d, z + 2.14), .01, 1) for d in (-.8, 0, .8)] + [pipe(M, 'iron', [(x, y, z), (x, y, z + 2.3)], .09)]


def escape(G, S, s0, s1, zs, m='iron'):
    """a fire escape: a grating at each floor, rails, a stair down to the next, a drop ladder over the pavement"""
    D = 1.15; b = lambda a, c, z0, z1, d0, d1: S.bar(m, a, c, z0, z1, d0, d1)
    for i, z in enumerate(zs):
        for k in range(9): d = .04 + (D - .08) * k / 8; b(s0, s1, z - .02, z + .02, d - .02, d + .02) if k in (0, 8) else S.quad(m, s0, s1, z, z + .001, d) or S.G.face(m, S.p(s0, z, d - .035), S.p(s1, z, d - .035), S.p(s1, z, d + .035), S.p(s0, z, d + .035)) or S.G.face(m, S.p(s0, z - .01, d + .035), S.p(s1, z - .01, d + .035), S.p(s1, z - .01, d - .035), S.p(s0, z - .01, d - .035))
        for zz in (z + .5, z + 1.0): b(s0, s1, zz - .018, zz + .018, D - .03, D); [b(e - .015, e + .015, zz - .018, zz + .018, 0, D) for e in (s0, s1)]
        n = 9
        for k in range(n + 1): c = s0 + (s1 - s0) * k / n; b(c - .012, c + .012, z, z + 1.0, D - .025, D, ) if k % 3 else b(c - .02, c + .02, z, z + 1.02, D - .035, D)
        for e in (s0 + .1, s1 - .1): S.G.face(m, S.p(e, z - .75, 0), S.p(e, z - .02, D * .9), S.p(e, z - .08, D * .9), S.p(e, z - .85, 0)); S.G.face(m, S.p(e, z - .85, 0), S.p(e, z - .08, D * .9), S.p(e, z - .02, D * .9), S.p(e, z - .75, 0))
        if i:                                                            # the stair to the one below
            z2 = zs[i - 1]; a, c = (s0 + .5, s1 - .5) if i % 2 else (s1 - .5, s0 + .5); N = 11
            for k in range(N): t = k / (N - 1); u = a + (c - a) * t; zz = z2 + (z - z2) * t; S.G.face(m, S.p(u - .11, zz, .30), S.p(u + .11, zz, .30), S.p(u + .11, zz, .85), S.p(u - .11, zz, .85)) if False else b(min(u - .11, u + .11), max(u - .11, u + .11), zz - .012, zz + .012, .3, .85)
            for d in (.3, .85): S.G.face(m, S.p(a, z2 - .08, d), S.p(c, z - .08, d), S.p(c, z + .06, d), S.p(a, z2 + .06, d)); S.G.face(m, S.p(a, z2 + .06, d), S.p(c, z + .06, d), S.p(c, z - .08, d), S.p(a, z2 - .08, d)); S.G.face(m, S.p(a, z2 + .86, d), S.p(c, z + .86, d), S.p(c, z + .89, d), S.p(a, z2 + .89, d)); S.G.face(m, S.p(a, z2 + .89, d), S.p(c, z + .89, d), S.p(c, z + .86, d), S.p(a, z2 + .86, d))
    a, z = s0 + .25, zs[0]
    for e in (a, a + .42): b(e - .02, e + .02, z - 2.4, z + .9, D - .1, D - .06)
    for k in range(9): b(a, a + .42, z - 2.3 + k * .28, z - 2.27 + k * .28, D - .1, D - .07)


def shopfront(M, G, S, a, b, z1, q, kind, name=None, neon='nred', awn=None):
    """one shop between two piers: stall riser, big glass, a door set back, a fascia with its name"""
    P = []; w = b - a; door = kind != 'glass'; dw = 1.25; da = a + w - dw - .15 if q.random() < .5 else a + .15; fr = 'iron'; zf = z1 - .95; back = -1.7
    for m, u, v in ((fr, a, b),): S.bar(m, u, v, zf, zf + .08, -.2, .06)
    S.quad('gran', a, b, zf + .08, z1, .0); room = 'lit' if q.random() < .62 else 'dim'
    S.quad(room, a, b, .1, zf, back) if q.random() < 2 else 0
    G.face('black', S.p(a, .12, -.1), S.p(b, .12, -.1), S.p(b, .12, back), S.p(a, .12, back)); G.face('soot', S.p(a, .1, 0), S.p(a, .1, back), S.p(a, zf, back), S.p(a, zf, 0)); G.face('soot', S.p(b, .1, back), S.p(b, .1, 0), S.p(b, zf, 0), S.p(b, zf, back)); G.face('soot', S.p(a, zf, back), S.p(b, zf, back), S.p(b, zf, 0), S.p(a, zf, 0))
    g0, g1 = (da + dw + .1, b) if da < a + .3 else (a, da - .1)
    S.bar('gran', g0, g1, 0, .55, -.3, 0); S.bar(fr, g0, g1, .55, .62, -.2, .05)
    n = max(1, round((g1 - g0) / 1.3)); t = .055
    for i in range(n + 1): c = g0 + (g1 - g0) * i / n; S.bar(fr, c - t / 2, c + t / 2, .6, zf, -.16, -.06)
    S.bar(fr, g0, g1, zf - .85, zf - .79, -.16, -.06); S.quad('pane', g0, g1, .6, zf, -.11)
    for i in range(int((g1 - g0) / .5)):                                 # what is in the window: stacked, hung, stood
        c = g0 + .3 + i * .5 + q.random() * .1; h = .25 + q.random() * .8; m = q.choice(['tank', 'cloth', 'paper', 'brick', 'gilt', 'clothg']); S.bar(m, c - .13, c + .13, .7, .7 + h, -.75, -.5)
    S.bar('tank', g0, g1, .55, .68, -.95, -.35)
    # the door and its frame
    for u in (da, da + dw): S.bar(fr, u - .05, u + .05, .1, zf, -.45, -.33)
    S.bar(fr, da, da + dw, 2.35, 2.43, -.45, -.33); S.quad('pane', da, da + dw, 2.43, zf, -.4); S.bar(q.choice(['cloth', 'clothg', 'tank']), da + .05, da + dw - .05, .14, .9, -.43, -.37); [S.bar('tank', u, v, .9, 2.33, -.43, -.37) for u, v in ((da + .05, da + .17), (da + dw - .17, da + dw - .05))]; S.bar('tank', da + .05, da + dw - .05, 2.2, 2.33, -.43, -.37); S.quad('pane', da + .17, da + dw - .17, .9, 2.2, -.4); S.bar('gilt', da + .2, da + .24, 1.0, 1.35, -.36, -.31); S.bar('soot', da - .1, da + dw + .1, .0, .13, -.5, .32)
    ang = math.degrees(math.atan2(S.u[1], S.u[0]))
    if name:
        o = F.letters(name, .46, M[neon], (0, 0, 0), font=DECO, depth=.03, bevel=.012, spacing=1.12); lw = max(v.co.x for v in o.data.vertices) - min(v.co.x for v in o.data.vertices) if o.type == 'MESH' else 2.
        x, y, z = S.p((a + b) / 2, zf + .34, .07); P.append(at(o, (x, y, z), RZ(ang)))
    if awn:
        N = 9; rows = [[S.p(a + .05 + (w - .1) * i / N, zf + .02 - 1.05 * (t_ ** 1.15), .05 + 1.25 * t_) for i in range(N + 1)] for t_ in (0, .5, 1)]; rows.append([S.p(a + .05 + (w - .1) * i / N, zf - 1.03 - .2 - .05 * (i % 2), 1.31) for i in range(N + 1)]); P.append(C.loft('aw', rows, M[awn], closed=False, smooth=False)); C.solidify(P[-1], .012)
        for e in (a + .1, b - .1): P.append(pipe(M, 'iron', [S.p(e, zf - 1.0, .02), S.p(e, zf - 1.03, 1.28)], .014))
    return P


def doorway(M, G, S, c, w, h, m='trim', lamp=True, steps=3):
    """the way up: a pointed stone porch, double doors under a fanlight, two lanterns"""
    P = []; N = 9
    A = lambda r: [(-r, 0)] + [(-r + (2 * r) * (1 - math.cos(a)) * .5 if False else -r * math.cos(a) ** .82, h - r * 1.25 + r * 1.45 * math.sin(a)) for a in [math.pi / 2 * i / N for i in range(N + 1)]]
    for k, (r, d) in enumerate(((w / 2 + .62, .30), (w / 2 + .40, .20), (w / 2 + .20, .08))):
        out = [(x, z) for x, z in A(r)]; full = out + [(-x, z) for x, z in out[::-1][1:]]; r2 = r - .22; inn = [(x, z) for x, z in A(r2)]; full2 = inn + [(-x, z) for x, z in inn[::-1][1:]]
        rings = [[S.p(c + x, z, q_) for x, z in L] for L, q_ in ((full, 0), (full, d), (full2, d), (full2, -.5))]; P.append(C.loft('dw', rings, M[m], closed=False, smooth=False))
    r = w / 2; G.face('black', *[S.p(c + x, z, -.62) for x, z in [(-r, 0), (r, 0), (r, h), (-r, h)]])
    for s in (-1, 1):
        a, b = sorted((c + s * .03, c + s * (r - .02))); S.bar('tank', a, b, .1, 2.6, -.58, -.5); [S.bar('tank', a + .1, b - .1, u, v, -.5, -.47) for u, v in ((.3, 1.1), (1.25, 2.4))]; S.bar('gilt', c + s * .09 - .015, c + s * .09 + .015, 1.05, 1.5, -.5, -.42)
    S.bar(m, c - r, c + r, 2.6, 2.78, -.6, -.42); S.quad('lit', c - r, c + r, 2.78, h + .1, -.55); [S.bar('iron', c + x - .02, c + x + .02, 2.78, h, -.55, -.5) for x in (-r * .5, 0, r * .5)]
    for k in range(steps): S.bar('gran', c - r - .6 + .12 * k, c + r + .6 - .12 * k, .15 * k * .6, .15 * (k + 1) * .6, 0, .9 - .28 * k)
    if lamp:
        for s in (-1, 1): x, y, z = S.p(c + s * (r + .95), 2.5, .32); P += lantern(M, (x, y, z)); P.append(pipe(M, 'iron', [S.p(c + s * (r + .95), 2.95, 0), S.p(c + s * (r + .95), 3.0, .32)], .022))
    return P


def lantern(M, loc, s=1.):
    x, y, z = loc; return [at(o, (x, y, z)) for o in [turned(M, 'lamp', [(0, 0), (.075 * s, .02), (.095 * s, .3 * s), (0, .3 * s)], (0, 0, .03), None, 8), turned(M, 'iron', [(0, -.08 * s), (.05 * s, -.03), (.09 * s, .02), (.09 * s, .05)], (0, 0, 0), None, 8), turned(M, 'iron', [(.14 * s, .32 * s), (.10 * s, .40 * s), (.03 * s, .46 * s), (0, .56 * s)], (0, 0, 0), None, 8)] + [pipe(M, 'iron', [(.085 * s * math.cos(a), .085 * s * math.sin(a), .04), (.105 * s * math.cos(a), .105 * s * math.sin(a), .33 * s)], .009) for a in [TAU * k / 4 + .4 for k in range(4)]]]


def blade(M, S, s, z0, text, m='nred', size=.72, out=.25, back='gran'):
    """a tall sign standing out from the wall, letters one under another on both faces"""
    P = []; n = len(text); h = size * 1.12; W = size * 1.15; H_ = n * h + .5; ang = math.degrees(math.atan2(S.u[1], S.u[0])); T = Matrix.Translation(S.p(s, z0, out)) @ RZ(ang)
    P.append(box(M, back, (.24, W, H_), (0, -W / 2, H_ / 2), .04, 2)); P += [box(M, 'iron', (.05, out + .1, .05), (0, .05, z), .01, 1) for z in (.4, H_ - .4)]
    for k, ch in enumerate(text):
        if ch == ' ': continue
        for f in (-1, 1): o = F.letters(ch, size * .92, M[m], (0, 0, 0), font=DECO, depth=.02, bevel=.016); P.append(at(o, (f * .135, -W / 2, H_ - .25 - h * (k + .5)), RZ(90 * f)))
    P += [C.poly_tube('ng', [(f * .13, -.07, .08), (f * .13, -W + .07, .08), (f * .13, -W + .07, H_ - .08), (f * .13, -.07, H_ - .08)], .016, M[m], closed=True, sides=6) for f in (-1, 1)]
    return [at(o, (0, 0, 0), T) for o in P]


def done(P, G, M, desc, low=None, name=None, **cam):
    P = [p for p in P if p] + G.out(M)
    if low: q = low.out(M); q = [C.apply_mods(o) for o in q]; o = C.join(q, name + '_lod'); LOW[name + '_lod'] = o; o.hide_render = True
    return K.F.bake(P) if hasattr(K.F, 'bake') else P, desc, *[dict(k) for k in KEEP], cam or {'dir': (.75, -1., .12), 'zoom': .95}


def ground(M, G, hw, hd, h, st, q, plan, low=None):
    """the pavement storey. plan: for each side a list, one entry a bay: a name (shop), 'door', 'wall', 'awn:NAME', None = plain window"""
    P = []
    for S, pl in zip(sides(G, hw, hd), plan):
        n = max(1, round((S.L - 1.2) / st['bay'])); m0 = (S.L - n * st['bay']) / 2; w = st['bay']; i = 0; pw = st['pw'] + .1; pr = st['pr'] + .06
        cuts = []
        while i < n:
            e = pl[i % len(pl)] if pl else 'wall'; k = 1
            if isinstance(e, tuple): e, k = e
            k = min(k, n - i); a, b = m0 + i * w + pw / 2, m0 + (i + k) * w - pw / 2; cuts.append(m0 + i * w)
            if e == 'wall': S.quad(st['wall'], a, b, 0, h)
            elif e == 'door':
                c = (a + b) / 2; S.quad(st['wall'], a, c - 1.05, 0, h); S.quad(st['wall'], c + 1.05, b, 0, h); S.quad(st['wall'], c - 1.05, c + 1.05, 3.3, h); P += doorway(M, G, S, c, 1.9, 3.35)
            elif e is None or e == 'win':
                S.quad(st['wall'], a, b, 0, 1.0); S.quad(st['wall'], a, b, 3.7, h); S.quad(st['wall'], a, a + .3, 1., 3.7); S.quad(st['wall'], b - .3, b, 1., 3.7); window(S, a + .3, b - .3, 1.0, 3.7, q, True, 'gothic', wall=st['wall'], k=.4, cols=2, rows=3)
                for x in range(5): c = a + .3 + (b - a - .6) * (x + .5) / 5; S.bar('iron', c - .015, c + .015, 1.0, 3.3, -.1, -.07)
            elif e == 'load':                                             # a roll-down door on the alley
                S.quad(st['wall'], a, b, 3.1, h); [S.bar('iron', a, b, .05 + z * .16, .05 + z * .16 + .14, -.25, -.2 + (.02 if z % 2 else 0)) for z in range(19)]; S.bar('trim', a, b, 3.0, 3.16, -.25, .1)
            else:
                aw = None
                if e.startswith('awn:'): e = e[4:]; aw = q.choice(['cloth', 'clothg'])
                P += shopfront(M, G, S, a, b, h, q, 'shop', e or None, q.choice(['nred', 'namb', 'ngrn', 'nblu']), aw)
            i += k
        for a, b in [(0, m0 + pw / 2)] + [(c - pw / 2, c + pw / 2) for c in cuts[1:]] + [(S.L - m0 - pw / 2, S.L)]: S.bar('gran', a, b, 0, .7, 0, pr + .08); S.bar(st['pier'], a, b, .7, h, 0, pr, 'flr')
        S.bar(st['trim'], -.1, S.L + .1, h - .02, h + .34, -.05, pr + .16); S.bar(st['trim'], -.05, S.L + .05, h + .34, h + .5, -.05, pr + .06)
        if low: s2 = Side(low, S.o, S.u, S.L); s2.quad(st['wall'], 0, S.L, 0, h); s2.bar(st['trim'], 0, S.L, h, h + .4, 0, .4); [s2.quad(q.choice(['lit', 'dim', 'dark']), m0 + j * w + pw, m0 + (j + 1) * w - pw, .6, h - 1.1, .02) for j in range(n)]
    return P


def tower(name, desc, st, tiers, plan, seed=1, gh=5.4, extra=None, lowx=None, **cam):
    """tiers: (half width, half depth, top). extra(M, G, q, z) adds the crown; the same on the plain copy through lowx"""
    M, G, L = Lz(), Mass(), Mass(); s = {**BASE, **st}; q = random.Random(seed); ql = random.Random(seed); P = ground(M, G, tiers[0][0], tiers[0][1], gh, s, q, plan, L); q = random.Random(seed * 7); ql = random.Random(seed * 7); z = gh + .5
    for i, (hw, hd, t) in enumerate(tiers): stt = {**s, 'near': 30.}; block(G, hw, hd, z, t, q, True, stt); block(L, hw, hd, z, t, ql, False, {**s, 'flute': 0, 'rib': 0}); z = t
    if extra: P += extra(M, G, q, z, True) or []; extra(M, L, random.Random(1), z, False)
    return done(P, G, M, desc, L, name, **cam)


def corners(M, hw, hd, z, m='soot', s=1.6, out=.5):
    P = []
    for sx, sy, a in ((-1, -1, -45), (1, -1, 45), (1, 1, 135), (-1, 1, -135)): P += [at(o, (sx * (hw - .3), sy * (hd - .3), z), RZ(a)) for o in beast(M, m, s)]
    return P


def gt_a():
    """dark limestone apartment tower, pointed windows, a steep slate crown"""
    st = dict(wall='lime', pier='lime', spand='soot', head='gothic', bay=2.85, rib=1, flute=1, wh=2.35, sill=.7, pr=.42); T = [(11.6, 11.6, 31), (9.4, 9.4, 45), (7.0, 7.0, 55)]
    def ex(M, G, q, z, full):
        for hw, t in ((11.6, 31), (9.4, 45), (7., 55)): [spike(G, 'trim', sx * (hw - .5), sy * (hw - .5), t, .42, 4.6) for sx in (-1, 1) for sy in (-1, 1)]
        hip(G, 'slate', 6.3, 6.3, z + .9, 12, .12, over=0); spike(G, 'cop', 0, 0, z + 12.4, .5, 7)
        if full: return corners(M, 11.6, 11.6, 32.0, s=1.7)
    return tower('gt_a', 'Gotham: an apartment tower', st, T, [[('awn:ROSSI & SON', 2), 'win', 'door', 'win', ('LOANS', 2)], ['win'], ['wall', 'load', 'wall', 'win'], ['win', 'win', 'wall']], 3, extra=ex)


def gt_b():
    """brown brick tenement: eight storeys, fire escapes down the front, tanks on the roof"""
    st = dict(wall='brick', pier='brick', spand='brick', bay=2.85, pw=1.0, wh=1.95, sill=.85, fh=3.35, pr=.14, over=.0, jamb=.12, cols=2, k=.3)
    def ex(M, G, q, z, full):
        if not full: G.box('tank', (4, 1, z + 2.2), (7, 4, z + 5)); return
        S = sides(G, 11.6, 11.6); fs = [5.9 + .75 + 3.35 * k for k in range(7)]; escape(G, S[0], 4.4, 9.4, fs); escape(G, S[2], 13.6, 18.8, fs)
        G.box('brickd', (-8, 2, z), (-4.6, 6, z + 3.2)); return tank(M, 5.4, 2.4, z + .05, 1.6, 2.8) + tank(M, 1.2, 5.4, z + .05, 1.3, 2.2) + [pipe(M, 'iron', [(-9.6 + k * 2.1, -7, z), (-9.6 + k * 2.1, -7, z + 1.4)], .11) for k in range(3)]
    return tower('gt_b', 'Gotham: a brick tenement', st, [(11.6, 11.6, 32.7)], [[('LAUNDRY', 2), 'door', 'win', ('awn:MARTELLI', 2), 'win'], ['win', 'wall'], ['load', 'wall', 'win', 'wall'], ['win', 'wall', 'win']], 5, extra=ex)


def gt_c():
    """black granite and bronze: straight piers from pavement to crown, stepped like an organ"""
    st = dict(wall='gran', pier='gran', spand='cop', bay=2.55, pw=.72, pr=.5, over=1.6, wh=2.5, sill=.55, flute=1, rib=1, trim='soot', cols=2, rows=3); T = [(11.6, 11.6, 42), (9.0, 11.0, 58), (6.4, 6.4, 74), (3.9, 3.9, 84)]
    def ex(M, G, q, z, full):
        for hw, t in ((9., 58), (6.4, 74), (3.9, 84)): [spike(G, 'cop', sx * (hw - .4), sy * (hw - .4), t, .36, 5.5) for sx in (-1, 1) for sy in (-1, 1)]
        hip(G, 'cop', 3., 3., z + .5, 9, .06, over=0); spike(G, 'iron', 0, 0, z + 9, .2, 12)
        if full: return corners(M, 11.6, 11.6, 43.1, 'gran', 1.9)
    return tower('gt_c', 'Gotham: a black tower', st, T, [['win', 'win', 'win', ('door', 2), 'win', 'win', 'win'], ['win'], ['wall', ('load', 2), 'wall'], ['win']], 7, gh=6.4, extra=ex)


def gt_d():
    """a hotel gone to seed: sand stone over shops, paired windows, a sign down the corner"""
    st = dict(wall='sand', pier='sand', spand='sand', bay=3.7, pair=1, pw=1.1, wh=2.15, pr=.22, over=.5, k=.34, fh=3.4)
    def ex(M, G, q, z, full):
        [G.box('sand', (sx * 7 - 2.6, -11.6, z), (sx * 7 + 2.6, -8, z + 3.6)) for sx in (-1, 1)]; hip(G, 'cop', 2.8, 2., z + 3.6, 3.6, .1, -7, -9.8); hip(G, 'cop', 2.8, 2., z + 3.6, 3.6, .1, 7, -9.8)
        if not full: return
        S = sides(G, 11.6, 11.6); P = blade(M, S[0], 1.0, 9.5, 'HOTEL LORNE', 'nred', 1.05, .4); fs = [6.65 + 3.4 * k for k in range(9)]; escape(G, S[1], 14., 19.4, fs); return P + tank(M, 0, 4, z + .05, 1.7, 3.) + corners(M, 11.6, 11.6, z + 1.05, s=1.4)[:9]
    return tower('gt_d', 'Gotham: a hotel', st, [(11.6, 11.6, 39.4)], [['win', ('awn:DINER', 2), 'door', 'win', 'win'], ['CIGARS', 'win', 'win'], ['load', 'wall', 'win'], ['win', 'wall']], 9, extra=ex)


def gt_e():
    """a counting house: rusticated base, giant arches, a mansard with dormers"""
    st = dict(wall='soot', pier='soot', spand='soot', head='gothic', bay=3.75, pw=1.25, wh=2.6, sill=.6, fh=4.1, pr=.5, over=.9, jamb=.1, cols=3, rows=3, flute=1)
    def ex(M, G, q, z, full):
        hip(G, 'slate', 11.0, 11.0, z + 1., 7, .62, over=0)
        for S in sides(G, 10.6, 10.6):
            for k in range(4):
                c = S.L * (k + .5) / 4; S.bar('soot', c - 1., c + 1., z + 1., z + 4.6, -3., .1, 'flr'); S.quad(pane(q, .4), c - .6, c + .6, z + 1.7, z + 3.9, .13); G.face('cop', S.p(c - 1.25, z + 4.5, .3), S.p(c, z + 6.2, .3), S.p(c, z + 6.2, -3.4), S.p(c - 1.25, z + 4.5, -3.)); G.face('cop', S.p(c, z + 6.2, .3), S.p(c + 1.25, z + 4.5, .3), S.p(c + 1.25, z + 4.5, -3.), S.p(c, z + 6.2, -3.4)); G.face('soot', S.p(c - 1.25, z + 4.5, .1), S.p(c + 1.25, z + 4.5, .1), S.p(c, z + 6.2, .1))
        if full: return corners(M, 11.6, 11.6, z + 1.05, s=2.) + [at(o, (0, -11.75, 5.9)) for o in [F.letters('MERCANTILE TRUST', .8, M['gilt'], (0, 0, 0), font=DECO, depth=.05, bevel=.01, spacing=1.2)]]
    return tower('gt_e', 'Gotham: a counting house', st, [(11.6, 11.6, 27.9)], [['win', 'win', ('door', 2), 'win', 'win'], ['win'], ['wall', 'load', 'win'], ['win']], 11, gh=6.6, extra=ex)


def gt_f():
    """thin dark brick loft with a stepped gable and a painted-out sign on its flank"""
    st = dict(wall='brickd', pier='brickd', spand='brickd', bay=3.7, pw=.95, wh=2.55, sill=.7, fh=4.0, pr=.26, over=.6, cols=4, rows=3, k=.24)
    def ex(M, G, q, z, full):
        for k in range(5): G.box('brickd', (-9.5 + k * 1.9, -11.6, z + k * 1.05), (9.5 - k * 1.9, -11.0, z + (k + 1) * 1.05)); G.box('trim', (-9.7 + k * 1.9, -11.75, z + (k + 1) * 1.05), (9.7 - k * 1.9, -10.9, z + (k + 1) * 1.05 + .14))
        spike(G, 'trim', 0, -11.3, z + 5.4, .3, 3.4)
        if not full: return
        S = sides(G, 11.6, 11.6); fs = [6.6 + 4. * k for k in range(6)]; escape(G, S[1], 3.2, 8.6, fs); return tank(M, -4, 4, z + .05, 1.9, 3.2) + blade(M, S[0], 22.2, 8., 'PAWN', 'namb', 1., .3)
    return tower('gt_f', 'Gotham: a brick loft', st, [(11.6, 11.6, 29.9)], [[('PAWNBROKER', 2), 'win', ('awn:GIN & RYE', 2), 'door'], ['wall', 'win'], ['load', 'load', 'wall'], ['wall']], 13, extra=ex)


def gt_g():
    """a newspaper tower: buttressed shaft, open lantern on top like a cathedral's"""
    st = dict(wall='lime', pier='trim', spand='soot', head='gothic', bay=2.55, pw=.75, pr=.6, over=1.4, wh=2.5, sill=.6, rib=1, rows=3); T = [(11.6, 11.6, 26), (8.6, 8.6, 60)]
    def ex(M, G, q, z, full):
        R = 6.; n = 8
        for k in range(n):
            a = TAU * (k + .5) / n; x, y = R * math.cos(a), R * math.sin(a); spike(G, 'trim', x, y, z, .6, 15); G.box('trim', (x - .45, y - .45, z), (x + .45, y + .45, z + 9), 'b'); b = TAU * (k + 1.5) / n; x2, y2 = R * math.cos(b), R * math.sin(b)
            for r, zz in ((1., z + 9), (.98, z + 8.4)): pass
            G.face('trim', (x, y, z + 7.6), (x2, y2, z + 7.6), (x2, y2, z + 9), (x, y, z + 9)); G.face('trim', (x2, y2, z + 7.6), (x, y, z + 7.6), (x, y, z + 9), (x2, y2, z + 9)); G.face('slate', (x * 1.05, y * 1.05, z + 9), (x2 * 1.05, y2 * 1.05, z + 9), (0, 0, z + 20)); c = .62; G.face('lit', (x * c, y * c, z), (x2 * c, y2 * c, z), (x2 * c, y2 * c, z + 8.6), (x * c, y * c, z + 8.6))
            X, Y = 8.2 * math.cos(a), 8.2 * math.sin(a)
        for sx in (-1, 1):
            for sy in (-1, 1): spike(G, 'trim', sx * 8.1, sy * 8.1, z, .7, 11); spike(G, 'trim', sx * 11, sy * 11, 26, .6, 8)
        if full:
            P = corners(M, 8.6, 8.6, 61., 'soot', 1.8) + corners(M, 11.6, 11.6, 27.1, 'soot', 1.7)
            return P + [at(o, (0, -12.0, 6.0)) for o in [F.letters('THE GOTHAM LEDGER', .82, M['lit'], (0, 0, 0), font=DECO, depth=.05, bevel=.01, spacing=1.15)]]
    return tower('gt_g', 'Gotham: the newspaper tower', st, T, [['win', 'win', 'win', ('door', 2), 'win', 'win', 'win'], ['win'], ['load', 'load', 'wall'], ['win']], 17, gh=6.6, extra=ex)


def gt_h():
    """two brick shafts over one base, a light court between, washing lines and stacks"""
    st = dict(wall='brickd', pier='brick', spand='brick', bay=2.85, pw=1.0, wh=1.95, sill=.85, fh=3.35, pr=.2, over=.3, jamb=.1, k=.32)
    M, G, L = Lz(), Mass(), Mass(); s = {**BASE, **st}; q = random.Random(19); P = ground(M, G, 11.6, 11.6, 5.4, s, q, [[('awn:BARBER', 2), 'door', 'win', 'door', ('RECORDS', 2)], ['win', 'wall'], ['load', 'wall', 'load', 'wall'], ['win']], L)
    for g, full in ((G, True), (L, False)):
        block(g, 11.6, 11.6, 5.9, 12.6, random.Random(21), full, s); [block(g, 4.3, 11.6, 12.6, 39.4, random.Random(22 + sx), full, {**s, 'near': 26.}, sx * 7.3) for sx in (-1, 1)]; g.box('brick', (-3, 4, 12.6), (3, 11.4, 33)); g.box('trim', (-3, 3.7, 33), (3, 11.6, 33.4))
    S = sides(G, 4.3, 11.6, -7.3); fs = [13.3 + 3.35 * k for k in range(8)]; escape(G, S[0], 2., 6.6, fs)
    for k in range(5):
        z = 16. + k * 4.6; a = [(-3 + 6 * t, -4 + k, z - .35 * math.sin(math.pi * t)) for t in [i / 8 for i in range(9)]]; P.append(pipe(M, 'iron', a, .008))
        for i in range(1, 8):
            if q.random() < .7: x, y, zz = a[i]; G.box(q.choice(['paper', 'cloth', 'clothg', 'paper']), (x - .24, y - .012, zz - .5 - q.random() * .4), (x + .24, y + .012, zz))
    P += tank(M, -7.3, 5, 39.45, 1.5, 2.6) + tank(M, 7.3, -3, 39.45, 1.5, 2.6)
    return done(P, G, M, 'Gotham: twin tenements', L, 'gt_h')


# ------------------------------------------------------------------------------------------------ the street
def gt_lamp():
    """a cast-iron standard with two lanterns on scrolled arms"""
    M = Lz(); P = [turned(M, 'iron', [(0, 0), (.26, 0), (.26, .1), (.2, .16), (.17, .5), (.2, .56), (.11, .66), (.075, 1.2), (.09, 1.25), (.062, 1.32), (.05, 4.1), (.08, 4.16), (.05, 4.24), (.04, 4.7), (0, 5.05)], (0, 0, 0), None, 16)]
    for k in range(8): a = TAU * k / 8; P.append(pipe(M, 'iron', [(.17 * math.cos(a), .17 * math.sin(a), .16), (.15 * math.cos(a), .15 * math.sin(a), .5)], .02))
    for s in (-1, 1):
        P.append(C.tube('arm', [(0, 0, 3.7), (s * .3, 0, 4.15), (s * .72, 0, 4.42), (s * .84, 0, 4.18)], radius=.026, mat=M['iron'], res=8, bevel_res=2)); P.append(C.tube('scr', [(s * .06, 0, 4.4), (s * .34, 0, 4.5), (s * .44, 0, 4.33), (s * .34, 0, 4.26), (s * .3, 0, 4.36)], radius=.016, mat=M['iron'], res=7, bevel_res=2)); P += lantern(M, (s * .84, 0, 3.62), 1.35)
    return P, 'Gotham: a street lamp', *[dict(k) for k in KEEP], {'dir': (.3, -1, .1)}


def gt_alleylamp():
    M = Lz(); P = [turned(M, 'iron', [(0, 0), (.1, 0), (.1, .02), (0, .03)], (0, 0, 3.4), RX(90), 14), C.tube('g', [(0, 0, 3.4), (0, -.3, 3.75), (0, -.7, 3.6), (0, -.74, 3.42)], radius=.02, mat=M['iron'], res=8, bevel_res=2), turned(M, 'iron', [(.05, .26), (.07, .2), (.26, .02), (.27, 0), (.25, .01), (.05, .2)], (0, -.74, 3.2), None, 20), turned(M, 'lamp', [(0, -.09), (.05, -.06), (.065, 0), (.04, .07), (0, .1)], (0, -.74, 3.24), None, 12)]
    P += [box(M, 'rust', (1.05, .06, 2.15), (1.5, -.03, 1.1), .01, 1), box(M, 'iron', (1.2, .1, .1), (1.5, -.04, 2.22), .01, 1), box(M, 'iron', (.03, .06, .16), (1.12, -.09, 1.05), .006, 1)] + [box(M, 'iron', (.1, .1, 2.2), (1.5 + s * .56, -.04, 1.1), .01, 1) for s in (-1, 1)]
    return P, 'Gotham: a back door and its lamp', *[dict(k) for k in KEEP], {'dir': (.4, -1, .15)}


def gt_dumpster():
    M = Lz(); W, D, H_ = 2.0, 1.15, 1.2; P = [C.loft('body', [[(x * W / 2 * f, y * D / 2 * f, z) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for f, z in ((.88, .16), (1, .6), (1, H_))], M['clothg'] if False else M['cop'], cap_start=True, smooth=False)]; C.solidify(P[-1], .02)
    P += [box(M, 'cop', (.06, .07, .86), (-W / 2 + .2 + k * .32, -D / 2 - .01, .72), .01, 1) for k in range(6)] + [box(M, 'rust', (W + .1, .08, .09), (0, s * D / 2, H_), .015, 1) for s in (-1, 1)] + [box(M, 'rust', (.08, D, .09), (s * W / 2, 0, H_), .015, 1) for s in (-1, 1)]
    P += [at(box(M, 'black', (W / 2 - .04, D + .06, .035), (0, -D / 2, 0), .012, 2), (-W / 4, D / 2, H_ + .06), RX(4)), at(box(M, 'black', (W / 2 - .04, D + .06, .035), (0, -D / 2, 0), .012, 2), (W / 4, D / 2, H_ + .08), RX(-62))]
    P += [box(M, 'iron', (.12, .34, .12), (s * (W / 2 + .05), 0, .8), .01, 1) for s in (-1, 1)] + [at(turned(M, 'black', [(0, -.03), (.08, -.03), (.09, 0), (.08, .03), (0, .03)], (0, 0, 0), None, 14), (sx * .8, sy * .4, .09), RY(90)) for sx in (-1, 1) for sy in (-1, 1)]
    q = random.Random(4); P += [bag(M, (.2 + q.random() * .6, -.3 + q.random() * .5, H_ - .12 + q.random() * .1), .3, k) for k in range(4)]
    return P, 'Gotham: a dumpster', *[dict(k) for k in KEEP], {'dir': (.4, -1, .4)}


def bag(M, loc, r, seed, m='black'):
    o = C.lathe('bag', [(0, 0), (r * .8, .02), (r, r * .45), (r * .82, r * 1.0), (r * .3, r * 1.35), (r * .12, r * 1.45), (r * .22, r * 1.7), (0, r * 1.62)], segs=18, mat=M[m]); q = random.Random(seed)
    for v in o.data.vertices: n = K.noise.noise(v.co * 6 / max(r, .1) * .3 + Vector((seed, 0, 0))); v.co *= 1 + n * .22
    return at(o, loc, RZ(q.random() * 360))


def gt_bags():
    M = Lz(); return [bag(M, p, r, k) for k, (p, r) in enumerate((((-.32, 0, 0), .3), ((.22, .08, 0), .34), ((.02, -.12, .36), .26), ((.52, -.1, 0), .24)))], 'Gotham: rubbish bags', *[dict(k) for k in KEEP], {'dir': (.4, -1, .4)}


def gt_crates():
    M = Lz(); P = []; q = random.Random(3)
    for x, y, z, s, a in ((-.2, 0, 0, .72, 6), (.45, .1, 0, .56, -14), (-.16, .02, .74, .56, 24)):
        T = []; b = s * .13
        for ax in range(3):
            for u in (-1, 1):
                for k in range(4):
                    c = [0, 0, 0]; d = [0, 0, 0]; i, j = (ax + 1) % 3, (ax + 2) % 3; c[ax] = u * (s / 2 - .012); c[i] = (-1.5 + k) * s / 4; d[ax] = .02; d[i] = s / 4 - .014; d[j] = s - .05; T.append(box(M, 'tank', d, c, .004, 1))
                for e in (-1, 1): c = [0, 0, 0]; d = [0, 0, 0]; c[ax] = u * (s / 2 + .008); c[j] = e * (s / 2 - b / 2); d[ax] = .024; d[i] = s; d[j] = b; T.append(box(M, 'tank', d, c, .005, 1))
        P += [at(o, (x, y, z + s / 2 + .01), RZ(a)) for o in T]
    return P, 'Gotham: crates', *[dict(k) for k in KEEP], {'dir': (.5, -1, .4)}


def gt_drums():
    M = Lz(); P = []
    for x, y, m in ((-.38, 0, 'rust'), (.3, .16, 'cop'), (.02, -.5, 'rust')):
        P += [turned(M, m, [(0, 0), (.285, 0), (.3, .02), (.288, .05), (.288, .28), (.305, .3), (.288, .32), (.288, .58), (.305, .6), (.288, .62), (.288, .85), (.3, .88), (.285, .9), (.27, .87), (0, .87)], (x, y, 0), None, 26), turned(M, 'iron', [(0, 0), (.035, 0), (.03, .02), (0, .02)], (x + .16, y, .87), None, 10)]
    return P, 'Gotham: drums', *[dict(k) for k in KEEP], {'dir': (.5, -1, .4)}


def gt_hydrant():
    """cast iron: a flanged foot, a fluted barrel, a bolted collar, the domed bonnet and its five-sided nut, two hose caps and the pumper, on their chains"""
    M = Lz(); m = 'enr'; P = [turned(M, m, [(0, 0), (.175, 0), (.18, .012), (.178, .035), (.168, .045), (.118, .05), (.110, .062), (.104, .10), (.102, .46), (.106, .485), (.114, .495), (.146, .50), (.15, .508), (.15, .535), (.146, .542), (.146, .546), (.15, .553), (.15, .578), (.145, .585), (.122, .59), (.119, .615), (.113, .655), (.098, .70), (.074, .738), (.046, .758), (.043, .775), (.034, .78), (0, .78)], (0, 0, 0), None, 48)]
    P += [turned(M, m, [(0, .775), (.026, .775), (.026, .825), (.021, .831), (0, .831)], (0, 0, 0), None, 5)] + [turned(M, 'iron', [(0, 0), (.014, 0), (.014, .012), (.010, .017), (0, .017)], (r * math.cos(a), r * math.sin(a), z), None, 6) for r, z in ((.147, .044), (.131, .584)) for a in [TAU * (k + .5) / 8 for k in range(8)]]
    P += [pipe(M, m, [(.1035 * math.cos(a), .1035 * math.sin(a), .12), (.1035 * math.cos(a), .1035 * math.sin(a), .44)], .006) for a in [TAU * (k + .5) / 12 for k in range(12)]]
    cap = lambda s: [(0, 0), (.058 * s, 0), (.058 * s, .035), (.070 * s, .040), (.073 * s, .046), (.073 * s, .078), (.068 * s, .085), (.050 * s, .092), (.026 * s, .096), (.024 * s, .099), (.024 * s, .125), (.018 * s, .13), (0, .13)]
    P += [at(turned(M, m, cap(k), (0, 0, 0), None, 32), p, r) for p, r, k in (((0, -.082, .385), RX(90), 1.32), ((-.086, 0, .405), RY(-90), 1), ((.086, 0, .405), RY(90), 1))]
    P += [C.tube('ch', [(s * .165, -.03, .36), (s * .145, -.055, .29), (s * .115, -.045, .30), (s * .104, -.03, .335)], radius=.004, mat=M['iron'], res=6, bevel_res=1) for s in (-1, 1)]
    return P, 'Gotham: a hydrant', *[dict(k) for k in KEEP], {'dir': (.4, -1, .3)}


def gt_newsbox():
    M = Lz(); P = []
    for k, (x, m) in enumerate(((-.42, 'enr'), (.1, 'iron'), (.6, 'eng'))): P += [box(M, m, (.46, .4, .62), (x, 0, .72), .02, 2), at(box(M, m, (.46, .42, .1), (0, 0, 0), .02, 2), (x, .02, 1.07), RX(-12)), box(M, 'black', (.34, .02, .32), (x, -.205, .82), .005, 1), box(M, 'enc', (.28, .012, .26), (x, -.215, .82), .002, 1), box(M, 'black', (.24, .014, .045), (x, -.2155, .905), .001, 1), box(M, 'black', (.13, .014, .11), (x - .05, -.2155, .80), .001, 1), box(M, 'iron', (.12, .03, .03), (x, -.22, .58), .006, 1), box(M, 'iron', (.09, .09, .42), (x, 0, .21), .008, 1), box(M, 'iron', (.34, .3, .03), (x, 0, .02), .006, 1)]
    return P, 'Gotham: news boxes', *[dict(k) for k in KEEP], {'dir': (.4, -1, .3)}


def gt_phone():
    """a telephone kiosk: iron and glass, its sign lit"""
    M = Lz(); P = [box(M, 'gran', (1., 1., .1), (0, 0, .05), .01, 1), box(M, 'iron', (1.02, 1.02, .3), (0, 0, 2.42), .03, 2), hipbox(M, 'iron', .5, 2.57, .22), box(M, 'lit', (.7, .012, .16), (0, -.515, 2.42), .003, 1), F.letters('TELEPHONE', .13, M['black'], (0, -.53, 2.42), font=DECO, depth=.004, bevel=0)]
    P += [box(M, 'iron', (.07, .07, 2.3), (sx * .46, sy * .46, 1.2), .01, 1) for sx in (-1, 1) for sy in (-1, 1)]
    for a in (90, 180, 270): P += [at(o, (0, 0, 0), RZ(a)) for o in [box(M, 'iron', (.86, .03, .5), (0, -.47, .4), .006, 1), box(M, 'pane', (.86, .01, 1.6), (0, -.47, 1.45), .001, 1)] + [box(M, 'iron', (.86, .025, .025), (0, -.47, .9 + k * .34), .004, 1) for k in range(4)]]
    P += [box(M, 'iron', (.3, .16, .5), (0, .36, 1.4), .03, 2), box(M, 'black', (.08, .07, .24), (-.12, .26, 1.44), .025, 3), turned(M, 'gilt', [(0, 0), (.07, 0), (.065, .015), (0, .02)], (.04, .28, 1.45), RX(90), 16), C.tube('cd', [(-.12, .25, 1.3), (-.16, .2, 1.0), (-.02, .26, .95), (.04, .3, 1.18)], radius=.009, mat=M['black'], res=8, bevel_res=2), box(M, 'iron', (.5, .22, .03), (0, .34, 1.08), .006, 1), box(M, 'paper', (.2, .16, .05), (.12, .32, 1.12), .004, 1)]
    return P, 'Gotham: a telephone kiosk', *[dict(k) for k in KEEP], {'dir': (.4, -1, .15)}


def hipbox(M, m, r, z, h): return C.loft('hp', [[(x * r * f, y * r * f, zz) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for f, zz in ((1.02, z), (.7, z + h * .7), (.1, z + h))], M[m], cap_end=True, smooth=False)


def gt_bin():
    M = Lz(); P = [turned(M, 'iron', [(0, .06), (.24, .06), (.25, .1), (.25, .12)], (0, 0, 0), None, 20), turned(M, 'iron', [(.27, .8), (.3, .82), (.3, .88), (.26, .9), (.26, .84)], (0, 0, 0), None, 22), turned(M, 'black', [(0, .12), (.22, .12), (.23, .78), (.21, .78)], (0, 0, 0), None, 20)]
    P += [pipe(M, 'iron', [(.25 * math.cos(a), .25 * math.sin(a), .08), (.285 * math.cos(a), .285 * math.sin(a), .84)], .013) for a in [TAU * k / 18 for k in range(18)]] + [bag(M, (.02, 0, .62), .2, 3, 'paper')]
    return P, 'Gotham: a bin', *[dict(k) for k in KEEP], {'dir': (.4, -1, .4)}


def gt_stack():
    """the striped pipe that lets the steam out of the street"""
    M = Lz(); P = [turned(M, m, [(.21, z), (.215, z + .01), (.215, z + .34), (.21, z + .35)], (0, 0, 0), None, 22) for m, z in (('enr', .1), ('enc', .45), ('enr', .8), ('enc', 1.15), ('enr', 1.5), ('enc', 1.85))] + [turned(M, 'iron', [(0, 0), (.42, 0), (.42, .05), (.24, .08), (.22, .12), (.0, .12)], (0, 0, 0), None, 22), turned(M, 'black', [(.21, 2.2), (.18, 2.2), (.18, 1.6), (0, 1.6)], (0, 0, 0), None, 20)]
    return P, 'Gotham: a steam stack', *[dict(k) for k in KEEP], {'dir': (.4, -1, .3)}


def gt_bench():
    M = Lz(); P = [box(M, 'tank', (1.8, .09, .035), (0, -.24 + k * .11, .45), .008, 1) for k in range(5)] + [at(box(M, 'tank', (1.8, .09, .035), (0, 0, 0), .008, 1), (0, .26 + k * .03, .58 + k * .12), RX(78)) for k in range(4)]
    for s in (-.75, .75): P += [C.tube('lg', [(s, -.28, 0), (s, -.26, .3), (s, -.3, .44), (s, .2, .43), (s, .3, .7), (s, .38, 1.02)], radius=.025, mat=M['iron'], res=8, bevel_res=2), C.tube('lb', [(s, .34, 0), (s, .2, .3), (s, .2, .43)], radius=.025, mat=M['iron'], res=6, bevel_res=2), C.tube('ar', [(s, -.28, .44), (s, -.3, .66), (s, -.1, .7), (s, .28, .66)], radius=.022, mat=M['iron'], res=8, bevel_res=2)]
    return P, 'Gotham: a bench', *[dict(k) for k in KEEP], {'dir': (.4, -1, .3)}


# ------------------------------------------------------------------------------------------------ the elevated line, 12 m to a bay (along the game's z)
EL = 6.6


def lattice(G, m, a, b, w, d, n, axis='y'):
    """a riveted girder: two flanges, a web of crossed bars. from a to b along `axis` at height z (centre), w deep"""


def gt_el():
    M, G = Lz(), Mass(); P = []; L = 12.; z = EL - .5
    for s in (-1, 1):                                                    # columns at the kerb on both sides, a cross girder over the road
        x = s * 6.9
        for dx in (-.24, .24): G.box('rust', (x + dx - .03, -.3, 0), (x + dx + .03, .3, z - .9))
        G.box('rust', (x - .24, -.02, 0), (x + .24, .02, z - .9)); G.box('gran', (x - .55, -.55, 0), (x + .55, .55, .35)); G.box('rust', (x - .4, -.42, .35), (x + .4, .42, .42))
        for k in range(12):
            for dx in (-.28, .28): P.append(turned(M, 'rust', [(0, 0), (.022, 0), (0, .018)], (x + dx * 1.0, -.24, .7 + k * .42), RY(90 if dx > 0 else -90), 6))
        P.append(C.loft('kn', [[(s * (6.65 - .0), y, z - 2.6), (s * (6.65), y, z - .9), (s * 4.7, y, z - .9)] for y in (-.05, .05)], M['rust'], cap_start=True, cap_end=True, smooth=False))
    G.box('rust', (-7.3, -.22, z - .92), (7.3, .22, z - .84)); G.box('rust', (-7.3, -.22, z - .08), (7.3, .22, z)); n = 12
    for k in range(n):
        a, b = -7.2 + 14.4 * k / n, -7.2 + 14.4 * (k + 1) / n
        for u, v in ((z - .86, z - .06), (z - .06, z - .86)): P.append(at(box(M, 'rust', (math.hypot(b - a, .8), .04, .09), (0, 0, 0), 0, 1), ((a + b) / 2, 0, (u + v) / 2), RY(-math.degrees(math.atan2(v - u, b - a)))))
    for x in (-2.75, -1.05, 1.05, 2.75): G.box('rust', (x - .16, -L / 2, z), (x + .16, L / 2, z + .05)); G.box('rust', (x - .02, -L / 2, z + .05), (x + .02, L / 2, z + .4)); G.box('rust', (x - .16, -L / 2, z + .4), (x + .16, L / 2, z + .45))
    for k in range(20): y = -L / 2 + (k + .5) * L / 20; G.box('tank', (-3.3, y - .11, z + .45), (3.3, y + .11, z + .6))
    for x in (-2.62, -1.18, 1.18, 2.62): G.box('iron', (x - .07, -L / 2, z + .6), (x + .07, L / 2, z + .63)); G.box('iron', (x - .015, -L / 2, z + .63), (x + .015, L / 2, z + .72)); G.box('iron', (x - .035, -L / 2, z + .72), (x + .035, L / 2, z + .76))
    for s in (-1, 1):                                                    # the walkway and its rail
        for k in range(5): x = s * (3.45 + k * .19); G.box('tank', (x - .085, -L / 2, z + .5), (x + .085, L / 2, z + .55))
        for h in (.95, 1.45): P.append(pipe(M, 'rust', [(s * 4.3, -L / 2, z + h), (s * 4.3, L / 2, z + h)], .022))
        for k in range(5): P.append(pipe(M, 'rust', [(s * 4.3, -L / 2 + 1.2 + k * 2.4, z + .4), (s * 4.3, -L / 2 + 1.2 + k * 2.4, z + 1.45)], .025))
    return P + G.out(M), 'Gotham: a bay of the elevated line', *[dict(k) for k in KEEP], {'dir': (.7, -1, .1)}


def gt_elstation():
    """the platforms over the avenue, iron canopies, the stairs down to both pavements"""
    M, G = Lz(), Mass(); P = []; z = EL + .72; L = 30.
    for s in (-1, 1):
        x0, x1 = s * 3.35, s * 7.6; a, b = min(x0, x1), max(x0, x1)
        G.box('rust', (a, -L / 2, z - .3), (b, L / 2, z - .12)); [G.box('tank', (a, -L / 2 + k * .2, z - .12), (b, -L / 2 + k * .2 + .185, z)) for k in range(int(L / .2))]; G.box('paper', (x0 - .12 if s < 0 else x0, -L / 2, z), (x0 if s < 0 else x0 + .12, L / 2, z + .008))
        G.box('tank', (min(x1, x1 - s * .1), -L / 2, z), (max(x1, x1 - s * .1), L / 2, z + 1.1))
        for k in range(7):
            y = -L / 2 + 1.2 + k * (L - 2.4) / 6; P += [turned(M, 'cop', [(.13, 0), (.13, .08), (.07, .16), (.055, 2.7), (.1, 2.78), (0, 2.8)], (s * 6.3, y, z), None, 12)]
            for e in (-1, 1): P.append(C.tube('br', [(s * 6.3, y, z + 2.2), (s * 6.3 + e * .5, y, z + 2.62), (s * 6.3 + e * 1.3, y, z + 2.95 if e * s < 0 else z + 2.85)], radius=.028, mat=M['cop'], res=8, bevel_res=2))
            if k % 2: P += lantern(M, (s * 5.2, y, z + 2.25), 1.2)
        for u, v, h0, h1 in ((s * 3.7, s * 6.3, 3.05, 2.85), (s * 6.3, s * 7.9, 2.85, 3.1)): G.face('slate', *([(u, -L / 2 - .3, z + h0), (v, -L / 2 - .3, z + h1), (v, L / 2 + .3, z + h1), (u, L / 2 + .3, z + h0)][::s])); G.face('tank', *([(u, -L / 2 - .3, z + h0 - .06), (v, -L / 2 - .3, z + h1 - .06), (v, L / 2 + .3, z + h1 - .06), (u, L / 2 + .3, z + h0 - .06)][::-s]))
        for k in range(50): y = -L / 2 + (k + .5) * L / 50; G.face('cop', *([(s * 3.7, y - .28, z + 3.05), (s * 3.7, y + .28, z + 3.05), (s * 3.7, y, z + 2.78)][::1])); G.face('cop', *([(s * 3.7, y - .28, z + 3.05), (s * 3.7, y + .28, z + 3.05), (s * 3.7, y, z + 2.78)][::-1]))
        # the stair: down along the pavement, two flights and a landing (towards the game's +z)
        xs = s * 10.9; N = 36; y0, y1 = 0., -14.; hh = z
        for k in range(N): t = k / N; y = y0 + (y1 - y0) * t; zz = hh * (1 - t); G.box('tank', (xs - .95, y - 14 / N - .02, zz - .06), (xs + .95, y + .02, zz)); G.box('rust', (xs - .95, y - .02, zz - hh / N), (xs + .95, y, zz - .06))
        for e in (-1, 1):
            X = xs + e * 1.; G.face('rust', *([(X, y0, hh - .5), (X, y1, -.5 + .2), (X, y1, .15), (X, y0, hh + .05)][::e])); G.face('rust', *([(X, y0, hh - .5), (X, y1, -.5 + .2), (X, y1, .15), (X, y0, hh + .05)][::-e]))
            for h in (.55, 1.0): P.append(pipe(M, 'cop', [(X, y0, hh + h), (X, y1, h)], .025))
            for k in range(15): t = k / 14; P.append(pipe(M, 'cop', [(X, y0 + (y1 - y0) * t, hh * (1 - t)), (X, y0 + (y1 - y0) * t, hh * (1 - t) + 1.)], .016))
        G.box('tank', (min(x1, xs + s * .95), .0, z - .14), (max(x1, xs + s * .95), 1.9, z)); G.box('rust', (min(x1, xs + s * .95), .0, z - .3), (max(x1, xs + s * .95), 1.9, z - .14)); [P.append(pipe(M, 'rust', [(xs + e * .8, 1.7, 0), (xs + e * .8, 1.7, z - .2)], .09)) for e in (-1, 1)]; G.box('tank', (min(xs + s * .95, xs + s * 1.05), 0, z), (max(xs + s * .95, xs + s * 1.05), 1.9, z + 1.1)); G.box('tank', (min(x1, xs + s), 1.85, z), (max(x1, xs + s), 1.95, z + 1.1))
        P += [at(o, (s * 7.72, 0, z + 1.75), RZ(90 * s)) for o in [box(M, 'gran', (4.6, .1, .7), (0, 0, 0), .03, 2), at(F.letters('GRAND AVENUE', .42, M['lit'], (0, 0, 0), font=DECO, depth=.02, bevel=.008, spacing=1.1), (0, -.06, 0))]]
    for y in (-9, 9):
        for x in (-7.2, 7.2): G.box('rust', (x - .2, y - .2, 0), (x + .2, y + .2, z - .3)); G.box('gran', (x - .4, y - .4, 0), (x + .4, y + .4, .4))
    return P + G.out(M), 'Gotham: the elevated station', *[dict(k) for k in KEEP], {'dir': (.8, -1, .15)}


def gt_train():
    """one car of the elevated, 11.4 m, on the left-hand track (the line's own middle is x = 0 in its item: this one is centred)"""
    M, G = Lz(), Mass(); P = []; L, W, z0 = 11.4, 2.7, .32 + .76; q = random.Random(2)
    ring = lambda y, f=1.: [(x * f, y, z) for x, z in [(-W / 2, z0), (W / 2, z0), (W / 2, z0 + 2.35)] + [(W / 2 * math.cos(a), z0 + 2.35 + .62 * math.sin(a)) for a in [math.pi * k / 12 for k in range(1, 12)]] + [(-W / 2, z0 + 2.35)]]
    G.box('rust', (-W / 2, -L / 2, z0 - .16), (W / 2, L / 2, z0)); roof = [[(x, y, z) for x, _, z in ring(0)[2:]] for y in (-L / 2, L / 2)]; P.append(C.loft('rf', roof, M['soot'], closed=False))
    S = [Side(G, (W / 2, -L / 2), (0, 1), L), Side(G, (-W / 2, L / 2), (0, -1), L)]
    for s in S:
        s.quad('cop', 0, L, z0, z0 + .95); s.quad('cop', 0, L, z0 + 2.05, z0 + 2.4); s.bar('gilt', 0, L, z0 + .92, z0 + .97, 0, .03); n = 9; X = [.25 + (L - .5) * k / n for k in range(n + 1)]
        for a, b in zip(X, X[1:]): s.quad('cop', a - .001, a + .14, z0 + .95, z0 + 2.05); s.quad('cop', b - .14, b, z0 + .95, z0 + 2.05); s.quad('lit', a + .14, b - .14, z0 + .97, z0 + 2.05, -.5); s.quad('pane', a + .14, b - .14, z0 + .97, z0 + 2.05, -.05); s.bar('iron', a + .14, b - .14, z0 + 1.62, z0 + 1.66, -.08, 0)
        s.quad('cop', 0, .25, z0 + .95, z0 + 2.05); s.quad('cop', L - .25, L, z0 + .95, z0 + 2.05)
        for c in (1.0, L - 1.0): s.bar('soot', c - .5, c + .5, z0 + .02, z0 + .94, 0, .03); s.bar('iron', c - .52, c - .48, z0, z0 + 2.1, 0, .045); s.bar('iron', c + .48, c + .52, z0, z0 + 2.1, 0, .045)
    for y, d in ((-L / 2, 1), (L / 2, -1)):
        E_ = Side(G, (-W / 2 * d, y), (d, 0), W); E_.quad('cop', 0, W, z0, z0 + .95); E_.quad('cop', 0, W, z0 + 2.05, z0 + 2.4); [E_.quad('cop', a, b, z0 + .95, z0 + 2.05) for a, b in ((0, .2), (.85, 1.0), (1.7, 1.85), (2.5, 2.7))]; [E_.quad('pane', a, b, z0 + .95, z0 + 2.05, -.04) for a, b in ((.2, .85), (1., 1.7), (1.85, 2.5))]; [E_.quad('dim', a, b, z0 + .95, z0 + 2.05, -.4) for a, b in ((.2, .85), (1., 1.7), (1.85, 2.5))]
        P.append(C.loft('en', [[(x, y, z) for x, _, z in ring(0)[2:]], [(0, y, z0 + 2.4)] * 13], M['cop'], closed=False)); P += [turned(M, 'lamp', [(0, 0), (.1, 0), (.09, .05), (0, .07)], (sx * .95, y, z0 + .6), RX(90 * d), 16) for sx in (-1, 1)] + [turned(M, 'iron', [(.1, 0), (.13, 0), (.13, .06), (.1, .06)], (sx * .95, y, z0 + .6), RX(90 * d), 16) for sx in (-1, 1)]
    for y in (-3.6, 3.6):
        P += [box(M, 'iron', (1.9, 2.4, .2), (0, y, z0 - .32), .03, 1)]
        for dy in (-.8, .8): P += [at(turned(M, 'iron', [(0, -.06), (.36, -.06), (.4, -.055), (.4, -.02), (.36, 0), (.36, .05), (0, .05)], (0, 0, 0), None, 22), (sx * .72, y + dy, .76 + .37), RY(90 * sx)) for sx in (-1, 1)] + [pipe(M, 'iron', [(-.75, y + dy, .76 + .37), (.75, y + dy, .76 + .37)], .05)]
    P += [box(M, 'soot', (.9, 1.8, .22), (0, y, z0 + 3.05), .05, 2) for y in (-3, 0, 3)]
    return P + G.out(M), 'Gotham: a car of the elevated', *[dict(k) for k in KEEP], {'dir': (.7, -1, .2)}


# ------------------------------------------------------------------------------------------------ the quay
def gt_bollard():
    M = Lz(); return [turned(M, 'iron', [(0, 0), (.24, 0), (.24, .05), (.16, .1), (.13, .4), (.19, .46), (.21, .54), (.15, .62), (0, .64)], (0, 0, 0), None, 20), C.tube('rp', [(.17, 0, .22), (0, .19, .24), (-.18, 0, .27), (0, -.19, .29), (.18, .02, .31), (.4, .3, .1), (1., .2, .03)], radius=.03, mat=M['tank'], res=8, bevel_res=2)], 'Gotham: a bollard', *[dict(k) for k in KEEP], {'dir': (.4, -1, .4)}


def gt_shed():
    """a dock shed: brick arcade with sliding doors, a saw-tooth roof, its number painted on the gable"""
    M, G, L = Lz(), Mass(), Mass(); P = []; q = random.Random(8); st = {**BASE, 'wall': 'brickd', 'pier': 'brick', 'trim': 'trim'}; hw, hd, h = 23.8, 11.8, 9.
    for g, full in ((G, 1), (L, 0)):
        for k, S in enumerate(sides(g, hw, hd)):
            n = 6 if k % 2 == 0 else 3; w = S.L / n
            for i in range(n):
                a, b = i * w + .7, (i + 1) * w - .7; dr = k in (0, 2) and i % 2 == 0
                S.quad('brickd', a, b, 5.6, h)
                if dr: S.quad('tank', a, b, 0, 4.6, -.3) if full else S.quad('tank', a, b, 0, 5.6, .01)
                else: S.quad('brickd', a, b, 0, 5.6)
                if dr and full:
                    m = (a + b) / 2; [S.bar('tank', a + j * .28, a + j * .28 + .26, .05, 4.6, -.3, -.24) for j in range(int((b - a) / .28))]; [S.bar('iron', u, v, .3, .42, -.24, -.2) for u, v in ((a, m - .05), (m + .05, b))]; [S.bar('iron', u, v, 3.9, 4.02, -.24, -.2) for u, v in ((a, m - .05), (m + .05, b))]; S.bar('iron', a - .4, b + .4, 4.62, 4.8, -.3, .1); S.quad('brickd', a, b, 4.8, 5.6); S.bar('iron', m - .02, m + .02, 0, 4.6, -.24, -.18)
                elif full:
                    for j in range(3): c = a + (b - a) * (j + .5) / 3; S.bar('trim', c - .75, c + .75, 6.1, 6.25, 0, .14); [S.quad('dark' if q.random() < .7 else 'lit', c - .6 + u * .3, c - .6 + u * .3 + .27, 6.3 + v * .55, 6.3 + v * .55 + .5, .02) for u in range(4) for v in range(3)]
            for i in range(n + 1): a = min(max(i * w - .7, 0), S.L - .7 if i == n else 1e9); b = min(i * w + .7, S.L); S.bar('brick', a, b, 0, h + .4, 0, .32, 'flr'); S.cap('trim', a, b, h + .4, h + .9, 0, .32)
            S.bar('trim', 0, S.L, h, h + .3, -.3, .2)
        for i in range(6):                                              # saw teeth: glass to the north, slate to the south
            x0 = -hw + i * hw / 3; x1 = x0 + hw / 3; g.face('slate', (x0, -hd, h + .2), (x1, -hd, h + 3.4), (x1, hd, h + 3.4), (x0, hd, h + .2)); g.face('dim', (x1, -hd, h + .2), (x1, hd, h + .2), (x1, hd, h + 3.4), (x1, -hd, h + 3.4)); g.face('brickd', (x0, -hd, h + .2), (x1, -hd, h + .2), (x1, -hd, h + 3.4)); g.face('brickd', (x1, hd, h + .2), (x0, hd, h + .2), (x1, hd, h + 3.4))
            if full: [g.box('iron', (x1, y - .04, h + .2), (x1 + .06, y + .04, h + 3.4)) for y in [-hd + .3 + j * (2 * hd - .6) / 10 for j in range(11)]]
    P += [at(o, (0, -hd - .34, 7.6)) for o in [F.letters('GILT STEVEDORING CO.', .95, M['paper'], (0, 0, 0), font=F.SANS, depth=.01, bevel=0, spacing=1.1)]]
    for x in (-15.9, 0.1, 15.9): P += [at(o, (x, -hd - .05, 5.0)) for o in [C.tube('g', [(0, 0, 0), (0, -.4, .3), (0, -.8, .15), (0, -.84, 0)], radius=.02, mat=M['iron'], res=8, bevel_res=2), turned(M, 'iron', [(.05, .22), (.24, .02), (.25, 0), (.05, .18)], (0, -.84, -.2), None, 18), turned(M, 'lamp', [(0, -.07), (.055, 0), (0, .08)], (0, -.84, -.16), None, 10)]]
    return done(P, G, M, 'Gotham: a dock shed', L, 'gt_shed', dir=(.5, -1, .35), zoom=.95)


def gt_crane():
    """an old travelling dock crane on four legs, its jib out over the water (towards the front)"""
    M, G = Lz(), Mass(); P = []; H_ = 9.
    for sx in (-1, 1):
        for sy in (-1, 1): P += truss(M, (sx * 2.8, sy * 2.8, .7), (sx * 1.5, sy * 1.5, H_), .28, 9); P += [box(M, 'iron', (.7, 1.3, .5), (sx * 2.8, sy * 2.8, .45), .06, 2)] + [at(turned(M, 'iron', [(0, -.08), (.28, -.08), (.32, 0), (.28, .08), (0, .08)], (0, 0, 0), None, 18), (sx * 2.8, sy * 2.8 + e, .3), RY(90)) for e in (-.38, .38)]
        for z in (3.2, 6.2): r = 2.8 - 1.3 * (z - .7) / (H_ - .7); P += truss(M, (sx * r, -r, z), (sx * r, r, z), .12, 6) + truss(M, (-r, sx * r, z), (r, sx * r, z), .12, 6)
    P += [turned(M, 'rust', [(0, 0), (2.1, 0), (2.1, .3), (1.7, .35), (1.7, .7), (0, .7)], (0, 0, H_), None, 30)]; z = H_ + .7
    G.box('tank', (-1.5, -.6, z), (1.5, 3.4, z + 2.8)); G.box('slate', (-1.7, -.8, z + 2.8), (1.7, 3.6, z + 2.95)); G.box('lit', (-1.2, -.63, z + 1.1), (1.2, -.6, z + 2.4)); [G.box('iron', (x - .04, -.68, z + 1.05), (x + .04, -.6, z + 2.45)) for x in (-1.2, -.4, .4, 1.2)]; [G.box('dim', (s * 1.5 - .02, .2, z + 1.1), (s * 1.5 + .02, 2.6, z + 2.2)) for s in (-1, 1)]; G.box('gran', (-1.4, 3.4, z), (1.4, 4.4, z + 1.7))
    tip = Vector((0, -14.5, z + 11.5)); P += truss(M, (-.7, -.8, z + .3), tuple(tip + Vector((-.15, 0, 0))), .2, 16) + truss(M, (.7, -.8, z + .3), tuple(tip + Vector((.15, 0, 0))), .2, 16); mast = Vector((0, 1.6, z + 7.2))
    for s in (-1, 1): P += [pipe(M, 'rust', [(s * 1.1, -.2, z + 2.8), tuple(mast)], .09), pipe(M, 'rust', [(s * 1.1, 3.2, z + 2.8), tuple(mast)], .09), pipe(M, 'iron', [tuple(mast + Vector((s * .1, 0, 0))), tuple(tip + Vector((s * .1, 0, 0)))], .025)]
    P += [pipe(M, 'iron', [tuple(tip), (0, tip.y, 5.2)], .02), turned(M, 'rust', [(0, 0), (.22, 0), (.26, .2), (.2, .5), (0, .55)], (0, tip.y, 4.7), None, 14), C.tube('hk', [(0, tip.y, 4.7), (0, tip.y, 4.4), (.18, tip.y, 4.2), (.05, tip.y, 4.0), (-.14, tip.y, 4.14)], radius=.045, mat=M['iron'], res=8, bevel_res=2), at(turned(M, 'iron', [(0, -.08), (.36, -.08), (.3, 0), (.36, .08), (0, .08)], (0, 0, 0), None, 20), tuple(tip), RY(90))]
    return P + G.out(M), 'Gotham: a dock crane', *[dict(k) for k in KEEP], {'dir': (.8, -1, .2)}


def truss(M, a, b, r, n):
    """four thin corner bars with crossed lacing between two points"""
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); u = d.cross(Vector((0, 1, 0)) if abs(d.y) < .9 else Vector((1, 0, 0))).normalized(); v = d.cross(u); c = [(u * sx + v * sy) * r for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; V, Fc = [], []
    def bar(p, q_, w):
        e = (q_ - p).normalized(); s = e.cross(Vector((.3, .8, .5))).normalized() * w; t = e.cross(s).normalized() * w; k = len(V); V.extend([p + s, p + t, p - s, p - t, q_ + s, q_ + t, q_ - s, q_ - t]); Fc.extend([(k + i, k + (i + 1) % 4, k + 4 + (i + 1) % 4, k + 4 + i) for i in range(4)])
    for k in c: bar(a + k, b + k, .045)
    for i in range(n):
        p, q_ = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
        for j in range(4): bar(p + c[(j + i) % 4], q_ + c[(j + i + 1) % 4], .022)
    o = C.mesh_obj('tr', V, Fc, M['rust']); C.uv_box(o, .8); return [o]


def hull(M, m, L, W, D, z, sheer=1., n=30, bow=.34, stern=.18, flare=.12):
    """a ship's side: frames from stern (+y) to bow (-y), keel to rail; returns the shell and the rail line on each side"""
    R = []; J = 9
    for i in range(n + 1):
        t = i / n; y = L / 2 - L * t; b = 1.; ub = (t - (1 - bow)) / bow; us = (stern - t) / stern
        if ub > 0: b = max(0., 1 - ub ** 2.1)
        if us > 0: b = 1 - .35 * us ** 2
        zr = z + D + sheer * (max(0, ub) ** 2 * 1. + max(0, us) ** 2 * .45); row = []
        for j in range(J + 1): v = j / J; w = W / 2 * b * (min(1, .25 + 1.2 * v ** .55) if ub <= 0 else (min(1, .25 + 1.2 * v ** .55) * (1 - max(0, ub) * .5 * (1 - v)))); row.append((w * (1 + flare * max(0, ub) * v), y - max(0, ub) ** 3 * 1.6 * v, z + (zr - z) * v))
        R.append(row)
    P = []
    for s in (1, -1): rr = [[(x * s, y, zz) for x, y, zz in r] for r in R]; P.append(C.loft('hl', rr if s < 0 else rr[::-1], M[m], closed=False, uv=.4))
    P.append(C.loft('tr', [[(x * s, y, zz) for x, y, zz in R[0]] for s in (-1, 1)], M[m], closed=False)); return P, R


def gt_freighter():
    """a tramp steamer alongside, 58 m, rust down her plates (long way on the game's z)"""
    M, G = Lz(), Mass(); P, R = hull(M, 'gran', 58, 10.4, 6.4, -1.6, 1.8); dk = 4.0
    P2, _ = hull(M, 'rust', 58.1, 10.46, 2.2, -1.62, .3); P += P2
    P.append(C.loft('dk', [[(s * r[-1][0] * .985, r[-1][1], min(r[-1][2] - .7, dk + (r[-1][2] - dk - .8) * .9 + .0)) for s in (-1, -.5, 0, .5, 1)] for r in R], M['tank'], closed=False, smooth=False)); C.solidify(P[-1], .05)
    for s in (-1, 1): P += [C.poly_tube('rl', [(s * r[-1][0], r[-1][1], r[-1][2] + .02) for r in R[::2]], .06, M['iron'], closed=False, sides=6)]
    z = dk
    for lv, (hw, y0, y1, h) in enumerate(((4.2, 9, 21, 2.7), (3.7, 10, 20, 2.6), (3.2, 10.6, 16.5, 2.6))):
        G.box('paper', (-hw, y0, z), (hw, y1, z + h)); G.box('soot', (-hw - .5, y0 - .5, z + h), (hw + .5, y1 + .5, z + h + .12))
        for S in sides(G, hw, (y1 - y0) / 2, 0, (y0 + y1) / 2):
            n = int(S.L / 1.5)
            for i in range(n): c = (i + .5) * S.L / n; S.bar('iron', c - .32, c + .32, z + 1.2, z + 2.0, 0, .04); S.quad('lit' if (i * 7 + lv) % 3 == 0 else 'dark', c - .26, c + .26, z + 1.26, z + 1.94, .045)
        z += h + .12
    P += [turned(M, 'cloth', [(1.15, 0), (1.15, 3.2), (1.2, 3.2), (1.2, 4.0), (1.05, 4.0), (1.05, 3.), (0, 3.)], (0, 17.6, z - .1), None, 28), turned(M, 'paper', [(1.165, 1.6), (1.165, 2.5)], (0, 17.6, z - .1), None, 28)]
    for y in (-14, 1): P += [turned(M, 'iron', [(0, 0), (.24, 0), (.13, 11), (0, 11)], (0, y, dk), None, 14)] + [pipe(M, 'iron', [(0, y, dk + 1.2), (s * 3.2, y + d * 7.5, dk + 8.2)], .1) for s, d in ((1, -1), (-1, 1))] + [pipe(M, 'iron', [(0, y, dk + 10.8), (s * 3.2, y + d * 7.5, dk + 8.2)], .02) for s, d in ((1, -1), (-1, 1))]
    for y in (-19, -8, 4.6): G.box('soot', (-2.4, y - 2.6, dk - .1), (2.4, y + 2.6, dk + .9)); [G.box('tank', (-2.5, y - 2.6 + k * .52, dk + .9), (2.5, y - 2.6 + k * .52 + .48, dk + .98)) for k in range(10)]
    P += [at(F.letters('MARGUERITE', .7, M['paper'], (0, 0, 0), font=F.SANS, depth=.01, bevel=0), (5.24, -17.6, 4.0), RZ(90))]
    return P + G.out(M), 'Gotham: a tramp steamer', {'origin': (0, 0, 0)}, {'_none': 0, '_keep_origin': True}, {'dir': (1, -.6, .3)}


def gt_tug():
    M, G = Lz(), Mass(); P, R = hull(M, 'gran', 15, 4.8, 2.6, -.9, 1.2, 20, .42, .25); P2, _ = hull(M, 'enr', 15.05, 4.84, .95, -.9, .2, 20, .42, .25); P += P2; dk = 1.3
    P.append(C.loft('dk', [[(s * r[-1][0] * .98, r[-1][1], r[-1][2] - .4) for s in (-1, 0, 1)] for r in R], M['tank'], closed=False, smooth=False)); C.solidify(P[-1], .04)
    for s in (-1, 1): P.append(C.poly_tube('fd', [(s * (r[-1][0] + .08), r[-1][1], r[-1][2] - .12) for r in R], .14, M['black'], closed=False, sides=8))
    G.box('enr', (-1.35, -1.6, dk), (1.35, 3.6, dk + 2.1)); G.box('enc', (-1.1, -1.7, dk + 2.1), (1.1, .9, dk + 4.1)); G.box('soot', (-1.35, -1.95, dk + 4.1), (1.35, 1.15, dk + 4.22))
    for S in sides(G, 1.1, 1.3, 0, -.4): n = 3; [S.quad('lit', S.L * i / n + .08, S.L * (i + 1) / n - .08, dk + 3., dk + 3.85, .02) for i in range(n)]
    P += [turned(M, 'gran', [(.5, 0), (.5, 2.2), (.54, 2.2), (.54, 2.6), (.44, 2.6), (.44, 2.), (0, 2.)], (0, 2.2, dk + 2.1), None, 22), pipe(M, 'iron', [(0, -.4, dk + 4.2), (0, -.4, dk + 6.6)], .04)] + lantern(M, (0, -.4, dk + 6.), 1.)
    P += [at(turned(M, 'black', [(.26, -.1), (.42, -.09), (.44, 0), (.42, .09), (.26, .1), (.26, -.1)], (0, 0, 0), None, 18), (s * 2.35, y, 1.0), RY(90)) for s in (-1, 1) for y in (-2.4, 0, 2.4)]
    return P + G.out(M), 'Gotham: a tug', {'origin': (0, 0, 0)}, {'_none': 0, '_keep_origin': True}, {'dir': (1, -.8, .3)}


BUILDERS = {k: v for k, v in globals().items() if k.startswith('gt_') and callable(v)}
if __name__ == '__main__':
    C.run(BUILDERS)
