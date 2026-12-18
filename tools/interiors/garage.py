"""His private garage under the penthouse tower (owner 2026-12-17: "the penthouse has a private garage for his cars at street
level and an elevator up to the penthouse"). Everything a real luxury residential garage has, modelled (no stand-in blocks):
  garage_door_sectional - a 3.0 x 2.5 m insulated sectional door: four flush aluminium sections with a ribbed face and a
                          shadow gap between them, a frosted window row in the top section, a lift handle, steel side tracks
                          and a rubber bottom seal
  ev_charger            - a wall EV charger: gloss white body, black glass face with a lit status arc, a holstered connector
                          and its cable coiled over a wall hook (mounted height kept)
  tool_chest            - a rolling tool chest: lower cabinet with seven drawers and a top chest with four, red powder coat,
                          full-width brushed pulls, a rubber mat on top, a side handle and four swivel casters
  tyre_rack             - a wall tyre rack (two steel rails on brackets) holding four wheels: treaded tyres on five-spoke alloys
  wheel_stop            - a precast concrete wheel stop with chamfered top, yellow reflective strips and two anchor bolts
  garage_column         - a 0.6 m concrete column with chamfered arrises, a worn yellow / black hazard wrap and rubber corner
                          guards at bumper height
  pegboard_tools        - a 2.4 x 1.2 m steel pegboard in an aluminium frame with his tools hung on it: wrenches, a hammer,
                          screwdrivers, pliers, a level and a coiled air hose (mounted height kept)
  hose_reel             - a wall-mounted retractable hose reel for the wash bay: back plate, drum, the coiled hose and a spray
                          nozzle hanging from it (mounted height kept)
  workbench_run         - a 2.4 m workshop run: three charcoal base cabinets with stainless bar pulls, a brushed stainless
                          worktop and a slatwall backsplash
  trench_drain          - a 2.4 m stainless trench drain grate set in the floor
  empire_letters        - brushed-brass "EMPIRE" letters on stand-off pins for the lobby wall (mounted height kept)
    blender -b -t 2 --python tools/interiors/garage.py -- all
"""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(__file__))
from common import *  # noqa


# --------------------------------------------------------------------------------------------------- shared materials
def m_alu_dark():
    return pbr('anodised_charcoal', asset='Metal032', size=512, tint=(0.16, 0.17, 0.19), mix=0.85, metal=1, rough=0.38)


def m_steel():
    return pbr('brushed_steel', asset='Metal049A', size=512, tint=(0.62, 0.63, 0.65), mix=0.5, metal=1, rough=0.32)


def m_black():
    return pbr('black_powder', color=(0.03, 0.03, 0.035), rough=0.55)


def m_rubber():
    return pbr('rubber', color=(0.025, 0.025, 0.027), rough=0.85)


def m_concrete():
    return pbr('precast_concrete', asset='Concrete034', size=512, tint=(0.62, 0.61, 0.58), mix=0.4, rough=0.85)


def hazard_maps():
    def col(u, v):
        s = ((u + v) * 6.0) % 1.0
        y = np.stack([np.full_like(u, .95), np.full_like(u, .72), np.full_like(u, .06)], -1)
        k = np.stack([np.full_like(u, .03)] * 3, -1)
        m = (s < .5)[..., None]
        base = np.where(m, y, k)
        wear = noise2(u, v, 9, seed=4)
        scuff = (wear > .78)[..., None]
        return np.where(scuff, base * .55 + .22, base)
    def rough(u, v):
        r = .45 + .4 * noise2(u, v, 7, seed=8)
        return np.stack([r] * 3, -1)
    return {'Color': gen_map('hazard', 512, col), 'Roughness': gen_map('hazard_r', 256, rough, 'Non-Color')}


def peg_maps():
    P = 10   # holes per tile edge (tile = 0.254 m, 25.4 mm pitch)
    def hole(u, v):
        fu, fv = (u * P) % 1.0 - .5, (v * P) % 1.0 - .5
        return np.sqrt(fu * fu + fv * fv)
    def col(u, v):
        d = hole(u, v)
        base = np.stack([np.full_like(u, .42), np.full_like(u, .43), np.full_like(u, .45)], -1)
        return np.where((d < .16)[..., None], .02, base)
    def nrm(u, v):
        d = hole(u, v)
        h = np.clip((d - .14) / .06, 0, 1)
        return height_to_normal(h.astype(np.float32), 3.0)
    return {'Color': gen_map('peg', 512, col), 'NormalGL': gen_map('peg_n', 512, nrm, 'Non-Color')}


