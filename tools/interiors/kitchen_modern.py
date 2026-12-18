"""A modern luxury kitchen for the penthouse (owner, 2026-12-17: "lets also add upper cabinets to the kitchen and add kitchen
furniture and stuff. I dont like that sink or stove. Look up some modern kitchens for inspo").

Direction from 2026 luxury-kitchen write-ups (House Digest, Clive Christian, FCI London, TheCoolist): seamless made-to-measure
cabinetry, warm natural timber with veined stone and brushed metal, a sculptural stone island as the centrepiece. So:
  - handleless walnut slab fronts (a recessed brushed-bronze finger channel under the counter / along tall doors), 3 mm reveals;
  - Calacatta-look marble counters with the same marble as a full slab backsplash (no tile);
  - uppers hung at 1.45 m and stacked to just under a 3.4 m ceiling, an LED strip under each;
  - an induction cooktop flush in the stone, the hood built into the uppers (slim glass visor), no chimney;
  - a single large undermount sink with a brushed-gold pull-down tap and soap pump; a panel-ready dishwasher;
  - a tall bank: two built-in ovens, a panel-ready fridge column, pantries, a glass-door wine column;
  - floating oak shelves with ceramics; a 3 m waterfall island in marble on a fluted walnut base, seating overhang;
  - the things that make it lived in: espresso machine, kettle, knife block and board, fruit bowl, utensil crock, oils, herbs,
    cookbooks.
Same conventions as kitchen.py: the wall line at y = +0.30, fronts face -Y, units tile in a row.
    blender -b -t 2 --python tools/interiors/kitchen_modern.py -- all
"""
import sys, os, math
sys.path.insert(0, os.path.dirname(__file__))
from common import *  # noqa
import kitchen as K

WALL_Y, CARC_FRONT, TOE, CARC_TOP, CTR_T, CTR_TOP, GAP = K.WALL_Y, K.CARC_FRONT, K.TOE, K.CARC_TOP, 0.02, K.CARC_TOP + 0.02, 0.003
DOOR_T = 0.02
UP0, UP_TOP = 1.45, 3.36           # uppers: bottom at 1.45 m, stacked to just under a 3.4 m ceiling
UP_SPLIT = 2.40                     # the line between the lower and the stacked upper doors
UP_D = 0.36


def mats():
    return dict(
        paint=pbr('walnut_slab', asset='Wood051', size=1024, color_gain=1.05, rough_bias=0.08, normal=0.5, coat=0.08),
        carcass=pbr('carcass_dark', color=(0.06, 0.055, 0.05), rough=0.7),
        quartz=pbr('calacatta', asset='Marble021_2K', size=2048, rough_gain=0.35, normal=0.2, coat=0.35, hero=True),
        tile=pbr('calacatta_splash', asset='Marble021_2K', size=2048, rough_gain=0.35, normal=0.2, coat=0.35),
        brass=pbr('brushed_gold', color=(0.78, 0.6, 0.36), metal=1.0, rough=0.32),
        bronze=pbr('channel_bronze', color=(0.24, 0.19, 0.15), metal=1.0, rough=0.38),
        steel=pbr('stainless', asset='Metal032', tint=(0.75, 0.75, 0.74), contrast=0.4, size=512, rough_gain=0.5,
                  rough_bias=0.1, metal=1.0, normal=0.3),
        kick=pbr('toe_kick', color=(0.03, 0.03, 0.032), rough=0.6),
        glass=pbr('black_glass', color=(0.006, 0.006, 0.007), rough=0.12, coat=0.4),
        led=pbr('lampshade', color=(1.0, 0.95, 0.85), rough=0.4, emit=(1.0, 0.88, 0.7), emit_strength=0.0),
        oak=pbr('wood', asset='Wood066', size=1024, tint=(0.70, 0.54, 0.37), mix=0.6, rough_bias=0.1, normal=0.6),
    )


def slab(M, w, h, x, zc, y=None, mat=None):
    """A handleless slab front, 20 mm, softly eased edges."""
    y = CARC_FRONT - DOOR_T / 2 if y is None else y
    return rbox('front', (w, DOOR_T, h), (x, y, zc), mat or M['paint'], bev=0.0018, segs=2, uv=0.6, uv_rot=True)


def channel(M, w, z, y=CARC_FRONT):
    """The finger-pull channel: a recessed bronze J-profile right under the counter (or above a drawer)."""
    return [rbox('channel', (w, 0.024, 0.032), (0, y + 0.004, z), M['bronze'], bev=0.003, segs=2, uv=None),
            rbox('channel_lip', (w, 0.004, 0.006), (0, y - 0.001, z - 0.02), M['bronze'], bev=0.0008, segs=1, uv=None)]


