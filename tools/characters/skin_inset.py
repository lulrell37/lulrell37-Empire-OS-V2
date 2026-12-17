# Blender side of fix_rig.py's step 3, SKIN UNDER CLOTHES (also used by retaper.py): where a garment covers the body, sink the body
# so bent knees / hips / elbows never poke skin through it. The amount per vertex is inset_taper.py's: the full 8 mm in a garment's
# middle, fading (smoothstep) to 0 near the garment's OPEN EDGE (waistband, cuff, collar, hem). A flat 8 mm stopped dead at the
# edge and the skin triangle crossing it dived into the garment: a notch cut into the body right at the edge (worker #475).
import os, sys, bmesh
from mathutils import kdtree, Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from inset_taper import inset_amount, INSET, MARGIN_MAX

SKIP = ('hair', 'eye', 'glass', 'optical', 'brow', 'lash')
SMOOTH_PASSES = 3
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

def border_dip(edges, covered, amt, border):
    """How deep the skin is where it goes under a garment (the notch you can see): along each edge from covered to bare skin,
    the sink at the point where the cover really ends. The flat 8 mm inset gave up to 8 mm there."""
    w = 0.0
    for a_, b_ in edges:
        if covered[a_] == covered[b_]: continue
        v, u = (a_, b_) if covered[a_] else (b_, a_)
        w = max(w, amt[v] * (1 - border.get((v, u), 0.5)))
    return w

def steepest(edges, amt):
    """Steepest slope of the sink between neighbouring spots, in mm of sink per cm along the skin (flat 8 mm on a fine part of
    the mesh: over 10)."""
    return max((abs(amt[a_] - amt[b_]) / max(L, 1e-4) for (a_, b_), L in edges.items()), default=0.0) * 10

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

def ring_distance(n, edges, covered, limit, seed=None):
    """Distance along the body's own edges from the border of each covered patch: 0 on a covered spot that touches uncovered
    skin (half its edge to that skin), growing inward (None past `limit`, or with no uncovered skin around). With this the sink also fades out wherever a
    covered patch meets bare skin without a garment edge right there (a hat brim or loose cuff standing off the skin)."""
    import heapq
    adj = [[] for _ in range(n)]
    for (a_, b_), L in edges.items(): adj[a_].append((b_, L)); adj[b_].append((a_, L))
    dist = [None] * n; heap = []
    for v in range(n):               # the border sits somewhere along the edge to bare skin: count from its middle
        if not covered[v]: continue
        bare = [(seed(v, u, L) if seed else L / 2) for u, L in adj[v] if not covered[u]]
        if bare: dist[v] = min(bare); heap.append((dist[v], v))
    heapq.heapify(heap)
    while heap:
        d, v = heapq.heappop(heap)
        if d > dist[v]: continue
        for u, L in adj[v]:
            nd = d + L
            if covered[u] and nd <= limit and (dist[u] is None or nd < dist[u]): dist[u] = nd; heapq.heappush(heap, (nd, u))
    return dist

def sink_skin(body, cl):
    """Sinks `body` under the garments `cl` in place. Returns a stats dict (the proof line fix_rig prints)."""
    vs, ps, off = [], [], 0
    for o in cl:
        for v in o.data.vertices: vs.append(o.matrix_world @ v.co)
        for p in o.data.polygons: ps.append(tuple(i + off for i in p.vertices))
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
    covered = [bvh.ray_cast(world[i] - nrms[i] * BEHIND, nrms[i], REACH + BEHIND)[0] is not None for i in range(S)]
    def hit(p, n): return bvh.ray_cast(p - n * BEHIND, n, REACH + BEHIND)[0] is not None
    border = {}
    def seed(v, u, L):
        """How far from covered spot v, toward bare spot u, the garment's cover really ends (rays along the edge, every ~2 mm)."""
        k = max(2, min(16, int(L / 0.002)))
        for j in range(1, k + 1):
            t = j / k
            if not hit(world[v].lerp(world[u], t), nrms[v].lerp(nrms[u], t).normalized()):
                border[(v, u)] = t - 0.5 / k; return (t - 0.5 / k) * L
        border[(v, u)] = 1.0; return L
    ring = ring_distance(S, edges, covered, MARGIN_MAX, seed)
    dist = [edge_distance(kd, world[i], nrms[i]) for i in range(S)]
    amt, flat = [], []
    for i in range(S):
        near = [x for x in (dist[i], ring[i]) if x is not None]
        amt.append(inset_amount(covered[i], min(near) if near else None, elen[i])); flat.append(INSET if covered[i] else 0.0)
    # a few passes that only ever LOWER a spot toward its neighbours' average (bare skin counts as 0): smooths where two spots'
    # fades disagree (a tiny-edge toe next to a long-edge foot top), never sinks anything deeper
    adj = [[] for _ in range(S)]
    for (a_, b_) in edges: adj[a_].append(b_); adj[b_].append(a_)
    for _ in range(SMOOTH_PASSES):
        amt = [min(amt[i], (amt[i] + sum(amt[j] for j in adj[i])) / (1 + len(adj[i]))) if covered[i] and adj[i] else amt[i]
               for i in range(S)]
    for v in me.vertices:
        r = rep[v.index]
        if amt[r] > 0: v.co = mi @ (world[r] - nrms[r] * amt[r])
    me.update()
    if os.environ.get("SKIN_INSET_DEBUG"):
        W = sorted(((amt[a_] * (1 - border.get((a_, b_), .5)) if covered[a_] else amt[b_] * (1 - border.get((b_, a_), .5)), a_ if covered[a_] else b_) for a_, b_ in edges if covered[a_] != covered[b_]), reverse=True)
        for w, a_ in W[:int(os.environ["SKIN_INSET_DEBUG"])]:
            pass
        for a_, b_ in sorted(edges, key=lambda e: -abs(amt[e[0]] - amt[e[1]]) / edges[e])[:int(os.environ["SKIN_INSET_DEBUG"])]:
            print("STEEP %.1f mm/cm at %s: %.2f mm (dist %s ring %s) | %.2f mm (dist %s ring %s) edge %.4f" % (abs(amt[a_]-amt[b_])/edges[(a_,b_)]*10, [round(c,3) for c in world[a_]], amt[a_]*1000, dist[a_] and round(dist[a_],4), ring[a_] and round(ring[a_],4), amt[b_]*1000, dist[b_] and round(dist[b_],4), ring[b_] and round(ring[b_],4), edges[(a_,b_)]))
        for w, a_ in W[:int(os.environ["SKIN_INSET_DEBUG"])]:
            print("BESIDE BARE %.2f mm at %s (edge dist %s, ring %s, longest edge %.3f)" % (w * 1000, [round(c, 3) for c in world[a_]], dist[a_], ring[a_], elen[a_]))
    return {"inset": sum(1 for x in amt if x > 0), "full": sum(1 for x in amt if x >= INSET - 1e-9), "edge_points": len(edge_pts),
            "covered": sum(covered), "border_mm": border_dip(edges, covered, amt, border) * 1000,
            "flat_border_mm": border_dip(edges, covered, flat, border) * 1000,
            "steepest": steepest(edges, amt), "flat_steepest": steepest(edges, flat)}

def report(s):
    return ("INSET %d spots (of %d covered), full %d, open-edge points %d; skin depth where it goes under a garment %.2f mm (flat 8 mm "
            "inset: %.2f); steepest slope %.2f mm/cm (flat: %.2f)") % (
        s["inset"], s.get("covered", 0), s["full"], s["edge_points"], s.get("border_mm", 0), s.get("flat_border_mm", 0),
        s.get("steepest", 0), s.get("flat_steepest", 0))
