"""The dogs: real sculptures under open licences (CC BY, makers named in src/credits.js) given the skeleton src/dinoBody.js moves, coats of our own colouring, a light body and a far one.
    .tools/blender.sh -b -t 3 --python tools/creatures/real_pet.py -- boxer [see]      writes assets/models/creatures/dog_boxer.glb, its lod and the catalogue line; see = pictures in out/creatures
Units: the withers are 1 high, it looks along +f. Points are (f, z) read off the side view with a grid laid over it (out/petgrid.py)."""
import os, sys, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, bpy
import bake as BK
from bake import C, OUT, CAT, PRE, weigh, select, pts, smooth, clay_view, lap
from mathutils import Matrix, Euler
SRC = os.path.join(C.ROOT, 'scratch', 'office-look3', 'out', 'anisrc')
lum = lambda c: c @ np.array([.30, .59, .11])
def mix(a, b, k): return a + (b - a) * k[:, None]
def brown_eyes(c):                                              # the sculptor gave him blue eyes; ours are brown
    k = smooth((c[:, 2] - np.maximum(c[:, 0], c[:, 1]) * 1.04) / .06); return mix(c, lum(c)[:, None] * np.array([1.35, .78, .42]), k)
def boxer(c): c = brown_eyes(c); s = c.max(1) - c.min(1); k = smooth((s / (c.max(1) + .02) - .18) / .2); return np.clip(mix(c * .86, c * np.array([1.30, 1.12, .80]), k), 0, 1)
def cane(c):                                                    # a slate coat, the white kept only as a grey bib
    c = brown_eyes(c); l = lum(c); s = (c.max(1) - c.min(1)) / (c.max(1) + .02); w = smooth((l - .42) / .3) * (1 - smooth((s - .2) / .2)); g = (.055 + l * .36)[:, None] * np.array([.96, .98, 1.05]); return np.clip(mix(g, c * .42, w), 0, 1)
def dobe(c):                                                    # black and rust: the orange was a cartoon's, and there was blue in the black
    l = lum(c); s = c.max(1) - c.min(1); r = smooth((c[:, 0] - c[:, 2] - .16) / .22); return np.clip(mix((.012 + l * .62)[:, None] * np.array([1.03, 1, .97]), l[:, None] * np.array([1.28, .70, .38]) * .92, r), 0, 1)
