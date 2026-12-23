"""The port of Empire City, waterside (src/portPlan.js places it).
    .tools/blender.sh -b -t 2 --python tools/city/port.py -- con40 sts
Containers lie along X, their doors at +X. Cranes: X along the quay, the water at -Y (the game's +Z). Vehicles: nose toward -Y. The ship lies
along X, bow at -X, waterline at z 0. All our own lines, names and liveries.
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy
import civic as V
import airport as A
from civic import F, C, ST, box, at, flat, glow, letters, pipe, turned, RX, RY, RZ, TAU, Matrix, Vector
from schools import bake
from airport import quad, under, gearwheel

F.Lazy.MAKE.update({
    'cbox': lambda: C.pbr('port_box', asset='Metal032', tint=(0.8, 0.8, 0.8), mix=0.8, rough=0.55, metal=0.0, normal=0.5),
    'cwhite': lambda: C.pbr('port_reefer', asset='Metal032', tint=(0.8, 0.81, 0.81), mix=0.85, rough=0.42, metal=0.0, normal=0.3),
    'cast': lambda: C.pbr('port_casting', asset='Metal032', tint=(0.2, 0.19, 0.18), mix=0.8, rough=0.7, metal=0.4, normal=0.8),
    'cprint': lambda: flat('port_print', (0.88, 0.88, 0.85), 0.55),
    'crane': lambda: C.pbr('port_crane_blue', asset='Metal032', tint=(0.03, 0.12, 0.33), mix=0.88, rough=0.45, metal=0.1, normal=0.35),
    'cranew': lambda: C.pbr('port_crane_white', asset='Metal032', tint=(0.78, 0.79, 0.78), mix=0.88, rough=0.45, metal=0.05, normal=0.35),
    'yell': lambda: C.pbr('port_yellow', asset='Metal032', tint=(0.86, 0.5, 0.03), mix=0.9, rough=0.45, metal=0.05, normal=0.35),
    'rope': lambda: flat('port_rope', (0.05, 0.05, 0.055), 0.6, metal=0.5),
    'grate': lambda: C.pbr('port_grating', asset='Metal032', tint=(0.34, 0.35, 0.36), mix=0.8, rough=0.6, metal=0.5, normal=0.9),
    'hull': lambda: C.pbr('ship_navy', asset='Metal032', tint=(0.012, 0.035, 0.11), mix=0.9, rough=0.42, metal=0.05, normal=0.6),
    'boot': lambda: C.pbr('ship_red', asset='Metal032', tint=(0.36, 0.03, 0.02), mix=0.88, rough=0.65, metal=0.0, normal=0.8),
    'deck': lambda: C.pbr('ship_deck', asset='Metal032', tint=(0.22, 0.07, 0.045), mix=0.85, rough=0.8, metal=0.0, normal=0.8),
    'house': lambda: C.pbr('ship_white', asset='Metal032', tint=(0.82, 0.82, 0.79), mix=0.9, rough=0.4, metal=0.0, normal=0.3),
    'boat': lambda: flat('ship_lifeboat', (0.9, 0.25, 0.02), 0.35, coat=0.4),
    'oldrub': lambda: C.pbr('port_rubber', asset='Concrete034', tint=(0.03, 0.03, 0.032), mix=0.9, rough=0.9, normal=0.6),
})


def beam(m, a, b, w, h, bev=0.03, uv=0.4, roll=0.0):
    """a box girder from a to b: w across, h deep"""
    a, b = Vector(a), Vector(b)
    d = b - a
    z = Vector((0, 0, 1)) if abs(d.normalized().z) < 0.95 else Vector((0, 1, 0))
    x = d.normalized()
    y = z.cross(x).normalized()
    z = x.cross(y)
    R = Matrix((x, y, z)).transposed().to_4x4()
    ST.add(m, (d.length, w, h), (0, 0, 0), bev, Matrix.Translation((a + b) / 2) @ R @ RX(roll), uv)


def sheet(M, m, a, b, z0, z1, y, period=0.278, deep=0.036, face=-1, axis='x', horiz=False):
    """trapezoid-pressed steel sheet from a to b on the plane `y`, its ribs upright"""
    n = max(1, round((b - a) / period))
    p = (b - a) / n
    pts = []
    for k in range(n):
        for f, o in ((0.0, 0), (0.25, 0), (0.5, 1), (0.75, 1)):
            pts.append((a + (k + f) * p, o * deep))
    pts.append((b, 0))
    rows = []
    for z in ((z0, z1) if face < 0 else (z1, z0)):
        if axis == 'x':
            rows.append([(u, y - face * o, z) for u, o in pts])
        elif axis == 'y':
            rows.append([(y - face * o, -u, z) for u, o in pts])
        else:                                           # a roof: ribs run across Y, z is the height
            rows.append([(u, z, y - o) for u, o in pts])
    return C.loft('sh', rows, M[m], closed=False, smooth=False)


def print_(M, t, size, loc, m='cprint', rz=0, spacing=1.05, align='CENTER'):
    """painted lettering: flat, few points"""
    cu = bpy.data.curves.new('pr', 'FONT')
    cu.body, cu.size, cu.align_x, cu.align_y, cu.resolution_u, cu.space_character = t, size, align, 'CENTER', 2, spacing
    cu.font = bpy.data.fonts.load(F.SANS, check_existing=True)
    cu.materials.append(M[m])
    o = C.link(bpy.data.objects.new('pr', cu))
    return at(o, loc, RZ(rz) @ RX(90))


def rails(M, P, pts, h=1.05, m='yell', r=0.024, step=1.6, mid=True):
    """a guard rail along points: posts, top, knee rail and toe plate"""
    for a, b in zip(pts, pts[1:]):
        a, b = Vector(a), Vector(b)
        n = max(1, round((b - a).length / step))
        for k in range(n + 1):
            q = a + (b - a) * k / n
            beam(m, q, q + Vector((0, 0, h)), r * 1.7, r * 1.7, 0.0)
        for z in ((h, h * 0.52) if mid else (h,)):
            beam(m, a + Vector((0, 0, z)), b + Vector((0, 0, z)), r * 1.8, r * 1.8, 0.004)
        beam(m, a + Vector((0, 0, 0.06)), b + Vector((0, 0, 0.06)), 0.012, 0.12, 0.0)


def stair(M, P, a, b, w=0.8, m='grate', rail='yell'):
    """an open steel stair from a (foot) to b (head), going along X or Y"""
    a, b = Vector(a), Vector(b)
    d = b - a
    n = max(2, round(d.z / 0.21))
    f = Vector((d.x, d.y, 0)).normalized()
    s = Vector((-f.y, f.x, 0))
    for k in range(1, n + 1):
        q = a + d * (k - 0.5) / n
        beam(m, q - s * w / 2, q + s * w / 2, 0.24, 0.035, 0.004)
    for e in (-1, 1):
        o = s * e * w / 2
        beam(rail, a + o, b + o, 0.05, 0.22, 0.006)
        beam(rail, a + o + Vector((0, 0, 1)), b + o + Vector((0, 0, 1)), 0.04, 0.04, 0.004)
        for k in range(0, n + 1, 4):
            q = a + o + d * k / n
            beam(rail, q, q + Vector((0, 0, 1)), 0.035, 0.035, 0.0)


# ---------------------------------------------------------------- containers
def container(L, brand, code, H=2.59, reefer=False):
    ST.by.clear()
    M, P = F.Lazy(), []
    W, m = 2.438, ('cwhite' if reefer else 'cbox')
    hx, hy = L / 2, W / 2
    for sx in (-1, 1):
        for sy in (-1, 1):
            box(M, m, (0.13, 0.13, H - 0.2), (sx * (hx - 0.075), sy * (hy - 0.07), H / 2), 0.02, uv=0.4)
            for z in (0.06, H - 0.06):
                box(M, 'cast', (0.178, 0.162, 0.118), (sx * (hx - 0.089), sy * (hy - 0.081), z), 0.012)
                box(M, 'black', (0.09, 0.006, 0.05), (sx * (hx - 0.1), sy * (hy + 0.001), z), 0.0)
        for z, h in ((0.09, 0.14), (H - 0.07, 0.1)):
            box(M, m, (0.1, W - 0.3, h), (sx * (hx - 0.06), 0, z), 0.012)
    for sy in (-1, 1):
        box(M, m, (L - 0.3, 0.05, 0.15), (0, sy * (hy - 0.03), 0.1), 0.012)
        box(M, m, (L - 0.3, 0.06, 0.07), (0, sy * (hy - 0.035), H - 0.055), 0.015)
        if reefer:
            box(M, m, (L - 0.26, 0.03, H - 0.3), (0, sy * (hy - 0.05), H / 2 + 0.03), 0.0, uv=0.3)
            for k in range(int(L / 1.2)):
                box(M, m, (0.05, 0.02, H - 0.34), (-hx + 0.7 + k * 1.2, sy * (hy - 0.03), H / 2 + 0.03), 0.006)
        else:
            P.append(sheet(M, m, -hx + 0.14, hx - 0.14, 0.17, H - 0.09, sy * (hy - 0.012), face=sy))
        rz = 0 if sy < 0 else 180
        y = sy * (hy + 0.004)
        s = 1 if sy < 0 else -1
        P.append(print_(M, brand, 0.92 if L > 8 else 0.62, (0, y, H * 0.5), rz=rz, spacing=1.12, m='jnavy' if reefer else 'cprint'))
        P.append(print_(M, code, 0.17, (s * (hx - 1.1), y, H - 0.34), rz=rz, m='jnavy' if reefer else 'cprint'))
        for k in (-1, 1):                               # fork pockets
            if L < 8:
                box(M, 'black', (0.36, 0.01, 0.1), (k * 1.0, sy * (hy - 0.003), 0.09), 0.0)
    if reefer:
        box(M, m, (L - 0.2, W - 0.12, 0.03), (0, 0, H - 0.035), 0.0, uv=0.3)
    else:
        P.append(sheet(M, m, -hx + 0.14, hx - 0.14, -hy + 0.07, hy - 0.07, H - 0.022, 0.42, 0.02, axis='roof'))
    box(M, 'cast', (L - 0.2, W - 0.2, 0.02), (0, 0, 0.14), 0.0)
    # the blind end (or the fridge unit)
    if reefer:
        x = -hx + 0.02
        box(M, 'cwhite', (0.05, W - 0.3, H - 0.34), (x + 0.12, 0, H / 2), 0.0)
        box(M, 'dgrey', (0.05, W - 0.5, 0.85), (x + 0.08, 0, 0.72), 0.02)
        for k in range(9):
            box(M, 'cast', (0.03, W - 0.6, 0.025), (x + 0.05, 0, 0.38 + k * 0.085), 0.0)
        for y in (-0.52, 0.52):
            P.append(turned(M, 'cast', [(0.4, 0), (0.42, 0.03), (0.36, 0.05), (0.34, 0.01)], (x + 0.08, y, 1.75), RY(-90), 30))
            P.append(turned(M, 'black', [(0, 0.01), (0.35, 0.01)], (x + 0.08, y, 1.75), RY(-90), 24))
            for k in range(6):
                a = k * TAU / 6
                beam('dgrey', (x + 0.06, y, 1.75), (x + 0.06, y + 0.33 * math.cos(a), 1.75 + 0.33 * math.sin(a)), 0.012, 0.1, 0.0, roll=0)
            for r in (0.12, 0.22, 0.32):
                P.append(C.tube('gr', [(x + 0.03, y + r * math.cos(TAU * j / 20), 1.75 + r * math.sin(TAU * j / 20)) for j in range(20)], radius=0.005, mat=M['cast'], res=1, bevel_res=1, closed=True))
        box(M, 'jnavy', (0.03, 0.42, 0.26), (x + 0.06, 0.72, 1.18), 0.01)
    else:
        P.append(sheet(M, m, -hy + 0.13, hy - 0.13, 0.17, H - 0.1, -hx + 0.03, 0.29, 0.04, face=-1, axis='y'))
    # the doors: two leaves, pressed panels, four lock rods with their cams, handles and hinges
    x = hx
    for s in (-1, 1):
        box(M, m, (0.05, W / 2 - 0.16, H - 0.3), (x - 0.07, s * (W / 4 - 0.02), H / 2), 0.012, uv=0.4)
        for k in range(4):
            box(M, m, (0.03, W / 2 - 0.34, 0.34), (x - 0.04, s * (W / 4 - 0.02), 0.5 + k * (H - 0.95) / 3), 0.014)
        for u in (0.18, 0.78):
            y = s * u
            beam('zinc', (x - 0.012, y, 0.12), (x - 0.012, y, H - 0.12), 0.032, 0.032, 0.008)
            for z in (0.16, 0.7, 1.35, H - 0.16):
                box(M, 'zinc', (0.045, 0.1, 0.06), (x - 0.015, y, z), 0.008)
            beam('zinc', (x + 0.012, y, 1.05), (x + 0.012, y + s * 0.36 * (1 if u < 0.5 else -1), 1.02), 0.012, 0.035, 0.004)
        for k in range(4):
            box(M, 'cast', (0.05, 0.09, 0.1), (x - 0.03, s * (hy - 0.09), 0.42 + k * 0.58), 0.01)
    pr = 'jnavy' if reefer else 'cprint'
    for t, z, s in ((code, H - 0.42, 0.15), ('MAX GROSS  30,480 KG', H - 0.68, 0.075), ('TARE         3,750 KG', H - 0.8, 0.075), ('CU.CAP.     67.7 CU.M', H - 0.92, 0.075)):
        P.append(at(print_(M, t, s, (0, 0, 0), m=pr), (x - 0.024 + 0.03, 0.62, z), RZ(90)))
    return bake(P + ST.build(M)), 'shipping container ' + brand, {'origin': (0, 0, 0)}, {'_keep_origin': True}


# ---------------------------------------------------------------- the ship-to-shore crane
G, LX, ZP, ZB = 11.0, 8.5, 14.0, 34.0                      # half gauge, half leg spread, portal height, boom height


def bogie(M, P, x, y, m, wheels=4, gap=1.15):
    """a corner of the crane on its wheels: equaliser beams, trucks, flanged wheels, a motor"""
    box(M, m, (2.4, 0.7, 0.55), (x, y, 1.75), 0.06)
    for s in (-1, 1):
        box(M, m, (2.0, 0.55, 0.5), (x + s * 1.2, y, 1.12), 0.08)
        P.append(turned(M, 'zinc', [(0, -0.42), (0.12, -0.42), (0.12, 0.42), (0, 0.42)], (x + s * 1.2, y, 1.42), RX(90), 16))
        for w in (-0.52, 0.52):
            P.append(turned(M, 'cast', [(0, -0.12), (0.3, -0.12), (0.4, -0.11), (0.4, -0.07), (0.34, -0.05), (0.34, 0.05), (0.4, 0.07), (0.4, 0.11), (0.3, 0.12), (0, 0.12)], (x + s * 1.2 + w, y, 0.52), RX(90), 28))
        box(M, 'yell', (0.3, 0.42, 0.34), (x + s * 2.28, y, 0.6), 0.05)
        P.append(turned(M, 'dgrey', [(0, 0), (0.2, 0), (0.2, 0.5), (0.15, 0.56), (0, 0.56)], (x + s * 1.2, y + 0.3, 0.98), RX(-90), 18))
    P.append(turned(M, 'amber', [(0, 0.2), (0.08, 0.17), (0.1, 0)], (x, y, 2.03), segs=14))


def sts():
    ST.by.clear()
    M, P = F.Lazy(), []
    m = 'crane'
    for sy in (-1, 1):
        for sx in (-1, 1):
            bogie(M, P, sx * LX, sy * G, m)
            beam(m, (sx * LX, sy * G, 2.0), (sx * LX, sy * G, ZB + 0.6), 1.15, 1.35, 0.08)          # the leg
            for z in (6, 10, 18, 22, 26, 30):
                box(M, m, (1.43, 1.23, 0.1), (sx * LX, sy * G, z), 0.03)
        beam(m, (-LX - 2.6, sy * G, 2.5), (LX + 2.6, sy * G, 2.5), 0.9, 1.1, 0.06)                  # sill beam along the rail
        beam(m, (-LX, sy * G, ZB + 1.0), (LX, sy * G, ZB + 1.0), 1.1, 1.5, 0.08)
    for sx in (-1, 1):
        beam(m, (sx * LX, -G, ZP), (sx * LX, G, ZP), 1.0, 1.7, 0.08)                                 # portal beams
        for a, b in (((sx * LX, G - 0.4, ZP + 0.9), (sx * LX, -0.6, ZB)), ((sx * LX, -G + 0.4, ZP + 0.9), (sx * LX, 0.6, ZB))):
            P.append(C.tube('br', [a, b], radius=0.34, mat=M[m], res=1, bevel_res=5))
        beam(m, (sx * LX, -G, ZB + 0.6), (sx * LX, G, ZB + 0.6), 0.9, 1.4, 0.06)
    P.append(C.tube('bx', [(-LX, G, ZP + 1), (LX, G, ZB - 1)], radius=0.26, mat=M[m], res=1, bevel_res=5))
    P.append(C.tube('bx', [(LX, G, ZP + 1), (-LX, G, ZB - 1)], radius=0.26, mat=M[m], res=1, bevel_res=5))
    # the boom and girder: twin boxes with the trolley's rails, tied at the ends
    Y0, Y1, bx = -48.0, G + 17, 3.1
    for sx in (-1, 1):
        for a, b in ((Y0, -G - 1.6), (-G - 1.3, Y1)):
            beam(m, (sx * bx, a, ZB + 2.6), (sx * bx, b, ZB + 2.6), 1.0, 1.9, 0.06)
        beam('zinc', (sx * bx - sx * 0.35, Y0 + 0.3, ZB + 3.6), (sx * bx - sx * 0.35, Y1 - 0.3, ZB + 3.6), 0.09, 0.14, 0.01)
        P.append(turned(M, 'zinc', [(0, -0.8), (0.42, -0.8), (0.42, 0.8), (0, 0.8)], (sx * bx, -G - 1.45, ZB + 2.6), RY(90), 24))
        # walkway outside each girder
        x = sx * (bx + 1.05)
        beam('grate', (x, Y0, ZB + 1.75), (x, Y1, ZB + 1.75), 0.95, 0.05, 0.0, uv=1.2)
        rails(M, P, [(x + sx * 0.45, Y0, ZB + 1.78), (x + sx * 0.45, Y1, ZB + 1.78)], step=2.4)
    for y in (Y0 + 0.4, -36, -24, -G - 3, Y1 - 0.5):
        beam(m, (-bx, y, ZB + 4.4), (bx, y, ZB + 4.4), 0.5, 0.6, 0.05)
        for sx in (-1, 1):
            beam(m, (sx * bx, y, ZB + 3.4), (sx * bx, y, ZB + 4.6), 0.5, 0.5, 0.04)
    # the A frame, its head sheaves, the stays
    top = (0, -G + 1.5, 57.0)
    for sx in (-1, 1):
        beam(m, (sx * LX, -G, ZB + 1.5), (sx * 1.6, top[1], top[2]), 0.95, 1.1, 0.07)
        P.append(C.tube('bs', [(sx * 1.6, top[1], top[2] - 0.4), (sx * bx, G + 0.4, ZB + 3.6)], radius=0.3, mat=M[m], res=1, bevel_res=5))
        for y in (-27.0, -44.5):
            P.append(C.tube('st', [(sx * 1.6, top[1] - 0.5, top[2] + 0.1), (sx * bx, y, ZB + 3.8)], radius=0.13, mat=M['cranew'], res=1, bevel_res=3))
            box(M, 'cranew', (0.3, 0.9, 0.7), (sx * bx, y, ZB + 3.8), 0.05)
        P.append(C.tube('st', [(sx * 1.6, top[1] + 0.5, top[2] + 0.1), (sx * bx, Y1 - 2.5, ZB + 3.8)], radius=0.13, mat=M['cranew'], res=1, bevel_res=3))
        for k in (-0.5, 0.5):
            P.append(turned(M, 'zinc', [(0, -0.08), (0.6, -0.08), (0.52, 0), (0.6, 0.08), (0, 0.08)], (sx * 0.8, top[1] + k * 1.5, top[2] + 0.7), RY(90), 28))
    beam(m, (-2.3, top[1], top[2]), (2.3, top[1], top[2]), 1.3, 1.1, 0.07)
    beam(m, (-LX * 0.62, -G + 0.5, 43.3), (LX * 0.62, -G + 0.5, 43.3), 0.6, 0.8, 0.05)
    box(M, 'grate', (5.2, 3.0, 0.06), (0, top[1], top[2] + 0.55), 0.0)
    rails(M, P, [(-2.6, top[1] - 1.5, top[2] + 0.58), (2.6, top[1] - 1.5, top[2] + 0.58), (2.6, top[1] + 1.5, top[2] + 0.58), (-2.6, top[1] + 1.5, top[2] + 0.58), (-2.6, top[1] - 1.5, top[2] + 0.58)])
    P.append(turned(M, 'navr', [(0, 0.3), (0.12, 0.26), (0.15, 0)], (0, top[1], top[2] + 1.6), segs=14))
    beam('zinc', (0, top[1], top[2] + 0.5), (0, top[1], top[2] + 1.6), 0.06, 0.06, 0.0)
    P.append(turned(M, 'navr', [(0, 0.3), (0.12, 0.26), (0.15, 0)], (0, Y0 + 0.4, ZB + 4.7), segs=14))
    # the machinery house on the back of the girder
    hy, hz = G + 7.5, ZB + 6.9
    box(M, 'cranew', (7.6, 11.0, 0.3), (0, hy, ZB + 4.6), 0.03)
    for sx in (-1, 1):
        P.append(sheet(M, 'cranew', -hy - 5.2, -hy + 5.2, ZB + 4.7, ZB + 8.6, sx * 3.5, 0.3, 0.04, face=sx, axis='y') if sx < 0 else at(sheet(M, 'cranew', -5.2, 5.2, ZB + 4.7, ZB + 8.6, 0, 0.3, 0.04), (3.5, hy, 0), RZ(90)))
        for k in range(3):
            box(M, 'cglass', (0.08, 1.3, 0.9), (sx * 3.52, hy - 3.2 + k * 3.2, ZB + 7.2), 0.03)
        rails(M, P, [(sx * 4.5, hy - 6, ZB + 4.75), (sx * 4.5, hy + 6, ZB + 4.75)])
    P.append(at(sheet(M, 'cranew', -3.5, 3.5, ZB + 4.7, ZB + 8.6, 0, 0.3, 0.04), (0, hy - 5.2, 0)))
    P.append(at(sheet(M, 'cranew', -3.5, 3.5, ZB + 4.7, ZB + 8.6, 0, 0.3, 0.04), (0, hy + 5.2, 0), RZ(180)))
    box(M, 'cranew', (7.5, 10.9, 0.2), (0, hy, ZB + 8.7), 0.05)
    box(M, 'grate', (9.2, 12.2, 0.05), (0, hy, ZB + 4.72), 0.0, uv=1.2)
    for k in range(3):
        P.append(turned(M, 'zinc', [(0, 0.5), (0.45, 0.45), (0.5, 0.3), (0.32, 0.25), (0.3, 0)], (-2 + 2 * k, hy + 2, ZB + 8.8), segs=20))
    for rz, y in ((0, hy - 5.3), (180, hy + 5.3)):
        P.append(at(letters('EMPIRE', 1.5, M['goldlit'], (0, 0, 0), depth=0.05, bevel=0.01), (0, y, ZB + 6.6), RZ(rz)))
    for rz in (0, 180):
        P.append(at(print_(M, 'PORT OF EMPIRE CITY', 0.95, (0, 0, 0)), (0, (-1 if rz == 0 else 1) * (G + 0.6) if rz == 0 else -(G - 0.6), ZB + 1.0) if rz == 0 else (0, G + 0.6, ZB + 1.0), RZ(rz)))
    # the lift and the stairs up the landward leg
    x = -LX - 1.5
    box(M, 'cranew', (1.3, 1.3, 2.4), (x - 0.1, G, 5.2), 0.05)
    for e in (-0.5, 0.5):
        beam('zinc', (x + 0.5, G + e, 2.5), (x + 0.5, G + e, ZB + 1.8), 0.1, 0.1, 0.0)
    z, k = 3.05, 0
    while z < ZB - 3:
        y0, y1 = G - 1.2, G - 5.2
        a, b = ((LX + 1.3, y0, z), (LX + 1.3, y1, z + 3.0)) if k % 2 == 0 else ((LX + 2.2, y1, z), (LX + 2.2, y0, z + 3.0))
        stair(M, P, a, b)
        ey = y1 - 0.55 if k % 2 == 0 else y0 + 0.55
        box(M, 'grate', (2.0, 1.1, 0.05), (LX + 1.75, ey, z + 3.0), 0.0, uv=1.2)
        rails(M, P, [(LX + 0.8, ey + (-0.5 if k % 2 == 0 else 0.5), z + 3.02), (LX + 2.7, ey + (-0.5 if k % 2 == 0 else 0.5), z + 3.02), (LX + 2.7, ey + (0.5 if k % 2 == 0 else -0.5), z + 3.02)])
        z, k = z + 3.0, k + 1
    for y in (G - 6.2, G + 0.0):
        beam(m, (LX + 2.8, y, 2.2), (LX + 2.8, y, z + 1.2), 0.2, 0.2, 0.01)
        for q in range(4, int(z), 6):
            beam(m, (LX + 0.4, y, q), (LX + 2.8, y, q), 0.14, 0.14, 0.01)
    # floodlights under the girder, looking down at the quay
    for sx in (-1, 1):
        for y in (-40, -28, -14, 0, 14):
            P.append(at(C.softbox('fl', (0.6, 0.5, 0.18), radius=0.04, step=0.3, mat=M['dgrey']), (sx * (bx + 1.7), y, ZB + 1.5), RY(sx * 24)))
            P.append(at(C.softbox('fm', (0.5, 0.4, 0.03), radius=0.01, step=0.2, mat=M['lightbox'], loc=(0, 0, -0.1)), (sx * (bx + 1.7), y, ZB + 1.5), RY(sx * 24)))
    return bake(P + ST.build(M)), 'ship to shore crane', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.8, -1.0, 0.25), 'zoom': 0.9}


def trolley():
    """runs on the boom: origin on the rail tops, the operator's glass cab hangs under it on the landward side"""
    ST.by.clear()
    M, P = F.Lazy(), []
    for s in (-1, 1):
        beam('yell', (-2.9, s * 2.4, 0.45), (2.9, s * 2.4, 0.45), 0.4, 0.5, 0.04)
        beam('yell', (s * 2.6, -2.6, 0.45), (s * 2.6, 2.6, 0.45), 0.4, 0.5, 0.04)
        for y in (-2.1, 2.1):
            P.append(turned(M, 'cast', [(0, -0.09), (0.3, -0.09), (0.36, -0.08), (0.36, -0.05), (0.31, 0), (0.31, 0.09), (0, 0.09)], (s * 2.75, y, 0.31), RY(90), 24))
        for y in (-0.8, 0.8):
            P.append(turned(M, 'zinc', [(0, -0.1), (0.45, -0.1), (0.38, 0), (0.45, 0.1), (0, 0.1)], (s * 1.4, y, 0.75), RY(90), 26))
    rails(M, P, [(-2.8, -2.6, 0.7), (2.8, -2.6, 0.7), (2.8, 2.6, 0.7), (-2.8, 2.6, 0.7), (-2.8, -2.6, 0.7)])
    box(M, 'grate', (5.4, 1.2, 0.05), (0, 2.0, 0.7), 0.0, uv=1.2)
    # the cab
    x, y, z = 0, 4.3, -3.0
    for a in (-0.9, 0.9):
        for b in (-1.2, 1.2):
            beam('yell', (x + a, y + b * 0.8, -1.7), (x + a, 2.4 + (b + 1.2) * 0.2, 0.4), 0.14, 0.14, 0.01)
    box(M, 'cranew', (2.3, 2.9, 0.14), (x, y, -1.75), 0.05)
    box(M, 'cranew', (2.3, 1.2, 2.3), (x, y + 0.85, z + 0.1), 0.06)
    for s in (-1, 1):
        for b in (-1.38, 0.2):
            beam('cranew', (s * 1.1, y + b, -1.8), (s * 1.1, y + b * 0.96, z - 1.1), 0.09, 0.09, 0.01)
        P.append(quad(M, 'clear', [(s * 1.11, y - 1.38, z - 1.05), (s * 1.11, y + 0.2, z - 1.05), (s * 1.11, y + 0.2, -1.85), (s * 1.11, y - 1.38, -1.85)][::s]))
    P.append(quad(M, 'clear', [(-1.1, y - 1.42, z - 1.05), (1.1, y - 1.42, z - 1.05), (1.1, y - 1.42, -1.85), (-1.1, y - 1.42, -1.85)]))
    P.append(quad(M, 'clear', [(-1.1, y + 0.2, z - 1.08), (1.1, y + 0.2, z - 1.08), (1.1, y - 1.4, z - 1.08), (-1.1, y - 1.4, z - 1.08)]))
    box(M, 'cranew', (2.3, 0.1, 0.1), (0, y - 1.4, z - 1.08), 0.02)
    P.append(C.softbox('se', (0.6, 0.6, 0.16), radius=0.06, step=0.1, mat=M['dark'], loc=(0, y - 0.1, z - 0.55)))
    P.append(C.softbox('sb', (0.6, 0.16, 0.85), radius=0.06, step=0.1, mat=M['dark'], loc=(0, y + 0.22, z - 0.1)))
    for s in (-1, 1):
        box(M, 'dgrey', (0.24, 0.6, 0.18), (s * 0.5, y - 0.25, z - 0.35), 0.03)
    return bake(P + ST.build(M)), 'crane trolley and cab', {'origin': (0, 0, 0)}, {'_keep_origin': True}


