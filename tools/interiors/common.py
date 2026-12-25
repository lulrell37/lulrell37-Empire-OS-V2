"""Shared helpers for the interior fixture library (Empire City).

Run inside Blender 4.2 (headless). Every model script imports this module, builds its parts with the helpers below, then calls
`finish(name, objs, ...)`, which joins the parts, exports the full-detail GLB and the light LOD GLB, renders the preview and
updates catalog.json.

Conventions
- Blender is Z-up; glTF is Y-up. glTF +Z (the model's FRONT) is Blender -Y, so every model is built with its front facing -Y.
- Units are metres. The origin sits on the floor (z = 0), centred in X/Y.
- Materials are Principled BSDF with image textures plugged straight in, so the glTF exporter writes plain PBR.
- Textures are CC0 (ambientCG) from TEX (downloaded by fetch_textures.sh) or generated here (procedural, ours).
"""
import bpy, bmesh, math, os, sys, json, hashlib, random
import numpy as np
from mathutils import Vector, Matrix

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
TEX = '/home/runner/workspace/.tools/tex-cache'
WORK = '/home/runner/workspace/.tools/tex-work'
OUT_DIR = os.path.join(ROOT, 'assets', 'models', 'interior')
PREVIEW_DIR = os.path.join(ROOT, 'scratch', 'office-look3', 'out', 'fixtures')
CATALOG = os.path.join(OUT_DIR, 'catalog.json')
MAX_BYTES = int(2.5 * 1024 * 1024)
os.makedirs(WORK, exist_ok=True)
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(PREVIEW_DIR, exist_ok=True)

TAU = math.pi * 2


# ----------------------------------------------------------------------------------------------------------------- scene
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for c in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.curves, bpy.data.objects):
        for b in list(c):
            c.remove(b)
    sc = bpy.context.scene
    sc.unit_settings.system = 'METRIC'
    sc.render.engine = 'CYCLES'


