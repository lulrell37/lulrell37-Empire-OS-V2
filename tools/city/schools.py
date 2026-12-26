"""The two schools from the outside, and what stands round them (src/schools.js holds the insides; src/venueSites.js the lots).
    .tools/blender.sh -b -t 2 --python tools/city/schools.py -- elementary highschool playground schoolbus ballfield
Same rules as civic.py: fronts face -Y, origin at the middle of the building on the ground, windows cut where the rooms have them.
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import civic as V
from civic import F, C, ST, Wall, box, mwin, bake, bed_of, boxwood, acunit, at, flat, glow, letters, pipe, turned, RX, RY, RZ, TAU, Matrix, Vector

F.Lazy.MAKE.update({
    'brickr': lambda: C.pbr('school_brick', asset='Bricks101', tint=(0.5, 0.2, 0.13), mix=0.55, rough=0.85, normal=1.0),
    'brickb': lambda: C.pbr('school_buff', asset='Bricks101', tint=(0.74, 0.55, 0.36), mix=0.78, rough=0.85, normal=1.0),
    'b1': lambda: flat('brick_a', (0.36, 0.12, 0.07), 0.85), 'b2': lambda: flat('brick_b', (0.44, 0.17, 0.1), 0.85),
    'b3': lambda: flat('brick_c', (0.6, 0.43, 0.27), 0.85), 'b4': lambda: flat('brick_d', (0.52, 0.36, 0.22), 0.85),
    'seam': lambda: C.pbr('school_seam_roof', asset='Metal032', tint=(0.08, 0.27, 0.3), mix=0.92, rough=0.45, metal=0.45, normal=0.35),
    'blue': lambda: flat('play_blue', (0.02, 0.16, 0.55), 0.3, coat=0.3), 'green': lambda: flat('play_green', (0.05, 0.42, 0.12), 0.32, coat=0.3),
    'orange': lambda: flat('play_orange', (0.9, 0.25, 0.02), 0.32, coat=0.3), 'royal': lambda: flat('school_royal', (0.02, 0.07, 0.32), 0.4, coat=0.2),
    'busy': lambda: flat('bus_yellow', (0.95, 0.46, 0.01), 0.25, coat=0.6), 'busglass': lambda: flat('bus_glass', (0.02, 0.028, 0.034), 0.06, metal=0.3),
    'tail': lambda: glow('neon_red_tail', (0.6, 0.02, 0.01), (1.0, 0.05, 0.02), 0.7), 'amber': lambda: glow('neon_amber', (0.95, 0.45, 0.02), (1.0, 0.5, 0.05), 0.7),
    'asphalt': lambda: C.pbr('school_asphalt', asset='Asphalt010', tint=(0.2, 0.2, 0.21), mix=0.5, rough=0.95, normal=0.8),
    'paving': lambda: C.pbr('school_paving', asset='Concrete034', tint=(0.6, 0.58, 0.54), rough=0.85, normal=0.6),
    'track': lambda: C.pbr('running_track', asset='Asphalt010', tint=(0.42, 0.1, 0.06), mix=0.92, rough=0.95, normal=0.5),
    'turf': lambda: C.pbr('turf_a', asset='Carpet016', tint=(0.09, 0.24, 0.05), mix=0.92, rough=1.0, normal=1.0),
    'turf_b': lambda: C.pbr('turf_b', asset='Carpet016', tint=(0.12, 0.3, 0.07), mix=0.92, rough=1.0, normal=1.0),
    'rub_b': lambda: C.pbr('play_rubber_blue', asset='Asphalt010', tint=(0.07, 0.24, 0.4), mix=0.93, rough=0.95, normal=0.5),
    'rub_t': lambda: C.pbr('play_rubber_tan', asset='Asphalt010', tint=(0.62, 0.47, 0.28), mix=0.93, rough=0.95, normal=0.5),
    'rub_g': lambda: C.pbr('play_rubber_green', asset='Asphalt010', tint=(0.16, 0.36, 0.16), mix=0.93, rough=0.95, normal=0.5),
})
_bake, _letters = V.bake, letters


def letters(body, size, mat, loc, depth=0.03, bevel=0.006, **k):
    """raised letters; small ones without a rounded edge, and no more curve steps than their size shows"""
    o = _letters(body, size, mat, loc, depth=depth, bevel=0.0 if size < 0.3 else bevel, **k)
    if o.type == 'FONT':
        o.data.resolution_u = 2 if size < 0.3 else 4
        o.data.bevel_resolution = 1
    return o



def bake(P):
    if os.environ.get('DEBUG_TRIS'):                         # what is heavy, by piece name
        import collections
        import bpy
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        n = collections.Counter()
        for o in P:
            if o is None:
                continue
            me = o.evaluated_get(dg).to_mesh()
            me.calc_loop_triangles()
            n[o.name.split('.')[0]] += len(me.loop_triangles)
            o.evaluated_get(dg).to_mesh_clear()
        print('HEAVY', n.most_common(12))
    return _bake(P)


B, T = 0.12, 0.4
MW = lambda w, o, lit, n=2: mwin(w, o, lit, n)


def skin(w, m, z0, z1, ops, thick=T, out=0.0):
    """brickwork (or stone) round the openings: one panel between cuts, the photo running on unbroken"""
    cuts = sorted({-w.L / 2, w.L / 2, *[x for o in ops for x in (o[0] - o[1] / 2, o[0] + o[1] / 2)]})
    for s, e in zip(cuts, cuts[1:]):
        z, spans = z0, []                                               # every opening in this column, floor over floor (only the first was cut before: upstairs windows were bricked over)
        for lo, hi in sorted((o[2], o[3]) for o in ops if abs((s + e) / 2 - o[0]) < o[1] / 2):
            spans.append((z, min(z1, lo))); z = max(z, hi)
        for a, b in spans + [(z, z1)]:
            if b - a > 0.03 and e - s > 0.02:
                w.b(m, (e - s, thick, b - a), ((s + e) / 2, thick / 2 - out, (a + b) / 2), 0.0, uv=1.8)


def soldier(w, u, wd, z, cols, h=0.23, out=0.03, key=None):
    """a flat arch of bricks stood on end, splayed a little toward the middle, with a keystone"""
    n = max(3, round((wd + 0.3) / 0.078))
    p = (wd + 0.3) / n
    for k in range(n):
        x = -(wd + 0.3) / 2 + (k + 0.5) * p
        if key and abs(x) < 0.1:
            continue
        w.b(cols[w.r.randrange(len(cols))], (p - 0.011, 0.1, h), (u + x, 0.05 - out, z + h / 2), 0.004, tilt=RY(math.degrees(x / (wd + 0.3) * 0.32)))
    if key:
        w.b(key, (0.2, 0.14, h + 0.08), (u, 0.05 - out - 0.02, z + h / 2 + 0.02), 0.014, 2)


def sill(w, u, wd, z, m='lime'):
    w.b(m, (wd + 0.26, 0.34, 0.11), (u, 0.05, z - 0.055), 0.02, 2)


def corbel(w, z, cols, L=None):
    """three stepped brick courses with a dentil row under them"""
    L = L or w.L
    n = round(L / 0.42)
    for k in range(n):
        w.b(cols[k % 2], (0.2, 0.09, 0.2), (-L / 2 + (k + 0.5) * L / n, -0.045, z + 0.1), 0.006)
    for k in range(2):
        w.b(cols[k], (L, 0.12 + 0.05 * k, 0.075), (0, -0.06 - 0.025 * k + 0.05, z + 0.24 + 0.08 * k), 0.006)


def doors(M, P, x, y, z, wd=2.2, h=2.45, m='alu'):
    """a pair of glazed school doors in their frame, push bars and kick plates, a lit lobby behind"""
    P.append(box(M, 'winglow', (wd, 0.03, h + 0.5), (x, y + 1.3, z + (h + .5) / 2), 0.0))
    P.append(box(M, 'granite', (wd, 1.5, 0.04), (x, y + 0.6, z - 0.02), 0.004))
    for s in (-1, 1):
        P.append(box(M, 'dark', (0.04, 1.2, h + 0.5), (x + s * (wd / 2 + 0.0), y + 0.75, z + (h + .5) / 2), 0.0))
        P.append(box(M, m, (0.08, 0.16, h + 0.5), (x + s * (wd / 2 - 0.04), y + 0.2, z + (h + .5) / 2), 0.01))
        cx, lw = x + s * (wd / 4 - 0.02), wd / 2 - 0.12
        for e in (-1, 1):
            P.append(box(M, m, (0.1, 0.05, h - 0.1), (cx + e * (lw / 2 - 0.05), y + 0.2, z + h / 2), 0.008))
        for q, t in ((0.14, 0.26), (h - 0.12, 0.1)):
            P.append(box(M, m, (lw - 0.2, 0.05, t), (cx, y + 0.2, z + q), 0.006))
        P.append(box(M, 'clear', (lw - 0.18, 0.012, h - 0.45), (cx, y + 0.2, z + h / 2 + 0.05), 0.0))
        P.append(pipe(M, 'steel', [(cx - lw / 2 + 0.05, y + 0.16, z + 1.02), (cx - lw / 2 + 0.05, y + 0.1, z + 1.04), (cx + lw / 2 - 0.05, y + 0.1, z + 1.04), (cx + lw / 2 - 0.05, y + 0.16, z + 1.02)], 0.016))
    P.append(box(M, m, (wd, 0.16, 0.09), (x, y + 0.2, z + h), 0.01))
    P.append(box(M, m, (wd, 0.16, 0.08), (x, y + 0.2, z + h + 0.46), 0.01))
    P.append(box(M, 'clear', (wd - 0.1, 0.012, 0.36), (x, y + 0.2, z + h + 0.23), 0.0))


def slope(M, P, p0, p1, e0, e1, m='seam', gap=0.46):
    """a roof plane of standing-seam metal: eave p0->p1, top e0->e1 (e0 over p0's side); a raised seam every `gap`, a folded eave"""
    p0, p1, e0, e1 = (Vector(q) for q in (p0, p1, e0, e1))
    o = C.loft('roof', [[tuple(p0), tuple(p1)], [tuple(e0), tuple(e1)]], M[m], closed=False, smooth=False, uv=0.9)
    if sum(q.normal.z * q.area for q in o.data.polygons) < 0:      # an open sheet's "outside" is a coin toss: a roof always faces the sky
        o.data.flip_normals()
    P.append(o)
    ax = (p1 - p0).normalized()
    up = ((e0 + e1) / 2 - (p0 + p1) / 2)
    up = (up - ax * up.dot(ax)).normalized()
    nrm = ax.cross(up)
    if nrm.z < 0:
        nrm = -nrm
    L, H = (p1 - p0).length, (e0 - p0).dot(up)
    a0, a1 = (e0 - p0).dot(ax), (e1 - p0).dot(ax)
    R = Matrix((ax, up, nrm)).transposed().to_4x4()
    n = max(2, round(L / gap))
    for k in range(n + 1):
        s = L * k / n
        t = H
        if a0 > 1e-3 and s < a0:
            t = H * s / a0
        if a1 < L - 1e-3 and s > a1:
            t = min(t, H * (L - s) / (L - a1))
        if t > 0.15:
            ST.add(m, (0.028, t, 0.05), (0, 0, 0.02), 0.006, Matrix.Translation(p0 + ax * s + up * t / 2) @ R, 0.9)
    ST.add(m, (L, 0.05, 0.14), (0, 0.0, -0.05), 0.01, Matrix.Translation((p0 + p1) / 2) @ R, 0.9)


def ridge(M, P, a, b, m='seam'):
    P.append(C.tube('ridge', [a, b], radius=0.075, mat=M[m], res=1, bevel_res=2, smooth_path=False))


def flag(M, P, x, y, h=8.5):
    P.append(turned(M, 'granite', [(0, 0), (0.55, 0), (0.55, 0.1), (0.5, 0.14), (0.42, 0.16), (0.42, 0.3), (0.38, 0.34), (0, 0.34)], (x, y, 0), segs=36))
    P.append(turned(M, 'alu', [(0, 0.34), (0.16, 0.34), (0.15, 0.4), (0.075, 0.46), (0.07, 1.2), (0.045, h), (0.06, h + 0.02), (0.06, h + 0.07), (0, h + 0.08)], (x, y, 0), segs=24))
    P.append(turned(M, 'gold', [(0, h + 0.07)] + [(0.09 * math.sin(math.radians(t)), h + 0.16 - 0.09 * math.cos(math.radians(t))) for t in range(20, 180, 20)] + [(0, h + 0.25)], (x, y, 0), segs=20))
    f = lambda u, v: (x + 0.06 + u * 1.9, y + 0.11 * math.sin(u * 7 + v * 1.2) * (0.25 + u), h - 0.1 - v * 1.15 - 0.16 * u * u)
    for k in range(13):                                   # stripes, then the canton
        r = [[f(i / 24, (k + t) / 13) for i in range(25)] for t in (0, 0.5, 1)]
        o = C.loft('st', r, M['cloth_red' if k % 2 == 0 else 'cloth_white'], closed=False)
        C.solidify(o, 0.006, 0)
        P.append(o)
    r = [[(q[0], q[1] - 0.006, q[2]) for q in [f(i / 24 * 0.4, t / 6 * 7 / 13) for i in range(25)]] for t in range(7)]
    P.append(C.loft('ca', r, M['flagblue'], closed=False))
    o = C.loft('cb', [[(q[0], q[1] + 0.012, q[2]) for q in a] for a in r], M['flagblue'], closed=False)
    P.append(o)
    P.append(pipe(M, 'rope', [(x + 0.07, y, h - 0.02), (x + 0.085, y - 0.02, 1.4), (x + 0.075, y, 1.3)], 0.005))


def sign(M, P, x, y, name, sub, brick, cols):
    """the school's sign at the walk: brick piers with stone caps, a stone panel with raised letters, a lit letter board under it"""
    for s in (-1, 1):
        P.append(box(M, brick, (0.55, 0.55, 1.75), (x + s * 2.05, y, 0.875), 0.0, uv=1.8))
        P.append(box(M, 'lime', (0.72, 0.72, 0.1), (x + s * 2.05, y, 1.8), 0.02))
        P.append(C.loft('py', [[(x + s * 2.05 + a * r, y + b * r, z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for r, z in ((0.31, 1.85), (0.22, 1.93), (0.03, 2.05))], M['lime'], smooth=False, cap_end=True))
    P.append(box(M, brick, (3.6, 0.42, 0.45), (x, y, 0.225), 0.0, uv=1.8))
    P.append(box(M, 'lime', (3.6, 0.5, 0.08), (x, y, 0.49), 0.015))
    P.append(box(M, 'lime', (3.56, 0.24, 0.62), (x, y, 1.42), 0.02))
    P.append(box(M, 'lightbox', (3.3, 0.16, 0.5), (x, y, 0.82), 0.01))
    for z in (0.56, 1.08):
        P.append(box(M, 'dark', (3.5, 0.24, 0.05), (x, y, z), 0.01))
    for z in (0.73, 0.89):
        P.append(box(M, 'dark', (3.3, 0.19, 0.008), (x, y, z), 0.0))
    for s, rz in ((-1, 0), (1, 180)):
        for t, q, z, m, d in ((name, 0.27, 1.5, 'royal', 0.13), (sub, 0.12, 1.24, 'royal', 0.13), ('WINTER BREAK  DEC 23 - JAN 2', 0.115, 0.95, 'black', 0.09), ('READ SOMETHING GOOD', 0.115, 0.79, 'black', 0.09)):
            P.append(at(letters(t, q, M[m], (0, 0, 0), depth=0.012, bevel=0.003, spacing=1.08), (x, y + s * d, z), RZ(rz)))


def paving(M, P, x0, x1, y0, y1, z=0.06, s=1.5, m='paving'):
    """a walk of real slabs with open joints, on a darker bed"""
    P.append(box(M, 'asphalt', (x1 - x0, y1 - y0, z), ((x0 + x1) / 2, (y0 + y1) / 2, z / 2 - 0.012), 0.0, uv=2.0))
    nx, ny = max(1, round((x1 - x0) / s)), max(1, round((y1 - y0) / s))
    for i in range(nx):
        for j in range(ny):
            P.append(box(M, m, ((x1 - x0) / nx - 0.016, (y1 - y0) / ny - 0.016, 0.05), (x0 + (i + 0.5) * (x1 - x0) / nx, y0 + (j + 0.5) * (y1 - y0) / ny, z - 0.018), 0.008, uv=1.6))


def rack(M, P, x, y, n=5, L=2.6):
    """a wave bicycle rack"""
    pts = [(x - L / 2 + L * k / (n * 8), y, 0.45 - 0.4 * math.cos(TAU * k / 8)) for k in range(n * 8 + 1)]
    P.append(pipe(M, 'steel', pts, 0.026, True))


def bench(M, P, x, y, rz=0, m='royal'):
    Q = []
    for k in range(4):
        Q.append(C.rbox('sl', (1.8, 0.085, 0.032), (0, -0.16 + k * 0.105, 0.45), M[m], bev=0.012, segs=2))
    for k in range(3):
        Q.append(C.rbox('bk', (1.8, 0.03, 0.085), (0, 0.24 + k * 0.03, 0.6 + k * 0.115), M[m], bev=0.012, segs=2))
    for s in (-0.7, 0.7):
        Q.append(C.tube('lg', [(s, -0.2, 0), (s, -0.19, 0.3), (s, -0.14, 0.42), (s, 0.18, 0.43), (s, 0.27, 0.55), (s, 0.335, 0.9)], radius=0.024, mat=M['dark'], res=5, bevel_res=2))
        Q.append(C.tube('l2', [(s, 0.3, 0), (s, 0.22, 0.25), (s, 0.16, 0.42)], radius=0.022, mat=M['dark'], res=4, bevel_res=2))
    for o in Q:
        P.append(at(o, (x, y, 0), RZ(rz)))


EW = {'s': [(-20, 2.6, .8, 2.7), (-17.5, 1.6, .8, 2.7), (-10.9, 2.4, .8, 2.7), (-7.4, 2.4, .8, 2.7), (-2.75, 1.7, .15, 2.85), (2.75, 1.7, .15, 2.85), (7, 2.6, .8, 2.7), (12, 2.4, 1, 2.8), (15.6, 2.4, 1, 2.8)],
      'n': [(-19.6, 2.4, 1.75, 2.8), (-16, 2.4, 1.75, 2.8), (-10.9, 2.4, .8, 2.7), (-7.4, 2.4, .8, 2.7), (-2, 1.2, 2, 2.75), (2.2, 2.2, .9, 2.7), (5.8, 2.2, .9, 2.7), (10.3, 1.6, 1.2, 2.7), (15, 2.4, .8, 2.7), (19, 2.4, .8, 2.7)], 'e': [(-4.8, 2.4, .8, 2.7)], 'w': []}


def elementary():
    """Riverside Elementary: buff brick under a wide blue-green metal roof, a gabled porch on brick piers, a bell cupola on the ridge,
    a band of children's tiles under the windows"""
    ST.by.clear()
    M, P = F.Lazy(), []
    HW, ZF, ZB, EZ = 22.0, -11.0, 9.0, B + 3.75
    up = lambda L, sg=1, d=0: [(sg * (u - d) if sg > 0 else -(u - d), w, B + a, B + b) for u, w, a, b in L]
    faces = [(44, ((0, ZF, 0), 0), up(EW['s']), (0, 2.2, 0, B + 2.95), 1), (44, ((0, ZB, 0), 180), up(EW['n'], -1), None, 2),
             (20, ((-HW, -1, 0), -90), up(EW['w'], 1, 1), None, 3), (20, ((HW, -1, 0), 90), up(EW['e'], -1, 1), None, 4)]
    R = random.Random(8)
    for L, fr, win, door, seed in faces:
        w = Wall(M, P, L, fr, 300 + seed)
        w.L = L if L > 30 else L - 2 * T
        ops = win + ([door] if door else [])
        w.courses(0, B + 0.34, 1, 'lime', ops, T + 0.06, 0.06, 0.016, 1.5, 0.007)
        skin(w, 'brickb', B + 0.34, EZ, ops)
        w.courses(0, EZ, 1, 'dark', ops, 0.03, -(T + 0.004), 0.0, 99)
        for o in win:
            MW(w, o, R.random() < 0.85, 3 if o[1] > 2.5 else 2 if o[1] > 1.3 else 1)
            soldier(w, o[0], o[1], o[3], ('b3', 'b4'), key='lime')
            sill(w, o[0], o[1], o[2])
            if o[2] > B + 0.7 and o[1] > 1.5:              # the children's tiles, every one its own colour, some with a cut-out shape
                n = round(o[1] / 0.2)
                for k in range(n):
                    c = R.choice(['red', 'yellow', 'blue', 'green', 'orange', 'teal'])
                    w.b(c, (0.185, 0.03, 0.185), (o[0] - o[1] / 2 + (k + 0.5) * o[1] / n, -0.012, o[2] - 0.25), 0.007, 2)
                    if k % 2:
                        w.put(C.lathe('dot', [(0, 0.012), (0.05, 0.012), (0.058, 0.004), (0.058, 0)], segs=5 if k % 4 == 1 else 18, mat=M['cream']))
                        P[-1].matrix_world = Matrix.Translation(Vector(fr[0])) @ RZ(fr[1]) @ Matrix.Translation((o[0] - o[1] / 2 + (k + 0.5) * o[1] / n, -0.026, o[2] - 0.25)) @ RX(90)
        w.b('cream', (w.L, 0.1, 0.3), (0, -0.05, EZ - 0.15), 0.02, 2)
        n = round(w.L / 3.67)
        for k in range(n + 1):                               # brick piers between the rooms, with stone caps
            x = -w.L / 2 + k * w.L / n
            if any(abs(x - o[0]) < o[1] / 2 + 0.32 for o in ops) or abs(x) > w.L / 2 - 0.2:
                continue
            w.b('brickb', (0.52, 0.14, EZ - B - 0.75), (x, -0.07, (EZ + B + 0.06) / 2), 0.0, uv=1.8)
            w.b('lime', (0.6, 0.2, 0.09), (x, -0.08, EZ - 0.34), 0.016, 2)
    for sx in (-1, 1):
        for y, q in ((ZF, -1), (ZB, 1)):
            P.append(box(M, 'brickb', (0.62, 0.62, EZ - 0.02), (sx * (HW - 0.25), y - q * 0.25, EZ / 2), 0.0, uv=1.8))
            P.append(box(M, 'lime', (0.72, 0.72, 0.46), (sx * (HW - 0.25), y - q * 0.25, 0.23), 0.016))
    # ---- the roof: hipped, wide eaves with a boarded soffit, gutters and downpipes
    O, RZ_ = 0.85, 3.7
    x1, y0, y1 = HW + O, ZF - O, ZB + O
    yc, run = (y0 + y1) / 2, (y1 - y0) / 2
    xr, zr = x1 - run, EZ + RZ_
    slope(M, P, (-x1, y0, EZ), (x1, y0, EZ), (-xr, yc, zr), (xr, yc, zr))
    slope(M, P, (x1, y1, EZ), (-x1, y1, EZ), (xr, yc, zr), (-xr, yc, zr))
    slope(M, P, (x1, y0, EZ), (x1, y1, EZ), (xr, yc, zr), (xr, yc, zr))
    slope(M, P, (-x1, y1, EZ), (-x1, y0, EZ), (-xr, yc, zr), (-xr, yc, zr))
    ridge(M, P, (-xr, yc, zr + 0.03), (xr, yc, zr + 0.03))
    for sx in (-1, 1):
        for y in (y0, y1):
            ridge(M, P, (sx * x1, y, EZ + 0.02), (sx * xr, yc, zr + 0.03))
    P.append(box(M, 'cream', (2 * x1 - 0.1, y1 - y0 - 0.1, 0.03), (0, yc, EZ - 0.03), 0.0))
    for k in range(round(2 * x1 / 0.6)):                    # soffit boards
        x = -x1 + 0.3 + k * 0.6
        for y in (y0 + 0.42, y1 - 0.42):
            P.append(box(M, 'wood_white', (0.56, 0.74, 0.02), (x, y, EZ - 0.05), 0.004))
    gut = [(-0.075, 0.07), (-0.08, 0.0), (-0.05, -0.06), (0.05, -0.06), (0.075, 0.0), (0.07, 0.07), (0.058, 0.07), (0.06, 0.0), (0.04, -0.045), (-0.04, -0.045), (-0.065, 0.0), (-0.062, 0.07)]
    for y, q in ((y0 - 0.07, 1), (y1 + 0.07, 1)):
        P.append(C.loft('gut', [[(x, y + a, EZ - 0.05 + b) for a, b in gut] for x in (-x1, x1)], M['alu'], closed=True, smooth=False))
        for sx in (-1, 1):
            wy = ZF if y < 0 else ZB
            s = -1 if y < 0 else 1
            P.append(pipe(M, 'alu', [(sx * (HW - 0.9), y, EZ - 0.1), (sx * (HW - 0.9), y, EZ - 0.28), (sx * (HW - 0.9), wy + s * 0.12, EZ - 0.75), (sx * (HW - 0.9), wy + s * 0.12, 0.25), (sx * (HW - 0.9), wy + s * 0.3, 0.12)], 0.045))
    # ---- the porch: four brick piers, a gable in the same roof, the name and a clock
    PX, PY, GZ = 4.6, ZF - 3.9, EZ + 0.1
    for sx in (-1, 1):
        for x in (PX - 0.45, 2.3):
            P.append(box(M, 'brickb', (0.62, 0.62, GZ - 0.6), (sx * x, PY + 0.45, (GZ - 0.6) / 2 + 0.05), 0.0, uv=1.8))
            P.append(box(M, 'lime', (0.76, 0.76, 0.5), (sx * x, PY + 0.45, 0.25), 0.02))
            P.append(box(M, 'lime', (0.78, 0.78, 0.12), (sx * x, PY + 0.45, GZ - 0.52), 0.02))
        P.append(box(M, 'brickb', (0.62, 0.62, GZ - 0.6), (sx * (PX - 0.45), ZF - 0.31, (GZ - 0.6) / 2 + 0.05), 0.0, uv=1.8))
        P.append(box(M, 'cream', (0.34, 3.9, 0.46), (sx * (PX - 0.45), ZF - 1.95, GZ - 0.22), 0.02))
    P.append(box(M, 'cream', (2 * PX - 0.5, 0.36, 0.46), (0, PY + 0.45, GZ - 0.22), 0.02))
    GH = 2.1
    P.append(C.loft('gab', [[(-PX, y, GZ), (PX, y, GZ), (0.02, y, GZ + GH), (-0.02, y, GZ + GH)] for y in (PY + 0.32, PY + 0.62)], M['brickb'], closed=True, smooth=False, uv=1.8, cap_start=True, cap_end=True))
    back = lambda z: y0 + (z - EZ) / RZ_ * run             # where the porch roof dies into the main one
    ov = 0.5
    for sx in (-1, 1):
        a, b = (sx * (PX + ov), PY - 0.3, GZ - GH * ov / PX), (sx * (PX + ov), y0 + 0.1, GZ - GH * ov / PX)
        c, d = (0, PY - 0.3, GZ + GH), (0, back(GZ + GH), GZ + GH)
        slope(M, P, a, b, c, d) if sx < 0 else slope(M, P, b, a, d, c)
        P.append(C.loft('rake', [[(sx * (PX + ov), y, a[2] - 0.12), (sx * (PX + ov), y, a[2] + 0.06), (0, y, GZ + GH + 0.06), (0, y, GZ + GH - 0.16)] for y in (PY - 0.34, PY - 0.26)], M['cream'], closed=True, smooth=False, cap_start=True, cap_end=True))
    ridge(M, P, (0, PY - 0.3, GZ + GH + 0.03), (0, back(GZ + GH), GZ + GH + 0.03))
    P.append(box(M, 'wood_white', (2 * PX - 0.9, 3.6, 0.04), (0, ZF - 1.9, GZ - 0.02), 0.0))
    for k in range(11):
        P.append(box(M, 'cream', (0.05, 3.6, 0.05), (-3.6 + k * 0.72, ZF - 1.9, GZ - 0.06), 0.008))
    P.append(letters('RIVERSIDE ELEMENTARY', 0.34, M['royal'], (0, PY + 0.27, GZ - 0.22), depth=0.03, bevel=0.006, spacing=1.12))
    P.append(at(C.lathe('clk', [(0, 0.05), (0.44, 0.05), (0.46, 0.09), (0.56, 0.1), (0.6, 0.05), (0.6, 0)], segs=56, mat=M['lime']), (0, PY + 0.32, GZ + 0.92), RX(90)))
    P.append(at(C.lathe('clf', [(0, 0.056), (0.43, 0.056)], segs=48, mat=M['lightbox']), (0, PY + 0.32, GZ + 0.92), RX(90)))
    for k in range(12):
        a = TAU * k / 12
        P.append(at(C.rbox('tk', (0.02, 0.012, 0.09 if k % 3 == 0 else 0.05), (0, 0, 0.36), M['black'], bev=0.002, segs=1), (0, PY + 0.258, GZ + 0.92), RY(math.degrees(a))))
    for l, a in ((0.2, 245), (0.31, 90)):
        P.append(at(C.rbox('hd', (0.028, 0.01, l), (0, 0, l / 2 - 0.03), M['black'], bev=0.003, segs=1), (0, PY + 0.25, GZ + 0.92), RY(a)))
    for x in (-1.9, 1.9):                                  # lanterns under the porch
        P.append(pipe(M, 'dark', [(x, ZF - 2, GZ - 0.05), (x, ZF - 2, GZ - 0.5)], 0.01))
        P.append(turned(M, 'warm', [(0, 0), (0.1, 0.02), (0.15, 0.1), (0.15, 0.24), (0.1, 0.32), (0, 0.34)], (x, ZF - 2, GZ - 0.86), segs=20))
        P.append(turned(M, 'dark', [(0.155, 0.22), (0.2, 0.22), (0.13, 0.33), (0.05, 0.38), (0, 0.38), (0, 0.36)], (x, ZF - 2, GZ - 0.86), segs=20))
    doors(M, P, 0, ZF, B)
    # ---- the bell cupola
    cz = zr - 0.35
    P.append(box(M, 'cream', (2.0, 2.0, 0.9), (0, yc, cz + 0.45), 0.03))
    P.append(box(M, 'cream', (2.24, 2.24, 0.1), (0, yc, cz + 0.93), 0.03))
    for sx in (-1, 1):
        for sy in (-1, 1):
            P.append(box(M, 'cream', (0.22, 0.22, 1.25), (sx * 0.8, yc + sy * 0.8, cz + 1.6), 0.03))
    for rz in (0, 90, 180, 270):                            # an arch in each side
        pts = [(-0.7, 0), (-0.7, 0.55)] + [(0.7 * math.cos(math.radians(t)), 0.55 + 0.45 * math.sin(math.radians(t))) for t in range(180, -1, -15)] + [(0.7, 0.55), (0.7, 0)]
        out = [(-0.7, 0)] + [(-0.7, 1.24)] * 7 + [(0.7, 1.24)] * 7 + [(0.7, 0)] * 0
        out = [(a, 1.24 if 0 < i < len(pts) - 1 else 0) for i, (a, b) in enumerate(pts)]
        o = C.loft('ar', [[(a, y, b) for a, b in pts] for y in (-0.9, -0.78)] + [[(a, -0.78, b) for a, b in out], [(a, -0.9, b) for a, b in out], [(a, -0.9, b) for a, b in pts]], M['cream'], closed=False, smooth=False)
        P.append(at(o, (0, yc, cz + 0.98), RZ(rz)))
    P.append(box(M, 'cream', (2.3, 2.3, 0.14), (0, yc, cz + 2.3), 0.03))
    V.moulding(M, P, [(0, cz + 2.3), (0.12, cz + 2.33), (0.18, cz + 2.4), (0.2, cz + 2.46), (0, cz + 2.46)], -1.15, 1.15, yc - 1.15, yc + 1.15, 'cream')
    rf = [(1.34, 2.44), (1.05, 2.62), (0.74, 2.95), (0.42, 3.4), (0.16, 3.85), (0.05, 4.0)]
    P.append(C.loft('cup', [[(math.copysign(r, c), yc + math.copysign(r, s), cz + z) for c, s in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for r, z in rf], M['seam'], closed=True, smooth=False, cap_end=True, uv=0.9))
    P.append(turned(M, 'gold', [(0, 4.0), (0.05, 4.0), (0.04, 4.12), (0.1, 4.2), (0.1, 4.26), (0.03, 4.34), (0.02, 4.9), (0, 4.95)], (0, yc, cz), segs=16))
    P.append(turned(M, 'bronze', [(0.0, 1.0), (0.09, 1.0), (0.16, 0.95), (0.21, 0.8), (0.25, 0.55), (0.33, 0.38), (0.39, 0.3), (0.38, 0.27), (0.31, 0.33), (0.2, 0.5), (0, 0.6)], (0, yc, cz + 0.98), segs=36))
    P.append(box(M, 'cedar', (1.5, 0.12, 0.12), (0, yc, cz + 2.05), 0.015))
    # ---- outside the doors: the walk, beds, benches, flag, sign
    paving(M, P, -4.4, 4.4, -23.0, ZF - 0.05)
    paving(M, P, -21, -4.45, -14.2, -12.4)
    paving(M, P, 4.45, 21, -14.2, -12.4)
    for s in (-1, 1):
        bed_of(M, P, s * 10.0, -15.6, 8.6, 1.7, 40 + s, 7)
        bench(M, P, s * 3.55, -17.9, 90 * -s, 'teal')
    for x in (-9.2, -12.6, 9.2):
        rack(M, P, x, -13.3)
    flag(M, P, -6.2, -19.5)
    sign(M, P, 8.6, -20.6, 'RIVERSIDE ELEMENTARY', 'HOME OF THE OTTERS', 'brickb', ('b3', 'b4'))
    P = bake(P + ST.build(M))
    return P, 'Riverside Elementary School', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.5, -1.0, 0.42), 'zoom': 1.0}


HS = {'s0': [(-23.6, 2.6, .8, 2.8), (-19.4, 2.6, .8, 2.8), (-14.9, 2.6, .8, 2.8), (-9.9, 2.4, .8, 2.7), (-6.3, 2.4, .8, 2.7), (-2.75, 1.7, .15, 2.9), (2.75, 1.7, .15, 2.9), (7, 2.6, .8, 2.7)],
      'n0': [(-23.2, 2.4, .8, 2.7), (-18.4, 2.4, .8, 2.7), (-13.4, 2.4, .8, 2.7), (-9.4, 2.4, .8, 2.7), (-3.3, 1.4, .8, 2.7), (.6, 1.2, 2, 2.8)], 'w0': [(8.2, 2.4, .8, 2.8)], 'e0': [],
      's1': [(-23.6, 2.6, .8, 2.8), (-19.4, 2.6, .8, 2.8), (-14.9, 2.6, .8, 2.8), (-7.7, 2.4, .8, 2.7), (-3.8, 2.4, .8, 2.7), (1.2, 2.4, 1.45, 2.7), (4.8, 2.4, 1.45, 2.7), (8.1, 1.6, 1.45, 2.7), (14, 2.6, .6, 2.9), (18, 2.6, .6, 2.9), (22, 2.6, .6, 2.9)],
      'n1': [(-23.2, 2.4, .8, 2.7), (-18.4, 2.4, .8, 2.7), (-13.4, 2.4, .8, 2.7), (-9.4, 2.4, .8, 2.7), (-3.3, 1.4, .8, 2.7), (1.1, 1.6, 1.45, 2.7), (7, 2.2, .8, 2.7), (14, 2.6, .6, 2.9), (18, 2.6, .6, 2.9), (22, 2.6, .6, 2.9)],
      'w1': [(7.4, 2.4, .8, 2.8)], 'e1': [(-5, 2.6, .6, 2.9), (.9, 2.6, .6, 2.9), (6.8, 2.6, .6, 2.9)]}


def highschool():
    """Empire High: red brick and limestone, two floors of tall windows between piers, a stone entrance bay with a clock, and the gym
    standing a storey higher at the east end with arched stone heads over its windows"""
    ST.by.clear()
    M, P = F.Lazy(), []
    HW, ZF, ZB, Y2, H1, GT = 26.0, -12.0, 10.0, B + 3.95, B + 8.0, B + 10.2
    R = random.Random(5)
    bc = ('b1', 'b2')
    up = lambda L, z, sg=1, d=0: [(sg * (u - d), w, z + a, z + b) for u, w, a, b in L]
    faces = [(52, ((0, ZF, 0), 0), up(HS['s0'], B), up(HS['s1'], Y2), (0, 2.2, 0, B + 2.95), 1), (52, ((0, ZB, 0), 180), up(HS['n0'], B, -1), up(HS['n1'], Y2, -1), None, 2),
             (22, ((-HW, -1, 0), -90), up(HS['w0'], B, 1, 1), up(HS['w1'], Y2, 1, 1), None, 3), (22, ((HW, -1, 0), 90), [], up(HS['e1'], Y2, -1, 1), None, 4)]
    for L, fr, lo, hi, door, seed in faces:
        w = Wall(M, P, L, fr, 400 + seed)
        w.L = L if L > 30 else L - 2 * T
        ops = lo + ([door] if door else [])
        w.courses(0, B + 0.6, 2, 'lime', ops, T + 0.08, 0.08, 0.016, 1.4, 0.008)
        skin(w, 'brickr', B + 0.6, Y2 - 0.3, ops)
        w.courses(Y2 - 0.3, Y2 + 0.05, 1, 'lime', [], T + 0.06, 0.06, 0.02, 2.2, 0.006)
        skin(w, 'brickr', Y2 + 0.05, H1, hi)
        for a, b, o in ((0, Y2, ops), (Y2, H1, hi)):
            w.courses(a, b, 1, 'dark', o, 0.03, -(T + 0.004), 0.0, 99)
        gym = lambda u: (u > 10 if seed == 1 else u < -10 if seed == 2 else seed == 4)
        for o in lo + hi:
            MW(w, o, R.random() < 0.8, 3 if o[1] > 2.5 else 2 if o[1] > 1.3 else 1)
            sill(w, o[0], o[1], o[2])
            if gym(o[0]):                                    # a stone arch of cut wedges over the gym's windows, a brick tympanum in it
                r0 = o[1] / 2
                n = 11
                for k in range(n):
                    a = math.pi * (k + 0.5) / n
                    kk = 0.52 if k == n // 2 else 0.4
                    w.b('lime', (r0 * math.pi / n * 1.13 - 0.012, 0.18, kk), (o[0] - (r0 + kk / 2) * math.cos(a), 0.03, o[3] + (r0 + kk / 2) * math.sin(a) * 0.72), 0.014, 1, tilt=RY(math.degrees(a) - 90))
                w.b('lime', (0.4, 0.1, 0.4), (o[0], 0.0, o[3] + 0.42), 0.03, 2, tilt=RY(45))
            else:
                soldier(w, o[0], o[1], o[3], bc, key='lime')
            if o in hi and not gym(o[0]) and o[2] < Y2 + 1:
                w.b('panel_b', (o[1], 0.05, 0.42), (o[0], 0.0, o[2] - 0.38), 0.012, 2)
                for q in (-0.5, 0, 0.5):
                    w.b('lime', (0.3, 0.05, 0.3), (o[0] + q * o[1] * 0.62, -0.02, o[2] - 0.38), 0.02, 2, tilt=RY(45))
        us = {1: [-25.55, -21.5, -17.15, -12.1, -8.1, 9.35, 10.3, 16, 20, 25.6], 2: [-25.6, -20, -16, -10.3, -9.3, 3.7, 6.7, 11.4, 15.9, 20.8, 25.5], 3: [-10.2, -5.5, -1.2, 3.3, 10.2], 4: [-10.2, -3.0, 3.0, 9.6]}[seed]
        for x in us:                                         # piers with stone bases, offsets and caps
            g = gym(x) or seed == 4
            top = GT if g else H1
            w.b('brickr', (0.62, 0.2, top - 0.9), (x, -0.1, top / 2 + 0.2), 0.0, uv=1.8)
            w.b('lime', (0.74, 0.3, 0.66), (x, -0.12, 0.33), 0.02, 2)
            for z in (Y2 - 0.12, top - 0.28):
                w.b('lime', (0.74, 0.28, 0.16), (x, -0.12, z), 0.02, 2)
            w.b('lime', (0.66, 0.24, 0.12), (x, -0.08, Y2 + 0.03), 0.02, 2, tilt=RX(24))
    # ---- parapets: the classroom wing, then the gym, corbelled brick with a stone coping
    def crown(x0, x1, y0, y1, z, skip=None):
        for L, fr in ((x1 - x0, (((x0 + x1) / 2, y0, 0), 0)), (x1 - x0, (((x0 + x1) / 2, y1, 0), 180)), (y1 - y0, ((x0, (y0 + y1) / 2, 0), -90)), (y1 - y0, ((x1, (y0 + y1) / 2, 0), 90))):
            w = Wall(M, P, L, fr, 7)
            corbel(w, z - 0.55, bc)
            skin(w, 'brickr', z - 0.02, z + 0.62, [], 0.35)
            w.b('lime', (L + 0.24, 0.55, 0.13), (0, 0.17, z + 0.68), 0.025, 2)
    crown(-HW, 10.0, ZF, ZB, H1)
    P.append(box(M, 'roof', (35.6, 21.4, 0.1), (-8, -1, H1 + 0.1), 0.01))
    for L, fr in ((16, ((18, ZF, 0), 0)), (16, ((18, ZB, 0), 180)), (22, ((10, -1, 0), -90)), (22, ((HW, -1, 0), 90))):
        skin(Wall(M, P, L - (0.02 if L > 20 else 0), fr, 3), 'brickr', H1 - (0 if fr[1] != -90 else 0.1), GT, [])
    crown(10.0, HW, ZF, ZB, GT)
    P.append(box(M, 'roof', (15.6, 21.6, 0.1), (18, -1, GT + 0.1), 0.01))
    for x, y in ((-HW, ZF), (-HW, ZB), (HW, ZF), (HW, ZB)):
        t = GT if x > 0 else H1
        P.append(box(M, 'brickr', (0.72, 0.72, t - 0.5), (x - math.copysign(0.3, x), y - math.copysign(0.3, y), (t - 0.5) / 2 + 0.3), 0.0, uv=1.8))
        P.append(box(M, 'lime', (0.86, 0.86, 0.72), (x - math.copysign(0.3, x), y - math.copysign(0.3, y), 0.36), 0.02))
    # skylights and plant on the roofs
    for x in (-20, -14):
        acunit(M, P, x, 3, H1 + 0.12)
    for y in (-6, -1, 4):
        P.append(C.loft('sky', [[(18 + a * 3.2, y + b * 1.1, z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z in (GT + 0.1, GT + 0.55)], M['alu'], closed=True, smooth=False))
        P.append(C.loft('sk2', [[(18 + a * 3.2 * (1 - 0.1 * t), y + b * 1.1 * (1 - t), GT + 0.55 + 0.5 * math.sin(t * 1.57)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for t in (0, 0.25, 0.5, 0.75, 1)], M['clear'], closed=True, smooth=False))
    # ---- the entrance bay: ashlar standing 0.9 m proud, a moulded arch over the doors, the name, a clock, a stepped gable
    BX, BY, BT = 4.55, ZF - 0.9, B + 9.3
    w = Wall(M, P, 2 * BX, ((0, BY, 0), 0), 77)
    ops = [(-2.75, 1.7, B + .15, B + 2.9), (0, 2.3, 0, B + 3.0), (2.75, 1.7, B + .15, B + 2.9)]
    hi = [(x, 1.5, Y2 + 0.95, Y2 + 2.95) for x in (-2.5, 0, 2.5)]
    w.courses(0, Y2 - 0.1, 9, 'lime', ops, 0.5, 0.0, 0.016, 1.15, 0.008)
    w.courses(Y2 + 0.62, BT, 10, 'lime', hi, 0.5, 0.0, 0.016, 1.15, 0.008)
    w.courses(Y2 - 0.1, Y2 + 0.62, 1, 'panel_b', [], 0.5, 0.05, 0.02, 4.6, 0.0)
    w.courses(0, BT, 1, 'dark', ops + hi, 0.03, -0.5, 0.0, 99)
    for s in (-1, 1):
        w2 = Wall(M, P, 0.92, ((s * BX, ZF - 0.45, 0), 90 * s), 78)
        w2.courses(0, BT, 19, 'lime', [], 0.5, 0.0, 0.016, 1.2, 0.008)
        MW(w, (s * 2.75, 1.7, B + .15, B + 2.9), True, 2)
        for x, wd in ((s * 1.52, 0.42), (s * 4.1, 0.6)):     # clustered shafts either side of the doors and at the corners
            w.b('lime', (wd, 0.34, BT - 0.3), (x, -0.1, (BT - 0.3) / 2), 0.03, 2)
            w.b('lime', (wd + 0.16, 0.46, 0.7), (x, -0.12, 0.35), 0.03, 2)
            w.b('lime', (wd + 0.14, 0.44, 0.16), (x, -0.12, Y2 + 0.7), 0.03, 2)
    for o in hi:
        MW(w, o, True, 2)
        sill(w, o[0], o[1], o[2])
        w.b('lime', (o[1] + 0.3, 0.2, 0.14), (o[0], -0.02, o[3] + 0.12), 0.03, 2)
    for r, d, t in ((1.3, 0.0, 0.07), (1.46, -0.07, 0.08), (1.64, -0.14, 0.09)):   # the arch over the doors, three rolls stepping out
        P.append(C.tube('arch', [(r * math.cos(math.radians(a)), BY - 0.03 + d, B + 2.5 + r * 0.62 * math.sin(math.radians(a))) for a in range(0, 181, 9)], radius=t, mat=M['lime'], res=2, bevel_res=3))
    P.append(box(M, 'panel_b', (7.0, 0.34, 0.82), (0, BY - 0.2, Y2 + 0.26), 0.03))   # the name on a tablet in front of the shafts
    for z, h in ((Y2 - 0.18, 0.09), (Y2 + 0.7, 0.09)):
        P.append(box(M, 'lime', (7.2, 0.46, h), (0, BY - 0.2, z), 0.025))
    P.append(letters('EMPIRE HIGH SCHOOL', 0.55, M['bronze'], (0, BY - 0.39, Y2 + 0.26), depth=0.035, bevel=0.008, spacing=1.12))
    P.append(at(C.lathe('clk', [(0, 0.05), (0.62, 0.05), (0.64, 0.12), (0.72, 0.15), (0.8, 0.12), (0.86, 0.05), (0.86, 0)], segs=64, mat=M['lime']), (0, BY, BT - 0.72), RX(90)))
    P.append(at(C.lathe('clf', [(0, 0.056), (0.61, 0.056)], segs=48, mat=M['lightbox']), (0, BY, BT - 0.72), RX(90)))
    for k in range(12):
        P.append(at(C.rbox('tk', (0.03, 0.012, 0.13 if k % 3 == 0 else 0.07), (0, 0, 0.51), M['black'], bev=0.002, segs=1), (0, BY - 0.062, BT - 0.72), RY(30 * k)))
    for l, a in ((0.3, 245), (0.45, 90)):
        P.append(at(C.rbox('hd', (0.04, 0.01, l), (0, 0, l / 2 - 0.04), M['black'], bev=0.003, segs=1), (0, BY - 0.07, BT - 0.72), RY(a)))
    for k, (x, h) in enumerate(((BX, 0.42), (3.1, 0.5), (1.6, 0.6))):   # the stepped gable
        P.append(box(M, 'lime', (2 * x, 1.4, h), (0, BY + 0.7, BT + sum((0.42, 0.5, 0.6)[:k]) + h / 2), 0.02))
        P.append(box(M, 'lime', (2 * x + 0.18, 1.56, 0.1), (0, BY + 0.7, BT + sum((0.42, 0.5, 0.6)[:k + 1])), 0.025))
    doors(M, P, 0, BY + 0.15, B, 2.3, 2.5, 'bronze')
    # steps, lanterns
    for k in range(2):
        P.append(box(M, 'granite', (5.2 - k * 0.7, 1.7 - k * 0.38, 0.06 + 0.06 * k), (0, BY - 0.85 + k * 0.19, 0.03 + 0.03 * k), 0.012))
    for s in (-1, 1):
        x = s * 1.52
        P.append(pipe(M, 'bronze', [(x, BY - 0.25, 2.2), (x, BY - 0.42, 2.12), (x, BY - 0.46, 2.3)], 0.018, True))
        P.append(C.loft('lan', [[(x + a * r, BY - 0.46 + b * r, z) for a, b in ((-1, -.6), (-.6, -1), (.6, -1), (1, -.6), (1, .6), (.6, 1), (-.6, 1), (-1, .6))] for r, z in ((0.05, 2.3), (0.1, 2.34), (0.14, 2.72))], M['warm'], closed=True, smooth=False))
        P.append(C.loft('la2', [[(x + a * r, BY - 0.46 + b * r, z) for a, b in ((-1, -.6), (-.6, -1), (.6, -1), (1, -.6), (1, .6), (.6, 1), (-.6, 1), (-1, .6))] for r, z in ((0.14, 2.72), (0.19, 2.72), (0.17, 2.78), (0.06, 2.92), (0.015, 3.02))], M['bronze'], closed=True, smooth=False, cap_end=True))
    # the gym's name in the brick, a banner by it
    P.append(letters('GYMNASIUM', 0.56, M['cream'], (18, ZF - 0.05, B + 2.5), depth=0.04, bevel=0.008, spacing=1.1))
    for x, t in ((13.2, 'LIONS'), (22.8, 'LIONS')):
        rg = [[(x - 0.75 + 1.5 * i / 10, ZF - 0.16 - 0.03 * math.sin(i * 0.9 + z * 2), B + 2.3 - z) for i in range(11)] for z in (0, 0.4, 0.8, 1.2, 1.6)]
        P.append(C.loft('ban', rg, M['royal'], closed=False))
        P.append(letters(t, 0.4, M['yellow'], (x, ZF - 0.215, B + 1.5), depth=0.004, bevel=0.001))
        P.append(pipe(M, 'dark', [(x - 0.85, ZF - 0.16, B + 2.31), (x + 0.85, ZF - 0.16, B + 2.31)], 0.02))
    # ---- the forecourt
    paving(M, P, -5, 5, -25.0, BY - 0.02)
    paving(M, P, -25, -5.05, -15.6, -13.4)
    paving(M, P, 5.05, 25, -15.6, -13.4)
    for s in (-1, 1):
        bed_of(M, P, s * 12.0, -17.2, 11.4, 1.9, 60 + s, 9)
        for y in (-17.4, -21.2):
            bench(M, P, s * 4.15, y, 90 * -s)
    for x in (-18.4, -21.8, 9.5, 21.5):
        rack(M, P, x, -14.5)
    flag(M, P, -7.4, -20.6, 10)
    sign(M, P, 9.6, -22.6, 'EMPIRE HIGH SCHOOL', 'HOME OF THE LIONS', 'brickr', bc)
    P = bake(P + ST.build(M))
    return P, 'Empire High School', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.5, -1.0, 0.4), 'zoom': 1.0}


def schoolbus():
    """a conventional American school bus, 11 m, nose toward +X"""
    ST.by.clear()
    M, P = F.Lazy(), []
    W, X0, X1, ZL, ZT = 1.22, -5.4, 3.6, 0.62, 3.02
    # the body: a rounded roof section swept from the tail to the windscreen, corners drawn in at both ends
    def sec(x, k=1.0, top=ZT, w=W):
        r = 0.42
        q = [(w * k, ZL), (w * k, top - r)]
        q += [(w * k - r + r * math.cos(math.radians(a)), top - r + r * 0.86 * math.sin(math.radians(a))) for a in range(12, 91, 13)]
        q += [(w * k * 0.35, top - 0.035), (0, top - 0.02)]
        return [(x, -a, b) for a, b in q] + [(x, a, b) for a, b in q[-2::-1]]
    xs = [(X0, 0.9, -0.12), (X0 + 0.03, 0.95, -0.06), (X0 + 0.1, 0.985, -0.02), (X0 + 0.25, 1, 0), (X1 - 0.6, 1, 0), (X1 - 0.25, 0.99, -0.02), (X1 - 0.06, 0.97, -0.07), (X1, 0.94, -0.13)]
    P.append(C.loft('body', [sec(x, k, ZT + d) for x, k, d in xs], M['busy'], closed=True, cap_start=True, cap_end=True))
    # the hood: sloping, crowned, with fenders swelling out over the front wheels
    def hood(x, w, h, z0=0.55):
        a = [(-w, z0), (-w, h - 0.28), (-w + 0.05, h - 0.14), (-w * 0.78, h - 0.04), (-w * 0.4, h), (0, h + 0.015)]
        return [(x, p, q) for p, q in a] + [(x, -p, q) for p, q in a[-2::-1]]
    P.append(C.loft('hood', [hood(X1 - 0.05, 0.98, 1.66), hood(X1 + 0.3, 0.96, 1.62), hood(X1 + 0.9, 0.93, 1.54), hood(X1 + 1.35, 0.9, 1.46), hood(X1 + 1.55, 0.86, 1.36), hood(X1 + 1.62, 0.8, 1.2)], M['busy'], closed=True, cap_end=True))
    for s in (-1, 1):
        for cx in (X1 + 0.82, -2.75):                          # arches with a rolled lip, dark behind
            rg = []
            for rr, y in ((0.60, 0.1), (0.60, 0.29), (0.63, 0.33), (0.7, 0.33), (0.74, 0.28), (0.76, 0.1)):
                rg.append([(cx + rr * math.cos(math.radians(a)), s * (W - 0.24 + (y if cx > 0 else y * 0.35 + 0.17)), 0.52 + rr * math.sin(math.radians(a))) for a in range(-8, 189, 14)])
            P.append(C.loft('arch', rg, M['busy' if cx > 0 else 'black'], closed=False))
            P.append(at(C.lathe('well', [(0, 0), (0.6, 0), (0.6, 0.06), (0, 0.06)], segs=30, mat=M['black']), (cx, s * (W - 0.03 + (0 if cx < 0 else -0.05)), 0.54), RX(90)))
            tw = [(0.30, -0.12), (0.45, -0.13), (0.485, -0.1), (0.5, -0.04), (0.5, 0.04), (0.485, 0.1), (0.45, 0.13), (0.30, 0.12)]
            P.append(at(C.lathe('tyre', tw, segs=40, mat=M['rubber']), (cx, s * (W - 0.02 + (0.03 if cx > 0 else 0)), 0.5), RX(90)))
            rim = [(0, 0.05), (0.08, 0.06), (0.1, 0.02), (0.2, -0.02), (0.26, 0.03), (0.3, 0.11), (0.31, 0.12)]
            P.append(at(C.lathe('rim', rim, segs=32, mat=M['white']), (cx, s * (W - 0.02 + (0.03 if cx > 0 else 0)), 0.5), RX(90 if s < 0 else -90)))
            for k in range(8):
                a = TAU * k / 8
                P.append(at(C.lathe('nut', [(0, 0.03), (0.014, 0.03), (0.017, 0)], segs=6, mat=M['steel']), (cx + 0.15 * math.cos(a), s * (W + 0.0), 0.5 + 0.15 * math.sin(a)), RX(90 if s < 0 else -90)))
        # the side: windows in rounded black frames with a sliding sash, three rub rails, the name over the windows
        n = 9
        for k in range(n):
            x = X0 + 0.78 + k * 0.86
            if s < 0 and k == n - 1:
                continue
            P.append(C.softbox('wf', (0.76, 0.05, 0.76), radius=0.07, step=0.4, mat=M['black'], loc=(x, s * (W + 0.0), 2.18)))
            for z, h in ((2.355, 0.32), (2.0, 0.33)):
                P.append(C.softbox('wg', (0.67, 0.03, h), radius=0.04, step=0.4, k=2, mat=M['busglass'], loc=(x, s * (W + 0.018), z)))
            P.append(box(M, 'alu', (0.68, 0.02, 0.022), (x, s * (W + 0.03), 2.18), 0.004))
        for z, h in ((1.68, 0.09), (1.2, 0.09), (0.82, 0.09)):
            a, b = X0 + 0.12, (X1 - 0.12)
            for x0, x1 in (((a, -3.55), (-1.95, b)) if z < 1.1 else ((a, b),)):
                if s < 0:
                    x1 = min(x1, X1 - 1.05)
                P.append(C.softbox('rail', (x1 - x0, 0.045, h), radius=0.02, step=2.0, k=2, mat=M['black'], loc=((x0 + x1) / 2, s * (W + 0.012), z)))
        P.append(at(letters('EMPIRE CITY SCHOOLS', 0.23, M['black'], (0, 0, 0), depth=0.004, bevel=0.001, spacing=1.15), (-0.7, s * (W + 0.006), 1.44), RZ(0 if s < 0 else 180)))
        P.append(at(letters('27', 0.24, M['black'], (0, 0, 0), depth=0.004, bevel=0.001), (X1 + 0.32, s * 0.975, 1.18), RZ(0 if s < 0 else 180)))
        # mirrors on hoops, and the crossing mirrors at the nose
        P.append(C.tube('mr', [(X1 - 0.06, s * 1.12, 2.35), (X1 + 0.18, s * 1.42, 2.4), (X1 + 0.2, s * 1.46, 1.9), (X1 - 0.02, s * 1.14, 1.72)], radius=0.015, mat=M['black'], res=5, bevel_res=2))
        P.append(C.softbox('mb', (0.07, 0.2, 0.36), radius=0.03, step=0.04, mat=M['black'], loc=(X1 + 0.19, s * 1.47, 2.16)))
        P.append(C.softbox('mg', (0.012, 0.16, 0.3), radius=0.005, step=0.05, mat=M['steel'], loc=(X1 + 0.152, s * 1.47, 2.16)))
        P.append(C.tube('m2', [(X1 + 1.3, s * 0.88, 1.2), (X1 + 1.75, s * 1.1, 1.35), (X1 + 1.72, s * 1.12, 1.62)], radius=0.014, mat=M['black'], res=5, bevel_res=2))
        P.append(at(C.lathe('mc', [(0, 0.05), (0.06, 0.044), (0.1, 0.022), (0.12, 0), (0.1, -0.015), (0, -0.02)], segs=24, mat=M['steel']), (X1 + 1.72, s * 1.12, 1.7), RY(90)))
        # head lamps, indicators; lamps over the screens front and back
        P.append(C.softbox('hl', (0.06, 0.27, 0.2), radius=0.03, step=0.04, mat=M['black'], loc=(X1 + 1.6, s * 0.6, 0.98)))
        P.append(at(C.lathe('hb', [(0, 0.05), (0.05, 0.045), (0.085, 0.02), (0.09, 0)], segs=24, mat=M['lightbox']), (X1 + 1.62, s * 0.6, 0.98), RY(90)))
        P.append(C.softbox('ind', (0.05, 0.14, 0.09), radius=0.02, step=0.04, mat=M['amber'], loc=(X1 + 1.6, s * 0.6, 1.17)))
        for x, d in ((X1 - 0.03, 90), (X0 + 0.02, -90)):
            for y, m in ((0.93, 'tail'), (0.68, 'amber')):
                P.append(at(C.lathe('w8', [(0, 0.06), (0.05, 0.055), (0.085, 0.03), (0.09, 0), (0.115, 0), (0.115, -0.04)], segs=22, mat=M[m]), (x, s * y, 2.74), RY(d)))
                P.append(at(C.lathe('w9', [(0.115, -0.03), (0.125, 0.0), (0.12, 0.08), (0.11, 0.08), (0.11, 0.0)], segs=22, mat=M['black']), (x, s * y, 2.74), RY(d)))
        for z, m, r in ((1.42, 'tail', 0.09), (1.18, 'amber', 0.08), (0.96, 'lightbox', 0.06)):
            P.append(at(C.lathe('tl', [(0, 0.03), (r * 0.8, 0.026), (r, 0)], segs=22, mat=M[m]), (X0 - 0.005, s * 0.93, z), RY(-90)))
    # windscreen in two panes, wipers; the folding door on the kerb side; the driver's window is the last on the other
    for s in (-1, 1):
        P.append(C.softbox('ws', (0.05, 1.0, 0.86), radius=0.07, step=0.09, mat=M['black'], loc=(X1 + 0.0, s * 0.53, 2.12)))
        P.append(C.softbox('wg', (0.03, 0.92, 0.78), radius=0.05, step=0.1, mat=M['busglass'], loc=(X1 + 0.02, s * 0.53, 2.12)))
        P.append(pipe(M, 'black', [(X1 + 0.045, s * 0.2, 1.72), (X1 + 0.05, s * 0.55, 2.2)], 0.009))
    for k in range(2):
        x = X1 - 0.77 + k * 0.4
        P.append(C.softbox('df', (0.385, 0.05, 1.86), radius=0.03, step=0.1, mat=M['black'], loc=(x, -W - 0.004, 1.62)))
        for z, h in ((2.05, 0.82), (1.13, 0.72)):
            P.append(C.softbox('dg', (0.3, 0.03, h), radius=0.03, step=0.1, mat=M['busglass'], loc=(x, -W - 0.02, z)))
    P.append(box(M, 'rubber', (0.85, 0.3, 0.05), (X1 - 0.57, -W + 0.1, 0.6), 0.01))
    # the stop arm, on the driver's side
    o = [(0.24 * math.cos(math.radians(22.5 + 45 * k)), 0.24 * math.sin(math.radians(22.5 + 45 * k))) for k in range(8)]
    for r, m, y in ((1.0, 'white', 0.0), (0.92, 'red', 0.006)):
        P.append(C.loft('stop', [[(X1 - 1.2 + a * r, W + 0.05 - y, 1.45 + b * r) for a, b in o], [(X1 - 1.2 + a * r, W + 0.062 + y, 1.45 + b * r) for a, b in o]], M[m], closed=True, smooth=False, cap_start=True, cap_end=True))
    P.append(at(letters('STOP', 0.15, M['white'], (0, 0, 0), depth=0.003, bevel=0.0), (X1 - 1.2, W + 0.073, 1.45), RZ(180)))
    # nose: grille of bars, badge, bumpers; tail: emergency door, windows, bumper
    P.append(C.softbox('gr', (0.05, 0.78, 0.5), radius=0.05, step=0.08, mat=M['black'], loc=(X1 + 1.605, 0, 1.0)))
    for k in range(6):
        P.append(C.rbox('gb', (0.02, 0.7, 0.028), (X1 + 1.635, 0, 0.8 + k * 0.08), M['steel'], bev=0.008, segs=2))
    for x, w in ((X1 + 1.72, 1.1), (X0 - 0.08, 1.2)):
        P.append(C.softbox('bump', (0.16, 2 * w, 0.27), radius=0.05, step=0.1, mat=M['black'], loc=(x, 0, 0.62)))
    P.append(C.softbox('ed', (0.05, 0.92, 1.72), radius=0.05, step=0.1, mat=M['busy'], loc=(X0 - 0.012, 0, 1.62)))
    P.append(pipe(M, 'black', [(X0 - 0.045, 0.47, 0.76), (X0 - 0.045, 0.47, 2.48), (X0 - 0.045, -0.47, 2.48), (X0 - 0.045, -0.47, 0.76)], 0.008))
    for y, wd, z, h in ((0, 0.7, 2.1, 0.62), (0, 0.7, 1.18, 0.42), (-0.82, 0.42, 2.1, 0.6), (0.82, 0.42, 2.1, 0.6)):
        P.append(C.softbox('rw', (0.05, wd, h), radius=0.05, step=0.08, mat=M['black'], loc=(X0 - 0.02, y, z)))
        P.append(C.softbox('rg', (0.03, wd - 0.09, h - 0.09), radius=0.03, step=0.08, mat=M['busglass'], loc=(X0 - 0.04, y, z)))
    P.append(pipe(M, 'steel', [(X0 - 0.03, 0.34, 1.52), (X0 - 0.1, 0.32, 1.52), (X0 - 0.1, 0.1, 1.52), (X0 - 0.03, 0.08, 1.52)], 0.014))
    for x, d in ((X1 - 0.02, 90), (X0 + 0.01, -90)):
        P.append(C.softbox('hdr', (0.05, 1.12, 0.2), radius=0.04, step=0.08, mat=M['busy'], loc=(x, 0, 2.76)))
        P.append(at(letters('SCHOOL BUS', 0.17, M['black'], (0, 0, 0), depth=0.004, bevel=0.001, spacing=1.05), (x + (0.03 if d > 0 else -0.03), 0, 2.76), RZ(d)))
    for x in (-3.6, 0.6):                                    # roof hatches
        P.append(C.softbox('ht', (0.7, 0.7, 0.07), radius=0.03, step=0.08, mat=M['white'], loc=(x, 0, ZT + 0.0)))
    P.append(turned(M, 'white', [(0, 0), (0.09, 0), (0.09, 0.03), (0.06, 0.12), (0, 0.14)], (-4.8, 0, ZT - 0.02), segs=20))
    P.append(box(M, 'black', (8.4, 1.7, 0.2), (-0.7, 0, 0.55), 0.03))
    P = bake(P + ST.build(M))
    return P, 'yellow school bus', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.8, -1.0, 0.35), 'zoom': 1.0}


def playground():
    """22 x 15 m: a poured rubber ground in waves of three colours, a tower with a spiral and a wave slide, a net climber and monkey
    bars, four swings, a roundabout and two spring otters"""
    ST.by.clear()
    M, P = F.Lazy(), []
    blob = lambda rx, ry, z, k, cx=0, cy=0, ph=0.0: [(cx + rx * math.cos(a) * (1 + 0.05 * math.sin(k * a + ph)), cy + ry * math.sin(a) * (1 + 0.06 * math.cos((k - 1) * a + ph)), z) for a in [TAU * i / 96 for i in range(96)]]
    fl = lambda r, m, e=0.0: P.append(C.loft('gr', [[(x * 0 + sum(q[0] for q in r) / 96, sum(q[1] for q in r) / 96, r[0][2]) for x, y, z in r], r, [(x, y, z - 0.05 - e) for x, y, z in r]], M[m], closed=True, smooth=False, uv=2.2))
    fl(blob(11.2, 7.7, 0.05, 3), 'rub_t', 0.05)
    fl(blob(6.6, 5.2, 0.058, 4, -3.0, 0.6, 1.2), 'rub_b')
    fl(blob(3.6, 3.0, 0.064, 3, 6.6, -2.6, 0.4), 'rub_g')
    fl(blob(2.0, 1.6, 0.064, 3, -8.0, -4.2, 0.9), 'rub_g')
    P.append(C.tube('kerb', blob(11.3, 7.8, 0.05, 3), radius=0.09, mat=M['paving'], closed=True, res=1, bevel_res=2))
    # ---- the towers: posts, decks, balustrades, sail roofs
    D = 1.5
    def deck(cx, cy, h, col, roof=True, rails=()):
        for sx in (-1, 1):
            for sy in (-1, 1):
                P.append(turned(M, 'blue', [(0, 0), (0.09, 0), (0.09, 0.03), (0.062, 0.05), (0.062, h + 2.1), (0.05, h + 2.14), (0, h + 2.15)], (cx + sx * D / 2, cy + sy * D / 2, 0.05), segs=18))
        P.append(C.softbox('dk', (D + 0.04, D + 0.04, 0.09), radius=0.03, step=0.12, mat=M['dark'], loc=(cx, cy, h)))
        for k in range(8):                                   # perforated treads
            P.append(box(M, 'zinc', (D - 0.16, 0.13, 0.012), (cx, cy - D / 2 + 0.16 + k * 0.17, h + 0.05), 0.004))
        for rz in rails:
            Q = [C.tube('rl', [(-D / 2 + 0.06, -D / 2, z), (D / 2 - 0.06, -D / 2, z)], radius=0.022, mat=M[col], res=1, bevel_res=3, smooth_path=False) for z in (0.2, 0.95)]
            Q += [C.tube('rb', [(-D / 2 + 0.16 + k * 0.17, -D / 2, 0.2), (-D / 2 + 0.16 + k * 0.17, -D / 2, 0.95)], radius=0.012, mat=M[col], res=1, bevel_res=2, smooth_path=False) for k in range(8)]
            for o in Q:
                P.append(at(o, (cx, cy, h), RZ(rz)))
        if roof:
            z = h + 2.0
            for k in range(4):
                a = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
                (x0, y0), (x1, y1) = a[k], a[(k + 1) % 4]
                E = D / 2 + 0.28
                rg = []
                for t in [i / 6 for i in range(7)]:
                    s = (1 - t)
                    rg.append([(cx + E * s * (x0 + (x1 - x0) * u), cy + E * s * (y0 + (y1 - y0) * u), z + 1.05 * t ** 1.35 - 0.12 * math.sin(math.pi * u) * s) for u in [j / 8 for j in range(9)]])
                o = C.loft('sail', rg, M[('red', 'yellow')[k % 2]], closed=False)
                C.solidify(o, 0.03, 0)
                P.append(o)
            P.append(turned(M, 'yellow', [(0, 0), (0.06, 0.0), (0.09, 0.08), (0.06, 0.16), (0, 0.18)], (cx, cy, z + 1.0), segs=16))
    deck(-3.2, 0.6, 1.7, 'yellow', True, (90, 180))
    deck(-3.2 - D - 1.2, 0.6, 1.15, 'red', True, (0, 180))
    # the bridge between them: planks hanging from chains
    x0, x1 = -3.2 - D / 2 - 1.2, -3.2 - D / 2
    for k in range(7):
        t = (k + 0.5) / 7
        z = 1.2 + 0.55 * t - 0.16 * math.sin(math.pi * t)
        P.append(at(C.rbox('pl', (0.15, 1.2, 0.045), (0, 0, 0), M['cedar'], bev=0.012, segs=2), (x0 + (x1 - x0) * t, 0.6, z), RY(-20 + 0 * t)))
    for sy in (-1, 1):
        for dz, r in ((0.0, 0.014), (0.8, 0.022)):
            P.append(C.tube('ch', [(x0 + (x1 - x0) * t, 0.6 + sy * 0.62, 1.2 + dz + 0.55 * t - 0.16 * math.sin(math.pi * t)) for t in (0, 0.25, 0.5, 0.75, 1)], radius=r, mat=M['red' if dz else 'steel'], res=4, bevel_res=2))
        for t in (0.2, 0.4, 0.6, 0.8):
            z = 1.2 + 0.55 * t - 0.16 * math.sin(math.pi * t)
            P.append(pipe(M, 'steel', [(x0 + (x1 - x0) * t, 0.6 + sy * 0.62, z), (x0 + (x1 - x0) * t, 0.6 + sy * 0.62, z + 0.8)], 0.008))
    # the spiral slide off the east side of the tall deck: a trough with rolled lips
    def trough(pts, wd, m):
        sec = [(-0.5, 0.3), (-0.53, 0.33), (-0.56, 0.3), (-0.54, 0.06), (-0.4, -0.05), (0.4, -0.05), (0.54, 0.06), (0.56, 0.3), (0.53, 0.33), (0.5, 0.3), (0.47, 0.08), (0.34, 0.0), (0, -0.01), (-0.34, 0.0), (-0.47, 0.08)]
        rg = []
        for i, p in enumerate(pts):
            a, b = Vector(pts[max(0, i - 1)]), Vector(pts[min(len(pts) - 1, i + 1)])
            d = Vector((b.x - a.x, b.y - a.y, 0)).normalized()
            s = Vector((-d.y, d.x, 0))
            rg.append([tuple(Vector(p) + s * u * wd + Vector((0, 0, v))) for u, v in sec])
        P.append(C.loft('sl', rg, M[m], closed=True, cap_start=True, cap_end=True))
    ex = -3.2 + D / 2
    R_, cx, cy = 0.95, ex + 0.45, 0.6 - 0.95
    sp = [(ex - 0.05, 0.6, 1.75), (ex + 0.2, 0.6, 1.74)] + [(cx + R_ * math.sin(a), cy + R_ * math.cos(a), 1.72 - 1.42 * (a / (1.6 * math.pi)) ** 0.95) for a in [1.6 * math.pi * i / 34 for i in range(35)]]
    lx, ly, _ = sp[-1]
    dx, dy = sp[-1][0] - sp[-2][0], sp[-1][1] - sp[-2][1]
    n = math.hypot(dx, dy)
    sp += [(lx + dx / n * 0.35, ly + dy / n * 0.35, 0.24), (lx + dx / n * 0.7, ly + dy / n * 0.7, 0.23)]
    trough(sp, 0.72, 'orange')
    P.append(turned(M, 'blue', [(0, 0), (0.09, 0), (0.07, 0.05), (0.07, 2.5), (0, 2.55)], (cx, cy, 0.05), segs=18))
    for i in (8, 17, 26):
        P.append(pipe(M, 'blue', [(cx, cy, sp[i][2] - 0.08), (sp[i][0], sp[i][1], sp[i][2] - 0.06)], 0.025))
    # the wave slide off the low deck, to the front
    fx, fy = -3.2 - D - 1.2, 0.6 - D / 2
    trough([(fx, fy + 0.06 - 2.9 * t, 0.25 + 0.95 * (1 - t) ** 1.0 + 0.075 * math.sin(t * 12.0) * (1 - t)) for t in [i / 30 for i in range(31)]], 0.72, 'green')
    # the ladder at the back of the low deck, the net up to the tall one
    for s in (-0.3, 0.3):
        P.append(C.tube('ld', [(fx + s, 0.6 + D / 2 + 0.55, 0.05), (fx + s, 0.6 + D / 2 + 0.05, 1.2), (fx + s, 0.6 + D / 2 - 0.02, 2.0)], radius=0.022, mat=M['red'], res=4, bevel_res=3))
    for k in range(4):
        t = (k + 0.8) / 4.4
        P.append(pipe(M, 'steel', [(fx - 0.3, 0.6 + D / 2 + 0.55 - 0.5 * t, 0.05 + 1.15 * t), (fx + 0.3, 0.6 + D / 2 + 0.55 - 0.5 * t, 0.05 + 1.15 * t)], 0.018))
    G = lambda u, v: (-3.2 + (u - 0.5) * (1.4 + 0.9 * (1 - v)), 0.6 + D / 2 + 1.5 * (1 - v) + 0.12 * math.sin(math.pi * v), 0.07 + 1.6 * v)
    for i in range(8):
        P.append(C.tube('nt', [G(i / 7, t / 6) for t in range(7)], radius=0.013, mat=M['rope'], res=3, bevel_res=2))
    for j in range(1, 8):
        P.append(C.tube('nh', [G(t / 6, j / 8) for t in range(7)], radius=0.013, mat=M['rope'], res=3, bevel_res=2))
    # monkey bars out from the low deck, to the west
    mx0, mx1 = fx - D / 2, fx - D / 2 - 2.6
    for s in (-0.42, 0.42):
        P.append(C.tube('mb', [(mx0, 0.6 + s, 2.35), (mx1 + 0.35, 0.6 + s, 2.35), (mx1 + 0.05, 0.6 + s, 2.2), (mx1, 0.6 + s, 1.8), (mx1, 0.6 + s, 0.05)], radius=0.035, mat=M['yellow'], res=6, bevel_res=3))
    for k in range(7):
        P.append(pipe(M, 'yellow', [(mx0 - 0.25 - k * 0.32, 0.18, 2.35), (mx0 - 0.25 - k * 0.32, 1.02, 2.35)], 0.018))
    for k in range(3):
        P.append(pipe(M, 'yellow', [(mx1, 0.18, 0.4 + k * 0.42), (mx1, 1.02, 0.4 + k * 0.42)], 0.018))
    # ---- the swings: arched frames, chains of real links, belt seats, one hanging mid-swing
    sy, sx0, sx1 = 3.6, 1.6, 8.8
    for x in (sx0, (sx0 + sx1) / 2, sx1):
        P.append(C.tube('af', [(x, sy - 1.35, 0.05), (x, sy - 0.75, 1.6), (x, sy - 0.2, 2.5), (x, sy, 2.62), (x, sy + 0.2, 2.5), (x, sy + 0.75, 1.6), (x, sy + 1.35, 0.05)], radius=0.045, mat=M['green'], res=8, bevel_res=3))
    P.append(pipe(M, 'yellow', [(sx0 - 0.15, sy, 2.62), (sx1 + 0.15, sy, 2.62)], 0.05))
    links = {}
    def chain(a, b):
        a, b = Vector(a), Vector(b)
        L = (b - a).length
        n = round(L / 0.075)
        d = (b - a).normalized()
        q = Vector((0, 1, 0)).cross(d).normalized()
        w = d.cross(q)
        for k in range(n):
            c = a + d * (k + 0.5) * L / n
            u = q if k % 2 else w
            pts = [tuple(c + d * 0.044 * math.cos(t) + u * 0.017 * math.sin(t)) for t in [TAU * i / 8 for i in range(8)]]
            P.append(C.tube('lk', pts, radius=0.005, mat=M['steel'], closed=True, res=1, bevel_res=0, smooth_path=False))
    for i, (x, th) in enumerate(((2.6, 4), (4.1, -14), (6.3, 0), (7.8, 7))):
        t = math.radians(th)
        sw = lambda u, v, dz=0: (x + u, sy + 2.05 * math.sin(t) + v * math.cos(t), 2.57 - 2.05 * math.cos(t) + v * math.sin(t) + dz)
        for s in (-0.24, 0.24):
            chain((x + s, sy, 2.57), sw(s, 0))
            P.append(turned(M, 'steel', [(0, 0), (0.03, 0), (0.03, 0.06), (0, 0.07)], (x + s, sy, 2.56), segs=12))
        rg = [[sw(u, v, -0.1 * math.cos(u / 0.24 * math.pi / 2) + 0.0) for u in [-0.24 + 0.048 * j for j in range(11)]] for v in (-0.075, -0.03, 0.03, 0.075)]
        o = C.loft('seat', rg, M['black' if i != 2 else 'red'], closed=False)
        C.solidify(o, 0.016, 0)
        P.append(o)
    # ---- the roundabout
    rx, ry = 6.6, -2.6
    P.append(turned(M, 'red', [(0, 0.2), (1.15, 0.2), (1.2, 0.17), (1.2, 0.12), (1.12, 0.1), (0, 0.1)], (rx, ry, 0.05), segs=56))
    for k in range(6):
        P.append(C.loft('wd', [[(rx + r * math.cos(a), ry + r * math.sin(a), 0.255) for a in (TAU * (k + e) / 6 for e in (0.03, 0.27, 0.5, 0.73, 0.97))] for r in (0.25, 1.1)], M[('yellow', 'blue')[k % 2]], closed=False, smooth=False))
        a = TAU * k / 6
        P.append(C.tube('hp', [(rx + r * math.cos(a), ry + r * math.sin(a), z) for r, z in ((1.08, 0.24), (1.08, 0.8), (1.0, 0.95), (0.8, 1.0), (0.2, 1.0), (0.06, 1.0))], radius=0.02, mat=M['steel'], res=5, bevel_res=2))
    P.append(turned(M, 'yellow', [(0, 0.2), (0.12, 0.2), (0.08, 0.3), (0.07, 1.0), (0.1, 1.06), (0.08, 1.12), (0, 1.14)], (rx, ry, 0.05), segs=24))
    # ---- two otters on springs (the school's animal)
    for (ox, oy, rz, m) in ((-8.6, -4.4, 20, 'cedar'), (-7.3, -4.0, -30, 'teal')):
        Q = [C.tube('spr', [(0.085 * math.cos(TAU * k / 10), 0.085 * math.sin(TAU * k / 10), 0.02 + 0.36 * k / 50) for k in range(51)], radius=0.014, mat=M['dark'], res=2, bevel_res=2)]
        body = [(-0.62, 0.52, 0.02, 0.03), (-0.5, 0.5, 0.05, 0.05), (-0.34, 0.5, 0.1, 0.1), (-0.15, 0.53, 0.15, 0.15), (0.08, 0.56, 0.16, 0.17), (0.24, 0.66, 0.14, 0.16), (0.33, 0.82, 0.12, 0.13), (0.42, 0.92, 0.13, 0.13), (0.53, 0.92, 0.1, 0.1), (0.6, 0.9, 0.05, 0.05), (0.62, 0.9, 0.01, 0.01)]
        Q.append(C.loft('ot', [[(x, a * math.cos(TAU * i / 20), z + b * math.sin(TAU * i / 20)) for i in range(20)] for x, z, a, b in body], M[m], closed=True, cap_start=True, cap_end=True))
        Q.append(C.loft('mz', [[(x, a * math.cos(TAU * i / 16), 0.89 + b * math.sin(TAU * i / 16)) for i in range(16)] for x, a, b in ((0.5, 0.085, 0.06), (0.6, 0.07, 0.05), (0.65, 0.03, 0.025))], M['cream'], closed=True, cap_end=True))
        Q.append(C.softbox('no', (0.04, 0.05, 0.035), radius=0.015, step=0.012, mat=M['black'], loc=(0.655, 0, 0.92)))
        for s in (-1, 1):
            Q.append(at(C.lathe('ey', [(0, 0.012), (0.012, 0.009), (0.016, 0)], segs=12, mat=M['black']), (0.565, s * 0.075, 0.97), RY(60)))
            Q.append(at(C.lathe('er', [(0, 0.03), (0.028, 0.02), (0.035, 0)], segs=12, mat=M[m]), (0.42, s * 0.11, 1.01), RX(-60 * s)))
            Q.append(pipe(M, 'yellow', [(0.3, s * 0.1, 0.84), (0.27, s * 0.3, 0.87)], 0.018))
            Q.append(pipe(M, 'yellow', [(0.12, s * 0.1, 0.44), (0.12, s * 0.28, 0.42)], 0.018))
        Q.append(C.softbox('sd', (0.34, 0.26, 0.06), radius=0.025, step=0.05, mat=M['yellow'], loc=(-0.06, 0, 0.73)))
        for o in Q:
            P.append(at(o, (ox, oy, 0.06), RZ(rz)))
    for x, y, rz in ((0.8, -6.3, 180), (3.4, -6.5, 180), (-10.4, 2.2, 90)):
        bench(M, P, x, y, rz, 'teal')
    P = bake(P + ST.build(M))
    return P, 'school playground', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.4, -1.0, 0.5), 'zoom': 1.0}


