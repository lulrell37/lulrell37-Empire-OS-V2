"""Empire City's river crossings as Miami causeway bridges, modelled in Blender (headless): a low cambered concrete deck on bent
piers (the Venetian / Rickenbacker look), asphalt with its lane lines, coral paver sidewalks behind granite kerbs, cream stucco
parapets with a teal aluminium railing and deco fascia band, deco lamp standards with glass lanterns, and stepped art-deco pylons
with lanterns at the four corners. The footbridge west of it is the same family at walking width.

The deck's top follows deck_y() exactly; the game walks and drives on the same curve (world.js bridgeY), so feet and wheels sit on it.

    blender -b -t 2 --python tools/city/bridge.py -- [all | causeway footbridge]

Blender X = across, Blender -Y = along the bridge (glTF +Z = game +Z, south), origin at the centre of the span on the ground (y 0).
Output: assets/models/bridge/<id>.glb + _lod.glb + catalog.json; previews out/bridge/<id>.png.
"""
import os
import sys
import math

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'interiors'))
import bpy
from mathutils import Matrix
import common as C

ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
C.OUT_DIR = os.path.join(ROOT, 'assets', 'models', 'bridge')
C.CATALOG = os.path.join(C.OUT_DIR, 'catalog.json')
C.PREVIEW_DIR = os.path.join(ROOT, 'scratch', 'office-look3', 'out', 'bridge')
os.makedirs(C.OUT_DIR, exist_ok=True)
os.makedirs(C.PREVIEW_DIR, exist_ok=True)

HALF = 14.0          # span ends at s = -14 / +14 (game z 72 / 100 around the centre 86)
H, R = 1.6, 10.0     # camber: rises H over the first R metres from each end (smoothstep), flat-topped in the middle
STEP = 0.5           # loft stations


def deck_y(s):
    """Top of the roadway at s metres from the span's centre (MUST match world.js bridgeY)."""
    u = max(0.0, HALF - abs(s))
    t = min(1.0, u / R)
    return H * t * t * (3 - 2 * t)


def stations(a=-HALF, b=HALF, step=STEP):
    n = max(1, int(round((b - a) / step)))
    return [a + (b - a) * i / n for i in range(n + 1)]


def strip(name, x0, x1, top, bot, mat, a=-HALF, b=HALF, uv=2.0, chamfer=0.0):
    """A loft along the bridge: cross-section from x0 to x1, `top` / `bot` are offsets from deck_y (or callables of s)."""
    rings = []
    for s in stations(a, b):
        y = deck_y(s)
        t = top(s) if callable(top) else top
        bo = bot(s) if callable(bot) else bot
        if chamfer:
            ring = [(x0, -s, y + t), (x1, -s, y + t), (x1, -s, y + bo + chamfer), (x1 - chamfer, -s, y + bo), (x0 + chamfer, -s, y + bo), (x0, -s, y + bo + chamfer)]
        else:
            ring = [(x0, -s, y + t), (x1, -s, y + t), (x1, -s, y + bo), (x0, -s, y + bo)]
        rings.append(ring)
    return C.loft(name, rings, mat=mat, cap_start=True, cap_end=True, smooth=False, uv=uv)


