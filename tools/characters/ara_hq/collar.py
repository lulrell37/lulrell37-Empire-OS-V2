# Stage 6: shirt details: a real point collar (stand + fall, top button open), the button placket down the front,
# long buttoned cuffs at the wrists, all fitted to the simulated shirt's own edges.
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
from mathutils.bvhtree import BVHTree
load("s5_shirt")
sh = obj("shirt"); body = obj("body"); skirt = obj("skirt")
FAB = sh.data.materials[0]
me = sh.data
SV = [v.co.copy() for v in me.vertices]
sbvh = BVHTree.FromPolygons(SV, [tuple(p.vertices) for p in me.polygons])
skz = max(v.co.z for v in skirt.data.vertices)
# boundary loops of the shirt
bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table()
bnd = [e for e in bm.edges if e.is_boundary]
adj = {}
for e in bnd:
    a, b = e.verts; adj.setdefault(a.index, []).append(b.index); adj.setdefault(b.index, []).append(a.index)
loops = []; seen = set()
for s0 in adj:
    if s0 in seen: continue
    lp = [s0]; seen.add(s0); prev = None; cur = s0
    while True:
        nx = [n for n in adj[cur] if n != prev and n not in seen]
        if not nx: break
        prev, cur = cur, nx[0]; lp.append(cur); seen.add(cur)
    loops.append(lp)
bm.free()
def cen(lp): return sum((SV[i] for i in lp), V()) / len(lp)
neck_loop = max(loops, key=lambda lp: cen(lp).z)
cuffs = sorted([lp for lp in loops if lp is not neck_loop and cen(lp).z > skz - 0.2 and abs(cen(lp).x) > 0.15], key=lambda lp: cen(lp).x)
print("LOOPS", len(loops), "neck", len(neck_loop), "cuffs", [len(c) for c in cuffs])
def resample(pts, n, closed):
    seg = [0.0]
    m = len(pts) + (1 if closed else 0)
    for i in range(1, m): seg.append(seg[-1] + (pts[i % len(pts)] - pts[i - 1]).length)
    L = seg[-1]; out = []
    for k in range(n):
        t = L * k / (n - (0 if closed else 1)); j = 1
        while j < len(seg) - 1 and seg[j] < t: j += 1
        a = pts[(j - 1) % len(pts)]; b = pts[j % len(pts)]; f = (t - seg[j - 1]) / max(1e-9, seg[j] - seg[j - 1])
        out.append(a.lerp(b, f))
    return out
def smooth_path(p, it=6, closed=False):
    for _ in range(it):
        q = list(p)
        for i in range(len(p)):
            if not closed and (i == 0 or i == len(p) - 1): continue
            q[i] = (p[i - 1] + p[i] * 2 + p[(i + 1) % len(p)]) / 4
        p = q
    return p
def obj_from(name, verts, faces, mat, sub=2, thick=0.0):
    m_ = bpy.data.meshes.new(name); m_.from_pydata(verts, [], faces); m_.update()
    o = bpy.data.objects.new(name, m_); link(o); o.data.materials.append(mat); smooth_shade(o)
    if thick:
        so = o.modifiers.new("thick", 'SOLIDIFY'); so.thickness = thick; so.offset = 1.0; so.use_even_offset = True
    if sub:
        s = o.modifiers.new("sub", 'SUBSURF'); s.levels = 1; s.render_levels = sub
    o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
    return o
