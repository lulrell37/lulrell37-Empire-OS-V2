"""Inside the Empire City Museum on Press Row (src/museumIn.js furnishes it; the building is tools/city/museum.py). What real ones have (the Met's great hall, Wellcome Collection's display guide,
the Purdue and Hilliard hanging guides): pictures centred at 1.45 m, plinths and cases with room to walk round, a low rail, a bench facing the wall, a label at hand height.
Our own: a hunter's skeleton walking in the great hall, painters of our own places, an ironclad, a capsule home from space, three abstract sculptures, a shop.
Fronts face -Y; metres; origin on the floor in the middle, wall pieces with their back at y = 0, hung pieces from the ceiling down.
    .tools/blender.sh -b -t 6 --python tools/interiors/museum_in.py -- all | mz_dino ...
"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import night_in as N
from night_in import (C, D, Lz, rb, turned, pipe, at, flat, glow, RX, RY, RZ, TAU, softbox, ring, ball, cylx, plan_prism, cyl, T, DECO, GL, ME, VL, fab, pbr, loft)
from mathutils import Vector, Matrix
import numpy as np
ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'art')

D.MAKE.update({
    'bone': lambda: pbr('mz_bone', asset='Concrete034', tint=(0.40, 0.27, 0.155), mix=0.86, rough=0.58, normal=0.7, size=1024), 'bond': lambda: pbr('mz_bonedark', asset='Concrete034', tint=(0.20, 0.125, 0.07), mix=0.88, rough=0.7, normal=0.7, size=512),
    'tth': lambda: flat('mz_tooth', (0.20, 0.12, 0.06), 0.22, coat=0.6), 'plw': lambda: flat('mz_plinth', (0.80, 0.79, 0.76), 0.7), 'pld': lambda: flat('mz_plinthdark', (0.035, 0.045, 0.055), 0.6), 'sand': lambda: pbr('mz_sand', asset='Concrete034', tint=(0.46, 0.35, 0.23), mix=0.9, rough=0.98, normal=1.0, size=512),
    'mar': lambda: pbr('mz_marble', asset='Marble012', tint=(0.80, 0.79, 0.76), mix=0.62, rough=0.24, normal=0.05, size=1024), 'brn': lambda: pbr('mz_bronze', asset='Concrete034', tint=(0.34, 0.19, 0.085), mix=0.88, rough=0.42, metal=0.82, normal=0.25, size=1024), 'ver': lambda: pbr('mz_verdigris', asset='Concrete034', tint=(0.15, 0.27, 0.22), mix=0.85, rough=0.8, normal=0.8, size=512),
    'irn': lambda: pbr('mz_iron', asset='Concrete034', tint=(0.062, 0.060, 0.060), mix=0.86, rough=0.66, metal=0.35, normal=0.8, size=1024), 'rst': lambda: pbr('mz_rust', asset='Concrete034', tint=(0.20, 0.085, 0.035), mix=0.9, rough=0.9, normal=1.0, size=512),
    'bra': ME('mzbrass', (0.72, 0.50, 0.20), 0.26), 'cop': ME('mzcopper', (0.55, 0.25, 0.13), 0.34), 'hull': lambda: flat('mz_hull', (0.075, 0.08, 0.09), 0.4, coat=0.3), 'red2': lambda: flat('mz_hullred', (0.28, 0.035, 0.02), 0.45), 'dkw': lambda: pbr('mz_deck', asset='Wood051', tint=(0.46, 0.31, 0.17), mix=0.8, rough=0.5, normal=0.3, size=512),
    'char': lambda: pbr('mz_char', asset='Concrete034', tint=(0.055, 0.04, 0.032), mix=0.9, rough=0.85, normal=0.9, size=1024), 'tan2': lambda: pbr('mz_ablate', asset='Concrete034', tint=(0.26, 0.17, 0.10), mix=0.88, rough=0.8, normal=0.9, size=1024), 'mn': lambda: pbr('mz_moonrock', asset='Concrete034', tint=(0.17, 0.17, 0.18), mix=0.85, rough=0.95, normal=1.6, size=512),
    'ink': lambda: flat('mz_ink', (0.03, 0.035, 0.045), 0.7), 'lbl': lambda: flat('mz_label', (0.86, 0.85, 0.82), 0.6), 'tl': lambda: flat('mz_teal', (0.02, 0.16, 0.17), 0.5), 'gW2': GL('mzled', (1.0, 0.92, 0.80), (1.0, 0.84, 0.62), 1.6), 'gild': ME('mzgilt', (0.66, 0.44, 0.16), 0.36),
    'su': GL('mzsun', (1.0, 0.76, 0.32), (1.0, 0.58, 0.16), 2.2), 'cv': lambda: fab('mzcanvas', (0.62, 0.55, 0.44), 0.95, 0.7)(), 'olv': lambda: flat('mz_ochre', (0.55, 0.33, 0.08), 0.6), 'gl0': lambda: flat('mz_glass', (0.75, 0.85, 0.86), 0.03, alpha=0.09),
})
A = math.radians


def spline(P, n):
    """n points evenly along a smooth line through P, with whatever else each point carries (a thickness)"""
    P = np.array(P, float); Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]]); o = []
    for i in range(1, len(Q) - 2):
        for k in range(24):
            t = k / 24; a, b, c, d = Q[i - 1:i + 3]
            o.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    o = np.array(o + [Q[-2]]); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(o[:, :3], axis=0), axis=1))])
    return np.array([[np.interp(s, L, o[:, k]) for k in range(o.shape[1])] for s in np.linspace(0, L[-1], n)])


def limb(M, m, P, n=16, k=10, flatx=1.0, flex=None):
    """a bone: a tube through P = [(x, y, z, r)…] whose thickness changes; flatx < 1 makes it a blade"""
    S = spline(P, max(3, (len(P) - 1) * k)); R = []
    for i, (x, y, z, r) in enumerate(S):
        t = Vector(S[min(i + 1, len(S) - 1)][:3] - S[max(i - 1, 0)][:3]).normalized(); u = Vector((1, 0, 0)) if abs(t.x) < 0.8 else Vector((0, 1, 0)); w = t.cross(u).normalized(); u = w.cross(t).normalized()
        R.append([tuple(Vector((x, y, z)) + u * math.cos(a) * r * flatx + w * math.sin(a) * r) for a in [e / n * TAU for e in range(n)]])
    return loft('lb', R, M[m], closed=True, cap_start=True, cap_end=True, smooth=True, uv=0.5)


def blob(M, m, loc, s, rot=None, seed=0, amp=0.0, n=20):
    """a knuckle or a stone: a ball squeezed to s, roughened by amp"""
    R, rn = [], random.Random(seed); f = [(rn.uniform(1, 4), rn.uniform(1, 4), rn.uniform(0, 6)) for _ in range(4)]
    for i in range(1, n // 2):
        th = i / (n // 2) * math.pi; row = []
        for j in range(n):
            ph = j / n * TAU; q = 1 + amp * sum(math.sin(a * th * 1.7 + c) * math.cos(b * 0 + round(b) * ph + c) for a, b, c in f) / 2
            row.append((s[0] * q * math.sin(th) * math.cos(ph), s[1] * q * math.sin(th) * math.sin(ph), s[2] * q * math.cos(th)))
        R.append(row)
    return at(loft('bl', R, M[m], closed=True, cap_start=True, cap_end=True, smooth=True, uv=0.5), loc, rot)


def case(M, w, d, h, z, m='plw'):
    """a plinth to z with a glass box of height h on it, a lit edge inside the top"""
    P = [rb(M, m, (w, d, z - 0.08), (0, 0, 0.08 + (z - 0.08) / 2), 0.004), rb(M, 'blk', (w - 0.06, d - 0.06, 0.08), (0, 0, 0.04), 0.0), rb(M, 'pld', (w - 0.05, d - 0.05, 0.012), (0, 0, z + 0.006), 0.0)]
    g = 0.012
    P += [rb(M, 'gl0', (w - 0.03, g, h), (0, s * (d / 2 - 0.02), z + h / 2), 0.0) for s in (-1, 1)] + [rb(M, 'gl0', (g, d - 0.05, h), (s * (w / 2 - 0.02), 0, z + h / 2), 0.0) for s in (-1, 1)]
    P += [rb(M, 'blkm', (w, d, 0.03), (0, 0, z + h + 0.015), 0.003)] + [rb(M, 'gW2', (w - 0.10, 0.018, 0.008), (0, s * (d / 2 - 0.05), z + h - 0.004), 0.0) for s in (-1, 1)]
    P += [rb(M, 'blkm', (0.012, 0.012, h), (a * (w / 2 - 0.018), b * (d / 2 - 0.018), z + h / 2), 0.0) for a in (-1, 1) for b in (-1, 1)]
    return P


def label(M, x, y, z, title, lines=3, w=0.26, tilt=-32):
    """a printed label on a tilted plate"""
    P = [rb(M, 'lbl', (w, 0.004, w * 0.62), (0, 0, 0), 0.001), T(M, title, w * 0.105, 'ink', (0, -0.003, w * 0.19), d=0.0006)] + [rb(M, 'ink', (w * (0.78 - 0.13 * (k % 2)), 0.0006, 0.0035), (-0.01, -0.0025, w * (0.05 - k * 0.085)), 0.0) for k in range(lines)]
    return [at(o, (x, y, z), RX(tilt)) for o in P]


def rail(M, x0, y0, x1, y1, h=0.42):
    """a low rail round a big exhibit"""
    P = [pipe(M, 'gun', [(x0, y0, h), (x1, y0, h), (x1, y1, h), (x0, y1, h), (x0, y0, h)], 0.011)]
    for (a, b), (c, d) in (((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))):
        n = max(1, round(math.hypot(c - a, d - b) / 1.3))
        P += [cyl(M, 'gun', 0.012, h, (a + (c - a) * k / n, b + (d - b) * k / n, 0), 12, 0.001) for k in range(n)] + [cyl(M, 'gun', 0.035, 0.012, (a + (c - a) * k / n, b + (d - b) * k / n, 0), 16, 0.002) for k in range(n)]
    return P


def b_dino():
    """a great hunter's skeleton, mid-stride on a low plinth of sand: 8 m from nose to tail, head towards -y; every vertebra, rib and tooth its own piece, on an iron armature"""
    M, P, rn = Lz(), [], random.Random(4)
    # the plinth and its rail
    P += [rb(M, 'pld', (2.7, 7.0, 0.26), (0, 0.1, 0.13), 0.01), rb(M, 'sand', (2.6, 6.9, 0.03), (0, 0.1, 0.27), 0.01)] + [blob(M, 'rst' if k % 3 else 'mn', (rn.uniform(-1.15, 1.15), rn.uniform(-3.1, 3.3), 0.285), (rn.uniform(.03, .11),) * 2 + (rn.uniform(.02, .06),), None, k, 0.25, 12) for k in range(34)]
    P += rail(M, -1.62, -3.75, 1.62, 3.95)
    # the backbone: nose end first. y, z, half thickness of a vertebra
    SP = [(0, -2.42, 3.30, .062), (0, -2.05, 3.34, .072), (0, -1.70, 3.17, .085), (0, -1.36, 2.90, .096), (0, -.95, 2.74, .100), (0, -.35, 2.72, .104), (0, .30, 2.70, .110), (0, .85, 2.62, .108), (0, 1.5, 2.52, .092), (0, 2.4, 2.47, .066), (0, 3.3, 2.56, .042), (0, 4.35, 2.78, .018)]
    n = 56; S = spline(SP, n)
    for i in range(n):
        p, r = Vector(S[i][:3]), S[i][3]; t = Vector(S[min(i + 1, n - 1)][:3] - S[max(i - 1, 0)][:3]).normalized(); ang = math.degrees(math.atan2(t.z, t.y)); L = 0.128
        P.append(at(turned(M, 'bone', [(0, -L * .46), (r, -L * .46), (r * 1.02, -L * .36), (r * .74, 0), (r * 1.02, L * .36), (r, L * .46), (0, L * .46)], (0, 0, 0), None, 18), p, RX(ang - 90)))
        q = i / (n - 1); hz = r * (2.9 if q < .16 else 2.5 if q < .30 else 3.5 if q < .55 else 3.1 * (1 - (q - .55) * 1.8))
        if hz > 0.012:   # the spine that stands up from it, leaning back
            P.append(at(loft('sp', [[(-.013, -r * .62, 0), (.013, -r * .62, 0), (.013, r * .5, 0), (-.013, r * .5, 0)], [(-.010, -r * .30, hz * .6), (.010, -r * .30, hz * .6), (.010, r * .56, hz * .6), (-.010, r * .56, hz * .6)], [(-.017, -r * .20, hz), (.017, -r * .20, hz), (.017, r * .72, hz), (-.017, r * .72, hz)]], M['bone'], closed=True, cap_start=True, cap_end=True, smooth=False, uv=.5), p + Vector((0, 0, r * .72)), RX(ang)))
        for s in (-1, 1):   # and the two that stand out from the sides
            w = r * (1.9 if q < .62 else 1.9 * (1 - (q - .62) * 2.6))
            if w > 0.02: P.append(limb(M, 'bone', [(p.x + s * r * .6, p.y, p.z + r * .5, r * .26), (p.x + s * (r * .6 + w), p.y + r * .5, p.z + r * .62, r * .17)], 8, 4))
        if q > .56 and q < .92:   # chevrons under the tail
            h = .20 * (1 - (q - .56) * 2.2); P.append(limb(M, 'bone', [(0, p.y + .05, p.z - r * .9, .013), (0, p.y + .05 + h * .4, p.z - r - h, .010)], 8, 4))
    # ribs: a cage deepest behind the shoulder
    for k, i in enumerate(range(14, 28)):
        p, r = Vector(S[i][:3]), S[i][3]; q = k / 13; dp = 1.02 * math.sin(math.pi * (0.24 + 0.62 * q)) ** .9; wd = .40 * math.sin(math.pi * (0.22 + 0.58 * q)) ** .7; bk = .26 + .12 * q
        for s in (-1, 1):
            P.append(limb(M, 'bone', [(s * r * 1.0, p.y, p.z + r * .3, .026), (s * wd * .72, p.y + .03, p.z - .02, .027), (s * wd, p.y + bk * .4, p.z - dp * .36, .024), (s * wd * .92, p.y + bk * .75, p.z - dp * .70, .021), (s * wd * .42, p.y + bk, p.z - dp, .013)], 10, 7, .62))
    for k in range(9):   # belly ribs
        y = -.62 + k * .15; z = 1.74 + .05 * math.sin(k * .4) + k * .022; P.append(limb(M, 'bone', [(-.24, y - .10, z + .13, .008), (0, y, z, .013), (.24, y - .10, z + .13, .008)], 8, 6))
    # hips: the big fan of the ilium, the pubis with its boot, the ischium
    for s in (-1, 1):
        O = [(-.62, .10), (-.52, .30), (-.24, .42), (.10, .43), (.42, .34), (.60, .12), (.50, -.03), (.20, -.06), (.12, -.16), (-.10, -.16), (-.20, -.05), (-.44, -.06)]
        P.append(at(plan_prism(M, 'bone', [(-a, b) for a, b in O][::-1], -.022, .022), (s * .165, .42, 2.62), Matrix.Rotation(math.pi / 2, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X')))
        P += [limb(M, 'bone', [(s * .16, .32, 2.50, .062), (s * .09, .06, 2.08, .040), (s * .03, -.12, 1.74, .044), (s * .02, -.10, 1.66, .062)], 12, 8, .7), limb(M, 'bone', [(s * .02, -.30, 1.67, .034), (s * .02, -.08, 1.65, .062), (s * .02, .22, 1.69, .030)], 12, 6, .7), limb(M, 'bone', [(s * .16, .54, 2.50, .052), (s * .08, .90, 2.14, .030), (s * .03, 1.18, 1.84, .036)], 12, 8, .7)]
    # legs, one forward and one pushing off
    for s, K, F, tq in ((-1, [(.50, 2.52), (-.30, 1.86), (.10, 1.02), (-.18, .50)], [-.40, .33], 0), (1, [(.44, 2.52), (.16, 1.72), (1.00, 1.12), (1.12, .60)], [1.00, .38], 26)):
        x = s * .27; (hy, hz), (ky, kz), (ay, az), (my, mz) = K; X = s * .33
        P += [blob(M, 'bone', (s * .20, hy, hz), (.07, .075, .075), None, 1, .05), limb(M, 'bone', [(s * .22, hy, hz, .062), (x, hy + (ky - hy) * .12, hz + (kz - hz) * .12 + .02, .096), (x, (hy + ky) / 2 - .05, (hz + kz) / 2 + .03, .062), (x, ky, kz + .07, .078), (x, ky - .01, kz, .100)], 16, 9)]
        P += [blob(M, 'bone', (x + e * .05, ky - .02, kz - .02), (.05, .09, .075), None, 2, .05) for e in (-1, 1)] + [blob(M, 'bone', (x, ky - .13, kz + .03), (.032, .028, .045), None, 3)]
        P += [limb(M, 'bone', [(x, ky + .03, kz - .07, .098), (x, ky + (ay - ky) * .18, kz + (az - kz) * .18, .066), (x, (ky + ay) / 2 - .02, (kz + az) / 2, .044), (x, ay - .01, az + .06, .054), (X, ay, az, .070)], 14, 8), limb(M, 'bone', [(x + s * .10, ky + .05, kz - .08, .044), (x + s * .085, (ky + ay) / 2 + .02, (kz + az) / 2, .015), (X + s * .05, ay + .01, az + .03, .020)], 10, 8)]
        for e in (-1, 0, 1): P.append(limb(M, 'bone', [(X + e * .038, ay, az - .05, .040), (X + e * .055, (ay + my) / 2, (az + mz) / 2, .029), (X + e * .085, my, mz, .040)], 12, 7))
        for e, L in ((-1, .46), (0, .56), (1, .42)):   # three toes, knuckle by knuckle, with a claw
            fy, fz = F[0] if False else my, mz; dx, y0, z0 = e * .42, my, mz; ln = [L * .40, L * .30, L * .18]; a, c = X + e * .085, y0; z = z0; pt = [(a, c, z)]
            for g, l in enumerate(ln): a += dx * l; c -= l; z = max(.335 + (.02 if g < 2 else 0), z0 + (.335 - z0) * (g + 1) / (1.6 if not tq else 2.2)); pt.append((a, c, z))
            for g in range(3): u, v = pt[g], pt[g + 1]; P += [limb(M, 'bone', [(*u, .042 - g * .005), tuple((u[h] + v[h]) / 2 for h in range(3)) + (.027 - g * .004,), (*v, .036 - g * .005)], 12, 5)]
            u = pt[-1]; P.append(limb(M, 'bond', [(*u, .032), (u[0] + dx * .07, u[1] - .08, u[2] + .012, .026), (u[0] + dx * .12, u[1] - .15, .305, .005)], 10, 6))
        P.append(limb(M, 'bone', [(X - s * .05, my + .06, mz + .06, .018), (X - s * .08, my + .10, mz - .03, .012), (X - s * .09, my + .06, mz - .10, .004)], 8, 5))
    # shoulder blades, wishbone, the small two-fingered arms
    for s in (-1, 1):
        P += [limb(M, 'bone', [(s * .30, -.42, 2.60, .050), (s * .34, -.80, 2.40, .036), (s * .31, -1.10, 2.10, .058), (s * .22, -1.14, 1.92, .070)], 12, 8, .5), limb(M, 'bone', [(s * .30, -1.12, 2.06, .040), (s * .36, -1.02, 1.86, .026), (s * .37, -.98, 1.72, .034)], 10, 6), limb(M, 'bone', [(s * .37, -.98, 1.72, .030), (s * .37, -1.12, 1.62, .018), (s * .35, -1.24, 1.60, .022)], 10, 5), limb(M, 'bone', [(s * .39, -.99, 1.70, .022), (s * .39, -1.13, 1.60, .012), (s * .37, -1.24, 1.58, .016)], 8, 5), limb(M, 'bone', [(s * .30, -1.14, 2.02, .018), (s * .15, -1.24, 1.92, .015), (0, -1.28, 1.86, .018)], 8, 5)]
        for e in (0, 1): P += [limb(M, 'bone', [(s * (.34 + e * .035), -1.25, 1.595, .015), (s * (.34 + e * .04), -1.34, 1.575, .010), (s * (.34 + e * .04), -1.41, 1.56, .012)], 8, 4), limb(M, 'bond', [(s * (.34 + e * .04), -1.41, 1.56, .013), (s * (.34 + e * .04), -1.46, 1.545, .010), (s * (.34 + e * .04), -1.49, 1.51, .002)], 8, 4)]
    # the skull, 1.05 m: bars of bone round open windows, a jaw with a proper bend, teeth like bananas. Its own frame: back of the head at 0, nose towards -y
    H = []; bar = lambda pts, n=10, f=.62: H.append(limb(M, 'bone', pts, n, 7, f))
    for s in (-1, 1):
        bar([(s * .17, .02, .10, .034), (s * .20, -.20, .20, .034), (s * .17, -.40, .22, .042), (s * .12, -.70, .20, .046), (s * .075, -.95, .125, .042), (s * .03, -1.05, .06, .030)])           # brow and nose ridge
        bar([(s * .20, .06, -.20, .034), (s * .235, -.20, -.15, .032), (s * .20, -.42, -.10, .046), (s * .15, -.72, -.09, .056), (s * .09, -.95, -.06, .058), (s * .03, -1.06, -.03, .046)])   # cheek and upper jaw
        bar([(s * .19, .00, .10, .034), (s * .215, .05, -.05, .026), (s * .20, .08, -.22, .036)])                                                                                          # back of the cheek
        bar([(s * .20, -.19, .20, .032), (s * .235, -.15, .04, .026), (s * .235, -.20, -.14, .032)])                                                                                       # behind the eye
        bar([(s * .17, -.38, .22, .042), (s * .205, -.36, .06, .030), (s * .20, -.41, -.10, .036)])                                                                                        # in front of it
        bar([(s * .13, -.66, .19, .036), (s * .155, -.62, .05, .030), (s * .16, -.66, -.08, .040)])
        H.append(at(plan_prism(M, 'bone', [(-.62, -.05), (-.66, .16), (-.92, .11), (-1.0, .02), (-.96, -.05)][::-1], -.012, .012), (s * .118, 0, 0), Matrix.Rotation(math.pi / 2, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X')))
        J = [(s * .20, .06, -.26, .040), (s * .215, -.14, -.34, .066), (s * .195, -.36, -.36, .062), (s * .14, -.66, -.345, .048), (s * .08, -.90, -.31, .046), (s * .025, -.99, -.28, .040)]; bar(J, 12, .5)
        for k in range(12):   # upper teeth, longest a third of the way back
            q = k / 11; y = -1.02 + q * .60; xx = np.interp(-y, [.42, .72, .95, 1.06], [.20, .15, .09, .03]); L = .055 + .095 * math.sin(math.pi * min(1, .18 + q * .9)) * (.85 + .3 * ((k * 7) % 3) / 2); z = np.interp(-y, [.42, .72, .95, 1.06], [-.13, -.13, -.10, -.06])
            H.append(limb(M, 'tth', [(s * xx, y, z, .020), (s * xx, y - .004, z - L * .55, .015), (s * xx * .98, y + .022, z - L, .003)], 8, 5, .7))
        for k in range(11):
            q = k / 10; y = -.96 + q * .56; xx = np.interp(-y, [.36, .66, .90, .99], [.19, .135, .078, .025]); L = .045 + .055 * math.sin(math.pi * (.2 + q * .7)); z = np.interp(-y, [.36, .66, .90, .99], [-.31, -.31, -.275, -.25])
            H.append(limb(M, 'tth', [(s * xx * .96, y, z - .01, .017), (s * xx * .96, y, z + L * .55, .012), (s * xx * .95, y + .016, z + L, .003)], 8, 5, .7))
    H += [limb(M, 'bone', [(-.18, -.02, .11, .036), (0, .00, .15, .044), (.18, -.02, .11, .036)], 12, 6), limb(M, 'bone', [(-.17, -.30, .22, .030), (0, -.30, .245, .040), (.17, -.30, .22, .030)], 12, 6, 1.3), blob(M, 'bone', (0, .03, .03), (.09, .07, .11), None, 5, .06), limb(M, 'bone', [(0, -.30, .24, .05), (0, -.60, .225, .055), (0, -.92, .13, .045)], 12, 6, 1.7)]
    P += [at(o, (0, -2.44, 3.34), RX(-9)) for o in H]
    # the armature that carries it
    P += [pipe(M, 'irn', [(0, .36, .27), (0, .36, 2.52)], .028), pipe(M, 'irn', [(0, -.98, .27), (0, -.98, 2.62)], .022), pipe(M, 'irn', [(0, 2.3, .27), (0, 2.3, 2.38)], .014), pipe(M, 'irn', [tuple(p[:3] - np.array([0, 0, p[3] * 1.12])) for p in S[2:46:2]], .013)] + [cyl(M, 'irn', .09, .02, (0, y, .28), 24, .003) for y in (.36, -.98, 2.3)]
    P += [pipe(M, 'irn', [(x, y, .28), (x, y, z)], .010) for x, y, z in ((.33, 1.10, .60), (-.33, -.14, .52))]
    # its label stand
    P += [at(o, (-1.30, -4.02, 0)) for o in [cyl(M, 'gun', .10, .015, (0, 0, 0), 24, .003), pipe(M, 'gun', [(0, 0, 0), (0, 0, .92)], .014)] + label(M, 0, -.02, .98, 'BONES OF THE BAY', 5, .44)]
    return P, 'the great hunter, a mounted skeleton', {}


def painting(k, w, title):
    def f():
        M = Lz(); h = w * (0.545 if k in (1,) else 0.5 if k in (2, 7) else 0.564)
        q = C.mesh_obj('cv', [(-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2)], [(0, 1, 2, 3)], pbr('mz_art%d' % k, rough=0.5, maps={'Color': os.path.join(ART, 'mz_%d.jpg' % k)}))
        uv = q.data.uv_layers.new(name='UVMap')
        for i, t in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): uv.data[i].uv = t
        F = [(0, .004), (.006, .014), (.020, .018), (.034, .010), (.052, .034), (.078, .052), (.100, .046), (.112, .024), (.116, -.030)]
        if k in (3, 7): F = [(0, .004), (.004, .016), (.03, .016), (.034, .030), (.062, .030), (.066, -.030)]   # the modern ones: a plain dark moulding
        m = 'wal' if k in (3, 7) else 'gild'
        P = [q, loft('fr', [[(-w / 2 - o, -d, -h / 2 - o), (w / 2 + o, -d, -h / 2 - o), (w / 2 + o, -d, h / 2 + o), (-w / 2 - o, -d, h / 2 + o)] for o, d in F], M[m], smooth=False), rb(M, 'blk', (w + .1, .004, h + .1), (0, .028, 0), 0)]
        if m == 'gild':
            for sx in (-1, 1):
                for sz in (-1, 1):   # a leaf carved over each corner
                    c = Vector((sx * (w / 2 + .064), -.048, sz * (h / 2 + .064))); P += [blob(M, 'gild', c, (.036, .014, .036), None, 1)] + [at(blob(M, 'gild', (0, 0, .052), (.017, .010, .040), None, 2, 0, 12), c, RY(a)) for a in (0, 90, 180, 270)]
            nb = 2 * round(w / .05)
            P += [blob(M, 'gild', (-w / 2 + (i + .5) * w / nb, -.017, sz * (h / 2 + .027)), (.0085, .006, .0085), None, 1, 0, 8) for i in range(nb) for sz in (-1, 1)]
        P += [pipe(M, 'bra', [(0, .02, h / 2 + .05), (0, -.10, h / 2 + .20), (0, -.19, h / 2 + .20)], .006), cylx(M, 'bra', .019, w * .42, (0, -.19, h / 2 + .19)), rb(M, 'gW2', (w * .40, .016, .006), (0, -.19, h / 2 + .170), 0)]
        P += [rb(M, 'lbl', (.17, .004, .11), (w / 2 + .30, .024, -h / 2 + .02), .001), T(M, title, .0145, 'ink', (w / 2 + .30, .020, -h / 2 + .045), d=.0006)] + [rb(M, 'ink', (.12 - .03 * (j % 2), .0006, .003), (w / 2 + .29, .0215, -h / 2 + .02 - j * .014), 0) for j in range(3)]
        return [at(o, (0, -.032, h / 2 + .13)) for o in P], title, {}
    return f


for k_, w_, t_ in ((1, 2.2, 'The Mill at Noon'), (2, 2.4, 'August, Empire Beach'), (3, 1.9, 'The Gate in Fog'), (4, 1.7, 'First Snow'), (5, 2.2, 'The Mountain Wakes'), (6, 1.7, 'Lagoon'), (7, 2.0, 'Last Call'), (8, 1.9, 'The Eel Catchers')):
    globals()['p_%d' % k_] = painting(k_, w_, t_)


def b_bench():
    """a gallery bench: a long buttoned pad on a walnut frame"""
    M = Lz(); P = [softbox('bn', (1.8, .56, .13), .05, .04, M['tan'], deform=C.cushion_deform(.012, .006, .003), loc=(0, 0, .40)), rb(M, 'wal', (1.76, .52, .05), (0, 0, .315), .006)]
    P += [rb(M, 'wal', (.055, .46, .29), (s * .74, 0, .145), .006) for s in (-1, 1)] + [rb(M, 'bra', (1.42, .02, .02), (0, 0, .10), .003)] + [turned(M, 'tan', [(0, 0), (.013, 0), (.011, .006), (0, .008)], (x, y, .462), None, 12) for x in (-.6, -.2, .2, .6) for y in (-.13, .13)]
    return P, 'a gallery bench', {}


def b_desk():
    """the ticket desk: a curved counter of pale stone and walnut slats, two screens, a donation box of clear plastic with notes in it, leaflets"""
    M, P = Lz(), []; R, n = 2.3, 34; a0 = A(37); ring_ = lambda r: [(r * math.sin(-a0 + 2 * a0 * k / n), R - .9 - r * math.cos(-a0 + 2 * a0 * k / n)) for k in range(n + 1)]
    band = lambda ro, ri: ring_(ro) + ring_(ri)[::-1]
    P += [plan_prism(M, 'blk', band(R - .06, R - .62), 0, .09), plan_prism(M, 'wal', band(R - .02, R - .60), .09, 1.02), plan_prism(M, 'mar', band(R + .06, R - .30), 1.02, 1.06), plan_prism(M, 'wal', band(R - .30, R - .86), .72, .75), plan_prism(M, 'gW2', band(R + .012, R - .02), .985, .998)]
    for k in range(66):
        a = -a0 + 2 * a0 * (k + .5) / 66; P.append(at(rb(M, 'oak' if k % 2 else 'wal', (.022, .026, .86), (0, 0, 0), .003), (R * math.sin(a), R - .9 - R * math.cos(a), .54), RZ(math.degrees(a))))
    P += [at(o, (0, -.945, .60)) for o in [T(M, 'EMPIRE CITY MUSEUM', .115, 'bra', (0, -.02, 0), d=.012, sp=1.12)]]
    for s in (-1, 1): P += [at(o, (s * .62, -.42, 1.06), RZ(s * -14 + 180)) for o in (rb(M, 'blk', (.22, .14, .012), (0, 0, .006), .003), pipe(M, 'gun', [(0, .02, 0), (0, .03, .20)], .012), at(rb(M, 'blk', (.50, .02, .31), (0, 0, 0), .006), (0, 0, .30), RX(-8)), at(rb(M, 'scr', (.47, .002, .28), (0, -.0112, 0), 0), (0, 0, .30), RX(-8)))]
    P += [at(o, (1.12, -.52, 1.06), RZ(30)) for o in [rb(M, 'gl0', (.24, .008, .30), (0, s * .12, .15), 0) for s in (-1, 1)] + [rb(M, 'gl0', (.008, .24, .30), (s * .12, 0, .15), 0) for s in (-1, 1)] + [rb(M, 'wal', (.26, .26, .02), (0, 0, z), .003) for z in (.01, .31)] + [at(rb(M, 'grn' if i % 3 else 'pap', (.13, .055, .001), (0, 0, 0), 0), ((i * 37 % 9 - 4) * .015, (i * 23 % 7 - 3) * .02, .03 + i * .008), RX((i * 31) % 50 - 25) @ RZ(i * 47)) for i in range(18)] + [T(M, 'PAY WHAT YOU WISH', .017, 'ink', (0, -.131, .20), d=.0008)]]
    for i in range(3): P += [at(o, (-1.14 + i * .15, -.50 - .02 * i, 1.06), RZ(-26 + i * 5)) for o in [rb(M, 'gl0', (.12, .05, .16), (0, 0, .08), .002)] + [rb(M, ('tl', 'olv', 'red2')[i], (.10, .012, .20), (0, -.012 + j * .013, .11), 0) for j in range(3)]]
    return P, 'the ticket desk', {}


def b_ship():
    """the ironclad under glass: an armoured casemate with sloped sides and guns run out, a ram, a funnel, two boats, her flag; 2.2 m of model on a slip"""
    M = Lz(); P = case(M, 2.9, 1.0, .95, .82, 'pld'); Q, L = [], 2.3
    st = [(-1.0, .004, .10), (-.93, .05, .16), (-.7, .15, .19), (-.35, .205, .20), (.1, .21, .20), (.5, .19, .20), (.8, .12, .19), (.97, .04, .17)]
    R = []
    for x, w, h in st: R.append([(x * L / 2, -w, .24), (x * L / 2, -w * 1.02, .19), (x * L / 2, -w * .92, .11), (x * L / 2, -w * .5, .055), (x * L / 2, 0, .04), (x * L / 2, w * .5, .055), (x * L / 2, w * .92, .11), (x * L / 2, w * 1.02, .19), (x * L / 2, w, .24)])
    Q += [loft('h1', R, M['red2'], closed=True, cap_start=True, cap_end=True, smooth=True, uv=.5), loft('h2', [[(p[0], p[1] * 1.012, max(p[2], .150) + .001) for p in r] for r in R], M['hull'], closed=True, cap_start=True, cap_end=True, smooth=False, uv=.5)]
    Q += [limb(M, 'irn', [(-1.12, 0, .13, .030), (-1.24, 0, .115, .020), (-1.31, 0, .11, .004)], 12, 6), plan_prism(M, 'dkw', [(x * L / 2, -w * .97) for x, w, h in st] + [(x * L / 2, w * .97) for x, w, h in st[::-1]], .240, .246)]
    B = lambda hx, hy, z: [(-hx, -hy, z), (hx, -hy, z), (hx, hy, z), (-hx, hy, z)]
    Q += [loft('cs', [B(.66, .205, .243), B(.52, .105, .40)], M['hull'], closed=True, cap_end=True, smooth=False, uv=.5), rb(M, 'irn', (.92, .15, .006), (0, 0, .402), 0)] + [rb(M, 'dkw', (.012, .16, .004), (-.42 + i * .042, 0, .406), 0) for i in range(21)]
    for s in (-1, 1):
        for i in range(5):   # plates, ports, guns
            x = -.42 + i * .21; Q += [at(rb(M, 'blk', (.055, .006, .045), (0, 0, 0), .001), (x, s * .163, .312), RX(s * 32)), at(turned(M, 'irn', [(.016, 0), (.014, .02), (.010, .10), (.013, .112), (.006, .112), (0, .10)], (0, 0, 0), None, 14), (x, s * .15, .312), RX(-s * 90))]
        Q += [pipe(M, 'irn', [(-.60 + .02 * j, s * (.19 - .021 * j), .26 + .032 * j), (.60 - .02 * j, s * (.19 - .021 * j), .26 + .032 * j)], .0022) for j in range(5)]
        Q += [at(blob(M, 'wht', (0, 0, 0), (.115, .028, .024), None, 1), (.72, s * .16, .30)), at(rb(M, 'dkw', (.18, .034, .004), (0, 0, .012), 0), (.72, s * .16, .30))] + [pipe(M, 'irn', [(x, s * .135, .246), (x, s * .14, .36), (x, s * .17, .37), (x, s * .165, .315)], .003) for x in (.63, .81)]
        Q += [pipe(M, 'bra', [(-1.0, s * .03, .30), (-.80, s * .105, .30), (-.68, s * .14, .30)], .0018)] + [pipe(M, 'bra', [(x, s * y, .246), (x, s * y, .30)], .0018) for x, y in ((-1.0, .03), (-.9, .07), (-.8, .105), (-.68, .14))]
    Q += [turned(M, 'irn', [(.060, 0), (.058, .02), (.055, .30), (.062, .31), (.062, .325), (.048, .325), (.048, .28)], (.10, 0, .40), None, 28), turned(M, 'hull', [(.055, 0), (.050, .06), (.030, .085), (0, .09)], (-.30, 0, .40), None, 24)]
    for a in range(4): Q.append(pipe(M, 'irn', [(.10 + .055 * math.cos(a * TAU / 4 + .8), .055 * math.sin(a * TAU / 4 + .8), .69), (.10 + .28 * math.cos(a * TAU / 4 + .8), .11 * math.sin(a * TAU / 4 + .8), .405)], .0014))
    Q += [pipe(M, 'dkw', [(.98, 0, .24), (1.02, 0, .62)], .005), pipe(M, 'dkw', [(-.98, 0, .24), (-.98, 0, .54)], .004), loft('fl', [[(1.022 + .05 * k, .016 * math.sin(k * 1.3), .47 + .004 * k), (1.022 + .05 * k, .016 * math.sin(k * 1.3 + .3), .60 + .002 * k)] for k in range(6)], M['tl'], closed=False, smooth=True, uv=.5)]
    P += [at(o, (0, 0, .97)) for o in Q] + [rb(M, 'wal', (.04, .30, .10), (x, 0, .962 + .05), .004) for x in (-.6, 0, .6)] + label(M, 0, -.515, .80, 'THE IRONCLAD', 4, .42, -14)
    return P, 'the ironclad, a ship model in its case', {}


def b_cannon():
    """a harbour gun on its iron carriage, a pyramid of shot beside it"""
    M = Lz(); P = [rb(M, 'pld', (1.5, 2.9, .12), (0, .1, .06), .008)]
    P += [at(turned(M, 'irn', [(0, -.98), (.05, -.97), (.075, -.93), (.04, -.89), (.05, -.87), (.17, -.84), (.205, -.80), (.205, -.74), (.19, -.72), (.182, -.35), (.196, -.34), (.196, -.30), (.17, -.28), (.155, .10), (.168, .11), (.168, .15), (.145, .17), (.118, .88), (.150, .93), (.150, .99), (.128, 1.02), (.068, 1.02), (.064, .70), (0, .70)], (0, 0, 0), None, 48), (0, -.2, .86), RX(86)), cylx(M, 'irn', .05, .58, (0, -.02, .84))]
    for s in (-1, 1):
        P += [at(plan_prism(M, 'irn', [(-.62, 0), (.95, 0), (.95, .12), (.62, .20), (.40, .38), (.16, .50), (-.02, .50), (-.16, .42), (-.50, .34), (-.62, .20)][::-1], -.03, .03), (s * .25, .16, .33), Matrix.Rotation(math.pi / 2, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X'))]
        P += [cylx(M, 'irn', .15, .09, (s * .38, y, .27)) for y in (-.28, .86)] + [cylx(M, 'bra', .045, .11, (s * .385, y, .27)) for y in (-.28, .86)] + [ring(M, 'irn', .035, .009, (s * .29, .55, .48), n=20)]
    P += [cylx(M, 'irn', .035, .72, (0, y, .27)) for y in (-.28, .86)] + [rb(M, 'irn', (.46, .12, .06), (0, .62, .52), .006), rb(M, 'dkw', (.22, .46, .08), (0, .34, .60), .008)]
    P += [ball(M, 'irn', .075, (.50 + (i - (3 - l - 1) / 2) * .15, -.95 + (j - (3 - l - 1) / 2) * .15, .195 + l * .108)) for l in range(3) for i in range(3 - l) for j in range(3 - l)]
    P += label(M, -.42, -1.28, .30, 'HARBOR GUN No. 3', 3, .34, -40) + [rb(M, 'gun', (.03, .03, .16), (-.42, -1.26, .20), .003)]
    return P, 'a harbour gun', {}


def b_helmet():
    """a diver's copper helmet under glass"""
    M = Lz(); P = case(M, .66, .66, .74, 1.0); Q = [turned(M, 'cop', [(0, .46), (.06, .458), (.12, .43), (.158, .37), (.168, .30), (.160, .22), (.140, .17), (.140, .15), (.160, .15), (.160, .13)], (0, 0, 0), None, 48), turned(M, 'bra', [(.150, .165), (.172, .165), (.172, .128), (.150, .128)], (0, 0, 0), None, 48)]
    Q += [loft('br', [[(r * 1.18 * math.cos(a) * (1), r * .92 * math.sin(a), z - (.05 * abs(math.cos(a)) * k)) for a in [j / 40 * TAU for j in range(40)]] for r, z, k in ((.155, .13, 0), (.19, .115, .3), (.235, .07, .8), (.262, .01, 1.1), (.262, -.004, 1.1), (.235, .05, .8))], M['cop'], closed=True, smooth=True, uv=.5)]
    Q += [cyl(M, 'bra', .012, .016, (.262 * 1.13 * math.cos(a), .262 * .88 * math.sin(a), .024 - .05 * abs(math.cos(a))), 8, .002) for a in [j / 12 * TAU for j in range(12)]]
    for az, r in ((-90, .068), (180, .056), (0, .056)):
        c = Vector((math.cos(A(az)), math.sin(A(az)), 0)); mt = Matrix.Rotation(A(az + 90), 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X')
        Q += [at(turned(M, 'bra', [(r * .78, 0), (r * 1.16, 0), (r * 1.20, .02), (r * 1.02, .038), (r * .82, .038), (r * .78, .02)], (0, 0, 0), None, 32), c * .142 + Vector((0, 0, .29)), mt), at(turned(M, 'gls2', [(0, .012), (r * .80, .012)], (0, 0, 0), None, 32), c * .142 + Vector((0, 0, .29)), mt)]
        if az != -90: Q += [at(pipe(M, 'bra', [(-r * .8, d, .044), (r * .8, d, .044)], .0045), c * .142 + Vector((0, 0, .29)), mt) for d in (-.024, 0, .024)] + [at(pipe(M, 'bra', [(d, -r * .8, .047), (d, r * .8, .047)], .0045), c * .142 + Vector((0, 0, .29)), mt) for d in (-.02, .02)]
    Q += [pipe(M, 'bra', [(.09, .12, .36), (.13, .19, .37), (.13, .23, .34)], .016), pipe(M, 'bra', [(-.09, .12, .36), (-.13, .19, .37), (-.13, .23, .34)], .016), turned(M, 'bra', [(0, .03), (.02, .03), (.026, 0), (0, 0)], (0, 0, .455), None, 16)]
    P += [at(o, (0, 0, 1.115), RZ(-18)) for o in Q] + [cyl(M, 'pld', .12, .09, (0, 0, 1.012), 32, .004)] + label(M, 0, -.337, .93, 'DEEP DIVER', 3, .24, -12)
    return P, "a diver's helmet in its case", {}


def b_bell():
    """a ship's bell in an oak frame: it can be rung"""
    M = Lz(); P = [rb(M, 'oak', (.10, .10, 1.62), (s * .46, 0, .89), .012) for s in (-1, 1)] + [rb(M, 'oak', (.13, .66, .10), (s * .46, 0, .05), .012) for s in (-1, 1)] + [rb(M, 'oak', (1.16, .12, .12), (0, 0, 1.74), .014), rb(M, 'oak', (.84, .06, .10), (0, 0, .36), .008)]
    P += [at(rb(M, 'oak', (.06, .06, .42), (0, 0, 0), .006), (s * .46, t * .17, .23), RX(t * 34)) for s in (-1, 1) for t in (-1, 1)]
    P += [turned(M, 'bra', [(0, .40), (.05, .40), (.085, .385), (.115, .34), (.125, .26), (.140, .14), (.172, .05), (.205, 0), (.196, -.004), (.160, .05), (.125, .14), (.105, .30), (0, .33)], (0, 0, 1.17), None, 56), turned(M, 'bra', [(.1435, .125), (.150, .118), (.1485, .108), (.146, .105)], (0, 0, 1.17), None, 48), pipe(M, 'irn', [(0, 0, 1.56), (0, 0, 1.70)], .016), ring(M, 'irn', .032, .010, (0, 0, 1.63), n=20), pipe(M, 'irn', [(0, 0, 1.50), (0, 0, 1.20)], .009), ball(M, 'irn', .032, (0, 0, 1.19)), pipe(M, 'cv', [(0, 0, 1.17), (.01, -.01, 1.05), (0, 0, .92)], .011), ball(M, 'cv', .024, (0, 0, .90))]
    P += [at(o, (0, 0, 0), RZ((i - 5.5) * 8.6)) for i, c in enumerate('S.S.PATAPSCO') for o in [T(M, c, .026, 'ink', (0, -.1295, 1.405), d=.003)]] + [at(o, (0, 0, 0), RZ((i - 1.5) * 9.5)) for i, c in enumerate('1889') for o in [T(M, c, .026, 'ink', (0, -.134, 1.362), d=.003)]] + label(M, 0, -.045, .40, 'RING IT, ONCE', 2, .24, -20)
    return P, "a ship's bell", {}


def b_capsule():
    """a capsule that came home: the scorched cone on its cradle, hatch open on two couches and a wall of switches"""
    M, rn = Lz(), random.Random(3); P = [turned(M, 'pld', [(0, 0), (1.95, 0), (1.95, .16), (1.93, .18), (0, .18)], (0, 0, 0), None, 72)]; n = 72; z0 = .62
    prof = [(1.42, 0.02), (1.60, .10), (1.63, .20), (1.52, .42), (1.27, .95), (1.02, 1.48), (.80, 1.95), (.66, 2.22), (.52, 2.32), (.50, 2.60), (.46, 2.64), (0, 2.64)]
    hatch = lambda a, z: abs(((a + math.pi / 2 + math.pi) % TAU) - math.pi) < .36 * (1.5 / 1.2) and .52 < z < 1.62
    V_, F_ = [], []
    Z = [(r, z) for (r, z) in [(np.interp(t, range(len(prof)), [p[0] for p in prof]), np.interp(t, range(len(prof)), [p[1] for p in prof])) for t in np.linspace(0, len(prof) - 1, 46)]]
    for r, z in Z: V_ += [(r * math.cos(j / n * TAU), r * math.sin(j / n * TAU), z) for j in range(n)]
    for i in range(len(Z) - 1):
        for j in range(n):
            if hatch((j + .5) / n * TAU, (Z[i][1] + Z[i + 1][1]) / 2): continue
            F_.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
    sh = C.mesh_obj('cap', V_, F_, M['tan2'], True); C.uv_cyl(sh, 1.2); C.solidify(sh, .05, -1); P.append(at(sh, (0, 0, z0)))
    P += [at(turned(M, 'char', [(0, -.22), (.6, -.19), (1.1, -.10), (1.45, .02), (1.62, .10), (1.62, .19), (1.45, .14), (0, .10)], (0, 0, 0), None, 72), (0, 0, z0))]
    for k in range(26):   # streaks burned up the sides
        a = rn.uniform(0, TAU); w = rn.uniform(.03, .09); h0, h1 = rn.uniform(.2, .5), rn.uniform(.9, 1.9)
        if abs(((a + math.pi / 2 + math.pi) % TAU) - math.pi) < .62: continue
        rz = lambda z: float(np.interp(z, [p[1] for p in prof[2:9]], [p[0] for p in prof[2:9]])) + .004
        P.append(at(loft('sk', [[(rz(z) * math.cos(a + e * w * (1 - .6 * t)), rz(z) * math.sin(a + e * w * (1 - .6 * t)), z) for e in (-1, 0, 1)] for t, z in [(t, h0 + (h1 - h0) * t) for t in np.linspace(0, 1, 7)]], M['char'], closed=False, smooth=True, uv=.6), (0, 0, z0)))
    for a in (30, 150, 205, 335): P += [at(turned(M, 'gun', [(.10, 0), (.10, .02), (.075, .02), (.05, -.03), (0, -.03)], (0, 0, 0), None, 24), (1.395 * math.cos(A(a)), 1.395 * math.sin(A(a)), z0 + .74), RZ(a + 90) @ RX(64))]
    for a in (-138, -42): P += [at(o, (1.18 * math.cos(A(a)), 1.18 * math.sin(A(a)), z0 + 1.2), RZ(a + 90) @ RX(65)) for o in (turned(M, 'gun', [(.135, 0), (.150, .02), (.120, .028), (.110, .005)], (0, 0, 0), None, 32), turned(M, 'smir', [(0, .012), (.12, .012)], (0, 0, 0), None, 32))]
    # inside: a dark shell, two couches on their backs, panels alight
    IV, IF = [], []
    for r, z in Z: IV += [((r - .075) * math.cos(j / n * TAU), (r - .075) * math.sin(j / n * TAU), z) for j in range(n)]
    for i in range(len(Z) - 1):
        for j in range(n):
            if .3 < Z[i][1] < 2.3 and not hatch((j + .5) / n * TAU, (Z[i][1] + Z[i + 1][1]) / 2): IF.append((i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n))
    ins = C.mesh_obj('ins', IV, IF, M['cv'], True); C.uv_cyl(ins, 1.2)
    P += [at(ins, (0, 0, z0)), cyl(M, 'gun', .66, .02, (0, 0, z0 + 2.16), 48, .002), at(turned(M, 'gW2', [(.50, 0), (.60, 0), (.60, .02), (.50, .02)], (0, 0, 0), None, 40), (0, 0, z0 + 2.12)), at(turned(M, 'gW2', [(1.10, 0), (1.14, 0), (1.14, .02), (1.10, .02)], (0, 0, 0), None, 48), (0, 0, z0 + .36)), cyl(M, 'gun', 1.40, .02, (0, 0, z0 + .33), 48, .002)]
    for s in (-1, 1): P += [at(o, (s * .34, .05, z0 + .40)) for o in (softbox('ch', (.50, 1.15, .12), .045, .05, M['cv'], loc=(0, .05, .06)), at(softbox('hd', (.40, .34, .12), .045, .05, M['cv'], loc=(0, 0, 0)), (0, .72, .16), RX(28)), rb(M, 'red', (.045, 1.0, .012), (-.12, .05, .125), .002), rb(M, 'red', (.045, 1.0, .012), (.12, .05, .125), .002))]
    P += [at(o, (0, .52, z0 + 1.24), RX(-28)) for o in [rb(M, 'plw', (1.05, .05, .52), (0, 0, 0), .006)] + [rb(M, ('scr', 'gW2', 'su')[k % 3], (.13, .004, .075), (-.38 + k * .19, -.027, .15), 0) for k in range(5)] + [cyl(M, 'gun', .008, .018, (-.44 + i * .055, -.026, -.05 - j * .06), 8, .001, RX(90)) for i in range(17) for j in range(3)]]
    # the hatch itself, stood beside it, and the cradle
    P += [at(o, (1.38, -1.30, .19), RZ(38)) for o in [at(softbox('ht', (.84, .10, 1.06), .05, .05, M['tan2'], loc=(0, 0, .53)), (0, 0, 0), RX(-9)), at(turned(M, 'smir', [(0, 0), (.13, 0)], (0, 0, 0), None, 32), (0, -.155, .70), RX(81)), at(ring(M, 'gun', .14, .014, (0, 0, 0), n=32), (0, -.155, .70), RX(81))]]
    P += [at(rb(M, 'irn', (.10, .52, .30), (0, 0, 0), .006), (1.28 * math.cos(A(a)), 1.28 * math.sin(A(a)), .33), RZ(a - 90)) for a in (30, 90, 150, 210, 270, 330)]
    P += [at(o, (-1.55, -1.46, 0)) for o in [pipe(M, 'gun', [(0, 0, 0), (0, 0, .92)], .014), cyl(M, 'gun', .10, .015, (0, 0, 0), 24, .003)] + label(M, 0, -.02, .97, 'HOME FROM ORBIT', 5, .40)]
    return P, 'a capsule home from space', {}


def b_moonrock():
    """a grey stone the size of a fist, alone in a tall case"""
    M = Lz(); P = case(M, .56, .56, .52, 1.08, 'pld'); P += [cyl(M, 'chr', .045, .10, (0, 0, 1.092), 32, .003), blob(M, 'mn', (0, 0, 1.245), (.085, .070, .062), RZ(24), 9, .11, 40)] + label(M, 0, -.287, 1.0, 'STONE FROM THE MOON', 3, .28, -12)
    return P, 'a moon rock in its case', {}


def b_planets():
    """the sun and its planets hung from the ceiling on brass arms: hangs 1.5 m, 3.6 m across"""
    M = Lz(); P = [cyl(M, 'bra', .11, .03, (0, 0, -.03), 32, .004), pipe(M, 'bra', [(0, 0, 0), (0, 0, -1.10)], .013), ball(M, 'su', .20, (0, 0, -1.22))]
    for i, (r, s, m, a, z) in enumerate(((.42, .032, 'gun', 20, -.98), (.60, .050, 'olv', 145, -.92), (.80, .054, 'blu', 262, -.86), (1.0, .040, 'red2', 60, -.80), (1.26, .125, 'tan2', 200, -.74), (1.52, .100, 'olv', 318, -.68), (1.68, .070, 'tl', 105, -.62), (1.80, .066, 'blu', 232, -.56))):
        x, y = r * math.cos(A(a)), r * math.sin(A(a)); P += [ring(M, 'bra', .024, .009, (0, 0, z), n=20), pipe(M, 'bra', [(0, 0, z), (x, y, z), (x, y, z - .10)], .0055), pipe(M, 'bra', [(x, y, z - .05), (x, y, -1.22)], .0025), ball(M, m, s, (x, y, -1.22))]
        P.append(ball(M, 'bra', .016, (-x * .28, -y * .28, z))); P.append(pipe(M, 'bra', [(0, 0, z), (-x * .28, -y * .28, z)], .0055))
        if i == 5: P += [at(turned(M, 'gild', [(q, 0), (q + .035, .001), (q + .035, -.001), (q, 0)], (0, 0, 0), None, 48), (x, y, -1.22), RX(22)) for q in (.13, .172)]
    return P, 'the planets, hung from the ceiling', {}


def b_knot():
    """a bronze trefoil, polished where hands have been, on a stone drum"""
    M = Lz(); P = [turned(M, 'mar', [(0, 0), (.44, 0), (.44, .60), (.43, .62), (0, .62)], (0, 0, 0), None, 64)]; n, R = 220, []
    K = lambda t: Vector((math.sin(t) + 2 * math.sin(2 * t), -math.sin(3 * t) * 1.15, math.cos(t) - 2 * math.cos(2 * t))) * .215
    for i in range(n):
        t = i / n * TAU; p = K(t); d = (K(t + .01) - K(t - .01)).normalized(); u = d.cross(Vector((0, 1, 0))).normalized(); w = d.cross(u).normalized(); q = t * 1.5; r = .098 + .03 * math.sin(3 * t)
        R.append([tuple(p + (u * math.cos(e + q) * r * 1.25 + w * math.sin(e + q) * r * .72)) for e in [j / 20 * TAU for j in range(20)]])
    q = R[0]; k = min(range(20), key=lambda s: sum((Vector(R[-1][j]) - Vector(q[(j + s) % 20])).length for j in range(20))); R.append([q[(j + k) % 20] for j in range(20)])
    P += [at(loft('kn', R, M['brn'], closed=True, smooth=True, uv=.5), (0, 0, 1.36))] + label(M, 0, -.46, .50, 'TIDE KNOT', 2, .24, -12)
    return P, 'Tide Knot, a bronze', {}


def b_sail():
    """three marble sails, thin as shells, leaning on one another"""
    M = Lz(); P = [rb(M, 'pld', (1.30, 1.0, .34), (0, 0, .17), .006)]
    for k, (a, h, w) in enumerate(((-12, 1.95, .52), (108, 1.55, .46), (228, 1.20, .42))):
        R = []
        for i in range(26):
            t = i / 25; z = h * t; b = w * math.sin(math.pi * min(1, .16 + .84 * t)) ** .8 * (1 - .15 * t) + .004; y = .30 * math.sin(t * 2.0) - .10; row = []
            for j in range(17): e = j / 16 * 2 - 1; row.append((e * b, y + .20 * e * e * (1 - .5 * t) - .012, z))
            for j in range(16, -1, -1): e = j / 16 * 2 - 1; row.append((e * b * .985, y + .20 * e * e * (1 - .5 * t) + .012 + .022 * (1 - t), z))
            R.append(row)
        P.append(at(loft('sl', R, M['mar'], closed=True, cap_start=True, cap_end=True, smooth=True, uv=.7), (.10 * math.sin(A(a)), -.10 * math.cos(A(a)), .335), RZ(a)))
    P += label(M, -.40, -.515, .27, 'THREE SAILS', 2, .24, -12)
    return P, 'Three Sails, in marble', {}


def b_stack():
    """river boulders balanced five high, a rod you can't see through them"""
    M = Lz(); P = [rb(M, 'plw', (.92, .92, .42), (0, 0, .21), .006)]; z = .42
    for k, (s, m) in enumerate((((.40, .34, .17), 'mn'), ((.29, .31, .15), 'rst'), ((.25, .21, .19), 'mar'), ((.30, .24, .09), 'mn'), ((.13, .12, .15), 'ver'))): P.append(blob(M, m, (.03 * math.sin(k * 2.2), .03 * math.cos(k * 1.7), z + s[2]), s, RZ(k * 53), 20 + k, .05 if k == 4 else .10, 40)); z += s[2] * 2 - .012
    P += label(M, 0, -.475, .34, 'HOLDING STILL', 2, .24, -12)
    return P, 'Holding Still, in stone', {}


def b_shop():
    """the shop's shelves: books face out, posters in tubes, mugs, little hunters in felt, postcards"""
    M, rn = Lz(), random.Random(12); P = [rb(M, 'wal', (2.5, .02, 2.3), (0, -.01, 1.15), .002)] + [rb(M, 'wal', (.035, .38, 2.3), (x, -.19, 1.15), .003) for x in (-1.23, -.41, .41, 1.23)] + [rb(M, 'oak', (2.46, .37, .03), (0, -.19, z), .003) for z in (.10, .52, .94, 1.36, 1.78, 2.28)] + [rb(M, 'gW2', (2.4, .012, .008), (0, -.35, z), 0) for z in (.92, 1.34, 1.76, 2.26)] + [rb(M, 'blk', (2.42, .30, .085), (0, -.17, .042), 0)]
    cl = ('tl', 'olv', 'red2', 'blu', 'plw', 'pld', 'grn')
    for b in range(3):
        for r, z in enumerate((.115, .535, .955, 1.375, 1.795)):
            x0 = -1.20 + b * .82; k = (b * 2 + r) % 5
            if k == 0:   # books facing out
                for i in range(3): P += [at(rb(M, cl[(i + r + b) % 7], (.21, .026, .28), (0, 0, .14), .002), (x0 + .14 + i * .25, -.22, z), RX(-10)), at(rb(M, cl[(i + r + b + 3) % 7], (.15, .002, .08), (0, -.014, .19), 0), (x0 + .14 + i * .25, -.22, z), RX(-10))]
            elif k == 1:   # a row of spines
                x = x0 + .03
                while x < x0 + .72: w = rn.uniform(.018, .042); h = rn.uniform(.20, .30); P.append(rb(M, cl[rn.randrange(7)], (w * .95, .19, h), (x + w / 2, -.20, z + h / 2), .002)); x += w
            elif k == 2: P += [o for i in range(5) for o in (turned(M, cl[i % 7], [(0, 0), (.040, 0), (.042, .005), (.042, .092), (.038, .092), (.037, .012), (0, .012)], (x0 + .09 + i * .145, -.22, z), None, 20), at(ring(M, cl[i % 7], .024, .005, (0, 0, 0), n=16), (x0 + .09 + i * .145 + .05, -.22, z + .047), RX(90)))]
            elif k == 3:   # felt hunters
                for i in range(4):
                    m = ('grn', 'olv', 'tl', 'red2')[i]; q = (x0 + .10 + i * .185, -.21, z); P += [at(o, q, RZ(-24)) for o in (limb(M, m, [(0, .11, .10, .008), (0, .04, .095, .036), (0, -.02, .12, .046), (0, -.05, .18, .028), (0, -.075, .215, .040), (0, -.125, .205, .024)], 12, 6), limb(M, m, [(-.026, .01, .10, .024), (-.03, .0, .04, .015), (-.03, -.025, .008, .018)], 8, 4), limb(M, m, [(.026, .01, .10, .024), (.03, .0, .04, .015), (.03, -.025, .008, .018)], 8, 4), ball(M, 'blk', .006, (-.034, -.09, .232)), ball(M, 'blk', .006, (.034, -.09, .232)))]
            else: P += [at(cyl(M, cl[i % 5], .024, .34, (0, 0, 0), 16, .001), (x0 + .07 + (i % 6) * .055 + (i // 6) * .02, -.15 - (i // 6) * .09, z), RX(-3)) for i in range(12)] + [rb(M, 'pap', (.15, .02, .10), (x0 + .60, -.24, z + .05), .001)]
    return P, "the museum shop's shelves", {}


def b_cards():
    """a turning rack of postcards"""
    M = Lz(); P = [turned(M, 'gun', [(0, 0), (.22, 0), (.22, .015), (.03, .03), (0, .03)], (0, 0, 0), None, 32), pipe(M, 'gun', [(0, 0, 0), (0, 0, 1.72)], .014), ball(M, 'bra', .026, (0, 0, 1.74))]; cl = ('tl', 'olv', 'red2', 'blu', 'grn', 'pld')
    for a in range(6):
        for j in range(8): P += [at(o, (.17 * math.cos(A(a * 60)), .17 * math.sin(A(a * 60)), .42 + j * .162), RZ(a * 60 + 90)) for o in (rb(M, 'pap', (.150, .010, .105), (0, 0, 0), 0), rb(M, cl[(a * 5 + j * 7) % 6], (.138, .002, .060), (0, -.0062, .018), 0), pipe(M, 'gun', [(-.078, -.012, .01), (-.078, -.012, -.056), (.078, -.012, -.056), (.078, -.012, .01)], .0018))]
    return P, 'a rack of postcards', {}


def b_hang():
    """a hanging banner for the hall: hangs 3.6 m"""
    M = Lz(); P = [cylx(M, 'bra', .016, 1.30, (0, 0, -.02))] + [ball(M, 'bra', .028, (s * .66, 0, -.02)) for s in (-1, 1)] + [pipe(M, 'gun', [(s * .5, 0, 0), (s * .5, 0, .4)], .004) for s in (-1, 1)]
    P += [rb(M, 'tl', (1.20, .006, 3.5), (0, 0, -1.78), 0), rb(M, 'gild', (1.20, .008, .03), (0, 0, -3.40), 0), T(M, 'BONES', .30, 'lbl', (0, -.006, -2.55), font=DECO, d=.002, sp=1.05), T(M, 'OF THE BAY', .125, 'lbl', (0, -.006, -2.82), font=DECO, d=.002, sp=1.1)]
    P += [at(o, (0, -.004, -1.25)) for o in [limb(M, 'lbl', [(-.42, 0, .10, .012), (-.20, 0, .20, .016), (.05, 0, .16, .018), (.28, 0, .05, .013), (.48, 0, .02, .004)], 8, 8, .25)] + [limb(M, 'lbl', [(x, 0, .19 - .3 * max(0, x), .008), (x - .02, 0, .04, .007), (x + .03, 0, -.08, .003)], 6, 6, .3) for x in (-.24, -.17, -.10, -.03, .04)] + [limb(M, 'lbl', [(.10, 0, .13, .016), (.02, 0, -.10, .011), (.13, 0, -.30, .008), (.03, 0, -.44, .010)], 8, 6, .3), limb(M, 'lbl', [(.12, 0, .13, .016), (.17, 0, -.12, .011), (.30, 0, -.26, .008), (.27, 0, -.42, .010)], 8, 6, .3), limb(M, 'lbl', [(-.42, 0, .13, .020), (-.52, 0, .15, .034), (-.64, 0, .11, .018)], 8, 5, .3)]]
    return P, 'a hall banner', {}

def b_track():
    """three metres of picture track on two rods, four lamps on it turned to the wall in front (-Y)"""
    M = Lz(); P = [rb(M, 'gun', (3.0, .034, .034), (0, 0, -.30), .004)] + [pipe(M, 'gun', [(x, 0, 0), (x, 0, -.29)], .006) for x in (-1.2, 1.2)] + [cyl(M, 'gun', .035, .012, (x, 0, -.012), 20, .002) for x in (-1.2, 1.2)]
    for x, a in ((-1.12, -12), (-.38, -4), (.38, 4), (1.12, 12)):
        P += [rb(M, 'gun', (.10, .036, .03), (x, 0, -.332), .004), pipe(M, 'gun', [(x, 0, -.34), (x, 0, -.40)], .007)]
        P += [at(o, (x, 0, -.44), RZ(a) @ RX(-38)) for o in (turned(M, 'gun', [(0, .07), (.030, .068), (.034, .05), (.036, -.09), (.042, -.10), (.042, -.115), (.036, -.112), (0, -.09)], (0, 0, 0), None, 24), turned(M, 'gW2', [(0, -.100), (.034, -.100)], (0, 0, 0), None, 20))]
    return P, 'picture lights on a track', {}


BUILDERS = {'mz_' + n[2:]: f for n, f in list(globals().items()) if n.startswith('b_') and callable(f) and getattr(f, '__module__', '') == __name__}
BUILDERS.update({'mz_art%d' % k: globals()['p_%d' % k] for k in range(1, 9)})
if __name__ == '__main__':
    C.run(BUILDERS)
