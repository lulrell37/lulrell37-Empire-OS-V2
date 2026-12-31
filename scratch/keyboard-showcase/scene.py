"""The 3D side of the keyboard showcase: a phone whose screen is the real app, and the app's own keys as physical keycaps.

  blender -b --python scene.py -- <shot> <first> <last> [percent] [samples] [out folder]

Everything is a function of the frame number (24 a second, 12 frames a beat). Phone space: the screen lies in XY, 200 screen
pixels to a unit, facing +Z. WORK holds sym.png, sym_rects.json and screens/<shot>/ made by timeline.py.
"""
import bpy, bmesh, json, math, os, random, sys, time
from mathutils import Vector, Matrix, Euler, Quaternion

WORK = os.environ.get('WORK', '/tmp/work')
A = sys.argv[sys.argv.index('--') + 1:]
SHOT, F0, F1 = A[0], int(A[1]), int(A[2])
PCT, SPP = int(A[3]) if len(A) > 3 else 100, int(A[4]) if len(A) > 4 else 32
OUT = A[5] if len(A) > 5 else WORK + '/frames'
GOLD = (.80, .52, .20)
S = 200.0
px = lambda x, y, z=0: Vector(((x - 720) / S, (1560 - y) / S, z))

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene


# ---- numbers ----
def ease(u): u = max(0, min(1, u)); return u * u * u * (u * (6 * u - 15) + 10)
def out(u): u = max(0, min(1, u)); return 1 - (1 - u) ** 4
def back(u):
    u = max(0, min(1, u)); c = 1.25
    return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2
def span(f, a, b): return (f - a) / (b - a)
def mix(a, b, u): return a + (b - a) * u


def path(f, ks):
    """Value(s) at f through [(frame, (values...)), ...]: a smooth curve that starts and ends at its own speed (Catmull-Rom)."""
    if f <= ks[0][0]:
        (f0, a), (f1, b) = ks[0], ks[1]; u = (f - f0) / (f1 - f0); return [x + (y - x) * u * .5 for x, y in zip(a, b)]
    for i in range(len(ks) - 1):
        if f <= ks[i + 1][0] or i == len(ks) - 2:
            break
    (f0, a), (f1, b) = ks[i], ks[i + 1]; u = min((f - f0) / (f1 - f0), 1.2)
    def slope(j):
        if j == 0: p, q = 0, 1
        elif j == len(ks) - 1: p, q = j - 1, j
        else: p, q = j - 1, j + 1
        return [(y - x) / (ks[q][0] - ks[p][0]) for x, y in zip(ks[p][1], ks[q][1])]
    m0, m1, d = slope(i), slope(i + 1), f1 - f0
    h = (2 * u ** 3 - 3 * u * u + 1, u ** 3 - 2 * u * u + u, -2 * u ** 3 + 3 * u * u, u ** 3 - u * u)
    return [h[0] * p + h[1] * d * s + h[2] * q + h[3] * d * t for p, s, q, t in zip(a, m0, b, m1)]


# ---- materials ----
def mat(name, base=(0, 0, 0), rough=.4, metal=0, coat=0, emit=None, strength=0, spec=.5):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*base, 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .08
    b.inputs['Specular IOR Level'].default_value = spec
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = strength
    return m


def image(path_, name=None):
    i = bpy.data.images.load(path_, check_existing=True)
    if name: i.name = name
    return i


def capmat(img, name, glow=1.5, metal=0, rough=.36):
    """A keycap's top: the app's own picture of the key, its letter lit from inside."""
    m = mat(name, rough=rough, metal=metal, coat=.35); t = m.node_tree; b = t.nodes['Principled BSDF']
    i = t.nodes.new('ShaderNodeTexImage'); i.image = img; i.extension = 'EXTEND'
    r = t.nodes.new('ShaderNodeMapRange'); bw = t.nodes.new('ShaderNodeRGBToBW')
    r.inputs['From Min'].default_value = .10; r.inputs['From Max'].default_value = .45; r.inputs['To Max'].default_value = glow
    t.links.new(i.outputs['Color'], b.inputs['Base Color']); t.links.new(i.outputs['Color'], bw.inputs[0]); t.links.new(bw.outputs[0], r.inputs['Value'])
    t.links.new(i.outputs['Color'], b.inputs['Emission Color'])
    if not metal: t.links.new(r.outputs[0], b.inputs['Emission Strength'])
    return m


