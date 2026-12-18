"""Hero and feature pieces: grand piano, linear fireplace, built-in bookshelf, executive desk + chair, dining table + chair,
pendant cluster, arc floor lamp."""
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from common import *  # noqa
from common import _save_set
from bedroom import headboard_channels


def rot(ob, rx=0.0, ry=0.0, rz=0.0):
    ob.rotation_euler = (math.radians(rx), math.radians(ry), math.radians(rz))
    apply_xform(ob)
    return ob


def moved(ob, loc):
    ob.location = loc
    apply_xform(ob)
    return ob


def catmull(ctrl, per=12):
    """Closed Catmull-Rom spline through 2D control points."""
    out = []
    n = len(ctrl)
    for i in range(n):
        p0, p1, p2, p3 = (np.array(ctrl[(i + k) % n]) for k in (-1, 0, 1, 2))
        for s in range(per):
            t = s / per
            t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
                                    (-p0 + 3 * p1 - 3 * p2 + p3) * t3)))
    return out


def offset2d(pts, d):
    """Offset a closed CCW 2D outline outward by d (negative = inward)."""
    P = np.array(pts)
    n = len(P)
    out = []
    for i in range(n):
        a, b = P[i - 1], P[(i + 1) % n]
        t = b - a
        t /= np.linalg.norm(t) + 1e-9
        nrm = np.array([t[1], -t[0]])
        out.append(tuple(P[i] + nrm * d))
    return out


def ring(pts2, z):
    return [(x, y, z) for x, y in pts2]


