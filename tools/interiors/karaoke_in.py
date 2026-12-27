"""Inside The Night Shift, the karaoke bar in Press Row's old paper company (src/karaokeIn.js furnishes it). What real ones have (Singa's and KaraFun's room guides,
W Karaoke Lounge St. Louis, Beatbox Manhattan): one open room with a small stage and big lyric screens, private rooms for six to ten with a wrapped sofa, a screen at eye height,
padded walls, two microphones, tambourines and a tablet to pick songs on. Our own design: a printing house after hours, a paper moon over the stage, type drawers for a bar front.
Fronts face -Y; metres; origin on the floor in the middle, wall pieces with their back at y = 0.
    .tools/blender.sh -b -t 6 --python tools/interiors/karaoke_in.py -- all | ns_stage ...
"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import night_in as N
from night_in import (C, D, Lz, rb, turned, pipe, at, flat, glow, RX, RY, RZ, TAU, softbox, ring, ball, cylx, plan_prism, bottle, glass, cyl, T, SCRIPT, DECO, GL, ME, VL, fab)

D.MAKE.update({
    'nav': VL('ns_navy', (0.018, 0.035, 0.105)), 'mus': VL('ns_mustard', (0.42, 0.20, 0.025)), 'tea': VL('ns_teal', (0.012, 0.105, 0.105)),
    'f1': fab('nsfelt1', (0.035, 0.075, 0.17), 0.95, 0.9), 'f2': fab('nsfelt2', (0.56, 0.29, 0.06), 0.95, 0.9), 'f3': fab('nsfelt3', (0.045, 0.20, 0.20), 0.95, 0.9), 'f4': fab('nsfelt4', (0.60, 0.53, 0.42), 0.95, 0.9),
    'moon': GL('ns_moon', (1.0, 0.86, 0.58), (1.0, 0.72, 0.36), 1.25), 'crat': GL('ns_crater', (0.80, 0.62, 0.36), (0.9, 0.52, 0.20), 0.62), 'pan': lambda: flat('ns_panel', (0.012, 0.014, 0.02), 0.08, coat=1.0),
    'tab': GL('ns_tablet', (0.16, 0.34, 0.62), (0.08, 0.26, 0.62), 1.1), 'ora': GL('ns_orange', (1.0, 0.52, 0.18), (1.0, 0.30, 0.05), 2.6), 'crd': lambda: flat('ns_card', (0.78, 0.68, 0.46), 0.85), 'ink': lambda: flat('ns_ink', (0.05, 0.05, 0.07), 0.8),
})
A = math.radians


def chan(M, m, w, back=0.92, seat=0.45, deep=0.60, n=None):
    """a straight run of upholstery seen from the front (-Y): upright channels, a piped top, split cushions, a dark plinth set back over a line of light"""
    P, n = [], n or max(3, round(w / 0.17))
    for k in range(n):
        P.append(at(softbox('bk', (w / n * 0.985, 0.17, back - seat + 0.12), 0.05, 0.045, M[m]), (-w / 2 + (k + 0.5) * w / n, -0.12, seat - 0.06 + (back - seat + 0.10) / 2), RX(-6)))
    q = max(1, round(w / 0.72))
    for k in range(q):
        P.append(softbox('st', (w / q * 0.99, deep - 0.10, 0.18), 0.055, 0.045, M[m], deform=C.cushion_deform(0.015, 0.01, 0.004), loc=(-w / 2 + (k + 0.5) * w / q, -0.16 - deep / 2 + 0.05, seat - 0.08)))
    P += [rb(M, 'wal', (w, 0.035, back - 0.02), (0, -0.018, (back - 0.02) / 2), 0.004), rb(M, 'blk', (w, deep - 0.12, seat - 0.17), (0, -0.09 - deep / 2 + 0.05, (seat - 0.17) / 2), 0.004), pipe(M, 'gold', [(-w / 2, -0.07, back + 0.015), (w / 2, -0.07, back + 0.015)], 0.014),
          pipe(M, 'gG', [(-w / 2 + 0.02, -0.03 - deep, 0.05), (w / 2 - 0.02, -0.03 - deep, 0.05)], 0.008)]
    return P


def mic(M, loc, rot=None, band='gB'):
    """a wireless hand microphone, its head up"""
    P = [turned(M, 'blkm', [(0, 0), (0.0125, 0), (0.014, 0.01), (0.016, 0.13), (0.021, 0.165), (0.0235, 0.18), (0, 0.18)], (0, 0, 0), None, 24), turned(M, band, [(0.0236, 0.181), (0.0244, 0.184), (0.0244, 0.19), (0.0236, 0.193)], (0, 0, 0), None, 24),
         turned(M, 'stl', [(0.0215, 0.19), (0.0262, 0.206), (0.0268, 0.222), (0.0245, 0.24), (0.016, 0.253), (0, 0.257)], (0, 0, 0), None, 24)] + [ring(M, 'gun', r, 0.0009, (0, 0, z), n=24) for r, z in ((0.0252, 0.200), (0.0272, 0.214), (0.0268, 0.228), (0.0232, 0.242))]
    return [at(o, loc, rot) for o in P]


def tamb(M, loc, rot, m='wht'):
    P = [turned(M, m, [(0.118, 0), (0.127, 0), (0.127, 0.045), (0.118, 0.045), (0.118, 0)], (0, 0, 0), None, 40)]
    for k in range(8):
        a = TAU * k / 8
        P += [at(cyl(M, 'cym', 0.021, 0.0025, (0, 0, 0), 18, 0.0006), (0.123 * math.cos(a), 0.123 * math.sin(a), 0.017 + j * 0.006)) for j in range(2)]
    return [at(o, loc, rot) for o in P]


def b_stage():
    """the stage: a clipped slab of black boards one step high, brass lips, footlights in shells along its edge, a worn spot where people stand"""
    M, P = Lz(), []
    pts, H = [(-2.3, 1.25), (-2.3, -0.45), (-1.45, -1.25), (1.45, -1.25), (2.3, -0.45), (2.3, 1.25)], 0.18
    P += [plan_prism(M, 'blk', [(x * 0.97, y * 0.96) for x, y in pts], 0, H - 0.04), plan_prism(M, 'gold', [(x * 1.004, y * 1.006) for x, y in pts], H - 0.045, H - 0.012), plan_prism(M, 'deck', pts, H - 0.04, H - 0.004)]
    for k in range(17):
        y = 1.18 - k * 0.147
        w = 2.28 if y > -0.42 else 2.28 - (-0.42 - y) * 1.06
        P.append(rb(M, 'ebo' if k % 3 else 'wal', (2 * w, 0.141, 0.008), (0, y, H), 0.002))
    P += [cyl(M, 'wal', 0.30, 0.0015, (0, -0.35, H + 0.004), 40, 0.0004)]
    P += [at(rb(M, 'yel', (0.16, 0.03, 0.001), (0, 0, H + 0.0062), 0.0), (0, -0.35, 0), RZ(q)) for q in (45, -45)]
    for a, b in ((pts[1], pts[2]), (pts[2], pts[3]), (pts[3], pts[4])):
        L = math.dist(a, b)
        n = max(3, round(L / 0.30))
        for k in range(n):
            u = (k + 0.5) / n
            x, y = (a[0] + (b[0] - a[0]) * u) * 0.965, (a[1] + (b[1] - a[1]) * u) * 0.955
            q = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
            P += [at(o, (x, y, H), RZ(q)) for o in (turned(M, 'gold', [(0.052, 0.0), (0.060, 0.012), (0.058, 0.05), (0.040, 0.078), (0.036, 0.074), (0.052, 0.048), (0.054, 0.014)], (0, 0, 0), None, 14), ball(M, 'bulb', 0.022, (0, 0.02, 0.034)))]
    P += [pipe(M, 'blk', [(-1.9, 0.9, H + 0.012), (-1.0, 0.5, H + 0.012), (-0.35, 0.35, H + 0.012), (0.1, -0.1, H + 0.012)], 0.008)]
    return P, 'the karaoke stage', {}


def b_moon():
    """the backdrop: a paper moon two and a half metres across with its craters, a ring of bulbs, a printed skyline cut out of plywood in front of it, stars on wires"""
    M, P, R = Lz(), [], 1.22
    cz = 1.95
    P += [rb(M, 'nav', (4.4, 0.03, 3.3), (0, -0.015, 1.75), 0.004)] + [softbox('fold', (0.13, 0.09, 3.3), 0.04, 0.12, M['nav'], loc=(-2.14 + k * 0.1378, -0.05, 1.75)) for k in range(32) if abs(-2.14 + k * 0.1378) > 0.2 or True]
    P += [at(turned(M, 'moon', [(0, 0.05), (R * 0.55, 0.045), (R * 0.9, 0.03), (R, 0.0), (R, -0.06), (0, -0.06)], (0, 0, 0), RX(90), 72), (0, -0.18, cz))]
    for x, z, r in ((-0.45, 0.35, 0.26), (0.30, 0.55, 0.16), (0.12, -0.10, 0.34), (-0.60, -0.35, 0.18), (0.70, 0.10, 0.12), (-0.10, 0.88, 0.11), (0.62, -0.55, 0.22), (-0.82, 0.18, 0.09)):
        P += [at(turned(M, 'crat', [(0, 0.004), (r * 0.9, 0.004), (r, 0)], (0, 0, 0), RX(90), 36), (x, -0.229, cz + z)), at(ring(M, 'moon', r, 0.010, (0, 0, 0), n=40), (x, -0.232, cz + z), RX(90))]
    P += [at(ring(M, 'gold', R + 0.09, 0.020, (0, 0, 0), n=80), (0, -0.20, cz), RX(90))]
    for k in range(40):
        a = TAU * k / 40
        P += [ball(M, 'bulb', 0.023, ((R + 0.09) * math.cos(a), -0.235, cz + (R + 0.09) * math.sin(a)))]
    rn, x = random.Random(4), -2.15
    while x < 2.1:                     # the skyline: roofs, stacks, water tanks, a few windows still lit
        w, h = rn.uniform(0.24, 0.46), rn.uniform(0.34, 0.86) * (0.72 if abs(x) < 0.8 else 1.0)
        P += [rb(M, 'lac', (w, 0.02, h), (x + w / 2, -0.33, 0.12 + h / 2), 0.002), rb(M, 'gold', (w + 0.02, 0.024, 0.014), (x + w / 2, -0.331, 0.12 + h), 0.002)]
        for i in range(int(w / 0.09)):
            for j in range(int((h - 0.1) / 0.13)):
                if rn.random() < 0.42:
                    P.append(rb(M, rn.choice(('gG', 'gG', 'ora', 'moon')), (0.036, 0.004, 0.058), (x + 0.06 + i * 0.09, -0.342, 0.24 + j * 0.13), 0.0))
        if rn.random() < 0.4:
            P += [turned(M, 'lac', [(0, 0.24), (0.075, 0.17), (0.07, 0.06), (0.07, 0.05), (0, 0.05)], (x + w / 2, -0.33, 0.12 + h), None, 14)] + [pipe(M, 'lac', [(x + w / 2 + s * 0.055, -0.33, 0.12 + h), (x + w / 2 + s * 0.055, -0.33, 0.18 + h)], 0.006) for s in (-1, 1)]
        x += w + rn.choice((0.0, 0.0, 0.03))
    for x, z, s in ((-1.75, 2.95, 0.11), (-1.55, 2.25, 0.07), (1.65, 3.05, 0.09), (1.85, 2.35, 0.11), (1.52, 1.75, 0.06), (-1.9, 1.65, 0.08)):
        P += [plan_star(M, 'gold', s, (x, -0.27, z)), pipe(M, 'gun', [(x, -0.27, z + s), (x, -0.27, 3.42)], 0.0025)]
    P += [rb(M, 'wal', (4.5, 0.38, 0.12), (0, -0.19, 0.06), 0.006), rb(M, 'wal', (4.5, 0.42, 0.10), (0, -0.20, 3.45), 0.006)]
    return P, 'the paper moon backdrop', {}


def plan_star(M, m, s, loc):
    pts = [(math.sin(TAU * k / 10) * (s if k % 2 == 0 else s * 0.42), math.cos(TAU * k / 10) * (s if k % 2 == 0 else s * 0.42)) for k in range(10)]
    return at(plan_prism(M, m, pts, -0.006, 0.006), loc, RX(90))


def b_tv(w=1.62, h=0.93):
    """a big flat screen on a bracket (the words are drawn live over its glass at y = -0.115)"""
    M = Lz()
    P = [rb(M, 'blkm', (w, 0.045, h), (0, -0.085, 0), 0.006), rb(M, 'pan', (w - 0.03, 0.004, h - 0.03), (0, -0.109, 0), 0.0), rb(M, 'blk', (0.5, 0.05, 0.4), (0, -0.04, 0), 0.006), rb(M, 'stl', (0.10, 0.004, 0.010), (0, -0.111, -h / 2 + 0.010), 0.0), rb(M, 'gR', (0.008, 0.004, 0.004), (w / 2 - 0.05, -0.111, -h / 2 + 0.010), 0.0)]
    return P, 'a lyric screen', {}


def b_prompt():
    """the singer's own screen: a wedge on the floor tilted up at whoever holds the microphone (glass centre 0.27 m up, tilted 38 degrees)"""
    M = Lz()
    P = [at(o, (0, 0, 0.25), RX(-52)) for o in (softbox('sc', (0.82, 0.07, 0.50), 0.014, 0.08, M['blk']), rb(M, 'pan', (0.76, 0.004, 0.44), (0, -0.037, 0), 0.0))]
    P += [softbox('wd', (0.84, 0.40, 0.09), 0.012, 0.08, M['blk'], loc=(0, 0.02, 0.05))] + [rb(M, 'blkm', (0.02, 0.36, 0.24), (s * 0.41, 0.04, 0.15), 0.004) for s in (-1, 1)]
    return P, "the singer's floor screen", {}


