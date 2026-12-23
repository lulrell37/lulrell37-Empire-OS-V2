# S.T.E.P.H.A.N.I.E.'s bench (owner, 2026-12-23: "I want to actullay see the experiment happen with setphanie not just talk about it").
# Everything the experiments (src/labScene.js) handle, burn, fill, chill and fire. Same rules as kitchenware.py: metres, Z up, front
# facing -Y, bottom centred on the origin. Our own designs. Liquids are their own pieces (lw_liquid_*) so the game can fill and tint them.
#   blender -b -t 3 --python tools/interiors/labware.py -- all      (or a list of names)
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from common import *  # noqa
import mathutils

def G(): return pbr('lw_glass', color=(0.90, 0.95, 0.97), rough=0.04, rough_tex=False, transmission=1.0, alpha=0.3, ior=1.47)
def C(): return pbr('lw_chrome', color=(0.62, 0.63, 0.65), rough=0.22, metal=0.95, rough_tex=False)
def W(): return pbr('lw_white', color=(0.86, 0.87, 0.89), rough=0.32, rough_tex=False, coat=0.4)
def K(): return pbr('lw_black', color=(0.035, 0.037, 0.042), rough=0.45, rough_tex=False)
def PK(): return pbr('lw_pink', color=(0.86, 0.17, 0.42), rough=0.35, rough_tex=False, coat=0.4)
def BR(): return pbr('lw_brass', color=(0.72, 0.5, 0.2), rough=0.28, metal=0.95, rough_tex=False)
def INK(): return pbr('lw_ink', color=(0.95, 0.96, 0.97), rough=0.6, rough_tex=False)
def RUB(c=(0.62, 0.16, 0.1), n='lw_rubber'): return pbr(n, color=c, rough=0.7, rough_tex=False)
def GLOW(n, c, e=3.0):
    m = pbr(n, color=c, rough=0.4, rough_tex=False); b = m.node_tree.nodes.get('Principled BSDF')
    if b: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = e
    return m
def box(n, s, l, m, b=0.004, uv=None): return rbox(n, s, l, m, bev=b, uv=uv)
def at(o, x=0, y=0, z=0, rot=(0, 0, 0)): place(o, (x, y, z), rot); return o
def rod(n, a, b, r, m): return tube(n, [a, b], radius=r, mat=m, res=2, bevel_res=5, smooth_path=False)
def screw(n, p, m, r=0.004, rot=(0, 0, 0)): return at(lathe(n, [(0, 0.003), (r * .7, 0.003), (r, 0.0018), (r, 0), (0, 0)], 18, m), *p, rot)
FRONT = (math.pi / 2, 0, 0)     # a lathed part turned to face -Y

# a beaker with a real rolled lip, a pouring spout and white graduations
def beaker(R, H, marks=8):
    g = G(); t = .0022
    ob = lathe('beaker', [(0, 0), (R - .006, 0), (R - .002, .002), (R, .007), (R, H - .006), (R + .002, H - .002), (R + .0035, H), (R + .002, H + .0016), (R - t, H - .003), (R - t, .008), (R - .008, t + .0008), (0, t + .0008)], 72, g)
    for v in ob.data.vertices:                                     # the spout, pulled out of the lip on +X
        k = max(0, (v.co.z - H + .02) / .02); a = math.atan2(v.co.y, v.co.x)
        if k > 0: f = k * k * math.exp(-(a / .2) ** 2); v.co.x += f * .011; v.co.z -= f * .002
    o = [ob]; ink = INK()
    for i in range(marks):
        z = .018 + i * (H - .04) / marks; w = .55 if i % 2 else .9; a0 = -math.pi / 2 - w * .22; n = 8
        o.append(poly_tube(f'm{i}', [((R + .0003) * math.cos(a0 + w * .44 * j / n), (R + .0003) * math.sin(a0 + w * .44 * j / n), z) for j in range(n + 1)], .00045, ink, closed=False, sides=5))
    return o
def b_beaker(): return beaker(.043, .115), 'A 400 ml beaker: rolled lip, pouring spout, white graduations.', {'fill': (0, 0, .0035)}
def liquid(R, H, name): return [lathe('liq', [(0, 0), (R - .004, 0), (R, .004), (R, H - .0012), (R - .0012, H - .0002), (R - .004, H - .0014), (0, H - .0016)], 64, pbr(name, color=(.9, .9, .92), rough=.08, rough_tex=False, alpha=.82))]
def b_liquid(): return liquid(.0402, .07, 'lw_liquid'), 'What is in the beaker, with its meniscus climbing the glass (tinted and filled by the game).', {}
def b_liquid_flask():
    R = .044; return [lathe('liq', [(0, 0), (R - .004, 0), (R, .004), (R - .0014, .012), (.0302, .045), (.029, .0455), (0, .044)], 64, pbr('lw_liquid', color=(.9, .9, .92), rough=.08, rough_tex=False, alpha=.82))], 'What is in the flask.', {}
