"""Inside Wayne Manor (src/wayneIn.js furnishes it): dark walnut, old brass, burgundy and limestone. Fronts face -Y; metres; origin on the floor in the
middle (hanging pieces: their lowest point; wall pieces: their back at +Y).
    .tools/blender.sh -b -t 3 --python tools/interiors/wayne_in.py -- wm_fire wm_clock ...
"""
import re, os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import castle_in as I
from castle_in import C, F, Lz, E, at, box, turned, pipe, mesh, move, candle, flames, coals, flat, glow, surf, archivolt, RX, RY, RZ, TAU, Vector, Matrix, ROOT
F.Lazy.MAKE.update({
    'lampg': lambda: C.pbr('wm_lamp_green', color=(.012, .10, .045), rough=.12, rough_tex=False, normal_tex=False, coat=1.0),
    'wal': lambda: C.pbr('wm_walnut', asset='Wood051', tint=(.15, .070, .032), mix=.78, rough=.3, normal=.55, size=1024), 'walL': lambda: C.pbr('wm_walnut_light', asset='Wood049', tint=(.27, .14, .065), mix=.7, rough=.34, normal=.5, size=512),
    'lime': lambda: C.pbr('wm_limestone', asset='Travertine009', tint=(.62, .58, .50), mix=.7, rough=.68, normal=.6), 'limed': lambda: C.pbr('wm_limestone_dark', asset='Travertine009', tint=(.40, .37, .32), mix=.7, rough=.7, normal=.7),
    'whm': lambda: C.pbr('wm_white_marble', asset='Marble012', tint=(.78, .76, .72), mix=.45, rough=.2, normal=.2), 'blm': lambda: C.pbr('wm_black_marble', asset='Marble012', tint=(.03, .03, .035), mix=.8, rough=.15, normal=.2),
    'brs': lambda: C.pbr('wm_old_brass', asset='Metal049A', tint=(.66, .45, .19), rough=.32, metal=1., normal=.3, size=512), 'brz': lambda: C.pbr('wm_bronze', asset='Metal049A', tint=(.22, .145, .08), rough=.42, metal=.95, normal=.4, size=512),
    'slv': lambda: C.pbr('wm_silver', asset='Metal049A', tint=(.84, .84, .83), rough=.16, metal=1., normal=.12, size=512), 'burg': lambda: C.pbr('wm_burgundy', asset='Fabric048', tint=(.20, .018, .028), mix=.95, rough=.88, normal=.7, size=512),
    'navy': lambda: C.pbr('wm_navy', asset='Fabric048', tint=(.035, .05, .095), mix=.95, rough=.9, normal=.7, size=512), 'tweed': lambda: C.pbr('wm_tweed', asset='Fabric026', tint=(.22, .19, .14), mix=.9, rough=.95, normal=.8, size=512),
    'ivl': lambda: C.pbr('wm_ivory_linen', asset='Fabric026', tint=(.83, .80, .72), mix=.9, rough=.9, normal=.4, size=512), 'blkw': lambda: C.pbr('wm_black_wool', asset='Fabric026', tint=(.028, .029, .033), mix=.95, rough=.95, normal=.8, size=512),
    'gls': lambda: flat('wm_glass', (.80, .88, .90), .04, alpha=.16, ior=1.5), 'crys': lambda: flat('wm_crystal', (.90, .94, .97), .03, alpha=.5, ior=1.5), 'china': lambda: flat('wm_china', (.86, .85, .82), .16), 'chblu': lambda: flat('wm_china_blue', (.06, .12, .32), .18),
    'dial': lambda: flat('wm_dial', (.82, .77, .64), .35), 'ink': lambda: flat('wm_ink', (.018, .018, .02), .45), 'moon': lambda: flat('wm_night', (.03, .05, .14), .4), 'mir': lambda: flat('wm_mirror', (.75, .78, .80), .03, metal=1.), 'matg': lambda: flat('wm_mat', (.085, .095, .11), .86),
    'mate': lambda: flat('wm_mat_edge', (.34, .055, .05), .8), 'bk5': lambda: flat('wm_book5', (.23, .13, .05), .5), 'bulbw': lambda: glow('wm_lamp', (1., .86, .62), (1., .72, .38), 2.6), 'rose': lambda: flat('wm_rose', (.42, .02, .035), .6)})
Q = lambda s: random.Random(s)


# ------------------------------------------------------------------------------------------ parts
def panel(M, m, w, h, x, y, z, t=.03, st=.07):
    """a raised-and-fielded panel in its frame, its face at y (towards -Y); z = its bottom"""
    P = [box(M, m, (w, t, st), (x, y + t / 2, z + st / 2), .004, 1), box(M, m, (w, t, st), (x, y + t / 2, z + h - st / 2), .004, 1)] + [box(M, m, (st, t, h - 2 * st), (x + s * (w - st) / 2, y + t / 2, z + h / 2), .004, 1) for s in (-1, 1)]
    a, b, g = w / 2 - st, h / 2 - st, min(.045, w * .16); r = lambda k, yy: [(x - a + k, yy, z + h / 2 - b + k), (x + a - k, yy, z + h / 2 - b + k), (x + a - k, yy, z + h / 2 + b - k), (x - a + k, yy, z + h / 2 + b - k)]
    P.append(C.loft('fl', [r(0, y + t * .75), r(g * .25, y + t * .85), r(g, y + t * .32)], M[m], cap_end=True, smooth=False, uv=1.0)); return P


def cornice(M, m, w, d, z, h=.2, out=.09, y=0.0):
    """a moulded crown round the front and sides of a cabinet whose top is w x d"""
    pr = [(0, 0), (.02, .02), (.02, h * .22), (.045, h * .34), (.04, h * .5), (out * .75, h * .74), (out, h * .8), (out, h * .97), (out - .01, h)]
    return [C.loft('co', [[(-w / 2 - o, y - d / 2 - o, z + q), (w / 2 + o, y - d / 2 - o, z + q), (w / 2 + o, y + d / 2, z + q), (-w / 2 - o, y + d / 2, z + q)] for o, q in pr], M[m], cap_start=True, cap_end=True, smooth=False, uv=.8)]


def wleg(M, m, x, y, h, r=.045): return turned(M, m, [(0, 0), (r * .5, 0), (r * .62, h * .06), (r * .5, h * .12), (r * .95, h * .5), (r * 1.1, h * .7), (r * .7, h * .78), (r * 1.15, h * .84), (r * 1.15, h), (0, h)], (x, y, 0), None, 20)


def leaf(M, m, x, y, z, s, a=0):
    """an acanthus leaf standing up a wall (facing -Y), curled forward at its tip; a = its lean"""
    pts = [(0, 0), (.32, .12), (.42, .34), (.30, .5), (.36, .66), (.2, .84), (0, 1.0)]; rows = []
    for w, h in pts: rows.append([(k * w * .5, -(.10 + .10 * h + .20 * max(0, h - .6) ** 1.2 + .06 * (1 - abs(k))), h) for k in (-1, -.5, 0, .5, 1)])
    o = C.loft('lf', [[(px * s, py * s, pz * s) for px, py, pz in r] for r in rows], M[m], closed=False); C.solidify(o, .02 * s); return at(o, (x, y, z), RY(a))


def crest(M, x, y, z, s, m='limed', g='brs'):
    """the house's arms: a shield with a chevron between three towers, a swift over it, leaves round it"""
    sh = lambda k: [(-.5 * k, .52 * k), (0, .58 * k), (.5 * k, .52 * k), (.5 * k, .02), (.40 * k, -.28 * k), (.2 * k, -.5 * k), (0, -.62 * k), (-.2 * k, -.5 * k), (-.40 * k, -.28 * k), (-.5 * k, .02)]
    P = [C.loft('sh', [[(px, yy, pz) for px, pz in sh(k)] for k, yy in ((1.0, 0), (1.0, -.10), (.94, -.13), (.88, -.11))], M[m], cap_end=True, smooth=False), C.tube('rm', [(px, -.125, pz) for px, pz in sh(.95)], radius=.022, mat=M[g], res=2, bevel_res=2, closed=True, smooth_path=False)]
    for q in (-1, 1): P.append(at(box(M, g, (.52, .04, .11), (0, 0, 0), .012, 2), (q * .20, -.13, -.04), RY(q * 34)))
    for tx, tz in ((-.25, .27), (.25, .27), (0, -.33)):
        P += [box(M, g, (.13, .05, .15), (tx, -.125, tz), .008, 1), box(M, g, (.165, .06, .035), (tx, -.125, tz + .085), .006, 1)] + [box(M, g, (.035, .06, .04), (tx + k * .062, -.125, tz + .12), .004, 1) for k in (-1, 0, 1)] + [box(M, 'ink', (.035, .03, .07), (tx, -.142, tz - .035), .012, 2)]
    for q in (-1, 1):
        for k in range(6): u = .15 + k * .15; P.append(at(C.softbox('ft', (.075, .035, .22 * (1.05 - u * .6)), radius=.015, step=.03, mat=M[g]), (q * (.02 + .52 * u), -.10 - .04 * math.sin(u * 3), .74 + .16 * math.sin(u * 2.4)), RY(q * (12 + 34 * u))))
        for k in range(5): P.append(leaf(M, m, q * (.56 + .03 * k), .0, -.55 + .24 * k, .34, q * (28 - 8 * k)))
    P += [C.softbox('bd', (.12, .11, .26), radius=.05, step=.02, mat=M[g], loc=(0, -.11, .80)), at(turned(M, g, [(0, 0), (.045, .02), (.05, .06), (.03, .1), (0, .11)], (0, 0, 0), None, 14), (0, -.12, .92)), at(turned(M, g, [(.016, 0), (0, .06)], (0, 0, 0), None, 8), (0, -.16, .975), RX(80))]
    for o in P: C.apply_mods(o)
    P = [at(o, (0, 0, 0)) for o in P]
    for o in P: o.data.transform(Matrix.Diagonal((s, s, s, 1)))
    return move(P, (x, y, z))


def logs(M, y, z, s=1.0, seed=3):
    q = Q(seed); P = []
    for k, (x, yy, zz, r) in enumerate(((-.05, 0, .10, .085), (.05, .16, .10, .09), (0, .08, .25, .08))): P.append(at(turned(M, 'bark' if 'bark' in M.MAKE else 'wal', [(0, -.5 * s), (r * s * .92, -.5 * s), (r * s, -.46 * s), (r * s, .46 * s), (r * s * .92, .5 * s), (0, .5 * s)], (0, 0, 0), RY(90), 14), (x, y + yy * s, z + zz * s), RZ(q.uniform(-12, 12))))
    for sx in (-1, 1): P += [pipe(M, 'iron', [(sx * .34 * s, y - .22 * s, z), (sx * .34 * s, y - .22 * s, z + .36 * s)], .014), pipe(M, 'iron', [(sx * .34 * s, y - .22 * s, z + .05), (sx * .34 * s, y + .25 * s, z + .05)], .013), turned(M, 'brs', [(0, 0), (.03, .02), (.034, .05), (.02, .08), (0, .1)], (sx * .34 * s, y - .22 * s, z + .36 * s), None, 14)]
    return P + coals(M, 0, y + .05, z + .03, .30 * s, 46) + flames(M, -.12 * s, y + .06, z + .16, .62 * s, 7, seed) + flames(M, .14 * s, y + .08, z + .16, .68 * s, 7, seed + 2)


def firebox(M, w, h, d, y0, y1):
    """the black mouth of a fire: sides, back and top of brick"""
    a, b = w / 2, w / 2 * .82; return [mesh(M, 'soot', [[(-b, y1, 0), (b, y1, 0), (b, y1, h), (-b, y1, h)], [(-a, y0, 0), (-b, y1, 0), (-b, y1, h), (-a, y0, h)], [(b, y1, 0), (a, y0, 0), (a, y0, h), (b, y1, h)], [(-b, y1, h), (b, y1, h), (a, y0, h), (-a, y0, h)]], 1)]


def books(M, x0, x1, z, y, q, hmax=.30, d=.2):
    P, x = [], x0
    while x < x1 - .03:
        w = .02 + q.random() * .032; h = hmax * (.68 + q.random() * .30); m = q.choice(('bk1', 'bk2', 'bk3', 'bk4', 'bk5', 'bk3', 'bk5'))
        if x + w > x1: break
        if q.random() < .04: x += .06; continue
        P.append(box(M, m, (w - .002, d, h), (x + w / 2, y + d / 2 + q.random() * .012, z + h / 2), .003, 1))
        if w > .028: P += [box(M, 'brs', (w - .001, .003, .005), (x + w / 2, y - .0005, z + h * t), 0, 1) for t in (.18, .8)]
        x += w
    return P


# ------------------------------------------------------------------------------------------ the great hall
def wm_fire():
    """the great hall's fire: limestone, 3.8 m wide, columns, a carved frieze, and an oak overmantel with the house's arms, 4.5 m high. Back at y .62"""
    M, P = Lz(), []
    P += [box(M, 'blm', (3.8, 1.24, .07), (0, 0, .035), .015, 2), box(M, 'brs', (2.5, .03, .05), (0, -.42, .095), .008, 1)] + firebox(M, 2.0, 1.62, .8, -.1, .56)
    for s in (-1, 1):
        P += [box(M, 'lime', (.62, .62, 1.72), (s * 1.42, .31, .93), .015, 2, uv=.7), box(M, 'lime', (.44, .3, .2), (s * 1.42, -.12, .17), .02, 2), box(M, 'lime', (.46, .32, .16), (s * 1.42, -.12, 1.71), .025, 3), box(M, 'blm', (.12, .02, .9), (s * 1.10, -.008, .95), .004, 1)]
        for k in (-1, 1): P.append(turned(M, 'blm', [(0, .27), (.08, .27), (.085, .31), (.062, .36), (.064, .9), (.056, 1.5), (.08, 1.54), (.08, 1.6), (.062, 1.63), (0, 1.63)], (s * 1.42 + k * .115, -.14, 0), None, 22))
        P += [leaf(M, 'lime', s * 1.42 + k * .14, .0 - .15, 1.62, .2) for k in (-1, 0, 1)] + I.lion(M, 'limed', s * 1.42, -.3, 1.98, 1.25)
    P += [box(M, 'lime', (2.24, .56, .22), (0, .30, 1.73), .015, 2, uv=.7), box(M, 'lime', (3.5, .62, .34), (0, .27, 1.99), .02, 2, uv=.7), box(M, 'lime', (3.7, .82, .07), (0, .21, 2.195), .02, 3), box(M, 'lime', (3.8, .92, .06), (0, .16, 2.26), .02, 3)]
    for k in range(-5, 6):
        x = k * .235; P += [C.tube('sw', [(x - .1, -.045, 1.92), (x - .05, -.075, 2.02), (x, -.06, 2.07), (x + .05, -.075, 2.02), (x + .1, -.045, 1.92)], radius=.016, mat=M['lime'], res=4, bevel_res=2), turned(M, 'lime', [(0, 0), (.04, .005), (.03, .025), (.018, .02), (0, .035)], (x, -.035, 1.98), RX(90), 14)]
    for k in range(26): P.append(box(M, 'lime', (.075, .06, .06), (-1.78 + k * .1424, -.17, 2.14), .004, 1))
    P += logs(M, .2, .07, 1.35)
    # the oak above
    P += [box(M, 'wal', (3.3, .2, 2.1), (0, .52, 3.32), .008, 1)] + panel(M, 'wal', .72, 1.72, -1.2, .37, 2.42, .05, .08) + panel(M, 'wal', .72, 1.72, 1.2, .37, 2.42, .05, .08) + panel(M, 'wal', 1.5, 1.72, 0, .37, 2.42, .05, .08)
    for x in (-1.6, -.8, .8, 1.6): P += [turned(M, 'wal', [(0, 2.30), (.07, 2.30), (.07, 2.4), (.045, 2.46), (.06, 2.62), (.045, 3.0), (.04, 3.9), (.06, 3.97), (.07, 4.05), (.07, 4.14), (0, 4.14)], (x, .32, 0), None, 20)] + [leaf(M, 'wal', x, .36, 3.93, .2)]
    P += cornice(M, 'wal', 3.36, .36, 4.14, .3, .14, .44) + crest(M, 0, .36, 3.22, .72, 'wal', 'brs')
    for s in (-1, 1): P += [turned(M, 'brs', [(0, 0), (.09, 0), (.08, .02), (.03, .05), (.025, .2), (.05, .26), (.02, .3), (.02, .42), (.045, .45), (0, .46)], (s * 1.62, .02, 2.29), None, 20)] + candle(M, s * 1.62, .02, 2.74, .22, .02)
    P += [turned(M, 'chblu', [(0, 0), (.07, 0), (.075, .02), (.14, .14), (.15, .24), (.08, .36), (.055, .40), (.075, .46), (0, .44)], (s * 1.05, .0, 2.29), None, 28) for s in (-1, 1)] + [turned(M, 'brs', [(.012, 0), (.012, .8), (.02, .81), (.02, .86), (0, .88)], (1.62 + .05 * k, -.3, .08), None, 10) for k in (-1, 0, 1)] + [box(M, 'brz', (.22, .14, .05), (1.62, -.3, .10), .01, 2)]
    return E(P, 'the great fire of the hall', dir=(-.4, -1, .1))


def wm_table():
    """a round hall table 1.75 m across on a carved pillar and four claw feet"""
    M, P = Lz(), []
    P += [turned(M, 'wal', [(0, .73), (.80, .73), (.84, .745), (.875, .765), (.87, .79), (.85, .80), (0, .80)], (0, 0, 0), None, 72), turned(M, 'wal', [(0, .64), (.74, .64), (.76, .66), (.76, .73), (0, .73)], (0, 0, 0), None, 64), turned(M, 'brs', [(.70, .8005), (.712, .8015), (.724, .8005)], (0, 0, 0), None, 64), turned(M, 'walL', [(0, .8006), (.69, .8008), (.69, .8003)], (0, 0, 0), None, 64)]
    P += [turned(M, 'wal', [(0, .14), (.17, .14), (.19, .2), (.12, .26), (.16, .34), (.18, .42), (.12, .5), (.10, .56), (.2, .62), (.24, .65), (0, .65)], (0, 0, 0), None, 36)] + [at(leaf(M, 'wal', 0, -.02, 0, .24), (0, 0, 0), Matrix.Rotation(TAU * k / 8, 4, 'Z') @ Matrix.Translation((0, -.10, .30))) for k in range(8)]
    for k in range(4):
        a = TAU * k / 4 + TAU / 8; c, s = math.cos(a), math.sin(a); P.append(C.tube('ft', [(.1 * c, .1 * s, .22), (.3 * c, .3 * s, .2), (.48 * c, .48 * s, .09), (.60 * c, .60 * s, .05)], radius=.05, mat=M['wal'], res=6, bevel_res=4))
        P += [at(C.softbox('cl', (.13, .1, .09), radius=.035, step=.02, mat=M['brs']), (.62 * c, .62 * s, .046), RZ(math.degrees(a)))] + [C.tube('tw', [(.64 * c - s * q, .64 * s + c * q, .07), (.70 * c - s * q, .70 * s + c * q, .05), (.715 * c - s * q, .715 * s + c * q, .01)], radius=.013, mat=M['brs'], res=3, bevel_res=2) for q in (-.035, 0, .035)]
    for k in range(24): a = TAU * k / 24; P.append(turned(M, 'brs', [(0, 0), (.01, 0), (0, .008)], (.76 * math.cos(a), .76 * math.sin(a), .69), RZ(math.degrees(a)) @ RY(90), 8))
    return E(P, 'a round hall table on claw feet')


def wm_armour():
    """a family harness on its stand, a halberd in its fist"""
    keep = F.Lazy.MAKE['dst']; F.Lazy.MAKE['dst'] = lambda: C.pbr('wm_harness_steel', asset='Metal049A', tint=(.44, .46, .49), rough=.27, metal=1., normal=.3, size=512); r = I.stand('iron')(); F.Lazy.MAKE['dst'] = keep
    M = Lz(); P = list(r[0]); x, y = .36, -.16
    P += [turned(M, 'wal', [(0, .06), (.016, .06), (.016, 2.05), (0, 2.05)], (x, y, 0), None, 12), turned(M, 'slv', [(.02, 1.95), (.022, 2.1), (.012, 2.14), (.014, 2.2), (0, 2.52)], (x, y, 0), None, 8), box(M, 'blkw', (.5, .4, .004), (0, 0, .115), 0, 1)]
    ax = [(0, -.10), (.10, -.14), (.24, -.22), (.27, -.02), (.24, .18), (.10, .08), (0, .06)]; P.append(C.loft('ax', [[(x + a, y - t, 2.03 + b) for a, b in ax] for t in (-.006, .006)], M['slv'], cap_start=True, cap_end=True, smooth=False)); bk = [(0, .05), (-.08, .03), (-.2, -.06), (-.09, -.05), (0, -.07)]; P.append(C.loft('bk', [[(x + a, y - t, 2.03 + b) for a, b in bk] for t in (-.006, .006)], M['slv'], cap_start=True, cap_end=True, smooth=False))
    for k in range(18): a = TAU * k / 18; P.append(C.tube('ts', [(x + .02 * math.cos(a), y + .02 * math.sin(a), 1.93), (x + .035 * math.cos(a), y + .035 * math.sin(a), 1.86), (x + .03 * math.cos(a), y + .03 * math.sin(a), 1.77)], radius=.005, mat=M['burg'], res=2, bevel_res=1))
    return E(P, 'the family harness', dir=(-.4, -1, .1))


