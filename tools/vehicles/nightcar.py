"""The car in the cave (2026-12-24): our own, nobody's copy. A long low nose over a wide blade of a splitter, a narrow slit of a canopy pulled down to the tail,
haunches standing up round four fat tyres, two swept fins, one turbine. Satin black over carbon, headlamps no wider than a finger. Front = -Y.
    .tools/blender.sh -b -t 3 --python tools/vehicles/nightcar.py -- bc_car
"""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '..', 'interiors'))
import vehicles as W
import castle_in as I                      # its folders: the cave's pieces live with the interiors
from castle_in import C, at, RX, RY, RZ, TAU, Vector, Matrix
import bpy, bmesh
curve = W.curve
L = 5.55
P = dict(L=L,
    w=curve([(0, .70), (.03, .86), (.10, .97), (.22, 1.0), (.40, .90), (.56, .93), (.74, 1.06), (.88, 1.05), (.97, .92), (1, .80)]),
    zb=curve([(0, .26), (.05, .17), (.15, .145), (.84, .16), (.94, .28), (1, .42)]),
    z1=curve([(0, .40), (.03, .47), (.11, .62), (.20, .70), (.33, .72), (.50, .78), (.66, .88), (.80, .93), (.92, .90), (1, .74)]),
    z2=curve([(0, 0), (.34, 0), (.36, .73), (.44, 1.02), (.52, 1.17), (.60, 1.185), (.72, 1.12), (.86, .99), (.94, .905), (.95, 0), (1, 0)]),
    wr=curve([(0, .5), (.34, .66), (.46, .52), (.60, .47), (.80, .34), (.94, .22), (1, .2)]),
    pillars=[(0, .37), (.535, .55), (.665, 1.0)], glass=(.37, .665), screen_w=.93, screens=[(.352, .505)], doors=[.40, .66], handles=[],
    wheels_y=[-L / 2 + .185 * L, -L / 2 + .80 * L], wheel_r=.375, tyre_w=.34, arch_r=.43)


def mats():
    M = W.mats()
    M['paint'] = C.pbr('nc_satin', asset='Concrete034', tint=(.020, .021, .024), mix=.97, contrast=.4, rough=.36, rough_tex=False, metal=.55, normal=.05, coat=.35, size=512)
    M['armor'] = C.pbr('nc_armour', asset='Metal032', tint=(.034, .036, .041), mix=.92, rough=.5, rough_tex=False, metal=.7, normal=.4, size=512); M['carb'] = C.pbr('nc_carbon', asset='Fabric048', tint=(.022, .023, .026), mix=.96, rough=.3, rough_tex=False, metal=.3, normal=.5, coat=.6, size=512)
    M['rim'] = C.pbr('nc_rim', color=(.045, .047, .052), rough=.3, metal=1., rough_tex=False, normal_tex=False); M['steel'] = C.pbr('nc_steel', asset='Metal032', tint=(.34, .35, .37), rough=.34, rough_tex=False, metal=1., normal=.4, size=512)
    M['head'] = C.pbr('nc_lamp', color=(.9, .95, 1.), rough=.05, emit=(.75, .88, 1.), emit_strength=3., rough_tex=False, normal_tex=False); M['tail'] = C.pbr('nc_tail', color=(.5, .01, .01), rough=.1, emit=(1., .03, .02), emit_strength=2.2, rough_tex=False, normal_tex=False)
    M['heat'] = C.pbr('nc_heat', color=(.30, .16, .10), rough=.4, metal=1., emit=(1., .28, .06), emit_strength=.5, rough_tex=False, normal_tex=False); M['glass'] = C.pbr('glass_car', color=(.010, .012, .016), rough=.035, metal=.55, coat=1., rough_tex=False, normal_tex=False); return M