def link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def mesh_obj(name, verts, faces, mat=None, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    me.validate(clean_customdata=False)
    me.update()
    ob = link(bpy.data.objects.new(name, me))
    if mat:
        ob.data.materials.append(mat)
    if smooth:
        set_smooth(ob, True)
    return ob


def set_smooth(ob, on=True):
    me = ob.data
    me.polygons.foreach_set('use_smooth', [on] * len(me.polygons))
    me.update()


def smooth_by_angle(ob, deg=35):
    """Smooth shading with hard edges where faces meet at more than `deg` (no auto-smooth in 4.1+: mark sharp edges)."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    lim = math.radians(deg)
    for f in bm.faces:
        f.smooth = True
    for e in bm.edges:
        if len(e.link_faces) == 2:
            e.smooth = e.calc_face_angle(0) < lim
        else:
            e.smooth = True
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()


def apply_xform(ob):
    bpy.context.view_layer.update()
    me = ob.data
    if hasattr(me, 'transform'):
        me.transform(ob.matrix_world)
        me.update()
    ob.matrix_world = Matrix.Identity(4)


def apply_mods(ob):
    """Bake every modifier (and convert curves/text) into a plain mesh object, in place."""
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    mats = [s.material for s in ob.material_slots]
    if ob.type != 'MESH':
        new = link(bpy.data.objects.new(ob.name + '_m', me))
        new.matrix_world = ob.matrix_world.copy()
        bpy.data.objects.remove(ob)
        ob = new
    else:
        old = ob.data
        ob.modifiers.clear()
        ob.data = me
        if old.users == 0:
            bpy.data.meshes.remove(old)
    if len(ob.data.materials) == 0:
        for m in mats:
            ob.data.materials.append(m)
    return ob


def bevel(ob, width=0.004, segs=3, angle=30, harden=True, clamp=True, limit='ANGLE'):
    m = ob.modifiers.new('bevel', 'BEVEL')
    m.width = width
    m.segments = segs
    m.limit_method = limit
    m.angle_limit = math.radians(angle)
    m.harden_normals = harden
    m.use_clamp_overlap = clamp
    m.profile = 0.5
    set_smooth(ob, True)
    return m


def subsurf(ob, levels=1):
    m = ob.modifiers.new('subd', 'SUBSURF')
    m.levels = levels
    m.render_levels = levels
    m.quality = 3
    return m


def solidify(ob, t, offset=-1):
    m = ob.modifiers.new('solid', 'SOLIDIFY')
    m.thickness = t
    m.offset = offset
    m.use_even_offset = True
    return m


def boolean(ob, cutter, op='DIFFERENCE', solver='EXACT'):
    m = ob.modifiers.new('bool', 'BOOLEAN')
    m.operation = op
    m.object = cutter
    m.solver = solver
    if solver == 'EXACT':
        # the cutters are joined, not unioned, so they overlap each other: let the exact solver treat that as one volume
        m.use_self = True
        m.use_hole_tolerant = True
    ob2 = apply_mods(ob)
    bpy.data.objects.remove(cutter)
    return ob2


def join(objs, name):
    objs = [apply_mods(o) for o in objs]
    for o in objs:
        apply_xform(o)
    main = objs[0]
    if len(objs) > 1:
        with bpy.context.temp_override(active_object=main, object=main, selected_objects=objs,
                                       selected_editable_objects=objs):
            bpy.ops.object.join()
    main.name = name
    main.data.name = name
    return main


def dup(ob, name=None):
    n = ob.copy()
    n.data = ob.data.copy()
    n.name = name or ob.name + '_d'
    link(n)
    return n


def mirror_x(ob, name=None):
    """Copy mirrored across X=0 (geometry flipped, normals fixed)."""
    ob = apply_mods(ob)
    apply_xform(ob)
    n = dup(ob, name)
    n.data.transform(Matrix.Scale(-1, 4, (1, 0, 0)))
    n.data.flip_normals()
    n.data.update()
    return n


def place(ob, loc=(0, 0, 0), rot=(0, 0, 0), scale=None):
    ob.location = loc
    ob.rotation_euler = rot
    if scale:
        ob.scale = scale
    bpy.context.view_layer.update()
    return ob


# -------------------------------------------------------------------------------------------------------------- UVs
def uv_box(ob, size=1.0, rot90=False, offset=(0.0, 0.0)):
    """World-scale box projection: one texture tile per `size` metres on every face (uses object-local coords; call after
    apply_xform / with an identity transform). rot90 swaps U/V (turns the grain)."""
    me = ob.data
    if not me.uv_layers:
        me.uv_layers.new(name='UVMap')
    uv = me.uv_layers.active.data
    co = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get('co', co)
    co = co.reshape(-1, 3)
    ox, oy = offset
    for p in me.polygons:
        n = p.normal
        ax = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            v = co[me.loops[li].vertex_index]
            if ax == 0:
                u, w = v[1], v[2]
            elif ax == 1:
                u, w = v[0], v[2]
            else:
                u, w = v[0], v[1]
            if rot90:
                u, w = w, u
            uv[li].uv = (u / size + ox, w / size + oy)


def uv_cyl(ob, size=1.0, axis='Z'):
    """Cylindrical projection around the object's local axis (for lathed parts)."""
    me = ob.data
    if not me.uv_layers:
        me.uv_layers.new(name='UVMap')
    uv = me.uv_layers.active.data
    for p in me.polygons:
        for li in p.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            if axis == 'Z':
                a = math.atan2(v.y, v.x); r = math.hypot(v.x, v.y); h = v.z
            else:
                a = math.atan2(v.z, v.y); r = math.hypot(v.y, v.z); h = v.x
            uv[li].uv = (a * max(r, 0.05) / size, h / size)


def uv_planar(ob, size=1.0, axis='Z'):
    me = ob.data
    if not me.uv_layers:
        me.uv_layers.new(name='UVMap')
    uv = me.uv_layers.active.data
    for p in me.polygons:
        for li in p.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co
            if axis == 'Z':
                uv[li].uv = (v.x / size, v.y / size)
            elif axis == 'Y':
                uv[li].uv = (v.x / size, v.z / size)
            else:
                uv[li].uv = (v.y / size, v.z / size)


# -------------------------------------------------------------------------------------------------------- textures
def _src(asset, kind):
    for d in (asset,):
        p = os.path.join(TEX, d)
        if os.path.isdir(p):
            for f in os.listdir(p):
                if f.endswith('_' + kind + '.jpg'):
                    return os.path.join(p, f)
    raise FileNotFoundError(f'{asset} {kind}: run tools/interiors/fetch_textures.sh')


def _load_np(path):
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    a = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(a)
    bpy.data.images.remove(img)
    return a.reshape(h, w, 4)


def _save_np(arr, path, colorspace='sRGB'):
    h, w = arr.shape[:2]
    img = bpy.data.images.new(os.path.basename(path), w, h, alpha=False)
    img.colorspace_settings.name = colorspace
    img.pixels.foreach_set(np.ascontiguousarray(arr, dtype=np.float32).ravel())
    img.filepath_raw = path
    img.file_format = 'JPEG'
    bpy.context.scene.render.image_settings.quality = 90
    img.save()
    bpy.data.images.remove(img)


def _resize(arr, size):
    h, w = arr.shape[:2]
    if w == size and h == size:
        return arr
    img = bpy.data.images.new('tmp_rs', w, h, alpha=True, float_buffer=True)
    img.pixels.foreach_set(np.ascontiguousarray(arr, dtype=np.float32).ravel())
    img.scale(size, size)
    out = np.empty(size * size * 4, dtype=np.float32)
    img.pixels.foreach_get(out)
    bpy.data.images.remove(img)
    return out.reshape(size, size, 4)


def processed(asset, kind, size=1024, tint=None, mix=1.0, gain=1.0, bias=0.0, contrast=1.0, flip_green=False):
    """Load a cached CC0 map, resize, optionally re-tint (Color) or re-range (Roughness), save to WORK; return the path."""
    key = json.dumps([asset, kind, size, tint, mix, gain, bias, contrast, flip_green])
    hsh = hashlib.md5(key.encode()).hexdigest()[:10]
    out = os.path.join(WORK, f'{asset}_{kind}_{size}_{hsh}.jpg')
    if os.path.exists(out):
        return out
    a = _load_np(_src(asset, kind))
    a = _resize(a, size)
    rgb = a[..., :3]
    if kind == 'Color' and tint is not None:
        lum = rgb @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
        m = max(float(lum.mean()), 1e-3)
        rel = (lum / m)[..., None]
        rel = 1 + (rel - 1) * contrast
        t = np.array(tint, dtype=np.float32)[None, None, :]
        rgb = rgb * (1 - mix) + np.clip(t * rel, 0, 1) * mix
    elif kind == 'Color' and (gain != 1.0 or bias):
        rgb = np.clip(rgb * gain + bias, 0, 1)
    if kind == 'Roughness':
        rgb = np.clip((rgb - 0.5) * contrast + 0.5, 0, 1)
        rgb = np.clip(rgb * gain + bias, 0.02, 1)
    if kind == 'NormalGL' and contrast != 1.0:
        n = rgb * 2 - 1
        n[..., :2] *= contrast
        n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-6
        rgb = n * 0.5 + 0.5
    a = np.concatenate([rgb, np.ones_like(rgb[..., :1])], -1)
    _save_np(a, out, 'Non-Color' if kind != 'Color' else 'sRGB')
    return out


def _img_node(nt, path, noncolor=False):
    img = bpy.data.images.load(path, check_existing=True)
    if noncolor:
        img.colorspace_settings.name = 'Non-Color'
    n = nt.nodes.new('ShaderNodeTexImage')
    n.image = img
    return n


MATS = {}


def pbr(name, color=(0.8, 0.8, 0.8), asset=None, size=1024, tint=None, mix=1.0, contrast=1.0,
        rough=0.5, rough_tex=True, rough_gain=1.0, rough_bias=0.0, rough_contrast=1.0,
        metal=0.0, normal=1.0, nsize=None, normal_tex=True, alpha=1.0, ior=1.45, transmission=0.0,
        emit=None, emit_strength=0.0, coat=0.0, sheen=0.0, color_gain=1.0, color_bias=0.0,
        maps=None, hero=False):
    """Principled material. With `asset`, uses its Color/Roughness/NormalGL maps (size px; `tint` recolours keeping detail).
    `maps` = dict of ready paths {'Color','Roughness','NormalGL'} for procedural textures."""
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['IOR'].default_value = ior
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        m.blend_method = 'BLEND'
        try:
            m.surface_render_method = 'BLENDED'
        except Exception:
            pass
    if transmission:
        b.inputs['Transmission Weight'].default_value = transmission
    if coat:
        b.inputs['Coat Weight'].default_value = coat
        b.inputs['Coat Roughness'].default_value = 0.05
    if sheen:
        b.inputs['Sheen Weight'].default_value = sheen
    if emit is not None:
        b.inputs['Emission Color'].default_value = (*emit, 1)
        b.inputs['Emission Strength'].default_value = emit_strength
    paths = dict(maps or {})
    if asset:
        paths.setdefault('Color', processed(asset, 'Color', size, tint, mix, color_gain, color_bias, contrast))
        if rough_tex:
            paths.setdefault('Roughness', processed(asset, 'Roughness', min(size, 1024), gain=rough_gain,
                                                    bias=rough_bias, contrast=rough_contrast))
        if normal_tex and normal > 0:
            paths.setdefault('NormalGL', processed(asset, 'NormalGL', nsize or min(size, 1024)))
    if 'Color' in paths:
        n = _img_node(nt, paths['Color'])
        nt.links.new(n.outputs['Color'], b.inputs['Base Color'])
    if 'Roughness' in paths:
        n = _img_node(nt, paths['Roughness'], True)
        nt.links.new(n.outputs['Color'], b.inputs['Roughness'])
    if 'NormalGL' in paths and normal > 0:
        n = _img_node(nt, paths['NormalGL'], True)
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.inputs['Strength'].default_value = normal
        nt.links.new(n.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], b.inputs['Normal'])
    m['hero'] = hero
    m.use_backface_culling = alpha >= 1 and transmission == 0
    MATS[name] = m
    return m