def lab(c): return np.clip(c * np.array([.93, .86, .74]), 0, 1)
D = {
 'boxer': dict(src='8a495827', fn=lambda P: np.c_[P[:, 2], P[:, 0], P[:, 1]], h=4.08, zero=.24, name='a boxer, brindle', coat=boxer, tris=15000, rough=.52,
   spine=[(-.80, .82, .12), (-.70, .80, .17), (-.55, .80, .18), (-.35, .78, .18), (-.15, .75, .22), (.05, .73, .24), (.18, .80, .22), (.22, .95, .18), (.25, 1.10, .15), (.32, 1.22, .14), (.42, 1.38, .15), (.50, 1.36, .13), (.63, 1.29, .10)],
   hips=(-.62, .84), sp=(-.36, .82), ch=(-.10, .82), n1=(.15, .90), n2=(.25, 1.12), hd=(.345, 1.29), tail=[(-.68, .88), (-.75, .925), (-.79, .955), (-.82, .97), (-.86, .965)], tr=.045,
   hind=[(-.63, .80, .13), (-.60, .56, .10), (-.73, .44, .07), (-.86, .36, .05), (-.93, .29, .05), (-.90, .16, .045), (-.85, .07, .05), (-.76, .035, .06)], hj=[(-.64, .78), (-.585, .56), (-.93, .30), (-.855, .065)],
   fore=[(.13, .72, .13), (.05, .54, .09), (.07, .42, .065), (.11, .28, .05), (.13, .20, .042), (.135, .12, .042), (.17, .05, .05), (.24, .03, .055)], fj=[(.16, .70), (.045, .51), (.13, .18)]),
 'doberman': dict(src='2f9986e6', nth=2, fn=lambda P: np.c_[-P[:, 0], P[:, 2], P[:, 1]], h=1.12, zero=.24, name='a Doberman, black and rust', coat=dobe, tris=16300, smooth=1, rough=.42,
   spine=[(-.70, .74, .10), (-.58, .75, .15), (-.38, .79, .17), (-.15, .78, .20), (.05, .75, .21), (.16, .82, .19), (.20, .95, .16), (.26, 1.08, .13), (.31, 1.18, .11), (.38, 1.25, .11), (.48, 1.21, .08), (.60, 1.20, .05)],
   hips=(-.56, .80), sp=(-.34, .83), ch=(-.10, .84), n1=(.14, .90), n2=(.24, 1.08), hd=(.325, 1.205), tail=[(-.66, .775), (-.71, .785), (-.725, .787), (-.735, .789), (-.745, .79)], tr=.03,
   hind=[(-.58, .74, .10), (-.56, .56, .075), (-.68, .44, .05), (-.82, .35, .036), (-.93, .27, .034), (-.955, .16, .028), (-.95, .06, .03), (-.90, .03, .04)], hj=[(-.60, .74), (-.545, .55), (-.93, .275), (-.95, .055)],
   fore=[(.15, .70, .09), (.11, .52, .065), (.12, .42, .045), (.135, .30, .034), (.145, .20, .032), (.16, .11, .030), (.20, .05, .032), (.25, .035, .04)], fj=[(.17, .68), (.10, .50), (.145, .19)]),
 'lab': dict(src='a89b49b3', fn=lambda P: np.c_[-P[:, 0], P[:, 2], P[:, 1]], h=17.2, zero=.24, name='a young yellow Labrador', coat=lab, tris=15000, rough=.6, ears=lambda P: (np.abs(P[:, 1]) > .155) & (P[:, 0] > .455) & (P[:, 2] > 1.02),
   spine=[(-.68, .82, .12), (-.55, .80, .19), (-.35, .76, .21), (-.15, .72, .23), (.05, .70, .26), (.22, .74, .26), (.35, .86, .24), (.45, .99, .21), (.53, 1.10, .19), (.62, 1.20, .19), (.75, 1.20, .16), (.90, 1.17, .10)],
   hips=(-.54, .84), sp=(-.30, .82), ch=(-.04, .82), n1=(.27, .90), n2=(.42, 1.04), hd=(.545, 1.15), tail=[(-.66, .94), (-.80, 1.02), (-.90, 1.10), (-1.0, 1.19), (-1.10, 1.27)], tr=.05,
   hind=[(-.56, .76, .13), (-.47, .54, .10), (-.60, .42, .07), (-.72, .37, .06), (-.80, .31, .05), (-.80, .18, .05), (-.77, .08, .05), (-.68, .04, .06)], hj=[(-.58, .74), (-.455, .52), (-.80, .325), (-.775, .075)],
   fore=[(.25, .68, .12), (.17, .48, .085), (.17, .38, .065), (.18, .28, .06), (.19, .20, .055), (.195, .12, .055), (.22, .06, .06), (.29, .04, .06)], fj=[(.27, .66), (.15, .46), (.185, .20)])}
D['cane'] = dict(D['boxer'], name='a Cane Corso, slate', coat=cane)


