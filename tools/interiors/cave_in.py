"""What stands in the Batcave (src/caveIn.js places it): black steel, brass that has been handled, cold screens, tools with grease on them. Our own designs.
Fronts face -Y; metres; origin on the floor in the middle (hanging pieces: their lowest point).
    .tools/blender.sh -b -t 3 --python tools/interiors/cave_in.py -- bc_console bc_screens ...
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import castle_in as I
from castle_in import C, F, Lz, E, at, box, turned, pipe, mesh, move, flat, glow, RX, RY, RZ, TAU, Vector, Matrix
F.Lazy.MAKE.update({
    'blk': lambda: C.pbr('bc_black_steel', asset='Metal032', tint=(.040, .043, .050), mix=.9, rough=.42, metal=.75, normal=.5, size=512), 'gun': lambda: C.pbr('bc_gunmetal', asset='Metal032', tint=(.115, .12, .13), mix=.85, rough=.4, metal=.85, normal=.5, size=512),
    'stl': lambda: C.pbr('bc_steel', asset='Metal049A', tint=(.50, .52, .55), rough=.3, metal=1., normal=.3, size=512), 'chq': lambda: C.pbr('bc_deck_plate', asset='CorrugatedSteel005', tint=(.075, .078, .085), mix=.9, rough=.5, rough_tex=False, metal=.8, normal=.35, size=512),
    'brs2': lambda: C.pbr('bc_brass', asset='Metal049A', tint=(.55, .37, .15), rough=.36, metal=1., normal=.4, size=512), 'rub': lambda: flat('bc_rubber', (.014, .014, .016), .78), 'plb': lambda: flat('bc_plastic', (.020, .021, .024), .42),
    'sgl': lambda: flat('bc_screen_glass', (.006, .009, .014), .08, coat=.7), 'cyan': lambda: glow('bc_cyan', (.10, .30, .38), (.18, .75, 1.), 2.4), 'whl': lambda: glow('bc_white_light', (.8, .85, .9), (.82, .92, 1.), 2.6), 'amb': lambda: glow('bc_amber', (.45, .22, .04), (1., .50, .08), 1.8),
    'redl': lambda: glow('bc_red', (.35, .02, .02), (1., .06, .03), 1.8), 'grn': lambda: glow('bc_green', (.03, .25, .10), (.10, 1., .40), 1.5), 'key': lambda: flat('bc_key', (.045, .048, .055), .55), 'keyl': lambda: glow('bc_key_lit', (.05, .12, .15), (.12, .5, .7), .7),
    'clr': lambda: flat('bc_case_glass', (.70, .85, .92), .03, alpha=.10, ior=1.5), 'tray': lambda: C.pbr('bc_leather', asset='Leather026', tint=(.030, .026, .024), mix=.92, rough=.5, normal=.8, size=512), 'wood': lambda: C.pbr('bc_bench_oak', asset='Wood051', tint=(.18, .105, .055), mix=.75, rough=.62, normal=.9, size=1024),
    'red': lambda: C.pbr('bc_tool_red', asset='Metal032', tint=(.30, .022, .018), mix=.92, rough=.34, rough_tex=False, metal=.25, normal=.3, coat=.4, size=512), 'can': lambda: C.pbr('bc_canvas', asset='Fabric048', tint=(.20, .165, .115), mix=.95, rough=.95, normal=1., size=512), 'matt': lambda: C.pbr('bc_mat', asset='Fabric048', tint=(.035, .038, .046), mix=.96, rough=.9, normal=.8, size=512),
    'rope': lambda: flat('bc_rope', (.36, .28, .17), .95), 'cop': lambda: C.pbr('bc_copper', asset='Metal049A', tint=(.62, .28, .14), rough=.3, metal=1., normal=.3, size=512), 'dialw': lambda: C.pbr('bc_dial', asset='Concrete034', tint=(.62, .57, .45), mix=.8, rough=.55, normal=.3, size=512),
    'liq': lambda: flat('bc_liquid', (.05, .42, .20), .05, alpha=.7), 'liqb': lambda: flat('bc_liquid_blue', (.06, .25, .55), .05, alpha=.7), 'lab': lambda: flat('bc_lab_glass', (.80, .90, .94), .03, alpha=.22, ior=1.5), 'wht': lambda: flat('bc_enamel', (.56, .58, .59), .3), 'yel': lambda: flat('bc_hazard', (.50, .33, .02), .5), 'cab': lambda: flat('bc_cable', (.012, .012, .014), .6)})
Q = lambda s: random.Random(s)
bolt = lambda M, x, y, z, rot=None, r=.014, m='stl': at(C.lathe('bo', [(0, 0), (r, 0), (r, r * .7), (r * .8, r), (0, r)], segs=6, mat=M[m], smooth=False), (x, y, z), rot)
FY = RX(90)                                    # a lathe's top turned to face -Y


def knurl(M, m, x, y, z, r=.016, h=.014, rot=None): return at(C.lathe('kn', [(0, 0), (r, 0), (r * .94, h), (0, h * 1.05)], segs=14, mat=M[m]), (x, y, z), rot)


def cable(M, pts, r=.014, m='cab'): return C.tube('cb', pts, radius=r, mat=M[m], res=6, bevel_res=3)


def keyboard(M, w=.46, d=.16, seed=1):
    q = Q(seed); P = [C.rbox('kb', (w, d, .018), (0, 0, .009), M['plb'], bev=.006, segs=2)]; n = int(w / .029)
    for r in range(5):
        x = -w / 2 + .014 + .006 * (r % 3)
        while x < w / 2 - .02:
            k = .025 * (q.choice((1, 1, 1, 1, 1.6)) if r != 4 else q.choice((1.3, 1.3, 4.6))); k = min(k, w / 2 - .01 - x)
            if k < .012: break
            P.append(C.rbox('k', (k - .004, .023, .011), (x + k / 2, d / 2 - .025 - r * .027, .023), M['keyl' if q.random() < .10 else 'key'], bev=.003, segs=1)); x += k
    return P


# ------------------------------------------------------------------------------------------ the computer
def bc_console():
    """the desk of the great computer: five leaves in a shallow curve, each with a sloped deck of controls, held on black ribs; the chair stands in its bend"""
    M, P, q = Lz(), [], Q(3); R0 = 5.4; seg = 5; da = math.radians(17.5)
    for s in range(seg):
        a = (s - 2) * da; G = []; w = 2 * R0 * math.tan(da / 2) - .02
        prof = [(-.42, .70), (-.46, .73), (-.46, .755), (-.10, .775), (.02, .80), (.30, .985), (.34, 1.03), (.40, 1.03), (.42, 1.00), (.42, .10), (.36, .06), (.12, .06), (.10, .10), (.10, .62), (-.30, .68)]      # y, z of a leaf's section
        G.append(C.loft('leaf', [[(x, y, z) for y, z in prof] for x in (-w / 2, w / 2)], M['blk'], cap_start=True, cap_end=True, smooth=False, uv=.7))
        G += [box(M, 'gun', (w - .05, .31, .012), (0, -.27, .772), .004, 1), box(M, 'cyan', (w - .06, .008, .010), (0, -.463, .742), 0, 1), box(M, 'cyan', (w - .2, .012, .008), (0, .09, .16), 0, 1)] + [box(M, 'gun', (.035, .60, .92), (x, .13, .50), .008, 1) for x in (-w / 2 + .02, w / 2 - .02)]
        sl = RX(math.degrees(math.atan2(.185, .28))); D = []                                 # the sloped deck, drawn flat then tipped up
        D.append(box(M, 'plb', (w - .10, .30, .010), (0, 0, .004), .003, 1)); x = -w / 2 + .12
        while x < w / 2 - .14:
            k = q.choice('smdbkl')
            if k == 's': D += [box(M, 'rub', (.018, .19, .004), (x + dx, 0, .010), 0, 1) for dx in (0, .045, .09)] + [box(M, 'stl', (.032, .020, .018), (x + dx, q.uniform(-.08, .08), .018), .004, 2) for dx in (0, .045, .09)]; x += .16
            elif k == 'm': D += [box(M, 'gun', (.24, .20, .014), (x + .10, 0, .012), .005, 2), box(M, 'sgl', (.215, .175, .004), (x + .10, 0, .020), .002, 1)] + [box(M, q.choice(('cyan', 'amb', 'grn', 'cyan')), (q.uniform(.03, .17), .004, .001), (x + .03 + q.uniform(0, .05), -.07 + .022 * j, .0225), 0, 1) for j in range(7)]; x += .28
            elif k == 'd': D += [o for j in range(4) for o in (turned(M, 'stl', [(.026, .008), (.034, .008), (.034, .018), (.028, .020)], (x + .04 + .085 * (j % 2), -.05 + .10 * (j // 2), 0), None, 24), turned(M, 'dialw', [(0, .010), (.028, .010), (.028, .012), (0, .012)], (x + .04 + .085 * (j % 2), -.05 + .10 * (j // 2), 0), None, 24), at(box(M, 'redl', (.003, .022, .002), (0, .010, .014), 0, 1), (x + .04 + .085 * (j % 2), -.05 + .10 * (j // 2), 0), RZ(q.uniform(-120, 120))))]; x += .20
            elif k == 'b': D += [box(M, q.choice(('key', 'key', 'keyl', 'amb', 'redl', 'grn', 'key')), (.022, .022, .012), (x + .028 * i, -.09 + .034 * j, .015), .004, 1) for i in range(5) for j in range(6)]; x += .18
            elif k == 'k': D += [knurl(M, 'stl', x + .05 * i, -.08 + .055 * j, .009, .015, .020) for i in range(3) for j in range(4)] + [box(M, 'whl', (.003, .010, .002), (x + .05 * i, -.072 + .055 * j, .030), 0, 1) for i in range(3) for j in range(4)]; x += .18
            else: D += [box(M, 'stl', (.03, .05, .006), (x + .04 * i, .02, .010), .002, 1) for i in range(4)] + [pipe(M, 'stl', [(x + .04 * i, .02, .012), (x + .04 * i, .02 + q.choice((-.018, .018)), .044)], .0045) for i in range(4)] + [box(M, q.choice(('grn', 'redl')), (.008, .008, .003), (x + .04 * i, .075, .010), 0, 1) for i in range(4)]; x += .19
        G += move(D, (0, .165, .895), sl)
        if s in (1, 2, 3): G += move(keyboard(M, .50 if s == 2 else .42, .16, s + 5), (0, -.30, .779))
        if s == 2: G += move([C.softbox('ms', (.062, .105, .034), radius=.016, step=.012, mat=M['plb'])], (.38, -.29, .796))
        if s == 1: G += [turned(M, 'wht', [(0, .0), (.034, 0), (.040, .02), (.041, .090), (.037, .090), (.036, .012), (0, .010)], (.42, -.30, .779), None, 28), turned(M, 'cab', [(0, .070), (.0365, .070)], (.42, -.30, .779), None, 24), C.tube('hd', [(.460, -.30, .800), (.488, -.30, .812), (.488, -.30, .845), (.460, -.30, .856)], radius=.006, mat=M['wht'], res=6, bevel_res=3)]
        if s == 3: G += [box(M, 'tray', (.24, .17, .018), (.36, -.29, .790), .003, 1), box(M, 'dialw', (.225, .158, .006), (.358, -.289, .802), .001, 1), at(pipe(M, 'brs2', [(-.06, 0, 0), (.06, 0, 0)], .005), (.37, -.27, .810), RZ(35))]
        P += move(move(G, (0, R0, 0)), (0, -R0, 0), RZ(-math.degrees(a))) if 0 else [at(o, (0, -R0 + 0, 0), None) for o in [at(g, (0, 0, 0), RZ(-math.degrees(a))) for g in move(G, (0, R0, 0))]]
    P += [cable(M, [(x, .5 - abs(x) * .10, .30), (x + .1, .72 - abs(x) * .12, .06), (x * .8, 1.1, .02), (x * .6, 1.5, .02)], .022) for x in (-1.9, -.9, .2, 1.0, 2.0)]
    return E(P, 'the great computer’s desk', dir=(-.35, -1, .55))


def frame(M, w, h, y=0., tilt=0, arm=True):
    """one screen: a deep shell, bevelled bezel, the dark glass set back; its centre at the origin"""
    P = [C.rbox('sh', (w + .16, .16, h + .16), (0, .10, 0), M['blk'], bev=.03, segs=3), C.rbox('bz', (w + .10, .05, h + .10), (0, .0, 0), M['gun'], bev=.018, segs=2), box(M, 'sgl', (w, .012, h), (0, -.028, 0), 0, 1)]
    P += [box(M, 'gun', (.05, .10, h * .86), (x, .20, 0), .01, 1) for x in (-w * .3, 0, w * .3)] + [bolt(M, sx * (w / 2 + .055), -.03, sz * (h / 2 + .055), FY, .011) for sx in (-1, 1) for sz in (-1, 1)] + [box(M, 'cyan', (.05, .006, .006), (w / 2 - .08, -.028, -h / 2 - .028), 0, 1)]
    P += [box(M, 'rub', (.012, .02, h * .5), (sx * (w / 2 + .08), .10 - .04 + .03 * k, 0), 0, 1) for sx in (-1, 1) for k in range(3)]; return P


SCREENS = [(0, 0, 3.55, 4.6, 2.5, 0), (-4.15, -.62, 3.35, 2.9, 1.75, 17), (4.15, -.62, 3.35, 2.9, 1.75, -17), (-2.75, .10, 5.55, 2.3, 1.25, 9), (2.75, .10, 5.55, 2.3, 1.25, -9), (0, .22, 5.75, 2.5, 1.35, 0), (-6.7, -1.75, 3.1, 1.7, 1.15, 30), (6.7, -1.75, 3.1, 1.7, 1.15, -30)]      # x, y, z, w, h, turn: src/caveIn.js draws on these


def bc_screens():
    """the wall of screens: eight, hung on two black masts and a bowed truss"""
    M, P, q = Lz(), [], Q(5)
    for x, y, z, w, h, t in SCREENS: P += move(frame(M, w, h), (x, y, z), RZ(-t) @ RX(4 if z > 5 else 0))
    for s in (-1, 1):
        P += [box(M, 'blk', (.34, .42, 6.9), (s * 2.42, .95, 3.45), .03, 2), box(M, 'gun', (.9, .9, .10), (s * 2.42, .95, .05), .02, 2)] + [box(M, 'gun', (.38, .06, .05), (s * 2.42, .72, .5 + .55 * k), .01, 1) for k in range(12)] + [bolt(M, s * 2.42 + a * .36, .95 + b * .36, .10, None, .028) for a in (-1, 1) for b in (-1, 1)]
        P += [pipe(M, 'gun', [(s * 2.42, .95, z0), (s * x, y + .30, z1)], .055) for z0, x, y, z1 in ((3.0, .9, 0, 3.3), (4.4, .9, 0, 4.2), (2.6, 4.15, -.62, 3.0), (4.6, 4.15, -.62, 3.8), (5.4, 2.75, .1, 5.5), (6.4, .9, .22, 5.8))]
        P += [C.tube('tr', [(s * 2.42, .95, zz), (s * 4.4, .45, zz + .05), (s * 6.7, -1.25, zz - .1)], radius=.045, mat=M['gun'], res=10, bevel_res=3) for zz in (2.75, 3.35)] + [pipe(M, 'gun', [(s * (3.0 + .62 * k), .84 - .06 * k * k * .55, 2.76), (s * (3.3 + .62 * k), .78 - .07 * k * k * .55, 3.36)], .018) for k in range(5)]
        for k in range(4): a = q.uniform(-.3, .3); P.append(cable(M, [(s * (2.3 + .1 * k), 1.2, 4.6 - k * .7), (s * (2.0 + a), 1.45, 3.0 - .4 * k), (s * (1.6 + .2 * k), 1.35, .6), (s * (1.4 + .22 * k), .9, .03)], .020))
    P += [pipe(M, 'gun', [(-2.42, .95, z), (2.42, .95, z)], .06) for z in (2.2, 4.75, 6.6)] + [box(M, 'cyan', (4.5, .02, .02), (0, -.02, 2.19), 0, 1)]
    P += [box(M, 'blk', (1.0, .7, 1.8), (x, 1.0, .9), .02, 2) for x in (-1.1, 0, 1.1)] + [box(M, q.choice(('grn', 'cyan', 'amb', 'cyan')), (.018, .006, .010), (x - .36 + .06 * i, .646, .3 + .13 * j), 0, 1) for x in (-1.1, 0, 1.1) for i in range(12) for j in range(11) if q.random() < .42] + [box(M, 'rub', (.86, .01, .012), (x, .645, .365 + .13 * j), 0, 1) for x in (-1.1, 0, 1.1) for j in range(10)]
    return E(P, 'the screens of the great computer', dir=(-.3, -1, .12))


def bc_chair():
    """his chair: a high shell of black steel, quilted leather, arms with controls"""
    M = Lz(); P = [C.rbox('st', (.56, .54, .13), (0, -.02, .50), M['tray'], bev=.05, segs=5)]
    for k in range(5): P.append(at(C.softbox('bk', (.50 - .015 * k, .11, .205), radius=.045, step=.03, mat=M['tray']), (0, .255 + .024 * k, .66 + .19 * k), RX(-7)))
    sh = [[(x * w, .33 + .032 * k + .05 * (1 - x * x), .46 + .20 * k) for x in (-1, -.85, -.4, 0, .4, .85, 1)] for k, w in enumerate((.27, .31, .33, .33, .30, .22))]; o = C.loft('shell', sh, M['blk'], closed=False); C.solidify(o, .025); P.append(o)
    for s in (-1, 1): P += [C.loft('arm', [[(s * .33 + dx, y, z + dz) for dx, dz in ((-.045, -.02), (.045, -.02), (.045, .02), (-.045, .02))] for y, z in ((-.26, .70), (-.05, .705), (.20, .69))], M['blk'], cap_start=True, cap_end=True, smooth=False), box(M, 'tray', (.075, .30, .02), (s * .33, .02, .730), .008, 2), C.tube('as', [(s * .33, .12, .69), (s * .35, .14, .56), (s * .27, .08, .47)], radius=.022, mat=M['gun'], res=6, bevel_res=3)] + [box(M, m, (.016, .016, .008), (s * .33 - .02 + .02 * i, -.20, .725), .002, 1) for i, m in enumerate(('redl', 'cyan', 'grn'))]
    P += [turned(M, 'stl', [(0, .10), (.05, .10), (.05, .14), (.032, .16), (.032, .40), (.09, .43), (0, .435)], (0, 0, 0), None, 28)]
    for k in range(5): a = TAU * k / 5 + .3; P += [at(C.loft('lg', [[(r, dy * w, z + dz * h) for dy, dz in ((-1, 0), (1, 0), (1, 1), (-1, 1))] for r, z, w, h in ((.03, .09, .032, .05), (.34, .065, .02, .025))], M['gun'], cap_start=True, cap_end=True, smooth=False), (0, 0, 0), RZ(math.degrees(a))), turned(M, 'rub', [(0, -.016), (.030, -.016), (.034, 0), (.030, .016), (0, .016)], (.33 * math.cos(a), .33 * math.sin(a), .034), RZ(math.degrees(a)) @ RX(90), 18)]
    return E(P, 'the chair at the computer', dir=(-.7, -1, .3))


# ------------------------------------------------------------------------------------------ the suits
def bc_case():
    """a case for one suit: a stepped steel foot with light under it, a bowed glass, a hood of lamps; nothing in it yet (the suit is hung in the game)"""
    M, P = Lz(), []; n = 22; arc = lambda r, z, a0=-.98, a1=.98: [(r * math.sin(a), -r * math.cos(a) * .92 + .15, z) for a in [math.radians(200) / 2 * (-1 + 2 * k / n) for k in range(n + 1)]]
    def drumm(m, r, z0, z1, e=.02): return C.loft('dr', [arc(r - e, z0), arc(r, z0 + e), arc(r, z1 - e), arc(r - e, z1)], M[m], cap_start=True, cap_end=True, smooth=False, uv=.8)
    P += [drumm('blk', .80, 0, .16), drumm('gun', .74, .16, .22), drumm('blk', .66, .22, .34), drumm('whl', .585, .34, .347, .002), drumm('blk', .52, .345, .36, .004), C.tube('rg', [(x, y, .185) for x, y, z in arc(.752, 0)], radius=.006, mat=M['cyan'], res=2, bevel_res=2)]
    o = C.loft('gl', [arc(.655, .34), arc(.655, 2.42)], M['clr'], closed=False); P.append(o)
    P += [drumm('blk', .70, 2.42, 2.52), drumm('gun', .74, 2.52, 2.60), drumm('whl', .50, 2.405, 2.42, .002)] + [C.tube('hl', [(x, y, z) for x, y, _ in arc(.662, 0)], radius=.010, mat=M['stl'], res=2, bevel_res=2) for z in (.35, 2.41)]
    P += [box(M, 'blk', (1.42, .09, 2.62), (0, .30, 1.31), .015, 2)] + [box(M, 'gun', (.10, .13, 2.60), (s * .68, .26, 1.30), .015, 2) for s in (-1, 1)] + [box(M, 'cyan', (.010, .008, 1.9), (s * .60, .252, 1.36), 0, 1) for s in (-1, 1)] + [box(M, 'gun', (.30, .02, .07), (0, -.60, .10), .006, 1), box(M, 'brs2', (.24, .008, .045), (0, -.612, .10), .003, 1)]
    P += [box(M, 'rub', (1.0, .006, .02), (0, .252, .7 + .3 * k), 0, 1) for k in range(6)]
    return E(P, 'a case for a suit', dir=(-.45, -1, .2))


# ------------------------------------------------------------------------------------------ the workshop
def spanner(M, L=.22, m='stl'):
    r = L * .09; P = [box(M, m, (L * .74, r * .85, .007), (0, 0, 0), .002, 1), turned(M, m, [(r * .62, -.004), (r * 1.2, -.004), (r * 1.2, .004), (r * .62, .004)], (L * .42, 0, 0), None, 16)]
    ho = [(-.0, -1.25), (-.9, -1.2), (-1.7, -.75), (-1.75, -.55), (-.75, -.5), (-.55, 0), (-.75, .5), (-1.75, .55), (-1.7, .75), (-.9, 1.2), (0, 1.25), (.6, .5), (.6, -.5)]
    P.append(C.loft('sp', [[(-L * .38 + x * r, y * r, z) for x, y in ho] for z in (-.004, .004)], M[m], cap_start=True, cap_end=True, smooth=False)); return P


def bc_bench():
    """the workbench: thick oak on steel, a vice, a lamp on an arm, a gauntlet opened up on a mat, throwing blades in a row, tools on the board behind"""
    M, P, q = Lz(), [], Q(9); W = 3.0
    P += [box(M, 'wood', (W, .82, .075), (0, 0, .885), .008, 2, uv=1.1), box(M, 'gun', (W + .02, .02, .06), (0, -.42, .885), .004, 1)] + [box(M, 'blk', (.08, .08, .85), (sx * (W / 2 - .12), sy * .33, .425), .008, 1) for sx in (-1, 1) for sy in (-1, 1)] + [box(M, 'blk', (W - .2, .05, .07), (0, y, .80), .006, 1) for y in (-.33, .33)] + [box(M, 'chq', (W - .26, .66, .025), (0, 0, .20), .004, 1)]
    P += [box(M, 'red', (.62, .60, .60), (W / 2 - .52, .0, .52), .012, 2)] + [o for k in range(4) for o in (box(M, 'red', (.57, .018, .130), (W / 2 - .52, -.306, .29 + .145 * k), .006, 2), box(M, 'stl', (.50, .022, .012), (W / 2 - .52, -.322, .335 + .145 * k), .004, 1))]
    P += [box(M, 'gun', (.36, .28, .22), (-.9 + .42 * k, .05, .325), .01, 1) for k in range(2)] + [turned(M, 'yel', [(0, 0), (.13, 0), (.135, .02), (.135, .36), (.12, .40), (.04, .42), (0, .42)], (-1.22, .06, .213), None, 28)]
    # the board of tools
    P += [box(M, 'blk', (W, .035, 1.25), (0, .43, 1.62), .006, 1), box(M, 'gun', (W + .05, .06, .05), (0, .43, 2.26), .008, 1), box(M, 'whl', (W - .3, .03, .012), (0, .37, 2.235), 0, 1), box(M, 'blk', (W - .2, .10, .03), (0, .38, 2.255), .006, 1)]
    P += [box(M, 'blk', (.07, .05, 2.26), (x, .475, 1.13), .006, 1) for x in (-W / 2 + .16, 0, W / 2 - .16)] + [box(M, 'gun', (.16, .16, .014), (x, .475, .007), .003, 1) for x in (-W / 2 + .16, 0, W / 2 - .16)]   # what holds the board up
    for k in range(9): L = .13 + .022 * k; P += move(spanner(M, L), (-1.32 + .083 * k, .398, 1.95 - L * .35), RX(90) @ RZ(90))
    for k in range(6): x = -.42 + .085 * k; P += [turned(M, ('red', 'plb')[k % 2], [(0, 0), (.013, .004), (.016, .03), (.013, .085), (.008, .10), (0, .10)], (x, .392, 1.99), RX(180), 14), turned(M, 'stl', [(0, 0), (.004, 0), (.004, .09 + .012 * k), (0, .10 + .012 * k)], (x, .392, 1.89), RX(180), 10)]
    for k in range(2): x = .26 + .17 * k; P += [turned(M, 'wood', [(0, 0), (.014, .005), (.012, .12), (.015, .22), (.010, .25), (0, .25)], (x, .385, 1.72), None, 14), at(C.loft('hm', [[(dx, dy, dz) for dy, dz in ((-r, -r), (r, -r), (r, r), (-r, r))] for dx, r in ((-.06, .017), (-.045, .019), (.02, .014), (.06, .003 if k else .018))], M['gun'], cap_start=True, cap_end=True, smooth=False), (x, .385, 1.985))]
    P += [C.tube('cl', [(.66 + .09 * math.cos(t) * (1 + .02 * k), .392 + .003 * k, 1.90 + .09 * math.sin(t)) for t in [TAU * j / 20 for j in range(21)]], radius=.006, mat=M['cab'], res=2, bevel_res=2) for k in range(4)]
    def blade(x, y, z, s, rot): 
        pts = [(0, .028), (.030, .012), (.060, .030), (.115, .038), (.086, .006), (.060, -.012), (.030, -.010), (0, -.034)]; ring = pts + [(-a, b) for a, b in reversed(pts[1:-1])]; return at(C.loft('bl', [[(a * s * k, b * s * k, zz) for a, b in ring] for k, zz in ((.93, -.003), (1, 0), (.93, .003))], M['gun'], cap_start=True, cap_end=True, smooth=False), (x, y, z), rot)
    P += [blade(.92 + .27 * (k % 2), .395, 2.06 - .15 * (k // 2), 1.0, RX(90)) for k in range(8)] + [box(M, 'matt', (.86, .42, .008), (-.28, -.12, .927), .003, 1)] + [blade(-.58 + .0 * k, -.24 + .075 * k, .936, .62, RZ(4 * k - 6)) for k in range(4)]
    # the gauntlet, its plate lifted off to show the works
    P += [C.loft('gt', [[(-.18 + .30 * t, -.12 + (.050 + .022 * t) * math.cos(b), .980 + (.042 + .020 * t) * math.sin(b)) for b in [TAU * j / 18 for j in range(18)]] for t in (0, .3, .7, 1.0)], M['tray'], cap_start=True)] + [C.loft('fn', [[(.02 + .06 + .035 * k * 0 + .05 * u, -.0 - .20 + .0 + .044 * f, .945 + .012 * math.sin(b) + .02 * math.sin(u * 2.4)) for b in [TAU * j / 8 for j in range(8)]] for u in (0, .5, 1.)], M['tray']) for k in range(0) for f in range(4)]
    for f in range(4): P.append(C.tube('fg', [(-.18, -.155 + .024 * f, .985), (-.235, -.158 + .026 * f, .990), (-.275, -.160 + .027 * f, .968), (-.290, -.160 + .027 * f, .946)], radius=.0125, mat=M['tray'], res=5, bevel_res=3))
    P += [C.tube('th', [(-.12, -.175, .965), (-.165, -.215, .955), (-.205, -.225, .944)], radius=.014, mat=M['tray'], res=5, bevel_res=3)] + [at(C.loft('fin', [[(0, 0, 0), (.05, 0, .0), (.012, 0, .058)], [(0, .006, 0), (.05, .006, 0), (.012, .006, .058)]], M['gun'], cap_start=True, cap_end=True, smooth=False), (-.08 + .07 * k, -.065, .985), RX(-60)) for k in range(3)] + [box(M, 'cop', (.05, .03, .006), (-.02 + .04 * k, -.12, 1.044), .002, 1) for k in range(2)] + [box(M, 'cyan', (.006, .006, .004), (-.03 + .03 * k, -.12, 1.050), 0, 1) for k in range(3)]
    P += [cable(M, [(.10, -.10, 1.0), (.2, -.02, .98), (.28, .08, .94), (.42, .10, .94)], .004, 'cop'), cable(M, [(.10, -.12, 1.0), (.22, -.10, .96), (.42, .06, .94)], .004)] + [box(M, 'plb', (.24, .20, .13), (.54, .12, .99), .01, 2), box(M, 'sgl', (.13, .006, .085), (.49, .018, 1.0), .002, 1)] + [C.tube('wv', [(.430 + .006 * k, .013, 1.0 + .024 * math.sin(k * .9)) for k in range(20)], radius=.0014, mat=M['grn'], res=2, bevel_res=1)] + [knurl(M, 'stl', .60 + .03 * (k % 2), .02, .96 + .035 * (k // 2), .009, .012, FY) for k in range(6)]
    # the vice
    P += [box(M, 'gun', (.17, .20, .04), (-1.18, -.22, .944), .01, 2), box(M, 'gun', (.15, .09, .10), (-1.18, -.17, 1.01), .015, 2), box(M, 'gun', (.15, .06, .10), (-1.18, -.335, 1.01), .015, 2), box(M, 'stl', (.15, .012, .035), (-1.18, -.22, 1.045), .002, 1), box(M, 'stl', (.15, .012, .035), (-1.18, -.302, 1.045), .002, 1), turned(M, 'stl', [(0, 0), (.014, 0), (.014, .24), (0, .24)], (-1.18, -.23, .985), RX(90), 16), pipe(M, 'stl', [(-1.29, -.45, .985), (-1.07, -.45, .985)], .007)]
    # the lamp
    P += [turned(M, 'blk', [(0, 0), (.075, 0), (.075, .015), (.02, .03), (0, .03)], (1.18, .20, .923), None, 28), pipe(M, 'gun', [(1.18, .20, .94), (1.30, .22, 1.34)], .010), pipe(M, 'gun', [(1.30, .22, 1.34), (.92, .08, 1.56)], .010), at(turned(M, 'blk', [(.018, .07), (.03, .06), (.075, -.02), (.071, -.02), (.028, .05), (0, .055)], (0, 0, 0), None, 28), (.90, .07, 1.55), RY(-24)), at(turned(M, 'whl', [(0, -.012), (.066, -.012), (.066, -.008), (0, -.006)], (0, 0, 0), None, 24), (.90, .07, 1.55), RY(-24))]
    P += [turned(M, 'red' if k == 1 else 'plb', [(0, 0), (.028, 0), (.03, .01), (.03, .12), (.012, .15), (.008, .19), (0, .19)], (1.02 + .085 * k, -.16 + .04 * k, .923), None, 18) for k in range(3)]
    return E(P, 'the workbench and its board of tools', dir=(-.5, -1, .5))


def bc_engine():
    """a turbine off the car, on a trolley, its casing half open: fan, compressor rings, pipes, burner"""
    M, P, q = Lz(), [], Q(4); T = lambda pr, m, s=48: turned(M, m, pr, (0, -1.1, 1.05), RX(-90), s)
    P += [T([(.36, 0), (.40, .02), (.41, .10), (.41, .42), (.39, .46), (.36, .46), (.37, .1)], 'blk'), T([(.33, .46), (.34, .46), (.29, .98), (.28, .98)], 'stl'), T([(.30, .98), (.35, 1.0), (.36, 1.10), (.35, 1.58), (.33, 1.60), (.32, 1.1)], 'gun'), T([(.31, 1.60), (.32, 1.62), (.25, 2.16), (.235, 2.16), (.29, 1.62)], 'cop'), T([(0, -.04), (.03, -.02), (.10, .14), (.11, .24), (0, .24)], 'stl', 32), T([(0, .30), (.35, .30), (.35, .31), (0, .31)], 'rub'), T([(0, 1.9), (.20, 1.9), (.10, 2.12), (0, 2.20)], 'gun', 32)]
    P += [T([(r, y), (r + .02, y + .006), (r + .02, y + .024), (r, y + .03)], 'blk') for r, y in ((.335, .54), (.322, .64), (.312, .74), (.302, .84), (.292, .93), (.352, 1.18), (.352, 1.42))]
    for k in range(22): a = TAU * k / 22; o = C.loft('fb', [[(r * math.cos(a + tw + da), -1.1 + .16 + dy, 1.05 + r * math.sin(a + tw + da)) for da, dy in ((0, 0), (.10, .07), (.105, .075), (.01, .012))] for r, tw in ((.10, 0), (.22, .05), (.355, .16))], M['stl'], cap_start=True, cap_end=True, smooth=False); P.append(o)
    for y, r, n in ((-.68, .41, 20), (-.12, .36, 18), (.49, .345, 18)): P += [bolt(M, (r + .012) * math.cos(TAU * k / n), y, 1.05 + (r + .012) * math.sin(TAU * k / n), RX(-90), .012) for k in range(n)]
    for k in range(9): a = q.uniform(-2.8, -.4) if k % 2 else q.uniform(.2, 2.9); r0, r1 = .37, .39; P.append(C.tube('pp', [(r1 * math.cos(a), -.62, 1.05 + r1 * math.sin(a)), ((r1 + .05) * math.cos(a), -.45, 1.05 + (r1 + .05) * math.sin(a)), ((r1 - .01) * math.cos(a + .25), -.05, 1.05 + (r1 - .01) * math.sin(a + .25)), ((r1 + .02) * math.cos(a + .3), .30, 1.05 + (r1 + .02) * math.sin(a + .3)), (.35 * math.cos(a + .3), .42, 1.05 + .35 * math.sin(a + .3))], radius=q.choice((.009, .013, .018)), mat=M[q.choice(('cop', 'stl', 'gun'))], res=8, bevel_res=3))
    P += [C.rbox('gb', (.30, .34, .20), (0, -.42, .60), M['gun'], bev=.03, segs=3), turned(M, 'stl', [(0, 0), (.07, 0), (.07, .05), (.05, .07), (0, .07)], (.19, -.42, .60), RY(90), 24)]
    for y in (-.86, .30): P += [C.tube('cr', [(-.42, y, 1.05), (-.36, y, .78), (0, y, .635 if y > 0 else .55), (.36, y, .78), (.42, y, 1.05)], radius=.032, mat=M['yel'], res=8, bevel_res=3)] + [pipe(M, 'yel', [(s * .37, y, .80), (s * .48, y, .22)], .030) for s in (-1, 1)]
    P += [pipe(M, 'yel', [(s * .48, -1.0, .22), (s * .48, .62, .22)], .034) for s in (-1, 1)] + [pipe(M, 'yel', [(-.48, y, .22), (.48, y, .22)], .030) for y in (-1.0, .62)] + [o for sx in (-1, 1) for y in (-1.0, .62) for o in (turned(M, 'rub', [(0, -.024), (.075, -.024), (.085, -.012), (.085, .012), (.075, .024), (0, .024)], (sx * .48, y, .085), RY(90), 28), turned(M, 'stl', [(0, -.028), (.045, -.028), (.045, .028), (0, .028)], (sx * .48, y, .085), RY(90), 20), box(M, 'gun', (.09, .06, .09), (sx * .48, y, .17), .01, 1))]
    return E(P, 'a turbine on its trolley', dir=(-.9, -1, .35))


def bc_lab():
    """the chemist's bench: glass, a burner, a centrifuge, a microscope, racks of tubes, a hood over it"""
    M, P, q = Lz(), [], Q(12); W = 2.6
    P += [box(M, 'wht', (W, .74, .04), (0, 0, .90), .008, 2), box(M, 'blk', (W - .06, .68, .80), (0, .02, .48), .01, 2), box(M, 'rub', (W - .10, .60, .08), (0, .04, .04), 0, 1)] + [o for k in range(5) for o in (box(M, 'gun', (.48, .018, .66), (-1.04 + .52 * k, -.33, .50), .006, 1), box(M, 'stl', (.16, .02, .014), (-1.04 + .52 * k, -.35, .78), .004, 1))]
    P += [box(M, 'blk', (W, .26, .03), (0, .24, 1.42), .006, 1)] + [box(M, 'gun', (.03, .26, .52), (x, .24, 1.17), .004, 1) for x in (-W / 2 + .03, 0, W / 2 - .03)] + [box(M, 'whl', (W - .2, .03, .010), (0, .14, 1.402), 0, 1)]
    fl = lambda x, y, r, h, m, z=.92, f=.55: [turned(M, 'lab', [(0, .003), (r * .8, .003), (r, r * .25), (r * .55, h * .62), (r * .26, h * .72), (r * .26, h * .94), (r * .34, h)], (x, y, z), None, 26), turned(M, m, [(0, .006), (r * .77, .006), (r * .95, r * .25), (r * (.95 - .5 * f), h * .62 * f + r * .1), (0, h * .62 * f + r * .1)], (x, y, z), None, 24)]
    P += fl(-.95, -.10, .075, .20, 'liq') + fl(-.72, .02, .055, .16, 'liqb') + fl(-.20, -.02, .09, .24, 'liqb', 1.06) + [turned(M, 'gun', [(0, 0), (.07, 0), (.07, .012), (.012, .02), (.012, .10), (.016, .11), (.012, .12), (0, .12)], (-.20, -.02, .92), None, 24), turned(M, 'cyan', [(0, 0), (.010, .008), (.006, .026), (0, .036)], (-.20, -.02, 1.035), None, 12), C.tube('tr', [(-.28, -.10, .92), (-.26, -.08, 1.055), (-.14, .04, 1.055), (-.12, .06, .92)], radius=.004, mat=M['stl'], res=2, bevel_res=2)]
    coil = [(-.20, -.02, 1.30), (-.16, .02, 1.345), (-.05, .05, 1.33)] + [(.05 + .012 * k * .5, .05 + .025 * math.sin(k * 1.05), 1.26 - .011 * k + .025 * math.cos(k * 1.05)) for k in range(24)] + [(.22, .04, .98)]; P += [C.tube('co', coil, radius=.0045, mat=M['lab'], res=4, bevel_res=3)] + fl(.24, .02, .05, .13, 'liq', .92, .3)
    P += [turned(M, 'wht', [(0, 0), (.17, 0), (.18, .02), (.18, .16), (.155, .20), (0, .215)], (.62, -.02, .92), None, 36), turned(M, 'blk', [(0, .216), (.05, .214), (.045, .235), (0, .24)], (.62, -.02, .92), None, 24), box(M, 'sgl', (.10, .01, .04), (.62, -.202, 1.0), .003, 1), box(M, 'grn', (.05, .004, .012), (.615, -.208, 1.0), 0, 1)]
    P += [box(M, 'blk', (.13, .19, .03), (1.0, -.06, .935), .01, 2), C.tube('ma', [(1.0, .02, .95), (1.0, .045, 1.08), (1.0, .015, 1.17), (1.0, -.04, 1.19)], radius=.020, mat=M['wht'], res=7, bevel_res=4), at(turned(M, 'blk', [(0, -.09), (.012, -.09), (.018, -.03), (.022, 0), (.022, .10), (.027, .11), (.027, .145), (0, .145)], (0, 0, 0), None, 22), (1.0, -.075, 1.15), RX(18)), box(M, 'gun', (.10, .10, .010), (1.0, -.065, 1.02), .003, 1), turned(M, 'whl', [(0, 0), (.018, 0), (.018, .006), (0, .006)], (1.0, -.065, .953), None, 16), knurl(M, 'stl', 1.022, .04, 1.03, .02, .016, RY(90))]
    for r in range(2): P += [box(M, 'wht', (.26, .05, .008), (-1.0 + .34 * r, -.24, .945 + .05 * k), .002, 1) for k in range(2)] + [o for k in range(7) for o in (turned(M, 'lab', [(0, 0), (.009, .004), (.010, .02), (.010, .115), (.012, .118)], (-1.105 + .34 * r + .035 * k, -.24, .932), None, 12), turned(M, q.choice(('liq', 'liqb', 'redl', 'liq')), [(0, .003), (.0085, .005), (.0085, q.uniform(.03, .08)), (0, .055)], (-1.105 + .34 * r + .035 * k, -.24, .932), None, 10))]
    for k in range(15): r, h = q.uniform(.026, .045), q.uniform(.10, .22); x = -1.17 + .167 * k; P += [turned(M, q.choice(('plb', 'lab', 'wht', 'cop')), [(0, 0), (r, 0), (r, h * .7), (r * .4, h * .84), (r * .4, h), (0, h)], (x, .25, 1.435), None, 18), turned(M, 'dialw', [(r + .0006, h * .2), (r + .0006, h * .55)], (x, .25, 1.435), None, 18)]
    return E(P, 'the chemist’s bench', dir=(-.4, -1, .45))


