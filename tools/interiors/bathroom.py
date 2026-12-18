"""Bathroom: toilet, vanities, freestanding tub, walk-in shower, towel bar with draped towel, mirrors.

Wall at y = +W (Blender), fronts face -Y. Wall-hung pieces keep their mounting height (origin at floor level below them).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from common import *  # noqa


def mats():
    return dict(
        porcelain=pbr('porcelain', color=(0.93, 0.93, 0.92), rough=0.08, coat=0.6),
        chrome=pbr('chrome', color=(0.86, 0.87, 0.88), metal=1.0, rough=0.06),
        black=pbr('metal_black', color=(0.025, 0.025, 0.028), metal=0.6, rough=0.35),
        brass=pbr('brass', color=(0.80, 0.62, 0.34), metal=1.0, rough=0.26),
        glass=pbr('glass', color=(0.92, 0.96, 0.95), rough=0.02, transmission=1.0, alpha=0.25, ior=1.5),
        mirror=pbr('mirror', color=(0.95, 0.95, 0.95), metal=1.0, rough=0.015),
        quartz=pbr('quartz', asset='Marble012', size=1024, rough_gain=0.5, normal=0.3, coat=0.3),
        oak=pbr('wood', asset='Wood066', size=1024, tint=(0.62, 0.46, 0.31), mix=0.55, rough_bias=0.1, normal=0.6),
    )


# ------------------------------------------------------------------------------------------------------------- toilet
def b_toilet():
    M = mats()
    o = []
    wall = 0.34
    cy = -0.10                      # bowl centre
    a, b = 0.185, 0.27              # elongated plan
    # skirted one-piece body: rounds over at the rim into the bowl, bowl falls to the trapway
    prof = [(-0.012, 0.0), (-0.006, 0.004), (0.0, 0.012), (0.0, 0.36), (-0.003, 0.385), (-0.012, 0.398), (-0.026, 0.402),
            (-0.04, 0.398), (-0.05, 0.385), (-0.06, 0.36), (-0.085, 0.31, 1.0, 0.95), (-0.11, 0.25, 1.0, 0.9, 0.01),
            (-0.13, 0.2, 1, 0.85, 0.03), (-0.14, 0.17, 1, 0.8, 0.04)]
    body = sweep_se('bowl', a, b, prof, n=2.3, segs=72, mat=M['porcelain'], cy=cy, cap_end=True, uv=0.5)
    o.append(body)
    # water in the trap
    water = pbr('water', color=(0.8, 0.9, 0.92), rough=0.0, transmission=1.0, alpha=0.35, ior=1.33)
    o.append(loft('water', [superellipse(a - 0.135, (b - 0.135) * 0.8, 2.3, 48, 0, cy + 0.04, 0.19)], water, cap_start=True))
    # back block joining bowl to tank (skirt continues)
    o.append(softbox('neck', (0.28, 0.24, 0.36), 0.05, (0.05, 0.04, 0.05), M['porcelain'], loc=(0, 0.17, 0.19), uv=0.5, k=4))
    # tank with a slightly crowned lid and chrome dual-flush plate
    o.append(softbox('tank', (0.40, 0.17, 0.36), 0.035, (0.05, 0.04, 0.05), M['porcelain'], loc=(0, wall - 0.095, 0.58),
                     uv=0.5, k=4))
    o.append(softbox('tank_lid', (0.415, 0.185, 0.03), 0.012, (0.05, 0.04, 0.01), M['porcelain'],
                     deform=cushion_deform(0.003, 0.0, 0.0), loc=(0, wall - 0.095, 0.775), uv=0.5, k=4))
    for sx, r in ((-0.022, 0.018), (0.024, 0.024)):
        p = lathe('flush', [(0, 0), (r, 0), (r + 0.002, 0.002), (r, 0.006), (0, 0.006)], 32, M['chrome'])
        p.location = (sx, wall - 0.095, 0.79)
        o.append(p)
    # seat ring and lid: soft-close slim seat following the rim
    sec = [(-0.064, 0.404), (-0.066, 0.41), (-0.062, 0.418), (-0.03, 0.421), (0.0, 0.418), (0.006, 0.412), (0.004, 0.405),
           (-0.03, 0.403), (-0.064, 0.404)]
    o.append(sweep_se('seat', a, b, sec, n=2.3, segs=72, mat=M['porcelain'], cy=cy, uv=0.5))
    lid = sweep_se('lid', a + 0.004, b + 0.004, [(-0.004, 0.422), (0.0, 0.427), (-0.002, 0.438), (-0.012, 0.443)],
                   n=2.3, segs=72, mat=M['porcelain'], cy=cy, cap_start=True, cap_end=True, uv=0.5)
    o.append(lid)
    for sx in (-1, 1):
        h = lathe('hinge', [(0, -0.015), (0.011, -0.015), (0.012, 0.0), (0.011, 0.015), (0, 0.015)], 20, M['chrome'])
        h.rotation_euler = (0, math.pi / 2, 0)
        h.location = (sx * 0.08, cy + b - 0.01, 0.42)
        o.append(h)
    # supply line + stop valve at the wall
    o.append(tube('supply', [(-0.17, wall, 0.16), (-0.17, wall - 0.04, 0.16), (-0.17, wall - 0.05, 0.3),
                             (-0.15, wall - 0.06, 0.42)], 0.0045, M['chrome'], res=6, bevel_res=3))
    v = lathe('valve', [(0, 0), (0.018, 0), (0.02, 0.01), (0.012, 0.012), (0.012, 0.04), (0, 0.04)], 24, M['chrome'])
    v.rotation_euler = (math.pi / 2, 0, 0)
    v.location = (-0.17, wall, 0.16)
    o.append(v)
    return o, ('One-piece skirted toilet: elongated bowl rolled into a smooth rim, water in the trap, slim seat and lid on '
               'chrome hinges, crowned tank lid with chrome dual-flush buttons, supply line and stop valve.'), \
        {'sit': (0, -0.05, 0.43), 'use': (0, -0.65, 0.0)}


# ------------------------------------------------------------------------------------------------------------ vanities
def vanity(W, basins):
    M = mats()
    o = []
    wall = 0.28
    D = 0.55
    top_t = 0.03
    top_z = 0.86
    cab_h = 0.48
    cz1 = top_z - top_t
    cz0 = cz1 - cab_h
    yf = wall - D + 0.02
    # floating oak cabinet: two drawer rows, push-latch fronts with finger groove (no hardware)
    case = apply_mods(rbox('case', (W - 0.01, D - 0.04, cab_h), (0, wall - (D - 0.04) / 2, cz0 + cab_h / 2), M['oak'],
                           bev=0.003, segs=3, uv=0.6))
    cols = 2 if W > 1.0 else 1
    gap = 0.003
    fw = (W - 0.04 - gap * (cols - 1)) / cols
    rows = [0.18, cab_h - 0.04 - 0.18 - gap]
    for c in range(cols):
        x = -W / 2 + 0.02 + fw / 2 + c * (fw + gap)
        z = cz1 - 0.02
        for hh in rows:
            o.append(shaker('drawer', fw, hh, 0.019, (x, yf - 0.0095, z - hh / 2), mat=M['oak'], slab=True, bev=0.002,
                            uv=0.6, uv_rot=False))
            # finger groove: a dark rounded slot along the top of the front
            o.append(rbox('groove', (fw * 0.5, 0.004, 0.012), (x, yf - 0.019, z - 0.012),
                          pbr('carcass_dark', color=(0.05, 0.04, 0.035), rough=0.7), bev=0.002, segs=2, uv=None))
            z -= hh + gap
    # top with undermount oval basins
    top = rbox('top', (W, D, top_t), (0, wall - D / 2, top_z - top_t / 2), M['quartz'], bev=0.003, segs=3, uv=1.0)
    top = apply_mods(top)
    xs = [0.0] if basins == 1 else [-W / 4 - 0.02, W / 4 + 0.02]
    by = wall - D / 2 - 0.03
    ha, hb = 0.21, 0.15
    for x in xs:
        cut = loft('cut', [superellipse(ha, hb, 2.3, 64, x, by, top_z - top_t - 0.02),
                           superellipse(ha, hb, 2.3, 64, x, by, top_z + 0.02)], None, True, True, smooth=False)
        top = boolean(top, cut)
        hole = loft('cut2', [superellipse(ha + 0.01, hb + 0.01, 2.3, 48, x, by, cz1 - 0.2),
                             superellipse(ha + 0.01, hb + 0.01, 2.3, 48, x, by, cz1 + 0.01)], None, True, True, smooth=False)
        case = boolean(case, hole)
    uv_box(top, 1.0)
    uv_box(case, 0.6)
    o.append(top)
    o.append(case)
    for x in xs:
        z0 = top_z - top_t - 0.001
        prof = [(0.02, z0), (0.0, z0), (-0.01, z0 - 0.04), (-0.04, z0 - 0.11), (-0.09, z0 - 0.15), (-0.2, z0 - 0.16)]
        bs = sweep_se('basin', ha, hb, prof, n=2.3, segs=64, mat=M['porcelain'], cx=x, cy=by, cap_end=True, uv=0.4)
        solidify(bs, 0.004, 1)
        o.append(bs)
        d = lathe('drain', [(0, z0 - 0.155), (0.02, z0 - 0.155), (0.021, z0 - 0.152), (0, z0 - 0.151)], 24, M['brass'])
        d.location = (x, by, 0)
        o.append(d)
        # single-lever brushed brass tap behind the basin
        fz = top_z
        fy = by + hb + 0.07
        o.append(lathe('tap_base', [(0, fz), (0.025, fz), (0.025, fz + 0.004), (0.017, fz + 0.012), (0.016, fz + 0.16),
                                    (0, fz + 0.16)], 32, M['brass']))
        o[-1].location = (x, fy, 0)
        o.append(tube('spout', [(x, fy, fz + 0.15), (x, fy - 0.04, fz + 0.18), (x, fy - 0.12, fz + 0.18),
                                (x, fy - 0.14, fz + 0.165)], 0.009, M['brass'], res=8, bevel_res=4))
        o.append(tube('lever', [(x, fy + 0.0, fz + 0.165), (x, fy + 0.03, fz + 0.19), (x, fy + 0.07, fz + 0.2)], 0.0045,
                      M['brass'], res=6, bevel_res=3))
    anchors = {'use': (0, wall - D - 0.4, 0.0)}
    for i, x in enumerate(xs):
        anchors[f'basin_{i + 1}'] = (x, by, top_z - 0.08)
    return o, anchors


def b_vanity_double():
    o, a = vanity(1.50, 2)
    return o, ('1.5 m floating double vanity: oak case with four push-latch drawers and finger grooves, light marble-look '
               'quartz top with two undermount oval porcelain basins, brushed brass single-lever taps.'), a


def b_vanity_single():
    o, a = vanity(0.80, 1)
    return o, ('80 cm floating vanity: oak case, two push-latch drawers, quartz top, undermount oval porcelain basin, '
               'brushed brass single-lever tap.'), a


# ------------------------------------------------------------------------------------------------------------ bathtub
def b_tub():
    M = mats()
    o = []
    a, b = 0.85, 0.40
    prof = [(-0.09, 0.0, 1, 0.94), (-0.07, 0.03, 1, 0.97), (-0.03, 0.18), (-0.01, 0.38), (0.0, 0.56), (-0.004, 0.585),
            (-0.016, 0.598), (-0.032, 0.6), (-0.045, 0.59), (-0.05, 0.56), (-0.06, 0.4), (-0.085, 0.22), (-0.12, 0.1, 1, 0.97),
            (-0.17, 0.075, 1, 0.94)]
    o.append(sweep_se('tub', a, b, prof, n=2.15, segs=96, mat=M['porcelain'], cap_end=True, uv=0.6))
    # plinth recess shadow and drain
    o.append(sweep_se('plinth', a - 0.12, b - 0.1, [(0, 0.0), (0, 0.02)], n=2.15, segs=64,
                      mat=pbr('carcass_dark', color=(0.05, 0.05, 0.05), rough=0.7), cap_end=True))
    d = lathe('drain', [(0, 0.077), (0.035, 0.077), (0.036, 0.08), (0, 0.081)], 32, M['chrome'])
    d.location = (0.55, 0, 0)
    o.append(d)
    # floor-mounted tub filler (chrome) at the drain end
    fx, fy = 1.0, 0.0
    o.append(lathe('filler_base', [(0, 0), (0.04, 0), (0.04, 0.006), (0.024, 0.02), (0.021, 0.05), (0.02, 0.86),
                                   (0, 0.86)], 32, M['chrome']))
    o[-1].location = (fx, fy, 0)
    o.append(tube('filler_spout', [(fx, fy, 0.84), (fx, fy, 0.92), (fx - 0.06, fy, 0.98), (fx - 0.18, fy, 0.97),
                                   (fx - 0.22, fy, 0.92)], 0.012, M['chrome'], res=10, bevel_res=4))
    for dz, ln in ((0.7, 0.07), (0.74, 0.07)):
        o.append(tube('filler_lever', [(fx, fy, dz), (fx, fy - 0.04, dz + 0.01), (fx, fy - ln, dz + 0.02)], 0.005,
                      M['chrome'], res=6, bevel_res=3))
    # hand shower in its cradle
    o.append(tube('handshower', [(fx + 0.025, fy, 0.55), (fx + 0.03, fy, 0.7), (fx + 0.035, fy, 0.78)], 0.011, M['chrome'],
                  res=8, bevel_res=4))
    return o, ('Freestanding soaking tub 1.7 x 0.8 m: oval double-wall porcelain shell with a rolled rim, recessed plinth, '
               'chrome drain, floor-mounted chrome tub filler with two levers and hand shower.'), \
        {'bathe': (0, 0, 0.12), 'use': (0, -0.75, 0.0)}


# ------------------------------------------------------------------------------------------------------------ shower
def b_shower():
    M = mats()
    o = []
    W, D = 1.20, 0.90
    wall = D / 2
    tile = pbr('tile', maps=tile_maps(cols=6, rows=6, color=(0.80, 0.80, 0.78), grout=(0.55, 0.55, 0.53), stagger=False,
                                       gloss=0.25, tag='floor'), normal=1.0)
    # low tiled tray, sloped to a linear drain along the wall
    o.append(rbox('tray', (W, D, 0.04), (0, 0, 0.02), tile, bev=0.004, segs=3, uv=0.6))
    o.append(rbox('drain', (W - 0.16, 0.06, 0.004), (0, wall - 0.07, 0.041), M['chrome'], bev=0.001, uv=None))
    for i in range(30):
        o.append(rbox('slot', (0.012, 0.035, 0.002), (-(W - 0.2) / 2 + i * (W - 0.2) / 29, wall - 0.07, 0.0435),
                      pbr('carcass_dark', color=(0.02, 0.02, 0.02), rough=0.8), bev=0.0, uv=None))
    # fixed glass panel (walk-in), matte black wall channel, top support bar to the wall
    gw, gh = 0.90, 2.0
    gx = -W / 2 + gw / 2
    o.append(rbox('glass', (gw, 0.008, gh), (gx, -D / 2 + 0.06, 0.04 + gh / 2), M['glass'], bev=0.002, segs=2, uv=None))
    o.append(rbox('channel', (gw, 0.02, 0.025), (gx, -D / 2 + 0.06, 0.04 + 0.0125), M['black'], bev=0.002, uv=None))
    o.append(rbox('wall_profile', (0.02, 0.02, gh), (-W / 2 + 0.01, -D / 2 + 0.06, 0.04 + gh / 2), M['black'], bev=0.002,
                  uv=None))
    o.append(tube('support_bar', [(gx + gw / 2 - 0.05, -D / 2 + 0.06, 0.04 + gh - 0.02),
                                  (gx + gw / 2 - 0.05, wall, 0.04 + gh - 0.02)], 0.009, M['black'], res=4, bevel_res=4,
                  smooth_path=False))
    # rain head on a wall arm, slide bar with hand shower, thermostatic valve
    o.append(tube('rain_arm', [(0.15, wall, 2.15), (0.15, wall - 0.15, 2.15), (0.15, wall - 0.3, 2.13)], 0.01, M['black'],
                  res=6, bevel_res=4))
    rh = lathe('rain_head', [(0, 0.0), (0.15, 0.0), (0.152, 0.004), (0.15, 0.01), (0.04, 0.014), (0, 0.016)], 64, M['black'])
    rh.location = (0.15, wall - 0.3, 2.11)
    o.append(rh)
    for i in range(36):
        a = TAU * i / 12
        r = 0.03 + 0.04 * (i // 12)
        n = lathe('nozzle', [(0, 0), (0.003, 0), (0.003, -0.002), (0, -0.002)], 8, M['chrome'])
        n.location = (0.15 + r * math.cos(a), wall - 0.3 + r * math.sin(a), 2.11)
        o.append(n)
    o.append(tube('slide_bar', [(0.4, wall - 0.03, 1.0), (0.4, wall - 0.03, 1.8)], 0.0095, M['black'], res=4, bevel_res=4,
                  smooth_path=False))
    for z in (1.0, 1.8):
        o.append(rbox('bar_post', (0.03, 0.03, 0.03), (0.4, wall - 0.015, z), M['black'], bev=0.008, segs=3, uv=None))
    o.append(tube('hand_shower', [(0.4, wall - 0.07, 1.45), (0.4, wall - 0.075, 1.58), (0.4, wall - 0.09, 1.66)], 0.014,
                  M['black'], res=8, bevel_res=4))
    o.append(tube('hose', [(0.4, wall - 0.07, 1.43), (0.38, wall - 0.1, 1.15), (0.33, wall - 0.12, 0.9),
                           (0.3, wall - 0.03, 1.05)], 0.006, M['black'], res=12, bevel_res=3))
    vp = rbox('valve_plate', (0.09, 0.012, 0.28), (0.15, wall - 0.006, 1.05), M['black'], bev=0.004, segs=3, uv=None)
    o.append(vp)
    for z in (1.0, 1.12):
        k = lathe('valve_knob', [(0, 0), (0.025, 0), (0.026, 0.01), (0.022, 0.035), (0, 0.036)], 32, M['black'])
        k.rotation_euler = (math.pi / 2, 0, 0)
        k.location = (0.15, wall - 0.012, z)
        o.append(k)
    return o, ('Walk-in shower 1.2 x 0.9 m: tiled low tray with a long chrome slot drain, 90 cm fixed clear glass panel with '
               'matte black channel, wall profile and support bar, 30 cm black rain head on a wall arm, slide bar with hand '
               'shower and hose, thermostatic valve.'), \
        {'shower': (0.15, 0.05, 0.04), 'use': (0.3, -0.75, 0.0)}


# ----------------------------------------------------------------------------------------------- towel bar + towel
def b_towel():
    M = mats()
    o = []
    z = 1.10
    wall = 0.0
    L = 0.62
    for sx in (-1, 1):
        o.append(lathe('post_rose', [(0, 0), (0.025, 0), (0.026, 0.004), (0.02, 0.012), (0.009, 0.02), (0.009, 0.06),
                                     (0, 0.06)], 32, M['chrome']))
        o[-1].rotation_euler = (math.pi / 2, 0, 0)
        o[-1].location = (sx * L / 2, wall, z)
    bar = tube('bar', [(-L / 2 - 0.01, wall - 0.065, z), (L / 2 + 0.01, wall - 0.065, z)], 0.009, M['chrome'], res=4,
               bevel_res=6, smooth_path=False)
    o.append(bar)
    # terry towel folded in thirds lengthwise and hung over the bar
    terry = pbr('fabric_towel', maps=knit_maps((0.80, 0.77, 0.71), cols=90, rows=140, seed=5), normal=1.6, sheen=1.0,
                rough=0.95)
    # the hang is shaped directly (the thin bar is too small a collider for a stable cloth solve): a path that runs up the
    # back, wraps the bar and falls down the front, with soft vertical folds that open toward the hem
    by, bz, R = wall - 0.065, z, 0.009 + 0.012
    back_len, front_len = 0.30, 0.52
    path = []
    for k in range(14):                        # back leg, bottom -> just under the bar
        t = k / 13
        path.append((by + R * 0.9 + 0.004 * (1 - t), bz - back_len * (1 - t)))
    for k in range(1, 17):                     # wrap over the bar
        a = -math.pi / 2 * 0 + math.pi * k / 16
        path.append((by + R * math.cos(a), bz + R * math.sin(a)))
    for k in range(1, 30):                     # front leg, bar -> hem
        t = k / 29
        path.append((by - R * 0.95 - 0.006 * t * t, bz - front_len * t))
    # arc length parameter for UVs
    L = [0.0]
    for p0, p1 in zip(path, path[1:]):
        L.append(L[-1] + math.dist(p0, p1))
    nx = 40
    W = 0.46
    verts, faces = [], []
    for k, (y, zz) in enumerate(path):
        drop = max(0.0, bz - zz) / front_len        # 0 at the bar, 1 at the hem
        side = 1 if y < by else -1
        for i in range(nx + 1):
            u = i / nx
            x = (u - 0.5) * W * (1 + 0.05 * drop)
            fold = 0.010 * drop * math.sin(u * TAU * 3.0 + 0.7) + 0.004 * drop * math.sin(u * TAU * 7.0 + 1.9)
            edge = 0.006 * math.sin(math.pi * u) * (1 - drop)          # the layers puff a little at the bar
            verts.append((x, y - side * (fold + edge), zz + 0.004 * drop * math.cos(u * TAU * 2)))
    for k in range(len(path) - 1):
        for i in range(nx):
            a = k * (nx + 1) + i
            faces.append((a, a + 1, a + nx + 2, a + nx + 1))
    tw = mesh_obj('towel', verts, faces, terry, smooth=True)
    uv_box(tw, 0.25)
    solidify(tw, 0.012)
    set_smooth(tw, True)
    o.append(tw)
    return o, ('Chrome towel bar (62 cm, round roses) at 1.1 m with a thick oatmeal terry towel folded in thirds and draped '
               'over it, soft folds opening toward the hem.'), {'use': (0, -0.55, 0.0)}, {'_keep_z': True}, {'wall': True}


# ------------------------------------------------------------------------------------------------------------ mirrors
def b_mirror_round():
    M = mats()
    o = []
    r = 0.40
    zc = 1.55
    ring = lathe('frame', [(r - 0.004, -0.02), (r + 0.012, -0.02), (r + 0.018, -0.014), (r + 0.02, -0.004),
                           (r + 0.014, 0.0), (r - 0.004, 0.0)], 96, M['brass'])
    ring.rotation_euler = (math.pi / 2, 0, 0)
    ring.location = (0, 0.0, zc)
    o.append(ring)
    m = lathe('mirror', [(0, -0.008), (r, -0.008), (r, -0.004), (0, -0.004)], 96, M['mirror'], smooth=False, uv=None)
    m.rotation_euler = (math.pi / 2, 0, 0)
    m.location = (0, 0.0, zc)
    o.append(m)
    bk = lathe('backing', [(0, 0.0), (r - 0.01, 0.0), (r - 0.01, 0.015), (0, 0.015)], 48,
               pbr('carcass_dark', color=(0.05, 0.05, 0.05), rough=0.7), uv=None)
    bk.rotation_euler = (math.pi / 2, 0, 0)
    bk.location = (0, 0.02, zc)
    o.append(bk)
    return o, '80 cm round mirror in a slim brushed brass rolled frame, hung with its centre at 1.55 m.', \
        {'look': (0, -0.6, 0.0)}, {'_keep_z': True}, {'wall': True}


def b_mirror_rect():
    M = mats()
    o = []
    W, H = 1.20, 0.80
    zc = 1.45
    led = pbr('lampshade', color=(1.0, 0.97, 0.9), rough=0.4, emit=(1.0, 0.93, 0.82), emit_strength=0.0)
    # rounded-corner frame: a thin black profile tube around the glass, LED halo behind
    path = rrect_path(W, H, 0.06, 0.0, 8)
    path = [(x, -0.012, y + zc) for (x, y, _) in path]
    o.append(poly_tube('frame', path, 0.008, M['black'], sides=10))
    gl = loft('mirror', [[(x, -0.012, z) for (x, _, z) in path]], M['mirror'], cap_start=True, smooth=False)
    o.append(gl)
    bk = rbox('backing', (W - 0.06, 0.02, H - 0.06), (0, 0.0, zc), pbr('carcass_dark', color=(0.05, 0.05, 0.05), rough=0.7),
              bev=0.01, uv=None)
    o.append(bk)
    halo = [(x * 0.96, 0.002, (z - zc) * 0.94 + zc) for (x, _, z) in path]
    o.append(poly_tube('led_halo', halo, 0.005, led, sides=6))
    return o, ('1.2 x 0.8 m rounded-corner mirror, slim matte black frame, LED halo strip behind (material lampshade), centre '
               'at 1.45 m.'), {'look': (0, -0.6, 0.0)}, {'_keep_z': True}, {'wall': True}


if __name__ == '__main__':
    run({'toilet_modern': b_toilet, 'vanity_double_150': b_vanity_double, 'vanity_single_80': b_vanity_single,
         'bathtub_freestanding': b_tub, 'shower_walkin_120': b_shower, 'towel_bar_with_towels': b_towel,
         'mirror_round_80': b_mirror_round, 'mirror_rect_120': b_mirror_rect})
