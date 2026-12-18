"""Living room soft goods: sectional sofa, armchair, curtain panel, rugs."""
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from common import *  # noqa
from common import _base_maps, _combine_normals, _save_set
from mathutils import Euler


def rot(ob, rx=0.0, ry=0.0, rz=0.0):
    """Rotate an object about its own location and bake it."""
    ob.rotation_euler = (math.radians(rx), math.radians(ry), math.radians(rz))
    apply_xform(ob)
    return ob


def legs_tapered(o, pts, h, mat, top=0.022, bot=0.014, cap=None):
    for (x, y) in pts:
        rings = []
        for k, z in enumerate(np.linspace(h, 0.012 if cap else 0.0, 6)):
            f = k / 5
            r = top + (bot - top) * f
            rings.append(superellipse(r, r, 2.0, 20, x, y, z))
        o.append(loft('leg', rings, mat, cap_start=True, cap_end=True, uv=0.3))
        if cap:
            c = lathe('foot_cap', [(0, 0), (bot, 0), (bot + 0.0015, 0.004), (bot, 0.012), (0, 0.012)], 20, cap)
            c.location = (x, y, 0)
            o.append(c)


# ------------------------------------------------------------------------------------------------------------- sofa
def b_sectional():
    """L-shaped sectional, chaise on the right (from the front): 3.0 m wide, 1.0 m deep, chaise 1.65 m deep."""
    fab = pbr('fabric_upholstery', asset='Fabric061', tint=(0.58, 0.56, 0.52), mix=0.9, size=1024, normal=1.2, sheen=0.6,
              rough=0.95)
    pil = pbr('fabric_pillow', asset='Fabric045', tint=(0.32, 0.36, 0.30), mix=0.9, size=1024, normal=1.0, sheen=0.7)
    pil2 = pbr('fabric_cushion', asset='Fabric026', size=1024, tint=(0.62, 0.44, 0.30), mix=0.75, normal=0.9, sheen=0.5)
    oak = pbr('wood', asset='Wood066', size=1024, tint=(0.36, 0.25, 0.16), mix=0.6, normal=0.6)
    o = []
    W, D, CD = 3.0, 1.0, 1.65
    arm_w = 0.16
    base_z = 0.10                   # legs
    deck_h = 0.24
    seat_t = 0.18
    back_h = 0.82
    yf = -D / 2
    yb = D / 2
    chaise_w = 1.0
    xr = W / 2
    xc0 = xr - arm_w - chaise_w     # chaise starts
    # upholstered base (two softboxes: main run and chaise run)
    o.append(softbox('base', (W - 2 * arm_w + 0.02, D, deck_h), 0.03, (0.12, 0.08, 0.06), fab,
                     loc=(0, 0, base_z + deck_h / 2), uv=0.5, k=3))
    o.append(softbox('base_chaise', (chaise_w + 0.02, CD - D + 0.04, deck_h), 0.03, (0.1, 0.1, 0.06), fab,
                     loc=(xc0 + chaise_w / 2, yf - (CD - D) / 2 + 0.02, base_z + deck_h / 2), uv=0.5, k=3))
    # arms: left full-depth, right along the chaise
    o.append(softbox('arm', (arm_w, D, 0.62), 0.05, (0.04, 0.08, 0.06), fab,
                     deform=cushion_deform(0.01, 0.006, 0.01), loc=(-xr + arm_w / 2, 0, base_z + 0.31), uv=0.5, k=4))
    o.append(softbox('arm_r', (arm_w, CD, 0.62), 0.05, (0.04, 0.1, 0.06), fab,
                     deform=cushion_deform(0.01, 0.006, 0.01), loc=(xr - arm_w / 2, yb - CD / 2, base_z + 0.31), uv=0.5, k=4))
    # back frame along the whole width
    o.append(softbox('back_frame', (W - 2 * arm_w + 0.02, 0.18, back_h - base_z), 0.05, (0.12, 0.05, 0.08), fab,
                     deform=cushion_deform(0.008, 0.008, 0.0), loc=(0, yb - 0.09, base_z + (back_h - base_z) / 2), uv=0.5,
                     k=4))
    seat_z = base_z + deck_h + seat_t / 2
    # seat cushions: two on the main run, one long chaise cushion; crowned with a little sag
    run_w = xc0 - (-xr + arm_w)
    for i in range(2):
        cw = run_w / 2 - 0.004
        cx = -xr + arm_w + cw / 2 + i * (cw + 0.008)
        o.append(softbox('seat', (cw, D - 0.2, seat_t), 0.05, (0.07, 0.07, 0.045), fab,
                         deform=cushion_deform(0.018, 0.012, 0.006, sag=0.012), loc=(cx, yf + (D - 0.2) / 2, seat_z),
                         uv=0.5, k=4))
    o.append(softbox('seat_chaise', (chaise_w - 0.01, CD - 0.2, seat_t), 0.05, (0.07, 0.08, 0.045), fab,
                     deform=cushion_deform(0.02, 0.012, 0.006, sag=0.01),
                     loc=(xc0 + chaise_w / 2, yb - 0.18 - (CD - 0.2) / 2 + 0.0, seat_z), uv=0.5, k=4))
    # back cushions: plump, leaning back 12 degrees
    nb = 3
    bw = (W - 2 * arm_w) / nb - 0.01
    for i in range(nb):
        cx = -xr + arm_w + bw / 2 + 0.005 + i * (bw + 0.01)
        b = softbox('back_cushion', (bw, 0.50, 0.20), 0.07, (0.07, 0.06, 0.05), fab,
                    deform=pillow_deform(1.0, 0.04, 2.6, 0.04, seed=i + 2), loc=(0, 0, 0), uv=0.5, k=4)
        rot(b, rx=78)
        b.location = (cx, yb - 0.26, seat_z + seat_t / 2 + 0.24)
        apply_xform(b)
        o.append(b)
    # throw pillows
    for (x, y, rz, m, sz, s) in ((-xr + arm_w + 0.3, yb - 0.38, 14, pil, 0.50, 7), (-xr + arm_w + 0.72, yb - 0.4, -8, pil2,
                                                                                    0.45, 8),
                                 (xc0 + 0.25, yb - 0.4, 10, pil, 0.50, 9)):
        p = softbox('pillow', (sz, sz, 0.15), 0.05, (0.045, 0.045, 0.035), m,
                    deform=pillow_deform(1.0, 0.08, 3.0, 0.06, seed=s), uv=0.5, k=4)
        rot(p, rx=70, rz=rz)
        p.location = (x, y, seat_z + seat_t / 2 + 0.2)
        apply_xform(p)
        o.append(p)
    # low tapered oak legs
    pts = [(-xr + 0.06, yf + 0.06), (-xr + 0.06, yb - 0.06), (xr - 0.06, yb - 0.06), (xr - 0.06, yb - CD + 0.06),
           (xc0 + 0.06, yb - CD + 0.06), (-0.4, yb - 0.06), (-0.4, yf + 0.06)]
    legs_tapered(o, pts, base_z, oak, top=0.024, bot=0.016)
    anchors = {'sit_1': (-0.9, -0.15, seat_z + seat_t / 2), 'sit_2': (-0.2, -0.15, seat_z + seat_t / 2),
               'lie': (xc0 + chaise_w / 2, -0.35, seat_z + seat_t / 2), 'use': (-0.5, -0.95, 0.0)}
    return o, ('L-shaped sectional, 3.0 x 1.65 m, chaise on the right: oatmeal woven upholstery, crowned seat cushions with '
               'a slight sit-sag, three plump leaning back cushions, rounded arms, three throw pillows (sage, rust stripe), '
               'tapered oak legs.'), anchors


