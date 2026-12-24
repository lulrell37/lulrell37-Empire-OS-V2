"""Wayne Manor, the outside (2026-12-24; replaces the block-built one of 2026-12-12). src/wayneLot.js says where each stands; the rooms are src/wayneIn.js.
A gothic house of dark grey stone: two storeys and attics under steep slate, sharp straight gables, a battlemented tower, round turrets with cone roofs,
two-storey bays of leaded glass, tall stone chimneys, a porch between two spires. Fronts face -Y (the game's +Z); z 0 = the gravel, the ground floor stands .9 up.
    .tools/blender.sh -b -t 3 --python tools/city/wayne.py -- wy_west wy_east wy_tower wy_turret wy_porch wy_back wy_stack wy_terrace wy_terrace_mid wy_fountain wy_lamp wy_hedge wy_cone wy_urn wy_gate wy_wall wy_graves wy_stag
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import castle as K
from castle import F, C, done, at, move, box, turned, pipe, RX, RY, RZ, TAU, Vector, Matrix, mesh, wall, archivolt, arch_h, rise, roof_side, ridge, finial, flat, glow, surf, drum, ringband
F.Lazy.MAKE.update({
    'wst': lambda: C.pbr('wy_stone', maps={'Color': os.path.join(K.L.SURF, 'castle_wayne/color.jpg'), 'Roughness': os.path.join(K.L.SURF, 'castle_wayne/rough.jpg'), 'NormalGL': os.path.join(K.L.SURF, 'castle_wayne/normal.jpg')}, rough=.92),   # game-sized (1024) copies of castle/*, the colour through magick -modulate 100,18 -evaluate multiply .56 -channel B -evaluate multiply 1.05 +channel -sigmoidal-contrast 3,35%
    'wdr': lambda: C.pbr('wy_dressed', asset='Concrete034', tint=(.30, .31, .325), mix=.85, rough=.88, rough_tex=False, normal=.8),
    'wdk': lambda: C.pbr('wy_dressed_dark', asset='Travertine009', tint=(.22, .228, .24), mix=.8, rough=.85, normal=.8), 'wsl': lambda: C.pbr('wy_slate', asset='Concrete034', tint=(.062, .070, .086), mix=.85, rough=.55, normal=.8),
    'wld': lambda: C.pbr('wy_lead', asset='Metal032', tint=(.21, .225, .24), mix=.85, rough=.6, metal=.45, normal=.6, size=512), 'wgl': lambda: flat('wy_glass', (.055, .070, .085), .07, metal=.25, coat=.6), 'wgd': lambda: flat('wy_gilt', (.66, .46, .15), .32, metal=.95),
    'woak': lambda: C.pbr('wy_door_oak', asset='Wood051', tint=(.085, .045, .024), mix=.8, rough=.42, normal=.9, size=1024), 'wir': lambda: C.pbr('wy_iron', asset='Metal032', tint=(.035, .037, .042), mix=.9, rough=.5, metal=.7, normal=.5, size=512),
    'wbr': lambda: C.pbr('wy_brick', asset='Bricks101', tint=(.20, .205, .215), mix=.92, rough=.9, normal=.9, size=512), 'wlit': lambda: glow('wy_lantern', (1., .85, .6), (1., .72, .38), 2.2), 'wsign': lambda: glow('wy_sign', (.80, .60, .26), (1., .74, .34), 1.0), 'wwat': lambda: C.pbr('wy_water', color=(.05, .10, .11), rough=.05, rough_tex=False, normal_tex=False, coat=1.0),
    'wfall': lambda: flat('wy_fall', (.82, .90, .94), .1, alpha=.45), 'wmos': lambda: C.pbr('wy_flags', asset='Concrete034', tint=(.36, .345, .30), mix=.7, rough=.85, normal=1.0), 'wros': lambda: flat('wy_rose', (.50, .02, .035), .6),
    'wgll': lambda: glow('wy_glass_lit', (.13, .095, .06), (1., .70, .36), 1.0),
    'yew': lambda: flat('wy_yew', (.030, .085, .028), .75), 'yewl': lambda: flat('wy_yew_light', (.060, .135, .038), .7), 'yewd': lambda: flat('wy_yew_deep', (.012, .034, .012), .95)})
for a, b in (('dressed', 'wdr'), ('coping', 'wdr'), ('ashlar', 'wst'), ('seam', 'wsl'), ('gild', 'wir'), ('pane', 'wgll')): F.Lazy.MAKE[a] = F.Lazy.MAKE[b]   # castle.py's towers and spires, in this house's stone and slate
F0, F1, EAVE = .9, 6.4, 10.9
X, Y = 24.28, 14.68


# ------------------------------------------------------------------------------------------ parts of a wall
LIT = random.Random(1124)


def mull(M, w, h, cols=2, rows=2, lead=.31, d=.16):
    """a mullioned window for an opening w x h (its foot at z 0, wall face at y 0): stone mullions and a transom, leaded panes set .16 back, a sill"""
    P = [mesh(M, 'wgll' if LIT.random() < .5 else 'wgl', [[(-w / 2, d, 0), (w / 2, d, 0), (w / 2, d, h), (-w / 2, d, h)]], 1.0)]
    for k in range(1, cols): P.append(box(M, 'wdr', (.13, .2, h), (-w / 2 + w * k / cols, d - .06, h / 2), .035, 2))
    for k in range(1, rows): P.append(box(M, 'wdr', (w, .19, .12), (0, d - .06, h * (.64 if rows == 2 else k / rows)), .03, 2))
    n = max(2, int(w / lead)); V = [(-w / 2 + w * k / n) for k in range(1, n)]; P += [box(M, 'wir', (.024, .014, h), (x, d - .008, h / 2), 0, 1) for x in V]; m = int(h / (lead * 1.25)); P += [box(M, 'wir', (w, .014, .024), (0, d - .008, h * k / m), 0, 1) for k in range(1, m)]
    return P + [box(M, 'wdr', (w + .5, .42, .16), (0, .02, -.08), .035, 2)] + [box(M, 'wdr', (.17, .13, h + .1), (s * (w / 2 + .085), -.01, h / 2), .02, 1) for s in (-1, 1)] + [box(M, 'wdr', (w + .34, .13, .18), (0, -.01, h + .09), .02, 1), box(M, 'wdr', (w + .62, .2, .10), (0, -.06, h + .24), .035, 2)] + [box(M, 'wdr', (.10, .2, .32), (s * (w / 2 + .26), -.06, h + .06), .03, 2) for s in (-1, 1)]


def stretch(M, x0, x1, wins, z0=-.4, z1=EAVE, m='wst'):
    """a length of wall facing -Y at y 0 with its windows. wins: (x, w, sill, head, cols, rows)"""
    P = [wall(M, m, x0, x1, z0, z1, [(x - w / 2, x + w / 2, a, b) for x, w, a, b, *_ in wins], 0, .30, 2.6)]
    for x, w, a, b, c, r in wins: P += move(mull(M, w, b - a, c, r), (x, 0, a))
    P += [box(M, 'wst', (x1 - x0, .24, 1.0), ((x0 + x1) / 2, -.02, .2), .03, 1, uv=2.6), box(M, 'wdr', (x1 - x0, .30, .14), ((x0 + x1) / 2, -.03, .77), .045, 2)] + [box(M, 'wdr', (x1 - x0, h2, h1), ((x0 + x1) / 2, .02, z), .04, 2) for z, h1, h2 in ((5.75, .22, .22), (EAVE - .52, .2, .26), (EAVE - .12, .26, .56))]
    n = int((x1 - x0) / .42); P += [box(M, 'wdr', (.17, .22, .2), (x0 + (x1 - x0) * (k + .5) / n, -.13, EAVE - .34), .025, 1) for k in range(n)]
    return P


def quoins(M, x, z0=.84, z1=EAVE - .6, w=.62):
    """long and short corner stones on the face at y 0, centred on x"""
    P, z, k = [], z0, 0
    while z < z1 - .3: q = w if k % 2 else w * .62; P.append(box(M, 'wdr', (q, .09, .40), (x, -.01, z + .21), .02, 1)); z += .43; k += 1
    return P


def gable(M, w, z0, h, win=True, m='wst', back=.42):
    """a sharp straight gable, face at y 0 and .42 thick: raking copes with crockets, kneelers with pinnacles at its feet, a stone finial, a pointed window"""
    a = w / 2; L = math.hypot(a, h); P = [mesh(M, m, [[(-a, y, z0), (a, y, z0), (0, y, z0 + h)] if y < .1 else [(a, y, z0), (-a, y, z0), (0, y, z0 + h)]], 2.6) for y in (0, back)]
    for s in (-1, 1):
        sec = ((-.16, -.12), (-.16, .16), (back * .5, .30), (back + .14, .16), (back + .14, -.12))
        P.append(C.loft('cope', [[(s * (a + .12 + o * h / L), y, z0 - .12 + o * a / L) for y, o in sec], [(0, y, z0 + h + o * L / a) for y, o in sec]], M['wdr'], cap_start=True, smooth=False, uv=.9))
        n = int(L / .95); P += [K.L.crocket(M, (s * (a * (1 - t) + .36 * h / L), back / 2, z0 + h * t + .36 * a / L), .19) for t in [(k + .8) / (n + .6) for k in range(n)]]
        P += [box(M, 'wdr', (.74, back + .4, .62), (s * (a + .02), back / 2 - .02, z0 + .12), .05, 2), box(M, 'wdr', (.9, back + .54, .14), (s * (a + .02), back / 2 - .02, z0 + .48), .04, 2)] + K.pinnacle(M, (s * (a + .06), back / 2, z0 + .54), 1.5 + w * .09, .36)
    P += [box(M, 'wdr', (.42, back + .3, .5), (0, back / 2, z0 + h + .36), .05, 2), finial(M, (0, back / 2, z0 + h + .5), 1.5 + w * .04, 'wdr')]
    if win:
        big = w > 12; q = 2.3 if big else 1.6; P += K.lancet(M, q, z0 + (1.0 if big else .8), z0 + (3.1 if big else 2.1), .2, 'pane' if LIT.random() < .6 else 'wgl', True)
        zz = z0 + h * (.70 if big else .72); rr = .5 if big else .36; P += [turned(M, 'wdr', [(rr, .0), (rr * 1.42, 0), (rr * 1.36, .14), (rr * 1.05, .10)], (0, 0, zz), RX(90), 28), turned(M, 'wgl', [(0, .02), (rr, .02)], (0, 0, zz), RX(90), 24)] + [turned(M, 'wdr', [(rr * .40, 0), (rr * .52, .0), (rr * .52, .07), (rr * .40, .07)], (rr * .48 * math.sin(TAU * k / 3), 0, zz + rr * .48 * math.cos(TAU * k / 3)), RX(90), 16) for k in range(3)]
        if big: P += [o for x in (-3.9, 3.9) for o in move(K.lancet(M, .8, z0 + .9, z0 + 1.9, .18, 'wgl'), (x, 0, 0))] + [box(M, 'wdr', (w * .56, .16, .2), (0, 0, z0 + h * .42 + .75), .04, 2)][:0]
    return P


def bay(M, wf=3.0, d=1.35, top=EAVE - .75):
    """a two-storey canted bay of leaded glass, 5.4 m along the wall, strapwork and little obelisks on its parapet"""
    c = d; a = wf / 2; P = []; L = math.hypot(c, d)
    def side(w, cols):
        Q = [wall(M, 'wdr', -w / 2, w / 2, -.4, top, [(-w / 2 + .22, w / 2 - .22, F0 + .65, F0 + 3.75), (-w / 2 + .22, w / 2 - .22, F1 + .45, F1 + 3.0)], 0, .22, 1.2)]
        for s0, s1 in ((F0 + .65, F0 + 3.75), (F1 + .45, F1 + 3.0)): Q += [o for o in move(mull(M, w - .44, s1 - s0, cols, 2)[:-6], (0, -.05, s0))]
        return Q + [box(M, 'wdr', (w + .12, .22, h), (0, -.04, z), .04, 2) for z, h in ((.78, .16), (F0 + .5, .14), (5.75, .3), (F1 + .32, .14), (top - .1, .28))] + [box(M, 'wdr', (max(.3, w - .7), .07, .5), (0, -.02, z), .03, 2) for z in (1.1, 6.32 - .2)]
    P += move(side(wf, 3), (0, -d, 0))
    for s in (-1, 1): P += [at(o, (s * (a + c / 2), -d / 2, 0), RZ(s * 45)) for o in side(L, 1)] + [turned(M, 'wdr', [(.10, -.3), (.10, top)], (s * a, -d, 0), None, 12), turned(M, 'wdr', [(.10, -.3), (.10, top)], (s * (a + c), 0, 0), None, 12)]
    P.append(mesh(M, 'wld', [[(-a - c, 0, top), (-a, -d, top), (a, -d, top), (a + c, 0, top)]], 1.6))
    def par(w):
        n = max(1, round(w / .95)); Q = [box(M, 'wdr', (w + .1, .2, .5), (0, 0, .25), .02, 1), box(M, 'wdr', (w + .16, .28, .1), (0, 0, .06), .02, 1)]
        for k in range(n): x = -w / 2 + w * (k + .5) / n; Q += [box(M, 'wdr', (w / n * .56, .22, .42), (x, 0, .7), .02, 1), box(M, 'wdr', (w / n * .56 + .1, .32, .09), (x, 0, .95), .025, 2), box(M, 'soot', (.07, .24, .26), (x, 0, .7), 0, 1)]
        return Q
    P += move(par(wf), (0, -d + .02, top))
    for s in (-1, 1): P += [at(o, (s * (a + c / 2), -d / 2 + .02, top), RZ(s * 45)) for o in par(L)] + [box(M, 'wdr', (.26, .26, .9), (s * a, -d + .03, top + .45), .03, 1), C.loft('ob', [[(s * a + p * r, -d + .03 + q * r, top + z) for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for r, z in ((.16, .9), (.16, .97), (.10, 1.0), (.03, 1.65), (0, 1.75))], M['wdr'], smooth=False)]
    return P


def pitch(M, x0, x1, ye, yr, ze, zr, over=.0, m='wsl'):
    """one slope of the main roofs, its eave at (ye, ze), its ridge at (yr, zr)"""
    A, B, D2, D = ((x0, ye, ze), (x1, ye, ze), (x1, yr, zr), (x0, yr, zr)) if yr > ye else ((x1, ye, ze), (x0, ye, ze), (x0, yr, zr), (x1, yr, zr)); return roof_side(M, m, A, B, D2, D, step=.42, thick=.05)


def dormer(M):
    """a small slate-roofed dormer with a leaded light; its sill at z 0, face at y 0, running back into the roof"""
    P = [box(M, 'wdr', (1.5, .14, 1.5), (0, .07, .72), .02, 1), box(M, 'wst', (1.4, 2.2, 1.45), (0, 1.2, .7), .01, 1, uv=2.6)] + move(mull(M, 1.0, 1.05, 2, 1), (0, -.14, .2)); g = [(-.95, 1.35), (.95, 1.35), (0, 2.35)]
    P += [mesh(M, 'wdr', [[(x, -.02, z) for x, z in g]], 1.0), roof_side(M, 'wsl', (.98, -.15, 1.33), (.98, 3.2, 1.33), (0, 3.2, 2.42), (0, -.15, 2.42), step=.34), roof_side(M, 'wsl', (-.98, 3.2, 1.33), (-.98, -.15, 1.33), (0, -.15, 2.42), (0, 3.2, 2.42), step=.34)] + [C.tube('bg', [(s * .99, -.13, 1.33), (0, -.13, 2.43)], radius=.05, mat=M['wdr'], res=1, bevel_res=1, smooth_path=False) for s in (-1, 1)]
    return P + [finial(M, (0, -.1, 2.4), .55, 'wdr')]


RIDGE = 20.0; YR = 7.34


def butt(M, h=EAVE - 1.0, w=.72):
    """a stepped stone buttress on a wall at y 0"""
    P = []
    for z0, z1, d in ((-.4, h * .45, .95), (h * .45, h * .8, .66), (h * .8, h, .36)):
        P += [box(M, 'wst', (w, d, z1 - z0), (0, -d / 2 + .02, (z0 + z1) / 2), .03, 1, uv=2.6), C.loft('wt', [[(x, y, z) for x, y in ((-w / 2 - .05, -d - .06), (w / 2 + .05, -d - .06), (w / 2 + .05, .02), (-w / 2 - .05, .02))] for z in (z1 - .05, z1 + .05)] + [[(x, y, z1 + .62) for x, y in ((-w / 2 - .05, -d * .5), (w / 2 + .05, -d * .5), (w / 2 + .05, .02), (-w / 2 - .05, .02))]], M['wdr'], cap_start=True, cap_end=True, smooth=False, uv=.9)]
    return P + [box(M, 'wdr', (w + .16, 1.1, .14), (0, -.52, .77), .03, 2)]


def gargoyle(M, s=1.0):
    """a crouched winged beast leaning out from a wall at y 0, its mouth open for the rain; about 1.5 s out"""
    m = 'wdk'; f = lambda pts, g=12: flesh(M, m, [tuple(s * v for v in q) for q in pts], g); P = [box(M, 'wdr', (.5 * s, .7 * s, .3 * s), (0, -.25 * s, -.16 * s), .04, 2)]
    P += [f([(0, .1, .05, .2, .2), (0, -.3, .16, .25, .26), (0, -.7, .34, .23, .25), (0, -.98, .52, .15, .16), (0, -1.16, .60, .15, .15), (0, -1.36, .57, .12, .10), (0, -1.54, .52, .08, .06)], 14), f([(0, -1.12, .50, .10, .06), (0, -1.32, .42, .09, .045), (0, -1.47, .37, .055, .03)], 10)]
    for q in (-1, 1):
        P += [f([(q * .18, -.55, .28, .12, .13), (q * .27, -.74, .10, .09, .1), (q * .24, -.66, -.08, .065, .07), (q * .25, -.82, -.13, .09, .05)]), f([(q * .2, -.02, .1, .16, .17), (q * .32, -.34, .14, .12, .13), (q * .28, -.2, -.05, .07, .07), (q * .29, -.42, -.09, .09, .045)]), f([(q * .08, -1.08, .70, .04, .04), (q * .15, -1.0, .86, .028, .028), (q * .2, -.86, .95, .008, .008)], 8), f([(q * .1, -1.06, .64, .03, .05), (q * .25, -1.0, .72, .012, .06), (q * .33, -.94, .76, .004, .01)], 8)]
        W = [(q * .14, -.42, .42), (q * .5, -.30, 1.25), (q * .86, .02, 1.02), (q * .80, .06, .62), (q * .58, .04, .34), (q * .34, .0, .2)]; P += [C.tube('wb', [tuple(s * v for v in W[0]), tuple(s * v for v in p)], radius=.035 * s, mat=M[m], res=1, bevel_res=2, smooth_path=False) for p in W[1:5]] + [mesh(M, m, [[tuple(s * v for v in t) for t in tri] for a, b in zip(W[1:], W[2:]) for tri in ((W[0], a, b), (W[0], b, a))], 1.0)]
    return P


TW, TX, TY, TH = 6.8, 8.0, -Y - .7, 23.4


def wy_tower():
    """the great tower: square, 24 m to the battlements, stepped buttresses, bell lights, beasts at the corners, a stair turret with its own spire"""
    M, P = F.Lazy(), []; a = TW / 2; cy = TY + a
    def side(k):
        full = k == 0; z0 = -.4 if full else 5.0; ops = [(x - .75, x + .75, b, c) for x in (-1.45, 1.45) for b, c in ((F0 + .7, F0 + 3.9), (F1 + .6, F1 + 3.1))] if full else []
        Q = [wall(M, 'wst', -a, a, z0, TH, ops, 0, .4, 2.6)] + [o for x0, x1, b, c in ops for o in move(mull(M, 1.5, c - b, 2, 2), ((x0 + x1) / 2, 0, b))]
        Q += [o for x in (-1.35, 1.35) for o in move(K.lancet(M, 1.35, 17.0, 20.0, .26, 'soot', True), (x, 0, 0))] + [box(M, 'wdr', (1.1, .1, .1), (x, -.1, 17.3 + .42 * j), .02, 1) for x in (-1.35, 1.35) for j in range(7)]
        Q += [o for o in K.lancet(M, 1.1, 12.6, 14.4, .22, 'pane' if full else 'wgl', True)] + [box(M, 'wdr', (TW + .2, .28, h), (0, -.03, z), .05, 2) for z, h in ((5.75, .26), (EAVE - .12, .3), (16.0, .26), (21.9, .2)) if full or z > 6]
        if full: Q += [box(M, 'wst', (TW, .24, 1.0), (0, -.02, .2), .03, 1, uv=2.6), box(M, 'wdr', (TW + .1, .34, .16), (0, -.03, .78), .045, 2)]
        for s in (-1, 1): Q += move(butt(M, 15.4 if full else 15.2, .8), (s * (a - .42), 0, 0)) if full else []
        n = 11; Q += [at(o, (-a + TW * (j + .5) / n, 0, 22.0), None) for j in range(n) for o in K.corbel(M, .62, .32, .95)]
        b = a + .62; Q += [mesh(M, 'wst', [[(-b, -.62, 22.95), (b, -.62, 22.95), (b, -.62, 24.0), (-b, -.62, 24.0)], [(b - .5, -.12, 22.95), (-b + .5, -.12, 22.95), (-b + .5, -.12, 24.0), (b - .5, -.12, 24.0)], [(-b, -.62, 22.95), (-b, 0, 22.95), (b, 0, 22.95), (b, -.62, 22.95)], [(-b, -.62, 24.0), (b, -.62, 24.0), (b, -.12, 24.0), (-b, -.12, 24.0)]], 2.6), box(M, 'wdr', (2 * b + .14, .3, .18), (0, -.62, 23.05), .04, 2)]
        for j in range(4): Q += move(K.merlon(M, 1.02, 1.05, .5), (-b + 1.42 + (2 * b - 2.84) * j / 3, -.37, 24.0))
        return Q
    for k in range(4): P += [at(o, (TX, cy, 0), RZ(90 * k) @ Matrix.Translation((0, -a, 0))) for o in side(k)]
    P.append(mesh(M, 'wld', [[(TX - a - .1, cy - a - .1, 23.0), (TX + a + .1, cy - a - .1, 23.0), (TX + a + .1, cy + a + .1, 23.0), (TX - a - .1, cy + a + .1, 23.0)]], 1.6)); b = a + .35
    for sx, sy in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        P += [at(o, (TX + sx * a, cy + sy * a, 21.3), RZ({(-1, -1): -45, (1, -1): 45, (1, 1): 135, (-1, 1): 225}[(sx, sy)])) for o in gargoyle(M, 1.15)]
        if (sx, sy) != (1, 1): P += [box(M, 'wst', (.95, .95, 1.5), (TX + sx * b, cy + sy * b, 24.4), .03, 1, uv=2.6)] + K.pinnacle(M, (TX + sx * b, cy + sy * b, 25.1), 3.6, .7)
    P += [at(o, (TX + a - .2, cy + a - .2, 0)) for o in K.bartizan(M, 1.25, 20.5, 28.0, 6.4)]
    P += [pipe(M, 'wir', [(TX, cy, 23.0), (TX, cy, 31.0)], .055), turned(M, 'wgd', [(0, 0), (.1, .06), (.12, .13), (.07, .22), (0, .25)], (TX, cy, 31.0), None, 14)]
    return done(P, 'Wayne Manor: the great tower', dir=(-.6, -1, .1))


def wy_turret():
    """the round turret on the west corner of the front (turned about the house, also the east corner of the back): 15 m of drum, a corbelled head of lights, a tall slate cone"""
    M, P = F.Lazy(), []; R, H = 2.15, 16.2; o0 = (-X + .35, -Y + .35, 0); T = [K.drum(M, 'wst', [(R + .32, -.4), (R + .32, .6), (R + .02, .95), (R, .95), (R, H - 3.6)], 48), K.drum(M, 'wst', [(R + .42, H - 3.0), (R + .42, H)], 48)]
    T += [K.ringband(M, 'coping', R, z, h, .16, 48) for z, h in ((.8, .16), (5.65, .24), (EAVE - .2, .24))] + [K.drum(M, 'coping', [(R, H - 3.75), (R + .12, H - 3.6), (R + .16, H - 3.4), (R + .34, H - 3.2), (R + .5, H - 3.02), (R + .42, H - 2.98)], 48, 1.2), K.ringband(M, 'coping', R + .42, H - .3, .3, .18, 48)]
    for d in (-104, -48, 8): T += [o for z, h in ((F0 + 1.0, 1.5), (F1 + .75, 1.2)) for o in K.around(K.lancet(M, .8, z, z + h, .2, 'pane' if LIT.random() < .55 else 'wgl'), R, d)]
    for k in range(9): T += K.around(K.lancet(M, .62, H - 2.45, H - 1.25, .15, 'pane' if k % 3 else 'wgl', hood=False), R + .42, 40 * k + 8)
    T += K.spire(M, R + .42, H + .05, 10.4, 24, 0, eave=.5)
    return done([at(o, o0) for o in T], 'Wayne Manor: the round turret', dir=(-.8, -1, .12))


def half(s):
    """one half of the house from the middle line out to its end: front, end, back, both roofs"""
    M, P = F.Lazy(), []; g = lambda x, w=1.7, c=2: (x, w, F0 + .7, F0 + 3.9, c, 2); u = lambda x, w=1.6, c=2: (x, w, F1 + .6, F1 + 3.1, c, 2)
    xs = lambda a, b: (min(s * a, s * b), max(s * a, s * b))
    # the front; the bay stands before the wing
    x0, x1 = xs(3.3, X); P += move(stretch(M, x0, x1, [f(s * q) for f in (g, u) for q in ((5.9, 9.4, 20.8) if s < 0 else (21.9,))]), (0, -Y, 0)) + move(quoins(M, s * (X - .3)), (0, -Y, 0)) + move(bay(M), (s * 15.7, -Y, 0)) + move(gable(M, 9.4, EAVE, 7.9), (s * 15.7, -Y - .02, 0))
    # the back
    P += [at(o, (0, Y, 0), RZ(180)) for o in stretch(M, *xs(-3.0, -X), [f(-s * q) for f in (g, u) for q in (4.9, 8.9, 13.6, 19.9)])] + [at(o, (0, Y, 0), RZ(180)) for o in quoins(M, -s * (X - .3))] + [at(o, (s * 13.6, Y + .02, 0), RZ(180)) for o in gable(M, 7.0, EAVE, 5.9)]
    # the end: two shaped gables closing the two roofs, a chimney breast between
    e = stretch(M, -Y, Y, [f(q) for f in (g, u) for q in (-11.2, -7.9, -4.6, 4.6, 7.9, 11.2)]) + quoins(M, -Y + .3) + quoins(M, Y - .3) + [o for q in (-YR, YR) for o in move(gable(M, 14.4, EAVE, 9.75), (q, 0, 0))] + [box(M, 'wst', (3.0, .9, 13.6), (0, -.35, 6.4), .03, 1, uv=2.6), box(M, 'wdr', (3.2, 1.1, .2), (0, -.35, 5.75), .04, 2), box(M, 'wdr', (3.2, 1.1, .24), (0, -.35, EAVE - .12), .04, 2)]
    e += [C.loft('sh', [[(p * w, -.8 if q < 0 else .1, z) for p, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for w, z in ((1.5, 13.2), (1.62, 13.25), (1.62, 13.4), (1.25, 13.9), (1.25, 14.0))], M['wdr'], cap_end=True, smooth=False)]
    P += [at(o, (s * X, 0, 0), RZ(s * 90)) for o in e]
    # the two roofs, the cross roofs behind the gables, dormers, leads in the valley
    a, b = 0, X - .35
    for q in (-1, 1): x0, x1 = xs(a, b); P += [pitch(M, x0, x1, q * (Y - .1), q * YR, EAVE + .05, RIDGE), pitch(M, x0, x1, q * .25, q * YR, EAVE + .4, RIDGE)] + ridge(M, 'wld', (x0, q * YR, RIDGE + .03), (x1, q * YR, RIDGE + .03), .13, 1.2)
    P.append(mesh(M, 'wld', [[(min(s * a, s * b), -.35, EAVE + .42), (max(s * a, s * b), -.35, EAVE + .42), (max(s * a, s * b), .35, EAVE + .42), (min(s * a, s * b), .35, EAVE + .42)]], 1.6))
    for cx, w, h, q in ((15.7, 9.0, 7.5, -1), (13.6, 6.7, 5.5, 1)):
        zr = EAVE + h; yb = q * (Y - .1 - (h - .05) / (RIDGE - EAVE - .05) * (Y - .1 - YR)); ye = q * (Y - .35); m1 = s * cx
        for t in (-1, 1): A, B, D2, D = (m1 + t * w / 2, ye, EAVE + .02), (m1 + t * w / 2, ye, EAVE + .02), (m1, yb, zr), (m1, ye, zr); P.append(mesh(M, 'wsl', [[A, D2, D] if (t * q) > 0 else [A, D, D2]], 2.0))
        P += ridge(M, 'wld', (m1, ye, zr + .03), (m1, yb, zr + .03), .11, 1.2)
        P += [C.tube('vl', [(m1 + t * w / 2, ye, EAVE + .1), (m1, yb, zr + .05)], radius=.09, mat=M['wld'], res=1, bevel_res=1, smooth_path=False) for t in (-1, 1)]
    for cx in (6.4,): z = EAVE + 1.2; P += (move(dormer(M), (s * cx, -(Y - .1) + 1.2 / 9.05 * 7.24 - .15, z)) if s < 0 else []) + [at(o, (s * 6.4, (Y - .1) - 1.2 / 9.05 * 7.24 + .15, z), RZ(180)) for o in dormer(M)] + [at(o, (s * 19.9, (Y - .1) - 1.2 / 9.05 * 7.24 + .15, z), RZ(180)) for o in dormer(M)]
    # rainwater: lead hoppers with a gilt W, down the front and back
    for x in (12.1, 18.95 if s < 0 else 19.6):
        for q in (-1, 1): y = q * (Y + .16); P += [pipe(M, 'wld', [(s * x, y, .1), (s * x, y, EAVE - 1.15)], .055), box(M, 'wld', (.42, .3, .34), (s * x, y, EAVE - 1.0), .04, 2), box(M, 'wld', (.5, .36, .07), (s * x, y, EAVE - .82), .02, 1), box(M, 'wgd', (.16, .32, .12), (s * x, y, EAVE - 1.0), .02, 1)] + [box(M, 'wld', (.2, .16, .06), (s * x, y, z), .01, 1) for z in (2.4, 4.8, 7.6)]
    # weathered buttresses between the windows
    P += [o for x in ((7.65,) if s < 0 else ()) for o in move(butt(M), (s * x, -Y, 0))] + [at(o, (s * x, Y, 0), RZ(180)) for x in (6.9, 17.6, 22.2 if s < 0 else 21.6) for o in butt(M)] + [at(o, (s * X, q, 0), RZ(s * 90)) for q in (-9.55, 9.55, -2.2, 2.2) for o in butt(M)]
    return done(P, 'Wayne Manor: the %s half' % ('west' if s < 0 else 'east'), dir=(.7 * s, -1, .42))


def wy_west(): return half(-1)
def wy_east(): return half(1)


def crestO(M, s):
    """the arms on the porch: shield, chevron, three towers, the swift"""
    sys.path.insert(0, os.path.join(HERE, '..', 'interiors')); keep = {k: getattr(C, k) for k in ('OUT_DIR', 'CATALOG', 'PREVIEW_DIR', 'MAX_BYTES')}; import wayne_in as W
    for k, v in keep.items(): setattr(C, k, v)   # importing the rooms points the saves at the furniture folder
    return W.crest(M, 0, 0, 0, s, 'wdr', 'wgd')


def wy_porch():
    """the porch: three storeys between two octagonal turrets with lead caps, a carved door case, an oriel, the arms, the steps up"""
    M, P = F.Lazy(), []; D = 1.9; y0 = -Y - D; H = 14.6; w = 3.35
    P += move([wall(M, 'wst', -w, w, -.4, H, [(-1.35, 1.35, F0, F0 + 2.05, 'gothic'), (-1.5, 1.5, F1 + .35, F1 + 3.2), (-1.25, 1.25, 11.6, 13.4)], 0, .4, 2.6)] + move(mull(M, 3.0, 2.85, 4, 2), (0, 0, F1 + .35)) + move(mull(M, 2.5, 1.8, 3, 1), (0, 0, 11.6)), (0, y0, 0))
    P += [at(wall(M, 'wst', -w, w, EAVE - .4, H, (), 0, .3, 2.6), (0, -Y + 1.6, 0), RZ(180))]
    for s in (-1, 1): P.append(at(wall(M, 'wst', -(D + 1.6) / 2, (D + 1.6) / 2, -.4, H, (), 0, .3, 2.6), (s * w, -Y - D / 2 + .8, 0), RZ(s * 90)))
    P += [box(M, 'wdr', (2 * w + .3, D + .2, h), (0, y0 + D / 2 - .1, z), .05, 2) for z, h in ((5.75, .26), (EAVE - .12, .3))] + [box(M, 'wdr', (2 * w + .5, D + 2.0, .34), (0, y0 + (D + 1.6) / 2 - .1, H + .1), .06, 3), mesh(M, 'wld', [[(-w, y0, H + .28), (w, y0, H + .28), (w, -Y + 1.6, H + .28), (-w, -Y + 1.6, H + .28)]], 1.6)]
    for k in range(-4, 5): P += [box(M, 'wdr', (.42, .3, .62), (k * .74, y0 + .1, H + .55), .05, 2)] if k % 2 == 0 else []
    P += [box(M, 'wdr', (2 * w, .24, .18), (0, y0 + .1, H + .32), .03, 2)]
    # the turrets
    p8 = lambda r, z: [(r * math.cos(TAU * (k + .5) / 8), r * math.sin(TAU * (k + .5) / 8), z) for k in range(8)]; o8 = lambda pr, m, uv=2.6: C.loft('t8', [p8(r, z) for r, z in pr], M[m], cap_end=True, smooth=False, uv=uv)
    for s in (-1, 1):
        T = [o8([(1.0, -.4), (1.0, .72), (.86, .86), (.86, H + 2.4)], 'wst')] + [o8([(.86, z - .1), (1.02, z - .02), (1.02, z + .12), (.86, z + .2)], 'wdr', .9) for z in (5.75, EAVE - .1, H + .1, H + 2.3)]
        T += [o8([(1.08, H + 2.45), (1.08, H + 2.6), (.92, H + 2.95), (.62, H + 4.7), (.32, H + 6.5), (.05, H + 8.1)], 'wsl', 1.4)] + [K.L.crocket(M, (r * math.cos(TAU * (k + .5) / 8), r * math.sin(TAU * (k + .5) / 8), z), .085) for r, z in ((.80, H + 3.7), (.62, H + 4.72), (.45, H + 5.75), (.28, H + 6.75)) for k in range(8)] + [finial(M, (0, 0, H + 7.8), 1.6, 'wir')]
        for z, h in ((2.0, 1.5), (7.4, 1.6), (12.0, 1.5), (H + .8, 1.2)):
            for k in (5, 6, 7) if s > 0 else (4, 5, 6): T += [at(o, (0, 0, 0), RZ(360 * k / 8 + 90) @ Matrix.Translation((0, -.795, 0))) for o in [box(M, 'soot', (.26, .06, h), (0, .0, z + h / 2), .0, 1)] + [box(M, 'wdr', (.07, .12, h + .14), (q * .165, -.01, z + h / 2), .015, 1) for q in (-1, 1)] + [box(M, 'wdr', (.44, .14, .09), (0, -.01, zz), .02, 1) for zz in (z - .04, z + h + .04)]]
        P += move(T, (s * (w + .1), y0 + .1, 0))
    # the door case: paired columns on plinths, an entablature, the arms over it in a broken pediment
    f = y0; P += [archivolt(M, 'wdr', 0, 2.7 + q, F0 + 2.05, 'gothic', f + y, t, d, n=24, jamb=F0) for q, y, t, d in ((0, .14, .16, .1), (.3, .04, .16, .12), (.62, 0, .14, .24))]
    for s in (-1, 1):
        P += [turned(M, 'wdr', [(0, 0), (.13, 0), (.13, .16), (.08, .24), (.07, .3), (.07, 1.82), (.1, 1.87), (.08, 1.92), (.14, 2.05), (0, 2.05)], (s * (1.44 + .16 * k), f + .06 - .10 * k, F0), None, 16) for k in range(2)]
        P += [box(M, 'wdr', (.6, .62, 3.5), (s * 2.2, f - .3, F0 + 1.75), .04, 2, uv=.9), box(M, 'wdr', (.74, .76, .3), (s * 2.2, f - .3, F0 + .15), .04, 2), box(M, 'wdr', (.72, .74, .14), (s * 2.2, f - .3, F0 + 3.5), .04, 2), box(M, 'soot', (.26, .03, 1.7), (s * 2.2, f - .605, F0 + 1.9), .02, 1)] + move(archivolt(M, 'wdr', 0, .28, F0 + 2.6, 'gothic', 0, .06, .05, n=8, jamb=F0 + 1.0) if False else [archivolt(M, 'wdr', 0, .28, F0 + 2.6, 'gothic', 0, .06, .05, n=8, jamb=F0 + 1.0)], (s * 2.2, f - .61, 0)) + K.pinnacle(M, (s * 2.2, f - .3, F0 + 3.56), 2.1, .42)
        P += [K.L.crocket(M, (s * x, f - .26, z), .12) for x, z in ((1.62, F0 + 3.0), (1.3, F0 + 3.95), (.72, F0 + 4.72))]
    try: P += move(crestO(M, 1.05), (0, f - .02, 10.35 - .05))
    except Exception as e: print('crest', e)
    # inside the arch: paved, a coffered vault, two benches, lanterns; the doors stand open-able at the back of it
    P += [mesh(M, 'wdk', [[(-1.36, f + .3, F0), (-1.36, -Y + .1, F0), (-1.36, -Y + .1, F0 + 4.5), (-1.36, f + .3, F0 + 4.5)], [(1.36, -Y + .1, F0), (1.36, f + .3, F0), (1.36, f + .3, F0 + 4.5), (1.36, -Y + .1, F0 + 4.5)], [(-1.36, -Y + .1, F0 + 4.5), (1.36, -Y + .1, F0 + 4.5), (1.36, f + .3, F0 + 4.5), (-1.36, f + .3, F0 + 4.5)]], 1.4), box(M, 'wmos', (2.8, D + .4, .12), (0, y0 + D / 2, F0 - .06), .01, 1)]
    yd = -Y - .02; P += [mesh(M, 'woak', [[(-1.36, yd, F0), (1.36, yd, F0), (1.36, yd, F0 + 4.5), (-1.36, yd, F0 + 4.5)]], .7)]
    for s in (-1, 1):
        P += [box(M, 'woak', (1.24, .10, 3.2), (s * .64, yd - .06, F0 + 1.61), .015, 2)] + [box(M, 'woak', (1.02, .05, h), (s * .64, yd - .125, F0 + z), .03, 2) for z, h in ((.52, .7), (1.45, .86), (2.55, 1.05))] + [box(M, 'wir', (1.0, .03, .09), (s * .74, yd - .16, F0 + z), .01, 1) for z in (.95, 2.0)] + [turned(M, 'wir', [(0, 0), (.028, 0), (.02, .02), (0, .03)], (s * (.32 + .2 * k), yd - .17, F0 + z), RX(90), 8) for k in range(5) for z in (.95, 2.0)]
        P += [turned(M, 'wgd', [(0, 0), (.09, 0), (.08, .03), (.03, .05), (0, .06)], (s * .28, yd - .15, F0 + 1.42), RX(90), 18), at(C.lathe('kn', [(.085, -.014), (.113, 0), (.085, .014)], segs=24, mat=M['wgd'], cap=False), (s * .28, yd - .2, F0 + 1.33), RX(90))]
        P += [box(M, 'wdr', (.34, 1.3, .1), (s * 1.17, y0 + 1.1, F0 + .46), .02, 2)] + [box(M, 'wdr', (.28, .16, .42), (s * 1.17, y0 + 1.1 + q, F0 + .21), .02, 1) for q in (-.5, .5)]
    P += [box(M, 'woak', (2.72, .14, .16), (0, yd - .06, F0 + 3.28), .02, 1)] + move(mull(M, 2.6, .8, 5, 1, .2)[:-6], (0, yd - .2, F0 + 3.36)) + [pipe(M, 'wir', [(0, y0 + 1.0, F0 + 4.5), (0, y0 + 1.0, F0 + 3.7)], .012), box(M, 'wlit', (.2, .2, .34), (0, y0 + 1.0, F0 + 3.46), .02, 1), box(M, 'wir', (.3, .3, .05), (0, y0 + 1.0, F0 + 3.68), .01, 1), box(M, 'wir', (.26, .26, .04), (0, y0 + 1.0, F0 + 3.27), .01, 1)] + [pipe(M, 'wir', [(a * .125, y0 + 1.0 + b * .125, F0 + 3.27), (a * .125, y0 + 1.0 + b * .125, F0 + 3.68)], .011) for a in (-1, 1) for b in (-1, 1)]
    # six broad steps between cheek walls
    for k in range(6): P.append(box(M, 'wmos', (5.6 + .0 * k, .42 + .36 * (6 - k), .155), (0, y0 + .3 - (.42 + .36 * (6 - k)) / 2 - .1 * 0, .0725 + .15 * k), .022, 2, uv=.8))
    for s in (-1, 1): P += [box(M, 'wdr', (.7, 2.5, 1.05), (s * 3.1, y0 - 1.15, .42), .04, 2, uv=.9), box(M, 'wdr', (.86, 2.66, .14), (s * 3.1, y0 - 1.15, .98), .04, 2)]
    return done(P, 'Wayne Manor: the porch', dir=(-.55, -1, .16))


def wy_back():
    """the middle of the garden front: the garden door in its case, a stone balcony over it, a clock in its own gable. Faces -Y (turn it to the back)"""
    M, P = F.Lazy(), []; P += stretch(M, -3.0, 3.0, [(-2.0, .1, 1, 1.05, 1, 1)][:0] + [(0, 2.4, F1 + .1, F1 + 3.1, 3, 2)]) + [box(M, 'wdr', (3.4, .3, 3.9), (0, -.1, F0 + 1.75), .03, 2), box(M, 'soot', (2.5, .1, 3.3), (0, -.24, F0 + 1.65), .0, 1), box(M, 'wdr', (3.9, .6, .3), (0, -.2, F0 + 3.85), .05, 3)]
    for s in (-1, 1): P += [box(M, 'woak', (1.2, .08, .9), (s * .61, -.29, F0 + .47), .01, 1), box(M, 'woak', (.12, .09, 3.2), (s * .08, -.29, F0 + 1.6), .012, 1), box(M, 'woak', (.12, .09, 3.2), (s * 1.17, -.29, F0 + 1.6), .012, 1), box(M, 'woak', (1.2, .09, .14), (s * .61, -.29, F0 + 3.15), .012, 1), box(M, 'wgl', (1.0, .02, 2.3), (s * .61, -.27, F0 + 2.0), 0, 1)] + [box(M, 'woak', (1.0, .05, .05), (s * .61, -.29, F0 + z), .006, 1) for z in (1.5, 2.05, 2.6)] + [box(M, 'woak', (.05, .05, 2.2), (s * .61, -.29, F0 + 2.0), .006, 1), turned(M, 'wgd', [(0, 0), (.03, 0), (.02, .04), (.035, .06), (0, .09)], (s * .14, -.34, F0 + 1.15), RX(90), 14), turned(M, 'wdr', [(0, 0), (.2, 0), (.2, .1), (.15, .16), (.13, 3.3), (.17, 3.36), (.2, 3.5), (0, 3.5)], (s * 1.62, -.42, F0), None, 24)]
    P += [box(M, 'wdr', (4.2, 1.1, .24), (0, -.55, 5.75), .05, 3)] + [box(M, 'wdr', (4.2, .16, .1), (0, -1.0, z), .02, 1) for z in (5.95, 6.75)] + [turned(M, 'wdr', [(.05, 0), (.07, .04), (.04, .1), (.075, .28), (.04, .55), (.06, .7)], (-1.9 + .27 * k, -1.0, 6.0), None, 12) for k in range(15)] + [box(M, 'wdr', (.16, .9, .85), (s * 2.02, -.55, 6.35), .03, 2) for s in (-1, 1)]
    P += move(gable(M, 6.6, EAVE, 6.1, False), (0, -.02, 0)) + [turned(M, 'wdr', [(.72, 0), (.9, 0), (.88, .14), (.74, .12)], (0, 0, EAVE + 1.95), RX(90), 40), turned(M, 'wir', [(0, 0), (.73, 0), (.73, .03), (0, .03)], (0, 0, EAVE + 1.95), RX(90), 40)] + [at(box(M, 'wgd', (.05, .02, .17 if k % 3 else .26), (0, -.045, .58), 0, 1), (0, 0, EAVE + 1.95), RY(30 * k)) for k in range(12)] + [at(box(M, 'wgd', (.05, .02, l), (0, -.06, l / 2 - .06), .005, 1), (0, 0, EAVE + 1.95), RY(a)) for l, a in ((.42, 342), (.6, 144))]
    return done(P, 'Wayne Manor: the garden door', dir=(-.5, -1, .2))


def wy_stack():
    """a cluster of four tall chimneys, each cut in its own pattern, with caps and pots; stands on a roof, z 0 = where it leaves the slates, 6 m"""
    M, P = F.Lazy(), []; P += [box(M, 'wst', (2.7, 1.3, 2.4), (0, 0, .2), .03, 1, uv=2.6), box(M, 'wdr', (2.9, 1.5, .16), (0, 0, 1.42), .04, 2)]
    for i in range(4):
        x = -1.0 + .667 * i; n = 40; tw = (3.0, 0, -3.0, 0)[i]; f = (.035, .05, .035, .05)[i]
        P.append(C.loft('ch', [[(x + (.27 + f * (1 if math.cos(8 * (TAU * k / n + (tw * t))) > 0 else -.4)) * math.cos(TAU * k / n), (.27 + f * (1 if math.cos(8 * (TAU * k / n + tw * t)) > 0 else -.4)) * math.sin(TAU * k / n), 1.7 + 2.9 * t) for k in range(n)] for t in [j / 14 for j in range(15)]], M['wbr'], smooth=False, uv=1.0))
        P += [turned(M, 'wdr', [(0, 1.45), (.4, 1.45), (.4, 1.6), (.3, 1.74), (0, 1.74)], (x, 0, 0), None, 8), turned(M, 'wbr', [(.27, 4.55), (.36, 4.62), (.36, 4.72), (.42, 4.8), (.42, 4.92), (.36, 5.0), (.2, 5.0)], (x, 0, 0), None, 8), turned(M, 'wbr', [(.15, 4.98), (.17, 5.0), (.14, 5.12), (.13, 5.5), (.17, 5.56), (.17, 5.64), (.11, 5.64), (.11, 5.0)], (x, 0, 0), None, 18), turned(M, 'soot', [(0, 5.5), (.112, 5.5)], (x, 0, 0), None, 18)]
    return done(P, 'a cluster of old chimneys', dir=(-.5, -1, .2))


# ------------------------------------------------------------------------------------------ the grounds
def balus(M, L, posts=True):
    n = int(L / .30); P = [box(M, 'wdr', (L, .34, .16), (0, 0, .08), .02, 2, uv=.9), box(M, 'wdr', (L, .36, .13), (0, 0, .90), .035, 2, uv=.9)] + [turned(M, 'wdr', [(.07, .16), (.09, .18), (.05, .24), (.095, .38), (.09, .46), (.045, .66), (.075, .72), (.085, .84)], (-L / 2 + L * (k + .5) / n, 0, 0), None, 12) for k in range(n)]
    return P + ([box(M, 'wdr', (.46, .46, 1.02), (-L / 2, 0, .51), .03, 2), box(M, 'wdr', (.56, .56, .12), (-L / 2, 0, 1.08), .04, 2)] if posts else [])


def wy_balus(): M = F.Lazy(); return done(balus(M, 4.0) + move([turned(M, 'wdr', [(0, 0), (.12, 0), (.1, .06), (.17, .14), (.2, .24), (.16, .36), (.05, .42), (0, .47)], (0, 0, 0), None, 20)], (-2, 0, 1.13)), 'a bay of stone balustrade, 4 m', dir=(-.5, -1, .25))


def wy_terrace():
    """5.2 m of the garden terrace: flags .75 up, its wall and balustrade, a rose bed at the foot. The edge is at y 0, the house behind (+Y 5)"""
    M, P = F.Lazy(), []; R = random.Random(4); P += [box(M, 'wst', (5.2, .4, 1.1), (0, .2, .2), .02, 1, uv=2.6), box(M, 'wdr', (5.2, .5, .12), (0, .2, .74), .03, 2)] + move(balus(M, 5.2), (0, .22, .8))
    x = -2.6
    for i in range(4):
        y = .42
        while y < 5.2: h = .7 + R.random() * .7; P.append(box(M, 'wmos', (1.285, min(h, 5.3 - y) - .015, .1), (-2.6 + 1.3 * (i + .5), y + min(h, 5.3 - y) / 2, .75), .012, 1, uv=.8)); y += h
    P += [box(M, 'soil', (5.0, .8, .12), (0, -.45, .04), .03, 1)]
    for k in range(9):
        b = (-2.3 + .575 * k, -.45 + .08 * R.random(), .06); r, h = .30 + .04 * R.random(), .56 + .16 * R.random(); P += bush(M, b, r, h, k + 3, 620)
        for _ in range(8):
            t, e = R.random() * TAU, .15 + 1.25 * R.random(); n = Vector((math.cos(t) * math.cos(e), math.sin(t) * math.cos(e), math.sin(e))); P.append(rose(M, (b[0] + n.x * r * 1.04, b[1] + n.y * r * 1.04, b[2] + h * .5 + n.z * h * .53), n, .045 + .018 * R.random(), R))
    return done(P, 'the garden terrace', dir=(-.5, -1, .5))


def wy_terrace_mid():
    """the terrace's middle: 5.2 m with steps down to the garden"""
    M, P = F.Lazy(), []; P += [box(M, 'wmos', (5.2, 5.3, .1), (0, 2.65, .75), .01, 1, uv=.8)]
    for k in range(5): P.append(box(M, 'wmos', (3.6, .4 + .36 * (4 - k), .155), (0, .3 - (.4 + .36 * (4 - k)) / 2, .0725 + .15 * k), .02, 2, uv=.8))
    for s in (-1, 1): P += [box(M, 'wdr', (.6, 2.1, .95), (s * 2.2, -.65, .4), .04, 2, uv=.9), box(M, 'wdr', (.74, 2.24, .12), (s * 2.2, -.65, .92), .03, 2)] + move(urn(M), (s * 2.2, -1.25, .98))
    return done(P, 'the terrace steps', dir=(-.5, -1, .4))