def b_mic():
    """the microphone on its stand: a round iron base, a clutch, a short boom, the lead taped down"""
    M = Lz()
    P = [turned(M, 'gun', [(0, 0.03), (0.03, 0.03), (0.13, 0.018), (0.145, 0.008), (0.145, 0), (0, 0)], (0, 0, 0), None, 48), pipe(M, 'chr', [(0, 0, 0.02), (0, 0, 0.95)], 0.011), pipe(M, 'chr', [(0, 0, 0.9), (0, 0, 1.40)], 0.0075), turned(M, 'blk', [(0.012, 0), (0.018, 0.01), (0.018, 0.07), (0.012, 0.085)], (0, 0, 0.88), None, 20)]
    P += [at(o, (0, 0.0, 1.40)) for o in (turned(M, 'blk', [(0, 0), (0.016, 0), (0.016, 0.03), (0, 0.03)], (0, 0, 0), None, 16),)]
    P += mic(M, (0, 0.03, 1.40), RX(-52 + 90), 'gR')
    return P, 'a microphone on its stand', {}


def b_kj():
    """the host's desk: walnut with type drawers in front, a laptop, a mixer, four microphones charging, song books, the sign-up pad under a brass lamp"""
    M, P, W, H = Lz(), [], 1.9, 1.02
    P += [rb(M, 'wal', (W, 0.62, H - 0.05), (0, 0.02, (H - 0.05) / 2), 0.006), rb(M, 'ebo', (W + 0.08, 0.74, 0.045), (0, 0, H - 0.022), 0.008), rb(M, 'blk', (W - 0.06, 0.56, 0.07), (0, 0.03, 0.03), 0.0)]
    P += drawers(M, W - 0.12, 0.14, H - 0.12, -0.29, 3, 5)
    z = H
    P += [at(rb(M, 'stl', (0.36, 0.25, 0.016), (0, 0, 0.008), 0.004), (-0.55, 0.06, z), RZ(180)), at(rb(M, 'stl', (0.36, 0.010, 0.24), (0, 0, 0.12), 0.003), (-0.55, -0.075, z + 0.012), RX(12)), at(rb(M, 'tab', (0.33, 0.003, 0.21), (0, 0.007, 0.12), 0.0), (-0.55, -0.075, z + 0.012), RX(12))]
    P += [at(softbox('mx', (0.46, 0.36, 0.08), 0.012, 0.08, M['blkm']), (0.02, 0.08, z + 0.05), RX(-5))]
    for j in range(8):
        x = -0.17 + j * 0.05
        P += [rb(M, 'blk', (0.005, 0.11, 0.002), (x, 0.16, z + 0.105), 0.0), rb(M, ('wht', 'red', 'wht', 'yel')[j % 4], (0.02, 0.012, 0.014), (x, 0.13 + (j * 37 % 7) * 0.012, z + 0.112), 0.002)] + [turned(M, ('blu', 'red', 'wht')[i % 3], [(0, 0.02), (0.008, 0.02), (0.010, 0)], (x, 0.05 - i * 0.032, z + 0.092), None, 10) for i in range(4)]
    P += [softbox('chg', (0.34, 0.13, 0.05), 0.012, 0.06, M['blk'], loc=(0.52, 0.12, z + 0.025))] + [o for k in range(4) for o in mic(M, (0.40 + k * 0.08, 0.12, z + 0.04), None, ('gB', 'gR', 'gN', 'amb')[k])]
    for k, c in enumerate(('red', 'blu', 'crd')):
        P += [at(rb(M, c, (0.24, 0.31, 0.022), (0, 0, 0), 0.003), (0.62 + k * 0.006, -0.17, z + 0.012 + k * 0.024), RZ(-8 + k * 9)), at(rb(M, 'pap', (0.23, 0.30, 0.016), (0.006, 0, 0), 0.001), (0.62 + k * 0.006, -0.17, z + 0.012 + k * 0.024), RZ(-8 + k * 9))]
    P += [T(M, 'SONGS', 0.045, 'pap', (0.63, -0.17, z + 0.0745), RX(-90) @ RZ(0), d=0.001)]
    P += [at(rb(M, 'pap', (0.21, 0.29, 0.006), (0, 0, 0.004), 0.001), (0.16, -0.21, z), RZ(5))] + [at(rb(M, 'ink', (0.10 + (k * 29 % 5) * 0.012, 0.004, 0.0004), (-0.02, 0.10 - k * 0.026, 0.0076), 0.0), (0.16, -0.21, z), RZ(5)) for k in range(7)]
    P += [turned(M, 'gold', [(0, 0.02), (0.05, 0.016), (0.065, 0), (0, 0)], (-0.16, -0.22, z), None, 28), pipe(M, 'gold', [(-0.16, -0.22, z + 0.01), (-0.16, -0.22, z + 0.30), (-0.13, -0.22, z + 0.36), (-0.05, -0.22, z + 0.37)], 0.007), turned(M, 'gold', [(0.018, 0.05), (0.075, 0.0), (0.071, 0.0), (0.014, 0.044)], (-0.04, -0.22, z + 0.32), None, 28), ball(M, 'bulb', 0.022, (-0.04, -0.22, z + 0.335))]
    return P, "the host's desk", {}


