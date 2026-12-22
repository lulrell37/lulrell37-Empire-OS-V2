"""Street furniture for any square, mall or campus (src/westgatePlan.js, later the university).
    .tools/blender.sh -b -t 3 --python tools/city/plaza.py -- pz_bench pz_bin pz_bikes pz_planter
Front faces -Y (the game's +Z), origin in the middle on the ground.
"""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from civic import F, C, ST, bed_of, at, flat, pipe, turned, RX, RY, RZ, TAU, Matrix, Vector
from schools import bake

F.Lazy.MAKE.update({
    'pzoak': lambda: C.pbr('plaza_oak', asset='Wood049', tint=(0.5, 0.31, 0.16), mix=0.5, rough=0.55, normal=0.8),
    'pziron': lambda: flat('plaza_iron', (0.025, 0.03, 0.03), 0.42, coat=0.3),
    'pzhole': lambda: flat('plaza_dark', (0.008, 0.008, 0.009), 0.9),
    'pzrecy': lambda: flat('plaza_recycle', (0.03, 0.16, 0.34), 0.4, coat=0.3),
    'pzsteel': lambda: flat('plaza_steel', (0.55, 0.57, 0.58), 0.28, metal=1.0),
})
K = {'origin': (0, 0, 0)}
KEEP = {'_keep_origin': True}


def bez(p, n=14):
    """a smooth run through a few points (Catmull-Rom)"""
    q = [p[0]] + list(p) + [p[-1]]
    out = []
    for i in range(1, len(q) - 2):
        for k in range(n):
            t = k / n
            out.append(tuple(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(*q[i - 1:i + 3])))
    return out + [tuple(p[-1])]


def pz_bench():
    """a park bench: three cast iron frames with scrolled arms, a curved slatted seat and back"""
    ST.by.clear()
    M, P = F.Lazy(), []
    prof = bez([(-0.30, 0.425), (-0.25, 0.445), (-0.10, 0.430), (0.06, 0.415), (0.145, 0.44), (0.185, 0.53), (0.22, 0.68), (0.255, 0.83), (0.30, 0.90)], 10)   # y, z down the middle of the slats
    L = [0]
    for a, b in zip(prof, prof[1:]):
        L.append(L[-1] + math.dist(a, b))
    for k in range(13):
        s = 0.03 + k * (L[-1] - 0.06) / 12
        i = max(j for j in range(len(L) - 1) if L[j] <= s)
        t = (s - L[i]) / (L[i + 1] - L[i])
        y, z = (prof[i][0] + (prof[i + 1][0] - prof[i][0]) * t, prof[i][1] + (prof[i + 1][1] - prof[i][1]) * t)
        a = math.degrees(math.atan2(prof[i + 1][1] - prof[i][1], prof[i + 1][0] - prof[i][0]))
        P.append(at(C.rbox('sl', (1.84, 0.062, 0.026), (0, 0, 0), M['pzoak'], bev=0.007, segs=3), (0, y, z), RX(a)))
    for x in (-0.84, 0, 0.84):
        P.append(C.tube('fr', [(x, y + 0.012, z - 0.034) for y, z in prof], radius=0.018, mat=M['pziron'], res=2, bevel_res=3))
        for leg in ([(-0.24, 0.41), (-0.27, 0.28), (-0.235, 0.14), (-0.30, 0.018)], [(0.12, 0.40), (0.15, 0.27), (0.17, 0.14), (0.27, 0.018)], [(-0.255, 0.20), (-0.05, 0.27), (0.158, 0.20)]):
            P.append(C.tube('lg', [(x, y, z) for y, z in bez(leg, 8)], radius=0.019, mat=M['pziron'], res=2, bevel_res=3))
        for y in (-0.30, 0.27):
            P.append(turned(M, 'pziron', [(0, 0), (0.042, 0), (0.042, 0.008), (0.022, 0.02), (0, 0.022)], (x, y, 0), segs=20))
        if x:
            sc = [(-0.245 + 0.045 * (1 - q / 22) * math.cos(q * 0.42), 0.615 + 0.045 * (1 - q / 22) * math.sin(q * 0.42)) for q in range(18, -1, -1)]
            P.append(C.tube('ar', [(x, y, z) for y, z in sc + bez([(-0.18, 0.655), (-0.05, 0.665), (0.08, 0.645), (0.20, 0.625)], 8)], radius=0.016, mat=M['pziron'], res=2, bevel_res=3))
            P.append(C.tube('ap', [(x, y, z) for y, z in bez([(-0.22, 0.43), (-0.255, 0.50), (-0.215, 0.575)], 8)], radius=0.015, mat=M['pziron'], res=2, bevel_res=3))
    return bake(P), 'park bench', K, KEEP