def urn(M, plant=True):
    P = [box(M, 'wdr', (.46, .46, .1), (0, 0, .05), .02, 2), turned(M, 'wdr', [(0, .1), (.17, .1), (.18, .14), (.08, .2), (.07, .26), (.12, .3), (.27, .42), (.33, .58), (.31, .7), (.38, .78), (.4, .84), (.34, .84), (.28, .74), (0, .74)], (0, 0, 0), None, 32)] + [C.tube('h', [(s * .3, 0, .48), (s * .42, 0, .52), (s * .44, 0, .66), (s * .34, 0, .74)], radius=.025, mat=M['wdr'], res=6, bevel_res=2) for s in (-1, 1)] + [turned(M, 'wdr', [(0, 0), (.035, .0), (.02, .03), (0, .035)], (.292 * math.cos(TAU * k / 16), .292 * math.sin(TAU * k / 16), .46), RZ(360 * k / 16) @ RY(100), 8) for k in range(16)]
    return P + (bush(M, (0, 0, .70), .36, .56, 5, 900, .05) if plant else [])


def wy_urn(): M = F.Lazy(); return done([box(M, 'wdr', (.66, .66, .5), (0, 0, .25), .03, 2), box(M, 'wdr', (.76, .76, .1), (0, 0, .53), .03, 2)] + move(urn(M), (0, 0, .58)), 'a planted urn')


