"""Public buildings, the outside (src/venues.js stands them on their lots; the inside is a floor plan, src/precinct.js).
    .tools/blender.sh -b -t 2 --python tools/city/civic.py -- precinct
Fronts face -Y (the game's +Z). Origin = the middle of the building at ground level. Every wall is laid in cut-stone blocks round its
openings; windows sit in their reveals with frames, mullions and sills; nothing here is a stand-in box.
"""
import os, sys, math, random
import bpy
from mathutils import Matrix, Vector
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import fronts as F
import common as C
from fronts import flat, glow, letters, pipe, turned, RX, RY, RZ, TAU


# fronts.py bakes a piece every time it is moved, and each bake evaluates the whole scene: fine for forty pieces, hopeless for a building.
# Here a move only sets the matrix; everything is baked in one go at the end (bake).
def at(o, loc, rot=None):
    o.matrix_basis = Matrix.Translation(Vector(loc)) @ (rot if rot is not None else Matrix()) @ o.matrix_basis
    return o


F.at = at


def bake(P):
    P = [o for o in P if o is not None]
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    done = []
    for o in P:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        me.transform(o.matrix_world)
        if not len(me.materials):
            for sl in o.material_slots:
                me.materials.append(sl.material)
        if not me.uv_layers:
            me.uv_layers.new(name='UVMap')
        me.uv_layers[0].name = 'UVMap'
        done.append(me)
    for o in P:
        bpy.data.objects.remove(o)
    objs = [C.link(bpy.data.objects.new('p', me)) for me in done]
    with bpy.context.temp_override(active_object=objs[0], object=objs[0], selected_objects=objs, selected_editable_objects=objs):
        bpy.ops.object.join()
    return [objs[0]]

F.Lazy.MAKE.update({
    'lime': lambda: C.pbr('civic_limestone', asset='Travertine009', tint=(0.74, 0.69, 0.59), mix=0.7, rough=0.7, normal=0.7),
    'lime_b': lambda: C.pbr('civic_limestone_b', asset='Travertine009', tint=(0.66, 0.61, 0.52), mix=0.72, rough=0.75, normal=0.8),
    'winglow': lambda: glow('lat_window', (0.2, 0.22, 0.24), (1.0, 0.82, 0.55), 0.6),
    'letterglow': lambda: glow('warm_lightbox', (0.95, 0.72, 0.36), (1.0, 0.74, 0.36), 0.5),
    'blueglobe': lambda: glow('neon_blue_globe', (0.16, 0.34, 0.95), (0.1, 0.3, 1.0), 1.6),
    'navy': lambda: flat('civic_navy', (0.03, 0.07, 0.2), 0.35, coat=0.3),
    'roof': lambda: C.pbr('civic_roof', asset='Concrete034', tint=(0.52, 0.51, 0.49), rough=0.95, normal=0.7),
    'flagblue': lambda: C.pbr('canvas_flag_navy', asset='Fabric026', tint=(0.03, 0.06, 0.2), mix=0.95, rough=0.85, normal=0.4),
    'panel': lambda: C.pbr('civic_panel', asset='Travertine009', tint=(0.63, 0.61, 0.56), mix=0.82, rough=0.55, normal=0.35),
    'panel_b': lambda: C.pbr('civic_panel_b', asset='Travertine009', tint=(0.54, 0.53, 0.49), mix=0.82, rough=0.6, normal=0.35),
    'teal': lambda: flat('civic_teal', (0.03, 0.22, 0.25), 0.3, coat=0.4),
    'alu': lambda: C.pbr('civic_alu', asset='Metal032', tint=(0.62, 0.64, 0.66), mix=0.9, rough=0.4, metal=0.6, normal=0.3),
    'pad': lambda: C.pbr('civic_pad', asset='Concrete034', tint=(0.24, 0.26, 0.28), rough=0.85, normal=0.6),
    'redglow': lambda: glow('neon_red_sign', (0.8, 0.06, 0.05), (1.0, 0.08, 0.05), 1.4),
    'zinc': lambda: C.pbr('civic_zinc', asset='Metal032', tint=(0.42, 0.44, 0.46), mix=0.85, rough=0.5, metal=0.5, normal=0.5),
})


class Stones:
    """Chamfered blocks written straight into one mesh per material (thousands of separate objects take Blender many minutes)."""

    def __init__(self):
        self.by = {}

    def add(self, m, size, loc, bev, mat=None, uv=0.45):
        mat = mat or Matrix()
        v, f, u = self.by.setdefault(m, ([], [], []))
        self.k = getattr(self, 'k', 0) + 1               # no two blocks share a face exactly: where they do, both come out black
        j = (self.k * 7919 % 17) / 17 * .0011
        h = [q / 2 - min(j, q * .04) for q in size]
        c = min(bev, *[q * 0.45 for q in h])
        n0 = len(v)
        ids, co = {}, []
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    for ax in range(3):                 # the corner's point that lies on the face across axis `ax`
                        q = [s * (h[i] if i == ax else h[i] - c) for i, s in enumerate((sx, sy, sz))]
                        ids[(sx, sy, sz, ax)] = len(co)
                        co.append(q)
        pts = [(loc[0] + a, loc[1] + b, loc[2] + d) for a, b, d in co]
        v.extend(mat @ Vector(q) for q in pts)
        S = (-1, 1)
        faces = []
        for ax in range(3):
            a, b = (ax + 1) % 3, (ax + 2) % 3
            for s in S:
                ring = []
                for sa, sb in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    k = [0, 0, 0]
                    k[ax], k[a], k[b] = s, sa, sb
                    ring.append(ids[(*k, ax)])
                faces.append(ring if s > 0 else ring[::-1])
        if c > 1e-4:
            for ax in range(3):                         # the twelve edges (running along ax), then the eight corners
                a, b = (ax + 1) % 3, (ax + 2) % 3
                for sa in S:
                    for sb in S:
                        def P(e, on):
                            k = [0, 0, 0]
                            k[ax], k[a], k[b] = e, sa, sb
                            return ids[(*k, on)]
                        q = [P(-1, a), P(1, a), P(1, b), P(-1, b)]
                        faces.append(q if sa * sb < 0 else q[::-1])
            for sx in S:
                for sy in S:
                    for sz in S:
                        t = [ids[(sx, sy, sz, i)] for i in range(3)]
                        faces.append(t if sx * sy * sz > 0 else t[::-1])
        for q in faces:
            A, B, D = (Vector(co[i]) for i in (q[0], q[1], q[2]))
            n = (B - A).cross(D - A)
            ctr = sum((Vector(co[i]) for i in q), Vector()) / len(q)
            if n.dot(ctr) < 0:
                q = q[::-1]
            f.append([n0 + i for i in q])
            ax = max(range(3), key=lambda i: abs(n[i]))
            u.extend(((pts[i][1] if ax == 0 else pts[i][0]) / uv, (pts[i][1] if ax == 2 else pts[i][2]) / uv) for i in q)

    def build(self, M):
        out = []
        for m, (v, f, u) in self.by.items():
            me = bpy.data.meshes.new('stones')
            me.from_pydata(v, [], f)
            me.materials.append(M[m])
            me.uv_layers.new(name='UVMap').data.foreach_set('uv', [c for q in u for c in q])
            me.update()
            out.append(C.link(bpy.data.objects.new('stones_' + m, me)))
        return out


ST = Stones()


def box(M, m, size, loc, bev=0.01, segs=2, uv=0.6):
    ST.add(m, size, loc, bev, Matrix(), uv)