def drawers(M, w, z0, z1, y, rows, cols):
    """printer's type drawers: shallow walnut and oak fronts, a brass cup pull and a card in its frame on each"""
    P, dw, dh = [], w / cols, (z1 - z0) / rows
    for i in range(cols):
        for j in range(rows):
            x, z = -w / 2 + (i + 0.5) * dw, z0 + (j + 0.5) * dh
            P += [rb(M, 'oak' if (i * 7 + j * 5) % 4 else 'wal', (dw - 0.012, 0.024, dh - 0.012), (x, y - 0.012, z), 0.004), rb(M, 'gold', (min(0.13, dw * 0.55), 0.006, 0.052), (x, y - 0.027, z + dh * 0.17), 0.002), rb(M, 'crd', (min(0.11, dw * 0.46), 0.003, 0.036), (x, y - 0.0305, z + dh * 0.17), 0.0), rb(M, 'ink', (min(0.07, dw * 0.3), 0.001, 0.006), (x, y - 0.0325, z + dh * 0.17), 0.0),
                  at(turned(M, 'gold', [(0.036, 0.0), (0.034, 0.018), (0.020, 0.028), (0, 0.030)], (0, 0, 0), RX(90), 16), (x, y - 0.024, z - dh * 0.18))]
    return P


def b_bar():
    """the bar: four and a half metres of type drawers under a copper-edged walnut top, a brass foot rail, taps with wooden type for handles"""
    M, P, W, H = Lz(), [], 4.4, 1.10
    P += [rb(M, 'wal', (W, 0.52, H - 0.06), (0, 0.06, (H - 0.06) / 2), 0.006), rb(M, 'ebo', (W + 0.10, 0.76, 0.055), (0, 0.02, H - 0.028), 0.010), rb(M, 'gold', (W + 0.11, 0.012, 0.03), (0, -0.362, H - 0.028), 0.003), rb(M, 'blk', (W - 0.04, 0.46, 0.09), (0, 0.08, 0.045), 0.0)]
    P += drawers(M, W - 0.08, 0.22, H - 0.09, -0.20, 5, 14) + [pipe(M, 'gG', [(-W / 2 + 0.05, -0.30, H - 0.066), (W / 2 - 0.05, -0.30, H - 0.066)], 0.007)]
    P += [pipe(M, 'gold', [(-W / 2 + 0.05, -0.36, 0.18), (W / 2 - 0.05, -0.36, 0.18)], 0.020)] + [pipe(M, 'gold', [(x, -0.36, 0.18), (x, -0.22, 0.14)], 0.011) for x in (-2.0, -1.0, 0, 1.0, 2.0)]
    P += [pipe(M, 'gold', [(-0.75, 0.10, H), (-0.75, 0.10, H + 0.34)], 0.022), pipe(M, 'gold', [(0.15, 0.10, H), (0.15, 0.10, H + 0.34)], 0.022), pipe(M, 'gold', [(-0.80, 0.10, H + 0.34), (0.20, 0.10, H + 0.34)], 0.032)]
    for k, ch in enumerate('SHIFT'):
        x = -0.68 + k * 0.19
        P += [pipe(M, 'chr', [(x, 0.08, H + 0.33), (x, -0.02, H + 0.32), (x, -0.03, H + 0.24)], 0.008), rb(M, ('red', 'crd', 'blu', 'crd', 'red')[k], (0.055, 0.04, 0.17), (x, 0.06, H + 0.46), 0.005), T(M, ch, 0.075, 'pap' if k % 2 == 0 else 'ink', (x, 0.038, H + 0.47), d=0.002)]
    P += [glass(M, x, y, H, 1.15) for x, y in ((-1.7, -0.12), (-1.55, -0.2), (0.95, -0.15), (1.6, -0.1), (1.72, -0.22))] + [rb(M, 'rub', (0.55, 0.16, 0.008), (1.3, 0.12, H + 0.004), 0.002), rb(M, 'pap', (0.12, 0.12, 0.07), (-1.15, 0.1, H + 0.035), 0.002)]
    return P, 'the type-drawer bar', {}


