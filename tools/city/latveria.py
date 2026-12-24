"""Latveria's old town, modelled in Blender (headless): what a small Central European mountain town square is made of (the houses are
after Sighisoara, Rothenburg and Cesky Krumlov; NEIGHBORHOODS.md no. 10). Replaces the plain boxes of 2026-12-12.

    .tools/blender.sh -b -t 2 --python tools/city/latveria.py -- [all | lat_timber lat_baroque lat_arcade lat_tavern lat_oriel
        lat_cathedral lat_fountain lat_statue lat_lamp lat_stall lat_stall_b lat_well lat_cart lat_barrels]

Fronts face -Y (the game's +Z). Origin: the middle of the front wall at ground level for the houses and the cathedral, the middle of
the footprint for the rest. Output like fronts.py: assets/models/fronts/<id>.glb + _lod.glb + catalog.json; previews out/fronts/.
Window openings are real holes with reveals, arches are real arches, tiles are laid in courses that step.
"""
import os
import sys
import math
import random

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import fronts as F
from fronts import C, at, box, turned, pipe, letters, RX, RY, RZ, flat, glow, TAU
from mathutils import Vector, Matrix

SURF = os.path.join(F.ROOT, 'scratch', 'office-look3', 'assets', 'city', 'surf')
if not os.path.isdir(SURF):
    SURF = '/home/runner/workspace/scratch/office-look3/assets/city/surf'
SERIF = '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'

# a window box keeps its bloom on the plain copy too
C.SPECKS.update({'lat_geranium': (9, 3.0), 'lat_geranium_pink': (9, 3.0), 'planter_leaf': (7, 2.5), 'shrub_leaf_lite': (7, 2.5)})


def surf(name, d, **k):
    p = os.path.join(SURF, d)
    return C.pbr(name, maps={'Color': p + '/color.jpg', 'Roughness': p + '/rough.jpg', 'NormalGL': p + '/normal.jpg'}, **k)


def plaster(name, tint):
    return lambda: C.pbr(name, asset='Plaster001', tint=tint, mix=0.9, rough=0.9, normal=1.0)


F.Lazy.MAKE.update({
    'lime': plaster('lat_lime', (0.86, 0.80, 0.68)),
    'ochre': plaster('lat_ochre', (0.74, 0.57, 0.33)),
    'rose': plaster('lat_rose', (0.66, 0.45, 0.37)),
    'sage': plaster('lat_sage', (0.49, 0.55, 0.44)),
    'oak': lambda: C.pbr('lat_oak', asset='Wood051', tint=(0.12, 0.07, 0.042), mix=0.9, rough=0.75, normal=1.2),
    'plank': lambda: C.pbr('lat_plank', asset='Wood049', tint=(0.30, 0.17, 0.09), mix=0.75, rough=0.75, normal=1.0),
    'tile': lambda: C.pbr('lat_tile', asset='RoofingTiles006', tint=(0.52, 0.17, 0.09), mix=0.75, rough=0.85, normal=1.2),
    'slate': lambda: C.pbr('lat_slate', asset='RoofingTiles003', tint=(0.17, 0.19, 0.21), mix=0.85, rough=0.6, normal=1.0),
    'rubble': lambda: surf('lat_rubble', 'castle', rough=0.9),
    'dressed': lambda: C.pbr('lat_dressed', asset='Travertine009', tint=(0.62, 0.58, 0.50), mix=0.7, rough=0.85, normal=0.8),
    'iron': lambda: flat('lat_iron', (0.025, 0.025, 0.028), 0.55, metal=0.6),
    'pane': lambda: glow('lat_window', (0.10, 0.09, 0.07), (1.0, 0.66, 0.30), 0.35),
    'stained': lambda: glow('lat_stained', (0.10, 0.20, 0.16), (0.25, 0.85, 0.50), 0.35),
    'stained_r': lambda: glow('lat_stained_gold', (0.35, 0.16, 0.05), (1.0, 0.52, 0.14), 0.45),
    'flame': lambda: glow('lat_flame', (1.0, 0.8, 0.5), (1.0, 0.62, 0.22), 3.0),
    'green': lambda: C.pbr('lat_shutter', asset='Wood051', tint=(0.05, 0.20, 0.11), mix=0.9, rough=0.6, normal=0.8),
    'petal': lambda: flat('lat_geranium', (0.70, 0.03, 0.04), 0.6),
    'petal_d': lambda: flat('lat_geranium_pink', (0.78, 0.13, 0.20), 0.6),
    'verdigris': lambda: C.pbr('lat_verdigris', asset='Metal032', tint=(0.115, 0.165, 0.13), mix=0.88, rough=0.55, metal=0.6, normal=0.8),
    'copper': lambda: C.pbr('lat_copper_roof', asset='Metal032', tint=(0.20, 0.33, 0.27), mix=0.9, rough=0.6, metal=0.3, normal=0.6),
    'rock': lambda: C.pbr('lat_rock', asset='Rock030', tint=(0.36, 0.36, 0.34), mix=0.55, rough=0.92, normal=1.4),
    'moss': lambda: flat('lat_moss', (0.13, 0.17, 0.06), 0.95),
    'mask': lambda: flat('lat_mask', (0.34, 0.35, 0.35), 0.38, metal=0.85),
    'water': lambda: flat('lat_water', (0.035, 0.06, 0.058), 0.04, metal=0.2),
    'sack': lambda: C.pbr('lat_sack', asset='Fabric048', tint=(0.50, 0.38, 0.22), mix=0.9, rough=0.95, normal=1.0),
    'canvas_g': lambda: C.pbr('canvas_lat_green', asset='Fabric026', tint=(0.05, 0.24, 0.12), mix=0.95, rough=0.85, normal=0.7),
    'apple': lambda: flat('lat_apple', (0.62, 0.05, 0.03), 0.35),
    'cabbage': lambda: flat('lat_cabbage', (0.28, 0.45, 0.14), 0.6),
    'hay': lambda: flat('lat_hay', (0.62, 0.46, 0.18), 0.9),
    'hay_d': lambda: flat('lat_hay_dark', (0.40, 0.28, 0.10), 0.95),
    'loaf': lambda: flat('lat_loaf', (0.62, 0.34, 0.12), 0.7),
    'cheese': lambda: flat('lat_cheese', (0.88, 0.64, 0.20), 0.5),
})


# ------------------------------------------------------------------------------------------------ building blocks
def mesh(M, m, quads, uv=1.0, name='q'):
    v, f = [], []
    for q in quads:
        b = len(v)
        v += q
        f.append(tuple(range(b, b + len(q))))
    o = C.mesh_obj(name, v, f, M[m])
    C.uv_box(o, uv)
    return o


def arch_h(s, w, kind):
    """Height of an arch over its springing at s in -1..1 across the opening."""
    if kind == 'gothic':
        return math.sqrt(max(0, w * w - (w / 2 * (1 + abs(s))) ** 2))
    if kind == 'flat':
        return 0.22 * w * (1 - s * s)
    return w / 2 * math.sqrt(max(0, 1 - s * s))


def rise(w, kind):
    return arch_h(0, w, kind)


def wall(M, m, x0, x1, z0, z1, ops=(), y=0.0, t=0.3, uv=1.6, trim=None):
    """A wall facing -Y with real openings. ops: (x0, x1, sill, top) or (x0, x1, sill, springing, kind) for an arch."""
    ops = [tuple(o) for o in ops]
    box_ = [(o[0], o[1], o[2], o[3] + (rise(o[1] - o[0], o[4]) if len(o) > 4 else 0)) for o in ops]
    xs = sorted({x0, x1, *[b[0] for b in box_], *[b[1] for b in box_]})
    zs = sorted({z0, z1, *[b[2] for b in box_], *[b[3] for b in box_]})
    Q = []
    for a, b in zip(xs, xs[1:]):
        for c, d in zip(zs, zs[1:]):
            mx, mz = (a + b) / 2, (c + d) / 2
            if any(o[0] < mx < o[1] and o[2] < mz < o[3] for o in box_):
                continue
            Q.append([(a, y, c), (b, y, c), (b, y, d), (a, y, d)])
    for o, b in zip(ops, box_):
        a0, a1, s, top = b
        spr = o[3]
        Q.append([(a0, y, s), (a0, y + t, s), (a0, y + t, spr), (a0, y, spr)])
        Q.append([(a1, y, s), (a1, y, spr), (a1, y + t, spr), (a1, y + t, s)])
        if s > z0 + 1e-3:
            Q.append([(a0, y, s), (a1, y, s), (a1, y + t, s), (a0, y + t, s)])
        if len(o) == 4:
            Q.append([(a0, y, top), (a0, y + t, top), (a1, y + t, top), (a1, y, top)])
        else:
            n, w, c = 14, a1 - a0, (a0 + a1) / 2
            for k in range(n):
                s0, s1 = -1 + 2 * k / n, -1 + 2 * (k + 1) / n
                p, q = (c + s0 * w / 2, spr + arch_h(s0, w, o[4])), (c + s1 * w / 2, spr + arch_h(s1, w, o[4]))
                Q.append([(p[0], y, p[1]), (q[0], y, q[1]), (q[0], y, top), (p[0], y, top)])
                Q.append([(p[0], y, p[1]), (p[0], y + t, p[1]), (q[0], y + t, q[1]), (q[0], y, q[1])])
    return mesh(M, m, Q, uv, 'wall')


def archivolt(M, m, c, w, spr, kind, y, th=0.18, d=0.12, n=16, jamb=None):
    """A moulded stone band round an arch (and down its jambs to `jamb`)."""
    inn, out = [], []
    k2 = (w / 2 + th) / (w / 2)
    if jamb is not None:
        inn.append((c - w / 2, jamb))
        out.append((c - w / 2 - th, jamb))
    for k in range(n + 1):
        s = -1 + 2 * k / n
        x, z = c + s * w / 2, spr + arch_h(s, w, kind)
        inn.append((x, z))
        out.append((c + s * w / 2 * k2, spr + arch_h(s, w, kind) * k2 + (0.02 if kind == 'flat' else 0)))
    if jamb is not None:
        inn.append((c + w / 2, jamb))
        out.append((c + w / 2 + th, jamb))
    Q = []
    for a, b, p, q in zip(inn, inn[1:], out, out[1:]):
        Q.append([(a[0], y - d, a[1]), (b[0], y - d, b[1]), (q[0], y - d, q[1]), (p[0], y - d, p[1])][::1])
        Q.append([(p[0], y - d, p[1]), (q[0], y - d, q[1]), (q[0], y, q[1]), (p[0], y, p[1])])
        Q.append([(a[0], y - d, a[1]), (a[0], y + 0.05, a[1]), (b[0], y + 0.05, b[1]), (b[0], y - d, b[1])])
    return mesh(M, m, Q, 0.9, 'archivolt')


def beam(M, a, b, w=0.2, d=0.09, m='oak', y=0.0, R=random):
    """A squared timber lying on a wall face (y), from a=(x, z) to b=(x, z), standing d proud of it, edges worn."""
    L = math.hypot(b[0] - a[0], b[1] - a[1])
    o = C.rbox('beam', (L, d + 0.05, w * R.uniform(0.92, 1.08)), (0, 0, 0), M[m], bev=0.014, segs=1, uv=0.9)
    return at(o, ((a[0] + b[0]) / 2, y - d / 2 + 0.025, (a[1] + b[1]) / 2), RY(-math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))))


def geraniums(M, x0, x1, y, z, R):
    """A window box in bloom: round scalloped leaves on short stalks, trailing over the front, and ball-shaped heads of five-petalled florets."""
    lv, fl, st = {'leaf': [], 'leaf_lite': []}, {'petal': [], 'petal_d': []}, []
    w = x1 - x0

    def leaf(p, r, yaw, tip):
        rot = RZ(yaw) @ RX(tip)
        n, pts = 9, []
        for k in range(n):
            a = TAU * k / n
            rr = r * (1.0 if k % 2 else 0.86) * (0.62 if k == 0 else 1)
            pts.append(Vector(p) + rot @ Vector((rr * math.sin(a), -rr * math.cos(a) * 0.95, 0.24 * rr)))
        c = Vector(p)
        for k in range(n):
            q = [tuple(c), tuple(pts[k]), tuple(pts[(k + 1) % n])]
            lv['leaf' if R.random() < 0.65 else 'leaf_lite'].append(q)

    for k in range(int(w * 24)):
        front = k % 3 == 0
        leaf((x0 + R.random() * w, y - (0.135 if front else R.uniform(-0.09, 0.10)), z + (R.uniform(-0.12, 0.03) if front else R.uniform(0.02, 0.12))),
             R.uniform(0.038, 0.062), R.uniform(-1.1, 1.1), math.radians(R.uniform(48, 88) if front else R.uniform(5, 45)))
    heads = max(3, int(w * 7))
    for k in range(heads):
        front = k % 4 == 1
        c = Vector((x0 + w * (k + 0.2 + 0.6 * R.random()) / heads, y - (0.15 if front else R.uniform(-0.05, 0.10)), z + (R.uniform(-0.06, 0.04) if front else R.uniform(0.13, 0.24))))
        root = Vector((c.x + R.uniform(-0.03, 0.03), y, z))
        for q in range(3):
            a, b = TAU * q / 3, TAU * (q + 1) / 3
            st.append([tuple(root + Vector((0.004 * math.cos(a), 0.004 * math.sin(a), 0))), tuple(root + Vector((0.004 * math.cos(b), 0.004 * math.sin(b), 0))),
                       tuple(c + Vector((0.004 * math.cos(b), 0.004 * math.sin(b), 0))), tuple(c + Vector((0.004 * math.cos(a), 0.004 * math.sin(a), 0)))])
        r, m = R.uniform(0.034, 0.05), 'petal' if R.random() < 0.6 else 'petal_d'
        for i in range(13):   # florets spread evenly over the ball, none on its underside
            zz = 1 - 1.45 * (i + 0.5) / 13
            a = i * 2.39996 + k
            n = Vector((math.sqrt(1 - zz * zz) * math.cos(a), math.sqrt(1 - zz * zz) * math.sin(a), zz))
            if n.y > 0.75:
                continue
            u = n.cross(Vector((0.3, 0.2, 1))).normalized()
            v = n.cross(u)
            o, rr, sp = c + n * r, r * 0.62, R.random() * TAU
            for p5 in range(5):
                t = sp + TAU * p5 / 5
                d, e = u * math.cos(t) + v * math.sin(t), u * -math.sin(t) + v * math.cos(t)
                fl[m].append([tuple(o), tuple(o + d * rr * 0.75 - e * rr * 0.36 + n * rr * 0.18), tuple(o + d * rr + n * rr * 0.10), tuple(o + d * rr * 0.75 + e * rr * 0.36 + n * rr * 0.18)])
    P = [mesh(M, m, q + [x[::-1] for x in q], 1.0, 'leaves') for m, q in lv.items() if q]
    return P + [mesh(M, m, q, 1.0, 'bloom') for m, q in fl.items() if q] + [mesh(M, 'leaf', st, 1.0, 'stalks')]


