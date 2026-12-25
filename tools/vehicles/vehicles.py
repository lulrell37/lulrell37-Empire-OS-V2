"""Empire City's traffic: real modelled vehicles (Blender, headless), replacing the box cars in people.js.

    blender -b -t 2 --python tools/vehicles/vehicles.py -- [sedan suv taxi police pickup van bus | all]

Each vehicle is one lofted body (cross-sections along its length: sill, flank, shoulder, hood / belt line, tumblehome up to the
roof), so the shape flows like a car's instead of reading as boxes. Then:
  - the cabin faces become glass by where they are (windscreen, side windows between the pillars, back light), inset 1.5 cm with
    a black rubber surround, so windows sit in the body like the real thing;
  - wheel arches cut out of the body (exact boolean) with black liners; tyres lathed from a real sidewall profile with a tread
    band, multi-spoke alloy rims, brake discs and calipers behind them;
  - headlights and taillights as lensed units set into the corners, a grille with slats, bumpers and side skirts in textured
    black plastic, door shut lines cut 4 mm into the paint, door handles, wing mirrors, licence plates, an exhaust tip;
  - taxi: yellow paint and a roof sign; police: two-tone livery and a light bar; pickup: an open bed; van: high roof, sliding door
    line; bus: long, square-ish, a window band, doors, destination board.
Paint is `paint_body` (near white, clear coat): the game tints each car. Frame: front at -Y (glTF +Z, the game's forward),
wheels on z=0, centred. Output: assets/models/vehicles/<id>.glb + _lod.glb + catalog.json; previews out/vehicles/<id>.png.
"""
import os
import sys
import math
import json

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'interiors'))
import bpy
import bmesh
import numpy as np
from mathutils import Vector, Matrix
import common as C

ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
C.OUT_DIR = os.path.join(ROOT, 'assets', 'models', 'vehicles')
C.CATALOG = os.path.join(C.OUT_DIR, 'catalog.json')
C.PREVIEW_DIR = os.path.join(ROOT, 'scratch', 'office-look3', 'out', 'vehicles')
os.makedirs(C.OUT_DIR, exist_ok=True)
os.makedirs(C.PREVIEW_DIR, exist_ok=True)
TAU = math.pi * 2


def mats():
    M = {}
    M['paint'] = C.pbr('paint_body', color=(0.86, 0.86, 0.86), rough=0.22, metal=0.35, coat=1.0, rough_tex=False, normal_tex=False)
    M['paint2'] = C.pbr('paint_accent', color=(0.9, 0.9, 0.9), rough=0.22, metal=0.2, coat=1.0, rough_tex=False, normal_tex=False)
    M['glass'] = C.pbr('glass_car', color=(0.035, 0.045, 0.055), rough=0.04, metal=0.5, coat=1.0, rough_tex=False, normal_tex=False)
    M['rubber'] = C.pbr('rubber_trim', color=(0.018, 0.018, 0.02), rough=0.7, rough_tex=False, normal_tex=False)
    M['plastic'] = C.pbr('plastic_black', asset='Concrete034', tint=(0.05, 0.05, 0.055), rough=0.55, normal=0.25, contrast=0.4)
    M['tyre'] = C.pbr('tyre', color=(0.035, 0.035, 0.037), rough=0.82, rough_tex=False, normal_tex=False)
    M['rim'] = C.pbr('rim_alloy', color=(0.72, 0.73, 0.75), rough=0.22, metal=1.0, rough_tex=False, normal_tex=False)
    M['disc'] = C.pbr('brake_disc', asset='Metal032', tint=(0.42, 0.42, 0.43), rough=0.5, metal=1.0, normal=0.6)
    M['caliper'] = C.pbr('caliper', color=(0.6, 0.06, 0.05), rough=0.35, metal=0.2, rough_tex=False, normal_tex=False)
    M['chrome'] = C.pbr('chrome', color=(0.9, 0.9, 0.92), rough=0.06, metal=1.0, rough_tex=False, normal_tex=False)
    M['head'] = C.pbr('lamp_head', color=(0.92, 0.94, 0.96), rough=0.05, metal=0.6, emit=(1.0, 0.97, 0.88), emit_strength=0.2, rough_tex=False, normal_tex=False)
    M['tail'] = C.pbr('lamp_tail', color=(0.55, 0.02, 0.02), rough=0.08, metal=0.1, emit=(1.0, 0.05, 0.03), emit_strength=0.4, rough_tex=False, normal_tex=False)
    M['amber'] = C.pbr('lamp_amber', color=(0.95, 0.45, 0.05), rough=0.1, emit=(1.0, 0.5, 0.05), emit_strength=0.2, rough_tex=False, normal_tex=False)
    M['plate'] = C.pbr('plate', color=(0.93, 0.93, 0.9), rough=0.4, rough_tex=False, normal_tex=False)
    M['under'] = C.pbr('underbody', color=(0.03, 0.03, 0.03), rough=0.9, rough_tex=False, normal_tex=False)
    M['red'] = C.pbr('lightbar_red', color=(0.7, 0.02, 0.02), rough=0.1, emit=(1, 0.02, 0.02), emit_strength=0.5, rough_tex=False, normal_tex=False)
    M['blue'] = C.pbr('lightbar_blue', color=(0.02, 0.1, 0.8), rough=0.1, emit=(0.05, 0.2, 1), emit_strength=0.5, rough_tex=False, normal_tex=False)
    M['taxisign'] = C.pbr('taxi_sign', color=(0.98, 0.95, 0.85), rough=0.3, emit=(1, 0.95, 0.75), emit_strength=0.3, rough_tex=False, normal_tex=False)
    flat = dict(rough_tex=False, normal_tex=False)
    M['doorglass'] = C.pbr('glass_door', color=(.10, .13, .14), rough=.04, coat=1.0, alpha=.40, **flat)
    M['pole'] = C.pbr('bus_pole', color=(.86, .62, .06), rough=.35, coat=.4, **flat)
    M['seat'] = C.pbr('bus_seat', color=(.04, .12, .24), rough=.82, **flat)
    M['floor'] = C.pbr('bus_floor', color=(.10, .105, .11), rough=.8, **flat)
    M['lining'] = C.pbr('bus_lining', color=(.62, .62, .59), rough=.6, emit=(1, .93, .80), emit_strength=.10, **flat)
    M['ceil'] = C.pbr('bus_ceiling', color=(1, .97, .9), rough=.4, emit=(1, .93, .80), emit_strength=1.6, **flat)
    M['advert'] = C.pbr('bus_advert', color=(.55, .42, .26), rough=.5, emit=(1, .82, .55), emit_strength=.15, **flat)
    M['band'] = C.pbr('bus_band', color=(.012, .145, .17), rough=.28, coat=1.0, **flat)
    M['line'] = C.pbr('bus_line', color=(.86, .42, .05), rough=.3, coat=1.0, **flat)
    M['shell'] = C.pbr('bus_shell', color=(.74, .74, .71), rough=.55, **flat)
    M['led'] = C.pbr('bus_led', color=(1, .55, .10), rough=.5, emit=(1, .50, .07), emit_strength=2.2, **flat)
    M['bed'] = C.pbr('bed_liner', asset='Concrete034', tint=(0.06, 0.06, 0.065), rough=0.85, normal=0.8, contrast=0.5)
    return M


