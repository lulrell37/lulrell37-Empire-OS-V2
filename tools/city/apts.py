"""The four city apartments' buildings (src/aptPlans.js has the rooms; owner, 2026-12-23: "all can have fancy apartments", each in its own building).
    .tools/blender.sh -b -t 3 --python tools/city/apts.py -- ap_ara_base ap_ara_shaft ap_ara_top ...
28 x 22 m, front faces -Y (the game's +Z), origin = the middle at the pavement. Three pieces each: the lobby storeys (0-7.2), the shaft, and the apartment with the
crown over it, so the game can step the right ones aside when he is inside. The glass of the lobby and the apartment is where the rooms have it: tools/city/apts.json,
written from src/aptPlans.js (APTS.glass).
  ara      The Obsidian: black stone and dark glass, bronze fins that climb into a crown, gold light at the sky belts
  koby     Harbor White: white floors that ripple past each other, glass balustrades, a garden on the roof
  aisha    The Lexington: limestone piers, green bronze between the windows, a stepped crown with a lantern
  deandre  The Foundry Lofts: brick, big steel windows, fire escapes, tanks and the old sign on the roof
"""
import os, sys, math, random, json
from mathutils import Matrix
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import jackie as J
import hills as H
import gotham as G
from hills import F, C, pipe, turned, bx, turn, slab, balustrade, letters, at, RX, RY, RZ, TAU
A = json.load(open(os.path.join(HERE, 'apts.json')))
POIRET = G.DECO
B0, LOB, FH, AH = 7.2, 4.2, 3.6, 3.3
HW, HD = 14.0, 11.0
pbr = lambda n, a, t, **k: (lambda: C.pbr('ap_' + n, asset=a, tint=t, **k))
F.Lazy.MAKE.update({
    'black': pbr('blackstone', 'Marble012', (0.045, 0.045, 0.05), mix=0.82, rough=0.16, normal=0.25), 'bronze': pbr('bronze', 'Metal049A', (0.46, 0.29, 0.12), rough=0.3, metal=1.0, normal=0.35),
    'white': pbr('white', 'Concrete034', (0.87, 0.87, 0.85), mix=0.95, rough=0.6, normal=0.25), 'lime': pbr('limestone', 'Travertine009', (0.66, 0.60, 0.49), mix=0.72, rough=0.7, normal=0.7),
    'limed': pbr('limestone_dark', 'Travertine009', (0.36, 0.33, 0.28), mix=0.75, rough=0.65, normal=0.8), 'verd': pbr('verdigris', 'Metal032', (0.085, 0.16, 0.13), mix=0.9, rough=0.5, metal=0.45, normal=0.7),
    'brick': pbr('brick', 'Bricks101', (0.40, 0.155, 0.10), mix=0.45, rough_bias=0.05, normal=1.2), 'brickd': pbr('brick_dark', 'Bricks102', (0.21, 0.11, 0.08), mix=0.6, rough_bias=0.05, normal=1.2),
    'iron': pbr('black_steel', 'Metal032', (0.05, 0.05, 0.055), mix=0.9, rough=0.5, metal=0.6, normal=0.5), 'trim': pbr('cast_stone', 'Concrete034', (0.56, 0.53, 0.47), mix=0.88, rough=0.7, normal=0.8),
    'tar': pbr('roof', 'Asphalt010', (0.12, 0.12, 0.125), mix=0.85, rough=0.95, normal=0.8), 'apg': lambda: F.flat('ap_glass', (0.045, 0.07, 0.09), 0.06, metal=0.35), 'apl': lambda: F.glow('ap_lit', (0.20, 0.17, 0.13), (1.0, 0.72, 0.42), 0.4),
    'span': lambda: F.flat('ap_spandrel', (0.022, 0.024, 0.028), 0.2, metal=0.4), 'wine': lambda: F.flat('ap_wine', (0.20, 0.014, 0.03), 0.9), 'timber': H.F.Lazy.MAKE['walnut'],
    'yellow': lambda: F.flat('ap_yellow', (0.62, 0.40, 0.03), 0.5), 'rubber': lambda: F.flat('ap_rubber', (0.02, 0.02, 0.02), 0.85), 'zinc': pbr('zinc', 'Metal032', (0.42, 0.43, 0.44), mix=0.85, rough=0.45, metal=0.7, normal=0.5),
    'show': lambda: F.glow('ap_show', (0.46, 0.36, 0.23), (1.0, 0.72, 0.42), 0.3), 'awn': lambda: F.flat('ap_awning', (0.022, 0.085, 0.062), 0.92), 'awnlite': lambda: F.flat('ap_awning_trim', (0.62, 0.50, 0.27), 0.9),
    'redneon': lambda: F.glow('neon_red', (1.0, 0.18, 0.12), (1.0, 0.08, 0.04), 3.0),
})
G.UV.update({'brick': 2.2, 'brickd': 2.2, 'white': 2.6, 'lime': 2.4, 'limed': 2.0, 'black': 2.6, 'tar': 4.0, 'bronze': 1.0, 'verd': 1.2, 'trim': 1.8})
G.pane = lambda q, k=.17: 'apl' if q.random() < k else 'apg'
Lz, Mass, Side, sides = G.Lz, G.Mass, G.Side, G.sides
KEEP = ({'origin': (0, 0, 0)}, {'_keep_origin': True})


def dark(M, **over):
    for k, v in over.items(): M[k] = M[v]
    return M


def storey(M, mat, key, fi, z0, z1, kinds, seed, course=0.9, door=None, depth=(4.2, 3.0)):
    """the four walls of the lobby (fi 0) or the apartment (fi 1), the glass exactly where the rooms have it"""
    P, gl = [], A[key]['glass'][fi]
    for i, (s, half, flip, put) in enumerate((('S', HW, 1, lambda P: J.front(P, -HD)), ('N', HW, -1, lambda P: J.back(P, HD)), ('W', HD, 1, lambda P: J.west(P, -HW)), ('E', HD, -1, lambda P: J.east(P, HW)))):
        span = lambda g: (g[0], g[1]) if flip > 0 else (-g[1], -g[0])
        G_ = [(*span(g), kinds[(j + i) % len(kinds)], None) for j, g in enumerate(gl[s]) if g[2] == 'g']
        W_ = [(*span(g), g[3], min(g[4], z1 - z0 - 0.25)) for g in gl[s] if g[2] == 's']
        P += put(J.face(M, mat, -half, half, z0, z1, G_, W_, depth=depth[i > 1], seed=seed + i * 7, course=course))
    P.append(bx(M, 'roomdark', (18.5, 12.5, z1 - z0 - 0.05), (0, 0, (z0 + z1) / 2), 0.002))
    return P


def lid(M, m, z, d=0.0, t=0.3, lip=0.05):
    return slab(M, m, -HW - d, -HD - d, HW + d, HD + d, 0.05, z, z + t, lip=lip)


