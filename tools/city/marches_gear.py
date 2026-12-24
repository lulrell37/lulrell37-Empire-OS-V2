"""What the people of the wider Marches wear and carry (src/harness.js hangs it, src/questPlay.js WARDROBE says on whom): the skeleton of the Ossuary's dead,
bone by bone, each cut to the limb it belongs to; the heads of the fen, the White Reach and the burnt country; and the arms, those of the four new masters
among them. Heads and bones are drawn in the body's own bind pose (game axes: x its left, y up, z the way it faces); arms have the grip at the origin, length up +Z.
    .tools/blender.sh -b -t 4 --python tools/city/marches_gear.py -- hw_b_skull ...
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '..', 'interiors'))
import harness as H
from harness import K, F, C, at, box, turned, pipe, RX, RY, RZ, TAU, Vector, Matrix, flat, glow, limb, boulder, hilt, blade, quillon, pommel, Lz, head, torso
import gotham_gear as G
import bpy, bmesh
noise = K.noise
F.Lazy.MAKE.update({
    'bn': lambda: C.pbr('hw_bone', asset='Rock030', tint=(.50, .44, .32), mix=.93, rough=.68, rough_tex=False, normal=.45), 'bnd': lambda: C.pbr('hw_bone_dark', asset='Rock030', tint=(.23, .185, .125), mix=.93, rough=.8, rough_tex=False, normal=.6),
    'void': lambda: flat('hw_dark', (.006, .006, .007), .95), 'weed': lambda: flat('hw_weed', (.045, .070, .026), .42), 'weed2': lambda: flat('hw_weed_brown', (.085, .058, .020), .45), 'shell': lambda: flat('hw_shell', (.46, .41, .36), .4),
    'cane': lambda: C.pbr('hw_reed', asset='ThatchedRoof001A', tint=(.27, .22, .11), mix=.72, rough=1., normal=1.3), 'fur': lambda: C.pbr('hw_pelt', asset='Fabric048', tint=(.115, .092, .070), mix=.9, rough=1., normal=1.5),
    'ice': lambda: flat('hw_ice', (.42, .62, .72), .08), 'icew': lambda: flat('hw_ice_white', (.72, .82, .88), .35), 'snow': lambda: flat('hw_snow', (.80, .84, .90), .9), 'coal': lambda: glow('hw_coal', (.6, .16, .03), (1., .32, .06), 3.0),
    'iron': lambda: C.pbr('hw_black_iron', asset='Metal032', tint=(.060, .055, .052), mix=.88, rough=.55, metal=.85, normal=1.), 'hide': lambda: C.pbr('hw_scorched', asset='Leather026', tint=(.055, .034, .022), mix=.93, rough=.75, normal=1.1),
    'net': lambda: flat('hw_net', (.13, .12, .085), .95), 'silver': lambda: C.pbr('hw_silver', asset='Metal032', tint=(.42, .46, .44), mix=.9, rough=.34, metal=.95, normal=.8), 'logw': lambda: C.pbr('hw_log', asset='Wood066', tint=(.115, .080, .052), mix=.85, rough=.9, rough_tex=False, normal=1.6),
    'witch': lambda: glow('hw_witchlight', (.35, .55, .16), (.45, .9, .2), 2.0), 'grave': lambda: glow('hw_gravelight', (.35, .55, .75), (.25, .6, 1.), 2.2),
})
cv = lambda x, y, z: (x, -z, y)
V = lambda *a: Vector(a)


# ---------------------------------------------------------------- bones
def bone(M, a, b, r0, r1=None, waist=.62, ka=1.5, kb=1.5, bow=(0, 0, 0), m='bn', seg=12, n=14, seed=1, flat_=1.):
    """a long bone from a to b (game axes): a swelling at each end, a shaft drawn in between, a little bow in it"""
    a, b = Vector(a), Vector(b); r1 = r1 or r0; d = (b - a); L = d.length; d.normalize(); X = d.cross(V(0, 0, 1) if abs(d.z) < .9 else V(0, 1, 0)).normalized(); Y = d.cross(X); R = []
    for i in range(n + 1):
        t = i / n; r = (r0 + (r1 - r0) * t) * (waist + (ka - waist) * math.exp(-(t / .11) ** 2) + (kb - waist) * math.exp(-((1 - t) / .11) ** 2)); r *= .35 if t in (0, 1) else 1; c = a.lerp(b, t) + Vector(bow) * math.sin(math.pi * t)
        ring = []
        for k in range(seg):
            q = TAU * k / seg; w = r * (1 + .10 * noise.noise(V(math.cos(q) * 1.3 + seed, math.sin(q) * 1.3, t * 5)) + .13 * math.cos(2 * q) * (math.exp(-(t / .12) ** 2) + math.exp(-((1 - t) / .12) ** 2))); ring.append(cv(*(c + X * math.cos(q) * w * flat_ + Y * math.sin(q) * w)))
        R.append(ring)
    return C.loft('bone', R, M[m], cap_start=True, cap_end=True)


def ball(M, c, r, m='bn', s=(1, 1, 1), seed=1, sub=3): o = boulder(M, m, (r * s[0], r * s[2], r * s[1]), seed, sub, .10, 0, -1); return at(o, cv(*c))


def vertebra(M, c, r, m='bn', tip=.03, seed=1):
    x, y, z = c; return [at(turned(M, m, [(0, -r * .62), (r * .92, -r * .60), (r * .78, 0), (r * .92, r * .60), (0, r * .62)], (0, 0, 0), None, 14), cv(x, y, z)), bone(M, (x, y, z - r * .7), (x, y - tip * .55, z - r - tip), r * .30, r * .22, .8, 1, 1.3, m=m, seg=7, n=5, seed=seed)] + [bone(M, (x + s * r * .6, y, z - r * .4), (x + s * (r + tip * .9), y + .004, z - r * .8), r * .28, r * .24, .8, 1, 1.3, m=m, seg=6, n=4, seed=seed + s) for s in (-1, 1)]


def hw_b_skull():
    """a man's skull on the head it belongs to: dome, brow, sockets, the nose, cheek arches, a jaw hung a little open, teeth"""
    M = Lz(); b = bmesh.new(); n, k = 72, 52; R = []; g = lambda d, w: math.exp(-(d / w) ** 2)
    def surf(y, a):
        p = G.on(max(1.555, y), a, -.007); c = math.cos(a); x, z = p.x, p.z
        for s in (-1, 1):                                               # the sockets, set back under the brow
            d = math.hypot((x - s * .034) / 1.10, y - 1.650)
            if c > 0: z -= .034 * (1 - min(1, max(0, (d - .013) / .011)) ** 2 if d < .024 else 0); z += .006 * g(d - .027, .006)
            t = abs(x - s * .066); x -= s * .017 * g(y - 1.612, .020) * (1 if s * x > .03 else 0) * min(1, max(0, c + .75)); x += s * .008 * g(y - 1.638, .008) * (1 if s * x > .04 and c > -.2 else 0)   # hollow cheek, the arch over it
        if c > 0: q = max(0, 1 - abs(x) / (.0135 - .22 * max(0, y - 1.603))) if 1.597 < y < 1.632 else 0; z -= .030 * min(1, q * 2.2)       # the nose
        if y < 1.60 and c > 0: x *= 1 - .16 * min(1, (1.60 - y) / .03); z -= .010 * min(1, (1.60 - y) / .04) * (1 if abs(x) < .05 else 0)
        if y < 1.60 and c < .1: x *= .80; z += .045 * min(1, (1.60 - y) / .05)              # the back of the skull ends above the neck
        return V(x, y, z)
    for i in range(k + 1):
        y = 1.568 + (1.768 - 1.568) * (1 - (1 - i / k) ** 1.2); R.append([b.verts.new(cv(*surf(y, TAU * j / n))) for j in range(n)])
    for i in range(k):
        for j in range(n): b.faces.new((R[i][j], R[i][(j + 1) % n], R[i + 1][(j + 1) % n], R[i + 1][j]))
    b.faces.new(R[-1]); b.faces.new(R[0][::-1]); me = bpy.data.meshes.new('sk'); b.to_mesh(me); b.free(); o = bpy.data.objects.new('sk', me); bpy.context.collection.objects.link(o); me.materials.append(M['bn'])
    for f in me.polygons: f.use_smooth = True
    F_ = lambda y: G.on(max(1.555, y), 0, -.007).z
    P = [o] + [ball(M, (s * .034, 1.650, F_(1.65) - .034), .019, 'void', (1.1, 1, .5)) for s in (-1, 1)] + [ball(M, (0, 1.612, F_(1.612) - .026), .010, 'void', (.8, 1.5, .5))]
    fz = F_(1.575) - .016; jaw = []                                      # the jaw: a horseshoe swept back and up to its hinges
    for i in range(25):
        a = math.radians(-96 + 192 * i / 24); u = abs(a) / math.radians(96); x = math.sin(a) * .049; z = fz - .062 + math.cos(a) * .060; y = 1.523 + .058 * max(0, u - .62) / .38 * 1.5; h = .013 - .002 * u; w = .0062
        jaw.append([cv(x + math.sin(a) * w * p, y + h * q, z + math.cos(a) * w * p) for p, q in ((-1, -.7), (0, -1), (1, -.7), (1, .7), (0, 1), (-1, .7))])
    P.append(C.loft('jaw', jaw, M['bn'], cap_start=True, cap_end=True)); P.append(ball(M, (0, 1.517, fz + .001), .013, 'bn', (1.5, .8, .7)))
    for row, y, s in ((0, 1.5665, -1), (1, 1.5405, 1)):
        for i in range(13): a = math.radians(-66 + 132 * i / 12); P.append(at(turned(M, 'bn', [(0, -.0065), (.0030, -.0055), (.0036, .002), (.0022, .007), (0, .007)], (0, 0, 0), None, 7), cv(math.sin(a) * (.045 - .003 * row), y, fz - .062 + math.cos(a) * (.061 - .003 * row)), RX(0 if s > 0 else 180)))
    P.append(box(M, 'void', (.066, .06, .017), cv(0, 1.5535, fz - .042), 0, 1))
    return K.done(P, 'a skull', dir=(-.4, -1, .05))


