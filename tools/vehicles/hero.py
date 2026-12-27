"""Empire City's showroom cars (owner, 2026-12-25: "we need dealerships, real cars but chage them like gta, cars of all types ... put some cool old ones too").

    .tools/blender.sh -b -t 3 --python tools/vehicles/hero.py -- [all | <id> ...]

Every car is our own design with our own maker and badge: the TYPE of a real car (a mid-engined supercar, a sixties convertible),
never a real car's lines, name or logo. Unlike fleet.py's traffic (one smooth loft with parts laid on it) each of these is built of
  - a body whose every panel is a shaped surface: nose, bonnet, flank and tail follow their own curves, with flared arches, a
    waist crease and raised wings (`Car.body_at`), then arches, lamp wells, grilles and vents are cut INTO it;
  - a cabin with real window openings, real pillars and see-through glass, over a cut-out cockpit with seats, dashboard, screens,
    steering wheel, doors cards and mirror;
  - lamps with a well, reflectors, light bars and a clear cover that follows the bodywork; panel gaps, handles, wipers, badges.
A point on a face is given in the face's own coordinates (s, t), so a lamp drawn at (.7, .6) on the nose lands on any car's nose.
Frame as vehicles.py: front at -Y, x across, z up, wheels on z=0. Paint is `paint_body` (the game tints it).
Output assets/models/vehicles/h_<id>.glb + _lod, same catalog.json; previews out/vehicles/h_<id>.png.
"""
import os
import sys
import math

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy
from mathutils.interpolate import poly_3d_calc
import bmesh
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
import vehicles as V
from vehicles import C, curve

TAU = math.pi * 2


def mix(a, b, t):
    return a + (b - a) * t


def sm(e0, e1, x):
    t = min(max((x - e0) / (e1 - e0), 0.0), 1.0)
    return t * t * (3 - 2 * t)


def mats(s):
    M = V.mats()
    P = lambda n, c, r, **k: C.pbr(n, color=c, rough=r, rough_tex=False, normal_tex=False, **k)
    M['clear'] = P('glass_hero', (0.03, 0.04, 0.045), 0.03, metal=0.0, alpha=0.38, coat=1.0)
    M['lens'] = P('lens_clear', (0.9, 0.93, 0.95), 0.02, alpha=0.2, coat=1.0)
    M['lensr'] = P('lens_red', (0.45, 0.01, 0.012), 0.04, alpha=0.72, coat=1.0)
    M['well'] = P('lamp_well', (0.025, 0.025, 0.028), 0.35, metal=0.3)
    M['gloss'] = P('trim_gloss', (0.012, 0.012, 0.014), 0.12, coat=1.0)
    M['mesh'] = P('grille_mesh', (0.03, 0.03, 0.033), 0.4, metal=0.6)
    M['leather'] = C.pbr('hide_seat', asset='Leather026', tint=s.get('hide', (0.16, 0.10, 0.07)), rough=0.5, normal=0.7, contrast=0.6) if _has('Leather026') else P('hide_seat', s.get('hide', (0.16, 0.10, 0.07)), 0.5)
    M['dark'] = P('cabin_dark', (0.03, 0.03, 0.033), 0.7)
    M['screen'] = P('cabin_screen', (0.02, 0.05, 0.09), 0.1, emit=(0.15, 0.5, 0.9), emit_strength=0.5)
    M['wood'] = P('cabin_wood', (0.19, 0.075, 0.03), 0.2, coat=1.0)
    M['white'] = P('whitewall', (0.85, 0.84, 0.8), 0.6)
    M['rimd'] = P('rim_dark', (0.045, 0.045, 0.05), 0.28, metal=0.9)
    M['gold'] = P('rim_gold', (0.62, 0.42, 0.13), 0.25, metal=1.0)
    M['carbon'] = P('carbon', (0.022, 0.022, 0.025), 0.25, coat=1.0)
    M['paint3'] = P('hero_accent', s.get('accent', (0.02, 0.02, 0.022)), 0.22, metal=0.2, coat=1.0)
    M['paint_lid'] = C.pbr('paint_lid', color=(0.86, 0.86, 0.86), rough=0.22, metal=0.35, coat=1.0, rough_tex=False, normal_tex=False)
    M['trunk'] = P('trunk_felt', (0.035, 0.035, 0.038), 0.95)
    return M


def _has(asset):
    for r in (getattr(C, 'TEX', ''), getattr(C, 'TEX_DIR', ''), getattr(C, 'SRC', '')):
        if r and os.path.isdir(os.path.join(r, asset)):
            return True
    return False


def axis(h0, h1, r, n, k=5, extra=()):
    """Samples from h0 to h1: dense over the rounded edges, plus rows exactly at `extra` (creases)."""
    e = [r * (1 - math.cos(t)) for t in np.linspace(0, math.pi / 2, k + 1)]
    pts = [h0 + x for x in e] + list(np.linspace(h0 + r, h1 - r, n + 1))[1:-1] + [h1 - x for x in reversed(e)]
    return sorted(set(round(p, 5) for p in list(pts) + list(extra)))


def runs(pts):
    """Straight from point to point: where two runs meet is a crease in the metal."""
    def f(u):
        for (a, x), (b, y) in zip(pts, pts[1:]):
            if u <= b:
                return mix(x, y, max(0, (u - a)) / (b - a))
        return pts[-1][1]
    return f


