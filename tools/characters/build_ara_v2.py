# A.R.A. v2 (owner, 2026-12-17: "I need my character to look like the Opus part of the ad at least… if we can do
# better than the ad that would be ideal"). Blender + MPFB2 full body shaped to her reference, then her outfit
# modelled here piece by piece (not MakeHuman stock clothes), bound to the same 65-bone Quaternius skeleton as every
# other character so all the game's clips play.
#   blender -b --python tools/characters/build_ara_v2.py -- <out_dir> [--stage body|full] [--blend]
import bpy, sys, os, math, mathutils, bmesh
import mathutils.bvhtree
HERE = os.path.dirname(os.path.abspath(__file__))
ARGS = sys.argv[sys.argv.index("--") + 1:]
OUT = ARGS[0]
STAGE = ARGS[ARGS.index("--stage") + 1] if "--stage" in ARGS else "full"
os.environ["CHAR_LIB"] = "1"
sys.argv = [sys.argv[0], "--", "ara", OUT]
G = {}
G["__file__"] = os.path.join(HERE, "build_character.py")
exec(compile(open(G["__file__"]).read(), G["__file__"], "exec"), G)
V = mathutils.Vector

# Her shape from the reference: curvy hourglass, full bust, small waist against wide hips, heavy thighs, soft arms.
BODY = {
  "macro": {"gender": 0.0, "age": 0.48, "weight": 0.66, "muscle": 0.32, "height": 0.45, "proportions": 0.75,
            "african": 0.03, "asian": 0.07, "caucasian": 0.9},
  "targets": {
    "torso/measure-waist-circ-decr": 0.6, "hip/hip-scale-horiz-incr": 0.4, "buttocks/buttocks-volume-incr": 0.7,
    "torso/measure-hips-circ-incr": 0.25, "hip/hip-waist-up": 0.25, "stomach/stomach-tone-incr": 0.6,
    "legs/l-upperleg-fat-incr": 0.55, "legs/r-upperleg-fat-incr": 0.55, "legs/measure-thigh-circ-incr": 0.35,
    "breast/breast-volume-vert-up": 0.9, "torso/measure-bust-circ-incr": 0.85, "breast/breast-trans-up": 0.35,
    "torso/measure-shoulder-dist-decr": 0.15,
    # her face: full lips, round cheeks, a soft jaw
    "mouth/mouth-lowerlip-volume-incr": 0.75, "mouth/mouth-upperlip-volume-incr": 0.7, "mouth/mouth-cupidsbow-incr": 0.4,
    "mouth/mouth-lowerlip-height-incr": 0.35, "mouth/mouth-upperlip-height-incr": 0.25,
    "cheek/l-cheek-volume-incr": 0.35, "cheek/r-cheek-volume-incr": 0.35,
    "eyebrows/eyebrows-angle-up": 0.2,
  },
}

def body():
  G["wipe"]()
  h = G["make_body"](BODY); h.name = "body"
  AS = G["AS"]
  skin_dir = os.path.dirname(AS.find_asset_absolute_path("young_caucasian_female.mhmat", asset_subdir="skins"))
  G["set_mat"](h, G["make_material"]("skin", os.path.join(skin_dir, "young_caucasian_female.mhmat"), tint=(0.98, 0.9, 0.84), rough=0.5, spec=0.4, max_px=2048))
  parts = [h]
  eye = G["add_asset"](h, "eyes", "low-poly", "Eyes")
  emat = AS.find_asset_absolute_path(os.environ.get("ARA_EYES", "grey") + ".mhmat", asset_subdir="eyes") or AS.find_asset_absolute_path("brown.mhmat", asset_subdir="eyes")
  G["set_mat"](eye, G["make_material"]("eyes", emat, rough=0.1, spec=0.9)); parts.append(eye)
  parts.append(G["add_asset"](h, "eyebrows", os.environ.get("ARA_BROWS", "eyebrow010"), "Eyebrows", tint=(0.012, 0.009, 0.008), alpha=True))
  parts.append(G["add_asset"](h, "eyelashes", "eyelashes01", "Eyelashes", alpha=True))
  for o, boost in ((parts[-2], 3.2), (parts[-1], 2.0)):   # her brows are full and dark, lashes thick
    nt = o.data.materials[0].node_tree; bsdf = nt.nodes["Principled BSDF"]
    lk = next((l for l in nt.links if l.to_socket == bsdf.inputs["Alpha"]), None)
    if lk:
      m = nt.nodes.new("ShaderNodeMath"); m.operation = 'MULTIPLY'; m.use_clamp = True; m.inputs[1].default_value = boost
      src = lk.from_socket; nt.links.remove(lk); nt.links.new(src, m.inputs[0]); nt.links.new(m.outputs[0], bsdf.inputs["Alpha"])
  return h, parts


# ---------------------------------------------------------------- measuring her
def joints(h):
  me = h.data; idx = {g.index: g.name for g in h.vertex_groups if g.name.startswith("joint-")}
  acc = {}
  for v in me.vertices:
    for g in v.groups:
      if g.group in idx and g.weight > 0.5:
        a = acc.setdefault(idx[g.group], [V(), 0]); a[0] += h.matrix_world @ v.co; a[1] += 1
  return {k: a[0] / a[1] for k, a in acc.items()}

def skin_verts(h):
  """Indices of the real body (not the helper geometry MakeHuman hides)."""
  gi = h.vertex_groups["body"].index
  return {v.index for v in h.data.vertices if any(g.group == gi and g.weight > 0.5 for g in v.groups)}

def wrist_x(h, J, keep):
  """Where the forearm is thinnest before the hand: the cuff line (T-pose, arms along x)."""
  me = h.data; el = J["joint-l-elbow"].x; best = (9, el + 0.2)
  for k in range(40):
    x0 = el + 0.08 + k * 0.004
    ys = [me.vertices[i].co.z for i in keep if abs(me.vertices[i].co.x - x0) < 0.003]
    if len(ys) > 6:
      t = max(ys) - min(ys)
      if t < best[0]: best = (t, x0)
  return best[1]