def window(M, x0, x1, z0, z1, y=0.0, t=0.2, bars=(1, 2), glass='pane', frame='oak', shutters=None, flowers=False, sill='dressed', surround=None, R=random):
    """A casement set back in its opening: frame, glazing bars, glass; a stone sill; optional shutters, surround and geraniums."""
    w, h, cx, cz, yf = x1 - x0, z1 - z0, (x0 + x1) / 2, (z0 + z1) / 2, y + t - 0.07
    P = [mesh(M, glass, [[(x0, yf + 0.03, z0), (x1, yf + 0.03, z0), (x1, yf + 0.03, z1), (x0, yf + 0.03, z1)]], 1.0, 'glass')]
    for sx in (-1, 1):
        P.append(box(M, frame, (0.07, 0.07, h), (cx + sx * (w / 2 - 0.035), yf, cz), 0.008, 1))
    for sz in (-1, 1):
        P.append(box(M, frame, (w, 0.07, 0.07), (cx, yf, cz + sz * (h / 2 - 0.035)), 0.008, 1))
    for k in range(bars[0]):
        P.append(box(M, frame, (0.05, 0.05, h), (x0 + w * (k + 1) / (bars[0] + 1), yf, cz), 0.006, 1))
    for k in range(bars[1]):
        P.append(box(M, frame, (w, 0.035, 0.03), (cx, yf, z0 + h * (k + 1) / (bars[1] + 1)), 0.004, 1))
    if sill:
        P.append(box(M, sill, (w + 0.26, 0.26, 0.09), (cx, y - 0.04, z0 - 0.045), 0.018, 1))
    if surround:
        for sx in (-1, 1):
            P.append(box(M, surround, (0.15, 0.09, h + 0.1), (cx + sx * (w / 2 + 0.075), y - 0.03, cz), 0.012, 1))
        P.append(box(M, surround, (w + 0.42, 0.15, 0.17), (cx, y - 0.05, z1 + 0.09), 0.02, 1))
    if shutters:
        sw = w / 2
        for sx in (-1, 1):
            c = cx + sx * (w / 2 + (0.15 if surround else 0.0) + sw / 2 + 0.03)
            P.append(box(M, shutters, (sw, 0.045, h), (c, y - 0.045, cz), 0.008, 1))
            for zz in (-0.33, 0.33):
                P.append(box(M, shutters, (sw - 0.05, 0.03, 0.09), (c, y - 0.08, cz + zz * h), 0.006, 1))
            P.append(box(M, 'iron', (sw * 0.6, 0.012, 0.03), (c - sx * sw * 0.18, y - 0.1, cz + 0.33 * h), 0.003, 1))
    if flowers:
        P.append(box(M, 'plank', (w + 0.1, 0.24, 0.2), (cx, y - 0.21, z0 - 0.02), 0.012, 1))
        P += geraniums(M, x0, x1, y - 0.21, z0 + 0.07, R)
    return P


def door(M, c, w, h, y=0.0, t=0.3, kind='round', steps=1, m='plank'):
    """A plank door with iron straps under its arch."""
    yb = y + t - 0.1
    P = []
    n = max(4, int(w / 0.2))
    top = h - (rise(w, kind) if kind else 0)
    for k in range(n):
        s = -1 + (2 * k + 1) / n
        z1 = top + (arch_h(s, w, kind) if kind else 0)
        P.append(box(M, m, (w / n - 0.012, 0.07, z1), (c + s * w / 2, yb, z1 / 2), 0.01, 1))
    for z in (0.35, top - 0.1):
        P.append(box(M, 'iron', (w * 0.92, 0.02, 0.07), (c, yb - 0.045, z), 0.006, 1))
        for k in range(5):
            P.append(turned(M, 'iron', [(0.026, 0), (0.018, 0.018), (0, 0.024)], (c - w * 0.4 + w * 0.2 * k, yb - 0.055, z), RX(90), 8))
    P.append(at(C.lathe('ring', [(0.07, -0.012), (0.085, 0), (0.07, 0.012), (0.055, 0), (0.07, -0.012)], segs=16, mat=M['iron'], cap=False), (c + w * 0.33, yb - 0.075, 1.05), RX(90)))
    for k in range(steps):
        P.append(box(M, 'dressed', (w + 0.7 + 0.3 * (steps - 1 - k), 0.34 * (steps - k) + 0.1, 0.15), (c, y - 0.17 * (steps - k) + 0.02, 0.075 + 0.15 * k), 0.025, 2))
    return P


def roof_side(M, m, A, B, C2, D, step=0.3, thick=0.045, tooth=0.0):
    """One pitch laid in courses: A-B the eave, D-C2 the ridge (A below D). Each course laps the one below it and steps proud."""
    A, B, C2, D = map(Vector, (A, B, C2, D))
    nrm = (B - A).cross(D - A).normalized()
    L = ((D - A).length + (C2 - B).length) / 2
    n = max(2, round(L / step))
    V, Fc, UV = [], [], []
    ax = (B - A).normalized()

    def q(ps):
        b = len(V)
        V.extend(ps)
        Fc.append(tuple(range(b, b + 4)))
        for p in ps:
            d = Vector(p) - A
            u = d.dot(ax)
            UV.append((u / 2.4, (d - ax * u).length / 2.4))
    for i in range(n):
        t0, t1 = i / n, min(1, (i + 1.12) / n)
        a, b = A.lerp(D, t0) + nrm * thick, B.lerp(C2, t0) + nrm * thick
        c, d = B.lerp(C2, t1) + nrm * 0.006, A.lerp(D, t1) + nrm * 0.009
        a0, b0 = A.lerp(D, t0), B.lerp(C2, t0)
        if tooth:
            k = max(1, int((b - a).length / 0.19))
            down = (A - D).normalized() * tooth
            for j in range(k):   # beaver-tail tiles: each ends in a rounded tongue
                p0, p1 = a.lerp(b, (j + 0.03) / k), a.lerp(b, (j + 0.97) / k)
                mid = p0.lerp(p1, 0.5) + down
                e0, e1 = p0.lerp(p1, 0.2) + down * 0.72, p0.lerp(p1, 0.8) + down * 0.72
                q([e0, mid, mid, e1])
                q([p0, e0, e1, p1])
        q([a, b, c, d])
        q([a0, b0, b, a])
    o = C.mesh_obj('roof', V, Fc, M[m])
    uvl = o.data.uv_layers.new(name='UVMap').data
    # from_pydata keeps the loop order of the faces that validate() left in
    li = 0
    for p in o.data.polygons:
        for l in p.loop_indices:
            uvl[l].uv = UV[o.data.loops[l].vertex_index]
    return o


def ridge(M, m, a, b, r=0.13, step=0.38):
    """Half-round ridge tiles, lapped."""
    a, b = Vector(a), Vector(b)
    n = max(1, int((b - a).length / step))
    P = []
    for k in range(n):
        p, q = a.lerp(b, k / n), a.lerp(b, (k + 1.15) / n)
        P.append(C.tube('ridge', [tuple(p), tuple(q)], radius=r, mat=M[m], res=1, bevel_res=1, smooth_path=False, taper=[1.0, 0.86]))
    return P


def gable_roof(M, m, x0, x1, y0, y1, ze, pitch=52, over=0.45, tooth=0.05, barge=True):
    """Ridge along Y (gable to the street)."""
    w = (x1 - x0) / 2
    k = math.tan(math.radians(pitch))
    zr, zl, c = ze + w * k, ze - over * k, (x0 + x1) / 2
    ya, yb = y0 - over, y1 + over * 0.5
    P = [roof_side(M, m, (x0 - over, yb, zl), (x0 - over, ya, zl), (c, ya, zr), (c, yb, zr), tooth=tooth),
         roof_side(M, m, (x1 + over, ya, zl), (x1 + over, yb, zl), (c, yb, zr), (c, ya, zr), tooth=tooth)]
    P += ridge(M, m, (c, ya, zr + 0.03), (c, yb, zr + 0.03))
    if barge:
        for sx in (-1, 1):
            P.append(beam(M, (c, zr - 0.10), (c + sx * (w + over), zl - 0.10), 0.24, 0.07, y=ya + 0.02))
            for k2 in range(5):   # rafter feet under the eaves
                y = y0 + 0.5 + k2 * (y1 - y0 - 1) / 4
                P.append(box(M, 'oak', (over + 0.1, 0.13, 0.15), (c + sx * (w + over / 2 - 0.05), y, zl + 0.02), 0.012, 1))
    # the soffit, so the roof isn't see-through from the street
    P.append(mesh(M, 'oak', [[(x0 - over, ya, zl - 0.01), (x0 - over, yb, zl - 0.01), (c, yb, zr - 0.01), (c, ya, zr - 0.01)][::-1], [(x1 + over, yb, zl - 0.01), (x1 + over, ya, zl - 0.01), (c, ya, zr - 0.01), (c, yb, zr - 0.01)][::-1]], 1.2, 'soffit'))
    return P, zr


def gable_wall(M, m, x0, x1, ze, zr, y, back=False, uv=1.6):
    q = [(x0, y, ze), (x1, y, ze), ((x0 + x1) / 2, y, zr)]
    return mesh(M, m, [q[::-1] if back else q], uv, 'gable')


def shell(M, m, x0, x1, y0, y1, z0, z1, uv=1.6):
    """The two side walls and the back."""
    return mesh(M, m, [[(x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1)], [(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)],
                       [(x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1)]], uv, 'shell')


def chimney(M, x, y, z0, z1, m='rubble'):
    P = [box(M, m, (0.75, 0.6, z1 - z0), (x, y, (z0 + z1) / 2), 0.02, 1, uv=1.2), box(M, 'dressed', (0.92, 0.77, 0.12), (x, y, z1), 0.02, 1)]
    for s in (-1, 1):
        P.append(turned(M, 'tile', [(0.13, 0), (0.15, 0.06), (0.11, 0.4), (0.13, 0.46), (0.09, 0.46), (0.08, 0.1)], (x + s * 0.19, y, z1 + 0.05), segs=12))
    return P


def bracket_lantern(M, x, y, z, reach=0.65):
    """A wrought iron arm with a scroll and a glazed lantern."""
    P = [pipe(M, 'iron', [(x, y, z), (x, y - reach, z + 0.05)], 0.018), box(M, 'iron', (0.07, 0.03, 0.5), (x, y - 0.01, z - 0.12), 0.006, 1),
         pipe(M, 'iron', [(x, y - 0.02, z - 0.34), (x, y - reach * 0.45, z - 0.24), (x, y - reach * 0.7, z - 0.02)], 0.013, True)]
    return P + lamp_head(M, (x, y - reach, z - 0.52), 0.8)


def lamp_head(M, loc, s=1.0):
    x, y, z = loc
    P = [at(C.lathe('lg', [(0.10 * s, 0), (0.17 * s, 0.36 * s)], segs=6, mat=M['flame'], smooth=False), (x, y, z))]
    for k in range(6):
        a = TAU * k / 6
        P.append(C.tube('lr', [(x + 0.105 * s * math.cos(a), y + 0.105 * s * math.sin(a), z), (x + 0.178 * s * math.cos(a), y + 0.178 * s * math.sin(a), z + 0.36 * s)], radius=0.011 * s, mat=M['iron'], res=1, bevel_res=1, smooth_path=False))
    P.append(at(C.lathe('lc', [(0.21 * s, 0.355 * s), (0.2 * s, 0.385 * s), (0.10 * s, 0.5 * s), (0.05 * s, 0.52 * s), (0.06 * s, 0.56 * s), (0.0, 0.62 * s)], segs=6, mat=M['iron'], smooth=False), (x, y, z)))
    P.append(at(C.lathe('lb', [(0, -0.07 * s), (0.05 * s, -0.05 * s), (0.125 * s, 0.0), (0.11 * s, 0.02 * s), (0, 0.02 * s)], segs=6, mat=M['iron'], smooth=False), (x, y, z)))
    return P


def dormer(M, tile, wallm, c, yf, zb, w=1.3, h=1.25, deep=2.0):
    """A small gabled dormer; its face at yf, its floor at zb."""
    P = [wall(M, wallm, c - w / 2, c + w / 2, zb, zb + h, [(c - 0.36, c + 0.36, zb + 0.25, zb + h - 0.12)], y=yf, t=0.14)]
    P += window(M, c - 0.36, c + 0.36, zb + 0.25, zb + h - 0.12, y=yf, t=0.14, bars=(1, 1), sill=None)
    P.append(shell(M, wallm, c - w / 2, c + w / 2, yf, yf + deep, zb, zb + h))
    r, zr = gable_roof(M, tile, c - w / 2, c + w / 2, yf, yf + deep, zb + h, 48, 0.2, 0.0, barge=False)
    P += r
    P.append(gable_wall(M, wallm, c - w / 2, c + w / 2, zb + h, zr - 0.02, yf))
    return P


def framing(M, x0, x1, z0, z1, y, posts, braces=(), rails=(), R=random):
    """The oak frame on one storey's face: sole plate, head beam, posts, rails, slanting braces ((xa, xb), rising left to right)."""
    P = [beam(M, (x0, z0 + 0.12), (x1, z0 + 0.12), 0.24, 0.10, y=y, R=R), beam(M, (x0, z1 - 0.26), (x1, z1 - 0.26), 0.22, 0.10, y=y, R=R)]
    for x in posts:
        P.append(beam(M, (x, z0 + 0.2), (x, z1 - 0.3), 0.21, 0.09, y=y, R=R))
    for (a, b, z) in rails:
        P.append(beam(M, (a, z), (b, z), 0.17, 0.075, y=y, R=R))
    for (a, b) in braces:
        P.append(beam(M, (a, z0 + 0.24), (b, z1 - 0.34), 0.18, 0.07, y=y, R=R))
    return P


def jetty(M, x0, x1, y, z, over=0.45, n=7):
    """Joist ends carrying a storey that oversails the one below."""
    P = [box(M, 'oak', (x1 - x0, 0.2, 0.2), ((x0 + x1) / 2, y - over + 0.1, z - 0.02), 0.02, 1)]
    for k in range(n):
        x = x0 + 0.15 + (x1 - x0 - 0.3) * k / (n - 1)
        P.append(box(M, 'oak', (0.18, over + 0.12, 0.2), (x, y - over / 2 - 0.02, z - 0.2), 0.03, 2))
        P.append(C.tube('knee', [(x, y - 0.03, z - 0.75), (x, y - over * 0.35, z - 0.55), (x, y - over + 0.08, z - 0.28)], radius=0.065, mat=M['oak'], res=4, bevel_res=1))
    return P


def side_frame(M, x, y0, y1, zs, sx, R=random):
    """The same oak frame on a side wall (x), facing sx."""
    P = []
    for z0, z1 in zs:
        L = framing(M, 0, y1 - y0, z0, z1, 0, [0.12, (y1 - y0) * 0.33, (y1 - y0) * 0.66, y1 - y0 - 0.12], [(0.3, (y1 - y0) * 0.3), ((y1 - y0) * 0.7, y1 - y0 - 0.3)], R=R)
        for o in L:
            P.append(at(o, (x, y0 if sx > 0 else y1, 0), RZ(90 if sx > 0 else -90)))
    return P


