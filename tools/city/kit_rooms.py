"""What stands behind every window downtown (owner, 2026-12-25: "go all out, entire game"): real furnished rooms and shops built from the
game's own furniture, each photographed straight on through its open front. src/windows.js puts them behind the glass with depth.
    .tools/blender.sh -b -t 3 --python tools/city/kit_rooms.py -- [rooms|shops] [only=<n>]
Out: .tools/tex-cache/kit/<rooms|shops>_<n>.png, joined by kit_rooms_join (ImageMagick): 4 x 4 rooms, 4 x 2 shops.
"""
import os, sys, math, random
import bpy
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import civic as K
import fronts as F
import common as C
OUT = '/home/runner/workspace/.tools/tex-cache/kit'
INT = os.path.join(F.ROOT, 'assets', 'models', 'interior')
os.makedirs(OUT, exist_ok=True)
# room = wall tint, floor asset, floor tint, [(model, x, y from the front, turn, scale)], lamp colour, width, height
W0, W1, W2, W3, W4 = (.78, .75, .69), (.60, .66, .66), (.74, .66, .55), (.42, .47, .50), (.82, .81, .79)
OAK, CARP, STONE = ('WoodFloor041', None), ('Carpet016', (.30, .31, .33)), ('Concrete034', (.55, .54, .52))
ROOMS = [
    (W0, OAK, [('sofa_sectional_modern', 0, 2.9, 0), ('jk_coffee', .1, 1.6, 0), ('floor_lamp_arc', -1.7, 3.1, 0), ('un_paint1', .4, 3.92, 0, 1.5)]),
    (W3, OAK, [('jk_sofa', -.2, 2.9, 0), ('jk_shelf', 1.65, 3.6, 0), ('ph_potted_plant_01', -1.75, 3.2, 0, 1.0), ('jk_art1', -.3, 3.92, 0, 1.5)]),
    (W2, OAK, [('dining_table_8', 0, 2.2, 0), ('dresser_modern', 0, 3.6, 0), ('un_paint2', 0, 3.92, 0, 1.7)]),
    (W1, CARP, [('bed_queen_modern', 0, 2.8, 0), ('nightstand_modern', -1.45, 3.5, 0), ('nightstand_modern', 1.45, 3.5, 0), ('jk_art2', 0, 3.92, 0, 1.9)]),
    (W0, OAK, [('jk_cook', -.6, 3.5, 0), ('jk_fridge', 1.4, 3.5, 0), ('jk_island', 0, 1.8, 0)]),
    (W4, CARP, [('desk_executive', 0, 2.3, 0), ('office_chair_executive', 0, 3.1, 0), ('bookshelf_builtin_120', -1.3, 3.75, 0), ('bookshelf_builtin_120', 1.3, 3.75, 0)]),
    (W4, CARP, [('pd_desk', -1.0, 1.9, 0), ('pd_desk', 1.0, 1.9, 0), ('pd_files', -1.4, 3.6, 0), ('pd_files', 1.3, 3.6, 0), ('un_paint3', 0, 3.92, 0, 1.8)]),
    (W3, CARP, [('un_longtable', 0, 2.2, 0), ('tv_flat_85', 0, 3.9, 0, 1.3)]),
    (W2, OAK, [('un_bookwall', 0, 3.6, 0), ('fd_chair', -.9, 1.9, 25), ('fd_table', .4, 1.8, 0)]),
    (W0, OAK, [('piano_grand', .2, 2.4, 0), ('un_paint4', 0, 3.92, 0, 1.8), ('ph_potted_plant_02', -1.8, 3.4, 0, 1.0)]),
    (W1, OAK, [('jk_dtable', 0, 2.2, 0), ('ml_pend1', 0, 2.2, 0, 'c'), ('fd_dresser', 0, 3.6, 0)]),
    (W4, STONE, [('pw_racka', -1.0, 3.5, 0), ('pw_shelf', 1.2, 3.5, 0), ('dn_bike', 0, 1.9, 60)]),
    (W2, CARP, [('fd_bed', 0, 2.8, 0), ('fd_wardrobe', 1.6, 3.5, 0), ('fd_night', -1.4, 3.5, 0)]),
    (W3, OAK, [('fd_sofa', 0, 2.7, 0), ('fireplace_modern_linear', 0, 3.8, 0), ('ph_potted_plant_01', 1.7, 3.3, 0, 1.0)]),
    (W4, CARP, [('sc_tdesk', .6, 2.4, 0), ('sc_libshelf', -1.2, 3.6, 0), ('jk_art3', .7, 3.92, 0, 1.6)]),
    (W0, STONE, [('dn_tread', -1.0, 2.3, 0), ('dn_bench' if os.path.exists(INT + '/dn_bench.glb') else 'pd_lbench', .9, 2.4, 0), ('mirror_rect_120', 0, 3.92, 0, 1.0)]),
]
SHOPS = [
    ('cafe', (.14, .21, .18), OAK, [('ap_cafe', 0, 3.0, 0), ('fd_table', -1.3, 1.2, 0), ('fd_table', 1.4, 1.1, 0), ('bar_stool_modern', .2, 2.0, 0)]),
    ('clothes', W4, OAK, [('ml_forms', -.8, 1.1, 0), ('ml_rack1', -1.2, 3.4, 0), ('ml_rack2', 1.0, 3.4, 0), ('ml_table', .9, 1.7, 0)]),
    ('books', (.34, .22, .13), OAK, [('ml_bookwall', -1.0, 3.6, 0), ('ml_bookwall', 1.2, 3.6, 0), ('ml_bookt', .1, 1.7, 0)]),
    ('home', W0, OAK, [('ml_home', 0, 3.6, 0), ('ml_bags', -1.1, 1.4, 0), ('armchair_modern', 1.0, 1.6, -20)]),
    ('shoes', W3, CARP, [('ml_shoewall', 0, 3.7, 0), ('ml_fit', 0, 1.7, 0)]),
    ('jewel', (.12, .14, .19), CARP, [('ml_jewel', -.9, 1.5, 0), ('ml_jewel', .9, 1.5, 0), ('ml_art1', 0, 3.92, 0, 1.7), ('ml_perfume', 0, 3.4, 0)]),
    ('barber', W1, ('Tiles074', None), [('ml_vanity', -1.0, 3.6, 0), ('ml_vanity', 1.0, 3.6, 0), ('hs_recliner', 0, 1.9, 20)]),
    ('bar', (.20, .12, .09), OAK, [('fd_backbar', 0, 3.6, 0), ('fd_bar', 0, 2.4, 0), ('fd_stool', -.8, 1.6, 0), ('fd_stool', .0, 1.6, 0), ('fd_stool', .8, 1.6, 0)]),
]
D = 4.0