def curve(pts):
    """Smooth piecewise curve through [(u, v)] (monotone cubic, so no overshoot): returns f(u)."""
    us = np.array([p[0] for p in pts], float)
    vs = np.array([p[1] for p in pts], float)
    d = np.diff(vs) / np.maximum(np.diff(us), 1e-9)
    m = np.zeros_like(vs)
    m[1:-1] = np.where(d[:-1] * d[1:] > 0, (d[:-1] + d[1:]) / 2, 0)
    m[0], m[-1] = d[0], d[-1]
    for k in range(len(d)):        # Fritsch-Carlson: keep each piece monotone (no overshoot at a sharp drop)
        if d[k] == 0:
            m[k] = m[k + 1] = 0
            continue
        a, b = m[k] / d[k], m[k + 1] / d[k]
        if a < 0:
            m[k] = 0
            a = 0
        if b < 0:
            m[k + 1] = 0
            b = 0
        r = a * a + b * b
        if r > 9:
            t = 3 / math.sqrt(r)
            m[k], m[k + 1] = t * a * d[k], t * b * d[k]

    def f(u):
        u = min(max(u, us[0]), us[-1])
        i = min(int(np.searchsorted(us, u, side='right') - 1), len(us) - 2)
        h = us[i + 1] - us[i]
        t = (u - us[i]) / h
        h00, h10, h01, h11 = 2 * t ** 3 - 3 * t ** 2 + 1, t ** 3 - 2 * t ** 2 + t, -2 * t ** 3 + 3 * t ** 2, t ** 3 - t ** 2
        return h00 * vs[i] + h10 * h * m[i] + h01 * vs[i + 1] + h11 * h * m[i + 1]
    return f


def arc(cx, cz, r, a0, a1, n):
    return [(cx + r * math.cos(a0 + (a1 - a0) * i / (n - 1)), cz + r * math.sin(a0 + (a1 - a0) * i / (n - 1))) for i in range(n)]


def section(w, zb, z1, z2, wr, crown=0.025):
    """Right half of one cross-section, bottom centre -> roof centre, a fixed number of points (x >= 0, z)."""
    h = max(z2 - z1, 0.0)
    rb = min(0.13, (z1 - zb) * 0.35)                       # lower corner
    rs = min(0.07, (z1 - zb) * 0.25)                       # shoulder
    wb = w - rs * 0.6                                      # belt line, just inside the shoulder
    rr = min(0.11, h * 0.45 + 0.02)                        # roof corner
    pts = [(0.0, zb), (w * 0.35, zb), (w * 0.7, zb)]
    pts += arc(w - rb, zb + rb, rb, -math.pi / 2, 0, 4)[1:]
    side = [(w, zb + rb + (z1 - rs - zb - rb) * t) for t in (0.33, 0.66)]
    pts += [(w - 0.012 * math.sin(math.pi * t), z) for (x, z), t in zip(side, (0.33, 0.66))]   # the flank's slight hollow
    pts += arc(w - rs, z1 - rs, rs, 0, math.pi / 2 * 0.9, 4)
    # greenhouse: belt -> tumblehome -> roof corner -> roof (collapses onto the hood / trunk where there is no cabin)
    for t in (0.0, 0.33, 0.66, 1.0):
        pts.append((wb + (wr - wb) * t, z1 + (h - rr) * t + 0.004))
    ar = arc(wr - rr, z1 + h - rr, rr, 0, math.pi / 2, 4)[1:]
    pts += [(x, z) for x, z in ar]
    for t in (0.33, 0.66):
        x = (wr - rr) * (1 - t)
        pts.append((x, z1 + h))
    pts.append((0.0, z1 + h))
    # crown on the top surfaces
    out = []
    top = z1 + h
    for x, z in pts:
        if z >= top - 1e-6 or (h < 0.02 and z >= z1 - 1e-6):
            z += crown * (1 - (x / max(wr, w)) ** 2)
        out.append((x, z))
    return out


def ring(y, sec):
    right = [(x, y, z) for x, z in sec]
    left = [(-x, y, z) for x, z in reversed(sec[1:-1])]
    return right + left


def body(nm, P, M, stations=72):
    """Loft the body along y (front at -L/2). P: length, and curves over u (0 front .. 1 rear): w, zb, z1, z2, wr."""
    L = P['L']
    rings, info = [], []
    for i in range(stations):
        u = 0.5 - 0.5 * math.cos(math.pi * i / (stations - 1))        # denser at the ends, where the shape turns
        y = -L / 2 + u * L
        w, zb, z1 = P['w'](u), P['zb'](u), P['z1'](u)
        z2 = max(z1, P['z2'](u))
        wr = min(P['wr'](u), w - 0.04)
        sec = section(w, zb, z1, z2, wr)
        # pinch the very ends closed so the nose and tail are rounded, not cut off
        if i == 0 or i == stations - 1:
            sec = [(x * 0.82, zb + (z - zb) * 0.96) for x, z in sec]
        rings.append(ring(y, sec))
        info.append((u, z1, z2))
    ob = C.loft(nm, rings, M['paint'], cap_start=True, cap_end=True, smooth=True)
    C.smooth_by_angle(ob, 40)
    return ob, info


