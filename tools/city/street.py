"""Empire City's street furniture, modelled in Blender (headless) for the game (owner's rule: no blocks, no cylinders).

    blender -b -t 2 --python tools/city/street.py -- [all | signal_pole signal_arm signal_head ped_head street_lamp signal_lamp bus_shelter bus_sign]

Traffic signals are assembled in the game from parts, so each junction gets the right reach over its lanes:
  signal_pole  galvanised steel pole, 7.4 m: base plate with anchor bolts and nuts, flared base collar, hand-hole cover, tapered
               shaft, pole cap, mast-arm clamp plate, pedestrian push-button with its sign plate. Origin at the pole's foot; the
               mast arm leaves toward +X at `armAt` height (anchors).
  signal_arm   the mast arm, 10 m along +X, tapering, with its end cap and a weld collar; the game scales it to the reach.
  signal_head  three-lens vehicle signal (red, amber, green from the top), black polycarbonate housing with door hinges and
               latches, tunnel visors, black backplate with a yellow retroreflective border, hanger bracket on top. Faces -Y (the
               game's +Z). Lens materials lens_red / lens_amber / lens_green: the game lights the one its simulation says.
  ped_head     pedestrian signal (hand / walking person) in a black housing with a hood; lens_hand / lens_walk.
  street_lamp  8.6 m tapered octagonal pole on a cast base with an access door, a curved davit arm and a cobra-head luminaire
               with a flat glass lens (lamp_glow). Arm toward +X.
  signal_lamp  the same luminaire on a flanged riser, for the top of a signal mast (origin at the mast's foot).
  bus_shelter  4.2 m glass shelter: brushed aluminium frame, clear back and end panels with a frit band, curved canopy with a
               gutter, lit advertising panel, perforated metal bench with arm rests, route map frame.
  bus_sign     bus stop sign: round post, blue plate with the bus symbol and a white band, schedule holder.
Output: assets/models/street/<id>.glb + _lod.glb + catalog.json; previews out/street/<id>.png.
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
C.OUT_DIR = os.path.join(ROOT, 'assets', 'models', 'street')
C.CATALOG = os.path.join(C.OUT_DIR, 'catalog.json')
C.PREVIEW_DIR = os.path.join(ROOT, 'scratch', 'office-look3', 'out', 'street')
os.makedirs(C.OUT_DIR, exist_ok=True)
os.makedirs(C.PREVIEW_DIR, exist_ok=True)
TAU = math.pi * 2


def mats():
    M = {}
    M['galv'] = C.pbr('galvanised', asset='Metal032', tint=(0.62, 0.64, 0.66), rough=0.45, metal=0.9, normal=0.5, contrast=0.7)
    M['steel_dark'] = C.pbr('steel_dark', asset='Metal032', tint=(0.17, 0.18, 0.19), rough=0.5, metal=0.8, normal=0.5, contrast=0.6)
    M['housing'] = C.pbr('signal_housing', color=(0.025, 0.026, 0.028), rough=0.42, coat=0.2, rough_tex=False, normal_tex=False)
    M['yellow'] = C.pbr('retro_yellow', color=(0.95, 0.72, 0.03), rough=0.35, rough_tex=False, normal_tex=False)
    M['red'] = C.pbr('lens_red', color=(0.32, 0.02, 0.02), rough=0.08, emit=(1.0, 0.05, 0.02), emit_strength=3.0, rough_tex=False, normal_tex=False)
    M['amber'] = C.pbr('lens_amber', color=(0.35, 0.18, 0.01), rough=0.08, emit=(1.0, 0.55, 0.02), emit_strength=3.0, rough_tex=False, normal_tex=False)
    M['green'] = C.pbr('lens_green', color=(0.02, 0.2, 0.12), rough=0.08, emit=(0.05, 1.0, 0.55), emit_strength=3.0, rough_tex=False, normal_tex=False)
    M['hand'] = C.pbr('lens_hand', color=(0.3, 0.12, 0.02), rough=0.1, emit=(1.0, 0.45, 0.05), emit_strength=2.5, rough_tex=False, normal_tex=False)
    M['walk'] = C.pbr('lens_walk', color=(0.3, 0.3, 0.3), rough=0.1, emit=(0.9, 0.95, 1.0), emit_strength=2.5, rough_tex=False, normal_tex=False)
    M['lensdark'] = C.pbr('lens_back', color=(0.02, 0.02, 0.02), rough=0.2, rough_tex=False, normal_tex=False)
    M['glow'] = C.pbr('lamp_glow', color=(0.95, 0.9, 0.8), rough=0.15, emit=(1.0, 0.86, 0.62), emit_strength=2.0, rough_tex=False, normal_tex=False)
    M['alu'] = C.pbr('brushed_alu', asset='Metal049A', tint=(0.75, 0.76, 0.78), rough=0.32, metal=1.0, normal=0.4)
    M['clear'] = C.pbr('clear_pane', color=(0.85, 0.9, 0.92), rough=0.04, alpha=0.22, ior=1.5, rough_tex=False, normal_tex=False)
    M['frit'] = C.pbr('frit_band', color=(0.9, 0.9, 0.9), rough=0.3, rough_tex=False, normal_tex=False)
    M['ad'] = C.pbr('ad_panel', color=(0.95, 0.95, 0.95), rough=0.2, emit=(0.95, 0.93, 0.88), emit_strength=1.2, rough_tex=False, normal_tex=False)
    M['blue'] = C.pbr('sign_blue', color=(0.02, 0.2, 0.55), rough=0.35, rough_tex=False, normal_tex=False)
    M['white'] = C.pbr('sign_white', color=(0.95, 0.95, 0.95), rough=0.35, rough_tex=False, normal_tex=False)
    M['concrete'] = C.pbr('footing', asset='Concrete034', tint=(0.62, 0.61, 0.58), rough=0.85, normal=0.8)
    M['rubber'] = C.pbr('rubber_gasket', color=(0.02, 0.02, 0.02), rough=0.8, rough_tex=False, normal_tex=False)
    return M


def turned(o, rot, loc):
    o = C.apply_mods(o)
    o.data.transform(rot)
    o.data.transform(Matrix.Translation(loc))
    o.data.update()
    return o


def taper_pole(name, h, r0, r1, mat, segs=32, z0=0.0):
    """A round tapered shaft (spun from its outline: a turned steel pole, not a primitive cylinder)."""
    prof = [(r0, z0), (r0 * 0.995, z0 + 0.15)]
    for k in range(1, 9):
        t = k / 8
        prof.append((r0 + (r1 - r0) * t, z0 + h * t))
    return C.lathe(name, [(0.0, z0)] + prof + [(0.0, z0 + h)], segs=segs, mat=mat)


def base_plate(M, r, z=0.0, bolts=4):
    parts = [C.rbox('plate', (r * 2.6, r * 2.6, 0.035), (0, 0, z + 0.0175), M['galv'], bev=0.008, segs=2)]
    for k in range(bolts):
        a = TAU * (k + 0.5) / bolts
        x, y = math.cos(a) * r * 1.05, math.sin(a) * r * 1.05
        parts.append(C.lathe('bolt', [(0.0, z), (0.016, z), (0.016, z + 0.11), (0.0, z + 0.12)], segs=12, mat=M['steel_dark']))
        parts[-1].data.transform(Matrix.Translation((x, y, 0)))
        nut = C.lathe('nut', [(0.0, z + 0.035), (0.03, z + 0.035), (0.03, z + 0.065), (0.0, z + 0.065)], segs=6, mat=M['galv'])
        nut.data.transform(Matrix.Translation((x, y, 0)))
        parts.append(nut)
        parts.append(C.lathe('washer', [(0.0, z + 0.035), (0.04, z + 0.035), (0.04, z + 0.04), (0.0, z + 0.04)], segs=16, mat=M['galv']))
        parts[-1].data.transform(Matrix.Translation((x, y, 0)))
    # concrete footing just proud of the pavement
    parts.append(C.lathe('footing', [(0.0, -0.05), (r * 2.4, -0.05), (r * 2.4, z - 0.005), (r * 2.35, z), (0.0, z)], segs=40, mat=M['concrete']))
    return parts


def signal_pole():
    M = mats()
    H, armAt = 7.4, 5.9
    parts = base_plate(M, 0.2)
    parts.append(C.lathe('collar', [(0.0, 0.035), (0.21, 0.035), (0.2, 0.08), (0.16, 0.2), (0.155, 0.32), (0.0, 0.32)], segs=40, mat=M['galv']))
    parts.append(taper_pole('shaft', H - 0.035, 0.15, 0.1, M['galv'], z0=0.035))
    parts.append(C.lathe('cap', [(0.0, H), (0.108, H), (0.105, H + 0.03), (0.06, H + 0.07), (0.0, H + 0.08)], segs=32, mat=M['galv']))
    # hand-hole cover low on the shaft
    parts.append(C.softbox('handhole', (0.03, 0.12, 0.24), radius=0.01, step=0.01, mat=M['galv'], loc=(-0.15, 0, 0.6)))
    for zz in (0.5, 0.7):
        parts.append(C.lathe('screw', [(0.0, 0.0), (0.008, 0.0), (0.008, 0.01), (0.0, 0.012)], segs=8, mat=M['steel_dark']))
        parts[-1].data.transform(Matrix.Rotation(-math.pi / 2, 4, 'Y'))
        parts[-1].data.transform(Matrix.Translation((-0.166, 0, zz)))
    # mast-arm clamp: a saddle plate on the +X side with bolts, gusset ribs
    r = 0.15 + (0.1 - 0.15) * (armAt / H)
    parts.append(C.rbox('clamp', (0.06, 0.34, 0.5), (r + 0.02, 0, armAt), M['galv'], bev=0.01, segs=2))
    for dy in (-0.12, 0.12):
        for dz in (-0.18, 0.18):
            b = C.lathe('cbolt', [(0.0, 0.0), (0.02, 0.0), (0.02, 0.02), (0.0, 0.024)], segs=6, mat=M['galv'])
            b.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Y'))
            b.data.transform(Matrix.Translation((r + 0.05, dy, armAt + dz)))
            parts.append(b)
    for dy in (-0.12, 0.12):
        parts.append(C.rbox('gusset', (0.12, 0.012, 0.32), (r + 0.06, dy, armAt - 0.36), M['galv'], bev=0.004))
    # pedestrian push button on the -Y face at 1.05 m, with its instruction plate above
    parts.append(C.softbox('pbhouse', (0.1, 0.07, 0.16), radius=0.02, step=0.01, mat=M['yellow'], loc=(0, -0.17, 1.05)))
    pb = C.lathe('pb', [(0.0, 0.0), (0.03, 0.0), (0.03, 0.012), (0.02, 0.02), (0.0, 0.022)], segs=24, mat=M['steel_dark'])
    pb.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
    pb.data.transform(Matrix.Translation((0, -0.205, 1.05)))
    parts.append(pb)
    parts.append(C.rbox('pbsign', (0.23, 0.008, 0.3), (0, -0.158, 1.33), M['white'], bev=0.004))
    parts.append(C.rbox('pbarrow', (0.12, 0.004, 0.03), (0, -0.165, 1.3), M['housing'], bev=0.0))
    return parts, 'galvanised traffic signal pole with mast-arm clamp and push button', {'origin': (0, 0, 0), 'arm': (r + 0.05, 0, armAt)}, {}, {'dir': (0.9, -1.0, 0.3), 'zoom': 1.15}


def signal_arm():
    M = mats()
    A = 10.0
    pts = [Vector((0.05 + A * t, 0, 0.32 * t * t)) for t in [k / 24 for k in range(25)]]
    if True:   # spun sections along the arm
        rings = []
        for k, p in enumerate(pts):
            rr = 0.12 * (1 - 0.45 * k / 24)
            rings.append([(p.x, math.cos(a) * rr, p.z + math.sin(a) * rr) for a in [TAU * j / 24 for j in range(24)]])
        parts = [C.loft('arm', rings, M['galv'], cap_start=True, cap_end=True, smooth=True)]
    parts.append(C.rbox('armplate', (0.04, 0.38, 0.52), (0.02, 0, 0), M['galv'], bev=0.01, segs=2))
    parts.append(C.lathe('weld', [(0.0, 0.0), (0.135, 0.0), (0.13, 0.05), (0.0, 0.05)], segs=32, mat=M['galv']))
    parts[-1].data.transform(Matrix.Rotation(math.pi / 2, 4, 'Y'))
    parts[-1].data.transform(Matrix.Translation((0.04, 0, 0)))
    end = pts[-1]
    cap = C.lathe('endcap', [(0.0, 0.0), (0.07, 0.0), (0.065, 0.03), (0.0, 0.04)], segs=24, mat=M['galv'])
    cap.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Y'))
    cap.data.transform(Matrix.Translation(tuple(end)))
    parts.append(cap)
    return parts, 'tapered signal mast arm, 10 m (scaled by the game)', {'origin': (0, 0, 0)}, {}, {'dir': (0.15, -1.0, 0.25), 'zoom': 1.0}


def lensed(M, mat, z, r=0.15, visor=0.24):
    """One section of a signal head: lens with its reflector ring, and a tunnel visor over it (cut open below)."""
    parts = []
    lens = C.lathe('lens', [(0.0, -0.03), (r * 0.6, -0.026), (r * 0.98, -0.012), (r, 0.0), (0.0, 0.0)], segs=36, mat=M[mat])
    lens.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'X'))
    lens.data.transform(Matrix.Translation((0, -0.155, z)))
    parts.append(lens)
    ring = C.lathe('lensring', [(r - 0.004, 0.0), (r + 0.022, 0.0), (r + 0.022, 0.016), (r - 0.004, 0.012)], segs=36, mat=M['housing'], cap=False)
    ring.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'X'))
    ring.data.transform(Matrix.Translation((0, -0.153, z)))
    parts.append(ring)
    # tunnel visor: a three-quarter tube (open at the bottom), slightly drooping
    rv, segs = r + 0.03, 20
    rings = []
    for k in range(6):
        y = -0.16 - visor * k / 5
        ring_pts = []
        for j in range(segs + 1):
            a = math.radians(-45) + math.radians(270) * j / segs
            ring_pts.append((math.cos(a) * rv, y, z + math.sin(a) * rv - 0.02 * (k / 5) ** 2))
        rings.append(ring_pts)
    vis = C.loft('visor', rings, M['housing'], closed=False, smooth=True)
    C.solidify(vis, 0.006)
    parts.append(vis)
    return parts


def signal_head():
    M = mats()
    W, D, H = 0.36, 0.28, 1.08
    parts = [C.softbox('housing', (W, D, H), radius=0.035, step=0.02, mat=M['housing'], loc=(0, 0, -H / 2 - 0.14))]
    for z, m in ((-0.33, 'red'), (-0.68, 'amber'), (-1.03, 'green')):
        parts += lensed(M, m, z + 0.0)
        # door seam and its latch on each section
        parts.append(C.rbox('seam', (W + 0.004, D * 0.1, 0.006), (0, -D * 0.38, z - 0.175), M['lensdark'], bev=0.0))
        parts.append(C.rbox('latch', (0.03, 0.03, 0.05), (W / 2 + 0.01, -0.05, z), M['steel_dark'], bev=0.006))
        parts.append(C.rbox('hinge', (0.025, 0.04, 0.09), (-W / 2 - 0.01, -0.1, z), M['steel_dark'], bev=0.006))
    # backplate with a yellow retroreflective border, behind the housing
    bw, bh = 0.62, 1.32
    parts.append(C.rbox('backplate', (bw, 0.012, bh), (0, D / 2 + 0.02, -0.68), M['housing'], bev=0.01, segs=2))
    for (sx, sz, w, h) in ((0, bh / 2 - 0.035, bw, 0.07), (0, -bh / 2 + 0.035, bw, 0.07), (bw / 2 - 0.035, 0, 0.07, bh), (-bw / 2 + 0.035, 0, 0.07, bh)):
        parts.append(C.rbox('border', (w, 0.006, h), (sx, D / 2 + 0.011, -0.68 + sz), M['yellow'], bev=0.003))
    for zz in (-0.2, -1.16):     # louvre slots in the backplate
        for k in range(5):
            parts.append(C.rbox('slot', (0.08, 0.004, 0.012), (-0.16 + k * 0.08, D / 2 + 0.013, zz), M['lensdark'], bev=0.0))
    # hanger: a clamp to the arm, a short pipe, the top cap
    parts.append(C.lathe('hpipe', [(0.0, -0.14), (0.035, -0.14), (0.035, 0.0), (0.0, 0.0)], segs=16, mat=M['galv']))
    parts.append(C.rbox('hclamp', (0.09, 0.2, 0.06), (0, 0, 0.0), M['galv'], bev=0.012, segs=2))
    parts.append(C.rbox('hcap', (0.18, 0.16, 0.03), (0, 0, -0.15), M['galv'], bev=0.008))
    return parts, 'three-lens traffic signal head with tunnel visors and a yellow-bordered backplate', {'origin': (0, 0, 0)}, {}, {'dir': (0.6, -1.0, 0.25), 'zoom': 1.15}


def ped_head():
    M = mats()
    W, D, H = 0.42, 0.24, 0.46
    parts = [C.softbox('housing', (W, D, H), radius=0.03, step=0.02, mat=M['housing'], loc=(0, 0, 0))]
    parts.append(C.rbox('face', (W - 0.06, 0.01, H - 0.06), (0, -D / 2 - 0.004, 0), M['lensdark'], bev=0.006))
    # hand (left) and walking person (right) symbols as raised lit shapes on the dark face
    hand = [C.rbox('palm', (0.09, 0.01, 0.1), (-0.09, -D / 2 - 0.012, -0.02), M['hand'], bev=0.01)]
    for k in range(4):
        hand.append(C.rbox('finger', (0.018, 0.01, 0.07), (-0.125 + k * 0.024, -D / 2 - 0.012, 0.065), M['hand'], bev=0.008))
    hand.append(C.rbox('thumb', (0.018, 0.01, 0.06), (-0.035, -D / 2 - 0.012, 0.0), M['hand'], bev=0.008))
    parts += hand
    walk = [C.lathe('headw', [(0.0, -0.016), (0.016, -0.012), (0.016, 0.012), (0.0, 0.016)], segs=16, mat=M['walk'])]
    walk[0].data.transform(Matrix.Translation((0.1, -D / 2 - 0.012, 0.1)))
    for (x, z, w, h, r) in ((0.1, 0.03, 0.03, 0.1, 0.1), (0.08, -0.07, 0.022, 0.1, 0.4), (0.12, -0.07, 0.022, 0.1, -0.4), (0.075, 0.03, 0.018, 0.08, 0.7), (0.125, 0.03, 0.018, 0.08, -0.7)):
        o = C.rbox('limb', (w, 0.01, h), (0, 0, 0), M['walk'], bev=0.006)
        walk.append(turned(o, Matrix.Rotation(r, 4, 'Y'), (x, -D / 2 - 0.012, z)))
    parts += walk
    # hood over the face
    parts.append(C.rbox('hoodtop', (W + 0.02, 0.18, 0.012), (0, -D / 2 - 0.09, H / 2), M['housing'], bev=0.004))
    for sx in (-1, 1):
        parts.append(C.rbox('hoodside', (0.012, 0.18, H), (sx * (W / 2 + 0.004), -D / 2 - 0.09, 0), M['housing'], bev=0.004))
    parts.append(C.rbox('bracket', (0.08, 0.1, 0.3), (0, D / 2 + 0.05, 0), M['galv'], bev=0.01))
    return parts, 'pedestrian signal (hand and walking person) with a hood', {'origin': (0, 0, 0)}, {}, {'dir': (0.5, -1.0, 0.25), 'zoom': 1.15}


def luminaire(M, H, r0=0.065):
    """the davit arm toward +X and its cobra head, on a shaft that ends at H; returns its parts and where the light is"""
    parts = []
    # davit: a pipe curving up and over toward +X, then the cobra head
    pts = []
    for k in range(17):
        a = math.pi * k / 32               # quarter circle
        pts.append((0.6 * math.sin(a) * 1.0 + 0.0, 0.0, H - 0.2 + 0.6 * (1 - math.cos(a)) * 0.6))
    pts += [(0.6 + 1.6 * t, 0.0, H - 0.2 + 0.36 + 0.1 * t) for t in (0.25, 0.5, 0.75, 1.0)]
    rings = []
    for j, p in enumerate(pts):
        q = pts[min(j + 1, len(pts) - 1)]
        o = pts[max(j - 1, 0)]
        tx, tz = q[0] - o[0], q[2] - o[2]
        l = math.hypot(tx, tz) or 1
        nx, nz = -tz / l, tx / l
        rr = r0 - 0.015 * j / len(pts)
        rings.append([(p[0] + nx * math.cos(a) * rr, math.sin(a) * rr, p[2] + nz * math.cos(a) * rr) for a in [TAU * i / 20 for i in range(20)]])
    parts.append(C.loft('davit', rings, M['galv'], cap_start=True, cap_end=True))
    ex, ez = pts[-1][0], pts[-1][2]
    # cobra head: a teardrop body, flat lens underneath, a cooling-fin top, a photocell
    def cobra(co, half, r):
        out = co.copy()
        u = (co[:, 0] + half[0]) / (2 * half[0])          # 0 at the arm, 1 at the nose
        out[:, 1] *= 0.75 + 0.35 * u
        out[:, 2] *= 0.55 + 0.5 * (1 - abs(u - 0.6))
        return out
    head = C.softbox('cobra', (0.78, 0.38, 0.2), radius=0.08, step=0.02, mat=M['galv'], deform=cobra, loc=(ex + 0.38, 0, ez + 0.02))
    parts.append(head)
    parts.append(C.softbox('lens', (0.58, 0.28, 0.03), radius=0.06, step=0.02, mat=M['glow'], loc=(ex + 0.42, 0, ez - 0.075)))
    for k in range(6):
        parts.append(C.rbox('fin', (0.4, 0.01, 0.025), (ex + 0.34, -0.1 + k * 0.04, ez + 0.13), M['galv'], bev=0.003))
    parts.append(C.lathe('photocell', [(0.0, 0.0), (0.04, 0.0), (0.04, 0.05), (0.03, 0.07), (0.0, 0.075)], segs=16, mat=M['housing']))
    parts[-1].data.transform(Matrix.Translation((ex + 0.18, 0, ez + 0.11)))
    return parts, (ex + 0.42, 0, ez - 0.1)


def signal_lamp():
    """the street light a signal mast carries: a flanged riser bolted on the mast's top (7.4 m) that goes on up to the same davit
    and cobra head as the lamps along the street. Origin at the mast's foot, so it is placed exactly where signal_pole is."""
    M = mats()
    T, H = 7.4, 8.6
    # the slip collar over the mast's top, a weld bead, a bolted flange, then the riser
    parts = [C.lathe('collar', [(0.0, T - 0.17), (0.106, T - 0.17), (0.122, T - 0.16), (0.122, T + 0.05), (0.15, T + 0.055), (0.15, T + 0.085), (0.112, T + 0.095),
                                (0.104, T + 0.13), (0.0, T + 0.13)], segs=36, mat=M['galv']),
             taper_pole('riser', H - T - 0.05, 0.1, 0.074, M['galv'], z0=T + 0.05),
             C.lathe('cap', [(0.0, H - 0.01), (0.08, H - 0.01), (0.078, H + 0.02), (0.045, H + 0.045), (0.0, H + 0.05)], segs=28, mat=M['galv'])]
    for k in range(6):
        a = TAU * (k + 0.5) / 6
        b = C.lathe('fbolt', [(0.0, 0.0), (0.012, 0.0), (0.012, 0.014), (0.0, 0.017)], segs=6, mat=M['steel_dark'])
        b.data.transform(Matrix.Translation((math.cos(a) * 0.134, math.sin(a) * 0.134, T + 0.085)))
        parts.append(b)
    head, light = luminaire(M, H, 0.068)
    return parts + head, 'the street light on top of a signal mast', {'origin': (0, 0, 0), 'light': light}, {}, {'dir': (0.6, -1.0, 0.3), 'zoom': 1.15}