def fix_normals_out(o, ref):
    act(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
# ---- neckline: the shirt's top edge, binned by angle round her neck (robust to how the edge loop is traced)
NY = sum(SV[i].y for i in neck_loop) / len(neck_loop)
topb = [SV[i] for lp in loops for i in lp if SV[i].z > 1.15 and abs(SV[i].x) < 0.17 and lp is not cuffs[0] and lp is not cuffs[-1]]
def ang_of(p):
    a = math.atan2(p.x, -(p.y - NY))
    return a if a > 0 else a + 2 * math.pi            # 0+ = her left front, pi = back, 2pi- = her right front
NB = 120; bins = [[] for _ in range(NB)]
amin, amax = 0.0, 2 * math.pi
for p in topb:
    k = int(ang_of(p) / (2 * math.pi) * NB) % NB; bins[k].append(p)
# per bin: the edge is the highest point there (the neckline), averaged with its near neighbours in height
pts = []
for k in range(NB):
    if not bins[k]: pts.append(None); continue
    top = max(bins[k], key=lambda q: q.z); near = [q for q in bins[k] if q.z > top.z - 0.004]
    pts.append(sum(near, V()) / len(near))
# front V: the lowest edge point near the centre front
front = [p for p in topb if abs(p.x) < 0.02 and p.y < NY]
V_BOTTOM = min(front, key=lambda p: p.z).copy()
# keep the bins that are the collar line (not the V's sides running down the chest): above the side neck height - 4 cm
side_z = sorted(p.z for p in pts if p is not None)[len([p for p in pts if p is not None]) // 4]
good = [k for k in range(NB) if pts[k] is not None and pts[k].z > side_z - 0.04]
k0, k1 = min(good), max(good)
seq = []
for k in range(k0, k1 + 1):
    if pts[k] is not None and pts[k].z > side_z - 0.04: seq.append(pts[k])
N = 120
path = smooth_path(resample(seq, N, False), 12, False)
print('SEQ', len(seq), 'k', k0, k1, 'side_z', round(side_z,3), 'VB', [round(x,3) for x in V_BOTTOM])
for i in range(0, N, 10): print('PATH', i, [round(x,3) for x in path[i]], round(math.hypot(path[i].x, path[i].y-NY),3))
# along the path: up = along her neck, out = away from the neck axis
axis_x = 0.0; axis_y = NY
def raw_frame(i):
    p = path[i]; tng = (path[min(i + 1, N - 1)] - path[max(i - 1, 0)]).normalized()
    out = V((p.x - axis_x, p.y - axis_y, 0)).normalized()
    up = tng.cross(out).normalized()
    if up.z < 0: up = -up
    return up
# smooth the up directions along the path (a frame that flips makes a spike), then build out from them
UPS = [raw_frame(i) for i in range(N)]
for _ in range(30):
    UPS = [(UPS[max(i - 1, 0)] + UPS[i] * 2 + UPS[min(i + 1, N - 1)]).normalized() for i in range(N)]
def frame(i):
    p = path[i]; tng = (path[min(i + 2, N - 1)] - path[max(i - 2, 0)]).normalized()
    up = (UPS[i] - tng * UPS[i].dot(tng)).normalized()
    out = up.cross(tng).normalized()
    if out.dot(V((p.x - axis_x, p.y - axis_y, 0))) < 0: out = -out
    return p, up, out
# collar runs from the open front on her left, round the back, to the open front on her right; skip the V bottom 22%
s0, s1 = 0, N - 1
idx = list(range(s0, s1 + 1))
M = len(idx)
def frac(k): return k / (M - 1)            # 0 = left front, 1 = right front
# cross-section: stand up from the neckline, roll over the top, fall back down outside over the stand and onto the shoulders
ST = 0.022; FALL = 0.038
prof = []                                  # (up, out) offsets in metres, along the section, inside -> outside
for j in range(14):
    t = j / 13
    if t < 0.42:
        u = ST * (t / 0.42); o = 0.0
    elif t < 0.58:
        a = (t - 0.42) / 0.16 * math.pi; u = ST + 0.004 * math.sin(a); o = 0.0045 * (1 - math.cos(a))
    else:
        f = (t - 0.58) / 0.42; u = ST - FALL * f; o = 0.009 + 0.014 * f
    prof.append((u, o))
verts = []; faces = []
for k, i in enumerate(idx):
    p, up, out = frame(i)
    f = frac(k); front = 1 - min(f, 1 - f) * 2           # 1 at the front ends, 0 at the back centre
    for j, (u, o) in enumerate(prof):
        fall_t = max(0.0, (j / 13 - 0.58) / 0.42)
        # the collar points: the fall stretches down and out at the front ends
        pt = front ** 3 * fall_t
        q = p + up * u + out * (o + 0.018 * pt) - V((0, 0, 0.03 * pt))
        if (q - p).length > 0.07 or q.z > p.z + ST + 0.01: q = p + up * min(u, ST) + out * o   # guard a degenerate frame
        verts.append(q)
for k in range(M - 1):
    for j in range(13):
        a = k * 14 + j; faces.append((a, a + 1, a + 15, a + 14))
col = obj_from("collar", verts, faces, FAB, sub=2, thick=0.0018)
# lift the fall off the shirt where it lies on it
cbvh = sbvh
for v in col.data.vertices:
    loc, nrm, fi, d = cbvh.find_nearest(v.co)
    if loc is not None and (v.co - loc).dot(nrm) < 0.003 and d < 0.02:
        v.co = loc + nrm * 0.003
# ---- placket: a raised band down the front from the V to the tuck, with buttons
pl_top = V_BOTTOM.z - 0.005; pl_bot = skz - 0.02
Np = 40; verts = []; faces = []; HW = 0.016
for k in range(Np):
    z = pl_top - (pl_top - pl_bot) * k / (Np - 1)
    row = []
    for j in range(5):
        x = -HW + 2 * HW * j / 4
        hit = sbvh.ray_cast(V((x + 0.004, -1.0, z)), V((0, 1, 0)))
        y = hit[0].y if (hit[0] is not None and hit[0].y < -0.02) else (verts[-5].y + 0.0012 if len(verts) >= 5 else V_BOTTOM.y)
        verts.append(V((x + 0.004, y - 0.0012, z)))
for k in range(Np - 1):
    for j in range(4):
        a = k * 5 + j; faces.append((a, a + 1, a + 6, a + 5))
pk = obj_from("placket", verts, faces, FAB, sub=1, thick=0.001)
# stitch lines either side of the placket (thin dark-grey thread)
thread = principled("thread", (0.035, 0.035, 0.04), rough=0.8)
def button(name, loc, nrm, r=0.0058):
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=r, depth=0.0022, location=loc)
    b = bpy.context.object; b.name = name
    b.rotation_euler = nrm.to_track_quat('Z', 'Y').to_euler()
    bv = b.modifiers.new("bevel", 'BEVEL'); bv.width = 0.0009; bv.segments = 3
    for hx, hy in ((1, 1), (1, -1), (-1, 1), (-1, -1)):   # four holes, done as dark dots via a boolean
        pass
    b.data.materials.append(BTN); smooth_shade(b); return b
BTN = principled("button", (0.006, 0.006, 0.007), rough=0.18, **{"Coat Weight": 0.8, "Coat Roughness": 0.08})
zs = [pl_top - 0.025 - 0.082 * n for n in range(6)]
nb = 0
for z in zs:
    if z < skz + 0.012: break
    hit = sbvh.ray_cast(V((0.004, -1.0, z)), V((0, 1, 0)))
    if hit[0] is None: continue
    loc = hit[0] - hit[1] * 0.0028; button(f"button_{nb}", loc, -hit[1] if hit[1].y > 0 else hit[1]); nb += 1
print("BUTTONS", nb)
# ---- cuffs: a 6 cm band at each sleeve end, a touch wider than the sleeve, two buttons on the outside
for c in cuffs:
    ring = [SV[i] for i in c]; cc = cen(c)
    # sleeve direction: from the ring centre back up the sleeve
    near = [v for v in SV if (v - cc).length < 0.12]
    up_dir = (sum(near, V()) / len(near) - cc).normalized()
    R = resample(ring, 48, True)
    verts = []; faces = []; L = 0.062; nL = 8
    for j in range(nL):
        for k in range(48):
            p = R[k]; d = (p - cc); d -= up_dir * d.dot(up_dir); d.normalize()
            verts.append(p + up_dir * (L * j / (nL - 1) - 0.004) + d * 0.0035)
    for j in range(nL - 1):
        for k in range(48):
            a = j * 48 + k; b = j * 48 + (k + 1) % 48; faces.append((a, b, b + 48, a + 48))
    side = "L" if cc.x > 0 else "R"
    cf = obj_from(f"cuff_{side}", verts, faces, FAB, sub=2, thick=0.0016)
    fix_normals_out(cf, cc)
    # buttons on the outer side of the cuff (away from her body, facing out)
    outd = V((1 if cc.x > 0 else -1, 0.25, 0)).normalized()
    for n, h in enumerate((0.02, 0.043)):
        bc = cc + up_dir * h
        hit = BVHTree.FromPolygons([v.co for v in cf.data.vertices], [tuple(p.vertices) for p in cf.data.polygons]).ray_cast(bc + outd * 0.1, -outd)
        if hit[0] is not None: button(f"cuff_button_{side}{n}", hit[0] + outd * 0.0035, outd, r=0.005)
save("s6_shirt_details")
