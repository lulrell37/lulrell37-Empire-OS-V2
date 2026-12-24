"""The family in their suits (owner, 2026-12-24: "let me see picture of the batfamily in their suits too. they should be able to change in and out"). The same
person as in the manor (their recipe in characters.json, `suitOf`), in the cloth that goes under the plates harness.js hangs: grown off their own body from the
neck to the wrists and the soles, smoothed, in the two colours they already wore. Run by build_character.py once the body is fitted and bound to the bones."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'interiors'))
import bpy, bmesh, common as C
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree


def boot(b, src, P, knee, ank, isb):
    """one boot round one leg: hulls of slices of the leg and foot, run together, smoothed and thickened; it bends with the leg's own weights"""
    lo = min(p.z for p in P); foot = [p for p in P if p.z < ank + .03]; y0, y1 = min(p.y for p in foot), max(p.y for p in foot)
    q = bmesh.new()
    def hull(pts):
        if len(pts) < 6: return
        g = bmesh.new(); [g.verts.new(p) for p in pts]; bmesh.ops.convex_hull(g, input=g.verts); bmesh.ops.delete(g, geom=[v for v in g.verts if not v.link_faces], context='VERTS')
        m = bpy.data.meshes.new('hull'); g.to_mesh(m); g.free(); q.from_mesh(m); bpy.data.meshes.remove(m)
    z = ank - .02
    while z < knee: hull([p for p in P if z - .012 < p.z < min(z + .042, knee)]); z += .03
    n = 7; w = (y1 - y0) / n
    for k in range(n): hull([p for p in foot if y0 + (k - .45) * w <= p.y <= y0 + (k + 1.45) * w])
    m = bpy.data.meshes.new('boot'); q.to_mesh(m); q.free(); o = bpy.data.objects.new('boot', m); bpy.context.scene.collection.objects.link(o)
    d = o.modifiers.new('r', 'REMESH'); d.mode = 'VOXEL'; d.voxel_size = .0055; d = o.modifiers.new('s', 'SMOOTH'); d.factor = .5; d.iterations = 14; o = C.apply_mods(o)
    me = o.data; me.update(); N = [v.normal.copy() for v in me.vertices]; sole = lo - .012
    for v, nn in zip(me.vertices, N): v.co += nn * (.011 if v.co.z > ank + .03 else .010); v.co.z = max(v.co.z, sole) if v.co.z > lo + .004 else sole
    for v in me.vertices:                                      # the welt: a sole a little wider than the foot
        if v.co.z < lo + .010: v.co += V((v.normal.x, v.normal.y, 0)) * .0035
        if knee - .03 < v.co.z: v.co += V((v.normal.x, v.normal.y, 0)) * .003
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, 3200 / max(1, sum(len(p.vertices) - 2 for p in me.polygons))); o = C.apply_mods(o)
    T = KDTree(len(src)); [T.insert(p, k) for k, (p, _) in enumerate(src)]; T.balance(); L = b.verts.layers.deform.active; V2 = []
    for v in o.data.vertices:
        nv = b.verts.new(v.co); W = {}; near = T.find_n(v.co, 6); t = sum(1 / (x[2] + .002) for x in near)
        for _, k, dist in near:
            for gi, wt in src[k][1].items(): W[gi] = W.get(gi, 0) + wt / (dist + .002) / t
        for gi, wt in W.items(): nv[L][gi] = wt
        V2.append(nv)
    for p in o.data.polygons: b.faces.new([V2[k] for k in p.vertices])[isb] = 1
    bpy.data.objects.remove(o)