def counter(M, w, hole=None, depth=0.62):
    c = rbox('counter', (w, depth, CTR_T), (0, WALL_Y - depth / 2, CARC_TOP + CTR_T / 2), M['quartz'], bev=0.002, segs=3, uv=1.6)
    if hole:
        cx, cy, hw, hd = hole
        c = apply_mods(c)
        cut = loft('cut', [superellipse(hw, hd, 10, 64, cx, cy, CARC_TOP - 0.02), superellipse(hw, hd, 10, 64, cx, cy, CTR_TOP + 0.02)],
                   None, True, True, smooth=False)
        c = boolean(c, cut)
        uv_box(c, 1.6)
        bevel(c, 0.002, 2, 40, True)
    return c


def splash(M, w, top=UP0):
    return rbox('splash', (w, 0.015, top - CTR_TOP), (0, WALL_Y - 0.0075, (CTR_TOP + top) / 2), M['tile'], bev=0.0015, segs=2, uv=1.6)


def base(w, kind='door', hole=None, top=UP0):
    M = mats()
    o = K.carcass(M, w)
    o += channel(M, w - 0.004, CARC_TOP - 0.028)
    fz0, fz1 = TOE + GAP, CARC_TOP - 0.05
    if kind == 'door':
        o.append(slab(M, w - 2 * GAP, fz1 - fz0, 0, (fz0 + fz1) / 2))
    elif kind == 'drawers':
        hs = [0.20, 0.27, 0.27]
        sc = (fz1 - fz0 - GAP * 2) / sum(hs)
        z = fz1
        for i, hh in enumerate(hs):
            hh *= sc
            o.append(slab(M, w - 2 * GAP, hh, 0, z - hh / 2))
            if i:   # a slim channel over each lower drawer
                for ob in channel(M, w - 0.004, z + GAP / 2):
                    o.append(ob)
            z -= hh + GAP
    elif kind == 'sink':
        dw = (w - 3 * GAP) / 2
        for sx in (-1, 1):
            o.append(slab(M, dw, fz1 - fz0, sx * (dw / 2 + GAP / 2), (fz0 + fz1) / 2))
    elif kind == 'dish':
        o.append(slab(M, w - 2 * GAP, fz1 - fz0, 0, (fz0 + fz1) / 2))
        o.append(rbox('status', (0.012, 0.004, 0.004), (w / 2 - 0.05, CARC_FRONT - DOOR_T - 0.001, TOE + 0.01), M['led'], bev=0.001, uv=None))
    elif kind == 'cook':
        hs = [0.30, 0.42]
        sc = (fz1 - fz0 - GAP) / sum(hs)
        z = fz1
        for i, hh in enumerate(hs):
            hh *= sc
            o.append(slab(M, w - 2 * GAP, hh, 0, z - hh / 2))
            if i:
                for ob in channel(M, w - 0.004, z + GAP / 2):
                    o.append(ob)
            z -= hh + GAP
    o.append(counter(M, w, hole))
    o.append(splash(M, w, top))
    return o, M


ANCH = lambda: {'use': (0, CARC_FRONT - 0.45, 0), 'counter': (0, 0, CTR_TOP)}


def b_base60():
    o, M = base(0.60, 'door')
    return o, ('60 cm handleless base: walnut slab door, bronze finger channel, 2 cm Calacatta-look counter, full marble slab '
               'backsplash to the uppers.'), ANCH(), None, {'wall': True}


def b_drawers60():
    o, M = base(0.60, 'drawers')
    return o, '60 cm handleless three-drawer base: walnut slab drawers with bronze channels, marble counter and slab splash.', \
        ANCH(), None, {'wall': True}


def b_dish60():
    o, M = base(0.60, 'dish')
    return o, '60 cm panel-ready dishwasher: one walnut slab with a tiny status light at the floor, marble counter and splash.', \
        ANCH(), None, {'wall': True}


