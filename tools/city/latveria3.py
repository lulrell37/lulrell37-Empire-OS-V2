"""Latveria's countryside (2026-12-24): what stands outside the wall. The windmill and its sails, the watermill and its wheel, a farmhouse, a barn,
the hill chapel, fences and hay. Same materials and builders as latveria.py; the sails and the wheel are models of their own because they turn.

    .tools/blender.sh -b -t 2 --python tools/city/latveria3.py -- [all | lat_windmill lat_sails lat_watermill lat_wheel lat_farm lat_barn lat_chapel lat_fence lat_hayrick]

Fronts face -Y (the game's +Z).
"""
import os
import sys
import math
import random

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import latveria as L
import latveria2 as L2
from latveria import (F, C, at, box, turned, pipe, RX, RY, RZ, TAU, mesh, wall, archivolt, beam, window, door, roof_side, ridge, shell, bracket_lantern,
                      gable_roof, gable_wall, chimney, framing, side_frame, side_windows, dormer, barrel)

F.Lazy.MAKE.update({
    'white': L.plaster('lat_whitewash', (0.88, 0.86, 0.79)),
    'shake': lambda: C.pbr('lat_shake', asset='Wood051', tint=(0.33, 0.28, 0.225), mix=0.8, rough=0.9, normal=1.3),
    'sail': lambda: C.pbr('canvas_lat_sail', asset='Fabric026', tint=(0.66, 0.58, 0.44), mix=0.9, rough=0.95, normal=0.8),
    'hay_l': lambda: L.flat('lat_hay_light', (0.70, 0.59, 0.36), 0.95),
    'straw': lambda: C.pbr('lat_straw', asset='ThatchedRoof002A', tint=(0.55, 0.45, 0.24), mix=0.92, contrast=1.3, rough=0.95, normal=1.6),
    'wetwood': lambda: C.pbr('lat_wetwood', asset='Wood049', tint=(0.13, 0.09, 0.055), mix=0.9, rough=0.4, normal=1.2),
})
rad = math.radians
MILL_HUB = (0, -3.35, 13.1)      # the sails' axle; latveria.js hangs them here
WHEEL_HUB = (-5.55, 5.2, 0.55)   # the water wheel's axle


def logs(M, x, y, z, w, n, rows, R, r=0.13, L_=0.9):
    """A stack of split logs, ends to the front."""
    P = []
    for j in range(rows):
        for i in range(n - j % 2):
            q = r * R.uniform(0.82, 1.05)
            P.append(at(C.lathe('log', [(0, -L_ / 2), (q, -L_ / 2), (q, L_ / 2), (0, L_ / 2)], segs=7, mat=M['plank' if R.random() < .3 else 'shake'], smooth=False), (x - w / 2 + (i + .5 + .5 * (j % 2)) * w / n, y + R.uniform(-.05, .05), z + r + j * r * 1.72), RX(90)))
    return P


def lat_windmill():
    """A tower mill: battered rubble below, whitewash above, a railed stage on struts, a boat-shaped shake cap with its tail pole."""
    M = F.Lazy()
    P = [turned(M, 'rubble', [(4.3, 0), (3.95, 2.0), (3.75, 3.6)], segs=48), turned(M, 'dressed', [(3.72, 3.5), (3.98, 3.55), (3.98, 3.75), (3.7, 3.82)], segs=48), turned(M, 'white', [(3.70, 3.7), (3.25, 7.6), (2.75, 11.4)], segs=48)]
    for o in (P[0], P[2]):
        C.uv_cyl(o, 2.4)
    rr = lambda z: 4.3 - 0.142 * z if z < 3.6 else 3.7 - (z - 3.7) * 0.123
    # doors front and back, windows climbing round with the stair
    for a in (0, 180):
        D = door(M, 0, 1.3, 2.4, y=-0.12, t=0.24) + [archivolt(M, 'dressed', 0, 1.3, 1.75, 'round', -0.02, 0.22, 0.2, jamb=0.0), box(M, 'black', (1.4, 0.05, 2.4), (0, 0.16, 1.2), 0.005, 1)]
        P += [at(at(o, (0, -4.32, 0), None), (0, 0, 0), RZ(a)) for o in D]
    for a, z in ((52, 1.6), (-48, 5.3), (24, 6.0), (100, 5.6), (150, 7.6), (-110, 7.2), (0, 8.9), (-150, 5.2), (75, 9.2)):
        W = window(M, -0.36, 0.36, -0.5, 0.5, y=0, t=0.16, bars=(1, 1), surround='dressed') + [box(M, 'dressed', (1.0, 0.5, 1.3), (0, 0.32, 0), 0.02, 1)]
        P += [at(at(o, (0, -rr(z) - 0.17, z), None), (0, 0, 0), RZ(a)) for o in W]
    # the stage
    zs, n = 3.62, 20
    P.append(C.lathe('stage', [(3.3, zs), (5.05, zs), (5.05, zs + 0.09), (3.3, zs + 0.09)], segs=n * 2, mat=M['plank'], smooth=False))
    for k in range(n):
        a = TAU * k / n
        c, s = math.cos(a), math.sin(a)
        P.append(C.tube('strut', [(c * 3.72, s * 3.72, zs - 1.3), (c * 4.85, s * 4.85, zs - 0.03)], radius=0.065, mat=M['oak'], res=1, bevel_res=1, smooth_path=False))
        P.append(at(box(M, 'oak', (1.75, 0.13, 0.15), (4.25, 0, zs - 0.07), 0.01, 1), (0, 0, 0), RZ(360 * k / n)))
        P.append(at(box(M, 'oak', (0.09, 0.09, 1.02), (4.95, 0, zs + 0.58), 0.01, 1), (0, 0, 0), RZ(360 * k / n)))
        for h in (0.55, 1.05):
            b = TAU * (k + 1) / n
            P.append(C.tube('rail', [(c * 4.95, s * 4.95, zs + h), (math.cos(b) * 4.95, math.sin(b) * 4.95, zs + h)], radius=0.04, mat=M['oak'], res=1, bevel_res=1, smooth_path=False))
    # the cap: an upturned boat of shakes laid in courses, on its curb
    P.append(turned(M, 'oak', [(2.70, 11.3), (3.02, 11.35), (3.02, 11.7), (2.8, 11.75)], segs=48))
    sec, nC = [], 12
    for i in range(nC + 1):
        t = i / nC
        for lap in (0.05, 0.0):
            if i == nC and lap == 0.05:
                continue
            w, z = 2.95 * math.cos(t * math.pi / 2 * 0.98) ** 0.8 + lap, 11.62 + 2.75 * math.sin(t * math.pi / 2)
            sec.append((w, z - (0.03 if lap else 0)))
    ring = []
    for w, z in sec:
        ring.append([((w * math.sin(TAU * k / 40)), (w * (1.18 if math.cos(TAU * k / 40) > 0 else 1.05)) * -math.cos(TAU * k / 40) * -1, z) for k in range(40)])
    P.append(C.loft('cap', ring, M['shake'], cap_end=True, smooth=False, closed=True))
    C.uv_cyl(P[-1], 1.8)
    P += [box(M, 'plank', (1.7, 0.18, 1.7), (0, -2.92, 12.75), 0.03, 1), at(C.lathe('axle', [(0, -0.9), (0.26, -0.9), (0.26, 0.9), (0, 0.9)], segs=16, mat=M['oak']), (0, -2.7, 13.1), RX(90))]
    for s in (-1, 1):
        P.append(beam(M, (s * 0.95, 11.9), (0, 14.3), 0.18, 0.12, y=-3.0))
        P.append(C.tube('tail', [(s * 1.6, 2.4, 12.2), (0, 6.3, 5.9)], radius=0.10, mat=M['oak'], res=1, bevel_res=2, smooth_path=False))
    P += [C.tube('tailpole', [(0, 3.0, 12.7), (0, 6.6, 5.4)], radius=0.14, mat=M['oak'], res=1, bevel_res=2, smooth_path=False), turned(M, 'gold', [(0, 14.3), (0.13, 14.4), (0.18, 14.6), (0.1, 14.8), (0.03, 14.9), (0.025, 15.7), (0, 15.7)], segs=12)]
    R = random.Random(5)
    for k in range(4):   # sacks and a millstone by the door
        P.append(at(C.lathe('sack', [(0, 0), (0.30, 0.03), (0.36, 0.25), (0.33, 0.6), (0.16, 0.78), (0.10, 0.84), (0.19, 0.95), (0, 0.93)], segs=16, mat=M['sack']), (1.35 + 0.62 * (k % 3) + R.uniform(-.04, .04), -4.35 - 0.1 * (k % 2), 0.02 if k < 3 else 0.02), RZ(50 * k)))
    P.append(at(C.lathe('stone', [(0.12, -0.13), (0.72, -0.13), (0.74, 0), (0.72, 0.13), (0.12, 0.13), (0.12, -0.13)], segs=36, mat=M['dressed'], smooth=False), (-1.75, -4.38, 0.72), RX(78)))
    return P, 'Latveria: the windmill', {'origin': (0, 0, 0)}, {}, {'dir': (0.7, -1.0, 0.16), 'zoom': 0.95}


