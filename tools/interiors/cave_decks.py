"""What was built over the drop in the Batcave: the computer's round deck, the jet's pad, the steel bridges, the stair down from the study clock, the dock with
its boat, the jet, the way out behind the water. Placed by src/caveIn.js on the numbers of cave_plan.py.
Fronts face -Y; metres; the walking level is z 0 and these hang under it (each prints how deep).
    .tools/blender.sh -b -t 3 --python tools/interiors/cave_decks.py -- bc_deck_comp bc_stair ...
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import cave_in as V, cave_plan as PL
from cave_in import C, F, Lz, E, at, box, turned, pipe, mesh, move, flat, glow, RX, RY, RZ, TAU, Vector, Matrix, bolt, cable
import bpy
F.Lazy.MAKE.update({
    'step': lambda: C.pbr('bc_step_stone', asset='Rock035', tint=(.30, .295, .285), mix=.6, rough=.8, rough_tex=False, normal=.9, size=1024), 'wst2': lambda: C.pbr('bc_built_stone', asset='Rock035', tint=(.175, .178, .185), mix=.62, rough=.78, normal=.8, size=1024),
    'warm': lambda: glow('bc_warm', (.6, .38, .16), (1., .56, .20), 3.0), 'rust': lambda: C.pbr('bc_old_iron', asset='Metal032', tint=(.075, .062, .055), mix=.9, rough=.62, metal=.6, normal=.7, size=512), 'plk': lambda: C.pbr('bc_dock_plank', asset='Wood051', tint=(.10, .078, .058), mix=.85, rough=.75, normal=1., size=512),
    'jet': lambda: C.pbr('bc_jet_skin', asset='Metal032', tint=(.026, .028, .033), mix=.95, rough=.42, rough_tex=False, metal=.55, normal=.25, coat=.15, size=512), 'jet2': lambda: C.pbr('bc_jet_panel', asset='Metal032', tint=(.045, .048, .056), mix=.95, rough=.5, rough_tex=False, metal=.6, normal=.3, size=512),
    'cano': lambda: C.pbr('bc_canopy', color=(.012, .014, .020), rough=.04, metal=.6, coat=1., rough_tex=False, normal_tex=False), 'heat': lambda: C.pbr('bc_nozzle', asset='Metal032', tint=(.20, .13, .09), mix=.8, rough=.4, metal=1., normal=.4, size=512),
    'blade': lambda: C.pbr('bc_fan', asset='Metal049A', tint=(.18, .19, .21), rough=.35, metal=1., normal=.2, size=512), 'wline': lambda: flat('bc_deck_paint', (.42, .44, .45), .6), 'paper': lambda: C.pbr('bc_old_paper', asset='Fabric026', tint=(.62, .55, .40), mix=.9, rough=.85, normal=.2, size=512), 'ink': lambda: flat('bc_ink', (.03, .025, .03), .7)})
rg = lambda M, m, pr, n=96: turned(M, m, pr, (0, 0, 0), None, n)


def beam(M, a, b, w=.14, h=.26, m='gun', up=Vector((0, 0, 1))):
    """a steel I from a to b"""
    a, b = Vector(a), Vector(b); x = (b - a).normalized(); y = up.cross(x).normalized(); z = x.cross(y); t = .028; pr = [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, -h / 2 + t), (t / 2, -h / 2 + t), (t / 2, h / 2 - t), (w / 2, h / 2 - t), (w / 2, h / 2), (-w / 2, h / 2), (-w / 2, h / 2 - t), (-t / 2, h / 2 - t), (-t / 2, -h / 2 + t), (-w / 2, -h / 2 + t)]
    return C.loft('bm', [[tuple(p + y * q + z * r) for q, r in pr] for p in (a, b)], M[m], cap_start=True, cap_end=True, smooth=False, uv=1.0)


def text(M, m, s, size, loc, rot=None, ext=.004, font=None):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body, cu.size, cu.align_x, cu.align_y, cu.extrude, cu.resolution_u = s, size, 'CENTER', 'CENTER', ext, 3
    if font: cu.font = bpy.data.fonts.load(font, check_existing=True)
    o = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); q = C.link(bpy.data.objects.new('txt', me)); me.materials.clear(); me.materials.append(M[m]); return at(q, loc, rot or RX(90))
SERIF = '/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf'


def rounddeck(M, R, Rp, rows, seg, deep):
    """a round deck of steel plates: rings of plates on radial beams, a heavy rim with a line of light, struts back to the rock pillar of radius Rp"""
    P = []; rs = [R * k / rows for k in range(rows + 1)]; rs[0] = .0
    for i in range(rows):
        r0, r1 = rs[i] + (.012 if i else 0), rs[i + 1] - .012 - (.30 if i == rows - 1 else 0); n = max(6, round(TAU * r1 / 2.1)); off = (i % 2) * .5
        for k in range(n):
            g = .012 / max(r1, .5); a0, a1 = TAU * (k + off) / n + g, TAU * (k + 1 + off) / n - g; j = max(3, round((a1 - a0) * r1 / .45)); A = [a0 + (a1 - a0) * t / j for t in range(j + 1)]; ring = [(r1 * math.cos(a), r1 * math.sin(a)) for a in A] + ([(r0 * math.cos(a), r0 * math.sin(a)) for a in A[::-1]] if i else [(0, 0)])
            P.append(C.loft('pl', [[(x, y, z) for x, y in ring] for z in (-.03, .018)], M['chq'], cap_end=True, smooth=False, uv=1.2))
            for a in (a0 + .06 / r1, a1 - .06 / r1): P.append(bolt(M, (r1 - .07) * math.cos(a), (r1 - .07) * math.sin(a), .018, None, .015))
    P += [rg(M, 'gun', [(R - .31, -.03), (R - .31, .022), (R - .03, .022), (R, -.01), (R, -.40), (R - .05, -.46), (R - .30, -.46), (R - .30, -.42), (R - .07, -.40), (R - .07, -.05), (R - .31, -.03)]), rg(M, 'cyan', [(R + .002, -.10), (R + .008, -.10), (R + .008, -.13), (R + .002, -.13)]), rg(M, 'gun', [(R * .62 - .1, -.05), (R * .62 + .1, -.05), (R * .62 + .1, -.32), (R * .62 - .1, -.32), (R * .62 - .1, -.05)]), rg(M, 'blk', [(0, -.035), (R - .1, -.035)])]
    for k in range(seg):
        a = TAU * (k + .5) / seg; c, s = math.cos(a), math.sin(a); P += [beam(M, (.4 * c, .4 * s, -.17), ((R - .08) * c, (R - .08) * s, -.17))]
        if R - Rp > .8: P += [beam(M, ((R - .5) * c, (R - .5) * s, -.40), ((Rp + .1) * c, (Rp + .1) * s, -deep), .16, .2, 'blk', Vector((-s, c, 0)).cross(Vector((c, s, 0))) + Vector((0, 0, .01))), box(M, 'gun', (.5, .5, .10), ((R - .5) * c, (R - .5) * s, -.38), .02, 1)]
        P += [at(box(M, 'whl', (.30, .10, .03), (0, 0, 0), .005, 1), ((R - .75) * c, (R - .75) * s, -.34), RZ(math.degrees(a)))] if k % 2 else []
    return P


def anchor(M, w, d, z):
    """two bolts nobody sees that keep a piece's box square about its middle"""
    return [box(M, 'blk', (.02, .02, .02), (s * (w / 2 - .01), s * (d / 2 - .01), z + .01), 0, 1) for s in (-1, 1)]