def flanks(M, m, x0, x1, D, H, rows):
    """Both side walls of a stucco house with stone-framed windows, and its back with a few too. rows: (sill, top)."""
    P = []
    for sx, x in ((-1, x0), (1, x1)):
        ops = [(D * f - 0.45, D * f + 0.45, a, b) for a, b in rows for f in (0.24, 0.52, 0.8)]
        ops = [o for i, o in enumerate(ops) if (i * 7 + (sx > 0) * 3) % 5]    # a few left out, as in any old party wall
        L = [wall(M, m, 0, D, 0, H, ops, 0, 0.24, 1.8)]
        for o in ops:
            L += window(M, *o, y=0, t=0.24, bars=(1, 2), surround='dressed')
        P += [at(o, (x, 0 if sx > 0 else D, 0), RZ(90 if sx > 0 else -90)) for o in L]
    w = x1 - x0
    ops = [(w * f - 0.45, w * f + 0.45, a, b) for a, b in rows for f in (0.28, 0.72)]
    L = [wall(M, m, 0, w, 0, H, ops, 0, 0.24, 1.8)]
    for o in ops:
        L += window(M, *o, y=0, t=0.24, bars=(1, 1), surround=None)
    return P + [at(o, (x1, D, 0), RZ(180)) for o in L]


def side_windows(M, wallm, x, y0, y1, zs, sx, z0, z1):
    """A side wall with small windows, facing sx."""
    D = y1 - y0
    ops = [(D * f - 0.4, D * f + 0.4, z + 0.95, z + 2.0) for z in zs for f in (0.26, 0.72)]
    L = [wall(M, wallm, 0, D, z0, z1, ops, 0, 0.2)]
    for o in ops:
        L += window(M, *o, y=0, t=0.2, bars=(1, 1))
    return [at(o, (x, y0 if sx > 0 else y1, 0), RZ(90 if sx > 0 else -90)) for o in L]


# ------------------------------------------------------------------------------------------------ the houses
def lat_timber():
    """Three storeys of oak frame and limewash, each oversailing the last, steep beaver-tail tiles, gable to the street."""
    M = F.Lazy()
    R = random.Random(11)
    W, D = 7.6, 10.5
    x0, x1 = -W / 2, W / 2
    P = [wall(M, 'rubble', x0, x1, 0, 3.0, [(-0.4, 0.8, 0, 1.85, 'round'), (-3.0, -1.4, 0.95, 2.0, 'flat'), (1.7, 3.1, 0.95, 2.0, 'flat')], 0, 0.42, 2.2), shell(M, 'rubble', x0, x1, 0, D, 0, 3.0, 2.2)]
    P += door(M, 0.2, 1.2, 2.45, t=0.42)
    P.append(archivolt(M, 'dressed', 0.2, 1.2, 1.85, 'round', 0, 0.2, 0.1, jamb=0.0))
    for a, b in ((-3.0, -1.4), (1.7, 3.1)):
        P += window(M, a, b, 0.95, 2.0, t=0.4, bars=(2, 1), flowers=a < 0, R=R)
        P.append(archivolt(M, 'dressed', (a + b) / 2, b - a, 2.0, 'flat', 0, 0.17, 0.07))
    y, z = 0.0, 3.0
    for s, h in enumerate((2.75, 2.6)):
        P += jetty(M, x0, x1, y, z + 0.02)
        y -= 0.45
        ops = [(-2.75, -1.75, z + 0.95, z + 2.15), (-0.5, 0.5, z + 0.95, z + 2.15), (1.75, 2.75, z + 0.95, z + 2.15)]
        P.append(wall(M, 'lime', x0, x1, z, z + h, ops, y, 0.2))
        for i, o in enumerate(ops):
            P += window(M, *o, y=y, t=0.2, bars=(1, 2), sill='oak', shutters='green' if s == 0 else None, flowers=(i + s) % 2 == 0, R=R)
        P += framing(M, x0, x1, z, z + h, y, [x0 + 0.11, -2.95, -1.55, -0.7, 0.7, 1.55, 2.95, x1 - 0.11], [(-1.5, -0.8), (1.5, 0.8)] if s else [], [(x0, x1, z + 0.86)], R=R)
        P += side_windows(M, 'lime', x0, y, D, [z], -1, z, z + h) + side_windows(M, 'lime', x1, y, D, [z], 1, z, z + h)
        P.append(mesh(M, 'oak', [[(x0, y, z), (x0, y + 0.5, z), (x1, y + 0.5, z), (x1, y, z)]], 1.0))
        P += side_frame(M, x0, y, D, [(z, z + h)], -1, R) + side_frame(M, x1, y, D, [(z, z + h)], 1, R)
        z += h
    P.append(mesh(M, 'lime', [[(x1, D, 3), (x0, D, 3), (x0, D, z), (x1, D, z)]], 1.6))
    r, zr = gable_roof(M, 'tile', x0, x1, y, D, z, 54)
    P += r
    P += [gable_wall(M, 'lime', x0, x1, z, zr, y), gable_wall(M, 'lime', x0, x1, z, zr, D, True)]
    # the gable's frame: collar, king post, struts, a loft window with a hoist beam over it
    P += [beam(M, (x0, z + 0.1), (x1, z + 0.1), 0.24, 0.1, y=y, R=R), beam(M, (-2.1, z + 2.0), (2.1, z + 2.0), 0.2, 0.09, y=y, R=R), beam(M, (0, z + 2.0), (0, zr - 0.3), 0.2, 0.09, y=y, R=R)]
    for s in (-1, 1):
        P += [beam(M, (s * 0.62, z + 0.2), (s * 0.62, z + 1.95), 0.18, 0.08, y=y, R=R), beam(M, (s * 2.5, z + 0.2), (s * 0.7, z + 1.8), 0.18, 0.07, y=y, R=R), beam(M, (s * 1.3, z + 2.05), (0.1 * s, z + 3.2), 0.16, 0.07, y=y, R=R)]
    P += window(M, -0.5, 0.5, z + 0.45, z + 1.65, y=y - 0.16, t=0.2, bars=(1, 1), sill='oak')
    P.append(box(M, 'oak', (0.2, 1.1, 0.22), (0, y - 0.6, zr - 0.75), 0.02, 1))
    P.append(at(C.lathe('pulley', [(0.13, -0.03), (0.10, 0), (0.13, 0.03), (0, 0.03)], segs=14, mat=M['iron']), (0, y - 1.0, zr - 0.98), RY(90)))
    P += chimney(M, 1.9, D * 0.62, z + 1.5, zr + 0.9)
    P += bracket_lantern(M, 1.25, 0, 2.75)
    return P, 'Latveria: oak-framed merchant house', {'origin': (0, 0, 0)}, {}, {'dir': (0.75, -1.0, 0.3), 'zoom': 1.0}


def lat_baroque():
    """Four storeys of ochre stucco with a curved baroque gable, stone surrounds and a balcony over the door."""
    M = F.Lazy()
    R = random.Random(12)
    W, D = 8.4, 11.0
    x0, x1, H = -W / 2, W / 2, 11.4
    ops = [(-0.75, 0.75, 0, 2.1, 'round'), (-3.3, -1.7, 0.9, 2.1, 'round'), (1.7, 3.3, 0.9, 2.1, 'round')]
    up = [(c - 0.5, c + 0.5, z, z + h) for z, h in ((4.35, 1.75), (7.05, 1.5), (9.5, 1.15)) for c in (-2.6, 0, 2.6)]
    up[1] = (-0.55, 0.55, 3.75, 6.1)   # the balcony door
    P = [wall(M, 'ochre', x0, x1, 0, H, ops + up, 0, 0.32, 1.8)] + flanks(M, 'ochre', x0, x1, D, H, ((4.4, 6.0), (7.05, 8.5), (9.5, 10.6)))
    P += door(M, 0, 1.5, 2.85, t=0.32, m='green', steps=2)
    P.append(archivolt(M, 'dressed', 0, 1.5, 2.1, 'round', 0, 0.24, 0.12, jamb=0.0))
    for a in (-2.5, 2.5):
        P += window(M, a - 0.8, a + 0.8, 0.9, 2.9, t=0.32, bars=(2, 2), R=R)
        P.append(archivolt(M, 'dressed', a, 1.6, 2.1, 'round', 0, 0.16, 0.08, jamb=0.9))
    for i, o in enumerate(up):
        P += window(M, *o, t=0.32, bars=(1, 2), frame='white', surround='dressed', flowers=i in (3, 5), R=R)
    for i in (0, 2):   # little pediments on the first floor
        c = (up[i][0] + up[i][1]) / 2
        P.append(mesh(M, 'dressed', [[(c - 0.78, -0.13, 6.36), (c + 0.78, -0.13, 6.36), (c, -0.13, 6.78)], [(c - 0.78, 0, 6.36), (c - 0.78, -0.13, 6.36), (c, -0.13, 6.78), (c, 0, 6.78)][::-1], [(c + 0.78, -0.13, 6.36), (c + 0.78, 0, 6.36), (c, 0, 6.78), (c, -0.13, 6.78)]], 0.9))
    # plinth, quoins, string courses, cornice
    P.append(box(M, 'dressed', (1.9, 0.12, 0.5), (-3.25, -0.04, 0.25), 0.02, 1))
    P.append(box(M, 'dressed', (1.9, 0.12, 0.5), (3.25, -0.04, 0.25), 0.02, 1))
    for k in range(26):
        z = 0.55 + k * 0.42
        w = 0.62 if k % 2 else 0.4
        for s in (-1, 1):
            P.append(box(M, 'dressed', (w, 0.12, 0.38), (s * (W / 2 - w / 2 + 0.03), -0.03, z + 0.19), 0.018, 1))
    for z, h, d in ((3.45, 0.2, 0.2), (H - 0.1, 0.22, 0.42), (H - 0.32, 0.2, 0.26)):
        P.append(box(M, 'dressed', (W + d * 1.4, d + 0.1, h), (0, -d / 2, z), 0.03, 2))
    # balcony: stone slab on consoles, bellied iron rails
    P.append(box(M, 'dressed', (2.5, 1.0, 0.14), (0, -0.5, 3.68), 0.03, 2))
    for s in (-0.95, 0.95):
        P.append(C.loft('console', [[(s - 0.12, 0.02 - d, z), (s + 0.12, 0.02 - d, z), (s + 0.12, 0.02, z), (s - 0.12, 0.02, z)] for d, z in ((0.05, 2.95), (0.2, 3.1), (0.34, 3.3), (0.7, 3.5), (0.8, 3.61))], M['dressed'], cap_start=True, smooth=False, uv=0.9))
    pts = [(-1.2 + 0.16 * k, -0.95) for k in range(16)] + [(s * 1.2, -0.95 + 0.19 * k) for s in (-1, 1) for k in range(1, 5)]
    for (x, y) in pts:
        ox, oy = (0, -0.1) if y < -0.94 else (0.1 * (1 if x > 0 else -1), 0)
        P.append(C.tube('bal', [(x, y, 3.75), (x + ox, y + oy, 4.0), (x + ox * 0.2, y + oy * 0.2, 4.35), (x, y, 4.7)], radius=0.011, mat=M['iron'], res=3, bevel_res=1))
    P += [pipe(M, 'iron', [(-1.2, 0, 4.72), (-1.2, -0.95, 4.72), (1.2, -0.95, 4.72), (1.2, 0, 4.72)], 0.024), pipe(M, 'iron', [(-1.2, 0, 3.78), (-1.2, -0.95, 3.78), (1.2, -0.95, 3.78), (1.2, 0, 3.78)], 0.018)]
    # the shaped gable: scrolls stepping up to a round-headed top with an oculus and an urn
    prof = [(4.2, 0), (4.2, 0.5), (3.7, 0.62), (3.45, 1.0), (3.4, 1.5), (3.05, 1.95), (2.45, 2.15), (2.35, 2.3), (2.35, 2.75), (2.0, 2.95), (1.75, 3.4), (1.7, 3.9), (1.7, 4.1), (1.5, 4.55), (1.1, 4.95), (0.55, 5.2), (0, 5.28)]
    poly = [(x, H + z) for x, z in prof] + [(-x, H + z) for x, z in prof[-2::-1]]
    for y, rev in ((0.0, False), (0.42, True)):
        q = [(x, y, z) for x, z in poly]
        P.append(mesh(M, 'ochre', [q[::-1] if rev else q], 1.8, 'gable'))
    P.append(mesh(M, 'dressed', [[(a[0] * 1.02, -0.09, a[1] + 0.03), (b[0] * 1.02, -0.09, b[1] + 0.03), (b[0] * 1.02, 0.5, b[1] + 0.03), (a[0] * 1.02, 0.5, a[1] + 0.03)] for a, b in zip(poly, poly[1:])], 0.9, 'coping'))
    P.append(mesh(M, 'dressed', [[(a[0] * 0.94, -0.06, H + (a[1] - H) * 0.965), (a[0] * 1.02, -0.09, a[1] + 0.03), (b[0] * 1.02, -0.09, b[1] + 0.03), (b[0] * 0.94, -0.06, H + (b[1] - H) * 0.965)][::-1] for a, b in zip(poly, poly[1:])], 0.9, 'gtrim'))
    P.append(at(C.lathe('oculus', [(0.42, 0.0), (0.44, 0.1), (0.6, 0.1), (0.64, 0.0)], segs=24, mat=M['dressed'], cap=False), (0, 0, H + 3.3), RX(90)))
    P.append(at(C.lathe('ocg', [(0.43, 0), (0, 0.001)], segs=24, mat=M['pane']), (0, -0.02, H + 3.3), RX(90)))
    for c in (-1.15, 1.15):
        P += window(M, c - 0.4, c + 0.4, H + 0.75, H + 1.85, y=-0.2, t=0.22, bars=(1, 1), frame='white', surround='dressed')
    for x, z in ((0, H + 5.28), (-3.8, H + 0.55), (3.8, H + 0.55)):
        P.append(turned(M, 'dressed', [(0, 0), (0.2, 0), (0.2, 0.08), (0.08, 0.16), (0.08, 0.24), (0.22, 0.42), (0.25, 0.6), (0.12, 0.72), (0.14, 0.78), (0.04, 0.92), (0, 1.02)], (x, 0.2, z), segs=16))
    r, zr = gable_roof(M, 'tile', x0, x1, 0.45, D, H, 48, 0.3, barge=False)
    P += r
    P.append(gable_wall(M, 'ochre', x0, x1, H, zr, D, True))
    P += chimney(M, -2.1, D * 0.6, H + 1.5, zr + 0.7)
    P += bracket_lantern(M, -1.25, 0, 3.05, 0.5)
    return P, 'Latveria: baroque townhouse', {'origin': (0, 0, 0)}, {}, {'dir': (0.6, -1.0, 0.25), 'zoom': 1.0}


