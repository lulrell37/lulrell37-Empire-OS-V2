"""Empire City's marina, modelled in Blender (headless) for the Miami waterfront: boats with real lofted hulls and fitted-out decks,
and the floating docks they tie up to. No blocks, no cylinders: every hull is lofted station by station (deadrise, chines, flare,
a raked bow and sheer), every rail is a swept tube, seats are soft upholstered cushions.

    blender -b -t 2 --python tools/city/marine.py -- [all | bowrider center_console motor_yacht sailboat jet_ski dock_main dock_finger piling]

Origin of every boat is its waterline (z 0 = the water's surface), centred; bow toward -Y (the game's +Z), like the vehicles.
Output: assets/models/marine/<id>.glb + _lod.glb + catalog.json; previews out/marine/<id>.png.
"""
import os
import sys
import math

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'interiors'))
import bpy
from mathutils import Vector, Matrix
import common as C

ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
C.OUT_DIR = os.path.join(ROOT, 'assets', 'models', 'marine')
C.CATALOG = os.path.join(C.OUT_DIR, 'catalog.json')
C.PREVIEW_DIR = os.path.join(ROOT, 'scratch', 'office-look3', 'out', 'marine')
os.makedirs(C.OUT_DIR, exist_ok=True)
os.makedirs(C.PREVIEW_DIR, exist_ok=True)
TAU = math.pi * 2
_softbox = C.softbox


def _sb(name, size, radius=0.03, step=0.03, **kw):
    # boats are big: keep the soft boxes' grid near 14 rows across their largest side (flat decks don't need a 2 cm grid)
    return _softbox(name, size, radius=radius, step=max(step, max(size) / 14.0, radius / 2.5), **kw)


C.softbox = _sb


def mats(accent=(0.05, 0.2, 0.42)):
    M = {}
    M['gel'] = C.pbr('gelcoat_white', color=(0.93, 0.93, 0.91), rough=0.18, coat=0.6, rough_tex=False, normal_tex=False)
    M['accent'] = C.pbr('hull_accent_%d' % int(accent[2] * 100), color=accent, rough=0.2, coat=0.6, rough_tex=False, normal_tex=False)
    M['bottom'] = C.pbr('antifouling', color=(0.06, 0.08, 0.16), rough=0.7, rough_tex=False, normal_tex=False)
    M['boot'] = C.pbr('boot_stripe', color=(0.55, 0.05, 0.04), rough=0.3, rough_tex=False, normal_tex=False)
    M['nonskid'] = C.pbr('nonskid_deck', asset='Concrete034', tint=(0.86, 0.86, 0.83), rough=0.75, normal=0.6, contrast=0.4)
    M['teak'] = C.pbr('teak', asset='Wood049', tint=(0.62, 0.42, 0.24), rough=0.55, normal=0.8)
    M['steel'] = C.pbr('stainless', color=(0.82, 0.83, 0.85), rough=0.12, metal=1.0, rough_tex=False, normal_tex=False)
    M['vinyl'] = C.pbr('marine_vinyl', asset='Leather037', tint=(0.92, 0.9, 0.85), rough=0.45, normal=0.5)
    M['vinyl2'] = C.pbr('marine_vinyl_trim', asset='Leather037', tint=(0.35, 0.3, 0.26), rough=0.45, normal=0.5)
    M['glass'] = C.pbr('windscreen', color=(0.2, 0.25, 0.28), rough=0.04, alpha=0.45, ior=1.5, rough_tex=False, normal_tex=False)
    M['tint'] = C.pbr('tinted_glass', color=(0.03, 0.04, 0.05), rough=0.06, metal=0.3, rough_tex=False, normal_tex=False)
    M['black'] = C.pbr('black_cowl', color=(0.02, 0.02, 0.022), rough=0.3, coat=0.4, rough_tex=False, normal_tex=False)
    M['white_cowl'] = C.pbr('white_cowl', color=(0.9, 0.9, 0.9), rough=0.25, coat=0.5, rough_tex=False, normal_tex=False)
    M['canvas'] = C.pbr('canvas_navy', asset='Fabric026', tint=(0.07, 0.12, 0.25), rough=0.85, normal=0.8)
    M['rubber'] = C.pbr('rubber', color=(0.03, 0.03, 0.03), rough=0.85, rough_tex=False, normal_tex=False)
    M['dash'] = C.pbr('dash_black', color=(0.04, 0.04, 0.045), rough=0.5, rough_tex=False, normal_tex=False)
    M['screen'] = C.pbr('helm_screen', color=(0.02, 0.05, 0.08), rough=0.1, emit=(0.15, 0.45, 0.7), emit_strength=0.6, rough_tex=False, normal_tex=False)
    M['alu'] = C.pbr('anodised_mast', asset='Metal049A', tint=(0.7, 0.72, 0.75), rough=0.3, metal=1.0, normal=0.3)
    M['dockwood'] = C.pbr('dock_boards', asset='Planks037A', tint=(0.66, 0.6, 0.52), rough=0.8, normal=1.0)
    M['piling'] = C.pbr('piling_wood', asset='Wood051', tint=(0.45, 0.38, 0.3), rough=0.85, normal=1.0)
    M['concrete'] = C.pbr('float_concrete', asset='Concrete034', tint=(0.7, 0.69, 0.66), rough=0.85, normal=0.8)
    M['cap'] = C.pbr('piling_cap', color=(0.92, 0.92, 0.9), rough=0.4, rough_tex=False, normal_tex=False)
    M['rope'] = C.pbr('dock_line', asset='Fabric045', tint=(0.85, 0.82, 0.72), rough=0.9, normal=0.6)
    return M


def turned(o, rot, loc):
    o = C.apply_mods(o)
    o.data.transform(rot)
    o.data.transform(Matrix.Translation(loc))
    o.data.update()
    return o