def lat_sails():
    """The windmill's four sails, latticed, with canvas on the driving side. Origin: the hub; they turn about Y."""
    M = F.Lazy()
    P = [at(C.lathe('hub', [(0, -0.42), (0.30, -0.42), (0.36, -0.2), (0.36, 0.25), (0, 0.25)], segs=16, mat=M['oak']), (0, 0, 0), RX(90))]
    for k in range(4):
        A = [box(M, 'oak', (0.20, 0.20, 8.3), (0, -0.05 - 0.16 * (k % 2), 4.15), 0.02, 1)]
        y = -0.05 - 0.16 * (k % 2)
        for i in range(17):
            z = 1.5 + i * 0.41
            tw = rad(20 - 14 * i / 16)
            A.append(at(box(M, 'oak', (2.15, 0.05, 0.06), (0.62, 0, 0), 0.006, 1), (0, y, z), RZ(-math.degrees(tw))))
        for u in (-0.42, 0.62, 1.15, 1.66):
            pts = [(u * math.cos(rad(20 - 14 * i / 16)), y - u * math.sin(rad(20 - 14 * i / 16)), 1.5 + i * 0.41) for i in range(17)]
            A.append(C.tube('stile', pts, radius=0.028, mat=M['oak'], res=1, bevel_res=0, smooth_path=False))
        V, Q = [], []
        for i in range(17):
            tw = rad(20 - 14 * i / 16)
            V.append([(u * math.cos(tw), y - u * math.sin(tw) - 0.05 - 0.07 * math.sin(math.pi * (u - 0.1) / 1.56) * (0.6 + 0.4 * math.sin(i * 2.4) ** 2), 1.5 + i * 0.41) for u in (0.12, 0.5, 0.9, 1.3, 1.66)])
        for a, b in zip(V, V[1:]):
            for p, q, r, s in zip(a, a[1:], b[1:], b):
                Q.append([p, q, r, s])
        A.append(mesh(M, 'sail', Q, 1.4, 'canvas'))
        P += [at(o, (0, 0, 0), RY(90 * k)) for o in A]
    return P, "Latveria: the windmill's sails", {'origin': (0, 0, 0)}, {}, {'dir': (0.4, -1.0, 0.1), 'zoom': 1.0}