# ---------------------------------------------------------------- cloth from her own surface
def shell(h, name, keep_fn, offset, smooth=6, bridge=12):
  """A garment cut from her skin: the faces keep_fn accepts, pushed out along the normals, then 'bridged' (fabric
  spans hollows like the cleavage and the small of the back instead of following the skin into them)."""
  keep = skin_verts(h)
  bm = bmesh.new(); bm.from_mesh(h.data); bm.verts.ensure_lookup_table()
  ok = {v.index for v in bm.verts if v.index in keep and keep_fn(h.matrix_world @ v.co)}
  bmesh.ops.delete(bm, geom=[f for f in bm.faces if not all(v.index in ok for v in f.verts)], context='FACES')
  bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
  bm.normal_update()
  gi = {h.vertex_groups[n].index for n in ("nipple", "nippleTip") if n in h.vertex_groups}
  if gi:  # fabric tents over the nipples instead of following them
    layer = bm.verts.layers.deform.verify()
    ring = {v for v in bm.verts if any(g in v[layer] for g in gi)}
    for _ in range(3): ring |= {e.other_vert(v) for v in list(ring) for e in v.link_edges}
    for _ in range(40):
      bmesh.ops.smooth_vert(bm, verts=[v for v in ring if not v.is_boundary], factor=0.7, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.normal_update()
  for v in bm.verts: v.co = v.co + v.normal * offset
  for _ in range(bridge):   # fill hollows: a vertex moves to its neighbours' average only outward
    bm.normal_update(); new = {}
    for v in bm.verts:
      if v.is_boundary or not v.link_edges: continue
      avg = sum((e.other_vert(v).co for e in v.link_edges), V()) / len(v.link_edges)
      if (avg - v.co).dot(v.normal) > 0: new[v] = avg
    for v, c in new.items(): v.co = c
  for _ in range(smooth):
    bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
  me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
  o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
  o.matrix_world = h.matrix_world.copy()
  for p in me.polygons: p.use_smooth = True
  return o

_BODY_BVH = {}
def body_bvh(h):
  if h.name not in _BODY_BVH:
    keep = skin_verts(h); bm = bmesh.new(); bm.from_mesh(h.data); bm.verts.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index not in keep], context='VERTS')
    # cloth doesn't follow the nipples: those points eased into their surroundings for the clearance test
    gi = {h.vertex_groups[n].index for n in ("nipple", "nippleTip") if n in h.vertex_groups}
    if gi:
      layer = bm.verts.layers.deform.verify()
      nip = [v for v in bm.verts if any(g in v[layer] for g in gi)]
      ring = set(nip)
      for _ in range(2):
        ring |= {e.other_vert(v) for v in list(ring) for e in v.link_edges}
      for _ in range(25):
        bmesh.ops.smooth_vert(bm, verts=list(ring), factor=0.6, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.transform(h.matrix_world); bm.normal_update()
    _BODY_BVH[h.name] = mathutils.bvhtree.BVHTree.FromBMesh(bm); _BODY_BVH[h.name + "_bm"] = bm
  return _BODY_BVH[h.name]

def clear_body(o, h, gap):
  """No skin through the cloth: every vertex at least `gap` outside her surface."""
  bvh = body_bvh(h); mw = o.matrix_world; inv = mw.inverted(); moved = 0
  for v in o.data.vertices:
    w = mw @ v.co; hit = bvh.find_nearest(w)
    if hit[0] is None: continue
    p, n = hit[0], hit[1]; d = (w - p).dot(n)
    if d < gap: v.co = inv @ (p + n * gap + (w - p - n * d)); moved += 1
  o.data.update(); return moved

def boundary_loops(o):
  bm = bmesh.new(); bm.from_mesh(o.data); bm.edges.ensure_lookup_table()
  edges = [e for e in bm.edges if e.is_boundary]; seen = set(); loops = []
  for e0 in edges:
    if e0.index in seen: continue
    loop = [e0.verts[0]]; cur = e0; v = e0.verts[1]; seen.add(e0.index)
    while v is not loop[0]:
      loop.append(v)
      nxt = [e for e in v.link_edges if e.is_boundary and e.index not in seen]
      if not nxt: break
      cur = nxt[0]; seen.add(cur.index); v = cur.other_vert(v)
    loops.append([(o.matrix_world @ x.co).copy() for x in loop])
  bm.free(); return loops

def tube(name, rings, mat, cap=False):
  """A mesh from equal-length point rings (a band: collar, cuff, waistband)."""
  bm = bmesh.new(); prev = None; first = None
  for r in rings:
    vs = [bm.verts.new(p) for p in r]
    if prev:
      n = len(vs)
      for i in range(n): bm.faces.new((prev[i], prev[(i+1) % n], vs[(i+1) % n], vs[i]))
    else: first = vs
    prev = vs
  me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
  o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
  for p in me.polygons: p.use_smooth = True
  o.data.materials.append(mat); return o

def resample(loop, n):
  """n points evenly along a closed loop."""
  L = [(loop[i] - loop[i-1]).length for i in range(len(loop))]; tot = sum(L); out = []; acc = 0; i = 0
  seg = [(loop[i-1], loop[i], L[i]) for i in range(len(loop))]
  for k in range(n):
    t = tot * k / n
    while acc + seg[i][2] < t and i < len(seg) - 1: acc += seg[i][2]; i += 1
    a, b, l = seg[i]; f = (t - acc) / l if l else 0
    out.append(a.lerp(b, f))
  return out

def ring_offset(ring, ctr, d):
  return [c + (c - ctr).normalized() * d for c in ring]

# ---------------------------------------------------------------- materials
def mat_fabric(name, col, rough=0.78, sheen=0.35, scale=900, bump=0.08):
  m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
  b.inputs["Base Color"].default_value = col + (1,); b.inputs["Roughness"].default_value = rough
  try:
    b.inputs["Sheen Weight"].default_value = sheen; b.inputs["Sheen Roughness"].default_value = 0.4
  except Exception: pass
  tc = nt.nodes.new("ShaderNodeTexCoord"); wv = nt.nodes.new("ShaderNodeTexWave"); wv.inputs["Scale"].default_value = scale
  wv.wave_type = 'BANDS'; wv.inputs["Distortion"].default_value = 2.0
  nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 60; nz.inputs["Detail"].default_value = 6
  mx = nt.nodes.new("ShaderNodeMath"); mx.operation = 'ADD'
  nt.links.new(tc.outputs["Object"], wv.inputs["Vector"]); nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
  nt.links.new(wv.outputs["Fac"], mx.inputs[0]); nt.links.new(nz.outputs["Fac"], mx.inputs[1])
  bp = nt.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = bump; bp.inputs["Distance"].default_value = 0.002
  nt.links.new(mx.outputs[0], bp.inputs["Height"]); nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
  m.use_backface_culling = False; return m

def mat_leather(name, col=(0.01, 0.01, 0.011), rough=0.34):
  m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
  b.inputs["Base Color"].default_value = col + (1,); b.inputs["Roughness"].default_value = rough
  try:
    b.inputs["Coat Weight"].default_value = 0.35; b.inputs["Coat Roughness"].default_value = 0.2
  except Exception: pass
  tc = nt.nodes.new("ShaderNodeTexCoord"); nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 180; nz.inputs["Detail"].default_value = 8
  vo = nt.nodes.new("ShaderNodeTexVoronoi"); vo.inputs["Scale"].default_value = 420
  mx = nt.nodes.new("ShaderNodeMath"); mx.operation = 'MULTIPLY_ADD'; mx.inputs[1].default_value = 0.5
  nt.links.new(tc.outputs["Object"], nz.inputs["Vector"]); nt.links.new(tc.outputs["Object"], vo.inputs["Vector"])
  nt.links.new(vo.outputs["Distance"], mx.inputs[0]); nt.links.new(nz.outputs["Fac"], mx.inputs[2])
  bp = nt.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.12; bp.inputs["Distance"].default_value = 0.001
  nt.links.new(mx.outputs[0], bp.inputs["Height"]); nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
  m.use_backface_culling = False; return m

def mat_plain(name, col, rough=0.4, metal=0.0, coat=0.0):
  m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
  b.inputs["Base Color"].default_value = col + (1,); b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
  try: b.inputs["Coat Weight"].default_value = coat
  except Exception: pass
  m.use_backface_culling = False; return m


# ---------------------------------------------------------------- the outfit
def hull2d(pts):
  pts = sorted(set((round(p[0], 5), round(p[1], 5)) for p in pts))
  if len(pts) < 3: return pts
  def cross(o, a, b): return (a[0]-o[0])*(b[1]-o[1]) - (a[1]-o[1])*(b[0]-o[0])
  lo, up = [], []
  for p in pts:
    while len(lo) >= 2 and cross(lo[-2], lo[-1], p) <= 0: lo.pop()
    lo.append(p)
  for p in reversed(pts):
    while len(up) >= 2 and cross(up[-2], up[-1], p) <= 0: up.pop()
    up.append(p)
  return lo[:-1] + up[:-1]

def ray_ring(poly, ctr, n, z, off):
  """n points round a convex outline by angle from ctr (index 0 = straight to the front, -y), pushed out by off."""
  out = []
  for k in range(n):
    a = -math.pi/2 + 2*math.pi*k/n; d = (math.cos(a), math.sin(a)); best = None
    for j in range(len(poly)):
      p1, p2 = poly[j], poly[(j+1) % len(poly)]
      ex, ey = p2[0]-p1[0], p2[1]-p1[1]; den = d[0]*ey - d[1]*ex
      if abs(den) < 1e-12: continue
      t = ((p1[0]-ctr[0])*ey - (p1[1]-ctr[1])*ex) / den; u = ((p1[0]-ctr[0])*d[1] - (p1[1]-ctr[1])*d[0]) / den
      if t > 0 and -1e-6 <= u <= 1+1e-6 and (best is None or t > best): best = t
    r = (best or 0.05) + off
    out.append(V((ctr[0] + d[0]*r, ctr[1] + d[1]*r, z)))
  return out

def slice_pts(h, keep, z, band=0.014, xmax=0.3):
  me = h.data; mw = h.matrix_world; pts = []
  for i in keep:
    c = mw @ me.vertices[i].co
    if abs(c.z - z) < band and abs(c.x) < xmax: pts.append((c.x, c.y))
  return pts

def skirt(h, J, top, hem, mat, n=72):
  """Tight high-waisted leather mini: every ring is the convex outline of her body at that height (it spans the gap
  between the legs like a real pencil skirt), hugging, with a waistband and a turned hem."""
  keep = skin_verts(h); rings = []; steps = 26
  ctr0 = None
  for k in range(steps + 1):
    z = top - (top - hem) * k / steps
    pts = slice_pts(h, keep, z)
    hull = hull2d(pts)
    c = (sum(p[0] for p in hull)/len(hull), sum(p[1] for p in hull)/len(hull)); ctr0 = ctr0 or c
    rings.append(ray_ring(hull, (0.0, c[1]), n, z, 0.011 if k < 3 else 0.007))
  # vertically: each ring's radius eased toward its neighbours (no ridges between slices)
  for _ in range(4):
    nr = [rings[0]] + [[rings[k][i].lerp((rings[k-1][i] + rings[k+1][i]) / 2, 0.5) for i in range(n)] for k in range(1, len(rings) - 1)] + [rings[-1]]
    rings = [[V((p.x, p.y, rings[k][0].z)) for p in r] for k, r in enumerate(nr)]
  # smooth each ring a little (leather is stretched smooth, no dents)
  for r in rings:
    for _ in range(3):
      r[:] = [r[i].lerp((r[i-1] + r[(i+1) % n]) / 2, 0.4) for i in range(n)]
  band_top = [p + V((0, 0, 0.004)) for p in ring_offset(rings[0], V((0, ctr0[1], top)), 0.002)]
  hemin = [p + V((0, 0, 0.012)) for p in ring_offset(rings[-1], V((0, ctr0[1], hem)), -0.004)]
  o = tube("skirt", [band_top] + rings + [hemin], mat); clear_body(o, h, 0.006)
  # waistband: a slightly proud band
  wb = [ring_offset(rings[0], V((0, ctr0[1], top)), 0.0015), ring_offset(rings[2], V((0, ctr0[1], rings[2][0].z)), 0.0015)]
  wb = [[p + V((0, 0, 0.004 if j == 0 else 0)) for p in r] for j, r in enumerate(wb)]
  return [o, tube("skirt_band", wb, mat)]

def flatten_nipples(h):
  """Under the shirt the body is never seen: ease the nipples into the breast so no fabric shows them."""
  gi = {h.vertex_groups[n].index for n in ("nipple", "nippleTip") if n in h.vertex_groups}
  if not gi: return
  bm = bmesh.new(); bm.from_mesh(h.data); layer = bm.verts.layers.deform.verify()
  ring = {v for v in bm.verts if any(g in v[layer] for g in gi)}
  for _ in range(3): ring |= {e.other_vert(v) for v in list(ring) for e in v.link_edges}
  for _ in range(40):
    bmesh.ops.smooth_vert(bm, verts=list(ring), factor=0.7, use_axis_x=True, use_axis_y=True, use_axis_z=True)
  bm.to_mesh(h.data); bm.free(); h.data.update(); _BODY_BVH.clear()

def shirt(h, J, tuck, mat, btn_mat, skirt_top=1.005):
  flatten_nipples(h)
  wx = min(wrist_x(h, J, skin_verts(h)), J["joint-l-elbow"].x + 0.205)
  if "joint-l-hand" in J: wx = min(wx, J["joint-l-hand"].x - 0.012)   # the cuff ends before the hand starts (else it rides over the hand)
  print("SLEEVE END", round(wx, 3), "WRIST JOINT", round(J.get("joint-l-hand", V((0,0,0))).x, 3))
  def keep(c):
    ax = abs(c.x)
    if c.z < tuck: return False
    if ax > wx: return False
    if ax < 0.065: return c.z <= 1.30 + 0.30 * c.y         # neckline, lower at the front
    if ax < 0.13 and c.z > 1.36: return False
    return c.z <= 1.42
  o = shell(h, "shirt", keep, 0.011, smooth=30, bridge=40); o.data.materials.append(mat)
  clear_body(o, h, 0.007)
  print("WRIST", round(wx, 3), "ELBOW", round(J["joint-l-elbow"].x, 3))
  parts = [o]
  loops = boundary_loops(o)
  neck = max(loops, key=lambda L: sum(p.z for p in L)/len(L))
  cuffs = sorted(loops, key=lambda L: -abs(sum(p.x for p in L)/len(L)))[:2]
  print("LOOPS", [(round(sum(p.x for p in L)/len(L), 2), round(sum(p.z for p in L)/len(L), 2), len(L)) for L in loops])
  # collar: an ellipse fitted to the neckline; a stand band, then the leaf folded down over it with two points
  nk = resample(neck, 96); c = sum(nk, V()) / len(nk)
  rx = max(abs(p.x - c.x) for p in nk); ry = max(abs(p.y - c.y) for p in nk)
  c = V((0.0, J["joint-neck"].y, c.z))
  def ang(p): return math.atan2(p.x - c.x, -(p.y - c.y))
  def wrapd(a, b): d = (a - b + math.pi) % (2 * math.pi) - math.pi; return abs(d)
  def near(t, k=5):
    return sorted(nk, key=lambda p: wrapd(ang(p), t))[:k]
  def zat(t): q = near(t); return sum(p.z for p in q) / len(q)
  def rat(t): q = near(t); return sum(math.hypot(p.x - c.x, p.y - c.y) for p in q) / len(q)
  N = 72; gap = math.radians(7)                       # the small opening at the throat
  ts = [gap + (2 * math.pi - 2 * gap) * k / (N - 1) for k in range(N)]
  def P(t, r_add, z):
    r = rat(t) + r_add; return V((c.x + math.sin(t) * r, c.y - math.cos(t) * r, z))
  base = [P(t, 0.002, zat(t)) for t in ts]
  stand = [P(t, -0.001, zat(t) + 0.02) for t in ts]
  fold = [P(t, 0.009, zat(t) + 0.023) for t in ts]
  def depth(t):   # leaf deeper toward the front, into points either side of the throat
    f = max(math.cos(t), 0.0) ** 4; return 0.034 + 0.034 * f
  def spread(t): f = max(math.cos(t), 0.0) ** 4; return 0.05 + 0.02 * f
  leaf = [P(t, spread(t), zat(t) + 0.023 - depth(t)) for t in ts]
  def strip(name, rows):
    bm = bmesh.new(); g = [[bm.verts.new(p) for p in r] for r in rows]
    for r0, r1 in zip(g, g[1:]):
      for i in range(len(r0) - 1): bm.faces.new((r0[i], r0[i+1], r1[i+1], r1[i]))
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); ob.data.materials.append(mat)
    for p_ in me.polygons: p_.use_smooth = True
    return ob
  parts.append(strip("collar_stand", [base, stand]))
  parts.append(strip("collar_leaf", [stand, fold, leaf]))
  # cuffs: measured round each sleeve end (centre + radius per angle), a band running back toward the elbow
  for L in cuffs:
    cc = sum(L, V()) / len(L); sg = 1 if cc.x > 0 else -1
    def a_of(p): return math.atan2(p.z - cc.z, p.y - cc.y)
    def rad_at(t, k=4):
      q = sorted(L, key=lambda p: abs((a_of(p) - t + math.pi) % (2 * math.pi) - math.pi))[:k]
      return sum(math.hypot(p.y - cc.y, p.z - cc.z) for p in q) / len(q)
    ts = [2 * math.pi * k / 32 for k in range(32)]
    def ring(dx, add): return [V((cc.x + dx * sg, cc.y + math.cos(t) * (rad_at(t) + add), cc.z + math.sin(t) * (rad_at(t) + add))) for t in ts]
    rows = [ring(-0.066, 0.0), ring(-0.064, 0.004), ring(0.002, 0.004), ring(0.004, 0.0015)]
    parts.append(tube("cuff", rows, mat))
  # button placket down the front and buttons
  top = min(base, key=lambda p: p.y); zs = []
  y_at = {}
  bm = bmesh.new(); bm.from_mesh(o.data)
  bvh = mathutils.bvhtree.BVHTree.FromBMesh(bm); bm.free()
  strip = []
  z = top.z - 0.004
  while z > skirt_top + 0.012:
    row = []
    for dx in (-0.016, 0.0, 0.016):
      hit = bvh.ray_cast(V((dx, -0.6, z)), V((0, 1, 0)))
      if hit[0] is None: break
      row.append(hit[0] + V((0, -0.0025, 0)))
    if len(row) == 3: strip.append(row)
    z -= 0.01
  if len(strip) > 2:
    bm = bmesh.new(); grid = [[bm.verts.new(p) for p in r] for r in strip]
    for a, b in zip(grid, grid[1:]):
      for j in range(2): bm.faces.new((a[j], a[j+1], b[j+1], b[j]))
    me = bpy.data.meshes.new("placket"); bm.to_mesh(me); bm.free()
    pk = bpy.data.objects.new("placket", me); bpy.context.scene.collection.objects.link(pk); pk.data.materials.append(mat)
    for p in me.polygons: p.use_smooth = True
    parts.append(pk)
    n_btn = 7; step = max(1, (len(strip) - 3) // (n_btn - 1))
    for k in range(n_btn):
      row = strip[min(len(strip) - 1, 2 + k * step)]; p = row[1] + V((0, -0.0015, 0))
      bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.0055, depth=0.0025, location=p, rotation=(math.pi/2, 0, 0))
      b = bpy.context.object; b.name = "button"; b.data.materials.append(btn_mat)
      bpy.ops.object.shade_smooth(); parts.append(b)
  return parts


