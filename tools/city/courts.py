"""Linwood Courts, the public housing courts and the strip mall south of Eastside (src/courtsPlan.js places them).
    .tools/blender.sh -b -t 4 --python tools/city/courts.py -- hc_row_a
Fronts face -Y (the game's +Z), origin = the middle of the building on the ground. Looked up first (2026-12-27): Langston Terrace in Washington and Altgeld Gardens in Chicago. Buff brick over a darker
brick base, flat roofs behind a thin stone coping, steel windows of many panes, some changed for white vinyl, air conditioners in them; concrete slabs over the doors, steel pipe rails, a stair
hall in the middle with one tall window and a raised parapet; lawns with worn paths, a bank of steel mailboxes, wheeled bins, washing lines; a centre with the laundry, a boiler house with its stack.
Everything here is our own: no real project's name, plan or sign.
"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import eastside as E
from eastside import F, C, ST, Wall, box, at, flat, glow, pipe, turned, RX, RY, RZ, TAU, Matrix, Vector, BR, PT, done, new, iron, sash, door, soldier, letters, shopwall, shopdoor, signbox, neon, shelves, can, lawnchair, pot, flower, dish, acunit

F.Lazy.MAKE.update({
    'buff': BR('hc_brick_buff', (0.46, 0.335, 0.21), 0.86), 'buff2': BR('hc_brick_buff_dark', (0.39, 0.275, 0.17), 0.86), 'base': BR('hc_brick_base', (0.2, 0.09, 0.068), 0.72),
    'steelw': PT('hc_window_steel', (0.42, 0.43, 0.41), 0.5), 'slab': lambda: C.pbr('hc_slab', asset='Concrete034', tint=(0.44, 0.43, 0.4), rough=0.94, normal=0.9), 'piper': PT('hc_pipe_rail', (0.05, 0.1, 0.075), 0.5),
    'gravelr': lambda: C.pbr('hc_roof_gravel', asset='Concrete034', tint=(0.3, 0.29, 0.27), mix=0.9, rough=0.98, normal=1.2), 'flood': lambda: glow('warm_flood', (0.95, 0.9, 0.75), (1.0, 0.86, 0.6), 2.4),
    'stucco': lambda: C.pbr('hc_stucco', asset='Concrete034', tint=(0.62, 0.55, 0.43), mix=0.9, rough=0.95, normal=0.5), 'stucco2': lambda: C.pbr('hc_stucco_red', asset='Concrete034', tint=(0.36, 0.12, 0.08), mix=0.9, rough=0.95, normal=0.5),
    'gate': PT('hc_gate_green', (0.03, 0.12, 0.08), 0.6), 'mailb': lambda: flat('hc_mail_steel', (0.42, 0.43, 0.44), 0.4, metal=0.6)})
Rn = random.Random


def skin(w, m, z0, z1, ops, thick=.36, out=0.0):
    """the brickwork as ONE sheet with its openings cut out and their sides turned in, so no panel seams show (schools.skin laid it in pieces)"""
    ops = [o for o in ops if o[3] > z0 and o[2] < z1]; R = lambda q: round(q, 4)
    X = sorted({R(-w.L / 2), R(w.L / 2), *[R(o[0] + s * o[1] / 2) for o in ops for s in (-1, 1)]}); Z = sorted({R(z0), R(z1), *[R(min(z1, max(z0, z))) for o in ops for z in o[2:]]})
    solid = lambda i, k: 0 <= i < len(X) - 1 and 0 <= k < len(Z) - 1 and not any(abs((X[i] + X[i + 1]) / 2 - o[0]) < o[1] / 2 and o[2] < (Z[k] + Z[k + 1]) / 2 < o[3] for o in ops)
    V, F_, ix = [], [], {}
    def v(x, y, z):
        if (x, y, z) not in ix: ix[(x, y, z)] = len(V); V.append((x, y, z))
        return ix[(x, y, z)]
    f, b = -out, thick - out
    for i in range(len(X) - 1):
        for k in range(len(Z) - 1):
            if not solid(i, k): continue
            x0, x1, a, c = X[i], X[i + 1], Z[k], Z[k + 1]; F_.append([v(x0, f, a), v(x1, f, a), v(x1, f, c), v(x0, f, c)]); F_.append([v(x1, b, a), v(x0, b, a), v(x0, b, c), v(x1, b, c)])
            if not solid(i - 1, k): F_.append([v(x0, b, a), v(x0, f, a), v(x0, f, c), v(x0, b, c)])
            if not solid(i + 1, k): F_.append([v(x1, f, a), v(x1, b, a), v(x1, b, c), v(x1, f, c)])
            if not solid(i, k + 1): F_.append([v(x0, f, c), v(x1, f, c), v(x1, b, c), v(x0, b, c)])
            if not solid(i, k - 1): F_.append([v(x0, b, a), v(x1, b, a), v(x1, f, a), v(x0, f, a)])
    import bpy
    me = bpy.data.meshes.new('skin'); me.from_pydata(V, [], F_); me.update(); o = bpy.data.objects.new('skin', me); bpy.context.collection.objects.link(o); me.materials.append(w.M[m]); C.uv_box(o, 1.8); w.put(o)


def steel(w, o, r, ac=False, room=None):
    """a window as they were put in: a thin steel frame, small panes, one of them open on its stay; or the white vinyl that took its place"""
    u, wd, z0, z1 = o; h = z1 - z0; zc = (z0 + z1) / 2
    w.b('slab', (wd + .16, .24, .07), (u, .03, z0 - .035), .01, 2); soldier(w, u, wd, z1, ('buff', 'buff2'), .2, .008)
    if r.random() < .42 or ac:
        n = 2 if wd > 1.3 else 1
        return [sash(w, (u + (k - (n - 1) / 2) * wd / n, wd / n, z0, z1), 'vinyl', room, ac=ac and k == n - 1) for k in range(n)]
    y = .14; [w.b('steelw', (.05, .07, h), (u + s * (wd / 2 - .025), y, zc), .004) for s in (-1, 1)]; [w.b('steelw', (wd, .07, .05), (u, y, z), .004) for z in (z0 + .025, z1 - .025)]
    nx, nz = max(2, round(wd / .36)), max(3, round(h / .36)); [w.b('steelw', (.022, .035, h), (u - wd / 2 + k * wd / nx, y, zc), 0) for k in range(1, nx)]; [w.b('steelw', (wd, .035, .022), (u, y, z0 + k * h / nz), 0) for k in range(1, nz)]
    w.b('clear', (wd - .06, .008, h - .06), (u, y + .012, zc), 0); w.b('winglow' if r.random() < .6 else 'black', (wd, .02, h), (u, .6, zc), 0); [w.b('dark', (.02, .44, h), (u + s * (wd / 2 + .004), .38, zc), 0) for s in (-1, 1)]
    k = r.randrange(4)
    if k == 0: [w.b('cream', (wd - .1, .05, .004), (u, .27, z1 - .08 - i * .062), 0, tilt=RX(36)) for i in range(int(h * r.choice((.5, .97)) / .062))]
    elif k == 1: d = h * r.choice((.35, .6)); w.b('cream', (wd - .08, .006, d), (u, .27, z1 - .05 - d / 2), 0)
    else:
        for s in (-1, 1):
            cw = wd * (.46 if k == 2 else .28); w.put(C.loft('cu', [[(u + s * (wd / 2 - .06 - cw * i / 12), .27 + .022 * math.cos(i * 2.6 + z), z) for i in range(13)] for z in (z1 - .06, zc, z0 + .06)], w.M['lace' if k == 2 else r.choice(('curt_a', 'curt_b'))], closed=False, smooth=True, uv=.5))


def rail(M, P, x, y0, y1, z0, z1, m='piper'):
    """bent pipe: two posts, one long bend down the steps, a middle rail"""
    P.append(C.tube('rl', [(x, y0, z0 - .1), (x, y0, z0 + .84), (x, y0 + .06, z0 + .9), (x, y1 - .06, z1 + .9), (x, y1, z1 + .84), (x, y1, z1 - .1)], radius=.021, mat=M[m], res=2, bevel_res=2, smooth_path=False))
    iron(M, P, [(x, y0, z0 + .46), (x, y1, z1 + .46)], .016, m)


def porch(M, P, w, u, D, seed):
    """a home's own front step: two concrete steps and a landing, the slab over it on brackets, a rail, the door, its number, and whatever the family keeps out"""
    r = Rn(seed); yf = -D / 2; z = .36
    box(M, 'slab', (1.9, 1.15, z), (u, yf - .575, z / 2), .014); box(M, 'slab', (1.5, .34, z / 2), (u, yf - 1.31, z / 4), .012)
    w.b('slab', (2.0, 1.1, .11), (u, -.5, 2.84), .012, 2); w.b('galv', (2.02, 1.12, .015), (u, -.5, 2.905), 0); [iron(M, P, [(u + s * .9, yf - .02, 2.2), (u + s * .9, yf - .85, 2.79)], .02, 'piper') for s in (-1, 1)]
    P.append(turned(M, 'porchl', [(0, 0), (.1, 0), (.09, -.07), (0, -.09)], (u, yf - .45, 2.785), segs=14))
    door(w, u, 1.0, z, 2.62, r.choice(('d_green', 'd_red', 'd_blue', 'd_black', 'd_white')), 'steelw', trans=False, storm=r.random() < .55, grate=r.random() < .25, light=False)
    rail(M, P, u + .88 * (1 if seed % 2 else -1), yf - 1.45, yf - .06, 0, z)
    w.b('mailb', (.26, .1, .17), (u - .72 * (1 if seed % 2 else -1), -.05, z + 1.18), .012, 2)
    k = r.randrange(6); s = -1 if seed % 2 else 1
    if k == 0: lawnchair(M, P, u + s * 1.6, yf - .75, 180 + r.uniform(-20, 20)); lawnchair(M, P, u + s * 2.4, yf - .8, 180 + r.uniform(-20, 20))
    elif k == 1: [pot(M, P, u + s * (1.15 + i * .42), yf - .35, 0, .15, seed + i) for i in range(3)]
    elif k == 2: can(M, P, u + s * 1.5, yf - .5, 180, 'cs_a', 0, seed); can(M, P, u + s * 2.2, yf - .5, 176, 'cs_k', 0, seed)
    elif k == 3:                                                        # a child's trike and a ball
        [P.append(at(C.lathe('w', [(.08, -.025), (q, -.03), (q, .03), (.08, .025)], segs=20, mat=M['ink'], cap=False), (u + s * a, yf - b, q), RY(90))) for a, b, q in ((1.5, .9, .17), (1.34, .4, .1), (1.66, .4, .1))]
        iron(M, P, [(u + s * 1.5, yf - .9, .2), (u + s * 1.5, yf - .82, .5), (u + s * 1.5, yf - .42, .2)], .017, 'fr_r'); iron(M, P, [(u + s * 1.36, yf - .84, .52), (u + s * 1.64, yf - .84, .52)], .012, 'galv'); P.append(turned(M, 'kidy', [(.13 * math.sin(TAU * i / 24), .13 - .13 * math.cos(TAU * i / 24)) for i in range(13)], (u + s * 2.2, yf - 1.2, 0), segs=20))
    elif k == 4: [w.b(m_, (.42, .02, .3), (u + s * 1.7, -.03, zz), .004) for m_, zz in (('d_white', 1.7),)]; [flower(M, P, u + s * (1.2 + i * .33), yf - .32, 0, .2, seed + i) for i in range(6)]