def gen_map(name, size, fn, colorspace='sRGB'):
    """Procedural texture: fn(u, v) -> HxWx3 array (u,v in [0,1) grids). Cached in WORK by name."""
    out = os.path.join(WORK, f'gen_{name}_{size}.jpg')
    if os.path.exists(out):
        return out
    v, u = np.mgrid[0:size, 0:size].astype(np.float32) / size
    rgb = np.clip(fn(u, v), 0, 1).astype(np.float32)
    a = np.concatenate([rgb, np.ones_like(rgb[..., :1])], -1)
    _save_np(a, out, colorspace)
    return out


def height_to_normal(h, strength=2.0):
    """h: HxW height in [0,1] -> tangent-space OpenGL normal map rgb."""
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.stack([-dx, -dy, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n * 0.5 + 0.5


def noise2(u, v, scale, seed=0, octaves=4):
    """Cheap tileable value noise (sum of random sine waves with integer frequencies, so it tiles)."""
    rng = np.random.default_rng(seed)
    out = np.zeros_like(u)
    amp = 1.0
    tot = 0
    for o in range(octaves):
        f = scale * (2 ** o)
        for _ in range(3):
            fx, fy = rng.integers(-int(f) - 1, int(f) + 2, 2)
            ph = rng.uniform(0, TAU)
            out += amp * np.sin(TAU * (fx * u + fy * v) + ph)
            tot += amp
        amp *= 0.5
    return out / tot * 0.5 + 0.5


# ---------------------------------------------------------------------------------------------------- geometry kit
def rbox(name, size, loc=(0, 0, 0), mat=None, bev=0.004, segs=3, angle=30, uv=0.6, uv_rot=False, harden=True):
    """Box (w,d,h) centred at loc with a real bevel on every edge."""
    w, d, h = size
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * w + loc[0], v.co.y * d + loc[1], v.co.z * h + loc[2]))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me))
    if mat:
        me.materials.append(mat)
    if uv:
        uv_box(ob, uv, uv_rot)
    if bev:
        bevel(ob, bev, segs, angle, harden)
    return ob