def b_u():
    """a private room's sofa: three runs of navy velvet round an open middle, mustard cushions in its corners"""
    M, P = Lz(), []
    P += [at(o, (0, 0.95, 0)) for o in chan(M, 'nav', 3.16)] + [at(o, (s * 1.58, 0.05, 0), RZ(s * -90)) for s in (-1, 1) for o in chan(M, 'nav', 1.62)]
    for s, m in ((-1, 'mus'), (1, 'tea')):
        P += [at(softbox('cu', (0.42, 0.15, 0.42), 0.07, 0.045, M[m]), (s * 1.12, 0.62, 0.68), RZ(s * -38) @ RX(-16)), at(softbox('cu', (0.38, 0.14, 0.38), 0.065, 0.045, M['mus' if m == 'tea' else 'tea']), (s * 1.30, -0.45, 0.66), RZ(s * -84) @ RX(-16))]
    return P, "a private room's sofa", {}


def b_table():
    """a private room's low table: the song tablet on its stand, two microphones, two tambourines, glasses, a bowl of chips, the bell for the bar"""
    M, z = Lz(), 0.50
    P = [softbox('tp', (1.05, 0.60, 0.05), 0.022, 0.05, M['ebo'], loc=(0, 0, z - 0.025)), rb(M, 'gold', (1.0, 0.55, 0.012), (0, 0, z - 0.055), 0.003), rb(M, 'blk', (0.76, 0.34, z - 0.09), (0, 0, (z - 0.06) / 2 + 0.01), 0.01), rb(M, 'gold', (0.80, 0.38, 0.02), (0, 0, 0.01), 0.004)]
    P += [at(o, (-0.12, 0.10, z + 0.105), RX(24 + 0)) for o in (rb(M, 'blk', (0.29, 0.014, 0.20), (0, 0, 0), 0.006), rb(M, 'tab', (0.265, 0.002, 0.175), (0, 0.0085, 0), 0.0))] + [rb(M, 'blk', (0.16, 0.12, 0.012), (-0.12, 0.08, z + 0.006), 0.003)]
    P += mic(M, (0.18, -0.20, z + 0.024), RZ(20) @ RY(90), 'gB') + mic(M, (0.12, -0.12, z + 0.024), RZ(8) @ RY(90), 'gR') + tamb(M, (-0.38, -0.12, z + 0.001), None, 'red') + tamb(M, (-0.34, -0.09, z + 0.050), RX(9) @ RY(-6), 'wht')
    P += [turned(M, 'wht', [(0, 0.006), (0.05, 0.004), (0.095, 0.05), (0.10, 0.05), (0.055, 0), (0, 0)], (0.34, 0.15, z), None, 28)] + [at(cyl(M, 'crd', 0.026, 0.002, (0, 0, 0), 9, 0.0004), (0.34 + 0.055 * math.cos(k * 2.4) * (k % 5) / 4, 0.15 + 0.055 * math.sin(k * 2.4) * (k % 5) / 4, z + 0.03 + k * 0.0022), RX(k * 47 % 70 - 35) @ RY(k * 31 % 60 - 30)) for k in range(18)]
    P += [glass(M, 0.10, 0.20, z, 1.2), glass(M, -0.42, 0.20, z, 1.2), glass(M, 0.44, -0.18, z, 1.2)] + [turned(M, 'gold', [(0, 0.045), (0.012, 0.042), (0.036, 0.018), (0.042, 0.004), (0, 0.004)], (0.44, 0.02, z), None, 24), ball(M, 'gold', 0.007, (0.44, 0.02, z + 0.052))]
    return P, "a private room's table", {}