def hw_b_ribs():
    """the cage: a spine of vertebrae from the small of the back to the skull, twelve pairs of ribs, breastbone, collarbones, shoulder blades"""
    M = Lz(); P = []; sp = lambda y: -.218 + .030 * math.sin((y - 1.02) * 5.2) + .10 * max(0, y - 1.40)
    for i in range(12): y = 1.045 + i * .0325; P += vertebra(M, (0, y, sp(y)), .0185 - .0004 * i, 'bn', .032, i)
    for i in range(5): y = 1.438 + i * .0265; P += vertebra(M, (0, y, sp(1.438) + .015 * i), .0145, 'bn', .018, 30 + i)
    for i in range(11):                                                  # top to bottom; the lower ones stop short of the breastbone
        y = 1.405 - i * .0312; w = [.072, .100, .118, .129, .136, .140, .141, .138, .131, .120, .104][i]; dr = .030 + .0075 * i; zf = -.066 + .0035 * i - .0016 * max(0, i - 6) ** 2 * 3; end = 1. if i < 7 else (.86, .78, .66, .52)[i - 7]
        for s in (-1, 1):
            Q = []; n = 20
            for j in range(n + 1):
                t = j / n * end; a = math.pi * t; x = s * w * math.sin(a) ** .80 if 0 < t < 1 else 0; zb = sp(y); z = zb + (zf - zb) * (1 - math.cos(a)) / 2 - .022 * math.sin(a) * (t < .4); x = max(.016, abs(x)) * s; Q.append(cv(x, y - dr * math.sin(a * .5) ** 1.6 * 1.55 + (.018 * max(0, t - .8) / .2 if i > 1 else 0), z))
            r = .0072 if i else .0062; R_ = []
            for j, q in enumerate(Q):
                d = (Vector(Q[min(n, j + 1)]) - Vector(Q[max(0, j - 1)])).normalized(); up = V(0, 0, 1); nn = d.cross(up).normalized(); up = nn.cross(d); e = 1 if j < n else .5; R_.append([tuple(Vector(q) + up * math.cos(k * TAU / 8) * r * 1.35 * e + nn * math.sin(k * TAU / 8) * r * .62 * e) for k in range(8)])
            P.append(C.loft('rib', R_, M['bn'], cap_start=True, cap_end=True))
    st = [(1.392, .021), (1.372, .025), (1.352, .014), (1.31, .016), (1.26, .019), (1.215, .016), (1.19, .007)]; P.append(C.loft('st', [[cv(w * math.cos(k * TAU / 12), y, -.062 + .02 * (1.39 - y) + .0065 * math.sin(k * TAU / 12)) for k in range(12)] for y, w in st], M['bn'], cap_start=True, cap_end=True))
    for s in (-1, 1):
        P.append(bone(M, (s * .016, 1.394, -.066), (s * .158, 1.418, -.138), .0072, None, .85, 1.45, 1.6, (0, .006, .018), seed=5 + s))
        O = [(.060, 1.395), (.110, 1.408), (.165, 1.402), (.150, 1.365), (.120, 1.315), (.088, 1.262), (.072, 1.272), (.060, 1.33)]; c = (.105, 1.345); rows = []                # shoulder blade
        for f, dz in ((1.0, 0), (.86, .0045), (.5, .002), (.05, .001)): rows.append([cv(s * (c[0] + (x - c[0]) * f), c[1] + (y - c[1]) * f, -.250 + (.108 - x) * -.42 * 1 + .055 * max(0, x - .11) * 8 * .16 - dz) for x, y in O])
        o = C.loft('sc', rows, M['bn'], cap_end=True); C.solidify(o, .006, 0); P.append(o); P.append(bone(M, (s * .064, 1.372, -.268), (s * .168, 1.412, -.186), .0062, .008, .9, 1, 1.6, (0, 0, -.006), seed=8 + s))
    return K.done(P, 'a rib cage', dir=(-.5, -1, .1))


def hw_b_hips():
    M = Lz(); P = []
    for i in range(4): y = .905 + .036 * i; P += vertebra(M, (0, y, -.188 - .012 * math.sin(i)), .0215, 'bn', .030, 60 + i)
    P.append(C.loft('sac', [[cv(w * math.cos(k * TAU / 12), y, z + d * math.sin(k * TAU / 12)) for k in range(12)] for y, w, z, d in ((.900, .046, -.190, .020), (.86, .042, -.200, .017), (.82, .028, -.212, .012), (.785, .014, -.205, .008), (.765, .006, -.192, .005))], M['bn'], cap_start=True, cap_end=True))
    for s in (-1, 1):                                                    # the wing: a dished blade from the back round to the hip's point, then down to the socket and the sit bone
        O = [(.040, .890, -.205), (.075, .945, -.205), (.115, .968, -.165), (.142, .955, -.115), (.146, .915, -.080), (.122, .880, -.092), (.110, .850, -.118), (.070, .845, -.170)]; c = V(.112, .902, -.142); rows = []
        for f, q in ((1.0, 0), (.93, .006), (.6, .010), (.25, .014), (.02, .015)): rows.append([cv(*(lambda p: (s * (p.x + q), p.y - q * .3, p.z))(c.lerp(V(*p), f))) for p in O])
        o = C.loft('il', rows, M['bn'], cap_end=True); C.solidify(o, .009, 0); P.append(o)
        P += [ball(M, (s * .108, .872, -.128), .030, 'bn', (.8, 1, 1), 3), bone(M, (s * .108, .866, -.108), (s * .014, .818, -.066), .0105, .010, .85, 1.3, 1.5, (0, .004, .01), seed=71), bone(M, (s * .104, .850, -.142), (s * .062, .768, -.160), .0125, .014, .85, 1.2, 1.4, seed=72), bone(M, (s * .062, .768, -.158), (s * .014, .806, -.070), .0085, .009, .9, 1.2, 1.2, (0, -.006, .008), seed=73)]
    P.append(ball(M, (0, .814, -.064), .013, 'bnd', (1, 1.3, .7))); return K.done(P, 'a pelvis', dir=(-.5, -1, .1))


def hw_b_arm(): M = Lz(); return K.done([bone(M, (.172, 1.366, -.150), (.392, 1.377, -.155), .0128, .0118, .70, 1.65, 1.75, (0, .003, .004), seed=11, flat_=1.05), ball(M, (.170, 1.374, -.153), .021, 'bn', seed=2)], 'an upper arm', dir=(.2, -1, .3))
def hw_b_fore(): M = Lz(); return K.done([bone(M, (.396, 1.392, -.158), (.628, 1.396, -.044), .0100, .0078, .72, 1.9, 1.5, (0, .008, -.004), seed=12), bone(M, (.402, 1.371, -.146), (.630, 1.410, -.026), .0078, .0100, .75, 1.6, 1.9, (0, -.004, .008), seed=13), ball(M, (.390, 1.394, -.166), .0125, 'bn', seed=5)], 'a forearm', dir=(.2, -1, .3))


