# Wrap a photo-derived face atlas onto the 3D HEAD MESH (not a card): blender -b --python bake_face.py -- in.glb out.glb atlas.png R G B [vmax]
# The atlas (face_atlas.py) is projected frontally onto the body mesh's head using the character's own eye positions (eyes at atlas
# (0.35,0.38)/(0.65,0.38), mouth ~one eye-distance below), masked to the front of the face with a soft edge, and BAKED (Cycles emit bake)
# into the skin texture's own UV layout, so the glTF stays one ordinary skinned mesh with one ordinary texture.
# The skin is also multiplied toward the photo's cheek colour (R G B, 0-1) so neck, arms and hands match the face.
import bpy, sys, os, math
from mathutils import Vector
A = sys.argv[sys.argv.index("--") + 1:]
IN, OUT, ATLAS = A[:3]; CHEEK = [float(x) for x in A[3:6]]; VMAX = float(A[6]) if len(A) > 6 else 0.86
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=IN)
body = bpy.data.objects["body"]; eyes = next(o for o in bpy.data.objects if o.name.startswith("eyes"))
ev = [eyes.matrix_world @ v.co for v in eyes.data.vertices]
L = [v for v in ev if v.x > 0]; R = [v for v in ev if v.x <= 0]
cl = sum(L, Vector()) / len(L); cr = sum(R, Vector()) / len(R)
cx, ez = (cl.x + cr.x) / 2, (cl.z + cr.z) / 2; ed = abs(cl.x - cr.x)
mat = body.data.materials[0]; nt = mat.node_tree; nodes, links = nt.nodes, nt.links
bsdf = next(n for n in nodes if n.type == 'BSDF_PRINCIPLED')
skin_node = bsdf.inputs["Base Color"].links[0].from_node
if skin_node.type != 'TEX_IMAGE':  # a Mix (tint) sits in front: follow it back to the texture
    skin_node = next(n for n in nodes if n.type == 'TEX_IMAGE')
skin = skin_node.image; W, H = skin.size
px = list(skin.pixels); n = len(px) // 4
mean = [sum(px[i*4+c] for i in range(0, n, 17)) / len(range(0, n, 17)) for c in range(3)]
# tint toward the photo's cheek (skin mean is a stand-in for the face's own colour; cheeks are the lightest, so cap the swing)
tint = [max(0.55, min(1.6, CHEEK[c] / max(mean[c], 0.05))) for c in range(3)]
def N(t, x, y): nd = nodes.new(t); nd.location = (x, y); return nd
def M(op, a, b=None, y=0, use_clamp=False):
    m = N('ShaderNodeMath', 0, y); m.operation = op; m.use_clamp = use_clamp
    for i, v in enumerate((a, b)):
        if v is None: continue
        if isinstance(v, (int, float)): m.inputs[i].default_value = v
        else: links.new(v, m.inputs[i])
    return m.outputs[0]
geo = N('ShaderNodeNewGeometry', 0, 0); sep = N('ShaderNodeSeparateXYZ', 0, 0); links.new(geo.outputs["Position"], sep.inputs[0])
nsep = N('ShaderNodeSeparateXYZ', 0, 0); links.new(geo.outputs["Normal"], nsep.inputs[0])
k = 0.30 / ed
u = M('ADD', M('MULTIPLY', M('SUBTRACT', sep.outputs["X"], cx), k), 0.5)
KV = 1.25   # MakeHuman's eye-to-mouth drop is ~0.8 of the eye distance (a photo's is ~1.0): squeeze the atlas so lips land on the mesh's lips
v = M('SUBTRACT', 0.38, M('MULTIPLY', M('SUBTRACT', sep.outputs["Z"], ez), k * KV))
comb = N('ShaderNodeCombineXYZ', 0, 0); links.new(u, comb.inputs[0]); links.new(M('SUBTRACT', 1.0, v), comb.inputs[1])   # image rows run top-down, Blender's V runs up
ph = N('ShaderNodeTexImage', 0, 0); ph.image = bpy.data.images.load(ATLAS); ph.extension = 'EXTEND'; ph.interpolation = 'Cubic'
links.new(comb.outputs[0], ph.inputs[0])
# ellipse mask in atlas space: centre (.5,.50), radii (.31,.42) -> 0 at the edge, soft over 0.35 of the radius
du = M('DIVIDE', M('SUBTRACT', u, 0.5), 0.31); dv = M('DIVIDE', M('SUBTRACT', v, 0.50), 0.42)
d = M('SQRT', M('ADD', M('MULTIPLY', du, du), M('MULTIPLY', dv, dv)))
ell = M('MULTIPLY', M('SUBTRACT', 1.0, d), 1 / 0.35, use_clamp=True)
face = M('MULTIPLY', M('SUBTRACT', 0.0, nsep.outputs["Y"]), 1.0)          # Blender: the character faces -Y
front = M('MULTIPLY', M('SUBTRACT', face, 0.30), 4.0, use_clamp=True)
low = M('MULTIPLY', M('SUBTRACT', VMAX, v), 12.0, use_clamp=True)        # keep a hand / phone over the chin out of the skin
mask = M('MULTIPLY', M('MULTIPLY', ell, front), low)
tx = N('ShaderNodeTexImage', 0, 0); tx.image = skin; tx.interpolation = 'Linear'
uvn = N('ShaderNodeUVMap', 0, 0); links.new(uvn.outputs[0], tx.inputs[0])
mul = N('ShaderNodeMix', 0, 0); mul.data_type = 'RGBA'; mul.blend_type = 'MULTIPLY'; mul.inputs[0].default_value = 1
links.new(tx.outputs["Color"], mul.inputs[6]); mul.inputs[7].default_value = tint + [1]
mix = N('ShaderNodeMix', 0, 0); mix.data_type = 'RGBA'
links.new(mask, mix.inputs[0]); links.new(mul.outputs[2], mix.inputs[6]); links.new(ph.outputs["Color"], mix.inputs[7])
em = N('ShaderNodeEmission', 0, 0); links.new(mix.outputs[2], em.inputs[0])
out = next(n for n in nodes if n.type == 'OUTPUT_MATERIAL'); keep = out.inputs["Surface"].links[0].from_socket
links.new(em.outputs[0], out.inputs["Surface"])
baked = bpy.data.images.new("skin_face", W, H); bn = N('ShaderNodeTexImage', 0, 0); bn.image = baked; nodes.active = bn
bpy.context.scene.render.engine = 'CYCLES'; bpy.context.scene.cycles.samples = 1; bpy.context.scene.cycles.device = 'CPU'
bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); bpy.context.view_layer.objects.active = body
bpy.ops.object.bake(type='EMIT', margin=8, use_clear=True)
baked.pack()
# put the baked image back into the ordinary material: original shader, texture now has the face
links.new(keep, out.inputs["Surface"]); skin_node.image = baked
for nd in (tx, em, bn, ph, mix, mul, geo, sep, nsep, comb, uvn): nodes.remove(nd)
for nd in [x for x in nodes if x.type == 'MATH']: nodes.remove(nd)
if skin_node.outputs["Color"].links and skin_node.outputs["Color"].links[0].to_node.type == 'MIX' and False: pass
print("BAKED", IN, "tint", [round(t, 2) for t in tint], "eyeDist", round(ed, 4))
bpy.ops.object.select_all(action='DESELECT')
for o in bpy.data.objects:
    if o.type in ('MESH', 'ARMATURE'): o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_animations=False, export_skins=True, export_apply=False,
                          export_image_format='AUTO', export_image_quality=90, export_yup=True)