def rig(d, P, sh):
    ax = np.abs(P[:, 1]); z = P[:, 2]; F = P[:, 0]; mid = np.median(F[z < .2]); mid = (F[z < .2].min() + F[z < .2].max()) / 2
    hx, fx = (float(ax[(z > .08) & (z < .30) & g].mean()) for g in (F < mid, F > mid)); print('legs stand at', round(hx, 3), round(fx, 3))
    at = lambda v: float(np.interp(v, [p[0] for p in d['spine']], range(len(d['spine'])))); s3 = lambda q: (q[0] + sh, 0, q[1])
    T = d['tail']; tail = [(d['tail'][0][0] + .06 + sh, 0, T[0][1] - .02, d['tr'])] + [(f + sh, 0, z, d['tr']) for f, z in T]; spine = [(f + sh, 0, z, r) for f, z, r in d['spine']]
    side = lambda L, x, s: [(f + sh, (x * (.72 if i == 0 else .92 if i == 1 else 1)) * s, z, r) for i, (f, z, r) in enumerate(L)]; J = lambda q, x, s: (q[0] + sh, x * s, q[1])
    def mend(P, T, ix):
        if 'ears' in d: k = d['ears'](P - np.array([sh, 0, 0])); T[k] = 0; T[k, ix['head']] = 1
        nose = P[:, 0] - sh > d['hd'][0] + .14; T[nose] = 0; T[nose, ix['head']] = 1; return T
    B = [('root', None, (0, 0, 0)), ('hips', 'root', s3(d['hips'])), ('spine', 'hips', s3(d['sp'])), ('chest', 'spine', s3(d['ch'])), ('neck1', 'chest', s3(d['n1'])), ('neck2', 'neck1', s3(d['n2'])), ('head', 'neck2', s3(d['hd'])), ('tail1', 'hips', s3(T[0]))] + [(f'tail{i + 1}', f'tail{i}', s3(T[i])) for i in (1, 2, 3)]
    ch = [(spine, [('hips', -99, 1), ('spine', at(d['sp'][0]), 1.2), ('chest', at(d['ch'][0]), 1.2), ('neck1', at(d['n1'][0]), 1.2), ('neck2', at(d['n2'][0]), 1.), ('head', at(d['hd'][0]), .8)]), (tail, [('hips', -99, 1), ('tail1', 1., .8), ('tail2', 2., 1.), ('tail3', 3., 1.), ('tail4', 4., 1.)])]
    for s, t in ((1, '_l'), (-1, '_r')):
        a, b, m, f = d['hj']; u, v, w = d['fj']
        B += [('thigh' + t, 'hips', J(a, hx * .72, s)), ('shin' + t, 'thigh' + t, J(b, hx * .95, s)), ('meta' + t, 'shin' + t, J(m, hx, s)), ('foot' + t, 'meta' + t, J(f, hx, s)), ('arm' + t, 'chest', J(u, fx * .75, s)), ('fore' + t, 'arm' + t, J(v, fx * .95, s)), ('hand' + t, 'fore' + t, J(w, fx, s))]
        ch += [(side(d['hind'], hx, s), [('hips', -99, 1), ('thigh' + t, .25, .9), ('shin' + t, 1.2, .9), ('meta' + t, 4., .8), ('foot' + t, 6., .6)]), (side(d['fore'], fx, s), [('chest', -99, 1), ('arm' + t, .25, .9), ('fore' + t, 1.1, .8), ('hand' + t, 4., .7)])]
    return {'bones': B, 'chains': ch, 'mend': mend}


def pic(im, name, fn, n):
    im = im.copy(); im.name = name
    if max(im.size) > n: im.scale(n, n)
    if fn:
        q = np.empty(im.size[0] * im.size[1] * 4, np.float32); im.pixels.foreach_get(q); q = q.reshape(-1, 4); q[:, :3] = fn(q[:, :3].astype(np.float64)); im.pixels.foreach_set(q.ravel()); im.update()
    im.pack(); return im