def bc_med():
    """a table for stitching him up: steel and black leather, a lamp of six lights on an arm, a monitor, a drip, a trolley of instruments"""
    M, P = Lz(), []; P += [C.softbox('md', (.70, 2.02, .10), radius=.045, step=.05, mat=M['tray'], loc=(0, 0, .86)), box(M, 'stl', (.72, 2.04, .05), (0, 0, .79), .012, 2), C.softbox('pl', (.46, .30, .09), radius=.04, step=.03, mat=M['wht'], loc=(0, .80, .935)), turned(M, 'gun', [(0, 0), (.30, 0), (.31, .03), (.28, .07), (.13, .10), (.11, .16), (.11, .76), (0, .77)], (0, 0, 0), None, 36)]
    P += [pipe(M, 'stl', [(s * .39, -.7, .82), (s * .39, .6, .82)], .012) for s in (-1, 1)] + [box(M, 'can', (.715, .06, .104), (0, y, .861), .006, 1) for y in (-.45, .25)]
    P += [turned(M, 'gun', [(0, 0), (.26, 0), (.26, .03), (.05, .06), (.035, .10), (.035, 2.30), (0, 2.31)], (-.95, .75, 0), None, 28), C.tube('ar', [(-.95, .75, 2.25), (-.60, .55, 2.42), (-.15, .15, 2.36), (0, .05, 2.20)], radius=.026, mat=M['gun'], res=10, bevel_res=4), turned(M, 'wht', [(0, .12), (.10, .11), (.33, .03), (.35, 0), (.33, -.02), (0, -.02)], (0, .05, 2.08), None, 44)] + [turned(M, 'whl', [(0, 0), (.062, 0), (.058, .008), (0, .010)], (.20 * math.cos(TAU * k / 6), .05 + .20 * math.sin(TAU * k / 6), 2.052), None, 22) for k in range(6)] + [turned(M, 'whl', [(0, 0), (.062, 0), (.058, .008), (0, .010)], (0, .05, 2.052), None, 22)]
    P += [pipe(M, 'stl', [(.72, .95, .04), (.72, .95, 2.0)], .012), C.tube('hk', [(.60, .95, 1.96), (.60, .95, 2.02), (.72, .95, 2.05), (.84, .95, 2.02), (.84, .95, 1.96)], radius=.007, mat=M['stl'], res=6, bevel_res=3), C.softbox('bg', (.13, .035, .21), radius=.016, step=.02, mat=M['liqb'], loc=(.60, .95, 1.82)), cable(M, [(.60, .95, 1.71), (.62, .90, 1.3), (.50, .6, 1.0), (.30, .4, .94)], .003, 'lab')] + [pipe(M, 'stl', [(.72, .95, .06), (.72 + .24 * math.cos(TAU * k / 5), .95 + .24 * math.sin(TAU * k / 5), .03)], .012) for k in range(5)]
    P += move(frame(M, .52, .34)[:3], (.72, .86, 1.42), RZ(20)) + [C.tube('ec', [(.50 + .018 * k, .800 - .0066 * k * 0 + .0, 1.42 + (.10 if k % 8 == 3 else -.04 if k % 8 == 4 else 0)) for k in range(0)], radius=.002, mat=M['grn'])] if 0 else move(frame(M, .52, .34)[:3], (.72, .86, 1.42)) + [C.tube('ec', [(.49 + .019 * k, .826, 1.44 + (.10 if k % 8 == 3 else -.05 if k % 8 == 4 else 0)) for k in range(25)], radius=.0022, mat=M['grn'], res=1, bevel_res=1, smooth_path=False)]
    P += [box(M, 'stl', (.62, .42, .02), (-.95, -.35, z), .006, 1) for z in (.86, .42)] + [pipe(M, 'stl', [(-.95 + sx * .29, -.35 + sy * .19, .05), (-.95 + sx * .29, -.35 + sy * .19, .90)], .010) for sx in (-1, 1) for sy in (-1, 1)] + [turned(M, 'rub', [(0, -.012), (.03, -.012), (.03, .012), (0, .012)], (-.95 + sx * .29, -.35 + sy * .19, .03), RY(90), 16) for sx in (-1, 1) for sy in (-1, 1)] + [box(M, 'wht', (.40, .26, .006), (-.97, -.35, .874), .002, 1)] + [pipe(M, 'stl', [(-1.12 + .045 * k, -.44, .882), (-1.12 + .045 * k, -.27 - .01 * (k % 3), .882)], .004) for k in range(7)] + [turned(M, 'stl', [(0, .01), (.05, .008), (.075, .04), (.078, .04), (.053, 0), (0, 0)], (-.74, -.40, .872), None, 24), turned(M, 'can', [(.012, 0), (.035, 0), (.035, .06), (.012, .06)], (-.74, -.25, .872), None, 20)]
    return E(P, 'the table where he gets stitched up', dir=(-.8, -1, .45))


