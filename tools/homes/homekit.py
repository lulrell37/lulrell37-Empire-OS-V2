"""Empire City suburb homes: the architectural kit (owner, 2026-12-18: the first homes "look like they are in a roblox game";
rule one is the highest quality of detail). Run inside Blender 4.2 headless through a design script (homes.py).

Builds on tools/interiors/common.py (beveled parts, CC0 photo materials, GLB + LOD export). Everything here is modelled, not
painted on: walls are hollow with real openings and deep reveals; windows have a frame, sashes, muntins, glass set back in
the wall, a sill with a drip and a casing; doors have raised panels, lites, a threshold and hardware; roofs have thickness,
fascia, soffits, rake boards, ridge caps, gutters and downspouts.

Conventions (as common.py): Blender Z-up, the house FRONT faces -Y (glTF +Z). Metres. Origin on the ground at the footprint's
centre. Materials the game recolours per lot are named paint_* (wall, trim, door, shutter, accent) and tint_roof; their maps
are near-white so the game's per-lot colour multiplies them (InstancedMesh instanceColor).
"""
import sys, os, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'interiors'))
import common as C
from common import *   # noqa
import bpy, bmesh
import numpy as np
from mathutils import Vector, Matrix

OUT_DIR = os.path.join(C.ROOT, 'assets', 'models', 'homes')
PREVIEW = os.path.join(C.ROOT, 'scratch', 'office-look3', 'out', 'homes')
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(PREVIEW, exist_ok=True)
C.OUT_DIR = OUT_DIR
C.CATALOG = os.path.join(OUT_DIR, 'catalog.json')
C.PREVIEW_DIR = PREVIEW
# owner, 2026-12-18 ("make everything look 4k"): the old 4.5 MB cap shrank house textures to 512 / 256 px; 16 MB keeps them at
# their full 1024 (HOME_MAX_MB to change)
C.MAX_BYTES = int(float(os.environ.get('HOME_MAX_MB', '16')) * 1024 * 1024)

WHITE = (0.93, 0.93, 0.92)


# ------------------------------------------------------------------------------------------------------------ materials
def mats():
    """The house material set. paint_* / tint_roof are recoloured per lot in the game."""
    M = {}
    M['stucco'] = pbr('paint_wall_stucco', asset='Plaster003', tint=WHITE, contrast=0.55, rough=0.9, rough_gain=1.0, normal=1.4)
    M['siding'] = pbr('paint_wall_siding', asset='WoodSiding009', tint=WHITE, contrast=0.5, rough=0.6, normal=1.2)
    M['board'] = pbr('paint_wall_board', asset='WoodSiding005', tint=WHITE, contrast=0.35, rough=0.6, normal=1.0)
    M['trim'] = pbr('paint_trim', color=WHITE, asset='Wood049', tint=WHITE, contrast=0.12, rough=0.42, normal=0.25)
    M['door'] = pbr('paint_door', color=WHITE, asset='Wood049', tint=WHITE, contrast=0.15, rough=0.32, normal=0.3, coat=0.4)
    M['shutter'] = pbr('paint_shutter', color=WHITE, asset='Wood049', tint=WHITE, contrast=0.12, rough=0.45, normal=0.3)
    M['accent'] = pbr('paint_accent', asset='Plaster003', tint=WHITE, contrast=0.4, rough=0.85, normal=1.0)
    M['shingle'] = pbr('tint_roof_shingle', asset='RoofingTiles003', tint=(0.8, 0.8, 0.8), contrast=1.1, rough=0.95, rough_gain=0.5, rough_bias=0.5, normal=1.6)
    M['clay'] = pbr('clay_tile', asset='RoofingTiles006', tint=(0.66, 0.33, 0.2), contrast=0.45, mix=0.8, rough=0.72, normal=0.35)
    M['claycap'] = pbr('clay_cap', color=(0.62, 0.27, 0.15), asset='RoofingTiles006', tint=(0.66, 0.31, 0.17), contrast=0.5, rough=0.7, normal=0.6)
    M['metalroof'] = pbr('tint_roof_metal', asset='CorrugatedSteel005', tint=(0.8, 0.8, 0.8), contrast=0.4, rough=0.38, metal=0.6, normal=0.6)
    M['brick'] = pbr('brick', asset='Bricks101', rough=0.85, normal=1.4)
    M['stone'] = pbr('stone', asset='Bricks102', rough=0.9, normal=1.6)
    M['concrete'] = pbr('concrete', asset='Concrete034', tint=(0.74, 0.73, 0.7), contrast=0.6, rough=0.85, normal=0.8)
    M['deck'] = pbr('deck', asset='Planks037A', rough=0.7, normal=1.0)
    M['wood'] = pbr('stained_wood', asset='Wood049', tint=(0.42, 0.26, 0.15), contrast=1.0, rough=0.45, normal=0.6, coat=0.3)
    M['glass'] = pbr('glass', color=(0.05, 0.065, 0.08), rough=0.03, metal=0.0, ior=1.5, rough_tex=False, normal_tex=False)
    M['frame_dark'] = pbr('frame_dark', color=(0.035, 0.035, 0.037), rough=0.35, metal=0.65, normal_tex=False, rough_tex=False)
    M['iron'] = pbr('iron', color=(0.03, 0.03, 0.03), asset='Metal032', tint=(0.05, 0.05, 0.05), rough=0.55, metal=0.8, normal=0.5)
    M['brass'] = pbr('brass', color=(0.75, 0.56, 0.3), rough=0.25, metal=1.0, normal_tex=False, rough_tex=False)
    M['gutter'] = M['trim']
    M['curtain'] = pbr('curtain', asset='Fabric026', tint=(0.86, 0.83, 0.77), contrast=0.6, rough=0.9, normal=0.6)
    M['interior'] = pbr('interior', color=(0.16, 0.15, 0.14), rough=0.9, normal_tex=False, rough_tex=False)
    M['lamp'] = pbr('lamp_glass', color=(1.0, 0.86, 0.6), rough=0.2, emit=(1.0, 0.8, 0.5), emit_strength=0.0, normal_tex=False, rough_tex=False)
    M['paver'] = pbr('paver', asset='PavingStones138', rough=0.85, normal=1.2)
    M['glassblock'] = pbr('glassblock', color=(0.55, 0.68, 0.72), rough=0.08, transmission=0.6, ior=1.5, rough_tex=False, normal_tex=False)
    return M


# ------------------------------------------------------------------------------------------------------------ geometry
def prism(name, outline, y0, y1, mat=None, uv=0.8):
    """Extrude a 2D outline in the X/Z plane [(x,z)...] (counter-clockwise seen from -Y) from y0 to y1."""
    bm = bmesh.new()
    vs = [bm.verts.new((x, y0, z)) for x, z in outline]
    f = bm.faces.new(vs)
    bmesh.ops.recalc_face_normals(bm, faces=[f])
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in [e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)]:
        v.co.y = y1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me))
    if mat:
        me.materials.append(mat)
    if uv:
        uv_box(ob, uv)
    return ob


def arch_outline(x0, x1, z0, zs, segs=16, kind='round'):
    """A door / window outline: rectangle x0..x1 from z0 to the spring line zs, topped by an arch."""
    w = x1 - x0
    xm = (x0 + x1) / 2
    pts = [(x0, z0), (x1, z0), (x1, zs)]
    if kind == 'round':
        r = w / 2
        for i in range(1, segs):
            a = math.pi * i / segs
            pts.append((xm + r * math.cos(a), zs + r * math.sin(a)))
    elif kind == 'circle':
        r = w / 2
        zc = (z0 + zs) / 2
        return [(xm + r * math.cos(2 * math.pi * i / 32), zc + r * math.sin(2 * math.pi * i / 32)) for i in range(32)]
    elif kind == 'segment':   # shallow segmental arch
        rise = w * 0.18
        r = (w * w / 4 + rise * rise) / (2 * rise)
        cz = zs + rise - r
        a0 = math.asin((w / 2) / r)
        for i in range(1, segs):
            a = -a0 + 2 * a0 * i / segs
            pts.append((xm + r * math.sin(-a), cz + r * math.cos(a)))
    pts.append((x0, zs))
    return pts


def cutter_box(x0, x1, y0, y1, z0, z1):
    return rbox('cut', (x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), bev=0, uv=0)


class Opening:
    """A hole in a wall. side: 'S' (front, -Y), 'N', 'E' (+X), 'W'. a0,a1 run along the wall (X for S/N, Y for E/W);
    z0,z1 bottom / top (z1 = spring line for arches)."""
    def __init__(self, side, a0, a1, z0, z1, arch=None):
        self.side, self.a0, self.a1, self.z0, self.z1, self.arch = side, a0, a1, z0, z1, arch

    @property
    def top(self):
        if self.arch == 'round':
            return self.z1 + (self.a1 - self.a0) / 2
        if self.arch == 'segment':
            return self.z1 + (self.a1 - self.a0) * 0.18
        return self.z1


def shell(name, x0, x1, y0, y1, z0, z1, mat, openings=(), t=0.24, uv=2.0, bev=0.02, base=None):
    """A hollow box of walls with the openings cut through (deep reveals come from the wall thickness)."""
    ob = rbox(name, (x1 - x0, y1 - y0, z1 - z0), ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), mat, bev=bev, segs=2, uv=0)
    cuts = [cutter_box(x0 + t, x1 - t, y0 + t, y1 - t, z0 - 1, z1 + 1)]
    for o in openings:
        if o.side in 'SN':
            yy = (y0 - 0.3, y0 + t + 0.3) if o.side == 'S' else (y1 - t - 0.3, y1 + 0.3)
            if o.arch:
                cuts.append(prism('cut', arch_outline(o.a0, o.a1, o.z0, o.z1, kind=o.arch), yy[0], yy[1], uv=0))
            else:
                cuts.append(cutter_box(o.a0, o.a1, yy[0], yy[1], o.z0, o.z1))
        else:
            xx = (x1 - t - 0.3, x1 + 0.3) if o.side == 'E' else (x0 - 0.3, x0 + t + 0.3)
            if o.arch:
                c = prism('cut', arch_outline(o.a0, o.a1, o.z0, o.z1, kind=o.arch), -0.5 * (xx[1] - xx[0]), 0.5 * (xx[1] - xx[0]), uv=0)
                c.rotation_euler = (0, 0, math.pi / 2)
                c.location = ((xx[0] + xx[1]) / 2, 0, 0)
                apply_xform(c)
                # after the turn the outline's x runs along -Y: mirror it back onto +Y
                c.data.transform(Matrix.Scale(-1, 4, (0, 1, 0)))
                c.data.flip_normals()
                cuts.append(c)
            else:
                cuts.append(cutter_box(xx[0], xx[1], o.a0, o.a1, o.z0, o.z1))
    cut = join(cuts, name + '_cut')
    ob = boolean(ob, cut)
    uv_box(ob, uv)
    if base:   # a plinth / water table band at the foot
        pass
    return ob


def wall_frame(side, x0, x1, y0, y1):
    """For an opening on `side` of the box: (outer plane coordinate, outward normal sign, axis 'X'|'Y')."""
    return {'S': (y0, -1, 'X'), 'N': (y1, 1, 'X'), 'E': (x1, 1, 'Y'), 'W': (x0, -1, 'Y')}[side]


def orient(objs, side, plane, along_mid, z=0.0, flip=False):
    """Built facing -Y at the origin (local x along the wall, z up, the outer wall plane at y=0): turn and move onto `side`."""
    rot = {'S': 0, 'N': math.pi, 'E': math.pi / 2, 'W': -math.pi / 2}[side]
    for o in objs:
        apply_xform(o)
        m = Matrix.Rotation(rot, 4, 'Z')
        o.data.transform(m)
        if side == 'S':
            off = Vector((along_mid, plane, z))
        elif side == 'N':
            off = Vector((along_mid, plane, z))
        elif side == 'E':
            off = Vector((plane, along_mid, z))
        else:
            off = Vector((plane, along_mid, z))
        o.data.transform(Matrix.Translation(off))
        o.data.update()
    return objs


def ring(name, w, h, bar, depth, mat, y=0.0, bev=0.006, z0=0.0, uv=0.6):
    """A rectangular frame (w x h outside, `bar` wide, `depth` deep) facing -Y, bottom at z0, centred on x=0."""
    parts = [rbox(name + 'l', (bar, depth, h), (-w / 2 + bar / 2, y, z0 + h / 2), mat, bev=bev, uv=uv),
             rbox(name + 'r', (bar, depth, h), (w / 2 - bar / 2, y, z0 + h / 2), mat, bev=bev, uv=uv),
             rbox(name + 't', (w - 2 * bar + 0.002, depth, bar), (0, y, z0 + h - bar / 2), mat, bev=bev, uv=uv, uv_rot=True),
             rbox(name + 'b', (w - 2 * bar + 0.002, depth, bar), (0, y, z0 + bar / 2), mat, bev=bev, uv=uv, uv_rot=True)]
    return parts