def b_armchair():
    fab = pbr('fabric_upholstery', asset='Fabric077', tint=(0.27, 0.33, 0.36), mix=0.9, size=1024, normal=1.0, sheen=0.7)
    walnut = pbr('wood', asset='Wood051', size=1024, color_gain=1.1, normal=0.5)
    brass = pbr('brass', color=(0.80, 0.62, 0.34), metal=1.0, rough=0.26)
    o = []
    W, D = 0.84, 0.86
    lz = 0.14
    o.append(softbox('base', (W, D, 0.22), 0.06, (0.06, 0.06, 0.05), fab, deform=cushion_deform(0.006, 0.01, 0.01),
                     loc=(0, 0, lz + 0.11), uv=0.5, k=4))
    for sx in (-1, 1):
        a = softbox('arm', (0.13, D - 0.06, 0.34), 0.06, (0.04, 0.06, 0.05), fab, deform=cushion_deform(0.012, 0.01, 0.008),
                    loc=(sx * (W / 2 - 0.065), 0.03, lz + 0.22 + 0.13), uv=0.5, k=4)
        o.append(a)
    bk = softbox('back', (W - 0.02, 0.16, 0.56), 0.06, (0.06, 0.04, 0.06), fab, deform=cushion_deform(0.006, 0.014, 0.0),
                 uv=0.5, k=4)
    rot(bk, rx=-10)
    bk.location = (0, D / 2 - 0.1, lz + 0.22 + 0.25)
    apply_xform(bk)
    o.append(bk)
    o.append(softbox('seat', (W - 0.27, D - 0.2, 0.15), 0.05, (0.05, 0.05, 0.04), fab,
                     deform=cushion_deform(0.02, 0.012, 0.004, sag=0.01), loc=(0, -0.07, lz + 0.22 + 0.07), uv=0.5, k=4))
    bc = softbox('back_cushion', (W - 0.3, 0.42, 0.16), 0.06, (0.05, 0.05, 0.04), fab,
                 deform=pillow_deform(1.0, 0.03, 2.6, 0.03, seed=3), uv=0.5, k=4)
    rot(bc, rx=76)
    bc.location = (0, D / 2 - 0.27, lz + 0.22 + 0.15 + 0.22)
    apply_xform(bc)
    o.append(bc)
    pts = [(sx * (W / 2 - 0.07), sy * (D / 2 - 0.07)) for sx in (-1, 1) for sy in (-1, 1)]
    legs_tapered(o, pts, lz, walnut, top=0.022, bot=0.014, cap=brass)
    return o, ('Upholstered lounge armchair: slate-blue weave, crowned seat and plump back cushion, rounded track arms, '
               'tapered walnut legs with brass caps.'), {'sit': (0, -0.1, lz + 0.22 + 0.15), 'use': (0, -0.8, 0.0)}