def spreader():
    """the frame that takes a 40-foot box by its corners: origin on the box's top"""
    ST.by.clear()
    M, P = F.Lazy(), []
    L, W = 12.0, 2.26
    for s in (-1, 1):
        beam('yell', (-L / 2, s * 0.45, 0.42), (L / 2, s * 0.45, 0.42), 0.26, 0.36, 0.03)
        beam('yell', (s * (L / 2 - 0.05), -W / 2, 0.28), (s * (L / 2 - 0.05), W / 2, 0.28), 0.3, 0.42, 0.04)
        for y in (-1, 1):
            box(M, 'cast', (0.2, 0.2, 0.24), (s * (L / 2 + 0.0), y * W / 2, 0.12), 0.02)
            beam('yell', (s * (L / 2 + 0.14), y * (W / 2 + 0.12), -0.35), (s * (L / 2 + 0.1), y * (W / 2 + 0.06), 0.3), 0.3, 0.04, 0.01)
        P.append(turned(M, 'zinc', [(0, -0.12), (0.4, -0.12), (0.34, 0), (0.4, 0.12), (0, 0.12)], (s * 1.4, 0, 1.35), RX(90), 26))
        box(M, 'yell', (1.0, 0.5, 0.5), (s * 1.4, 0, 0.95), 0.06)
    box(M, 'yell', (4.2, 1.5, 0.3), (0, 0, 0.72), 0.05)
    box(M, 'dgrey', (1.2, 0.8, 0.5), (0, 0.1, 1.1), 0.05)
    P.append(turned(M, 'amber', [(0, 0.2), (0.07, 0.17), (0.09, 0)], (0.4, 0, 1.36), segs=12))
    return bake(P + ST.build(M)), 'container spreader', {'origin': (0, 0, 0)}, {'_keep_origin': True}


