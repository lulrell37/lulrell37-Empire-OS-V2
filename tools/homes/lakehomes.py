"""Lakeside's three lakefront designs (src/lakePlan.js FRONT). Garage and front door face the drive (-Y), the big glass faces the water (+Y).
    .tools/blender.sh -b -t 3 --python tools/homes/lakehomes.py -- lk_shingle lk_lodge lk_glass [--view=front|lake|corner]
Trim, small windows, roofs and porches come from homekit.py; glass walls with rooms behind them from tools/city/hills.py."""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.path.insert(0, os.path.join(HERE, '..', 'city'))
_argv = list(sys.argv)
from homekit import *  # noqa
import homekit as K
import hills as Q
from hills import F, bx, turn, slab, balustrade, lounger, turned, pipe
from mathutils import Matrix, Vector
C = K.C
C.OUT_DIR, C.CATALOG, C.PREVIEW_DIR = K.OUT_DIR, os.path.join(K.OUT_DIR, 'catalog.json'), K.PREVIEW
C.MAX_BYTES = 18 * 1024 * 1024
F.Lazy.MAKE['stucco'] = lambda: C.pbr('paint_wall_render', asset='Concrete034', tint=K.WHITE, contrast=0.4, rough=0.75, normal=0.35)
SEAL = dict(style='dh', grid=(3, 2), lower=None, casing='flat', head='cap', t=0.26)


def mats():
    M = K.mats()
    M['shake'] = C.pbr('paint_wall_shake', asset='RoofingTiles003', tint=(0.9, 0.9, 0.9), contrast=0.45, rough=0.9, normal=1.5)
    M['plank'] = C.pbr('paint_wall_plank', asset='WoodSiding005', tint=(0.92, 0.92, 0.92), contrast=0.9, rough=0.6, normal=1.2)
    M['timber'] = C.pbr('lodge_timber', asset='Wood051', tint=(0.40, 0.25, 0.14), contrast=0.9, rough=0.6, normal=0.9)
    M['rubble'] = C.pbr('lake_stone', asset='Bricks102', tint=(0.56, 0.53, 0.49), contrast=1.0, rough=0.9, normal=1.8)
    return M, F.Lazy()


class Body:
    """a block of walls; windows and glass walls are asked for by side, the holes are cut when it is done"""
    def __init__(s, M, L, x0, x1, y0, y1, z0, z1, mat, t=0.26, uv=1.6):
        s.M, s.L, s.box, s.z, s.mat, s.t, s.uv, s.ops, s.P = M, L, (x0, x1, y0, y1), (z0, z1), mat, t, uv, [], []

    def cut(s, side, a, w, z0, z1):
        s.ops.append(Opening(side, a - w / 2, a + w / 2, z0, z1))

    def win(s, side, a, z, w, h, **kw):
        s.cut(side, a, w, z, z + h)
        s.P += K.place_side(window_unit(s.M, w, h, **{**SEAL, **kw}), side, *s.box, a, z)

    def glass(s, side, a, z, w, h, kind='lounge', depth=3.6, door=None, seed=1, trim=True):
        s.cut(side, a, w, z, z + h)
        p = Q.glazing(s.L, -w / 2, w / 2, 0, h, 1.15, door) + Q.room(s.L, -w / 2, w / 2, 0, h, depth, kind, seed)
        for o in p: K.apply_xform(o); o.data.transform(Matrix.Translation((0, 0.08, 0)))
        if trim:
            p += [rbox('gc', (0.14, 0.03, h + 0.02), (q * (w / 2 + 0.07), -0.014, h / 2), s.M['trim'], bev=0.004, uv=0.6) for q in (-1, 1)]
            p += [rbox('gh', (w + 0.4, 0.05, 0.2), (0, -0.024, h + 0.1), s.M['trim'], bev=0.006, uv=0.6, uv_rot=True)]
        s.P += K.place_side(p, side, *s.box, a, z)

    def door(s, side, a, z, w=1.05, h=2.2, lites=0.38, **kw):
        s.cut(side, a, w + 2 * lites, z, z + h)
        s.P += K.place_side(door_unit(s.M, w, h, side_lites=lites, recess=0.14, t=s.t, **kw), side, *s.box, a, z)

    def garage(s, side, a, z, w, h, **kw):
        s.cut(side, a, w, z, z + h)
        s.P += K.place_side(garage_door(s.M, w, h, recess=0.16, **kw), side, *s.box, a, z)

    def done(s, corners=True, found=None, frieze=True):
        x0, x1, y0, y1 = s.box
        z0, z1 = s.z
        s.P.append(shell('body', x0, x1, y0, y1, z0, z1, s.M[s.mat], s.ops, t=s.t, uv=s.uv, bev=0))
        if found:
            m, h = found
            s.P.append(shell('found', x0 - .07, x1 + .07, y0 - .07, y1 + .07, 0, h, s.M[m], [o for o in s.ops if o.z0 < h - .02], t=.33, uv=1.3, bev=.012))
        if frieze:
            s.P.append(shell('frieze', x0 - .03, x1 + .03, y0 - .03, y1 + .03, z1 - .26, z1, s.M['trim'], [o for o in s.ops if o.z1 > z1 - .26], t=.29, uv=.8, bev=.005))
        if corners:
            for cx in (x0, x1):
                for cy in (y0, y1):
                    sx, sy = (-1 if cx == x0 else 1), (-1 if cy == y0 else 1)
                    s.P += [rbox('cb', (.16, .035, z1 - z0), (cx - sx * .06, cy + sy * .017, (z0 + z1) / 2), s.M['trim'], bev=.005, uv=.8),
                            rbox('cb', (.035, .16, z1 - z0), (cx + sx * .017, cy - sy * .06, (z0 + z1) / 2), s.M['trim'], bev=.005, uv=.8)]
        return s.P