def point_feet(h, J, deg):
  """Feet set as in heels: rotated down about each ankle, eased in over the ankle so the leg stays whole."""
  me = h.data; mw = h.matrix_world; inv = mw.inverted()
  for side in ("l", "r"):
    ank = J[f"joint-{side}-ankle"]; sx = 1 if ank.x > 0 else -1
    for v in me.vertices:
      w = mw @ v.co
      if (w.x > 0) != (sx > 0) or abs(w.x) < 0.03 or w.z > ank.z + 0.09: continue
      f = 1.0 if w.z < ank.z + 0.02 else max(0.0, 1 - (w.z - ank.z - 0.02) / 0.07)
      if f <= 0: continue
      a = math.radians(deg) * f            # toes down (front is -y)
      d = w - ank; c, s_ = math.cos(a), math.sin(a)
      d = V((d.x, d.y * c - d.z * s_, d.y * s_ + d.z * c))
      v.co = inv @ (ank + d)
  me.update(); _BODY_BVH.clear()

def shoes(h, J, mat, platform=0.045):
  """Black patent platform pumps: an upper cut from her foot (low at the sides, closed toe), a thick platform under
  the ball of the foot and a chunky heel down to the same floor."""
  out = []
  keep_all = skin_verts(h)
  for side in ("l", "r"):
    ank = J[f"joint-{side}-ankle"]; sx = 1 if ank.x > 0 else -1
    me = h.data; mw = h.matrix_world
    foot = [mw @ me.vertices[i].co for i in keep_all if ((mw @ me.vertices[i].co).x > 0) == (sx > 0) and abs((mw @ me.vertices[i].co).x) > 0.03 and (mw @ me.vertices[i].co).z < ank.z + 0.02]
    toe_y = min(p.y for p in foot); heel_y = max(p.y for p in foot); low = min(p.z for p in foot)
    # the upper: the foot sliced front to back, each slice's convex outline (a smooth toe box, no toes), lofted;
    # then the pump opening cut away along a clean line, low over the instep, rising at the heel
    ys = [toe_y + (heel_y - toe_y) * k / 40 for k in range(41)]
    rings = []; Nr = 36
    for k, y in enumerate(ys):
      pts = [(p.x, p.z) for p in foot if abs(p.y - y) < 0.005]
      if len(pts) < 4: pts = [(p.x, p.z) for p in foot if abs(p.y - y) < 0.01]
      if len(pts) < 3: continue
      hull = hull2d(pts); cx = sum(q[0] for q in hull) / len(hull); cz = sum(q[1] for q in hull) / len(hull)
      r = ray_ring(hull, (cx, cz), Nr, 0, 0.006)
      rings.append([V((q.x, y, q.y)) for q in r])
    # toe end: shrink to a rounded point
    tip = rings[0]; tc = sum(tip, V()) / len(tip)
    rings = [[tc.lerp(q, f) + V((0, -0.006 * (1 - f), 0)) for q in tip] for f in (0.2, 0.55, 0.85)] + rings
    up = tube(f"shoe_{side}", rings, mat)
    def sole_z(y):
      q = [p.z for p in foot if abs(p.y - y) < 0.007]
      return min(q) if q else low
    def line(y):   # height above her own sole there: closed toe, low over the instep, a heel counter at the back
      t = (y - toe_y) / max(heel_y - toe_y, 1e-6)
      if t < 0.32: hgt = 0.05
      elif t < 0.62: hgt = 0.05 - 0.02 * (t - 0.32) / 0.3
      else: hgt = 0.03 + 0.03 * min(1.0, (t - 0.62) / 0.3)
      return sole_z(y) + hgt
    bm = bmesh.new(); bm.from_mesh(up.data)
    for _ in range(4):
      bmesh.ops.smooth_vert(bm, verts=list(bm.verts), factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    clamp = set()
    for v in bm.verts:   # everything above the pump line settles onto it; the faces left lying on it are the opening
      L = line(v.co.y)
      if v.co.z >= L: v.co.z = L; clamp.add(v)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if all(v in clamp for v in f.verts)], context='FACES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bm.to_mesh(up.data); bm.free()
    out.append(up); print("SHOE", side, len(up.data.vertices))
    # the sole outline under the foot: front part (ball/toes) and heel seat
    # the sole: the lowest point of the UPPER in each 6 mm cell (platform and heel are cut to the shoe, not the foot)
    upts = [up.matrix_world @ v.co for v in up.data.vertices]
    bins = {}
    for p in upts:
      k = (round(p.x / 0.006), round(p.y / 0.006))
      if k not in bins or p.z < bins[k].z: bins[k] = p
    sole = list(bins.values())
    toe_y2 = min(p.y for p in upts)
    tt = lambda p: (p.y - toe_y2) / (heel_y - toe_y2)
    ball = [p for p in sole if tt(p) < 0.45]
    heelp = [p for p in sole if tt(p) > 0.8]
    low = min(p.z for p in upts)
    floor = low - platform
    def block(name, pts, top_z, bot_z, inset=0.0, flare=0.0):
      hull = hull2d([(p.x, p.y) for p in pts]); cx = sum(q[0] for q in hull) / len(hull); cy = sum(q[1] for q in hull) / len(hull)
      ring = ray_ring(hull, (cx, cy), 28, 0, 0.0015)
      top = [V((q.x, q.y, top_z)) for q in ring]
      bot = [V((cx + (q.x - cx) * (1 + flare), cy + (q.y - cy) * (1 + flare), bot_z)) for q in ring]
      o = tube(name, [top, bot], mat)
      bm = bmesh.new(); bm.from_mesh(o.data)
      bmesh.ops.contextual_create(bm, geom=[e for e in bm.edges if e.is_boundary and all(abs(v.co.z - top_z) < 1e-4 for v in e.verts)])
      bmesh.ops.contextual_create(bm, geom=[e for e in bm.edges if e.is_boundary])
      bm.to_mesh(o.data); bm.free(); return o
    ball_top = sorted(p.z for p in ball)[len(ball) // 2] + 0.004
    out.append(block(f"platform_{side}", ball, ball_top, floor))
    heel_top = sorted(p.z for p in heelp)[len(heelp) // 2] + 0.006
    out.append(block(f"heel_{side}", heelp, heel_top, floor, flare=-0.25))
  return out


import random
def group_verts(h, name):
  gi = h.vertex_groups[name].index
  return {v.index for v in h.data.vertices if any(g.group == gi and g.weight > 0.3 for g in v.groups)}

def curve_obj(name, paths, radius, mat, res=4, taper=None, smooth_res=0):
  """Hair locks: each path a poly curve with a round bevel, converted to a mesh."""
  cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = radius; cu.bevel_resolution = smooth_res
  cu.twist_mode = 'MINIMUM' 
  cu.resolution_u = 2; cu.use_fill_caps = False
  for pts, rads in paths:
    sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
    for k, (p, r) in enumerate(zip(pts, rads)): sp.points[k].co = (p.x, p.y, p.z, 1); sp.points[k].radius = r
  ob = bpy.data.objects.new(name, cu); bpy.context.scene.collection.objects.link(ob)
  bpy.context.view_layer.objects.active = ob
  for o2 in bpy.context.scene.objects: o2.select_set(False)
  ob.select_set(True); bpy.ops.object.convert(target='MESH')
  ob = bpy.context.view_layer.objects.active; ob.name = name
  ob.data.materials.clear(); ob.data.materials.append(mat)
  for p_ in ob.data.polygons: p_.use_smooth = True
  return ob

def mat_hair(name, col=(0.0075, 0.0055, 0.0048)):
  m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes["Principled BSDF"]
  b.inputs["Roughness"].default_value = 0.55
  try: b.inputs["Specular IOR Level"].default_value = 0.25
  except Exception: pass
  tc = nt.nodes.new("ShaderNodeTexCoord"); nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 220; nz.inputs["Detail"].default_value = 4
  ramp = nt.nodes.new("ShaderNodeValToRGB"); ramp.color_ramp.elements[0].color = (col[0]*0.6, col[1]*0.6, col[2]*0.6, 1); ramp.color_ramp.elements[1].color = (col[0]*2.4, col[1]*2.0, col[2]*1.8, 1)
  nt.links.new(tc.outputs["Object"], nz.inputs["Vector"]); nt.links.new(nz.outputs["Fac"], ramp.inputs["Fac"]); nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
  m.use_backface_culling = False; return m

def hair(h, J, mat):
  random.seed(7)
  scalp = group_verts(h, "scalp")
  mw = h.matrix_world
  cap_keep = lambda c: True
  # cap: the scalp, pushed out, a little fuller on top
  keep = skin_verts(h) & scalp
  bm = bmesh.new(); bm.from_mesh(h.data); bm.verts.ensure_lookup_table()
  bmesh.ops.delete(bm, geom=[f for f in bm.faces if not all(v.index in keep for v in f.verts)], context='FACES')
  bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
  bm.transform(mw); bm.normal_update()
  top = J["joint-head-2"]
  for v in bm.verts:
    v.co = v.co + v.normal * (0.004 + 0.006 * max(0.0, (v.co.z - (top.z - 0.08)) / 0.08))
  for _ in range(6): bmesh.ops.smooth_vert(bm, verts=[v for v in bm.verts if not v.is_boundary], factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
  me = bpy.data.meshes.new("hair_cap"); bm.to_mesh(me)
  cap = bpy.data.objects.new("hair_cap", me); bpy.context.scene.collection.objects.link(cap); cap.data.materials.append(mat)
  for p_ in me.polygons: p_.use_smooth = True
  bvh = mathutils.bvhtree.BVHTree.FromBMesh(bm)
  edge = [v.co.copy() for v in bm.verts if v.is_boundary]
  bm.free()
  out = [cap]
  # the bun: high on the crown, slightly back; messy loops of hair wound round it
  bun = V((0.0, top.y + 0.022, top.z + 0.035)); R = 0.05
  bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=R * 0.78, location=bun)
  core = bpy.context.object; core.name = "hair_bun_core"; core.scale = (1.05, 1.0, 0.85); core.data.materials.append(mat)
  bpy.ops.object.shade_smooth(); out.append(core)
  locks = []
  for k in range(90):
    ax = V((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-0.4, 1))).normalized()
    u = ax.orthogonal().normalized(); w = ax.cross(u)
    r = R * random.uniform(0.72, 1.0); a0 = random.uniform(0, 6.28); span = random.uniform(3.5, 6.0)
    pts = []; rads = []
    for j in range(22):
      a = a0 + span * j / 21; rr = r * (1 + 0.12 * math.sin(3 * a + k))
      p = bun + (u * math.cos(a) + w * math.sin(a)) * rr + ax * random.uniform(-0.004, 0.004)
      if p.z < top.z - 0.005: p.z = top.z - 0.005 + (p.z - top.z + 0.005) * 0.3
      pts.append(p); rads.append(1.0 if 2 < j < 19 else 0.5)
    locks.append((pts, rads))
  # a few stray loops and ends sticking out of the bun (it's messy)
  for k in range(7):
    d = V((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(0, 1))).normalized()
    a = bun + d * R * 0.7; b = bun + d * R * random.uniform(1.1, 1.3) + V((0, 0, random.uniform(0, 0.01)))
    c = bun + d * R * random.uniform(1.1, 1.35) + d.orthogonal().normalized() * 0.02
    pts = [a.lerp(c, t) * (1 - t) + c.lerp(b, t) * t for t in [k2 / 9 for k2 in range(10)]]
    locks.append((pts, [1.0 - 0.8 * t for t in [k2 / 9 for k2 in range(10)]]))
  out.append(curve_obj("hair_bun", locks, 0.0085, mat))
  # combed-back strands: from points along the hairline up over the head to the base of the bun, lying on the cap
  hc = J["joint-head"]
  strands = []
  ring = resample(sorted(edge, key=lambda p: math.atan2(p.x - hc.x, -(p.y - hc.y))), 260)
  for e in ring + [random.choice(ring) for _ in range(120)]:
    e = e + V((random.uniform(-0.004, 0.004), random.uniform(-0.004, 0.004), random.uniform(-0.002, 0.004)))
    base = bun + (e - bun).normalized() * R * 0.75
    pts = []
    for j in range(14):
      t = j / 13
      p = e.lerp(base, t); d = (p - hc).normalized()
      hit = bvh.ray_cast(hc + d * 0.3, -d)
      if hit[0] is not None and t < 0.9: p = hit[0] + d * (0.0008 + 0.0025 * t + random.uniform(0, 0.0012))
      pts.append(p)
    strands.append((pts, [0.6] + [1.0] * 12 + [0.7]))
  out.append(curve_obj("hair_strands", strands, 0.0011, mat))
  # loose wavy tendrils framing the face (in front of the ears) and a couple at the nape
  ten = []
  for sx in (-1, 1):
    for k in range(6):
      st = V((sx * (0.056 + 0.004 * k), J["joint-l-eye"].y + 0.03 + 0.008 * k, J["joint-l-eye"].z + 0.05 - 0.004 * k))
      L = 0.11 + 0.02 * (k % 3) + 0.03 * (k // 3); pts = []; rads = []
      ph = random.uniform(0, 6.28)
      for j in range(22):
        t = j / 21
        pts.append(st + V((sx * (0.014 * t + 0.008 * math.sin(t * 11 + ph)), -0.012 * t + 0.007 * math.cos(t * 9 + ph), -L * t)))
        rads.append(1.0 - 0.8 * t)
      ten.append((pts, rads))
  for k in range(3):
    st = V((-0.03 + 0.03 * k, hc.y + 0.075, hc.z - 0.07)); pts = []; rads = []
    for j in range(12):
      t = j / 11; pts.append(st + V((0.008 * math.sin(t * 8 + k), 0.01 * t, -0.07 * t))); rads.append(1.0 - 0.7 * t)
    ten.append((pts, rads))
  out.append(curve_obj("hair_tendrils", ten, 0.0022, mat))
  return out


def sweep(name, paths, radius, mat, sides=6, closed_flags=None):
  """Solid tubes along point paths (frames that never twist or collapse like a bevelled curve can)."""
  bm = bmesh.new()
  for pi, pts in enumerate(paths):
    closed = closed_flags[pi] if closed_flags else False
    n = len(pts); rings = []
    prev_u = None
    for i in range(n):
      t = (pts[(i+1) % n] - pts[i-1]) if closed else (pts[min(i+1, n-1)] - pts[max(i-1, 0)])
      t.normalize()
      u = (prev_u - t * prev_u.dot(t)).normalized() if prev_u else t.orthogonal().normalized()
      prev_u = u; w = t.cross(u)
      rings.append([bm.verts.new(pts[i] + (u * math.cos(2*math.pi*k/sides) + w * math.sin(2*math.pi*k/sides)) * radius) for k in range(sides)])
    segs = n if closed else n - 1
    for i in range(segs):
      a, b = rings[i], rings[(i+1) % n]
      for k in range(sides): bm.faces.new((a[k], a[(k+1) % sides], b[(k+1) % sides], b[k]))
  me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
  o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); o.data.materials.append(mat)
  for p_ in me.polygons: p_.use_smooth = True
  return o

def glasses(J, frame_mat, lens_mat):
  """Black rectangular acetate frames, as in her photo."""
  out = []; eL, eR = J["joint-l-eye"], J["joint-r-eye"]; ipd = abs(eL.x - eR.x)
  cx = max(0.031, ipd / 2 + 0.003); y = min(eL.y, eR.y) - 0.03; z = eL.z - 0.009
  w, hgt, rc = 0.047, 0.031, 0.008
  rims = []
  for sx in (-1, 1):
    c = V((sx * cx, y, z)); pts = []
    for k in range(4):
      ang0 = [0, 90, 180, 270][k]; ccx = (w/2 - rc) * (1 if k in (0, 3) else -1); ccz = (hgt/2 - rc) * (1 if k in (0, 1) else -1)
      for j in range(5):
        a = math.radians(ang0 + 90 * j / 4)
        pts.append(c + V((ccx + rc * math.cos(a), 0.003 * (1 - abs(ccx) / (w/2)), ccz + rc * math.sin(a))))
    # gentle wrap round the face: outer edge set back
    pts = [p + V((0, 0.003 * max(0.0, (abs(p.x) - cx) / (w/2)), 0)) for p in pts]
    rims.append((pts, True))
    # lens
    bm = bmesh.new(); vs = [bm.verts.new(p + V((0, 0.0005, 0))) for p in pts]; bm.faces.new(vs)
    me = bpy.data.meshes.new("lens"); bm.to_mesh(me); bm.free(); lo = bpy.data.objects.new("lens", me)
    bpy.context.scene.collection.objects.link(lo); lo.data.materials.append(lens_mat); out.append(lo)
  # bridge
  bz = z + hgt * 0.18
  rims.append(([V((-cx + w/2 - 0.002, y, bz)), V((0, y - 0.004, bz + 0.004)), V((cx - w/2 + 0.002, y, bz))], False))
  # temples back to the ears, then down behind them
  for sx in (-1, 1):
    a = V((sx * (cx + w/2), y + 0.004, z + hgt/2 - 0.006))
    ear = V((sx * 0.072, J["joint-head"].y + 0.035, z + 0.004))
    rims.append(([a, a.lerp(ear, 0.5) + V((sx * 0.004, 0, 0)), ear, ear + V((0, 0.012, -0.018))], False))
  g = sweep("glasses", [r[0] for r in rims], 0.0026, frame_mat, sides=6, closed_flags=[r[1] for r in rims]); out.append(g)
  return out

def makeup(h, J):
  """Her makeup as vertex colour on the skin (the game reads it as COLOR_0): soft brown-nude lips, smoky lids, black nails."""
  me = h.data; mw = h.matrix_world
  attr = me.color_attributes.get("makeup") or me.color_attributes.new("makeup", 'FLOAT_COLOR', 'POINT')
  lips = group_verts(h, "lips") if "lips" in h.vertex_groups else set()
  nails = (group_verts(h, "fingernails") if "fingernails" in h.vertex_groups else set())
  eL, eR = J["joint-l-eye"], J["joint-r-eye"]
  for v in me.vertices:
    c = [1.0, 1.0, 1.0]; w = mw @ v.co
    if v.index in lips: c = [0.66, 0.44, 0.4]
    elif v.index in nails: c = [0.04, 0.04, 0.045]
    else:
      for e in (eL, eR):   # smoky shadow on the lid and outer corner
        d = V(((w.x - e.x) * 1.0, (w.y - e.y) * 0.6, (w.z - e.z - 0.004) * 1.6)).length
        if d < 0.03 and w.y < e.y + 0.02:
          f = (1 - d / 0.03) ** 1.2; c = [c[k] * (1 - 0.7 * f) for k in range(3)]
    attr.data[v.index].color = (c[0], c[1], c[2], 1.0)
  # multiply into the skin material
  for m in me.materials:
    if not m or not m.use_nodes: continue
    nt = m.node_tree; b = nt.nodes.get("Principled BSDF"); link = next((l for l in nt.links if l.to_socket == b.inputs["Base Color"]), None)
    if not link: continue
    ca = nt.nodes.new("ShaderNodeVertexColor"); ca.layer_name = "makeup"
    mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1.0
    src = link.from_socket; nt.links.remove(link)
    nt.links.new(src, mx.inputs[6]); nt.links.new(ca.outputs["Color"], mx.inputs[7]); nt.links.new(mx.outputs[2], b.inputs["Base Color"])

h, parts = body()
os.makedirs(OUT, exist_ok=True)
if STAGE in ("clothes", "full"):
  J = joints(h)
  _sk = skin_verts(h); _zs = [(h.matrix_world @ h.data.vertices[i].co).z for i in _sk]; H_FLAT = max(_zs) - min(_zs)
  point_feet(h, J, 38)
  for c in ("eyes_low-poly",): pass
  black = mat_fabric("shirt_black", (0.006, 0.006, 0.007), rough=0.7, sheen=0.08)
  parts += shirt(h, J, tuck=0.965, mat=black, btn_mat=mat_plain("button", (0.01, 0.01, 0.01), rough=0.15, coat=0.8))
  parts += skirt(h, J, top=1.005, hem=0.665, mat=mat_leather("leather"))
  parts += shoes(h, J, mat_plain("patent", (0.008, 0.008, 0.009), rough=0.06, coat=1.0))
  parts += hair(h, J, mat_hair("hair"))
  lens = mat_plain("lens", (0.85, 0.88, 0.9), rough=0.02); lb = lens.node_tree.nodes["Principled BSDF"]; lb.inputs["Alpha"].default_value = 0.12; lens.blend_method = 'BLEND'
  parts += glasses(J, mat_plain("frames", (0.004, 0.004, 0.004), rough=0.3, coat=0.25), lens)
  makeup(h, J)
  if STAGE == "clothes":
    bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "ara_clothes.blend")); print("SAVED clothes")

