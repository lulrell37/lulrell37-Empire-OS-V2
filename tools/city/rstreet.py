"""The real-look street (owner, 2026-12-24: "do a street and show me", against a photo of a Miami street at night): East Avenue between
Flagler and Brickell, by his garage. src/realStreet.js stands these; rs_tex.py makes the concrete and the ground.
    .tools/blender.sh -b -t 2 --python tools/city/rstreet.py -- [rs_east rs_west rs_lamp rs_planter rs_scooter rs_litter rs_hydrant …]
rs_east / rs_west: Blender (x, y) = the game's (100 + x, -75 - y). Everything else stands on its own origin, front to -Y.
"""
import os, sys, math, random, json
import bpy
import numpy as np
from mathutils import Matrix, Vector
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import civic as K
import fronts as F
import common as C
from fronts import flat, glow, letters, pipe, turned, RX, RY, RZ, TAU
at, ST = K.at, K.ST
# nothing held back for the tablet (owner, 2026-12-25: "go all out"); the lighter set is kept in .tools/street-light
C.MAX_BYTES = 48 * 1024 * 1024
FULL = 4
C.PREVIEW_DIR = os.path.join(C.ROOT if hasattr(C, 'ROOT') else F.ROOT, 'scratch', 'office-look3', 'out', 'real2')
CACHE = '/home/runner/workspace/.tools'
R = random.Random(5)


def con(name, asset, **k):
    return lambda: C.pbr(name, asset=asset, size=2048, nsize=2048, **k)


def rooms(name, lit):
    """what stands behind the upper windows (rs_tex.py rooms): the glass is polished, the room is its picture; lit ones glow at night"""
    def make():
        d = CACHE + '/tex-cache/rs_rooms/rs_rooms_'
        m = C.pbr(name, maps={'Color': d + 'Color.jpg'}, rough=0.05, metal=0.0)
        if lit:
            nt = m.node_tree
            n = C._img_node(nt, d + 'Emit.jpg')
            b = nt.nodes['Principled BSDF']
            nt.links.new(n.outputs['Color'], b.inputs['Emission Color'])
            b.inputs['Emission Strength'].default_value = 1.0
        return m
    return make


def cut(name, color, alpha=None, rough=0.55, tint=None, keep=None, normal=None):
    """a scanned leaf: its photo with the background cut away (alpha test, both sides)"""
    def make():
        out = os.path.join(C.WORK, name + '.png')
        a = C._load_np(color).copy()
        l = a[..., :3].max(-1)
        A = (l > 0.035).astype(np.float32) if alpha is None else C._load_np(alpha)[..., 0]
        if tint is not None:
            g = a[..., :3] @ np.array([.3, .6, .1], dtype=np.float32)
            a[..., :3] = a[..., :3] * (1 - tint[3]) + g[..., None] / max(1e-3, float(g[A > .5].mean())) * np.array(tint[:3], np.float32) * tint[3]
        # the colour runs on past the edge, so no dark rim shows when it is drawn small
        c, m = a[..., :3] * A[..., None], A.copy()
        for _ in range(24):
            k = np.zeros_like(m); s = np.zeros_like(c)
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                k += np.roll(m, (dy, dx), (0, 1)); s += np.roll(c, (dy, dx), (0, 1))
            f = (m < .5) & (k > 0)
            c[f] = s[f] / k[f][:, None]
            m[f] = 1
        a[..., :3], a[..., 3] = c, A
        h, w = A.shape
        img = bpy.data.images.new(name, w, h, alpha=True)
        img.pixels.foreach_set(a.astype(np.float32).ravel())
        img.filepath_raw, img.file_format = out, 'PNG'
        img.save()
        bpy.data.images.remove(img)
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        nt = m.node_tree
        b = nt.nodes['Principled BSDF']
        n = nt.nodes.new('ShaderNodeTexImage')
        n.image = bpy.data.images.load(out)
        nt.links.new(n.outputs['Color'], b.inputs['Base Color'])
        gt = nt.nodes.new('ShaderNodeMath')                      # the exporter reads this as an alpha test
        gt.operation = 'GREATER_THAN'
        gt.inputs[1].default_value = 0.4
        nt.links.new(n.outputs['Alpha'], gt.inputs[0])
        nt.links.new(gt.outputs[0], b.inputs['Alpha'])
        b.inputs['Roughness'].default_value = rough
        if normal:
            q = C._img_node(nt, normal, True)
            nm = nt.nodes.new('ShaderNodeNormalMap')
            nt.links.new(q.outputs['Color'], nm.inputs['Color'])
            nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
        m.use_backface_culling = False
        C.MATS[name] = m
        return m
    return make


PHM = CACHE + '/ph-cache/m/'
LEAF = PHM + 'island_tree_02/textures/island_tree_02_leaves_'
F.Lazy.MAKE.update({
    'col': con('rs_wall_col', 'rs_col', normal=1.0),
    'pale': con('rs_wall_pale', 'rs_pale', normal=0.9),
    'cast': con('rs_wall_cast', 'rs_cast', normal=0.9),
    'plinth': lambda: C.pbr('rs_plinth', asset='Concrete034', tint=(0.17, 0.165, 0.16), mix=0.85, rough=0.55, normal=0.8, size=1024, nsize=1024),
    'alu': lambda: C.pbr('rs_alu', asset='Metal032', tint=(0.20, 0.195, 0.185), mix=0.9, rough=0.4, metal=0.75, normal=0.35, size=1024, nsize=1024),
    'brz': lambda: C.pbr('rs_bronze', asset='Metal032', tint=(0.13, 0.10, 0.075), mix=0.92, rough=0.38, metal=0.8, normal=0.4, size=1024, nsize=1024),
    'iron': lambda: C.pbr('rs_iron', asset='Metal032', tint=(0.028, 0.034, 0.032), mix=0.94, rough=0.42, metal=0.35, normal=0.9),
    'canvas': lambda: C.pbr('canvas_rs_green', asset='Fabric026', tint=(0.075, 0.185, 0.135), mix=0.94, rough=0.88, normal=0.7, size=1024, nsize=1024),
    'room': rooms('rs_room', False), 'roomlit': rooms('rs_roomlit', True),
    'lampglass': lambda: glow('rs_lampglass', (0.93, 0.88, 0.78), (1.0, 0.78, 0.48), 1.0),
    'shoplight': lambda: glow('rs_shoplight', (0.95, 0.92, 0.85), (1.0, 0.86, 0.66), 1.0),
    'spot': lambda: glow('rs_spot', (0.95, 0.9, 0.8), (1.0, 0.80, 0.52), 1.0),
    'plaster': lambda: C.pbr('rs_plaster', asset='Plaster001', tint=(0.62, 0.57, 0.49), mix=0.9, rough=0.85, normal=0.6, size=1024, nsize=1024),
    'plastg': lambda: C.pbr('rs_plaster_green', asset='Plaster001', tint=(0.13, 0.20, 0.17), mix=0.92, rough=0.8, normal=0.6, size=1024, nsize=1024),
    'floorw': lambda: C.pbr('rs_floor', asset='WoodFloor041', rough=0.5, normal=0.7, size=1024, nsize=1024),
    'slat': lambda: C.pbr('rs_slat', asset='Wood066', tint=(0.34, 0.19, 0.10), mix=0.6, rough=0.5, normal=0.7, size=1024, nsize=1024),
    'roofg': lambda: C.pbr('rs_roof', asset='Concrete034', tint=(0.40, 0.39, 0.37), rough=0.95, normal=0.8, size=1024, nsize=1024),
    'galv': lambda: C.pbr('rs_galv', asset='Metal032', tint=(0.50, 0.52, 0.53), mix=0.85, rough=0.5, metal=0.55, normal=0.6, size=1024, nsize=1024),
    'pot': con('rs_wall_pot', 'rs_pale', tint=(0.56, 0.52, 0.46), mix=0.35, normal=0.8),
    'earth': lambda: C.pbr('rs_soil', asset='Ground037', tint=(0.09, 0.062, 0.045), mix=0.7, rough=1.0, normal=1.2),
    'bark': lambda: C.pbr('rs_bark', asset='Bark012', tint=(0.30, 0.25, 0.20), mix=0.5, rough=0.95, normal=1.2),
    'leaves': cut('rs_leaf', LEAF + 'diff_1k.jpg', normal=LEAF + 'nor_gl_1k.jpg'),
    'dead': cut('rs_deadleaf', LEAF + 'diff_1k.jpg', tint=(0.25, 0.15, 0.075, 0.8), rough=0.9),
    'bro': lambda: flat('rs_brom_green', (0.105, 0.17, 0.045), 0.42),
    'broo': lambda: flat('rs_brom_orange', (0.80, 0.24, 0.035), 0.45),
    'broy': lambda: flat('rs_brom_yellow', (0.86, 0.50, 0.07), 0.45),
    'lime': lambda: flat('rs_limegreen', (0.22, 0.62, 0.05), 0.35, coat=0.5),
    'paper': lambda: flat('rs_paper', (0.78, 0.76, 0.70), 0.9),
    'tyre': lambda: flat('rubber', (0.025, 0.025, 0.025), 0.85),
    'shutter': lambda: C.pbr('rs_shutter', asset='Metal032', tint=(0.24, 0.25, 0.26), mix=0.8, rough=0.55, metal=0.55, normal=0.8, size=1024, nsize=1024),
    'redglass': lambda: glow('rs_red', (0.6, 0.02, 0.01), (1.0, 0.03, 0.01), 0.6),
    'glz': lambda: flat('rs_glass', (0.20, 0.24, 0.25), 0.03, alpha=0.22, ior=1.5),
    'letters': lambda: glow('rs_letters', (0.95, 0.86, 0.68), (1.0, 0.80, 0.50), 0.8),
})
SCAN = {'col': 2.6, 'pale': 2.6, 'cast': 3.2, 'plinth': 1.6}