def bc_deck_comp():
    """the computer's deck"""
    M = Lz(); R = PL.COMP[2]; P = rounddeck(M, R, 4.6, 5, 16, 3.2)
    P += [cable(M, [(R * .8 * math.cos(a), R * .8 * math.sin(a), -.35), (R * .6 * math.cos(a + .1), R * .6 * math.sin(a + .1), -1.2 - .3 * math.sin(a * 5)), (4.9 * math.cos(a + .2), 4.9 * math.sin(a + .2), -2.6)], .035) for a in (.5, 1.4, 2.7, 3.6, 5.1)]
    for k in range(24): a = TAU * k / 24; P.append(at(box(M, 'cyan', (.34, .05, .004), (0, 0, .020), 0, 1), (6.9 * math.cos(a), 6.9 * math.sin(a), 0), RZ(math.degrees(a) + 90)))
    return E(P + anchor(M, 2 * R + .02, 2 * R + .02, -3.5), 'the computer’s deck', dir=(-.5, -1, .5))


def bc_deck_pad():
    """the pad the jet stands on: hazard ring, centre lines, lamps let into the plates"""
    M = Lz(); R = PL.PAD[2]; P = rounddeck(M, R, 2.6, 3, 12, 2.8)
    for k in range(40): a = TAU * k / 40; P.append(at(box(M, 'yel' if k % 2 else 'blk', (.50, .20, .004), (0, 0, .021), 0, 1), ((R - .52) * math.cos(a), (R - .52) * math.sin(a), 0), RZ(math.degrees(a) + 90)))
    P += [rg(M, 'wline', [(2.6, .0185), (2.6, .022), (2.72, .022), (2.72, .0185)])] + [at(box(M, 'wline', (.10, 1.5, .004), (0, 0, .020), 0, 1), (1.9 * math.cos(a), 1.9 * math.sin(a), 0), RZ(math.degrees(a) + 90)) for a in (0, math.pi / 2, math.pi, 3 * math.pi / 2)]
    for k in range(12): a = TAU * (k + .5) / 12; P += [at(turned(M, m, pr, (0, 0, 0), None, 18), ((R - .95) * math.cos(a), (R - .95) * math.sin(a), .018)) for m, pr in (('gun', [(.05, 0), (.075, .02), (.09, .02), (.11, 0)]), ('amb' if k % 3 else 'whl', [(0, .014), (.05, .012), (.05, 0)]))]
    return E(P + anchor(M, 2 * R + .02, 2 * R + .02, -3.2), 'the jet’s pad', dir=(-.5, -1, .6))