def rtg():
    """a rubber-tyred yard crane: straddles six rows and a truck lane (span 23.4 along Y), 1 over 4. X along the stacks"""
    ST.by.clear()
    M, P = F.Lazy(), []
    m, S, H, X = 'yell', 11.7, 16.4, 3.6
    for sy in (-1, 1):
        beam(m, (-X - 2.4, sy * S, 1.75), (X + 2.4, sy * S, 1.75), 0.8, 0.9, 0.06)
        for sx in (-1, 1):
            beam(m, (sx * X, sy * S, 2.0), (sx * X * 0.86, sy * S, H), 0.75, 0.95, 0.06)
            box(M, m, (1.9, 0.6, 0.4), (sx * (X + 1.1), sy * S, 1.15), 0.05)
            for w in (-0.75, 0.75):
                for y in (-0.36, 0.36):
                    P += gearwheel(M, sx * (X + 1.1) + 0, sy * S + y, 0.001, 0.001) if False else []
                    P.append(turned(M, 'oldrub', [(0.32, -0.2), (0.56, -0.2), (0.66, -0.12), (0.68, 0), (0.66, 0.12), (0.56, 0.2), (0.32, 0.2)], (sx * (X + 1.1) + w, sy * S + y, 0.68), RX(90), 28))
                    P.append(turned(M, 'zinc', [(0, 0.08), (0.12, 0.12), (0.2, 0.05), (0.34, 0.16), (0.34, -0.16), (0.2, -0.05), (0.12, -0.12), (0, -0.08)], (sx * (X + 1.1) + w, sy * S + y, 0.68), RX(90), 20))
        beam(m, (-X * 0.86, sy * S, H - 0.3), (X * 0.86, sy * S, H - 0.3), 0.6, 0.8, 0.05)
        P.append(C.tube('br', [(-X * 0.97, sy * S, 4.5), (X * 0.9, sy * S, 12.5)], radius=0.14, mat=M[m], res=1, bevel_res=4))
    for sx in (-1, 1):
        beam(m, (sx * 2.7, -S - 1.0, H + 0.6), (sx * 2.7, S + 1.0, H + 0.6), 0.75, 1.5, 0.06)
        beam('zinc', (sx * 2.5, -S - 0.8, H + 1.4), (sx * 2.5, S + 0.8, H + 1.4), 0.07, 0.12, 0.01)
        beam('grate', (sx * 3.55, -S - 1, H + 0.5), (sx * 3.55, S + 1, H + 0.5), 0.8, 0.05, 0.0, uv=1.2)
        rails(M, P, [(sx * 3.95, -S - 1, H + 0.52), (sx * 3.95, S + 1, H + 0.52)], step=2.2)
    for y in (-S - 0.9, S + 0.9):
        beam(m, (-2.7, y, H + 0.9), (2.7, y, H + 0.9), 0.4, 0.7, 0.04)
    # power pack and electrics on the sills
    for sy, w in ((-1, 3.4), (1, 2.6)):
        box(M, 'cranew', (w, 1.3, 1.9), (0, sy * (S + 0.2), 3.2), 0.06)
        for k in range(7):
            box(M, 'dgrey', (w - 0.9, 0.03, 0.05), (0, sy * (S + 0.87), 2.7 + k * 0.14), 0.0)
    P.append(pipe(M, 'zinc', [(1.2, -S - 0.2, 4.1), (1.2, -S - 0.2, 5.4)], 0.09))
    z, k = 2.3, 0
    x = -X - 0.9
    while z < H - 2:
        a, b = ((x, S - 0.6, z), (x, S - 4.0, z + 2.8)) if k % 2 == 0 else ((x - 0.9, S - 4.0, z), (x - 0.9, S - 0.6, z + 2.8))
        stair(M, P, a, b, 0.7)
        ey = S - 4.5 if k % 2 == 0 else S - 0.1
        box(M, 'grate', (1.8, 0.95, 0.05), (x - 0.45, ey, z + 2.8), 0.0, uv=1.2)
        beam(m, (x + 0.4, ey, z + 2.75), (sx * -X * 0.9, S if ey > S - 1 else S, z + 2.6), 0.12, 0.12, 0.0)
        z, k = z + 2.8, k + 1
    for rz, y in ((0, -S - 0.55), (180, S + 0.55)):
        P.append(at(print_(M, 'EMPIRE  0%d' % (1 if rz else 1), 0.62, (0, 0, 0), m='jnavy'), (0, y - (0.02 if rz == 0 else -0.02), H - 0.3) if False else (0, (-S - 1.12) if rz == 0 else (S + 1.12), H + 0.9), RZ(rz)))
    for sx in (-1, 1):
        for y in (-8, 0, 8):
            P.append(at(C.softbox('fm', (0.5, 0.4, 0.14), radius=0.03, step=0.2, mat=M['lightbox']), (sx * 2.7, y, H - 0.25)))
    return bake(P + ST.build(M)), 'yard gantry crane', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (0.8, -1.0, 0.3), 'zoom': 0.9}