class W:
    """One face. u runs along it (left to right from outside), y goes into the building, z up."""

    def __init__(s, M, P, loc, rz):
        s.M, s.P, s.T = M, P, Matrix.Translation(Vector(loc)) @ RZ(rz)
        s.loc, s.rz = loc, rz

    def b(s, m, size, loc, bev=0.01, tilt=None, own=False):
        T = s.T
        if tilt is not None:
            T, loc = T @ Matrix.Translation(Vector(loc)) @ tilt, (0, 0, 0)
        n = len(ST.by[m][2]) if m in ST.by else 0
        ST.add(m, size, loc, bev, T, SCAN.get(m, 1.2))
        if own:                                          # its own piece of the scan, so no two blocks are alike
            u = ST.by[m][2]
            a, b = R.random(), R.random()
            for i in range(n, len(u)):
                u[i] = (u[i][0] + a, u[i][1] + b)

    def put(s, o):
        s.P.append(at(o, s.loc, RZ(s.rz)))

    def pane(s, m, u, y, z0, z1, w, cell):
        """a pane showing one room of the picture (4 across, 2 up)"""
        v, f, uv = ST.by.setdefault(m, ([], [], []))
        n = len(v)
        for a, b in ((-1, 0), (1, 0), (1, 1), (-1, 1)):
            v.append(s.T @ Vector((u + a * w / 2, y, z1 if b else z0)))
        f.append([n, n + 1, n + 2, n + 3])
        cx, cy = cell % 4, cell // 4
        e = .004
        uv.extend([((cx + (e if a == 0 else 1 - e)) / 4, (cy + (e if b == 0 else 1 - e)) / 2) for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))])

    def win(s, u, w, z0, h, y, fine, sash=True, sill='pale', lit=0.38):
        """a window: metal frame, meeting rail, polished glass over its room, a stone sill with a drip edge"""
        bv = 0.006 if fine else 0
        fr = 0.055
        for q in (-1, 1):
            s.b('alu', (fr, 0.11, h), (u + q * (w / 2 - fr / 2), y, z0 + h / 2), bv)
            s.b('alu', (w - fr * 2, 0.11, fr), (u, y, z0 + h / 2 + q * (h / 2 - fr / 2)), bv)
        if sash:
            s.b('alu', (w - fr * 2, 0.08, 0.05), (u, y - 0.012, z0 + h * 0.52), bv)
        else:
            s.b('alu', (0.045, 0.08, h - fr * 2), (u, y, z0 + h / 2), bv)
        s.pane('roomlit' if R.random() < lit else 'room', u, y + 0.03, z0 + fr, z0 + h - fr, w - fr * 2, R.randrange(8))
        if sill:
            s.b(sill, (w + 0.2, 0.34, 0.075), (u, y - 0.2, z0 - 0.0375), 0.012 if fine else 0, own=True)


# ---------------------------------------------------------------------------------------------- the shops
def bring(path, only=None, prefix=''):
    """another model of the game (or a Poly Haven scan), as one object"""
    was = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in was]
    keep = [o for o in new if o.type == 'MESH' and (only is None or any(o.name.startswith(k) for k in only))]
    bpy.context.view_layer.update()
    for o in keep:
        me = o.data.copy() if o.data.users > 1 else o.data
        o.data = me
        me.transform(o.matrix_world)
    for o in keep:
        o.parent = None
        o.matrix_world = Matrix()
    for o in new:
        if o not in keep:
            bpy.data.objects.remove(o)
    ob = C.join(keep, 'brought')
    if ob.data.uv_layers:
        ob.data.uv_layers[0].name = 'UVMap'
    for ca in list(ob.data.color_attributes):
        ob.data.color_attributes.remove(ca)
    return ob


def slim(o, tris):
    tris *= FULL
    n = C.tri_count(o)
    if n > tris:
        d = o.modifiers.new('d', 'DECIMATE')
        d.ratio = tris / n
        d.use_collapse_triangulate = True
        o = C.apply_mods(o)
    return o


INT = os.path.join(F.ROOT, 'assets', 'models', 'interior')


GOODS = []


def furnish(w, u, y, z, name, rz=0, tris=9000):
    o = slim(bring(f'{INT}/{name}.glb'), tris)
    at(o, (u, y, z), RZ(rz))
    w.put(o)
    GOODS.append(o)


