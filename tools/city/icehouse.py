"""The Ice House, the baths on Press Row (src/pressPlan.js BATHS places it; inside: src/spaIn.js, tools/interiors/spa_in.py).
    .tools/blender.sh -b -t 6 --python tools/city/icehouse.py -- pr_icehouse
Fronts face -Y (the game's +Z), origin = the middle of the building on the ground. Looked up first (2026-12-27, links in PROGRESS.md): a soda factory turned bathhouse in Brooklyn and old ice plants: one tall
engine room under a long roof light, a lower wing where the blocks were stored, few windows and those arched, corbelled brick at the top, a boiler chimney with bands of iron, the firm's name painted on the side,
the loading door kept as the way in. Our own: the firm, its name, a bronze bather's hand holding a drop over the door.
"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lofts as L_
from lofts import K, E, F, C, ST, Wall, box, at, flat, glow, pipe, turned, RX, RY, RZ, TAU, done, new, iron, letters, acunit, skin, goose, Rn, arched, panes, PT, bar

F.Lazy.MAKE.update({'ih_brick': L_.BR('ih_brick', (.33, .16, .105), .9), 'ih_dark': L_.BR('ih_brick_dark', (.20, .105, .075), .85), 'trv': lambda: C.pbr('ih_travertine', asset='Travertine009', tint=(.60, .53, .43), mix=.8, rough=.75, normal=.7), 'brz': lambda: C.pbr('ih_bronze', asset='Metal032', tint=(.23, .15, .075), mix=.88, rough=.42, metal=.8, normal=.4),
    'ced': lambda: C.pbr('ih_cedar', asset='Wood051', tint=(.33, .165, .075), mix=.86, rough=.65, normal=.7), 'warm': lambda: glow('lat_window_bath', (.62, .42, .22), (1, .66, .32), .75), 'mist': lambda: glow('lat_window_mist', (.34, .46, .44), (.62, .95, .86), .4), 'verd': lambda: C.pbr('ih_copper', asset='Metal032', tint=(.23, .40, .33), mix=.9, rough=.6, metal=.3, normal=.5)})


def bond(w, bk, z0, z1, n):
    """a corbelled top: brick stepping out course by course, a row of dentils, a stone coping"""
    [w.b(bk, (w.L + .06 + k * .09, .14 + k * .08, .15), (0, -.03 - k * .04, z0 + k * .15), .004, uv=1.8) for k in range(4)]
    for k in range(int(w.L / .62)): w.b(bk, (.26, .24, .42), (-w.L / 2 + .31 + k * .62, -.09, z0 - .30), .006, uv=1.8)
    w.b('trv', (w.L + .34, .60, .15), (0, .04, z1 + .05), .018, 2)


def bigarch(w, u, wd, z0, zs, m='brz', lit='mist', fan=True):
    """a tall round-headed window of steel panes: two rings of dark brick, a stone key and sill, a fan of bars in its head"""
    a = wd / 2; n = 26
    for s in (-1, 1): w.b(m, (.09, .10, zs - z0), (u + s * (a - .045), .20, (z0 + zs) / 2), .004)
    nx, nz = max(3, round(wd / .5)), max(3, round((zs - z0) / .56))
    [w.b(m, (.028 if k % 2 else .055, .055, zs - z0), (u - a + k * wd / nx, .21, (z0 + zs) / 2), 0) for k in range(1, nx)]; [w.b(m, (wd, .055, .028), (u, .21, z0 + k * (zs - z0) / nz), 0) for k in range(1, nz)]; w.b(m, (wd, .10, .09), (u, .20, zs), .004); w.b(m, (wd, .10, .09), (u, .20, z0 + .045), .004)
    for r_ in (a - .045, a * .55): w.put(C.tube('fr', [(u + r_ * math.cos(math.pi * k / n), .20, zs + r_ * math.sin(math.pi * k / n)) for k in range(n + 1)], radius=.035, mat=w.M[m], res=1, bevel_res=1))
    [w.put(pipe(w.M, m, [(u + .1 * math.cos(t), .21, zs + .1 * math.sin(t)), (u + (a - .05) * math.cos(t), .21, zs + (a - .05) * math.sin(t))], .014)) for t in [math.pi * k / 8 for k in range(1, 8)]]
    head = lambda y, q: C.loft('hd', [[(u + q * a * math.cos(math.pi * k / n), y, zs + q * a * math.sin(math.pi * k / n)) for k in range(n + 1)] for q in (0.001, 1.0)], None, closed=False, smooth=False, uv=.6)
    for y, mm in ((.235, 'clear'), (.62, lit)):
        o = head(y, 1); o.data.materials.clear(); o.data.materials.append(w.M[mm]); w.put(o); w.b(mm, (wd, .008, zs - z0), (u, y, (z0 + zs) / 2), 0)
    for ring, r_, d in ((0, a + .17, .10), (1, a + .46, .15)):
        m_ = round(math.pi * r_ / .098)
        for k in range(m_ + 1): t = math.pi * k / m_; w.b('ih_dark' if (k + ring) % 2 else 'ih_brick', (.27, .10 + d * .4, .083), (u + r_ * math.cos(t), .015 - d * .4, zs + r_ * math.sin(t)), .004, tilt=RY(-math.degrees(t)))
    for s in (-1, 1): w.b('ih_dark', (.27, .14, zs - z0), (u + s * (a + .16), -.02, (z0 + zs) / 2), .006, uv=1.8)
    w.b('trv', (.34, .26, .62), (u, -.08, zs + a + .30), .02, 2); w.b('trv', (wd + .7, .42, .17), (u, -.06, z0 - .08), .02, 2)


def cut(w, bk, z0, z1, wins, sq, t=.42):
    """the wall with round-headed holes: square openings up to the spring, the head's corners filled with brick"""
    ops = [(u, wd, a, b + wd / 2) for u, wd, a, b in wins] + sq; skin(w, bk, z0, z1, ops, t); import bpy
    for u, wd, a, zs in wins:
        r_ = wd / 2; n = 20; V, Q = [], []
        for y in (-.003, .40):
            k = len(V)
            for i in range(n + 1): x = -r_ + wd * i / n; V += [(u + x, y, zs + math.sqrt(max(0, r_ * r_ - x * x))), (u + x, y, zs + r_ + .004)]
            Q += [(k + 2 * i, k + 2 * i + 2, k + 2 * i + 3, k + 2 * i + 1)[::1 if y < 0 else -1] for i in range(n)]
        Q += [(2 * i, 2 * i + 2 * (n + 1), 2 * i + 2 * (n + 1) + 2, 2 * i + 2) for i in range(n)]
        me = bpy.data.meshes.new('sp'); me.from_pydata(V, [], Q); me.update(); q = bpy.data.objects.new('sp', me); bpy.context.collection.objects.link(q); me.materials.append(w.M[bk]); C.uv_box(q, 1.8); w.put(q)
        w.b('cream', (wd + .3, .02, .02), (u, .6, a), 0)