def pane(name, w, h, y, z0, mat, x=0.0):
    return mesh_obj(name, [(x - w / 2, y, z0), (x + w / 2, y, z0), (x + w / 2, y, z0 + h), (x - w / 2, y, z0 + h)], [(0, 1, 2, 3)], mat)


def muntins(name, w, h, y, z0, cols, rows, mat, bar=0.022, depth=0.03, x=0.0):
    parts = []
    for i in range(1, cols):
        xx = x - w / 2 + w * i / cols
        parts.append(rbox(name + f'v{i}', (bar, depth, h), (xx, y, z0 + h / 2), mat, bev=0.004, segs=2, uv=0.5))
    for j in range(1, rows):
        zz = z0 + h * j / rows
        parts.append(rbox(name + f'h{j}', (w, depth, bar), (x, y, zz), mat, bev=0.004, segs=2, uv=0.5, uv_rot=True))
    return parts


def window_unit(M, w, h, style='dh', grid=(3, 2), frame='trim', casing='flat', sill=True, recess=0.1, shutters=None,
                arch=None, head=None, curtain=True, t=0.24, lower='same'):
    """A window built at the origin facing -Y, sitting in an opening w x h (bottom at z=0, arch on top if any).
    The outer wall plane is y=0, the wall runs to y=+t. Returns the parts.
    style: 'dh' double hung (grid = muntin cols, rows per sash), 'casement' (grid = cols, rows), 'fixed', 'picture'.
    casing: 'flat' (craftsman / colonial boards), 'thin' (modern), 'stucco' (none, a plastered return), 'brick' (soldier course)."""
    P = []
    fm = M[frame]
    gl = M['glass']
    yb = recess          # the window frame's outer face
    fd = 0.11            # frame depth
    fb = 0.06 if frame == 'trim' else 0.045
    # the window frame (jambs, head, sill-rail)
    P += ring('wf', w, h, fb, fd, fm, y=yb + fd / 2)
    iw, ih = w - 2 * fb, h - 2 * fb
    if style == 'dh':
        sb = 0.045      # sash bar
        sh = ih / 2 + sb / 2
        for k, (dz, dy) in enumerate(((0, 0.075), (ih - sh, 0.03))):
            z0 = fb + dz
            P += ring(f's{k}', iw, sh, sb, 0.045, fm, y=yb + dy, z0=z0, bev=0.004)
            P.append(pane(f'g{k}', iw - 2 * sb, sh - 2 * sb, yb + dy + 0.005, z0 + sb, gl))
            g = grid if (k == 1 or lower == 'same') else lower
            if g and (g[0] > 1 or g[1] > 1):
                P += muntins(f'm{k}', iw - 2 * sb, sh - 2 * sb, yb + dy - 0.005, z0 + sb, g[0], g[1], fm, depth=0.025)
    else:
        sb = 0.05 if style == 'casement' else 0.0
        if sb:
            P += ring('cs', iw, ih, sb, 0.05, fm, y=yb + 0.05, z0=fb, bev=0.004)
        P.append(pane('g', iw - 2 * sb, ih - 2 * sb, yb + 0.06, fb + sb, gl))
        if grid and (grid[0] > 1 or grid[1] > 1):
            P += muntins('m', iw - 2 * sb, ih - 2 * sb, yb + 0.045, fb + sb, grid[0], grid[1], fm, depth=0.025)
    if arch:
        r = w / 2
        # the arched head: glazed fan light in a curved frame
        pts = [(math.cos(math.pi * i / 20) * r, math.sin(math.pi * i / 20) * r) for i in range(21)]
        P.append(_fan(gl, r - fb, h, yb + 0.06))
        P.append(_arc_band('fanframe', r, r - fb, h, yb, yb + fd, fm))
        P += [rbox('fanbar', (w - 2 * fb, fd * 0.6, 0.04), (0, yb + fd / 2, h), fm, bev=0.004, uv=0.5, uv_rot=True)]
        for i in (1, 2, 3):
            a = math.pi * i / 4
            sp = rbox(f'fanspoke{i}', (0.022, 0.03, r - fb), (0, 0, 0), fm, bev=0.003, uv=0.4)
            sp.data.transform(Matrix.Translation((0, 0, (r - fb) / 2)))
            sp.data.transform(Matrix.Rotation(-(a - math.pi / 2), 4, 'Y'))
            sp.data.transform(Matrix.Translation((0, yb + 0.05, h)))
            P.append(sp)
    # what is behind the glass: a sheer curtain on some, the dim room on all (no see-through to nothing)
    top = h + (w / 2 if arch else 0)
    back = mesh_obj('room', [(-w / 2 - 0.2, t + 0.6, -0.2), (w / 2 + 0.2, t + 0.6, -0.2), (w / 2 + 0.2, t + 0.6, top + 0.3),
                             (-w / 2 - 0.2, t + 0.6, top + 0.3)], [(0, 3, 2, 1)], M['interior'])
    P.append(back)
    if curtain:
        cw = w * 0.42
        for s in (-1, 1):
            c = _curtain('curt', cw, top - 0.05, s * (w / 2 - cw / 2 + 0.05), t + 0.25, M['curtain'])
            P.append(c)
    # sill
    if sill:
        sm = M['concrete'] if casing in ('stucco', 'brick') else fm
        sw = w + (0.16 if casing == 'flat' else 0.1)
        P.append(rbox('sill', (sw, 0.18 + recess, 0.045), (0, recess - (0.18 + recess) / 2 + 0.11, -0.022), sm, bev=0.008, uv=0.5, uv_rot=True))
        # the drip under the nose
        P.append(rbox('drip', (sw - 0.04, 0.02, 0.02), (0, recess - 0.18 + 0.12, -0.055), sm, bev=0.004, uv=0.5))
    # casing / surround on the wall face
    if casing == 'flat':
        cw = 0.11
        P.append(rbox('cl', (cw, 0.025, h + 0.02), (-w / 2 - cw / 2, -0.012, h / 2), fm, bev=0.004, uv=0.6))
        P.append(rbox('cr', (cw, 0.025, h + 0.02), (w / 2 + cw / 2, -0.012, h / 2), fm, bev=0.004, uv=0.6))
        hd = head or 'flat'
        hh = 0.16 if hd == 'craftsman' else 0.12
        P.append(rbox('ch', (w + 2 * cw + (0.06 if hd == 'craftsman' else 0.0), 0.03, hh), (0, -0.015, h + hh / 2), fm, bev=0.004, uv=0.6, uv_rot=True))
        if hd in ('craftsman', 'cap'):
            P.append(rbox('cap', (w + 2 * cw + 0.12, 0.07, 0.035), (0, -0.035, h + hh + 0.017), fm, bev=0.006, uv=0.6, uv_rot=True))
        if hd == 'pediment':
            P += _pediment(fm, w + 2 * cw + 0.1, 0.32, h + hh, -0.04)
    elif casing == 'thin':
        pass
    elif casing == 'brick':
        P.append(_soldier(M['brick'], w, h))
    elif casing == 'stucco':
        if not arch:
            P.append(rbox('lintel', (w + 0.3, 0.03, 0.18), (0, -0.015, h + 0.11), M['accent'], bev=0.01, uv=0.8, uv_rot=True))
    if shutters:
        P += shutter_pair(M, w, h + (w / 2 if arch else 0), shutters, arch=arch)
    return P


def _fan(gl, r, h, y):
    verts = [(0, y, h)] + [(math.cos(math.pi * i / 20) * r, y, h + math.sin(math.pi * i / 20) * r) for i in range(21)]
    faces = [(0, i + 2, i + 1) for i in range(20)]
    return mesh_obj('fan', verts, faces, gl)


def _arc_band(name, r0, r1, h, y0, y1, mat, segs=24):
    rings = []
    for i in range(segs + 1):
        a = math.pi * i / segs
        c, s = math.cos(a), math.sin(a)
        rings.append([(c * r0, y0, h + s * r0), (c * r1, y0, h + s * r1), (c * r1, y1, h + s * r1), (c * r0, y1, h + s * r0)])
    ob = loft(name, rings, mat, cap_start=True, cap_end=True, smooth=False)
    uv_box(ob, 0.5)
    return ob


def _pediment(mat, w, rise, z, y):
    out = [prism('ped', [(-w / 2, z), (w / 2, z), (0, z + rise)], y - 0.04, y + 0.03, mat, uv=0.6)]
    L = math.hypot(w / 2, rise)
    for s in (-1, 1):
        b = rbox('pedc', (L + 0.08, 0.09, 0.05), (0, 0, 0), mat, bev=0.006, uv=0.6, uv_rot=True)
        b.rotation_euler = (0, s * math.atan2(rise, w / 2) * -1, 0)
        b.location = (s * w / 4, y - 0.06, z + rise / 2 + 0.02)
        apply_xform(b)
        out.append(b)
    out.append(rbox('pedb', (w + 0.1, 0.09, 0.05), (0, y - 0.06, z + 0.025), mat, bev=0.006, uv=0.6, uv_rot=True))
    return out


def _soldier(mat, w, h):
    return rbox('soldier', (w + 0.24, 0.04, 0.22), (0, -0.02, h + 0.11), mat, bev=0.004, uv=0.6)


def _curtain(name, w, h, x, y, mat):
    """A gathered sheer: a pleated strip (zig-zag folds) hanging behind the glass."""
    n = max(6, int(w / 0.06))
    verts, faces = [], []
    for i in range(n + 1):
        xx = x - w / 2 + w * i / n
        dy = 0.035 * math.sin(i * math.pi * 0.9)
        verts += [(xx, y + dy, 0.0), (xx, y + dy, h)]
    for i in range(n):
        a = 2 * i
        faces.append((a, a + 2, a + 3, a + 1))
    ob = mesh_obj(name, verts, faces, mat, smooth=True)
    uv_planar(ob, 0.6, 'Y')
    return ob


def shutter_pair(M, w, h, kind='louver', arch=None):
    """Two shutters beside an opening of width w (on the wall face, y slightly in front of 0)."""
    out = []
    sw = min(0.55, w / 2 + 0.02)
    m = M['shutter']
    for s in (-1, 1):
        cx = s * (w / 2 + 0.13 + sw / 2)
        y = -0.03
        out += [rbox('shs', (0.05, 0.035, h), (cx - sw / 2 + 0.025, y, h / 2), m, bev=0.004, uv=0.5),
                rbox('shs', (0.05, 0.035, h), (cx + sw / 2 - 0.025, y, h / 2), m, bev=0.004, uv=0.5),
                rbox('shr', (sw - 0.1, 0.035, 0.07), (cx, y, 0.035), m, bev=0.004, uv=0.5, uv_rot=True),
                rbox('shr', (sw - 0.1, 0.035, 0.07), (cx, y, h - 0.035), m, bev=0.004, uv=0.5, uv_rot=True),
                rbox('shr', (sw - 0.1, 0.035, 0.06), (cx, y, h * 0.5), m, bev=0.004, uv=0.5, uv_rot=True)]
        if kind == 'louver':
            n = int((h - 0.2) / 0.055)
            for half in (0, 1):
                z0 = 0.07 if half == 0 else h * 0.5 + 0.03
                z1 = h * 0.5 - 0.03 if half == 0 else h - 0.07
                k = max(2, int((z1 - z0) / 0.055))
                for i in range(k):
                    zz = z0 + (z1 - z0) * (i + 0.5) / k
                    sl = rbox('slat', (sw - 0.1, 0.008, 0.06), (cx, y + 0.004, zz), m, bev=0.002, segs=1, uv=0.5, uv_rot=True)
                    sl.rotation_euler = (math.radians(-40), 0, 0)
                    sl.location = (0, 0, 0)
                    # rotate about its own centre
                    sl.data.transform(Matrix.Translation((-cx, -(y + 0.004), -zz)))
                    sl.data.transform(Matrix.Rotation(math.radians(-38), 4, 'X'))
                    sl.data.transform(Matrix.Translation((cx, y + 0.004, zz)))
                    sl.rotation_euler = (0, 0, 0)
                    out.append(sl)
        elif kind == 'panel':
            for half in (0, 1):
                z0 = 0.1 if half == 0 else h * 0.5 + 0.06
                z1 = h * 0.5 - 0.06 if half == 0 else h - 0.1
                out.append(rbox('shp', (sw - 0.16, 0.02, z1 - z0), (cx, y + 0.012, (z0 + z1) / 2), m, bev=0.01, uv=0.5))
        elif kind == 'board':   # board and batten with a Z brace
            for i in range(3):
                out.append(rbox('shb', ((sw - 0.02) / 3 - 0.006, 0.03, h - 0.02), (cx - sw / 2 + (i + 0.5) * sw / 3, y + 0.01, h / 2), m, bev=0.004, uv=0.5))
            for zz in (0.25, h - 0.25):
                out.append(rbox('shbr', (sw - 0.04, 0.03, 0.09), (cx, y - 0.02, zz), m, bev=0.004, uv=0.5, uv_rot=True))
        # hardware: two hinges and a shutter dog
        for zz in (0.2, h - 0.2):
            out.append(rbox('hinge', (0.12, 0.012, 0.025), (cx - s * (sw / 2 - 0.05), y - 0.022, zz), M['iron'], bev=0.003, segs=1, uv=0.3))
    return out