BR_DEEP = 1.42
def bridge(L, w, name, heavy=False):
    """a steel bridge lying along x: plates, kerbs, side beams, a triangulated truss under it with a bottom chord, landing teeth at each end"""
    M, P = Lz(), []; n = round(L / 1.2); a = L / 2
    for k in range(n): x0, x1 = -a + L * k / n + .008, -a + L * (k + 1) / n - .008; P += [box(M, 'chq', (x1 - x0, 2 * w - .24, .05), ((x0 + x1) / 2, 0, .0), .006, 1, uv=1.2)] + [bolt(M, x, y, .025, None, .014) for x in (x0 + .07, x1 - .07) for y in (-w + .22, 0, w - .22)]
    for s in (-1, 1):
        P += [beam(M, (-a, s * (w - .06), -.10), (a, s * (w - .06), -.10), .12, .30), box(M, 'cyan', (L - .6, .008, .025), (0, s * (w + .002), -.03), 0, 1), box(M, 'gun', (L, .10, .05), (0, s * (w - .07), .055), .01, 1)]
    z1 = -1.25; b = a - 1.5; q = w * .55; m = max(3, round(2 * b / 1.5)); X = [-b + 2 * b * k / m for k in range(m + 1)]
    for s in (-1, 1):
        P += [pipe(M, 'gun', [(-b, s * q, z1), (b, s * q, z1)], .055), pipe(M, 'gun', [(-b, s * q, z1), (-a + .2, s * (w - .1), -.24)], .05), pipe(M, 'gun', [(b, s * q, z1), (a - .2, s * (w - .1), -.24)], .05)]
        for k in range(m + 1):
            P.append(pipe(M, 'gun', [(X[k], s * q, z1), (X[k], s * (w - .1), -.24)], .032)); P.append(at(turned(M, 'blk', [(0, -.09), (.08, -.09), (.08, .09), (0, .09)], (0, 0, 0), None, 14), (X[k], s * q, z1), RY(90)))
            if k < m: P.append(pipe(M, 'gun', [(X[k], s * q, z1), (X[k + 1], s * (w - .1), -.24)], .028))
    for k in range(m + 1): P += [pipe(M, 'gun', [(X[k], -q, z1), (X[k], q, z1)], .03), beam(M, (X[k], -w + .1, -.16), (X[k], w - .1, -.16), .09, .16)]
    if heavy: P += [box(M, 'rub', (L - .8, .42, .012), (0, s * .82, .030), .004, 1) for s in (-1, 1)] + [at(box(M, 'yel', (.36, .07, .004), (0, 0, .028), 0, 1), (-a + .5 + .5 * k, 0, 0)) for k in range(int((L - 1) / .5)) if k % 2]
    for s in (-1, 1): P += [box(M, 'yel' if k % 2 else 'blk', (.22, (2 * w - .3) / 8, .006), (s * (a - .16), -w + .15 + (2 * w - .3) * (k + .5) / 8, .027), 0, 1) for k in range(8)]
    P += anchor(M, L + .02, 2 * w + .06, -BR_DEEP); return E(P, name, dir=(-.6, -1, .35))
def _br(k): (a, b), (c, d), w = PL.BRIDGES[k]; return bridge(math.hypot(c - a, d - b), w, 'a steel bridge (%s)' % k, k == 'out')
def bc_br_west(): return _br('west')
def bc_br_car(): return _br('car')
def bc_br_south(): return _br('south')
def bc_br_out(): return _br('out')
def bc_br_pad(): return _br('pad')