# --------------------------------------------------------------------------------------------------- garage door
def b_door():
    W, H, D = 3.0, 2.5, 0.045
    skin = pbr('door_skin', asset='Metal032', size=512, tint=(0.22, 0.23, 0.25), mix=0.9, metal=0.85, rough=0.42, coat=0.3)
    glass = pbr('frosted', color=(0.78, 0.82, 0.86), rough=0.35, transmission=0.6, alpha=0.75)
    o = []
    n = 4
    sh = (H - 0.05) / n
    for i in range(n):
        z0 = 0.05 + i * sh
        # each section: a flush skin 6 mm proud of a darker core, a shadow gap of 8 mm to the next
        o.append(rbox('section', (W, D, sh - 0.008), (0, 0, z0 + sh / 2), skin, bev=0.006, segs=3, uv=0.8))
        # ribbed face: three shallow horizontal ribs across the section (not on the window row)
        if i < n - 1:
            for k in range(1, 4):
                zz = z0 + sh * k / 4
                o.append(rbox('rib', (W - 0.12, 0.006, 0.012), (0, -D / 2 - 0.002, zz), skin, bev=0.002, segs=2, uv=0.8))
        else:
            # the window row: five frosted lights in black frames
            for k in range(5):
                cx = -W / 2 + 0.3 + k * (W - 0.6) / 4
                o.append(rbox('wframe', (0.42, 0.012, 0.26), (cx, -D / 2 - 0.004, z0 + sh / 2), m_black(), bev=0.004, uv=None))
                o.append(rbox('wglass', (0.36, 0.014, 0.2), (cx, -D / 2 - 0.006, z0 + sh / 2), glass, bev=0.002, uv=None))
    # bottom rubber seal, lift handle, side and head tracks (steel channels standing just behind the door)
    o.append(rbox('seal', (W, D + 0.01, 0.05), (0, 0, 0.025), m_rubber(), bev=0.01, uv=None))
    o.append(bar_pull('handle', 0.22, (0, -D / 2, 0.75), m_steel(), axis='X', dia=0.016, standoff=0.04))
    for sx in (-1, 1):
        o.append(rbox('track', (0.07, 0.11, H + 0.05), (sx * (W / 2 + 0.04), D / 2 + 0.05, (H + 0.05) / 2), m_steel(), bev=0.003, uv=0.6))
        o.append(rbox('jamb_seal', (0.03, 0.06, H), (sx * (W / 2 + 0.01), -D / 2 + 0.01, H / 2), m_rubber(), bev=0.006, uv=None))
    o.append(rbox('head_seal', (W + 0.06, 0.06, 0.04), (0, -D / 2 + 0.01, H + 0.03), m_rubber(), bev=0.008, uv=None))
    return o, ('Insulated sectional garage door, 3.0 x 2.5 m: four flush charcoal aluminium sections with ribbed faces and shadow '
               'gaps, a frosted five-light window row on top, a steel lift handle, side tracks, rubber jamb, head and bottom seals.'), {}


# --------------------------------------------------------------------------------------------------- EV charger
def b_ev():
    Z0 = 1.05
    white = pbr('gloss_white', color=(0.92, 0.92, 0.93), rough=0.18, coat=0.6)
    face = pbr('black_glass', color=(0.02, 0.02, 0.025), rough=0.06, coat=1.0)
    led = pbr('status_led', color=(0.2, 0.8, 1.0), emit=(0.25, 0.85, 1.0), emit_strength=6)
    o = []
    o.append(softbox('body', (0.24, 0.11, 0.36), radius=0.035, step=0.03, mat=white, loc=(0, 0, Z0 + 0.18)))
    o.append(softbox('face', (0.19, 0.012, 0.3), radius=0.025, step=0.03, mat=face, loc=(0, -0.056, Z0 + 0.18)))
    arc = [(0.055 * math.cos(a), -0.064, Z0 + 0.23 + 0.055 * math.sin(a)) for a in np.linspace(math.radians(200), math.radians(-20), 24)]
    o.append(poly_tube('led_arc', arc, 0.004, led, closed=False, sides=6))
    # holster on the right side and the connector sitting in it
    o.append(rbox('holster', (0.05, 0.07, 0.09), (0.16, -0.02, Z0 + 0.12), m_black(), bev=0.01, uv=None))
    con = lathe('connector', [(0, 0), (0.024, 0), (0.028, 0.03), (0.026, 0.1), (0.018, 0.13), (0, 0.13)], 24, m_black())
    con.rotation_euler = (math.radians(-25), 0, 0); con.location = (0.16, -0.04, Z0 + 0.1); o.append(con)
    # the cable: out of the bottom, loops over a wall hook to the right, coils, back up to the connector
    hook_x = 0.42
    o.append(rbox('hook_plate', (0.08, 0.02, 0.12), (hook_x, 0.0, Z0 + 0.1), white, bev=0.008, uv=None))
    o.append(tube('hook', [(hook_x, -0.01, Z0 + 0.1), (hook_x, -0.09, Z0 + 0.08), (hook_x, -0.12, Z0 + 0.12)], 0.012, m_black(), res=8))
    pts = [(0, -0.03, Z0), (0.02, -0.05, Z0 - 0.15), (0.12, -0.07, Z0 - 0.3)]
    for k in range(3):   # three loops hanging off the hook
        r = 0.16 + k * 0.012
        for a in np.linspace(0, TAU, 14)[:-1]:
            pts.append((hook_x + r * math.sin(a) * 0.8, -0.09 - k * 0.018, Z0 + 0.1 - r + r * math.cos(a)))
    pts += [(0.3, -0.08, Z0 - 0.1), (0.2, -0.06, Z0 + 0.04), (0.16, -0.05, Z0 + 0.1)]
    o.append(tube('cable', pts, 0.011, m_black(), res=6, bevel_res=2))
    return o, ('Wall EV charger: gloss white body, black glass face with a lit cyan status arc, the connector in its holster and the '
               'cable coiled over a wall hook beside it.'), {}, {'_keep_z': True}