def icehouse():
    """the old ice works: a tall engine room with round-headed windows and a glass roof, a low wing beside it with the way in under a bronze canopy, a banded chimney"""
    M, P = new(); r = Rn(41); W, D = 30.0, 24.0; TW, TH, LH = 19.4, 9.6, 5.6; xt = -W / 2 + TW / 2; y0 = -D / 2; LW = W - TW; xl = W / 2 - LW / 2
    # the tall room: x -15..4.4, the low wing: 4.4..15 set back .9 at the front. (the door is at x 1.6: under the tall room's gable, where the wagons were loaded)
    f = Wall(M, P, TW, ((xt, y0, 0), 0), 1); b = Wall(M, P, W, ((0, D / 2, 0), 180), 2); L = Wall(M, P, D - .72, ((-W / 2, 0, 0), -90), 3); R_ = Wall(M, P, D - 1.62, ((W / 2, .45, 0), 90), 4); g = Wall(M, P, LW, ((xl, y0 + .9, 0), 0), 5); up = Wall(M, P, D - .72, ((-W / 2 + TW, 0, 0), 90), 6)
    du = 1.6 - xt; wins = [(-7.2, 2.7, 1.5, 5.9), (-2.7, 2.7, 1.5, 5.9)]; door_ = (du, 4.2, .02, 4.3)
    cut(f, 'ih_brick', 0, TH, wins, [door_]); [bigarch(f, *q) for q in wins]; bond(f, 'ih_dark', TH - .5, TH + .15, 0)
    [f.b('ih_brick', (.8, .24, TH - 1.0), (x, -.10, (TH - 1.0) / 2), .006, uv=1.8) for x in (-TW / 2 + .4, -4.95, -.45, TW / 2 - .4)]; f.b('ih_dark', (TW + .1, .16, 1.1), (0, -.04, .55), .008, uv=1.8) if False else [f.b('trv', (x1 - x0, .26, .95), ((x0 + x1) / 2, -.07, .475), .014, 2) for x0, x1 in ((-TW / 2 - .08, du - 2.1), (du + 2.1, TW / 2 + .08))]
    # the way in: the wagon door kept, a deep cedar-lined recess, glass doors, a bronze canopy on chains, two lamps, the hand and the drop
    for s in (-1, 1): f.b('trv', (.42, .52, 4.3), (du + s * 2.12, -.04, 2.15), .02, 2); [f.b('ced', (.03, .128, 4.2), (du + s * 1.88, .10 + k * .14, 2.1), .003) for k in range(12)]
    f.b('trv', (5.0, .56, .52), (du, -.06, 4.54), .02, 2); [f.b('ced', (3.7, .128, .03), (du, .10 + k * .14, 4.2), .003) for k in range(12)]; f.b('trv', (3.8, 2.6, .05), (du, .6, .03), .006); f.b('warm', (3.5, .02, .03), (du, .2, 4.16), 0)
    f.b('warm', (3.7, .02, 4.1), (du, 3.2, 2.1), 0); f.b('ced', (3.7, 1.4, .02), (du, 2.5, .07), 0); f.b('trv', (2.3, .5, 1.05), (du - .4, 2.75, .55), .02, 2)
    for x in (-1.36, -.0, 1.36): pass
    for x, w_ in ((-1.38, .9), (-.47, .9), (.47, .9), (1.38, .9)):
        [f.b('brz', (.055, .07, 3.0), (du + x + s * (w_ / 2 - .028), 1.75, 1.55), .006) for s in (-1, 1)]; [f.b('brz', (w_, .07, .07 if z > 1 else .22), (du + x, 1.75, z), .006) for z in (.16, 3.05)]; f.b('clear', (w_ - .1, .01, 2.8), (du + x, 1.75, 1.6), 0)
    [f.b('ced', (.05, .05, .9), (du + s * .09, 1.67, 1.35), .012, 2) for s in (-1, 1)]; f.b('brz', (3.7, .09, .10), (du, 1.75, 3.12), .008); f.b('clear', (3.6, .01, .95), (du, 1.75, 3.64), 0); [f.b('brz', (.04, .06, .95), (du + x, 1.75, 3.64), 0) for x in (-.92, 0, .92)]
    f.b('verd', (5.6, 1.7, .07), (du, -.95, 4.98), .012); [f.b('brz', (5.7, .06, .22), (du, y, 4.97), .01) for y in (-1.8,)]; [f.b('brz', (.06, 1.7, .22), (du + s * 2.82, -.95, 4.97), .01) for s in (-1, 1)]; [f.put(pipe(M, 'brz', [(du + s * 2.5, -1.7, 5.05), (du + s * 2.5, -.1, 6.5)], .018)) for s in (-1, 1)]; f.b('warm', (4.6, .06, .012), (du, -.9, 4.935), 0); [f.b('ced', (.12, 1.55, .04), (du - 2.6 + k * .2, -.93, 4.92), .004) for k in range(27)]
    f.put(letters('THE ICE HOUSE', .52, M['brz'], (du, -1.86, 5.30), depth=.06, bevel=.008, spacing=1.08)); f.put(letters('B A T H S', .20, M['brz'], (du, -.10, 6.0), depth=.03, bevel=.004))
    for s in (-1, 1): x = du + s * 2.75; f.put(pipe(M, 'brz', [(x, -.05, 3.1), (x, -.34, 3.15), (x, -.38, 3.0)], .018)); f.put(turned(M, 'brz', [(0, .02), (.10, 0), (.12, -.04), (.02, -.05)], (x, -.38, 3.02), segs=20)); f.put(turned(M, 'warm', [(.10, -.045), (.115, -.12), (.115, -.42), (.09, -.47), (0, -.48)], (x, -.38, 3.02), segs=20)); f.put(turned(M, 'brz', [(.12, -.44), (.125, -.47), (.05, -.53), (0, -.54)], (x, -.38, 3.02), segs=20))
    # the drop over the door: a bronze ring with a hanging drop of glass
    f.put(at(C.tube('rg', [(.52 * math.cos(TAU * k / 40), .52 * math.sin(TAU * k / 40), 0) for k in range(40)], radius=.04, mat=M['brz'], res=1, bevel_res=2, closed=True), (du, -.10, 7.35), RX(90))); f.put(turned(M, 'mist', [(0, -.26), (.12, -.20), (.17, -.08), (.15, .04), (.07, .18), (.015, .32), (0, .33)], (du, -.12, 7.33), segs=24))
    # the low wing: a row of slot windows behind cedar fins, warm light between them, planters under
    skin(g, 'ih_dark', 0, LH, [(0, 8.0, .7, 3.7)], .42); g.b('warm', (8.6, .02, 3.1), (0, .95, 2.2), 0); g.b('clear', (8.0, .01, 3.0), (0, .28, 2.2), 0); [g.b('brz', (.05, .08, 3.0), (-4 + k * 2.0, .26, 2.2), .004) for k in range(5)]; [g.b('ced', (.075, .26, 3.0), (-3.93 + k * .262, .06, 2.2), .008) for k in range(31)]; [g.b('trv', (8.5, .46, .16), (0, -.02, z), .016, 2) for z in (.62, 3.78)]
    bond(g, 'ih_brick', LH - .5, LH + .15, 0); goose(g, 0, 8.4, LH - .95, 4)
    for x in (-3.0, 0, 3.0): g.b('trv', (2.5, .62, .56), (x, -.62, .28), .02, 2); [L_.fern(M, None, g, x + q, -.62, .50, int(k)) for k, q in enumerate((-.85, -.3, .3, .85))]
    # the sides and the back: tall windows down the long side of the hall, the firm's name, doors for the coal
    lw = [(q, 2.4, 1.9, 6.1) for q in (-7.4, -3.6)]; cut(L, 'ih_brick', 0, TH, lw, []); [bigarch(L, *q) for q in lw]; bond(L, 'ih_dark', TH - .5, TH + .15, 0); [L.b('ih_brick', (.8, .22, TH - 1.0), (x, -.09, (TH - 1.0) / 2), .006, uv=1.8) for x in (-11.2, -5.5, -1.4, 11.2)]; L_.ghostsign(L, 5.0, 2.0, [('EMPIRE', 1.05), ('ICE COMPANY', .82), ('PURE  ·  CLEAR  ·  DAILY', .44)], bk='ih_brick', m='pnv', W=9.4, H=4.6, seed=9)
    ro = [(-6.6, 1.5, 1.0, 3.8), (-2.6, 1.5, 1.0, 3.8), (3.6, 1.2, .02, 2.4), (7.4, 1.5, 1.6, 3.6)]; skin(R_, 'ih_dark', 0, LH, ro, .42); [(panes(R_, o, r, m='brz', px=.5, pz=.6, lit=1, hop=False), R_.b('trv', (o[1] + .4, .34, .16), (o[0], -.03, o[2] - .08), .014, 2), R_.b('trv', (o[1] + .4, .2, .26), (o[0], -.02, o[3] + .13), .014, 2)) for o in ro if o[2] > .5]; R_.b('d_black', (1.2, .06, 2.4), (3.6, .14, 1.2), .006); bond(R_, 'ih_brick', LH - .5, LH + .15, 0)
    # (the back wall steps down over the low wing)
    bt = Wall(M, P, TW, ((xt, D / 2, 0), 180), 7); bl = Wall(M, P, LW, ((xl, D / 2, 0), 180), 8); bw = [(4.0, 2.4, 1.9, 6.1), (0, 2.4, 1.9, 6.1)]; cut(bt, 'ih_brick', 0, TH, bw, [(-6.4, 2.6, .02, 3.0)]); [bigarch(bt, *q, lit='warm') for q in bw]; bond(bt, 'ih_dark', TH - .5, TH + .15, 0); [bt.b('zinc', (2.5, .05, .145), (-6.4, .18, 2.92 - (k + .5) * .16), .018) for k in range(18)]
    skin(bl, 'ih_dark', 0, LH, [(1.8, 1.2, .02, 2.4)], .42); bl.b('d_black', (1.2, .06, 2.4), (1.8, .14, 1.2), .006); bond(bl, 'ih_brick', LH - .5, LH + .15, 0); [bl.put(pipe(M, 'zinc', [(x, -.12, .1), (x, -.12, 4.9)], .06)) for x in (-4.6, 4.6)]; bl.b('zinc', (1.6, .7, 1.2), (-2.2, -.42, 1.0), .02)
    skin(up, 'ih_brick', LH - .2, TH, [], .3); bond(up, 'ih_dark', TH - .5, TH + .15, 0)
    # the roofs: gravel, the long glass roof light over the hot pool, vents that steam, machines, the chimney
    box(M, 'gravelr', (TW - .6, D - .6, .06), (xt, 0, TH - .25), 0); box(M, 'gravelr', (LW - .5, D - 1.4, .06), (xl, .4, LH - .2), 0)
    cx, cy = -8.6, .2; w0, d0 = 9.0, 4.6; zb = TH - .2; box(M, 'verd', (w0 + .5, d0 + .5, .7), (cx, cy, zb + .3), .02)
    for s in (-1, 1):
        sl = math.hypot(d0 / 2, 1.5); ang = math.degrees(math.atan2(1.5, d0 / 2)); mid = (cx, cy + s * d0 / 4, zb + .65 + .75)
        P.append(at(K.rbox('gl', (w0, sl, .02), mat=M['mist'], bev=0) if hasattr(K, 'rbox') else C.rbox('gl', (w0, sl, .02), mat=M['mist'], bev=0), mid, RX(-s * ang))); [P.append(at(C.rbox('rb', (.06, sl + .06, .08), mat=M['verd'], bev=.004), (cx - w0 / 2 + k * w0 / 12, mid[1], mid[2] + .02), RX(-s * ang))) for k in range(13)]
    for s in (-1, 1): P.append(C.loft('ge', [[(cx + s * w0 / 2 + e, cy - d0 / 2, zb + .65), (cx + s * w0 / 2 + e, cy + d0 / 2, zb + .65), (cx + s * w0 / 2 + e, cy, zb + 2.15)] for e in (-.03, .03)], M['verd'], closed=True, cap_start=True, cap_end=True, smooth=False, uv=.6))
    box(M, 'verd', (w0 + .2, .26, .12), (cx, cy, zb + 2.2), .02)
    for x, y in ((.6, 5.5), (2.4, 5.5), (1.5, -6)): P += [turned(M, 'zinc', [(0, 0), (.30, 0), (.30, .9), (.44, .95), (.44, 1.25), (0, 1.45)], (x, y, zb), segs=24)]
    [acunit(M, P, x, y, z) for x, y, z in ((8.0, 6.5, LH - .2), (10.6, 6.5, LH - .2), (.6, 8.8, zb))]
    hx, hy = 2.6, 1.6; zt = TH + 9.0; P.append(turned(M, 'ih_brick', [(1.25, TH - .4), (1.25, TH + .9), (1.12, TH + 1.0), (.86, zt - 1.2), (.98, zt - 1.05), (1.02, zt - .55), (1.10, zt - .45), (1.10, zt - .1), (.92, zt), (.66, zt), (.66, zt - .6), (0, zt - .6)], (hx, hy, 0), segs=36)); [P.append(turned(M, 'irn2' if False else 'blk', [(q + .0, z), (q + .035, z + .01), (q + .035, z + .09), (q, z + .10)], (hx, hy, 0), segs=36)) for z, q in [(TH + 1.6 + k * 1.2, 1.115 - (1.6 + k * 1.2 - 1.0) * .0373) for k in range(6)]]
    P.append(at(letters('I C E', .75, M['pcr'], (0, 0, 0), depth=.02, bevel=0), (hx, hy - 1.07, TH + 4.2))) if False else None
    [iron(M, P, [(hx + 1.06 - .012 * k, hy + s * .2, TH + .9 + k * .0), (hx + .92, hy + s * .2, zt - 1.0)], .016, 'blk') for k in (0,) for s in (-1, 1)]
    # somewhere to sit either side of the door, in the building's own stone and cedar
    for x in (-9.6, 11.0): box(M, 'trv', (4.2, .6, .38), (x, y0 - 1.1 + (.0 if x < 0 else .0), .19), .02, 2); [box(M, 'ced', (4.0, .11, .05), (x, y0 - 1.33 + k * .125, .41), .008) for k in range(5)]
    return done(M, P, 'an old ice works turned baths', dir=(-.5, -1, .3), zoom=1.05)


BUILD = dict(pr_icehouse=icehouse)
if __name__ == '__main__':
    C.run(BUILD)
