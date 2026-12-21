# Kitchenware and food for cooking you can see (owner, 2026-12-21: "Making a meal i should actually see characters getting what they
# need to cook, pans etc, doing the animations like prepping depending on the food and putting food, cooking it and actually putting
# it on a plate… what doesnt get ate i can put in the fridge and i should actually see him put it in the fridge"; "When you grocery
# shop the items go to your fridge").
# Same conventions as the other fixture scripts: metres, Z up, front facing -Y, bottom centred at the origin; GLB + LOD + catalog
# entry + preview via common.finish. Our own designs; the only outside material is CC0 photo texture (ambientCG) where named.
#   blender -b -t 2 --python tools/interiors/kitchenware.py -- all      (or a list of names)
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from common import *  # noqa


# ------------------------------------------------------------------------------------------------------------- materials
def steel(name='kw_steel', rough=0.22, color=None):
    # brushed stainless reads as steel, not a white mirror, on the game's bright counters
    if color is None: color = (0.18, 0.18, 0.19) if name == 'kw_dark' else (0.6, 0.6, 0.62)
    return pbr(name, color=color, rough=max(rough, 0.3), metal=0.9, rough_tex=False)


def ceramic(name='kw_ceramic', color=(0.93, 0.92, 0.89)):
    return pbr(name, color=color, rough=0.12, rough_tex=False, coat=0.6)


def nonstick():
    def col(u, v):
        n = noise2(u, v, 40, 3, 3)
        return np.stack([0.05 + n * 0.02] * 3, -1) + np.array([0.0, 0.0, 0.004])
    def rgh(u, v):
        r = 0.42 + (noise2(u, v, 90, 5, 2) - 0.5) * 0.12
        return np.stack([r] * 3, -1)
    return pbr('kw_nonstick', maps={'Color': gen_map('nonstick_c', 512, col), 'Roughness': gen_map('nonstick_r', 512, rgh, 'Non-Color')}, rough=0.45)


def wood(name='kw_wood', tint=None):
    return pbr(name, asset='Wood051', size=512, tint=tint, mix=0.35 if tint else 1.0, normal=0.5, rough=0.6)


def glass(name='kw_glass'):
    return pbr(name, color=(0.92, 0.95, 0.96), rough=0.04, rough_tex=False, transmission=1.0, alpha=0.35, ior=1.5)


def food_mat(name, base, speck=None, rough=0.55, scale=30, seed=1, sheen=0.0, coat=0.0, stripes=None, gain=1.0, bump=3.0):
    """Food: a base colour with organic variation, optional specks (pepper, herbs) and stripes (grill marks)."""
    b = np.array(base, np.float32)
    def col(u, v):
        n = noise2(u, v, scale, seed, 4)
        out = b[None, None, :] * (0.82 + n[..., None] * 0.36 * gain)
        if speck is not None:
            s = noise2(u, v, scale * 6, seed + 7, 1)
            m = (s > 0.82)[..., None]
            out = np.where(m, np.array(speck, np.float32)[None, None, :], out)
        if stripes is not None:
            k = (np.sin((u + v) * TAU * stripes[0]) > 0.8)[..., None]
            out = np.where(k, out * 0.22, out)
        return out
    def rgh(u, v):
        r = rough + (noise2(u, v, scale * 2, seed + 3, 2) - 0.5) * 0.2
        return np.stack([r] * 3, -1)
    def nrm(u, v):
        return height_to_normal(noise2(u, v, scale * 2, seed + 11, 3), bump)
    return pbr(name, maps={'Color': gen_map(name + '_c', 512, col), 'Roughness': gen_map(name + '_r', 256, rgh, 'Non-Color'),
                           'NormalGL': gen_map(name + '_n', 512, nrm, 'Non-Color')}, rough=rough, sheen=sheen, coat=coat)


def bumpy(ob, amt=0.002, scale=40.0, seed=0):
    """Organic unevenness: push each vertex along its normal by a smooth noise (food is never perfectly round)."""
    rng = np.random.default_rng(seed)
    ph = rng.uniform(0, TAU, 6)
    me = ob.data
    for v in me.vertices:
        p = v.co
        d = (math.sin(p.x * scale + ph[0]) * math.sin(p.y * scale * 1.1 + ph[1]) + math.sin(p.z * scale * 0.9 + ph[2]) * 0.6
             + math.sin((p.x + p.y) * scale * 2.3 + ph[3]) * 0.3)
        v.co = p + v.normal * (d * amt)
    me.update()
    return ob


# --------------------------------------------------------------------------------------------------------------- cookware
def pan_body(name, r_out, h, wall=0.003, base_r=None, inside=None, outside=None, lip=0.004, segs=72):
    """A pan or pot by lathe: the outside from the base up over a rolled rim, the inside (its own finish) back down."""
    base_r = base_r or r_out * 0.78
    o = []
    prof_out = [(0.0, 0.0), (base_r * 0.6, 0.0), (base_r * 0.97, 0.0005), (base_r, 0.003)]
    for i in range(1, 9):
        t = i / 8
        r = base_r + (r_out - base_r) * (t ** 0.75)
        prof_out.append((r, 0.003 + (h - 0.003) * t))
    prof_out += [(r_out + lip * 0.6, h + lip * 0.15), (r_out + lip * 0.5, h + lip * 0.7), (r_out + lip * 0.1, h + lip * 0.9)]
    o.append(lathe(name + '_out', prof_out, segs, outside))
    prof_in = [(r_out - wall * 0.2, h + lip * 0.85), (r_out - wall, h)]
    for i in range(8, 0, -1):
        t = i / 8
        r = base_r - wall + (r_out - base_r) * (t ** 0.75)
        prof_in.append((r, wall + (h - wall) * t))
    prof_in += [(base_r - wall * 1.6, wall * 1.2), (base_r * 0.6, wall), (0.0, wall)]
    o.append(lathe(name + '_in', prof_in, segs, inside or outside))
    return o