# --------------------------------------------------------------------------------------------------- tool chest
def b_chest():
    red = pbr('red_powder', color=(0.55, 0.03, 0.04), rough=0.28, coat=0.7)
    W, D = 1.07, 0.46
    o = []
    # lower cabinet carcass on casters
    o.append(rbox('cab', (W, D, 0.78), (0, 0, 0.14 + 0.39), red, bev=0.012, uv=None))
    fronts = [0.07, 0.07, 0.09, 0.09, 0.11, 0.13, 0.16]
    z = 0.14 + 0.78 - 0.03
    for h in fronts:
        z -= h
        o.append(rbox('drawer', (W - 0.06, 0.02, h - 0.012), (0, -D / 2 - 0.006, z + h / 2), red, bev=0.004, uv=None))
        o.append(rbox('pull', (W - 0.16, 0.022, 0.016), (0, -D / 2 - 0.02, z + h - 0.02), m_steel(), bev=0.006, uv=0.5))
    # top chest with four drawers and a closed lid
    tz = 0.14 + 0.78 + 0.01
    o.append(rbox('top', (W - 0.04, D - 0.04, 0.32), (0, 0.01, tz + 0.16), red, bev=0.012, uv=None))
    z = tz + 0.24
    for h in (0.06, 0.06, 0.08):
        z -= h
        o.append(rbox('tdrawer', (W - 0.1, 0.02, h - 0.01), (0, -D / 2 + 0.006, z + h / 2), red, bev=0.004, uv=None))
        o.append(rbox('tpull', (W - 0.2, 0.02, 0.014), (0, -D / 2 - 0.006, z + h - 0.018), m_steel(), bev=0.005, uv=0.5))
    o.append(rbox('lid', (W - 0.02, D - 0.02, 0.07), (0, 0.01, tz + 0.32 + 0.035), red, bev=0.02, uv=None))
    o.append(rbox('mat', (W - 0.08, D - 0.08, 0.006), (0, 0.01, tz + 0.32 + 0.073), m_rubber(), bev=0.003, uv=None))
    # side handle and casters
    o.append(tube('handle', [(W / 2, -0.15, 0.82), (W / 2 + 0.07, -0.15, 0.84), (W / 2 + 0.07, 0.15, 0.84), (W / 2, 0.15, 0.82)], 0.012, m_steel(), res=8))
    for sx in (-1, 1):
        for sy in (-1, 1):
            cx, cy = sx * (W / 2 - 0.08), sy * (D / 2 - 0.08)
            o.append(rbox('plate', (0.08, 0.08, 0.012), (cx, cy, 0.135), m_steel(), bev=0.003, uv=None))
            o.append(rbox('fork', (0.05, 0.03, 0.07), (cx, cy, 0.095), m_steel(), bev=0.004, uv=None))
            w = lathe('wheel', [(0, -0.02), (0.035, -0.02), (0.045, -0.012), (0.045, 0.012), (0.035, 0.02), (0, 0.02)], 20, m_rubber())
            w.rotation_euler = (0, math.pi / 2, 0); w.location = (cx, cy, 0.045); o.append(w)
    return o, ('Rolling tool chest: red powder-coated lower cabinet with seven drawers and a top chest with four, full-width brushed '
               'pulls, a rubber mat on the lid, a side handle and four swivel casters.'), {}


# --------------------------------------------------------------------------------------------------- tyres and rack
def wheel(rnd, x, y, z):
    """One wheel standing up, its axis along X: a treaded tyre on a five-spoke alloy."""
    tyre_m = m_rubber()
    alloy = pbr('alloy', color=(0.7, 0.71, 0.73), metal=1, rough=0.22)
    prof = [(0.2, -0.1), (0.24, -0.11), (0.3, -0.108), (0.33, -0.095)]
    for k in range(9):   # the tread: five ribs with four grooves across it
        t = -0.09 + k * 0.0225
        prof.append((0.335 if k % 2 == 0 else 0.326, t))
    prof += [(0.33, 0.095), (0.3, 0.108), (0.24, 0.11), (0.2, 0.1)]
    ty = lathe('tyre', prof, 64, tyre_m, cap=False)
    rim = lathe('rim', [(0.0, 0.03), (0.04, 0.035), (0.06, 0.02), (0.19, 0.03), (0.205, 0.07), (0.205, -0.09), (0.19, -0.08),
                        (0.18, -0.07), (0.0, -0.06)], 48, alloy)
    parts = [ty, rim]
    for s in range(5):
        a = TAU * s / 5 + rnd.uniform(0, .1)
        sp = rbox('spoke', (0.035, 0.15, 0.03), (0.11 * math.cos(a), 0.11 * math.sin(a), 0.035), alloy, bev=0.008, uv=None)
        sp.rotation_euler = (0, 0, a - math.pi / 2)
        sp.location = (0.11 * math.cos(a), 0.11 * math.sin(a), 0.035)
        parts.append(sp)
    cap = lathe('cap', [(0, 0.06), (0.03, 0.058), (0.035, 0.045), (0, 0.045)], 24, m_black())
    parts.append(cap)
    for p in parts:   # lay the axis along X and move into place
        p.rotation_euler = (p.rotation_euler[0], math.pi / 2, p.rotation_euler[2])
        bpy.context.view_layer.update(); apply_xform(p)
        p.location = (x, y, z); bpy.context.view_layer.update(); apply_xform(p)
    return parts