def tap(M, x, y):
    """A modern pull-down tap: a slim column, a smooth high arc ending in a cylindrical spray head, a side lever; brushed gold."""
    o = []
    z0 = CTR_TOP
    o.append(lathe('t_base', [(0, z0), (0.028, z0), (0.028, z0 + 0.006), (0.021, z0 + 0.012), (0.0175, z0 + 0.02),
                             (0.0175, z0 + 0.25), (0.0, z0 + 0.25)], 40, M['brass']))
    pts = [(0, 0, z0 + 0.24), (0, 0, z0 + 0.36), (0, -0.02, z0 + 0.44), (0, -0.1, z0 + 0.48), (0, -0.18, z0 + 0.46),
           (0, -0.22, z0 + 0.41), (0, -0.225, z0 + 0.37)]
    o.append(tube('t_arc', pts, 0.0135, M['brass'], res=12, bevel_res=6))
    h = lathe('t_head', [(0, 0.0), (0.0145, 0.0), (0.017, 0.006), (0.017, 0.085), (0.0155, 0.092), (0.0, 0.094)], 40, M['brass'])
    h.location = (0, -0.225, z0 + 0.275)
    o.append(h)
    lv = tube('t_lever', [(0.0175, 0, z0 + 0.17), (0.05, 0, z0 + 0.185), (0.085, 0, z0 + 0.19)], 0.005, M['brass'], res=6, bevel_res=3)
    o.append(lv)
    soap = lathe('soap', [(0, z0), (0.022, z0), (0.022, z0 + 0.004), (0.016, z0 + 0.01), (0.012, z0 + 0.012), (0.012, z0 + 0.06),
                          (0.006, z0 + 0.065), (0.0, z0 + 0.066)], 32, M['brass'])
    soap.location = (0.2, 0, 0)
    o.append(soap)
    o.append(tube('soap_nozzle', [(0.2, 0, z0 + 0.06), (0.2, -0.02, z0 + 0.065), (0.2, -0.035, z0 + 0.06)], 0.004, M['brass'], res=6, bevel_res=2))
    for ob in o:
        ob.location = (ob.location.x + x, ob.location.y + y, ob.location.z)
    return o


def b_sink90():
    hw, hd = 0.38, 0.215
    cx, cy = 0.0, WALL_Y - 0.31 + 0.01
    o, M = base(0.90, 'sink', hole=(cx, cy, hw, hd))
    o += K.sink_basin(M, cx, cy, hw - 0.004, hd - 0.004, depth=0.24)
    o += tap(M, 0, WALL_Y - 0.08)
    return o, ('90 cm sink base: a single large undermount brushed-steel bowl in the marble, brushed-gold pull-down tap with '
               'side lever, matching soap pump, handleless walnut doors.'), \
        {'use': (0, CARC_FRONT - 0.42, 0), 'sink': (cx, cy, CTR_TOP - 0.1), 'tap': (0, WALL_Y - 0.08, CTR_TOP + 0.3)}, None, {'wall': True}


def b_cook90():
    """90 cm induction: a frameless black glass top flush in the marble, four printed zones + a bridge zone, a touch slider."""
    w = 0.90
    gw, gd = 0.78, 0.50
    cy = WALL_Y - 0.31
    o, M = base(w, 'cook', hole=(0, cy, gw / 2 + 0.003, gd / 2 + 0.003))
    glass = rbox('cooktop', (gw, gd, 0.006), (0, cy, CTR_TOP - 0.003), M['glass'], bev=0.0015, segs=2, uv=None)
    o.append(glass)
    ring = pbr('zone_print', color=(0.32, 0.32, 0.33), rough=0.4)
    z = CTR_TOP + 0.0004
    for (x, y, r) in ((-0.22, cy - 0.1, 0.1), (-0.22, cy + 0.12, 0.085), (0.21, cy - 0.1, 0.1), (0.21, cy + 0.12, 0.085)):
        o.append(poly_tube('zone', [(x + r * math.cos(a), y + r * math.sin(a), z) for a in [i * math.tau / 48 for i in range(48)]],
                           0.0012, ring, sides=4))
        o.append(poly_tube('zone_in', [(x + r * .35 * math.cos(a), y + r * .35 * math.sin(a), z) for a in [i * math.tau / 32 for i in range(32)]],
                           0.0008, ring, sides=4))
    # the touch slider and the power key along the front
    o.append(rbox('slider', (0.3, 0.012, 0.0006), (0, cy - gd / 2 + 0.03, z), ring, bev=0.0002, uv=None))
    for k in range(9):
        o.append(rbox('tick', (0.002, 0.01, 0.0007), (-0.14 + k * 0.035, cy - gd / 2 + 0.045, z), ring, bev=0.0001, uv=None))
    o.append(lathe('power', [(0, z), (0.009, z), (0.009, z + 0.0007), (0, z + 0.0007)], 24, ring))
    o[-1].location = (0.33, cy - gd / 2 + 0.035, 0)
    return o, ('90 cm induction cooktop: frameless black glass flush in the marble, four printed zones, a touch slider; two deep '
               'walnut pan drawers with bronze channels below.'), \
        {'use': (0, CARC_FRONT - 0.45, 0), 'cooktop': (0, cy, CTR_TOP + 0.01)}, None, {'wall': True}