def street_lamp():
    M = mats()
    H = 8.6
    parts = base_plate(M, 0.17)
    # cast base: a fluted skirt with an access door
    parts.append(C.lathe('skirt', [(0.0, 0.035), (0.22, 0.035), (0.215, 0.1), (0.17, 0.25), (0.15, 0.9), (0.16, 0.95), (0.13, 1.0), (0.0, 1.0)], segs=8, mat=M['steel_dark']))
    parts.append(C.rbox('door', (0.012, 0.13, 0.34), (-0.155, 0, 0.55), M['steel_dark'], bev=0.004))
    # octagonal tapered shaft (eight facets, like the real thing)
    parts.append(C.lathe('shaft', [(0.0, 1.0), (0.125, 1.0), (0.11, 4.0), (0.085, H), (0.0, H)], segs=8, mat=M['galv'], smooth=False))
    C.smooth_by_angle(parts[-1], 30)
    head, light = luminaire(M, H)
    parts += head
    return parts, 'cobra-head street lamp on a tapered octagonal pole', {'origin': (0, 0, 0), 'light': light}, {}, {'dir': (0.6, -1.0, 0.3), 'zoom': 1.15}


def bus_shelter():
    M = mats()
    W, D, H = 4.2, 1.5, 2.55
    parts = []
    # posts: rounded-square aluminium sections, four at the back, two at the front ends
    posts = [(-W / 2, D / 2), (-W / 6, D / 2), (W / 6, D / 2), (W / 2, D / 2), (-W / 2, -D / 2 + 0.1), (W / 2, -D / 2 + 0.1)]
    for (x, y) in posts:
        parts.append(C.rbox('post', (0.09, 0.09, H), (x, y, H / 2), M['alu'], bev=0.022, segs=3))
        parts.append(C.rbox('postfoot', (0.2, 0.2, 0.02), (x, y, 0.01), M['alu'], bev=0.005))
        for dx, dy in ((0.06, 0.06), (-0.06, 0.06), (0.06, -0.06), (-0.06, -0.06)):
            parts.append(C.lathe('fbolt', [(0.0, 0.02), (0.012, 0.02), (0.012, 0.035), (0.0, 0.04)], segs=6, mat=M['steel_dark']))
            parts[-1].data.transform(Matrix.Translation((x + dx, y + dy, 0)))
    # back glass in three bays with top and bottom rails, end panels (with frit bands for visibility)
    for k in range(3):
        x0, x1 = -W / 2 + k * W / 3 + 0.05, -W / 2 + (k + 1) * W / 3 - 0.05
        if k == 1:   # the middle bay is the lit advert / route map
            parts.append(C.rbox('adbox', (x1 - x0, 0.16, 1.75), ((x0 + x1) / 2, D / 2, 1.2), M['alu'], bev=0.015, segs=2))
            parts.append(C.rbox('adface', (x1 - x0 - 0.1, 0.01, 1.62), ((x0 + x1) / 2, D / 2 - 0.085, 1.2), M['ad'], bev=0.004))
            parts.append(C.rbox('adface_b', (x1 - x0 - 0.1, 0.01, 1.62), ((x0 + x1) / 2, D / 2 + 0.085, 1.2), M['ad'], bev=0.004))
            continue
        parts.append(C.rbox('pane', (x1 - x0, 0.012, 2.05), ((x0 + x1) / 2, D / 2, 1.2), M['clear'], bev=0.003))
        parts.append(C.rbox('frit', (x1 - x0, 0.004, 0.12), ((x0 + x1) / 2, D / 2 - 0.008, 1.45), M['frit'], bev=0.0))
        for z in (0.16, 2.24):
            parts.append(C.rbox('rail', (x1 - x0 + 0.04, 0.05, 0.05), ((x0 + x1) / 2, D / 2, z), M['alu'], bev=0.01))
    for sx in (-1, 1):
        parts.append(C.rbox('endpane', (0.012, D - 0.35, 2.05), (sx * W / 2, 0.075, 1.2), M['clear'], bev=0.003))
        parts.append(C.rbox('endfrit', (0.004, D - 0.35, 0.12), (sx * (W / 2 - 0.008), 0.075, 1.45), M['frit'], bev=0.0))
        for z in (0.16, 2.24):
            parts.append(C.rbox('erail', (0.05, D - 0.3, 0.05), (sx * W / 2, 0.075, z), M['alu'], bev=0.01))
    # curved canopy (lofted, rising toward the back), a fascia and a gutter
    rings = []
    for k in range(13):
        x = -W / 2 - 0.15 + (W + 0.3) * k / 12
        ring = []
        for j in range(9):
            t = j / 8
            y = -D / 2 - 0.35 + (D + 0.5) * t
            z = H + 0.12 + 0.18 * math.sin(math.pi * t * 0.9)
            ring.append((x, y, z))
        rings.append(ring)
    can = C.loft('canopy', rings, M['alu'], closed=False, smooth=True)
    C.solidify(can, 0.025)
    parts.append(can)
    parts.append(C.rbox('fascia', (W + 0.3, 0.05, 0.14), (0, -D / 2 - 0.35, H + 0.08), M['alu'], bev=0.01, segs=2))
    parts.append(C.rbox('gutter', (W + 0.3, 0.08, 0.06), (0, D / 2 + 0.17, H + 0.2), M['alu'], bev=0.01))
    # bench: perforated metal seat on two cantilever brackets, arm rests that stop people lying down
    bx0, bx1 = -W / 2 + 0.35, -W / 6 - 0.1
    for (x0, x1) in ((bx0, bx1), (W / 6 + 0.1, W / 2 - 0.35)):
        parts.append(C.rbox('seat', (x1 - x0, 0.42, 0.04), ((x0 + x1) / 2, D / 2 - 0.32, 0.46), M['steel_dark'], bev=0.014, segs=3))
        for k in range(int((x1 - x0) / 0.05)):
            parts.append(C.rbox('perf', (0.02, 0.36, 0.004), (x0 + 0.05 + k * 0.05, D / 2 - 0.32, 0.482), M['housing'], bev=0.0))
        for x in (x0 + 0.1, x1 - 0.1):
            parts.append(C.rbox('bracket', (0.04, 0.42, 0.04), (x, D / 2 - 0.25, 0.42), M['alu'], bev=0.008))
        parts.append(C.rbox('armrest', (0.03, 0.34, 0.16), ((x0 + x1) / 2, D / 2 - 0.32, 0.56), M['alu'], bev=0.008))
    return parts, 'glass bus shelter with lit advertising panel and bench', {'origin': (0, 0, 0)}, {}, {'dir': (-0.7, -1.0, 0.35), 'zoom': 0.85}