def door_unit(M, w, h, style='panel6', glass=None, side_lites=0.0, transom=0.0, frame='trim', recess=0.12, arch=None,
              hardware='lever', t=0.24):
    """A front door in an opening w x h at the origin facing -Y (outer wall plane y=0). w/h are the door leaf's size;
    side_lites / transom widen / heighten the opening (the caller cuts w + 2*side_lites wide, h + transom tall)."""
    P = []
    fm = M[frame]
    W = w + 2 * side_lites
    H = h + transom
    jb = 0.07
    if arch:   # jambs to the spring line; the arched head is drawn with the fan light below
        for s in (-1, 1):
            P.append(rbox('dfj', (jb, 0.14, h + 0.04), (s * (W / 2 + jb / 2), recess + 0.07, (h + 0.04) / 2), fm, bev=0.006, uv=0.6))
    else:
        P += ring('df', W + 2 * jb, H + jb, jb, 0.14, fm, y=recess + 0.07, z0=0.0, bev=0.006)
        P = [p for p in P if p.name != 'dfb']
    P.append(rbox('thresh', (W + 0.1, 0.22, 0.03), (0, recess + 0.04, 0.015), M['brass'] if style != 'modern' else M['frame_dark'], bev=0.004, uv=0.4))
    y = recess + 0.08
    d = M['door']
    if style == 'modern':
        P.append(rbox('leaf', (w, 0.05, h), (0, y, h / 2), M['wood'], bev=0.003, uv=1.2))
        P.append(rbox('pull', (0.03, 0.06, h * 0.55), (w / 2 - 0.15, y - 0.06, h * 0.5), M['frame_dark'], bev=0.006, uv=0.3))
        for s in (-1, 1):
            P.append(rbox('pullpost', (0.02, 0.04, 0.02), (w / 2 - 0.15, y - 0.035, h * 0.5 + s * h * 0.2), M['frame_dark'], bev=0.003, uv=0.3))
    else:
        leaf = shaker('leaf', w, h, t=0.05, loc=(0, y, h / 2), frame=0.13, recess=0.012, mat=d, bev=0.003, slab=True)
        P.append(leaf)
        # stiles and rails standing proud, with raised panels inside
        cols = 2 if style in ('panel6', 'panel4') else 1
        rows = {'panel6': 3, 'panel4': 2, 'craftsman': 2, 'plank': 0}.get(style, 2)
        if style == 'plank':
            for i in range(6):
                P.append(rbox('plank', (w / 6 - 0.006, 0.012, h - 0.02), (-w / 2 + (i + 0.5) * w / 6, y - 0.03, h / 2), d, bev=0.004, uv=0.8))
            for zz in (0.25, h * 0.5, h - 0.25):
                P.append(rbox('strap', (w * 0.72, 0.012, 0.045), (-w * 0.1, y - 0.04, zz), M['iron'], bev=0.003, uv=0.3))
        else:
            sw = 0.12
            rails = [0.0, 0.22, h * 0.55, h - 0.22, h] if rows == 3 else [0.0, 0.22, h * 0.45, h]
            if rows == 2:
                rails = [0.0, 0.25, h * 0.5, h]
            for i in range(len(rails) - 1):
                z0, z1 = rails[i] + 0.11, rails[i + 1] - 0.11 if i < len(rails) - 2 else rails[i + 1] - 0.13
                if z1 - z0 < 0.12:
                    continue
                for c in range(cols):
                    pw = (w - 2 * sw - (cols - 1) * 0.1) / cols
                    cx = -w / 2 + sw + pw / 2 + c * (pw + 0.1)
                    is_glass = glass == 'top' and i == len(rails) - 2
                    if is_glass:
                        P.append(pane('dglass', pw, z1 - z0, y - 0.03, z0, M['glass'], x=cx))
                        P += muntins('dm', pw, z1 - z0, y - 0.035, z0, 3, 1, d, bar=0.025, depth=0.02, x=cx)
                    else:
                        # a raised panel: bevelled field standing out of the recess
                        pnl = rbox('rp', (pw, 0.02, z1 - z0), (cx, y - 0.028, (z0 + z1) / 2), d, bev=0.022, segs=2, angle=30, uv=0.6)
                        P.append(pnl)
                    # the moulding round the panel
                    P += [rbox('pm', (pw + 0.04, 0.014, 0.02), (cx, y - 0.03, z0 - 0.01), d, bev=0.005, uv=0.5, uv_rot=True),
                          rbox('pm', (pw + 0.04, 0.014, 0.02), (cx, y - 0.03, z1 + 0.01), d, bev=0.005, uv=0.5, uv_rot=True),
                          rbox('pm', (0.02, 0.014, z1 - z0), (cx - pw / 2 - 0.01, y - 0.03, (z0 + z1) / 2), d, bev=0.005, uv=0.5),
                          rbox('pm', (0.02, 0.014, z1 - z0), (cx + pw / 2 + 0.01, y - 0.03, (z0 + z1) / 2), d, bev=0.005, uv=0.5)]
        if style == 'craftsman' or glass == 'craftsman':
            gz0 = h * 0.68
            for i in range(3):
                gx = -w / 2 + 0.14 + (w - 0.28) * (i + 0.5) / 3
                P.append(pane('cg', (w - 0.28) / 3 - 0.04, h - 0.15 - gz0, y - 0.03, gz0, M['glass'], x=gx))
            P.append(rbox('dentil', (w - 0.2, 0.04, 0.05), (0, y - 0.04, gz0 - 0.08), d, bev=0.006, uv=0.5, uv_rot=True))
        # hardware: handleset with a backplate, a deadbolt, a peep / knocker
        hx = w / 2 - 0.1
        if hardware == 'lever':
            P.append(rbox('plate', (0.06, 0.012, 0.28), (hx, y - 0.032, 0.98), M['brass'], bev=0.004, uv=0.2))
            P.append(tube('lever', [(hx, y - 0.04, 0.95), (hx, y - 0.09, 0.95), (hx - 0.12, y - 0.1, 0.95)], 0.011, M['brass'], res=6, bevel_res=2))
            P.append(lathe('dead', [(0, 0), (0.026, 0), (0.026, 0.01), (0.02, 0.025), (0, 0.025)], 20, M['brass']))
            P[-1].rotation_euler = (math.pi / 2, 0, 0)
            P[-1].location = (hx, y - 0.03, 1.07)
            apply_xform(P[-1])
        else:
            P.append(lathe('knob', [(0, 0), (0.012, 0), (0.012, 0.04), (0.03, 0.055), (0.03, 0.07), (0, 0.075)], 20, M['brass']))
            P[-1].rotation_euler = (math.pi / 2, 0, 0)
            P[-1].location = (hx, y - 0.03, 0.95)
            apply_xform(P[-1])
    if side_lites:
        for s in (-1, 1):
            cx = s * (w / 2 + side_lites / 2)
            P += ring('sl', side_lites, h, 0.05, 0.06, fm, y=y, z0=0.0, bev=0.004)
            for o in P[-4:]:
                o.location.x += cx
                apply_xform(o)
            P.append(pane('slg', side_lites - 0.1, h * 0.62, y + 0.01, h * 0.33, M['glass'], x=cx))
            P.append(rbox('slp', (side_lites - 0.1, 0.03, h * 0.28), (cx, y, h * 0.17), d, bev=0.012, uv=0.5))
    if transom:
        if arch:
            r = W / 2
            zs = h + 0.04
            P.append(rbox('tbar', (W, 0.1, 0.05), (0, y, h + 0.02), fm, bev=0.005, uv=0.5, uv_rot=True))
            P.append(_fan(M['glass'], r, zs, y + 0.02))
            P.append(_arc_band('tfr', r + jb, r - 0.02, zs, recess, recess + 0.14, fm))
            for i in (1, 2, 3, 4):
                a = math.pi * i / 5
                b = rbox('tsp', (0.02, 0.03, r), (0, 0, 0), fm, bev=0.003, uv=0.4)
                b.data.transform(Matrix.Translation((0, 0, r / 2)))
                b.data.transform(Matrix.Rotation(-(a - math.pi / 2), 4, 'Y'))
                b.data.transform(Matrix.Translation((0, y + 0.01, zs)))
                P.append(b)
        else:
            P.append(rbox('tbar', (W, 0.12, 0.06), (0, y, h + 0.03), fm, bev=0.005, uv=0.5, uv_rot=True))
            P.append(pane('tg', W - 0.06, transom - 0.09, y + 0.01, h + 0.06, M['glass']))
            P += muntins('tm', W - 0.06, transom - 0.09, y, h + 0.06, max(2, int(W / 0.3)), 1, fm, depth=0.025)
    # the room behind (dim hall) for the glazed bits
    P.append(mesh_obj('hall', [(-W / 2 - 0.2, t + 1.2, 0), (W / 2 + 0.2, t + 1.2, 0), (W / 2 + 0.2, t + 1.2, H + W / 2),
                               (-W / 2 - 0.2, t + 1.2, H + W / 2)], [(0, 3, 2, 1)], M['interior']))
    return P


def garage_door(M, w, h, style='raised', windows=True, recess=0.12, color='door'):
    """Sectional garage door: 4 sections with real grooves and raised (or carriage / flush) panels; frame and header."""
    P = []
    m = M[color] if color in M else M['trim']
    y = recess
    sec = h / 4
    cols = max(4, int(round(w / 0.62)))
    for k in range(4):
        z0 = k * sec
        P.append(rbox('sec', (w, 0.045, sec - 0.012), (0, y, z0 + sec / 2), m, bev=0.008, segs=2, uv=0.9, uv_rot=True))
        for c in range(cols):
            pw = (w - 0.1) / cols - 0.07
            cx = -w / 2 + 0.05 + (c + 0.5) * (w - 0.1) / cols
            if windows and k == 3 and style != 'flush':
                P.append(pane('gw', pw, sec - 0.16, y - 0.024, z0 + 0.08, M['glass'], x=cx))
                P += ring('gwf', pw + 0.02, sec - 0.14, 0.02, 0.03, m, y=y - 0.03, z0=z0 + 0.07)
                for o in P[-4:]:
                    o.location.x += cx
                    apply_xform(o)
            elif style == 'raised':
                P.append(rbox('gp', (pw, 0.018, sec - 0.17), (cx, y - 0.028, z0 + sec / 2), m, bev=0.018, segs=2, uv=0.6))
            elif style == 'carriage':
                pass
        if style == 'carriage':
            for c in range(cols):
                cx = -w / 2 + (c + 0.5) * w / cols
                P.append(rbox('cv', (0.02, 0.01, sec - 0.02), (cx + w / cols / 2 - 0.01, y - 0.026, z0 + sec / 2), m, bev=0.003, uv=0.5))
    if style == 'carriage':
        for s in (-1, 1):
            for zz in (0.5, h - 0.5):
                P.append(rbox('strap', (0.5, 0.012, 0.05), (s * (w / 4 + 0.1), y - 0.035, zz), M['iron'], bev=0.004, uv=0.3))
            P.append(rbox('handle', (0.025, 0.03, 0.24), (s * 0.12, y - 0.045, 1.1), M['iron'], bev=0.006, uv=0.3))
        P.append(rbox('xbr', (w * 0.92, 0.012, 0.06), (0, y - 0.03, h * 0.38), m, bev=0.004, uv=0.6, uv_rot=True))
    # jambs and header in the wall reveal, weatherstrip
    P.append(rbox('ws', (w + 0.06, 0.03, 0.03), (0, y - 0.04, h + 0.015), M['frame_dark'], bev=0.005, uv=0.3))
    P.append(mesh_obj('gin', [(-w / 2, 1.2, 0), (w / 2, 1.2, 0), (w / 2, 1.2, h), (-w / 2, 1.2, h)], [(0, 3, 2, 1)], M['interior']))
    return P


