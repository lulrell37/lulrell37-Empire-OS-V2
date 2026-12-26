"""Pictures of the things a sim can own (the inventory's tiles, owner 2026-12-26): each one modelled and photographed on nothing, one sheet.
    .tools/blender.sh -b -t 4 --python tools/city/goods_pics.py -- [name …]   -> scratch/office-look3/out/goods/<name>.png ; sheet.mjs packs them
"""
import bpy, bmesh, math, os, sys, random
from mathutils import Vector, Matrix, noise
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', '..', 'scratch', 'office-look3', 'out', 'goods'); os.makedirs(OUT, exist_ok=True)
A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
TAU = math.tau; PI = math.pi
FONT = next((os.path.join(HERE, 'fonts', f) for f in sorted(os.listdir(os.path.join(HERE, 'fonts'))) if f.lower().endswith(('.ttf', '.otf'))), None)
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.samples = 40; S.cycles.use_denoising = True; S.render.film_transparent = True; S.render.resolution_x = S.render.resolution_y = 256; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast' if 'AgX - Medium High Contrast' in [l.name for l in S.view_settings.bl_rna.properties['look'].enum_items] else 'None'; S.view_settings.exposure = .35
W = bpy.data.worlds.new('w'); S.world = W; W.use_nodes = True; W.node_tree.nodes['Background'].inputs[0].default_value = (.75, .8, .9, 1); W.node_tree.nodes['Background'].inputs[1].default_value = .5
_m = {}


def mat(name, c=(.5, .5, .5), rough=.5, metal=0, bump=0, scale=60, coat=0, trans=0, kind='noise', c2=None, sheen=0, emit=0):
    if name in _m: return _m[name]
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat; b.inputs['Transmission Weight'].default_value = trans; b.inputs['Sheen Weight'].default_value = sheen
    if emit: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = emit
    T = N.new('ShaderNodeTexCoord')
    if bump or c2:
        if kind == 'wave': t = N.new('ShaderNodeTexWave'); t.inputs['Scale'].default_value = scale; t.inputs['Distortion'].default_value = 1.2
        elif kind == 'pebble': t = N.new('ShaderNodeTexVoronoi'); t.inputs['Scale'].default_value = scale
        else: t = N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 6
        L.new(T.outputs['Object'], t.inputs['Vector']); f = t.outputs['Distance'] if kind == 'pebble' else t.outputs[1] if kind == 'wave' and len(t.outputs) > 1 else t.outputs[0]
        if bump: q = N.new('ShaderNodeBump'); q.inputs['Strength'].default_value = bump; q.inputs['Distance'].default_value = .02; L.new(f, q.inputs['Height']); L.new(q.outputs[0], b.inputs['Normal'])
        if c2: r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (*c, 1); r.color_ramp.elements[1].color = (*c2, 1); r.color_ramp.elements[0].position = .35; r.color_ramp.elements[1].position = .65; L.new(f, r.inputs[0]); L.new(r.outputs[0], b.inputs['Base Color'])
    _m[name] = m; return m


GOLD = lambda: mat('gold', (.9, .6, .22), .16, 1); STEEL = lambda: mat('steel', (.62, .63, .65), .22, 1); BLACK = lambda: mat('black', (.012, .012, .014), .35, coat=.3); WHITE = lambda: mat('white', (.86, .85, .82), .45); RUB = lambda: mat('rubber', (.02, .02, .022), .75, bump=.2, scale=300); SOLE = lambda: mat('sole', (.8, .78, .72), .7); LEA = lambda: mat('leather', (.19, .075, .03), .42, bump=.25, scale=220, coat=.1); CARD = lambda: mat('page', (.83, .78, .67), .85, bump=.5, scale=90, kind='wave')


def put(o, m, loc=(0, 0, 0), rot=(0, 0, 0), sc=(1, 1, 1), smooth=True, angle=.7):
    if o.name not in S.collection.objects: S.collection.objects.link(o)
    o.data.materials.append(m); o.location = loc; o.rotation_euler = rot; o.scale = sc
    if smooth and o.type == 'MESH':
        for p in o.data.polygons: p.use_smooth = True
        bpy.context.view_layer.objects.active = o; o.select_set(True)
        try: bpy.ops.object.shade_auto_smooth(angle=angle)
        except Exception: pass
        o.select_set(False)
    return o


def box(m, size, loc=(0, 0, 0), bev=.01, rot=(0, 0, 0), seg=4):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); [setattr(v, 'co', Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))) for v in bm.verts]
    if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bev, min(size) * .49), segments=seg, affect='EDGES', profile=.5)
    d = bpy.data.meshes.new('b'); bm.to_mesh(d); bm.free(); return put(bpy.data.objects.new('b', d), m, loc, rot)


def lathe(m, prof, loc=(0, 0, 0), rot=(0, 0, 0), n=64, sc=(1, 1, 1)):
    V = []; F = []
    for i in range(n): a = TAU * i / n; V += [(r * math.cos(a), r * math.sin(a), z) for r, z in prof]
    k = len(prof)
    for i in range(n):
        for j in range(k - 1): a, b = i * k + j, ((i + 1) % n) * k + j; F.append((a, b, b + 1, a + 1))
    d = bpy.data.meshes.new('l'); d.from_pydata(V, [], F); bm = bmesh.new(); bm.from_mesh(d); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(d); bm.free(); return put(bpy.data.objects.new('l', d), m, loc, rot, sc)