class Wall:
    """One face of a building. u runs along the wall (left to right seen from outside), openings = (u, width, sill, head)."""

    def __init__(self, M, P, length, frame, seed):
        self.M, self.P, self.L, self.frame, self.r = M, P, length, frame, random.Random(seed)

    def put(self, o):
        loc, rz = self.frame
        self.P.append(at(o, loc, RZ(rz)))

    def b(self, m, size, loc, bev=0.012, segs=1, uv=0.45, tilt=None):
        o, rz = self.frame
        T = Matrix.Translation(Vector(o)) @ RZ(rz)
        if tilt is not None:
            T, loc = T @ Matrix.Translation(Vector(loc)) @ tilt, (0, 0, 0)
        ST.add(m, size, loc, bev, T, uv)

    def courses(self, z0, z1, n, m, ops, thick=0.4, out=0.0, bev=0.018, blk=1.25, gap=0.0):
        h = (z1 - z0) / n
        for k in range(n):
            a, b = z0 + k * h, z0 + (k + 1) * h
            cuts = sorted({-self.L / 2, self.L / 2, *[x for o in ops for x in (o[0] - o[1] / 2, o[0] + o[1] / 2)]})
            for s, e in zip(cuts, cuts[1:]):
                mid = (s + e) / 2
                op = next((o for o in ops if abs(mid - o[0]) < o[1] / 2), None)
                spans = [(a, b)]
                if op:
                    spans = [(a, min(b, op[2])), (max(a, op[3]), b)]
                for p, q in spans:
                    if q - p < 0.03 or e - s < 0.02:
                        continue
                    num = max(1, round((e - s) / blk))
                    w = (e - s) / num
                    edges = [s + i * w for i in range(num + 1)]
                    if k % 2 and num > 1:              # running bond
                        edges = [s] + [s + (i + 0.5) * w for i in range(num)] + [e]
                    for x0, x1 in zip(edges, edges[1:]):
                        self.b(m if self.r.random() > 0.22 else 'lime_b' if m == 'lime' else m, (x1 - x0 - gap, thick, q - p - gap), ((x0 + x1) / 2, thick / 2 - out, (p + q) / 2), bev)

    def window(self, o, lit=True, bars=False, trans=True, sill=True):
        u, w, z0, z1 = o
        h, y = z1 - z0, 0.24
        fr = 0.065
        for s in (-1, 1):
            self.b('bronze', (fr, 0.1, h), (u + s * (w / 2 - fr / 2), y, (z0 + z1) / 2), 0.008, 2)
            self.b('bronze', (w, 0.1, fr), (u, y, (z0 + z1) / 2 + s * (h / 2 - fr / 2)), 0.008, 2)
        n = 2 if w > 1.3 else 1
        for k in range(1, n):
            self.b('bronze', (0.05, 0.085, h), (u - w / 2 + w * k / n, y, (z0 + z1) / 2), 0.006, 2)
        if trans and h > 1.2:
            self.b('bronze', (w, 0.085, 0.05), (u, y, z1 - h * 0.3), 0.006, 2)
        self.b('clear', (w - 0.06, 0.012, h - 0.06), (u, y, (z0 + z1) / 2), 0.0, 1)
        self.b('winglow' if lit else 'black', (w, 0.02, h), (u, 0.62, (z0 + z1) / 2), 0.0, 1)
        for s in (-1, 1):                               # the room's side returns, so the glass has depth behind it
            self.b('dark', (0.02, 0.5, h + 0.03), (u + s * (w / 2 + 0.006), 0.37, (z0 + z1) / 2), 0.0, 1)
        # a blind drawn to a different height in every window
        d = h * self.r.choice([0.18, 0.3, 0.3, 0.45])
        for k in range(int(d / 0.05)):
            self.b('cream', (w - 0.16, 0.045, 0.004), (u, y + 0.13, z1 - 0.09 - k * 0.05), 0.0, tilt=RX(28))
        if sill:
            self.b('lime', (w + 0.24, 0.3, 0.09), (u, 0.05, z0 - 0.045), 0.02, 2)
            for s in (-1, 1):
                self.b('lime', (0.12, 0.16, 0.14), (u + s * (w / 2 - 0.02), 0.0, z0 - 0.15), 0.02, 2)
        if bars:
            for k in range(int(w / 0.13)):
                x = u - w / 2 + (k + 0.5) * w / int(w / 0.13)
                self.put(pipe(self.M, 'dark', [(x, 0.1, z0), (x, 0.1, z1)], 0.012))
            self.b('dark', (w, 0.03, 0.03), (u, 0.1, (z0 + z1) / 2), 0.004)


def boxwood(M, loc, r, h, seed):
    """a clipped bed shrub: a lumpy dark heart and several hundred folded leaves standing out of it all over (one mesh each)"""
    R = random.Random(seed)
    ph = [R.random() * TAU for _ in range(6)]

    def skin(a, e):                                 # radius and height of the clipped outline at bearing a, elevation e
        lump = 1 + 0.07 * math.sin(3 * a + ph[0] + 2 * e) + 0.06 * math.sin(5 * a + ph[1] - 3 * e) + 0.04 * math.sin(9 * a + ph[2] + 7 * e)
        c, q = max(0.0, math.cos(e)) ** 0.7, math.sin(e)
        return r * c * lump, h * (0.42 + 0.58 * q * (0.96 + 0.05 * math.sin(4 * a + ph[3])))
    rings = []
    for e in (-0.75, -0.45, -0.15, 0.15, 0.45, 0.75, 1.05, 1.35):
        ring = []
        for k in range(16):
            a = k * TAU / 16
            d, z = skin(a, e)
            ring.append((math.cos(a) * d * 0.86, math.sin(a) * d * 0.86, max(0.02, z * 0.93)))
        rings.append(ring)
    P = [at(C.loft('heart', rings, M['leaf_deep'], cap_end=True), loc)]
    by = {}
    for k in range(560):
        a, e = R.random() * TAU, math.asin(R.random() * 1.45 - 0.5) if True else 0
        d, z = skin(a, e)
        z = max(0.04, z)
        n = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e) + 0.25)).normalized()
        up = (n * 0.55 + Vector((R.gauss(0, 0.6), R.gauss(0, 0.6), 0.35 + R.gauss(0, 0.4)))).normalized()
        side = up.cross(n)
        if side.length < 0.1:
            continue
        side.normalize()
        out = side.cross(up)
        L, W = 0.075 + R.random() * 0.045, 0.02 + R.random() * 0.012
        o = Vector((math.cos(a) * d * 0.88, math.sin(a) * d * 0.88, z * 0.94))
        v, f = by.setdefault(R.choice(['leaf', 'leaf', 'leaf_lite', 'leaf_deep']), ([], []))
        i = len(v)
        m = o + up * L * 0.5
        v += [o, m + side * W + out * W * 0.45, m - side * W + out * W * 0.45, o + up * L + out * 0.008, m]
        f += [(i, i + 1, i + 4), (i, i + 4, i + 2), (i + 1, i + 3, i + 4), (i + 4, i + 3, i + 2)]
        f += [t[::-1] for t in f[-4:]] if R.random() < 0.5 else []
    for m, (v, f) in by.items():
        me = bpy.data.meshes.new('leaves')
        me.from_pydata(v, [], f)
        me.materials.append(M[m])
        uv = me.uv_layers.new(name='UVMap').data
        for q in me.polygons:
            for t, li in enumerate(q.loop_indices):
                uv[li].uv = (t * 0.3, t % 2 * 0.3)
        P.append(at(C.link(bpy.data.objects.new('leaves', me)), loc))
    return P


def moulding(M, P, prof, x0, x1, y0, y1, m='lime'):
    """a cornice: the profile (out, up) mitred round the four sides of the rectangle"""
    rings = [[(x0 - o, y0 - o, z), (x1 + o, y0 - o, z), (x1 + o, y1 + o, z), (x0 - o, y1 + o, z)] for o, z in prof]
    P.append(C.loft('corn', rings, M[m], closed=True, smooth=False, uv=0.5))


def globe(M, P, x, y, z):
    """the blue precinct lantern: cast bracket column, collar, ribbed globe, finial"""
    P.append(turned(M, 'dark', [(0, 0), (0.2, 0), (0.21, 0.05), (0.16, 0.1), (0.13, 0.16), (0.09, 0.22), (0.075, 0.4), (0.06, 1.3), (0.055, 2.05), (0.085, 2.1), (0.07, 2.16), (0.12, 2.24), (0.15, 2.27), (0, 2.27)], (x, y, z), segs=24))
    for k in range(8):
        a = TAU * k / 8
        P.append(pipe(M, 'dark', [(x + 0.072 * math.cos(a), y + 0.072 * math.sin(a), z + 0.42), (x + 0.055 * math.cos(a), y + 0.055 * math.sin(a), z + 2.0)], 0.008))
    g = [(0.21 * math.sin(math.radians(t)), 2.47 - 0.21 * math.cos(math.radians(t))) for t in range(30, 166, 9)]
    P.append(turned(M, 'blueglobe', [(0, g[0][1])] + g + [(0, g[-1][1])], (x, y, z), segs=28))
    P.append(turned(M, 'dark', [(0, 2.66), (0.08, 2.66), (0.06, 2.71), (0.02, 2.75), (0.03, 2.79), (0, 2.83)], (x, y, z), segs=16))