def mats():
    M = {}
    M['asphalt'] = C.pbr('bridge_asphalt', asset='Asphalt010', tint=(0.2, 0.2, 0.21), rough=0.9, normal=0.8)
    M['concrete'] = C.pbr('bridge_concrete', asset='Concrete034', tint=(0.7, 0.69, 0.65), rough=0.85, normal=0.9)
    M['concrete_wet'] = C.pbr('bridge_concrete_tide', asset='Concrete031', tint=(0.32, 0.34, 0.3), rough=0.6, normal=1.0)
    M['kerb'] = C.pbr('granite_kerb', asset='Concrete034', tint=(0.55, 0.55, 0.56), rough=0.6, normal=0.6)
    M['pavers'] = C.pbr('coral_pavers', asset='PavingStones138', tint=(0.88, 0.7, 0.62), rough=0.75, normal=0.9)
    M['stucco'] = C.pbr('stucco_cream', asset='Plaster001', tint=(0.95, 0.91, 0.82), rough=0.8, normal=0.6)
    M['stucco_pink'] = C.pbr('stucco_flamingo', asset='Plaster001', tint=(0.95, 0.7, 0.68), rough=0.8, normal=0.6)
    M['teal'] = C.pbr('rail_teal', color=(0.08, 0.5, 0.5), rough=0.35, metal=0.6, coat=0.3, rough_tex=False, normal_tex=False)
    M['white_paint'] = C.pbr('lane_white', color=(0.92, 0.92, 0.9), rough=0.6, rough_tex=False, normal_tex=False)
    M['yellow_paint'] = C.pbr('lane_yellow', color=(0.95, 0.72, 0.1), rough=0.6, rough_tex=False, normal_tex=False)
    M['bronze'] = C.pbr('lamp_bronze', asset='Metal032', tint=(0.18, 0.16, 0.14), rough=0.4, metal=0.9, normal=0.4)
    M['glow'] = C.pbr('lamp_glow', color=(1.0, 0.93, 0.8), rough=0.2, emit=(1.0, 0.82, 0.55), emit_strength=2.0, rough_tex=False, normal_tex=False)
    return M


def deco_lamp(M, x, s, base_z, h=5.2, twin=True):
    """A deco lamp standard: fluted base, tapered shaft with collars, a scrolled crosstree and two glass globe lanterns."""
    parts = []
    shaft = [(0.0, 0.0), (0.22, 0.0), (0.22, 0.08), (0.17, 0.12), (0.17, 0.55), (0.2, 0.6), (0.2, 0.68), (0.12, 0.75), (0.085, 1.0),
             (0.065, h - 0.6), (0.09, h - 0.55), (0.09, h - 0.45), (0.06, h - 0.4), (0.06, h), (0.0, h + 0.02)]
    p = C.lathe('lamp_shaft', shaft, segs=16, mat=M['bronze'])
    p.data.transform(Matrix.Translation((x, -s, base_z)))
    parts.append(p)
    arms = [(-0.55, 1), (0.55, 1)] if twin else [(0.0, 1)]
    for dx, _ in arms:
        if twin:
            pts = [(x, -s, base_z + h - 0.35), (x + dx * 0.5, -s, base_z + h - 0.15), (x + dx, -s, base_z + h - 0.25)]
            parts.append(C.tube('lamp_arm', pts, radius=0.03, mat=M['bronze'], res=8))
        gx = x + dx
        gz = base_z + h - (0.25 if twin else -0.05)
        globe = [(0.0, -0.02), (0.07, 0.0), (0.16, 0.08), (0.2, 0.2), (0.17, 0.33), (0.08, 0.4), (0.0, 0.41)]
        g = C.lathe('lantern', globe, segs=16, mat=M['glow'])
        g.data.transform(Matrix.Translation((gx, -s, gz - 0.42)))
        parts.append(g)
        cap = [(0.0, 0.0), (0.09, 0.0), (0.12, 0.03), (0.04, 0.1), (0.0, 0.14)]
        c = C.lathe('lantern_cap', cap, segs=12, mat=M['bronze'])
        c.data.transform(Matrix.Translation((gx, -s, gz - 0.02)))
        parts.append(c)
    return parts