# ---------------------------------------------------------------- the yard's own traffic
def wheelset(M, P, y, xs, r=0.5, w=0.3):
    for x in xs:
        P.append(turned(M, 'oldrub', [(r * 0.56, -w / 2), (r * 0.88, -w / 2), (r * 0.98, -w * 0.3), (r, 0), (r * 0.98, w * 0.3), (r * 0.88, w / 2), (r * 0.56, w / 2)], (x, y, r), RY(90), 28))
        s = 1 if x > 0 else -1
        P.append(turned(M, 'zinc', [(0, 0.1), (r * 0.2, 0.1), (r * 0.24, 0.02), (r * 0.42, -0.02), (r * 0.57, w / 2 - 0.02), (r * 0.57, -w / 2)], (x, y, r), RY(90 * s), 20))
        for k in range(8):
            a = TAU * k / 8
            P.append(turned(M, 'cast', [(0, 0.03), (0.018, 0.03), (0.018, 0)], (x + s * 0.005, y + r * 0.32 * math.cos(a), r + r * 0.32 * math.sin(a)), RY(90 * s), 6))


def tractor():
    """a terminal tractor: half-width cab, fifth wheel behind. Nose -Y, origin under the fifth wheel's pin"""
    ST.by.clear()
    M, P = F.Lazy(), []
    for s in (-1, 1):
        beam('dgrey', (s * 0.42, -4.6, 0.86), (s * 0.42, 0.9, 0.86), 0.12, 0.3, 0.02)
    wheelset(M, P, -3.75, (-1.0, 1.0))
    wheelset(M, P, -0.35, (-1.05, -0.72, 0.72, 1.05))
    # cab on the left, engine cover on the right
    P.append(C.softbox('ca', (1.35, 1.75, 1.95), radius=0.12, step=0.16, mat=M['skin'], loc=(-0.5, -4.0, 2.05)))
    P.append(C.softbox('ho', (1.05, 1.7, 0.75), radius=0.1, step=0.16, mat=M['jnavy'], loc=(0.72, -4.05, 1.35)))
    box(M, 'dgrey', (2.45, 0.3, 0.34), (0, -5.0, 0.72), 0.06)
    for z in range(5):
        box(M, 'cast', (0.85, 0.02, 0.04), (0.72, -4.92, 1.15 + z * 0.09), 0.0)
    P.append(C.softbox('ws', (1.12, 0.04, 0.86), radius=0.015, step=0.2, mat=M['jglass'], loc=(-0.5, -4.88, 2.35)))
    P.append(C.softbox('rw', (1.12, 0.04, 0.86), radius=0.015, step=0.2, mat=M['jglass'], loc=(-0.5, -3.12, 2.35)))
    for s, x in ((-1, -1.18), (1, 0.18)):
        P.append(C.softbox('sw', (0.04, 1.25, 0.8), radius=0.015, step=0.2, mat=M['jglass'], loc=(x, -4.0, 2.38)))
    for x in (-0.98, 0.98):
        P.append(turned(M, 'lightbox', [(0, 0), (0.11, 0), (0.12, -0.03)], (x, -5.16, 0.78), RX(90), 18))
        box(M, 'tail', (0.2, 0.04, 0.1), (x * 0.5, 0.92, 0.86), 0.01)
    P.append(turned(M, 'amber', [(0, 0.2), (0.08, 0.17), (0.1, 0)], (-0.5, -4.0, 3.03), segs=14))
    P.append(pipe(M, 'zinc', [(0.98, -3.05, 1.0), (0.98, -3.05, 3.1), (0.98, -2.9, 3.25)], 0.06))
    for s in (-1, 1):
        P.append(C.loft('mg', [[(s * 0.88 + e, -0.35 + 0.6 * math.cos(a), 0.52 + 0.58 * math.sin(a)) for a in [math.radians(15 + 10 * k) for k in range(16)]] for e in (-0.36, 0.36)], M['dgrey'], closed=False))
        P.append(pipe(M, 'yell', [(s * 1.2 - (0.05 if s > 0 else 0), -2.95, 1.0), (s * 1.15, -2.95, 2.1)], 0.02) if s > 0 else None)
    box(M, 'grate', (1.6, 1.5, 0.05), (0, -2.2, 1.03), 0.0, uv=1.2)
    P.append(turned(M, 'cast', [(0, 0), (0.45, 0), (0.45, 0.07), (0, 0.09)], (0, 0, 1.12), segs=30))
    box(M, 'cast', (0.7, 0.8, 0.12), (0, 0, 1.06), 0.03)
    P.append(print_(M, 'EH 14', 0.3, (0.72, -4.93, 1.62), m='cprint') if False else None)
    P.append(at(print_(M, 'EMPIRE HARBOR', 0.17, (0, 0, 0), m='jnavy'), (-1.19, -4.0, 1.5), RZ(-90)))
    return bake([p for p in P if p] + ST.build(M)), 'terminal tractor', {'origin': (0, 0, 0)}, {'_keep_origin': True}