# ------------------------------------------------------------------------------------------------------------- piano
def b_piano():
    lac = pbr('lacquer_black', color=(0.008, 0.008, 0.009), rough=0.06, coat=1.0)
    gold = pbr('brass', color=(0.78, 0.60, 0.33), metal=1.0, rough=0.32)
    steel = pbr('steel', color=(0.75, 0.75, 0.76), metal=1.0, rough=0.25)
    copper = pbr('copper', color=(0.80, 0.45, 0.28), metal=1.0, rough=0.3)
    felt = pbr('felt', color=(0.35, 0.03, 0.04), rough=0.95, sheen=0.6)
    spruce = pbr('wood', asset='Wood062', size=1024, tint=(0.80, 0.64, 0.42), mix=0.5, normal=0.4, rough_bias=0.05)
    ivory = pbr('key_white', color=(0.90, 0.88, 0.83), rough=0.18, coat=0.4)
    ebony = pbr('key_black', color=(0.012, 0.012, 0.012), rough=0.25, coat=0.3)
    o = []
    # plan (Blender XY, keyboard at -Y): straight bass side on the left, S-curved bentside on the right, round tail
    ctrl = [(-0.74, -0.62), (0.74, -0.62), (0.745, -0.30), (0.62, 0.05), (0.36, 0.32), (0.22, 0.62), (0.05, 0.86),
            (-0.25, 0.97), (-0.58, 0.96), (-0.735, 0.86), (-0.74, 0.3)]
    out = catmull(ctrl, 14)
    # snap the straight runs (front and bass side) exactly straight
    out = [(-0.74 if (x < -0.72 and y < 0.84) else x, -0.62 if y < -0.6 else y) for x, y in out]
    z0, z1 = 0.60, 0.995
    inner = offset2d(out, -0.032)
    case = loft('case', [ring(offset2d(out, -0.012), z0), ring(offset2d(out, -0.002), z0 + 0.01), ring(out, z0 + 0.03),
                         ring(out, z1 - 0.012), ring(offset2d(out, -0.003), z1 - 0.002), ring(offset2d(out, -0.012), z1),
                         ring(offset2d(inner, 0.008), z1), ring(inner, z1 - 0.008), ring(inner, 0.78)], lac, uv=0.8)
    o.append(case)
    o.append(loft('case_bottom', [ring(offset2d(out, -0.012), z0)], lac, cap_start=True))
    # rim moulding (a thin gold-free lacquer bead just below the top)
    # soundboard, cast-iron plate (gold), struts
    o.append(loft('soundboard', [ring(inner, 0.80)], spruce, cap_start=True))
    uv_planar(o[-1], 0.6, 'Z')
    plate = offset2d(inner, -0.035)
    o.append(loft('plate', [ring(plate, 0.825), ring(offset2d(plate, -0.004), 0.835), ring(offset2d(plate, -0.004), 0.84)],
                  gold, cap_end=True))
    for (a, b) in (((-0.6, -0.42), (-0.5, 0.75)), ((-0.25, -0.42), (-0.1, 0.8)), ((0.1, -0.42), (0.2, 0.55)),
                   ((0.45, -0.42), (0.5, 0.0))):
        o.append(tube('strut', [(a[0], a[1], 0.85), (b[0], b[1], 0.85)], 0.012, gold, res=4, bevel_res=3,
                      smooth_path=False))
    # strings: steel trebles, copper-wound basses, fanned slightly, from the pin block to the hitch pins near the rim
    P = np.array(inner)

    def reach(x):
        near = P[np.abs(P[:, 0] - x) < 0.03]
        return float(near[:, 1].max()) if len(near) else 0.3
    n_str = 96
    for i in range(n_str):
        x = -0.66 + 1.30 * i / (n_str - 1)
        yb = reach(x) - 0.07
        if yb < -0.2:
            continue
        mat = copper if i < 22 else steel
        r = 0.0016 if i < 22 else 0.0009
        xe = x - 0.08 * (1 - i / n_str) + 0.02
        o.append(tube('string', [(x, -0.44, 0.858), (xe, yb, 0.852)], r, mat, res=3, bevel_res=1, smooth_path=False))
    # pin block with tuning pins, damper rail with red felt
    o.append(rbox('pin_block', (1.36, 0.1, 0.025), (0, -0.49, 0.84), gold, bev=0.004, uv=None))
    for row in (0, 1):
        for i in range(0, n_str, 1):
            x = -0.66 + 1.30 * i / (n_str - 1) + row * 0.006
            p = lathe('pin', [(0, 0), (0.0032, 0), (0.0032, 0.022), (0.0022, 0.026), (0, 0.026)], 6, steel, uv=None)
            o.append(moved(p, (x, -0.515 + row * 0.03, 0.852)))
    o.append(rbox('dampers', (1.30, 0.05, 0.035), (0, -0.37, 0.88), felt, bev=0.006, uv=None))
    o.append(rbox('damper_rail', (1.32, 0.02, 0.02), (0, -0.39, 0.91), lac, bev=0.004, uv=None))
    # lid: raised on the prop stick, hinged along the straight bass side
    lid_out = offset2d(out, 0.004)
    zt = z1 + 0.002
    lid = loft('lid', [ring(lid_out, 0.0), ring(offset2d(lid_out, -0.004), 0.018), ring(offset2d(lid_out, -0.008), 0.022)],
               lac, cap_start=True, cap_end=True, uv=0.8)
    for v in lid.data.vertices:
        v.co.x += 0.744
    lid.rotation_euler = (0, math.radians(-34), 0)
    apply_xform(lid)
    lid = moved(lid, (-0.744, 0, zt))
    o.append(lid)
    for y in (-0.3, 0.5):
        h = lathe('hinge', [(0, -0.03), (0.006, -0.03), (0.0065, 0.0), (0.006, 0.03), (0, 0.03)], 12, gold)
        o.append(moved(rot(h, rx=90), (-0.746, y, zt)))
    o.append(tube('prop_stick', [(0.55, -0.12, z1), (0.53, -0.12, z1 + 0.86)], 0.011, lac, res=4, bevel_res=4,
                  smooth_path=False))
    # music desk, tilted back
    md = softbox('music_desk', (0.86, 0.018, 0.27), 0.006, (0.2, 0.02, 0.06), lac, uv=0.8, k=2)
    rot(md, rx=-14)
    o.append(moved(md, (0, -0.47, z1 + 0.125)))
    o.append(rbox('desk_ledge', (0.86, 0.05, 0.012), (0, -0.52, z1 + 0.01), lac, bev=0.004, uv=None))
    # keybed, cheek blocks, key slip, fallboard
    kz = 0.72
    o.append(rbox('keybed', (1.40, 0.34, 0.05), (0, -0.79, 0.655), lac, bev=0.006, segs=3, uv=0.8))
    o.append(rbox('key_slip', (1.30, 0.012, 0.035), (0, -0.955, 0.69), lac, bev=0.004, segs=2, uv=0.8))
    for sx in (-1, 1):
        o.append(softbox('cheek', (0.055, 0.34, 0.13), 0.02, (0.03, 0.06, 0.03), lac,
                         loc=(sx * 0.675, -0.79, 0.69), uv=0.8, k=3))
    o.append(rbox('fallboard', (1.30, 0.018, 0.12), (0, -0.66, kz + 0.07), lac, bev=0.004, uv=0.8))
    o.append(rbox('nameboard_strip', (0.16, 0.002, 0.012), (0, -0.67, kz + 0.07), gold, bev=0.0005, uv=None))
    ww, wl = 0.0235, 0.15
    x0 = -52 * ww / 2
    for i in range(52):
        x = x0 + ww * (i + 0.5)
        o.append(rbox('key', (ww - 0.0012, wl, 0.022), (x, -0.94 + wl / 2, kz), ivory, bev=0.0012, segs=2, uv=None))
    # black keys: pattern within each octave (A0 B0 then C..B groups)
    whites = ['A', 'B'] + ['C', 'D', 'E', 'F', 'G', 'A', 'B'] * 7 + ['C']
    for i in range(51):
        if whites[i] in ('B', 'E'):
            continue
        x = x0 + ww * (i + 1)
        o.append(rbox('key_black', (0.0125, 0.095, 0.013), (x, -0.94 + 0.055 + 0.095 / 2, kz + 0.016), ebony, bev=0.0015,
                      segs=2, uv=None))
    # legs: tapered, square-to-round, brass casters
    for (lx, ly) in ((-0.62, -0.74), (0.62, -0.74), (-0.3, 0.72)):
        rings = []
        for k, z in enumerate(np.linspace(z0, 0.07, 8)):
            f = k / 7
            s = 0.055 - 0.02 * f
            rings.append(superellipse(s, s, 3.2 - 1.2 * f, 28, lx, ly, z))
        o.append(loft('leg', rings, lac, cap_start=True, cap_end=True, uv=0.5))
        o.append(moved(lathe('leg_collar', [(0, 0.065), (0.04, 0.065), (0.042, 0.08), (0.038, 0.09), (0, 0.09)], 24, gold),
                       (lx, ly, 0)))
        w = lathe('caster', [(0, -0.015), (0.03, -0.015), (0.034, -0.008), (0.035, 0.0), (0.034, 0.008), (0.03, 0.015),
                             (0, 0.015)], 24, gold)
        o.append(moved(rot(w, ry=90), (lx, ly, 0.035)))
    # pedal lyre: two lyre posts, a lyre box and three brass pedals
    o.append(rbox('lyre_box', (0.30, 0.09, 0.07), (0, -0.58, 0.085), lac, bev=0.008, segs=3, uv=0.8))
    for sx in (-1, 1):
        o.append(tube('lyre_post', [(sx * 0.11, -0.58, 0.12), (sx * 0.14, -0.58, 0.35), (sx * 0.1, -0.6, 0.6)], 0.018, lac,
                      res=8, bevel_res=4))
    for sx in (-1, 0, 1):
        o.append(tube('pedal', [(sx * 0.07, -0.6, 0.085), (sx * 0.07, -0.68, 0.08), (sx * 0.075, -0.71, 0.072)], 0.011,
                      gold, res=6, bevel_res=4))
    anchors = {'play': (0, -1.25, 0.0), 'keys': (0, -0.87, kz + 0.02), 'lid_tip': (0.5, -0.1, 1.85)}
    return o, ('Grand piano, 1.48 x 1.85 m, gloss ebony lacquer: S-curved bentside, lid raised on its prop stick showing the '
               'gold cast-iron plate with struts, 96 fanned strings (copper-wound basses), tuning pins, red felt dampers and '
               'spruce soundboard; full 88-key keyboard, cheek blocks, fallboard, tilted music desk, tapered legs with brass '
               'collars and casters, pedal lyre with three brass pedals.'), anchors, None, {'zoom': 0.9}