def back(M, P, b, us, H, seed):
    """the kitchen side: a door and step, small windows, meters, cable, a wall light, vents"""
    r = Rn(seed)
    for n, u in enumerate(us):
        b.b('d_white' if r.random() < .5 else 'gate', (.9, .06, 2.1), (u - 1.3, .12, 1.25), .006); b.b('slab', (1.3, .9, .2), (u - 1.3, -.42, .1), .012); b.b('slab', (1.5, .8, .09), (u - 1.3, -.36, 2.6), .012); b.b('porchl', (.16, .1, .14), (u - .6, -.07, 2.25), .01)
        for k in range(2): b.b('galv', (.24, .15, .38), (u + .1 + k * .3, -.06, 1.5), .02, 2)
        b.put(pipe(M, 'galv', [(u + .25, -.05, 1.7), (u + .25, -.05, H - .3)], .02)); b.b('galv', (.16, .12, .16), (u + 1.9, -.05, .5), .01)
        if r.random() < .45: b.b('ink', (.03, .02, H - .8), (u + 2.2, -.012, H / 2 + .2), 0)


def flatroof(M, P, W, D, H, par, seed):
    r = Rn(seed); box(M, 'gravelr', (W - .5, D - .5, .06), (0, 0, H), 0)
    for k in range(max(2, int(W / 5))): x = -W / 2 + (k + .5) * W / max(2, int(W / 5)); P.append(turned(M, 'galv', [(0, .7), (.19, .65), (.19, .54), (.1, .5), (.1, 0), (0, 0)], (x + r.uniform(-.7, .7), r.uniform(-1, 2), H), segs=12)); P.append(pipe(M, 'galv', [(x + 1.3, 1.2, H), (x + 1.3, 1.2, H + .45)], .045))
    acunit(M, P, W * .2, D * .14, H)


