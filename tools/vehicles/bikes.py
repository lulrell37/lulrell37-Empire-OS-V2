"""Empire City's motorbikes, modelled in Blender (headless), each with its rider: a sport bike (full fairing, twin-spar frame,
upside-down fork, twin discs, under-tail cowl), a Vespa-style scooter (step-through body, leg shield, small wheels, round lamp in
the bar nacelle) and a cruiser (teardrop tank, V-twin, wire wheels, chrome pipes, pull-back bars, saddlebags). Variants change
the paint, the rider's jacket and helmet. The rider is lofted from elliptical rings along a posed skeleton (two-bone IK for arms
and legs: hands on the grips, feet on the pegs or floorboard), with a helmet, smoked visor, gloves and boots: no blocks.

    blender -b -t 2 --python tools/vehicles/bikes.py -- [all | sport_0 scooter_1 ...]

Same conventions as the car fleet: bow toward Blender -Y (game +Z at yaw 0), ground at z 0, body paint `paint_body` (the game
tints it), lamps `lamp_head` / `lamp_tail` (the game lights them). Output: assets/models/bikes/<id>.glb (+ _lod), catalog.json.
"""
import os
import sys
import math

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import vehicles as V
from vehicles import C, Matrix
from mathutils import Vector

ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
C.OUT_DIR = os.path.join(ROOT, 'assets', 'models', 'bikes')
C.CATALOG = os.path.join(C.OUT_DIR, 'catalog.json')
C.PREVIEW_DIR = os.path.join(ROOT, 'scratch', 'office-look3', 'out', 'bikes')
os.makedirs(C.OUT_DIR, exist_ok=True)
os.makedirs(C.PREVIEW_DIR, exist_ok=True)
TAU = math.tau


def mats(v):
    M = V.mats()
    M['engine'] = C.pbr('engine_cast', asset='Metal032', tint=(0.16, 0.16, 0.17), rough=0.5, metal=0.8, normal=0.5)
    M['alu'] = C.pbr('bike_alloy', asset='Metal049A', tint=(0.62, 0.63, 0.65), rough=0.3, metal=1.0, normal=0.4)
    M['seat'] = C.pbr('bike_seat', asset='Leather021', tint=(0.06, 0.055, 0.05), rough=0.5, normal=0.6)
    M['saddle'] = C.pbr('saddlebag_leather', color=(0.2, 0.1, 0.05), rough=0.55, coat=0.2, rough_tex=False, normal_tex=False)
    M['smoke'] = C.pbr('visor_smoke', color=(0.05, 0.06, 0.07), rough=0.03, metal=0.4, coat=1.0, rough_tex=False, normal_tex=False)
    M['screen'] = C.pbr('screen_tint', color=(0.25, 0.28, 0.3), rough=0.03, metal=0.2, alpha=0.45, rough_tex=False, normal_tex=False)
    jc = v.get('jacket', (0.05, 0.05, 0.055))
    M['jacket'] = C.pbr('rider_jacket_%d' % v['n'], color=jc, rough=0.5, coat=0.15, rough_tex=False, normal_tex=False)
    M['jeans'] = C.pbr('rider_jeans', color=(0.09, 0.13, 0.24), rough=0.9, rough_tex=False, normal_tex=False)
    M['gloves'] = C.pbr('rider_gloves', asset='Leather026', tint=(0.04, 0.04, 0.04), rough=0.5, normal=0.6)
    M['boots'] = C.pbr('rider_boots', asset='Leather026', tint=(0.07, 0.05, 0.04), rough=0.45, normal=0.6)
    hc = v.get('helmet', (0.9, 0.9, 0.9))
    M['helmet'] = C.pbr('helmet_%d' % v['n'], color=hc, rough=0.32, metal=0.0, coat=0.5, rough_tex=False, normal_tex=False)
    return M


# ---------------------------------------------------------------- shapes
def skin(name, pts, radii, mat, up=(0, 0, 1), segs=14):
    """Loft elliptical rings along a polyline: radii[i] = (across, depth) at pts[i]. The ring's 'depth' axis follows `up`."""
    P = [Vector(p) for p in pts]
    U = Vector(up).normalized()
    rings = []
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        a = U.cross(t)
        if a.length < 1e-4:
            a = Vector((1, 0, 0)).cross(t)
        a.normalize()
        b = t.cross(a).normalized()
        ra, rb = radii[i]
        rings.append([tuple(p + a * (ra * math.cos(TAU * k / segs)) + b * (rb * math.sin(TAU * k / segs))) for k in range(segs)])
    return C.loft(name, rings, mat=mat, cap_start=True, cap_end=True, smooth=True, uv=0.3)