# ------------------------------------------------------------------------------------------------------- fireplace
def b_fireplace():
    marble = pbr('marble', asset='Marble016', size=1024, rough_gain=0.5, normal=0.3, coat=0.4)
    oak = pbr('wood', asset='Wood066', size=1024, tint=(0.44, 0.31, 0.2), mix=0.6, normal=0.6)
    black = pbr('firebox', color=(0.02, 0.02, 0.02), rough=0.8)
    glass = pbr('glass', color=(0.9, 0.9, 0.9), rough=0.02, transmission=1.0, alpha=0.15, ior=1.5)
    flame = pbr('flame', color=(1.0, 0.5, 0.15), emit=(1.0, 0.42, 0.1), emit_strength=4.0, alpha=0.55)
    stone = pbr('ember_stones', color=(0.18, 0.17, 0.16), rough=0.6)
    o = []
    W, H, D = 2.20, 1.30, 0.40
    ow, oh = 1.50, 0.38
    oz = 0.50
    wall = D / 2
    # surround: a marble slab with the firebox opening cut through it
    s = apply_mods(rbox('surround', (W, 0.06, H), (0, -D / 2 + 0.03, H / 2), marble, bev=0.004, segs=3, uv=1.2))
    cut = apply_mods(rbox('cut', (ow, 0.2, oh), (0, -D / 2 + 0.03, oz + oh / 2), None, bev=0.0, uv=None))
    s = boolean(s, cut)
    uv_box(s, 1.2)
    o.append(s)
    # firebox: black interior with reeded ceramic back panel, glass front, stone bed and flames
    fb_d = 0.24
    yo = -D / 2 + 0.06
    yb = yo + fb_d + 0.012
    o.append(rbox('body', (W - 0.02, wall - yb, H - 0.02), (0, (wall + yb) / 2, H / 2), black, bev=0.002, uv=None))
    for (sx, sz, w, h, cx, cz) in ((0.02, oh, 0.02, oh, -ow / 2 - 0.01, oz + oh / 2), (0.02, oh, 0.02, oh, ow / 2 + 0.01,
                                                                                         oz + oh / 2)):
        o.append(rbox('fb_side', (w, fb_d, h), (cx, yo + fb_d / 2, cz), black, bev=0.001, uv=None))
    o.append(rbox('fb_top', (ow + 0.04, fb_d, 0.02), (0, yo + fb_d / 2, oz + oh + 0.01), black, bev=0.001, uv=None))
    for i in range(30):
        x = -ow / 2 + ow * (i + 0.5) / 30
        o.append(rbox('reed', (ow / 30 - 0.004, 0.012, oh - 0.02), (x, yo + fb_d, oz + oh / 2), black, bev=0.004, segs=2,
                      uv=None))
    o.append(rbox('glass_front', (ow - 0.004, 0.006, oh - 0.004), (0, -D / 2 + 0.04, oz + oh / 2), glass, bev=0.0015,
                  uv=None))
    o.append(rbox('bed', (ow - 0.02, fb_d - 0.02, 0.03), (0, yo + fb_d / 2, oz + 0.015), black, bev=0.003, uv=None))
    rng = np.random.default_rng(3)
    for i in range(140):
        x = rng.uniform(-ow / 2 + 0.03, ow / 2 - 0.03)
        y = rng.uniform(yo + 0.02, yo + fb_d - 0.03)
        r = rng.uniform(0.012, 0.022)
        p = softbox('stone', (r * 2, r * 1.6, r * 1.1), r * 0.5, r * 0.5, stone, uv=None, k=2)
        o.append(moved(rot(p, rz=float(rng.uniform(0, 180))), (x, y, oz + 0.032 + r * 0.4)))
    # flames: soft vertical ribbons along the burner line, emissive (the game can animate their strength)
    frng = np.random.default_rng(21)
    for row, yy in enumerate((0.35, 0.55)):
        n_f = 11 if row == 0 else 9
        for i in range(n_f):
            x = -ow / 2 + 0.09 + (ow - 0.18) * (i + 0.5 * row) / (n_f - 1 + 0.5 * row) + frng.uniform(-0.02, 0.02)
            hgt = frng.uniform(0.09, 0.2) * (0.8 if row else 1.0)
            wid = frng.uniform(0.045, 0.08)
            lean = frng.uniform(-0.03, 0.03)
            verts, faces = [], []
            for j in range(9):
                t = j / 8
                w = wid * (math.sin(math.pi * min(1.0, 0.15 + t * 0.95)) ** 0.8) * (1 - t) ** 0.35 + 0.002
                sway = lean * t * t + 0.01 * math.sin(t * 5 + i)
                verts += [(x - w + sway, yo + fb_d * yy, oz + 0.04 + hgt * t),
                          (x + w + sway, yo + fb_d * yy, oz + 0.04 + hgt * t)]
            for j in range(8):
                faces.append((2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2))
            o.append(mesh_obj('flame', verts, faces, flame, smooth=True))
    # floating oak hearth bench below, and a thin brass-free reveal line around the opening
    o.append(rbox('hearth', (W + 0.6, 0.45, 0.07), (0.3, -D / 2 - 0.2, 0.30), oak, bev=0.004, segs=3, uv=1.0))
    o.append(rbox('hearth_support', (W + 0.5, 0.3, 0.26), (0.3, -D / 2 - 0.1, 0.13), black, bev=0.002, uv=None))
    return o, ('Modern linear gas fireplace wall: 2.2 x 1.3 m black marble surround with a 1.5 m opening, glass front, '
               'reeded black ceramic back, bed of dark stones and 20 soft emissive flame ribbons in two rows (material flame), long floating '
               'oak hearth bench.'), {'warm': (0, -1.0, 0.0), 'sit_hearth': (0.9, -D / 2 - 0.2, 0.34)}, None, \
        {'wall': True}