# ------------------------------------------------------------------------------------------ training
def bc_bag():
    """a gantry with the heavy bag, a speed ball and rings on straps"""
    M, P = Lz(), []
    for s in (-1, 1): P += [box(M, 'blk', (.12, .12, 3.3), (s * 1.9, 0, 1.65), .012, 2), box(M, 'gun', (.16, 1.5, .08), (s * 1.9, 0, .04), .012, 1)] + [pipe(M, 'blk', [(s * 1.9, t * .68, .08), (s * 1.9, 0, .95)], .034) for t in (-1, 1)] + [bolt(M, s * 1.9 + a * .05, b * .6, .08, None, .018) for a in (-1, 1) for b in (-1, 1)]
    P += [box(M, 'blk', (3.92, .14, .16), (0, 0, 3.32), .012, 2)] + [pipe(M, 'blk', [(s * 1.88, 0, 2.7), (s * 1.3, 0, 3.26)], .032) for s in (-1, 1)]
    pr = [(0, .0), (.13, .005), (.175, .03), (.182, .08), (.184, .4), (.188, .7), (.182, 1.0), (.178, 1.18), (.16, 1.215), (0, 1.22)]; P += [turned(M, 'tray', pr, (-.75, 0, .78), None, 44)] + [turned(M, 'can', [(.1865, z), (.1925, z + .005), (.1925, z + .055), (.1865, z + .06)], (-.75, 0, .78), None, 44) for z in (.12, .58, 1.04)]
    for k in range(4): a = TAU * k / 4 + .4; P += [C.tube('ch', [(-.75 + .16 * math.cos(a), .16 * math.sin(a), 1.99), (-.75 + .02 * math.cos(a), .02 * math.sin(a), 2.42)], radius=.007, mat=M['stl'], res=2, bevel_res=2)]
    link = lambda x, z, t: at(C.tube('lk', [(.014 * math.cos(b), 0, .026 * math.sin(b)) for b in [TAU * j / 12 for j in range(12)]], radius=.0045, mat=M['stl'], res=2, bevel_res=2, closed=True), (x, 0, z), RZ(90 * t)); P += [link(-.75, 2.43 + .042 * k, k % 2) for k in range(20)] + [turned(M, 'stl', [(0, 0), (.04, 0), (.04, .03), (0, .03)], (-.75, 0, 3.22), None, 18)]
    for s in (-.28, .28): x = .85 + s; P += [box(M, 'can', (.036, .006, 1.25), (x, .0, 2.62), .001, 1), at(C.tube('ri', [(.115 * math.cos(b), 0, .115 * math.sin(b)) for b in [TAU * j / 36 for j in range(36)]], radius=.0145, mat=M['wood'], res=2, bevel_res=4, closed=True), (x, 0, 1.885)), box(M, 'stl', (.05, .012, .035), (x, -.004, 2.16), .003, 1)]
    return E(P, 'the bag and the rings', dir=(-.6, -1, .2))