def lat_arcade():
    """The square's arcaded houses: three deep round arches to walk under, rose stucco over, eaves to the square with dormers."""
    M = F.Lazy()
    R = random.Random(13)
    W, D, H = 10.2, 11.0, 10.0
    x0, x1 = -W / 2, W / 2
    arches = [(c - 1.25, c + 1.25, 0, 2.2, 'round') for c in (-3.3, 0, 3.3)]
    P = [wall(M, 'dressed', x0, x1, 0, 3.9, arches, 0, 0.62, 1.4)]
    for c in (-3.3, 0, 3.3):
        P.append(archivolt(M, 'dressed', c, 2.5, 2.2, 'round', 0, 0.2, 0.07))
        P.append(box(M, 'dressed', (0.34, 0.16, 0.5), (c, -0.09, 3.6), 0.03, 2))
        P.append(mesh(M, 'dressed', [[(c - 1.7, 0.0, 0.07), (c - 1.7, 3.05, 0.07), (c + 1.7, 3.05, 0.07), (c + 1.7, 0.0, 0.07)][::-1]], 1.4))
    for c in (-4.85, -1.65, 1.65, 4.85):   # piers: bases, imposts, a sloping buttress foot
        P.append(box(M, 'dressed', (0.98 if abs(c) < 3 else 0.66, 0.84, 0.3), (c, 0.3, 0.15), 0.03, 2))
        P.append(box(M, 'dressed', (0.96 if abs(c) < 3 else 0.62, 0.78, 0.16), (c, 0.3, 2.2), 0.03, 2))
    # behind the arches: the vaulted walk, shop doors and windows
    P.append(mesh(M, 'lime', [[(x0, 0.62, 3.75), (x0, 3.0, 3.75), (x1, 3.0, 3.75), (x1, 0.62, 3.75)]], 1.6))
    P.append(mesh(M, 'lime', [[(x0 + 0.02, 0.6, 0), (x0 + 0.02, 3, 0), (x0 + 0.02, 3, 3.8), (x0 + 0.02, 0.6, 3.8)], [(x1 - 0.02, 3, 0), (x1 - 0.02, 0.6, 0), (x1 - 0.02, 0.6, 3.8), (x1 - 0.02, 3, 3.8)]], 1.6))
    shop = [(-4.3, -2.3, 0.75, 2.6), (-0.65, 0.65, 0, 1.95, 'round'), (2.3, 4.3, 0.75, 2.6)]
    P.append(wall(M, 'lime', x0, x1, 0, 3.8, shop, 3.0, 0.3))
    P += [at(o, (0, 3.0, 0)) for o in door(M, 0, 1.3, 2.6, t=0.3)]
    for o in (shop[0], shop[2]):
        P += window(M, *o, y=3.0, t=0.3, bars=(3, 1), frame='green')
    for c in (-1.65, 1.65):
        P.append(at(C.lathe('hang', [(0.012, 0), (0.012, 0.75)], segs=6, mat=M['iron']), (c, 1.8, 3.0)))
        P += lamp_head(M, (c, 1.8, 2.45), 0.9)
    P += flanks(M, 'rose', x0, x1, D, H, ((4.85, 6.5), (7.45, 8.8)))
    up = [(c - 0.48, c + 0.48, z, z + h) for z, h in ((4.85, 1.7), (7.45, 1.35)) for c in (-3.9, -1.95, 0, 1.95, 3.9)]
    P.append(wall(M, 'rose', x0, x1, 3.9, H, up, 0, 0.3, 1.8))
    for i, o in enumerate(up):
        P += window(M, *o, t=0.3, bars=(1, 2), frame='white', surround='dressed', flowers=i in (0, 2, 4), R=R)
    for z, h, d in ((3.95, 0.2, 0.16), (H - 0.52, 0.2, 0.26), (H - 0.7, 0.18, 0.14)):
        P.append(box(M, 'dressed', (W + d, d + 0.1, h), (0, -d / 2, z), 0.03, 2))
    # roof with the ridge along the front
    k = math.tan(math.radians(47))
    zr = H + D / 2 * k
    ov = 0.5
    zl = H - ov * k
    P.append(roof_side(M, 'tile', (x0 - 0.25, -ov, zl), (x1 + 0.25, -ov, zl), (x1 + 0.25, D / 2, zr), (x0 - 0.25, D / 2, zr), tooth=0.05))
    P.append(roof_side(M, 'tile', (x1 + 0.25, D + ov, zl), (x0 - 0.25, D + ov, zl), (x0 - 0.25, D / 2, zr), (x1 + 0.25, D / 2, zr)))
    P += ridge(M, 'tile', (x0 - 0.25, D / 2, zr + 0.03), (x1 + 0.25, D / 2, zr + 0.03))
    P.append(mesh(M, 'oak', [[(x0 - 0.25, -ov, zl - 0.02), (x0 - 0.25, D / 2, zr - 0.02), (x1 + 0.25, D / 2, zr - 0.02), (x1 + 0.25, -ov, zl - 0.02)]], 1.2))
    P.append(mesh(M, 'rose', [[(x0, D, H), (x0, 0, H), (x0, D / 2, zr)], [(x1, 0, H), (x1, D, H), (x1, D / 2, zr)]], 1.8))
    for c in (-3.1, 0, 3.1):
        P += dormer(M, 'tile', 'lime', c, 0.75, H + 0.75, deep=2.2)
    P += chimney(M, -2.0, D * 0.55, zr - 1.2, zr + 1.1) + chimney(M, 3.6, D * 0.6, zr - 1.6, zr + 1.0)
    return P, 'Latveria: arcaded house on the square', {'origin': (0, 0, 0)}, {}, {'dir': (0.5, -1.0, 0.3), 'zoom': 0.95}


def lat_tavern():
    """The tavern: a wide oak-framed house, eaves to the street, big lit windows, a hanging sign, benches and barrels outside."""
    M = F.Lazy()
    R = random.Random(14)
    W, D = 10.4, 9.5
    x0, x1 = -W / 2, W / 2
    P = [wall(M, 'rubble', x0, x1, 0, 3.0, [(-0.7, 0.7, 0, 1.8, 'round'), (-4.4, -1.8, 0.9, 2.25), (1.8, 4.4, 0.9, 2.25)], 0, 0.45, 2.2), shell(M, 'rubble', x0, x1, 0, D, 0, 3.0, 2.2)]
    P += door(M, 0, 1.4, 2.5, t=0.45)
    P.append(archivolt(M, 'dressed', 0, 1.4, 1.8, 'round', 0, 0.22, 0.12, jamb=0.0))
    for a in (-4.4, 1.8):
        P += window(M, a, a + 2.6, 0.9, 2.25, t=0.42, bars=(4, 3), flowers=True, R=R)
        P.append(box(M, 'oak', (3.1, 0.2, 0.26), (a + 1.3, -0.03, 2.38), 0.025, 1))
    P += jetty(M, x0, x1, 0, 3.02, n=9)
    y, z, h = -0.45, 3.0, 2.8
    ops = [(c - 0.55, c + 0.55, z + 0.95, z + 2.2) for c in (-3.75, -1.25, 1.25, 3.75)]
    P.append(wall(M, 'lime', x0, x1, z, z + h, ops, y, 0.2))
    P.append(mesh(M, 'oak', [[(x0, y, z), (x0, y + 0.5, z), (x1, y + 0.5, z), (x1, y, z)]], 1.0))
    for i, o in enumerate(ops):
        P += window(M, *o, y=y, t=0.2, bars=(1, 2), sill='oak', shutters='green', flowers=i % 2 == 0, R=R)
    P += framing(M, x0, x1, z, z + h, y, [x0 + 0.11, -2.5, 0, 2.5, x1 - 0.11], [], [(x0, x1, z + 0.86)], R=R)
    for c in (-3.75, -1.25, 1.25, 3.75):   # crossed braces under each window
        P += [beam(M, (c - 1.05, z + 0.24), (c + 1.05, z + 0.8), 0.13, 0.06, y=y, R=R), beam(M, (c - 1.05, z + 0.8), (c + 1.05, z + 0.24), 0.13, 0.055, y=y, R=R)]
    P += side_windows(M, 'lime', x0, y, D, [z], -1, z, z + h) + side_windows(M, 'lime', x1, y, D, [z], 1, z, z + h)
    P += side_frame(M, x0, y, D, [(z, z + h)], -1, R) + side_frame(M, x1, y, D, [(z, z + h)], 1, R)
    P.append(mesh(M, 'lime', [[(x1, D, 3), (x0, D, 3), (x0, D, z + h), (x1, D, z + h)]], 1.6))
    H, k, ov, ym = z + h, math.tan(math.radians(50)), 0.55, (y + D) / 2
    zr, zl = H + (D - y) / 2 * k, H - ov * k
    P.append(roof_side(M, 'tile', (x0 - 0.5, y - ov, zl), (x1 + 0.5, y - ov, zl), (x1 + 0.5, ym, zr), (x0 - 0.5, ym, zr), tooth=0.05))
    P.append(roof_side(M, 'tile', (x1 + 0.5, D + ov, zl), (x0 - 0.5, D + ov, zl), (x0 - 0.5, ym, zr), (x1 + 0.5, ym, zr)))
    P += ridge(M, 'tile', (x0 - 0.5, ym, zr + 0.03), (x1 + 0.5, ym, zr + 0.03))
    P.append(mesh(M, 'oak', [[(x0 - 0.5, y - ov, zl - 0.02), (x0 - 0.5, ym, zr - 0.02), (x1 + 0.5, ym, zr - 0.02), (x1 + 0.5, y - ov, zl - 0.02)]], 1.2))
    P.append(mesh(M, 'lime', [[(x0, D, H), (x0, y, H), (x0, ym, zr)], [(x1, y, H), (x1, D, H), (x1, ym, zr)]], 1.6))
    for c in (-2.6, 2.6):
        P += dormer(M, 'tile', 'lime', c, y + 0.7, H + 0.8, deep=2.2)
    P += chimney(M, 0.3, ym + 0.9, zr - 1.8, zr + 1.3)
    # the sign: a gilded crown and tankard board on a scrolled iron arm
    sx = -1.25
    P += [pipe(M, 'iron', [(sx, y, 3.75), (sx, y - 1.5, 3.75)], 0.024), pipe(M, 'iron', [(sx, y - 0.05, 3.1), (sx, y - 0.7, 3.3), (sx, y - 1.1, 3.7)], 0.017, True)]
    P.append(at(C.softbox('board', (0.95, 0.06, 0.72), radius=0.03, step=0.06, mat=M['green']), (sx, y - 0.95, 3.2), RZ(90)))
    for s in (-1, 1):
        P.append(at(letters('KRONE', 0.19, M['gold'], (0, 0, 0), font=SERIF, depth=0.012, bevel=0.003), (sx + s * 0.035, y - 0.95, 3.02), RZ(90 * s)))
        P.append(at(letters('♛', 0.36, M['gold'], (0, 0, 0), font=F.SANS, depth=0.012, bevel=0.003), (sx + s * 0.035, y - 0.95, 3.33), RZ(90 * s)))
    for d in (-0.35, 0.35):
        P.append(pipe(M, 'iron', [(sx, y - 0.95 + d, 3.55), (sx, y - 0.95 + d, 3.75)], 0.01))
    for bx in (-3.1, 3.1):   # benches under the windows
        P.append(box(M, 'plank', (2.0, 0.36, 0.06), (bx, -0.42, 0.46), 0.014, 2))
        for s in (-0.8, 0.8):
            P.append(box(M, 'plank', (0.07, 0.3, 0.44), (bx + s, -0.42, 0.22), 0.012, 1))
    P += barrel(M, (4.75, -0.45, 0)) + barrel(M, (-4.8, -0.42, 0), 0.9)
    P += bracket_lantern(M, 1.2, 0, 2.7)
    return P, 'Latveria: the Krone tavern', {'origin': (0, 0, 0)}, {}, {'dir': (-0.55, -1.0, 0.25), 'zoom': 0.95}