def chassis():
    """the trailer behind it: origin under the pin (front), runs back +Y; a 40-foot box sits on it at z 1.32, its middle at y 5.2"""
    ST.by.clear()
    M, P = F.Lazy(), []
    for s in (-1, 1):
        beam('yell', (s * 0.48, -0.75, 1.22), (s * 0.48, 11.3, 1.22), 0.14, 0.2, 0.02)
        beam('yell', (s * 0.48, 1.5, 1.05), (s * 0.48, 11.0, 1.0), 0.1, 0.22, 0.02)
        beam('zinc', (s * 0.62, 1.9, 0.1), (s * 0.62, 1.9, 1.1), 0.12, 0.12, 0.01)
        box(M, 'zinc', (0.34, 0.34, 0.05), (s * 0.62, 1.9, 0.08), 0.01)
        for y in (-0.8, 11.2):
            box(M, 'cast', (0.2, 0.2, 0.14), (s * 1.12, y, 1.27), 0.02)
        for k in range(3):
            box(M, 'tail', (0.12, 0.03, 0.1), (s * (0.65 + k * 0.17), 11.36, 1.05), 0.01)
    for y in (-0.8, 3.0, 7.0, 11.2):
        beam('yell', (-1.2, y, 1.22), (1.2, y, 1.22), 0.18, 0.18, 0.02)
    wheelset(M, P, 8.7, (-1.05, -0.72, 0.72, 1.05))
    wheelset(M, P, 9.95, (-1.05, -0.72, 0.72, 1.05))
    return bake([p for p in P if p] + ST.build(M)), 'container chassis', {'origin': (0, 0, 0)}, {'_keep_origin': True}