# ------------------------------------------------------------------------------------------------------- bookshelf
def spines_maps(n=24, size=1024, seed=6):
    """An atlas of n book spines side by side: cloth and leather colours, gold bands, title blocks."""
    tag = f'spines_{n}_{size}_{seed}'
    if os.path.exists(os.path.join(WORK, f'{tag}_Color.jpg')):
        return {k: os.path.join(WORK, f'{tag}_{k}.jpg') for k in ('Color', 'NormalGL', 'Roughness')}
    rng = np.random.default_rng(seed)
    pal = [(0.42, 0.08, 0.07), (0.07, 0.14, 0.24), (0.10, 0.22, 0.14), (0.62, 0.55, 0.42), (0.08, 0.08, 0.08),
           (0.75, 0.72, 0.65), (0.50, 0.30, 0.12), (0.22, 0.20, 0.28), (0.80, 0.42, 0.20), (0.32, 0.38, 0.40)]
    v, u = np.mgrid[0:size, 0:size].astype(np.float32) / size
    col = np.zeros((size, size, 3), np.float32)
    rgh = np.zeros((size, size, 3), np.float32) + 0.7
    h = np.zeros((size, size), np.float32)
    idx = np.minimum((u * n).astype(int), n - 1)
    fu = np.mod(u * n, 1.0)
    for k in range(n):
        m = idx == k
        c = np.array(pal[rng.integers(len(pal))])
        col[m] = c
        gold = np.array((0.72, 0.56, 0.28))
        bands = rng.uniform(0.06, 0.12, 2)
        band = ((np.abs(v - bands[0]) < 0.008) | (np.abs(v - (1 - bands[1])) < 0.008)) & m
        col[band] = gold
        rgh[band] = 0.3
        t0, t1 = rng.uniform(0.25, 0.35), rng.uniform(0.55, 0.75)
        title = m & (v > t0) & (v < t1) & (np.abs(fu - 0.5) < 0.12) & (np.mod(v * 90, 1) < 0.6)
        col[title] = gold if rng.random() < 0.6 else (0.92, 0.9, 0.85)
        h[band | title] = 1
    edge = np.abs(fu - 0.5) * 2
    col *= (1 - 0.35 * edge ** 6)[..., None]         # rounded spine shading
    h += 1 - edge ** 4
    return _save_set(tag, np.clip(col, 0, 1), height_to_normal(h, 2.0), rgh)


def fit_uv(ob, u0, u1):
    """Squeeze the object's UVs into the atlas strip u0..u1, v 0..1."""
    me = ob.data
    uv = me.uv_layers.active.data
    us = np.array([d.uv[0] for d in uv])
    vs = np.array([d.uv[1] for d in uv])
    umin, umax = us.min(), us.max()
    vmin, vmax = vs.min(), vs.max()
    for i, d in enumerate(uv):
        d.uv = (u0 + (us[i] - umin) / max(umax - umin, 1e-6) * (u1 - u0), (vs[i] - vmin) / max(vmax - vmin, 1e-6))


