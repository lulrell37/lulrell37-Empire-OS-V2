"""What Gotham wears and carries (src/harness.js hangs it, src/gothamPlay.js says on whom): the family's cowls, the crews' masks, each rogue's own head, and what
gets swung in an alley. All of it our own. Heads are drawn straight in the body's bind pose (game axes: x its left, y up, z the way it faces).
    .tools/blender.sh -b -t 3 --python tools/city/gotham_gear.py -- hw_g_cowl ...
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '..', 'interiors'))
import harness as H
from harness import K, F, C, at, box, turned, pipe, RX, RY, RZ, TAU, Vector, Matrix, flat, glow, limb, hilt, Lz
import bpy, bmesh
F.Lazy.MAKE.update({
    'cloth': lambda: C.pbr('hw_hood', asset='Fabric026', tint=(.6, .6, .6), mix=.95, rough=.95, normal=.9), 'lens': lambda: glow('hw_lens', (.80, .84, .86), (.8, .9, 1.), .5), 'hole': lambda: flat('hw_dark', (.006, .006, .007), .9),
    'glass': lambda: flat('clear_dome', (.62, .80, .90), .06, alpha=.24, ior=1.4), 'frost': lambda: glow('hw_frost', (.5, .8, 1.), (.25, .7, 1.), 1.6), 'bone': lambda: C.pbr('hw_mask', asset='Leather026', tint=(.62, .59, .52), mix=.95, rough=.5, normal=.4),
    'redc': lambda: flat('hw_paint_red', (.30, .012, .012), .6), 'leaf': lambda: flat('hw_leaf', (.035, .13, .035), .6), 'petal': lambda: flat('hw_petal', (.42, .30, .46), .55), 'straw': lambda: C.pbr('hw_straw', asset='Fabric048', tint=(.42, .31, .15), mix=.8, rough=.9, normal=1.),
    'black': lambda: C.pbr('hw_blackleather', asset='Leather026', tint=(.016, .016, .018), mix=.95, rough=.55, normal=.7), 'pipe': lambda: C.pbr('hw_pipe', asset='Metal032', tint=(.16, .15, .14), mix=.8, rough=.6, metal=.8, normal=.8), 'gold': lambda: flat('hw_gold', (.60, .40, .12), .3, metal=.95), 'bottle': lambda: flat('hw_bottle', (.03, .10, .04), .1, alpha=.85),
})
ZC = -.085
HEAD = [(1.46, .066, -.020, -.150), (1.52, .060, -.020, -.150), (1.56, .066, .012, -.154), (1.60, .085, .022, -.168), (1.64, .091, .018, -.190), (1.68, .089, .012, -.196), (1.72, .080, .002, -.182), (1.75, .060, -.020, -.158), (1.768, .034, -.048, -.126), (1.776, .003, -.082, -.090)]
cv = lambda x, y, z: (x, -z, y)


def on(y, a, off=.009):
    """a point on the skull at height y, a radians round from the nose toward its left"""
    T = HEAD; y = max(T[0][0], min(T[-1][0], y)); p, q = next((p, q) for p, q in zip(T, T[1:]) if p[0] <= y <= q[0]); t = (y - p[0]) / (q[0] - p[0]); w, f, b = [m + (n - m) * t for m, n in zip(p[1:], q[1:])]; up = off * .8 * max(0, (y - 1.70) / .076) ** 1.5
    c, s = math.cos(a), math.sin(a); return Vector(((w + off) * s, y + up, ZC + ((f + off - ZC) if c > 0 else (ZC - b + off)) * c))


def skull(M, m, y0=1.50, y1=1.776, off=.009, cut=None, n=72, k=44, wob=0, thick=.003):
    """a close hood of cloth over the head; cut(p) true = no cloth there (the face, the eyes)"""
    b = bmesh.new(); R = []
    for i in range(k + 1):
        y = y0 + (y1 - y0) * (1 - (1 - i / k) ** 1.25); R.append([])
        for j in range(n):
            a = TAU * j / n; p = on(y, a, off + (wob * (K.noise.noise(Vector((math.sin(a) * 3, math.cos(a) * 3, y * 26))) + .3) if wob else 0)); 
            if not wob and p.z > -.05 and 1.640 < y < 1.664: p.z += .005 * math.sin((y - 1.640) / .024 * math.pi)        # the brow
            R[-1].append(b.verts.new(cv(*p)))
    for i in range(k):
        for j in range(n): b.faces.new((R[i][j], R[i][(j + 1) % n], R[i + 1][(j + 1) % n], R[i + 1][j]))
    b.faces.new(R[-1])
    if cut:
        bad = [f for f in b.faces if cut(Vector((f.calc_center_median().x, f.calc_center_median().z, -f.calc_center_median().y)))]; bmesh.ops.delete(b, geom=bad, context='FACES')
        rim = [v for v in b.verts if v.is_valid and any(e.is_boundary for e in v.link_edges) and v.co.z > y0 + .004]
        for _ in range(5): bmesh.ops.smooth_vert(b, verts=rim, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    me = bpy.data.meshes.new('sk'); b.to_mesh(me); b.free(); o = bpy.data.objects.new('sk', me); bpy.context.scene.collection.objects.link(o); me.materials.append(M[m]); [setattr(p, 'use_smooth', True) for p in me.polygons]
    C.uv_box(o, .25)
    C.solidify(o, thick); return C.apply_mods(o)


def disc(M, m, y, a, rx, ry, lift=.012, n=22, dome=.003, tilt=0):
    """a round thing lying on the face: a lens, a button, a hole"""
    c = on(y, a, lift); rows = [[c + (on(y, a, lift + dome) - c)]]
    b = bmesh.new(); mid = b.verts.new(cv(*on(y, a, lift + dome))); ring = []
    for k in (0.55, 1.0):
        L = []
        for i in range(n):
            t = TAU * i / n; u, v = math.cos(t) * rx * k, math.sin(t) * ry * k; u, v = u * math.cos(tilt) - v * math.sin(tilt), u * math.sin(tilt) + v * math.cos(tilt); L.append(b.verts.new(cv(*on(y + v, a + u / .095, lift + dome * (1 - k * k)))))
        ring.append(L)
    for i in range(n): b.faces.new((mid, ring[0][i], ring[0][(i + 1) % n])); b.faces.new((ring[0][i], ring[1][i], ring[1][(i + 1) % n], ring[0][(i + 1) % n]))
    me = bpy.data.meshes.new('ds'); b.to_mesh(me); b.free(); o = bpy.data.objects.new('ds', me); bpy.context.scene.collection.objects.link(o); me.materials.append(M[m]); [setattr(p, 'use_smooth', True) for p in me.polygons]; return o


def line(M, m, pts, r=.0016, lift=.0125): return C.tube('ln', [cv(*on(y, a, lift)) for y, a in pts], radius=r, mat=M[m], res=5, bevel_res=2)
def stitch(M, m, pts, r=.0013, w=.007, lift=.0125):
    out = [line(M, m, pts, r, lift)]
    for (y0, a0), (y1, a1) in zip(pts, pts[1:]):
        d = Vector((y1 - y0, (a1 - a0) * .095)).normalized()
        for u in (.25, .75): y, a = y0 + (y1 - y0) * u, a0 + (a1 - a0) * u; out.append(line(M, m, [(y - d.y * w, a + d.x * w / .095), (y + d.y * w, a - d.x * w / .095)], r, lift + .001))
    return out


def ear(M, m, s, h, w=.026, x=.056, z=-.085, lean=.10, bend=0):
    """a pointed ear, hollow in front"""
    y0 = 1.728; sec = []
    for u in (0, .15, .35, .55, .75, .9, 1.):
        k = (1 - u) ** .8 * w + .0012; cx, cy, cz = x + lean * h * u + bend * u * u * .03, y0 + (h + .03) * u, z - .10 * h * u
        sec.append([cv(s * (cx + k * math.sin(t)), cy, cz + k * .62 * math.cos(t) - (.30 * k * max(0, math.cos(t)) ** 3)) for t in [TAU * i / 20 for i in range(20)]])
    return C.loft('ear', sec, M[m], cap_end=True)


face = lambda top=1.612, wide=.058: (lambda p: p.z > -.035 and p.y < top - .010 * (1 - min(1, abs(p.x) / .02)) * -1 and p.y > 1.535 and abs(p.x) < wide - .20 * max(0, 1.575 - p.y))
eyes = lambda p: p.z > -.03 and abs(p.y - 1.636) < .013 and abs(p.x) < .062
A_ = {'dir': (-.45, -1, .12)}


def hw_g_cowl(): M = Lz(); return K.done([skull(M, 'cloth', cut=face())] + [ear(M, 'cloth', s, .085) for s in (-1, 1)] + [disc(M, 'lens', 1.6365, s * .37, .0165, .0068, .0115, tilt=s * .16) for s in (-1, 1)], 'a cowl with ears', **A_)
def hw_g_cowl2(): M = Lz(); return K.done([skull(M, 'cloth', cut=face(1.606, .054))] + [ear(M, 'cloth', s, .050, .021, .052, lean=.02) for s in (-1, 1)] + [disc(M, 'lens', 1.6365, s * .37, .0165, .0085, .0115, tilt=s * .22) for s in (-1, 1)], 'a lighter cowl', **A_)
def hw_g_cat():
    M = Lz(); P = [skull(M, 'cloth', cut=face(1.620, .060), off=.007)] + [ear(M, 'cloth', s, .032, .024, .058, lean=.22) for s in (-1, 1)]
    for s in (-1, 1): P += [at(turned(M, 'trim', [(.024, -.006), (.028, -.004), (.029, .008), (.026, .012), (.0235, .010), (.0235, -.006)], (0, 0, 0), None, 28), cv(*on(1.688, s * .37, .012)), RX(90 - 14) @ RY(s * 0)), at(turned(M, 'redc', [(0, .009), (.012, .008), (.0236, .004)], (0, 0, 0), None, 28), cv(*on(1.688, s * .37, .012)), RX(90 - 14))]
    return K.done(P + [line(M, 'black', [(1.688 + .003 * math.cos(a), a) for a in [.72 + (TAU - 1.44) * i / 30 for i in range(31)]], .006, .011)], "a burglar's cowl and goggles", **A_)
def hw_g_domino():
    M = Lz(); o = skull(M, 'cloth', 1.606, 1.672, .0055, cut=lambda p: p.z < -.052 or p.y < 1.611 + .016 * max(0, 1 - abs(p.x) / .017) or p.y > 1.659 + .10 * abs(p.x) - .008 * max(0, 1 - abs(p.x) / .014), n=120, k=26, thick=.002)
    return K.done([o] + [disc(M, 'lens', 1.6355, s * .37, .0155, .0068, .0078, tilt=s * .14) for s in (-1, 1)], 'a domino mask', **A_)
def hw_g_robin():
    M = Lz(); P = [skull(M, 'cloth', 1.46, off=.020, cut=lambda p: p.z > -.045 and p.y < 1.700 and abs(p.x) < .082, wob=.004)]; return K.done(P + [disc(M, 'black', 1.6355, s * .40, .027, .0135, .0065, tilt=s * .12) for s in (-1, 1)] + [disc(M, 'black', 1.633, 0, .014, .007, .0060)] + [disc(M, 'lens', 1.6355, s * .37, .0145, .0062, .0092, tilt=s * .14) for s in (-1, 1)], 'a hood and mask', **A_)


# ---------------------------------------------------------------- the crews
# ---- his own (owner, 2026-12-24): a plain black cap over his hair, black glasses, and a half-face gas mask that sits under them so all three go on together
F.Lazy.MAKE.update({'mecap': lambda: C.pbr('hw_me_cap', asset='Fabric069', tint=(.045, .045, .048), mix=.96, rough=.95, normal=1.), 'melens': lambda: flat('hw_me_lens', (.008, .008, .010), .07), 'meframe': lambda: flat('hw_me_frame', (.014, .014, .015), .38),
                    'merub': lambda: C.pbr('hw_me_rubber', asset='Leather026', tint=(.040, .040, .042), mix=.95, rough=.8, rough_bias=.2, normal=.5), 'mecan': lambda: flat('hw_me_can', (.030, .031, .032), .52), 'meband': lambda: C.pbr('hw_me_band', asset='Fabric030', tint=(.05, .05, .05), mix=.95, rough=.95)})
def sheetof(M, m, rows, thick=.003, bev=0):
    o = C.loft('sh', [[cv(*p) for p in r] for r in rows], M[m], closed=False, smooth=True); C.uv_box(o, .2); C.solidify(o, thick); return C.apply_mods(o)
def hw_g_me_cap():
    M = Lz(); P = []; edge = lambda a: 1.692 - .012 * math.cos(a); TOP = 1.806
    def cap(a, u):                                    # a dome: up the sides, over, to the button
        e = on(1.690, a, .022); t = u * math.pi / 2; k = max(0, math.cos(t)) ** .80; y0 = edge(a); n = .010 * K.noise.noise(Vector((math.sin(a) * 4, math.cos(a) * 4, u * 5))) * math.sin(math.pi * u); return Vector((e.x * (k + n), y0 + (TOP - y0) * math.sin(t) ** .92, ZC - .004 + (e.z - ZC + .004) * (k + n)))
    o = C.loft('cap', [[cv(*cap(TAU * j / 96, i / 26)) for j in range(97)] for i in range(27)], M['mecap'], closed=False, cap_end=True); C.uv_box(o, .2); C.solidify(o, .0022); P.append(C.apply_mods(o))
    for k in range(6): P.append(C.tube('sm', [cv(*(cap(TAU * k / 6, u / 14) + (cap(TAU * k / 6, u / 14) - Vector((0, 1.69, ZC))).normalized() * .0006)) for u in range(15)], radius=.0011, mat=M['mecap'], res=4, bevel_res=1))
    P += [C.tube('ed', [cv(*cap(TAU * j / 60, 0)) for j in range(60)], radius=.0022, mat=M['mecap'], res=2, bevel_res=2, closed=True)]
    top = cap(0, 1); b = C.lathe('bt', [(0, .0055), (.005, .0048), (.0078, .002), (.0078, -.002)], 24, M['mecap']); b.data.transform(Matrix.Translation(cv(0, top.y + .0005, -.085))); P.append(b)
    for k in range(6):                                # eyelets
        a = TAU * (k + .5) / 6; p, q = cap(a, .52), cap(a, .54); d = (p - Vector((0, 1.70, ZC))).normalized(); P.append(C.tube('ey', [cv(*(p + d * .0008 + Vector((math.cos(a), 0, -math.sin(a))) * .0034 * math.cos(t) + (q - p).normalized() * .0034 * math.sin(t))) for t in [TAU * i / 12 for i in range(12)]], radius=.0009, mat=M['mecap'], res=2, bevel_res=1, closed=True))
    R = []                                            # the bill: curved across, dipping a little to the front
    for i in range(41):
        w = -1 + 2 * i / 40; a = w * 1.08; root = cap(a, .012); out = (1 - abs(w) ** 2.6) ** .62 if abs(w) < 1 else 0; R.append([root + Vector((math.sin(a) * .012 * k * out, (-.013 * k * k - .004 * k - .016 * w * w * k) * out, .074 * out * k)) for k in [j / 10 for j in range(11)]])
    P.append(sheetof(M, 'mecap', R, .0034)); [P.append(C.tube('st', [cv(*(r[j] + Vector((0, .0022, 0)))) for r in R[4:-4]], radius=.0005, mat=M['meband'], res=2, bevel_res=1)) for j in (3, 5, 7, 9)]
    return K.done(P, 'a black baseball cap', **A_)
def hw_g_me_glasses():
    M = Lz(); P = []; Y0 = 1.6385; base = lambda y, a, l: Vector(((.0915 + l * .55) * math.sin(a), y, ZC + (.103 + l) * math.cos(a) + .06 * (y - Y0)))
    for s in (-1, 1):
        def lens(t, k, lift): c, q = math.cos(t), math.sin(t); u = .0300 * k * math.copysign(abs(c) ** .72, c); v = .0185 * k * math.copysign(abs(q) ** .72, q) * (1 + .10 * c); return base(Y0 + v, s * (.375 + u / .100), lift)
        rows = [[(lambda A, B, q: A.lerp(B, q) + Vector((0, 0, .0016 * (1 - (2 * q - 1) ** 2))))(lens(math.pi - t, 1, .0245), lens(t, 1, .0245), i / 20) for i in range(21)] for t in [-1.50 + 3.0 * j / 28 for j in range(29)]]
        o = C.loft('ls', [[cv(*p) for p in r] for r in rows], M['melens'], closed=False); P.append(o)
        P.append(C.tube('fr', [cv(*lens(TAU * j / 48, 1.02, .0245)) for j in range(48)], radius=.0026, mat=M['meframe'], res=2, bevel_res=3, closed=True))
        T = [base(Y0 + .008 - .004 * u, s * (.70 + 1.05 * u), .0235 - .008 * u) for u in [i / 12 for i in range(13)]]; T += [T[-1] + Vector((0, -.010, -.010)), T[-1] + Vector((0, -.026, -.016))]
        o = C.loft('tm', [[cv(p.x, p.y + h * (.0052 - .0018 * i / 14), p.z) for h in (-1, 0, 1)] for i, p in enumerate(T)], M['meframe'], closed=False); C.solidify(o, .0030); P.append(C.apply_mods(o))
        P.append(C.tube('np', [cv(*base(Y0 - .003, s * .085, .023)), cv(*base(Y0 - .010, s * .105, .014))], radius=.0020, mat=M['meframe'], res=3, bevel_res=2))
    P.append(C.tube('br', [cv(*base(Y0 + .007 + .002 * math.cos(a * 12), a, .0255)) for a in (-.09, -.045, 0, .045, .09)], radius=.0028, mat=M['meframe'], res=4, bevel_res=3)); return K.done(P, 'black glasses', **A_)
def se(hw, hh, n=4.5, N=48): return [(hw * math.copysign(abs(math.cos(t)) ** (2 / n), math.cos(t)), hh * math.copysign(abs(math.sin(t)) ** (2 / n), math.sin(t))) for t in [TAU * i / N for i in range(N)]]
def hw_g_me_gas():
    """his own mask, from his picture (2026-12-24): a peaked rubber face, a raised panel down the nose to a round valve, two plastic arms bowed round it, and a big boxy
    cartridge on each side with a window in its end; straps with their tails left loose"""
    M = Lz(); P = []; AM = 1.02; W3 = lambda *p: cv(*p)
    top = lambda a: 1.6235 - .043 * (1 - math.exp(-(a / .34) ** 2)); bot = lambda a: 1.520 + .030 * (abs(a) / AM) ** 2
    def sf(a, y, ex=0): snout = math.exp(-(a / .36) ** 2) * math.exp(-((y - 1.558) / .036) ** 2); return on(y, a, .0185 + .020 * snout + .011 * math.exp(-(a / .17) ** 2) * max(0, min(1, (y - 1.53) / .09)) + ex)
    def sh(a, u, ex=0): e = min(1, 4 * min(u, 1 - u)); e2 = min(1, 5 * (1 - abs(a) / AM)); return sf(a, bot(a) + (top(a) - bot(a)) * u, ex - .006 * (1 - min(e, e2)))
    P.append(sheetof(M, 'merub', [[sh(-AM + 2 * AM * i / 64, j / 30) for i in range(65)] for j in range(31)], .0030))
    rim = [sh(-AM + 2 * AM * i / 40, 0) for i in range(41)] + [sh(AM, j / 8) for j in range(1, 8)] + [sh(AM - 2 * AM * i / 40, 1) for i in range(41)] + [sh(-AM, 1 - j / 8) for j in range(1, 8)]; P.append(C.tube('rm', [cv(*p) for p in rim], radius=.0028, mat=M['merub'], res=2, bevel_res=3, closed=True))
    pan = [(1.6100, .055), (1.6085, .075), (1.6000, .115), (1.5900, .165), (1.5815, .205)]                       # the panel down the nose, proud of the rubber, and the bead round it
    P.append(sheetof(M, 'mecan', [[sf(w * (-1 + i / 6), y, .0032 - .0008 * abs(-1 + i / 6)) for i in range(13)] for y, w in pan], .0030))
    out = [sf(-w * 1.12, y, .0022) for y, w in pan[::-1]] + [sf(w * 1.12, y, .0022) for y, w in pan]; P.append(C.tube('pb', [cv(*p) for p in out], radius=.0013, mat=M['merub'], res=4, bevel_res=2, smooth_path=False))
    def fr(c, d): d = Vector(d).normalized(); u = (Vector((0, 1, 0)) - d * d.y).normalized(); return Vector(c), d, u, u.cross(d)
    def body(F_, prof, m, N=48, start=False, end=True, sm=True):          # rounded boxes along an axis: (how far out, half across, half high, squareness)
        c, d, u, v = F_; o = C.loft('cb', [[cv(*(c + d * t + v * p + u * q)) for p, q in se(hw, hh, n, N)] for t, hw, hh, n in prof], M[m], cap_start=start, cap_end=end, smooth=sm); P.append(o); return o
    def turn(prof, F_, m, n=48): o = C.lathe('tn', prof, n, M[m]); o.data.transform(Matrix.Translation(cv(*F_[0])) @ Vector(cv(*F_[1])).to_track_quat('Z', 'Y').to_matrix().to_4x4()); P.append(o)
    V_ = fr(sf(0, 1.5560, -.001), (0, -.16, 1)); body(V_, [(-.010, .0215, .0225, 5), (.0025, .0215, .0225, 5), (.0040, .0206, .0216, 5), (.0043, .0190, .0200, 5)], 'merub')                                  # the valve
    turn([(.0188, .003), (.0188, .0078), (.0182, .0086), (.0172, .0086), (.0168, .0078), (.0168, .0052), (.0160, .0050), (.0156, .0076), (.0148, .0084), (0, .0086)], V_, 'mecan')
    for t in range(4):
        a = TAU * (t + .5) / 4; c, d, u, v = V_; q = c + d * .0082 + (v * math.cos(a) + u * math.sin(a)) * .0168; b = C.rbox('cl', (.0050, .0022, .0026), (0, 0, 0), M['mecan'], .0005, 2)
        b.data.transform(Matrix.Translation(cv(*q)) @ Matrix((Vector(cv(*(v * math.cos(a) + u * math.sin(a)))), Vector(cv(*(u * math.cos(a) - v * math.sin(a)))), Vector(cv(*d)))).transposed().to_4x4()); P.append(b)
    def ribbon(pts, w, m, th=.0018):                                      # pts: (point, across) -> a flat strip
        P.append(sheetof(M, m, [[p + a * h * w / 2 for h in (-1, -.5, 0, .5, 1)] for p, a in pts], th))
    def path(L, ex, n=28):                                                # (a, y) corners -> a smooth line laid over the face
        R = []; m = len(L) - 1
        for i in range(n + 1):
            t = i / n * m; j = min(int(t), m - 1); f = t - j; p0, p1, p2, p3 = [L[max(0, min(m, j + e))] for e in (-1, 0, 1, 2)]; R.append([.5 * (2 * p1[q] + (p2[q] - p0[q]) * f + (2 * p0[q] - 5 * p1[q] + 4 * p2[q] - p3[q]) * f * f + (3 * p1[q] - p0[q] - 3 * p2[q] + p3[q]) * f ** 3) for q in (0, 1)])
        S = [sf(a, y, ex) for a, y in R]; O = []
        for i, p in enumerate(S): t = (S[min(n, i + 1)] - S[max(0, i - 1)]).normalized(); N = (p - Vector((0, p.y, ZC))).normalized(); O.append((p, N.cross(t).normalized()))
        return O
    def buckle(p, along, face, w, m='mecan'):                            # a ladder buckle: a frame and two bars
        along = along.normalized(); face = (face - along * face.dot(along)).normalized(); ac = face.cross(along); R = Matrix((Vector(cv(*ac)), Vector(cv(*along)), Vector(cv(*face)))).transposed().to_4x4()
        for sz, at_ in (((w + .006, .0028, .0032), (0, -.0075, 0)), ((w + .006, .0028, .0032), (0, .0075, 0)), ((w + .006, .0024, .0030), (0, .0005, .0008)), ((.0028, .0175, .0032), (-(w + .0035) / 2, 0, 0)), ((.0028, .0175, .0032), ((w + .0035) / 2, 0, 0))): b = C.rbox('bk', sz, (0, 0, 0), M[m], .0006, 2); b.data.transform(Matrix.Translation(cv(*p)) @ R @ Matrix.Translation(at_)); P.append(b)
    for s in (-1, 1):
        Y = path([(s * .70, 1.6135), (s * .56, 1.6075), (s * .40, 1.5960), (s * .305, 1.5780), (s * .290, 1.5580), (s * .32, 1.5400), (s * .46, 1.5230), (s * .66, 1.5130), (s * .84, 1.5090)], .0050, 40); ribbon(Y, .0085, 'mecan', .0034)           # the arm that bows round the valve
        q = Y[11][0]; N = (q - Vector((0, q.y, ZC))).normalized(); turn([(.0052, -.002), (.0052, .0030), (.0044, .0040), (.0036, .0040), (.0034, .0026), (.0018, .0026), (.0016, .0040), (0, .0042)], fr(q, N), 'mecan', 28)                          # its stud
        for w_, y0, y1, a0, hw in ((.0135, 1.6110, 1.704, .60, 1), (.0135, 1.5085, 1.535, .90, 0)):               # straps: over the crown, round the neck
            Q = []; n = 34
            for i in range(n + 1): t = i / n; a = a0 + (math.pi - a0) * t; y = y0 + (y1 - y0) * (min(1, t * 1.25) ** (.85 if hw else 1)); Q.append(on(y, s * a, .0170 + (.010 if hw else .004) * min(1, t * 3)))
            ribbon([(p, (p - Vector((0, p.y, ZC))).normalized().cross(Q[min(n, i + 1)] - Q[max(0, i - 1)]).normalized()) for i, p in enumerate(Q)], w_, 'meband', .0016)
            p = Q[2]; N = (p - Vector((0, p.y, ZC))).normalized(); T = (Q[3] - Q[1]).normalized(); buckle(p + N * .0022, T, N, w_); ac = N.cross(T).normalized(); L = [p + N * .003]
            for i in range(1, 10): u = i / 9; L.append(p + N * (.003 + .012 * u - .004 * math.sin(u * 5)) + T * ((.030 if hw else .034) * u) + Vector((0, (.010 if hw else -.014) * u * u, 0)))                                                       # the loose tail
            ribbon([(z, (ac + T * .10 * i / 9).normalized()) for i, z in enumerate(L)], w_ * .96, 'meband', .0014)
        A = fr(sf(s * .70, 1.5600, -.004), (s * .90, -.10, .43))         # the cartridge
        body(A, [(-.012, .0225, .0265, 3), (.0090, .0225, .0265, 3), (.0100, .0268, .0310, 3.6), (.0180, .0272, .0315, 3.8), (.0188, .0258, .0302, 3.8), (.0205, .0258, .0302, 3.8), (.0214, .0290, .0335, 4), (.0360, .0296, .0342, 4.2), (.0370, .0286, .0332, 4.2), (.0385, .0284, .0330, 4.2), (.0480, .0272, .0318, 4.4), (.0540, .0252, .0298, 4.4), (.0578, .0222, .0268, 4.4), (.0590, .0190, .0238, 4.4), (.0592, .0134, .0186, 5), (.0586, .0126, .0178, 5), (.0545, .0122, .0174, 5)], 'mecan', 64, end=False)
        body(A, [(.0540, .0126, .0178, 5), (.0545, .0124, .0176, 5), (.0546, .0002, .0002, 2)], 'mefilt', 64)
        c, d, u, v = A
        for j in range(-3, 4): P.append(C.tube('gv', [cv(*(c + d * .0552 + u * (j * .0046) + v * x)) for x in (-.0116, 0, .0116)], radius=.0007, mat=M['mecan'], res=2, bevel_res=1))
        for j in (-1, 0, 1): P.append(C.tube('gh', [cv(*(c + d * .0552 + v * (j * .0062) + u * x)) for x in (-.0165, 0, .0165)], radius=.0006, mat=M['mecan'], res=2, bevel_res=1))
    return K.done(P, 'his gas mask: two boxy cartridges and a round valve', **A_)


# his sword, from his two pictures: straight, black all along, six-sided, no guard; a gold collar, TB cut in the blade, a red moon on the grip. Grip at the origin, length up z,
# edge toward -y like every blade here (harness.py). MOUTH = where scabbard meets grip
F.Lazy.MAKE.update({'mebar': lambda: flat('hw_me_lacquer', (.0165, .0175, .0195), .36), 'meblade': lambda: flat('hw_me_blade', (.20, .205, .225), .17, metal=1.), 'meedge': lambda: flat('hw_me_edge', (.72, .73, .75), .30, metal=1.), 'megold': lambda: flat('hw_me_gold', (.80, .54, .17), .26, metal=1.),
                    'mered': lambda: flat('hw_me_red', (.50, .055, .025), .5), 'mered2': lambda: flat('hw_me_red2', (.060, .016, .014), .5), 'mecut': lambda: flat('hw_me_cut', (.86, .87, .88), .45), 'menail': lambda: flat('hw_me_nail', (.42, .22, .14), .38), 'mefilt': lambda: flat('hw_me_filter', (.42, .43, .42), .8)})
MOUTH, TIP, BUTT = .070, .806, -.184
HEXA = [(.0050, .0215), (.0125, .0150), (.0128, .0145), (.0128, -.0085), (.0125, -.0092), (.0066, -.0205), (.0050, -.0215)]; HEXA = HEXA + [(-x, y) for x, y in HEXA[::-1]]
def bar_(M, z0, z1, e0, e1):
    """a length of the black bar; e0 / e1 = that end is finished with a rounded edge, not cut square"""
    n = 6; S = []; r = .009
    if e0: S += [(z0 + r * (1 - math.cos(u * math.pi / 2)) * 1., 1 - .42 * (1 - math.sin(u * math.pi / 2))) for u in [i / n for i in range(n)]]
    S += [(z0 + (r if e0 else 0), 1), (z1 - (r if e1 else 0), 1)]
    if e1: S += [(z1 - r * (1 - math.cos(u * math.pi / 2)), 1 - .42 * (1 - math.sin(u * math.pi / 2))) for u in [i / n for i in range(n)][::-1]]
    o = C.loft('bar', [[(x * (1 - (1 - k) * .8), y * k, z) for x, y in HEXA] for z, k in S], M['mebar'], cap_start=True, cap_end=True, smooth=False); m = o.modifiers.new('b', 'BEVEL'); m.width = .0007; m.segments = 2; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(25); return C.apply_mods(o)
def moon(M, z):
    """the red moon and the dark shape biting into it, on both faces: the horns point at the blade"""
    P = []; r = .0104; y0 = .0030
    for s in (-1, 1):
        x = s * .01295
        c = lambda R, cz, a0, a1, n=30: [(cz + R * math.cos(a0 + (a1 - a0) * i / n), y0 + R * math.sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
        b = 1.95; k = r * math.cos(b); hy = r * math.sin(b); bu = .0004; R2 = (hy ** 2 + (bu - k) ** 2) / (2 * (bu - k)); cz = bu - R2; g = math.atan2(hy, k - cz)       # outer arc round the pommel side, inner arc back
        outer = [(z - u, v) for u, v in c(r, 0, -b, b)]; inner = [(z - u, v) for u, v in c(R2, cz, g, -g)]; n = len(outer); V = [(x, v, u) for u, v in outer + inner]; me = bpy.data.meshes.new('mn'); me.from_pydata(V, [], [((i, i + 1, 2 * n - 2 - i, 2 * n - 1 - i) if s > 0 else (2 * n - 1 - i, 2 * n - 2 - i, i + 1, i)) for i in range(n - 1)]); me.materials.append(M['mered']); o = bpy.data.objects.new('mn', me); bpy.context.collection.objects.link(o); P.append(o)
        P.append(C.tube('ar', [(x, y0 + v, z + u) for u, v in ((.0040, .0034), (.0092, .0034), (.0092, .0050), (.0128, 0), (.0092, -.0050), (.0092, -.0034), (.0040, -.0034))], radius=.00028, mat=M['mered2'], res=1, bevel_res=1, smooth_path=False))
    return P
def pins(M, zs): return [at(turned(M, 'mecut', [(.0012, 0), (.0010, .0003), (0, .0004)], (0, 0, 0), None, 12), (s * .0128, .002, z), RY(90 * s)) for s in (-1, 1) for z in zs]
def grip_(M): return [bar_(M, BUTT, MOUTH, True, False)] + moon(M, -.030) + pins(M, (.026, -.098))
def saya_(M): return [bar_(M, MOUTH + .0006, TIP, False, True)]
def blade_(M):
    P = []; z0 = MOUTH + .027; L = TIP - .012 - z0; sp, ed, th = .0142, -.0142, .0031; N = 60
    rows = []
    for i in range(N + 1):
        u = i / N; z = z0 + L * (u if u < .5 else .5 + (u - .5)); q = max(0, (z - (z0 + L - .052)) / .052); e = sp + (ed - sp) * math.sqrt(max(0, 1 - q ** 2.1)); e = min(e, sp - .0002); ri = sp + (e - sp) * .70; k = 1 if q < .8 else max(.05, 1 - (q - .8) / .2); rows.append((z, e, ri, th * k))
    for s in (-1, 1):
        for m, F_ in (('meblade', lambda r: [(s * r[3] * .80, sp, r[0]), (s * r[3], r[2], r[0])]), ('meedge', lambda r: [(s * r[3], r[2], r[0]), (0, r[1], r[0])])):
            V = [p for r in rows for p in F_(r)]; me = bpy.data.meshes.new('bl'); me.from_pydata(V, [], [((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) if s < 0 else (2 * i + 2, 2 * i + 3, 2 * i + 1, 2 * i)) for i in range(N)]); me.materials.append(M[m]); o = bpy.data.objects.new('bl', me); bpy.context.collection.objects.link(o); P.append(o)
    V = [p for r in rows for p in ((-r[3] * .80, sp, r[0]), (r[3] * .80, sp, r[0]))]; me = bpy.data.meshes.new('sp'); me.from_pydata(V, [], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(N)][::1]); me.materials.append(M['meblade']); o = bpy.data.objects.new('sp', me); bpy.context.collection.objects.link(o); P.append(o)
    h = C.loft('hb', [[(x * k, y * j, z) for x, y in ((.0062, .0168), (.0062, -.0120), (.0030, -.0168), (-.0030, -.0168), (-.0062, -.0120), (-.0062, .0168))] for z, k, j in ((MOUTH - .002, 1, 1), (z0 - .001, .94, .97), (z0, .80, .95))], M['megold'], cap_end=True, smooth=False); m = h.modifiers.new('b', 'BEVEL'); m.width = .0006; m.segments = 2; P.append(C.apply_mods(h))
    # TB, read with the point to the left and the edge down, as it lies in his picture
    H = .0062; X = th * .90 + .00022; r_ = .00036; zc = z0 + .020
    for s in (1,):
        t = lambda pts: P.append(C.tube('tb', [(s * X, .0062 + b * H, zc - a * H) for a, b in pts], radius=r_, mat=M['mecut'], res=6, bevel_res=1, smooth_path=len(pts) > 4))
        t([(-.62, 1), (.12, 1)]); t([(-.62, 1), (-.62, .82)]); t([(.12, 1), (.12, .82)]); t([(-.25, 1), (-.25, 0)]); t([(-.40, 0), (-.10, 0)])
        t([(.50, 0), (.50, 1)]); t([(.40, 1), (.80, 1)]); t([(.40, 0), (.84, 0)]); t([(.80, 1), (.96, .94), (1.02, .77), (.96, .60), (.80, .53)]); t([(.50, .53), (.80, .53)]); t([(.80, .53), (1.0, .46), (1.08, .27), (1.0, .07), (.84, 0)])
    return P
def hw_g_me_sword(): M = Lz(); return K.done(grip_(M) + blade_(M), 'his sword, drawn', dir=(-1, -.25, .1))
def hw_g_me_fist():
    """his own bare hand closed on a grip (the body's open hand is one stiff piece). As harness.py fist(): arm out along +x, palm down, thumb forward. Worn in his own skin (harness.js)"""
    M = Lz(); F.Lazy.MAKE.setdefault('meskin', lambda: flat('hw_me_skin', (.25, .11, .05), .55)); P = []
    el = lambda secs, n=32: P.append(C.loft('g', [[cv(x + sk * math.sin(t), y + b * math.sin(t), z + a * math.cos(t)) for t in [TAU * i / n for i in range(n)]] for x, y, z, b, a, sk in secs], M['meskin'], cap_start=True, cap_end=True))
    el([(.5915, 1.400, -.051, .0040, .0050, 0), (.5935, 1.400, -.050, .0120, .0145, 0), (.598, 1.401, -.047, .0180, .0215, 0), (.605, 1.402, -.043, .0215, .0258, 0), (.614, 1.403, -.040, .0228, .0285, 0), (.626, 1.406, -.037, .0230, .0320, 0), (.648, 1.409, -.042, .0215, .0355, 0), (.672, 1.410, -.047, .0190, .0400, 0), (.700, 1.409, -.049, .0160, .0425, 0), (.728, 1.406, -.050, .0140, .0425, 0), (.744, 1.402, -.050, .0110, .0410, 0)])
    def bone(a, b, r0, r1, bulge=0):                                     # one length of finger, a little fuller at its ends
        a, b = Vector(cv(*a)), Vector(cv(*b)); d = (b - a).normalized(); q = d.to_track_quat('Z', 'Y').to_matrix(); L = (b - a).length; S = []
        for i in range(13): u = i / 12; e = -.9 * r0 + (L + .9 * r0 + .9 * r1) * u; w = max(0, min(1, e / L)); r = (r0 + (r1 - r0) * w) * (1 - bulge * math.sin(math.pi * w)); cap = 1 if 0 <= e <= L else math.sqrt(max(.02, 1 - ((abs(min(e, 0)) if e < 0 else e - L) / (r0 if e < 0 else r1)) ** 2)); S.append([tuple(a + d * e + q @ Vector((r * cap * math.cos(t), r * cap * math.sin(t), 0))) for t in [TAU * j / 18 for j in range(18)]])
        P.append(C.loft('fb', S, M['meskin'], cap_start=True, cap_end=True))
    ball = lambda c, r: bone(c, (c[0] + .0004, c[1], c[2]), r, r)
    for f in range(4):                                                   # little finger to forefinger
        z = -.050 + (-.0325 + .0217 * f); r = (.0086, .0097, .0101, .0098)[f]; L = (-.006, -.001, .0015, -.001)[f]; dy = (-.004, 0, .001, 0)[f]
        J = [(.738 + L, 1.405 + dy, z), (.7600 + L, 1.384, z), (.7450 + L * .5, 1.3595, z), (.7175, 1.3595, z + .0006)]
        bone(J[0], J[1], r * 1.08, r * 1.02, .06); bone(J[1], J[2], r * 1.02, r * .96, .06); bone(J[2], J[3], r * .96, r * .84, .04); ball((J[0][0] - .001, J[0][1] + .0032, z), r * 1.02)                    # and its knuckle
        bone((.660, 1.4175, -.046 + (z + .046) * .55), (.735 + L, 1.4085 + dy, z), .0040, .0050)                         # the tendon behind it
    bone((.640, 1.394, -.018), (.676, 1.392, .0010), .0165, .0140); bone((.676, 1.392, .0010), (.7080, 1.3745, .0010), .0128, .0112, .05); bone((.7080, 1.3745, .0010), (.7360, 1.3600, -.0075), .0110, .0092, .02)      # the thumb over them
    bone((.640, 1.388, -.070), (.700, 1.390, -.086), .0150, .0125)       # the heel of the hand
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in P]; bpy.context.view_layer.objects.active = P[0]; bpy.ops.object.join(); o = P[0]
    for kind, kw in (('REMESH', dict(mode='VOXEL', voxel_size=.0013)), ('SMOOTH', dict(factor=.5, iterations=5)), ('DECIMATE', dict(ratio=.20))):
        m = o.modifiers.new('m', kind); [setattr(m, k, v) for k, v in kw.items()]
    o = C.apply_mods(o); o.data.materials.clear(); o.data.materials.append(M['meskin']); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; out = [o]
    n = Vector((-.25, -.30, 1)).normalized(); c = Vector((.7275, 1.3655, .0005)); out.append(at(turned(M, 'menail', [(.0052, -.001), (.0050, .0006), (.0030, .0012), (0, .0014)], (0, 0, 0), None, 20), (0, 0, 0))); out[-1].data.transform(Matrix.Translation(cv(*c)) @ Vector(cv(*n)).to_track_quat('Z', 'Y').to_matrix().to_4x4()) 
    return K.done(out, 'his hand, closed', dir=(.3, -1, .5))