def b_flask():
    g, ink, R = G(), INK(), .0475; t = .0022
    o = [lathe('f', [(0, 0), (R - .006, 0), (R - .001, .003), (R, .008), (R - .003, .016), (.0155, .095), (.0145, .103), (.0145, .128), (.0185, .131), (.0185, .135), (.0145, .135), (.0145 - t, .13), (.0145 - t, .103), (.0155 - t, .095), (R - .003 - t, .016), (R - t, .009), (R - .008, t), (0, t)], 72, g)]
    for i, z in enumerate((.022, .036, .05, .064)):
        r = .0155 + (R - .003 - .0155) * (.095 - z) / .079 + .0004; a0 = -math.pi / 2 - .22
        o.append(poly_tube(f'm{i}', [(r * math.cos(a0 + .44 * j / 8), r * math.sin(a0 + .44 * j / 8), z) for j in range(9)], .00045, ink, closed=False, sides=5))
    return o, 'A 250 ml conical flask.', {'fill': (0, 0, .003)}

# the burner under its tripod: base, air collar with its holes, knurled valve, gas hose, a ring on three legs and woven gauze
def b_burner():
    c, b, k, r = C(), BR(), K(), RUB((.75, .32, .08), 'lw_hose'); o = []
    o.append(lathe('base', [(0, 0), (.04, 0), (.043, .003), (.043, .008), (.036, .012), (.014, .017), (.0125, .022), (.0125, .034), (0, .034)], 64, k))
    o.append(lathe('jet', [(0, .034), (.010, .034), (.010, .04), (.0085, .041), (0, .041)], 40, b))
    col = lathe('collar', [(.0078, .041), (.0115, .041), (.0122, .043), (.0122, .061), (.0115, .063), (.0078, .063), (.0078, .041)], 48, b)
    for i in range(4):
        cut = lathe('cut', [(0, -.02), (.0042, -.02), (.0042, .02), (0, .02)], 24); place(cut, (.012 * math.cos(i * TAU / 4), .012 * math.sin(i * TAU / 4), .052), (0, math.pi / 2, i * TAU / 4)); boolean(col, cut)
    o.append(col); o.append(lathe('barrel', [(.0068, .04), (.0092, .04), (.0092, .118), (.0104, .12), (.0104, .128), (.0095, .13), (.0074, .13), (.0068, .126), (.0068, .04)], 48, c))
    o.append(at(lathe('barb', [(0, 0), (.0052, 0), (.0052, .012), (.0062, .013), (.0046, .02), (.0062, .021), (.0046, .028), (0, .028)], 24, b), .011, 0, .027, (0, math.pi / 2, 0)))
    o.append(at(lathe('valve', [(0, 0), (.003, 0), (.003, .01), (.0075, .011), (.0082, .013), (.0082, .02), (.0075, .022), (0, .022)], 14, b), -.011, 0, .027, (0, -math.pi / 2, 0)))
    o.append(tube('hose', [(.034, 0, .027), (.06, .002, .02), (.075, .03, .0065), (.07, .09, .006), (.10, .15, .006), (.13, .17, .006)], radius=.0058, mat=r, res=14, bevel_res=5))
    H, R = .185, .062
    o.append(poly_tube('ring', [(R * math.cos(a), R * math.sin(a), H) for a in np.linspace(0, TAU, 49)[:-1]], .0036, k, sides=10))
    for i in range(3):
        a = -math.pi / 2 + math.pi / 3 + i * TAU / 3; x, y = math.cos(a), math.sin(a)
        o.append(tube(f'leg{i}', [(R * x, R * y, H), (R * 1.09 * x, R * 1.09 * y, H * .5), (R * 1.2 * x, R * 1.2 * y, .006)], radius=.0033, mat=k, res=6, bevel_res=4)); o.append(at(lathe(f'ft{i}', [(0, 0), (.0062, 0), (.0066, .004), (.0052, .014), (0, .014)], 24, RUB((.06, .06, .065), 'lw_foot')), R * 1.205 * x, R * 1.205 * y, 0))
    z = H + .0046; n = 25; S = .066                                # the wire gauze, really woven, with its white heat pad
    for i in range(n):
        u = -S + 2 * S * i / (n - 1); pts = lambda f: [(-S + 2 * S * j / 48, u, z + .0005 * math.sin(j * math.pi / 2 + i * math.pi) * f) for j in range(49)]
        o.append(poly_tube(f'wx{i}', pts(1), .00045, c, closed=False, sides=4)); o.append(poly_tube(f'wy{i}', [(p[1], p[0], 2 * z - p[2]) for p in pts(1)], .00045, c, closed=False, sides=4))
    o.append(at(lathe('pad', [(0, 0), (.034, 0), (.036, .0008), (.034, .0018), (0, .0018)], 48, pbr('lw_pad', color=(.8, .79, .75), rough=.95)), 0, 0, z))
    return o, 'Bunsen burner under a tripod with a woven gauze: the flame is the game\'s.', {'flame': (0, 0, .13), 'top': (0, 0, z + .0022)}, {'_keep_origin': True}

def b_dropper():
    g, r = G(), RUB((.7, .1, .16)); 
    o = [lathe('tube', [(.0008, 0), (.0014, 0), (.0021, .03), (.0040, .042), (.0040, .112), (.0052, .114), (.0052, .118), (.0032, .118), (.0032, .044), (.0013, .031), (.0008, 0)], 32, g),
         lathe('bulb', [(.0034, .106), (.0062, .106), (.0066, .109), (.0062, .114), (.0075, .122), (.0088, .134), (.0085, .147), (.006, .156), (0, .159)], 40, r)]
    o.append(lathe('dose', [(0, .034), (.0026, .038), (.0031, .044), (.0031, .07), (0, .0695)], 24, GLOW('lw_dose', (.25, .95, .55), 1.2)))
    return o, 'A glass dropper with a red bulb and a glowing dose in it.', {'tip': (0, 0, 0)}