def bc_stair():
    """the old stone stair down from the study clock: worn treads between low walls, iron rail, lanterns, the door's light at the top. The first step at y -L/2, climbing to +y"""
    M, P = Lz(), []; S = PL.STAIR; n, run, rise, w = S['n'], S['run'], S['rise'], S['half']; L = n * run; q = random.Random(4); y0 = -L / 2
    for k in range(n):
        z = rise * (k + 1); y = y0 + run * k; hw = w + .10; m = 14; f = lambda x: -.022 * (1 - (x / (w * .7)) ** 2) if abs(x) < w * .7 else 0   # hollowed by four hundred years of feet
        xs = [-hw + 2 * hw * j / m for j in range(m + 1)]; d = run + .05; j_ = q.uniform(-.006, .006); prof = [(0, -rise - .02), (0, -.030), (.012, -.008), (.03, 0), (d, 0)]
        P.append(C.loft('st', [[(x, y - .02 + a + j_, z + b + f(x) * (1 if b > -.05 else 0)) for a, b in prof] for x in xs], M['step'], closed=False, smooth=False, uv=.9))
    top = rise * n
    for s in (-1, 1):
        x = s * (w + .26); W = .30                                                        # the low walls each side, stepped blocks with a coping
        for k in range(0, n, 3): y = y0 + run * k; z = rise * (k + 3); z0 = max(0, z - 1.5) if k > 5 else 0; P += [box(M, 'wst2', (W, run * 3 + .01, z + .28 - z0), (x, y + run * 1.5, (z + .28 + z0) / 2), .02, 1, uv=1.1), box(M, 'step', (W + .10, run * 3 + .02, .09), (x, y + run * 1.5, z + .32), .025, 2, uv=.9)]
        P += [box(M, 'wst2', (.46, .46, 1.05), (x, y0 - .25, .525), .03, 2, uv=1.1), box(M, 'step', (.56, .56, .12), (x, y0 - .25, 1.10), .035, 2, uv=.9)]
        rl = [(x, y0 - .25, 1.95)] + [(x, y0 + run * (k + 1.5), rise * (k + 3) + 1.12) for k in range(0, n, 3)]; P.append(pipe(M, 'rust', rl, .026)); P += [pipe(M, 'rust', [(x, y0 + run * (k + 1.5), rise * (k + 3) + .34), (x, y0 + run * (k + 1.5), rise * (k + 3) + 1.12)], .016) for k in range(0, n, 3)]
        P += [pipe(M, 'rust', [(x, y0 - .25, 1.16), (x, y0 - .25, 2.0)], .03), box(M, 'rust', (.26, .26, .04), (x, y0 - .25, 2.02), .008, 1), box(M, 'warm', (.15, .15, .28), (x, y0 - .25, 2.19), .01, 1), box(M, 'rust', (.28, .28, .05), (x, y0 - .25, 2.36), .012, 1), at(turned(M, 'rust', [(.15, 0), (.05, .12), (.02, .2), (0, .24)], (0, 0, 0), None, 4), (x, y0 - .25, 2.38), RZ(45))] + [pipe(M, 'rust', [(x + a * .10, y0 - .25 + b * .10, 2.03), (x + a * .10, y0 - .25 + b * .10, 2.35)], .010) for a in (-1, 1) for b in (-1, 1)]
    # the doorway at the head of it: a stone frame, a plank door standing open, the study's light behind
    y = L / 2; P += [box(M, 'step', (2 * w + .7, 1.2, .16), (0, y + .5, top - .08), .02, 1, uv=.9)] + [box(M, 'wst2', (.34, .4, 2.5), (s * .86, y + .95, top + 1.25), .03, 2, uv=1.1) for s in (-1, 1)] + [box(M, 'wst2', (2.3, .44, .36), (0, y + .95, top + 2.62), .04, 2, uv=1.1), box(M, 'warm', (1.40, .02, 2.42), (0, y + 1.08, top + 1.22), 0, 1), at(box(M, 'plk', (1.3, .07, 2.36), (.65, 0, 1.18), .01, 1), (-.68, y + .74, top), RZ(-68))]
    for k in (12, 24): z = rise * k; P += [box(M, 'rust', (.05, .05, .4), (-w - .30, y0 + run * k, z + 1.7), .008, 1), box(M, 'warm', (.12, .12, .22), (-w - .20, y0 + run * k, z + 1.92), .01, 1), box(M, 'rust', (.17, .17, .03), (-w - .20, y0 + run * k, z + 2.05), .006, 1)]
    return E(P, 'the stair down from the clock', dir=(-.45, -1, .35))


def bc_wash():
    """the washroom built into the cave: walls of river stone, a slab roof on oak beams, a plank door frame. 7 x 5.8 m inside its walls, the door in the +Y face (game -z)"""
    M, P = Lz(), []; R = random.Random(8); X2, Y2, H = 3.5, 2.9, 2.75
    def face(L, gap=None):
        Q = []; z = 0
        while z < H - .05:
            h = min(H - z, R.uniform(.22, .42)); x = -L / 2
            while x < L / 2 - .02:
                w = R.uniform(.32, .85); w = L / 2 - x if L / 2 - x - w < .25 else w
                if not (gap and x + w > gap[0] and x < gap[1] and z < 2.35): Q.append(at(box(M, 'wst2', (w - .02, R.uniform(.24, .33), h - .02), (0, 0, 0), .05, 2, uv=1.2), (x + w / 2, -.13, z + h / 2), RZ(R.uniform(-2, 2))))
                x += w
            z += h
        return Q
    for L, d, a in ((2 * X2 + .7, Y2, 0), (2 * Y2, X2, 90), (2 * Y2, X2, -90)): P += [at(o, (0, 0, 0), RZ(a) @ Matrix.Translation((0, -d - .1, 0))) for o in face(L)]
    P += [at(o, (0, 0, 0), RZ(180) @ Matrix.Translation((0, -Y2 - .1, 0))) for o in face(2 * X2 + .7, (-.95, .95))]
    P += [box(M, 'plk', (.22, .5, 2.5), (s * .98, Y2 + .18, 1.25), .02, 1, uv=.9) for s in (-1, 1)] + [box(M, 'plk', (2.5, .56, .28), (0, Y2 + .18, 2.5), .03, 2, uv=.9)] + [box(M, 'plk', (.24, 2 * Y2 + 1.3, .26), (x, 0, H + .10), .03, 1, uv=.9) for x in [-3.2 + 1.28 * k for k in range(6)]]
    y = -Y2 - .6
    while y < Y2 + .5:
        d = min(R.uniform(.7, 1.2), Y2 + .62 - y); x = -X2 - .55
        while x < X2 + .5: w = min(R.uniform(.8, 1.7), X2 + .55 - x); P.append(at(box(M, 'step', (w - .02, d - .02, .13), (0, 0, 0), .035, 2, uv=.8), (x + w / 2, y + d / 2, H + .31 + R.uniform(-.02, .02)), RX(R.uniform(-1, 1)))); x += w
        y += d
    P += [box(M, 'rust', (.05, .3, .05), (1.45, Y2 + .42, 2.2), .008, 1), box(M, 'warm', (.15, .15, .26), (1.45, Y2 + .55, 2.0), .01, 1), box(M, 'rust', (.21, .21, .04), (1.45, Y2 + .55, 2.15), .008, 1)]
    return E(P, 'the washroom in the rock', dir=(-.5, 1, .45))