def lantern(M, z, y=-0.02, style='coach'):
    """A wall lantern (built at x=0 on the wall plane, facing -Y). coach = traditional box lantern, cyl = modern cylinder."""
    P = []
    if style == 'cyl':
        cyl = lathe('lcyl', [(0, 0), (0.055, 0), (0.055, 0.3), (0, 0.3)], 24, M['frame_dark'])
        cyl.location = (0, y - 0.09, z)
        apply_xform(cyl)
        P.append(cyl)
        P.append(rbox('lback', (0.09, 0.05, 0.3), (0, y - 0.025, z + 0.15), M['frame_dark'], bev=0.006, uv=0.3))
        ring_ = lathe('lglow', [(0, 0), (0.05, 0), (0.05, 0.004), (0, 0.004)], 24, M['lamp'])
        ring_.location = (0, y - 0.09, z - 0.004)
        apply_xform(ring_)
        P.append(ring_)
        return P
    P.append(rbox('lplate', (0.12, 0.02, 0.24), (0, y - 0.01, z + 0.12), M['iron'], bev=0.006, uv=0.3))
    P.append(tube('larm', [(0, y - 0.02, z + 0.2), (0, y - 0.1, z + 0.24), (0, y - 0.16, z + 0.2)], 0.008, M['iron'], res=6, bevel_res=2))
    cx, cy = 0, y - 0.17
    # cage: four posts, top and bottom caps, glass panes, a candle bulb
    for sx in (-1, 1):
        for sy in (-1, 1):
            P.append(rbox('lpost', (0.012, 0.012, 0.26), (cx + sx * 0.07, cy + sy * 0.07, z - 0.02), M['iron'], bev=0.002, segs=1, uv=0.2))
    P.append(rbox('lbot', (0.17, 0.17, 0.025), (cx, cy, z - 0.15), M['iron'], bev=0.006, uv=0.2))
    roof = sweep_se('ltop', 0.1, 0.1, [(0.0, 0.0), (-0.02, 0.03), (-0.09, 0.09), (-0.1, 0.095)], n=8, segs=16, mat=M['iron'], cx=cx, cy=cy, cap_end=True)
    roof.location.z = z + 0.11
    apply_xform(roof)
    P.append(roof)
    for gx, gy, rx in ((0, -0.07, 0), (0, 0.07, 0), (-0.07, 0, 1), (0.07, 0, 1)):
        if rx:
            P.append(mesh_obj('lg', [(cx + gx, cy - 0.065, z - 0.14), (cx + gx, cy + 0.065, z - 0.14), (cx + gx, cy + 0.065, z + 0.1),
                                     (cx + gx, cy - 0.065, z + 0.1)], [(0, 1, 2, 3)], M['lamp']))
        else:
            P.append(mesh_obj('lg', [(cx - 0.065, cy + gy, z - 0.14), (cx + 0.065, cy + gy, z - 0.14), (cx + 0.065, cy + gy, z + 0.1),
                                     (cx - 0.065, cy + gy, z + 0.1)], [(0, 1, 2, 3)], M['lamp']))
    return P


def house_numbers(M, x, y, z, text='1428'):
    """Brass house numbers: modelled glyph plates (simple stroke digits) on a small backing board."""
    P = [rbox('nb', (0.12 * len(text) + 0.1, 0.02, 0.2), (x, y - 0.01, z), M['trim'], bev=0.005, uv=0.3)]
    for i, ch in enumerate(text):
        cu = bpy.data.curves.new('num', 'FONT')
        cu.body = ch
        cu.size = 0.15
        cu.extrude = 0.004
        cu.align_x = 'CENTER'
        ob = link(bpy.data.objects.new('num', cu))
        cu.materials.append(M['brass'])
        ob.rotation_euler = (math.pi / 2, 0, 0)
        ob.location = (x - 0.12 * (len(text) - 1) / 2 + i * 0.12, y - 0.024, z - 0.055)
        ob = apply_mods(ob)
        apply_xform(ob)
        uv_box(ob, 0.2)
        P.append(ob)
    return P


# ------------------------------------------------------------------------------------------------------------- roofs
def _roof_uv(ob, origin, u_dir, v_dir, size):
    me = ob.data
    if not me.uv_layers:
        me.uv_layers.new(name='UVMap')
    uv = me.uv_layers.active.data
    for p in me.polygons:
        for li in p.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co - origin
            uv[li].uv = (v.dot(u_dir) / size, v.dot(v_dir) / size)