def glass_faces(ob, P, M):
    """Make the cabin's window faces glass, inset with a rubber surround; pillars stay paint."""
    me = ob.data
    if 'glass_car' not in [m.name for m in me.materials]:
        me.materials.append(M['glass'])
        me.materials.append(M['rubber'])
    gi = [m.name for m in me.materials].index('glass_car')
    ri = [m.name for m in me.materials].index('rubber_trim')
    L = P['L']
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.faces.ensure_lookup_table()
    sel = []
    for f in bm.faces:
        c = f.calc_center_median()
        n = f.normal
        u = (c.y + L / 2) / L
        z1, z2 = P['z1'](u), max(P['z1'](u), P['z2'](u))
        side = abs(n.x) > 0.55
        if side:
            if z2 - z1 < 0.12 or c.z < z1 + 0.045 or c.z > z2 - 0.045 or n.z > 0.85:
                continue
            if any(a <= u <= b for a, b in P['pillars']):
                continue
            if u < P['glass'][0] or u > P['glass'][1]:
                continue
        else:
            # windscreen / back light: by where they sit along the car (their faces are the top of their rings)
            if not any(a <= u <= b for a, b in P['screens']) or n.z > 0.97:
                continue
            if abs(c.x) > P['wr'](u) * P.get('screen_w', 0.86) or c.z < z1 + 0.035:
                continue
        sel.append(f)
    if sel:
        r = bmesh.ops.inset_region(bm, faces=sel, thickness=0.022, depth=0.0, use_even_offset=True)
        for f in r['faces']:
            f.material_index = ri
        for f in sel:
            f.material_index = gi
        moved = set()
        for f in sel:
            for v in f.verts:
                if v not in moved:
                    moved.add(v)
        for v in moved:
            nrm = sum((f.normal for f in v.link_faces if f in sel), Vector()) .normalized()
            v.co -= nrm * 0.014
    bm.to_mesh(me)
    bm.free()


def cutters_arches(P):
    cs = []
    for wy in P['wheels_y']:
        c = C.lathe('arch', [(0.0, -1.2), (P['arch_r'], -1.2), (P['arch_r'], 1.2), (0.0, 1.2)], segs=40)
        c.rotation_euler = (0, math.pi / 2, 0)
        c.location = (0, wy, P['wheel_r'] + P.get('ride', 0.0))
        C.apply_xform(c)
        cs.append(c)
    return C.join(cs, 'arches')


def arch_liners(P, M):
    out = []
    for wy in P['wheels_y']:
        for sx in (-1, 1):
            prof = []
            r = P['arch_r'] - 0.01
            for i in range(25):
                a = math.pi * i / 24
                prof.append((wy + r * math.cos(a), P['wheel_r'] + P.get('ride', 0.0) + r * math.sin(a)))
            # a curved liner: the arch outline swept inward 0.3 m
            vs, fs = [], []
            x0, x1 = sx * (P['w'](0.5) - 0.02), sx * (P['w'](0.5) - 0.34)
            for (y, z) in prof:
                vs += [(x0, y, z), (x1, y, z)]
            for i in range(len(prof) - 1):
                a = i * 2
                fs.append((a, a + 2, a + 3, a + 1) if sx > 0 else (a, a + 1, a + 3, a + 2))
            o = C.mesh_obj('liner', vs, fs, M['plastic'])
            C.solidify(o, 0.01)
            out.append(o)
    return out


def wheel(P, M, x, y, rim_style=5):
    """Built around the Z axis (outer face toward -Z), then turned so the axle is X with the face outward."""
    r, wdt = P['wheel_r'], P['tyre_w']
    rr = r * 0.68                       # rim radius
    zc = r + P.get('ride', 0.0)
    h = wdt / 2
    # tyre: bead, bulging sidewall, rounded shoulder, flat tread band
    prof = [(rr - 0.01, -h + 0.02), (rr + 0.02, -h), (r - 0.05, -h - 0.008), (r - 0.012, -h + 0.018), (r, -h + 0.05),
            (r, h - 0.05), (r - 0.012, h - 0.018), (r - 0.05, h + 0.008), (rr + 0.02, h), (rr - 0.01, h - 0.02)]
    parts = [C.lathe('tyre', prof, segs=64, mat=M['tyre'], cap=False)]
    # tread: shallow circumferential grooves as dark rings proud of nothing (cut into the band)
    for zz in (-h * 0.45, 0.0, h * 0.45):
        parts.append(C.lathe('groove', [(r - 0.008, zz - 0.006), (r + 0.0005, zz - 0.006), (r + 0.0005, zz + 0.006), (r - 0.008, zz + 0.006)],
                             segs=64, mat=M['under'], cap=False))
    # rim barrel with its lip
    face = -h + 0.045
    rp = [(rr - 0.004, -h + 0.03), (rr + 0.014, -h + 0.03), (rr + 0.014, -h + 0.05), (rr - 0.012, -h + 0.06),
          (rr - 0.02, h - 0.02), (rr - 0.005, h - 0.005), (rr - 0.02, h)]
    parts.append(C.lathe('barrel', rp, segs=56, mat=M['rim'], cap=False))
    parts.append(C.lathe('hub', [(0.0, face - 0.03), (0.07, face - 0.03), (0.085, face - 0.015), (0.085, face + 0.03), (0.0, face + 0.03)],
                         segs=36, mat=M['rim']))
    parts.append(C.lathe('cap', [(0.0, face - 0.04), (0.034, face - 0.038), (0.04, face - 0.03), (0.0, face - 0.03)], segs=28, mat=M['chrome']))
    ln = rr - 0.09
    for k in range(rim_style):
        a = TAU * k / rim_style
        for da in (-0.11, 0.11):          # twin spokes, splaying toward the lip
            sp = C.rbox('spoke', (ln, 0.032, 0.026), (0, 0, 0), M['rim'], bev=0.008, segs=2)
            sp = C.apply_mods(sp)
            sp.data.transform(Matrix.Translation((ln / 2 + 0.075, 0, face - 0.01)))
            sp.data.transform(Matrix.Rotation(a + da, 4, 'Z'))
            parts.append(sp)
        nut = C.lathe('nut', [(0.0, face - 0.045), (0.011, face - 0.045), (0.011, face - 0.028), (0.0, face - 0.026)], segs=6, mat=M['chrome'])
        nut.data.transform(Matrix.Translation((0.052 * math.cos(a + math.pi / rim_style), 0.052 * math.sin(a + math.pi / rim_style), 0)))
        parts.append(nut)
    # brake disc and caliper behind the spokes
    parts.append(C.lathe('disc', [(0.07, 0.015), (rr - 0.05, 0.015), (rr - 0.05, 0.04), (0.07, 0.04)], segs=48, mat=M['disc']))
    cal = C.rbox('caliper', (0.1, 0.13, 0.05), (rr - 0.085, 0, 0.005), M['caliper'], bev=0.014, segs=2)
    cal = C.apply_mods(cal)
    cal.data.transform(Matrix.Rotation(0.5, 4, 'Z'))
    parts.append(cal)
    w = C.join([C.apply_mods(o) for o in parts], 'wheel')
    w.data.transform(Matrix.Rotation(-math.pi / 2 if x > 0 else math.pi / 2, 4, 'Y'))
    w.data.transform(Matrix.Translation((x, y, zc)))
    w.data.update()
    return w


