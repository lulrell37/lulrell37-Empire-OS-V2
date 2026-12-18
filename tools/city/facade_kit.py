"""Downtown facade kit for Empire City (Blender, run headless):

    blender -b -t 2 --python tools/city/facade_kit.py -- [--preview-only] [--style=deco]

The downtown buildings are photo-textured boxes; this kit is what covers them up close. Every piece is one bay of a facade,
modelled for real (recessed windows with frames, sashes, muntins and sills, eyebrow ledges, soldier-course heads, cast-iron
storefronts, curtain-wall mullions and spandrels, fluted fins, bracketed cornices), in four styles:

    deco    Miami / South Beach Art Deco: pastel stucco, eyebrows, fluted fins, porthole-free casements, terrazzo base
    brick   brick loft / warehouse: brick, stone sills, soldier heads, cast-iron storefronts, a bracketed cornice
    modern  concrete modern: deep reveals, ribbon windows, thin fins, metal coping
    glass   glass tower: curtain wall bays with mullion caps and spandrels

Per style: <s>_bay (an upper floor bay), <s>_shop (a ground-floor storefront bay), <s>_corner (the strip that turns a corner,
one floor tall), <s>_cornice (one bay of the crown). A bay is BAY_W wide and FLOOR_H tall; the game stretches a bay a little
to fit a wall exactly. Frame: the wall's outer plane is y=0 facing -Y (glTF +Z), the piece's bottom z=0, centred on x=0.
Paint materials (paint_wall_*, paint_trim, paint_accent) are near white; the game tints them per building.
Output: assets/models/city/facade_kit.glb (one node per piece) + catalog.json + previews in scratch/office-look3/out/city.
"""
import os
import sys
import math
import json

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'homes'))
sys.path.insert(0, os.path.join(HERE, '..', 'interiors'))
import bpy
from mathutils import Vector, Matrix
import common as C
import homekit as K
from homekit import rbox, cutter_box, window_unit, door_unit, boolean, join, prism, lathe, apply_xform

ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
OUT = os.path.join(ROOT, 'assets', 'models', 'city')
PREV = os.path.join(ROOT, 'scratch', 'office-look3', 'out', 'city')
BAY_W, FLOOR_H, T = 3.0, 3.6, 0.3


def mats():
    M = K.mats()
    M['terrazzo'] = C.pbr('terrazzo_base', asset='Concrete034', tint=(0.92, 0.88, 0.82), contrast=0.6, rough=0.35, normal=0.4)
    M['alum'] = C.pbr('alum', color=(0.62, 0.64, 0.66), rough=0.32, metal=1.0, rough_tex=False, normal_tex=False)
    M['spandrel'] = C.pbr('spandrel', color=(0.1, 0.12, 0.14), rough=0.18, metal=0.6, rough_tex=False, normal_tex=False)
    M['castiron'] = C.pbr('castiron', color=(0.07, 0.08, 0.08), rough=0.45, metal=0.5, rough_tex=False, normal_tex=False)
    # awning canvas: the coloured stripes take the building's accent colour in the game, the others stay off-white
    M['canvas'] = C.pbr('paint_accent_canvas', asset='Fabric030', tint=(1.0, 1.0, 1.0), contrast=0.5, rough=0.92, normal=0.9)
    M['canvas_w'] = C.pbr('canvas_white', asset='Fabric030', tint=(0.94, 0.92, 0.86), contrast=0.5, rough=0.92, normal=0.9)
    M['chrome'] = C.pbr('chrome_trim', color=(0.86, 0.87, 0.9), rough=0.08, metal=1.0, rough_tex=False, normal_tex=False)
    M['balglass'] = C.pbr('balcony_glass', color=(0.42, 0.55, 0.58), rough=0.04, metal=0.1, alpha=0.4, rough_tex=False, normal_tex=False)
    return M


def panel(M, mat, w, h, holes, t=T, uv=1.6):
    """A wall panel w x h, outer face y=0, back y=t, with the openings [(x0, x1, z0, z1)] cut through."""
    p = rbox('panel', (w, t, h), (0, t / 2, h / 2), M[mat], bev=0.0, uv=0)
    if holes:
        cuts = [cutter_box(a, b, -0.3, t + 0.3, z0, z1) for (a, b, z0, z1) in holes]
        p = boolean(p, join(cuts, 'cuts'))
    C.uv_box(p, uv)
    return p


def back(M, w, h, t=T):
    """The dim room seen through the glass: a back wall and a ceiling strip, so windows aren't see-through."""
    # just behind the wall (the game's building box sits ~6 cm further in, so this must stay in front of it)
    return [C.mesh_obj('room', [(-w / 2, t + 0.03, 0), (w / 2, t + 0.03, 0), (w / 2, t + 0.03, h), (-w / 2, t + 0.03, h)], [(0, 3, 2, 1)], M['interior'])]


