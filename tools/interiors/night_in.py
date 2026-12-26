"""Inside Dion's two businesses (src/nightIn.js furnishes them): Lyman Records (lb_...) and the Velvet Crown (nl_...).
Fronts face -Y; metres; origin on the floor in the middle (hanging pieces: their lowest point).
    .tools/blender.sh -b -t 2 --python tools/interiors/night_in.py -- all | nl_stage lb_ssl ...
"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import bmesh
from mathutils import Vector, Matrix
import dion as DI
from university2 import letters
from steph import (D, C, Lz, rb, turned, pipe, at, flat, glow, RX, RY, RZ, TAU, softbox, loft, pbr, fab, ring, ball, cylx, cyly, circ)
FN = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'city', 'fonts')
SCRIPT, DECO = os.path.join(FN, 'Pacifico-Regular.ttf'), os.path.join(FN, 'PoiretOne-Regular.ttf')
ME = lambda n, t, r=0.3, m=1.0, k=0.2: (lambda: pbr('nt_' + n, asset='Metal049A', tint=t, rough=r, metal=m, normal=k, size=512))
WD = lambda n, t, r=0.32, a='Wood051': (lambda: pbr('nt_' + n, asset=a, tint=t, mix=0.7, rough=r, normal=0.4, size=1024))
LE = lambda n, t, r=0.4: (lambda: pbr('nt_' + n, asset='Leather026', tint=t, mix=0.9, rough=r, normal=0.5, size=512))
# velvet: a smooth deep pile that lights up at the edges in its own colour (the cloth photos are ribbed: they read as ridges on the chairs)
def velvet(n, t):
    m = pbr('nt_velvet_' + n, color=t, rough=0.82, sheen=0.4)
    i = m.node_tree.nodes['Principled BSDF'].inputs
    i['Sheen Tint'].default_value = (*[min(1, c * 2.6 + 0.02) for c in t], 1)
    i['Sheen Roughness'].default_value = 0.42
    return m


VL = lambda n, t: (lambda: velvet(n, t))
GL = lambda n, c, e, s=2.4: (lambda: glow('nt_' + n, c, e, s))
D.MAKE.update({
    'gold': ME('gold', (0.83, 0.60, 0.27), 0.22), 'chr': ME('chrome', (0.88, 0.89, 0.91), 0.08), 'stl': ME('steel', (0.55, 0.56, 0.58), 0.35), 'gun': ME('gun', (0.09, 0.09, 0.10), 0.38, 0.9), 'blkm': ME('blackmetal', (0.025, 0.025, 0.028), 0.45, 0.6),
    'wal': WD('walnut', (0.17, 0.085, 0.042)), 'ebo': WD('ebony', (0.035, 0.024, 0.02), 0.22), 'map': WD('maple', (0.62, 0.42, 0.22), 0.3), 'oak': WD('oak', (0.42, 0.27, 0.14), 0.45),
    'sun': lambda: flat('nt_sunburst', (0.45, 0.13, 0.02), 0.08, coat=1.0), 'rdl': lambda: flat('nt_redlacquer', (0.42, 0.012, 0.02), 0.08, coat=1.0), 'wtl': lambda: flat('nt_whitelacquer', (0.86, 0.85, 0.82), 0.1, coat=1.0), 'bll': lambda: flat('nt_bluelacquer', (0.02, 0.08, 0.30), 0.08, coat=1.0),
    'lac': lambda: flat('nt_blacklacquer', (0.012, 0.012, 0.014), 0.06, coat=1.0), 'deck': WD('stagedeck', (0.022, 0.018, 0.022), 0.12), 'mrb': lambda: pbr('nt_marble', asset='Marble012', tint=(0.035, 0.03, 0.035), mix=0.7, rough=0.08, normal=0.05, size=1024),
    'plum': VL('plum', (0.085, 0.007, 0.036)), 'wine': VL('wine', (0.11, 0.006, 0.014)), 'vel': VL('vel', (0.15, 0.006, 0.014)), 'char': fab('ntchar', (0.05, 0.05, 0.056), 0.95, 0.8), 'crm': fab('ntcream', (0.74, 0.66, 0.54), 0.9, 0.7),
    'oxb': LE('oxblood', (0.16, 0.02, 0.022)), 'redl': LE('nl_red_leather', (0.33, 0.022, 0.026)), 'bkl': LE('blackleather', (0.022, 0.022, 0.024)), 'tan': LE('tan', (0.36, 0.17, 0.07)),
    'blk': lambda: flat('nt_black', (0.018, 0.018, 0.02), 0.5), 'rub': lambda: flat('nt_rubber', (0.022, 0.022, 0.024), 0.85), 'wht': lambda: flat('nt_white', (0.84, 0.84, 0.82), 0.4), 'pap': lambda: flat('nt_paper', (0.80, 0.78, 0.72), 0.85), 'cash': lambda: flat('nt_cash', (0.30, 0.42, 0.29), 0.85), 'band': lambda: flat('nt_band', (0.62, 0.46, 0.20), 0.8),
    'red': lambda: flat('nt_red', (0.60, 0.03, 0.03), 0.4), 'grn': lambda: flat('nt_green', (0.05, 0.30, 0.12), 0.45), 'blu': lambda: flat('nt_blue', (0.04, 0.14, 0.50), 0.4), 'yel': lambda: flat('nt_yellow', (0.80, 0.55, 0.05), 0.4), 'pnk': lambda: flat('nt_pink', (0.80, 0.22, 0.42), 0.5), 'pur': lambda: flat('nt_purple', (0.20, 0.06, 0.36), 0.5),
    'smir': lambda: flat('nt_smokedmirror', (0.20, 0.17, 0.17), 0.05, metal=1.0), 'gls': lambda: flat('nt_glass', (0.03, 0.036, 0.036), 0.03, alpha=0.10), 'gls2': lambda: flat('nt_glass2', (0.82, 0.88, 0.9), 0.05, alpha=0.4), 'smk': lambda: flat('nt_smoke', (0.03, 0.03, 0.036), 0.05, alpha=0.7), 'mir': lambda: flat('nt_mirror', (0.80, 0.82, 0.84), 0.03, metal=1.0), 'skin': lambda: pbr('nt_drumhead', asset='Fabric026', tint=(0.84, 0.82, 0.76), mix=0.96, rough=0.6, normal=0.1, size=512),
    'cym': ME('cymbal', (0.80, 0.60, 0.25), 0.28), 'plat': lambda: flat('nt_platinum', (0.86, 0.86, 0.88), 0.14, metal=1.0), 'gdsc': lambda: flat('nt_golddisc', (0.96, 0.68, 0.24), 0.15, metal=1.0),
    'b1': lambda: flat('nt_b1', (0.32, 0.13, 0.02), 0.06, alpha=0.8), 'b2': lambda: flat('nt_b2', (0.02, 0.13, 0.05), 0.06, alpha=0.85), 'b3': lambda: flat('nt_b3', (0.74, 0.82, 0.84), 0.05, alpha=0.4), 'b4': lambda: flat('nt_b4', (0.05, 0.10, 0.42), 0.06, alpha=0.8), 'b5': lambda: flat('nt_b5', (0.60, 0.40, 0.10), 0.12, metal=0.9),
    'gP': GL('neonpink', (1.0, 0.35, 0.68), (1.0, 0.12, 0.5), 3.0), 'gV': GL('neonviolet', (0.72, 0.42, 1.0), (0.5, 0.16, 1.0), 2.8), 'gB': GL('neonblue', (0.35, 0.65, 1.0), (0.1, 0.4, 1.0), 2.8), 'gW': GL('warm', (1.0, 0.86, 0.62), (1.0, 0.74, 0.44), 2.4), 'gG': GL('goldlight', (1.0, 0.78, 0.36), (1.0, 0.58, 0.14), 2.6), 'gR': GL('redlight', (1.0, 0.2, 0.14), (1.0, 0.07, 0.04), 2.4), 'gN': GL('greenlight', (0.3, 1.0, 0.45), (0.1, 0.95, 0.3), 1.8),
    'scr': GL('screen', (0.07, 0.17, 0.26), (0.05, 0.2, 0.36), 1.0), 'cam': GL('camscreen', (0.30, 0.38, 0.40), (0.16, 0.22, 0.24), 0.8), 'amb': GL('amber', (1.0, 0.62, 0.16), (1.0, 0.45, 0.06), 1.8), 'bulb': GL('bulb', (1.0, 0.95, 0.85), (1.0, 0.88, 0.7), 2.8), 'pane1': GL('tile1', (0.65, 0.12, 0.55), (0.7, 0.06, 0.55), 1.3), 'pane2': GL('tile2', (0.18, 0.16, 0.75), (0.12, 0.1, 0.8), 1.3), 'pane3': GL('tile3', (0.10, 0.48, 0.62), (0.04, 0.42, 0.62), 1.1),
    'sky': lambda: flat('nt_cyc', (0.78, 0.79, 0.80), 0.9), 'sq1': fab('ntseq1', (0.72, 0.50, 0.16), 0.3, 1.0), 'sq2': fab('ntseq2', (0.55, 0.05, 0.12), 0.3, 1.0), 'sq3': fab('ntseq3', (0.10, 0.32, 0.55), 0.3, 1.0), 'sq4': fab('ntseq4', (0.78, 0.78, 0.82), 0.25, 1.0), 'sq5': fab('ntseq5', (0.34, 0.08, 0.50), 0.3, 1.0),
})
V = Vector
T = lambda M, s, h, m, loc, rot=None, font=None, d=0.004, sp=1.0: at(letters(s, h, M[m], (0, 0, 0), depth=d, bevel=0.0008, spacing=sp, **({'font': font} if font else {})), loc, rot)
cyl = lambda M, m, r, h, loc, n=28, b=0.006, rot=None: turned(M, m, [(0, 0), (r - b, 0), (r, b), (r, h - b), (r - b, h), (0, h)], loc, rot, n)
glass = lambda M, x, y, z, k=1.0: turned(M, 'gls2', [(0, 0.002), (0.028 * k, 0.002), (0.034 * k, 0.09 * k), (0.032 * k, 0.09 * k), (0.026 * k, 0.012)], (x, y, z), None, 16)


def bottle(M, m, x, y, z, h=0.3, r=0.04, lab='pap', cap='gold'):
    return [turned(M, m, [(0, 0), (r, 0), (r, h * 0.55), (r * 0.9, h * 0.64), (r * 0.36, h * 0.76), (r * 0.34, h * 0.96), (0, h * 0.96)], (x, y, z), None, 16), turned(M, cap, [(0, h * 1.03), (r * 0.42, h * 1.03), (r * 0.42, h * 0.9), (0, h * 0.9)], (x, y, z), None, 12), turned(M, lab, [(r * 1.02, h * 0.14), (r * 1.02, h * 0.42)], (x, y, z), None, 16)]


def beam(M, m, a, b, r=0.02, n=10):
    return pipe(M, m, [a, b], r)


def plan_prism(M, m, pts, z0, z1, o=0.0):
    """a slab with this outline, inward corners included (a T-shaped stage: a cap fanned from the middle covers its corners)"""
    bm = bmesh.new()
    P = [V((x, y, z0)) for x, y in pts]
    P = [q for i, q in enumerate(P) if (q - P[i - 1]).length > 1e-5]
    f = bm.faces.new([bm.verts.new(q) for q in P])
    f.normal_update()
    if f.normal.z > 0:
        f.normal_flip()
    top = [e for e in bmesh.ops.extrude_face_region(bm, geom=[f])['geom'] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=top, vec=(0, 0, z1 - z0))
    bmesh.ops.triangulate(bm, faces=[g for g in bm.faces if len(g.verts) > 4], ngon_method='EAR_CLIP')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new('pr')
    bm.to_mesh(me)
    bm.free()
    me.materials.append(M[m])
    ob = C.link(bpy.data.objects.new('pr', me))
    C.uv_box(ob, 1.4)
    return ob


def off(pts, d):
    """the outline moved out by d (convex-enough shapes)"""
    n, o = len(pts), []
    for i in range(n):
        a, b, c = V((*pts[i - 1], 0)), V((*pts[i], 0)), V((*pts[(i + 1) % n], 0))
        u, w = (b - a).normalized(), (c - b).normalized()
        k = V((u.y + w.y, -(u.x + w.x), 0))
        k = k / max(0.35, k.length_squared / 2) if k.length > 1e-6 else V((u.y, -u.x, 0))
        o.append((b.x + k.x * d, b.y + k.y * d))
    return o


# =============================================================================== the Velvet Crown
SY = 5.5      # half the stage's depth: the back edge is +SY, the round end comes to -SY


def stage_plan():
    """anticlockwise: deck 10 x 3.6 at the back, runway 2.6 wide, a round end r 2.1"""
    r, cy = 2.1, -SY + 2.1
    a0 = math.asin(1.3 / r)
    P = [(-5, SY), (-5, SY - 3.6), (-1.3, SY - 3.6)]
    P += [(r * math.sin(a), cy + r * math.cos(a)) for a in [-a0 - (TAU - 2 * a0) * k / 44 for k in range(45)]]
    P += [(1.3, SY - 3.6), (5, SY - 3.6), (5, SY)]
    return P


def pole(M, x, y, z, h):
    P = [turned(M, 'chr', [(0, 0), (0.16, 0), (0.17, 0.008), (0.15, 0.024), (0.045, 0.05), (0.03, 0.07), (0.0225, 0.09), (0.0225, h - 0.06), (0.05, h - 0.03), (0.12, h - 0.01), (0.12, h), (0, h)], (x, y, z), None, 32)]
    return P + [ring(M, 'gG', 0.2, 0.008, (x, y, z + 0.004), n=48)]


def b_stage():
    """the main stage: a gloss black deck with a runway to a round end, gold lip, strips of light in the risers, three poles, footlights"""
    M, P = Lz(), []
    S, H = stage_plan(), 0.95
    P += [plan_prism(M, 'blk', off(S, -0.14), 0, 0.12), plan_prism(M, 'plum', off(S, -0.05), 0.12, H - 0.13), plan_prism(M, 'lac', off(S, 0.02), H - 0.13, H - 0.04), plan_prism(M, 'deck', off(S, -0.03), H - 0.04, H)]
    W = [p for p in off(S, 0.03)][:-1] + [off(S, 0.03)[-1]]
    ln = lambda o, z, m, r: P.append(pipe(M, m, [(x, y, z) for x, y in off(S, o)], r))
    ln(0.03, H - 0.045, 'gold', 0.016)
    ln(-0.035, H - 0.17, 'gP', 0.011)
    ln(-0.11, 0.135, 'gV', 0.012)
    # padded channels round the riser and a gold stud between each
    Q = off(S, -0.045)
    for a, b in zip(Q, Q[1:]):
        L = math.dist(a, b)
        n = max(1, round(L / 0.3))
        for k in range(n):
            t = (k + 0.5) / n
            x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
            q = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
            P.append(at(softbox('pad', (L / n - 0.012, 0.07, 0.5), radius=0.03, step=0.06, mat=M['plum']), (x, y, 0.47), RZ(q)))
    # inlaid lines of light in the floor, marquee bulbs along the lip
    ln(-0.22, H - 0.003, 'gold', 0.011)
    acc, last = 0.0, None
    E = off(S, 0.055)
    for a, b in zip(E, E[1:]):
        L = math.dist(a, b)
        while acc < L:
            t = acc / L
            P.append(ball(M, 'bulb', 0.021, (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, H - 0.09), 12))
            acc += 0.24
        acc -= L
    cy = -SY + 2.1
    for R_ in (0.62, 1.1, 1.58):
        P.append(ring(M, 'gold', R_, 0.011, (0, cy, H - 0.003), n=72))
    for k in range(12):
        a = TAU * k / 12
        P.append(beam(M, 'gold', (0.62 * math.cos(a), cy + 0.62 * math.sin(a), H - 0.003), (1.58 * math.cos(a), cy + 1.58 * math.sin(a), H - 0.003), 0.01))
    P += pole(M, 0, cy, H, 5.38) + pole(M, -3.2, SY - 2.0, H, 5.38) + pole(M, 3.2, SY - 2.0, H, 5.38)
    # steps up at the side, for the performers
    for k in range(4):
        P += [rb(M, 'lac', (0.9, 0.28, 0.19 * (k + 1)), (4.4, SY - 3.75 - 0.28 * (3 - k), 0.095 * (k + 1)), 0.006), rb(M, 'gW', (0.8, 0.008, 0.012), (4.4, SY - 3.9 - 0.28 * (3 - k), 0.19 * (k + 1) - 0.03), 0.0)] if k < 3 else []
    return P, 'the main stage', {}


def drape_(M, m, w, h, x, y, z, n, deep=0.07, seed=1):
    R = random.Random(seed)
    N = n * 10
    ph = [R.uniform(-.5, .5) for _ in range(n + 2)]
    row = lambda k, zz: [(x - w / 2 + w * i / N, y - deep * k * (0.5 + 0.5 * math.sin(TAU * i / 10 + ph[i // 10] * k)), zz) for i in range(N + 1)]
    o = loft('drape', [row(0.7, z + h), row(0.85, z + h * 0.6), row(1.0, z + h * 0.25), row(1.12, z)], M[m], closed=False)
    C.uv_box(o, 0.5)
    C.solidify(o, 0.012)
    return o


def crown(M, m, s, loc, r=0.016, lines=True):
    x, y, z = loc
    p = lambda a, b: (x + a * s, y, z + b * s)
    P = [pipe(M, m, [p(-1, 0), p(-1.12, .95), p(-.55, .42), p(0, 1.2), p(.55, .42), p(1.12, .95), p(1, 0), p(-1, 0)], r)]
    P += [ball(M, m, r * 2.4, p(a, b), 12) for a, b in ((-1.12, 1.05), (0, 1.3), (1.12, 1.05))]
    return P + [pipe(M, m, [p(-.96, .16), p(.96, .16)], r * 0.8)]


def b_screen():
    """the back of the stage: velvet drapes, a wall of screen between them with the crown on it"""
    M, P = Lz(), []
    P += [rb(M, 'blkm', (10, 0.06, 0.16), (0, 0.1, 4.75), 0.01), rb(M, 'blk', (5.1, 0.12, 2.9), (0, 0.06, 2.35), 0.01)]
    for i in range(10):
        for j in range(6):
            P.append(rb(M, ('pane2', 'pane1', 'pane2')[(i * 3 + j * 5) % 3], (0.485, 0.02, 0.455), (-2.2475 + i * 0.4995, -0.008, 1.18 + j * 0.47), 0.004))
    P += crown(M, 'gG', 0.72, (0, -0.045, 2.35), 0.026)
    P.append(T(M, 'THE VELVET CROWN', 0.36, 'gW', (0, -0.04, 1.55), font=DECO, d=0.02, sp=1.15))
    P += [drape_(M, 'vel', 2.5, 4.6, s * 3.74, 0.05, 0.02, 13, 0.11, 4 + s) for s in (-1, 1)]
    P += [drape_(M, 'vel', 5.2, 0.62, 0, -0.02, 4.1, 26, 0.08, 9), pipe(M, 'gold', [(-2.6, -0.1, 4.12), (2.6, -0.1, 4.12)], 0.014)]
    for s in (-1, 1):
        P.append(pipe(M, 'gold', [(s * 2.5, -0.09, 1.9), (s * 3.1, -0.14, 1.72), (s * 3.74, -0.12, 1.68), (s * 4.4, -0.14, 1.72), (s * 4.98, -0.05, 1.9)], 0.02, True))
    return P, 'the stage screen', {}


def b_speaker():
    """a tower of loudspeakers: two bass bins, four line-array boxes curving down from the top"""
    M, P = Lz(), []
    for k in range(2):
        z = 0.03 + k * 0.62
        P += [softbox('bin', (0.98, 0.78, 0.6), 0.015, 0.12, M['blk'], loc=(0, 0.03, z + 0.3))]
        for s in (-1, 1):
            P += [at(turned(M, 'gun', [(0.215, 0), (0.228, 0), (0.228, 0.012), (0.212, 0.014), (0.212, 0)], (0, 0, 0), RX(90), 40), (s * 0.24, -0.362, z + 0.3)), at(turned(M, 'rub', [(0, -0.05), (0.07, -0.05), (0.085, -0.03), (0.18, 0.0), (0.195, 0.012), (0.212, 0.0)], (0, 0, 0), RX(90), 40), (s * 0.24, -0.362, z + 0.3))]
        P += [rb(M, 'blkm', (0.94, 0.006, 0.008), (0, -0.375, z + 0.1 + j * 0.1), 0.001) for j in range(5)]
    for k in range(5):
        a = -3 - k * 3.4
        P += [at(o, (0, 0.05 + k * 0.012, 2.72 - k * 0.262), RX(a)) for o in [softbox('ln', (0.92, 0.42, 0.25), 0.014, 0.1, M['blk']), rb(M, 'blkm', (0.86, 0.012, 0.21), (0, -0.212, 0), 0.004), rb(M, 'gold', (0.12, 0.006, 0.02), (0, -0.22, -0.07), 0.002)] + [rb(M, 'gun', (0.86, 0.004, 0.004), (0, -0.219, -0.08 + j * 0.02), 0.0) for j in range(9)] + [rb(M, 'stl', (0.012, 0.3, 0.06), (s * 0.468, 0, 0), 0.003) for s in (-1, 1)]]
    P += [pipe(M, 'stl', [(s * 0.4, 0.3, 1.25), (s * 0.4, 0.3, 2.95)], 0.022) for s in (-1, 1)] + [rb(M, 'stl', (0.9, 0.05, 0.05), (0, 0.3, 2.95), 0.005), pipe(M, 'stl', [(0, 0.3, 2.95), (0, 0.05, 2.9)], 0.02)]
    return P, 'a loudspeaker tower', {}


def cush(M, m, r, z0, z1, loc=(0, 0, 0), n=56, crown=0.012):
    """a round stuffed seat: domed top, a full rolled edge"""
    e = (z1 - z0) * 0.5
    q = lambda k: math.pi / 2 - math.pi * k / 12
    edge = [(r - e * 0.9 + e * 0.9 * math.cos(q(k)), z0 + e + e * math.sin(q(k))) for k in range(13)]
    return turned(M, m, [(0, z1 + crown), (r * 0.45, z1 + crown * 0.72)] + edge + [(0, z0)], loc, None, n)


def channel_chair(M, m, w, h, n, z0=0.0):
    """a tub chair: upright channels round a seat"""
    P = []
    R_ = w / 2 - 0.07
    for k in range(n):
        a = math.radians(-20 + 220 * k / (n - 1))
        x, y = R_ * math.cos(a), R_ * math.sin(a)
        hh = h * (0.72 + 0.28 * max(0, math.sin(a)) ** 0.8)
        P.append(at(softbox('ch', (2.0 * R_ * math.radians(220 / (n - 1)) * 0.56, 0.11, hh - 0.2), 0.045, 0.045, M[m]), (x, y, z0 + 0.2 + (hh - 0.2) / 2), RZ(math.degrees(a) + 90)))
    P += [cush(M, m, R_, 0.3, 0.45, (0, -0.015, z0)), turned(M, m, [(0, 0.3), (R_ * 1.02, 0.3), (R_ * 1.02, 0.2), (0, 0.2)], (0, 0, z0), None, 40)]
    return P


def b_chair():
    """a tub chair in red leather on a turning gold foot"""
    M = Lz()
    P = channel_chair(M, 'redl', 0.8, 0.8, 15)
    P += [turned(M, 'gold', [(0, 0), (0.25, 0), (0.255, 0.01), (0.22, 0.022), (0.05, 0.035), (0.04, 0.06), (0.04, 0.2), (0, 0.2)], (0, 0, 0), None, 40), ring(M, 'gold', 0.335, 0.008, (0, 0, 0.21), n=56)]
    return P, 'a tub chair', {}


def b_table():
    """a drinks table with a light in its stem, two glasses and a card"""
    M, P = Lz(), []
    P += [turned(M, 'gold', [(0, 0), (0.19, 0), (0.195, 0.01), (0.06, 0.03), (0.035, 0.05), (0, 0.05)], (0, 0, 0), None, 36), turned(M, 'gP', [(0.026, 0.05), (0.026, 0.5)], (0, 0, 0), None, 20), turned(M, 'gold', [(0, 0.5), (0.06, 0.5), (0.2, 0.545), (0, 0.55)], (0, 0, 0), None, 36), turned(M, 'mrb', [(0, 0.575), (0.255, 0.575), (0.265, 0.565), (0.265, 0.55), (0, 0.55)], (0, 0, 0), None, 48), ring(M, 'gold', 0.267, 0.006, (0, 0, 0.562), n=56)]
    P += [glass(M, 0.1, 0.05, 0.576), glass(M, -0.09, -0.08, 0.576, 1.2), at(rb(M, 'lac', (0.09, 0.004, 0.13), (0, 0, 0.065), 0.001), (0.02, -0.14, 0.576), RX(-12)), at(rb(M, 'gG', (0.06, 0.002, 0.006), (0, -0.003, 0.09), 0.0), (0.02, -0.14, 0.576), RX(-12))]
    return P, 'a drinks table', {}


def b_booth():
    """a horseshoe booth in oxblood channels under a gold rail, its table dressed: a bucket, two bottles, glasses"""
    M, P = Lz(), []
    W, Dp, r = 3.16, 2.3, 0.9
    pts = [(-W / 2, -Dp / 2), (-W / 2, Dp / 2 - r)] + [(-W / 2 + r - r * math.cos(a), Dp / 2 - r + r * math.sin(a)) for a in [math.pi / 2 * k / 8 for k in range(1, 9)]] + [(W / 2 - r + r * math.sin(a), Dp / 2 - r + r * math.cos(a)) for a in [math.pi / 2 * k / 8 for k in range(0, 9)]] + [(W / 2, -Dp / 2)]
    seg, tot = [], 0
    for a, b in zip(pts, pts[1:]):
        L = math.dist(a, b)
        seg.append((a, b, tot, L))
        tot += L
    def spot(s):
        for a, b, t, L in seg:
            if s <= t + L or (a, b) == seg[-1][:2]:
                k = min(1, (s - t) / max(1e-6, L))
                return a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
    n = 34
    for k in range(n):
        x, y, q = spot(tot * (k + 0.5) / n)
        nx, ny = math.sin(math.radians(q)), -math.cos(math.radians(q))      # inwards
        P.append(at(softbox('bk', (tot / n * 1.02, 0.15, 0.86), 0.05, 0.05, M['oxb']), (x + nx * 0.09, y + ny * 0.09, 0.76), RZ(q)))
        P.append(at(rb(M, 'ebo', (tot / n * 1.05, 0.05, 1.2), (0, 0, 0.6), 0.002), (x + nx * 0.0, y + ny * 0.0, 0), RZ(q)))
    m = 13
    for k in range(m):
        x, y, q = spot(tot * (k + 0.5) / m)
        nx, ny = math.sin(math.radians(q)), -math.cos(math.radians(q))
        cut = 0.80 if 3 < k < 9 or k in (3, 9) else 1.02
        P += [at(softbox('st', (tot / m * cut, 0.6, 0.17), 0.06, 0.05, M['oxb'], deform=C.cushion_deform(0.015, 0.01, 0.004)), (x + nx * 0.42, y + ny * 0.42, 0.39), RZ(q)), at(rb(M, 'ebo', (tot / m * cut, 0.5, 0.22), (0, 0, 0.19), 0.004), (x + nx * 0.36, y + ny * 0.36, 0), RZ(q))]
    rail = [(*spot(tot * k / 60)[:2], 1.215) for k in range(61)]
    P += [pipe(M, 'gold', rail, 0.018), pipe(M, 'gP', [(x + 0, y, 0.075) for x, y, _ in [(spot(tot * k / 60)[0] + math.sin(math.radians(spot(tot * k / 60)[2])) * 0.62, spot(tot * k / 60)[1] - math.cos(math.radians(spot(tot * k / 60)[2])) * 0.62, 0) for k in range(3, 58)]], 0.008)]
    P += [turned(M, 'gold', [(0, 0), (0.3, 0), (0.31, 0.012), (0.07, 0.04), (0.045, 0.08), (0.045, 0.62), (0.2, 0.68), (0, 0.69)], (0, -0.2, 0), None, 40), turned(M, 'mrb', [(0, 0.735), (0.58, 0.735), (0.6, 0.722), (0.6, 0.69), (0, 0.69)], (0, -0.2, 0), None, 64), ring(M, 'gold', 0.602, 0.007, (0, -0.2, 0.71), n=72)]
    P += [turned(M, 'chr', [(0, 0.01), (0.09, 0.01), (0.13, 0.2), (0.145, 0.215), (0.135, 0.22), (0.12, 0.2), (0.085, 0.03), (0, 0.03)], (0.1, 0.02, 0.735), None, 36)]
    for a, b in ((0.06, 'b2'), (0.15, 'b5')):
        P += [at(o, (a, 0.03, 0.78), RY(10 if a > .1 else -8)) for o in bottle(M, b, 0, 0, 0, 0.33, 0.042, 'gold')]
    R = random.Random(3)
    P += [at(rb(M, 'gls2', (0.03, 0.03, 0.03), (0, 0, 0), 0.006), (0.1 + 0.085 * math.cos(k * 2.4) * R.random(), 0.02 + 0.085 * math.sin(k * 2.4), 0.94), RZ(k * 37)) for k in range(16)]
    P += [turned(M, 'gls2', [(0, 0.002), (0.03, 0.002), (0.005, 0.008), (0.004, 0.11), (0.022, 0.13), (0.026, 0.22), (0.023, 0.22), (0.018, 0.135)], (0.42 * math.cos(a), -0.2 + 0.42 * math.sin(a), 0.735), None, 18) for a in (0.2, 1.1, 2.2, 3.0, 4.1, 5.2)]
    return P, 'a VIP booth', {}


def b_bar():
    """seven metres of bar: fluted walnut under a black marble top, lit from beneath, a brass rail, taps and a well"""
    M, P, L = Lz(), [], 7.0
    P += [rb(M, 'blk', (L - 0.1, 0.5, 0.1), (0, 0.06, 0.05), 0.004), rb(M, 'ebo', (L - 0.04, 0.5, 0.92), (0, 0.08, 0.55), 0.006)]
    n = 104
    P += [turned(M, 'wal', [(0, 0.12), (0.03, 0.12), (0.032, 0.14), (0.032, 0.97), (0.03, 0.99), (0, 0.99)], (-L / 2 + 0.05 + (L - 0.1) * k / (n - 1), -0.19, 0), None, 10) for k in range(n)]
    P += [rb(M, 'mrb', (L + 0.1, 0.78, 0.055), (0, 0.0, 1.085), 0.012), rb(M, 'gold', (L + 0.11, 0.012, 0.016), (0, -0.392, 1.066), 0.003), rb(M, 'gG', (L - 0.1, 0.012, 0.012), (0, -0.29, 1.045), 0.0), rb(M, 'gP', (L - 0.1, 0.012, 0.012), (0, -0.2, 0.108), 0.0)]
    P.append(pipe(M, 'gold', [(-L / 2 + 0.1, -0.42, 0.2), (L / 2 - 0.1, -0.42, 0.2)], 0.024))
    for k in range(8):
        x = -L / 2 + 0.3 + k * (L - 0.6) / 7
        P += [pipe(M, 'gold', [(x, -0.2, 0.2), (x, -0.42, 0.2)], 0.014), ball(M, 'gold', 0.03, (x, -0.42, 0.2), 14)]
    # behind it: the well, the sink, a beer tower, glasses upside down on a mat, limes
    P += [rb(M, 'stl', (L - 0.3, 0.3, 0.03), (0, 0.42, 0.86), 0.004), rb(M, 'stl', (L - 0.3, 0.02, 0.8), (0, 0.33, 0.45), 0.003)]
    P += sum([bottle(M, ('b1', 'b3', 'b2', 'b4', 'b3', 'b1')[k % 6], -2.6 + k * 0.105, 0.42, 0.875, 0.29, 0.036, ('pap', 'red', 'gold', 'blu', 'wht', 'yel')[k % 6]) for k in range(14)], [])
    P += [turned(M, 'gold', [(0, 0), (0.08, 0), (0.08, 0.012), (0.035, 0.03), (0.03, 0.32), (0, 0.32)], (1.7, 0.08, 1.112), None, 28), rb(M, 'gold', (0.62, 0.075, 0.075), (1.7, 0.08, 1.46), 0.03)]
    for k in range(5):
        x = 1.46 + k * 0.12
        P += [pipe(M, 'gold', [(x, 0.1, 1.45), (x, 0.17, 1.44), (x, 0.18, 1.38)], 0.009), turned(M, ('red', 'blk', 'wht', 'grn', 'yel')[k], [(0, 0), (0.012, 0), (0.02, 0.1), (0.017, 0.15), (0, 0.16)], (x, 0.08, 1.5), None, 14)]
    P += [rb(M, 'rub', (0.62, 0.24, 0.008), (-0.4, 0.18, 1.116), 0.002)] + [turned(M, 'gls2', [(0.034, 0.0), (0.03, 0.1), (0, 0.1)], (-0.65 + (k % 7) * 0.083, 0.12 + (k // 7) * 0.09, 1.12), None, 14) for k in range(14)]
    P += [turned(M, 'gls2', [(0, 0), (0.07, 0), (0.09, 0.09), (0.085, 0.09), (0.065, 0.01)], (0.5, 0.14, 1.112), None, 24)] + [ball(M, 'grn', 0.026, (0.5 + 0.035 * math.cos(k * 1.9), 0.14 + 0.035 * math.sin(k * 1.9), 1.14 + 0.012 * (k % 3)), 12) for k in range(7)]
    P += [rb(M, 'blk', (0.34, 0.28, 0.03), (2.9, 0.2, 1.13), 0.006), at(rb(M, 'scr', (0.32, 0.008, 0.22), (0, 0, 0.12), 0.002), (2.9, 0.1, 1.14), RZ(180) @ RX(-24))]
    return P, 'the bar', {}


def b_backbar():
    """behind it: lit steps of bottles in three arches, fridges under, the crown in neon"""
    M, P, L = Lz(), [], 6.9
    R = random.Random(12)
    P += [rb(M, 'ebo', (L, 0.56, 0.9), (0, 0.02, 0.45), 0.004), rb(M, 'mrb', (L + 0.04, 0.6, 0.04), (0, 0, 0.93), 0.008), rb(M, 'ebo', (L, 0.05, 2.55), (0, 0.285, 2.2), 0.0), rb(M, 'ebo', (L + 0.06, 0.34, 0.14), (0, 0.14, 3.5), 0.014), rb(M, 'gold', (L + 0.08, 0.02, 0.02), (0, -0.035, 3.44), 0.003)]
    for k in range(7):
        x = -L / 2 + 0.5 + k * 0.983
        P += [rb(M, 'gls', (0.9, 0.012, 0.76), (x, -0.285, 0.48), 0.002), rb(M, 'blkm', (0.94, 0.02, 0.04), (x, -0.29, 0.88), 0.003), rb(M, 'blkm', (0.94, 0.02, 0.04), (x, -0.29, 0.09), 0.003), rb(M, 'gold', (0.02, 0.03, 0.4), (x + 0.4, -0.31, 0.5), 0.005), rb(M, 'gB', (0.86, 0.01, 0.014), (x, -0.262, 0.84), 0.0)]
        for z in (0.12, 0.48):
            P.append(rb(M, 'stl', (0.88, 0.03, 0.008), (x, -0.25, z), 0.0))
            for j in range(9):
                P += bottle(M, ('b2', 'b1', 'b3')[(j // 3 + k) % 3], x - 0.36 + j * 0.09, -0.243, z, 0.24, 0.03, ('red', 'wht', 'blu')[(j // 3 + k) % 3])[:2]
    for c, w in ((-2.32, 2.1), (0, 2.3), (2.32, 2.1)):
        P += [rb(M, 'mir', (w - 0.12, 0.01, 2.3), (c, 0.255, 2.2), 0.0)]
        if c:
            for i, z in enumerate((1.12, 1.62, 2.12, 2.62)):
                P += [rb(M, 'gls2', (w - 0.1, 0.26, 0.022), (c, 0.13, z), 0.003), rb(M, ('gP', 'gV', 'gB', 'gV')[i], (w - 0.1, 0.012, 0.014), (c, 0.004, z), 0.0)]
                x = -w / 2 + 0.12
                while x < w / 2 - 0.1:
                    m, h, q, lab = R.choice(('b1', 'b2', 'b3', 'b4', 'b5')), R.uniform(0.26, 0.36), R.uniform(0.033, 0.047), R.choice(('pap', 'red', 'blu', 'gold', 'blk', 'wht'))
                    for _ in range(R.choice((2, 3, 4))):
                        if x < w / 2 - 0.1:
                            P += bottle(M, m, c + x, 0.12, z + 0.012, h, q, lab)
                        x += q * 2 + 0.022
                    x += 0.04
        for s in (-1, 1):
            P.append(rb(M, 'gold', (0.03, 0.3, 2.4), (c + s * w / 2, 0.12, 2.2), 0.006))
    P += crown(M, 'gG', 0.6, (0, 0.2, 2.35), 0.02) + [T(M, 'Velvet Crown', 0.36, 'gP', (0, 0.2, 1.72), font=SCRIPT, d=0.02)] + [glass(M, -0.9 + k * 0.12, 0.05, 0.95, 1.1) for k in range(16)]
    return P, 'the back bar', {}


def b_stool():
    """a bar stool: velvet seat with a low back, gold foot ring"""
    M, P = Lz(), []
    P += [cush(M, 'plum', 0.2, 0.745, 0.83), turned(M, 'gold', [(0, 0.745), (0.17, 0.745), (0.17, 0.725), (0.03, 0.71), (0.03, 0.03), (0.2, 0.015), (0.205, 0), (0, 0)], (0, 0, 0), None, 40), ring(M, 'gold', 0.16, 0.011, (0, 0, 0.3), n=48)]
    P += [pipe(M, 'gold', [(0.16 * math.cos(a), 0.16 * math.sin(a), 0.3), (0.02 * math.cos(a), 0.02 * math.sin(a), 0.3)], 0.008) for a in (0.5, 2.6, 4.7)]
    P += [at(softbox('b', (0.085, 0.06, 0.2), 0.026, 0.03, M['plum']), (0.185 * math.cos(a), 0.185 * math.sin(a), 0.93), RZ(math.degrees(a) + 90)) for a in [math.radians(35 + 110 * k / 5) for k in range(6)]]
    P.append(pipe(M, 'gold', [(0.2 * math.cos(a), 0.2 * math.sin(a), 0.84) for a in [math.radians(28 + 124 * k / 10) for k in range(11)]], 0.008))
    return P, 'a bar stool', {}


def b_high():
    """a standing table, lit round its edge, three stools"""
    M, P = Lz(), []
    P += [turned(M, 'gold', [(0, 0), (0.24, 0), (0.245, 0.012), (0.06, 0.04), (0.04, 0.08), (0.04, 0.98), (0.2, 1.03), (0, 1.04)], (0, 0, 0), None, 40), turned(M, 'mrb', [(0, 1.085), (0.37, 1.085), (0.385, 1.07), (0.385, 1.04), (0, 1.04)], (0, 0, 0), None, 56), ring(M, 'gP', 0.375, 0.008, (0, 0, 1.032), n=56)]
    for k in range(3):
        a = TAU * k / 3 + 0.5
        x, y = 0.6 * math.cos(a), 0.6 * math.sin(a)
        P += [cush(M, 'plum', 0.172, 0.72, 0.79, (x, y, 0), 48), turned(M, 'gold', [(0, 0.72), (0.14, 0.72), (0.03, 0.69), (0.025, 0.03), (0.17, 0.014), (0.175, 0), (0, 0)], (x, y, 0), None, 32), ring(M, 'gold', 0.13, 0.009, (x, y, 0.28), n=40), pipe(M, 'gold', [(x - 0.13, y, 0.28), (x + 0.13, y, 0.28)], 0.007)]
    P += [glass(M, 0.14, 0.05, 1.086, 1.2), glass(M, -0.1, -0.13, 1.086), turned(M, 'bulb', [(0, 0.0), (0.035, 0.0), (0.03, 0.05), (0, 0.055)], (0.0, 0.1, 1.086), None, 18)]
    return P, 'a standing table', {}


def b_dj(mark=True):
    """the booth: a faceted front with the crown in light, two decks, a mixer, a laptop, monitors on arms, headphones"""
    M, P = Lz(), []
    H = 1.08
    F_ = [(-1.4, 0.35), (-1.3, -0.55), (-0.55, -0.85), (0.55, -0.85), (1.3, -0.55), (1.4, 0.35)]
    P.append(loft('fr', [[(x * k, y * k, z) for x, y in F_] for z, k in ((0.05, 0.94), (H - 0.06, 1.0))], M['lac'], closed=False, smooth=False))
    for (a, b) in zip(F_, F_[1:]):
        q = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
        L = math.dist(a, b)
        cx, cy = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        for k in range(int(L / 0.12)):
            u = -L / 2 + 0.06 + k * 0.12
            P.append(at(rb(M, ('gP', 'gV', 'gB')[(k + int(cx * 3)) % 3] if k % 2 else 'gold', (0.02, 0.012, 0.72 - 0.3 * abs(u / L)), (u, -0.02, 0.5), 0.002), (cx * 0.985, cy * 0.985, 0), RZ(q)))
    P += [plan_prism(M, 'mrb', off(F_ + [], 0.05), H - 0.06, H)] + (crown(M, 'gG', 0.22, (0, -0.9, 0.5), 0.012) if mark else [])
    P.append(plan_prism(M, 'blk', [(x * 0.92, y * 0.92) for x, y in F_], 0, 0.06))
    for s in (-1, 1):
        x = s * 0.56
        P += [softbox('dk', (0.42, 0.44, 0.09), 0.012, 0.08, M['blkm'], loc=(x, -0.2, H + 0.055)), turned(M, 'gun', [(0, 0.03), (0.115, 0.03), (0.125, 0.022), (0.125, 0), (0, 0)], (x, -0.26, H + 0.1), None, 48), ring(M, 'gB', 0.122, 0.003, (x, -0.26, H + 0.116), n=56), turned(M, 'scr', [(0, 0.033), (0.045, 0.033)], (x, -0.26, H + 0.1), None, 28), rb(M, 'scr', (0.3, 0.13, 0.004), (x, -0.06, H + 0.103), 0.0), rb(M, 'stl', (0.012, 0.1, 0.004), (x + 0.17, -0.3, H + 0.102), 0.0), rb(M, 'wht', (0.03, 0.014, 0.014), (x + 0.17, -0.31, H + 0.11), 0.003)]
        P += [turned(M, ('gN', 'amb')[j], [(0, 0.01), (0.017, 0.01), (0.017, 0)], (x - 0.165, -0.36 + j * 0.05, H + 0.1), None, 16) for j in range(2)] + [rb(M, ('gR', 'gB', 'gN', 'amb')[j % 4], (0.022, 0.016, 0.006), (x - 0.13 + j * 0.036, -0.405, H + 0.102), 0.001) for j in range(8)]
    P += [softbox('mx', (0.36, 0.42, 0.1), 0.01, 0.08, M['blkm'], loc=(0, -0.2, H + 0.06))]
    for j in range(4):
        x = -0.12 + j * 0.08
        P += [turned(M, 'wht' if i % 2 else 'gun', [(0, 0.022), (0.009, 0.022), (0.012, 0)], (x, -0.04 - i * 0.045, H + 0.11), None, 12) for i in range(5)] + [rb(M, 'blk', (0.005, 0.09, 0.002), (x, -0.32, H + 0.111), 0.0), rb(M, 'wht', (0.022, 0.012, 0.014), (x, -0.30 - 0.012 * j, H + 0.118), 0.002)] + [rb(M, 'gN' if i < 6 else 'gR', (0.008, 0.006, 0.002), (x + 0.028, -0.2 + i * 0.012, H + 0.111), 0.0) for i in range(4 + j)]
    P += [at(o, (0, 0.14, H + 0.18)) for o in [rb(M, 'stl', (0.34, 0.24, 0.016), (0, 0, 0), 0.004), at(rb(M, 'stl', (0.34, 0.01, 0.22), (0, 0, 0.11), 0.003), (0, -0.12, 0.01), RX(14)), at(rb(M, 'scr', (0.32, 0.004, 0.2), (0, 0.008, 0.11), 0.0), (0, -0.12, 0.01), RX(14))]] + [pipe(M, 'stl', [(s * 0.13, 0.14, H), (s * 0.13, 0.14, H + 0.17)], 0.008) for s in (-1, 1)]
    for s in (-1, 1):
        P += [at(o, (s * 1.08, -0.02, H + 0.42), RZ(s * 200)) for o in [softbox('mn', (0.27, 0.26, 0.42), 0.012, 0.08, M['blk']), at(turned(M, 'gun', [(0, 0.004), (0.08, 0.012), (0.095, 0.004), (0.1, 0), (0, 0)], (0, 0, 0), RX(90), 32), (0, -0.131, -0.07)), at(turned(M, 'gold', [(0, 0.008), (0.03, 0.006), (0.034, 0)], (0, 0, 0), RX(90), 24), (0, -0.131, 0.11))]] + [turned(M, 'blkm', [(0.02, 0), (0.02, 0.22)], (s * 1.08, -0.02, H), None, 16)]
    P += [pipe(M, 'blk', [(0.3 + 0.08 * math.cos(a), 0.12, H + 0.035 + 0.1 * math.sin(a)) for a in [math.pi * k / 12 for k in range(13)]], 0.009)] + [cylx(M, 'bkl', 0.04, 0.03, (0.3 + s * 0.078, 0.12, H + 0.045), 24) for s in (-1, 1)]
    return P, 'the DJ booth', {}


def b_floor():
    """the dance floor: glass squares lit from below in a gold frame, flush with the marble"""
    M, P = Lz(), []
    W, L, n, m = 4.0, 5.0, 8, 10
    P += [rb(M, 'blk', (W, L, 0.012), (0, 0, 0.006), 0.0)]
    for i in range(n):
        for j in range(m):
            P.append(rb(M, ('pane1', 'pane2', 'pane3', 'pane2')[(i * 3 + j * 5 + (i * j) % 3) % 4], (W / n - 0.03, L / m - 0.03, 0.014), (-W / 2 + (i + 0.5) * W / n, -L / 2 + (j + 0.5) * L / m, 0.013), 0.002))
    P += [rb(M, 'gold', (W + 0.08, 0.04, 0.022), (0, s * (L / 2 + 0.02), 0.011), 0.003) for s in (-1, 1)] + [rb(M, 'gold', (0.04, L, 0.022), (s * (W / 2 + 0.02), 0, 0.011), 0.003) for s in (-1, 1)]
    return P, 'the dance floor', {}


def b_truss():
    """the lighting truss: a rectangle of box truss with moving heads, cans and two profile spots, on chains"""
    M, P = Lz(), []
    W, L, z = 8.6, 8.0, 0.62
    def run(a, b):
        a, b = V(a), V(b)
        d = (b - a).normalized()
        u = V((0, 0, 1)).cross(d)
        n = round((b - a).length / 0.45)
        c = [a + u * s * 0.13 + V((0, 0, t * 0.13)) for s in (-1, 1) for t in (-1, 1)]
        e = [q + (b - a) for q in c]
        for q, w in zip(c, e):
            P.append(pipe(M, 'stl', [q, w], 0.021))
        for k in range(n):
            t0, t1 = (b - a) * k / n, (b - a) * (k + 1) / n
            for i, j in ((0, 1), (2, 3), (0, 2), (1, 3)):
                P.append(pipe(M, 'stl', [c[i] + (t0 if k % 2 else t1), c[j] + (t1 if k % 2 else t0)], 0.009))
    x, y = W / 2, L / 2
    run((-x, -y, z), (x, -y, z)); run((-x, y, z), (x, y, z)); run((-x, -y, z), (-x, y, z)); run((x, -y, z), (x, y, z)); run((-x, 0.6, z), (x, 0.6, z))
    def head(px, py, m):
        o = [rb(M, 'blkm', (0.26, 0.26, 0.09), (0, 0, z - 0.2), 0.015)] + [rb(M, 'blkm', (0.035, 0.12, 0.26), (s * 0.13, 0, z - 0.36), 0.012) for s in (-1, 1)]
        h = [turned(M, 'blk', [(0, 0.17), (0.07, 0.165), (0.095, 0.1), (0.1, -0.12), (0.09, -0.15), (0, -0.15)], (0, 0, 0), None, 28), turned(M, m, [(0, -0.152), (0.08, -0.152)], (0, 0, 0), None, 28), ring(M, 'gold', 0.1, 0.006, (0, 0, -0.1), n=32)]
        a = math.degrees(math.atan2(-px, 1)) * 0.5
        return [at(q, (px, py, 0)) for q in o + [at(k, (0, 0, z - 0.42), RX(-py * 7) @ RY(px * 6)) for k in h]]
    for i, px in enumerate((-3.6, -1.8, 0, 1.8, 3.6)):
        P.extend(head(px, -y, ('gP', 'gB', 'gW', 'gB', 'gP')[i]))
        P.extend(head(px, 0.6, ('gV', 'gP', 'gG', 'gP', 'gV')[i]))
    for s in (-1, 1):
        for k in range(4):
            py = -2.9 + k * 1.9
            P += [at(o, (s * x, py, z - 0.24), RY(-s * 28)) for o in [turned(M, 'blkm', [(0.1, -0.2), (0.105, -0.2), (0.105, 0.06), (0.06, 0.12), (0, 0.13)], (0, 0, 0), None, 24), turned(M, ('gG', 'gP', 'gV', 'gB')[k], [(0, -0.12), (0.098, -0.12)], (0, 0, 0), None, 24)]]
        for py in (-y, y):
            P.append(pipe(M, 'blkm', [(s * 3, py, z + 0.12), (s * 3, py, 1.35)], 0.012))
    return P, 'the lighting truss', {}


def b_ball():
    """a mirror ball on its motor"""
    M, P, r = Lz(), [], 0.42
    vs, fs = [], []
    n = 26
    for j in range(n):
        a0, a1 = math.pi * j / n, math.pi * (j + 1) / n
        k = max(4, round(TAU * math.sin((a0 + a1) / 2) / (math.pi / n)))
        for i in range(k):
            b0, b1 = TAU * i / k, TAU * (i + 1) / k
            g = 0.06
            A = [(a0 + (a1 - a0) * u, b0 + (b1 - b0) * w) for u, w in ((g, g), (1 - g, g), (1 - g, 1 - g), (g, 1 - g))]
            q = len(vs)
            vs += [(r * math.sin(a) * math.cos(b), r * math.sin(a) * math.sin(b), r + r * math.cos(a)) for a, b in A]
            fs.append((q, q + 1, q + 2, q + 3))
    P += [C.mesh_obj('mir', vs, fs, M['mir']), ball(M, 'blk', r - 0.008, (0, 0, r), 32), turned(M, 'gold', [(0, 0), (0.06, 0), (0.05, 0.05), (0.012, 0.07), (0.012, 0.42), (0, 0.42)], (0, 0, 2 * r - 0.01), None, 20), turned(M, 'blkm', [(0, 0), (0.09, 0), (0.09, 0.16), (0, 0.16)], (0, 0, 2 * r + 0.4), None, 24), pipe(M, 'blkm', [(0, 0, 2 * r + 0.5), (0, 0, 1.75)], 0.012)]
    return P, 'a mirror ball', {}


def b_pend():
    """a pendant: a cage of gold rods round a glass bulb, on a long cord"""
    M, P = Lz(), []
    P += [turned(M, 'gold', [(0, 0.5), (0.05, 0.5), (0.055, 0.46), (0.03, 0.42), (0, 0.42)], (0, 0, 0), None, 24), ring(M, 'gold', 0.17, 0.008, (0, 0, 0.02), n=44), ring(M, 'gold', 0.13, 0.006, (0, 0, 0.2), n=44), turned(M, 'gW', [(0, 0.1), (0.05, 0.115), (0.07, 0.17), (0.06, 0.24), (0.025, 0.32), (0.02, 0.42)], (0, 0, 0), None, 28), pipe(M, 'blk', [(0, 0, 0.5), (0, 0, 3.6)], 0.006)]
    P += [pipe(M, 'gold', [(0.045 * math.cos(a), 0.045 * math.sin(a), 0.46), (0.13 * math.cos(a), 0.13 * math.sin(a), 0.2), (0.17 * math.cos(a), 0.17 * math.sin(a), 0.02)], 0.005) for a in [TAU * k / 14 for k in range(14)]]
    return P, 'a pendant', {}


def b_podium():
    """the small round stage in the Crown Room"""
    M, P, H = Lz(), [], 0.6
    P += [turned(M, 'blk', [(0, 0), (1.05, 0), (1.05, 0.08), (0, 0.08)], (0, 0, 0), None, 72), turned(M, 'lac', [(1.2, H - 0.1), (1.24, H - 0.08), (1.24, H - 0.02), (1.2, H)], (0, 0, 0), None, 72), turned(M, 'deck', [(0, H), (1.2, H)], (0, 0, 0), None, 72), ring(M, 'gold', 1.24, 0.014, (0, 0, H - 0.05), n=80), ring(M, 'gP', 1.12, 0.012, (0, 0, 0.09), n=80), ring(M, 'gold', 0.9, 0.006, (0, 0, H), n=72)]
    n = 26
    P += [at(softbox('pd', (TAU * 1.13 / n * 0.96, 0.1, 0.4), 0.04, 0.06, M['wine']), (1.13 * math.cos(a), 1.13 * math.sin(a), 0.3), RZ(math.degrees(a) + 90)) for a in [TAU * k / n for k in range(n)]]
    return P + pole(M, 0, 0, H, 3.56), 'the small stage', {}


def b_rope():
    """two brass posts and a velvet rope"""
    M, P = Lz(), []
    for s in (-1, 1):
        P.append(turned(M, 'gold', [(0, 0), (0.15, 0), (0.155, 0.012), (0.13, 0.03), (0.03, 0.045), (0.022, 0.06), (0.022, 0.9), (0.034, 0.92), (0.022, 0.94), (0.034, 0.98), (0.0, 1.015)], (s * 0.5, 0, 0), None, 32))
    P += [pipe(M, 'vel', [(-0.46 + 0.92 * k / 16, 0, 0.88 - 0.2 * (1 - (2 * k / 16 - 1) ** 2)) for k in range(17)], 0.022, True)] + [cylx(M, 'gold', 0.026, 0.05, (s * 0.46, 0, 0.875), 18) for s in (-1, 1)]
    return P, 'a velvet rope', {}


def b_sign():
    """a framed neon: Velvet Crown in script under the crown"""
    M, P = Lz(), []
    P += [rb(M, 'lac', (1.5, 0.04, 1.0), (0, 0.04, 0.5), 0.01)] + [rb(M, 'gold', (1.56, 0.05, 0.03), (0, 0.035, z), 0.004) for z in (0.0, 1.0)] + [rb(M, 'gold', (0.03, 0.05, 1.03), (s * 0.765, 0.035, 0.5), 0.004) for s in (-1, 1)]
    P += [T(M, 'Velvet Crown', 0.24, 'gP', (0, -0.012, 0.32), font=SCRIPT, d=0.014)] + crown(M, 'gG', 0.24, (0, -0.008, 0.56), 0.01)
    return P, 'a neon sign', {}


def garment(M, m, x, y, z, w, h, k=0, R=random):
    pr = lambda a, zz, d=0.045: C.superellipse(a, d, 2.4, 20, x, y, zz)
    return [loft('gm', [pr(0.03, z), pr(w * 0.95, z - 0.05), pr(w * 0.86, z - h * 0.35), pr(w * (0.92 + 0.12 * k), z - h * 0.7), pr(w * (1.0 + 0.25 * k), z - h)], M[m], cap_start=True, cap_end=True), pipe(M, 'gold', [(x, y, z - 0.01), (x, y, z + 0.05), (x, y - 0.02, z + 0.075), (x, y + 0.012, z + 0.085)], 0.0035)]


def rail(M, L, H=1.72):
    P = [pipe(M, 'gold', [(-L / 2, 0, H), (L / 2, 0, H)], 0.017)]
    for s in (-1, 1):
        P += [pipe(M, 'gold', [(s * L / 2, 0, H), (s * L / 2, 0, 0.12)], 0.017), pipe(M, 'gold', [(s * L / 2, -0.28, 0.1), (s * L / 2, 0.28, 0.1)], 0.017)] + [turned(M, 'rub', [(0, 0), (0.04, 0.005), (0.04, 0.075), (0, 0.08)], (s * L / 2, q * 0.27, 0), None, 16) for q in (-1, 1)]
    return P


def b_costumes():
    """a rail of stage costumes: sequin gowns, catsuits, tailcoats; feathered headdresses on the shelf, boots under"""
    M, R = Lz(), random.Random(5)
    P = rail(M, 2.9, 1.78)
    for k in range(25):
        x = -1.34 + k * 0.112
        P += [at(q, (x, 0, 0), RZ(82 + R.uniform(-7, 7))) for q in garment(M, ('sq1', 'sq2', 'sq3', 'sq4', 'sq5', 'plum', 'char')[(k * 3) % 7], 0, 0, 1.69, 0.21, (1.35, 1.2, 1.0, 1.3)[k % 4], k % 3, R)]
    P += [rb(M, 'ebo', (2.9, 0.5, 0.03), (0, 0, 2.02), 0.004)] + [pipe(M, 'gold', [(s * 1.45, 0, 1.78), (s * 1.45, 0, 2.02)], 0.014) for s in (-1, 1)]
    for i, m in enumerate(('sq2', 'sq4', 'sq3', 'sq1')):
        x = -1.05 + i * 0.7
        P.append(turned(M, 'gold', [(0.085, 0), (0.095, 0), (0.1, 0.05), (0.09, 0.05)], (x, 0, 2.035), None, 28))
        for k in range(13):
            a = math.radians(-66 + 132 * k / 12)
            f = [(0, 0), (0.012, 0.05), (0.026, 0.18), (0.022, 0.3), (0, 0.36)]
            o = C.mesh_obj('ft', [(sx * q, 0.006 * math.sin(z * 9), z) for sx, L_ in ((1, f), (-1, list(reversed(f[1:-1])))) for q, z in L_], [tuple(range(8))], M[m])
            P.append(at(o, (x, 0.03 - 0.02 * abs(math.sin(a)), 2.07), RY(math.degrees(a))))
    for k in range(8):
        x = -1.15 + k * 0.33
        for s in (-0.055, 0.055):
            P += [turned(M, ('blk', 'rdl', 'sq4', 'blk')[k % 4], [(0.045, 0.1), (0.04, 0.2), (0.05, 0.34), (0.055, 0.42), (0.05, 0.42)], (x + s, 0.06, 0), None, 18), softbox('ft', (0.075, 0.22, 0.07), 0.03, 0.03, M[('blk', 'rdl', 'sq4', 'blk')[k % 4]], loc=(x + s, -0.0, 0.085)), rb(M, 'blk', (0.03, 0.03, 0.07), (x + s, 0.09, 0.035), 0.003), rb(M, 'blk', (0.07, 0.11, 0.035), (x + s, -0.05, 0.02), 0.01)]
    return P, 'the costume rail', {}


def b_coat():
    """the coat check: a wall of coats on numbered hooks, hats above"""
    M, R = Lz(), random.Random(9)
    P = [rb(M, 'wal', (4.5, 0.5, 0.04), (0, 0.05, 1.98), 0.006), pipe(M, 'gold', [(-2.2, 0.03, 1.82), (2.2, 0.03, 1.82)], 0.018), rb(M, 'wal', (4.5, 0.04, 2.0), (0, 0.29, 1.0), 0.0)] + [rb(M, 'wal', (0.04, 0.5, 2.0), (s * 2.23, 0.05, 1.0), 0.004) for s in (-1, 0, 1)]
    for k in range(36):
        x = -2.1 + k * 0.118
        if abs(x) < 0.07 or k % 9 == 4:
            continue
        P += [at(q, (x, 0.03, 0), RZ(86 + R.uniform(-6, 6))) for q in garment(M, ('char', 'tan', 'bkl', 'crm', 'plum', 'char', 'wine')[k * 5 % 7], 0, 0, 1.73, 0.24, R.uniform(0.95, 1.3), 0, R)]
    for k in range(7):
        x = -1.9 + k * 0.62
        P.append(turned(M, ('char', 'tan', 'blk', 'crm')[k % 4], [(0, 0.12), (0.07, 0.125), (0.085, 0.1), (0.09, 0.02), (0.17, 0.012), (0.175, 0.004), (0.09, 0.0)], (x, 0.03, 2.0), None, 36))
    return P, 'the coats', {}


def b_till():
    """the counter: panelled walnut, a marble top, the till, a card reader, a stamp and its pad"""
    M, P = Lz(), []
    P += [rb(M, 'wal', (1.9, 0.6, 0.98), (0, 0, 0.5), 0.006), rb(M, 'mrb', (2.0, 0.72, 0.045), (0, 0, 1.01), 0.01), rb(M, 'gG', (1.8, 0.01, 0.012), (0, -0.31, 0.975), 0.0)] + [rb(M, 'ebo', (0.55, 0.02, 0.72), (-0.62 + k * 0.62, -0.305, 0.5), 0.012) for k in range(3)] + [rb(M, 'gold', (0.5, 0.012, 0.012), (-0.62 + k * 0.62, -0.318, z), 0.002) for k in range(3) for z in (0.17, 0.83)]
    P += [rb(M, 'blkm', (0.42, 0.4, 0.1), (0.55, 0.06, 1.085), 0.008), rb(M, 'stl', (0.38, 0.006, 0.07), (0.55, 0.265, 1.085), 0.002), at(softbox('sc', (0.36, 0.03, 0.26), 0.01, 0.06, M['blk']), (0.55, 0.05, 1.3), RX(18)), at(rb(M, 'scr', (0.33, 0.004, 0.23), (0, 0.018, 0), 0.0), (0.55, 0.05, 1.3), RX(18))]
    P += [at(softbox('cr', (0.08, 0.15, 0.03), 0.01, 0.03, M['blk']), (0.05, -0.12, 1.06), RX(12)), turned(M, 'ebo', [(0, 0), (0.025, 0), (0.025, 0.02), (0.009, 0.035), (0.016, 0.085), (0, 0.095)], (-0.25, -0.1, 1.033), None, 18), rb(M, 'red', (0.11, 0.08, 0.015), (-0.4, -0.1, 1.04), 0.004), rb(M, 'gold', (0.24, 0.05, 0.09), (-0.7, -0.24, 1.075), 0.004), T(M, 'WELCOME', 0.036, 'blk', (-0.7, -0.268, 1.075), d=0.001)]
    return P, 'the till', {}


def b_vanity():
    """a dressing table: a mirror framed in bulbs, brushes, palettes, bottles, a wig on a stand"""
    M, P, R = Lz(), [], random.Random(4)
    P += [rb(M, 'wtl', (1.6, 0.52, 0.04), (0, 0, 0.76), 0.008)] + [rb(M, 'wtl', (0.4, 0.48, 0.7), (s * 0.58, 0.01, 0.37), 0.006) for s in (-1, 1)] + [o for s in (-1, 1) for k in range(3) for o in (rb(M, 'wtl', (0.37, 0.014, 0.2), (s * 0.58, -0.236, 0.14 + k * 0.225), 0.004), ball(M, 'gold', 0.012, (s * 0.58, -0.255, 0.14 + k * 0.225), 12))]
    P += [rb(M, 'wtl', (1.5, 0.05, 1.05), (0, 0.24, 1.36), 0.012), rb(M, 'mir', (1.2, 0.006, 0.8), (0, 0.212, 1.36), 0.002)]
    for k in range(11):
        P += [ball(M, 'bulb', 0.028, (-0.66 + k * 0.132, 0.195, z), 16) for z in (0.9, 1.82)]
    P += [ball(M, 'bulb', 0.028, (s * 0.67, 0.195, 1.04 + k * 0.128), 16) for s in (-1, 1) for k in range(6)]
    for k in range(9):
        x = -0.68 + k * 0.05
        P += [turned(M, ('pnk', 'gold', 'blk', 'red')[k % 4], [(0, 0), (0.012, 0), (0.012, 0.045), (0.009, 0.06), (0, 0.065)], (x, 0.1 + 0.03 * (k % 2), 0.78), None, 12)]
    P += [turned(M, 'gls2', [(0.035, 0), (0.04, 0.1), (0.037, 0.1), (0.032, 0.01), (0, 0.01)], (0.18, 0.12, 0.78), None, 20)] + [pipe(M, ('ebo', 'gold', 'pnk')[k % 3], [(0.18 + 0.01 * math.cos(k), 0.12 + 0.01 * math.sin(k), 0.79), (0.18 + 0.045 * math.cos(k), 0.12 + 0.045 * math.sin(k), 0.96)], 0.0045) for k in range(9)]
    P += [rb(M, 'blk', (0.24, 0.13, 0.014), (-0.1, -0.08, 0.787), 0.003)] + [rb(M, ('pnk', 'pur', 'gold', 'red', 'tan', 'blu', 'crm', 'wine')[k], (0.05, 0.05, 0.004), (-0.185 + (k % 4) * 0.057, -0.11 + (k // 4) * 0.058, 0.795), 0.001) for k in range(8)]
    P += [turned(M, 'crm', [(0, 0), (0.09, 0), (0.09, 0.012), (0.02, 0.02), (0.03, 0.11), (0.05, 0.14), (0.078, 0.2), (0.085, 0.27), (0.06, 0.33), (0, 0.345)], (0.55, 0.06, 0.78), None, 28)]
    for k in range(40):
        a = TAU * k / 40
        if 4.1 < a < 5.35:
            continue
        P.append(pipe(M, 'wine', [(0.55 + 0.02 * math.cos(a), 0.06 + 0.02 * math.sin(a), 1.135), (0.55 + 0.085 * math.cos(a), 0.06 + 0.09 * math.sin(a), 1.07), (0.55 + 0.1 * math.cos(a), 0.06 + 0.1 * math.sin(a), 0.95), (0.55 + (0.095 + 0.015 * math.sin(k * 2.1)) * math.cos(a), 0.06 + 0.1 * math.sin(a), 0.83 + 0.02 * math.sin(k))], 0.0085, True))
    return P, 'a dressing table', {}


def b_pouf():
    """a round velvet stool"""
    M = Lz()
    return [cush(M, 'plum', 0.22, 0.3, 0.44), turned(M, 'gold', [(0.2, 0.3), (0.205, 0.3), (0.205, 0.27), (0, 0.27)], (0, 0, 0), None, 40)] + [pipe(M, 'gold', [(0.15 * math.cos(a), 0.15 * math.sin(a), 0.28), (0.19 * math.cos(a), 0.19 * math.sin(a), 0.0)], 0.011) for a in (0.78, 2.35, 3.92, 5.5)], 'a stool', {}


def b_cams():
    """six security screens on the wall and the recorder under them"""
    M, P = Lz(), []
    R = random.Random(2)
    for i in range(3):
        for j in range(2):
            x, z = (i - 1) * 0.76, 0.42 + j * 0.47
            P += [softbox('m', (0.74, 0.05, 0.45), 0.008, 0.1, M['blk'], loc=(x, 0.02, z)), rb(M, 'cam', (0.7, 0.004, 0.41), (x, -0.007, z), 0.0)]
            # a picture on each: a floor line, a counter, a few figures
            P += [rb(M, 'blk', (0.68, 0.002, 0.006), (x, -0.0105, z - 0.06 + 0.02 * i), 0.0), rb(M, 'gun', (0.2 + 0.1 * j, 0.002, 0.07), (x - 0.15 + 0.12 * i, -0.0108, z - 0.1), 0.0)]
            for k in range(3 + i):
                px = x - 0.28 + R.random() * 0.56
                P += [rb(M, 'blk', (0.03, 0.002, 0.1), (px, -0.0112, z - 0.08), 0.0), cyly(M, 'blk', 0.013, 0.002, (px, -0.0112, z - 0.015), 12, 0.0005)]
            P.append(cyly(M, 'gR', 0.007, 0.002, (x + 0.32, -0.0115, z + 0.18), 10, 0.0004))
    P += [rb(M, 'blkm', (0.6, 0.09, 0.09), (0, 0.0, 0.08), 0.004)] + [rb(M, 'gN', (0.01, 0.003, 0.006), (-0.24 + k * 0.03, -0.047, 0.08), 0.0) for k in range(6)]
    return P, 'the camera wall', {}


def b_humidor():
    """a humidor cabinet: glass doors, cedar trays of cigars, a hygrometer"""
    M, P = Lz(), []
    P += [rb(M, 'ebo', (1.24, 0.44, 0.4), (0, 0, 0.2), 0.008), rb(M, 'ebo', (1.24, 0.03, 1.7), (0, 0.205, 1.25), 0.0), rb(M, 'ebo', (1.3, 0.48, 0.07), (0, 0, 2.12), 0.012)] + [rb(M, 'ebo', (0.04, 0.44, 1.7), (s * 0.6, 0, 1.25), 0.004) for s in (-1, 1)]
    for k in range(6):
        z = 0.44 + k * 0.275
        P += [at(o, (0, 0.02, z), RX(12)) for o in [rb(M, 'oak', (1.14, 0.36, 0.02), (0, 0, 0), 0.002)] + [cyly(M, 'tan' if (j // 7 + k) % 2 else 'ebo', 0.0098, 0.15, (-0.53 + j * 0.0365, 0, 0.022), 10, 0.003) for j in range(30)] + [cyly(M, ('gold', 'red')[(j // 7 + k) % 2], 0.0102, 0.016, (-0.53 + j * 0.0365, -0.05, 0.022), 10, 0.0005) for j in range(30)]] + [rb(M, 'gW', (1.1, 0.01, 0.01), (0, -0.16, z + 0.25), 0.0)]
    for s in (-1, 1):
        P += [rb(M, 'gls', (0.55, 0.008, 1.6), (s * 0.29, -0.215, 1.25), 0.0), rb(M, 'gold', (0.012, 0.03, 0.4), (s * 0.05, -0.24, 1.25), 0.004)] + [rb(M, 'ebo', (0.05, 0.03, 1.7), (s * 0.29 + q * 0.265, -0.215, 1.25), 0.004) for q in (-1, 1)] + [rb(M, 'ebo', (0.58, 0.03, 0.06), (s * 0.29, -0.215, z), 0.004) for z in (0.43, 2.07)] + [rb(M, 'ebo', (0.52, 0.02, 0.3), (s * 0.29, -0.225, 0.2), 0.01), ball(M, 'gold', 0.014, (s * 0.07, -0.245, 0.2), 12)]
    return P, 'the humidor', {}


def b_crates():
    """crates and cartons of stock: beer, spirits, mixers"""
    M, P = Lz(), []
    for k, (x, z, m) in enumerate(((-0.45, 0, 'red'), (-0.45, 0.31, 'red'), (0.02, 0, 'blu'), (0.02, 0.31, 'yel'), (0.49, 0, 'blu'))):
        P += [rb(M, m, (0.44, 0.34, 0.03), (x, 0, z + 0.02), 0.004)] + [rb(M, m, (0.44, 0.022, 0.27), (x, s * 0.17, z + 0.15), 0.006) for s in (-1, 1)] + [rb(M, m, (0.022, 0.34, 0.27), (x + s * 0.21, 0, z + 0.15), 0.006) for s in (-1, 1)] + [rb(M, 'blk', (0.13, 0.026, 0.04), (x, -0.172, z + 0.22), 0.006)]
        P += [o for i in range(5) for j in range(4) for o in bottle(M, ('b1', 'b2')[k % 2], x - 0.16 + i * 0.08, -0.12 + j * 0.08, z + 0.04, 0.25, 0.03, 'wht', 'stl')[:2]]
    P += [rb(M, 'oak', (0.42, 0.34, 0.3), (0.49, 0, 0.47), 0.01), T(M, 'GLASS', 0.07, 'blk', (0.49, -0.172, 0.5), d=0.001), rb(M, 'band', (0.42, 0.345, 0.05), (0.49, 0, 0.47), 0.001)]
    return P, 'crates', {}


def bills(M, x, y, z, n, rz=0):
    P = []
    for k in range(n):
        P += [at(o, (x, y, z + k * 0.0165), RZ(rz + (k * 37 % 7) - 3)) for o in [rb(M, 'cash', (0.156, 0.066, 0.0155), (0, 0, 0.008), 0.0015), rb(M, 'band', (0.03, 0.067, 0.0162), (0, 0, 0.008), 0.0005)]]
    return P


def b_count():
    """the counting table: banded stacks, a note counter, bags, a ledger under a green lamp"""
    M, P = Lz(), []
    P += [rb(M, 'stl', (2.4, 1.15, 0.045), (0, 0, 0.8), 0.006)] + [rb(M, 'blkm', (0.06, 0.06, 0.78), (sx * 1.12, sy * 0.5, 0.39), 0.004) for sx in (-1, 1) for sy in (-1, 1)] + [rb(M, 'blkm', (2.2, 0.03, 0.05), (0, sy * 0.5, 0.2), 0.003) for sy in (-1, 1)]
    for i in range(6):
        for j in range(3):
            P += bills(M, -1.02 + i * 0.175, -0.05 + j * 0.085, 0.823, (9, 7, 11, 6, 8, 4)[(i + j * 2) % 6])
    P += [softbox('nc', (0.3, 0.26, 0.24), 0.03, 0.05, M['wht'], loc=(0.35, 0.1, 0.945)), at(rb(M, 'gun', (0.2, 0.012, 0.13), (0, 0, 0), 0.003), (0.35, -0.03, 1.02), RX(-24)), rb(M, 'gN', (0.08, 0.004, 0.03), (0.42, -0.032, 0.9), 0.0), rb(M, 'gun', (0.2, 0.1, 0.02), (0.35, -0.08, 0.845), 0.003)] + bills(M, 0.35, -0.09, 0.856, 2) + bills(M, 0.35, 0.1, 1.066, 1)
    P += [turned(M, 'gold', [(0, 0), (0.09, 0), (0.09, 0.015), (0.012, 0.03), (0.012, 0.36), (0, 0.36)], (0.85, 0.35, 0.822), None, 24), loft('sh', [C.superellipse(a, b, 3, 28, 0.85, 0.28, z) for a, b, z in ((0.15, 0.07, 1.14), (0.12, 0.05, 1.2), (0.05, 0.03, 1.215))], M['grn'], cap_end=True), rb(M, 'gW', (0.2, 0.04, 0.02), (0.85, 0.28, 1.145), 0.006), rb(M, 'oxb', (0.42, 0.3, 0.02), (0.85, -0.12, 0.833), 0.004)] + [rb(M, 'pap', (0.2, 0.28, 0.014), (0.85 + s * 0.102, -0.12, 0.85), 0.002) for s in (-1, 1)] + [rb(M, 'blk', (0.16, 0.002, 0.0006), (0.85 + s * 0.102, -0.23 + k * 0.022, 0.8575), 0.0) for s in (-1, 1) for k in range(11)]
    P += [loft('bag', [C.superellipse(a, b, 2.6, 26, -0.55, -0.38, z) for a, b, z in ((0.17, 0.11, 0.823), (0.2, 0.13, 0.87), (0.17, 0.11, 1.0), (0.06, 0.05, 1.09), (0.1, 0.07, 1.14))], M['char'], cap_start=True)]
    return P, 'the counting table', {}


def b_safe():
    """a floor safe: a thick door, five-spoke handle, dial and keypad"""
    M, P = Lz(), []
    P += [softbox('sf', (0.86, 0.72, 1.3), 0.02, 0.14, M['gun'], loc=(0, 0.03, 0.68)), softbox('dr', (0.74, 0.08, 1.16), 0.014, 0.12, M['blkm'], loc=(0, -0.345, 0.68)), rb(M, 'gold', (0.7, 0.006, 1.12), (0, -0.387, 0.68), 0.002), rb(M, 'blkm', (0.685, 0.008, 1.105), (0, -0.389, 0.68), 0.002), cyly(M, 'chr', 0.05, 0.08, (0.05, -0.42, 0.72), 28)]
    P += [pipe(M, 'chr', [(0.05, -0.45, 0.72), (0.05 + 0.15 * math.cos(a), -0.46, 0.72 + 0.15 * math.sin(a))], 0.011) for a in [TAU * k / 5 + 0.3 for k in range(5)]] + [ball(M, 'chr', 0.02, (0.05 + 0.15 * math.cos(a), -0.46, 0.72 + 0.15 * math.sin(a)), 14) for a in [TAU * k / 5 + 0.3 for k in range(5)]]
    P += [cyly(M, 'chr', 0.045, 0.04, (0.05, -0.41, 0.98), 36), rb(M, 'blk', (0.12, 0.02, 0.17), (-0.2, -0.4, 0.9), 0.006)] + [rb(M, 'wht', (0.024, 0.006, 0.024), (-0.235 + (k % 3) * 0.035, -0.412, 0.95 - (k // 3) * 0.035), 0.003) for k in range(12)] + [cylx(M, 'chr', 0.02, 0.06, (0.39, -0.35, z), 16) for z in (0.3, 0.68, 1.06)] + [rb(M, 'blk', (0.1, 0.1, 0.04), (sx * 0.34, sy * 0.27, 0.02), 0.004) for sx in (-1, 1) for sy in (-1, 1)]
    return P, 'a safe', {}


# =============================================================================== Lyman Records
def b_logo():
    """the label's name on the wall: brass letters over a record, light behind"""
    M, P = Lz(), []
    W = 3.6
    n = 40
    P += [rb(M, 'ebo', (W, 0.03, 1.5), (0, 0.05, 0.75), 0.004)] + [rb(M, 'wal', (0.05, 0.03, 1.5), (-W / 2 + (k + 0.5) * W / n, 0.025, 0.75), 0.004) for k in range(n)] + [rb(M, 'gW', (W, 0.012, 0.012), (0, 0.03, z), 0.0) for z in (-0.01, 1.51)]
    P += [at(turned(M, 'lac', [(0, 0.02), (0.44, 0.02), (0.45, 0.012), (0.45, 0)], (0, 0, 0), RX(90), 72), (-1.18, 0.0, 0.75)), at(turned(M, 'gold', [(0, 0.024), (0.15, 0.024), (0.155, 0.02), (0.155, 0)], (0, 0, 0), RX(90), 48), (-1.18, 0.0, 0.75)), at(turned(M, 'blk', [(0, 0.027), (0.02, 0.027), (0.02, 0)], (0, 0, 0), RX(90), 20), (-1.18, 0, 0.75))] + [ring(M, 'gun', r, 0.0022, (-1.18, -0.02, 0.75), RX(90), 72) for r in [0.18 + k * 0.021 for k in range(12)]] + [ring(M, 'gG', 0.475, 0.008, (-1.18, 0.0, 0.75), RX(90), 72)]
    P += [T(M, 'LYMAN', 0.62, 'gold', (0.52, -0.02, 0.92), font=DECO, d=0.04, sp=1.1), T(M, 'R E C O R D S', 0.24, 'gG', (0.52, -0.01, 0.4), font=DECO, d=0.02), rb(M, 'gold', (1.9, 0.02, 0.012), (0.52, 0.0, 0.63), 0.002)]
    return P, 'the name on the wall', {}