def wm_clockcase():
    """a glazed cabinet of curiosities, .9 wide, 2.3 high. Back at y .28"""
    M, P = Lz(), []; q = Q(4)
    P += [box(M, 'wal', (.9, .56, .62), (0, 0, .39), .008, 1), box(M, 'wal', (.96, .6, .08), (0, 0, .04), .015, 2), box(M, 'wal', (.96, .6, .045), (0, 0, .72), .012, 2), box(M, 'burg', (.82, .012, 1.34), (0, .262, 1.42), 0, 1), box(M, 'wal', (.9, .02, 1.36), (0, .275, 1.42), .002, 1), box(M, 'wal', (.9, .56, .05), (0, 0, 2.11), .006, 1)]
    for s in (-1, 1): P += panel(M, 'wal', .40, .54, s * .21, -.31, .10, .035, .05) + [turned(M, 'brs', [(0, 0), (.013, 0), (.01, .02), (0, .024)], (s * .035, -.31, .38), RX(90), 12)] + [box(M, 'wal', (.045, .045, 1.36), (s * .427, y, 1.42), .005, 1) for y in (-.255, .255)] + [box(M, 'gls', (.008, .46, 1.32), (s * .43, 0, 1.42), 0, 1), box(M, 'gls', (.39, .006, 1.28), (s * .2, -.262, 1.42), 0, 1), box(M, 'wal', (.03, .03, 1.34), (s * .017, -.265, 1.42), .004, 1)]
    P += cornice(M, 'wal', .9, .56, 2.13, .16, .06) + [box(M, 'brs', (.5, .02, .02), (0, -.2, 2.075), .003, 1), box(M, 'bulbw', (.46, .012, .006), (0, -.2, 2.062), 0, 1)]
    for z in (1.16, 1.60): P.append(box(M, 'gls', (.80, .44, .012), (0, .01, z), .001, 1))
    P += [turned(M, 'chblu', [(0, 0), (.04, 0), (.085, .1), (.09, .16), (.04, .25), (.03, .28), (.045, .31), (0, .30)], (-.24, 0, 1.606), None, 28), turned(M, 'china', [(0, 0), (.05, 0), (.045, .02), (.12, .09), (.125, .1), (.1, .085), (0, .03)], (.0, 0, 1.606), None, 32), turned(M, 'brs', [(0, 0), (.05, 0), (.045, .015), (.012, .03), (.012, .12), (.05, .16), (.06, .22), (.055, .22), (.045, .165), (0, .13)], (.25, .02, 1.606), None, 28)]
    P += [turned(M, 'wal', [(0, 0), (.07, 0), (.06, .02), (.015, .04), (.012, .1), (0, .1)], (-.22, 0, 1.166), None, 20), turned(M, 'chblu', [(0, -.075), (.04, -.064), (.066, -.036), (.075, 0), (.066, .036), (.04, .064), (0, .075)], (-.22, 0, 1.34), RX(23), 24), at(C.lathe('rg', [(.088, -.006), (.096, -.006), (.096, .006), (.088, .006), (.088, -.006)], segs=36, mat=M['brs'], cap=False), (-.22, 0, 1.34), RY(66)), box(M, 'burg', (.26, .2, .05), (.17, 0, 1.19), .012, 2)]
    for k in range(26): a = TAU * k / 26; P.append(turned(M, 'china', [(0, -.006), (.0055, -.002), (.0055, .002), (0, .006)], (.17 + .085 * math.cos(a), .055 * math.sin(a), 1.221), None, 8))       # her pearls
    P += [box(M, 'bk1', (.24, .17, .04), (-.2, 0, .765), .004, 1), box(M, 'bk4', (.2, .15, .035), (-.19, .01, .803), .004, 1), turned(M, 'slv', [(0, 0), (.06, 0), (.05, .02), (.02, .05), (.05, .1), (.075, .2), (.07, .2), (.045, .11), (0, .08)], (.2, 0, .745), None, 28)] + [at(o, (.0, .05, .98), RY(90)) for o in I.sword(M, .34, .08, .09, 'brs')]
    return E(P, 'a cabinet of curiosities', dir=(-.45, -1, .2))


def wm_torch():
    """a standing candelabrum, 1.95 m: a bronze stem on three lion feet, seven lights"""
    M, P = Lz(), []
    for k in range(3): a = TAU * k / 3 - TAU / 4; c, s = math.cos(a), math.sin(a); P += [C.tube('l', [(.05 * c, .05 * s, .26), (.13 * c, .13 * s, .22), (.17 * c, .17 * s, .1), (.215 * c, .215 * s, .045)], radius=.022, mat=M['brz'], res=6, bevel_res=3), at(C.softbox('p', (.075, .055, .05), radius=.02, step=.015, mat=M['brz']), (.215 * c, .215 * s, .026), RZ(math.degrees(a)))]
    P += [turned(M, 'brz', [(0, .2), (.055, .2), (.075, .26), (.04, .32), (.035, .4), (.055, .46), (.028, .52), (.022, .95), (.04, 1.0), (.022, 1.05), (.02, 1.42), (.05, 1.47), (.06, 1.52), (.03, 1.56), (.02, 1.72), (.045, 1.74), (0, 1.75)], (0, 0, 0), None, 24)] + [at(leaf(M, 'brz', 0, 0, 0, .13), (0, 0, 0), Matrix.Rotation(TAU * k / 6, 4, 'Z') @ Matrix.Translation((0, -.018, .5))) for k in range(6)] + candle(M, 0, 0, 1.745, .16, .015)
    for k in range(6):
        a = TAU * k / 6; c, s = math.cos(a), math.sin(a); P += [C.tube('ar', [(.02 * c, .02 * s, 1.5), (.11 * c, .11 * s, 1.44), (.20 * c, .20 * s, 1.5), (.21 * c, .21 * s, 1.6)], radius=.0095, mat=M['brz'], res=6, bevel_res=2), turned(M, 'brz', [(0, 0), (.02, .01), (.04, .022), (.042, .028), (.018, .024), (.018, .05), (0, .05)], (.21 * c, .21 * s, 1.59), None, 16)] + candle(M, .21 * c, .21 * s, 1.635, .15, .014)
    return E(P, 'a standing candelabrum')


def _arms(M, P, m, n, r, z, rise_, th, a0=0, cup=.05, cl=.15, crystal=False):
    for k in range(n):
        a = TAU * k / n + a0; c, s = math.cos(a), math.sin(a); P.append(C.tube('ar', [(.06 * c, .06 * s, z), (r * .35 * c, r * .35 * s, z - .16 * r), (r * .75 * c, r * .75 * s, z - .13 * r), (r * c, r * s, z + rise_ * .35), (r * c, r * s, z + rise_)], radius=th, mat=M[m], res=7, bevel_res=2)); P.append(turned(M, m, [(0, 0), (cup * .5, .008), (cup, .024), (cup * 1.04, .032), (cup * .42, .028), (cup * .42, .065), (0, .065)], (r * c, r * s, z + rise_), None, 14)); P += candle(M, r * c, r * s, z + rise_ + .06, cl, .0135)
        P.append(C.tube('sc', [(r * .42 * c, r * .42 * s, z - .16 * r), (r * .5 * c, r * .5 * s, z - .02 * r), (r * .36 * c, r * .36 * s, z + .02 * r), (r * .33 * c, r * .33 * s, z - .08 * r)], radius=th * .62, mat=M[m], res=5, bevel_res=2))
        if crystal:
            for u in (0, .33, .67): b = a + TAU / n * u; q = r * (1 - .10 * math.sin(math.pi * u)); P.append(turned(M, 'crys', [(0, 0), (.011, .02), (.007, .06), (0, .068)], (q * math.cos(b), q * math.sin(b), z + rise_ - .075 - .06 * math.sin(math.pi * u)), None, 6))
            P.append(C.tube('sw', [(r * math.cos(a + TAU / n * u), r * math.sin(a + TAU / n * u), z + rise_ + .01 - .09 * math.sin(math.pi * u)) for u in (0, .25, .5, .75, 1)], radius=.0055, mat=M['crys'], res=3, bevel_res=1))


def links(M, m, z0, z1, r=.03):
    n = int((z1 - z0) / (r * 2.1)); return [at(C.lathe('ln', [(r * .78, -r * .18), (r * 1.12, 0), (r * .78, r * .18)], segs=12, mat=M[m], cap=False), (0, 0, z0 + (z1 - z0) * (k + .5) / n), RZ(90 * (k % 2)) @ RX(90)) for k in range(n)]


def wm_chand():
    """the hall's chandelier: bronze, two tiers of twelve and eight candles, 2.4 m across; hangs from z 2.6"""
    M, P = Lz(), []
    P += [turned(M, 'brz', [(0, 0), (.02, .02), (.05, .06), (.03, .1), (.10, .16), (.15, .25), (.12, .34), (.06, .4), (.05, .7), (.09, .78), (.11, .86), (.06, .94), (.035, 1.0), (.03, 1.22), (.06, 1.28), (.03, 1.36), (0, 1.4)], (0, 0, 0), None, 32), turned(M, 'brs', [(.155, .23), (.17, .25), (.155, .27)], (0, 0, 0), None, 32), turned(M, 'brz', [(0, 2.52), (.05, 2.5), (.10, 2.56), (.11, 2.6), (0, 2.6)], (0, 0, 0), None, 24)] + links(M, 'brz', 1.4, 2.52, .036)
    _arms(M, P, 'brz', 12, 1.2, .36, .26, .017, 0, .062, .17); _arms(M, P, 'brz', 8, .70, .92, .2, .014, .2, .054, .15)
    P += [at(leaf(M, 'brs', 0, 0, 0, .2), (0, 0, 0), Matrix.Rotation(TAU * k / 8, 4, 'Z') @ Matrix.Translation((0, -.05, .1))) for k in range(8)]
    return E(P, "the hall's chandelier", dir=(-.4, -1, -.1))


def wm_chand_s():
    """a brass and crystal chandelier, eight lights and four, 1.3 m across; hangs from z 2.3"""
    M, P = Lz(), []
    P += [turned(M, 'brs', [(0, .10), (.03, .12), (.07, .17), (.09, .23), (.05, .3), (.035, .34), (.03, .58), (.06, .62), (.075, .68), (.04, .74), (.02, .8), (.02, .92), (0, .94)], (0, 0, 0), None, 28), turned(M, 'crys', [(0, 0), (.03, .02), (.042, .055), (.03, .09), (0, .11)], (0, 0, 0), None, 10), turned(M, 'brs', [(0, 2.24), (.04, 2.22), (.08, 2.27), (.085, 2.3), (0, 2.3)], (0, 0, 0), None, 24)] + links(M, 'brs', .94, 2.23, .026)
    _arms(M, P, 'brs', 8, .62, .30, .17, .0095, 0, .042, .12, True); _arms(M, P, 'brs', 4, .33, .66, .13, .008, .39, .036, .10, True)
    for r, z, n in ((.2, .22, 16), (.13, .60, 12)):
        for k in range(n): a = TAU * k / n; P.append(turned(M, 'crys', [(0, 0), (.012, .025), (.008, .085), (0, .095)], (r * math.cos(a), r * math.sin(a), z - .09), None, 6))
        P.append(at(C.lathe('r', [(r - .006, -.005), (r + .006, -.005), (r + .006, .005), (r - .006, .005), (r - .006, -.005)], segs=36, mat=M['brs'], cap=False), (0, 0, z)))
    return E(P, 'a crystal chandelier', dir=(-.4, -1, -.1))


def wm_light():
    """a six-sided hall lantern of brass and glass; hangs from z 1.25"""
    M, P = Lz(), []; p6 = lambda r, z, o=0: [(r * math.cos(TAU * k / 6 + o), r * math.sin(TAU * k / 6 + o), z) for k in range(6)]; hx = lambda pr, m, ce=True: C.loft('hx', [p6(r, z) for r, z in pr], M[m], cap_start=True, cap_end=ce, smooth=False)
    P += [hx([(.02, .03), (.10, .05), (.15, .07), (.155, .09), (.14, .10)], 'brs'), hx([(.17, .52), (.195, .535), (.195, .555), (.15, .60), (.06, .68), (.03, .72)], 'brs'), turned(M, 'brs', [(0, 0), (.014, .008), (.012, .03), (.02, .04), (0, .045)], (0, 0, 0), None, 14)]
    a, b = p6(.142, .10), p6(.172, .525)
    for k in range(6): P += [pipe(M, 'brs', [a[k], b[k]], .008)]
    P.append(C.loft('gl', [p6(.137, .10), p6(.167, .525)], M['gls'], smooth=False))
    for k in range(3): t = TAU * k / 3; P += [C.tube('ar', [(0, 0, .17), (.05 * math.cos(t), .05 * math.sin(t), .15), (.065 * math.cos(t), .065 * math.sin(t), .2)], radius=.005, mat=M['brs'], res=4, bevel_res=2)] + candle(M, .065 * math.cos(t), .065 * math.sin(t), .2, .1, .011)
    P += [pipe(M, 'brs', [(0, 0, .10), (0, 0, .17)], .008), turned(M, 'brs', [(0, 1.2), (.03, 1.19), (.065, 1.225), (.07, 1.25), (0, 1.25)], (0, 0, 0), None, 20)] + links(M, 'brs', .72, 1.2, .022)
    return E(P, 'a hall lantern', dir=(-.4, -1, .05))


def wm_lamp_b():
    """the light over the billiard table: a brass bar with three deep green glass shades, 2.4 long along Y; hangs from z 1.9"""
    M, P = Lz(), []; P += [pipe(M, 'brs', [(0, -.95, .52), (0, .95, .52)], .018)] + [turned(M, 'brs', [(0, 0), (.035, .02), (.04, .05), (.02, .08), (0, .09)], (0, s * .94, .52), RX(-90 * s), 16) for s in (-1, 1)]
    for y in (-.82, 0, .82):
        P += [turned(M, 'lampg', [(.26, .02), (.262, .035), (.21, .12), (.12, .21), (.06, .25), (.055, .245), (.115, .20), (.2, .11), (.25, .02)], (0, y, 0), None, 36), turned(M, 'brs', [(.258, .012), (.27, .02), (.258, .036)], (0, y, 0), None, 36), turned(M, 'brs', [(0, .24), (.065, .24), (.06, .29), (.03, .32), (.022, .5), (.03, .53), (0, .55)], (0, y, 0), None, 20), turned(M, 'bulbw', [(0, .06), (.03, .07), (.045, .11), (.03, .16), (.018, .2)], (0, y, 0), None, 16)]
    for s in (-1, 1): P += move(links(M, 'brs', .54, 1.86, .02), (0, s * .55, 0)) + [turned(M, 'brs', [(0, 1.84), (.03, 1.84), (.06, 1.875), (.065, 1.9), (0, 1.9)], (0, s * .55, 0), None, 20)]
    return E(P, 'the billiard light', dir=(-.9, -.6, .05))


# ------------------------------------------------------------------------------------------ the study
def wm_clock():
    """the grandfather clock that is a door: 1.1 wide, 2.65 high, a moon dial, brass weights and a pendulum behind glass; the hands at 10:47, the hour he lost them. Back at y .36"""
    M, P = Lz(), []
    P += [box(M, 'wal', (1.1, .72, .10), (0, 0, .05), .02, 2), box(M, 'wal', (1.0, .64, .52), (0, .02, .36), .01, 1)] + panel(M, 'wal', .86, .44, 0, -.335, .14, .04, .06) + cornice(M, 'wal', .98, .62, .62, .08, .03, .02)
    P += [box(M, 'wal', (.80, .02, 1.02), (0, .30, 1.21), 0, 1), box(M, 'ink', (.62, .01, .98), (0, .285, 1.21), 0, 1)] + [box(M, 'wal', (.12, .5, 1.02), (s * .34, .05, 1.21), .008, 1) for s in (-1, 1)] + [turned(M, 'wal', [(0, .70), (.042, .70), (.042, .75), (.028, .79), (.03, 1.3), (.026, 1.62), (.042, 1.66), (.042, 1.71), (0, 1.71)], (s * .37, -.235, 0), None, 20) for s in (-1, 1)]
    P += [box(M, 'wal', (.56, .03, .05), (0, -.2, z), .006, 1) for z in (.725, 1.695)] + [box(M, 'wal', (.04, .03, .96), (s * .262, -.2, 1.21), .005, 1) for s in (-1, 1)] + [box(M, 'gls', (.49, .006, .93), (0, -.2, 1.21), 0, 1)]
    P += [pipe(M, 'brs', [(0, .05, 1.7), (0, .05, .95)], .006), at(C.lathe('bob', [(0, -.018), (.07, -.012), (.10, 0), (.07, .012), (0, .018)], segs=36, mat=M['brs']), (0, .05, .92), RX(90))]
    for x, z in ((-.15, 1.16), (0, 1.3), (.15, 1.02)): P += [turned(M, 'brs', [(0, 0), (.032, .01), (.036, .02), (.036, .22), (.03, .235), (0, .25)], (x, .13, z), None, 20), pipe(M, 'brs', [(x, .13, z + .24), (x, .13, 1.7)], .0025)]
    # the hood: pillars, the arched dial, a broken pediment
    P += cornice(M, 'wal', .86, .56, 1.72, .08, .06, .06) + [box(M, 'wal', (.96, .58, .72), (0, .05, 2.16), .008, 1)]
    for s in (-1, 1): P += [turned(M, 'wal', [(0, 1.81), (.036, 1.81), (.036, 1.85), (.024, 1.88), (.022, 2.36), (.036, 2.40), (.036, 2.44), (0, 2.44)], (s * .42, -.285, 0), None, 18), turned(M, 'brs', [(.038, 1.815), (.041, 1.83), (.038, 1.845)], (s * .42, -.285, 0), None, 18), turned(M, 'brs', [(.038, 2.405), (.041, 2.42), (.038, 2.435)], (s * .42, -.285, 0), None, 18)]
    dy = -.245; P += [box(M, 'brs', (.62, .012, .60), (0, dy, 2.12), .004, 1), at(C.lathe('df', [(0, 0), (.262, 0), (.262, .006), (0, .006)], segs=60, mat=M['dial']), (0, dy - .006, 2.10), RX(90)), at(C.lathe('dr', [(.262, 0), (.285, 0), (.28, .012), (.262, .01)], segs=60, mat=M['brs'], cap=False), (0, dy - .006, 2.10), RX(90)), at(C.lathe('mn', [(0, 0), (.095, 0), (.095, .004), (0, .004)], segs=40, mat=M['moon']), (0, dy - .012, 2.21), RX(90)), at(C.lathe('mo', [(0, 0), (.032, 0), (.028, .006), (0, .008)], segs=24, mat=M['dial']), (.028, dy - .016, 2.225), RX(90))] + [turned(M, 'brs', [(0, 0), (.005, 0), (0, .003)], (x, dy - .016, 2.21 + z), RX(90), 6) for x, z in ((-.05, .03), (-.03, -.03), (-.062, -.005), (.0, .06), (.06, -.035))]
    for k in range(60):
        a = TAU * k / 60; r0, r1, w = (.176, .222, .013) if k % 5 == 0 else (.236, .246, .0025); P.append(at(box(M, 'ink', (w, .002, r1 - r0), (0, 0, (r0 + r1) / 2), 0, 1), (0, dy - .0135, 2.10), RY(math.degrees(a))))
    for ang, L, w in ((30 * (10 + 47 / 60), .145, .012), (6 * 47, .212, .008)): P += [at(C.loft('hd', [[(-w * .5, 0, -.03), (w * .5, 0, -.03)], [(-w * .5, 0, L * .55), (w * .5, 0, L * .55)], [(-w * 1.6, 0, L * .72), (w * 1.6, 0, L * .72)], [(-.0008, 0, L), (.0008, 0, L)]], M['ink'], closed=False, smooth=False), (0, dy - .02, 2.10), RY(ang))]
    P[-1:] = P[-1:]; [C.solidify(o, .003) for o in P[-2:]]
    P += [turned(M, 'brs', [(0, 0), (.014, 0), (.01, .008), (0, .01)], (0, dy - .02, 2.10), RX(90), 14), box(M, 'gls', (.62, .005, .60), (0, -.272, 2.12), 0, 1)] + [box(M, 'wal', (.68, .03, .035), (0, -.27, z), .006, 1) for z in (1.815, 2.43)] + [box(M, 'wal', (.035, .03, .62), (s * .325, -.27, 2.12), .006, 1) for s in (-1, 1)]
    P += cornice(M, 'wal', .96, .58, 2.46, .08, .05, .05)
    for s in (-1, 1): P += [C.tube('pd', [(s * .5, -.24, 2.545), (s * .36, -.24, 2.57), (s * .2, -.24, 2.66), (s * .10, -.24, 2.70), (s * .085, -.24, 2.655)], radius=.024, mat=M['wal'], res=8, bevel_res=3), turned(M, 'brs', [(0, 0), (.018, 0), (.012, .01), (0, .014)], (s * .095, -.262, 2.672), RX(90), 14), C.loft('pf', [[(s * x, y, z0), (s * x, y, z1)] for y in (-.24,) for x, z0, z1 in ((.5, 2.53, 2.545), (.36, 2.53, 2.57), (.2, 2.53, 2.65), (.1, 2.53, 2.69))], M['wal'], closed=False)]; C.solidify(P[-1], .02)
    P += [turned(M, 'wal', [(0, 2.53), (.035, 2.53), (.03, 2.57), (.05, 2.6), (.02, 2.65), (0, 2.65)], (0, -.23, 0), None, 18), turned(M, 'brs', [(0, 0), (.02, .01), (.03, .04), (.015, .075), (.02, .085), (0, .14)], (0, -.23, 2.645), None, 18)]
    return E(P, 'the grandfather clock', dir=(-.45, -1, .1))


