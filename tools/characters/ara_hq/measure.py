# Her proportions as fractions of her barefoot height, to hold against the photo: CHAR=ara blender.sh -b --python measure.py
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
load("s1_body_rest"); b = obj("body"); rig = obj("rig")
for m in b.modifiers: m.show_viewport = m.type == 'ARMATURE'
bpy.context.view_layer.update(); me = b.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; nm = {g.index: g.name for g in b.vertex_groups}; bg = b.vertex_groups["body"].index; bn = rig.data.bones
P = []
for v, q in zip(b.data.vertices, me.vertices):
    if not any(g.group == bg and g.weight > .5 for g in v.groups): continue
    d = [(g.weight, nm[g.group]) for g in v.groups if nm[g.group] in bn]; P.append((b.matrix_world @ q.co, max(d)[1] if d else ""))
z0 = min(p.z for p, _ in P); H = max(p.z for p, _ in P) - z0; ARM = ("upperarm", "lowerarm", "wrist", "finger", "metacarpal", "shoulder")
def wid(f, half=False):
    q = [p.x for p, d in P if abs((p.z - z0) / H - f) < .006 and not d.startswith(ARM)]; q = [x for x in q if x > 0] if half else q
    return (max(q) - min(q)) / H if q else 0
print("HEIGHT", round(H, 3), "SHOULDER", round(2 * (rig.matrix_world @ rig.pose.bones["upperarm01.L"].head).x / H, 3))
fr = [(.50 + i * .01) for i in range(32)]; print("TORSO", {round(f, 2): round(wid(f), 3) for f in fr})
print("LEG", {round(.05 + i * .02, 2): round(wid(.05 + i * .02, True), 3) for i in range(21)})
br = [p for p, d in P if d.startswith("breast")]; a = min(br, key=lambda p: p.y); print("BUST APEX", round((a.z - z0) / H, 3), "under", round((min(p.z for p in br) - z0) / H, 3))
print("FACE", {round(f, 3): round(wid(f), 3) for f in (.86, .87, .88, .89, .90, .91, .92, .93)}, "KNEE", round(((rig.matrix_world @ rig.pose.bones["lowerleg01.L"].head).z - z0) / H, 3), "CHIN", round((min(p.z for p, d in P if d.startswith("jaw") ) - z0) / H, 3) if any(d.startswith("jaw") for _, d in P) else "")
