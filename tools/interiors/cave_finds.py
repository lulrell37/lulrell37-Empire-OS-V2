"""The three big trophies in the Batcave (src/caveIn.js places them): a penny taller than a room, a tyrannosaur of steel and hide from an island park, a playing card the
size of a door. Coin and card are drawn here (penny_art.py, card_art.py); the animal is our own sculpt (tools/creatures/rex.py).
    .tools/blender.sh -b -t 3 --python tools/interiors/cave_finds.py -- bc_penny bc_rex bc_card
Fronts face -Y; metres; on the floor."""
import os, sys, math, random, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import cave_in as V, penny_art as PA, card_art as CA
from cave_in import C, F, Lz, E, at, box, turned, pipe, mesh, move, flat, glow, RX, RY, RZ, TAU, Vector, Matrix, bolt, cable
from cave_decks import beam
import bpy
import numpy as np
C.MAX_BYTES = 9 * 1024 * 1024
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'


def words():
    """the lettering of the coin, white on black, N x N"""
    N = PA.N; k = N / 1000; T = []
    W = dict(zip('INGODWETRUSLBY ', (.47, .91, .85, .87, .87, 1.12, .76, .74, .83, .87, .72, .70, .84, .71, .42)))      # how wide each letter is, so none touches the next
    def line(w, z, gap): x, o = 0, []; [(o.append((c, (x := x + W.get(c, .70) * z + gap) - (W.get(c, .70) * z + gap) / 2))) for c in w]; return [(c, q - x / 2) for c, q in o]
    for c, q in line('IN GOD WE TRUST', 54, 8): t = -math.pi / 2 + q / 410; T.append((c, 500 + 410 * math.cos(t), 500 + 410 * math.sin(t), math.degrees(t) + 90, 54))
    for c, q in line('LIBERTY', 33, 3): T.append((c, 166 + q, 574, 0, 33))
    for c, q in line('1947', 56, 5): T.append((c, 802 + q, 664, 0, 56))
    s = ''.join('<text transform="translate(%.1f %.1f) rotate(%.1f)" font-family="DejaVu Serif" font-weight="bold" font-size="%d" text-anchor="middle" dominant-baseline="central" fill="#fff">%s</text>' % (x, y, r, z, c) for c, x, y, r, z in T)
    svg = '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 1000 1000"><rect width="1000" height="1000"/>%s</svg>' % (N, N, s)
    q = subprocess.run(['magick', 'svg:-', '-colorspace', 'gray', '-depth', '8', 'gray:-'], input=svg.encode(), capture_output=True, check=True).stdout
    return np.frombuffer(q, np.uint8)[:N * N].reshape(N, N).astype(np.float32) / 255


def coin_maps():
    H, _ = PA.face(); N = PA.N; yy, xx = np.mgrid[0:N, 0:N] / N - .5; r = np.hypot(xx, yy); L = words()
    H = np.where(r < .462, H / max(1e-6, H.max()), 0); H = np.maximum(H, .34 * PA.blur(L, 1.4) + .10 * PA.blur(L, 4))
    q = np.random.default_rng(3); n = lambda s: (lambda a: (a - a.mean()) / a.std())(PA.blur(q.standard_normal((N, N)).astype(np.float32), s))
    dirt = np.clip(PA.blur(H, 9) - H, 0, 1); high = np.clip(H - PA.blur(H, 14), 0, 1); big = n(60) * .5 + n(18) * .5
    base = np.array([.43, .245, .150]); dark = np.array([.10, .062, .042]); worn = np.array([.80, .54, .37]); green = np.array([.13, .22, .17])
    m = np.clip(dirt * 7 + .16 + .10 * big, 0, 1)[..., None]; c = base * (1 - m) + dark * m; w = np.clip(high * 5, 0, 1)[..., None]; c = c * (1 - .7 * w) + worn * .7 * w
    g = (np.clip(big - .9, 0, 1) * np.clip(dirt * 9 + .2, 0, 1))[..., None]; c = c * (1 - g) + green * g
    rough = np.clip(.34 + .30 * m[..., 0] - .10 * w[..., 0] + .03 * n(3), .2, .85); f = lambda a: a[::-1]
    fine = .004 * n(.8) + .010 * np.clip(n(1.6) - 2.0, 0, 1) * -1
    P = {'Color': c, 'Roughness': np.repeat(rough[..., None], 3, -1), 'NormalGL': C.height_to_normal(H[::-1] + fine[::-1], 34.)}
    out = {}
    for k, a in P.items():
        o = os.path.join(C.WORK, 'bc_coin2_%s.jpg' % k); a = np.asarray(a, np.float32); a = a if k == 'NormalGL' else a[::-1]; C._save_np(np.concatenate([np.clip(a, 0, 1), np.ones_like(a[..., :1])], -1).astype(np.float32), o, 'sRGB' if k == 'Color' else 'Non-Color'); out[k] = o
    return out, H


