"""The oil over the study fire: Thomas and Martha Wayne, he a step behind her, one lamp from the left, everything else going to brown.
Two sitters built for it (characters.json wm_sitter_m / _f), lit and rendered here, then worked over in strokes.
    .tools/blender.sh -b --python tools/interiors/portrait.py -- <sitter_m.glb> <sitter_f.glb>
"""
import bpy, os, sys, math, random
from mathutils import Vector, Euler, Matrix
R = os.path.dirname(os.path.abspath(__file__)); a, b = sys.argv[sys.argv.index('--') + 1:][:2]; bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene


def sitter(path, x, y, turn, pose):
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path); new = [o for o in bpy.data.objects if o not in old]; arm = next(o for o in new if o.type == 'ARMATURE')
    if arm.animation_data: arm.animation_data_clear()
    bpy.context.view_layer.update()
    for n, ax, d in pose:                         # turned about an axis of the room, through the joint
        p = arm.pose.bones.get(n)
        if not p: print('no bone', n); continue
        M = arm.matrix_world @ p.matrix; o = M.to_translation(); M = Matrix.Translation(o) @ Matrix.Rotation(math.radians(d), 4, ax) @ Matrix.Translation(-o) @ M; p.matrix = arm.matrix_world.inverted() @ M; bpy.context.view_layer.update()
    root = bpy.data.objects.new('r', None); S.collection.objects.link(root)
    for o in new:
        if o.parent is None: o.parent = root
    root.scale = (1.05,) * 3 if x < 0 else (.97,) * 3; root.location = (x, y, 0); root.rotation_euler = (0, 0, math.radians(turn)); return root


arms = lambda k, l, r: [('upperarm_l', 'Y', k), ('upperarm_r', 'Y', -k), ('lowerarm_l', 'X', -l), ('lowerarm_r', 'X', -r), ('lowerarm_l', 'Z', -l * .8), ('lowerarm_r', 'Z', r * .8)]
sitter(a, -.19, .20, 11, arms(74, 14, 14) + [('Head', 'Z', 5), ('neck_01', 'X', -2)]); sitter(b, .17, -.14, -15, arms(73, 62, 54) + [('Head', 'Z', 9), ('Head', 'Y', 3)])
def mat(n, c, r): m = bpy.data.materials.new(n); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']; p.inputs['Base Color'].default_value = (*c, 1); p.inputs['Roughness'].default_value = r; return m
q = random.Random(4); V, Fc, n = [], [], 120                  # a hanging drape behind them, falling in folds
for j in range(2):
    for i in range(n): u = i / (n - 1) * 5 - 2.5; V.append((u, 1.35 + .10 * math.sin(u * 7 + math.sin(u * 2.3) * 1.6) + .04 * math.sin(u * 17), j * 3.6))
for i in range(n - 1): Fc.append((i, i + 1, n + i + 1, n + i))
me = bpy.data.meshes.new('d'); me.from_pydata(V, [], Fc); d = bpy.data.objects.new('d', me); S.collection.objects.link(d); me.materials.append(mat('drape', (.085, .032, .018), .8)); [setattr(p, 'use_smooth', True) for p in me.polygons]
def lamp(loc, to, e, s, c): l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = s; l.color = c; o = bpy.data.objects.new('l', l); S.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
lamp((-1.7, -1.9, 2.55), (0, 0, 1.45), 78, 1.25, (1., .82, .60)); lamp((2.2, -1.2, 1.5), (0, 0, 1.4), 17, 1.8, (.75, .66, .55)); lamp((1.3, 1.1, 2.6), (0, .2, 1.5), 20, .5, (1., .72, .45)); lamp((-1.0, .6, 2.9), (-.6, 1.4, 1.6), 22, .6, (1., .62, .34))
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.020, .013, .008, 1)
c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(c); S.camera = c; c.data.lens = 150; c.location = (0, -4.35, 1.56); c.rotation_euler = (Vector((-.01, 0, 1.53)) - c.location).to_track_quat('-Z', 'Y').to_euler()
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = 90; S.cycles.use_denoising = True; S.render.resolution_x, S.render.resolution_y = 860, 1188; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'
S.use_nodes = True; t = S.node_tree; rl = next(x for x in t.nodes if x.type == 'R_LAYERS'); out = next(x for x in t.nodes if x.type == 'COMPOSITE'); k = t.nodes.new('CompositorNodeKuwahara'); k.variation = 'ANISOTROPIC'; k.inputs['Size'].default_value = 7.; k.uniformity = 4; k.sharpness = .8; k.eccentricity = 1.6
t.links.new(rl.outputs['Image'], k.inputs['Image']); t.links.new(k.outputs[0], out.inputs['Image'])
os.makedirs(os.path.join(R, 'art'), exist_ok=True); S.render.filepath = os.path.join(R, 'art', 'wayne_portrait.png'); bpy.ops.render.render(write_still=True); print('PAINTED')