def deck(M, x0, x1, y0, y1, z, steps=None, rail='baluster', skip=(), low=-1.3):
    """a timber deck on posts at the back, a rail round it, a wide flight down to the lawn. steps = (x, w)"""
    n = int((y1 - y0) / .145)
    P = [rbox('db', (x1 - x0, .138, .035), ((x0 + x1) / 2, y0 + (i + .5) * (y1 - y0) / n, z - .018), M['deck'], bev=.004, segs=1, uv=1.1, uv_rot=True) for i in range(n)]
    P += [rbox('dj', (x1 - x0, .06, .26), ((x0 + x1) / 2, y, z - .17), M['timber'], bev=.006, uv=.8, uv_rot=True) for y in (y1 - .03, (y0 + y1) / 2)]
    P += [rbox('dj', (.06, y1 - y0, .26), (x, (y0 + y1) / 2, z - .17), M['timber'], bev=.006, uv=.8) for x in (x0 + .03, x1 - .03)]
    k = max(2, round((x1 - x0) / 2.6))
    P += [rbox('dp', (.16, .16, z - .1 - low), (x0 + .2 + (x1 - x0 - .4) * i / k, y1 - .25, (z - .1 + low) / 2), M['timber'], bev=.01, uv=.8) for i in range(k + 1)]
    segs = [(x0 + .06, x1 - .06)]
    if steps:
        sx, sw = steps
        segs = [(x0 + .06, sx - sw / 2), (sx + sw / 2, x1 - .06)]
        for i in range(5):
            P.append(rbox('ds', (sw, .34, .05), (sx, y1 + .16 + i * .3, z - .16 * (i + 1)), M['deck'], bev=.008, uv=1, uv_rot=True))
        for q in (-1, 1):
            P.append(K.beam('str', (sx + q * sw / 2, y1, z - .14), (sx + q * sw / 2, y1 + 1.6, z - .98), .06, .28, M['timber']))
            P += railing(M, (sx + q * sw / 2, y1 - .05), (sx + q * sw / 2, y1 + .02), z, kind='baluster') if False else []
    for a, b in segs:
        if b - a > .4 and rail: P += railing(M, (a, y1 - .08), (b, y1 - .08), z, kind=rail)
    for x in (x0 + .06, x1 - .06):
        if x not in skip and (x < (x0 + x1) / 2 and 'W' in skip or x > (x0 + x1) / 2 and 'E' in skip): continue
        if rail: P += railing(M, (x, y0 + .15), (x, y1 - .1), z, kind=rail)
    return P


def adirondack(M, x, y, z, rz=0, mat='shutter'):
    m, P = M[mat], []
    for i in range(6): P.append(rbox('a', (.09, .5, .02), (-.235 + i * .094, .02, .36 - .0), m, bev=.005, uv=.6))
    for o in P: K.apply_xform(o); o.data.transform(Matrix.Rotation(math.radians(8), 4, 'X'))
    for i, h in enumerate((.72, .82, .88, .88, .82, .72)):
        b = rbox('a', (.085, .02, h), (-.235 + i * .094, 0, h / 2), m, bev=.006, uv=.6)
        K.apply_xform(b); b.data.transform(Matrix.Rotation(math.radians(-24), 4, 'X')); b.data.transform(Matrix.Translation((0, .24, .3))); P.append(b)
    for q in (-1, 1):
        P += [rbox('a', (.14, .74, .024), (q * .37, .04, .58), m, bev=.008, uv=.6), rbox('a', (.03, .1, .57), (q * .31, -.24, .285), m, bev=.005, uv=.6),
              K.beam('a', (q * .3, -.26, .33), (q * .3, .62, .04), .03, .12, m), rbox('a', (.03, .08, .52), (q * .35, .34, .32), m, bev=.005, uv=.6)]
    return turn(P, (x, y, z), rz)