def b_recept():
    """the reception desk: a sweep of black marble on ribbed walnut, a brass foot, two screens, a bell, flowers"""
    M, P = Lz(), []
    W = 3.5
    arc = lambda y0, k=0.28: [(-W / 2 + W * i / 40, y0 + k * (2 * i / 40 - 1) ** 2) for i in range(41)]
    f, b = arc(-0.42), arc(0.12)
    P.append(plan_prism(M, 'ebo', f + b[::-1], 0.08, 1.02))
    P.append(plan_prism(M, 'gold', off(f + b[::-1], -0.03), 0, 0.08))
    P.append(plan_prism(M, 'mrb', off(f + b[::-1], 0.05), 1.06, 1.11))
    P.append(pipe(M, 'gG', [(x, y - 0.01, 1.04) for x, y in f], 0.009))
    P += [turned(M, 'wal', [(0, 0.09), (0.026, 0.09), (0.028, 0.11), (0.028, 1.0), (0, 1.02)], (x, y - 0.012, 0), None, 10) for x, y in [(-W / 2 + 0.03 + (W - 0.06) * k / 66, -0.42 + 0.28 * (2 * (0.03 + (W - 0.06) * k / 66) / W - 1) ** 2) for k in range(67)]]
    P += [rb(M, 'wal', (2.9, 0.5, 0.035), (0, 0.3, 0.76), 0.006), T(M, 'LYMAN RECORDS', 0.17, 'gold', (0, -0.47, 0.62), font=DECO, d=0.02, sp=1.2)]
    for s in (-1, 1):
        P += [softbox('mo', (0.56, 0.03, 0.33), 0.008, 0.08, M['blk'], loc=(s * 0.55, 0.22, 1.02)), rb(M, 'scr', (0.54, 0.004, 0.31), (s * 0.55, 0.237, 1.02), 0.0), rb(M, 'stl', (0.05, 0.03, 0.12), (s * 0.55, 0.2, 0.83), 0.004), rb(M, 'stl', (0.2, 0.16, 0.012), (s * 0.55, 0.22, 0.785), 0.003), rb(M, 'blk', (0.42, 0.13, 0.016), (s * 0.55, 0.45, 0.785), 0.004)]
    P += [turned(M, 'gold', [(0, 0.055), (0.012, 0.055), (0.012, 0.045), (0.04, 0.035), (0.045, 0.01), (0.05, 0)], (0.95, -0.12, 1.112), None, 28), turned(M, 'lac', [(0, 0), (0.06, 0), (0.09, 0.08), (0.06, 0.2), (0.07, 0.24), (0.06, 0.24), (0.05, 0.2)], (-1.35, 0.0, 1.112), None, 32)]
    R = random.Random(6)
    for k in range(17):
        a, l, h = R.random() * TAU, R.uniform(0.05, 0.2), R.uniform(0.3, 0.52)
        x, y = -1.35 + l * math.cos(a), l * math.sin(a)
        P += [pipe(M, 'grn', [(-1.35, 0, 1.33), (-1.35 + l * 0.4 * math.cos(a), l * 0.4 * math.sin(a), 1.2 + h * 0.6), (x, y, 1.12 + h)], 0.0035, True)] + [at(turned(M, 'wtl', [(0.004, 0), (0.028, 0.012), (0.04, 0.034), (0.034, 0.036), (0.016, 0.018), (0, 0.02)], (0, 0, 0), None, 14), (x, y, 1.12 + h), RX(R.uniform(-30, 30)) @ RY(R.uniform(-30, 30)))]
    return P, 'the reception desk', {}