def mill_back(M, W, D, z, h, R):
    """The mill's back to the road: the same oak frame and three windows upstairs, a plinth and two barred lights in the rubble below."""
    x0, x1 = -W / 2, W / 2
    ops = [(c - 0.5, c + 0.5, z + 0.95, z + 2.1) for c in (-2.9, 0, 2.9)]
    P = [wall(M, 'white', x0, x1, z, z + h, ops, 0, 0.2)]
    for i, o in enumerate(ops):
        P += window(M, *o, t=0.2, bars=(1, 2), sill='oak', shutters='green', flowers=i == 1, R=R)
    P += framing(M, x0, x1, z, z + h, 0, [x0 + 0.11, -1.45, 1.45, x1 - 0.11], [(-1.35, -0.75), (1.35, 0.75)], [(x0, x1, z + 0.86)], R=R)
    P += [box(M, 'dressed', (W + 0.1, 0.16, 0.5), (0, -0.05, 0.2), 0.03, 1, uv=1.4), box(M, 'dressed', (W, 0.1, 0.2), (0, -0.03, z - 0.1), 0.02, 1, uv=1.4)]
    for c in (-2.4, 2.4):
        P += [box(M, 'iron', (0.7, 0.02, 0.8), (c, -0.012, 1.9), 0, 1)] + [box(M, 'dressed', q, p, 0.02, 1, uv=1.0) for q, p in (((1.1, 0.14, 0.2), (c, -0.04, 2.4)), ((1.1, 0.18, 0.14), (c, -0.06, 1.43)), ((0.18, 0.12, 0.8), (c - 0.44, -0.03, 1.9)), ((0.18, 0.12, 0.8), (c + 0.44, -0.03, 1.9)))]
        P += [box(M, 'oak', (0.035, 0.035, 0.8), (c - 0.2 + 0.2 * i, -0.05, 1.9), 0, 1) for i in range(3)]
    return [at(o, (0, D, 0), RZ(180)) for o in P]


def lat_watermill():
    """The watermill: rubble to the first floor, oak frame over, a big tiled roof with a hoist gable; its flank stands over the river for the wheel."""
    M = F.Lazy()
    R = random.Random(23)
    W, D, H = 9.0, 11.0, 3.4
    x0, x1 = -W / 2, W / 2
    ops = [(-0.7, 0.9, 0, 1.9, 'round'), (-3.6, -2.2, 1.1, 2.1, 'flat'), (2.1, 3.5, 1.1, 2.1, 'flat')]
    P = [wall(M, 'rubble', x0, x1, 0, H, ops, 0, 0.45, 2.2), shell(M, 'rubble', x0, x1, 0, D, -3.0, H, 2.2), mesh(M, 'rubble', [[(x0, 0, -3), (x1, 0, -3), (x1, 0, 0), (x0, 0, 0)]], 2.2)]
    P += door(M, 0.1, 1.6, 2.7, t=0.42) + [archivolt(M, 'dressed', 0.1, 1.6, 1.9, 'round', 0, 0.24, 0.1, jamb=0)]
    for o in ops[1:]:
        P += window(M, *o[:4], t=0.4, bars=(2, 1), flowers=True, R=R) + [archivolt(M, 'dressed', (o[0] + o[1]) / 2, o[1] - o[0], o[3], 'flat', 0, 0.17, 0.07)]
    z, h, y = H, 2.8, -0.45
    P += L.jetty(M, x0, x1, 0, z + 0.02, n=8)
    ops = [(-3.3, -2.2, z + 0.95, z + 2.15), (-0.55, 0.55, z + 0.95, z + 2.15), (2.2, 3.3, z + 0.95, z + 2.15)]
    P.append(wall(M, 'white', x0, x1, z, z + h, ops, y, 0.2))
    for i, o in enumerate(ops):
        P += window(M, *o, y=y, t=0.2, bars=(1, 2), sill='oak', shutters='green', flowers=i == 1, R=R)
    P += framing(M, x0, x1, z, z + h, y, [x0 + 0.11, -3.9, -1.5, 1.5, 3.9, x1 - 0.11], [(-1.4, -0.75), (1.4, 0.75)], [(x0, x1, z + 0.86)], R=R)
    P += side_windows(M, 'white', x0, y, D, [z], -1, z, z + h) + side_windows(M, 'white', x1, y, D, [z], 1, z, z + h)
    P += side_frame(M, x0, y, D, [(z, z + h)], -1, R) + side_frame(M, x1, y, D, [(z, z + h)], 1, R)
    P += [mesh(M, 'oak', [[(x0, y, z), (x0, 0.1, z), (x1, 0.1, z), (x1, y, z)]], 1.0), *mill_back(M, W, D, z, h, R)]
    z += h
    r, zr = gable_roof(M, 'tile', x0, x1, y, D, z, 50)
    P += r + [gable_wall(M, 'white', x0, x1, z, zr, y), gable_wall(M, 'white', x0, x1, z, zr, D, True)]
    P += [beam(M, (x0, z + 0.1), (x1, z + 0.1), 0.24, 0.1, y=y, R=R), beam(M, (-2.4, z + 2.2), (2.4, z + 2.2), 0.2, 0.09, y=y, R=R), beam(M, (0, z + 2.2), (0, zr - 0.3), 0.2, 0.09, y=y, R=R)]
    for s in (-1, 1):
        P += [beam(M, (s * 0.75, z + 0.2), (s * 0.75, z + 2.15), 0.18, 0.08, y=y, R=R), beam(M, (s * 3.2, z + 0.2), (s * 0.85, z + 2.0), 0.18, 0.07, y=y, R=R)]
    B = [beam(M, (x0, z + 0.1), (x1, z + 0.1), 0.24, 0.1, R=R), beam(M, (-2.4, z + 2.2), (2.4, z + 2.2), 0.2, 0.09, R=R), beam(M, (0, z + 2.2), (0, zr - 0.3), 0.2, 0.09, R=R), beam(M, (-0.95, z + 0.2), (-0.95, z + 2.15), 0.18, 0.08, R=R), beam(M, (0.95, z + 0.2), (0.95, z + 2.15), 0.18, 0.08, R=R)]
    B += [beam(M, (s * 3.2, z + 0.2), (s * 1.0, z + 2.0), 0.18, 0.07, R=R) for s in (-1, 1)] + [box(M, 'plank', (1.7, 0.08, 1.5), (0, -0.03, z + 1.12), 0.015, 1), box(M, 'iron', (1.5, 0.03, 0.06), (0, -0.08, z + 0.75), 0.008, 1), box(M, 'iron', (1.5, 0.03, 0.06), (0, -0.08, z + 1.55), 0.008, 1)]
    P += [at(o, (0, D, 0), RZ(180)) for o in B]
    P += [box(M, 'plank', (1.25, 0.1, 1.75), (0, y - 0.03, z + 1.15), 0.015, 1), box(M, 'oak', (0.22, 1.5, 0.24), (0, y - 0.75, zr - 0.8), 0.02, 1), pipe(M, 'iron', [(0, y - 1.3, zr - 0.95), (0, y - 1.3, z - 1.2)], 0.015)]
    P.append(at(C.lathe('sack', [(0, 0), (0.30, 0.03), (0.36, 0.25), (0.33, 0.6), (0.16, 0.78), (0.10, 0.84), (0.19, 0.95), (0, 0.93)], segs=16, mat=M['sack']), (0, y - 1.3, z - 2.1), None))
    P += chimney(M, 2.6, D * 0.6, z + 1.2, zr + 0.8) + bracket_lantern(M, 1.45, 0, 2.95)
    # the wheel's bearings: a stone pier out in the water and a heavy beam from the wall
    hx, hy, hz = WHEEL_HUB
    P += [box(M, 'dressed', (0.8, 1.5, 3.7), (hx - 1.15, hy, hz - 2.05), 0.05, 2, uv=1.2), box(M, 'iron', (0.5, 0.5, 0.3), (hx - 1.15, hy, hz - 0.1), 0.03, 1), box(M, 'dressed', (0.5, 1.4, 1.0), (x0 - 0.1, hy, hz - 0.3), 0.04, 2, uv=1.2)]
    P += logs(M, 3.2, -0.55, 0, 2.2, 8, 4, R)
    return P, 'Latveria: the watermill', {'origin': (0, 0, 0)}, {}, {'dir': (-0.8, -1.0, 0.25), 'zoom': 0.95}


