"""Empire City's neon (the Miami night look), modelled in Blender (headless): glass neon lettering on painted raceways and blade
signs, with the standoffs, transformer boxes and brackets that hold real signs up. Letters are the fonts' glyphs turned into
rounded glass tubes (bevelled curves); shapes (flamingo, palm, cocktail glass, wave) are swept tubes along drawn paths.
Fonts (OFL, licences beside them in tools/city/fonts): Pacifico (script), Poiret One (deco), Monoton (lined deco caps).

    blender -b -t 2 --python tools/city/neon.py -- [all | blade_hotel blade_bar sign_open script_nights flamingo palm cocktail ...]

Materials named neon_<colour> are the lit glass: the game turns their glow up at night (neon.js). Every sign's back is its local
-Y (Blender), i.e. the wall; it faces +Y... exported glTF so the sign faces the game's -Z before rotation; the game turns it to face
out of the wall. Origin at the sign's mounting point on the wall.
Output: assets/models/neon/<id>.glb + _lod.glb + catalog.json; previews out/neon/<id>.png.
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
C.OUT_DIR = os.path.join(ROOT, 'assets', 'models', 'neon')
C.CATALOG = os.path.join(C.OUT_DIR, 'catalog.json')
C.PREVIEW_DIR = os.path.join(ROOT, 'scratch', 'office-look3', 'out', 'neon')
os.makedirs(C.OUT_DIR, exist_ok=True)
os.makedirs(C.PREVIEW_DIR, exist_ok=True)
FONTS = os.path.join(HERE, 'fonts')
TAU = math.pi * 2
NEON = {'pink': (1.0, 0.12, 0.55), 'teal': (0.1, 0.95, 0.85), 'blue': (0.2, 0.45, 1.0), 'orange': (1.0, 0.45, 0.08),
        'white': (1.0, 0.92, 0.85), 'green': (0.3, 1.0, 0.35), 'purple': (0.7, 0.25, 1.0), 'red': (1.0, 0.1, 0.08)}


def neon(c):
    col = NEON[c]
    return C.pbr('neon_' + c, color=tuple(0.25 + 0.75 * v for v in col), rough=0.15, emit=col, emit_strength=4.0, rough_tex=False, normal_tex=False)


def mats():
    M = {}
    M['raceway'] = C.pbr('raceway_paint', color=(0.08, 0.08, 0.09), rough=0.45, metal=0.3, rough_tex=False, normal_tex=False)
    M['panel'] = C.pbr('sign_panel_cream', color=(0.94, 0.9, 0.8), rough=0.4, coat=0.2, rough_tex=False, normal_tex=False)
    M['panel_teal'] = C.pbr('sign_panel_teal', color=(0.12, 0.55, 0.55), rough=0.4, coat=0.2, rough_tex=False, normal_tex=False)
    M['panel_pink'] = C.pbr('sign_panel_pink', color=(0.92, 0.55, 0.62), rough=0.4, coat=0.2, rough_tex=False, normal_tex=False)
    M['steel'] = C.pbr('sign_steel', asset='Metal032', tint=(0.55, 0.56, 0.58), rough=0.4, metal=0.9, normal=0.5)
    M['chrome'] = C.pbr('sign_chrome', color=(0.85, 0.86, 0.88), rough=0.1, metal=1.0, rough_tex=False, normal_tex=False)
    M['bulb'] = C.pbr('marquee_bulb', color=(1.0, 0.95, 0.8), rough=0.2, emit=(1.0, 0.85, 0.55), emit_strength=3.0, rough_tex=False, normal_tex=False)
    M['glass_post'] = C.pbr('tube_support', color=(0.85, 0.88, 0.9), rough=0.1, alpha=0.5, rough_tex=False, normal_tex=False)
    return M


def text_tubes(body, font, size, colour, loc=(0, 0, 0), rot=0.0, depth=0.012, bevel=0.012, align='CENTER', spacing=1.0):
    """The glyphs of `body` as rounded glass: a text curve with a small extrusion and a round bevel, so every stroke is a tube.
    Laid in the XZ plane (Blender), facing -Y, centred at loc."""
    cu = bpy.data.curves.new('txt', 'FONT')
    cu.body = body
    cu.font = bpy.data.fonts.load(os.path.join(FONTS, font), check_existing=True)
    cu.size = size
    cu.align_x = align
    cu.align_y = 'CENTER'
    cu.space_character = spacing
    cu.extrude = depth
    cu.bevel_depth = bevel
    cu.bevel_resolution = 2
    cu.resolution_u = 6
    ob = bpy.data.objects.new('txt', cu)
    C.link(ob)
    bpy.context.view_layer.update()
    me = ob.to_mesh().copy()
    m = bpy.data.objects.new('neon_txt', me)
    C.link(m)
    bpy.data.objects.remove(ob)
    me.materials.clear()
    me.materials.append(neon(colour))
    me.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))      # text plane XY -> XZ, facing -Y
    me.transform(Matrix.Rotation(rot, 4, 'Y'))
    me.transform(Matrix.Translation(loc))
    for p in me.polygons:
        p.use_smooth = True
    return m


def tube_path(pts, colour, r=0.016, closed=False, sharp=False):
    """A neon tube along pts. sharp: corners are bent tight (a rectangle or a glass's rim), not rounded into an oval."""
    if closed:
        pts = pts + [pts[0]]
    if sharp:   # glass-blower's bends: subdivide each straight run and round only the last few cm at each corner
        out = []
        for i in range(len(pts) - 1):
            a, b = Vector(pts[i]), Vector(pts[i + 1])
            L = (b - a).length
            k = max(2, int(L / 0.3))
            for j in range(k):
                out.append(tuple(a + (b - a) * (j / k)))
        out.append(pts[-1])
        pts = out
    return C.tube('neon_tube', pts, radius=r, mat=neon(colour), res=10)


def standoffs(M, pts, y0=0.0, y1=-0.06):
    """Clear glass tube supports from the raceway to the tubes, with their little clips."""
    out = []
    for (x, z) in pts:
        out.append(C.tube('support', [(x, y0, z), (x, y1, z)], radius=0.006, mat=M['glass_post'], res=6))
    return out


def raceway(M, w, h, loc, d=0.06, mat=None):
    return C.rbox('raceway', (w, d, h), loc, mat or M['raceway'], bev=0.012, segs=2)


def transformer(M, loc):
    return [C.rbox('xfmr', (0.22, 0.1, 0.14), loc, M['raceway'], bev=0.01),
            C.tube('conduit', [(loc[0], loc[1], loc[2] - 0.07), (loc[0], loc[1], loc[2] - 0.5)], radius=0.012, mat=M['steel'], res=6)]


def bracket_arm(M, y_out, z, x=0.0):
    """A wall bracket: a plate on the wall, a strut out to the sign and a diagonal brace."""
    return [C.rbox('wallplate', (0.18, 0.02, 0.28), (x, 0.0, z), M['steel'], bev=0.006),
            C.tube('strut', [(x, 0.0, z), (x, y_out, z)], radius=0.022, mat=M['steel'], res=8),
            C.tube('brace', [(x, 0.0, z - 0.5), (x, y_out * 0.7, z - 0.02)], radius=0.015, mat=M['steel'], res=8)]


# ---------------------------------------------------------------- signs
def blade(word, colour, panel, font='Monoton-Regular.ttf', H=5.2, W=0.95, cap=None):
    """A vertical deco blade sign standing out from the wall: a stepped, rounded panel with a chrome edge, the word in stacked
    neon letters on both faces, a neon border tube, a chaser of bulbs along the top fin, brackets back to the wall."""
    M = mats()
    parts = []
    off = -0.25 - W / 2            # sign centre this far out from the wall (local -Y = out)
    # the panel: a soft slab in the YZ plane (both faces show), stepped deco crown on top
    parts.append(C.softbox('panel', (0.16, W, H), radius=0.05, step=0.08, mat=M[panel], loc=(0, off, -H / 2)))
    for k, (w, h) in enumerate(((W * 0.8, 0.35), (W * 0.55, 0.3), (W * 0.3, 0.25))):
        z = 0.15 + sum(x[1] for x in ((W * 0.8, 0.35), (W * 0.55, 0.3), (W * 0.3, 0.25))[:k]) + h / 2
        parts.append(C.softbox('crown', (0.14, w, h), radius=0.04, step=0.06, mat=M[panel], loc=(0, off, z - 0.15)))
    parts.append(C.rbox('edge', (0.18, 0.04, H), (0, off - W / 2, -H / 2), M['chrome'], bev=0.01))
    parts.append(C.rbox('edge2', (0.18, 0.04, H), (0, off + W / 2, -H / 2), M['chrome'], bev=0.01))
    # letters stacked down both faces
    n = len(word)
    step = (H - 0.5) / n
    for side in (1, -1):
        for i, ch in enumerate(word):
            z = -0.3 - step * (i + 0.5)
            t = text_tubes(ch, font, min(step * 0.95, W * 0.9), colour, loc=(0, 0, 0), depth=0.01, bevel=0.01)
            # turn the letter to face +X or -X (the sign's faces), standing on the panel
            t.data.transform(Matrix.Rotation(side * math.pi / 2, 4, 'Z'))
            t.data.transform(Matrix.Translation((side * 0.12, off, z)))
            parts.append(t)
        # border tube round the face
        bx = side * 0.1
        pts = [(bx, off - W / 2 + 0.08, -0.1), (bx, off + W / 2 - 0.08, -0.1), (bx, off + W / 2 - 0.08, -H + 0.08), (bx, off - W / 2 + 0.08, -H + 0.08)]
        parts.append(tube_path(pts, cap or 'teal', r=0.014, closed=True, sharp=True))
    # bulbs along the crown's top edge
    for k in range(9):
        y = off - W * 0.38 + k * W * 0.76 / 8
        b = C.lathe('bulb', [(0.0, 0.0), (0.025, 0.01), (0.028, 0.03), (0.0, 0.055)], segs=10, mat=M['bulb'])
        b.data.transform(Matrix.Translation((0, y, 0.52)))
        parts.append(b)
    # brackets to the wall (top and bottom) and a transformer box
    for z in (-0.4, -H + 0.5):
        parts += bracket_arm(M, -0.25, z)
    parts += transformer(M, (0, -0.06, -H - 0.2))
    return parts


def blade_hotel():
    return blade('HOTEL', 'pink', 'panel', H=5.6), 'deco blade sign HOTEL in pink neon', {'origin': (0, 0, 0)}, {'_keep_z': True, 'kind': 'blade', 'height': 6.2}, {'dir': (1.0, -0.6, 0.15), 'zoom': 1.0}


def blade_bar():
    return blade('BAR', 'teal', 'panel_pink', H=3.4, cap='pink'), 'deco blade sign BAR in teal neon on pink', {'origin': (0, 0, 0)}, {'_keep_z': True, 'kind': 'blade', 'height': 4.0}, {'dir': (1.0, -0.6, 0.15), 'zoom': 1.0}


def blade_diner():
    return blade('DINER', 'blue', 'panel_teal', H=4.8, cap='orange'), 'deco blade sign DINER in blue neon on teal', {'origin': (0, 0, 0)}, {'_keep_z': True, 'kind': 'blade', 'height': 5.4}, {'dir': (1.0, -0.6, 0.15), 'zoom': 1.0}


def wall_script(word, colour, w, font='Pacifico-Regular.ttf', size=0.9, under=None):
    """Script lettering on a black raceway flat to the wall, with clear supports and an underline swash."""
    M = mats()
    parts = []
    t = text_tubes(word, font, size, colour, loc=(0, -0.1, 0), depth=0.012, bevel=0.014)
    parts.append(t)
    bb = [t.matrix_world @ Vector(c) for c in t.bound_box]
    x0, x1 = min(v.x for v in bb), max(v.x for v in bb)
    z0, z1 = min(v.z for v in bb), max(v.z for v in bb)
    parts.append(raceway(M, (x1 - x0) * 0.92, 0.12, (0, -0.03, (z0 + z1) / 2)))
    parts += standoffs(M, [(x0 + (x1 - x0) * k / 6, (z0 + z1) / 2) for k in range(1, 6)], y0=-0.06, y1=-0.09)
    if under:
        pts = [(x0 + (x1 - x0) * u, -0.1, z0 - 0.08 - 0.06 * math.sin(math.pi * u)) for u in [k / 16 for k in range(17)]]
        parts.append(tube_path(pts, under, r=0.014))
    parts += transformer(M, (x1 + 0.15, -0.05, (z0 + z1) / 2))
    return parts, (x1 - x0, z1 - z0)


def script_nights():
    parts, (w, h) = wall_script('Nights', 'pink', 2.6, size=1.0, under='teal')
    return parts, 'script neon "Nights" with a teal swash', {'origin': (0, 0, 0)}, {'_keep_z': True, 'kind': 'wall', 'width': w}, {'dir': (0.2, -1.0, 0.1), 'zoom': 1.0}


def script_cocktails():
    parts, (w, h) = wall_script('Cocktails', 'teal', 3.0, size=0.8, under='pink')
    return parts, 'script neon "Cocktails"', {'origin': (0, 0, 0)}, {'_keep_z': True, 'kind': 'wall', 'width': w}, {'dir': (0.2, -1.0, 0.1), 'zoom': 1.0}


def script_open():
    M = mats()
    parts = []
    t = text_tubes('OPEN', 'PoiretOne-Regular.ttf', 0.42, 'red', loc=(0, -0.08, 0), depth=0.01, bevel=0.012, spacing=1.1)
    parts.append(t)
    # an oval border and a black backer, like a window sign
    pts = [(math.cos(a) * 0.62, -0.08, math.sin(a) * 0.28) for a in [TAU * k / 40 for k in range(40)]]
    parts.append(tube_path(pts, 'blue', r=0.012, closed=True))
    parts.append(C.softbox('backer', (1.42, 0.02, 0.7), radius=0.08, step=0.05, mat=M['raceway'], loc=(0, -0.02, 0)))
    parts += standoffs(M, [(-0.5, 0.0), (0.5, 0.0), (0, 0.22), (0, -0.22)], y0=-0.03, y1=-0.07)
    parts.append(C.tube('chain', [(-0.6, -0.02, 0.35), (-0.5, -0.02, 0.6)], radius=0.005, mat=M['chrome'], res=6))
    parts.append(C.tube('chain2', [(0.6, -0.02, 0.35), (0.5, -0.02, 0.6)], radius=0.005, mat=M['chrome'], res=6))
    return parts, 'OPEN window sign, red neon in a blue oval', {'origin': (0, 0, 0)}, {'_keep_z': True, 'kind': 'window', 'width': 1.42}, {'dir': (0.2, -1.0, 0.1), 'zoom': 1.0}


def flamingo():
    """A neon flamingo: body, S-neck, head and bent beak, one standing leg and the folded one, drawn as tubes."""
    M = mats()
    y = -0.09
    P = lambda pts: [(x, y, z) for (x, z) in pts]
    body = [(0.42 * math.cos(a) * (1 - 0.25 * math.cos(a)) - 0.05, 1.2 + 0.24 * math.sin(a) * (1 + 0.15 * math.cos(a))) for a in [TAU * k / 40 for k in range(40)]]
    neck = [(0.3, 1.36), (0.36, 1.58), (0.22, 1.82), (0.08, 2.05), (0.12, 2.3), (0.27, 2.42)]
    head = [(0.27 + 0.09 * math.cos(a), 2.4 + 0.07 * math.sin(a)) for a in [TAU * k / 20 for k in range(20)]]
    beak = [(0.35, 2.43), (0.48, 2.38), (0.52, 2.26), (0.47, 2.2)]
    leg = [(-0.02, 0.98), (0.0, 0.5), (-0.03, 0.0), (0.12, 0.0)]
    fold = [(0.08, 0.99), (0.12, 0.66), (-0.1, 0.74)]
    wing = [(-0.38, 1.16), (-0.08, 1.33), (0.18, 1.22)]
    parts = [tube_path(P(body), 'pink', r=0.018, closed=True), tube_path(P(neck), 'pink', r=0.018), tube_path(P(beak), 'orange', r=0.014), tube_path(P(head), 'pink', r=0.016, closed=True),
             tube_path(P(leg), 'pink', r=0.014), tube_path(P(fold), 'pink', r=0.014), tube_path(P(wing), 'white', r=0.012)]
    eye = C.lathe('eye', [(0.0, -0.02), (0.02, 0.0), (0.0, 0.02)], segs=10, mat=neon('white'))
    eye.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
    eye.data.transform(Matrix.Translation((0.3, y, 2.42)))
    parts.append(eye)
    parts += standoffs(M, [(0, 1.2), (0.3, 2.0), (0, 0.4)], y0=0.0, y1=y)
    parts += transformer(M, (-0.5, -0.05, 0.6))
    return parts, 'neon flamingo', {'origin': (0, 0, 0)}, {'_keep_z': True, 'kind': 'wall', 'width': 1.3}, {'dir': (0.2, -1.0, 0.1), 'zoom': 1.0}


def palm():
    """A neon palm tree: a curved trunk with ring marks, five arching fronds with leaflet strokes, two coconuts."""
    M = mats()
    y = -0.09
    parts = []
    trunk = [(0.0, 0.0), (0.08, 0.6), (0.22, 1.2), (0.42, 1.75), (0.6, 2.1)]
    parts.append(tube_path([(x, y, z) for x, z in trunk], 'orange', r=0.02))
    for k in range(1, 7):
        u = k / 7
        x = 0.6 * u ** 1.3
        z = 2.1 * u
        parts.append(tube_path([(x - 0.07, y, z), (x + 0.07, y, z + 0.03)], 'orange', r=0.01))
    top = (0.6, 2.1)
    for ang, L in ((2.6, 1.0), (2.0, 0.9), (1.3, 0.85), (0.6, 0.95), (0.1, 1.0)):
        pts = []
        for k in range(9):
            u = k / 8
            a = ang - 0.9 * u * (1 if ang < 1.5 else -1) * 0.6
            pts.append((top[0] + math.cos(ang) * L * u, top[1] + math.sin(ang) * L * u - 0.45 * u * u))
        parts.append(tube_path([(x, y, z) for x, z in pts], 'green', r=0.016))
        for k in (3, 5, 7):
            x, z = pts[k]
            parts.append(tube_path([(x, y, z), (x + 0.06 * math.cos(ang - 1.2), y, z - 0.12)], 'green', r=0.01))
    for dx in (-0.05, 0.1):
        c = [(top[0] + dx + 0.05 * math.cos(a), y, top[1] - 0.12 + 0.05 * math.sin(a)) for a in [TAU * k / 16 for k in range(16)]]
        parts.append(tube_path(c, 'orange', r=0.01, closed=True))
    parts += standoffs(M, [(0.2, 1.0), (0.6, 2.0), (0.0, 0.2)], y0=0.0, y1=y)
    return parts, 'neon palm tree', {'origin': (0, 0, 0)}, {'_keep_z': True, 'kind': 'wall', 'width': 2.0}, {'dir': (0.2, -1.0, 0.1), 'zoom': 1.0}


def cocktail():
    """A neon martini glass with an olive on a pick, tilted, with a little splash."""
    M = mats()
    y = -0.09
    rot = lambda x, z: (x * math.cos(0.25) - z * math.sin(0.25), x * math.sin(0.25) + z * math.cos(0.25))
    bowl = [(-0.45, 1.2), (0.45, 1.2), (0.0, 0.65), (-0.45, 1.2)]
    stem = [(0.0, 0.65), (0.0, 0.12)]
    foot = [(-0.25, 0.1), (0.25, 0.1)]
    pick = [(-0.1, 0.95), (0.3, 1.45)]
    parts = [tube_path([(rot(x, z)[0], y, rot(x, z)[1]) for x, z in bowl], 'teal', r=0.016, sharp=True),
             tube_path([(rot(x, z)[0], y, rot(x, z)[1]) for x, z in stem], 'teal', r=0.016, sharp=True),
             tube_path([(rot(x, z)[0], y, rot(x, z)[1]) for x, z in foot], 'teal', r=0.016, sharp=True),
             tube_path([(rot(x, z)[0], y, rot(x, z)[1]) for x, z in pick], 'white', r=0.01)]
    cx, cz = rot(0.05, 1.05)
    parts.append(tube_path([(cx + 0.07 * math.cos(a), y, cz + 0.07 * math.sin(a)) for a in [TAU * k / 16 for k in range(16)]], 'green', r=0.012, closed=True))
    for k in range(3):
        x0, z0 = rot(0.45 + 0.08 * k, 1.25 + 0.05 * k)
        parts.append(tube_path([(x0, y, z0), (x0 + 0.1, y, z0 + 0.12)], 'pink', r=0.01))
    parts += standoffs(M, [rot(0, 1.0), rot(0, 0.4)], y0=0.0, y1=y)
    return parts, 'neon cocktail glass', {'origin': (0, 0, 0)}, {'_keep_z': True, 'kind': 'wall', 'width': 1.2}, {'dir': (0.2, -1.0, 0.1), 'zoom': 1.0}


def marquee():
    """A deco hotel marquee over the entrance: a stepped canopy with a chaser of bulbs, a neon fin with the name 'Empire Palms' in
    script, chrome speed lines, hung on tie rods back to the wall."""
    M = mats()
    W, D = 4.2, 1.3
    parts = [C.softbox('canopy', (W, D, 0.28), radius=0.08, step=0.08, mat=M['panel'], loc=(0, -D / 2, 0)),
             C.softbox('canopy2', (W * 0.86, D * 0.86, 0.2), radius=0.06, step=0.08, mat=M['panel_teal'], loc=(0, -D / 2, 0.22))]
    for k in range(3):
        parts.append(C.rbox('speedline', (W * 0.9, 0.02, 0.025), (0, -D - 0.01, -0.06 + k * 0.06), M['chrome'], bev=0.006))
    for k in range(22):
        b = C.lathe('bulb', [(0.0, 0.0), (0.02, -0.01), (0.024, -0.03), (0.0, -0.05)], segs=10, mat=M['bulb'])
        b.data.transform(Matrix.Translation((-W / 2 + 0.1 + k * (W - 0.2) / 21, -D + 0.08, -0.14)))
        parts.append(b)
    t = text_tubes('Empire Palms', 'Pacifico-Regular.ttf', 0.62, 'pink', loc=(0, -D - 0.06, 0.7), depth=0.012, bevel=0.014)
    parts.append(t)
    parts.append(C.softbox('fin', (W * 0.9, 0.08, 0.85), radius=0.05, step=0.06, mat=M['raceway'], loc=(0, -D + 0.02, 0.72)))
    for x in (-W * 0.4, W * 0.4):
        parts.append(C.tube('tierod', [(x, -D + 0.1, 0.12), (x, 0.0, 1.1)], radius=0.012, mat=M['chrome'], res=8))
        parts.append(C.rbox('rodplate', (0.14, 0.02, 0.14), (x, 0.0, 1.1), M['steel'], bev=0.005))
    return parts, 'deco marquee "Empire Palms" with bulbs and script neon', {'origin': (0, 0, 0)}, {'_keep_z': True, 'kind': 'marquee', 'width': W}, {'dir': (0.5, -1.0, 0.3), 'zoom': 1.0}


BUILDERS = {'blade_hotel': blade_hotel, 'blade_bar': blade_bar, 'blade_diner': blade_diner, 'script_nights': script_nights,
            'script_cocktails': script_cocktails, 'script_open': script_open, 'flamingo': flamingo, 'palm': palm, 'cocktail': cocktail,
            'marquee': marquee}

if __name__ == '__main__':
    C.run(BUILDERS)