def lat_oriel():
    """A tall sage stucco house with a round corner oriel under a copper cap, stepped gable behind."""
    M = F.Lazy()
    R = random.Random(15)
    W, D, H = 7.8, 10.5, 10.6
    x0, x1 = -W / 2, W / 2
    ops = [(-3.1, -1.8, 0, 2.0, 'round'), (-0.6, 0.9, 0.9, 2.1, 'flat')]
    up = [(c - 0.5, c + 0.5, z, z + h) for z, h in ((4.2, 1.6), (6.75, 1.5), (9.05, 1.0)) for c in (-2.45, -0.3)]
    P = [wall(M, 'sage', x0, x1, 0, H, ops + up, 0, 0.32, 1.8)] + flanks(M, 'sage', x0, x1, D, H, ((4.2, 5.7), (6.75, 8.2)))
    P += door(M, -2.45, 1.3, 2.65, t=0.32, m='plank', steps=2)
    P.append(archivolt(M, 'dressed', -2.45, 1.3, 2.0, 'round', 0, 0.22, 0.12, jamb=0.0))
    P += window(M, -0.6, 0.9, 0.9, 2.1, t=0.32, bars=(2, 1))
    P.append(archivolt(M, 'dressed', 0.15, 1.5, 2.1, 'flat', 0, 0.17, 0.08))
    for i, o in enumerate(up):
        P += window(M, *o, t=0.32, bars=(1, 2), surround='dressed', shutters=None, flowers=i in (0, 3), R=R)
    P.append(box(M, 'dressed', (W + 0.24, 0.24, 0.2), (0, -0.08, 3.4), 0.03, 2))
    # the oriel at the right-hand corner: a corbelled round bay with six windows in three rows, a bell-shaped copper roof
    ox, oy, r = x1 - 0.55, -0.15, 1.35
    # its corbel: a carved drop, then five courses each stepping out over the last, eight scrolled consoles under the top slab
    P.append(turned(M, 'dressed', [(0.0, 1.86), (0.06, 1.88), (0.085, 1.95), (0.06, 2.02), (0.05, 2.05), (0.13, 2.09), (0.17, 2.17), (0.16, 2.26), (0.10, 2.31)], (ox, oy, 0), segs=20))
    for z, a0, a1, h in ((2.30, 0.20, 0.40, 0.21), (2.51, 0.44, 0.63, 0.21), (2.72, 0.67, 0.86, 0.21), (2.93, 0.90, 1.08, 0.20)):
        P.append(turned(M, 'dressed', [(0.0, z)] + [(a0 + (a1 - a0) * math.sin(t), z + (h - 0.055) * (1 - math.cos(t))) for t in [math.pi / 2 * k / 7 for k in range(8)]], (ox, oy, 0), segs=40))
        P.append(turned(M, 'dressed', [(0.0, z + h - 0.055), (a1 + 0.035, z + h - 0.055), (a1 + 0.035, z + h), (0.0, z + h)], (ox, oy, 0), segs=40))
    P.append(turned(M, 'dressed', [(0.0, 3.13), (1.02, 3.13), (1.02, 3.40), (0.0, 3.40)], (ox, oy, 0), segs=40))
    for k in range(12):
        a = math.radians(-195 + 30 * k)
        c = C.loft('con', [[(sx * 0.065, -(0.98 + d), z) for sx, d in ((-1, 0), (1, 0), (1, q), (-1, q))] for z, q in ((3.13, 0.05), (3.17, 0.13), (3.23, 0.17), (3.28, 0.24), (3.33, 0.37), (3.40, 0.39))], M['dressed'], smooth=False)
        P.append(at(c, (ox, oy, 0), RZ(math.degrees(a) + 90)))
    P.append(turned(M, 'dressed', [(0.0, 3.40), (r + 0.10, 3.40), (r + 0.10, 3.50), (0.0, 3.50)], (ox, oy, 0), segs=48))
    P.append(turned(M, 'dressed', [(0.0, 3.50), (r + 0.055, 3.50), (r + 0.03, 3.55), (r + 0.045, 3.60), (r, 3.66), (0.0, 3.66)], (ox, oy, 0), segs=48))
    n = 12
    for z0, z1 in ((3.66, 6.1), (6.1, 8.5), (8.5, 10.7)):
        for k in range(n):
            am = -90 + (k + 0.5) * 30 - 150
            w = 2 * r * math.sin(math.radians(15))
            op = [(-w / 2 + 0.13, w / 2 - 0.13, z0 + 0.8, z1 - 0.45)] if k % 2 == 0 else []
            L = [wall(M, 'sage', -w / 2, w / 2, z0, z1, op, 0, 0.14)]
            if op:
                L += window(M, *op[0], t=0.14, bars=(0, 2), sill=None)
            for o in L:
                P.append(at(o, (ox + r * math.cos(math.radians(15)) * math.cos(math.radians(am)), oy + r * math.cos(math.radians(15)) * math.sin(math.radians(am)), 0), RZ(am + 90)))
        P.append(turned(M, 'dressed', [(r - 0.05, z1 - 0.1), (r + 0.09, z1 - 0.08), (r + 0.11, z1 + 0.04), (r - 0.05, z1 + 0.08)], (ox, oy, 0), segs=28))
    P.append(turned(M, 'copper', [(r + 0.28, 10.72), (r + 0.3, 10.8), (r + 0.02, 11.2), (r - 0.02, 11.7), (r - 0.25, 12.2), (0.72, 12.7), (0.5, 13.1), (0.55, 13.3), (0.42, 13.8), (0.2, 14.6), (0.05, 15.4), (0.0, 15.5)], (ox, oy, 0), segs=28))
    P.append(turned(M, 'gold', [(0, 15.4), (0.05, 15.45), (0.13, 15.6), (0.05, 15.75), (0.03, 16.2), (0, 16.3)], (ox, oy, 0), segs=12))
    # stepped gable
    steps, sw, sh = 5, 0.72, 0.95
    zt = H
    for k in range(steps):
        w = W - 2 * sw * k
        P.append(box(M, 'sage', (w, 0.42, sh + 0.02), (0, 0.21, zt + sh / 2), 0.012, 1, uv=1.8))
        for s in (-1, 1):
            P.append(box(M, 'dressed', (sw + 0.14, 0.56, 0.12), (s * (w / 2 - sw / 2), 0.21, zt + sh + 0.05), 0.02, 1))
        zt += sh
    P.append(box(M, 'dressed', (W - 2 * sw * steps + 0.2, 0.56, 0.12), (0, 0.21, zt + 0.05), 0.02, 1))
    for c in (-1.0, 1.0):
        P += window(M, c - 0.4, c + 0.4, H + 0.6, H + 1.7, y=-0.18, t=0.2, bars=(1, 1), surround='dressed')
    P += window(M, -0.35, 0.35, H + 2.6, H + 3.5, y=-0.18, t=0.2, bars=(1, 1), surround='dressed')
    r2, zr = gable_roof(M, 'tile', x0, x1, 0.45, D, H, 49, 0.3, barge=False)
    P += r2
    P.append(gable_wall(M, 'sage', x0, x1, H, zr, D, True))
    P += chimney(M, -1.8, D * 0.62, H + 1.6, zr + 0.8)
    P += bracket_lantern(M, -1.35, 0, 2.95, 0.55)
    return P, 'Latveria: corner oriel house', {'origin': (0, 0, 0)}, {}, {'dir': (0.75, -1.0, 0.25), 'zoom': 1.0}


# ------------------------------------------------------------------------------------------------ the cathedral
def lat_cathedral():
    """A Gothic parish cathedral with one great west tower (Kosice, Ulm): nested portal, rose window, belfry, octagon and a copper
    spire with crockets; buttressed nave with traceried lancets under a steep slate roof; an apse."""
    M = F.Lazy()
    P = []
    S, DR = 'rubble', 'dressed'
    HW, L0, L1, WH = 7.0, 7.4, 34.0, 13.5      # nave half width, its ends, wall height
    # tower, 9.6 m square, projecting
    T, TH = 4.8, 27.0
    por, lan = (-1.7, 1.7, 0, 3.0, 'gothic'), [(-1.3, 1.3, 17.6, 22.0, 'gothic')]
    for a in range(4):
        ops = ([por] if a == 0 else []) + lan + ([(-0.45, 0.45, 11.5, 14.0, 'gothic')] if a else [])
        P.append(at(wall(M, S, -T, T, 0, TH, ops, 0, 0.9, 2.6), (T * math.sin(math.radians(a * 90)), T - T * math.cos(math.radians(a * 90)), 0), RZ(a * 90)))
        c, s = math.cos(math.radians(a * 90)), math.sin(math.radians(a * 90))
        L = [archivolt(M, DR, 0, 2.6, 22.0, 'gothic', 0, 0.28, 0.16, jamb=17.6)]
        for k in range(9):    # belfry louvres
            z = 17.9 + k * 0.62
            w = 2.5 if z < 22 else max(0.3, 2.5 * (1 - ((z - 22) / 2.3) ** 1.6))
            L.append(at(box(M, 'oak', (w, 0.5, 0.07), (0, 0, 0), 0.01, 1), (0, 0.55, z), RX(35)))
        L += [box(M, DR, (0.18, 0.3, 5.4), (0, 0.3, 20.3), 0.03, 1)]
        for z in (9.6, 16.4, TH - 0.2):
            L.append(box(M, DR, (2 * T + 0.5, 0.42, 0.34), (0, -0.1, z), 0.06, 2))
        for k in range(7):    # a blind arcade under the belfry
            x = -3.9 + 1.3 * k
            L.append(archivolt(M, DR, x, 1.0, 15.0, 'gothic', 0, 0.12, 0.12, n=8, jamb=13.6 if a == 0 else 15.0))
        for x in (-T + 0.1, T - 0.1):    # stepped corner buttresses with gablets
            for z0, z1, d in ((0, 9.6, 1.5), (9.6, 16.4, 1.05), (16.4, 23.5, 0.65)):
                L.append(box(M, S, (1.15, d, z1 - z0), (x, -d / 2 + 0.05, (z0 + z1) / 2), 0.03, 1, uv=2.6))
                L.append(at(C.loft('off', [[(-0.62, -d - 0.05, 0), (0.62, -d - 0.05, 0), (0.62, 0.05, 0), (-0.62, 0.05, 0)], [(-0.62, -0.05, 0.75), (0.62, -0.05, 0.75), (0.62, 0.05, 0.75), (-0.62, 0.05, 0.75)]], M[DR], smooth=False, uv=0.9), (x, 0, z1)))
        P += [at(o, (T * s, T - T * c, 0), RZ(a * 90)) for o in L]
    # portal: five nested orders, doors, a tympanum, a gable over it with a finial
    for k in range(5):
        w = 3.4 + 0.5 * k
        P.append(archivolt(M, DR, 0, w, 3.0, 'gothic', 0.55 - 0.32 * k, 0.26, 0.2, n=20, jamb=0.0))
        for s in (-1, 1):
            P.append(turned(M, DR, [(0.0, 0), (0.17, 0), (0.17, 0.2), (0.09, 0.3), (0.09, 2.7), (0.17, 2.9), (0.17, 3.05), (0, 3.05)], (s * (w / 2 + 0.13), 0.3 - 0.32 * k, 0), segs=12))
    P += [at(o, (0, 0.45, 0)) for o in door(M, -0.82, 1.55, 3.0, t=0.3, kind=None, steps=0) + door(M, 0.82, 1.55, 3.0, t=0.3, kind=None, steps=0)]
    P.append(mesh(M, 'stained_r', [[(-1.7, 0.7, 3.05), (1.7, 0.7, 3.05), (1.2, 0.7, 4.6), (0.65, 0.7, 5.4), (0, 0.7, 5.95), (-0.65, 0.7, 5.4), (-1.2, 0.7, 4.6)]], 1.0))
    P.append(box(M, DR, (3.4, 0.3, 0.26), (0, 0.55, 3.1), 0.03, 1))
    for x in (-0.55, 0.55):
        P.append(archivolt(M, DR, x, 1.0, 3.9, 'gothic', 0.7, 0.09, 0.14, n=8, jamb=3.2))
    for s in (-1, 1):
        P.append(at(box(M, DR, (5.4, 0.55, 0.36), (0, 0, 0), 0.05, 2), (s * 1.75, -0.95, 7.2), RY(s * 56)))
        for k in range(5):
            t = (k + 0.7) / 5.5
            P.append(crocket(M, (s * (3.25 - 3.1 * t), -0.95, 5.25 + 4.35 * t), 0.19))
    P.append(finial(M, (0, -0.95, 9.3), 1.5))
    P.append(box(M, DR, (6.6, 2.6, 0.14), (0, -0.9, 0.07), 0.03, 2))    # the doorstep
    # rose window above the portal
    zc = 11.9
    P += [at(C.lathe('rose', [(2.0, 0), (2.05, 0.22), (2.3, 0.3), (2.55, 0.22), (2.6, 0)], segs=48, mat=M[DR], cap=False), (0, 0, zc), RX(90)),
          at(C.lathe('roseg', [(2.02, 0), (0.0, 0.001)], segs=48, mat=M['stained_r']), (0, -0.03, zc), RX(90)),
          at(C.lathe('rosei', [(0.42, 0.02), (0.45, 0.16), (0.58, 0.16), (0.6, 0.02)], segs=24, mat=M[DR], cap=False), (0, 0, zc), RX(90))]
    for k in range(12):
        a = TAU * k / 12
        P.append(C.tube('spoke', [(0.55 * math.cos(a), -0.1, zc + 0.55 * math.sin(a)), (2.05 * math.cos(a), -0.1, zc + 2.05 * math.sin(a))], radius=0.06, mat=M[DR], res=1, bevel_res=1, smooth_path=False))
        a += TAU / 24
        P.append(at(C.lathe('foil', [(0.30, 0.02), (0.32, 0.12), (0.4, 0.12), (0.41, 0.02)], segs=14, mat=M[DR], cap=False), (1.55 * math.cos(a), 0, zc + 1.55 * math.sin(a)), RX(90)))
    # parapet with pinnacles, the octagon, the spire
    cy = T
    for s in (-1, 1):
        for q in (-1, 1):
            P += pinnacle(M, (s * (T - 0.1), cy + q * (T - 0.1), TH), 6.2, 1.1)
    for a in range(4):
        L = [box(M, DR, (2 * T - 1.4, 0.3, 0.2), (0, 0.15, TH + 1.45), 0.03, 1)]
        for k in range(8):
            L.append(archivolt(M, DR, -3.5 + k, 0.7, TH + 0.8, 'gothic', 0.2, 0.13, 0.16, n=6, jamb=TH))
        P += [at(o, (T * math.sin(math.radians(a * 90)), T - T * math.cos(math.radians(a * 90)), 0), RZ(a * 90)) for o in L]
    ro, OH = 3.7, 7.0
    sw = 2 * ro * math.tan(math.pi / 8)
    for k in range(8):
        am = k * 45 - 90
        L = [wall(M, S, -sw / 2, sw / 2, TH, TH + OH, [(-0.65, 0.65, TH + 1.6, TH + 4.6, 'gothic')], 0, 0.5, 2.6), archivolt(M, DR, 0, 1.3, TH + 4.6, 'gothic', 0, 0.2, 0.14, jamb=TH + 1.6),
             mesh(M, 'oak', [[(-0.65, 0.4, TH + 1.6), (0.65, 0.4, TH + 1.6), (0.65, 0.4, TH + 5.8), (-0.65, 0.4, TH + 5.8)]], 1.0), box(M, DR, (sw + 0.25, 0.4, 0.3), (0, -0.05, TH + OH), 0.05, 2),
             box(M, DR, (0.12, 0.2, 3.8), (0, 0.2, TH + 3.5), 0.02, 1)]
        # a gablet at the foot of each spire face
        L.append(mesh(M, DR, [[(-sw / 2, -0.12, TH + OH), (sw / 2, -0.12, TH + OH), (0, -0.12, TH + OH + 2.3)], [(-sw / 2, -0.12, TH + OH), (0, -0.12, TH + OH + 2.3), (0, 1.2, TH + OH + 2.3), (-sw / 2, 0.6, TH + OH)], [(0, -0.12, TH + OH + 2.3), (sw / 2, -0.12, TH + OH), (sw / 2, 0.6, TH + OH), (0, 1.2, TH + OH + 2.3)]], 0.9))
        P += [at(o, (ro * math.cos(math.radians(am)), cy + ro * math.sin(math.radians(am)), 0), RZ(am + 90)) for o in L]
        a2 = math.radians(am + 22.5)
        rb, SH = ro / math.cos(math.pi / 8), 24.0
        P.append(C.tube('rib', [(rb * math.cos(a2), cy + rb * math.sin(a2), TH + OH), (0.1 * math.cos(a2), cy + 0.1 * math.sin(a2), TH + OH + SH)], radius=0.13, mat=M['copper'], res=1, bevel_res=1, smooth_path=False, taper=[1, 0.4]))
        for j in range(12):
            t = (j + 0.8) / 13
            rr = rb * (1 - t) + 0.1
            P.append(crocket(M, (rr * math.cos(a2), cy + rr * math.sin(a2), TH + OH + SH * t), 0.21 * (1.1 - t * 0.7), 'copper'))
        a1, a3 = math.radians(am - 22.5), a2
        b0, b1 = (rb * math.cos(a1), cy + rb * math.sin(a1), TH + OH), (rb * math.cos(a3), cy + rb * math.sin(a3), TH + OH)
        P.append(roof_side(M, 'copper', b0, b1, (0.03 * math.cos(a3), cy + 0.03 * math.sin(a3), TH + OH + SH), (0.03 * math.cos(a1), cy + 0.03 * math.sin(a1), TH + OH + SH), step=0.8, thick=0.05))
    P.append(at(finial(M, (0, cy, TH + OH + 23.8), 2.6, 'gold'), (0, 0, 0)))
    # nave: side walls with lancets between buttresses, a corbel table, steep slate roof, small spirelets on the buttresses
    LEN, nb = L1 - L0, 6
    bay = LEN / nb
    for sx in (-1, 1):
        ops = [((k + 0.5) * bay - 0.95, (k + 0.5) * bay + 0.95, 3.0, 9.0, 'gothic') for k in range(nb)]
        L = [wall(M, S, 0, LEN, 0, WH, ops, 0, 0.7, 2.6), box(M, DR, (LEN, 0.4, 0.3), (LEN / 2, -0.1, 1.2), 0.05, 2), box(M, DR, (LEN, 0.5, 0.35), (LEN / 2, -0.12, WH), 0.06, 2)]
        for k in range(int(LEN / 0.8)):
            L.append(box(M, DR, (0.26, 0.36, 0.3), (0.4 + k * 0.8, -0.1, WH - 0.36), 0.04, 1))
        for k in range(nb):
            c = (k + 0.5) * bay
            L += [archivolt(M, DR, c, 1.9, 9.0, 'gothic', 0, 0.24, 0.14, jamb=3.0), mesh(M, 'stained' if k % 2 else 'stained_r', [[(c - 0.95, 0.4, 3.0), (c + 0.95, 0.4, 3.0), (c + 0.95, 0.4, 9.0), (c + 0.62, 0.4, 9.95), (c, 0.4, 10.65), (c - 0.62, 0.4, 9.95), (c - 0.95, 0.4, 9.0)]], 1.0)]
            L += [box(M, DR, (0.13, 0.2, 6.0), (c, 0.3, 6.0), 0.02, 1), archivolt(M, DR, c - 0.47, 0.82, 8.2, 'gothic', 0.36, 0.09, 0.14, n=8, jamb=3.0), archivolt(M, DR, c + 0.47, 0.82, 8.2, 'gothic', 0.36, 0.09, 0.14, n=8, jamb=3.0)]
            L.append(at(C.lathe('quat', [(0.3, 0.0), (0.32, 0.12), (0.41, 0.12), (0.42, 0.0)], segs=16, mat=M[DR], cap=False), (c, 0.36, 9.62), RX(90)))
            for z in (4.5, 6.0, 7.5):
                L.append(box(M, 'iron', (1.8, 0.03, 0.035), (c, 0.34, z), 0.004, 1))
        for k in range(nb + 1):
            x = k * bay
            for z0, z1, d in ((0, 5.5, 1.5), (5.5, 11.0, 1.0)):
                L.append(box(M, S, (0.9, d, z1 - z0), (x, -d / 2 + 0.05, (z0 + z1) / 2), 0.03, 1, uv=2.6))
                L.append(at(C.loft('off', [[(-0.5, -d - 0.05, 0), (0.5, -d - 0.05, 0), (0.5, 0.05, 0), (-0.5, 0.05, 0)], [(-0.5, -0.05, 0.9), (0.5, -0.05, 0.9), (0.5, 0.05, 0.9), (-0.5, 0.05, 0.9)]], M[DR], smooth=False, uv=0.9), (x, 0, z1)))
            L += pinnacle(M, (x, -0.35, WH - 0.4), 3.4, 0.62)
        P += [at(o, (sx * HW, L0 if sx > 0 else L1, 0), RZ(90 if sx > 0 else -90)) for o in L]
    k = math.tan(math.radians(58))
    zr = WH + 0.2 + HW * k
    P.append(roof_side(M, 'slate', (-HW - 0.4, L1, WH + 0.1), (-HW - 0.4, L0 - 0.4, WH + 0.1), (0, L0 - 0.4, zr + 0.5), (0, L1, zr + 0.5), step=0.5))
    P.append(roof_side(M, 'slate', (HW + 0.4, L0 - 0.4, WH + 0.1), (HW + 0.4, L1, WH + 0.1), (0, L1, zr + 0.5), (0, L0 - 0.4, zr + 0.5), step=0.5))
    P += ridge(M, 'copper', (0, L0, zr + 0.55), (0, L1, zr + 0.55), 0.2, 1.2)
    # the west walls either side of the tower
    P.append(mesh(M, S, [[(-HW, L0, 0), (-T, L0, 0), (-T, L0, WH), (-HW, L0, WH)], [(T, L0, 0), (HW, L0, 0), (HW, L0, WH), (T, L0, WH)], [(-HW, L0, WH), (HW, L0, WH), (0, L0, zr)]], 2.6))
    # apse: five sides with tall lancets, its own roof
    ra = HW / math.cos(math.radians(18)) * 0.98
    for j in range(5):
        am = 90 - 72 + 36 * j
        rr = ra * math.cos(math.radians(18))
        w = 2 * ra * math.sin(math.radians(18))
        L = [wall(M, S, -w / 2, w / 2, 0, WH, [(-0.7, 0.7, 3.0, 9.4, 'gothic')], 0, 0.6, 2.6), archivolt(M, DR, 0, 1.4, 9.4, 'gothic', 0, 0.22, 0.14, jamb=3.0),
             mesh(M, 'stained', [[(-0.7, 0.4, 3.0), (0.7, 0.4, 3.0), (0.7, 0.4, 9.4), (0, 0.4, 10.6), (-0.7, 0.4, 9.4)]], 1.0), box(M, DR, (0.12, 0.18, 7.2), (0, 0.3, 6.6), 0.02, 1), box(M, DR, (w + 0.2, 0.5, 0.35), (0, -0.12, WH), 0.06, 2)]
        P += [at(o, (rr * math.cos(math.radians(am)), L1 + rr * math.sin(math.radians(am)), 0), RZ(am + 90)) for o in L]
        a0, a1 = math.radians(am - 18), math.radians(am + 18)
        e = ra + 0.4
        P.append(roof_side(M, 'slate', (e * math.cos(a0), L1 + e * math.sin(a0), WH + 0.1), (e * math.cos(a1), L1 + e * math.sin(a1), WH + 0.1), (0.02 * math.cos(a1), L1 + 0.02, zr + 0.5), (0.02 * math.cos(a0), L1 + 0.01, zr + 0.5), step=0.5))
    P.append(finial(M, (0, L1, zr + 0.5), 1.6, 'gold'))
    return P, 'Latveria: the cathedral', {'origin': (0, 0, 0)}, {'_none': 0}, {'dir': (0.8, -1.0, 0.3), 'zoom': 0.95}


