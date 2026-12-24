"""Pictures from inside the cavern (tools/interiors/cave_rock.py), the stone's own baked light only: .tools/blender.sh -b --python tools/interiors/cave_look.py"""
import bpy, os, math
from mathutils import Vector
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=R + '/assets/models/interior/bc_rock.glb')
S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.samples = 20; S.cycles.device = 'CPU'; S.render.resolution_x, S.render.resolution_y = 860, 480; S.view_settings.view_transform = 'AgX'
for m in bpy.data.materials:                      # the stone shown at its own colour, as the game's even light would
    if not m.use_nodes: continue
    nt = m.node_tree; b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not b or not b.inputs['Base Color'].links: continue
    e = nt.nodes.new('ShaderNodeEmission'); e.inputs[1].default_value = 3.2; nt.links.new(b.inputs['Base Color'].links[0].from_socket, e.inputs[0]); nt.links.new(e.outputs[0], next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL').inputs[0])
fl = [o for o in S.objects if o.type == 'MESH']; dg = [(o.matrix_world @ v.co).z for o in fl for p in o.data.polygons if o.data.materials[p.material_index].name.startswith('bc_floor') for v in (o.data.vertices[p.vertices[0]],)]; UP = sorted(dg)[len(dg) // 2]; print('floor at', UP)      # the model is kept with its lowest point (the chasm's bed) at 0
c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); S.collection.objects.link(c); S.camera = c; c.data.lens = 20
for k, (p, t) in enumerate((((-9, 17, 4.5), (6, -14, -3)), ((-15, 3, 4), (24, -12, -4)), ((20, 20, 6), (-6, -14, -1)), ((-18, 13, 2.2), (-23.5, 32, 3)))):
    c.location = (p[0], -p[1], p[2] + UP); d = Vector((t[0], -t[1], t[2] + UP)) - c.location; c.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); S.render.filepath = R + f'/scratch/office-look3/out/fixtures/cave_in{k}.png'; bpy.ops.render.render(write_still=True)