def flatten_for_gltf(parts, h):
  """glTF carries a texture or a flat colour, not Blender's procedural nodes: every procedural colour becomes its flat
  colour; the skin keeps its texture and the makeup rides along as the body's vertex colour (three.js multiplies it in)."""
  done = set()
  for o in parts:
    for m in o.data.materials:
      if not m or m.name in done or not m.use_nodes: continue
      done.add(m.name); nt = m.node_tree; b = nt.nodes.get("Principled BSDF")
      if not b: continue
      for sock, val in (("Sheen Weight", 0.0), ("Coat Weight", None)):   # glTF sheen comes out as a white glow in three.js
        if sock in b.inputs and val is not None: b.inputs[sock].default_value = val
      for sock in ("Normal",):
        for l in [l for l in nt.links if l.to_socket == b.inputs[sock]]: nt.links.remove(l)
      lk = next((l for l in nt.links if l.to_socket == b.inputs["Base Color"]), None)
      if not lk: continue
      img = next((n for n in nt.nodes if n.type == 'TEX_IMAGE'), None)
      if m.name == "skin" and img:
        nt.links.remove(lk); nt.links.new(img.outputs["Color"], b.inputs["Base Color"])
      elif lk.from_node.type == 'VALTORGB':
        c = lk.from_node.color_ramp.elements; b.inputs["Base Color"].default_value = tuple((c[0].color[k] + c[1].color[k]) / 2 for k in range(3)) + (1,)
        nt.links.remove(lk)
  if h.data.color_attributes.get("makeup"):
    h.data.color_attributes.active_color = h.data.color_attributes["makeup"]