def bc_penny():
    """six metres of copper standing on its edge in a steel cradle"""
    M, P = Lz(), []; maps, H = coin_maps(); mt = C.pbr('bc_coin', maps=maps, metal=1., normal=1.); N = PA.N; R, T, REL = 3.0, .36, .085; cz = R + .30
    def side(front):
        nr, na = 60, 144; V_ = [(0., 0., 0.)]; rr = [R * (.955 * (i / nr) ** .85) for i in range(1, nr + 1)]
        for r in rr: V_ += [(r * math.cos(TAU * j / na), r * math.sin(TAU * j / na), 0) for j in range(na)]
        A = np.array(V_); px = np.clip(((A[:, 0] / R * .5 + .5) * N).astype(int), 0, N - 1); py = np.clip(((.5 - A[:, 1] / R * .5) * N).astype(int), 0, N - 1); h = PA.blur(H, 2.2)[py, px] * REL if front else np.zeros(len(A))
        s = 1 if front else -1; Q = [(s * x, -s * (T / 2 - .05 + float(d)), y + cz) for (x, y, _), d in zip(A, h)]
        F_ = [(0, 1 + j, 1 + (j + 1) % na) for j in range(na)] + [(1 + i * na + j, 1 + (i + 1) * na + j, 1 + (i + 1) * na + (j + 1) % na, 1 + i * na + (j + 1) % na) for i in range(nr - 1) for j in range(na)]
        o = C.mesh_obj('coin', Q, F_, mt, True); uv = o.data.uv_layers.new(name='UVMap') if not o.data.uv_layers else o.data.uv_layers[0]
        for l in o.data.loops: x, y, _ = A[l.vertex_index]; uv.data[l.index].uv = (x / R * .5 + .5, y / R * .5 + .5) if front else (.13 + .04 * x / R, .30 + .04 * y / R)
        return o
    M['coinrim'] = C.pbr('bc_coinrim', asset='Metal049A', tint=(.60, .36, .23), rough=.34, metal=1., normal=.3, size=512)
    rim = turned(M, 'coinrim', [(R * .955, -(T / 2 - .05)), (R * .962, -(T / 2 - .01)), (R * .975, -T / 2), (R * .99, -T / 2 + .012), (R, -T / 2 + .05), (R, T / 2 - .05), (R * .99, T / 2 - .012), (R * .975, T / 2), (R * .962, T / 2 - .01), (R * .955, T / 2 - .05)], (0, 0, 0), None, 144)
    P += [side(True), side(False), at(rim, (0, 0, cz), RX(90))]
    # the cradle: two bent steel saddles, feet bolted to the rock, rubber under the copper, two lamps on the floor looking up at it
    for y in (-.42, .42):
        A = [math.radians(a) for a in range(-128, -51, 4)]; P.append(C.loft('sd', [[((R + a) * math.cos(t), y + b, cz + (R + a) * math.sin(t)) for a, b in ((.02, -.05), (.02, .05), (.17, .05), (.17, -.05))] for t in A], M['gun'], cap_start=True, cap_end=True, smooth=False, uv=1.))
        P += [beam(M, (s * 1.72, y, .02), (s * 1.72, y, cz - R * .80), .14, .16, up=Vector((1, 0, 0))) for s in (-1, 1)] + [box(M, 'gun', (4.4, .22, .05), (0, y, .025), .01, 1)] + [bolt(M, s * x, y + q, .05, None, .022) for s in (-1, 1) for x in (1.3, 2.05) for q in (-.07, .07)]
    P += [box(M, 'gun', (.12, .96, .10), (s * 1.72, 0, .62), .01, 1) for s in (-1, 1)] + [at(box(M, 'rub', (.34, .62, .04), (0, 0, 0), .01, 1), ((R + .012) * math.cos(t), 0, cz + (R + .012) * math.sin(t)), RY(90 - math.degrees(t))) for t in (math.radians(-118), math.radians(-90), math.radians(-62))]
    for s in (-1, 1): P += [box(M, 'blk', (.46, .20, .05), (s * 1.5, -1.5, .025), .01, 1), at(box(M, 'blk', (.42, .16, .16), (0, 0, 0), .02, 2), (s * 1.5, -1.5, .16), RX(-40)), at(box(M, 'whl', (.36, .012, .11), (0, .086, 0), .002, 1), (s * 1.5, -1.5, .16), RX(-40)), cable(M, [(s * 1.7, -1.45, .06), (s * 2.0, -1.0, .02), (s * 2.1, -.3, .02)], .014)]
    return E(P, 'the giant penny', dir=(-.45, -1, .16))