def upper(w, kind='door'):
    """Wall unit from 1.45 m to just under the ceiling: a lower door to 2.40 and a stacked one above, an LED strip under it."""
    M = mats()
    o = []
    yb = WALL_Y
    yf = yb - UP_D
    H = UP_TOP - UP0
    o.append(rbox('body', (w - 0.004, UP_D - DOOR_T, H), (0, yb - (UP_D - DOOR_T) / 2, UP0 + H / 2), M['carcass'], bev=0.002, uv=None))
    if kind == 'hood':
        # the hood is built in: a slim brushed-steel visor below a walnut front, two lights; filters behind
        vh = 0.06
        o.append(rbox('visor', (w - 0.01, 0.32, vh), (0, yf + 0.14, UP0 + vh / 2), M['steel'], bev=0.003, segs=2, uv=0.6))
        o.append(rbox('visor_glass', (w - 0.06, 0.18, 0.004), (0, yf + 0.12, UP0 + 0.002), M['glass'], bev=0.001, uv=None))
        for sx in (-1, 1):
            o.append(lathe('hood_light', [(0, UP0 - 0.001), (0.022, UP0 - 0.001), (0.022, UP0 + 0.002), (0, UP0 + 0.002)], 24, M['led']))
            o[-1].location = (sx * (w / 2 - 0.12), yf + 0.22, 0)
        z0 = UP0 + vh + GAP
    else:
        o.append(rbox('led', (w - 0.06, 0.016, 0.005), (0, yf + 0.05, UP0 - 0.0025), M['led'], bev=0.0012, uv=None))
        z0 = UP0 + GAP
    n = 1 if w <= 0.6 else 2
    dw = (w - (n + 1) * GAP) / n
    for k in range(n):
        x = -w / 2 + GAP + dw / 2 + k * (dw + GAP)
        h1 = UP_SPLIT - z0 - GAP / 2
        o.append(slab(M, dw, h1, x, z0 + h1 / 2, y=yf - DOOR_T / 2))
        h2 = UP_TOP - UP_SPLIT - GAP
        o.append(slab(M, dw, h2, x, UP_SPLIT + GAP / 2 + h2 / 2, y=yf - DOOR_T / 2))
    return o, M


def b_up60():
    o, M = upper(0.60)
    return o, ('60 cm wall unit, 1.45 m to the ceiling (3.36 m): handleless walnut doors (push to open), a stacked door above '
               '2.40 m, an LED strip underneath (material lampshade).'), {'use': (0, -0.6, 0)}, {'_keep_z': True}, {'wall': True}


def b_up80():
    o, M = upper(0.80)
    return o, '80 cm wall unit to the ceiling: two handleless walnut doors and two stacked above, LED strip under.', \
        {'use': (0, -0.6, 0)}, {'_keep_z': True}, {'wall': True}


def b_up50():
    o, M = upper(0.50)
    return o, '50 cm wall unit to the ceiling: one handleless walnut door and one stacked above, LED strip under.', \
        {'use': (0, -0.6, 0)}, {'_keep_z': True}, {'wall': True}


def b_hood90():
    o, M = upper(0.90, 'hood')
    return o, ('90 cm integrated hood: the extraction is built into the uppers, a slim brushed-steel visor with a black glass '
               'underside and two lights at 1.45 m, walnut doors to the ceiling above.'), {}, {'_keep_z': True}, {'wall': True}