# ------------------------------------------------------------------------------------------------------------ curtain
def b_curtain():
    """One pinch-pleated linen panel on rings, on a 1.6 m black rod, hanging to a 2 cm break on the floor."""
    lin = pbr('fabric_curtain', asset='Fabric045', tint=(0.86, 0.83, 0.77), mix=0.85, size=1024, normal=1.0, sheen=0.6,
              rough=0.95)
    blk = pbr('metal_black', color=(0.025, 0.025, 0.028), metal=0.6, rough=0.35)
    o = []
    H = 2.80
    rod_z = H - 0.05
    top = rod_z - 0.06
    Wd = 1.30                       # gathered width
    nx, nz = 150, 70
    pleats = 9
    verts, faces = [], []
    for j in range(nz + 1):
        v = j / nz                  # 0 top -> 1 floor
        z = top - (top + 0.02) * v
        for i in range(nx + 1):
            u = i / nx
            x = (u - 0.5) * Wd * (1 + 0.06 * v)
            # pinch pleats at the top (tight), opening into soft rolling folds below
            ph = u * pleats * TAU + 0.55 * math.sin(u * TAU * 1.7 + 0.4) * v + 0.3 * math.sin(u * TAU * 3.1 + 1.3)
            amp = (0.030 + 0.034 * v) * (0.75 + 0.35 * math.sin(u * TAU * 2.2 + 0.9) * (0.4 + 0.6 * v))
            y = -amp * (math.sin(ph) + 0.25 * math.sin(2 * ph + 0.8 * v)) - 0.02 * v * math.sin(u * TAU * 1.3 + 0.5) \
                - 0.006 * math.sin(u * TAU * 11.0 + v * 6.0) * v
            if v < 0.05:
                y *= 0.6 + 8 * v
            zz = z
            if v > 0.985:           # the break: the last bit kicks out onto the floor
                zz = 0.004
                y -= (v - 0.985) * 3.0
            verts.append((x, y, zz))
    for j in range(nz):
        for i in range(nx):
            a = j * (nx + 1) + i
            faces.append((a, a + 1, a + nx + 2, a + nx + 1))
    cur = mesh_obj('curtain', verts, faces, lin, smooth=True)
    uv_planar(cur, 0.5, 'Y')
    solidify(cur, 0.004, 0)
    o.append(cur)
    # heading tape stiffener and rings
    for k in range(pleats + 1):
        x = (k / pleats - 0.5) * Wd
        r = lathe('ring', [(0.016, -0.0035), (0.022, -0.0035), (0.0235, 0.0), (0.022, 0.0035), (0.016, 0.0035),
                           (0.0145, 0.0)], 20, blk)
        r = rot(r, ry=90)
        r.location = (x, 0, rod_z)
        apply_xform(r)
        o.append(r)
        o.append(tube('hook', [(x, 0.0, rod_z - 0.02), (x, -0.005, top + 0.01)], 0.0018, blk, res=3, bevel_res=2,
                      smooth_path=False))
    o.append(tube('rod', [(-0.8, 0, rod_z), (0.8, 0, rod_z)], 0.014, blk, res=4, bevel_res=6, smooth_path=False))
    for sx in (-1, 1):
        f = lathe('finial', [(0, 0), (0.016, 0), (0.024, 0.02), (0.022, 0.05), (0.012, 0.065), (0, 0.068)], 24, blk)
        f = rot(f, ry=sx * 90)
        f.location = (sx * 0.8, 0, rod_z)
        apply_xform(f)
        o.append(f)
        o.append(tube('bracket', [(sx * 0.72, 0, rod_z), (sx * 0.72, 0.09, rod_z)], 0.008, blk, res=3, bevel_res=4,
                      smooth_path=False))
    return o, ('Floor-length linen curtain panel (2.80 m to the rod) with pinch pleats easing into soft folds and a short '
               'break on the floor, on rings and a 1.6 m matte black rod with finials and wall brackets.'), {}, None, \
        {'wall': True}