def b_panel():
    """a padded wall panel, a metre wide: felt triangles in four colours in a walnut frame"""
    M, P, W, H = Lz(), [], 1.0, 2.0
    n, m = 4, 8
    dx, dz = W / n, H / m
    for i in range(n):
        for j in range(m):
            x, z, f = -W / 2 + i * dx, j * dz, (i + j) % 2
            for k, tri in enumerate((((0, 0), (dx, 0), (0, dz)), ((dx, 0), (dx, dz), (0, dz))) if f else (((0, 0), (dx, 0), (dx, dz)), ((0, 0), (dx, dz), (0, dz)))):
                cx, cz = sum(p[0] for p in tri) / 3, sum(p[1] for p in tri) / 3
                c = ('f1', 'f1', 'f3', 'f2', 'f1', 'f4', 'f3')[(i * 5 + j * 3 + k * 2) % 7]
                P.append(at(plan_prism(M, c, [(cx + (p[0] - cx) * 0.965, cz + (p[1] - cz) * 0.965) for p in tri], 0.0, 0.035 + ((i * 3 + j * 5 + k) % 3) * 0.012), (x, -0.02, z), RX(90)))
    P += [rb(M, 'blk', (W, 0.02, H), (0, -0.01, H / 2), 0.0)] + [rb(M, 'wal', (0.03, 0.07, H + 0.06), (s * (W / 2 + 0.015), -0.035, H / 2), 0.004) for s in (-1, 1)] + [rb(M, 'wal', (W + 0.06, 0.07, 0.03), (0, -0.035, z), 0.004) for z in (-0.015, H + 0.015)]
    return P, 'a felt wall panel', {}