def shaker(name, w, h, t=0.019, loc=(0, 0, 0), frame=0.065, recess=0.006, mat=None, bev=0.0025, slab=False,
           uv=0.8, uv_rot=True, rail=None):
    """Cabinet door / drawer front facing -Y: stiles & rails with a chamfered recessed centre panel (shaker), or a slab.
    loc = centre of the back face plane? No: centre of the door volume."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * w, v.co.y * t, v.co.z * h))
    if not slab:
        front = [f for f in bm.faces if f.normal.y < -0.9][0]
        bmesh.ops.inset_region(bm, faces=[front], thickness=frame, depth=0.0)
        if rail is not None and rail != frame:
            # make the rails (top/bottom) a different width by moving the inner face's top/bottom edges
            dz = rail - frame
            for v in front.verts:
                v.co.z -= math.copysign(dz, v.co.z)
        bmesh.ops.inset_region(bm, faces=[front], thickness=0.008, depth=-recess)
    bm.normal_update()
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me))
    ob.location = loc
    if mat:
        me.materials.append(mat)
    uv_box(ob, uv, uv_rot)
    bevel(ob, bev, 2, 30, True)
    return ob


def _axis(half, r, step, k=4):
    r = min(r, half * 0.98)
    edge = [-half + r * (1 - math.cos(t)) for t in np.linspace(0, math.pi / 2, k + 1)]
    span = 2 * (half - r)
    n = max(1, int(round(span / step)))
    mid = list(np.linspace(-half + r, half - r, n + 1))
    lo = edge[:-1] + mid
    hi = [-x for x in reversed(edge[:-1])]
    return lo + hi, r


def softbox(name, size, radius=0.03, step=0.03, mat=None, deform=None, loc=(0, 0, 0), uv=0.5, uv_rot=False, k=4):
    """Upholstered / soft rounded box (w,d,h) with dense rows near the rounded edges. deform(co Nx3, half(3,), r)->co lets the
    caller bulge, pinch, channel or tuft it. Centred at loc."""
    hx, hy, hz = size[0] / 2, size[1] / 2, size[2] / 2
    rr = min(radius, hx * 0.98, hy * 0.98, hz * 0.98)
    st = step if isinstance(step, (tuple, list)) else (step, step, step)
    X, _ = _axis(hx, rr, st[0], k)
    Y, _ = _axis(hy, rr, st[1], k)
    Z, _ = _axis(hz, rr, st[2], k)
    verts = {}
    vl = []
    faces = []

    def vid(p):
        key = (round(p[0], 6), round(p[1], 6), round(p[2], 6))
        i = verts.get(key)
        if i is None:
            i = len(vl)
            verts[key] = i
            vl.append(p)
        return i

    def grid(A, B, mk, flip):
        for i in range(len(A) - 1):
            for j in range(len(B) - 1):
                q = [vid(mk(A[i], B[j])), vid(mk(A[i + 1], B[j])), vid(mk(A[i + 1], B[j + 1])), vid(mk(A[i], B[j + 1]))]
                faces.append(q[::-1] if flip else q)

    grid(X, Y, lambda a, b: (a, b, hz), False)
    grid(X, Y, lambda a, b: (a, b, -hz), True)
    grid(X, Z, lambda a, b: (a, -hy, b), False)
    grid(X, Z, lambda a, b: (a, hy, b), True)
    grid(Y, Z, lambda a, b: (hx, a, b), False)
    grid(Y, Z, lambda a, b: (-hx, a, b), True)
    co = np.array(vl, dtype=np.float64)
    inner = np.array([hx - rr, hy - rr, hz - rr])
    q = np.clip(co, -inner, inner)
    d = co - q
    L = np.linalg.norm(d, axis=1, keepdims=True)
    co = np.where(L > 1e-9, q + d / np.maximum(L, 1e-9) * rr, co)
    if deform:
        co = deform(co, np.array([hx, hy, hz]), rr)
    co = co + np.array(loc)
    ob = mesh_obj(name, co, faces, mat)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()
    if uv:
        uv_box(ob, uv, uv_rot)
    set_smooth(ob, True)
    return ob


def pillow_deform(puff=1.0, corner_pinch=0.06, seam_sharp=3.0, wrinkle=0.0, seed=1):
    """Throw-pillow shape: thickness tapers to a seam at the edge, corners pinch into 'dog ears'."""
    rng = np.random.default_rng(seed)
    ph = rng.uniform(0, TAU, 6)

    def f(co, half, r):
        x = co[:, 0] / half[0]
        y = co[:, 1] / half[1]
        sx = np.clip(1 - np.abs(x) ** seam_sharp, 0, 1)
        sy = np.clip(1 - np.abs(y) ** seam_sharp, 0, 1)
        t = (sx * sy) ** 0.55
        co = co.copy()
        co[:, 2] = co[:, 2] * (0.12 + 0.88 * t) * puff
        # corners pull inward along the diagonal (stuffing pulls the cover)
        pinch = corner_pinch * (np.abs(x * y) ** 3)
        co[:, 0] -= np.sign(x) * pinch * half[0]
        co[:, 1] -= np.sign(y) * pinch * half[1]
        # edges bow inward slightly mid-side
        co[:, 0] -= np.sign(x) * 0.025 * half[0] * (1 - y ** 2) * np.abs(x) ** 4
        co[:, 1] -= np.sign(y) * 0.025 * half[1] * (1 - x ** 2) * np.abs(y) ** 4
        if wrinkle:
            w = (np.sin(9 * x + ph[0] + 3 * y) * np.sin(7 * y + ph[1]) + 0.5 * np.sin(17 * x - 11 * y + ph[2]))
            edge = 1 - t
            co[:, 2] += wrinkle * w * edge * np.sign(co[:, 2]) * half[2]
        return co
    return f


def cushion_deform(top=0.012, front=0.006, sides=0.004, sag=0.0):
    """Seat/back cushion: crowned faces (stuffing pushes the faces out), optional sag in the middle where you sit."""
    def f(co, half, r):
        co = co.copy()
        x = co[:, 0] / half[0]
        y = co[:, 1] / half[1]
        z = co[:, 2] / half[2]
        bx = np.clip(1 - x ** 2, 0, 1)
        by = np.clip(1 - y ** 2, 0, 1)
        bz = np.clip(1 - z ** 2, 0, 1)
        co[:, 2] += np.sign(z) * (np.abs(z) > 0.6) * top * bx * by
        co[:, 1] += np.sign(y) * (np.abs(y) > 0.6) * front * bx * bz
        co[:, 0] += np.sign(x) * (np.abs(x) > 0.6) * sides * by * bz
        if sag:
            co[:, 2] -= (z > 0) * sag * bx * by
        return co
    return f


def superellipse(a, b, n=2.5, segs=48, cx=0.0, cy=0.0, z=0.0, start=0.0):
    pts = []
    for i in range(segs):
        t = start + TAU * i / segs
        c, s = math.cos(t), math.sin(t)
        x = a * math.copysign(abs(c) ** (2 / n), c)
        y = b * math.copysign(abs(s) ** (2 / n), s)
        pts.append((cx + x, cy + y, z))
    return pts


def loft(name, rings, mat=None, cap_start=False, cap_end=False, closed=True, smooth=True, uv=None):
    """Skin a list of equal-length point rings into quads. cap_* adds a centre fan (or n-gon) at that end."""
    n = len(rings[0])
    verts = [p for r in rings for p in r]
    faces = []
    for i in range(len(rings) - 1):
        for j in range(n if closed else n - 1):
            a = i * n + j
            b = i * n + (j + 1) % n
            faces.append((a, b, b + n, a + n))
    if cap_start:
        c = len(verts)
        verts.append(tuple(np.mean(np.array(rings[0]), 0)))
        for j in range(n):
            faces.append((c, (j + 1) % n, j))
    if cap_end:
        c = len(verts)
        verts.append(tuple(np.mean(np.array(rings[-1]), 0)))
        base = (len(rings) - 1) * n
        for j in range(n):
            faces.append((c, base + j, base + (j + 1) % n))
    ob = mesh_obj(name, verts, faces, mat)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()
    if smooth:
        set_smooth(ob, True)
    if uv == 'cyl':
        uv_cyl(ob)
    elif uv:
        uv_box(ob, uv)
    return ob


def sweep_se(name, a, b, profile, n=2.5, segs=64, mat=None, cx=0.0, cy=0.0, cap_start=False, cap_end=False, uv=None):
    """Sweep a 2D profile [(offset, z)] around a superellipse plan (a,b): offset grows the plan outwards. Profile points may be
    (offset, z, ax, by) to change the plan proportions per ring (egg shapes, tapering)."""
    rings = []
    for p in profile:
        d, z = p[0], p[1]
        sa = p[2] if len(p) > 2 else 1.0
        sb = p[3] if len(p) > 3 else 1.0
        oy = p[4] if len(p) > 4 else 0.0
        rings.append(superellipse(max(a * sa + d, 1e-4), max(b * sb + d, 1e-4), n, segs, cx, cy + oy, z))
    return loft(name, rings, mat, cap_start, cap_end, uv=uv)


def lathe(name, profile, segs=48, mat=None, smooth=True, uv='cyl', cap=True):
    """Revolve [(r,z)] around Z. A point with r==0 becomes a pole."""
    rings = []
    for r, z in profile:
        rings.append([(r * math.cos(TAU * i / segs), r * math.sin(TAU * i / segs), z) for i in range(segs)])
    ob = loft(name, rings, mat, smooth=smooth)
    if uv == 'cyl':
        uv_cyl(ob)
    return ob


def tube(name, pts, radius=0.01, mat=None, res=12, bevel_res=4, closed=False, smooth_path=True, profile=None, taper=None):
    """Smooth tube along points (Bezier, auto handles) -> mesh. For handles, faucets, piping, lamp arms."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.resolution_u = res
    cu.bevel_depth = radius
    cu.bevel_resolution = bevel_res
    cu.use_fill_caps = True
    if profile is not None:
        cu.bevel_mode = 'OBJECT'
        cu.bevel_object = profile
    sp = cu.splines.new('BEZIER' if smooth_path else 'POLY')
    if smooth_path:
        sp.bezier_points.add(len(pts) - 1)
        for bp, p in zip(sp.bezier_points, pts):
            bp.co = p
            bp.handle_left_type = bp.handle_right_type = 'AUTO'
    else:
        sp.points.add(len(pts) - 1)
        for bp, p in zip(sp.points, pts):
            bp.co = (*p, 1)
    sp.use_cyclic_u = closed
    if taper:   # radius scale from the first point to the last (e.g. [1.0, 0.25] = thins to a quarter at the tip)
        pp = sp.bezier_points if smooth_path else sp.points
        for i, bp in enumerate(pp):
            t = i / max(1, len(pp) - 1)
            bp.radius = taper[0] + (taper[1] - taper[0]) * t
    ob = link(bpy.data.objects.new(name, cu))
    if mat:
        cu.materials.append(mat)
    ob = apply_mods(ob)
    if profile is not None:
        bpy.data.objects.remove(profile)
    set_smooth(ob, True)
    uv_box(ob, 0.2)
    return ob


