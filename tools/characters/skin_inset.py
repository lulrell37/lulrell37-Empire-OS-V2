# Blender side of fix_rig.py's step 3, SKIN UNDER CLOTHES (also used by retaper.py): where a garment covers the body, sink the body
# so bent knees / hips / elbows never poke skin through it. The amount per vertex is inset_taper.py's: the full 8 mm in a garment's
# middle, fading (smoothstep) to 0 near the garment's OPEN EDGE (waistband, cuff, collar, hem). A flat 8 mm stopped dead at the
# edge and the skin triangle crossing it dived into the garment: a notch cut into the body right at the edge (worker #475).
import os, sys, bmesh
from mathutils import kdtree, Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from inset_taper import inset_amount, border_cap, INSET

SKIP = ('hair', 'eye', 'glass', 'optical', 'brow', 'lash')
SMOOTH_PASSES = 3
# Skirts / dresses / long coats: fix_rig.py step 2b smooths their leg weights on purpose, so their hems do NOT follow the thighs
# (a seated thigh rides up into the hem). Skin under them keeps the full flat inset, hem included (worker #475: easing it let a
# seated A.R.A.'s thigh push through her mini's hem). Same list as step 2b; test-character-inset.js fails if they drift.
DRAPED = ('skirt', 'dress', 'gown', 'robe', 'coat', 'cardigan')
LEG_GROUPS = ('thigh', 'calf')       # a draped garment keeps the full inset only over the legs (its hem swings over the thighs)
REACH = 0.08      # a garment counts as covering a vertex when it lies within this far out along the vertex's normal...
BEHIND = 0.006    # ...looking from this far INSIDE the skin, so a spot where the skin already pokes through the cloth counts too
                  # (before, the ray started 2 mm outside and missed it, leaving an unsunk vertex beside sunk ones: another step)

def garments(objs, body):
    return [o for o in objs if o.type == 'MESH' and o is not body and not any(k in o.name.lower() for k in SKIP)]

def open_edge_points(objs, step=0.002):
    """World-space points every `step` m along every garment's open edges. Vertices at the same spot are welded first, so the
    UV / normal seams the glTF import splits apart are not mistaken for edges."""
    pts = []
    for o in objs:
        bm = bmesh.new(); bm.from_mesh(o.data)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        for e in bm.edges:
            if len(e.link_faces) != 1: continue
            a, b = o.matrix_world @ e.verts[0].co, o.matrix_world @ e.verts[1].co
            n = max(1, int((b - a).length / step))
            pts.extend(a.lerp(b, i / n) for i in range(n + 1))
        bm.free()
    return pts

def border_dip(edges, covered, amt, border, skip=None):
    """How deep the skin is where it goes under a garment (the notch you can see): along each edge from covered to bare skin,
    the sink at the point where the cover really ends. The flat 8 mm inset gave up to 8 mm there."""
    w = 0.0
    for a_, b_ in edges:
        if covered[a_] == covered[b_]: continue
        v, u = (a_, b_) if covered[a_] else (b_, a_)
        if skip and skip[v]: continue
        w = max(w, amt[v] * (1 - border.get((v, u), 0.5)))
    return w

def edge_distance(kd, co, n, k=64):
    """How far along the skin a vertex is from the nearest garment open edge: the edge's offset measured in the skin's own plane,
    so a cuff or hem that stands a few cm off the skin (a loose sleeve) still reads as right there. Only edge points in front of
    the skin (outward, within REACH) count; none of those -> plain straight-line distance to the nearest one."""
    if kd is None: return None
    best = None
    for p, _, _ in kd.find_n(co, k):
        off = p - co; r = off.dot(n)
        if r < -BEHIND or r > REACH: continue
        t = (off - n * r).length
        if best is None or t < best: best = t
    return best if best is not None else kd.find(co)[2]

def weld(me, mw):
    """One record per spot on the body: the glTF import splits vertices at UV seams, and Blender gives each copy a normal from its
    own side only, so moved one by one the copies came apart (the old inset opened 18 seam spots on Resident 2). Returns rep[i]
    (the spot of vertex i), each spot's world position and its normal over all the faces around it."""
    rep = [0] * len(me.vertices); key = {}; world = []
    for v in me.vertices:
        c = mw @ v.co; k = (round(c.x, 5), round(c.y, 5), round(c.z, 5))
        if k not in key: key[k] = len(world); world.append(c)
        rep[v.index] = key[k]
    m3 = mw.to_3x3(); acc = [Vector() for _ in world]
    for p in me.polygons:
        n = (m3 @ p.normal) * p.area
        for i in p.vertices: acc[rep[i]] += n
    nrm = []
    for i, n in enumerate(acc):
        nrm.append(n.normalized() if n.length > 1e-12 else Vector((0, 0, 1)))
    edges = {}
    for e in me.edges:
        a_, b_ = rep[e.vertices[0]], rep[e.vertices[1]]
        if a_ != b_: edges[(min(a_, b_), max(a_, b_))] = (world[a_] - world[b_]).length
    return rep, world, nrm, edges

def leg_weight(body, rep, S):
    """Per welded spot: its skin weight on the thigh / calf bones (0..1; the largest over the spot's seam copies)."""
    leg = {g.index for g in body.vertex_groups if any(k in g.name.lower() for k in LEG_GROUPS)}
    if not leg: return [1.0] * S                     # a rig with other bone names: treat it all as leg (the old flat 8 mm under drapes)
    out = [0.0] * S
    for v in body.data.vertices:
        w = sum(g.weight for g in v.groups if g.group in leg)
        if w > out[rep[v.index]]: out[rep[v.index]] = w
    return out

