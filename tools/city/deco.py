"""Empire Beach's hotels: streamline deco in pastel stucco (src/beachPlan.js places them; the sand, the pier and the boats are in beach.py).
    .tools/blender.sh -b -t 3 --python tools/city/deco.py -- bd_flamingo bd_coral
Fronts face -Y (the game's +Z), origin = the middle at ground level. Every wall is swept along the building's outline, so corners really bend:
bands, window ribbons, the shade ledges they call eyebrows, racing stripes and neon all follow it. Names and signs are our own.
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import hills as Q
from hills import F, C, bake, flat, glow, pipe, turned, RX, RY, RZ, TAU, Matrix, Vector
from civic import ST, box, at
C.MAX_BYTES = 12 * 1024 * 1024
FN = os.path.join(HERE, 'fonts')
FONTS = {k: os.path.join(FN, f) for k, f in (('deco', 'PoiretOne-Regular.ttf'), ('script', 'Pacifico-Regular.ttf'), ('mono', 'Monoton-Regular.ttf'))}
FONT = lambda k: FONTS[k] if os.path.exists(FONTS[k]) else F.SANS
stucco = lambda n, c: (lambda: C.pbr('bd_' + n, asset='Concrete034', tint=c, mix=.95, rough=.8, normal=.3))
F.Lazy.MAKE.update({
    'white': stucco('white', (0.96, 0.95, 0.92)), 'pink': stucco('pink', (0.98, 0.73, 0.75)), 'mint': stucco('mint', (0.7, 0.93, 0.84)), 'sky': stucco('sky', (0.64, 0.85, 0.95)),
    'butter': stucco('butter', (0.99, 0.91, 0.68)), 'peach': stucco('peach', (0.99, 0.8, 0.65)), 'lilac': stucco('lilac', (0.83, 0.77, 0.95)), 'coral': stucco('coral', (0.97, 0.55, 0.47)),
    'aqua': stucco('aqua', (0.22, 0.7, 0.73)), 'navy': stucco('navy', (.06, .13, .30)), 'sand': stucco('sand', (0.93, 0.86, 0.74)), 'plum': stucco('plum', (.48, .16, .34)),
    'terr': lambda: C.pbr('bd_terrazzo', asset='Travertine009', tint=(.86, .80, .74), mix=.8, rough=.25, normal=.25), 'roofg': lambda: C.pbr('bd_gravel', asset='Concrete034', tint=(.55, .54, .52), mix=.7, rough=.95, normal=1.2),
    'frame': lambda: flat('bd_frame', (.86, .87, .86), .35, metal=.35), 'keel': lambda: flat('bd_steel', (.62, .64, .66), .25, metal=.9), 'pane': lambda: flat('clear_pane', (.55, .72, .76), .03, alpha=.30, ior=1.5),
    'room': lambda: glow('lat_window', (.30, .30, .31), (1.0, .80, .52), .5), 'roomd': lambda: glow('uni_pane_dim', (.17, .20, .23), (1.0, .8, .55), .05), 'lobby': lambda: glow('hill_room', (.72, .60, .46), (1.0, .76, .46), .6),
    'cur': lambda: flat('bd_curtain', (.90, .87, .80), .9), 'block': lambda: flat('bd_glassbrick', (.62, .80, .80), .12, metal=.1), 'dark': lambda: flat('bd_dark', (.05, .055, .06), .5, metal=.4),
    'npink': lambda: glow('neon_pink', (1., .36, .66), (1., .10, .50), 4), 'nteal': lambda: glow('neon_teal', (.35, .98, .92), (.05, .95, .85), 4), 'nblue': lambda: glow('neon_blue_globe', (.42, .62, 1.), (.10, .35, 1.), 4),
    'namber': lambda: glow('neon_amber', (1., .72, .30), (1., .50, .08), 4), 'nviolet': lambda: glow('neon_violet', (.78, .50, 1.), (.55, .15, 1.), 4), 'soffit': lambda: glow('warm_light', (.95, .87, .70), (1., .8, .5), 1.6),
    'canv': lambda: C.pbr('bd_canvas', asset='Fabric026', tint=(.95, .93, .88), mix=.9, rough=.85, normal=.5), 'cane': lambda: C.pbr('bd_cane', asset='Fabric026', tint=(.80, .62, .38), mix=.85, rough=.7, normal=.9),
    'brass': lambda: flat('bd_brass', (.80, .57, .22), .25, metal=1.), 'leaf': lambda: flat('planter_leaf', (.06, .2, .05), .5), 'leaf2': lambda: flat('shrub_leaf_lite', (.11, .27, .06), .55),
})
R = random.Random(4)


class Path:
    """the outline, front first (left corner to right corner seen from outside), then the right side, the back, the left side. s in metres"""
    def __init__(self, W, D, r, rb=.05):
        hw, y0, y1 = W / 2, -D / 2, D / 2; self.pts = []; self.W, self.D, self.r = W, D, r
        def arc(cx, cy, q, a): return [(cx + q * math.cos(math.radians(a + 90 * k / 10)), cy + q * math.sin(math.radians(a + 90 * k / 10))) for k in range(11)]
        self.pts = [(-hw + r, y0), (hw - r, y0)] + arc(hw - r, y0 + r, r, -90)[1:] + arc(hw - rb, y1 - rb, rb, 0) + arc(-hw + rb, y1 - rb, rb, 90) + arc(-hw + r, y0 + r, r, 180)
        self.s = [0]
        for a, b in zip(self.pts, self.pts[1:]): self.s.append(self.s[-1] + math.dist(a, b))
        self.L = self.s[-1]; self.front = (0, W - 2 * r); self.bend = math.pi / 2 * r; self.side = (W - 2 * r + self.bend, W - 2 * r + self.bend + D - r - rb)

    def at(self, s, o=0.0):
        s %= self.L; i = 0
        while i < len(self.s) - 2 and s > self.s[i + 1]: i += 1
        a, b = self.pts[i], self.pts[i + 1]; t = (s - self.s[i]) / max(1e-9, self.s[i + 1] - self.s[i]); tx, ty = b[0] - a[0], b[1] - a[1]; l = math.hypot(tx, ty) or 1
        nx, ny = ty / l, -tx / l
        if 0 < i < len(self.pts) - 2:                                     # on a bend the normal turns smoothly
            def n(j): c, d = self.pts[j], self.pts[j + 1]; m = math.dist(c, d) or 1; return (d[1] - c[1]) / m, -(d[0] - c[0]) / m
            p, q = n(i - 1), n(i + 1); e = (1 - t) * .5 if t < .5 else 0; g = (t - .5) if t > .5 else 0
            if abs(p[0] * nx + p[1] * ny) > .9: nx, ny = nx * (1 - e) + p[0] * e, ny * (1 - e) + p[1] * e
            if abs(q[0] * nx + q[1] * ny) > .9: nx, ny = nx * (1 - g) + q[0] * g, ny * (1 - g) + q[1] * g
            m = math.hypot(nx, ny); nx, ny = nx / m, ny / m
        return a[0] + tx * t + nx * o, a[1] + ty * t + ny * o

    def cuts(self, s0, s1):
        o = [s0]
        for k in (-1, 0, 1):
            for v in self.s:
                u = v + k * self.L
                if s0 + .02 < u < s1 - .02: o.append(u)
        return sorted(set(round(v, 4) for v in o)) + [s1]


class House:
    def __init__(self, W, D, r):
        self.M, self.P, self.p = F.Lazy(), [], Path(W, D, r)

    def run(self, m, s0, s1, z0, z1, out=0., inn=-.3, bev=.015, caps=True, z1i=None):
        """a piece of wall that follows the outline: from s0 to s1, z0 to z1, its face `out` proud and its back at `inn`"""
        p, b = self.p, min(bev, (z1 - z0) * .3, (out - inn) * .3); zi = z1 if z1i is None else z1i
        prof = [(inn, z0), (out - b, z0), (out, z0 + b), (out, z1 - b), (out - b, z1), (inn, zi)]
        rings = [[(*p.at(s, o), z) for o, z in prof] for s in p.cuts(s0, s1)]
        self.P.append(C.loft('run', rings, self.M[m], cap_start=caps, cap_end=caps, smooth=False, uv=.45))

    def tube(self, m, s0, s1, z, out, r=.022):
        cl = abs(s1 - s0 - self.p.L) < .01
        self.P.append(C.poly_tube('neon', [(*self.p.at(s, out), z) for s in self.p.cuts(s0, s1)[:-1 if cl else None]], r, self.M[m], closed=cl, sides=7))

    def sheet(self, m, s0, s1, z0, z1, o):
        self.P.append(C.loft('sheet', [[(*self.p.at(s, o), z0), (*self.p.at(s, o), z1)] for s in self.p.cuts(s0, s1)], self.M[m], closed=False, smooth=False, uv=.5))

    def window(self, s0, s1, z0, z1, n=2, seed=0, room=None, rows=2):
        """glass set back in the wall, its steel bars, a sill, curtains and the room behind"""
        q = random.Random(seed); lit = q.random() < .42; f = .045
        self.sheet(room or ('room' if lit else 'roomd'), s0, s1, z0, z1, -.62); self.sheet('pane', s0, s1, z0, z1, -.17)
        for s in (s0, s1): self.run('white', s - .01, s + .01, z0, z1, -.05, -.62, .002)
        for a, b in ((z0, z0 + f), (z1 - f, z1)): self.run('frame', s0, s1, a, b, -.13, -.21, .006)
        for k in range(1, rows): self.run('frame', s0, s1, z0 + (z1 - z0) * k / rows - f / 3, z0 + (z1 - z0) * k / rows + f / 3, -.14, -.20, .004)
        for k in range(n + 1): s = min(max(s0 + (s1 - s0) * k / n, s0 + f / 2), s1 - f / 2); self.run('frame', s - f / 2, s + f / 2, z0, z1, -.135, -.205, .005)
        if not room:
            for e in (0, 1):
                w = (s1 - s0) * q.uniform(.12, .3); a = s0 + .05 if e == 0 else s1 - .05 - w; m = max(4, int(w / .07))
                self.P.append(C.loft('cur', [[(*self.p.at(a + w * k / m, -.34 + .035 * (k % 2)), z) for z in (z0 + .03, z1 - .03)] for k in range(m + 1)], self.M['cur'], closed=False, uv=.5))
        self.run('white', s0 - .06, s1 + .06, z0 - .07, z0, .05, -.2, .012)

    def eyebrow(self, s0, s1, z, d=.62, m='white', neon=None):
        self.run(m, s0, s1, z, z + .13, d, -.1, .03); self.run(m, s0 + .04, s1 - .04, z - .06, z, d - .12, -.1, .015)
        if neon: self.tube(neon, s0 + .06, s1 - .06, z - .035, d - .06, .018)

    def roof(self, z, inset=.3, m='roofg'):
        ring = [(*self.p.at(s, -inset), z) for s in self.p.cuts(0, self.p.L)[:-1]]
        self.P.append(C.mesh_obj('roof', ring, [tuple(range(len(ring)))], self.M[m])); C.uv_box(self.P[-1], .25)


def text(H, body, size, m, loc, font='deco', depth=.03, rot=None, sp=1.0):
    o = F.letters(body, size, H.M[m], (0, 0, 0), font=FONT(font), depth=depth, bevel=.008, spacing=sp)
    H.P.append(at(o, loc, rot)); return o


def outline(H, body, size, m, loc, font='deco', r=.014, rot=None, sp=1.0):
    """the same letters as a bent glass tube"""
    import bpy
    cu = bpy.data.curves.new('neon', 'FONT'); cu.body = body; cu.font = bpy.data.fonts.load(FONT(font), check_existing=True); cu.size = size; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.fill_mode = 'NONE'; cu.bevel_depth = r; cu.bevel_resolution = 1; cu.resolution_u = 3; cu.space_character = sp
    ob = C.link(bpy.data.objects.new('neon', cu)); cu.materials.append(H.M[m]); H.P.append(at(ob, loc, (rot @ RX(90)) if rot is not None else RX(90)))


def plant(H, x, y, z, r=.32, h=.9, seed=1):
    M, P, q = H.M, H.P, random.Random(seed)
    P.append(turned(M, 'white', [(0, 0), (r * .7, 0), (r * .95, .28), (r, .46), (r * .92, .46), (r * .85, .40), (0, .40)], (x, y, z), None, 28))
    for i in range(26):
        a, l, t = q.uniform(0, TAU), q.uniform(.45, 1.) * h, q.uniform(.25, .95); w = .035 + .03 * q.random(); c, s = math.cos(a), math.sin(a)
        P.append(C.loft('leaf', [[(x + c * l * t * k * .8 - s * e * w * math.sin(math.pi * min(1, k + .08)), y + s * l * t * k * .8 + c * e * w * math.sin(math.pi * min(1, k + .08)), z + .4 + l * (k - .55 * t * k * k)) for e in (-1, 0, 1)] for k in (0, .25, .5, .75, 1)], M['leaf' if i % 3 else 'leaf2'], closed=False))


def cafe(H, x, y, z, seed=0, m='canv'):
    """a round table, two cane chairs, a parasol over them"""
    M, P = H.M, H.P
    P += [turned(M, 'keel', [(0, 0), (.22, 0), (.22, .02), (.03, .05), (.03, .70), (.1, .72), (0, .72)], (x, y, z), None, 24), turned(M, 'white', [(0, .72), (.36, .72), (.37, .735), (.36, .75), (0, .75)], (x, y, z), None, 32), turned(M, 'white', [(.02, .7), (.024, .7), (.024, 2.35), (0, 2.38)], (x, y, z), None, 12)]
    P += [at(p, (x, y, z)) for p in F.canopy(M, 1.25, 2.3, .38, [m, 'canv'], sides=8, scallop=.06)]
    for i, a in enumerate((25 + seed * 40, 205 + seed * 40)):
        T = Matrix.Translation(Vector((x, y, z))) @ RZ(a) @ Matrix.Translation(Vector((0, -.72, 0)))
        g = [turned(M, 'cane', [(0, .43), (.2, .43), (.215, .45), (.2, .47), (0, .47)], (0, 0, 0), None, 24)]
        for lx in (-.16, .16): g += [pipe(M, 'brass', [(lx, .15, .43), (lx * 1.1, .19, 0)], .013), pipe(M, 'brass', [(lx, -.15, 0), (lx, -.17, .45), (lx * .95, -.23, .88)], .013)]
        g.append(C.loft('back', [[(.19 * math.sin(b), -.2 - .05 * math.cos(b) - .03 * k, .58 + .1 * k) for b in [math.radians(-75 + 150 * j / 10) for j in range(11)]] for k in range(4)], M['cane'], closed=False, uv=.5)); C.solidify(g[-1], .014, 1)
        for o in g: o = C.apply_mods(o); o.data.transform(T); P.append(o)


def hotel(name, W, D, r, fl, body, trim, acc, neon, bay=3.4, crown='ziggurat', fin='mid', fs='deco', stripes=3, porch=1, ribbon=False, G=4.3, FH=3.35, label='HOTEL', seed=1, lobby=True):
    H = House(W, D, r); p, M, P = H.p, H.M, H.P; f0, f1 = p.front; Z = G + FH * fl; L = p.L; mid = (f0 + f1) / 2; b = p.bend
    # ---- the ground floor: a terrazzo base, glass across the front with the doors in the middle, glass brick on the bends
    H.run('terr', 0, L, 0, .55, .05, -.3, .02, False); H.run(trim, 0, L, G - .75, G - .1, .0, -.3, .02, False)
    span = f1 - f0; dw = 2.5; n = max(1, int((span / 2 - dw / 2 - .5) / 2.6)); g = (span / 2 - dw / 2 - .45) / n; ops = []
    for e in (-1, 1):
        for k in range(n): c = mid + e * (dw / 2 + .45 + g * (k + .5)); ops.append((c - g / 2 + .18, c + g / 2 - .18))
    ops.sort(); edge = f0
    for a, c in ops:
        if a > mid and edge < mid: H.run(body, edge, mid - dw / 2, .55, G - .75, 0, -.3); edge = mid + dw / 2
        H.run(body, edge, a, .55, G - .75, 0, -.3); H.window(a, c, .56, G - .76, 2, seed + int(a * 7), 'lobby', 3); edge = c
    H.run(body, edge, f1, .55, G - .75, 0, -.3)
    for s0 in (f1, L - b):                                              # glass brick round the corners
        if r > .8:
            H.sheet('room', s0 + .15, s0 + b - .15, .55, G - .75, -.34); nb = max(3, round((b - .3) / .3)); nz = round((G - 1.3) / .3); 
            for i in range(nb):
                for k in range(nz): u = s0 + .15 + (b - .3) * i / nb; h = (G - 1.3) / nz; H.run('block', u + .012, u + (b - .3) / nb - .012, .55 + k * h + .012, .55 + (k + 1) * h - .012, -.03, -.16, .02)
            for u in (s0, s0 + b - .15): H.run(body, u, u + .15, .55, G - .75, 0, -.3)
        else: H.run(body, s0, s0 + b, .55, G - .75, 0, -.3)
    H.run(body, f1 + b, L - b, .55, G - .75, 0, -.3)
    # doors: two leaves with round windows' worth of glass, a transom, long brass pulls
    x = 0; y = -D / 2
    P.append(box(M, 'lobby', (dw, .02, G - .8), (x, y + .62, (G - .75) / 2), 0))
    for s in (-1, 1):
        P += [box(M, 'frame', (.09, .16, G - .8), (s * (dw / 2 - .045), y + .16, (G - .8) / 2), .01), box(M, 'pane', (dw / 2 - .16, .012, 2.45), (s * dw / 4, y + .16, 1.36), 0), box(M, 'frame', (dw / 2 - .06, .05, .16), (s * dw / 4, y + .16, .1), .008), box(M, 'frame', (dw / 2 - .06, .05, .09), (s * dw / 4, y + .16, 2.6), .008), box(M, 'frame', (.07, .05, 2.5), (s * .045, y + .16, 1.35), .008)]
        P.append(pipe(M, 'brass', [(s * .16, y + .13, .75), (s * .16, y + .06, .8), (s * .16, y + .06, 1.75), (s * .16, y + .13, 1.8)], .018))
    P += [box(M, 'pane', (dw - .1, .012, G - 3.55), (x, y + .16, (G + 1.85) / 2), 0), box(M, 'frame', (dw, .12, .08), (x, y + .16, 2.7), .01)]
    # the marquee over the door, rounded, lit underneath, its edge in neon
    mw, md = min(span * .5, 6.6), 2.1; z = G - .62
    def dee(o, zz, k=1.): return [(mw / 2 * k * math.copysign(abs(math.cos(a)) ** .45, math.cos(a)), y + .1 - (md + o) * k * max(0, math.sin(a)) ** .6 - 0, zz) for a in [math.pi * i / 28 for i in range(29)]]
    P += [C.loft('marq', [dee(0, z), dee(.0, z + .34)], M[trim], cap_start=True, cap_end=True, smooth=False), C.loft('soff', [dee(-.18, z - .012, .95), dee(-.18, z + .01, .95)], M['soffit'], cap_start=True, smooth=False)]
    for dz in (.07, .27): P.append(C.poly_tube('edge', [(q[0] * 1.004, q[1] - .03, z + dz) for q in dee(0, 0)], .02, M[neon], closed=False, sides=7))
    text(H, name, min(.62, mw * 1.15 / max(4, len(name))), 'white', (0, y - md + .25, z + .66), fs, .05); outline(H, name, min(.62, mw * 1.15 / max(4, len(name))), neon, (0, y - md + .19, z + .66), fs, .011)
    # ---- the floors above
    for k in range(fl):
        a = G - .1 + FH * k; w0, w1 = a + .95, a + 2.62
        H.run(body, 0, L, a, w0, 0, -.3, .01, False); H.run(body, 0, L, w1, a + FH, 0, -.3, .01, False)
        m = max(2, round((span - (2.4 if fin == 'mid' else 0)) / bay)); W0 = []
        if fin == 'mid':
            hl = (span - 2.4) / 2; mm = max(1, m // 2); W0 = [(f0 + hl * (i + .5) / mm) for i in range(mm)] + [(f1 - hl * (i + .5) / mm) for i in range(mm)]; ww = min(hl / mm - .7, 2.9)
        else: W0 = [f0 + span * (i + .5) / m for i in range(m)]; ww = min(span / m - .7, 2.9)
        O = sorted((c - ww / 2, c + ww / 2, 3 if ww > 2 else 2) for c in W0)
        if ribbon: O = [(f0 + .4, mid - 1.5, max(3, round(span / 2.6))), (mid + 1.5, f1 - .4, max(3, round(span / 2.6)))] if fin == 'mid' else [(f0 + .4, f1 - .4, max(4, round(span / 1.3)))]
        if r > .8: O += [(f1 + .25, f1 + b - .25, 3), (L - b + .25, L - .25, 3)]
        sd = p.side[1] - p.side[0]; ns = max(1, int(sd / 4.4)); O += [(p.side[0] + sd * (i + .5) / ns - .7, p.side[0] + sd * (i + .5) / ns + .7, 2) for i in range(ns)]
        bs = p.side[1] + .1; bw = p.W - .2; nb = max(2, int(bw / 4)); O += [(bs + bw * (i + .5) / nb - .6, bs + bw * (i + .5) / nb + .6, 2) for i in range(nb)]
        ls = bs + bw + .1; O += [(ls + sd * (i + .5) / ns - .7, ls + sd * (i + .5) / ns + .7, 2) for i in range(ns)]; O.sort(); e = O[-1][1] - L
        for (s0, s1, nn) in O: H.run(body, e, s0, w0, w1, 0, -.3); H.window(s0, s1, w0, w1, nn, seed * 100 + k * 17 + int(s0 * 3)); e = s1
        # shade ledges: over the windows of the front, sweeping round the corners
        cs = f1 + b + .5 if r > .8 else f1 - .1; cw = -(b + .5) if r > .8 else f0 + .1
        if fin == 'mid': H.eyebrow(cw, mid - 1.35, w1 + .12, neon=neon if k % 2 == 0 else None); H.eyebrow(mid + 1.35, cs, w1 + .12, neon=neon if k % 2 == 0 else None)
        else: H.eyebrow(cw, cs, w1 + .12, neon=neon if k % 2 == 0 else None)
        for i in range(stripes if k == fl - 1 or stripes > 3 else 0): H.run(acc, cw, cs, a + .22 + i * .17, a + .30 + i * .17, .035, -.05, .012)
    # ---- the top: a parapet in steps, its cap, the roof with what stands on it
    H.run(body, 0, L, Z - .1, Z + .75, 0, -.28, .01, False); H.run(trim, 0, L, Z + .75, Z + .95, .09, -.36, .03, False); H.run(acc, 0, L, Z + .42, Z + .55, .04, -.05, .012, False); H.roof(Z + .02)
    top = Z + .95
    if crown == 'ziggurat':
        for i, (q, h) in enumerate(((.62, .75), (.42, .7), (.22, .7))): w = span * q; P.append(C.rbox('step', (w, .5, h), (0, y + .24, top + h / 2), M[body if i % 2 else trim], bev=.03, uv=.5)); top += h
    elif crown == 'arch':
        w = span * .5; P.append(C.loft('arch', [[(w / 2 * math.cos(a), yy, top + 2.3 * math.sin(a) ** .8) for a in [math.pi * i / 24 for i in range(25)]] for yy in (y, y + .5)], M[trim], cap_start=True, cap_end=True, smooth=False)); [P.append(C.poly_tube('ray', [(w * q / 2 * math.cos(a), y - .03, top + 2.3 * q * math.sin(a) ** .8) for a in [math.pi * i / 24 for i in range(25)]], .024, M[neon], closed=False, sides=7)) for q in (.9, .68, .46)]; top += 2.3
    elif crown == 'drum':
        P += [turned(M, body, [(0, 0), (2.5, 0), (2.5, 2.2), (2.3, 2.2), (0, 2.2)], (0, y + 3.0, top - .3), None, 48), turned(M, trim, [(0, 2.2), (2.75, 2.2), (2.8, 2.28), (2.75, 2.4), (1.7, 2.5), (1.7, 3.1), (0, 3.3)], (0, y + 3., top - .3), None, 48)]
        for dz in (.7, 1.1, 1.5): P.append(C.poly_tube('ring', [(2.53 * math.cos(a), y + 3 + 2.53 * math.sin(a), top - .3 + dz) for a in [TAU * i / 48 for i in range(48)]], .02, M[neon], closed=True, sides=7))
        top += 3
    elif crown == 'mast':
        P += [C.rbox('step', (span * .36, .6, 1.1), (0, y + .3, top + .55), M[trim], bev=.03, uv=.5), turned(M, 'keel', [(0, 0), (.09, 0), (.07, 3), (.03, 6.2), (0, 6.3)], (0, y + .5, top + 1), None, 18)]
        for i in range(4): P.append(turned(M, 'keel', [(0, 0), (.42 - i * .08, .02), (.42 - i * .08, .06), (0, .08)], (0, y + .5, top + 1.6 + i * .5), None, 24))
        top += 1.1
    # the fin up the middle with the upright sign, or at one end
    if fin:
        fx = 0 if fin == 'mid' else (span / 2 - .7) * (1 if fin == 'right' else -1); zt = top + (.9 if fin == 'mid' else 2.4)
        for i, (w, d, h) in enumerate(((1.9, .35, zt - .5), (1.25, .62, zt - .2), (.42, 1.25, zt))): P.append(C.rbox('fin', (w, d, h - G - .1), (fx, y - d / 2 + .06, (h + G + .1) / 2), M[(body, trim, acc)[i]], bev=.05, segs=3, uv=.5))
        ch = min(.95, (zt - G - 1.6) / len(label) * .92); zz = (zt + G) / 2 + ch * (len(label) - 1) / 2 + .1
        for i, c in enumerate(label):
            for s in (-1, 1): text(H, c, ch * .92, 'white', (fx + s * .215, y - .80, zz - i * ch), 'deco', .025, RZ(90 * s)); outline(H, c, ch * .92, neon, (fx + s * .262, y - .80, zz - i * ch), 'deco', .013, RZ(90 * s))
        P.append(C.poly_tube('edge', [(fx, y - 1.23, G + .25), (fx, y - 1.23, zt - .1)], .028, M[neon], closed=False, sides=8))
        for s in (-1, 1): P.append(C.poly_tube('edge', [(fx + s * .66, y - .52, G + .3), (fx + s * .66, y - .52, zt - .5)], .018, M[neon], closed=False, sides=7))
    # the rooftop: the lift house, air conditioners, a water tank, a rail
    P.append(C.rbox('lift', (3.4, 3, 2.5), (-span * .18, D * .18, Z + 1.27), M[body], bev=.03, uv=.5)); P.append(C.rbox('lcap', (3.7, 3.3, .16), (-span * .18, D * .18, Z + 2.6), M[trim], bev=.03, uv=.5)); P.append(box(M, 'dark', (.9, .04, 2.05), (-span * .18, D * .18 - 1.51, Z + 1.05), .01))
    for i in range(3):
        ax, ay = span * (.12 + .12 * i), D * .22
        P += [box(M, 'frame', (1.1, 1.0, .9), (ax, ay, Z + .55), .03), turned(M, 'dark', [(0, 0), (.4, 0), (.42, .05), (.36, .06), (0, .02)], (ax, ay, Z + 1.0), None, 24)]
        P += [box(M, 'dark', (1.0, .012, .03), (ax, ay - .506, Z + .25 + j * .09), 0) for j in range(7)]
    # ---- the porch: a terrazzo deck two steps up, rails of steel pipe, tables, plants
    if porch:
        pd = 2.9; x0, x1 = -W / 2 + .5, W / 2 - .5; gp = 1.7
        for s in (-1, 1):
            a, c = (x0, -gp) if s < 0 else (gp, x1); P.append(C.rbox('deck', (c - a, pd, .42), ((a + c) / 2, y - pd / 2, .21), M['terr'], bev=.03, uv=.4)); P.append(C.rbox('nose', (c - a + .08, .1, .1), ((a + c) / 2, y - pd, .40), M[trim], bev=.03, uv=.4))
            for zz in (.62, .87, 1.12): P.append(pipe(M, 'keel', [(-s * -gp if 0 else (gp * s), y - pd + .12, zz), ((x1 - .12) * s, y - pd + .12, zz), ((x1 - .12) * s, y - .1, zz)], .021))
            m2 = max(2, int((c - a) / 1.5))
            for i in range(m2 + 1): P.append(turned(M, 'keel', [(0, .42), (.03, .42), (.024, 1.14), (.034, 1.17), (0, 1.2)], (s * (gp + (x1 - .12 - gp) * i / m2), y - pd + .12, 0), None, 12))
            nt = max(1, int((c - a) / 2.9))
            for i in range(nt): cafe(H, s * (gp + .5 + (x1 - gp - .5) * (i + .5) / nt), y - pd / 2 - .1, .42, i + (s > 0), acc_cloth(H, acc))
            plant(H, s * (gp + .32), y - .5, .42, .3, 1.15, seed + s + 3); plant(H, s * (x1 - .55), y - .55, .42, .28, .9, seed + s + 9)
        for i in range(2): P.append(C.rbox('st', (2 * gp + .02, pd - i * .42, .14), (0, y - (pd - i * .42) / 2, .07 + i * .14), M['terr'], bev=.02, uv=.4))
    o = bake([q for q in P if q] + ST.build(M)); ST.by.clear()
    return o, name.title() + ', a deco hotel', {'origin': (0, 0, 0)}, {'_keep_origin': True, '_keep_z': True}, {'dir': (-.45, -1., .28), 'zoom': 1.0}


def acc_cloth(H, acc):
    k = 'cl_' + acc
    if k not in F.Lazy.MAKE:
        c = {'coral': (.93, .33, .26), 'aqua': (.10, .58, .60), 'navy': (.08, .16, .36), 'pink': (.94, .48, .55), 'plum': (.50, .16, .36), 'mint': (.40, .78, .64), 'butter': (.96, .80, .38), 'sky': (.38, .68, .86), 'white': (.93, .91, .86), 'lilac': (.66, .55, .85), 'peach': (.96, .60, .36), 'sand': (.85, .74, .58)}[acc]
        F.Lazy.MAKE[k] = lambda: C.pbr('bd_canvas_' + acc, asset='Fabric026', tint=c, mix=.95, rough=.85, normal=.5)
    return k


def tower(W, D, n, body, acc, r, seed, wave=0.):
    """a condo tower seen from the beach: every floor a glass band behind a white balcony that bends round the corners"""
    H = House(W, D, r); p, M, P = H.p, H.M, H.P; L = p.L; q = random.Random(seed); fh = 3.2
    H.run('terr', 0, L, 0, 5, 0, -.3, .02, False)
    for k in range(n):
        a = 5 + k * fh; o = 1.5 + wave * math.sin(k * .55)
        H.sheet('roomd', 0, L, a + .25, a + fh, -.05)
        m = int(L / 3.1)
        for i in range(m):
            s = L * i / m
            if q.random() < .30: H.sheet('room', s + .1, s + L / m - .1, a + .3, a + fh - .08, -.02)
            H.run('frame', s - .05, s + .05, a + .25, a + fh, .05, -.05, .008)
            if i % 4 == 0: H.run(body, s - .14, s + .14, a, a + fh, o - .12, -.05, .02)
        H.run(body, 0, L, a - .02, a + .24, o, -.1, .03, False); H.sheet('pane', 0, L, a + .26, a + 1.25, o - .08); H.run('frame', 0, L, a + 1.25, a + 1.31, o - .04, o - .12, .008, False)
    Z = 5 + n * fh; H.run(body, 0, L, Z, Z + 1.3, 1.4, -.3, .04, False); H.run(acc, 0, L, Z + .4, Z + .7, 1.46, 1.3, .02, False); H.roof(Z + .3, -1.2)
    P.append(C.rbox('top', (W * .5, D * .45, 4.4), (0, 0, Z + 2.4), M[body], bev=.05, uv=.4)); P.append(turned(M, 'keel', [(0, 0), (.12, 0), (.04, 9), (0, 9)], (W * .1, 0, Z + 4.5), None, 12))
    o = bake([x for x in P if x] + ST.build(M)); ST.by.clear()
    return o, 'condo tower', {'origin': (0, 0, 0)}, {'_keep_origin': True, '_keep_z': True}, {'dir': (-.5, -1., .1), 'zoom': 1.0}


B = {
    'bd_flamingo': lambda: hotel('THE FLAMINGO', 28, 22, 3.2, 4, 'pink', 'white', 'coral', 'npink', crown='ziggurat', fin='mid', seed=1, stripes=3, label='FLAMINGO'),
    'bd_lagoon': lambda: hotel('LAGOON', 18, 18, 2.6, 3, 'mint', 'white', 'aqua', 'nteal', crown='arch', fin=None, seed=2, ribbon=True),
    'bd_marquise': lambda: hotel('MARQUISE', 22, 20, .3, 5, 'white', 'butter', 'navy', 'nblue', crown='mast', fin='mid', seed=3),
    'bd_coral': lambda: hotel('CORAL COURT', 20.8, 18, 2.2, 3, 'peach', 'white', 'coral', 'namber', crown='ziggurat', fin='right', seed=4, label='CORAL'),
    'bd_seaglass': lambda: hotel('SEAGLASS', 18.8, 19, 3, 4, 'sky', 'white', 'navy', 'nteal', crown='drum', fin=None, seed=5, ribbon=True, stripes=4),
    'bd_moonray': lambda: hotel('MOONRAY', 24, 20, 2.6, 4, 'lilac', 'white', 'plum', 'nviolet', crown='arch', fin='mid', seed=6, label='MOONRAY'),
    'bd_albatross': lambda: hotel('ALBATROSS', 18.8, 18, 2.4, 6, 'white', 'sky', 'aqua', 'nblue', crown='mast', fin='left', seed=7, ribbon=True),
    'bd_royale': lambda: hotel('PALM ROYALE', 24, 20, .3, 3, 'butter', 'white', 'aqua', 'nteal', crown='ziggurat', fin='mid', seed=8, label='ROYALE', G=4.7),
    'bd_tangerine': lambda: hotel('TANGERINE', 18, 18, 3, 3, 'coral', 'white', 'butter', 'namber', crown='drum', fin=None, seed=9, stripes=4),
    'bd_meridian': lambda: hotel('MERIDIAN', 24, 20, 2.8, 5, 'mint', 'white', 'navy', 'nteal', crown='mast', fin='right', seed=10, ribbon=True, label='MERIDIAN'),
    'bd_sunset': lambda: hotel('SUNSET CLUB', 20.8, 18, 2, 3, 'pink', 'butter', 'plum', 'npink', crown='arch', fin='mid', seed=11, label='CLUB', fs='deco'),
    'bd_pelican': lambda: hotel('PELICAN', 18.8, 18, .3, 4, 'sand', 'white', 'coral', 'namber', crown='ziggurat', fin='left', seed=12, label='PELICAN'),
    'bd_starfish': lambda: hotel('STARFISH', 18, 18, 2.6, 3, 'sky', 'butter', 'coral', 'npink', crown='drum', fin=None, seed=13),
    'bd_scoops': lambda: hotel('SCOOPS', 14, 13, 2.8, 1, 'white', 'pink', 'mint', 'npink', crown='drum', fin=None, seed=14, label='ICE', FH=3.0),
    'bd_tower_a': lambda: tower(26, 20, 22, 'white', 'aqua', 5, 1, .35), 'bd_tower_b': lambda: tower(34, 16, 16, 'white', 'coral', 7.5, 2), 'bd_tower_c': lambda: tower(20, 20, 28, 'white', 'navy', 9.5, 3, .55),
}
if __name__ == '__main__':
    F.C.run(B)