def rrect_path(w, d, r, z=0.0, segs=6, cx=0.0, cy=0.0):
    """Closed rounded-rectangle path (for piping / edge cords)."""
    pts = []
    for (sx, sy, a0) in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        ccx = cx + sx * (w / 2 - r)
        ccy = cy + sy * (d / 2 - r)
        for i in range(segs + 1):
            a = math.radians(a0 + 90 * i / segs)
            pts.append((ccx + r * math.cos(a), ccy + r * math.sin(a), z))
    return pts


def poly_tube(name, pts, radius, mat=None, closed=True, sides=8):
    """Tube with exact path points (no Bezier overshoot): rings oriented by the path tangent."""
    P = [Vector(p) for p in pts]
    n = len(P)
    rings = []
    up = Vector((0, 0, 1))
    for i in range(n):
        a = P[(i - 1) % n] if (closed or i > 0) else P[i]
        b = P[(i + 1) % n] if (closed or i < n - 1) else P[i]
        t = (b - a).normalized()
        side = t.cross(up)
        if side.length < 1e-6:
            side = t.cross(Vector((1, 0, 0)))
        side.normalize()
        nrm = side.cross(t).normalized()
        rings.append([tuple(P[i] + radius * (math.cos(TAU * k / sides) * side + math.sin(TAU * k / sides) * nrm))
                      for k in range(sides)])
    if closed:
        rings.append(rings[0])
    ob = loft(name, rings, mat, cap_start=not closed, cap_end=not closed)
    uv_box(ob, 0.2)
    return ob


def bar_pull(name, length, loc, mat, axis='X', dia=0.012, standoff=0.032, legs=True):
    """Modern bar pull facing -Y: a round-ended bar on two posts. axis X = horizontal, Z = vertical."""
    L = length
    if axis == 'X':
        pts = [(-L / 2, 0, 0), (-L / 2 + 0.002, -standoff, 0), (L / 2 - 0.002, -standoff, 0), (L / 2, 0, 0)]
        path = [(-L / 2 - 0.01, -standoff, 0), (L / 2 + 0.01, -standoff, 0)]
    else:
        path = [(0, -standoff, -L / 2 - 0.01), (0, -standoff, L / 2 + 0.01)]
    parts = []
    bar = tube(name + '_bar', path, dia / 2, mat, res=2, bevel_res=3, smooth_path=False)
    # rounded ends: small spheres
    for p in (path[0], path[-1]):
        s = lathe(name + '_end', [(0, -dia / 2), (dia * 0.35, -dia * 0.45), (dia * 0.5, -dia * 0.2), (dia * 0.5, 0.0),
                                 (dia * 0.5, dia * 0.2), (dia * 0.35, dia * 0.45), (0, dia / 2)], 12, mat)
        if axis == 'X':
            s.rotation_euler = (0, math.pi / 2, 0)
        s.location = p
        parts.append(s)
    parts.append(bar)
    if legs:
        for sx in (-1, 1):
            off = sx * (L / 2 - 0.004)
            post = lathe(name + '_post', [(0.0, 0.0), (dia * 0.42, 0.0), (dia * 0.36, standoff * 0.5), (dia * 0.42, standoff),
                                          (0.0, standoff)], 12, mat)
            post.rotation_euler = (math.pi / 2, 0, 0)
            post.location = (off, 0, 0) if axis == 'X' else (0, 0, off)
            parts.append(post)
    ob = join(parts, name)
    ob.location = loc
    apply_xform(ob)
    return ob


def knob(name, loc, mat, dia=0.032, depth=0.026):
    """Mushroom cabinet knob facing -Y."""
    r = dia / 2
    ob = lathe(name, [(0, 0), (r * 0.36, 0), (r * 0.3, depth * 0.45), (r * 0.55, depth * 0.72), (r * 0.95, depth * 0.86),
                      (r, depth * 0.94), (r * 0.8, depth), (0, depth)], 24, mat)
    ob.rotation_euler = (math.pi / 2, 0, 0)
    ob.location = loc
    apply_xform(ob)
    return ob


# ------------------------------------------------------------------------------------------------------- cloth sim
def drape(cloth, colliders, frames=40, quality=6, mass=0.3, stiffness=12, bending=0.6, thickness_outer=0.006,
          pins=None, gravity=-9.81, friction=8.0, shrink=0.0, self_col=False):
    """Run a cloth simulation on `cloth` (dense grid) falling onto `colliders`, return the baked mesh object."""
    sc = bpy.context.scene
    sc.frame_start = 1
    sc.frame_end = frames
    sc.gravity = (0, 0, gravity)
    tmp = []
    for c in colliders:
        m = c.modifiers.new('col', 'COLLISION')
        c.collision.thickness_outer = thickness_outer
        c.collision.cloth_friction = friction
        tmp.append(c)
    md = cloth.modifiers.new('cloth', 'CLOTH')
    s = md.settings
    s.quality = quality
    s.mass = mass
    s.tension_stiffness = s.compression_stiffness = stiffness
    s.shear_stiffness = stiffness * 0.5
    s.bending_stiffness = bending
    s.air_damping = 1.0
    s.shrink_min = shrink
    if pins:
        vg = cloth.vertex_groups.new(name='pin')
        vg.add(pins, 1.0, 'REPLACE')
        s.vertex_group_mass = 'pin'
    cs = md.collision_settings
    cs.distance_min = 0.004
    cs.use_self_collision = self_col
    cs.self_distance_min = 0.012
    md.point_cache.frame_start = 1
    md.point_cache.frame_end = frames
    for f in range(1, frames + 1):
        sc.frame_set(f)
    ob = apply_mods(cloth)
    for c in tmp:
        c.modifiers.remove(c.modifiers['col'])
    return ob