def at(parts, x=0.0, z=0.0, y=0.0):
    for o in parts:
        apply_xform(o)
        o.data.transform(Matrix.Translation((x, y, z)))
        o.data.update()
    return parts


# --------------------------------------------------------------------------------------------------------- Art Deco
def deco_bay(M):
    P = []
    ww, wh, z0 = 1.9, 1.75, 0.85
    P.append(panel(M, 'stucco', BAY_W, FLOOR_H, [(-ww / 2, ww / 2, z0, z0 + wh)], uv=2.2))
    P += at(window_unit(M, ww, wh, style='casement', grid=(3, 2), frame='trim', casing='thin', sill=True, recess=0.16, curtain=True, t=T), z=z0)
    # the eyebrow ledge over the window: thin cast concrete, rounded front edge, with a drip groove
    P.append(rbox('brow', (ww + 0.7, 0.5, 0.07), (0, -0.25, z0 + wh + 0.22), M['accent'], bev=0.025, segs=3, uv=0.8, uv_rot=True))
    P.append(rbox('browdrip', (ww + 0.66, 0.02, 0.02), (0, -0.44, z0 + wh + 0.175), M['accent'], bev=0.004, uv=0.3))
    # speed lines: three raised bands at the sill line
    for i in range(3):
        P.append(rbox('speed', (BAY_W, 0.04, 0.045), (0, -0.02, 0.32 + i * 0.1), M['accent'], bev=0.012, uv=0.8, uv_rot=True))
    return P


def deco_shop(M):
    P = []
    gw, gh, z0 = 2.5, 2.55, 0.45
    P.append(panel(M, 'stucco', BAY_W, FLOOR_H, [(-gw / 2, gw / 2, z0, z0 + gh)], uv=2.2))
    P += at(window_unit(M, gw, gh, style='fixed', grid=(2, 1), frame='frame_dark', casing='thin', sill=False, recess=0.12, curtain=False, t=T), z=z0)
    P += back(M, gw, z0 + gh)
    # terrazzo base course and a polished bulkhead under the glass
    P.append(rbox('base', (BAY_W + 0.02, 0.06, 0.45), (0, -0.03, 0.225), M['terrazzo'], bev=0.01, uv=0.8))
    # a canvas-free cantilevered canopy slab with a neon-ready fascia
    P.append(rbox('canopy', (BAY_W + 0.02, 0.95, 0.12), (0, -0.475, z0 + gh + 0.25), M['accent'], bev=0.02, segs=2, uv=1.0, uv_rot=True))
    P.append(rbox('canfas', (BAY_W + 0.02, 0.05, 0.22), (0, -0.95, z0 + gh + 0.2), M['trim'], bev=0.01, uv=0.8, uv_rot=True))
    return P


def deco_corner(M):
    P = []
    # a fluted fin pilaster: a rounded-front pier with three vertical flutes standing proud
    # plan outline (x, depth out from the wall), extruded up: prism takes an X/Z outline extruded along Y, so build it lying
    # down and turn it +90 degrees about X (its Z becomes -Y, out from the wall; its Y becomes up)
    prof = [(-0.3, 0.0), (0.3, 0.0), (0.3, 0.2)] + [(0.3 * math.cos(a), 0.2 + 0.18 * math.sin(a)) for a in [i * math.pi / 10 for i in range(1, 10)]] + [(-0.3, 0.2)]
    fin = K.prism('fin', prof, 0.0, FLOOR_H, M['stucco'], uv=1.0)
    fin.rotation_euler = (math.pi / 2, 0, 0)
    P.append(fin)
    for dx in (-0.14, 0.0, 0.14):
        P.append(rbox('flute', (0.06, 0.05, FLOOR_H - 0.1), (dx, -0.38, FLOOR_H / 2), M['accent'], bev=0.02, segs=2, uv=0.5))
    return P


def deco_cornice(M):
    P = []
    # stepped parapet: three set-back bands, a rounded coping and a raised chevron band
    for i, (d, z, h) in enumerate(((0.18, 0.0, 0.5), (0.1, 0.5, 0.35), (0.04, 0.85, 0.3))):
        P.append(rbox('step', (BAY_W, d + 0.02, h), (0, -d / 2, z + h / 2), M['stucco'], bev=0.015, uv=1.4, uv_rot=True))
    P.append(rbox('cope', (BAY_W, 0.36, 0.08), (0, 0.08, 1.19), M['accent'], bev=0.03, segs=3, uv=0.8, uv_rot=True))
    for i in range(6):   # chevron relief on the lower band
        x = -BAY_W / 2 + 0.25 + i * 0.5
        P.append(prism('chev', [(x - 0.2, 0.12), (x, 0.38), (x + 0.2, 0.12), (x + 0.2, 0.2), (x, 0.46), (x - 0.2, 0.2)], -0.22, -0.18, M['accent'], uv=0.4))
    return P


