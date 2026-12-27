"""From the sculpt to the game: a light body with its own unwrapped skin, everything the sculpt has pressed into its pictures, and the skeleton src/dinoBody.js moves.
    .tools/blender.sh -b -t 3 --python tools/creatures/bake.py -- rex        opens out/creatures/rex_sculpt.blend, writes assets/models/creatures/rex.glb, rex_lod.glb and the catalogue line
The animal's own file (rex.py ...) says where its bones are and which chain of points each runs through: RIG.
"""
import os, sys, math, time, json, importlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from sculpt import *
from mathutils import Matrix, Vector
OUT = os.path.join(C.ROOT, 'assets', 'models', 'creatures'); CAT = os.path.join(OUT, 'catalog.json'); PRE = os.path.join(C.ROOT, 'scratch', 'office-look3', 'out', 'creatures'); C.PREVIEW_DIR = PRE
t0 = time.time(); lap = lambda w: print(f'[{round(time.time() - t0)}s] {w}', flush=True)


def pts(ob): n = len(ob.data.vertices); q = np.empty(n * 3); ob.data.vertices.foreach_get('co', q); q = q.reshape(-1, 3); return np.stack([-q[:, 1], q[:, 0], q[:, 2]], 1)


def weigh(ob, R):
    """each point goes with the bones of the limb it lies nearest, measured in that limb's own thickness"""
    P = pts(ob); names = [b[0] for b in R['bones']]; ix = {n: i for i, n in enumerate(names)}; T = np.zeros((len(P), len(names)))
    for L, J in R['chains']:
        S = catmull(L, 9); W = np.zeros((len(S), len(names)))
        for i in range(len(S)):
            w = {}
            for nm, at, wd in J:
                k = float(smooth((i / 9 - at) / wd + .5)) if at > -9 else 1.
                w = {a: b * (1 - k) for a, b in w.items()}; w[nm] = w.get(nm, 0) + k
            for a, b in w.items(): W[i, ix[a]] += b
        for s in range(0, len(P), 4000):
            q = np.linalg.norm(P[s:s + 4000, None] - S[None, :, :3], axis=2) / S[None, :, 3]; i = q.argmin(1); T[s:s + 4000] += W[i] / (q[np.arange(len(i)), i] + .12)[:, None] ** 9
    T /= T.sum(1)[:, None]
    if R.get('soft'):                                          # each point's share evened out with its neighbours' on the skin, or it tears where a limb folds
        E = np.empty(len(ob.data.edges) * 2, int); ob.data.edges.foreach_get('vertices', E); E = E.reshape(-1, 2); E = np.vstack([E, E[:, ::-1]]); dg = np.maximum(np.bincount(E[:, 0], minlength=len(P)), 1)[:, None]
        for _ in range(R['soft']): A = np.zeros_like(T); np.add.at(A, E[:, 0], T[E[:, 1]]); T = .4 * T + .6 * A / dg
    if R.get('mend'): T = R['mend'](P, T, ix)
    o = np.sort(T, 1)[:, -4][:, None]; T[(T < o) | (T < .012)] = 0; T /= T.sum(1)[:, None]
    for i, n in enumerate(names):
        g = ob.vertex_groups.new(name=n)
        for v in np.nonzero(T[:, i])[0]: g.add([int(v)], float(T[v, i]), 'REPLACE')


def select(*obs, active=None):
    for o in bpy.context.scene.objects: o.select_set(False)
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = active or obs[-1]


def unwrap(ob, slot=None, margin=.004, angle=62):
    select(ob); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT' if slot is not None else 'SELECT')
    if slot is not None: ob.active_material_index = slot; bpy.ops.object.material_slot_select()
    bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin, area_weight=.3); bpy.ops.object.mode_set(mode='OBJECT')