def grid(name, w, d, nx, ny, z=0.0, cx=0.0, cy=0.0, mat=None):
    verts = [(cx - w / 2 + w * i / nx, cy - d / 2 + d * j / ny, z) for j in range(ny + 1) for i in range(nx + 1)]
    faces = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i)
             for j in range(ny) for i in range(nx)]
    return mesh_obj(name, verts, faces, mat)


# ----------------------------------------------------------------------------------------------- export & preview
def tri_count(ob):
    me = ob.data
    me.calc_loop_triangles()
    return len(me.loop_triangles)


def _select_only(ob):
    for o in bpy.context.scene.objects:
        o.select_set(False)
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob


GLTF_TRANSFORM = '/home/runner/workspace/.tools/gltf/node_modules/.bin/gltf-transform'


def quantize(path):
    """KHR_mesh_quantization (positions/uv 16-bit, normals 8-bit): three.js GLTFLoader reads it natively, no decoder."""
    import subprocess
    tmp = path + '.q.glb'
    r = subprocess.run([GLTF_TRANSFORM, 'quantize', path, tmp, '--quantize-position', '16', '--quantize-normal', '10',
                        '--quantize-texcoord', '14'], capture_output=True, text=True)
    if r.returncode == 0 and os.path.exists(tmp):
        os.replace(tmp, path)
        return True
    print('quantize failed', r.stderr[-400:])
    return False


def export_glb(ob, path, quality=82, quant=True):
    _select_only(ob)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True,
                              export_image_format='JPEG', export_image_quality=quality, export_jpeg_quality=quality,
                              export_yup=True, export_texcoords=True, export_normals=True, export_tangents=False,
                              export_materials='EXPORT', export_animations=False, export_extras=False)
    if quant:
        quantize(path)
    return os.path.getsize(path)


def _scale_images(limit_color, limit_other, keep_hero=False):
    for img in bpy.data.images:
        if img.source != 'FILE' or not img.filepath:
            continue
        hero = 'Marble021_2K' in img.filepath or '_hero' in img.name
        lim = limit_color if img.colorspace_settings.name == 'sRGB' else limit_other
        if hero and keep_hero:
            lim = max(lim, 2048)
        w, h = img.size
        if max(w, h) > lim:
            img.scale(lim, lim)


def blender_to_gltf(p):
    return [round(p[0], 4), round(p[2], 4), round(-p[1], 4)]


# small loose things a decimator eats first (a window box went to a bare brown plank from across the street, 2026-12-24): material -> (keep one face in n, grow it by)
SPECKS = {}


def _take_specks(lod):
    """Lift the SPECKS faces out of the plain copy, thinned and grown to cover as much; they go back after it is decimated."""
    want = {i: SPECKS[s.material.name.split('.')[0]] for i, s in enumerate(lod.material_slots) if s.material and s.material.name.split('.')[0] in SPECKS}
    if not want:
        return None
    sp = dup(lod, 'specks')
    for ob, mine in ((lod, False), (sp, True)):
        bm = bmesh.new(); bm.from_mesh(ob.data); seen, drop = {}, []
        for f in bm.faces:
            w = want.get(f.material_index)
            if not mine:
                if w: drop.append(f)
                continue
            if not w: drop.append(f); continue
            k = seen[f.material_index] = seen.get(f.material_index, -1) + 1
            if k % w[0]: drop.append(f)
        bmesh.ops.delete(bm, geom=drop, context='FACES')
        if mine:
            bmesh.ops.split_edges(bm, edges=bm.edges[:])
            for f in bm.faces:
                c, g = f.calc_center_median(), want[f.material_index][1]
                for v in f.verts: v.co = c + (v.co - c) * g
        bm.to_mesh(ob.data); bm.free(); ob.data.update()
    return sp


def finish(name, objs, desc, anchors=None, lod_ratio=0.22, render=True, extra=None, cam=None):
    """Join, export full + LOD, render preview, update the catalog."""
    if os.environ.get('DEBUG_TRIS'):
        for o in objs:
            o2 = apply_mods(o)
            print('TRIS', o2.name, tri_count(o2))
            objs[objs.index(o)] = o2
    ob = join(objs, name)
    # sit on the floor, centred in X/Y
    bb = np.array([ob.matrix_world @ Vector(c) for c in ob.bound_box])
    mn, mx = bb.min(0), bb.max(0)
    keep_z = bool(extra and extra.pop('_keep_z', False))
    shift = Vector((-(mn[0] + mx[0]) / 2, -(mn[1] + mx[1]) / 2, 0.0 if keep_z else -mn[2]))
    if extra and extra.pop('_keep_origin', False):   # a building modelled round its own door and walls stays exactly where it was drawn
        shift = Vector((0.0, 0.0, 0.0))
    if shift.length > 1e-4:
        ob.data.transform(Matrix.Translation(shift))
        ob.data.update()
        if anchors:
            anchors = {k: (v[0] + shift.x, v[1] + shift.y, v[2] + shift.z) for k, v in anchors.items()}
    size = [round(float(mx[0] - mn[0]), 3), round(float(mx[2] - mn[2]), 3), round(float(mx[1] - mn[1]), 3)]
    if keep_z:
        extra = dict(extra or {}, mountedAt=round(float(mn[2]), 3),
                     note='origin stays at floor level; the piece is modelled at its mounting height')
    tris = tri_count(ob)
    full = os.path.join(OUT_DIR, name + '.glb')
    sz = export_glb(ob, full)
    tries = 0
    while sz > MAX_BYTES and tries < 4:
        tries += 1
        _scale_images(1024 if tries == 1 else 512, 512 if tries < 3 else 256, keep_hero=tries < 2)
        sz = export_glb(ob, full, quality=78)
    print(f'[{name}] full: {tris} tris, {sz/1e6:.2f} MB')
    preview = None
    if render:
        preview = render_preview(ob, name, cam)
    # LOD
    lod = dup(ob, name + '_lod')
    specks = _take_specks(lod)
    dm = lod.modifiers.new('dec', 'DECIMATE')
    dm.ratio = lod_ratio
    dm.use_collapse_triangulate = True
    lod = apply_mods(lod)
    lod.name = name + '_lod'
    lt = tri_count(lod)
    if lt > tris * 0.25 and lod_ratio < 1:   # a far copy drawn by hand (ratio 1) is never thinned
        dm = lod.modifiers.new('dec', 'DECIMATE')
        dm.ratio = tris * 0.24 / lt
        lod = apply_mods(lod)
    wn = lod.modifiers.new('wn', 'WEIGHTED_NORMAL')      # big flat faces stay flat: thinning bends their shading
    wn.keep_sharp = True
    wn.weight = 100
    lod = apply_mods(lod)
    if specks:
        lod = join([lod, specks], name + '_lod')
    lt = tri_count(lod)
    _scale_images(512, 256)
    lodp = os.path.join(OUT_DIR, name + '_lod.glb')
    lsz = export_glb(lod, lodp, quality=75)
    print(f'[{name}] lod: {lt} tris, {lsz/1e6:.2f} MB')
    entry = {'file': name + '.glb', 'lod': name + '_lod.glb', 'size': size, 'triangles': tris, 'lodTriangles': lt,
             'bytes': sz, 'lodBytes': lsz, 'description': desc,
             'anchors': {k: blender_to_gltf(v) for k, v in (anchors or {}).items()}}
    if extra:
        entry.update(extra)
    cat = {}
    if os.path.exists(CATALOG):
        with open(CATALOG) as f:
            cat = json.load(f)
    cat[name] = entry
    with open(CATALOG, 'w') as f:
        json.dump(dict(sorted(cat.items())), f, indent=2)
    return entry