def b_skillet():
    st, ns = steel(), nonstick()
    R, H = 0.14, 0.048
    o = pan_body('skillet', R, H, inside=ns, outside=pbr('kw_anodized', color=(0.09, 0.09, 0.1), rough=0.42, metal=0.55, rough_tex=False))
    # the long handle: a stainless strap that rises from the side, a thumb rest, a hanging loop; three rivets inside
    hp = [(0, -R - 0.002, H * 0.78), (0, -R - 0.05, H * 0.9), (0, -R - 0.12, H + 0.018), (0, -R - 0.2, H + 0.034), (0, -R - 0.235, H + 0.036)]
    prof = bpy.data.curves.new('hprof', 'CURVE'); prof.dimensions = '2D'
    sp = prof.splines.new('POLY'); pts = superellipse(0.011, 0.005, 4.0, 20)
    sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts): p.co = (q[0], q[1], 0, 1)
    sp.use_cyclic_u = True
    po = link(bpy.data.objects.new('hprof', prof))
    h = tube('handle', hp, mat=st, res=16, profile=po); o.append(h)
    o.append(lathe('loop', [(0.0072, -0.0026), (0.0088, -0.0018), (0.0092, 0), (0.0088, 0.0018), (0.0072, 0.0026), (0.0064, 0.0018), (0.0062, 0), (0.0064, -0.0018), (0.0072, -0.0026)], 24, steel('kw_dark', 0.5)))
    place(o[-1], (0, -R - 0.218, H + 0.0356))
    for i, (x, z) in enumerate([(-0.012, H * 0.72), (0.012, H * 0.72), (0, H * 0.86)]):
        rv = lathe(f'rivet{i}', [(0, 0.0032), (0.0028, 0.0026), (0.0036, 0.0)], 16, st)
        place(rv, (x, -R + 0.002, z), (math.pi / 2, 0, 0)); o.append(rv)
    return o, '28 cm stainless skillet: brushed outside, dark non-stick inside, rolled rim, riveted strap handle with a hanging loop.', \
        {'food': (0, 0, 0.008), 'grip': (0, -R - 0.17, H + 0.03)}


def b_saucepan():
    st = steel()
    R, H = 0.09, 0.105
    o = pan_body('sauce', R, H, base_r=R * 0.96, inside=steel('kw_steel_in', 0.16), outside=steel('kw_steel_brushed', 0.34))
    hp = [(0, -R - 0.002, H * 0.82), (0, -R - 0.06, H * 0.98), (0, -R - 0.15, H + 0.03), (0, -R - 0.19, H + 0.036)]
    o.append(tube('handle', hp, radius=0.0085, mat=st, res=14))
    return o, '18 cm stainless saucepan with a tubular handle.', {'food': (0, 0, 0.01), 'grip': (0, -R - 0.15, H + 0.03)}


def b_stockpot():
    st = steel()
    R, H = 0.135, 0.24
    o = pan_body('stock', R, H, base_r=R * 0.98, inside=steel('kw_steel_in', 0.16), outside=steel('kw_steel_brushed', 0.3))
    for s in (-1, 1):   # two cast loop handles
        o.append(tube(f'ear{s}', [(s * (R - 0.002), -0.03, H * 0.86), (s * (R + 0.03), -0.028, H * 0.9), (s * (R + 0.034), 0, H * 0.9), (s * (R + 0.03), 0.028, H * 0.9), (s * (R - 0.002), 0.03, H * 0.86)], radius=0.006, mat=st, res=16))
    return o, '9-litre stockpot for big meals (8 servings): brushed steel, two loop handles.', {'food': (0, 0, 0.012)}


def b_lid():
    gl, st = glass(), steel()
    R = 0.14
    o = [lathe('glass', [(0, 0.03), (R * 0.4, 0.027), (R * 0.8, 0.016), (R - 0.006, 0.006), (R - 0.004, 0.004), (R * 0.8, 0.013), (R * 0.4, 0.024), (0, 0.027)], 64, gl)]
    o.append(lathe('band', [(R - 0.008, 0.0), (R + 0.002, 0.001), (R + 0.003, 0.006), (R - 0.007, 0.008)], 64, st))
    o.append(lathe('knob', [(0, 0.06), (0.018, 0.058), (0.024, 0.052), (0.02, 0.045), (0.01, 0.04), (0.012, 0.03), (0, 0.03)], 32, steel('kw_dark', 0.45)))
    return o, '28 cm tempered-glass lid with a steel band and a black knob; fits the skillet and the stockpot.', {}


def b_knife():
    st = steel('kw_blade', 0.18)
    hdl = pbr('kw_knife_handle', color=(0.03, 0.03, 0.035), rough=0.4, rough_tex=False)
    L, N, M = 0.2, 40, 6
    verts, faces = [], []
    def height(t):   # the chef's knife belly: tall at the heel, curving up to the point
        return 0.045 * (1 - t ** 3.2) * (1 - 0.15 * t) + 0.0008
    def thick(s):    # spine 2 mm, the edge ground thin
        return 0.002 * (1 - s) ** 1.6 + 0.00015
    for i in range(N + 1):
        t = i / N; x = -t * L; hh = height(t)
        for j in range(M + 1):
            s = j / M; z = -hh * s; th = thick(s)
            verts.append((x, -th / 2, z)); verts.append((x, th / 2, z))
    def vi(i, j, side): return (i * (M + 1) + j) * 2 + side
    for i in range(N):
        for j in range(M):
            faces.append((vi(i, j, 0), vi(i + 1, j, 0), vi(i + 1, j + 1, 0), vi(i, j + 1, 0)))
            faces.append((vi(i, j, 1), vi(i, j + 1, 1), vi(i + 1, j + 1, 1), vi(i + 1, j, 1)))
        faces.append((vi(i, 0, 0), vi(i, 0, 1), vi(i + 1, 0, 1), vi(i + 1, 0, 0)))
        faces.append((vi(i, M, 0), vi(i + 1, M, 0), vi(i + 1, M, 1), vi(i, M, 1)))
    faces.append(tuple(vi(0, j, 0) for j in range(M + 1)) + tuple(vi(0, j, 1) for j in range(M, -1, -1)))
    blade = mesh_obj('blade', verts, faces, st, smooth=True)
    place(blade, (0, 0, 0.045 + 0.012))
    o = [blade]
    # bolster, full-tang handle with three rivets
    o.append(sweep_se('bolster', 0.006, 0.004, [(0, -0.026), (0.0012, -0.024), (0.0012, 0.0), (0, 0.002)], 3.0, 24, st, cap_start=True, cap_end=True))
    place(o[-1], (0.004, 0, 0.045 + 0.012), (0, math.pi / 2, 0))
    o.append(sweep_se('handle', 0.012, 0.0065, [(0.0, 0.0, 1, 1), (0.0, 0.06, 1.05, 1.05), (0.0, 0.1, 1.1, 1.08), (-0.003, 0.118, 0.9, 0.9), (-0.006, 0.12, 0.6, 0.6)], 2.6, 32, hdl, cap_start=True, cap_end=True))
    place(o[-1], (0.006, 0, 0.045 + 0.003), (0, math.pi / 2, 0))
    for k, x in enumerate((0.03, 0.065, 0.1)):
        for sd in (-1, 1):
            rv = lathe(f'rv{k}{sd}', [(0, 0.0006), (0.0026, 0.0004), (0.003, 0)], 12, st)
            place(rv, (x, sd * 0.0066, 0.045 + 0.003), (sd * -math.pi / 2, 0, 0)); o.append(rv)
    return o, "20 cm chef's knife: curved belly, ground edge, steel bolster, black full-tang handle with three rivets (lies on its side).", \
        {'grip': (0.07, 0, 0.05)}


