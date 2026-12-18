# Long loose hair for anyone (CHAR=<id>): real hair curves, parted, falling in waves past the shoulders, laid baby hairs.
#   CHAR=atlas blender.sh -b --python hair_long.py -- s2_posed s3_hair      spec key "hair": {length, part, wave, wavelen, strands, melanin, redness}
# Guide strands are walked down over the head, neck and shoulders (never through them); the rest follow their nearest guide in clumps.
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
import numpy as np, time
from mathutils.bvhtree import BVHTree
SRC = ARGV[0] if ARGV else "s2_posed"; DST = ARGV[1] if len(ARGV) > 1 else "s3_hair"
H = dict(length=0.47, part=0.0, wave=0.011, wavelen=0.085, strands=46000, melanin=1.0, redness=0.15, baby=1); H.update(SPEC.get("hair", {}))
load(SRC); T0 = time.time()
random.seed(11); rng = np.random.default_rng(11)
body = obj("body")
for m in body.modifiers:
    if m.type != 'ARMATURE': m.show_viewport = False
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
P = [body.matrix_world @ v.co for v in body.evaluated_get(dg).data.vertices]
for m in body.modifiers: m.show_viewport = True
gi = body.vertex_groups["scalp"].index
scalp = {v.index for v in body.data.vertices if any(g.group == gi and g.weight > 0.5 for g in v.groups)}
bg = body.vertex_groups["body"].index if "body" in body.vertex_groups else None
skin = [bg is None or any(g.group == bg for g in v.groups) for v in body.data.vertices]
sp = [P[i] for i in scalp]; top = max(p.z for p in sp); cy = sum(p.y for p in sp) / len(sp)
low = top - 0.75
bvh = BVHTree.FromPolygons(P, [tuple(pl.vertices) for pl in body.data.polygons if all(skin[i] and P[i].z > low for i in pl.vertices)])
eyes_o = [o for o in bpy.data.objects if o.name.startswith("eyes")][0]
EYEZ = sum((eyes_o.matrix_world @ v.co).z for v in eyes_o.data.vertices) / len(eyes_o.data.vertices)
EYEZ = (lambda q: sum(q) / len(q))([(eyes_o.matrix_world @ v.co).z for v in eyes_o.evaluated_get(dg).data.vertices]) if True else EYEZ
HAIRLINE = EYEZ + H.get("hairline", 0.062); print("EYEZ", round(EYEZ, 3), "HAIRLINE", round(HAIRLINE, 3), "TOP", round(top, 3))
tri = [(pl.vertices[0], pl.vertices[k], pl.vertices[k + 1]) for pl in body.data.polygons if all(i in scalp for i in pl.vertices) for k in range(1, len(pl.vertices) - 1)]
A = np.array([[P[i] for i in t] for t in tri]); ar = np.linalg.norm(np.cross(A[:, 1] - A[:, 0], A[:, 2] - A[:, 0]), axis=1)
def roots(n):
    out = []; tot = 0
    while tot < n:
        f = rng.choice(len(A), n * 2, p=ar / ar.sum()); u, v = rng.random((2, n * 2)); k = u + v > 1; u[k] = 1 - u[k]; v[k] = 1 - v[k]
        q = A[f, 0] + (A[f, 1] - A[f, 0]) * u[:, None] + (A[f, 2] - A[f, 0]) * v[:, None]
        # a rounded hairline: higher in the middle, dipping at the temples
        hl = HAIRLINE - 2.2 * np.minimum(np.abs(q[:, 0]), 0.075) ** 2 * 3
        q = q[(q[:, 1] > cy - 0.015) | (q[:, 2] > hl)]; out.append(q); tot += len(q)
    return np.concatenate(out)[:n]
def push(p, off):
    loc, nrm, fi, d = bvh.find_nearest(p)
    return loc + nrm * off if loc is not None and d < 0.08 and (p - loc).dot(nrm) < off else p
