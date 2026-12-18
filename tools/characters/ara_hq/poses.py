# Test poses on the rigged stage (s10_rigged): proof the clothes, hair and accessories move with her bones.
#   blender.sh -b --python poses.py -- <pose name> [skel]
# Saves p_<pose>[_skel].blend for studio.py. "skel" also shows her skeleton through a see-through body.
# Bone axes (MPFB default rig, front is -Y): X bends (leg +X = back, knee +X bends, arm +X = forward, elbow +X bends,
# neck/spine +X = forward), upperarm Z raises sideways (+ on .L, - on .R), neck Y turns the head.
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
from mathutils import Quaternion as Q
pose = ARGV[0]; skel = "skel" in ARGV[1:]
load("s10_rigged")
rig = obj("rig")
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)
POSES = {
    "rest": {},
    "walk": {"upperleg01.L": [(X, -24)], "lowerleg01.L": [(X, 12)], "foot.L": [(X, -8)],
             "upperleg01.R": [(X, 16)], "lowerleg01.R": [(X, 38)], "foot.R": [(X, -14)],
             "upperarm01.L": [(X, -18)], "upperarm01.R": [(X, 22)], "lowerarm01.R": [(X, 18)], "lowerarm01.L": [(X, 8)],
             "spine03": [(Y, 5)], "neck02": [(Y, -4)]},
    "wave": {"upperarm01.R": [(Z, -62), (X, 28)], "lowerarm01.R": [(X, 105)], "wrist.R": [(X, -10)],
             "neck02": [(Z, -7), (Y, -10)], "spine03": [(Z, -3)], "upperleg01.L": [(X, -4)], "lowerleg01.L": [(X, 8)]},
    "hip": {"upperarm01.L": [(Z, 28), (X, -12)], "lowerarm01.L": [(X, 75)], "wrist.L": [(Z, 15)],
            "neck02": [(Y, 18), (X, 4)], "spine03": [(Z, 4)], "upperleg01.R": [(X, -6), (Z, -5)], "lowerleg01.R": [(X, 14)]},
}
for bone, rots in POSES[pose].items():
    pb = rig.pose.bones[bone]
    for ax, deg in rots:
        pb.rotation_quaternion = pb.rotation_quaternion @ Q(ax, math.radians(deg))
bpy.context.view_layer.update()
# keep her standing on the floor (the lowest shoe point at z=0)
dg = bpy.context.evaluated_depsgraph_get()
low = min((o.matrix_world @ v.co).z for o in bpy.data.objects if o.name.startswith("shoe_") and o.type == 'MESH'
          for v in o.evaluated_get(dg).data.vertices)
rig.location.z -= low; bpy.context.view_layer.update()
print("POSED", pose, "lifted", round(-low, 4))
if skel:
    # her bones as solid octahedra (face and toe/finger detail bones left out), glowing
    SKIP = ("oris", "tongue", "levator", "special", "orbicularis", "oculi", "temporalis", "risorius", "jaw", "eye", "toe", "breast")
    verts = []; faces = []
    for pb in rig.pose.bones:
        if not pb.bone.use_deform or pb.name.startswith(SKIP): continue
        h = rig.matrix_world @ pb.head; t = rig.matrix_world @ pb.tail; ax = t - h; L = ax.length
        if L < 1e-4: continue
        d = ax / L; a = d.orthogonal().normalized(); b = d.cross(a)
        r = max(0.004, min(0.022, L * 0.1)); m = h + d * L * 0.2; n = len(verts)
        verts += [h, m + a * r, m + b * r, m - a * r, m - b * r, t]
        faces += [(n, n + 1, n + 2), (n, n + 2, n + 3), (n, n + 3, n + 4), (n, n + 4, n + 1),
                  (n + 5, n + 2, n + 1), (n + 5, n + 3, n + 2), (n + 5, n + 4, n + 3), (n + 5, n + 1, n + 4)]
    me = bpy.data.meshes.new("skeleton"); me.from_pydata(verts, [], faces)
    sk = bpy.data.objects.new("skeleton", me); link(sk)
    em = bpy.data.materials.new("bone_glow"); em.use_nodes = True; nt = em.node_tree
    for nd in list(nt.nodes): nt.nodes.remove(nd)
    e = nt.nodes.new("ShaderNodeEmission"); e.inputs[0].default_value = (0.1, 0.85, 1.0, 1); e.inputs[1].default_value = 6
    o_ = nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(e.outputs[0], o_.inputs[0]); sk.data.materials.append(em)
    # everything she has on becomes see-through
    seen = set()
    for o in bpy.data.objects:
        if o.name == "skeleton" or o.type not in ('MESH', 'CURVES'): continue
        for slot in o.material_slots:
            m = slot.material
            if not m or m.name in seen or not m.use_nodes: continue
            seen.add(m.name); nt = m.node_tree
            out = next((n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL' and n.is_active_output), None)
            if not out or not out.inputs[0].links: continue
            src = out.inputs[0].links[0].from_socket
            tr = nt.nodes.new("ShaderNodeBsdfTransparent"); mx = nt.nodes.new("ShaderNodeMixShader")
            mx.inputs[0].default_value = 0.3
            nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(src, mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs[0])
save(f"p_{pose}" + ("_skel" if skel else ""))