def b_board():
    wd = wood('kw_board', tint=(0.62, 0.42, 0.24))
    W, D, T = 0.42, 0.28, 0.024
    o = [softbox('board', (W, D, T), 0.02, (0.03, 0.03, 0.006), wd, loc=(0, 0, T / 2), uv=0.4, k=3)]
    # the juice groove all round the top, and a hole to hang it by
    g = rrect_path(W - 0.05, D - 0.05, 0.03, z=T + 0.0005)
    o.append(poly_tube('groove', g, 0.0028, pbr('kw_board_dark', asset='Wood051', size=512, tint=(0.36, 0.22, 0.12), mix=0.5, rough=0.7), closed=True, sides=8))
    return o, 'End-grain style chopping board, 42 x 28 cm, rounded corners, juice groove.', {'work': (0, 0, T)}


def b_plate():
    c = ceramic()
    R = 0.135
    prof = [(0, 0.004), (0.08, 0.004), (0.095, 0.008), (0.112, 0.016), (R, 0.021), (R + 0.002, 0.0195), (0.112, 0.013), (0.094, 0.005), (0.07, 0.0), (0.066, 0.0), (0.062, 0.002), (0, 0.002)]
    return [lathe('plate', prof, 64, c)], '27 cm dinner plate, white glaze, wide rim.', {'food': (0, 0, 0.005)}


def b_bowl():
    c = ceramic('kw_ceramic_bowl', (0.84, 0.86, 0.85))
    prof = [(0, 0.006), (0.04, 0.007), (0.06, 0.018), (0.072, 0.04), (0.078, 0.062), (0.081, 0.064), (0.083, 0.062), (0.078, 0.038),
            (0.064, 0.012), (0.042, 0.002), (0.036, 0.0), (0.032, 0.002), (0, 0.003)]
    return [lathe('bowl', prof, 56, c)], '16 cm cereal / pasta bowl, pale celadon glaze.', {'food': (0, 0, 0.01)}


def b_serving():
    c = ceramic('kw_serving', (0.86, 0.33, 0.2))
    a, b = 0.17, 0.12
    o = [sweep_se('dish_out', a, b, [(-0.02, 0.0), (-0.004, 0.004), (0.0, 0.02), (0.004, 0.065), (0.008, 0.07)], 4.0, 64, c, cap_start=True)]
    o.append(sweep_se('dish_in', a, b, [(0.002, 0.07), (-0.006, 0.064), (-0.012, 0.018), (-0.03, 0.01), (-0.06, 0.009)], 4.0, 64, c, cap_end=True))
    for s in (-1, 1):
        o.append(softbox(f'ear{s}', (0.045, 0.06, 0.012), 0.008, (0.01, 0.01, 0.004), c, loc=(s * (a + 0.02), 0, 0.058), uv=None, k=2))
    return o, 'Oval ceramic baking dish, terracotta glaze, side handles: the family-size serving (4-8).', {'food': (0, 0, 0.012)}


def b_container():
    gl = glass('kw_box_glass')
    lid = pbr('kw_box_lid', color=(0.16, 0.4, 0.55), rough=0.35, rough_tex=False)
    a, b = 0.095, 0.07
    o = [sweep_se('box', a, b, [(-0.012, 0.0), (-0.002, 0.004), (0.0, 0.012), (0.002, 0.06), (0.0, 0.062), (-0.003, 0.06), (-0.005, 0.012), (-0.014, 0.003)], 5.0, 48, gl, cap_start=True, cap_end=True)]
    o.append(sweep_se('lid', a, b, [(0.003, 0.058), (0.005, 0.066), (0.004, 0.072), (0.0, 0.075), (-0.02, 0.076)], 5.0, 48, lid, cap_end=True))
    for i in range(4):   # the four snap clips
        x, y = [(0, -b - 0.004), (0, b + 0.004), (-a - 0.004, 0), (a + 0.004, 0)][i]
        cl = rbox(f'clip{i}', (0.03 if i < 2 else 0.006, 0.006 if i < 2 else 0.03, 0.018), (x, y, 0.062), lid, bev=0.002, uv=None)
        o.append(cl)
    return o, 'Glass leftovers container with a blue snap-clip lid (what doesn\'t get eaten goes in the fridge in these).', {}


def b_spoon():
    wd = wood('kw_spoon', tint=(0.78, 0.6, 0.38))
    o = [sweep_se('bowl', 0.026, 0.018, [(-0.02, 0.0), (-0.006, 0.002), (0.0, 0.006), (-0.003, 0.008), (-0.012, 0.006)], 2.2, 32, wd, cap_start=True, cap_end=True)]
    o.append(tube('stem', [(0, 0.03, 0.006), (0, 0.12, 0.012), (0, 0.28, 0.016)], radius=0.0055, mat=wd, res=10, taper=None))
    return o, '30 cm wooden spoon.', {'grip': (0, 0.22, 0.015)}


def b_spatula():
    st, hd = steel(), pbr('kw_knife_handle', color=(0.03, 0.03, 0.035), rough=0.4, rough_tex=False)
    o = [rbox('blade', (0.075, 0.1, 0.0016), (0, 0.05, 0.002), st, bev=0.0006, uv=None)]
    for i in range(5):
        cut = rbox(f'slot{i}', (0.006, 0.06, 0.01), (-0.024 + i * 0.012, 0.055, 0.002), None, bev=0.0, uv=None)
        o[0] = boolean(o[0], cut)
    o.append(tube('neck', [(0, 0.0, 0.002), (0, -0.03, 0.014), (0, -0.06, 0.02)], radius=0.003, mat=st, res=10))
    o.append(tube('handle', [(0, -0.06, 0.02), (0, -0.2, 0.03)], radius=0.009, mat=hd, res=6))
    return o, 'Slotted steel turner with a black handle.', {'grip': (0, -0.15, 0.028)}


# ------------------------------------------------------------------------------------------------------------------- food
def b_tomato():
    m = food_mat('kw_tomato', (0.78, 0.09, 0.05), rough=0.22, scale=8, seed=2, coat=0.5, gain=0.5, bump=0.4)
    prof = [(0, 0.0)] + [(0.036 * math.sin(math.pi * t) * (1 + 0.08 * math.sin(math.pi * t)), 0.06 * (0.5 - 0.5 * math.cos(math.pi * t))) for t in [i / 24 for i in range(1, 24)]] + [(0, 0.06)]
    t = lathe('tomato', prof, 64, m)
    for v in t.data.vertices:   # the soft lobes round its shoulders
        a = math.atan2(v.co.y, v.co.x); k = 1 + 0.025 * math.cos(a * 5) * math.sin(math.pi * min(1, v.co.z / 0.06)); v.co.x *= k; v.co.y *= k
    o = [t]
    gr = food_mat('kw_stem', (0.2, 0.45, 0.12), rough=0.6, scale=20, seed=4)
    for i in range(5):   # the green calyx
        a = TAU * i / 5
        o.append(tube(f'sepal{i}', [(0, 0, 0.06), (math.cos(a) * 0.012, math.sin(a) * 0.012, 0.061), (math.cos(a) * 0.022, math.sin(a) * 0.022, 0.058)], radius=0.0022, mat=gr, res=6, taper=None))
    o.append(tube('stem', [(0, 0, 0.059), (0.002, 0, 0.068)], radius=0.0018, mat=gr, res=4))
    return o, 'A ripe tomato with its green calyx.', {}