def slab(M, m, pts, t, ax='Z', bev=.008):
    """a flat plate from its outline, t thick, its edges eased; pts are 3D and lie in a plane"""
    me = bpy.data.meshes.new('sl'); me.from_pydata([tuple(p) for p in pts], [], [tuple(range(len(pts)))]); me.update(); o = C.link(bpy.data.objects.new('sl', me)); me.materials.append(M[m]); C.solidify(o, t, 0); o = C.apply_mods(o); C.bevel(o, bev, 2, 25); C.uv_box(o, .5); return o


def flip(o):
    c = C.dup(o, 'mir'); c.data.transform(Matrix.Diagonal((-1, 1, 1, 1))); c.data.flip_normals(); return c


def both(objs): objs = [C.apply_mods(o) for o in objs]; return objs + [flip(o) for o in objs]


def haunch(M, y, r0, x0, x1, rise, tail, m='paint'):
    """the swell over a wheel: a shell sweeping up from the nose side over the tyre and running out behind"""
    zc, R, n = P['wheel_r'], [], 30
    for i in range(n + 1):
        t = i / n; a = math.pi * (1.06 - 1.12 * t); ext = max(0, t - .55) / .45; yy = y - math.cos(math.pi - a) * (r0 + .02) * -1; yy = y - r0 * math.cos(math.pi * (1 - t) + 0) * -1
        yy = y - r0 * math.cos(math.pi * t) + ext ** 1.7 * tail; zz = zc + r0 * math.sin(math.pi * t) ** .82 * (1 + rise) + (ext ** 1.5) * .10 * (1 - ext); s = math.sin(math.pi * min(1, max(0, t))) ** .5; b = .035 + .085 * s
        # across: in on the body, up over the crown, out and down to the lip round the tyre
        R.append([(x0, yy, zz - .03 * s), (x0 + (x1 - x0) * .22, yy, zz + b * .75), (x0 + (x1 - x0) * .52, yy, zz + b), (x0 + (x1 - x0) * .82, yy, zz + b * .72), (x1, yy, zz + b * .12), (x1 + .006, yy, zz - .02), (x1 - .02, yy, zz - .035), (x0 + (x1 - x0) * .5, yy, zz - .02)])
    o = C.loft('hn', R, M[m], cap_start=True, cap_end=True, smooth=True); C.smooth_by_angle(o, 50); return o