# --------------------------------------------------------------------------------------------------------- brick loft
def brick_bay(M):
    P = []
    ww, wh, z0 = 1.25, 2.15, 0.8
    P.append(panel(M, 'brick', BAY_W, FLOOR_H, [(-ww / 2, ww / 2, z0, z0 + wh)], uv=1.1))
    P += at(window_unit(M, ww, wh, style='dh', grid=(1, 1), frame='trim', casing='brick', sill=True, recess=0.2, curtain=True, t=T), z=z0)
    # stone sill course and a lintel band, the pilasters either side standing proud
    for x in (-BAY_W / 2 + 0.17, BAY_W / 2 - 0.17):
        P.append(rbox('pier', (0.34, 0.08, FLOOR_H), (x, -0.04, FLOOR_H / 2), M['brick'], bev=0.004, uv=1.1))
    P.append(rbox('sillcourse', (BAY_W, 0.1, 0.12), (0, -0.05, z0 - 0.08), M['concrete'], bev=0.01, uv=0.8, uv_rot=True))
    return P


def brick_shop(M):
    P = []
    gw, gh, z0 = 2.55, 2.45, 0.55
    P.append(panel(M, 'brick', BAY_W, FLOOR_H, [(-gw / 2, gw / 2, z0, z0 + gh)], uv=1.1))
    P += at(window_unit(M, gw, gh * 0.72, style='fixed', grid=(2, 1), frame='castiron', casing='thin', sill=False, recess=0.1, curtain=False, t=T), z=z0)
    P += at(window_unit(M, gw, gh * 0.26, style='fixed', grid=(6, 1), frame='castiron', casing='thin', sill=False, recess=0.1, curtain=False, t=T), z=z0 + gh * 0.74)
    P += back(M, gw, z0 + gh)
    # cast-iron columns either side with a capital, a panelled bulkhead, and the sign band above
    for x in (-gw / 2 - 0.1, gw / 2 + 0.1):
        P.append(rbox('col', (0.2, 0.16, z0 + gh), (x, -0.08, (z0 + gh) / 2), M['castiron'], bev=0.015, segs=2, uv=0.4))
        P.append(rbox('cap', (0.3, 0.22, 0.12), (x, -0.1, z0 + gh + 0.04), M['castiron'], bev=0.02, segs=2, uv=0.3))
    P.append(rbox('bulk', (gw, 0.06, z0), (0, -0.0, z0 / 2), M['castiron'], bev=0.01, uv=0.4))
    for x in (-gw / 4, gw / 4):
        P.append(rbox('bulkp', (gw / 2 - 0.2, 0.03, z0 - 0.18), (x, -0.04, z0 / 2), M['castiron'], bev=0.012, segs=2, uv=0.4))
    P.append(rbox('signband', (BAY_W, 0.12, 0.5), (0, -0.06, FLOOR_H - 0.3), M['castiron'], bev=0.015, uv=0.8))
    return P


def brick_corner(M):
    P = []
    # brick quoins: alternating long and short stone blocks up the corner, on a brick pier
    P.append(rbox('qpier', (0.5, 0.42, FLOOR_H), (0, -0.21, FLOOR_H / 2), M['brick'], bev=0.004, uv=1.1))
    n = 6
    for i in range(n):
        w = 0.62 if i % 2 == 0 else 0.42
        P.append(rbox('quoin', (w, 0.46, FLOOR_H / n - 0.04), (0, -0.21, (i + 0.5) * FLOOR_H / n), M['concrete'], bev=0.012, segs=2, uv=0.5))
    return P


def brick_cornice(M):
    P = []
    # frieze band, a row of scroll brackets, the corona and the cymatium: a cast-metal loft cornice
    P.append(rbox('frieze', (BAY_W, 0.08, 0.55), (0, -0.04, 0.28), M['trim'], bev=0.01, uv=0.8, uv_rot=True))
    P.append(rbox('corona', (BAY_W, 0.6, 0.16), (0, -0.3, 0.86), M['trim'], bev=0.015, segs=2, uv=0.8, uv_rot=True))
    P.append(rbox('cyma', (BAY_W, 0.68, 0.07), (0, -0.33, 0.97), M['trim'], bev=0.025, segs=3, uv=0.8, uv_rot=True))
    for x in (-1.0, 0.0, 1.0):
        prof = [(0, 0.78), (-0.52, 0.78), (-0.52, 0.68), (-0.3, 0.6), (-0.18, 0.38), (-0.08, 0.2), (0, 0.18)]
        b = prism('bracket', prof, -0.07, 0.07, M['trim'], uv=0.4)
        b.rotation_euler = (0, 0, math.pi / 2)
        b.location = (x, 0, 0)
        P.append(b)
    for i in range(int(BAY_W / 0.2)):
        P.append(rbox('dentil', (0.1, 0.08, 0.1), (-BAY_W / 2 + 0.1 + i * 0.2, -0.1, 0.62), M['trim'], bev=0.006, uv=0.3))
    return P