def hw_b_hand():
    """the bones of a hand closed on a hilt (the same grip as harness.fist)"""
    M = Lz(); P = [ball(M, (.640 + .012 * (i % 2), 1.406 + .004 * (i % 3), -.066 + .012 * i), .0078, 'bn', seed=i + 1, sub=2) for i in range(5)]
    for f in range(4):
        z = -.050 + (-.034 + .0227 * f); L = (.92, 1.0, 1.04, 1.0)[f]; path = [(.742, 1.409), (.760 + .004 * L, 1.390), (.757 + .003 * L, 1.367), (.738, 1.357), (.716, 1.359)]
        P.append(bone(M, (.655, 1.408, -.050 + (z + .050) * .62), (.742, 1.409, z), .0050, .0056, .72, 1.3, 1.5, seed=20 + f, seg=8, n=8))
        for q in range(3): P.append(bone(M, (*path[q if q < 2 else 3], z), (*path[q + 1 if q < 2 else 4], z), .0050 - .0006 * q, None, .72, 1.45, 1.35, seed=30 + f * 3 + q, seg=8, n=7))
        P.append(bone(M, (*path[2], z), (*path[3], z), .0042, None, .72, 1.4, 1.35, seed=55 + f, seg=8, n=7))
    for a, b, r in (((.652, 1.402, -.028), (.690, 1.394, -.004), .0056), ((.690, 1.394, -.004), (.714, 1.376, .003), .0050), ((.714, 1.376, .003), (.734, 1.366, -.001), .0042)): P.append(bone(M, a, b, r, None, .72, 1.4, 1.4, seed=int(a[0] * 900), seg=8, n=7))
    return K.done(P, 'a hand of bone', dir=(.3, -1, .5))


def hw_b_thigh(): M = Lz(); return K.done([bone(M, (.128, .886, -.132), (.152, .548, -.122), .0155, .0165, .72, 1.35, 1.95, (.006, 0, .014), seed=14), ball(M, (.100, .902, -.128), .0225, 'bn', seed=4), bone(M, (.102, .900, -.128), (.134, .870, -.134), .0125, .015, .9, 1.1, 1.2, seed=15, n=8), ball(M, (.151, .553, -.092), .0185, 'bn', (1, 1.15, .55), 6)], 'a thigh', dir=(-.4, -1, .1))
def hw_b_shin(): M = Lz(); return K.done([bone(M, (.153, .528, -.122), (.222, -.020, -.160), .0135, .0115, .74, 2.1, 1.65, (.002, 0, .012), seed=16), bone(M, (.180, .505, -.142), (.242, -.034, -.172), .0070, .0075, .75, 1.6, 1.9, (.006, 0, -.004), seed=17)], 'a shin', dir=(-.4, -1, .1))


def hw_b_foot():
    M = Lz(); P = [ball(M, (.231, -.052, -.160), .024, 'bn', (.95, .85, 1.1), 3), bone(M, (.231, -.066, -.150), (.229, -.128, -.200), .018, .021, .9, 1.1, 1.2, seed=18, n=8), ball(M, (.226, -.084, -.112), .017, 'bn', (1.2, .8, 1), 7), ball(M, (.244, -.092, -.108), .015, 'bn', (1, .8, 1), 8)]
    for i in range(5):
        x0, x1, zt = .212 + .0095 * i, .196 + .0185 * i, (.012, .016, .010, .000, -.014)[i]; r = .0072 if i == 0 else .0050; P.append(bone(M, (x0, -.096, -.098), (x1, -.148, zt - .018), r, r, .70, 1.4, 1.55, (0, .006, 0), seed=80 + i, seg=8, n=8)); k = 2 if i == 0 else 3; z = zt - .012; L = (.046, .044, .040, .036, .030)[i] / k
        for q in range(k): P.append(bone(M, (x1, -.150 - .003 * q, z), (x1 + .001, -.153 - .003 * q, z + L * .95), r * (.86 - .1 * q), None, .74, 1.4, 1.3, seed=90 + i * 3 + q, seg=7, n=6)); z += L
    return K.done(P, 'the bones of a foot', dir=(.4, -1, .5))


# ---------------------------------------------------------------- heads
def hood_(M, m='hood', seed=2, low=1.36):
    sec = []
    for z, w, d, y0, op in ((low, .245, .185, .0, 0), (1.44, .205, .165, .0, 0), (1.50, .135, .135, .01, .25), (1.55, .112, .13, .008, .9), (1.63, .118, .142, .0, 1.05), (1.72, .118, .148, -.005, 1.05), (1.80, .10, .135, .0, .95), (1.855, .06, .09, .015, .7), (1.88, .012, .02, .03, .3)):
        sec.append([(w * math.sin(a) * (1 + .02 * math.sin(a * 11 + z * 20 + seed)), y0 - d * -math.cos(a) * (1 + .018 * math.sin(a * 9 + z * 31 + seed)), z - .02 * math.cos(a * 2)) for a in [math.radians(-180 + op * 52 + (360 - op * 104) * i / 40) for i in range(41)]])
    o = C.loft('hood', sec, M[m], closed=False); C.solidify(o, .006); o = C.apply_mods(o)
    for v in o.data.vertices: p = v.co; q = head(p) if p.z > 1.55 else torso(p) if p.z < 1.47 else [a + (b - a) * (p.z - 1.47) / .08 for a, b in zip(torso(p), head(p))]; v.co = (q[0], -q[2], q[1])
    return o


def strand(M, p, L, w, m, seed, out=.02, n=9):
    """a ribbon of weed or rag hanging from p (game axes), turning as it falls"""
    R = random.Random(seed); rows = []; x, y, z = p; a0 = math.atan2(x, z + .09) + R.gauss(0, .3)
    for i in range(n + 1): t = i / n; a = a0 + t * R.uniform(.4, 1.6) + math.pi / 2; k = w * (1 - .75 * t ** 2) * (1 + .3 * math.sin(i * 1.9 + seed)); c = V(x + math.sin(a0) * out * math.sin(t * 2.2), y - L * t, z + math.cos(a0) * out * math.sin(t * 2.2)); u = V(math.sin(a), 0, math.cos(a)) * k; rows.append([cv(*(c - u)), cv(*(c + V(math.sin(a0), 0, math.cos(a0)) * k * .22)), cv(*(c + u))])
    o = C.loft('w', rows, M[m], closed=False); C.solidify(o, .0016); return o


def weeds(M, n, y0, y1, L0, L1, seed=1, face=.55, off=.007, W=.011):
    R = random.Random(seed); P = []
    for i in range(n):
        a = R.uniform(-math.pi, math.pi)
        if abs(a) < face and R.random() < .82: a = math.copysign(face + R.random() * .5, a)
        y = R.uniform(y0, y1); p = G.on(y, a, off); P.append(strand(M, p, R.uniform(L0, L1), W * R.uniform(.6, 1.3), 'weed' if R.random() < .7 else 'weed2', seed * 50 + i, R.uniform(.01, .05)))
    return P


def hw_m_weed():
    """what the water left on a drowned man: a cap of weed plastered to his skull, streamers of it to his chest, limpets"""
    M = Lz(); R = random.Random(4); P = [G.skull(M, 'weed', 1.63, 1.776, .006, lambda p: p.z > -.03 and p.y < 1.70 - .02 * math.sin(p.x * 90), wob=.02)] + weeds(M, 46, 1.64, 1.77, .16, .44, 3)
    for i in range(16): a = R.uniform(-2.6, 2.6); p = G.on(R.uniform(1.62, 1.75), a, .008); P.append(at(turned(M, 'shell', [(0, .009), (.004, .008), (.010, 0), (.008, -.002)], (0, 0, 0), None, 10), cv(*p), RZ(math.degrees(a)) @ RX(90)))
    return K.done(P, 'a drowned man’s head', dir=(-.4, -1, .05))