def render_preview(ob, name, cam=None, size=512, samples=48):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    try:
        sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception:
        pass
    sc.cycles.max_bounces = 6
    sc.cycles.transparent_max_bounces = 8
    sc.render.threads_mode = 'FIXED'
    sc.render.threads = 2
    sc.render.resolution_x = size
    sc.render.resolution_y = size
    sc.render.film_transparent = False
    sc.view_settings.view_transform = 'AgX'
    try:
        sc.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        pass
    w = bpy.data.worlds.new('studio')
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (0.62, 0.63, 0.65, 1)
    bg.inputs['Strength'].default_value = 0.3
    sc.world = w
    bb = np.array([ob.matrix_world @ Vector(c) for c in ob.bound_box])
    mn, mx = bb.min(0), bb.max(0)
    ctr = Vector(((mn + mx) / 2).tolist())
    rad = float(np.linalg.norm(mx - mn)) / 2
    added = []
    fm = bpy.data.materials.new('studio_floor')
    fm.use_nodes = True
    fb = fm.node_tree.nodes['Principled BSDF']
    fb.inputs['Base Color'].default_value = (0.72, 0.71, 0.69, 1)
    fb.inputs['Roughness'].default_value = 0.6
    fl = grid('studio_floor', 60, 60, 1, 1, min(float(mn[2]), 0.0), mat=fm)
    added.append(fl)
    if cam and cam.get('wall'):
        wl = grid('studio_wall', 30, 6, 1, 1, 0, 0, 0, fm)
        wl.rotation_euler = (math.pi / 2, 0, 0)
        wl.location = (float(ctr.x), float(mx[1]) + 0.002, 3.0)
        added.append(wl)
    # cyclorama wall behind (soft)
    def area(nm, loc, energy, sz, col=(1, 0.97, 0.93)):
        ld = bpy.data.lights.new(nm, 'AREA')
        ld.energy = energy
        ld.size = sz
        ld.color = col
        lo = link(bpy.data.objects.new(nm, ld))
        lo.location = loc
        d = ctr - Vector(loc)
        lo.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        added.append(lo)
    s = max(rad, 0.4)
    area('key', ctr + Vector((-2.2, -2.6, 3.0)) * s, 260 * s * s, 2.2 * s)
    area('fill', ctr + Vector((2.8, -1.6, 1.4)) * s, 70 * s * s, 3.0 * s, (0.92, 0.95, 1.0))
    area('rim', ctr + Vector((0.6, 3.0, 2.6)) * s, 160 * s * s, 2.0 * s)
    cd = bpy.data.cameras.new('cam')
    cd.lens = 50
    co = link(bpy.data.objects.new('cam', cd))
    dirv = Vector(cam['dir'] if cam and 'dir' in cam else (0.62, -1.0, 0.52)).normalized()
    fov = 2 * math.atan(36 / 2 / cd.lens)
    dist = rad / math.sin(fov / 2) * (cam.get('zoom', 1.0) if cam else 1.0) * 0.82
    tgt = ctr + Vector(cam.get('offset', (0, 0, 0)) if cam else (0, 0, 0))
    co.location = tgt + dirv * dist
    co.rotation_euler = (tgt - co.location).to_track_quat('-Z', 'Y').to_euler()
    cd.clip_end = 200
    sc.camera = co
    added.append(co)
    path = os.path.join(PREVIEW_DIR, name + '.png')
    sc.render.filepath = path
    sc.render.image_settings.file_format = 'PNG'
    bpy.ops.render.render(write_still=True)
    for a in added:
        bpy.data.objects.remove(a)
    return path


def args():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    return a


def run(builders):
    """builders: {name: fn}. fn() -> (objs, desc, anchors, extra?)"""
    want = [a for a in args() if a != 'all'] or list(builders)
    for nm in want:
        if nm not in builders:
            continue
        reset()
        MATS.clear()
        random.seed(nm)
        res = builders[nm]()
        objs, desc, anchors = res[:3]
        extra = res[3] if len(res) > 3 else None
        cam = res[4] if len(res) > 4 else None
        finish(nm, objs, desc, anchors, extra=extra, cam=cam)


# ------------------------------------------------------------------------------------------ procedural fabric maps
def _base_maps(asset, size):
    c = _resize(_load_np(_src(asset, 'Color')), size)[..., :3]
    n = _resize(_load_np(_src(asset, 'NormalGL')), size)[..., :3]
    r = _resize(_load_np(_src(asset, 'Roughness')), size)[..., :3]
    return c, n, r


def _combine_normals(nb, nh):
    a = nb * 2 - 1
    b = nh * 2 - 1
    o = np.stack([a[..., 0] + b[..., 0], a[..., 1] + b[..., 1], a[..., 2] * b[..., 2]], -1)
    o /= np.linalg.norm(o, axis=-1, keepdims=True) + 1e-6
    return o * 0.5 + 0.5