DOCK = 8.35                                       # from the dock's planks up to the terrace
def bc_dock():
    """a planked landing on iron piles with a steel stair back up the cliff in two flights; z 0 = its planks, the terrace edge at DOCK. The water is on -Y"""
    M, P = Lz(), []; q = random.Random(9)
    for k in range(38): P.append(box(M, 'plk', (.235, 2.5 + q.uniform(-.04, .04), .06), (-4.6 + .25 * k, -.6, -.03 + q.uniform(-.005, .005)), .008, 1, uv=.8, ))
    for x in (-4.4, -1.5, 1.5, 4.4):
        for y in (-1.7, .5): P += [pipe(M, 'rust', [(x, y, -2.6), (x, y, -.06)], .10)] + ([turned(M, 'rust', [(0, 0), (.09, 0), (.07, .05), (.06, .20), (.12, .26), (.12, .31), (0, .33)], (x, y, 0), None, 18)] if y < 0 else [])
        P += [beam(M, (x, -1.8, -.19), (x, .6, -.19), .12, .24, 'rust'), pipe(M, 'rust', [(x, -1.7, -1.9), (x, .5, -.4)], .03)]
    P += [beam(M, (-4.7, y, -.17), (4.7, y, -.17), .1, .2, 'rust') for y in (-1.75, .55)] + [C.tube('ty', [(x + .24 * math.cos(t), -1.88 + .05 * math.sin(t * 1), -.32 + .24 * math.sin(t)) for t in [TAU * j / 20 for j in range(20)]], radius=.075, mat=M['rub'], res=2, bevel_res=3, closed=True) for x in (-3, 0, 3)]
    N = 20; h = DOCK / 2; r = h / N; g = .23
    def flight(x0, y, z0, d):
        Q = [box(M, 'chq', (.27, .95, .035), (x0 + d * g * (k + .5), y, z0 + r * (k + 1)), .005, 1, uv=1.) for k in range(N)] + [beam(M, (x0, y + s * .5, z0 - .05), (x0 + d * g * N, y + s * .5, z0 + h - .05), .07, .24, 'gun', Vector((0, 0, 1))) for s in (-1, 1)]
        for s in (-1, 1): Q += [pipe(M, 'gun', [(x0, y + s * .5, z0 + 1.0), (x0 + d * g * N, y + s * .5, z0 + h + 1.0)], .022), pipe(M, 'gun', [(x0, y + s * .5, z0 + .55), (x0 + d * g * N, y + s * .5, z0 + h + .55)], .012)] + [pipe(M, 'gun', [(x0 + d * g * k, y + s * .5, z0 + r * k), (x0 + d * g * k, y + s * .5, z0 + r * k + 1.0)], .014) for k in range(0, N + 1, 4)]
        return Q
    P += flight(-2.3, .15, 0, 1) + flight(2.3, 1.25, h, -1) + [box(M, 'chq', (1.3, 2.2, .05), (2.95, .7, h - .02), .008, 1, uv=1.), box(M, 'chq', (1.2, 1.1, .05), (-2.9, 1.25, DOCK - .02), .008, 1, uv=1.)] + [pipe(M, 'gun', [(3.55, y, h), (3.55, y, h + 1.0)], .02) for y in (-.35, .7, 1.75)] + [pipe(M, 'gun', [(3.55, -.35, h + 1.0), (3.55, 1.75, h + 1.0)], .022)]
    P += [pipe(M, 'rust', [(x, 1.85, -1), (x, 1.85, z)], .06) for x, z in ((3.45, h), (-3.3, DOCK), (2.4, h))] + [pipe(M, 'gun', [(x, 1.85, h - 2.2), (x, .8, h - .1)], .035) for x in (2.5, 3.4)]
    for x in (-4.2, 4.2): P += [pipe(M, 'rust', [(x, .45, 0), (x, .45, 2.3), (x, .1, 2.5)], .035), turned(M, 'rust', [(.03, .12), (.07, .1), (.2, 0), (.19, -.01), (.0, .06)], (x, .05, 2.38), None, 24), turned(M, 'warm', [(0, -.05), (.06, -.02), (.05, .04), (0, .05)], (x, .05, 2.38), None, 16)]
    return E(P, 'the dock under the cliff', dir=(-.5, -1, .25))


def hull(M, m, S, uv=1.0, **k): return C.loft('hl', S, M[m], uv=uv, **k)