def hw_m_reed():
    """a reed-cutter's hat worn low, and a face plaited out of split cane with two slots to see by"""
    M = Lz(); P = []; c = V(0, 0, -.085); n = 96
    prof = [(.004, 1.905), (.035, 1.880), (.080, 1.835), (.130, 1.785), (.190, 1.728), (.245, 1.688), (.262, 1.672)]; rows = []
    for r, y in prof: rows.append([cv(math.sin(TAU * k / n) * r * (1 + (.035 if k % 2 else -.01) * (r > .2)), y + (.004 if k % 4 < 2 else -.004) * min(1, r * 9) + .006 * math.sin(k * .4), c.z + math.cos(TAU * k / n) * r) for k in range(n)])
    o = C.loft('hat', rows, M['cane'], cap_start=True); C.solidify(o, .008); P.append(o)
    for r, y in ((.085, 1.834), (.150, 1.769), (.212, 1.714)): P.append(C.tube('t', [cv(math.sin(a) * r, y + .003, c.z + math.cos(a) * r) for a in [TAU * i / 40 for i in range(40)]], radius=.0035, mat=M['net'], res=2, bevel_res=2, closed=True))
    for j in range(15):                                                  # the mask: cane laid across, bound down the sides
        y = 1.545 + j * .0125
        if j == 8: segs = [(-1.05, -.62), (-.16, .16), (.62, 1.05)]
        else: segs = [(-1.12, 1.12)]
        for a0, a1 in segs: P.append(C.tube('m', [cv(*G.on(y + .0015 * math.sin(i * 2.1 + j), a0 + (a1 - a0) * i / 14, .015 + .0025 * (-1) ** (i + j))) for i in range(15)], radius=.0062, mat=M['cane'], res=2, bevel_res=2))
    for a in (-1.1, -.4, .4, 1.1): P.append(C.tube('v', [cv(*G.on(1.54 + .014 * i, a, .022)) for i in range(14)], radius=.0036, mat=M['net'], res=2, bevel_res=2))
    P += [strand(M, (math.sin(a) * .235, 1.690, c.z + math.cos(a) * .235), .10 + .06 * (i % 3), .006, 'weed2', i, .01) for i, a in enumerate([TAU * q / 22 for q in range(22)])]
    return K.done(P, 'a reed-cutter’s hat and mask', dir=(-.4, -1, .05))


def hw_m_antler():
    """the bog witch: a deep rotten hood, a crown of drowned branches lashed to it, a heron's skull at the brow"""
    M = Lz(); P = [hood_(M, 'hood', 5, 1.30)]; R = random.Random(11)
    for s in (-1, 1):
        a = V(s * .070, 1.775, -.090); b = V(s * .19, 1.90, -.11); c = V(s * .235, 2.05, -.06); d = V(s * .17, 2.19, -.02); P.append(limb(M, 'thorn', [cv(*q) for q in (a, a.lerp(b, .5) + V(0, .02, 0), b, c, d)], [.014, .013, .0115, .008, .003], 8, .2, 3 + s))
        for p, q, r in ((b, V(s * .31, 1.96, -.05), .008), (c, V(s * .34, 2.13, -.10), .007), (b.lerp(c, .6), V(s * .20, 2.12, -.20), .006), (a.lerp(b, .6), V(s * .10, 1.95, .02), .006)): m = p.lerp(q, .55) + V(0, -.018, 0); P.append(limb(M, 'thorn', [cv(*p), cv(*m), cv(*q)], [r, r * .8, .0022], 7, .2, 7))
        P += [strand(M, tuple(p), .10 + .16 * R.random(), .007, 'weed', 40 + i + s, .01) for i, p in enumerate((b, c, b.lerp(c, .5), V(s * .31, 1.955, -.05), V(s * .33, 2.12, -.10)))]
    P += [C.loft('beak', [[cv(w * math.cos(k * TAU / 10), y + h * math.sin(k * TAU / 10), z) for k in range(10)] for z, y, w, h in ((.040, 1.795, .008, .008), (.058, 1.797, .022, .021), (.080, 1.795, .023, .020), (.100, 1.786, .013, .011), (.150, 1.765, .007, .006), (.215, 1.738, .0015, .0015))], M['bn'], cap_start=True, cap_end=True)] + [ball(M, (s * .019, 1.799, .078), .0075, 'void') for s in (-1, 1)] + [ball(M, (s * .032, 1.655, .000), .0058, 'witch') for s in (-1, 1)] + weeds(M, 20, 1.60, 1.70, .20, .42, 9, .95, .035)
    return K.done(P, 'the bog witch', dir=(-.4, -1, .05))


def hw_m_kettle():
    """a toll-man in winter: a broad iron kettle hat with a cap of snow, his face bound in cloth to the eyes, a wolf's pelt round his neck"""
    M = Lz(); P = [at(turned(M, 'steel', [(0, .135), (.045, .131), (.085, .108), (.104, .066), (.109, .022), (.114, .012), (.150, -.012), (.182, -.034), (.186, -.040), (.180, -.040), (.146, -.020), (.106, .004), (.100, .02)], (0, 0, 0), None, 44), cv(0, 1.700, -.082), Matrix.Diagonal((1.0, 1.14, 1, 1))), at(turned(M, 'trim', [(.1105, .010), (.1145, .014), (.1145, .026), (.1085, .030)], (0, 0, 0), None, 44), cv(0, 1.700, -.082), Matrix.Diagonal((1.0, 1.14, 1, 1))), at(turned(M, 'snow', [(0, .151), (.040, .147), (.078, .124), (.092, .092), (.088, .078)], (0, 0, 0), None, 30), cv(.006, 1.700, -.090), Matrix.Diagonal((1.0, 1.14, 1, 1)))]
    for j in range(5): P.append(C.tube('wr', [cv(*G.on(1.520 + .021 * j + .006 * math.sin(a * 2 + j), a, .013 + .003 * (j % 2))) for a in [TAU * i / 40 for i in range(40)]], radius=.0150, mat=M['hood'], res=2, bevel_res=3, closed=True))
    R = random.Random(7)                                                # the pelt: tufts lying over each other all the way round
    for j in range(4):
        for i in range(34): a = TAU * (i + .5 * (j % 2)) / 34 + R.gauss(0, .05); r0 = (.115 + .030 * j, .095 + .024 * j); y = 1.515 - .034 * j; p = V(math.sin(a) * r0[0], y, -.115 + math.cos(a) * r0[1]); q = p + V(math.sin(a) * .050, -.058 - .02 * R.random(), math.cos(a) * .040); P.append(limb(M, 'fur', [cv(*p), cv(*(p.lerp(q, .5) + V(0, .010, 0))), cv(*q)], [.017, .014, .002], 6, .25, i + j * 40))
    return K.done(P, 'a toll-man’s hat', dir=(-.4, -1, .05))


def shard(M, a, b, r, m='ice', seed=1, n=6):
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); X = d.orthogonal().normalized(); Y = d.cross(X); R = random.Random(seed); k = [R.uniform(.7, 1.25) for _ in range(n)]
    return C.loft('sh', [[cv(*(a.lerp(b, t) + (X * math.cos(q * TAU / n) + Y * math.sin(q * TAU / n)) * r * w * k[q])) for q in range(n)] for t, w in ((0, .9), (.55, 1.), (.82, .62), (1, .03))], M[m], cap_start=True, cap_end=True, smooth=False)


def hw_m_frost():
    """a man who froze where he stood: rime over the skull, a beard of icicles, plates of ice grown out of his shoulders and down his back"""
    M = Lz(); R = random.Random(6); P = [G.skull(M, 'icew', 1.655, 1.776, .010, lambda p: p.z > .0 and p.y < 1.685, wob=.022)]
    for i in range(17): a = -.95 + 1.9 * i / 16; p = G.on(1.560 + .010 * R.random(), a, .004); P.append(shard(M, p + V(0, .012, 0), p + V(0, -.05 - .10 * R.random() * math.cos(a), .008), .0072, 'ice', i))
    for i in range(12): a = -1.1 + 2.2 * i / 11; p = G.on(1.690, a, .010); P.append(shard(M, p + V(0, .010, 0), p + V(0, -.022 - .02 * R.random(), .003), .0050, 'ice', 60 + i))
    for s in (-1, 1):
        for i in range(15): a = R.uniform(-1.2, 1.4); p = V(s * R.uniform(.10, .235), 1.425 - .05 * R.random(), -.145 + R.gauss(0, .045)); q = p + V(s * R.uniform(.01, .09), R.uniform(.05, .20), -R.uniform(.0, .10)); P.append(shard(M, p, q, R.uniform(.012, .026), 'ice' if R.random() < .6 else 'icew', 100 + i + 30 * s))
    for i in range(18): p = V(R.gauss(0, .08), R.uniform(1.15, 1.44), -.245); P.append(shard(M, p, p + V(R.gauss(0, .03), R.uniform(.02, .10), -R.uniform(.05, .15)), R.uniform(.010, .022), 'ice', 200 + i))
    return K.done(P, 'a frozen man', dir=(-.4, -1, .1))