def bc_mats():
    """the training floor: six thick mats laced together, scuffed, a worn line across"""
    M, P, q = Lz(), [], Q(2)
    for i in range(3):
        for j in range(2): P += [C.softbox('mt', (1.985, 1.985, .055), radius=.022, step=.12, mat=M['matt'], loc=(-2 + 2 * i, -1 + 2 * j, .0275), uv=.6)]
    P += [box(M, 'wht', (5.4, .035, .002), (0, s * 1.75, .0555), 0, 1) for s in (-1, 1)] + [box(M, 'wht', (.035, 3.5, .002), (s * 2.7, 0, .0555), 0, 1) for s in (-1, 1)] + [C.tube('ci', [(.72 * math.cos(b), .72 * math.sin(b), .0555) for b in [TAU * j / 48 for j in range(48)]], radius=.007, mat=M['wht'], res=1, bevel_res=1, closed=True)]
    return E(P, 'the training mats', dir=(-.4, -1, .8))


def bc_staves():
    """staves, wooden swords and a few things less kind, in a rack against the rock"""
    M, P = Lz(), [box(Lz(), 'blk', (1.9, .06, .10), (0, .10, z), .01, 1) for z in ()]; P += [box(M, 'blk', (1.9, .07, .09), (0, .12, z), .01, 1) for z in (.55, 1.45)] + [box(M, 'blk', (.09, .09, 1.9), (s * .92, .14, .95), .01, 1) for s in (-1, 1)] + [box(M, 'gun', (1.95, .42, .06), (0, .0, .03), .01, 1)]
    for k in range(5): x = -.74 + .13 * k; P += [at(turned(M, 'wood', [(0, 0), (.015, 0), (.0165, .3), (.017, .95), (.0165, 1.6), (.015, 1.86), (0, 1.86)], (0, 0, 0), None, 14), (x, -.02, .06), RX(-3)), box(M, 'gun', (.05, .10, .014), (x, .06, 1.45), .003, 1)]
    for k in range(3): x = .0 + .14 * k; P += [at(C.tube('bk', [(0, 0, 0), (0, .006, .3), (0, .022, .62), (0, .05, .98)], radius=.0145, mat=M['wood'], res=8, bevel_res=3), (x, -.03, .08)), at(turned(M, 'wood', [(.012, 0), (.036, 0), (.036, .008), (.012, .008)], (0, 0, 0), None, 20), (x, -.026, .34))]
    for k in range(4): x = .47 + .11 * k; P += [turned(M, 'rub', [(0, 0), (.014, .003), (.015, .16), (.012, .17), (.012, .56), (.014, .57), (.013, .60), (0, .60)], (x, .03, 1.12), None, 14), box(M, 'gun', (.045, .08, .012), (x, .07, 1.45), .003, 1)]
    return E(P, 'a rack of staves', dir=(-.5, -1, .2))


