# Stage 7: her hair as real hair curves: combed back over the skull into a big messy high bun, curly tendrils framing the
# face down to the shoulders, a few flyaways. Principled Hair BSDF, black.
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
from mathutils.bvhtree import BVHTree
from mathutils import noise
SRC = ARGV[0] if ARGV else "s6_shirt_details"
load(SRC)
random.seed(7)
body = obj("body")
for m in body.modifiers:
    if m.type != 'ARMATURE': m.show_viewport = False
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
ev = body.evaluated_get(dg).data
P = [body.matrix_world @ v.co for v in ev.vertices]
for m in body.modifiers: m.show_viewport = True
gi = body.vertex_groups["scalp"].index
scalp = {v.index for v in body.data.vertices if any(g.group == gi and g.weight > 0.5 for g in v.groups)}
head_faces = [tuple(pl.vertices) for pl in body.data.polygons if all(P[i].z > 1.3 for i in pl.vertices)]
hbvh = BVHTree.FromPolygons(P, head_faces)
# the skull alone (scalp + forehead + back of the head), for combing strands along it from the inside out
skull_faces = [tuple(pl.vertices) for pl in body.data.polygons if all(P[i].z > 1.45 for i in pl.vertices)]
sbvh = BVHTree.FromPolygons(P, skull_faces)
stri = []
for pl in body.data.polygons:
    if all(i in scalp for i in pl.vertices):
        vs = list(pl.vertices)
        for k in range(1, len(vs) - 1): stri.append((vs[0], vs[k], vs[k + 1]))
area = [((P[b] - P[a]).cross(P[c] - P[a])).length / 2 for a, b, c in stri]
cum = []; s = 0
for a in area: s += a; cum.append(s)
import bisect
eyes_o = [o for o in bpy.data.objects if o.name.startswith("eyes")][0]
EYEZ = max((eyes_o.matrix_world @ v.co).z for v in eyes_o.data.vertices)
HAIRLINE = EYEZ + 0.05                       # the dense hairline across the forehead
def sample_root():
    while True:
        p = _sample_root()
        if p.y > cy - 0.02 or p.z > HAIRLINE + 0.012 * min(1.0, abs(p.x) / 0.05) * -1 + 0.0: return p
def _sample_root():
    r = random.random() * s; t = stri[bisect.bisect_left(cum, r)]
    u, v = random.random(), random.random()
    if u + v > 1: u, v = 1 - u, 1 - v
    return P[t[0]] + (P[t[1]] - P[t[0]]) * u + (P[t[2]] - P[t[0]]) * v
sp = [P[i] for i in scalp]
top = max(p.z for p in sp); cy = sum(p.y for p in sp) / len(sp); cx = 0.0
hc = V((0, cy, sum(p.z for p in sp) / len(sp)))
front_y = min(p.y for p in sp)
print("SCALP", len(scalp), "top", round(top, 3), "cy", round(cy, 3), "front", round(front_y, 3))
SKC = V((0.0, cy + 0.01, top - 0.085))       # middle of the skull
BUN = V((0.0, cy + 0.012, top + 0.05))        # centre of the bun: high, a touch back
BUN_BASE = V((0.0, cy + 0.008, top - 0.002))
def onskull(p, off):
    loc, nrm, fi, d = hbvh.find_nearest(p)
    if loc is None: return p
    if (p - loc).dot(nrm) < off: return loc + nrm * off
    return p
strands = []   # list of (points, root radius, tip radius)
def add(pts, r0=0.00005, r1=0.000025): strands.append((pts, r0, r1))
# ---- scalp hair combed up/back into the bun base
NS = 42000; SEG = 24
for n in range(NS):
    r = sample_root()
    loc, nrm, fi, d = hbvh.find_nearest(r)
    nrm = nrm if nrm is not None else V((0, 0, 1))
    tgt = BUN_BASE + V((random.gauss(0, 0.012), random.gauss(0, 0.01), random.gauss(0, 0.006)))
    pts = []
    layer = 0.0015 + random.random() * 0.006        # which layer of the hair this strand lies in
    d0 = (r - SKC).normalized(); d1 = (tgt - SKC).normalized(); r1 = (tgt - SKC).length
    q0 = d0.to_track_quat('Z', 'Y'); q1 = d1.to_track_quat('Z', 'Y')
    for k in range(SEG):
        t = k / (SEG - 1)
        d = (q0.slerp(q1, t) @ V((0, 0, 1)))
        hit = sbvh.ray_cast(SKC, d, 0.2)
        base = hit[0] if hit[0] is not None else SKC + d * r1
        if t > 0.85: base = base.lerp(tgt, (t - 0.85) / 0.15)
        p = base
        # bulge outward a touch (volume), most around the middle of the run
        off = 0.0008 + layer * min(1.0, t * 4) + 0.004 * math.sin(t * math.pi) * (0.4 + 0.6 * random.random())
        p = onskull(p, off) if t < 0.93 else p
        # comb lines: slight wave
        w = noise.noise(p * 90 + V((n * 0.013, 0, 0))) * 0.0012 * t
        pts.append(p + V((w, w * 0.5, 0)))
    add(pts)
