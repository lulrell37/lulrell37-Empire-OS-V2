"""Empire City's fronts and beach things, modelled in Blender (headless). They replace the last plain-box props the owner pointed at
(2026-12-18: "the food stand and studio front and … the elevator at the front of the office … are still the old blocky designs").

    tools/characters/blender.sh or .tools/blender.sh -b -t 2 --python tools/city/fronts.py -- [all | food_cart food_truck restroom
        restroom_park studio_front tower_front beach_umbrella beach_lounger lifeguard_tower volleyball_net dune_grass beach_wrack]

Everything faces -Y in Blender (the game's +Z). Origin anchors: the middle of the front's wall line at ground level for the two
building fronts (they reach forward from it), the middle of the footprint for the rest.
Output: assets/models/fronts/<id>.glb + _lod.glb + catalog.json; previews out/fronts/<id>.png.
"""
import os
import sys
import math
import random

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'interiors'))
import bpy
from mathutils import Vector, Matrix
import common as C

ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
C.OUT_DIR = os.path.join(ROOT, 'assets', 'models', 'fronts')
C.CATALOG = os.path.join(C.OUT_DIR, 'catalog.json')
C.PREVIEW_DIR = os.path.join(ROOT, 'scratch', 'office-look3', 'out', 'fronts')
os.makedirs(C.OUT_DIR, exist_ok=True)
os.makedirs(C.PREVIEW_DIR, exist_ok=True)
FONTS = os.path.join(HERE, 'fonts')
SANS = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
TAU = math.pi * 2


def flat(name, color, rough=0.45, **k):
    return C.pbr(name, color=color, rough=rough, rough_tex=False, normal_tex=False, **k)


def glow(name, color, emit, s=2.0):
    return flat(name, color, 0.2, emit=emit, emit_strength=s)


class Lazy(dict):
    """Only the materials a model really uses are made."""
    MAKE = {
        'steel': lambda: C.pbr('cart_steel', asset='Metal049A', tint=(0.78, 0.79, 0.8), rough=0.3, metal=1.0, normal=0.35),
        'dark': lambda: C.pbr('dark_metal', asset='Metal032', tint=(0.1, 0.1, 0.11), rough=0.45, metal=0.7, normal=0.4, contrast=0.6),
        'bronze': lambda: C.pbr('bronze', asset='Metal049A', tint=(0.5, 0.34, 0.16), rough=0.3, metal=1.0, normal=0.4),
        'gold': lambda: C.pbr('brushed_gold', asset='Metal049A', tint=(0.86, 0.62, 0.24), rough=0.26, metal=1.0, normal=0.35),
        'stone': lambda: C.pbr('portal_marble', asset='Marble012', tint=(0.09, 0.09, 0.1), mix=0.75, rough=0.2, normal=0.3),
        'stone_light': lambda: C.pbr('portal_travertine', asset='Travertine009', rough=0.45, normal=0.6),
        'granite': lambda: C.pbr('step_granite', asset='Concrete034', tint=(0.34, 0.34, 0.35), rough=0.6, normal=0.6),
        'glass': lambda: flat('front_glass', (0.05, 0.08, 0.1), 0.05, metal=0.4),
        'clear': lambda: flat('clear_pane', (0.85, 0.92, 0.95), 0.04, alpha=0.28, ior=1.5),
        'red': lambda: flat('cart_red', (0.62, 0.035, 0.025), 0.3, coat=0.5),
        'cream': lambda: flat('cart_cream', (0.93, 0.87, 0.74), 0.35, coat=0.4),
        'wcdoor': lambda: flat('wc_door', (0.045, 0.085, 0.075), 0.38, coat=0.3),
        'wcslat': lambda: C.pbr('wc_slats', asset='Wood049', tint=(0.30, 0.215, 0.15), mix=0.6, rough=0.7, normal=0.9),
        'wctile': lambda: C.pbr('wc_tile_green', asset='Tiles074', tint=(0.10, 0.20, 0.165), mix=0.8, rough=0.2, normal=0.6),
        'teal': lambda: flat('truck_teal', (0.02, 0.36, 0.38), 0.28, coat=0.6),
        'yellow': lambda: flat('mustard', (0.93, 0.62, 0.05), 0.35, coat=0.2),
        'white': lambda: flat('clean_white', (0.92, 0.92, 0.9), 0.35),
        'black': lambda: flat('satin_black', (0.02, 0.02, 0.022), 0.4),
        'rubber': lambda: flat('rubber', (0.025, 0.025, 0.025), 0.85),
        'chalk': lambda: flat('chalkboard', (0.025, 0.035, 0.032), 0.8),
        'cloth_red': lambda: C.pbr('canvas_red', asset='Fabric026', tint=(0.72, 0.05, 0.04), mix=0.95, rough=0.8, normal=0.6),
        'cloth_white': lambda: C.pbr('canvas_white', asset='Fabric026', tint=(0.93, 0.91, 0.86), mix=0.9, rough=0.8, normal=0.6),
        'cloth_teal': lambda: C.pbr('canvas_teal', asset='Fabric026', tint=(0.03, 0.5, 0.52), mix=0.95, rough=0.8, normal=0.6),
        'towel': lambda: C.pbr('towel_coral', asset='Fabric048', tint=(0.95, 0.36, 0.28), mix=0.9, rough=0.95, normal=1.0),
        'bun': lambda: flat('bun', (0.75, 0.42, 0.14), 0.6),
        'sausage': lambda: flat('sausage', (0.45, 0.09, 0.04), 0.3, coat=0.4),
        'lettuce': lambda: flat('greens', (0.18, 0.42, 0.06), 0.6),
        'warm': lambda: glow('warm_light', (0.95, 0.85, 0.65), (1.0, 0.8, 0.5), 2.0),
        'bulb': lambda: glow('marquee_bulb', (1.0, 0.95, 0.8), (1.0, 0.85, 0.55), 3.0),
        'pinkneon': lambda: glow('neon_pink', (1.0, 0.34, 0.66), (1.0, 0.12, 0.55), 4.0),
        'pinkpaint': lambda: flat('studio_pink', (0.82, 0.1, 0.38), 0.3, coat=0.6),
        'lightbox': lambda: glow('warm_lightbox', (0.96, 0.95, 0.92), (1.0, 0.95, 0.86), 1.3),
        'wine': lambda: C.pbr('red_carpet', asset='Carpet016', tint=(0.5, 0.015, 0.03), mix=0.95, rough=0.95, normal=0.8),
        'velvet': lambda: C.pbr('velvet_rope', asset='Fabric048', tint=(0.42, 0.01, 0.04), mix=0.95, rough=0.8, normal=0.5),
        'brick': lambda: C.pbr('wc_tile', asset='Tiles074', tint=(0.72, 0.8, 0.78), mix=0.6, rough=0.3, normal=0.6),
        'concrete': lambda: C.pbr('wc_concrete', asset='Concrete034', tint=(0.64, 0.62, 0.58), rough=0.8, normal=0.8),
        'cedar': lambda: C.pbr('cedar_slats', asset='Wood049', tint=(0.5, 0.27, 0.13), mix=0.6, rough=0.6, normal=0.7),
        'wood_white': lambda: C.pbr('painted_wood_white', asset='Wood051', tint=(0.92, 0.9, 0.85), mix=0.9, rough=0.55, normal=0.9),
        'wood_teal': lambda: C.pbr('painted_wood_teal', asset='Wood051', tint=(0.16, 0.6, 0.6), mix=0.9, rough=0.55, normal=0.9),
        'wood_coral': lambda: C.pbr('painted_wood_coral', asset='Wood051', tint=(0.93, 0.36, 0.28), mix=0.9, rough=0.55, normal=0.9),
        'teak': lambda: C.pbr('teak', asset='Wood049', tint=(0.6, 0.37, 0.19), mix=0.5, rough=0.6, normal=0.7),
        'rope': lambda: C.pbr('net_rope', asset='Fabric026', tint=(0.85, 0.82, 0.72), mix=0.8, rough=0.9, normal=0.6),
        'grass': lambda: flat('dune_blade', (0.42, 0.45, 0.16), 0.75),
        'grass_dry': lambda: flat('dune_blade_dry', (0.66, 0.54, 0.28), 0.8),
        'weed': lambda: flat('seaweed', (0.11, 0.07, 0.03), 0.7),
        'shell': lambda: flat('shell', (0.9, 0.78, 0.68), 0.35),
        'shell_pink': lambda: flat('shell_pink', (0.85, 0.5, 0.45), 0.35),
        'leaf': lambda: flat('planter_leaf', (0.06, 0.2, 0.05), 0.5),
        'leaf_lite': lambda: flat('shrub_leaf_lite', (0.11, 0.27, 0.06), 0.55),
        'leaf_deep': lambda: flat('shrub_leaf_deep', (0.02, 0.07, 0.02), 0.8),
        'soil': lambda: flat('soil', (0.05, 0.035, 0.025), 0.95),
        'poster_a': lambda: flat('poster_night', (0.06, 0.05, 0.2), 0.3),
        'poster_b': lambda: flat('poster_sunset', (0.95, 0.4, 0.12), 0.3),
    }

    def __missing__(self, k):
        self[k] = self.MAKE[k]()
        return self[k]


def at(o, loc, rot=None):
    o = C.apply_mods(o)
    if rot is not None:
        o.data.transform(rot)
    o.data.transform(Matrix.Translation(Vector(loc)))
    o.data.update()
    return o


RX = lambda d: Matrix.Rotation(math.radians(d), 4, 'X')
RY = lambda d: Matrix.Rotation(math.radians(d), 4, 'Y')
RZ = lambda d: Matrix.Rotation(math.radians(d), 4, 'Z')


def letters(body, size, mat, loc, font=SANS, depth=0.03, bevel=0.006, align='CENTER', spacing=1.0):
    """Raised metal (or lit) letters facing -Y."""
    cu = bpy.data.curves.new('txt', 'FONT')
    cu.body = body
    cu.font = bpy.data.fonts.load(font, check_existing=True)
    cu.size = size
    cu.align_x = align
    cu.align_y = 'CENTER'
    cu.extrude = depth
    cu.bevel_depth = bevel
    cu.bevel_resolution = 1
    cu.resolution_u = 4
    cu.space_character = spacing
    ob = C.link(bpy.data.objects.new('txt', cu))
    cu.materials.append(mat)
    return at(ob, loc, RX(90))


def box(M, m, size, loc, bev=0.01, segs=2, uv=0.6):
    return C.rbox('b', size, loc, M[m], bev=bev, segs=segs, uv=uv)


def turned(M, m, prof, loc=(0, 0, 0), rot=None, segs=32):
    return at(C.lathe('t', prof, segs=segs, mat=M[m]), loc, rot)


def pipe(M, m, pts, r, smooth=False):
    return C.tube('p', pts, radius=r, mat=M[m], res=6, bevel_res=3, smooth_path=smooth)


def wheel(M, r, w, loc, spokes=8):
    """A pneumatic cart wheel with its rim, spokes and hub; axle along X."""
    ps = []
    tr = w * 0.5
    tyre = [(r - tr + tr * math.cos(a) * 1.0, tr * math.sin(a)) for a in [math.radians(-150 + 300 * k / 14) for k in range(15)]]
    ps.append(C.lathe('tyre', tyre, segs=40, mat=M['rubber']))
    ri = r - tr * 1.75
    ps.append(C.lathe('rim', [(ri, -w * 0.4), (ri + 0.03, -w * 0.42), (ri + 0.03, w * 0.42), (ri, w * 0.4), (ri - 0.012, 0), (ri, -w * 0.4)], segs=40, mat=M['steel'], cap=False))
    ps.append(C.lathe('hub', [(0, -w * 0.7), (0.04, -w * 0.7), (0.05, -w * 0.4), (0.05, w * 0.4), (0.04, w * 0.7), (0, w * 0.75)], segs=20, mat=M['steel']))
    for k in range(spokes):
        a = TAU * k / spokes
        ps.append(C.tube('sp', [(0.03 * math.cos(a), 0.03 * math.sin(a), 0), (ri * math.cos(a), ri * math.sin(a), 0)], radius=0.008, mat=M['steel'], res=1, bevel_res=2, smooth_path=False))
    return [at(p, loc, RY(90)) for p in ps]


def canopy(M, r, h, drop, mats, sides=8, scallop=0.14, seg=6):
    """A market umbrella: sagging panels between the ribs in alternating colours, a scalloped valance, ribs, finial."""
    parts = []
    for k in range(sides):
        a0, a1 = TAU * k / sides, TAU * (k + 1) / sides
        rings = []
        for i in range(9):
            t = i / 8
            ring = []
            for j in range(seg + 1):
                u = j / seg
                a = a0 + (a1 - a0) * u
                chord = math.cos(math.pi / sides) / math.cos((u - 0.5) * TAU / sides)
                rr = 0.02 + (r - 0.02) * t * (chord * 0.985 + 0.015 - 0.02 * math.sin(math.pi * u) * t)
                z = h - drop * (t ** 1.25) - 0.05 * math.sin(math.pi * u) * t * (1 - t * 0.4)
                ring.append((rr * math.cos(a), rr * math.sin(a), z))
            rings.append(ring)
        low = []
        for j, p in enumerate(rings[-1]):
            u = j / seg
            low.append((p[0] * 1.004, p[1] * 1.004, p[2] - 0.1 - scallop * math.sin(math.pi * u)))
        rings.append(low)
        p = C.loft('panel', rings, M[mats[k % len(mats)]], closed=False, smooth=True, uv=0.5)
        C.solidify(p, 0.006)
        parts.append(p)
        parts.append(pipe(M, 'steel', [(0.03 * math.cos(a0), 0.03 * math.sin(a0), h - 0.03), (r * 0.5 * math.cos(a0), r * 0.5 * math.sin(a0), h - drop * 0.42 - 0.02), (r * math.cos(a0), r * math.sin(a0), h - drop - 0.012)], 0.009))
        parts.append(pipe(M, 'steel', [(0.04 * math.cos(a0), 0.04 * math.sin(a0), h - drop - 0.25), (r * 0.5 * math.cos(a0), r * 0.5 * math.sin(a0), h - drop * 0.42 - 0.03)], 0.007))
    parts.append(turned(M, 'steel', [(0, h - 0.02), (0.05, h - 0.02), (0.055, h + 0.01), (0.02, h + 0.04), (0.028, h + 0.07), (0, h + 0.1)], segs=20))
    parts.append(turned(M, 'steel', [(0, h - drop - 0.3), (0.045, h - drop - 0.3), (0.045, h - drop - 0.22), (0, h - drop - 0.22)], segs=20))
    return parts


