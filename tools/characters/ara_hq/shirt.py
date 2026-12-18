# Stage 5: the black button-up shirt (relaxed fit, tucked in), cloth simulated against her body and the skirt.
# Collar, placket, buttons and cuffs are separate pieces (collar.py).
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
from mathutils.bvhtree import BVHTree
load("s4_skirt")
body = obj("body"); skirt = obj("skirt")
for m in body.modifiers:
    if m.type != 'ARMATURE': m.show_viewport = False
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
P = [body.matrix_world @ v.co for v in body.evaluated_get(dg).data.vertices]
NRM = [ (body.matrix_world.to_3x3() @ v.normal).normalized() for v in body.evaluated_get(dg).data.vertices]
for m in body.modifiers: m.show_viewport = True
gname = {g.index: g.name for g in body.vertex_groups}
def W(v, pref):
    return sum(g.weight for g in v.groups if (gname.get(g.group) or "").startswith(pref))
def jc(n):
    gi = body.vertex_groups[n].index
    q = [P[v.index] for v in body.data.vertices if any(g.group == gi and g.weight > 0.5 for g in v.groups)]
    return sum(q, V()) / len(q)
# skirt top from its mesh
skz = max(v.co.z for v in skirt.data.vertices)
neck = jc("joint-neck"); elbow = {s: jc(f"joint-{s}-elbow") for s in "lr"}; wrist = {s: jc(f"joint-{s}-hand") for s in "lr"}
print("SKIRT TOP", round(skz, 3), "NECK", [round(c, 3) for c in neck])
TUCK = skz - 0.05
ARMS = ("upperarm", "lowerarm", "shoulder01")
HANDS = ("wrist", "finger", "metacarpal")
HEAD = ("head", "jaw", "neck02", "neck03", "eye", "oris", "levator", "special", "orbicularis", "oculi", "risorius", "tongue")
skin = [v for v in body.data.vertices if any(gname.get(g.group) == "body" and g.weight > 0.5 for g in v.groups)]
_nk = [P[v.index].z for v in skin if W(v, ("spine01",)) > 0.6 and abs(P[v.index].x) < 0.025 and P[v.index].y < neck.y - 0.03]
NECK_Z = max(_nk) + 0.004                # her neck base at the front: the top of the chest (spine01) at the notch
print("NECK_Z", round(NECK_Z, 3))
def keep(v):
    p = P[v.index]
    if p.z < TUCK and W(v, ARMS) < 0.4: return False
    if W(v, HANDS) > 0.25 or W(v, HEAD) > 0.25: return False
    if p.z > NECK_Z + 0.045 * min(1.0, max(0.0, (p.y - neck.y + 0.03) / 0.08)) + 0.012 * min(1.0, abs(p.x) / 0.06): return False   # rises toward the back and the shoulders
    # open front: the top button is undone, the neckline dips in a V to 9 cm below the neck in front
    if p.y < neck.y - 0.02 and abs(p.x) < 0.06:
        dip = 0.14 * max(0.0, 1 - abs(p.x) / 0.06)
        if p.z > NECK_Z - dip: return False
    for s, sx in (("l", 1), ("r", -1)):
        if p.x * sx > abs(elbow[s].x) * 0.6 and W(v, ("lowerarm",)) > 0.2:
            d = wrist[s] - elbow[s]; t = (p - elbow[s]).dot(d) / d.length_squared
            if t > 0.985: return False
    return True
keepset = {v.index for v in skin if keep(v)}
bm = bmesh.new()
vmap = {}
for i in keepset:
    vmap[i] = bm.verts.new(P[i])
for pl in body.data.polygons:
    if all(i in keepset for i in pl.vertices):
        try: bm.faces.new([vmap[i] for i in pl.vertices])
        except ValueError: pass
bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
# keep the biggest connected piece (drop stray islands)
bm.verts.ensure_lookup_table()
seen = set(); best = []
for v in bm.verts:
    if v in seen: continue
    comp = []; st = [v]; seen.add(v)
    while st:
        a = st.pop(); comp.append(a)
        for e in a.link_edges:
            b = e.other_vert(a)
            if b not in seen: seen.add(b); st.append(b)
    if len(comp) > len(best): best = comp