def b_rack():
    rnd = random.Random(2)
    o = []
    for sx in (-1, 1):   # two welded triangular brackets: a wall plate with four bolts, the arm out, a diagonal brace under it
        x = sx * 0.62
        o.append(rbox('wallplate', (0.1, 0.012, 0.42), (x, 0.0, 0.52), m_black(), bev=0.004, uv=None))
        for bz in (0.36, 0.68):
            for bx in (-0.025, 0.025):
                b = lathe('bolt', [(0, 0), (0.009, 0), (0.009, 0.006), (0.006, 0.01), (0, 0.01)], 6, m_steel())
                b.rotation_euler = (math.pi / 2, 0, 0); b.location = (x + bx, -0.006, bz); o.append(b)
        o.append(rbox('arm', (0.04, 0.4, 0.05), (x, -0.2, 0.72), m_black(), bev=0.005, uv=None))
        o.append(tube('brace', [(x, -0.01, 0.36), (x, -0.36, 0.7)], 0.016, m_black(), res=2, bevel_res=1, smooth_path=False))
        for ry in (-0.09, -0.31):   # saddles the rails sit in
            o.append(rbox('saddle', (0.05, 0.05, 0.03), (x, ry, 0.755), m_black(), bev=0.004, uv=None))
    for ry in (-0.09, -0.31):   # two round rails with end caps
        r = tube('rail', [(-0.78, ry, 0.775), (0.78, ry, 0.775)], 0.019, m_steel(), res=2, smooth_path=False)
        o.append(r)
        for ex in (-0.78, 0.78):
            c = lathe('cap', [(0, 0), (0.021, 0), (0.021, 0.012), (0, 0.016)], 16, m_rubber())
            c.rotation_euler = (0, math.pi / 2 * (1 if ex > 0 else -1), 0); c.location = (ex, ry, 0.775); o.append(c)
    # four wheels resting in the gap between the rails: tyre radius 0.335, rails 0.22 apart -> the hub 0.31 above them
    for i in range(4):
        o += wheel(rnd, -0.5 + i * 0.33, -0.2, 0.775 + 0.31)
    return o, ('Wall tyre rack: two welded black brackets (wall plates with bolts, arms, diagonal braces, saddles) carrying two round '
               'steel rails with rubber end caps, four wheels resting between them: treaded tyres on five-spoke alloys.'), {}, {'_keep_z': True}


# --------------------------------------------------------------------------------------------------- the street side
def b_portal():
    """The garage entrance on the tower's east face: a concrete portal with a deep reveal round the door opening (3.2 x 2.6),
    a header with a backlit PRIVATE sign and two downlights, the face set flush on the tower glass."""
    conc = pbr('portal_concrete', asset='Concrete034', size=512, tint=(0.36, 0.37, 0.39), mix=0.6, rough=0.7)
    dark = pbr('portal_reveal', color=(0.12, 0.125, 0.135), rough=0.6, metal=0.3)
    glow = pbr('sign_glow', color=(1, .96, .88), emit=(1, .93, .8), emit_strength=5)
    lamp = pbr('led_white', color=(1, 1, 1), emit=(1, .97, .9), emit_strength=8)
    o = []
    W, H, ow, oh, D = 4.6, 3.9, 3.2, 2.62, 0.5
    # the frame: two jambs and a header, chamfered on their outer edges
    for sx in (-1, 1):
        o.append(rbox('jamb', ((W - ow) / 2, D, oh), (sx * (ow / 2 + (W - ow) / 4), -D / 2, oh / 2), conc, bev=0.02, segs=2, uv=1.0))
        o.append(rbox('reveal', (0.04, D - 0.04, oh), (sx * (ow / 2 + 0.02), -D / 2 - 0.02, oh / 2), dark, bev=0.004, uv=None))
    o.append(rbox('header', (W, D, H - oh), (0, -D / 2, oh + (H - oh) / 2), conc, bev=0.02, segs=2, uv=1.0))
    o.append(rbox('soffit', (ow, D - 0.04, 0.04), (0, -D / 2 - 0.02, oh + 0.02), dark, bev=0.004, uv=None))
    # the sign panel: a dark plate with backlit letters
    o.append(rbox('signplate', (2.2, 0.04, 0.46), (0, -D - 0.02, oh + 0.62), dark, bev=0.008, uv=None))
    cu = bpy.data.curves.new('sign', 'FONT'); cu.body = 'PRIVATE  ·  RESIDENT GARAGE'; cu.size = 0.15; cu.extrude = 0.006; cu.align_x = 'CENTER'
    cu.materials.append(glow); t = link(bpy.data.objects.new('sign', cu)); t.rotation_euler = (math.pi / 2, 0, 0)
    t.location = (0, -D - 0.045, oh + 0.57); t = apply_mods(t); apply_xform(t); o.append(t)
    # two downlights in the soffit lighting the apron
    for sx in (-1, 1):
        o.append(lathe('can', [(0, 0), (0.07, 0), (0.07, 0.03), (0, 0.03)], 20, dark)); o[-1].location = (sx * 1.0, -D + 0.12, oh - 0.03)
        o.append(lathe('lens', [(0, 0), (0.055, 0), (0, 0.002)], 20, lamp)); o[-1].location = (sx * 1.0, -D + 0.12, oh - 0.032)
    return o, ('Concrete garage portal for the tower: jambs and header with a dark steel reveal round a 3.2 x 2.6 m opening, a '
               'backlit PRIVATE · RESIDENT GARAGE sign plate and two downlights in the soffit.'), {}