def lat_wheel():
    """An undershot wheel, 4.6 m across, black with water. Origin: its axle; it turns about X."""
    M = F.Lazy()
    P = [at(C.lathe('axle', [(0, -1.5), (0.2, -1.5), (0.2, 1.5), (0, 1.5)], segs=14, mat=M['wetwood']), (0, 0, 0), RY(90))]
    for x in (-0.62, 0.62):
        P.append(at(C.lathe('rim', [(1.98, -0.07), (2.26, -0.07), (2.26, 0.07), (1.98, 0.07), (1.98, -0.07)], segs=48, mat=M['wetwood'], smooth=False), (x, 0, 0), RY(90)))
        P.append(at(C.lathe('hub', [(0.18, -0.12), (0.42, -0.12), (0.42, 0.12), (0.18, 0.12)], segs=16, mat=M['wetwood'], smooth=False), (x, 0, 0), RY(90)))
        for k in range(8):
            P.append(at(box(M, 'wetwood', (0.12, 0.16, 1.75), (x, 0, 1.2), 0.012, 1), (0, 0, 0), RX(45 * k)))
    for k in range(24):
        P.append(at(box(M, 'wetwood', (1.4, 0.05, 0.56), (0, 0, 2.12), 0.008, 1), (0, 0, 0), RX(15 * k)))
    return P, "Latveria: the watermill's wheel", {'origin': (0, 0, 0)}, {}, {'dir': (-1.0, -0.6, 0.2), 'zoom': 1.0}


def lat_farm():
    """A farmhouse: a long low house of rubble and oak under one great shake roof with two dormers, porch, bench, log pile, water butt."""
    M = F.Lazy()
    R = random.Random(37)
    W, D, H = 13.0, 8.0, 2.9
    x0, x1 = -W / 2, W / 2
    ops = [(-1.5, -0.3, 0, 1.7, 'round'), (-5.4, -4.2, 0.95, 2.05), (-3.6, -2.4, 0.95, 2.05), (1.0, 2.2, 0.95, 2.05), (3.6, 4.8, 0.95, 2.05)]
    P = [wall(M, 'white', x0, x1, 0, H, ops, 0, 0.34, 1.8), box(M, 'rubble', (4.95, 0.16, 0.62), (-4.02, -0.05, 0.31), 0.03, 1, uv=1.6), box(M, 'rubble', (6.75, 0.16, 0.62), (3.12, -0.05, 0.31), 0.03, 1, uv=1.6)]
    P += side_windows(M, 'white', x0, 0, D, [0], -1, 0, H) + side_windows(M, 'white', x1, 0, D, [0], 1, 0, H) + [mesh(M, 'white', [[(x1, D, 0), (x0, D, 0), (x0, D, H), (x1, D, H)]], 1.6)]
    P += door(M, -0.9, 1.2, 2.3, t=0.34) + [archivolt(M, 'dressed', -0.9, 1.2, 1.7, 'round', 0, 0.2, 0.09, jamb=0)]
    for i, o in enumerate(ops[1:]):
        P += window(M, *o, t=0.32, bars=(1, 1), shutters='green', flowers=i % 2 == 0, R=R)
    # one roof the long way: eaves front and back, hipped gables of boards
    ze, k, ov = H, math.tan(rad(48)), 0.75
    zl, zr = ze - ov * k, ze + D / 2 * k
    a, b = x0 - 0.55, x1 + 0.55
    P += [roof_side(M, 'shake', (a, -ov, zl), (b, -ov, zl), (b, D / 2, zr), (a, D / 2, zr), step=0.36, thick=0.06, tooth=0.05), roof_side(M, 'shake', (b, D + ov, zl), (a, D + ov, zl), (a, D / 2, zr), (b, D / 2, zr), step=0.36, thick=0.06, tooth=0.05)]
    P += ridge(M, 'shake', (a, D / 2, zr + 0.03), (b, D / 2, zr + 0.03), 0.15)
    P.append(mesh(M, 'oak', [[(a, -ov, zl - 0.02), (a, D / 2, zr - 0.02), (b, D / 2, zr - 0.02), (b, -ov, zl - 0.02)], [(b, D + ov, zl - 0.02), (b, D / 2, zr - 0.02), (a, D / 2, zr - 0.02), (a, D + ov, zl - 0.02)]], 1.2))
    for sx, x in ((-1, x0), (1, x1)):
        G = [mesh(M, 'plank', [[(0, 0, ze), (D, 0, ze), (D / 2, 0, zr - 0.05)]], 1.2), beam(M, (0, ze), (D, ze), 0.24, 0.12), beam(M, (D * .24, ze + D * .24 * k), (D * .76, ze + D * .24 * k), 0.18, 0.1)] + window(M, D / 2 - 0.45, D / 2 + 0.45, ze + 0.5, ze + 1.5, y=-0.2, t=0.18, bars=(1, 1), sill='oak')
        P += [at(o, (x, 0 if sx > 0 else D, 0), RZ(90 if sx > 0 else -90)) for o in G]
        for s in (-1, 1):
            q = [beam(M, (D / 2, zr - 0.12), (D / 2 + s * (D / 2 + ov), zl - 0.12), 0.26, 0.07)]
            P += [at(o, (x + sx * 0.52, 0 if sx > 0 else D, 0), RZ(90 if sx > 0 else -90)) for o in q]
    for i in range(14):
        P.append(box(M, 'oak', (0.13, ov + 0.1, 0.14), (x0 + 0.4 + i * (W - 0.8) / 13, -ov / 2, zl + 0.13), 0.012, 1))
    for c in (-3.6, 3.0):
        P += dormer(M, 'shake', 'plank', c, 0.75, ze + 0.55, 1.5, 1.25, 2.4)
    P += chimney(M, 0.6, D / 2 + 0.3, ze + 2.0, zr + 1.0) + chimney(M, x1 - 1.2, D / 2, ze + 2.0, zr + 0.8)
    # the porch
    for s in (-1, 1):
        P += [box(M, 'oak', (0.18, 0.18, 2.35), (-0.9 + s * 1.25, -1.75, 1.18), 0.02, 1), C.tube('brace', [(-0.9 + s * 1.25, -1.75, 1.75), (-0.9 + s * 0.75, -1.75, 2.3)], radius=0.055, mat=M['oak'], res=1, bevel_res=1, smooth_path=False)]
    P += [box(M, 'oak', (3.0, 0.2, 0.2), (-0.9, -1.75, 2.42), 0.02, 1), box(M, 'dressed', (3.1, 1.9, 0.14), (-0.9, -0.98, 0.05), 0.03, 1), roof_side(M, 'shake', (-2.6, -2.15, 2.42), (0.8, -2.15, 2.42), (0.8, -0.3, 3.15), (-2.6, -0.3, 3.15), step=0.34, thick=0.05, tooth=0.05)]
    P += [box(M, 'plank', (1.7, 0.4, 0.07), (1.65, -0.42, 0.46), 0.015, 1), box(M, 'plank', (0.08, 0.36, 0.44), (0.95, -0.42, 0.22), 0.01, 1), box(M, 'plank', (0.08, 0.36, 0.44), (2.35, -0.42, 0.22), 0.01, 1)]
    P += logs(M, 5.65, -0.55, 0, 1.6, 6, 6, R) + barrel(M, (-5.95, -0.6, 0), 1.05)
    return P, 'Latveria: a farmhouse', {'origin': (0, 0, 0)}, {}, {'dir': (0.7, -1.0, 0.3), 'zoom': 1.0}