# --------------------------------------------------------------------------------------------------------- modern concrete
def modern_bay(M):
    P = []
    ww, wh, z0 = 2.5, 1.95, 0.75
    P.append(panel(M, 'concrete', BAY_W, FLOOR_H, [(-ww / 2, ww / 2, z0, z0 + wh)], uv=2.6))
    P += at(window_unit(M, ww, wh, style='fixed', grid=(2, 1), frame='frame_dark', casing='thin', sill=False, recess=0.24, curtain=True, t=T), z=z0)
    # a projecting concrete frame round the window, and a fin on one side
    for (sx, sz, x, z) in ((ww + 0.3, 0.12, 0, z0 - 0.06), (ww + 0.3, 0.12, 0, z0 + wh + 0.06)):
        P.append(rbox('surround', (sx, 0.3, sz), (x, -0.15, z), M['concrete'], bev=0.012, segs=2, uv=1.0, uv_rot=True))
    for x in (-ww / 2 - 0.09, ww / 2 + 0.09):
        P.append(rbox('surround', (0.12, 0.3, wh + 0.24), (x, -0.15, z0 + wh / 2), M['concrete'], bev=0.012, segs=2, uv=1.0))
    P.append(rbox('fin', (0.08, 0.55, FLOOR_H), (BAY_W / 2 - 0.1, -0.275, FLOOR_H / 2), M['alum'], bev=0.01, uv=0.6))
    return P


def modern_shop(M):
    P = []
    gw, gh, z0 = 2.8, 3.15, 0.1
    P.append(panel(M, 'concrete', BAY_W, FLOOR_H, [(-gw / 2, gw / 2, z0, z0 + gh)], uv=2.6))
    P += at(window_unit(M, gw, gh, style='fixed', grid=(2, 1), frame='frame_dark', casing='thin', sill=False, recess=0.08, curtain=False, t=T), z=z0)
    P += back(M, gw, z0 + gh)
    P.append(rbox('canopy', (BAY_W + 0.02, 1.4, 0.1), (0, -0.7, FLOOR_H - 0.25), M['alum'], bev=0.015, uv=0.8, uv_rot=True))
    return P


def modern_corner(M):
    return [rbox('cfin', (0.6, 0.3, FLOOR_H), (0, -0.15, FLOOR_H / 2), M['concrete'], bev=0.01, segs=2, uv=1.0)]


def modern_cornice(M):
    return [rbox('cope', (BAY_W, 0.36, 0.12), (0, -0.06, 0.6), M['alum'], bev=0.01, uv=0.8, uv_rot=True),
            rbox('attic', (BAY_W, 0.12, 0.6), (0, -0.06, 0.3), M['concrete'], bev=0.01, uv=2.0, uv_rot=True)]


# --------------------------------------------------------------------------------------------------------- glass curtain wall
def glass_bay(M, shop=False):
    P = []
    sp = 0.0 if shop else 0.95     # spandrel height (opaque band hiding the slab edge)
    # glass, spandrel, and the dim room behind
    P.append(C.mesh_obj('glz', [(-BAY_W / 2, 0.1, sp), (BAY_W / 2, 0.1, sp), (BAY_W / 2, 0.1, FLOOR_H), (-BAY_W / 2, 0.1, FLOOR_H)], [(0, 1, 2, 3)], M['glass']))
    if sp:
        P.append(rbox('span', (BAY_W, 0.05, sp), (0, 0.12, sp / 2), M['spandrel'], bev=0.0, uv=0.8))
    P += back(M, BAY_W, FLOOR_H, t=0.1)
    # mullions (vertical, with deep pressure caps) and transoms
    for x in (-BAY_W / 2, 0.0, BAY_W / 2):
        P.append(rbox('mull', (0.07, 0.14, FLOOR_H), (x, 0.06, FLOOR_H / 2), M['alum'], bev=0.006, uv=0.4))
        P.append(rbox('mcap', (0.05, 0.12, FLOOR_H), (x, -0.06, FLOOR_H / 2), M['alum'], bev=0.012, segs=2, uv=0.4))
    for z in ((0.02, sp, FLOOR_H - 0.02) if sp else (0.02, FLOOR_H - 0.02)):
        P.append(rbox('tran', (BAY_W, 0.12, 0.06), (0, 0.05, z), M['alum'], bev=0.006, uv=0.4, uv_rot=True))
    if shop:
        P.append(rbox('canopy', (BAY_W + 0.02, 1.6, 0.08), (0, -0.8, FLOOR_H - 0.3), M['glass'], bev=0.0, uv=0.8))
        P.append(rbox('canfr', (BAY_W + 0.02, 0.08, 0.14), (0, -1.6, FLOOR_H - 0.3), M['alum'], bev=0.01, uv=0.4, uv_rot=True))
    return P