def stacker():
    """a reach stacker: telescopic boom over a low cab, its own spreader held across the nose. Nose -Y"""
    ST.by.clear()
    M, P = F.Lazy(), []
    P.append(C.softbox('bd', (2.9, 6.2, 1.1), radius=0.12, step=0.25, mat=M['boat'], loc=(0, 0.4, 1.45)))
    P.append(C.softbox('cw', (3.3, 1.5, 1.8), radius=0.3, step=0.25, mat=M['boat'], loc=(0, 3.6, 1.7)))
    for k in range(8):
        box(M, 'cast', (1.8, 0.03, 0.06), (0, 4.37, 1.3 + k * 0.12), 0.0)
    wheelset(M, P, -2.1, (-1.75, -1.15, 1.15, 1.75), 0.85, 0.5)
    wheelset(M, P, 2.6, (-1.5, 1.5), 0.8, 0.5)
    # cab
    P.append(C.softbox('cr', (1.4, 1.8, 0.14), radius=0.06, step=0.2, mat=M['dgrey'], loc=(-0.0, 1.0, 3.75)))
    for a in (-0.62, 0.62):
        for b in (-0.8, 0.8):
            beam('dgrey', (a, 1.0 + b, 2.0), (a, 1.0 + b * 0.92, 3.7), 0.08, 0.08, 0.01)
        P.append(C.softbox('cg', (0.03, 1.5, 1.5), radius=0.01, step=0.3, mat=M['jglass'], loc=(a, 1.0, 2.9)))
    for b in (-0.8, 0.8):
        P.append(C.softbox('cg', (1.15, 0.03, 1.5), radius=0.01, step=0.3, mat=M['jglass'], loc=(0, 1.0 + b, 2.9)))
    # boom: two sections, a pair of rams
    a, b = Vector((0, 3.7, 3.0)), Vector((0, -4.9, 6.3))
    for s in (-1, 1):
        beam('boat', (s * 1.0, 3.7, 1.8), (s * 1.0, 3.7, 3.2), 0.18, 0.9, 0.03)
    beam('boat', a, a + (b - a) * 0.68, 0.9, 1.0, 0.05)
    beam('yell', a + (b - a) * 0.6, b, 0.68, 0.76, 0.04)
    beam('boat', a, (0.95, 3.7, 3.0), 0.3, 0.3, 0.02)
    beam('boat', a, (-0.95, 3.7, 3.0), 0.3, 0.3, 0.02)
    for s in (-1, 1):
        q = a + (b - a) * 0.52
        P.append(C.tube('rm', [(s * 0.95, -1.3, 1.9), (s * 0.7, q.y + 0.6, q.z - 0.7)], radius=0.17, mat=M['boat'], res=1, bevel_res=5))
        P.append(C.tube('rn', [(s * 0.72, q.y + 0.7, q.z - 0.8), (s * 0.6, q.y, q.z)], radius=0.09, mat=M['lip'], res=1, bevel_res=5))
    beam('yell', b, (0, -5.0, 4.6), 0.6, 0.6, 0.04)
    for s in (-1, 1):
        beam('yell', (-6.0, -5.0 + s * 0.4, 4.2), (6.0, -5.0 + s * 0.4, 4.2), 0.24, 0.3, 0.02)
        beam('yell', (s * 6.0, -6.1, 4.1), (s * 6.0, -3.9, 4.1), 0.26, 0.36, 0.02)
        for y in (-6.1, -3.9):
            box(M, 'cast', (0.2, 0.2, 0.24), (s * 6.0, y, 3.9), 0.02)
    box(M, 'yell', (2.2, 1.4, 0.4), (0, -5.0, 4.45), 0.05)
    P.append(turned(M, 'amber', [(0, 0.2), (0.08, 0.17), (0.1, 0)], (0, 1.4, 3.83), segs=14))
    for s in (-1, 1):
        P.append(turned(M, 'lightbox', [(0, 0), (0.13, 0), (0.14, -0.03)], (s * 1.2, -2.75, 1.7), RX(90), 18))
    return bake([p for p in P if p] + ST.build(M)), 'reach stacker', {'origin': (0, 0, 0)}, {'_keep_origin': True}


# ---------------------------------------------------------------- the quay's fittings
def bollard():
    M, P = F.Lazy(), []
    P.append(turned(M, 'yell', [(0, 0), (0.42, 0), (0.42, 0.05), (0.3, 0.07), (0.23, 0.16), (0.21, 0.36), (0.25, 0.48), (0.36, 0.55), (0.37, 0.61), (0.28, 0.67), (0, 0.69)], segs=32))
    for k in range(8):
        a = TAU * k / 8
        P.append(turned(M, 'cast', [(0, 0.09), (0.03, 0.09), (0.03, 0.05)], (0.36 * math.cos(a), 0.36 * math.sin(a), 0), segs=6))
    return bake(P), 'mooring bollard', {'origin': (0, 0, 0)}, {'_keep_origin': True}


def fender():
    """hangs on the quay's face (at y 0, water -Y): a faced panel on two rubber cones, its chains. Origin at the quay's top edge"""
    ST.by.clear()
    M, P = F.Lazy(), []
    for z in (-1.0, -2.1):
        P.append(turned(M, 'oldrub', [(0.55, 0), (0.55, 0.06), (0.42, 0.14), (0.3, 0.7), (0.4, 0.78), (0.4, 0.84), (0, 0.84)], (0, 0, z), RX(90), 28))
    box(M, 'dgrey', (1.7, 0.16, 2.3), (0, -0.92, -1.5), 0.04)
    for k in range(4):
        box(M, 'oldrub', (1.6, 0.07, 0.5), (0, -1.03, -0.62 - k * 0.56), 0.02)
    for s in (-1, 1):
        P.append(C.tube('ch', [(s * 1.1, -0.02, -0.2), (s * 0.95, -0.5, -0.55), (s * 0.75, -0.85, -0.6)], radius=0.03, mat=M['cast'], res=4, bevel_res=2))
    return bake(P + ST.build(M)), 'quay fender', {'origin': (0, 0, 0)}, {'_keep_origin': True}