def b_bookshelf():
    oak = pbr('wood', asset='Wood066', size=1024, tint=(0.58, 0.42, 0.27), mix=0.55, normal=0.6, rough_bias=0.05)
    paint = pbr('paint_cabinet', asset='Wood049', tint=(0.13, 0.17, 0.24), mix=1.0, contrast=0.08, size=512, rough_bias=-0.15,
                normal=0.12, coat=0.15)
    brass = pbr('brass', color=(0.80, 0.62, 0.34), metal=1.0, rough=0.26)
    books = pbr('books', maps=spines_maps(), normal=0.8)
    ceramic = pbr('ceramic', color=(0.86, 0.84, 0.78), rough=0.35, coat=0.3)
    led = pbr('lampshade', color=(1.0, 0.95, 0.85), rough=0.4, emit=(1.0, 0.9, 0.75), emit_strength=0.0)
    o = []
    W, H, D = 1.20, 2.40, 0.38
    wall = D / 2
    side = 0.025
    o.append(rbox('side', (side, D, H), (-W / 2 + side / 2, 0, H / 2), oak, bev=0.002, uv=0.8, uv_rot=True))
    o.append(rbox('side', (side, D, H), (W / 2 - side / 2, 0, H / 2), oak, bev=0.002, uv=0.8, uv_rot=True))
    o.append(rbox('back', (W - 2 * side, 0.012, H - 0.1), (0, wall - 0.006, H / 2 + 0.05), oak, bev=0.001, uv=0.8,
                  uv_rot=True))
    o.append(rbox('crown', (W + 0.04, D + 0.02, 0.05), (0, -0.01, H - 0.025), oak, bev=0.004, segs=3, uv=0.8))
    o.append(rbox('kick', (W - 0.04, 0.02, 0.09), (0, -D / 2 + 0.05, 0.045), oak, bev=0.001, uv=None))
    # lower cabinet with two painted shaker doors and brass knobs
    ch = 0.80
    o.append(rbox('counter', (W - 2 * side, D - 0.01, 0.03), (0, -0.005, ch + 0.015), oak, bev=0.003, uv=0.8))
    dw = (W - 2 * side - 0.009) / 2
    for sx in (-1, 1):
        o.append(shaker('door', dw, ch - 0.1, 0.019, (sx * (dw / 2 + 0.0015), -D / 2 + 0.0095, 0.09 + (ch - 0.1) / 2),
                        frame=0.06, recess=0.006, mat=paint, bev=0.002, uv=0.5))
        o.append(knob('knob', (sx * 0.05, -D / 2, 0.09 + (ch - 0.1) * 0.75), brass))
    # open shelves above
    shelves = [ch + 0.03 + k * 0.38 for k in range(1, 5)]
    for z in shelves:
        o.append(rbox('shelf', (W - 2 * side, D - 0.03, 0.028), (0, 0.0, z), oak, bev=0.002, uv=0.8))
        o.append(rbox('led', (W - 2 * side - 0.06, 0.012, 0.004), (0, -D / 2 + 0.05, z - 0.016), led, bev=0.001, uv=None))
    rng = np.random.default_rng(12)
    levels = [ch + 0.03] + shelves
    n_atlas = 24
    for li, z in enumerate(levels[:-1]):
        z0 = z + 0.015
        x = -W / 2 + side + 0.01
        xmax = W / 2 - side - 0.01
        # leave room for a vase on two shelves
        if li in (1, 3):
            vx = rng.uniform(-0.3, 0.3)
            vs = lathe('vase', [(0, 0), (0.05, 0), (0.07, 0.05), (0.075, 0.12), (0.05, 0.2), (0.03, 0.24), (0.035, 0.26),
                                (0.028, 0.26), (0.022, 0.24), (0, 0.22)], 32, ceramic)
            o.append(moved(vs, (vx, 0.02, z0)))
            gaps = [(vx - 0.1, vx + 0.1)]
        else:
            gaps = []
        while x < xmax - 0.03:
            if any(a <= x <= b for a, b in gaps):
                x = gaps[0][1] + 0.005
                continue
            if rng.random() < 0.08 and xmax - x > 0.3:
                # a horizontal stack
                sy = 0.0
                for k in range(int(rng.integers(3, 6))):
                    t = rng.uniform(0.025, 0.05)
                    w, d = rng.uniform(0.18, 0.26), rng.uniform(0.15, 0.2)
                    b = rbox('book', (w, d, t), (x + 0.14, -0.02, z0 + sy + t / 2), books, bev=0.002, segs=1, uv=0.3)
                    a = int(rng.integers(n_atlas))
                    fit_uv(b, a / n_atlas, (a + 1) / n_atlas)
                    o.append(b)
                    sy += t
                x += 0.29
                continue
            t = rng.uniform(0.022, 0.055)
            h = rng.uniform(0.2, 0.31)
            d = rng.uniform(0.15, 0.22)
            lean = 0.0
            b = rbox('book', (t, d, h), (0, 0, 0), books, bev=0.002, segs=1, uv=0.3)
            a = int(rng.integers(n_atlas))
            fit_uv(b, a / n_atlas, (a + 1) / n_atlas)
            if rng.random() < 0.05 and x > -W / 2 + 0.1:
                lean = rng.uniform(8, 16)
            rot(b, ry=lean)
            moved(b, (x + t / 2 + math.sin(math.radians(lean)) * h / 2, -D / 2 + 0.03 + d / 2 + rng.uniform(0, 0.02),
                      z0 + h / 2 * math.cos(math.radians(lean))))
            o.append(b)
            x += t + (0.002 if lean == 0 else math.sin(math.radians(lean)) * h + 0.004)
    return o, ('1.2 m built-in oak bookcase (2.4 m): lower cabinet with navy shaker doors and brass knobs, four open shelves '
               'with LED strips (material lampshade), ~120 books with cloth/leather spines, gold bands and titles from a '
               'spine atlas, a few leaning and stacked, ceramic vases.'), {'browse': (0, -0.7, 0.0)}, None, {'wall': True}