def hw_m_cowl():
    """the Reach ogre: the hide of a white bear pulled over his head and shoulders, tusks through it, a rope of teeth"""
    M = Lz(); R = random.Random(8); P = [G.skull(M, 'fur', 1.575, 1.776, .016, lambda p: p.z > -.035 and p.y < 1.70, wob=.05)]
    for j in range(9):
        for i in range(36):
            a = TAU * (i + .5 * (j % 2)) / 36 + R.gauss(0, .05); f = math.cos(a)
            if j < 5: y = 1.765 - .040 * j; p = G.on(y, a, .012); 
            else: t = (j - 4) / 5; y = 1.520 - .040 * (j - 5); p = V(math.sin(a) * (.12 + .15 * t), y, -.125 + math.cos(a) * (.10 + .10 * t))
            if j < 5 and abs(math.atan2(math.sin(a), f)) < .75 and j > 1: continue
            o = V(math.sin(a), 0, f); q = p + o * R.uniform(.020, .040) + V(0, -.060 - .025 * R.random(), 0); P.append(limb(M, 'fur', [cv(*p), cv(*(p.lerp(q, .45) + o * .012)), cv(*q)], [.018, .015, .002], 5, .25, i + j * 40))
    for s in (-1, 1): P += [bone(M, (s * .085, 1.742, -.060), (s * .205, 1.845, .045), .020, .004, 1, 1.1, .5, (s * .025, -.030, .005), seed=3 + s), bone(M, (s * .060, 1.700, .020), (s * .070, 1.610, .075), .0105, .002, 1, 1.1, .5, (s * .010, -.010, .022), seed=6 + s), ball(M, (s * .072, 1.785, -.100), .024, 'fur', (1, 1, .5))]
    for i in range(17): a = -1.25 + 2.5 * i / 16; p = V(math.sin(a) * .165, 1.405 - .075 * math.cos(a) ** 2, -.13 + math.cos(a) * .135 + .02); P.append(bone(M, p, p + V(0, -.052 - .012 * (i % 3), .010), .0072, .002, 1, 1.1, .5, seed=20 + i, seg=7, n=6))
    return K.done(P, 'the hide of a white bear', dir=(-.4, -1, .1))


def hw_m_visor():
    """a foundryman's face: a curved iron plate with a slit burnt orange behind it, riveted to a scorched leather hood"""
    M = Lz(); P = [G.skull(M, 'hide', 1.49, 1.776, .010, lambda p: p.z > .012 and 1.56 < p.y < 1.70, wob=.006)]
    rows = [[cv(*(lambda q: (q.x * 1.06, y, q.z + .014))(G.on(min(1.74, max(1.56, y)), a, .014))) for a in [-1.02 + 2.04 * i / 26 for i in range(27)]] for y in (1.520, 1.545, 1.575, 1.605, 1.632)]
    top = [[cv(*(lambda q: (q.x * 1.06, y, q.z + .014))(G.on(min(1.74, y), a, .014))) for a in [-1.02 + 2.04 * i / 26 for i in range(27)]] for y in (1.660, 1.685, 1.71, 1.735, 1.752)]
    for r in (rows, top): o = C.loft('v', r, M['iron'], closed=False); C.solidify(o, .005); P.append(o)
    glowr = [[cv(*(lambda q: (q.x, y, q.z + .006))(G.on(y, a, .012))) for a in [-.80 + 1.6 * i / 20 for i in range(21)]] for y in (1.624, 1.668)]; P.append(C.loft('g', glowr, M['coal'], closed=False))
    for y, k in ((1.632, 1), (1.660, 1), (1.520, 1), (1.752, 1)): P.append(C.tube('b', [cv(*(lambda q: (q.x * 1.06, y, q.z + .016))(G.on(min(1.74, max(1.56, y)), a, .015))) for a in [-1.02 + 2.04 * i / 26 for i in range(27)]], radius=.0052, mat=M['trim'], res=2, bevel_res=3))
    for y in (1.555, 1.590, 1.695, 1.725):
        for a in (-.92, .92): q = G.on(y, a, .018); P.append(ball(M, (q.x * 1.06, y, q.z + .016), .0055, 'trim', sub=2))
    P += [at(turned(M, 'hide', [(.115, .055), (.128, .03), (.175, -.03), (.215, -.095), (.212, -.099), (.165, -.035), (.12, .02)], (0, 0, 0), None, 36), cv(0, 1.465, -.118), Matrix.Diagonal((1.05, .86, 1, 1)))]
    return K.done(P, 'a foundryman’s mask', dir=(-.4, -1, .05))


def hw_m_censer():
    """an ember priest: a scorched hood round an iron censer for a face, coals alight behind its piercings"""
    M = Lz(); P = [hood_(M, 'hood', 9)]; n = 40; b = bmesh.new(); R = []
    f = lambda y, a: (lambda q: V(q.x * 1.02, y, q.z + .010))(G.on(max(1.55, y), a, .010))
    for i in range(25): R.append([b.verts.new(cv(*f(1.530 + .0093 * i, -1.05 + 2.1 * j / n))) for j in range(n + 1)])
    for i in range(24):
        for j in range(n):
            y = 1.530 + .0093 * (i + .5); a = -1.05 + 2.1 * (j + .5) / n; x = f(y, a).x
            eye = any(math.hypot((x - s * .034) / 1.5, y - 1.655) < .0115 for s in (-1, 1)); cr = (abs(x) < .0065 and 1.560 < y < 1.625) or (abs(x) < .021 and 1.598 < y < 1.611); dots = 1.69 < y < 1.735 and (i + j) % 4 == 0 and j % 4 == 0; ch = y < 1.60 and abs(x) > .024 and j % 4 == 1 and i % 4 < 3
            if not (eye or cr or dots or ch): b.faces.new((R[i][j], R[i][j + 1], R[i + 1][j + 1], R[i + 1][j]))
    me = bpy.data.meshes.new('ce'); b.to_mesh(me); b.free(); o = bpy.data.objects.new('ce', me); bpy.context.collection.objects.link(o); me.materials.append(M['iron']); C.solidify(o, .004); P.append(o)
    P.append(C.loft('g', [[cv(*(f(y, a) + V(0, 0, -.009))) for a in [-.9 + 1.8 * i / 20 for i in range(21)]] for y in (1.54, 1.58, 1.62, 1.66, 1.70, 1.74)], M['coal'], closed=False))
    for y in (1.533, 1.748): P.append(C.tube('r', [cv(*(f(y, a) + V(0, 0, .002))) for a in [-1.05 + 2.1 * i / 24 for i in range(25)]], radius=.0055, mat=M['trim'], res=2, bevel_res=3))
    for s in (-1, 1): P += [C.tube('ch', [cv(s * (.080 + .05 * t), 1.545 - .20 * t - .05 * math.sin(t * 3), -.03 + .06 * math.sin(t * 2.6)) for t in [i / 10 for i in range(11)]], radius=.0036, mat=M['iron'], res=2, bevel_res=2)]
    return K.done(P, 'an ember priest', dir=(-.4, -1, .05))


# ---- the masters, and what he may take off them
def cap(M, m, y0=1.60, off=.012, brow=1.675, side=.75):
    """a close steel cap down to the brow, long at the cheeks"""
    o = G.skull(M, m, y0 - .06, 1.776, off, lambda p: p.z > -.055 and p.y < brow and abs(p.x) < .052 + .02 * max(0, p.y - 1.6) / .07, thick=.004)
    rim = [G.on(brow, a, off + .002) for a in [-.62 + 1.24 * i / 18 for i in range(19)]]; return [o, C.tube('rim', [cv(*q) for q in rim], radius=.0055, mat=M['trim'], res=2, bevel_res=3)]


def hw_m_tide():
    """Maren's helm: drowned silver, fins of a great fish standing off it with the skin torn between their spines, weed for hair"""
    M = Lz(); P = cap(M, 'steel'); R = random.Random(12)
    for i, (a, L, up) in enumerate([(-1.95, .20, .45), (-1.55, .26, .85), (-1.18, .24, 1.25), (1.18, .24, 1.25), (1.55, .26, .85), (1.95, .20, .45)] + [(math.pi, .22, 1.1)]):
        p = G.on(1.700, a, .010); o = V(math.sin(a), 0, math.cos(a)); tip = p + (o * math.cos(up) + V(0, math.sin(up), 0) + V(0, 0, -.35)) * L; P.append(bone(M, p, tip, .0085, .002, 1, 1.2, .5, tuple(V(0, .02, 0)), 'silver', 8, 8, i))
    side = [(-1.95, .20, .45), (-1.55, .26, .85), (-1.18, .24, 1.25)]
    for s in (-1, 1):                                                    # the skin between the spines, ragged at its edge
        rows = []
        for t in [i / 9 for i in range(10)]:
            row = []
            for q in [j / 14 for j in range(15)]:
                k = q * 2; i = min(1, int(k)); u = k - i; A = [side[i][c] + (side[i + 1][c] - side[i][c]) * u for c in range(3)]; a = -A[0] * s if s > 0 else A[0]; p = G.on(1.700, a, .010); o = V(math.sin(a), 0, math.cos(a)); L = A[1] * (1 - .30 * math.sin(math.pi * u)) * (.96 - .10 * R.random() * (t > .95)); row.append(cv(*(p + (o * math.cos(A[2]) + V(0, math.sin(A[2]), 0) + V(0, 0, -.35)) * L * t + V(0, .02 * math.sin(math.pi * t), 0))))
            rows.append(row)
        o = C.loft('fin', rows, M['weed2'], closed=False); C.solidify(o, .002); P.append(o)
    P += weeds(M, 40, 1.58, 1.68, .22, .55, 21, 1.35, .014, .010) + [ball(M, (0, 1.694, G.on(1.69, 0, .018).z), .0115, 'shell', (1, 1.2, .7))]
    return K.done(P, 'Maren’s helm', dir=(-.4, -1, .05))