def bc_rex():
    """the machine that got out of its park: the sculpt, turned to look, jaws open, bolted to an island of steel"""
    M, P = Lz(), []; f = os.path.join(C.ROOT, 'scratch', 'office-look3', 'out', 'creatures', 'rex_game.blend')
    with bpy.data.libraries.load(f, link=False) as (a, b): b.objects = [n for n in a.objects if n in ('rex', 'rex_rig')]
    for o in b.objects: bpy.context.scene.collection.objects.link(o)
    rx, rg = bpy.data.objects['rex'], bpy.data.objects['rex_rig']
    def turn(n, x=0, y=0, z=0):
        p = rg.pose.bones[n]; m = p.bone.matrix_local.to_3x3(); q = (Matrix.Rotation(math.radians(z), 3, 'Z') @ Matrix.Rotation(math.radians(y), 3, 'Y') @ Matrix.Rotation(math.radians(x), 3, 'X')); p.rotation_mode = 'QUATERNION'; p.rotation_quaternion = (m.inverted() @ q @ m).to_quaternion()
    for n, r in dict(chest=(-5, 0, 5), neck1=(-9, 0, 9), neck2=(-4, 0, 9), head=(9, 5, 8), jaw=(27, 0, 0), tail1=(3, 0, -7), tail2=(2, 0, -9), tail3=(-4, 0, -11), tail4=(-6, 0, -10), arm_l=(-16, 0, 0), arm_r=(10, 0, 0)).items(): turn(n, *r)
    bpy.context.view_layer.update(); o = C.apply_mods(rx); o.parent = None; o.matrix_world = Matrix.Identity(4)
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, 30000 / max(1, C.tri_count(o))); d.use_collapse_triangulate = True; o = C.apply_mods(o); bpy.data.objects.remove(rg)
    z0 = min(v.co.z for v in o.data.vertices); B = .22; o.data.transform(Matrix.Translation((0, 0, B - z0 - .015))); P.append(o)
    # the island: a low steel stage, hazard edge, a hatch open on its works, the steel post up into its belly, a dead control box
    n = 40; oval = lambda a, b, z: [(a * math.cos(TAU * j / n), .2 + b * math.sin(TAU * j / n), z) for j in range(n)]
    P += [C.loft('is', [oval(2.05, 2.75, 0), oval(2.05, 2.75, .14), oval(1.99, 2.69, .20)], M['blk'], smooth=False, uv=1.), mesh(M, 'chq', [oval(1.99, 2.69, .20)], .9)]
    P += [at(box(M, 'yel' if j % 2 else 'blk', (.34, .012, .09), (0, 0, 0), .002, 1), (2.055 * math.cos(t), .2 + 2.755 * math.sin(t), .08), RZ(math.degrees(math.atan2(2.75 * math.cos(t), -2.05 * math.sin(t))))) for j in range(40) for t in (TAU * j / 40,)]
    P += [pipe(M, 'stl', [(0, .25, .2), (0, .25, 2.55)], .085), turned(M, 'gun', [(0, 0), (.30, 0), (.30, .05), (.14, .09), (.12, .5), (0, .5)], (0, .25, .2), None, 28)] + [pipe(M, 'gun', [(s * .42, .25, .22), (0, .25, 1.0)], .03) for s in (-1, 1)] + [bolt(M, .24 * math.cos(t), .25 + .24 * math.sin(t), .25, None, .02) for t in [TAU * k / 8 for k in range(8)]]
    P += [box(M, 'gun', (.5, .34, .95), (1.35, -1.5, .675), .02, 2), box(M, 'sgl', (.34, .01, .20), (1.35, -1.675, .92), .003, 1), cable(M, [(1.35, -1.3, .28), (1.0, -.9, .22), (.5, -.2, .23), (.15, .15, .24)], .022)] + [turned(M, m, [(0, 0), (.026, 0), (.024, .014), (0, .018)], (1.23 + .08 * k, -1.67, .74), RX(90), 14) for k, m in enumerate(('redl', 'plb', 'plb', 'plb'))]
    P += [box(M, 'brs2', (.70, .016, .20), (-.3, -2.60, .40), .004, 1)] + [pipe(M, 'gun', [(-.3 + s * .28, -2.55, .2), (-.3 + s * .28, -2.55, .42)], .012) for s in (-1, 1)]
    return E(P, 'the tyrannosaur', dir=(-.7, -1, .12))