# ----------------------------------------------------------------------------------------------- desk + office chair
def b_desk():
    walnut = pbr('wood', asset='Wood051', size=1024, color_gain=1.1, normal=0.6)
    leather = pbr('leather', asset='Leather021', tint=(0.10, 0.09, 0.08), mix=0.85, size=1024, normal=0.8)
    brass = pbr('brass', color=(0.80, 0.62, 0.34), metal=1.0, rough=0.26)
    o = []
    W, D, H = 1.80, 0.85, 0.76
    t = 0.045
    top = apply_mods(rbox('top', (W, D, t), (0, 0, H - t / 2), walnut, bev=0.006, segs=4, uv=1.0))
    o.append(top)
    # leather writing inset with stitched welt
    o.append(softbox('pad', (0.70, 0.42, 0.006), 0.003, (0.1, 0.1, 0.006), leather, loc=(-0.25, -0.12, H + 0.003), uv=0.4,
                     k=2))
    o.append(poly_tube('pad_welt', rrect_path(0.70, 0.42, 0.012, H + 0.004, 3, -0.25, -0.12), 0.0025, leather, sides=6))
    # waterfall left panel, right drawer pedestal, recessed modesty panel
    o.append(rbox('panel', (t, D, H - t), (-W / 2 + t / 2, 0, (H - t) / 2), walnut, bev=0.006, segs=4, uv=1.0, uv_rot=True))
    pw = 0.46
    px = W / 2 - pw / 2
    o.append(rbox('pedestal', (pw, D - 0.04, H - t), (px, 0.02, (H - t) / 2), walnut, bev=0.004, segs=3, uv=1.0,
                  uv_rot=True))
    o.append(rbox('modesty', (W - pw - t, 0.025, 0.42), (-t / 2 - pw / 2 + 0.0, D / 2 - 0.08, H - t - 0.21), walnut,
                  bev=0.003, uv=1.0))
    gap = 0.003
    hs = [0.14, 0.2, 0.32]
    z = H - t - 0.01
    sc = (H - t - 0.03 - 2 * gap) / sum(hs)
    for hh in hs:
        hh *= sc
        o.append(shaker('drawer', pw - 0.02, hh, 0.02, (px, -D / 2 + 0.01, z - hh / 2), mat=walnut, slab=True, bev=0.002,
                        uv=1.0, uv_rot=False))
        o.append(bar_pull('pull', 0.18, (px, -D / 2, z - min(0.05, hh / 3)), brass, axis='X', dia=0.011, standoff=0.03))
        z -= hh + gap
    # desk accessories: a brass desk lamp and a closed laptop
    o.append(moved(lathe('lamp_base', [(0, 0), (0.07, 0), (0.07, 0.01), (0.06, 0.018), (0, 0.02)], 32, brass),
                   (0.6, 0.2, H)))
    o.append(tube('lamp_arm', [(0.6, 0.2, H + 0.02), (0.62, 0.18, H + 0.3), (0.55, 0.05, H + 0.42)], 0.006, brass, res=8,
                  bevel_res=4))
    sh = lathe('lampshade', [(0.0, 0.0), (0.035, 0.0), (0.075, -0.08), (0.072, -0.085), (0.03, -0.004), (0, -0.002)], 32,
               pbr('lampshade', color=(0.04, 0.05, 0.04), rough=0.4, metal=0.5))
    o.append(moved(rot(sh, rx=-25), (0.55, 0.05, H + 0.43)))
    alu = pbr('aluminium', color=(0.72, 0.72, 0.74), metal=1.0, rough=0.3)
    o.append(rbox('laptop', (0.31, 0.22, 0.016), (-0.25, -0.12, H + 0.006 + 0.008), alu, bev=0.004, segs=3, uv=None))
    anchors = {'sit': (-0.25, -0.75, 0.0), 'work': (-0.25, -0.12, H)}
    return o, ('Executive desk 1.8 x 0.85 m in walnut: 4.5 cm top, waterfall left panel, three-drawer pedestal with brass bar '
               'pulls, recessed modesty panel, black leather writing pad with welt, brass task lamp, closed laptop.'), anchors


def b_office_chair():
    leather = pbr('leather', asset='Leather021', tint=(0.09, 0.08, 0.075), mix=0.85, size=1024, normal=0.9, sheen=0.2)
    chrome = pbr('chrome', color=(0.86, 0.87, 0.88), metal=1.0, rough=0.08)
    black = pbr('plastic_black', color=(0.02, 0.02, 0.02), rough=0.45)
    o = []
    # five-star base with casters
    for k in range(5):
        a = TAU * k / 5 + math.pi / 2
        ex, ey = 0.33 * math.cos(a), 0.33 * math.sin(a)
        o.append(tube('star_arm', [(0, 0, 0.13), (ex * 0.5, ey * 0.5, 0.12), (ex, ey, 0.085)], 0.018, chrome, res=6,
                      bevel_res=4))
        o.append(moved(lathe('caster_fork', [(0, 0), (0.018, 0), (0.02, 0.02), (0.015, 0.03), (0, 0.03)], 16, black),
                       (ex, ey, 0.055)))
        w = lathe('caster', [(0, -0.012), (0.026, -0.012), (0.029, -0.006), (0.03, 0.0), (0.029, 0.006), (0.026, 0.012),
                             (0, 0.012)], 20, black)
        o.append(moved(rot(w, ry=90, rz=math.degrees(a)), (ex + 0.02 * math.cos(a), ey + 0.02 * math.sin(a), 0.03)))
    o.append(lathe('hub', [(0, 0.1), (0.05, 0.1), (0.055, 0.12), (0.045, 0.15), (0, 0.15)], 24, chrome))
    o.append(lathe('gas_lift', [(0, 0.15), (0.028, 0.15), (0.028, 0.3), (0.02, 0.3), (0.02, 0.42), (0, 0.42)], 24, chrome))
    o.append(rbox('mechanism', (0.26, 0.24, 0.05), (0, 0, 0.42), black, bev=0.01, segs=3, uv=None))
    seat_z = 0.47
    o.append(softbox('seat', (0.54, 0.52, 0.11), 0.05, (0.05, 0.05, 0.04), leather,
                     deform=cushion_deform(0.018, 0.012, 0.004, sag=0.006), loc=(0, -0.02, seat_z + 0.055), uv=0.35, k=4))
    # tall back with channel stitching, slightly curved and reclined
    bk = softbox('back', (0.52, 0.10, 0.80), 0.05, (0.025, 0.04, 0.05), leather,
                 deform=headboard_channels(6, depth=0.01, width=0.012, top_frac=0.85), uv=0.35, k=4)
    for v in bk.data.vertices:          # wrap the back around the sitter
        v.co.y += 0.12 * (v.co.x / 0.26) ** 2 * 0.5
    rot(bk, rx=-10)
    o.append(moved(bk, (0, 0.28, seat_z + 0.48)))
    o.append(tube('back_spine', [(0, 0.12, seat_z + 0.02), (0, 0.27, seat_z + 0.06), (0, 0.33, seat_z + 0.25)], 0.02,
                  chrome, res=6, bevel_res=4))
    # chrome loop arms with leather pads
    for sx in (-1, 1):
        x = sx * 0.3
        o.append(tube('arm', [(x * 0.85, -0.05, seat_z + 0.02), (x, -0.08, seat_z + 0.2), (x, 0.06, seat_z + 0.22),
                              (x, 0.18, seat_z + 0.2), (x * 0.85, 0.2, seat_z + 0.02)], 0.012, chrome, res=10,
                      bevel_res=4))
        o.append(softbox('arm_pad', (0.06, 0.26, 0.03), 0.012, (0.02, 0.04, 0.012), leather,
                         loc=(x, 0.06, seat_z + 0.24), uv=0.35, k=3))
    return o, ('High-back executive chair: black leather seat and wrap-around back with channel stitching, chrome loop arms '
               'with leather pads, chrome back spine, gas lift and five-star base on casters.'), \
        {'sit': (0, -0.02, seat_z + 0.11), 'use': (0, -0.6, 0.0)}