# ------------------------------------------------------------------------------------------ the cave's own works
def bc_turn():
    """the car's table: a steel ring let into the rock, plates that meet in the middle, a line of light round it"""
    M, P = Lz(), []; seg = 72; R0 = 3.9; ringp = lambda pr, m: turned(M, m, pr, (0, 0, 0), None, seg)
    P += [ringp([(R0, 0), (R0, .045), (R0 + .06, .05), (R0 + .34, .05), (R0 + .46, .0)], 'gun'), ringp([(R0 - .05, .0), (R0 - .05, .030), (R0 - .005, .030), (R0 - .005, 0)], 'cyan'), ringp([(0, .034), (.42, .034), (.44, .03), (.44, 0)], 'gun')]
    for k in range(12):
        a0, a1 = TAU * k / 12 + .006, TAU * (k + 1) / 12 - .006; arc = lambda r: [(r * math.cos(a0 + (a1 - a0) * j / 6), r * math.sin(a0 + (a1 - a0) * j / 6)) for j in range(7)]; ring_ = arc(R0 - .08) + arc(.47)[::-1]; P.append(C.loft('pl', [[(x, y, z) for x, y in ring_] for z in (.0, .032)], M['chq'], cap_end=True, smooth=False, uv=1.2))
        a = (a0 + a1) / 2; P += [bolt(M, r * math.cos(a + d), r * math.sin(a + d), .032, None, .018) for r, d in ((3.65, .2), (3.65, -.2), (.62, 0))] + [bolt(M, (R0 + .2) * math.cos(a), (R0 + .2) * math.sin(a), .05, None, .026)]
    P += [at(box(M, 'yel', (.30, .06, .002), (0, 0, .051), 0, 1), ((R0 + .2) * math.cos(TAU * k / 36 + .04), (R0 + .2) * math.sin(TAU * k / 36 + .04), 0), RZ(360 * k / 36 + 45 + 2)) for k in range(36) if k % 3]
    return E(P, 'the car’s turntable', dir=(-.4, -1, .7))


