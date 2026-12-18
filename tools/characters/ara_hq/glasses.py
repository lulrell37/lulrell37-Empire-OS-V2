# Stage 8: large black rectangular cat-eye acetate glasses fitted to her eyes, bridge, temples back to her ears, glass lenses.
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
SRC = ARGV[0] if ARGV else "s7_hair"; DST = ARGV[1] if len(ARGV) > 1 else "s8_glasses"
# another person's frames: spec key "glasses": {"w","h","cat","rim","square","tortoise","color"}
GS = SPEC.get("glasses", {})
load(SRC)
body = obj("body"); eyes = [o for o in bpy.data.objects if o.name.startswith("eyes")][0]
dg = bpy.context.evaluated_depsgraph_get()
EP = [eyes.matrix_world @ v.co for v in eyes.evaluated_get(dg).data.vertices]
def eye_c(sx):
    q = [p for p in EP if p.x * sx > 0]; return sum(q, V()) / len(q), min(p.y for p in q)
(cL, fL), (cR, fR) = eye_c(1), eye_c(-1)
for m in body.modifiers:
    if m.type != 'ARMATURE': m.show_viewport = False
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
P = [body.matrix_world @ v.co for v in body.evaluated_get(dg).data.vertices]
for m in body.modifiers: m.show_viewport = True
gi = body.vertex_groups["ears"].index
ears = [P[v.index] for v in body.data.vertices if any(g.group == gi and g.weight > 0.5 for g in v.groups)]
def ear_top(sx):
    q = [p for p in ears if p.x * sx > 0]; c = sum(q, V()) / len(q)
    top = max(q, key=lambda p: p.z); return V((c.x - sx * 0.004, c.y, top.z - 0.006))
print("EYES", [round(c, 3) for c in cL], [round(c, 3) for c in cR], "front y", round(fL, 3))
# nose bridge: frontmost body point between the eyes
nb = min((p for p in P if abs(p.x) < 0.006 and abs(p.z - cL.z) < 0.012), key=lambda p: p.y)
LW, LH = GS.get("w", 0.051), GS.get("h", 0.032)          # lens opening: wide rectangle
RIM = GS.get("rim", 0.0048); CAT = GS.get("cat", 1.0); DEPTH = 0.0055
def outline(n=96):
    """Lens shape in 2D (x outward from the nose, z up), centred: a rounded rectangle whose upper-outer corner sweeps up
    into the cat-eye wing; the bottom is a touch narrower toward the nose."""
    pts = []
    for k in range(n):
        a = 2 * math.pi * k / n
        c, s = math.cos(a), math.sin(a)
        # superellipse for the rectangle
        x = math.copysign(abs(c) ** (2 / GS.get("sq_x", 4.2)), c) * LW / 2
        z = math.copysign(abs(s) ** (2 / GS.get("sq_z", 3.6)), s) * LH / 2
        # cat-eye: the upper outer corner lifts and stretches out
        if x > 0 and z > 0:
            w = (x / (LW / 2)) ** 3 * (z / (LH / 2)) ** 2
            x += 0.0025 * w * CAT; z += 0.003 * w * CAT
        # bottom inner corner tucks in toward the nose pad
        if x < 0 and z < 0:
            w = (-x / (LW / 2)) ** 2 * (-z / (LH / 2)) ** 2
            x += 0.004 * w
        pts.append((x, z))
    return pts
OUT = outline()
def frame_outer(pts):
    """The rim around the lens: thicker along the top and at the cat-eye wing."""
    out = []
    n = len(pts)
    for k, (x, z) in enumerate(pts):
        x0, z0 = pts[k - 1]; x1, z1 = pts[(k + 1) % n]
        tx, tz = x1 - x0, z1 - z0; L = math.hypot(tx, tz); nx, nz = tz / L, -tx / L   # outward for CCW
        w = RIM + 0.0018 * max(0.0, z / (LH / 2)) + 0.002 * max(0.0, x / (LW / 2)) ** 3 * max(0.0, z / (LH / 2))
        out.append((x + nx * w, z + nz * w))
    return out
OUTER = frame_outer(OUT)
parts = []
ACET = principled("acetate", (0.004, 0.004, 0.0045), rough=0.18, **{"Coat Weight": 0.5, "Coat Roughness": 0.06, "Specular IOR Level": 0.45})
if GS.get("color"): ACET.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*GS["color"], 1)
if GS.get("tortoise"):          # polished tortoiseshell: amber with soft dark-brown blotches, some light coming through
    nt = ACET.node_tree; b = nt.nodes["Principled BSDF"]; tc = nt.nodes.new("ShaderNodeTexCoord"); nz = nt.nodes.new("ShaderNodeTexNoise"); cr = nt.nodes.new("ShaderNodeValToRGB")
    nz.inputs["Scale"].default_value = 95; nz.inputs["Detail"].default_value = 2.5; nz.inputs["Distortion"].default_value = 0.8
    e = cr.color_ramp.elements; e[0].position = 0.46; e[0].color = (0.012, 0.005, 0.003, 1); e[1].position = 0.74; e[1].color = (0.2, 0.06, 0.013, 1); m_ = e.new(0.58); m_.color = (0.05, 0.016, 0.005, 1)
    nt.links.new(tc.outputs["Object"], nz.inputs["Vector"]); nt.links.new(nz.outputs["Fac"], cr.inputs["Fac"]); nt.links.new(cr.outputs["Color"], b.inputs["Base Color"])