# --------------------------------------------------------------------------------------------- dining table + chair
def b_dining_table():
    oak = pbr('wood', asset='Wood066', size=1024, tint=(0.62, 0.46, 0.30), mix=0.5, normal=0.6, rough_bias=0.05)
    steel = pbr('metal_black', color=(0.025, 0.025, 0.028), metal=0.6, rough=0.35)
    o = []
    L, D, H, t = 2.40, 1.00, 0.76, 0.04
    # top: knife-edge underbevel so the 4 cm slab reads thin; rounded corners
    plan = rrect_path(L, D, 0.05, 0.0, 6)
    pts = [(x, y) for x, y, _ in plan]
    top = loft('top', [ring(offset2d(pts, -0.03), H - t), ring(offset2d(pts, -0.002), H - 0.018),
                       ring(pts, H - 0.012), ring(pts, H - 0.003), ring(offset2d(pts, -0.003), H)], oak, cap_start=True,
               cap_end=True, uv=1.0)
    uv_box(top, 1.0)
    smooth_by_angle(top, 35)
    o.append(top)
    # trapezoid sled legs in black steel (rounded rectangular tube), with a stretcher
    for sx in (-1, 1):
        x = sx * (L / 2 - 0.3)
        path = [(x, -0.38, 0.005), (x, -0.30, H - t - 0.005), (x, 0.30, H - t - 0.005), (x, 0.38, 0.005)]
        o.append(poly_tube('leg_frame', path, 0.022, steel, closed=True, sides=8))
    o.append(rbox('stretcher', (L - 0.6, 0.05, 0.03), (0, 0, H - t - 0.03), steel, bev=0.008, segs=3, uv=None))
    anchors = {f'seat_{i + 1}': p for i, p in enumerate(
        [(-0.75, -0.75, 0), (0, -0.75, 0), (0.75, -0.75, 0), (-0.75, 0.75, 0), (0, 0.75, 0), (0.75, 0.75, 0),
         (-1.5, 0, 0), (1.5, 0, 0)])}
    return o, ('Dining table for 8, 2.4 x 1.0 m: solid oak 4 cm top with a knife-edge underbevel and rounded corners, black '
               'steel sled legs and stretcher.'), anchors


def b_dining_chair():
    fab = pbr('fabric_upholstery', asset='Fabric045', tint=(0.62, 0.57, 0.50), mix=0.85, size=1024, normal=1.0, sheen=0.7)
    walnut = pbr('wood', asset='Wood051', size=1024, color_gain=1.1, normal=0.5)
    o = []
    seat_z = 0.47
    o.append(softbox('seat', (0.46, 0.46, 0.08), 0.04, (0.04, 0.04, 0.03), fab,
                     deform=cushion_deform(0.014, 0.008, 0.006, sag=0.004), loc=(0, -0.02, seat_z - 0.04), uv=0.4, k=4))
    o.append(poly_tube('piping', rrect_path(0.462, 0.462, 0.04, seat_z - 0.04, 4, 0, -0.02), 0.0035, fab, sides=6))
    # curved upholstered back: a swept band following an arc, crowned
    rings = []
    for z in np.linspace(seat_z + 0.05, seat_z + 0.40, 9):
        t = (z - seat_z - 0.05) / 0.35
        rr = []
        for i in range(29):
            a = math.pi * (0.18 + 0.64 * i / 28)
            R = 0.36
            rr.append((R * math.cos(a) * (1.0 - 0.06 * t) * 0.72, 0.21 + R * (math.sin(a) - 1) * 0.35 + 0.03 * t, z))
        rings.append(rr)
    back = loft('back', rings, fab, closed=False, uv=0.4)
    solidify(back, 0.05, 0)
    bevel(back, 0.012, 3, 60, True)
    o.append(back)
    for sx in (-1, 1):
        for sy in (-1, 1):
            rings = []
            for k, z in enumerate(np.linspace(seat_z - 0.08, 0.0, 7)):
                f = k / 6
                s = 0.017 - 0.005 * f
                splay = 0.02 * f
                rings.append(superellipse(s, s, 2.0, 18, sx * (0.19 + splay), sy * (0.17 + splay) - 0.02, z))
            o.append(loft('leg', rings, walnut, cap_start=True, cap_end=True, uv=0.3))
    o.append(rbox('apron', (0.4, 0.38, 0.04), (0, -0.02, seat_z - 0.1), walnut, bev=0.006, segs=3, uv=0.5))
    return o, ('Upholstered dining chair: linen-look seat with piping, curved wrap-around upholstered back, tapered splayed '
               'walnut legs.'), {'sit': (0, -0.02, seat_z), 'use': (0, -0.55, 0.0)}