class Hull:
    """A rounded box in true size whose every point is then moved by `at` (the car's shape). face(s,t) gives points on it."""
    def __init__(self, hw, y0, y1, h, r, at, n=(26, 80, 14), creases=()):
        self.hw, self.y0, self.y1, self.h, self.r, self.at = hw, y0, y1, h, r, at
        self.n, self.creases = n, creases

    def rnd(self, x, y, z):
        lo, hi, r = (-self.hw, self.y0, 0.0), (self.hw, self.y1, self.h), self.r
        p = (x, y, z)
        q = [min(max(p[i], lo[i] + r), hi[i] - r) for i in range(3)]
        d = [p[i] - q[i] for i in range(3)]
        L = math.sqrt(sum(v * v for v in d))
        if L < 1e-9:
            return p
        return tuple(q[i] + d[i] / L * r for i in range(3))

    def move(self, p, g=0.0):
        x, y, z = p
        return self.at(x / self.hw, (y - self.y0) / (self.y1 - self.y0), z / self.h)

    def pt(self, face, s, t):
        """front/rear: s across -1..1, t up 0..1. side (sign by s2): s along 0..1, t up. top: s across, t along."""
        if face in ('front', 'rear'):
            p = (s * self.hw, self.y0 if face == 'front' else self.y1, t * self.h)
        elif face in ('left', 'right'):
            p = ((-1 if face == 'left' else 1) * self.hw, mix(self.y0, self.y1, s), t * self.h)
        else:
            p = (s * self.hw, mix(self.y0, self.y1, t), self.h)
        return Vector(self.move(self.rnd(*p)))

    def nrm(self, face, s, t):
        e = 0.004
        a = self.pt(face, s + e, t) - self.pt(face, s - e, t)
        b = self.pt(face, s, t + e) - self.pt(face, s, t - e)
        n = a.cross(b)
        if n.length < 1e-12:
            return Vector((0, 0, 1))
        n.normalize()
        if face in ('rear', 'left'):
            n = -n
        return n

    def mesh(self, nm, mat, grow=0.0, z0=None):
        X = axis(-self.hw, self.hw, self.r, self.n[0])
        Y = axis(self.y0, self.y1, self.r, self.n[1])
        Z = axis(0.0, self.h, self.r, self.n[2], extra=[c * self.h for c in self.creases])
        vid, vl, fc = {}, [], []

        def v(p):
            k = tuple(round(q, 5) for q in p)
            if k not in vid:
                vid[k] = len(vl)
                vl.append(self.move(self.rnd(*p)))
            return vid[k]

        def grid(A, B, mk, flip):
            for i in range(len(A) - 1):
                for j in range(len(B) - 1):
                    q = [v(mk(A[i], B[j])), v(mk(A[i + 1], B[j])), v(mk(A[i + 1], B[j + 1])), v(mk(A[i], B[j + 1]))]
                    fc.append(q[::-1] if flip else q)
        grid(X, Y, lambda a, b: (a, b, self.h), False)
        grid(X, Y, lambda a, b: (a, b, 0.0), True)
        grid(X, Z, lambda a, b: (a, self.y0, b), False)
        grid(X, Z, lambda a, b: (a, self.y1, b), True)
        grid(Y, Z, lambda a, b: (self.hw, a, b), False)
        grid(Y, Z, lambda a, b: (-self.hw, a, b), True)
        ob = C.mesh_obj(nm, vl, fc, mat)
        C.set_smooth(ob, True)
        return ob

    # -- pieces laid on, or cut into, the surface. poly: outline in face coordinates (star-shaped about its middle)
    def patch(self, nm, face, poly, off, mat, rings=5, mid=None):
        P = fine(poly)
        c = mid or tuple(np.mean(np.array(poly), 0))
        vs, fs = [], []
        for k in range(rings):
            f = 1 - k / rings
            for p in P:
                s, t = mix(c[0], p[0], f), mix(c[1], p[1], f)
                vs.append(tuple(self.pt(face, s, t) + self.nrm(face, s, t) * off))
        vs.append(tuple(self.pt(face, *c) + self.nrm(face, *c) * off))
        n = len(P)
        for k in range(rings - 1):
            for j in range(n):
                a, b = k * n + j, k * n + (j + 1) % n
                fs.append((a, b, b + n, a + n))
        for j in range(n):
            fs.append(((rings - 1) * n + j, (rings - 1) * n + (j + 1) % n, len(vs) - 1))
        ob = C.mesh_obj(nm, vs, fs, mat)
        face_out(ob, self.nrm(face, *c))
        C.set_smooth(ob, True)
        return ob

    def plug(self, face, poly, out, depth, mat, rings=3, taper=1.0):
        """The solid between the surface raised by `out` and sunk by `depth`: what a well is cut with."""
        P = fine(poly)
        c = tuple(np.mean(np.array(poly), 0))
        vs, fs, n = [], [], len(P)
        for off, tp in ((out, 1.0), (-depth, taper)):
            for k in range(rings):
                f = (1 - k / rings) * tp
                for p in P:
                    s, t = mix(c[0], p[0], f), mix(c[1], p[1], f)
                    vs.append(tuple(self.pt(face, s, t) + self.nrm(face, s, t) * off))
            vs.append(tuple(self.pt(face, *c) + self.nrm(face, *c) * off))
        m = rings * n + 1
        for q in (0, m):
            for k in range(rings - 1):
                for j in range(n):
                    a, b = q + k * n + j, q + k * n + (j + 1) % n
                    fs.append((a, b, b + n, a + n))
            for j in range(n):
                fs.append((q + (rings - 1) * n + j, q + (rings - 1) * n + (j + 1) % n, q + m - 1))
        for j in range(n):
            a, b = j, (j + 1) % n
            fs.append((a, a + m, b + m, b))
        ob = C.mesh_obj('plug', vs, fs, mat)
        solid_out(ob)
        return ob

    def line(self, nm, face, path, wid, mat, off=0.0008, closed=False, step=0.012):
        """A thin flat ribbon that follows the surface: a panel gap, a crease of chrome, a seal."""
        P = fine(path, closed, step)
        vs, fs = [], []
        pts = [self.pt(face, *p) for p in P]
        n = len(P)
        for i, p in enumerate(P):
            a = pts[(i - 1) % n] if closed or i else pts[i]
            b = pts[(i + 1) % n] if closed or i < n - 1 else pts[i]
            nr = self.nrm(face, *p)
            sd = (b - a).cross(nr)
            sd = sd.normalized() * wid / 2 if sd.length > 1e-9 else Vector((0, 0, 0))
            q = pts[i] + nr * off
            vs += [tuple(q - sd), tuple(q + sd)]
        for i in range(n if closed else n - 1):
            a, b = i * 2, ((i + 1) % n) * 2
            fs.append((a, b, b + 1, a + 1))
        ob = C.mesh_obj(nm, vs, fs, mat)
        face_out(ob, self.nrm(face, *P[n // 2]))
        C.set_smooth(ob, True)
        return ob

    def pipe(self, nm, face, path, rad, mat, off=0.0, closed=False, step=0.03, sides=8):
        P = fine(path, closed, step)
        pts = [self.pt(face, *p) + self.nrm(face, *p) * off for p in P]
        return C.poly_tube(nm, [tuple(p) for p in pts], rad, mat, closed=closed, sides=sides)


def fine(poly, closed=True, step=0.03):
    out, n = [], len(poly)
    for i in range(n if closed else n - 1):
        a, b = poly[i], poly[(i + 1) % n]
        k = max(1, int(math.ceil(math.hypot(b[0] - a[0], b[1] - a[1]) / step)))
        out += [(mix(a[0], b[0], j / k), mix(a[1], b[1], j / k)) for j in range(k)]
    if not closed:
        out.append(tuple(poly[-1]))
    return out


def soft(poly, r=0.25, n=5):
    """The outline with its corners rounded (r: how far along each side the rounding starts, 0-.5)."""
    out, m = [], len(poly)
    for i in range(m):
        p, a, b = poly[i], poly[i - 1], poly[(i + 1) % m]
        q0 = (mix(p[0], a[0], r), mix(p[1], a[1], r))
        q1 = (mix(p[0], b[0], r), mix(p[1], b[1], r))
        for k in range(n + 1):
            t = k / n
            out.append(tuple((1 - t) ** 2 * q0[j] + 2 * t * (1 - t) * p[j] + t * t * q1[j] for j in (0, 1)))
    return out


def flipx(poly):
    return [(-s, t) for s, t in poly]


def face_out(ob, n):
    ob.data.update()
    if sum((p.normal.dot(n) * p.area for p in ob.data.polygons)) < 0:
        ob.data.flip_normals()


def solid_out(ob):
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if bm.calc_volume(signed=True) < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()


def cut(ob, cutters, keep=0.3):
    for c in cutters:
        before, nm = len(ob.data.polygons), c.name
        a0 = sum(p.area for p in ob.data.polygons)
        m = ob.modifiers.new('bool', 'BOOLEAN')
        m.operation, m.object, m.solver = 'DIFFERENCE', c, 'EXACT'
        m.use_self = m.use_hole_tolerant = True
        m.material_mode = 'TRANSFER'          # the inside of a cut takes the cutter's material (a dark lamp well, not paint)
        ob = C.apply_mods(ob)
        bpy.data.objects.remove(c)
        a1 = sum(p.area for p in ob.data.polygons)
        if abs(a1 - a0) < 1e-4:
            print('CUT did nothing:', nm)
        if len(ob.data.polygons) < before * keep:
            raise RuntimeError('a cut ate the body')
    return ob


def keep_shine(ob, hull, mats, deg=50):
    """The cuts leave slivers and long thin triangles round every opening, and each shades its own way: dark steps along a wheel arch, blotches
    on a wing. The skin takes the shading of the whole hull it was cut from (its vertex normals, read at each corner), so a reflection runs
    straight over a cut's edge. The walls of the wells keep their own."""
    me, H = ob.data, hull.data
    H.calc_loop_triangles()
    tr = BVHTree.FromPolygons([v.co for v in H.vertices], [t.vertices for t in H.loop_triangles])
    vn, lt = [v.normal.copy() for v in H.vertices], H.loop_triangles
    keep = {i for i, m in enumerate(me.materials) if m and m.name.split('.')[0] in mats}
    lim, N = math.cos(math.radians(deg)), [Vector(n.vector) for n in me.corner_normals]
    n = 0
    for f in me.polygons:
        if f.material_index not in keep:
            continue
        mid = tr.find_nearest(f.center)
        if mid[0] is None or mid[3] > .004:
            continue
        for li in f.loop_indices:
            p = me.vertices[me.loops[li].vertex_index].co
            q, _, i, d = tr.find_nearest(p)
            if q is None or d > .004:
                continue
            a, b, c = lt[i].vertices
            w = poly_3d_calc([H.vertices[a].co, H.vertices[b].co, H.vertices[c].co], q)
            m = (vn[a] * w[0] + vn[b] * w[1] + vn[c] * w[2])
            if m.length > .1 and m.normalized().dot(f.normal) > lim:
                N[li] = m.normalized()
                n += 1
    me.normals_split_custom_set(N)
    me.update()
    return n


def turn(ob, m):
    ob.data.transform(m)
    ob.data.update()
    return ob


def word(txt, size, mat, depth=0.004, italic=0.0, space=1.0):
    """Raised letters lying in the XZ plane facing -Y, centred."""
    cu = bpy.data.curves.new('word', 'FONT')
    cu.body = txt
    cu.size = size
    cu.extrude = depth / 2
    cu.align_x = 'CENTER'
    cu.align_y = 'CENTER'
    cu.shear = italic
    cu.space_character = space
    cu.resolution_u = 3
    cu.materials.append(mat)
    ob = C.link(bpy.data.objects.new('word', cu))
    ob = C.apply_mods(ob)
    return turn(ob, Matrix.Rotation(math.pi / 2, 4, 'X'))


# ---------------------------------------------------------------------------------------------------------------- wheels
def spoke_loft(M, mat, path, cap=True):
    """path: [(radius, half width, z front, thickness, twist angle)] -> one shaped spoke."""
    rings = []
    for r, w, z, th, a in path:
        ca, sa = math.cos(a), math.sin(a)
        sec = [(-w, z + th), (-w * 0.92, z + th * 0.25), (-w * 0.55, z), (w * 0.55, z), (w * 0.92, z + th * 0.25), (w, z + th)]
        rings.append([(r * ca - x * sa, r * sa + x * ca, zz) for x, zz in sec])
    return C.loft('spoke', rings, mat, cap_start=cap, cap_end=cap)


def wheel(M, s, x, y, r, w):
    st, rr = s.get('rim', 'five'), r * s.get('rimr', 0.74)
    h = w / 2
    P = []
    sw = r - rr
    prof = [(rr - 0.012, -h + 0.03), (rr + sw * .12, -h + 0.004), (rr + sw * .45, -h - 0.007), (r - 0.03, -h + 0.004), (r - 0.008, -h + 0.022), (r, -h + 0.045),
            (r, h - 0.045), (r - 0.008, h - 0.022), (r - 0.03, h - 0.004), (rr + sw * .45, h + 0.007), (rr + sw * .12, h - 0.004), (rr - 0.012, h - 0.03)]
    P.append(C.lathe('tyre', prof, segs=72, mat=M['tyre'], cap=False))
    for zz in (-.5, -.18, .18, .5):
        P.append(C.lathe('groove', [(r + .0006, h * zz - .005), (r + .0006, h * zz + .005)], segs=72, mat=M['under'], cap=False))
    N = 72 if s.get('kind') != 'offroad' else 30
    for k in range(N):       # shoulder blocks: the cut edges of a tread
        a = TAU * k / N
        for sg in (-1, 1):
            if s.get('flush'):       # the cuts lie on the tyre's rounded shoulder, so none stands out past its edge
                for z0, z1, r0, r1 in ((h * .55, h - .045, r, r), (h - .045, h - .022, r, r - .008), (h - .022, h - .008, r - .008, r - .023)):
                    d = math.hypot(z1 - z0, r1 - r0)
                    b = C.rbox('blk', (.0012, r * TAU / N * .22, d), (0, 0, 0), M['under'], bev=0, uv=0)
                    b.data.transform(Matrix.Translation(((r0 + r1) / 2 + .0004, 0, sg * (z0 + z1) / 2)) @ Matrix.Rotation(math.atan2(r1 - r0, z1 - z0) * sg, 4, 'Y'))
                    P.append(turn(b, Matrix.Rotation(a, 4, 'Z')))
                continue
            b = C.rbox('blk', (.0015 if s.get('kind') != 'offroad' else .012, r * TAU / N * (.22 if s.get('kind') != 'offroad' else .6), h * .42), (r + (.0 if s.get('kind') != 'offroad' else .006), 0, sg * h * .74), M['under'] if s.get('kind') != 'offroad' else M['tyre'], bev=0, uv=0)
            P.append(turn(b, Matrix.Rotation(a, 4, 'Z')))
    if s.get('whitewall'):
        P.append(C.lathe('ww', [(rr + sw * .22, -h - .0045), (rr + sw * s.get('ww', .62), -h - .0085)], segs=64, mat=M['white'], cap=False))
    mt = M[{'dark': 'rimd', 'gold': 'gold', 'chrome': 'chrome'}.get(s.get('rimc'), 'rim')]
    lip = M['chrome'] if s.get('rimc') == 'chrome' else mt
    # barrel, stepped lip, bolt circle
    P.append(C.lathe('barrel', [(rr + .004, -h + .012), (rr + .004, -h + .02), (rr - .014, -h + .024), (rr - .02, -h + .05), (rr - .03, h - .03), (rr - .006, h - .012)], segs=64, mat=lip, cap=False))
    dish = -h + s.get('dish', .035)
    if st == 'steel':        # a chrome hub cap on a painted steel wheel
        P.append(C.lathe('steel', [(rr - .02, dish + .02), (rr * .8, dish), (rr * .62, dish + .01)], segs=56, mat=M['paint'], cap=False))
        P.append(C.lathe('hubcap', [(0, dish - .045), (rr * .12, dish - .043), (rr * .2, dish - .03), (rr * .26, dish - .034), (rr * .5, dish - .02), (rr * .62, dish), (rr * .64, dish + .012)], segs=56, mat=M['chrome'], cap=False))
    elif st == 'wire':
        P.append(C.lathe('hub', [(0, dish - .07), (.022, dish - .07), (.032, dish - .05), (.045, dish - .03), (.055, dish + .06), (0, dish + .06)], segs=28, mat=M['chrome']))
        for k in range(44):
            a = TAU * k / 44
            b = a + (.24 if k % 2 else -.24)
            z0 = dish - .02 if k % 4 < 2 else dish + .05
            P.append(C.poly_tube('w', [(.05 * math.cos(b), .05 * math.sin(b), z0), ((rr - .015) * math.cos(a), (rr - .015) * math.sin(a), dish + .015)], .0028, M['chrome'], closed=False, sides=5))
        for k in range(3):
            P.append(turn(C.rbox('ear', (.075, .02, .014), (.03, 0, dish - .062), M['chrome'], bev=.005), Matrix.Rotation(TAU * k / 3, 4, 'Z')))
    elif st == 'aero':       # flat covers with slots, an electric car's wheel
        P.append(C.lathe('disc', [(0, dish - .006), (rr * .3, dish - .008), (rr - .03, dish + .004), (rr - .018, dish + .014)], segs=64, mat=M['rimd']))
        for k in range(5):
            P.append(spoke_loft(M, M['rim'], [(rr * .22, .03, dish - .014, .02, TAU * k / 5), (rr * .6, .045, dish - .013, .02, TAU * k / 5 + .1), (rr - .022, .075, dish - .002, .02, TAU * k / 5 + .22)]))
    else:
        n, wd, tw, dbl = {'five': (5, .034, 0, 0), 'twin': (5, .017, 0, .17), 'multi': (10, .013, 0, .1), 'ten': (10, .015, .1, 0), 'turbine': (15, .013, .42, 0), 'mesh': (12, .009, .3, 0), 'six': (6, .036, 0, 0),
                          'deep': (5, .042, 0, 0), 'star': (7, .024, .1, .0)}[st]
        for k in range(n):
            a = TAU * k / n
            for da in ((-dbl, dbl) if dbl else ((-tw, tw) if st == 'mesh' else (0,))):
                e = da if dbl else 0
                t1 = da if st == 'mesh' else tw
                P.append(spoke_loft(M, mt, [(.045, wd * 1.15, dish + .012, .035, a + e * .35), (rr * .38, wd, dish + .016, .034, a + e * .6 + t1 * .3), (rr * .72, wd * .82, dish + .008, .03, a + e * .9 + t1 * .7),
                                                (rr - .012, wd * 1.25, dish - .004, .03, a + e + t1)]))
        P.append(C.lathe('hub', [(0, dish - .004), (.05, dish), (.078, dish + .012), (.082, dish + .06), (0, dish + .06)], segs=40, mat=mt))
        P.append(C.lathe('cap', [(0, dish - .012), (.024, dish - .011), (.03, dish - .003), (0, dish)], segs=28, mat=M['chrome']))
        for k in range(5):
            a = TAU * (k + .5) / 5
            P.append(turn(C.lathe('nut', [(0, dish - .012), (.009, dish - .012), (.011, dish + .006), (0, dish + .006)], segs=6, mat=M['chrome']), Matrix.Translation((.056 * math.cos(a), .056 * math.sin(a), 0))))
    if not s.get('bare_wheel'):      # drilled disc and caliper behind (not on the spare)
        P.append(C.lathe('rotor', [(.08, h * .1), (rr * .86, h * .1), (rr * .86, h * .1 + .028), (.08, h * .1 + .028)], segs=56, mat=M['disc']))
        P.append(C.lathe('bell', [(0, h * .1 - .03), (.085, h * .1 - .025), (.09, h * .1), (0, h * .1)], segs=36, mat=M['rimd']))
        cal = C.softbox('caliper', (.085, .26, .075), radius=.02, step=.03, mat=M['caliper'], loc=(rr * .74, 0, h * .1 + .004), uv=0)
        P.append(turn(cal, Matrix.Rotation(.35 if x < 0 else math.pi - .35, 4, 'Z')))
    o = C.join([C.apply_mods(p) for p in P], 'wheel')
    turn(o, Matrix.Rotation(-math.pi / 2 if x > 0 else math.pi / 2, 4, 'Y'))
    return turn(o, Matrix.Translation((x, y, r)))


# ------------------------------------------------------------------------------------------------------------------- car
class Car:
    def __init__(self, s):
        self.s = s
        self.L, self.W = s['L'], s['W']
        L, W = self.L, self.W
        self.fy, self.ry = -L / 2 + s['fw'], L / 2 - s['rw']
        self.top, self.bot = curve(s['top']), curve(s.get('bot', [(0, s['ride'] + .06), (.14, s['ride']), (.86, s['ride']), (1, s['ride'] + .1)]))
        self.wid = curve(s.get('wid', [(0, .9), (.16, .985), (.5, .965), (.8, 1.0), (1, .92)]))
        self.nose, self.tail = curve(s['nose']), curve(s['tail'])
        fl = s.get('flank', [(0, .075), (.18, .02), (.42, .0), (.68, .012), (.80, .0), (1, .055)])
        fc, fr = curve(fl), runs(fl)          # pressed metal: soft between its lines, the lines themselves only just there
        self.flank = fc if s.get('smooth') else (lambda c, q=(.55 if s.get('old') else .28): fc(c) * (1 - q) + fr(c) * q)
        R = s.get('round', .055)
        self.B = Hull(W, -L / 2, L / 2, 1.0 * s.get('bh', .62), R, self.body_at, n=(26, 92, 13), creases=[q for c, _ in s.get('flank', [(0, 0), (.18, 0), (.42, 0), (.68, 0), (.8, 0), (1, 0)])[1:-1] for q in (c - .018, c, c + .018)])
        c = s.get('cab')
        self.cab = c
        if c:
            self.K = Hull(c.get('wb', W - .1), -L / 2 + c['y0'], -L / 2 + c['y1'], .5, c.get('r', .06), self.cab_at, n=(18, 34, 10))

    # -- the body: a -1..1 across, b 0..1 nose to tail, c 0..1 sill to top
    def body_at(self, a, b, c):
        s, L, W = self.s, self.L, self.W
        zt, zb = self.top(b), self.bot(b)
        A = abs(a)
        fw, rw = (self.fy + L / 2) / L, (self.ry + L / 2) / L
        # raised wings over the wheels, falling away to the bonnet; a crowned bonnet
        wing = s.get('wing', .035) * (math.exp(-((b - fw) / .13) ** 2) + s.get('hip', 1.0) * math.exp(-((b - rw) / .13) ** 2)) * math.exp(-((A - .8) / .2) ** 2)
        crown = s.get('crown', .03) * (1 - A ** 2) - s.get('fall', .03) * A ** 3
        bulge = s.get('bulge', 0) * sm(.02, .1, b) * (1 - sm(.24, .34, b)) * (1 - sm(.3, .5, A))
        z = mix(zb, zt + (wing + crown + bulge), c ** s.get('cz', 1.0)) if c > 0 else zb
        w = W * self.wid(b) - self.flank(c)
        y = -L / 2 + b * L
        # nose and tail: their own profile, and swept back toward the corners. It dies out before the wheel arches, so an arch is
        # never bent by it; the flare is measured from where the metal really ends up
        n1 = min(.17, max(.09, (self.fy + L / 2 - s['wr'] * .72) / L))
        t1 = max(.83, min(.91, (self.ry + L / 2 + s['wr'] * .72) / L))
        k0, k1 = 1 - sm(0, n1, b), sm(t1, 1, b)
        y += k0 * (self.nose(c) + s.get('sweep', .16) * A ** 2.6) - k1 * (self.tail(c) + s.get('sweepr', .1) * A ** 2.8)
        zc = z
        for wy in (self.fy, self.ry):     # the flare round each arch
            d = math.hypot(y - wy, zc - s['wr'])
            ar = s['wr'] + s.get('gap', .05)
            w += s.get('flare', .03) * math.exp(-((d - ar) / s.get('flw', .1)) ** 2) * (1 if zc > s['wr'] * .35 else .5)
        x = a * w
        return (x, y, z)

    # -- the glasshouse: b 0..1 windscreen foot to back, c 0..1 waist to roof
    def cab_at(self, a, b, c):
        k, L = self.cab, self.L
        yb = (mix(k['y0'], k['y1'], b)) - L / 2
        yr = (mix(k['r0'], k['r1'], b)) - L / 2
        e = c ** k.get('arc', 1.0) if c > 0 else c
        y = mix(yb, yr, e)
        roof = k['h'] - k.get('drop', .03) * max(0, (b - .35)) ** 2 * 2.4 - k.get('dropf', .03) * max(0, .35 - b) ** 2 * 6
        zb = self.top(min(max((y + L / 2) / L, 0), 1)) - .09
        z = mix(zb, roof + k.get('crown', .03) * (1 - a * a), c)
        wb, wr = k.get('wb', self.W - .1), k['wr']
        taper = 1 - k.get('tap', .1) * sm(.45, 1, b) - .03 * (1 - sm(0, .3, b))
        w = (mix(wb, wr, max(c, 0) ** 1.25)) * taper + .012 * math.sin(math.pi * max(c, 0))
        A = abs(a)
        y += (1 - sm(0, .3, b)) * k.get('bow', .13) * A ** 2.2 * 1.0 - sm(.7, 1, b) * k.get('bowr', .1) * A ** 2.4
        return (a * w, y, z)

    def build(self):
        s, B, L, W = self.s, self.B, self.L, self.W
        M = self.M = mats(s)
        T = []            # finished parts
        body = B.mesh('body', M['paint'])
        cuts, wells = [], []
        both = lambda poly: (poly, flipx(poly))
        # cockpit: a tub under the glasshouse
        k = self.cab
        if k:
            y0, y1 = -L / 2 + k['y0'] + .1, -L / 2 + k.get('tub1', k['y1'] - .12)
            wt = k.get('wb', W - .1) - .085
            cuts.append(C.softbox('tub', (wt * 2, y1 - y0, 1.4), radius=.05, step=.3, mat=M['dark'], loc=(0, (y0 + y1) / 2, s['ride'] + .1 + .7), uv=0))
        # wheel arches, each its own well
        ar = s['wr'] + s.get('gap', .05)
        for wy in (self.fy, self.ry):
            for sx in (-1, 1):
                c = C.lathe('arch', [(0, -.21), (ar, -.21), (ar, .32), (0, .32)], segs=56, mat=M['under'])
                turn(c, Matrix.Translation((sx * (W - .15), wy, s['wr'])) @ Matrix.Rotation(sx * math.pi / 2, 4, 'Y'))
                solid_out(c)
                cuts.append(c)
        for face, poly, depth, m in s.get('holes', []):
            for q in (both(poly) if min(p[0] for p in poly) > 0 and face in ('front', 'rear', 'top') else (poly,)):
                cuts.append(B.plug(face, soft(q, .2), .05, depth, M[m], taper=.92))
        for face, poly, depth in s.get('vents', []):       # side openings, both flanks
            for f in ('left', 'right'):
                cuts.append(B.plug(f, soft(poly, .25), .05, depth, M['well'], taper=.85))
        for h in s['head']:
            fc, poly = h if isinstance(h, tuple) else ('front', h)
            for q in both(poly):
                cuts.append(B.plug(fc, soft(q, .22), .05, .07, M['well'], taper=.85))
        for poly in s['tails']:
            for q in (both(poly) if min(p[0] for p in poly) > .01 else (poly,)):
                cuts.append(B.plug('rear', soft(q, .22), .05, .05, M['well'], taper=.9))
        if s.get('bed'):
            u0, u1 = s['bed']
            wi = W - .16
            c = C.rbox('bed', (wi * 2, (u1 - u0) * L, 1.2), (0, -L / 2 + (u0 + u1) / 2 * L, s['bedz'] + .6), M['bed'], bev=.03, segs=2)
            cuts.append(C.apply_mods(c))
        self.boot = self.trunk()          # the trunk: a real opening, its lid a piece of its own that lifts (src/heroCars.js)
        if self.boot:
            cuts.append(B.plug('top', self.boot, .05, .3, M['trunk'], rings=6, taper=.95))
        self.hit = BVHTree.FromObject(body, bpy.context.evaluated_depsgraph_get())
        whole = C.link(bpy.data.objects.new('whole', body.data.copy()))
        body = cut(body, cuts)
        C.smooth_by_angle(body, 38)
        keep_shine(body, whole, {M['paint'].name.split('.')[0]})
        bpy.data.objects.remove(whole)
        T.append(body)
        if self.boot:
            cx, cy = np.mean(np.array(self.boot), 0)
            lid = B.plug('top', [(cx + (a - cx) * .993, cy + (b - cy) * .985) for a, b in self.boot], .0, .022, M['paint_lid'], rings=8)
            C.smooth_by_angle(lid, 38)
            T.append(lid)
        if k:
            T += self.glasshouse()
            T += self.cockpit()
        T += self.lamps() + self.grilles() + self.gaps() + self.arch_lips() + self.trim()
        for sx in (-1, 1):
            for wy, tw, wr in ((self.fy, s['tw'], s['wr']), (self.ry, s.get('twr', s['tw']), s['wr'])):
                T.append(wheel(M, s, sx * (W * self.wid((wy + L / 2) / L) + s.get('flare', .03) * .75 - tw / 2 - s.get('inset', .012)), wy, wr, tw))
        # a flat floor so nobody sees through from below
        T.append(C.rbox('floor', (W * 1.62, L * .78, .04), (0, 0, s['ride'] + .045), M['under'], bev=.01, uv=0))
        for sx in (-1, 1):
            T.append(C.poly_tube('axle', [(0, self.fy if sx < 0 else self.ry, s['wr']), (sx * W * .8, self.fy if sx < 0 else self.ry, s['wr'])], .035, M['under'], closed=False))
        extra = {'paint': 'paint_body', 'tint': s.get('paint'), 'family': 'hero', 'name': s['name'], 'maker': s['maker'],
                 'wheels': [list(C.blender_to_gltf((0, y, s['wr']))) for y in (self.fy, self.ry)]}
        return T, f"{s['maker']} {s['name']}: {s['desc']}", {}, extra, {'dir': (-.8, -1.0, .36), 'zoom': .92}

    def trunk(self):
        """the outline of the trunk lid on the deck, or None (a hatchback, a pickup, an engine behind the seats)"""
        s = self.s
        if s.get('bed') or s.get('engine') == 'mid':
            return None
        P = [p for f, p in s.get('lines', []) if f == 'top' and len(p) > 4 and min(b for _, b in p) > .6]
        if not P or any(f == 'rear' for f, _ in s.get('lines', [])):
            return None
        P = P[0][:-1]
        top = .952 if s.get('lip') or s.get('wing_up') else .982
        return soft([(a, min(b, top)) for a, b in P], .12)

    # ---- glasshouse: a hollow shell, its windows cut right through, glass and seals set in the openings
    def windows(self):
        k = self.cab
        p = k.get('pillar', .075)
        # behind a very raked screen the pillars are thin at the top: the two openings must not run into each other there
        top = .77 if self.s.get('engine') == 'mid' else .85
        W = {'front': [soft(k.get('frontwin', [(-.9, .2), (.9, .2), (top, .9 if top < .8 else .92), (-top, .9 if top < .8 else .92)]), .1)]}
        if k.get('back', True):
            W['rear'] = [soft(k.get('rearwin', [(-.82, .26), (.82, .26), (.77, .9), (-.77, .9)]), .12)]
        W['side'] = [soft(q, k.get('wsoft', .12)) for q in k['side']]
        return W

    def glasshouse(self):
        k, K, M, s = self.cab, self.K, self.M, self.s
        out = []
        shell = K.mesh('cabin', M['paint3'] if k.get('roof') == 'accent' else M['paint'])
        whole = C.link(bpy.data.objects.new('whole', shell.data.copy()))
        w = .04
        inner = Hull(K.hw, K.y0, K.y1, K.h, K.r, lambda a, b, c: tuple(np.array(self.cab_at(a * .93, .04 + b * .92, -.6 + c * 1.5))), n=(12, 24, 8)).mesh('inner', M['dark'])
        W = self.windows()
        cuts = [inner]
        for f, polys in W.items():
            for face in (('left', 'right') if f == 'side' else (f,)):
                for q in polys:
                    cuts.append(K.plug(face, q, .06, .11, M['rubber'], rings=3))
        shell = cut(shell, cuts)
        if k.get('open'):        # a convertible: only the windscreen frame stays
            yc = -self.L / 2 + k['open']
            shell = cut(shell, [C.apply_mods(C.rbox('roofoff', (3, 4, 2), (0, yc + 2, 1.5), M['rubber'], bev=0))], keep=.02)      # an open car keeps only its windscreen frame
        C.smooth_by_angle(shell, 38)
        keep_shine(shell, whole, {(M['paint3'] if k.get('roof') == 'accent' else M['paint']).name.split('.')[0]})
        bpy.data.objects.remove(whole)
        out.append(shell)
        for f, polys in W.items():
            if k.get('open') and f != 'front':
                continue
            for face in (('left', 'right') if f == 'side' else (f,)):
                for q in polys:
                    out.append(K.patch('glass', face, q, -.012, M['clear'], rings=6))
                    out.append(K.line('seal', face, q, .02, M['gloss'], off=.0012, closed=True))
                    if f == 'side' and s.get('chrome'):
                        out.append(K.pipe('bright', face, q, .006, M['chrome'], off=.002, closed=True))
        # wipers on the scuttle, parked
        for x0, x1 in ((-.62, .1), (.0, .7)):
            a = [K.pt('front', mix(x0, x1, t), .2 + .035 * math.sin(math.pi * t)) + K.nrm('front', mix(x0, x1, t), .22) * .012 for t in np.linspace(0, 1, 9)]
            out.append(C.poly_tube('wiper', [tuple(p) for p in a], .007, M['rubber'], closed=False, sides=6))
        if not k.get('open') and not s.get('old'):
            t = K.pt('top', 0, .86)
            fin = C.softbox('fin', (.045, .16, .062), radius=.02, step=.008, mat=M['gloss'], loc=(0, 0, 0), uv=0)
            for v in fin.data.vertices:      # a shark fin: narrow at the top, its front edge swept back, its foot spread on the roof
                u = min(1, max(0, (v.co.z + .031) / .062))
                v.co.x *= (1 - u) ** .8 * .95 + .16
                v.co.y = v.co.y * (1 - .62 * u ** 1.2) + .05 * u ** 1.3 + (t.y)
                v.co.z += t.z + .018
            out.append(fin)
        if k.get('rack'):
            for sg in (-1, 1):
                p = [K.pt('top', sg * .84, t) + Vector((0, 0, .045)) for t in np.linspace(.1, .92, 9)]
                out.append(C.poly_tube('rail', [tuple(q) for q in p], .014, M['gloss'], closed=False))
                for t in (.1, .5, .92):
                    q = K.pt('top', sg * .84, t)
                    out.append(C.rbox('foot', (.03, .07, .055), (q.x, q.y, q.z + .02), M['gloss'], bev=.008))
        return out

    def cockpit(self):
        s, k, M, L, W = self.s, self.cab, self.M, self.L, self.W
        out = []
        zf = s['ride'] + .12
        y0 = -L / 2 + k['y0']
        cowl = self.top(k['y0'] / L)
        wt = k.get('wb', W - .1) - .1
        lh = M['leather']
        yd = y0 + .42                                   # dashboard face
        out.append(C.softbox('dash', (wt * 2, .5, .26), radius=.07, step=.06, mat=M['dark'], loc=(0, y0 + .3, cowl - .1), uv=.4))
        out.append(C.softbox('dash2', (wt * 1.96, .1, .1), radius=.03, step=.06, mat=lh if not s.get('old') else M['paint'], loc=(0, yd + .11, cowl - .15), uv=.4))
        sx = -.37 if W > .8 else -.33                    # left-hand drive: the driver sits at -x (the car's left when facing -y is +x)
        sx = -sx
        if s.get('old'):
            for x in (sx - .09, sx + .09):
                out.append(turn(C.lathe('dial', [(0, 0), (.05, 0), (.058, -.012), (.05, -.014)], segs=28, mat=M['chrome']), Matrix.Translation((x, yd + .165, cowl - .1)) @ Matrix.Rotation(-math.pi / 2, 4, 'X')))
        else:
            out.append(C.rbox('cluster', (.3, .014, .1), (sx, yd + .1, cowl + .015), M['screen'], bev=.006))
            out.append(C.rbox('screen', (.34 if not s.get('big_screen') else .5, .014, .19 if not s.get('big_screen') else .28), (0, yd + .165, cowl - .1), M['screen'], bev=.008))
        # wheel
        ws = C.lathe('sw', [(.182, -.014), (.196, 0), (.182, .014), (.168, 0), (.182, -.014)], segs=48, mat=lh if s.get('old') else M['dark'], cap=False)
        hb = C.softbox('boss', (.13, .1, .04), radius=.018, step=.03, mat=M['dark'], uv=0)
        sp = [C.rbox('sp', (.34, .03, .012), (0, 0, 0), M['chrome'] if s.get('old') else M['gloss'], bev=.004), C.rbox('sp', (.03, .17, .012), (0, -.085, 0), M['gloss'], bev=.004)]
        o = C.join([C.apply_mods(p) for p in [ws, hb] + sp], 'steer')
        out.append(turn(o, Matrix.Translation((sx, yd + .33, cowl - .1)) @ Matrix.Rotation(math.radians(66), 4, 'X')))
        out.append(C.poly_tube('col', [(sx, yd + .33, cowl - .1), (sx, yd, cowl - .2)], .03, M['dark'], closed=False))
        # seats
        ys = y0 + k.get('seat', 1.0)
        hs = k['h']
        zc = max(zf + .1, hs - 1.02)

        def lid(x, y):          # how high the roof and back window are over a point: a seat stays under them
            f = x / self.K.hw
            q = sorted((v.y, v.z) for v in [self.K.pt('top', f, t) for t in np.linspace(.02, .98, 24)] + [self.K.pt('rear', f, t) for t in np.linspace(.02, .98, 24)])
            return float(np.interp(y, [v[0] for v in q], [v[1] for v in q]))

        def seat(x, y, wd=.5, back=True, bench=False, rec=.32):
            b = min(.62, hs - zc - .2 - .1)
            if not bench and not k.get('open'):
                top = .0 if s.get('old') else .18
                fits = lambda: all(zc + .13 + (b + top) * math.cos(rec) < lid(x + d, y + e + (b + top) * math.sin(rec)) - .07 for e in (.18, .36) for d in (-.13, .13))
                y1 = y - .24
                while not fits() and (b > .44 or y > y1):
                    if b > .44:
                        b -= .02
                    else:
                        y -= .02
                if not fits():
                    print('SEAT still touches the roof', s['name'])
            if bench and not k.get('open'):       # under a sloping back window: only as tall as the glass over it allows
                sl = sorted((q.y, q.z) for q in [self.K.pt('rear', 0, t) for t in np.linspace(.02, .98, 24)])
                while b > .2:
                    yt = y + .33 + b * math.sin(rec)
                    z = hs if yt < sl[0][0] else float(np.interp(yt, [v[0] for v in sl], [v[1] for v in sl]))
                    if zc + .13 + b * math.cos(rec) + (.0 if s.get('old') else .17) < z - .09:
                        break
                    b -= .03
                else:
                    return []
            P = [C.softbox('cush', (wd, .52, .17), radius=.06, step=.05, mat=lh, loc=(x, y, zc + .08))]
            bk = C.softbox('back', (wd * .96, .15, b), radius=.06, step=.05, mat=lh, loc=(0, 0, b / 2))
            P.append(turn(bk, Matrix.Translation((x, y + .26, zc + .13)) @ Matrix.Rotation(-rec, 4, 'X')))
            if not bench:
                for sg in (-1, 1):
                    P.append(C.softbox('bol', (.1, .5, .12), radius=.045, step=.05, mat=lh, loc=(x + sg * (wd / 2 - .02), y, zc + .15)))
                    q = C.softbox('bolb', (.1, .13, b * .75), radius=.045, step=.05, mat=lh, loc=(sg * (wd / 2 - .03), -.05, b * .42))
                    P.append(turn(q, Matrix.Translation((x, y + .26, zc + .13)) @ Matrix.Rotation(-rec, 4, 'X')))
            if not s.get('old'):
                for xh in ((x,) if not bench else (x - wd * .3, x + wd * .3)):
                    hd = C.softbox('head', (.26, .1, .17), radius=.045, step=.04, mat=lh, loc=(0, -.01, b + .09))
                    P.append(turn(hd, Matrix.Translation((xh, y + .26, zc + .13)) @ Matrix.Rotation(-rec, 4, 'X')))
            return P
        if s.get('bench'):
            out += seat(0, ys, wt * 1.86, bench=True)
        else:
            for x in (-abs(sx), abs(sx)):
                out += seat(x, ys)
            out.append(C.softbox('console', (.2, .95, .26), radius=.04, step=.07, mat=M['dark'], loc=(0, ys - .12, zc + .02), uv=.4))
            out.append(C.rbox('strip', (.1, .5, .008), (0, ys - .2, zc + .154), M['wood'] if s.get('lux') else M['gloss'], bev=.002))
            out.append(C.lathe('shift', [(0, 0), (.024, 0), (.03, .02), (.02, .045), (0, .05)], segs=20, mat=M['chrome']))
            turn(out[-1], Matrix.Translation((0, ys - .28, zc + .16)))
        for q in k.get('rows', []):
            got = seat(0, y0 + q, wt * 1.8, bench=True, rec=.3)
            if not got:          # no room for one there: a trimmed parcel shelf instead
                got = [C.softbox('shelf', (wt * 1.8, .7, .1), radius=.04, step=.07, mat=M['dark'], loc=(0, y0 + q - .05, zc + .12), uv=.4)]
            out += got
        if not k.get('open'):
            m = self.K.pt('front', 0, .86)
            out.append(C.softbox('mirror', (.22, .03, .06), radius=.013, step=.03, mat=M['dark'], loc=(0, m.y + .13, m.z - .03), uv=0))
        return out

    # ---- lamps
    def lamps(self):
        s, B, M = self.s, self.B, self.M
        out = []
        for h in s['head']:
            fc, poly = h if isinstance(h, tuple) else ('front', h)
            uph = B.h if fc == 'front' else self.L
            for q in (poly, flipx(poly)):
                P = soft(q, .22)
                out.append(B.patch('cover', fc, P, -.004, M['lens'], rings=5))
                out.append(B.line('lampseal', fc, P, .006, M['gloss'], closed=True))
                xs, ts = [p[0] for p in q], [p[1] for p in q]
                cx, cz = sum(xs) / len(q), sum(ts) / len(q)
                hw, hz = (max(xs) - min(xs)) / 2, (max(ts) - min(ts)) / 2
                kind = s.get('lamp', 'led')
                real = (max(ts) - min(ts)) * uph
                if kind == 'round':
                    r = min(hw * B.hw, hz * uph) * .84
                    p = B.pt(fc, cx, cz)
                    out.append(V.round_lamp(M, r, (p.x, p.y + .012, p.z)))
                    continue
                n = s.get('proj', 2)
                r = min(real * .3, hw * B.hw / n * .72)
                aim = (B.nrm(fc, cx, cz) * .35 + Vector((0, -1, 0))).normalized() if fc != 'front' else B.nrm(fc, cx, cz)
                for i in range(n):              # projectors: a chrome bowl, a ring, a glass eye
                    u = cx + hw * (0 if n == 1 else mix(-.52, .52, i / (n - 1)))
                    p = B.pt(fc, u, mix(cz, at_x(q, u), .9)) + B.nrm(fc, cx, cz) * -.04
                    e = [C.lathe('bowl', [(r * 1.25, -.022), (r * 1.1, -.016), (r * .95, .004), (r * .5, .02), (0, .024)], segs=28, mat=M['chrome'], cap=False),
                         C.lathe('eye', [(0, -.012), (r * .35, -.01), (r * .62, -.002), (r * .74, .012)], segs=24, mat=M['head'], cap=False)]
                    o = C.join([C.apply_mods(x) for x in e], 'proj')
                    out.append(turn(o, Matrix.Translation(p) @ Vector((0, 0, -1)).rotation_difference(aim).to_matrix().to_4x4()))
                # the daytime light: a tube along the lamp's own lower (or upper) edge
                e = sorted(((p[0], p[1]) for p in soft([(mix(cx, a, .86), mix(cz, b, .8)) for a, b in q], .2)), key=lambda p: p[0])
                up = s.get('drl', 'low') == 'high'
                edge = [p for p in e if (p[1] >= at_x(q, p[0])) == up]
                if len(edge) > 3:
                    out.append(B.pipe('drl', fc, edge, .0055, M['head'], off=-.014, step=.02, sides=6))
        for poly in s['tails']:
            wide = min(p[0] for p in poly) <= .01
            for q in ((poly,) if wide else (poly, flipx(poly))):
                P = soft(q, .22)
                out.append(B.patch('tcover', 'rear', P, -.003, M['lensr'], rings=5))
                out.append(B.line('tseal', 'rear', P, .006, M['gloss'], closed=True))
                xs, ts = [p[0] for p in q], [p[1] for p in q]
                cx, cz = sum(xs) / len(q), sum(ts) / len(q)
                if s.get('tail_kind') == 'round':
                    hw = (max(xs) - min(xs)) / 2 * B.hw
                    hz = (max(ts) - min(ts)) / 2 * B.h
                    r = min(hw, hz) * .8
                    p = B.pt('rear', cx, cz)
                    o = C.lathe('trnd', [(0, .004), (r * .45, .003), (r * .5, -.004), (r * .86, -.002), (r * .95, .006), (r * 1.05, .01), (r * 1.1, -.004)], segs=36, mat=M['tail'], cap=False)
                    out.append(turn(o, Matrix.Translation((p.x, p.y - .006, p.z)) @ Matrix.Rotation(-math.pi / 2, 4, 'X')))
                    continue
                for f in ((.8, .5) if not s.get('tail_line') else (.72,)):     # light guides: nested outlines glowing under the red cover
                    out.append(B.pipe('guide', 'rear', soft([(mix(cx, a, f), mix(cz, b, f)) for a, b in q], .22), .0048, M['tail'], off=-.012, closed=True, step=.02, sides=6))
                out.append(B.patch('trefl', 'rear', soft([(mix(cx, a, .32), mix(cz, b, .3)) for a, b in q], .2), -.02, M['tail'], rings=2))
        return out

    # ---- grille: real bars or a honeycomb set back in the opening
    def grilles(self):
        s, B, M = self.s, self.B, self.M
        out = []
        for g in s.get('grille', []):
            face, poly, kind = g[0], g[1], g[2]
            m = M[g[3]] if len(g) > 3 else M['mesh']
            for q in ((poly, flipx(poly)) if min(p[0] for p in poly) > .01 else (poly,)):
                xs, ts = [p[0] for p in q], [p[1] for p in q]
                x0, x1, t0, t1 = min(xs), max(xs), min(ts), max(ts)
                if len(g) > 4:
                    out.append(B.pipe('surround', face, soft(q, .2), g[4], m if kind != 'hex' else M['chrome'], off=.003, closed=True, step=.02))
                sp = lambda t: span(q, t)
                if kind == 'bars':
                    n = max(3, int((t1 - t0) * B.h / .032))
                    for i in range(1, n):
                        t = mix(t0, t1, i / n)
                        a, b = sp(t)
                        if b - a > .03:
                            out.append(B.pipe('bar', face, [(a, t), (b, t)], .006, m, off=-.02, step=.04, sides=6))
                elif kind == 'vert':
                    n = max(4, int((x1 - x0) * B.hw / .045))
                    qv = [(b, a) for a, b in q]
                    for i in range(1, n):
                        x = mix(x0, x1, i / n)
                        a, b = span(qv, x)
                        if b - a > .03:
                            out.append(B.pipe('bar', face, [(x, a), (x, b)], .008, m, off=-.012, step=.05, sides=6))
                else:        # honeycomb from three families of thin rods
                    dx, dt = .036 / B.hw, .036 / B.h
                    n = int((x1 - x0) / dx) + 1
                    rows = int((t1 - t0) / dt) + 1
                    for j in range(rows * 2 + 1):
                        t = t0 + j * dt / 2
                        a, b = sp(min(max(t, t0 + 1e-3), t1 - 1e-3))
                        if b - a < .02:
                            continue
                        pts, i = [], 0
                        x = a
                        while x <= b:
                            pts.append((x, min(max(t + (dt / 4 if i % 2 else -dt / 4), t0), t1)))
                            x += dx / 2
                            i += 1
                        if len(pts) > 1:
                            out.append(B.pipe('hex', face, pts, .0028, m, off=-.03, step=1, sides=4))
        return out

    # ---- shut lines, handles, fuel flap
    def gaps(self):
        s, B, M = self.s, self.B, self.M
        out = []
        for face, path in s.get('lines', []):
            if self.boot and face == 'top' and len(path) > 4 and min(b for _, b in path) > .6:
                continue            # the lid has its own edge
            for f in (('left', 'right') if face == 'side' else (face,)):
                out.append(B.line('gap', f, path, .0065, M['under']))
        for u, t in s.get('handles', []):
            for f, sg in (('left', -1), ('right', 1)):
                p, n = B.pt(f, u, t), B.nrm(f, u, t)
                if s.get('old'):
                    out.append(C.softbox('handle', (.022, .17, .026), radius=.01, step=.02, mat=M['chrome'], loc=tuple(p + n * .024), uv=0))
                    out.append(C.lathe('btn', [(0, -.02), (.016, -.02), (.018, .0), (0, .0)], segs=16, mat=M['chrome']))
                    turn(out[-1], Matrix.Translation(p + n * .012 + Vector((0, .1, 0))) @ Matrix.Rotation(sg * math.pi / 2, 4, 'Y'))
                else:
                    hw = .1 / self.L
                    out.append(B.patch('scoop', f, soft([(u - hw, t - .035), (u + hw, t - .035), (u + hw, t + .035), (u - hw, t + .035)], .4), .0009, M['gloss'], rings=2))
                    out.append(C.softbox('handle', (.016, .18, .022), radius=.0078, step=.02, mat=M['paint'], loc=tuple(p + n * .017), uv=0))
        u, t = s.get('fuel', (.86, .72))
        c = [(u + .017 * math.cos(a), t + .075 * math.sin(a)) for a in np.linspace(0, TAU, 17)[:-1]]
        out.append(B.line('fuel', 'right', c, .005, M['under'], closed=True))
        return out

    def side_x(self, y, z):
        h = self.hit.ray_cast(Vector((3, y, z)), Vector((-1, 0, 0)))
        return h[0].x if h[0] else self.W

    def arch_lips(self):
        s, M = self.s, self.M
        out = []
        ar = s['wr'] + s.get('gap', .05)
        for wy in (self.fy, self.ry):
            zb = self.bot((wy + self.L / 2) / self.L)
            a0 = math.asin(max(-1, min(1, (zb + .01 - s['wr']) / ar)))
            pts = []
            for i in range(41):
                a = mix(a0, math.pi - a0, i / 40)
                y, z = wy + (ar + .001) * math.cos(a), s['wr'] + (ar + .001) * math.sin(a)
                pts.append((self.side_x(y, z), y, z))
            m = M['plastic'] if s.get('cladding') else (M['chrome'] if s.get('chrome') and s.get('old') else M['paint'])
            for sg in (-1, 1):
                if s.get('cladding'):
                    vs, fs = [], []
                    for x, y, z in pts:
                        dy, dz = (y - wy) / ar, (z - s['wr']) / ar
                        w2 = s['cladding']
                        x2 = self.side_x(y + dy * w2, max(z + dz * w2, zb))
                        vs += [(sg * (x + .012), y, z), (sg * (x + .016), y + dy * w2 * .6, z + dz * w2 * .6), (sg * (x2 + .002), y + dy * w2, z + dz * w2), (sg * (x - .05), y, z)]
                    for i in range(len(pts) - 1):
                        for j, l in ((0, 1), (1, 2), (3, 0)):
                            fs.append((i * 4 + j, i * 4 + l, i * 4 + 4 + l, i * 4 + 4 + j))
                    o = C.mesh_obj('clad', vs, fs, m)
                    face_out(o, Vector((sg, 0, 0)))
                    C.set_smooth(o, True)
                    out.append(o)
                else:
                    out.append(C.poly_tube('lip', [(sg * (x - .004), y, z) for x, y, z in pts], .009, m, closed=False, sides=8))
        return out

    # ---- mirrors, sills, bumpers, exhausts, wing, plates, badges
    def trim(self):
        s, B, M, L, W = self.s, self.B, self.M, self.L, self.W
        out = []
        k = self.cab
        my = -L / 2 + s.get('mirror', k['y0'] + .36 if k else 1.4)
        for sg in (-1, 1):
            foot = B.pt('top', sg * .9, (my + .05 + L / 2) / L)      # where the arm grows out of the metal
            x, mz = sg * max(W * .9, abs(foot.x) + .05), foot.z + .085
            fp = tuple(foot + Vector((-sg * .02, .0, -.03)))
            if s.get('old'):
                out.append(C.poly_tube('stalk', [fp, (x, my, mz - .035)], .008, M['chrome'], closed=False))
                out.append(turn(C.lathe('mir', [(0, .03), (.04, .024), (.06, .006), (.062, 0), (0, 0)], segs=28, mat=M['chrome']), Matrix.Translation((x, my, mz + .02)) @ Matrix.Rotation(math.pi / 2, 4, 'X')))
            else:
                e = (x + sg * .05, my + .005, mz + .005)
                rings = []
                for q in np.linspace(0, 1, 7):         # a blade of an arm, wide at the body, up and out to the head
                    c = [mix(fp[i], e[i], q) for i in range(3)]
                    c[2] += .012 * math.sin(math.pi * q)
                    wy, wz = mix(.062, .03, q), mix(.016, .011, q)
                    rings.append([(c[0], c[1] + wy * math.cos(a), c[2] + wz * math.sin(a)) for a in [TAU * j / 14 for j in range(14)]])
                arm = C.loft('mirarm', rings, M['gloss'], cap_start=True, cap_end=True)
                solid_out(arm)
                out.append(arm)
                hd = C.softbox('mirhead', (.2, .1, .125), radius=.043, step=.02, mat=M['paint'], uv=0,
                               deform=lambda co, h, r: np.column_stack([co[:, 0], co[:, 1] * (1 - .35 * (co[:, 0] * sg > 0) * np.abs(co[:, 0]) / h[0]) - .0, co[:, 2] * (1 - .25 * np.clip(co[:, 0] * sg / h[0], 0, 1))]))
                R = Matrix.Translation((x + sg * .1, my, mz + .05)) @ Matrix.Rotation(sg * -.16, 4, 'Z')
                out.append(turn(hd, R))
                out.append(turn(C.softbox('mirglass', (.165, .008, .094), radius=.0038, step=.05, mat=M['chrome'], loc=(-sg * .004, .049, 0), uv=0), R))
                out.append(turn(C.softbox('ind', (.09, .012, .012), radius=.005, step=.03, mat=M['amber'], loc=(sg * .03, -.047, .012), uv=0), R))
        if s.get('fins'):       # tail fins: a tapering blade that grows out of the wing's top edge to a point past the tail
            for sg in (-1, 1):
                rings = []
                for i in range(25):
                    q = i / 24
                    u = mix(.6, .985, q)
                    p = B.pt('top', sg * .9, u)
                    hh = .015 + .25 * q ** 1.6
                    ln, wd = hh * .22, mix(.05, .075, q)
                    rings.append([(p.x + sg * (math.cos(a) * mix(wd, .012, max(0, math.sin(a)) ** .8) + .02 * max(0, math.sin(a))),
                                   p.y + ln * max(0, math.sin(a)), p.z - .03 + (hh + .03) * max(0, math.sin(a)) - .02 * (math.sin(a) < 0))
                                  for a in [TAU * j / 20 for j in range(20)]])
                f = C.loft('fin', rings, M['paint'], cap_start=True, cap_end=True)
                solid_out(f)
                out.append(f)
                out.append(C.poly_tube('fintrim', [(sum(v[0] for v in r[4:7]) / 3, r[5][1], r[5][2]) for r in rings], .006, M['chrome'], closed=False))
        if s.get('sill'):       # a blade along the sill
            for f, sg in (('left', -1), ('right', 1)):
                u0, u1 = (self.fy + s['wr'] + .08 + L / 2) / L, (self.ry - s['wr'] - .08 + L / 2) / L
                rings = []
                for u in np.linspace(u0, u1, 16):
                    p = B.pt(f, u, .1)
                    z = self.bot(u)
                    rings.append([(p.x - sg * .06, p.y, z - .005), (p.x + sg * s['sill'], p.y, z - .012), (p.x + sg * s['sill'], p.y, z + .008), (p.x + sg * .004, p.y, z + .05), (p.x - sg * .06, p.y, z + .05)])
                out.append(C.loft('sill', rings, M['carbon'] if s.get('carbon') else M['gloss'], cap_start=True, cap_end=True, smooth=False))
        if s.get('split'):      # front splitter and rear diffuser with fins
            for face, d in (('front', -1), ('rear', 1)):
                r0, r1 = [], []
                for a in np.linspace(-.93, .93, 25):
                    p = B.pt(face, a, .05)
                    r0.append((p.x, p.y + d * s['split'], p.z - .03))
                    r1.append((p.x * .97, p.y - d * .22, p.z - .03))
                vs = r0 + r1 + [(x, y, z + .016) for x, y, z in r0 + r1]
                n = len(r0)
                fs = []
                for i in range(n - 1):
                    fs += [(i, i + 1, n + i + 1, n + i), (2 * n + i, 3 * n + i, 3 * n + i + 1, 2 * n + i + 1), (i, 2 * n + i, 2 * n + i + 1, i + 1)]
                o = C.mesh_obj('split', vs, fs, M['carbon'])
                solid_out(o)
                out.append(o)
            for i in range(6):
                x = mix(-.5, .5, i / 5) * W
                p = B.pt('rear', x / W, .08)
                out.append(C.rbox('fin', (.01, .3, .1), (x, p.y - .1, p.z - .03), M['carbon'], bev=.003))
        if s.get('bumper'):     # chrome blade bumpers of the old cars
            for face, d in (('front', -1), ('rear', 1)):
                t = s['bumper']
                pts = [B.pt(face, a, t) + Vector((0, d * .075, 0)) for a in np.linspace(-.97, .97, 33)]
                sec = [(-.0, -.055), (.03, -.05), (.045, -.02), (.05, .0), (.045, .02), (.03, .05), (0, .055)]
                out.append(C.loft('bumper', [[(p.x, p.y + d * a, p.z + b) for a, b in sec] for p in pts], M['chrome'], cap_start=True, cap_end=True))
                for a in s.get('guards', (-.36, .36)):
                    p = B.pt(face, a, t)
                    out.append(C.softbox('guard', (.07, .07, .17), radius=.03, step=.02, mat=M['chrome'], loc=(p.x, p.y + d * .125, p.z + .02), uv=0))
        for x, t, r in s.get('pipes', []):
            for sg in ((-1, 1) if x else (1,)):
                p = B.pt('rear', sg * x, t)
                o = C.lathe('tip', [(r * .78, .1), (r * .78, .0), (r * .9, -.012), (r, -.008), (r, .1)], segs=32, mat=M['chrome'], cap=False)
                bk = C.lathe('tipin', [(0, .06), (r * .8, .06)], segs=24, mat=M['under'])
                o = C.join([C.apply_mods(o), C.apply_mods(bk)], 'exh')
                out.append(turn(o, Matrix.Translation((p.x, p.y + .03, p.z)) @ Matrix.Rotation(math.pi / 2, 4, 'X')))
        if s.get('wing_up'):
            hgt, ch = s['wing_up']
            p = B.pt('top', 0, .955)
            wn = C.softbox('wing', (W * 1.72, ch, .035), radius=.016, step=(.08, .02, .02), mat=M['carbon'], uv=0,
                           deform=lambda co, h, r: np.column_stack([co[:, 0], co[:, 1] + .1 * (co[:, 0] / h[0]) ** 2, co[:, 2] * (1 - .55 * (co[:, 1] / h[1] + 1) / 2) - .03 * (1 - (co[:, 0] / h[0]) ** 2) + .02 * (co[:, 1] / h[1])]))
            out.append(turn(wn, Matrix.Translation((0, p.y + .03, p.z + hgt))))
            for sg in (-1, 1):
                q = B.pt('top', sg * .52, .94)
                out.append(C.rbox('strut', (.012, .09, hgt), (sg * .52 * W, p.y, (q.z + p.z + hgt - .03) / 2), M['carbon'], bev=.004))
                out.append(C.rbox('endp', (.008, ch * 1.02, .06), (sg * W * .86, p.y + .13, p.z + hgt + .004), M['carbon'], bev=.004))
        if s.get('lip'):
            vs = []
            for a in np.linspace(-.9, .9, 25):
                p = B.pt('top', a, .975)
                vs.append([(p.x, p.y - .11, p.z - .004), (p.x, p.y - .02, p.z + s['lip'] * .75), (p.x, p.y + .035, p.z + s['lip']), (p.x, p.y + .035, p.z + s['lip'] - .014), (p.x, p.y, p.z - .01)])
            out.append(C.loft('ducktail', vs, M['paint'] if not s.get('carbon') else M['carbon'], cap_start=True, cap_end=True))
        for path, wdt, m in s.get('stripes', []):    # painted stripes along the bonnet, roof and tail
            for sg in (-1, 1):
                out.append(B.line('stripe', 'top', [(sg * a, b) for a, b in path], wdt, M[m], off=.0006))
        if s.get('stripes') and k:
            for sg in (-1, 1):
                path, wdt, m = s['stripes'][0]
                out.append(self.K.line('stripe', 'top', [(sg * path[0][0], .03), (sg * path[0][0], .97)], wdt, M[m], off=.0006))
        for face, path, r, m in s.get('mould', []):
            for f in (('left', 'right') if face == 'side' else (face,)):
                out.append(B.pipe('mould', f, path, r, M[m], off=r * .3, step=.02))
        for hx, hb, wd, ln, hh in s.get('scoop', []):
            p = B.pt('top', hx, hb)
            sc = C.softbox('scoop', (wd, ln, hh), radius=min(.03, hh * .4), step=.03, mat=M['paint'], uv=0,
                           deform=lambda co, h, r: np.column_stack([co[:, 0] * (1 - .12 * (co[:, 1] / h[1] + 1) / 2), co[:, 1], co[:, 2] * (1 - .6 * (co[:, 1] / h[1] + 1) / 2)]))
            # it lies along the hood: every point is lifted from the hood right under it, not from one level
            hs = sorted((q.y, q.z) for q in (B.pt('top', hx, max(.01, min(.99, hb + (i / 24 - .5) * .3))) for i in range(25)))
            hood = lambda y: float(np.interp(y, [a for a, _ in hs], [b for _, b in hs]))
            turn(sc, Matrix.Translation((p.x, p.y, 0)))
            for v in sc.data.vertices:
                v.co.z += hood(v.co.y) + hh * .3
            out.append(sc)
            y0 = p.y - ln / 2
            out.append(C.rbox('scoopin', (wd * .86, .02, hh * .5), (p.x, y0 - .001, hood(y0) + hh * .42), M['under'], bev=.006))
        if s.get('spare'):
            p = B.pt('rear', 0, .8)
            o = wheel(M, dict(s, rim=s.get('rim'), bare_wheel=True), 1, 0, s['wr'], s['tw'])
            turn(o, Matrix.Translation((0, 0, -s['wr'])))
            turn(o, Matrix.Translation((0, p.y + s['tw'] / 2 + .05, p.z + .1)) @ Matrix.Rotation(math.pi / 2, 4, 'Z') @ Matrix.Translation((-1, 0, 0)))
            out.append(o)
        # plates and badges
        for face, d in (('rear', 1),) + ((('front', -1),) if s.get('fplate') else ()):
            t = s.get('plate', .38) if face == 'rear' else s.get('fplate')
            p = B.pt(face, 0, t)
            e = [C.rbox('plate', (.31, .008, .155), (0, 0, 0), M['plate'], bev=.003), C.rbox('pframe', (.325, .006, .17), (0, .003, 0), M['gloss'], bev=.004)]
            tx = word(s.get('reg', 'EMP 001'), .062, M['screen'] if False else M['under'], .002)
            turn(tx, Matrix.Translation((0, -.0055, -.008)))
            tx2 = word('EMPIRE CITY', .02, M['blue'], .002)
            turn(tx2, Matrix.Translation((0, -.0055, .058)))
            o = C.join([C.apply_mods(x) for x in e + [tx, tx2]], 'plate')
            if d > 0:
                turn(o, Matrix.Rotation(math.pi, 4, 'Z'))
            out.append(turn(o, Matrix.Translation((0, p.y + d * .012, p.z))))
        out += self.badge('front', s.get('fbadge', .8), .045)
        out += self.badge('rear', s.get('rbadge', .78), .04)
        tw = word(s['name'].upper(), .05, M['chrome'], .006, italic=.15, space=1.3)
        p, n = B.pt('rear', s.get('namex', .52), s.get('namet', .7)), B.nrm('rear', s.get('namex', .52), s.get('namet', .7))
        R = Vector((0, 1, 0)).rotation_difference(n).to_matrix().to_4x4()
        out.append(turn(tw, Matrix.Translation(p + n * .003) @ R @ Matrix.Rotation(math.pi, 4, 'Z')))
        return out

    def badge(self, face, t, r):
        """Our makers' own marks, on a small shield, laid on the nose and tail."""
        M, B = self.M, self.B
        mk = self.s['maker']
        P = [C.lathe('disc', [(0, -.005), (r * .92, -.004), (r, 0), (0, .001)], segs=36, mat=M['gloss']), C.lathe('ring', [(r * .86, -.005), (r * .93, -.009), (r * 1.02, -.002)], segs=36, mat=M['chrome'], cap=False)]
        for o in P:
            turn(o, Matrix.Rotation(-math.pi / 2, 4, 'X'))
        sh = {'Corsario': [[(-.6, .45), (0, -.65), (.6, .45), (.3, .3), (0, -.2), (-.3, .3)]],
              'Brawn': [[(-.6, .3), (-.2, .3), (0, .05), (.2, .3), (.6, .3), (.32, -.4), (-.32, -.4)]],
              'Regent': [[(-.55, -.35), (-.6, .3), (-.27, 0), (0, .5), (.27, 0), (.6, .3), (.55, -.35)]],
              'Halden': [[(-.5, -.5), (-.5, .5), (-.24, .5), (-.24, .12), (.24, .12), (.24, .5), (.5, .5), (.5, -.5), (.24, -.5), (.24, -.12), (-.24, -.12), (-.24, -.5)]],
              'Kitsune': [[(-.55, .5), (-.2, .15), (.2, .15), (.55, .5), (.4, -.15), (0, -.6), (-.4, -.15)]],
              'Volta': [[(.15, .65), (-.4, -.1), (-.05, -.1), (-.15, -.65), (.4, .1), (.05, .1)]],
              'Stonecrest': [[(-.65, -.35), (-.2, .4), (0, .08), (.2, .3), (.65, -.35)]]}.get(mk, [[(-.5, 0), (0, .5), (.5, 0), (0, -.5)]])
        for poly in sh:
            bm = bmesh.new()
            f = bm.faces.new([bm.verts.new((x * r, -.0075, z * r)) for x, z in poly])
            e = bmesh.ops.extrude_face_region(bm, geom=[f])
            for v in e['geom']:
                if isinstance(v, bmesh.types.BMVert):
                    v.co.y += .006
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            me = bpy.data.meshes.new('mark')
            bm.to_mesh(me)
            bm.free()
            me.materials.append(M['chrome'])
            P.append(C.link(bpy.data.objects.new('mark', me)))
        o = C.join([C.apply_mods(x) for x in P], 'badge')
        n = B.nrm(face, 0, t)
        R = Vector((0, -1, 0)).rotation_difference(n).to_matrix().to_4x4()
        return [turn(o, Matrix.Translation(B.pt(face, 0, t) + n * .003) @ R)]


def span(poly, t):
    xs = []
    n = len(poly)
    for i in range(n):
        (x0, t0), (x1, t1) = poly[i], poly[(i + 1) % n]
        if (t0 <= t < t1) or (t1 <= t < t0):
            xs.append(mix(x0, x1, (t - t0) / (t1 - t0)))
    return (min(xs), max(xs)) if len(xs) > 1 else (0, 0)


def at_x(poly, x):
    a, b = span([(q, p) for p, q in poly], x)
    return (a + b) / 2 if b > a else sum(p[1] for p in poly) / len(poly)


from hero_specs import CARS  # noqa: E402

BUILDERS = {'h_' + k: (lambda s=v: Car(s).build()) for k, v in CARS.items()}


def shots(ob, name, cam=None):
    """The preview: painted in its showroom colour, from the front, the back and the side (out/vehicles/<id>.png)."""
    s = CARS[name[2:]]
    sc = bpy.context.scene
    keep = {}
    h = s['paint'].lstrip('#')
    col = tuple((int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4))
    b = C.MATS['paint_body'].node_tree.nodes['Principled BSDF']
    old = tuple(b.inputs['Base Color'].default_value)
    b.inputs['Base Color'].default_value = (*col, 1)
    if 'paint_lid' in C.MATS: C.MATS['paint_lid'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*col, 1)
    if os.environ.get('FULL'):
        C._preview(ob, name, cam)
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = int(os.environ.get('SPP', 40))
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 6
    sc.cycles.transparent_max_bounces = 10
    sc.render.threads_mode = 'FIXED'
    sc.render.threads = 3
    sc.render.resolution_x, sc.render.resolution_y = 960, 540
    sc.view_settings.view_transform = 'AgX'
    w = bpy.data.worlds.new('hall')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (.5, .52, .56, 1)
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = .35
    sc.world = w
    add = []
    fm = bpy.data.materials.new('hallfloor')
    fm.use_nodes = True
    fb = fm.node_tree.nodes['Principled BSDF']
    fb.inputs['Base Color'].default_value = (.09, .09, .1, 1)
    fb.inputs['Roughness'].default_value = .25
    add.append(C.grid('hallfloor', 60, 60, 1, 1, 0.0, mat=fm))
    for y in (-3.6, -1.2, 1.2, 3.6):       # long strip lights, for the reflections that show a body's shape
        ld = bpy.data.lights.new('strip', 'AREA')
        ld.shape = 'RECTANGLE'
        ld.size, ld.size_y, ld.energy = 7, .5, 190
        lo = C.link(bpy.data.objects.new('strip', ld))
        lo.location = (0, y, 4.2)
        add.append(lo)
    cd = bpy.data.cameras.new('cam')
    cd.lens = 46
    co = C.link(bpy.data.objects.new('cam', cd))
    add.append(co)
    sc.camera = co
    L = s['L'] if s['L'] > 3 else s['L'] * 1.12      # a bike stands taller for its length
    out = []
    for k, (d, z) in enumerate((((-.72, -1, 0), 1.25), ((.75, 1, 0), 1.45), ((-1, 0, 0), .95))):
        v = Vector(d).normalized() * (L * 1.33)
        co.location = (v.x, v.y, z)
        t = Vector((0, 0, .55))
        co.rotation_euler = (t - co.location).to_track_quat('-Z', 'Y').to_euler()
        f = os.path.join(C.PREVIEW_DIR, f'{name}{"_" + "abc"[k]}.png')
        sc.render.filepath = f
        sc.render.image_settings.file_format = 'PNG'
        bpy.ops.render.render(write_still=True)
        out.append(f)
    for a in add:
        bpy.data.objects.remove(a)
    b.inputs['Base Color'].default_value = old
    return out[0]


C._preview, C.render_preview = C.render_preview, shots

if __name__ == '__main__':
    C.run(BUILDERS)