# ---------------------------------------------------------------- hull
def hull(name, M, L, B, D, draft, dead=18, bow_rise=0.35, flare=0.12, stern_w=0.92, chine=0.82, stations=44, lip=True, style='planing'):
    """A lofted hull: stations from bow (y=-L/2) to transom (y=+L/2). Each station is a closed ring: deck centre -> starboard
    sheer -> starboard chine -> keel -> port chine -> port sheer. Faces are painted by where they sit: deck, topsides, a boot
    stripe at the waterline, antifouling below. Returns (hull object, sheer(t) -> (half-width, height) for fitting decks)."""
    rings = []

    def half_beam(t):
        b = B / 2 * min(1.0, (math.sin(math.pi / 2 * min(1.0, t / 0.55))) ** 0.75)
        if t > 0.75:
            b *= 1 - (1 - stern_w) * (t - 0.75) / 0.25
        return max(b, 0.004)

    def sheer_z(t):
        return D - draft + bow_rise * (1 - t) ** 2.2

    def keel_z(t):
        base = -draft if style != 'sail' else -draft * 0.55
        return base + (D * 0.7 + draft) * max(0.0, 1 - t / 0.28) ** 2.4

    for i in range(stations + 1):
        t = 0.002 + 0.996 * (i / stations) ** 1.15
        y = -L / 2 + L * t
        ws = half_beam(t)
        zs = sheer_z(t)
        zk = keel_z(t)
        wc = ws * chine * (1 - 0.25 * max(0.0, 1 - t / 0.3))
        zc = zk + wc * math.tan(math.radians(dead + 14 * max(0.0, 1 - t / 0.4)))
        if style == 'sail':  # round bilge: the chine rises and softens
            zc = zk + (zs - zk) * 0.35
        ring = []
        # deck: slight camber
        for k in range(5):
            u = k / 4
            ring.append((ws * 0.98 * u, y, zs + 0.06 * (1 - u * u) * (ws / (B / 2))))
        # topsides flare out from chine to sheer
        for k in range(1, 6):
            u = k / 5
            x = ws + (wc - ws) * u + flare * ws * math.sin(math.pi * u) * 0.4
            z = zs + (zc - zs) * u
            ring.append((x, y, z))
        # bottom: chine to keel, straight V with a little hollow
        for k in range(1, 6):
            u = k / 5
            x = wc * (1 - u)
            z = zc + (zk - zc) * (u - 0.08 * math.sin(math.pi * u))
            ring.append((x, y, z))
        # mirror to port (without repeating keel and deck centre)
        port = [(-p[0], p[1], p[2]) for p in reversed(ring[1:-1])]
        rings.append(ring + port)
    h = C.loft(name, rings, M['gel'], cap_start=False, cap_end=True, closed=True, smooth=True)
    C.smooth_by_angle(h, 40)
    # cut clean horizontal lines where the paint changes (waterline, boot stripe, accent band), so the regions have straight edges
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(h.data)
    for zc in (-0.02, 0.1, 0.1 + D * 0.25):
        geom = bm.verts[:] + bm.edges[:] + bm.faces[:]
        bmesh.ops.bisect_plane(bm, geom=geom, plane_co=(0, 0, zc), plane_no=(0, 0, 1))
    bm.to_mesh(h.data)
    bm.free()
    # paint by region
    me = h.data
    names = ['gel', 'accent', 'boot', 'bottom', 'nonskid']
    me.materials.clear()
    for n in names:
        me.materials.append(M[n])
    for p in me.polygons:
        c = p.center
        nz = p.normal.z
        if nz > 0.75 and c.z > 0.2:
            p.material_index = 4
        elif c.z < -0.02:
            p.material_index = 3
        elif c.z < 0.1:
            p.material_index = 2
        elif c.z < 0.1 + D * 0.25 and lip and abs(p.normal.z) < 0.6:
            p.material_index = 1
        else:
            p.material_index = 0
    return h, (lambda t: (half_beam(t), sheer_z(t))), (lambda y: (y + L / 2) / L)


def rub_rail(M, sheer, L, r=0.035, n=60):
    """A stainless-capped rub rail swept along the sheer on both sides."""
    out = []
    for s in (1, -1):
        pts = []
        for i in range(n + 1):
            t = 0.01 + 0.98 * i / n
            w, z = sheer(t)
            pts.append((s * (w + r * 0.5), -L / 2 + L * t, z - r))
        out.append(C.tube('rubrail', pts, radius=r, mat=M['rubber'], res=8))
        out.append(C.tube('rubcap', [(p[0] + s * r * 0.8, p[1], p[2]) for p in pts], radius=r * 0.35, mat=M['steel'], res=6))
    return out


def rail(M, pts, r=0.014, posts=None, mat=None):
    """A bow rail: a swept stainless tube on posts down to the deck."""
    out = [C.tube('rail', pts, radius=r, mat=mat or M['steel'], res=8)]
    for (x, y, z0, z1) in (posts or []):
        out.append(C.tube('post', [(x, y, z0), (x, y, z1)], radius=r * 0.8, mat=mat or M['steel'], res=8))
        out.append(C.lathe('base', [(0.0, z0), (r * 2.2, z0), (r * 1.6, z0 + 0.02), (0.0, z0 + 0.025)], segs=12, mat=mat or M['steel']))
        out[-1].data.transform(Matrix.Translation((x, y, 0)))
    return out


def cleat(M, loc, rot=0.0, s=1.0):
    pts = [(-0.09 * s, 0, 0.0), (-0.08 * s, 0, 0.035 * s), (-0.04 * s, 0, 0.05 * s), (0.04 * s, 0, 0.05 * s), (0.08 * s, 0, 0.035 * s), (0.09 * s, 0, 0.0)]
    o = C.tube('cleat', pts, radius=0.012 * s, mat=M['steel'], res=8)
    base = C.softbox('cleatbase', (0.07 * s, 0.035 * s, 0.03 * s), radius=0.01 * s, step=0.008, mat=M['steel'], loc=(0, 0, 0.015 * s))
    return [turned(o, Matrix.Rotation(rot, 4, 'Z'), loc), turned(base, Matrix.Rotation(rot, 4, 'Z'), loc)]


def cushion(M, size, loc, mat=None, puff=1.0):
    return C.softbox('cushion', size, radius=min(size) * 0.35, step=0.02, mat=mat or M['vinyl'],
                     deform=C.cushion_deform(top=0.02 * puff, front=0.01, sides=0.006), loc=loc)