def bc_boat():
    """his boat: a low black hull with a hard chine and a step, a raked glass, two bat-cut tail fins, a jet at the back. Bow to -Y, waterline at z .28"""
    M, P = Lz(), []; L = 7.6; T = [k / 22 for k in range(23)]
    def sec(t):                                    # t 0 bow .. 1 stern: half the section from the keel out to the deck's middle
        y = -L / 2 + L * t; b = 1.18 * (1 - (1 - min(1, t / .62)) ** 2.3) ** .9 + .02; b *= 1 - .10 * max(0, t - .7) / .3; kz = .62 * (1 - min(1, t / .34)) ** 2.2; ch = .34 + .30 * (1 - t) ** 2; dk = .86 + .16 * (1 - t) ** 1.6
        return y, [(0, kz), (b * .45, kz + (ch - kz) * .40), (b * .88, ch), (b * .97, ch + .04), (b, dk - .16), (b * .96, dk - .03), (b * .80, dk), (b * .42, dk + .05), (0, dk + .07)]
    R = []
    for t in T: y, h = sec(t); R.append([(x, y, z) for x, z in h] + [(-x, y, z) for x, z in h[-2:0:-1]])
    P.append(hull(M, 'jet', R, cap_start=True, cap_end=True, smooth=False)); P += [C.tube('ln', [(s * sec(t)[1][4][0] * 1.004, sec(t)[0], sec(t)[1][4][1] + .02) for t in T[1:]], radius=.022, mat=M['gun'], res=2, bevel_res=2) for s in (-1, 1)]
    ck = lambda y0, y1, w0, w1, zt, n=14: [[(w * math.sin(a), y, .86 + zz * math.cos(a) ** .8) for a in [math.pi / 2 * (-1 + 2 * j / 12) for j in range(13)]] for y, w, zz in [(y0 + (y1 - y0) * k / n, w0 + (w1 - w0) * math.sin(math.pi * min(1, .5 * k / n + .12)), zt * math.sin(math.pi * (k / n) ** .72) ** .8 + .02) for k in range(n + 1)]]
    P += [C.loft('cn', ck(-1.5, 2.1, .18, .72, .62), M['cano'], closed=False), C.loft('rl', [[(x * 1.03, y, z * 1.0 + .012) for x, y, z in r] for r in ck(-1.5, 2.1, .18, .72, .62)[7:9]], M['jet2'], closed=False, smooth=False)]
    fin = [(1.7, .9), (3.7, 1.86), (3.62, 1.52), (3.92, 1.40), (3.70, 1.18), (3.88, .98), (3.72, .82)]
    for s in (-1, 1): P += [at(C.loft('fn', [[(x, y, z) for y, z in fin] for x in (-.03, .03)], M['jet'], cap_start=True, cap_end=True, smooth=False), (s * .86, 0, 0), RY(s * 14)), turned(M, 'gun', [(.10, 0), (.16, .02), (.17, .30), (.12, .42), (.10, .42), (.10, 0)], (s * .42, 3.72, .60), RX(-90), 28), turned(M, 'blade', [(0, .05), (.10, .06)], (s * .42, 3.72, .60), RX(-90), 20), box(M, 'cyan', (.03, 1.4, .02), (s * 1.10, .4, .735), .004, 1), box(M, 'whl', (.16, .05, .05), (s * .50, -2.75, .90), .012, 2), box(M, 'jet2', (.5, .9, .04), (s * .52, 2.75, .90), .012, 1)] + [box(M, 'blk', (.42, .05, .025), (s * .52, 2.42 + .13 * k, .925), .004, 1) for k in range(6)]
    return E(P + [box(M, 'redl', (.8, .03, .03), (0, 3.80, .76), .006, 1), C.tube('rp', [(0, -3.3, .98), (.6, -3.0, .9), (1.2, -2.2, .8), (1.7, -1.2, 1.0)], radius=.016, mat=M['rope'], res=8, bevel_res=2)], 'the boat', dir=(-.7, -1, .4))


