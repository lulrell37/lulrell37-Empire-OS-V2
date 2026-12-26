# Photo-studio render of a stage file: soft key + fill + rim, a seamless backdrop, an 85 mm portrait lens.
#   blender.sh -b --python studio.py -- <stage blend name> <out prefix> <samples> <view,view,...> [WxH]
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
stage, outp, samples, views = ARGV[0], ARGV[1], int(ARGV[2]), ARGV[3].split(",")
res = [int(x) for x in (ARGV[4] if len(ARGV) > 4 else "800x1200").split("x")]
load(stage)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples
sc.cycles.use_denoising = True
try: sc.cycles.denoiser = 'OPENIMAGEDENOISE'
except Exception: pass
sc.cycles.max_bounces = 8; sc.cycles.transparent_max_bounces = 24
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Base Contrast'
sc.render.film_transparent = False
# world: a soft grey studio sky
w = bpy.data.worlds.new("studio"); sc.world = w; w.use_nodes = True
bg = w.node_tree.nodes["Background"]; bg.inputs[0].default_value = (1.0, 0.98, 0.95, 1); bg.inputs[1].default_value = 0.35      # a bright room, like his photos
# cyclorama
bpy.ops.mesh.primitive_plane_add(size=1); cyc = bpy.context.object; cyc.name = "cyc"
bm = bmesh.new(); prof = []
for i in range(20):   # floor flowing up into a wall behind her
    a = i / 19 * math.pi / 2; prof.append((0.0 + 1.2 * math.sin(a) * 0 + 0, 0))
bm.free()
me = bpy.data.meshes.new("cyc"); verts = []; faces = []
for j, (y, z) in enumerate([(-6 + k * 0.5, 0) for k in range(17)] + [(2.5 + 1.5 * math.sin(a), 1.5 - 1.5 * math.cos(a)) for a in [i / 10 * math.pi / 2 for i in range(1, 11)]] + [(4.0, 1.5 + k * 0.6) for k in range(1, 9)]):
    verts += [(-8, y, z), (8, y, z)]
n = len(verts) // 2
faces = [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(n - 1)]
me.from_pydata(verts, [], faces); bpy.data.objects.remove(cyc)
cyc = bpy.data.objects.new("cyc", me); link(cyc); smooth_shade(cyc)
cm = principled("cyc", (0.52, 0.51, 0.49), rough=0.9); cyc.data.materials.append(cm)
def area(name, loc, look, size, power, col=(1, 1, 1)):
    l = bpy.data.lights.new(name, 'AREA'); l.shape = 'RECTANGLE'; l.size = size[0]; l.size_y = size[1]; l.energy = power; l.color = col
    o = bpy.data.objects.new(name, l); link(o); o.location = loc
    d = (V(look) - V(loc)); o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); return o
area("key", (-1.6, -2.6, 2.4), (0, 0, 1.2), (2.4, 2.6), 135, (1.0, 0.97, 0.93))
area("fill", (2.2, -2.2, 1.5), (0, 0, 1.0), (2.4, 2.4), 45, (1.0, 0.98, 0.96))
area("rim", (0.8, 2.0, 2.6), (0, 0, 1.3), (1.6, 2.4), 90)
area("top", (0, -0.4, 3.4), (0, 0, 1.4), (2.0, 2.0), 30)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); link(cam); sc.camera = cam
cam.data.lens = 85; cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 24
sc.render.resolution_x, sc.render.resolution_y = res; sc.render.resolution_percentage = 100
# framing from her actual bounds
body = obj("body"); dg = bpy.context.evaluated_depsgraph_get()
pts = [body.matrix_world @ v.co for v in body.evaluated_get(dg).data.vertices]
zmin = min(p.z for p in pts); zmax = max(p.z for p in pts); H = zmax - zmin
head = max(pts, key=lambda p: p.z)
VIEWS = {   # (azimuth deg from front, target z as fraction of height, frame height in m, elevation offset)
  "front": (0, 0.52, H * 1.12, 0.0), "q": (35, 0.52, H * 1.12, 0.0), "side": (90, 0.52, H * 1.12, 0.0),
  "ref": (-70, 0.52, H * 1.12, 0.0), "back": (180, 0.52, H * 1.12, 0.0), "face": (0, 0.935, 0.34, 0.0), "faceq": (30, 0.935, 0.34, 0.0),
  "close": (22, 0.925, 0.17, 0.0), "eyez": (22, 0.9335, 0.036, 0.0), "mouthz": (22, 0.897, 0.04, 0.0), "bust": (0, 0.78, 0.75, 0.0), "legs": (15, 0.2, 0.9, 0.0), "feet": (35, 0.05, 0.4, 0.05), "hands": (70, 0.45, 0.42, 0.0),
  "headside": (90, 0.95, 0.5, 0.0), "headref": (-70, 0.95, 0.5, 0.0), "top": (20, 0.97, 0.45, 0.25), "hairback": (160, 0.95, 0.45, 0.05),
}
# backdrop and lights turn with the camera, so every view has the wall behind her and the same light on her
root = bpy.data.objects.new("studio_root", None); link(root)
for o in [cyc] + [o for o in bpy.data.objects if o.type == 'LIGHT']:
    o.parent = root
for v in views:
    az, fz, fh, el = VIEWS[v]
    root.rotation_euler = (0, 0, math.radians(az)); bpy.context.view_layer.update()
    tgt = V((0, (min(p.y for p in pts) + max(p.y for p in pts)) / 2, zmin + fz * H))
    if v in ("front", "q", "side", "back", "ref"):      # the whole figure, from the floor (platforms included) to the top of her hair
        top_ = zmax + .12; fh = top_ * 1.06; tgt.z = top_ / 2
    if v in ("eyez", "mouthz") and "face_marks" in body: K = json.loads(body["face_marks"]); tgt = V((K["ex"], K["ey"], K["ez"])) if v == "eyez" else V((.022, K["chiny"] + .012, K["lipz"]))
    dist = fh / 2 / (12 / 85)
    a = math.radians(az)
    cam.location = tgt + V((math.sin(a) * dist, -math.cos(a) * dist, el * dist))
    cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = os.path.join(WORK, f"{outp}_{v}.png")
    bpy.ops.render.render(write_still=True); print("RENDERED", sc.render.filepath)