def row(seed, homes=4, bk='buff'):
    """a row of two-storey homes: each its own front door on the court and its own back door"""
    def go():
        M, P = new(); r = Rn(seed); w1 = 5.7; W, D, H, par = homes * w1, 8.6, 5.75, .42
        f, b = Wall(M, P, W, ((0, -D / 2, 0), 0), seed), Wall(M, P, W, ((0, D / 2, 0), 180), seed + 1); L, R_ = Wall(M, P, D - .72, ((-W / 2, 0, 0), -90), seed + 2), Wall(M, P, D - .72, ((W / 2, 0, 0), 90), seed + 3)
        us = [-W / 2 + (k + .5) * w1 for k in range(homes)]; dx = [u + (1.75 if k % 2 == 0 else -1.75) for k, u in enumerate(us)]     # doors in pairs, as they were built
        fo = [(x, 1.02, .36, 2.64) for x in dx]; wo = []
        for k, u in enumerate(us):
            s = -1 if k % 2 == 0 else 1; wo += [(u + s * 1.0, 2.0, 1.15, 2.5), (u + s * 1.35, 1.5, 3.85, 5.1), (dx[k], 1.05, 3.85, 5.1)]
        ops = fo + wo; skin(f, 'base', 0, .92, ops, .34); skin(f, bk, .92, H + par, ops, .34); f.b('slab', (W + .02, .05, .07), (0, -.012, .92), .006)
        bo = []
        for u in us: bo += [(u + .95, .9, 1.35, 2.4), (u - 1.3, 1.1, 3.85, 5.0), (u + 1.2, 1.1, 3.85, 5.0)]
        skin(b, 'base', 0, .92, bo, .32); skin(b, 'buff2', .92, H + par, bo, .32)
        so = [(-1.9, 1.0, 3.85, 5.0), (1.6, 1.0, 3.85, 5.0), (1.6, 1.0, 1.2, 2.4)]
        for q in (L, R_): skin(q, 'base', 0, .92, so, .32); skin(q, bk, .92, H + par, so, .32)
        for q, O in ((f, wo), (b, bo), (L, so), (R_, so)):
            for n, o in enumerate(O): steel(q, o, r, ac=q is not b and o[1] > .95 and r.random() < .26)
            q.b('slab', (q.L + .08, .42, .09), (0, .14, H + par + .045), .012, 2)
        for k, x in enumerate(dx): porch(M, P, f, x, D, seed * 10 + k)
        for k in range(homes + 1):                                       # downpipes between the homes
            if 0 < k < homes and k % 2 == 0: f.b('galv', (.24, .14, .26), (-W / 2 + k * w1, -.06, H - .05), .02, 2); f.put(pipe(M, 'galv', [(-W / 2 + k * w1, -.07, H - .1), (-W / 2 + k * w1, -.07, .15), (-W / 2 + k * w1, -.3, .06)], .045))
        back(M, P, b, us, H, seed); flatroof(M, P, W, D, H, par, seed)
        for k in range(homes - 1): box(M, bk, (.9, .6, .9), (-W / 2 + (k + 1) * w1, 1.6, H + .45), .004, uv=1.8); box(M, 'slab', (1.02, .72, .07), (-W / 2 + (k + 1) * w1, 1.6, H + .93), .01)
        for q, u in ((f, -W / 2 + .5), (f, W / 2 - .5), (b, 0)): q.b('galv', (.18, .1, .12), (u, -.04, H - .55), .01); q.b('flood', (.2, .12, .09), (u, -.14, H - .6), .02, 2, tilt=RX(-25))
        [dish(M, P, (us[k] + .8, D / 2 + .1, 5.35), 180) for k in range(homes) if r.random() < .5]
        n = f'{100 + seed * 20}-{100 + seed * 20 + 2 * (homes - 1)}'; L.b('ink', (1.5, .02, .5), (0, -.015, 3.2), .004); L.put(letters(n, .26, M['white'], (0, -.03, 3.2), depth=.004, bevel=0)); R_.b('ink', (1.5, .02, .5), (0, -.015, 3.2), .004); R_.put(letters(n, .26, M['white'], (0, -.03, 3.2), depth=.004, bevel=0))
        for k in range(9):                                               # foundation shrubs, clipped once and let go
            x = -W / 2 + .8 + k * (W - 1.6) / 8
            if min(abs(x - q) for q in dx) > 1.5 and r.random() < .55: flower(M, P, x, -D / 2 - .42, 0, r.uniform(.3, .46), seed + k, ('leaf', 'leaf'))
        return done(M, P, 'a row of homes on the court', dir=(.5, -1, .42))
    return go