def hw_m_glass():
    """Ysolt's crown: a cap of pale steel and a ring of ice grown straight up out of it, tallest at the brow"""
    M = Lz(); P = cap(M, 'steel', off=.010, brow=1.682); R = random.Random(14)
    for i in range(27): a = TAU * i / 27 + R.gauss(0, .04); f = .55 + .45 * math.cos(a); p = G.on(1.700, a, .010); o = V(math.sin(a), 0, math.cos(a)); h = .09 + .17 * f * R.uniform(.7, 1.1) + (.05 if i % 3 == 0 else 0); P.append(shard(M, p + V(0, -.012, 0), p + o * h * .24 + V(0, h, 0), .0100 + .006 * R.random(), 'ice' if i % 4 else 'icew', i))
    for i in range(20): a = R.uniform(-math.pi, math.pi); p = G.on(1.695, a, .014); P.append(shard(M, p, p + V(math.sin(a) * .022, -.018 - .02 * R.random(), math.cos(a) * .022), .0062, 'icew', 60 + i))
    for s in (-1, 1): P += [shard(M, G.on(1.60 - .024 * i, s * (1.28 + .05 * i), .010), G.on(1.60 - .024 * i, s * (1.28 + .05 * i), .010) + V(s * .035, -.075, -.01), .0075, 'ice', 90 + i) for i in range(4)]
    return K.done(P, 'the glass crown', dir=(-.4, -1, .05))


def hw_m_forge():
    """Brannoc's helm: a stove. A riveted drum with a barred door for a face and the fire still in it, two flues over the shoulders"""
    M = Lz(); c = cv(0, 0, -.084); D = Matrix.Diagonal((1.0, 1.16, 1, 1)); at0 = lambda o: at(o, cv(0, 1.500, -.084), D); P = []; n = 48; b = bmesh.new(); R = []
    prof = [(.120, .000), (.124, .02), (.124, .07), (.124, .105), (.124, .13), (.124, .165), (.124, .20), (.124, .235), (.118, .262), (.095, .286), (.060, .300), (.02, .305)]
    for r, z in prof: R.append([b.verts.new((math.sin(TAU * j / n) * r, -math.cos(TAU * j / n) * r, z)) for j in range(n)])
    for i in range(len(prof) - 1):
        for j in range(n):
            a = math.atan2(math.sin(TAU * (j + .5) / n), math.cos(TAU * (j + .5) / n))
            if abs(a) < .60 and .07 <= prof[i][1] < .195: continue
            b.faces.new((R[i][j], R[i][(j + 1) % n], R[i + 1][(j + 1) % n], R[i + 1][j]))
    b.faces.new(R[-1]); me = bpy.data.meshes.new('st'); b.to_mesh(me); b.free(); o = bpy.data.objects.new('st', me); bpy.context.collection.objects.link(o); me.materials.append(M['steel']); C.solidify(o, .006)
    for q in me.polygons: q.use_smooth = True
    P.append(at0(o)); arcz = lambda r, z, a0=.62: [(math.sin(a) * r, -math.cos(a) * r, z) for a in [-a0 + 2 * a0 * i / 16 for i in range(17)]]
    P.append(at0(C.loft('fire', [arcz(.108, z, .66) for z in (.066, .10, .15, .204)], M['coal'], closed=False)))
    for z in (.070, .200): P.append(at0(C.tube('fr', arcz(.127, z, .66), radius=.0085, mat=M['trim'], res=2, bevel_res=3)))
    for a in (-.62, -.40, -.20, 0, .20, .40, .62): P.append(at0(C.tube('bar', [(math.sin(a) * .127, -math.cos(a) * .127, z) for z in (.066, .10, .135, .17, .204)], radius=.0060 if abs(a) < .6 else .0085, mat=M['iron'], res=2, bevel_res=3)))
    P.append(at0(C.tube('mid', arcz(.129, .135, .62), radius=.0060, mat=M['iron'], res=2, bevel_res=3)))
    for z in (.012, .238):
        P.append(at0(turned(M, 'trim', [(.125, z - .013), (.131, z - .011), (.131, z + .011), (.125, z + .013)], (0, 0, 0), None, 48)))
        for j in range(20): P.append(at0(at(turned(M, 'trim', [(0, .0065), (.004, .005), (.0058, 0)], (0, 0, 0), None, 9), (math.sin(TAU * j / 20) * .131, -math.cos(TAU * j / 20) * .131, z), RZ(math.degrees(TAU * j / 20)) @ RX(90))))
    for s in (-1, 1): P += [C.tube('flue', [cv(s * .085, 1.735, -.150), cv(s * .135, 1.790, -.190), cv(s * .165, 1.875, -.205), cv(s * .170, 1.965, -.205)], radius=.027, mat=M['iron'], res=8, bevel_res=5)] + [at(turned(M, 'trim', [(.026, 0), (.034, .002), (.034, .018), (.026, .020), (.022, .018), (.022, .002)], (0, 0, 0), None, 20), cv(s * .170, 1.955 - .075 * k, -.205)) for k in (0, 1)] + [at(turned(M, 'coal', [(0, .004), (.021, .003), (.022, 0)], (0, 0, 0), None, 14), cv(s * .170, 1.958, -.205))]
    return K.done(P, 'Brannoc’s helm', dir=(-.4, -1, .05))


def crownring(M):
    """the crown of the bone king: a band of old gold set with finger bones and teeth, standing like a stockade"""
    P = [C.tube('ring', [cv(*G.on(1.706, a, .016)) for a in [TAU * i / 48 for i in range(48)]], radius=.0085, mat=M['trim'], res=2, bevel_res=3, closed=True), C.tube('ring', [cv(*G.on(1.690, a, .016)) for a in [TAU * i / 48 for i in range(48)]], radius=.0055, mat=M['trim'], res=2, bevel_res=3, closed=True)]
    for i in range(22): a = TAU * i / 22; p = G.on(1.695, a, .020); o = V(math.sin(a), 0, math.cos(a)); h = (.17 if i % 2 == 0 else .10) * (1 + .22 * math.cos(a)); q = p + o * h * .16 + V(0, h, 0); m = p.lerp(q, .52); P += [bone(M, p, m, .0082, .0070, .72, 1.3, 1.4, m='bn', seg=8, n=8, seed=i), bone(M, m, q, .0068, .0035, .75, 1.4, 1., m='bn', seg=8, n=8, seed=40 + i)]
    return P


def hw_m_bonecrown(): M = Lz(); return K.done(crownring(M), 'the bone king’s crown', dir=(-.4, -1, .2))
def hw_m_marrow(): M = Lz(); return K.done(cap(M, 'steel') + crownring(M), 'a steel cap in the bone king’s crown', dir=(-.4, -1, .05))


# ---------------------------------------------------------------- arms
def pole(M, z0, z1, r=.0165, m='wood'): return turned(M, m, [(0, z0), (r * .85, z0), (r, z0 + (z1 - z0) * .3), (r, z0 + (z1 - z0) * .7), (r * .9, z1), (0, z1)], (0, 0, 0), None, 16)
def wrap_(M, z0, z1, r, n=9, m='net'): return C.tube('wr', [(math.cos(t * TAU * n) * r, math.sin(t * TAU * n) * r, z0 + (z1 - z0) * t) for t in [i / (n * 10) for i in range(n * 10 + 1)]], radius=.0028, mat=M[m], res=1, bevel_res=2)


def plate(M, m, out, t, bev=.35):
    """a flat of steel cut to an outline in the y-z plane, thin at its edge"""
    n = len(out); cy = sum(p[0] for p in out) / n; cz = sum(p[1] for p in out) / n; rows = []
    for x, f in ((-t * .5, 1 - bev), (-t * .08, 1.), (t * .08, 1.), (t * .5, 1 - bev)): rows.append([(x, cy + (y - cy) * f, cz + (z - cz) * f) for y, z in out])
    o = C.loft('pl', rows, M[m], smooth=False); b = bmesh.new(); b.from_mesh(o.data); b.verts.ensure_lookup_table()
    for r in (0, 3): f = b.faces.new([b.verts[r * n + i] for i in range(n)] if r else [b.verts[i] for i in range(n)][::-1]); f.material_index = 0
    bmesh.ops.triangulate(b, faces=[f for f in b.faces if len(f.verts) > 4]); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); return o