def b_onion():
    m = food_mat('kw_onion', (0.72, 0.42, 0.2), rough=0.4, scale=6, seed=5, gain=0.7)
    prof = [(0, 0.0), (0.008, 0.001)] + [(0.04 * math.sin(math.pi * t) ** 0.8, 0.075 * t) for t in [i / 14 for i in range(1, 13)]] + [(0.004, 0.072), (0.0015, 0.085), (0, 0.086)]
    o = [bumpy(lathe('onion', prof, 28, m), 0.0015, 30, 1)]
    return o, 'A yellow onion, papery skin, tapered top.', {}


def b_pepper():
    m = food_mat('kw_pepper', (0.12, 0.5, 0.1), rough=0.16, scale=6, seed=8, coat=0.7, gain=0.5, bump=0.4)
    prof = [(0.0, 0.0)] + [(0.04 * (0.7 + 0.3 * math.sin(math.pi * t)), 0.08 * t) for t in [i / 10 for i in range(1, 10)]] + [(0.03, 0.084), (0.01, 0.086), (0, 0.086)]
    p = lathe('pepper', prof, 36, m)
    for v in p.data.vertices:   # four lobes
        a = math.atan2(v.co.y, v.co.x); k = 1 + 0.12 * math.cos(a * 4) * min(1, v.co.z / 0.03); v.co.x *= k; v.co.y *= k
    st = food_mat('kw_stem', (0.2, 0.45, 0.12), rough=0.6, scale=20, seed=4)
    return [p, tube('stem', [(0, 0, 0.084), (0.002, 0.001, 0.096), (0.008, 0.002, 0.103)], radius=0.004, mat=st, res=6)], 'A green bell pepper, four lobes.', {}


def b_carrot():
    m = food_mat('kw_carrot', (0.92, 0.42, 0.06), rough=0.45, scale=10, seed=9, gain=0.6, stripes=(60,))
    prof = [(0, 0.0), (0.002, 0.004)] + [(0.004 + 0.012 * t ** 0.7, 0.18 * t) for t in [i / 12 for i in range(1, 13)]] + [(0.008, 0.183), (0, 0.184)]
    c = bumpy(lathe('carrot', prof, 18, m), 0.0008, 60, 2)
    place(c, (0, 0, 0.016), (math.pi / 2, 0, 0))
    return [c], 'A carrot, lying down.', {}


def b_steak_raw():
    meat = food_mat('kw_meat', (0.62, 0.08, 0.1), speck=(0.95, 0.88, 0.85), rough=0.3, scale=16, seed=12, coat=0.4, gain=0.8)
    fat = food_mat('kw_fat', (0.96, 0.9, 0.84), rough=0.4, scale=20, seed=13)
    a, b = 0.1, 0.07
    o = [bumpy(sweep_se('steak', a, b, [(-0.012, 0.0), (-0.002, 0.004), (0.0, 0.012), (-0.002, 0.02), (-0.014, 0.024)], 2.3, 48, meat, cap_start=True, cap_end=True), 0.0015, 50, 3)]
    o.append(bumpy(sweep_se('fatcap', 0.016, 0.06, [(-0.004, 0.0), (0.0, 0.005), (0.0, 0.019), (-0.004, 0.023)], 2.0, 24, fat, cy=0.0, cx=-a + 0.006, cap_start=True, cap_end=True), 0.001, 60, 4))
    return o, 'Raw ribeye with its fat cap, marbled.', {}


def b_chicken_raw():
    meat = food_mat('kw_chicken', (0.95, 0.72, 0.66), rough=0.25, scale=12, seed=14, coat=0.5, gain=0.5)
    tray = pbr('kw_tray', color=(0.94, 0.94, 0.92), rough=0.7, rough_tex=False)
    film = glass('kw_film')
    o = [softbox('tray', (0.24, 0.17, 0.025), 0.02, (0.02, 0.02, 0.006), tray, loc=(0, 0, 0.0125), uv=None, k=2)]
    for i, (x, r) in enumerate([(-0.045, 0.3), (0.05, -0.25)]):
        br = bumpy(sweep_se(f'breast{i}', 0.045, 0.07, [(-0.012, 0.0), (0.0, 0.008), (-0.006, 0.026), (-0.03, 0.032)], 2.0, 40, meat, cap_start=True, cap_end=True), 0.002, 40, 5 + i)
        place(br, (x, 0, 0.02), (0, 0, r)); o.append(br)
    o.append(softbox('film', (0.235, 0.165, 0.004), 0.018, (0.02, 0.02, 0.002), film, loc=(0, 0, 0.056), uv=None, k=2))
    return o, 'Two raw chicken breasts on a foam tray under film, from the store.', {}


def b_eggs():
    carton = pbr('kw_carton', color=(0.62, 0.6, 0.55), rough=0.9, rough_tex=False)
    shell = food_mat('kw_egg', (0.86, 0.68, 0.52), rough=0.5, scale=10, seed=16, gain=0.3)
    o = [softbox('carton', (0.3, 0.11, 0.03), 0.01, (0.02, 0.02, 0.008), carton, loc=(0, 0, 0.015), uv=None, k=2)]
    for i in range(6):
        for j in range(2):
            cup = lathe(f'cup{i}{j}', [(0.021, 0.031), (0.024, 0.032), (0.02, 0.022), (0.012, 0.012), (0, 0.011)], 16, carton)
            place(cup, (-0.125 + i * 0.05, -0.027 + j * 0.054, 0.0)); o.append(cup)
    egg = [(0, 0.0)] + [(0.022 * math.sin(math.pi * t) * (1 - 0.12 * t), 0.058 * (0.5 - 0.5 * math.cos(math.pi * t))) for t in [i / 12 for i in range(1, 12)]] + [(0, 0.058)]
    for i in range(6):
        for j in range(2):
            e = lathe(f'egg{i}{j}', egg, 20, shell)
            place(e, (-0.125 + i * 0.05, -0.027 + j * 0.054, 0.013)); o.append(e)
    return o, 'A dozen brown eggs in an open card carton.', {}