def glass_corner(M):
    return [rbox('cmull', (0.6, 0.16, FLOOR_H), (0, -0.08, FLOOR_H / 2), M['alum'], bev=0.015, segs=2, uv=0.4),
            rbox('cmcap', (0.2, 0.1, FLOOR_H), (0, -0.2, FLOOR_H / 2), M['alum'], bev=0.02, segs=2, uv=0.4)]


def glass_cornice(M):
    return [rbox('crown', (BAY_W, 0.28, 0.9), (0, -0.0, 0.45), M['alum'], bev=0.01, uv=0.8, uv_rot=True),
            rbox('crownfin', (BAY_W, 0.06, 0.12), (0, -0.16, 0.85), M['alum'], bev=0.008, uv=0.4, uv_rot=True)]


# --------------------------------------------------------------------------------------------------------- shared extras
def awning(M, w, z_top, depth=1.15, drop=0.6, stripes=8, valance=0.26):
    """A striped canvas shop awning, fixed to the wall at z_top: sloped canvas in alternating stripes, a scalloped valance along
    the front, and two iron arms from the wall to the front bar."""
    P = []
    sw = w / stripes
    L = math.hypot(depth, drop)
    ang = math.atan2(drop, depth)
    for i in range(stripes):
        m = M['canvas'] if i % 2 == 0 else M['canvas_w']
        x = -w / 2 + sw * (i + 0.5)
        st = rbox('canvas', (sw + 0.002, L, 0.012), (0, 0, 0), m, bev=0.0, uv=0.8)
        apply_xform(st)
        st.data.transform(Matrix.Translation((0, -L / 2, 0)))
        st.data.transform(Matrix.Rotation(ang, 4, 'X'))       # front edge drops
        st.data.transform(Matrix.Translation((x, 0, z_top)))
        st.data.update()
        P.append(st)
        # the valance: one stripe's width, scalloped bottom edge (a half-round tongue per stripe)
        zt, zb = z_top - drop, z_top - drop - valance
        out = [(x - sw / 2, zt), (x + sw / 2, zt), (x + sw / 2, zb + 0.08)]
        for k in range(1, 8):
            a = math.pi * k / 8
            out.append((x + sw / 2 * math.cos(a), zb + 0.08 - 0.08 * math.sin(a)))
        out.append((x - sw / 2, zb + 0.08))
        P.append(prism('valance', out, -depth - 0.006, -depth + 0.006, m, uv=0.6))
    P.append(rbox('frontbar', (w, 0.03, 0.03), (0, -depth + 0.02, z_top - drop + 0.01), M['iron'], bev=0.008, uv=0.3))
    for sx in (-w / 2 + 0.08, w / 2 - 0.08):
        P.append(C.tube('awning_arm', [(sx, 0.0, z_top - 0.75), (sx, -depth * 0.55, z_top - drop * 0.75), (sx, -depth + 0.03, z_top - drop + 0.01)], radius=0.014, mat=M['iron'], res=6))
        P.append(rbox('arm_plate', (0.1, 0.02, 0.14), (sx, -0.01, z_top - 0.75), M['iron'], bev=0.005, uv=0.3))
    P.append(rbox('awning_rail', (w, 0.06, 0.06), (0, -0.03, z_top), M['iron'], bev=0.012, uv=0.3))
    return P


def deco_awning(M):
    P = deco_shop(M)
    P = [o for o in P if o.name not in ('canopy', 'canfas') and not o.name.startswith('canopy') and not o.name.startswith('canfas')]
    return P + awning(M, BAY_W - 0.1, 3.28, depth=1.2, drop=0.62)


def brick_awning(M):
    P = brick_shop(M)
    return P + awning(M, BAY_W - 0.12, 3.12, depth=1.1, drop=0.55, stripes=10)