def roof_plane(name, a, b, c, d, mat, thick=0.18, size=2.0, uv_origin=None, eave_dir=None):
    """A sloped roof slab from the quad a,b,c,d (a-b the eave, d-c the top, counter-clockwise from above) with thickness.
    The texture runs along the eave (u) and up the slope (v) so courses are level."""
    A, B, Cc, D = (Vector(p) for p in (a, b, c, d))
    n = (B - A).cross(D - A).normalized()
    if n.z < 0:
        n = -n
    top = [A + n * thick, B + n * thick, Cc + n * thick, D + n * thick]
    verts = [tuple(v) for v in (A, B, Cc, D)] + [tuple(v) for v in top]
    faces = [(4, 5, 6, 7), (0, 3, 2, 1), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    ob = mesh_obj(name, verts, faces, mat)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()
    u = (B - A).normalized()
    v = n.cross(u).normalized()
    if v.z < 0:
        v = -v
    _roof_uv(ob, A, u, v, size)
    return ob


def hip_roof(M, x0, x1, y0, y1, z, pitch, over=0.5, mat='shingle', thick=0.16, gutters=True, fascia=True, soffit=True,
             caps='shingle', size=2.0):
    """A hip roof over the rectangle with an overhang; returns parts (slabs, fascia, soffit, hip / ridge caps, gutters)."""
    P = []
    X0, X1, Y0, Y1 = x0 - over, x1 + over, y0 - over, y1 + over
    w, d = X1 - X0, Y1 - Y0
    rise = min(w, d) / 2 * math.tan(math.radians(pitch))
    zr = z + rise
    if w >= d:
        r0, r1 = (X0 + d / 2, (Y0 + Y1) / 2), (X1 - d / 2, (Y0 + Y1) / 2)
    else:
        r0, r1 = ((X0 + X1) / 2, Y0 + w / 2), ((X0 + X1) / 2, Y1 - w / 2)
    R0, R1 = (r0[0], r0[1], zr), (r1[0], r1[1], zr)
    m = M[mat]
    c00, c10, c11, c01 = (X0, Y0, z), (X1, Y0, z), (X1, Y1, z), (X0, Y1, z)
    if w >= d:
        P.append(roof_plane('rf', c00, c10, R1, R0, m, thick, size))       # front
        P.append(roof_plane('rb', c11, c01, R0, R1, m, thick, size))       # back
        P.append(roof_plane('rl', c01, c00, R0, R0, m, thick, size))
        P.append(roof_plane('rr', c10, c11, R1, R1, m, thick, size))
    else:
        P.append(roof_plane('rl', c01, c00, R0, R1, m, thick, size))
        P.append(roof_plane('rr', c10, c11, R1, R0, m, thick, size))
        P.append(roof_plane('rf', c00, c10, R0, R0, m, thick, size))
        P.append(roof_plane('rb', c11, c01, R1, R1, m, thick, size))
    # ridge and hips
    hips = [(c00, R0 if (w >= d) else R0), (c10, R1 if w >= d else R0), (c11, R1), (c01, R0 if w >= d else R1)]
    lines = [(R0, R1)] + hips
    for a, b in lines:
        if Vector(a) == Vector(b):
            continue
        P += _cap_line(M, a, b, thick, caps)
    P += _eave_trim(M, [(X0, Y0), (X1, Y0), (X1, Y1), (X0, Y1)], z, thick, x0, x1, y0, y1, gutters, fascia, soffit)
    return P


def _board_between(mat, a, b, t, h, axis='X'):
    """A rake board (t thick across the wall face, h tall) from a to b."""
    d = b - a
    L = d.length
    ob = rbox('rake', (L + 0.02, t, h) if axis == 'X' else (t, L + 0.02, h), (0, 0, 0), mat, bev=0.006, uv=0.8, uv_rot=True)
    if axis == 'X':
        ob.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Z'))
        ang = math.atan2(d.z, d.y)
        ob.data.transform(Matrix.Rotation(ang, 4, 'X'))
    else:
        ang = math.atan2(d.z, d.x)
        ob.data.transform(Matrix.Rotation(-ang, 4, 'Y'))
    m = (a + b) / 2
    ob.data.transform(Matrix.Translation(m))
    ob.data.update()
    return ob


def _gable_vent(M, x, y, z, s, axis='X'):
    """A louvred gable vent (triangular head) on a gable end."""
    P = []
    w, h = 0.6, 0.5
    parts = [rbox('gv', (w + 0.12, 0.04, 0.08), (0, -0.02, 0), M['trim'], bev=0.006, uv=0.4, uv_rot=True)]
    for i in range(6):
        parts.append(rbox('gvs', (w, 0.015, 0.05), (0, -0.03, 0.08 + i * 0.07), M['trim'], bev=0.003, uv=0.4, uv_rot=True))
    parts.append(prism('gvh', [(-w / 2 - 0.06, h), (w / 2 + 0.06, h), (0, h + 0.28)], -0.04, 0.0, M['trim'], uv=0.4))
    parts.append(mesh_obj('gvb', [(-w / 2, 0.01, 0.04), (w / 2, 0.01, 0.04), (w / 2, 0.01, h), (-w / 2, 0.01, h)], [(0, 3, 2, 1)], M['interior']))
    for o in parts:
        apply_xform(o)
        if axis == 'X':
            o.data.transform(Matrix.Rotation(-s * math.pi / 2, 4, 'Z'))
        else:
            if s > 0:
                o.data.transform(Matrix.Rotation(math.pi, 4, 'Z'))
        o.data.transform(Matrix.Translation((x, y, z)))
        o.data.update()
        P.append(o)
    return P


def _cap_line(M, a, b, thick, caps):
    """Ridge / hip cap along a line on the roof top: shingle = a folded cap strip, clay = a run of half-round barrel caps."""
    A, B = Vector(a), Vector(b)
    d = B - A
    L = d.length
    if L < 0.05:
        return []
    P = []
    if caps == 'clay':
        n = max(1, int(L / 0.4))
        for i in range(n):
            t0, t1 = i / n, (i + 1) / n
            p0, p1 = A + d * t0, A + d * t1
            cap = _barrel(M['claycap'], p0, p1, 0.105, thick)
            P.append(cap)
    elif caps == 'metal':
        P.append(_strip(M['metalroof'], A, B, 0.34, thick + 0.04, 0.05))
    else:
        P.append(_strip(M['shingle'], A, B, 0.32, thick + 0.03, 0.045))
    return P


def _strip(mat, A, B, w, lift, t):
    d = (B - A)
    L = d.length
    ob = rbox('cap', (L + 0.05, w, t), (0, 0, 0), mat, bev=0.01, segs=2, uv=0.6)
    yaw = math.atan2(d.y, d.x)
    pitch = math.atan2(d.z, math.hypot(d.x, d.y))
    ob.data.transform(Matrix.Rotation(-pitch, 4, 'Y'))
    ob.data.transform(Matrix.Rotation(yaw, 4, 'Z'))
    ob.data.transform(Matrix.Translation((A + B) / 2 + Vector((0, 0, lift))))
    ob.data.update()
    return ob


def _barrel(mat, p0, p1, r, lift, segs=10):
    """One half-round clay cap tile from p0 to p1 (slightly tapered, overlapping the next)."""
    d = p1 - p0
    L = d.length
    rings = []
    for k, (t, rr) in enumerate(((0.0, r), (1.0, r * 0.9))):
        ring_ = []
        for i in range(segs + 1):
            a = math.pi * i / segs
            ring_.append((t * (L + 0.05), math.cos(a) * rr, math.sin(a) * rr * 0.9))
        rings.append(ring_)
    ob = loft('barrel', rings, mat, closed=False, smooth=True)
    solidify(ob, 0.015)
    ob = apply_mods(ob)
    yaw = math.atan2(d.y, d.x)
    pitch = math.atan2(d.z, math.hypot(d.x, d.y))
    ob.data.transform(Matrix.Rotation(-pitch, 4, 'Y'))
    ob.data.transform(Matrix.Rotation(yaw, 4, 'Z'))
    ob.data.transform(Matrix.Translation(p0 + Vector((0, 0, lift - 0.03))))
    ob.data.update()
    uv_box(ob, 0.4)
    return ob


def _eave_trim(M, rect, z, thick, x0, x1, y0, y1, gutters=True, fascia=True, soffit=True, only=None):
    """Fascia boards along the eaves, the soffit under the overhang (with vent strips), half-round gutters and downspouts."""
    P = []
    (X0, Y0), (X1, _), (_, Y1), _ = rect
    sides = {'S': ((X0, Y0), (X1, Y0)), 'E': ((X1, Y0), (X1, Y1)), 'N': ((X1, Y1), (X0, Y1)), 'W': ((X0, Y1), (X0, Y0))}
    for s, (a, b) in sides.items():
        if only and s not in only:
            continue
        a = Vector((a[0], a[1], z))
        b = Vector((b[0], b[1], z))
        d = b - a
        L = d.length
        out = Vector((d.y, -d.x, 0)).normalized()
        if fascia:
            f = rbox('fascia', (L + 0.04, 0.035, 0.22), (0, 0, 0), M['trim'], bev=0.006, uv=0.8, uv_rot=True)
            f.data.transform(Matrix.Rotation(math.atan2(d.y, d.x), 4, 'Z'))
            f.data.transform(Matrix.Translation((a + b) / 2 + out * 0.0175 + Vector((0, 0, thick * 0.35))))
            f.data.update()
            P.append(f)
        if gutters:
            g = _gutter(M, a + out * 0.09 + Vector((0, 0, thick * 0.3)), b + out * 0.09 + Vector((0, 0, thick * 0.3)))
            P += g
    if soffit:
        # soffit: the underside between the wall and the fascia, with perforated vent strips
        P.append(mesh_obj('soffit', [(X0, Y0, z - 0.005), (X0, Y1, z - 0.005), (X1, Y1, z - 0.005), (X1, Y0, z - 0.005)], [(0, 1, 2, 3)], M['trim']))
        uv_box(P[-1], 0.8)
    # downspouts at the front corners: from the gutter down the wall with elbows and a splash block
    if gutters:
        for (cx, cy) in ((x0, y0), (x1, y0), (x1, y1), (x0, y1)):
            if only and ((cy == y0 and 'S' not in only) and (cy == y1 and 'N' not in only)):
                pass
            sx = -1 if cx == x0 else 1
            sy = -1 if cy == y0 else 1
            top = Vector((cx + sx * 0.12, cy + sy * (abs(rect[0][1] - y0) + 0.05) if abs(rect[0][1] - y0) > 0.05 else cy + sy * 0.12, z + thick * 0.2))
            wall = Vector((cx + sx * 0.12, cy + sy * 0.07, z - 0.4))
            bot = Vector((cx + sx * 0.12, cy + sy * 0.07, 0.25))
            P.append(poly_tube('ds', [top, top + Vector((0, 0, -0.15)), wall, bot, bot + Vector((0, sy * 0.25, -0.18))], 0.04, M['gutter'], closed=False, sides=10))
            P.append(rbox('splash', (0.3, 0.6, 0.06), (bot.x, bot.y + sy * 0.45, 0.03), M['concrete'], bev=0.01, uv=0.5))
            for zz in (0.6, (z + 0.6) / 2, z - 0.6):
                if zz < z - 0.3:
                    P.append(rbox('dsband', (0.1, 0.03, 0.03), (bot.x, cy + sy * 0.025, zz), M['gutter'], bev=0.004, uv=0.2))
    return P


def _gutter(M, a, b):
    """A half-round gutter from a to b with end caps."""
    d = b - a
    L = d.length
    segs = 10
    prof = [(math.cos(math.pi + math.pi * i / segs) * 0.065, math.sin(math.pi + math.pi * i / segs) * 0.065) for i in range(segs + 1)]
    rings = []
    for t in (0.0, 1.0):
        rings.append([(t * L, y, z) for (y, z) in prof])
    ob = loft('gutter', rings, M['gutter'], closed=False, smooth=True)
    solidify(ob, 0.006)
    ob = apply_mods(ob)
    # a rolled lip on the outer edge
    lip = tube('lip', [(0, 0.065, 0.0), (L, 0.065, 0.0)], 0.009, M['gutter'], res=2, bevel_res=2, smooth_path=False)
    for o in (ob, lip):
        o.data.transform(Matrix.Rotation(math.atan2(d.y, d.x), 4, 'Z'))
        o.data.transform(Matrix.Translation(a))
        o.data.update()
    uv_box(ob, 0.5)
    return [ob, lip]


def flat_roof(M, x0, x1, y0, y1, z, parapet=0.6, coping=True, mat='stucco', cap_over=0.04, membrane=True):
    P = []
    t = 0.22
    P.append(shell('parapet', x0, x1, y0, y1, z, z + parapet, M[mat], t=t, uv=2.0, bev=0.01))
    if coping:
        for (a0, b0, a1, b1) in ((x0 - cap_over, y0 - cap_over, x1 + cap_over, y0 + t + cap_over), (x0 - cap_over, y1 - t - cap_over, x1 + cap_over, y1 + cap_over),
                                 (x0 - cap_over, y0, x0 + t + cap_over, y1), (x1 - t - cap_over, y0, x1 + cap_over, y1)):
            P.append(rbox('coping', (a1 - a0, b1 - b0, 0.06), ((a0 + a1) / 2, (b0 + b1) / 2, z + parapet + 0.03), M['concrete'], bev=0.012, uv=0.6))
    if membrane:
        P.append(rbox('deck', (x1 - x0 - 2 * t, y1 - y0 - 2 * t, 0.04), ((x0 + x1) / 2, (y0 + y1) / 2, z + 0.02), M['concrete'], bev=0, uv=1.0))
    return P


def chimney(M, x, y, z0, z1, w=1.0, d=0.75, mat='brick', pots=2, crown=True, arch_cap=False):
    P = [rbox('chim', (w, d, z1 - z0), (x, y, (z0 + z1) / 2), M[mat], bev=0.01, uv=1.2)]
    # corbelled band near the top
    P.append(rbox('chimband', (w + 0.08, d + 0.08, 0.1), (x, y, z1 - 0.35), M[mat], bev=0.008, uv=1.2))
    if arch_cap:   # Spanish: a little stucco cap with arched openings under a clay tile roof
        P.append(shell('chcap', x - w / 2 + 0.02, x + w / 2 - 0.02, y - d / 2 + 0.02, y + d / 2 - 0.02, z1, z1 + 0.55, M['stucco'],
                       [Opening('S', x - 0.14, x + 0.14, z1 + 0.05, z1 + 0.3, 'round'), Opening('N', x - 0.14, x + 0.14, z1 + 0.05, z1 + 0.3, 'round')], t=0.1, uv=1.0))
        P += hip_roof(M, x - w / 2, x + w / 2, y - d / 2, y + d / 2, z1 + 0.55, 30, over=0.12, mat='clay', thick=0.06, gutters=False, fascia=False,
                      soffit=False, caps='clay', size=1.6)
        return P
    if crown:
        P.append(rbox('crown', (w + 0.1, d + 0.1, 0.1), (x, y, z1 + 0.05), M['concrete'], bev=0.015, uv=0.6))
    for i in range(pots):
        px = x + (i - (pots - 1) / 2) * 0.3
        pot = lathe('pot', [(0, 0), (0.1, 0), (0.1, 0.05), (0.085, 0.07), (0.08, 0.3), (0.09, 0.32), (0.09, 0.35), (0.07, 0.35), (0.07, 0.05), (0, 0.05)],
                    20, M['claycap'])
        pot.location = (px, y, z1 + 0.1)
        apply_xform(pot)
        P.append(pot)
    return P


# ----------------------------------------------------------------------------------------------------- porch parts
def column(M, x, y, z0, z1, kind='tuscan', r=0.14, mat='trim'):
    """A porch column: tuscan (lathed shaft with entasis, base and capital), square (boxed with base / cap trim),
    tapered (craftsman), post (simple square post with chamfers)."""
    P = []
    m = M[mat]
    h = z1 - z0
    if kind == 'tuscan':
        prof = [(0, 0), (r * 1.45, 0), (r * 1.45, 0.07), (r * 1.3, 0.09), (r * 1.25, 0.13), (r * 1.1, 0.15), (r, 0.2)]
        for i in range(1, 9):
            t = i / 9
            prof.append((r * (1 - 0.16 * t ** 1.5), 0.2 + (h - 0.45) * t))
        prof += [(r * 0.84, h - 0.25), (r * 0.98, h - 0.22), (r * 1.02, h - 0.17), (r * 1.1, h - 0.13), (r * 1.12, h - 0.13), (0, h - 0.13)]
        col_ = lathe('col', prof, 32, m)
        col_.location = (x, y, z0)
        apply_xform(col_)
        P.append(col_)
        P.append(rbox('abacus', (r * 2.6, r * 2.6, 0.13), (x, y, z1 - 0.065), m, bev=0.01, uv=0.5))
        P.append(rbox('plinth', (r * 3.1, r * 3.1, 0.08), (x, y, z0 - 0.04 + 0.04), m, bev=0.01, uv=0.5))
    elif kind == 'tapered':
        b, t = r * 1.15, r * 0.72
        verts = [(x - b, y - b, z0), (x + b, y - b, z0), (x + b, y + b, z0), (x - b, y + b, z0),
                 (x - t, y - t, z1 - 0.2), (x + t, y - t, z1 - 0.2), (x + t, y + t, z1 - 0.2), (x - t, y + t, z1 - 0.2)]
        faces = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (0, 3, 2, 1)]
        ob = mesh_obj('tap', verts, faces, m)
        uv_box(ob, 0.6)
        bevel(ob, 0.01, 2, 30)
        P.append(ob)
        P.append(rbox('tcap', (t * 2 + 0.1, t * 2 + 0.1, 0.12), (x, y, z1 - 0.14), m, bev=0.01, uv=0.5))
        P.append(rbox('tcap2', (t * 2 + 0.16, t * 2 + 0.16, 0.06), (x, y, z1 - 0.05), m, bev=0.008, uv=0.5))
        P.append(rbox('tbase', (b * 2 + 0.06, b * 2 + 0.06, 0.14), (x, y, z0 + 0.07), m, bev=0.01, uv=0.5))
    elif kind == 'square':
        P.append(rbox('sq', (r * 2, r * 2, h - 0.4), (x, y, z0 + h / 2), m, bev=0.012, uv=0.6))
        for zz, s, hh in ((z0 + 0.1, 0.07, 0.2), (z1 - 0.12, 0.06, 0.12), (z1 - 0.03, 0.09, 0.06)):
            P.append(rbox('sqt', (r * 2 + s, r * 2 + s, hh), (x, y, zz), m, bev=0.01, uv=0.5))
    else:   # post
        P.append(rbox('post', (r * 1.6, r * 1.6, h), (x, y, z0 + h / 2), m, bev=0.02, segs=2, uv=0.6))
        for s in (-1, 1):   # knee braces
            br = rbox('brace', (0.08, 0.08, 0.75), (0, 0, 0), m, bev=0.008, uv=0.5)
            br.data.transform(Matrix.Rotation(s * math.radians(45), 4, 'Y'))
            br.data.transform(Matrix.Translation((x + s * 0.25, y, z1 - 0.3)))
            br.data.update()
            P.append(br)
    return P


def railing(M, a, b, z, h=0.95, kind='baluster', mat='trim', posts=True):
    """A porch / balcony railing from a to b (2D points) at floor height z: top and bottom rails and balusters
    (turned for 'turned', square for 'baluster', iron bars for 'iron', glass panel for 'glass')."""
    P = []
    A, B = Vector((a[0], a[1], z)), Vector((b[0], b[1], z))
    d = B - A
    L = d.length
    if L < 0.1:
        return P
    yaw = math.atan2(d.y, d.x)
    m = M['iron'] if kind == 'iron' else M[mat]

    def put(ob):
        ob.data.transform(Matrix.Rotation(yaw, 4, 'Z'))
        ob.data.transform(Matrix.Translation(A))
        ob.data.update()
        P.append(ob)
    if kind == 'glass':
        put(mesh_obj('gr', [(0.05, 0, 0.06), (L - 0.05, 0, 0.06), (L - 0.05, 0, h - 0.05), (0.05, 0, h - 0.05)], [(0, 1, 2, 3)], M['glass']))
        put(rbox('grt', (L, 0.06, 0.05), (L / 2, 0, h - 0.025), M['frame_dark'], bev=0.006, uv=0.3))
        for xx in (0.03, L - 0.03):
            put(rbox('grp', (0.04, 0.04, h), (xx, 0, h / 2), M['frame_dark'], bev=0.005, uv=0.3))
        return P
    tr = 0.07 if kind != 'iron' else 0.035
    put(rbox('rt', (L, tr + 0.02, 0.06 if kind != 'iron' else 0.03), (L / 2, 0, h - 0.03), m, bev=0.012 if kind != 'iron' else 0.004, uv=0.6, uv_rot=True))
    put(rbox('rb', (L, tr, 0.05 if kind != 'iron' else 0.025), (L / 2, 0, 0.1), m, bev=0.008 if kind != 'iron' else 0.003, uv=0.6, uv_rot=True))
    sp = 0.11 if kind != 'iron' else 0.12
    n = int(L / sp)
    for i in range(1, n):
        xx = L * i / n
        if kind == 'turned':
            bal = lathe('bal', [(0, 0), (0.028, 0), (0.028, 0.06), (0.022, 0.1), (0.035, 0.25), (0.02, 0.45), (0.018, 0.55), (0.03, 0.62),
                                (0.022, 0.68), (0.028, h - 0.24), (0, h - 0.24)], 12, m)
            bal.data.transform(Matrix.Translation((xx, 0, 0.125)))
            bal.data.update()
            put(bal)
        elif kind == 'iron':
            put(rbox('bar', (0.016, 0.016, h - 0.15), (xx, 0, h / 2 + 0.02), m, bev=0.002, segs=1, uv=0.2))
            if i % 2 == 0:   # a scroll every other bar
                pts = [(xx - 0.05, 0, 0.3), (xx - 0.02, 0, 0.36), (xx, 0, 0.32), (xx + 0.02, 0, 0.36), (xx + 0.05, 0, 0.3)]
                sc = tube('scroll', pts, 0.006, m, res=6, bevel_res=1)
                put(sc)
        else:
            put(rbox('bal', (0.042, 0.042, h - 0.19), (xx, 0, h / 2 + 0.0), m, bev=0.006, uv=0.4))
    if posts and kind != 'iron':
        for xx in (0.0, L):
            put(rbox('npost', (0.13, 0.13, h + 0.12), (xx, 0, (h + 0.12) / 2), m, bev=0.012, uv=0.5))
            put(rbox('ncap', (0.17, 0.17, 0.05), (xx, 0, h + 0.145), m, bev=0.01, uv=0.5))
    return P