def pylon(M, x, s, scale=1.0):
    """A stepped Miami-deco pylon: plinth, three setbacks with vertical teal fins and a lantern crown."""
    parts = []
    z = 0.0
    w = 1.15 * scale
    for k, (ww, hh, mat) in enumerate(((w, 0.45, 'stucco'), (w * 0.86, 2.1 * scale, 'stucco'), (w * 0.7, 0.9 * scale, 'stucco_pink'), (w * 0.52, 0.6 * scale, 'stucco'))):
        parts.append(C.rbox('pylon', (ww, ww, hh), (x, -s, z + hh / 2), M[mat], bev=0.03, segs=2))
        if k == 1:
            for fx, fy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                for off in (-0.18, 0.0, 0.18):
                    fx_, fy_ = x + fx * ww / 2 + (off * scale if fy else 0), -s + fy * ww / 2 + (off * scale if fx else 0)
                    parts.append(C.rbox('fin', (0.05 if fx else 0.07, 0.07 if fx else 0.05, hh * 0.8), (fx_ + fx * 0.02, fy_ + fy * 0.02, z + hh / 2), M['teal'], bev=0.01))
            parts.append(C.rbox('band', (ww + 0.06, ww + 0.06, 0.12), (x, -s, z + hh - 0.3), M['stucco_pink'], bev=0.01))
        z += hh
    globe = [(0.0, 0.0), (0.12, 0.02), (0.22, 0.15), (0.24, 0.32), (0.18, 0.48), (0.0, 0.52)]
    g = C.lathe('pylon_lantern', globe, segs=20, mat=M['glow'])
    g.data.transform(Matrix.Translation((x, -s, z)))
    parts.append(g)
    fin = [(0.0, 0.0), (0.06, 0.0), (0.02, 0.35), (0.0, 0.4)]
    f = C.lathe('finial', fin, segs=10, mat=M['bronze'])
    f.data.transform(Matrix.Translation((x, -s, z + 0.5)))
    parts.append(f)
    return parts, z + 0.9