def ball(m, r, loc=(0, 0, 0), sc=(1, 1, 1), rot=(0, 0, 0), n=48): return lathe(m, [(r * math.sin(PI * i / (n // 2)), -r * math.cos(PI * i / (n // 2))) for i in range(n // 2 + 1)], loc, rot, n, sc)
def rod(m, r, h, loc=(0, 0, 0), rot=(0, 0, 0), b=.12, n=48): e = r * b; return lathe(m, [(0, -h / 2), (r - e, -h / 2), (r, -h / 2 + e), (r, h / 2 - e), (r - e, h / 2), (0, h / 2)], loc, rot, n)
def torus(m, R, r, loc=(0, 0, 0), rot=(0, 0, 0), sc=(1, 1, 1), n=72): return lathe(m, [(R + r * math.cos(TAU * i / 24), r * math.sin(TAU * i / 24)) for i in range(25)], loc, rot, n, sc)


def tube(m, pts, r=.01, loc=(0, 0, 0), rot=(0, 0, 0), closed=False, flat=None):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 5; c.resolution_u = 14; s = c.splines.new('NURBS'); s.points.add(len(pts) - 1); s.use_endpoint_u = not closed; s.use_cyclic_u = closed; s.order_u = min(4, len(pts))
    for p, q in zip(s.points, pts): p.co = (*q, 1)
    c.use_fill_caps = True; return put(bpy.data.objects.new('t', c), m, loc, rot, smooth=False)


def text(m, t, size, loc, rot=(0, 0, 0), d=.001):
    c = bpy.data.curves.new('x', 'FONT'); c.body = t; c.size = size; c.extrude = d; c.align_x = 'CENTER'; c.align_y = 'CENTER'
    if FONT: c.font = bpy.data.fonts.load(FONT, check_existing=True)
    return put(bpy.data.objects.new('x', c), m, loc, rot, smooth=False)


def soft(m, size, loc=(0, 0, 0), rot=(0, 0, 0), puff=.5, wob=.02, seed=0, seams=0):
    """a stuffed or folded thing: a rounded box, its middle full, its corners pulled in, creases"""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=23, use_grid_fill=True)
    for v in bm.verts:
        x, y, z = v.co; k = (1 - abs(x) ** 3) * (1 - abs(y) ** 3); e = (abs(x) ** 8 + abs(y) ** 8); h = z * ((1 - puff) + puff * k); q = noise.noise(Vector((x * 1.7 + seed, y * 1.7, z * .8))) * wob + noise.noise(Vector((x * 5 + seed, y * 3.2, z))) * wob * .35
        r = 1 - .05 * e * abs(z); v.co = Vector((x * r * size[0] / 2, y * r * size[1] / 2, h * size[2] / 2 + q))
    d = bpy.data.meshes.new('s'); bm.to_mesh(d); bm.free(); return put(bpy.data.objects.new('s', d), m, loc, rot)


# ------------------------------------------------------------------------------------------------ the things
def book(col, title, foil):
    c = mat('cloth' + title[:4], col, .8, bump=.4, scale=500); box(c, (.62, .9, .012), (0, 0, .15), .004); box(c, (.62, .9, .012), (0, 0, -.0), .004); lathe(c, [(.0, -.45), (.081, -.45), (.081, .45), (.0, .45)], (-.31, 0, .075), (PI / 2, 0, 0), 48, (.55, 1, 1)); box(CARD(), (.59, .86, .135), (.005, 0, .075), .004)
    g = GOLD(); [text(g, w, .1, (0, .2 - i * .115, .157)) for i, w in enumerate(title.split('|'))]; [box(g, (.5, .008, .002), (0, y, .157), 0) for y in (.36, -.36)]; lathe(g, [(0, 0), (.07, 0), (.07, .002), (0, .002)], (0, -.24, .156), n=6)


def ring(stone):
    torus(GOLD(), .3, .045, (0, 0, .3), (PI / 2, 0, 0), (1, 1, 1.3))
    if stone:
        g = mat('emerald', (.01, .42, .16), .03, trans=.75, coat=1); lathe(g, [(0, -.1), (.13, .02), (.13, .05), (.09, .085), (0, .085)], (0, 0, .70), (0, 0, PI / 8), 8); [tube(GOLD(), [(math.cos(a) * .05, math.sin(a) * .05, .6), (math.cos(a) * .14, math.sin(a) * .14, .69), (math.cos(a) * .12, math.sin(a) * .12, .765)], .012) for a in (PI / 4, 3 * PI / 4, 5 * PI / 4, 7 * PI / 4)]
    else: lathe(GOLD(), [(0, 0), (.13, 0), (.165, .05), (.165, .085), (.15, .1), (.135, .09), (0, .09)], (0, 0, .59), sc=(1, .82, 1)); text(mat('dgold', (.25, .13, .03), .4, 1), 'B', .17, (0, 0, .685), d=.004)


def watch():
    st = STEEL(); rod(st, .3, .11, (0, 0, .06), b=.2); lathe(st, [(.25, .1), (.29, .115), (.3, .15), (.27, .165), (.245, .15)]); rod(mat('dial', (.012, .03, .07), .25, .3, coat=1), .25, .02, (0, 0, .135))
    for i in range(12): a = i * TAU / 12; box(st, (.014, .055 if i % 3 else .075, .01), (math.sin(a) * .2, math.cos(a) * .2, .15), .003, (0, 0, -a))
    box(st, (.018, .13, .008), (-.045, .045, .158), .003, (0, 0, .8)); box(st, (.013, .19, .008), (.07, .055, .162), .003, (0, 0, -.9)); rod(st, .035, .07, (.33, 0, .07), (0, PI / 2, 0))
    for s in (-1, 1):
        for i in range(9): t = i / 8 * 1.7; y = s * (.32 + math.sin(t) * .3); z = .05 - (1 - math.cos(t)) * .3; [box(st, (w, .066, .045), (x, y, z), .014, (-s * t, 0, 0)) for x, w in ((-.085, .075), (0, .085), (.085, .075))]


def pendant():
    g = GOLD(); P = [(math.cos(a) * .42 * (1 + .1 * math.sin(3 * a)), .25 + math.sin(a) * .42, 0) for a in [PI * 1.5 + TAU * i / 60 for i in range(61)]]
    for i, p in enumerate(P[:-1]): d = Vector(P[i + 1]) - Vector(p); torus(g, .024, .007, p, (PI / 2 * (i % 2), 0, math.atan2(d.y, d.x)), (1.35, 1, 1), 20)
    r = mat('ruby', (.55, .004, .02), .03, trans=.7, coat=1); lathe(r, [(0, -.06), (.12, .03), (.125, .05), (.08, .09), (0, .09)], (0, -.36, .04), n=16, sc=(1, 1.25, 1)); [ball(mat('dia', (.95, .97, 1), .02, trans=.6, coat=1), .021, (math.cos(a) * .165, -.36 + math.sin(a) * .2, .06), n=10) for a in [TAU * i / 18 for i in range(18)]]; lathe(g, [(.12, 0), (.19, 0), (.19, .05), (.12, .05)], (0, -.36, 0), sc=(1, 1.22, 1)); torus(g, .035, .01, (0, -.14, .02), (0, PI / 2, 0))


def slab(w, h, t, r, screen, apps):
    m = mat('alu', (.13, .14, .16), .3, .9); bm = bmesh.new(); pts = [(sx * (w / 2 - r) + r * math.cos(a0 + PI / 2 * i / 10), sy * (h / 2 - r) + r * math.sin(a0 + PI / 2 * i / 10)) for sx, sy, a0 in ((1, 1, 0), (-1, 1, PI / 2), (-1, -1, PI), (1, -1, 3 * PI / 2)) for i in range(11)]
    def plate(mm, k, z0, z1, bev=0):
        b = bmesh.new(); f = b.faces.new([b.verts.new((x * k, y * (1 - (1 - k) * w / h), z0)) for x, y in pts]); e = bmesh.ops.extrude_face_region(b, geom=[f]); [setattr(v, 'co', Vector((v.co.x, v.co.y, z1))) for v in e['geom'] if isinstance(v, bmesh.types.BMVert)]; bmesh.ops.recalc_face_normals(b, faces=b.faces); d = bpy.data.meshes.new('p'); b.to_mesh(d); b.free(); o = put(bpy.data.objects.new('p', d), mm, angle=.5)
        if bev: q = o.modifiers.new('b', 'BEVEL'); q.width = bev; q.segments = 3
    plate(m, 1, 0, t, .008); plate(mat('glassb', (.005, .005, .007), .06, coat=1), .985, t, t + .003); plate(mat('scr' + str(apps), screen[0], .5, c2=screen[1], scale=2.2, emit=0), .93, t + .003, t + .0045); R = random.Random(4); C = [(.9, .3, .25), (.25, .6, .95), (.98, .75, .2), (.3, .8, .5), (.7, .4, .9), (.95, .95, .97)]; q = w * .93 / (apps + .8)
    for i in range(apps):
        for j in list(range(3)) + [-9]: y = h * .36 - j * q * 1.12 if j >= 0 else -h * .4; box(mat('ic%d' % ((i * 2 + j) % 6), C[(i * 2 + j) % 6], .5), (q * .7, q * .7, .002), (-(apps - 1) / 2 * q + i * q, y, t + .006), .05 * q, seg=2)


def headphones():
    b = BLACK(); lt = mat('hpad', (.03, .028, .027), .6, bump=.3, scale=200); tube(b, [(math.cos(a) * .42, 0, .1 + math.sin(a) * .5) for a in [PI * i / 16 for i in range(17)]], .035); tube(lt, [(math.cos(a) * .4, 0, .1 + math.sin(a) * .475) for a in [PI * (.2 + .6 * i / 16) for i in range(17)]], .05)
    for s in (-1, 1): rod(b, .2, .09, (s * .42, 0, 0), (0, PI / 2, 0), .3); torus(lt, .145, .062, (s * .35, 0, 0), (0, PI / 2, 0)); rod(STEEL(), .11, .012, (s * .47, 0, 0), (0, PI / 2, 0)); box(STEEL(), (.018, .05, .2), (s * .42, 0, .2), .006)


def sphereball(k):
    if k == 'basket':
        o = mat('bball', (.62, .19, .045), .62, bump=.55, scale=26, kind='pebble'); ball(o, .5, n=96); l = RUB(); torus(l, .497, .009); torus(l, .497, .009, rot=(PI / 2, 0, 0)); torus(l, .497, .009, rot=(0, PI / 2, 0)) if 0 else None
        for s in (-1, 1): tube(l, [Vector((s * (.28 + .16 * math.cos(a) ** 2), math.sin(a), math.cos(a))).normalized() * .498 for a in [TAU * i / 40 for i in range(40)]], .009, closed=True)
    else:
        br = mat('pig', (.2, .062, .022), .5, bump=.45, scale=34, kind='pebble'); n = 40; lathe(br, [(.3 * math.sin(PI * i / n) ** .82, -.52 * math.cos(PI * i / n)) for i in range(n + 1)], (0, 0, 0), (0, PI / 2, 0), 96); w = WHITE(); [lathe(w, [(.3 * math.sin(PI * u) ** .82 + .003, -.52 * math.cos(PI * u)) for u in (t - .018, t, t + .018)], (0, 0, 0), (0, PI / 2, 0)) for t in (.24, .76)]
        tube(w, [(x, 0, .3 * math.sin(math.acos(max(-1, min(1, -x / .52)))) ** .82 + .008) for x in [-.15 + .3 * i / 8 for i in range(9)]], .009); [tube(w, [(x, -.045, .29), (x, 0, .315), (x, .045, .29)], .01) for x in [-.12 + .04 * i for i in range(7)]]


def racket():
    f = mat('rframe', (.55, .02, .03), .25, coat=.8); E = [(math.cos(a) * .27, .35 + math.sin(a) * .36, 0) for a in [TAU * i / 40 for i in range(40)]]; tube(f, E, .021, closed=True); tube(f, [(-.12, .035, 0), (-.03, -.2, 0), (-.018, -.32, 0)], .018); tube(f, [(.12, .035, 0), (.03, -.2, 0), (.018, -.32, 0)], .018); s = mat('string', (.9, .92, .75), .4)
    for i in range(-7, 8): x = i * .034; h = .34 * math.sqrt(max(0, 1 - (x / .262) ** 2)); tube(s, [(x, .35 - h, 0), (x, .35 + h, 0)], .0024)
    for i in range(-9, 10): y = i * .034; h = .262 * math.sqrt(max(0, 1 - (y / .345) ** 2)); tube(s, [(-h, .35 + y, 0), (h, .35 + y, 0)], .0024)
    lathe(RUB(), [(0, 0), (.033, 0), (.036, .02), (.028, .05), (.028, .4), (.024, .42), (0, .42)], (0, -.72, 0), (-PI / 2, 0, 0), 8); ball(mat('tball', (.62, .8, .06), .95, bump=.8, scale=260), .095, (.3, -.25, .07)); torus(WHITE(), .09, .006, (.3, -.25, .07), (.7, .5, 0))


def dumbbells():
    for y, r in ((-.24, .1), (.24, -.08)):
        i = mat('iron', (.02, .02, .022), .5, .2, bump=.3, scale=140); c = Matrix.Rotation(r, 4, 'Z'); rod(STEEL(), .036, .56, (0, y, .19), (0, PI / 2, r), n=32)
        for s in (-1, 1): p = c @ Vector((s * .3, 0, 0)); lathe(i, [(0, -.12), (.15, -.12), (.19, -.085), (.19, .085), (.15, .12), (0, .12)], (p.x, y + p.y, .165), (0, PI / 2, r), 6); q = c @ Vector((s * .424, 0, 0)); text(WHITE(), '40', .12, (q.x, y + q.y, .165), (PI / 2, 0, r + s * PI / 2))


def robot():
    t = mat('tin', (.06, .3, .5), .3, .6, coat=.4); r = mat('tinr', (.62, .05, .03), .3, .5, coat=.4); st = STEEL(); box(t, (.36, .25, .4), (0, 0, .5), .03); box(t, (.28, .22, .22), (0, 0, .84), .03); [rod(mat('eye', (1, .75, .2), .2, emit=2), .04, .02, (x, -.115, .87), (PI / 2, 0, 0)) for x in (-.065, .065)]; box(BLACK(), (.14, .01, .03), (0, -.112, .78), .004); [box(st, (.012, .014, .03), (x, -.115, .78), .001) for x in (-.05, -.025, 0, .025, .05)]
    rod(st, .012, .14, (0, 0, 1.01)); ball(r, .03, (0, 0, 1.09)); rod(st, .07, .06, (0, 0, .715)); rod(mat('gauge', (.9, .88, .8), .3), .075, .015, (0, -.128, .56), (PI / 2, 0, 0)); torus(st, .075, .01, (0, -.133, .56), (PI / 2, 0, 0)); box(r, (.01, .01, .065), (.015, -.14, .575), .002, (0, .5, 0)); [rod(c, .02, .02, (x, -.13, .39), (PI / 2, 0, 0)) for x, c in ((-.08, r), (0, st), (.08, r))]
    for s in (-1, 1): rod(st, .045, .06, (s * .2, 0, .62), (0, PI / 2, 0)); box(t, (.09, .1, .26), (s * .255, 0, .52), .02); torus(r, .05, .018, (s * .255, -.01, .34), (0, PI / 2, 0)); box(t, (.13, .15, .2), (s * .1, 0, .2), .02); box(r, (.16, .24, .09), (s * .1, -.03, .05), .025)
    [rod(st, .012, .01, (x, -.128, z), (PI / 2, 0, 0)) for x in (-.155, .155) for z in (.33, .67)]


def blocks():
    wd = mat('bw', (.72, .5, .28), .55, bump=.2, scale=30); C = [(.75, .08, .06), (.05, .3, .65), (.9, .55, .05), (.08, .45, .15)]
    for i, (x, y, z, r, t) in enumerate(((-.17, 0, .15, .1, 'E'), (.17, .02, .15, -.12, 'M'), (.0, .0, .45, .3, 'P'))):
        box(wd, (.3, .3, .3), (x, y, z), .02, (0, 0, r)); m = mat('bl%d' % i, C[i], .5); R = Matrix.Rotation(r, 3, 'Z')
        for a in range(4): n = R @ Matrix.Rotation(a * PI / 2, 3, 'Z') @ Vector((0, -.151, 0)); text(m, 'EMPIRE'[(i + a) % 6] if a else t, .24, (x + n.x, y + n.y, z), (PI / 2, 0, r + a * PI / 2)); [box(m, (.27 if h else .014, .003, .014 if h else .27), tuple(Vector((x, y, z)) + R @ Matrix.Rotation(a * PI / 2, 3, 'Z') @ Vector((0 if h else s * .128, -.15, s * .128 if h else 0))), 0, (0, 0, r + a * PI / 2)) for s in (-1, 1) for h in (0, 1)]
        text(m, 'BRU'[i], .24, (x, y, z + .151), (0, 0, r))


def teddy():
    f = mat('fur', (.36, .17, .06), .95, bump=1, scale=70, sheen=.6); p = mat('furp', (.62, .4, .2), .95, bump=1, scale=80, sheen=.5); ball(f, .27, (0, 0, .3), (1, .85, 1.08)); ball(f, .22, (0, -.02, .7), (1.05, .95, .95)); ball(p, .1, (0, -.2, .65), (1.05, .8, .8)); ball(BLACK(), .032, (0, -.29, .68), (1.3, .7, .9)); [ball(BLACK(), .024, (x, -.215, .765)) for x in (-.075, .075)]
    for s in (-1, 1): ball(f, .085, (s * .17, 0, .88), (1, .5, 1)); ball(p, .055, (s * .17, -.03, .88), (1, .5, 1)); ball(f, .1, (s * .27, -.08, .4), (.8, .8, 1.7), (.5, s * .75, 0)); ball(f, .12, (s * .19, -.27, .11), (.95, 1.5, .95), (0, 0, s * .25)); ball(p, .075, (s * .235, -.44, .125), (1, .35, 1), (0, 0, s * .25))
    ball(p, .2, (0, -.09, .29), (.9, .82, 1)); [ball(mat('bow', (.6, .02, .03), .5, sheen=.3), .07, (s * .075, -.21, .5), (1.2, .5, .8), (0, s * .3, 0)) for s in (-1, 1)]; ball(mat('bow'), .03, (0, -.23, .5))


def cologne(): g = mat('scent', (.78, .42, .1), .03, trans=.92, coat=1); box(g, (.42, .2, .5), (0, 0, .25), .035); box(mat('thick', (.95, .97, 1), .02, trans=.95), (.46, .24, .56), (0, 0, .27), .05); rod(GOLD(), .055, .07, (0, 0, .58)); box(BLACK(), (.2, .16, .18), (0, 0, .7), .02); box(BLACK(), (.26, .004, .2), (0, -.1225, .25), .002); text(GOLD(), 'MAISON', .05, (0, -.126, .285), (PI / 2, 0, 0)); text(GOLD(), 'BURRUS', .05, (0, -.126, .225), (PI / 2, 0, 0))


def bag(m, trim, size=(.95, .42, .46), strap=True, pack=False):
    soft(m, size, (0, 0, size[2] / 2), puff=.22, wob=.02, seed=3); st = trim
    for s in (-1, 1): tube(st, [(-.24, s * size[1] * .5, .12), (-.22, s * size[1] * .53, size[2] * .8), (-.18, s * .14, size[2] + .2), (0, s * .1, size[2] + .27), (.18, s * .14, size[2] + .2), (.22, s * size[1] * .53, size[2] * .8), (.24, s * size[1] * .5, .12)], .02); [box(st, (.05, .012, size[2] * .8), (x, s * size[1] * .515, size[2] * .45), .004, (s * .03, 0, 0)) for x in (-.23, .23)]
    box(GOLD(), (size[0] * .8, .02, .012), (0, 0, size[2] + .005), .004); [torus(GOLD(), .03, .007, (s * size[0] * .5, 0, size[2] * .72), (PI / 2, 0, 0)) for s in (-1, 1)]; box(GOLD(), (.03, .014, .06), (size[0] * .4, 0, size[2] + .02), .004)


def backpack():
    m = mat('nyl', (.035, .045, .06), .75, bump=.35, scale=420); k = RUB(); soft(m, (.56, .74, .34), (0, 0, .4), (PI / 2, 0, 0), .35, .02, 2); soft(m, (.44, .36, .16), (0, -.2, .24), (PI / 2, 0, 0), .4, .015, 5); tube(STEEL(), [(-.2, -.24, .43), (0, -.27, .45), (.2, -.24, .43)], .008); tube(k, [(-.2, -.16, .6), (-.17, -.17, .74), (0, -.15, .79), (.17, -.17, .74), (.2, -.16, .6)], .009); tube(k, [(-.06, .1, .76), (-.05, .1, .86), (.05, .1, .86), (.06, .1, .76)], .017); [box(k, (.045, .012, .5), (s * .2, -.165, .35), .004) for s in (-1, 1)]


def cushions(): [(soft(mat('cu%d' % i, c, .85, bump=.5, scale=300, sheen=.4), (.62, .62, .26), p, r, .85, .015, i), [tube(mat('cu%d' % i), [Vector(p) + Matrix.Rotation(r[2], 3, 'Z') @ Matrix.Rotation(r[1], 3, 'Y') @ Matrix.Rotation(r[0], 3, 'X') @ Vector(q) for q in ((-.3, -.3, 0), (-.29, 0, 0), (-.3, .3, 0), (0, .29, 0), (.3, .3, 0), (.29, 0, 0), (.3, -.3, 0), (0, -.29, 0))], .007, closed=True)]) for i, (c, p, r) in enumerate((((.45, .07, .05), (-.12, .08, .34), (1.25, 0, .15)), ((.75, .63, .42), (.17, -.12, .3), (1.05, 0, -.2))))]


def cap(): m = mat('capc', (.05, .08, .16), .85, bump=.5, scale=420, sheen=.2); lathe(m, [(.33, 0), (.335, .06), (.325, .15), (.28, .24), (.19, .305), (.08, .335), (0, .34)], sc=(1, 1.12, 1)); ball(m, .022, (0, 0, .345)); [tube(mat('stit', (.02, .035, .08), .9), [(math.cos(a) * .334 * math.cos(u), math.sin(a) * .374 * math.cos(u), .345 * math.sin(u)) for u in [PI / 2 * i / 8 for i in range(9)]], .0035) for a in [TAU * i / 6 for i in range(6)]]; tube(WHITE(), [(-.3, -.14, .06), (-.18, -.32, .055), (0, -.385, .055), (.18, -.32, .055), (.3, -.14, .06)], .013); bm = bmesh.new(); n = 24; \
    rows = [[bm.verts.new((math.sin(t) * (.335 + .02 * j), -math.cos(t) * (.36 + .062 * j) - .0, .03 - .012 * j - .055 * abs(math.sin(t)) ** 2 * (j / 5))) for t in [-1.15 + 2.3 * i / n for i in range(n + 1)]] for j in range(6)]; [bm.faces.new((rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i])) for j in range(5) for i in range(n)]; d = bpy.data.meshes.new('brim'); bm.to_mesh(d); bm.free(); o = put(bpy.data.objects.new('brim', d), m); q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness = .014; text(WHITE(), 'E', .15, (0, -.385, .17), (PI / 2 - .25, 0, 0), .006)


def glove():
    m = mat('cab', (.86, .85, .8), .55, bump=.3, scale=60); soft(m, (.34, .4, .12), (0, 0, .06), puff=.5, wob=.01)
    for x, l, a in ((-.125, .27, .12), (-.043, .32, .03), (.043, .3, -.05), (.125, .23, -.14)): ball(m, .05, (x - math.sin(a) * l * .5, .17 + l * .42, .06), (.92, l * 11, .8), (0, 0, a), 32)
    ball(m, .055, (-.23, .03, .06), (.9, 2.4, .85), (0, 0, .75), 32); box(m, (.3, .16, .1), (0, -.25, .06), .04); box(mat('navy', (.03, .06, .16), .6), (.2, .09, .02), (.04, -.24, .12), .008); text(GOLD(), 'E', .07, (.04, -.24, .132)); [lathe(mat('hole', (.35, .34, .32), .8), [(0, 0), (.007, 0), (.007, .004), (0, .004)], (-.1 + .05 * i, .1 + .03 * (j % 2) + j * .02, .118)) for i in range(5) for j in range(3)]


def golf(k):
    if k == 'balls':
        w = mat('gball', (.88, .88, .86), .28, bump=1, scale=17, kind='pebble', coat=.5); [ball(w, .165, p, n=64) for p in ((-.18, .05, .165), (.18, .05, .165), (0, -.22, .165), (0, -.03, .43))]; return
    st = STEEL(); g = RUB()
    if k == 'driver': p = mat('persim', (.24, .055, .018), .15, coat=1, bump=.05, scale=20, c2=(.12, .025, .01), kind='wave'); ball(p, .2, (0, 0, .13), (1.15, .95, .65)); box(st, (.2, .012, .13), (-.02, -.185, .12), .01); [rod(GOLD(), .01, .006, (x, -.193, z), (PI / 2, 0, 0)) for x in (-.08, .04) for z in (.08, .16)]; tube(p, [(.16, 0, .16), (.24, 0, .28), (.27, 0, .36)], .035); tube(st, [(.26, 0, .33), (.5, 0, .95), (.6, 0, 1.2)], .014); tube(g, [(.6, 0, 1.2), (.75, 0, 1.6)], .025); return
    if k == 'irons':
        for i in range(7): x = i * .15 - .45; a = .06 * (i - 3); tube(st, [(x, 0, .1), (x + a * .4, 0, .7), (x + a * .8, 0, 1.1)], .011); tube(g, [(x + a * .8, 0, 1.1), (x + a * 1.1, 0, 1.45)], .019); box(st, (.15, .03 + .004 * i, .1 + .006 * i), (x - .06, -.02, .06), .014, (-.25 - i * .07, .25, 0)); [box(BLACK(), (.09, .002, .003), (x - .065, -.038 - i * .002, .04 + j * .014), 0, (-.25 - i * .07, .25, 0)) for j in range(4)]
        return
    m = mat('stand', (.85, .84, .8), .5, bump=.25, scale=120); n = mat('navyl', (.03, .06, .16), .5, bump=.25, scale=120); lathe(m, [(0, 0), (.17, 0), (.18, .04), (.17, .5), (.185, .98), (.2, 1.08), (.19, 1.1), (.17, 1.06), (0, 1.04)]); torus(n, .19, .022, (0, 0, 1.05)); lathe(n, [(.184, .02), (.187, .1), (.183, .16)]); soft(n, (.24, .5, .12), (0, -.18, .42), (PI / 2, 0, 0), .4, .01); [tube(BLACK(), [(s * .05, .16, .95), (s * .3, .5, .02)], .012) for s in (-1, 1)]; tube(n, [(.18, 0, .9), (.36, -.05, .7), (.32, -.05, .4), (.18, 0, .25)], .03)
    [(tube(st, [(x, y, 1), (x * 1.2, y, 1.3)], .009), box(st if i % 2 else BLACK(), (.1, .04, .06), (x * 1.2 + .03, y, 1.33), .02, (0, .3, i))) for i, (x, y) in enumerate(((-.09, .06), (0, .1), (.09, .05), (-.05, -.08), (.06, -.07)))]


def game():
    m = mat('lid', (.32, .02, .03), .4, coat=.4); box(m, (.95, .95, .15), (0, 0, .13), .012); box(CARD(), (.93, .93, .08), (0, 0, .04), .008); g = GOLD(); text(WHITE(), 'EMPIRE!', .2, (0, .24, .206)); [box(mat('tw%d' % (i % 3), [(.05, .12, .25), (.75, .55, .2), (.6, .62, .65)][i % 3], .4), (.075, .004 + h, .003), (-.33 + i * .083, -.33 + h / 2, .207), 0) for i, h in enumerate((.16, .3, .22, .42, .52, .36, .26, .34, .14))]; [box(g, (.88 if a else .008, .008 if a else .88, .002), (0, s * .44, .206) if a else (s * .44, 0, .206), 0) for s in (-1, 1) for a in (0, 1)]
    w = WHITE(); [(box(w, (.09, .09, .09), p, .016, r), [ball(BLACK(), .009, (p[0] + u, p[1] + v, p[2] + .045), (1, 1, .3), n=12) for u, v in ((-.02, -.02), (.02, .02), (0, 0))]) for p, r in (((.36, -.6, .045), (0, 0, .4)), ((.22, -.63, .045), (0, 0, -.2)))]


def coat(c, long=True):
    m = mat('wool' + str(c[0]), c, .92, bump=.6, scale=240, sheen=.5); [soft(m, (.66, .84, .1), (0, 0, .05 + i * .075), puff=.12, wob=.012, seed=i * 3) for i in range(3)]; [soft(m, (.17, .5, .035), (s * .13, .1, .285), (0, s * -.12, s * .3), .3, .006, s) for s in (-1, 1)]; torus(m, .13, .03, (0, .37, .275), sc=(1.1, .5, .8)); [rod(mat('horn', (.06, .03, .015), .3, coat=.5), .022, .01, (.05 if i % 2 else -.05, -.13 - .11 * (i // 2), .272)) for i in range(4)]; box(mat('lab', (.8, .75, .6), .7), (.1, .04, .004), (0, .37, .27), 0)


def cash():
    p = mat('bill', (.42, .5, .36), .8, c2=(.56, .62, .48), scale=24); b = mat('band', (.8, .62, .2), .6)
    for i, (x, y, z, r) in enumerate(((0, 0, .09, .05), (.03, .02, .27, -.08), (-.02, -.01, .45, .14))):
        box(p, (.95, .4, .16), (x, y, z), .01, (0, 0, r)); [box(mat('edge', (.3, .38, .26), .9), (.955, .405, .002), (x, y, z + .08 - .02 * k), 0, (0, 0, r)) for k in range(1, 8)]; box(b, (.15, .412, .166), (x, y, z), .004, (0, 0, r)); R = Matrix.Rotation(r, 3, 'Z'); q = Vector((x, y, z)) + R @ Vector((.28, 0, .082)); torus(mat('ink', (.1, .2, .1), .8), .1, .006, tuple(q), sc=(1, 1.25, .2)); text(mat('ink'), '100', .09, tuple(Vector((x, y, z)) + R @ Vector((-.3, 0, .081))), (0, 0, r))


def jewels(): torus(GOLD(), .26, .03, (-.16, 0, .03)); torus(GOLD(), .2, .022, (.17, -.08, .06), (.25, .1, 0)); [ball(mat('pearl', (.9, .86, .8), .18, coat=1), .045, (math.cos(a) * .3 + .06, math.sin(a) * .22 + .12, .05), n=20) for a in [TAU * i / 21 for i in range(21)]]; lathe(mat('dia', (.95, .97, 1), .02, trans=.6, coat=1), [(0, -.07), (.1, .02), (.07, .05), (0, .05)], (.18, -.2, .13), n=8); lathe(mat('ruby', (.55, .004, .02), .03, trans=.7, coat=1), [(0, -.07), (.1, .02), (.07, .05), (0, .05)], (-.13, -.18, .09), n=8)
def cigs(): w = WHITE(); r = mat('pack', (.08, .1, .3), .35, coat=.5); box(r, (.4, .16, .56), (0, 0, .28), .012); box(w, (.38, .14, .06), (0, 0, .57), .004); [(rod(w, .024, .3, (x, y, .66 + d)), rod(mat('filt', (.75, .45, .18), .8), .0245, .1, (x, y, .77 + d))) for x, y, d in ((-.1, 0, .0), (-.04, .02, .04), (.03, 0, -.02))]; box(GOLD(), (.402, .162, .02), (0, 0, .42), .002); text(WHITE(), 'NORTH', .09, (0, -.082, .28), (PI / 2, 0, 0)); text(WHITE(), 'PIER', .09, (0, -.082, .18), (PI / 2, 0, 0))
def cigars(): b = mat('cbox', (.3, .13, .05), .4, coat=.4, bump=.1, scale=12, kind='wave', c2=(.2, .08, .03)); box(b, (.95, .62, .16), (0, 0, .08), .01); box(CARD(), (.9, .57, .02), (0, 0, .155), 0); box(b, (.95, .03, .62), (0, .33, .44), .008, (-.25, 0, 0)); [(rod(mat('leaf', (.17, .075, .03), .75, bump=.5, scale=40), .05, .54, (-.36 + i * .103, 0, .19), (PI / 2, 0, 0), .5), rod(GOLD(), .0515, .06, (-.36 + i * .103, -.1, .19), (PI / 2, 0, 0), 0)) for i in range(8)]


def zipbag(m, kind):
    soft(mat('poly', (.93, .95, .97), .12, trans=.9), (.6, .74, .14), (0, 0, .08), puff=.6, wob=.02, seed=4); box(mat('zip', (.75, .2, .15), .4), (.58, .02, .014), (0, .33, .08), .004); R = random.Random(8)
    if kind == 'bud': [ball(m, R.uniform(.05, .085), (R.uniform(-.2, .2), R.uniform(-.27, .15), R.uniform(.05, .13)), (1, 1.3, .9), (R.random(), R.random(), R.random()), 24) for i in range(26)]
    elif kind == 'powder': soft(m, (.5, .42, .1), (0, -.1, .08), puff=.7, wob=.03, seed=1)
    elif kind == 'shard': [lathe(m, [(0, -.05), (.03, -.02), (.028, .04), (0, .06)], (R.uniform(-.2, .2), R.uniform(-.27, .1), R.uniform(.05, .13)), (R.random() * 3, R.random() * 3, 0), 5) for i in range(60)]
    elif kind == 'cap': [(lathe(m, [(.09, 0), (.08, .035), (.045, .06), (0, .067)], (x, y, .09), (R.random() * 1.2, R.random() * .6, 0), 24), tube(mat('stem', (.75, .68, .55), .8), [(x, y, .09), (x + .03, y - .08, .07), (x + .02, y - .14, .07)], .018)) for x, y in ((-.15, .08), (.05, .12), (.17, -.02), (-.1, -.1), (.08, -.14))]
def pills(): o = mat('amber', (.85, .3, .03), .1, trans=.85); lathe(o, [(0, 0), (.19, 0), (.2, .02), (.2, .5), (.17, .54), (.17, .58)], n=64); lathe(WHITE(), [(.21, .53), (.215, .54), (.215, .66), (.2, .68), (0, .68)]); lathe(mat('plab', (.9, .9, .88), .7), [(.2025, .1), (.2025, .42)]); box(BLACK(), (.12, .004, .012), (0, -.204, .33), 0); box(BLACK(), (.16, .004, .012), (0, -.204, .28), 0); R = random.Random(2); [rod(WHITE(), .035, .025, (R.uniform(.1, .42), R.uniform(-.42, -.24), .015), (0, 0, 0), .3) for i in range(6)]
def tabs(): box(mat('foil', (.6, .61, .63), .25, 1), (.72, .72, .006), (0, 0, .003), .002); C = [(.7, .1, .4), (.1, .4, .7), (.9, .6, .1), (.2, .6, .3)]; [box(mat('tb%d' % ((i + j) % 4), C[(i + j) % 4], .85), (.1, .1, .004), (-.275 + i * .11, -.275 + j * .11, .009), .001) for i in range(6) for j in range(6)]
def medkit(): r = mat('medr', (.03, .22, .1), .35, coat=.4); w = WHITE(); box(r, (.86, .34, .56), (0, 0, .3), .06); box(BLACK(), (.862, .342, .012), (0, 0, .34), 0); tube(BLACK(), [(-.16, 0, .57), (-.14, 0, .68), (.14, 0, .68), (.16, 0, .57)], .025); rod(w, .17, .01, (0, -.172, .28), (PI / 2, 0, 0)); [box(r, s, (0, -.18 - i * .0008, .28), .0005) for i, s in enumerate( ((.2, .006, .065), (.065, .006, .2)))]; [box(STEEL(), (.07, .02, .07), (s * .28, -.172, .36), .008) for s in (-1, 1)]
def vest(): m = mat('kev', (.03, .033, .03), .85, bump=.5, scale=380); soft(m, (.62, .7, .16), (0, 0, .4), (PI / 2, 0, 0), .25, .012, 1); [box(m, (.13, .1, .34), (s * .2, 0, .82), .03, (0, s * .12, 0)) for s in (-1, 1)]; [box(RUB(), (.56, .014, .03), (0, -.092, .2 + i * .085), .004) for i in range(4)]; [soft(m, (.15, .2, .08), (x, -.12, .2), (PI / 2, 0, 0), .3, .005) for x in (-.18, 0, .18)]; box(mat('patch', (.5, .5, .48), .8), (.26, .01, .07), (0, -.095, .62), .004)
def skimask(): m = mat('knit', (.02, .02, .024), .95, bump=.9, scale=26, kind='wave', sheen=.3); lathe(m, [(.19, 0), (.2, .1), (.21, .25), (.255, .42), (.265, .58), (.235, .73), (.15, .85), (.05, .895), (0, .9)], sc=(.86, 1, 1)); k = mat('hole2', (.004, .004, .004), 1); [(ball(k, .05, (s * .085, -.245, .56), (1.15, .35, .75)), torus(m, .055, .012, (s * .085, -.255, .56), (PI / 2, 0, 0), (1.15, .75, 1))) for s in (-1, 1)]; ball(k, .05, (0, -.235, .38), (1.3, .3, .5)); torus(m, .06, .012, (0, -.245, .38), (PI / 2, 0, 0), (1.25, .5, 1))
def laptop(): a = mat('alu2', (.55, .56, .58), .3, .9); box(a, (.95, .65, .03), (0, 0, .015), .012); box(BLACK(), (.8, .27, .004), (0, .1, .031), .01); [box(mat('keyc', (.03, .03, .033), .6), (.052, .045, .006), (-.36 + i * .06, .205 - j * .053, .034), .004, seg=2) for i in range(13) for j in range(5)]; box(mat('pad', (.48, .49, .51), .35, .8), (.3, .18, .002), (0, -.2, .031), .004); R = Matrix.Rotation(-.28, 3, 'X'); box(a, (.95, .018, .62), (0, .42, .32), .008, (-.28, 0, 0)); box(BLACK(), (.93, .004, .6), (0, .409, .318), .006, (-.28, 0, 0)); box(mat('scrl', (.05, .12, .4), .4, c2=(.75, .25, .4), scale=1.6, emit=0), (.89, .003, .54), (0, .405, .321), .003, (-.28, 0, 0))
def curve(P, k=6):
    """a round line through the points"""
    o = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(0, i - 1)], P[i], P[i + 1], P[min(len(P) - 1, i + 2)]
        for j in range(k): t = j / k; o.append(tuple(.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3) for q in (0, 1)))
    return o + [P[-1]]


def vase(): lathe(mat('glz', (.02, .17, .2), .12, coat=1, c2=(.04, .32, .33), scale=3), [(0, 0), (.13, 0)] + curve([(.15, .03), (.24, .2), (.27, .36), (.22, .52), (.11, .66), (.09, .76), (.12, .84)]) + [(.11, .845), (.08, .77), (.09, .67), (0, .5)], n=96)
def _vase0(): lathe(mat('glz', (.02, .17, .2), .12, coat=1, c2=(.04, .32, .33), scale=3), [(0, 0), (.13, 0), (.15, .03), (.24, .2), (.27, .36), (.22, .52), (.11, .66), (.09, .76), (.12, .84), (.11, .845), (.08, .77), (.09, .67), (0, .5)], n=96)
def lamp(): lathe(GOLD(), [(0, 0), (.2, 0), (.2, .03), (.06, .06)] + curve([(.03, .1), (.07, .2), (.09, .3), (.06, .42), (.02, .5)]) + [(.02, .62), (0, .62)]); lathe(mat('shade', (.95, .82, .6), .9, emit=.9, bump=.2, scale=300), [(.3, .52), (.19, .88), (.187, .88), (.297, .52)]); [torus(GOLD(), r, .006, (0, 0, z)) for r, z in ((.3, .52), (.19, .88))]
def tin(c): b = mat('can' + str(c[0]), c, .4, .3); lathe(b, [(0, 0), (.17, 0), (.18, .02), (.18, .6), (.15, .64), (0, .65)]); lathe(WHITE(), [(.182, .2), (.182, .26)]); rod(STEEL(), .06, .12, (0, 0, .71)); box(STEEL(), (.05, .1, .02), (0, -.06, .77), .006); box(STEEL(), (.05, .02, .4), (0, -.2, .57), .006, (-.08, 0, 0)); torus(STEEL(), .06, .009, (.12, 0, .75), (PI / 2, 0, 0))


WR = '/home/runner/workspace/.config/blender/4.2/extensions/.user/user_default/mpfb/data/clothes/'
ARMS = os.path.join(HERE, '..', '..', 'assets', 'models', 'arms')


def worn(d, part=None, tint=None, rough=.85, cut=None):
    """a garment off the wardrobe's own model, on nobody. part: 'top' | 'low' of a whole outfit, 'shoe' leaves the sock out"""
    f = os.path.join(WR, d); obj = next(x for x in os.listdir(f) if x.endswith('.obj')); before = set(bpy.data.objects); bpy.ops.wm.obj_import(filepath=os.path.join(f, obj)); o = (set(bpy.data.objects) - before).pop()
    pics = [x for x in os.listdir(f) if x.lower().endswith(('.png', '.jpg'))]; dif = next((x for x in pics if 'diffuse' in x.lower()), None) or next(x for x in pics if 'norm' not in x.lower() and '_ao' not in x.lower() and 'bump' not in x.lower()); nrm = next((x for x in pics if 'norm' in x.lower()), None)
    m = bpy.data.materials.new(d); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N['Principled BSDF']; b.inputs['Roughness'].default_value = rough; b.inputs['Sheen Weight'].default_value = .15; t = N.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.join(f, dif)); src = t.outputs[0]
    if tint: h = N.new('ShaderNodeMix'); h.data_type = 'RGBA'; h.blend_type = 'MULTIPLY'; h.inputs[0].default_value = 1; h.inputs[7].default_value = (*tint, 1); L.new(src, h.inputs[6]); src = h.outputs[2]
    L.new(src, b.inputs['Base Color']); L.new(t.outputs[1], b.inputs['Alpha'])
    if nrm: q = N.new('ShaderNodeTexImage'); q.image = bpy.data.images.load(os.path.join(f, nrm)); q.image.colorspace_settings.name = 'Non-Color'; w = N.new('ShaderNodeNormalMap'); L.new(q.outputs[0], w.inputs[1]); L.new(w.outputs[0], b.inputs['Normal'])
    if part:
        bm = bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); seen = set(); kill = []
        for v in bm.verts:
            if v in seen: continue
            isl = []; st = [v]; seen.add(v)
            while st:
                a = st.pop(); isl.append(a)
                for e in a.link_edges:
                    c = e.other_vert(a)
                    if c not in seen: seen.add(c); st.append(c)
            hi = max(a.co.y for a in isl); lo = min(a.co.y for a in isl); print('ISL', d, len(isl), round(lo, 2), round(hi, 2), flush=True)
            if (part == 'top') != (hi > 3.2) if part != 'shoe' else hi > -6.6: kill += isl
        bmesh.ops.delete(bm, geom=kill, context='VERTS')
        if part == 'shoe':   # the pair side by side
            near = min(abs(v.co.x) for v in bm.verts)
            for v in bm.verts: v.co.x -= math.copysign(near - .06, v.co.x)
        if cut is not None: bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().y < cut], context='FACES')
        bm.to_mesh(o.data); bm.free()
    o.data.materials.clear(); o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True; p.material_index = 0
    q = o.modifiers.new('s', 'SUBSURF'); q.levels = q.render_levels = 1; return o


def kicks(leather, sole=(.8, .79, .76), rough=.5):
    """the city's own sneaker (make-sneakers.mjs), a pair, one turned a little"""
    f = os.path.join(HERE, '..', '..', 'scratch', 'office-look3'); before = set(bpy.data.objects); bpy.ops.wm.obj_import(filepath=os.path.join(f, 'out', 'sneakers.obj')); o = (set(bpy.data.objects) - before).pop()
    m = bpy.data.materials.new('kick'); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N['Principled BSDF']; b.inputs['Roughness'].default_value = rough
    t = N.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(os.path.abspath(os.path.join(f, 'assets', 'sim', 'wear', 'sneakers.jpg'))); q = N.new('ShaderNodeTexImage'); q.image = bpy.data.images.load(os.path.abspath(os.path.join(f, 'assets', 'sim', 'wear', 'sneakers_n.jpg'))); q.image.colorspace_settings.name = 'Non-Color'; w = N.new('ShaderNodeNormalMap'); L.new(q.outputs[0], w.inputs[1]); L.new(w.outputs[0], b.inputs['Normal'])
    c = N.new('ShaderNodeTexCoord'); sp = N.new('ShaderNodeSeparateXYZ'); L.new(c.outputs['UV'], sp.inputs[0]); g = N.new('ShaderNodeMath'); g.operation = 'GREATER_THAN'; g.inputs[1].default_value = .292; L.new(sp.outputs[1], g.inputs[0])
    pick = N.new('ShaderNodeMix'); pick.data_type = 'RGBA'; pick.inputs[6].default_value = (*sole, 1); pick.inputs[7].default_value = (*leather, 1); L.new(g.outputs[0], pick.inputs[0]); mul = N.new('ShaderNodeMix'); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs[0].default_value = 1; L.new(pick.outputs[2], mul.inputs[6]); L.new(t.outputs[0], mul.inputs[7]); L.new(mul.outputs[2], b.inputs['Base Color'])
    o.data.materials.clear(); o.data.materials.append(m)
    near = min(abs(v.co.x) for v in o.data.vertices)
    for v in o.data.vertices: v.co.x -= math.copysign(near - .012, v.co.x)
    for p in o.data.polygons: p.use_smooth = True
    return o


def arm(n):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(ARMS, n + '.glb')); return set(bpy.data.objects) - before



