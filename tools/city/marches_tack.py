"""The tack of the horse he rides in the Marches (src/marchHorse.js puts it on): a war saddle on a red cloth, girth, breast collar and breeching, stirrups, saddle
bags and a rolled blanket; and the bridle. Everything is laid on the horse's own skin (creatures/horse.glb, read here), so it fits it and nothing floats.
Drawn in the horse's own rest pose, standing at the origin and facing +z in the game (-Y here).
    .tools/blender.sh -b -t 4 --python tools/city/marches_tack.py -- mr_saddle mr_bridle
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import bpy
import marches as M1
from marches import F, C, K, at, box, turned, pipe, RX, RY, RZ, TAU, Vector, Matrix, flat, done, noise, Lz, skin, limb
from mathutils.bvhtree import BVHTree
F.Lazy.MAKE.update({
    'leather': lambda: C.pbr('mr_tack_leather', asset='Leather026', tint=(.105, .052, .026), mix=.9, rough=.55, normal=1.1), 'strap': lambda: C.pbr('mr_tack_strap', asset='Leather026', tint=(.045, .026, .017), mix=.93, rough=.5, normal=1.),
    'cloth': lambda: C.pbr('mr_saddle_cloth', asset='Fabric048', tint=(.115, .016, .014), mix=.93, rough=1., normal=1.4), 'hem': lambda: C.pbr('mr_saddle_hem', asset='Fabric048', tint=(.30, .21, .085), mix=.9, rough=.8, normal=1.4),
    'wool': lambda: C.pbr('mr_blanket_wool', asset='Fabric048', tint=(.17, .155, .13), mix=.9, rough=1., normal=1.6), 'steel': lambda: C.pbr('mr_tack_steel', asset='Metal032', tint=(.36, .37, .38), mix=.9, rough=.38, metal=.95, normal=.7),
    'brass': lambda: C.pbr('mr_tack_brass', asset='Metal032', tint=(.42, .28, .10), mix=.9, rough=.36, metal=.95, normal=.6)})
cv = lambda x, y, z: Vector((x, -z, y))
TREE = None


def worn(*a, **k):
    """finished exactly where it was drawn on the horse: not centred, not stood on the floor"""
    r = list(done(*a, **k)); r[3] = {'_keep_origin': True, '_keep_z': True}; return tuple(r)


def horse():
    global TREE
    if TREE: return TREE
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.join(C.ROOT, 'scratch', 'office-look3', 'assets', 'models', 'creatures', 'horse.glb')); new = [o for o in bpy.data.objects if o not in old]; bpy.context.view_layer.update(); V, Fc = [], []
    # the bare skin only: the strands of mane and tail are left out, or the straps would lie on them
    for o in new:
        if o.type != 'MESH' or len(o.data.vertices) < 300: continue
        me = o.data; b = len(V); V += [o.matrix_world @ v.co for v in me.vertices]; par = list(range(len(me.vertices))); key = {}
        def find(i):
            while par[i] != i: par[i] = par[par[i]]; i = par[i]
            return i
        for v in me.vertices:
            k = tuple(round(c, 4) for c in v.co); j = key.setdefault(k, v.index)
            if j != v.index: par[find(v.index)] = find(j)
        for p in me.polygons:
            for i in p.vertices[1:]: par[find(i)] = find(p.vertices[0])
        n = {}
        for p in me.polygons: r = find(p.vertices[0]); n[r] = n.get(r, 0) + 1
        big = max(n, key=n.get); Fc += [tuple(b + i for i in p.vertices) for p in me.polygons if find(p.vertices[0]) == big]
    for o in new: bpy.data.objects.remove(o, do_unlink=True)
    lo = [min(v[k] for v in V) for k in range(3)]; hi = [max(v[k] for v in V) for k in range(3)]; print('horse', len(V), len(Fc), [round(q, 2) for q in lo + hi]); TREE = BVHTree.FromPolygons(V, Fc); return TREE


def hit(c, d, off=0., far=1.2):
    """the skin met coming in toward c from outside along d (game axes)"""
    c, d = cv(*c), cv(*d).normalized(); q, n, _, _ = horse().ray_cast(c + d * far, -d, far)
    return (q if q is not None else c + d * .02) + d * off


def ribbon(M, m, pts, outs, w, t=.005, closed=False):
    """a strap: points on the skin, which way is out at each, laid flat, with a thickness and rounded edges"""
    n = len(pts); R = []
    for i in range(n):
        a, b = pts[(i - 1) % n if closed else max(0, i - 1)], pts[(i + 1) % n if closed else min(n - 1, i + 1)]; T = (b - a).normalized(); o = outs[i].normalized(); s = T.cross(o).normalized(); o = s.cross(T); ww = w(i / (n - 1)) if callable(w) else w
        R.append([pts[i] + s * u * ww / 2 + o * v * t for u, v in ((-1, -.3), (-1, .55), (-.82, 1), (.82, 1), (1, .55), (1, -.3))])
    if closed: R.append(R[0])
    return C.loft('strap', R, M[m], cap_start=not closed, cap_end=not closed, smooth=False) if True else None


def smooth(P, k=3, closed=False):
    for _ in range(k): n = len(P); P = [(P[(i - 1) % n] + P[i] * 2 + P[(i + 1) % n]) / 4 if closed or 0 < i < n - 1 else P[i] for i in range(n)]
    return P


def buckle(M, p, out, along, s=.022):
    o = out.normalized(); T = along.normalized(); S = T.cross(o).normalized(); q = [p + o * .008 + T * a * s + S * b * s * .8 for a, b in ((-1, -1), (-1, 1), (1, 1), (1, -1), (-1, -1))]; return [pipe(M, 'steel', q, .0028), pipe(M, 'steel', [p + o * .009 - T * s, p + o * .011 + T * s], .0022)]


def stud(M, p, o, r=.009, m='brass'): return at(turned(M, m, [(0, r * .7), (r * .7, r * .45), (r, 0), (r, -r * .3)], (0, 0, 0), None, 12), p, Vector((0, 0, 1)).rotation_difference(o.normalized()).to_matrix().to_4x4())


def pad(M, m, z0, z1, a0, off, cy=1.18, t=.010, nz=22, na=44, hem=None, tail=0.):
    """cloth over the back, from station z0 to z1, hanging to a0 degrees either side; it bags a little where it leaves the barrel"""
    V, Fc, H = [], [], []
    for j in range(nz + 1):
        z = z0 + (z1 - z0) * j / nz
        for i in range(na + 1):
            u = i / na * 2 - 1; a = math.radians(a0) * u; d = (math.sin(a), math.cos(a), 0); f = .006 * noise.noise(Vector((u * 5, z * 9, 2))) * abs(u); V.append(hit((0, cy, z - tail * u * u), d, off + f + .012 * max(0, abs(u) - .7)))
    for j in range(nz):
        for i in range(na): q = j * (na + 1) + i; Fc.append((q, q + 1, q + na + 2, q + na + 1))
    o = skin(M, m, V, Fc, 1.6, True); C.solidify(o, t); P = [C.apply_mods(o)]
    if hem:
        idx = [i for i in range(na + 1)] + [(j + 1) * (na + 1) - 1 for j in range(1, nz + 1)] + [nz * (na + 1) + i for i in range(na - 1, -1, -1)] + [j * (na + 1) for j in range(nz - 1, 0, -1)]; L = [Vector(V[i]) for i in idx]; out = [(p - cv(0, cy, -p.y)).normalized() for p in L]; P.append(ribbon(M, hem, [p + o_ * .006 for p, o_ in zip(L, out)], out, .030, .006, True))
    return P


def mr_saddle():
    M = Lz(); P = []; P += pad(M, 'cloth', -.50, .20, 72, .010, hem='hem') + pad(M, 'leather', -.33, .13, 58, .028, t=.012, tail=.05)
    top = lambda z, off=0.: hit((0, 1.18, z), (0, 1, 0), off).z                                        # how high the back is there
    # the seat, dished between a high pommel and a cantle that holds him
    V, Fc, n, k = [], [], 20, 22
    for j in range(k + 1):
        t = j / k; z = .10 - .42 * t; w = .115 + .075 * math.sin(math.pi * min(1, t * .95)) + .03 * t; h = .052 + .100 * max(0, 1 - t / .22) ** 2 + .120 * max(0, (t - .72) / .28) ** 1.6
        for i in range(n + 1): u = i / n * 2 - 1; b = Vector(hit((0, 1.18, z), (math.sin(u * w / .30), math.cos(u * w / .30), 0), .030)); V.append((b.x, b.y, b.z + h * (1 - abs(u) ** 3 * .82) + .010 * u * u))
    for j in range(k):
        for i in range(n): q = j * (n + 1) + i; Fc.append((q, q + n + 1, q + n + 2, q + 1))
    o = skin(M, 'leather', V, Fc, 1.3, True); C.solidify(o, .022); P.append(C.apply_mods(o))
    for z, h, w, r in ((.115, .185, .115, .021), (-.335, .200, .185, .020)):                            # the pommel and the cantle, bound in steel
        base = top(z, .03); A = [cv(math.sin(a) * w * 1.05, base - .055 + (h + .02) * max(0, math.cos(a)) ** .75, z + (.03 if z > 0 else -.05) * max(0, math.cos(a))) for a in [math.radians(-94 + 188 * i / 22) for i in range(23)]]; P.append(limb(M, 'leather', [tuple(q) for q in A], [r * (1 + .35 * math.sin(math.pi * i / 22)) for i in range(23)], 10, .03, 3)); P.append(C.tube('rim', [q + Vector((0, .012 if z < 0 else -.012, r * .9)) for q in A[4:19]], .0065, M['steel']))
        P += [stud(M, A[i] + Vector((0, (-1 if z > 0 else 1) * r * 1.2, 0)), Vector((0, -1 if z > 0 else 1, .1))) for i in range(5, 18, 2)]
    # girths: two, right round him
    for z in (.085, -.02):
        A = [TAU * i / 72 for i in range(72)]; D = [(math.sin(a), math.cos(a), 0) for a in A]; L = smooth([hit((0, 1.10, z), d, .020 if abs(a - math.pi) > 1.75 else .007) for a, d in zip(A, D)], 4, True); P.append(ribbon(M, 'strap', L, [cv(*d) for d in D], .052, .006, True))
        for s in (22, 50): P += buckle(M, L[s], cv(*D[s]), L[s + 1] - L[s - 1])
    # the breast collar: out from under the pommel, across the point of both shoulders, with a strap down between the fore legs
    B = []; O = []
    for i in range(49):
        u = i / 48 * 2 - 1; a = u * math.radians(150); y = 1.10 + .20 * max(0, abs(u) - .45) / .55; d = (math.sin(a), 0, math.cos(a)); B.append(hit((0, y, .36), d, .010)); O.append(cv(*d))
    B = smooth(B, 5); P.append(ribbon(M, 'leather', B, O, lambda t: .062 + .05 * math.exp(-((t - .5) / .10) ** 2), .008)); P += [stud(M, B[i] + O[i] * .009, O[i], .010) for i in range(6, 43, 3)]
    P.append(at(turned(M, 'steel', [(0, .018), (.020, .016), (.042, .010), (.052, 0), (.050, -.006)], (0, 0, 0), None, 28), B[24] + O[24] * .010, Vector((0, 0, 1)).rotation_difference(O[24]).to_matrix().to_4x4()))
    L = smooth([hit((0, 1.02 - .30 * t, .30 - .20 * t), (0, -t * 1.1, 1 - t * .9), .008) for t in [i / 14 for i in range(15)]], 3); P.append(ribbon(M, 'strap', L, [cv(0, -t * 1.1, 1 - t * .9) for t in [i / 14 for i in range(15)]], .036, .006))
    # the breeching round his quarters, and the strap over the croup that carries it
    B, O = [], []
    for i in range(49):
        u = i / 48 * 2 - 1; a = u * math.radians(158); d = (math.sin(a), 0, -math.cos(a)); B.append(hit((0, 1.16 + .10 * max(0, abs(u) - .5) / .5, -.34), d, .012)); O.append(cv(*d))
    B = smooth(B, 6); P.append(ribbon(M, 'strap', B, O, .044, .007)); A = [math.radians(-64 + 128 * i / 30) for i in range(31)]; D = [(math.sin(a), math.cos(a), -.12) for a in A]; L = smooth([hit((0, 1.16, -.60), d, .010) for d in D], 3); P.append(ribbon(M, 'strap', L, [cv(*d) for d in D], .034, .006)); P += [stud(M, L[i] + cv(*D[i]).normalized() * .008, cv(*D[i]), .008) for i in range(3, 28, 4)]
    # stirrups on their leathers
    for s in (1, -1):
        a = hit((0, 1.18, -.03), (s * .80, .62, 0), .046); x = max(abs(hit((0, y, -.03), (s, 0, 0), .035).x) for y in (1.0, 1.1, 1.2)); y0 = .845; T = [a, cv(s * (x * .97), 1.25, -.03), cv(s * x, 1.12, -.025), cv(s * (x + .012), y0 + .165, -.02)]; P.append(ribbon(M, 'strap', T, [cv(s, .3, 0), cv(s, .1, 0), cv(s, 0, 0), cv(s, 0, 0)], .030, .006)); X = s * (x + .014); print('IRON', round(X, 4), y0, 'SEAT', round(top(-.10), 4)); P += buckle(M, T[2], cv(s, 0, 0), cv(0, -1, 0), .018)
        P.append(pipe(M, 'steel', [cv(X + q[0], y0 + q[1], -.02) for q in ((-.062, 0), (-.066, .05), (-.052, .115), (-.020, .155), (.020, .155), (.052, .115), (.066, .05), (.062, 0))], .0065)); P.append(at(box(M, 'steel', (.134, .046, .008), (0, 0, 0), .003), cv(X, y0 - .002, -.02)))
        # a bag each side behind his leg
        b = hit((0, 1.20, -.42), (s, .28, 0), .075); q = at(C.apply_mods(box(M, 'leather', (.115, .25, .24), (0, 0, 0), .035)), b + Vector((0, 0, -.06)), RY(s * 8)); P.append(q); P.append(at(box(M, 'strap', (.124, .262, .085), (0, 0, 0), .03), b + Vector((s * .003, 0, .035)), RY(s * 8)))
        for y in (-.06, .06): c = b + Vector((s * .066, y, 0)); P.append(ribbon(M, 'strap', [c + Vector((-s * .012, 0, .06)), c, c + Vector((-s * .002, 0, -.10))], [cv(s, .2, 0)] * 3, .022, .005)); P += buckle(M, c + Vector((0, 0, -.045)), cv(s, 0, 0), cv(0, -1, 0), .013)
    # the blanket rolled behind the cantle
    zc = -.425; h = top(zc, .115); R = []
    for i in range(25): x = (i / 24 - .5) * .62; r = .072 * (1 + .05 * noise.noise(Vector((x * 9, 1, 2)))) * (1 - .10 * (abs(x) > .29)); y = h - .19 * (x / .31) ** 2 * .55; R.append([Vector((x, -zc + math.cos(a) * r, y + math.sin(a) * r * .95 + .004 * math.sin(a * 3 + x * 20))) for a in [TAU * q / 22 for q in range(22)]])
    P.append(C.loft('roll', R, M['wool'], cap_start=True, cap_end=True))
    for x in (-.16, .16): y = h - .19 * (x / .31) ** 2 * .55; P.append(ribbon(M, 'strap', [Vector((x, -zc + math.cos(a) * .077, y + math.sin(a) * .075)) for a in [TAU * q / 26 for q in range(26)]], [Vector((0, math.cos(a), math.sin(a))) for a in [TAU * q / 26 for q in range(26)]], .024, .005, True))
    return worn(P, 'the war saddle', dir=(.9, -.6, .35))


def mr_bridle():
    M = Lz(); P = []; S = math.radians(-47); cs, sn = math.cos(S), math.sin(S); H = 1.62; E = lambda u, v: (0, H * (1.338 + u * sn + v * cs), H * (.800 + u * cs - v * sn)); up = Vector((0, H * cs, -H * sn))
    def ring(u, v, off, a0=0, a1=360, n=60, lean=0.):
        A = [math.radians(a0 + (a1 - a0) * i / (n - (a1 - a0 == 360) * 0 - (a1 - a0 != 360))) for i in range(n)]; D = [(math.sin(a), math.cos(a) * cs + lean * math.cos(a) * sn, -math.cos(a) * sn + lean * math.cos(a) * cs) for a in A]; return [hit(E(u, v), d, off, .6) for d in D], [cv(*d) for d in D]
    def lay(q, w, m='strap', closed=False, k=3): L, O = q; L = smooth(L, k, closed); P.append(ribbon(M, m, L, O, w, .0045, closed)); return L, O
    lay(ring(.262, -.055, .006), .026, 'leather', True)                                                  # the noseband
    a = lay(ring(.040, -.060, .007, -112, 112, 40, -.12), .021); lay(ring(.020, -.070, .006, 60, 300, 44, .10), .019, k=14)                                # the browband; the throat lash
    P += [stud(M, a[0][i] + a[1][i].normalized() * .005, a[1][i], .0065) for i in range(9, 32, 2)]
    lay(ring(-.026, -.055, .009, -100, 100, 40, .0), .024, 'leather', k=12)                                    # over the poll, behind the ears
    for s in (1, -1):
        L, O = [], []
        for i in range(24): t = i / 23; u = .0 + .338 * t; v = -.050 - .022 * math.sin(math.pi * t) - .010 * t; d = (s, 0, 0); L.append(hit(E(u, v), d, .006, .5)); O.append(cv(*d))
        L, O = lay((L, O), .020); P += buckle(M, L[8], O[8], L[9] - L[7], .013); c = L[-1] + cv(s * .008, 0, 0)
        P.append(pipe(M, 'steel', [c + cv(0, math.cos(q) * .034, math.sin(q) * .034) for q in [TAU * i / 24 for i in range(25)]], .0045))        # the ring of the bit, and its long shank
        P.append(pipe(M, 'steel', [c, c + cv(s * .004, -.045, -.012), c + cv(s * .006, -.090, -.040)], .0045)); P.append(stud(M, L[2] + O[2].normalized() * .005, O[2], .017))
    c = hit(E(.345, -.062), (1, 0, 0), .010, .5); P.append(pipe(M, 'steel', [Vector((x * c.x, c.y, c.z)) for x in (-1, -.5, 0, .5, 1)], .006))                                        # the mouthpiece
    f = hit(E(.105, 0), (0, cs, -sn), .010, .5); n = cv(0, cs, -sn); P.append(at(turned(M, 'brass', [(0, .010), (.016, .008), (.030, .002), (.031, -.003)], (0, 0, 0), None, 24), f, Vector((0, 0, 1)).rotation_difference(n).to_matrix().to_4x4()))      # a disc on his forehead
    print('BIT', [round(q, 4) for q in (c.x, c.z, -c.y)])
    return worn(P, 'the bridle', dir=(.8, -.8, .2))


BUILDERS = dict(mr_saddle=mr_saddle, mr_bridle=mr_bridle)
if __name__ == '__main__': C.run(BUILDERS)