def seat_with_back(M, w, loc, d=0.5, back=0.45, rot=0.0):
    x, y, z = loc
    parts = [C.softbox('seatbase', (w, d, z - 0.02), radius=0.04, step=0.02, mat=M['gel'], loc=(0, 0, (z - 0.02) / 2)),
             cushion(M, (w - 0.04, d - 0.04, 0.12), (0, 0, z + 0.04)),
             cushion(M, (w - 0.04, 0.12, back), (0, d / 2 - 0.08, z + 0.1 + back / 2), puff=0.8)]
    parts.append(C.rbox('piping', (w - 0.02, d - 0.02, 0.012), (0, 0, z + 0.005), M['vinyl2'], bev=0.005))
    return [turned(p, Matrix.Rotation(rot, 4, 'Z'), (x, y, 0)) for p in parts]


def outboard(M, loc, hp_scale=1.0, cowl='black'):
    """A modern outboard engine: sculpted cowl with its side vents and logo panel, mid-section, lower unit, skeg and propeller."""
    s = hp_scale
    x, y, z = loc
    parts = []

    def cowlshape(co, half, r):
        out = co.copy()
        u = (co[:, 1] + half[1]) / (2 * half[1])      # 0 front, 1 back
        out[:, 0] *= 0.82 + 0.25 * u
        out[:, 2] += 0.06 * s * (u - 0.5) * (co[:, 2] / half[2])
        return out
    parts.append(C.softbox('cowl', (0.5 * s, 0.75 * s, 0.62 * s), radius=0.16 * s, step=0.03, mat=M[cowl + '_cowl' if cowl == 'white' else 'black'],
                           deform=cowlshape, loc=(x, y + 0.12 * s, z + 0.36 * s)))
    for sx in (1, -1):
        for k in range(4):
            parts.append(C.rbox('vent', (0.012, 0.16 * s, 0.018 * s), (x + sx * 0.25 * s, y + 0.2 * s, z + 0.48 * s - k * 0.035 * s), M['dash'], bev=0.004))
        parts.append(C.rbox('logo', (0.008, 0.28 * s, 0.07 * s), (x + sx * 0.235 * s, y + 0.02 * s, z + 0.28 * s), M['steel'], bev=0.003))
    parts.append(C.softbox('midsection', (0.22 * s, 0.34 * s, 0.6 * s), radius=0.07 * s, step=0.03, mat=M['black'], loc=(x, y + 0.08 * s, z - 0.22 * s)))
    parts.append(C.softbox('anticav', (0.34 * s, 0.5 * s, 0.03 * s), radius=0.012, step=0.01, mat=M['black'], loc=(x, y + 0.05 * s, z - 0.55 * s)))
    torp = C.lathe('torpedo', [(0.0, -0.3 * s), (0.06 * s, -0.24 * s), (0.075 * s, 0.0), (0.07 * s, 0.22 * s), (0.0, 0.3 * s)], segs=20, mat=M['black'])
    parts.append(turned(torp, Matrix.Rotation(math.pi / 2, 4, 'X'), (x, y + 0.05 * s, z - 0.78 * s)))
    parts.append(C.rbox('skeg', (0.025 * s, 0.2 * s, 0.22 * s), (x, y + 0.12 * s, z - 0.92 * s), M['black'], bev=0.008))
    for k in range(3):   # three-blade prop
        b = C.softbox('blade', (0.012 * s, 0.1 * s, 0.17 * s), radius=0.004, step=0.004, mat=M['steel'], loc=(0, 0, 0.1 * s))
        b = turned(b, Matrix.Rotation(0.4, 4, 'Z'), (0, 0, 0))
        parts.append(turned(b, Matrix.Rotation(k * TAU / 3, 4, 'Y'), (x, y + 0.36 * s, z - 0.78 * s)))
    parts.append(C.rbox('bracket', (0.3 * s, 0.14 * s, 0.3 * s), (x, y - 0.12 * s, z - 0.02 * s), M['steel'], bev=0.02, segs=2))
    return parts


def windshield(M, w, y, z, h=0.42, rake=0.6, wrap=0.25):
    """A curved, raked windscreen with a stainless top rail."""
    rings = []
    for k in range(3):
        u = k / 2
        ring = []
        for j in range(21):
            a = -1 + 2 * j / 20
            x = a * w / 2
            yy = y + wrap * (a * a) - rake * h * u
            ring.append((x, yy, z + h * u))
        rings.append(ring)
    g = C.loft('windscreen', rings, M['glass'], closed=False, smooth=True)
    C.solidify(g, 0.008)
    top = C.tube('wsrail', rings[-1], radius=0.012, mat=M['steel'], res=8)
    frame = C.tube('wsframe', rings[0], radius=0.015, mat=M['black'], res=8)
    return [g, top, frame]


def ttop(M, w, d, y, z0, z1, canvas=True):
    """A centre-console T-top: four bent tube legs, a fibreglass hardtop with a canvas skirt, rod holders on the back."""
    parts = []
    for sx in (1, -1):
        for sy in (-1, 1):
            parts.append(C.tube('leg', [(sx * w * 0.45, y + sy * d * 0.35, z0), (sx * w * 0.47, y + sy * d * 0.38, (z0 + z1) / 2), (sx * w * 0.42, y + sy * d * 0.45, z1)],
                                radius=0.025, mat=M['steel'], res=10))
    top = C.softbox('hardtop', (w * 1.05, d * 1.15, 0.08), radius=0.035, step=0.02, mat=M['gel'], loc=(0, y, z1 + 0.04))
    parts.append(top)
    if canvas:
        parts.append(C.rbox('skirt', (w * 1.04, d * 1.12, 0.05), (0, y, z1 - 0.01), M['canvas'], bev=0.01))
    for k in range(5):
        parts.append(C.lathe('rodholder', [(0.0, 0.0), (0.022, 0.0), (0.022, 0.2), (0.028, 0.22), (0.0, 0.22)], segs=12, mat=M['steel'], cap=False))
        parts[-1].data.transform(Matrix.Rotation(-0.25, 4, 'X'))
        parts[-1].data.transform(Matrix.Translation((-0.4 + k * 0.2, y + d * 0.58, z1 + 0.02)))
    return parts


