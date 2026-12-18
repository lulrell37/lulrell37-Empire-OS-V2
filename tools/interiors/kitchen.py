"""Kitchen run (tiles in a row), island and bar stool.

Every base unit carries its own counter section and backsplash so units placed side by side read as one run.
Wall line at y = +0.30 (Blender), fronts face -Y. Toe kick 10 cm, carcass to 87 cm, 3 cm counter -> 90 cm work top,
60 cm backsplash to 1.50 m. Wall cabinets hang from 1.45 m (55 cm above the counter).
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from common import *  # noqa

WALL_Y = 0.30
CARC_FRONT = -0.26
DOOR_T = 0.019
TOE = 0.10
CARC_TOP = 0.87
CTR_T = 0.03
CTR_TOP = CARC_TOP + CTR_T
SPLASH_TOP = CTR_TOP + 0.60
GAP = 0.003


def mats():
    return dict(
        paint=pbr('paint_cabinet', asset='Wood049', tint=(0.13, 0.17, 0.24), mix=1.0, contrast=0.08, size=512,
                  rough_bias=-0.15, rough_contrast=0.2, normal=0.12, coat=0.15),
        carcass=pbr('carcass_dark', color=(0.06, 0.06, 0.065), rough=0.7),
        quartz=pbr('quartz', asset='Marble021_2K', size=2048, rough_gain=0.4, rough_bias=0.0, normal=0.25, coat=0.3,
                   hero=True),
        tile=pbr('tile', maps=tile_maps(), normal=1.0),
        brass=pbr('brass', color=(0.80, 0.62, 0.34), metal=1.0, rough=0.26),
        steel=pbr('stainless', asset='Metal032', tint=(0.75, 0.75, 0.74), contrast=0.4, size=512, rough_gain=0.5,
                  rough_bias=0.1, metal=1.0, normal=0.3),
        kick=pbr('toe_kick', color=(0.035, 0.035, 0.04), rough=0.6),
    )


def counter(M, w, hole=None, depth=0.60):
    """Counter section (eased 3 mm edge). hole = (cx, cy, hw, hd, r) rounded-rect cut-out for an undermount sink."""
    c = rbox('counter', (w, depth, CTR_T), (0, WALL_Y - depth / 2, CARC_TOP + CTR_T / 2), M['quartz'], bev=0.003,
             segs=3, uv=1.2)
    if hole:
        cx, cy, hw, hd, r = hole
        c = apply_mods(c)
        cut = loft('cut', [superellipse(hw, hd, 8, 64, cx, cy, CARC_TOP - 0.02),
                           superellipse(hw, hd, 8, 64, cx, cy, CTR_TOP + 0.02)], None, True, True, smooth=False)
        c = boolean(c, cut)
        uv_box(c, 1.2)
        bevel(c, 0.0025, 2, 40, True)
    return c


def backsplash(M, w):
    t = rbox('splash', (w, 0.012, SPLASH_TOP - CTR_TOP), (0, WALL_Y - 0.006, (CTR_TOP + SPLASH_TOP) / 2), M['tile'],
             bev=0.0015, segs=2, uv=0.6)
    return t


def carcass(M, w, h_top=CARC_TOP, depth=WALL_Y - CARC_FRONT, toe=TOE):
    """Side panels, bottom, back, toe kick. Painted outside faces at the ends so a run end looks finished."""
    o = []
    y_c = (WALL_Y + CARC_FRONT) / 2
    for sx in (-1, 1):
        o.append(rbox('side', (0.018, depth, h_top - toe), (sx * (w / 2 - 0.009), y_c, toe + (h_top - toe) / 2),
                      M['paint'], bev=0.001, segs=1, uv=0.5, uv_rot=True))
    o.append(rbox('inside', (w - 0.036, 0.02, h_top - toe - 0.02), (0, CARC_FRONT + 0.03, toe + (h_top - toe) / 2),
                  M['carcass'], bev=0, uv=None))
    o.append(rbox('kick', (w - 0.002, 0.018, toe), (0, CARC_FRONT + 0.06, toe / 2), M['kick'], bev=0.001, segs=1, uv=None))
    o.append(rbox('base', (w - 0.036, depth - 0.06, 0.02), (0, y_c + 0.03, toe + 0.01), M['carcass'], bev=0, uv=None))
    return o


def door(M, w, h, x, zc, slab=False):
    return shaker('door', w, h, DOOR_T, (x, CARC_FRONT - DOOR_T / 2, zc), frame=min(0.07, w * 0.14), recess=0.006,
                  mat=M['paint'], slab=slab, bev=0.0022, uv=0.5)


def pull_v(M, x, zc, length=0.16):
    return bar_pull('pull', length, (x, CARC_FRONT - DOOR_T, zc), M['brass'], axis='Z', dia=0.012, standoff=0.032)


def pull_h(M, x, zc, length=0.20):
    return bar_pull('pull', length, (x, CARC_FRONT - DOOR_T, zc), M['brass'], axis='X', dia=0.012, standoff=0.032)


def base_unit(w, kind='door', hole=None):
    M = mats()
    o = carcass(M, w)
    fz0, fz1 = TOE + GAP, CARC_TOP - GAP
    if kind == 'door':
        dh = 0.16
        o.append(door(M, w - 2 * GAP, dh, 0, fz1 - dh / 2, slab=False))
        o.append(pull_h(M, 0, fz1 - dh / 2))
        h = fz1 - dh - GAP - fz0
        o.append(door(M, w - 2 * GAP, h, 0, fz0 + h / 2))
        o.append(pull_v(M, w / 2 - 0.06, fz0 + h - 0.12))
    elif kind == 'drawers':
        hs = [0.16, 0.24, 0.32]
        tot = fz1 - fz0 - GAP * (len(hs) - 1)
        sc = tot / sum(hs)
        z = fz1
        for hh in hs:
            hh *= sc
            o.append(door(M, w - 2 * GAP, hh, 0, z - hh / 2))
            o.append(pull_h(M, 0, z - min(0.08, hh / 2)))
            z -= hh + GAP
    elif kind == 'sink':
        dh = 0.16
        # false front (tilt-out look) + two doors
        o.append(door(M, w - 2 * GAP, dh, 0, fz1 - dh / 2, slab=False))
        h = fz1 - dh - GAP - fz0
        dw = (w - 3 * GAP) / 2
        for sx in (-1, 1):
            o.append(door(M, dw, h, sx * (dw / 2 + GAP / 2), fz0 + h / 2))
            o.append(pull_v(M, sx * (GAP / 2 + 0.05), fz0 + h - 0.12))
    o.append(counter(M, w, hole))
    o.append(backsplash(M, w))
    return o, M


def b_base60():
    o, M = base_unit(0.60, 'door')
    return o, ('60 cm base cabinet: navy shaker drawer + door, brass bar pulls, recessed toe kick, 3 cm marble-look quartz '
               'counter with eased edge, 60 cm subway-tile backsplash. Tiles in a row.'), \
        {'use': (0, CARC_FRONT - 0.45, 0), 'counter': (0, 0, CTR_TOP)}, None, {'wall': True}


def b_drawers60():
    o, M = base_unit(0.60, 'drawers')
    return o, '60 cm three-drawer base (16/24/32 graduated shaker fronts), brass pulls, quartz counter, tile backsplash.', \
        {'use': (0, CARC_FRONT - 0.45, 0), 'counter': (0, 0, CTR_TOP)}, None, {'wall': True}


def faucet(M, x, y):
    """Gooseneck pull-down faucet with side lever on a round deck base."""
    o = []
    z0 = CTR_TOP
    o.append(lathe('f_base', [(0, z0), (0.031, z0), (0.031, z0 + 0.004), (0.028, z0 + 0.008), (0.022, z0 + 0.014),
                              (0.019, z0 + 0.03), (0.0185, z0 + 0.22), (0.0, z0 + 0.22)], 32, M['brass']))
    # gooseneck: up, over and down (tube follows a smooth arc)
    pts = [(0, 0, z0 + 0.2), (0, 0, z0 + 0.33), (0, -0.03, z0 + 0.41), (0, -0.11, z0 + 0.44), (0, -0.19, z0 + 0.41),
           (0, -0.225, z0 + 0.34), (0, -0.23, z0 + 0.30)]
    o.append(tube('f_neck', pts, 0.0145, M['brass'], res=10, bevel_res=5))
    # spray head
    o.append(lathe('f_head', [(0, z0 + 0.215), (0.012, z0 + 0.215), (0.0165, z0 + 0.222), (0.0175, z0 + 0.25),
                              (0.0165, z0 + 0.305), (0.0, z0 + 0.305)], 32, M['brass']))
    o[-1].location = (0, -0.23, 0)
    # lever
    lv = lathe('f_lever_hub', [(0, -0.012), (0.012, -0.012), (0.013, 0.0), (0.012, 0.012), (0, 0.012)], 20, M['brass'])
    lv.rotation_euler = (0, math.pi / 2, 0)
    lv.location = (0.02, 0, z0 + 0.15)
    o.append(lv)
    o.append(tube('f_lever', [(0.03, 0, z0 + 0.15), (0.06, 0, z0 + 0.165), (0.09, 0, z0 + 0.172)], 0.0045, M['brass'],
                  res=6, bevel_res=3))
    for ob in o:
        ob.location = (ob.location.x + x, ob.location.y + y, ob.location.z)
    return o


def sink_basin(M, cx, cy, hw, hd, depth=0.22):
    """Undermount stainless basin: a 1 mm lip under the counter, straight walls, tight radius corners, sloped floor."""
    top = CARC_TOP - 0.001
    prof = [(0.025, top), (0.0, top), (0.0, top - 0.02), (-0.001, top - depth + 0.03), (-0.008, top - depth + 0.008),
            (-0.025, top - depth), (-0.09, top - depth - 0.006)]
    b = sweep_se('basin', hw, hd, prof, n=8, segs=96, mat=M['steel'], cx=cx, cy=cy, cap_end=True, uv=0.4)
    sh = solidify(b, 0.0012, 1)
    o = [b]
    # drain + strainer
    dz = top - depth - 0.006
    o.append(lathe('drain', [(0, dz + 0.004), (0.022, dz + 0.004), (0.045, dz + 0.0025), (0.047, dz + 0.001),
                             (0.046, dz - 0.002), (0.0, dz - 0.002)], 40, M['steel']))
    o[-1].location = (cx, cy, 0)
    return o


def b_sink90():
    hw, hd = 0.36, 0.21
    cx, cy = 0.0, WALL_Y - 0.30 + 0.01
    o, M = base_unit(0.90, 'sink', hole=(cx, cy, hw, hd, 0.02))
    o += sink_basin(M, cx, cy, hw - 0.004, hd - 0.004)
    o += faucet(M, 0, WALL_Y - 0.075)
    return o, ('90 cm sink base: undermount stainless basin cut into the quartz counter, brass gooseneck pull-down faucet '
               'with side lever, false front + pair of shaker doors.'), \
        {'use': (0, CARC_FRONT - 0.42, 0), 'sink': (cx, cy, CTR_TOP - 0.1), 'tap': (0, WALL_Y - 0.075, CTR_TOP + 0.3)}, \
        None, {'wall': True}


def grate(M, cx, cy, w, d, z):
    """Continuous cast-iron grate section: perimeter bar + cross fingers, matte black."""
    o = []
    r = 0.0055
    o.append(poly_tube('grate', rrect_path(w, d, 0.012, z, 3, cx, cy), r, M['iron'], sides=6))
    for k in (-1, 1):
        o.append(poly_tube('gx', [(cx + k * 0.012, cy - d / 2, z), (cx + k * 0.012, cy + d / 2, z)], r, M['iron'],
                           closed=False, sides=6))
        o.append(poly_tube('gy', [(cx - w / 2, cy + k * 0.012, z), (cx + w / 2, cy + k * 0.012, z)], r, M['iron'],
                           closed=False, sides=6))
    for (a, b) in (((-1, -1), (-0.35, -0.35)), ((1, -1), (0.35, -0.35)), ((-1, 1), (-0.35, 0.35)), ((1, 1), (0.35, 0.35))):
        o.append(poly_tube('gd', [(cx + a[0] * w / 2 * 0.95, cy + a[1] * d / 2 * 0.95, z),
                                  (cx + b[0] * w / 2 * 0.5, cy + b[1] * d / 2 * 0.5, z - 0.002)], r * 0.9, M['iron'],
                           closed=False, sides=6))
    # feet
    for sx in (-1, 1):
        for sy in (-1, 1):
            o.append(rbox('gfoot', (0.012, 0.012, 0.02), (cx + sx * (w / 2 - 0.01), cy + sy * (d / 2 - 0.01), z - 0.012),
                          M['iron'], bev=0.003, segs=2, uv=None))
    return o


def burner(M, cx, cy, z, r):
    o = [lathe('burner', [(0, z), (r * 1.25, z), (r * 1.25, z + 0.006), (r * 1.1, z + 0.012), (r, z + 0.016),
                          (r * 1.0, z + 0.022), (0, z + 0.022)], 36, M['iron'])]
    o.append(lathe('cap', [(0, z + 0.022), (r * 0.9, z + 0.022), (r * 0.92, z + 0.026), (r * 0.8, z + 0.031),
                           (0, z + 0.033)], 36, M['iron_cap']))
    for ob in o:
        ob.location = (cx, cy, 0)
    return o


def b_range76():
    M = mats()
    M['iron'] = pbr('cast_iron', color=(0.035, 0.035, 0.035), rough=0.55, metal=0.4)
    M['iron_cap'] = pbr('enamel_black', color=(0.02, 0.02, 0.02), rough=0.25)
    M['glass_dark'] = pbr('glass_oven', color=(0.03, 0.03, 0.035), rough=0.04, metal=0.0, coat=1.0)
    o = []
    w = 0.76
    W2 = w - 0.004
    yf = CARC_FRONT - 0.02            # range front sits proud of the cabinet line
    yb = WALL_Y - 0.015
    D = yb - yf
    top = CTR_TOP
    # body + side panels (brushed stainless)
    o.append(rbox('body', (W2, D, top - 0.09), (0, (yf + yb) / 2, 0.09 + (top - 0.09) / 2), M['steel'], bev=0.004,
                  segs=3, uv=0.8))
    o.append(rbox('plinth', (W2 - 0.03, D - 0.06, 0.09), (0, (yf + yb) / 2 + 0.03, 0.045), M['kick'], bev=0.003))
    for sx in (-1, 1):
        o.append(rbox('foot', (0.05, 0.05, 0.09), (sx * (W2 / 2 - 0.05), yf + 0.06, 0.045), M['kick'], bev=0.004))
    # cooktop deck: a slightly raised stainless top with a raised back guard
    o.append(rbox('deck', (W2, D - 0.06, 0.012), (0, (yf + yb) / 2 - 0.03, top - 0.006), M['steel'], bev=0.003, uv=0.8))
    o.append(rbox('guard', (W2, 0.06, 0.07), (0, yb - 0.03, top + 0.035 - 0.012), M['steel'], bev=0.004, uv=0.8))
    # control panel: angled strip across the front with 6 knobs
    o.append(rbox('panel', (W2, 0.03, 0.11), (0, yf - 0.006, top - 0.07), M['steel'], bev=0.004, uv=0.8))
    for i in range(6):
        x = -W2 / 2 + 0.07 + i * (W2 - 0.14) / 5
        k = lathe('knob', [(0, 0), (0.022, 0), (0.023, 0.004), (0.022, 0.016), (0.019, 0.026), (0.015, 0.03),
                           (0.0, 0.031)], 32, M['steel'])
        k.rotation_euler = (math.pi / 2, 0, 0)
        k.location = (x, yf - 0.021, top - 0.07)
        o.append(k)
        mark = rbox('knob_mark', (0.003, 0.003, 0.016), (x, yf - 0.052, top - 0.062), M['iron_cap'], bev=0.0008, segs=1,
                    uv=None)
        o.append(mark)
        o.append(lathe('bezel', [(0.026, 0), (0.032, 0), (0.031, 0.002), (0.026, 0.002)], 32, M['iron_cap']))
        o[-1].rotation_euler = (math.pi / 2, 0, 0)
        o[-1].location = (x, yf - 0.021, top - 0.07)
    # burners: 5 (4 + centre wok) under two continuous grates
    zc = top + 0.002
    cy_f, cy_b = yf + 0.15, yb - 0.21
    for (x, y, r) in ((-0.2, cy_f, 0.035), (0.2, cy_f, 0.035), (-0.2, cy_b, 0.03), (0.2, cy_b, 0.03), (0, (cy_f + cy_b) / 2, 0.045)):
        o += burner(M, x, y, zc, r)
    gz = top + 0.045
    for sx in (-1, 1):
        o += grate(M, sx * W2 / 4, (cy_f + cy_b) / 2, W2 / 2 - 0.02, (cy_b - cy_f) + 0.22, gz)
    # oven door: stainless frame with a dark glass window and a tube handle on standoffs
    dz0, dz1 = 0.12, top - 0.14
    dh = dz1 - dz0
    o.append(shaker('oven_door', W2 - 0.02, dh, 0.03, (0, yf - 0.015, dz0 + dh / 2), frame=0.075, recess=0.003,
                    mat=M['steel'], bev=0.003, rail=0.09, uv=0.8))
    win = rbox('window', (W2 - 0.17, 0.004, dh - 0.24), (0, yf - 0.03 + 0.0045, dz0 + dh / 2 + 0.01), M['glass_dark'],
               bev=0.0015, segs=2, uv=None)
    o.append(win)
    hl = W2 - 0.12
    o.append(bar_pull('oven_handle', hl, (0, yf - 0.03, dz1 - 0.045), M['steel'], axis='X', dia=0.022, standoff=0.05))
    o.append(rbox('drawer_line', (W2 - 0.02, 0.004, 0.004), (0, yf - 0.002, dz0 - 0.012), M['kick'], bev=0.0, uv=None))
    o.append(backsplash(M, w))
    return o, ('76 cm pro-style gas range: brushed stainless, five sealed burners (centre wok burner) under two continuous '
               'cast-iron grates, six knobs with bezels, raised back guard, oven door with dark glass and tube handle.'), \
        {'use': (0, yf - 0.45, 0), 'cooktop': (0, (cy_f + cy_b) / 2, gz + 0.01)}, None, {'wall': True}


def tall_unit(w, H=2.13, kind='pantry'):
    M = mats()
    o = carcass(M, w, h_top=H)
    fz0, fz1 = TOE + GAP, H - GAP
    if kind == 'pantry':
        hl = 0.80
        o.append(door(M, w - 2 * GAP, hl, 0, fz0 + hl / 2))
        hu = fz1 - fz0 - hl - GAP
        o.append(door(M, w - 2 * GAP, hu, 0, fz1 - hu / 2))
        o.append(pull_v(M, w / 2 - 0.06, fz0 + hl - 0.14, 0.20))
        o.append(pull_v(M, w / 2 - 0.06, fz1 - hu + 0.14, 0.20))
    else:   # fridge: two full-height panel doors, long pulls, vent grille in the kick
        dw = (w - 3 * GAP) / 2
        h = fz1 - fz0
        for sx in (-1, 1):
            o.append(door(M, dw, h, sx * (dw / 2 + GAP / 2), fz0 + h / 2))
            o.append(bar_pull('pull', 0.60, (sx * (GAP / 2 + 0.045), CARC_FRONT - DOOR_T, fz0 + h * 0.55), M['brass'],
                              axis='Z', dia=0.016, standoff=0.04))
        for i in range(14):
            x = -w / 2 + 0.12 + i * (w - 0.24) / 13
            o.append(rbox('vent', (0.012, 0.004, 0.05), (x, CARC_FRONT + 0.05, TOE / 2), M['carcass'], bev=0.001,
                          uv=None))
    o.append(rbox('top_panel', (w, WALL_Y - CARC_FRONT + DOOR_T, 0.018), (0, (WALL_Y + CARC_FRONT - DOOR_T) / 2, H + 0.009),
                  M['paint'], bev=0.0015, uv=0.5))
    return o, M


def b_fridge90():
    o, M = tall_unit(0.90, kind='fridge')
    return o, ('90 cm built-in refrigerator, panel-ready: two full-height navy shaker panels with 60 cm brass pulls, '
               'ventilation grille in the toe kick. Same height as the tall pantry (2.13 m).'), \
        {'use': (0, CARC_FRONT - 0.5, 0)}, None, {'wall': True}


def b_pantry60():
    o, M = tall_unit(0.60, kind='pantry')
    return o, '60 cm tall pantry (2.13 m): two stacked shaker doors with brass pulls, toe kick.', \
        {'use': (0, CARC_FRONT - 0.45, 0)}, None, {'wall': True}


def b_wall60():
    M = mats()
    o = []
    w, h, d = 0.60, 0.75, 0.35
    z0 = 1.45
    yf = WALL_Y - d
    for sx in (-1, 1):
        o.append(rbox('side', (0.018, d, h), (sx * (w / 2 - 0.009), WALL_Y - d / 2, z0 + h / 2), M['paint'], bev=0.001,
                      segs=1, uv=0.5, uv_rot=True))
    o.append(rbox('bottom', (w, d, 0.018), (0, WALL_Y - d / 2, z0 + 0.009), M['paint'], bev=0.0015, uv=0.5))
    o.append(rbox('top', (w, d, 0.018), (0, WALL_Y - d / 2, z0 + h - 0.009), M['paint'], bev=0.0015, uv=0.5))
    o.append(rbox('inside', (w - 0.036, 0.02, h - 0.036), (0, yf + 0.03, z0 + h / 2), M['carcass'], bev=0, uv=None))
    o.append(shaker('door', w - 2 * GAP, h - 2 * GAP, DOOR_T, (0, yf - DOOR_T / 2, z0 + h / 2), frame=0.07, recess=0.006,
                    mat=M['paint'], bev=0.0022, uv=0.5))
    o.append(bar_pull('pull', 0.16, (w / 2 - 0.06, yf - DOOR_T, z0 + 0.12), M['brass'], axis='Z', dia=0.012,
                      standoff=0.032))
    # under-cabinet light bar (emissive-capable)
    led = pbr('lampshade', color=(1.0, 0.95, 0.85), rough=0.4, emit=(1.0, 0.9, 0.75), emit_strength=0.0)
    o.append(rbox('led', (w - 0.08, 0.02, 0.006), (0, yf + 0.06, z0 - 0.003), led, bev=0.0015, uv=None))
    return o, ('60 cm wall cabinet (75 cm tall, 35 cm deep) hung at 1.45 m: navy shaker door, brass pull, under-cabinet '
               'LED strip (material lampshade).'), {'use': (0, -0.6, 0)}, {'_keep_z': True}, {'wall': True}


def b_hood76():
    M = mats()
    o = []
    w = 0.76
    z0 = 1.56
    d = 0.50
    yb = WALL_Y
    # canopy: lofted from the wide bottom lip up to the chimney
    rings = []
    chim_w, chim_d = 0.28, 0.24
    prof = [(0.0, z0, w / 2, d / 2), (0.0, z0 + 0.07, w / 2, d / 2), (0.0, z0 + 0.085, w / 2 - 0.004, d / 2 - 0.004),
            (0.0, z0 + 0.30, chim_w / 2 + 0.01, chim_d / 2 + 0.005), (0.0, z0 + 0.33, chim_w / 2, chim_d / 2)]
    for _, z, a, b in prof:
        frac = (b - chim_d / 2) / (d / 2 - chim_d / 2) if d / 2 != chim_d / 2 else 0
        cy = yb - b
        rings.append([(p[0], p[1], p[2]) for p in superellipse(a, b, 14, 64, 0, cy, z)])
    can = loft('canopy', rings, M['steel'], cap_start=True, uv=0.8)
    smooth_by_angle(can, 40)
    o.append(can)
    o.append(rbox('chimney', (chim_w, chim_d, 2.70 - (z0 + 0.33)), (0, yb - chim_d / 2, (z0 + 0.33 + 2.70) / 2), M['steel'],
                  bev=0.003, uv=0.8, uv_rot=True))
    # baffle filters underneath
    for sx in (-1, 0, 1):
        o.append(rbox('baffle', (0.22, 0.30, 0.006), (sx * 0.235, yb - d / 2, z0 + 0.01), pbr('baffle', color=(0.45, 0.45, 0.46),
                                                                                           metal=1.0, rough=0.35),
                      bev=0.001, uv=None))
    led = pbr('lampshade', color=(1.0, 0.95, 0.85), rough=0.4, emit=(1.0, 0.9, 0.75), emit_strength=0.0)
    for sx in (-1, 1):
        o.append(lathe('lamp', [(0, z0 + 0.004), (0.025, z0 + 0.004), (0.026, z0 + 0.008), (0, z0 + 0.008)], 24, led))
        o[-1].location = (sx * 0.3, yb - d + 0.06, 0)
    return o, ('76 cm stainless chimney hood: softly crowned canopy with a 7 cm lip, chimney to a 2.70 m ceiling, three '
               'baffle filters and two lights (material lampshade). Bottom at 1.56 m.'), {}, {'_keep_z': True}, \
        {'wall': True}


def b_island():
    """240 x 100 island: cabinets on the working side, a 30 cm seating overhang on the other, waterfall quartz ends."""
    M = mats()
    o = []
    L, D = 2.40, 1.00
    t = 0.05                        # thick mitred slab look
    top = 0.92
    cab_d = 0.60
    yw = -D / 2                     # working side (front, -Y)
    cab_back = yw + cab_d
    # slab top, waterfall legs, eased edges
    o.append(rbox('top', (L, D, t), (0, 0, top - t / 2), M['quartz'], bev=0.004, segs=3, uv=1.4))
    for sx in (-1, 1):
        o.append(rbox('waterfall', (t, D, top - t), (sx * (L / 2 - t / 2), 0, (top - t) / 2), M['quartz'], bev=0.004,
                      segs=3, uv=1.4, uv_rot=True))
    inner = L - 2 * t
    # cabinet bank: drawers 60 | doors 90 | drawers 60 (fits 2.30 between the waterfalls)
    widths = [0.60, inner - 1.20, 0.60]
    x = -inner / 2
    h_top = top - t
    for i, w in enumerate(widths):
        cx = x + w / 2
        z0, z1 = TOE + GAP, h_top - GAP
        if i != 1:
            hs = [0.16, 0.24, 0.32]
            sc = (z1 - z0 - 2 * GAP) / sum(hs)
            z = z1
            for hh in hs:
                hh *= sc
                o.append(shaker('drawer', w - 2 * GAP, hh, DOOR_T, (cx, yw - DOOR_T / 2, z - hh / 2), frame=0.07,
                                recess=0.006, mat=M['paint'], bev=0.0022, uv=0.5))
                o.append(bar_pull('pull', 0.20, (cx, yw - DOOR_T, z - min(0.08, hh / 2)), M['brass'], axis='X',
                                  dia=0.012, standoff=0.032))
                z -= hh + GAP
        else:
            dw = (w - 3 * GAP) / 2
            h = z1 - z0
            for sx in (-1, 1):
                o.append(shaker('door', dw, h, DOOR_T, (cx + sx * (dw / 2 + GAP / 2), yw - DOOR_T / 2, z0 + h / 2),
                                frame=0.07, recess=0.006, mat=M['paint'], bev=0.0022, uv=0.5))
                o.append(bar_pull('pull', 0.16, (cx + sx * (GAP / 2 + 0.05), yw - DOOR_T, z1 - 0.12), M['brass'],
                                  axis='Z', dia=0.012, standoff=0.032))
        x += w
    # carcass block + kick + seating-side back panel (painted shaker panels so the stool side is finished)
    o.append(rbox('carcass', (inner, cab_d - 0.02, h_top - TOE), (0, yw + cab_d / 2 + 0.01, TOE + (h_top - TOE) / 2),
                  M['carcass'], bev=0.0, uv=None))
    o.append(rbox('kick', (inner, 0.018, TOE), (0, yw + 0.06, TOE / 2), M['kick'], bev=0.001, uv=None))
    n = 4
    pw = (inner - (n + 1) * 0.004) / n
    for k in range(n):
        px = -inner / 2 + 0.004 + pw / 2 + k * (pw + 0.004)
        o.append(shaker('back_panel', pw, h_top - 0.02, 0.019, (px, cab_back + 0.0095, (h_top - 0.02) / 2 + 0.01),
                        frame=0.09, recess=0.006, mat=M['paint'], bev=0.002, uv=0.5))
    # pendant-ready: anchors for stools along the overhang
    anchors = {'use': (0, yw - 0.45, 0.0), 'counter': (0, -0.2, top)}
    for k, sx in enumerate((-0.75, -0.25, 0.25, 0.75)):
        anchors[f'seat_{k + 1}'] = (sx, D / 2 + 0.25, 0.0)
    return o, ('2.4 m kitchen island: 5 cm waterfall quartz with eased edges, navy shaker drawers and doors with brass '
               'pulls on the working side, 30 cm seating overhang with panelled back for 4 stools.'), anchors


def b_stool():
    """Counter stool: upholstered leather seat with low wrap back, four splayed brass-capped walnut legs, footring."""
    leather = pbr('leather', asset='Leather037', tint=(0.40, 0.25, 0.15), mix=0.85, size=1024, normal=0.8, rough_bias=-0.05,
                  sheen=0.15)
    wood = pbr('wood', asset='Wood051', size=1024, color_gain=1.1, normal=0.5)
    brass = pbr('brass', color=(0.80, 0.62, 0.34), metal=1.0, rough=0.26)
    o = []
    seat_h = 0.66
    # seat: a crowned cushion, superellipse plan, piped edge
    o.append(softbox('seat', (0.44, 0.40, 0.07), 0.03, (0.04, 0.04, 0.025), leather,
                     deform=cushion_deform(0.012, 0.004, 0.004), loc=(0, 0, seat_h - 0.035), uv=0.35, k=4))
    o.append(poly_tube('welt', rrect_path(0.44, 0.40, 0.03, seat_h - 0.012, 4), 0.0035, leather, sides=6))
    # wrap-around low back: a swept band following the seat's back half, rising at the centre
    rings = []
    for z in np.linspace(seat_h, seat_h + 0.17, 7):
        t = (z - seat_h) / 0.17
        rr = []
        for i in range(25):
            a = math.pi * (0.05 + 0.9 * i / 24)
            r = 0.205 - 0.004 * t
            rr.append((r * math.cos(a) * 1.07, 0.20 * math.sin(a) - 0.02 + 0.015 * t, z))
        rings.append(rr)
    back = loft('back', rings, leather, closed=False, uv=0.35)
    solidify(back, 0.045, 0)
    bevel(back, 0.01, 3, 60, True)
    o.append(back)
    # frame under the seat
    o.append(rbox('apron', (0.38, 0.34, 0.035), (0, 0, seat_h - 0.09), wood, bev=0.006, segs=3, uv=0.4))
    # legs: tapered rounded square, splayed outwards
    for sx in (-1, 1):
        for sy in (-1, 1):
            rings = []
            for k, z in enumerate(np.linspace(seat_h - 0.1, 0.02, 8)):
                f = k / 7
                s = 0.018 - 0.006 * f
                rings.append(superellipse(s, s, 4, 24, sx * (0.15 + 0.06 * f), sy * (0.13 + 0.06 * f), z))
            o.append(loft('leg', rings, wood, cap_start=True, cap_end=True, uv=0.3))
            o.append(lathe('ferrule', [(0, 0.0), (0.0125, 0.0), (0.0135, 0.004), (0.0135, 0.02), (0.012, 0.022),
                                       (0, 0.022)], 24, brass))
            o[-1].location = (sx * 0.21, sy * 0.19, 0)
    # footring at 30 cm (brass tube following the splayed legs)
    zf = 0.30
    f = (seat_h - 0.1 - zf) / (seat_h - 0.1 - 0.02)
    o.append(poly_tube('footring', rrect_path(2 * (0.15 + 0.06 * f), 2 * (0.13 + 0.06 * f), 0.04, zf, 6), 0.009, brass,
                       sides=12))
    return o, ('Counter stool (66 cm seat for a 92 cm island): cognac leather crowned seat with welt and low wrap-around back, '
               'splayed walnut legs with brass ferrules, brass footring.'), \
        {'sit': (0, 0, seat_h), 'use': (0, -0.45, 0)}


if __name__ == '__main__':
    run({'kitchen_base_60': b_base60, 'kitchen_base_drawers_60': b_drawers60, 'kitchen_sink_base_90': b_sink90,
         'kitchen_range_76': b_range76, 'kitchen_fridge_built_in_90': b_fridge90, 'kitchen_wall_60': b_wall60,
         'kitchen_hood_76': b_hood76, 'kitchen_tall_pantry_60': b_pantry60,
         'kitchen_island_240': b_island, 'bar_stool_modern': b_stool})