def tall(w, kind):
    M = mats()
    H = UP_TOP
    o = K.carcass(M, w, h_top=H)
    fz0 = TOE + GAP
    if kind == 'oven':
        # two ovens stacked at working height, walnut above and below
        ow, oh = w - 0.04, 0.59
        for i, zc in enumerate((0.98, 0.98 + oh + 0.02)):
            o.append(rbox('oven_frame', (ow, 0.03, oh), (0, CARC_FRONT - 0.015, zc + oh / 2), M['steel'], bev=0.003, segs=2, uv=0.5))
            o.append(rbox('oven_glass', (ow - 0.04, 0.006, oh - 0.12), (0, CARC_FRONT - 0.031, zc + oh / 2 - 0.02), M['glass'], bev=0.002, uv=None))
            o.append(rbox('oven_display', (0.12, 0.004, 0.02), (0, CARC_FRONT - 0.033, zc + oh - 0.045), M['led'], bev=0.001, uv=None))
            o.append(bar_pull('oven_handle', ow - 0.12, (0, CARC_FRONT - 0.03, zc + oh - 0.09), M['steel'], axis='X', dia=0.016, standoff=0.04))
        o.append(slab(M, w - 2 * GAP, 0.98 - fz0 - GAP, 0, (fz0 + 0.98 - GAP) / 2))
        top0 = 0.98 + 2 * oh + 0.02 + GAP
        o.append(slab(M, w - 2 * GAP, H - GAP - top0, 0, (top0 + H - GAP) / 2))
    elif kind == 'wine':
        gw = w - 0.04
        fh, fzc = H - fz0 - 0.2, fz0 + (H - fz0 - 0.2) / 2
        for sx in (-1, 1):   # the bronze frame: two stiles and two rails round the glass
            o.append(rbox('wine_stile', (0.025, 0.03, fh), (sx * (gw / 2 - 0.0125), CARC_FRONT - 0.015, fzc), M['bronze'], bev=0.003, uv=None))
            o.append(rbox('wine_rail', (gw, 0.03, 0.025), (0, CARC_FRONT - 0.015, fzc + sx * (fh / 2 - 0.0125)), M['bronze'], bev=0.003, uv=None))
        o.append(rbox('wine_back', (gw - 0.04, 0.01, fh - 0.04), (0, WALL_Y - 0.03, fzc), M['carcass'], bev=0.0, uv=None))
        o.append(rbox('wine_light', (0.01, 0.01, fh - 0.1), (-gw / 2 + 0.04, CARC_FRONT + 0.02, fzc), M['led'], bev=0.002, uv=None))
        gl = pbr('wine_glass', color=(0.05, 0.06, 0.06), rough=0.03, alpha=0.35, coat=1.0)
        o.append(rbox('wine_door', (gw - 0.03, 0.006, H - fz0 - 0.24), (0, CARC_FRONT - 0.031, fz0 + (H - fz0 - 0.2) / 2), gl, bev=0.002, uv=None))
        bottle = pbr('bottle', color=(0.04, 0.09, 0.05), rough=0.12, coat=1.0)
        cap = pbr('foil', color=(0.45, 0.05, 0.08), metal=0.6, rough=0.4)
        for r in range(9):
            z = fz0 + 0.12 + r * 0.29
            o.append(rbox('rack', (gw - 0.04, 0.3, 0.008), (0, CARC_FRONT + 0.16, z - 0.04), M['oak'], bev=0.002, uv=0.4))
            for b in range(3):
                bt = lathe('wine', [(0, 0), (0.037, 0), (0.037, 0.2), (0.03, 0.23), (0.014, 0.26), (0.014, 0.3), (0, 0.3)], 20, bottle)
                bt.rotation_euler = (math.pi / 2, 0, 0)
                bt.location = (-0.12 + b * 0.12, CARC_FRONT + 0.31, z)
                o.append(bt)
        o.append(slab(M, w - 2 * GAP, 0.18, 0, H - 0.1))
    else:   # fridge (two doors) or pantry (one): full-height walnut, a long vertical bronze channel
        n = 2 if kind == 'fridge' else 1
        dw = (w - (n + 1) * GAP) / n
        hh = H - fz0 - GAP
        for k in range(n):
            x = -w / 2 + GAP + dw / 2 + k * (dw + GAP)
            o.append(slab(M, dw, hh, x, fz0 + hh / 2))
            sx = 1 if (n == 1 or k == 0) else -1
            o.append(rbox('vchannel', (0.02, 0.03, 0.9), (x + sx * (dw / 2 - 0.018), CARC_FRONT - DOOR_T + 0.006, 1.15), M['bronze'], bev=0.003, uv=None))
        if kind == 'fridge':
            for i in range(14):
                o.append(rbox('vent', (0.012, 0.004, 0.05), (-w / 2 + 0.12 + i * (w - 0.24) / 13, CARC_FRONT + 0.05, TOE / 2), M['carcass'], bev=0.001, uv=None))
    o.append(rbox('top_panel', (w, WALL_Y - CARC_FRONT + DOOR_T, 0.02), (0, (WALL_Y + CARC_FRONT - DOOR_T) / 2, H + 0.01), M['paint'], bev=0.0015, uv=0.5))
    return o, M


def b_oven60():
    o, M = tall(0.60, 'oven')
    return o, '60 cm oven tower to the ceiling: two built-in black-glass ovens at working height, walnut slabs above and below.', \
        {'use': (0, CARC_FRONT - 0.5, 0)}, None, {'wall': True}


def b_fridge90():
    o, M = tall(0.90, 'fridge')
    return o, '90 cm panel-ready fridge column to the ceiling: two walnut slab doors with long bronze channels, vent in the kick.', \
        {'use': (0, CARC_FRONT - 0.5, 0)}, None, {'wall': True}


def b_pantry60():
    o, M = tall(0.60, 'pantry')
    return o, '60 cm pantry column to the ceiling: one walnut slab door with a long bronze channel.', \
        {'use': (0, CARC_FRONT - 0.45, 0)}, None, {'wall': True}