# ---------------------------------------------------------------- boats
def bowrider():
    M = mats((0.75, 0.12, 0.2))
    L, B, D, draft = 7.2, 2.5, 1.25, 0.35
    h, sheer, tof = hull('hull', M, L, B, D, draft, dead=20, bow_rise=0.25)
    parts = [h] + rub_rail(M, sheer, L)
    cz = 0.45   # cockpit sole height
    parts.append(C.softbox('cockpit_sole', (B - 0.5, L * 0.55, 0.05), radius=0.02, step=0.02, mat=M['nonskid'], loc=(0, 0.6, cz)))
    # bow lounge: wrap-around cushions in the bow
    for sx in (1, -1):
        parts.append(cushion(M, (0.42, 1.5, 0.14), (sx * 0.62, -1.85, cz + 0.42)))
        parts.append(cushion(M, (0.12, 1.4, 0.36), (sx * 0.9, -1.8, cz + 0.68), puff=0.7))
    # split windscreen with walk-through
    for sx in (1, -1):
        parts += [turned(o, Matrix.Translation((sx * 0.62, 0, 0)), (0, 0, 0)) for o in windshield(M, 0.95, -0.7, D - draft - 0.1, h=0.38)]
    # helm console: dash, wheel, screen, throttle
    parts.append(C.softbox('console', (0.75, 0.7, 0.75), radius=0.08, step=0.03, mat=M['gel'], loc=(0.55, -0.35, cz + 0.37)))
    parts.append(C.softbox('dash', (0.66, 0.36, 0.05), radius=0.02, step=0.01, mat=M['dash'], loc=(0.55, -0.45, cz + 0.76)))
    parts.append(C.rbox('mfd', (0.3, 0.02, 0.18), (0.55, -0.55, cz + 0.86), M['screen'], bev=0.01))
    wheel = C.lathe('wheel', [(0.17, -0.012), (0.19, 0.0), (0.17, 0.012)], segs=32, mat=M['steel'], cap=False)
    parts.append(turned(wheel, Matrix.Rotation(1.1, 4, 'X'), (0.45, -0.25, cz + 0.88)))
    parts.append(C.rbox('throttle', (0.05, 0.08, 0.14), (0.85, -0.3, cz + 0.85), M['steel'], bev=0.012))
    # helm and companion seats, rear bench across the transom, sun pad over the engine
    parts += seat_with_back(M, 0.6, (0.55, 0.45, cz + 0.45))
    parts += seat_with_back(M, 0.6, (-0.55, 0.45, cz + 0.45))
    parts += seat_with_back(M, B - 0.55, (0, 2.0, cz + 0.42), d=0.55)
    parts.append(cushion(M, (B - 0.7, 0.9, 0.12), (0, 2.85, D - draft - 0.02)))
    # swim platform, ladder, sterndrive leg
    parts.append(C.softbox('platform', (B - 0.2, 0.55, 0.08), radius=0.03, step=0.02, mat=M['teak'], loc=(0, L / 2 + 0.25, 0.25)))
    for k in range(4):
        parts.append(C.tube('ladder', [(0.65, L / 2 + 0.48, 0.25 - k * 0.18), (0.95, L / 2 + 0.48, 0.25 - k * 0.18)], radius=0.012, mat=M['steel'], res=6))
    parts.append(C.softbox('drive', (0.22, 0.45, 0.6), radius=0.08, step=0.03, mat=M['black'], loc=(0, L / 2 + 0.15, -0.25)))
    # bow rail and cleats
    pts = [(0.0, -L / 2 + 0.1, D - draft + 0.6)]
    for sx in (1, -1):
        pass
    rp = []
    for k in range(9):
        t = 0.04 + 0.22 * k / 8
        w, z = sheer(t)
        rp.append((w - 0.08, -L / 2 + L * t, z + 0.28))
    for s in (1, -1):
        parts += rail(M, [(s * p[0], p[1], p[2]) for p in rp], posts=[(s * rp[i][0], rp[i][1], rp[i][2] - 0.28, rp[i][2]) for i in (2, 5, 8)])
    for t, s in ((0.05, 0), (0.45, 1), (0.45, -1), (0.92, 1), (0.92, -1)):
        w, z = sheer(t)
        parts += cleat(M, (s * (w - 0.12), -L / 2 + L * t, z + 0.04), rot=math.pi / 2 if s == 0 else 0)
    return parts, 'bowrider runabout, 7.2 m', {'origin': (0, 0, 0)}, {'_keep_z': True, 'kind': 'boat', 'length': L}, {'dir': (-0.8, -1.0, 0.45), 'zoom': 1.1}


