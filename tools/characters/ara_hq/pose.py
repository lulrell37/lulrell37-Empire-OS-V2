# Stage 2: pose her like the photo (arms relaxed at her sides, knees close, feet arched for 15 cm platform pumps).
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
load("s1_body_rest")
rig = obj("rig"); act(rig); bpy.ops.object.mode_set(mode='POSE')
mw = rig.matrix_world
def upd(): bpy.context.view_layer.update()
def aim(name, d, roll_deg=0.0):
    """Turn a bone (in pose) so it points along world direction d, then roll it about its own axis."""
    pb = rig.pose.bones[name]; upd()
    cur = (mw @ pb.tail - mw @ pb.head).normalized()
    q = cur.rotation_difference(V(d).normalized())
    if roll_deg: q = mathutils.Quaternion(V(d).normalized(), math.radians(roll_deg)) @ q
    M = pb.matrix.copy(); loc = M.to_translation()
    R = (mw.to_3x3().inverted() @ q.to_matrix() @ mw.to_3x3()) @ M.to_3x3()
    pb.matrix = mathutils.Matrix.Translation(loc) @ R.to_4x4(); upd()
def bend(name, axis, deg):   # rotate a bone about its own local axis ('X','Y','Z')
    pb = rig.pose.bones[name]; pb.rotation_mode = 'XYZ'
    e = pb.rotation_euler.copy(); e["XYZ".index(axis)] += math.radians(deg); pb.rotation_euler = e; upd()
for pb in rig.pose.bones: pb.rotation_mode = 'QUATERNION'
P = dict(json.loads(ARGV[0])) if ARGV else dict(SPEC.get("pose", {}))
arm_out = P.get("arm_out", 0.2); fore = P.get("fore", 0.14); foot_deg = P.get("foot", 52)
for s, sx in (("L", 1), ("R", -1)):
    # legs: knees and feet in, as she stands in the photo
    aim(f"upperleg01.{s}", (sx * P.get("leg", 0.035), 0.0, -1)); aim(f"upperleg02.{s}", (sx * P.get("leg", 0.035), 0.0, -1))
    aim(f"lowerleg01.{s}", (sx * P.get("shin", -0.01), 0.015, -1)); aim(f"lowerleg02.{s}", (sx * P.get("shin", -0.01), 0.015, -1))
    # feet arched in the pumps, toes back to the platform
    a = math.radians(foot_deg); aim(f"foot.{s}", (sx * 0.06, -math.cos(a), -math.sin(a)))
    for t in range(1, 6):
        aim(f"toe{t}-1.{s}", (sx * 0.05 * (t - 3) * 0.3, -1, 0.0))
    # arms hang beside her hips, elbows a little soft, forearms slightly forward
    aim(f"shoulder01.{s}", None or (sx * 1, 0.0, -P.get("shoulder_drop", 0.18)))
    aim(f"upperarm01.{s}", (sx * arm_out, 0.04, -1)); aim(f"upperarm02.{s}", (sx * arm_out, 0.04, -1))
    aim(f"lowerarm01.{s}", (sx * (arm_out - 0.05), -fore, -1), P.get("twist", 0) * sx); aim(f"lowerarm02.{s}", (sx * (arm_out - 0.06), -fore, -1), P.get("twist", 0) * sx)
    aim(f"wrist.{s}", (sx * (arm_out - 0.12), -fore * 0.5, -1))
    # fingers relaxed, a soft curl
    for f in range(1, 6):
        for j, deg in ((1, 8), (2, 14), (3, 10)):
            n = f"finger{f}-{j}.{s}"
            if n in rig.pose.bones and f > 1: bend(n, 'X', deg)
bpy.ops.object.mode_set(mode='OBJECT')
# stand her so her soles sit at the top of a 5 cm platform at the ball: lowest skin point (toes) at 4.5 cm
body = obj("body"); upd(); dg = bpy.context.evaluated_depsgraph_get()
zs = [(body.matrix_world @ v.co).z for v in body.evaluated_get(dg).data.vertices]
rig.location.z += P.get("sole", 0.045) - min(zs); upd()
save("s2_posed")
