"""Real motorbikes, scooters and a quad (owner, 2026-12-27: real machines only, changed a little like GTA does), built from bike_fit.py's numbers:

    /home/runner/workspace/.tools/blender.sh -b -t 3 --python tools/vehicles/bike.py -- h_strada r_strada [...]

h_<id> = the one he buys, steals and rides (full detail, nobody on it), r_<id> = the same machine in traffic with its rider (lighter), p_<id> = that one parked, nobody on it.
"""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import real as R                                   # the car converter: its reader, welding, thinning and rays
import numpy as np, bpy
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
import bikes as K, bike_fit as F
C, H = R.C, R.H
JACKET = {'strada': ((.05, .05, .055), (.55, .03, .03)), 'moto': ((.5, .06, .08), (.85, .85, .87)), 'quad': ((.08, .16, .34), (.08, .1, .2)), 'piccola': ((.5, .33, .19), (.9, .88, .82)),
          'nero': ((.03, .03, .033), (.03, .03, .033)), 'highway': ((.05, .035, .025), (.05, .05, .05)), 'fortytwo': ((.24, .19, .11), (.2, .22, .14)), 'tundra': ((.14, .17, .1), (.75, .72, .62)), 'ace': ((.1, .055, .03), (.12, .2, .15))}


def words(s, obs, mat):
    """Its own name on both flanks, laid onto the panel letter by letter"""
    txt, y0, z0, h = s['mark']; out = []
    T = [BVHTree.FromObject(o, bpy.context.evaluated_depsgraph_get()) for o in obs]
    for sx in (1, -1):
        cu = bpy.data.curves.new('mark', 'FONT'); cu.body = txt; cu.size = h * 1.42; cu.align_x, cu.align_y = 'CENTER', 'CENTER'; cu.shear = .22; cu.space_character = 1.08; cu.offset = h * .012
        o = bpy.data.objects.new('mark', cu); bpy.context.collection.objects.link(o)
        me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
        good = True
        for v in me.vertices:
            y, z = y0 + v.co.x * sx, z0 + v.co.y
            q = [t.ray_cast(Vector((sx * 1.2, y, z)), Vector((-sx, 0, 0))) for t in T]; q = [a[0].x * sx for a in q if a[0] is not None]
            if not q: good = False; break
            v.co = (sx * (max(q) + s.get('lay', .0025)), y, z)
        if not good: print('NO ROOM for the name on side', sx); continue
        me.materials.clear(); me.materials.append(mat); out.append(C.link(bpy.data.objects.new('mark', me)))
    return out