def b_wine50():
    o, M = tall(0.50, 'wine')
    return o, '50 cm wine column: a bronze-framed smoked glass door, oak racks with 27 bottles, walnut cap above.', \
        {'use': (0, CARC_FRONT - 0.45, 0)}, None, {'wall': True}


def b_shelves120():
    """Floating oak shelves (two) with an LED under each, dressed with stoneware, glasses and a small plant."""
    M = mats()
    o = []
    w, d = 1.20, 0.26
    stone = pbr('stoneware', color=(0.86, 0.83, 0.77), rough=0.55)
    char = pbr('stoneware_dark', color=(0.2, 0.19, 0.18), rough=0.5)
    glass = pbr('glassware', color=(0.9, 0.95, 0.95), rough=0.03, alpha=0.25, coat=1.0)
    leaf = pbr('leaf', color=(0.16, 0.34, 0.14), rough=0.6)
    for zi, z in enumerate((1.70, 2.12)):
        o.append(rbox('shelf', (w, d, 0.05), (0, WALL_Y - d / 2, z), M['oak'], bev=0.004, segs=3, uv=0.5))
        o.append(rbox('shelf_led', (w - 0.06, 0.014, 0.004), (0, WALL_Y - d + 0.04, z - 0.027), M['led'], bev=0.001, uv=None))
        top = z + 0.025
        if zi == 0:
            for k in range(6):   # a stack of plates and bowls
                o.append(lathe('plate', [(0, top + k * 0.014), (0.13, top + k * 0.014), (0.135, top + k * 0.014 + 0.012), (0.12, top + k * 0.014 + 0.013), (0, top + k * 0.014 + 0.004)], 40, stone))
                o[-1].location = (-0.42, WALL_Y - 0.13, 0)
            for k in range(3):
                o.append(lathe('bowl', [(0, 0), (0.05, 0), (0.08, 0.03), (0.09, 0.06), (0.085, 0.062), (0.075, 0.035), (0.045, 0.008), (0, 0.008)], 32, char))
                o[-1].location = (-0.1, WALL_Y - 0.13, top + k * 0.03)
            for k in range(4):
                o.append(lathe('tumbler', [(0, 0), (0.035, 0), (0.038, 0.11), (0.034, 0.11), (0.031, 0.006), (0, 0.006)], 28, glass))
                o[-1].location = (0.16 + k * 0.085, WALL_Y - 0.13, top)
        else:
            for k, (x, h) in enumerate(((-0.4, 0.22), (-0.28, 0.16))):
                o.append(lathe('vase', [(0, 0), (0.05, 0), (0.065, h * .45), (0.04, h * .85), (0.03, h), (0, h)], 32, stone if k else char))
                o[-1].location = (x, WALL_Y - 0.13, top)
            o.append(lathe('pot', [(0, 0), (0.06, 0), (0.07, 0.11), (0, 0.11)], 32, stone))
            o[-1].location = (0.35, WALL_Y - 0.13, top)
            for k in range(14):
                a = k * 2.4
                o.append(tube('herb', [(0.35, WALL_Y - 0.13, top + 0.1), (0.35 + 0.05 * math.cos(a), WALL_Y - 0.13 + 0.05 * math.sin(a), top + 0.18 + 0.03 * (k % 3))],
                              0.006, leaf, res=4, bevel_res=2))
            for k in range(3):
                o.append(rbox('book', (0.03, 0.2, 0.25), (0.05 + k * 0.035, WALL_Y - 0.12, top + 0.125), pbr('cover%d' % k, color=((0.6, 0.3, 0.2), (0.15, 0.25, 0.3), (0.85, 0.8, 0.7))[k], rough=0.7), bev=0.003, uv=None))
    return o, ('1.2 m floating oak shelves (two, LED under each) dressed with stoneware plates and bowls, tumblers, vases, an '
               'herb pot and cookbooks.'), {}, {'_keep_z': True}, {'wall': True}