def wear(h, arm, s, cid):
    B = {b.name: arm.matrix_world @ b.head_local for b in arm.data.bones}; neck, wx, waist = B['neck_01'], abs(B['hand_l'].x), B['spine_01'].z - .01
    # the collar's plane: higher at the nape than under the chin
    top = lambda p: p.z < neck.z + .035 + (p.y - neck.y) * .35 or abs(p.x) > .17
    o = h.copy(); o.data = h.data.copy(); o.name = o.data.name = 'clothes_suit'; bpy.context.scene.collection.objects.link(o)
    b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=2e-5)
    bmesh.ops.delete(b, geom=[f for f in b.faces if not top(f.calc_center_median()) or abs(f.calc_center_median().x) > wx + .02], context='FACES')
    bmesh.ops.recalc_face_normals(b, faces=b.faces); T = BVHTree.FromBMesh(b); loose = s.get('loose', 0)
    free = [v for v in b.verts if not v.is_boundary]; foot = [v for v in free if v.co.z < B['foot_l'].z + .01]; trunk = [v for v in free if abs(v.co.x) < .2 and v.co.z > waist - .2]
    for _ in range(4 + loose): bmesh.ops.smooth_vert(b, verts=free, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    for _ in range(14): bmesh.ops.smooth_vert(b, verts=trunk, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    for _ in range(40): bmesh.ops.smooth_vert(b, verts=foot, factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    # cloth lies on him, never in him; below the knee it is a boot: thicker, a turned top, a sole
    knee = B['calf_l'].z - .055; ank = B['foot_l'].z; ground = min(v.co.z for v in b.verts)
    legs = [f for f in b.faces if abs(f.calc_center_median().x) < .4]
    bmesh.ops.bisect_plane(b, geom=list({v for f in legs for v in f.verts}) + list({e for f in legs for e in f.edges}) + legs, dist=1e-5, plane_co=(0, 0, knee), plane_no=(0, 0, 1))
    bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], dist=1e-5, plane_co=(0, 0, waist), plane_no=(0, 0, 1))
    def gapat(z):
        if z > knee + .001: return .0035 + loose * .0005
        if z > knee - .022: return .0125
        return .0085 if z > ground + .03 else .013
    src = [(v.co.copy(), dict(v[b.verts.layers.deform.active])) for v in b.verts if v.co.z < knee + .02 and abs(v.co.x) < .4]
    pts = [e.verts[0].co.lerp(e.verts[1].co, k / n) for e in b.edges if min(v.co.z for v in e.verts) < knee + .02 and abs(e.verts[0].co.x) < .4 for n in [max(1, int(e.calc_length() / .008))] for k in range(n + 1)]
    for v in b.verts:
        gap = gapat(v.co.z)
        c, n, _, _ = T.find_nearest(v.co)
        if c is None: continue
        d = (v.co - c).dot(n)
        if d < gap: v.co += n * (gap - d)
    # the trousers go down into the boots; the boots are shapes of their own (one toe, not five)
    bmesh.ops.delete(b, geom=[f for f in b.faces if f.calc_center_median().z < knee - .04 and abs(f.calc_center_median().x) < .4], context='FACES')
    isb = b.faces.layers.int.new('isboot'); [boot(b, [q for q in src if q[0].x * e > 0], [p for p in pts if p.x * e > 0], knee, ank, isb) for e in (1, -1)]
    b.normal_update(); b.faces.index_update(); b.to_mesh(o.data); b.free(); me = o.data; me.materials.clear()
    for k, r in (('top', .62), ('low', .66)): me.materials.append(C.pbr(cid + '_' + k, asset='Fabric030', size=512, tint=tuple(s[k]), mix=.96, rough=s.get('rough', r), normal=.7))
    me.materials.append(C.pbr(cid + '_boot', asset='Leather026', size=512, tint=tuple(s['boot']), mix=.95, rough=.5, normal=.8))
    boots = [d.value for d in me.attributes['isboot'].data]; me.attributes.remove(me.attributes['isboot'])
    for f in me.polygons: f.material_index = 2 if boots[f.index] else 1 if f.center.z < waist and abs(f.center.x) < .4 else 0; f.use_smooth = True
    C.uv_box(o, .22)
    # no skin under it
    b = bmesh.new(); b.from_mesh(h.data); bmesh.ops.delete(b, geom=[f for f in b.faces if all((v.co.z < neck.z + .012 + (v.co.y - neck.y) * .35 or abs(v.co.x) > .17) and abs(v.co.x) < wx + .008 for v in f.verts)], context='FACES'); b.to_mesh(h.data); b.free()
    print('[%s] suit %d tris' % (cid, sum(len(p.vertices) - 2 for p in me.polygons))); return o