def cutter_box(x0, x1, y0, y1, z0, z1):
    return C.rbox('cut', (x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), None, bev=0.0)


def lamp(nm, M, mat, size, loc, rot=0.0, housing=True):
    """A lamp unit: a lens with a chrome reflector rim, set into the body."""
    w, d, h = size
    parts = [C.rbox(nm, (w, d, h), (0, 0, 0), M[mat], bev=min(h, w) * 0.3, segs=3)]
    if mat == 'head':   # projector and reflector inside the lens: a dark bezel, a chrome bowl, a lens ring
        parts.append(C.rbox(nm + '_bezel', (w * 0.96, d * 0.5, h * 0.8), (0, -d * 0.28, 0), M['rubber'], bev=min(h, w) * 0.25, segs=2))
        for k, fx in enumerate((-0.25, 0.22)):
            pr = C.lathe(nm + '_proj', [(0.0, 0.0), (h * 0.3, 0.0), (h * 0.34, 0.01), (h * 0.3, 0.02), (0.0, 0.022)], segs=24, mat=M['chrome'])
            pr.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
            pr.data.transform(Matrix.Translation((fx * w, -d * 0.53 - 0.02, 0)))
            parts.append(pr)
        parts.append(C.rbox(nm + '_drl', (w * 0.9, 0.01, 0.012), (0, -d * 0.53 - 0.004, -h * 0.4), M['head'], bev=0.004))
    if housing:
        parts.append(C.rbox(nm + '_rim', (w + 0.012, d * 0.6, h + 0.012), (0, d * 0.35, 0), M['rubber'], bev=min(h, w) * 0.3, segs=2))
    o = C.join([C.apply_mods(p) for p in parts], nm)
    o.data.transform(Matrix.Rotation(rot, 4, 'Z'))
    o.data.transform(Matrix.Translation(loc))
    o.data.update()
    return o


def round_lamp(M, r, loc):
    """A round sealed-beam headlamp: chrome bezel, domed lens with a reflector behind it, facing -Y."""
    parts = [C.lathe('bezel', [(r * 0.9, 0.0), (r + 0.018, 0.0), (r + 0.02, -0.02), (r * 0.95, -0.03), (r * 0.9, -0.02)], segs=40, mat=M['chrome'], cap=False),
             C.lathe('lens', [(0.0, -0.035), (r * 0.5, -0.032), (r * 0.9, -0.022), (r * 0.92, 0.0), (0.0, 0.0)], segs=40, mat=M['head']),
             C.lathe('bowl', [(0.0, 0.03), (r * 0.9, 0.0), (r * 0.9, 0.005), (0.0, 0.035)], segs=32, mat=M['chrome'])]
    o = C.join([C.apply_mods(p) for p in parts], 'roundlamp')
    o.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'X'))
    o.data.transform(Matrix.Translation(loc))
    o.data.update()
    return o


def shut_lines(ob, P):
    """Door and panel shut lines: 4 mm deep grooves cut into the flanks."""
    cs = []
    zlo, zhi = P['zb'](0.5) + 0.12, P['z1'](0.5) - 0.02
    W = P['w'](0.5) + 0.1
    for u in P['doors']:
        y = -P['L'] / 2 + u * P['L']
        w = P['w']((y + P['L'] / 2) / P['L'])
        cs.append(cutter_box(w - 0.004, W, y - 0.003, y + 0.003, zlo, zhi))
        cs.append(cutter_box(-W, -(w - 0.004), y - 0.003, y + 0.003, zlo, zhi))
    if not cs:
        return ob
    return C.boolean(ob, C.join(cs, 'shuts'))


def hitter(ob):
    """Ray casts onto the finished body, so every detail sits on its real surface (the nose and tail are rounded)."""
    from mathutils.bvhtree import BVHTree
    bvh = BVHTree.FromObject(ob, bpy.context.evaluated_depsgraph_get())

    def hit(o, d):
        loc, n, _, _ = bvh.ray_cast(Vector(o), Vector(d).normalized(), 10.0)
        return (loc, n) if loc is not None else (None, None)
    return hit


def on(hit, o, d, depth, proud=0.012):
    """Centre for a part of `depth` along the ray: its outer face stands `proud` off the surface."""
    loc, n = hit(o, d)
    if loc is None:
        return None, None
    dv = Vector(d).normalized()
    return loc + dv * (depth / 2 - proud), n