def b_sign():
    """the name in neon on a smoked board: a moon, NIGHT SHIFT, and the line under it"""
    M = Lz()
    P = [rb(M, 'pan', (2.3, 0.02, 0.92), (0, -0.02, 0.46), 0.006), at(ring(M, 'gG', 0.17, 0.011, (0, 0, 0), n=48), (-0.92, -0.055, 0.58), RX(90)), at(ring(M, 'gG', 0.12, 0.008, (0, 0, 0), n=40), (-0.86, -0.055, 0.62), RX(90)),
         T(M, 'Night Shift', 0.30, 'ora', (0.20, -0.05, 0.56), font=SCRIPT, d=0.014), T(M, 'SING TILL THE WHISTLE', 0.095, 'gB', (0.20, -0.045, 0.20), font=DECO, d=0.008, sp=1.15)]
    P += [cyl(M, 'chr', 0.012, 0.03, (x, -0.02, z), 14, 0.002, RX(90)) for x in (-1.08, 1.08) for z in (0.06, 0.86)]
    return P, 'the neon sign', {}


def b_cards():
    """the rack of time cards by the door: whoever is down to sing tonight has a card in it"""
    M, P, rn = Lz(), [], random.Random(8)
    P += [rb(M, 'wal', (1.5, 0.05, 1.25), (0, -0.025, 0.625), 0.006), rb(M, 'gold', (1.3, 0.008, 0.16), (0, -0.054, 1.11), 0.003), T(M, 'ON TONIGHT', 0.085, 'ink', (0, -0.060, 1.11), d=0.002, sp=1.1)]
    for i in range(6):
        for j in range(5):
            x, z = -0.60 + i * 0.24, 0.10 + j * 0.185
            P += [rb(M, 'blkm', (0.20, 0.022, 0.085), (x, -0.062, z + 0.045), 0.003)]
            if rn.random() < 0.68:
                P += [at(rb(M, 'crd', (0.165, 0.003, 0.15), (0, 0, 0), 0.0), (x, -0.058, z + 0.115), RY(rn.uniform(-2, 2)))] + [rb(M, 'ink' if k else 'red', (rn.uniform(0.07, 0.13), 0.001, 0.007), (x - 0.01, -0.0605, z + 0.172 - k * 0.022), 0.0) for k in range(3)]
    return P, 'the rack of time cards', {}


def b_can():
    """a stage lamp on its yoke, hung from the ceiling, its lens lit"""
    M = Lz()
    P = [pipe(M, 'blk', [(0, 0, 0.42), (0, 0, 0.62)], 0.012), pipe(M, 'blk', [(-0.13, 0, 0.17), (-0.13, 0, 0.40), (0, 0, 0.44), (0.13, 0, 0.40), (0.13, 0, 0.17)], 0.009)]
    P += [at(o, (0, 0, 0.18), RX(-38)) for o in (turned(M, 'blk', [(0.105, -0.18), (0.112, -0.18), (0.112, 0.10), (0.085, 0.15), (0, 0.16)], (0, 0, 0), None, 32), turned(M, 'gW', [(0, -0.155), (0.10, -0.150)], (0, 0, 0), None, 32), ring(M, 'gun', 0.112, 0.006, (0, 0, -0.18), n=32), ring(M, 'gun', 0.112, 0.004, (0, 0, 0.02), n=32))]
    return P, 'a stage lamp', {}


BUILDERS = {'ns_' + n[2:]: f for n, f in list(globals().items()) if n.startswith('b_') and callable(f) and getattr(f, '__module__', '') == __name__}
if __name__ == '__main__':
    C.run(BUILDERS)