def center_console():
    M = mats((0.08, 0.32, 0.5))
    L, B, D, draft = 8.6, 2.7, 1.35, 0.4
    h, sheer, tof = hull('hull', M, L, B, D, draft, dead=22, bow_rise=0.4)
    parts = [h] + rub_rail(M, sheer, L)
    cz = 0.55
    parts.append(C.softbox('deck', (B - 0.45, L * 0.82, 0.05), radius=0.02, step=0.02, mat=M['nonskid'], loc=(0, 0.2, cz)))
    # console with wrap windscreen, electronics, wheel; the T-top over it
    parts.append(C.softbox('console', (0.95, 1.1, 1.05), radius=0.1, step=0.03, mat=M['gel'], loc=(0, 0.3, cz + 0.52)))
    parts.append(C.softbox('dash', (0.85, 0.45, 0.06), radius=0.02, step=0.01, mat=M['dash'], loc=(0, 0.15, cz + 1.07)))
    for sx in (-0.2, 0.2):
        parts.append(C.rbox('mfd', (0.34, 0.03, 0.22), (sx, 0.02, cz + 1.2), M['screen'], bev=0.012))
    parts += windshield(M, 1.05, -0.28, cz + 1.07, h=0.45, rake=0.5, wrap=0.3)
    wheel = C.lathe('wheel', [(0.17, -0.012), (0.19, 0.0), (0.17, 0.012)], segs=32, mat=M['steel'], cap=False)
    parts.append(turned(wheel, Matrix.Rotation(1.15, 4, 'X'), (0, 0.42, cz + 1.12)))
    parts.append(C.rbox('throttles', (0.12, 0.08, 0.14), (0.32, 0.42, cz + 1.12), M['steel'], bev=0.012))
    parts += ttop(M, 1.5, 1.7, 0.55, cz + 0.05, cz + 2.25)
    # leaning post with cooler seat, front console seat, bow cushions, fish boxes
    parts.append(C.softbox('leanpost', (0.9, 0.5, 0.75), radius=0.08, step=0.03, mat=M['gel'], loc=(0, 1.45, cz + 0.38)))
    parts.append(cushion(M, (0.85, 0.45, 0.1), (0, 1.45, cz + 0.8)))
    parts.append(cushion(M, (0.85, 0.12, 0.35), (0, 1.66, cz + 1.05), puff=0.7))
    parts.append(cushion(M, (0.85, 0.45, 0.12), (0, -0.5, cz + 0.42)))
    for sx in (1, -1):
        parts.append(cushion(M, (0.35, 1.4, 0.12), (sx * 0.72, -2.6, cz + 0.42)))
    # twin outboards on the transom
    for sx in (0.45, -0.45):
        parts += outboard(M, (sx, L / 2 + 0.35, D - draft - 0.2), 1.0, 'white')
    # bow rail, cleats, rod holders along the gunwale
    rp = []
    for k in range(11):
        t = 0.03 + 0.3 * k / 10
        w, z = sheer(t)
        rp.append((w - 0.07, -L / 2 + L * t, z + 0.32))
    for s in (1, -1):
        parts += rail(M, [(s * p[0], p[1], p[2]) for p in rp], posts=[(s * rp[i][0], rp[i][1], rp[i][2] - 0.32, rp[i][2]) for i in (2, 6, 10)])
    for t in (0.62, 0.7, 0.78):
        for s in (1, -1):
            w, z = sheer(t)
            rh = C.lathe('gunrod', [(0.0, 0.0), (0.022, 0.0), (0.022, 0.06), (0.0, 0.06)], segs=12, mat=M['steel'])
            parts.append(turned(rh, Matrix.Identity(4), (s * (w - 0.1), -L / 2 + L * t, z)))
    for t, s in ((0.04, 0), (0.5, 1), (0.5, -1), (0.93, 1), (0.93, -1)):
        w, z = sheer(t)
        parts += cleat(M, (s * (w - 0.12), -L / 2 + L * t, z + 0.04), rot=math.pi / 2 if s == 0 else 0)
    return parts, 'centre-console fishing boat with T-top and twin outboards, 8.6 m', {'origin': (0, 0, 0)}, {'_keep_z': True, 'kind': 'boat', 'length': L}, {'dir': (-0.8, -1.0, 0.45), 'zoom': 1.1}


def motor_yacht():
    M = mats((0.15, 0.16, 0.18))
    L, B, D, draft = 15.0, 4.4, 2.2, 0.9
    h, sheer, tof = hull('hull', M, L, B, D, draft, dead=16, bow_rise=0.55, stern_w=0.96)
    parts = [h] + rub_rail(M, sheer, L, r=0.05)
    dz = D - draft
    # hull windows: long dark ports along the topsides
    for s in (1, -1):
        for (y0, y1) in ((-3.4, -0.6), (0.2, 2.4)):
            w, z = sheer(((y0 + y1) / 2 + L / 2) / L)
            parts.append(turned(C.softbox('hullwin', (0.03, y1 - y0, 0.28), radius=0.1, step=0.02, mat=M['tint']), Matrix.Identity(4),
                                (s * (w + 0.04), (y0 + y1) / 2, dz - 0.7)))
    # main deck superstructure: a raked, rounded saloon with wrap-around tinted glazing
    def house_shape(co, half, r):
        out = co.copy()
        u = (co[:, 1] + half[1]) / (2 * half[1])     # 0 forward, 1 aft
        top = co[:, 2] > 0
        out[top, 1] += 0.35 * (1 - u[top])           # raked front
        out[:, 0] *= 0.86 + 0.14 * u
        return out
    parts.append(C.softbox('saloon', (B - 0.9, 6.5, 1.35), radius=0.25, step=0.05, mat=M['gel'], deform=house_shape, loc=(0, 0.4, dz + 0.68)))
    parts.append(C.softbox('glazing', (B - 0.86, 6.0, 0.6), radius=0.22, step=0.05, mat=M['tint'], deform=house_shape, loc=(0, 0.45, dz + 0.85)))
    # flybridge: hardtop on posts, helm, seats, rails
    parts.append(C.softbox('flydeck', (B - 1.1, 4.5, 0.12), radius=0.1, step=0.04, mat=M['gel'], loc=(0, 1.1, dz + 1.42)))
    parts.append(C.softbox('flyhelm', (1.0, 0.6, 0.75), radius=0.1, step=0.03, mat=M['gel'], loc=(0.5, -0.6, dz + 1.85)))
    parts += seat_with_back(M, 1.6, (0, 1.0, dz + 1.9), d=0.55)
    parts += seat_with_back(M, 1.2, (-0.5, -0.1, dz + 1.9), d=0.5, rot=math.pi)
    for sx in (1, -1):
        for sy in (-0.8, 2.8):
            parts.append(C.tube('flypost', [(sx * 1.4, sy, dz + 1.48), (sx * 1.35, sy + 0.1, dz + 3.4)], radius=0.04, mat=M['steel'], res=10))
    parts.append(C.softbox('hardtop', (B - 0.8, 4.6, 0.12), radius=0.08, step=0.04, mat=M['gel'], loc=(0, 1.1, dz + 3.45)))
    parts.append(C.softbox('radar', (0.7, 0.25, 0.12), radius=0.05, step=0.02, mat=M['white_cowl'], loc=(0, 0.6, dz + 3.75)))
    parts.append(C.lathe('dome', [(0.0, 0.0), (0.28, 0.0), (0.27, 0.12), (0.2, 0.22), (0.0, 0.25)], segs=24, mat=M['white_cowl']))
    parts[-1].data.transform(Matrix.Translation((0.8, 1.8, dz + 3.5)))
    # cockpit aft: teak deck, settee, table; swim platform and steps
    parts.append(C.softbox('aftdeck', (B - 0.5, 2.6, 0.04), radius=0.02, step=0.02, mat=M['teak'], loc=(0, L / 2 - 1.5, dz + 0.02)))
    parts += seat_with_back(M, B - 0.9, (0, L / 2 - 0.55, dz + 0.45), d=0.6)
    parts.append(C.softbox('table', (1.2, 0.7, 0.05), radius=0.05, step=0.02, mat=M['teak'], loc=(0, L / 2 - 1.6, dz + 0.72)))
    parts.append(C.lathe('tablestem', [(0.0, dz), (0.05, dz), (0.05, dz + 0.7), (0.0, dz + 0.7)], segs=12, mat=M['steel']))
    parts[-1].data.transform(Matrix.Translation((0, L / 2 - 1.6, 0)))
    parts.append(C.softbox('swim', (B - 0.4, 1.0, 0.1), radius=0.04, step=0.02, mat=M['teak'], loc=(0, L / 2 + 0.45, 0.3)))
    # side decks' rails all round
    rp = []
    for k in range(25):
        t = 0.02 + 0.9 * k / 24
        w, z = sheer(t)
        rp.append((w - 0.1, -L / 2 + L * t, z + 0.75))
    for s in (1, -1):
        parts += rail(M, [(s * p[0], p[1], p[2]) for p in rp], r=0.02, posts=[(s * rp[i][0], rp[i][1], rp[i][2] - 0.75, rp[i][2]) for i in range(0, 25, 4)])
    # anchor in the bow roller
    parts.append(C.softbox('anchor', (0.12, 0.45, 0.2), radius=0.04, step=0.02, mat=M['steel'], loc=(0, -L / 2 + 0.2, D - draft + 0.4)))
    for t, s in ((0.06, 1), (0.06, -1), (0.5, 1), (0.5, -1), (0.95, 1), (0.95, -1)):
        w, z = sheer(t)
        parts += cleat(M, (s * (w - 0.18), -L / 2 + L * t, z + 0.04), s=1.4)
    return parts, 'flybridge motor yacht, 15 m', {'origin': (0, 0, 0)}, {'_keep_z': True, 'kind': 'boat', 'length': L}, {'dir': (-0.8, -1.0, 0.4), 'zoom': 1.05}