def pz_bin():
    """litter and recycling: two slatted drums with spun lids on one plinth"""
    ST.by.clear()
    M, P = F.Lazy(), []
    P.append(C.softbox('pl', (1.30, 0.62, 0.07), radius=0.03, step=0.08, mat=M['concrete']))
    P[-1] = at(P[-1], (0, 0, 0.035))
    for x, m in ((-0.32, 'pziron'), (0.32, 'pzrecy')):
        P.append(turned(M, 'pzhole', [(0, 0), (0.215, 0), (0.215, 0.78), (0, 0.78)], (x, 0, 0.08), segs=36))
        for z in (0.10, 0.80):
            P.append(turned(M, m, [(0.20, 0), (0.262, 0), (0.268, 0.01), (0.268, 0.045), (0.262, 0.055), (0.20, 0.055)], (x, 0, z), segs=48))
        for k in range(24):
            a = TAU * k / 24
            P.append(at(C.rbox('st', (0.044, 0.014, 0.68), (0, 0, 0), M['pzoak' if m == 'pziron' else m], bev=0.004, segs=2), (x + 0.245 * math.cos(a), 0.245 * math.sin(a), 0.475), RZ(math.degrees(a) + 90)))
        P.append(turned(M, m, [(0.12, 0), (0.262, 0), (0.262, 0.02), (0.235, 0.075), (0.18, 0.115), (0.12, 0.13), (0.112, 0.125), (0.112, 0.03)], (x, 0, 0.855), segs=48))
        P.append(turned(M, 'pzhole', [(0, 0), (0.118, 0)], (x, 0, 0.90), segs=32))
        for k in range(3):
            a = TAU * k / 3 + 0.5
            P.append(pipe(M, m, [(x + 0.15 * math.cos(a), 0.15 * math.sin(a), 0.96), (x + 0.15 * math.cos(a), 0.15 * math.sin(a), 1.08)], 0.009))
        P.append(turned(M, m, [(0, 0.075), (0.06, 0.07), (0.15, 0.04), (0.205, 0), (0.205, -0.012), (0, -0.004)], (x, 0, 1.085), segs=48))
        P.append(turned(M, m, [(0, 0), (0.02, 0.004), (0.024, 0.024), (0.014, 0.042), (0, 0.046)], (x, 0, 1.155), segs=20))
    return bake(P), 'litter and recycling', K, KEEP


def pz_bikes():
    """five stainless hoops on a rail plate"""
    ST.by.clear()
    M, P = F.Lazy(), []
    for s in (-1, 1):
        P.append(C.rbox('rl', (3.5, 0.06, 0.012), (0, s * 0.30, 0.006), M['pzsteel'], bev=0.003, segs=2))
    for k in range(5):
        x = -1.5 + k * 0.75
        P.append(C.tube('hp', [(x, -0.30, 0.01)] + [(x, -0.30 + 0.18 * (1 - math.cos(q)), 0.62 + 0.18 * math.sin(q)) for q in [math.pi / 2 * i / 8 for i in range(9)]] + [(x, 0.12 + 0.18 * math.sin(q), 0.62 + 0.18 * math.cos(q)) for q in [math.pi / 2 * i / 8 for i in range(9)]] + [(x, 0.30, 0.01)], radius=0.024, mat=M['pzsteel'], res=2, bevel_res=4, smooth_path=False))
        P.append(pipe(M, 'pzsteel', [(x, -0.30, 0.36), (x, 0.30, 0.36)], 0.014))
        for y in (-0.30, 0.30):
            P.append(turned(M, 'pzsteel', [(0, 0), (0.06, 0), (0.06, 0.008), (0.03, 0.016), (0, 0.016)], (x, y, 0.012), segs=24))
    return bake(P), 'bike rack', K, KEEP


def pz_planter():
    """a big turned stone bowl on a foot, planted"""
    ST.by.clear()
    M, P = F.Lazy(), []
    P.append(turned(M, 'concrete', [(0, 0), (0.44, 0), (0.46, 0.02), (0.46, 0.07), (0.40, 0.10), (0.33, 0.14), (0.31, 0.19), (0.36, 0.24), (0.52, 0.31), (0.66, 0.42), (0.74, 0.56), (0.77, 0.66), (0.82, 0.69), (0.835, 0.72), (0.82, 0.755), (0.76, 0.76), (0.72, 0.74), (0.70, 0.66), (0, 0.66)], (0, 0, 0), segs=72))
    P.append(turned(M, 'soil', [(0, 0.03), (0.4, 0.02), (0.715, 0)], (0, 0, 0.68), segs=40))
    import random
    r = random.Random(5)
    for k in range(150):                                            # a fountain of arching leaves, wide low ones round the rim
        a, u = r.uniform(0, TAU), r.random()
        h, out, w = (0.85 - 0.45 * u) * r.uniform(.8, 1.1), 0.22 + 0.62 * u, r.uniform(0.022, 0.036)
        x0, y0 = 0.42 * u * math.cos(a), 0.42 * u * math.sin(a)
        ca, sa = math.cos(a), math.sin(a)
        rows = []
        for i in range(9):
            t = i / 8
            d, z = out * t ** 1.3, 0.70 + h * math.sin(t * (1.75 + 0.55 * u)) * (1 if t < .9 else .98)
            ww = w * math.sin(math.pi * min(1, 0.12 + 0.88 * t)) ** 0.7 if t < 1 else 0.001
            cx, cy = x0 + d * ca, y0 + d * sa
            rows.append([(cx - sa * ww, cy + ca * ww, z), (cx, cy, z - ww * 0.35), (cx + sa * ww, cy - ca * ww, z)])
        P.append(C.loft('lf', rows, M[('leaf', 'leaf_lite', 'leaf_deep', 'leaf')[k % 4]], closed=False))
        C.solidify(P[-1], 0.002, 0)
    return bake(P), 'stone planter', K, KEEP


if __name__ == '__main__':
    C.run({'pz_bench': pz_bench, 'pz_bin': pz_bin, 'pz_bikes': pz_bikes, 'pz_planter': pz_planter})