def charts(ob, fn):
    """seams where one piece of hide meets the next; scraps go to the neighbour they touch most"""
    me = ob.data; n = len(me.polygons); c = np.empty(n * 3); me.polygons.foreach_get('center', c); c = c.reshape(-1, 3); q = np.empty(n * 3); me.polygons.foreach_get('normal', q); q = q.reshape(-1, 3); w = lambda a: np.stack([-a[:, 1], a[:, 0], a[:, 2]], 1); K = fn(w(c), w(q)).astype(int)
    b = bmesh.new(); b.from_mesh(me); b.faces.ensure_lookup_table(); near = [[g.index for e in f.edges for g in e.link_faces if g != f] for f in b.faces]; mat = [f.material_index for f in b.faces]
    for _ in range(6):
        for i in range(n):
            v = [K[j] for j in near[i]]
            if v and v.count(K[i]) == 0 or (len(v) == 3 and v.count(K[i]) == 1 and v.count(max(set(v), key=v.count)) == 2): K[i] = max(set(v), key=v.count)
    # every separate patch of a chart; a patch under 60 faces joins whoever surrounds it
    for _ in range(5):
        seen = np.full(n, -1); P = []
        for i in range(n):
            if seen[i] >= 0: continue
            st, L = [i], []; seen[i] = len(P)
            while st:
                k = st.pop(); L.append(k)
                for j in near[k]:
                    if seen[j] < 0 and K[j] == K[i] and mat[j] == mat[i]: seen[j] = len(P); st.append(j)
            P.append(L)
        small = [L for L in P if len(L) < 60]
        for L in small:
            v = [K[j] for k in L for j in near[k] if seen[j] != seen[k] and mat[j] == mat[k]]
            if v:
                t = max(set(v), key=v.count)
                for k in L: K[k] = t
        if not small: break
    for e in b.edges: l = e.link_faces; e.seam = len(l) != 2 or K[l[0].index] != K[l[1].index] or mat[l[0].index] != mat[l[1].index]
    b.to_mesh(me); b.free(); lap(f'{len(P)} pieces of hide')


def flatten(ob, slot):
    select(ob); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); ob.active_material_index = slot; bpy.ops.object.material_slot_select()
    bpy.ops.uv.unwrap(method='ANGLE_BASED', fill_holes=True, margin=.004); bpy.ops.uv.minimize_stretch(iterations=30); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=.004, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')


def picture(name, size, data=False): im = bpy.data.images.new(name, size, size, alpha=False); im.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return im
def baked(name, imgs, coat=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; T = m.node_tree; B = T.nodes['Principled BSDF']; m['n'] = {}
    for k, im in imgs.items():
        n = T.nodes.new('ShaderNodeTexImage'); n.image = im; n.name = k
        if k == 'color': T.links.new(n.outputs[0], B.inputs['Base Color'])
        elif k == 'rough': T.links.new(n.outputs[0], B.inputs['Roughness'])
        else: q = T.nodes.new('ShaderNodeNormalMap'); T.links.new(n.outputs[0], q.inputs['Color']); T.links.new(q.outputs[0], B.inputs['Normal'])
    B.inputs['Metallic'].default_value = 0; return m


def bake(kinds, mats, high=None, low=None, cage=.010, samples=4):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples; sc.cycles.use_denoising = False; sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('THREADS', 3))
    b = sc.render.bake; b.use_selected_to_active = high is not None; b.cage_extrusion = cage; b.max_ray_distance = cage * 3; b.margin = 12; b.use_pass_direct = b.use_pass_indirect = False; b.use_pass_color = True
    select(*([high] if high else []), low)
    for k in kinds:
        for m in mats: n = m.node_tree.nodes; n.active = n[k]
        # what it is being baked onto must not feed its own shader while it bakes
        cut = []
        if high:
            for m in mats:
                T = m.node_tree
                for l in list(T.links):
                    if l.to_node.type == 'BSDF_PRINCIPLED': cut.append((T, l.from_socket, l.to_socket)); T.links.remove(l)
        bpy.ops.object.bake(type={'color': 'DIFFUSE', 'rough': 'ROUGHNESS', 'normal': 'NORMAL'}[k])
        for T, a, c in cut: T.links.new(a, c)
        lap(f'baked {k}')


def save(im, q=92):
    p = os.path.join(PRE, im.name + '.jpg'); s = bpy.context.scene.render.image_settings; s.file_format = 'JPEG'; s.quality = q; im.file_format = 'JPEG'; im.filepath_raw = p; im.save(quality=q); im.pack(); return p