def entrance(M, x, frame, w=2.4, h=3.1):
    """the street door: two tall leaves standing just in front of the glass, a mat, a lamp each side"""
    P = F.door_pair(M, x, -HD - 0.16, w, h, frame) + [bx(M, frame, (w + 0.36, 0.3, 0.2), (x, -HD - 0.12, h + 0.1), 0.01)]
    P += [bx(M, frame, (0.18, 0.3, h + 0.2), (x + s * (w / 2 + 0.09), -HD - 0.12, (h + 0.2) / 2), 0.01) for s in (-1, 1)]
    return P


def cube(P, name): return H.bake(P), name, *[dict(k) for k in KEEP]


def drawn(P, M, g, low, name, desc):
    """a shaft: quads, with its own plain copy for far off"""
    q = [C.apply_mods(o) for o in low.out(M)]
    o = C.join(q, name + '_lod'); G.LOW[name + '_lod'] = o; o.hide_render = True
    return H.bake([p for p in P if p] + g.out(M)), desc, *[dict(k) for k in KEEP], {'dir': (.75, -1., .1), 'zoom': .95}


def settle(o):
    o = C.apply_mods(o) or o; o.data.transform(o.matrix_basis); o.matrix_basis = Matrix.Identity(4); return o


def blind(M, key, stone, post, light='cove', lo=0.0, hi=LOB):
    """the lobby walls with no glass in them were bare plaster at eye level: a dark plinth, fluted panels, and between them steel trellises with
    climbing jasmine, a line of light over each. Only where the rooms have no window, on the three sides away from the street door"""
    P, n = [], 0
    for s, half, put in (('N', HW, lambda P: J.back(P, HD)), ('W', HD, lambda P: J.west(P, -HW)), ('E', HD, lambda P: J.east(P, HW))):
        flip = s in 'NE'
        cut = sorted((-g[1], -g[0]) if flip else (g[0], g[1]) for g in A[key]['glass'][0][s])
        x, spans = -half + .35, []
        for a, b in cut + [(half - .35, half)]:
            if a - .4 - x > 1.4: spans.append((x, a - .4))
            x = b + .4
        O = [bx(M, 'span', (2 * half, .1, .42), (0, -.05, .21), .012)]
        for a, b in spans:
            k = max(1, round((b - a) / 2.6)); w = (b - a) / k
            for i in range(k):
                x0, x1 = a + i * w + .12, a + (i + 1) * w - .12; n += 1
                if n % 2:
                    m = max(3, round((x1 - x0) / .17)); d = (x1 - x0) / m
                    O += [bx(M, stone, (d * .62, .09, hi - lo - .95), (x0 + (j + .5) * d, -.045, (hi + lo) / 2 + .16), .02) for j in range(m)]
                    continue
                O += [bx(M, post, (.05, .07, hi - .95), (x, -.16, (hi + .1) / 2 + .1), .006) for x in (x0, x1)] + [bx(M, post, (x1 - x0, .05, .05), (( x0 + x1) / 2, -.16, z), .006) for z in (.62, hi - .3)]
                O += [pipe(M, post, [(x0 + (x1 - x0) * j / 5, -.16, .6), (x0 + (x1 - x0) * j / 5, -.16, hi - .3)], .006) for j in range(1, 5)]
                O += [bx(M, light, (x1 - x0 - .2, .03, .025), ((x0 + x1) / 2, -.22, hi - .34), .004), bx(M, 'span', (x1 - x0, .42, .5), ((x0 + x1) / 2, -.21, .25), .02)]
                R = random.Random(n * 31)                             # leaves thick at the foot and thinner on top, in wandering stems
                V, Q, W2, Q2 = [], [], [], []
                for q in range(620):
                    t = R.random() ** 1.35; st = R.randrange(9); top = (.62 + .38 * math.sin(st * 2.4 + n) ** 2); z = .5 + t * top * (hi - 1.0)
                    x = x0 + .06 + (x1 - x0 - .12) * min(1, max(0, (st + .5) / 9 + .06 * math.sin(z * 2.1 + st) + R.gauss(0, .035))); y = -.18 - R.random() * (.17 - .1 * t)
                    L, lw = R.uniform(.07, .13), R.uniform(.025, .042); an = R.uniform(-2.7, -.4); dx, dz = math.cos(an) * L, math.sin(an) * L; o = R.uniform(.02, .07)
                    A2, B2 = (V, Q) if q % 3 else (W2, Q2); c = len(A2); nx, nz = -dz / L * lw, dx / L * lw
                    A2 += [(x, y, z), (x + dx * .5 + nx, y - o * .7, z + dz * .5 + nz), (x + dx, y - o, z + dz), (x + dx * .5 - nx, y - o * .7, z + dz * .5 - nz)]; B2 += [(c, c + 1, c + 2, c + 3)]
                O += [C.mesh_obj('vine', V, Q, M['leaf']), C.mesh_obj('vine2', W2, Q2, M['leaf_lite'])]
        O = [settle(o) for o in O]                                    # a part's own place first, or the wall's move overwrites it
        P += put(O)
    return P


# ================================================================ The Obsidian
def fins(g, S, z0, z1, bay=1.4, d=0.34, top=None):
    n = round(S.L / bay)
    for i in range(n + 1):
        c = min(S.L - 0.05, max(0.05, i * S.L / n)); S.bar('bronze', c - 0.05, c + 0.05, z0, z1 if top is None else top(c / S.L), 0, d, 'flrt')


def skin(g, z0, z1, q, full, bay=1.4):
    n = round((z1 - z0) / FH)
    for S in sides(g, HW, HD):
        m = round(S.L / bay)
        for j in range(n):
            z = z0 + j * FH; belt = j % 6 == 5
            S.quad('span', 0, S.L, z, z + 0.75, 0.0)
            for i in range(m):
                a = i * S.L / m; S.quad(G.pane(q, .16), a, a + S.L / m, z + 0.75, z + FH, -0.02 if not belt else -0.02)
            if full: S.bar('bronze', 0, S.L, z + 0.70, z + 0.78, 0, 0.07, 'ftb'); S.bar('bronze', 0, S.L, z - 0.03, z + 0.03, 0, 0.05, 'ftb')
            if belt: S.bar('bronze', -0.6, S.L + 0.6, z + FH - 0.42, z + FH, -0.1, 0.62, 'ftb'); S.bar('cove', -0.5, S.L + 0.5, z + FH - 0.48, z + FH - 0.42, 0.1, 0.5, 'fb')
        if full: fins(g, S, z0, z1, bay)
        else: fins(g, S, z0, z1, bay * 3)
        S.bar('cove', 0.0, 0.05, z0, z1, 0, 0.05, 'fl')