bs = set(best); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v not in bs], context='VERTS')
# arm weight per new vertex (nearest original)
orig_of = {vmap[i]: i for i in vmap if vmap[i].is_valid}
armw = {}
for v in bm.verts:
    ov = body.data.vertices[orig_of[v]]
    armw[v] = min(1.0, W(ov, ARMS) * 1.3)
# torso envelope: per-height convex hull of her torso (arms out), so the shirt spans the underbust and cleavage
torso_pts = [P[v.index] for v in skin if W(v, ARMS + HANDS) < 0.15 and P[v.index].z > TUCK - 0.05]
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
HZ = {}
def hull_at(z):
    k = round(z / 0.01)
    if k not in HZ:
        s = [p for p in torso_pts if abs(p.z - k * 0.01) < 0.012]
        if len(s) < 8: HZ[k] = None
        else:
            h = hull(s); HZ[k] = (h, sum(p[0] for p in h) / len(h), sum(p[1] for p in h) / len(h))
    return HZ[k]
def hull_radius(h, cx, cy, d):
    best = 0
    for i in range(len(h)):
        p1 = (h[i][0] - cx, h[i][1] - cy); p2 = (h[(i+1) % len(h)][0] - cx, h[(i+1) % len(h)][1] - cy)
        e = (p2[0] - p1[0], p2[1] - p1[1]); den = d[0] * e[1] - d[1] * e[0]
        if abs(den) < 1e-12: continue
        t = (p1[0] * e[1] - p1[1] * e[0]) / den; u = (p1[0] * d[1] - p1[1] * d[0]) / den
        if t > 0 and -1e-6 <= u <= 1 + 1e-6: best = max(best, t)
    return best
def ease_torso(z):
    if z < skz - 0.004: return 0.003                                 # inside the skirt: snug
    if z < skz + 0.012: return 0.003 + (0.009 + 0.006) * (z - skz + 0.004) / 0.016   # slides into the waistband
    if z < skz + 0.07: return 0.012 + 0.003 * math.sin((z - skz - 0.012) / 0.058 * math.pi)   # soft blousing above it
    return 0.012
bm.normal_update()
for v in bm.verts:
    p = v.co.copy(); a = armw[v]
    # arm / sleeve: off the skin along the normal (looser around the elbow)
    sleeve = p + v.normal * 0.011
    t = None
    hz = hull_at(p.z)
    if hz and a < 0.95:
        h, cx, cy = hz; d = V((p.x - cx, p.y - cy, 0)); r0 = d.length
        if r0 > 1e-6:
            d /= r0
            # hull radius interpolated between 1 cm slices, and the fabric hangs from what is above it
            # (it drops off the bust instead of following under it): the max over the 9 cm above, falling 0.5 per metre
            def Rz(zz):
                hh = hull_at(zz)
                if not hh: return 0.0
                return hull_radius(hh[0], cx, cy, (d.x, d.y))
            z0 = math.floor(p.z / 0.01) * 0.01; fz = (p.z - z0) / 0.01
            R = Rz(z0) * (1 - fz) + Rz(z0 + 0.01) * fz
            # vertically convex too: fabric bridges from the bust apex down (and up toward the collarbone) in straight-ish lines
            if p.z > skz + 0.02:
                for kk in range(1, 12):
                    R = max(R, Rz(z0 + 0.01 * kk) - 0.5 * 0.01 * kk)
            for kk in range(1, 8):
                R = max(R, Rz(z0 - 0.01 * kk) - 0.9 * 0.01 * kk)
            r = max(r0, R) + ease_torso(p.z)
            if p.z < skz + 0.10:
                Rw = Rz(math.floor(skz / 0.01) * 0.01) + 0.006
                tw = max(0.0, min(1.0, (p.z - skz) / 0.10)); tw = tw * tw * (3 - 2 * tw)
                r = min(r, Rw + (r - Rw) * tw) if r > Rw else r
            t = V((cx + d.x * r, cy + d.y * r, p.z))
    if t is None: t = p + v.normal * 0.012
    v.co = t.lerp(sleeve, a)