def pasta_strands(n, R, z0, seed, mat, nest=True):
    rnd = random.Random(seed); o = []
    for k in range(n):
        a0 = rnd.uniform(0, TAU); r0 = rnd.uniform(0.2, 1) * R; pts = []
        for s in range(10):
            a = a0 + s * rnd.uniform(0.5, 0.9); r = min(R, r0 * rnd.uniform(0.7, 1.15)); r0 = r
            pts.append((math.cos(a) * r, math.sin(a) * r, z0 + rnd.uniform(0, 0.016) * (1 - (r / R) ** 2 * 0.6)))
        o.append(tube(f'p{seed}_{k}', pts, radius=0.0011, mat=mat, res=3, bevel_res=0))
    return o


def b_plate_pasta():
    o, _, _ = b_plate()
    noodle = food_mat('kw_pasta', (0.93, 0.78, 0.42), rough=0.35, scale=20, seed=21, gain=0.3)
    sauce = food_mat('kw_sauce', (0.62, 0.1, 0.04), speck=(0.2, 0.32, 0.1), rough=0.2, scale=14, seed=22, coat=0.6)
    o += pasta_strands(60, 0.07, 0.006, 3, noodle)
    o.append(bumpy(lathe('sauce', [(0, 0.03), (0.02, 0.028), (0.04, 0.022), (0.05, 0.014), (0.045, 0.012), (0, 0.016)], 32, sauce), 0.002, 60, 7))
    basil = food_mat('kw_basil', (0.15, 0.42, 0.1), rough=0.3, scale=20, seed=23)
    for i in range(3):
        a = TAU * i / 3
        lf = sweep_se(f'leaf{i}', 0.006, 0.012, [(0.0, 0.0), (-0.0055, 0.0008)], 2.0, 16, basil, cap_start=True, cap_end=True)
        place(lf, (math.cos(a) * 0.012, math.sin(a) * 0.012, 0.031), (0.2, 0, a)); o.append(lf)
    return o, 'A plate of spaghetti with tomato sauce and basil.', {}


def b_plate_steak():
    o, _, _ = b_plate()
    crust = food_mat('kw_seared', (0.42, 0.2, 0.1), rough=0.4, scale=14, seed=31, stripes=(5,), gain=0.9, coat=0.3)
    st = bumpy(sweep_se('steak', 0.07, 0.05, [(-0.01, 0.0), (0.0, 0.006), (-0.002, 0.016), (-0.012, 0.02)], 2.3, 40, crust, cap_start=True, cap_end=True), 0.0012, 50, 8)
    place(st, (-0.02, 0.01, 0.005)); o.append(st)
    potato = food_mat('kw_mash', (0.94, 0.86, 0.6), rough=0.6, scale=20, seed=32, gain=0.4)
    o.append(bumpy(lathe('mash', [(0, 0.04), (0.02, 0.036), (0.035, 0.022), (0.042, 0.008), (0, 0.006)], 24, potato), 0.003, 40, 9)); place(o[-1], (0.06, -0.04, 0.0))
    green = food_mat('kw_bean', (0.2, 0.5, 0.15), rough=0.35, scale=20, seed=33)
    rnd = random.Random(4)
    for i in range(9):
        x, y = 0.045 + i * 0.006 + rnd.uniform(-0.004, 0.004), 0.06 + rnd.uniform(-0.01, 0.01); a = 1.2 + rnd.uniform(-0.25, 0.25)
        o.append(tube(f'bean{i}', [(x - 0.035 * math.cos(a), y - 0.035 * math.sin(a), 0.0075 + (i % 3) * 0.0035), (x, y, 0.009 + (i % 3) * 0.0035), (x + 0.035 * math.cos(a), y + 0.035 * math.sin(a), 0.0075 + (i % 3) * 0.0035)], radius=0.0032, mat=green, res=4))
    return o, 'Steak dinner: seared steak, mashed potatoes, green beans.', {}


def b_plate_stirfry():
    o, _, _ = b_plate()
    o += stirfry_pile(0.08, 0.006, 51)
    return o, 'A plate of chicken and vegetable stir-fry over rice.', {}


def stirfry_pile(R, z0, seed):
    rnd = random.Random(seed); o = []
    rice = food_mat('kw_rice', (0.95, 0.93, 0.86), speck=(0.82, 0.8, 0.72), rough=0.6, scale=90, seed=41, gain=0.25, bump=6.0)
    o.append(bumpy(lathe('rice', [(0, z0 + 0.026), (R * 0.4, z0 + 0.022), (R * 0.75, z0 + 0.012), (R * 0.85, z0), (0, z0)], 40, rice), 0.0012, 35, seed))
    chick = food_mat('kw_chick_cooked', (0.86, 0.66, 0.42), rough=0.4, scale=16, seed=42, gain=0.5)
    pep = food_mat('kw_pepper_red', (0.82, 0.12, 0.06), rough=0.18, scale=8, seed=43, coat=0.6, bump=0.5)
    brc = food_mat('kw_broccoli', (0.16, 0.42, 0.12), rough=0.6, scale=40, seed=44)
    car = food_mat('kw_carrot', (0.92, 0.42, 0.06), rough=0.45, scale=10, seed=9, gain=0.6, stripes=(60,))
    for i in range(26):
        kind = i % 4; a = rnd.uniform(0, TAU); r = rnd.uniform(0, R * 0.55); x, y = math.cos(a) * r, math.sin(a) * r
        z = z0 + 0.022 - (r / R) * 0.012
        if kind == 0:
            p = bumpy(softbox(f'ch{i}', (0.02, 0.014, 0.01), 0.004, (0.005, 0.005, 0.004), chick, uv=None, k=2), 0.001, 200, i)
        elif kind == 1:
            p = softbox(f'pp{i}', (0.026, 0.008, 0.004), 0.003, (0.004, 0.004, 0.003), pep, uv=None, k=2)
        elif kind == 2:
            p = bumpy(lathe(f'br{i}', [(0, 0.016), (0.007, 0.014), (0.009, 0.01), (0.004, 0.008), (0.003, 0.0), (0, 0.0)], 12, brc), 0.0012, 300, i)
        else:
            p = lathe(f'cr{i}', [(0, 0.003), (0.008, 0.003), (0.008, 0.0), (0, 0.0)], 14, car)
        place(p, (x, y, z), (rnd.uniform(-0.6, 0.6), rnd.uniform(-0.6, 0.6), rnd.uniform(0, TAU))); o.append(p)
    return o


def b_pan_stirfry():
    """What's in the skillet while it cooks (sits on the skillet's 'food' point); no rice in the pan."""
    o = stirfry_pile(0.1, 0.0, 61)
    bpy.data.objects.remove(o[0]); o = o[1:]
    oil = pbr('kw_oil', color=(0.5, 0.32, 0.08), rough=0.05, rough_tex=False, coat=1.0, alpha=0.6)
    o.append(lathe('oil', [(0, 0.001), (0.1, 0.001), (0.1, 0.0), (0, 0.0)], 48, oil))
    return o, 'Chicken and vegetables cooking in the pan (on the skillet).', {}