def bottle(M, m, loc, h=0.2, r=0.032):
    return [turned(M, m, [(0, 0), (r, 0), (r * 1.03, 0.01), (r * 1.03, h * 0.6), (r * 0.5, h * 0.78), (r * 0.42, h * 0.84), (0.004, h), (0, h)], loc, segs=20)]


def hotdog(M, loc, rz=0):
    ps = []
    for sx in (-1, 1):
        ps.append(C.softbox('bun', (0.042, 0.16, 0.05), radius=0.02, step=0.012, mat=M['bun'], loc=(sx * 0.024, 0, 0.025)))
    ps.append(C.tube('dog', [(0, -0.09, 0.045), (0, 0, 0.05), (0, 0.09, 0.045)], radius=0.015, mat=M['sausage'], res=4, bevel_res=3))
    ps.append(C.tube('must', [(0.006 * (-1) ** k, -0.07 + 0.02 * k, 0.066) for k in range(8)], radius=0.004, mat=M['yellow'], res=3, bevel_res=2))
    return [at(p, loc, RZ(rz)) for p in ps]


def menu_board(M, w, h, loc, title, rows, tilt=0):
    ps = [C.rbox('mb', (w, 0.03, h), (0, 0, 0), M['chalk'], bev=0.004)]
    for sx in (-1, 1):
        ps.append(C.rbox('mf', (0.035, 0.05, h + 0.05), (sx * w / 2, 0, 0), M['teak'], bev=0.006))
    for sz in (-1, 1):
        ps.append(C.rbox('mf', (w + 0.05, 0.05, 0.035), (0, 0, sz * h / 2), M['teak'], bev=0.006))
    ps.append(letters(title, h * 0.15, M['cream'], (0, -0.018, h * 0.34), depth=0.001, bevel=0))
    n = len(rows)
    for i, (a, b) in enumerate(rows):
        z = h * 0.16 - i * h * 0.56 / max(1, n - 1)
        ps.append(letters(a, h * 0.075, M['white'], (-w * 0.43, -0.018, z), depth=0.001, bevel=0, align='LEFT'))
        ps.append(letters(b, h * 0.075, M['yellow'], (w * 0.43, -0.018, z), depth=0.001, bevel=0, align='RIGHT'))
    return [at(p, loc, RX(tilt)) for p in ps]