bm.verts.index_update(); AW = [armw[v] for v in bm.verts]
me = bpy.data.meshes.new("shirt"); bm.to_mesh(me); bm.free()
sh = bpy.data.objects.new("shirt", me); link(sh); smooth_shade(sh)
# relax + push off her skin
# the push surface: her body with small bumps (nipples, folds) relaxed away, so the fabric bridges them instead of hugging them
_nb = [[] for _ in P]
for e in body.data.edges:
    a, b = e.vertices; _nb[a].append(b); _nb[b].append(a)
PS = [p.copy() for p in P]
_tor = [i for i in range(len(P)) if P[i].z > TUCK - 0.05 and not _nb[i] == []]
for _ in range(60):
    NP = PS[:]
    for i in _tor:
        q = sum((PS[j] for j in _nb[i]), V()) / len(_nb[i])
        NP[i] = PS[i].lerp(q, 0.5) if (q - PS[i]).dot(NRM[i]) > 0 else PS[i]   # only ever moves out: fills the hollows round a bump
    PS = NP
bvh = BVHTree.FromPolygons(PS, [tuple(pl.vertices) for pl in body.data.polygons if all(i in keepset or True for i in pl.vertices)])
def push(minoff):
    n = 0
    for v in sh.data.vertices:
        loc, nrm, fi, d = bvh.find_nearest(v.co)
        if loc is None: continue
        if (v.co - loc).dot(nrm) < minoff: v.co = loc + nrm * minoff; n += 1
    return n
act(sh)
# untangle the torso where the hull projection folded faces under the bust: heavy smoothing on the torso only, then re-push
tg = sh.vertex_groups.new(name="torso")
for v in sh.data.vertices:
    tg.add([v.index], max(0.0, 1.0 - AW[v.index] * 1.5), 'REPLACE')
for it in range(2):
    m = sh.modifiers.new("lapt", 'LAPLACIANSMOOTH'); m.iterations = 10; m.lambda_factor = 0.8; m.use_volume_preserve = False
    m.vertex_group = "torso"; bpy.ops.object.modifier_apply(modifier="lapt")
    print("TORSO PUSH", push(0.004))
for it in range(2):
    m = sh.modifiers.new("lap", 'SMOOTH'); m.factor = 0.5; m.iterations = 4
    bpy.ops.object.modifier_apply(modifier="lap")
    print("SHIRT PUSH", push(0.004))
# clean edges: the neckline and cuffs follow the body's face boundary, so relax them into smooth curves
bm2 = bmesh.new(); bm2.from_mesh(sh.data)
for _ in range(8):
    new = {}
    for v in bm2.verts:
        if not v.is_boundary: continue
        nb = [e.other_vert(v) for e in v.link_edges if e.is_boundary]
        if len(nb) == 2: new[v] = v.co * 0.4 + (nb[0].co + nb[1].co) * 0.3
    for v, c in new.items(): v.co = c
bm2.to_mesh(sh.data); bm2.free(); push(0.004)
# a denser cloth: subdivide once
m = sh.modifiers.new("sub", 'SUBSURF'); m.levels = 2; m.subdivision_type = 'SIMPLE'; bpy.ops.object.modifier_apply(modifier="sub")
push(0.004)
print("SHIRT VERTS", len(me.vertices))
# groups: pin the tucked band and the neckline band; sleeves grow 5% so they bunch at elbow and wrist
pin = sh.vertex_groups.new(name="pin"); grow = sh.vertex_groups.new(name="grow")
bvh_arm = None
me = sh.data
for v in me.vertices:
    z = v.co.z
    w = 0.0
    if z < skz - 0.01: w = 1.0
    elif z < skz + 0.005: w = 0.6
    if z > NECK_Z - 0.03 and abs(v.co.x) < 0.11: w = max(w, 0.9)
    if z > NECK_Z - 0.06 and abs(v.co.x) < 0.19: w = max(w, 0.55)       # the shoulder seam holds the shirt up
    if w > 0: pin.add([v.index], w, 'REPLACE')
    # sleeve: far from her midline on the arm
    g = min(1.0, max(0.0, (abs(v.co.x) - 0.2) / 0.06))
    if g > 0: grow.add([v.index], g, 'REPLACE')