def build(road_half, walk, piers, lamps_every, name, lanes=True, scale_pylon=1.0):
    M = mats()
    P = []
    par0 = road_half + 0.25 + walk          # parapet inner face
    par1 = par0 + 0.4                        # parapet outer face
    # structure: the slab, chamfered underneath, and the deco fascia band along its outer faces
    P.append(strip('slab', -par1, par1, -0.25, -0.85, M['concrete'], chamfer=0.25, uv=3.0))
    for sd in (-1, 1):
        x0, x1 = (par1, par1 + 0.03) if sd > 0 else (-par1 - 0.03, -par1)
        P.append(strip('fascia', x0, x1, -0.28, -0.52, M['teal']))
    if lanes:
        P.append(strip('asphalt', -road_half, road_half, 0.0, -0.25, M['asphalt'], uv=4.0))
        for sd in (-1, 1):
            P.append(strip('kerb', sd * road_half if sd > 0 else -road_half - 0.25, road_half + 0.25 if sd > 0 else -road_half, 0.15, -0.25, M['kerb'], uv=1.0))
            P.append(strip('sidewalk', road_half + 0.25 if sd > 0 else -par0, par0 if sd > 0 else -road_half - 0.25, 0.15, -0.25, M['pavers'], uv=1.6))
        # lane lines: double yellow centre, white edges, dashed white lane dividers (3 m dash, 6 m gap)
        for x in (-0.18, 0.18):
            P.append(strip('centre_line', x - 0.06, x + 0.06, 0.008, -0.01, M['yellow_paint'], uv=None))
        for x in (-road_half + 0.35, road_half - 0.35):
            P.append(strip('edge_line', x - 0.07, x + 0.07, 0.008, -0.01, M['white_paint'], uv=None))
        lw = road_half / 2
        s = -HALF + 1.0
        while s + 3 < HALF:
            for x in (-lw, lw):
                P.append(strip('dash', x - 0.07, x + 0.07, 0.008, -0.01, M['white_paint'], a=s, b=s + 3, uv=None))
            s += 9
    else:
        P.append(strip('walkway', -par0, par0, 0.0, -0.25, M['pavers'], uv=1.6))
    # parapets: cream stucco with a moulded cap, the teal railing over them (posts every 1.5 m, top and mid rails)
    for sd in (-1, 1):
        a, b = (par0, par1) if sd > 0 else (-par1, -par0)
        base = 0.15 if lanes else 0.0
        P.append(strip('parapet', a, b, base + 0.8, -0.25, M['stucco'], uv=1.2))
        P.append(strip('parapet_cap', a - 0.05, b + 0.05, base + 0.88, base + 0.8, M['stucco'], uv=1.2, chamfer=0.03))
        xm = (a + b) / 2
        for k, rz in enumerate((base + 1.06, base + 1.28)):
            pts = [(xm, -s_, deck_y(s_) + rz) for s_ in stations(-HALF + 0.3, HALF - 0.3, 1.0)]
            P.append(C.tube('rail', pts, radius=0.03 if k else 0.022, mat=M['teal'], res=8))
        for s_ in stations(-HALF + 0.3, HALF - 0.3, 1.5):
            y = deck_y(s_)
            P.append(C.tube('post', [(xm, -s_, y + base + 0.88), (xm, -s_, y + base + 1.3)], radius=0.022, mat=M['teal'], res=8))
    # lamps on the sidewalk side of the parapet, staggered
    lamp_pts = []
    s = -HALF + 3.5
    k = 0
    while s < HALF - 2:
        for sd in (-1, 1):
            x = sd * (par0 - 0.35)
            base = deck_y(s) + (0.15 if lanes else 0.0)
            P += deco_lamp(M, x, s, base, h=5.4 if lanes else 3.8, twin=lanes)
            lamp_pts.append((x, base + (5.2 if lanes else 3.9), s))
        s += lamps_every
        k += 1
    # piers: a bent cap under the slab, round columns down into the river, the tide band darker where the water wets them
    for s in piers:
        top = deck_y(s) - 0.85
        P.append(C.rbox('pier_cap', (2 * par1 - 0.6, 1.1, 0.7), (0, -s, top - 0.35), M['concrete'], bev=0.04, segs=2))
        cols = [-par1 * 0.62, 0.0, par1 * 0.62] if lanes else [-par1 * 0.45, par1 * 0.45]
        for x in cols:
            prof = [(0.0, -2.6), (0.62, -2.6), (0.62, -2.0), (0.48, -1.9), (0.45, top - 0.7), (0.0, top - 0.7)]
            c = C.lathe('column', prof, segs=20, mat=M['concrete'])
            c.data.transform(Matrix.Translation((x, -s, 0)))
            P.append(c)
            band = [(0.0, -0.5), (0.462, -0.5), (0.462, 0.22), (0.0, 0.22)]
            b = C.lathe('tide_band', band, segs=20, mat=M['concrete_wet'], cap=False)
            b.data.transform(Matrix.Translation((x, -s, 0)))
            P.append(b)
    # abutments at the river banks (game z 78 / 94): a wall the deck lands on
    for s in (-8.0, 8.0):
        top = deck_y(s) - 0.85
        P.append(C.rbox('abutment', (2 * par1 + 0.4, 0.9, top + 2.2), (0, -s, (top - 2.2) / 2), M['concrete'], bev=0.03, segs=2))
    # deco pylons at the four corners, on the land
    for s in (-HALF + 1.0, HALF - 1.0):
        for sd in (-1, 1):
            pp, ztop = pylon(M, sd * (par1 + 0.75 * scale_pylon), s, scale_pylon)
            P += pp
            lamp_pts.append((sd * (par1 + 0.75 * scale_pylon), ztop, s))
    anchors = {'origin': (0, 0, 0)}
    for i, (x, z, s) in enumerate(lamp_pts):
        anchors['light%d' % i] = (x, -s, z)
    return P, anchors, par1


def causeway():
    P, anchors, w = build(road_half=6.0, walk=1.85, piers=(-4.0, 0.0, 4.0), lamps_every=7.0, name='causeway')
    return P, 'Miami causeway bridge: cambered deck, 4 lanes, coral sidewalks, deco parapets, teal rails, deco lamps, piers, pylons', anchors, \
        {'_keep_z': True, 'half_width': w, 'half_length': HALF, 'H': H, 'R': R}, {'dir': (1.0, -0.8, 0.5), 'zoom': 1.0}


def footbridge():
    P, anchors, w = build(road_half=0.0, walk=2.75, piers=(-4.0, 4.0), lamps_every=7.0, name='footbridge', lanes=False, scale_pylon=0.75)
    return P, 'Miami deco footbridge: paver walk, stucco parapets, teal rails, lanterns, piers, small pylons', anchors, \
        {'_keep_z': True, 'half_width': w, 'half_length': HALF, 'H': H, 'R': R}, {'dir': (1.0, -0.8, 0.5), 'zoom': 1.0}


BUILDERS = {'causeway': causeway, 'footbridge': footbridge}

if __name__ == '__main__':
    C.run(BUILDERS)