STEP = 0.01; LEN = H["length"]; NP = int(LEN / STEP)
def guide(r):
    p = V(r); sx = 1.0 if p.x >= H["part"] else -1.0
    lift = 0.004 + 0.009 * random.random(); ln = NP * random.uniform(0.86, 1.0)
    d = V((sx * 1.0, 0.25 + 0.5 * max(0.0, (p.y - cy) / 0.08), 0.05)); pts = [p.copy()]
    back = p.y > cy + 0.01 or random.random() < 0.28          # this lock goes behind the shoulder, the others in front
    for k in range(NP - 1):
        g = min(1.0, k / 9)
        want = V((sx * (0.55 * (1 - g)), (0.3 if back else 0.10) * (1 - g) + (0.45 if back else -0.55) * (1 if 14 < k < 27 else 0), -1.0))
        d = (d * 0.72 + want.normalized() * 0.28).normalized()
        q = push(p + d * STEP, lift * min(1.0, (k + 1) / 4))
        if q.z < HAIRLINE and q.z > EYEZ - 0.13 and q.y < cy - 0.005:     # the face stays clear
            w = 0.074 - 0.012 * max(0.0, (EYEZ - 0.06 - q.z) / 0.07); q.x = sx * max(abs(q.x), w)
        if q.z < EYEZ - 0.12:                                               # below the chin it falls down the chest or the back, never out over the arms
            out_ = abs(q.x) - (0.115 + 0.02 * lift / 0.013)
            if out_ > 0: q.x -= sx * out_ * 0.35; q = push(q, lift)
        dd = q - p; d = dd.normalized() if dd.length > 1e-6 else d; p = q; pts.append(p.copy())
    return np.array(pts), sx, ln
NG = 1100; GR = roots(NG); G = [guide(r) for r in GR]
GP = np.stack([g[0] for g in G]); GS = np.array([g[1] for g in G])
# smooth the guides so a push off a shoulder never leaves a corner
for _ in range(6): GP[:, 1:-1] = GP[:, 1:-1] * 0.5 + (GP[:, :-2] + GP[:, 2:]) * 0.25
print("GUIDES", NG, round(time.time() - T0, 1), "s")
N = int(H["strands"]); R = roots(N); S = np.where(R[:, 0] >= H["part"], 1.0, -1.0)
D = np.empty(N, int)
for i in range(0, N, 2000):
    d2 = ((R[i:i + 2000, None] - GR[None]) ** 2).sum(-1) + (S[i:i + 2000, None] != GS[None]) * 9.0; D[i:i + 2000] = d2.argmin(1)
t = np.linspace(0, 1, NP)[None, :, None]
pos = GP[D] + (R - GR[D])[:, None] * (1 - 0.62 * np.minimum(1, t * 1.6))
pos += (rng.normal(0, 0.0032, (N, 1, 3)) * np.minimum(1, t * 3))                         # thickness of a lock
dist = np.arange(NP) * STEP; ph = rng.uniform(0, 6.28, NG)[D] * 0.35 + S * 0.6 + rng.normal(0, 0.16, N)
amp = H["wave"] * np.clip((dist - 0.10) / 0.12, 0, 1) * (0.8 + 0.4 * rng.random(NG)[D])[:, None]
a = dist[None] / H["wavelen"] * 2 * np.pi + ph[:, None]
pos[:, :, 0] += np.sin(a) * amp; pos[:, :, 1] += np.cos(a) * amp * 0.75
pos[:, :, :2] += (rng.normal(0, 0.006, (N, 1, 2)) * np.clip(t - 0.75, 0, 1) * 4)          # feathered ends
# off the skin where a strand still touches it
for i in range(N):
    for k in range(1, NP, 2 if i % 2 else 3):
        q = push(V(pos[i, k]), 0.0018)
        pos[i, k] = q