def crocket(M, loc, r, m='dressed', rot=None):
    return at(C.lathe('crocket', [(0.45 * r, -r), (r, -0.1 * r), (0.8 * r, 0.6 * r), (0, r)], segs=6, mat=M[m], cap=False), loc, rot)


def finial(M, loc, h, m='dressed'):
    return turned(M, m, [(0, 0), (0.07 * h, 0), (0.05 * h, 0.2 * h), (0.05 * h, 0.34 * h), (0.17 * h, 0.44 * h), (0.15 * h, 0.52 * h), (0.05 * h, 0.58 * h), (0.10 * h, 0.7 * h), (0.03 * h, 0.8 * h), (0, h)], loc, segs=12)


def pinnacle(M, loc, h, w):
    x, y, z = loc
    b = h * 0.42
    P = [box(M, 'dressed', (w, w, b), (x, y, z + b / 2), 0.03, 1, uv=0.9), box(M, 'dressed', (w * 1.2, w * 1.2, 0.12), (x, y, z + b), 0.03, 1)]
    P.append(at(C.loft('pin', [[(sx * w * f, sy * w * f, zz) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for f, zz in ((0.44, 0), (0.05, h * 0.5))], M['dressed'], smooth=False, uv=0.9), (x, y, z + b)))
    for sx in (-1, 1):
        for sy in (-1, 1):
            for t in (0.2, 0.45, 0.7):
                f = 0.44 * (1 - t) + 0.05 * t
                P.append(crocket(M, (x + sx * w * f, y + sy * w * f, z + b + h * 0.5 * t), w * 0.12))
    P.append(finial(M, (x, y, z + b + h * 0.46), h * 0.16))
    return P


# ------------------------------------------------------------------------------------------------ the square and the street
def barrel(M, loc, s=1.0, lying=False):
    prof = [(0, 0), (0.27, 0), (0.3, 0.02), (0.345, 0.22), (0.365, 0.45), (0.345, 0.68), (0.3, 0.88), (0.27, 0.9), (0.265, 0.86), (0, 0.86)]
    P = [C.lathe('barrel', prof, segs=20, mat=M['plank'], smooth=False)]
    for z, r in ((0.06, 0.312), (0.25, 0.355), (0.65, 0.355), (0.84, 0.312)):
        P.append(C.lathe('hoop', [(r, z - 0.025), (r + 0.012, z - 0.02), (r + 0.012, z + 0.02), (r, z + 0.025)], segs=20, mat=M['iron'], cap=False))
    rot = Matrix.Scale(s, 4) @ (RX(90) if lying else Matrix.Identity(4))
    return [at(o, loc, rot) for o in P]


def lat_fountain():
    """The square's fountain: two steps, an octagonal basin with carved panels, a column with lion spouts and a gilded lion on top."""
    M = F.Lazy()
    oct_ = lambda r, z: [(r * math.cos(TAU * (k + 0.5) / 8), r * math.sin(TAU * (k + 0.5) / 8), z) for k in range(8)]
    P = [C.loft('steps', [oct_(r, z) for r, z in ((3.7, 0), (3.7, 0.16), (3.3, 0.17), (3.3, 0.33), (2.9, 0.34))], M['dressed'], smooth=False, uv=0.9),
         C.loft('basin', [oct_(r, z) for r, z in ((2.9, 0.33), (2.92, 0.5), (2.78, 0.6), (2.7, 0.68), (2.7, 1.12), (2.82, 1.2), (2.95, 1.26), (2.95, 1.38), (2.55, 1.4), (2.5, 1.34), (2.45, 0.6))], M['dressed'], smooth=False, uv=0.9),
         C.loft('water', [oct_(2.5, 1.16), oct_(0.3, 1.165)], M['water'], cap_end=True, smooth=False)]
    for k in range(8):
        a = 45 * k
        L = [box(M, 'dressed', (1.5, 0.06, 0.06), (0, 0, 0.74), 0.012, 1), box(M, 'dressed', (1.5, 0.06, 0.06), (0, 0, 1.06), 0.012, 1)]
        L += [box(M, 'dressed', (0.06, 0.06, 0.38), (s * 0.72, 0, 0.9), 0.012, 1) for s in (-1, 1)]
        L.append(turned(M, 'verdigris' if k % 2 else 'dressed', [(0.13, 0), (0.12, 0.05), (0.05, 0.07), (0.03, 0.1), (0, 0.11)], (0, 0.02, 0.9), RX(90), 16))
        r = 2.7 * math.cos(math.pi / 8)
        P += [at(o, (r * math.cos(math.radians(a - 90)), r * math.sin(math.radians(a - 90)), 0), RZ(a)) for o in L]
        P.append(turned(M, 'dressed', [(0.13, 0.62), (0.13, 1.2)], (2.72 * math.cos(math.radians(a + 22.5)), 2.72 * math.sin(math.radians(a + 22.5)), 0), segs=10))
    P.append(turned(M, 'dressed', [(0, 0.6), (0.62, 0.6), (0.62, 1.5), (0.7, 1.55), (0.7, 1.68), (0.5, 1.76), (0.42, 1.95), (0.5, 2.1), (0.52, 2.5), (0.36, 2.66), (0.27, 2.8), (0.24, 3.6), (0.22, 4.2), (0.3, 4.3), (0.36, 4.5), (0.46, 4.56), (0.46, 4.7), (0, 4.7)], segs=24))
    for k in range(4):   # lion masks with bronze spouts, water arcing into the basin
        a = math.radians(90 * k + 45)
        c, s = math.cos(a), math.sin(a)
        f = [at(C.lathe('mane', [(0.24, 0), (0.25, 0.05), (0.17, 0.11), (0.0, 0.16)], segs=11, mat=M['verdigris']), (0, 0, 0)), at(C.softbox('muzzle', (0.17, 0.12, 0.13), radius=0.05, step=0.03, mat=M['verdigris']), (0, -0.05, 0.17)),
             at(C.lathe('eye', [(0.024, 0), (0, 0.02)], segs=8, mat=M['iron']), (0.06, 0.05, 0.14)), at(C.lathe('eye', [(0.024, 0), (0, 0.02)], segs=8, mat=M['iron']), (-0.06, 0.05, 0.14))]
        P += [at(o, (0.47 * c, 0.47 * s, 2.3), RZ(90 * k + 45 + 90) @ RX(90)) for o in f]
        P.append(C.tube('spout', [(0.6 * c, 0.6 * s, 2.24), (0.78 * c, 0.78 * s, 2.23)], radius=0.03, mat=M['bronze'], res=1, bevel_res=2, smooth_path=False))
        P.append(C.tube('jet', [(0.78 * c, 0.78 * s, 2.23), (1.1 * c, 1.1 * s, 2.13), (1.42 * c, 1.42 * s, 1.75), (1.58 * c, 1.58 * s, 1.16)], radius=0.022, mat=M['clear'], res=6, bevel_res=2, taper=[1, 1.5]))
        P.append(at(C.lathe('ripple', [(0.12, 0.0), (0.2, 0.012), (0.3, 0.0)], segs=16, mat=M['water'], cap=False), (1.58 * c, 1.58 * s, 1.165)))
    P += lion(M, (0, 0, 4.7))
    return P, 'Latveria: the lion fountain', {'origin': (0, 0, 0)}, {}, {'dir': (0.5, -1.0, 0.45), 'zoom': 0.95}


def lion(M, loc):
    """A small seated heraldic lion holding a shield, gilded."""
    g = 'gold'
    el = lambda a, b, c, p, rot=None: at(C.lathe('l', [(math.sin(t) * 1.0, -math.cos(t)) for t in [math.pi * k / 10 for k in range(11)]], segs=16, mat=M[g]), p, (rot or Matrix.Identity(4)) @ Matrix.Diagonal((a, b, c, 1)))
    P = [el(0.19, 0.27, 0.3, (0, 0.12, 0.3), RX(-18)), el(0.17, 0.17, 0.27, (0, -0.02, 0.52), RX(12)), el(0.2, 0.19, 0.22, (0, -0.05, 0.86)), el(0.12, 0.13, 0.13, (0, -0.17, 0.9)), el(0.065, 0.08, 0.055, (0, -0.29, 0.86))]
    for s in (-1, 1):
        P += [el(0.09, 0.2, 0.16, (s * 0.17, 0.1, 0.17)), el(0.055, 0.13, 0.045, (s * 0.18, -0.12, 0.045)), C.tube('leg', [(s * 0.1, -0.08, 0.58), (s * 0.14, -0.2, 0.34), (s * 0.13, -0.24, 0.05)], radius=0.055, mat=M[g], res=4, bevel_res=2, taper=[1.2, 0.8]), el(0.035, 0.02, 0.045, (s * 0.1, -0.08, 1.05))]
    for k in range(16):
        a = TAU * k / 16
        P.append(at(C.lathe('tuft', [(0.045, 0), (0.03, 0.09), (0, 0.17)], segs=6, mat=M[g]), (0.15 * math.cos(a), -0.02, 0.86 + 0.16 * math.sin(a)), RY(90 - math.degrees(a)) @ RX(25)))
    P.append(C.tube('tail', [(0.1, 0.36, 0.1), (0.3, 0.4, 0.25), (0.26, 0.42, 0.55), (0.36, 0.42, 0.75)], radius=0.03, mat=M[g], res=5, bevel_res=2))
    P.append(at(C.loft('sh', [[(x * 0.24, -0.33 - b, z * 0.24) for x, z in ((-1, 1), (0, 1.12), (1, 1), (1, 0), (0.7, -0.75), (0, -1.3), (-0.7, -0.75), (-1, 0))] for b in (0, 0.05)], M['green'], cap_end=True, smooth=False), (0, 0, 0.36)))
    return [at(o, loc, Matrix.Scale(1.25, 4)) for o in P]


def mask(M, loc):
    """Doom's iron face, sculpted as a height field: brow ridge, sunk eye slots, straight nose, hard cheeks, a riveted jaw grille."""
    g = lambda x, c, w: math.exp(-((x - c) / w) ** 2)
    step = lambda x, a, b: max(0.0, min(1.0, (x - a) / (b - a)))
    nu, nv = 44, 56
    V, Fc = [], []
    for j in range(nv + 1):
        v = -1 + 2 * j / nv                      # chin -1 .. brow +1
        half = 0.165 * (1 - 0.34 * step(-v, 0.25, 1.0) ** 1.4 - 0.10 * step(v, 0.55, 1.0) ** 2)
        for i in range(nu + 1):
            u = -1 + 2 * i / nu
            x, z = half * u, 0.225 * v
            d = 0.15 * math.sqrt(max(0, 1 - 0.93 * abs(u) ** 2.3)) - 0.03 * step(v, 0.6, 1.0) ** 2 - 0.02 * step(-v, 0.75, 1.0) ** 2
            ax = abs(x)
            d += 0.022 * g(z, 0.082 + 0.10 * ax, 0.018) * step(0.15 - ax, 0, 0.05)                      # brow, slanting up outwards
            d -= 0.030 * g(z, 0.043 + 0.07 * ax, 0.017) * step(ax, 0.022, 0.034) * step(0.122 - ax, 0, 0.02)   # eye slots
            d += (0.018 + 0.026 * step(0.07 - z, 0, 0.11)) * g(x, 0, 0.017) * step(0.09 - z, 0, 0.02) * step(z + 0.052, 0, 0.012)  # nose
            d += 0.014 * g(x, 0.026, 0.012) * g(z, -0.038, 0.012) + 0.014 * g(x, -0.026, 0.012) * g(z, -0.038, 0.012)
            d += 0.014 * g(ax, 0.098, 0.03) * g(z, -0.012, 0.028) - 0.012 * g(ax, 0.085, 0.03) * g(z, -0.095, 0.04)            # cheekbone, hollow
            d += 0.012 * g(x, 0, 0.05) * g(z, -0.19, 0.022)                                                                    # chin
            d -= 0.007 * step(0.078 - ax, 0, 0.006) * step(0.034 - abs(z + 0.108), 0, 0.006)                                    # mouth plate, let in
            d -= 0.004 * g(ax, 0.128, 0.004)                                                                                    # the seam
            V.append((x, -d, z))
    for j in range(nv):
        for i in range(nu):
            k = j * (nu + 1) + i
            Fc.append((k, k + 1, k + nu + 2, k + nu + 1))
    o = C.mesh_obj('mask', V, Fc, M['mask'])
    C.uv_box(o, 0.5)
    C.set_smooth(o, True)
    P = [o]
    for s in (-1, 1):
        P.append(at(box(M, 'black', (0.082, 0.012, 0.017), (0, 0, 0), 0.004, 1), (s * 0.073, -0.108, 0.048), RY(-s * 5) @ RZ(s * 12)))
        for x, z in ((0.139, 0.12), (0.146, 0.03), (0.140, -0.06), (0.112, -0.14)):
            P.append(turned(M, 'mask', [(0.010, 0), (0.008, 0.008), (0, 0.011)], (s * x, -0.085, z), RX(90) @ RY(s * 40), 8))
    for k in range(6):
        P.append(box(M, 'black', (0.010, 0.014, 0.046), (-0.055 + 0.022 * k, -0.1415 + 0.9 * (-0.055 + 0.022 * k) ** 2, -0.108), 0.003, 1))
    return [at(q, loc) for q in P]


def lat_statue():
    """Doom in bronze on a black marble plinth: hooded cloak to the ground, plate armour, the mask, a gauntlet raised."""
    M = F.Lazy()
    b = 'verdigris'
    P = [box(M, 'granite', (3.4, 3.4, 0.2), (0, 0, 0.1), 0.03, 2), box(M, 'granite', (2.9, 2.9, 0.2), (0, 0, 0.3), 0.03, 2), box(M, 'stone', (2.3, 2.3, 0.22), (0, 0, 0.51), 0.05, 3), box(M, 'stone', (1.95, 1.95, 1.7), (0, 0, 1.45), 0.02, 2),
         box(M, 'stone', (2.15, 2.15, 0.12), (0, 0, 2.33), 0.04, 3), box(M, 'stone', (2.4, 2.4, 0.12), (0, 0, 2.45), 0.03, 2)]
    P.append(letters('DOOM', 0.46, M['gold'], (0, -0.98, 1.62), font=SERIF, depth=0.025, bevel=0.008, spacing=1.12))
    P.append(letters('MONARCH OF LATVERIA', 0.125, M['gold'], (0, -0.98, 1.2), font=SERIF, depth=0.012, bevel=0.003, spacing=1.08))
    Z = 2.51
    # the cloak: a heavy fall of folds, open at the front
    rings = []
    for i, (z, r, d) in enumerate(((0.0, 1.02, 0.16), (0.25, 0.96, 0.15), (0.8, 0.80, 0.12), (1.5, 0.64, 0.085), (2.1, 0.58, 0.05), (2.5, 0.60, 0.03), (2.72, 0.50, 0.015), (2.85, 0.30, 0.0))):
        ring = []
        for k in range(73):
            a = math.radians(-58 + 296 * k / 72)
            f = 1 + d * math.sin(a * 13 + z * 0.5) + d * 0.5 * math.sin(a * 7 - z)
            ring.append((r * f * math.cos(a) * 1.02, 0.06 + r * f * math.sin(a) * 0.82, Z + z))
        rings.append(ring)
    ck = C.loft('cloak', rings, M[b], closed=False)
    C.solidify(ck, 0.035)
    P.append(ck)
    # legs, tunic skirt, belt, breastplate, collar
    for s in (-1, 1):
        P.append(turned(M, b, [(0, 0), (0.17, 0), (0.18, 0.08), (0.14, 0.16), (0.13, 0.2), (0.17, 0.5), (0.15, 0.75), (0.19, 0.82), (0.19, 0.92), (0.17, 0.98), (0.2, 1.35), (0, 1.5)], (s * 0.23, -0.04, Z), segs=20))
        P.append(at(C.softbox('boot', (0.24, 0.5, 0.16), radius=0.07, step=0.05, mat=M[b]), (s * 0.24, -0.18, Z + 0.08), RZ(-s * 10)))
    P.append(C.loft('skirt', [[((0.36 + e + 0.03 * math.sin(k * 1.4)) * math.cos(TAU * k / 48), -0.02 + (0.27 + e + 0.03 * math.sin(k * 1.4)) * math.sin(TAU * k / 48), Z + z) for k in range(48)] for e, z in ((0.12, 0.92), (0.06, 1.2), (0.0, 1.5))], M[b]))
    P.append(C.sweep_se('belt', 0.36, 0.28, [(0, 1.46), (0.035, 1.48), (0.035, 1.58), (0, 1.6)], n=2.2, segs=40, mat=M['gold'], cy=-0.02))
    P[-1] = at(P[-1], (0, 0, Z))
    P.append(at(C.lathe('buckle', [(0.11, 0), (0.1, 0.035), (0.03, 0.045), (0, 0.045)], segs=20, mat=M['gold']), (0, -0.32, Z + 1.53), RX(90)))
    P.append(at(C.sweep_se('chest', 0.34, 0.25, [(0, 1.56), (0.0, 1.7), (0.05, 1.95), (0.1, 2.2), (0.08, 2.42), (-0.05, 2.58), (-0.2, 2.66)], n=2.4, segs=44, mat=M[b], cy=-0.02), (0, 0, Z)))
    for s in (-1, 1):   # cloak clasps and chain
        P.append(at(C.lathe('clasp', [(0.1, 0), (0.1, 0.03), (0.05, 0.06), (0, 0.06)], segs=16, mat=M['gold']), (s * 0.3, -0.33, Z + 2.42), RX(90)))
    P.append(C.tube('chain', [(-0.3, -0.38, Z + 2.42), (0, -0.4, Z + 2.28), (0.3, -0.38, Z + 2.42)], radius=0.02, mat=M['gold'], res=8, bevel_res=2))

    def arm(s, pts):
        L = [C.tube('arm', pts, radius=0.125, mat=M[b], res=6, bevel_res=4, taper=[1.15, 0.72])]
        a, e, w = map(Vector, pts)
        L.append(at(C.lathe('pauldron', [(0.24, -0.1), (0.25, 0.0), (0.2, 0.12), (0.1, 0.2), (0, 0.22)], segs=20, mat=M[b]), tuple(a + Vector((s * 0.03, 0, 0.02))), RY(s * 28)))
        q = (w - e).to_track_quat('Z', 'Y').to_matrix().to_4x4()
        for t in (0.35, 0.55, 0.75):
            L.append(at(C.lathe('lame', [(0.12, -0.05), (0.145, -0.02), (0.13, 0.05)], segs=18, mat=M[b], cap=False), tuple(e.lerp(w, t)), q))
        L.append(at(C.lathe('cuff', [(0.1, 0), (0.17, 0.1), (0.18, 0.13), (0.1, 0.12)], segs=18, mat=M['gold'], cap=False), tuple(e.lerp(w, 0.86)), q))
        L.append(at(C.softbox('palm', (0.17, 0.09, 0.2), radius=0.04, step=0.03, mat=M[b]), tuple(w + (w - e).normalized() * 0.08), q))
        for k in range(4):   # curled fingers
            d = (w - e).normalized()
            side = q.to_3x3() @ Vector((1, 0, 0))
            fr = q.to_3x3() @ Vector((0, -1, 0))
            o = w + d * 0.17 + side * (-0.062 + 0.041 * k)
            L.append(C.tube('finger', [tuple(o), tuple(o + d * 0.09 + fr * 0.02), tuple(o + d * 0.12 + fr * 0.09), tuple(o + d * 0.06 + fr * 0.13)], radius=0.022, mat=M[b], res=3, bevel_res=2))
        return L
    P += arm(1, [(0.42, 0.0, Z + 2.4), (0.72, -0.16, Z + 2.12), (0.74, -0.42, Z + 2.62)])
    P += arm(-1, [(-0.42, 0.0, Z + 2.4), (-0.62, -0.06, Z + 1.95), (-0.42, -0.36, Z + 1.72)])
    # the head: hood round a riveted mask with a grille mouth
    hz = Z + 2.92
    hood = []
    for i, (y, r, dz) in enumerate(((-0.27, 0.25, 0.02), (-0.2, 0.285, 0.03), (-0.05, 0.3, 0.03), (0.12, 0.27, 0.0), (0.24, 0.18, -0.05), (0.3, 0.03, -0.1))):
        hood.append([(r * math.cos(a) * 0.86, y - 0.06 * max(0, math.sin(a)) * (1 if i < 2 else 0), hz + dz + r * math.sin(a) * 1.12) for a in [TAU * k / 32 for k in range(32)]])
    hd = C.loft('hood', hood, M[b])
    C.solidify(hd, 0.03)
    P.append(hd)
    P += mask(M, (0, -0.12, hz))
    return P, 'Latveria: the statue of Doom', {'origin': (0, 0, 0)}, {}, {'dir': (0.4, -1.0, 0.12), 'zoom': 0.9}


def lat_lamp():
    M = F.Lazy()
    P = [turned(M, 'dressed', [(0, 0), (0.3, 0), (0.3, 0.12), (0.24, 0.16), (0.24, 0.4), (0.18, 0.46), (0, 0.46)], segs=8),
         turned(M, 'iron', [(0.0, 0.46), (0.12, 0.46), (0.13, 0.52), (0.07, 0.6), (0.06, 0.95), (0.09, 1.0), (0.09, 1.05), (0.05, 1.1), (0.042, 2.5), (0.07, 2.55), (0.07, 2.6), (0.036, 2.66), (0.032, 3.35), (0, 3.4)], segs=14)]
    for s in (-1, 1):
        P += [pipe(M, 'iron', [(0, 0, 2.6), (s * 0.3, 0, 2.62), (s * 0.5, 0, 2.86), (s * 0.5, 0, 3.02)], 0.018, True), pipe(M, 'iron', [(0, 0, 3.1), (s * 0.16, 0, 3.0), (s * 0.24, 0, 2.8), (s * 0.12, 0, 2.72), (s * 0.08, 0, 2.84)], 0.011, True)]
        P += lamp_head(M, (s * 0.5, 0, 3.05), 0.85)
    P.append(turned(M, 'gold', [(0, 3.36), (0.04, 3.38), (0.07, 3.46), (0.03, 3.55), (0, 3.68)], segs=12))
    return P, 'Latveria: twin street lantern', {'origin': (0, 0, 0)}, {}, {'dir': (0.3, -1.0, 0.2), 'zoom': 0.8}


def stall_frame(M, cloth):
    P = []
    for x in (-1.35, 1.35):
        for y, h in ((-0.75, 2.15), (0.75, 2.6)):
            P.append(C.tube('post', [(x, y, 0), (x + 0.01, y, h * 0.5), (x, y, h)], radius=0.045, mat=M['plank'], res=3, bevel_res=2))
        P.append(C.tube('r', [(x, -0.95, 1.93), (x, -0.1, 2.24), (x, 0.8, 2.56)], radius=0.035, mat=M['plank'], res=1, bevel_res=2, smooth_path=False))
    n = 8
    for k in range(n):   # striped awning, sagging between the poles, scalloped front
        u0, u1 = -1.55 + 3.1 * k / n, -1.55 + 3.1 * (k + 1) / n
        rows = []
        for j in range(9):
            t = j / 8
            y, z = 0.85 - 1.95 * t, 2.72 - 0.6 * t - 0.09 * math.sin(math.pi * t)
            rows.append([(u0 + (u1 - u0) * i / 4, y, z - 0.03 * math.cos((u0 + (u1 - u0) * i / 4) * math.pi / 1.55)) for i in range(5)])
        rows.append([(p[0], p[1] - 0.02, p[2] - 0.14 - 0.1 * math.sin(math.pi * i / 4)) for i, p in enumerate(rows[-1])])
        o = C.loft('awn', rows, M[cloth if k % 2 else 'cloth_white'], closed=False, uv=0.5)
        C.solidify(o, 0.008)
        P.append(o)
    for k in range(5):   # the counter's boards, tilted to the street, on trestles
        P.append(at(box(M, 'plank', (2.7, 0.2, 0.04), (0, 0, 0), 0.008, 1), (0, -0.72 + 0.21 * k, 0.84 + 0.045 * k), RX(12)))
    for x in (-1.1, 1.1):
        P += [pipe(M, 'plank', [(x, -0.75, 0), (x, -0.3, 0.86)], 0.032), pipe(M, 'plank', [(x, 0.15, 0), (x, -0.3, 0.86)], 0.032)]
    return P


def crate(M, x, y, z, w=0.55, d=0.42, h=0.2, tilt=12):
    L = [box(M, 'plank', (w, d, 0.02), (0, 0, 0.01), 0.004, 1)]
    for k in (0.06, 0.15):
        L += [box(M, 'plank', (w, 0.02, 0.07), (0, s * d / 2, k), 0.004, 1) for s in (-1, 1)] + [box(M, 'plank', (0.02, d, 0.07), (s * w / 2, 0, k), 0.004, 1) for s in (-1, 1)]
    return [at(o, (x, y, z), RX(tilt)) for o in L]


def fruit(M, m, x, y, z, w, d, r, n, R, tilt=12, sq=0.92):
    P = []
    for k in range(n):
        i, j = k % max(1, int(w / (2 * r))), k // max(1, int(w / (2 * r)))
        px, py = -w / 2 + r + 2 * r * i + R.uniform(-0.01, 0.01), -d / 2 + r + 2 * r * (j % max(1, int(d / (2 * r))))
        pz = 0.03 + r + (1.5 * r if j >= int(d / (2 * r)) else 0)
        o = C.lathe('fr', [(r * math.sin(t), -r * sq * math.cos(t)) for t in [math.pi * q / 6 for q in range(7)]], segs=9, mat=M[m])
        P.append(at(o, (x, y, z), RX(tilt) @ Matrix.Translation((px, py, pz))))
    return P


def lat_stall():
    M = F.Lazy()
    R = random.Random(3)
    P = stall_frame(M, 'canvas_g')
    for k, (m, r, n) in enumerate((('apple', 0.045, 48), ('cabbage', 0.09, 10), ('apple', 0.045, 48), ('lettuce', 0.085, 11))):
        x = -1.0 + 0.66 * k
        P += crate(M, x, -0.38, 0.93) + fruit(M, m, x, -0.38, 0.93, 0.5, 0.38, r, n, R)
    for x, y in ((-1.0, 0.45), (0.95, 0.5)):
        P += barrel(M, (x, y, 0), 0.85)
    P.append(at(C.softbox('sack', (0.5, 0.42, 0.62), radius=0.17, step=0.05, mat=M['sack'], uv=0.14), (0.0, 0.52, 0.31)))
    P.append(at(C.softbox('sack2', (0.46, 0.4, 0.5), radius=0.16, step=0.05, mat=M['sack'], uv=0.14), (0.42, 0.62, 0.25), RZ(25)))
    return P, 'Latveria: greengrocer stall', {'origin': (0, 0, 0)}, {}, {'dir': (0.45, -1.0, 0.35), 'zoom': 0.85}


def lat_stall_b():
    M = F.Lazy()
    R = random.Random(5)
    P = stall_frame(M, 'cloth_red')
    for k in range(9):   # loaves
        P.append(at(C.softbox('loaf', (0.34, 0.15, 0.12), radius=0.055, step=0.03, mat=M['loaf']), (-1.05 + 0.19 * (k % 5), -0.6 + 0.2 * (k // 5), 0.95 + 0.05 * (k // 5)), RZ(80 + R.uniform(-8, 8)) @ RX(0)))
    for x, y, r, h in ((0.25, -0.4, 0.19, 0.12), (0.7, -0.42, 0.21, 0.13), (0.72, -0.42, 0.15, 0.25), (0.28, -0.4, 0.12, 0.22)):   # wheels of cheese
        P.append(turned(M, 'cheese', [(0, h - 0.12), (r - 0.02, h - 0.12), (r, h - 0.1), (r, h - 0.02), (r - 0.02, h), (0, h)], (x, y, 0.95), RX(12), 24))
    for k in range(6):   # sausages on a rail
        x = -1.1 + 0.44 * k
        P.append(C.tube('wurst', [(x, -0.62, 2.02), (x - 0.06, -0.62, 1.82), (x + 0.01, -0.62, 1.68), (x + 0.09, -0.62, 1.82), (x + 0.02, -0.62, 2.02)], radius=0.022, mat=M['sausage'], res=6, bevel_res=3))
    P.append(pipe(M, 'iron', [(-1.35, -0.62, 2.05), (1.35, -0.62, 2.05)], 0.012))
    P += barrel(M, (-1.0, 0.5, 0), 0.9) + crate(M, 0.6, 0.5, 0, 0.7, 0.5, 0.2, 0) + crate(M, 0.62, 0.48, 0.24, 0.7, 0.5, 0.2, 0)
    return P, 'Latveria: baker and cheesemonger stall', {'origin': (0, 0, 0)}, {}, {'dir': (-0.45, -1.0, 0.35), 'zoom': 0.85}


def lat_well():
    M = F.Lazy()
    R = random.Random(8)
    P = []
    for j in range(4):   # coursed rubble ring, stone by stone
        n = 15
        for k in range(n):
            a = 360 * (k + 0.5 * (j % 2)) / n
            w = TAU * 1.12 / n * 0.97
            P.append(at(C.rbox('st', (w, 0.36 + R.uniform(-0.03, 0.03), 0.225), (0, 0, 0), M['rubble'], bev=0.03, segs=2, uv=1.3), (1.12 * math.cos(math.radians(a)), 1.12 * math.sin(math.radians(a)), 0.115 + 0.23 * j), RZ(a + 90)))
    P.append(C.lathe('cap', [(0.92, 0.9), (0.9, 0.94), (0.92, 1.02), (1.32, 1.02), (1.36, 0.98), (1.34, 0.9)], segs=30, mat=M['dressed'], cap=False))
    P.append(C.lathe('wat', [(0.98, 0.35), (0, 0.351)], segs=24, mat=M['water']))
    for s in (-1, 1):
        P += [box(M, 'oak', (0.17, 0.17, 2.0), (s * 1.12, 0, 1.95), 0.02, 1), C.tube('br', [(s * 1.08, 0, 2.3), (s * 0.7, 0, 2.75)], radius=0.05, mat=M['oak'], res=1, bevel_res=1, smooth_path=False)]
    P += [C.tube('roll', [(-1.15, 0, 1.85), (1.15, 0, 1.85)], radius=0.09, mat=M['plank'], res=1, bevel_res=3, smooth_path=False), pipe(M, 'iron', [(1.1, 0, 1.85), (1.42, 0, 1.85), (1.42, 0, 1.55), (1.62, 0, 1.55)], 0.018), pipe(M, 'rope', [(0, -0.09, 1.85), (0, -0.09, 1.36)], 0.014)]
    P += [C.tube('coil', [(-0.12 + 0.03 * k + 0.0075 * j, 0.1 * math.cos(j * TAU / 4), 1.85 + 0.1 * math.sin(j * TAU / 4)) for k in range(8) for j in range(4)], radius=0.013, mat=M['rope'], res=3, bevel_res=1)]
    P.append(turned(M, 'plank', [(0, 1.05), (0.13, 1.05), (0.16, 1.32), (0.14, 1.32), (0.12, 1.08)], (0, -0.09, 0), segs=14))
    P.append(at(C.lathe('hoop', [(0.142, 0.1), (0.155, 0.1), (0.158, 0.13), (0.145, 0.13)], segs=14, mat=M['iron'], cap=False), (0, -0.09, 1.05)))
    P.append(roof_side(M, 'tile', (-1.55, -1.05, 2.72), (1.55, -1.05, 2.72), (1.55, 0, 3.7), (-1.55, 0, 3.7), step=0.2, thick=0.03, tooth=0.05))
    P.append(roof_side(M, 'tile', (1.55, 1.05, 2.72), (-1.55, 1.05, 2.72), (-1.55, 0, 3.7), (1.55, 0, 3.7), step=0.2, thick=0.03, tooth=0.05))
    P += ridge(M, 'tile', (-1.55, 0, 3.71), (1.55, 0, 3.71), 0.09, 0.3)
    P.append(mesh(M, 'oak', [[(-1.5, -1.0, 2.73), (-1.5, 0, 3.68), (1.5, 0, 3.68), (1.5, -1.0, 2.73)], [(1.5, 1.0, 2.73), (1.5, 0, 3.68), (-1.5, 0, 3.68), (-1.5, 1.0, 2.73)]], 1.0))
    for x in (-1.12, 1.12):
        P += [at(box(M, 'oak', (0.12, 1.45, 0.14), (0, 0, 0), 0.015, 1), (x, s * 0.52, 3.05), RX(-s * 43)) for s in (-1, 1)]
    return P, 'Latveria: castle courtyard well', {'origin': (0, 0, 0)}, {}, {'dir': (0.5, -1.0, 0.35), 'zoom': 0.9}


def lat_cart():
    """A two-wheeled hay cart, standing on its prop."""
    M = F.Lazy()
    R = random.Random(9)
    P = []
    for s in (-1, 1):
        ws = [C.lathe('rim', [(0.52, -0.045), (0.6, -0.045), (0.6, 0.045), (0.52, 0.045), (0.52, -0.045)], segs=28, mat=M['plank'], cap=False, smooth=False), C.lathe('tyre', [(0.6, -0.05), (0.615, -0.045), (0.615, 0.045), (0.6, 0.05)], segs=28, mat=M['iron'], cap=False), C.lathe('hub', [(0, -0.14), (0.07, -0.13), (0.1, 0), (0.07, 0.13), (0, 0.14)], segs=14, mat=M['oak'])]
        for k in range(10):
            a = TAU * k / 10
            ws.append(C.tube('sp', [(0.08 * math.cos(a), 0.08 * math.sin(a), 0), (0.54 * math.cos(a), 0.54 * math.sin(a), 0)], radius=0.022, mat=M['plank'], res=1, bevel_res=1, smooth_path=False))
        P += [at(o, (s * 0.78, 0, 0.615), RY(90)) for o in ws]
    P.append(pipe(M, 'oak', [(-0.8, 0, 0.615), (0.8, 0, 0.615)], 0.04))
    for k in range(6):
        P.append(box(M, 'plank', (0.2, 2.2, 0.035), (-0.53 + 0.212 * k, 0.1, 0.76), 0.008, 1))
    for s in (-1, 1):
        P.append(pipe(M, 'oak', [(s * 0.5, 1.2, 0.72), (s * 0.5, -1.2, 0.7), (s * 0.34, -2.5, 0.78)], 0.045, True))
        for z in (0.95, 1.2):
            P.append(at(box(M, 'plank', (0.03, 2.2, 0.13), (0, 0, 0), 0.008, 1), (s * (0.62 + (z - 0.78) * 0.25), 0.1, z), RY(s * 14)))
        for y in (-0.9, 0.1, 1.1):
            P.append(at(box(M, 'oak', (0.05, 0.06, 0.62), (0, 0, 0), 0.008, 1), (s * 0.68, y, 1.04), RY(s * 14)))
    P.append(pipe(M, 'oak', [(0, -1.35, 0.7), (0, -1.45, 0.0)], 0.035))
    hay = C.loft('hay', [[((0.62 + 0.05 * math.sin(k * 2.3 + i)) * f * math.cos(TAU * k / 28), 0.1 + (1.05 + 0.06 * math.sin(k * 3.1 + i * 2)) * f * math.sin(TAU * k / 28), z + 0.03 * math.sin(k * 5.1)) for k in range(28)] for i, (f, z) in enumerate(((0.98, 0.8), (1.06, 1.1), (1.0, 1.4), (0.75, 1.65), (0.35, 1.8)))], M['hay_d'], cap_end=True)
    P.append(hay)
    for k in range(1700):
        a, t = R.random() * TAU, R.random()
        r = 1.02 * (1 - 0.6 * t ** 2.2)
        p = Vector((0.63 * r * math.cos(a), 0.1 + 1.08 * r * math.sin(a), 1.0 + 0.72 * t))
        d = Vector((math.cos(a) * 0.5 + R.uniform(-0.8, 0.8), math.sin(a) * 0.5 + R.uniform(-0.8, 0.8), R.uniform(-0.7, 0.5))).normalized() * R.uniform(0.14, 0.34)
        s = d.cross(Vector((0, 0, 1))).normalized() * 0.009
        q = [tuple(p - s), tuple(p + s), tuple(p + d)]
        P.append(mesh(M, 'hay' if k % 3 else 'hay_d', [q, q[::-1]], 1.0, 'straw'))
    return P, 'Latveria: hay cart', {'origin': (0, 0, 0)}, {}, {'dir': (0.8, -1.0, 0.45), 'zoom': 0.85}


def lat_barrels():
    M = F.Lazy()
    P = barrel(M, (-0.42, 0.1, 0)) + barrel(M, (0.38, 0.16, 0), 1.05) + barrel(M, (0.0, -0.55, 0), 0.8)
    P += crate(M, 1.15, 0.1, 0, 0.75, 0.6, 0.2, 0) + crate(M, 1.12, 0.12, 0.24, 0.75, 0.6, 0.2, 0)
    P.append(at(C.softbox('sack', (0.5, 0.42, 0.6), radius=0.17, step=0.05, mat=M['sack'], uv=0.14), (1.1, -0.55, 0.3), RZ(20)))
    return P, 'Latveria: barrels and crates', {'origin': (0, 0, 0)}, {}, {'dir': (0.4, -1.0, 0.45), 'zoom': 0.85}


def rock(M, seed, size, cuts=15):
    """A boulder: a ball split along random planes (how granite breaks), then worn and pitted."""
    import bmesh
    from mathutils import noise
    R = random.Random(seed)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=5, radius=1.0)
    planes = []
    for _ in range(cuts):
        n = Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0.15, 0.8))).normalized()
        planes.append((n, R.uniform(0.60, 0.86)))
    off = Vector((seed * 3.1, seed * 1.7, 0))
    for v in bm.verts:
        p = v.co.copy()
        for _ in range(2):
            for n, d in planes:
                e = p.dot(n) - d
                if e > 0:
                    p -= n * e * 0.96
        q = p.normalized()
        p += q * (0.055 * noise.noise(p * 2.2 + off) + 0.035 * noise.noise(p * 5 + off) + 0.014 * noise.noise(p * 13 + off))
        crack = abs(noise.noise(p * 1.7 + off * 2))
        p -= q * 0.05 * max(0, 1 - crack / 0.05)
        v.co = Vector((p.x * size[0], p.y * size[1], (p.z + 0.62) * size[2]))
    vs = [tuple(v.co) for v in bm.verts]
    fs = [tuple(v.index for v in f.verts) for f in bm.faces]
    bm.free()
    o = C.mesh_obj('rock', vs, fs, M['rock'])
    C.uv_box(o, 1.6)
    C.set_smooth(o, True)
    return [o]


def lat_rock():
    M = F.Lazy()
    return rock(M, 4, (1.6, 1.25, 1.35)), 'Latveria: castle crag boulder', {'origin': (0, 0, 0)}, {}, {'dir': (0.5, -1.0, 0.35), 'zoom': 0.9}


def lat_rock_b():
    M = F.Lazy()
    return rock(M, 9, (1.35, 1.2, 2.0), 12), 'Latveria: tall castle crag boulder', {'origin': (0, 0, 0)}, {}, {'dir': (0.5, -1.0, 0.35), 'zoom': 0.9}


BUILDERS = {k: v for k, v in globals().items() if k.startswith('lat_') and callable(v)}
if __name__ == '__main__':
    C.run(BUILDERS)
