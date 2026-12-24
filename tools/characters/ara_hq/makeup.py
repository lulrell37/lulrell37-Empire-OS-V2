# Stage 9: makeup baked into a 4K texture on her own UVs: winged black liner, smoky lid, heavy dark brows, contour, blush,
# a darker lip line; long black almond nails. Every mark is placed from her real eye, brow and lip positions in 3D.
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
import numpy as np
from mathutils import noise
SRC = ARGV[0] if ARGV else "s8_glasses"; DST = ARGV[1] if len(ARGV) > 1 else "s9_makeup"
# another person's makeup: spec key "makeup" (colours, strengths 0-1.., nail length); nothing given = A.R.A.'s
MK = SPEC.get("makeup", {})
def mk(k, d): v = MK.get(k, d); return tuple(v) if isinstance(v, list) else v
load(SRC)
body = obj("body"); me = body.data
eyes = [o for o in bpy.data.objects if o.name.startswith("eyes")][0]
lashes = [o for o in bpy.data.objects if o.name.startswith("eyelashes")][0]
# everything in one space: the posed, evaluated world positions (body, eyes and lashes all follow the rig)
def world_pts(o):
    dg = bpy.context.evaluated_depsgraph_get()
    return [o.matrix_world @ v.co for v in o.evaluated_get(dg).data.vertices]
EYE = world_pts(eyes); LASH = world_pts(lashes)
_mods = [(m_, m_.show_viewport) for m_ in body.modifiers]
for m_, _ in _mods:
    if m_.type != 'ARMATURE': m_.show_viewport = False