GOLDM = mat('gold', GOLD, .24, 1); DARK = mat('dark', (.018, .016, .013), .32, .6, .4)
FRAME = mat('frame', (.10, .088, .072), .27, 1); GLASS = mat('glass', (.002, .002, .002), .035, 0, 1)
FLOOR = mat('floor', (.006, .0055, .005), .22, 0, 0, spec=.6)


# ---- shapes ----
def outline(x0, y0, x1, y1, r, n=7):
    c = [(x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180), (x1 - r, y0 + r, 270)]
    return [(cx + r * math.cos(math.radians(a + 90 * i / n)), cy + r * math.sin(math.radians(a + 90 * i / n))) for cx, cy, a in c for i in range(n + 1)]


def loft(name, rect, r, rings, mats, topmat=0, sidemat=1, uv=None, n=7):
    """A rounded box: rings = [(inset, z), ...] from the bottom up; the last ring is closed with a flat top."""
    x0, y0, x1, y1 = rect; bm = bmesh.new(); prev = None; faces = []
    for ins, z in rings:
        vs = [bm.verts.new((x, y, z)) for x, y in outline(x0 + ins, y0 + ins, x1 - ins, y1 - ins, max(r - ins, .004), n)]
        if prev:
            for i in range(len(vs)):
                f = bm.faces.new((prev[i], prev[(i + 1) % len(vs)], vs[(i + 1) % len(vs)], vs[i])); f.material_index = sidemat; f.smooth = True
        else: f = bm.faces.new(vs[::-1]); f.material_index = sidemat
        prev = vs
    top = bm.faces.new(prev); top.material_index = topmat
    if uv:
        l = bm.loops.layers.uv.new()
        for f in bm.faces:
            for q in f.loops: q[l].uv = uv(q.vert.co)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o


def plane(name, w, h, m, uv=True):
    me = bpy.data.meshes.new(name); me.from_pydata([(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)], [], [(0, 1, 2, 3)])
    l = me.uv_layers.new()
    for i, c in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))): l.data[i].uv = c
    me.materials.append(m); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o


CAP = .34       # how tall a keycap stands