def sailboat():
    M = mats((0.04, 0.12, 0.3))
    L, B, D, draft = 10.0, 3.3, 1.4, 0.5
    h, sheer, tof = hull('hull', M, L, B, D, draft, dead=12, bow_rise=0.3, stern_w=0.9, style='sail')
    parts = [h] + rub_rail(M, sheer, L, r=0.03)
    dz = D - draft
    # fin keel with a bulb, spade rudder
    keel = C.softbox('keel', (0.16, 1.2, 1.4), radius=0.07, step=0.03, mat=M['bottom'], loc=(0, 0.3, -draft - 0.6))
    parts.append(keel)
    parts.append(C.lathe('bulb', [(0.0, -0.9), (0.16, -0.7), (0.2, -0.2), (0.14, 0.4), (0.0, 0.6)], segs=20, mat=M['bottom']))
    parts[-1].data.transform(Matrix.Rotation(-math.pi / 2, 4, 'X'))
    parts[-1].data.transform(Matrix.Translation((0, 0.4, -draft - 1.35)))
    parts.append(C.softbox('rudder', (0.08, 0.55, 1.1), radius=0.04, step=0.02, mat=M['bottom'], loc=(0, L / 2 - 1.0, -draft - 0.35)))
    # coachroof with portlights, cockpit coamings, wheel, teak seats
    def roof(co, half, r):
        out = co.copy()
        u = (co[:, 1] + half[1]) / (2 * half[1])
        out[:, 0] *= 0.7 + 0.3 * u
        top = co[:, 2] > 0
        out[top, 2] += 0.08 * (1 - ((co[top, 0] / half[0]) ** 2))
        return out
    parts.append(C.softbox('coachroof', (2.0, 3.6, 0.55), radius=0.12, step=0.04, mat=M['gel'], deform=roof, loc=(0, -0.6, dz + 0.27)))
    for s in (1, -1):
        for k in range(3):
            parts.append(C.softbox('port', (0.03, 0.42, 0.13), radius=0.06, step=0.01, mat=M['tint'], loc=(s * (0.85 + 0.03 * k), -1.6 + k * 1.0, dz + 0.32)))
    parts.append(C.softbox('cockpitwell', (1.8, 2.8, 0.06), radius=0.03, step=0.02, mat=M['teak'], loc=(0, 2.9, dz - 0.4)))
    for s in (1, -1):
        parts.append(C.softbox('coaming', (0.1, 2.8, 0.4), radius=0.04, step=0.02, mat=M['gel'], loc=(s * 1.0, 2.9, dz + 0.05)))
        parts.append(C.softbox('bench', (0.42, 2.6, 0.06), radius=0.02, step=0.02, mat=M['teak'], loc=(s * 0.72, 2.9, dz - 0.05)))
    wheel = C.lathe('wheel', [(0.5, -0.015), (0.53, 0.0), (0.5, 0.015)], segs=48, mat=M['steel'], cap=False)
    parts.append(turned(wheel, Matrix.Rotation(math.pi / 2, 4, 'X'), (0, 3.8, dz + 0.15)))
    for k in range(6):
        a = k * TAU / 6
        parts.append(C.tube('spoke', [(0, 3.8, dz + 0.15), (math.cos(a) * 0.5, 3.8, dz + 0.15 + math.sin(a) * 0.5)], radius=0.012, mat=M['steel'], res=6))
    parts.append(C.softbox('pedestal', (0.18, 0.18, 0.7), radius=0.06, step=0.02, mat=M['steel'], loc=(0, 3.95, dz - 0.15)))
    # mast, boom with a furled main in its navy cover, standing rigging
    H = 14.0
    mp = C.loft('mast', [[(math.cos(a) * 0.09 * (1 - 0.3 * k / 10), -1.2 + math.sin(a) * 0.13 * (1 - 0.3 * k / 10), dz + 0.55 + H * k / 10) for a in [TAU * j / 16 for j in range(16)]] for k in range(11)],
                    M['alu'], cap_start=True, cap_end=True)
    parts.append(mp)
    parts.append(C.tube('boom', [(0, -1.1, dz + 1.6), (0, 3.6, dz + 1.75)], radius=0.075, mat=M['alu'], res=12))
    parts.append(C.softbox('sailcover', (0.32, 4.2, 0.42), radius=0.14, step=0.04, mat=M['canvas'], loc=(0, 1.2, dz + 1.95)))
    top = (0, -1.2, dz + 0.55 + H)
    # the jib rolled on its furler along the forestay: fat at the foot, tapering to the head
    fb = (0, -L / 2 + 0.35, dz + 0.55)
    fur = []
    for k in range(13):
        u = k / 12
        p = [fb[i] + (top[i] - fb[i]) * u * 0.92 for i in range(3)]
        fur.append([(p[0] + math.cos(a) * (0.09 * (1 - u) + 0.025), p[1] + math.sin(a) * (0.09 * (1 - u) + 0.025), p[2]) for a in [TAU * j / 12 for j in range(12)]])
    parts.append(C.loft('furledjib', fur, M['white_cowl'], cap_start=True, cap_end=True))
    parts.append(C.softbox('jibcover', (0.2, 0.2, 0.6), radius=0.08, step=0.04, mat=M['canvas'], loc=(0, -L / 2 + 0.38, dz + 0.9)))
    for s in (1, -1):
        parts.append(C.tube('shroud', [(s * (B / 2 - 0.15), -1.2, dz + 0.1), (s * 0.75, -1.2, dz + 0.55 + H * 0.55), top], radius=0.006, mat=M['steel'], res=6, smooth_path=False))
        parts.append(C.tube('spreader', [(0, -1.2, dz + 0.55 + H * 0.55), (s * 0.75, -1.2, dz + 0.55 + H * 0.55)], radius=0.025, mat=M['alu'], res=8))
    parts.append(C.tube('forestay', [(0, -L / 2 + 0.25, dz + 0.4), top], radius=0.007, mat=M['steel'], res=6))
    parts.append(C.tube('backstay', [(0, L / 2 - 0.1, dz + 0.3), top], radius=0.006, mat=M['steel'], res=6))
    # lifelines on stanchions, pulpit and pushpit
    for s in (1, -1):
        pts = []
        for k in range(12):
            t = 0.08 + 0.84 * k / 11
            w, z = sheer(t)
            pts.append((s * (w - 0.06), -L / 2 + L * t, z + 0.6))
        parts += rail(M, pts, r=0.006, posts=[(p[0], p[1], p[2] - 0.6, p[2]) for p in pts[::3]])
        parts.append(C.tube('lifeline2', [(p[0], p[1], p[2] - 0.3) for p in pts], radius=0.005, mat=M['steel'], res=6))
    return parts, 'cruising sloop, 10 m, sails furled', {'origin': (0, 0, 0)}, {'_keep_z': True, 'kind': 'boat', 'length': L}, {'dir': (-0.9, -1.0, 0.35), 'zoom': 1.05}