def bus_sign():
    M = mats()
    parts = base_plate(M, 0.05, bolts=3)
    parts.append(taper_pole('post', 3.0, 0.035, 0.032, M['galv'], segs=20))
    parts.append(C.softbox('plate', (0.46, 0.025, 0.46), radius=0.03, step=0.01, mat=M['blue'], loc=(0, -0.05, 2.7)))
    parts.append(C.rbox('band', (0.46, 0.028, 0.08), (0, -0.05, 2.43), M['white'], bev=0.004))
    # the bus symbol: body, windscreen, wheels in white on the blue
    parts.append(C.softbox('busbody', (0.26, 0.01, 0.17), radius=0.02, step=0.01, mat=M['white'], loc=(0, -0.066, 2.72)))
    parts.append(C.rbox('buswin', (0.22, 0.012, 0.06), (0, -0.07, 2.75), M['blue'], bev=0.004))
    for x in (-0.08, 0.08):
        w = C.lathe('busw', [(0.0, 0.0), (0.025, 0.0), (0.025, 0.01), (0.0, 0.01)], segs=16, mat=M['white'])
        w.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
        w.data.transform(Matrix.Translation((x, -0.066, 2.63)))
        parts.append(w)
    for z in (2.52, 2.9):
        parts.append(C.rbox('sclamp', (0.08, 0.08, 0.03), (0, -0.01, z), M['galv'], bev=0.006))
    parts.append(C.rbox('schedule', (0.26, 0.04, 0.42), (0, -0.05, 1.6), M['alu'], bev=0.01))
    parts.append(C.rbox('schedglass', (0.22, 0.004, 0.36), (0, -0.072, 1.6), M['ad'], bev=0.002))
    return parts, 'bus stop sign with schedule holder', {'origin': (0, 0, 0)}, {}, {'dir': (0.5, -1.0, 0.25), 'zoom': 0.75, 'offset': (0, 0, 0.6)}


BUILDERS = {'signal_pole': signal_pole, 'signal_arm': signal_arm, 'signal_head': signal_head, 'ped_head': ped_head,
            'street_lamp': street_lamp, 'signal_lamp': signal_lamp, 'bus_shelter': bus_shelter, 'bus_sign': bus_sign}

if __name__ == '__main__':
    C.run(BUILDERS)