def caps(which='sym', height=CAP):
    """The keys of one page of the keyboard as separate keycaps, each with its origin at its own middle."""
    img = image(f'{WORK}/{which}.png'); tm, em = capmat(img, 'cap'), capmat(img, 'enter', 0, 1, .3); hot = capmat(img, 'hot', 2.6)
    res = []
    for q in sorted(json.load(open(f'{WORK}/{which}_rects.json')), key=lambda q: (q[1] // 20, q[0])):
        a, b = px(q[0] + 1, q[3] - 1), px(q[2] - 1, q[1] + 1); c = (a + b) / 2; w, h = (b - a) / 2, 0
        arrow = 2660 < q[1] < 2680; enter = q[0] > 1200 and q[1] > 2800
        o = loft('k', (a.x - c.x, a.y - c.y, b.x - c.x, b.y - c.y), .105, [(-.028, 0), (-.022, height * .45), (0, height - .075), (.012, height - .03), (.034, height - .008), (.062, height)],
                 [hot if arrow else em if enter else tm, GOLDM if arrow or enter else DARK], uv=lambda v: ((v.x + c.x) / 7.2 + .5, (v.y + c.y) / 15.6 + .5))
        o['arrow'], o['enter'], o['row'] = arrow, enter, (q[1] - 2249) // 140
        o['home'] = tuple(c); o.location = c; res.append(o)
    return res


def phone():
    """The phone, its screen dark: the picture is laid in afterwards at full sharpness (grade.py), through the `scr` mask."""
    body = loft('body', (-3.80, -8.0, 3.80, 8.0), .62, [(.16, -.82), (.05, -.78), (0, -.68), (0, -.14), (.05, -.045), (.10, -.03)], [GLASS, FRAME], n=16)
    m = mat('screen', (.0015, .0015, .0015), .03, 0, 1); m.node_tree.nodes['Principled BSDF'].inputs['Coat Roughness'].default_value = .02
    a = m.node_tree.nodes.new('ShaderNodeOutputAOV'); a.aov_name = 'scr'; a.inputs['Value'].default_value = 1      # where the screen shows: grade.py puts the picture there
    g = loft('glass', (-3.66, -7.86, 3.66, 7.86), .50, [(0, -.05), (0, -.012), (.012, 0)], [m, GLASS], uv=lambda v: (v.x / 7.2 + .5, v.y / 15.6 + .5), n=16)
    bpy.ops.mesh.primitive_cylinder_add(radius=.10, depth=.004, location=(0, 7.42, .003), vertices=48); bpy.context.object.data.materials.append(mat('hole', (0, 0, 0), .1))
    for y, h in ((3.2, 1.7), (1.1, .9)):
        k = loft('side', (3.78, y - h / 2, 3.86, y + h / 2), .035, [(0, -.52), (0, -.30)], [FRAME, FRAME]); k.name = 'button'
    return m


def light(name, loc, aim, size, power, color=(1, 1, 1)):
    """A softbox whose light falls off to its edges, so what shows in the glass is a glow and not a white board."""
    l = bpy.data.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = size; l.energy = power; l.color = color
    l.use_nodes = True; t = l.node_tree; e = t.nodes['Emission']; g = t.nodes.new('ShaderNodeNewGeometry'); xyz = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Parametric'], xyz.inputs[0])
    def hump(o):                                                       # (4 v (1 - v)) ^ 1.6
        n = [t.nodes.new('ShaderNodeMath') for _ in range(4)]
        n[0].operation = 'SUBTRACT'; n[0].inputs[0].default_value = 1; t.links.new(o, n[0].inputs[1])
        n[1].operation = 'MULTIPLY'; t.links.new(o, n[1].inputs[0]); t.links.new(n[0].outputs[0], n[1].inputs[1])
        n[2].operation = 'MULTIPLY'; n[2].inputs[1].default_value = 4; t.links.new(n[1].outputs[0], n[2].inputs[0])
        n[3].operation = 'POWER'; n[3].inputs[1].default_value = 1.6; t.links.new(n[2].outputs[0], n[3].inputs[0]); return n[3].outputs[0]
    m = t.nodes.new('ShaderNodeMath'); m.operation = 'MULTIPLY'; t.links.new(hump(xyz.outputs[0]), m.inputs[0]); t.links.new(hump(xyz.outputs[1]), m.inputs[1])
    q = t.nodes.new('ShaderNodeMath'); q.operation = 'MULTIPLY'; q.inputs[1].default_value = 2.2; t.links.new(m.outputs[0], q.inputs[0]); t.links.new(q.outputs[0], e.inputs['Strength'])
    o = bpy.data.objects.new(name, l); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o


def floor(z=-.86, size=120):
    o = plane('floor', size, size, FLOOR); o.location = (0, 0, z); return o


def dust(n, box, r=(.008, .03), seed=3, strength=5):
    rnd = random.Random(seed); m = mat('dust', emit=(1, .72, .36), strength=strength); res = []
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1); me = bpy.context.object.data; me.materials.append(m); bpy.data.objects.remove(bpy.context.object)
    for _ in range(n):
        o = bpy.data.objects.new('dust', me); sc.collection.objects.link(o)
        o['p'] = [rnd.uniform(a, b) for a, b in box]; o['v'] = [rnd.uniform(-.012, .012) for _ in range(3)]; o['s'] = rnd.uniform(*r); res.append(o)
    def at(f):
        for o in res: o.location = [p + v * f for p, v in zip(o['p'], o['v'])]; o.scale = [o['s']] * 3
    return at, res


cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.sensor_fit = 'HORIZONTAL'; cam.data.sensor_width = 24; cam.data.clip_end = 400


def look(target, dist, yaw=0, pitch=0, roll=0, lens=50, focus=None, blur=.12):
    """Camera `dist` from the target, straight over the screen, swung right by yaw and down the phone by pitch (degrees)."""
    t = Vector(target); y, p = math.radians(yaw), math.radians(pitch)
    d = Vector((math.sin(y) * math.cos(p), -math.sin(p), math.cos(y) * math.cos(p)))
    cam.location = t + d * dist
    right = Vector((0, 1, 0)).cross(d).normalized(); up = d.cross(right); r = math.radians(roll)
    u = up * math.cos(r) + right * math.sin(r); rt = u.cross(d)
    q = Matrix((rt, u, d)).transposed().to_quaternion()
    if getattr(look, 'q', None) and look.q.dot(q) < 0: q.negate()
    look.q = q.copy(); cam.rotation_mode = 'QUATERNION'; cam.rotation_quaternion = q; cam.data.lens = lens
    cam.data.dof.use_dof = blur > 0; cam.data.dof.focus_distance = max(.1, (cam.location - Vector(focus)).dot(d)) if focus else dist
    if blur > 0: cam.data.dof.aperture_fstop = lens / 1000 / (2 * blur)


exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'shots.py')).read())