bpy.context.view_layer.update()
R = world_pts(body)
for m_, sv in _mods: m_.show_viewport = sv
assert len(R) == len(me.vertices)
def side(pts, sx): return [p for p in pts if p.x * sx > 0]
M = {}
for sx in (1, -1):
    e = side(EYE, sx); c = sum(e, V()) / len(e); r = max((p - c).length for p in e)
    l = side(LASH, sx)
    xin = min(abs(p.x) for p in l); xout = max(abs(p.x) for p in l)
    w = (xout - xin) / 2; cx = sx * (xin + w)
    lid = min(l, key=lambda p: p.z)                          # the lash roots sit on the upper lid
    M[sx] = dict(c=c, r=r, w=w * 0.95, cx=cx, front=min(p.y for p in e), lidz=sorted(p.z for p in l)[len(l) // 6])
    print("EYE", sx, "centre", [round(a, 4) for a in c], "r", round(r, 4), "half-width", round(w, 4), "lid z", round(M[sx]["lidz"], 4))
gl = body.vertex_groups["lips"].index if "lips" in body.vertex_groups else None
LIPS = [R[v.index] for v in me.vertices if gl is not None and any(g.group == gl and g.weight > 0.5 for g in v.groups)]
lc = sum(LIPS, V()) / len(LIPS); lw = max(abs(p.x) for p in LIPS)
print("LIPS centre", [round(a, 4) for a in lc], "half-width", round(lw, 4))
def sstep(a, b, x):
    t = min(1.0, max(0.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
LINER = (0.008, 0.007, 0.008); SMOKE = mk("smoke", (0.11, 0.075, 0.07)); BROW = mk("brow", (0.016, 0.012, 0.011))
CONTOUR = mk("contour", (0.42, 0.27, 0.22)); BLUSH = mk("blush", (0.78, 0.42, 0.38)); LIPLINE = mk("lipline", (0.42, 0.22, 0.22)); GLOW = mk("glow", (0, 0, 0))
K_SMOKE, K_WING, K_LOWER, K_BROW, K_LIP, K_GLOW, K_CONT = (mk(k, d) for k, d in (("smoke_k", 0.9), ("wing", 1.0), ("lower", 1.0), ("brow_k", 1.0), ("lip_k", 0.18), ("glow_k", 0.0), ("contour_k", 0.28)))
BROW_DZ = {1: 0.0, -1: 0.0}
if True:                                           # painted strokes land on this person's own brows
    for o_ in bpy.data.objects:
        if o_.name.startswith("eyebrows_"):
            for sx in (1, -1): q_ = side(world_pts(o_), sx); BROW_DZ[sx] = sum(p.z for p in q_) / len(q_) - M[sx]["lidz"] - 0.0255
    if "brow_z" in SPEC.get("makeup", {}):      # where her brows belong, whatever the slider gave: the hair brows move there with the painted ones, staying on the skin
        from mathutils.bvhtree import BVHTree as _B
        _b = obj("body"); _t = _B.FromPolygons([v.co for v in _b.data.vertices], [tuple(p.vertices) for p in _b.data.polygons]); _y = lambda x, z: (_t.ray_cast(V((x, -1, z)), V((0, 1, 0)))[0] or V((0, 0, 0))).y
        for o_ in bpy.data.objects:
            if o_.name.startswith("eyebrows_"):
                for v in o_.data.vertices:
                    up = SPEC["makeup"]["brow_z"] - BROW_DZ[1 if v.co.x > 0 else -1] - 0.006 * (1 - SPEC["makeup"].get("brow_flat", 1.0)) - 0.0012; v.co.y += _y(v.co.x, v.co.z + up) - _y(v.co.x, v.co.z); v.co.z += up
                if o_.data.shape_keys: print("BROWS has shape keys", len(o_.data.shape_keys.key_blocks))
        for sx in (1, -1): BROW_DZ[sx] = SPEC["makeup"]["brow_z"]
    BFLAT = SPEC.get("makeup", {}).get("brow_flat", 1.0); BFULL = SPEC.get("makeup", {}).get("brow_full", 1.0)
    print("BROWS", BROW_DZ)
for sx in (1, -1):
    if "brow_z" in SPEC.get("makeup", {}): print("BROWS eye w", round(M[sx]["w"], 4), "cx", round(M[sx]["cx"], 4), "hair brow x", [round(f(p.x * sx for o_ in bpy.data.objects if o_.name.startswith("eyebrows_") for p in world_pts(o_) if p.x * sx > 0), 4) for f in (min, max)])
LIPW = {v.index: next((g.weight for g in v.groups if g.group == gl), 0.0) for v in me.vertices} if gl is not None else {}
FRECK = []
MK = SPEC.get("makeup", {})
if MK.get("freckles"):
    rf = random.Random(7); ez_ = (M[1]["c"].z + M[-1]["c"].z) / 2
    for _ in range(int(150 * MK["freckles"])):
        x = rf.gauss(0, .030); z = ez_ - .027 + rf.gauss(0, .010) - abs(x) * .10
        if abs(x) > .062 or z > ez_ - .009: continue
        FRECK.append((V((x, M[1]["c"].y + .01, z)), rf.uniform(.00035, .0009), rf.uniform(.22, .62)))
def makeup(p, lip=0.0):
    """Return (r, g, b, a) to lay over the skin at rest point p (object space)."""
    col = V((0, 0, 0)); a = 0.0
    def over(c, k):
        nonlocal col, a
        k = max(0.0, min(1.0, k))
        if k <= 0: return
        if True:                                   # each layer weighs what it covers (a whisper of glow under the lip pencil must not colour it)
            if k < 0.004: return
            n_ = k + a * (1 - k); col = (V(c) * k + col * (a * (1 - k))) / n_; a = n_; return
        col = col * (1 - k) + V(c) * k if a > 0 else V(c); a = a + k * (1 - a)
    for sx in (1, -1):
        m = M[sx]; c = m["c"]
        if p.y > c.y + (0.004 if p.z < m["lidz"] + 0.012 else 0.024) or abs(p.x - m["cx"]) > 0.05: continue
        u = (p.x - m["cx"]) * sx / m["w"]                    # -1 inner corner .. +1 outer corner
        v = p.z - m["lidz"]                                 # height above the lash line, metres
        # contour under the cheekbone and blush on the apple of the cheek
        cb = V((m["cx"] + sx * 0.012, c.y - 0.01, c.z - 0.042))
        dcb = ((p.x - cb.x) * sx) * 0.55 + (p.z - cb.z)
        if p.y < c.y + 0.03:
            over(CONTOUR, K_CONT * math.exp(-((dcb + 0.004) / 0.008) ** 2) * sstep(-0.01, 0.02, (p.x - m["cx"]) * sx) * sstep(0.06, 0.035, abs(p.z - cb.z) + 0.0))
            ap = V((m["cx"] - sx * 0.002, c.y - 0.018, c.z - 0.03))
            if K_GLOW:                                       # highlighter along the top of the cheekbone and down the nose
                hb = V((m["cx"] + sx * 0.016, c.y - 0.006, c.z - 0.022)); over(GLOW, K_GLOW * math.exp(-(((p.x - hb.x) * sx * 0.45 + (p.z - hb.z)) / 0.005) ** 2 - ((p.x - hb.x) / 0.02) ** 2))
                over(GLOW, 0.7 * K_GLOW * math.exp(-(p.x / 0.0028) ** 2) * sstep(c.z - 0.036, c.z - 0.028, p.z) * sstep(c.z + 0.004, c.z - 0.006, p.z))
            over(BLUSH, 0.22 * math.exp(-((p - ap).length / 0.016) ** 2))
        if p.y > c.y - 0.002 + (0.022 if v > 0.012 else 0): continue      # a brow's tail runs back round the side of the face
        # smoky lid: from the lash line up to the crease, deepest at the outer corner, smudged out and up
        crease = 0.0085 + 0.0025 * max(0.0, u)
        if -1.05 < u < 1.5 and -0.001 < v < crease + 0.006:
            k = sstep(crease + 0.006, crease - 0.002, v) * sstep(-1.05, -0.6, u) * (0.55 + 0.4 * sstep(-0.2, 1.0, u))
            over(SMOKE, K_SMOKE * k)
        # winged liner along the upper lash line, thickening outward, flicking up past the outer corner
        if -1.0 < u < 1.0:
            th = 0.001 + 0.0022 * sstep(-0.6, 1.0, u)
            over(LINER, sstep(th + 0.0004, th - 0.0002, v) * sstep(-0.0012, -0.0002, v) * sstep(-1.0, -0.8, u))
        if K_WING and 0.8 < u < 0.8 + 1.2 * K_WING:
            t = (u - 0.8) / (1.2 * K_WING)                            # along the wing
            centre = 0.0013 + 0.0075 * t                    # lifts as it goes out
            half = 0.0022 * (1 - t) ** 1.1 + 0.0002
            over(LINER, sstep(half + 0.0003, half - 0.0002, abs(v - centre)))
        # lower liner: thin and smudged on the outer two thirds of the lower lash line
        lower = -(0.0105 + 0.002 * (1 - u * u))
        if -0.3 < u < 1.05:
            over(LINER, K_LOWER * 0.65 * sstep(0.0013, 0.0004, abs(v - lower)) * sstep(-0.3, 0.3, u))
            over(SMOKE, K_LOWER * 0.4 * sstep(0.004, 0.001, abs(v - lower - 0.0012)) * sstep(-0.2, 0.5, u))
        # heavy dark brows: a full rounded head, a lifted arch, a tail that tapers thin and drops; feathered hair strokes
        bu = u
        if -1.3 < bu < 1.6:
            peak = 0.6
            if bu < peak: arch = 0.0195 + 0.0095 * math.sin(max(0.0, (bu + 1.15) / (peak + 1.15)) * math.pi / 2)
            else: arch = 0.029 - 0.0085 * ((bu - peak) / (1.45 - peak)) ** 1.5
            if bu < peak: half = 0.0047 - 0.0008 * (bu + 1.15) / (peak + 1.15)
            else: half = 0.0039 - 0.0028 * min(1.0, (bu - peak) / (1.45 - peak))
            arch = 0.0195 + (arch - 0.0195) * BFLAT if bu < peak else 0.0195 + 0.0095 * BFLAT - 0.0075 * ((bu - peak) / (1.5 - peak)) ** 1.6; half *= BFULL * (0.62 + 0.38 * sstep(-1.2, -0.6, bu))
            # the head of the brow is rounded and sits a touch lower
            head = sstep(-1.25, -0.95, bu)
            dist = abs(v - arch - BROW_DZ[sx])
            edge = noise.noise(p * 2600) * 0.0006               # hairs break the edge up
            tl = sstep(0.75, 1.5, bu); half *= 1 - 0.72 * tl; soft = 1 - 0.6 * tl            # the tail runs out to a fine point
            k = sstep(half + 0.0009 * soft, half - 0.0004 * soft, dist + edge * soft) * head * sstep(1.58, 1.4, bu)
            # strokes: hairs angled up-and-out at the head, lying flatter along the tail
            ang = 1.25 - 1.0 * sstep(-0.9, 0.9, bu)
            q = (p.x * sx) * math.cos(ang) + p.z * math.sin(ang)
            stroke = 0.5 + 0.5 * math.sin(q * 2 * math.pi / 0.0011 + noise.noise(p * 700) * 4)
            inner = sstep(half, half * 0.4, dist)               # solid in the middle, hair strokes toward the edges
            over(BROW, K_BROW * k * (0.45 + 0.55 * sstep(-1.15, -0.45, bu)) * ((0.72 + 0.25 * stroke) * inner + (0.3 + 0.5 * stroke) * (1 - inner)))
    if FRECK:                                      # freckles over the nose and cheeks, each its own size and strength
        for q, r, k in FRECK:
            d2 = (p.x - q.x) ** 2 + (p.z - q.z) ** 2
            if d2 < r * r * 2.2 and p.y < q.y + .012: over((.20, .085, .045), k * sstep(r * 1.45, r * .5, math.sqrt(d2)))
    # lip line: a slightly darker mauve edge round the lips
    if True:                                       # an even lip pencil that follows the lip's own edge, blended inward
        over(LIPLINE, K_LIP * sstep(0.12, 0.4, lip) * (1 - 0.65 * sstep(0.5, 1.0, lip)))
    elif LIPS and abs(p.x - lc.x) < lw + 0.006 and abs(p.z - lc.z) < 0.03 and p.y < lc.y + 0.01:
        d = min(((p - q).length for q in LIPS[::3]))
        over(LIPLINE, K_LIP * sstep(0.003, 0.0006, d))
    return (col.x, col.y, col.z, a)
# ---- rasterise the face's triangles in UV space at 4K
S = int(os.environ.get("MAKEUP_PX", 4096))      # 2048 for a quick look
img = np.zeros((S, S, 4), dtype=np.float32)
uvl = me.uv_layers.active.data
head = {v.index for v in me.vertices if R[v.index].z > lc.z - 0.07}
tris = 0
for pl in me.polygons:
    vs = list(pl.vertices)
    if not all(i in head for i in vs): continue
    lis = list(pl.loop_indices)
    for k in range(1, len(vs) - 1):
        ia = (0, k, k + 1)
        uv = np.array([[uvl[lis[i]].uv[0] * S, uvl[lis[i]].uv[1] * S] for i in ia])
        P3 = [R[vs[i]] for i in ia]
        x0, y0 = np.floor(uv.min(0)).astype(int); x1, y1 = np.ceil(uv.max(0)).astype(int)
        x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, S - 1), min(y1, S - 1)
        if x1 < x0 or y1 < y0: continue
        (ax, ay), (bx, by), (cx_, cy_) = uv
        den = (by - cy_) * (ax - cx_) + (cx_ - bx) * (ay - cy_)
        if abs(den) < 1e-12: continue
        for py in range(y0, y1 + 1):
            for px in range(x0, x1 + 1):
                qx, qy = px + 0.5, py + 0.5
                l1 = ((by - cy_) * (qx - cx_) + (cx_ - bx) * (qy - cy_)) / den
                l2 = ((cy_ - ay) * (qx - cx_) + (ax - cx_) * (qy - cy_)) / den
                l3 = 1 - l1 - l2
                if l1 < -0.02 or l2 < -0.02 or l3 < -0.02: continue
                p = P3[0] * l1 + P3[1] * l2 + P3[2] * l3
                r_, g_, b_, a_ = makeup(p, LIPW.get(vs[0], 0) * l1 + LIPW.get(vs[k], 0) * l2 + LIPW.get(vs[k + 1], 0) * l3)
                if a_ > 0: img[py, px] = (r_, g_, b_, a_)
        tris += 1
print("MAKEUP TRIS", tris, "coverage", int((img[:, :, 3] > 0).sum()))
# dilate 3 px so UV seams don't show a hairline gap
for _ in range(3):
    a = img[:, :, 3]; empty = a <= 0
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        sh = np.roll(np.roll(img, dy, 0), dx, 1)
        take = empty & (sh[:, :, 3] > 0)
        img[take] = sh[take]; empty = img[:, :, 3] <= 0
im = bpy.data.images.new("ara_makeup", S, S, alpha=True, float_buffer=False)
im.colorspace_settings.name = 'sRGB'
lin = img.copy()
rgb = lin[:, :, :3]; lin[:, :, :3] = np.where(rgb <= 0.0031308, rgb * 12.92, 1.055 * np.power(np.clip(rgb, 0, None), 1 / 2.4) - 0.055)
mask = None
if True:                                           # colour and strength as two plain pictures: no alpha for Blender to multiply or divide the colour by
    mask = bpy.data.images.new("makeup_mask", S, S, alpha=False); mask.colorspace_settings.name = 'Non-Color'
    k_ = np.ones_like(lin); k_[:, :, :3] = lin[:, :, 3:4]; mask.pixels.foreach_set(k_.ravel()); mask.pack(); lin[:, :, 3] = 1
im.pixels.foreach_set(lin.ravel()); im.pack()
# ---- into the skin's shared shader group: makeup over the tinted skin colour
g = me.materials[0].node_tree.nodes["body.body"].node_tree if "body.body" in me.materials[0].node_tree.nodes else [n for n in me.materials[0].node_tree.nodes if n.type == 'GROUP'][0].node_tree
bc = g.nodes["Bright/Contrast"]; pb = g.nodes["Principled BSDF"]; print("BASE FROM", [l.from_node.name for l in g.links if l.to_socket == pb.inputs["Base Color"]], "IMG", [(round(float(x), 3)) for x in img[img[:, :, 3] > 0.2].mean(0)]); tcn = g.nodes["Texture Coordinate"]
t = g.nodes.new("ShaderNodeTexImage"); t.image = im; t.name = "Makeup"; t.interpolation = 'Cubic'
uvn = g.nodes.new("ShaderNodeUVMap")
mx = g.nodes.new("ShaderNodeMixRGB"); mx.name = "MakeupMix"
g.links.new(uvn.outputs["UV"], t.inputs["Vector"])
g.links.new(bc.outputs["Color"] if False else next(l for l in g.links if l.to_socket == pb.inputs["Base Color"]).from_socket, mx.inputs["Color1"]); g.links.new(t.outputs["Color"], mx.inputs["Color2"])
ALPHA = t.outputs["Alpha"]
if mask:
    tm = g.nodes.new("ShaderNodeTexImage"); tm.image = mask; tm.name = "MakeupMask"; g.links.new(uvn.outputs["UV"], tm.inputs["Vector"]); ALPHA = tm.outputs["Color"]
g.links.new(ALPHA, mx.inputs["Fac"]); g.links.new(mx.outputs["Color"], pb.inputs["Base Color"])
# makeup is matte on the lid and brows: a touch rougher where it sits
rmx = g.nodes.new("ShaderNodeMath"); rmx.operation = 'MULTIPLY_ADD'; rmx.inputs[1].default_value = 0.25
rough_src = [l for l in g.links if l.to_node == pb and l.to_socket.name == "Roughness"]
if rough_src:
    src = rough_src[0].from_socket; g.links.new(ALPHA, rmx.inputs[0]); g.links.new(src, rmx.inputs[2]); g.links.new(rmx.outputs[0], pb.inputs["Roughness"])
# ---- long black almond nails: a shell on each fingernail extending past the fingertip
gn = body.vertex_groups["fingernails"].index
for m_ in body.modifiers:
    if m_.type != 'ARMATURE': m_.show_viewport = False
bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
PW = [body.matrix_world @ v.co for v in body.evaluated_get(dg).data.vertices]
NW = [(body.matrix_world.to_3x3() @ v.normal).normalized() for v in body.evaluated_get(dg).data.vertices]
for m_ in body.modifiers: m_.show_viewport = True
nail_v = [v.index for v in me.vertices if any(gg.group == gn and gg.weight > 0.5 for gg in v.groups)]
# cluster the nail vertices into nails
clusters = []
for i in nail_v:
    for cl in clusters:
        if (PW[cl[0]] - PW[i]).length < 0.009: cl.append(i); break
    else: clusters.append([i])
NAIL = principled("nail_polish", mk("nails", (0.004, 0.004, 0.005)), rough=0.05, **{"Coat Weight": 1.0, "Coat Roughness": 0.02})
made = 0
for cl in clusters:
    if len(cl) < 4: continue
    c = sum((PW[i] for i in cl), V()) / len(cl); n = sum((NW[i] for i in cl), V()).normalized()
    # finger direction: from the nail toward the farthest nail point along the hand's downward axis
    far = max(cl, key=lambda i: (PW[i] - c).length)
    # the fingertip points away from the wrist: use the wrist joint of that side
    sx = 1 if c.x > 0 else -1
    wj = sum((PW[v.index] for v in me.vertices if any(gg.group == body.vertex_groups[f"joint-{'l' if sx > 0 else 'r'}-hand"].index and gg.weight > 0.5 for gg in v.groups)), V())
    cnt = sum(1 for v in me.vertices if any(gg.group == body.vertex_groups[f"joint-{'l' if sx > 0 else 'r'}-hand"].index and gg.weight > 0.5 for gg in v.groups))
    wj /= max(cnt, 1)
    d = (c - wj); d -= n * d.dot(n); d.normalize()
    sideax = n.cross(d).normalized()
    width = max(abs((PW[i] - c).dot(sideax)) for i in cl) * 1.05 + 0.0007
    back = min((PW[i] - c).dot(d) for i in cl)
    L = -back + mk("nail_len", 0.012)                                       # 1.2 cm past the nail centre's tip side: long almond
    vs = []; fs = []; NU, NV = 10, 14
    for a in range(NV):
        t = a / (NV - 1); along = back + (L - back) * t
        half = width * (math.sqrt(max(0.0, 1 - ((t - 0.35) / 0.65) ** 2)) if t > 0.35 else 1.0)
        half = max(half, 0.0002)
        lift = 0.0006 + 0.0009 * math.sin(t * math.pi * 0.9)
        for b in range(NU):
            s_ = -1 + 2 * b / (NU - 1)
            curve = 0.0012 * (1 - s_ * s_)
            base = c + d * along + sideax * (s_ * half)
            loc = base
            # sit on the nail plate where there is one
            nearest = min(cl, key=lambda i: (PW[i] - base).length)
            if (PW[nearest] - base).length < 0.002: loc = PW[nearest]
            vs.append(loc + n * (lift + curve))
    for a in range(NV - 1):
        for b in range(NU - 1):
            q = a * NU + b; fs.append((q, q + 1, q + NU + 1, q + NU))
    mn = bpy.data.meshes.new("nail"); mn.from_pydata(vs, [], fs); mn.update()
    on = bpy.data.objects.new(f"nail_{made}", mn); link(on); on.data.materials.append(NAIL)
    so = on.modifiers.new("thick", 'SOLIDIFY'); so.thickness = 0.0007; so.offset = -1
    ss = on.modifiers.new("sub", 'SUBSURF'); ss.levels = 1; ss.render_levels = 2; smooth_shade(on); made += 1
print("NAILS", made)
if MK.get("brow_paint_only"):                       # her brows are the painted hairs alone
    for o_ in [o for o in bpy.data.objects if o.name.startswith("eyebrows_")]: bpy.data.objects.remove(o_)
save(DST)
