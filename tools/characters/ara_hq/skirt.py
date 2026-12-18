# Stage 4: the high-waisted black leather mini skirt. Rings of her body's outline (arms excluded) from the natural waist down
# to mid-thigh, bridged like a tight skirt, eased 7 mm off the skin; front princess seams and a centre-back seam pressed in;
# soft tension folds across the lap; satin-sheen leather.
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
load("s3_shoes")
body = obj("body")
for m in body.modifiers:
    if m.type != 'ARMATURE': m.show_viewport = False
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
P = [body.matrix_world @ v.co for v in body.evaluated_get(dg).data.vertices]
for m in body.modifiers: m.show_viewport = True
names = {g.index: g.name for g in body.vertex_groups}
ARMISH = ("upperarm", "lowerarm", "wrist", "finger", "metacarpal", "shoulder", "clavicle")
skinidx = {v.index for v in body.data.vertices if any(names.get(g.group) == "body" and g.weight > 0.5 for g in v.groups)}
def armish(v): return any((names.get(g.group) or "").startswith(ARMISH) and g.weight > 0.2 for g in v.groups)
torso = [P[v.index] for v in body.data.vertices if v.index in skinidx and not armish(v)]
def joint(n):
    gi = body.vertex_groups[n].index
    q = [P[v.index] for v in body.data.vertices if any(g.group == gi and g.weight > 0.5 for g in v.groups)]
    return sum(q, V()) / len(q)
knee = (joint("joint-l-knee") + joint("joint-r-knee")) / 2
navel_z = joint("joint-spine-3").z if "joint-spine-3" in body.vertex_groups else None
# crotch: the highest z where the left and right thigh slices separate
def slice_pts(z, band=0.006): return [p for p in torso if abs(p.z - z) < band]
crotch = None
for k in range(400):
    z = knee.z + 0.002 * k; s = slice_pts(z)
    if not s: continue
    near0 = [p for p in s if abs(p.x) < 0.012]
    if near0: crotch = z; break
print("KNEE", round(knee.z, 3), "CROTCH", round(crotch, 3))
def hull(pts):
    q = sorted(set((round(p.x, 5), round(p.y, 5)) for p in pts))
    def cr(o, a, b): return (a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0])
    lo, up = [], []
    for p in q:
        while len(lo) >= 2 and cr(lo[-2], lo[-1], p) <= 0: lo.pop()
        lo.append(p)
    for p in reversed(q):
        while len(up) >= 2 and cr(up[-2], up[-1], p) <= 0: up.pop()
        up.append(p)
    return lo[:-1] + up[:-1]
def perim(h): return sum(math.dist(h[i], h[(i+1) % len(h)]) for i in range(len(h)))
# natural waist: narrowest torso between 12 and 30 cm above the crotch
best = None
for k in range(60):
    z = crotch + 0.12 + 0.003 * k; s = slice_pts(z)
    if len(s) < 10: continue
    pr = perim(hull(s))
    if best is None or pr < best[0]: best = (pr, z)
top_z = best[1] + 0.025   # high-waisted: up to just under the bust
hem_z = crotch - 0.4 * (crotch - knee.z)
print("WAIST", round(best[1], 3), "TOP", round(top_z, 3), "HEM", round(hem_z, 3))
NA, NR = 192, 64
zs = [top_z - (top_z - hem_z) * i / (NR - 1) for i in range(NR)]
EASE = 0.007
rings = []
for z in zs:
    s = slice_pts(z, 0.008)
    h = hull(s); cx = sum(p[0] for p in h) / len(h); cy = sum(p[1] for p in h) / len(h)
    ring = []
    for k in range(NA):   # ray from the centre at angle a against the hull (angle 0 = her front, -y)
        a = 2 * math.pi * k / NA; d = (math.sin(a), -math.cos(a)); bestt = 0
        for i in range(len(h)):
            p1 = (h[i][0] - cx, h[i][1] - cy); p2 = (h[(i+1) % len(h)][0] - cx, h[(i+1) % len(h)][1] - cy)
            e = (p2[0] - p1[0], p2[1] - p1[1]); den = d[0] * e[1] - d[1] * e[0]
            if abs(den) < 1e-12: continue
            t = (p1[0] * e[1] - p1[1] * e[0]) / den; u = (p1[0] * d[1] - p1[1] * d[0]) / den
            if t > 0 and -1e-6 <= u <= 1 + 1e-6: bestt = max(bestt, t)
        ring.append(V((cx + d[0] * (bestt + EASE), cy + d[1] * (bestt + EASE), z)))
    rings.append(ring)
# smooth down the length (a tight skirt still falls in clean lines) and around
for _ in range(6):
    rings = [[(rings[max(i-1, 0)][k] + rings[i][k] * 2 + rings[min(i+1, NR-1)][k]) / 4 if 0 < i < NR - 1 else rings[i][k] for k in range(NA)] for i in range(NR)]
for _ in range(2):
    rings = [[(r[k-1] + r[k] * 2 + r[(k+1) % NA]) / 4 for k in range(NA)] for r in rings]
# keep z exact
for i in range(NR):
    for k in range(NA): rings[i][k].z = zs[i]