# folds, sculpted procedurally (a cloth sim on this machine spiked and stiffened the fabric)
from mathutils import noise
me = sh.data; me.update()
ELB = {1: elbow["l"], -1: elbow["r"]}; WRI = {1: wrist["l"], -1: wrist["r"]}
SH = {1: jc("joint-l-shoulder"), -1: jc("joint-r-shoulder")}
disp = []
for v in me.vertices:
    p = v.co; n = v.normal; d = 0.0
    sx = 1 if p.x > 0 else -1
    e, w, s_ = ELB[sx], WRI[sx], SH[sx]
    # position along the arm: 0 at the shoulder, 1 at the elbow, 2 at the wrist
    def along(a_, b_):
        ab = b_ - a_; t = max(0.0, min(1.0, (p - a_).dot(ab) / ab.length_squared)); return t, (a_ + ab * t - p).length
    t1, d1 = along(s_, e); t2, d2 = along(e, w)
    on_arm = min(d1, d2) < 0.075 and abs(p.x) > 0.17
    if on_arm:
        u = t1 if d1 < d2 else 1 + t2
        Larm = u * 0.27
        # elbow bunching: rings with a diagonal twist and noise, strongest on the inside of the elbow
        env_e = math.exp(-((u - 1.0) / 0.22) ** 2)
        ring = math.sin(Larm * 2 * math.pi / 0.021 + (p.y * 60) + noise.noise(p * 35) * 2.2)
        d += 0.0026 * env_e * ring
        # wrist bunching above the cuff
        env_w = math.exp(-((u - 1.86) / 0.1) ** 2)
        d += 0.0022 * env_w * math.sin(Larm * 2 * math.pi / 0.016 + noise.noise(p * 50) * 2.0)
        # long soft drape down the upper arm
        d += 0.0012 * math.sin((math.atan2(p.y - s_.y, abs(p.x) - abs(s_.x))) * 5 + noise.noise(p * 12) * 3) * (1 - env_e)
    else:
        ang = math.atan2(p.x, -(p.y - neck.y))
        # blousing over the waistband: soft vertical folds
        if skz - 0.004 < p.z < skz + 0.08:
            env = math.sin((p.z - skz) / 0.08 * math.pi)
            d += 0.0022 * env * math.sin(ang * 13 + noise.noise(p * 20) * 2.5)
        # drape lines falling from the bust to the waist (the fabric hangs from the bust points)
        if skz + 0.02 < p.z < skz + 0.16 and abs(p.x) < 0.16 and p.y < neck.y:
            env = math.sin((p.z - skz - 0.02) / 0.14 * math.pi)
            d += 0.0018 * env * math.sin(p.x * 2 * math.pi / 0.045 + noise.noise(p * 15) * 2.0)
    # low-frequency unevenness everywhere so it never looks pressed
    d += 0.0012 * noise.noise(p * 9)
    disp.append(d)
for v, d in zip(me.vertices, disp):
    v.co = v.co + v.normal * max(d, -0.002)
# smooth the sim jitter lightly, final push
m = sh.modifiers.new("lap", 'SMOOTH'); m.factor = 0.3; m.iterations = 1; bpy.ops.object.modifier_apply(modifier="lap")
print("FINAL PUSH", push(0.004))
# tuck: under the skirt the shirt stays inside it; above, it eases out of the waistband instead of standing out as a shelf
dgx = bpy.context.evaluated_depsgraph_get(); ske = skirt.evaluated_get(dgx).to_mesh()
SKP = [skirt.matrix_world @ v.co for v in ske.vertices]
skbvh = BVHTree.FromPolygons(SKP, [tuple(pl.vertices) for pl in ske.polygons])
def skirt_r(cx, cy, d, z):
    o = V((cx, cy, z)); hit = skbvh.ray_cast(o, V((d.x, d.y, 0)), 0.5)
    hs = []
    while hit[0] is not None and len(hs) < 4:
        hs.append((hit[0] - o).length); hit = skbvh.ray_cast(hit[0] + V((d.x, d.y, 0)) * 1e-4, V((d.x, d.y, 0)), 0.5)
    return min(hs) if hs else None          # the skirt's inner face