def b_pot_pasta():
    """Spaghetti in boiling water, for the stockpot's 'food' point."""
    water = pbr('kw_water', color=(0.8, 0.86, 0.84), rough=0.02, rough_tex=False, transmission=0.8, alpha=0.55, ior=1.33)
    noodle = food_mat('kw_pasta', (0.93, 0.78, 0.42), rough=0.35, scale=20, seed=21, gain=0.3)
    o = [lathe('water', [(0, 0.16), (0.12, 0.16), (0.12, 0.158), (0, 0.158)], 48, water)]
    o += pasta_strands(40, 0.11, 0.1, 9, noodle)
    return o, 'Spaghetti cooking in water (inside the stockpot).', {}


def b_board_chopped():
    """What's on the board after prep: diced pepper, sliced carrot, chopped onion, set on the board's 'work' point."""
    rnd = random.Random(71); o = []
    pep = food_mat('kw_pepper', (0.12, 0.5, 0.1), rough=0.12, scale=6, seed=8, coat=0.7, gain=0.5)
    car = food_mat('kw_carrot', (0.92, 0.42, 0.06), rough=0.45, scale=10, seed=9, gain=0.6, stripes=(60,))
    oni = food_mat('kw_onion_in', (0.95, 0.92, 0.82), rough=0.3, scale=14, seed=72, coat=0.3)
    for i in range(14):
        p = softbox(f'dp{i}', (0.012, 0.012, 0.004), 0.002, (0.003, 0.003, 0.002), pep, uv=None, k=2)
        place(p, (-0.09 + rnd.uniform(-0.03, 0.03), rnd.uniform(-0.04, 0.04), 0.002), (0, 0, rnd.uniform(0, TAU))); o.append(p)
    for i in range(9):
        p = lathe(f'cs{i}', [(0, 0.003), (0.009, 0.003), (0.009, 0.0), (0, 0.0)], 14, car)
        place(p, (0.0 + i * 0.011, -0.02 + rnd.uniform(-0.004, 0.004), 0.0), (rnd.uniform(-0.2, 0.2), 0, 0)); o.append(p)
    for i in range(12):
        p = softbox(f'on{i}', (0.01, 0.008, 0.004), 0.002, (0.003, 0.003, 0.002), oni, uv=None, k=2)
        place(p, (0.09 + rnd.uniform(-0.025, 0.025), 0.03 + rnd.uniform(-0.025, 0.025), 0.002), (0, 0, rnd.uniform(0, TAU))); o.append(p)
    return o, 'Chopped vegetables on the board: diced green pepper, carrot coins, chopped onion.', {}


def b_grocery_bag():
    paper = pbr('kw_paper', asset='Fabric061', size=512, tint=(0.62, 0.47, 0.3), mix=0.92, contrast=0.04, rough=0.9, normal=0.3)
    W, D, H = 0.3, 0.17, 0.33
    rings = []
    for k in range(12):
        z = H * k / 11
        rings.append(superellipse(W / 2, D / 2, 8.0, 48, 0, 0, z))
    bag = loft('bag', rings, paper, cap_start=True, smooth=False)
    uv_box(bag, 0.4)
    rng = np.random.default_rng(3)
    for v in bag.data.vertices:   # paper crinkles, the folded-over top
        n = math.sin(v.co.x * 61) * math.sin(v.co.z * 47) * 0.003 + rng.normal(0, 0.0008)
        v.co.x += n * (1 if v.co.x > 0 else -1); v.co.y += n * 0.6 * (1 if v.co.y > 0 else -1)
        if v.co.z > H * 0.95: v.co.x *= 1.02; v.co.y *= 1.04
    solidify(bag, 0.0015)
    o = [bag]
    o.append(sweep_se('cuff', W / 2 + 0.002, D / 2 + 0.002, [(0, H - 0.035), (0.003, H - 0.032), (0.003, H - 0.002), (0, H)], 8.0, 48, paper))
    # what sticks out of the top: a baguette, celery, a carton of milk
    bread = food_mat('kw_bread', (0.78, 0.5, 0.22), rough=0.7, scale=10, seed=81, gain=0.7)
    bg = sweep_se('baguette', 0.03, 0.028, [(-0.03, 0.0), (-0.01, 0.02), (0.0, 0.06), (0.0, 0.34), (-0.01, 0.38), (-0.028, 0.395)], 2.0, 20, bread, cap_start=True, cap_end=True)
    place(bg, (-0.07, 0.02, 0.08), (0.12, -0.18, 0)); o.append(bumpy(bg, 0.002, 30, 1))
    cel = food_mat('kw_celery', (0.55, 0.74, 0.35), rough=0.35, scale=12, seed=82, stripes=(40,))
    leaf = food_mat('kw_celery_leaf', (0.25, 0.55, 0.15), rough=0.5, scale=20, seed=83)
    for i in range(4):
        x = 0.04 + i * 0.012; o.append(tube(f'cel{i}', [(x, -0.03, 0.1), (x + 0.005, -0.03, 0.3), (x + 0.015, -0.035, 0.41)], radius=0.008, mat=cel, res=6))
        for j in range(3):
            a = j * 2.1 + i
            lf = sweep_se(f'cl{i}{j}', 0.01, 0.02, [(0.0, 0.0), (-0.009, 0.001)], 2.0, 12, leaf, cap_start=True, cap_end=True)
            place(lf, (x + 0.015 + math.cos(a) * 0.012, -0.035 + math.sin(a) * 0.012, 0.415), (0.6, 0.2, a)); o.append(lf)
    milk = pbr('kw_milk', color=(0.94, 0.95, 0.97), rough=0.3, rough_tex=False)
    o.append(rbox('milk', (0.07, 0.07, 0.24), (0.1, 0.04, 0.2), milk, bev=0.004, uv=None))
    o.append(rbox('milkcap', (0.025, 0.025, 0.012), (0.1, 0.04, 0.326), pbr('kw_cap_red', color=(0.75, 0.1, 0.1), rough=0.4, rough_tex=False), bev=0.003, uv=None))
    return o, 'A full paper grocery bag: a baguette, celery and a carton of milk sticking out of the top.', {'grip': (0, 0, H)}



# ------------------------------------------------------------------------------- more groceries, dishes and pans (round 2)
def b_potato():
    m = food_mat('kw_potato', (0.66, 0.5, 0.3), speck=(0.36, 0.25, 0.14), rough=0.75, scale=10, seed=91, gain=0.6, bump=1.2)
    a, b = 0.045, 0.032
    p = bumpy(sweep_se('potato', a, b, [(-0.03, 0.0), (-0.012, 0.006), (-0.004, 0.016), (0.0, 0.03), (-0.004, 0.044), (-0.012, 0.054), (-0.03, 0.06)], 2.0, 32, m, cap_start=True, cap_end=True), 0.003, 40, 2)
    return [p], 'A russet potato.', {}