def hay_spill(M, R, z0):
    """Hay forked up into the loft and hanging out over the sill in tufts."""
    def top(x, y):
        return 0.52 * math.sqrt(max(0, 1 - (x / 0.78) ** 2)) * (1 - 0.5 * max(0, -y / 0.34) ** 2) + 0.05 * math.sin(9 * x + 1) * math.cos(11 * y)
    F_, nx, ny = [], 26, 12
    g = [[(-0.72 + 1.44 * i / nx, 0.05 - 0.40 * j / ny, 0) for i in range(nx + 1)] for j in range(ny + 1)]
    for row in g:
        for i, (x, y, _) in enumerate(row):
            hang = 0.34 * max(0, (-y - 0.16) / 0.2) ** 1.5 * (0.6 + 0.4 * math.sin(7 * x + 2))
            row[i] = (x, y, z0 + top(x, y) * (1 if y > -0.16 else max(0, 1 - (-y - 0.16) / 0.2) ** 0.6) - hang)
    for j in range(ny):
        for i in range(nx):
            F_.append([g[j][i], g[j + 1][i], g[j + 1][i + 1], g[j][i + 1]])
    P, Q = [mesh(M, 'straw', F_, 1.6, 'hay')], {'hay': [], 'hay_d': [], 'hay_l': []}
    for k in range(700):
        i, j = R.randrange(nx), R.randrange(ny)
        x, y, z = g[j][i]
        a, l, w = R.gauss(-math.pi / 2, .8), R.uniform(.12, .36), R.uniform(.003, .006)
        dx, dy = l * math.cos(a), min(0, l * math.sin(a)) * 0.6
        Q[R.choice(('hay', 'hay_l', 'hay_l', 'hay_d'))].append([(x - w, y, z), (x + w, y, z), (x + dx, y + dy, z + 0.03 - l * R.uniform(.1, .8) * (0.3 + j / ny))])
    return P + [mesh(M, k, q, 1.0, 'stalks') for k, q in Q.items() if q]