def bottle(cap, liq, nm):
    g = pbr(nm + '_g', color=(.45, .2, .05), rough=.06, rough_tex=False, transmission=1., alpha=.62, ior=1.5) if nm == 'amber' else G()
    o = [lathe('b', [(0, 0), (.026, 0), (.029, .003), (.029, .056), (.026, .064), (.013, .071), (.0125, .082), (0, .082)], 56, g), lathe('l', [(0, .003), (.0265, .003), (.027, .006), (.027, .046), (0, .0455)], 48, liq)]
    capo = lathe('cap', [(0, .1), (.013, .1), (.0145, .0985), (.0145, .08), (.0125, .079), (0, .079)], 48, cap); o.append(capo)
    for i in range(28): a = i * TAU / 28; o.append(rod(f'k{i}', (.0147 * math.cos(a), .0147 * math.sin(a), .081), (.0147 * math.cos(a), .0147 * math.sin(a), .097), .0006, cap))
    lab = lathe('label', [(.0292, .014), (.0294, .0142), (.0294, .044), (.0292, .0442)], 56, W()); o.append(lab)
    for i, (w, z) in enumerate(((.018, .038), (.022, .032), (.014, .027), (.02, .021))):
        n = 8; h = w / .0296; o.append(poly_tube(f't{i}', [(.0296 * math.cos(-math.pi / 2 - h / 2 + h * j / n), .0296 * math.sin(-math.pi / 2 - h / 2 + h * j / n), z) for j in range(n + 1)], .0009 if i else .0016, PK() if i == 0 else K(), closed=False, sides=5))
    return o
def b_bottle(): return bottle(K(), GLOW('lw_reagent', (.2, .9, .5), 1.0), 'amber'), 'An amber reagent bottle, labelled, with what is in it glowing faintly.', {}
def b_powder():
    return bottle(PK(), pbr('lw_powder', color=(.93, .87, .74), rough=.95), 'clear'), 'A jar of protein isolate for the serum.', {}

def b_icebath():
    c = C(); o = [lathe('bowl', [(0, 0), (.055, 0), (.06, .003), (.088, .03), (.103, .066), (.106, .078), (.111, .0795), (.111, .0815), (.105, .0815), (.101, .067), (.086, .032), (.058, .0055), (0, .0045)], 72, c)]
    o.append(lathe('water', [(0, .058), (.0975, .058), (.0975, .0575), (0, .0575)], 56, pbr('lw_icewater', color=(.72, .88, .95), rough=.05, rough_tex=False, alpha=.55)))
    ice = pbr('lw_ice', color=(.86, .95, 1.), rough=.12, rough_tex=False, transmission=.6, alpha=.75, ior=1.31); random.seed(4)
    for i in range(38):                                            # a hollow in the middle where the beaker goes
        a, r = random.random() * TAU, random.uniform(.058, .088); s = random.uniform(.019, .027)
        q = rbox(f'i{i}', (s, s * random.uniform(.8, 1), s * random.uniform(.75, 1)), (0, 0, 0), ice, bev=.0045, segs=4, uv=None); place(q, (r * math.cos(a), r * math.sin(a), .054 + random.random() * .018), (random.random() * 3, random.random() * 3, random.random() * 3)); o.append(q)
    return o, 'A steel bowl of ice water, with room in the middle for a beaker.', {'well': (0, 0, .012)}

def b_rack():
    w, k = W(), K(); o = []; L = .30
    for z in (.022, .088):
        p = box('p', (L, .056, .006), (0, 0, z), w, .002)
        for i in range(6):
            cut = lathe('c', [(0, -.02), (.0106, -.02), (.0106, .02), (0, .02)], 32); place(cut, (-.12 + i * .048, 0, z)); boolean(p, cut)
        o.append(p)
    for s in (-1, 1): o += [box('e', (.007, .06, .112), (s * (L / 2 + .003), 0, .056), w, .003), box('ft', (.02, .075, .007), (s * (L / 2 - .002), 0, .0035), k, .003)]
    for i, c in enumerate(('lw_t0', 'lw_t1', 'lw_t2')): o.append(box(f'tag{i}', (.088, .002, .012), (-.096 + i * .096, -.0285, .088), pbr(c, color=[(.12, .45, .95), (.15, .75, .35), (.95, .35, .6)][i], rough=.4, rough_tex=False), .0008))
    return o, 'A six-place sample rack with a colour tag over each pair.', {'slot0': (-.12, 0, .006)}