def b_bollard():
    steel = pbr('bollard_steel', asset='Metal049A', size=512, tint=(0.66, 0.67, 0.69), mix=0.5, metal=1, rough=0.25)
    yel = pbr('reflective_yellow', color=(0.95, 0.75, 0.05), rough=0.3, coat=0.4)
    o = [lathe('bollard', [(0, 0), (0.1, 0), (0.1, 0.01), (0.076, 0.02), (0.076, 0.9), (0.07, 0.95), (0.04, 0.98), (0, 0.985)], 32, steel)]
    o.append(lathe('base', [(0, 0), (0.13, 0), (0.13, 0.012), (0.1, 0.02), (0, 0.02)], 32, steel))
    o.append(lathe('band', [(0.077, 0.74), (0.078, 0.74), (0.078, 0.8), (0.077, 0.8)], 32, yel, cap=False))
    return o, 'Brushed stainless steel bollard, 0.98 m, domed top, a yellow reflective band, a flanged base plate.', {}


def b_batten():
    body = pbr('batten_body', color=(0.9, 0.9, 0.91), rough=0.35)
    lens = pbr('batten_lens', color=(1, 1, 1), emit=(1, .98, .94), emit_strength=6)
    L = 1.5
    o = [sweep_se('body', L / 2, 0.04, [(0, 0.0, 1, 1), (0, 0.05, 1, 1)], n=6, segs=40, mat=body, cap_start=True, cap_end=True)]
    o.append(sweep_se('lens', L / 2 - 0.01, 0.028, [(0, -0.012, 1, 1), (0, 0.0, 1, 1)], n=6, segs=40, mat=lens, cap_start=True))
    for sx in (-1, 1):
        o.append(rbox('clip', (0.04, 0.09, 0.012), (sx * (L / 2 - 0.12), 0, 0.056), body, bev=0.003, uv=None))
    for p in o:   # hang it from the ceiling: the origin is its top
        p.location.z -= 0.068
    return o, 'Linear LED batten light, 1.5 m, white body with a frosted lit diffuser and two ceiling clips.', {}, {'_keep_z': True}


# --------------------------------------------------------------------------------------------------- wheel stop
def b_stop():
    yel = pbr('reflective_yellow', color=(0.95, 0.75, 0.05), rough=0.3, coat=0.4)
    o = [loft('stop', [[(-0.9, -0.075, 0), (0.9, -0.075, 0), (0.9, 0.075, 0), (-0.9, 0.075, 0)],
                       [(-0.9, -0.075, 0.06), (0.9, -0.075, 0.06), (0.9, 0.075, 0.06), (-0.9, 0.075, 0.06)],
                       [(-0.88, -0.04, 0.1), (0.88, -0.04, 0.1), (0.88, 0.04, 0.1), (-0.88, 0.04, 0.1)]],
             m_concrete(), cap_start=True, cap_end=True, smooth=False, uv=0.5)]
    bevel(o[0], 0.008, 2, 30)
    for sx in (-1, 1):
        o.append(rbox('strip', (0.35, 0.002, 0.035), (sx * 0.45, -0.077, 0.04), yel, bev=0.001, uv=None))
        o.append(lathe('bolt', [(0, 0.1), (0.022, 0.1), (0.02, 0.112), (0, 0.115)], 12, m_steel()))
        o[-1].location = (sx * 0.65, 0, 0)
    return o, 'Precast concrete wheel stop, 1.8 m, chamfered top, two yellow reflective strips and two anchor bolts.', {}


# --------------------------------------------------------------------------------------------------- column
def l_guard(name, h, arm=0.1, t=0.018, ribs=9, mat=None):
    """A ribbed L-profile rubber corner guard standing up the corner (the corner at the origin, the arms along +X and +Y)."""
    o = []
    prof = [(0, 0), (arm, 0), (arm, t), (t, t), (t, arm), (0, arm)]
    rings = [[(x, y, z) for x, y in prof] for z in (0.0, h)]
    o.append(loft(name, rings, mat, cap_start=True, cap_end=True, smooth=False))
    for k in range(ribs):   # raised ribs across both arms
        z = 0.06 + k * (h - 0.12) / max(1, ribs - 1)
        o.append(rbox('rib', (arm - 0.01, 0.006, 0.02), (arm / 2 + 0.005, t + 0.003, z), mat, bev=0.002, uv=None))
        o.append(rbox('rib', (0.006, arm - 0.01, 0.02), (t + 0.003, arm / 2 + 0.005, z), mat, bev=0.002, uv=None))
    return o