G = {'crowns': (lambda: book((.16, .015, .03), 'CROWNS|A HISTORY', 1), (.35, -1, 1.5)), 'longroad': (lambda: book((.03, .1, .14), 'THE LONG|ROAD', 1), (.35, -1, 1.5)), 'nightcity': (lambda: book((.012, .012, .02), 'NIGHT|CITY', 1), (.35, -1, 1.5)), 'signet': (lambda: ring(0), (.5, -1, .7)), 'emerald': (lambda: ring(1), (.5, -1, .6)), 'watch': (watch, (.45, -.8, 1.3)), 'pendant': (pendant, (.15, -.5, 1.4)),
     'phone': (lambda: slab(.42, .86, .045, .06, ((.08, .02, .3), (.9, .35, .3)), 4), (.5, -.9, 1.5)), 'tablet': (lambda: slab(.78, 1.02, .04, .05, ((.02, .2, .3), (.2, .7, .6)), 5), (.4, -.9, 1.5)), 'headphones': (headphones, (.8, -1, .45)), 'laptop': (laptop, (.5, -1, .6)), 'basketball': (lambda: sphereball('basket'), (.5, -1, .5)), 'football': (lambda: sphereball('foot'), (.35, -1, .7)), 'racket': (racket, (.25, -.6, 1.4)), 'dumbbells': (dumbbells, (.7, -1, .6)),
     'robot': (robot, (.5, -1, .3)), 'blocks': (blocks, (.4, -1, .45)), 'teddy': (teddy, (.35, -1, .25)), 'game': (game, (.4, -1, 1.1)), 'cologne': (cologne, (.45, -1, .3)), 'holdall': (lambda: bag(LEA(), mat('leatherd', (.07, .025, .012), .4, coat=.2)), (.4, -1, .4)), 'duffel': (lambda: bag(mat('nylb', (.02, .022, .024), .8, bump=.4, scale=420), RUB(), (1.1, .46, .46)), (.4, -1, .4)), 'backpack': (backpack, (.4, -1, .3)), 'cushions': (cushions, (.2, -1, .35)), 'lamp': (lamp, (.3, -1, .25)), 'vase': (vase, (.3, -1, .3)),
     'cap': (cap, (.6, -1, .4)), 'glove': (glove, (.1, -.4, 1.4)), 'balls': (lambda: golf('balls'), (.3, -1, .5)), 'driver': (lambda: golf('driver'), (-.4, -1, .3)), 'irons': (lambda: golf('irons'), (.2, -1, .15)), 'standbag': (lambda: golf('bag'), (.7, -1, .3)), 'overcoat': (lambda: coat((.42, .24, .1)), (.35, -1, 1.2)), 'cash': (cash, (.5, -1, .7)), 'jewels': (jewels, (.2, -.8, 1)), 'cigarettes': (cigs, (.5, -1, .3)), 'cigars': (cigars, (.45, -1, .6)), 'weed': (lambda: zipbag(mat('bud', (.1, .2, .04), .95, bump=1, scale=40, c2=(.25, .3, .08)), 'bud'), (.15, -.6, 1.4)), 'powder': (lambda: zipbag(mat('pow', (.9, .9, .88), .95), 'powder'), (.15, -.6, 1.4)), 'shards': (lambda: zipbag(mat('shd', (.65, .85, .95), .05, trans=.5), 'shard'), (.15, -.6, 1.4)), 'mushrooms': (lambda: zipbag(mat('capm', (.45, .25, .1), .8, c2=(.6, .4, .2), scale=6), 'cap'), (.15, -.6, 1.4)), 'pills': (pills, (.4, -1, .5)), 'tabs': (tabs, (.25, -.7, 1.4)),
     'medkit': (medkit, (.45, -1, .35)), 'vest': (vest, (.35, -1, .2)), 'mask': (skimask, (.35, -1, .12)), 'smoke': (lambda: tin((.2, .24, .16)), (.5, -1, .35)), 'flash': (lambda: tin((.35, .36, .38)), (.5, -1, .35)),
     'jacket': (lambda: worn('male_casualsuit05', 'top'), (.35, -1, .08)), 'jeans': (lambda: worn('male_casualsuit03', 'low'), (.35, -1, .05)), 'knit': (lambda: worn('toigo_fisherman_sweater'), (.3, -1, .08)), 'polo': (lambda: worn('namuhekam_male_polo_shirt'), (.3, -1, .08)), 'shirt': (lambda: worn('male_casualsuit01', 'top', cut=1.75), (.3, -1, .08)), 'dress': (lambda: worn('toigo_halter_dress_midi'), (.3, -1, .06)),
     'sneakers': (lambda: kicks((.82, .81, .78)), (1, -.8, .75)), 'hightops': (lambda: kicks((.5, .03, .03)), (1, -.8, .75)), 'runners': (lambda: kicks((.42, .25, .13), rough=.95), (1, -.8, .75))}