# on his left hip, edge up, the grip forward where his right hand finds it
def hip_():
    t = Vector((.055, .87, -.47)).normalized(); e = Vector((0, 0, 1)); e = (e - t * e.dot(t)).normalized(); y = -e; x = y.cross(t); return Matrix.Translation((.2290, .130, 1.000)) @ Matrix((x, y, t)).transposed().to_4x4() @ Matrix.Translation((0, 0, -.215))
def onhip(P): X = hip_(); [o.data.transform(o.matrix_world.copy()) or setattr(o, 'matrix_world', Matrix.Identity(4)) for o in P]; [o.data.transform(X) for o in P]; return P
def hw_g_me_hilt(): M = Lz(); return K.done(onhip(grip_(M)), 'the grip, home in the scabbard', dir=(1, -.3, .1))
def hw_g_me_saya():
    """the scabbard, and the two loops that hold it to his belt"""
    M = Lz(); P = onhip(saya_(M)); X = hip_()
    for z in (.150, .275):
        ring = [(x * 1.16, y * 1.07) for x, y in HEXA]; o = C.loft('lp', [[tuple(X @ Vector((x, y, z + w))) for x, y in ring + ring[:1]] for w in (-.011, -.0055, 0, .0055, .011)], M['meband'], closed=False, smooth=False); C.uv_box(o, .2); C.solidify(o, .0016, 1); P.append(C.apply_mods(o))
        q = X @ Vector((-.0150, -.0120, z)); a = Vector((.196, q.y + .004, 1.062)); m_ = (q + a) / 2 + Vector((.006, 0, 0)); side = (X.to_3x3() @ Vector((0, 0, 1))).normalized(); o = C.loft('hg', [[tuple(p + side * w * k) for w in (-.011, 0, .011)] for p, k in ((X @ Vector((-.0152, .010, z)), 1), (q, 1), (m_, 1), (a, 1), (a + Vector((-.012, 0, .004)), 1))], M['meband'], closed=False); C.uv_box(o, .2); C.solidify(o, .0018); P.append(C.apply_mods(o))
        b = C.rbox('sn', (.004, .013, .013), (0, 0, 0), M['mecan'], .0015, 2); b.data.transform(Matrix.Translation(m_ + Vector((.0022, 0, 0)))); P.append(b)
    return K.done(P, 'the scabbard on his left hip', dir=(1, -.3, .1))