def steps(M, x, y, w, rise_total, n, depth=0.3, mat='concrete', dir_=-1, cheeks=True):
    """A flight of n steps going out from (x, y) toward dir_ (-1 = -Y, the front), each with nosing; optional cheek walls."""
    P = []
    m = M[mat]
    r = rise_total / n
    for i in range(n):
        top = rise_total - i * r
        P.append(rbox('step', (w, depth * (i + 1) + 0.03, top), (x, y + dir_ * (depth * (i + 1) / 2), top / 2), m, bev=0.012, uv=0.6))
    if cheeks:
        L = depth * n + 0.05
        for s in (-1, 1):
            P.append(rbox('cheek', (0.25, L, rise_total + 0.12), (x + s * (w / 2 + 0.125), y + dir_ * L / 2, (rise_total + 0.12) / 2), m, bev=0.015, uv=0.6))
    return P


# ---------------------------------------------------------------------------------------------------- render preview
def preview_tint(pal):
    """For preview renders only: multiply the paint_* / tint_* materials by a sample palette (the game tints per lot)."""
    for m in bpy.data.materials:
        key = next((k for k in pal if m.name.startswith(k)), None)
        if not key or not m.use_nodes:
            continue
        nt = m.node_tree
        b = nt.nodes.get('Principled BSDF')
        inp = b.inputs['Base Color']
        mul = nt.nodes.new('ShaderNodeMix')
        mul.data_type = 'RGBA'
        mul.blend_type = 'MULTIPLY'
        mul.inputs[0].default_value = 1.0
        ca = next(i for i in mul.inputs if i.name == 'A' and i.type == 'RGBA')
        cb = next(i for i in mul.inputs if i.name == 'B' and i.type == 'RGBA')
        co = next(o for o in mul.outputs if o.type == 'RGBA')
        if inp.is_linked:
            nt.links.new(inp.links[0].from_socket, ca)
        else:
            ca.default_value = tuple(inp.default_value)
        cb.default_value = (*pal[key], 1.0)
        nt.links.new(co, inp)


def preview(objs_or_ob, name, size=(960, 600), samples=64, cam_dir=(0.55, -1.0, 0.33), zoom=1.0, target_z=None, target=None):
    """An outdoor preview: Nishita sky + sun, a lawn and a driveway slab, AgX. Saved as out/homes/<name>.png."""
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 6
    sc.render.threads_mode = 'FIXED'
    sc.render.threads = 2
    sc.render.resolution_x, sc.render.resolution_y = size
    sc.view_settings.view_transform = 'AgX'
    try:
        sc.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        pass
    w = bpy.data.worlds.new('sky')
    w.use_nodes = True
    nt = w.node_tree
    sky = nt.nodes.new('ShaderNodeTexSky')
    sky.sky_type = 'NISHITA'
    sky.sun_elevation = math.radians(38)
    sky.sun_rotation = math.radians(-35)
    sky.sun_intensity = 0.6
    nt.links.new(sky.outputs['Color'], nt.nodes['Background'].inputs['Color'])
    nt.nodes['Background'].inputs['Strength'].default_value = 0.35
    sc.world = w
    added = []
    ld = bpy.data.lights.new('sun', 'SUN')
    ld.energy = 4.2
    ld.angle = math.radians(1.2)
    ld.color = (1.0, 0.95, 0.88)
    sun = link(bpy.data.objects.new('sun', ld))
    sun.rotation_euler = (math.radians(52), 0, math.radians(-35 + 180))
    added.append(sun)
    lawn = pbr('pv_lawn', color=(0.2, 0.32, 0.1), rough=0.95, normal_tex=False, rough_tex=False)
    g = grid('pv_ground', 80, 80, 1, 1, -0.002, mat=lawn)
    added.append(g)
    obs = objs_or_ob if isinstance(objs_or_ob, list) else [objs_or_ob]
    bb = np.array([o.matrix_world @ Vector(c) for o in obs for c in o.bound_box])
    mn, mx = bb.min(0), bb.max(0)
    ctr = Vector(((mn + mx) / 2).tolist())
    if target_z is not None:
        ctr.z = target_z
    rad = float(np.linalg.norm(mx - mn)) / 2
    if target is not None:
        ctr = Vector(target)
    cd = bpy.data.cameras.new('cam')
    cd.lens = 35
    co = link(bpy.data.objects.new('cam', cd))
    dv = Vector(cam_dir).normalized()
    fov = 2 * math.atan(36 / 2 / cd.lens)
    dist = rad / math.sin(fov / 2) * zoom * 0.8
    co.location = ctr + dv * dist
    co.rotation_euler = (ctr - co.location).to_track_quat('-Z', 'Y').to_euler()
    cd.clip_end = 400
    sc.camera = co
    added.append(co)
    path = os.path.join(PREVIEW, name + '.png')
    sc.render.filepath = path
    sc.render.image_settings.file_format = 'PNG'
    bpy.ops.render.render(write_still=True)
    for a in added:
        bpy.data.objects.remove(a)
    return path


# ---------------------------------------------------------------------------------------- modelled barrel-tile roof
def tile_plane(name, a, b, c, d, mat, period=0.27, course=0.36, amp=0.045, thick=0.12, spp=6):
    """A clay barrel-tile roof plane with real geometry: alternating pan / cap rolls across the eave (u) and stepped
    courses up the slope (v), so the eave edge is scalloped and each course casts a shadow line. a-b is the eave."""
    A, B, Cc, D = (Vector(p) for p in (a, b, c, d))
    udir = (B - A).normalized()
    n = (B - A).cross(D - A).normalized()
    if n.z < 0:
        n = -n
    vdir = n.cross(udir).normalized()
    if vdir.z < 0:
        vdir = -vdir
    L = (B - A).length
    H = max((D - A).dot(vdir), (Cc - B).dot(vdir))
    nu = max(2, int(L / period * spp))
    ncourse = max(1, int(math.ceil(H / course)))
    vs = []
    for k in range(ncourse):
        v0 = k * course
        vs += [v0, v0 + course * 0.12, v0 + course * 0.92]
    vs.append(ncourse * course)
    vs = sorted(set(min(v, H) for v in vs))

    def lift(v):   # each course sits lowest at its bottom edge (overlapping the one below) and rises to its top
        k = min(int(v / course), ncourse - 1)
        f = (v - k * course) / course
        return 0.035 * (1 - f) if f > 0.1 else 0.035 * (f / 0.1)

    def edge_at(t):   # the plane's left/right edges at height t (bilinear outline, works for trapezoids and triangles)
        s = min(1.0, t / H) if H > 0 else 0
        left = A.lerp(D, s)
        right = B.lerp(Cc, s)
        return left, right

    verts, faces = [], []
    rows = []
    for v in vs:
        left, right = edge_at(v)
        row = []
        for i in range(nu + 1):
            p = left.lerp(right, i / nu)
            uabs = (p - A).dot(udir)
            w = math.cos(2 * math.pi * uabs / period)
            # pans (concave) and caps (convex): a rounded square-ish wave
            off = amp * math.copysign(abs(w) ** 0.6, w) + lift(v)
            row.append(len(verts))
            verts.append(tuple(p + n * (thick + off)))
        rows.append(row)
    bot = []
    for v in (0.0, H):
        left, right = edge_at(v)
        bot.append([len(verts) + i for i in range(nu + 1)])
        for i in range(nu + 1):
            verts.append(tuple(left.lerp(right, i / nu) + n * 0.0))
    for j in range(len(rows) - 1):
        for i in range(nu):
            faces.append((rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]))
    for i in range(nu):   # underside + the scalloped eave face + top face
        faces.append((bot[0][i + 1], bot[0][i], bot[1][i], bot[1][i + 1]))
        faces.append((bot[0][i], bot[0][i + 1], rows[0][i + 1], rows[0][i]))
        faces.append((rows[-1][i], rows[-1][i + 1], bot[1][i + 1], bot[1][i]))
    for side in (0, nu):   # rake edges
        for j in range(len(rows) - 1):
            pass
        faces.append(tuple([bot[0][side]] + [r[side] for r in rows] + [bot[1][side]]) if side == nu else
                     tuple([bot[1][side]] + [r[side] for r in reversed(rows)] + [bot[0][side]]))
    ob = mesh_obj(name, verts, faces, mat)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()
    set_smooth(ob, True)
    # UVs: one tile = one period across, one course up: the photo texture's tiles line up with the modelled ones
    _roof_uv(ob, A, udir, vdir, 1.0)
    uvl = ob.data.uv_layers.active.data
    for l in uvl:
        l.uv = (l.uv[0] / (period * 4), l.uv[1] / (course * 4))
    return ob


def clay_hip(M, x0, x1, y0, y1, z, pitch, over=0.5, **kw):
    """Hip roof in modelled barrel tile with clay ridge / hip caps, exposed rafter tails and a stucco soffit."""
    P = []
    X0, X1, Y0, Y1 = x0 - over, x1 + over, y0 - over, y1 + over
    w, d = X1 - X0, Y1 - Y0
    rise = min(w, d) / 2 * math.tan(math.radians(pitch))
    zr = z + rise
    if w >= d:
        R0, R1 = (X0 + d / 2, (Y0 + Y1) / 2, zr), (X1 - d / 2, (Y0 + Y1) / 2, zr)
    else:
        R0, R1 = ((X0 + X1) / 2, Y0 + w / 2, zr), ((X0 + X1) / 2, Y1 - w / 2, zr)
    c00, c10, c11, c01 = (X0, Y0, z), (X1, Y0, z), (X1, Y1, z), (X0, Y1, z)
    m = M['clay']
    if w >= d:
        planes = [(c00, c10, R1, R0), (c11, c01, R0, R1), (c01, c00, R0, R0), (c10, c11, R1, R1)]
    else:
        planes = [(c01, c00, R0, R1), (c10, c11, R1, R0), (c00, c10, R0, R0), (c11, c01, R1, R1)]
    for i, (a, b, c, d_) in enumerate(planes):
        P.append(tile_plane(f'tile{i}', a, b, c, d_, m))
    lines = [(R0, R1), (c00, R0), (c10, R1 if w >= d else R0), (c11, R1), (c01, R0 if w >= d else R1)]
    for a, b in lines:
        if (Vector(a) - Vector(b)).length > 0.05:
            P += _cap_line(M, a, b, 0.2, 'clay')
    # stucco soffit and exposed rafter tails along every eave
    P.append(mesh_obj('soffit', [(X0, Y0, z - 0.03), (X0, Y1, z - 0.03), (X1, Y1, z - 0.03), (X1, Y0, z - 0.03)], [(0, 1, 2, 3)], M['wood']))
    uv_box(P[-1], 1.2)
    for (ax, ay, bx, by, ox, oy) in ((x0, y0, x1, y0, 0, -1), (x0, y1, x1, y1, 0, 1), (x0, y0, x0, y1, -1, 0), (x1, y0, x1, y1, 1, 0)):
        L = math.hypot(bx - ax, by - ay)
        n = int(L / 0.6)
        for k in range(n + 1):
            t = k / max(1, n)
            px, py = ax + (bx - ax) * t, ay + (by - ay) * t
            tail = _rafter_tail(M['wood'], over + 0.02)
            ang = math.atan2(oy, ox) - math.pi / 2
            tail.data.transform(Matrix.Rotation(ang, 4, 'Z'))
            tail.data.transform(Matrix.Translation((px, py, z - 0.03)))
            tail.data.update()
            P.append(tail)
    return P


def _rafter_tail(mat, L, w=0.07, h=0.14):
    """A rafter tail pointing along -Y from the wall (y=0) out to -L, with a carved ogee end."""
    prof = [(0, 0), (-L + 0.12, 0), (-L + 0.06, -0.02), (-L + 0.02, -0.06), (-L, -0.07), (-L, -h), (0, -h)]
    ob = prism('tail', [(p[0], p[1]) for p in prof], -w / 2, w / 2, mat, uv=0.5)
    # prism extrudes along Y with the outline in X/Z: turn so the tail runs along -Y
    ob.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Z'))
    ob.data.update()
    bevel(ob, 0.006, 1, 40)
    return apply_mods(ob)