def cull_hidden_skin(h, garments, max_ax=9.0, max_z=9.0):
  """Skin fully under her shirt and skirt is never seen; once she moves it only pokes through (under the arms). Remove it, keeping a
  one-ring margin at every garment edge so no gap ever opens."""
  vs, ps, off = [], [], 0
  for o in garments:
    for v in o.data.vertices: vs.append(o.matrix_world @ v.co)
    for p_ in o.data.polygons: ps.append(tuple(i + off for i in p_.vertices))
    off += len(o.data.vertices)
  bvh = mathutils.bvhtree.BVHTree.FromPolygons(vs, ps)
  bm = bmesh.new(); bm.from_mesh(h.data); bm.verts.ensure_lookup_table(); mw = h.matrix_world; n3 = mw.to_3x3()
  skin = skin_verts(h)
  cov = set()
  for v in bm.verts:
    if v.index not in skin: continue
    co = mw @ v.co
    if abs(co.x) > max_ax or co.z > max_z: continue          # never the forearms and hands (cuffs, wrists, fingers stay whole)
    nrm = (n3 @ v.normal).normalized()
    if bvh.ray_cast(co - nrm * 0.002, nrm, 0.035)[0] is not None and bvh.ray_cast(co - nrm * 0.002, -nrm, 0.01)[0] is None: cov.add(v.index)
  for _ in range(2):   # erode: a vertex stays covered only if all its neighbours are
    cov = {i for i in cov if all(e.other_vert(bm.verts[i]).index in cov for e in bm.verts[i].link_edges)}
  dead = [f for f in bm.faces if all(v.index in cov for v in f.verts)]
  bmesh.ops.delete(bm, geom=dead, context='FACES_ONLY'); print("CULLED skin faces", len(dead))
  bm.to_mesh(h.data); bm.free(); h.data.update()