def details(P, M, kind, hit):
    """Lights, grille, bumpers, skirts, mirrors, handles, plates, exhaust: each placed on the body surface by ray cast."""
    L, out = P['L'], []
    fy, ry = -L / 2, L / 2
    w0, w1 = P['w'](0.04), P['w'](0.96)
    zh = P['z1'](0.04) - 0.07
    zt = P['z1'](0.96) - 0.09
    hw = P.get('head', (0.42, 0.07, 0.12))
    tw = P.get('tail', (0.3, 0.06, 0.13))
    for sx in (-1, 1):
        x = sx * (w0 - hw[0] / 2 - 0.03)
        c, n = on(hit, (x, fy - 2, zh), (0, 1, 0), hw[1])
        if c and P.get('round_head'):   # classic round headlamps in chrome bezels (one or two a side)
            k = P['round_head']
            for j in range(k):
                xx = sx * (w0 - 0.13 - j * 0.2)
                cj, _ = on(hit, (xx, fy - 2, zh), (0, 1, 0), 0.05)
                if cj:
                    out.append(round_lamp(M, 0.085 if k == 2 else 0.1, cj))
        elif c:
            out.append(lamp('head', M, 'head', hw, c, rot=max(-0.45, min(0.45, math.atan2(n.x, -n.y)))))
            ci, ni = on(hit, (sx * (w0 - 0.04), fy - 2, zh - 0.1), (0, 1, 0), 0.04)
            if ci:
                out.append(lamp('ind', M, 'amber', (0.08, 0.04, 0.035), ci, rot=max(-0.45, min(0.45, math.atan2(ni.x, -ni.y)))))
        x = sx * (w1 - tw[0] / 2 - 0.03)
        c, n = on(hit, (x, ry + 2, zt), (0, -1, 0), tw[1])
        if c:
            out.append(lamp('tail', M, 'tail', tw, c, rot=max(-0.45, min(0.45, math.atan2(-n.x, n.y)))))
        # side repeater on the front wing
        cr, nr = on(hit, (sx * 3, fy + 0.14 * L, P['z1'](0.14) - 0.12), (-sx, 0, 0), 0.02, proud=0.006)
        if cr:
            out.append(lamp('rep', M, 'amber', (0.016, 0.06, 0.025), cr, housing=False))
        # wing mirror on an arm at the base of the A pillar
        ua = P['glass'][0] + 0.015
        my, mz = -L / 2 + ua * L, P['z1'](ua) + 0.07
        loc, _ = hit((sx * 3, my, mz - 0.04), (-sx, 0, 0))
        mw = abs(loc.x) if loc else P['w'](ua)
        out.append(C.rbox('marm', (0.1, 0.05, 0.04), (sx * (mw + 0.03), my + 0.02, mz), M['plastic'], bev=0.012, segs=2))
        out.append(C.softbox('mirror', (0.11, 0.21, 0.14), radius=0.045, step=0.02, mat=M['paint'], loc=(sx * (mw + 0.1), my + 0.03, mz + 0.03)))
        out.append(C.rbox('mglass', (0.006, 0.18, 0.11), (sx * (mw + 0.042), my + 0.035, mz + 0.03), M['chrome'], bev=0.003))
        # door handles, set onto the flank
        for u in P['handles']:
            y = -L / 2 + u * L
            c, _ = on(hit, (sx * 3, y, P['z1'](u) - 0.11), (-sx, 0, 0), 0.03, proud=0.018)
            if c:
                out.append(C.rbox('handle', (0.03, 0.17, 0.035), c, M['chrome'], bev=0.012, segs=3))
        # side skirt between the arches
        y0, y1 = P['wheels_y'][0] + P['arch_r'] + 0.02, P['wheels_y'][-1] - P['arch_r'] - 0.02
        loc, _ = hit((sx * 3, (y0 + y1) / 2, P['zb'](0.5) + 0.06), (-sx, 0, 0))
        xs = abs(loc.x) if loc else P['w'](0.5)
        out.append(C.rbox('skirt', (0.05, y1 - y0, 0.11), (sx * (xs + 0.005), (y0 + y1) / 2, P['zb'](0.5) + 0.05), M['plastic'], bev=0.018, segs=2))
    # grille with chrome slats, on the nose
    gw, gh = P.get('grille', (0.8, 0.22))
    gz = zh - 0.06
    c, n = on(hit, (0, fy - 2, gz), (0, 1, 0), 0.06, proud=0.01)
    if c:
        out.append(C.rbox('grille', (gw, 0.06, gh), c, M['rubber'], bev=0.022, segs=3))
        k = max(3, int(gh / 0.045))
        for i in range(k):
            out.append(C.rbox('slat', (gw - 0.05, 0.02, 0.012), (0, c.y - 0.03, gz - gh / 2 + 0.035 + i * (gh - 0.07) / (k - 1)), M['chrome'], bev=0.005))
    # lower intake, rear diffuser, plates
    zi = P['zb'](0.03) + 0.1
    c, _ = on(hit, (0, fy - 2, zi), (0, 1, 0), 0.08)
    if c:
        out.append(C.rbox('intake', (w0 * 1.25, 0.08, 0.1), c, M['plastic'], bev=0.03, segs=3))
    c, _ = on(hit, (0, fy - 2, zi + 0.12), (0, 1, 0), 0.012, proud=0.008)
    if c:
        out.append(C.rbox('plate_f', (0.52, 0.012, 0.115), c, M['plate'], bev=0.006))
    zd = P['zb'](0.97) + 0.1
    c, _ = on(hit, (0, ry + 2, zd), (0, -1, 0), 0.08)
    if c:
        out.append(C.rbox('rdiff', (w1 * 1.4, 0.08, 0.12), c, M['plastic'], bev=0.03, segs=3))
    c, _ = on(hit, (0, ry + 2, zt - 0.16), (0, -1, 0), 0.012, proud=0.008)
    if c:
        out.append(C.rbox('plate_r', (0.31, 0.012, 0.16), c, M['plate'], bev=0.006))
    # exhaust tip under the bumper
    ex = C.lathe('exhaust', [(0.0, -0.1), (0.036, -0.1), (0.036, 0.1), (0.03, 0.1), (0.03, -0.08), (0.0, -0.08)], segs=24, mat=M['chrome'])
    ex.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'X'))
    ex.data.transform(Matrix.Translation((0.45, ry - 0.12, P['zb'](0.97) + 0.03)))
    out.append(ex)
    out.append(C.rbox('under', (P['w'](0.5) * 1.85, L * 0.86, 0.04), (0, 0, P['zb'](0.5) + 0.02), M['under'], bev=0.01))
    return out


# ---------------------------------------------------------------------------------------------------------------------------
def sedan_P():
    L = 4.82
    return dict(
        L=L,
        w=curve([(0, 0.72), (0.04, 0.86), (0.12, 0.92), (0.3, 0.935), (0.6, 0.935), (0.88, 0.92), (0.97, 0.86), (1, 0.76)]),
        zb=curve([(0, 0.42), (0.05, 0.3), (0.16, 0.22), (0.84, 0.22), (0.95, 0.3), (1, 0.46)]),
        z1=curve([(0, 0.55), (0.03, 0.66), (0.12, 0.76), (0.3, 0.85), (0.5, 0.9), (0.72, 0.93), (0.86, 0.98), (0.95, 0.97), (1, 0.82)]),
        z2=curve([(0, 0.0), (0.28, 0.0), (0.305, 0.87), (0.45, 1.38), (0.56, 1.44), (0.68, 1.41), (0.82, 1.12), (0.86, 0.99), (0.9, 0.0), (1, 0.0)]),
        wr=curve([(0, 0.7), (0.3, 0.8), (0.45, 0.72), (0.6, 0.72), (0.75, 0.74), (0.9, 0.82), (1, 0.7)]),
        pillars=[(0.0, 0.335), (0.555, 0.585), (0.76, 1.0)], glass=(0.33, 0.8), screen_w=0.86, screens=[(0.31, 0.445), (0.69, 0.855)],
        doors=[0.335, 0.555, 0.585, 0.74], handles=[0.53, 0.72],
        wheels_y=[-L / 2 + 0.2 * L, -L / 2 + 0.79 * L], wheel_r=0.34, tyre_w=0.235, arch_r=0.39)