# ---- render ----
def bake(fn, movers):
    """Every frame's pose as keyframes, one before and one after the range too, so motion blur is right."""
    for f in range(F0 - 1, F1 + 2):
        fn(f)
        for o in movers:
            o.keyframe_insert('location', frame=f); o.keyframe_insert('scale', frame=f)
            o.keyframe_insert('rotation_quaternion' if o.rotation_mode == 'QUATERNION' else 'rotation_euler', frame=f)
        for p in ('lens', 'dof.focus_distance', 'dof.aperture_fstop'): cam.data.keyframe_insert(p, frame=f)


def setup():
    sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.adaptive_min_samples = 12
    c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; c.denoising_prefilter = 'FAST'
    c.use_light_tree = False; c.max_bounces = 2; c.diffuse_bounces = 1; c.glossy_bounces = 2; c.transmission_bounces = 0; c.transparent_max_bounces = 8
    c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 3; c.sample_clamp_direct = 20
    sc.render.use_persistent_data = True; sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1080, 1920, PCT
    sc.render.fps = 24; sc.render.use_motion_blur = True; sc.render.motion_blur_shutter = .4; sc.cycles.motion_blur_position = 'CENTER'
    sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
    i = sc.render.image_settings; i.file_format = 'OPEN_EXR_MULTILAYER'; i.color_depth = '16'; i.exr_codec = 'ZIP'
    v = sc.view_layers[0]; v.name = 'v'; q = v.aovs.add(); q.name = 'scr'; q.type = 'VALUE'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.0008, .0007, .0006, 1)


setup()
fn, movers, n = SHOTS[SHOT]()
os.makedirs(f'{OUT}/{SHOT}', exist_ok=True); track = []
for f in range(-1, n + 2):                              # where the camera is, for grade.py
    fn(f); d = cam.data.dof
    track.append(dict(p=list(cam.location), q=list(cam.rotation_quaternion), lens=cam.data.lens, focus=d.focus_distance, a=cam.data.lens / 1000 / (2 * d.aperture_fstop) if d.use_dof else 0))
json.dump(track, open(f'{OUT}/{SHOT}/cam.json', 'w')); look.q = None
bake(fn, [cam, *movers])
for m in bpy.data.materials: m.cycles.emission_sampling = 'NONE'      # they glow, the lights do the lighting: much faster
t0 = time.time(); done = 0
for f in range(F0, F1 + 1, int(os.environ.get('STEP', 1))):
    p = f'{OUT}/{SHOT}/{f:04d}.exr'
    if os.path.exists(p) and not os.environ.get('AGAIN'): continue
    sc.frame_set(f); sc.render.filepath = p + '.part'; bpy.ops.render.render(write_still=True); done += 1
    q = [x for x in os.listdir(f'{OUT}/{SHOT}') if x.startswith(f'{f:04d}.exr.part')][0]; os.replace(f'{OUT}/{SHOT}/{q}', p)
    print(f'DONE {SHOT} {f} {(time.time() - t0) / done:.1f}s each', flush=True)