def hw_g_bala(): M = Lz(); return K.done([skull(M, 'cloth', cut=eyes)], 'a balaclava', **A_)
def hw_g_rag():
    """the Tatterdemalions: a sewn rag face, one button and one cross, a grin that goes too far up one side"""
    M = Lz(); P = [skull(M, 'cloth', wob=.004, off=.012, cut=lambda p: p.z > -.02 and abs(p.y - 1.636) < .007 and abs(p.x) < .007 and False)]; L = .0165
    P += [disc(M, 'gold', 1.638, .38, .015, .015, L + .001, dome=.004), disc(M, 'hole', 1.638, .38, .004, .004, L + .0062), line(M, 'redc', [(1.652, -.52), (1.624, -.24)], .003, L), line(M, 'redc', [(1.652, -.24), (1.624, -.52)], .003, L)]
    P += stitch(M, 'redc', [(1.596, -.62), (1.578, -.40), (1.570, -.12), (1.573, .16), (1.588, .44), (1.612, .70), (1.628, .80)], .0024, .0075, L) + stitch(M, 'hole', [(1.772, 0), (1.73, .05), (1.69, .02), (1.66, .10)], .0014, .006, L)
    return K.done(P, 'a rag face', **A_)
def hw_g_sack():
    """the Orderlies: flour sacks, two burnt holes, a rope"""
    M = Lz(); P = [skull(M, 'cloth', 1.455, off=.022, wob=.012, k=60)]
    P += [disc(M, 'hole', 1.634, s * .36, .014, .016, .0305, dome=.001) for s in (-1, 1)] + stitch(M, 'hole', [(1.582, -.42), (1.576, -.14), (1.576, .14), (1.582, .42)], .0017, .009, .030)
    n = 60; P.append(C.tube('rp', [cv(*on(1.512 + .004 * math.sin(i * .6), TAU * i / n, .020 + .002 * math.sin(i * 2.4))) for i in range(n + 1)], radius=.0065, mat=M['straw'], res=2, bevel_res=2)); P += [C.tube('re', [cv(.01, 1.512, .006), cv(.02 * s, 1.47, .016), cv(.026 * s, 1.42, .008)], radius=.005, mat=M['straw'], res=6, bevel_res=2) for s in (-1, 1)]
    return K.done(P, 'a sack', **A_)