def jet_ski():
    M = mats((0.95, 0.75, 0.05))
    L, B, D, draft = 3.3, 1.22, 0.62, 0.22
    h, sheer, tof = hull('hull', M, L, B, D, draft, dead=22, bow_rise=0.12, stern_w=0.85, flare=0.3, chine=0.7, lip=False)
    parts = [h]
    dz = D - draft
    def body(co, half, r):
        out = co.copy()
        u = (co[:, 1] + half[1]) / (2 * half[1])
        out[:, 2] += 0.12 * (1 - u) * (co[:, 2] > 0)
        out[:, 0] *= 0.6 + 0.4 * u
        return out
    # the deck cap follows the hull: a lofted hood from the bow back to the handlebars, rising into the steering pod
    rings = []
    for k in range(17):
        t = 0.02 + 0.5 * k / 16
        w, z = sheer(t)
        hump = 0.08 + 0.24 * math.sin(math.pi * min(1.0, t / 0.5) * 0.5) ** 1.5
        ring = []
        for j in range(17):
            a = math.pi * j / 16
            ring.append((math.cos(a) * (w * 0.92), -L / 2 + L * t, z - 0.02 + math.sin(a) ** 0.6 * hump))
        rings.append(ring)
    hood = C.loft('deckcap', rings, M['accent'], closed=False, cap_start=False, cap_end=True)
    parts.append(hood)
    parts.append(C.softbox('saddle', (0.42, 1.25, 0.18), radius=0.08, step=0.02, mat=M['dash'], deform=C.cushion_deform(top=0.02), loc=(0, 0.55, dz + 0.32)))
    parts.append(C.softbox('pod', (0.5, 0.3, 0.2), radius=0.09, step=0.02, mat=M['black'], loc=(0, -0.22, dz + 0.4)))
    parts.append(C.tube('bars', [(-0.42, -0.15, dz + 0.62), (0, -0.2, dz + 0.58), (0.42, -0.15, dz + 0.62)], radius=0.018, mat=M['black'], res=8))
    for s in (1, -1):
        parts.append(C.tube('grip', [(s * 0.32, -0.15, dz + 0.61), (s * 0.44, -0.15, dz + 0.62)], radius=0.026, mat=M['rubber'], res=8))
        parts.append(C.softbox('mirror', (0.14, 0.04, 0.08), radius=0.02, step=0.01, mat=M['black'], loc=(s * 0.4, -0.35, dz + 0.68)))
    parts.append(C.rbox('screen', (0.18, 0.02, 0.1), (0, -0.4, dz + 0.58), M['screen'], bev=0.01))
    for s in (1, -1):
        parts.append(C.softbox('footwell', (0.22, 1.2, 0.03), radius=0.01, step=0.01, mat=M['rubber'], loc=(s * 0.38, 0.55, dz - 0.05)))
    parts.append(C.softbox('nozzle', (0.2, 0.25, 0.16), radius=0.06, step=0.02, mat=M['black'], loc=(0, L / 2 + 0.05, 0.05)))
    return parts, 'personal watercraft (jet ski), 3.3 m', {'origin': (0, 0, 0)}, {'_keep_z': True, 'kind': 'boat', 'length': L}, {'dir': (-0.9, -1.0, 0.45), 'zoom': 1.15}