# --------------------------------------------------------------------------------------------------------------- rugs
def rug_maps(asset, W, D, field, tone1, tone2, border, round_=False, seed=4, size=1024, reps=8):
    """One texture across the whole rug (UV 0..1 = the rug): a field with soft abstract shapes in two tones, a woven
    border band, and the pile's own fibre detail tiled `reps` times on top."""
    tag = 'rug_' + hashlib.md5(json.dumps([asset, W, D, field, tone1, tone2, border, round_, seed, size, reps]).encode()
                               ).hexdigest()[:10]
    if os.path.exists(os.path.join(WORK, f'{tag}_Color.jpg')):
        return {k: os.path.join(WORK, f'{tag}_{k}.jpg') for k in ('Color', 'NormalGL', 'Roughness')}
    t = size // reps
    c, n, r = _base_maps(asset, t)
    c = np.tile(c, (reps, reps, 1))[:size, :size]
    n = np.tile(n, (reps, reps, 1))[:size, :size]
    r = np.tile(r, (reps, reps, 1))[:size, :size]
    v, u = np.mgrid[0:size, 0:size].astype(np.float32) / size
    X, Y = (u - 0.5) * W, (v - 0.5) * D
    if round_:
        edge = W / 2 - np.sqrt(X ** 2 + Y ** 2)               # metres in from the edge
    else:
        edge = np.minimum(W / 2 - np.abs(X), D / 2 - np.abs(Y))
    lum = c @ np.array([0.2126, 0.7152, 0.0722])
    rel = 1 + ((lum / max(lum.mean(), 1e-3)) - 1) * 0.5
    # abstract shapes: two noise fields thresholded with soft (hand-tufted) edges
    n1 = noise2(u * W / 3, v * D / 3, 2, seed, 2)
    n2 = noise2(u * W / 3 + 7, v * D / 3 + 3, 2, seed + 5, 2)
    s1 = np.clip((n1 - 0.55) / 0.08, 0, 1)
    s2 = np.clip((n2 - 0.57) / 0.08, 0, 1) * (1 - s1)
    col = np.array(field)[None, None] * (1 - s1 - s2)[..., None] + np.array(tone1) * s1[..., None] + \
        np.array(tone2) * s2[..., None]
    band = ((edge > 0.10) & (edge < 0.14)).astype(np.float32)
    band = np.clip(band + ((edge > 0.155) & (edge < 0.165)), 0, 1)
    col = col * (1 - band[..., None]) + np.array(border) * band[..., None]
    col = col * rel[..., None]
    # carved outline where the tones meet (the pile is sheared lower there)
    cut = np.clip(1 - np.abs(np.gradient(s1 + 0.6 * s2 + band)[0]) * 40, 0, 1) * \
        np.clip(1 - np.abs(np.gradient(s1 + 0.6 * s2 + band)[1]) * 40, 0, 1)
    h = 0.5 + 0.5 * cut
    nrm = n
    rgh = np.clip(r * 0 + 0.95, 0, 1)
    return _save_set(tag, np.clip(col * (0.9 + 0.1 * h[..., None]), 0, 1) ** 1.6, nrm, rgh)