def brim(M, m, y, r0, r1, dz=0, up=0, n=64, dip=.012):
    sec = [[cv((r + 0) * math.sin(a) * .86, y + up * u * u + (-dip * math.cos(a) if u else 0) * u, ZC + dz + r * math.cos(a) * 1.1) for a in [TAU * i / n for i in range(n)]] for u, r in ((0, r0), (.35, r0 + (r1 - r0) * .35), (.7, r0 + (r1 - r0) * .7), (1, r1))]; o = C.loft('brim', sec, M[m]); C.solidify(o, .004); return o
def hw_g_cap():
    """a docker's flat cap"""
    M = Lz(); S = []
    for u in [i / 14 for i in range(15)]:
        r = (1 - (1 - min(1, u * 2.2)) ** 2) if u < .46 else math.sqrt(max(0, 1 - ((u - .46) / .54) ** 2)); y = 1.690 + .034 * min(1, u * 2) + .045 * max(0, (u - .46) / .54) ** .8; k = 1 + .16 * min(1, u * 2.2)
        k = k if u < .46 else k * max(.02, r); S.append([cv(.100 * k * math.sin(a), y + .012 * math.cos(a) * -1 * (1 if u < .8 else 0), ZC + .118 * k * math.cos(a) + .012 * min(1, u * 2)) for a in [TAU * i / 48 for i in range(48)]])
    pk = [[cv(.092 * math.sin(a) * (1 + .1 * u), 1.689 - .016 * u, ZC + (.112 + .060 * u) * math.cos(a) + .004) for a in [math.radians(-62 + 124 * i / 20) for i in range(21)]] for u in (0, .5, 1)]; p = C.loft('pk', pk, M['cloth'], closed=False); C.solidify(p, .005)
    return K.done([C.loft('cp', S, M['cloth'], cap_end=True), p, disc(M, 'cloth', 1.774, 0, .009, .009, .034, dome=.004)], 'a flat cap', **A_)