def iron_grille(M, w, h, y=-0.06):
    """A wrought-iron window grille (reja) facing -Y over a w x h opening: bars, rails, collars and a scrolled crest."""
    P = []
    m = M['iron']
    n = max(3, int(w / 0.13))
    for i in range(n + 1):
        x = -w / 2 + w * i / n
        P.append(rbox('rb', (0.018, 0.018, h + 0.1), (x, y, h / 2), m, bev=0.003, segs=1, uv=0.3))
        for zz in (h * 0.33, h * 0.66):
            P.append(lathe('collar', [(0, 0), (0.02, 0), (0.022, 0.02), (0.02, 0.04), (0, 0.04)], 10, m))
            P[-1].location = (x, y, zz - 0.02)
            apply_xform(P[-1])
    for zz in (0.02, h * 0.5, h + 0.04):
        P.append(rbox('rr', (w + 0.06, 0.025, 0.03), (0, y, zz), m, bev=0.004, uv=0.3, uv_rot=True))
    for s in (-1, 1):   # crest scrolls
        pts = [(0, y, h + 0.06), (s * 0.08, y, h + 0.2), (s * 0.2, y, h + 0.22), (s * 0.26, y, h + 0.15), (s * 0.2, y, h + 0.1), (s * 0.14, y, h + 0.14)]
        P.append(tube('crest', pts, 0.009, m, res=8, bevel_res=2))
    return P


def balconet(M, w, y_out=0.5, z=0.0):
    """A small iron balcony on carved corbels in front of a French door (built at the wall plane y=0 facing -Y)."""
    P = []
    P.append(rbox('bslab', (w + 0.3, y_out + 0.05, 0.09), (0, -y_out / 2 + 0.02, z - 0.045), M['accent'], bev=0.015, uv=0.6))
    for s in (-1, 0, 1):
        prof = [(0, 0), (-y_out + 0.05, 0), (-y_out + 0.08, -0.06), (-0.2, -0.12), (-0.08, -0.3), (0, -0.32)]
        cor = prism('corbel', prof, -0.06, 0.06, M['accent'], uv=0.5)
        cor.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Z'))
        cor.data.transform(Matrix.Translation((s * (w / 2 - 0.05), 0, z - 0.09)))
        cor.data.update()
        P.append(cor)
    P += railing(M, (-w / 2 - 0.12, -y_out + 0.04), (w / 2 + 0.12, -y_out + 0.04), z, 0.95, 'iron', posts=False)
    for s in (-1, 1):
        P += railing(M, (s * (w / 2 + 0.12), -0.02), (s * (w / 2 + 0.12), -y_out + 0.04), z, 0.95, 'iron', posts=False)
    return P


def place_side(parts, side, x0, x1, y0, y1, along, z):
    """Move parts built facing -Y at the origin onto a wall of the box (outer plane), centred `along` the wall at height z."""
    plane = {'S': y0, 'N': y1, 'E': x1, 'W': x0}[side]
    return orient(parts, side, plane, along, z)