def bc_plane():
    """the jet: a needle nose, a bubble of black glass, wings cut like a bat's with fingers in them, two canted fins, two burners, standing on its gear. Nose to -Y"""
    M, P = Lz(), []; Z = 1.55
    prof = [(-4.9, .02, .02, -.10), (-4.5, .15, .11, -.08), (-3.9, .28, .22, -.05), (-3.1, .42, .36, 0), (-2.2, .56, .50, .04), (-1.2, .74, .58, .06), (0, .95, .60, .05), (1.2, 1.02, .56, .03), (2.4, .98, .50, .02), (3.3, .84, .42, .02), (3.7, .74, .36, .02)]
    sec = lambda y, w, h, z: [(w * (abs(math.cos(a)) ** .80) * (1 if math.cos(a) > 0 else -1), y, Z + z + h * (abs(math.sin(a)) ** (.95 if math.sin(a) > 0 else .62)) * (1 if math.sin(a) > 0 else -.62)) for a in [TAU * k / 36 for k in range(36)]]
    P += [C.loft('fu', [sec(*p) for p in prof], M['jet'], cap_start=True, cap_end=True, uv=1.6), at(pipe(M, 'gun', [(0, -5.5, Z - .10), (0, -4.85, Z - .10)], .012), (0, 0, 0))]
    cn = [(-3.35, .03, .0), (-3.0, .20, .16), (-2.5, .30, .30), (-1.9, .34, .37), (-1.2, .33, .33), (-.5, .26, .20), (.1, .12, .06)]
    P += [C.loft('cn', [[(w * math.sin(a), y, Z + .30 + .085 * (y + 3.3) * (1 if y < -1 else .75) + h * math.cos(a)) for a in [math.pi / 2 * 1.15 * (-1 + 2 * j / 14) for j in range(15)]] for y, w, h in cn], M['cano'], closed=False)] + [C.tube('cr', [(w * 1.02 * math.sin(a), y, Z + .305 + .085 * (y + 3.3) * (1 if y < -1 else .75) + h * 1.02 * math.cos(a)) for a in [math.pi / 2 * 1.1 * (-1 + 2 * j / 14) for j in range(15)]], radius=.016, mat=M['jet2'], res=2, bevel_res=2) for y, w, h in (cn[2], cn[4])]
    # the wing: leading edge swept, trailing edge scalloped to three points
    le = [(.55, -1.9), (1.4, -.9), (2.6, .25), (3.7, 1.15), (4.35, 1.75)]; tp = [(4.35, 1.75), (4.15, 2.05), (3.95, 2.75), (3.45, 2.20), (3.05, 2.35), (2.75, 3.15), (2.3, 2.50), (1.85, 2.6), (1.55, 3.45), (1.2, 2.9), (.6, 2.9)]
    dz = lambda x: -.10 - .055 * (x - .5) + .035 * max(0, x - 3) ** 2; th = lambda x: .17 * (1 - x / 4.6) + .012
    import bisect
    LX = [p[0] for p in le]; ley = lambda x: float(np_interp(x, LX, [p[1] for p in le])); tr = sorted(tp); tey = lambda x: float(np_interp(x, [p[0] for p in tr], [p[1] for p in tr]))
    def np_interp(x, X, Y):
        for (a, c), (b, d) in zip(zip(X, Y), list(zip(X, Y))[1:]):
            if a <= x <= b: return c + (d - c) * (x - a) / (b - a + 1e-9)
        return Y[0] if x < X[0] else Y[-1]
    XS = sorted(set([.55 + 3.8 * k / 38 for k in range(39)] + [p[0] for p in tp if p[0] > .55]))
    for s in (-1, 1):
        rows = []
        for x in XS:
            a, b = ley(x), tey(x); b = max(b, a + .03); up = [(0, 0), (.06, .55), (.2, .92), (.42, 1.), (.7, .62), (1, .04)]; rows.append([(s * x, a + (b - a) * u, Z + dz(x) + th(x) * v * .62) for u, v in up] + [(s * x, a + (b - a) * u, Z + dz(x) - th(x) * v * .38) for u, v in up[::-1]])
        P.append(C.loft('wg', rows if s > 0 else [r[::-1] for r in rows], M['jet'], cap_start=True, cap_end=True, smooth=False, uv=1.6))
        for (x0, y0), (x1, y1) in (((.9, -1.2), (3.95, 2.75)), ((.9, -.6), (2.75, 3.15)), ((.9, .2), (1.55, 3.45))):   # the fingers
            P.append(C.tube('fg', [(s * (x0 + (x1 - x0) * t), y0 + (y1 - y0) * t, Z + dz(x0 + (x1 - x0) * t) + th(x0 + (x1 - x0) * t) * .60 * (1 - .8 * t ** 3) + .012) for t in [k / 10 for k in range(11)]], radius=.030, mat=M['jet2'], res=3, bevel_res=2))
        P.append(at(C.loft('fn', [[(x, y, z) for y, z in ((1.9, 0), (3.2, 1.25), (3.65, 1.42), (3.42, 1.0), (3.78, .82), (3.45, .45), (3.7, .10), (3.6, 0))] for x in (-.028, .028)], M['jet'], cap_start=True, cap_end=True, smooth=False), (s * .72, 0, Z + .34), RY(s * 24)))
        P += [C.loft('in', [[(s * (.98 + dx * k), y, Z - .02 + dz_ * k) for dx, dz_ in ((-.22, .24), (.24, .20), (.28, -.16), (-.20, -.26))] for y, k in ((-1.55, 1.), (-.4, 1.08), (.9, .7))], M['jet2'], smooth=False), mesh(M, 'soot2' if 'soot2' in F.Lazy.MAKE else 'rub', [[(s * (.98 + dx * .9), -1.50, Z - .02 + q * .9) for dx, q in ((-.22, .24), (.24, .20), (.28, -.16), (-.20, -.26))][::s]], 1)]
        P += [turned(M, 'heat', [(.30, 0), (.33, .02), (.31, .30), (.25, .52), (.235, .52), (.27, .28), (.26, .0)], (s * .40, 3.60, Z + .02), RX(-90), 36), turned(M, 'blade', [(0, .10), (.05, .06), (.26, .08)], (s * .40, 3.60, Z + .02), RX(-90), 24)] + [at(box(M, 'blk', (.02, .20, .22), (0, 0, .13), .004, 1), (s * .40, 3.70, Z + .02), RY(36 * k)) for k in range(10)]
        P += [box(M, 'redl' if s < 0 else 'grn', (.04, .16, .04), (s * 4.33, 1.86, Z + dz(4.3)), .01, 1), pipe(M, 'stl', [(s * 1.05, 1.5, Z - .32), (s * 1.25, 1.62, .34)], .05), pipe(M, 'gun', [(s * 1.05, 1.0, Z - .30), (s * 1.24, 1.60, .55)], .03), box(M, 'jet2', (.03, .8, .46), (s * 1.38, 1.5, Z - .50), .008, 1)] + [at(turned(M, m, pr, (0, 0, 0), None, 32), (s * 1.27, 1.62, .27), RY(90)) for m, pr in (('rub', [(.16, -.09), (.25, -.09), (.27, -.05), (.27, .05), (.25, .09), (.16, .09)]), ('stl', [(0, -.06), (.16, -.075), (.16, .075), (0, .06)]))]
    P += [pipe(M, 'stl', [(0, -2.6, Z - .30), (0, -2.75, .28)], .045), pipe(M, 'gun', [(0, -2.0, Z - .32), (0, -2.72, .60)], .025), box(M, 'whl', (.12, .05, .10), (0, -2.80, .72), .015, 2)] + [at(turned(M, m, pr, (0, 0, 0), None, 28), (s * .10, -2.76, .21), RY(90)) for s in (-1, 1) for m, pr in (('rub', [(.11, -.05), (.19, -.05), (.21, -.03), (.21, .03), (.19, .05), (.11, .05)]), ('stl', [(0, -.03), (.11, -.04), (.11, .04), (0, .03)]))]
    for y, w in ((-3.6, .33), (-.2, .92), (1.7, 1.0)): P.append(C.tube('pn', [(p[0] * 1.004, p[1], (p[2] - Z) * 1.006 + Z) for p in sec(y, *[np_interp(y, [q[0] for q in prof], [q[i] for q in prof]) for i in (1, 2, 3)])[2:17]], radius=.007, mat=M['blk'], res=1, bevel_res=1))
    P += [cable(M, [(.6, .9, Z - .32), (1.4, .2, .5), (2.4, -.4, .03), (3.2, -1.0, .03)], .025), cable(M, [(-.5, .9, Z - .32), (-.9, -.2, .4), (-2.0, -.9, .03), (-2.9, -1.6, .03)], .020)]
    return E(P, 'the jet', dir=(-.7, -1, .45))