def lerp(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def ik(a, c, l1, l2, hint):
    """Two-bone IK: from joint a to end c with bone lengths l1, l2; the middle joint bends toward `hint` (a direction)."""
    A, Cc = Vector(a), Vector(c)
    d = Cc - A
    L = min(d.length, l1 + l2 - 1e-3)
    d.normalize()
    x = (l1 * l1 - l2 * l2 + L * L) / (2 * L)
    h = math.sqrt(max(0.0, l1 * l1 - x * x))
    H = Vector(hint)
    H = (H - d * H.dot(d)).normalized()
    return tuple(A + d * x + H * h)


def wheel(M, y, r, tw, style, name='wheel', spokes=5, disc=True, twin_disc=False):
    """Tyre (lathe, round profile), rim, hub, spokes and discs, axle along X, centred at (0, y, r)."""
    parts = []
    rr = r - tw * 0.85                                        # rim radius
    prof = []
    for k in range(13):                                      # round-shouldered tyre section
        a = math.pi * k / 12
        prof.append((rr + tw * 0.15 + (r - rr - tw * 0.15) * math.sin(a), -tw / 2 * math.cos(a)))
    prof = [(rr, -tw * 0.42)] + prof + [(rr, tw * 0.42)]
    parts.append(C.lathe(name + '_tyre', prof, segs=40, mat=M['tyre']))
    parts.append(C.lathe(name + '_rim', [(rr - 0.025, -tw * 0.45), (rr + 0.006, -tw * 0.45), (rr + 0.006, tw * 0.45), (rr - 0.025, tw * 0.45), (rr - 0.03, 0.0)], segs=40, mat=M['alu' if style != 'chrome' else 'chrome']))
    parts.append(C.lathe(name + '_hub', [(0.0, -tw * 0.55), (0.05, -tw * 0.55), (0.065, -tw * 0.3), (0.065, tw * 0.3), (0.05, tw * 0.55), (0.0, tw * 0.55)], segs=16, mat=M['alu' if style != 'chrome' else 'chrome']))
    if style == 'wire':
        for k in range(32):
            a = TAU * k / 32
            side = 1 if k % 2 else -1
            p0 = (0.055 * math.cos(a), 0.055 * math.sin(a), side * tw * 0.35)
            p1 = ((rr - 0.02) * math.cos(a + 0.18), (rr - 0.02) * math.sin(a + 0.18), 0.0)
            parts.append(C.tube('spoke', [p0, p1], radius=0.0035, mat=M['chrome'], res=1, bevel_res=1, smooth_path=False))
    else:
        for k in range(spokes):
            a = TAU * k / spokes
            p0 = (0.06 * math.cos(a), 0.06 * math.sin(a), 0.0)
            p1 = ((rr - 0.02) * math.cos(a + 0.12), (rr - 0.02) * math.sin(a + 0.12), 0.0)
            parts.append(C.tube('cast_spoke', [p0, lerp(p0, p1, .5), p1], radius=0.014, mat=M['alu'], res=4, bevel_res=2))
    if disc:
        for side in ((-1, 1) if twin_disc else (-1,)):
            d = C.lathe('disc', [(0.07, -0.003), (rr - 0.04, -0.003), (rr - 0.04, 0.003), (0.07, 0.003)], segs=32, mat=M['disc'])
            d.data.transform(Matrix.Translation((0, 0, side * tw * 0.42)))
            parts.append(d)
            cal = C.rbox('caliper', (0.06, 0.12, 0.04), (0, 0, 0), M['caliper'], bev=0.01)
            cal = C.apply_mods(cal)
            cal.data.transform(Matrix.Translation(((rr - 0.06) * math.cos(2.2), (rr - 0.06) * math.sin(2.2), side * tw * 0.52)))
            parts.append(cal)
    for o in parts:
        o.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Y'))       # axle along X
        o.data.transform(Matrix.Translation((0, y, r)))
    return parts


def rider(M, pose):
    """A rider lofted on a posed skeleton. pose: hip, shoulder (centre points), lean of the head, hands (grips), feet (pegs),
    knee / elbow bend hints, helmet style."""
    P = []
    hip, sh = Vector(pose['hip']), Vector(pose['shoulder'])
    spine = [hip + (sh - hip) * t for t in (0.0, 0.25, 0.5, 0.75, 1.0)]
    widths = [(0.18, 0.13), (0.17, 0.13), (0.19, 0.14), (0.22, 0.145), (0.2, 0.11)]
    fwd = Vector(pose.get('fwd', (0, -1, 0)))
    up = (sh - hip).normalized()
    P.append(skin('torso', [tuple(p) for p in spine], widths, M['jacket'], up=tuple(fwd)))
    # collar, neck and helmet
    neck_top = sh + up * 0.12 + fwd * pose.get('head_fwd', 0.03)
    P.append(skin('neck', [tuple(sh), tuple(neck_top)], [(0.065, 0.06), (0.055, 0.055)], M['jacket'], up=tuple(fwd)))
    head = neck_top + up * 0.12 + fwd * 0.02
    hp = []
    for k in range(13):
        a = math.pi * k / 12
        hp.append((0.13 * math.sin(a) * (1.0 if k > 3 else 0.97), -0.145 * math.cos(a)))
    h = C.lathe('helmet', hp, segs=28, mat=M['helmet'])
    h.data.transform(Matrix.Scale(1.0, 4))
    h.data.transform(Matrix.Scale(1.12, 4, (0, 1, 0)))
    h.data.transform(Matrix.Translation(tuple(head)))
    P.append(h)
    # visor: a band of the helmet's front, smoked
    rings = []
    for zz in (-0.06, -0.02, 0.02, 0.05):
        ring = []
        for k in range(9):
            a = -1.15 + 2.3 * k / 8
            rr = 0.134 * math.cos(math.asin(min(.95, zz / 0.145)))
            ring.append((head.x + (rr + 0.004) * math.sin(a), head.y - (rr + 0.004) * 1.12 * math.cos(a), head.z + zz))
        rings.append(ring)
    P.append(C.loft('visor', rings, mat=M['smoke'], closed=False, smooth=True))
    chin = C.softbox('chin_bar', (0.2, 0.1, 0.09), radius=0.04, step=0.02, mat=M['helmet'], loc=(head.x, head.y - 0.085, head.z - 0.1))
    P.append(chin)
    # arms (a rounded shoulder cap joins each arm to the torso)
    for side in (-1, 1):
        shp = sh + Vector((side * 0.19, 0, -0.03))
        cap = C.lathe('shoulder', [(0.0, -0.075), (0.06, -0.06), (0.078, 0.0), (0.06, 0.06), (0.0, 0.075)], segs=14, mat=M['jacket'])
        cap.data.transform(Matrix.Translation(tuple(shp)))
        P.append(cap)
        hand = Vector(pose['hands'][0 if side < 0 else 1])
        el = Vector(ik(shp, hand, 0.29, 0.28, pose.get('elbow', (side * 0.6, 0.2, -0.8))))
        P.append(skin('upper_arm', [tuple(shp), tuple(lerp(shp, el, .5)), tuple(el)], [(0.072, 0.068), (0.066, 0.062), (0.056, 0.054)], M['jacket']))
        wr = hand + (el - hand).normalized() * 0.06
        P.append(skin('forearm', [tuple(el), tuple(lerp(el, wr, .5)), tuple(wr)], [(0.056, 0.054), (0.052, 0.05), (0.042, 0.038)], M['jacket']))
        P.append(skin('glove', [tuple(wr), tuple(hand + (hand - el).normalized() * 0.03)], [(0.04, 0.028), (0.038, 0.03)], M['gloves']))
    # legs
    for side in (-1, 1):
        hj = hip + Vector((side * 0.1, 0, -0.02))
        foot = Vector(pose['feet'][0 if side < 0 else 1])
        ankle = foot + Vector((0, 0.03, 0.08))
        kn = Vector(ik(hj, ankle, 0.44, 0.43, pose.get('knee', (side * 0.25, -1, 0.3))))
        P.append(skin('thigh', [tuple(hj), tuple(lerp(hj, kn, .45)), tuple(kn)], [(0.095, 0.09), (0.085, 0.08), (0.064, 0.062)], M['jeans']))
        P.append(skin('shin', [tuple(kn), tuple(lerp(kn, ankle, .4)), tuple(ankle)], [(0.064, 0.062), (0.058, 0.056), (0.046, 0.044)], M['jeans']))
        P.append(skin('boot', [tuple(ankle + Vector((0, 0.02, 0.1))), tuple(ankle), tuple(foot + Vector((0, -0.06, 0.0))), tuple(foot + Vector((0, -0.17, 0.0)))],
                      [(0.05, 0.05), (0.05, 0.055), (0.045, 0.04), (0.035, 0.03)], M['boots']))
    return P


# ---------------------------------------------------------------- bikes
VARIANTS = {
    'sport_0': dict(kind='sport', n=0, tint=(0.75, 0.05, 0.05), jacket=(0.05, 0.05, 0.055), helmet=(0.08, 0.08, 0.09)),
    'sport_1': dict(kind='sport', n=1, tint=(0.05, 0.25, 0.75), jacket=(0.55, 0.55, 0.58), helmet=(0.9, 0.9, 0.92)),
    'sport_2': dict(kind='sport', n=2, tint=(0.95, 0.55, 0.05), jacket=(0.08, 0.08, 0.08), helmet=(0.95, 0.55, 0.05)),
    'scooter_0': dict(kind='scooter', n=3, tint=(0.55, 0.85, 0.8), jacket=(0.55, 0.36, 0.2), helmet=(0.9, 0.88, 0.82)),
    'scooter_1': dict(kind='scooter', n=4, tint=(0.95, 0.6, 0.65), jacket=(0.12, 0.2, 0.35), helmet=(0.95, 0.6, 0.65)),
    'scooter_2': dict(kind='scooter', n=5, tint=(0.95, 0.9, 0.75), jacket=(0.35, 0.1, 0.1), helmet=(0.2, 0.2, 0.22)),
    'cruiser_0': dict(kind='cruiser', n=6, tint=(0.04, 0.04, 0.045), jacket=(0.12, 0.07, 0.04), helmet=(0.06, 0.06, 0.06)),
    'cruiser_1': dict(kind='cruiser', n=7, tint=(0.4, 0.05, 0.08), jacket=(0.05, 0.05, 0.05), helmet=(0.4, 0.05, 0.08)),
}


def fork(M, top, axle, r=0.028, gap=0.1, usd=True):
    P = []
    for sx in (-gap, gap):
        a, b = (top[0] + sx, top[1], top[2]), (axle[0] + sx, axle[1], axle[2])
        mid = lerp(a, b, 0.45)
        P.append(C.tube('fork_upper', [a, mid], radius=r * (1.25 if usd else 1.0), mat=M['alu' if usd else 'chrome'], res=2, bevel_res=3, smooth_path=False))
        P.append(C.tube('fork_lower', [mid, b], radius=r * (0.9 if usd else 1.2), mat=M['chrome' if usd else 'alu'], res=2, bevel_res=3, smooth_path=False))
    for z_ in (top[2], top[2] - 0.1):
        t = (z_ - top[2]) / (axle[2] - top[2])
        c = lerp(top, axle, t)
        P.append(C.rbox('yoke', (2 * gap + 0.08, 0.07, 0.03), c, M['alu'], bev=0.008))
    return P


def sport(v):
    M = mats(v)
    M['paint'] = C.pbr('paint_body', color=(0.86, 0.86, 0.86), rough=0.2, metal=0.35, coat=1.0, rough_tex=False, normal_tex=False)
    P = []
    wb = 1.42
    yf, yr = -wb / 2, wb / 2
    r = 0.31
    P += wheel(M, yf, r, 0.12, 'cast', 'front', twin_disc=True)
    P += wheel(M, yr, r, 0.18, 'cast', 'rear')
    head = (0, yf + 0.26, 0.95)
    P += fork(M, head, (0, yf, r), r=0.028, gap=0.095)
    # twin-spar frame and swingarm
    piv = (0, yr - 0.55, 0.42)
    for sx in (-0.13, 0.13):
        P.append(C.tube('spar', [(sx * .5, head[1] + 0.05, head[2] - 0.05), (sx, head[1] + 0.3, 0.8), (sx, piv[1] - 0.02, 0.62), (sx, piv[1], piv[2])], radius=0.03, mat=M['alu'], res=6))
        P.append(C.tube('swingarm', [(sx * 0.9, piv[1], piv[2]), (sx * 0.85, yr, r)], radius=0.028, mat=M['alu'], res=2, smooth_path=False))
    # engine: crankcase, cylinder block leaning forward, radiator
    P.append(C.rbox('crankcase', (0.34, 0.42, 0.28), (0, piv[1] - 0.12, 0.38), M['engine'], bev=0.04, segs=3))
    P.append(C.rbox('cylinders', (0.32, 0.22, 0.24), (0, piv[1] - 0.32, 0.6), M['engine'], bev=0.03, segs=3))
    for k in range(5):
        P.append(C.rbox('fin', (0.34, 0.012, 0.2), (0, piv[1] - 0.24 - k * 0.04, 0.6), M['engine'], bev=0.003))
    P.append(C.rbox('radiator', (0.36, 0.04, 0.3), (0, head[1] + 0.12, 0.55), M['engine'], bev=0.01))
    # fairing: a lofted nose from the headlamp back to the tank, with side panels down to the belly pan
    rings = []
    for t, (yy, zc, w, hh) in enumerate([(yf + 0.08, 0.86, 0.12, 0.1), (yf + 0.16, 0.82, 0.2, 0.2), (yf + 0.3, 0.72, 0.25, 0.34), (yf + 0.48, 0.62, 0.24, 0.38), (yf + 0.62, 0.55, 0.2, 0.32)]):
        ring = []
        for k in range(16):
            a = TAU * k / 16
            ring.append((w * math.cos(a) * (1 - 0.15 * max(0, math.sin(a))), yy, zc + hh * math.sin(a)))
        rings.append(ring)
    P.append(C.loft('fairing', rings, mat=M['paint'], cap_start=True, cap_end=False, smooth=True))
    P.append(C.loft('belly_pan', [[(0.17 * math.cos(math.pi + math.pi * k / 10), y_, 0.3 + 0.07 * math.sin(math.pi + math.pi * k / 10)) for k in range(11)] for y_ in (yf + 0.5, yf + 0.8, piv[1])], mat=M['paint'], closed=False))
    # screen
    P.append(C.loft('screen', [[(0.14 * math.cos(math.pi * (k / 8)), yf + 0.17 + 0.02 * zz, 0.92 + 0.18 * zz + 0.02 * math.sin(math.pi * k / 8)) for k in range(9)] for zz in (0.0, 0.5, 1.0)], mat=M['screen'], closed=False))
    # tank, seat, tail
    tank = C.softbox('tank', (0.3, 0.5, 0.24), radius=0.1, step=0.05, mat=M['paint'], loc=(0, head[1] + 0.48, 0.92))
    P.append(tank)
    P.append(C.softbox('seat', (0.26, 0.38, 0.08), radius=0.035, step=0.03, mat=M['seat'], loc=(0, yr - 0.42, 0.84)))
    tail = [[(0.13 * (1 - 0.6 * t) * math.cos(TAU * k / 12), yr - 0.25 + 0.4 * t, 0.86 + 0.06 * t + 0.08 * (1 - 0.5 * t) * math.sin(TAU * k / 12)) for k in range(12)] for t in (0.0, 0.5, 1.0)]
    P.append(C.loft('tail', tail, mat=M['paint'], cap_end=True))
    # lamps, exhaust, bars, mirrors, pegs, plate
    for sx in (-0.06, 0.06):
        h = C.softbox('headlamp', (0.1, 0.04, 0.05), radius=0.015, step=0.01, mat=M['head'], loc=(sx, yf + 0.06, 0.86))
        P.append(h)
    P.append(C.softbox('taillamp', (0.12, 0.03, 0.035), radius=0.01, step=0.01, mat=M['tail'], loc=(0, yr + 0.16, 0.92)))
    P.append(C.tube('header', [(0.1, piv[1] - 0.42, 0.55), (0.12, piv[1] - 0.42, 0.25), (0.14, piv[1] + 0.1, 0.22), (0.17, yr - 0.2, 0.35)], radius=0.025, mat=M['chrome'], res=8))
    P.append(C.lathe('muffler', [(0.0, 0.0), (0.05, 0.0), (0.06, 0.05), (0.06, 0.32), (0.045, 0.36), (0.0, 0.36)], segs=16, mat=M['alu']))
    P[-1].data.transform(Matrix.Rotation(-math.pi / 2 + 0.35, 4, 'X'))
    P[-1].data.transform(Matrix.Translation((0.18, yr - 0.25, 0.36)))
    grips = [(-0.33, head[1] + 0.12, 0.9), (0.33, head[1] + 0.12, 0.9)]
    for g in grips:
        P.append(C.tube('clipon', [(g[0] * 0.35, head[1] + 0.04, 0.92), g], radius=0.012, mat=M['alu'], res=2, smooth_path=False))
        P.append(C.tube('grip', [g, (g[0] * 1.15, g[1] + 0.01, g[2])], radius=0.018, mat=M['rubber'], res=2, smooth_path=False))
        P.append(C.tube('mirror_stalk', [(g[0] * 0.6, yf + 0.2, 0.98), (g[0] * 0.75, yf + 0.18, 1.04)], radius=0.008, mat=M['plastic'], res=2, smooth_path=False))
        P.append(C.softbox('mirror', (0.1, 0.03, 0.055), radius=0.012, step=0.01, mat=M['paint'], loc=(g[0] * 0.78, yf + 0.18, 1.06)))
    pegs = [(-0.17, yr - 0.62, 0.36), (0.17, yr - 0.62, 0.36)]
    for p in pegs:
        P.append(C.tube('peg', [(p[0] * 0.7, p[1], p[2]), p], radius=0.012, mat=M['alu'], res=2, smooth_path=False))
    P.append(C.rbox('plate', (0.17, 0.01, 0.12), (0, yr + 0.3, 0.75), M['plate'], bev=0.004))
    P += rider(M, dict(hip=(0, yr - 0.45, 0.93), shoulder=(0, head[1] + 0.45, 1.33), fwd=(0, -1, 0.25), head_fwd=0.06,
                       hands=[(-0.31, grips[0][1], 0.91), (0.31, grips[1][1], 0.91)], feet=[(-0.18, pegs[0][1] - 0.02, 0.37), (0.18, pegs[1][1] - 0.02, 0.37)],
                       knee=(0, -1, 0.6)))
    return P


def scooter(v):
    M = mats(v)
    P = []
    wb = 1.3
    yf, yr = -wb / 2, wb / 2
    r = 0.21
    P += wheel(M, yf, r, 0.11, 'cast', 'front', spokes=5)
    P += wheel(M, yr, r, 0.12, 'cast', 'rear', spokes=5, disc=False)
    head = (0, yf + 0.12, 0.95)
    P += fork(M, head, (0, yf, r), r=0.022, gap=0.07, usd=False)
    # front fender
    P.append(C.loft('fender', [[(0.075 * math.cos(math.pi * k / 8), yf + (r + 0.04) * math.sin(a), r + (r + 0.04) * math.cos(a)) for k in range(9)] for a in [(-0.8 + 1.8 * i / 6) for i in range(7)]], mat=M['paint'], closed=False))
    # leg shield: a curved sheet from the floor up to the bars, the horn cast in front
    rings = []
    for t in range(7):
        zz = 0.3 + 0.65 * t / 6
        w = 0.22 + 0.05 * math.sin(math.pi * t / 6)
        yy = yf + 0.22 - 0.06 * t / 6 - 0.05 * math.sin(math.pi * t / 6)
        rings.append([(w * math.sin(-math.pi / 2 + math.pi * k / 10), yy - 0.08 * math.cos(-math.pi / 2 + math.pi * k / 10), zz) for k in range(11)])
    P.append(C.loft('legshield', rings, mat=M['paint'], closed=False))
    # floorboard and the tunnel, then the rear body (the scooter's round hips) around the engine
    P.append(C.rbox('floor', (0.34, 0.5, 0.05), (0, yf + 0.5, 0.28), M['rubber'], bev=0.015))
    P.append(C.rbox('floor_rail', (0.36, 0.52, 0.03), (0, yf + 0.5, 0.25), M['chrome'], bev=0.01))
    body = []
    for t, (yy, w, hh, zc) in enumerate([(yr - 0.55, 0.14, 0.1, 0.42), (yr - 0.42, 0.22, 0.2, 0.5), (yr - 0.2, 0.25, 0.24, 0.52), (yr + 0.02, 0.22, 0.22, 0.52), (yr + 0.18, 0.12, 0.12, 0.6)]):
        body.append([(w * math.cos(TAU * k / 16), yy, zc + hh * math.sin(TAU * k / 16)) for k in range(16)])
    P.append(C.loft('rear_body', body, mat=M['paint'], cap_start=True, cap_end=True))
    P.append(C.softbox('seat', (0.27, 0.62, 0.1), radius=0.045, step=0.035, mat=M['seat'], loc=(0, yr - 0.22, 0.78)))
    P.append(C.tube('grab_rail', [(-0.12, yr + 0.05, 0.8), (0, yr + 0.15, 0.82), (0.12, yr + 0.05, 0.8)], radius=0.012, mat=M['chrome'], res=8))
    P.append(C.rbox('engine', (0.2, 0.38, 0.2), (0.05, yr - 0.15, 0.3), M['engine'], bev=0.03))
    P.append(C.lathe('muffler', [(0.0, 0.0), (0.06, 0.0), (0.07, 0.05), (0.07, 0.25), (0.04, 0.3), (0.0, 0.3)], segs=14, mat=M['chrome']))
    P[-1].data.transform(Matrix.Rotation(-math.pi / 2, 4, 'X'))
    P[-1].data.transform(Matrix.Translation((0.15, yr - 0.05, 0.28)))
    # bar nacelle with the round headlamp, bars, mirrors
    P.append(C.softbox('nacelle', (0.36, 0.16, 0.12), radius=0.05, step=0.03, mat=M['paint'], loc=(0, head[1] - 0.02, 1.0)))
    hl = C.lathe('headlamp', [(0.0, 0.0), (0.06, 0.0), (0.065, 0.02), (0.0, 0.03)], segs=20, mat=M['head'])
    hl.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
    hl.data.transform(Matrix.Translation((0, head[1] - 0.1, 1.01)))
    P.append(hl)
    grips = [(-0.3, head[1] + 0.12, 1.0), (0.3, head[1] + 0.12, 1.0)]
    for g in grips:
        P.append(C.tube('grip', [(g[0] * 0.6, g[1], g[2]), g], radius=0.018, mat=M['rubber'], res=2, smooth_path=False))
        P.append(C.tube('mirror_stalk', [(g[0] * 0.75, g[1], 1.04), (g[0] * 0.9, g[1] + 0.02, 1.22)], radius=0.008, mat=M['chrome'], res=2, smooth_path=False))
        m = C.lathe('mirror', [(0.0, 0.0), (0.05, 0.0), (0.055, 0.015), (0.0, 0.02)], segs=16, mat=M['chrome'])
        m.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
        m.data.transform(Matrix.Translation((g[0] * 0.92, g[1] + 0.03, 1.25)))
        P.append(m)
    P.append(C.softbox('taillamp', (0.1, 0.03, 0.05), radius=0.012, step=0.01, mat=M['tail'], loc=(0, yr + 0.22, 0.6)))
    P.append(C.rbox('plate', (0.15, 0.01, 0.1), (0, yr + 0.24, 0.48), M['plate'], bev=0.004))
    P += rider(M, dict(hip=(0, yr - 0.4, 0.86), shoulder=(0, yr - 0.5, 1.38), fwd=(0, -1, 0.05), head_fwd=0.02,
                       elbow=(0, 0.2, -1), hands=[(-0.28, grips[0][1], 1.0), (0.28, grips[1][1], 1.0)], feet=[(-0.1, yf + 0.5, 0.31), (0.1, yf + 0.5, 0.31)],
                       knee=(0, -1, 0.3)))
    return P


def cruiser(v):
    M = mats(v)
    P = []
    wb = 1.65
    yf, yr = -wb / 2, wb / 2
    r = 0.33
    P += wheel(M, yf, r, 0.12, 'wire', 'front')
    P += wheel(M, yr, r, 0.17, 'wire', 'rear')
    head = (0, yf + 0.42, 0.98)
    P += fork(M, head, (0, yf, r), r=0.026, gap=0.11, usd=False)
    # frame: backbone, down tubes, cradle, seat stays
    P.append(C.tube('backbone', [head, (0, yr - 0.6, 0.78), (0, yr - 0.4, 0.62)], radius=0.03, mat=M['paint'], res=8))
    for sx in (-0.09, 0.09):
        P.append(C.tube('downtube', [(sx * .4, head[1] + 0.02, head[2] - 0.05), (sx, head[1] + 0.12, 0.3), (sx, yr - 0.55, 0.25), (sx, yr - 0.4, 0.62)], radius=0.022, mat=M['paint'], res=6))
        P.append(C.tube('stay', [(sx * 1.3, yr - 0.4, 0.62), (sx * 1.5, yr, r)], radius=0.02, mat=M['chrome'], res=2, smooth_path=False))
    # V-twin: crankcase, two finned cylinders in a 45 degree V, primary cover
    P.append(C.rbox('crankcase', (0.26, 0.4, 0.22), (0, yr - 0.72, 0.33), M['alu'], bev=0.04, segs=3))
    for ang, dy in ((-0.4, -0.12), (0.4, 0.12)):
        cyl = C.lathe('cylinder', [(0.0, 0.0), (0.075, 0.0)] + [(0.1 if k % 2 else 0.078, 0.02 + 0.018 * k) for k in range(14)] + [(0.07, 0.29), (0.0, 0.3)], segs=20, mat=M['engine'])
        cyl.data.transform(Matrix.Rotation(ang, 4, 'X'))
        cyl.data.transform(Matrix.Translation((0, yr - 0.72 + dy, 0.42)))
        P.append(cyl)
    P.append(C.lathe('primary', [(0.0, 0.0), (0.16, 0.0), (0.17, 0.03), (0.15, 0.06), (0.0, 0.06)], segs=24, mat=M['chrome']))
    P[-1].data.transform(Matrix.Rotation(math.pi / 2, 4, 'Y'))
    P[-1].data.transform(Matrix.Translation((-0.15, yr - 0.62, 0.3)))
    # teardrop tank, low seat, rear fender, saddlebags
    tank = [[(0.15 * (1 - 0.5 * t * t) * math.cos(TAU * k / 16), head[1] + 0.08 + 0.55 * t, 0.95 + 0.02 * t + 0.11 * (1 - 0.3 * t) * math.sin(TAU * k / 16)) for k in range(16)] for t in (0.0, 0.15, 0.5, 0.85, 1.0)]
    P.append(C.loft('tank', tank, mat=M['paint'], cap_start=True, cap_end=True))
    P.append(C.softbox('seat', (0.32, 0.44, 0.1), radius=0.05, step=0.035, mat=M['seat'], loc=(0, yr - 0.48, 0.7)))
    P.append(C.loft('rear_fender', [[(0.11 * math.cos(math.pi * k / 8), yr + (r + 0.06) * math.sin(a), r + (r + 0.06) * math.cos(a)) for k in range(9)] for a in [(-0.5 + 2.2 * i / 8) for i in range(9)]], mat=M['paint'], closed=False))
    for sx in (-1, 1):
        P.append(C.softbox('saddlebag', (0.14, 0.42, 0.3), radius=0.06, step=0.04, mat=M['saddle'], loc=(sx * 0.22, yr - 0.05, 0.55)))
    # two chrome pipes, staggered duals
    for k, dz in enumerate((0.0, 0.1)):
        P.append(C.tube('pipe', [(0.1, yr - 0.85 + 0.12 * k, 0.55 - 0.05 * k), (0.16, yr - 0.7, 0.26 + dz), (0.19, yr - 0.1, 0.27 + dz), (0.2, yr + 0.35, 0.3 + dz)], radius=0.03, mat=M['chrome'], res=10))
    # pull-back bars, chrome headlamp bucket, mirrors, floorboards
    grips = [(-0.42, head[1] + 0.22, 1.1), (0.42, head[1] + 0.22, 1.1)]
    P.append(C.tube('bars', [grips[0], (-0.3, head[1] - 0.02, 1.18), (0, head[1] - 0.06, 1.12), (0.3, head[1] - 0.02, 1.18), grips[1]], radius=0.016, mat=M['chrome'], res=10))
    for g in grips:
        P.append(C.tube('grip', [g, (g[0] * 1.1, g[1] + 0.03, g[2] - 0.01)], radius=0.02, mat=M['rubber'], res=2, smooth_path=False))
    bucket = C.lathe('bucket', [(0.0, -0.12), (0.06, -0.12), (0.1, -0.08), (0.11, 0.0), (0.105, 0.02), (0.0, 0.02)], segs=24, mat=M['chrome'])
    bucket.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'X'))
    bucket.data.transform(Matrix.Translation((0, head[1] - 0.12, 0.92)))
    P.append(bucket)
    lens = C.lathe('headlamp', [(0.0, 0.0), (0.1, 0.0), (0.0, 0.02)], segs=24, mat=M['head'])
    lens.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
    lens.data.transform(Matrix.Translation((0, head[1] - 0.14, 0.92)))
    P.append(lens)
    for fb in ((-0.24, yf + 0.55, 0.3), (0.24, yf + 0.55, 0.3)):
        P.append(C.rbox('floorboard', (0.12, 0.3, 0.025), fb, M['rubber'], bev=0.008))
    P.append(C.softbox('taillamp', (0.09, 0.04, 0.04), radius=0.012, step=0.01, mat=M['tail'], loc=(0, yr + 0.36, 0.72)))
    P.append(C.rbox('plate', (0.17, 0.01, 0.11), (0, yr + 0.38, 0.6), M['plate'], bev=0.004))
    P += rider(M, dict(hip=(0, yr - 0.5, 0.79), shoulder=(0, yr - 0.62, 1.32), fwd=(0, -1, -0.15), head_fwd=0.0,
                       hands=[(-0.4, grips[0][1] + 0.02, 1.1), (0.4, grips[1][1] + 0.02, 1.1)], feet=[(-0.24, yf + 0.5, 0.33), (0.24, yf + 0.5, 0.33)],
                       knee=(0, -1, 0.9), elbow=(0, 0.3, -1)))
    return P


def make(vid):
    def b():
        v = VARIANTS[vid]
        P = {'sport': sport, 'scooter': scooter, 'cruiser': cruiser}[v['kind']](v)
        L = {'sport': 2.05, 'scooter': 1.85, 'cruiser': 2.4}[v['kind']]
        extra = {'paint': 'paint_body', 'tint': '#%02x%02x%02x' % tuple(int(c * 255) for c in v['tint']), 'family': 'motorbike', 'kind': 'bike', 'bike': v['kind'], 'length': L}
        return P, '%s motorbike with its rider' % v['kind'], {'origin': (0, 0, 0)}, extra, {'dir': (1.0, -0.6, 0.35), 'zoom': 1.0}
    return b


BUILDERS = {k: make(k) for k in VARIANTS}

if __name__ == '__main__':
    C.run(BUILDERS)