def b_column():
    haz = pbr('hazard', maps=hazard_maps(), rough=0.5)
    grey = pbr('conduit_grey', color=(0.55, 0.57, 0.6), metal=0.7, rough=0.35)
    sign_w = pbr('sign_white', color=(0.94, 0.94, 0.95), rough=0.3)
    sign_b = pbr('sign_blue', color=(0.05, 0.2, 0.55), rough=0.35)
    lamp = pbr('led_white', color=(1, 1, 1), emit=(1, .97, .9), emit_strength=8)
    H, W = 3.6, 0.6
    o = [rbox('column', (W, W, H - 0.12), (0, 0, 0.12 + (H - 0.12) / 2), m_concrete(), bev=0.025, segs=1, uv=1.0)]
    # a chamfered concrete plinth it stands on, and a capital band where it meets the slab
    o.append(loft('plinth', [[(-.36, -.36, 0), (.36, -.36, 0), (.36, .36, 0), (-.36, .36, 0)],
                             [(-.36, -.36, .08), (.36, -.36, .08), (.36, .36, .08), (-.36, .36, .08)],
                             [(-.32, -.32, .12), (.32, -.32, .12), (.32, .32, .12), (-.32, .32, .12)]], m_concrete(), cap_end=True, smooth=False, uv=0.5))
    o.append(rbox('capital', (W + 0.06, W + 0.06, 0.18), (0, 0, H - 0.09), m_concrete(), bev=0.02, segs=1, uv=0.8))
    o.append(rbox('wrap', (W + 0.012, W + 0.012, 1.05), (0, 0, 0.12 + 0.525), haz, bev=0.026, segs=1, uv=0.6))
    # ribbed rubber corner guards at bumper height, one on each corner
    for k, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        parts = l_guard('guard', 0.9, mat=m_rubber())
        for p in parts:
            p.rotation_euler = (0, 0, math.atan2(sy, sx) + math.pi - math.pi / 4)
            p.location = (sx * (W / 2 + 0.008), sy * (W / 2 + 0.008), 0.2)
            bpy.context.view_layer.update(); apply_xform(p)
        o += parts
    # a conduit up one face from a junction box at sensor height to the slab, with saddle clips
    o.append(rbox('jbox', (0.12, 0.06, 0.12), (0.12, -W / 2 - 0.03, 1.45), grey, bev=0.008, uv=None))
    o.append(tube('conduit', [(0.12, -W / 2 - 0.025, 1.51), (0.12, -W / 2 - 0.025, H)], 0.012, grey, res=2))
    for z in (1.9, 2.5, 3.1):
        o.append(rbox('clip', (0.05, 0.012, 0.025), (0.12, -W / 2 - 0.008, z), grey, bev=0.003, uv=None))
    # a level sign (white plate, blue band) on the other face, and a small LED wall light over it
    o.append(rbox('sign', (0.012, 0.36, 0.48), (W / 2 + 0.008, 0, 2.15), sign_w, bev=0.006, uv=None))
    o.append(rbox('band', (0.014, 0.36, 0.12), (W / 2 + 0.009, 0, 2.33), sign_b, bev=0.004, uv=None))
    cu = bpy.data.curves.new('lvl', 'FONT'); cu.body = 'P1'; cu.size = 0.2; cu.extrude = 0.002; cu.align_x = 'CENTER'
    cu.materials.append(sign_b); t = link(bpy.data.objects.new('lvl', cu)); t.rotation_euler = (math.pi / 2, 0, math.pi / 2)
    t.location = (W / 2 + 0.016, 0, 1.99); t = apply_mods(t); apply_xform(t); o.append(t)
    o.append(rbox('lamp_body', (0.06, 0.22, 0.05), (W / 2 + 0.03, 0, 2.62), grey, bev=0.01, uv=None))
    o.append(rbox('lamp_lens', (0.05, 0.2, 0.006), (W / 2 + 0.03, 0, 2.594), lamp, bev=0.002, uv=None))
    return o, ('Square concrete garage column, 0.6 m, on a chamfered plinth with a capital band at the slab: a worn yellow and black '
               'hazard wrap, ribbed L-profile rubber corner guards, a conduit with saddle clips up to a junction box, a P1 level sign '
               'and a small LED wall light.'), {}