def bc_grate():
    """the drain the curtain of water falls through at the mouth of the tunnel, 9 m by .9, and the pipe with its jets over it"""
    M, P = Lz(), []; P += [box(M, 'rub', (9, .86, .01), (0, 0, .004), 0, 1)] + [box(M, 'gun', (9.1, .07, .05), (0, s * .44, .02), .008, 1) for s in (-1, 1)] + [box(M, 'stl', (.022, .84, .035), (-4.45 + .1 * k, 0, .025), 0, 1) for k in range(90)]
    return E(P, 'the drain under the water curtain', dir=(-.4, -1, .5))


def bc_letter():
    """a letter from his father under glass, on a small lit stand"""
    M, P = Lz(), []; P += [turned(M, 'blk', [(0, 0), (.24, 0), (.25, .02), (.25, .05), (.10, .09), (.05, .16), (.045, .92), (.09, .98), (0, 1.0)], (0, 0, 0), None, 40)]
    T = [box(M, 'wood', (.52, .40, .05), (0, 0, 0), .010, 2), box(M, 'can', (.46, .34, .008), (0, 0, .027), .003, 1), at(box(M, 'paper', (.24, .30, .003), (0, 0, .034), .001, 1), (-.04, 0, 0), RZ(4)), at(box(M, 'paper', (.17, .11, .003), (0, 0, .034), .001, 1), (.13, .06, .002), RZ(-14)), turned(M, 'red', [(0, 0), (.018, 0), (.016, .004), (0, .005)], (.125, .065, .037), None, 16)]
    T += [at(box(M, 'ink', (l, .0035, .001), (l / 2 - .09, .115 - .017 * k, .0365), 0, 1), (-.04, 0, 0), RZ(4)) for k, l in enumerate((.07, .16, .18, .17, .18, .15, .18, .17, .12, .17, .18, .10, .06, .09))]
    T += [box(M, 'brs2', (.54, .012, .07), (0, s * .20, .05), .003, 1) for s in (-1, 1)] + [box(M, 'brs2', (.012, .40, .07), (s * .264, 0, .05), .003, 1) for s in (-1, 1)] + [box(M, 'clr', (.52, .39, .004), (0, 0, .088), .001, 1), box(M, 'whl', (.46, .012, .012), (0, .18, .075), .002, 1)]
    return E(P + move(T, (0, 0, 1.03), RX(24)), 'his father’s letter', dir=(-.4, -1, .7))


BUILDERS = {k: v for k, v in globals().items() if k.startswith('bc_') and callable(v)}
if __name__ == '__main__': C.run(BUILDERS)