def run(name):
    M = importlib.import_module(name); R = M.RIG; H = M.H; quick = 'quick' in sys.argv; bpy.ops.wm.open_mainfile(filepath=os.path.join(PRE, name + '_sculpt.blend')); D = bpy.data.objects
    high = max((o for o in D if o.type == 'MESH'), key=lambda o: len(o.data.vertices)); hard = [o for o in D if o.type == 'MESH' and o != high]; eyes = [o for o in hard if 'eye' in o.name]; rest = [o for o in hard if o not in eyes]
    low = C.dup(high, name + '_skin'); low.data.materials.clear()
    P = pts(low); keep = np.clip(R['dense'](P), .03, 1); g = low.vertex_groups.new(name='dense')
    for lv in np.unique(np.round(keep, 1)): g.add(np.nonzero(np.round(keep, 1) == lv)[0].tolist(), float(1 - lv), 'REPLACE')
    m = low.modifiers.new('d0', 'DECIMATE'); m.ratio = min(1, R['tris'] * 5 / C.tri_count(low)); low = C.apply_mods(low); m = low.modifiers.new('d', 'DECIMATE'); m.ratio = R['tris'] / C.tri_count(low); m.vertex_group = 'dense'; m.vertex_group_factor = 1.2; m.use_collapse_triangulate = True; low = C.apply_mods(low); low.vertex_groups.clear(); C.set_smooth(low); lap(f'light body {C.tri_count(low)} tris')
    for a in ('paint', 'mask'): low.data.color_attributes.remove(low.data.color_attributes[a])
    N = 1024 if quick else 2048; mats = []
    for part in ('head', 'body'):
        mt = baked(f'{name}_{part}', {'color': picture(f'{name}_{part}_c', N), 'normal': picture(f'{name}_{part}_n', N, True), 'rough': picture(f'{name}_{part}_r', N // 2, True)}); mats.append(mt); low.data.materials.append(mt)
    cut = R['head_from']
    ctr = np.array([tuple(f.center) for f in low.data.polygons]); ctr = np.stack([-ctr[:, 1], ctr[:, 0], ctr[:, 2]], 1); hd = R['is_head'](ctr) if 'is_head' in R else ctr[:, 0] > cut
    for f, k in zip(low.data.polygons, hd): f.material_index = 0 if k else 1
    charts(low, R['charts']); [flatten(low, i) for i in (0, 1)]
    lap('unwrapped'); bake(('color', 'rough', 'normal'), mats, high, low)
    # claws and teeth keep their shape; their grain is baked onto them. The eye has a picture of its own
    hd = C.join(rest, name + '_hard'); old = [s.material for s in hd.material_slots]; hm = {'color': picture(name + '_hard_c', 512)}
    unwrap(hd); him = picture(name + '_hard_c2', 512)
    def self_bake(ob, im, rough, nm, coat=0):
        for s in ob.material_slots: T = s.material.node_tree; n = T.nodes.new('ShaderNodeTexImage'); n.image = im; T.nodes.active = n
        sc = bpy.context.scene; b = sc.render.bake; b.use_selected_to_active = False; b.use_pass_direct = b.use_pass_indirect = False; b.margin = 6; select(ob); bpy.ops.object.bake(type='DIFFUSE'); mt = baked(nm, {'color': im}); mt.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = rough
        if coat: mt.node_tree.nodes['Principled BSDF'].inputs['Coat Weight'].default_value = coat
        ob.data.materials.clear(); ob.data.materials.append(mt)
        for f in ob.data.polygons: f.material_index = 0
    self_bake(hd, him, .30, name + '_hard'); m = hd.modifiers.new('d', 'DECIMATE'); m.ratio = R.get('hard_ratio', .45); hd = C.apply_mods(hd)
    e0 = eyes[0]; unwrap(e0); uv = [tuple(l.uv) for l in e0.data.uv_layers.active.data]; eim = picture(name + '_eye_c', 512); mt = None; self_bake(e0, eim, .08, name + '_eye', 1.)
    for e in eyes[1:]:
        L = e.data.uv_layers.active or e.data.uv_layers.new(name='UVMap')
        for i, q in enumerate(uv): L.data[i].uv = q
        e.data.materials.clear(); e.data.materials.append(e0.data.materials[0])
    lap('claws, teeth, eyes'); ims = [i for i in bpy.data.images if i.name.startswith(name + '_')]
    for i in ims: save(i, 90 if i.name.endswith('_n') else 88)
    # skeleton
    weigh(low, R); lap('weighed'); B = {b[0]: b for b in R['bones']}
    for o in [hd] + eyes: C.apply_xform(o)
    for e in eyes: g = e.vertex_groups.new(name='head'); g.add(range(len(e.data.vertices)), 1, 'REPLACE')
    q = pts(hd); bone = R['hard_bone'](q) if 'hard_bone' in R else []
    for n, w in (R['hard_weigh'](q) if 'hard_weigh' in R else {}).items():
        g = hd.vertex_groups.new(name=n)
        for v in np.nonzero(np.asarray(w) > .01)[0]: g.add([int(v)], float(w[v]), 'REPLACE')
    for n in set(bone): g = hd.vertex_groups.new(name=n); g.add([int(i) for i in np.nonzero(bone == n)[0]], 1, 'REPLACE')
    for o in [low, hd] + eyes:
        if o.data.uv_layers.active: o.data.uv_layers.active.name = 'UVMap'
    ob = C.join([low, hd] + eyes, name); ob.data.transform(Matrix.Scale(H, 4)); ob.data.update(); bpy.data.objects.remove(high)
    ad = bpy.data.armatures.new(name + '_rig'); rig = C.link(bpy.data.objects.new(name + '_rig', ad)); C._select_only(rig); bpy.ops.object.mode_set(mode='EDIT'); E = {}
    for n, p, (f, x, z) in R['bones']: e = ad.edit_bones.new(n); e.head = (x * H, -f * H, z * H); e.tail = (x * H, -f * H, z * H + .1 * H); e.roll = 0; E[n] = e; e.parent = E.get(p)
    bpy.ops.object.mode_set(mode='OBJECT')
    def export(o, path, q):
        for m in list(o.modifiers): o.modifiers.remove(m)
        o.parent = rig; md = o.modifiers.new('rig', 'ARMATURE'); md.object = rig; select(o, rig, active=rig)
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=False, export_image_format='JPEG', export_image_quality=q, export_yup=True, export_skins=True, export_animations=False, export_materials='EXPORT', export_extras=False, export_influence_nb=4, export_tangents=False); return os.path.getsize(path)
    t = C.tri_count(ob); sz = export(ob, os.path.join(OUT, name + '.glb'), 88); lap(f'{name}.glb {t} tris {sz / 1e6:.2f} MB'); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(PRE, name + '_game.blend'))
    lod = C.dup(ob, name + '_lod'); lod.modifiers.clear(); m = lod.modifiers.new('d', 'DECIMATE'); m.ratio = 3000 / t; m.use_collapse_triangulate = True; lod = C.apply_mods(lod); C._scale_images(256, 256); lt = C.tri_count(lod); lsz = export(lod, os.path.join(OUT, name + '_lod.glb'), 80); lap(f'lod {lt} tris {lsz / 1e6:.2f} MB')
    cat = json.load(open(CAT)); cat[name] = {'file': name + '.glb', 'lod': name + '_lod.glb', 'hip': H, 'triangles': t, 'lodTriangles': lt, 'bytes': sz, 'lodBytes': lsz, 'description': R['about'], 'bones': {n: [round(q * H, 4) for q in (x, z, f)] for n, p, (f, x, z) in R['bones']}}; json.dump(dict(sorted(cat.items())), open(CAT, 'w'), indent=1)


def look(name, pose, cams):
    """the game's own model, put in a pose: pose {bone: (nod, turn, roll)} in radians"""
    M = importlib.import_module(name); bpy.ops.wm.open_mainfile(filepath=os.path.join(PRE, name + '_game.blend')); rig = bpy.data.objects[name + '_rig']; ob = bpy.data.objects[name]; from mathutils import Euler
    for b, r in pose.items():
        p = rig.pose.bones[b]; m = p.bone.matrix_local.to_3x3(); w = Euler((r[0], r[2], r[1])).to_matrix(); p.rotation_mode = 'QUATERNION'; p.rotation_quaternion = (m.inverted() @ w @ m).to_quaternion()
    rig.scale = (1 / M.H,) * 3; bpy.context.view_layer.update(); clay_view([ob], name + '_game', cams, 760, 24, False); lap('seen')


if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]
    if 'look' in a:
        M = importlib.import_module(a[0]); q = [x for x in a[2:] if x in M.CAMS]; pose = M.POSES[next((x for x in a if x in M.POSES), 'rest')]; look(a[0], pose, {k + ('_' + next((x for x in a if x in M.POSES), 'rest')): M.CAMS[k] for k in q})
    else: run(a[0])