def bc_card():
    """the card: 3.9 m of painted board in a steel easel, leaning back"""
    M, P = Lz(), []; o_ = os.path.join(C.WORK, 'bc_card2.png'); subprocess.run(['magick', '-background', 'none', 'svg:-', '-alpha', 'off', o_], input=CA.svg().encode(), check=True); f = C.pbr('bc_card_face', rough=.36, coat=.25, maps={'Color': o_}); w, h, r, t = 2.78, 3.9, .15, .05
    out = [(sx * (w / 2 - r) + r * math.cos(a), sz * (h / 2 - r) + r * math.sin(a)) for sx, sz, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)) for a in [math.radians(a0 + 15 * k) for k in range(7)]]
    def face(y, m, s):
        n = len(out); q = C.mesh_obj('cf', [(0, y, 0)] + [(x, y, z) for x, z in out], [(0, 1 + j, 1 + (j + 1) % n)[::s] for j in range(n)], m); u = q.data.uv_layers[0] if q.data.uv_layers else q.data.uv_layers.new(name='UVMap')
        for l in q.data.loops: v = q.data.vertices[l.vertex_index].co; u.data[l.index].uv = (v.x / w + .5, v.z / h + .5)
        return q
    B = [face(-t / 2, f, 1), face(t / 2, M['red'], -1), C.loft('ed', [[(x, y, z) for x, z in out] for y in (-t / 2, t / 2)], M['can'], smooth=False)]
    P += move(B, (0, .12, h / 2 + .36), RX(-9))
    a = math.radians(9); back = lambda z: .12 + t / 2 + .02 + math.tan(a) * (z - .36 - h / 2)
    for s in (-1, 1): P += [beam(M, (s * .95, back(.1) + .06, .05), (s * .95, back(3.5) + .06, 3.5), .08, .12, up=Vector((1, 0, 0))), pipe(M, 'gun', [(s * .95, back(2.9) + .12, 2.9), (s * 1.05, 1.55, .06)], .035), box(M, 'gun', (.16, .62, .05), (s * .95, -.22, .40 - .06), .01, 1), box(M, 'gun', (.16, .04, .16), (s * .95, -.50, .44), .008, 1), box(M, 'gun', (.30, .30, .04), (s * 1.05, 1.55, .02), .008, 1), box(M, 'gun', (.12, 1.95, .06), (s * .98, .55, .05), .01, 1)]
    P += [pipe(M, 'gun', [(-.95, back(1.4) + .10, 1.4), (.95, back(1.4) + .10, 1.4)], .03), pipe(M, 'gun', [(-1.02, 1.2, .35), (1.02, 1.2, .35)], .025), box(M, 'blk', (.5, .16, .10), (0, -1.0, .05), .015, 2), at(box(M, 'whl', (.42, .09, .008), (0, 0, 0), .001, 1), (0, -.99, .104), None)]
    return E(P, 'the giant card', dir=(-.5, -1, .15))


BUILDERS = {k: v for k, v in globals().items() if k.startswith('bc_') and callable(v)}
if __name__ == '__main__': C.run(BUILDERS)