def hw_g_mark():
    """the Proctors: a blank white face with the question on it"""
    M = Lz(); o = skull(M, 'bone', 1.548, 1.735, .013, cut=lambda p: p.z < -.045, thick=.004); P = [skull(M, 'cloth'), o]
    P += [line(M, 'hole', [(1.655 + .030 * math.sin(t), .30 * math.cos(t) * .9) for t in [math.radians(175 - 245 * i / 18) for i in range(19)]] + [(1.612, .02), (1.594, 0)], .0044, .0175), disc(M, 'hole', 1.573, 0, .0062, .0062, .0175)]
    return K.done(P, 'a blank face', **A_)
def hw_g_straw():
    """the Gardeners: a green rag to the eyes under a straw hat, leaves in the band"""
    M = Lz(); R = random.Random(4); P = [skull(M, 'cloth', cut=eyes), brim(M, 'straw', 1.708, .092, .215, 0, -.028)] + [C.loft('cr', [[cv(.106 * k * math.sin(a), y, ZC + .122 * k * math.cos(a)) for a in [TAU * i / 40 for i in range(40)]] for y, k in ((1.706, 1.), (1.75, .97), (1.79, .90), (1.806, .72), (1.810, .3))], M['straw'], cap_end=True)]
    for i in range(26): a = TAU * i / 26 + R.random() * .2; c = Vector((.110 * math.sin(a), 1.722, ZC + .126 * math.cos(a))); d = Vector((math.sin(a), .7 + R.random(), math.cos(a))).normalized(); t = Vector((math.cos(a), 0, -math.sin(a))); L = .035 + .02 * R.random(); P.append(C.loft('lf', [[cv(*(c + d * L * u + t * w * s + d.cross(t) * .003 * (1 - s * s))) for s in (-1, 0, 1)] for u, w in ((0, .002), (.3, .009), (.6, .0095), (1, .0008))], M['leaf'], closed=False)); C.solidify(P[-1], .001)
    return K.done(P, 'a straw hat over a rag', **A_)
