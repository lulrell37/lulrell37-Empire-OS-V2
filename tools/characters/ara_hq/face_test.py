# Fast face tries: several settings of her face in one go, small head-and-shoulders pictures (dressed stage), without rebuilding her.
#   CHAR=atlas blender.sh -b --python face_test.py -- s4_wear tries.json <out folder>     tries.json = [{"shape key or target": value, …}, …]
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
stage, tries, out = ARGV[0], json.load(open(ARGV[1])), ARGV[2]
load(stage); G = mpfb(); TS, LS = G["TS"], G["LS"]; troot = LS.get_mpfb_data("targets"); body = obj("body"); sc = bpy.context.scene
kb = body.data.shape_keys.key_blocks; base = {k.name: k.value for k in kb}; print("KEYS", [(k.name, round(k.value, 2)) for k in kb][-14:])
print("EYES", [(i.name, i.default_value if isinstance(i.default_value, (int, float)) else [round(x, 3) for x in i.default_value]) for o in bpy.data.objects if o.name.startswith("eyes_") for n in o.data.materials[0].node_tree.nodes if n.type == 'GROUP' for i in n.inputs if hasattr(i, "default_value")])
sc.render.engine = 'CYCLES'; sc.cycles.samples = 20; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 5; sc.cycles.transparent_max_bounces = 12
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Base Contrast'
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.5, .5, .52, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .35
hb = [o for o in bpy.data.objects if o.name.startswith("eyes_")][0]; dg = bpy.context.evaluated_depsgraph_get(); ev = hb.evaluated_get(dg)
c = sum((hb.matrix_world @ v.co for v in ev.data.vertices), V()) / len(ev.data.vertices) - V((0, 0, .03))
for loc, size, e in (((-1.2, -2.2, .9), 1.4, 170), ((1.5, -1.8, .2), 1.6, 60), ((.7, 1.6, 1), 1, 90)):
    l = bpy.data.lights.new("l", 'AREA'); l.size = size; l.energy = e; o = bpy.data.objects.new("l", l); link(o); o.location = c + V(loc); o.rotation_euler = (c - o.location).to_track_quat('-Z', 'Y').to_euler()
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); link(cam); sc.camera = cam; cam.data.lens = 135; cam.location = c + V((0, -1.1, 0)); cam.rotation_euler = (math.pi / 2, 0, 0)
sc.render.resolution_x = sc.render.resolution_y = 360; sc.render.use_persistent_data = True
for i, t in enumerate(tries):
    for k in kb:
        if k.name in base: k.value = base[k.name]
        else: k.value = 0
    for name, v in t.items():
        if name == "skin":          # {"tint": [r,g,b], "SSS strength": x, "Roughness": y}
            for m in body.data.materials:
                g = next((n for n in m.node_tree.nodes if n.type == 'GROUP'), None)
                if not g or m.name.endswith(("lips", "nails")): continue
                for a, b in v.items(): g.inputs["colorMixIn" if a == "tint" else a].default_value = (*b, 1) if a == "tint" else b
            continue
        if name == "lips":
            for m in body.data.materials:
                g = next((n for n in m.node_tree.nodes if n.type == 'GROUP'), None)
                if g and m.name.endswith("lips"): g.inputs["colorMixIn"].default_value = (*v, 1)
            continue
        hit = next((k for k in kb if k.name == name or k.name.endswith(name)), None)
        if hit is None:
            f = next((p for p in (os.path.join(troot, name + ".target.gz"), os.path.join(troot, "expression/units", SPEC.get("expression_set", "caucasian"), name + ".target.gz")) if os.path.exists(p)), None)
            if not f: print("NO", name); continue
            n0 = set(k.name for k in kb); TS.load_target(body, f, weight=v); print("ADD", name, [k.name for k in kb if k.name not in n0]); continue
        hit.value = v
    sc.render.filepath = os.path.join(out, f"try{i}.png"); bpy.ops.render.render(write_still=True); print("RENDERED", i)