# ---------------------------------------------------------------- the ship
def ship():
    ST.by.clear()
    M, P = F.Lazy(), []
    L, B, D, T = 132.0, 10.4, 7.0, 3.2                         # length, half beam, main deck above the water, shown below it
    # t: 0 stem .. 1 stern. half breadth at height z (w = 0 at the keel shown, 1 at deck)
    def half(t, w):
        fwd = min(1.0, t / 0.2)
        deck = B * (1 - (1 - fwd) ** 2.3)
        wl = B * max(0.0, 1 - (1 - min(1, max(0, t - 0.025) / 0.27)) ** 1.75)
        aft = min(1.0, (1 - t) / 0.17)
        run = 0.72 + 0.28 * (1 - (1 - aft) ** 2)
        q = w ** 1.6
        h = wl * (1 - q) + deck * q
        low = min(1.0, 0.55 + 0.45 * aft + w * 0.6)
        return max(0.02, h * run * min(1.0, low))
    def sheer(t):
        return D + 3.4 * max(0, (0.13 - t) / 0.13) ** 0.55 * (1 if t < 0.13 else 0) if t < 0.13 else D
    def rake(t, z):                                           # the stem leans out going up
        return -(z + T) * 0.55 * max(0, 1 - t / 0.12) ** 1.4 if t < 0.12 else 0.0
    ts = [0, .004, .01, .02, .035, .05, .07, .09, .11, .1299, .1301, .15, .18, .22, .27, .34, .5, .7, .8, .86, .9, .94, .97, .99, 1.0]
    zs = [(-T, 'boot'), (-1.2, 'boot'), (0.35, 'boot'), (0.6, 'cprint'), (0.62, 'hull'), (2.4, 'hull'), (4.2, 'hull'), (5.8, 'hull'), (None, 'hull')]
    X = lambda t: -L / 2 + L * t
    def p(t, z, s):
        top = sheer(t)
        z = top if z is None else min(z, top)
        return (X(t) + rake(t, z), s * half(t, (z + T) / (D + T) if z < D else 1.0) * (1 + 0.05 * max(0, z - D) * (t < 0.13)), z)
    for s in (-1, 1):
        for (za, _), (zb, mm) in zip(zs, zs[1:]):
            rows = [[p(t, z, s) for t in ts] for z in ((za, zb) if s < 0 else (zb, za))]
            P.append(C.loft('hu', rows, M[mm], closed=False))
        # bulwark cap and rubbing strake
        P.append(C.tube('cp', [p(t, None, s) for t in ts[1:]], radius=0.11, mat=M['hull'], res=1, bevel_res=3))
        P.append(C.tube('sk', [Vector(p(t, 5.2, s)) + Vector((0, s * 0.04, 0)) for t in ts[9:]], radius=0.12, mat=M['hull'], res=1, bevel_res=3))
        # the name, the port of registry, draught marks
        P.append(at(print_(M, 'EMPIRE  LINE', 4.2, (0, 0, 0), spacing=1.25), (6, s * (B + 0.03), 3.1), RZ(0 if s < 0 else 180)))
        q0, q1 = Vector(p(.05, 7.6, s)), Vector(p(.12, 7.6, s))
        d = (q1 - q0)
        a = math.degrees(math.atan2(d.y, d.x))
        n = Vector((d.y, -d.x, 0)).normalized() * (1 if s < 0 else -1)
        P.append(at(print_(M, 'EMPIRE MERIDIAN', 0.95, (0, 0, 0)), (q0 + q1) / 2 + n * 0.55 + Vector((0, 0, 0.35)), RZ(a if s < 0 else a + 180)))
        for k in range(6):
            q = p(.4, 1, s)
            P.append(at(print_(M, str(80 + k * 2 - 2), 0.3, (0, 0, 0)), (X(.955), s * (abs(p(.955, 0.7 + k * .5, s)[1]) + 0.05), 0.8 + k * 0.5), RZ(0 if s < 0 else 180)))
        # anchor in its pocket
        q = Vector(p(.045, 6.4, s))
        P.append(C.tube('an', [q + Vector((0, s * 0.3, 0.5)), q + Vector((0, s * 0.35, -1.2))], radius=0.13, mat=M['cast'], res=1, bevel_res=3))
        P.append(C.tube('af', [q + Vector((-0.9, s * 0.35, -0.5)), q + Vector((-0.5, s * 0.4, -1.2)), q + Vector((0.5, s * 0.4, -1.2)), q + Vector((0.9, s * 0.35, -0.5))], radius=0.12, mat=M['cast'], res=3, bevel_res=3))
    # stern plate, decks
    rows = [p(1.0, z, -1) for z, _ in zs]
    for (a, b, mm) in zip(rows, rows[1:], [m for _, m in zs[1:]]):
        P.append(quad(M, mm, [(a[0], a[1], a[2]), (a[0], -a[1], a[2]), (b[0], -b[1], b[2]), (b[0], b[1], b[2])][::-1] if False else [(a[0], -a[1], a[2]), (a[0], a[1], a[2]), (b[0], b[1], b[2]), (b[0], -b[1], b[2])][::-1]))
    P.append(at(print_(M, 'EMPIRE MERIDIAN', 1.0, (0, 0, 0)), (L / 2 + 0.05, 0, 5.3), RZ(90)))
    P.append(at(print_(M, 'EMPIRE CITY', 0.7, (0, 0, 0)), (L / 2 + 0.05, 0, 4.0), RZ(90)))
    main = [t for t in ts if t > .13]
    P.append(C.loft('dk', [[(X(t), -half(t, 1) + 0.05, D - 0.9 if False else D - 0.02) for t in main], [(X(t), half(t, 1) - 0.05, D - 0.02) for t in main]], M['deck'], closed=False, smooth=False))
    fo = [t for t in ts if 0.004 <= t < .13]
    P.append(C.loft('fk', [[(p(t, None, -1)[0], p(t, None, -1)[1] + 0.05, sheer(t) - 1.0) for t in fo], [(p(t, None, 1)[0], p(t, None, 1)[1] - 0.05, sheer(t) - 1.0) for t in fo]], M['deck'], closed=False, smooth=False))
    x = X(.13)
    box(M, 'hull', (0.2, 2 * half(.13, 1) - 0.1, 1.4), (x, 0, D + 0.6), 0.02)
    # forecastle: windlasses, bitts, the foremast, a breakwater
    for s in (-1, 1):
        P.append(turned(M, 'crane', [(0, -0.9), (0.55, -0.9), (0.55, -0.7), (0.3, -0.66), (0.3, 0.2), (0.55, 0.24), (0.55, 0.4), (0, 0.4)], (X(.07), s * 2.4, D + 2.2), RX(90), 24))
        box(M, 'crane', (1.6, 1.0, 0.9), (X(.07) + 0.4, s * 3.4, D + 1.6), 0.06)
        for t in (.045, .1):
            for e in (-0.4, 0.4):
                P.append(turned(M, 'cast', [(0, 0), (0.2, 0), (0.2, 0.7), (0.26, 0.74), (0.26, 0.8), (0, 0.8)], (X(t) + e, s * (half(t, 1) - 1.2), sheer(t) - 1.0), segs=18))
    P.append(turned(M, 'house', [(0, 0), (0.3, 0), (0.16, 9), (0, 9)], (X(.095), 0, D + 1), segs=16))
    P.append(pipe(M, 'house', [(X(.095), -1.2, D + 7.5), (X(.095), 1.2, D + 7.5)], 0.06))
    P.append(turned(M, 'lightbox', [(0, 0.25), (0.12, 0.2), (0.12, 0)], (X(.095), 0, D + 10), segs=12))
    for s in (-1, 1):
        beam('hull', (X(.145), 0, D + 1.2), (X(.16), s * 8.6, D + 1.2), 0.1, 2.4, 0.02)
    # hatch covers in pairs on their coamings, lashing bridges between the bays. Six bays of 40-foot boxes
    for k in range(6):
        cx = -40.6 + k * 13.6
        box(M, 'deck', (12.7, 17.6, 1.1), (cx, 0, D + 0.55), 0.03)
        for s in (-1, 1):
            box(M, 'boot', (12.9, 8.75, 0.42), (cx, s * 4.42, D + 1.28), 0.05)
            for j in range(6):
                box(M, 'boot', (0.12, 8.6, 0.1), (cx - 5.4 + j * 2.16, s * 4.42, D + 1.5), 0.02)
        x = cx - 6.8
        for j in range(8):
            y = -9.0 + j * 18 / 7
            beam('house', (x, y, D), (x, y, D + 7.0), 0.22, 0.3, 0.02)
        for z in (D + 3.9, D + 6.6):
            box(M, 'grate', (0.75, 18.6, 0.06), (x, 0, z), 0.0, uv=1.2)
            for e in (-0.36, 0.36):
                rails(M, P, [(x + e, -9.3, z), (x + e, 9.3, z)], step=2.6, m='house', r=0.02)
    # side rails along the main deck
    for s in (-1, 1):
        rails(M, P, [(X(.17), s * (half(.17, 1) - 0.25), D), (X(.24), s * (B - 0.25), D), (X(.86), s * (B - 0.25), D), (X(.99), s * (half(.99, 1) - 0.3), D)], step=2.8, m='house', r=0.022)
        for t in (.8, .93, .97):
            for e in (-0.4, 0.4):
                P.append(turned(M, 'cast', [(0, 0), (0.2, 0), (0.2, 0.7), (0.26, 0.74), (0.26, 0.8), (0, 0.8)], (X(t) + e, s * (half(t, 1) - 1.0), D), segs=18))
    # the house: six decks stepping back, the bridge with its wings, windows deck by deck
    hx0, hx1, r = 44.4, 55.4, random.Random(5)
    z = D
    for d in range(6):
        w = (9.6, 9.6, 8.6, 8.6, 8.6, 8.2)[d]
        a, b = hx0 + (0 if d < 4 else 0.0), hx1 - (0.0, 0.0, 0.8, 1.4, 2.0, 3.2)[d]
        box(M, 'house', (b - a, 2 * w, 2.7), ((a + b) / 2, 0, z + 1.35), 0.05, uv=0.25)
        box(M, 'house', (b - a + 1.4, 2 * w + 1.6, 0.14), ((a + b) / 2, 0, z + 2.75), 0.03)
        if d < 5:
            for s in (-1, 1):
                rails(M, P, [(a - 0.6, s * (w + 0.7), z + 2.8), (b + 0.6, s * (w + 0.7), z + 2.8)], m='house', r=0.02, step=2)
                n = 5
                for k in range(n):
                    x = a + 1.1 + k * (b - a - 2.2) / (n - 1)
                    if k == 2 and d < 4:
                        box(M, 'crane', (0.85, 0.06, 1.9), (x, s * (w + 0.02), z + 1.1), 0.03)
                        continue
                    box(M, 'dgrey', (0.92, 0.06, 0.78), (x, s * (w + 0.01), z + 1.6), 0.03)
                    box(M, 'winglow' if r.random() < 0.6 else 'jglass', (0.76, 0.07, 0.62), (x, s * (w + 0.015), z + 1.6), 0.02)
            for fx, f in ((a, -1), (b, 1)):
                n = 9
                for k in range(n):
                    y = -w + 1.1 + k * (2 * w - 2.2) / (n - 1)
                    box(M, 'dgrey', (0.06, 0.92, 0.78), (fx + f * 0.01, y, z + 1.6), 0.03)
                    box(M, 'winglow' if r.random() < 0.6 else 'jglass', (0.07, 0.76, 0.62), (fx + f * 0.015, y, z + 1.6), 0.02)
        else:                                          # the bridge: a band of raked glass all round
            for k in range(16):
                y = -w + 0.55 + k * (2 * w - 1.1) / 15
                ST.add('jglass', (0.06, 0.94, 1.15), (0, 0, 0), 0.01, Matrix.Translation((a - 0.03, y, z + 1.75)) @ RY(-8), 0.5)
            for s in (-1, 1):
                for k in range(5):
                    box(M, 'jglass', (1.2, 0.06, 1.1), (a + 0.9 + k * 1.42, s * (w + 0.01), z + 1.75), 0.02)
        z += 2.84
    for s in (-1, 1):                                   # bridge wings
        box(M, 'house', (2.4, 3.4, 0.16), (hx0 + 1.3, s * 9.7, z - 2.84), 0.03)
        beam('house', (hx0 + 1.3, s * 8.6, z - 5.4), (hx0 + 1.3, s * 11.2, z - 2.9), 0.3, 0.3, 0.03)
        for x in (hx0 + 0.15, hx0 + 2.45):
            box(M, 'house', (0.08, 3.2, 1.05), (x, s * 9.8, z - 2.3), 0.02)
        box(M, 'house', (2.4, 0.08, 1.05), (hx0 + 1.3, s * 11.38, z - 2.3), 0.02)
        # free-fall style davits and the enclosed lifeboats
        cx, cz = hx0 + 6.2, D + 5.1
        P.append(C.loft('lb', [[(cx + 3.6 * u, s * 10.5 + 1.25 * k * math.cos(q), cz + 1.25 * k * math.sin(q) * (1.0 if math.sin(q) > 0 else 0.85)) for q in [TAU * j / 20 for j in range(20)]] for u, k in ((-1, 0.05), (-0.95, 0.45), (-0.8, 0.75), (-0.5, 0.96), (0, 1.0), (0.5, 0.96), (0.8, 0.75), (0.95, 0.45), (1, 0.05))][::1 if s > 0 else -1], M['boat']))
        P.append(C.softbox('lc', (1.3, 1.1, 0.7), radius=0.2, step=0.2, mat=M['boat'], loc=(cx + 1.6, s * 10.5, cz + 1.3)))
        for e in (-2.4, 2.4):
            P.append(C.tube('dv', [(cx + e, s * 9.3, cz - 1.9), (cx + e, s * 9.4, cz + 1.2), (cx + e, s * 9.9, cz + 2.2), (cx + e, s * 10.6, cz + 2.0)], radius=0.13, mat=M['house'], res=5, bevel_res=3))
    # monkey island: radar mast, domes; the funnel behind with the line's crown
    mx = hx0 + 3.2
    P.append(turned(M, 'house', [(0, 0), (0.42, 0), (0.2, 6.4), (0, 6.4)], (mx, 0, z), segs=18))
    for zz, w in ((3.2, 2.2), (4.9, 1.6)):
        P.append(pipe(M, 'house', [(mx, -w, z + zz), (mx, w, z + zz)], 0.07))
        P.append(C.softbox('rd', (0.25, w * 1.5, 0.22), radius=0.06, step=0.2, mat=M['cprint'], loc=(mx - 0.4, 0, z + zz + 0.6)))
    P.append(turned(M, 'navr', [(0, 0.2), (0.08, 0.17), (0.1, 0)], (mx, 0, z + 6.4), segs=12))
    for s in (-1, 1):
        P.append(turned(M, 'house', [(0.18, 0), (0.18, 0.5), (0.55, 0.62), (0.62, 0.95), (0.42, 1.35), (0, 1.5)], (mx + 2.0, s * 4.2, z), segs=22))
    fx = 58.6
    P.append(C.loft('fu', [[(fx + 1.9 * math.cos(q) * k + e, 2.3 * math.sin(q) * k, zz) for q in [TAU * j / 28 for j in range(28)]] for zz, k, e in ((D, 1.0, 0), (D + 13.5, 0.96, 0.4))], M['house']))
    P.append(C.loft('fv', [[(fx + 1.9 * math.cos(q) * k + e, 2.3 * math.sin(q) * k, zz) for q in [TAU * j / 28 for j in range(28)]] for zz, k, e in ((D + 13.5, 0.985, 0.4), (D + 16.6, 0.97, 0.5), (D + 16.7, 0.8, 0.5), (D + 16.2, 0.76, 0.5), (D + 16.2, 0.02, 0.5))], M['hull']))
    P.append(C.loft('fg', [[(fx + 1.92 * math.cos(q) * k + e, 2.33 * math.sin(q) * k, zz) for q in [TAU * j / 28 for j in range(28)]] for zz, k, e in ((D + 14.4, 0.98, 0.42), (D + 15.2, 0.98, 0.45))], M['jgold']))
    for k in range(4):
        P.append(turned(M, 'cast', [(0.24, 0), (0.24, 1.2), (0.2, 1.2), (0.2, 0)], (fx + 0.5 + (k % 2 - 0.5) * 1.0, (k // 2 - 0.5) * 1.5, D + 16.2), segs=16))
    box(M, 'house', (8.4, 15.0, 4.6), (60.4, 0, D + 2.3), 0.08, uv=0.25)
    for s in (-1, 1):
        for k in range(4):
            box(M, 'cast', (1.1, 0.06, 1.0), (57.6 + k * 1.7, s * 7.52, D + 3.0), 0.02)
        rails(M, P, [(56.4, s * 7.3, D + 4.6), (64.4, s * 7.3, D + 4.6)], m='house', r=0.02)
    rails(M, P, [(64.4, -7.3, D + 4.6), (64.4, 7.3, D + 4.6)], m='house', r=0.02)
    # flag at the stern
    P.append(pipe(M, 'house', [(64.9, 0, D), (66.0, 0, D + 4.5)], 0.05))
    # the gangway down to the quay on the port side (-Y is the quay when she lies bow west): a raked aluminium stair
    return bake([q for q in P if q] + ST.build(M)), 'container ship Empire Meridian', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (-0.7, -1.0, 0.3), 'zoom': 0.95}


if __name__ == '__main__':
    C.run({'con40': lambda: container(12.192, 'EMPIRE LINE', 'EMPU 407 118 3'), 'con40_b': lambda: container(12.192, 'HARLOW', 'HRLU 552 904 0'), 'con40_c': lambda: container(12.192, 'MERIDIAN', 'MRDU 318 660 7'),
           'con40_r': lambda: container(12.192, 'POLAR', 'PLRU 610 225 1', reefer=True), 'con20': lambda: container(6.058, 'BAYLINE', 'BAYU 201 447 5'),
           'sts': sts, 'sts_trolley': trolley, 'spreader': spreader, 'rtg': rtg, 'ptractor': tractor, 'chassis': chassis, 'stacker': stacker, 'bollard': bollard, 'fender': fender, 'cship': ship})