def lat_barn():
    """A great barn: oak posts and tarred boards on a rubble foot, a pair of cart doors, one standing open on the hay."""
    M = F.Lazy()
    R = random.Random(41)
    W, D, H = 9.0, 14.0, 4.2
    x0, x1 = -W / 2, W / 2
    P = []

    def boards(w, z0, z1, gap=None):
        n, o = int(w / 0.27), []
        for i in range(n):
            x = (i + .5) * w / n
            if gap and gap[0] < x < gap[1]:
                if gap[2] < z1:
                    o.append(box(M, 'shake', (w / n - 0.015, 0.05, z1 - gap[2]), (x, R.uniform(-.012, .012), (z1 + gap[2]) / 2), 0.006, 1))
                continue
            o.append(box(M, 'shake', (w / n - 0.015, 0.05, z1 - z0), (x, R.uniform(-.012, .012), (z0 + z1) / 2), 0.006, 1))
        return o
    fr = boards(W, 0.6, H, (2.7, 6.3, 3.7)) + [mesh(M, 'black', [[(0, 0.06, 0.6), (2.7, 0.06, 0.6), (2.7, 0.06, H), (0, 0.06, H)], [(6.3, 0.06, 0.6), (W, 0.06, 0.6), (W, 0.06, H), (6.3, 0.06, H)]], 1.0)]
    P += [at(o, (x0, 0, 0), None) for o in fr]
    for a, w, x, y in ((90, D, x1, 0), (-90, D, x0, D), (180, W, x1, D)):
        q = boards(w, 0.6, H) + [box(M, 'rubble', (w + 0.1, 0.3, 0.65), (w / 2, 0.05, 0.32), 0.03, 1, uv=1.8), mesh(M, 'black', [[(0, 0.06, 0.6), (w, 0.06, 0.6), (w, 0.06, H), (0, 0.06, H)]], 1.0), beam(M, (0, H - 0.12), (w, H - 0.12), 0.24, 0.1)]
        q += [beam(M, (w * f, 0.6), (w * f, H), 0.22, 0.1) for f in ([0.01, 0.25, 0.5, 0.75, 0.99] if w > 10 else [0.01, 0.33, 0.66, 0.99])]
        P += [at(o, (x, y, 0), RZ(a)) for o in q]
    for s in (-1, 1):
        P += [box(M, 'rubble', (2.75, 0.3, 0.65), (s * 3.17, 0.05, 0.32), 0.03, 1, uv=1.8), beam(M, (s * 1.9, 0), (s * 1.9, H), 0.26, 0.12), beam(M, (s * 4.4, 0.6), (s * 4.4, H), 0.22, 0.1), beam(M, (s * 4.3, 0.8), (s * 2.05, H - 0.3), 0.18, 0.08)]
    P.append(beam(M, (x0, 3.78), (x1, 3.78), 0.26, 0.12))
    # inside, as far as the open door shows: floor, a loft edge, hay to the roof
    P += [mesh(M, 'plank', [[(-1.9, 0.05, 0.04), (1.9, 0.05, 0.04), (1.9, 7, 0.04), (-1.9, 7, 0.04)]], 1.4), mesh(M, 'black', [[(-1.95, 0.1, 0), (-1.95, 7, 0), (-1.95, 7, 4), (-1.95, 0.1, 4)], [(1.95, 7, 0), (1.95, 0.1, 0), (1.95, 0.1, 4), (1.95, 7, 4)], [(-1.95, 7, 0), (1.95, 7, 0), (1.95, 7, 4), (-1.95, 7, 4)]], 1.0)]
    for i in range(3):
        for j in range(3 - i):
            P.append(at(box(M, 'hay' if (i + j) % 2 else 'hay_d', (1.15, 0.8, 0.6), (0, 0, 0), 0.05, 2), (-1.2 + j * 1.18 + i * 0.5, 3.0 + 0.2 * i, 0.36 + 0.6 * i), RZ(R.uniform(-5, 5))))
    for s, op in ((-1, 8), (1, 104)):       # the doors: ledged and braced, hung at the posts
        Dn = [box(M, 'plank', (0.29, 0.06, 3.5), (0.16 + 0.3 * i, 0, 1.8), 0.008, 1) for i in range(6)] + [box(M, 'oak', (1.75, 0.06, 0.18), (0.9, -0.055, z), 0.01, 1) for z in (0.45, 1.8, 3.2)] + [beam(M, (0.1, 0.5), (1.7, 3.1), 0.16, 0.05, y=-0.03)] + [box(M, 'iron', (1.0, 0.015, 0.07), (0.5, -0.09, z), 0.004, 1) for z in (0.45, 3.2)]
        for o in Dn:
            if s > 0:
                o = at(o, (0, 0, 0), RZ(180))
            P.append(at(o, (s * 1.78, -0.12, 0), RZ(s * op if s > 0 else -op)))
    r, zr = gable_roof(M, 'shake', x0, x1, 0, D, H, 47, 0.6, 0.05)
    P += r
    for y, bk in ((0, False), (D, True)):
        g = []
        n = 33
        for i in range(n):
            x = -W / 2 + (i + .5) * W / n
            h = (W / 2 - abs(x)) * math.tan(rad(47))
            if not (abs(x) < 0.75 and not bk) or h < 1:
                g.append(box(M, 'shake', (W / n - 0.015, 0.05, max(0.05, h - 0.05)), (x, R.uniform(-.012, .012), H + h / 2), 0.006, 1))
            else:
                g += [box(M, 'shake', (W / n - 0.015, 0.05, h - 2.45), (x, 0, H + 2.4 + (h - 2.4) / 2), 0.006, 1), box(M, 'shake', (W / n - 0.015, 0.05, 0.7), (x, 0, H + 0.35), 0.006, 1)]
        g += [beam(M, (x0, H + 0.02), (x1, H + 0.02), 0.26, 0.12), mesh(M, 'black', [[(x0, 0.06, H), (x1, 0.06, H), (0, 0.06, zr - 0.1)]], 1.0)]
        if not bk:
            g += hay_spill(M, R, H + 0.68) + [box(M, 'oak', (0.2, 1.4, 0.24), (0, -0.75, zr - 0.7), 0.02, 1), pipe(M, 'iron', [(0, -1.25, zr - 0.8), (0, -1.25, H + 1.2)], 0.014)]
        P += [at(o, (0, y, 0), RZ(180) if bk else None) for o in g]
    # round the back: a boarded wicket door with its strap hinges, and a shuttered hatch up in the gable
    B = [box(M, 'oak', (0.14, 0.12, 2.15), (sx * 0.56, -0.05, 1.07), 0.012, 1) for sx in (-1, 1)] + [box(M, 'oak', (1.36, 0.13, 0.16), (0, -0.055, 2.2), 0.012, 1)]
    B += [box(M, 'plank', (0.19, 0.05, 2.05), (-0.4 + 0.2 * i, -0.06, 1.05), 0.008, 1) for i in range(5)] + [box(M, 'iron', (0.8, 0.014, 0.06), (-0.05, -0.095, z), 0.004, 1) for z in (0.45, 1.7)]
    B2 = [box(M, 'oak', (0.10, 0.12, 1.5), (sx * 0.62, -0.06, H + 1.45), 0.01, 1) for sx in (-1, 1)] + [box(M, 'oak', (1.42, 0.13, 0.12), (0, -0.065, H + z), 0.01, 1) for z in (0.7, 2.2)]
    B2 += [box(M, 'plank', (0.185, 0.045, 1.38), (-0.48 + 0.193 * i, -0.055, H + 1.45), 0.008, 1) for i in range(6)] + [box(M, 'oak', (1.1, 0.035, 0.1), (0, -0.09, H + z), 0.006, 1) for z in (1.0, 1.9)]
    P += [at(o, (-1.2, D + 0.03, 0), RZ(180)) for o in B] + [at(o, (0, D + 0.03, 0), RZ(180)) for o in B2]
    return P, 'Latveria: a barn', {'origin': (0, 0, 0)}, {}, {'dir': (0.65, -1.0, 0.25), 'zoom': 1.0}