def b_island300():
    """3 m x 1.1 m island: 6 cm marble waterfall, a fluted walnut base, seating overhang on the back for four."""
    M = mats()
    o = []
    L, D, t, top = 3.0, 1.1, 0.06, 0.92
    cab_d = 0.62
    yw = -D / 2
    o.append(rbox('top', (L, D, t), (0, 0, top - t / 2), M['quartz'], bev=0.004, segs=3, uv=1.6))
    for sx in (-1, 1):
        o.append(rbox('waterfall', (t, D, top - t), (sx * (L / 2 - t / 2), 0, (top - t) / 2), M['quartz'], bev=0.004, segs=3, uv=1.6, uv_rot=True))
    inner = L - 2 * t
    h_top = top - t
    # working side: handleless drawers (three banks) with channels
    n = 4
    bw = inner / n
    for k in range(n):
        cx = -inner / 2 + bw / 2 + k * bw
        hs = [0.22, 0.29, 0.29]
        z1, z0 = h_top - 0.05, TOE + GAP
        sc = (z1 - z0 - 2 * GAP) / sum(hs)
        z = z1
        for i, hh in enumerate(hs):
            hh *= sc
            o.append(rbox('drawer', (bw - 2 * GAP, DOOR_T, hh), (cx, yw - DOOR_T / 2, z - hh / 2), M['paint'], bev=0.0018, segs=2, uv=0.6, uv_rot=True))
            z -= hh + GAP
    for zc in (h_top - 0.028,):
        o.append(rbox('channel', (inner, 0.024, 0.032), (0, yw + 0.004, zc), M['bronze'], bev=0.003, segs=2, uv=None))
    o.append(rbox('carcass', (inner, cab_d - 0.02, h_top - TOE), (0, yw + cab_d / 2 + 0.01, TOE + (h_top - TOE) / 2), M['carcass'], bev=0.0, uv=None))
    o.append(rbox('kick', (inner, 0.018, TOE), (0, yw + 0.06, TOE / 2), M['kick'], bev=0.001, uv=None))
    # the seating side: vertical walnut flutes (half-round reeds) across the back of the base
    back = yw + cab_d
    reeds = int(inner / 0.035)
    for k in range(reeds):
        x = -inner / 2 + 0.0175 + k * (inner / reeds)
        r = lathe('flute', [(0, 0), (0.0165, 0), (0.0165, h_top - 0.02), (0, h_top - 0.02)], 12, M['paint'], uv=None)
        r.scale = (1, 0.55, 1)
        r.location = (x, back + 0.004, 0.01)
        o.append(r)
    anchors = {'use': (0, yw - 0.45, 0.0), 'counter': (0, -0.2, top)}
    for k, sx in enumerate((-0.99, -0.33, 0.33, 0.99)):
        anchors[f'seat_{k + 1}'] = (sx, D / 2 + 0.25, 0.0)
    return o, ('3 m waterfall island: 6 cm Calacatta-look marble top and ends, handleless walnut drawers on the working side, '
               'a fluted walnut back on the seating side with a 35 cm overhang for four stools.'), anchors


