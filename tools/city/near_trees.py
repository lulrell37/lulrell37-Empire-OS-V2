"""The trees he can walk up to (owner, 2026-12-25: "lets go all out all entire game"). Every tree in the city was a flat card turned to the camera,
which only holds up from across the street. These are whole trees: a flared trunk, limbs that fork six times, twigs and scanned leaves.
src/trees.js draws them within TREE_R metres and the card (baked from the same model by bake-trees.mjs) beyond, one fading into the other.
    .tools/blender.sh -b -t 2 --python tools/city/near_trees.py -- [street_gum street_fig palm_coconut palm_coconut_b palm_royal | look]
writes assets/models/fronts/nt_<name>.glb and, for the leafy ones, scratch/office-look3/assets/city/ph/<name>/<name>.gltf for the card."""
import bpy, os, sys, math, random
import numpy as np
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'interiors'))
import rstreet as RS
C = RS.C
TAU = math.tau
PH = os.path.join(C.ROOT if hasattr(C, 'ROOT') else RS.F.ROOT, 'scratch', 'office-look3', 'assets', 'city', 'ph')


class Leaves(RS.Leafage):
    def leaf(s, p, d, up, l, r, n0):
        """four triangles: folded on the midrib, tip hanging a little. n0 = the way out of the crown, which it is shaded by (a crown lit as one mass)"""
        d = d.normalized()
        sd = d.cross(up)
        if sd.length < 1e-3:
            sd = d.cross(Vector((1, 0, 0)))
        sd.normalize()
        n = sd.cross(d)
        a, b, c, e = RS.LEAVES[r.randrange(8)]
        w = l * (c - a) / (e - b) * .62
        k = len(s.v)
        for t, dr in ((0, 0), (1, -.16)):
            q = p + d * l * t + n * l * dr
            s.v += [q - sd * w + n * w * .28, q, q + sd * w + n * w * .28]
            s.u += [(a, b + (e - b) * t), ((a + c) / 2, b + (e - b) * t), (c, b + (e - b) * t)]
        s.f += [(k, k + 1, k + 4, k + 3), (k + 1, k + 2, k + 5, k + 4)]
        m = (n * (1 if n.dot(n0) >= 0 else -1) * .45 + n0 * .75).normalized()
        s.nn += [m] * 6


def tree(seed, trunk, girth, limbs, spread, reach, depth, count, leaf, squash):
    M, P, r = RS.F.Lazy(), [], random.Random(seed)
    L = Leaves()
    L.nn = []
    tips = []
    # the trunk: oval, a little crooked, flaring into roots
    rg, q = [], Vector((0, 0, 0))
    for i in range(15):
        t = i / 14
        q = Vector((.05 * math.sin(t * 3 + seed) * trunk / 2.4, .06 * math.sin(t * 2.2) * trunk / 2.4, t * trunk))
        g = girth * (1 - .30 * t)
        ring = []
        for k in range(26):
            a = TAU * k / 26
            root = math.exp(-t * trunk * 5.5) * (.55 + .75 * max(0, math.cos(a * 5 + seed)) ** 2)
            rr = g * (1 + root + .045 * math.sin(a * 3 + t * 4) + .025 * math.sin(a * 7 - t * 9))
            ring.append((q.x + rr * math.cos(a), q.y + rr * math.sin(a), q.z - .05 * (i == 0)))
        rg.append(ring)
    P.append(C.loft('trunk', rg, M['bark'], uv=1.1))
    top = q

    def grow(p, d, l, th, dep):
        pts, q = [p], p
        for i in range(3):
            d = (d + Vector((r.gauss(0, .12), r.gauss(0, .12), r.gauss(.05, .06)))).normalized()
            q = q + d * l / 3
            pts.append(q)
        if th > .02:
            P.append(C.tube('br', [tuple(x) for x in pts], th, M['bark'], res=2, bevel_res=2 if th > .06 else 1 if th > .02 else 0, taper=[1, .66]))
        if dep <= 1:
            tips.extend([(pts[k], (pts[k] - pts[k - 1]).normalized()) for k in (1, 2, 3)])
        if dep == 0:
            return
        for k in range(3):
            a = TAU * (k + r.random() * .6) / 3
            s = d.orthogonal().normalized()
            t = d.cross(s)
            e = (d * .8 + (s * math.cos(a) + t * math.sin(a)) * (r.uniform(.1, .24) if k == 1 else r.uniform(.5, .95)))
            e.z *= squash
            grow(pts[-1] if k else pts[2], e.normalized(), l * r.uniform(.66, .82), th * .60, dep - 1)
    for k in range(limbs):
        a = TAU * (k + r.random() * .18) / limbs
        grow(top - Vector((0, 0, .1 + .22 * r.random())), Vector((spread * math.cos(a), spread * math.sin(a), 1)).normalized(), reach * r.uniform(.85, 1.1), girth * .56, depth)
    # a leader up the middle, so the crown closes over the trunk
    grow(top - Vector((0, 0, .12)), Vector((.08, -.05, 1)).normalized(), reach * 1.12, girth * .60, depth)
    pts = np.array([tuple(p) for p, _ in tips])
    # as many leaves in every part of the crown: twigs that crowd one corner don't take them all
    cell = {}
    for i, q in enumerate(pts):
        cell.setdefault(tuple(np.floor(q / .62).astype(int)), []).append(i)
    cells = [c for c in cell.values()]
    ctr = Vector(pts.mean(0)) - Vector((0, 0, .8))
    for i in range(count):
        c = cells[r.randrange(len(cells))]
        p, d = tips[c[r.randrange(len(c))]]
        out = Vector((r.gauss(0, 1), r.gauss(0, 1), r.gauss(.12, .7))).normalized()
        q = p + Vector((r.gauss(0, .17), r.gauss(0, .17), r.gauss(0, .14)))
        L.leaf(q, d * .5 + out, Vector((r.gauss(0, .3), r.gauss(0, .3), 1)).normalized(), leaf * r.uniform(.7, 1.25), r, (q - ctr).normalized())
    P = RS.K.bake(P)
    o = L.build(M['leaves'])
    o.data.normals_split_custom_set_from_vertices([tuple(n) for n in L.nn])
    return P + [o]