def precinct():
    ST.by.clear()
    M, P = F.Lazy(), []
    HW, ZF, ZB = 13.0, -8.5, 8.5                       # Blender y: the street front at -8.5
    B, Y2, TOP = 0.6, 0.6 + 3.75, 0.6 + 3.75 + 3.65    # plinth, second floor, roof
    T = 0.4
    g = [(-10.8, 1.6, B + .9, B + 2.6), (-7.2, 1.6, B + .9, B + 2.6), (-3.6, 1.6, B + .9, B + 2.6), (3.6, 1.6, B + .9, B + 2.6), (7.2, 1.6, B + .9, B + 2.6), (10.8, 1.6, B + .9, B + 2.6)]
    up = [(x, 1.6, Y2 + .8, Y2 + 2.5) for x in (-10.8, -7.2, -3.6, 0, 3.6, 7.2, 10.8)]
    ng = [(x, w, B + a, B + b) for x, w, a, b in ((-10.6, 1.6, .9, 2.6), (-7, 1.6, .9, 2.6), (-3.4, 1.6, .9, 2.6), (0, 1.6, .9, 2.6), (4.67, 1.1, 2.25, 2.7), (8, 1.1, 2.25, 2.7), (11.33, 1.1, 2.25, 2.7))]
    nu = [(x, w, Y2 + a, Y2 + b) for x, w, a, b in ((-10.6, 1.4, 1.8, 2.5), (-7, 1.4, 1.8, 2.5), (-2.2, 1, 1.8, 2.5), (7, 1.6, .8, 2.5), (10.6, 1.6, .8, 2.5))]
    flip = lambda L: [(-x, w, a, b) for x, w, a, b in L]
    faces = [(26.0, ((0, ZF, 0), 0), g, up, (0, 2.4, B, B + 2.9), 1),
             (26.0, ((0, ZB, 0), 180), flip(ng), flip(nu), None, 2),
             # the plan's z is -y: seen from outside, the west wall runs back to front, the east wall front to back
             (17.0, ((-HW, 0, 0), -90), [(z, 1.6, B + .9, B + 2.6) for z in (-5.4, 6.0)], [(z, 1.6, Y2 + .8, Y2 + 2.5) for z in (2.0, 6.0)], None, 3),
             (17.0, ((HW, 0, 0), 90), [], [(5.4, 1.6, Y2 + .8, Y2 + 2.5)], None, 4)]
    for L, fr, lo, hi, door, seed in faces:
        w = Wall(M, P, L, fr, seed)
        full = L if L > 20 else L - 2 * T
        w.L = full
        ops = lo + ([door] if door else [])
        w.courses(0, B, 1, 'granite', [(door[0], door[1], 0, 9)] if door else [], T + 0.08, 0.08, 0.02, 1.8)
        w.courses(B, Y2 - 0.3, 7, 'lime', ops, T, 0.0, 0.022, 1.2, 0.006)
        w.courses(Y2 - 0.3, Y2 + 0.1, 1, 'lime', [], T, 0.06, 0.02, 2.4)
        w.courses(Y2 + 0.1, TOP - 0.35, 5, 'lime', hi, T, 0.0, 0.008, 1.5)
        for a, b, o in ((0.0, Y2, ops), (Y2, TOP, hi)):     # a solid back behind the stones, or the lit rooms shine through the joints
            w.courses(a, b, 1, 'dark', o, 0.03, -(T + 0.004), 0.0, 99)
        w.courses(TOP - 0.35, TOP + 0.95, 2, 'lime', [], T, 0.02, 0.01, 2.2)
        for o in lo:
            w.window(o, bars=o[1] < 1.2)
            # keystone and splayed voussoirs over each ground-floor window
            if o[1] > 1.2:
                for k in (-2, -1, 0, 1, 2):
                    hh = 0.4 if k == 0 else 0.34
                    w.b('lime', (0.24, 0.1, hh), (o[0] + k * 0.27, -0.02 if k else -0.05, o[3] + hh / 2 + 0.01), 0.012, tilt=RY(k * 9))
        for o in hi:
            w.window(o)
            if o[1] > 1.2 and o[3] - o[2] > 1:
                for s in (-1, 1):                       # moulded architrave
                    w.b('lime', (0.14, 0.09, o[3] - o[2]), (o[0] + s * (o[1] / 2 + 0.07), -0.02, (o[2] + o[3]) / 2), 0.02, 2)
                w.b('lime', (o[1] + 0.42, 0.13, 0.15), (o[0], -0.03, o[3] + 0.075), 0.02, 2)
                w.b('lime', (o[1] + 0.56, 0.2, 0.06), (o[0], -0.05, o[3] + 0.18), 0.018, 2)
    # corner quoins on the ground floor and pilasters above, on the street front
    fr = Wall(M, P, 26.0, ((0, ZF, 0), 0), 9)
    for x in (-12.72, -9, -5.4, -1.95, 1.95, 5.4, 9, 12.72):
        w = 0.5
        fr.b('lime', (w + 0.12, 0.2, 0.22), (x, -0.06, Y2 + 0.21), 0.02, 2)
        for k in range(3):
            pass
        fr.b('lime', (w, 0.12, TOP - 0.7 - Y2 - 0.3), (x, -0.04, (Y2 + 0.3 + TOP - 0.7) / 2), 0.012, 2)
        for k in (-1, 0, 1):                            # fluting: raised reeds with round noses
            fr.put(pipe(M, 'lime', [(x + k * 0.13, -0.1, Y2 + 0.42), (x + k * 0.13, -0.1, TOP - 0.85)], 0.035))
        fr.b('lime', (w + 0.1, 0.18, 0.1), (x, -0.06, TOP - 0.68), 0.02, 2)
        fr.b('lime', (w + 0.2, 0.24, 0.12), (x, -0.08, TOP - 0.56), 0.03, 2)
    # cornice, string course and parapet cap, mitred round the whole building
    z = TOP - 0.42
    moulding(M, P, [(0.0, z), (0.06, z), (0.06, z + .1), (0.12, z + .13), (0.12, z + .2), (0.2, z + .24), (0.3, z + .33), (0.42, z + .37), (0.46, z + .37), (0.46, z + .47), (0.5, z + .52), (0.5, z + .56), (0.0, z + .62)], -HW, HW, ZF, ZB)
    z = Y2 - 0.32
    moulding(M, P, [(0.05, z), (0.1, z), (0.14, z + .06), (0.14, z + .1), (0.05, z + .14)], -HW, HW, ZF, ZB)
    z = Y2 + 0.06
    moulding(M, P, [(0.05, z), (0.13, z + .02), (0.16, z + .07), (0.16, z + .11), (0.0, z + .15)], -HW, HW, ZF, ZB)
    for k in range(66):                                 # dentils under the front cornice
        fr.b('lime', (0.17, 0.12, 0.13), (-12.8 + k * 25.6 / 65, -0.09, TOP - 0.24), 0.008, 1)
    z = TOP + 0.95
    P.append(C.loft('cap', [[(x0, y0, zz), (x1, y0, zz), (x1, y1, zz), (x0, y1, zz)] for x0, x1, y0, y1, zz in
                            [(-HW - o, HW + o, ZF - o, ZB + o, zz) for o, zz in ((0.0, z), (0.1, z), (0.12, z + .03), (0.12, z + .1), (0.06, z + .14), (-T - .06, z + .14), (-T - .06, z), (-T, z))] ], M['lime'], closed=True, smooth=False, uv=0.5))
    # ---- the entrance: a projecting portal with fluted columns, an entablature carrying the name, bronze doors under a fanned transom
    yf = ZF - 0.02
    for s in (-1, 1):
        x = s * 1.62
        P.append(box(M, 'granite', (0.72, 0.86, B + 0.12), (x, yf - 0.45, (B + 0.12) / 2), 0.02, 2))
        n, r0 = 16, 0.25
        rings = []
        for t, zz in ((1.08, 0), (1.12, .04), (1.12, .09), (1.02, .12), (1.06, .16), (1.0, .2), (1.0, .3), (0.985, 1.4), (0.88, 2.72), (0.94, 2.75), (0.88, 2.79), (0.98, 2.86), (1.14, 2.93)):
            ring = []
            for i in range(n * 4):
                a = TAU * i / (n * 4)
                fl = 0.018 * (0.5 + 0.5 * math.cos(i * math.pi / 2)) if 0.25 < zz < 2.74 else 0
                q = r0 * t - fl
                ring.append((x + q * math.cos(a), yf - 0.45 + q * math.sin(a), B + 0.12 + zz))
            rings.append(ring)
        P.append(C.loft('col', rings, M['lime'], cap_start=True, cap_end=True, closed=True, uv=0.6))
        P.append(box(M, 'lime', (0.66, 0.66, 0.1), (x, yf - 0.45, B + 3.1), 0.016, 2))
        P.append(box(M, 'lime', (0.44, 0.1, 2.95), (x, yf - 0.04, B + 1.6), 0.012, 2))
    zt = B + 3.15
    P.append(box(M, 'lime', (4.1, 0.86, 0.2), (0, yf - 0.43, zt + 0.1), 0.012, 2))
    P.append(box(M, 'lime', (4.04, 0.82, 0.46), (0, yf - 0.41, zt + 0.43), 0.012, 2))
    ent = [(0.0, zt + .66), (0.05, zt + .66), (0.09, zt + .72), (0.2, zt + .78), (0.24, zt + .78), (0.24, zt + .86), (0.28, zt + .9), (0.0, zt + .96)]
    P.append(C.loft('entc', [[(-2.02 - o, yf - 0.82 - o, zz), (2.02 + o, yf - 0.82 - o, zz), (2.02 + o, yf, zz), (-2.02 - o, yf, zz)] for o, zz in ent], M['lime'], closed=True, smooth=False, uv=0.5, cap_end=True))
    P.append(letters('POLICE', 0.42, M['letterglow'], (0, yf - 0.86, zt + 0.44), depth=0.03, bevel=0.007, spacing=1.35))
    fr.put(letters('EMPIRE CITY POLICE DEPARTMENT', 0.66, M['letterglow'], (0, -0.06, TOP + 0.56), depth=0.03, bevel=0.007, spacing=1.18))
    fr.put(letters('1ST PRECINCT', 0.3, M['bronze'], (0, -0.09, Y2 - 0.1), depth=0.02, bevel=0.005, spacing=1.2))
    # lobby behind the doors
    P.append(box(M, 'winglow', (2.4, 0.03, 2.9), (0, ZF + 1.1, B + 1.45), 0.0, 1))
    P.append(box(M, 'granite', (2.4, 1.3, 0.04), (0, ZF + 0.5, B - 0.01), 0.004, 1))
    for s in (-1, 1):
        P.append(box(M, 'lime', (0.06, 1.1, 2.9), (s * 1.18, ZF + 0.62, B + 1.45), 0.006, 1))
    yd = ZF + 0.3
    P.append(box(M, 'bronze', (2.4, 0.12, 0.1), (0, yd, B + 2.22), 0.012, 2))
    P.append(box(M, 'bronze', (2.4, 0.12, 0.08), (0, yd, B + 2.86), 0.012, 2))
    for s in (-1, 1):
        P.append(box(M, 'bronze', (0.09, 0.12, 2.9), (s * 1.155, yd, B + 1.45), 0.012, 2))
    for k in range(1, 8):
        P.append(box(M, 'bronze', (0.025, 0.05, 0.6), (-1.15 + k * 0.2875, yd, B + 2.55), 0.006, 1))
    P.append(box(M, 'clear', (2.24, 0.012, 0.6), (0, yd, B + 2.54), 0.0, 1))
    for s in (-1, 1):
        cx = s * 0.555
        for e in (-1, 1):
            P.append(box(M, 'bronze', (0.11, 0.055, 2.14), (cx + e * 0.49, yd, B + 1.09), 0.01, 2))
        for zz, hh in ((0.13, 0.24), (1.02, 0.12), (2.1, 0.12)):
            P.append(box(M, 'bronze', (0.9, 0.055, hh), (cx, yd, B + zz), 0.01, 2))
        P.append(box(M, 'clear', (0.9, 0.012, 1.9), (cx, yd, B + 1.15), 0.0, 1))
        P.append(C.tube('pull', [(s * 0.13, yd - 0.03, B + 0.82), (s * 0.13, yd - 0.1, B + 0.86), (s * 0.13, yd - 0.1, B + 1.34), (s * 0.13, yd - 0.03, B + 1.38)], radius=0.016, mat=M['gold'], res=8, bevel_res=3))
    # ---- granite steps with returned nosings, a ramp's rail, handrails, the lanterns on their pedestals
    n = 4
    for k in range(n):
        zz = B * (n - k) / n
        dep = 1.1 + k * 0.34
        P.append(box(M, 'granite', (4.7 + k * 0.1, dep, B / n), (0, yf - dep / 2, zz - B / n / 2), 0.014, 2, 0.5))
    for s in (-1, 1):
        x = s * 2.62
        P.append(box(M, 'granite', (0.56, 2.25, 0.62), (x, yf - 1.12, 0.31), 0.02, 2))
        P.append(box(M, 'lime', (0.66, 2.35, 0.09), (x, yf - 1.12, 0.665), 0.02, 2))
        globe(M, P, x, yf - 1.85, 0.71)
        P.append(C.tube('rail', [(s * 1.05, yf - 0.95, B), (s * 1.05, yf - 0.95, B + 0.9), (s * 1.05, yf - 1.25, B + 0.9), (s * 1.05, yf - 2.15, 0.92), (s * 1.05, yf - 2.42, 0.92), (s * 1.05, yf - 2.42, 0.0)], radius=0.021, mat=M['gold'], res=8, bevel_res=3, smooth_path=False))
        P.append(pipe(M, 'gold', [(s * 1.05, yf - 1.62, 0.3), (s * 1.05, yf - 1.62, 1.14)], 0.016))
    # ---- planting beds along the front: granite kerb, soil, clipped shrubs
    for s in (-1, 1):
        cx, wd = s * 8.0, 9.6
        P.append(box(M, 'granite', (wd, 0.14, 0.26), (cx, ZF - 1.15, 0.13), 0.014, 2))
        for e in (-1, 1):
            P.append(box(M, 'granite', (0.14, 1.1, 0.26), (cx + e * (wd / 2 - 0.07), ZF - 0.6, 0.13), 0.014, 2))
        P.append(box(M, 'soil', (wd - 0.2, 1.0, 0.03), (cx, ZF - 0.6, 0.2), 0.004, 1))
        for k in range(9):
            P += boxwood(M, (cx - wd / 2 + 0.6 + k * (wd - 1.2) / 8, ZF - 0.62, 0.2), 0.42 if k % 2 else 0.52, 0.5 if k % 2 else 0.78, 60 + k)
    # ---- the sally port on the east side: a stone bay with a slatted steel door, bollards, a lamp and its sign
    bx, bw, by0, bd, bh = HW + 1.8, 3.6, ZF + 0.9, 7.2, 3.7
    sw = Wall(M, P, bw, ((bx, by0, 0), 0), 21)
    sw.courses(0, 0.45, 1, 'granite', [(0, 2.9, 0, 9)], T, 0.05, 0.02, 1.2)
    sw.courses(0.45, bh + 0.5, 8, 'lime', [(0, 2.9, 0, 2.95)], T, 0.0, 0.018, 1.2, 0.006)
    ew = Wall(M, P, bd - T, ((bx + bw / 2, by0 + bd / 2 + T / 2, 0), 90), 22)
    ew.courses(0, 0.45, 1, 'granite', [], T, 0.05, 0.02, 1.8)
    ew.courses(0.45, bh + 0.5, 8, 'lime', [], T, 0.0, 0.018, 1.3, 0.006)
    bk = Wall(M, P, bw, ((bx, by0 + bd, 0), 180), 23)
    bk.courses(0, bh + 0.5, 9, 'lime', [], T, 0.0, 0.018, 1.2, 0.006)
    z = bh + 0.5
    P.append(C.loft('scap', [[(bx - bw / 2, by0 - o, zz), (bx + bw / 2 + o, by0 - o, zz), (bx + bw / 2 + o, by0 + bd + o, zz), (bx - bw / 2, by0 + bd + o, zz)] for o, zz in ((0, z - .1), (0.08, z - .06), (0.1, z), (0.1, z + .08), (0.04, z + .12))], M['lime'], closed=True, smooth=False, uv=0.5, cap_end=True))
    for k in range(19):                                 # curved slats
        z0 = 0.05 + k * 0.152
        sl = [(0, 0), (-0.018, 0.02), (-0.03, 0.06), (-0.03, 0.09), (-0.018, 0.13), (0, 0.15)]
        P.append(C.loft('slat', [[(bx - 1.4, by0 + 0.2 + a, z0 + b) for a, b in sl], [(bx + 1.4, by0 + 0.2 + a, z0 + b) for a, b in sl]], M['zinc'], closed=False, smooth=True))
    for s in (-1, 1):
        P.append(box(M, 'dark', (0.09, 0.13, 2.95), (bx + s * 1.41, by0 + 0.18, 1.475), 0.01, 2))
        P.append(turned(M, 'yellow', [(0, 0), (0.09, 0), (0.09, 0.92), (0.075, 0.98), (0.04, 1.01), (0, 1.015)], (bx + s * 1.62, by0 - 0.75, 0), segs=24))
        P.append(turned(M, 'black', [(0.0905, 0.55), (0.093, 0.56), (0.093, 0.7), (0.0905, 0.71)], (bx + s * 1.62, by0 - 0.75, 0), segs=24))
    P.append(box(M, 'navy', (2.5, 0.06, 0.42), (bx, by0 - 0.04, 3.42), 0.012, 2))
    P.append(letters('SALLY PORT · POLICE VEHICLES ONLY', 0.105, M['white'], (bx, by0 - 0.075, 3.42), depth=0.004, bevel=0.001))
    P.append(C.tube('arm', [(bx, by0, 3.86), (bx, by0 - 0.2, 3.95), (bx, by0 - 0.42, 3.9)], radius=0.018, mat=M['dark'], res=8, bevel_res=3))
    P.append(turned(M, 'dark', [(0.03, 0.12), (0.07, 0.1), (0.19, 0.0), (0.2, -0.015), (0.18, -0.01), (0.03, 0.09)], (bx, by0 - 0.42, 3.78), segs=28))
    P.append(turned(M, 'warm', [(0, -0.05), (0.04, -0.04), (0.055, 0.0), (0.03, 0.05), (0, 0.06)], (bx, by0 - 0.42, 3.8), segs=16))
    # ---- the roof: membrane, a plant room louvred on all sides, ducts and fans, the radio mast, a ladder hatch
    P.append(box(M, 'roof', (25.3, 16.3, 0.12), (0, 0, TOP + 0.04), 0.01, 1))
    P.append(box(M, 'roof', (bw - 0.3, bd - 0.5, 0.1), (bx, by0 + bd / 2, bh + 0.2), 0.01, 1))
    px, py = -6.5, 3.2
    P.append(box(M, 'zinc', (4.6, 3.2, 2.0), (px, py, TOP + 1.1), 0.03, 2))
    for sy in (-1, 1):
        for k in range(14):
            fr.b('zinc', (4.1, 0.1, 0.02), (px, py + sy * 1.63 - ZF, TOP + 0.45 + k * 0.1), 0.003, tilt=RX(35 * sy))
    P.append(box(M, 'zinc', (4.8, 3.4, 0.08), (px, py, TOP + 2.13), 0.02, 2))
    for x, y in ((2.5, 3.6), (6.0, 3.6)):
        P.append(C.softbox('ac', (2.0, 1.5, 1.05), radius=0.04, step=0.12, mat=M['zinc'], loc=(x, y, TOP + 0.75)))
        for dx in (-0.45, 0.45):
            P.append(turned(M, 'dark', [(0.0, 0.0), (0.36, 0.0), (0.38, 0.05), (0.4, 0.05), (0.4, -0.02), (0, -0.02)], (x + dx, y, TOP + 1.3), segs=28))
            for b in range(5):
                a = TAU * b / 5
                P.append(at(C.rbox('bl', (0.3, 0.09, 0.012), (0.18, 0, 0), M['steel'], bev=0.002, segs=1), (x + dx, y, TOP + 1.33), RZ(math.degrees(a)) @ RX(24)))
            for r in (0.12, 0.22, 0.32):
                P.append(C.tube('gr', [(x + dx + r * math.cos(TAU * i / 20), y + r * math.sin(TAU * i / 20), TOP + 1.37) for i in range(20)], radius=0.006, mat=M['dark'], closed=True, res=1, bevel_res=1))
        for k in range(12):
            P.append(box(M, 'dark', (1.8, 0.012, 0.03), (x, y - 0.752, TOP + 0.38 + k * 0.065), 0.003, 1))
        P.append(C.tube('dct', [(x, y + 0.75, TOP + 0.7), (x, y + 1.6, TOP + 0.7), (x, y + 2.0, TOP + 0.35), (x, y + 2.0, TOP + 0.05)], radius=0.2, mat=M['zinc'], res=8, bevel_res=5))
    mx, my = 10.6, -4.5                                 # a lattice radio mast
    for k in range(3):
        a = TAU * k / 3
        P.append(pipe(M, 'steel', [(mx + 0.42 * math.cos(a), my + 0.42 * math.sin(a), TOP), (mx + 0.09 * math.cos(a), my + 0.09 * math.sin(a), TOP + 7)], 0.022))
    for j in range(14):
        t0, t1 = j / 14, (j + 1) / 14
        r0, r1 = 0.42 - 0.33 * t0, 0.42 - 0.33 * t1
        for k in range(3):
            a, b = TAU * k / 3, TAU * (k + 1) / 3
            P.append(pipe(M, 'steel', [(mx + r0 * math.cos(a), my + r0 * math.sin(a), TOP + 7 * t0), (mx + r1 * math.cos(b), my + r1 * math.sin(b), TOP + 7 * t1)], 0.01))
            P.append(pipe(M, 'steel', [(mx + r0 * math.cos(a), my + r0 * math.sin(a), TOP + 7 * t0), (mx + r0 * math.cos(b), my + r0 * math.sin(b), TOP + 7 * t0)], 0.009))
    P.append(pipe(M, 'white', [(mx, my, TOP + 7), (mx, my, TOP + 9.2)], 0.018))
    P.append(turned(M, 'red', [(0, 0), (0.06, 0), (0.06, 0.1), (0.03, 0.15), (0, 0.16)], (mx, my, TOP + 7), segs=16))
    # ---- the flagpole over the door with its flag in the wind
    fx, fy, fz = 0, ZF + 0.9, TOP + 0.1
    P.append(turned(M, 'steel', [(0, 0), (0.16, 0), (0.16, 0.06), (0.09, 0.12), (0.055, 0.2), (0.035, 5.6), (0, 5.6)], (fx, fy, fz), segs=20))
    P.append(turned(M, 'gold', [(0.09 * math.sin(math.radians(t)), 0.09 - 0.09 * math.cos(math.radians(t))) for t in range(0, 181, 15)], (fx, fy, fz + 5.58), segs=20))
    for (v0, v1, m) in ((0, 12, 'flagblue'), (12, 14, 'gold'), (14, 24, 'flagblue')):
        rings = []
        for i in range(v0, v1 + 1):
            v = i / 24
            rings.append([(fx + 0.05 + u / 30 * 2.7 * (1 - 0.03 * v), fy + 0.2 * (u / 30) * math.sin(u / 30 * 7.5 + v * 1.1), fz + 5.35 - v * 1.6 - 0.16 * (u / 30) ** 2) for u in range(31)])
        fl = C.loft('flag', rings, M[m], closed=False)
        C.solidify(fl, 0.006, 0)
        P.append(fl)
    # drainpipes with hoppers at the back corners
    for s in (-1, 1):
        x = s * 12.2
        P.append(pipe(M, 'dark', [(x, ZB + 0.1, 0.05), (x, ZB + 0.1, TOP - 0.7)], 0.05))
        P.append(C.softbox('hop', (0.3, 0.2, 0.26), radius=0.03, step=0.05, mat=M['dark'], loc=(x, ZB + 0.12, TOP - 0.62)))
        for zz in (1.2, 3.4, 5.6):
            P.append(box(M, 'dark', (0.17, 0.05, 0.05), (x, ZB + 0.06, zz), 0.008))
    P = bake(P + ST.build(M))
    return P, 'Empire City Police, 1st Precinct', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.55, -1.0, 0.42), 'zoom': 1.0}


