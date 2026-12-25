"""The parked delivery van of the real-look street, modelled for close up (owner, 2026-12-25: "go all out"): lofted body, pressed seams, back doors
with hinges and handle, tall tail lamps, black mouldings, steel wheels, lettering of a made-up firm. Nose to -Y, metres, wheels on z = 0."""
import math
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import common as C
import fronts as F
from fronts import flat
PIC = '/home/runner/workspace/.tools/tex-cache/rs_van/'


def mat(name, col, rough=.4, metal=0., coat=0., emit=None):
    m = C.pbr('rs_van_' + name, color=col, rough=rough, metal=metal, coat=coat)
    if emit:
        b = m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = .25
    return m


def lerp(P, t):
    for (a, u), (b, v) in zip(P, P[1:]):
        if t <= b:
            k = max(0, (t - a) / (b - a)); return u + (v - u) * k
    return P[-1][1]


def smooth(P, t, w=.10):
    return sum(lerp(P, t + w * k / 3) for k in range(-3, 4)) / 7


TOP = [(-2.98, .74), (-2.90, .98), (-2.72, 1.10), (-2.10, 1.30), (-1.18, 2.36), (-.95, 2.47), (-.3, 2.535), (1.5, 2.55), (2.86, 2.50), (2.955, 2.46)]
WID = [(-2.98, .70), (-2.90, .82), (-2.70, .925), (-2.3, .975), (-1.6, 1.0), (2.6, 1.0), (2.90, .985), (2.955, .955)]
SIDE = [(.36, .950), (.55, .985), (.80, 1.0), (1.12, 1.0), (1.17, .992), (1.24, .985), (1.7, .955), (2.3, .895), (2.6, .86)]


def section(y):
    t, w = smooth(TOP, y, .06), smooth(WID, y, .05)
    r = min(.17, .10 + .10 * max(0, t - 1.3)); n, k = 26, 8
    hw = lambda z: smooth(SIDE, z, .03) * w
    p = [(hw(.36) - .05, .33)] + [(hw(.36 + (t - r - .36) * i / n), .36 + (t - r - .36) * i / n) for i in range(n + 1)]
    x0 = hw(t - r)
    p += [(x0 - r + r * math.cos(a), t - r + r * math.sin(a) * .8) for a in (math.pi / 2 * i / k for i in range(1, k + 1))]
    e = p[-1]
    p += [(e[0] * (1 - i / 8), e[1] + .035 * (1 - (1 - i / 8) ** 2)) for i in range(1, 9)]
    return [(x, y, z) for x, z in p] + [(-x, y, z) for x, z in p[-2::-1]]