def bc_car():
    M = mats(); ob, _ = W.body('nightcar', P, M, 96); W.glass_faces(ob, P, M)
    for m in ob.data.materials: pass
    gi = [k for k, m in enumerate(ob.data.materials) if m.name.startswith('glass_car')]
    ob = C.boolean(ob, W.cutters_arches(P)); ob = W.shut_lines(ob, P); C.smooth_by_angle(ob, 34); hit = W.hitter(ob); Q = [ob] + W.arch_liners(P, M); yf, yr = P['wheels_y']
    for s in (-1, 1):
        for y, w in ((yf, .90), (yr, .97)): Q.append(W.wheel(P, M, s * (w - .02), y, rim_style=7))
    Q += both([haunch(M, yf, .455, .60, 1.075, .10, .50), haunch(M, yr, .465, .62, 1.155, .20, .42)])
    # the blade under the nose, its end plates, the sills and the diffuser
    Q.append(slab(M, 'carb', [(-1.06, -2.62, .135), (-.62, -2.90, .135), (-.16, -2.965, .135), (.16, -2.965, .135), (.62, -2.90, .135), (1.06, -2.62, .135), (1.09, -2.20, .135), (.8, -2.12, .135), (-.8, -2.12, .135), (-1.09, -2.20, .135)], .024))
    Q += both([slab(M, 'carb', [(1.075, -2.66, .12), (1.075, -2.18, .12), (1.075, -2.20, .30), (1.075, -2.46, .27)], .014), slab(M, 'carb', [(.86, -1.18, .135), (1.05, -1.10, .135), (1.09, .55, .135), (1.12, 1.02, .135), (.86, 1.02, .135)], .03),
               slab(M, 'armor', [(.945, -1.02, .20), (.945, .92, .20), (.99, .74, .34), (.97, -.80, .30)], .03)])
    for k in range(7): x = -.66 + k * .22; Q.append(slab(M, 'carb', [(x, 2.18, .17), (x, 2.90, .19), (x, 2.90, .34), (x, 2.44, .33)], .016, bev=.004))
    Q.append(slab(M, 'carb', [(-.86, 2.1, .20), (.86, 2.1, .20), (.80, 2.82, .37), (-.80, 2.82, .37)], .02))
    # the nose: a deep mouth with blades in it, a keel down the hood, two slits of light under a brow
    Q += [C.rbox('mouth', (1.02, .12, .13), (0, -2.70, .285), M['under'], bev=.03, segs=3)] + [C.rbox('bl', (1.0, .035, .010), (0, -2.765 + .01 * k, .245 + .035 * k), M['armor'], bev=.003) for k in range(3)] + [slab(M, 'armor', [(0, -2.80, .19), (0, -2.72, .40), (0, -2.60, .41), (0, -2.60, .19)], .05)]
    keel = []
    for t in range(17):
        y = -2.62 + t * .115; c, _n = W.on(hit, (0, y, 3), (0, 0, -1), .01, 0.); z = c.z if c else .7; w = .055 + .10 * (t / 16); h = .012 + .030 * math.sin(math.pi * min(1, t / 16 + .08)); keel.append([(-w, y, z - .02), (-w * .55, y, z + h), (0, y, z + h * 1.5), (w * .55, y, z + h), (w, y, z - .02)])
    Q.append(C.loft('keel', keel, M['paint'], cap_start=True, cap_end=True, closed=False, smooth=True))
    lamp = []
    for j, (dz, m, r) in enumerate(((0, 'head', .0125), (.028, 'armor', .017), (-.024, 'armor', .013))):
        pts = []
        for t in range(9):
            x = .34 + t * .058; c, _n = W.on(hit, (x, -5, .455 + .055 * t / 8 + dz), (0, 1, 0), .01, .004)
            if c: pts.append((c.x, c.y - (.012 if m == 'head' else .004), c.z))
        if len(pts) > 2: lamp.append(C.tube('lp', pts, radius=r, mat=M[m], res=4, bevel_res=3))
    Q += both(lamp)
    # vents: louvres in the hood behind each wheel, a gill in the flank, the intake at the shoulder
    for k in range(5):
        y = -1.02 + k * .082; c, _n = W.on(hit, (.44, y, 3), (0, 0, -1), .01, 0.)
        if c: Q += both([slab(M, 'armor', [(.27, y, c.z + .004), (.60, y + .05, c.z - .004), (.60, y + .10, c.z + .014), (.27, y + .055, c.z + .020)], .008, bev=.002)])
    for k in range(4):
        y = -.92 + k * .10; c, _n = W.on(hit, (3, y, .50), (-1, 0, 0), .01, 0.)
        if c: Q += both([slab(M, 'armor', [(c.x - .01, y, .36), (c.x + .022, y + .07, .37), (c.x + .022, y + .14, .60), (c.x - .01, y + .07, .60)], .010, bev=.003)])
    Q += both([C.loft('int', [[(x + dx, y, z + dz) for dx, dz in ((-.075, -.09), (.07, -.07), (.085, .05), (-.05, .085))] for x, y, z in ((.90, .56, .70), (.885, .74, .72), (.80, 1.05, .74))], M['armor'], cap_end=True, smooth=False), C.rbox('dk', (.11, .02, .12), (.905, .575, .70), M['under'], bev=.01)])
    # two fins swept back off the haunches, ribbed, their trailing edge scalloped once
    fin = [(.86, .98, .95), (.90, 1.55, 1.20), (.965, 2.22, 1.50), (1.02, 2.86, 1.72), (1.005, 2.80, 1.44), (.985, 2.66, 1.24), (.965, 2.70, 1.02), (.93, 2.62, .84), (.86, 1.8, .84)]
    Q += both([slab(M, 'paint', fin, .034, bev=.012)] + [C.tube('rb', [(.86 + .02 * k + .018, 1.35 + .28 * k, .95), (.90 + .028 * k + .012, 1.62 + .33 * k, 1.13 + .125 * k)], radius=.011, mat=M['armor'], res=3, bevel_res=2) for k in range(4)])
    # the spine behind the canopy and the turbine it runs into
    sp = []
    for t in range(12): y = .55 + t * .165; u = (y + L / 2) / L; z = max(P['z1'](u), P['z2'](u)); w = .085 - .003 * t; sp.append([(-w, y, z - .03), (-w * .5, y, z + .045), (0, y, z + .075), (w * .5, y, z + .045), (w, y, z - .03)])
    Q.append(C.loft('sp', sp, M['armor'], cap_start=True, cap_end=True, closed=False, smooth=True))
    T = lambda pr, m, s=40: at(C.lathe('tb', pr, segs=s, mat=M[m]), (0, 2.52, .63), RX(-90))
    Q += [T([(.235, 0), (.25, .02), (.255, .30), (.235, .42), (.20, .52), (.185, .52), (.20, .38), (.205, .1)], 'steel'), T([(.262, .10), (.275, .11), (.275, .16), (.262, .17)], 'armor'), T([(.262, .24), (.272, .25), (.272, .29), (.262, .30)], 'armor'), T([(0, .30), (.03, .29), (.075, .17), (.09, .10), (0, .10)], 'heat', 28), T([(0, .08), (.20, .08), (.20, .10), (0, .10)], 'heat')]
    for k in range(18): a = TAU * k / 18; Q.append(slab(M, 'steel', [(.085 * math.cos(a), 2.64, .63 + .085 * math.sin(a)), (.198 * math.cos(a), 2.64, .63 + .198 * math.sin(a)), (.198 * math.cos(a + .2), 2.685, .63 + .198 * math.sin(a + .2)), (.085 * math.cos(a + .25), 2.685, .63 + .085 * math.sin(a + .25))], .005, bev=.001))
    for k in range(12): a = TAU * k / 12; Q.append(slab(M, 'steel', [(.246 * math.cos(a - .1), 2.86, .63 + .246 * math.sin(a - .1)), (.246 * math.cos(a + .1), 2.86, .63 + .246 * math.sin(a + .1)), (.20 * math.cos(a + .08), 3.03, .63 + .20 * math.sin(a + .08)), (.20 * math.cos(a - .08), 3.03, .63 + .20 * math.sin(a - .08))], .008, bev=.002))
    tl = []
    for t in range(6): x = .34 + t * .085; c, _n = W.on(hit, (x, 5, .70 + .05 * t / 5), (0, -1, 0), .01, .006); tl += [(c.x, c.y + .006, c.z)] if c else []
    if len(tl) > 2: Q += both([C.tube('tl', tl, radius=.011, mat=M['tail'], res=4, bevel_res=3)])
    # a wing mirror like a blade, the wiper, the canopy's frame, bolts along the armour
    Q += both([slab(M, 'armor', [(.84, -.40, .80), (.84, -.30, .80), (1.04, -.26, .90), (1.08, -.34, .89)], .016), C.rbox('mg', (.12, .012, .06), (1.05, -.275, .925), M['glass'], bev=.012, segs=2)])
    Q += both([C.lathe('bt', [(0, 0), (.011, 0), (.009, .007), (0, .008)], segs=8, mat=M['steel']) for _ in range(0)]) if 0 else []
    return Q, 'the car in the cave', {}, None, {'dir': (-.8, -1., .42), 'zoom': 1.12}


if __name__ == '__main__': C.run({'bc_car': bc_car})