# lens: clear, with only a faint reflection (no refraction through a thick bowl, so her eyes read through it)
GLASS = bpy.data.materials.new("lens"); GLASS.use_nodes = True; gnt = GLASS.node_tree
for nd in list(gnt.nodes):
    if nd.type == 'BSDF_PRINCIPLED': gnt.nodes.remove(nd)
tr = gnt.nodes.new("ShaderNodeBsdfTransparent"); gl = gnt.nodes.new("ShaderNodeBsdfGlossy"); gl.inputs["Roughness"].default_value = 0.02
fr_ = gnt.nodes.new("ShaderNodeFresnel"); fr_.inputs["IOR"].default_value = GS.get("lens_ior", 1.5)
mxs = gnt.nodes.new("ShaderNodeMixShader")
gnt.links.new(fr_.outputs[0], mxs.inputs[0]); gnt.links.new(tr.outputs[0], mxs.inputs[1]); gnt.links.new(gl.outputs[0], mxs.inputs[2])
gnt.links.new(mxs.outputs[0], gnt.nodes["Material Output"].inputs["Surface"])
METAL = principled("hinge", (0.75, 0.74, 0.72), rough=0.25, **{"Metallic": 1.0})
def lens_frame(sx, c):
    """Map lens-plane (x outward, z up) to world: the lens sits 1.6 cm in front of the eye, wrapped 7 deg toward the ear,
    tilted 6 deg (pantoscopic)."""
    centre = V((c.x + sx * 0.003, fL - 0.016, c.z - 0.006))
    wrap = math.radians(7) * sx; tilt = math.radians(6)
    ex = V((math.cos(wrap) * sx, math.sin(wrap), 0)); ez = V((0, -math.sin(tilt), math.cos(tilt)))
    ey = ex.cross(ez).normalized()
    if ey.y > 0: ey = -ey                      # ey points forward (-y)
    return centre, ex, ez, ey
def to_w(fr, x, z, y=0.0):
    c, ex, ez, ey = fr; return c + ex * x + ez * z + ey * y
_dn = V((0, 0, -GS.get("drop", 0.0)))           # worn lower on the nose, so the brows show above the rim
FR = {1: lens_frame(1, cL + _dn), -1: lens_frame(-1, cR + _dn)}
# far enough forward that the rims never sink into her nose or cheeks
from mathutils.bvhtree import BVHTree
_bg = body.vertex_groups["body"].index; _sk = [any(g.group == _bg and g.weight > 0.5 for g in v.groups) for v in body.data.vertices]
_T = BVHTree.FromPolygons(P, [tuple(p.vertices) for p in body.data.polygons if all(_sk[i] and P[i].z > cL.z - 0.1 for i in p.vertices)])
FWD = 0.0
for sx in (1, -1):
    for x, z in OUTER:
        q = to_w(FR[sx], x, z, -DEPTH / 2); h = _T.ray_cast(q + V((0, -0.08, 0)), V((0, 1, 0)), 0.2)
        if h[0] is not None: FWD = max(FWD, q.y - h[0].y + 0.0012)