def wy_fountain():
    """the forecourt's fountain, 8.4 m across: a moulded basin, a stone stem of swifts, two bowls, water falling from both"""
    M, P = F.Lazy(), []; P += [turned(M, 'wdr', [(3.55, 0), (4.25, 0), (4.25, .14), (4.1, .2), (4.02, .44), (4.1, .54), (4.22, .6), (4.22, .7), (4.12, .76), (3.7, .76), (3.62, .7), (3.6, .0)], (0, 0, 0), None, 72), turned(M, 'wwat', [(0, .52), (3.62, .52)], (0, 0, 0), None, 48), turned(M, 'wdk', [(0, .1), (3.6, .1)], (0, 0, 0), None, 48)]
    P += [turned(M, 'wdr', [(0, .1), (.95, .1), (.95, .5), (.8, .62), (.55, .7), (.42, .95), (.5, 1.2), (.4, 1.42), (.62, 1.56), (1.35, 1.72), (1.72, 1.9), (1.76, 1.98), (1.64, 1.98), (1.3, 1.84), (0, 1.76)], (0, 0, 0), None, 56), turned(M, 'wwat', [(0, 1.93), (1.63, 1.93)], (0, 0, 0), None, 40), turned(M, 'wdr', [(0, 1.8), (.32, 1.8), (.3, 1.95), (.17, 2.1), (.2, 2.4), (.15, 2.62), (.3, 2.72), (.68, 2.84), (.84, 2.98), (.86, 3.03), (.78, 3.03), (.6, 2.94), (0, 2.88)], (0, 0, 0), None, 48), turned(M, 'wwat', [(0, 2.99), (.775, 2.99)], (0, 0, 0), None, 32), turned(M, 'wdr', [(0, 2.9), (.16, 2.9), (.1, 3.02), (.08, 3.2), (.16, 3.34), (.17, 3.46), (.08, 3.6), (0, 3.68)], (0, 0, 0), None, 24)]
    for k in range(24): a = TAU * k / 24; P.append(at(C.softbox('g', (.3, .1, .16), radius=.045, step=.05, mat=M['wdr']), (1.52 * math.cos(a), 1.52 * math.sin(a), 1.79), RZ(math.degrees(a) + 90) @ RX(38)))
    for k in range(8):
        a = TAU * k / 8; c, s = math.cos(a), math.sin(a); P.append(C.loft('fw', [[(r * c - s * w * q, r * s + c * w * q, z) for q in (-1, 0, 1)] for r, z, w in ((1.70, 1.97, .13), (1.86, 1.94, .12), (1.97, 1.7, .10), (2.05, 1.2, .09), (2.1, .54, .11))], M['wfall'], closed=False)); P.append(C.loft('fw2', [[(r * c - s * w * q, r * s + c * w * q, z) for q in (-1, 0, 1)] for r, z, w in ((.82, 3.02, .08), (.93, 3.0, .08), (1.02, 2.7, .06), (1.09, 2.2, .055), (1.12, 1.95, .07))], M['wfall'], closed=False)); P.append(turned(M, 'wfall', [(.05, .525), (.2, .56), (.32, .525)], (2.12 * c, 2.12 * s, 0), None, 14))
    P += [turned(M, 'wfall', [(.03, 3.6), (.04, 4.2), (.07, 4.45), (.16, 4.35), (.3, 3.9), (.42, 3.0)], (0, 0, 0), None, 18)]
    for k in range(8): a = TAU * (k + .5) / 8; P += [box(M, 'wdr', (.5, .5, .9), (0, 0, .42), .04, 2)][:0] + [at(o, (3.92 * math.cos(a), 3.92 * math.sin(a), .76)) for o in [box(M, 'wdr', (.4, .4, .16), (0, 0, .08), .03, 2), turned(M, 'wdr', [(0, .16), (.12, .16), (.16, .26), (.16, .36), (.07, .48), (0, .54)], (0, 0, 0), None, 18)]]
    return done(P, 'the forecourt fountain', dir=(-.5, -1, .5))