def deco_balcony(M):
    """A deco bay with glazed French doors onto a round-ended cantilevered balcony with chrome pipe rails."""
    P = []
    dw, dh = 1.6, 2.35
    P.append(panel(M, 'stucco', BAY_W, FLOOR_H, [(-dw / 2, dw / 2, 0.05, 0.05 + dh)], uv=2.2))
    P += at(window_unit(M, dw, dh, style='casement', grid=(2, 4), frame='trim', casing='thin', sill=False, recess=0.14, curtain=True, t=T), z=0.05)
    # the slab: plan outline straight at the wall, half-round at the front, extruded 14 cm thick
    hw, dep = 1.25, 0.95
    out = [(-hw, 0.0), (hw, 0.0), (hw, -dep + 0.35)]
    for k in range(1, 12):
        a = math.pi * k / 12
        out.append((hw * math.cos(a), -dep + 0.35 - 0.35 * math.sin(a)))
    out.append((-hw, -dep + 0.35))
    slab = K.prism('balslab', [(x, -y) for x, y in out], 0.0, 0.14, M['accent'], uv=0.8)   # +90 about X turns +z out to -Y
    # prism extrudes the X/Z outline along Y: lay it flat (outline's z becomes y, depth becomes up)
    slab.rotation_euler = (math.pi / 2, 0, 0)
    apply_xform(slab)
    slab.data.transform(Matrix.Translation((0, 0, -0.08)))
    slab.data.update()
    P.append(slab)
    # rails: three chrome pipes following the slab's edge, on posts
    edge = [(-hw + 0.06, -0.02), (-hw + 0.06, -dep + 0.35)]
    for k in range(1, 12):
        a = math.pi - math.pi * k / 12
        edge.append(((hw - 0.06) * math.cos(a), -dep + 0.35 - (0.35 - 0.06) * math.sin(a)))
    edge += [(hw - 0.06, -dep + 0.35), (hw - 0.06, -0.02)]
    for z in (0.42, 0.72, 1.02):
        P.append(C.tube('balrail', [(x, y, z) for x, y in edge], radius=0.022 if z > 1 else 0.014, mat=M['chrome'], res=4, smooth_path=False))
    for x, y in edge[::3] + [edge[-1]]:
        P.append(C.tube('balpost', [(x, y, 0.06), (x, y, 1.02)], radius=0.016, mat=M['chrome'], res=1, smooth_path=False))
    # the deco eyebrow over the doors and speed lines either side
    P.append(rbox('brow', (dw + 0.6, 0.45, 0.07), (0, -0.22, 0.05 + dh + 0.25), M['accent'], bev=0.025, segs=3, uv=0.8, uv_rot=True))
    for sx in (-1, 1):
        for i in range(3):
            P.append(rbox('speedv', (0.045, 0.04, 2.4), (sx * (dw / 2 + 0.3 + i * 0.1), -0.02, 1.4), M['accent'], bev=0.012, uv=0.8))
    return P


def deco_port(M):
    """A deco bay with a narrower casement flanked by two portholes in chrome rings, over a raised vertical band."""
    P = []
    ww, wh, z0 = 1.3, 1.75, 0.85
    pr = 0.3
    p = panel(M, 'stucco', BAY_W, FLOOR_H, [(-ww / 2, ww / 2, z0, z0 + wh)], uv=2.2)
    cuts = []
    for sx in (-1, 1):
        cx = sx * 1.05
        circ = [(cx + pr * math.cos(2 * math.pi * i / 32), 1.75 + pr * math.sin(2 * math.pi * i / 32)) for i in range(32)]
        cuts.append(prism('cut', circ, -0.3, T + 0.3, uv=0))
    p = boolean(p, join(cuts, 'cuts'))
    C.uv_box(p, 2.2)
    P.append(p)
    P += at(window_unit(M, ww, wh, style='casement', grid=(2, 3), frame='trim', casing='thin', sill=True, recess=0.16, curtain=True, t=T), z=z0)
    for sx in (-1, 1):
        cx = sx * 1.05
        ring = C.lathe('porthole_ring', [(pr - 0.02, -0.05), (pr + 0.06, -0.05), (pr + 0.07, -0.02), (pr + 0.06, 0.0), (pr - 0.02, 0.0)], segs=32, mat=M['chrome'])
        ring.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
        ring.data.transform(Matrix.Translation((cx, 0.0, 1.75)))
        P.append(ring)
        gl = C.lathe('porthole_glass', [(0.0, 0.0), (pr, 0.0)], segs=32, mat=M['glass'])
        gl.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
        gl.data.transform(Matrix.Translation((cx, 0.12, 1.75)))
        P.append(gl)
    P += back(M, BAY_W, FLOOR_H)
    P.append(rbox('brow', (ww + 0.6, 0.45, 0.07), (0, -0.22, z0 + wh + 0.22), M['accent'], bev=0.025, segs=3, uv=0.8, uv_rot=True))
    for i in range(3):
        P.append(rbox('speed', (BAY_W, 0.04, 0.045), (0, -0.02, 0.32 + i * 0.1), M['accent'], bev=0.012, uv=0.8, uv_rot=True))
    return P