def mwin(w, o, lit, n=2, trans=0.28, spandrel=0.0):
    """a modern window in its reveal: slim aluminium frame, mullions, an opening light, blinds; spandrel = teal glass below it"""
    u, wd, z0, z1 = o
    h, y, f = z1 - z0, 0.2, 0.055
    for s in (-1, 1):
        w.b('alu', (f, 0.12, h), (u + s * (wd / 2 - f / 2), y, (z0 + z1) / 2), 0.006)
        w.b('alu', (wd, 0.12, f), (u, y, (z0 + z1) / 2 + s * (h / 2 - f / 2)), 0.006)
        w.b('dark', (0.02, 0.5, h + 0.03), (u + s * (wd / 2 + 0.006), 0.37, (z0 + z1) / 2), 0.0)
    for k in range(1, n):
        w.b('alu', (0.045, 0.11, h), (u - wd / 2 + wd * k / n, y, (z0 + z1) / 2), 0.005)
    if trans and h > 1.3:
        w.b('alu', (wd, 0.11, 0.045), (u, y, z1 - h * trans), 0.005)
    w.b('clear', (wd - 0.05, 0.012, h - 0.05), (u, y, (z0 + z1) / 2), 0.0)
    w.b('winglow' if lit else 'black', (wd, 0.02, h), (u, 0.62, (z0 + z1) / 2), 0.0)
    for k in range(n):
        d = h * w.r.choice([0.0, 0.12, 0.25, 0.25, 0.5])
        for q in range(int(d / 0.055)):
            w.b('cream', (wd / n - 0.12, 0.04, 0.004), (u - wd / 2 + wd * (k + 0.5) / n, y + 0.12, z1 - 0.08 - q * 0.055), 0.0, tilt=RX(28))
    w.b('alu', (wd + 0.1, 0.22, 0.035), (u, 0.05, z0 - 0.018), 0.008)
    if spandrel:
        w.b('teal', (wd, 0.06, spandrel - 0.05), (u, 0.06, z0 - spandrel / 2 - 0.02), 0.008)
        for k in range(1, n):
            w.b('alu', (0.03, 0.03, spandrel - 0.05), (u - wd / 2 + wd * k / n, 0.02, z0 - spandrel / 2 - 0.02), 0.004)