def suv_P():
    L = 4.85
    P = sedan_P()
    P.update(L=L,
             w=curve([(0, 0.78), (0.04, 0.9), (0.12, 0.95), (0.5, 0.96), (0.9, 0.95), (0.97, 0.9), (1, 0.82)]),
             zb=curve([(0, 0.5), (0.05, 0.4), (0.16, 0.34), (0.84, 0.34), (0.95, 0.4), (1, 0.52)]),
             z1=curve([(0, 0.78), (0.03, 0.92), (0.12, 1.0), (0.28, 1.05), (0.6, 1.08), (0.9, 1.1), (0.97, 1.08), (1, 0.95)]),
             z2=curve([(0, 0), (0.26, 0), (0.285, 1.06), (0.42, 1.68), (0.55, 1.74), (0.88, 1.72), (0.965, 1.62), (0.98, 1.1), (1, 0)]),
             wr=curve([(0, 0.75), (0.3, 0.86), (0.45, 0.82), (0.9, 0.82), (1, 0.8)]),
             pillars=[(0.0, 0.32), (0.53, 0.56), (0.79, 0.81), (0.955, 1.0)], glass=(0.31, 0.955), screen_w=0.88, screens=[(0.29, 0.415), (0.962, 0.985)],
             doors=[0.31, 0.53, 0.56, 0.76], handles=[0.5, 0.74],
             wheels_y=[-L / 2 + 0.19 * L, -L / 2 + 0.8 * L], wheel_r=0.37, tyre_w=0.255, arch_r=0.43,
             head=(0.36, 0.07, 0.12), tail=(0.12, 0.06, 0.36), grille=(0.95, 0.32))
    return P


def van_P():
    L = 5.3
    P = sedan_P()
    P.update(L=L,
             w=curve([(0, 0.8), (0.04, 0.92), (0.1, 0.97), (0.9, 0.98), (1, 0.9)]),
             zb=curve([(0, 0.48), (0.05, 0.36), (0.15, 0.32), (0.9, 0.32), (1, 0.42)]),
             z1=curve([(0, 0.78), (0.04, 0.92), (0.14, 1.05), (0.5, 1.12), (1, 1.14)]),
             z2=curve([(0, 0), (0.15, 0), (0.17, 1.08), (0.32, 2.05), (0.4, 2.12), (0.97, 2.1), (0.995, 2.0), (1, 0)]),
             wr=curve([(0, 0.8), (0.3, 0.9), (1, 0.9)]),
             pillars=[(0.0, 0.195), (0.34, 0.37), (0.42, 1.0)], glass=(0.19, 0.42), screen_w=0.9, screens=[(0.175, 0.315)],
             doors=[0.19, 0.37, 0.42, 0.7], handles=[0.35, 0.44],
             wheels_y=[-L / 2 + 0.15 * L, -L / 2 + 0.8 * L], wheel_r=0.36, tyre_w=0.23, arch_r=0.42,
             head=(0.3, 0.07, 0.14), tail=(0.1, 0.06, 0.45), grille=(0.9, 0.26))
    return P


def pickup_P():
    L = 5.6
    P = suv_P()
    P.update(L=L,
             z1=curve([(0, 0.82), (0.03, 0.98), (0.12, 1.08), (0.32, 1.12), (0.6, 1.16), (0.62, 1.2), (1, 1.2)]),
             z2=curve([(0, 0), (0.25, 0), (0.275, 1.12), (0.37, 1.72), (0.42, 1.77), (0.59, 1.76), (0.605, 1.2), (1, 0)]),
             pillars=[(0.0, 0.3), (0.45, 0.48), (0.6, 1.0)], glass=(0.29, 0.6), screen_w=0.88, screens=[(0.28, 0.375), (0.6, 0.617)],
             doors=[0.29, 0.45, 0.48, 0.6, 0.62], handles=[0.43, 0.58],
             wheels_y=[-L / 2 + 0.17 * L, -L / 2 + 0.79 * L], wheel_r=0.39, tyre_w=0.275, arch_r=0.45)
    return P


def bus_P():
    L = 12.0
    P = sedan_P()
    P.update(L=L,
             w=curve([(0, 1.2), (0.01, 1.26), (0.03, 1.28), (0.97, 1.28), (0.99, 1.26), (1, 1.2)]),
             zb=curve([(0, 0.45), (0.02, 0.34), (0.98, 0.34), (1, 0.45)]),
             z1=curve([(0, 1.38), (0.01, 1.42), (1, 1.42)]),
             z2=curve([(0, 2.80), (0.01, 2.98), (0.03, 3.05), (0.97, 3.05), (0.99, 2.98), (1, 2.85)]),
             wr=curve([(0, 1.12), (0.03, 1.2), (0.97, 1.2), (1, 1.12)]),
             pillars=[(0.0, 0.02)] + [(0.025 + k * 0.0805, 0.025 + k * 0.0805 + 0.008) for k in range(13)] + [(0.985, 1.0)],
             glass=(0.02, 0.985), screen_w=0.93, screens=[], doors=[0.04, 0.12, 0.5, 0.58], handles=[],
             wheels_y=[-L / 2 + 0.2 * L, -L / 2 + 0.75 * L], wheel_r=0.5, tyre_w=0.3, arch_r=0.58,
             head=(0.3, 0.07, 0.14), tail=(0.12, 0.06, 0.5), grille=(1.4, 0.3))
    return P