# seams: two front princess seams and a centre-back seam pressed 1.2 mm in; tension folds across the lap
def ang_of(k): return 2 * math.pi * k / NA
front_seams = [math.radians(26), math.radians(-26)]
for i, r in enumerate(rings):
    f = i / (NR - 1)
    cx = sum(p.x for p in r) / NA; cy = sum(p.y for p in r) / NA
    for k in range(NA):
        a = (ang_of(k) + math.pi) % (2 * math.pi) - math.pi
        p = r[k]; out = V((p.x - cx, p.y - cy, 0)).normalized()
        dent = 0.0
        for sa in front_seams + [math.pi]:
            da = abs((a - sa + math.pi) % (2 * math.pi) - math.pi)
            dent += 0.0012 * math.exp(-(da / math.radians(1.6)) ** 2)
        # lap folds: front, between the seams, in the lower half, shallow horizontal waves
        if abs(a) < math.radians(40) and f > 0.35:
            amp = 0.0011 * math.cos(a / math.radians(40) * math.pi / 2) ** 2 * math.sin((f - 0.35) / 0.65 * math.pi)
            dent += amp * (0.5 + 0.5 * math.sin(f * 2 * math.pi * 7.5 + a * 2.0))
        # waistband: a sewn seam 3.2 cm below the top all the way round
        zt = zs[0] - p.z
        dent += 0.0011 * math.exp(-((zt - 0.032) / 0.0016) ** 2)
        # the waist hugs a touch tighter, the hem flares 2 mm
        dent -= 0.002 * max(0.0, f - 0.85) / 0.15
        r[k] = p - out * dent
# push every point at least EASE off her skin (arms excluded): the hull rings miss bumps between slices
from mathutils.bvhtree import BVHTree
tfaces = [tuple(pl.vertices) for pl in body.data.polygons if all(vi in skinidx and not armish(body.data.vertices[vi]) for vi in pl.vertices)]
bvh = BVHTree.FromPolygons(P, tfaces)
for it in range(8):
    moved = 0
    for i, r in enumerate(rings):
        for k in range(NA):
            p = r[k]; loc, nrm, fi, d = bvh.find_nearest(p)
            if loc is None: continue
            side = (p - loc).dot(nrm)
            want = 0.0125 - 0.0055 * min(1.0, i / 8.0)   # the waistband wraps over the tucked shirt, then hugs
            if side < want:
                q = loc + nrm * want; q.z = p.z; r[k] = q; moved += 1
    if it == 7: break                  # the last pass ends on a push: nothing inside her
    # relax what was pushed so it stays a smooth surface, around and down the length
    rings = [[(r[k-2] + r[k-1] * 2 + r[k] * 3 + r[(k+1) % NA] * 2 + r[(k+2) % NA]) / 9 for k in range(NA)] for r in rings]
    rings = [[(rings[i-1][k] + rings[i][k] * 2 + rings[i+1][k]) / 4 if 0 < i < NR - 1 else rings[i][k] for k in range(NA)] for i in range(NR)]
    for i in range(NR):
        for k in range(NA): rings[i][k].z = zs[i]
    print("PUSH", it, moved)
verts = [p for r in rings for p in r]
faces = []
for i in range(NR - 1):
    for k in range(NA):
        a, b = i * NA + k, i * NA + (k + 1) % NA
        faces.append((a, b, b + NA, a + NA))
me = bpy.data.meshes.new("skirt"); me.from_pydata(verts, [], faces); me.update()
sk = bpy.data.objects.new("skirt", me); link(sk); smooth_shade(sk)
# seam lines as a material mask: UV u = around, v = down
uv = me.uv_layers.new(name="UV")
for poly in me.polygons:
    for li in poly.loop_indices:
        vi = me.loops[li].vertex_index; i, k = divmod(vi, NA)
        uv.data[li].uv = (k / NA, 1 - i / (NR - 1))
# leather: near-black, satin sheen, fine grain, a soft clear coat
m = bpy.data.materials.new("leather"); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
b.inputs["Base Color"].default_value = (0.0035, 0.0035, 0.004, 1); b.inputs["Roughness"].default_value = 0.34
b.inputs["Specular IOR Level"].default_value = 0.35; b.inputs["Coat Weight"].default_value = 0.2; b.inputs["Coat Roughness"].default_value = 0.22
b.inputs["Sheen Weight"].default_value = 0.0
tc = nt.nodes.new("ShaderNodeTexCoord")
vo = nt.nodes.new("ShaderNodeTexVoronoi"); vo.inputs["Scale"].default_value = 900; vo.feature = 'F1'
nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 250; nz.inputs["Detail"].default_value = 6
mx = nt.nodes.new("ShaderNodeMath"); mx.operation = 'MULTIPLY_ADD'; mx.inputs[1].default_value = 0.4
bp = nt.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.06; bp.inputs["Distance"].default_value = 0.0005
nt.links.new(tc.outputs["Object"], vo.inputs["Vector"]); nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
nt.links.new(vo.outputs["Distance"], mx.inputs[0]); nt.links.new(nz.outputs["Fac"], mx.inputs[2])
nt.links.new(mx.outputs[0], bp.inputs["Height"]); nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
# a slightly rougher roughness variation (leather is never uniform)
nz2 = nt.nodes.new("ShaderNodeTexNoise"); nz2.inputs["Scale"].default_value = 12
rm = nt.nodes.new("ShaderNodeMapRange"); rm.inputs[3].default_value = 0.3; rm.inputs[4].default_value = 0.42
nt.links.new(tc.outputs["Object"], nz2.inputs["Vector"]); nt.links.new(nz2.outputs["Fac"], rm.inputs[0]); nt.links.new(rm.outputs[0], b.inputs["Roughness"])
sk.data.materials.append(m)
so = sk.modifiers.new("thick", 'SOLIDIFY'); so.thickness = 0.0018; so.offset = 1.0; so.use_rim = True; so.use_even_offset = True
ss = sk.modifiers.new("sub", 'SUBSURF'); ss.levels = 1; ss.render_levels = 2
# a narrow waist facing: the top 2.2 cm is a slightly stiffer band
save("s4_skirt")