FWD = min(FWD, 0.012); print("GLASSES forward mm", round(FWD * 1000, 1)); FR = {s: (f[0] + V((0, -FWD, 0)), *f[1:]) for s, f in FR.items()}
for sx in (1, -1):
    fr = FR[sx]; n = len(OUT)
    vs = []; fs = []
    # 4 loops: inner front, outer front, outer back, inner back (the front face bulges 1 mm at the centre of the rim)
    for (lp, y) in ((OUT, 0.0), (OUTER, 0.0), (OUTER, DEPTH), (OUT, DEPTH)):
        for (x, z) in lp: vs.append(to_w(fr, x, z, -y + DEPTH / 2))
    def L(i, k): return i * n + k % n
    for k in range(n):
        for i in range(4):
            fs.append((L(i, k), L(i, k + 1), L((i + 1) % 4, k + 1), L((i + 1) % 4, k)))
    me = bpy.data.meshes.new(f"rim_{sx}"); me.from_pydata(vs, [], fs); me.update()
    o = bpy.data.objects.new(f"glasses_rim_{'L' if sx > 0 else 'R'}", me); link(o); o.data.materials.append(ACET)
    bv = o.modifiers.new("bevel", 'BEVEL'); bv.width = 0.0011; bv.segments = 4; bv.limit_method = 'ANGLE'
    ss = o.modifiers.new("sub", 'SUBSURF'); ss.levels = 1; ss.render_levels = 2; smooth_shade(o); parts.append(o)
    # lens: a thin curved glass in the opening
    vs = [to_w(fr, x * 1.01, z * 1.01, -DEPTH * 0.5 + 0.0004 * (1 - (x / (LW / 2)) ** 2)) for (x, z) in OUT]
    cen = to_w(fr, 0, 0, -DEPTH * 0.5 + 0.0004)
    me = bpy.data.meshes.new("lens"); me.from_pydata(vs + [cen], [], [(k, (k + 1) % n, n) for k in range(n)]); me.update()
    ln = bpy.data.objects.new(f"glasses_lens_{'L' if sx > 0 else 'R'}", me); link(ln); ln.data.materials.append(GLASS)
    so = ln.modifiers.new("thick", 'SOLIDIFY'); so.thickness = 0.0011; so.offset = 0; smooth_shade(ln); parts.append(ln)
    # temple: from the outer edge of the rim, at the top of the cat-eye, back to just above the ear, then hooks down
    k_out = max(range(n), key=lambda k: OUTER[k][0] + 0.3 * OUTER[k][1])
    start = to_w(fr, OUTER[k_out][0] - 0.002, OUTER[k_out][1] - 0.006, DEPTH * 0.5)
    et = ear_top(sx)
    path = []
    for j in range(24):
        t = j / 23
        p = start.lerp(et, t)
        p.x += sx * 0.006 * math.sin(t * math.pi)            # bows out round the temple of her head
        path.append(p)
    back = et + V((0, 0.03, -0.03))
    for j in range(1, 8):
        t = j / 7; path.append(et.lerp(back, t) + V((0, -0.004 * math.sin(t * math.pi), 0)))
    vs = []; fs = []; H, Tk = 0.0075, 0.0032
    for j, p in enumerate(path):
        d = (path[min(j + 1, len(path) - 1)] - path[max(j - 1, 0)]).normalized()
        side = V((sx, 0, 0)); up = d.cross(side).normalized()
        if up.z < 0: up = -up
        side = up.cross(d).normalized()
        h = H * (1 - 0.35 * j / len(path))
        for (a, b) in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            vs.append(p + up * (a * h / 2) + side * (b * Tk / 2))
    for j in range(len(path) - 1):
        for q in range(4):
            a = j * 4 + q; b = j * 4 + (q + 1) % 4; fs.append((a, b, b + 4, a + 4))
    fs.append((0, 3, 2, 1)); e = (len(path) - 1) * 4; fs.append((e, e + 1, e + 2, e + 3))
    me = bpy.data.meshes.new("temple"); me.from_pydata(vs, [], fs); me.update()
    tp = bpy.data.objects.new(f"glasses_temple_{'L' if sx > 0 else 'R'}", me); link(tp); tp.data.materials.append(ACET)
    ss = tp.modifiers.new("sub", 'SUBSURF'); ss.levels = 1; ss.render_levels = 2; smooth_shade(tp); parts.append(tp)
    # hinge: a small metal barrel where the temple meets the rim
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.0016, depth=0.006, location=start + V((0, 0.004, 0)))
    hg = bpy.context.object; hg.name = f"glasses_hinge_{'L' if sx > 0 else 'R'}"; hg.data.materials.append(METAL); parts.append(hg)
# bridge: a bar between the two rims' inner tops, arched over the nose
iL = min(range(len(OUTER)), key=lambda k: OUTER[k][0] - 0.25 * OUTER[k][1])
a = to_w(FR[1], OUTER[iL][0] + 0.002, OUTER[iL][1], DEPTH / 2); b = to_w(FR[-1], OUTER[iL][0] + 0.002, OUTER[iL][1], DEPTH / 2)
vs = []; fs = []; segs = 14
for j in range(segs + 1):
    t = j / segs; p = a.lerp(b, t) + V((0, -0.0012 * math.sin(t * math.pi), 0.0012 * math.sin(t * math.pi)))
    for (u, w) in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        vs.append(p + V((0, w * DEPTH / 2, u * 0.0042)))
for j in range(segs):
    for q in range(4):
        aa = j * 4 + q; bb = j * 4 + (q + 1) % 4; fs.append((aa, bb, bb + 4, aa + 4))
me = bpy.data.meshes.new("bridge"); me.from_pydata(vs, [], fs); me.update()
br = bpy.data.objects.new("glasses_bridge", me); link(br); br.data.materials.append(ACET)
ss = br.modifiers.new("sub", 'SUBSURF'); ss.levels = 1; ss.render_levels = 2; smooth_shade(br); parts.append(br)
# parent everything to the head bone so it would follow later
save(DST)