def wm_shakes():
    """the marble bust of Shakespeare on the study desk, .56 high: the high forehead, long side hair, moustache and beard, a plain wide collar; a brass seam at the neck where it opens"""
    import bpy
    M, P = Lz(), []; R = random.Random(1616); had = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'assets', 'models', 'characters', 'wm_alfred.glb')); new = [o for o in bpy.data.objects if o not in had]
    for o in new: print('part', o.name, o.type, len(o.data.vertices) if o.type == 'MESH' else '')
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); bodies = [o for o in new if o.type == 'MESH' and not re.search('hair|brow|lash|eye|teeth|tongue|cloth|shoe|suit|shirt|jacket|tie|glass|trouser|coat|moust|beard', (o.name + ' ' + ' '.join(m.name for m in o.data.materials if m)).lower())]
    src = max(bodies, key=lambda o: max((o.matrix_world @ v.co).z for v in o.data.vertices) * 10 + len(o.data.vertices) / 1e5); mw = src.matrix_world.copy(); pts = [mw @ v.co for v in src.data.vertices]; top = max(p.z for p in pts)
    faces = [tuple(f.vertices) for f in src.data.polygons if min(pts[i].z for i in f.vertices) > top - .315]; keep = sorted({i for f in faces for i in f}); ix = {v: k for k, v in enumerate(keep)}; S = 1.24
    hd = [pts[i] for i in keep if pts[i].z > top - .2]; cx = sum(p.x for p in hd) / len(hd); cy = (min(p.y for p in hd) + max(p.y for p in hd)) / 2; T = .555; L_ = lambda p: ((p.x - cx) * S, (p.y - cy) * S, T - (top - p.z) * S)
    o = C.mesh_obj('head', [L_(pts[i]) for i in keep], [tuple(ix[i] for i in f) for f in faces], M['whm']); C.weld(o, 1e-5) if hasattr(C, 'weld') else None; [setattr(f, 'use_smooth', True) for f in o.data.polygons]; C.uv_box(o, 3.0); P.append(o)
    for q in new: bpy.data.objects.remove(q)
    # the face's own surface, felt from the front and from the side, so nothing floats off it (2026-12-24)
    from mathutils.bvhtree import BVHTree
    vs = [v.co.copy() for v in o.data.vertices]; tree = BVHTree.FromPolygons(vs, [tuple(f.vertices) for f in o.data.polygons])
    def yf(x, z): h = tree.ray_cast(Vector((x, -.5, z)), Vector((0, 1, 0))); return h[0].y if h[0] else -.09
    def rad(a, z): d = Vector((math.sin(a), -math.cos(a), 0)); h = tree.ray_cast(Vector((0, 0, z)) + d * .4, -d); return (h[0].xy.length if h[0] else .085)
    prof = [(T - .13 - .002 * k, yf(0, T - .13 - .002 * k)) for k in range(80)]; nose = min((q for q in prof if q[0] > T - .215), key=lambda q: q[1]); sub = max((q for q in prof if nose[0] - .034 < q[0] < nose[0] - .006), key=lambda q: q[1]); m0 = sub[0] - .003; mouth = sub[0] - .021; print('nose', nose, 'lip', sub)
    from collections import Counter
    ec = Counter(tuple(sorted(k)) for f in o.data.polygons for k in f.edge_keys); rim = {i for k, n in ec.items() if n == 1 for i in k}; eyes = [vs[i] for i in rim if vs[i].z > nose[0] + .012 and vs[i].y < -.02 and abs(vs[i].x) > .010]
    for q in (-1, 1):                                                                        # the eyes: carved blank, as in marble
        e = [v for v in eyes if v.x * q > 0]; print('eye', q, len(e))
        if e:
            x0, x1 = min(v.x for v in e), max(v.x for v in e); c = Vector(((x0 + x1) / 2, min(v.y for v in e), sum(v.z for v in e) / len(e))); r = max(.0155, (x1 - x0) * .56)
            P.append(at(turned(M, 'whm', [(r * math.sin(math.pi * k / 16), -r * math.cos(math.pi * k / 16)) for k in range(17)], (0, 0, 0), None, 28), (c.x, c.y + r * .97, c.z)))
    def lock(pts, r, tp=None): P.append(C.tube('lk', pts, radius=r, mat=M['whm'], res=6, bevel_res=2, taper=tp or [.35, .9, 1., .9, .6, .1][:len(pts)]))
    def hair(a, t, zt, zb, ph): z = zt + (zb - zt) * t; w = .024 * math.sin(6.4 * t + ph) * (.25 + t); return rad(a, max(z, T - .20)) + .005 + .022 * math.sin(math.pi * min(1, t * .62)), a + w, z
    G_ = [[hair(math.radians(76 + 208 * i / 47), j / 9, T - .088 + .030 * math.sin(abs(math.radians(76 + 208 * i / 47)) - 1.3) if i < 24 else T - .088 + .030 * math.sin(math.tau - math.radians(76 + 208 * i / 47) - 1.3), T - .274, 0.) for j in range(10)] for i in range(48)]
    P.append(C.loft('hb', [[((r_ - (.020 if j in (0, 9) else .003)) * math.sin(a), -(r_ - (.020 if j in (0, 9) else .003)) * math.cos(a), z) for j, (r_, a, z) in enumerate(c)] for c in G_], M['whm'], closed=False, uv=3.))      # the mass of it under the locks
    for q in (-1, 1):                                                                        # his hair: none over the brow, two layers of long waved locks from the temples round the back, curling under at the collar
        for ly, (n, r) in enumerate(((40, .0110), (52, .0076))):
            for k in range(n):
                a = q * math.radians(74 + 106 * (k + R.uniform(-.25, .25)) / (n - 1)); zt = T - .075 + .030 * math.sin(abs(a) - 1.3) - R.uniform(0, .02) - .012 * ly; zb = T - .272 - R.uniform(0, .018); ph = 1.6 * math.sin(4 * a) + R.uniform(-.25, .25); pts = []
                for j in range(6):
                    t = j / 5; z = zt + (zb - zt) * t; w = .034 * math.sin(6.4 * t + ph) * (.3 + t); rr = rad(a, max(z, T - .20)) + (.005 + .022 * math.sin(math.pi * min(1, t * .62)) + .004 * ly) * (1 if j else .1) - (.014 if j == 5 else 0); pts.append((rr * math.sin(a + w), -rr * math.cos(a + w), z))
                lock(pts, r * R.uniform(.85, 1.15))
    for q in (-1, 1):                                                                        # moustache: fine hairs out from under the nose, turned down past the corners of the mouth, then up at the tip
        for k in range(16):
            f = k / 15; pts = []
            for j in range(6): t = j / 5; x = q * (.002 + (.030 + .008 * f) * t); z = m0 - .010 * f * (1 - .3 * t) - .010 * t ** 1.6 + (.004 * max(0, t - .75) * 4 * (1 - f)); pts.append((x, yf(x, z) - .0016 - .0018 * math.sin(math.pi * min(1, t + .15)), z))
            lock(pts, .00195, [.6, 1., 1., .9, .6, .12])
    zc = mouth - .012
    for k in range(90):                                                                      # the small beard: from under the lip over the chin, drawn to a point
        x = R.uniform(-1, 1); top_ = zc - .010 * x * x * -1 * 0 - .006 * abs(x) - R.uniform(0, .022); pts = []
        for j in range(5): t = j / 4; xx = x * .021 * (1 - .72 * t ** 1.3); z = top_ - (.052 - .012 * abs(x)) * t; pts.append((xx, min(yf(xx, max(z, zc - .030)), yf(0, zc - .024) + .010) - .0018 - .004 * math.sin(math.pi * t) * (1 - abs(x) * .5), z))
        lock(pts, .0023, [.5, 1., 1., .7, .12])
    # the collar, the shoulders cut off square, the turned foot
    n = 40; ell = lambda a, b, z, y=0: [(a * math.cos(TAU * j / n), y + b * math.sin(TAU * j / n), z) for j in range(n)]
    P += [C.loft('dbl', [ell(.09, .075, .085, .01), ell(.155, .095, .115, .01), ell(.198, .108, .165, .01), ell(.188, .104, .20, .01), ell(.135, .092, .232, .01), ell(.076, .076, .248, .01)], M['whm'], cap_start=True, uv=3.), C.loft('col', [ell(.074, .076, .262, .008), ell(.105, .100, .254, .004), ell(.142, .124, .226, .0), ell(.146, .128, .222, .0), ell(.139, .121, .220, .0)], M['whm'], uv=3.)]
    P += [turned(M, 'whm', [(0, .018), (.085, .018), (.088, .030), (.055, .042), (.048, .062), (.060, .078), (.088, .088), (0, .088)], (0, .005, 0), None, 40), box(M, 'blm', (.19, .19, .02), (0, .005, .010), .004, 2), at(C.lathe('rg', [(.073, -.003), (.0765, 0), (.073, .003)], segs=40, mat=M['brs'], cap=False), (0, .008, .264))] + [turned(M, 'whm', [(0, 0), (.006, .001), (.004, .004), (0, .005)], (0, -.098 - .003 * k, .205 - .022 * k), RX(90), 12) for k in range(4)]
    return E(P, 'a bust of Shakespeare', dir=(-.55, -1, .12))


def wm_fire_s():
    """the study's fire: a walnut chimneypiece round a black marble slip, 2.3 wide, the shelf at 1.5. Back at y .42"""
    M, P = Lz(), []
    P += [box(M, 'blm', (2.3, .84, .05), (0, 0, .025), .01, 2), box(M, 'brs', (1.5, .04, .06), (0, -.36, .08), .01, 2)] + firebox(M, 1.04, .98, .5, .04, .40)
    P += [box(M, 'blm', (.16, .34, 1.0), (s * .60, .24, .54), .006, 1) for s in (-1, 1)] + [box(M, 'blm', (1.36, .34, .15), (0, .24, 1.10), .006, 1)]
    for s in (-1, 1): P += [box(M, 'wal', (.36, .42, 1.12), (s * .86, .21, .61), .008, 1)] + panel(M, 'wal', .30, .86, s * .86, -.03, .22, .035, .045) + [box(M, 'wal', (.40, .5, .14), (s * .86, .17, .12), .012, 2), leaf(M, 'wal', s * .86, .02, 1.10, .26), box(M, 'wal', (.36, .46, .1), (s * .86, .19, 1.38), .012, 2)]
    P += [box(M, 'wal', (2.08, .4, .22), (0, .22, 1.28), .01, 1), box(M, 'wal', (2.16, .54, .05), (0, .15, 1.44), .014, 2), box(M, 'wal', (2.26, .62, .045), (0, .11, 1.487), .016, 3)] + crest(M, 0, .02, 1.285, .13, 'wal', 'brs') + logs(M, .16, .05, .82, 5)
    P += [box(M, 'wal', (.3, .12, .035), (.55, .1, 1.525), .008, 2), box(M, 'wal', (.2, .1, .22), (.55, .1, 1.65), .03, 4), at(C.lathe('mc', [(0, 0), (.072, 0), (.072, .006), (0, .006)], segs=32, mat=M['dial']), (.55, .049, 1.66), RX(90)), box(M, 'ink', (.004, .002, .05), (.55, .041, 1.685), 0, 1), box(M, 'ink', (.035, .002, .004), (.567, .041, 1.66), 0, 1)] + [turned(M, 'slv', [(0, 0), (.055, 0), (.05, .012), (.014, .03), (.012, .16), (.03, .175), (0, .18)], (x, .1, 1.51), None, 20) for x in (-.8, -.55)] + [o for x in (-.8, -.55) for o in candle(M, x, .1, 1.685, .16, .012)]
    return E(P, 'the study fire', dir=(-.4, -1, .15))