def food_cart():
    M = Lazy()
    P = []
    W, D, z0, z1 = 2.1, 0.86, 0.42, 1.02
    # the body: stainless box with red panels set into rolled frames on every side
    P.append(C.softbox('body', (W, D, z1 - z0), radius=0.035, step=0.05, mat=M['steel'], loc=(0, 0, (z0 + z1) / 2)))
    for k in range(3):
        x = -0.68 + k * 0.68
        P.append(C.softbox('panel', (0.6, 0.02, 0.44), radius=0.01, step=0.04, mat=M['red'], loc=(x, -D / 2 - 0.006, 0.72)))
        P.append(box(M, 'steel', (0.05, 0.035, 0.016), (x + 0.22, -D / 2 - 0.03, 0.86), 0.005))
        P.append(C.poly_tube('trim', [(x + a, -D / 2 - 0.016, 0.72 + b) for a, b in ((-0.29, -0.21), (0.29, -0.21), (0.29, 0.21), (-0.29, 0.21))], 0.007, M['steel']))
    P.append(letters('HOT DOGS', 0.17, M['cream'], (0, -D / 2 - 0.024, 0.71), depth=0.006, bevel=0.002))
    for sx in (-1, 1):
        P.append(C.softbox('panel', (0.02, 0.7, 0.44), radius=0.01, step=0.04, mat=M['red'], loc=(sx * (W / 2 + 0.004), 0, 0.72)))
    # counter with a raised lip, the hot wells with lids, the flat griddle with sausages rolling on bars
    P.append(C.softbox('top', (W + 0.12, D + 0.12, 0.04), radius=0.018, step=0.05, mat=M['steel'], loc=(0, 0, z1 + 0.02)))
    for k in range(3):
        x = -0.78 + k * 0.36
        P.append(box(M, 'steel', (0.32, 0.5, 0.05), (x, 0.06, z1 + 0.06), 0.012))
        P.append(C.softbox('lid', (0.29, 0.46, 0.05), radius=0.022, step=0.02, mat=M['steel'], loc=(x, 0.06, z1 + 0.1)))
        P.append(pipe(M, 'black', [(x - 0.06, 0.06, z1 + 0.12), (x - 0.05, 0.06, z1 + 0.16), (x + 0.05, 0.06, z1 + 0.16), (x + 0.06, 0.06, z1 + 0.12)], 0.009, True))
    P.append(box(M, 'black', (0.72, 0.52, 0.07), (0.55, 0.06, z1 + 0.07), 0.012))
    for k in range(9):
        y = -0.15 + k * 0.052
        P.append(turned(M, 'steel', [(0, 0), (0.013, 0), (0.013, 0.66), (0, 0.66)], (0.22, y, z1 + 0.12), RY(90), 16))
    for k in range(8):
        for j in range(3):
            y, x = -0.124 + k * 0.052, 0.34 + j * 0.2
            P.append(C.tube('dog', [(x - 0.08, y, z1 + 0.146), (x, y, z1 + 0.15), (x + 0.08, y, z1 + 0.146)], radius=0.015, mat=M['sausage'], res=3, bevel_res=3))
    # sneeze guard: curved glass on posts
    for x in (0.16, 0.94):
        P.append(pipe(M, 'steel', [(x, -0.3, z1 + 0.04), (x, -0.3, z1 + 0.34), (x, -0.12, z1 + 0.44)], 0.01))
    g = C.loft('guard', [[(x, -0.31 + 0.2 * max(0, t - 0.55) / 0.45, z1 + 0.1 + 0.34 * t) for t in [j / 10 for j in range(11)]] for x in (0.16, 0.94)], M['clear'], closed=False, uv=0.5)
    C.solidify(g, 0.008)
    P.append(g)
    # the front shelf with condiments, napkins, two ready hot dogs on a paper tray
    P.append(C.softbox('shelf', (W, 0.28, 0.03), radius=0.013, step=0.05, mat=M['steel'], loc=(0, -D / 2 - 0.2, 0.94)))
    for x in (-0.85, 0, 0.85):
        P.append(pipe(M, 'steel', [(x, -D / 2, 0.72), (x, -D / 2 - 0.2, 0.92)], 0.011))
    for m, x in (('red', -0.82), ('yellow', -0.72), ('red', -0.62), ('yellow', -0.52), ('lettuce', -0.42)):
        P += bottle(M, m, (x, -D / 2 - 0.22, 0.955))
    P.append(C.softbox('napkin', (0.16, 0.12, 0.14), radius=0.015, step=0.02, mat=M['black'], loc=(-0.2, -D / 2 - 0.2, 1.03)))
    P.append(box(M, 'white', (0.11, 0.1, 0.02), (-0.2, -D / 2 - 0.215, 1.1), 0.004))
    P.append(box(M, 'white', (0.34, 0.2, 0.012), (0.25, -D / 2 - 0.2, 0.962), 0.004))
    P += hotdog(M, (0.17, -D / 2 - 0.2, 0.968)) + hotdog(M, (0.31, -D / 2 - 0.2, 0.968), 8)
    # drinks cooler on the far end with cans in the ice
    P.append(C.softbox('cooler', (0.42, 0.62, 0.5), radius=0.04, step=0.04, mat=M['red'], loc=(1.34, 0.02, 0.67)))
    P.append(C.softbox('coollid', (0.44, 0.3, 0.05), radius=0.02, step=0.03, mat=M['white'], loc=(1.34, 0.19, 0.95)))
    for k in range(6):
        P.append(turned(M, ('steel', 'red', 'teal')[k % 3], [(0, 0), (0.028, 0), (0.033, 0.008), (0.033, 0.1), (0.028, 0.112), (0, 0.11)], (1.22 + (k % 3) * 0.11, -0.2 + (k // 3) * 0.11, 0.88), segs=18))
    P.append(box(M, 'dark', (0.06, 0.5, 0.05), (1.2, 0.02, 0.4), 0.01))
    # chassis: two spoked wheels, axle, a fork caster, push handle, gas bottle
    P.append(pipe(M, 'dark', [(-0.3, -0.56, 0.36), (-0.3, 0.56, 0.36)], 0.02))
    for y in (-0.54, 0.54):
        P += [at(p, (-0.3, y, 0.36), RZ(90)) for p in wheel(M, 0.36, 0.08, (0, 0, 0), 12)]
    for y in (-0.34, 0.34):
        P.append(pipe(M, 'dark', [(0.85, y, 0.44), (0.85, y, 0.13)], 0.022))
        P += [at(p, (0.85, y, 0.1), RZ(90)) for p in wheel(M, 0.1, 0.05, (0, 0, 0), 5)]
    P.append(pipe(M, 'steel', [(-W / 2, -0.32, 0.92), (-W / 2 - 0.3, -0.32, 1.0), (-W / 2 - 0.34, -0.2, 1.0), (-W / 2 - 0.34, 0.2, 1.0), (-W / 2 - 0.3, 0.32, 1.0), (-W / 2, 0.32, 0.92)], 0.017, True))
    P.append(turned(M, 'white', [(0, 0), (0.13, 0), (0.15, 0.03), (0.15, 0.3), (0.11, 0.38), (0.04, 0.4), (0.04, 0.46), (0, 0.46)], (0.35, 0.1, 0.02), segs=28))
    # menu board on two posts, and the striped umbrella
    for x in (-1.0, -0.36):
        P.append(pipe(M, 'steel', [(x, 0.36, z1), (x, 0.36, 2.0)], 0.013))
    P += menu_board(M, 0.8, 0.62, (-0.68, 0.33, 1.66), 'MENU', [('HOT DOG', '$4'), ('CHILI DOG', '$5'), ('PRETZEL', '$3'), ('SODA', '$2')])
    P.append(turned(M, 'steel', [(0, 0), (0.022, 0), (0.022, 1.65), (0, 1.65)], (0.12, 0.34, z1), segs=20))
    P += [at(p, (0.12, 0.1, 0), RX(-3)) for p in canopy(M, 1.5, 2.85, 0.55, ['cloth_red', 'cloth_white'])]
    return P, 'hot dog cart with striped umbrella', {'origin': (0, 0, 0)}, {}, {'dir': (0.55, -1.0, 0.35), 'zoom': 0.9}


def food_truck():
    M = Lazy()
    P = []
    L, W = 5.6, 2.1      # along X (cab toward +X), service side -Y
    zb, zt = 0.55, 2.95
    # the kitchen body: a lofted shell with rounded roof edges
    def ring(x, w, b, t, r=0.16):
        pts = []
        for (sy, sz, a0) in ((1, 0, -90), (1, 1, 0), (-1, 1, 90), (-1, 0, 180)):
            rr = r if sz else 0.05
            cy, cz = sy * (w / 2 - rr), (t - rr) if sz else (b + rr)
            for k in range(6):
                a = math.radians(a0 + 90 * k / 5)
                pts.append((x, cy + rr * math.cos(a), cz + rr * math.sin(a)))
        return pts
    x0, x1 = -L / 2, L / 2 - 1.45
    xs = [x0, x0 + 0.02, x0 + 0.08] + [x0 + 0.08 + (x1 - x0 - 0.16) * k / 8 for k in range(1, 9)] + [x1 - 0.02, x1]
    P.append(C.loft('shell', [ring(x, W - (0.1 if x in (x0, x1) else 0.03 if i in (1, len(xs) - 2) else 0), zb, zt - (0.05 if x in (x0, x1) else 0)) for i, x in enumerate(xs)], M['teal'], cap_start=True, cap_end=True, uv=0.6))
    # cab: windscreen raked back, lofted from bumper to roof
    cab = []
    for (x, t) in ((x1 - 0.02, 2.5), (x1 + 0.35, 2.5), (x1 + 0.62, 2.36), (x1 + 0.98, 1.5), (x1 + 1.3, 1.34), (x1 + 1.43, 1.1)):
        cab.append(ring(x, W - 0.14 - 0.1 * max(0, (x - x1 - 0.6)), zb - 0.05, t, 0.14))
    P.append(C.loft('cab', cab, M['teal'], cap_start=True, cap_end=True, uv=0.6))
    def slab(pts, m, t=0.02):
        o = C.loft('slab', [pts[:2], [pts[3], pts[2]]], M[m], closed=False, smooth=False, uv=0.5)
        C.solidify(o, t, 0)
        return o
    ws = [(x1 + 0.655, -0.78, 2.29), (x1 + 0.655, 0.78, 2.29), (x1 + 0.975, 0.84, 1.55), (x1 + 0.975, -0.84, 1.55)]
    P.append(slab(ws, 'glass'))
    P.append(C.poly_tube('wsgasket', ws, 0.018, M['rubber']))
    for k, y in enumerate((-0.35, 0.35)):
        P.append(pipe(M, 'black', [(x1 + 1.02, y, 1.5), (x1 + 0.82, y + 0.42, 1.94)], 0.009))
    for sy in (-1, 1):
        y = sy * (W / 2 - 0.066)
        win = [(x1 + 0.16, y, 2.3), (x1 + 0.56, y, 2.28), (x1 + 0.86, y, 1.58), (x1 + 0.16, y, 1.58)]
        P.append(slab(win, 'glass', 0.02))
        P.append(C.poly_tube('wgasket', win, 0.014, M['rubber']))
        P.append(C.poly_tube('doorseam', [(x1 + 0.08, y, 2.4), (x1 + 0.08, y, 0.72), (x1 + 0.95, y, 0.72), (x1 + 0.95, y, 1.45), (x1 + 0.6, y, 2.4)], 0.006, M['black']))
        P.append(C.softbox('handle', (0.14, 0.04, 0.035), radius=0.014, step=0.01, mat=M['steel'], loc=(x1 + 0.22, y + sy * 0.02, 1.45)))
        P.append(pipe(M, 'black', [(x1 + 0.92, y, 1.62), (x1 + 0.96, y + sy * 0.2, 1.7)], 0.012))
        P.append(C.softbox('mirror', (0.07, 0.16, 0.3), radius=0.03, step=0.02, mat=M['black'], loc=(x1 + 0.97, y + sy * 0.24, 1.78)))
    fx = x1 + 1.43
    for sy in (-1, 1):
        P.append(turned(M, 'steel', [(0, 0), (0.12, 0), (0.125, 0.03), (0.1, 0.045), (0, 0.045)], (fx - 0.02, sy * 0.72, 0.94), RY(90), 32))
        P.append(turned(M, 'warm', [(0, 0), (0.095, 0), (0.07, 0.03), (0, 0.045)], (fx + 0.015, sy * 0.72, 0.94), RY(90), 32))
        P.append(C.softbox('ind', (0.04, 0.16, 0.06), radius=0.016, step=0.012, mat=M['yellow'], loc=(fx + 0.005, sy * 0.72, 0.76)))
        P.append(C.softbox('tail', (0.03, 0.1, 0.26), radius=0.012, step=0.02, mat=M['red'], loc=(x0 - 0.01, sy * 0.86, 0.98)))
    for k in range(6):
        P.append(box(M, 'steel', (0.03, 1.04, 0.022), (fx + 0.005, 0, 0.78 + k * 0.055), 0.007))
    P.append(C.softbox('bumperf', (0.14, W - 0.05, 0.2), radius=0.05, step=0.04, mat=M['steel'], loc=(fx + 0.03, 0, 0.52)))
    P.append(C.softbox('bumperr', (0.14, W - 0.05, 0.16), radius=0.04, step=0.04, mat=M['steel'], loc=(x0 - 0.05, 0, 0.52)))
    P.append(box(M, 'white', (0.02, 0.32, 0.16), (fx + 0.11, 0, 0.53), 0.004))
    # wheels under dark arches
    for x in (x0 + 1.05, x1 + 0.72):
        for sy in (-1, 1):
            ya = sy * (W / 2 - 0.01 if x < 0 else W / 2 - 0.09)
            P.append(C.tube('arch', [(x + 0.5 * math.cos(math.radians(a)), ya, 0.43 + 0.5 * math.sin(math.radians(a))) for a in range(4, 181, 16)], radius=0.035, mat=M['black'], res=4, bevel_res=3))
            P += [at(p, (x, sy * (W / 2 - 0.1), 0.41), RZ(90)) for p in wheel(M, 0.41, 0.24, (0, 0, 0), 10)]
            well = C.lathe('well', [(0, 0), (0.46, 0), (0.46, 0.02), (0, 0.02)], segs=40, mat=M['black'])
            P.append(at(well, (x, sy * (W / 2 - 0.24), 0.43), RX(90)))
    # cream sweep stripe and the name
    for sy in (-1, 1):
        P.append(C.softbox('stripe', (x1 - x0 - 0.1, 0.014, 0.34), radius=0.006, step=0.2, mat=M['cream'], loc=((x0 + x1) / 2, sy * (W / 2 + 0.004), 0.86)))
    P.append(letters('TACOS  ·  BURRITOS  ·  ELOTE', 0.19, M['red'], ((x0 + x1) / 2, -W / 2 - 0.016, 0.86), depth=0.004, bevel=0.0015))
    # the service window: steel frame, lit kitchen behind it, counter shelf, the flap held up on gas struts, striped awning
    cx, ww, h0, h1 = (x0 + x1) / 2 - 0.35, 2.5, 1.32, 2.3
    y = -W / 2
    P.append(box(M, 'black', (ww, 0.04, h1 - h0), (cx, y - 0.005, (h0 + h1) / 2), 0.004))
    P.append(box(M, 'steel', (ww - 0.1, 0.02, h1 - h0 - 0.1), (cx, y - 0.02, (h0 + h1) / 2), 0.004))
    P.append(box(M, 'warm', (ww - 0.5, 0.03, 0.05), (cx, y - 0.04, h1 - 0.1), 0.01))
    for k in range(7):       # shelves with jars, cups and a hanging rail of tools
        xx = cx - ww / 2 + 0.28 + k * 0.32
        P.append(turned(M, ('red', 'lettuce', 'yellow', 'white')[k % 4], [(0, 0), (0.05, 0), (0.054, 0.01), (0.054, 0.12), (0.04, 0.14), (0.04, 0.16), (0, 0.16)], (xx, y - 0.09, 1.87), segs=18))
    P.append(box(M, 'steel', (ww - 0.12, 0.14, 0.02), (cx, y - 0.09, 1.86), 0.004))
    for (a, b, w, h) in ((0, (h0 + h1) / 2 + (h1 - h0) / 2, ww + 0.1, 0.06), (0, h0, ww + 0.1, 0.06), (-ww / 2, (h0 + h1) / 2, 0.06, h1 - h0), (ww / 2, (h0 + h1) / 2, 0.06, h1 - h0)):
        P.append(box(M, 'steel', (w, 0.1, h), (cx + a, y - 0.04, b), 0.012))
    P.append(C.softbox('counter', (ww + 0.3, 0.4, 0.04), radius=0.018, step=0.06, mat=M['steel'], loc=(cx, y - 0.24, 1.29)))
    for k in range(4):
        xx = cx - ww / 2 + 0.15 + k * (ww - 0.3) / 3
        P.append(pipe(M, 'steel', [(xx, y, 1.0), (xx, y - 0.34, 1.26)], 0.013))
    for m, dx in (('red', -0.95), ('lettuce', -0.85), ('yellow', -0.75)):
        P += bottle(M, m, (cx + dx, y - 0.28, 1.31))
    P.append(C.softbox('nap', (0.16, 0.12, 0.14), radius=0.015, step=0.02, mat=M['black'], loc=(cx - 0.5, y - 0.26, 1.385)))
    for k in range(3):       # tacos in a paper boat
        arc = C.loft('taco', [[(0.075 * math.cos(a) * (1 - 0.02 * j), -0.02 + 0.02 * j, 0.06 * math.sin(a)) for a in [math.pi * i / 12 for i in range(13)]] for j in range(3)], M['bun'], closed=False)
        C.solidify(arc, 0.006)
        P.append(at(arc, (cx + 0.35 + k * 0.02, y - 0.3 + k * 0.07, 1.325)))
        P.append(C.softbox('fill', (0.12, 0.035, 0.035), radius=0.014, step=0.01, mat=M['lettuce'], loc=(cx + 0.35 + k * 0.02, y - 0.3 + k * 0.07, 1.375)))
    P.append(box(M, 'white', (0.24, 0.3, 0.012), (cx + 0.37, y - 0.23, 1.318), 0.004))
    # awning: striped cloth swept over a frame
    n = 12
    for k in range(n):
        xa, xb = cx - ww / 2 - 0.1 + (ww + 0.2) * k / n, cx - ww / 2 - 0.1 + (ww + 0.2) * (k + 1) / n
        rings = []
        for i in range(7):
            t = i / 6
            rings.append([(xa + (xb - xa) * u, y - 0.03 - 1.0 * t, 2.62 - 0.36 * t - 0.05 * math.sin(math.pi * t)) for u in (0, 0.25, 0.5, 0.75, 1)])
        rings.append([(xa + (xb - xa) * u, y - 1.035, 2.2 - 0.07 * math.sin(math.pi * u)) for u in (0, 0.25, 0.5, 0.75, 1)])
        o = C.loft('awn', rings, M['cloth_red' if k % 2 else 'cloth_white'], closed=False, uv=0.5)
        C.solidify(o, 0.006)
        P.append(o)
    for xx in (cx - ww / 2 - 0.09, cx + ww / 2 + 0.09):
        P.append(pipe(M, 'steel', [(xx, y, 2.6), (xx, y - 1.02, 2.25), (xx, y, 2.08)], 0.012))
    P.append(pipe(M, 'steel', [(cx - ww / 2 - 0.09, y - 1.02, 2.25), (cx + ww / 2 + 0.09, y - 1.02, 2.25)], 0.012))
    for k in range(15):      # string of bulbs under the awning's edge
        P.append(turned(M, 'bulb', [(0, -0.06), (0.022, -0.045), (0.026, -0.025), (0.012, 0), (0, 0)], (cx - ww / 2 + k * ww / 14, y - 0.98, 2.2), segs=14))
    P += menu_board(M, 0.62, 0.86, (x1 - 0.42, y - 0.035, 1.75), 'TACO MENU', [('AL PASTOR', '$4'), ('CARNITAS', '$4'), ('CHICKEN', '$4'), ('ELOTE', '$5'), ('HORCHATA', '$3')])
    # roof: vent hood, air unit, the sign on its frame, back door with ladder
    P.append(turned(M, 'steel', [(0, 0), (0.17, 0), (0.17, 0.22), (0.24, 0.24), (0.24, 0.3), (0.1, 0.38), (0, 0.39)], (x0 + 0.7, 0.3, zt - 0.02), segs=32))
    P.append(C.softbox('ac', (0.8, 0.7, 0.26), radius=0.06, step=0.05, mat=M['white'], loc=(x1 - 0.8, 0.25, zt + 0.12)))
    for k in range(7):
        P.append(box(M, 'black', (0.006, 0.5, 0.12), (x1 - 1.205, 0.25, zt + 0.12), 0.0) if k == 0 else box(M, 'black', (0.56, 0.006, 0.012), (x1 - 0.8, -0.103, zt + 0.04 + k * 0.025), 0.0))
    P.append(letters('TACO EMPIRE', 0.42, M['warm'], (cx, y + 0.16, zt + 0.3), depth=0.03, bevel=0.008))
    P.append(box(M, 'black', (2.9, 0.03, 0.05), (cx, y + 0.2, zt + 0.07), 0.01))
    for k in range(6):
        P.append(pipe(M, 'black', [(cx - 1.3 + k * 0.52, y + 0.2, zt - 0.05), (cx - 1.3 + k * 0.52, y + 0.2, zt + 0.45)], 0.012))
    P.append(C.poly_tube('bdoor', [(x0 - 0.012, -0.1, 0.65), (x0 - 0.012, 0.66, 0.65), (x0 - 0.012, 0.66, 2.55), (x0 - 0.012, -0.1, 2.55)], 0.012, M['black']))
    P.append(box(M, 'glass', (0.02, 0.5, 0.5), (x0 - 0.01, 0.28, 2.15), 0.004))
    P.append(box(M, 'dark', (0.34, 0.7, 0.04), (x0 - 0.25, 0.28, 0.36), 0.01))
    P.append(pipe(M, 'dark', [(x0 + 0.1, -0.04, 0.5), (x0 - 0.2, -0.04, 0.36)], 0.014))
    P.append(box(M, 'dark', (L - 0.5, 1.5, 0.18), (0, 0, 0.5), 0.03))
    return P, 'taco truck with its service window, awning and lit sign', {'origin': (0, 0, 0)}, {}, {'dir': (0.5, -1.0, 0.3), 'zoom': 0.85}


def restroom_of(W, D, park):
    """A public restroom: tiled walls, cedar slats, a floating roof with a clerestory, two doors under lit signs, drinking fountain."""
    M = Lazy()
    P = []
    H = 2.75
    P.append(box(M, 'granite', (W + 0.3, D + 0.3, 0.06), (0, 0, 0.03), 0.015))
    P.append(box(M, 'concrete', (W - 0.1, D - 0.1, H - 0.4), (0, 0, 0.06 + (H - 0.4) / 2), 0.015, uv=1.2))
    P.append(box(M, 'wctile', (W - 0.06, 0.04, 1.3), (0, -D / 2 + 0.035, 0.71), 0.004, uv=0.6))
    P.append(box(M, 'steel', (W - 0.04, 0.05, 0.03), (0, -D / 2 + 0.03, 1.375), 0.006))
    n = int(W / 0.095)       # slats above the tiles and round the sides
    dw = 0.96
    dx = W / 4
    for k in range(n):
        x = -W / 2 + 0.06 + k * (W - 0.12) / (n - 1)
        if any(abs(x - s * dx) < dw / 2 + 0.08 for s in (-1, 1)):
            continue
        P.append(C.rbox('slat', (0.05, 0.04, 0.95), (x, -D / 2 + 0.02, 1.87), M['wcslat'], bev=0.006, segs=1, uv=0.5, uv_rot=True))
    m = int(D / 0.095)
    for sx in (-1, 1):
        for k in range(m):
            P.append(C.rbox('slat', (0.04, 0.05, 2.2), (sx * (W / 2 - 0.03), -D / 2 + 0.1 + k * (D - 0.2) / (m - 1), 1.2), M['wcslat'], bev=0.006, segs=1, uv=0.5, uv_rot=True))
    # clerestory glass band under the roof, roof with a thick rounded fascia, gutter and downpipe, skylight
    P.append(box(M, 'clear', (W - 0.2, D - 0.2, 0.28), (0, 0, H - 0.2), 0.004))
    P.append(box(M, 'warm', (W - 0.8, 0.06, 0.05), (0, -D / 2 + 0.3, H - 0.13), 0.01))
    for sx in (-1, 1):
        for sy in (-1, 1):
            P.append(box(M, 'dark', (0.07, 0.07, 0.3), (sx * (W / 2 - 0.12), sy * (D / 2 - 0.12), H - 0.2), 0.01))
    P.append(C.softbox('roof', (W + 0.9, D + 0.9, 0.16), radius=0.05, step=0.12, mat=M['concrete'], loc=(0, 0, H + 0.02)))
    P.append(C.softbox('fascia', (W + 0.96, D + 0.96, 0.07), radius=0.03, step=0.14, mat=M['dark'], loc=(0, 0, H - 0.04)))
    P.append(box(M, 'wcslat', (W + 0.7, D + 0.7, 0.02), (0, 0, H - 0.085), 0.004))
    for k in range(4 if W > 4 else 2):
        c = 4 if W > 4 else 2
        P.append(turned(M, 'warm', [(0, 0), (0.06, 0), (0.06, 0.012), (0, 0.012)], (-W / 2 + (k + 0.5) * W / c, -D / 2 - 0.22, H - 0.108), segs=20))
    P.append(C.softbox('sky', (W * 0.4, D * 0.35, 0.16), radius=0.06, step=0.06, mat=M['glass'], loc=(0, 0, H + 0.15)))
    P.append(pipe(M, 'dark', [(W / 2 + 0.02, D / 2 - 0.3, H - 0.1), (W / 2 + 0.02, D / 2 - 0.3, 0.1), (W / 2 + 0.1, D / 2 - 0.3, 0.07)], 0.035))
    # doors: steel frame, panelled leaf, kick plate, lever handle, pictogram sign lit on its own plate
    for s in (-1, 1):
        x, y = s * dx, -D / 2 + 0.01
        P.append(C.softbox('leaf', (dw - 0.06, 0.05, 2.08), radius=0.012, step=0.1, mat=M['wcdoor'], loc=(x, y, 1.12)))
        for zz, hh in ((1.62, 0.78), (0.82, 0.62)):
            P.append(C.poly_tube('mould', [(x + a, y - 0.03, zz + b) for a, b in ((-0.32, -hh / 2), (0.32, -hh / 2), (0.32, hh / 2), (-0.32, hh / 2))], 0.01, M['wcdoor']))
        P.append(box(M, 'steel', (dw - 0.12, 0.012, 0.26), (x, y - 0.03, 0.25), 0.004))
        for a in (-1, 1):
            P.append(box(M, 'dark', (0.05, 0.1, 2.16), (x + a * dw / 2, y - 0.01, 1.13), 0.01))
        P.append(box(M, 'dark', (dw + 0.05, 0.1, 0.06), (x, y - 0.01, 2.2), 0.01))
        P.append(turned(M, 'steel', [(0, 0), (0.028, 0), (0.028, 0.012), (0.01, 0.016), (0.01, 0.06), (0, 0.06)], (x + s * 0.36, y - 0.025, 1.08), RX(90), 20))
        P.append(pipe(M, 'steel', [(x + s * 0.36, y - 0.08, 1.08), (x + s * 0.24, y - 0.085, 1.075)], 0.01))
        # the pictogram, floating on a dark disc beside the head
        px = x
        pz = 1.62
        P.append(turned(M, 'white', [(0, 0), (0.155, 0), (0.155, 0.01), (0, 0.012)], (px, y - 0.03, pz), RX(90), 40))
        P.append(turned(M, 'dark', [(0, 0), (0.03, 0), (0.03, 0.006), (0, 0.006)], (px, y - 0.043, pz + 0.115), RX(90), 20))
        if s < 0:
            P.append(box(M, 'dark', (0.085, 0.008, 0.1), (px, y - 0.046, pz + 0.025), 0.002))
            for a in (-1, 1):
                P.append(box(M, 'dark', (0.034, 0.008, 0.12), (px + a * 0.022, y - 0.046, pz - 0.075), 0.002))
                P.append(box(M, 'dark', (0.02, 0.008, 0.11), (px + a * 0.058, y - 0.046, pz + 0.02), 0.002))
        else:
            tri = C.loft('dress', [[(px - 0.03, y - 0.045, pz + 0.075), (px + 0.03, y - 0.045, pz + 0.075)], [(px - 0.085, y - 0.045, pz - 0.05), (px + 0.085, y - 0.045, pz - 0.05)]], M['dark'], closed=False, smooth=False)
            C.solidify(tri, 0.006)
            P.append(tri)
            for a in (-1, 1):
                P.append(box(M, 'dark', (0.026, 0.008, 0.08), (px + a * 0.022, y - 0.046, pz - 0.095), 0.002))
                P.append(pipe(M, 'dark', [(px + a * 0.035, y - 0.046, pz + 0.07), (px + a * 0.08, y - 0.046, pz - 0.02)], 0.009))
    P.append(box(M, 'dark', (min(W - 0.5, 1.7), 0.05, 0.26), (0, -D / 2 - 0.02, 2.36), 0.01))
    P.append(letters('RESTROOMS', 0.15, M['lightbox'], (0, -D / 2 - 0.055, 2.355), depth=0.006, bevel=0.002))
    # drinking fountain between the doors, a bench and planter on the park one
    fx = 0
    P.append(C.softbox('fountain', (0.3, 0.3, 0.16), radius=0.05, step=0.03, mat=M['steel'], loc=(fx, -D / 2 - 0.12, 0.92)))
    P.append(turned(M, 'dark', [(0, 0), (0.1, 0), (0.1, 0.004), (0, 0.004)], (fx, -D / 2 - 0.13, 1.001), segs=28))
    P.append(pipe(M, 'steel', [(fx + 0.1, -D / 2 - 0.02, 0.98), (fx + 0.1, -D / 2 - 0.04, 1.08), (fx + 0.05, -D / 2 - 0.1, 1.08)], 0.011, True))
    P.append(C.softbox('fpipe', (0.14, 0.14, 0.8), radius=0.03, step=0.05, mat=M['steel'], loc=(fx, -D / 2 - 0.04, 0.46)))
    if park:
        for s in (-1, 1):
            P += planter(M, (s * (W / 2 - 0.1), -D / 2 - 0.35, 0.02), 0.28, 0.5, 11 + s)
    return P, 'public restroom pavilion', {'origin': (0, 0, 0)}, {}, {'dir': (0.5, -1.0, 0.3), 'zoom': 0.9}


def planter(M, loc, r, h, seed=1, m='dark', tall=0.75):
    """A turned planter with a full, leafy plant: arching blades with a folded midrib."""
    R = random.Random(seed)
    P = [turned(M, m, [(0, 0), (r * 0.72, 0), (r * 0.78, 0.03), (r, h * 0.85), (r * 1.06, h * 0.87), (r * 1.06, h), (r * 0.94, h), (r * 0.92, h * 0.9), (0, h * 0.9)], loc, segs=40),
         turned(M, 'soil', [(0, 0), (r * 0.92, 0), (r * 0.9, 0.02), (0, 0.04)], (loc[0], loc[1], loc[2] + h * 0.9), segs=28)]
    for k in range(34):
        a, l, out = R.random() * TAU, tall * (0.7 + R.random() * 0.5), 0.25 + R.random() * 0.75
        b = r * 0.5 * R.random()
        w = 0.04 + R.random() * 0.025
        rings = []
        for i in range(8):
            t = i / 7
            d = b + out * l * 0.75 * t ** 1.4
            z = l * (t - 0.42 * out * t * t)
            ww = w * math.sin(math.pi * min(1, 0.12 + t * 0.88)) + 0.002
            c, s = math.cos(a), math.sin(a)
            rings.append([(c * d - s * u * ww, s * d + c * u * ww, z + abs(u) * ww * 0.35) for u in (-1, 0, 1)])
        o = C.loft('leaf', rings, M['leaf'], closed=False)
        C.solidify(o, 0.003)
        P.append(at(o, (loc[0], loc[1], loc[2] + h * 0.9)))
    return P


def door_pair(M, x, y, w, h, frame='gold', z=0.0, pull=True):
    """Two glass leaves in a metal frame with tall pulls, rails and a threshold."""
    P = []
    for s in (-1, 1):
        cx = x + s * w / 4
        P.append(box(M, 'glass', (w / 2 - 0.1, 0.02, h - 0.12), (cx, y, z + h / 2), 0.003))
        for a in (-1, 1):
            P.append(box(M, frame, (0.055, 0.06, h), (cx + a * (w / 4 - 0.03), y, z + h / 2), 0.01))
        for zz, hh in ((0.14, 0.26), (h - 0.06, 0.11)):
            P.append(box(M, frame, (w / 2 - 0.1, 0.055, hh), (cx, y, z + zz), 0.01))
        if pull:
            px = x + s * 0.13
            P.append(pipe(M, frame, [(px, y - 0.1, z + 0.65), (px, y - 0.1, z + 1.75)], 0.018))
            for zz in (0.75, 1.65):
                P.append(pipe(M, frame, [(px, y, z + zz), (px, y - 0.1, z + zz)], 0.012))
    return P


def film_reel(M, r, loc):
    P = []
    ring = C.lathe('reel', [(r * 0.86, -0.03), (r, -0.03), (r * 1.02, 0), (r, 0.03), (r * 0.86, 0.03), (r * 0.86, -0.03)], segs=56, mat=M['gold'], cap=False)
    P.append(ring)
    P.append(C.lathe('hub', [(0, -0.04), (r * 0.2, -0.04), (r * 0.22, 0), (r * 0.2, 0.04), (0, 0.05)], segs=32, mat=M['gold']))
    for k in range(5):
        a = TAU * k / 5 + 0.3
        o = C.lathe('hole', [(r * 0.2, -0.02), (r * 0.235, -0.02), (r * 0.235, 0.02), (r * 0.2, 0.02), (r * 0.2, -0.02)], segs=28, mat=M['gold'], cap=False)
        P.append(at(o, (r * 0.53 * math.cos(a), r * 0.53 * math.sin(a), 0)))
        b = a + TAU / 10
        P.append(C.tube('arm', [(r * 0.2 * math.cos(b), r * 0.2 * math.sin(b), 0), (r * 0.88 * math.cos(b), r * 0.88 * math.sin(b), 0)], radius=0.035, mat=M['gold'], res=1, bevel_res=3, smooth_path=False))
    back = C.lathe('back', [(0, 0), (r * 0.9, 0), (r * 0.9, 0.02), (0, 0.02)], segs=48, mat=M['black'])
    P.append(at(back, (0, 0, -0.05)))
    return [at(p, loc, RX(90)) for p in P]


def poster(M, x, y, z, kind):
    """A lit one-sheet case: frame, light box, a layered paper-cut picture (our own, no film's)."""
    P = [box(M, 'gold', (1.2, 0.12, 1.75), (x, y, z), 0.02), box(M, 'lightbox', (1.06, 0.02, 1.6), (x, y - 0.06, z), 0.004)]
    yy = y - 0.075
    P.append(box(M, 'poster_a' if kind == 0 else 'poster_b', (0.98, 0.01, 1.5), (x, yy, z), 0.002))
    P.append(turned(M, 'cream' if kind == 0 else 'red', [(0, 0), (0.25, 0), (0.25, 0.006), (0, 0.006)], (x + (0.12 if kind == 0 else 0), yy - 0.005, z + 0.2), RX(90), 40))
    R = random.Random(kind + 4)
    if kind == 0:            # a night skyline
        xx = x - 0.47
        while xx < x + 0.4:
            w, h = 0.08 + R.random() * 0.08, 0.25 + R.random() * 0.5
            w = min(w, x + 0.48 - xx)
            P.append(box(M, 'black', (w, 0.006, h), (xx + w / 2, yy - 0.012, z - 0.5 + h / 2), 0.001))
            for k in range(int(h / 0.08)):
                if R.random() < 0.6:
                    P.append(box(M, 'yellow', (0.018, 0.004, 0.022), (xx + w * (0.3 + 0.4 * R.random()), yy - 0.017, z - 0.45 + k * 0.08), 0.0))
            xx += w + 0.008
        P.append(letters('NIGHT', 0.2, M['pinkneon'], (x, yy - 0.012, z - 0.58), depth=0.002, bevel=0.001))
    else:                    # a palm at sunset over the sea
        P.append(box(M, 'poster_a', (0.98, 0.006, 0.42), (x, yy - 0.01, z - 0.3), 0.001))
        P.append(C.tube('trunk', [(x - 0.28, yy - 0.016, z - 0.45), (x - 0.22, yy - 0.016, z - 0.1), (x - 0.1, yy - 0.016, z + 0.3)], radius=0.016, mat=M['black'], res=8, bevel_res=2, taper=[1.4, 0.7]))
        for k in range(8):
            a = math.radians(-20 + k * 32)
            P.append(C.tube('frond', [(x - 0.1, yy - 0.016, z + 0.3), (x - 0.1 + 0.16 * math.cos(a), yy - 0.016, z + 0.33 + 0.13 * math.sin(a)), (x - 0.1 + 0.3 * math.cos(a), yy - 0.016, z + 0.24 + 0.16 * math.sin(a))], radius=0.02, mat=M['black'], res=6, bevel_res=1, taper=[1, 0.15]))
        P.append(letters('GOLDEN', 0.18, M['cream'], (x, yy - 0.012, z - 0.6), depth=0.002, bevel=0.001))
    return P


def studio_front():
    """The Studio's entrance on the podium's south wall: 23 m wide, marquee 3.2 m out, origin at the middle of the wall line."""
    M = Lazy()
    P = []
    W = 22.0
    # portal: black marble piers with gold reveals, a stepped header behind the marquee
    P.append(box(M, 'stone', (W, 0.3, 4.9), (0, -0.16, 2.45), 0.02, uv=1.4))
    for x in (-10.6, -6.4, -3.5, 3.5, 6.4, 10.6):
        P.append(box(M, 'stone', (0.8, 0.62, 4.8), (x, -0.3, 2.4), 0.03, 3, uv=1.2))
        for a in (-0.28, -0.14, 0, 0.14, 0.28):       # fluting in gold
            P.append(turned(M, 'gold', [(0, 0), (0.022, 0), (0.022, 3.6), (0, 3.6)], (x + a, -0.61, 0.6), segs=12))
        P.append(box(M, 'gold', (0.88, 0.7, 0.14), (x, -0.3, 0.5), 0.02))
        P.append(box(M, 'gold', (0.88, 0.7, 0.14), (x, -0.3, 4.28), 0.02))
        P.append(box(M, 'granite', (0.94, 0.76, 0.42), (x, -0.3, 0.21), 0.02))
    # three pairs of glass doors in the middle bay under a transom, vestibule light behind
    for x in (-2.05, 0, 2.05):
        P += door_pair(M, x, -0.4, 1.9, 2.7)
        P.append(box(M, 'glass', (1.82, 0.02, 0.9), (x, -0.4, 3.3), 0.003))
        for k in range(3):
            P.append(box(M, 'gold', (0.03, 0.05, 0.9), (x - 0.5 + k * 0.5, -0.4, 3.3), 0.005))
    for x in (-3.06, -1.02, 1.02, 3.06):
        P.append(box(M, 'gold', (0.12, 0.14, 3.85), (x, -0.4, 1.95), 0.015))
    for zz in (2.78, 3.82):
        P.append(box(M, 'gold', (6.2, 0.14, 0.12), (0, -0.4, zz), 0.015))
    P.append(box(M, 'warm', (5.8, 0.04, 0.08), (0, -0.34, 3.72), 0.01))
    # poster cases between the outer piers, box-office window on the right, film reel on the left
    for x, k in ((-5.0, 0), (5.0, 1)):
        P += poster(M, x, -0.4, 2.3, k)
        P.append(pipe(M, 'gold', [(x, -0.35, 3.3), (x, -0.62, 3.38), (x, -0.7, 3.28)], 0.014, True))
        P.append(turned(M, 'gold', [(0.05, 0), (0.1, -0.08), (0.095, -0.08), (0.04, 0), (0, 0.01)], (x, -0.7, 3.28), segs=24))
    P += film_reel(M, 1.15, (-8.5, -0.42, 2.45))
    P.append(box(M, 'glass', (2.2, 0.03, 1.5), (8.5, -0.36, 1.95), 0.004))
    P.append(C.poly_tube('bo', [(8.5 + a, -0.39, 1.95 + b) for a, b in ((-1.1, -0.75), (1.1, -0.75), (1.1, 0.75), (-1.1, 0.75))], 0.045, M['gold'], sides=12))
    P.append(C.softbox('bocount', (2.5, 0.4, 0.07), radius=0.03, step=0.08, mat=M['stone'], loc=(8.5, -0.5, 1.14)))
    P.append(letters('BOX OFFICE', 0.24, M['bulb'], (8.5, -0.36, 3.02), depth=0.015, bevel=0.005))
    for a in (-0.5, 0.5):
        P.append(turned(M, 'steel', [(0.08, 0), (0.1, 0), (0.1, 0.02), (0.08, 0.02), (0.08, 0)], (8.5 + a, -0.39, 1.95), RX(90), 28))
    # the marquee: a swept body with rounded ends (plan = superellipse half), pink enamel, gold bands, chaser bulbs, white letter board
    def plan(w, d, z, n=40):
        pts = []
        for k in range(n + 1):
            a = math.pi * k / n
            e = 0.34
            c, s = math.cos(a), math.sin(a)
            pts.append((w / 2 * math.copysign(abs(c) ** e, c), -d * abs(s) ** e, z))
        return pts
    def band(w, d, z0, z1, m, grow=0.0):
        o = C.loft('band', [plan(w + grow, d + grow / 2, z0), plan(w + grow, d + grow / 2, z1)], M[m], closed=False, smooth=True, uv=0.6)
        C.smooth_by_angle(o, 40)
        C.solidify(o, 0.05, 1)
        return o
    MW, MD = 21.6, 3.2
    P.append(band(MW, MD, 4.55, 6.15, 'pinkpaint'))
    for z0, z1, g in ((4.45, 4.62, 0.16), (6.08, 6.25, 0.16), (5.0, 5.05, 0.06), (5.66, 5.71, 0.06)):
        P.append(band(MW, MD, z0, z1, 'gold', g))
    under, top = plan(MW, MD, 4.5), plan(MW, MD, 6.2)
    for ring, m, dz in ((under, 'black', 0), (top, 'black', 0)):
        c = (0, 0, ring[0][2])
        o = C.mesh_obj('lid', ring + [c], [(i, i + 1, len(ring)) for i in range(len(ring) - 1)], M[m])
        C.solidify(o, 0.03, 0)
        P.append(o)
    outer = plan(MW + 0.2, MD + 0.1, 0)
    L = [0]
    for a, b in zip(outer, outer[1:]):
        L.append(L[-1] + math.dist(a, b))
    def along(s):
        for i in range(1, len(L)):
            if L[i] >= s:
                t = (s - L[i - 1]) / max(1e-9, L[i] - L[i - 1])
                a, b = outer[i - 1], outer[i]
                return a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
        return outer[-1][:2]
    nb = int(L[-1] / 0.3)
    for k in range(nb + 1):
        x, y = along(L[-1] * k / nb)
        for z in (4.53, 6.17):
            P.append(turned(M, 'bulb', [(0, -0.055), (0.035, -0.04), (0.05, 0), (0.035, 0.04), (0, 0.055)], (x, y, z), segs=10))
    nx, ny = 14, 4            # lights in the soffit
    for i in range(nx):
        for j in range(ny):
            P.append(turned(M, 'bulb', [(0, -0.03), (0.05, -0.02), (0.07, 0), (0, 0)], (-9.4 + i * 18.8 / (nx - 1), -0.5 - j * 0.72, 4.48), segs=12))
    P.append(box(M, 'lightbox', (13.2, 0.04, 0.56), (0, -MD - 0.025, 5.35), 0.01))
    P.append(letters('NOW FILMING   ·   EMPIRE ORIGINALS   ·   STAGE 1', 0.36, M['black'], (0, -MD - 0.06, 5.35), depth=0.006, bevel=0.001))
    for zz in (5.17, 5.53):
        P.append(box(M, 'black', (13.2, 0.012, 0.014), (0, -MD - 0.05, zz), 0.0))
    # THE STUDIO: big channel letters standing on the marquee, neon inside gold returns
    P.append(letters('THE STUDIO', 1.5, M['gold'], (0, -MD + 0.35, 7.12), depth=0.14, bevel=0.02, spacing=1.08))
    P.append(letters('THE STUDIO', 1.5, M['pinkneon'], (0, -MD + 0.2, 7.12), depth=0.02, bevel=0.004, spacing=1.08))
    P.append(box(M, 'black', (11.6, 0.08, 0.08), (0, -MD + 0.42, 6.42), 0.01))
    for k in range(9):
        x = -5.6 + k * 1.4
        P.append(pipe(M, 'black', [(x, -MD + 0.45, 6.2), (x, -MD + 0.5, 7.7)], 0.025))
        P.append(pipe(M, 'black', [(x, -MD + 0.5, 7.4), (x, -0.4, 6.22)], 0.018))
    for x in (-8.4, 8.4):     # tie rods back to the wall
        P.append(pipe(M, 'gold', [(x, -MD + 0.3, 6.2), (x, 0.0, 8.4)], 0.03))
        P.append(turned(M, 'gold', [(0, 0), (0.14, 0), (0.14, 0.03), (0.05, 0.07), (0, 0.07)], (x, 0.0, 8.4), RX(90), 28))
    # red carpet out to the pavement with gold edges, brass posts and velvet ropes
    P.append(box(M, 'wine', (4.4, 7.0, 0.03), (0, -4.0, 0.03), 0.008, uv=0.8))
    for s in (-1, 1):
        P.append(box(M, 'gold', (0.07, 7.0, 0.036), (s * 2.2, -4.0, 0.03), 0.008))
        ys = [-2.2 - k * 1.5 for k in range(4)]
        for y in ys:
            P.append(turned(M, 'gold', [(0, 0), (0.17, 0), (0.175, 0.015), (0.12, 0.035), (0.035, 0.06), (0.027, 0.1), (0.027, 0.92), (0.04, 0.94), (0.04, 0.97), (0.055, 1.0), (0.05, 1.04), (0, 1.07)], (s * 2.45, y, 0), segs=28))
        for a, b in zip(ys, ys[1:]):
            pts = [(s * 2.45, a + (b - a) * t, 0.92 - 0.3 * (1 - (2 * t - 1) ** 2)) for t in [k / 6 for k in range(7)]]
            P.append(C.tube('rope', pts, radius=0.027, mat=M['velvet'], res=5, bevel_res=3))
    for s in (-1, 1):
        P += planter(M, (s * 3.5, -1.15, 0), 0.4, 0.75, 21 + s, 'stone', 1.1)
        P += planter(M, (s * 10.6, -1.1, 0), 0.4, 0.75, 31 + s, 'stone', 1.1)
    return P, 'The Studio entrance: marquee, doors, posters, red carpet', {'origin': (0, 0, 0)}, {}, {'dir': (0.35, -1.0, 0.12), 'zoom': 0.72, 'offset': (0, 0, -0.5)}


def elevator_doors(M, x, y, w=1.9, h=2.6, z=0.12):
    """Deco bronze elevator doors: two leaves with a raised sunburst and stepped bands, a lit floor dial above."""
    P = []
    for s in (-1, 1):
        cx = x + s * w / 4
        P.append(box(M, 'bronze', (w / 2 - 0.008, 0.05, h), (cx, y, z + h / 2), 0.006))
        for k in range(4):
            g = 0.06 + k * 0.05
            P.append(C.poly_tube('step', [(cx + a * (w / 4 - g), y - 0.03, zz) for a, zz in ((-1, z + g), (1, z + g), (1, z + h - g), (-1, z + h - g))], 0.008, M['gold'], sides=6))
        for k in range(9):      # the sunburst rises from the seam at the bottom third
            a = math.radians(4 + k * 10.2)
            r1 = min((w / 2 - 0.27) / max(0.08, math.cos(a)), 1.75)
            zc = z + 0.42
            P.append(C.tube('ray', [(x + s * 0.05 + s * 0.16 * math.cos(a), y - 0.032, zc + 0.16 * math.sin(a)), (x + s * r1 * math.cos(a), y - 0.032, min(z + h - 0.28, zc + r1 * math.sin(a)))], radius=0.011, mat=M['gold'], res=1, bevel_res=2, smooth_path=False, taper=[0.6, 1.2]))
    P.append(turned(M, 'gold', [(0, 0), (0.17, 0), (0.15, 0.03), (0.06, 0.05), (0, 0.055)], (x, y - 0.025, z + 0.42), RX(90), 36))
    P.append(box(M, 'black', (0.01, 0.056, h), (x, y, z + h / 2), 0.0))
    # surround: three stepped reveals
    for k, m in enumerate(('gold', 'stone', 'gold')):
        g, t, d = (0.0, 0.07, 0.16) if k == 0 else (0.07, 0.2, 0.22) if k == 1 else (0.27, 0.05, 0.28)
        for s in (-1, 1):
            P.append(box(M, m, (t, d, h + g + t), (x + s * (w / 2 + g + t / 2), y, z + (h + g + t) / 2), 0.012))
        P.append(box(M, m, (w + 2 * g + 2 * t, d, t), (x, y, z + h + g + t / 2), 0.012))
    # floor indicator: half dial with ticks, numbers and a hand
    zd = z + h + 0.42
    n = 24
    arc = [(x + 0.46 * math.cos(math.pi * k / n), y - 0.1, zd + 0.46 * math.sin(math.pi * k / n)) for k in range(n + 1)]
    plate = C.mesh_obj('dial', arc, [tuple(range(n + 1))], M['lightbox'])
    C.solidify(plate, 0.03, 0)
    P.append(plate)
    P.append(C.poly_tube('dialrim', arc, 0.024, M['gold'], sides=10))
    for k in range(7):
        a = math.pi * (0.08 + 0.84 * k / 6)
        c, s = math.cos(a), math.sin(a)
        P.append(pipe(M, 'black', [(x + 0.36 * c, y - 0.125, zd + 0.36 * s), (x + 0.42 * c, y - 0.125, zd + 0.42 * s)], 0.006))
        P.append(letters('L' if k == 6 else str((6 - k) * 5), 0.075, M['black'], (x + 0.3 * c, y - 0.12, zd + 0.3 * s + 0.01), depth=0.001, bevel=0))
    a = math.radians(152)
    P.append(C.tube('hand', [(x, y - 0.14, zd + 0.02), (x + 0.33 * math.cos(a), y - 0.14, zd + 0.02 + 0.33 * math.sin(a))], radius=0.013, mat=M['red'], res=1, bevel_res=2, smooth_path=False, taper=[1.2, 0.3]))
    P.append(turned(M, 'gold', [(0, 0), (0.05, 0), (0.04, 0.02), (0, 0.025)], (x, y - 0.13, zd + 0.02), RX(90), 20))
    return P


def tower_front():
    """Empire Tower's street entrance: the bronze elevator in a black marble portal, lobby doors each side, a glass canopy on steel fins."""
    M = Lazy()
    P = []
    W = 16.0
    P.append(box(M, 'stone', (W, 0.34, 4.6), (0, -0.16, 2.3), 0.02, uv=1.5))
    P.append(box(M, 'granite', (W + 0.8, 1.5, 0.12), (0, -0.7, 0.06), 0.02, 3, uv=1.2))
    for x in (-7.6, -4.6, -2.1, 2.1, 4.6, 7.6):       # travertine piers with bronze fins
        P.append(box(M, 'stone_light', (0.7, 0.66, 4.5), (x, -0.36, 2.36), 0.03, 3, uv=1.2))
        for a in (-0.2, 0, 0.2):
            P.append(box(M, 'bronze', (0.035, 0.06, 3.7), (x + a, -0.71, 2.4), 0.01))
        P.append(box(M, 'bronze', (0.78, 0.74, 0.22), (x, -0.36, 0.23), 0.02))
        P.append(C.softbox('sconce', (0.2, 0.14, 0.7), radius=0.05, step=0.04, mat=M['warm'], loc=(x, -0.76, 2.6)) if abs(x) in (2.1, 7.6) else box(M, 'bronze', (0.5, 0.05, 0.05), (x, -0.71, 4.1), 0.01))
    P += elevator_doors(M, 0, -0.42)
    # call panel
    P.append(C.softbox('panel', (0.2, 0.04, 0.42), radius=0.015, step=0.02, mat=M['gold'], loc=(1.48, -0.36, 1.25)))
    for k, m in ((0, 'warm'), (1, 'white')):
        P.append(turned(M, m, [(0, 0), (0.034, 0), (0.034, 0.01), (0.026, 0.016), (0, 0.016)], (1.48, -0.38, 1.33 - 0.14 * k), RX(90), 24))
        P.append(turned(M, 'black', [(0.034, 0), (0.044, 0), (0.044, 0.008), (0.034, 0.008), (0.034, 0)], (1.48, -0.38, 1.33 - 0.14 * k), RX(90), 24))
    # lobby doors and tall side lights
    for s in (-1, 1):
        P += door_pair(M, s * 3.35, -0.4, 1.75, 2.7, 'bronze', 0.12)
        P.append(box(M, 'glass', (1.75, 0.02, 1.1), (s * 3.35, -0.4, 3.5), 0.003))
        P.append(box(M, 'bronze', (1.8, 0.12, 0.12), (s * 3.35, -0.4, 2.89), 0.015))
        P.append(box(M, 'glass', (2.25, 0.02, 3.9), (s * 6.1, -0.4, 2.1), 0.003))
        for k in range(1, 3):
            P.append(box(M, 'bronze', (0.04, 0.08, 3.9), (s * 6.1 - 1.12 + k * 0.75, -0.42, 2.1), 0.008))
        for zz in (0.95, 2.9):
            P.append(box(M, 'bronze', (2.25, 0.08, 0.05), (s * 6.1, -0.42, zz), 0.008))
        P += planter(M, (s * 2.1, -1.3, 0.0), 0.36, 0.7, 41 + s, 'bronze', 1.0)
        P += planter(M, (s * 7.6, -1.3, 0.0), 0.42, 0.8, 51 + s, 'bronze', 1.2)
    # canopy: laminated glass on tapered steel fins, hung by tension rods; the letters stand on its front beam
    zc, dc, wc = 4.55, 3.1, 17.4
    for k in range(9):
        x = -wc / 2 + 0.3 + k * (wc - 0.6) / 8
        fin = [[(x - 0.03, -0.1, zc - 0.34), (x + 0.03, -0.1, zc - 0.34), (x + 0.03, -0.1, zc), (x - 0.03, -0.1, zc)],
               [(x - 0.03, -dc * 0.6, zc - 0.22), (x + 0.03, -dc * 0.6, zc - 0.22), (x + 0.03, -dc * 0.6, zc + 0.06), (x - 0.03, -dc * 0.6, zc + 0.06)],
               [(x - 0.03, -dc, zc), (x + 0.03, -dc, zc), (x + 0.03, -dc, zc + 0.1), (x - 0.03, -dc, zc + 0.1)]]
        f = C.loft('fin', fin, M['bronze'], cap_start=True, cap_end=True, smooth=False, uv=0.5)
        C.bevel(f, 0.008, 2)
        P.append(f)
        P.append(turned(M, 'warm', [(0, 0), (0.06, 0), (0.06, 0.014), (0, 0.014)], (x + (wc - 0.6) / 16, -1.6, zc + 0.02), segs=20) if k < 8 else box(M, 'bronze', (0.02, 0.02, 0.02), (x, -0.1, zc - 0.1), 0.002))
        if k % 2 == 0:
            P.append(pipe(M, 'steel', [(x, -dc * 0.8, zc + 0.1), (x, 0.02, zc + 1.9)], 0.018))
            P.append(turned(M, 'bronze', [(0, 0), (0.1, 0), (0.1, 0.03), (0.04, 0.06), (0, 0.06)], (x, 0.02, zc + 1.9), RX(90), 24))
            P.append(turned(M, 'bronze', [(0, 0), (0.05, 0), (0.05, 0.06), (0, 0.07)], (x, -dc * 0.8, zc + 0.09), segs=20))
        if k < 8:
            xm = x + (wc - 0.6) / 16
            g = box(M, 'clear', ((wc - 0.6) / 8 - 0.03, dc - 0.1, 0.03), (0, 0, 0), 0.004)
            P.append(at(g, (xm, -dc / 2 - 0.05, zc + 0.08), RX(-1.8)))
            for py in (-0.5, -1.5, -2.5):
                P.append(turned(M, 'steel', [(0, 0), (0.035, 0), (0.03, 0.02), (0, 0.024)], (x + 0.12, py, zc + 0.1), segs=14))
    P.append(box(M, 'bronze', (wc, 0.12, 0.2), (0, -dc, zc + 0.06), 0.02, 3))
    P.append(box(M, 'warm', (wc - 0.4, 0.03, 0.03), (0, -dc + 0.02, zc - 0.05), 0.006))
    P.append(letters('EMPIRE TOWER', 0.86, M['gold'], (0, -dc, zc + 0.55), depth=0.06, bevel=0.022, spacing=1.22))
    P.append(letters('EMPIRE TOWER', 0.86, M['warm'], (0, -dc - 0.085, zc + 0.55), depth=0.006, bevel=0.004, spacing=1.22))   # lit faces; they were behind the gold and never seen
    # mat and bollards
    P.append(box(M, 'rubber', (2.6, 1.5, 0.02), (0, -2.0, 0.015), 0.005))
    for x in (-8.2, 8.2):
        P.append(turned(M, 'steel', [(0, 0), (0.11, 0), (0.11, 0.8), (0.08, 0.86), (0, 0.88)], (x, -2.9, 0), segs=32))
    return P, 'Empire Tower street entrance with its bronze elevator', {'origin': (0, 0, 0)}, {}, {'dir': (0.3, -1.0, 0.1), 'zoom': 0.72}


def beach_umbrella():
    M = Lazy()
    P = [turned(M, 'teak', [(0, -0.25), (0.022, -0.25), (0.022, 2.2), (0, 2.2)], segs=20)]
    P += [at(p, (0, 0, 0), RX(6)) for p in canopy(M, 1.35, 2.3, 0.42, ['cloth_teal', 'cloth_white'], scallop=0.07)]
    # the mound of sand round the pole
    P.append(turned(M, 'rope', [(0, 0.05), (0.06, 0.05), (0.12, 0.02), (0.2, -0.01), (0, -0.01)], segs=24))
    return P, 'beach umbrella, teal and white', {'origin': (0, 0, 0)}, {'_keep_z': True}, {'dir': (0.6, -1.0, 0.3)}


def beach_lounger():
    M = Lazy()
    P = []
    W, L, z = 0.68, 1.3, 0.34
    for s in (-1, 1):
        P.append(box(M, 'teak', (0.045, L, 0.07), (s * W / 2, -0.28, z), 0.012))
        for y in (-0.85, 0.3):
            P.append(box(M, 'teak', (0.05, 0.06, z), (s * W / 2, y, z / 2), 0.012))
    for k in range(13):
        P.append(box(M, 'teak', (W, 0.07, 0.018), (0, -0.88 + k * 0.1, z + 0.035), 0.006))
    ang = 38
    back = []
    for s in (-1, 1):
        back.append(C.rbox('rail', (0.045, 0.72, 0.05), (s * (W / 2 - 0.05), 0.36, 0), M['teak'], bev=0.012))
    for k in range(7):
        back.append(C.rbox('sl', (W - 0.06, 0.07, 0.018), (0, 0.04 + k * 0.1, 0.03), M['teak'], bev=0.006))
    P += [at(p, (0, 0.36, z + 0.005), RX(ang)) for p in back]
    for s in (-1, 1):
        P.append(pipe(M, 'teak', [(s * (W / 2 - 0.05), 0.36 + 0.5 * math.cos(math.radians(ang)), z + 0.5 * math.sin(math.radians(ang))), (s * (W / 2 - 0.05), 0.95, z - 0.02)], 0.014))
        P.append(box(M, 'teak', (0.045, 0.7, 0.05), (s * W / 2, 0.66, z - 0.01), 0.012))
        P.append(box(M, 'teak', (0.05, 0.06, z), (s * W / 2, 0.97, z / 2), 0.012))
    # the towel laid over it, following seat and back, with a hem and soft waves; a rolled head cushion
    rings = []
    for i in range(27):
        t = i / 26
        s = t * 1.95
        if s < 1.22:
            y, zz = -0.92 + s, z + 0.056
        else:
            d = s - 1.22
            y, zz = 0.3 + 0.06 + d * math.cos(math.radians(ang)), z + 0.06 + d * math.sin(math.radians(ang))
        rings.append([((u - 0.5) * (W - 0.1), y, zz + 0.006 * math.sin(i * 1.1 + u * 5)) for u in [j / 8 for j in range(9)]])
    o = C.loft('towel', rings, M['towel'], closed=False, uv=0.4)
    C.solidify(o, 0.012, 1)
    P.append(o)
    cush = C.softbox('cush', (0.48, 0.16, 0.1), radius=0.045, step=0.025, mat=M['cloth_white'], loc=(0, 0, 0))
    P.append(at(cush, (0, 0.36 + 0.6 * math.cos(math.radians(ang)) - 0.05, z + 0.6 * math.sin(math.radians(ang)) + 0.11), RX(ang)))
    return P, 'teak beach lounger with a towel', {'origin': (0, 0, 0)}, {}, {'dir': (0.9, -0.9, 0.5)}


def lifeguard_tower():
    """Miami-deco lifeguard hut on stilts: coral, teal and cream boards, a curved roof, ramp with rails, railings, sign and flag."""
    M = Lazy()
    P = []
    zf = 1.35
    for x in (-1.15, 1.15):
        for y in (-1.5, -0.2, 1.15):
            P.append(box(M, 'wood_white', (0.16, 0.16, zf + 0.25), (x, y, zf / 2 - 0.125), 0.02, uv=0.8))
        P.append(pipe(M, 'wood_white', [(x, -1.45, 0.1), (x, -0.25, zf - 0.1)], 0.045))
        P.append(pipe(M, 'wood_white', [(x, -0.15, zf - 0.1), (x, 1.1, 0.1)], 0.045))
    for k in range(21):
        P.append(C.rbox('deck', (2.8, 0.145, 0.04), (0, -1.75 + k * 0.155, zf), M['wood_white'], bev=0.008, segs=1, uv=0.9, uv_rot=False))
    # hut walls of horizontal boards, each slightly proud of the last
    hx, y0, y1, h = 1.05, -0.45, 1.2, 1.95
    n = 13
    for k in range(n):
        z = zf + 0.03 + (k + 0.5) * h / n
        mt = 'wood_coral' if k < 5 else 'wood_teal' if k in (5, 6) else 'wood_coral'
        bh = h / n - 0.008
        for s in (-1, 1):                                # sides, with a window hole
            if 5 <= k <= 9:
                for a, b in ((y0, y0 + 0.4), (y1 - 0.4, y1)):
                    P.append(C.rbox('bd', (0.04, b - a, bh), (s * hx, (a + b) / 2, z), M[mt], bev=0.008, segs=1, uv=0.8))
            else:
                P.append(C.rbox('bd', (0.04, y1 - y0, bh), (s * hx, (y0 + y1) / 2, z), M[mt], bev=0.008, segs=1, uv=0.8))
        P.append(C.rbox('bd', (hx * 2, 0.04, bh), (0, y1, z), M[mt], bev=0.008, segs=1, uv=0.8))
        if k < 4 or k > 10:                               # the front is open above the sill, door on the right
            a, b = (-hx, 0.25) if k < 4 else (-hx, hx)
            P.append(C.rbox('bd', (b - a, 0.04, bh), ((a + b) / 2, y0, z), M[mt], bev=0.008, segs=1, uv=0.8))
    for x in (-hx, 0.25, hx):
        P.append(box(M, 'wood_white', (0.09, 0.09, h), (x, y0, zf + h / 2), 0.012))
    for s in (-1, 1):
        P.append(box(M, 'wood_white', (0.09, 0.09, h), (s * hx, y1, zf + h / 2), 0.012))
        zz0, zz1 = zf + 0.03 + 5 * h / n, zf + 0.03 + 10 * h / n
        ya, yb = y0 + 0.4, y1 - 0.4
        for (cy, cz, dy, dz) in (((ya + yb) / 2, zz0, yb - ya + 0.1, 0.06), ((ya + yb) / 2, zz1, yb - ya + 0.1, 0.06), (ya, (zz0 + zz1) / 2, 0.06, zz1 - zz0), (yb, (zz0 + zz1) / 2, 0.06, zz1 - zz0)):
            P.append(box(M, 'wood_white', (0.07, dy, dz), (s * hx, cy, cz), 0.01))
        # the shutter propped open
        sh = C.rbox('shut', (0.03, yb - ya, zz1 - zz0), (0, 0, -(zz1 - zz0) / 2), M['wood_teal'], bev=0.01, uv=0.8)
        P.append(at(sh, (s * (hx + 0.05), (ya + yb) / 2, zz1), RY(-s * 62)))
        P.append(pipe(M, 'steel', [(s * (hx + 0.03), ya + 0.1, zz0 + 0.1), (s * (hx + 0.62), ya + 0.1, zz1 - 0.32)], 0.01))
    P.append(box(M, 'wood_white', (1.45, 0.3, 0.05), (-0.4, y0 - 0.08, zf + 0.03 + 4 * h / n + 0.03), 0.012))
    P.append(box(M, 'black', (hx * 2 - 0.1, 0.02, h - 0.1), (0, y1 - 0.05, zf + h / 2), 0.0))
    # curved roof with a fascia, sun-wave sign
    rings = []
    for k in range(17):
        t = k / 16
        y = -1.15 + 2.65 * t
        z = zf + h + 0.1 + 0.42 * math.sin(math.pi * (0.15 + 0.7 * t)) - 0.1
        rings.append([(x, y, z + 0.02) for x in (-1.45, -0.7, 0, 0.7, 1.45)])
    r = C.loft('roof', rings, M['wood_teal'], closed=False, uv=0.8)
    C.solidify(r, 0.07, 0)
    C.bevel(r, 0.012, 2)
    P.append(r)
    for s in (-1, 1):
        P.append(C.poly_tube('edge', [(s * 1.46, g[0][1], g[0][2]) for g in rings], 0.045, M['wood_white'], closed=False, sides=8))
    P.append(box(M, 'wood_white', (1.9, 0.05, 0.34), (0, y0 - 0.06, zf + h - 0.2), 0.015))
    P.append(letters('LIFEGUARD', 0.23, M['red'], (0, y0 - 0.09, zf + h - 0.2), depth=0.012, bevel=0.004))
    # railings round the deck, the ring buoy and rescue can on them
    def rail(a, b):
        a, b = Vector(a), Vector(b)
        m = max(2, int((b - a).length / 0.16))
        P.append(pipe(M, 'wood_white', [tuple(a + Vector((0, 0, 0.92))), tuple(b + Vector((0, 0, 0.92)))], 0.035))
        P.append(pipe(M, 'wood_white', [tuple(a + Vector((0, 0, 0.14))), tuple(b + Vector((0, 0, 0.14)))], 0.025))
        for k in range(m + 1):
            p = a + (b - a) * k / m
            P.append(pipe(M, 'wood_white', [(p.x, p.y, p.z + (0 if k in (0, m) else 0.14)), (p.x, p.y, p.z + 0.92)], 0.034 if k in (0, m) else 0.015))
    z = zf + 0.02
    rail((-1.32, -1.75, z), (-1.32, -0.5, z))
    rail((1.32, -1.75, z), (1.32, -0.5, z))
    rail((-1.32, -1.75, z), (0.3, -1.75, z))
    # the ramp down to the sand
    L = 2.6
    sl = math.degrees(math.atan2(zf, L))
    for k in range(17):
        t = (k + 0.5) / 17
        p = C.rbox('rp', (0.9, L / 17 * 1.06, 0.035), (0, 0, 0), M['wood_white'], bev=0.006, segs=1, uv=0.8)
        P.append(at(p, (0.82, -1.8 - L * t, zf * (1 - t) + 0.01), RX(sl)))
    for x in (0.37, 1.27):
        P.append(pipe(M, 'wood_white', [(x, -1.8, zf - 0.05), (x, -1.8 - L, -0.03)], 0.045))
        P.append(pipe(M, 'wood_white', [(x, -1.8, zf + 0.92), (x, -1.8 - L, 0.88)], 0.032))
        for t in (0.0, 0.33, 0.66, 1.0):
            P.append(pipe(M, 'wood_white', [(x, -1.8 - L * t, zf * (1 - t) - 0.1), (x, -1.8 - L * t, zf * (1 - t) + 0.9)], 0.03))
    ring = C.lathe('buoy', [(0.28 + 0.075 * math.cos(a), 0.06 * math.sin(a)) for a in [TAU * k / 14 for k in range(15)]], segs=40, mat=M['white'], cap=False)
    P.append(at(ring, (-0.6, -1.84, zf + 0.52), RX(90)))
    for k in range(4):
        a = TAU * k / 4 + 0.78
        b = C.lathe('wrap', [(0.079, -0.05), (0.083, -0.05), (0.083, 0.05), (0.079, 0.05), (0.079, -0.05)], segs=20, mat=M['red'], cap=False)
        P.append(at(b, (-0.6 + 0.28 * math.cos(a), -1.84, zf + 0.52 + 0.28 * math.sin(a)), Matrix.Rotation(-a, 4, 'Y')))
    P.append(C.softbox('can', (0.2, 0.15, 0.62), radius=0.07, step=0.03, mat=M['red'], loc=(-1.1, -1.86, zf + 0.5)))
    # flag on its mast
    P.append(turned(M, 'steel', [(0, 0), (0.025, 0), (0.018, 2.6), (0, 2.62)], (-1.3, 1.1, zf + h - 0.4), segs=16))
    fl = C.loft('flag', [[(-1.3 + 0.8 * t, 1.1 + 0.07 * math.sin(t * 7), zf + h + 2.14 - 0.5 * v - 0.06 * t) for v in (0, 0.33, 0.66, 1)] for t in [k / 12 for k in range(13)]], M['cloth_red'], closed=False, uv=0.4)
    C.solidify(fl, 0.006)
    P.append(fl)
    return P, 'Miami-deco lifeguard tower', {'origin': (0, 0, 0)}, {'_keep_z': True}, {'dir': (0.7, -1.0, 0.3), 'zoom': 0.9}


def volleyball_net():
    M = Lazy()
    P = []
    W = 8.5
    for s in (-1, 1):
        P.append(turned(M, 'teak', [(0, -0.3), (0.06, -0.3), (0.055, 2.55), (0.045, 2.6), (0, 2.6)], (s * W / 2, 0, 0), segs=24))
        P.append(C.softbox('pad', (0.22, 0.22, 1.7), radius=0.08, step=0.06, mat=M['cloth_teal'], loc=(s * W / 2, 0, 0.95)))
        P.append(pipe(M, 'rope', [(s * W / 2, 0, 2.45), (s * (W / 2 + 1.3), 0, 0.02)], 0.01))
        P.append(pipe(M, 'teak', [(s * (W / 2 + 1.3), 0, 0.12), (s * (W / 2 + 1.22), 0, -0.2)], 0.025))
    sag = lambda x: 0.07 * (1 - (2 * x / W) ** 2)
    xs = [-W / 2 + 0.12 + (W - 0.24) * k / 24 for k in range(25)]
    for z, m in ((2.43, 'cloth_white'), (1.5, 'cloth_white')):
        o = C.loft('band', [[(x, 0, z - sag(x) + 0.04), (x, 0, z - sag(x) - 0.04)] for x in xs], M[m], closed=False, uv=0.4)
        C.solidify(o, 0.012)
        P.append(o)
    nx, nz = 56, 7
    for k in range(nx + 1):
        x = -W / 2 + 0.12 + (W - 0.24) * k / nx
        P.append(C.poly_tube('v', [(x, 0, 1.5 - sag(x)), (x, 0, 2.43 - sag(x))], 0.004, M['black'], closed=False, sides=4))
    for j in range(1, nz):
        z = 1.5 + 0.93 * j / nz
        P.append(C.poly_tube('h', [(x, 0, z - sag(x)) for x in xs], 0.004, M['black'], closed=False, sides=4))
    ball = []
    for k in range(13):
        a = math.pi * k / 12
        ball.append((0.105 * math.sin(a), 0.105 - 0.105 * math.cos(a)))
    P.append(turned(M, 'yellow', ball, (1.1, -0.9, 0), segs=32))
    return P, 'beach volleyball net and ball', {'origin': (0, 0, 0)}, {'_keep_z': True}, {'dir': (0.4, -1.0, 0.3), 'zoom': 0.8}


def dune_grass():
    M = Lazy()
    R = random.Random(5)
    P = []
    for k in range(120):
        a, rr = R.random() * TAU, 0.42 * math.sqrt(R.random())
        bx, by = rr * math.cos(a), rr * math.sin(a)
        l = 0.55 + R.random() * 0.5
        la = a + (R.random() - 0.5) * 1.8
        lean = 0.15 + 0.6 * R.random()
        w = 0.006 + 0.004 * R.random()
        rings = []
        for i in range(6):
            t = i / 5
            d = lean * l * t ** 1.8
            rings.append([(bx + math.cos(la) * d - math.sin(la) * u * w * (1 - t * 0.9), by + math.sin(la) * d + math.cos(la) * u * w * (1 - t * 0.9), l * (t - 0.28 * lean * t * t)) for u in (-1, 1)])
        o = C.loft('bl', rings, M['grass_dry' if R.random() < 0.35 else 'grass'], closed=False)
        C.solidify(o, 0.0015)
        P.append(o)
    return P, 'clump of dune grass', {'origin': (0, 0, 0)}, {}, {'dir': (0.5, -1.0, 0.3)}


def beach_wrack():
    """What the tide leaves: a 4 m run of seaweed, shells (scallops and a spiral whelk), driftwood."""
    M = Lazy()
    R = random.Random(9)
    P = []
    for k in range(70):
        x, y = -2 + 4 * R.random(), 0.16 * math.sin(k * 1.7) + (R.random() - 0.5) * 0.35
        a, l = R.random() * TAU, 0.12 + 0.3 * R.random()
        pts = [(x, y, 0.004)]
        for i in range(4):
            a += (R.random() - 0.5) * 1.5
            pts.append((pts[-1][0] + math.cos(a) * l / 4, pts[-1][1] + math.sin(a) * l / 4, 0.006 + 0.022 * R.random()))
        P.append(C.tube('weed', pts, radius=0.006 + 0.005 * R.random(), mat=M['weed'], res=3, bevel_res=1, taper=[1, 0.4]))
    for k in range(16):       # scallops: ribbed fans
        x, y, s, rz = -2 + 4 * R.random(), (R.random() - 0.5) * 0.9, 0.03 + 0.025 * R.random(), R.random() * 360
        rings = []
        for i in range(6):
            t = i / 5
            rings.append([(s * t * math.sin(u) * 1.05, s * t * math.cos(u), s * 0.42 * math.sin(math.pi * 0.5 * (1 - t)) * (1 if t else 0.9) + s * 0.04 * math.cos(u * 18) * t) for u in [math.radians(-80 + 160 * j / 27) for j in range(28)]])
        o = C.loft('scallop', rings, M['shell' if k % 3 else 'shell_pink'], closed=False)
        C.solidify(o, 0.002)
        P.append(at(o, (x, y, 0.003), RZ(rz)))
    for k in range(3):        # whelks: a tapering spiral
        pts = [(0.022 * (1 - t) * math.cos(t * 20), 0.1 * t, 0.026 + 0.022 * (1 - t) * math.sin(t * 20)) for t in [i / 40 for i in range(41)]]
        P.append(at(C.tube('whelk', pts, radius=0.024, mat=M['shell_pink'], res=2, bevel_res=3, taper=[1, 0.12]), (-1.5 + k * 1.4, 0.3 - 0.25 * k, 0), RZ(R.random() * 360)))
    P.append(C.tube('drift', [(-0.3, 0.2, 0.05), (0.1, 0.3, 0.07), (0.55, 0.24, 0.06), (1.0, 0.36, 0.05)], radius=0.05, mat=M['cedar'], res=8, bevel_res=4, taper=[1.1, 0.45]))
    P.append(C.tube('drift2', [(0.2, 0.28, 0.08), (0.34, 0.12, 0.16), (0.38, 0.02, 0.2)], radius=0.026, mat=M['cedar'], res=6, bevel_res=3, taper=[1, 0.4]))
    return P, 'tide line: seaweed, shells, driftwood', {'origin': (0, 0, 0)}, {}, {'dir': (0.3, -1.0, 0.9), 'zoom': 0.8}



def shrub(M, loc, r, h, seed=1, n=85):
    """A clipped garden shrub with no pot: a dense dome of leaves on short stems, for beds and hedges."""
    R = random.Random(seed)
    P = []
    for k in range(n):
        a = R.random() * TAU
        d = r * math.sqrt(R.random()) * 0.85
        top = h * (0.55 + 0.45 * math.sqrt(max(0.0, 1 - (d / r) ** 2)))
        l = 0.09 + R.random() * 0.08
        w = 0.03 + R.random() * 0.02
        tilt = 0.2 + R.random() * 1.1
        c, s = math.cos(a), math.sin(a)
        rings = []
        for i in range(6):
            t = i / 5
            ww = w * math.sin(math.pi * min(1, 0.15 + t * 0.85)) + 0.002
            dd = d + l * t * math.cos(tilt) * 0.6
            z = top - 0.05 + l * t * math.sin(tilt) * 0.5
            rings.append([(c * dd - s * u * ww, s * dd + c * u * ww, z + abs(u) * ww * 0.3) for u in (-1, 0, 1)])
        o = C.loft('leaf', rings, M['leaf' if k % 3 else 'leaf_lite'], closed=False)
        C.solidify(o, 0.003)
        P.append(at(o, loc))
    P.append(at(C.loft('shrub_core', [[(math.cos(t) * r * f, math.sin(t) * r * f, z) for t in [k * TAU / 14 for k in range(14)]] for f, z in ((0.45, 0.02), (0.68, h * 0.35), (0.58, h * 0.66), (0.25, h * 0.86))], M['leaf_deep'], cap_end=True), loc))
    return P


def lantern(M, loc):
    """A modern square post lantern: dark frame, frosted glow core, capped top."""
    x, y, z = loc
    P = [box(M, 'dark', (0.24, 0.24, 0.03), (x, y, z + 0.015), 0.006),
         box(M, 'warm', (0.15, 0.15, 0.3), (x, y, z + 0.18), 0.01)]
    for a in (-1, 1):
        for b in (-1, 1):
            P.append(box(M, 'dark', (0.025, 0.025, 0.32), (x + a * 0.09, y + b * 0.09, z + 0.18), 0.004))
    P.append(C.softbox('lcap', (0.3, 0.3, 0.05), radius=0.015, step=0.02, mat=M['dark'], loc=(x, y, z + 0.36)))
    P.append(box(M, 'dark', (0.12, 0.12, 0.04), (x, y, z + 0.4), 0.008))
    return P


def pier(M, x, y, h=2.15, w=0.72):
    """A stone gate pier: plinth, travertine shaft with a reveal, a cap stone and a lantern on top."""
    P = [box(M, 'granite', (w + 0.14, w + 0.14, 0.22), (x, y, 0.11), 0.02),
         box(M, 'stone_light', (w, w, h - 0.42), (x, y, 0.22 + (h - 0.42) / 2), 0.015, uv=0.8),
         box(M, 'dark', (w + 0.01, w + 0.01, 0.04), (x, y, h * 0.62), 0.004),
         C.softbox('pcap', (w + 0.16, w + 0.16, 0.14), radius=0.03, step=0.04, mat=M['granite'], loc=(x, y, h - 0.13))]
    return P + lantern(M, (x, y, h - 0.06))


BOOM_LANE = 2.45
BOOM_PIVOT = (-BOOM_LANE + 0.35 + 0.2, 0.3, 0.9)   # the hinge on the gatehouse's boom housing, in its coordinates


def gate_boom():
    """The gatehouse's barrier arm, origin at its hinge, lying along +X: hub, eight red and white sections, a lamp on the tip."""
    M = Lazy()
    P = [turned(M, 'dark', [(0, 0), (0.1, 0), (0.1, 0.12), (0, 0.12)], (0, 0, 0), RY(90), 28)]
    L, n = 2 * BOOM_LANE - 0.2, 8
    for k in range(n):
        P.append(C.softbox('boom', (L / n + 0.002, 0.07, 0.11), radius=0.025, step=0.04, mat=M['red' if k % 2 == 0 else 'white'], loc=(0.1 + k * L / n + L / n / 2, 0, 0)))
    P.append(turned(M, 'bulb', [(0, 0), (0.035, 0), (0.035, 0.04), (0, 0.06)], (0.1 + L, 0, 0.07), segs=16))
    return P, 'Empire Hills gate arm', {'origin': (0, 0, 0)}, {}, {'dir': (0.4, -1.0, 0.4), 'zoom': 0.6}


def gatehouse():
    """Empire Hills' gate on its private road (owner, 2026-12-20/22): a glass guard booth on a stone base under a floating roof that
    reaches over the lane, a striped boom barrier across the road, stone piers with lanterns, and a curved stone wall with the name in
    bronze behind planted beds. The road runs along Y through the middle (cars come from -Y, the game's +Z); the booth is on the
    driver's left."""
    M = Lazy()
    P = []
    LANE = BOOM_LANE                  # half the road's width at the gate
    # ---- the booth: west side, its door facing the road
    bx, bw, bd, bh = -LANE - 2.05, 2.7, 2.3, 2.55
    P.append(box(M, 'granite', (bw + 0.5, bd + 0.6, 0.18), (bx, 0, 0.09), 0.02))
    P.append(box(M, 'stone_light', (bw, bd, 0.9), (bx, 0, 0.18 + 0.45), 0.015, uv=0.8))
    P.append(box(M, 'granite', (bw + 0.06, bd + 0.06, 0.05), (bx, 0, 1.105), 0.01))
    # glass above the stone sill: corner posts, a mid mullion on each long side, a sliding door on the road side
    gz0, gz1 = 1.13, bh - 0.05
    for sx in (-1, 1):
        for sy in (-1, 1):
            P.append(box(M, 'dark', (0.07, 0.07, gz1 - gz0), (bx + sx * (bw / 2 - 0.035), sy * (bd / 2 - 0.035), (gz0 + gz1) / 2), 0.008))
    P.append(box(M, 'clear', (bw - 0.12, 0.02, gz1 - gz0), (bx, -bd / 2 + 0.03, (gz0 + gz1) / 2), 0.003))
    P.append(box(M, 'clear', (bw - 0.12, 0.02, gz1 - gz0), (bx, bd / 2 - 0.03, (gz0 + gz1) / 2), 0.003))
    P.append(box(M, 'clear', (0.02, bd - 0.12, gz1 - gz0), (bx - bw / 2 + 0.03, 0, (gz0 + gz1) / 2), 0.003))
    for sy in (-1, 1):
        P.append(box(M, 'dark', (bw - 0.1, 0.05, 0.05), (bx, sy * (bd / 2 - 0.035), gz1 - 0.02), 0.006))
        P.append(box(M, 'dark', (0.05, 0.06, gz1 - gz0), (bx, sy * (bd / 2 - 0.035), (gz0 + gz1) / 2), 0.006))
    # road side: a full-height sliding glass door beside a service window with a steel ledge
    rx = bx + bw / 2 - 0.03
    P.append(box(M, 'stone_light', (0.06, bd, 0.0001 + 0.02), (rx, 0, 0.19), 0.002))
    P.append(box(M, 'clear', (0.02, 0.9, bh - 0.3), (rx, -0.55, 0.18 + (bh - 0.3) / 2), 0.003))
    for yy in (-1.0, -0.1):
        P.append(box(M, 'dark', (0.06, 0.05, bh - 0.25), (rx, yy, 0.18 + (bh - 0.25) / 2), 0.006))
    P.append(pipe(M, 'steel', [(rx + 0.07, -0.18, 0.95), (rx + 0.07, -0.18, 1.75)], 0.016))
    P.append(box(M, 'clear', (0.02, 1.0, gz1 - gz0), (rx, 0.55, (gz0 + gz1) / 2), 0.003))
    P.append(box(M, 'steel', (0.32, 1.0, 0.035), (rx + 0.14, 0.55, gz0 + 0.02), 0.006))
    P.append(box(M, 'dark', (0.06, 0.06, gz1 - gz0), (rx, 1.08, (gz0 + gz1) / 2), 0.006))
    # inside: a granite counter with a monitor and keyboard, a stool, a ceiling light
    P.append(box(M, 'cedar', (0.55, 1.5, 0.85), (rx - 0.35, 0.35, 0.18 + 0.425), 0.01))
    P.append(box(M, 'granite', (0.62, 1.56, 0.04), (rx - 0.35, 0.35, 1.05), 0.008))
    P.append(box(M, 'black', (0.04, 0.5, 0.32), (rx - 0.52, 0.35, 1.32), 0.01))
    P.append(box(M, 'glass', (0.005, 0.46, 0.27), (rx - 0.497, 0.35, 1.33), 0.002))
    P.append(box(M, 'dark', (0.06, 0.06, 0.12), (rx - 0.54, 0.35, 1.12), 0.006))
    P.append(box(M, 'black', (0.16, 0.38, 0.015), (rx - 0.25, 0.35, 1.08), 0.004))
    P.append(turned(M, 'dark', [(0, 0), (0.2, 0), (0.2, 0.03), (0.03, 0.04), (0.03, 0.62), (0.2, 0.64), (0.21, 0.7), (0, 0.72)], (rx - 1.0, 0.35, 0.18), segs=24))
    P.append(turned(M, 'warm', [(0, 0), (0.22, 0), (0.22, 0.01), (0, 0.012)], (bx, 0, bh - 0.06), RX(180), 28))
    # the floating roof: thin slab with a dark fascia, reaching over the lane edge as a canopy on a single steel column
    ry0, ry1 = bx - bw / 2 - 0.45, -LANE + 1.25
    rcx, rw = (ry0 + ry1) / 2, ry1 - ry0
    P.append(C.softbox('roof', (rw, bd + 1.3, 0.18), radius=0.04, step=0.12, mat=M['white'], loc=(rcx, 0, bh + 0.1)))
    P.append(C.softbox('fascia', (rw + 0.05, bd + 1.35, 0.1), radius=0.02, step=0.14, mat=M['dark'], loc=(rcx, 0, bh + 0.06)))
    P.append(box(M, 'cedar', (rw - 0.2, bd + 1.1, 0.02), (rcx, 0, bh - 0.005), 0.004))
    for k in range(3):
        P.append(turned(M, 'warm', [(0, 0), (0.07, 0), (0.07, 0.012), (0, 0.014)], (ry1 - 0.5, -0.9 + k * 0.9, bh - 0.02), RX(180), 20))
    P.append(turned(M, 'dark', [(0, 0), (0.09, 0), (0.09, 0.05), (0.06, 0.06), (0.06, bh - 0.06), (0.09, bh - 0.05), (0.09, bh), (0, bh)], (ry1 - 0.3, bd / 2 + 0.4, 0), segs=24))
    # house number plate and a call box on a post at the driver's window
    P.append(box(M, 'dark', (0.04, 0.9, 0.22), (rx + 0.03, -bd / 2 + 0.55, 2.2), 0.008))
    P.append(at(letters('SECURITY', 0.12, M['lightbox'], (0, 0, 0), depth=0.006, bevel=0.002), (rx + 0.06, -bd / 2 + 0.55, 2.2), RZ(90)))
    P.append(C.softbox('callpost', (0.14, 0.14, 1.15), radius=0.03, step=0.05, mat=M['dark'], loc=(-LANE + 0.35, -2.2, 0.58)))
    P.append(C.softbox('callbox', (0.24, 0.16, 0.36), radius=0.03, step=0.04, mat=M['steel'], loc=(-LANE + 0.35, -2.2, 1.28)))
    P.append(box(M, 'glass', (0.005, 0.12, 0.08), (-LANE + 0.475, -2.2, 1.36), 0.002))
    for k in range(3):
        for j in range(3):
            P.append(box(M, 'dark', (0.006, 0.025, 0.025), (-LANE + 0.477, -2.235 + j * 0.035, 1.22 - k * 0.035), 0.002))
    # ---- the boom barrier across the lane, from a housing at the canopy column side to a rest post on the far side
    hx = -LANE + 0.35
    P.append(C.softbox('boomhouse', (0.4, 0.4, 1.0), radius=0.05, step=0.08, mat=M['white'], loc=(hx, 0.3, 0.5)))
    P.append(box(M, 'dark', (0.44, 0.44, 0.06), (hx, 0.3, 0.03), 0.01))
    P.append(box(M, 'red', (0.405, 0.405, 0.12), (hx, 0.3, 0.82), 0.008))
    # the arm itself is its own model (gate_boom, hinged at BOOM_PIVOT) so the game can lift it for a car or him
    tx = LANE - 0.15
    P.append(C.softbox('rest', (0.12, 0.12, 0.82), radius=0.03, step=0.05, mat=M['dark'], loc=(tx + 0.25, 0.3, 0.41)))
    P.append(box(M, 'rubber', (0.18, 0.14, 0.05), (tx + 0.25, 0.3, 0.84), 0.01))
    # ---- piers flanking the road, the curved name wall on the east side and planted beds along both
    P += pier(M, -LANE - 0.55, -bd / 2 - 0.9)
    P += pier(M, LANE + 0.55, -bd / 2 - 0.9)
    # the wall: a wing flaring out from the east pier toward the cars coming in, its concave face (stone, bronze name, uplights) to them
    ax, ay, R0 = LANE + 0.55, -bd / 2 - 0.9 - 7.0, 7.0
    A0, A1, segs = 36, 85, 18
    ang = lambda k, n: math.radians(A0 + k * (A1 - A0) / n)
    for k in range(segs):
        a0, a1 = ang(k, segs), ang(k + 1, segs)
        am = (a0 + a1) / 2
        x, y = ax + R0 * math.cos(am), ay + R0 * math.sin(am)
        seg = 2 * R0 * math.sin((a1 - a0) / 2) + 0.012
        rot = RZ(math.degrees(am) - 90)
        P.append(at(C.rbox('wall', (seg, 0.45, 1.25), (0, 0, 0.625), M['stone_light'], bev=0.01, segs=2, uv=0.8), (x, y, 0), rot))
        P.append(at(C.rbox('coping', (seg, 0.56, 0.08), (0, 0, 1.29), M['granite'], bev=0.012, segs=2, uv=0.8), (x, y, 0), rot))
        P.append(at(C.rbox('plinth', (seg, 0.55, 0.14), (0, 0, 0.07), M['granite'], bev=0.01, segs=1, uv=0.8), (x, y, 0), rot))
    P.append(at(C.rbox('wallend', (0.62, 0.62, 1.5), (0, 0, 0.75), M['stone_light'], bev=0.015, segs=2, uv=0.8), (ax + R0 * math.cos(ang(0, 1)), ay + R0 * math.sin(ang(0, 1)), 0), RZ(A0 - 90)))
    P.append(at(C.softbox('endcap', (0.74, 0.74, 0.12), radius=0.03, step=0.04, mat=M['granite']), (ax + R0 * math.cos(ang(0, 1)), ay + R0 * math.sin(ang(0, 1)), 1.56), RZ(A0 - 90)))
    am = math.radians(58)
    wx, wy = ax + (R0 - 0.24) * math.cos(am), ay + (R0 - 0.24) * math.sin(am)
    P.append(at(letters('EMPIRE HILLS', 0.36, M['bronze'], (0, 0, 0), depth=0.03, bevel=0.006, spacing=1.15), (wx, wy, 0.74), RZ(math.degrees(am) - 90)))
    P.append(at(letters('PRIVATE RESIDENCES', 0.11, M['bronze'], (0, 0, 0), depth=0.015, bevel=0.003, spacing=1.4), (wx, wy, 0.4), RZ(math.degrees(am) - 90)))
    for k in (-1, 1):
        aa = math.radians(58 + k * 10)
        ux, uy = ax + (R0 - 1.0) * math.cos(aa), ay + (R0 - 1.0) * math.sin(aa)
        P.append(at(turned(M, 'dark', [(0, 0), (0.08, 0), (0.08, 0.1), (0.06, 0.12), (0, 0.12)]), (ux, uy, 0.12)))
        P.append(at(turned(M, 'warm', [(0, 0), (0.05, 0), (0, 0.006)], segs=16), (ux, uy, 0.24)))
    # bed in front of the wall: granite kerb arc, soil, clipped shrubs alternating tall and low
    RK = R0 - 2.0
    for k in range(segs):
        a0, a1 = ang(k, segs), ang(k + 1, segs)
        am = (a0 + a1) / 2
        seg = 2 * RK * math.sin((a1 - a0) / 2) + 0.012
        P.append(at(C.rbox('kerb', (seg, 0.14, 0.2), (0, 0, 0.1), M['granite'], bev=0.01, segs=1, uv=0.8), (ax + RK * math.cos(am), ay + RK * math.sin(am), 0), RZ(math.degrees(am) - 90)))
    P.append(C.loft('soil', [[(ax + r * math.cos(ang(k, 24)), ay + r * math.sin(ang(k, 24)), 0.12) for k in range(25)] for r in (RK + 0.06, R0 - 0.3)], M['soil'], closed=False, smooth=False))
    for k in range(7):
        aa = math.radians(A0 + 4 + k * (A1 - A0 - 8) / 6)
        rr = R0 - 1.15 + (0.15 if k % 2 else -0.1)
        P += shrub(M, (ax + rr * math.cos(aa), ay + rr * math.sin(aa), 0.12), 0.42 if k % 2 else 0.58, 0.55 if k % 2 else 0.85, 30 + k)
    P += shrub(M, (bx - 0.2, -bd / 2 - 0.85, 0.18), 0.5, 0.7, 51)
    P += shrub(M, (bx - 1.1, -bd / 2 - 0.7, 0.18), 0.38, 0.55, 52)
    P.append(box(M, 'soil', (2.1, 0.9, 0.03), (bx - 0.55, -bd / 2 - 0.75, 0.165), 0.004))
    P.append(box(M, 'granite', (2.3, 0.12, 0.2), (bx - 0.55, -bd / 2 - 1.25, 0.1), 0.01))
    return P, 'Empire Hills gatehouse', {'origin': (0, 0, 0)}, {}, {'dir': (0.7, -1.0, 0.55), 'zoom': 1.15}

BUILDERS = {'food_cart': food_cart, 'food_truck': food_truck, 'restroom': lambda: restroom_of(3.3, 2.6, False), 'restroom_park': lambda: restroom_of(5.4, 3.4, True),
            'studio_front': studio_front, 'tower_front': tower_front, 'beach_umbrella': beach_umbrella, 'beach_lounger': beach_lounger,
            'lifeguard_tower': lifeguard_tower, 'volleyball_net': volleyball_net, 'dune_grass': dune_grass, 'beach_wrack': beach_wrack, 'gatehouse': gatehouse, 'gate_boom': gate_boom}

if __name__ == '__main__':
    C.run(BUILDERS)