def gable_glass(M, L, hw, z0, slope, zr, inset=.34, bay_=1.3, depth=5.2, rails=(2.6,)):
    """a wall of glass that fills a gable, facing -Y at y=0: heavy timber mullions that stop at the rafters, a tall room behind. Returns (parts, outline)"""
    top = lambda x: zr - inset - abs(x) * slope
    xs = [-hw, hw]
    n = max(2, round(2 * hw / bay_)); n += n % 2
    out = [(-hw, z0), (hw, z0), (hw, top(hw)), (0, top(0)), (-hw, top(hw))]
    P = [K.prism('gg', out, .10, .12, L['pane'], uv=0)]
    for i in range(n + 1):
        x = -hw + 2 * hw * i / n
        P.append(rbox('gm', (.16 if i in (0, n, n // 2) else .1, .2, top(x) - z0 + .04), (x, .08, (z0 + top(x)) / 2), M['timber'], bev=.008, uv=.8))
    for r in rails:
        w = min(hw, (zr - inset - z0 - r) / slope) if slope else hw
        P.append(rbox('gr', (2 * w, .24, .22), (0, .07, z0 + r), M['timber'], bev=.01, uv=.8, uv_rot=True))
    for q in (-1, 1): P.append(K.beam('gt', (q * hw, .07, top(hw)), (0, .07, top(0)), .22, .2, M['timber']))
    # the room: a wall of stone with a fire in it, a boarded ceiling following the roof
    d = depth
    P += [K.prism('gw', [(-hw, z0), (hw, z0), (hw, top(hw)), (0, top(0)), (-hw, top(hw))], d, d + .1, L['roomwall'], uv=1)]
    P += [bx(L, 'roomwall', (.1, d, top(hw) - z0), (q * hw, d / 2 + .15, (z0 + top(hw)) / 2), .002) for q in (-1, 1)]
    for q in (-1, 1):
        v = [(q * hw, .2, top(hw)), (q * hw, d, top(hw)), (0, d, top(0)), (0, .2, top(0))]
        o = C.mesh_obj('ceil', v, [(0, 1, 2, 3)], L['walnut']); C.uv_box(o, 1); P.append(o)
    P += [rbox('fp', (2.2, .7, top(0) - z0 - .5), (0, d - .3, (z0 + top(0) - .5) / 2), M['rubble'], bev=.02, uv=1.1), rbox('fo', (1.1, .1, .75), (0, d - .67, z0 + .75), M['iron'], bev=.01), bx(L, 'cove', (.8, .05, .3), (0, d - .73, z0 + .58), .02), rbox('mt', (2.0, .34, .16), (0, d - .78, z0 + 1.4), M['timber'], bev=.015, uv=.8, uv_rot=True)]
    P += [C.softbox('sofa', (2.3, .9, .42), radius=.1, step=.16, mat=L['sofa'], loc=(q * hw * .52, 2.6, z0 + .26)) for q in (-1, 1)] + [C.softbox('sofa', (2.3, .24, .46), radius=.1, step=.16, mat=L['sofa'], loc=(q * hw * .52, 2.2, z0 + .62)) for q in (-1, 1)]
    # an iron ring of lamps on its chain
    zc = z0 + min(3.6, (top(0) - z0) * .62)
    P.append(pipe(L, 'frame', [(math.cos(a / 24 * math.tau) * .8, 2.6 + math.sin(a / 24 * math.tau) * .8, zc) for a in range(25)], .025)); P.append(pipe(L, 'frame', [(0, 2.6, zc), (0, 2.6, top(0) - .1)], .012))
    for k in range(8): P.append(turned(L, 'cove', [(0, 0), (.05, .02), (.06, .1), (.03, .16), (0, .17)], (math.cos(k / 8 * math.tau) * .8, 2.6 + math.sin(k / 8 * math.tau) * .8, zc + .03), segs=10))
    return P, out


def open_gable(P, y_end, outline):
    """cut that outline through the closed gable wall standing at y_end (a gable_roof with its ridge along Y)"""
    for i, o in enumerate(P):
        if o and o.name.startswith('gable'):
            ys = [(o.matrix_world @ v.co).y for v in o.data.vertices]
            if abs(sum(ys) / len(ys) - y_end) < .6:
                P[i] = boolean(o, K.prism('cut', [(x, z) for x, z in outline], y_end - .8, y_end + .8, uv=0))
    return P


def shift_x(P, dx):
    for o in P:
        K.apply_xform(o); o.data.transform(Matrix.Translation((dx, 0, 0)))
    return P


# ================================================================================================ the shingle house
def lk_shingle():
    M, L = mats()
    P = []
    G, U, E = .48, 3.42, 6.1
    # ---- the main block, its long roof along the shore; the garage wing toward the drive; a gabled bay to the right of the door
    A = Body(M, L, -4.0, 8.4, -3.0, 5.0, G - .05, E, 'shake')
    B = Body(M, L, -8.6, -2.6, -6.4, 2.2, .12, 3.05, 'shake')
    D = Body(M, L, 3.5, 7.7, -4.6, -2.7, G - .05, E, 'shake')
    A.door('S', .4, G, style='craftsman', hardware='lever')
    for x in (-1.7, 2.4): A.win('S', x, G + .8, 1.0, 1.5, shutters=None)
    for x in (-2.6, .4, 2.4): A.win('S', x, U + .75, .95, 1.4)
    D.win('S', 5.6, G + .55, 2.3, 1.75, style='casement', grid=(4, 3)); D.win('S', 4.95, U + .7, .95, 1.4); D.win('S', 6.25, U + .7, .95, 1.4)
    for sd in 'EW': D.win(sd, -3.7, G + .7, .7, 1.5) if sd == 'E' else None
    A.win('E', -1.2, G + .8, 1.1, 1.5); A.win('E', 3.6, G + .8, 1.1, 1.5); A.win('E', -1.2, U + .75, 1.0, 1.4); A.win('E', 3.4, U + .75, 1.0, 1.4); A.win('W', 3.6, G + .8, 1.1, 1.5); A.win('W', 3.4, U + .75, 1.0, 1.4); A.win('W', -.6, U + .85, .8, 1.2)
    # the lake side: glass to the floor under a deep porch, the main suite's doors on the balcony over it
    A.glass('N', -1.9, G, 3.4, 2.35, 'dining', 3.2, 0, 3); A.glass('N', 2.4, G, 4.5, 2.35, 'lounge', 3.8, 1, 5); A.glass('N', 6.5, G + .5, 2.6, 1.85, 'art', 2.8, None, 7)
    A.glass('N', 2.4, U, 3.4, 2.25, 'bed', 3.4, 0, 9)
    for x in (-2.6, -.9, 5.6, 7.1): A.win('N', x, U + .75, 1.0, 1.4)
    B.garage('S', -5.6, .12, 4.9, 2.3, style='carriage'); B.win('W', -4.2, 1.1, .9, 1.2); B.win('W', -1, 1.1, .9, 1.2); B.win('N', -6.2, 1.0, 1.3, 1.3); B.cut('N', -7.9, .1, .2, .3)
    P += A.done(found=('stone', G)) + B.done(found=('stone', .5)) + D.done(found=('stone', G))
    P += [rbox('fl', (12, 7.6, .1), (2.2, 1, z), M['interior'], bev=0, uv=0) for z in (G - .06, U - .1)]
    # ---- roofs: the big gable, the bay's gable, the garage's with a dormer window in its end; brackets, white rakes
    P += K.gable_roof(M, -4.0, 8.4, -3.0, 5.0, E, 40, over=.5, rake=.4, axis='X', end_mat='shake', vent='round', gutters=True)
    P += K.gable_roof(M, 3.5, 7.7, -4.6, 1.2, E, 46, over=.4, rake=.4, axis='Y', end_mat='shake', gutters=False, vent=None, brackets=True, end_windows={-1: [(.8, .9, E + .75, 0, dict(style='casement', grid=(2, 2), casing='flat', head='cap', curtain=False))]})
    P += K.gable_roof(M, -8.6, -2.6, -6.4, 2.2, 3.05, 44, over=.42, rake=.4, axis='Y', end_mat='shake', gutters=True, vent=None, brackets=True, end_windows={-1: [(1.5, 1.35, 3.95, 0, dict(style='casement', grid=(4, 3), casing='flat', head='cap', curtain=False))]})
    P += K.chimney(M, 8.75, 1.4, 0, 11.2, w=1.0, d=1.5, mat='stone', pots=2)
    # ---- the entry porch on tuscan columns, coach lanterns, a trellis over the garage
    P += K.porch(M, -2.4, 3.3, -3.0, 1.9, G, 3.05, cols=5, col='tuscan', rail='baluster', deck='deck', steps_at=.4, steps_w=1.9, skirt='stone')
    P += K.shed_roof(M, -2.5, 3.4, -3.0, -5.05, 3.62, 3.05, mat='shingle', thick=.1, rake=.12)
    for x in (-.65, 1.45): P += K.place_side(lantern(M, 0, style='coach'), 'S', *A.box, x, G + 1.75)
    for x in (-8.3, -2.9): P += K.place_side(lantern(M, 0, style='coach'), 'S', *B.box, x, 1.9)
    P += [rbox('tb', (6.0, .1, .16), (-5.6, -6.85, 2.72), M['trim'], bev=.012, uv=.8, uv_rot=True), rbox('tb', (6.0, .1, .16), (-5.6, -6.55, 2.72), M['trim'], bev=.012, uv=.8, uv_rot=True)] + [rbox('tr', (.06, .8, .1), (-8.3 + i * .3, -6.75, 2.84), M['trim'], bev=.01, uv=.6) for i in range(19)]
    for x in (-8.3, -2.9): P.append(K.beam('tk', (x, -6.42, 2.1), (x, -6.95, 2.66), .08, .1, M['trim']))
    # ---- the lake porch: a deck the width of the house, columns that carry the balcony, a boarded ceiling
    P += deck(M, -4.0, 8.4, 5.0, 8.4, G - .02, (2.4, 3.2))
    for x in (-3.8, -.05, 4.85, 8.2): P += K.column(M, x, 7.6, G, 3.0, kind='tuscan', r=.14)
    P += [rbox('pb', (12.4, .26, .3), (2.2, 7.6, 3.12), M['trim'], bev=.01, uv=.8, uv_rot=True), rbox('pf', (12.6, 2.9, .12), (2.2, 6.4, 3.3), M['deck'], bev=.01, uv=1.1), rbox('pc', (12.2, 2.6, .03), (2.2, 6.3, 3.0), M['board'], bev=0, uv=1)]
    P += railing(M, (-4, 7.72), (8.4, 7.72), 3.36, kind='baluster') + railing(M, (-4, 5.1), (-4, 7.7), 3.36, kind='baluster') + railing(M, (8.4, 5.1), (8.4, 7.7), 3.36, kind='baluster')
    # a dormer roof over the balcony doors
    P += K.gable_roof(M, .3, 4.5, 2.4, 6.0, E, 46, over=.35, rake=.35, axis='Y', end_mat='shake', gutters=False, vent='round', brackets=True)
    for x, y, r in ((-2.6, 7.1, 172), (-1.4, 7.0, 190), (6.0, 7.1, 176), (7.2, 7.0, 192)): P += adirondack(M, x, y, G, r)
    # window boxes with flowers, planting at the foot
    for x in (-3.4, -2.7, 7.3, 8.0): P += F.shrub(L, (x, -3.6 if x < 0 else -4.9, .0), .42, .75, seed=int(x * 9), n=60)
    K.ANCH = {'door': (.4, -5.9, 0), 'garage0': (-8.05, -6.4, 0), 'garage1': (-3.15, -6.4, 0), 'dock': (2.4, 10, 0)}
    return P, 'Lakeside shingle house: cedar shingle, white trim, a garage wing, a porch and balcony along the water'


# ================================================================================================ the lodge
def lk_lodge():
    M, L = mats()
    P = []
    G, U, E = .5, 3.5, 6.2
    HW, SL = 4.2, math.tan(math.radians(44))
    # ---- a two-storey wing along the shore, the great room through it with its gable of glass to the lake, the garage at the end
    A = Body(M, L, -4.4, 8.2, -2.8, 3.8, G - .05, E, 'plank', uv=2.0)
    B = Body(M, L, -8.6, -4.3, -4.8, 3.0, .12, 3.2, 'plank', uv=2.0)
    dk = dict(style='casement', frame='frame_dark', head='craftsman')
    for x in (-3.4, 6.7): A.win('S', x, G + .8, 1.1, 1.5, grid=(2, 3), **dk)
    for x in (-3.4, 4.9, 6.7): A.win('S', x, U + .75, 1.05, 1.35, grid=(2, 3), **dk)
    A.win('S', 4.9, G + .8, 1.1, 1.5, grid=(2, 3), **dk)
    A.win('E', -1, G + .8, 1.1, 1.5, grid=(2, 3), **dk); A.win('E', 2.2, G + .8, 1.1, 1.5, grid=(2, 3), **dk); A.win('E', .6, U + .75, 1.2, 1.35, grid=(2, 3), **dk); A.win('W', .4, U + .8, 1.0, 1.2, grid=(2, 3), **dk)
    A.glass('N', 6.6, G, 2.6, 2.4, 'dining', 3, 0, 3, trim=False); A.glass('N', 6.6, U + .1, 2.6, 2.1, 'bed', 3, 0, 5, trim=False); A.win('N', -3.7, G + .8, .8, 1.5, grid=(1, 3), **dk); A.win('N', -3.7, U + .75, .8, 1.35, grid=(1, 3), **dk)
    B.garage('S', -6.45, .12, 3.6, 2.4, style='carriage', color='wood'); B.win('W', -2.6, 1.1, 1.0, 1.2, grid=(2, 2), **dk); B.win('W', 1.2, 1.1, 1.0, 1.2, grid=(2, 2), **dk); B.win('N', -6.4, 1.1, 1.6, 1.3, grid=(3, 2), **dk)
    P += A.done(found=('rubble', 1.35), corners=False) + B.done(found=('rubble', 1.05), corners=False)
    P += [rbox('fl', (12.2, 6.2, .1), (1.9, .5, z), M['interior'], bev=0, uv=0) for z in (G - .06, U - .1)]
    P += K.gable_roof(M, -4.4, 8.2, -2.8, 3.8, E, 36, over=.75, rake=.7, axis='X', end_mat='plank', vent=None, tails=True, brackets=True, gutters=False)
    P += K.gable_roof(M, -8.6, -4.3, -4.8, 3.0, 3.2, 44, over=.6, rake=.6, axis='Y', end_mat='plank', vent=None, tails=True, brackets=True, gutters=False, end_windows={-1: [(.9, 1.0, 4.0, 0, dict(style='casement', grid=(2, 2), frame='frame_dark', casing='flat', curtain=False))]})
    # ---- the great room: stone side walls, timber and glass at the lake end, a ridge that runs right through the house
    cx, y1, ze = 1.0, 6.0, 5.2
    R = Body(M, L, cx - HW, cx + HW, 3.4, y1, G - .05, ze, 'rubble', uv=1.5)
    R.win('W', 4.9, G + .5, 1.3, 2.3, grid=(2, 4), **dk); R.win('E', 4.9, G + .5, 1.3, 2.3, grid=(2, 4), **dk)
    R.cut('N', cx, 2 * HW - 1.0, G, ze + 1)
    P += R.done(corners=False, frieze=False)
    over = .8
    zr = ze + (HW + over) * SL
    rf = K.gable_roof(M, cx - HW, cx + HW, -2.0, y1, ze, 44, over=over, rake=1.1, axis='Y', end_mat='plank', vent=None, tails=False, brackets=False, gutters=False)
    gg, out = gable_glass(M, L, HW - .5, G, SL, zr)
    rf = open_gable(rf, y1, [(x + cx, z) for x, z in out])
    P += rf + K.place_side(gg, 'N', 0, 0, 0, y1, cx, 0)
    # a truss standing in front of the glass, stone piers under it
    yt = y1 + .85
    P += [K.beam('tt', (cx + q * (HW + .3), yt, ze + .25), (cx, yt, zr - .32), .24, .3, M['timber']) for q in (-1, 1)] + [rbox('tie', (2 * HW + .4, .26, .32), (cx, yt, ze + .3), M['timber'], bev=.015, uv=.8, uv_rot=True), rbox('king', (.26, .24, zr - ze - .9), (cx, yt, (zr + ze) / 2), M['timber'], bev=.012, uv=.8)]
    P += [K.beam('tb', (cx, yt, ze + 1.2), (cx + q * 2.1, yt, zr - 2.1 * SL - .45), .18, .2, M['timber']) for q in (-1, 1)]
    for q in (-1, 1): P += [rbox('tp', (.34, .34, ze - 1.4), (cx + q * HW, yt, (ze + 1.5) / 2 + .02), M['timber'], bev=.02, uv=.8), rbox('ps', (.85, .85, 3.0), (cx + q * HW, yt, .1), M['rubble'], bev=.03, uv=1.0), rbox('pcap', (.98, .98, .1), (cx + q * HW, yt, 1.63), M['concrete'], bev=.02, uv=.6)]
    # ---- the way in: a timber porch on stone piers, a plank door under it
    dx = 1.0
    A.box and None
    P += [rbox('pp', (.8, .8, 1.3), (dx + q * 1.75, -5.1, .65), M['rubble'], bev=.03, uv=1.0) for q in (-1, 1)] + [rbox('pc', (.92, .92, .1), (dx + q * 1.75, -5.1, 1.35), M['concrete'], bev=.02, uv=.6) for q in (-1, 1)] + [rbox('pt', (.3, .3, 1.75), (dx + q * 1.75, -5.1, 2.25), M['timber'], bev=.02, uv=.8) for q in (-1, 1)]
    P += K.gable_roof(M, dx - 2.0, dx + 2.0, -5.3, -2.0, 3.25, 44, over=.55, rake=.55, axis='Y', end_mat='plank', vent=None, tails=False, brackets=False, gutters=False)
    P += [rbox('pb', (4.2, .28, .3), (dx, -5.32, 3.12), M['timber'], bev=.015, uv=.8, uv_rot=True)] + [K.beam('pk', (dx + q * 1.75, -5.32, 2.4), (dx + q * .9, -5.32, 3.0), .16, .18, M['timber']) for q in (-1, 1)]
    P += [rbox('stp', (3.6, 2.9, G - .02), (dx, -4.25, (G - .02) / 2), M['rubble'], bev=.02, uv=1.1), rbox('flag', (3.7, 3.0, .06), (dx, -4.25, G - .01), M['paver'], bev=.015, uv=1.2)] + [rbox('st', (2.4, .36, .16 * (3 - i)), (dx, -5.9 - i * .34, .08 * (3 - i)), M['paver'], bev=.02, uv=.8) for i in range(3)]
    P += [rbox('dw', (3.3, .3, 3.0), (dx, -2.86, G + 1.45), M['rubble'], bev=.01, uv=1.1)]
    ent = Body(M, L, dx - 1.4, dx + 1.4, -3.06, -2.7, G, G + 2.7, 'rubble'); P += K.place_side(door_unit(M, 1.15, 2.25, style='plank', side_lites=.4, frame='wood', recess=.02, t=.1), 'S', *ent.box, dx, G)
    for q in (-1, 1): P += K.place_side(lantern(M, 0, style='coach'), 'S', dx - 2, dx + 2, -5.5, 0, dx + q * 1.75, 1.9)
    # ---- the chimney, rubble from the ground to over the ridge
    P += [rbox('ch', (1.5, 1.3, 11.6), (cx - HW - .55, .9, 5.8), M['rubble'], bev=.03, uv=1.2), rbox('chc', (1.7, 1.5, .16), (cx - HW - .55, .9, 11.66), M['concrete'], bev=.03, uv=.6)] + [turned(L, 'frame', [(.16, 0), (.17, .3), (.24, .34), (.24, .4), (0, .52)], (cx - HW - .55 + q * .35, .9, 11.74), segs=16) for q in (-1, 1)]
    # ---- decks to the lake: round the great room, up at the main suite
    P += deck(M, cx + HW + .1, 8.6, 3.8, 7.4, G - .02, None, 'iron') + deck(M, cx - HW - .4, cx + HW + .4, y1, 9.0, G - .02, (cx, 3.0), 'iron')
    P += [rbox('ub', (3.4, 1.9, .14), (6.7, 4.75, U), M['deck'], bev=.012, uv=1.1)] + railing(M, (5.1, 5.65), (8.35, 5.65), U + .07, kind='iron') + railing(M, (8.35, 3.9), (8.35, 5.65), U + .07, kind='iron') + [rbox('up', (.2, .2, U - G), (x, 5.55, (U + G) / 2), M['timber'], bev=.015, uv=.8) for x in (5.35, 8.2)]
    for x, y, r in ((-1.4, 7.9, 168), (.0, 8.0, 185), (3.2, 7.9, 190), (6.6, 6.3, 175), (7.6, 6.2, 195)): P += adirondack(M, x, y, G, r, 'wood')
    for x, y in ((-3.4, -3.4), (-2.4, -3.5), (3.6, -3.4), (4.6, -3.5), (7.4, -3.4)): P += F.shrub(L, (x, y, 0), .45, .8, seed=int(x * 7), n=60)
    K.ANCH = {'door': (dx, -7.0, 0), 'garage0': (-8.25, -4.8, 0), 'garage1': (-4.65, -4.8, 0), 'dock': (cx, 10.6, 0)}
    return P, 'Lakeside lodge: field stone, plank and heavy timber, a gable of glass over the lake'


# ================================================================================================ the glass house
def lk_glass():
    M, L = mats()
    P = []
    G, S, TP = .4, 3.65, 7.05
    P += slab(L, 'deck', -4.6, -3.6, 8.6, 4.4, .06, 0, G) + slab(L, 'stucco', -5.0, -4.6, 9.2, 5.9, (.08,) * 4, S - .38, S, 'walnut') + slab(L, 'stucco', -8.8, -4.9, 2.9, 5.2, (.08,) * 4, TP - .36, TP, 'walnut') + slab(L, 'stucco', -8.2, -4.0, 2.3, 4.0, .05, S - .02, S + .14)
    def run(segs, x, y, rz, z0, z1, d, seed, door=None):
        return turn(sum([Q.bay(L, s, z0, z1, d, seed + k, door if s[1] - s[0] > 3.6 else None) for k, s in enumerate(segs)], []), (x, y, 0), rz)
    z0, z1 = G - .005, S - .375
    P += run([(-4.2, -1.5, 'wood'), (1.0, 3.2, 'dark'), (3.2, 8.05, 'dining')], 0, -3.2, 0, z0, z1, 3, 1)
    P += run([(-8.05, -2.4, 'dining'), (-2.4, 2.6, 'lounge'), (2.6, 4.2, 'stone')], 0, 4.0, 180, z0, z1, 3.6, 10, 1)
    P += run([(-3.2, -.9, 'stone'), (-.9, 1.7, 'slot'), (1.7, 4.0, 'stone')], 8.2, 0, 90, z0, z1, 2.6, 20)
    u0, u1 = S + .13, TP - .355
    P += run([(-7.65, -4.4, 'wood'), (-4.4, -1.0, 'fins'), (-1.0, 1.75, 'bed')], 0, -3.6, 0, u0, u1, 3, 30) + run([(-1.75, 2.4, 'lounge'), (2.4, 7.65, 'bed')], 0, 3.6, 180, u0, u1, 3.4, 40, 0)
    P += run([(-3.6, -1.3, 'stone'), (-1.3, 1.3, 'slot'), (1.3, 3.6, 'stone')], -7.8, 0, -90, u0, u1, 2.6, 50) + run([(-3.6, .6, 'white'), (.6, 3.6, 'slot')], 1.9, 0, 90, u0, u1, 2.6, 54)
    # ---- the garage under the upper floor: board-marked walls, one long walnut door
    P += [bx(L, 'basalt', (.3, 7.4, S), (-8.35, -.1, S / 2), .01, 1.4), bx(L, 'basalt', (3.9, .3, S), (-6.3, 3.4, S / 2), .01, 1.4), bx(L, 'basalt', (.3, 7.2, S), (-4.55, -.2, S / 2), .01, 1.4), bx(L, 'frame', (3.7, .14, .85), (-6.45, -3.72, 3.23), .006)]
    P += [bx(L, 'walnut', (3.55, .07, .145), (-6.45, -3.7, .22 + i * .155), .006, .8) for i in range(17)]
    # ---- the way in: a walnut pivot door in a glass slot, a stone wall that comes out to meet you, floating steps
    P += turn(Q.glazing(L, -1.2, -.6, 0, z1 - G, .6) + [bx(L, 'walnut', (1.5, .1, z1 - G - .04), (.25, 0, (z1 - G) / 2), .012, .8), bx(L, 'chrome', (.045, .05, 1.8), (.8, -.1, 1.3), .02), bx(L, 'roomwall', (3.2, .1, 2.8), (0, 3, 1.4), .002), bx(L, 'cove', (2.4, .05, .05), (0, 2.9, 2.6), .003)], (-.3, -3.2, G))
    P += [bx(L, 'trav', (.4, 5.4, 3.2), (.95, -5.0, 1.6), .012, 1.5)] + [bx(L, 'deck', (2.4, .8, .14), (-.5, -4.5 - k * .95, .3 - k * .12), .012) for k in range(3)]
    P += [bx(L, 'basalt', (.95, 2.4, 8.2), (3.3, .6, 4.1), .012, 1.2)]
    # steel blades under the oversail at the lake, a line of light under each edge
    P += [bx(L, 'frame', (.12, .5, S - .36), (x, 5.6, (S - .36) / 2), .01) for x in (-4.7, 2.0, 8.9)] + [bx(L, 'cove', (13.6, .035, .025), (2.1, 5.7, S - .42), .002), bx(L, 'cove', (11.2, .035, .025), (-3, -4.7, TP - .4), .002)]
    P += balustrade(L, [(2.2, -4.3), (9.0, -4.3), (9.0, 5.7), (-4.8, 5.7), (-4.8, 4.2)], S)
    # terrace by the water, chairs up on the roof, planters
    P += deck(M, -4.6, 8.6, 4.4, 8.2, G - .01, (2.2, 5.0), None)
    P += balustrade(L, [(-.35, 8.1), (-4.5, 8.1), (-4.5, 4.6)], G) + balustrade(L, [(4.75, 8.1), (8.5, 8.1), (8.5, 4.6)], G)
    P += lounger(L, 5.0, 6.9, G, 90) + lounger(L, 5.0, 5.7, G, 90) + lounger(L, 5.6, 2.2, S, 90) + lounger(L, 5.6, .7, S, 90)
    for x, y, z in ((3.0, -3.7, S), (5.4, -3.7, S), (7.8, -3.7, S), (-3.6, 7.6, G), (7.6, 7.6, G)): P += [bx(L, 'basalt', (1.7, .5, .45), (x, y, z + .225), .015)] + sum([F.shrub(L, (x - .5 + .5 * k, y, z + .42), .26, .5, seed=int(x * 3) + k, n=30) for k in range(3)], [])
    P += [bx(L, 'roomdark', (9, .8, 2.7), (2.4, .4, 1.8), .002), bx(L, 'roomdark', (3.2, 3, 2.6), (-3, 0, 5.3), .002)]
    K.ANCH = {'door': (-.5, -7.2, 0), 'garage0': (-8.25, -3.7, 0), 'garage1': (-4.65, -3.7, 0), 'dock': (2.2, 10, 0)}
    return P, 'Lakeside glass house: two thin white slabs crossing, walnut and travertine, glass to the water'


BUILDERS = {k: v for k, v in list(globals().items()) if k.startswith('lk_')}
PAL = {'lk_shingle': {'paint_wall': (.42, .44, .42), 'paint_trim': (.95, .94, .91), 'paint_door': (.12, .2, .3), 'paint_shutter': (.9, .89, .85), 'tint_roof': (.3, .29, .28)},
       'lk_lodge': {'paint_wall': (.36, .25, .16), 'paint_trim': (.3, .21, .14), 'paint_door': (.3, .16, .1), 'paint_shutter': (.3, .2, .12), 'tint_roof': (.2, .22, .2)},
       'lk_glass': {'paint_wall': (.93, .92, .89), 'paint_trim': (.2, .15, .1)}}
VIEWS = {'front': (.45, -1.0, .24), 'lake': (.5, 1.0, .2), 'corner': (-.95, .8, .4), 'low': (.1, 1.0, .06)}
if __name__ == '__main__':
    a = _argv[_argv.index('--') + 1:]
    views = [x[7:] for x in a if x.startswith('--view=')] or ['front', 'lake']
    for nm in [x for x in a if not x.startswith('--')] or list(BUILDERS):
        K.reset(); K.MATS.clear() if hasattr(K, 'MATS') else None; K.ANCH = {}
        P, desc = BUILDERS[nm]()
        P = [p for p in P if p is not None]
        print(f'[{nm}] {len(P)} parts')
        if '--preview-only' not in a:
            # origin stays where it was drawn, so the walls and the plan agree; the decks hang below the lawn over the slope
            K.finish(nm, P, desc, anchors=dict(K.ANCH), render=False, extra={'_keep_origin': True, '_keep_z': True})
            for o in list(bpy.data.objects):
                if o.name.endswith('_lod'): bpy.data.objects.remove(o)
            P = [o for o in bpy.data.objects if o.type == 'MESH']
        K.preview_tint(PAL.get(nm, {}))
        for v in views: K.preview(P, f'{nm}-{v}', size=(900, 560), samples=32, cam_dir=VIEWS[v], zoom=1.15)