def ap_ara_base():
    M, P, g = Lz(), [], Mass(); dark(M, frame='bronze')
    P += storey(M, 'black', 'apt_ara', 0, 0, LOB + 0.05, ['lounge', 'wood', 'lounge'], 3, 1.4, depth=(6.0, 4.0)) + entrance(M, 0, 'bronze')
    for S in sides(g, HW, HD):                                    # the high band over the lobby: fins over black stone, a line of light under it
        S.quad('black', 0, S.L, LOB, B0, 0); fins(g, S, LOB + 0.5, B0, 0.7, 0.26); S.bar('bronze', -0.2, S.L + 0.2, LOB + 0.1, LOB + 0.5, 0, 0.36); S.bar('cove', 0, S.L, LOB + 0.05, LOB + 0.1, 0, 0.3, 'fb'); S.bar('bronze', -0.2, S.L + 0.2, B0 - 0.22, B0, 0, 0.42)
    P += blind(M, 'apt_ara', 'black', 'bronze')
    P += lid(M, 'tar', B0 - 0.1, -0.1, 0.1, 0.01)
    # the canopy: a bronze blade hung from two rods, light along its edge; black marble steps of light either side of a wine carpet
    P += slab(M, 'bronze', -4.6, -HD - 3.3, 4.6, -HD + 0.1, (0.9, 0.9, 0.05, 0.05), 3.62, 3.86) + [bx(M, 'cove', (8.4, 0.05, 0.04), (0, -HD - 3.05, 3.6), 0.004), bx(M, 'cove', (8.4, 0.05, 0.04), (0, -HD - 0.4, 3.6), 0.004)]
    P += [pipe(M, 'bronze', [(s * 3.9, -HD - 2.8, 3.86), (s * 3.9, -HD - 0.25, 6.6)], 0.028) for s in (-1, 1)] + [bx(M, 'wine', (2.2, 3.4, 0.015), (0, -HD - 1.95, 0.012), 0.004)]
    P += [letters('THE OBSIDIAN', 0.62, M['gold'], (0, -HD - 3.36, 4.2), font=POIRET, depth=0.05, spacing=1.2)]
    for s in (-1, 1): P += F.planter(M, (s * 3.2, -HD - 0.75, 0), 0.42, 0.8, 5 + s, 'stone', 0.95) + [bx(M, 'cove', (0.06, 0.05, 2.6), (s * 5.7, -HD - 0.12, 1.7), 0.01), bx(M, 'bronze', (0.22, 0.12, 2.9), (s * 5.7, -HD - 0.06, 1.7), 0.01)]
    return cube(P + g.out(M), "The Obsidian: the lobby storeys")


def ap_ara_shaft():
    M, g, L = Lz(), Mass(), Mass(); y = A['apt_ara']['y']; q = random.Random(5)
    skin(g, B0, y, q, True); skin(L, B0, y, random.Random(5), False)
    for k in (g, L): k.face('tar', (-HW, -HD, y - 0.05), (HW, -HD, y - 0.05), (HW, HD, y - 0.05), (-HW, HD, y - 0.05))
    return drawn([], M, g, L, 'ap_ara_shaft', 'The Obsidian: the shaft')


def ap_ara_top():
    M, P, g = Lz(), [], Mass(); dark(M, frame='bronze'); y = A['apt_ara']['y']; t = y + AH
    P += storey(M, 'black', 'apt_ara', 1, y - 0.04, t + 0.02, ['lounge', 'lounge', 'dining', 'plain'], 11, 99)
    P += slab(M, 'bronze', -HW - 0.6, -HD - 0.6, HW + 0.6, HD + 0.6, 0.3, y - 0.34, y - 0.04) + slab(M, 'black', -HW - 0.7, -HD - 0.7, HW + 0.7, HD + 0.7, 0.3, t, t + 0.4, 'cove')
    # the crown: every fin climbs to its own height, tallest in the middle of each side, around a glowing glass lantern storey
    z = t + 0.4
    for S in sides(g, HW, HD):
        k = 1.0 if S.L > 24 else 0.8
        fins(g, S, z, z, 0.7, 0.3, lambda u: z + 2.2 + 8.2 * k * math.sin(math.pi * u) ** 1.6); S.bar('black', 0, S.L, z, z + 1.1, -0.25, 0, 'ft'); S.bar('cove', 0.2, S.L - 0.2, z + 1.1, z + 1.16, -0.2, -0.05, 'ft')
        S.bar('bronze', 0, S.L, z + 2.1, z + 2.2, 0.02, 0.24)
    for S in sides(g, 9.5, 7.0):
        n = round(S.L / 1.2)
        for i in range(n): S.quad('apl' if i % 3 else 'apg', i * S.L / n, (i + 1) * S.L / n, z, z + 5.4, 0)
        S.bar('bronze', -0.2, S.L + 0.2, z + 5.4, z + 5.8, -0.3, 0.3); fins(g, S, z, z + 5.4, 1.2, 0.12)
    g.face('tar', (-9.5, -7, z + 5.75), (9.5, -7, z + 5.75), (9.5, 7, z + 5.75), (-9.5, 7, z + 5.75))
    P += [turned(M, 'bronze', [(0, 0), (0.7, 0), (0.55, 1.2), (0.3, 1.6), (0.22, 7), (0.05, 15), (0, 15.2)], (0, 0, z + 5.7), None, 16), turned(M, 'cove', [(0.6, 0), (0.66, 0.1), (0.6, 0.2)], (0, 0, z + 6.6), None, 16)]
    return cube(P + g.out(M), "The Obsidian: A.R.A.'s apartment and the crown")


# ================================================================ Harbor White
def ripple(k, n=72, grow=0.0):
    """one floor's edge: a rounded rectangle whose rim swells and draws in, a little further round on every floor"""
    o = []
    for i in range(n):
        a = i * TAU / n; c, s = math.cos(a), math.sin(a); e = 0.24
        x, y = (HW + 0.35) * math.copysign(abs(c) ** e, c), (HD + 0.35) * math.copysign(abs(s) ** e, s)
        d = 0.62 + 0.55 * math.sin(3 * a + k * 0.42) + grow
        o.append((x + c * d * 1.1, y + s * d * 1.35))
    return o


def deckring(M, k, z, plants=True):
    e = [ripple(k, 72, g) for g in (-0.06, 0.0, 0.0, -0.06)]; zs = (z - 0.30, z - 0.24, z - 0.05, z)
    o = C.loft('deck', [[(x, y, zz) for x, y in r] for r, zz in zip(e, zs)], M['white'], cap_start=True, cap_end=True, smooth=False); C.smooth_by_angle(o, 35); C.uv_box(o, 2.6)
    r = ripple(k, 72, -0.10); r.append(r[0]); vs = [(x, y, z) for x, y in r] + [(x, y, z + 1.02) for x, y in r]; n = len(r)
    P = [o, C.mesh_obj('glass', vs, [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], M['rail'], smooth=True)]
    a, b = ripple(k, 72, -0.13), ripple(k, 72, -0.07); P.append(C.loft('rail', [[(x, y, z + zz) for x, y in w] for w, zz in ((a, 1.02), (b, 1.02), (b, 1.06), (a, 1.06), (a, 1.02))], M['white'], smooth=False))
    if plants:
        R = random.Random(k)
        for j in range(3):
            i = R.randrange(72); x, y = ripple(k, 72, -0.42)[i]; P += [turned(M, 'white', [(0, 0), (0.2, 0), (0.27, 0.42), (0.23, 0.42), (0, 0.38)], (x, y, z), None, 14)] + F.shrub(M, (x, y, z + 0.32), 0.26, 0.6, k * 9 + j, 16)
    return P