pos[:, 1:-1] = pos[:, 1:-1] * 0.6 + (pos[:, :-2] + pos[:, 2:]) * 0.2
print("STRANDS", N, round(time.time() - T0, 1), "s")
strands = [pos[i].reshape(-1) for i in range(N)]; counts = [NP] * N; rad = [np.linspace(0.00006, 0.000022, NP)] * N
if H["baby"]:                                    # laid baby hairs: short swoops along the hairline, flat on the skin
    for c, (x0, L) in enumerate(((0.014, 0.030), (0.034, 0.034), (0.054, 0.028))):
        for sx in (1, -1):
            z0 = HAIRLINE - 6.6 * x0 ** 2 + 0.009
            for n in range(120):
                ox, oz = rng.normal(0, 0.0042), rng.normal(0, 0.0016); k_ = rng.uniform(0.82, 1.08); pts = []
                for k in range(16):                         # out of the hairline, down the forehead, then swept back up to a point
                    u = k / 15; an = u * 2.75; x = sx * (x0 + ox * (1 - 0.8 * u) + L * k_ * 0.5 * (1 - math.cos(an))); z = z0 + oz * (1 - 0.6 * u) - L * k_ * 0.62 * math.sin(an) * (1 - 0.1 * u) - 0.006 * u
                    hit = bvh.ray_cast(V((x, cy - 0.3, z)), V((0, 1, 0)), 0.4)
                    q = hit[0] + hit[1] * 0.0007 if hit[0] is not None else V((x, cy - 0.08, z)); pts.extend(q)
                strands.append(np.array(pts)); counts.append(16); rad.append(np.linspace(0.000055, 0.000012, 16))
hd = bpy.data.hair_curves.new("hair"); hd.add_curves(counts)
hd.attributes["position"].data.foreach_set("vector", np.concatenate(strands).astype(np.float32))
if "radius" not in hd.attributes: hd.attributes.new("radius", 'FLOAT', 'POINT')
hd.attributes["radius"].data.foreach_set("value", np.concatenate(rad).astype(np.float32))
hair = bpy.data.objects.new("hair", hd); link(hair)
m = bpy.data.materials.new("hair"); m.use_nodes = True; nt = m.node_tree
nt.nodes.remove(nt.nodes["Principled BSDF"]); hb = nt.nodes.new("ShaderNodeBsdfHairPrincipled"); hb.parametrization = 'MELANIN'
for k, v in {"Melanin": H["melanin"], "Melanin Redness": H["redness"], "IOR": H.get("ior", 1.36), "Roughness": 0.24, "Radial Roughness": 0.36, "Random Roughness": 0.15, "Random Color": 0.03}.items(): hb.inputs[k].default_value = v
nt.links.new(hb.outputs[0], nt.nodes["Material Output"].inputs["Surface"]); hd.materials.append(m)
# the scalp under the hair: dark roots instead of the texture's grey stubble, fading out at the hairline
at = body.data.attributes.new("scalp_dark", 'FLOAT', 'POINT')
for v in body.data.vertices:
    p = P[v.index]
    if v.index in scalp: at.data[v.index].value = min(1.0, max(0.0, (p.z - (HAIRLINE - 6.6 * min(abs(p.x), 0.075) ** 2)) / 0.012 + 0.3)) if p.y < cy - 0.015 else 1.0
done = set()
for mat in body.data.materials:
    for n in mat.node_tree.nodes:
        if n.type != 'GROUP' or n.node_tree.name in done: continue
        g = n.node_tree; done.add(g.name); pb = next((x for x in g.nodes if x.type == 'BSDF_PRINCIPLED'), None)
        l = next((l for l in g.links if pb and l.to_socket == pb.inputs["Base Color"]), None)
        if not l: continue
        an = g.nodes.new("ShaderNodeAttribute"); an.attribute_name = "scalp_dark"; mx = g.nodes.new("ShaderNodeMixRGB"); src = l.from_socket
        mx.inputs["Color2"].default_value = (0.012, 0.008, 0.006, 1)
        g.links.new(an.outputs["Fac"], mx.inputs["Fac"]); g.links.new(src, mx.inputs["Color1"]); g.links.new(mx.outputs["Color"], pb.inputs["Base Color"])
save(DST); print("TOTAL", round(time.time() - T0, 1), "s")