def award(M, x, z, m, title, w=0.62, h=0.78):
    c = z + h * 0.6
    P = [rb(M, 'ebo', (w, 0.035, h), (x, 0.02, z + h / 2), 0.006), rb(M, 'vel' if m == 'gdsc' else 'char', (w - 0.07, 0.006, h - 0.07), (x, 0.0, z + h / 2), 0.0), rb(M, 'gls', (w - 0.07, 0.004, h - 0.07), (x, -0.016, z + h / 2), 0.0)]
    P += [at(turned(M, m, [(0.02, 0.005), (0.21, 0.005), (0.215, 0)], (0, 0, 0), RX(90), 64), (x, -0.003, c)), at(turned(M, 'pap', [(0.018, 0.0062), (0.07, 0.0062)], (0, 0, 0), RX(90), 40), (x, -0.003, c))] + [ring(M, m, r, 0.0011, (x, -0.0085, c), RX(90), 56) for r in (0.09, 0.108, 0.126, 0.144, 0.162, 0.18, 0.198)]
    P += [rb(M, m, (0.34, 0.004, 0.11), (x, -0.006, z + 0.12), 0.002), T(M, title, 0.028, 'blk', (x, -0.0088, z + 0.135), d=0.0008), T(M, 'LYMAN RECORDS', 0.018, 'blk', (x, -0.0088, z + 0.095), d=0.0008)]
    return P