def b_tube():
    g = G(); R = .0092
    o = [lathe('t', [(0, 0), (.004, .0008), (.0075, .004), (R, .01), (R, .104), (R + .0014, .1052), (R + .0014, .107), (R - .0012, .107), (R - .0012, .011), (.0062, .0052), (0, .0018)], 40, g),
         lathe('s', [(0, .0024), (.0055, .0062), (.0077, .011), (.0077, .062), (0, .0612)], 36, pbr('lw_liquid', color=(.9, .9, .92), rough=.1, rough_tex=False)), lathe('c', [(0, .118), (.0098, .118), (.0112, .116), (.0112, .099), (.0098, .098), (.0098, .107), (0, .108)], 40, pbr('lw_cap', color=(.9, .9, .92), rough=.45, rough_tex=False))]
    return o, 'A capped sample tube; the game colours the sample and its cap.', {}
def b_swab():
    o = [rod('st', (0, 0, 0), (0, 0, .135), .0013, W()), lathe('h', [(0, .163), (.0018, .162), (.0034, .157), (.0037, .148), (.003, .139), (.0013, .134), (0, .134)], 24, pbr('lw_cotton', color=(.95, .95, .93), rough=1.))]
    return o, 'A cotton swab.', {}

# the sequencer: a bench machine with a tilted dark screen (drawn by the game), a tray that takes a tube, status lamp
def b_sequencer():
    w, k, p, c = W(), K(), PK(), C(); W_, D, H = .44, .36, .34; o = []
    prof = [(-D / 2, 0.012), (-D / 2, .13), (-D / 2 + .02, .15), (-D / 2 + .085, .315), (-D / 2 + .105, .33), (D / 2 - .02, .33), (D / 2, .31), (D / 2, .012)]
    me = [[(x, y, z) for y, z in prof] for x in (-W_ / 2, W_ / 2)]
    v = me[0] + me[1]; n = len(prof); f = [tuple(range(n - 1, -1, -1)), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    b = mesh_obj('body', v, f, w); bm = bmesh.new(); bm.from_mesh(b.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(b.data); bm.free(); bevel(b, .012, 5); smooth_by_angle(b, 40); o.append(b)
    ang = math.atan2(.165, .065); tilt = (ang, 0, 0); cy, cz = -D / 2 + .0525, .2325; ny, nz = -math.sin(ang), math.cos(ang)
    bez = rbox('bez', (.34, .15, .006), (0, 0, 0), k, bev=.0025, uv=None); place(bez, (-.03, cy + ny * .0015, cz + nz * .0015), tilt); o.append(bez)
    for i in range(3): q = lathe(f'bt{i}', [(0, .006), (.0085, .006), (.0105, .004), (.0105, 0), (0, 0)], 32, [p, w, w][i]); place(q, (.18, cy - .02 + i * .02, cz - .05 + i * .05), tilt); o.append(q)
    o += [box('slot', (.12, .004, .05), (-.1, -D / 2 - .0005, .075), k, .002), box('tray', (.11, .075, .012), (-.1, -D / 2 - .034, .062), c, .003)]
    o.append(at(lathe('cup', [(.0098, .0), (.0128, 0), (.0128, .02), (.0098, .02), (.0098, 0)], 32, k), -.1, -D / 2 - .045, .068))
    o.append(box('strip', (.17, .003, .007), (.1, -D / 2 - .001, .1), GLOW('lw_lamp', (.2, .9, 1.), 2.5), .001)); o.append(box('band', (W_ + .002, .005, .012), (0, -D / 2 - .0002, .028), p, .002))
    for s in (-1, 1):
        for i in range(9): o.append(box('v', (.003, .15, .004), (s * (W_ / 2 + .0002), .04, .1 + i * .014), k, .001))
        for y in (-.13, .13): o.append(at(lathe('ft', [(0, 0), (.015, 0), (.017, .005), (.015, .013), (0, .013)], 24, k), s * .17, y, 0))
    return o, 'A gene sequencer: the tilted screen is lit by the game, a sample tray slides out in front.', {'screen': (-.03, cy + ny * .0055, cz + nz * .0055), 'tray': (-.1, -D / 2 - .045, .07)}, {'_keep_origin': True}

# the sealed glovebox: a clear sloped window in a white frame, two rubber gloves hanging inside, an airlock on the side
def b_glovebox():
    w, k, c, g = W(), K(), C(), G(); L, D, H = .86, .46, .5; o = [box('floor', (L, D, .05), (0, 0, .025), w, .012), box('fl', (L - .05, D - .05, .006), (0, 0, .052), c, .002), box('back', (L - .02, .005, H - .07), (0, D / 2 - .012, .055 + (H - .07) / 2), g, .001), rod('bs', (-L / 2 + .01, D / 2 - .012, .056), (L / 2 - .01, D / 2 - .012, .056), .009, w), box('roof', (L, D * .56, .024), (0, D * .22, H - .012), w, .008)]
    y0, z0, y1, z1 = -D / 2 + .012, .05, -D * .06, H - .012
    for s in (-1, 1):
        x = s * (L / 2 - .011); o.append(rod('post', (x, y0, z0), (x, y1, z1), .011, w)); o.append(rod('pb', (x, D / 2 - .012, .05), (x, D / 2 - .012, H - .02), .011, w))
        sd = mesh_obj('side', [(x, y0, z0), (x, D / 2 - .012, z0), (x, D / 2 - .012, z1), (x, y1, z1)], [(0, 1, 2, 3)], g); solidify(sd, .004); o.append(sd)
    win = mesh_obj('win', [(-L / 2 + .011, y0, z0), (L / 2 - .011, y0, z0), (L / 2 - .011, y1, z1), (-L / 2 + .011, y1, z1)], [(0, 1, 2, 3)], g); solidify(win, .004); o.append(win); o.append(rod('sill', (-L / 2 + .01, y0, z0 + .004), (L / 2 - .01, y0, z0 + .004), .009, w)); o.append(rod('top', (-L / 2 + .01, y1, z1), (L / 2 - .01, y1, z1), .011, w))
    a = math.atan2(z1 - z0, y1 - y0); ny, nz = -math.sin(a), math.cos(a); t = .36; cy, cz = y0 + (y1 - y0) * t, z0 + (z1 - z0) * t; gl = RUB((.05, .05, .055), 'lw_glove')
    for s in (-1, 1):
        x = s * .17; q = lathe('port', [(.062, -.004), (.084, -.004), (.088, .002), (.086, .012), (.078, .016), (.066, .014), (.062, .006), (.062, -.004)], 56, k); place(q, (x, cy, cz), (a, 0, 0)); o.append(q)
        for i in range(8): b = i * TAU / 8; px, pl = .079 * math.cos(b), .079 * math.sin(b); o.append(at(lathe('sc', [(0, .004), (.0035, .003), (.004, 0), (0, 0)], 12, c), x + px, cy + pl * math.cos(a) + ny * .015, cz + pl * math.sin(a) + nz * .015, (a, 0, 0)))
        rings = []; n = 28
        path = [(x, cy, cz, .062), (x, cy + .035, cz - .015, .058), (x - s * .01, cy + .08, cz - .045, .046), (x - s * .02, cy + .125, cz - .08, .036), (x - s * .025, cy + .16, cz - .105, .031), (x - s * .028, cy + .185, cz - .118, .036)]
        for i, (px, py, pz, r) in enumerate(path):
            q = path[min(i + 1, len(path) - 1)]; pp = path[max(i - 1, 0)]; d = mathutils.Vector((q[0] - pp[0], q[1] - pp[1], q[2] - pp[2])).normalized(); u = d.cross(mathutils.Vector((0, 0, 1))).normalized(); v = u.cross(d)
            rings.append([tuple(mathutils.Vector((px, py, pz)) + u * (r * math.cos(TAU * j / n)) + v * (r * (.55 if i > 3 else 1) * math.sin(TAU * j / n))) for j in range(n)])
        o.append(loft('glove', rings, gl, cap_end=True))
        hx, hy, hz = path[-1][:3]
        for f in range(4): dx = (-.024 + f * .016); o.append(tube('fg', [(hx + dx, hy - .004, hz), (hx + dx * 1.15, hy + .032, hz - .01), (hx + dx * 1.2, hy + .062 - abs(f - 1.4) * .006, hz - .026)], radius=.0088, mat=gl, res=6, bevel_res=4))
        o.append(tube('th', [(hx - s * .028, hy - .03, hz), (hx - s * .05, hy - .005, hz - .004), (hx - s * .055, hy + .02, hz - .014)], radius=.0095, mat=gl, res=6, bevel_res=4))
    lk = lathe('lock', [(0, 0), (.085, 0), (.09, .006), (.09, .10), (.098, .102), (.1, .112), (.095, .118), (.02, .122), (0, .122)], 64, w); place(lk, (L / 2 - .004, .06, .2), (0, math.pi / 2, 0)); o.append(lk)
    o.append(poly_tube('wh', [(L / 2 + .14, .06 + .045 * math.cos(b), .2 + .045 * math.sin(b)) for b in np.linspace(0, TAU, 33)[:-1]], .006, PK(), sides=10)); o += [rod('sp', (L / 2 + .14, .06 - .045, .2), (L / 2 + .14, .06 + .045, .2), .004, c), rod('sp2', (L / 2 + .14, .06, .155), (L / 2 + .14, .06, .245), .004, c), rod('ax', (L / 2 + .11, .06, .2), (L / 2 + .142, .06, .2), .007, c)]
    o.append(box('lamp', (L - .16, .03, .008), (0, .1, H - .028), GLOW('lw_boxlamp', (.9, .97, 1.), 3.), .003)); o.append(box('gauge', (.13, .012, .045), (-.27, y1 - .012, H + .012), k, .004)); o.append(box('gl', (.105, .003, .026), (-.27, y1 - .0195, H + .012), GLOW('lw_lamp', (.2, .9, 1.), 2.5), .001))
    return o, 'A sealed glovebox: sloped window, two black gloves reaching in, an airlock with a pink wheel, its own light.', {'inside': (0, .1, .055)}, {'_keep_origin': True}

# the shrink ray: S.T.E.P.H.A.N.I.E.'s own prototype, a finned coil barrel on a yoke with a glass charge cell and a cable
def b_ray():
    w, k, c, p, g, b = W(), K(), C(), PK(), G(), BR(); o = []; Z = .235
    o.append(lathe('foot', [(0, 0), (.085, 0), (.09, .004), (.09, .012), (.075, .02), (.03, .027), (.026, .035), (.026, .1), (.032, .104), (.032, .118), (0, .118)], 64, k))
    for s in (-1, 1): o.append(tube('yoke', [(0, 0, .112), (0, s * .045, .118), (0, s * .066, .15), (0, s * .066, Z)], radius=.008, mat=c, res=12, bevel_res=5)); q = lathe('kn', [(0, 0), (.02, 0), (.022, .003), (.022, .014), (.018, .018), (0, .018)], 20, p); place(q, (0, s * .072, Z), (-s * math.pi / 2, 0, 0)); o.append(q)
    X = lambda n, pr, m, seg=64: at(lathe(n, pr, seg, m), 0, 0, Z, (0, math.pi / 2, 0))    # turned along +X, the way it fires
    o.append(X('body', [(0, -.15), (.03, -.148), (.046, -.135), (.052, -.11), (.052, .02), (.046, .034), (.036, .04), (0, .04)], w)); o.append(X('band', [(.0525, -.05), (.0545, -.048), (.0545, -.036), (.0525, -.034)], p))
    o.append(X('barrel', [(.017, .03), (.024, .03), (.022, .2), (.017, .2), (.017, .03)], c))
    for i in range(7): z = .055 + i * .02; r = .043 - i * .0028; o.append(X(f'fin{i}', [(.02, z), (r, z), (r + .0015, z + .002), (r, z + .005), (.02, z + .005)], b))
    o.append(X('muz', [(.014, .195), (.026, .195), (.034, .21), (.037, .232), (.034, .235), (.027, .215), (.014, .206), (.014, .195)], k)); o.append(X('lens', [(0, .222), (.012, .219), (.022, .21), (0, .206)], GLOW('lw_beam', (1., .3, .75), 3.5)))
    cell = lathe('cell', [(0, 0), (.02, 0), (.022, .003), (.022, .062), (.02, .066), (0, .066)], 48, g); place(cell, (-.06, 0, Z + .05)); o.append(cell); core = lathe('core', [(0, .006), (.011, .008), (.013, .02), (.009, .034), (.013, .046), (.011, .058), (0, .06)], 40, GLOW('lw_beam', (1., .3, .75), 3.5)); place(core, (-.06, 0, Z + .05)); o.append(core)
    for z in (.048, .114): q = lathe('cc', [(0, 0), (.025, 0), (.026, .002), (.026, .007), (.024, .009), (0, .009)], 48, k); place(q, (-.06, 0, Z + z)); o.append(q)
    o.append(tube('cb', [(-.06, 0, Z + .121), (-.1, .02, Z + .13), (-.16, .035, Z + .07), (-.165, .02, Z + .01), (-.145, 0, Z)], radius=.0055, mat=RUB((.06, .06, .065), 'lw_foot'), res=14, bevel_res=5)); o.append(tube('mains', [(-.146, 0, Z - .012), (-.2, .01, Z - .07), (-.2, .05, .03), (-.17, .12, .007), (-.1, .18, .007)], radius=.0065, mat=k, res=14, bevel_res=5))
    o.append(tube('grip', [(-.09, 0, Z - .045), (-.105, 0, Z - .09), (-.112, 0, Z - .125)], radius=.016, mat=k, res=8, bevel_res=6)); o.append(tube('trig', [(-.07, 0, Z - .05), (-.066, 0, Z - .07), (-.074, 0, Z - .085)], radius=.004, mat=p, res=8, bevel_res=4))
    for s in (-1, 1): o.append(at(lathe('dial', [(0, 0), (.013, 0), (.0145, .003), (.013, .007), (0, .007)], 32, k), -.09, s * .049, Z + .012, (-s * math.pi / 2, 0, 0)))
    return o, 'The shrink ray prototype: white body, brass cooling fins, a glowing charge cell, on a yoke. Fires along +X.', {'muzzle': (.235, 0, Z)}, {'_keep_origin': True}

def b_scale():
    w, k, c = W(), K(), C(); o = [box('b', (.19, .24, .05), (0, 0, .031), w, .012), at(lathe('pan', [(0, 0), (.062, 0), (.066, .002), (.067, .005), (.064, .006), (0, .0045)], 64, c), 0, .035, .062), at(lathe('st', [(0, 0), (.02, 0), (.02, .009), (0, .009)], 32, k), 0, .035, .055)]
    o += [box('dsp', (.12, .004, .026), (-.018, -.1185, .034), k, .002), box('dl', (.1, .0025, .017), (-.018, -.1207, .034), GLOW('lw_lamp', (.2, .9, 1.), 2.5), .001), at(lathe('bt', [(0, .004), (.008, .004), (.0095, .002), (.0095, 0), (0, 0)], 28, PK()), .066, -.12, .034, FRONT)]
    for x in (-.075, .075):
        for y in (-.1, .1): o.append(at(lathe('f', [(0, 0), (.01, 0), (.011, .003), (.009, .008), (0, .008)], 20, k), x, y, 0))
    return o, 'A laboratory balance.', {'pan': (0, .035, .068)}

def b_mug():
    m = pbr('lw_mug', color=(.9, .32, .5), rough=.14, rough_tex=False, coat=.7); i = pbr('lw_mugin', color=(.95, .94, .92), rough=.12, rough_tex=False, coat=.7); R, H = .042, .098
    o = [lathe('out', [(0, .003), (.026, .003), (.028, 0), (.033, 0), (.036, .003), (R, .014), (R, H - .003), (R - .0018, H), (R - .0036, H - .001)], 72, m), lathe('in', [(R - .0036, H - .001), (R - .0045, H - .006), (R - .0045, .016), (R - .012, .007), (0, .006)], 72, i)]
    o.append(tube('ear', [(R - .003, 0, H * .82), (R + .017, 0, H * .84), (R + .031, 0, H * .62), (R + .027, 0, H * .34), (R - .002, 0, H * .2)], radius=.0056, mat=m, res=18, bevel_res=7))
    o.append(lathe('cof', [(0, H * .84), (R - .0046, H * .84), (R - .0046, H * .82), (0, H * .82)], 48, pbr('lw_coffee', color=(.075, .03, .012), rough=.07, rough_tex=False)))
    return o, 'Her pink coffee mug, full.', {}

# her little pink bench robot: a rounded body on a turning base, a screen for a face, one long jointed arm (each part its own piece, moved by
# the game: labScene.js bot()). The arm parts run up +Z from their own joint; the claw hangs from its wrist.
ARM = .27
def b_bot():
    w, k, c, p = W(), K(), C(), PK(); o = []
    o.append(lathe('base', [(0, 0), (.082, 0), (.088, .004), (.088, .014), (.08, .022), (.05, .03), (.046, .04), (0, .04)], 72, k))
    o.append(lathe('ring', [(.0465, .034), (.056, .034), (.058, .037), (.056, .042), (.0465, .042), (.0465, .034)], 64, GLOW('lw_botring', (.25, .9, 1.), 2.2)))
    o.append(lathe('body', [(0, .042), (.05, .042), (.066, .05), (.077, .075), (.081, .11), (.079, .15), (.07, .185), (.052, .208), (.03, .217), (0, .219)], 80, p))
    o.append(lathe('belt', [(.0808, .096), (.0826, .098), (.0828, .112), (.0812, .114)], 80, w))
    o.append(at(lathe('chest', [(0, .004), (.017, .004), (.02, .002), (.021, 0), (0, 0)], 48, w), 0, -.0765, .148, (math.radians(83), 0, 0)))
    o.append(at(lathe('heart', [(0, .0062), (.009, .0056), (.012, .004), (0, .004)], 40, GLOW('lw_botlight', (1., .35, .6), 2.4)), 0, -.0765, .148, (math.radians(83), 0, 0)))
    for z in (.216, .224, .232): o.append(lathe('neck', [(.0, z - .003), (.017, z - .003), (.0205, z), (.017, z + .003), (0, z + .003)], 40, RUB((.06, .06, .065), 'lw_foot')))
    h = .292; o.append(rbox('head', (.158, .118, .112), (0, 0, h), p, bev=.036, segs=10))
    o.append(rbox('bezel', (.128, .018, .082), (0, -.0555, h), w, bev=.0085, segs=5)); o.append(rbox('face', (.116, .006, .07), (0, -.0635, h), pbr('lw_botface', color=(.012, .02, .03), rough=.08, rough_tex=False, coat=1.), bev=.0028, segs=4))
    eye = GLOW('lw_boteye', (.35, .95, 1.), 4.)
    for s in (-1, 1):
        o.append(at(lathe('eye', [(0, .0012), (.0095, .001), (.0105, 0), (0, 0)], 36, eye), s * .027, -.0667, h + .008, FRONT)); o[-1].scale = (1, 1, 1)
        o.append(at(lathe('ear', [(0, .016), (.018, .016), (.023, .012), (.024, 0), (0, 0)], 48, w), s * .077, 0, h, (0, s * math.pi / 2, 0))); o.append(at(lathe('earl', [(0, .0185), (.009, .018), (.011, .016), (0, .016)], 36, GLOW('lw_botlight', (1., .35, .6), 2.4)), s * .077, 0, h, (0, s * math.pi / 2, 0)))
    o.append(tube('smile', [(-.017, -.0672, h - .014), (-.009, -.0674, h - .0205), (.009, -.0674, h - .0205), (.017, -.0672, h - .014)], radius=.0018, mat=eye, res=14, bevel_res=4))
    o.append(rod('an', (.03, .01, h + .05), (.036, .012, h + .098), .0022, c)); q = lathe('bob', [(0, -.009), (.0064, -.0064), (.009, 0), (.0064, .0064), (0, .009)], 32, GLOW('lw_botlight', (1., .35, .6), 2.4)); smooth_all(q); o.append(at(q, .037, .012, h + .104))
    o.append(at(lathe('sh', [(0, .03), (.021, .03), (.026, .026), (.027, 0), (0, 0)], 56, w), -.066, 0, .165, (0, -math.pi / 2, 0)))
    for i in range(4): o.append(screw(f's{i}', (.066 * math.cos(.8 + i * TAU / 4), .066 * math.sin(.8 + i * TAU / 4), .0195), c, .004))
    return o, 'S.T.E.P.H.A.N.I.E.\'s pink bench robot: round body, screen face, turning base.', {'shoulder': (-.102, 0, .165)}, {'_keep_origin': True}
def smooth_all(ob):
    for f in ob.data.polygons: f.use_smooth = True
def joint(n, z, r, w_, m, cap):
    X = (0, math.pi / 2, 0); return [at(lathe(n, [(0, -w_), (r - .003, -w_), (r, -w_ + .003), (r, w_ - .003), (r - .003, w_), (0, w_)], 56, m), 0, 0, z, X), at(lathe(n + 'c', [(0, w_ + .0022), (r * .45, w_ + .002), (r * .55, w_), (0, w_)], 36, cap), 0, 0, z, X), at(lathe(n + 'd', [(0, w_ + .0022), (r * .45, w_ + .002), (r * .55, w_), (0, w_)], 36, cap), 0, 0, z, (0, -math.pi / 2, 0))]
def limb(L, r0, r1, m):
    n = 14; rings = []
    for i in range(n + 1):
        k = i / n; z = .016 + (L - .032) * k; e = math.sin(math.pi * k); r = r0 + (r1 - r0) * k + .0025 * e; rings.append([(r * math.cos(TAU * j / 28) * .82, r * math.sin(TAU * j / 28), z) for j in range(28)])
    return loft('limb', rings, m, cap_start=True, cap_end=True)
def b_bot_upper():
    p, k, c, w = PK(), K(), C(), W(); o = [limb(ARM, .0165, .0135, p), *joint('j0', 0, .0215, .019, k, c)]
    o.append(tube('cable', [(0, .017, .03), (0, .029, .08), (0, .03, .17), (0, .018, .235)], radius=.0032, mat=RUB((.06, .06, .065), 'lw_foot'), res=16, bevel_res=5))
    for z in (.075, .185): o.append(at(lathe('clip', [(.0135, -.005), (.0195, -.005), (.0205, 0), (.0195, .005), (.0135, .005), (.0135, -.005)], 48, w), 0, 0, z))
    return o, 'The bench robot\'s upper arm.', {}, {'_keep_origin': True}
def b_bot_fore():
    w, k, c = W(), K(), C(); o = [limb(ARM, .0135, .0095, w), *joint('j1', 0, .0185, .0175, k, c), *joint('j2', ARM, .0125, .0125, k, c)]
    o.append(at(lathe('glow', [(.0125, -.0025), (.0142, -.002), (.0142, .002), (.0125, .0025)], 48, GLOW('lw_botring', (.25, .9, 1.), 2.2)), 0, 0, .135))
    return o, 'The bench robot\'s forearm.', {}, {'_keep_origin': True}
def b_bot_claw():
    k, c, w = K(), C(), W(); o = [lathe('wr', [(0, .004), (.009, .004), (.0115, .001), (.0115, -.012), (.015, -.016), (.0155, -.024), (.012, -.028), (0, -.028)], 48, w)]
    for i in range(3):
        a = i * TAU / 3 + .5; d = lambda r, z: (r * math.cos(a), r * math.sin(a), z)
        o.append(tube(f'f{i}', [d(.011, -.022), d(.021, -.032), d(.0225, -.045), d(.0148, -.06)], radius=.0032, mat=c, res=14, bevel_res=5)); q = lathe('pad', [(0, -.008), (.003, -.007), (.0038, 0), (.003, .007), (0, .008)], 20, k); o.append(at(q, *d(.0142, -.06)))
    return o, 'The bench robot\'s three-fingered claw.', {}, {'_keep_origin': True}
def b_bot_blind():
    f = pbr('lw_blind', color=(.035, .04, .065), rough=.9, rough_tex=False); rings = []; z = .3
    for i, dz in enumerate((-.017, -.011, .001, .012, .018)):
        rr = [0, .0035, .0045, .0035, 0][i]; ring = []
        for j in range(72):
            a = TAU * j / 72; cx, cy = math.cos(a), math.sin(a); n = 5.; r = (abs(cx / (.082 + rr)) ** n + abs(cy / (.0675 + rr)) ** n) ** (-1 / n); ring.append((r * cx, r * cy, z + dz + .0016 * math.sin(a * 9 + i)))
        rings.append(ring)
    o = [loft('band', rings, f)]; solidify(o[0], .003); o.append(at(lathe('knot', [(0, -.012), (.008, -.009), (.0115, 0), (.008, .009), (0, .012)], 28, f), 0, .074, z))
    for s in (-1, 1): o.append(tube('tail', [(0, .076, z), (s * .016, .087, z - .014), (s * .024, .083, z - .042)], radius=.0055, mat=f, res=12, bevel_res=5))
    return o, 'A blindfold for the bench robot.', {}, {'_keep_origin': True}

if __name__ == '__main__':
    run({'lw_bot': b_bot, 'lw_bot_upper': b_bot_upper, 'lw_bot_fore': b_bot_fore, 'lw_bot_claw': b_bot_claw, 'lw_bot_blind': b_bot_blind,
         'lw_beaker': b_beaker, 'lw_liquid': b_liquid, 'lw_flask': b_flask, 'lw_liquid_flask': b_liquid_flask, 'lw_burner': b_burner, 'lw_dropper': b_dropper, 'lw_bottle': b_bottle, 'lw_powder': b_powder, 'lw_icebath': b_icebath, 'lw_rack': b_rack,
         'lw_tube': b_tube, 'lw_swab': b_swab, 'lw_sequencer': b_sequencer, 'lw_glovebox': b_glovebox, 'lw_ray': b_ray, 'lw_scale': b_scale, 'lw_mug': b_mug})