# ------------------------------------------------------------------------------------------------------------ lights
def globe(o, x, y, z, r, glass, bulb, brass, cable):
    g = lathe('globe', [(0, -r), (r * 0.5, -r * 0.87), (r * 0.87, -r * 0.5), (r, 0), (r * 0.87, r * 0.5),
                        (r * 0.5, r * 0.85), (r * 0.25, r * 0.97), (r * 0.25, r * 1.03), (0, r * 1.03)], 40, glass)
    o.append(moved(g, (x, y, z)))
    o.append(moved(lathe('cap', [(0, 0), (r * 0.3, 0), (r * 0.32, 0.02), (0.012, 0.05), (0, 0.05)], 24, brass),
                   (x, y, z + r * 1.0)))
    o.append(moved(lathe('bulb', [(0, -0.03), (0.02, -0.02), (0.022, 0.0), (0.012, 0.03), (0, 0.035)], 16, bulb),
                   (x, y, z)))
    o.append(tube('cable', [(x, y, z + r + 0.05), (x, y, 2.70)], 0.0025, cable, res=3, bevel_res=2, smooth_path=False))


def b_pendants():
    glass = pbr('glass', color=(0.55, 0.50, 0.44), rough=0.05, transmission=1.0, alpha=0.4, ior=1.5)
    bulb = pbr('bulb', color=(1.0, 0.8, 0.5), emit=(1.0, 0.7, 0.4), emit_strength=8.0)
    brass = pbr('brass', color=(0.80, 0.62, 0.34), metal=1.0, rough=0.26)
    cable = pbr('cable', color=(0.02, 0.02, 0.02), rough=0.6)
    o = []
    o.append(moved(lathe('canopy', [(0, 2.70), (0.22, 2.70), (0.22, 2.69), (0.2, 2.665), (0, 2.66)], 48, brass), (0, 0, 0)))
    for (x, y, z, r) in ((0, 0, 1.85, 0.14), (0.13, 0.08, 2.05, 0.11), (-0.12, 0.1, 1.95, 0.12), (0.08, -0.13, 2.15, 0.1),
                         (-0.1, -0.1, 2.25, 0.09)):
        globe(o, x, y, z, r, glass, bulb, brass, cable)
    return o, ('Cluster of five smoked-glass globe pendants on black cables from a round brass canopy (ceiling 2.70 m), '
               'warm filament bulbs (material bulb, emissive). Origin at floor level; hangs from 1.71 m to 2.70 m.'), \
        {'ceiling': (0, 0, 2.70)}, {'_keep_z': True}, None


def b_floor_lamp():
    marble = pbr('marble', asset='Marble006', size=1024, rough_gain=0.5, normal=0.3, coat=0.4)
    brass = pbr('brass', color=(0.80, 0.62, 0.34), metal=1.0, rough=0.26)
    shade = pbr('lampshade', color=(0.86, 0.84, 0.80), rough=0.45, metal=0.3)
    inner = pbr('lampshade_inner', color=(0.95, 0.94, 0.9), rough=0.6, emit=(1.0, 0.85, 0.6), emit_strength=0.0)
    bulb = pbr('bulb', color=(1.0, 0.8, 0.5), emit=(1.0, 0.7, 0.4), emit_strength=8.0)
    o = []
    o.append(softbox('base', (0.36, 0.28, 0.24), 0.02, (0.05, 0.05, 0.05), marble, loc=(0, 0, 0.12), uv=0.6, k=3))
    # the arc: rises from the block, sweeps over ~1.7 m, drops to the shade
    pts = [(0, 0, 0.24), (0.0, 0, 1.0), (0.1, 0, 1.75), (0.45, 0, 2.12), (0.95, 0, 2.18), (1.4, 0, 2.0),
           (1.62, 0, 1.78), (1.68, 0, 1.68)]
    o.append(tube('arc', pts, 0.013, brass, res=24, bevel_res=6))
    o.append(moved(lathe('collar', [(0, 0), (0.025, 0), (0.027, 0.03), (0.02, 0.05), (0, 0.05)], 24, brass), (0, 0, 0.24)))
    # dome shade: outer shell (lampshade), white inside, bulb
    prof = [(0.0, 0.0), (0.03, 0.0), (0.1, -0.05), (0.17, -0.13), (0.2, -0.2), (0.205, -0.21)]
    out_sh = lathe('lampshade', prof, 48, shade)
    solidify(out_sh, 0.003, 1)
    o.append(moved(out_sh, (1.68, 0, 1.66)))
    inn = lathe('shade_inner', [(x * 0.985, z - 0.003) for x, z in prof], 48, inner)
    o.append(moved(inn, (1.68, 0, 1.66)))
    o.append(moved(lathe('bulb', [(0, -0.09), (0.03, -0.075), (0.034, -0.05), (0.015, -0.02), (0, -0.015)], 20, bulb),
                   (1.68, 0, 1.66)))
    return o, ('Arc floor lamp: black marble block base, brass arc sweeping 1.7 m out and 2.2 m high, spun dome shade '
               '(material lampshade) with a white inside and a warm bulb (material bulb).'), \
        {'light': (1.68, 0, 1.45), 'reach': (1.68, 0, 0.0)}


if __name__ == '__main__':
    run({'piano_grand': b_piano, 'fireplace_modern_linear': b_fireplace, 'bookshelf_builtin_120': b_bookshelf,
         'desk_executive': b_desk, 'office_chair_executive': b_office_chair, 'dining_table_8': b_dining_table,
         'dining_chair_upholstered': b_dining_chair, 'pendant_light_cluster': b_pendants,
         'floor_lamp_arc': b_floor_lamp})