def awards(seed, cols, names):
    def f():
        """framed gold and platinum records under a picture light"""
        M, P = Lz(), []
        for i, nm in enumerate(names):
            x, z = (i % cols - (cols - 1) / 2) * 0.72, (i // cols) * 0.88
            P += award(M, x, z, 'gdsc' if (i + seed) % 3 else 'plat', nm)
        top = ((len(names) - 1) // cols) * 0.88 + 0.9
        P += [cylx(M, 'gold', 0.02, cols * 0.5, (0, -0.13, top), 18), rb(M, 'gW', (cols * 0.48, 0.02, 0.008), (0, -0.13, top - 0.019), 0.0)] + [pipe(M, 'gold', [(s * cols * 0.18, 0.02, top - 0.04), (s * cols * 0.18, -0.05, top + 0.03), (s * cols * 0.18, -0.13, top)], 0.007, True) for s in (-1, 1)]
        return P, 'gold and platinum records', {}
    return f


b_award1 = awards(0, 3, ['DION L.', 'BLOCK SUMMER', 'NO SLEEP'])
b_award2 = awards(1, 3, ['CROWN TALK', 'RIVERSIDE', 'LE CHIEN', 'NIGHT SHIFT', 'GOLD TEETH', 'EMPIRE AVE'])
b_award3 = awards(2, 2, ['HOMETEAM', 'SUNDAY BEST'])


def b_ssl():
    """Studio A's desk: 48 channels in a gentle curve, a meter bridge, a centre section, two screens, near and far speakers"""
    M, P = Lz(), []
    W, H, R_ = 4.1, 0.74, 7.5
    def cv(o):                                               # cut a long piece across first, or it stays straight and hides what follows the bend
        xs = sorted(v.co.x for v in o.data.vertices)
        if xs[-1] - xs[0] > 0.5 and max(b - a for a, b in zip(xs, xs[1:])) > 0.2:
            bm = bmesh.new()
            bm.from_mesh(o.data)
            n = int((xs[-1] - xs[0]) / 0.09)
            for i in range(1, n):
                bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(xs[0] + (xs[-1] - xs[0]) * i / n, 0, 0), plane_no=(1, 0, 0))
            bm.to_mesh(o.data)
            bm.free()
        return DI.curved(o, R_)
    P += [cv(softbox('arm', (W, 0.12, 0.07), 0.03, 0.08, M['bkl'], loc=(0, -0.62, H - 0.01))), cv(rb(M, 'gun', (W, 0.62, 0.05), (0, -0.27, H), 0.004)), cv(at(rb(M, 'gun', (W, 0.56, 0.05), (0, 0, 0), 0.004), (0, 0.25, H + 0.13), RX(28))), cv(rb(M, 'wal', (W + 0.04, 0.16, 0.42), (0, 0.56, H + 0.25), 0.01)), cv(rb(M, 'blk', (W - 0.1, 0.7, 0.5), (0, 0.12, H - 0.33), 0.01))]
    for s in (-1, 1):
        P += [cv(rb(M, 'wal', (0.05, 1.3, 0.72), (s * (W / 2 + 0.02), 0.02, 0.38), 0.01)), cv(rb(M, 'wal', (0.05, 1.3, 0.18), (s * (W / 2 + 0.02), 0.02, H + 0.05), 0.02))]
    n = 48
    rnd = random.Random(7)
    for k in range(n):
        x = (k - (n - 1) / 2) * 0.076 + (0.22 if k >= n / 2 else -0.22)
        lv = rnd.random()
        P += [cv(rb(M, 'blk', (0.005, 0.13, 0.002), (x, -0.44, H + 0.026), 0.0)), cv(rb(M, 'wht' if k % 8 else 'red', (0.018, 0.032, 0.014), (x, -0.49 + 0.1 * rnd.random(), H + 0.033), 0.003)), cv(rb(M, 'pap', (0.06, 0.018, 0.001), (x, -0.545, H + 0.026), 0.0))]
        P += [cv(rb(M, c if rnd.random() < 0.4 else 'stl', (0.018, 0.011, 0.007), (x, -0.33 + j * 0.02, H + 0.028), 0.001)) for j, c in enumerate(('gR', 'amb', 'gN', 'gB'))]
        for j in range(3):
            P.append(cv(turned(M, ('red', 'grn', 'blu')[j], [(0, 0.016), (0.008, 0.016), (0.0105, 0)], (x, -0.21 + j * 0.05, H + 0.025), None, 10)))
        for j in range(7):
            t = -0.24 + j * 0.075
            P.append(cv(at(turned(M, ('red', 'grn', 'blu', 'blk', 'stl', 'wht', 'yel')[(j + k // 8) % 7], [(0, 0.016), (0.008, 0.016), (0.0105, 0)], (0, 0, 0), None, 10), (x, 0.25 + t * math.cos(math.radians(28)), H + 0.156 + t * math.sin(math.radians(28))), RX(28))))
        P.append(cv(rb(M, 'blk', (0.05, 0.004, 0.18), (x, 0.478, H + 0.33), 0.0)))
        P += [cv(rb(M, 'gN' if j < 7 else 'amb' if j < 9 else 'gR', (0.034, 0.002, 0.009), (x, 0.475, H + 0.255 + j * 0.0145), 0.0)) for j in range(int(3 + lv * 8))]
    P += [rb(M, 'blkm', (0.36, 0.5, 0.012), (0, -0.3, H + 0.03), 0.003), ball(M, 'gR', 0.022, (0.1, -0.42, H + 0.036), 16), turned(M, 'gold', [(0, 0.03), (0.03, 0.03), (0.034, 0.024), (0.036, 0)], (-0.09, -0.4, H + 0.036), None, 28)] + [rb(M, ('gR', 'gN', 'amb', 'gB')[(i + j) % 4], (0.022, 0.016, 0.007), (-0.13 + i * 0.036, -0.28 + j * 0.032, H + 0.038), 0.001) for i in range(8) for j in range(5)]
    for s in (-1, 1):                                        # screens over the bridge, a waveform on each; speakers on it
        x = s * 0.48
        S = [softbox('mn', (0.88, 0.035, 0.42), 0.008, 0.1, M['blk']), rb(M, 'scr', (0.86, 0.003, 0.4), (0, -0.0185, 0), 0.0)]
        for r in range(8):
            q = random.Random(r + s * 11)
            for i in range(66):
                S.append(rb(M, ('gP', 'gN', 'amb', 'gB', 'gV')[(r + (s > 0)) % 5], (0.007, 0.001, 0.004 + 0.034 * abs(math.sin(i * 0.31 + r) * math.cos(i * 0.09)) * q.uniform(0.4, 1)), (-0.39 + i * 0.012, -0.0205, -0.165 + r * 0.047), 0.0))
        P += [at(o, (x, 0.55, H + 0.76), RZ(-s * 5)) for o in S] + [pipe(M, 'blkm', [(x, 0.58, H + 0.46), (x, 0.58, H + 0.7)], 0.018)]
        P += [cv(at(o, (s * 1.32, 0.52, H + 0.46), RZ(-s * 7))) for o in DI.speaker(M, 0, 0, 0, 0.26, 0.42, 0.28)] + [cv(at(o, (s * 1.75, 0.5, H + 0.46), RZ(-s * 11))) for o in DI.speaker(M, 0, 0, 0, 0.21, 0.33, 0.24, 0, 0.055)]
    P += [cv(T(M, 'LYMAN  A', 0.06, 'gold', (1.75, 0.476, H + 0.09), d=0.003))]
    return P, "Studio A's mixing desk", {}


def b_rack():
    """a rack of outboard: compressors with needle meters, a tape machine on top"""
    M, P = Lz(), []
    P += [rb(M, 'wal', (0.05, 0.6, 1.24), (x, 0, 0.62), 0.008) for x in (-0.76, 0, 0.76)] + [rb(M, 'wal', (1.58, 0.6, 0.05), (0, 0, z), 0.008) for z in (0.03, 1.24)] + [rb(M, 'blk', (1.5, 0.05, 1.2), (0, 0.25, 0.63), 0.0)]
    for s in (-1, 1):
        for k in range(8):
            z = 0.125 + k * 0.142
            m = ('gun', 'blkm', 'stl', 'bll', 'gun', 'crm', 'blkm', 'rdl')[(k + (s > 0) * 3) % 8]
            P += [rb(M, m, (0.68, 0.03, 0.134), (s * 0.38, -0.26, z), 0.003)]
            for j in range(2 if k % 2 else 1):
                mx = s * 0.38 + (0.2 if j else -0.22)
                P += [rb(M, 'gW', (0.12, 0.004, 0.075), (mx, -0.277, z + 0.012), 0.002), at(rb(M, 'blk', (0.002, 0.002, 0.055), (0, 0, 0.027), 0.0), (mx, -0.2805, z - 0.018), RY(-30 + (k * 23 + j * 11) % 50))]
            P += [cyly(M, 'blk' if m != 'blkm' else 'wht', 0.017, 0.026, (s * 0.38 - 0.1 + j * 0.052, -0.288, z), 18, 0.003) for j in range(5 if k % 2 == 0 else 4)] + [cyly(M, 'gR', 0.005, 0.004, (s * 0.38 + 0.31, -0.278, z + 0.03), 10, 0.0005)]
    P += [softbox('tp', (0.9, 0.5, 0.16), 0.02, 0.1, M['stl'], loc=(-0.2, 0, 1.345))] + [turned(M, 'stl' if j else 'gun', [(0.02, 0.03 - j * 0.006), (0.125, 0.03 - j * 0.006), (0.13, 0.006), (0.13, 0)], (-0.2 + s * 0.2, 0.05, 1.426), None, 44) for s in (-1, 1) for j in range(2)] + [turned(M, 'ebo', [(0.03, 0.028), (0.03 + 0.03 * (2 + s), 0.028)], (-0.2 + s * 0.2, 0.05, 1.427), None, 36) for s in (-1, 1)] + [rb(M, 'gun', (0.2, 0.07, 0.04), (-0.2, -0.16, 1.44), 0.006)] + [rb(M, ('gR', 'wht', 'wht', 'gN')[k], (0.03, 0.02, 0.012), (-0.27 + k * 0.045, -0.222, 1.43), 0.002) for k in range(4)]
    return P, 'the outboard rack', {}


def drum(M, m, r, d, loc, rot, lugs=8, head='skin'):
    P = [turned(M, m, [(r, 0), (r, d)], (0, 0, 0), None, 48), turned(M, head, [(0, d + 0.004), (r - 0.006, d + 0.004), (r, d)], (0, 0, 0), None, 48), turned(M, head, [(r, 0), (r - 0.006, -0.004), (0, -0.004)], (0, 0, 0), None, 48)] + [ring(M, 'chr', r + 0.006, 0.008, (0, 0, z), n=48) for z in (0.0, d)]
    for k in range(lugs):
        a = TAU * k / lugs
        x, y = (r + 0.014) * math.cos(a), (r + 0.014) * math.sin(a)
        P += [pipe(M, 'chr', [(x, y, 0), (x, y, d)], 0.0032), at(rb(M, 'chr', (0.02, 0.022, min(0.07, d * 0.4)), (0, 0, 0), 0.005), (x, y, d / 2), RZ(math.degrees(a)))]
    return [at(o, loc, rot) for o in P]


def b_drums():
    """a five-piece kit in red lacquer, cymbals, a throne, mics, on its rug"""
    M, P = Lz(), []
    P += [turned(M, 'wine', [(0, 0.012), (0.98, 0.012), (1.0, 0.006), (1.0, 0)], (0, 0, 0), None, 64), ring(M, 'gold', 0.9, 0.004, (0, 0, 0.012), n=64)]
    P += drum(M, 'rdl', 0.28, 0.42, (0, -0.42, 0.3), RX(90) @ Matrix.Translation((0, 0, -0.21)), 10) + [T(M, 'LYMAN', 0.13, 'blk', (0, -0.638, 0.3), font=DECO, d=0.001)]
    P += [pipe(M, 'chr', [(s * 0.24, -0.56, 0.2), (s * 0.4, -0.66, 0.015)], 0.009) for s in (-1, 1)]
    P += drum(M, 'rdl', 0.13, 0.2, (-0.17, -0.36, 0.66), RX(18), 6) + drum(M, 'rdl', 0.155, 0.23, (0.17, -0.36, 0.65), RX(18), 6) + drum(M, 'rdl', 0.205, 0.38, (0.55, 0.02, 0.22), None, 8) + drum(M, 'chr', 0.178, 0.14, (-0.38, 0.1, 0.5), RX(5), 10)
    P += [pipe(M, 'chr', [(0.55 + 0.225 * math.cos(a), 0.02 + 0.225 * math.sin(a), 0.4), (0.55 + 0.235 * math.cos(a), 0.02 + 0.235 * math.sin(a), 0.012)], 0.007) for a in (0.4, 2.5, 4.6)] + [pipe(M, 'chr', [(0, -0.42, 0.57), (0, -0.4, 0.74), (s * 0.08, -0.38, 0.74)], 0.011) for s in (-1, 1)]
    def stand(x, y, h, r, tilt, z2=None):
        o = [pipe(M, 'chr', [(x, y, 0.15), (x, y, h)], 0.011)] + [pipe(M, 'chr', [(x, y, 0.34), (x + 0.24 * math.cos(a), y + 0.24 * math.sin(a), 0.014)], 0.008) for a in [TAU * k / 3 + x for k in range(3)]]
        pf = [(0.006, 0.026), (0.03, 0.022), (0.04, 0.012), (r * 0.6, 0.003), (r, -0.008), (r, -0.0095), (0.04, 0.0105), (0.006, 0.02)]
        c = [turned(M, 'cym', pf, (0, 0, 0), None, 60)] + [ring(M, 'cym', q * r, 0.0012, (0, 0, 0.0135 - 0.0215 * q), n=56) for q in (0.35, 0.5, 0.65, 0.8, 0.92)] + [turned(M, 'chr', [(0, 0.06), (0.008, 0.06), (0.01, 0.025)], (0, 0, 0), None, 12)]
        return o + [at(q, (x, y, h), RX(tilt)) for q in c]
    P += stand(-0.72, -0.05, 0.86, 0.18, 0) + stand(-0.5, -0.55, 1.12, 0.21, 14) + stand(0.55, -0.52, 1.16, 0.23, 14) + stand(0.86, -0.12, 0.98, 0.265, 12)
    P += [turned(M, 'bkl', [(0, 0.53), (0.14, 0.525), (0.165, 0.5), (0.16, 0.45), (0, 0.45)], (0.02, 0.52, 0), None, 36), pipe(M, 'chr', [(0.02, 0.52, 0.2), (0.02, 0.52, 0.45)], 0.015)] + [pipe(M, 'chr', [(0.02, 0.52, 0.26), (0.02 + 0.2 * math.cos(a), 0.52 + 0.2 * math.sin(a), 0.014)], 0.009) for a in (0.3, 2.4, 4.5)]
    P += [at(turned(M, 'map', [(0, 0), (0.007, 0.0), (0.0075, 0.3), (0.004, 0.385), (0.006, 0.4), (0, 0.41)], (0, 0, 0), None, 12), (-0.42 + k * 0.05, 0.22, 0.655), RX(84) @ RZ(0) @ RY(k * 14)) for k in range(2)]
    return P, 'the drum kit', {}


def guitar(M, body, x, z, kind, lean=0.0):
    """standing upright, its face to -Y; z = the bottom of the body"""
    P, L = [], (0.86 if kind == 'bass' else 0.65)
    if kind == 'ac':
        out = lambda k: [((0.2 - 0.055 * math.exp(-((t - 0.52) ** 2) * 60) - 0.05 * max(0, t - 0.55) * 2) * math.sin(math.pi * min(1, max(0, t)) ** 0.62) * k * s, 0.49 * t) for s, T_ in ((1, [i / 26 for i in range(27)]), (-1, [1 - i / 26 for i in range(1, 26)])) for t in T_]
        P += [loft('b', [[(q, yy, w) for q, w in out(k)] for yy, k in ((0.05, 0.985), (0.045, 1), (-0.045, 1), (-0.05, 0.985))], M[body], cap_start=True, cap_end=True), at(turned(M, 'blk', [(0, 0.002), (0.05, 0.002), (0.05, 0)], (0, 0, 0), RX(90), 30), (0, -0.05, 0.31)), ring(M, 'ebo', 0.057, 0.003, (0, -0.0505, 0.31), RX(90), 36), rb(M, 'ebo', (0.14, 0.01, 0.028), (0, -0.055, 0.15), 0.003)]
        nz = 0.45
    else:
        A = [(0, 0.0), (0.13, 0.01), (0.165, 0.07), (0.15, 0.15), (0.115, 0.21), (0.125, 0.27), (0.155, 0.33), (0.13, 0.385), (0.095, 0.345), (0.04, 0.32), (-0.04, 0.32), (-0.1, 0.38), (-0.15, 0.44), (-0.165, 0.38), (-0.125, 0.27), (-0.115, 0.2), (-0.155, 0.14), (-0.165, 0.07), (-0.13, 0.01)]
        c = [V((*p, 0)) for p in A]
        S = []
        for i in range(len(c)):
            p0, p1, p2, p3 = c[i - 1], c[i], c[(i + 1) % len(c)], c[(i + 2) % len(c)]
            S += [0.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3) for t in (0, 0.25, 0.5, 0.75)]
        P += [loft('b', [[(q.x * k, yy, 0.2 + (q.y - 0.2) * k) for q in S] for yy, k in ((0.021, 0.95), (0.012, 1), (-0.012, 1), (-0.021, 0.95))], M[body], cap_start=True, cap_end=True)] + [rb(M, 'blk', (0.075, 0.008, 0.02 if kind != 'hb' else 0.04), (0, -0.024, 0.12 + k * 0.075), 0.003) for k in range(3 if kind == 'el' else 2)] + [rb(M, 'chr', (0.085, 0.014, 0.03), (0, -0.026, 0.065), 0.003)] + [cyly(M, 'gold', 0.011, 0.014, (0.1, -0.027, 0.05 + k * 0.035), 14, 0.002) for k in range(3)]
        nz = 0.3
    P += [rb(M, 'map', (0.045, 0.02, L), (0, -0.012, nz + L / 2 - 0.02), 0.006), rb(M, 'ebo', (0.046, 0.006, L), (0, -0.0245, nz + L / 2 - 0.02), 0.001)] + [rb(M, 'chr', (0.045, 0.002, 0.002), (0, -0.028, nz + L * (1 - 0.5 ** ((20 - k) / 12)) * 1.28 - 0.0), 0.0) for k in range(20) if L * (1 - 0.5 ** ((20 - k) / 12)) * 1.28 < L - 0.03]
    hz = nz + L - 0.02
    P += [at(rb(M, body if kind != 'ac' else 'ebo', (0.075, 0.014, 0.17), (0, 0, 0.085), 0.006), (0, -0.01, hz), RX(-9))] + [cylx(M, 'chr', 0.006, 0.03, (s * 0.05, -0.002, hz + 0.035 + k * 0.045), 10, 0.001) for s in (-1, 1) for k in range(2 if kind == 'bass' else 3)]
    P += [pipe(M, 'chr', [((k - 2.5) * 0.0068, -0.032, 0.065 if kind != 'ac' else 0.15), ((k - 2.5) * 0.006, -0.029, hz)], 0.0007) for k in range(4 if kind == 'bass' else 6)]
    return [at(o, (x, 0.0, z), RX(lean)) for o in P]


def b_guitars():
    """five guitars on a walnut stand"""
    M, P = Lz(), []
    P += [rb(M, 'wal', (2.2, 0.36, 0.05), (0, 0, 0.12), 0.012), rb(M, 'wal', (2.2, 0.05, 0.05), (0, 0.17, 0.72), 0.012), rb(M, 'char', (2.16, 0.12, 0.02), (0, -0.05, 0.155), 0.006)] + [rb(M, 'wal', (0.05, 0.4, 0.12), (s * 1.06, 0, 0.06), 0.01) for s in (-1, 1)] + [rb(M, 'wal', (0.05, 0.05, 0.7), (s * 1.06, 0.17, 0.4), 0.01) for s in (-1, 1)]
    for i, (b, k) in enumerate((('sun', 'el'), ('map', 'ac'), ('lac', 'bass'), ('rdl', 'hb'), ('bll', 'el'))):
        P += guitar(M, b, -0.86 + i * 0.43, 0.165, k, -9)
    return P, 'the guitars', {}


def b_amps():
    """a full stack and a combo: tolex, grille cloth, lit knobs"""
    M, P = Lz(), []
    def cab(w, h, d, x, z, rows, cols):
        o = [softbox('cb', (w, d, h), 0.02, 0.1, M['blk'], loc=(x, 0, z + h / 2)), rb(M, 'char', (w - 0.07, 0.01, h - 0.08), (x, -d / 2 - 0.002, z + h / 2), 0.003), rb(M, 'gold', (w - 0.05, 0.008, 0.008), (x, -d / 2 - 0.006, z + h - 0.035), 0.001), rb(M, 'gold', (w - 0.05, 0.008, 0.008), (x, -d / 2 - 0.006, z + 0.035), 0.001)]
        return o + [ring(M, 'rub', 0.13, 0.004, (x + (i - (cols - 1) / 2) * 0.3, -d / 2 - 0.007, z + h / 2 + (j - (rows - 1) / 2) * 0.3), RX(90), 40) for i in range(cols) for j in range(rows)] + [softbox('cn', (0.05, 0.05, 0.05), 0.012, 0.03, M['blkm'], loc=(x + sx * (w / 2 - 0.022), sy * (d / 2 - 0.022), z + (0.022 if sz < 0 else h - 0.022))) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    def headp(w, x, y, z):
        return [rb(M, 'gold', (w, 0.012, 0.075), (x, y, z), 0.003), rb(M, 'gR', (0.018, 0.012, 0.018), (x + w / 2 - 0.04, y - 0.006, z), 0.003)] + [cyly(M, 'blk', 0.013, 0.022, (x - w / 2 + 0.05 + k * 0.06, y - 0.014, z), 16, 0.002) for k in range(int((w - 0.14) / 0.06))]
    P += cab(0.76, 0.72, 0.36, -0.48, 0.02, 2, 2) + cab(0.76, 0.72, 0.36, -0.48, 0.75, 2, 2) + [softbox('hd', (0.74, 0.26, 0.27), 0.02, 0.08, M['blk'], loc=(-0.48, 0.02, 1.61))] + headp(0.66, -0.48, -0.115, 1.56) + [rb(M, 'char', (0.66, 0.008, 0.12), (-0.48, -0.112, 1.66), 0.002), T(M, 'Lyman', 0.07, 'wht', (-0.48, -0.12, 1.655), font=SCRIPT, d=0.004)]
    P += cab(0.66, 0.52, 0.3, 0.42, 0.02, 1, 2) + headp(0.6, 0.42, -0.158, 0.49) + [pipe(M, 'bkl', [(0.3, 0, 0.54), (0.33, 0, 0.575), (0.51, 0, 0.575), (0.54, 0, 0.54)], 0.012, True)] + cab(0.5, 0.4, 0.28, 0.42, 0.57, 1, 1)
    return P, 'the amps', {}


def b_stand():
    """a microphone on a boom and a music stand"""
    M, P = Lz(), []
    P += [turned(M, 'blkm', [(0, 0), (0.13, 0), (0.135, 0.012), (0.03, 0.03), (0.011, 0.05), (0.011, 1.3), (0, 1.3)], (0, 0.1, 0), None, 32), pipe(M, 'blkm', [(0, 0.35, 1.12), (0, -0.28, 1.5)], 0.008)] + [at(o, (0, -0.3, 1.51), RX(110)) for o in [turned(M, 'blkm', [(0, -0.09), (0.011, -0.09), (0.017, 0.02), (0.02, 0.03)], (0, 0, 0), None, 22), turned(M, 'stl', [(0.02, 0.03), (0.026, 0.05), (0.024, 0.075), (0.012, 0.09), (0, 0.093)], (0, 0, 0), None, 22)]]
    P += [pipe(M, 'blkm', [(0.34, 0.05, 0.1), (0.34, 0.05, 1.1)], 0.01)] + [pipe(M, 'blkm', [(0.34, 0.05, 0.28), (0.34 + 0.2 * math.cos(a), 0.05 + 0.2 * math.sin(a), 0.01)], 0.007) for a in (0.2, 2.3, 4.4)] + [at(rb(M, 'blkm', (0.46, 0.006, 0.32), (0, 0, 0.16), 0.003), (0.34, 0.0, 1.08), RX(-22)), at(rb(M, 'blkm', (0.46, 0.05, 0.006), (0, -0.025, 0), 0.002), (0.34, 0, 1.08), RX(-22))] + [at(rb(M, 'pap', (0.2, 0.001, 0.27), (s * 0.104, -0.005, 0.145), 0.0), (0.34, 0, 1.08), RX(-22)) for s in (-1, 1)]
    return P, 'a microphone', {}


def b_merch():
    """the merch wall: hoodies, tees, caps, records in their sleeves"""
    M, P, R = Lz(), [], random.Random(8)
    W = 2.5
    P += [rb(M, 'ebo', (W, 0.04, 2.3), (0, 0.32, 1.15), 0.0), rb(M, 'wal', (W, 0.66, 0.08), (0, 0, 0.04), 0.006), rb(M, 'wal', (W, 0.6, 0.04), (0, 0.02, 0.55), 0.005), rb(M, 'wal', (W, 0.6, 0.05), (0, 0.02, 2.28), 0.006), rb(M, 'gW', (W - 0.1, 0.01, 0.012), (0, -0.25, 2.25), 0.0), pipe(M, 'gold', [(-W / 2, 0.05, 2.0), (W / 2, 0.05, 2.0)], 0.014)] + [rb(M, 'wal', (0.04, 0.62, 2.3), (s * W / 2, 0.01, 1.15), 0.005) for s in (-1, 1)]
    for k in range(18):
        P += [at(q, (-1.12 + k * 0.132, 0.05, 0), RZ(84 + R.uniform(-5, 5))) for q in garment(M, ('char', 'crm', 'wine', 'char', 'plum')[k % 5], 0, 0, 1.91, 0.24, 0.66, 0, R)]
    for k in range(6):
        x = -1.03 + k * 0.41
        P += [turned(M, ('blk', 'crm', 'red')[k % 3], [(0, 0.12), (0.06, 0.11), (0.09, 0.06), (0.095, 0.0)], (x, 0.05, 0.575), None, 28), at(softbox('br', (0.15, 0.1, 0.008), 0.003, 0.03, M[('blk', 'crm', 'red')[k % 3]]), (x, -0.08, 0.58), RX(6)), T(M, 'L', 0.05, 'gold', (x, -0.046, 0.625), font=DECO, d=0.004)]
    for k in range(44):
        P.append(at(rb(M, ('red', 'blu', 'blk', 'yel', 'pur', 'wht', 'grn')[k * 3 % 7], (0.008, 0.31, 0.31), (0, 0, 0), 0.0), (-1.1 + k * 0.0512, -0.05, 0.245), RY(R.uniform(-4, 4))))
    for k in range(4):
        P += [at(o, (-0.93 + k * 0.62, -0.24, 0.245), RX(-10)) for o in [rb(M, ('blk', 'wine', 'gun', 'crm')[k], (0.31, 0.006, 0.31), (0, 0, 0), 0.001), T(M, ('DION L.', 'CROWN TALK', 'RIVERSIDE', 'LE CHIEN')[k], 0.042, 'gold' if k < 3 else 'blk', (0, -0.004, 0.09), font=DECO, d=0.001), ring(M, 'gold' if k < 3 else 'red', 0.07, 0.004, (0, -0.004, -0.04), RX(90), 40)]]
    return P, 'the merch wall', {}


def b_board():
    """the board table: a lozenge of black marble and walnut, ten chairs, folders, water, a speaker phone"""
    M, P = Lz(), []
    se = lambda a, b, z: C.superellipse(a, b, 3.4, 72, 0, 0, z)
    P += [loft('tp', [se(2.02, 0.68, 0.70), se(2.1, 0.75, 0.72), se(2.1, 0.75, 0.745), se(2.08, 0.73, 0.755)], M['wal'], cap_start=True, cap_end=True), loft('in', [se(1.7, 0.4, 0.7555), se(1.7, 0.4, 0.7575)], M['mrb'], cap_end=True)]
    P += [pipe(M, 'gold', [(x, y, z) for x, y, z in se(1.7, 0.4, 0.7575)] + [se(1.7, 0.4, 0.7575)[0]], 0.004)] + [loft('lg', [C.superellipse(a, b, 3, 40, s * 1.15, 0, z) for a, b, z in ((0.34, 0.4, 0), (0.33, 0.39, 0.02), (0.2, 0.24, 0.3), (0.3, 0.32, 0.7))], M['ebo'], cap_start=True) for s in (-1, 1)]
    def seat(x, y, rz):
        o = [softbox('s', (0.5, 0.5, 0.1), 0.045, 0.05, M['bkl'], loc=(0, 0, 0.46), deform=C.cushion_deform(0.012, 0.01, 0.004)), at(softbox('b', (0.48, 0.09, 0.62), 0.04, 0.05, M['bkl']), (0, 0.25, 0.83), RX(-9)), turned(M, 'chr', [(0.024, 0.08), (0.024, 0.41)], (0, 0, 0), None, 18)] + [pipe(M, 'chr', [(0, 0, 0.1), (0.27 * math.cos(a), 0.27 * math.sin(a), 0.055)], 0.014) for a in [TAU * k / 5 for k in range(5)]] + [ball(M, 'rub', 0.026, (0.27 * math.cos(a), 0.27 * math.sin(a), 0.026), 12) for a in [TAU * k / 5 for k in range(5)]] + [pipe(M, 'chr', [(s * 0.25, 0.2, 0.47), (s * 0.29, 0.16, 0.66), (s * 0.29, -0.12, 0.66), (s * 0.25, -0.16, 0.48)], 0.011, True) for s in (-1, 1)]
        return [at(q, (x, y, 0), RZ(rz)) for q in o]
    for k in range(4):
        P += seat(-1.35 + k * 0.9, 0.98, 0) + seat(-1.35 + k * 0.9, -0.98, 180)
    P += seat(-2.48, 0, 90) + seat(2.48, 0, -90)
    for k in range(4):
        for s in (-1, 1):
            x = -1.35 + k * 0.9
            P += [rb(M, ('oxb', 'bkl')[k % 2], (0.24, 0.31, 0.012), (x, s * 0.52, 0.763), 0.003), glass(M, x + 0.2, s * 0.5, 0.757)]
    P += [turned(M, 'blk', [(0, 0.05), (0.03, 0.05), (0.1, 0.03), (0.13, 0.008), (0.13, 0)], (0, 0, 0.758), None, 3 * 14), ring(M, 'gN', 0.05, 0.002, (0, 0, 0.803), n=36), turned(M, 'gls2', [(0, 0.004), (0.05, 0.004), (0.06, 0.12), (0.035, 0.2), (0.042, 0.23)], (0.6, 0, 0.758), None, 28)]
    return P, 'the board table', {}


def b_cyc():
    """the video stage: a white infinity curve, soft boxes and tubes of light, a neon crown hung in front"""
    M, P = Lz(), []
    W, Dp, H, r = 6.0, 3.3, 2.75, 0.7
    y1 = Dp / 2
    prof = [(-y1, 0.03)] + [(y1 - r + r * math.sin(a), 0.03 + r - r * math.cos(a)) for a in [math.pi / 2 * k / 14 for k in range(15)]] + [(y1, H)]
    o = loft('cyc', [[(x, y, z) for y, z in prof] for x in (-W / 2, W / 2)], M['sky'], closed=False)
    P += [o, rb(M, 'blk', (W, 0.03, 0.03), (0, -y1, 0.015), 0.004)] + [pipe(M, 'stl', [(s * W / 2, y1 + 0.05, 0), (s * W / 2, y1 + 0.05, H + 0.02), (0, y1 + 0.05, H + 0.02)], 0.025) for s in (-1, 1)]
    for s in (-1, 1):
        x, y = s * 2.75, -1.35
        P += [pipe(M, 'blkm', [(x, y, 0.3), (x, y, 2.1)], 0.016)] + [pipe(M, 'blkm', [(x, y, 0.7), (x + 0.4 * math.cos(a), y + 0.3 * math.sin(a), 0.02)], 0.011) for a in (0.3, 2.4, 4.5)]
        P += [at(q, (x, y, 2.15), RZ(s * 42) @ RX(14)) for q in [loft('sb', [[(a * k, d, b * k) for a, b in ((-0.5, -0.35), (0.5, -0.35), (0.5, 0.35), (-0.5, 0.35))] for d, k in ((0.3, 0.2), (-0.05, 1.0))], M['blk'], cap_start=True, smooth=False), rb(M, 'bulb', (0.97, 0.01, 0.67), (0, -0.05, 0), 0.0), rb(M, 'blk', (1.02, 0.03, 0.03), (0, -0.06, 0.35), 0.003), rb(M, 'blk', (1.02, 0.03, 0.03), (0, -0.06, -0.35), 0.003), cyly(M, 'blkm', 0.07, 0.24, (0, 0.4, 0), 24)]]
        P += [turned(M, ('gP', 'gB')[s > 0], [(0, 0), (0.022, 0), (0.022, 1.5), (0, 1.5)], (s * 2.35, 1.0, 0.1), None, 16), turned(M, 'blk', [(0, 0), (0.09, 0), (0.05, 0.09), (0.026, 0.1)], (s * 2.35, 1.0, 0.03), None, 24)]
    P += crown(M, 'gG', 0.5, (0, 0.9, 1.55), 0.018) + [pipe(M, 'blkm', [(s * 0.5, 0.9, 1.55), (s * 0.5, 0.9, H + 0.1), (s * 0.5, y1 + 0.05, H + 0.1)], 0.004) for s in (-1, 1)]
    return P, 'the video stage', {}


def b_cam():
    """a cinema camera on a tripod, matte box, monitor"""
    M, P = Lz(), []
    P += [pipe(M, 'gun', [(0.07 * math.cos(a), 0.07 * math.sin(a), 1.2), (0.42 * math.cos(a), 0.42 * math.sin(a), 0.02)], 0.018) for a in (-0.52, 1.57, 3.66)] + [pipe(M, 'stl', [(0.26 * math.cos(a), 0.26 * math.sin(a), 0.52), (0, 0, 0.52)], 0.007) for a in (-0.52, 1.57, 3.66)] + [turned(M, 'blkm', [(0, 0), (0.09, 0), (0.09, 0.06), (0.05, 0.1), (0.06, 0.16), (0, 0.16)], (0, 0, 1.18), None, 28), pipe(M, 'blkm', [(0.06, 0.05, 1.3), (0.1, 0.42, 1.18)], 0.01)]
    P += [softbox('bd', (0.15, 0.27, 0.18), 0.014, 0.05, M['blkm'], loc=(0, 0.06, 1.45)), cyly(M, 'blk', 0.055, 0.19, (0, -0.16, 1.46), 32), cyly(M, 'gun', 0.062, 0.03, (0, -0.13, 1.46), 40), cyly(M, 'gun', 0.062, 0.03, (0, -0.2, 1.46), 40), cyly(M, 'gls2', 0.046, 0.004, (0, -0.258, 1.46), 28, 0.001)] + [rb(M, 'blk', (0.2, 0.09, 0.008), (0, -0.29, 1.46 + s * 0.075), 0.002) for s in (-1, 1)] + [rb(M, 'blk', (0.008, 0.09, 0.15), (s * 0.1, -0.29, 1.46), 0.002) for s in (-1, 1)]
    P += [rb(M, 'blkm', (0.12, 0.09, 0.14), (0, 0.24, 1.45), 0.008), pipe(M, 'blkm', [(0.0, -0.02, 1.55), (0.0, 0.0, 1.6), (0, 0.16, 1.6), (0, 0.18, 1.55)], 0.012, True), at(softbox('mn', (0.19, 0.02, 0.12), 0.005, 0.04, M['blk']), (-0.17, 0.05, 1.58), RZ(180)), rb(M, 'scr', (0.175, 0.002, 0.105), (-0.17, 0.0615, 1.58), 0.0), ball(M, 'gR', 0.006, (0.05, -0.078, 1.53), 10)]
    return P, 'a camera', {}


def b_keys():
    """a stage piano and a synthesizer on a two-tier stand, pads and a laptop"""
    M, P = Lz(), []
    P += [rb(M, 'blkm', (0.05, 0.4, 0.05), (s * 0.55, 0, 0.03), 0.005) for s in (-1, 1)] + [pipe(M, 'blkm', [(s * 0.55, 0.05, 0.05), (s * 0.55, 0.1, 1.12)], 0.018) for s in (-1, 1)] + [rb(M, 'blkm', (0.03, 0.36, 0.03), (s * 0.55, -0.05, z), 0.004) for s in (-1, 1) for z in (0.72, 1.0)]
    def kb(z, w, m, n, y):
        o = [softbox('kb', (w, 0.32, 0.08), 0.014, 0.08, M[m], loc=(0, y, z)), rb(M, 'blk', (n * 0.0235 + 0.01, 0.15, 0.01), (0, y - 0.075, z + 0.037), 0.0)] + [rb(M, 'wht', (0.0222, 0.145, 0.012), ((k - (n - 1) / 2) * 0.0235, y - 0.08, z + 0.045), 0.002) for k in range(n)] + [rb(M, 'blk', (0.012, 0.09, 0.013), ((k - n / 2 + 1) * 0.0235, y - 0.052, z + 0.054), 0.002) for k in range(n - 1) if k % 7 in (0, 1, 3, 4, 5)]
        return o + [turned(M, ('stl', 'red')[k % 5 == 0], [(0, 0.016), (0.009, 0.016), (0.011, 0)], (-w * 0.4 + k * 0.05, y + 0.1, z + 0.04), None, 14) for k in range(int(w * 0.8 / 0.05))]
    P += kb(0.78, 1.34, 'rdl', 52, -0.06) + kb(1.06, 0.98, 'wtl', 36, 0.02) + [rb(M, 'scr', (0.14, 0.05, 0.003), (0, 0.13, 1.102), 0.0)]
    P += [softbox('pd', (0.24, 0.24, 0.04), 0.01, 0.05, M['blk'], loc=(0.36, 0.05, 1.125))] + [rb(M, ('gP', 'gB', 'gN', 'amb')[(i * 3 + j) % 4] if (i + j) % 2 else 'gun', (0.045, 0.045, 0.012), (0.285 + i * 0.05, -0.025 + j * 0.05, 1.148), 0.004) for i in range(4) for j in range(4)]
    return P, 'the keyboards', {}


# ---------------------------------------------------------------- the Velvet Crown, 2026-12-26: what the best rooms of the kind have on their walls and ceilings
def tufted(M, m, w, h, x0, z0, y, nx, nz, deep=0.055, sub=7):
    """button-tufted velvet: diamonds that swell between their buttons, a soft crease from button to button"""
    NX, NZ = nx * sub * 2, nz * sub * 2
    bm = bmesh.new()
    V_ = []
    for j in range(NZ + 1):
        for i in range(NX + 1):
            u, v = i / (sub * 2), j / (sub * 2)
            a, b = u + v, u - v
            fa, fb = abs(a - round(a)) * 2, abs(b - round(b)) * 2       # 0 on a crease, 1 in the middle of a diamond
            k = (fa * (2 - fa)) ** 0.55 * (fb * (2 - fb)) ** 0.55
            e = min(1.0, min(i, NX - i, j, NZ - j) / sub)
            V_.append(bm.verts.new((x0 + w * i / NX, y - deep * (0.12 + 0.88 * k) * (0.25 + 0.75 * e), z0 + h * j / NZ)))
    for j in range(NZ):
        for i in range(NX):
            q = j * (NX + 1) + i
            bm.faces.new((V_[q], V_[q + 1], V_[q + NX + 2], V_[q + NX + 1])).smooth = True
    me = bpy.data.meshes.new('tuft')
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new('tuft', me)
    bpy.context.collection.objects.link(o)
    me.materials.append(M[m])
    C.uv_box(o, 0.5)
    P = [o]
    for j in range(nz * 2 + 1):
        for i in range(nx * 2 + 1):
            if (i + j) % 2 == 0 and 0 < i < nx * 2 and 0 < j < nz * 2:
                P.append(ball(M, 'gold', 0.011, (x0 + w * i / (nx * 2), y - 0.012, z0 + h * j / (nz * 2)), 8))
    return P


def tuft_panel(m, w=1.9, h=3.3):
    M, P = Lz(), []
    P += [rb(M, 'lac', (w + 0.16, 0.05, h + 0.16), (0, 0.03, h / 2 + 0.08), 0.01)]
    P += tufted(M, m, w - 0.06, h - 0.06, -w / 2 + 0.03, 0.11, 0.0, 5, 8)
    for s in (-1, 1):
        P += [rb(M, 'gold', (0.035, 0.09, h + 0.05), (s * w / 2, 0.0, h / 2 + 0.08), 0.008), rb(M, 'gG', (0.012, 0.012, h - 0.1), (s * (w / 2 + 0.045), 0.02, h / 2 + 0.08), 0.003)]
    P += [rb(M, 'gold', (w + 0.035, 0.09, 0.035), (0, 0.0, z), 0.008) for z in (0.075, h + 0.085)]
    return P


def b_tuft():
    """a tall panel of button-tufted midnight velvet in a brass frame, light washing out from behind it"""
    return tuft_panel('plum'), 'a tufted velvet panel', {}


def b_tuftr():
    """the same in wine red, for the Crown Room"""
    return tuft_panel('wine', 1.7, 2.5), 'a tufted velvet panel', {}


def b_sconce():
    """a brass wall lamp: a fluted back plate, two arms, two pleated shades with the light coming out above and below"""
    M, P = Lz(), []
    P += [rb(M, 'gold', (0.10, 0.02, 0.46), (0, -0.01, 0.23), 0.008), rb(M, 'gold', (0.06, 0.03, 0.54), (0, -0.018, 0.23), 0.01), ball(M, 'gold', 0.03, (0, -0.03, 0.52), 14), ball(M, 'gold', 0.024, (0, -0.03, -0.06), 14)]
    for s in (-1, 1):
        P += [pipe(M, 'gold', [(0, -0.03, 0.16), (s * 0.07, -0.09, 0.09), (s * 0.15, -0.13, 0.12), (s * 0.17, -0.13, 0.22)], 0.009, True), turned(M, 'gold', [(0, 0), (0.035, 0.005), (0.04, 0.02), (0.012, 0.03), (0.012, 0.06), (0, 0.06)], (s * 0.17, -0.13, 0.21), None, 20)]
        n = 32
        pr = [(0.085, 0.0), (0.055, 0.17)]
        rows = [[(s * 0.17 + (r + (0.004 if k % 2 else 0)) * math.cos(TAU * k / (n * 2)), -0.13 + (r + (0.004 if k % 2 else 0)) * math.sin(TAU * k / (n * 2)), 0.25 + z) for k in range(n * 2)] for r, z in pr]
        P += [loft('shade', rows, M['gW'], closed=True), ring(M, 'gold', 0.086, 0.004, (s * 0.17, -0.13, 0.25), n=36), ring(M, 'gold', 0.056, 0.004, (s * 0.17, -0.13, 0.42), n=30)]
    return P, 'a brass wall lamp', {}


def b_chand():
    """a crystal chandelier: three brass hoops hung with cut drops, a bowl of strings below, small bulbs inside"""
    M, P = Lz(), []
    H = 1.75
    P += [turned(M, 'gold', [(0, H + 1.0), (0.16, H + 1.0), (0.17, H + 0.97), (0.10, H + 0.93), (0, H + 0.92)], (0, 0, 0), None, 32), pipe(M, 'gold', [(0, 0, 0.62), (0, 0, H + 0.95)], 0.014)]
    tiers = [(0.78, 0.66, 52, 0.30), (0.54, 1.06, 38, 0.26), (0.30, 1.40, 24, 0.20)]
    for r, z, n, drop in tiers:
        P += [ring(M, 'gold', r, 0.014, (0, 0, z), n=64), ring(M, 'gold', r * 0.96, 0.008, (0, 0, z + 0.06), n=64)]
        P += [pipe(M, 'gold', [(0, 0, z + 0.12), (r * math.cos(a), r * math.sin(a), z)], 0.006) for a in [TAU * k / 6 for k in range(6)]]
        for k in range(n):
            a = TAU * k / n
            x, y = r * math.cos(a), r * math.sin(a)
            d = drop * (0.82 + 0.18 * math.cos(a * 6))
            P += [turned(M, 'gls2', [(0, 0), (0.011, 0.03), (0.013, 0.05), (0.006, 0.075), (0, 0.08)], (x, y, z - d), None, 6)]
            P += [ball(M, 'gls2', 0.008, (x, y, z - d + 0.09 + q * 0.026), 6) for q in range(int((d - 0.1) / 0.026))]
        for k in range(max(4, n // 5)):
            a = TAU * (k + 0.5) / max(4, n // 5)
            P += [turned(M, 'bulb', [(0, 0), (0.012, 0.01), (0.016, 0.03), (0.006, 0.07), (0, 0.08)], (r * 0.8 * math.cos(a), r * 0.8 * math.sin(a), z + 0.04), None, 10)]
    for k in range(26):
        a = TAU * k / 26
        for q in range(12):
            t = q / 11
            rr = 0.76 * math.cos(t * math.pi / 2)
            P += [ball(M, 'gls2', 0.011, (rr * math.cos(a), rr * math.sin(a), 0.62 - 0.46 * math.sin(t * math.pi / 2)), 6)]
    P += [ball(M, 'gls2', 0.05, (0, 0, 0.08), 12), ball(M, 'gold', 0.02, (0, 0, 0.14), 10)]
    return P, 'a crystal chandelier', {}


def b_column():
    """a square column in smoked mirror: bevelled sheets between brass strips, a stone foot, a brass collar throwing light up it"""
    M, P = Lz(), []
    H, w = 6.4, 0.62
    P += [rb(M, 'mrb', (w + 0.14, w + 0.14, 0.22), (0, 0, 0.11), 0.02), rb(M, 'gold', (w + 0.07, w + 0.07, 0.035), (0, 0, 0.238), 0.008), rb(M, 'lac', (w - 0.02, w - 0.02, H - 0.25), (0, 0, H / 2 + 0.12), 0.004)]
    z = [0.27, 1.55, 2.83, 4.11, H - 0.35]
    for q in range(4):
        for a in range(4):
            P.append(at(rb(M, 'smir', (w - 0.05, 0.014, z[q + 1] - z[q] - 0.03), (0, 0, 0), 0.006), (math.sin(a * math.pi / 2) * w / 2, -math.cos(a * math.pi / 2) * w / 2, (z[q] + z[q + 1]) / 2), RZ(a * 90)))
        P.append(rb(M, 'gold', (w + 0.03, w + 0.03, 0.022), (0, 0, z[q + 1] - 0.004), 0.005))
    P += [rb(M, 'gold', (0.028, 0.028, H - 0.6), (sx * w / 2, sy * w / 2, H / 2 - 0.03), 0.006) for sx in (-1, 1) for sy in (-1, 1)]
    P += [rb(M, 'gold', (w + 0.16, w + 0.16, 0.05), (0, 0, H - 0.30), 0.01), rb(M, 'gG', (w + 0.11, w + 0.11, 0.02), (0, 0, H - 0.265), 0.004), rb(M, 'lac', (w + 0.1, w + 0.1, 0.24), (0, 0, H - 0.12), 0.01), rb(M, 'gold', (w + 0.2, w + 0.2, 0.04), (0, 0, H - 0.02), 0.01)]
    return P, 'a mirrored column', {}


def b_drapes():
    """a pair of heavy velvet curtains tied back from a doorway, a swag and gold fringe over them"""
    M, P = Lz(), []
    W, H = 3.3, 3.25
    P += [pipe(M, 'gold', [(-W / 2 - 0.16, -0.10, H), (W / 2 + 0.16, -0.10, H)], 0.022)] + [ball(M, 'gold', 0.045, (s * (W / 2 + 0.19), -0.10, H), 16) for s in (-1, 1)]
    for s in (-1, 1):
        n, N = 7, 70
        def row(z, inner, k):
            a, b = s * (W / 2 + 0.12), s * inner * 1.36
            return [(a + (b - a) * i / N, -0.10 - 0.055 * k * (0.5 + 0.5 * math.sin(TAU * i * n / N + 0.6 * math.sin(i * 0.21))), z) for i in range(N + 1)]
        o = loft('dr', [row(H - 0.02, 0.36, 0.8), row(2.4, 0.52, 1.0), row(1.75, 0.82, 1.0), row(1.32, 1.02, 0.7), row(1.22, 1.05, 0.55), row(1.0, 0.98, 0.9), row(0.5, 0.86, 1.2), row(0.015, 0.82, 1.3)], M['vel'], closed=False)
        C.uv_box(o, 0.5)
        C.solidify(o, 0.012)
        P += [o, pipe(M, 'gold', [(s * 1.81, -0.03, 1.30), (s * 1.60, -0.19, 1.24), (s * 1.33, -0.17, 1.27), (s * 1.36, -0.06, 1.30)], 0.018, True), turned(M, 'band', [(0, 0), (0.035, 0.0), (0.026, 0.15), (0.03, 0.17), (0.014, 0.2), (0, 0.2)], (s * 1.52, -0.2, 1.02), None, 18)]
    for q in range(3):
        x0 = -W / 2 + q * W / 3
        rows = []
        for j in range(7):
            t = j / 6
            rows.append([(x0 + W / 3 * i / 24, -0.15 - 0.07 * math.sin(math.pi * i / 24) * (0.4 + t) - 0.018 * (j % 2), H - 0.02 - (0.12 + 0.40 * t) * math.sin(math.pi * i / 24) ** 0.8 * t - 0.05 * t) for i in range(25)])
        o = loft('sw', rows, M['vel'], closed=False)
        C.uv_box(o, 0.5)
        C.solidify(o, 0.01)
        P += [o, pipe(M, 'band', [(p[0], p[1] - 0.006, p[2] - 0.012) for p in rows[-1]], 0.013, True)]
    return P, 'velvet curtains', {}


BUILDERS = {('lb_' if n[2:] in ('logo', 'recept', 'award1', 'award2', 'award3', 'ssl', 'rack', 'drums', 'guitars', 'amps', 'stand', 'merch', 'board', 'cyc', 'cam', 'keys') else 'nl_') + n[2:]: f for n, f in list(globals().items()) if n.startswith('b_') and callable(f)}
if __name__ == '__main__':
    C.run(BUILDERS)