def label_tex(name, base, band, text_rows):
    """A printed package: a base colour, a coloured band and a few dark 'text' bars (no real brand)."""
    b0, b1 = np.array(base, np.float32), np.array(band, np.float32)
    def col(u, v):
        out = np.broadcast_to(b0, u.shape + (3,)).copy()
        m = ((v > 0.38) & (v < 0.66))[..., None]
        out = np.where(m, b1[None, None, :], out)
        for (v0, v1, u0, u1, c) in text_rows:
            k = ((v > v0) & (v < v1) & (u > u0) & (u < u1))[..., None]
            out = np.where(k, np.array(c, np.float32)[None, None, :], out)
        return out * (0.94 + noise2(u, v, 60, 3, 2)[..., None] * 0.08)
    return pbr(name, maps={'Color': gen_map(name + '_c', 512, col)}, rough=0.45)


def b_pasta_box():
    m = label_tex('kw_pasta_label', (0.1, 0.22, 0.55), (0.95, 0.93, 0.88), [(0.44, 0.6, 0.15, 0.85, (0.08, 0.16, 0.42)), (0.75, 0.8, 0.2, 0.8, (0.96, 0.96, 0.96))])
    o = [rbox('box', (0.07, 0.045, 0.26), (0, 0, 0.13), m, bev=0.002, uv=0.26)]
    win = glass('kw_window')
    o.append(rbox('window', (0.04, 0.002, 0.08), (0, -0.0232, 0.13), win, bev=0.001, uv=None))
    noodle = food_mat('kw_pasta', (0.93, 0.78, 0.42), rough=0.35, scale=20, seed=21, gain=0.3)
    for i in range(7):
        o.append(rbox(f'stick{i}', (0.0018, 0.0018, 0.075), (-0.016 + i * 0.0052, -0.02, 0.13), noodle, bev=0.0006, uv=None))
    return o, 'A box of spaghetti with a clear window (4 servings).', {}


def b_rice_bag():
    m = label_tex('kw_rice_label', (0.95, 0.94, 0.9), (0.72, 0.15, 0.12), [(0.46, 0.58, 0.2, 0.8, (0.98, 0.9, 0.55)), (0.15, 0.2, 0.25, 0.75, (0.3, 0.3, 0.3))])
    rings = []
    for k in range(10):
        t = k / 9; z = 0.24 * t
        w = 0.085 * (1 - 0.25 * (t ** 3)); d = 0.05 * (1 - 0.6 * (t ** 2.5))
        rings.append(superellipse(w, d, 3.0, 40, 0, 0, z))
    bag = loft('bag', rings, m, cap_start=True, cap_end=True)
    uv_cyl(bag, 0.24)
    bumpy(bag, 0.002, 30, 5)
    return [bag], 'A 2 kg bag of long-grain rice (8 servings).', {}


def b_beans_bag():
    film = pbr('kw_beans_film', color=(0.85, 0.9, 0.86), rough=0.15, rough_tex=False, alpha=0.55, transmission=0.4)
    green = food_mat('kw_bean', (0.2, 0.5, 0.15), rough=0.35, scale=20, seed=33)
    o = [softbox('bag', (0.17, 0.06, 0.22), 0.025, (0.02, 0.02, 0.02), film, loc=(0, 0, 0.11), uv=None, k=2)]
    rnd = random.Random(12)
    for i in range(16):
        x, z = rnd.uniform(-0.06, 0.06), rnd.uniform(0.03, 0.19); a = rnd.uniform(0, math.pi)
        o.append(tube(f'bean{i}', [(x - 0.04 * math.cos(a), rnd.uniform(-0.01, 0.01), z - 0.04 * math.sin(a)), (x + 0.04 * math.cos(a), rnd.uniform(-0.01, 0.01), z + 0.04 * math.sin(a))], radius=0.003, mat=green, res=4))
    return o, 'A bag of fresh green beans.', {}


def b_plate_eggs():
    o, _, _ = b_plate()
    egg = food_mat('kw_scrambled', (0.98, 0.84, 0.32), speck=(0.98, 0.95, 0.85), rough=0.5, scale=24, seed=101, gain=0.5)
    o.append(bumpy(lathe('eggs', [(0, 0.024), (0.03, 0.02), (0.05, 0.012), (0.056, 0.006), (0, 0.006)], 32, egg), 0.004, 60, 3)); place(o[-1], (-0.02, 0.01, 0.0))
    bread = food_mat('kw_toast', (0.78, 0.5, 0.22), rough=0.7, scale=12, seed=102, gain=0.8)
    crumb = food_mat('kw_crumb', (0.94, 0.82, 0.58), rough=0.85, scale=50, seed=103, gain=0.5)
    for i, (x, y, r) in enumerate([(0.06, -0.035, 0.4), (0.07, 0.03, -0.3)]):
        t = rbox(f'toast{i}', (0.07, 0.07, 0.012), (0, 0, 0.006), bread, bev=0.006, segs=3, uv=0.1)
        top = rbox(f'crumb{i}', (0.064, 0.064, 0.002), (0, 0, 0.0122), crumb, bev=0.001, uv=0.1)
        for ob in (t, top): place(ob, (x, y, 0.006 + i * 0.008), (0.08, 0, r)); o.append(ob)
    return o, 'Scrambled eggs and two slices of toast.', {}


def b_bowl_salad():
    o, _, _ = b_bowl()
    leaf = food_mat('kw_lettuce', (0.42, 0.68, 0.22), rough=0.4, scale=20, seed=111, gain=0.6)
    tom = food_mat('kw_tomato', (0.78, 0.09, 0.05), rough=0.22, scale=8, seed=2, coat=0.5, gain=0.5, bump=0.4)
    car = food_mat('kw_carrot', (0.92, 0.42, 0.06), rough=0.45, scale=10, seed=9, gain=0.6, stripes=(60,))
    rnd = random.Random(113)
    for i in range(18):
        lf = bumpy(sweep_se(f'leaf{i}', 0.02, 0.028, [(0.0, 0.0), (-0.002, 0.003), (-0.018, 0.004)], 2.0, 16, leaf, cap_start=True, cap_end=True), 0.003, 80, i)
        place(lf, (rnd.uniform(-0.045, 0.045), rnd.uniform(-0.045, 0.045), 0.03 + rnd.uniform(0, 0.03)), (rnd.uniform(-0.8, 0.8), rnd.uniform(-0.8, 0.8), rnd.uniform(0, TAU))); o.append(lf)
    for i in range(5):
        w = lathe(f'tw{i}', [(0, 0.0), (0.012, 0.0), (0.016, 0.01), (0.0, 0.016)], 12, tom)
        place(w, (rnd.uniform(-0.04, 0.04), rnd.uniform(-0.04, 0.04), 0.055), (rnd.uniform(-1, 1), rnd.uniform(-1, 1), 0)); o.append(w)
    for i in range(10):
        c = rbox(f'cs{i}', (0.003, 0.003, 0.035), (0, 0, 0), car, bev=0.001, uv=None)
        place(c, (rnd.uniform(-0.04, 0.04), rnd.uniform(-0.04, 0.04), 0.058), (rnd.uniform(1, 2), 0, rnd.uniform(0, TAU))); o.append(c)
    return o, 'A bowl of garden salad: lettuce, tomato wedges, shredded carrot.', {}