def block():
    """the flats at the head of the court: three storeys, a stair hall with one tall window and a raised brick crown over it"""
    M, P = new(); r = Rn(40); W, D, H, par = 21.0, 10.0, 8.9, .45; f, b = Wall(M, P, W, ((0, -D / 2, 0), 0), 40), Wall(M, P, W, ((0, D / 2, 0), 180), 41); L, R_ = Wall(M, P, D - .72, ((-W / 2, 0, 0), -90), 42), Wall(M, P, D - .72, ((W / 2, 0, 0), 90), 43)
    fz = (1.15, 4.05, 6.95); wo = [(s * u, wd, z, z + 1.35) for z in fz for u, wd in ((3.1, 1.5), (6.1, 2.0), (9.0, 1.5)) for s in (-1, 1)]; tall = (0, 1.35, 3.7, 8.5); en = (0, 2.0, .15, 2.55)
    skin(f, 'base', 0, .95, wo + [tall, en], .36); skin(f, 'buff', .95, H + par, wo + [tall, en], .36); bo = [(u, 1.2, z, z + 1.2) for z in fz for u in (-8.6, -5.4, -2.2, 2.2, 5.4, 8.6)]; so = [(u, 1.1, z, z + 1.25) for z in fz for u in (-2.6, 2.6)]
    for q, O in ((b, bo), (L, so), (R_, so)): skin(q, 'base', 0, .95, O, .34); skin(q, 'buff2' if q is b else 'buff', .95, H + par, O, .34)
    for q, O in ((f, wo), (b, bo), (L, so), (R_, so)):
        [steel(q, o, r, ac=q is not b and r.random() < .24) for o in O]; q.b('slab', (q.L + .08, .42, .09), (0, .14, H + par + .045), .012, 2)
    u, wd, z0, z1 = tall; [f.b('steelw', (.03, .06, z1 - z0), (-wd / 2 + k * wd / 4, .14, (z0 + z1) / 2), .003) for k in range(5)]; [f.b('steelw', (wd, .06, .03 if k % 4 else .07), (0, .14, z0 + k * (z1 - z0) / 13), .003) for k in range(14)]
    f.b('clear', (wd, .008, z1 - z0), (0, .155, (z0 + z1) / 2), 0); f.b('winglow', (wd, .02, z1 - z0), (0, 1.3, (z0 + z1) / 2), 0); [f.b('slab', (wd, 1.0, .14), (0, .75, z), 0) for z in (4.6, 6.0, 7.4)]; [f.b('dark', (.02, 1.1, z1 - z0), (s * wd / 2, .75, (z0 + z1) / 2), 0) for s in (-1, 1)]
    f.b('slab', (wd + .3, .3, .12), (0, .04, z1 + .06), .012, 2); f.b('slab', (wd + .3, .3, .1), (0, .02, z0 - .05), .012, 2)
    for s in (-1, 1): f.b('buff2', (.36, .16, H + 1.5 - .95), (s * 1.0, -.07, (H + 1.5 + .95) / 2), 0, uv=1.8)
    box(M, 'buff', (2.7, 2.4, 1.6), (0, -D / 2 + 1.12, H + .8), 0, uv=1.8); [box(M, 'slab', (2.86 - k * .3, 2.56 - k * .3, .13), (0, -D / 2 + 1.12, H + 1.66 + k * .13), .012) for k in range(2)]
    f.b('slab', (3.4, 1.7, .16), (0, -.75, 2.86), .014, 2); [iron(M, P, [(s * 1.45, -D / 2 - 1.4, .15), (s * 1.45, -D / 2 - 1.4, 2.8)], .05, 'piper') for s in (-1, 1)]; f.put(letters('4 0 0', .17, M['white'], (0, -1.61, 2.86), depth=.005, bevel=0)); P.append(turned(M, 'porchl', [(0, 0), (.16, 0), (.14, -.08), (0, -.1)], (0, -D / 2 - .7, 2.78), segs=16))
    box(M, 'slab', (3.0, 1.8, .15), (0, -D / 2 - .8, .075), .014); [shopdoor(f, s * .5, 1.0, 2.35, 'gate', .22, .15) for s in (-1, 1)]; f.b('galv', (.24, .06, .36), (1.22, -.03, 1.5), .012); [f.b('white', (.02, .012, .012), (1.17 + (k % 3) * .05, -.062, 1.6 - (k // 3) * .05), 0) for k in range(9)]
    flatroof(M, P, W, D, H, par, 40); back(M, P, b, [-7, 0, 7], H, 44)
    for q, u in ((f, -W / 2 + .6), (f, W / 2 - .6), (b, 3)): q.b('flood', (.22, .14, .1), (u, -.14, 6.3), .02, 2, tilt=RX(-25))
    for k in range(12):
        x = -W / 2 + .9 + k * (W - 1.8) / 11
        if abs(x) > 2.2: flower(M, P, x, -D / 2 - .5, 0, r.uniform(.36, .52), 60 + k, ('leaf', 'leaf'))
    return done(M, P, 'the flats at the head of the court', dir=(.5, -1, .4))


def center():
    """the community centre: one long low storey, a clerestory over the hall, the laundry at one end, the office at the other, a mural of hands"""
    M, P = new(); W, D, H, par = 26.0, 11.0, 4.0, .4; f, b = Wall(M, P, W, ((0, -D / 2, 0), 0), 50), Wall(M, P, W, ((0, D / 2, 0), 180), 51); L, R_ = Wall(M, P, D - .72, ((-W / 2, 0, 0), -90), 52), Wall(M, P, D - .72, ((W / 2, 0, 0), 90), 53)
    sh = [(-9.3, 5.4, .5, 2.9), (3.6, 4.6, .8, 2.9), (9.6, 3.6, .8, 2.9)]; dr = [(-5.6, 1.1, .02, 2.6), (0, 2.1, .02, 2.8)]
    skin(f, 'base', 0, .5, sh + dr, .36); skin(f, 'buff', .5, H + par, sh + dr, .36); [skin(q, 'base', 0, .5, [], .34) or skin(q, 'buff', .5, H + par, [], .34) for q in (b, L, R_)]
    for u, wd, z0, z1 in sh: shopwall(f, u - wd / 2, u + wd / 2, z0, z1, 'steelw', 4 if wd > 4 else 3, base='base')
    shopdoor(f, -5.6, 1.1, 2.55, 'gate', .4); [shopdoor(f, s * .52, 1.05, 2.75, 'gate', .5) for s in (-1, 1)]; [q.b('slab', (q.L + .08, .42, .1), (0, .14, H + par + .05), .012, 2) for q in (f, b, L, R_)]
    for k in range(6):                                                   # the machines seen through the laundry's window, stacked dryers behind
        x = -11.5 + k * .82; f.b('white', (.74, .7, .98), (x, 1.15, .52), .03, 2); f.b('steel', (.7, .02, .14), (x, .795, .93), .004); f.put(turned(M, 'steel', [(.17, 0), (.24, 0), (.24, .03), (.17, .03)], (x, .8, .5), RX(90), 22)); f.put(turned(M, 'glass', [(0, .01), (.17, .01)], (x, .8, .5), RX(90), 22))
        [f.b('cream', (.76, .5, .92), (x, 2.3, 1.3 + j * .95), .02) for j in (0, 1)]; [f.put(turned(M, 'steel', [(.2, 0), (.27, 0), (.27, .03), (.2, .03)], (x, 2.04, 1.3 + j * .95), RX(90), 22)) for j in (0, 1)]
    box(M, 'gravelr', (W - .5, D - .5, .06), (0, 0, H), 0); [P.append(turned(M, 'galv', [(0, .7), (.19, .65), (.19, .54), (.1, .5), (.1, 0), (0, 0)], (x, 3.4, H), segs=12)) for x in (-11, -7, 7.6, 11)]
    box(M, 'buff', (11, 7, 1.7), (0, 1.0, H + .85), 0, uv=1.8); box(M, 'slab', (11.3, 7.3, .12), (0, 1.0, H + 1.76), .012); [box(M, 'winglow', (1.4, .03, .75), (-4.5 + k * 1.8, -2.53, H + 1.1), 0) for k in range(6)]; [box(M, 'steelw', (1.5, .05, .05), (-4.5 + k * 1.8, -2.54, H + z), 0) for k in range(6) for z in (.72, 1.1, 1.48)]
    f.b('slab', (6.4, 2.6, .18), (0, -1.2, 3.12), .016, 2); [P.append(turned(M, 'piper', [(0, 0), (.07, 0), (.07, 3.03), (0, 3.03)], (s * 2.8, -D / 2 - 2.2, 0), segs=16)) for s in (-1, 1)]; f.put(letters('LINWOOD COURTS', .3, M['white'], (0, -2.52, 3.34 + .06), depth=.03, bevel=0)); f.put(letters('COMMUNITY CENTER', .2, M['white'], (0, -2.52, 3.12), depth=.008, bevel=0))
    signbox(f, -9.3, 3.42, 4.4, .56, [('COIN LAUNDRY', .32, 0, 0, 'white')], 'sg_b', out=.2); neon(f, 'OPEN', -7.2, .2, 2.45, .2, 'openr')
    # the end wall's mural: a sun, hands of every brown held up to it
    R_.b('mu_sky', (8.4, .02, 2.9), (0, -.012, 2.1), 0); R_.put(turned(M, 'mu_sun', [(0, .02), (.75, .02), (.75, 0)], (0, -.02, 2.75), RX(90), 40)); [R_.b('mu_gold', (.09, .012, .7), (1.2 * math.sin(a), -.028, 2.75 + 1.2 * math.cos(a)), 0, tilt=RY(math.degrees(a))) for a in [i * TAU / 16 for i in range(16)] if 2.75 + 1.2 * math.cos(a) > 1.6]
    for i, c in enumerate(('mu_brown', 'd_wood', 'corn_b', 'mu_brown', 'pine', 'd_wood', 'corn_b')):
        x = -3.5 + i * 1.16; h = 1.0 + .28 * math.sin(i * 2.1); a = -x * 3.2; T = lambda dx, z: (x + dx, -.036 - i * .002, .66 + z)
        R_.b(('mu_red', 'mu_teal', 'mu_gold', 'mu_plum')[i % 4], (.36, .012, .42), T(0, .1), .02); R_.b(c, (.24, .014, h), T(0, .25 + h / 2), .05, 2, tilt=RY(a)); R_.b(c, (.34, .016, .32), T(math.sin(math.radians(a)) * h * .5, .3 + h), .07, 2, tilt=RY(a)); [R_.b(c, (.065, .016, .34), T(math.sin(math.radians(a)) * h * .5 - .13 + k * .087, .56 + h + (.03 if k in (1, 2) else 0)), .03, 2, tilt=RY(a + (k - 1.5) * 6)) for k in range(4)]
    b.b('gate', (1.8, .06, 2.2), (6, -.01, 1.15), .006); b.b('slab', (2.4, 1.2, .1), (6, -.5, .05), .01); acunit(M, P, 8, 2, H); acunit(M, P, -9, 2, H); P.append(pipe(M, 'galv', [(-9.4, 3.6, H), (-9.4, 3.6, H + 1.6)], .18))
    for q, u in ((f, -12.4), (f, 12.4), (b, 0)): q.b('flood', (.22, .14, .1), (u, -.14, 3.7), .02, 2, tilt=RX(-25))
    x = 7.0; P.append(turned(M, 'galv', [(0, 0), (.06, 0), (.035, 7), (0, 7)], (x, -D / 2 - 3.4, 0), segs=12)); P.append(turned(M, 'gold', [(0, .16), (.08, .08), (0, 0)], (x, -D / 2 - 3.4, 7), segs=12))
    return done(M, P, 'the community centre and laundry', dir=(.55, -1, .4))


def boiler():
    """the boiler house that once heated every home: tall steel windows, coal doors, the round brick stack with iron bands"""
    M, P = new(); r = Rn(8); W, D, H = 11.0, 9.0, 6.6; f, b = Wall(M, P, W, ((0, -D / 2, 0), 0), 1), Wall(M, P, W, ((0, D / 2, 0), 180), 2); L, R_ = Wall(M, P, D - .72, ((-W / 2, 0, 0), -90), 3), Wall(M, P, D - .72, ((W / 2, 0, 0), 90), 4)
    fo = [(-3.7, 1.9, 1.6, 5.4), (3.7, 1.9, 1.6, 5.4), (0, 2.8, .02, 3.6)]; so = [(-2.3, 1.8, 1.6, 5.4), (2.3, 1.8, 1.6, 5.4)]
    for q, O in ((f, fo), (b, so), (L, so), (R_, so)):
        skin(q, 'base', 0, 1.1, O, .4); skin(q, 'buff2', 1.1, H + .6, O, .4); q.b('slab', (q.L + .1, .5, .12), (0, .14, H + .66), .014, 2); [q.b('base', (q.L + .02, .06, .14), (0, -.01, z), 0, uv=1.8) for z in (5.9, 6.3)]
        for u, wd, z0, z1 in O[:2]:
            [q.b('steelw', (.026, .05, z1 - z0), (u - wd / 2 + k * wd / 5, .16, (z0 + z1) / 2), 0) for k in range(6)]; [q.b('steelw', (wd, .05, .026), (u, .16, z0 + k * (z1 - z0) / 9), 0) for k in range(10)]; q.b('black', (wd, .02, z1 - z0), (u, .5, (z0 + z1) / 2), 0); q.b('slab', (wd + .2, .3, .1), (u, .04, z0 - .05), .012)
            for i in range(5):
                for k in range(9): (r.random() < .82) and q.b('ply' if r.random() < .1 else 'glass', (wd / 5 - .03, .008, (z1 - z0) / 9 - .03), (u - wd / 2 + (i + .5) * wd / 5, .17, z0 + (k + .5) * (z1 - z0) / 9), 0)
    [f.b('gate', (1.36, .08, 3.5), (s * .7, .14, 1.77), .01) for s in (-1, 1)]; [f.b('ironk', (1.3, .03, .09), (s * .7, .085, z), .004) for s in (-1, 1) for z in (.5, 1.8, 3.1)]; [f.b('gate', (.09, .03, 3.3), (s * .7 + q, .085, 1.77), .004) for s in (-1, 1) for q in (-.6, 0, .6)]; f.b('slab', (3.3, .3, .3), (0, .02, 3.76), .014, 2)
    f.b('white', (.5, .012, .34), (1.9, -.01, 1.75), .004); f.put(letters('NO ENTRY', .075, M['mu_red'], (1.9, -.02, 1.8), depth=.002, bevel=0)); flatroof(M, P, W, D, H, .6, 9)
    x, y, T = 3.0, D / 2 + 2.1, 23.0; ra = lambda z: 1.35 - .5 * z / T; P.append(turned(M, 'base', [(0, 0), (1.7, 0), (1.7, 2.6), (1.5, 2.8), (0, 2.8)], (x, y, 0), segs=8)); st = turned(M, 'buff', [(ra(z), z) for z in [2.8 + i * 1.0 for i in range(20)]] + [(ra(22.2) + .14, 22.0), (ra(22) + .2, 22.4), (ra(22) + .2, 22.9), (ra(23) - .1, 23), (ra(23) - .14, 21.5)], (x, y, 0), segs=36); C.box_uv(st, 1.8) if hasattr(C, 'box_uv') else None; P.append(st)
    [P.append(turned(M, 'ironk', [(ra(z) + .012, -.05), (ra(z) + .03, -.05), (ra(z) + .03, .05), (ra(z) + .012, .05)], (x, y, z), segs=36)) for z in [4 + i * 2.3 for i in range(8)]]; P.append(pipe(M, 'galv', [(x, y - 1.2, 4.6), (x, D / 2 - .2, 4.6)], .42))
    for k in range(int(18 / .34)): z = 3 + k * .34; box(M, 'ironk', (.4, .025, .025), (x + 0, y + ra(z) + .16, z), 0)
    [iron(M, P, [(x + s * .2, y + ra(3) + .16, 3), (x + s * .2, y + ra(21) + .16, 21)], .016) for s in (-1, 1)]
    return done(M, P, 'the old boiler house and its stack', dir=(.6, -1, .35), zoom=.9)


def sign():
    M, P = new(); box(M, 'base', (4.4, .5, .5), (0, 0, .25), .004, uv=1.8); box(M, 'buff', (4.0, .42, 1.3), (0, 0, 1.15), .004, uv=1.8); box(M, 'slab', (4.3, .5, .1), (0, 0, 1.85), .014)
    for s in (-1, 1): box(M, 'buff2', (.6, .56, 2.1), (s * 2.1, 0, 1.05), .004, uv=1.8); box(M, 'slab', (.74, .7, .12), (s * 2.1, 0, 2.16), .016)
    box(M, 'gate', (3.3, .04, .95), (0, -.225, 1.2), .01); P += [letters('LINWOOD', .36, M['white'], (0, -.25, 1.36), depth=.02), letters('C O U R T S', .19, M['mu_gold'], (0, -.25, .98), depth=.012)]
    [flower(M, P, -1.9 + k * .42, -.62, 0, .24, k, ('mu_gold', 'fr_r')) for k in range(10)]; box(M, 'soil', (4.6, .8, .06), (0, -.62, .03), .01); [iron(M, P, [(s * 1.2, -1.15, 0), (s * 1.2, -1.15, .18)], .03) or box(M, 'flood', (.24, .1, .12), (s * 1.2, -1.12, .22), .02, rot=RX(40)) for s in ()]
    return done(M, P, 'the sign at the gate', dir=(.4, -1, .35))


def mail():
    """the bank of steel mailboxes and its concrete pad"""
    M, P = new(); box(M, 'slab', (3.6, 1.3, .1), (0, 0, .05), .012)
    for k in range(4):
        x = -1.3 + k * .87; box(M, 'mailb', (.78, .5, 1.15), (x, 0, .98), .02); box(M, 'mailb', (.2, .2, .4), (x, 0, .25), .01); box(M, 'mailb', (.84, .6, .05), (x, -.02, 1.58), .012)
        for i in range(2):
            for j in range(6): box(M, 'galv', (.35, .012, .158), (x - .185 + i * .37, -.255, .52 + j * .172), .006); box(M, 'ink', (.03, .008, .03), (x - .06 + i * .37, -.265, .52 + j * .172), .004); box(M, 'white', (.07, .004, .035), (x - .28 + i * .37, -.263, .56 + j * .172), 0)
    return done(M, P, 'mailboxes', dir=(.5, -1, .4))


def line_(seed):
    """washing lines between two steel T posts"""
    def go():
        M, P = new(); r = Rn(seed); S = 7.0
        for s in (-1, 1): iron(M, P, [(s * S / 2, 0, 0), (s * S / 2, 0, 2.15)], .045, 'galv'); iron(M, P, [(s * S / 2, -.75, 2.1), (s * S / 2, .75, 2.1)], .035, 'galv'); [iron(M, P, [(s * S / 2, q * .55, 2.1), (s * S / 2, 0, 1.65)], .018, 'galv') for q in (-1, 1)]
        for n, y in enumerate((-.65, -.22, .22, .65)):
            sag = lambda x: 2.08 - .11 * (1 - (2 * x / S) ** 2); P.append(C.tube('ln', [(x, y, sag(x)) for x in [-S / 2 + i * S / 8 for i in range(9)]], radius=.004, mat=M['white'], res=2, bevel_res=0))
            if n == seed % 4: continue
            x = -S / 2 + .4
            while x < S / 2 - 1.2:
                kind = r.randrange(4); w_, h = ((1.35, 1.1), (.5, .62), (.42, .95), (.7, .85))[kind]; m = M[r.choice(('white', 'white', 'curt_a', 'curt_b', 'mu_teal', 'lace', 'mu_gold', 'milk'))]
                o = C.loft('cl', [[(x + w_ * i / 14, y + .03 * z * math.sin(i * 1.3 + n + x) + .02 * z, sag(x + w_ * i / 14) - z * h) for i in range(15)] for z in (0, .25, .5, .75, 1)], m, closed=False); C.solidify(o, .006); P.append(o); [box(M, 'pine', (.012, .02, .06), (x + q * w_, y, sag(x + q * w_)), 0) for q in (.06, .94)]
                x += w_ + r.uniform(.08, .7)
        return done(M, P, 'washing lines', dir=(.5, -1, .4))
    return go


def bins():
    """where the big bins stand: three brick sides, steel gates one of them open, two of them, an old sofa put out beside"""
    M, P = new(); W, D, H = 5.6, 2.9, 1.9; box(M, 'slab', (W + .6, D + 1.4, .1), (0, -.5, .05), .01)
    for sz, lo in (((W, .24, H), (0, D / 2, H / 2)), ((.24, D - .17, H), (-W / 2 + .0, -.085 - .16, H / 2)), ((.24, D - .17, H), (W / 2, -.085 - .16, H / 2))): box(M, 'base', sz, lo, .004, uv=1.8); box(M, 'slab', (sz[0] + .08, sz[1] + .08, .08), (lo[0], lo[1], H + .04), .012)
    for s, a in ((-1, 78), (1, -8)):
        T = Matrix.Translation((s * (W / 2 - .1), -D / 2, 0)) @ RZ(-s * a * (1 if s < 0 else -1)); d = -s; [ST.add('gate', (.05, .05, 1.7), (0, 0, 0), .004, T @ Matrix.Translation((d * q, 0, .98))) for q in (.05, 1.3, 2.55)]; [ST.add('gate', (2.55, .05, .05), (0, 0, 0), .004, T @ Matrix.Translation((d * 1.3, 0, z))) for z in (.16, 1.0, 1.8)]; ST.add('gate', (2.5, .012, 1.6), (0, 0, 0), 0, T @ Matrix.Translation((d * 1.3, .02, .98)))
    for x, m in ((-1.35, 'cs_a'), (1.3, 'cs_b')):
        sec = [(-.7, .22), (.58, .22), (.74, 1.2), (-.7, 1.4)]; P.append(at(C.loft('db', [[(q, y, z) for y, z in sec] for q in (-1.0, 1.0)], M[m], cap_start=True, cap_end=True, smooth=False), (x, .35, .1))); [box(M, m, (.06, 1.36, .09), (x + q, .3, .9), .008) for q in (-1.02, 1.02)]; [box(M, 'cs_k', (.96, 1.5, .05), (x + q * .5, .38, 1.42), .01) for q in (-1, 1)]; [box(M, 'ironk', (.1, .1, .12), (x + a * .85, .35 + c * .5, .16), .02) for a in (-1, 1) for c in (-1, 1)]
    r = Rn(3); [P.append(at(C.softbox('bg', (.55, .46, .42), radius=.19, step=.09, mat=M['black']), (.1 + r.uniform(-.3, .3), -.9 - k * .32, .3), RZ(r.uniform(0, 90)))) for k in range(3)]
    return done(M, P, 'the bins', dir=(.4, -1, .6))


# ---- the strip mall: five shops under one roof, a covered walk on posts, their signs, a tall sign on the road
SHOPS = [('BEAUTY & BRAIDS', 'sg_r', 7.0), ('PENNY & PINCH', 'sg_y', 11.0), ('CHECKS & CASH', 'sg_b', 6.0), ("LOU'S WINGS", 'sg_r', 7.0), ('WASH-O-MAT', 'sg_b', 9.0)]


def strip():
    M, P = new(); W = sum(s[2] for s in SHOPS); D, H, par = 14.0, 4.6, 1.5; f, b = Wall(M, P, W, ((0, -D / 2, 0), 0), 70), Wall(M, P, W, ((0, D / 2, 0), 180), 71); L, R_ = Wall(M, P, D - .72, ((-W / 2, 0, 0), -90), 72), Wall(M, P, D - .72, ((W / 2, 0, 0), 90), 73)
    ops, x = [], -W / 2; at_ = []
    for k, (n, m, wd) in enumerate(SHOPS): c = x + wd / 2; dx = c + (wd / 2 - 1.3) * (1 if k % 2 else -1); g0, g1 = (x + .35, dx - .75) if k % 2 else (dx + .75, x + wd - .35); ops += [((g0 + g1) / 2, g1 - g0, .55, 3.0), (dx, 1.2, .02, 3.0)]; at_.append((c, dx, g0, g1, x, wd)); x += wd
    skin(f, 'stucco2', 0, .55, ops, .34); skin(f, 'stucco', .55, H + par, ops, .34); [(skin(q, 'stucco2', 0, 1.0, [], .34), skin(q, 'stucco', 1.0, H + (par if q is not b else .3), [], .34)) for q in (b, L, R_)]
    for k, ((c, dx, g0, g1, x0, wd), (n, m, _)) in enumerate(zip(at_, SHOPS)):
        shopwall(f, g0, g1, .55, 3.0, 'sashd' if k % 2 else 'steelw', max(2, round((g1 - g0) / 1.6)), base='stucco2', bars=k == 2); shopdoor(f, dx, 1.2, 2.95, 'sashd' if k % 2 else 'steelw', .35)
        up = .55 if k == 1 else 0; f.b('stucco' if k != 1 else 'stucco2', (wd - .1, .5, 2.0 + up), (c, -.2, H + .55 + up / 2), .012, 2); f.b('slab', (wd + .02, .66, .12), (c, -.2, H + 1.6 + up), .014, 2)
        s = min(.62, (wd - 1.2) / len(n) * 1.25); signbox(f, c, H + .6 + up / 2, wd - .8, 1.05, [(n, s, 0, 0, 'white' if m != 'sg_y' else 'ink')], m, out=.62); neon(f, 'OPEN', (g0 + g1) / 2 + (g1 - g0) * .3, .2, 2.62, .2, 'openr' if k % 2 else 'openb')
        r = Rn(k + 80)
        for i in range(max(1, int((g1 - g0) / 1.7))): u = g0 + .8 + i * 1.65; f.b(('mu_red', 'mu_gold', 'white', 'mu_teal')[(i + k) % 4], (.9, .006, .6), (u, .145, 1.15 + (i % 2) * .15), .002); [f.b('ink' if (i + k) % 4 in (1, 2) else 'white', (.66 - j * .12, .004, .07), (u, .14, 1.32 + (i % 2) * .15 - j * .15), 0) for j in range(3)]
        shelves(f, g0 + .3, g1 - .3, 1.9, .5, 60 + k)
        f.b('slab', (.05, 3.4, .3), (x0, -1.7, 3.2), 0) if k else None
    # the covered walk
    f.b('stucco', (W, 3.0, .34), (0, -1.55, 3.42), .012, 2); f.b('stucco2', (W + .06, .12, .5), (0, -3.05, 3.42), .012, 2); f.b('white', (W - .1, 2.8, .02), (0, -1.55, 3.24), 0); [f.b('flood', (1.2, .22, .03), (-W / 2 + 2 + k * (W - 4) / 9, -1.5, 3.225), .006) for k in range(10)]
    [f.b('stucco2', (.5, .5, .7), (-W / 2 + .3 + k * (W - .6) / 8, -2.75, .35), .012, 2) or f.b('stucco', (.36, .36, 2.6), (-W / 2 + .3 + k * (W - .6) / 8, -2.75, 1.95), .012, 2) for k in range(9)]; f.b('slab', (W + .4, 3.6, .16), (0, -1.65, .08), .014)
    [q.b('slab', (q.L + .08, .46, .1), (0, .14, H + (par if q is not b else .3) + .05), .012, 2) for q in (b, L, R_)]; box(M, 'gravelr', (W - .5, D - .5, .06), (0, 0, H), 0); [acunit(M, P, -W / 2 + 4 + k * 8, 2.0, H) for k in range(5)]; [P.append(turned(M, 'galv', [(0, 1.1), (.3, 1.0), (.3, .8), (.18, .76), (.18, 0), (0, 0)], (at_[k][0], 4.4, H), segs=14)) for k in (3, 4)]
    for k, (c, *_q) in enumerate(at_): b.b('d_black', (1.05, .06, 2.2), (-c, -.01, 1.12), .006); b.b('porchl', (.2, .12, .1), (-c, -.08, 2.6), .01); b.b('galv', (.34, .2, .6), (-c + 1.4, -.08, 1.6), .02, 2); b.put(pipe(M, 'galv', [(-c + 1.4, -.05, 1.9), (-c + 1.4, -.05, H)], .024)); b.b('ironk', (.5, .3, .3), (-c - 1.5, -.12, 3.0), .02, 2)
    # outside: a kiddie ride, carts, an ice chest, a gumball bank, a bench
    c = at_[1]; yf = -D / 2; box(M, 'ice', (1.5, .75, 1.7), (c[4] + 9.4, yf - .5, 1.0), .03); P.append(letters('ICE', .4, M['mu_red'], (c[4] + 9.4, yf - .885, 1.3), depth=.004, bevel=0))
    for i in range(4): x, y = c[4] + 2.6 + i * .28, yf - .75; [iron(M, P, [(x + a * .24, y - .35, .2), (x + a * .27, y + .45, .28), (x + a * .27, y + .5, 1.0)], .01, 'steel') for a in (-1, 1)]; [iron(M, P, [(x - .26, y + q, z), (x + .26, y + q, z)], .006, 'steel') for q, z in ((-.35, .5), (-.35, .85), (.45, .5), (.45, .9), (.5, 1.0))]; [iron(M, P, [(x + a * .25, y - .35, z), (x + a * .27, y + .45, z + .05)], .006, 'steel') for a in (-1, 1) for z in (.35, .5, .65, .85)]
    [box(M, ('mu_red', 'mu_gold', 'mu_teal')[k], (.3, .3, .4), (at_[4][4] + 6.6 + k * .36, yf - .3, 1.0), .02) or box(M, 'steel', (.06, .06, .7), (at_[4][4] + 6.6 + k * .36, yf - .3, .5), .01) for k in range(3)]
    return done(M, P, 'the strip mall', dir=(.4, -1, .4))


def pylon():
    """the tall sign on the boulevard: every shop's name on its own lit panel"""
    M, P = new(); [box(M, 'stucco2', (.5, .5, 7.6), (s * 1.5, 0, 3.8), .012) for s in (-1, 1)]; box(M, 'stucco', (4.4, 1.2, .8), (0, 0, .4), .014); box(M, 'sashd', (4.2, .56, 1.1), (0, 0, 8.0), .02); [P.append(at(letters('LINWOOD PLAZA', .4, M['mu_gold'], (0, 0, 0), depth=.02), (0, s * .29, 8.0), RZ(0 if s < 0 else 180))) for s in (-1, 1)]
    for k, (n, m, _) in enumerate(SHOPS):
        z = 7.0 - k * .84; box(M, 'sashd', (3.7, .46, .8), (0, 0, z), .012)
        for s in (-1, 1): box(M, m, (3.5, .02, .68), (0, s * .235, z), .003); P.append(at(letters(n, min(.4, 3.0 / len(n) * 1.2), M['white' if m != 'sg_y' else 'ink'], (0, 0, 0), depth=.003, bevel=0), (0, s * .25, z), RZ(0 if s < 0 else 180)))
    [flower(M, P, -1.8 + k * .45, -.85, 0, .25, k, ('leaf', 'mu_gold')) for k in range(9)]
    return done(M, P, "the plaza's sign", dir=(.4, -1, .2))


BUILD = dict(hc_row_a=row(1), hc_row_b=row(2), hc_row_c=row(3, 3, 'buff2'), hc_block=block, hc_center=center, hc_boiler=boiler, hc_sign=sign, hc_mail=mail, hc_line_a=line_(1), hc_line_b=line_(2), hc_bins=bins, hc_strip=strip, hc_pylon=pylon)
if __name__ == '__main__':
    C.run(BUILD)