G.update({k: (lambda k=k: arm(k), (1, -.35, .3)) for k in ('g_vesper', 'g_stagg', 'g_sheriff', 'g_wasp', 'g_porter', 'g_ranger', 'g_longview', 'm_bat', 'm_crowbar', 'm_torch')})


def light(k, loc, e, size, c=(1, 1, 1)):
    d = bpy.data.lights.new(k, 'AREA'); d.energy = e; d.size = size; d.color = c; o = bpy.data.objects.new(k, d); o.location = loc; o.rotation_euler = (-Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o); return o


cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); S.collection.objects.link(cam); S.camera = cam; cam.data.lens = 85
KEEP = {cam, light('k', (-2.2, -2.6, 3.4), 92, 1.4, (1, .95, .88)), light('f', (3, -2, 1.2), 22, 2.4, (.8, .9, 1)), light('r', (1.2, 3, 2.4), 105, 1.2, (.9, .95, 1))}
for n, (f, d) in G.items():
    if A and n not in A: continue
    try: f()
    except Exception as e: import traceback; traceback.print_exc(); print('BAD', n, e, flush=True)
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); P = []; O = [o for o in bpy.data.objects if o not in KEEP]
    for o in [o for o in O if o.type in ('MESH', 'CURVE', 'FONT')]: q = o.evaluated_get(dg); me = q.to_mesh(); st = max(1, len(me.vertices) // 400); P += [o.matrix_world @ me.vertices[i].co for i in range(0, len(me.vertices), st)]; q.to_mesh_clear()
    if P:
        c = sum((Vector((min(p[i] for p in P), max(p[i] for p in P))[j] for i in range(3)) for j in (0, 1)), Vector()) / 2 if 0 else Vector([(min(p[i] for p in P) + max(p[i] for p in P)) / 2 for i in range(3)]); R = Vector(d).normalized(); q = R.to_track_quat('Z', 'Y'); inv = q.inverted(); L = [inv @ (p - c) for p in P]; mid = Vector([(min(p[i] for p in L) + max(p[i] for p in L)) / 2 for i in (0, 1)] + [0]); r = max(max(abs(p[i] - mid[i]) for p in L) for i in (0, 1)); k = max(p.length for p in L); c = c + q @ mid
        s = 1 / k * .62; piv = bpy.data.objects.new('piv', None); S.collection.objects.link(piv)
        for o in O:
            if o.parent is None: o.parent = piv
        piv.scale = (s, s, s); piv.location = -c * s; cam.rotation_euler = q.to_euler(); cam.location = R * (r * s * 1.1 / math.tan(cam.data.angle / 2) + k * s * .35); S.render.filepath = os.path.join(OUT, n + '.png'); bpy.ops.render.render(write_still=True); print('PIC', n, flush=True); O.append(piv)
    for o in O: bpy.data.objects.remove(o)