nt_ = 0
for v in sh.data.vertices:
    p = v.co
    tw_ = next((g.weight for g in v.groups if g.group == sh.vertex_groups['torso'].index), 0.0)
    if tw_ < 0.55 or p.z > skz + 0.07: continue
    hz = hull_at(min(p.z, skz - 0.003))
    if not hz: continue
    _, cx, cy = hz; d = V((p.x - cx, p.y - cy, 0)); r = d.length
    if r < 1e-6: continue
    d /= r
    if p.z < skz - 0.002:
        rs = skirt_r(cx, cy, d, p.z)
        if rs and r > rs - 0.0015: v.co = V((cx + d.x * (rs - 0.0015), cy + d.y * (rs - 0.0015), p.z)); nt_ += 1
    else:
        rs = skirt_r(cx, cy, d, skz - 0.004)
        if not rs: continue
        t = (p.z - skz) / 0.07; t = t * t * (3 - 2 * t)
        lim = rs + 0.003 + (r - rs - 0.003) * t
        hb = hull_at(p.z)
        if hb: lim = max(lim, hull_radius(hb[0], cx, cy, (d.x, d.y)) + 0.005)   # never into her (the bust reaches the band)
        if r > lim: v.co = V((cx + d.x * lim, cy + d.y * lim, p.z)); nt_ += 1
print("TUCKED", nt_)
m = sh.modifiers.new("lap2", 'SMOOTH'); m.factor = 0.5; m.iterations = 4; m.vertex_group = "torso"; bpy.ops.object.modifier_apply(modifier="lap2")
smooth_shade(sh)
# fabric: black cotton-poly with a soft sheen
mat = bpy.data.materials.new("shirt_fabric"); mat.use_nodes = True; nt = mat.node_tree; b = nt.nodes["Principled BSDF"]
b.inputs["Base Color"].default_value = (0.0045, 0.0045, 0.005, 1); b.inputs["Roughness"].default_value = 0.72
b.inputs["Sheen Weight"].default_value = 0.12; b.inputs["Sheen Roughness"].default_value = 0.5
b.inputs["Sheen Tint"].default_value = (0.25, 0.25, 0.27, 1); b.inputs["Specular IOR Level"].default_value = 0.25
tc = nt.nodes.new("ShaderNodeTexCoord")
wv = nt.nodes.new("ShaderNodeTexWave"); wv.inputs["Scale"].default_value = 1400; wv.wave_type = 'BANDS'; wv.inputs["Distortion"].default_value = 1.5
wv2 = nt.nodes.new("ShaderNodeTexWave"); wv2.inputs["Scale"].default_value = 1400; wv2.bands_direction = 'Y'
ad = nt.nodes.new("ShaderNodeMath"); ad.operation = 'ADD'
bp = nt.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.08; bp.inputs["Distance"].default_value = 0.0003
nt.links.new(tc.outputs["Object"], wv.inputs["Vector"]); nt.links.new(tc.outputs["Object"], wv2.inputs["Vector"])
nt.links.new(wv.outputs["Fac"], ad.inputs[0]); nt.links.new(wv2.outputs["Fac"], ad.inputs[1])
nt.links.new(ad.outputs[0], bp.inputs["Height"]); nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
sh.data.materials.append(mat)
so = sh.modifiers.new("thick", 'SOLIDIFY'); so.thickness = 0.0012; so.offset = 1.0; so.use_even_offset = False; so.thickness_clamp = 1.0; so.use_quality_normals = True
ss = sh.modifiers.new("sub", 'SUBSURF'); ss.levels = 1; ss.render_levels = 2
save("s5_shirt")