def hw_g_ice():
    """the Icemen: a quilted hood, fur round it, round snow goggles"""
    M = Lz(); R = random.Random(9); P = [skull(M, 'cloth', 1.46, off=.022, wob=.004, cut=lambda p: p.z > -.03 and 1.55 < p.y < 1.70 and abs(p.x) < .068), skull(M, 'black', 1.52, 1.70, .006, cut=lambda p: p.z < -.06)]
    loop = [(.070 * math.sin(a), 1.625 + .082 * math.cos(a), .012 - .5 * abs(.070 * math.sin(a)) ** 1.2) for a in [TAU * i / 90 for i in range(90)]]
    for i, p in enumerate(loop):
        for q in range(3): d = Vector((p[0] * (.6 + R.random()), (p[1] - 1.625) * (.6 + R.random()), .03 + .04 * R.random())).normalized(); P.append(limb(M, 'bone', [cv(*p), cv(*(Vector(p) + d * .016)), cv(*(Vector(p) + d * .030 + Vector((0, -.006, 0))))], [.0042, .003, .0005], 4, .1, i * 3 + q))
    for s in (-1, 1): P += [at(turned(M, 'trim', [(.021, -.010), (.026, -.008), (.027, .008), (.023, .012), (.0205, .010), (.0205, -.010)], (0, 0, 0), None, 26), cv(s * .033, 1.637, .022), RX(90) @ RY(s * 10)), at(turned(M, 'frost', [(0, .007), (.012, .006), (.021, .002)], (0, 0, 0), None, 26), cv(s * .033, 1.637, .022), RX(90) @ RY(s * 10))]
    return K.done(P, 'an iceman’s hood', **A_)


# ---------------------------------------------------------------- the seven
def hw_g_jack():
    """Tom Tatters: the rag face under a cap of three stuffed points, a bell on each, none of them the same cloth"""
    M = Lz(); P = [skull(M, 'cloth', off=.012, wob=.003)]; L = .0165
    P += [disc(M, 'bone', 1.638, s * .39, .022, .024, L, dome=.002) for s in (-1, 1)] + [disc(M, 'hole', 1.637, s * .37, .009, .011, L + .0035) for s in (-1, 1)] + [line(M, 'redc', [(1.672, s * .30), (1.655, s * .39), (1.600, s * .42)], .0026, L + .004) for s in (-1, 1)] + [disc(M, 'redc', 1.605, 0, .012, .012, L + .008, dome=.012)]
    P += stitch(M, 'redc', [(1.618, -.86), (1.592, -.62), (1.572, -.32), (1.566, 0), (1.572, .32), (1.592, .62), (1.618, .86)], .0036, .010, L)
    for k, (a, m) in enumerate(((0, 'redc'), (2.2, 'gold'), (-2.2, 'leaf'))):
        d = Vector((math.sin(a), 0, math.cos(a))); c = Vector((0, 1.745, ZC)); Q = [c + d * .02, c + d * .07 + Vector((0, .055, 0)), c + d * .135 + Vector((0, .075, 0)), c + d * .20 + Vector((0, .035, 0)), c + d * .225 + Vector((0, -.025, 0))]
        P.append(limb(M, 'cloth' if k == 0 else m, [cv(*q) for q in Q], [.078, .064, .044, .023, .008], 18, .06, k + 3)); b = Q[-1] + Vector((0, -.014, 0)); P += [at(turned(M, 'gold', [(0, -.016), (.010, -.013), (.0155, -.004), (.0155, .003), (.010, .012), (0, .015)], (0, 0, 0), None, 18), cv(*b))]
    n = 40; P.append(C.loft('bd', [[cv(*on(y, TAU * i / n, .017 + e)) for i in range(n)] for y, e in ((1.700, 0), (1.704, .005), (1.716, .005), (1.720, 0))], M['redc'])); return K.done(P, 'Tom Tatters’ face', **A_)
def hw_g_exam():
    """The Examiner: a white half face, a brass monocle on a chain, the mortarboard with its tassel, a green question where the badge would be"""
    M = Lz(); P = [skull(M, 'bone', 1.590, 1.700, .009, cut=lambda p: p.z < -.045 or (p.x < 0 and p.y < 1.612), n=96, thick=.003)] + [disc(M, 'hole', 1.636, s * .37, .0125, .007, .0135) for s in (-1, 1)]
    P += [at(turned(M, 'gold', [(.0215, -.002), (.0245, -.002), (.0245, .004), (.0215, .004), (.0215, -.002)], (0, 0, 0), None, 30), cv(*on(1.636, .37, .017)), RX(90) @ RY(20)), C.tube('ch', [cv(*on(1.622, .58, .018)), cv(.075, 1.57, -.01), cv(.078, 1.50, .0), cv(.05, 1.44, .02)], radius=.0011, mat=M['gold'], res=8, bevel_res=1)]
    P += [C.loft('cap', [[cv(*on(y, TAU * i / 48, .014)) for i in range(48)] for y in (1.690, 1.71, 1.735, 1.752)], M['cloth']), at(box(M, 'cloth', (.25, .25, .009), (0, 0, 0), .002, 2), cv(0, 1.782, ZC), RX(4) @ RZ(45)), at(turned(M, 'gold', [(0, 0), (.009, 0), (.007, .006), (0, .008)], (0, 0, 0), None, 16), cv(0, 1.788, ZC))]
    P += [C.tube('ts', [cv(0, 1.793, ZC), cv(.09, 1.795, ZC + .05), cv(.128, 1.785, ZC + .068), cv(.134, 1.72, ZC + .072)], radius=.002, mat=M['gold'], res=8, bevel_res=1)] + [limb(M, 'gold', [cv(.134 + .002 * math.cos(k), 1.722, ZC + .072 + .002 * math.sin(k)), cv(.134 + .008 * math.cos(k), 1.665, ZC + .072 + .008 * math.sin(k))], [.0014, .0010], 5, .05, k) for k in range(14)]
    return K.done(P, 'The Examiner’s cap and glass', **A_)
def hw_g_pell():
    """Doctor Pell: a rubber hood, two round glasses, a corrugated hose and its canister at the jaw, the headmirror pushed up"""
    M = Lz(); P = [skull(M, 'black', 1.47, off=.013, wob=.003)]
    for s in (-1, 1): c, r = cv(*on(1.640, s * .40, .014)), RX(90) @ RY(s * 20); P += [at(turned(M, 'pipe', [(.0245, -.008), (.031, -.006), (.032, .010), (.028, .016), (.024, .014), (.024, -.008)], (0, 0, 0), None, 34), c, r), at(turned(M, 'lens', [(0, .010), (.014, .009), (.0245, .005)], (0, 0, 0), None, 34), c, r)]
    P += [at(turned(M, 'pipe', [(0, 0), (.030, 0), (.034, .006), (.034, .045), (.030, .052), (.022, .054), (.020, .050), (0, .050)], (0, 0, 0), None, 32), cv(0, 1.580, .024), RX(90 + 24))] + [at(turned(M, 'hole', [(0, 0), (.0035, 0), (0, .0006)], (0, 0, 0), None, 10), tuple(Vector(cv(0, 1.580, .024)) + RX(90 + 24) @ Vector((.012 * math.cos(a), .012 * math.sin(a), .0515))), RX(90 + 24)) for a in [TAU * k / 6 for k in range(6)]]
    Q = [Vector(cv(.028, 1.572, .045)), Vector(cv(.085, 1.52, .055)), Vector(cv(.105, 1.42, .03)), Vector(cv(.09, 1.32, .0))]; n = 60
    def bz(t): return Q[0] * (1 - t) ** 3 + Q[1] * 3 * t * (1 - t) ** 2 + Q[2] * 3 * t * t * (1 - t) + Q[3] * t ** 3
    P.append(limb(M, 'black', [tuple(bz(i / n)) for i in range(n + 1)], [.0125 + .0022 * (i % 2) for i in range(n + 1)], 12, 0, 1)); P.append(line(M, 'cloth', [(1.700, TAU * i / 40) for i in range(41)], .006, .017)); P += [at(turned(M, 'trim', [(0, .004), (.02, .006), (.036, .013), (.037, .010), (.02, .001), (0, 0)], (0, 0, 0), None, 34), cv(*on(1.716, .05, .022)), RX(90 - 24))]
    return K.done(P, 'Doctor Pell’s mask', **A_)