def brick_arch(M):
    """A brick bay with a round-arched double-hung window, a rowlock brick arch with a stone keystone."""
    P = []
    ww, sp, z0 = 1.25, 2.0, 0.75     # width, spring line height above z0
    p = rbox('panel', (BAY_W, T, FLOOR_H), (0, T / 2, FLOOR_H / 2), M['brick'], bev=0.0, uv=0)
    cut = prism('cut', K.arch_outline(-ww / 2, ww / 2, z0, z0 + sp, kind='round'), -0.3, T + 0.3, uv=0)
    p = boolean(p, cut)
    C.uv_box(p, 1.1)
    P.append(p)
    P += at(window_unit(M, ww, sp, style='dh', grid=(1, 1), frame='trim', casing='stucco', sill=True, recess=0.2, curtain=True, arch='round', t=T), z=z0)
    r = ww / 2
    n = 15
    for k in range(n):
        a = math.pi * (k + 0.5) / n
        key = k == n // 2
        v = rbox('voussoir', (0.1 if not key else 0.16, 0.12, 0.26 if not key else 0.34), (0, 0, 0), M['concrete' if key else 'brick'], bev=0.01, uv=0.3)
        apply_xform(v)
        v.data.transform(Matrix.Translation((0, -0.04, r + 0.13 + (0.04 if key else 0))))
        v.data.transform(Matrix.Rotation(-(a - math.pi / 2), 4, 'Y'))
        v.data.transform(Matrix.Translation((0, 0, z0 + sp)))
        v.data.update()
        P.append(v)
    for x in (-BAY_W / 2 + 0.17, BAY_W / 2 - 0.17):
        P.append(rbox('pier', (0.34, 0.08, FLOOR_H), (x, -0.04, FLOOR_H / 2), M['brick'], bev=0.004, uv=1.1))
    P.append(rbox('sillcourse', (BAY_W, 0.1, 0.12), (0, -0.05, z0 - 0.08), M['concrete'], bev=0.01, uv=0.8, uv_rot=True))
    return P


def modern_balcony(M):
    """A modern bay with a full-height sliding door onto a concrete slab balcony with a frameless glass balustrade."""
    P = []
    dw, dh = 2.6, 2.7
    P.append(panel(M, 'concrete', BAY_W, FLOOR_H, [(-dw / 2, dw / 2, 0.05, 0.05 + dh)], uv=2.6))
    P += at(window_unit(M, dw, dh, style='fixed', grid=(2, 1), frame='frame_dark', casing='thin', sill=False, recess=0.12, curtain=True, t=T), z=0.05)
    dep = 1.3
    P.append(rbox('slab', (BAY_W, dep, 0.2), (0, -dep / 2, -0.06), M['concrete'], bev=0.012, segs=2, uv=1.6, uv_rot=True))
    P.append(rbox('slabedge', (BAY_W, 0.03, 0.2), (0, -dep - 0.005, -0.06), M['alum'], bev=0.004, uv=0.4))
    # glass balustrade in a base shoe, with a stainless cap rail; the side panels return to the wall
    P.append(rbox('shoe', (BAY_W - 0.04, 0.08, 0.1), (0, -dep + 0.08, 0.09), M['alum'], bev=0.01, uv=0.4))
    P.append(rbox('balglass', (BAY_W - 0.06, 0.016, 1.0), (0, -dep + 0.08, 0.6), M['balglass'], bev=0.0, uv=0.8))
    P.append(C.tube('caprail', [(-BAY_W / 2 + 0.03, -0.05, 1.1), (-BAY_W / 2 + 0.03, -dep + 0.08, 1.1), (BAY_W / 2 - 0.03, -dep + 0.08, 1.1), (BAY_W / 2 - 0.03, -0.05, 1.1)], radius=0.022, mat=M['chrome'], res=1, smooth_path=False))
    for sx in (-1, 1):
        P.append(rbox('sideglass', (0.016, dep - 0.12, 1.0), (sx * (BAY_W / 2 - 0.03), -dep / 2 - 0.02, 0.6), M['balglass'], bev=0.0, uv=0.8))
    P.append(rbox('soffit_light', (0.5, 0.12, 0.02), (0, -dep / 2, FLOOR_H - 0.16), M['lamp'], bev=0.004, uv=0.3))
    return P


PIECES = {
    'deco_bay': deco_bay, 'deco_shop': deco_shop, 'deco_corner': deco_corner, 'deco_cornice': deco_cornice,
    'brick_bay': brick_bay, 'brick_shop': brick_shop, 'brick_corner': brick_corner, 'brick_cornice': brick_cornice,
    'modern_bay': modern_bay, 'modern_shop': modern_shop, 'modern_corner': modern_corner, 'modern_cornice': modern_cornice,
    'deco_awning': deco_awning, 'deco_balcony': deco_balcony, 'deco_port': deco_port, 'brick_awning': brick_awning, 'brick_arch': brick_arch,
    'modern_balcony': modern_balcony,
    'glass_bay': glass_bay, 'glass_shop': lambda M: glass_bay(M, shop=True), 'glass_corner': glass_corner, 'glass_cornice': glass_cornice,
}