def sink_skin(body, cl):
    """Sinks `body` under the garments `cl` in place. Returns a stats dict (the proof line fix_rig prints)."""
    vs, ps, off, draped = [], [], 0, []
    for o in cl:
        d = any(k in o.name.lower() for k in DRAPED)
        for v in o.data.vertices: vs.append(o.matrix_world @ v.co)
        for p in o.data.polygons: ps.append(tuple(i + off for i in p.vertices)); draped.append(d)
        off += len(o.data.vertices)
    if not ps: return {"inset": 0, "full": 0, "edge_points": 0, "covered": 0}
    bvh = BVHTree.FromPolygons(vs, ps)
    me = body.data; mw = body.matrix_world; mi = mw.inverted()
    edge_pts = open_edge_points(cl)
    kd = None
    if edge_pts:
        kd = kdtree.KDTree(len(edge_pts))
        for i, p in enumerate(edge_pts): kd.insert(p, i)
        kd.balance()
    rep, world, nrms, edges = weld(me, mw)
    S = len(world)
    elen = [0.0] * S                                 # longest body edge at each spot (world metres)
    for (a_, b_), L in edges.items():
        elen[a_] = max(elen[a_], L); elen[b_] = max(elen[b_], L)
    hits = [bvh.ray_cast(world[i] - nrms[i] * BEHIND, nrms[i], REACH + BEHIND) for i in range(S)]
    covered = [h[0] is not None for h in hits]
    legw = leg_weight(body, rep, S)
    under_draped = [h[0] is not None and draped[h[2]] and legw[i] >= 0.5 for i, h in enumerate(hits)]
    def hit(p, n): return bvh.ray_cast(p - n * BEHIND, n, REACH + BEHIND)[0] is not None
    adj = [[] for _ in range(S)]
    for (a_, b_) in edges: adj[a_].append(b_); adj[b_].append(a_)
    border = {}      # (covered spot, bare neighbour) -> fraction of the way along that edge where the garment's cover ends
    for (a_, b_), L in edges.items():
        if covered[a_] == covered[b_]: continue
        v, u = (a_, b_) if covered[a_] else (b_, a_)
        k = max(2, min(16, int(L / 0.002))); t = 1.0       # rays along the edge, every ~2 mm
        for j in range(1, k + 1):
            if not hit(world[v].lerp(world[u], j / k), nrms[v].lerp(nrms[u], j / k).normalized()): t = j / k - 0.5 / k; break
        border[(v, u)] = t
    dist = [edge_distance(kd, world[i], nrms[i]) if covered[i] else None for i in range(S)]
    # spots right beside bare skin: capped so the visible dip stays under DIP_MAX (border_cap); every other covered spot: the full
    # inset, fading only near a garment's open edge (a loose cuff you can look into).
    first = [covered[i] and any(not covered[j] for j in adj[i]) for i in range(S)]
    amt, flat = [], []
    for i in range(S):
        flat.append(INSET if covered[i] else 0.0)
        if not covered[i]: amt.append(0.0); continue
        if under_draped[i]: amt.append(INSET); continue
        a = inset_amount(True, dist[i])
        if first[i]:
            a = min(border_cap(border.get((i, j), 0.5)) for j in adj[i] if not covered[j])
        amt.append(a)
    # a few passes that only ever LOWER a spot toward its covered neighbours' average: smooths where two spots' open-edge fades
    # disagree (a tiny-edge toe next to a long-edge foot top). Spots beside bare skin keep their cap; nothing sinks deeper.
    for _ in range(SMOOTH_PASSES):
        nxt = list(amt)
        for i in range(S):
            if not covered[i] or first[i] or under_draped[i]: continue
            nb = [amt[j] for j in adj[i] if covered[j]]
            if nb: nxt[i] = min(amt[i], (amt[i] + sum(nb)) / (1 + len(nb)))
        amt = nxt
    for v in me.vertices:
        r = rep[v.index]
        if amt[r] > 0: v.co = mi @ (world[r] - nrms[r] * amt[r])
    me.update()
    if os.environ.get("SKIN_INSET_DEBUG"):
        W = sorted(((amt[v] * (1 - t), v, t) for (v, u), t in border.items()), reverse=True)[:int(os.environ["SKIN_INSET_DEBUG"])]
        for w, v, t in W: print("BORDER DIP %.2f mm at %s (sink %.2f mm, cover ends %.2f along)" % (w * 1000, [round(c, 3) for c in world[v]], amt[v] * 1000, t))
    return {"inset": sum(1 for x in amt if x > 0), "full": sum(1 for x in amt if x >= INSET - 1e-9), "edge_points": len(edge_pts),
            "covered": sum(covered), "border_mm": border_dip(edges, covered, amt, border, under_draped) * 1000,
            "flat_border_mm": border_dip(edges, covered, flat, border, under_draped) * 1000,
            "skirt_hem": sum(1 for i in range(S) if first[i] and under_draped[i]),
            "beside_bare": sum(first), "beside_bare_mm": sum(amt[i] for i in range(S) if first[i]) / max(1, sum(first)) * 1000}

def report(s):
    return ("INSET %d spots (of %d covered), full %d, open-edge points %d; skin depth where it goes under a garment %.2f mm (flat 8 mm "
            "inset: %.2f); %d spots beside bare skin sunk %.2f mm on average; %d under a skirt / dress hem kept at 8 mm") % (
        s["inset"], s.get("covered", 0), s["full"], s["edge_points"], s.get("border_mm", 0), s.get("flat_border_mm", 0),
        s.get("beside_bare", 0), s.get("beside_bare_mm", 0), s.get("skirt_hem", 0))