def hw_g_gilt():
    """Augustin Gilt: a homburg, its crown pinched, a gold band, and a gold half-face where half of his own was"""
    M = Lz(); S = []
    for y, k in ((1.700, 1.02), (1.73, 1.0), (1.77, .97), (1.80, .93), (1.818, .84), (1.822, .70), (1.808, .42), (1.798, .1)): S.append([cv(.104 * k * math.sin(a) * (1 - .10 * max(0, math.cos(a)) ** 6 * (y - 1.70) / .12), y + .008 * math.cos(a) ** 2 * (y > 1.80), ZC + .124 * k * math.cos(a)) for a in [TAU * i / 56 for i in range(56)]])
    P = [C.loft('hb', S, M['cloth'], cap_end=True), brim(M, 'cloth', 1.700, .102, .158, 0, .016, 64, .010)] + [C.loft('bd', [[cv(.106 * math.sin(a), y, ZC + .126 * math.cos(a)) for a in [TAU * i / 56 for i in range(56)]] for y in (1.706, 1.726)], M['gold'])]
    P += [skull(M, 'gold', 1.545, 1.69, .006, cut=lambda p: p.z < -.055 or p.x < .004 or (abs(p.y - 1.636) < .010 and .018 < p.x < .05), n=110, thick=.002)]; return K.done(P, 'Gilt’s hat and his other half', **A_)
def hw_g_green():
    """Sister Hemlock: a crown of briar with the white umbels in flower, leaves down the neck"""
    M = Lz(); R = random.Random(11); P = []
    for k in range(4): P.append(limb(M, 'grip', [cv(*on(1.708 + .012 * math.sin(a * 3 + k * 1.7), a, .018 + .007 * math.cos(a * 5 + k))) for a in [TAU * i / 40 for i in range(41)]], [.0055] * 41, 7, .2, k, False))
    for i in range(54):
        a = TAU * R.random(); y = 1.70 + .03 * R.random() if i < 30 else 1.52 + .17 * R.random(); a = a if i < 30 else math.pi + (R.random() - .5) * 3.; c = on(y, a, .020); d = Vector((math.sin(a) * .8, .9 * (1 if i < 30 else -1.1) * (.5 + R.random()), math.cos(a) * .8)).normalized(); t = Vector((math.cos(a), .3 * (R.random() - .5), -math.sin(a))).normalized(); L = .045 + .035 * R.random()
        P.append(C.loft('lf', [[cv(*(c + d * L * u + t * w * s * (1 + .25 * ((k_ % 2) * 2 - 1)) + d.cross(t) * .004 * (1 - s * s))) for s in (-1, 0, 1)] for k_, (u, w) in enumerate(((0, .002), (.2, .012), (.4, .014), (.6, .012), (.8, .007), (1, .0006)))], M['leaf'], closed=False)); C.solidify(P[-1], .001)
    for i in range(9):
        a = TAU * i / 9 + .2; c = on(1.722, a, .022); d = Vector((math.sin(a) * .7, 1., math.cos(a) * .7)).normalized(); tip = c + d * .05; P.append(limb(M, 'leaf', [cv(*c), cv(*tip)], [.0022, .0016], 5, .05, i))
        for j in range(16): b = TAU * j / 16 * 2.4; r = .026 * math.sqrt(j / 16); q = tip + Vector((r * math.cos(b), .014 - r * .25, r * math.sin(b))); P += [limb(M, 'leaf', [cv(*tip), cv(*q)], [.0009, .0007], 4, 0, j), at(turned(M, 'bone', [(0, 0), (.0052, .001), (.0058, .003), (.003, .0055), (0, .006)], (0, 0, 0), None, 7), cv(*q))]
    return K.done(P, 'Sister Hemlock’s crown', **A_)
def hw_g_ton():
    """Tonnage: a skull cap of riveted plate and an iron jaw, the bolts that hold the two on"""
    M = Lz(); P = [skull(M, 'pipe', 1.672, off=.012, thick=.006), skull(M, 'pipe', 1.50, 1.594, .011, cut=lambda p: p.z < -.075, thick=.006)] + [line(M, 'trim', [(1.678, TAU * i / 60) for i in range(61)], .005, .0165), line(M, 'trim', [(1.592, -1.45 + 2.9 * i / 40) for i in range(41)], .0045, .0155)] + [line(M, 'trim', [(1.68 + (1.776 - 1.68) * i / 12, 0) for i in range(13)] + [(1.776 - (1.776 - 1.68) * i / 12, math.pi) for i in range(13)], .005, .017)]
    P += [disc(M, 'trim', 1.692, TAU * i / 18, .0052, .0052, .0185, 10, .004) for i in range(18)] + [disc(M, 'trim', 1.530 + .045 * (i % 2), -1.2 + 2.4 * i / 10, .005, .005, .0175, 10, .004) for i in range(11)]
    P += [at(turned(M, 'trim', [(0, 0), (.017, 0), (.017, .012), (.012, .018), (0, .019)], (0, 0, 0), None, 6), cv(s * .100, 1.632, -.072), RY(s * 90)) for s in (-1, 1)] + [C.tube('st', [cv(s * .098, 1.675, -.07), cv(s * .103, 1.632, -.066), cv(s * .096, 1.592, -.055)], radius=.007, mat=M['pipe'], res=6, bevel_res=2) for s in (-1, 1)] + [box(M, 'hole', (.0045, .012, .034), cv(x, 1.558, .026 - abs(x) * .4), .001, 1) for x in (-.03, -.018, -.006, .006, .018, .030)]
    return K.done(P, 'Tonnage’s iron', **A_)
def hw_g_rime():
    """Rime: a glass bell on a steel ring, frost inside it, two pipes to the pack"""
    M = Lz(); S = [[cv(.150 * k * math.sin(a), y, ZC + .160 * k * math.cos(a) + .012) for a in [TAU * i / 56 for i in range(56)]] for y, k in ((1.485, .93), (1.54, 1.0), (1.62, 1.04), (1.70, 1.0), (1.76, .88), (1.80, .70), (1.828, .45), (1.838, .2), (1.840, .02))]
    P = [C.loft('dome', S, M['glass'], cap_end=True)] + [C.loft('rg', [[cv(.150 * k * math.sin(a), y, ZC + .160 * k * math.cos(a) + .012) for a in [TAU * i / 56 for i in range(56)]] for y, k in ((1.440, 1.10), (1.446, 1.20), (1.478, 1.18), (1.490, 1.06), (1.492, .95), (1.45, .93))], M['steel'])]
    P += [at(turned(M, 'trim', [(0, 0), (.009, 0), (.009, .007), (0, .009)], (0, 0, 0), None, 8), cv(.150 * 1.19 * math.sin(a), 1.462, ZC + .160 * 1.19 * math.cos(a) + .012), RZ(math.degrees(a) + 180) @ RX(-90)) for a in [TAU * (i + .5) / 12 for i in range(12)]]
    P += [line(M, 'frost', [(1.500 + .004 * math.sin(i * 3), TAU * i / 60) for i in range(61)], .0032, .050)] + [C.tube('hs', [cv(s * .10, 1.475, -.21), cv(s * .13, 1.44, -.27), cv(s * .11, 1.36, -.285), cv(s * .07, 1.28, -.27)], radius=.013, mat=M['black'], res=10, bevel_res=3) for s in (-1, 1)] + [box(M, 'steel', (.24, .11, .30), cv(0, 1.27, -.285), .03, 4), box(M, 'frost', (.10, .012, .10), cv(0, 1.30, -.342), .004, 2)]
    return K.done(P, 'Rime’s glass', dir=(-.6, -1, .15))


# ---------------------------------------------------------------- what they swing: the grip at the origin, its length up +Z
def hw_g_bat(): M = Lz(); return K.done([turned(M, 'wood', [(0, -.13), (.021, -.128), (.024, -.118), (.021, -.108), (.0135, -.095), (.0128, .05), (.016, .22), (.024, .40), (.0315, .54), (.0335, .64), (.0325, .70), (.026, .725), (.012, .735), (0, .736)], (0, 0, 0), None, 30)] + hilt(M, -.09, .15, .0142, 22), 'a bat', dir=(1, -.4, .1))
def hw_g_pipe(): M = Lz(); return K.done([turned(M, 'pipe', [(.013, -.16), (.0175, -.16), (.0175, .52), (.0195, .522), (.0195, .528), (.0135, .53), (.0135, -.16)], (0, 0, 0), None, 24), turned(M, 'pipe', [(.0195, .50), (.026, .50), (.027, .505), (.027, .56), (.026, .565), (.019, .565)], (0, 0, 0), None, 8), turned(M, 'rust', [(.018, .565), (.0215, .57), (.0215, .60), (.015, .602), (.015, .565)], (0, 0, 0), None, 24)], 'a length of pipe', dir=(1, -.4, .1))
def hw_g_baton(): M = Lz(); return K.done([turned(M, 'black', [(0, -.10), (.013, -.099), (.0155, -.092), (.0145, -.08), (.0145, .10), (.0155, .108), (.0135, .115), (.0135, .44), (.012, .452), (0, .456)], (0, 0, 0), None, 26)] + [turned(M, 'steel', [(.0137, z), (.0149, z + .003), (.0149, z + .010), (.0137, z + .013)], (0, 0, 0), None, 26) for z in (.12, .425)], 'a baton', dir=(1, -.4, .1))
def hw_g_cane():
    M = Lz(); n = 120; P = [turned(M, 'bone', [(0, -.14), (.012, -.138), (.0125, .72), (0, .74)], (0, 0, 0), None, 20), C.tube('sp', [(.0126 * math.cos(i * .42), .0126 * math.sin(i * .42), -.13 + .84 * i / n) for i in range(n + 1)], radius=.0032, mat=M['redc'], res=2, bevel_res=1), at(turned(M, 'gold', [(0, -.030), (.020, -.024), (.029, -.008), (.029, .006), (.020, .022), (0, .028)], (0, 0, 0), None, 26), (0, 0, .755)), box(M, 'hole', (.062, .005, .004), (0, 0, .75), .001, 1)]; return K.done(P, 'Tom Tatters’ cane', dir=(1, -.4, .1))