def build():
    blue = mat('paint', (.022, .115, .31), .30, .05, 1.)
    black, trim = mat('plastic', (.022, .022, .024), .62), mat('trim', (.012, .012, .013), .5)
    glass = mat('glass', (.012, .016, .018), .03, 0., 1.)
    gap, under = mat('gap', (.004, .004, .005), .9), mat('under', (.012, .012, .012), .95)
    steel, rubber, chrome = mat('steel', (.42, .43, .44), .35, .85), mat('tyre', (.017, .017, .018), .85), mat('chrome', (.75, .76, .78), .12, 1.)
    red, amber, clear = mat('lampred', (.42, .008, .010), .12, 0, 1, (1, .03, .02)), mat('lampamber', (.75, .24, .01), .12, 0, 1), mat('lampclear', (.75, .77, .78), .08, .2, 1)
    P = []
    ys = [-2.98, -2.965, -2.94, -2.90, -2.85, -2.78, -2.7] + [-2.6 + .1 * i for i in range(54)] + [2.84, 2.89, 2.92, 2.94, 2.955]
    ys = sorted(set(round(y, 3) for y in ys if y <= 2.955))
    b = C.loft('body', [section(y) for y in ys], blue, cap_start=True, cap_end=True, uv='cyl')
    b.data.materials.append(under)
    WH = (-1.98, 1.56)
    for y in WH:                                          # the arches, cut through
        c = C.lathe('cut', [(0, -1.3), (.425, -1.3), (.425, 1.3), (0, 1.3)], 64, under)
        c.data.transform(F.RY(90)); c.data.transform(__import__('mathutils').Matrix.Translation((0, y, .37)))
        md = b.modifiers.new('b', 'BOOLEAN'); md.operation, md.object, md.solver = 'DIFFERENCE', c, 'EXACT'
        b = C.apply_mods(b); bpy.data.objects.remove(c)
    for p in b.data.polygons:
        q = p.center
        if any((q.y - y) ** 2 + (q.z - .37) ** 2 < .4275 ** 2 for y in WH) and abs(p.normal.x) < .5:
            p.material_index = 1
        p.use_smooth = True
    b.data.set_sharp_from_angle(angle=math.radians(32))
    P.append(b)
    bvh = BVHTree.FromPolygons([v.co for v in b.data.vertices], [p.vertices for p in b.data.polygons])

    def sx(q, y, z, o=0):
        h = bvh.ray_cast(Vector((q * 2, y, z)), Vector((-q, 0, 0)))[0]
        return Vector(((h.x if h else q * .95) + q * o, y, z))

    def ry(x, z, o=0):
        h = bvh.ray_cast(Vector((x, 4, z)), Vector((0, -1, 0)))[0]
        return Vector((x, (h.y if h else 2.95) + o, z))

    def fy(x, z, o=0):
        h = bvh.ray_cast(Vector((x, -4, z)), Vector((0, 1, 0)))[0]
        return Vector((x, (h.y if h else -2.95) - o, z))

    def tz(x, y, o=0):
        h = bvh.ray_cast(Vector((x, y, 4)), Vector((0, 0, -1)))[0]
        return Vector((x, y, (h.z if h else 2.5) + o))

    def along(pts, step=.05, shut=False):
        out = []; pts = pts + pts[:1] if shut else pts
        for (a, b_), (c, d) in zip(pts, pts[1:]):
            n = max(1, int(math.hypot(c - a, d - b_) / step)); out += [(a + (c - a) * i / n, b_ + (d - b_) * i / n) for i in range(n)]
        return out + [pts[-1]]

    def rnd(x0, z0, x1, z1, r):
        o = []
        for cx, cz, a0 in ((x1 - r, z1 - r, 0), (x0 + r, z1 - r, 90), (x0 + r, z0 + r, 180), (x1 - r, z0 + r, 270)):
            o += [(cx + r * math.cos(math.radians(a0 + 15 * i)), cz + r * math.sin(math.radians(a0 + 15 * i))) for i in range(7)]
        return o

    def seam(on, pts, r=.0045, m=gap, shut=False, res=2):
        P.append(C.tube('seam', [on(u, v) for u, v in along(pts, .05, shut)], r, m, res=1, bevel_res=res))

    def panel(on, pts, m, o=.004, flip=False, n=24):
        """a patch laid on the body: a grid cut to the outline pts"""
        us, vs = [p[0] for p in pts], [p[1] for p in pts]; u0, u1, v0, v1 = min(us), max(us), min(vs), max(vs)
        rows = []
        for j in range(n + 1):
            v = v0 + (v1 - v0) * (j / n); v = min(v1 - 1e-4, max(v0 + 1e-4, v)); X = []
            for (a, b_), (c, d) in zip(pts, pts[1:] + pts[:1]):
                if (b_ - v) * (d - v) < 0: X.append(a + (c - a) * (v - b_) / (d - b_))
            X = X or [u0, u1]; a, c = min(X), max(X); rows.append([(a + (c - a) * i / n, v) for i in range(n + 1)])
        V = [on(u, v, o) for r in rows for u, v in r]; Fa = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)]
        me = bpy.data.meshes.new('panel'); me.from_pydata(V, [], Fa); me.materials.append(m); l = me.uv_layers.new(name='UVMap')
        flatuv = [q for r in rows for q in r]
        for p in me.polygons:
            p.use_smooth = True
            for li in p.loop_indices:
                u, v = flatuv[me.loops[li].vertex_index]; u = (u - u0) / (u1 - u0); l.data[li].uv = (1 - u if flip else u, (v - v0) / (v1 - v0))
        ob = C.link(bpy.data.objects.new('panel', me)); c = me.polygons[len(me.polygons) // 2]
        out = c.center - Vector((0, 0 if abs(c.normal.x) + abs(c.normal.z) > .3 and abs(c.normal.y) < .8 else 0, 1.2))
        if c.normal.dot(out) < 0: me.flip_normals()
        P.append(ob); return ob
    ink = lettering()
    for q in (-1, 1):
        S = lambda y, z, o=0, q=q: sx(q, y, z, o)
        # cab door, sliding door / side panels, filler flap
        win = [(-1.80, 1.36), (-1.52, 1.72), (-1.25, 1.99), (-1.14, 2.05), (-.98, 2.07), (-.90, 2.00), (-.90, 1.36), (-.96, 1.32), (-1.76, 1.32)]
        panel(S, [(u * 1.0 + (.02 if u > -1.3 else -.03), v + (.025 if v > 1.7 else -.025)) for u, v in win], trim, .002); panel(S, win, glass, .005)
        seam(S, [(-1.60, .50), (-1.60, .62), (-1.98, 1.02), (-1.93, 1.28), (-1.58, 1.71), (-1.29, 2.02), (-1.15, 2.12), (-.92, 2.15), (-.80, 2.08), (-.80, .50), (-1.60, .50)])
        seam(S, [(-.68, .50), (-.68, 2.24), (.62, 2.26), (.62, .50)] + [(-.68, .50)])
        seam(S, rnd(-.56, 1.26, .50, 2.14, .09), .003, gap, True); seam(S, rnd(.76, 1.26, 2.66, 2.14, .09), .003, gap, True)
        seam(S, [(.62, 1.20), (2.70, 1.20)], .010, trim)
        seam(S, [(-2.62, 1.03), (-2.1, 1.17), (2.8, 1.17)], .0035)
        for a, c in ((-1.50, -.82), (-.66, .60), (.64, 1.08), (2.03, 2.84)):       # black rub strip and sill
            panel(S, rnd(a, .60, c, .74, .02), black, .016, n=10)
        for a, c in ((-1.52, 1.10),):
            panel(S, [(a, .335), (c, .335), (c, .43), (a, .43)], black, .012, n=12)
        P.append(C.rbox('hnd', (.03, .20, .035), S(-.95, 1.07, .018), trim, bev=.012)); P.append(C.rbox('hnd', (.03, .20, .035), S(-.55, 1.07, .018), trim, bev=.012))
        if q > 0: seam(S, rnd(-.55, .80, -.33, .98, .02), .003, gap, True)
        for y in WH:                                       # arch lips
            arc = [(y + .447 * math.cos(math.radians(a)), .37 + .447 * math.sin(math.radians(a))) for a in range(-2, 183, 6)]
            seam(S, arc, .030, black, res=4)
        P.append(C.rbox('mir', (.20, .13, .34), (q * 1.13, -1.98, 1.52), trim, bev=.05)); P.append(C.rbox('mirg', (.16, .01, .28), (q * 1.13, -1.912, 1.52), chrome, bev=.004)); P.append(C.rbox('arm', (.18, .06, .06), (q * .99, -1.98, 1.44), trim, bev=.02))
        panel(S, [(.80, 1.29), (2.62, 1.29), (2.62, 2.11), (.80, 2.11)], ink['name'], .0045, flip=q < 0, n=40)
        panel(S, [(-.52, 1.32), (.46, 1.32), (.46, 2.10), (-.52, 2.10)], ink['cross'], .0045, n=30)
        # tail lamps: tall, round the corner
        for z0, z1, m in ((.98, 1.36, red), (1.365, 1.49, amber), (1.495, 1.60, clear)):
            P.append(C.rbox('tail', (.115, .16, z1 - z0), (q * (.925 - (z0 - 1) * .05), 2.905, (z0 + z1) / 2), m, bev=.022, segs=3))
        P.append(C.rbox('tailb', (.125, .15, .66), (q * .917, 2.895, 1.29), trim, bev=.02))
        panel(lambda x, z, o=0: fy(x, z, o), [(q * .50, .86), (q * .80, .90), (q * .84, 1.02), (q * .56, .97)], clear, .012, n=10)
        for z in (.62, 1.18, 1.95):                         # back-door hinges
            P.append(C.rbox('hinge', (.10, .035, .05), ry(q * .82, z, .012), blue, bev=.012))
        seam(ry, rnd(*sorted((q * .03, q * .80))[:1], 1.28, sorted((q * .10, q * .78))[1], 2.10, .07) if q > 0 else rnd(-.78, 1.28, -.07, 2.10, .07), .003, gap, True)
        for y in WH:
            tyre = [(.215, -.105), (.30, -.112), (.335, -.108), (.355, -.090), (.362, -.055), (.355, -.05), (.355, -.042), (.363, -.038), (.363, -.006), (.355, -.004), (.355, .004), (.363, .006), (.363, .038), (.355, .042), (.355, .05), (.362, .055), (.355, .090), (.335, .108), (.30, .112), (.215, .105)]
            w = [C.lathe('ty', tyre, 72, rubber), C.lathe('rim', [(0, .055), (.05, .06), (.075, .05), (.085, .02), (.13, .012), (.165, .035), (.20, .03), (.208, .07), (.222, .10), (.226, .092), (.226, -.09)], 72, steel), C.lathe('cap', [(0, .085), (.045, .08), (.055, .055)], 32, trim)]
            for k in range(10):
                a = math.tau * k / 10; w.append(C.lathe('hole', [(0, .0305), (.017, .030), (.019, .027)], 14, gap)); w[-1].data.transform(__import__('mathutils').Matrix.Translation((.152 * math.cos(a), .152 * math.sin(a), .004)))
            for k in range(5):
                a = math.tau * k / 5; w.append(C.lathe('nut', [(0, .055), (.010, .053), (.012, .03)], 6, chrome)); w[-1].data.transform(__import__('mathutils').Matrix.Translation((.078 * math.cos(a), .078 * math.sin(a), 0)))
            for o in w:
                o.data.transform(F.RY(90 * q)); o.data.transform(__import__('mathutils').Matrix.Translation((q * .845, y, .363))); P.append(o)
    # the back: two doors, handle, plate, bumper with its step, high brake lamp
    seam(ry, [(0, .52), (0, 2.36)], .006); seam(ry, rnd(-.865, .50, .865, 2.36, .10), .006, gap, True)
    P.append(C.rbox('platebox', (.62, .035, .20), ry(0, 1.03, .010), trim, bev=.015)); P.append(C.rbox('plate', (.31, .006, .155), ry(.02, 1.01, .032), mat('plate', (.80, .80, .76), .4), bev=.004))
    P.append(C.rbox('hbar', (.16, .03, .035), ry(.12, 1.19, .02), trim, bev=.012)); P.append(C.rbox('stop', (.30, .03, .035), ry(0, 2.40, .008), red, bev=.01))
    P.append(C.rbox('bump', (1.94, .20, .21), (0, 2.96, .47), black, bev=.05, segs=4)); P.append(C.rbox('step', (1.0, .16, .02), (0, 3.0, .583), trim, bev=.006))
    for q in (-1, 1): P.append(C.rbox('refl', (.14, .012, .04), (q * .74, 3.062, .47), red, bev=.004))
    panel(ry, [(.10, 1.52), (.76, 1.52), (.76, 1.86), (.10, 1.86)], ink['back'], .0045, flip=True, n=16)
    # the front: screen, grille, bumper, wipers
    scr = [(-.80, -2.06), (.80, -2.06), (.72, -1.24), (-.72, -1.24)]
    panel(tz, [(u * 1.04, v + (.03 if v > -1.6 else -.04)) for u, v in scr], trim, .002); panel(tz, scr, glass, .006)
    panel(fy, rnd(-.46, .80, .46, .96, .03), trim, .012, n=12); P.append(C.rbox('fb', (1.80, .24, .30), (0, -2.90, .50), black, bev=.08, segs=4))
    for k in range(4): seam(lambda x, z, o=0: fy(x, z, .016), [(-.44, .82 + .037 * k), (.44, .82 + .037 * k)], .004, black)
    for x in (-.55, .15): P.append(C.tube('wip', [tz(x, -2.05, .02), tz(x + .30, -1.86, .02), tz(x + .55, -1.72, .015)], .007, trim, res=4, bevel_res=2))
    for k in range(5): seam(lambda x, y, o=0: tz(x, y, .002), [(-.52 + .26 * k, -.6), (-.52 + .26 * k, 2.6)], .009, blue)     # roof ribs
    P.append(C.rbox('floor', (1.55, 4.9, .10), (0, 0, .36), under, bev=.02)); P.append(C.tube('ex', [(.5, 1.2, .26), (.5, 2.7, .26), (.55, 3.02, .25)], .028, steel, res=6, bevel_res=4))
    return P


def lettering():
    out = {}
    for k in ('name', 'cross', 'back'):
        m = bpy.data.materials.new('rs_van_ink_' + k); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(PIC + k + '.png')
        nt.links.new(n.outputs['Color'], b.inputs['Base Color']); g = nt.nodes.new('ShaderNodeMath'); g.operation = 'GREATER_THAN'; g.inputs[1].default_value = .5
        nt.links.new(n.outputs['Alpha'], g.inputs[0]); nt.links.new(g.outputs[0], b.inputs['Alpha']); b.inputs['Roughness'].default_value = .38; out[k] = m
    return out