def ring(rx, ry, z, n=72, cx=0, cy=0, k=3.2):
    """a rounded-rectangle outline (superellipse)"""
    out = []
    for i in range(n):
        a = TAU * i / n
        c, q = math.cos(a), math.sin(a)
        out.append((cx + rx * math.copysign(abs(c) ** (2 / k), c), cy + ry * math.copysign(abs(q) ** (2 / k), q), z))
    return out


def acunit(M, P, x, y, z):
    P.append(C.softbox('ac', (2.2, 1.6, 1.15), radius=0.05, step=0.14, mat=M['zinc'], loc=(x, y, z + 0.75)))
    for sx in (-0.9, 0.9):
        P.append(box(M, 'dark', (0.12, 1.5, 0.16), (x + sx, y, z + 0.09), 0.01))
    for dx in (-0.5, 0.5):
        P.append(turned(M, 'dark', [(0, 0), (0.38, 0), (0.41, 0.05), (0.43, 0.05), (0.43, -0.02), (0, -0.02)], (x + dx, y, z + 1.34), segs=26))
        for b in range(5):
            P.append(at(C.rbox('bl', (0.32, 0.1, 0.012), (0.19, 0, 0), M['steel'], bev=0.002, segs=1), (x + dx, y, z + 1.37), RZ(72 * b) @ RX(24)))
        for r in (0.13, 0.25, 0.36):
            P.append(C.tube('gr', [(x + dx + r * math.cos(TAU * i / 20), y + r * math.sin(TAU * i / 20), z + 1.42) for i in range(20)], radius=0.006, mat=M['dark'], closed=True, res=1, bevel_res=1))
    for k in range(12):
        P.append(box(M, 'dark', (2.0, 0.012, 0.03), (x, y - 0.802, z + 0.36 + k * 0.07), 0.003))


def bed_of(M, P, cx, cy, wd, dp, seed, n):
    """a raised planting bed: granite kerb with a coping, soil, clipped shrubs in two heights"""
    for s in (-1, 1):
        P.append(box(M, 'granite', (wd, 0.16, 0.42), (cx, cy + s * (dp / 2 - 0.08), 0.21), 0.012))
        P.append(box(M, 'granite', (0.16, dp - 0.32, 0.42), (cx + s * (wd / 2 - 0.08), cy, 0.21), 0.012))
        P.append(box(M, 'panel', (wd + 0.06, 0.26, 0.06), (cx, cy + s * (dp / 2 - 0.1), 0.45), 0.014))
        P.append(box(M, 'panel', (0.26, dp - 0.46, 0.06), (cx + s * (wd / 2 - 0.1), cy, 0.45), 0.014))
    P.append(box(M, 'soil', (wd - 0.3, dp - 0.3, 0.03), (cx, cy, 0.36), 0.004))
    for k in range(n):
        P += boxwood(M, (cx - wd / 2 + 0.65 + k * (wd - 1.3) / max(1, n - 1), cy + (0.14 if k % 2 else -0.1), 0.36), 0.44 if k % 2 else 0.54, 0.5 if k % 2 else 0.85, seed + k)