TREES = {  # a tall open gum and a broad fig: the two that line the streets
    'street_gum': lambda: tree(23, 2.5, .17, 5, .50, 1.40, 4, 7200, .33, 1.0),
    'street_fig': lambda: tree(11, 2.1, .23, 5, .95, 1.55, 4, 7800, .32, .72)}


def palm(name):
    """tools/city/palms.py's own palm, its trunk in real bark"""
    bpy.ops.import_scene.gltf(filepath=os.path.join(PH, name, name + '.gltf'))
    obs = [o for o in bpy.data.objects if o.type == 'MESH']
    bark = C.pbr('nt_palmbark', asset='Bark012', tint=(.42, .38, .33) if 'royal' in name else (.33, .27, .21), mix=.72, rough=.95, normal=1.3)
    for o in obs:
        o.data.transform(o.matrix_world)
        o.matrix_world = Matrix()
        if 'trunk' in o.data.materials[0].name:
            o.data.materials[0] = bark
            C.uv_box(o, .9)
            for a in list(o.data.color_attributes):
                o.data.color_attributes.remove(a)
    return obs


def main():
    a = C.args()
    want = [n for n in a if n != 'look'] or [*TREES, 'palm_coconut', 'palm_coconut_b', 'palm_royal']
    for nm in want:
        C.reset(); C.MATS.clear(); random.seed(nm)
        obs = TREES[nm]() if nm in TREES else palm(nm)
        if 'look' in a:
            o = C.join(obs, nm)
            print('TRIS', nm, C.tri_count(o), 'size', [round(x, 2) for x in o.dimensions])
            RS.shoot(o, 'nt_' + nm, [((7, -13, 1.7), (0, 0, 4), 28), ((1.6, -3.0, 1.6), (0, 0, 2.6), 28)])
            continue
        if nm in TREES:
            d = os.path.join(PH, nm); os.makedirs(d, exist_ok=True)
            bpy.ops.object.select_all(action='DESELECT')
            for o in obs: o.select_set(True)
            bpy.ops.export_scene.gltf(filepath=os.path.join(d, nm + '.gltf'), export_format='GLTF_SEPARATE', use_selection=True, export_apply=True, export_image_format='AUTO')
        if nm in TREES:
            o = C.join(obs, nm); C.export_glb(o, os.path.join(C.OUT_DIR, 'nt_' + nm + '.glb'), quality=86)
        else:
            C._select_only(obs[0])
            for o in obs: o.select_set(True)
            p = os.path.join(C.OUT_DIR, 'nt_' + nm + '.glb')
            bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', use_selection=True, export_apply=True, export_image_format='JPEG', export_image_quality=86, export_vertex_color='ACTIVE')
            C.quantize(p)
        print('DONE', nm, os.path.getsize(os.path.join(C.OUT_DIR, 'nt_' + nm + '.glb')) / 1e6, 'MB')


main()