def tyres(kind, M, A, tyre, far=False):
    """Our own pair, turned, where a bike came with many-sided or paper-thin ones: a round section on the rim it has, grooves, or the knobs of a trail tyre."""
    out, V = [], np.array([v.co for v in tyre.data.vertices])
    for (y, z, r, hw, _) in A:
        d = np.hypot(V[:, 1] - y, V[:, 2] - z); d = d[d < r * 1.15]; rr = float(np.percentile(d, 1.5)); hw = max(hw, (r - rr) * .52); k = r - rr; n = 26; core = r - (.011 if kind == 'knob' else 0)
        pr = [(rr, -hw * .62), (rr + k * .10, -hw * .80)] + [(core - (k * .80) * (1 - math.cos(a)) ** 1.05, hw * math.sin(a)) for a in np.linspace(-1.35, 1.35, n)] + [(rr + k * .10, hw * .80), (rr, hw * .62)]
        T = Matrix.Translation((0, y, z)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')
        P = [C.lathe('tyre', pr, segs=88, mat=M['tyre'], cap=False)]
        for a in ((-.62, -.22, .22, .62) if kind != 'knob' else ()):
            q, x = core - (k * .80) * (1 - math.cos(a)) ** 1.05 + .0007, hw * math.sin(a); P.append(C.lathe('groove', [(q, x - .0022), (q, x + .0022)], segs=88, mat=M['under'], cap=False))
        if kind == 'knob':
            N = 44
            for i in range(N):
                for a, w, l in (((-.30, .34, .5), (.30, .34, .5)) if i % 2 else ((-.92, .30, .62), (0, .26, .42), (.92, .30, .62))):
                    q, x = core - (k * .80) * (1 - math.cos(a)) ** 1.05, hw * math.sin(a)
                    b = C.rbox('knob', (.024, math.tau * r / N * l * 1.5, hw * w), (0, 0, 0), M['tyre'], bev=0 if far else .002, segs=1)
                    P.append(H.turn(b, Matrix.Rotation(i * math.tau / N, 4, 'Z') @ Matrix.Translation((q, 0, x)) @ Matrix.Rotation(-a * .95, 4, 'Y')))
        out += [H.turn(o, T) for o in P]
    return out


def build(cid, k, street, rider=True):
    s = F.BIKES[k]; jacket, helmet = JACKET[k]
    M = K.mats({'n': list(F.BIKES).index(k), 'jacket': jacket, 'helmet': helmet})
    for a, b in H.mats(dict(s)).items(): M.setdefault(a, b)
    flat = dict(rough_tex=False, normal_tex=False)
    M['lamp_a'] = M['amber']; M['plast'] = C.pbr('rubber_trim', color=(.018, .018, .02), rough=.6, **flat)
    M['rim'] = C.pbr('bike_rim', color=s['rim'], rough=.24, metal=.95, coat=.4, **flat)
    M['seat'] = C.pbr('seat_hide', color=(.2, .1, .05) if k in ('ace', 'fortytwo', 'piccola') else (.022, .022, .024), rough=.52, **flat)
    M['mark'] = C.pbr('bike_mark', color=(.75, .73, .68) if sum(int(s['paint'][i:i + 2], 16) for i in (1, 3, 5)) < 480 else (.03, .03, .035), rough=.3, metal=.4, coat=.6, **flat)
    M['lens'] = M['chrome'] if k == 'strada' else M['lens']            # its clear parts there are the mirrors
    B, A = F.fit(os.path.join(R.SRC, s['src'] + '.glb'), s)
    n0 = {z: len(v[0]) for z, v in B.items()}
    obs = {z: R.solid(z, P, N, M[z]) for z, (P, N) in B.items()}
    want = R.shares({z: C.tri_count(o) for z, o in obs.items()}, 30000 if street else 120000)
    obs = {z: R.thin(o, want[z]) for z, o in obs.items()}
    print('PARTS', cid, {z: (n0[z], C.tri_count(o)) for z, o in obs.items()}, 'wheels', np.round(A, 3).tolist())
    own = tyres(s['tyres'], M, A, obs.pop('tyre'), street) if s.get('tyres') else []
    P = list(obs.values()) + own + words(s, [obs[z] for z in ('paint', 'paint2') if z in obs], M['mark'])
    if s.get('plate'):
        q = R.Skin(list(obs.values()), s['L']).hit('rear', 0, s['plate'])
        if q:
            o = C.join([C.rbox('plate', (.18, .006, .10), (0, 0, 0), M['plate'], bev=.003), C.rbox('pframe', (.195, .005, .115), (0, -.003, 0), M['gloss'], bev=.004)], 'plate')
            o.location = (0, q[0].y + .012, s['plate']); o.rotation_euler = (-.2, 0, 0); P.append(o)
    if street and rider:
        (hy, hz), (gx, gy, gz), (fx, fy, fz) = s['seat'], s['grip'], s['foot']
        lean = {'sport': .33, 'cafe': .30}.get(s['kind'], .12 if s['kind'] in ('dirt', 'quad') else .03)
        P += K.rider(M, dict(hip=(0, hy, hz + .11), shoulder=(0, hy - .42 * math.sin(lean * 2), hz + .11 + .47 * math.cos(lean * 1.6)), fwd=(0, -1, .15), head_fwd=.05,
                             hands=[(-gx, gy, gz + .02), (gx, gy, gz + .02)], feet=[(-fx, fy, fz + .03), (fx, fy, fz + .03)], knee=(0, -1, .5)))
    g = lambda *p: [round(float(v), 3) for v in C.blender_to_gltf(p)]
    extra = {'paint': 'paint_body', 'tint': s['paint'], 'family': ('motorbike' if rider else 'bikepark') if street else 'hero', 'kind': 'bike', 'bike': s['kind'], 'name': s['name'], 'maker': s['maker'], 'real': True, 'length': s['L'],
             'seat': g(0, *s['seat']), 'grip': g(*s['grip']), 'foot': g(*s['foot']), 'wheels': [g(0, a[0], a[1]) for a in A]}
    return P, f"{s['maker']} {s['name']}: {s['desc']}", {}, extra, {'dir': (-.8, -1.0, .36), 'zoom': .92}


B_ = {}
for k_ in F.BIKES:
    B_['h_' + k_] = (lambda k=k_: build('h_' + k, k, False)); B_['r_' + k_] = (lambda k=k_: build('r_' + k, k, True)); B_['p_' + k_] = (lambda k=k_: build('p_' + k, k, True, False))
import hero as H_  # noqa: E402
for k_, v_ in F.BIKES.items(): H_.CARS.setdefault(k_, v_)       # the picture step looks its size and paint up there
if __name__ == '__main__': C.run(B_)