def hospital():
    """Empire General: a stone podium (the two floors he walks, src/hospital.js WIN) with a ward tower above, a drop-off canopy, the
    ambulance bay on the east side and a helipad on the roof"""
    ST.by.clear()
    M, P = F.Lazy(), []
    HW, ZF, ZB, T = 20.0, -11.0, 9.0, 0.4
    B, Y2, POD = 0.12, 0.12 + 3.75, 0.12 + 7.5
    X4 = (8.7, 11.7, 14.7, 17.7)
    s0 = [(-x, 2.2, B + .5, B + 2.75) for x in X4[::-1]] + [(-4.4, 3.2, B + .15, B + 2.9), (4.4, 3.2, B + .15, B + 2.9)] + [(x, 2.2, B + 1.95, B + 2.75) for x in X4]
    s1 = [(x, 2.2, Y2 + .8, Y2 + 2.7) for x in [-q for q in X4[::-1]] + [-4.4, 0, 4.4] + list(X4)]
    n0 = [(x, w, B + a, B + b) for x, w, a, b in ((-11.35, 1.8, 1.3, 2.7), (-7.05, 1.8, 1.3, 2.7), (-1.6, 1.8, 1.3, 2.7), (1.7, 1, 2, 2.7), (5.4, 1.6, 1.3, 2.7), (17.3, 2.2, 1.1, 2.7))]
    n1 = [(x, w, Y2 + .8, Y2 + 2.7) for x, w in ((-17.4, 2.2), (-14.4, 2.2), (-10, 1.8), (-7.05, 1.8), (-1.6, 1.8), (14.2, 2.2), (17.3, 2.2))]
    flip = lambda L: [(-x, w, a, b) for x, w, a, b in L]
    faces = [(40.0, ((0, ZF, 0), 0), s0, s1, (0, 2.6, 0, B + 2.9), 1), (40.0, ((0, ZB, 0), 180), flip(n0), flip(n1), None, 2),
             (20.0, ((-HW, -1, 0), -90), [(7.2, 2.2, B + .5, B + 2.75)], [(2.4, 1.4, Y2 + .8, Y2 + 2.7), (-3.2, 1.6, Y2 + .8, Y2 + 2.7)], None, 3),
             (20.0, ((HW, -1, 0), 90), [], [(-3.4, 2.2, Y2 + .8, Y2 + 2.7), (3.4, 2.2, Y2 + .8, Y2 + 2.7)], (-3.6, 2.9, 0, B + 2.75), 4)]
    for L, fr, lo, hi, door, seed in faces:
        w = Wall(M, P, L, fr, 100 + seed)
        w.L = L if L > 30 else L - 2 * T
        ops = lo + ([door] if door else [])
        w.courses(0, B + 0.45, 1, 'granite', [o for o in ops], T + 0.05, 0.05, 0.012, 1.6, 0.006)
        for a, b, o, n in ((B + 0.45, Y2 - 0.25, ops, 4), (Y2 + 0.1, POD - 0.3, hi, 4)):
            w.courses(a, b, n, 'panel', o, T, 0.0, 0.01, 1.5, 0.012)
        w.courses(Y2 - 0.25, Y2 + 0.1, 1, 'alu', [], T, 0.05, 0.01, 3.0, 0.01)
        w.courses(POD - 0.3, POD + 0.95, 2, 'panel', [], T, 0.0, 0.01, 2.4, 0.012)
        for a, b, o in ((0.0, Y2, ops), (Y2, POD + 0.9, hi)):
            w.courses(a, b, 1, 'dark', o, 0.03, -(T + 0.004), 0.0, 99)
        for i, o in enumerate(lo):
            mwin(w, o, w.r.random() < 0.85, 3 if o[1] > 3 else 2 if o[1] > 1.2 else 1)
        for o in hi:
            mwin(w, o, w.r.random() < 0.75)
        if seed == 1:                                     # sun fins beside every upper window, a hood over the emergency strip
            for o in hi:
                for q in (-1, 1):
                    w.b('alu', (0.05, 0.42, 2.5), (o[0] + q * (o[1] / 2 + 0.16), -0.2, Y2 + 1.72), 0.01)
                w.b('alu', (o[1] + 0.37, 0.42, 0.05), (o[0], -0.2, Y2 + 2.98), 0.01)
    cap = lambda x0, x1, y0, y1, z, m='alu': P.append(C.loft('cap', [[(x0 - o, y0 - o, zz), (x1 + o, y0 - o, zz), (x1 + o, y1 + o, zz), (x0 - o, y1 + o, zz)] for o, zz in ((0, z), (0.07, z), (0.08, z + .02), (0.08, z + .12), (0.05, z + .14), (-T - .05, z + .14), (-T - .05, z), (-T, z))], M[m], closed=True, smooth=False, uv=0.5))
    cap(-HW, HW, ZF, ZB, POD + 0.95)
    P.append(box(M, 'roof', (39.3, 19.3, 0.1), (0, -1, POD + 0.25), 0.01))
    # ---- the ward tower: four floors set back over the podium, a glazed centre bay full height
    tx, ty0, ty1, FL, NF = 16.6, ZF + 2.6, ZB - 2.4, 3.6, 4
    TZ = POD + 0.3
    TOP = TZ + FL * NF
    cols = [-14.7, -11.7, -8.7, 8.7, 11.7, 14.7]
    for L, fr, seed in ((2 * tx, ((0, ty0, 0), 0), 11), (2 * tx, ((0, ty1, 0), 180), 12), (ty1 - ty0, ((-tx, (ty0 + ty1) / 2, 0), -90), 13), (ty1 - ty0, ((tx, (ty0 + ty1) / 2, 0), 90), 14)):
        w = Wall(M, P, L, fr, 200 + seed)
        w.L = L if L > 30 else L - 2 * T
        front = seed == 11
        for k in range(NF):
            z = TZ + k * FL
            if L > 30:
                ops = [(x, 2.2, z + .8, z + 2.75) for x in cols] + ([] if front else [(x, 2.2, z + .8, z + 2.75) for x in (-4.4, 0, 4.4)])
                wide = [(0, 11.2, z - 0.001, z + FL + 0.001)] if front else []
            else:
                ops, wide = [(x, 2.2, z + .8, z + 2.75) for x in (-4.6, 0, 4.6)], []
            w.courses(z, z + FL - 0.35, 3, 'panel', ops + wide, T, 0.0, 0.01, 1.5, 0.012)
            w.courses(z + FL - 0.35, z + FL, 1, 'panel_b', wide, T, 0.05, 0.012, 3.0, 0.01)
            w.courses(z, z + FL, 1, 'dark', ops + wide, 0.03, -(T + 0.004), 0.0, 99)
            for o in ops:
                mwin(w, o, w.r.random() < 0.7)
                for q in (-1, 1):
                    w.b('alu', (0.05, 0.3, 2.2), (o[0] + q * (o[1] / 2 + 0.1), -0.13, z + 1.78), 0.008)
            if front:                                     # curtain wall: seven panes a floor, teal spandrels at the slab, fins outside
                for i in range(7):
                    u = -4.8 + i * 1.6
                    lit = w.r.random() < 0.8
                    w.b('clear', (1.52, 0.014, FL - 0.75), (u, 0.0, z + FL / 2 + 0.3), 0.0)
                    w.b('winglow' if lit else 'black', (1.6, 0.02, FL - 0.7), (u, 0.7, z + FL / 2 + 0.3), 0.0)
                    w.b('teal', (1.54, 0.05, 0.6), (u, 0.02, z + 0.3), 0.006)
                    for q in range(w.r.choice([0, 6, 12, 20])):
                        w.b('cream', (1.4, 0.04, 0.004), (u, 0.14, z + FL - 0.12 - q * 0.055), 0.0, tilt=RX(28))
                    w.b('alu', (1.6, 0.1, 0.06), (u, 0.0, z + 0.62), 0.008)
                    w.b('alu', (1.6, 0.1, 0.06), (u, 0.0, z + 2.5), 0.008)
        w.courses(TOP, TOP + 1.1, 1, 'panel', [], T, 0.0, 0.01, 2.4, 0.012)
        w.courses(TOP, TOP + 1.05, 1, 'dark', [], 0.03, -(T + 0.004), 0.0, 99)
        if front:
            for i in range(8):
                w.b('alu', (0.07, 0.34, FL * NF), (-5.6 + i * 1.6, -0.12, TZ + FL * NF / 2), 0.012)
            for q in (-1, 1):
                w.b('panel_b', (0.36, 0.75, FL * NF + 1.1), (q * 5.82, 0.1, TZ + (FL * NF + 1.1) / 2), 0.02)
    cap(-tx, tx, ty0, ty1, TOP + 1.1)
    P.append(box(M, 'roof', (2 * tx - 0.7, ty1 - ty0 - 0.7, 0.1), (0, (ty0 + ty1) / 2, TOP + 0.3), 0.01))
    for sx in (-1, 1):                                   # corner posts, so no joint opens on an edge
        for x, y, z0, z1 in ((HW, ZF, 0.57, POD + 0.95), (HW, ZB, 0.57, POD + 0.95), (tx, ty0, TZ, TOP + 1.1), (tx, ty1, TZ, TOP + 1.1)):
            q = 1 if y in (ZB, ty1) else -1
            n = round((z1 - z0) / 1.8)
            for k in range(n):
                h = (z1 - z0) / n
                P.append(box(M, 'panel_b', (0.46, 0.46, h - 0.012), (sx * (x - 0.205), y - q * 0.205, z0 + (k + 0.5) * h), 0.014))
        for y, q in ((ZF, -1), (ZB, 1)):
            P.append(box(M, 'granite', (0.54, 0.54, 0.575), (sx * (HW - 0.2), y - q * 0.2, 0.2875), 0.014))
    # ---- names in light
    fr = Wall(M, P, 40, ((0, ZF, 0), 0), 9)
    P.append(letters('EMPIRE GENERAL HOSPITAL', 1.0, M['letterglow'], (0, ZF - 0.07, POD + 0.32), depth=0.07, bevel=0.012, spacing=1.12))
    P.append(letters('EMPIRE GENERAL', 0.95, M['letterglow'], (-11.1, ty0 - 0.07, TOP + 0.38), depth=0.07, bevel=0.012, spacing=1.05))
    for a, b in ((2.0, 0.62), (0.62, 2.0)):               # the cross on the tower's shoulder
        P.append(C.softbox('cr', (a, 0.2, b), radius=0.05, step=0.1, mat=M['redglow'], loc=(11.7, ty0 - 0.12, TOP + 0.75)))
    # ---- the entrance: revolving-door drum of glass between two sliding doors' frames, vestibule behind
    P.append(box(M, 'winglow', (2.6, 0.03, 2.9), (0, ZF + 1.5, B + 1.45), 0.0))
    P.append(box(M, 'granite', (2.6, 2.0, 0.05), (0, ZF + 0.7, B - 0.02), 0.004))
    for s in (-1, 1):
        P.append(box(M, 'panel', (0.05, 1.5, 2.9), (s * 1.29, ZF + 0.75, B + 1.45), 0.004))
        P.append(box(M, 'alu', (0.08, 0.16, 2.9), (s * 1.26, ZF + 0.22, B + 1.45), 0.01))
    P.append(box(M, 'alu', (2.6, 0.2, 0.16), (0, ZF + 0.22, B + 2.32), 0.012))
    P.append(box(M, 'clear', (2.44, 0.012, 0.42), (0, ZF + 0.22, B + 2.62), 0.0))
    for k, (x, y) in enumerate(((-0.92, 0.27), (-0.32, 0.2), (0.32, 0.2), (0.92, 0.27))):
        for e in (-1, 1):
            P.append(box(M, 'alu', (0.05, 0.045, 2.2), (x + e * 0.28, ZF + y, B + 1.12), 0.006))
        for z, h in ((0.1, 0.16), (1.02, 0.05), (2.19, 0.06)):
            P.append(box(M, 'alu', (0.56, 0.04, h), (x, ZF + y, B + z), 0.006))
        P.append(box(M, 'clear', (0.52, 0.012, 2.0), (x, ZF + y, B + 1.2), 0.0))
        P.append(box(M, 'teal', (0.5, 0.014, 0.05), (x, ZF + y - 0.004, B + 1.45), 0.001))
    # ---- the drop-off canopy: a rounded slab with a lit edge on four flared columns, downlights in its soffit
    cy, rx, ry, cz = ZF - 4.1, 8.4, 3.95, 3.36
    P.append(C.loft('can', [ring(rx * a, ry * a, z, cy=cy, k=5) for a, z in ((0.02, cz), (0.955, cz), (0.985, cz + .05), (1.0, cz + .14), (1.0, cz + .34), (0.985, cz + .42), (0.96, cz + .45), (0.94, cz + .39), (0.02, cz + .36))], M['panel_b'], closed=True, uv=0.6, cap_start=True, cap_end=True))
    P.append(C.tube('edge', ring(rx * 1.002, ry * 1.004, cz + 0.24, cy=cy, k=5), radius=0.03, mat=M['letterglow'], closed=True, res=1, bevel_res=2))
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * 6.2, cy + sy * 2.3
            P.append(turned(M, 'panel', [(0, 0), (0.42, 0), (0.42, 0.1), (0.26, 0.2), (0.21, 0.5), (0.19, 1.7), (0.23, 2.5), (0.36, 3.0), (0.62, 3.3), (0.7, cz + 0.02), (0, cz + 0.02)], (x, y, 0), segs=36))
            P.append(turned(M, 'alu', [(0.425, 0.0), (0.44, 0.005), (0.44, 0.09), (0.425, 0.1)], (x, y, 0), segs=36))
    for i in range(-3, 4):
        for y in (cy - 1.3, cy + 1.3):
            P.append(turned(M, 'warm', [(0, 0), (0.1, 0), (0.11, 0.012), (0, 0.012)], (i * 1.75, y, cz - 0.01), segs=20))
            P.append(turned(M, 'alu', [(0.11, -0.012), (0.14, -0.01), (0.14, 0.01), (0.11, 0.01)], (i * 1.75, y, cz - 0.004), segs=20))
    P.append(letters('MAIN ENTRANCE', 0.26, M['teal'], (0, cy - ry - 0.012, cz + 0.12), depth=0.012, bevel=0.003, spacing=1.25))
    for i in range(-3, 4):
        if abs(i) > 0:
            P.append(turned(M, 'steel', [(0, 0), (0.085, 0), (0.085, 0.78), (0.07, 0.86), (0.03, 0.9), (0, 0.905)], (i * 2.3, cy - 4.5, 0), segs=22))
            P.append(turned(M, 'letterglow', [(0.0855, 0.66), (0.0875, 0.665), (0.0875, 0.72), (0.0855, 0.725)], (i * 2.3, cy - 4.5, 0), segs=22))
    # ---- planting each side of the canopy, benches between
    for s in (-1, 1):
        bed_of(M, P, s * 14.3, ZF - 1.5, 10.4, 1.7, 300 + s * 20, 9)
        for q in (-1, 1):
            bx = s * 14.3 + q * 2.6
            for k in range(6):
                P.append(box(M, 'oak' if False else 'bronze', (1.9, 0.065, 0.045), (bx, ZF - 3.35 + k * 0.082, 0.46), 0.01))
            for k in range(3):
                P.append(box(M, 'bronze', (1.9, 0.035, 0.07), (bx, ZF - 2.83 + k * 0.03, 0.62 + k * 0.12), 0.01))
            for e in (-0.75, 0.75):
                P.append(C.tube('bl', [(bx + e, ZF - 3.38, 0), (bx + e, ZF - 3.36, 0.4), (bx + e, ZF - 2.9, 0.42), (bx + e, ZF - 2.78, 0.94)], radius=0.022, mat=M['dark'], res=5, bevel_res=3))
                P.append(pipe(M, 'dark', [(bx + e, ZF - 2.9, 0.42), (bx + e, ZF - 2.84, 0)], 0.02))
        # the second row, toward the street: deeper beds with two staggered lines of shrubs
        bed_of(M, P, s * 13.4, ZF - 6.6, 8.6, 1.5, 500 + s * 20, 7)
    # the ambulance drive: dark paving from the bay to the avenue, a granite kerb each side, hatching and the word on the ground
    P.append(box(M, 'pad', (5.6, 24.8, 0.03), (HW + 3.6, -13.0, 0.012), 0.004))
    ap = C.loft('apron', [[(HW + 3.6 - w, y, z), (HW + 3.6 + w, y, z), (HW + 3.6 + w, y, z - 0.2), (HW + 3.6 - w, y, z - 0.2)] for y, w, z in ((-25.4, 2.8, 0.027), (-26.4, 3.0, -0.045), (-27.25, 3.6, -0.118))], M['pad'], closed=True, smooth=False, cap_start=True, cap_end=True)
    P.append(ap)
    for s in (-1, 1):
        for k in range(15):
            if s > 0 or -25.4 + (k + 0.5) * 1.6 < -9.4:
                P.append(box(M, 'granite', (0.18, 1.585, 0.07), (HW + 3.6 + s * 2.88, -25.4 + (k + 0.5) * 1.6, 0.03), 0.012))
    for k in range(9):
        P.append(at(C.rbox('hz', (0.16, 1.5, 0.004), (0, 0, 0), M['yellow'], bev=0.0, segs=1), (HW + 1.5 + k * 0.52, -10.6, 0.031), RZ(-35)))
    P.append(at(letters('AMBULANCE', 0.85, M['white'], (0, 0, 0), depth=0.004, bevel=0.0, spacing=1.05), (HW + 3.6, -17.6, 0.031), RX(-90)))
    # ---- the ambulance bay, east side: a deep canopy with a lit red fascia, glazed doors, bumpers, bollards, ground hatching
    ay, ex = -4.6, HW
    P.append(box(M, 'winglow', (0.03, 2.9, B + 2.75), (ex - 1.2, ay, (B + 2.75) / 2), 0.0))
    for s in (-1, 1):
        P.append(box(M, 'panel', (1.2, 0.05, B + 2.75), (ex - 0.6, ay + s * 1.44, (B + 2.75) / 2), 0.004))
        P.append(box(M, 'alu', (0.16, 0.09, B + 2.75), (ex - 0.2, ay + s * 1.4, (B + 2.75) / 2), 0.01))
        for e in (-1, 1):
            P.append(box(M, 'alu', (0.05, 0.06, 2.4), (ex - 0.18, ay + s * 0.68 + e * 0.64, B + 1.2), 0.006))
        for z, h in ((0.12, 0.22), (1.0, 0.07), (2.38, 0.07)):
            P.append(box(M, 'alu', (0.045, 1.26, h), (ex - 0.18, ay + s * 0.68, B + z), 0.006))
        P.append(box(M, 'clear', (0.012, 1.24, 2.2), (ex - 0.18, ay + s * 0.68, B + 1.25), 0.0))
        P.append(box(M, 'red', (0.014, 1.2, 0.08), (ex - 0.172, ay + s * 0.68, B + 1.45), 0.001))
    P.append(box(M, 'alu', (0.18, 2.9, 0.14), (ex - 0.2, ay, B + 2.5), 0.012))
    ax, aw, ad, az = ex + 3.3, 6.6, 9.0, 3.45
    P.append(box(M, 'panel_b', (aw, ad, 0.16), (ax, ay, az + 0.08), 0.02))
    P.append(box(M, 'roof', (aw - 0.5, ad - 0.5, 0.06), (ax, ay, az + 0.6), 0.004))
    for (w_, d_, x, y) in ((aw + 0.1, 0.1, ax, ay - ad / 2), (aw + 0.1, 0.1, ax, ay + ad / 2), (0.1, ad + 0.1, ax + aw / 2, ay)):
        P.append(box(M, 'red', (w_, d_, 0.72), (x, y, az + 0.4), 0.02))
        P.append(box(M, 'alu', (w_ + 0.04, d_ + 0.04, 0.05), (x, y, az + 0.78), 0.012))
    P.append(letters('EMERGENCY', 0.56, M['letterglow'], (ax, ay - ad / 2 - 0.06, az + 0.4), depth=0.05, bevel=0.01, spacing=1.2))
    P.append(at(letters('AMBULANCE ONLY', 0.52, M['letterglow'], (0, 0, 0), depth=0.05, bevel=0.01, spacing=1.15), (ax + aw / 2 + 0.06, ay, az + 0.4), RZ(90)))
    for sy in (-1, 1):
        x, y = ax + aw / 2 - 0.5, ay + sy * (ad / 2 - 0.6)
        P.append(turned(M, 'alu', [(0, 0), (0.17, 0), (0.17, 3.3), (0.24, 3.38), (0.24, az + 0.01), (0, az + 0.01)], (x, y, 0), segs=28))
        P.append(turned(M, 'yellow', [(0.171, 0.05), (0.2, 0.06), (0.2, 1.05), (0.171, 1.07)], (x, y, 0), segs=28))
        for z in (0.3, 0.55, 0.8):
            P.append(turned(M, 'black', [(0.2005, z), (0.203, z), (0.203, z + 0.12), (0.2005, z + 0.12)], (x, y, 0), segs=28))
        P.append(turned(M, 'yellow', [(0, 0), (0.09, 0), (0.09, 0.92), (0.07, 0.99), (0.03, 1.02), (0, 1.02)], (ex + 0.6, ay + sy * 2.1, 0), segs=22))
    for i in range(3):
        for j in range(3):
            P.append(turned(M, 'warm', [(0, 0), (0.12, 0), (0.13, 0.015), (0, 0.015)], (ex + 1.2 + i * 2, ay - 3 + j * 3, az - 0.012), segs=20))
    # ---- the podium roof: air handlers, vent stacks; the plant room and the helipad on the tower
    for x, y in ((-18.2, -4.5), (18.2, -4.5), (-18.2, 2), (18.2, 2)):
        acunit(M, P, x, y, POD + 0.25) if False else P.append(turned(M, 'zinc', [(0, 0), (0.3, 0), (0.3, 0.7), (0.42, 0.74), (0.46, 0.9), (0.3, 1.05), (0, 1.1)], (x, y, POD + 0.3), segs=28))
    zr = TOP + 0.35
    pr = Wall(M, P, 6.4, ((-11.6, ty0 + 3.2, 0), 0), 41)
    P.append(box(M, 'zinc', (6.4, 6.6, 2.6), (-11.6, ty0 + 6.6, zr + 1.3), 0.03))
    for k in range(20):
        P.append(at(C.rbox('lv', (6.0, 0.12, 0.018), (0, 0, 0), M['alu'], bev=0.003, segs=1), (-11.6, ty0 + 3.24, zr + 0.3 + k * 0.11), RX(35)))
    P.append(box(M, 'alu', (6.6, 6.8, 0.08), (-11.6, ty0 + 6.6, zr + 2.64), 0.02))
    for x in (-13.2, -10.4):
        acunit(M, P, x, ty0 + 1.7, zr) if False else None
    acunit(M, P, -5.4, ty1 - 2.0, zr)
    acunit(M, P, -5.4, ty1 - 4.6, zr)
    hx, hy, hz, hr = 6.6, (ty0 + ty1) / 2, zr + 1.7, 7.1
    P.append(turned(M, 'pad', [(0, 0.24), (hr - 0.12, 0.24), (hr, 0.2), (hr, 0.02), (hr - 0.1, 0), (0, 0)], (hx, hy, hz), segs=96))
    P.append(turned(M, 'white', [(5.3, 0.241), (5.3, 0.246), (5.65, 0.246), (5.65, 0.241)], (hx, hy, hz), segs=96))
    P.append(turned(M, 'yellow', [(6.55, 0.241), (6.55, 0.246), (6.75, 0.246), (6.75, 0.241)], (hx, hy, hz), segs=96))
    for sx in (-1, 1):
        P.append(box(M, 'white', (0.75, 5.0, 0.008), (hx + sx * 1.5, hy, hz + 0.244), 0.0))
    P.append(box(M, 'white', (2.4, 0.75, 0.008), (hx, hy, hz + 0.244), 0.0))
    for k in range(16):
        a = TAU * k / 16
        c, s = math.cos(a), math.sin(a)
        P.append(turned(M, 'letterglow' if k % 2 else 'blueglobe', [(0, 0), (0.08, 0), (0.08, 0.05), (0.05, 0.1), (0, 0.11)], (hx + c * (hr - 0.2), hy + s * (hr - 0.2), hz + 0.24), segs=14))
        P.append(pipe(M, 'steel', [(hx + c * hr, hy + s * hr, hz + 0.1), (hx + c * (hr + 1.1), hy + s * (hr + 1.1), hz + 0.02)], 0.025))
        P.append(pipe(M, 'steel', [(hx + c * 5.4, hy + s * 5.4, zr - 0.05), (hx + c * 6.3, hy + s * 6.3, hz)], 0.07))
        b = a + TAU / 16
        P.append(pipe(M, 'steel', [(hx + c * 5.4, hy + s * 5.4, zr - 0.05), (hx + math.cos(b) * 6.3, hy + math.sin(b) * 6.3, hz)], 0.04))
    for r in (hr + 0.38, hr + 0.74, hr + 1.1):            # the safety net round the edge
        P.append(C.tube('net', [(hx + r * math.cos(TAU * i / 72), hy + r * math.sin(TAU * i / 72), hz + 0.1 - (r - hr) * 0.073) for i in range(72)], radius=0.014 if r < hr + 1 else 0.026, mat=M['steel'], closed=True, res=1, bevel_res=1))
    for k in range(8):                                    # steps up to the pad from the plant room, with a rail each side
        P.append(box(M, 'steel', (0.3, 1.1, 0.04), (-2.75 + k * 0.29, hy, zr + 0.2 + k * 0.22), 0.004))
    for s in (-1, 1):
        P.append(pipe(M, 'steel', [(-2.95, hy + s * 0.57, zr + 0.05), (-0.55, hy + s * 0.57, zr + 1.85)], 0.04))
        P.append(C.tube('hr', [(-2.95, hy + s * 0.57, zr + 0.05), (-2.95, hy + s * 0.57, zr + 1.05), (-0.6, hy + s * 0.57, zr + 2.9), (-0.6, hy + s * 0.57, zr + 1.9)], radius=0.022, mat=M['yellow'], res=2, bevel_res=2, smooth_path=False))
    mx, my = -7.4, ty0 + 1.4                              # the windsock
    P.append(turned(M, 'white', [(0, 0), (0.12, 0), (0.07, 0.1), (0.035, 4.2), (0, 4.2)], (mx, my, zr), segs=16))
    for k in range(5):
        r0, r1 = 0.32 - k * 0.04, 0.32 - (k + 1) * 0.04
        rg = [[(mx + 0.1 + (k + t) * 0.42, my + (r0 + (r1 - r0) * t) * math.cos(TAU * i / 20), zr + 4.1 - 0.05 * (k + t) ** 1.6 + (r0 + (r1 - r0) * t) * math.sin(TAU * i / 20)) for i in range(20)] for t in (0, 0.33, 0.66, 1)]
        o = C.loft('sock', rg, M['red' if k % 2 == 0 else 'white'], closed=True)
        C.solidify(o, 0.006, 0)
        P.append(o)
    P = bake(P + ST.build(M))
    return P, 'Empire General Hospital', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.62, -1.0, 0.36), 'zoom': 1.0}


if __name__ == '__main__':
    C.run({'precinct': precinct, 'hospital': hospital})