# --------------------------------------------------------------------------------------------------- pegboard
def b_peg():
    Z0 = 0.95
    board = pbr('pegboard', maps=peg_maps(), metal=0.6, rough=0.45)
    tool_red = pbr('tool_red', color=(0.6, 0.04, 0.05), rough=0.35)
    tool_yel = pbr('tool_yellow', color=(0.9, 0.65, 0.05), rough=0.35)
    chrome = pbr('chrome', color=(0.85, 0.86, 0.88), metal=1, rough=0.12)
    W, H = 2.4, 1.2
    o = [rbox('board', (W, 0.012, H), (0, 0, Z0 + H / 2), board, bev=0.002, uv=0.254)]
    for sz in (-1, 1):
        o.append(rbox('frame_h', (W + 0.04, 0.03, 0.03), (0, -0.005, Z0 + H / 2 + sz * (H / 2 + 0.005)), m_steel(), bev=0.004, uv=0.5))
    for sx in (-1, 1):
        o.append(rbox('frame_v', (0.03, 0.03, H + 0.04), (sx * (W / 2 + 0.005), -0.005, Z0 + H / 2), m_steel(), bev=0.004, uv=0.5))
    y = -0.02
    # a row of combination wrenches, small to big
    for i in range(8):
        L = 0.14 + i * 0.022
        cx, top = -1.05 + i * 0.065, Z0 + 1.05
        o.append(rbox('wshaft', (0.012, 0.006, L), (cx, y, top - L / 2), chrome, bev=0.002, uv=None))
        ring = lathe('wring', [(0.008 + i * .0008, -0.004), (0.014 + i * .001, -0.004), (0.014 + i * .001, 0.004), (0.008 + i * .0008, 0.004)], 16, chrome)
        ring.rotation_euler = (math.pi / 2, 0, 0); ring.location = (cx, y, top); o.append(ring)
        o.append(rbox('wjaw', (0.03 + i * .002, 0.006, 0.02), (cx, y, top - L), chrome, bev=0.002, uv=None))
    # hammer
    hm = lathe('handle', [(0, 0), (0.016, 0), (0.014, 0.3), (0, 0.3)], 12, tool_red); hm.location = (-0.35, y, Z0 + 0.6); o.append(hm)
    o.append(rbox('head', (0.12, 0.028, 0.03), (-0.35, y, Z0 + 0.92), m_black(), bev=0.006, uv=None))
    # screwdrivers
    for i in range(5):
        sd = lathe('sdriver', [(0, 0), (0.003, 0), (0.003, 0.12), (0.014, 0.125), (0.016, 0.2), (0.012, 0.23), (0, 0.235)], 12, tool_yel if i % 2 else tool_red)
        sd.location = (-0.12 + i * 0.05, y, Z0 + 0.62); o.append(sd)
    # pliers
    for i in range(3):
        cx = 0.25 + i * 0.09
        for s in (-1, 1):
            o.append(tube('pl', [(cx, y, Z0 + 0.95), (cx + s * 0.012, y, Z0 + 0.85), (cx + s * 0.03, y, Z0 + 0.7)], 0.007, tool_red, res=6))
        o.append(rbox('pjaw', (0.02, 0.008, 0.06), (cx, y, Z0 + 0.98), chrome, bev=0.003, uv=None))
    # a level
    o.append(rbox('level', (0.6, 0.025, 0.05), (0.75, y, Z0 + 0.25), tool_yel, bev=0.005, uv=None))
    o.append(rbox('vial', (0.05, 0.027, 0.018), (0.75, y - 0.002, Z0 + 0.25), pbr('vial', color=(0.5, 0.9, 0.3), transmission=0.5, rough=0.1), bev=0.003, uv=None))
    # a coiled yellow air hose on a hook
    pts = []
    for a in np.linspace(0, TAU * 4, 120):
        r = 0.16 + 0.004 * math.sin(a * 3)
        pts.append((0.95 + r * math.sin(a), y - 0.02 - a * 0.004, Z0 + 0.7 + r * math.cos(a)))
    o.append(tube('airhose', pts, 0.008, tool_yel, res=4, bevel_res=2))
    return o, ('Steel pegboard tool wall, 2.4 x 1.2 m in an aluminium frame: eight combination wrenches, a hammer, five '
               'screwdrivers, three pliers, a level and a coiled yellow air hose.'), {}, {'_keep_z': True}


# --------------------------------------------------------------------------------------------------- hose reel
def b_reel():
    Z0 = 1.1
    grey = pbr('reel_grey', color=(0.3, 0.32, 0.34), metal=0.5, rough=0.4)
    green = pbr('hose_green', color=(0.05, 0.25, 0.12), rough=0.5)
    o = [rbox('plate', (0.4, 0.02, 0.4), (0, 0, Z0), grey, bev=0.01, uv=None)]
    def disc(name, prof, y):
        d = lathe(name, prof, 48, grey)
        d.rotation_euler = (-math.pi / 2, 0, 0); d.location = (0, y, Z0); bpy.context.view_layer.update(); apply_xform(d)
        return d
    o.append(disc('back_flange', [(0, 0), (0.19, 0), (0.19, 0.01), (0, 0.01)], -0.04))
    o.append(disc('hub', [(0, 0), (0.1, 0), (0.1, 0.16), (0, 0.16)], -0.04))
    o.append(disc('front_ring', [(0.15, 0), (0.19, 0), (0.19, 0.01), (0.15, 0.01)], -0.2))
    for k in range(4):   # spokes from the front ring to the hub, and a crank handle
        a = TAU * k / 4 + 0.4
        o.append(tube('spoke', [(0.02 * math.cos(a), -0.205, Z0 + 0.02 * math.sin(a)), (0.16 * math.cos(a), -0.205, Z0 + 0.16 * math.sin(a))], 0.008, grey, res=4))
    o.append(tube('crank', [(0.16, -0.205, Z0), (0.16, -0.26, Z0)], 0.01, m_black(), res=4))
    pts = []
    for a in np.linspace(0, TAU * 7, 210):
        r = 0.11 + 0.012 * (a / TAU) / 7 * 4
        pts.append((r * math.cos(a), -0.06 - (a / (TAU * 7)) * 0.12, Z0 + r * math.sin(a)))
    o.append(tube('coil', pts, 0.008, green, res=3, bevel_res=2))
    o.append(tube('drop', [(0.14, -0.12, Z0 - 0.06), (0.17, -0.14, Z0 - 0.35), (0.12, -0.14, Z0 - 0.6), (0.08, -0.12, Z0 - 0.7)], 0.008, green, res=6))
    nz = lathe('nozzle', [(0, 0), (0.018, 0), (0.02, 0.05), (0.014, 0.12), (0.008, 0.16), (0, 0.16)], 16, m_black())
    nz.rotation_euler = (math.pi, 0, 0); nz.location = (0.08, -0.12, Z0 - 0.7); o.append(nz)
    return o, 'Wall-mounted retractable hose reel: grey back plate and drum, a coiled green hose and a black spray nozzle hanging from it.', {}, {'_keep_z': True}


