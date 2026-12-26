# The skin of a Create-A-Sim base as pictures the game can show: the head on a 4K sheet of its own, the body on another. Colour, relief, and (light in the folds, roughness, blood) in one.
#   CHAR=base_f blender.sh -b --python ara_hq/base_bake.py      -> assets/sim/skin_f_head.jpg, _head_n.png, _head_o.jpg, _body…
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
import numpy as np
load(ARGV[0] if ARGV else "s4_eyes"); S = os.environ.get("AS") or CHAR[-1]; OUT = "/home/runner/workspace/.wt/game/scratch/office-look3/assets/sim"; SIZE = int(os.environ.get("TEX", 4096)); sc = bpy.context.scene
body = obj("body"); me = body.data; NB = 13380; HB = (.6395, .1475, .9955, .8195)
for o in list(bpy.data.objects):
    if o is not body and not o.name.startswith("eyes_"): bpy.data.objects.remove(o)
for m in list(body.modifiers):
    if m.type == 'ARMATURE': body.modifiers.remove(m)
    elif m.type == 'SUBSURF': m.levels = m.render_levels = 2; m.uv_smooth = 'NONE'
eyes = [o for o in bpy.data.objects if o.name.startswith("eyes_")]
for e in eyes: [e.modifiers.remove(m) for m in list(e.modifiers) if m.type == 'ARMATURE']; e.parent = None
base = me.uv_layers[0]; bn_ = base.name; n = len(me.loops); uv = np.empty(n * 2, np.float32); base.data.foreach_get("uv", uv); uv = uv.reshape(-1, 2); X = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get("co", X); X = X.reshape(-1, 3); hz = X[:NB, 2].max() - .28
head = np.zeros(n, bool); drop = np.zeros(n, bool)
for p in me.polygons:
    L = list(p.loop_indices); c = uv[L].mean(0); z = X[list(p.vertices)].mean(0)[2]
    if max(p.vertices) >= NB: drop[L] = True
    elif HB[0] < c[0] and HB[1] < c[1] < HB[3] and z > hz: head[L] = True
def pin(m):
    nt = m.node_tree
    for q in [q for q in nt.nodes if q.type == 'TEX_IMAGE' and not q.inputs[0].is_linked and q.name != "__bake"]: t = nt.nodes.new("ShaderNodeUVMap"); t.uv_map = bn_; nt.links.new(t.outputs[0], q.inputs[0])
    for q in [q for q in nt.nodes if q.type == 'TEX_COORD' and q.outputs["UV"].is_linked]:
        t = nt.nodes.new("ShaderNodeUVMap"); t.uv_map = bn_
        for l in list(q.outputs["UV"].links): nt.links.new(t.outputs[0], l.to_socket)
    for q in nt.nodes:
        if q.type == 'BSDF_PRINCIPLED':
            for k, v in (("Subsurface Weight", 0), ("Coat Weight", 0), ("Metallic", 0), ("Sheen Weight", 0)):
                for l in list(q.inputs[k].links): nt.links.remove(l)
                q.inputs[k].default_value = v
        if q.type == 'GROUP' and q.node_tree and "SSS strength" in q.inputs: q.inputs["SSS strength"].default_value = 0
mats = [m for m in dict.fromkeys(me.materials) if m]; [pin(m) for m in mats]
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.use_denoising = False; sc.render.threads_mode = 'AUTO'; b = sc.render.bake; b.use_selected_to_active = False; b.margin = 8; b.use_pass_direct = b.use_pass_indirect = False; b.use_pass_color = True; act(body)
def shot(kind, part, size, samples):
    H = size // 2; out = np.zeros((size, size, 3), np.float32); im = bpy.data.images.new("q", H, H, float_buffer=False); im.colorspace_settings.name = 'sRGB' if kind == 'DIFFUSE' else 'Non-Color'; sc.cycles.samples = samples
    U = uv.copy(); w = head if part == "head" else ~head
    if part == "head": U = (U - [HB[0], HB[1]]) / [HB[2] - HB[0], HB[3] - HB[1]]
    U[~w | drop] = -50
    lay = me.uv_layers.new(name="__q"); me.uv_layers.active = me.uv_layers["__q"]
    for m in mats: q = m.node_tree.nodes.new("ShaderNodeTexImage"); q.name = "__bake"; q.image = im; [setattr(x, "select", False) for x in m.node_tree.nodes]; q.select = True; m.node_tree.nodes.active = q
    for y in (0, 1):
        for x in (0, 1):
            me.uv_layers["__q"].data.foreach_set("uv", (U * 2 - [x, y]).astype(np.float32).ravel()); me.update(); im.generated_color = (0, 0, 0, 1); bpy.ops.object.bake(type=kind); a = np.empty(H * H * 4, np.float32); im.pixels.foreach_get(a); out[y * H:(y + 1) * H, x * H:(x + 1) * H] = a.reshape(H, H, 4)[..., :3]
    for m in mats: m.node_tree.nodes.remove(m.node_tree.nodes["__bake"])
    me.uv_layers.remove(me.uv_layers["__q"]); bpy.data.images.remove(im); print("PIECE baked", part, kind, size, np.round(out.mean((0, 1)), 3), flush=True); return out
def write(a, name, fmt, q=94):
    h, w = a.shape[:2]; im = bpy.data.images.new("w", w, h); px = np.ones((h, w, 4), np.float32); px[..., :3] = a; im.pixels.foreach_set(px.ravel()); im.filepath_raw = f"{OUT}/{name}"; im.file_format = fmt; im.save(quality=q) if fmt == 'JPEG' else im.save(); bpy.data.images.remove(im)
os.makedirs(OUT, exist_ok=True)
if os.environ.get("PAINT"):       # only the colour of the face, from a stage that has the make-up on: PAINT=1 AS=ara_paint CHAR=ara … -- s9_makeup
    write(shot('DIFFUSE', "head", SIZE, 1), f"skin_{S}_head.jpg", 'JPEG', 96); print("RENDERED paint", S); raise SystemExit
for part in ("head", "body"):
    write(shot('DIFFUSE', part, SIZE, 1), f"skin_{S}_{part}.jpg", 'JPEG', 95); write(shot('NORMAL', part, SIZE, 1), f"skin_{S}_{part}_n.png", 'PNG')
    ro = shot('ROUGHNESS', part, SIZE // 2, 1); ao = shot('AO', part, SIZE // 2, 48); write(np.stack([ao[..., 0], ro[..., 0], ro[..., 0] * 0], -1), f"skin_{S}_{part}_o.jpg", 'JPEG', 92)
# the average colour of the bare skin (its forehead and chest), so any skin tone he picks is laid on it exactly
print("RENDERED skin", S)
