"""Afterglow, the nightclub downtown, outside (owner, 2026-12-25: "seperate the club and the strip club"; "insidesa and outsides need to be al out";
"us the photo in drive in the comparisons folder … thats what everything should look like"). The street floor is that photo: piers of rough stone blocks
with open joints, a lamp washing down each, canvas awnings on welded frames, a worn stone pavement. Over it the club's own idea: a sun going down
behind a screen of bronze fins (real club fronts are screens of light: Marquee Singapore, Avry, Yojimbo). The front faces -Y (the game's +Z); origin =
the middle at ground level. Inside: src/glowIn.js (its windows stand where these do), furniture tools/interiors/glow_in.py.
    .tools/blender.sh -b -t 3 --python tools/city/glow.py -- nt_glow
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import rstreet as RS
from rstreet import F, C, K, ST, W, at, flat, glow, letters, pipe, turned, RX, RY, RZ, TAU, Matrix, Vector
C.PREVIEW_DIR = os.path.join(F.ROOT, 'scratch', 'office-look3', 'out', 'night')
FN = os.path.join(HERE, 'fonts')
SCRIPT, DECO = os.path.join(FN, 'Pacifico-Regular.ttf'), os.path.join(FN, 'PoiretOne-Regular.ttf')
GL = lambda n, c, e, s: (lambda: glow(n, c, e, s))
F.Lazy.MAKE.update({
    'canvas': lambda: C.pbr('canvas_ag_rust', asset='Fabric026', tint=(0.20, 0.045, 0.028), mix=0.94, rough=0.88, normal=0.7, size=1024, nsize=1024),
    'bron': lambda: C.pbr('ag_bronze_fin', asset='Metal032', tint=(0.30, 0.165, 0.085), mix=0.86, rough=0.34, metal=0.85, normal=0.5, size=1024, nsize=1024),
    'lac': lambda: flat('ag_lacquer', (0.012, 0.010, 0.014), 0.12, coat=0.8),
    'plumc': lambda: C.pbr('ag_carpet', asset='Fabric026', tint=(0.115, 0.012, 0.05), mix=0.85, rough=0.95, normal=0.9, size=1024, nsize=1024),
    'brass2': lambda: flat('nt_brass', (0.76, 0.54, 0.24), 0.2, metal=0.97),
    's1': GL('agx_amber', (1.0, 0.66, 0.26), (1.0, 0.46, 0.09), 2.4), 's2': GL('agx_coral', (1.0, 0.42, 0.30), (1.0, 0.20, 0.10), 2.4), 's3': GL('agx_rose', (1.0, 0.34, 0.60), (1.0, 0.09, 0.38), 2.4),
    's4': GL('agx_violet', (0.66, 0.36, 1.0), (0.42, 0.10, 1.0), 2.4), 's5': GL('agx_night', (0.30, 0.34, 1.0), (0.09, 0.12, 1.0), 2.2),
    'poster': GL('agx_poster', (0.045, 0.012, 0.030), (0.30, 0.04, 0.12), 0.10), 'board': GL('agx_board', (0.95, 0.80, 0.60), (1.0, 0.70, 0.40), 1.3),
    'loun': GL('agx_lounge', (0.22, 0.09, 0.05), (1.0, 0.42, 0.18), 0.7),
})
SUN = ('s1', 's2', 's3', 's4', 's5')
R = random.Random(12)


def slabs(w, L, y0, y1, z, sx, sy, m='cast', t=0.1, gap=0.012):
    """paving: big slabs, each its own piece of the scan, sat a hair high or low"""
    nx, ny = round(L / sx), round((y1 - y0) / sy)
    for i in range(nx):
        for j in range(ny):
            w.b(m, (L / nx - gap, (y1 - y0) / ny - gap, t), (-L / 2 + (i + 0.5) * L / nx, y0 + (j + 0.5) * (y1 - y0) / ny, z - t / 2 + R.uniform(-.003, .002)), 0.006, own=True)
    w.b('dark', (L, y1 - y0, t * 0.8), (0, (y0 + y1) / 2, z - t * 0.6), 0)


def half_sun(w, u, y, z, r, front='s1'):
    """our mark, five metres of it: bars of light in bronze trays, thin at the bottom, one dome on top"""
    M, a = w.M, 0.0
    for i, h in enumerate((0.045, 0.065, 0.09, 0.12, 0.16, 0.36)):
        lo, hi = a + 0.032, min(a + 0.032 + h, 0.998)
        a = hi
        n = 14
        side = [(math.sqrt(max(0, 1 - t * t)), t) for t in [lo + (hi - lo) * k / n for k in range(n + 1)]]
        poly = [(x, t) for x, t in side] + [(-x, t) for x, t in side[::-1]]
        m = (SUN[4], SUN[3], SUN[2], SUN[2], SUN[1], SUN[0])[i]
        for mm, grow, y0, y1 in (('bron', 0.05, y - 0.10, y), (m, 0.0, y - 0.125, y - 0.10)):
            cx, cz = 0, (lo + hi) / 2
            P2 = [((x + (grow / r if x > 0 else -grow / r)) * r, (cz + (t - cz) * (1 + 2 * grow / ((hi - lo) * r)) if grow else t) * r) for x, t in poly]
            v = [(u + x, yy, z + t) for yy in (y0, y1) for x, t in P2]
            N = len(P2)
            f = [list(range(N))[::-1], list(range(N, 2 * N))] + [[k, (k + 1) % N, N + (k + 1) % N, N + k] for k in range(N)]
            o = C.mesh_obj('sunbar', v, f, M[mm]) if hasattr(C, 'mesh_obj') else mesh(v, f, M[mm])
            w.put(o)


def mesh(v, f, mat):
    import bpy
    me = bpy.data.meshes.new('m')
    me.from_pydata(v, [], f)
    me.materials.append(mat)
    me.update()
    o = bpy.data.objects.new('m', me)
    bpy.context.collection.objects.link(o)
    import bmesh
    b = bmesh.new()
    b.from_mesh(me)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(me)
    b.free()
    C.uv_box(o, 1.0)
    return o


def case(w, u, wd, y, G, l1, l2):
    """a deep shop window made a poster case: lacquer reveal, a lit half sun, the words in bronze, glass in front"""
    M = w.M
    z0, z1 = 0.5, 3.55
    w.b('plinth', (wd, 0.5, 0.44), (u, y + 0.05, 0.22), 0.015, own=True)
    w.b('brz', (wd, 0.54, 0.05), (u, y + 0.05, 0.465), 0.008)
    w.b('lac', (wd, 0.05, G - 0.5), (u, y + 0.55, G / 2), 0)
    for q in (-1, 1):
        w.b('lac', (0.05, 0.6, G - 0.5), (u + q * (wd / 2 - 0.025), y + 0.27, G / 2), 0)
        w.b('brz', (0.07, 0.12, z1 - z0 + 0.1), (u + q * (wd / 2 - 0.035), y, (z0 + z1) / 2), 0.008)
        w.b('s2', (0.02, 0.02, z1 - z0 - 0.1), (u + q * (wd / 2 - 0.10), y + 0.44, (z0 + z1) / 2), 0)
    for zz in (z0 + 0.03, z1):
        w.b('brz', (wd, 0.12, 0.07), (u, y, zz), 0.008)
    w.b('poster', (wd - 0.5, 0.03, z1 - z0 - 0.35), (u, y + 0.48, (z0 + z1) / 2), 0)
    half_sun(w, u, y + 0.46, 1.95, 1.18)
    w.put(letters(l1, 0.36, M['board'], (u, y + 0.40, 1.36), font=DECO, depth=0.016, bevel=0.002, spacing=1.08))
    w.put(letters(l2, 0.17, M['board'], (u, y + 0.40, 0.98), depth=0.01, bevel=0.001, spacing=1.22))
    w.b('glz', (wd - 0.1, 0.012, z1 - z0), (u, y, (z0 + z1) / 2), 0)
    w.b('brz', (wd, 0.10, 0.9), (u, y + 0.10, z1 + 0.45), 0.01)
    n = int(wd / 0.13)
    for k in range(n):
        w.b('bron', (0.05, 0.10, 0.86), (u - wd / 2 + 0.08 + (wd - 0.16) * k / (n - 1), y + 0.03, z1 + 0.45), 0.008)


def winlit(w, u, wd, z0, h, y):
    """an upstairs window onto the lounge: metal bars, a warm room and its curtain behind the glass, a stone sill"""
    for q in (-1, 1):
        w.b('brz', (0.06, 0.13, h), (u + q * (wd / 2 - 0.03), y, z0 + h / 2), 0.006)
        w.b('brz', (wd, 0.13, 0.06), (u, y, z0 + h / 2 + q * (h / 2 - 0.03)), 0.006)
    for k in (-1, 1):
        w.b('brz', (0.04, 0.09, h - 0.1), (u + k * wd / 6, y, z0 + h / 2), 0.005)
    w.b('brz', (wd - 0.1, 0.09, 0.04), (u, y, z0 + h * 0.70), 0.005)
    w.pane('roomlit', u, y + 0.62, z0, z0 + h, wd, R.randrange(8))
    w.b('glz', (wd - 0.1, 0.012, h - 0.1), (u, y + 0.01, z0 + h / 2), 0)
    for q in (-1, 1):                                    # heavy curtains, drawn half back
        rg = [[(u + q * (wd / 2 - 0.02 - 0.62 * t * (1 - 0.35 * math.sin(math.pi * k / 6))), y + 0.34 + 0.045 * math.sin(t * 34), z0 + 0.04 + (h - 0.08) * k / 6) for t in [j / 30 for j in range(31)]] for k in range(7)]
        o = C.loft('cur', rg, w.M['plumc'], closed=False, uv=0.6)
        w.put(o)
    w.b('pale', (wd + 0.24, 0.40, 0.09), (u, y - 0.20, z0 - 0.045), 0.014, own=True)


def nt_glow():
    ST.by.clear()
    RS.R.seed(41)
    M, P = F.Lazy(), []
    L, D, G, cw, dp = 36.0, 26.0, 4.6, 1.45, 1.1
    top, mid = 9.6, 13.4
    f = W(M, P, (0, -D / 2, 0), 0)
    b = W(M, P, (0, D / 2, 0), 180)
    e, w_ = W(M, P, (L / 2, 0, 0), 90), W(M, P, (-L / 2, 0, 0), -90)
    us = [-L / 2 + cw / 2 + (L - cw) * k / 7 for k in range(8)]
    # ---- the street floor: eight piers of stone, a lamp down each, awnings between, the way in through the middle bay
    for i, u in enumerate(us):
        RS.column(f, u, cw, cw if i in (0, 7) else dp, G)
        RS.sconce(f, u, 3.3)
    RS.lintel(f, L, G, us)
    bays = [((a + c) / 2, c - a - cw) for a, c in zip(us, us[1:])]
    for i, (m, wd) in enumerate(bays):
        y = dp - 0.12
        if i == 3:
            continue
        if i in (2, 4):
            case(f, m, wd, y, G, 'DJ SOLSTICE' if i == 2 else 'FIVE COLOURS', 'SUNDOWN TO FOUR' if i == 2 else 'ONE LONG SUNSET')
        elif i in (1, 5):                                # fluted bronze between lit joints, an exit door in one of them
            f.b('lac', (wd, 0.1, G - 0.4), (m, y + 0.35, G / 2), 0)
            n = int(wd / 0.17)
            for k in range(n):
                x = m - wd / 2 + 0.085 + (wd - 0.17) * k / (n - 1)
                f.put(turned(M, 'bron', [(0.0, 0.2), (0.062, 0.2), (0.066, 0.23), (0.066, 3.92), (0.062, 3.95), (0, 3.95)], (x, y + 0.20, 0), segs=14))
            f.b('plinth', (wd, 0.34, 0.2), (m, y + 0.17, 0.10), 0.015, own=True)
            f.b('s2', (wd - 0.2, 0.02, 0.02), (m, y + 0.06, 0.215), 0)
            f.b('s3', (wd - 0.2, 0.02, 0.02), (m, y + 0.06, 3.965), 0)
        else:                                            # the lounge's own ground window: curtains, a warm room
            f.b('plinth', (wd, 0.4, 0.5), (m, y + 0.05, 0.25), 0.015, own=True)
            winlit(f, m, wd - 0.05, 0.55, 3.2, y)
            f.b('lac', (wd, 0.1, 0.7), (m, y + 0.1, G - 0.75), 0)
        if i in (0, 1, 5, 6):
            RS.awning(f, m, wd + 0.34, 4.05, drop=0.85, out=1.5)
    # ---- the way in: an arch of light in lacquer, five rings going in, bronze doors, a flat bronze canopy with a round front
    m, wd = bays[3]
    f.b('lac', (wd + 0.1, 0.06, G), (m, 2.9, G / 2), 0)
    for q in (-1, 1):
        f.b('lac', (0.06, 2.9, G), (m + q * (wd / 2 + 0.02), 1.5, G / 2), 0)
    f.b('lac', (wd + 0.1, 2.9, 0.06), (m, 1.5, 3.95), 0)
    slabs(f, wd + 0.1, 0.0, 2.9, 0.12, 0.9, 0.95, 'cast')
    for k in range(5):
        r, y, h = 1.62 - k * 0.045, 0.55 + k * 0.45, 2.02
        pts = [(m - r, y, 0.12), (m - r, y, h)] + [(m - r * math.cos(math.pi * j / 28), y, h + r * math.sin(math.pi * j / 28)) for j in range(1, 28)] + [(m + r, y, h), (m + r, y, 0.12)]
        f.put(C.poly_tube('rib', [(x, yy + 0.05, z) for x, yy, z in pts], 0.075, M['bron'], closed=False))
        f.put(C.poly_tube('lit', [(m + (x - m) * 0.955, yy, h + (z - h) * 0.955 if z > h else z) for x, yy, z in pts], 0.017, M[SUN[k]], closed=False))
    for q in (-1, 1):
        cx = m + q * 0.70
        f.b('glz', (1.12, 0.014, 2.2), (cx, 2.72, 1.42), 0)
        for s in (-1, 1):
            f.b('brz', (0.11, 0.06, 2.5), (cx + s * 0.62, 2.72, 1.37), 0.008)
        for z, h in ((0.26, 0.28), (2.58, 0.12)):
            f.b('brz', (1.34, 0.06, h), (cx, 2.72, z), 0.008)
        f.put(pipe(M, 'brass2', [(m + q * 0.16, 2.62, 0.85), (m + q * 0.16, 2.62, 2.15)], 0.02))
        for z in (0.95, 2.05):
            f.put(pipe(M, 'brass2', [(m + q * 0.16, 2.62, z), (m + q * 0.16, 2.70, z)], 0.012))
    f.b('loun', (2.6, 0.03, 2.5), (m, 2.86, 1.4), 0)
    cn = 40                                              # the canopy
    edge = [(m + 3.0 * math.cos(math.pi * j / cn), -0.35 - 2.75 * math.sin(math.pi * j / cn) ** 0.8) for j in range(cn + 1)]
    ring = [(m + 3.0, 0.0)] + edge + [(m - 3.0, 0.0)]
    N = len(ring)
    v = [(x, y, z) for z in (4.18, 4.52) for x, y in ring]
    f.put(mesh(v, [list(range(N)), list(range(N, 2 * N))[::-1]] + [[k, (k + 1) % N, N + (k + 1) % N, N + k] for k in range(N)], M['brz']))
    for z, mm, r in ((4.20, 's1', 0.018), (4.35, 's2', 0.018), (4.50, 's3', 0.018)):
        f.put(C.poly_tube('lip', [(m + (x - m) * 1.006, y * 1.006 - 0.01, z) for x, y in edge], r, M[mm], closed=False))
    for j in range(7):                                   # spots let into its underside
        for k in range(4):
            x, y = m - 2.4 + j * 0.8, -0.45 - k * 0.66
            if ((x - m) / 2.8) ** 2 + ((y + 0.35) / 2.5) ** 2 < 0.96:
                f.put(turned(M, 'spot', [(0, 4.168), (0.055, 4.168), (0.06, 4.18), (0, 4.18)], (x, y, 0), segs=14))
                f.put(turned(M, 'brass2', [(0.055, 4.165), (0.085, 4.165), (0.085, 4.182), (0.055, 4.182)], (x, y, 0), segs=16))
    for q in (-1, 1):
        f.put(pipe(M, 'brz', [(m + q * 2.3, -2.0, 4.5), (m + q * 2.3, 0.05, 6.1)], 0.026))
    # ---- upstairs: stone piers and the lounge's windows either side, the sun wall in the middle
    z0 = G + 0.27
    c0, c1 = us[2] + 0.35, us[5] - 0.35                  # the middle: three bays wide
    for i, u in enumerate(us):
        if i in (3, 4):
            continue
        h = top - z0
        for k in range(3):
            f.b('col', (cw - 0.3, 0.75, h / 3 - 0.022), (u, 0.45, z0 + h / 3 * (k + 0.5)), 0.018, own=True)
        f.b('dark', (cw - 0.42, 0.6, h), (u, 0.46, z0 + h / 2), 0)
    for i in (0, 1, 5, 6):
        m2, w2 = bays[i][0], bays[i][1] + 0.3
        for q in range(3):
            f.b('col', (w2 / 3 - 0.014, 0.34, 0.62), (m2 + (q - 1) * w2 / 3, 0.66, z0 + 0.33), 0.012, own=True)
            f.b('pale', (w2 / 3 - 0.014, 0.42, 0.62), (m2 + (q - 1) * w2 / 3, 0.60, top - 0.33), 0.012, own=True)
        winlit(f, m2, w2 - 0.02, z0 + 0.72, top - z0 - 1.36, 0.72)
        f.b('col', (0.3, 0.1, 0.1), (m2, 0.9, z0 + 2), 0)
        for q in (-1, 1):                                # little washers on the sill, up the reveals
            f.b('brz', (0.16, 0.12, 0.09), (m2 + q * (w2 / 2 - 0.2), 0.46, z0 + 0.78), 0.01)
            f.b('spot', (0.12, 0.08, 0.01), (m2 + q * (w2 / 2 - 0.2), 0.46, z0 + 0.83), 0)
    cwid = c1 - c0
    f.b('cast', (cwid, 0.5, mid - z0), (0, 0.65, (mid + z0) / 2), 0.02, own=True)
    f.b('lac', (cwid - 0.5, 0.06, mid - z0 - 0.7), (0, 0.38, (mid + z0) / 2), 0)
    nf = 86
    for k in range(nf):                                  # the screen: bronze fins, a line of the sunset in every gap, higher toward the middle
        x = -cwid / 2 + 0.3 + (cwid - 0.6) * k / (nf - 1)
        t = abs(k / (nf - 1) - 0.5) * 2
        f.b('bron', (0.045, 0.30, mid - z0 - 0.76), (x, 0.22, (mid + z0) / 2), 0.006)
        if k < nf - 1:
            hh = (mid - z0 - 0.9) * (0.98 - 0.62 * t ** 1.5) * (0.88 + 0.12 * math.sin(k * 1.9))
            s = hh / 5
            for j, mm in enumerate(SUN):
                f.b(mm, (0.022, 0.012, s * 0.94), (x + (cwid - 0.6) / (nf - 1) / 2, 0.335, z0 + 0.45 + s * (j + 0.5)), 0)
    f.b('brz', (cwid - 0.4, 0.42, 0.12), (0, 0.20, z0 + 0.36), 0.01)
    f.b('brz', (cwid - 0.4, 0.42, 0.12), (0, 0.20, mid - 0.36), 0.01)
    half_sun(f, 0, -0.10, 7.15, 3.55)
    for q in (-1, 1):                                    # steel arms holding the sun off the fins
        for x, z in ((2.6, 7.4), (1.2, 9.4), (2.0, 8.4)):
            f.b('brz', (0.05, 0.36, 0.05), (q * x, 0.06, z), 0)
    f.put(letters('Afterglow', 1.55, M['s3'], (0, -0.34, 6.05), font=SCRIPT, depth=0.07, bevel=0.026, spacing=1.02))
    f.b('brz', (6.4, 0.05, 0.05), (0, -0.16, 6.0), 0.006)
    for x in (-2.9, -1.2, 0.6, 2.4):
        f.b('brz', (0.045, 0.32, 0.045), (x, -0.08, 6.0), 0)
    # the blade on the corner
    bx = us[7] + 0.05
    f.b('lac', (0.34, 1.35, 6.4), (bx, -0.95, 7.9), 0.02)
    for z in (4.68, 11.12):
        f.b('brz', (0.42, 1.43, 0.12), (bx, -0.95, z), 0.015)
    for z in (5.6, 8.6):
        f.b('brz', (0.12, 0.5, 0.12), (bx, -0.10, z), 0.01)
    for s in (-1, 1):
        for i, ch in enumerate('AFTERGLOW'):
            f.put(at(letters(ch, 0.62, M[SUN[min(4, i * 5 // 9)]], (0, 0, 0), font=DECO, depth=0.04, bevel=0.012), (bx + s * 0.20, -0.95, 10.35 - i * 0.665), RZ(90 * s)))
        pts = [(-1.56, 4.8), (-1.56, 11.0), (-0.34, 11.0), (-0.34, 4.8)]
        f.put(C.poly_tube('edge', [(bx + s * 0.185, a, z) for a, z in pts + pts[:1]], 0.018, M['s1'], closed=False))
    # ---- cornices: stone in blocks, the middle standing higher
    def cornice(w, a, c, z, y=0.16):
        k = max(1, round((c - a) / 1.8))
        for i in range(k):
            x, q = a + (c - a) * (i + .5) / k, (c - a) / k
            w.b('pale', (q - .01, .75, .24), (x, y, z + .12), .018, own=True)
            w.b('pale', (q - .01, .95, .12), (x, y - .03, z + .30), .018, own=True)
            w.b('col', (q - .01, .35, .7), (x, y + .14, z + .71), .01, own=True)
            w.b('pale', (q - .01, .48, .09), (x, y + .14, z + 1.105), .01, own=True)
    cornice(f, -L / 2, c0, top)
    cornice(f, c1, L / 2, top)
    cornice(f, c0 - 0.1, c1 + 0.1, mid)
    # ---- the sides: cast panels between pilasters, vents, pipes, a stage door under a lamp; the back: bay doors and bins
    for w in (e, w_, b):
        LL = D if w is not b else L
        n = 6 if w is not b else 8
        for i in range(n):
            x, q = -LL / 2 + LL * (i + .5) / n, LL / n
            for k in range(3):
                w.b('cast', (q - .02, .4, top / 3 - .02), (x, .22, top / 3 * (k + .5)), .012, own=True)
            w.b('plinth', (q - .02, .5, .5), (x, .18, .25), .02, own=True)
        for i in range(n + 1):
            x = -LL / 2 + LL * i / n
            w.b('col', (.7, .5, top - .5), (max(-LL / 2 + .36, min(LL / 2 - .36, x)), .13, (top - .5) / 2 + .5), .02, own=True)
        w.b('dark', (LL - .3, .1, top - .2), (0, .5, top / 2), 0)
        cornice(w, -LL / 2, LL / 2, top)
        for i in range(n):
            x = -LL / 2 + LL * (i + .5) / n
            if i % 2:
                w.b('galv', (1.3, .08, .7), (x, -.0, 6.9), .01)
                for k in range(8):
                    w.b('dark', (1.2, .03, .03), (x, -.045, 6.62 + k * .08), 0, tilt=RX(30))
        for x in (-LL / 2 + 1.3, LL / 2 - 1.3):
            w.put(pipe(M, 'pale', [(x, -.10, .15), (x, -.10, top - .3)], .055))
            for z in (1.4, 4.0, 6.6, 9.0):
                w.b('galv', (.17, .16, .05), (x, -.06, z), .006)
    def steel_door(w, u, wd, h, lit=True):
        w.b('brz', (wd + .24, .12, h + .12), (u, -.03, h / 2 + .06), .012)
        w.b('alu', (wd, .07, h), (u, -.08, h / 2 + .03), .01)
        w.b('galv', (wd - .1, .012, .3), (u, -.12, .25), .004)
        w.put(pipe(M, 'galv', [(u + wd * .36, -.12, 1.0), (u + wd * .36, -.18, 1.03), (u + wd * .36, -.18, 1.27), (u + wd * .36, -.12, 1.3)], .013))
        if lit:
            RS.sconce(w, u, h + .45)
    steel_door(e, -6.2, 1.15, 2.2)
    steel_door(b, 9.5, 1.15, 2.2)
    steel_door(b, 4.4, 1.6, 2.2)
    for u in (-10.5, -6.0):
        b.b('brz', (3.5, .14, 3.3), (u, -.03, 1.65), .012)
        for k in range(26):
            b.b('galv', (3.3, .05, .112), (u, -.10, .10 + k * .121), .012)
        RS.sconce(b, u, 3.75)
    # ---- the roof: gravel, plant, the lounge's skylight, the back of the sign
    f.b('roofg', (L - .6, D - .6, .1), (0, D / 2, top + .05), 0)
    for x, y in ((-13, 17), (-11.4, 17), (-13, 20), (12, 20), (13.6, 20), (9, 15)):
        RS.acbox(f, x, y, top + .1)
    for i in range(5):
        for s in (-1, 1):
            f.b('s2' if i % 2 else 's3', (1.5, 1.3, .03), (-3.4 + i * 1.7, 12 + s * .56, top + .72), 0, tilt=RX(s * 28))
        f.b('brz', (.07, 2.5, .07), (-4.25 + i * 1.7, 12, top + .45), .005)
    f.b('brz', (8.7, 2.5, .4), (0, 12, top + .3), .02)
    f.b('plaster', (4.2, 3.4, 2.7), (-6, 20.5, top + 1.4), .02)
    f.b('roofg', (4.5, 3.7, .16), (-6, 20.5, top + 2.8), .02)
    for x in range(-6, 7, 2):
        f.put(pipe(M, 'galv', [(x, .95, mid - .3), (x, 3.0, top + .1)], .05))
    # ---- the pavement: big worn slabs, the carpet, the queue's ropes, the doorman's stand, a street sign on an easel, bronze bollards
    slabs(f, L, -4.2, 0.0, 0.105, 1.5, 1.4, 'cast')
    f.b('plumc', (2.6, 4.5, .02), (0, -1.9, .118), .003)
    for q in (-1, 1):
        f.b('brass2', (.05, 4.5, .026), (q * 1.32, -1.9, .118), .003)
        ys = [-.5, -2.0, -3.6]
        for y in ys:
            f.put(turned(M, 'brass2', [(0, 0), (.17, 0), (.17, .02), (.05, .05), (.024, .07), (.024, .88), (.045, .9), (.045, .94), (.02, .96), (.045, 1.0), (.03, 1.04), (0, 1.05)], (q * 1.75, y, .105), segs=26))
        for a, c in zip(ys, ys[1:]):
            f.put(C.tube('rope', [(q * 1.75, a + (c - a) * t, 1.0 - .26 * math.sin(math.pi * t)) for t in [i / 8 for i in range(9)]], radius=.026, mat=M['plumc'], res=3, bevel_res=3))
    xs = [3.6, 5.3, 7.0, 8.7]                            # the line runs along the wall under the cases
    for x in xs:
        f.put(turned(M, 'brass2', [(0, 0), (.17, 0), (.17, .02), (.05, .05), (.024, .07), (.024, .88), (.045, .9), (.045, .94), (.02, .96), (.045, 1.0), (.03, 1.04), (0, 1.05)], (x, -1.75, .105), segs=26))
    for a, c in zip(xs, xs[1:]):
        f.put(C.tube('rope', [(a + (c - a) * t, -1.75, 1.0 - .26 * math.sin(math.pi * t)) for t in [i / 8 for i in range(9)]], radius=.026, mat=M['plumc'], res=3, bevel_res=3))
    f.b('slat', (.6, .45, 1.05), (2.55, -1.2, .63), .02)
    f.b('brass2', (.66, .5, .035), (2.55, -1.2, 1.17), .01)
    f.b('shoplight', (.3, .06, .03), (2.55, -1.36, 1.28), .008)
    for x in (-16.2, -11.6, 11.6, 16.2):
        f.put(turned(M, 'brz', [(0, 0), (.13, 0), (.13, .05), (.085, .07), (.085, .84), (.10, .86), (.10, .92), (.06, .97), (0, .98)], (x, -3.9, .105), segs=28))
        f.put(turned(M, 's1', [(.087, .72), (.092, .72), (.092, .78), (.087, .78)], (x, -3.9, .105), segs=28))
    P2 = K.bake([p for p in P if p] + ST.build(M))
    return P2, 'Afterglow, a nightclub', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (-.42, -1.0, .24), 'zoom': .95}


BUILD = {'nt_glow': nt_glow}
if __name__ == '__main__':
    C.run(BUILD)