# ----------------------------------------------------------------------------------------------- beams and gables
def beam(name, A, B, w, h, mat, up=(0, 0, 1), uv=0.6, bev=0.006):
    """A box from point A to point B, w wide (sideways) and h tall (toward `up`), beveled."""
    A, B = Vector(A), Vector(B)
    d = (B - A)
    L = d.length
    dn = d.normalized()
    side = dn.cross(Vector(up))
    if side.length < 1e-6:
        side = dn.cross(Vector((1, 0, 0)))
    side.normalize()
    upv = side.cross(dn).normalized()
    if upv.dot(Vector(up)) < 0:
        upv = -upv
    c = [A + side * sx * w / 2 + upv * sz * h / 2 for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    verts = [tuple(p) for p in c] + [tuple(p + d) for p in c]
    faces = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    ob = mesh_obj(name, verts, faces, mat)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()
    uv_box(ob, uv)
    if bev:
        bevel(ob, bev, 2, 30)
    return ob


def _xf(objs, rot, cx, cy):
    for o in objs:
        apply_xform(o)
        o.data.transform(Matrix.Rotation(rot, 4, 'Z'))
        o.data.transform(Matrix.Translation((cx, cy, 0)))
        o.data.update()
    return objs


def gable_roof(M, x0, x1, y0, y1, z, pitch, over=0.45, rake=0.35, axis='X', mat='shingle', thick=0.14, end_mat='siding',
               caps='shingle', gutters=True, vent='louver', fascia=True, end_uv=2.0, tails=False, brackets=False, end_windows=None):
    """A gable roof. axis = ridge direction. The gable ends are walls (end_mat) up to the roof's underside; rake boards,
    rake soffits, eave soffits, fascia, gutters + downspouts, ridge cap, and a gable vent (louver / round / none)."""
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    if axis == 'X':
        hx, hy, rot = (x1 - x0) / 2, (y1 - y0) / 2, 0.0
    else:
        hx, hy, rot = (y1 - y0) / 2, (x1 - x0) / 2, math.pi / 2
    t = math.tan(math.radians(pitch))
    P = []
    X = hx + rake
    ye = hy + over
    zr = z + ye * t
    mk = M[mat]
    if mat == 'clay':
        P.append(tile_plane('rf', (-X, -ye, z), (X, -ye, z), (X, 0, zr), (-X, 0, zr), mk))
        P.append(tile_plane('rb', (X, ye, z), (-X, ye, z), (-X, 0, zr), (X, 0, zr), mk))
    else:
        P.append(roof_plane('rf', (-X, -ye, z), (X, -ye, z), (X, 0, zr), (-X, 0, zr), mk, thick))
        P.append(roof_plane('rb', (X, ye, z), (-X, ye, z), (-X, 0, zr), (X, 0, zr), mk, thick))
    P += _cap_line(M, (-X, 0, zr), (X, 0, zr), thick if mat != 'clay' else 0.2, caps if mat != 'clay' else 'clay')
    # gable walls (pentagons) at both ends, up to the roof's underside
    for s in (-1, 1):
        xx = s * hx
        pts = [(-hy, z), (hy, z), (hy, z + over * t), (0, zr - 0.01), (-hy, z + over * t)]
        xi = s * (hx - 0.25)
        verts = [(xx, py, pz) for py, pz in pts] + [(xi, py, pz) for py, pz in pts]
        faces = [tuple(range(5)), tuple(range(9, 4, -1))] + [(i, (i + 1) % 5, 5 + (i + 1) % 5, 5 + i) for i in range(5)]
        g = mesh_obj('gable', verts, faces, M[end_mat])
        bm = bmesh.new(); bm.from_mesh(g.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(g.data); bm.free()
        ew = (end_windows or {}).get(s) or []
        for (ww, wh, wz, al, kw) in ew:
            cut = cutter_box(min(xx, xi) - 0.3, max(xx, xi) + 0.3, al - ww / 2, al + ww / 2, wz, wz + wh)
            g = boolean(g, cut)
        uv_box(g, end_uv)
        P.append(g)
        for (ww, wh, wz, al, kw) in ew:
            P += orient(window_unit(M, ww, wh, t=0.25, **kw), 'E' if s > 0 else 'W', xx, al, wz)
        # rake boards, rake soffit
        for sy in (-1, 1):
            p_ = math.atan(t)
            th = thick if mat != 'clay' else 0.2
            bh = th + 0.1
            nrm = Vector((0, sy * math.sin(p_), math.cos(p_))) * (th - bh / 2)
            a = Vector((s * (X + 0.02), sy * (ye + 0.02), z)) + nrm
            b = Vector((s * (X + 0.02), 0, zr)) + nrm
            if fascia:
                P.append(beam('rake', a, b, 0.045, bh, M['trim'], up=(0, sy, 1), uv=0.8))
            sof = mesh_obj('rsof', [(s * hx, sy * ye, z - 0.01), (s * X, sy * ye, z - 0.01), (s * X, 0, zr - 0.01), (s * hx, 0, zr - 0.01)],
                           [(0, 1, 2, 3)], M['trim'])
            uv_box(sof, 0.8)
            P.append(sof)
        if vent and hy * t > 1.4:
            P += gable_vent(M, 'E' if s > 0 else 'W', s * hx, 0, z + over * t + 0.25 + (hy * t - 1.4) * 0.35)
        if brackets:   # craftsman knee braces under the rake
            for sy in (-1, 1):
                for f in (0.35, 0.92):
                    yy = sy * hy * f
                    zz = z + (ye - abs(yy)) * t
                    P.append(beam('kb', (s * hx, yy, zz - 0.62), (s * (X - 0.08), yy, zz - 0.06), 0.09, 0.09, M['trim'], up=(0, 1, 0), uv=0.5))
                    P.append(beam('kbt', (s * hx, yy, zz - 0.08), (s * (X - 0.04), yy, zz - 0.08), 0.1, 0.12, M['trim'], up=(0, 0, 1), uv=0.5))
    # eave soffits, fascia, gutters (front and back)
    for sy in (-1, 1):
        sof = mesh_obj('esof', [(-X, sy * hy, z - 0.01), (X, sy * hy, z - 0.01), (X, sy * ye, z - 0.01), (-X, sy * ye, z - 0.01)],
                       [(0, 1, 2, 3)], M['trim'])
        uv_box(sof, 0.8)
        P.append(sof)
        if fascia:
            P.append(beam('fascia', (-X, sy * (ye + 0.02), z + 0.03), (X, sy * (ye + 0.02), z + 0.03), 0.04, 0.22, M['trim'], uv=0.8))
        if tails:
            n = int(2 * X / 0.6)
            for k in range(n + 1):
                xx = -X + 2 * X * k / n
                P.append(beam('tail', (xx, sy * hy, z + over * t - 0.05), (xx, sy * (ye + 0.06), z - 0.06), 0.06, 0.14, M['trim'], up=(0, 0, 1), uv=0.5))
        if gutters:
            g = _gutter(M, Vector((-X, sy * (ye + 0.1), z + 0.04)), Vector((X, sy * (ye + 0.1), z + 0.04)))
            P += g
            for s in (-1, 1):
                top = Vector((s * (hx + 0.1), sy * (ye + 0.1), z))
                wall = Vector((s * (hx + 0.1), sy * (hy - 0.0) + sy * 0.06, z - 0.45))
                bot = Vector((s * (hx + 0.1), sy * hy + sy * 0.06, 0.22))
                P.append(poly_tube('ds', [top, top + Vector((0, 0, -0.12)), wall, bot, bot + Vector((0, sy * 0.28, -0.16))], 0.04, M['gutter'],
                                   closed=False, sides=10))
                P.append(rbox('splash', (0.3, 0.6, 0.06), (bot.x, bot.y + sy * 0.5, 0.03), M['concrete'], bev=0.01, uv=0.5))
    return _xf(P, rot, cx, cy)


def _place_gable(o, s, hy, z, over, t):
    """Parts built on an X/Z plane facing -Y are turned to face out of the gable end at x = s*hx (set later by _xf)."""
    return o


def _vent_parts(M):
    return []


def _oculus(M):
    return []


def gable_vent(M, side, plane, along, z, w=0.7, h=0.9):
    """A louvred, triangle-topped gable vent on a wall face (side/plane as place_side)."""
    parts = [rbox('gvf', (w + 0.16, 0.05, 0.08), (0, -0.025, 0.04), M['trim'], bev=0.006, uv=0.4, uv_rot=True)]
    for s in (-1, 1):
        parts.append(rbox('gvj', (0.08, 0.05, h), (s * (w / 2 + 0.04), -0.025, h / 2), M['trim'], bev=0.006, uv=0.4))
    n = int(h / 0.075)
    for i in range(n):
        sl = rbox('gvs', (w, 0.012, 0.07), (0, 0, 0), M['trim'], bev=0.002, segs=1, uv=0.4, uv_rot=True)
        sl.data.transform(Matrix.Rotation(math.radians(-40), 4, 'X'))
        sl.data.transform(Matrix.Translation((0, -0.02, 0.11 + i * 0.075)))
        parts.append(sl)
    parts.append(prism('gvh', [(-w / 2 - 0.1, h), (w / 2 + 0.1, h), (0, h + 0.3)], -0.06, 0.0, M['trim'], uv=0.4))
    parts.append(mesh_obj('gvb', [(-w / 2, 0.02, 0.05), (w / 2, 0.02, 0.05), (w / 2, 0.02, h), (-w / 2, 0.02, h)], [(0, 3, 2, 1)], M['interior']))
    return orient(parts, side, plane, along, z)


def shed_roof(M, x0, x1, y_wall, y_out, z_wall, z_out, mat='shingle', thick=0.12, rake=0.2, gutter=True):
    """A lean-to / porch roof from a wall (y_wall, z_wall) down to its outer edge (y_out, z_out), with fascia, rake
    boards, a beadboard ceiling under it and a gutter at the low edge."""
    P = []
    X0, X1 = x0 - rake, x1 + rake
    if mat == 'clay':
        P.append(tile_plane('pr', (X0, y_out, z_out), (X1, y_out, z_out), (X1, y_wall, z_wall), (X0, y_wall, z_wall), M[mat]))
    else:
        P.append(roof_plane('pr', (X0, y_out, z_out), (X1, y_out, z_out), (X1, y_wall, z_wall), (X0, y_wall, z_wall), M[mat], thick))
    sy = 1 if y_out > y_wall else -1
    P.append(beam('pfascia', (X0, y_out + sy * 0.02, z_out + 0.02), (X1, y_out + sy * 0.02, z_out + 0.02), 0.04, 0.22, M['trim'], uv=0.8))
    for xx in (X0 - 0.02, X1 + 0.02):
        P.append(beam('prake', (xx, y_out, z_out + thick - 0.11), (xx, y_wall, z_wall + thick - 0.11), 0.045, 0.24, M['trim'], up=(0, 0, 1), uv=0.8))
    ceil = mesh_obj('pceil', [(X0, y_out, z_out - 0.02), (X1, y_out, z_out - 0.02), (X1, y_wall, z_wall - 0.02), (X0, y_wall, z_wall - 0.02)],
                    [(0, 3, 2, 1) if sy < 0 else (0, 1, 2, 3)], M['board'])
    uv_box(ceil, 1.0, rot90=True)
    P.append(ceil)
    if gutter:
        P += _gutter(M, Vector((X0, y_out + sy * 0.1, z_out + 0.02)), Vector((X1, y_out + sy * 0.1, z_out + 0.02)))
    return P


def porch(M, x0, x1, y_wall, depth, floor_z, top_z, cols=4, col='tapered', pier=None, rail='baluster', deck='deck', steps_at=None,
          steps_w=1.6, beam_h=0.3, skirt='lattice', rail_skip=None, rim=True):
    """A front porch along a wall at y_wall (front = -Y side), `depth` deep: deck floor with a nosed edge, a skirt
    (lattice or masonry) under it, columns (optionally on masonry piers) carrying a built-up beam, railings between
    the columns except at the steps, and the steps. Returns parts; the roof is separate (shed_roof / gable)."""
    P = []
    yo = y_wall - depth
    P.append(rbox('pdeck', (x1 - x0, depth, 0.06), ((x0 + x1) / 2, y_wall - depth / 2, floor_z - 0.03), M[deck], bev=0.006, uv=1.2, uv_rot=True))
    P.append(rbox('pnose', (x1 - x0 + 0.06, 0.06, 0.05), ((x0 + x1) / 2, yo - 0.0, floor_z - 0.025), M[deck], bev=0.012, uv=1.0, uv_rot=True))
    if rim:
        P.append(rbox('prim', (x1 - x0, 0.04, floor_z - 0.08), ((x0 + x1) / 2, yo + 0.04, (floor_z - 0.08) / 2), M['trim'], bev=0.004, uv=0.8))
    else:
        P.append(rbox('prim', (x1 - x0, 0.06, 0.3), ((x0 + x1) / 2, yo + 0.04, floor_z - 0.15), M['trim'], bev=0.006, uv=0.8, uv_rot=True))
    if not rim:
        pass
    elif skirt == 'lattice':
        n = int((x1 - x0) / 0.09)
        for i in range(n):
            xx = x0 + (i + 0.5) * (x1 - x0) / n
            for sgn in (-1, 1):
                P.append(beam('lat', (xx - 0.12, yo + 0.05 + 0.005 * sgn, 0.02), (xx + 0.12, yo + 0.05 + 0.005 * sgn, floor_z - 0.12), 0.03, 0.008,
                              M['trim'], up=(0, -1, 0), uv=0.3, bev=0) if sgn < 0 else
                         beam('lat', (xx + 0.12, yo + 0.06, 0.02), (xx - 0.12, yo + 0.06, floor_z - 0.12), 0.03, 0.008, M['trim'], up=(0, -1, 0), uv=0.3, bev=0))
    elif skirt:
        P.append(rbox('pskirt', (x1 - x0, 0.2, floor_z - 0.06), ((x0 + x1) / 2, yo + 0.14, (floor_z - 0.06) / 2), M[skirt], bev=0.01, uv=1.0))
    xs = [x0 + 0.15 + (x1 - x0 - 0.3) * i / (cols - 1) for i in range(cols)]
    cz0 = floor_z
    for x in xs:
        if pier:
            P.append(rbox('pier', (0.5, 0.5, 0.95), (x, yo + 0.25, floor_z + 0.475), M[pier], bev=0.012, uv=0.8))
            P.append(rbox('piercap', (0.58, 0.58, 0.08), (x, yo + 0.25, floor_z + 0.99), M['concrete'], bev=0.012, uv=0.6))
            cz0 = floor_z + 1.03
        P += column(M, x, yo + 0.25, cz0, top_z - beam_h, kind=col, r=0.13)
    P.append(rbox('pbeam', (x1 - x0 + 0.1, 0.24, beam_h), ((x0 + x1) / 2, yo + 0.25, top_z - beam_h / 2), M['trim'], bev=0.01, uv=0.8, uv_rot=True))
    P.append(rbox('pbeamc', (x1 - x0 + 0.18, 0.32, 0.06), ((x0 + x1) / 2, yo + 0.25, top_z - 0.03), M['trim'], bev=0.01, uv=0.8, uv_rot=True))
    if rail:
        rz = floor_z
        for i in range(len(xs) - 1):
            a, b = xs[i] + (0.28 if pier else 0.15), xs[i + 1] - (0.28 if pier else 0.15)
            mid = (xs[i] + xs[i + 1]) / 2
            if steps_at is not None and abs(mid - steps_at) < (xs[i + 1] - xs[i]) / 2:
                continue
            if rail_skip and i in rail_skip:
                continue
            if pier:
                continue
            P += railing(M, (a, yo + 0.25), (b, yo + 0.25), rz, 0.9, rail, posts=False)
        for x in (x0 + 0.15, x1 - 0.15):   # side rails back to the wall
            if not pier:
                P += railing(M, (x, yo + 0.4), (x, y_wall - 0.1), rz, 0.9, rail, posts=False)
    if steps_at is not None:
        n = max(1, int(round(floor_z / 0.18)))
        P += steps(M, steps_at, yo, steps_w, floor_z, n, depth=0.3, mat=deck if deck != 'deck' else 'deck', cheeks=False)
        if rail:
            for s in (-1, 1):
                xx = steps_at + s * (steps_w / 2 + 0.05)
                P.append(beam('srail', (xx, yo + 0.05, floor_z + 0.9), (xx, yo - n * 0.3, 0.9), 0.06, 0.05, M[('trim' if rail != 'iron' else 'iron')], uv=0.4))
                P.append(rbox('snewel', (0.12, 0.12, 1.0), (xx, yo - n * 0.3 + 0.06, 0.5), M[('trim' if rail != 'iron' else 'iron')], bev=0.01, uv=0.4))
    return P


# --------------------------------------------------------------------------------------- battens, slats, cornices
def battens(M, side, box, z0, z1, openings=(), spacing=0.4, w=0.06, d=0.03, mat='trim'):
    """Board-and-batten: modelled vertical battens on one wall face, broken around the openings on that side."""
    x0, x1, y0, y1 = box
    a0, a1 = (x0, x1) if side in 'SN' else (y0, y1)
    P = []
    n = int((a1 - a0) / spacing)
    ops = [o for o in openings if o.side == side]
    for i in range(1, n):
        a = a0 + (a1 - a0) * i / n
        segs = [(z0, z1)]
        for o in ops:
            if o.a0 - 0.12 < a < o.a1 + 0.12:
                ns = []
                for s0, s1 in segs:
                    lo, hi = o.z0 - 0.08, o.top + 0.2
                    if s0 < lo:
                        ns.append((s0, min(s1, lo)))
                    if s1 > hi:
                        ns.append((max(s0, hi), s1))
                segs = ns
        for s0, s1 in segs:
            if s1 - s0 < 0.1:
                continue
            b = rbox('bat', (w, d, s1 - s0), (0, -d / 2, (s0 + s1) / 2), M[mat], bev=0.005, segs=2, uv=0.6)
            # along-wall coordinate: S/N faces run along X; local x=0 is moved to `a` by orient
            P += orient([b], side, {'S': y0, 'N': y1, 'E': x1, 'W': x0}[side], a, 0.0)
    return P


def slats(M, side, box, a0, a1, z0, z1, pitch=0.09, w=0.055, d=0.045, mat='wood'):
    """Vertical timber slat cladding over a wall region (a0..a1 along the wall), with a dark backing behind the gaps."""
    x0, x1, y0, y1 = box
    plane = {'S': y0, 'N': y1, 'E': x1, 'W': x0}[side]
    P = []
    n = int((a1 - a0) / pitch)
    for i in range(n + 1):
        a = a0 + (a1 - a0) * i / n
        b = rbox('slat', (w, d, z1 - z0), (0, -d / 2 - 0.01, (z0 + z1) / 2), M[mat], bev=0.004, segs=1, uv=0.8)
        P += orient([b], side, plane, a, 0.0)
    back = mesh_obj('slatback', [(-(a1 - a0) / 2, -0.004, z0), ((a1 - a0) / 2, -0.004, z0), ((a1 - a0) / 2, -0.004, z1), (-(a1 - a0) / 2, -0.004, z1)],
                    [(0, 1, 2, 3)], M['frame_dark'])
    P += orient([back], side, plane, (a0 + a1) / 2, 0.0)
    return P


def cornice(M, box, z, depth=0.28, kind='box', dentils=True):
    """A classical box cornice round the top of the walls: frieze, bed mould, dentil course, corona and cyma."""
    x0, x1, y0, y1 = box
    P = []
    for (d_, h, zz) in ((0.04, 0.3, z - 0.15), (0.1, 0.06, z - 0.03), (depth, 0.12, z + 0.06), (depth + 0.05, 0.06, z + 0.15)):
        P.append(shell('corn', x0 - d_, x1 + d_, y0 - d_, y1 + d_, zz - h / 2, zz + h / 2, M['trim'], [], t=0.3 + d_, uv=0.8, bev=0.01))
    if dentils:
        for side, (a0, a1) in (('S', (x0, x1)), ('N', (x0, x1)), ('E', (y0, y1)), ('W', (y0, y1))):
            n = int((a1 - a0) / 0.14)
            for i in range(n):
                a = a0 + (i + 0.5) * (a1 - a0) / n
                dn = rbox('dent', (0.07, 0.08, 0.1), (0, -0.04 - 0.1, 0), M['trim'], bev=0.004, segs=1, uv=0.3)
                P += orient([dn], side, {'S': y0, 'N': y1, 'E': x1, 'W': x0}[side], a, z - 0.07)
    return P


def porthole(M, d, frame='frame_dark', t=0.26):
    """A round window d across (opening bottom at z=0): a ring frame, glass, a cross bar and the dim room behind."""
    r = d / 2
    P = []
    ring_ = lathe('port', [(r - 0.07, -0.02), (r + 0.02, -0.02), (r + 0.02, 0.12), (r - 0.07, 0.12)], 40, M[frame], uv=None)
    ring_.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
    ring_.data.transform(Matrix.Translation((0, 0.06, r)))
    P.append(ring_)
    verts = [(0, 0.09, r)] + [(math.cos(2 * math.pi * i / 40) * (r - 0.06), 0.09, r + math.sin(2 * math.pi * i / 40) * (r - 0.06)) for i in range(40)]
    P.append(mesh_obj('pglass', verts, [(0, i % 40 + 1, (i + 1) % 40 + 1) for i in range(40)], M['glass']))
    P.append(rbox('pbar', (2 * r - 0.1, 0.03, 0.03), (0, 0.08, r), M[frame], bev=0.004, uv=0.3))
    P.append(rbox('pbar', (0.03, 0.03, 2 * r - 0.1), (0, 0.08, r), M[frame], bev=0.004, uv=0.3))
    P.append(mesh_obj('room', [(-r, t + 0.6, -0.1), (r, t + 0.6, -0.1), (r, t + 0.6, d + 0.1), (-r, t + 0.6, d + 0.1)], [(0, 3, 2, 1)], M['interior']))
    return P


def glass_block(M, w, h, cell=0.19):
    """A glass-block panel (built at the origin facing -Y, opening bottom z=0): modelled blocks with mortar joints behind."""
    P = []
    nx, nz = max(1, int(w / cell)), max(1, int(h / cell))
    cw, ch = w / nx, h / nz
    for i in range(nx):
        for j in range(nz):
            P.append(rbox('gb', (cw - 0.012, 0.08, ch - 0.012), (-w / 2 + (i + 0.5) * cw, 0.1, (j + 0.5) * ch), M['glassblock'], bev=0.012, segs=2, uv=0.2))
    P.append(mesh_obj('gbm', [(-w / 2, 0.14, 0), (w / 2, 0.14, 0), (w / 2, 0.14, h), (-w / 2, 0.14, h)], [(0, 3, 2, 1)], M['concrete']))
    return P


def eyebrow(M, side, box, a0, a1, z, depth=0.55, t=0.08, wrap=None):
    """A thin cast-concrete eyebrow ledge on a wall from a0 to a1 at height z; wrap=('E', length) continues it round a corner."""
    x0, x1, y0, y1 = box
    plane = {'S': y0, 'N': y1, 'E': x1, 'W': x0}[side]
    b = rbox('brow', (a1 - a0, depth, t), (0, -depth / 2, 0), M['accent'], bev=0.02, segs=2, uv=0.8, uv_rot=True)
    P = orient([b], side, plane, (a0 + a1) / 2, z)
    return P