WALLMAT = {'deco': 'stucco', 'brick': 'brick', 'modern': 'concrete', 'glass': 'alum'}


def build_piece(name, M):
    parts = PIECES[name](M)
    if name.endswith('_corner'):   # a solid block behind the corner trim, the wall's full depth, so no gap shows at the turn
        parts.append(rbox('cback', (0.6, T, FLOOR_H), (0, T / 2, FLOOR_H / 2), M[WALLMAT[name.split('_')[0]]], bev=0.004, uv=1.2))
    for o in parts:
        apply_xform(o)
    ob = join([C.apply_mods(o) for o in parts], name)
    return ob


VARIANTS = {'deco': {'shop': ['deco_shop', 'deco_awning'], 'bay': ['deco_bay', 'deco_balcony', 'deco_port']},
            'brick': {'shop': ['brick_shop', 'brick_awning'], 'bay': ['brick_bay', 'brick_arch']},
            'modern': {'shop': ['modern_shop'], 'bay': ['modern_bay', 'modern_balcony']},
            'glass': {'shop': ['glass_shop'], 'bay': ['glass_bay']}}


def variant(style, f, b):
    v = VARIANTS[style]['shop' if f == 0 else 'bay']
    return v[(b + f) % len(v)] if f == 0 else v[(b * 2 + f) % len(v)]


def mock(M, style, bays=4, floors=4):
    """A sample facade (for the preview): a shop floor, floors of bays, corners and the cornice."""
    P = []
    for f in range(floors):
        for b in range(bays):
            x = (b - (bays - 1) / 2) * BAY_W
            ob = build_piece(variant(style, f, b), M)
            ob.data.transform(Matrix.Translation((x, 0, f * FLOOR_H)))
            P.append(ob)
        for sx in (-1, 1):
            ob = build_piece(f'{style}_corner', M)
            ob.data.transform(Matrix.Translation((sx * (bays * BAY_W / 2 + 0.15), 0, f * FLOOR_H)))
            P.append(ob)
    for b in range(bays):
        ob = build_piece(f'{style}_cornice', M)
        ob.data.transform(Matrix.Translation(((b - (bays - 1) / 2) * BAY_W, 0, floors * FLOOR_H)))
        P.append(ob)
    # the building's flank, so the corner reads
    P.append(rbox('flank', (0.3, 6.0, floors * FLOOR_H), (bays * BAY_W / 2 + 0.15, 3.0, floors * FLOOR_H / 2),
                  M['glass' if style == 'glass' else {'deco': 'stucco', 'brick': 'brick', 'modern': 'concrete'}[style]], bev=0, uv=2.0))
    return P


def export(objs, path):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True,
                              export_image_format='JPEG', export_image_quality=82, export_jpeg_quality=82,
                              export_yup=True, export_texcoords=True, export_normals=True, export_tangents=False,
                              export_materials='EXPORT', export_animations=False, export_extras=False)
    C.quantize(path)
    return os.path.getsize(path)


PAL = {'deco': {'paint_wall': (0.98, 0.8, 0.78), 'paint_accent': (0.5, 0.82, 0.78)},
       'brick': {'paint_trim': (0.2, 0.22, 0.2)}, 'modern': {}, 'glass': {}}


def main():
    a = C.args()
    only = next((x[8:] for x in a if x.startswith('--style=')), None)
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(PREV, exist_ok=True)
    C.reset()
    K.MATS.clear()
    M = mats()
    if '--preview-only' not in a:
        objs, cat = [], {}
        for nm in PIECES:
            ob = build_piece(nm, M)
            objs.append(ob)
            cat[nm] = {'tris': C.tri_count(ob)}
        path = os.path.join(OUT, 'facade_kit.glb')
        size = export(objs, path)
        json.dump({'bay': BAY_W, 'floor': FLOOR_H, 'pieces': cat, 'bytes': size}, open(os.path.join(OUT, 'catalog.json'), 'w'), indent=1)
        print('[kit]', len(objs), 'pieces', round(size / 1e6, 2), 'MB', {k: v['tris'] for k, v in cat.items()})
        for o in objs:
            bpy.data.objects.remove(o)
    if '--no-preview' in a:
        return
    for style in (['deco', 'brick', 'modern', 'glass'] if not only else [only]):
        P = mock(M, style)
        K.preview_tint(PAL[style])
        K.PREVIEW = PREV
        K.preview(P, f'facade-{style}', cam_dir=(0.6, -1.0, 0.16), zoom=1.5)
        for o in P:
            bpy.data.objects.remove(o)


main()