def bus_fit(P, M, kerb):
    """what makes a city bus one: the room inside (floor, seats, poles, straps, lit ceiling), the livery, the roof's units, mirrors, a bike rack, route signs"""
    out, L = [], P['L']
    b = lambda m, size, loc, bev=.006, segs=2: out.append(C.rbox('b_' + m, size, loc, M[m], bev=bev, segs=segs))
    # ---- inside
    b('floor', (2.40, L - .5, .04), (0, 0, .62), .002, 1)
    b('lining', (2.34, L - .6, .03), (0, 0, 2.80), .002, 1)
    for s in (-1, 1):
        b('ceil', (.16, L - 1.6, .02), (s * .62, .1, 2.775), .004, 1)
        b('advert', (.02, L - 2.4, .26), (s * 1.10, .2, 2.62), .003, 1)
        out.append(C.tube('rail', [(s * .52, y, 2.52) for y in np.linspace(-L / 2 + 1.6, L / 2 - .8, 8)], .016, M['pole'], bevel_res=1, res=2))
    y = -L / 2 + 1.9
    n = 0
    while y < L / 2 - .7:
        for s in (-1, 1):
            if s < 0 and any(a - .45 < y < c + .45 for a, c in kerb):
                continue
            for k in (0, 1):
                x = s * (.98 - k * .44)
                out.append(C.rbox('seat', (.41, .42, .10), (x, y, 1.06), M['seat'], bev=.03, segs=1))
                out.append(C.rbox('back', (.41, .09, .66), (x, y + .22, 1.42), M['seat'], bev=.03, segs=1))
            b('plastic', (.80, .10, .40), (s * .76, y + .05, .82), .02)
            out.append(C.tube('grip', [(s * .56, y + .24, 1.55), (s * .54, y + .24, 1.80), (s * .70, y + .24, 1.82)], .013, M['pole'], bevel_res=1, res=2))
        if n % 2 == 0:
            for s in (-1, 1):
                out.append(C.tube('post', [(s * .52, y + .24, .64), (s * .52, y + .24, 1.6), (s * .52, y + .24, 2.76)], .017, M['pole'], bevel_res=1, res=2))
        n += 1
        y += .86
    b('plastic', (.95, .08, 1.25), (.62, -L / 2 + 1.42, 1.3), .02)             # the driver's screen, seat, wheel, dash
    out.append(C.rbox('dseat', (.5, .5, .12), (.62, -L / 2 + .98, 1.12), M['seat'], bev=.03, segs=1))
    out.append(C.rbox('dback', (.5, .12, .8), (.62, -L / 2 + 1.25, 1.55), M['seat'], bev=.03, segs=1))
    b('plastic', (2.2, .42, .30), (0, -L / 2 + .36, 1.22), .06, 3)
    out.append(C.tube('wheel', [(.62 + .23 * math.cos(a), -L / 2 + .68 + .09 * math.sin(a), 1.44 + .20 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 25)[:-1]], .014, M['rubber'], closed=True, bevel_res=1, res=2))
    # ---- outside: the band that runs back and climbs at the tail, a thin line over it, rub rail, skirt joints, hatches
    for s in (-1, 1):
        spans, a = [], -L / 2 + .34
        for k0, k1 in (sorted(kerb) if s < 0 else []):
            spans.append((a, k0 - .03)); a = k1 + .03
        spans.append((a, L / 2 - .34))
        for y0, y1 in spans:
            if y1 - y0 < .15:
                continue
            cuts = [y0, y1]
            b('band', (.012, y1 - y0, .20), (s * 1.283, (y0 + y1) / 2, 1.27), .003, 1)
            b('line', (.012, y1 - y0, .035), (s * 1.283, (y0 + y1) / 2, 1.125), .002, 1)
            b('band', (.012, y1 - y0, .11), (s * 1.262, (y0 + y1) / 2, 2.90), .003, 1)
        for y in np.arange(-L / 2 + 1.5, L / 2 - .4, 1.18):
            if all(abs(y - w) > .72 for w in P['wheels_y']) and not (s < 0 and any(k0 - .1 < y < k1 + .1 for k0, k1 in kerb)):
                b('rubber', (.008, .008, .62), (s * 1.281, y, .74), .001, 1)
                b('amber', (.02, .09, .035), (s * 1.284, y + .30, .98), .006)
        # mirrors on arms out ahead of the pillars
        out.append(C.tube('arm', [(s * 1.10, -L / 2 + .10, 2.72), (s * 1.34, -L / 2 - .20, 2.70), (s * 1.42, -L / 2 - .26, 2.42)], .018, M['rubber'], bevel_res=1, res=2))
        out.append(C.softbox('mirror', (.24, .11, .46), radius=.045, step=.08, mat=M['plastic'], loc=(s * 1.42, -L / 2 - .26, 2.14)))
        b('chrome', (.19, .012, .38), (s * 1.42, -L / 2 - .202, 2.14), .02)
    # the air conditioning and hatches on the roof
    for y0, ln, w_, h_ in ((-2.6, 2.5, 1.7, .24), (3.3, 2.1, 1.8, .30)):
        out.append(C.softbox('ac', (w_, ln, h_), radius=.10, step=.08, mat=M['shell'], loc=(0, y0, 3.05 + h_ / 2)))
        for k in range(9):
            b('rubber', (w_ * .62, .03, .012), (0, y0 - ln * .32 + k * ln * .08, 3.05 + h_ + .002), .002, 1)
    for y in (-4.4, .6):
        b('shell', (.72, .72, .07), (0, y, 3.07), .03, 3)
    # the back: engine grille, its lamps, the high brake light
    for k in range(9):
        b('rubber', (1.5, .03, .028), (0, L / 2 + .012, .92 + k * .055), .006, 1)
    for s in (-1, 1):
        for z in (2.72,):
            b('tail', (.16, .03, .06), (s * .85, L / 2 - .03, z), .01)
    # the folding rack for two bicycles on the nose
    fy = -L / 2
    for z, d in ((.72, .10), (.72, .46)):
        out.append(C.tube('rack', [(-.78, fy - d, z), (0, fy - d, z), (.78, fy - d, z)], .017, M['pole'], bevel_res=1, res=2))
    for x in (-.78, -.26, .26, .78):
        out.append(C.tube('rack', [(x, fy + .02, .60), (x, fy - .10, .72), (x, fy - .46, .72), (x, fy - .50, .80)], .015, M['pole'], bevel_res=1, res=2))
    # wipers, and the route signs with lamps you can read
    for s in (-1, 1):
        out.append(C.tube('wiper', [(s * .12, fy - .035, 1.34), (s * .30, fy - .05, 1.62), (s * .62, fy - .05, 2.12)], .011, M['rubber'], bevel_res=1, res=2))
    def sign(text, x, y, z, w_, h_, rot):
        cu = bpy.data.curves.new('t', 'FONT')
        cu.body, cu.align_x, cu.align_y, cu.size, cu.extrude, cu.resolution_u = text, 'CENTER', 'CENTER', h_ * .80, .002, 2
        o = bpy.data.objects.new('t', cu)
        bpy.context.scene.collection.objects.link(o)
        bpy.context.view_layer.update()
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(o)
        t = bpy.data.objects.new('route', me)
        bpy.context.scene.collection.objects.link(t)
        t.data.materials.clear()
        t.data.materials.append(M['led'])
        k = min(1, w_ * .92 / max(t.dimensions.x, .01))
        t.data.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(rot, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Scale(k, 4))
        uv_ = t.data.uv_layers or t.data.uv_layers.new(name='UVMap')
        out.append(t)
    b('rubber', (1.80, .05, .30), (0, fy - .02, 2.76), .02)
    sign('7  EAST AVENUE', 0, fy - .050, 2.76, 1.7, .24, 0)
    b('rubber', (.05, 1.10, .24), (-1.262, -2.9, 2.60), .02)
    sign('7  EAST AVENUE', -1.291, -2.9, 2.60, 1.0, .18, -math.pi / 2)
    b('rubber', (.62, .05, .26), (-.55, L / 2 + .005, 2.52), .02)
    sign('7', -.55, L / 2 + .034, 2.52, .5, .22, math.pi)
    return out