def bring(name):
    was = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=f'{INT}/{name}.glb')
    new = [o for o in bpy.data.objects if o not in was]
    bpy.context.view_layer.update()
    ms = [o for o in new if o.type == 'MESH']
    lo = [min((o.matrix_world @ Vector(c))[i] for o in ms for c in o.bound_box) for i in range(3)]
    hi = [max((o.matrix_world @ Vector(c))[i] for o in ms for c in o.bound_box) for i in range(3)]
    e = bpy.data.objects.new('at', None)
    C.link(e)
    for o in new:
        if o.parent is None:
            o.parent = e
    return e, lo, hi


def shoot(kind, i, w, h, wall, floor, things, px):
    C.reset()
    C.MATS.clear() if hasattr(C, 'MATS') else None
    P = C.pbr('wall', asset='Plaster001', tint=wall, mix=.95, rough=.9, normal=.3)
    CE = C.pbr('ceil', color=(.80, .79, .77), rough=.95, rough_tex=False, normal_tex=False)
    FL = C.pbr('floor', asset=floor[0], tint=floor[1], rough=.5, normal=.6) if floor[1] else C.pbr('floor', asset=floor[0], rough=.45, normal=.6)
    for m, s, l in ((P, (w, .1, h), (0, D + .05, h / 2)), (P, (.1, D, h), (-w / 2 - .05, D / 2, h / 2)), (P, (.1, D, h), (w / 2 + .05, D / 2, h / 2)),
                    (CE, (w, D, .1), (0, D / 2, h + .05)), (FL, (w, D, .1), (0, D / 2, -.05)), (CE, (w, .03, .12), (0, D - .015, .06))):
        C.rbox('r', s, l, m, bev=0, uv=1.6)
    for t in things:
        n, x, y, r = t[:4]
        if not os.path.exists(f'{INT}/{n}.glb'):
            print('MISSING', n)
            continue
        e, lo, hi = bring(n)
        cx, cy = (lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2
        sx, sy = hi[0] - lo[0], hi[1] - lo[1]
        k = min(1, (w - .15) / max(sx, .01) if r == 0 else 1)
        z = -lo[2] * k
        if len(t) > 4 and t[4] == 'c':
            z = h - hi[2] * k
        elif len(t) > 4 and hi[2] - lo[2] < 1.9 and sy < .25:
            z = t[4] - (lo[2] + hi[2]) / 2 * k
        y = min(y, D - .02 - sy * k / 2)
        x = max(-w / 2 + sx * k / 2 + .03, min(w / 2 - sx * k / 2 - .03, x)) if r == 0 else x
        e.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(r), 4, 'Z') @ Matrix.Scale(k, 4) @ Matrix.Translation((-cx, -cy, 0))
    warm = (1, .80, .58) if kind == 'rooms' and i not in (5, 6, 7, 14, 15) else (1, .93, .84)
    for x, y, e, s in ((0, 1.6, 75, .7), (-w * .3, 3.2, 32, .25), (w * .3, 3.2, 32, .25)):
        l = bpy.data.lights.new('l', 'AREA')
        l.energy, l.size, l.color = e * (1.5 if kind == 'shops' else 1), s, warm
        o = bpy.data.objects.new('l', l)
        o.location = (x, y, h - .06)
        C.link(o)
        if kind == 'shops' or y > 2:
            m = bpy.data.materials.new('em')
            m.use_nodes = True
            b = m.node_tree.nodes['Principled BSDF']
            b.inputs['Emission Color'].default_value = (*warm, 1)
            b.inputs['Emission Strength'].default_value = 4
            C.rbox('lamp', (s, .12, .02), (x, y, h - .012), m, bev=0)
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('c')
    # the camera stands far back so the sides of the room only just show: the game works out their depth itself
    cam.type = 'PERSP'
    dist = 9.0
    cam.sensor_fit = 'HORIZONTAL'
    cam.angle = 2 * math.atan(w / 2 / (dist + 0))
    o = bpy.data.objects.new('c', cam)
    o.location = (0, -dist, h / 2)
    o.rotation_euler = (math.pi / 2, 0, 0)
    C.link(o)
    sc.camera = o
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = 48
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 5
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = px, round(px * h / w), 100
    sc.view_settings.view_transform = 'Standard'
    wd = sc.world or bpy.data.worlds.new('w')
    sc.world = wd
    wd.use_nodes = True
    wd.node_tree.nodes['Background'].inputs[1].default_value = .05
    sc.render.filepath = f'{OUT}/{kind}_{i:02d}.png'
    bpy.ops.render.render(write_still=True)
    print('ROOM', kind, i, flush=True)


a = C.args()
only = [int(x[5:]) for x in a if x.startswith('only=')]
for kind in [x for x in a if x in ('rooms', 'shops')] or ['rooms', 'shops']:
    for i, q in enumerate(ROOMS if kind == 'rooms' else SHOPS):
        if only and i not in only:
            continue
        if kind == 'rooms':
            shoot(kind, i, 4.0, 3.0, *q, 512)
        else:
            shoot(kind, i, 4.4, 3.3, *q[1:], 1024)