def wy_lamp():
    """a drive lamp: a fluted iron post on a stone foot, a six-sided lantern with a swift on its cap, 3.9 m"""
    M, P = F.Lazy(), []; P += [turned(M, 'wdr', [(0, 0), (.36, 0), (.36, .12), (.3, .18), (.28, .5), (.32, .56), (.32, .62), (0, .62)], (0, 0, 0), None, 8), turned(M, 'wir', [(0, .6), (.17, .6), (.18, .68), (.12, .78), (.15, .9), (.09, 1.0), (.065, 1.1), (.05, 2.75), (.09, 2.82), (.06, 2.9), (.1, 2.98), (.05, 3.06), (0, 3.08)], (0, 0, 0), None, 24)] + [pipe(M, 'wir', [(.066 * math.cos(TAU * k / 8), .066 * math.sin(TAU * k / 8), 1.1), (.053 * math.cos(TAU * k / 8), .053 * math.sin(TAU * k / 8), 2.74)], .011) for k in range(8)] + [pipe(M, 'wir', [(-.36, 0, 2.68), (.36, 0, 2.68)], .018)] + [turned(M, 'wir', [(0, 0), (.03, .02), (0, .05)], (s * .36, 0, 2.68), RY(s * 90), 12) for s in (-1, 1)]
    p6 = lambda r, z: [(r * math.cos(TAU * k / 6), r * math.sin(TAU * k / 6), z) for k in range(6)]; P += [C.loft('h', [p6(r, z) for r, z in pr], M[m], cap_start=True, cap_end=True, smooth=False) for pr, m in ((((.1, 3.06), (.17, 3.1), (.17, 3.14)), 'wir'), (((.155, 3.14), (.235, 3.6)), 'wlit'), (((.27, 3.6), (.29, 3.63), (.2, 3.74), (.07, 3.84), (.04, 3.9)), 'wir'))] + [pipe(M, 'wir', [p6(.165, 3.13)[k], p6(.25, 3.61)[k]], .012) for k in range(6)] + [turned(M, 'wir', [(0, 3.88), (.04, 3.92), (.02, 3.97), (0, 4.05)], (0, 0, 0), None, 12)] + [C.tube('r', p6(.21, 3.37), radius=.007, mat=M['wir'], res=1, bevel_res=1, closed=True, smooth_path=False)]
    return done(P, 'a drive lamp', dir=(-.5, -1, .1))