def lat_chapel():
    """The hill chapel: whitewashed, stone quoins, a west tower with an onion dome of green copper, small round-headed windows, an apse."""
    M = F.Lazy()
    P = []
    T, TH = 2.1, 11.5
    for a in range(4):
        ops = [(-0.65, 0.65, 0, 1.9, 'round')] if a == 0 else []
        ops += [(-0.55, 0.55, 8.4, 9.7, 'round')] + ([(-0.3, 0.3, 4.6, 5.6, 'round')] if a != 2 else [])
        q = [wall(M, 'white', -T, T, 0, TH, ops, 0, 0.5, 1.8), archivolt(M, 'dressed', 0, 1.1, 9.7, 'round', 0, 0.16, 0.08, jamb=8.4)]
        for k in range(6):
            q.append(at(box(M, 'oak', (1.06 if k < 4 else 0.7, 0.36, 0.05), (0, 0, 0), 0.008, 1), (0, 0.3, 8.6 + k * 0.27), RX(35)))
        if a != 2:
            q += [archivolt(M, 'dressed', 0, 0.6, 5.6, 'round', 0, 0.12, 0.06, jamb=4.6), mesh(M, 'stained', [[(-0.3, 0.35, 4.6), (0.3, 0.35, 4.6), (0.3, 0.35, 5.9), (-0.3, 0.35, 5.9)]], 1.0)]
        for i in range(15):
            for s in (-1, 1):
                q.append(box(M, 'dressed', (0.62 if i % 2 else 0.4, 0.08, 0.40), (s * (T - (0.31 if i % 2 else 0.2) + 0.04), -0.01, 0.95 + i * 0.44), 0.02, 1))
        q += [box(M, 'dressed', (2 * T + 0.4, 0.3, 0.22), (0, -0.06, z), 0.04, 2) for z in (0.35, 7.6, TH - 0.1)]
        P += [at(o, (T * math.sin(rad(a * 90)), T - T * math.cos(rad(a * 90)), 0), RZ(a * 90)) for o in q]
    P += door(M, 0, 1.3, 2.55, t=0.45, steps=3) + [archivolt(M, 'dressed', 0, 1.3, 1.9, 'round', 0, 0.26, 0.14, jamb=0)]
    dome = [(2.45, 0), (2.3, 0.18), (1.75, 0.55), (1.45, 0.95), (1.5, 1.3), (1.85, 1.75), (2.05, 2.3), (1.9, 2.95), (1.4, 3.6), (0.8, 4.15), (0.38, 4.7), (0.2, 5.4), (0.12, 6.0)]
    o = C.lathe('dome', [(r, z) for r, z in dome], segs=8, mat=M['copper'], smooth=False)
    P.append(at(o, (0, T, TH), RZ(22.5)))
    C.uv_cyl(P[-1], 1.6)
    for k in range(8):
        a = TAU * (k + .5) / 8 + rad(22.5) - TAU / 16
        P.append(C.tube('rib', [((r + 0.02) * math.cos(a), T + (r + 0.02) * math.sin(a), TH + z) for r, z in dome], radius=0.045, mat=M['copper'], res=1, bevel_res=1, smooth_path=False))
    P += [turned(M, 'gold', [(0, 0), (0.12, 0.02), (0.25, 0.25), (0.12, 0.48), (0.04, 0.55), (0, 0.55)], (0, T, TH + 5.95), segs=18), box(M, 'gold', (0.09, 0.09, 1.3), (0, T, TH + 7.1), 0.01, 1), box(M, 'gold', (0.75, 0.09, 0.09), (0, T, TH + 7.35), 0.01, 1)]
    # nave
    HW, y0, y1, H = 3.6, 3.4, 13.4, 5.0
    N = y1 - y0
    for sx in (-1, 1):
        ops = [(N * f - 0.45, N * f + 0.45, 1.9, 3.5, 'round') for f in (0.2, 0.5, 0.8)]
        q = [wall(M, 'white', 0, N, 0, H, ops, 0, 0.4, 1.8), box(M, 'dressed', (N, 0.2, 0.4), (N / 2, -0.03, 0.2), 0.03, 1), box(M, 'dressed', (N, 0.3, 0.2), (N / 2, -0.08, H - 0.1), 0.04, 2)]
        for i, o in enumerate(ops):
            c = (o[0] + o[1]) / 2
            q += [archivolt(M, 'dressed', c, 0.9, 3.5, 'round', 0, 0.16, 0.08, jamb=1.9), mesh(M, 'stained_r' if i == 1 else 'stained', [[(o[0], 0.28, 1.9), (o[1], 0.28, 1.9), (o[1], 0.28, 4.0), (o[0], 0.28, 4.0)]], 1.0), box(M, 'dressed', (1.2, 0.3, 0.12), (c, -0.05, 1.86), 0.02, 1), box(M, 'iron', (0.03, 0.03, 1.95), (c, 0.24, 2.9), 0.004, 1)] + [box(M, 'iron', (0.9, 0.03, 0.03), (c, 0.24, z), 0.004, 1) for z in (2.4, 2.9, 3.4)]
        P += [at(o, (sx * HW, y0 if sx > 0 else y1, 0), RZ(90 if sx > 0 else -90)) for o in q]
    r, zr = gable_roof(M, 'shake', -HW, HW, y0 + 0.4, y1, H, 50, 0.4, 0.05, barge=False)
    P += r + [mesh(M, 'white', [[(-HW, y0, 0), (-T, y0, 0), (-T, y0, H), (-HW, y0, H)], [(T, y0, 0), (HW, y0, 0), (HW, y0, H), (T, y0, H)], [(HW, y1, 0), (-HW, y1, 0), (-HW, y1, H), (HW, y1, H)]], 1.8), gable_wall(M, 'white', -HW, HW, H, zr, y0), gable_wall(M, 'white', -HW, HW, H, zr, y1, True)]
    ap = [turned(M, 'white', [(2.6, 0), (2.6, 4.0)], (0, y1, 0), segs=24), turned(M, 'dressed', [(2.6, 3.9), (2.8, 3.95), (2.8, 4.15), (2.6, 4.2)], (0, y1, 0), segs=24), turned(M, 'shake', [(3.0, 3.95), (2.0, 5.0), (1.0, 5.85), (0.0, 6.4)], (0, y1, 0), segs=24)]
    C.uv_cyl(ap[0], 1.8)
    P += ap
    R = random.Random(3)
    for i in range(9):   # a few old crosses in the grass
        x, y = (-1 if i % 2 else 1) * R.uniform(5.2, 8.4), 3 + i * 1.1
        q = [box(M, 'dressed', (0.2, 0.14, 1.15), (0, 0, 0.55), 0.03, 1), box(M, 'dressed', (0.66, 0.13, 0.19), (0, 0, 0.82), 0.03, 1), box(M, 'dressed', (0.6, 0.35, 0.16), (0, 0, 0.05), 0.03, 1)]
        P += [at(o, (x, y, 0), RZ(R.uniform(-14, 14))) for o in q]
    return P, 'Latveria: the hill chapel', {'origin': (0, 0, 0)}, {}, {'dir': (0.8, -1.0, 0.2), 'zoom': 1.0}