def _save_set(tag, col, nrm, rgh):
    out = {}
    for k, arr, cs in (('Color', col, 'sRGB'), ('NormalGL', nrm, 'Non-Color'), ('Roughness', rgh, 'Non-Color')):
        p = os.path.join(WORK, f'{tag}_{k}.jpg')
        if not os.path.exists(p):
            a = np.concatenate([np.clip(arr, 0, 1), np.ones_like(arr[..., :1])], -1)
            _save_np(a, p, cs)
        out[k] = p
    return out


def quilted_maps(asset, tint, cells=3, size=1024, diamond=False, depth=6.0, rough=0.8):
    """Fabric with a stitched quilting grid baked into colour (soft shading at the seams) and normal map."""
    tag = 'quilt_' + hashlib.md5(json.dumps([asset, tint, cells, size, diamond, depth, rough]).encode()).hexdigest()[:10]
    if os.path.exists(os.path.join(WORK, f'{tag}_Color.jpg')):
        return {k: os.path.join(WORK, f'{tag}_{k}.jpg') for k in ('Color', 'NormalGL', 'Roughness')}
    c, n, r = _base_maps(asset, size)
    v, u = np.mgrid[0:size, 0:size].astype(np.float32) / size
    if diamond:
        a, b = (u + v) * cells, (u - v) * cells
    else:
        a, b = u * cells, v * cells
    da = np.abs(np.mod(a, 1.0) - 0.5) * 2   # 1 at the seam, 0 mid-cell
    db = np.abs(np.mod(b, 1.0) - 0.5) * 2
    h = (1 - da ** 6) * (1 - db ** 6)        # puffed cells
    h = h ** 0.5
    seam = np.maximum(np.exp(-((1 - da) / 0.02) ** 2), np.exp(-((1 - db) / 0.02) ** 2))
    lum = c @ np.array([0.2126, 0.7152, 0.0722])
    rel = (lum / max(lum.mean(), 1e-3))[..., None]
    rel = 1 + (rel - 1) * 0.6
    col = np.clip(np.array(tint)[None, None] * rel * (0.95 + 0.05 * h[..., None]) * (1 - 0.03 * seam[..., None]), 0, 1)
    nq = height_to_normal(h, depth * size / 1024)
    nrm = _combine_normals(n, nq)
    rgh = np.clip(r * 0 + rough + 0.05 * seam[..., None], 0, 1)
    return _save_set(tag, col, nrm, rgh)


def knit_maps(tint, cols=24, rows=36, size=1024, seed=2):
    """Chunky knit: rows of V stitches."""
    tag = 'knit_' + hashlib.md5(json.dumps([tint, cols, rows, size]).encode()).hexdigest()[:10]
    if os.path.exists(os.path.join(WORK, f'{tag}_Color.jpg')):
        return {k: os.path.join(WORK, f'{tag}_{k}.jpg') for k in ('Color', 'NormalGL', 'Roughness')}
    v, u = np.mgrid[0:size, 0:size].astype(np.float32) / size
    x = u * cols
    fx = np.mod(x, 1.0)
    # each column is two leaning loops (the V)
    side = np.where(fx < 0.5, 1.0, -1.0)
    y = v * rows + side * (fx - 0.5) * 0.9
    fy = np.mod(y, 1.0)
    loop = np.sin(np.pi * fy) ** 0.7 * np.sin(np.pi * np.mod(fx * 2, 1.0)) ** 0.5
    fuzz = noise2(u, v, 40, seed, 3)
    h = loop * 0.85 + fuzz * 0.15
    col = np.array(tint)[None, None] * (0.55 + 0.5 * h[..., None])
    nrm = height_to_normal(h, 5.0)
    rgh = np.repeat((0.85 + 0.1 * (1 - h))[..., None], 3, -1)
    return _save_set(tag, col, nrm, rgh)


def tile_maps(cols=4, rows=8, color=(0.93, 0.93, 0.91), grout=(0.72, 0.71, 0.68), size=1024, stagger=True,
              gw=0.012, bevel=0.06, var=0.04, seed=3, gloss=0.08, tag='tile'):
    """Glazed tiles (default: 15 x 7.5 cm subway in running bond when one texture tile = 0.6 m). Colour varies per tile,
    edges are pillowed in the normal map, grout is rough."""
    key = 'tiles_' + hashlib.md5(json.dumps([cols, rows, color, grout, size, stagger, gw, bevel, var, seed, gloss,
                                              tag]).encode()).hexdigest()[:10]
    if os.path.exists(os.path.join(WORK, f'{key}_Color.jpg')):
        return {k: os.path.join(WORK, f'{key}_{k}.jpg') for k in ('Color', 'NormalGL', 'Roughness')}
    v, u = np.mgrid[0:size, 0:size].astype(np.float32) / size
    y = v * rows
    row = np.floor(y).astype(int)
    x = u * cols + (np.where(row % 2 == 1, 0.5, 0.0) if stagger else 0)
    col = np.floor(x).astype(int)
    fx, fy = np.mod(x, 1.0), np.mod(y, 1.0)
    # distance to tile edge in tile units, aspect corrected
    ax = cols / rows
    dx = np.minimum(fx, 1 - fx) / ax if ax else np.minimum(fx, 1 - fx)
    dy = np.minimum(fy, 1 - fy)
    d = np.minimum(dx * (rows / cols) if False else dx * ax / ax, dy)
    d = np.minimum(np.minimum(fx, 1 - fx) * (1.0 / cols) / (1.0 / rows), np.minimum(fy, 1 - fy))  # in row-height units
    gr = d < gw
    h = np.clip((d - gw) / bevel, 0, 1) ** 0.5
    rng = np.random.default_rng(seed)
    tv = rng.uniform(-1, 1, (rows + 2, cols * 2 + 4)).astype(np.float32)
    tvar = tv[np.mod(row, rows), np.mod(col, cols * 2 + 4)]
    glaze = noise2(u, v, 6, seed, 3) - 0.5
    base = np.array(color)[None, None] * (1 + var * tvar[..., None] + 0.03 * glaze[..., None])
    c = np.where(gr[..., None], np.array(grout)[None, None], base)
    c = c * (0.85 + 0.15 * np.where(gr, 1.0, h))[..., None]
    hh = np.where(gr, 0.0, 0.3 + 0.7 * h) + 0.01 * glaze
    n = height_to_normal(hh, 3.0 * size / 1024)
    r = np.where(gr, 0.85, gloss + 0.04 * (glaze + 0.5))
    return _save_set(key, c, n, np.repeat(r[..., None], 3, -1))