def clipped(M, fn, n, seed, s=.055):
    """leaves over a clipped shape. fn(R) -> point, outward normal"""
    R = random.Random(seed); V, Fc, V2, F2 = [], [], [], []
    for k in range(n):
        p, nn = fn(R); p, nn = Vector(p), Vector(nn).normalized(); d = Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1))); d = (d - nn * d.dot(nn) + nn * R.uniform(.2, .9)).normalized(); q = d.cross(nn).normalized() if d.cross(nn).length > .01 else Vector((1, 0, 0)); l = s * (1.1 + R.random() * 1.2); w = l * .34; o = p + nn * R.uniform(-.03, .02)
        A, B = (V, Fc) if k % 4 else (V2, F2); b = len(A); A += [tuple(o), tuple(o + d * l * .5 + q * w), tuple(o + d * l), tuple(o + d * l * .5 - q * w)]; B.append((b, b + 1, b + 2, b + 3)); B.append((b + 3, b + 2, b + 1, b))
    return [C.mesh_obj('lv', V, Fc, M['yew']), C.mesh_obj('lv2', V2, F2, M['yewl'])]


def bush(M, loc, r, h, seed, n, s=.05):
    """a rounded shrub, a little uneven, leaves all over a dark heart"""
    R = random.Random(seed); k = [R.random() * TAU for _ in range(3)]
    f = lambda t, e: r * (1 + .09 * math.sin(3 * t + k[0]) * math.cos(e) + .06 * math.sin(5 * t + k[1] + 2 * e))
    def fn(R):
        t = R.random() * TAU; e = math.asin(R.uniform(-.75, 1)); q = f(t, e); return (math.cos(t) * math.cos(e) * q, math.sin(t) * math.cos(e) * q, h * .5 * (1 + math.sin(e))), (math.cos(t) * math.cos(e), math.sin(t) * math.cos(e), math.sin(e) + .15)
    core = C.loft('core', [[(math.cos(t) * math.cos(e) * f(t, e) * .86, math.sin(t) * math.cos(e) * f(t, e) * .86, h * .5 * (1 + math.sin(e) * .9)) for t in [TAU * j / 16 for j in range(16)]] for e in (-1.1, -.6, -.1, .4, .85, 1.25)], M['yewd'], cap_start=True, cap_end=True)
    return [at(o, loc) for o in [core] + clipped(M, fn, n, seed, s)]