def run(k, see):
    d = D[k]; name = 'dog_' + k; C.reset(); bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, d['src'] + '.glb')); O = sorted((o for o in bpy.data.objects if o.type == 'MESH' and len(o.data.polygons) > 1500), key=lambda o: int(''.join(c for c in o.name if c.isdigit()) or 0)); o = O[d.get('nth', 0)]
    print([(q.name, len(q.data.polygons)) for q in O]); pose = 'nth' not in d; W = o.matrix_world.copy() if pose else Matrix(); n = len(o.data.vertices); Q = np.empty(n * 3); o.data.vertices.foreach_get('co', Q); Q = Q.reshape(-1, 3)
    # Blender has turned the file's Y up to Z: back to the file's own axes, where the side view was measured
    if pose: M = np.array(W); Q = Q @ M[:3, :3].T + M[:3, 3]
    Q = np.c_[Q[:, 0], Q[:, 2], -Q[:, 1]]; P = d['fn'](Q) / d['h']; P[:, 2] -= P[:, 2].min(); P[:, 1] -= (np.percentile(P[:, 1], 1) + np.percentile(P[:, 1], 99)) / 2
    t = P[P[:, 2] < .05, 0]; m = (t.min() + t.max()) / 2; P[:, 0] -= t[t > m].mean() - d['zero']; print('span', P.min(0).round(3), P.max(0).round(3)); hind = d['hj'][3][0]; sh = -(hind + d['fj'][2][0]) / 2 - .06
    if d['src'] == '8a495827': g = (np.abs(P[:, 1]) < .075) & (P[:, 0] > -.72) & (P[:, 0] < -.50) & (P[:, 2] < .66) & (P[:, 2] > .44); P[g, 2] = .60 + (P[g, 2] - .44) * .25
    P[:, 0] += sh; me = o.data.copy(); tex = [i for i in bpy.data.images if i.size[0] > 8]; print([(i.name, tuple(i.size)) for i in tex]); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); ob.data.vertices.foreach_set('co', np.c_[P[:, 1], -P[:, 0], P[:, 2]].ravel()); me.update()
    src = me.materials[0]; col = nrm = None
    for nd in src.node_tree.nodes:
        if nd.type == 'TEX_IMAGE' and nd.image: to = [l.to_node.type for l in nd.outputs[0].links]; nrm, col = (nd.image, col) if 'NORMAL_MAP' in to else (nrm, col or nd.image)
    for q in list(bpy.data.objects):
        if q != ob: bpy.data.objects.remove(q)
    for g in list(ob.vertex_groups): ob.vertex_groups.remove(g)
    # one skin again where the file had split it along the picture's edges, or the light breaks there
    select(ob); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.customdata_custom_splitnormals_clear() if hasattr(bpy.ops.mesh, 'customdata_custom_splitnormals_clear') else None; bpy.ops.mesh.remove_doubles(threshold=1e-5); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    if d.get('smooth'): s = ob.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 1; s.uv_smooth = 'PRESERVE_BOUNDARIES'; ob = C.apply_mods(ob)
    nt = C.tri_count(ob)
    if nt > d['tris'] * 1.05: s = ob.modifiers.new('d', 'DECIMATE'); s.ratio = d['tris'] / nt; s.use_collapse_triangulate = True; ob = C.apply_mods(ob)
    C.set_smooth(ob); im = {'color': pic(col, name + '_c', d['coat'], 1024)}
    if nrm: im['normal'] = pic(nrm, name + '_n', None, 1024); im['normal'].colorspace_settings.name = 'Non-Color'
    mt = BK.baked(name + '_coat', im); mt.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = d['rough']; ob.data.materials.clear(); ob.data.materials.append(mt)
    for f in ob.data.polygons: f.material_index = 0
    H = .86; R = rig(d, P, sh)
    P0 = pts(ob); print('weighing', len(P0)); weigh(ob, R); ob.data.transform(Matrix.Scale(H, 4)); ob.data.update(); ob.data.uv_layers.active.name = 'UVMap'
    ad = bpy.data.armatures.new(name + '_rig'); rg = C.link(bpy.data.objects.new(name + '_rig', ad)); C._select_only(rg); bpy.ops.object.mode_set(mode='EDIT'); E = {}
    for n, p, (f, x, z) in R['bones']: e = ad.edit_bones.new(n); e.head = (x * H, -f * H, z * H); e.tail = (x * H, -f * H, z * H + .1 * H); e.roll = 0; E[n] = e; e.parent = E.get(p)
    bpy.ops.object.mode_set(mode='OBJECT')
    def export(o, path, q):
        for m in list(o.modifiers): o.modifiers.remove(m)
        o.parent = rg; md = o.modifiers.new('rig', 'ARMATURE'); md.object = rg; select(o, rg, active=rg)
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=False, export_image_format='JPEG', export_image_quality=q, export_yup=True, export_skins=True, export_animations=False, export_materials='EXPORT', export_extras=False, export_influence_nb=4, export_tangents=False); return os.path.getsize(path)
    t = C.tri_count(ob); sz = export(ob, os.path.join(OUT, name + '.glb'), 88); lap(f'{name}.glb {t} tris {sz / 1e6:.2f} MB')
    if see:
        U = {'stand': {}, 'sit': {'hips': (-.8, 0, 0), 'neck1': (.36, 0, 0), 'neck2': (.28, 0, 0), 'thigh_l': (-.75, 0, 0), 'thigh_r': (-.75, 0, 0), 'shin_l': (1.5, 0, 0), 'shin_r': (1.5, 0, 0), 'meta_l': (-1.2, 0, 0), 'meta_r': (-1.2, 0, 0), 'arm_l': (.6, 0, 0), 'arm_r': (.6, 0, 0)}, 'step': {'thigh_l': (.45, 0, 0), 'shin_l': (.35, 0, 0), 'thigh_r': (-.4, 0, 0), 'arm_l': (-.45, 0, 0), 'arm_r': (.4, 0, 0), 'fore_r': (-.6, 0, 0), 'hand_r': (.5, 0, 0), 'head': (0, .5, 0), 'tail1': (0, .4, 0)}}
        for nm, po in U.items():
            for b in rg.pose.bones: b.rotation_mode = 'QUATERNION'; b.rotation_quaternion = (1, 0, 0, 0)
            for b, r in po.items(): p = rg.pose.bones[b]; q = p.bone.matrix_local.to_3x3(); w = Euler((r[0], r[2], r[1])).to_matrix(); p.rotation_quaternion = (q.inverted() @ w @ q).to_quaternion()
            rg.scale = (1 / H,) * 3; bpy.context.view_layer.update(); V = {nm: ((2.3, 3.4, 1.15), (0, 0, .70), 50)}
            if nm == 'stand': V['head'] = ((2.0, 1.1, 1.45), (d['hd'][0] + sh + .1, 0, 1.24), 85)
            clay_view([ob], name, V, 640, 24, False)
        for b in rg.pose.bones: b.rotation_quaternion = (1, 0, 0, 0)
        rg.scale = (1, 1, 1); bpy.context.view_layer.update()
    lo = C.dup(ob, name + '_lod'); lo.modifiers.clear(); s = lo.modifiers.new('d', 'DECIMATE'); s.ratio = 2600 / t; s.use_collapse_triangulate = True; lo = C.apply_mods(lo); C._scale_images(256, 256); lt = C.tri_count(lo); lsz = export(lo, os.path.join(OUT, name + '_lod.glb'), 80)
    cat = json.load(open(CAT)); cat[name] = {'file': name + '.glb', 'lod': name + '_lod.glb', 'hip': H, 'triangles': t, 'lodTriangles': lt, 'bytes': sz, 'lodBytes': lsz, 'description': d['name'], 'bones': {n: [round(q * H, 4) for q in (x, z, f)] for n, p, (f, x, z) in R['bones']}}; json.dump(dict(sorted(cat.items())), open(CAT, 'w'), indent=1); lap(f'lod {lt} tris {lsz / 1e6:.2f} MB')


if __name__ == '__main__': a = sys.argv[sys.argv.index('--') + 1:]; run(a[0], 'see' in a)