# ---- the bun: wrapped strands spiralling round a messy ball, loose loops sticking out
NB = 12000; SB = 26
for n in range(NB):
    ax = V((random.gauss(0, 0.5), random.gauss(0, 0.5), random.gauss(0, 1))).normalized()
    u = ax.orthogonal().normalized(); w2 = ax.cross(u)
    R = 0.035 + random.random() * 0.025
    if random.random() < 0.035: R += 0.008 + random.random() * 0.01   # a few loose outer loops
    a0 = random.random() * 2 * math.pi; turns = 0.6 + random.random() * 1.1
    pts = []
    for k in range(SB):
        t = k / (SB - 1); a = a0 + turns * 2 * math.pi * t
        rr = R * (1 + 0.18 * noise.noise(V((n * 0.37, t * 3, 0))))
        p = BUN + (u * math.cos(a) + w2 * math.sin(a)) * rr * V((1.0, 0.85, 0.78)).length / 1.53
        p = BUN + V(((p - BUN).x * 1.05, (p - BUN).y * 0.95, (p - BUN).z * 0.72))
        p += V((noise.noise(p * 40), noise.noise(p * 40 + V((5, 0, 0))), noise.noise(p * 40 + V((0, 9, 0))))) * 0.0025
        pts.append(p)
    # keep the bun above the head
    pts = [onskull(p, 0.004) for p in pts]
    add(pts, 0.00008, 0.00004)
# ---- face-framing tendrils: loose curls from the temples falling past the jaw to the shoulders, both sides
def tendril(side, root, length, ncl, curl_r, pitch, seedb):
    sx = 1 if side > 0 else -1
    for n in range(ncl):
        rr = root + V((random.gauss(0, 0.0022), random.gauss(0, 0.0022), random.gauss(0, 0.002)))
        SEGT = 80; pts = []
        sub = n % 3; ph = sub * 2.1 + random.gauss(0, 0.25) + seedb
        roff = V((sx * (sub - 1) * 0.006, (sub - 1) * 0.004, -sub * 0.006))
        for k in range(SEGT):
            t = k / (SEGT - 1)
            # the clump's centre line: out from the temple, then down beside the cheek, the jaw, to the shoulder
            c = rr + roff * min(1.0, t * 3) + V((sx * (0.012 + 0.03 * t), -0.006 * t - 0.012 * math.sin(t * math.pi), -length * t * (0.92 + 0.08 * sub)))
            ang = t * length / (pitch * (0.85 + 0.15 * sub)) * 2 * math.pi + ph
            cr = curl_r * (0.7 + 0.2 * sub) * min(1.0, t * 4) * (1 + 0.35 * t) + random.gauss(0, 0.0008)
            q = c + V((math.cos(ang) * cr * sx, math.sin(ang) * cr, 0))
            q += V((noise.noise(V((n * 0.7, t * 4, 0))), noise.noise(V((0, n * 0.7, t * 4))), 0)) * 0.0012 * t
            q = onskull(q, 0.005)
            pts.append(q)
        add(pts, 0.00008, 0.00003)
# temple roots from the hairline: front-most scalp points to the side
for sx in (1, -1):
    side_pts = [p for p in sp if p.x * sx > 0.045 and p.y < front_y + 0.04]
    lowest = min(side_pts, key=lambda p: p.z + 0.3 * abs(p.y - front_y))
    tendril(sx, lowest + V((0, 0.004, 0.012)), 0.17, 120, 0.010, 0.032, 0.0)
    tendril(sx, lowest + V((sx * 0.006, 0.02, 0.0)), 0.13, 80, 0.008, 0.028, 1.7)
    # a finer wisp in front of the ear
    tendril(sx, lowest + V((sx * 0.012, 0.035, -0.01)), 0.09, 40, 0.006, 0.024, 3.1)
# ---- flyaways off the scalp and the bun
for n in range(70):
    r = sample_root() if n < 70 else BUN + V((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, 1))).normalized() * 0.05
    d = (r - hc).normalized(); pts = []
    for k in range(10):
        t = k / 9
        pts.append(onskull(r + d * (0.003 + 0.014 * t) + V((noise.noise(r * 50 + V((t, 0, 0))), noise.noise(r * 50 + V((0, t, 0))), 0.5)) * 0.01 * t, 0.003))
    add(pts, 0.00004, 0.00002)
print("STRANDS", len(strands))
# ---- build the hair curves object
hc_data = bpy.data.hair_curves.new("ara_hair")
hc_data.add_curves([len(s[0]) for s in strands])
pos = []; rad = []
for pts, r0, r1 in strands:
    n = len(pts)
    for k, p in enumerate(pts):
        pos.extend(p); rad.append(r0 + (r1 - r0) * (k / (n - 1)) ** 1.5)
hc_data.attributes["position"].data.foreach_set("vector", pos)
if "radius" not in hc_data.attributes: hc_data.attributes.new("radius", 'FLOAT', 'POINT')
hc_data.attributes["radius"].data.foreach_set("value", rad)
hair = bpy.data.objects.new("hair", hc_data); link(hair)
m = bpy.data.materials.new("hair"); m.use_nodes = True; nt = m.node_tree
for nd in list(nt.nodes):
    if nd.type == 'BSDF_PRINCIPLED': nt.nodes.remove(nd)
hb = nt.nodes.new("ShaderNodeBsdfHairPrincipled")
try: hb.model = 'CHIANG'
except Exception: pass
hb.parametrization = 'MELANIN'
hb.inputs["Melanin"].default_value = 1.0; hb.inputs["Melanin Redness"].default_value = 0.12
hb.inputs["Roughness"].default_value = 0.3; hb.inputs["Radial Roughness"].default_value = 0.5
hb.inputs["Coat"].default_value = 0.0; hb.inputs["Random Roughness"].default_value = 0.15; hb.inputs["Random Color"].default_value = 0.03
nt.links.new(hb.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
hair.data.materials.append(m)
save(f"s7_hair")