def hw_eelspear():
    M = Lz(); P = [pole(M, -.98, 1.02, .0155), wrap_(M, .86, 1.0, .018), wrap_(M, -.12, .12, .0168, 12)]
    for s in (-1, 0, 1):
        L = .30 if s == 0 else .25; y = s * .052; P.append(C.tube('t', [(0, 0, .98), (0, y * .9, 1.04), (0, y, 1.12), (0, y, 1.0 + L)], radius=.0062, mat=M['iron'], res=4, bevel_res=3)); P.append(at(turned(M, 'iron', [(.0062, 0), (.0068, .01), (.0005, .055)], (0, 0, 0), None, 8), (0, y, 1.0 + L - .004)))
        P += [C.tube('b', [(0, y, 1.0 + L - .045 * k), (0, y + q * .013, 1.0 + L - .045 * k - .022)], radius=.0030, mat=M['iron'], res=1, bevel_res=2) for k in (0, 1) for q in ((-1, 1) if s == 0 else (-s,))]
    return K.done(P, 'an eel spear', dir=(1, -.4, .1))


def hw_halberd():
    M = Lz(); ax = [(-.015, .86), (-.055, .84), (-.135, .80), (-.175, .775), (-.195, .86), (-.190, .945), (-.165, 1.025), (-.125, 1.0), (-.055, .965), (-.015, .955)]; bk = [(.015, .90), (.045, .905), (.120, .885), (.150, .845), (.125, .930), (.050, .950), (.015, .945)]
    P = [pole(M, -.95, .86, .0165), plate(M, 'steel', ax, .013, .16), plate(M, 'steel', bk, .012, .18), box(M, 'steel', (.040, .044, .17), (0, 0, .90), .006, 2), blade(M, .97, .34, .040, .014, 0, 'steel', .28, .85)] + [box(M, 'steel', (.006, .030, .34), (s * .0165, 0, .68), .002, 1) for s in (-1, 1)] + [at(turned(M, 'trim', [(0, .006), (.004, .005), (.006, 0)], (0, 0, 0), None, 9), (.0195, 0, z), RY(90)) for z in (.56, .66, .76)] + [wrap_(M, -.12, .14, .0178, 13)]
    return K.done(P, 'a toll-man’s halberd', dir=(1, -.4, .1))


def hw_treeclub():
    """a young pine torn up by the roots; he holds it by the thin end"""
    M = Lz(); R = random.Random(3); P = [limb(M, 'logw', [(0, 0, -.30), (.004, 0, 0), (0, .01, .35), (.012, 0, .70), (0, -.01, 1.0), (0, 0, 1.16)], [.026, .029, .043, .060, .080, .072], 16, .16, 4), wrap_(M, -.16, .14, .031, 9)]
    for i in range(17): a = R.random() * TAU; z = R.uniform(.92, 1.18); d = V(math.cos(a), math.sin(a), R.uniform(-.1, .5)); p = V(0, 0, z) + d * .05; L = R.uniform(.09, .24); P.append(limb(M, 'logw', [tuple(p), tuple(p + d * L * .55 + V(0, 0, .02)), tuple(p + d * L + V(R.gauss(0, .03), R.gauss(0, .03), -.03))], [.021, .014, .004], 7, .22, i))
    for i in range(11): a = R.random() * TAU; z = R.uniform(.25, .85); d = V(math.cos(a), math.sin(a), .5); r = .035 + .03 * z; P.append(limb(M, 'logw', [tuple(V(0, 0, z) + d * r * .6), tuple(V(0, 0, z) + d * (r + .045))], [.013, .009], 6, .2, 50 + i))
    P.append(at(boulder(M, 'rock', (.075, .070, .085), 6, 3, .35, .5, -1), (.03, .03, 1.10))); return K.done(P, 'a torn-up pine', dir=(1, -.5, .1))


def hw_poker():
    M = Lz(); P = [pole(M, -.30, .82, .0125, 'iron'), at(turned(M, 'iron', [(.0, -.03), (.022, -.022), (.028, 0), (.022, .022), (0, .03)], (0, 0, 0), None, 14), (0, 0, -.31)), wrap_(M, -.22, .10, .0142, 14, 'hide'), turned(M, 'coal', [(.0128, .80), (.0150, .84), (.0140, .96), (.0100, 1.03), (.0, 1.06)], (0, 0, 0), None, 12), C.tube('hk', [(0, -.010, .92), (0, -.052, .935), (0, -.082, .965), (0, -.088, 1.01)], radius=.0088, mat=M['coal'], res=4, bevel_res=3, taper=None)]
    return K.done(P, 'a furnace poker, hot', dir=(1, -.4, .1))


def hw_sledge():
    M = Lz(); hd = [turned(M, 'iron', [(0, -.185), (.062, -.183), (.074, -.165), (.074, -.120), (.058, -.095), (.058, .095), (.074, .120), (.074, .165), (.062, .183), (0, .185)], (0, 0, .74), RX(90), 8)]
    return K.done(hd + [pole(M, -.52, .80, .0205), box(M, 'steel', (.13, .05, .05), (0, 0, .74), .006, 1), wrap_(M, -.34, .10, .0225, 16, 'hide')] + [at(turned(M, 'trim', [(.0605, -.012), (.066, -.010), (.066, .010), (.0605, .012)], (0, 0, 0), None, 20), (0, s * .088, .74), RX(90)) for s in (-1, 1)], 'a casting-floor sledge', dir=(1, -.4, .1))


def hw_censerstaff():
    """an iron staff with a crook, a basket of live coals swinging in it"""
    M = Lz(); P = [pole(M, -.95, .92, .0145, 'iron'), C.tube('cr', [(0, 0, .90), (0, .015, 1.02), (0, -.03, 1.13), (0, -.12, 1.15), (0, -.175, 1.08), (0, -.165, 1.03)], radius=.0125, mat=M['iron'], res=8, bevel_res=4), wrap_(M, -.12, .12, .0162, 11, 'hide'), C.tube('ch', [(0, -.165, 1.03), (0, -.165, .965)], radius=.0036, mat=M['iron'], res=1, bevel_res=2)]
    c = V(0, -.165, .885); P += [at(turned(M, 'iron', [(0, -.075), (.026, -.070), (.050, -.045), (.060, -.012), (.055, -.010), (.046, -.040), (0, -.062)], (0, 0, 0), None, 24), tuple(c)), at(turned(M, 'iron', [(.056, .012), (.050, .040), (.024, .066), (.008, .080), (0, .082)], (0, 0, 0), None, 24), tuple(c))] + [C.tube('b', [tuple(c + V(math.cos(a) * .059, math.sin(a) * .059, -.014)), tuple(c + V(math.cos(a) * .061, math.sin(a) * .061, 0)), tuple(c + V(math.cos(a) * .056, math.sin(a) * .056, .014))], radius=.0042, mat=M['iron'], res=2, bevel_res=2) for a in [TAU * i / 9 for i in range(9)]]
    P += [at(boulder(M, 'coal', (.020, .020, .017), i, 2, .3, .4, -1), tuple(c + V(math.cos(i * 2.4) * .024, math.sin(i * 2.4) * .024, -.018 + .010 * (i % 3)))) for i in range(9)]; return K.done(P, 'a censer staff', dir=(1, -.4, .1))


def hw_bonestaff():
    """thigh bones pinned end to end, a skull on top with a cold light in it"""
    M = Lz(); P = []; g = lambda a, b, r, s: at(bone(M, (0, a, 0), (0, b, 0), r, None, .74, 1.6, 1.7, seed=s), (0, 0, 0)); P += [g(-.92, -.42, .0165, 1), g(-.42, .10, .0165, 2), g(.10, .56, .016, 3), g(.56, .92, .015, 4)] + [wrap_(M, z - .035, z + .035, .024, 4) for z in (-.42, .10, .56)]
    from marches2 import skull as sk
    P += [at(o, (0, .02, .90), RZ(180) @ Matrix.Scale(.80, 4)) for o in sk(M, (0, 0, 0))]; P += [at(boulder(M, 'grave', (.013, .013, .013), 3, 2, .1, 0, -1), (s * .022, .092, .975)) for s in (-1, 1)]
    P += [strand(M, (math.sin(a) * .02, .90, math.cos(a) * .02), .18 + .08 * (i % 3), .008, 'net', i, .03) for i, a in enumerate((0, 1.3, 2.6, 3.9, 5.2))]; return K.done(P, 'a bone priest’s staff', dir=(1, -.4, .1))