def b_pan_steak():
    crust = food_mat('kw_seared', (0.32, 0.14, 0.07), rough=0.45, scale=14, seed=31, stripes=(5,), gain=0.9, coat=0.3)
    o = []
    for i, (x, r) in enumerate([(-0.05, 0.3), (0.05, -0.2)]):
        st = bumpy(sweep_se(f'steak{i}', 0.06, 0.045, [(-0.01, 0.0), (0.0, 0.006), (-0.002, 0.016), (-0.012, 0.02)], 2.3, 40, crust, cap_start=True, cap_end=True), 0.0012, 50, 8 + i)
        place(st, (x, 0, 0.0), (0, 0, r)); o.append(st)
    return o, 'Two steaks searing in the skillet.', {}


def b_pan_eggs():
    egg = food_mat('kw_scrambled', (0.98, 0.84, 0.32), speck=(0.98, 0.95, 0.85), rough=0.5, scale=24, seed=101, gain=0.5)
    return [bumpy(lathe('eggs', [(0, 0.016), (0.05, 0.014), (0.09, 0.008), (0.1, 0.002), (0, 0.002)], 40, egg), 0.004, 50, 4)], 'Eggs scrambling in the pan.', {}


def serving_with(fn_pile, desc, seed):
    o, _, _ = b_serving()
    o += fn_pile()
    return o, desc, {}


def b_serving_pasta():
    noodle = food_mat('kw_pasta', (0.93, 0.78, 0.42), rough=0.35, scale=20, seed=21, gain=0.3)
    sauce = food_mat('kw_sauce', (0.62, 0.1, 0.04), speck=(0.2, 0.32, 0.1), rough=0.2, scale=14, seed=22, coat=0.6)
    def pile():
        r = []
        for k, x in enumerate((-0.08, 0.0, 0.08)):
            for p in pasta_strands(26, 0.07, 0.02, 30 + k, noodle):
                place(p, (x, 0, 0)); r.append(p)
            sp = bumpy(lathe(f'sauce{k}', [(0, 0.05), (0.02, 0.048), (0.04, 0.04), (0.05, 0.034), (0, 0.036)], 24, sauce), 0.002, 60, k)
            place(sp, (x, 0, 0)); r.append(sp)
        return r
    return serving_with(pile, 'Spaghetti for the table, in the baking dish.', 1)


def b_serving_stirfry():
    def pile():
        r = []
        for k, x in enumerate((-0.07, 0.07)):
            for p in stirfry_pile(0.1, 0.012, 200 + k):
                p.location.x += x; r.append(p)
        return r
    return serving_with(pile, 'Chicken stir-fry over rice for the table, in the baking dish.', 2)


def b_serving_steak():
    crust = food_mat('kw_seared', (0.32, 0.14, 0.07), rough=0.45, scale=14, seed=31, stripes=(5,), gain=0.9, coat=0.3)
    potato = food_mat('kw_mash', (0.94, 0.86, 0.6), rough=0.6, scale=20, seed=32, gain=0.4)
    def pile():
        r = []
        for i in range(4):
            st = bumpy(sweep_se(f'stk{i}', 0.055, 0.04, [(-0.01, 0.0), (0.0, 0.006), (-0.002, 0.016), (-0.012, 0.02)], 2.3, 32, crust, cap_start=True, cap_end=True), 0.0012, 50, 20 + i)
            place(st, (-0.1 + i * 0.065, 0.03 * (-1) ** i, 0.014 + 0.006 * (i % 2)), (0.1 * (-1) ** i, 0, 0.5 * (-1) ** i)); r.append(st)
        m = bumpy(lathe('mash', [(0, 0.05), (0.03, 0.046), (0.05, 0.03), (0.06, 0.016), (0, 0.016)], 24, potato), 0.003, 40, 9)
        place(m, (0.11, 0.0, 0.0)); r.append(m)
        return r
    return serving_with(pile, 'A family platter of steaks with mashed potatoes, in the baking dish.', 3)


def b_container_full():
    o, _, _ = b_container()
    food = food_mat('kw_leftover', (0.7, 0.36, 0.16), speck=(0.25, 0.4, 0.12), rough=0.45, scale=18, seed=121, gain=0.7)
    o.append(bumpy(sweep_se('food', 0.085, 0.06, [(-0.006, 0.006), (0.0, 0.01), (-0.002, 0.04), (-0.02, 0.046)], 5.0, 40, food, cap_start=True, cap_end=True), 0.003, 40, 7))
    return o, 'Leftovers in a glass container, lid clipped on.', {}


MORE = {'kw_potato': b_potato, 'kw_pasta_box': b_pasta_box, 'kw_rice_bag': b_rice_bag, 'kw_beans_bag': b_beans_bag,
        'kw_plate_eggs': b_plate_eggs, 'kw_bowl_salad': b_bowl_salad, 'kw_pan_steak': b_pan_steak, 'kw_pan_eggs': b_pan_eggs,
        'kw_serving_pasta': b_serving_pasta, 'kw_serving_stirfry': b_serving_stirfry, 'kw_serving_steak': b_serving_steak,
        'kw_container_full': b_container_full}

if __name__ == '__main__':
    run({'kw_skillet': b_skillet, 'kw_saucepan': b_saucepan, 'kw_stockpot': b_stockpot, 'kw_lid': b_lid, 'kw_knife': b_knife,
         'kw_board': b_board, 'kw_plate': b_plate, 'kw_bowl': b_bowl, 'kw_serving': b_serving, 'kw_container': b_container,
         'kw_spoon': b_spoon, 'kw_spatula': b_spatula, 'kw_tomato': b_tomato, 'kw_onion': b_onion, 'kw_pepper': b_pepper,
         'kw_carrot': b_carrot, 'kw_steak_raw': b_steak_raw, 'kw_chicken_raw': b_chicken_raw, 'kw_eggs': b_eggs,
         'kw_plate_pasta': b_plate_pasta, 'kw_plate_steak': b_plate_steak, 'kw_plate_stirfry': b_plate_stirfry,
         'kw_pan_stirfry': b_pan_stirfry, 'kw_pot_pasta': b_pot_pasta, 'kw_board_chopped': b_board_chopped, 'kw_grocery_bag': b_grocery_bag, **MORE})