def uv_fit(ob, W, D):
    """UV 0..1 spans the rug's footprint (top view)."""
    me = ob.data
    if not me.uv_layers:
        me.uv_layers.new()
    uvl = me.uv_layers.active.data
    for poly in me.polygons:
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            uvl[li].uv = ((co.x + W / 2) / W, (co.y + D / 2) / D)


def b_rug_rect():
    W, D, h = 3.0, 2.0, 0.012
    pile = pbr('fabric_rug', maps=rug_maps('Carpet016', W, D, (0.66, 0.62, 0.55), (0.56, 0.50, 0.43), (0.72, 0.69, 0.63),
                                           (0.36, 0.31, 0.26)), normal=1.0, sheen=0.25, rough=1.0)
    bind = pbr('fabric_binding', asset='Fabric061', tint=(0.25, 0.22, 0.2), mix=0.9, size=512, sheen=0.5)
    rug = softbox('rug', (W, D, h), 0.006, (0.1, 0.1, 0.006), pile, deform=cushion_deform(0.0015, 0.0, 0.0),
                  loc=(0, 0, h / 2), uv=None, k=2)
    uv_fit(rug, W, D)
    o = [rug]
    o.append(poly_tube('binding', rrect_path(W + 0.002, D + 0.002, 0.012, h * 0.6, 3), 0.0065, bind, sides=8))
    return o, ('3 x 2 m hand-tufted-look wool rug: oatmeal field with soft low-contrast tonal abstract shapes, '
               'double border band, 12 mm pile, bound edge in charcoal tape.'), {}


def b_rug_round():
    pile = pbr('fabric_rug', maps=rug_maps('Carpet012', 2.0, 2.0, (0.46, 0.47, 0.46), (0.38, 0.39, 0.39), (0.54, 0.54, 0.52),
                                           (0.24, 0.24, 0.24), round_=True, seed=11), normal=1.0, sheen=0.25, rough=1.0)
    bind = pbr('fabric_binding', asset='Fabric061', tint=(0.28, 0.27, 0.25), mix=0.9, size=512, sheen=0.5)
    R, h = 1.0, 0.014
    prof = [(0, 0.0), (0.996, 0.0), (1.0, 0.004), (0.999, h - 0.004), (0.99, h), (0.5, h + 0.0015), (0.0, h + 0.002)]
    o = [lathe('rug', [(r * R, z) for r, z in prof], 128, pile, uv=None)]
    uv_fit(o[0], 2 * R, 2 * R)
    o.append(lathe('binding', [(R - 0.002, 0.0), (R + 0.004, 0.002), (R + 0.006, h * 0.6), (R + 0.004, h - 0.001),
                               (R - 0.002, h)], 128, bind))
    return o, '2 m round rug: heathered grey pile with soft tonal shapes, border ring, 14 mm, bound edge.', {}


if __name__ == '__main__':
    run({'sofa_sectional_modern': b_sectional, 'armchair_modern': b_armchair, 'curtain_panel_280': b_curtain,
         'rug_large_300x200': b_rug_rect, 'rug_round_200': b_rug_round})