def hw_scythe():
    """the bone king's: a haft of spines, a blade as long as a man's arm, set to reap standing"""
    M = Lz(); P = [limb(M, 'bn', [(0, 0, -.62), (0, .012, -.3), (0, 0, 0), (0, -.012, .4), (0, .006, .8), (0, .02, 1.02)], [.017, .0165, .0165, .017, .018, .020], 12, .12, 3)]
    for i in range(15): z = .16 + i * .055; P.append(at(turned(M, 'bn', [(.016, -.010), (.0255, -.007), (.0215, 0), (.0255, .007), (.016, .010)], (0, 0, 0), None, 14), (0, .004 - .010 * math.sin((z - .1) * 3.4), z))); P.append(at(bone(M, (0, 0, 0), (0, .004, -.040), .0052, .003, .9, 1.2, .6, seg=7, n=5, seed=i), (0, .012, z)))
    rows = []; n = 30
    for i in range(n + 1):
        t = i / n; a = math.radians(98 - 92 * t); cy, cz = -.02 - .74 * math.sin(math.radians(90) * t) ** .94, .985 + .11 * math.sin(math.pi * t * .92) - .30 * t ** 2.1; d = V(0, -1, .62 * math.cos(math.pi * t * .92) - 1.0 * t).normalized(); q = V(0, d.z, -d.y); q = -q if q.z > 0 else q; w = .098 * (1 - t ** 2.4) * (.72 + .28 * min(1, t * 5)) + .002; c = V(0, cy, cz); h = .0052 * (1 - .7 * t)
        rows.append([tuple(c + V(-h, 0, 0)), tuple(c + V(-h * 1.1, 0, 0) + q * w * .22), tuple(c + q * w), tuple(c + V(h * 1.1, 0, 0) + q * w * .22), tuple(c + V(h, 0, 0)), tuple(c - q * .008)])
    P.append(C.loft('bl', rows, M['steel'], cap_start=True, cap_end=True, smooth=False)); P += [box(M, 'trim', (.046, .060, .085), (0, .0, .985), .010, 2), wrap_(M, -.12, .13, .0185, 12, 'hide'), at(turned(M, 'trim', [(0, -.02), (.02, -.015), (.024, 0), (.018, .018), (0, .02)], (0, 0, 0), None, 14), (0, 0, -.63))]
    return K.done(P, 'the bone king’s scythe', dir=(1, -.35, .1))


def hw_glaive():
    """Maren's: a long single-edged blade like the fin of something, barnacles down its back"""
    M = Lz(); rows = []; n = 30; R = random.Random(5)
    for i in range(n + 1): t = i / n; z = .86 + .66 * t; b = .030 + .040 * t ** 3.2 * 0 - .085 * t ** 3; e = -.030 - .070 * math.sin(math.pi * min(1, t * 1.15)) ** .8 * (t < .87) - (.070 * math.sin(math.pi * 1) if t >= .87 else 0) - .085 * t ** 2.6 * 0; w0, w1 = b, min(b - .004, -.034 - .062 * math.sin(math.pi * t ** .8) - .055 * t ** 3); h = .0062 * (1 - .6 * t); rows.append([(-h, w0, z), (-h * .9, w0 + (w1 - w0) * .55, z), (0, w1, z), (h * .9, w0 + (w1 - w0) * .55, z), (h, w0, z)])
    P = [C.loft('bl', rows, M['steel'], cap_start=True, cap_end=True, smooth=False), pole(M, -.92, .86, .0165), at(turned(M, 'trim', [(.017, -.09), (.024, -.08), (.021, 0), (.030, .02), (.020, .035)], (0, 0, 0), None, 18), (0, 0, .85)), wrap_(M, -.14, .16, .0178, 14), at(turned(M, 'trim', [(0, -.07), (.012, -.03), (.021, -.01), (.017, .02), (0, .02)], (0, 0, 0), None, 14), (0, 0, -.92))]
    P += [C.tube('sp', [(0, .026, .93 + .085 * k), (0, .062 + .010 * k, .955 + .085 * k), (0, .080 + .010 * k, 1.005 + .085 * k)], radius=.0052, mat=M['silver'], res=3, bevel_res=2) for k in range(4)] + [at(turned(M, 'shell', [(0, .008), (.0035, .009), (.009, 0), (.007, -.003)], (0, 0, 0), None, 9), (R.gauss(0, .002) + (.012 if i % 2 else -.012), R.uniform(-.004, .022), R.uniform(.60, .98)), RY(90 if i % 2 else -90)) for i in range(16)]
    P += [at(strand(M, (0, .84 - .02 * i, 0), .20 + .09 * (i % 3), .009, 'weed', 70 + i, .03), (0, 0, 0)) for i in range(6)]; return K.done(P, 'the tide glaive', dir=(1, -.35, .1))


def hw_firehammer():
    """Brannoc's: an anvil on a rail, a seam of fire through it that never went out"""
    M = Lz(); hd = lambda y0, y1, w, h: box(M, 'iron', (w, y1 - y0, h), (0, (y0 + y1) / 2, .76), .014, 3)
    P = [pole(M, -.58, .86, .0225, 'iron'), hd(-.255, -.045, .200, .235), hd(.045, .200, .165, .195), box(M, 'coal', (.150, .100, .165), (0, 0, .76), .004, 1), box(M, 'steel', (.215, .034, .250), (0, -.238, .76), .008, 2), box(M, 'steel', (.075, .115, .300), (0, 0, .76), .010, 2), wrap_(M, -.40, .12, .0245, 18, 'hide'), at(turned(M, 'trim', [(0, -.045), (.030, -.036), (.036, 0), (.026, .026), (0, .03)], (0, 0, 0), None, 14), (0, 0, -.60))] + [C.loft('horn', [[(math.cos(k * TAU / 14) * r, y, .775 + math.sin(k * TAU / 14) * r * .9 + dz) for k in range(14)] for y, r, dz in ((.195, .072, 0), (.25, .058, .012), (.31, .036, .024), (.365, .008, .036))], M['iron'], cap_end=True)]
    for x in (-1, 1):
        for y, z in ((-.21, .69), (-.21, .83), (-.09, .69), (-.09, .83), (.15, .70), (.15, .82)): P.append(at(turned(M, 'trim', [(0, .011), (.007, .009), (.011, 0)], (0, 0, 0), None, 10), (x * (.100 if y < 0 else .083), y, z), RY(90 * x)))
        P.append(C.tube('seam', [(x * .1015, -.235, .73), (x * .1015, -.19, .775), (x * .1015, -.14, .745), (x * .1015, -.09, .79), (x * .1015, -.05, .76)], radius=.0045, mat=M['coal'], res=2, bevel_res=2))
    return K.done(P, 'the fire-keeper’s hammer', dir=(1, -.4, .1))


def hw_glassblade():
    """Ysolt's: a blade of clear ice round a wire of steel, frost climbing the guard"""
    M = Lz(); R = random.Random(9); P = [blade(M, .07, 1.02, .070, .024, .0, 'ice', .20, .70), blade(M, .06, .90, .016, .027, .0, 'steel', .10, .6)] + hilt(M, -.10, .06, .0150, 13) + pommel(M, -.118, .027)
    c = lambda p, q, r, s, m='ice': P.append(C.loft('q', [[tuple(Vector(p).lerp(Vector(q), t) + (V(1, 0, 0) * math.cos(k * TAU / 5) + (Vector(q) - Vector(p)).normalized().cross(V(1, 0, 0)) * math.sin(k * TAU / 5)) * r * w) for k in range(5)] for t, w in ((0, .9), (.5, 1), (.85, .5), (1, .04))], M[m], cap_start=True, cap_end=True, smooth=False))
    for s in (-1, 1):
        c((0, 0, .062), (0, s * .165, .105), .0155, s, 'steel')
        for i in range(6): y = s * (.02 + .022 * i); c((R.gauss(0, .004), y, .068 + .005 * i), (R.gauss(0, .014), y + s * .018 * R.random(), .115 + .075 * R.random()), .0075, i, 'ice' if i % 2 else 'icew')
    return K.done(P, 'the glass blade', dir=(1, -.4, .1))


BUILDERS = {k: v for k, v in globals().items() if k.startswith('hw_') and callable(v) and getattr(v, '__module__', '') == __name__}
if __name__ == '__main__':
    C.run(BUILDERS)