# ---------------------------------------------------------------- docks
def dock_main():
    """A 12 m x 2.4 m floating concrete dock: board deck with gaps, a timber rub board with a vinyl bumper, cleats every 3 m, utility
    pedestals with lights, and the concrete float body showing at the waterline. Origin at the deck's centre, waterline z 0."""
    M = mats()
    Lx, W, fb = 12.0, 2.4, 0.5     # freeboard: deck height above water
    parts = [C.softbox('float', (Lx, W, 0.75), radius=0.04, step=0.03, mat=M['concrete'], loc=(0, 0, fb - 0.4))]
    n = int(Lx / 0.16)
    for k in range(n):   # deck boards across the width
        x = -Lx / 2 + 0.08 + k * Lx / n
        parts.append(C.rbox('board', (Lx / n - 0.012, W - 0.1, 0.035), (x, 0, fb + 0.0), M['dockwood'], bev=0.004))
    for s in (1, -1):
        parts.append(C.rbox('rubboard', (Lx, 0.08, 0.22), (0, s * (W / 2 + 0.04), fb - 0.08), M['piling'], bev=0.012))
        parts.append(C.softbox('bumper', (Lx - 0.1, 0.06, 0.08), radius=0.03, step=0.01, mat=M['cap'], loc=(0, s * (W / 2 + 0.11), fb - 0.08)))
        for k in range(5):
            parts += cleat(M, (-Lx / 2 + 0.6 + k * (Lx - 1.2) / 4, s * (W / 2 - 0.15), fb + 0.018), s=1.6)
    for x in (-3.0, 3.0):   # power / water pedestals with a lamp head
        parts.append(C.softbox('pedestal', (0.28, 0.22, 0.95), radius=0.06, step=0.02, mat=M['cap'], loc=(x, 0.9, fb + 0.49)))
        parts.append(C.softbox('pedlamp', (0.3, 0.24, 0.08), radius=0.04, step=0.02, mat=M['screen'], loc=(x, 0.9, fb + 1.0)))
        parts.append(C.rbox('outlet', (0.16, 0.012, 0.18), (x, 0.79, fb + 0.65), M['dash'], bev=0.006))
    # a coiled dock line on a cleat
    pts = []
    for k in range(60):
        a = k * TAU / 20
        r = 0.16 - 0.04 * k / 60
        pts.append((-Lx / 2 + 0.6 + math.cos(a) * r, W / 2 - 0.45 + math.sin(a) * r, fb + 0.03 + 0.012 * (k / 60)))
    parts.append(C.tube('coil', pts, radius=0.012, mat=M['rope'], res=6))
    return parts, 'floating concrete dock, 12 x 2.4 m', {'origin': (0, 0, 0)}, {'_keep_z': True, 'kind': 'dock', 'freeboard': fb}, {'dir': (-0.6, -1.0, 0.5), 'zoom': 1.1}


def dock_finger():
    """A 9 m x 1 m finger pier off the main dock, the same build, cleats on both sides."""
    M = mats()
    Lx, W, fb = 9.0, 1.0, 0.5
    parts = [C.softbox('float', (Lx, W, 0.7), radius=0.04, step=0.03, mat=M['concrete'], loc=(0, 0, fb - 0.38))]
    n = int(Lx / 0.16)
    for k in range(n):
        parts.append(C.rbox('board', (Lx / n - 0.012, W - 0.06, 0.035), (-Lx / 2 + 0.08 + k * Lx / n, 0, fb), M['dockwood'], bev=0.004))
    for s in (1, -1):
        parts.append(C.rbox('rubboard', (Lx, 0.07, 0.2), (0, s * (W / 2 + 0.035), fb - 0.08), M['piling'], bev=0.01))
        parts.append(C.softbox('bumper', (Lx - 0.1, 0.06, 0.08), radius=0.03, step=0.01, mat=M['cap'], loc=(0, s * (W / 2 + 0.1), fb - 0.08)))
        for x in (-3.5, 0.0, 3.5):
            parts += cleat(M, (x, s * (W / 2 - 0.12), fb + 0.018), s=1.4)
    return parts, 'finger pier, 9 x 1 m', {'origin': (0, 0, 0)}, {'_keep_z': True, 'kind': 'dock', 'freeboard': fb}, {'dir': (-0.6, -1.0, 0.5), 'zoom': 1.1}


def piling():
    """A timber piling driven into the bottom: weathered round timber with checks, a white cap, a pile guide hoop, barnacle line."""
    M = mats()
    H = 3.2
    prof = [(0.0, -1.5)] + [(0.17 - 0.01 * math.sin(k * 1.3), -1.5 + (H + 1.5) * k / 10) for k in range(11)] + [(0.0, H)]
    parts = [C.lathe('pile', prof, segs=24, mat=M['piling'])]
    parts.append(C.lathe('cap', [(0.0, H - 0.02), (0.19, H - 0.02), (0.19, H + 0.05), (0.12, H + 0.16), (0.0, H + 0.2)], segs=24, mat=M['cap']))
    parts.append(C.lathe('barnacles', [(0.172, -0.35), (0.185, -0.3), (0.182, 0.05), (0.172, 0.1)], segs=24, mat=M['bottom'], cap=False))
    for z in (0.9, 1.6):
        parts.append(C.lathe('band', [(0.172, z), (0.18, z), (0.18, z + 0.05), (0.172, z + 0.05)], segs=24, mat=M['steel'], cap=False))
    return parts, 'timber dock piling with a cap', {'origin': (0, 0, 0)}, {'_keep_z': True, 'kind': 'dock'}, {'dir': (-0.6, -1.0, 0.3), 'zoom': 0.9}


BUILDERS = {'bowrider': bowrider, 'center_console': center_console, 'motor_yacht': motor_yacht, 'sailboat': sailboat, 'jet_ski': jet_ski,
            'dock_main': dock_main, 'dock_finger': dock_finger, 'piling': piling}

if __name__ == '__main__':
    C.run(BUILDERS)