def wm_portrait():
    """Thomas and Martha Wayne, in oils, 1.6 x 2.1, a heavy gilt frame and a picture light. Back at y .07"""
    M, P = Lz(), []; W, H = 1.62, 2.12; ring = lambda k, y: [(-W / 2 + k, y, k), (W / 2 - k, y, k), (W / 2 - k, y, H - k), (-W / 2 + k, y, H - k)]
    P.append(C.loft('fr', [ring(0, .07), ring(0, .02), ring(.03, -.03), ring(.07, -.035), ring(.09, .005), ring(.13, -.002), ring(.15, .025), ring(.16, .035)], M['gild'], smooth=False))
    for x in (-1, 1):
        for z in (0, 1): P += [at(leaf(M, 'gild', 0, 0, 0, .15), (x * (W / 2 - .06), .06, H * z + (.06 if not z else -.06)), RY(x * (45 if z else 135) + d)) for d in (-38, 0, 38)]
    for k in range(40): P.append(turned(M, 'gild', [(0, 0), (.010, 0), (0, .009)], ((-1 if k % 2 else 1) * (W / 2 - .11), .0, .16 + (k // 2) * (H - .32) / 19), RX(90), 8))
    f = os.path.join(ROOT, 'tools', 'interiors', 'art', 'wayne_portrait.png'); mt = C.pbr('wm_portrait_oil', rough=.4, maps={'Color': f}) if os.path.exists(f) else M['burg']
    a, b = W / 2 - .155, .155; o = C.mesh_obj('cv', [(-a, .034, b), (a, .034, b), (a, .034, H - b), (-a, .034, H - b)], [(0, 1, 2, 3)], mt); uv = (o.data.uv_layers[0] if o.data.uv_layers else o.data.uv_layers.new(name='UVMap')).data
    for l, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): uv[l].uv = c
    P += [o, box(M, 'brs', (.42, .012, .06), (0, -.036, .05), .004, 1), pipe(M, 'brs', [(-.4, -.17, H + .05), (.4, -.17, H + .05)], .016), box(M, 'bulbw', (.7, .012, .006), (0, -.165, H + .034), 0, 1)] + [C.tube('pl', [(s * .15, -.17, H + .05), (s * .15, -.10, H + .09), (s * .15, .03, H + .04), (s * .15, .05, H - .02)], radius=.006, mat=M['brs'], res=5, bevel_res=2) for s in (-1, 1)]
    return E(P, 'Thomas and Martha Wayne', dir=(-.2, -1, .02))


def wm_books():
    """library shelves, a bay 3 m wide and 3.9 high: cupboards below, seven shelves, pilasters, a cornice. Back at y .27"""
    M, P = Lz(), []; q = Q(21)
    P += [box(M, 'wal', (3.0, .54, .1), (0, 0, .05), .012, 2), box(M, 'wal', (2.96, .5, .72), (0, .02, .46), .006, 1), box(M, 'wal', (3.02, .56, .05), (0, 0, .845), .014, 2), box(M, 'wal', (2.96, .02, 2.8), (0, .255, 2.27), .002, 1), box(M, 'wal', (2.96, .40, .1), (0, .07, 3.62), .006, 1)] + cornice(M, 'wal', 2.98, .44, 3.64, .26, .1, .05)
    for i in range(4): P += panel(M, 'wal', .66, .62, -1.08 + .72 * i, -.255, .15, .035, .06) + [turned(M, 'brs', [(0, 0), (.014, 0), (.01, .02), (.016, .03), (0, .036)], (-1.08 + .72 * i + (.24 if i % 2 == 0 else -.24), -.255, .48), RX(90), 12)]
    for x in (-1.45, -.485, .485, 1.45):
        P += [box(M, 'wal', (.07, .38, 2.72), (x, .08, 2.23), .004, 1), box(M, 'wal', (.11, .03, 2.72), (x, -.12, 2.23), .006, 1)] + [box(M, 'walL', (.012, .008, 2.3), (x + k * .025, -.137, 2.2), .003, 1) for k in (-1, 0, 1)] + [leaf(M, 'wal', x, -.06, 3.38, .2)]
    for c in range(3):
        x0 = -1.45 + .035 + .967 * c; x1 = x0 + .895
        for r in range(7):
            z = .88 + r * .385; P += [box(M, 'wal', (.9, .34, .024), (x0 + .4475, .08, z), .003, 1)] if r else []; z += .013
            if (c, r) in ((1, 2), (0, 4), (2, 5)):
                a, b = x0 + .24, x1 - .24; P += books(M, x0 + .01, a - .02, z, -.07, q) + books(M, b + .02, x1, z, -.07, q)
                P += [turned(M, 'chblu', [(0, 0), (.05, 0), (.10, .1), (.105, .16), (.05, .24), (.06, .27), (0, .26)], ((a + b) / 2, .05, z), None, 24)] if r != 4 else [turned(M, 'brz', [(0, 0), (.08, 0), (.08, .02), (.02, .04), (.04, .09), (.075, .14), (.08, .19), (.05, .25), (0, .27)], ((a + b) / 2, .05, z), None, 24)]
            else: P += books(M, x0 + .01, x1, z, -.07, q)
    P += [pipe(M, 'brs', [(-1.48, -.17, 3.30), (1.48, -.17, 3.30)], .011)] + [turned(M, 'brs', [(0, 0), (.02, 0), (.012, .05), (0, .05)], (x, -.13, 3.30), RX(90), 12) for x in (-1.45, -.485, .485, 1.45)]
    return E(P, 'library shelves', dir=(-.35, -1, .08))


# ------------------------------------------------------------------------------------------ the drawing room, the dining room
def wm_fire_m():
    """a white marble chimneypiece, 2.7 wide, the shelf at 1.3, garlands and carved figures' brackets. Back at y .45"""
    M, P = Lz(), []
    P += [box(M, 'blm', (2.5, .88, .04), (0, 0, .02), .008, 2)] + firebox(M, 1.12, .92, .5, .04, .43) + [box(M, 'blm', (.12, .32, .94), (s * .62, .27, .5), .004, 1) for s in (-1, 1)] + [box(M, 'blm', (1.36, .32, .11), (0, .27, 1.0), .004, 1)]
    for s in (-1, 1):
        x = s * .90; P += [box(M, 'whm', (.42, .44, 1.02), (x, .22, .55), .008, 1), box(M, 'whm', (.46, .5, .12), (x, .19, .10), .014, 2), box(M, 'whm', (.24, .02, .66), (x, -.005, .55), .006, 1)]
        P.append(C.loft('br', [[(x + w * k, .0 - d, z) for k in (-1, 1)] + [(x + w * k, .06, z) for k in (1, -1)] for z, d, w in ((.86, .015, .07), (.95, .06, .09), (1.03, .13, .11), (1.09, .17, .13), (1.12, .16, .13))], M['whm'], cap_start=True, cap_end=True)); P.append(leaf(M, 'whm', x, -.0, .84, .24))
        for k in range(9): t = k / 8; P.append(turned(M, 'whm', [(0, 0), (.022, .004), (.016, .02), (0, .024)], (x + .035 * math.sin(k * 2.1), -.018, .26 + .52 * t), RX(90), 10))
    P += [box(M, 'whm', (2.24, .44, .2), (0, .22, 1.14), .008, 1), box(M, 'whm', (2.42, .56, .045), (0, .16, 1.255), .014, 3), box(M, 'whm', (2.6, .68, .045), (0, .10, 1.295), .016, 3)]
    for k in range(3):
        x = -.44 + .44 * k; P += [C.tube('gr', [(x - .2, -.012, 1.19), (x - .12, -.028, 1.12), (x, -.034, 1.09), (x + .12, -.028, 1.12), (x + .2, -.012, 1.19)], radius=.018, mat=M['whm'], res=6, bevel_res=2)] + [turned(M, 'whm', [(0, 0), (.02, .004), (.013, .018), (0, .02)], (x - .15 + .05 * j, -.03, 1.15 - .055 * math.sin(math.pi * (j + .5) / 6.4)), RX(90), 10) for j in range(7)]
    P += logs(M, .18, .04, .78, 7) + [C.tube('fd', [(-.62, -.28, .05), (-.55, -.34, .05), (.55, -.34, .05), (.62, -.28, .05)], radius=.012, mat=M['brs'], res=4, bevel_res=2)] + [pipe(M, 'brs', [(-.55 + .1 * k, -.34, .05), (-.55 + .1 * k, -.34, .17)], .005) for k in range(12)] + [pipe(M, 'brs', [(-.57, -.34, .17), (.57, -.34, .17)], .009)]
    return E(P, 'a white marble fire', dir=(-.4, -1, .2))


def chair(M, x, y, a, arm=False):
    """a dining chair: a pierced back, a burgundy seat; faces -Y before it is turned"""
    P = [C.softbox('st', (.50, .47, .085), radius=.032, step=.05, mat=M['burg'], loc=(0, 0, .475)), box(M, 'wal', (.50, .47, .06), (0, 0, .42), .008, 1)] + [wleg(M, 'wal', s * .21, -.19, .40, .034) for s in (-1, 1)]
    for s in (-1, 1): P.append(C.tube('bk', [(s * .2, .26, .0), (s * .2, .215, .40), (s * .205, .235, .72), (s * .215, .285, 1.04)], radius=.019, mat=M['wal'], res=5, bevel_res=2))
    P += [C.tube('tr', [(-.235, .288, 1.035), (-.12, .295, 1.075), (0, .297, 1.06), (.12, .295, 1.075), (.235, .288, 1.035)], radius=.024, mat=M['wal'], res=5, bevel_res=2), box(M, 'wal', (.36, .02, .035), (0, .225, .56), .005, 1)]
    for s in (-1, 1): P += [C.tube('sp', [(s * .03, .225, .57), (s * .085, .235, .70), (s * .02, .25, .82), (s * .07, .275, .94), (s * .03, .292, 1.05)], radius=.011, mat=M['wal'], res=5, bevel_res=1)]
    if arm:
        for s in (-1, 1): P += [C.tube('am', [(s * .21, .24, .74), (s * .27, .05, .71), (s * .27, -.13, .70), (s * .265, -.18, .67)], radius=.02, mat=M['wal'], res=5, bevel_res=2), C.tube('as', [(s * .25, -.12, .45), (s * .27, -.10, .58), (s * .268, -.12, .70)], radius=.017, mat=M['wal'], res=4, bevel_res=2)]
    return [at(o, (x, y, 0), RZ(a)) for o in P]


def candelabra(M, x, y, z, s=1.0, m='slv', n=4):
    P = [turned(M, m, [(0, 0), (.075 * s, 0), (.07 * s, .015 * s), (.025 * s, .04 * s), (.018 * s, .1 * s), (.03 * s, .13 * s), (.013 * s, .17 * s), (.012 * s, .34 * s), (.026 * s, .36 * s), (.012 * s, .38 * s), (.012 * s, .44 * s), (.022 * s, .455 * s), (0, .46 * s)], (x, y, z), None, 24)] + candle(M, x, y, z + .455 * s, .15 * s, .0115)
    for k in range(n): a = TAU * k / n; c, q = math.cos(a), math.sin(a); r = .15 * s; P += [C.tube('a', [(x + .01 * c, y + .01 * q, z + .36 * s), (x + r * .6 * c, y + r * .6 * q, z + .31 * s), (x + r * c, y + r * q, z + .35 * s), (x + r * c, y + r * q, z + .39 * s)], radius=.006 * s, mat=M[m], res=5, bevel_res=2), turned(M, m, [(0, 0), (.022 * s, .01), (.024 * s, .015), (.01, .013), (.01, .03), (0, .03)], (x + r * c, y + r * q, z + .385 * s), None, 14)] + candle(M, x + r * c, y + r * q, z + .41 * s, .13 * s, .0105)
    return P


def wm_dine():
    """the state dining table laid for fourteen, its chairs round it: 8.5 x 3.1"""
    M, P = Lz(), []; L, W = 7.2, 1.36
    P += [box(M, 'wal', (L, W, .045), (0, 0, .755), .016, 3), box(M, 'wal', (L - .22, W - .22, .09), (0, 0, .69), .006, 1), box(M, 'walL', (L - .3, W - .3, .001), (0, 0, .7782), 0, 1)]
    for x in (-2.7, 0, 2.7):
        P.append(turned(M, 'wal', [(0, .14), (.12, .14), (.13, .2), (.075, .27), (.12, .36), (.13, .44), (.07, .54), (.14, .62), (.16, .66), (0, .66)], (x, 0, 0), None, 28))
        for a in (45, 135, 225, 315): c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); P += [C.tube('f', [(x + .06 * c, .06 * s, .24), (x + .26 * c, .26 * s, .2), (x + .42 * c, .42 * s, .07), (x + .5 * c, .5 * s, .035)], radius=.032, mat=M['wal'], res=5, bevel_res=2), turned(M, 'brs', [(0, 0), (.03, .0), (.034, .025), (.025, .05), (0, .055)], (x + .51 * c, .51 * s, 0), None, 12)]
    seats = [(-3.0 + 1.2 * k, s) for k in range(6) for s in (-1, 1)]
    for x, s in seats: P += chair(M, x, s * .93, 180 if s < 0 else 0)
    for s in (-1, 1): P += chair(M, s * 3.88, 0, -90 if s > 0 else 90, True)
    for x, y, a in [(x, s * .46, 0 if s < 0 else 180) for x, s in seats] + [(s * 3.34, 0, 90 if s > 0 else -90) for s in (-1, 1)]:
        G = [turned(M, 'china', [(0, .004), (.09, .004), (.135, .016), (.138, .02), (.095, .01), (0, .008)], (0, 0, .778), None, 28), turned(M, 'brs', [(.128, .0165), (.135, .0205), (.138, .0195)], (0, 0, .7785), None, 28), at(C.loft('np', [[(-.045, 0, 0), (.045, 0, 0)], [(-.03, .0, .05), (.03, .0, .05)], [(-.002, 0, .1), (.002, 0, .1)]], M['ivl'], closed=False), (0, .0, .79), RX(-16)), turned(M, 'crys', [(0, 0), (.032, 0), (.005, .008), (.004, .08), (.03, .11), (.036, .15), (.03, .19)], (.17, .13, .779), None, 14), turned(M, 'crys', [(0, 0), (.028, 0), (.005, .008), (.004, .06), (.026, .085), (.03, .12), (.025, .15)], (.24, .09, .779), None, 12)] + [box(M, 'slv', (.012, .19, .003), (q, -.0, .781), .001, 1) for q in (-.175, -.20, .165, .19)]; C.solidify(G[2], .004); P += [at(o, (x, y, 0), RZ(a)) for o in G]
    for x in (-2.1, 2.1): P += candelabra(M, x, 0, .778, 1.15)
    P += [turned(M, 'slv', [(0, 0), (.12, 0), (.1, .02), (.05, .05), (.14, .1), (.2, .17), (.21, .19), (.19, .18), (0, .1)], (0, 0, .778), None, 36)]; q = Q(5)
    for k in range(26): a, r = q.random() * TAU, .19 * math.sqrt(q.random()); P.append(at(C.softbox('rs', (.07, .07, .055), radius=.026, step=.018, mat=M['rose' if k % 4 else 'ivl']), (r * math.cos(a), r * math.sin(a), .98 + .09 * (1 - r / .19) + q.random() * .02), RZ(q.random() * 90) @ RX(q.uniform(-30, 30))))
    for k in range(16): a = TAU * k / 16; P.append(at(leaf(M, 'leafg', 0, 0, 0, .13), (0, 0, 0), Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((0, -.17, .955)) @ RX(62)))
    return E(P, 'the state dining table', dir=(-.5, -1, .5), zoom=.9)


def wm_side():
    """a long sideboard with silver on it, 2.7 m. Back at y .32"""
    M, P = Lz(), []
    P += [box(M, 'wal', (2.7, .64, .045), (0, 0, .92), .016, 3), box(M, 'wal', (2.56, .54, .24), (0, .03, .78), .006, 1)] + [wleg(M, 'wal', x, y, .30, .045) for x in (-1.2, -.42, .42, 1.2) for y in (-.18, .24)]
    for s in (-1, 1): P += [box(M, 'wal', (.8, .54, .38), (s * .84, .03, .48), .006, 1)] + [o for k in (-1, 1) for o in panel(M, 'wal', .37, .34, s * .84 + k * .19, -.265, .31, .03, .05)] + [turned(M, 'brs', [(0, 0), (.011, 0), (.009, .018), (0, .022)], (s * .84 + k * .035, -.265, .48), RX(90), 10) for k in (-1, 1)]
    for x in (-.84, 0, .84): P += [box(M, 'wal', (.76, .025, .19), (x, -.252, .78), .008, 2)] + [at(C.lathe('rh', [(.026, 0), (.032, .003), (.026, .006)], segs=20, mat=M['brs'], cap=False), (x + k, -.275, .765), RX(90)) for k in (-.2, .2)]
    P += candelabra(M, -1.1, .02, .943, 1.0) + candelabra(M, 1.1, .02, .943, 1.0) + [turned(M, 'slv', [(0, 0), (.10, 0), (.09, .02), (.05, .04), (.13, .1), (.15, .17), (.155, .18), (.14, .2), (.09, .26), (.03, .28), (.02, .31), (0, .33)], (0, .02, .943), None, 36)] + [C.tube('h', [(s * .14, .02, 1.07), (s * .21, .02, 1.11), (s * .2, .02, 1.17), (s * .145, .02, 1.125)], radius=.008, mat=M['slv'], res=5, bevel_res=2) for s in (-1, 1)]
    for x in (-.55, .55): P += [turned(M, 'slv', [(0, 0), (.20, 0), (.24, .012), (.245, .018), (.2, .012), (0, .008)], (x, .0, .943), None, 40)] + [turned(M, 'crys', [(0, 0), (.055, 0), (.06, .02), (.065, .1), (.03, .15), (.018, .19), (.026, .22), (0, .22)], (x + k, .02, .955), None, 18) for k in (-.09, .09)] + [turned(M, 'wine', [(0, .006), (.052, .006), (.057, .02), (.06, .08), (0, .08)], (x + k, .02, .955), None, 18) for k in (-.09, .09)]
    return E(P, 'a sideboard and its silver', dir=(-.4, -1, .3))


# ------------------------------------------------------------------------------------------ Alfred's side
def wm_silver():
    """the pantry's silver cupboard, 2.4 wide, 2.6 high, glazed doors over drawers. Back at y .28"""
    M, P = Lz(), []; q = Q(12)
    P += [box(M, 'wal', (2.4, .56, .08), (0, 0, .04), .01, 2), box(M, 'wal', (2.36, .52, .82), (0, .02, .49), .006, 1), box(M, 'wal', (2.42, .58, .045), (0, -.0, .92), .014, 2), box(M, 'navy', (2.3, .012, 1.5), (0, .262, 1.7), 0, 1), box(M, 'wal', (2.36, .02, 1.52), (0, .272, 1.7), .002, 1), box(M, 'wal', (2.36, .42, .05), (0, .07, 2.44), .006, 1)] + cornice(M, 'wal', 2.36, .42, 2.46, .16, .07, .07)
    for i in range(3):
        for r in range(4): x, z = -.78 + .78 * i, .19 + .19 * r; P += [box(M, 'wal', (.72, .022, .165), (x, -.25, z), .006, 2), C.tube('p', [(x - .07, -.262, z), (x - .06, -.285, z - .008), (x + .06, -.285, z - .008), (x + .07, -.262, z)], radius=.006, mat=M['brs'], res=4, bevel_res=2)]
    for x in (-1.165, -.39, .39, 1.165): P.append(box(M, 'wal', (.05, .42, 1.5), (x, .07, 1.69), .005, 1))
    for i in range(3):
        x = -.777 + .777 * i; P += [box(M, 'gls', (.68, .005, 1.42), (x, -.145, 1.69), 0, 1)] + [box(M, 'wal', (.72, .025, .04), (x, -.145, z), .004, 1) for z in (.965, 2.41)] + [box(M, 'wal', (.02, .02, 1.42), (x, -.145, 1.69), .003, 1)] + [box(M, 'wal', (.72, .38, .02), (x, .07, z), .002, 1) for z in (1.42, 1.91)]
        for z in (.945, 1.432, 1.922):
            t = q.randrange(4)
            if t == 0: P += [turned(M, 'slv', [(0, 0), (.06, 0), (.05, .02), (.09, .08), (.10, .15), (.06, .21), (.02, .23), (.015, .26), (0, .27)], (x + k, .06, z), None, 26) for k in (-.2, .2)] + [C.tube('sp', [(x + k - .09, .06, z + .09), (x + k - .15, .06, z + .13), (x + k - .17, .06, z + .19)], radius=.011, mat=M['slv'], res=4, bevel_res=2) for k in (-.2, .2)]
            elif t == 1: P += [at(turned(M, 'slv', [(0, 0), (.13, 0), (.16, .012), (.165, .018), (.13, .012), (0, .008)], (0, 0, 0), None, 32), (x + k, .17, z + .165), RX(78)) for k in (-.18, .17)] + [turned(M, 'slv', [(0, 0), (.04, 0), (.012, .02), (.012, .07), (.045, .1), (.05, .17), (.045, .17), (0, .1)], (x + k, -.04, z), None, 20) for k in (-.26, 0, .26)]
            elif t == 2: P += candelabra(M, x, .06, z, .72) + [turned(M, 'slv', [(0, 0), (.045, 0), (.05, .03), (.05, .09), (.045, .09), (0, .02)], (x + k, .05, z), None, 18) for k in (-.27, .27)]
            else: P += [turned(M, 'slv', [(0, 0), (.09, 0), (.08, .02), (.03, .04), (.12, .1), (.15, .16), (.14, .16), (0, .07)], (x, .06, z), None, 32), turned(M, 'slv', [(0, 0), (.03, 0), (.035, .06), (.02, .1), (.02, .13), (0, .14)], (x - .25, .04, z), None, 16), turned(M, 'slv', [(0, 0), (.03, 0), (.035, .06), (.02, .1), (.02, .13), (0, .14)], (x + .25, .04, z), None, 16)]
    return E(P, 'the silver cupboard', dir=(-.4, -1, .15))


def wm_coats():
    """a rail of coats, hats over them, boots and sticks under. 1.85 wide; back at y .2"""
    M, P = Lz(), []
    P += [box(M, 'wal', (1.85, .025, .16), (0, .185, 1.72), .006, 1), box(M, 'wal', (1.85, .30, .03), (0, .05, 1.98), .008, 2), box(M, 'wal', (1.85, .34, .04), (0, .02, .30), .01, 2)] + [box(M, 'wal', (.04, .32, .30), (s * .88, .03, .15), .006, 1) for s in (-1, 1)] + [C.tube('b', [(s * .8, .17, 1.8), (s * .8, .1, 1.86), (s * .8, -.04, 1.96)], radius=.012, mat=M['brs'], res=5, bevel_res=2) for s in (-1, 1)]
    for k in range(6): x = -.75 + .3 * k; P.append(C.tube('hk', [(x, .17, 1.74), (x, .07, 1.70), (x, .05, 1.76)], radius=.008, mat=M['brs'], res=5, bevel_res=2))
    for k, (x, m, L) in enumerate(((-.62, 'blkw', 1.25), (-.2, 'tweed', 1.0), (.24, 'navy', 1.22), (.64, 'blkw', 1.1))):       # coats hanging from the collar, their folds
        z1 = 1.70; n = 40; rings = []
        for t, a, b in ((0, .05, .035), (.05, .10, .05), (.10, .19, .065), (.2, .205, .075), (.5, .20, .082), (.8, .215, .09), (1, .225, .095)): rings.append([(x + a * math.cos(w) * (1 + .035 * t * math.sin(w * 7 + k)), .07 + b * math.sin(w) * (1 + .22 * t * math.sin(w * 9 + k * 2)), z1 - L * t) for w in [TAU * i / n for i in range(n)]])
        P.append(C.loft('ct', rings, M[m], cap_start=True)); P += [C.loft('sl', [[(x + s * (.17 + .03 * t) + .05 * math.cos(w) * (1 - .15 * t), .05 + .055 * math.sin(w) * (1 - .1 * t), z1 - .13 - .62 * t) for w in [TAU * i / 14 for i in range(14)]] for t in (0, .3, .6, .9, 1)], M[m], cap_start=True, cap_end=True) for s in (-1, 1)]
        P += [C.loft('lp', [[(x + s * .015, -.012, z1 - .06), (x + s * .075, .002, z1 - .05)], [(x + s * .02, -.03, z1 - .2), (x + s * .105, -.014, z1 - .17)], [(x + s * .006, -.03, z1 - .40), (x + s * .012, -.03, z1 - .40)]], M[m], closed=False) for s in (-1, 1)]; [C.solidify(o, .008) for o in P[-2:]]
        P += [turned(M, 'ink', [(0, 0), (.011, 0), (.008, .005), (0, .004)], (x + .02, -.035, z1 - .46 - .13 * j), RX(90), 10) for j in range(3)]
    for x, m in ((-.55, 'blkw'), (.1, 'tweed'), (.6, 'blkw')): P += [turned(M, m, [(0, 0), (.155, .004), (.17, .012), (.155, .014), (.10, .012), (.098, .06), (.09, .11), (.05, .125), (0, .115)], (x, .03, 1.995), None, 32), turned(M, 'ink', [(.1005, .014), (.103, .02), (.1015, .045), (.099, .05)], (x, .03, 1.995), None, 32)]
    for x in (-.62, -.3, .05, .4): 
        for s in (-1, 1): P += [C.softbox('sh', (.095, .27, .09), radius=.035, step=.03, mat=M['ink' if x < 0 else 'lea'], loc=(x + s * .06, .0, .05)), C.loft('bt', [[(x + s * .06 + .045 * math.cos(w), .075 + .055 * math.sin(w), z) for w in [TAU * i / 16 for i in range(16)]] for z in (.06, .17, .25)], M['ink' if x < 0 else 'lea'])]
    P += [pipe(M, 'wal', [(.78 + .03 * k, -.06 + .05 * k, .02), (.80 + .02 * k, .0 + .05 * k, .9)], .011) for k in range(3)]
    return E(P, 'coats, hats and boots', dir=(-.4, -1, .15))


# ------------------------------------------------------------------------------------------ upstairs
def even_off(_, o):
    """cloth in tight folds: an even thickness shoots spikes out of the creases"""
    for m in o.modifiers:
        if m.type == 'SOLIDIFY': m.use_even_offset = False


def wm_bed():
    """the master bed: a carved walnut headboard under a half canopy hung with navy, 2.4 x 2.65. Head at +Y 1.33"""
    M, P = Lz(), []
    P += [box(M, 'wal', (2.16, 2.36, .24), (0, -.06, .30), .02, 2)] + [wleg(M, 'wal', s * 1.0, -1.16, .2, .06) for s in (-1, 1)] + [C.softbox('mt', (2.06, 2.22, .28), radius=.09, step=.09, mat=M['ivl'], loc=(0, -.08, .55)), C.softbox('dv', (2.24, 1.72, .19), radius=.08, step=.06, mat=M['navy'], loc=(0, -.34, .68), deform=C.cushion_deform(top=.035)), C.softbox('fold', (2.22, .36, .10), radius=.045, step=.05, mat=M['ivl'], loc=(0, .50, .755)), C.softbox('thr', (2.28, .55, .07), radius=.03, step=.05, mat=M['burg'], loc=(0, -.86, .775))]
    for s in (-1, 1): P += [C.softbox('ds', (.05, 1.70, .36), radius=.022, step=.06, mat=M['navy'], loc=(s * 1.105, -.34, .52)), at(C.softbox('p1', (.92, .52, .2), radius=.09, step=.05, mat=M['ivl'], deform=C.pillow_deform(puff=1.0)), (s * .5, .98, .86), RX(28)), at(C.softbox('p2', (.84, .46, .18), radius=.08, step=.05, mat=M['navy'], deform=C.pillow_deform(puff=1.0)), (s * .5, .78, .87), RX(36))]
    P.append(at(C.softbox('p3', (.6, .34, .15), radius=.07, step=.04, mat=M['burg'], deform=C.pillow_deform(puff=1.0)), (0, .60, .86), RX(40)))
    P += [box(M, 'wal', (2.36, .1, 1.5), (0, 1.26, .85), .01, 2)] + [o for x, w in ((-.80, .56), (0, .98), (.80, .56)) for o in panel(M, 'wal', w, .86, x, 1.19, .68, .05, .07)] + cornice(M, 'wal', 2.36, .1, 1.60, .14, .05, 1.26) + crest(M, 0, 1.20, 1.10, .24, 'wal', 'brs')
    for s in (-1, 1): P += [turned(M, 'wal', [(0, 0), (.06, 0), (.06, .3), (.045, .36), (.055, .5), (.04, .8), (.036, 2.0), (.055, 2.4), (0, 2.42)], (s * 1.17, 1.22, 0), None, 22)]
    P += [box(M, 'wal', (2.44, .95, .14), (0, .86, 2.52), .014, 2)] + cornice(M, 'wal', 2.44, .95, 2.58, .14, .06, .86) + [box(M, 'navy', (2.3, .82, .01), (0, .86, 2.445), 0, 1)]
    for s in (-1, 1):
        n = 90; P.append(C.loft('cu', [[(s * (1.15 - .035 * math.sin(i * .49)), .42 + (.78 * g) * i / n + (1 - g) * .72 * 1.0, z) for i in range(n + 1)] for z, g in ((2.45, 1.0), (1.9, .74), (1.5, .42), (1.42, .30), (1.3, .44), (.9, .56), (.25, .62))], M['navy'], closed=False, uv=1.0)); even_off(C.solidify(P[-1], .008, 0), P[-1]); P.append(C.tube('tb', [(s * 1.10, 1.14, 1.42), (s * 1.10, 1.30, 1.44), (s * 1.19, 1.30, 1.44), (s * 1.19, 1.14, 1.42)], radius=.012, mat=M['brs'], res=4, bevel_res=2, closed=True))
    P.append(C.loft('vl', [[(-1.2 + 2.4 * i / 48, .39 + .018 * math.sin(i * 1.5), z - (.05 * abs(math.sin(i / 48 * math.pi * 4)) if z < 2.4 else 0)) for i in range(49)] for z in (2.46, 2.27)], M['navy'], closed=False, uv=1.0)); C.solidify(P[-1], .01, 0)
    return E(P, 'the master bed', dir=(-.6, -1, .35))


def wm_ward():
    """a walnut wardrobe, two mirrored doors between panelled ones, 2.1 wide, 2.65 high. Back at y .36"""
    M, P = Lz(), []
    P += [box(M, 'wal', (2.1, .70, .12), (0, 0, .06), .014, 2), box(M, 'wal', (2.04, .64, 2.3), (0, .03, 1.27), .006, 1)] + cornice(M, 'wal', 2.06, .64, 2.40, .24, .09, .03) + [box(M, 'wal', (.05, .04, 2.16), (x, -.31, 1.27), .008, 2) for x in (-1.0, -.5, 0, .5, 1.0)]
    for i, x in enumerate((-.75, -.25, .25, .75)):
        P += (panel(M, 'wal', .44, 1.20, x, -.345, 1.12, .035, .055) + panel(M, 'wal', .44, .80, x, -.345, .26, .035, .055)) if i in (0, 3) else [box(M, 'wal', (.44, .03, .06), (x, -.33, z), .005, 1) for z in (.29, 2.29)] + [box(M, 'wal', (.05, .03, 2.0), (x + s * .195, -.33, 1.29), .005, 1) for s in (-1, 1)] + [box(M, 'mir', (.35, .008, 1.96), (x, -.325, 1.29), .002, 1)]
        P.append(C.tube('h', [(x + (.17 if i % 2 == 0 else -.17), -.352, 1.38), (x + (.17 if i % 2 == 0 else -.17), -.385, 1.34), (x + (.17 if i % 2 == 0 else -.17), -.385, 1.20), (x + (.17 if i % 2 == 0 else -.17), -.352, 1.16)], radius=.007, mat=M['brs'], res=5, bevel_res=2))
    return E(P, 'a walnut wardrobe', dir=(-.4, -1, .15))


def wm_plinth():
    M = Lz(); return E([box(M, 'blm', (.5, .5, .1), (0, 0, .05), .01, 2), box(M, 'whm', (.42, .42, .06), (0, 0, .13), .02, 3), turned(M, 'whm', [(0, .16), (.18, .16), (.19, .18), (.165, .22), (.16, .80), (.18, .85), (.2, .88), (0, .88)], (0, 0, 0), None, 44), box(M, 'whm', (.46, .46, .05), (0, 0, .905), .012, 2), box(M, 'blm', (.48, .48, .07), (0, 0, .965), .012, 2)] + [turned(M, 'whm', [(0, .24), (.012, .24), (.012, .78), (0, .78)], (.164 * math.cos(TAU * k / 20), .164 * math.sin(TAU * k / 20), 0), None, 8) for k in range(20)], 'a marble plinth')


def wm_blades():
    """a boy's practice swords on their pegs, 1.2 wide, 1.0 high. Back at y .12"""
    M, P = Lz(), [];  P += [box(M, 'wal', (1.2, .03, 1.0), (0, .10, .5), .01, 2), box(M, 'blkw', (1.08, .006, .88), (0, .083, .5), 0, 1)]
    for k, (z, L, h) in enumerate(((.84, .74, 'brs'), (.62, .70, 'slv'))):
        P += [at(o, (.42, .03, z), RY(90)) for o in I.sword(M, L, .16, .15, h)] + [turned(M, 'wal', [(0, 0), (.014, 0), (.012, .09), (.018, .095), (0, .1)], (x, .09, z - .022), RX(90), 12) for x in (-.18, .28)]
    for z, m in ((.40, 'ink'), (.20, 'burg')): pts = [(-.48 + .96 * t, .03, z + .05 * math.sin(math.pi * t)) for t in [i / 10 for i in range(11)]]; P += [C.tube('kt', pts[:8], radius=.016, mat=M[m], res=3, bevel_res=2), C.tube('kg', pts[7:], radius=.0165, mat=M['blkw'], res=3, bevel_res=2), at(C.lathe('ts', [(0, -.004), (.036, -.003), (.036, .003), (0, .004)], segs=20, mat=M['brs']), pts[7], RY(82))] + [C.tube('wr', [(pts[7][0] + .025 + .03 * j, .012, pts[8][2] - .016 - .003 * j), (pts[7][0] + .04 + .03 * j, .012, pts[8][2] + .014 - .003 * j)], radius=.003, mat=M['ivl'], res=2, bevel_res=1) for j in range(8)] + [turned(M, 'wal', [(0, 0), (.014, 0), (.012, .09), (.018, .095), (0, .1)], (x, .09, z + .012), RX(90), 12) for x in (-.26, .16)]
    return E(P, 'practice swords on the wall', dir=(-.3, -1, .1))


def wm_mat():
    """a training mat, 4.4 x 3.6: grey tiles inside a red border"""
    M, P = Lz(), []
    for i in range(6):
        for j in range(5): P.append(box(M, 'mate' if i in (0, 5) or j in (0, 4) else 'matg', (.7313, .718, .035), (-1.8333 + .7333 * i, -1.44 + .72 * j, .0175), .006, 1))
    return E(P, 'a training mat', dir=(-.4, -1, .9))


def wm_staves():
    """a floor rack of staves, sticks and a spear, 1.65 wide, 2 m high. Back at y .2"""
    M, P = Lz(), []; q = Q(6)
    P += [box(M, 'wal', (1.65, .40, .06), (0, 0, .03), .012, 2)] + [box(M, 'wal', (.06, .10, 1.42), (s * .79, .1, .74), .01, 2) for s in (-1, 1)] + [box(M, 'wal', (1.65, .14, .04), (0, .06, z), .008, 1) for z in (.45, 1.42)]
    for k in range(9):
        x = -.64 + .16 * k; L = (1.86, 1.86, 1.72, 1.3, 1.3, 1.72, 1.92, 1.05, 1.05)[k]; m = ('walL', 'wal', 'walL', 'ink', 'ink', 'wal', 'walL', 'walL', 'walL')[k]; r = .015 if k < 7 else .013; P += [turned(M, m, [(0, 0), (r * .8, 0), (r, .012), (r, L - .012), (r * .8, L), (0, L)], (x, -.03, .06), None, 14), turned(M, 'brs', [(r * 1.02, .06), (r * 1.2, .065), (r * 1.2, .10), (r * 1.02, .105)], (x, -.03, .06), None, 14)] + [at(C.lathe('rg', [(.02, -.008), (.028, -.008), (.028, .008), (.02, .008), (.02, -.008)], segs=20, mat=M['brz'], cap=False), (x, -.03, z)) for z in (.45, 1.42 if L > 1.35 else .45)]
        if k in (3, 4): P += [turned(M, 'blkw', [(r * 1.25, .5), (r * 1.3, .52), (r * 1.3, .80), (r * 1.25, .82)], (x, -.03, .06), None, 12)]
    return E(P, 'staves on their rack', dir=(-.4, -1, .15))


def wm_barre():
    """a practice barre and its mirrors, 3.3 wide, 2.3 high. Back at y .2"""
    M, P = Lz(), []
    for i in range(3): x = -1.08 + 1.08 * i; P += [box(M, 'mir', (1.0, .008, 2.0), (x, .165, 1.2), .001, 1)] + [box(M, 'wal', (1.08, .035, .06), (x, .18, z), .006, 1) for z in (.17, 2.23)] + [box(M, 'wal', (.05, .035, 2.0), (x + s * .515, .18, 1.2), .006, 1) for s in (-1, 1)]
    for z in (.82, 1.05): P.append(turned(M, 'walL', [(0, -1.55), (.02, -1.545), (.022, -1.5), (.022, 1.5), (.02, 1.545), (0, 1.55)], (0, -.09, z), RY(90), 18))
    for x in (-1.35, -.45, .45, 1.35): P += [C.tube('b', [(x, .16, .74), (x, .02, .75), (x, -.09, .795)], radius=.011, mat=M['brs'], res=5, bevel_res=2), pipe(M, 'brs', [(x, -.045, .80), (x, -.045, 1.03)], .009), C.tube('b', [(x, -.045, 1.02), (x, -.09, 1.027)], radius=.009, mat=M['brs'], res=2, bevel_res=2)]
    return E(P, 'the barre and its mirrors', dir=(-.5, -1, .1))


def wm_dummy():
    """a wooden training post: a polished trunk with three arms and a leg, on a heavy frame. 1.85 high"""
    M, P = Lz(), []
    P += [turned(M, 'walL', [(0, .16), (.10, .16), (.11, .19), (.11, 1.24), (.10, 1.28), (.075, 1.34), (.075, 1.40), (.11, 1.46), (.115, 1.72), (.10, 1.76), (0, 1.77)], (0, 0, 0), None, 36)] + [turned(M, 'ink', [(.111, z), (.1135, z + .005), (.1135, z + .03), (.111, z + .035)], (0, 0, 0), None, 36) for z in (.24, 1.18, 1.5)]
    pr = [(0, -.02), (.036, -.02), (.036, .02), (.03, .1), (.022, .34), (.024, .37), (0, .38)]
    for a, z, t in ((-16, 1.12, 90), (16, 1.12, 90), (0, .88, 90)): P.append(at(turned(M, 'wal', pr, (0, 0, 0), None, 18), (0, 0, z), RZ(a) @ Matrix.Translation((0, -.09, 0)) @ RX(t)))
    P += [C.tube('lg', [(0, -.08, .62), (0, -.24, .57), (0, -.33, .46), (0, -.35, .26)], radius=.032, mat=M['wal'], res=7, bevel_res=4)]
    P += [box(M, 'wal', (.72, .11, .09), (0, .0, .045), .012, 2), box(M, 'wal', (.11, .72, .09), (0, .0, .135), .012, 2)] + [box(M, 'wal', (.085, .085, 1.62), (s * .3, .1, .86), .01, 2) for s in (-1, 1)] + [box(M, 'wal', (.78, .035, .075), (0, .1, z), .008, 1) for z in (.62, 1.5)]
    return E(P, 'the training post', dir=(-.5, -1, .2))


# ------------------------------------------------------------------------------------------ the kitchens
F.Lazy.MAKE.update({
    'cop': lambda: C.pbr('wm_copper', asset='Metal049A', tint=(.80, .43, .26), rough=.24, metal=1., normal=.25, size=512), 'tinl': lambda: C.pbr('wm_tin', asset='Metal049A', tint=(.62, .61, .58), rough=.4, metal=.9, normal=.3, size=512),
    'cast': lambda: C.pbr('wm_blacklead', asset='Metal032', tint=(.040, .042, .046), mix=.85, rough=.34, metal=.65, normal=.5, size=512), 'enb': lambda: flat('wm_enamel_green', (.018, .060, .045), .12, coat=1.),
    'scrb': lambda: C.pbr('wm_scrubbed_pine', asset='Wood049', tint=(.62, .47, .30), mix=.72, rough=.72, normal=.9, size=1024), 'pnt': lambda: C.pbr('wm_painted_sage', asset='Wood049', tint=(.23, .27, .22), mix=.94, rough=.55, normal=.35, size=512),
    'belf': lambda: flat('wm_fireclay', (.83, .81, .75), .14, coat=.8), 'apr': lambda: flat('wm_apple_green', (.22, .34, .05), .3), 'oni': lambda: flat('wm_onion', (.50, .24, .07), .38), 'herb': lambda: flat('wm_herbs', (.10, .15, .06), .85)})


def potp(M, r, h, x, y, z, m='cop', lid=False, two=False, a=0):
    """a copper pan standing on its base: tin inside, one long iron handle or two brass ears, a lid"""
    P = [turned(M, m, [(0, 0), (r * .96, 0), (r, .006), (r, h - .004), (r + .004, h), (r - .003, h)], (0, 0, 0), None, 36), turned(M, 'tinl', [(r - .003, h), (r - .005, .006), (0, .005)], (0, 0, 0), None, 36)]
    if two: P += [C.tube('e', [(s * (r - .002), -.045, h * .7), (s * (r + .035), -.04, h * .74), (s * (r + .035), .04, h * .74), (s * (r - .002), .045, h * .7)], radius=.0065, mat=M['brs'], res=5, bevel_res=2) for s in (-1, 1)]
    else: P += [C.tube('hd', [(r - .004, 0, h * .72), (r + .06, 0, h * .80), (r + .13 + r * .7, 0, h * .80 + .035)], radius=.0085, mat=M['cast'], res=6, bevel_res=2), box(M, 'cast', (.006, .05, .035), (r + .002, 0, h * .72), .002, 1)]
    if lid: P += [turned(M, m, [(r + .004, h), (r + .003, h + .006), (r * .7, h + .016), (0, h + .020)], (0, 0, 0), None, 36), turned(M, 'brs', [(0, 0), (.006, 0), (.006, .018), (.016, .026), (.015, .034), (0, .038)], (0, 0, h + .02), None, 14)]
    return [at(o, (x, y, z), RZ(a)) for o in P]


def hungpan(M, r, h, x, y, z, a=0, m='cop'):
    """the same pan hung up by its handle: its mouth looks sideways, z = the hook"""
    o = potp(M, r, h, 0, 0, 0, m); L = r + .13 + r * .7; return [at(q, (x, y, z - .012), RZ(a) @ RY(-90) @ Matrix.Translation((-L, 0, -(h * .8 + .035)))) for q in o] + [C.tube('hk', [(x, y, z + .06), (x + .012 * math.cos(math.radians(a)), y + .012 * math.sin(math.radians(a)), z + .02), (x, y, z - .008)], radius=.0035, mat=M['cast'], res=4, bevel_res=1)]


def wm_range():
    """the kitchen's great range: blackleaded iron and bottle green enamel, 2.6 m wide, six oven doors, two domed hotplates, a brass rail, a tiled back with
    a plate shelf. Back at y .4; 2.0 high"""
    M, P = Lz(), []; W, D, H = 2.6, .74, .90
    P += [box(M, 'cast', (W - .06, D - .10, .10), (0, .05, .05), .01, 2), box(M, 'enb', (W, D, H - .14), (0, .02, .10 + (H - .14) / 2), .022, 4), box(M, 'cast', (W + .05, D + .04, .045), (0, .02, H - .018), .012, 3)]
    f = .02 - D / 2
    for i, w in enumerate((.60, .60, .60, .60)):
        x = -.96 + i * .64
        for z, h in ((.31, .33), (.66, .27)) if i in (1, 2) else ((.46, .64),):
            P += [box(M, 'enb', (w - .03, .05, h), (x, f - .018, z), .026, 4), box(M, 'cast', (w - .13, .012, h - .10), (x, f - .046, z), .018, 3), box(M, 'enb', (w - .17, .014, h - .14), (x, f - .050, z), .022, 4)]
            s = -1 if i % 2 else 1; hx = x + s * (w / 2 - .045)
            P += [turned(M, 'brs', [(0, -.07), (.010, -.07), (.013, -.055), (.0095, -.045), (.0095, .045), (.013, .055), (.010, .07), (0, .07)], (hx, f - .085, z), None, 16)] + [pipe(M, 'brs', [(hx, f - .04, z + k * .05), (hx, f - .085, z + k * .05)], .006) for k in (-1, 1)]
            P += [turned(M, 'brs', [(0, -.022), (.011, -.022), (.011, .022), (0, .022)], (x - s * (w / 2 - .014), f - .035, z + k * h * .33), None, 12) for k in (-1, 1)]
    P += [turned(M, 'brs', [(0, 0), (.052, 0), (.055, .006), (.047, .012), (0, .012)], (0, f - .008, .47 + .02), RX(90), 32), turned(M, 'dial', [(0, .0125), (.044, .0125), (0, .0135)], (0, f - .008, .49), RX(90), 32), box(M, 'ink', (.003, .002, .03), (.006, f - .0225, .50), 0, 1)]
    P += [turned(M, 'brs', [(0, -W / 2 - .02), (.016, -W / 2 - .02), (.020, -W / 2), (.0135, -W / 2 + .02), (.0135, W / 2 - .02), (.020, W / 2), (.016, W / 2 + .02), (0, W / 2 + .02)], (0, f - .11, H - .03), RY(90), 20)] + [pipe(M, 'brs', [(x, f + .01, H - .045), (x, f - .11, H - .03)], .009) for x in (-1.2, -.64, 0, .64, 1.2)]
    # the top: two hotplates under chrome domes, one lifted; a warming plate and four rings
    top = H + .005
    for x, up in ((-.86, 1), (-.28, 0)):
        P += [turned(M, 'cast', [(0, 0), (.215, 0), (.218, .012), (.205, .018), (0, .018)], (x, -.02, top), None, 48)] + [turned(M, 'soot', [(.045 * k, .0185), (.045 * k + .004, .0192), (.045 * k + .008, .0185)], (x, -.02, top), None, 40) for k in range(1, 5)]
        d = [turned(M, 'slv', [(.222, 0), (.226, .012), (.222, .035), (.19, .062), (.12, .080), (0, .086)], (0, 0, 0), None, 48), turned(M, 'tinl', [(0, .004), (.21, .004), (.222, 0)], (0, 0, 0), None, 40), C.tube('dh', [(-.05, -.225, .02), (-.05, -.275, .035), (.05, -.275, .035), (.05, -.225, .02)], radius=.009, mat=M['brs'], res=5, bevel_res=2)]
        P += [at(o, (x, .205, top + .022), RX(-82) @ Matrix.Translation((0, -.225, 0))) for o in d] if up else [at(o, (x, -.02, top + .02), None) for o in d]
    for x in (.36, .74, 1.12):
        for y in (-.17, .17): P += [turned(M, 'cast', [(.05, 0), (.12, 0), (.125, .008), (.12, .016), (.05, .012)], (x, y, top), None, 32)] + [at(box(M, 'cast', (.115, .012, .014), (0, 0, 0), .003, 1), (x + .075 * math.cos(math.radians(a)), y + .075 * math.sin(math.radians(a)), top + .018), RZ(a)) for a in (0, 90, 180, 270)]
    P += potp(M, .15, .20, .36, .17, top + .025, 'cop', True, True) + potp(M, .10, .10, .74, -.17, top + .025, 'cop', False, False, -115) + potp(M, .13, .07, 1.12, .17, top + .025, 'cop', False, False, -160)
    P += [at(o, (-.86, -.02, top + .018), RZ(35)) for o in [turned(M, 'cop', [(0, 0), (.115, 0), (.125, .02), (.12, .08), (.085, .13), (.05, .145), (.048, .152), (.02, .162), (0, .164)], (0, 0, 0), None, 36), turned(M, 'brs', [(0, 0), (.007, 0), (.016, .014), (0, .028)], (0, 0, .162), None, 12), C.tube('sp', [(.10, 0, .05), (.17, 0, .08), (.19, 0, .125), (.215, 0, .14)], radius=.016, mat=M['cop'], res=6, bevel_res=3), C.tube('kh', [(-.08, 0, .13), (-.075, 0, .22), (0, 0, .255), (.075, 0, .22), (.08, 0, .13)], radius=.0075, mat=M['brs'], res=6, bevel_res=2)]]
    # the back: cream tiles in a green border, an iron shelf with plates warming
    q = Q(21); n = 17; tw = (W - .10) / n
    P += [box(M, 'cast', (W, .03, 1.06), (0, .385, 1.43), .004, 1)]
    for i in range(n):
        for j in range(7): b = i in (0, n - 1) or j in (0, 6); P.append(box(M, 'enb' if b else 'belf', (tw - .004, .010, .1435), (-W / 2 + .05 + tw * (i + .5), .365 + q.random() * .0012, .97 + .1475 * j), .003, 2))
    P += [box(M, 'cast', (W, .26, .022), (0, .26, 1.72), .006, 2)] + [C.tube('br', [(x, .37, 1.50), (x, .33, 1.56), (x, .22, 1.62), (x, .17, 1.70)], radius=.010, mat=M['cast'], res=6, bevel_res=2) for x in (-1.15, -.4, .4, 1.15)] + [pipe(M, 'brs', [(-W / 2 + .02, .135, 1.77), (W / 2 - .02, .135, 1.77)], .006)] + [pipe(M, 'brs', [(x, .135, 1.73), (x, .135, 1.77)], .005) for x in (-1.27, -.42, .42, 1.27)]
    for k in range(5): P += [turned(M, 'china', [(0, 0), (.07, 0), (.125, .014), (.128, .018), (.07, .006), (0, .006)], (-.95, .25, 1.732 + .008 * k), None, 32)]
    P += [turned(M, 'china', [(0, 0), (.05, 0), (.09, .05), (.10, .10), (.096, .10), (.045, .01), (0, .01)], (-.55, .25, 1.732 + .022 * k), None, 32) for k in range(3)] + potp(M, .085, .09, .0, .25, 1.732, 'cop', True, False, -100) + potp(M, .11, .13, .5, .25, 1.732, 'cop', True, True) + [turned(M, 'chblu', [(0, 0), (.055, 0), (.06, .02), (.06, .15), (.05, .165), (.052, .175), (0, .18)], (.9 + .15 * k, .25, 1.732), None, 24) for k in range(3)]
    return E(P, 'the kitchen range', dir=(-.45, -1, .35))


def wm_ksink():
    """a double fireclay sink on brick-red oak stands with fluted drainers, brass taps on a tall pipe. 2.4 wide, back at y .34"""
    M, P = Lz(), []; W = 2.4
    for s in (-1, 1):
        x = s * .385; t = .035
        P += [box(M, 'belf', (.76, .035, .25), (x, -.30, .77), .014, 4), box(M, 'belf', (.76, .035, .25), (x, .22, .77), .014, 4), box(M, 'belf', (.76, .52, .035), (x, -.04, .66), .010, 2)] + [box(M, 'belf', (.035, .55, .25), (x + k * .3625, -.04, .77), .014, 4) for k in (-1, 1)] + [turned(M, 'brs', [(0, 0), (.032, 0), (.034, .003), (.02, .004), (0, .001)], (x, .02, .678), None, 24)]
        P += [box(M, 'scrb', (.44, .60, .038), (s * .985, -.02, .885), .008, 2)] + [box(M, 'wal', (.40, .007, .003), (s * .985, -.24 + .075 * k, .9045), .001, 1) for k in range(7)]
        P += [box(M, 'pnt', (.42, .54, .80), (s * .985, .02, .46), .006, 2)] + [o for o in panel(M, 'pnt', .36, .62, s * .985, -.262, .14, .03, .06)] + [turned(M, 'brs', [(0, 0), (.008, 0), (.007, .014), (.016, .024), (.012, .034), (0, .036)], (s * .82, -.275, .52), RX(90), 14)]
        P += [box(M, 'pnt', (.79, .02, .55), (x, -.215, .36), .002, 1)] + panel(M, 'pnt', .345, .46, x - .186, -.252, .13, .025, .05) + panel(M, 'pnt', .345, .46, x + .186, -.252, .13, .025, .05) + [turned(M, 'brs', [(0, 0), (.007, 0), (.006, .012), (.014, .02), (.01, .03), (0, .032)], (x + k * .035, -.264, .40), RX(90), 12) for k in (-1, 1)]
    P += [box(M, 'cast', (W - .06, .50, .08), (0, .03, .04), .004, 1), box(M, 'pnt', (W - .5, .02, .84), (0, .27, .46), .002, 1), box(M, 'scrb', (W, .06, .06), (0, .30, .905), .008, 2)]
    P += [pipe(M, 'brs', [(-.62, .30, 1.10), (.62, .30, 1.10)], .013)]
    for s in (-1, 1):
        x = s * .385; P += [pipe(M, 'brs', [(s * .62, .30, .93), (s * .62, .30, 1.10)], .013), C.tube('tp', [(x, .30, 1.10), (x, .29, 1.25), (x, .20, 1.33), (x, .08, 1.30), (x, .03, 1.20)], radius=.013, mat=M['brs'], res=8, bevel_res=3), turned(M, 'brs', [(0, 0), (.02, 0), (.02, .02), (.015, .024), (0, .024)], (x, .03, 1.182), None, 18)]
        for k in (-1, 1): P += [turned(M, 'brs', [(0, 0), (.018, 0), (.016, .03), (.009, .035), (.009, .05), (0, .05)], (x + k * .12, .295, 1.10), RX(90), 16)] + [at(turned(M, 'brs', [(0, -.035), (.005, -.036), (.008, -.03), (.004, 0), (.008, .03), (.005, .036), (0, .035)], (0, 0, 0), None, 10), (x + k * .12, .25, 1.10), RY(a)) for a in (0, 90)] + [turned(M, 'belf', [(0, 0), (.009, 0), (0, .004)], (x + k * .12, .243, 1.10), RX(90), 12)]
    P += [turned(M, 'china', [(0, 0), (.07, 0), (.125, .014), (.128, .018), (.07, .006), (0, .006)], (.93, -.02, .91 + .007 * k), None, 32) for k in range(3)] + [turned(M, 'chblu', [(0, 0), (.04, 0), (.055, .05), (.045, .10), (.05, .15), (.046, .15), (.03, .02), (0, .02)], (-1.06, .08, .905), None, 26), box(M, 'ivl', (.30, .02, .26), (-.385, -.325, .70), .006, 2), box(M, 'burg', (.30, .021, .012), (-.385, -.325, .60), .001, 1)]
    return E(P, 'the kitchen sinks', dir=(-.4, -1, .5))


def wm_icebox():
    """a refrigerator built as an old oak ice chest: six panelled doors, brass strap hinges and lever latches, 1.5 wide, 2.15 high. Back at y .36"""
    M, P = Lz(), []; W = 1.5
    P += [box(M, 'walL', (W, .66, .12), (0, .01, .06), .01, 2), box(M, 'walL', (W - .02, .66, 1.86), (0, .03, 1.05), .012, 2)] + cornice(M, 'walL', W - .02, .62, 1.98, .15, .06, .05)
    for i, x in enumerate((-.49, 0, .49)):
        for z, h in ((.50, .72), (1.40, .98)):
            P += [box(M, 'walL', (.45, .045, h), (x, -.290, z), .008, 3)] + panel(M, 'walL', .45, h, x, -.343, z - h / 2, .034, .075)
            s = 1 if i < 2 else -1; hx = x + s * .20
            for k in (-1, 1): zz = z + k * h * .34; P += [box(M, 'brs', (.13, .008, .034), (x - s * .165, -.351, zz), .003, 2), turned(M, 'brs', [(0, -.03), (.010, -.03), (.010, .03), (0, .03)], (x - s * .228, -.345, zz), None, 12)] + [turned(M, 'brz', [(0, 0), (.005, 0), (0, .003)], (x - s * (.125 + .04 * j), -.355, zz), RX(90), 8) for j in range(3)]
            P += [box(M, 'brs', (.05, .012, .085), (hx, -.353, z), .005, 2), box(M, 'brs', (.022, .02, .15), (hx - s * .004, -.375, z - .03), .008, 3), turned(M, 'brs', [(0, 0), (.014, 0), (.012, .018), (0, .022)], (hx, -.358, z + .02), RX(90), 14)]
    P += [box(M, 'brs', (.26, .005, .07), (0, -.332, 1.935), .002, 1), turned(M, 'dial', [(0, 0), (.026, 0), (0, .002)], (0, -.336, 1.935), RX(90), 24)]
    return E(P, 'the ice chest', dir=(-.45, -1, .15))


def wm_dresser():
    """a painted kitchen dresser full of blue and white: 2.5 wide, 2.55 high. Back at y .3"""
    M, P = Lz(), []; W = 2.5; q = Q(31)
    P += [box(M, 'pnt', (W - .04, .54, .09), (0, .02, .045), .004, 1), box(M, 'pnt', (W, .56, .76), (0, .02, .47), .006, 2), box(M, 'scrb', (W + .06, .62, .042), (0, 0, .872), .012, 3), box(M, 'pnt', (W - .04, .02, 1.5), (0, .285, 1.64), .002, 1)] + cornice(M, 'pnt', W - .04, .30, 2.38, .16, .07, .14)
    for i in range(4):
        x = -W / 2 + .3125 + .625 * i; P += [box(M, 'pnt', (.585, .024, .165), (x, -.266, .745), .008, 3)] + panel(M, 'pnt', .585, .50, x, -.290, .13, .032, .07) + [C.tube('cp', [(x + k - .035, -.278, .745), (x + k - .03, -.305, .737), (x + k + .03, -.305, .737), (x + k + .035, -.278, .745)], radius=.006, mat=M['brs'], res=4, bevel_res=2) for k in (-.15, .15)] + [turned(M, 'brs', [(0, 0), (.007, 0), (.006, .012), (.015, .022), (.011, .032), (0, .034)], (x + (.255 if i % 2 == 0 else -.255), -.289, .42), RX(90), 14)]
    for x in (-W / 2 + .035, 0, W / 2 - .035): P.append(box(M, 'pnt', (.04, .28, 1.5), (x, .145, 1.64), .004, 1))
    def plate(x, y, z, r, tilt=-14):
        o = [turned(M, 'china', [(0, 0), (r * .55, 0), (r * .98, .014), (r, .018), (r * .58, .006), (0, .006)], (0, 0, 0), None, 36), turned(M, 'chblu', [(r * .74, .0115), (r * .86, .0150), (r * .95, .0172), (r * .93, .0178), (r * .74, .0122)], (0, 0, 0), None, 36), turned(M, 'chblu', [(0, .0064), (r * .28, .0064), (r * .30, .0072), (0, .0078)], (0, 0, 0), None, 10)]
        return [at(k, (x, y, z + r), RX(90 + tilt)) for k in o]
    for j, z in enumerate((1.36, 1.72, 2.06)):
        P += [box(M, 'pnt', (W - .06, .26, .022), (0, .15, z), .004, 2), box(M, 'pnt', (W - .06, .012, .03), (0, .022, z + .016), .003, 1)]
        for s in (-1, 1):
            n = 4; rr = .125 if j else .15
            for k in range(n): x = s * (.16 + .30 * k + .0); P += plate(x, .255, z + .012, rr if j < 2 else .115)
            if j == 1:
                for k in range(5): x = s * (.20 + .22 * k); P += [turned(M, 'china', [(0, 0), (.022, 0), (.024, .006), (.037, .035), (.041, .062), (.038, .062), (.02, .008), (0, .008)], (x, .085, z + .011), None, 22), turned(M, 'chblu', [(.0395, .048), (.0422, .056), (.0418, .061), (.0398, .058)], (x, .085, z + .011), None, 22), C.tube('ch', [(x + s * .038, .085, z + .064), (x + s * .062, .085, z + .058), (x + s * .058, .085, z + .034), (x + s * .034, .085, z + .034)], radius=.004, mat=M['china'], res=5, bevel_res=1)]
        # cups on hooks under the shelf
        if j == 1:
            for k in range(-5, 6):
                if k: x = k * .21; P += [C.tube('hk', [(x, .06, z - .011), (x, .06, z - .03), (x, .045, z - .036), (x, .038, z - .024)], radius=.0028, mat=M['brs'], res=4, bevel_res=1), at(turned(M, 'chblu' if k % 2 else 'china', [(0, 0), (.024, 0), (.04, .03), (.043, .068), (.04, .068), (.022, .008), (0, .008)], (0, 0, 0), None, 22), (x, .075, z - .085), RX(68))]
    P += [turned(M, 'china', [(0, 0), (.075, 0), (.08, .012), (.15, .08), (.17, .13), (.165, .13), (.07, .02), (0, .018)], (-.75, -.05, .893), None, 40), turned(M, 'chblu', [(.158, .10), (.1665, .118), (.1705, .13), (.160, .112)], (-.75, -.05, .893), None, 40)]
    for k in range(9): a, r = q.random() * TAU, .085 * math.sqrt(q.random()); P.append(at(turned(M, 'apr' if k % 3 else 'app', [(0, .006), (.018, 0), (.036, .022), (.037, .042), (.024, .064), (.008, .062), (0, .055)], (0, 0, 0), None, 18), (-.75 + r * math.cos(a), -.05 + r * math.sin(a), .955 + .035 * (k // 5)), RX(q.uniform(-25, 25)) @ RY(q.uniform(-25, 25))))
    P += [turned(M, 'belf', [(0, 0), (.075, 0), (.08, .01), (.08, .19), (.07, .205), (.07, .215), (.078, .22), (.06, .245), (.02, .25), (.018, .262), (.024, .272), (0, .282)], (.45 + .20 * k, .03, .893), None, 30, ) for k in range(3)] + [box(M, 'ink', (.07, .003, .03), (.45 + .20 * k, -.0515, 1.0), .001, 1) for k in range(3)]
    P += [turned(M, 'cop', [(0, 0), (.09, 0), (.10, .03), (.075, .17), (.06, .23), (.075, .27), (.07, .27), (.05, .22), (0, .02)], (0, -.02, .893), None, 32), C.tube('jh', [(.07, -.02, 1.13), (.15, -.02, 1.12), (.15, -.02, 1.02), (.09, -.02, .96)], radius=.008, mat=M['cop'], res=6, bevel_res=2)]
    return E(P, 'the kitchen dresser', dir=(-.4, -1, .15))


def wm_ktable():
    """the long scrubbed kitchen table with the morning's work on it: 3.0 x 1.15"""
    M, P = Lz(), []; L, W = 3.0, 1.15; q = Q(8)
    P += [box(M, 'scrb', (L - .184, W / 5 - .003, .05), (0, -W / 2 + W / 5 * (k + .5), .865), .006, 2) for k in range(5)] + [box(M, 'scrb', (.09, W, .052), (s * (L / 2 - .045), 0, .864), .006, 2) for s in (-1, 1)] + [box(M, 'pnt', (L - .26, .03, .15), (0, s * (W / 2 - .10), .765), .004, 1) for s in (-1, 1)] + [box(M, 'pnt', (.03, W - .22, .15), (s * (L / 2 - .13), 0, .765), .004, 1) for s in (-1, 1)]
    P += [turned(M, 'pnt', [(0, 0), (.035, 0), (.045, .03), (.03, .07), (.05, .13), (.055, .22), (.038, .42), (.056, .52), (.04, .56), (.058, .60), (.058, .84), (0, .84)], (sx * (L / 2 - .14), sy * (W / 2 - .12), 0), None, 26) for sx in (-1, 1) for sy in (-1, 1)]
    P += [box(M, 'pnt', (.52, .02, .11), (x, s * (W / 2 - .083), .765), .006, 2) for x in (-.8, .8) for s in (-1, 1)] + [turned(M, 'brs', [(0, 0), (.008, 0), (.007, .014), (.018, .026), (.013, .036), (0, .038)], (x, s * (W / 2 - .073), .765), RX(90 * s * -1), 14) for x in (-.8, .8) for s in (-1, 1)]
    P += [box(M, 'scrb', (L - .5, W - .36, .03), (0, 0, .20), .005, 1)] + [turned(M, 'belf', [(0, 0), (.13, 0), (.15, .03), (.15, .26), (.13, .31), (.10, .33), (.105, .35), (0, .35)], (x, 0, .215), None, 30) for x in (-.9, -.5)] + [turned(M, 'cop', [(0, 0), (.17, 0), (.24, .10), (.26, .18), (.25, .18), (.16, .02), (0, .02)], (.6, 0, .215), None, 40)]
    t = .891
    P += [box(M, 'walL', (.52, .34, .028), (-.85, -.05, t + .014), .008, 3)]
    b = [C.softbox('lf', (.30, .15, .12), radius=.055, step=.022, mat=M['bread'], loc=(-.90, .0, t + .082))]; P += b + [at(C.softbox('sl', (.022, .14, .11), radius=.009, step=.02, mat=M['ivl']), (-.70 + .04 * k, 0, t + .055 - .012 * k), RY(28 + 22 * k)) for k in range(2)]
    P += [box(M, 'steel', (.20, .028, .002), (-.80, -.17, t + .030), 0, 1), box(M, 'wal', (.11, .024, .018), (-.955, -.17, t + .036), .006, 2)]
    P += [turned(M, 'belf', [(0, 0), (.09, 0), (.095, .01), (.17, .10), (.185, .15), (.178, .15), (.085, .02), (0, .018)], (-.18, .10, t), None, 40), turned(M, 'ivl', [(0, .085), (.10, .075), (.155, .068)], (-.18, .10, t), None, 30), C.tube('wsp', [(-.12, .08, t + .07), (.02, .02, t + .17), (.12, -.02, t + .235)], radius=.008, mat=M['scrb'], res=4, bevel_res=2)]
    P += [at(turned(M, 'scrb', [(0, -.21), (.011, -.21), (.014, -.19), (.010, -.17), (.010, -.155), (.028, -.15), (.028, .15), (.010, .155), (.010, .17), (.014, .19), (.011, .21), (0, .21)], (0, 0, 0), None, 22), (-.16, -.24, t + .028), RZ(12) @ RY(90))]
    P += [turned(M, 'cop', [(0, 0), (.10, 0), (.105, .008), (.19, .06), (.20, .075), (.19, .073), (.10, .012), (0, .010)], (.45, .05, t), None, 40)]
    for k in range(8): a, r = TAU * k / 8, (.105 if k < 7 else 0); P.append(at(turned(M, 'oni' if k % 3 else 'apr', [(0, 0), (.022, .003), (.040, .026), (.036, .050), (.012, .064), (.004, .082), (0, .083)], (0, 0, 0), None, 16), (.45 + r * math.cos(a), .05 + r * math.sin(a), t + .028 + (.03 if k == 7 else 0)), RX(q.uniform(-30, 30)) @ RY(q.uniform(-30, 30))))
    P += [turned(M, 'brs', [(0, 0), (.055, 0), (.05, .012), (.014, .025), (.011, .20), (.018, .22), (0, .24)], (1.05, 0, t), None, 24), box(M, 'brs', (.40, .010, .014), (1.05, 0, t + .21), .003, 1)] + [o for s, dz in ((-1, .075), (1, .085)) for o in [turned(M, 'brs', [(0, 0), (.05, .004), (.085, .02), (.082, .021), (.045, .008), (0, .005)], (1.05 + s * .195, 0, t + dz), None, 30)] + [pipe(M, 'brs', [(1.05 + s * .195, 0, t + .21), (1.05 + s * .195 + .08 * math.cos(a), .08 * math.sin(a), t + dz + .02)], .0018) for a in (0, TAU / 3, TAU * 2 / 3)]]
    P += [box(M, 'bk1', (.19, .25, .035), (.98, -.34, t + .018), .004, 1), box(M, 'page', (.185, .24, .028), (.984, -.342, t + .018), .001, 1)]
    return E(P, 'the scrubbed table', dir=(-.5, -1, .55))


def wm_copper():
    """an iron rack of copper pans on four chains, over the table: 2.1 x .7, hangs from z 2.85"""
    M, P = Lz(), []; z0 = .62; a, b = 1.05, .35
    ring = [(a * (abs(math.cos(t)) ** .55) * (1 if math.cos(t) >= 0 else -1), b * (abs(math.sin(t)) ** .55) * (1 if math.sin(t) >= 0 else -1), z0) for t in [TAU * k / 40 for k in range(41)]]
    P += [pipe(M, 'cast', ring, .013), pipe(M, 'cast', [(x, y, z + .10) for x, y, z in ring], .008)] + [box(M, 'cast', (.024, 2 * b, .008), (x, 0, z0), .002, 1) for x in (-.7, -.35, 0, .35, .7)] + [box(M, 'cast', (2 * a, .024, .008), (0, y, z0 - .004), .002, 1) for y in (-.12, .12)] + [pipe(M, 'cast', [(x, y, z), (x, y, z + .1)], .006) for x, y, z in ring[::4]]
    for x in (-.8, .8):
        for y in (-.27, .27): P += [at(o, (x, y, 0), None) for o in links(M, 'cast', z0 + .02, 2.78, .024)] + [turned(M, 'cast', [(0, 0), (.035, 0), (.04, .012), (.012, .02), (.012, .05), (0, .07)], (x, y, 2.85), RX(180), 16)]
    q = Q(17); S = [(.15, .11), (.13, .10), (.115, .09), (.10, .08), (.085, .07), (.07, .06)]
    for k, (r, h) in enumerate(S): x = -.90 + .335 * k; P += hungpan(M, r, h, x, -b + .01, z0 - .05, 90 + q.uniform(-14, 14))
    for k, (r, h) in enumerate(((.16, .045), (.14, .04), (.12, .04), (.12, .10), (.10, .085))): x = -.80 + .40 * k; P += hungpan(M, r, h, x, b - .01, z0 - .05, -90 + q.uniform(-14, 14))
    for x, y, m in ((-.52, .0, 'cop'), (-.14, .02, 'tinl'), (.2, .0, 'brs')): P += [C.tube('hk', [(x, y, z0), (x, y, z0 - .03), (x + .012, y, z0 - .05), (x, y, z0 - .06)], radius=.0035, mat=M['cast'], res=4, bevel_res=1), pipe(M, m, [(x, y, z0 - .06), (x, y, z0 - .34)], .006), turned(M, m, [(0, 0), (.03, .005), (.048, .035), (.045, .036), (.028, .009), (0, .005)], (x + .03, y, z0 - .375), None, 22)]
    for x in (.55, .84):   # herbs drying
        for k in range(16): t = q.random() * TAU; P.append(C.tube('hb', [(x, 0, z0 - .03), (x + .02 * math.cos(t), .02 * math.sin(t), z0 - .14), (x + (.045 + .03 * q.random()) * math.cos(t), (.045 + .03 * q.random()) * math.sin(t), z0 - .30 - q.random() * .07)], radius=.0065, mat=M['herb'], res=3, bevel_res=1))
        P.append(turned(M, 'ivl', [(.013, 0), (.016, .006), (.013, .012)], (x, 0, z0 - .10), None, 12))
    return E(P, 'copper over the table', dir=(-.5, -1, -.12))


# ------------------------------------------------------------------------------------------ carpets
def _rug(M, name, W, H, field, bord, iv, gold, acc, seed, central=True):
    """a hand-knotted carpet: scrolling vines and palmettes on a field, a lobed medallion with pendants, corners to match, a wide border between two guards"""
    import numpy as np
    def grain(sd, c, k):
        r = np.random.default_rng(sd); z = c.shape[0]; n = np.kron(r.random((z // 4, z // 4)), np.ones((4, 4))) * .5 + r.random((z, z)) * .5; return np.clip(c * (1 - k / 2 + k * n[..., None]), 0, 1)
    def tex_rug(nm, w, d, fn, size):
        o = C.rbox('rug', (w, d, .016), (0, 0, .008), None, bev=.006, segs=3, uv=None); me = o.data; uv = me.uv_layers[0] if me.uv_layers else me.uv_layers.new(name='UVMap')
        for l in me.loops: co = me.vertices[l.vertex_index].co; uv.data[l.index].uv = (co.x / w + .5, co.y / d + .5)
        me.materials.clear(); me.materials.append(C.pbr(nm, rough=.98, maps={'Color': C.gen_map(nm + '_v1', size, fn)})); return [o]
    A = lambda c: np.array(c, dtype=np.float32); cF, cB, cI, cG, cA = map(A, (field, bord, iv, gold, acc))
    def art(u, v):
        x, y = (u - .5) * W, (v - .5) * H; ax, ay = np.abs(x), np.abs(y); e = np.minimum(W / 2 - ax, H / 2 - ay); c = np.ones(u.shape + (3,), dtype=np.float32) * cF
        def put(m, q):
            nonlocal c; c = np.where(m[..., None], q, c)
        def flower(gx, gy, r, n, a, b, d):
            rr, th = np.hypot(gx, gy), np.arctan2(gy, gx); put(rr < r * (1 + .22 * np.cos(n * th)), a); put(rr < r * .68 * (1 + .25 * np.cos(n * th)), b); put(rr < r * .30, d)
        # the field: two families of vines crossing, a palmette where they meet, buds between
        k = .46
        for s1 in (1, -1):
            ph = np.sin(ax / k * math.pi + (0 if s1 > 0 else math.pi)) * .11; t = ((ay + ph) / k) % 1 - .5; put(np.abs(t) < .020, cG)
            lf = np.abs(((ax / k * 4) % 1) - .5); put((np.abs(np.abs(t) - .075) < .045 * np.sqrt(np.clip(1 - (lf / .36) ** 2, 0, 1))) & (lf < .36), cA)
        gx, gy = (ax / k) % 1 - .5, (ay / k) % 1 - .5; flower(gx, gy, .17, 8, cI, cB, cG); hx, hy = (ax / k + .5) % 1 - .5, (ay / k + .5) % 1 - .5; flower(hx, hy, .115, 5, cB, cI, cG)
        if central:
            S = min(W, H); mx, my = x / (S * .36), y / (S * .30); d, th = np.hypot(mx, my), np.arctan2(my, mx); lob = 1 + .055 * np.abs(np.cos(8 * th)) ** .6
            for s in (-1, 1):   # the pendants
                px, py = (x - s * S * .47) / (S * .085), y / (S * .055); pd = np.hypot(px, py) * (1 + .18 * np.clip(s * px, 0, 1)); put(pd < 1.12, cI); put(pd < 1.0, cB); put(pd < .5, cG)
            for q, col in ((1.045, cI), (1.0, cB), (.76, cI), (.735, cF), (.44, cI), (.415, cB), (.17, cG)): put(d < q * lob, col)
            pet = np.abs(((th / TAU * 16) % 1) - .5) * 2; put((d > .80) & (d < .97) & (pet < .62 * np.sin(np.clip((d - .80) / .17, 0, 1) * math.pi)), cG); put((d > .83) & (d < .93) & (pet < .26), cI)
            put((d > .47) & (d < .71) & (pet < .55 * np.sin(np.clip((d - .47) / .24, 0, 1) * math.pi)), cI); put((d > .52) & (d < .66) & (pet < .26), cA); pt = np.abs(((th / TAU * 8) % 1) - .5) * 2; put((d > .20) & (d < .38) & (pt < .5 * np.sin(np.clip((d - .20) / .18, 0, 1) * math.pi)), cI)
            cx, cy = (W / 2 - .52 - ax) / (S * .27), (H / 2 - .52 - ay) / (S * .23); cd, ct = np.hypot(np.maximum(cx, 0), np.maximum(cy, 0)), np.arctan2(np.maximum(cy, 1e-6), np.maximum(cx, 1e-6)); cl = 1 + .06 * np.abs(np.cos(8 * ct)) ** .6; inn = e > .50
            for q, col in ((1.05, cI), (1.0, cB), (.62, cI), (.585, cF)): put(inn & (cd < q * cl), col)
            cp = np.abs(((ct / TAU * 24) % 1) - .5) * 2; put(inn & (cd > .68) & (cd < .94) & (cp < .6 * np.sin(np.clip((cd - .68) / .26, 0, 1) * math.pi)), cG)
        for lo, hi, col in ((0, .035, cB), (.035, .05, cI), (.05, .115, cA), (.115, .13, cI), (.13, .40, cB), (.40, .415, cI), (.415, .48, cA), (.48, .50, cG)): put((e >= lo) & (e < hi), col)
        long = (W / 2 - ax) > (H / 2 - ay); s = np.where(long, x, y); Ls = np.where(long, W, H) - .53; n = np.round(Ls / .30); q = Ls / n   # whole flowers from corner to corner
        g1, g2 = ((s / q + n / 2) % 1) - .5, (e - .265) / q; B = (e > .14) & (e < .39)
        def putb(m, col): put(B & m, col)
        putb(np.abs(g2 - .17 * np.sin(TAU * (s / q + n / 2) / 1)) < .035, cG); rr, th = np.hypot(g1, g2), np.arctan2(g2, g1)
        putb(rr < .33 * (1 + .16 * np.cos(8 * th)), cI); putb(rr < .25 * (1 + .18 * np.cos(8 * th)), cF); putb(rr < .13, cG); putb(rr < .06, cI); g3 = np.abs(g1) - .5; putb(np.hypot(g3 * 1.2, g2 * .75) < .10, cA)
        for m0, m1 in ((.05, .115), (.415, .48)): mid = (m0 + m1) / 2; z = np.abs(((s / .085) % 1) - .5) + np.abs(e - mid) / .085; put((e > m0) & (e < m1) & (z < .30), cI); put((e > m0) & (e < m1) & (z < .14), cB)
        ab = 1 + .05 * np.sin(y * 9.0 + 1.3 * np.sin(y * 2.7)) + .03 * np.sin(y * 23)   # the dye runs a little lighter and darker, knot row by knot row
        return grain(seed, c * (ab * (.95 + .05 * np.sin(y * 520)))[..., None], .26)
    P = tex_rug(name, W, H, art, 2048); q = Q(seed)
    for s in (-1, 1):
        n = int(H / .028); P += [at(box(M, 'ivl', (.075, .011, .004), (0, 0, 0), 0, 1), (s * (W / 2 + .034), -H / 2 + .014 + H * k / n, .004), RZ(q.uniform(-9, 9))) for k in range(n)]
    return P, 'a hand-knotted carpet', {'origin': (0, 0, 0)}


def wm_rug_hall(): return _rug(Lz(), 'wm_rughall', 6.2, 4.4, (.215, .024, .026), (.026, .036, .085), (.62, .54, .40), (.44, .27, .09), (.085, .125, .085), 41)
def wm_rug_draw(): return _rug(Lz(), 'wm_rugdraw', 5.2, 3.7, (.52, .46, .345), (.070, .135, .115), (.68, .62, .49), (.46, .31, .13), (.33, .105, .085), 42)
def wm_rug_green(): return _rug(Lz(), 'wm_ruggreen', 3.8, 2.7, (.055, .100, .060), (.36, .30, .20), (.60, .54, .42), (.44, .29, .11), (.24, .045, .040), 44)
def wm_rug_plum(): return _rug(Lz(), 'wm_rugplum', 3.8, 2.7, (.120, .045, .115), (.050, .045, .085), (.60, .54, .44), (.44, .29, .12), (.10, .15, .12), 45)
def wm_rug_bed(): return _rug(Lz(), 'wm_rugbed', 5.0, 3.6, (.060, .085, .135), (.30, .265, .20), (.60, .55, .44), (.42, .30, .13), (.20, .045, .045), 43)


# ------------------------------------------------------------------------------------------ windows, bathrooms, bedrooms
F.Lazy.MAKE.update({
    'vred': lambda: C.pbr('wm_velvet_red', asset='Fabric026', tint=(.23, .022, .030), mix=.95, rough=.82, normal=.22, size=512), 'vgrn': lambda: C.pbr('wm_velvet_green', asset='Fabric026', tint=(.030, .085, .062), mix=.95, rough=.82, normal=.22, size=512),
    'vblu': lambda: C.pbr('wm_velvet_blue', asset='Fabric026', tint=(.045, .075, .14), mix=.95, rough=.82, normal=.22, size=512), 'vgld': lambda: C.pbr('wm_velvet_gold', asset='Fabric026', tint=(.36, .235, .085), mix=.95, rough=.82, normal=.22, size=512),
    'lbur': lambda: C.pbr('wm_wool_burgundy', asset='Fabric026', tint=(.20, .020, .030), mix=.95, rough=.95, normal=.5, size=512), 'plum': lambda: C.pbr('wm_plum', asset='Fabric048', tint=(.105, .032, .11), mix=.95, rough=.88, normal=.7, size=512), 'grnw': lambda: C.pbr('wm_green_wool', asset='Fabric048', tint=(.040, .085, .050), mix=.95, rough=.9, normal=.7, size=512),
    'enw': lambda: flat('wm_enamel_white', (.85, .84, .80), .10, coat=1.), 'enk': lambda: flat('wm_enamel_black', (.020, .021, .024), .14, coat=1.), 'net': lambda: flat('wm_net', (.86, .83, .74), .95, alpha=.42), 'silk': lambda: glow('wm_silk_shade', (.93, .80, .56), (1., .70, .36), .55), 'dsk': lambda: flat('wm_desk_leather', (.035, .10, .060), .5)})


def _drape(m, H, fringe='brs'):
    """a window dressed: a brass pole on two brackets, a swagged pelmet, a heavy velvet curtain drawn back each side, net across the glass. 2.4 wide, its back at y .16"""
    M, P = Lz(), []; W = 2.40; top = H - .06; tb = 1.12
    P += [turned(M, 'brs', [(0, -W / 2 - .02), (.017, -W / 2 - .02), (.017, W / 2 + .02), (0, W / 2 + .02)], (0, .02, top), RY(90), 18)] + [turned(M, 'brs', [(0, 0), (.022, .004), (.022, .016), (.012, .026), (.030, .045), (.036, .068), (.028, .092), (.010, .108), (0, .112)], (s * (W / 2 + .015), .02, top), RY(90 * s), 18) for s in (-1, 1)] + [pipe(M, 'brs', [(s * 1.08, .16, top - .03), (s * 1.08, .02, top - .03), (s * 1.08, .02, top - .012)], .009) for s in (-1, 1)]
    for s in (-1, 1):
        n = 110; f = lambda i, amp, sh: amp * (math.sin(i * .62 + sh) + .35 * math.sin(i * 1.27 + 1.3 * sh)); rows = []
        # x0..x1 = the curtain's inner and outer edge at each height; the folds gather where the rope holds it
        for z, x0, amp in ((top - .015, .34, .024), (top - .30, .35, .036), (top - .9, .42, .042), (2.05, .54, .044), (1.55, .70, .040), (tb + .10, .84, .026), (tb, .87, .020), (tb - .12, .84, .028), (.75, .78, .040), (.35, .75, .046), (.03, .74, .048)):
            x1 = 1.185 if abs(z - tb) > .2 else 1.16; rows.append([(s * (x0 + (x1 - x0) * i / n), .02 + f(i, amp, z * .35) - (.05 * math.sin(math.pi * i / n) if abs(z - tb) < .15 else 0), z) for i in range(n + 1)])
        o = C.loft('cu', rows, M[m], closed=False, uv=1.0); C.solidify(o, .008, 0); P.append(o)
        P.append(C.loft('fr', [[(p[0] - s * .004 * (j == 0), p[1] - .007, p[2]) for p in (r[:3])] for j, r in enumerate(rows)], M['vgld' if fringe == 'brs' else fringe], closed=False, uv=1.0))   # a band down the leading edge
        P.append(C.tube('rp', [(s * 1.19, .15, tb + .06), (s * 1.17, -.02, tb + .01), (s * 1.02, -.075, tb - .005), (s * .88, -.045, tb), (s * .855, .03, tb + .01), (s * .95, .085, tb + .02), (s * 1.17, .15, tb + .06)], radius=.012, mat=M['vgld'], res=6, bevel_res=3))
        P += [turned(M, 'vgld', [(0, .10), (.012, .10), (.020, .085), (.020, .07), (.012, .06), (.026, .045), (.034, -.10), (0, -.10)], (s * 1.02, -.095, tb - .13), None, 16), pipe(M, 'vgld', [(s * 1.02, -.085, tb - .01), (s * 1.02, -.095, tb - .04)], .006)]
    # the pelmet: three swags and a tail each side
    for k in range(3):
        a, b = -1.17 + .78 * k, -1.17 + .78 * (k + 1); R = []
        for j in range(9): v = j / 8; R.append([(a + (b - a) * (.5 + (u / 24 - .5) * (1 - .10 * v)), -.045 - .055 * math.sin(math.pi * u / 24) * (.4 + .6 * v) - .012 * math.sin(j * 2.6), top + .02 - .02 * v - (.44 * v) * math.sin(math.pi * u / 24) ** .8) for u in range(25)])
        o = C.loft('sw', R, M[m], closed=False, uv=1.0); C.solidify(o, .008, 0); P += [o, C.tube('sf', [(x, y - .006, z - .004) for x, y, z in R[-1][::3]], radius=.011, mat=M['vgld'], res=3, bevel_res=2)]
    for s in (-1, 1):
        R = [[(s * (1.205 - w * q / 14), -.055 - .022 * (q % 2) - .02, (top + .02 if j == 0 else top - .30 - .05 * j - .42 * (1 - q / 14) * j / 2)) for q in range(15)] for j, w in ((0, .20), (1, .22), (2, .24))]
        o = C.loft('tl', R, M[m], closed=False, smooth=False, uv=1.0); C.solidify(o, .007, 0); P.append(o)
    P.append(C.loft('nt', [[(-.86 + 1.72 * i / 120, .105 + .012 * math.sin(i * .8), z) for i in range(121)] for z in (top - .05, .30)], M['net'], closed=False, uv=1.0))
    return E(P, 'curtains', dir=(-.35, -1, .05))


def wm_drape_red(): return _drape('vred', 4.22)
def wm_drape_green(): return _drape('vgrn', 4.22)
def wm_drape_oak(): return _drape('vgld', 4.22, 'vred')
def wm_up_blue(): return _drape('vblu', 3.42)
def wm_up_red(): return _drape('vred', 3.42)
def wm_up_green(): return _drape('vgrn', 3.42)


def wm_tub():
    """a cast-iron roll-top bath on four brass feet, 1.85 x .84, with a brass telephone mixer on two tall pipes. Its back (long side) at y .46"""
    M, P = Lz(), []; a, b, H = .925, .40, .64; N = 64; fl = .012
    def ring(k, z, dx=0): return [(dx + a * k * (abs(math.cos(t)) ** .72) * (1 if math.cos(t) >= 0 else -1), b * k * (abs(math.sin(t)) ** .80) * (1 if math.sin(t) >= 0 else -1), z + (.10 * max(0, -math.cos(t)) ** 3 * (z - .16) / .48 if z > .16 else 0)) for t in [TAU * q / N for q in range(N)]]
    P.append(C.loft('ou', [ring(k, z) for k, z in ((.50, .155), (.66, .165), (.78, .21), (.86, .31), (.905, .43), (.925, .55), (.93, .60))], M['enk'], cap_start=True))
    P.append(C.loft('ro', [ring(k, z) for k, z in ((.93, .598), (.965, .600), (.995, .612), (1.0, .630), (.985, .648), (.955, .650), (.925, .636), (.90, .60), (.875, .45), (.83, .32), (.74, .235), (.58, .205), (.1, .20))], M['enw'], cap_end=True))
    P += [turned(M, 'brs', [(0, 0), (.032, 0), (.03, .005), (0, .004)], (.52, 0, .207), None, 24), turned(M, 'brs', [(0, 0), (.036, 0), (.034, .006), (0, .006)], (.745, 0, .50), RY(-80), 24)]
    for sx in (-1, 1):
        for sy in (-1, 1): P += [C.tube('ft', [(sx * .60, sy * .235, .170), (sx * .660, sy * .290, .165), (sx * .69, sy * .325, .125), (sx * .685, sy * .315, .06), (sx * .710, sy * .340, .025)], radius=.044, mat=M['brs'], res=8, bevel_res=4, taper=[1.0, 1.15, .75, .65, .9]), turned(M, 'brs', [(0, 0), (.036, 0), (.046, .014), (.040, .034), (.018, .044), (0, .046)], (sx * .715, sy * .345, 0), None, 18)] + [C.tube('tw', [(sx * .705, sy * .335, .035), (sx * (.755 + .006 * k), sy * (.345 + .03 * (k + 1)), .020), (sx * (.768 + .004 * k), sy * (.35 + .036 * (k + 1)), .006)], radius=.011, mat=M['brs'], res=4, bevel_res=2) for k in (-1, 0, 1)]
    for s in (-1, 1): P += [pipe(M, 'brs', [(s * .085, .445, 0), (s * .085, .445, .80)], .013), turned(M, 'brs', [(0, 0), (.032, 0), (.032, .006), (.018, .016), (0, .016)], (s * .085, .445, 0), None, 20), turned(M, 'brs', [(0, 0), (.02, 0), (.022, .03), (.013, .04), (.013, .05), (0, .05)], (s * .13, .43, .80), RY(90 * s), 16)] + [at(turned(M, 'brs', [(0, -.04), (.006, -.041), (.009, -.034), (.0045, 0), (.009, .034), (.006, .041), (0, .04)], (0, 0, 0), None, 10), (s * .185, .43, .80), RX(q)) for q in (0, 90)]
    P += [pipe(M, 'brs', [(-.13, .435, .80), (.13, .435, .80)], .018), C.tube('sp', [(0, .43, .80), (0, .39, .815), (0, .34, .80), (0, .315, .745)], radius=.016, mat=M['brs'], res=6, bevel_res=3), pipe(M, 'brs', [(0, .435, .80), (0, .435, .90)], .010), C.tube('cr', [(-.06, .435, .925), (-.03, .435, .90), (.03, .435, .90), (.06, .435, .925)], radius=.006, mat=M['brs'], res=5, bevel_res=2), C.tube('hs', [(-.12, .435, .935), (.09, .435, .935), (.135, .42, .92), (.155, .40, .895)], radius=.011, mat=M['belf'], res=6, bevel_res=3), turned(M, 'brs', [(0, 0), (.014, .002), (.032, .03), (.034, .036), (0, .036)], (.150, .405, .905), RX(35) @ RY(155), 20), C.tube('hz', [(-.12, .435, .935), (-.20, .43, .87), (-.19, .42, .66), (-.09, .43, .60), (-.02, .435, .68), (0, .435, .78)], radius=.007, mat=M['brs'], res=8, bevel_res=2)]
    P += [box(M, 'walL', (.13, .80, .022), (-.15, 0, .667), .005, 2), box(M, 'ivl', (.07, .10, .032), (-.15, -.12, .694), .012, 3), turned(M, 'cop', [(0, 0), (.03, 0), (.034, .07), (.031, .07), (.027, .004), (0, .004)], (-.15, .14, .678), None, 20)]
    P.append(C.softbox('tw', (.34, .035, .40), radius=.016, step=.03, mat=M['ivl'], loc=(.30, -.41, .46)))
    return E(P, 'the roll-top bath', dir=(-.5, -1, .5))


def wm_wash():
    """a mahogany washstand with a marble top, a bowl let into it, brass cross taps, a splash and an oval mirror between two lamps. 1.2 wide, back at y .28"""
    M, P = Lz(), []; W = 1.2; T = .84
    P += [box(M, 'whm', (W, .56, .035), (0, 0, T), .010, 3), box(M, 'whm', (W, .022, .20), (0, .268, T + .115), .006, 2), box(M, 'wal', (W - .06, .48, .17), (0, .015, T - .105), .006, 2), box(M, 'wal', (W - .08, .46, .03), (0, .015, .17), .008, 2)] + [turned(M, 'wal', [(0, 0), (.022, 0), (.03, .03), (.018, .06), (.03, .11), (.034, .20), (.024, .36), (.036, .52), (.022, .56), (.036, .60), (.036, .68), (0, .68)], (sx * (W / 2 - .06), .015 + sy * .20, 0), None, 22) for sx in (-1, 1) for sy in (-1, 1)]
    P += [box(M, 'walL', (.46, .014, .11), (s * .27, -.23, T - .105), .005, 2) for s in (-1, 1)] + [turned(M, 'brs', [(0, 0), (.007, 0), (.006, .012), (.015, .022), (.011, .032), (0, .034)], (s * .27, -.236, T - .105), RX(90), 14) for s in (-1, 1)]
    P += [turned(M, 'enw', [(.205, .012), (.212, .019), (.205, .023), (.195, .019), (.18, -.03), (.13, -.085), (.05, -.105), (0, -.107)], (0, -.045, T + .012), None, 48), turned(M, 'brs', [(0, 0), (.02, 0), (.018, .004), (0, .003)], (0, -.045, T - .093), None, 18)]
    P += [C.tube('sp', [(0, .19, T + .015), (0, .19, T + .13), (0, .15, T + .175), (0, .08, T + .165), (0, .06, T + .125)], radius=.011, mat=M['brs'], res=7, bevel_res=3), turned(M, 'brs', [(0, 0), (.026, 0), (.026, .006), (.014, .016), (0, .016)], (0, .19, T + .017), None, 20)]
    for s in (-1, 1): P += [turned(M, 'brs', [(0, 0), (.024, 0), (.024, .006), (.012, .016), (.012, .05), (.017, .055), (.012, .066), (0, .068)], (s * .13, .19, T + .017), None, 18)] + [at(turned(M, 'brs', [(0, -.036), (.005, -.037), (.008, -.03), (.004, 0), (.008, .03), (.005, .037), (0, .036)], (0, 0, 0), None, 10), (s * .13, .19, T + .076), RZ(q) @ RX(90)) for q in (20, 110)]
    el = lambda rx, rz, y: [(rx * math.cos(TAU * q / 56), y, 1.50 + rz * math.sin(TAU * q / 56)) for q in range(56)]
    P += [C.loft('mr', [el(.27, .37, .262)], M['mir'], cap_end=True) if 0 else C.loft('mr', [el(.001, .001, .258), el(.275, .375, .258)], M['mir']), C.loft('mf', [el(rx, rz, y) for rx, rz, y in ((.268, .368, .262), (.268, .368, .238), (.285, .385, .222), (.31, .41, .232), (.325, .425, .255), (.325, .425, .28))], M['wal'])]
    for s in (-1, 1): P += [turned(M, 'brs', [(0, 0), (.04, 0), (.036, .012), (.012, .02), (0, .022)], (s * .47, .275, 1.46), RX(90), 22), C.tube('ar', [(s * .47, .26, 1.46), (s * .47, .19, 1.44), (s * .47, .16, 1.48), (s * .47, .16, 1.53)], radius=.007, mat=M['brs'], res=6, bevel_res=2), turned(M, 'brs', [(0, 0), (.028, .004), (.032, .014), (0, .016)], (s * .47, .16, 1.525), None, 18), turned(M, 'silk', [(.030, 0), (.055, .03), (.06, .07), (.045, .115), (.030, .13), (.028, .13), (.043, .113), (.057, .07), (.052, .031), (.028, .002)], (s * .47, .16, 1.54), None, 26)]
    P += [turned(M, 'cop', [(0, 0), (.03, 0), (.034, .075), (.031, .075), (.027, .004), (0, .004)], (-.44, -.05, T + .018), None, 22), box(M, 'ivl', (.075, .05, .022), (.40, -.07, T + .030), .010, 3), box(M, 'enw', (.11, .08, .01), (.40, -.07, T + .023), .004, 2), C.softbox('tl', (.30, .035, .30), radius=.016, step=.03, mat=M['ivl'], loc=(0, -.262, .56)), pipe(M, 'brs', [(-.42, -.255, .715), (.42, -.255, .715)], .007)] + [pipe(M, 'brs', [(s * .42, -.215, .715), (s * .42, -.255, .715)], .007) for s in (-1, 1)]
    return E(P, 'a marble washstand', dir=(-.45, -1, .25))


def wm_wc():
    """a china pan with a mahogany seat under a high iron cistern, a brass flush pipe, a chain with a china pull. Back at y .37, 2.15 high"""
    M, P = Lz(), []; N = 44
    eg = lambda a, b0, b1, y, z: [(a * math.cos(TAU * q / N), y + (b0 if math.sin(TAU * q / N) < 0 else b1) * math.sin(TAU * q / N), z) for q in range(N)]
    P += [C.loft('pn', [eg(a, f, k, y, z) for a, f, k, y, z in ((.115, .16, .17, .06, 0), (.12, .165, .175, .06, .02), (.095, .13, .15, .06, .06), (.09, .12, .16, .06, .15), (.13, .19, .17, .02, .26), (.178, .255, .19, -.02, .36), (.185, .265, .195, -.02, .395), (.18, .26, .19, -.02, .405), (.145, .215, .15, -.02, .400), (.13, .19, .13, -.02, .33), (.06, .08, .07, 0, .22), (.01, .01, .01, 0, .21))], M['enw'], cap_start=True), C.loft('st', [eg(a, f, k, -.02, z) for a, f, k, z in ((.125, .19, .13, .408), (.19, .27, .205, .408), (.196, .277, .21, .418), (.19, .27, .205, .430), (.13, .195, .135, .430), (.122, .186, .126, .418), (.125, .19, .13, .408))], M['walL'])]
    P += [at(C.loft('ld', [eg(a, f, k, -.02, z) for a, f, k, z in ((.01, .01, .01, 0), (.19, .27, .20, 0), (.196, .277, .207, .009), (.19, .27, .20, .018), (.01, .01, .01, .020))], M['walL']), (0, .222, .46), RX(-97) @ Matrix.Translation((0, -.185, 0)))] + [turned(M, 'brs', [(0, -.03), (.012, -.03), (.012, .03), (0, .03)], (s * .075, .178, .428), RY(90), 14) for s in (-1, 1)]
    P += [box(M, 'enw', (.50, .19, .30), (0, .265, 1.94), .018, 4), box(M, 'walL', (.54, .23, .028), (0, .255, 2.105), .008, 3), box(M, 'enw', (.30, .006, .12), (0, .168, 1.94), .012, 3)] + [o for s in (-1, 1) for o in [C.tube('bk', [(s * .19, .355, 1.62), (s * .19, .34, 1.72), (s * .19, .25, 1.76), (s * .19, .19, 1.785)], radius=.011, mat=M['brs'], res=6, bevel_res=3), pipe(M, 'brs', [(s * .19, .355, 1.60), (s * .19, .355, 1.79)], .010)]]
    P += [C.tube('fp', [(0, .27, 1.80), (0, .30, 1.70), (0, .315, 1.5), (0, .315, .52), (0, .27, .40), (0, .17, .36)], radius=.019, mat=M['brs'], res=8, bevel_res=4), turned(M, 'brs', [(0, 0), (.032, 0), (.032, .025), (0, .025)], (0, .315, 1.1), None, 18), turned(M, 'brs', [(0, 0), (.032, 0), (.032, .03), (0, .03)], (0, .27, 1.765), None, 18)]
    P += [pipe(M, 'brs', [(.25, .235, 2.03), (.31, .235, 2.03), (.33, .235, 2.005)], .006)] + [at(o, (.33, .235, 0), None) for o in links(M, 'brs', 1.36, 2.0, .010)] + [turned(M, 'belf', [(0, 0), (.012, .004), (.017, .03), (.011, .07), (.013, .10), (.007, .112), (0, .114)], (.33, .235, 1.25), None, 18)]
    return E(P, 'the water closet', dir=(-.6, -1, .3))


def wm_shower():
    """a brass needle shower: three curved hoops of pipe under a rose the size of a plate, on a marble tray, a glass screen each side. 1.3 x 1.0, back at y .5"""
    M, P = Lz(), []; P += [box(M, 'whm', (1.3, 1.0, .07), (0, 0, .035), .012, 3), box(M, 'blm', (1.14, .84, .006), (0, 0, .071), .002, 1), turned(M, 'brs', [(0, 0), (.055, 0), (.052, .004), (0, .004)], (0, 0, .075), None, 28)]
    for s in (-1, 1): P += [pipe(M, 'brs', [(s * .30, .42, .07), (s * .30, .42, 2.05)], .016), box(M, 'gls', (.010, .92, 1.95), (s * .625, 0, 1.05), .002, 1)] + [pipe(M, 'brs', [(s * .625, y, .07), (s * .625, y, 2.04)], .010) for y in (-.46, .46)] + [pipe(M, 'brs', [(s * .625, -.46, 2.04), (s * .625, .46, 2.04)], .010)] + [turned(M, 'brs', [(0, 0), (.035, 0), (.035, .006), (.02, .016), (0, .016)], (s * .30, .42, .07), None, 20)]
    for z in (.55, .90, 1.25, 1.60): P.append(C.tube('hp', [(-.30, .42, z), (-.42, .22, z), (-.40, -.02, z), (-.30, -.16, z)], radius=.012, mat=M['brs'], res=8, bevel_res=3)); P.append(C.tube('hp', [(.30, .42, z), (.42, .22, z), (.40, -.02, z), (.30, -.16, z)], radius=.012, mat=M['brs'], res=8, bevel_res=3)); P.append(pipe(M, 'brs', [(-.30, .42, z), (.30, .42, z)], .011)); P += [turned(M, 'brs', [(0, 0), (.014, 0), (.014, .012), (0, .016)], (s * .405, .12, z), RY(-90 * s), 12) for s in (-1, 1)]
    P += [C.tube('tp', [(-.30, .42, 2.05), (-.30, .42, 2.16), (-.2, .36, 2.24), (0, .30, 2.26), (.2, .36, 2.24), (.30, .42, 2.16), (.30, .42, 2.05)], radius=.015, mat=M['brs'], res=8, bevel_res=3), C.tube('ta', [(0, .30, 2.26), (0, .15, 2.29), (0, .02, 2.27), (0, 0, 2.20)], radius=.014, mat=M['brs'], res=8, bevel_res=3), turned(M, 'brs', [(0, 0), (.15, 0), (.155, .012), (.14, .028), (.05, .045), (.02, .07), (0, .07)], (0, 0, 2.13), None, 44)]
    P += [box(M, 'brs', (.34, .03, .10), (0, .415, 1.08), .012, 3)] + [o for x in (-.11, .11) for o in [turned(M, 'brs', [(0, 0), (.02, 0), (.018, .03), (.03, .034), (.03, .042), (0, .044)], (x, .40, 1.08), RX(90), 20), turned(M, 'belf', [(0, 0), (.018, 0), (0, .004)], (x, .356, 1.08), RX(90), 16)]] + [pipe(M, 'brs', [(-.625, -.46, 2.04), (.625, -.46, 2.04)], .010)]
    return E(P, 'the needle shower', dir=(-.4, -1, .25))


def wm_night():
    """a small walnut bedside cabinet: a brass lamp with a pleated silk shade, two books, a glass of water. .52 wide, back at y .22"""
    M, P = Lz(), []; T = .66
    P += [box(M, 'wal', (.52, .43, .024), (0, 0, T), .009, 3), box(M, 'wal', (.46, .38, .20), (0, .01, T - .115), .005, 1), box(M, 'wal', (.46, .38, .022), (0, .01, .20), .006, 2), box(M, 'walL', (.41, .014, .14), (0, -.186, T - .115), .006, 2), turned(M, 'brs', [(0, 0), (.007, 0), (.006, .012), (.014, .022), (.010, .032), (0, .034)], (0, -.192, T - .115), RX(90), 14)] + [turned(M, 'wal', [(0, 0), (.011, 0), (.016, .05), (.021, .16), (.013, .19), (.021, .23), (.017, .40), (.021, .46), (0, .46)], (sx * .21, .01 + sy * .17, 0), None, 16) for sx in (-1, 1) for sy in (-1, 1)]
    P += [turned(M, 'brs', [(0, 0), (.065, 0), (.068, .008), (.05, .018), (.016, .03), (.012, .05), (.026, .08), (.03, .11), (.02, .15), (.010, .17), (.009, .27), (0, .27)], (-.06, .06, T + .012), None, 30)]
    n = 72; R = [[((r * (1 + .018 * (q % 2))) * math.cos(TAU * q / n) - .06, (r * (1 + .018 * (q % 2))) * math.sin(TAU * q / n) + .06, T + z) for q in range(n)] for r, z in ((.155, .255), (.085, .44))]; P += [C.loft('sh', R, M['silk'], smooth=False), C.loft('si', [[(-.06 + (x + .06) * .975, .06 + (y - .06) * .975, z) for x, y, z in r] for r in R[::-1]], M['silk'], smooth=False), turned(M, 'brs', [(0, 0), (.007, 0), (.010, .012), (0, .022)], (-.06, .06, T + .445), None, 12)]
    P += [box(M, 'burg', (.13, .19, .026), (.15, -.04, T + .026), .003, 1), box(M, 'navy', (.12, .17, .022), (.155, -.045, T + .051), .003, 1), turned(M, 'gls', [(0, 0), (.028, 0), (.032, .10), (.030, .10), (.026, .006), (0, .006)], (-.17, -.13, T + .012), None, 22)]
    return E(P, 'a bedside cabinet', dir=(-.5, -1, .35))


def _sleigh(m, m2):
    """a mahogany sleigh bed, 2.0 x 2.45: scrolled head and foot, quilted cover, folded blanket. Head at +Y 1.24"""
    M, P = Lz(), []; W = 1.86
    def scroll(y, s, H):   # a panel that leans out and rolls over at the top
        pr = [(y + s * .00, .10), (y + s * .015, .40), (y + s * .05, H * .72), (y + s * .10, H - .10)]; c = (y + s * .135, H - .07); pr += [(c[0] + .058 * math.cos(t) * -s, c[1] + .058 * math.sin(t)) for t in [math.pi * k / 12 * 1.05 for k in range(1, 20)]]
        o = C.loft('sc', [[(-W / 2, a, b) for a, b in pr], [(W / 2, a, b) for a, b in pr]], M['wal'], closed=False, uv=1.0); C.solidify(o, .055, 0); r = [o]
        for sx in (-1, 1): q = C.loft('se', [[(sx * W / 2 - .035, a, b) for a, b in pr], [(sx * W / 2 + .035, a, b) for a, b in pr]], M['wal'], closed=False, uv=1.0); C.solidify(q, .085, 0); r += [q, turned(M, 'brs', [(0, 0), (.030, 0), (.026, .008), (.010, .012), (0, .014)], (sx * (W / 2 + .034), c[0], c[1]), RY(90 * sx), 20)]
        return r
    P += scroll(1.05, 1, 1.22) + scroll(-1.03, -1, .86) + [box(M, 'wal', (.045, 2.05, .24), (s * (W / 2 - .02), .01, .31), .010, 3) for s in (-1, 1)] + [turned(M, 'wal', [(0, 0), (.035, 0), (.05, .03), (.05, .07), (.035, .10), (0, .11)], (sx * (W / 2 - .02), y, 0), None, 20) for sx in (-1, 1) for y in (-1.02, 1.04)]
    P += [C.softbox('mt', (W - .10, 1.98, .28), radius=.08, step=.08, mat=M['ivl'], loc=(0, .0, .50)), C.softbox('qv', (W - .03, 1.48, .15), radius=.07, step=.035, mat=M[m], loc=(0, -.24, .635), deform=C.cushion_deform(top=.03)), C.softbox('fo', (W - .04, .30, .09), radius=.04, step=.05, mat=M['ivl'], loc=(0, .47, .69)), C.softbox('th', (W + .0, .46, .07), radius=.03, step=.05, mat=M[m2], loc=(0, -.68, .725))]
    for y, zs, d in ((-1.03, (.22, .60), -1), (1.05, (.80, 1.04), -1)):   # a moulding let into the foot and the head
        g = (lambda z: .008 + .039 * (z - .22) / .38) if y < 0 else (lambda z: .015 + .085 * max(0, z - .40) / .72); q = [(a, y + d * .034 + (-1 if y < 0 else 1) * g(z), z) for a, z in ((-.74, zs[0]), (.74, zs[0]), (.74, zs[1]), (-.74, zs[1]))]
        P += [pipe(M, 'walL', [q[k], q[(k + 1) % 4]], .011) for k in range(4)] + [turned(M, 'brs', [(0, 0), (.022, 0), (.018, .008), (0, .011)], (0, y + d * .034 + (-1 if y < 0 else 1) * g(sum(zs) / 2), sum(zs) / 2), RX(90), 20)]
    for s in (-1, 1): P += [at(C.softbox('p1', (.78, .46, .18), radius=.08, step=.05, mat=M['ivl'], deform=C.pillow_deform(puff=1.0)), (s * .43, .84, .76), RX(24)), at(C.softbox('p2', (.70, .40, .16), radius=.07, step=.05, mat=M[m2], deform=C.pillow_deform(puff=1.0)), (s * .41, .66, .79), RX(34))]
    return E(P, 'a sleigh bed', dir=(-.6, -1, .4))


def wm_bed_green(): return _sleigh('grnw', 'lbur')
def wm_bed_plum(): return _sleigh('plum', 'ivl')
def wm_bed_navy(): return _sleigh('navy', 'tweed')


def wm_bureau():
    """a walnut writing desk with a leather top, a green-shaded lamp, letters, books, and its captain's chair drawn up. 1.5 wide; the desk's back at y .5, chair in front"""
    M, P = Lz(), []; W, T, y0 = 1.5, .765, .16
    P += [box(M, 'wal', (W, .68, .036), (0, y0, T), .011, 3), box(M, 'dsk', (W - .20, .50, .003), (0, y0, T + .0185), .001, 1), box(M, 'wal', (W - .08, .60, .12), (0, y0 + .01, T - .078), .005, 1)] + [box(M, 'wal', (.38, .60, .56), (s * (W / 2 - .235), y0 + .01, .42), .005, 1) for s in (-1, 1)] + [box(M, 'wal', (.42, .64, .07), (s * (W / 2 - .235), y0 + .01, .105), .010, 2) for s in (-1, 1)] + [turned(M, 'wal', [(0, 0), (.028, 0), (.034, .03), (.025, .07), (0, .07)], (s * (W / 2 - .235) + a * .15, y0 + .01 + b * .24, 0), None, 16) for s in (-1, 1) for a in (-1, 1) for b in (-1, 1)]
    f = y0 - .295
    for s in (-1, 1):
        x = s * (W / 2 - .235)
        for z, h in ((.605, .15), (.435, .16), (.245, .18)): P += [box(M, 'walL', (.34, .014, h), (x, f, z), .006, 2), C.tube('h', [(x - .05, f - .008, z), (x - .045, f - .030, z - .008), (x + .045, f - .030, z - .008), (x + .05, f - .008, z)], radius=.005, mat=M['brs'], res=5, bevel_res=2)]
    P += [box(M, 'walL', (.56, .014, .085), (0, f + .0, T - .078), .005, 2), turned(M, 'brs', [(0, 0), (.007, 0), (.006, .012), (.014, .022), (.010, .032), (0, .034)], (0, f - .006, T - .078), RX(90), 14)]
    t = T + .02; P += [turned(M, 'brs', [(0, 0), (.075, 0), (.078, .010), (.05, .02), (.014, .032), (.010, .06), (.010, .27), (.016, .28), (0, .30)], (.48, y0 + .16, t - .002), None, 28), C.loft('gs', [[(.48 - .13 + .26 * k / 1, y0 + .115 + .075 * math.cos(a), t + .285 + .06 * math.sin(a)) for a in [math.pi * q / 14 for q in range(15)]] for k in (0, 1)], M['lampg'], closed=False), pipe(M, 'bulbw', [(.40, y0 + .115, t + .30), (.56, y0 + .115, t + .30)], .012)]
    C.solidify(P[-2], .005, 0)
    P += [box(M, 'page', (.22, .30, .004), (-.02, y0 - .06, t + .002), .001, 1), at(box(M, 'page', (.20, .28, .003), (0, 0, 0), .001, 1), (.03, y0 - .03, t + .006), RZ(12)), at(turned(M, 'ink', [(0, 0), (.004, .01), (.005, .10), (.003, .14), (0, .145)], (0, 0, 0), None, 10), (.13, y0 - .11, t + .008), RZ(30) @ RY(90)), turned(M, 'gls', [(0, 0), (.026, 0), (.03, .025), (.014, .04), (.016, .05), (0, .05)], (.24, y0 + .16, t), None, 18)]
    z = t
    for k, (m, w, d, h) in enumerate((('bk1', .17, .24, .034), ('bk5', .16, .22, .028), ('navy', .15, .21, .03))): P.append(at(box(M, m, (w, d, h), (0, 0, 0), .004, 1), (-.52, y0 + .08, z + h / 2), RZ(4 - 7 * k))); z += h
    # the captain's chair
    cy = -.46; P += [C.softbox('se', (.50, .46, .07), radius=.03, step=.04, mat=M['burg'], loc=(0, cy, .465), deform=C.cushion_deform(top=.02)), box(M, 'wal', (.54, .50, .04), (0, cy, .42), .014, 3)] + [turned(M, 'wal', [(0, 0), (.016, 0), (.018, .08), (.026, .16), (.016, .20), (.026, .26), (.02, .40), (0, .41)], (sx * .22, cy + sy * .19, 0), None, 16) for sx in (-1, 1) for sy in (-1, 1)]
    arc = [(.29 * math.cos(t), cy - .02 + .27 * math.sin(t)) for t in [math.pi * (-.02 - .96 * k / 16) for k in range(17)]]; P += [C.tube('rl', [(x, y, .76 + .05 * math.sin(math.pi * k / 16) ** 2) for k, (x, y) in enumerate(arc)], radius=.024, mat=M['wal'], res=4, bevel_res=4)] + [turned(M, 'wal', [(0, 0), (.009, 0), (.015, .10), (.009, .16), (.013, .22), (.008, .34), (0, .34)], (x * .93, (y - cy) * .92 + cy, .435), None, 12) for x, y in arc[1:-1:2]]
    return E(P, 'a writing desk', dir=(-.55, -1, .5))


def wm_bows():
    """Helena's: three crossbows on a walnut board with brass pegs, a quiver of bolts. 1.5 x 1.15, hung; back at y .09, its lowest point z 0"""
    M, P = Lz(), []; P += [box(M, 'wal', (1.5, .035, 1.15), (0, .072, .575), .010, 2)] + panel(M, 'wal', 1.5, 1.15, 0, .030, 0, .026, .06)
    for k, (z, w) in enumerate(((.92, .62), (.60, .72), (.28, .62))):
        y = -.015; L = .92; x0 = -.42
        P += [C.loft('st', [[(x, y + b * wy, z + dz + a * h) for a, b in ((-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5))] for x, h, wy, dz in ((x0, .085, .032, -.012), (x0 + .18, .055, .034, 0), (x0 + .30, .040, .036, .004), (x0 + .5, .036, .036, .006), (x0 + L, .030, .034, .008))], M['walL'], cap_start=True, cap_end=True, smooth=False), box(M, 'steel', (.5, .010, .008), (x0 + .62, y, z + .027), .002, 1), C.tube('tg', [(x0 + .30, y, z - .015), (x0 + .32, y, z - .055), (x0 + .40, y, z - .058), (x0 + .43, y, z - .012)], radius=.004, mat=M['brs'], res=5, bevel_res=2), box(M, 'brs', (.05, .040, .030), (x0 + .38, y, z + .022), .005, 2)]
        bx = x0 + L - .03; P += [C.tube('lb', [(bx - .13, y - .004, z + s * .15), (bx - .04, y - .002, z + s * .10), (bx, y, z + s * .03), (bx, y, z)], radius=.011, mat=M['cast'], res=6, bevel_res=3, taper=[.45, .8, 1.1, 1.2]) for s in (-1, 1)] + [pipe(M, 'ivl', [(bx - .13, y - .02, z - .15), (x0 + .41, y - .02, z + .03), (bx - .13, y - .02, z + .15)], .0022)] + [C.tube('pg', [(x, .055, z - .03), (x, -.035, z - .034), (x, -.045, z - .010)], radius=.007, mat=M['brs'], res=5, bevel_res=2) for x in (x0 + .22, x0 + .70)]
    return E(P, 'crossbows', dir=(-.35, -1, .1))


BUILDERS = {k: v for k, v in globals().items() if k.startswith('wm_') and callable(v)}
if __name__ == '__main__':
    C.run(BUILDERS)
