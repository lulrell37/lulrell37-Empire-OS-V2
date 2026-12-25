"""East Avenue with nothing held back, for still pictures (owner, 2026-12-25: "just go all out and take pictures"). The same buildings and
street pieces as the game's (rstreet.py) at full size, with full-size people and cars, drawn by Cycles. NOT the running game: say so.
    .tools/blender.sh -b -t 3 --python tools/city/street_hq.py -- build            → .tools/street_hq.blend
    .tools/blender.sh -b -t 4 <blend> --python tools/city/street_hq.py -- shot <view> <day|night> <px> <samples>"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, '..', 'interiors')]
import bpy
from mathutils import Matrix, Vector, Quaternion
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
MOD = ROOT + '/assets/models/'
SURF = ROOT + '/scratch/office-look3/assets/city/surf/'
BLEND = '/home/runner/workspace/.tools/street_hq.blend'
OUT = ROOT + '/scratch/office-look3/out/hq/'
ARGS = sys.argv[sys.argv.index('--') + 1:]
LAND, ROAD = .15, .02
PLANT = [(92.95, -89.6, .3), (92.95, -82.6, 2.1), (92.95, -63.4, 4.0), (107.05, -87.6, 1.2), (107.05, -79.4, 5.1), (107.05, -72.6, 3.0), (107.05, -60.0, .7)]
LAMPS = [(93.5, -86.4), (93.5, -67.2), (106.5, -83.6), (106.5, -63.6)]
g2b = lambda x, y, z: Vector((x, -z, y))


def build():
    import common as C, rstreet as S
    real = C.pbr

    def big(name, **k):
        if k.get('asset') or k.get('maps'):
            k['size'], k['nsize'] = 2048, 2048
        return real(name, **k)
    C.pbr = big
    S.slim = lambda o, tris: o
    S.goods = lambda: None
    C.reset(); C.MATS.clear()
    sc = bpy.context.scene
    rnd = random.Random(4)

    def put(o, x, y, z, yaw=0, s=1):
        o.matrix_world = Matrix.Translation(g2b(x, y, z)) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Scale(s, 4)
        return o

    def again(o, *a, **k):
        n = bpy.data.objects.new(o.name, o.data); sc.collection.objects.link(n)
        return put(n, *a, **k)

    def make(nm):
        random.seed(nm)
        o = S.B[nm]()[0]
        o = C.join(o, nm) if len(o) > 1 else o[0]
        o.name = nm
        print('BUILT', nm, C.tri_count(o), flush=True)
        return o
    put(make('rs_east'), 100, LAND, -75); put(make('rs_west'), 100, LAND, -75)
    P = math.pi
    L = make('rs_lamp')
    for i, (x, z) in enumerate(LAMPS + [(106.5, -104), (93.5, -106), (106.5, -45), (93.5, -45)]):
        (put if i == 0 else again)(L, x, LAND, z, P / 2)
    o = make('rs_planter')
    for i, (x, z, yaw) in enumerate(PLANT):
        (put if i == 0 else again)(o, x, LAND, z, yaw, .94 + .1 * ((yaw * 7) % 1))
    o = make('rs_scooter')
    for i, (x, z, yaw) in enumerate([(106.9, -76.1, .35), (106.75, -75.3, .12), (91.75, -79.6, 1.72)]):
        (put if i == 0 else again)(o, x, LAND, z, yaw)
    put(make('rs_hydrant'), 106.45, LAND, -68.6, -P / 2); put(make('rs_ubox'), 93.35, LAND, -93.4, P / 2); put(make('rs_bin'), 91.55, LAND, -88.3, .6)
    o = make('rs_manhole')
    for i, (x, y, z, yaw) in enumerate([(98.1, ROAD - .054, -70.4, .4), (102.2, ROAD - .054, -85.2, 1.9), (108.8, LAND - .054, -66.1, .1), (107.9, LAND - .054, -69.9, .8)]):
        (put if i == 0 else again)(o, x, y, z, yaw)
    o = make('rs_litter')
    spots = [(105.78, ROAD + .008, z) for z in (-97, -90, -83, -76, -70, -66, -59)] + [(94.22, ROAD + .008, z) for z in (-92, -85, -78, -64.5)] + [(110.25, LAND + .003, z) for z in (-84, -78.5, -71, -65)] \
        + [(91.1, LAND + .003, -82), (91.1, LAND + .003, -66.5), (107.9, LAND + .003, -73.4), (107.8, LAND + .003, -80.4), (108.6, LAND + .003, -61.5), (104.9, ROAD + .008, -72)]
    for i, (x, y, z) in enumerate(spots):
        (put if i == 0 else again)(o, x, y, z, rnd.uniform(0, 6.28) if 95 < x < 105 or 107 < x < 110 else (P / 2 if x > 100 else -P / 2))

    # ---- the ground
    mt = lambda n, s, **k: C.pbr(n, maps={'Color': SURF + s + '/color.jpg', 'Roughness': SURF + s + '/rough.jpg', 'NormalGL': SURF + s + '/normal.jpg'}, **k)
    walk, road = mt('hq_walk', 'rs_walk', normal=1.3), mt('hq_road', 'rs_road', normal=1.6)

    def mesh(name, v, f, uv, m):
        me = bpy.data.meshes.new(name); me.from_pydata(v, [], f)
        l = me.uv_layers.new(name='UVMap')
        for p in me.polygons:
            for li in p.loop_indices:
                l.data[li].uv = uv(me.vertices[me.loops[li].vertex_index].co)
        me.materials.append(m)
        o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
        return o

    def flat(name, x0, z0, x1, z1, h, m, t):
        return mesh(name, [(x0, -z0, h), (x1, -z0, h), (x1, -z1, h), (x0, -z1, h)], [(3, 2, 1, 0)] if z1 > z0 else [(0, 1, 2, 3)], lambda c: (c.x / t, c.y / t), m)
    flat('road', -60, -330, 260, 60, ROAD, road, 8)
    BLK = [(-100, -50), (-190, -112), (-38, 30)]         # blocks along the avenue; the streets lie between
    kerb = mt('hq_kerb', 'rs_walk', normal=1.0)
    n = kerb.node_tree; b = n.nodes['Principled BSDF']; src = b.inputs['Base Color'].links[0].from_socket
    hs = n.nodes.new('ShaderNodeHueSaturation'); hs.inputs['Saturation'].default_value = .45; hs.inputs['Value'].default_value = 1.12
    n.links.new(src, hs.inputs['Color']); n.links.new(hs.outputs['Color'], b.inputs['Base Color'])
    yel = C.pbr('hq_yellow', maps={'Color': SURF + 'rs_wear/color.jpg', 'NormalGL': SURF + 'rs_walk/normal.jpg'}, rough=.6)
    n = yel.node_tree; b = n.nodes['Principled BSDF']; w = b.inputs['Base Color'].links[0].from_socket
    mx = n.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs['A'].default_value = (.20, .18, .16, 1); mx.inputs['B'].default_value = (.70, .40, .045, 1)
    n.links.new(w, mx.inputs['Factor']); n.links.new(mx.outputs['Result'], b.inputs['Base Color'])
    SEC = [(-.17, LAND + .002), (-.022, LAND + .002), (-.006, LAND - .003), (.002, LAND - .02), (.018, ROAD + .014), (.024, ROAD + .010), (.42, ROAD + .003)]
    for a, c in BLK:
        for side, xk, xe in ((1, 105.8, 260), (-1, 94.2, -60)):
            flat('land', min(xk + side * .16, xe), a, max(xk + side * .16, xe), c, LAND, walk, 6)
            for tag, sec, z0, z1, m, up in [('kerb', SEC, a, c, kerb, 0)] + ([('ykerb', SEC[:5], *q, yel, .003) for q in ([(-71.6, -65.6)] if side > 0 else [(-80.4, -69.6)])] if a == -100 else []):
                N = max(1, int((z1 - z0) / 2)); V, Fa = [], []
                for i in range(N + 1):
                    for off, h in sec:
                        V.append((xk - side * off, -(z0 + (z1 - z0) * i / N), h + up))
                k = len(sec)
                for i in range(N):
                    for j in range(k - 1):
                        q = [i * k + j, i * k + j + 1, (i + 1) * k + j + 1, (i + 1) * k + j]
                        Fa.append(q if side < 0 else q[::-1])
                o = mesh(tag, V, Fa, lambda co: (co.y / 6, (co.x + co.z) / 6 + .31), m)
    pm = C.pbr('hq_paint', color=(.62, .60, .55), rough=.6); py = C.pbr('hq_paint_y', color=(.62, .34, .03), rough=.6)
    for m in (pm, py):
        n = m.node_tree; b = n.nodes['Principled BSDF']; t = C._img_node(n, SURF + 'rs_wear/color.jpg', True); n.links.new(t.outputs['Color'], b.inputs['Alpha'])
    H = ROAD + .004
    for x in (99.86, 100.14):
        flat('py', x - .055, -97, x + .055, -53, H, py, 3)
    for x in (96.6, 103.4):
        flat('pw', x - .05, -95, x + .05, -55, H, pm, 3)
        for z in range(-93, -56, 6):
            flat('pw', min(x, x + (2 if x > 100 else -2)), z, max(x, x + (2 if x > 100 else -2)), z + .1, H, pm, 3)
    for z0 in (-99.5, -54):
        for i in range(12):
            flat('zebra', 94.8 + i * .92, z0, 95.28 + i * .92, z0 + 3.2, H + .001, pm, 3)

    # ---- the city beyond: the game's own buildings
    def bld(f, x, z, yaw=0, s=1):
        p = MOD + f'fronts/{f}.glb'
        if not os.path.exists(p): print('MISSING', f); return None
        o = S.bring(p); o.name = 'far_' + f
        put(o, x, LAND, z, yaw, s)
        d = o.dimensions; print('FAR', f, [round(v, 1) for v in d], 'tris', C.tri_count(o), flush=True)
        return o
    for a in FAR:
        bld(*a)

    # ---- cars
    PAINT = {}
    def car(f, x, z, yaw, col, rough=.32, metal=.0):
        o = S.bring(MOD + f'vehicles/{f}.glb'); o.name = 'car_' + f
        for s in o.material_slots:
            m = s.material.copy(); s.material = m; b = next((q for q in m.node_tree.nodes if q.type == 'BSDF_PRINCIPLED'), None)
            if not b: continue
            k = m.name.split('.')[0]
            if k == 'paint_body':
                for q in list(b.inputs['Base Color'].links): m.node_tree.links.remove(q)
                b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
                b.inputs['Coat Weight'].default_value = 1; b.inputs['Coat Roughness'].default_value = .02
            elif 'glass' in k:
                b.inputs['Base Color'].default_value = (.35, .40, .40, 1); b.inputs['Roughness'].default_value = .01; b.inputs['Alpha'].default_value = .30
            elif k in ('lamp_tail', 'lamp_head'):
                b.inputs['Emission Strength'].default_value = .6 if k == 'lamp_tail' else .4
        put(o, x, ROAD, z, yaw)
        print('CAR', f, [round(v, 2) for v in o.dimensions], flush=True)
        return o
    van = car('f_cargovan_01', 104.72, -68.4, 0, (.012, .075, .26), .3)
    car('f_sports_01', 95.35, -66.5, P, (.36, .012, .012), .28, .3); car('f_suv_02', 95.35, -85.5, P, (.012, .012, .014), .3, .2)
    car('f_midsize_02', 104.75, -90.2, 0, (.42, .43, .45), .3, .8); car('f_taxi_01', 98.2, -108, P, (.75, .42, .02)); car('f_luxury_01', 101.7, -122, 0, (.02, .02, .025), .3, .4)

    # ---- people
    acts = {}
    was = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=MOD + 'officeWorker.glb')
    for a in bpy.data.actions: acts[a.name.split('|')[-1]] = a; a.use_fake_user = True
    for o in set(bpy.data.objects) - was: bpy.data.objects.remove(o)
    for a in acts.values():
        for fc in list(a.fcurves):
            if fc.data_path.endswith('location') or fc.data_path.endswith('scale'): a.fcurves.remove(fc)

    def person(f, x, z, yaw, clip='Walk_Loop', t=.2, tall=1.0, arms='swing'):
        was = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=MOD + f'characters/{f}.glb')
        new = [o for o in bpy.data.objects if o not in was]; arm = next(o for o in new if o.type == 'ARMATURE')
        for o in new:
            if o.type == 'MESH' and not o.find_armature() and not o.name.startswith('Icosphere'): pass
            if o.name.startswith('Icosphere'): bpy.data.objects.remove(o)
        new = [o for o in new if o.name in bpy.data.objects] if False else [o for o in bpy.data.objects if o not in was]
        arm.animation_data_create(); arm.animation_data.action = acts[clip]
        a = acts[clip]; f0, f1 = a.frame_range; sc.frame_set(int(f0 + (f1 - f0) * t)); bpy.context.view_layer.update()
        pose = {b.name: b.matrix_basis.copy() for b in arm.pose.bones}; arm.animation_data_clear()
        for b in arm.pose.bones: b.matrix_basis = pose[b.name]
        bpy.context.view_layer.update()
        root = arm
        while root.parent: root = root.parent
        W = arm.matrix_world.to_3x3(); Wi = W.inverted()

        def aim(bn, d):
            b = arm.pose.bones.get(bn); ch = arm.pose.bones.get({'upperarm': 'lowerarm', 'lowerarm': 'hand'}[bn[:-2]] + bn[-2:])
            cur = (W @ (ch.head - b.head)).normalized(); q = cur.rotation_difference(Vector(d).normalized())
            q = (Wi @ q.to_matrix() @ W).to_4x4(); M = b.matrix.copy(); h = M.translation.copy()
            M = Matrix.Translation(h) @ q @ Matrix.Translation(-h) @ M; b.matrix = M; bpy.context.view_layer.update()
        hd = lambda n: W @ arm.pose.bones[n].head
        left = (hd('thigh_l') - hd('thigh_r')).normalized(); fwd = left.cross(Vector((0, 0, 1))).normalized()
        toe = hd('ball_l') - hd('foot_l') if 'ball_l' in arm.pose.bones else fwd
        if toe.dot(fwd) < 0: fwd = -fwd
        for s, sg in (('_l', 1), ('_r', -1)):
            if arms == 'phone' and s == '_r':
                aim('upperarm' + s, Vector((0, 0, -1)) + fwd * .35 - left * .12); aim('lowerarm' + s, Vector((0, 0, .55)) + fwd * .9 + left * .35); continue
            o_ = '_r' if s == '_l' else '_l'
            sw = max(-.5, min(.5, (hd('calf' + o_) - hd('thigh' + o_)).normalized().dot(fwd))) if arms == 'swing' else .03
            aim('upperarm' + s, Vector((0, 0, -1)) + left * sg * .17 + fwd * sw * .8); aim('lowerarm' + s, Vector((0, 0, -1)) + left * sg * .05 + fwd * (sw * .9 + .20))
        ms = [o for o in new if o.type == 'MESH']; dg = bpy.context.evaluated_depsgraph_get(); lo = 1e9; hi = -1e9
        for o in ms:
            e = o.evaluated_get(dg); me = e.to_mesh(); M = e.matrix_world
            for v in me.vertices:
                h = (M @ v.co).z; lo = min(lo, h); hi = max(hi, h)
            e.to_mesh_clear()
        ang = math.atan2(fwd.x, -fwd.y)                    # what it faces now, as a turn from Blender's -Y (the game's +Z)
        k = tall
        root.matrix_world = Matrix.Translation(g2b(x, LAND, z)) @ Matrix.Rotation(yaw - ang, 4, 'Z') @ Matrix.Scale(k, 4) @ Matrix.Translation((0, 0, -lo)) @ root.matrix_world
        for o in ms:
            for s in o.material_slots:
                m = s.material; b = m and next((q for q in m.node_tree.nodes if q.type == 'BSDF_PRINCIPLED'), None)
                if not b: continue
                if m.name.startswith('skin'):
                    b.inputs['Subsurface Weight'].default_value = .12; b.inputs['Subsurface Radius'].default_value = (.6, .22, .10); b.inputs['Subsurface Scale'].default_value = .012
                    if not b.inputs['Roughness'].is_linked: b.inputs['Roughness'].default_value = .46
                elif m.name.startswith('clothes') or m.name.startswith('wm_'): b.inputs['Sheen Weight'].default_value = .25
        print('PERSON', f, round(hi - lo, 2), flush=True)
    for a in FOLK: person(*a[0], **a[1])
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=BLEND, compress=False)
    print('SAVED', os.path.getsize(BLEND) // 10**6, 'MB')


P = math.pi
FAR = [('gt_cityhall', 97, -205, 0, 1.0), ('bd_tower_a', 130, -150, 0, 1), ('bd_tower_b', 72, -140, 0, 1), ('ms_deco', 75, -112, P / 2, 1), ('bd_tower_c', 60, -200, 0, 1)]
# yaw 0 faces the camera's side (south), P faces away
FOLK = [(('resident2', 108.9, -78.6, 0), dict(t=.15)), (('dina', 108.1, -79.3, .06), dict(t=.62)), (('wm_dick', 109.4, -86.5, P), dict(t=.35)), (('resident4', 108.6, -92.5, 0), dict(t=.8)),
        (('deandre', 109.6, -72.9, -.5), dict(clip='Idle_Loop', t=.3, arms='phone')), (('haven', 92.0, -73.5, .1), dict(t=.1)), (('dino', 91.7, -84, P), dict(t=.55))]
VIEWS = {'walk': ((108.35, 1.62, -59.6), (107.45, 2.35, -80), 25), 'street': ((101.6, 1.7, -55.5), (102.4, 3.6, -84), 24), 'close': ((107.2, 1.6, -73.6), (109.0, 1.5, -79.6), 34),
         'over': ((94.2, 15, -51), (105.5, 2, -78), 26), 'shop': ((108.0, 1.6, -63.2), (112.2, 1.9, -70.5), 24)}


def light(kind, name, at, power, color, size=.1, aim=None, cone=70, blend=.6):
    d = bpy.data.lights.new(name, kind); d.energy = power; d.color = color
    if kind == 'AREA': d.shape = 'RECTANGLE'; d.size, d.size_y = size if isinstance(size, tuple) else (size, size)
    elif kind == 'SPOT': d.spot_size = math.radians(cone); d.spot_blend = blend; d.shadow_soft_size = size
    else: d.shadow_soft_size = size
    o = bpy.data.objects.new(name, d); bpy.context.scene.collection.objects.link(o); o.location = g2b(*at)
    if aim: o.rotation_euler = (g2b(*aim) - o.location).to_track_quat('-Z', 'Y').to_euler()
    return o


def shot(view, when, px, spp):
    sc = bpy.context.scene; night = when == 'night'
    w = sc.world or bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; nt = w.node_tree; nt.nodes.clear()
    bg = nt.nodes.new('ShaderNodeBackground'); out = nt.nodes.new('ShaderNodeOutputWorld'); nt.links.new(bg.outputs[0], out.inputs[0])
    if night:
        bg.inputs[0].default_value = (.020, .022, .034, 1); bg.inputs[1].default_value = .35
        W, H = (1, .66, .36), (1, .78, .52)
        for i, (x, z) in enumerate(LAMPS + [(106.5, -104), (93.5, -106)]): light('POINT', f'lamp{i}', (x, 4.0, z), 330, W, .16)
        for k in range(6):                                # a lamp on every column, washing down the stone, as in his picture
            for x, z, tx in ((109.98, -85.275 + k * 4.91, 110.6),): light('SPOT', f'col{k}', (x, 3.55, z), 150, H, .03, (tx, 0, z), 62, .8)
        for k, z in enumerate((-82.82, -77.91, -73, -68.09, -63.18)): light('AREA', f'shop{k}', (113.6, 3.3, z), 85, (1, .80, .56), (3.4, 2.4), (113.6, 0, z))
        for u in (-10.35, -6.75, -2.85, 2.85, 6.75, 10.35): light('SPOT', 'colw', (91.4, 3.4, -75 - u), 120, H, .03, (90.8, 0, -75 - u), 62, .8)
        light('SPOT', 'cityhall1', (80, 2, -170), 90000, (1, .16, .04), 1, (97, 30, -205), 80); light('SPOT', 'cityhall2', (114, 2, -170), 90000, (1, .16, .04), 1, (97, 30, -205), 80)
        light('POINT', 'far1', (106, 6, -128), 900, (1, .82, .62), .3); light('POINT', 'far2', (94, 6, -140), 900, (1, .82, .62), .3)
        expo = 1.0
    else:
        sky = nt.nodes.new('ShaderNodeTexSky'); sky.sky_type = 'NISHITA'; sky.sun_elevation = math.radians(38); sky.sun_rotation = math.radians(200); sky.sun_size = math.radians(1.2); sky.dust_density = 1.6; sky.sun_disc = True
        nt.links.new(sky.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .10; expo = .2
    for m in bpy.data.materials:                          # what glows: the lamps' glass, the signs, the windows with people home
        b = m.use_nodes and next((q for q in m.node_tree.nodes if q.type == 'BSDF_PRINCIPLED'), None)
        if not b: continue
        k = m.name.split('.')[0]
        G = {'rs_lampglass': 14, 'rs_shoplight': 9, 'rs_spot': 14, 'rs_letters': 5, 'rs_roomlit': 1.6, 'rs_room': .0}.get(k)
        if G is not None: b.inputs['Emission Strength'].default_value = G if night else G * .02
        elif not night and b.inputs['Emission Strength'].default_value > 0: b.inputs['Emission Strength'].default_value *= .2
    at, to, mm = VIEWS[view]
    cd = bpy.data.cameras.new('cam'); cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); sc.camera = cam
    cam.location = g2b(*at); cam.rotation_euler = (g2b(*to) - cam.location).to_track_quat('-Z', 'Y').to_euler(); cd.lens = mm; cd.clip_end = 900
    cd.dof.use_dof = True; cd.dof.focus_distance = 9; cd.dof.aperture_fstop = 5.6
    sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True
    try: c.denoiser = 'OPENIMAGEDENOISE'
    except Exception as e: c.use_denoising = False; print('NO DENOISER', e)
    c.max_bounces = 6; c.transparent_max_bounces = 16; c.sample_clamp_indirect = 4; c.use_light_tree = True; c.caustics_reflective = c.caustics_refractive = False
    sc.render.use_persistent_data = False; c.use_auto_tile = True; c.tile_size = 1024
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = expo
    sc.render.resolution_x = px; sc.render.resolution_y = px * 9 // 16; sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'PNG'; os.makedirs(OUT, exist_ok=True); sc.render.filepath = OUT + f'{view}-{when}.png'
    bpy.ops.render.render(write_still=True); print('SHOT', sc.render.filepath)


if ARGS and ARGS[0] == 'build': build()
elif ARGS and ARGS[0] == 'shot': shot(ARGS[1], ARGS[2], int(ARGS[3]), int(ARGS[4]))