def glassy(g, z0, z1, q, full, bay=2.0):
    n = round((z1 - z0) / FH)
    for S in sides(g, HW, HD):
        m = round(S.L / bay)
        for j in range(n):
            z = z0 + j * FH
            for i in range(m):
                a, b = i * S.L / m, (i + 1) * S.L / m
                if (i * 7 + j * 3) % 11 == 0: S.quad('white', a, b, z, z + FH, 0)
                else:
                    S.quad(G.pane(q, .2), a, b, z, z + FH, -0.08)
                    if full: S.bar('white', a, a + 0.06, z, z + FH, -0.08, 0.03, 'flr'); S.bar('white', a, b, z + 2.7, z + 2.78, -0.08, 0.0, 'ftb')


def ap_koby_base():
    M, P, g = Lz(), [], Mass(); dark(M, frame='white')
    P += storey(M, 'white', 'apt_koby', 0, 0, LOB + 0.05, ['lounge', 'art', 'lounge'], 3, 99, depth=(6.0, 4.0)) + entrance(M, 0, 'steel', 2.6)
    P += deckring(M, 2, LOB + 0.35, True)
    P += blind(M, 'apt_koby', 'white', 'steel')
    glassy(g, LOB + 0.3, LOB + 0.3 + FH, random.Random(2), True); P += lid(M, 'tar', B0 - 0.1, -0.1, 0.1, 0.01)
    # a white wave over the door on two slim legs, the name in blue light, planters
    n = 24; prof = [(-5.4 + 10.8 * i / n, 3.42 + 0.34 * math.sin(i / n * TAU)) for i in range(n + 1)]
    P.append(C.loft('wave', [[(x, yy, zz + d) for x, zz in prof] for yy, d in ((-HD + 0.1, 0), (-HD - 3.3, 0), (-HD - 3.3, 0.2), (-HD + 0.1, 0.2))], M['white'], closed=False, smooth=False)); P += [pipe(M, 'steel', [(s * 4.5, -HD - 2.9, 0), (s * 4.5, -HD - 2.9, 3.5)], 0.06) for s in (-1, 1)]
    P += [letters('HARBOR WHITE', 0.56, M['gold'], (0, -HD - 3.36, 4.35), font=POIRET, depth=0.05, spacing=1.15)]
    for x in (-3.3, 3.3, -11.5, 11.2): P += F.planter(M, (x, -HD - 0.8, 0), 0.44, 0.7, int(x * 3), 'white', 1.0)
    return cube(P + g.out(M), 'Harbor White: the lobby storeys')


def ap_koby_shaft():
    M, g, L = Lz(), Mass(), Mass(); y = A['apt_koby']['y']; P = []
    glassy(g, B0, y, random.Random(4), True); glassy(L, B0, y, random.Random(4), False, 4.0)
    for j in range(round((y - B0) / FH)):
        z = B0 + j * FH; P += deckring(M, j + 3, z); r = ripple(j + 3, 28)
        for i in range(28): a, b = r[i], r[(i + 1) % 28]; L.face('white', (*a, z - 0.3), (*b, z - 0.3), (*b, z + 0.02), (*a, z + 0.02)); L.face('white', (0, 0, z), (*a, z), (*b, z)); L.face('white', (0, 0, z - 0.3), (*b, z - 0.3), (*a, z - 0.3))
    for k in (g, L): k.face('tar', (-HW, -HD, y - 0.05), (HW, -HD, y - 0.05), (HW, HD, y - 0.05), (-HW, HD, y - 0.05))
    return drawn(P, M, g, L, 'ap_koby_shaft', 'Harbor White: the shaft')