def bc_rail():
    """2.4 m of rail along the drop: posts bolted down, two pipes, a mesh of cable"""
    M, P = Lz(), []
    for x in (-1.2, 0): P += [box(M, 'blk', (.07, .07, 1.06), (x, 0, .53), .008, 1), box(M, 'gun', (.18, .18, .02), (x, 0, .01), .004, 1)] + [bolt(M, x + a * .06, b * .06, .02, None, .012) for a in (-1, 1) for b in (-1, 1)]
    P += [pipe(M, 'gun', [(-1.2, 0, 1.08), (1.2, 0, 1.08)], .028), pipe(M, 'gun', [(-1.2, 0, .12), (1.2, 0, .12)], .016)] + [pipe(M, 'stl', [(-1.2, 0, z), (1.2, 0, z)], .0045) for z in (.28, .44, .60, .76, .92)] + [box(M, 'cyan', (.03, .006, .05), (x, -.037, .95), 0, 1) for x in (-1.2, 0)]
    return E(P, 'a length of rail', dir=(-.4, -1, .2))


def bc_lift():
    """the lift down from the study: an iron cage of the house's own age, brass gates folded back, its rails running up into the rock"""
    M, P = Lz(), []; w = 1.05
    P += [turned(M, 'gun', [(0, 0), (1.75, 0), (1.78, .03), (1.78, .10), (1.70, .13), (0, .13)], (0, 0, 0), None, 56), turned(M, 'brs2', [(1.70, .13), (1.72, .13), (1.72, .15), (1.70, .15)], (0, 0, 0), None, 56), box(M, 'wood', (2 * w, 2 * w, .03), (0, 0, .145), .004, 1, uv=.9)] + [box(M, 'chq', (1.3, .7, .02), (0, -1.75, .075), .004, 1)]
    for a in (-1, 1):
        for b in (-1, 1): P += [box(M, 'blk', (.07, .07, 2.55), (a * w, b * w, 1.42), .008, 1), at(turned(M, 'brs2', [(0, 0), (.05, .01), (.055, .05), (.03, .08), (.04, .12), (.02, .18), (0, .22)], (0, 0, 0), None, 20), (a * w, b * w, 2.72))]
    wall_ = lambda f: [f(pipe(M, 'blk', [(-w + .1 + .10 * k, 0, .2), (-w + .1 + .10 * k, 0, 2.55)], .0075)) for k in range(20)] + [f(box(M, 'blk', (2 * w, .03, .05), (0, 0, z), .005, 1)) for z in (.22, 1.05, 1.9, 2.55)] + [f(C.tube('sc', [(-w + .3 + .5 * k + s * .16 * (1 - t / 22) * math.cos(t * .55), 0, 2.22 + .20 * (1 - t / 22) * math.sin(t * .55)) for t in range(20)], radius=.0085, mat=M['brs2'], res=3, bevel_res=2)) for k in range(4) for s in (-1, 1)]
    P += wall_(lambda o: at(o, (-w, 0, 0), RZ(90))) + wall_(lambda o: at(o, (w, 0, 0), RZ(90))) + wall_(lambda o: at(o, (0, w, 0)))
    for s in (-1, 1):                                                                    # the front gates, folded
        for k in range(5): P.append(pipe(M, 'brs2', [(s * (w - .06 - .045 * k), -w, .19), (s * (w - .06 - .045 * k), -w, 2.45)], .009))
        P += [pipe(M, 'brs2', [(s * (w - .06 - .045 * k), -w - .012, .3 + .5 * j), (s * (w - .06 - .045 * (k + 1)), -w - .012, .55 + .5 * j)], .005) for k in range(4) for j in range(4)]
    P += [box(M, 'blk', (2 * w + .16, 2 * w + .16, .08), (0, 0, 2.70), .012, 2), C.loft('rf', [[(a * r, b * r, z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for r, z in ((w, 2.74), (w * .9, 2.90), (w * .45, 3.08), (.16, 3.14))], M['blk'], cap_end=True, smooth=False), box(M, 'brs2', (2 * w + .02, .02, .14), (0, -w - .06, 2.60), .004, 1), turned(M, 'whl', [(0, 0), (.16, 0), (.15, -.03), (0, -.05)], (0, 0, 2.655), None, 28), turned(M, 'brs2', [(.155, .01), (.19, .01), (.18, -.03), (.155, -.02)], (0, 0, 2.655), None, 28)]
    P += [box(M, 'gun', (.10, .16, 13.8), (s * (w + .24), .0, 7.0), .01, 1) for s in (-1, 1)] + [box(M, 'gun', (2 * w + .6, .08, .08), (0, .0, 4.0 + 2.6 * k), .008, 1) for k in range(4)] + [pipe(M, 'stl', [(x, .05, 3.1), (x, .05, 13.9)], .012) for x in (-.09, -.03, .03, .09)] + [box(M, 'brs2', (.10, .03, .22), (w - .10, w - .05, 1.25), .006, 1)] + [at(turned(M, m, [(0, 0), (.018, 0), (.015, .010), (0, .012)], (0, 0, 0), None, 16), (w - .10, w - .065, 1.31 - .06 * k), FY) for k, m in enumerate(('amb', 'plb', 'plb'))]
    return E(P, 'the lift to the study', dir=(-.55, -1, .1), zoom=1.0)


def bc_work():
    """a work light on a tripod, two lamps on a bar"""
    M, P = Lz(), [pipe(Lz(), 'yel', [(0, 0, .7), (0, 0, 1.95)], .018)]; P += [pipe(M, 'yel', [(0, 0, .80), (.52 * math.cos(TAU * k / 3 + .5), .52 * math.sin(TAU * k / 3 + .5), .02)], .015) for k in range(3)] + [pipe(M, 'gun', [(-.34, 0, 1.95), (.34, 0, 1.95)], .014)]
    for s in (-1, 1): G = [C.rbox('hs', (.28, .10, .20), (0, .05, 0), M['yel'], bev=.02, segs=2), box(M, 'whl', (.24, .008, .16), (0, -.004, 0), .003, 1)] + [pipe(M, 'gun', [(-.13, -.022, z), (.13, -.022, z)], .003) for z in (-.05, 0, .05)] + [box(M, 'gun', (.26, .012, .012), (0, .108, -.07 + .035 * k), 0, 1) for k in range(5)]; P += move(G, (s * .22, -.03, 2.10), RZ(s * 12) @ RX(16))
    return E(P + [cable(M, [(0, .02, 1.6), (.06, .10, .9), (.12, .3, .05), (.5, .8, .015), (1.0, .7, .015)], .008)], 'a work light', dir=(-.5, -1, .1))


def bc_gen():
    """the generator that keeps the cave alive: a long block, cooling fins, a flywheel guard, dials, pipes into the rock"""
    M, P, q = Lz(), [], Q(7); P += [box(M, 'gun', (3.1, 1.2, .16), (0, 0, .08), .015, 2), C.rbox('bk', (1.55, .86, .92), (-.45, 0, .66), M['blk'], bev=.05, segs=3)] + [box(M, 'blk', (.035, .98, .72), (-1.12 + .095 * k, 0, .70), .006, 1) for k in range(15)] + [turned(M, 'gun', [(0, 0), (.50, 0), (.53, .03), (.53, .24), (.50, .27), (0, .27)], (.42, 0, .68), RY(90), 48), turned(M, 'cop', [(0, 0), (.36, 0), (.40, .05), (.40, .62), (.36, .68), (.12, .72), (0, .72)], (.72, 0, .68), RY(90), 44)] + [turned(M, 'gun', [(.402, .10 + .10 * k), (.415, .11 + .10 * k), (.415, .14 + .10 * k), (.402, .15 + .10 * k)], (.72, 0, .68), RY(90), 44) for k in range(5)]
    P += [turned(M, 'gun', [(0, 0), (.11, 0), (.12, .02), (.12, .14), (.09, .18), (0, .18)], (-1.05 + .30 * k, 0, 1.10), None, 24) for k in range(5)] + [C.tube('mn', [(-1.05 + .30 * k, -.12, 1.20), (-1.05 + .30 * k, -.30, 1.32), (-1.05 + .30 * k, -.46, 1.20)], radius=.035, mat=M['cop'], res=8, bevel_res=4) for k in range(5)] + [pipe(M, 'cop', [(-1.3, -.46, 1.17), (.35, -.46, 1.17)], .055), C.tube('ex', [(.3, .36, 1.05), (.35, .42, 1.6), (.30, .55, 2.3), (.10, .95, 2.9), (0, 1.6, 3.1)], radius=.10, mat=M['gun'], res=12, bevel_res=5)]
    P += [box(M, 'blk', (.70, .20, .60), (-.45, -.62, .86), .015, 2)] + [o for k in range(6) for o in (turned(M, 'brs2', [(.060, 0), (.075, 0), (.075, .02), (.062, .024)], (-.66 + .21 * (k % 3), -.72, 1.03 - .21 * (k // 3)), FY, 28), turned(M, 'dialw', [(0, .004), (.062, .004), (.062, .007), (0, .007)], (-.66 + .21 * (k % 3), -.72, 1.03 - .21 * (k // 3)), FY, 28), at(box(M, 'redl', (.005, .002, .048), (0, -.010, .020), 0, 1), (-.66 + .21 * (k % 3), -.72, 1.03 - .21 * (k // 3)), RY(q.uniform(-110, 110))))] + [box(M, m, (.022, .010, .022), (-.70 + .07 * k, -.722, .64), .003, 1) for k, m in enumerate(('grn', 'grn', 'amb', 'grn', 'redl'))]
    P += [cable(M, [(1.4, -.2 + .15 * k, .5), (1.75, -.2 + .15 * k, .3), (2.1, -.1 + .2 * k, .05), (2.6, .2 + .25 * k, .04)], .036) for k in range(3)] + [bolt(M, x, s * .52, .16, None, .03) for x in (-1.4, -.5, .5, 1.4) for s in (-1, 1)]
    return E(P, 'the generator', dir=(-.5, -1, .4))


def bc_clockface():
    """the old Gotham station clock he brought down after the night it stopped: four metres across, cracked, leaning on the rock with its hands at 11:24"""
    M, P = Lz(), []; f = lambda pr, m, s=72: turned(M, m, pr, (0, 0, 0), FY, s); P += [f([(1.80, -.16), (2.02, -.14), (2.08, -.04), (2.05, .10), (1.96, .16), (1.86, .13), (1.80, .04)], 'brs2'), f([(0, 0), (1.82, 0), (1.82, .012), (0, .012)], 'dialw'), f([(1.70, .012), (1.725, .012), (1.725, .018), (1.70, .018)], 'plb'), f([(1.16, .012), (1.18, .012), (1.18, .018), (1.16, .018)], 'plb'), f([(0, .03), (.10, .03), (.09, .075), (.03, .09), (0, .09)], 'brs2', 36)]
    for k in range(60): a = 6 * k; P.append(at(box(M, 'plb', (.028 if k % 5 == 0 else .010, .006, .085 if k % 5 == 0 else .05), (0, -.014, 1.655), 0, 1), (0, 0, 0), RY(a)))
    N = ('XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI')
    for k, s in enumerate(N):
        x, G = 0, []
        for c in s:
            if c == 'I': G += [box(M, 'plb', (.050, .008, .36), (x, -.015, 0), 0, 1), box(M, 'plb', (.09, .008, .02), (x, -.015, .17), 0, 1), box(M, 'plb', (.09, .008, .02), (x, -.015, -.17), 0, 1)]; x += .085
            elif c == 'V': G += [at(box(M, 'plb', (.052, .008, .37), (0, 0, 0), 0, 1), (x - .01, -.015, 0), RY(-13)), at(box(M, 'plb', (.022, .008, .37), (0, 0, 0), 0, 1), (x + .075, -.015, 0), RY(13))]; x += .19
            else: G += [at(box(M, 'plb', (.052, .008, .39), (0, 0, 0), 0, 1), (x + .04, -.015, 0), RY(24)), at(box(M, 'plb', (.022, .008, .39), (0, 0, 0), 0, 1), (x + .04, -.016, 0), RY(-24))]; x += .19
        w = x; P += [at(o, (0, 0, 0), RY(30 * k)) for o in move(G, (-w / 2 + .04, 0, 1.44))]
    def hand(L, w, a, y): pts = [(-w * .3, -.35), (w * .3, -.35), (w * .5, -.2), (w * .28, 0), (w * .42, L * .5), (w * 1.1, L * .66), (w * .35, L * .78), (0, L), (-w * .35, L * .78), (-w * 1.1, L * .66), (-w * .42, L * .5), (-w * .28, 0), (-w * .5, -.2)]; return at(C.loft('hd', [[(x, yy, z) for x, z in pts] for yy in (y, y - .012)], M['plb'], cap_start=True, cap_end=True, smooth=False), (0, 0, 0), RY(a))
    P += [hand(1.05, .075, 30 * 11 + 12, -.034), hand(1.58, .055, 144, -.055)]; crack = [(-.3, .9), (-.12, .62), (-.24, .30), (.05, .06), (.02, -.30), (.28, -.62), (.22, -.98), (.55, -1.35), (.62, -1.70)]; P += [C.tube('ck', [(x, -.0135, z) for x, z in crack], radius=.0045, mat=M['plb'], res=1, bevel_res=1, smooth_path=False)] + [C.tube('ck', [(x, -.0135, z), (x + dx, -.0135, z + dz), (x + dx * 1.9, -.0135, z + dz * 1.6)], radius=.003, mat=M['plb'], res=1, bevel_res=1, smooth_path=False) for (x, z), dx, dz in ((crack[1], .3, .12), (crack[3], -.34, -.10), (crack[5], .30, .10), (crack[6], -.25, -.24))]
    return E([at(o, (0, 0, 0), RX(-13)) for o in P], 'the stopped clock', dir=(-.4, -1, .1))


def bc_frost():
    """a sealed flask from the cold man's last job: a finned steel drum, a thick window, blue ice still in it"""
    M, P = Lz(), []; P += [turned(M, 'gun', [(0, 0), (.44, 0), (.46, .03), (.46, .16), (.40, .20), (0, .20)], (0, 0, 0), None, 44), turned(M, 'clr', [(.34, .20), (.34, 1.42)], (0, 0, 0), None, 44), turned(M, 'gun', [(0, 1.42), (.40, 1.42), (.46, 1.46), (.46, 1.60), (.36, 1.70), (.12, 1.78), (.10, 1.92), (0, 1.93)], (0, 0, 0), None, 44)] + [box(M, 'stl', (.035, .05, 1.26), (.37 * math.cos(TAU * k / 6), .37 * math.sin(TAU * k / 6), .81), .008, 1) for k in range(6)]
    q = Q(6); P += [at(C.loft('ic', [[(r * math.cos(TAU * j / 6 + .2), r * math.sin(TAU * j / 6 + .2), z) for j in range(6)] for r, z in ((.055, 0), (.07, .1), (.055, h * .8), (.004, h))], M['liqb'], cap_start=True, cap_end=True, smooth=False), (q.uniform(-.17, .17), q.uniform(-.17, .17), .20), RX(q.uniform(-14, 14)) @ RY(q.uniform(-14, 14))) for h in [q.uniform(.35, .95) for _ in range(13)]] + [turned(M, 'cyan', [(0, .205), (.30, .205), (.30, .212), (0, .212)], (0, 0, 0), None, 32)]
    P += [C.tube('hs', [(.40, 0, 1.55), (.58, .05, 1.5), (.62, .1, .9), (.52, .1, .25), (.42, .05, .12)], radius=.028, mat=M['rub'], res=10, bevel_res=4), turned(M, 'brs2', [(.055, 0), (.07, 0), (.07, .02), (.055, .024)], (0, -.46, 1.53), FY, 24), turned(M, 'dialw', [(0, .005), (.056, .005), (0, .008)], (0, -.46, 1.53), FY, 24)]
    return E(P, 'the cold man’s flask', dir=(-.5, -1, .25))


def bc_jack():
    """a jack-in-the-box as tall as a man's waist, taken off the pier: painted boards, a crank, the head sprung and hanging"""
    M, P = Lz(), []; q = Q(3); P += [box(M, 'wood', (.80, .80, .78), (0, 0, .42), .012, 2)] + [box(M, 'red', (.84, .05, .07), (0, s * .40, z), .008, 1) for s in (-1, 1) for z in (.06, .78)] + [box(M, 'red', (.05, .84, .07), (s * .40, 0, z), .008, 1) for s in (-1, 1) for z in (.06, .78)] + [box(M, 'yel', (.05, .05, .70), (a * .40, b * .40, .42), .006, 1) for a in (-1, 1) for b in (-1, 1)]
    P += [at(C.loft('st', [[(r * math.cos(TAU * j / 10 + .314), y, r * math.sin(TAU * j / 10 + .314)) for j, r in ((j, .22 if j % 2 else .09) for j in range(10))] for y in (0, -.012)], M['yel'], cap_end=True, smooth=False), (0, -.402, .42)), at(box(M, 'wood', (.80, .04, .80), (0, 0, 0), .01, 1), (0, .46, 1.13), RX(-14)), pipe(M, 'stl', [(.40, 0, .45), (.52, 0, .45), (.52, -.14, .36), (.60, -.14, .36)], .012), turned(M, 'red', [(0, 0), (.025, .01), (.03, .05), (.02, .09), (0, .10)], (.59, -.14, .36), RY(90), 16)]
    sp = [(.15 * math.cos(t * .62) + .30 * (t / 64) ** 2, -.10 * (t / 64) + .15 * math.sin(t * .62) - .42 * (t / 64) ** 3, .78 + .86 * math.sin(min(1, t / 64) * 1.75)) for t in range(65)]; P.append(C.tube('sg', sp, radius=.010, mat=M['stl'], res=3, bevel_res=2)); hx, hy, hz = sp[-1]
    G = [C.softbox('he', (.30, .28, .34), radius=.13, step=.03, mat=M['wht']), turned(M, 'red', [(0, 0), (.032, .012), (.034, .035), (0, .05)], (0, -.13, .0), FY, 18), C.tube('sm', [(-.10, -.125, -.04), (-.06, -.142, -.085), (0, -.147, -.10), (.06, -.142, -.085), (.10, -.125, -.04)], radius=.009, mat=M['red'], res=6, bevel_res=3)] + [turned(M, 'plb', [(0, 0), (.026, .004), (0, .010)], (s * .06, -.135, .055), FY, 16) for s in (-1, 1)] + [C.loft('ht', [[(s * .02 + (s * .34 * t + r * math.cos(b)), r * math.sin(b), .13 + .20 * math.sin(t * 2.6)) for b in [TAU * j / 12 for j in range(12)]] for t, r in ((0, .10), (.3, .085), (.65, .05), (1, .014))], M['red' if s < 0 else 'yel'], cap_end=True) for s in (-1, 1)] + [C.softbox('bl', (.055, .055, .055), radius=.027, step=.012, mat=M['brs2'], loc=(s * .37, 0, .225)) for s in (-1, 1)] + [C.loft('rf', [[(r * (1 + .12 * math.cos(b * 12)) * math.cos(b), r * (1 + .12 * math.cos(b * 12)) * math.sin(b), z + .015 * math.sin(b * 12)) for b in [TAU * j / 72 for j in range(72)]] for r, z in ((.07, -.17), (.19, -.185), (.19, -.195), (.07, -.19))], M['can'])]
    return E(P + move(G, (hx, hy, hz), RX(38) @ RY(16)), 'the box off the pier', dir=(-.6, -1, .3))


def bc_scythe():
    """the straw man's sickle and mask on a stand under a cone of light"""
    M, P = Lz(), []; P += [turned(M, 'blk', [(0, 0), (.36, 0), (.37, .02), (.37, .10), (.30, .14), (.10, .16), (.05, .22), (.045, 1.0), (.07, 1.04), (0, 1.05)], (0, 0, 0), None, 40), turned(M, 'whl', [(.31, .135), (.325, .135), (.325, .142), (.31, .142)], (0, 0, 0), None, 40), pipe(M, 'gun', [(0, 0, 1.0), (0, 0, 1.5)], .014)]
    n = 26; mk = [[((.115 + .012 * math.sin(3 * b + z * 9)) * w * math.cos(b), (.135 * w) * math.sin(b) + .0, 1.24 + z) for b in [TAU * j / n for j in range(n)]] for z, w in ((0, .62), (.05, .86), (.13, 1.), (.22, 1.02), (.30, .92), (.36, .62), (.385, .25))]; P += [C.loft('mk', mk, M['can'], cap_end=True)] + [turned(M, 'plb', [(0, 0), (.024, .002), (.028, .010), (0, .014)], (s * .045, -.128, 1.47), FY, 14) for s in (-1, 1)] + [C.tube('mo', [(-.065 + .013 * k, -.128 - .008 * math.sin(k * .314 * 3.1), 1.345 + .010 * (k % 2)) for k in range(11)], radius=.0028, mat=M['plb'], res=1, bevel_res=1)] + [pipe(M, 'plb', [(-.06 + .02 * k, -.137, 1.325), (-.06 + .02 * k, -.137, 1.375)], .0022) for k in range(7)] + [C.tube('rp', [(.075 * math.cos(b), .087 * math.sin(b), 1.255 + .006 * math.sin(3 * b)) for b in [TAU * j / 24 for j in range(24)]], radius=.010, mat=M['rope'], res=2, bevel_res=2, closed=True)]
    bl = [(.255 - .255 * math.cos(t), .21 * math.sin(t)) for t in [math.radians(4 + 214 * j / 34) for j in range(35)]]; w = [.004 + .034 * math.sin(math.pi * min(1, .12 + .88 * (1 - j / 34) ** .8)) ** .7 if j < 34 else .0012 for j in range(35)]; P += [at(C.loft('bl', [[(x, -.004, z - a), (x, .004, z - a), (x, .001, z + a)] for (x, z), a in zip(bl, w)], M['stl'], cap_start=True, cap_end=True, smooth=False), (-.36, -.16, .86)), pipe(M, 'wood', [(-.36, -.16, .87), (-.42, -.16, .55)], .017)] + [box(M, 'gun', (.30, .012, .012), (-.20, -.10, .90), .003, 1)]
    return E(P, 'the straw man’s mask and sickle', dir=(-.5, -1, .15))


BUILDERS = {k: v for k, v in globals().items() if k.startswith('bc_') and callable(v)}
if __name__ == '__main__': C.run(BUILDERS)