def rose(M, p, n, r, R):
    """one bloom: three rings of cupped petals round a tight heart, facing n"""
    V, Fc = [], []; n = Vector(n).normalized(); u = n.cross(Vector((0, 0, 1))) if abs(n.z) < .95 else Vector((1, 0, 0)); u.normalize(); v = n.cross(u); o = Vector(p)
    for cnt, open_, tall in ((3, .28, .95), (4, .62, .85), (5, 1.0, .6)):
        a0 = R.random() * TAU
        for c in range(cnt):
            a = a0 + TAU * c / cnt; wd = TAU / cnt * .62; b = len(V)
            for i in range(4):
                t = i / 3; rr = r * (.12 + open_ * (t ** .8) * .88); z = r * tall * (t * 1.15 - .32 * t * t * (1 + open_))
                for j in (-1, 0, 1): q = a + j * wd * (.45 + .55 * math.sin(math.pi * min(1, t * .8 + .1))); rj = rr * (1 - .08 * j * j); V.append(tuple(o + u * math.cos(q) * rj + v * math.sin(q) * rj + n * (z - .10 * r * j * j * t)))
            for i in range(3):
                for j in range(2): e = b + i * 3 + j; Fc += [(e, e + 1, e + 4, e + 3), (e + 3, e + 4, e + 1, e)]
    return C.mesh_obj('rose', V, Fc, M['wros'])