def ap_koby_top():
    M, P, g = Lz(), [], Mass(); dark(M, frame='white'); y = A['apt_koby']['y']; t = y + AH
    P += storey(M, 'white', 'apt_koby', 1, y - 0.04, t + 0.02, ['lounge', 'dining', 'bed', 'lounge'], 21, 99) + deckring(M, 13, y - 0.04) + deckring(M, 14, t + 0.32)
    # the roof garden: a long pergola, beds of shrubs, a white pavilion for the lifts
    z = t + 0.32
    P += [bx(M, 'white', (0.14, 7.2, 0.3), (-11 + k * 0.75, -5.6, z + 3.0), 0.02) for k in range(19)] + [bx(M, 'white', (14.4, 0.2, 0.34), (-4.2, yy, z + 2.7), 0.02) for yy in (-8.6, -2.6)] + [bx(M, 'white', (0.22, 0.22, 2.6), (x, yy, z + 1.3), 0.02) for x in (-11, -4.2, 2.6) for yy in (-8.6, -2.6)]
    P += slab(M, 'white', 4.2, 1.0, 12.4, 9.4, (2.4, 0.6, 2.4, 0.6), z, z + 3.3) + slab(M, 'white', 3.6, 0.4, 13.0, 10.0, (2.8, 0.8, 2.8, 0.8), z + 3.3, z + 3.6, 'cove') + [bx(M, 'apl', (5, 0.05, 2.2), (8.3, 0.97, z + 1.4), 0.004)]
    for k in range(16): P += F.shrub(M, (-12.2 + (k % 8) * 2.0, 4.6 + 3.4 * (k // 8), z + 0.3), 0.75, 1.1, 60 + k, 44)
    P += [bx(M, 'white', (15.8, 1.7, 0.42), (-5.2, yy, z + 0.2), 0.03) for yy in (4.6, 8.0)] + [H.lounger(M, x, -5.6, z, 90) and o for x in (-9, -6, -1.5, 1.2) for o in H.lounger(M, x, -5.6, z, 0)]
    return cube(P, 'Harbor White: the apartment and the roof garden')


# ================================================================ The Lexington
def arcade(M, key, lo=0.0, hi=LOB):
    """The Lexington's three working sides were a plain stone wall with lines on it (owner's target photo, 2026-12-25: stone piers, canvas awnings,
    a lamp washing every pier): fluted piers with stepped gold caps and a lamp each, and between them lit show windows in brass under green canvas"""
    P, n = [], 0
    for s, half, put in (('N', HW, lambda P: J.back(P, HD)), ('W', HD, lambda P: J.west(P, -HW)), ('E', HD, lambda P: J.east(P, HW))):
        cut = sorted((-g[1], -g[0]) if s in 'NE' else (g[0], g[1]) for g in A[key]['glass'][0][s])
        x, spans, O = -half + .1, [], []
        for a, b in cut + [(half - .1, half)]:
            if a - .3 - x > 1.6: spans.append((x, a - .3))
            x = b + .3
        piers = set()
        for a, b in spans:
            k = max(1, round((b - a) / 3.4)); w = (b - a) / k
            piers.update(round(min(b - .32, max(a + .32, a + i * w)), 3) for i in range(k + 1))
            for i in range(k):
                x0, x1 = a + i * w + (.72 if i == 0 else .42), a + (i + 1) * w - (.72 if i == k - 1 else .42); c, W = (x0 + x1) / 2, x1 - x0; n += 1
                if W < .7: continue
                # the show window: a lit back, a dark stone sill, brass frame and bars, a stepped pattern of brass at the head
                O += [bx(M, 'span', (W, .05, 2.3), (c, -.03, 1.85), .004), bx(M, 'show', (W - .16, .03, 2.1), (c, -.065, 1.85), .003), bx(M, 'limed', (W + .24, .26, .16), (c, -.13, .62), .02), bx(M, 'limed', (W + .06, .1, .5), (c, -.05, .29), .02)]
                O += [bx(M, 'gold', (.06, .1, 2.34), (xx, -.1, 1.87), .008) for xx in (x0, x1)] + [bx(M, 'gold', (W, .1, .06), (c, -.1, zz), .008) for zz in (.73, 3.02)]
                m = max(2, round(W / .62)); O += [bx(M, 'verd', (.03, .06, 2.25), (x0 + W * j / m, -.09, 1.87), .004) for j in range(1, m)] + [bx(M, 'verd', (W, .05, .03), (c, -.09, 2.5), .004)]
                O += [bx(M, 'gold', (W * f, .025, .05), (c, -.1, 2.62 + q * .1), .004) for q, f in enumerate((.86, .58, .3))]
                # what stands in it: pedestals with vases, a fan of brass
                R = random.Random(n * 13)
                for j in range(m):
                    xx = x0 + W * (j + .5) / m; h = R.uniform(.35, .8); O.append(bx(M, 'black', (.26, .06, h), (xx, -.1, .76 + h / 2), .006))
                    O.append(turned(M, R.choice(['gold', 'verd', 'white']), [(0, 0), (.05, 0), (.085, .1), (.07, .2), (.03, .27), (.045, .32), (0, .32)], (xx, -.1, .76 + h), None, 14))
                # the awning: canvas on a steel frame, a pale stripe along its scalloped edge
                y0, y1, z0, z1 = -.06, -1.05, 3.86, 3.28; u0, u1 = x0 - .12, x1 + .12; t = .025
                V = [(u0, y0, z0), (u1, y0, z0), (u1, y1, z1), (u0, y1, z1), (u0, y0, z0 - t), (u1, y0, z0 - t), (u1, y1, z1 - t), (u0, y1, z1 - t)]
                O.append(C.mesh_obj('awn', V, [(3, 2, 1, 0), (4, 5, 6, 7)], M['awn']))
                for u, f in ((u0, 1), (u1, -1)): O.append(C.mesh_obj('awnside', [(u, y0, z0), (u, y1, z1), (u, y1, z1 - .2), (u, y0, z1 - .2)] * 2, [(0, 1, 2, 3), (7, 6, 5, 4)], M['awn']))
                g_ = max(4, round((u1 - u0) / .26)); d = (u1 - u0) / g_
                O += [bx(M, 'awnlite' if j % 2 else 'awn', (d, .018, .2 + .045 * (j % 2)), (u0 + (j + .5) * d, y1, z1 - .11 - .022 * (j % 2)), .003) for j in range(g_)]
                O += [pipe(M, 'iron', [(u, y0, z1 - .2), (u, y1 + .03, z1 - .2)], .014) for u in (u0 + .03, u1 - .03)]
        for x in sorted(piers):
            O += [bx(M, 'lime', (.62, .2, hi - .5), (x, -.1, (hi - .5) / 2 + .32), .025), bx(M, 'limed', (.76, .3, .5), (x, -.15, .25), .025), bx(M, 'limed', (.74, .28, .2), (x, -.14, hi - .12), .02)]
            O += [bx(M, 'lime', (.075, .06, hi - 1.35), (x + j * .15, -.22, hi / 2 + .12), .02) for j in (-1.4, -.47, .47, 1.4)] + [bx(M, 'gold', (.5 - q * .13, .05, .1), (x, -.225 - q * .012, hi - .34 - q * .13), .006) for q in range(3)]
            O += [bx(M, 'gold', (.16, .06, .42), (x, -.27, 2.42), .012), turned(M, 'gold', [(0, 0), (.05, 0), (.12, .12), (.15, .2), (.13, .21), (0, .2)], (x, -.38, 2.36), None, 16), turned(M, 'cove', [(0, 0), (.12, 0), (.15, .24), (.08, .4), (0, .43)], (x, -.38, 2.56), None, 16)]
        P += put([settle(o) for o in O])
    return P


LEX = dict(G.BASE, wall='lime', pier='lime', spand='verd', trim='limed', bay=2.75, pw=0.95, fh=FH, wh=2.3, sill=0.75, deep=0.36, pr=0.42, over=0.0, rib=1, flute=1, k=0.2, cols=2, rows=3)


def ap_aisha_base():
    M, P, g = Lz(), [], Mass(); dark(M, frame='verd'); x0 = -0.8
    P += storey(M, 'lime', 'apt_aisha', 0, 0, LOB + 0.05, ['wood', 'art'], 3, 0.7, depth=(6.0, 3.0)) + entrance(M, x0, 'gold', 2.4)
    for S in sides(g, HW, HD):
        S.bar('limed', -0.12, S.L + 0.12, 0, 0.32, 0, 0.12, 'ft'); S.quad('lime', 0, S.L, LOB, B0, 0); S.bar('limed', -0.2, S.L + 0.2, LOB, LOB + 0.3, 0, 0.3); S.bar('limed', -0.35, S.L + 0.35, B0 - 0.42, B0, 0, 0.5); n = round(S.L / 0.9)
        for i in range(n): c = (i + .5) * S.L / n; [S.bar('verd' if i % 2 else 'gold', c - w, c + w, LOB + 0.5 + k * 0.42, LOB + 0.86 + k * 0.42, 0, 0.09 - k * 0.012) for k, w in enumerate((0.34, 0.25, 0.16, 0.08))]
    P += lid(M, 'tar', B0 - 0.1, -0.1, 0.1, 0.01) + arcade(M, 'apt_aisha')
    # the doorway: a stepped stone surround up two storeys, a gold sunburst over a bronze canopy
    for k in range(4): P += [bx(M, 'limed' if k % 2 else 'lime', (0.42, 0.5 + 0.22 * (3 - k), 5.6 - k * 0.5), (x0 + s * (3.42 + k * 0.42), -HD - (0.25 + 0.11 * (3 - k)), (5.6 - k * 0.5) / 2), 0.02) for s in (-1, 1)]
    P += slab(M, 'verd', x0 - 3.3, -HD - 2.9, x0 + 3.3, -HD + 0.1, 0.12, 3.5, 3.86, 'cove') + [bx(M, 'gold', (6.7, 0.06, 0.07), (x0, -HD - 2.92, zz), 0.01) for zz in (3.52, 3.84)]
    for k in range(17): a = math.pi * (k + 0.5) / 17; P.append(pipe(M, 'gold', [(x0 + 0.5 * math.cos(a), -HD - 0.42, 3.95 + 0.5 * math.sin(a)), (x0 + (2.4 - 0.5 * (k % 2)) * math.cos(a), -HD - 0.42, 3.95 + (2.4 - 0.5 * (k % 2)) * math.sin(a))], 0.035))
    P += [turned(M, 'gold', [(0, 0), (0.52, 0), (0.44, 0.16), (0, 0.24)], (x0, -HD - 0.36, 3.95), RX(90), 28), letters('THE LEXINGTON', 0.36, M['gold'], (x0, -HD - 2.96, 3.68), font=POIRET, depth=0.03, spacing=1.2)]
    for s in (-1, 1): P += [turned(M, 'gold', [(0, 0), (0.1, 0), (0.2, 0.3), (0.24, 0.7), (0.18, 0.72), (0, 0.7)], (x0 + s * 2.95, -HD - 0.75, 1.9), None, 20), turned(M, 'cove', [(0, 0), (0.17, 0), (0.21, 0.28), (0.1, 0.5), (0, 0.54)], (x0 + s * 2.95, -HD - 0.75, 2.6), None, 20)] + F.planter(M, (x0 + s * 5.7, -HD - 0.8, 0), 0.42, 0.75, 9 + s, 'verd', 0.9)
    return cube(P + g.out(M), 'The Lexington: the lobby storeys')


def ap_aisha_shaft():
    M, g, L = Lz(), Mass(), Mass(); y = A['apt_aisha']['y']
    for k, full, q in ((g, True, random.Random(8)), (L, False, random.Random(8))):
        for S in sides(k, HW, HD): G.facade(S, B0, y - 0.35, q, full, {**LEX, 'near': 99, **({} if full else {'flute': 0, 'rib': 0})}); S.bar('limed', -0.3, S.L + 0.3, y - 0.35, y - 0.05, 0, 0.55)
        k.face('tar', (-HW, -HD, y - 0.05), (HW, -HD, y - 0.05), (HW, HD, y - 0.05), (-HW, HD, y - 0.05))
    return drawn([], M, g, L, 'ap_aisha_shaft', 'The Lexington: the shaft')


def ap_aisha_top():
    M, P, g = Lz(), [], Mass(); dark(M, frame='verd'); y = A['apt_aisha']['y']; t = y + AH
    P += storey(M, 'lime', 'apt_aisha', 1, y - 0.04, t + 0.02, ['wood'], 31, 0.7) + lid(M, 'limed', t, 0.5, 0.45, 0.08)
    z = t + 0.45; q = random.Random(3)
    for S in sides(g, HW, HD):                                      # the terrace parapet: chevrons and gold caps
        S.bar('lime', 0, S.L, z, z + 1.0, -0.3, 0, 'fb'); S.bar('lime', 0, S.L, z, z + 1.0, -0.32, -0.3, 'l'); S.G.face('lime', S.p(S.L, z, -.3), S.p(0, z, -.3), S.p(0, z + 1, -.3), S.p(S.L, z + 1, -.3)); S.bar('limed', -0.05, S.L + 0.05, z + 1.0, z + 1.14, -0.38, 0.08)
        n = round(S.L / 2.75); [S.bar('gold', (i + .5) * S.L / n - 0.12, (i + .5) * S.L / n + 0.12, z + 0.1, z + 1.7, 0, 0.16) for i in range(n)]
    for (hw, hd, h) in ((10.8, 8.0, 7.2), (7.6, 5.4, 7.2), (4.4, 3.2, 3.6)):   # it steps in three times, piers running through
        st = {**LEX, 'near': 99, 'bay': 2.4, 'over': 0.9}
        G.block(g, hw, hd, z, z + h, q, True, st, cornice=True); z += h
        for sx in (-1, 1):
            for sy in (-1, 1): G.spike(g, 'gold', sx * (hw - 0.35), sy * (hd - 0.35), z + 1.0, 0.2, 2.6)
    P += [turned(M, 'verd', [(0, 0), (2.5, 0), (2.5, 0.4), (2.1, 0.6), (2.1, 0.7), (0, 0.7)], (0, 0, z), None, 8), turned(M, 'cove', [(0, 0), (1.5, 0), (1.5, 2.6), (0, 2.6)], (0, 0, z + 0.7), None, 8), turned(M, 'gold', [(2.2, 0), (2.2, 0.25), (1.4, 1.2), (0.6, 2.6), (0.22, 3.4), (0.1, 8.0), (0, 8.2)], (0, 0, z + 3.2), None, 8)]
    P += [bx(M, 'gold', (0.16, 0.16, 2.7), (1.75 * math.cos(a), 1.75 * math.sin(a), z + 2.0), 0.02) for a in [k * TAU / 8 + TAU / 16 for k in range(8)]]
    return cube(P + g.out(M), "The Lexington: A.I.S.H.A.'s apartment and the crown")


# ================================================================ The Foundry Lofts
FND = dict(G.BASE, wall='brick', pier='brick', spand='brick', trim='trim', bay=3.9, pw=0.85, fh=FH, wh=2.55, sill=0.62, deep=0.34, pr=0.16, over=0.0, k=0.22, cols=4, rows=4)


def yard(S, g):
    """the brick over the lobby on one side: on the three working sides a row of low steel windows between brick piers, set back in the wall"""
    if S.o == (-HW, -HD): S.quad('brick', 0, S.L, LOB, B0, 0); return
    c = S.L / 2; at_ = [0.4, c - 7.6, c - 2.55, c + 2.55, c + 7.6, S.L - 0.4] if S.L < 24 else [0.4, c - 9.2, c - 4.9, c, c + 4.9, c + 9.2, S.L - 0.4]
    z0, z1, d = LOB + 0.8, B0 - 1.0, 0.3; S.quad('brick', 0, S.L, LOB, z0, 0); S.quad('brick', 0, S.L, z1, B0, 0); e = 0.0
    for a, b in zip(at_, at_[1:]):
        s0, s1 = a + 0.75, b - 0.75; S.quad('brick', e, s0, z0, z1, 0); e = s1; S.quad('apl' if round(a) % 3 == 0 else 'apg', s0, s1, z0, z1, -d)
        S.bar('brick', s0 - 0.001, s0, z0, z1, -d, 0, 'r'); S.bar('brick', s1, s1 + 0.001, z0, z1, -d, 0, 'l'); S.bar('trim', s0 - 0.12, s1 + 0.12, z0 - 0.16, z0, -d, 0.09); S.bar('brickd', s0 - 0.15, s1 + 0.15, z1, z1 + 0.34, 0, 0.035); S.bar('brickd', s0, s1, z1 - 0.001, z1, -d, 0, 'b')
        n = max(2, round((s1 - s0) / 0.55))
        for i in range(n + 1): q = s0 + (s1 - s0) * i / n; w = 0.045 if i in (0, n) or i % 3 == 0 else 0.018; S.bar('iron', max(s0, q - w), min(s1, q + w), z0, z1, -d, -d + 0.05, 'flr')
        for zz in (z0 + 0.03, (z0 + z1) / 2, z1 - 0.03): S.bar('iron', s0, s1, zz - 0.022, zz + 0.022, -d, -d + 0.045, 'ftb')
    S.quad('brick', e, S.L, z0, z1, 0)
    for a in at_: S.bar('brick', max(0.0, a - 0.36), min(S.L, a + 0.36), 0.5, B0 - 0.74, 0, 0.15); S.bar('trim', max(0.0, a - 0.42), min(S.L, a + 0.42), LOB - 0.32, LOB - 0.02, 0, 0.2)


def dock(M):
    """the back street: a loading dock with two ribbed shutters, a steel stair up to it, lamps on brackets, the works' old name on the brick, pipes and meters"""
    P, K, y = [], Mass(), HD; S = Side(K, (HW, HD), (-1, 0), 2 * HW); X = lambda x: HW - x      # x as on the plan; s runs the other way
    for x in (-2.45, 2.45):
        S.bar('iron', X(x) - 1.85, X(x) + 1.85, 0.95, 3.75, 0.0, 0.1); S.bar('trim', X(x) - 2.05, X(x) + 2.05, 3.75, 4.0, 0, 0.16)
        for i in range(26): S.bar('zinc', X(x) - 1.66, X(x) + 1.66, 0.98 + i * 0.104, 1.055 + i * 0.104, 0.1, 0.135, 'ftb')
        P += [bx(M, 'iron', (3.8, 1.25, 0.1), (x, y + 0.62, 3.98), 0.01)] + [pipe(M, 'iron', [(x + e * 1.7, y + 1.1, 4.0), (x + e * 1.7, y + 0.05, 4.75)], 0.018) for e in (-1, 1)] + [bx(M, 'cove', (0.9, 0.09, 0.05), (x, y + 0.5, 3.9), 0.01)]
        P += [bx(M, 'rubber', (0.24, 0.12, 0.42), (x + e * 1.3, y + 1.52, 0.6), 0.02) for e in (-1, 1)]
    P += [bx(M, 'trim', (9.2, 1.5, 0.92), (0, y + 0.72, 0.46), 0.02), bx(M, 'iron', (9.24, 0.06, 0.12), (0, y + 1.48, 0.87), 0.01)]
    for k in range(4): P.append(bx(M, 'iron', (0.3, 1.1, 0.04), (-4.78 - 0.3 * k, y + 0.8, 0.74 - 0.2 * k), 0.006))
    for e in (0.28, 1.34): P += [pipe(M, 'iron', [(-4.6, y + e, 0.92), (-4.6, y + e, 1.85), (-5.9, y + e, 1.0), (-5.9, y + e, 0.0)], 0.02), pipe(M, 'iron', [(-4.6, y + e, 1.38), (-5.9, y + e, 0.53)], 0.014), pipe(M, 'iron', [(-4.62, y + e, 0.86), (-5.95, y + e, 0.02)], 0.03)]
    for x in (-9.2, 4.9, -4.9, 9.2): P += [pipe(M, 'iron', [(x, y + 0.14, 3.2), (x, y + 0.34, 3.42), (x, y + 0.62, 3.42), (x, y + 0.72, 3.3)], 0.022), turned(M, 'iron', [(0.2, 0), (0.17, 0.06), (0.06, 0.15), (0.03, 0.2), (0, 0.2)], (x, y + 0.72, 3.12), None, 24), turned(M, 'cove', [(0, 0), (0.06, 0.03), (0.065, 0.09), (0, 0.13)], (x, y + 0.72, 3.06), None, 14)]
    P += J.back([letters('ATLANTIC FOUNDRY', 0.52, M['cream'], (9.0, -0.02, 3.15), depth=0.006, bevel=0, spacing=1.1), letters('CASTINGS  -  BOILERS  -  RAIL', 0.24, M['cream'], (9.0, -0.02, 2.6), depth=0.006, bevel=0, spacing=1.1), letters('SINCE 1911', 0.3, M['cream'], (9.0, -0.02, 2.1), depth=0.006, bevel=0, spacing=1.1)], y)
    for x in (-13.35, 13.35): P += [pipe(M, 'zinc', [(x, y + 0.24, 0.25), (x, y + 0.24, B0 - 0.9)], 0.055)] + [bx(M, 'iron', (0.18, 0.14, 0.04), (x, y + 0.18, z), 0.005) for z in (0.6, 2.4, 4.6)]
    for k in range(3): P += [bx(M, 'zinc', (0.3, 0.16, 0.42), (-6.9 - k * 0.42, y + 0.08, 1.35), 0.02), pipe(M, 'zinc', [(-6.9 - k * 0.42, y + 0.08, 1.56), (-6.9 - k * 0.42, y + 0.08, 1.95)], 0.02)]
    for x in (-4.2, 0.0, 4.2): P.append(turned(M, 'yellow', [(0, 0), (0.09, 0), (0.09, 0.95), (0.06, 1.02), (0, 1.04)], (x, y + 2.1, 0), None, 20))
    return P + K.out(M)


def ap_deandre_base():
    M, P, g = Lz(), [], Mass(); dark(M, frame='iron'); x0 = -3.8
    P += storey(M, 'brick', 'apt_deandre', 0, 0, LOB + 0.05, ['wood', 'lounge', 'art'], 3, 99, depth=(6.0, 4.0)) + entrance(M, x0, 'iron', 2.6)
    for S in sides(g, HW, HD):
        S.bar('trim', -0.1, S.L + 0.1, 0, 0.5, 0, 0.1, 'ft'); yard(S, g); S.bar('iron', -0.05, S.L + 0.05, LOB, LOB + 0.36, 0, 0.14); S.bar('trim', -0.25, S.L + 0.25, B0 - 0.3, B0, 0, 0.32); n = round(S.L / 0.5)
        [S.bar('brick', (i + .5) * S.L / n - 0.12, (i + .5) * S.L / n + 0.12, B0 - 0.72, B0 - 0.3, 0, 0.17, 'flrb') for i in range(n)]
        m = round(S.L / 0.36); [S.bar('iron', (i + .5) * S.L / m - 0.035, (i + .5) * S.L / m + 0.035, LOB + 0.14, LOB + 0.21, 0.14, 0.17, 'flrtb') for i in range(m)] if S.L > 24 else None
    P += lid(M, 'tar', B0 - 0.1, -0.1, 0.1, 0.01)
    # a steel canopy on tie rods, bulbs under it, the old name painted across the brick, the coffee bar's awning
    P += [bx(M, 'iron', (7.2, 0.14, 0.34), (x0, -HD - 2.9, 3.62), 0.01)] + [bx(M, 'iron', (0.14, 2.9, 0.34), (x0 + s * 3.53, -HD - 1.45, 3.62), 0.01) for s in (-1, 1)] + [bx(M, 'iron', (0.07, 2.8, 0.16), (x0 - 3.5 + k * 0.7, -HD - 1.45, 3.6), 0.006) for k in range(1, 10)] + [bx(M, 'pane', (7.0, 2.8, 0.03), (x0, -HD - 1.45, 3.78), 0.003)]
    P += [pipe(M, 'iron', [(x0 + s * 3.4, -HD - 2.8, 3.8), (x0 + s * 3.4, -HD - 0.05, 5.9)], 0.03) for s in (-1, 1)] + [turned(M, 'cove', [(0, 0), (0.05, 0.02), (0.06, 0.08), (0.025, 0.14), (0, 0.15)], (x0 - 3.0 + k * 0.75, -HD - 2.78, 3.28), None, 12) for k in range(9)]
    P += [letters('THE FOUNDRY LOFTS', 0.78, M['cream'], (0.6, -HD - 0.03, 5.62), depth=0.01, bevel=0.0, spacing=1.12)]
    P += [C.loft('awn', [[(4.7, -HD - 0.05, 3.72), (13.3, -HD - 0.05, 3.72)], [(4.7, -HD - 1.5, 3.05), (13.3, -HD - 1.5, 3.05)], [(4.7, -HD - 1.5, 2.8), (13.3, -HD - 1.5, 2.8)]], M['cloth'], closed=False, smooth=False), letters('COFFEE BAR', 0.2, M['cream'], (9, -HD - 1.51, 2.93), depth=0.004, bevel=0)]
    for x in (x0 - 2.3, x0 + 2.3, -12.2): P += F.planter(M, (x, -HD - 0.75, 0), 0.4, 0.7, int(x * 5), 'iron', 0.9)
    P += dock(M)
    return cube(P + g.out(M), 'The Foundry Lofts: the lobby storeys')


def ap_deandre_shaft():
    M, g, L = Lz(), Mass(), Mass(); y = A['apt_deandre']['y']
    for k, full, q in ((g, True, random.Random(8)), (L, False, random.Random(8))):
        for S in sides(k, HW, HD): G.facade(S, B0, y - 0.3, q, full, {**FND, 'near': 99}); S.bar('trim', -0.12, S.L + 0.12, y - 0.3, y - 0.05, 0, 0.22)
        k.face('tar', (-HW, -HD, y - 0.05), (HW, -HD, y - 0.05), (HW, HD, y - 0.05), (-HW, HD, y - 0.05))
    G.escape(g, sides(g, HW, HD)[1], 8.4, 13.4, [B0 + 0.4 + FH * k for k in range(5)]); G.escape(g, sides(g, HW, HD)[3], 8.4, 13.4, [B0 + 0.4 + FH * k for k in range(5)])
    return drawn([], M, g, L, 'ap_deandre_shaft', 'The Foundry Lofts: the shaft')


def ap_deandre_top():
    M, P, g = Lz(), [], Mass(); dark(M, frame='iron'); y = A['apt_deandre']['y']; t = y + AH
    P += storey(M, 'brick', 'apt_deandre', 1, y - 0.04, t + 0.02, ['wood'], 41, 99); z = t
    for S in sides(g, HW, HD):                                      # a corbelled brick parapet, stepped up in the middle of the front
        S.bar('brick', 0, S.L, z, z + 1.3, -0.35, 0, 'f'); S.G.face('brick', S.p(S.L, z, -.35), S.p(0, z, -.35), S.p(0, z + 1.3, -.35), S.p(S.L, z + 1.3, -.35)); S.bar('trim', -0.1, S.L + 0.1, z + 1.3, z + 1.5, -0.42, 0.14); n = round(S.L / 0.5)
        [S.bar('brick', (i + .5) * S.L / n - 0.12, (i + .5) * S.L / n + 0.12, z + 0.55, z + 1.3, 0, 0.12, 'flrb') for i in range(n)]
        n = round(S.L / 3.9); [S.bar('brickd', max(0, i * S.L / n - 0.42), min(S.L, i * S.L / n + 0.42), y, z + 0.55, 0, 0.0, 'f') for i in range(0)]
    f = sides(g, HW, HD)[0]; f.bar('brick', 8.5, 19.5, z + 1.5, z + 2.7, -0.35, 0, 'flrb'); f.bar('trim', 8.4, 19.6, z + 2.7, z + 2.9, -0.42, 0.14); f.G.face('brick', f.p(19.5, z + 1.5, -.35), f.p(8.5, z + 1.5, -.35), f.p(8.5, z + 2.7, -.35), f.p(19.5, z + 2.7, -.35))
    g.face('tar', (-HW, -HD, z + 0.05), (HW, -HD, z + 0.05), (HW, HD, z + 0.05), (-HW, HD, z + 0.05))
    # the old rooftop sign in red light on its steel frame, two water tanks, the stair house, vents
    P += [letters('FOUNDRY', 2.5, M['redneon'], (0, -7.2, z + 5.2), depth=0.12, bevel=0.02, spacing=1.05)] + [pipe(M, 'iron', [(-7 + k * 2, -6.9, z), (-7 + k * 2, -6.9, z + 6.8)], 0.06) for k in range(8)] + [pipe(M, 'iron', [(-7 + k * 2, -6.9, z + 5), (-7 + k * 2, -4.6, z)], 0.05) for k in range(8)] + [pipe(M, 'iron', [(-7.4, -6.95, z + h), (7.4, -6.95, z + h)], 0.06) for h in (3.7, 5.2, 6.7)]
    P += G.tank(M, 8.6, 4.2, z + 0.05, 1.8, 3.2) + G.tank(M, 4.0, 6.6, z + 0.05, 1.3, 2.4); g.box('brickd', (-10, 2.5, z), (-5.4, 7.4, z + 3.1)); g.box('trim', (-10.15, 2.35, z + 3.1), (-5.25, 7.55, z + 3.3))
    P += [turned(M, 'iron', [(0, 0), (0.16, 0), (0.16, 1.1), (0.32, 1.2), (0.3, 1.34), (0, 1.5)], (x, yy, z), None, 14) for x, yy in ((-2.2, 3), (-0.6, 5.4), (0.8, 2.2), (-11.8, -2), (11.6, -3.4))]
    return cube(P + g.out(M), "The Foundry Lofts: DeAndre's loft and the roof")


BUILDERS = {k: v for k, v in list(globals().items()) if k.startswith('ap_') and callable(v)}
if __name__ == '__main__':
    C.run(BUILDERS)