# --------------------------------------------------------------------------------------------------- workbench run
def b_bench():
    char = pbr('charcoal_gloss', color=(0.08, 0.085, 0.095), rough=0.22, coat=0.6)
    top = pbr('stainless_top', asset='Metal049A', size=512, tint=(0.7, 0.71, 0.73), mix=0.4, metal=1, rough=0.3)
    slat = pbr('slatwall', color=(0.86, 0.87, 0.88), rough=0.4)
    W, D, H = 2.4, 0.62, 0.92
    o = [rbox('plinth', (W - 0.04, D - 0.08, 0.1), (0, 0.04, 0.05), m_black(), bev=0.004, uv=None)]
    n = 3
    cw = W / n
    for i in range(n):
        cx = -W / 2 + cw * (i + 0.5)
        o.append(rbox('carcass', (cw - 0.004, D - 0.04, H - 0.14), (cx, 0.02, 0.1 + (H - 0.14) / 2), char, bev=0.003, uv=None))
        if i == 1:   # the middle one: four drawers
            for k in range(4):
                h = (H - 0.16) / 4
                z = 0.1 + h * k
                o.append(shaker('df', cw - 0.012, h - 0.006, 0.02, (cx, -D / 2 + 0.01, z + h / 2), mat=char, slab=True))
                o.append(bar_pull('dpull', 0.3, (cx, -D / 2, z + h - 0.05), m_steel(), axis='X'))
        else:        # doors
            o.append(shaker('door', cw - 0.012, H - 0.16, 0.02, (cx, -D / 2 + 0.01, 0.1 + (H - 0.16) / 2), mat=char, slab=True))
            o.append(bar_pull('pull', 0.32, (cx + (cw / 2 - 0.06) * (1 if i == 0 else -1), -D / 2, 0.1 + (H - 0.16) / 2), m_steel(), axis='Z'))
    o.append(rbox('top', (W + 0.02, D + 0.02, 0.04), (0, 0, H - 0.02), top, bev=0.006, uv=0.6))
    # slatwall backsplash with a few hooks
    for k in range(8):
        o.append(rbox('slat', (W, 0.02, 0.07), (0, D / 2 - 0.01, H + 0.04 + k * 0.08), slat, bev=0.004, uv=None))
    for k in range(5):
        o.append(tube('shook', [(-0.9 + k * 0.45, D / 2 - 0.02, H + 0.45), (-0.9 + k * 0.45, D / 2 - 0.1, H + 0.44), (-0.9 + k * 0.45, D / 2 - 0.12, H + 0.48)], 0.005, m_steel(), res=6))
    return o, ('Workshop run, 2.4 m: three charcoal gloss base cabinets (doors and a four-drawer bank) with stainless bar pulls, a '
               'brushed stainless worktop and a white slatwall backsplash with hooks.'), {}


# --------------------------------------------------------------------------------------------------- trench drain
def b_drain():
    o = [rbox('channel', (2.4, 0.16, 0.03), (0, 0, 0.0), m_black(), bev=0.003, uv=None)]
    o.append(rbox('frame', (2.42, 0.18, 0.012), (0, 0, 0.012), m_steel(), bev=0.003, uv=0.4))
    for k in range(60):   # slots across the grate
        x = -1.18 + k * 0.04
        o.append(rbox('bar', (0.022, 0.14, 0.012), (x, 0, 0.018), m_steel(), bev=0.002, uv=None))
    return o, 'Stainless trench drain, 2.4 m, a slotted grate over a dark channel, set flush in the wash-bay floor.', {}


# --------------------------------------------------------------------------------------------------- letters
def b_letters():
    Z0 = 1.9
    brass = pbr('brushed_brass', asset='Metal032', size=512, tint=(0.78, 0.6, 0.3), mix=0.9, metal=1, rough=0.3)
    cu = bpy.data.curves.new('sign', 'FONT')
    cu.body = 'EMPIRE'
    cu.size = 0.34
    cu.space_character = 1.25
    cu.extrude = 0.012
    cu.bevel_depth = 0.0025
    cu.bevel_resolution = 2
    cu.align_x = 'CENTER'
    cu.materials.append(brass)
    ob = link(bpy.data.objects.new('letters', cu))
    ob.rotation_euler = (math.pi / 2, 0, 0)
    ob.location = (0, -0.03, Z0)
    ob = apply_mods(ob)
    apply_xform(ob)
    o = [ob]
    bb = np.array([Vector(c) for c in ob.bound_box])
    for x in np.linspace(bb[:, 0].min() + 0.05, bb[:, 0].max() - 0.05, 6):   # stand-off pins into the wall
        pin = lathe('pin', [(0, 0), (0.004, 0), (0.004, 0.03), (0, 0.03)], 8, brass)
        pin.rotation_euler = (-math.pi / 2, 0, 0); pin.location = (x, -0.001, Z0 + 0.12); o.append(pin)
    return o, 'Brushed-brass EMPIRE letters on stand-off pins, for the garage lobby wall.', {}, {'_keep_z': True}


run({'garage_door_sectional': b_door, 'ev_charger': b_ev, 'tool_chest': b_chest, 'tyre_rack': b_rack, 'wheel_stop': b_stop,
     'garage_column': b_column, 'garage_portal': b_portal, 'bollard_steel': b_bollard, 'led_batten': b_batten, 'pegboard_tools': b_peg, 'hose_reel': b_reel, 'workbench_run': b_bench, 'trench_drain': b_drain,
     'empire_letters': b_letters})