def b_counter_set():
    """What sits on the counters: espresso machine, kettle, knife block + board, fruit bowl, utensil crock, oils. One model,
    placed along the run; its pieces are laid out over about 2.4 m of counter from x = -1.2 to 1.2 (front of counter at y -0.2)."""
    M = mats()
    o = []
    z = 0.0
    steel = M['steel']
    black = pbr('matte_black', color=(0.03, 0.03, 0.032), rough=0.45)
    cream = pbr('enamel_cream', color=(0.88, 0.85, 0.78), rough=0.35, coat=0.4)
    board_w = pbr('board', asset='Wood066', size=512, tint=(0.62, 0.46, 0.31), mix=0.55, normal=0.5)
    fruit_o = pbr('orange', color=(0.85, 0.4, 0.06), rough=0.55)
    fruit_g = pbr('lime', color=(0.38, 0.6, 0.15), rough=0.5)
    fruit_y = pbr('lemon', color=(0.92, 0.78, 0.18), rough=0.5)
    oil = pbr('olive_oil', color=(0.4, 0.38, 0.08), rough=0.05, alpha=0.7, coat=1.0)
    # espresso machine (at x -1.0): a brushed body, a group head, portafilter, drip tray, two cups
    x = -1.0
    o.append(rbox('esp_body', (0.32, 0.36, 0.38), (x, 0.0, z + 0.19 + 0.01), steel, bev=0.012, segs=3, uv=0.5))
    o.append(rbox('esp_top', (0.3, 0.34, 0.01), (x, 0.0, z + 0.4), black, bev=0.003, uv=None))
    o.append(rbox('esp_tray', (0.26, 0.16, 0.025), (x, -0.22, z + 0.0125), steel, bev=0.004, uv=None))
    g = lathe('group', [(0, 0), (0.035, 0), (0.035, 0.05), (0, 0.05)], 24, steel); g.location = (x, -0.2, z + 0.22); o.append(g)
    o.append(tube('portafilter', [(x, -0.2, z + 0.205), (x, -0.32, z + 0.2), (x, -0.42, z + 0.19)], 0.01, black, res=8, bevel_res=3))
    for sx in (-0.06, 0.06):
        c = lathe('cup', [(0, 0), (0.028, 0), (0.033, 0.06), (0.03, 0.06), (0.025, 0.005), (0, 0.005)], 24, cream)
        c.location = (x + sx, -0.22, z + 0.025); o.append(c)
    o.append(lathe('gauge', [(0, 0), (0.025, 0), (0.025, 0.008), (0, 0.008)], 24, black))
    o[-1].rotation_euler = (math.pi / 2, 0, 0); o[-1].location = (x, -0.181, z + 0.33)
    # kettle (x -0.55)
    x = -0.55
    o.append(lathe('kettle', [(0, 0), (0.08, 0), (0.095, 0.05), (0.09, 0.16), (0.06, 0.2), (0.02, 0.21), (0, 0.215)], 40, cream))
    o[-1].location = (x, 0.02, z + 0.02)
    o.append(lathe('kettle_base', [(0, 0), (0.1, 0), (0.1, 0.02), (0, 0.02)], 40, black)); o[-1].location = (x, 0.02, z)
    o.append(tube('kettle_handle', [(x, 0.11, z + 0.1), (x, 0.15, z + 0.17), (x, 0.11, z + 0.22)], 0.012, black, res=8, bevel_res=3))
    o.append(tube('spout', [(x, -0.07, z + 0.1), (x, -0.13, z + 0.17), (x, -0.15, z + 0.19)], 0.012, cream, res=8, bevel_res=3))
    # cutting board leaning on the splash + knife block (x 0.0)
    x = 0.0
    bd = rbox('board', (0.45, 0.025, 0.32), (x - 0.08, 0.2, z + 0.16), board_w, bev=0.01, segs=3, uv=0.4)
    bd.rotation_euler = (0.18, 0, 0); o.append(bd)
    o.append(rbox('knife_block', (0.12, 0.16, 0.22), (x + 0.22, 0.08, z + 0.11), board_w, bev=0.008, segs=2, uv=0.4))
    for k in range(4):
        o.append(rbox('knife', (0.016, 0.03, 0.11), (x + 0.185 + k * 0.025, 0.06, z + 0.27), black, bev=0.004, uv=None))
    # fruit bowl (x 0.55)
    x = 0.55
    o.append(lathe('fruit_bowl', [(0, 0), (0.07, 0), (0.15, 0.06), (0.17, 0.09), (0.16, 0.092), (0.14, 0.065), (0.06, 0.012), (0, 0.012)], 48, cream))
    o[-1].location = (x, -0.02, z)
    for k, (dx, dy, mat) in enumerate(((-0.05, 0.0, fruit_o), (0.05, 0.03, fruit_o), (0.0, -0.06, fruit_y), (0.06, -0.05, fruit_g), (-0.06, -0.06, fruit_y), (0.0, 0.05, fruit_g))):
        f = lathe('fruit', [(0, -0.035), (0.025, -0.03), (0.036, 0.0), (0.025, 0.03), (0, 0.035)], 20, mat)
        f.location = (x + dx, -0.02 + dy, z + 0.07 + (0.03 if k > 3 else 0)); o.append(f)
    # utensil crock + oils (x 1.0)
    x = 1.0
    o.append(lathe('crock', [(0, 0), (0.06, 0), (0.065, 0.16), (0.06, 0.16), (0.055, 0.01), (0, 0.01)], 32, cream))
    o[-1].location = (x, 0.12, z)
    for k in range(6):
        a = k * 1.05
        o.append(tube('utensil', [(x + 0.02 * math.cos(a), 0.12 + 0.02 * math.sin(a), z + 0.02), (x + 0.05 * math.cos(a), 0.12 + 0.05 * math.sin(a), z + 0.33)],
                      0.006, board_w if k % 2 else black, res=5, bevel_res=2))
    for k in range(2):
        b = lathe('oil', [(0, 0), (0.03, 0), (0.03, 0.2), (0.014, 0.24), (0.01, 0.28), (0, 0.28)], 24, oil)
        b.location = (x + 0.12 + k * 0.07, 0.15, z); o.append(b)
    return o, ('Counter dressing for the penthouse kitchen, about 2.4 m of it: a brushed espresso machine with two cups, a cream '
               'kettle on its base, an oak board and knife block, a fruit bowl with oranges, lemons and limes, a utensil crock '
               'and two bottles of oil.'), {}


if __name__ == '__main__':
    run({'mk_base_60': b_base60, 'mk_drawers_60': b_drawers60, 'mk_dish_60': b_dish60, 'mk_sink_90': b_sink90,
         'mk_cook_90': b_cook90, 'mk_up_60': b_up60, 'mk_up_80': b_up80, 'mk_up_50': b_up50, 'mk_hood_90': b_hood90,
         'mk_oven_60': b_oven60, 'mk_fridge_90': b_fridge90, 'mk_pantry_60': b_pantry60, 'mk_wine_50': b_wine50,
         'mk_shelves_120': b_shelves120, 'mk_island_300': b_island300, 'mk_counter_set': b_counter_set})