def wy_hedge():
    """4 m of clipped yew hedge, 1.7 high, .9 thick, a roll along its top; ends flush so lengths join"""
    M = F.Lazy(); L, h, a = 4.0, 1.7, .45; pr = lambda t: ((-a, t * 1.45, -1, 0) if t < 1 else None)
    def f(R):
        t = R.random(); x = R.uniform(-L / 2, L / 2)
        if t < .4: return (x, -a - .03 * math.sin(x * 3.1), R.uniform(.02, h - .3)), (0, -1, .1)
        if t < .8: return (x, a + .03 * math.sin(x * 2.7), R.uniform(.02, h - .3)), (0, 1, .1)
        q = R.uniform(0, math.pi); return (x, -(a + .0) * math.cos(q), h - .3 + .3 * math.sin(q)), (0, -math.cos(q), math.sin(q) + .1)
    core = C.loft('core', [[(x, -(a - .03), 0), (x, -(a - .03), h - .33)] + [(x, -(a - .04) * math.cos(q), h - .33 + .29 * math.sin(q)) for q in [math.pi * k / 8 for k in range(1, 8)]] + [(x, a - .03, h - .33), (x, a - .03, 0)] for x in (-L / 2, L / 2)], M['yewd'], closed=False)
    return done([core] + clipped(M, f, 7600, 3, .06), 'clipped yew hedge', dir=(-.5, -1, .4))


def wy_cone():
    """a clipped yew: a tall cone of three tiers on a stem, 3.2 m"""
    M = F.Lazy(); T = ((.35, .95, 1.0, .72), (1.45, .72, .8, .5), (2.35, .5, .85, .03))
    def f(R):
        z0, r0, hh, r1 = T[0 if (t := R.random()) < .48 else 1 if t < .8 else 2]; u = 1 - math.sqrt(R.random()) if r1 < .1 else R.random(); a = R.random() * TAU; r = r0 + (r1 - r0) * u
        if R.random() < .14: r = r0 * math.sqrt(R.random()); return (r * math.cos(a), r * math.sin(a), z0), (0, 0, -1)
        return (r * math.cos(a), r * math.sin(a), z0 + hh * u), (math.cos(a), math.sin(a), .35)
    return done([turned(M, 'bark' if 'bark' in M.MAKE else 'woak', [(.09, 0), (.06, .3), (.05, 2.4)], (0, 0, 0), None, 10)] + [turned(M, 'yewd', [(0, z + .03), (r0 - .06, z + .03), (max(.0, r1 - .06), z + hh - .02), (0, z + hh - .02)], (0, 0, 0), None, 22) for z, r0, hh, r1 in T] + clipped(M, f, 7200, 7, .055), 'a clipped yew', dir=(-.5, -1, .15))


def letters(M, m, t, sz, loc, ex=.02):
    """cut letters standing on a face at y 0, read from -Y"""
    import bpy
    cu = bpy.data.curves.new('tx', 'FONT'); cu.body = t; cu.size = sz; cu.align_x = 'CENTER'; cu.extrude = ex; cu.space_character = 1.12; o = bpy.data.objects.new('tx', cu); bpy.context.collection.objects.link(o); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); q = bpy.data.objects.new('txm', me); bpy.context.collection.objects.link(q); bpy.data.objects.remove(o); me.materials.clear(); me.materials.append(M[m]); C.uv_box(q, 1.0)
    return at(q, loc, RX(90))


def rubble(M, L, z0, z1, seed, t=.5, m='wst'):
    """a rough stone wall, both faces laid stone by stone, no two the same; middle at x 0"""
    R = random.Random(seed); P = [box(M, 'wdk', (L, t - .14, z1 - z0), (0, 0, (z0 + z1) / 2), .0, 1, uv=2.0)]
    for q in (-1, 1):
        z = z0
        while z < z1 - .06:
            h = min(z1 - z, R.uniform(.20, .38)); x = -L / 2
            while x < L / 2 - .02:
                w = R.uniform(.26, .74); w = L / 2 - x if L / 2 - x - w < .2 else w; d = R.uniform(.12, .21); o = box(M, m, (w - .025, d, h - .025), (0, 0, 0), .045, 2, uv=1.6 + R.random()); P.append(at(o, (x + w / 2, q * (t / 2 - .07 + d * .2), z + h / 2), RZ(R.uniform(-2.4, 2.4)) @ RY(R.uniform(-1.6, 1.6)))); x += w
            z += h
    return P


def wy_pier(M, h=4.2, lamp=False):
    P = [box(M, 'wst', (1.3, 1.3, h), (0, 0, h / 2 - .2), .03, 1, uv=2.6), box(M, 'wdr', (1.5, 1.5, .5), (0, 0, .2), .05, 2), box(M, 'wdr', (1.46, 1.46, .18), (0, 0, h - .5), .04, 2), box(M, 'wdr', (1.66, 1.66, .26), (0, 0, h - .16), .06, 3), box(M, 'wdr', (.86, .06, 1.7), (0, -.66, h * .5), .04, 2)]
    return P


def flesh(M, m, path, seg=16, sub=4):
    """a limb or trunk as one skin over a line of (x, y, z, half width, half height), rounded at both ends"""
    n = len(path); g = lambda i: path[max(0, min(n - 1, i))]; pts = []
    for i in range(n - 1):
        for k in range(sub):
            t = k / sub; pts.append([.5 * (2 * q1 + (q2 - q0) * t + (2 * q0 - 5 * q1 + 4 * q2 - q3) * t * t + (3 * q1 - q0 - 3 * q2 + q3) * t ** 3) for q0, q1, q2, q3 in zip(g(i - 1), g(i), g(i + 1), g(i + 2))])
    pts.append(list(path[-1])); rings = []
    for i, q in enumerate(pts):
        d = (Vector(pts[min(i + 1, len(pts) - 1)][:3]) - Vector(pts[max(i - 1, 0)][:3])).normalized(); u = d.cross(Vector((0, 0, 1)))
        u = u.normalized() if u.length > .08 else Vector((1, 0, 0)); v = u.cross(d).normalized(); o = Vector(q[:3]); w, h = max(.004, q[3]), max(.004, q[4])
        rings.append([tuple(o + u * math.cos(TAU * j / seg) * w + v * math.sin(TAU * j / seg) * h) for j in range(seg)])
    return C.loft('fl', rings, M[m], cap_start=True, cap_end=True)


def carve(objs, voxel=.011, smooth=5, keep=.3, uv=.7):
    """parts that run into each other become one carved surface: no seams, no joints"""
    import bpy
    o = C.join(objs, 'carved'); r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel; r.use_smooth_shade = True
    k = o.modifiers.new('s', 'SMOOTH'); k.factor = .5; k.iterations = smooth; d = o.modifiers.new('d', 'DECIMATE'); d.ratio = keep
    C.apply_mods(o); C.set_smooth(o); C.uv_box(o, uv); return o


def stag(M, m='wdr'):
    """a couched stag carved from one block, 1.3 long to the nose; faces -Y"""
    S = [flesh(M, m, q) for q in ([(0, .53, .22, .05, .05), (0, .47, .25, .15, .15), (0, .34, .27, .20, .215), (0, .12, .255, .20, .205), (0, -.1, .265, .195, .21), (0, -.28, .315, .175, .235), (0, -.42, .37, .12, .18), (0, -.49, .40, .05, .08)],
        [(0, -.24, .36, .13, .17), (0, -.36, .53, .108, .14), (0, -.425, .69, .082, .108), (0, -.445, .82, .066, .085), (0, -.45, .90, .045, .05)],
        [(0, -.41, .905, .04, .045), (0, -.47, .915, .066, .066), (0, -.55, .892, .062, .06), (0, -.63, .858, .043, .043), (0, -.70, .828, .037, .034), (0, -.75, .808, .031, .027), (0, -.772, .80, .014, .014)],
        [(0, -.47, .865, .042, .035), (0, -.58, .838, .032, .022), (0, -.68, .806, .024, .015), (0, -.735, .79, .014, .01)], [(0, .50, .29, .03, .025), (0, .565, .24, .036, .028), (0, .585, .17, .026, .02), (0, .58, .12, .008, .008)])]
    for s in (-1, 1):
        S += [flesh(M, m, [(s * x, *r) for x, *r in q]) for q in ([(.13, .44, .25, .07, .13), (.155, .34, .25, .095, .17), (.19, .20, .20, .085, .135), (.205, .07, .145, .06, .085), (.205, 0, .12, .035, .045)],
            [(.205, .02, .11, .045, .05), (.225, .18, .07, .034, .036), (.235, .34, .055, .032, .034), (.245, .44, .055, .03, .034)], [(.25, .45, .05, .028, .03), (.27, .30, .036, .024, .025), (.28, .14, .032, .024, .024), (.283, .06, .032, .032, .026), (.283, 0, .024, .03, .02), (.283, -.04, .018, .016, .012)],
            [(.10, -.22, .40, .06, .11), (.135, -.31, .29, .07, .13), (.15, -.42, .17, .055, .085), (.15, -.53, .10, .038, .045), (.148, -.63, .075, .037, .04), (.145, -.665, .07, .02, .024)], [(.145, -.65, .055, .03, .03), (.125, -.52, .036, .023, .024), (.105, -.40, .032, .023, .023), (.098, -.33, .03, .03, .025), (.096, -.28, .022, .024, .016)],
            [(.045, -.435, .935, .018, .014), (.10, -.415, .955, .032, .014), (.155, -.40, .972, .030, .011), (.215, -.385, .985, .005, .004)], [(.030, -.515, .938, .014, .012), (.056, -.545, .915, .017, .011), (.052, -.585, .888, .008, .007)], [(.056, -.538, .900, .013, .013), (.060, -.552, .900, .012, .012)])]
    neck = [(-.445, .80, .068, .087), (-.425, .69, .083, .11), (-.36, .53, .115, .15), (-.33, .42, .15, .20)]   # the mane: locks down the throat and breast
    for k in range(13):
        a = -1.45 + 2.9 * k / 12; L = []
        for i, (y, z, w, h) in enumerate(neck): q = a * (1 + .05 * math.sin(i * 2 + k)); L.append((math.sin(q) * w * 1.04, y - math.cos(q) * h * .98, z - .03 * math.cos(q) - (.012 + .022 * (k % 2)) * (i == 3), .021 - .004 * i, .021 - .004 * i))
        S.append(flesh(M, m, L, 8, 3))
    P = [carve(S, .0095, 3, .34)]
    for s in (-1, 1):
        A = lambda q, r0, r1, p=.8: flesh(M, m, [(*v, r0 + (r1 - r0) * (t / (len(q) - 1)) ** p, r0 + (r1 - r0) * (t / (len(q) - 1)) ** p) for t, v in enumerate(q)], 10, 5)
        P += [A([(s * .035, -.465, .955), (s * .08, -.40, 1.06), (s * .20, -.36, 1.17), (s * .275, -.42, 1.33), (s * .235, -.52, 1.45), (s * .215, -.55, 1.49)], .025, .005, 1.3), turned(M, m, [(0, -.01), (.034, -.008), (.038, .004), (.030, .016), (0, .018)], (s * .042, -.455, .972), RY(s * 24), 14)]
        P += [A(q, .017, .0035) for q in ([(s * .055, -.435, 1.0), (s * .068, -.51, 1.0), (s * .075, -.58, 1.04), (s * .065, -.63, 1.13)], [(s * .13, -.375, 1.115), (s * .158, -.43, 1.125), (s * .17, -.49, 1.17), (s * .165, -.53, 1.25)], [(s * .265, -.40, 1.29), (s * .315, -.385, 1.32), (s * .355, -.395, 1.38), (s * .385, -.43, 1.46)], [(s * .272, -.45, 1.375), (s * .292, -.505, 1.39), (s * .30, -.55, 1.425), (s * .30, -.58, 1.49)])]
    return P