def lat_fence():
    """Four metres of split-rail fence."""
    M = F.Lazy()
    R = random.Random(8)
    P = []
    for x in (-1.98, 0.0):
        P.append(at(box(M, 'shake', (0.13, 0.12, 1.5), (0, 0, 0.5), 0.02, 1), (x, 0, 0), RZ(R.uniform(-9, 9))))
    for z in (0.38, 0.72, 1.06):
        for x in (-1.0, 1.0):
            P.append(at(box(M, 'shake', (2.14, 0.055, 0.12), (0, 0, 0), 0.02, 1), (x, -0.08, z + R.uniform(-.03, .03)), RY(R.uniform(-1.6, 1.6))))
    return P, 'Latveria: rail fence', {'origin': (0, 0, 0)}, {}, {'dir': (0.4, -1.0, 0.25), 'zoom': 1.0}


def straw_uv(o, turns, tile):
    """The straw runs down it: a whole number of tiles round, the length of the slope up."""
    me = o.data
    uv = (me.uv_layers.active or me.uv_layers.new(name='UVMap')).data
    for p in me.polygons:
        c = p.center
        ac = math.atan2(c.y, c.x)
        for li in p.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            r, a = math.hypot(v.x, v.y), math.atan2(v.y, v.x)
            a = ac if r < 1e-3 else ac + (a - ac + math.pi) % TAU - math.pi
            uv[li].uv = (a / TAU * turns, (v.z - r * 0.85) / tile)
    return o


def lat_hayrick():
    """A hayrick drying on its pole: combed straw, sagging in courses, loose stalks all over it and a ragged skirt."""
    M = F.Lazy()
    R = random.Random(9)
    n, m = 44, 56
    prof = [(1.02, -0.05), (1.36, 0.22), (1.55, 0.7), (1.58, 1.2), (1.45, 1.75), (1.15, 2.3), (0.75, 2.8), (0.34, 3.2), (0.10, 3.4)]

    def at_(u):
        j = min(int(u), len(prof) - 2)
        t = u - j
        p0, p1, p2, p3 = (prof[max(0, min(len(prof) - 1, j + q))] for q in (-1, 0, 1, 2))
        return [0.5 * (2 * p1[i] + (p2[i] - p0[i]) * t + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t * t + (3 * p1[i] - p0[i] - 3 * p2[i] + p3[i]) * t ** 3) for i in (0, 1)]

    def lump(a, z):   # it leans a little, bulges, and each forkful laid on sags over the one below
        return 1 + 0.035 * math.sin(2 * a + 1.1) + 0.030 * math.sin(3 * a + z * 1.7) + 0.020 * math.sin(7 * a - z * 3.1) + 0.028 * (1 - ((z * 2.1 + 0.18 * math.sin(3 * a)) % 1.0))

    def skin(u, a, out=0.0):
        r, z = at_(u)
        r = r * lump(a, z) + out
        return (r * math.cos(a), r * math.sin(a), z)
    rings = [[skin(i / n * (len(prof) - 1.001), TAU * k / m) for k in range(m)] for i in range(n + 1)]
    P = [straw_uv(C.loft('hay', rings, M['straw'], cap_end=True, smooth=True, closed=True), 7, 1.35), C.tube('pole', [(0, 0, 0), (0.03, 0.02, 4.1)], radius=0.05, mat=M['shake'], res=1, bevel_res=1, smooth_path=False)]
    Q = {'hay': [], 'hay_d': [], 'hay_l': []}
    for i in range(2600):   # loose stalks lying down the slope, the skirt thickest
        u = 0.25 + R.random() ** 1.5 * (len(prof) - 1.5)
        a, l, d = R.random() * TAU, R.uniform(.14, .42), R.gauss(0, .16)
        w = R.uniform(.0035, .007)
        x, y, z = skin(u, a, 0.012)
        r1, z1 = at_(max(0.0, u - l / 0.62))
        q = r1 * lump(a + d, z1) + R.uniform(.015, .075)
        x1, y1, z1 = q * math.cos(a + d), q * math.sin(a + d), max(0.01, z1)
        c, s_ = math.cos(a), math.sin(a)
        Q[R.choice(('hay', 'hay_l', 'hay_l', 'hay_d'))].append([(x - s_ * w, y + c * w, z), (x + s_ * w, y - c * w, z), (x1, y1, z1)])
    for k, q in Q.items():
        P.append(mesh(M, k, q, 1.0, 'stalks'))
    return P, 'Latveria: a hayrick', {'origin': (0, 0, 0)}, {}, {'dir': (0.5, -1.0, 0.25), 'zoom': 1.0}


BUILDERS = {k: v for k, v in globals().items() if k.startswith('lat_') and callable(v)}
if __name__ == '__main__':
    C.run(BUILDERS)