def make(kind):
    M = mats()
    P = {'sedan': sedan_P, 'taxi': sedan_P, 'police': sedan_P, 'suv': suv_P, 'van': van_P, 'pickup': pickup_P, 'bus': bus_P}[kind]()
    if kind == 'bus':      # glass you see the seats through (the cars' is near black)
        M['glass'] = C.pbr('glass_car', color=(.10, .13, .14), rough=.04, metal=0, coat=1.0, alpha=.36, rough_tex=False, normal_tex=False)
    ob, info = body(kind, P, M, stations=110 if kind == 'bus' else 72)
    glass_faces(ob, P, M)
    if kind == 'pickup':   # the open bed: cut the load box out behind the cab, then line it
        u0, u1 = 0.625, 0.965
        y0, y1 = -P['L'] / 2 + u0 * P['L'], -P['L'] / 2 + u1 * P['L']
        wi = P['w'](0.8) - 0.07
        ob = C.boolean(ob, cutter_box(-wi, wi, y0, y1, 0.62, 2.0))
        out_bed = [C.rbox('bedfloor', (wi * 2, y1 - y0, 0.02), (0, (y0 + y1) / 2, 0.63), M['bed'], bev=0.004, uv=0.5)]
        for k in range(6):
            out_bed.append(C.rbox('rib', (0.05, y1 - y0 - 0.04, 0.02), (-wi + 0.2 + k * (wi * 2 - 0.4) / 5, (y0 + y1) / 2, 0.65), M['bed'], bev=0.006))
    ob = C.boolean(ob, cutters_arches(P))
    ob = shut_lines(ob, P)
    C.smooth_by_angle(ob, 40)
    parts = [ob] + arch_liners(P, M) + details(P, M, kind, hitter(ob))
    if kind == 'pickup':
        parts += out_bed
    for sx in (-1, 1):
        for wy in P['wheels_y']:
            parts.append(wheel(P, M, sx * (P['w'](0.5) - P['tyre_w'] / 2 - 0.035), wy, rim_style=6 if kind in ('suv', 'pickup') else 5))
    if kind == 'taxi':
        u = 0.58
        z = P['z2'](u) + 0.02
        parts.append(C.softbox('sign', (0.7, 0.24, 0.2), radius=0.05, step=0.02, mat=M['taxisign'], loc=(0, -P['L'] / 2 + u * P['L'], z + 0.12)))
        parts.append(C.rbox('signbase', (0.75, 0.3, 0.04), (0, -P['L'] / 2 + u * P['L'], z + 0.02), M['rubber'], bev=0.01))
    if kind == 'police':
        u = 0.54
        z = P['z2'](u) + 0.02
        y = -P['L'] / 2 + u * P['L']
        parts.append(C.rbox('barbase', (1.25, 0.3, 0.05), (0, y, z + 0.025), M['rubber'], bev=0.012, segs=2))
        for sx, m in ((-1, 'red'), (1, 'blue')):
            parts.append(C.softbox('bar', (0.56, 0.26, 0.1), radius=0.04, step=0.02, mat=M[m], loc=(sx * 0.3, y, z + 0.1)))
        # two-tone: white door panels (paint_accent), black body (the game tints paint_body, here dark)
        for sx in (-1, 1):
            u0, u1 = P['doors'][0], P['doors'][-1]
            y0, y1 = -P['L'] / 2 + u0 * P['L'], -P['L'] / 2 + u1 * P['L']
            parts.append(C.rbox('livery', (0.01, y1 - y0 - 0.02, 0.36), (sx * (P['w'](0.5) + 0.002), (y0 + y1) / 2, P['z1'](0.5) - 0.3), M['paint2'], bev=0.004))
    if kind == 'bus':
        hit = hitter(ob)
        c, _ = on(hit, (0, -P['L'] / 2 - 2, 1.95), (0, 1, 0), 0.02, proud=0.006)
        if c:   # the big split windscreen, its centre post and the destination board above it
            parts.append(C.rbox('screen', (2.3, 0.02, 1.35), c, M['glass'], bev=0.04, segs=3))
            parts.append(C.rbox('screenpost', (0.06, 0.03, 1.36), (0, c.y - 0.012, c.z), M['rubber'], bev=0.01))
            parts.append(C.rbox('dest', (1.7, 0.03, 0.24), (0, c.y - 0.006, c.z + 0.86), M['head'], bev=0.01))
        kerb = []
        for u0, u1 in ((0.035, 0.115), (0.5, 0.58)):      # glass doors on the kerb side (right of the direction of travel: -X)
            y0, y1 = -P['L'] / 2 + u0 * P['L'], -P['L'] / 2 + u1 * P['L']
            kerb.append((y0, y1))
            c, _ = on(hit, (-3, (y0 + y1) / 2, 1.2), (1, 0, 0), 0.02, proud=0.006)
            if c:
                for k in (0, 1):
                    yy, hw_ = y0 + (y1 - y0) * (0.25 + 0.5 * k), (y1 - y0) / 4 - .012
                    parts.append(C.rbox('door', (0.02, hw_ * 2 - .10, 2.06), (c.x - .004, yy, 1.52), M['doorglass'], bev=0.02))
                    for q in (-1, 1):
                        parts.append(C.rbox('stile', (0.04, .055, 2.2), (c.x - .008, yy + q * (hw_ - .027), 1.52), M['rubber'], bev=0.012))
                        parts.append(C.rbox('rail', (0.04, hw_ * 2, .06), (c.x - .008, yy, 1.52 + q * 1.07), M['rubber'], bev=0.012))
                    parts.append(C.tube('grab', [(c.x - .03, yy + (.22 if k == 0 else -.22), z) for z in (1.0, 1.35, 1.9)], .014, M['pole']))
        parts += bus_fit(P, M, kerb)
    desc = {'sedan': 'mid-size four-door sedan', 'suv': 'mid-size SUV', 'taxi': 'yellow cab with roof sign',
            'police': 'police cruiser, two-tone with light bar', 'pickup': 'full-size pickup with open bed',
            'van': 'high-roof delivery van', 'bus': '12 m city bus'}[kind]
    cam = {'dir': (-0.75, -1.0, 0.32), 'zoom': 0.95}
    return parts, desc, {}, {'paint': 'paint_body', 'tint': {'taxi': '#f2b705', 'police': '#14181f', 'bus': '#e4e3dc'}.get(kind), 'wheels': [list(C.blender_to_gltf((0, y, P['wheel_r']))) for y in P['wheels_y']]}, cam


BUILDERS = {k: (lambda k=k: make(k)) for k in ('sedan', 'suv', 'taxi', 'police', 'pickup', 'van', 'bus')}

if __name__ == '__main__':
    C.run(BUILDERS)