def ballfield():
    """Empire High's field: a six-lane track round a marked football field, gooseneck goal posts, a home stand with a press box, a
    scoreboard and four floodlight masts. 100 x 44 m, long way along X."""
    ST.by.clear()
    M, P = F.Lazy(), []
    HX, RO, RI = 28.0, 21.6, 15.2                      # half the straight, outer and inner radius
    def oval(r, z, n=28):
        a = [(HX + r * math.cos(t), r * math.sin(t), z) for t in [-math.pi / 2 + math.pi * i / n for i in range(n + 1)]]
        return a + [(-x, -y, zz) for x, y, zz in a]
    P.append(C.loft('trk', [oval(RO + 0.2, -0.04), oval(RO + 0.2, 0.05), oval(RO, 0.06), oval(RI, 0.06), oval(RI, 0.0)], M['track'], closed=True, smooth=False, uv=3.0))
    for k in range(7):
        r = RI + 0.12 + k * (RO - RI - 0.24) / 6
        P.append(C.loft('ln', [oval(r + 0.035, 0.064), oval(r - 0.035, 0.064)], M['white'], closed=True, smooth=False))
    P.append(C.tube('kb', oval(RI, 0.07), radius=0.05, mat=M['alu'], closed=True, res=1, bevel_res=2, smooth_path=False))
    for k in range(6):                                    # lane numbers at the line
        P.append(at(letters(str(k + 1), 0.8, M['white'], (0, 0, 0), depth=0.001, bevel=0.0), (-17.2, -(RI + 0.65 + k * 1.03), 0.066), RZ(90) @ RX(-90)))
    for x, w in ((-18.2, 0.09), (22, 0.09)):
        P.append(box(M, 'white', (w, RO - RI, 0.004), (x, -(RO + RI) / 2, 0.066), 0.0))
    # the turf: mown stripes between the ends, plain in the D's
    FX, FY = 27.0, 12.6
    P.append(C.loft('inf', [oval(RI - 0.02, 0.03), [(x * 0.4, y * 0.01, 0.03) for x, y, z in oval(RI, 0)]], M['turf'], closed=True, smooth=False, uv=2.4))
    n = 20
    for k in range(n):
        P.append(box(M, 'turf_b' if k % 2 else 'turf', (2 * FX / n, 2 * FY + 1.0, 0.006), (-FX + (k + 0.5) * 2 * FX / n, 0, 0.036), 0.0, uv=2.4))
    L = lambda x, y, w, d, m='white': P.append(box(M, m, (w, d, 0.004), (x, y, 0.043), 0.0))
    for y in (-FY, FY):
        L(0, y, 2 * FX, 0.14)
    for k in range(n // 2 + 1 + 0):
        L(-FX + k * 2 * FX / 10, 0, 0.12, 2 * FY)
    for k in range(51):                                   # hash marks
        for y in (-FY + 0.4, -3.1, 3.1, FY - 0.4):
            if k % 5:
                L(-FX + k * 2 * FX / 50, y, 0.08, 0.55)
    for s in (-1, 1):                                     # end zones, the name in each
        P.append(box(M, 'royal', (2 * FX / 10 - 0.14, 2 * FY - 0.16, 0.005), (s * (FX - FX / 10), 0, 0.0405), 0.0))
        P.append(at(letters('EMPIRE' if s < 0 else 'LIONS', 3.7, M['white'], (0, 0, 0), depth=0.001, bevel=0.0, spacing=1.12), (s * (FX - FX / 10), 0, 0.047), RZ(90 * -s) @ RX(-90)))
    for k, t in enumerate(('10', '20', '30', '40', '30', '20', '10')):
        for s in (-1, 1):
            P.append(at(letters(t, 1.7, M['white'], (0, 0, 0), depth=0.001, bevel=0.0, spacing=1.15), (-FX + (k + 1.5) * 2 * FX / 10 + FX / 10, s * 8.6, 0.044), RZ(0 if s < 0 else 180) @ RX(-90)))
    P.append(at(letters('E', 5.4, M['royal'], (0, 0, 0), depth=0.001, bevel=0.0), (0, 0, 0.0455), RX(-90)))
    P.append(C.loft('cr', [[(3.7 * math.cos(TAU * i / 56), 3.7 * math.sin(TAU * i / 56), 0.044) for i in range(56)], [(3.5 * math.cos(TAU * i / 56), 3.5 * math.sin(TAU * i / 56), 0.044) for i in range(56)]], M['white'], closed=True, smooth=False))
    for s in (-1, 1):                                     # the posts
        x = s * (FX + 0.1)
        P.append(C.tube('gn', [(x + s * 1.9, 0, 0), (x + s * 1.9, 0, 2.1), (x + s * 1.7, 0, 2.8), (x + s * 0.9, 0, 3.05), (x, 0, 3.05)], radius=0.085, mat=M['yellow'], res=8, bevel_res=4))
        P.append(C.tube('cb', [(x, -2.82, 9.0), (x, -2.82, 3.12), (x, -2.75, 3.05), (x, 2.75, 3.05), (x, 2.82, 3.12), (x, 2.82, 9.0)], radius=0.055, mat=M['yellow'], res=3, bevel_res=3, smooth_path=False))
        P.append(C.softbox('pad', (0.5, 0.5, 1.8), radius=0.12, step=0.12, mat=M['royal'], loc=(x + s * 1.9, 0, 0.92)))
        for y in (-2.82, 2.82):
            P.append(C.loft('rb', [[(x + 0.02 * math.cos(q) + 0.3 * t * s, y + 0.05 * math.sin(q) + 0.05 * math.sin(t * 5), 9.0 - 0.25 * t) for q in (0, 1.57, 3.14, 4.71)] for t in (0, 0.3, 0.6, 1)], M['red'], closed=True))
    # ---- the home stand along the front straight: eight rows of planks on a braced frame, aisles, guard rails, press box
    sx, sy, rows, run, rise = 26.0, RO + 1.4, 8, 0.72, 0.36
    for k in range(rows):
        y, z = sy + k * run, 0.55 + k * rise
        for x0, x1 in ((-sx / 2, -4.9), (-3.7, 3.7), (4.9, sx / 2)):
            P.append(C.rbox('st', (x1 - x0, 0.26, 0.045), ((x0 + x1) / 2, -(y + 0.42), z + 0.42), M['alu'], bev=0.014, segs=2))
            for d in (0, 0.27):
                P.append(C.rbox('ft', (x1 - x0, 0.25, 0.04), ((x0 + x1) / 2, -(y + d - 0.06), z), M['alu'], bev=0.012, segs=2))
            P.append(C.rbox('rs', (x1 - x0, 0.015, rise - 0.05), ((x0 + x1) / 2, -(y + 0.36), z + 0.19), M['royal' if k % 2 == 0 else 'alu'], bev=0.003, segs=1))
        for x in (-4.3, 4.3):
            P.append(C.rbox('ai', (1.18, 0.7, 0.04), (x, -(y + 0.2), z), M['zinc'], bev=0.01, segs=1))
            P.append(C.rbox('nz', (1.18, 0.05, 0.05), (x, -(y - 0.13), z + 0.005), M['yellow'], bev=0.01, segs=1))
    depth, top = rows * run, 0.55 + (rows - 1) * rise
    for i in range(10):
        x = -sx / 2 + 0.3 + i * (sx - 0.6) / 9
        P.append(pipe(M, 'zinc', [(x, -(sy - 0.1), 0.42), (x, -(sy + depth - 0.3), top - 0.08)], 0.045))
        for k in (0, 3, 5, 7):
            P.append(pipe(M, 'zinc', [(x, -(sy + k * run + 0.2), 0), (x, -(sy + k * run + 0.2), 0.45 + k * rise)], 0.04))
            P.append(turned(M, 'paving', [(0, 0), (0.2, 0), (0.18, 0.06), (0, 0.07)], (x, -(sy + k * run + 0.2), 0), segs=16))
        if i < 9:
            x2 = x + (sx - 0.6) / 9
            for k in (3, 7):
                P.append(pipe(M, 'zinc', [(x, -(sy + k * run + 0.2), 0.12), (x2, -(sy + k * run + 0.2), 0.35 + k * rise)], 0.018))
                P.append(pipe(M, 'zinc', [(x2, -(sy + k * run + 0.2), 0.12), (x, -(sy + k * run + 0.2), 0.35 + k * rise)], 0.018))
    back = -(sy + depth - 0.02)
    for z in (0.5, 1.0):                                  # guard rails, sides and back, with a mesh of thin uprights
        P.append(pipe(M, 'zinc', [(-sx / 2, back, top + z), (sx / 2, back, top + z)], 0.024))
        for s in (-1, 1):
            P.append(pipe(M, 'zinc', [(s * sx / 2, -(sy - 0.1), 0.55 + z), (s * sx / 2, back, top + z + 0.1)], 0.024))
    for i in range(105):
        x = -sx / 2 + i * sx / 104
        P.append(pipe(M, 'zinc', [(x, back, top - 0.1), (x, back, top + 1.0)], 0.007 if i % 8 else 0.022))
    for s in (-1, 1):
        for i in range(24):
            t = i / 23
            y, z = -(sy - 0.1 + t * (depth + 0.08)), 0.5 + t * (top - 0.45)
            P.append(pipe(M, 'zinc', [(s * sx / 2, y, z - 0.05), (s * sx / 2, y, z + 1.05)], 0.007 if i % 6 else 0.022))
    py = back - 1.35                                       # press box
    P.append(C.softbox('pb', (7.4, 2.4, 2.3), radius=0.07, step=0.3, mat=M['royal'], loc=(0, py, top + 1.35)))
    P.append(C.softbox('pr', (7.9, 3.1, 0.16), radius=0.06, step=0.3, mat=M['alu'], loc=(0, py + 0.15, top + 2.58)))
    for k in range(6):
        P.append(C.softbox('pw', (1.05, 0.06, 1.05), radius=0.04, step=0.6, k=2, mat=M['alu'], loc=(-2.9 + k * 1.16, py + 1.2, top + 1.6)))
        P.append(C.softbox('pg', (0.93, 0.04, 0.93), radius=0.02, step=0.6, k=2, mat=M['winglow'], loc=(-2.9 + k * 1.16, py + 1.22, top + 1.6)))
    P.append(at(letters('HOME OF THE LIONS', 0.38, M['yellow'], (0, 0, 0), depth=0.015, bevel=0.004, spacing=1.12), (0, py + 1.21, top + 0.68), RZ(180)))
    for x in (-3.4, 0, 3.4):
        for y in (py - 0.95, py + 0.95):
            P.append(pipe(M, 'zinc', [(x, y, 0), (x, y, top + 0.3)], 0.07))
    # ---- scoreboard at the east end
    bx = HX + RO + 0.6
    Q = [C.softbox('sb', (7.6, 0.4, 3.2), radius=0.06, step=0.3, mat=M['royal'], loc=(0, 0, 5.0))]
    for x in (-2.6, 2.6):
        Q.append(pipe(M, 'zinc', [(x, 0.1, 0), (x, 0.1, 3.5)], 0.13))
    Q.append(letters('EMPIRE LIONS', 0.6, M['white'], (0, -0.22, 6.15), depth=0.02, bevel=0.004, spacing=1.1))
    for x, t, s_ in ((-2.5, 'HOME', '28'), (2.5, 'GUEST', '14'), (0, 'QTR', '4')):
        Q.append(letters(t, 0.34, M['white'], (x, -0.21, 5.45), depth=0.01, bevel=0.002))
        Q.append(C.softbox('dg', (1.7 if t != 'QTR' else 1.0, 0.05, 1.1), radius=0.02, step=0.3, mat=M['black'], loc=(x, -0.2, 4.6)))
        Q.append(letters(s_, 0.95, M['amber'], (x, -0.235, 4.6), depth=0.006, bevel=0.0, spacing=1.15))
    for o in Q:
        P.append(at(o, (bx, 0, 0), RZ(-90)))
    # ---- floodlights
    for sx_ in (-1, 1):
        for s in (-1, 1):
            x, y = sx_ * 22, s * (RO + (1.0 if s > 0 else 8.8))
            P.append(turned(M, 'zinc', [(0, 0), (0.34, 0), (0.34, 0.05), (0.21, 0.1), (0.19, 0.6), (0.09, 13.5), (0, 13.55)], (x, y, 0), segs=20))
            Q = []
            for z in (12.4, 13.3):
                Q.append(pipe(M, 'zinc', [(-1.6, 0, z), (1.6, 0, z)], 0.045))
                for k in range(5):
                    lx = -1.4 + k * 0.7
                    Q.append(at(C.lathe('fl', [(0, -0.16), (0.09, -0.15), (0.2, -0.02), (0.25, 0.08), (0.24, 0.09), (0.2, 0.02)], segs=22, mat=M['dark']), (lx, -0.2, z - 0.05), RX(62)))
                    Q.append(at(C.lathe('fg', [(0, 0.05), (0.22, 0.06)], segs=20, mat=M['lightbox']), (lx, -0.2, z - 0.05), RX(62)))
            for o in Q:
                P.append(at(o, (x, y, 0), RZ(0 if s > 0 else 180)))
    P = bake(P + ST.build(M))
    return P, 'football field and running track', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.35, 1.0, 0.55), 'zoom': 1.0}


if __name__ == '__main__':
    C.run({'elementary': elementary, 'highschool': highschool, 'schoolbus': schoolbus, 'playground': playground, 'ballfield': ballfield})