def export_glb(arm, parts, path, lod):
  bpy.ops.object.select_all(action='DESELECT')
  for o in parts:
    if lod and o.type == 'MESH' and len(o.data.vertices) > 400 and not o.name.startswith("eyes"):
      G["act"](o); d = o.modifiers.new("dec", 'DECIMATE'); d.ratio = 0.3 if o.name.startswith("hair") else 0.4
      bpy.ops.object.modifier_move_to_index(modifier=d.name, index=0); bpy.ops.object.modifier_apply(modifier=d.name)
  arm.select_set(True)
  for o in parts: o.select_set(True)
  if lod:
    for img in bpy.data.images:
      if max(img.size) > 512: r = 512 / max(img.size); img.scale(int(img.size[0]*r), int(img.size[1]*r))
  bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_animations=False, export_skins=True,
                            export_apply=False, export_image_format='AUTO', export_image_quality=88, export_yup=True,
                            export_cameras=False, export_lights=False, export_vertex_color='ACTIVE')

if STAGE == "full":
  for o in parts:   # names the rig fixer understands (shoes follow the legs, lenses never sink the eyelids)
    if o.name.startswith(("platform_", "heel_")): o.name = "shoe_" + o.name
    if o.name.startswith("lens"): o.name = "glasses_" + o.name
  flatten_for_gltf(parts, h)
  _zs = [(h.matrix_world @ h.data.vertices[i].co).z for i in _sk]
  G["SPEC"]["height"] = (max(_zs) - min(_zs)) / H_FLAT * G["SPEC"].get("height", 1.0)
  cull_hidden_skin(h, [o for o in parts if o.name.startswith(("shirt", "skirt", "placket"))], max_ax=J["joint-l-elbow"].x, max_z=J["joint-neck"].z - 0.04)
  arm = G["fit_and_skin"](h, parts)
  if "--blend" in ARGS:
    bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "ara_rigged.blend"))
  export_glb(arm, parts, os.path.join(OUT, "ara_raw.glb"), False); print("EXPORTED", os.path.getsize(os.path.join(OUT, "ara_raw.glb")))
  export_glb(arm, parts, os.path.join(OUT, "ara_lod_raw.glb"), True); print("EXPORTED LOD", os.path.getsize(os.path.join(OUT, "ara_lod_raw.glb")))
if STAGE == "body":
  bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "ara_body.blend")); print("SAVED body")