def goods():
    """everything for sale behind the glass on one picture: each photo that fits its piece keeps its own cell, a pattern that repeats becomes its colour"""
    CELL, GRID = 256, 8
    atlas = np.zeros((CELL * GRID, CELL * GRID, 4), np.float32)
    atlas[..., 3] = 1
    cells, flats, lin = {}, {}, lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055)
    mat = bpy.data.materials.new('rs_goods')
    mat.use_nodes = True
    FL = GRID * GRID - 1                                 # the last cell is a chart of plain colours, 16 x 16

    def look(m):
        b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m.use_nodes else None
        if not b:
            return None, np.array([.5, .5, .5])
        i, f, img, todo = b.inputs['Base Color'], np.ones(3), None, []
        if not i.is_linked:
            return None, np.array(i.default_value[:3])
        todo = [i.links[0].from_node]
        while todo:
            n = todo.pop()
            if n.type == 'TEX_IMAGE':
                img = img or n.image
            elif n.type in ('MIX', 'MIX_RGB'):
                for q in n.inputs:
                    if q.type == 'RGBA' and not q.is_linked and q.enabled:
                        f = f * np.array(q.default_value[:3])
            for q in n.inputs:
                if q.is_linked:
                    todo.append(q.links[0].from_node)
        return img, f

    def flat_cell(c):
        k = tuple(np.round(np.clip(c, 0, 1), 2))
        if k not in flats:
            q = len(flats) % 256
            flats[k] = q
            x, y, s = (FL % GRID) * CELL + (q % 16) * 16, (FL // GRID) * CELL + (q // 16) * 16, 16
            atlas[y:y + s, x:x + s, :3] = lin(np.array(k))
        q = flats[k]
        return ((FL % GRID) + (q % 16 + .5) / 16) / GRID, ((FL // GRID) + (q // 16 + .5) / 16) / GRID

    for o in GOODS:
        me = o.data
        uv = me.uv_layers[0].data
        U = np.empty(len(uv) * 2, np.float32)
        uv.foreach_get('uv', U)
        U = U.reshape(-1, 2)
        ls = np.concatenate([np.full(p.loop_total, p.material_index) for p in me.polygons])
        for mi, m in enumerate(me.materials):
            on = ls == mi
            if not on.any():
                continue
            img, f = look(m)
            lo, hi = U[on].min(0), U[on].max(0)
            if img is not None and img.name not in cells and (hi - lo).max() < 1.3 and len(cells) < FL and img.size[0]:
                w, h = img.size
                a = np.empty(w * h * 4, np.float32)
                img.pixels.foreach_get(a)
                a = C._resize(a.reshape(h, w, 4), CELL)
                k = len(cells)
                atlas[(k // GRID) * CELL:(k // GRID + 1) * CELL, (k % GRID) * CELL:(k % GRID + 1) * CELL, :3] = a[..., :3] * lin(f)
                cells[img.name] = k
            if img is not None and img.name in cells and (hi - lo).max() < 1.3:
                k = cells[img.name]
                q = np.clip(U[on] - np.floor(lo + 1e-3), .004, .996)
                U[on] = (q + np.array([k % GRID, k // GRID])) / GRID
            else:
                c = f
                if img is not None and img.size[0]:
                    a = np.empty(img.size[0] * img.size[1] * 4, np.float32)
                    img.pixels.foreach_get(a)
                    c = a.reshape(-1, 4)[::37, :3].mean(0) ** 2.2 * f
                U[on] = flat_cell(c)
        uv.foreach_set('uv', U.ravel())
        me.materials.clear()
        me.materials.append(mat)
        me.polygons.foreach_set('material_index', [0] * len(me.polygons))
        me.update()
    out = os.path.join(C.WORK, 'rs_goods.jpg')
    C._save_np(atlas, out)
    n = C._img_node(mat.node_tree, out)
    b = mat.node_tree.nodes['Principled BSDF']
    mat.node_tree.links.new(n.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .6
    print('GOODS', len(cells), 'pictures', len(flats), 'colours')


def shop(w, u, wd, y, G, kind, fine=True):
    """a set-back shopfront between two columns: stone stall riser, metal frame, clear glass, a real room behind it"""
    M = w.M
    fr, dw = 0.07, 1.05
    z0, zt, z1 = 0.42, 2.72, G - 0.55
    door = {'cafe': -1, 'clothes': 1, 'books': -1, 'home': 1, 'lobby': 0}[kind]
    dx = door * (wd / 2 - dw / 2 - 0.08)
    lo, hi = -wd / 2, wd / 2
    if door:                                             # the glazed part beside the door
        a, b = (dx + dw / 2, hi) if door < 0 else (lo, dx - dw / 2)
        spans = [(a, b)]
    else:
        dw = 1.9
        spans = [(lo, -dw / 2), (dw / 2, hi)]
    for a, b in spans:
        m, L = (a + b) / 2, b - a
        w.b('plinth', (L, 0.30, z0 - 0.06), (u + m, y, (z0 - 0.06) / 2), 0.015, own=True)
        w.b('brz', (L, 0.34, 0.06), (u + m, y, z0 - 0.03), 0.01)
        n = max(1, round(L / 1.25))
        for k in range(n + 1):
            w.b('brz', (fr, 0.13, z1 - z0), (u + a + L * k / n, y, (z0 + z1) / 2), 0.008)
        w.b('glz', (L, 0.012, z1 - z0), (u + m, y, (z0 + z1) / 2), 0)
    for zz in (zt, z1 - fr / 2):
        w.b('brz', (wd, 0.14, fr), (u, y, zz), 0.008)
    for q in ((-1, 1) if not door else (0,)):            # the doors: stiles, rails, a tall pull, a kick plate, a closer
        lw = dw / 2 if not door else dw
        c = u + dx + q * lw / 2
        for e in (-1, 1):
            w.b('brz', (0.075, 0.055, zt - 0.05), (c + e * (lw / 2 - 0.045), y - 0.02, zt / 2), 0.008)
        for zz, hh in ((0.16, 0.26), (zt - 0.09, 0.10), (1.02, 0.05)):
            w.b('brz', (lw - 0.1, 0.055, hh), (c, y - 0.02, zz), 0.008)
        w.b('glz', (lw - 0.12, 0.012, zt - 0.3), (c, y - 0.02, zt / 2 + 0.05), 0)
        hx = c + (-(door or -q)) * (lw / 2 - 0.13)
        w.put(pipe(M, 'steel', [(hx, y - 0.13, 0.85), (hx, y - 0.13, 1.45)], 0.015))
        for zz in (0.92, 1.38):
            w.put(pipe(M, 'steel', [(hx, y - 0.13, zz), (hx, y - 0.03, zz)], 0.009))
    w.b('glz', (dw, 0.012, z1 - zt), (u + dx, y, (z1 + zt) / 2), 0)
    w.b('plinth', (dw + 0.1, 0.5, 0.035), (u + dx, y - 0.05, 0.0175), 0.008)
    # the room
    D = 3.6
    wall = {'cafe': 'plastg', 'clothes': 'plaster', 'books': 'slat', 'home': 'plaster', 'lobby': 'slat'}[kind]
    w.b('floorw', (wd + 0.9, D, 0.04), (u, y + D / 2, 0.02), 0)
    w.b(wall, (wd + 0.9, 0.06, z1), (u, y + D, z1 / 2), 0)
    w.b('plaster', (wd + 0.9, D, 0.06), (u, y + D / 2, z1 - 0.1), 0)
    for q in (-1, 1):
        w.b(wall, (0.06, D, z1), (u + q * (wd / 2 + 0.42), y + D / 2, z1 / 2), 0)
    for k in range(3):                                   # hanging lamps in the window, light panels behind
        x = u + (k - 1) * wd * 0.3
        w.put(pipe(M, 'black', [(x, y + 0.95, z1 - 0.12), (x, y + 0.95, 2.62)], 0.006))
        w.put(turned(M, 'brz', [(0.02, 0.24), (0.05, 0.22), (0.07, 0.15), (0.17, 0.02), (0.18, 0), (0.165, 0.0), (0.06, 0.14), (0.0, 0.16)], (x, y + 0.95, 2.42), segs=24))
        w.put(turned(M, 'shoplight', [(0, 0), (0.045, 0.01), (0.06, 0.05), (0.045, 0.10), (0, 0.12)], (x, y + 0.95, 2.44), segs=16))
        w.b('shoplight', (0.9, 0.16, 0.03), (x, y + 2.5, z1 - 0.15), 0)
    b = y + D
    if kind == 'cafe':
        furnish(w, u + 0.1, b - 1.15, 0.04, 'ap_cafe', 0, 26000)
    elif kind == 'clothes':
        furnish(w, u - 0.55, y + 1.0, 0.04, 'ml_forms', 0, 11000)
        furnish(w, u - 0.95, b - 0.5, 0.04, 'ml_rack1', 0, 8000)
        furnish(w, u + 0.95, b - 0.5, 0.04, 'ml_rack2', 0, 8000)
    elif kind == 'books':
        furnish(w, u + 0.5, y + 1.15, 0.04, 'ml_bookt', 0, 12000)
        furnish(w, u, b - 0.62, 0.04, 'ml_bookwall', 0, 14000)
    elif kind == 'home':
        furnish(w, u - 0.6, y + 1.2, 0.04, 'ml_bags', 0, 12000)
        furnish(w, u, b - 0.35, 0.04, 'ml_home', 0, 11000)
    else:
        furnish(w, u, b - 0.6, 0.04, 'ml_till', 0, 9000)


def awning(w, u, wd, z, drop=1.0, out=1.45):
    """green canvas on a welded frame: sagging between the bars, a loose valance, the frame seen from under it"""
    M = w.M
    n, k = 26, 8
    rg = []
    for i in range(k + 1):
        t = i / k
        row = []
        for j in range(n + 1):
            x = (j / n - 0.5) * wd
            bay = math.sin(math.pi * ((j / n * 3) % 1.0))
            sag = 0.030 * bay * math.sin(math.pi * t) + 0.012 * math.sin(j * 1.7 + i) * math.sin(math.pi * t)
            row.append((u + x, -0.04 - out * t, z - drop * t - sag))
        rg.append(row)
    for i in range(1, 4):                                # the valance hangs and ripples
        t = i / 3
        rg.append([(u + (j / n - 0.5) * wd, -0.04 - out - 0.012 - 0.022 * t * math.sin(j * 1.15) - 0.01 * t, z - drop - 0.27 * t - 0.012 * t * math.sin(j * 1.15 + 1)) for j in range(n + 1)])
    o = C.loft('awn', rg, M['canvas'], closed=False, uv=0.5)
    C.solidify(o, 0.008, 0)
    w.put(o)
    pi = lambda p, r=0.016: w.put(pipe(M, 'galv', p, r))
    for q in range(4):
        x = u + (q / 3 - 0.5) * (wd - 0.08)
        pi([(x, -0.02, z - 0.05), (x, -0.04 - out + 0.02, z - drop - 0.035), (x, -0.02, z - drop - 0.035)])
        pi([(x, -0.02, z - drop * 0.62), (x, -0.04 - out * 0.55, z - drop * 0.55 - 0.05)], 0.011)
    for y, zz in ((-0.03, z - 0.05), (-0.02 - out, z - drop - 0.035), (-0.03, z - drop - 0.035)):
        pi([(u - wd / 2 + 0.03, y, zz), (u + wd / 2 - 0.03, y, zz)])


def sconce(w, u, z, y=-0.02):
    M = w.M
    w.b('brz', (0.11, 0.03, 0.20), (u, y, z + 0.10), 0.008)
    w.put(pipe(M, 'brz', [(u, y, z + 0.13), (u, y - 0.10, z + 0.15), (u, y - 0.15, z + 0.12)], 0.013, True))
    w.put(turned(M, 'brz', [(0, 0.17), (0.05, 0.16), (0.062, 0.12), (0.066, 0.0), (0.058, 0.0), (0.05, 0.05), (0, 0.06)], (u, y - 0.15, z - 0.04), segs=20))
    w.put(turned(M, 'spot', [(0, 0.03), (0.052, 0.03), (0.05, 0.035), (0, 0.045)], (u, y - 0.15, z - 0.045), segs=16))


def column(w, u, cw, dp, G, n=4, m='col'):
    """a square column of big concrete blocks: a base, open joints with a shadow in them, worn arrises"""
    top = G - 0.42
    w.b('plinth', (cw + 0.07, dp + 0.035, 0.16), (u, dp / 2 - 0.02, 0.08), 0.02, own=True)
    h = (top - 0.16) / n
    for k in range(n):
        jx, jy = R.uniform(-.004, .004), R.uniform(-.004, .004)
        w.b(m, (cw, dp, h - 0.028), (u + jx, dp / 2 + jy, 0.16 + h * (k + 0.5)), 0.022, own=True)
    w.b('dark', (cw - 0.09, dp - 0.09, top - 0.2), (u, dp / 2, top / 2 + 0.08), 0)


def lintel(w, L, G, us, dp=1.1, m='col'):
    """the beam over the columns, in blocks jointed above them, and the ledge under the second floor"""
    xs = [-L / 2] + us[1:-1] + [L / 2]
    for a, b in zip(xs, xs[1:]):
        w.b(m, (b - a - 0.024, dp, 0.40), ((a + b) / 2, dp / 2, G - 0.21), 0.018, own=True)
    w.b('dark', (L - 0.1, dp - 0.1, 0.36), (0, dp / 2, G - 0.21), 0)
    n = round(L / 2.4)
    for k in range(n):
        x = -L / 2 + L * (k + .5) / n
        w.b(m, (L / n - 0.012, 0.62, 0.16), (x, 0.12, G + 0.08), 0.015, own=True)
        w.b(m, (L / n - 0.012, 0.42, 0.11), (x, 0.10, G + 0.215), 0.02, own=True)


def upper(w, us, cw, z0, n, fh, bal=True):
    """the floors above: piers over the columns, deep window bays in pairs, slab edges, balconies here and there"""
    L = us[-1] - us[0] + cw
    for f in range(n):
        z = z0 + f * fh
        fine = f < 3
        bv = 0.014 if fine else 0
        for u in us:
            w.b('col', (cw - 0.3, 0.75, fh - (0.02 if fine else 0)), (u, 0.45, z + fh / 2), bv, own=True)
        for i, (a, b) in enumerate(zip(us, us[1:])):
            c, ww = (a + b) / 2, b - a - cw + 0.3
            B = bal and (i * 7 + f * 3) % 5 in (0, 2)
            w.b('pale', (ww, 0.45, 0.42), (c, 0.55, z + fh - 0.21), bv, own=True)                      # the beam
            w.b('pale', (ww + 0.02, 0.60, 0.10), (c, 0.44, z + 0.05), bv, own=True)                    # the slab's edge
            if B:
                w.b('pale', (ww, 0.95, 0.14), (c, -0.20, z + 0.07), 0.012 if fine else 0, own=True)
                for zz in (1.08, 0.18):
                    w.b('brz', (ww, 0.045, 0.045), (c, -0.62, z + zz), 0.006 if fine else 0)
                nb = int(ww / 0.115)
                for k in range(nb + 1):
                    w.b('brz', (0.014, 0.014, 0.9), (c - ww / 2 + 0.02 + (ww - 0.04) * k / nb, -0.62, z + 0.63), 0)
                w.win(c, ww * 0.62, z + 0.14, 2.45, 0.78, fine, sash=False, sill=None)
                for q in (-1, 1):
                    w.b('col', (ww * 0.19, 0.3, 2.45), (c + q * ww * 0.405, 0.86, z + 0.14 + 1.225), bv, own=True)
                w.b('col', (ww, 0.3, fh - 0.42 - 2.59), (c, 0.86, z + 2.59 + (fh - 0.42 - 2.59) / 2), 0, own=True)
            else:
                w.b('col', (ww, 0.34, 0.74), (c, 0.66, z + 0.47), bv, own=True)                        # the apron under the windows
                gap = 0.34
                p = (ww - gap) / 2
                w.b('col', (gap, 0.4, fh - 1.26), (c, 0.64, z + 0.84 + (fh - 1.26) / 2), bv, own=True)
                for q in (-1, 1):
                    w.win(c + q * (p + gap) / 2, p, z + 0.91, fh - 1.33, 0.80, fine)
    return z0 + n * fh


def acbox(w, u, y, z):
    M = w.M
    w.b('galv', (1.1, 0.9, 1.05), (u, y, z + 0.62), 0.02)
    for k in range(9):
        w.b('dark', (0.98, 0.02, 0.05), (u, y - 0.455, z + 0.24 + k * 0.09), 0, tilt=RX(25))
    w.put(turned(M, 'dark', [(0.4, 0), (0.42, 0), (0.42, 0.08), (0.4, 0.08), (0.05, 0.03), (0.0, 0.03)], (u, y, z + 1.14), segs=24))
    for q in (-1, 1):
        w.b('galv', (0.1, 0.9, 0.1), (u + q * 0.45, y, z + 0.05), 0)


def rs_east():
    ST.by.clear()
    GOODS.clear()
    R.seed(5)
    M, P = F.Lazy(), []
    G, cw, dp, fh, nf = 5.2, 1.45, 1.1, 3.55, 7
    X0, X1, Y0, Y1 = 10.4, 28.4, -15.0, 11.0             # bx, by
    f = W(M, P, (X0, (Y0 + Y1) / 2, 0), -90)             # the street front
    s = W(M, P, ((X0 + X1) / 2, Y0, 0), 0)               # Flagler's side
    n = W(M, P, ((X0 + X1) / 2, Y1, 0), 180)
    b = W(M, P, (X1, (Y0 + Y1) / 2, 0), 90)
    L, D = Y1 - Y0, X1 - X0
    us = [-L / 2 + cw / 2 + (L - cw) * k / 5 for k in range(6)]
    vs = [-D / 2 + cw / 2 + (D - cw) * k / 3 for k in range(4)]
    kinds = ['books', 'cafe', 'lobby', 'clothes', 'home']
    for i, u in enumerate(us):                           # the corner ones are square: the side streets see the same column
        column(f, u, cw, cw if i in (0, 5) else dp, G)
        sconce(f, u, 3.55)
    lintel(f, L, G, us)
    for (a, c), k in zip(zip(us, us[1:]), kinds):
        m, wd = (a + c) / 2, c - a - cw
        shop(f, m, wd, dp - 0.12, G, k)
        if k == 'lobby':                                 # the building's own door: a flat metal canopy and its name
            f.b('brz', (wd + 0.7, 1.7, 0.14), (m, -0.85, 3.42), 0.015)
            f.b('shoplight', (wd - 0.4, 0.12, 0.02), (m, -0.95, 3.345), 0)
            for q in (-1, 1):
                f.put(pipe(M, 'brz', [(m + q * 1.6, -1.5, 3.48), (m + q * 1.6, 0.0, 4.55)], 0.018))
            f.put(letters('THE MERIDIAN', 0.27, M['letters'], (m, -1.72, 3.66), depth=0.02, bevel=0.004, spacing=1.12))
        else:
            awning(f, m, wd + 0.34, 4.32)
    for i, t in enumerate(('PAGE & SPINE', 'HARBOR COFFEE', None, 'NORTHSIDE', 'ELM & HOME')):
        if t:                                            # each shop's name in bronze on the beam over its awning
            f.put(letters(t, 0.21, M['brz'], ((us[i] + us[i + 1]) / 2, -0.012, G - 0.21), depth=0.014, bevel=0.003, spacing=1.12))
    f.b('brz', (0.05, 0.86, 0.50), (us[2], -0.62, 2.95), 0.01)     # the coffee shop's blade sign
    f.put(pipe(M, 'brz', [(us[2], 0, 3.26), (us[2], -1.06, 3.26)], 0.016))
    for q in (-1, 1):
        f.put(at(letters('COFFEE', 0.17, M['letters'], (0, 0, 0), depth=0.008, bevel=0.002, spacing=1.05), (us[2] + q * 0.032, -0.62, 2.95), RZ(q * 90)))
    for w, vv in ((s, vs), (n, vs)):
        for u in (vv[1:] if w is s else vv[:-1]):
            column(w, u, cw, dp, G)
        lintel(w, D, G, vv)
        for a, c in zip(vv, vv[1:]):
            m, wd = (a + c) / 2, c - a - cw
            w.b('plinth', (wd, 0.3, 0.5), (m, dp - 0.1, 0.25), 0.015, own=True)
            for q in range(3):
                w.win(m + (q - 1) * wd / 3, wd / 3, 0.5, 2.5, dp - 0.1, True, sash=False, sill=None, lit=0.8)
                w.win(m + (q - 1) * wd / 3, wd / 3, 3.0, 1.75, dp - 0.1, True, sash=False, sill=None, lit=0.8)
        for u in vv[1:3]:
            sconce(w, u, 3.55)
    z = G + 0.27
    top = upper(f, us, cw, z, nf, fh)
    upper(s, vs, cw, z, nf, fh)
    upper(n, vs, cw, z, nf, fh, bal=False)
    b.b('cast', (L - 0.4, 0.3, top), (0, 0.3, top / 2), 0, own=True)
    for w, LL in ((f, L), (s, D), (n, D), (b, L)):       # cornice and parapet
        k = round(LL / 2.4)
        for i in range(k):
            x = -LL / 2 + LL * (i + .5) / k
            w.b('pale', (LL / k - 0.01, 0.75, 0.28), (x, 0.16, top + 0.14), 0.02, own=True)
            w.b('pale', (LL / k - 0.01, 0.95, 0.14), (x, 0.13, top + 0.35), 0.02, own=True)
            w.b('col', (LL / k - 0.01, 0.35, 0.85), (x, 0.30, top + 0.84), 0.01, own=True)
            w.b('pale', (LL / k - 0.01, 0.48, 0.10), (x, 0.30, top + 1.31), 0.01, own=True)
    f.b('roofg', (L - 0.6, D - 0.6, 0.1), (0, D / 2, top + 0.4), 0)
    f.b('plaster', (5.0, 4.0, 3.0), (3, 11, top + 1.9), 0.02)
    f.b('roofg', (5.3, 4.3, 0.2), (3, 11, top + 3.5), 0.02)
    for x, y in ((-8, 6), (-6.4, 6), (-8, 8.5), (9, 7)):
        acbox(f, x, y, top + 0.45)
    goods()
    P = K.bake(P + ST.build(M))
    return P, 'the Meridian: five shops under green awnings, flats above', {'origin': (0, 0, 0)}


def rs_west():
    """the street front of his own tower: three storeys of stone and bronze round the garage door"""
    ST.by.clear()
    R.seed(9)
    M, P = F.Lazy(), []
    G, TOP = 5.0, 10.95
    L = 22.0
    w = W(M, P, (-10.0, 0, 0), 90)
    O = 0.98                                             # how far it stands out from the tower's old wall
    w.T = w.T @ Matrix.Translation(Vector((0, -O, 0)))
    w.loc = (-10.0 + O, 0, 0)
    us = [-10.35, -6.75, -2.85, 2.85, 6.75, 10.35]
    cw = [1.3, 1.1, 1.3, 1.3, 1.1, 1.3]
    for u, c in zip(us, cw):
        column(w, u, c, O - 0.02, G, 4, 'cast')
        sconce(w, u, 3.4)
    lintel(w, L, G, us, O - 0.02, 'cast')
    for i in (0, 1, 3, 4):                               # the lobby's windows: slatted oak, light from below and plants behind the glass
        a, b = us[i] + cw[i] / 2, us[i + 1] - cw[i + 1] / 2
        m, wd, y = (a + b) / 2, b - a, 0.42
        w.b('plinth', (wd, 0.34, 0.42), (m, y + 0.05, 0.21), 0.012, own=True)
        for k in range(3):
            w.b('brz', (0.06, 0.12, 4.15), (m + (k - 1) * (wd - 0.06) / 2, y, 2.5), 0.008)
        for zz in (0.45, 3.0, 4.55):
            w.b('brz', (wd, 0.12, 0.06), (m, y, zz), 0.008)
        w.b('glz', (wd, 0.012, 4.1), (m, y, 2.5), 0)
        w.b('black', (wd, 0.02, 4.5), (m, O - 0.03, 2.3), 0)
        for k in range(int(wd / 0.085)):
            w.b('slat', (0.045, 0.06, 4.3), (m - wd / 2 + 0.045 + k * 0.085, O - 0.07, 2.5), 0.004)
        w.b('shoplight', (wd - 0.1, 0.05, 0.03), (m, O - 0.12, 0.45), 0)
        w.b('shoplight', (wd - 0.1, 0.05, 0.03), (m, O - 0.12, 4.5), 0)
        for q in (-1, 1):
            for o in F.planter(M, (0, 0, 0), 0.17, 0.42, seed=i * 3 + q, m='black', tall=0.8):
                w.put(at(o, (m + q * wd * 0.27, 0.72, 0.42)))
    # the garage: a stone reveal, the shutter's slats in their guides, lights, a warning lamp, a sign
    gw, gh = us[3] - us[2] - 1.3, 3.55
    w.b('cast', (gw, 0.5, G - 0.42 - gh), (0, 0.55, gh + (G - 0.42 - gh) / 2), 0.015, own=True)
    for k in range(int(gh / 0.105)):
        z = 0.06 + k * 0.105
        w.b('shutter', (gw - 0.12, 0.03, 0.098), (0, 0.80, z + 0.05), 0.012, tilt=RX(-7))
    w.b('dark', (gw, 0.03, gh), (0, 0.9, gh / 2), 0)
    for q in (-1, 1):
        w.b('galv', (0.11, 0.16, gh), (q * (gw / 2 - 0.04), 0.76, gh / 2), 0.008)
        w.b('yellow', (0.10, 0.10, 1.0), (q * (gw / 2 - 0.10), 0.12, 0.5), 0.03)
        for k in range(4):
            w.b('black', (0.104, 0.104, 0.11), (q * (gw / 2 - 0.10), 0.12, 0.13 + k * 0.25), 0.03)
    w.b('galv', (gw, 0.2, 0.09), (0, 0.76, 0.045), 0.012)
    w.b('shoplight', (gw * 0.7, 0.10, 0.03), (0, 0.55, gh - 0.02), 0)
    w.put(letters('PENTHOUSE GARAGE', 0.23, M['letters'], (0, 0.27, gh + 0.32), depth=0.018, bevel=0.003, spacing=1.1))
    w.put(turned(M, 'redglass', [(0, 0), (0.05, 0), (0.055, 0.03), (0.045, 0.09), (0, 0.11)], (gw / 2 - 0.25, 0.42, gh + 0.32), segs=18))
    w.b('black', (0.16, 0.05, 0.24), (us[3] - 0.2, -0.03, 1.25), 0.012)   # the keypad by the door
    w.b('galv', (0.11, 0.02, 0.12), (us[3] - 0.2, -0.06, 1.23), 0.004)
    # two floors of tall glazing between bronze fins
    z0 = G + 0.27
    H = TOP - z0 - 0.55
    for i, (a, b) in enumerate(zip(us, us[1:])):
        c, ww = (a + b) / 2, b - a
        n = max(2, round(ww / 1.3))
        for k in range(n):
            x = a + ww * (k + .5) / n
            for zz, hh in ((z0 + 0.12, 2.3), (z0 + 2.72, H - 2.72)):
                w.win(x, ww / n - 0.06, zz, hh, 0.72, True, sash=False, sill=None, lit=0.5)
            w.b('brz', (0.07, 0.5, H), (a + ww * k / n, 0.48, z0 + H / 2), 0.008)
        w.b('cast', (ww, 0.42, 0.34), (c, 0.68, z0 + 2.56), 0.012, own=True)
    for u, c in zip(us, cw):
        for k in range(2):
            w.b('cast', (c - 0.25, 0.72, H / 2 - 0.02), (u, 0.52, z0 + H * (k + .5) / 2), 0.016, own=True)
    for k in range(9):
        x = -L / 2 + L * (k + .5) / 9
        w.b('cast', (L / 9 - 0.012, 1.05, 0.34), (x, 0.42, TOP - 0.40), 0.02, own=True)
        w.b('cast', (L / 9 - 0.012, 1.2, 0.16), (x, 0.40, TOP - 0.14), 0.02, own=True)
        w.b('cast', (L / 9 - 0.012, 0.85, 0.08), (x, 0.52, TOP - 0.02), 0.01, own=True)
    P = K.bake(P + ST.build(M))
    return P, "the street front of his tower, round the garage", {'origin': (0, 0, 0)}


# ---------------------------------------------------------------------------------------------- what stands on the pavement
def flute(r, n, d, z, seg=4, turn=0):
    """a fluted ring: n hollows, d deep"""
    k = n * seg
    return [((r - d * abs(math.sin(math.pi * n * i / k)) ** .7) * math.cos(TAU * i / k + turn), (r - d * abs(math.sin(math.pi * n * i / k)) ** .7) * math.sin(TAU * i / k + turn), z) for i in range(k)]


def rs_lamp():
    """a cast-iron post: a bell base with raised leaves, a fluted shaft, two scrolled arms with hanging globes"""
    M, P = F.Lazy(), []
    prof = [(.285, 0, 0), (.285, .05, 0), (.27, .065, 0), (.27, .15, 0), (.255, .17, 0), (.245, .20, .02), (.21, .32, .024), (.165, .46, .024), (.13, .60, .02), (.118, .72, .012), (.115, .76, 0), (.135, .78, 0),
            (.14, .81, 0), (.135, .84, 0), (.105, .86, 0), (.10, .90, .012), (.092, 1.2, .012), (.074, 3.0, .010), (.062, 4.05, .008), (.062, 4.10, 0), (.085, 4.12, 0), (.09, 4.15, 0), (.085, 4.18, 0), (.06, 4.20, 0),
            (.055, 4.26, 0), (.07, 4.36, 0), (.082, 4.44, 0), (.07, 4.52, 0), (.045, 4.58, 0), (.04, 4.95, 0), (.055, 4.98, 0), (.05, 5.03, 0), (.028, 5.06, 0), (.036, 5.13, 0), (.02, 5.22, 0), (.004, 5.34, 0)]
    P.append(C.loft('post', [flute(r, 12, d, z) for r, z, d in prof], M['iron'], cap_start=True, cap_end=True, uv='cyl'))
    for k in range(8):                                   # raised leaves round the bell
        a = TAU * k / 8
        o = C.loft('acan', [[(u * .035 * s, -(.262 - .19 * t ** 1.2) - .012 * math.sin(math.pi * t), .19 + .40 * t) for u in (-1, -.5, 0, .5, 1)] for t, s in ((0, .9), (.25, 1.25), (.5, 1.1), (.75, .7), (1, .15))], M['iron'], closed=False)
        C.solidify(o, 0.014, 0)
        P.append(at(o, (0, 0, 0), RZ(math.degrees(a))))
    for q in (-1, 1):
        P.append(C.tube('arm', [(0, 0, 4.42), (q * .16, 0, 4.66), (q * .40, 0, 4.80), (q * .60, 0, 4.72), (q * .64, 0, 4.56)], 0.020, M['iron'], res=10, bevel_res=3))
        P.append(C.tube('scr', [(q * .05, 0, 4.30), (q * .20, 0, 4.40), (q * .34, 0, 4.58), (q * .30, 0, 4.70), (q * .22, 0, 4.66), (q * .24, 0, 4.60)], 0.012, M['iron'], res=8, bevel_res=2))
        P.append(C.tube('scr2', [(q * .40, 0, 4.80), (q * .52, 0, 4.92), (q * .62, 0, 4.86), (q * .58, 0, 4.79)], 0.010, M['iron'], res=8, bevel_res=2))
        x = q * .64
        P.append(C.loft('hood', [flute(r, 12, d, z) for r, z, d in ((.02, 4.56, 0), (.05, 4.55, 0), (.055, 4.50, 0), (.05, 4.47, 0), (.12, 4.43, .006), (.175, 4.36, .008), (.185, 4.33, 0), (.18, 4.315, 0), (.15, 4.315, 0))], M['iron'], cap_start=True, uv='cyl'))
        P[-1] = at(P[-1], (x, 0, 0))
        P.append(turned(M, 'lampglass', [(.145, 4.33), (.165, 4.24), (.168, 4.16), (.15, 4.06), (.11, 3.97), (.055, 3.92), (0, 3.91)], (x, 0, 0), segs=28))
        P.append(turned(M, 'iron', [(0, 3.92), (.03, 3.915), (.028, 3.89), (.012, 3.875), (.018, 3.85), (0, 3.82)], (x, 0, 0), segs=14))
        for k in range(4):
            a = TAU * k / 4 + .4
            P.append(C.tube('rib', [(x + r * math.cos(a), r * math.sin(a), z) for r, z in ((.172, 4.32), (.172, 4.2), (.155, 4.06), (.10, 3.95), (.03, 3.915))], 0.006, M['iron'], res=4, bevel_res=1))
    P.append(C.rbox('door', (.13, .02, .22), (0, -.215, .33), M['iron'], bev=.008))
    P = K.bake(P)
    return P, 'cast-iron street lamp with two globes', {'origin': (0, 0, 0)}


LEAVES = [(1714, 12, 1768, 170), (1776, 12, 1848, 166), (1858, 16, 1910, 154), (1924, 24, 1980, 154), (1998, 12, 2050, 176), (1714, 268, 1784, 412), (1798, 246, 1856, 420), (1884, 258, 1944, 414)]
LEAVES = [((a - 1707) / 420, 1 - (d - 3) / 420, (c - 1707) / 420, 1 - (b - 3) / 420) for a, b, c, d in LEAVES]


class Leafage:
    def __init__(s):
        s.v, s.f, s.u = [], [], []

    def leaf(s, p, d, up, l, cup=.22, r=random):
        """one scanned leaf from its stalk p along d: folded on its midrib, tip drooping"""
        d = d.normalized()
        sd = d.cross(up)
        if sd.length < 1e-3:
            sd = d.cross(Vector((1, 0, 0)))
        sd.normalize()
        n = sd.cross(d)
        a, b, c, e = LEAVES[r.randrange(8)]
        w = l * (c - a) / (e - b) * .5
        k = len(s.v)
        for t, dr in ((0, 0), (.55, .03), (1, -.12)):
            q = p + d * l * t + n * l * dr
            s.v += [q - sd * w + n * w * cup, q, q + sd * w + n * w * cup]
            s.u += [(a, b + (e - b) * t), ((a + c) / 2, b + (e - b) * t), (c, b + (e - b) * t)]
        for i in (0, 3):
            for j in (0, 1):
                s.f.append((k + i + j, k + i + j + 1, k + i + j + 4, k + i + j + 3))

    def build(s, mat, ctr=None):
        me = bpy.data.meshes.new('leaves')
        me.from_pydata([tuple(q) for q in s.v], [], s.f)
        me.materials.append(mat)
        ul = me.uv_layers.new(name='UVMap').data
        for lp in me.loops:
            ul[lp.index].uv = s.u[lp.vertex_index]
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
        me.update()
        return C.link(bpy.data.objects.new('leaves', me))


def crown(M, P, r, base, top, rad, count, l0, thick=.05, lod=False):
    """a small street tree: trunks that fork five times, twigs, and scanned leaves on the twigs"""
    L = Leafage()
    tips = []

    def grow(p, d, l, th, dep):
        pts = [p]
        q = p
        for i in range(3):
            d = (d + Vector((r.gauss(0, .13), r.gauss(0, .13), r.gauss(.03, .06)))).normalized()
            q = q + d * l / 3
            pts.append(q)
        if th > .004 and not (lod and dep < 2):
            o = C.tube('br', [tuple(x) for x in pts], th, M['bark'], res=3, bevel_res=2 if dep > 2 else 1 if dep > 1 else 0, taper=[1, .68])
            P.append(o)
        if dep <= 1:
            tips.extend([(pts[k], (pts[k] - pts[k - 1]).normalized()) for k in (1, 2, 3)])
        if dep == 0:
            return
        for k in range(3 if dep > 1 else 3):
            a = TAU * (k + r.random() * .6) / 3
            s = d.orthogonal().normalized()
            t = d.cross(s)
            e = (d * .82 + (s * math.cos(a) + t * math.sin(a)) * (r.uniform(.10, .22) if k == 1 else r.uniform(.45, .85))).normalized()
            grow(pts[-1] if k else pts[2], e, l * r.uniform(.66, .84), th * .62, dep - 1)
    for k in range(3):
        a = TAU * k / 3 + .4
        grow(Vector((.05 * math.cos(a), .05 * math.sin(a), base)), Vector((.22 * math.cos(a), .22 * math.sin(a), 1)).normalized(), .74, thick, 4)
    for i in range(count):
        p, d = tips[r.randrange(len(tips))]
        out = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(.15, .7))).normalized()
        q = p + Vector((r.gauss(0, .05), r.gauss(0, .05), r.gauss(0, .05)))
        L.leaf(q, (d * .5 + out).normalized(), Vector((r.gauss(0, .3), r.gauss(0, .3), 1)).normalized(), l0 * r.uniform(.7, 1.25), r=r)
    P.append(L.build(M['leaves']))


def bromeliad(M, P, loc, s, r, n=13):
    """a rosette of arching strap leaves, green outside, burning orange and yellow at the heart"""
    for ring, (cnt, l, up, mat) in enumerate(((n, .40, .45, 'bro'), (n - 3, .25, .95, 'broo'), (5, .17, 1.9, 'broy'))):
        for k in range(cnt):
            a = TAU * (k + r.random() * .5) / cnt + ring
            ll = l * s * r.uniform(.8, 1.15)
            rg = []
            for i in range(5):
                t = i / 4
                d = ll * t * (1 / (1 + up * .7))
                z = ll * (t * up * .62 - .55 * t * t * (1 - .25 * ring))
                w = .019 * s * math.sin(math.pi * min(1, .28 + .72 * t)) + .001
                rg.append([(d * math.cos(a) - u * w * math.sin(a), d * math.sin(a) + u * w * math.cos(a), z + abs(u) * w * .5) for u in (-1, 0, 1)])
            o = C.loft('b', rg, M[mat], closed=False)
            o.data.transform(Matrix.Translation(Vector(loc)))
            P.append(o)


def rs_planter(lod=False):
    M, P, r = F.Lazy(), [], random.Random(21)
    prof = [(.46, 0, 0), (.50, .02, .0), (.52, .05, .03), (.60, .25, .05), (.68, .48, .055), (.74, .70, .05), (.765, .78, .035), (.775, .82, .02), (.77, .85, .015), (.74, .86, .01), (.71, .85, 0), (.69, .80, 0), (.68, .72, 0)]
    P.append(C.loft('pot', [flute(R_, 20, d, z, 3 if lod else 6) for R_, z, d in prof], M['pot'], cap_start=True, uv=1.3))
    o = C.grid('soil', 1.38, 1.38, 14, 14, .75, mat=M['earth'])
    for v in o.data.vertices:
        d = math.hypot(v.co.x, v.co.y)
        if d > .69:
            v.co.x *= .69 / d
            v.co.y *= .69 / d
        v.co.z += .06 * (1 - min(1, d / .69)) + r.uniform(-.012, .012)
    C.uv_box(o, .5)
    P.append(o)
    crown(M, P, r, .74, 3.6, 1.2, 1500 if lod else 7600, .20 if lod else .094, .045, lod)
    for k in range(9 if lod else 19):
        a, d = TAU * k * .618, .24 + .36 * math.sqrt((k + .5) / 19)
        bromeliad(M, P, (d * math.cos(a), d * math.sin(a), .79), r.uniform(.9, 1.25), r, 7 if lod else 13)
    P = K.bake(P)
    return P, 'a big ribbed planter with a leafy tree and bromeliads', {'origin': (0, 0, 0)}


def rs_scooter():
    M, P = F.Lazy(), []
    b = lambda m, s, l, bv=.006: P.append(C.rbox('b', s, l, M[m], bev=bv))
    tl = lambda pts, r_, m='black', sm=False: P.append(pipe(M, m, pts, r_, sm))
    b('black', (.62, .165, .075), (-.05, 0, .145), .028)
    b('tyre', (.56, .15, .008), (-.05, 0, .186), .003)
    for s in (-1, 1):
        b('lime', (.56, .012, .035), (-.05, s * .084, .145), .005)
    for x in (.50, -.46):
        P.append(at(C.lathe('t', [(.052, -.028), (.098, -.026), (.112, -.012), (.115, 0), (.112, .012), (.098, .026), (.052, .028), (.052, -.028)], 32, M['tyre'], cap=False), (x, 0, .115), RX(90)))
        P.append(at(C.lathe('h', [(0, -.034), (.045, -.034), (.055, -.02), (.055, .02), (.045, .034), (0, .034)], 24, M['galv']), (x, 0, .115), RX(90)))
    tl([(.27, 0, .16), (.38, 0, .28), (.45, 0, .30)], .032, 'black', True)
    for s in (-1, 1):
        tl([(.50, s * .042, .115), (.475, s * .042, .24), (.44, s * .02, .31)], .011)
    tl([(.455, 0, .27), (.345, 0, 1.02)], .029, 'lime')
    tl([(.352, 0, .97), (.33, 0, 1.12)], .021)
    tl([(.335, -.24, 1.10), (.33, -.1, 1.125), (.33, .1, 1.125), (.335, .24, 1.10)], .013, 'black', True)
    for s in (-1, 1):
        tl([(.335, s * .14, 1.113), (.335, s * .25, 1.10)], .019, 'tyre')
        tl([(.365, s * .10, 1.115), (.385, s * .19, 1.09)], .006, 'galv')
    b('black', (.07, .13, .075), (.365, 0, 1.06), .018)
    b('spot', (.012, .05, .025), (.404, 0, 1.06), .004)
    P.append(C.tube('fen', [(-.60, 0, .20), (-.54, 0, .255), (-.46, 0, .27), (-.36, 0, .22)], .020, M['black'], res=6, bevel_res=2))
    b('redglass', (.012, .05, .02), (-.61, 0, .21), .003)
    tl([(-.12, .07, .12), (-.17, .19, .012)], .008, 'galv')
    P = K.bake([at(o, (0, 0, 0)) for o in P])
    at(P[0], (0, 0, 0), RX(7))
    return P, 'an electric scooter on its stand', {'origin': (0, 0, 0)}


def rs_litter():
    """nine metres of what the wind leaves along a kerb: dead leaves curled up, a few receipts, a cup and its lid, cigarette ends"""
    M, P, r = F.Lazy(), [], random.Random(8)
    L = Leafage()
    for i in range(430):
        x = r.uniform(-4.5, 4.5)
        y = r.choice([abs(r.gauss(0, .10)), abs(r.gauss(0, .10)), r.uniform(0, 1.7), abs(r.gauss(0, .5))])
        if math.sin(x * 1.7) + math.sin(x * .73 + 1) < -.5 and r.random() < .7:
            continue
        a = r.random() * TAU
        L.leaf(Vector((x, y, .006 + r.random() * .012)), Vector((math.cos(a), math.sin(a), r.uniform(-.05, .28))), Vector((r.gauss(0, .3), r.gauss(0, .3), 1)).normalized(), r.uniform(.035, .085), r.uniform(.1, .7), r)
    P.append(L.build(M['dead']))
    for i in range(5):
        x, y = r.uniform(-4, 4), r.uniform(.02, .9)
        o = C.grid('pp', .07, r.uniform(.09, .2), 5, 5, 0, mat=M['paper'])
        for v in o.data.vertices:
            v.co.z = .012 + .012 * math.sin(v.co.x * 60 + i) * math.sin(v.co.y * 40)
        C.solidify(o, .001)
        P.append(at(o, (x, y, 0), RZ(r.uniform(0, 360))))
    for i in range(16):
        x, y = r.uniform(-4.4, 4.4), abs(r.gauss(0, .3))
        P.append(at(C.rbox('cig', (.022, .007, .007), (0, 0, .004), M['paper'], bev=.002, segs=1), (x, y, 0), RZ(r.uniform(0, 180))))
    P.append(at(C.lathe('cup', [(.030, 0), (.043, .11), (.046, .112), (.043, .115), (.040, .108), (.028, .004), (0, .004)], 24, M['paper']), (2.1, .16, .04), RZ(35) @ RX(88)))
    P = K.bake(P)
    return P, 'leaves and litter along a kerb', {'origin': (0, 0, 0)}


def scan(m, tris, only=None, turn=0, desc='', tag=None):
    def make():
        o = slim(bring(f'{PHM}{m}/{m}.gltf', only), tris)
        for i, mt in enumerate(o.data.materials):
            mt.name = f'rs_{m}' + (f'_{i}' if i else '')
            mt.use_backface_culling = True
        bb = [Vector(c) for c in o.bound_box]
        at(o, (-(bb[0].x + bb[6].x) / 2, -(bb[0].y + bb[6].y) / 2, -bb[0].z))
        at(o, (0, 0, 0), RZ(turn))
        o = K.bake([o])[0]
        return [o], desc or m, {'origin': (0, 0, 0)}
    return make


def rs_van():
    import rs_van as V
    return K.bake(V.build()), 'a parked blue delivery van', {'origin': (0, 0, 0)}


B = {'rs_van': rs_van, 'rs_east': rs_east, 'rs_west': rs_west, 'rs_lamp': rs_lamp, 'rs_planter': rs_planter, 'rs_scooter': rs_scooter, 'rs_litter': rs_litter,
     'rs_hydrant': scan('fire_hydrant', 9000, ['fire_hydrant_aged', 'fire_hydrant_cap_01_aged', 'fire_hydrant_cap_02_aged', 'fire_hydrant_cap_03_aged'], desc='fire hydrant (Poly Haven scan)'),
     'rs_ubox': scan('utility_box_01', 5000, desc='street cabinet (Poly Haven scan)'),
     'rs_manhole': scan('water_manhole_cover', 3000, desc='manhole cover (Poly Haven scan)'),
     'rs_bin': scan('metal_trash_can', 7000, desc='dented bins (Poly Haven scan)')}


def shoot(ob, name, views):
    """quick look under a sky: [(camera, target, lens)]"""
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples, sc.cycles.use_denoising = 14, True
    sc.cycles.max_bounces, sc.cycles.transparent_max_bounces = 4, 12
    sc.render.threads_mode, sc.render.threads = 'FIXED', 2
    sc.render.resolution_x, sc.render.resolution_y = 800, 520
    sc.view_settings.view_transform = 'AgX'
    w = bpy.data.worlds.new('s')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (.62, .70, .82, 1)
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = .7
    sc.world = w
    ld = bpy.data.lights.new('sun', 'SUN')
    ld.energy, ld.angle = 3.2, .02
    lo = C.link(bpy.data.objects.new('sun', ld))
    lo.rotation_euler = (math.radians(48), math.radians(-28), 0)
    g = C.grid('g', 200, 200, 1, 1, -.002, mat=flat('g', (.32, .30, .28), .9))
    for i, (p, t, lens) in enumerate(views):
        cd = bpy.data.cameras.new('c')
        cd.lens, cd.clip_end = lens, 500
        co = C.link(bpy.data.objects.new('c', cd))
        co.location = p
        co.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
        sc.camera = co
        sc.render.filepath = os.path.join(C.PREVIEW_DIR, f'bl-{name}{i or ""}.png')
        bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(g)
    bpy.data.objects.remove(lo)


VIEWS = {'rs_van': [((3.2, 5.6, 1.6), (0, .8, 1.25), 28), ((-4.6, -4.4, 1.7), (0, 0, 1.2), 28)], 'rs_east': [((3.5, -22, 1.8), (13, 0, 5), 24), ((4.6, 1.5, 1.7), (12, 6.3, 2.4), 24)], 'rs_west': [((1, -12, 1.8), (-9.5, 2, 4.2), 22)],
         'rs_lamp': [((2.6, -5.2, 1.7), (0, 0, 2.7), 32)], 'rs_planter': [((2.4, -4.6, 1.7), (0, 0, 1.7), 34)], 'rs_scooter': [((.9, -1.8, 1.1), (0, 0, .5), 40)], 'rs_litter': [((.5, -1.2, 1), (0, .4, 0), 35)]}

if __name__ == '__main__':
    want = [a for a in C.args() if a not in ('all', 'look')] or list(B)
    for nm in want:
        C.reset(); C.MATS.clear(); random.seed(nm)
        objs, desc, anchors = B[nm]()
        if 'look' in C.args():                           # only a picture
            shoot(objs[0], nm, VIEWS.get(nm, [((1.2, -2.2, 1.3), (0, 0, .4), 40)]))
            print('TRIS', nm, C.tri_count(objs[0]))
            continue
        C.finish(nm, objs, desc, anchors, lod_ratio=0.2, render=False, extra={'_keep_origin': True})
        if nm == 'rs_planter':                           # its far copy has fewer, bigger leaves: thinning a leaf by half leaves nothing
            C.reset(); C.MATS.clear()
            o = rs_planter(True)[0][0]
            C._scale_images(512, 256)
            C.export_glb(o, os.path.join(C.OUT_DIR, nm + '_lod.glb'), quality=75)
            print('LOD', C.tri_count(o))