def wy_stag(): M = F.Lazy(); return done([box(M, 'wdr', (.70, 1.42, .14), (0, -.05, .07), .03, 2)] + move(stag(M), (0, 0, .13)), 'a couched stag in stone', dir=(-.7, -1, .25))


def wy_gate():
    """the gates: two piers with stags, wrought iron leaves standing open, an overthrow with a gilt W; the drive runs through along Y, 6.4 m clear"""
    M, P = F.Lazy(), []
    for s in (-1, 1): P += move(wy_pier(M), (s * 3.9, 0, 0)) + move([box(M, 'wdr', (.9, 1.42, .16), (0, 0, .08), .03, 2)] + move(stag(M), (0, .02, .15)), (s * 3.9, 0, 3.95))
    def leaf_(w=3.1, h=3.0):
        Q = [pipe(M, 'wir', [(0, 0, .12), (0, 0, h)], .035), pipe(M, 'wir', [(w, 0, .12), (w, 0, h + .5)], .03)] + [pipe(M, 'wir', [(0, 0, z), (w, 0, z)], .024) for z in (.2, 1.05, 1.2, h - .35)] + [C.tube('tp', [(0, 0, h - .2), (w * .5, 0, h + .02), (w, 0, h + .45)], radius=.022, mat=M['wir'], res=8, bevel_res=2)]
        for k in range(1, 18): x = w * k / 18; zt = h - .05 + .5 * (x / w) ** 1.6; Q += [pipe(M, 'wir', [(x, 0, .2), (x, 0, zt)], .0125), C.loft('sp', [[(x + a * r, b * r, zt + z) for a, b in ((-1, 0), (0, -.4), (1, 0), (0, .4))] for r, z in ((.008, 0), (.038, .05), (0, .2))], M['wgd'], smooth=False)]
        for k in range(6):
            x = w * (k + .5) / 6; Q += [C.tube('sc', [(x + q * .2 * (1 - t * .8) * math.cos(t * 7.5 + 1.2) , 0, .62 + .2 * (1 - t * .8) * math.sin(t * 7.5 + 1.2) + q * .0) for t in [i / 14 for i in range(15)]], radius=.011, mat=M['wir'], res=3, bevel_res=1) for q in (-1, 1)]
        return Q
    for s in (-1, 1): P += [at(o, (s * 3.2, .1, 0), RZ(90 + s * 8)) for o in leaf_()]
    P += [C.tube('ot', [(-3.3, 0, 3.7 + d), (-2.2, 0, 4.7 + d), (0, 0, 5.25 + d), (2.2, 0, 4.7 + d), (3.3, 0, 3.7 + d)], radius=.03, mat=M['wir'], res=14, bevel_res=2) for d in (0, .42)] + [pipe(M, 'wir', [(x, 0, 3.7 + 1.55 * (1 - (abs(x) / 3.3) ** 1.7)), (x, 0, 4.12 + 1.55 * (1 - (abs(x) / 3.3) ** 1.7))], .013) for x in [-3.0 + .3 * k for k in range(21)] if abs(x) > .7]
    P += [at(C.lathe('rg', [(.62, -.02), (.68, -.02), (.68, .02), (.62, .02), (.62, -.02)], segs=40, mat=M['wir'], cap=False), (0, 0, 5.45), RX(90)), C.tube('W', [(-.40, 0, 5.75), (-.21, 0, 5.18), (0, 0, 5.62), (.21, 0, 5.18), (.40, 0, 5.75)], radius=.042, mat=M['wgd'], res=1, bevel_res=2, smooth_path=False)]
    for s, t in ((-1, 'WAYNE'), (1, 'MANOR')): P += [box(M, 'wir', (1.36, .06, .56), (s * 3.9, -.70, 2.62), .03, 2), box(M, 'wgd', (1.28, .02, .48), (s * 3.9, -.722, 2.62), .02, 1), box(M, 'wir', (1.24, .02, .44), (s * 3.9, -.728, 2.62), .02, 1), letters(M, 'wsign', t, .32, (s * 3.9, -.75, 2.51)), pipe(M, 'wir', [(s * 3.9 - .5, -.98, 3.02), (s * 3.9 + .5, -.98, 3.02)], .035), box(M, 'wlit', (.9, .03, .012), (s * 3.9, -.97, 2.985), 0, 1)] + [pipe(M, 'wir', [(s * 3.9 + k * .4, -.70, 3.0), (s * 3.9 + k * .4, -.98, 3.02)], .014) for k in (-1, 1)]
    return done(P, 'the gates of Wayne Manor', dir=(-.4, -1, .15))


def wy_wall():
    """6 m of the park wall: rough stone under a coped top, a pier at its left end; 2.6 high"""
    M, P = F.Lazy(), []; R = random.Random(31); P += rubble(M, 6.0, -.3, 2.3, 12) + [box(M, 'wdr', (6.0, .72, .1), (0, 0, 2.33), .03, 2)] + [at(box(M, 'wst', (.17, .56 + .1 * R.random(), .30 + .16 * (k % 2)), (0, 0, 0), .04, 1, uv=1.4), (-2.9 + .2 * k, 0, 2.50 + .06 * (k % 2)), RY(R.uniform(-6, 6))) for k in range(30)] + [ box(M, 'wst', (.8, .8, 3.2), (-3, 0, 1.2), .03, 1, uv=2.6), box(M, 'wdr', (1.0, 1.0, .16), (-3, 0, 2.86), .04, 2), C.loft('cc', [[(-3 + a * r, b * r, z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for r, z in ((.46, 2.94), (.1, 3.3), (0, 3.34))], M['wdr'], smooth=False)]
    return done(P, 'the park wall', dir=(-.5, -1, .3))


def wy_graves():
    """Thomas and Martha's graves under a yew's edge: two old headstones, kerbs, roses laid on each; faces -Y"""
    M, P = F.Lazy(), []; sys.path.insert(0, os.path.join(HERE, '..', 'interiors'))
    for s in (-1, 1):
        x = s * .85; a = .42; ring = [(-a, 0), (a, 0), (a, .95)] + [(a * math.cos(t), .95 + .22 * math.sin(t) + (.1 * math.sin(t) ** 6)) for t in [math.pi * k / 14 for k in range(1, 14)]] + [(-a, .95)]
        P += [C.loft('hs', [[(x + px * k, y, pz * (1 if k == 1 else .985)) for px, pz in ring] for y, k in ((.09, .97), (.07, 1), (-.07, 1), (-.09, .97))], M['wdr'], cap_start=True, cap_end=True, smooth=False, uv=.9), box(M, 'wdr', (1.04, .34, .16), (x, 0, .06), .03, 2)] + [box(M, 'wdr', (.09, 1.9, .16), (x + q * .5, -1.05, .05), .02, 1) for q in (-1, 1)] + [box(M, 'wdr', (1.09, .09, .16), (x, -2.0, .05), .02, 1)]
        try:
            import bpy
            for t, z, sz in ((('THOMAS WAYNE', 'MARTHA WAYNE')[s > 0], .84, .078), ('BELOVED ' + ('FATHER', 'MOTHER')[s > 0], .68, .046), ('"LOVE IS AS STRONG', .50, .036), ('AS DEATH"', .44, .036)):
                cu = bpy.data.curves.new('tx', 'FONT'); cu.body = t; cu.size = sz; cu.align_x = 'CENTER'; cu.extrude = .003; o = bpy.data.objects.new('tx', cu); bpy.context.collection.objects.link(o); bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); q = bpy.data.objects.new('txm', me); bpy.context.collection.objects.link(q); bpy.data.objects.remove(o); me.materials.clear(); me.materials.append(M['wir']); C.uv_box(q, 1.0); P.append(at(q, (x, -.092, z), RX(90)))
        except Exception as e: print('letters', e)
        R = random.Random(9 + s)
        for k in range(9):
            q = R.uniform(-.13, .13); e = -.52 + R.uniform(-.09, .09); z = .05 + .035 * (k % 3); b = Vector((x + q * .25, -.98, .05)); t = Vector((x + q, e, z)); d = (t - b).normalized()   # laid in a sheaf, stems together
            P += [C.tube('st', [tuple(b), tuple(b.lerp(t, .5) + Vector((q * .1, 0, .012))), tuple(t)], radius=.0045, mat=M['yew'], res=4, bevel_res=1), rose(M, tuple(t), d + Vector((0, 0, .55)), .042, R)] + clipped(M, lambda R, b=b, t=t: (tuple(b.lerp(t, R.uniform(.4, .92))), (R.uniform(-1, 1), R.uniform(-.2, .2), .8)), 7, k + 40, .045)
        P += [C.tube('rb', [(x + .05 * math.cos(a), -.93, .055 + .028 * math.sin(a)) for a in [TAU * i / 10 for i in range(10)]], radius=.009, mat=M['wdk' if 'wdk' in M.MAKE else 'wir'], res=2, bevel_res=2, closed=True)]
    return done(P, "Bruce's mother and father", dir=(-.35, -1, .45))


BUILDERS = {k: v for k, v in globals().items() if k.startswith('wy_') and callable(v) and k not in ('wy_pier',)}
if __name__ == '__main__':
    C.run(BUILDERS)