def hw_g_rule(): M = Lz(); return K.done([turned(M, 'wood', [(0, -.30), (.011, -.298), (.012, 0), (.0085, .55), (.006, .80), (0, .805)], (0, 0, 0), None, 18), turned(M, 'gold', [(.012, -.06), (.0145, -.055), (.0145, .055), (.0118, .06)], (0, 0, 0), None, 20), turned(M, 'gold', [(0, -.33), (.015, -.325), (.018, -.31), (.012, -.295)], (0, 0, 0), None, 20)] + [C.tube('q', [(0, .034 * math.cos(t), .90 + .034 * math.sin(t)) for t in [math.radians(170 - 250 * i / 16) for i in range(17)]] + [(0, 0, .845), (0, 0, .80)], radius=.006, mat=M['gold'], res=4, bevel_res=3)], 'the Examiner’s pointer', dir=(1, -.4, .1))
def hw_g_bottle(): M = Lz(); return K.done([turned(M, 'bottle', [(0, .02), (.033, .02), (.035, .03), (.035, .17), (.028, .20), (.014, .225), (.0125, .27), (.015, .272), (.015, .285), (.011, .286), (.011, .22), (.0, .20)][::1], (0, 0, -.10), None, 26), limb(M, 'bone', [(0, 0, .16), (.006, .004, .20), (.02, .01, .22), (.035, .012, .20)], [.009, .010, .010, .004], 8, .25, 2)], 'a bottle with a rag in it', dir=(1, -.4, .1))
def hw_g_rang():
    """what the family throws: two swept wings, sharpened"""
    M = Lz(); out = [(0, .018), (.018, .034), (.05, .040), (.105, .012), (.118, -.012), (.085, -.004), (.060, -.012), (.035, -.004), (.016, -.020), (0, -.008)]; pts = out + [(-x, y) for x, y in out[-2:0:-1]]; n = len(pts); V = [(x * k, y * k, z) for z, k in ((-.0022, .93), (0, 1.), (.0022, .93)) for x, y in pts]
    Fc = [tuple(range(n))[::-1], tuple(range(2 * n, 3 * n))] + [(r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i) for r in (0, 1) for i in range(n)]; return K.done([K.skin(M, 'black', V, Fc, 0)], 'a throwing wing', dir=(.2, -.4, 1))


def hw_helm_bone():
    """the Savage Land's bone helm: a raptor's skull tied on over a hide cap, its snout out over the brow and its teeth down past the eyes. Game axes, on the same head"""
    M = Lz(); R = random.Random(12); P = [skull(M, 'hidecap', 1.595, 1.776, .007, cut=lambda p: p.z > .0 and p.y < 1.668, n=64, k=30, wob=.004, thick=.004)]
    # sections from the back of the skull to the tip of the snout: z, half width, top, how far the sides hang down
    S = [(-.200, .052, 1.742, .050), (-.170, .082, 1.778, .078), (-.120, .101, 1.802, .104), (-.060, .106, 1.808, .112), (-.010, .098, 1.800, .106), (.030, .078, 1.784, .092), (.075, .058, 1.764, .078), (.125, .047, 1.748, .068), (.170, .038, 1.735, .058), (.200, .026, 1.722, .044), (.214, .008, 1.706, .020)]
    L = [S[0][0] + (S[-1][0] - S[0][0]) * i / 84 for i in range(85)]; n = 56
    def sec(z):
        p, q = next((p, q) for p, q in zip(S, S[1:]) if p[0] - 1e-6 <= z <= q[0] + 1e-6); t = (z - p[0]) / (q[0] - p[0]); t = t * t * (3 - 2 * t) * .5 + t * .5; return [a + (b - a) * t for a, b in zip(p[1:], q[1:])]
    def pt(z, u, off=0):                                  # u: -1 (its right edge) .. 1 (its left edge)
        w, top, dr = sec(z); a = u * 1.62; s, c = math.sin(a), math.cos(a); brow = .010 * math.exp(-((z - .012) / .022) ** 2) * math.exp(-((abs(u) - .52) / .20) ** 2); crest = .006 * math.exp(-(u / .10) ** 2) * (1 if z < .05 else .5)
        return Vector(((w + off + brow) * math.copysign(abs(s) ** .82, s), top - dr * (1 - max(0, c) ** .9) + (dr * .10 * (abs(u) - .97) / .03 if abs(u) > .97 else 0) + crest + brow + off * c, z))
    hole = lambda z, u: any(((z - a) / b) ** 2 + ((abs(u) - c) / d) ** 2 < 1 for a, b, c, d in ((-.008, .027, .70, .20), (.066, .022, .72, .15), (.172, .010, .55, .16), (-.085, .034, .34, .15), (-.105, .030, .84, .10)))
    b = bmesh.new(); G = [[b.verts.new(cv(*pt(z, -1 + 2 * j / n))) for j in range(n + 1)] for z in L]
    for i in range(len(L) - 1):
        for j in range(n):
            if not hole((L[i] + L[i + 1]) / 2, -1 + 2 * (j + .5) / n): b.faces.new((G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]))
    bmesh.ops.delete(b, geom=[v for v in b.verts if not v.link_faces], context='VERTS'); rim = [v for v in b.verts if any(e.is_boundary for e in v.link_edges)]
    for _ in range(4): bmesh.ops.smooth_vert(b, verts=rim, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bmesh.ops.recalc_face_normals(b, faces=b.faces); me = bpy.data.meshes.new('rs'); b.to_mesh(me); b.free(); o = bpy.data.objects.new('rs', me); bpy.context.scene.collection.objects.link(o); me.materials.append(M['svbone']); [setattr(q, 'use_smooth', True) for q in me.polygons]
    for v in me.vertices: v.co += v.normal * .0016 * K.noise.noise(v.co * 42)
    C.uv_box(o, .4); C.solidify(o, .007); P.append(C.apply_mods(o))
    for s in (-1, 1):                                     # the teeth: curved, uneven, hung along the edge of the jaw
        z = -.004
        while z < .196:
            q = pt(z, s * .985); h = (.013 + .012 * R.random()) * (1 if z < .15 else .75); P.append(limb(M, 'svbone', [cv(q.x, q.y + .004, q.z), cv(q.x + s * .001, q.y - h * .55, q.z - .001), cv(q.x - s * .002, q.y - h, q.z - .006)], [.0042, .0031, .0004], 7, .05, int(z * 900) + 3)); z += .0118 + .003 * R.random()
        for y0, y1, z0 in ((1.70, 1.64, -.07), (1.69, 1.63, -.13)):       # hide ties, down from holes in the bone to the cap
            q = pt(z0, s * .93, .004); P.append(C.tube('tie', [cv(*q), cv(q.x + s * .004, (q.y + y1) / 2, q.z - .004), cv(s * .092, y1 - .01, z0 - .012)], radius=.0028, mat=M['svrope'], res=4, bevel_res=2))
        for k in range(3):                                # feathers off the back
            a = pt(-.165 + .03 * k, s * .8, .003); d = Vector((s * (.35 + .2 * k), -.55, -.9)).normalized(); w = Vector((0, 1, 0)).cross(d).normalized(); l = .085 + .02 * k; F_ = [[cv(*(a + d * l * t + Vector((0, -.02 * t * t, 0)) + w * .009 * math.sin(math.pi * min(1, t * .92 + .06)) ** .6 * e)) for e in (-1, 0, 1)] for t in [i / 12 for i in range(13)]]
            P.append(C.loft('ft', F_, M['feather'], closed=False)); P.append(limb(M, 'svbone', [cv(*a), cv(*(a + d * l * .95 + Vector((0, -.018, 0))))], [.0012, .0004], 5, 0, 1))
    return K.done(P, 'a helm made of a raptor skull', dir=(-.55, -1, .25))


F.Lazy.MAKE.update({'svbone': lambda: C.pbr('sv_bone', asset='Rock030', tint=(.66, .60, .47), mix=.9, rough=.7, normal=.5), 'hidecap': lambda: C.pbr('sv_hide', asset='Leather026', tint=(.27, .165, .085), mix=.9, rough=.85, normal=1.2),
    'svrope': lambda: C.pbr('sv_rope', asset='Fabric026', tint=(.42, .33, .19), mix=.9, rough=.95, normal=1.2), 'feather': lambda: flat('sv_feather', (.24, .07, .035), .75)})
BUILDERS = {k: v for k, v in globals().items() if k.startswith('hw_g_') and callable(v)}
if __name__ == '__main__':
    C.run(BUILDERS)
