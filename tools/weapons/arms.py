"""What a sim can carry (src/bag.js ITEMS; owner, 2026-12-22: "I want a weapon wheel like GTA", 2026-12-25: two long guns, one in the hands, one slung on the back).
    .tools/blender.sh -b -t 3 --python tools/weapons/arms.py -- all | g_ranger m_bat ...
Game props of our own design with our own makers' marks (Halloran, Brannock, Kestrel): outside shapes only. Metres. The muzzle points to -Y (the game's
+Z), up is +Z, and the origin is where the trigger hand closes on the grip; anchors say where the other hand, the muzzle, the ejected case and the sling go.
Output assets/models/arms/<id>.glb + _lod + catalog.json, previews out/arms/.
"""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'interiors'))
import bpy, bmesh
import common as C
from mathutils import Matrix, Vector
C.OUT_DIR = os.path.join(C.ROOT, 'assets', 'models', 'arms')
C.PREVIEW_DIR = os.path.join(C.ROOT, 'scratch', 'office-look3', 'out', 'arms')
C.CATALOG = os.path.join(C.OUT_DIR, 'catalog.json')
TAU = math.pi * 2
MK = {
    'blue': lambda: C.pbr('arm_blued', asset='Metal032', tint=(.045, .05, .058), mix=.85, rough=.3, metal=.95, normal=.25),
    'park': lambda: C.pbr('arm_matt', asset='Metal032', tint=(.055, .056, .055), mix=.9, rough=.55, metal=.7, normal=.45),
    'poly': lambda: C.pbr('arm_polymer', asset='Concrete034', tint=(.028, .029, .03), mix=.96, rough=.62, normal=.35),
    'tan': lambda: C.pbr('arm_tan', asset='Concrete034', tint=(.33, .26, .17), mix=.95, rough=.62, normal=.35),
    'steel': lambda: C.pbr('arm_steel', asset='Metal032', tint=(.62, .62, .60), mix=.8, rough=.28, metal=1.0, normal=.3),
    'wood': lambda: C.pbr('arm_walnut', asset='Wood051', tint=(.20, .085, .035), mix=.55, rough=.38, normal=.5),
    'ash': lambda: C.pbr('arm_ash', asset='Wood051', tint=(.62, .42, .22), mix=.55, rough=.4, normal=.4),
    'brass': lambda: C.pbr('arm_brass', color=(.72, .49, .18), rough=.25, metal=1.0, rough_tex=False, normal_tex=False),
    'rub': lambda: C.pbr('arm_rubber', color=(.018, .018, .019), rough=.85, rough_tex=False, normal_tex=False),
    'glass': lambda: C.pbr('arm_glass', color=(.03, .05, .11), rough=.04, metal=.5, coat=1.0, rough_tex=False, normal_tex=False),
    'red': lambda: C.pbr('arm_red', color=(.55, .02, .015), rough=.35, rough_tex=False, normal_tex=False),
    'white': lambda: C.pbr('arm_white', color=(.8, .8, .77), rough=.4, rough_tex=False, normal_tex=False),
    'navy': lambda: C.pbr('arm_navy', color=(.012, .017, .034), rough=.82, normal_tex=False, rough_tex=False),
    'patent': lambda: C.pbr('arm_patent', color=(.008, .008, .009), rough=.12, coat=1.0, normal_tex=False, rough_tex=False),
    'canvas': lambda: C.pbr('arm_canvas', color=(.035, .038, .042), rough=.9, normal_tex=False, rough_tex=False),
    'lit': lambda: C.pbr('lit_torch', color=(1, .96, .86), rough=.2, emit=(1.0, .95, .82), emit_strength=2.0, rough_tex=False, normal_tex=False),
}


class M(dict):
    def __missing__(self, k):
        self[k] = MK[k]()
        return self[k]


def plate(m, pts, w, bev=.0015, x=0.0, segs=2, uv=.12):
    """a side outline (y, z) given its width across x, every edge broken: slides, frames, receivers, stocks"""
    bm = bmesh.new()
    a = [bm.verts.new((x - w / 2, y, z)) for y, z in pts]
    b = [bm.verts.new((x + w / 2, y, z)) for y, z in pts]
    n = len(pts)
    bm.faces.new(a)
    bm.faces.new(b[::-1])
    for i in range(n):
        bm.faces.new((a[i], b[i], b[(i + 1) % n], a[(i + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('plate')
    bm.to_mesh(me)
    bm.free()
    me.materials.append(m)
    o = C.link(bpy.data.objects.new('plate', me))
    C.uv_box(o, uv)
    if bev:
        C.bevel(o, bev, segs)
    return o


def arc(cy, cz, r, a0, a1, n=6):
    return [(cy + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cz + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]


def bar(m, prof, y0, z=0.0, x=0.0, segs=28):
    """turned round a line along the barrel: prof = [(radius, distance forward of y0)]"""
    o = C.lathe('bar', prof, segs=segs, mat=m)
    o.data.transform(Matrix.Translation((x, y0, z)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    return o


def cross(m, r, w, y, z, segs=20, x=0.0):
    o = C.lathe('pin', [(0, -w / 2), (r * .85, -w / 2), (r, -w / 2 + r * .15), (r, w / 2 - r * .15), (r * .85, w / 2), (0, w / 2)], segs=segs, mat=m)
    o.data.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.pi / 2, 4, 'Y'))
    return o


def box(m, size, loc, b=.001, rx=0.0):
    o = C.rbox('b', size, (0, 0, 0), m, bev=b, segs=2, uv=.12)
    o = C.apply_mods(o)
    o.data.transform(Matrix.Translation(loc) @ Matrix.Rotation(math.radians(rx), 4, 'X'))
    return o


def hollow(m, r, wall, L, y0, z, segs=28):
    return bar(m, [(r - wall, .012), (r - wall, L - .001), (r - wall * .5, L), (r, L - .0015), (r, 0), (r - wall, 0)], y0, z, segs=segs)


def guard(m, y0, y1, z0, z1, w=.009, t=.0032):
    """the trigger guard and the trigger in it"""
    P = [(y1, z1), (y1 + .002, (z0 + z1) / 2), (y1 - .006, z0 + .004), ((y0 + y1) / 2, z0), (y0 + .008, z0 + .003), (y0, (z0 + z1) / 2), (y0 - .001, z1)]
    g = C.tube('guard', [(0, y, z) for y, z in P], radius=t, mat=m, res=6, bevel_res=2)
    c = (y0 + y1) / 2 + .004
    return [g, plate(m, [(c + .004, z1 + .002), (c - .003, z1 + .002), (c - .006, z1 - .012), (c - .010, z1 - .020), (c - .007, z1 - .021), (c - .001, z1 - .012)], .006, .0008)]


def grip(m, top, bot, front, back, lean, w, ribs=9, m2=None):
    """a pistol grip: an oval that leans back, its strap ribbed"""
    R = []
    for i in range(11):
        u = i / 10
        z = top + (bot - top) * u
        yc = (front + back) / 2 + lean * u
        d = (back - front) / 2 * (1 + .06 * math.sin(math.pi * u * 1.2) - .05 * math.sin(math.pi * 2 * u))
        R.append([(w / 2 * math.copysign(abs(math.cos(a)) ** .7, math.cos(a)), yc + d * math.copysign(abs(math.sin(a)) ** .85, math.sin(a)), z) for a in [TAU * j / 28 for j in range(28)]])
    P = [C.loft('grip', R, m, cap_start=True, cap_end=True)]
    for i in range(ribs):
        u = .16 + .72 * i / (ribs - 1)
        z = top + (bot - top) * u
        yc = (front + back) / 2 + lean * u
        for s in (-1, 1):
            P.append(box(m2 or m, (.0016, (back - front) * .62, .0022), (s * (w / 2 - .0002), yc, z), .0005))
    return P


def rail(m, y0, y1, z, w=.021, h=.006):
    n = max(1, round((y1 - y0) / .01))
    return [box(m, (w * .8, y1 - y0, h * .5), (0, (y0 + y1) / 2, z + h * .25), .0005)] + [box(m, (w, .0052, h * .62), (0, y0 + (i + .5) * (y1 - y0) / n, z + h * .72), .0006) for i in range(n)]


def slits(m, y0, y1, n, z0, z1, w, lean=0.0):
    """serrations: shallow dark cuts on both sides"""
    return [plate(m, [(y, z0), (y + .0014, z0), (y + .0014 + lean, z1), (y + lean, z1)], w, 0) for y in [y0 + (y1 - y0) * i / (n - 1) for i in range(n)]]


def mark(txt, m, size, y, z, x):
    """the maker's name along one side"""
    cu = bpy.data.curves.new('mark', 'FONT')
    cu.body, cu.size, cu.extrude, cu.align_x, cu.align_y, cu.resolution_u = txt, size, .0002, 'CENTER', 'CENTER', 2
    cu.materials.append(m)
    o = C.apply_mods(C.link(bpy.data.objects.new('mark', cu)))
    s = 1 if x > 0 else -1
    o.data.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(s * math.pi / 2, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    return o


def out(P, desc, **a):
    q = lambda p: [round(v, 4) for v in C.blender_to_gltf(p)]
    return P, desc, {k: v for k, v in a.items()}, {'_keep_origin': True, **{k: q(v) for k, v in a.items()}}, {'dir': (1, -.35, .32), 'zoom': 1.0}


# ------------------------------------------------------------------ handguns
def pistol(k, name, maker, L, slide, frame, gm, hz=.030, lean=.030, extra=None, gripw=.030, mag=.004):
    """k = height of the bore over the hand"""
    y1, y0 = .034, .034 - L
    zt, zb = k + .012, k - .012
    P = [plate(slide, [(y0 + .004, zb), (y1, zb), (y1 + .002, zb + .004), (y1, zt - .002), (y1 - .004, zt), (y0 + .006, zt), (y0, zt - .008), (y0, zb + .003)], .0255, .0026, segs=3)]
    P += slits(gm['cut'], y1 - .034, y1 - .008, 7, zb + .003, zt - .004, .0262, .003) + slits(gm['cut'], y0 + .014, y0 + .030, 5, zb + .003, zt - .006, .0262, .003)
    P += [box(gm['cut'], (.0125, .040, .0016), (.0062, y0 + L * .47, zt - .0002), .0004), box(gm['bar'], (.0112, .036, .002), (.0060, y0 + L * .47, zt - .0006), .0006)]
    P += [hollow(gm['bar'], .0072, .0022, .02, y0 + .0165, k, 24), bar(gm['bar'], [(0, 0), (.0038, 0), (.0042, .004), (0, .0045)], y0 + .003, k - .0135)]
    # frame: dust cover, rail, guard, tang
    P += [plate(frame, [(y0 + .012, zb - .001), (y1 - .002, zb - .001), (y1 + .014, zb - .001), (y1 + .019, zb - .008), (y1 + .010, zb - .016), (-.022, zb - .020), (y0 + .012, zb - .014)], .0245, .002)]
    P += [box(gm['cut'], (.0252, .003, .003), (0, y0 + .030 + i * .011, zb - .011), .0004) for i in range(2)] + guard(frame, -.068, -.022, zb - .047, zb - .017)
    P += grip(frame, zb - .008, -.070, -.024, .022, lean, gripw, 10, gm['grip'])
    P += [box(gm['mag'], (gripw * .9, .046, .008), (0, -.001 + lean, -.0735), .002)]
    # sights, slide stop, takedown pin, magazine button
    P += [box(gm['cut'], (.0032, .008, .005), (0, y0 + .012, zt + .002), .0007), box(gm['cut'], (.018, .009, .006), (0, y1 - .010, zt + .0022), .0008), box(gm['bar'], (.0034, .0094, .004), (0, y1 - .010, zt + .0046), 0)]
    P += [box(gm['dot'], (.0014, .0005, .0014), (x, y1 - .0053, zt + .0032), 0) for x in (-.006, .006)]
    P += [box(gm['cut'], (.0275, .026, .0038), (0, -.012, zb - .006), .001), cross(gm['cut'], .0028, .0275, -.052, zb - .007), cross(gm['cut'], .0036, .0285, -.0225, zb - .027)]
    P += [mark(maker.upper(), gm['ink'], .0052, y0 + L * .42, k - .001, s * .01285) for s in (-1, 1)] + (extra or [])
    return out(P, name, muzzle=(0, y0, k), off=(0, -.03, -.03), eject=(.012, y0 + L * .47, zt))


def g_vesper():
    m = M()
    return pistol(.052, 'Vesper 9', 'Halloran', .186, m['blue'], m['poly'], {'cut': m['rub'], 'bar': m['steel'], 'mag': m['poly'], 'grip': m['rub'], 'ink': m['white'], 'dot': m['white']})


def g_stagg():
    m = M()
    ham = [plate(m['blue'], [(.036, .050), (.047, .058), (.050, .054), (.044, .043), (.036, .040)], .008, .0012), cross(m['steel'], .0042, .0285, .012, .010), cross(m['steel'], .0042, .0285, .028, -.052)]
    return pistol(.054, 'Stagg .45', 'Brannock', .218, m['steel'], m['steel'], {'cut': m['rub'], 'bar': m['blue'], 'mag': m['steel'], 'grip': m['wood'], 'ink': m['blue'], 'dot': m['red']}, lean=.024, gripw=.029,
                  extra=ham + [plate(m['wood'], [(-.018 + .006, .018), (.022, .018), (.041, -.062), (.004, -.062)], .0325, .004, segs=3)])


def g_sheriff():
    m = M()
    k, S, B = .058, m['steel'], m['blue']
    P = [hollow(S, .0092, .0036, .152, -.066, k), plate(S, [(-.066, k + .008), (-.214, k + .008), (-.214, k + .0135), (-.066, k + .0135)], .008, .001), plate(S, [(-.066, k - .012), (-.150, k - .012), (-.158, k - .020), (-.154, k - .0255), (-.066, k - .0255)], .014, .002)]
    P += slits(m['rub'], -.205, -.075, 27, k + .0128, k + .0138, .0062)
    # the cylinder, fluted, with its cases showing at the back
    R, y0, y1 = .0205, -.062, -.020
    rings = []
    for y, g in ((y0, .85), (y0 + .003, 1), (y0 + .024, 1), (y0 + .030, 1), (y1, 1)):
        f = 1 if y < y0 + .024 else 0
        rings.append([((R * g - f * .0042 * max(0, math.cos(6 * a)) ** 4) * math.cos(a), y, k - .012 + (R * g - f * .0042 * max(0, math.cos(6 * a)) ** 4) * math.sin(a)) for a in [TAU * j / 96 for j in range(96)]])
    P += [C.loft('cyl', rings, S, cap_start=True, cap_end=True)]
    for i in range(6):
        a = TAU * i / 6 + TAU / 12
        P += [bar(m['brass'], [(0, 0), (.0056, 0), (.0060, .0012), (.0056, .0025), (0, .0025)], y1 + .0026, k - .012 + .0125 * math.sin(a), .0125 * math.cos(a), 18), bar(m['rub'], [(0, 0), (.0046, 0), (.0046, .0006), (0, .0006)], y0 + .0003, k - .012 + .0125 * math.sin(a), .0125 * math.cos(a), 18)]
    # frame round it
    P += [plate(S, [(-.070, k + .013), (-.012, k + .013), (.004, k + .006), (.012, k - .010), (.010, k - .034), (-.018, k - .050), (-.060, k - .040), (-.070, k - .034), (-.070, k - .029), (-.0615, k - .034), (-.019, k - .034), (-.0165, k - .030), (-.0165, k + .006), (-.019, k + .0092), (-.0615, k + .0092), (-.0625, k + .004), (-.070, k + .004)], .020, .0016)]
    P += guard(S, -.068, -.018, k - .078, k - .046) + grip(m['wood'], k - .030, -.066, -.012, .026, .034, .030, 6, m['wood'])
    P += [plate(B, [(.002, k + .004), (.014, k + .022), (.026, k + .026), (.027, k + .022), (.018, k + .014), (.010, k - .006)], .008, .0014), plate(m['red'], [(-.205, k + .0135), (-.190, k + .0135), (-.202, k + .022), (-.206, k + .022)], .003, .0005), box(B, (.014, .010, .005), (0, -.014, k + .0155), .0008)]
    P += [cross(m['brass'], .0052, .0312, .010, -.004), mark('BRANNOCK', B, .006, -.115, k - .019, .00715), mark('MARSHAL', B, .006, -.115, k - .019, -.00715)]
    return out(P, 'Marshal six-shooter', muzzle=(0, -.218, k), off=(0, -.03, -.03), eject=(.02, -.03, k))


# ------------------------------------------------------------------ long guns
def swivel(m, y, z):
    o = C.tube('sw', [(0, y - .011, z), (0, y - .009, z - .012), (0, y + .009, z - .012), (0, y + .011, z)], radius=.0018, mat=m, res=5, bevel_res=2)
    return [o, box(m, (.007, .026, .005), (0, y, z + .002), .001)]


def g_ranger():
    m = M()
    k, A, B, G = .066, m['park'], m['blue'], m['poly']
    # receiver: upper and lower with their split line, magazine well, the hump behind
    P = [plate(A, [(.055, k - .010), (.055, k + .019), (.050, k + .024), (-.150, k + .024), (-.156, k + .018), (-.156, k - .010)], .034, .003, segs=3),
         plate(A, [(.062, k - .011), (.066, k - .020), (.050, k - .034), (.030, k - .040), (-.052, k - .040), (-.058, k - .064), (-.128, k - .064), (-.132, k - .036), (-.156, k - .030), (-.156, k - .011)], .030, .0024, segs=3)]
    P += rail(A, -.156, .055, k + .023) + guard(A, -.056, -.002, k - .074, k - .042)
    P += [box(m['rub'], (.0012, .064, .017), (.0172, -.085, k + .004), .0004), box(B, (.002, .058, .012), (.0174, -.083, k + .004), .0006), plate(A, [(-.040, k + .002), (-.052, k + .012), (-.054, k - .002), (-.046, k - .004)], .043, .001, x=.004)]
    P += [cross(B, .0048, .0375, -.030, k - .022), cross(B, .0032, .033, .046, k - .020), cross(B, .0032, .033, -.146, k - .020), cross(B, .0036, .036, -.066, k - .030), box(B, (.034, .013, .004), (.001, .004, k - .021), .001)]
    P += grip(G, k - .038, -.066, -.022, .024, .030, .031, 10, m['rub'])
    # the curved magazine, ribbed
    R = []
    for i in range(13):
        u = i / 12
        a = math.radians(-4 - 20 * u)
        yc, zc = -.093 - .150 * (1 - math.cos(a)) * 1.5 - .004 * u - .022 * u * u, k - .052 - .138 * u
        c, s = math.cos(a), math.sin(a)
        R.append([(x, yc + d * c, zc - d * s) for x, d in ((-.0112, -.029), (-.0118, -.024), (-.0118, .027), (-.0104, .030), (.0104, .030), (.0118, .027), (.0118, -.024), (.0112, -.029))])
    P += [C.loft('mag', R, G, cap_start=True, cap_end=True, smooth=False)]
    for i in range(3, 12, 1):
        q = R[i]
        P.append(C.poly_tube('rib', [((v[0]) * 1.03, v[1], v[2]) for v in q], .0011, G, sides=5))
    # handguard: eight sided with slots, a rail on top, the barrel and its brake
    H = []
    for y in (-.156, -.160, -.392, -.398):
        r = .0235 if y in (-.160, -.392) else .0215
        H.append([(r * math.cos(TAU * (j + .5) / 8), y, k + .001 + r * math.sin(TAU * (j + .5) / 8)) for j in range(8)])
    P += [C.loft('hg', H, A, cap_start=True, cap_end=True, smooth=False)] + rail(A, -.396, -.158, k + .023)
    for i in range(5):
        y = -.185 - i * .044
        for a in (0, 180, 225, 315, 270):
            o = C.softbox('slot', (.002, .030, .0085), radius=.0009, step=.01, mat=m['rub'], uv=0)
            o.data.transform(Matrix.Translation((0, y, k + .001)) @ Matrix.Rotation(math.radians(-a), 4, 'Y') @ Matrix.Translation((.0212, 0, 0)))
            P.append(o)
    P += [hollow(B, .0088, .0045, .118, -.396, k), hollow(B, .0118, .006, .052, -.492, k)] + [box(m['rub'], (.0245, .0045, .010), (0, -.505 - i * .010, k), .001) for i in range(3)]
    # buffer tube, the stock on it, its rubber pad
    P += [bar(A, [(0, 0), (.0150, 0), (.0150, .150), (.0175, .150), (.0175, .158), (0, .158)], .205, k + .003),
          plate(G, [(.100, k - .012), (.100, k + .022), (.250, k + .023), (.262, k + .016), (.262, k - .098), (.250, k - .104), (.236, k - .098), (.190, k - .028), (.165, k - .018)], .034, .005, segs=3),
          plate(m['rub'], [(.262, k + .020), (.274, k + .014), (.274, k - .098), (.262, k - .102)], .035, .004, segs=3), plate(m['rub'], [(.205, k - .024), (.246, k - .024), (.246, k - .078)], .0345, .003)]
    # a holographic sight and a folding front post
    z = k + .030
    P += [box(A, (.034, .072, .012), (0, -.060, z + .006), .002), plate(A, [(-.086, z + .010), (-.030, z + .010), (-.034, z + .046), (-.082, z + .046)], .040, .003), plate(m['glass'], [(-.0868, z + .016), (-.0292, z + .016), (-.0332, z + .041), (-.0828, z + .041)], .030, 0), box(B, (.006, .012, .016), (.021, -.045, z + .010), .001)]
    P += [box(A, (.018, .014, .008), (0, -.372, z + .003), .001), box(A, (.004, .006, .030), (0, -.374, z + .018), .001)]
    P += [mark('KESTREL', m['white'], .010, -.100, k - .048, .0153), mark('KESTREL', m['white'], .010, -.100, k - .048, -.0153)] + swivel(B, .225, k - .050) + swivel(B, -.340, k - .021)
    return out(P, 'Ranger carbine', muzzle=(0, -.545, k), off=(0, -.290, k - .024), eject=(.02, -.085, k + .004), sling0=(0, .225, k - .062), sling1=(0, -.340, k - .034))


def g_wasp():
    m = M()
    k, A, B, G = .060, m['park'], m['blue'], m['poly']
    P = [plate(G, [(.070, k - .012), (.070, k + .020), (.060, k + .027), (-.190, k + .027), (-.205, k + .016), (-.205, k - .024), (-.180, k - .034), (-.072, k - .036), (-.012, k - .036), (.040, k - .030)], .042, .006, segs=3)]
    P += rail(A, -.190, .050, k + .026, .020) + guard(G, -.060, -.012, k - .072, k - .034, t=.004) + grip(G, k - .028, -.068, -.024, .022, .024, .032, 10, m['rub'])
    P += [plate(G, [(-.074, k - .030), (-.108, k - .030), (-.112, k - .074), (-.106, k - .080), (-.078, k - .080), (-.072, k - .074)], .030, .003), plate(B, [(-.079, k - .076), (-.105, k - .076), (-.112, k - .205), (-.086, k - .205)], .020, .0025), box(G, (.024, .032, .010), (0, -.0995, k - .208), .002)]
    P += slits(m['rub'], -.182, -.120, 9, k - .024, k + .006, .0424) + [box(m['rub'], (.001, .044, .014), (.0212, -.055, k + .010), .0004), cross(B, .0045, .054, -.120, k + .016)]
    P += [hollow(B, .0115, .006, .060, -.203, k + .002), hollow(A, .0165, .009, .034, -.224, k + .002)]
    # the wire stock, folded out
    for s in (-1, 1):
        P.append(C.tube('st', [(s * .015, .064, k + .012), (s * .015, .235, k + .010), (s * .013, .248, k - .004), (s * .012, .250, k - .085)], radius=.0048, mat=B, res=8, bevel_res=3))
    P += [plate(m['rub'], [(.244, k + .016), (.257, k + .012), (.257, k - .088), (.244, k - .092)], .036, .005, segs=3), box(A, (.040, .016, .032), (0, .066, k + .006), .003)]
    P += [box(A, (.022, .030, .009), (0, -.040, k + .036), .0015), hollow(A, .0160, .003, .040, -.022, k + .054, 32), bar(m['glass'], [(0, 0), (.0128, 0), (.0128, .001), (0, .0015)], -.056, k + .054, 0, 28)]
    P += [plate(G, [(-.150, k - .032), (-.176, k - .032), (-.184, k - .088), (-.176, k - .096), (-.158, k - .096), (-.152, k - .088)], .026, .006, segs=3), mark('HALLORAN', m['white'], .009, -.020, k - .010, .0214), mark('WASP', m['white'], .011, -.020, k - .010, -.0214)] + swivel(B, .062, k - .020) + swivel(B, -.195, k - .026)
    return out(P, 'Wasp', muzzle=(0, -.258, k + .002), off=(0, -.166, k - .060), eject=(.022, -.055, k + .010), sling0=(0, .062, k - .032), sling1=(0, -.195, k - .038))


def g_porter():
    m = M()
    k, B, W = .060, m['blue'], m['wood']
    P = [plate(B, [(.040, k - .024), (.052, k + .004), (.044, k + .022), (.020, k + .029), (-.150, k + .026), (-.162, k + .020), (-.162, k - .024), (-.150, k - .030), (-.010, k - .034)], .036, .006, segs=4)]
    P += guard(B, -.060, -.008, k - .070, k - .032) + [box(m['rub'], (.001, .066, .020), (.0182, -.090, k + .006), .0004), box(m['steel'], (.0016, .060, .014), (.0184, -.088, k + .006), .0005), cross(B, .0045, .040, .006, k - .026), plate(m['rub'], [(-.066, k - .0335), (-.142, k - .0308), (-.142, k - .0298), (-.066, k - .0325)], .022, 0)]
    P += [hollow(B, .0125, .0032, .490, -.158, k + .010), bar(B, [(0, 0), (.0132, 0), (.0132, .372), (.0145, .374), (.0145, .392), (.012, .398), (0, .398)], -.158, k - .018), box(B, (.012, .016, .044), (0, -.532, k - .004), .003)]
    P += [bar(m['brass'], [(0, 0), (.0032, .001), (.0032, .003), (0, .0046)], -.640, k + .0245), box(B, (.005, .470, .0025), (0, -.400, k + .0228), .0005)]
    # the pump, grooved, and the rod it runs on
    F = []
    for i in range(41):
        u = i / 40
        r = (.0245 + .0022 * math.sin(math.pi * u)) * (1 - .055 * (1 if 0 < i < 40 and i % 4 < 2 else 0)) * (.86 if i in (0, 40) else 1)
        F.append([(r * math.cos(a), -.300 - .150 * u, k - .018 + r * (1.02 if math.sin(a) < 0 else .72) * math.sin(a)) for a in [TAU * j / 28 for j in range(28)]])
    P += [C.loft('pump', F, W, cap_start=True, cap_end=True)] + [box(B, (.003, .150, .008), (s * .0155, -.230, k - .016), .0008) for s in (-1, 1)]
    # the stock: a loft from the wrist down to the butt
    S = []
    for u, y, zt, zb, w in ((0, .036, k + .018, k - .026, .032), (.15, .075, k + .010, k - .036, .031), (.3, .120, k + .000, k - .044, .031), (.5, .190, k - .004, k - .070, .035), (.75, .275, k - .008, k - .104, .039), (1, .352, k - .012, k - .134, .041)):
        zc, h = (zt + zb) / 2, (zt - zb) / 2
        S.append([(w / 2 * math.copysign(abs(math.cos(a)) ** .8, math.cos(a)), y - .012 * math.sin(a) * u, zc + h * math.copysign(abs(math.sin(a)) ** .85, math.sin(a))) for a in [TAU * j / 32 for j in range(32)]])
    P += [C.loft('stock', S, W, cap_start=True, cap_end=True), plate(m['rub'], [(.341, k - .008), (.366, k - .010), (.378, k - .070), (.374, k - .136), (.350, k - .138), (.364, k - .070)], .0415, .006, segs=3)]
    P += [mark('BRANNOCK', m['steel'], .010, -.080, k - .016, -.0183), mark('PORTER', m['steel'], .010, -.030, k - .012, .0183)] + swivel(B, .290, k - .112) + swivel(B, -.520, k - .030)
    # shells on the side of the receiver
    for i in range(5):
        P += [cross(m['red'], .0098, .001, 0, 0)][:0] + [bar(m['red'], [(0, 0), (.0096, 0), (.0096, .044), (0, .044)], -.0, 0, 0, 20)]
        o = P[-1]
        o.data.transform(Matrix.Translation((-.0292, -.010 - i * .0215, k - .018)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'))
        b = bar(m['brass'], [(0, 0), (.0102, 0), (.0106, .0015), (.0099, .003), (.0099, .015), (0, .015)], 0, 0, 0, 20)
        b.data.transform(Matrix.Translation((-.0292, -.010 - i * .0215, k - .0205)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'))
        P.append(b)
    P.append(box(m['rub'], (.004, .112, .030), (-.0195, -.053, k + .004), .001))
    return out(P, 'Porter pump', muzzle=(0, -.648, k + .010), off=(0, -.375, k - .040), eject=(.02, -.09, k + .006), sling0=(0, .290, k - .124), sling1=(0, -.520, k - .042))


def g_longview():
    m = M()
    k, B, G, A = .070, m['blue'], m['tan'], m['park']
    P = [plate(G, [(.050, k - .006), (.055, k - .030), (.030, k - .046), (-.030, k - .046), (-.060, k - .050), (-.240, k - .046), (-.400, k - .036), (-.420, k - .024), (-.416, k - .006), (-.160, k - .004)], .050, .010, segs=4),
         plate(G, [(.040, k - .010), (.105, k - .014), (.150, k - .006), (.160, k + .014), (.300, k + .012), (.340, k + .002), (.344, k - .118), (.325, k - .122), (.250, k - .070), (.170, k - .062), (.120, k - .060), (.060, k - .040)], .044, .010, segs=4)]
    P += grip(G, k - .020, -.062, -.020, .030, .030, .036, 9, m['rub']) + guard(A, -.066, -.012, k - .086, k - .046) + [plate(A, [(-.078, k - .046), (-.150, k - .046), (-.150, k - .092), (-.144, k - .098), (-.084, k - .098), (-.078, k - .092)], .028, .003)]
    P += [bar(B, [(0, 0), (.0170, 0), (.0170, .235), (.0150, .240), (0, .240)], .055, k + .008), plate(m['rub'], [(-.040, k + .010), (-.112, k + .010), (-.112, k + .0245), (-.040, k + .0245)], .024, 0, x=.007)]
    # heavy fluted barrel and a big brake
    R = []
    for i in range(28):
        u = i / 27
        r = .0150 - .0035 * min(1, u * 1.2)
        R.append([((r - (.0022 * max(0, math.cos(6 * a)) ** 3 if .12 < u < .9 else 0)) * math.cos(a), -.185 - .520 * u, k + .008 + (r - (.0022 * max(0, math.cos(6 * a)) ** 3 if .12 < u < .9 else 0)) * math.sin(a)) for a in [TAU * j / 48 for j in range(48)]])
    P += [C.loft('brl', R, B, cap_start=True, cap_end=True), hollow(A, .0185, .011, .064, -.698, k + .008)] + [box(m['rub'], (.0385, .006, .018), (0, -.716 - i * .015, k + .008), .0015) for i in range(3)]
    P += [C.tube('bolt', [(.014, .010, k + .008), (.034, .014, k + .000), (.056, .020, k - .018)], radius=.0048, mat=m['steel'], res=8, bevel_res=3), C.apply_mods(C.softbox('knob', (.021, .021, .021), radius=.010, step=.004, mat=m['rub'], loc=(.060, .021, k - .022), uv=0))]
    # the scope on two rings
    z = k + .058
    P += [bar(A, [(0, 0), (.0205, 0), (.0215, .004), (.0215, .040), (.0155, .058), (.0150, .062), (.0150, .230), (.0165, .238), (.0265, .275), (.0265, .322), (.0250, .326), (0, .326)], .090, z, 0, 40), bar(m['glass'], [(0, 0), (.0238, 0), (.0238, .0012), (0, .002)], -.2355, z, 0, 36), bar(m['glass'], [(0, -.0016), (.0182, -.0008), (.0182, 0), (0, 0)], .0898, z, 0, 36)]
    for y in (-.004, -.112):
        P += [bar(A, [(.0148, 0), (.0190, 0), (.0190, .020), (.0148, .020)], y, z, 0, 36), box(A, (.024, .020, .028), (0, y - .010, z - .026), .003)]
    P += [bar(A, [(0, 0), (.0110, 0), (.0110, .016), (.0095, .018), (0, .018)], 0, 0, 0, 28), cross(A, .0105, .022, -.062, z, 28, .022)]
    P[-2].data.transform(Matrix.Translation((0, -.062, z + .012)) @ Matrix.Rotation(-math.pi / 2, 4, 'X'))
    # bipod folded forward, cheek rest, pad
    for s in (-1, 1):
        P += [C.tube('leg', [(s * .016, -.375, k - .046), (s * .020, -.560, k - .038)], radius=.0058, mat=A, res=4, bevel_res=3, smooth_path=False), bar(m['rub'], [(0, 0), (.0075, 0), (.0085, .008), (.0075, .016), (0, .016)], -.555, k - .038, s * .020, 18)]
    P += [box(A, (.046, .022, .016), (0, -.374, k - .044), .003), plate(m['rub'], [(.344, k + .004), (.360, k - .002), (.362, k - .116), (.344, k - .122)], .044, .006, segs=3), plate(G, [(.172, k + .012), (.292, k + .010), (.288, k + .026), (.180, k + .027)], .036, .006, segs=3)]
    P += [mark('KESTREL', B, .011, -.200, k - .026, .0252), mark('LONGVIEW', B, .011, -.200, k - .026, -.0252)] + swivel(B, .285, k - .100) + swivel(B, -.330, k - .044)
    return out(P, 'Longview', muzzle=(0, -.762, k + .008), off=(0, -.270, k - .048), eject=(.02, -.075, k + .018), sling0=(0, .285, k - .112), sling1=(0, -.330, k - .056))


# ------------------------------------------------------------------ in the hand: held low on the handle, the business end to -Y
def m_bat():
    m = M()
    P = [bar(m['ash'], [(0, -.008), (.018, -.008), (.0255, -.002), (.0255, .006), (.016, .016), (.0125, .034), (.0122, .20), (.0145, .34), (.0215, .50), (.0300, .62), (.0330, .70), (.0335, .78), (.0310, .815), (.022, .832), (0, .838)], .08, 0, 0, 40), bar(m['rub'], [(.0142, .024), (.0148, .030), (.0148, .296), (.0140, .302)], .08, 0, 0, 32)]
    for i in range(22):
        P.append(C.poly_tube('wrap', [(.0150 * math.cos(a), .08 - .036 - i * .0118 - .0118 * a / TAU, .0150 * math.sin(a)) for a in [TAU * j / 24 for j in range(25)]], .0010, m['rub'], closed=False, sides=5))
    P += [bar(m['red'], [(.0338, 0), (.0341, .002), (.0341, .010), (.0337, .012)], -.55, 0, 0, 36)]
    return out(P, 'Baseball bat', tip=(0, -.75, 0), off=(0, -.09, 0))


def m_crowbar():
    m = M()
    hexa = lambda pts, r: C.poly_tube('bar', pts, r, m['blue'], closed=False, sides=6)
    hook = [(0, -.42 - .055 * math.sin(math.radians(a)), .055 - .055 * math.cos(math.radians(a))) for a in range(0, 181, 15)]
    P = [hexa([(0, .16, 0), (0, -.10, 0), (0, -.42, 0)] + hook[1:], .0105)]
    for s in (-1, 1):       # the claw and the flat end
        P.append(C.loft('claw', [[(s * (.002 + w), y, z + t), (s * (.002 + w), y, z - t), (s * .002, y, z - t), (s * .002, y, z + t)] for y, z, w, t in ((-.424, .110, .010, .010), (-.396, .113, .013, .006), (-.366, .122, .013, .0016))], m['steel'], cap_start=True, cap_end=True, smooth=False))
    P += [C.loft('chisel', [[(-w, y, z + t), (w, y, z + t), (w, y, z - t), (-w, y, z - t)] for y, z, w, t in ((.158, 0, .0095, .0095), (.185, .004, .012, .006), (.215, .012, .014, .0014))], m['steel'], cap_start=True, cap_end=True, smooth=False), bar(m['red'], [(.0112, 0), (.0118, .002), (.0118, .150), (.0112, .152)], .11, 0, 0, 6)]
    return out(P, 'Crowbar', tip=(0, -.47, .06), off=(0, -.11, 0))


def m_torch():
    m = M()
    A = m['park']
    P = [bar(A, [(0, 0), (.0165, 0), (.0190, .004), (.0190, .026), (.0178, .030), (.0178, .285), (.0200, .292), (.0275, .325), (.0290, .335), (.0290, .368), (.0265, .372), (.0262, .368)], .10, 0, 0, 40), bar(m['lit'], [(0, 0), (.0255, 0), (.0255, .001), (0, .002)], -.262, 0, 0, 36)]
    P += [bar(m['rub'], [(.0174, 0), (.0184, .0008), (.0184, .0022), (.0174, .003)], .062 - i * .0062, 0, 0, 30) for i in range(24)] + [C.softbox('btn', (.012, .022, .006), radius=.0028, step=.004, mat=m['rub'], loc=(0, -.118, .0185), uv=0)]
    P += [box(A, (.004, .010, .008), (.0285 * math.cos(a), -.250, .0285 * math.sin(a)), .001) for a in [TAU * j / 10 for j in range(10)]]
    return out(P, 'Long torch', tip=(0, -.272, 0), off=(0, -.06, 0))


def can(col, name):
    m = M()
    P = []
    prof = [(0, 0), (.026, 0), (.0285, .003), (.0285, .098), (.026, .102), (.014, .106), (.014, .112), (0, .112)]
    o = C.lathe('can', prof, segs=40, mat=m['park'])
    o.location = (0, 0, -.055)
    P += [o]
    for z, h in ((.030, .012), (.062, .004)):
        q = C.lathe('band', [(.0287, 0), (.0291, .001), (.0291, h), (.0287, h + .001)], segs=40, mat=m[col], cap=False)
        q.location = (0, 0, z - .055)
        P.append(q)
    if col == 'white':
        P += [box(m['rub'], (.006, .003, .040), (.0278 * math.cos(a), .0278 * math.sin(a), -.030), .001) for a in [TAU * j / 6 for j in range(6)]]
    P += [box(m['steel'], (.014, .020, .012), (0, 0, .061), .002), C.tube('lever', [(0, -.004, .066), (0, -.020, .066), (0, -.031, .050), (0, -.033, -.010)], radius=.0036, mat=m['steel'], res=8, bevel_res=2), C.tube('ring', [(.010 + .013 * (1 + math.cos(a)), 0, .061 + .013 * math.sin(a)) for a in [TAU * j / 16 for j in range(16)]], radius=.0012, mat=m['steel'], closed=True, res=3, bevel_res=2)]
    return out(P, name, tip=(0, 0, .06), off=(0, 0, 0))


def t_smoke():
    return can('red', 'Smoke can')


def t_flash():
    return can('white', 'Flash can')


def b_duffel():
    """a packed duffel, set on the floor: a sagging barrel with end panels, webbing, a zip, two handles and a strap"""
    m = M()
    R = []
    for i in range(29):
        u = i / 28
        e = math.sin(math.pi * min(1, max(0, u * 14 if u < .036 else (1 - u) * 14 if u > .964 else .5))) if (u < .036 or u > .964) else 1
        r = .150 * (.72 + .28 * e) * (1 + .018 * math.sin(u * 23) + .012 * math.sin(u * 41 + 1))
        R.append([(r * 1.02 * math.copysign(abs(math.cos(a)) ** .85, math.cos(a)), -.31 + .62 * u, max(.002, .142 + r * .94 * math.copysign(abs(math.sin(a)) ** .9, math.sin(a)) - .012 * math.sin(math.pi * u) * max(0, math.sin(a)))) for a in [TAU * j / 48 for j in range(48)]])
    P = [C.loft('bag', R, m['canvas'], cap_start=True, cap_end=True)]
    top = lambda y: max(v[2] for v in min(R, key=lambda q: abs(q[0][1] - y)))
    P += [C.poly_tube('zip', [(0, y, top(y) + .001) for y in [-.27 + .54 * j / 24 for j in range(25)]], .0042, m['steel'], closed=False, sides=6)]
    for y in (-.13, .13):           # webbing right round, then up into the handles
        q = min(R, key=lambda q: abs(q[0][1] - y))
        P.append(C.loft('web', [[(v[0] * 1.012, y + d, .142 + (v[2] - .142) * 1.012) for v in q] for d in (-.019, .019)], m['rub'], smooth=True))
    for s in (-1, 1):
        P.append(C.tube('hand', [(s * .105, -.13, .235), (s * .070, -.105, .325), (s * .045, -.05, .372), (s * .045, .05, .372), (s * .070, .105, .325), (s * .105, .13, .235)], radius=.0085, mat=m['rub'], res=10, bevel_res=3))
    P += [C.tube('strap', [(0, -.305, .20), (.10, -.34, .12), (.20, -.22, .012), (.225, 0, .010), (.20, .22, .012), (.10, .34, .12), (0, .305, .20)], radius=.008, mat=m['rub'], res=10, bevel_res=2)]
    return out(P, 'Duffel bag', hand=(0, 0, .372))


# ------------------------------------------------------------------ worn: an officer's cap (origin where the band meets the brow line, on the head's own
# axis), vest (origin at the middle of the chest) and belt (origin at the middle of the hips). Front is -Y.
def solid(ob, t, off=-1):
    C.solidify(ob, t, off)
    return ob


def ell(rx, ry, z, n=56, yo=0.0, k=1.0):
    return [(rx * math.copysign(abs(math.cos(a)) ** k, math.cos(a)), yo + ry * math.copysign(abs(math.sin(a)) ** k, math.sin(a)), z) for a in [TAU * j / n for j in range(n)]]


def c_cap():
    m = M()
    N, B, S = m['navy'], m['rub'], m['steel']
    R = [ell(.084, .104, 0), ell(.086, .106, .002), ell(.086, .106, .038), ell(.087, .107, .042)]
    for i in range(9):          # the crown flares out over the band, higher in front, and closes over in a shallow dome
        u = i / 8
        rx, ry = .087 + .037 * math.sin(u * math.pi / 2), .107 + .030 * math.sin(u * math.pi / 2)
        R.append([(x, y, .042 + .034 * u + max(0, -y) * .16 * u) for x, y, _ in ell(rx, ry, 0)])
    for i in range(1, 8):
        k = 1 - (i / 8) ** 1.6 * .96
        R.append([(x * k, y * k, .076 + .010 * math.sin(i / 8 * math.pi / 2) + max(0, -y * k) * .16) for x, y, _ in ell(.124, .137, 0)])
    P = [C.loft('crown', R, N, cap_end=True)]
    P += [C.poly_tube('piping', [(x * 1.004, y * 1.004, .076 + max(0, -y) * .16) for x, y, _ in ell(.124, .137, 0)], .0022, B, closed=True, sides=6)]
    V = []                      # the visor: a shallow scoop out of the front of the band
    for i in range(9):
        u = i / 8
        V.append([((.0865 + .010 * u) * math.sin(a), -(.106 + .058 * u * math.cos(a * .9) ** 1.3) * math.cos(a) - .0 * u, .004 - .030 * u - .012 * u * abs(math.sin(a)) ** 2) for a in [math.radians(-66 + 132 * j / 28) for j in range(29)]])
    v = C.loft('visor', V, m['patent'], closed=False)
    P += [solid(v, .0026)]
    P += [C.tube('cord', [(.087 * math.sin(math.radians(a)), -.1085 * math.cos(math.radians(a)), .010 + .004 * abs(math.sin(math.radians(a)))) for a in range(-72, 73, 12)], radius=.0036, mat=S, res=6, bevel_res=3)]
    P += [bar(S, [(0, 0), (.007, 0), (.007, .003), (.005, .005), (0, .005)], 0, .013, s * .083, 16) for s in (-1, 1)]
    b = plate(S, [(.0, -.021), (.010, -.015), (.017, -.004), (.018, .010), (.010, .013), (.006, .021), (0, .017), (-.006, .021), (-.010, .013), (-.018, .010), (-.017, -.004), (-.010, -.015)], .005, .0014)
    b.data.transform(Matrix.Translation((0, -.122, .050)) @ Matrix.Rotation(math.radians(-16), 4, 'X') @ Matrix.Rotation(math.pi / 2, 4, 'Z'))
    P.append(b)
    return out(P, 'Officer cap')


def c_vest(heavy=False):
    m = M()
    N, B, W = m['canvas'], m['rub'], m['white']
    def shell(z0, z1, a0, a1, front, neck, r=1.0, mat=N, t=.014):
        R = []
        for i in range(17):
            u = i / 16
            z = z0 + (z1 - z0) * u
            wid = 1 - .42 * max(0, (u - .62) / .38) ** 1.5          # cut away for the arms
            row = []
            for j in range(33):
                q = -1 + 2 * j / 32
                a = q * math.radians(a1) * wid
                dz = -neck * max(0, 1 - (q / .55) ** 2) ** .6 * max(0, (u - .8) / .2)
                rx, ry = (.176 + .012 * math.sin(u * math.pi)) * r, (.128 + (.014 if front else .006) * math.sin(u * math.pi * .9)) * r
                row.append((rx * math.sin(a), (-ry if front else ry) * math.cos(a), z + dz))
            R.append(row)
        o = C.loft('shell', R, mat, closed=False)
        return solid(o, t if front else -t, 1)
    P = [shell(-.23, .155, 0, 74, True, .055), shell(-.23, .175, 0, 74, False, .025)]
    # the side bands and shoulder straps
    for z in (-.165, -.085):
        P.append(C.loft('band', [[(x, y, z + d) for x, y, _ in ell(.186, .136, 0)] for d in (-.030, .030)], B, smooth=True))
    for s in (-1, 1):
        rr = [[(s * (.092 + dx), y, z) for dx in (-.026, .026)] for y, z in [(-.112, .125), (-.106, .160), (-.070, .192), (0, .204), (.064, .196), (.098, .172), (.108, .135)]]
        P.append(solid(C.loft('strap', rr, N, closed=False), .010, 0))
    # pouches, a radio with its curly lead, the name tapes
    def onf(x, z, size, mat, b=.006, off=.0):
        a = math.asin(max(-.95, min(.95, x / .195)))
        o = C.apply_mods(C.softbox('pouch', size, radius=min(size) * .3, step=.012, mat=mat, uv=.2))
        o.data.transform(Matrix.Translation((x, -(.152 + off) * math.cos(a) - size[1] / 2, z)) @ Matrix.Rotation(a, 4, 'Z'))
        return o
    P += [onf(x, -.165, (.052, .028, .098), N) for x in (-.112, -.054, .004)] + [onf(x, -.128, (.054, .034, .030), B) for x in (-.112, -.054, .004)]
    P += [onf(.088, -.150, (.060, .034, .118), N), onf(.092, .045, (.052, .030, .092), B)]
    P += [C.tube('aerial', [(.105, -.150, .08), (.110, -.146, .17), (.112, -.140, .215)], radius=.0035, mat=B, res=6, bevel_res=2)]
    coil = [(.080 + .006 * math.cos(t * 1.7) - .0009 * t, -.158 + .012 * (t / 60) + .006 * math.sin(t * 1.7), .08 + .0016 * t) for t in range(0, 60)]
    P += [C.poly_tube('lead', coil, .0018, B, closed=False, sides=5), onf(.048, .175 - .06, (.030, .020, .040), B)]
    for front in (True, False):
        size, z, y = (.052, .035, -.166) if front else (.074, .055, .150)
        o = C.rbox('tape', (.150 if front else .235, .004, .046 if front else .078), (0, 0, 0), B, bev=.0015, segs=2)
        o = C.apply_mods(o)
        cu = bpy.data.curves.new('mark', 'FONT')
        cu.body, cu.size, cu.extrude, cu.align_x, cu.align_y, cu.resolution_u = 'POLICE', size * .72, .0006, 'CENTER', 'CENTER', 3
        cu.materials.append(W)
        tx = C.apply_mods(C.link(bpy.data.objects.new('mark', cu)))
        tx.data.transform(Matrix.Translation((0, -.0024, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
        for q in (o, tx):       # wrapped on the curve of the chest / the back
            bm = bmesh.new()
            bm.from_mesh(q.data)
            bmesh.ops.subdivide_edges(bm, edges=[e for e in bm.edges if e.calc_length() > .03], cuts=8, use_grid_fill=True) if q is o else None
            for v in bm.verts:
                a = v.co.x / .19
                rad = -v.co.y
                v.co = Vector((math.sin(a) * (.19 + rad), -math.cos(a) * ((.146 if front else .139) + rad) , v.co.z + z)) if front else Vector((-math.sin(a) * (.19 + rad), math.cos(a) * (.139 + rad), v.co.z + z))
            bm.normal_update()
            bm.to_mesh(q.data)
            bm.free()
            P.append(q)
    if heavy:                   # hard plates over it, three rifle magazines, guards at the shoulders and the throat, a drag handle
        def pl(w, h, z, y, r):
            rows = []
            for i in range(9):
                u = i / 8
                hw = w / 2 * (1 - .24 * max(0, (u - .7) / .3))
                rows.append([(hw * q, y * (1 - .16 * q * q) - (.0 if y < 0 else .0), z + h * (u - .5)) for q in [-1 + j / 6 for j in range(13)]])
            return solid(C.loft('plate', rows, m['poly'], closed=False), .024 if r else -.024, 1)
        P += [pl(.25, .27, .0, -.158, True), pl(.26, .29, .02, .150, False)]
        for k in range(3):
            x = -.076 + .076 * k
            P += [C.apply_mods(C.softbox('mag', (.066, .036, .135), radius=.008, step=.012, mat=N, loc=(x, -.200, -.115), uv=.2)), C.rbox('flap', (.062, .042, .030), (x, -.200, -.052), B, bev=.004)]
            P += [C.rbox('mg', (.024, .056, .05), (x, -.198, -.036), m['park'], bev=.004)]
        for z in (.02, .055, .09):
            P.append(C.rbox('web', (.225, .004, .018), (0, -.184, z), B, bev=.001))
        P += [C.poly_tube('throat', [(.105 * math.sin(math.radians(a)), .0 - .098 * math.cos(math.radians(a)), .186 + .012 * math.cos(math.radians(a))) for a in range(-100, 101, 10)], .021, N, closed=False, sides=10)]
        P += [C.tube('drag', [(-.05, .150, .165), (-.045, .176, .185), (.045, .176, .185), (.05, .150, .165)], radius=.008, mat=B, res=8, bevel_res=3)]
        for sg in (-1, 1):
            rr = [[(sg * (.150 + .055 * math.sin(v)), .10 * math.cos(q) * (1 - .12 * v), .150 - .115 * (v / 1.4) ** 1.4 + .012 * math.sin(q)) for q in [math.pi * j / 12 for j in range(13)]] for v in [1.4 * i / 8 for i in range(9)]]
            P.append(solid(C.loft('guard', rr, m['poly'], closed=False), .012 * sg, 0))
        return out(P, 'Tactical plates')
    return out(P, 'Police vest')


def c_plate():
    return c_vest(True)


def c_helm():
    """the tactical team's helmet: a cut-away shell with an edge band, side rails, chin straps, ear cups, goggles pushed up on the brow"""
    m = M()
    K, B = m['poly'], m['rub']
    R, n = [], 40
    for i in range(13):
        q = math.pi / 2 * i / 12
        r, z = math.cos(q) ** .82, .118 * math.sin(q) ** .95
        row = []
        for j in range(n):
            a = TAU * j / n
            x, y = math.sin(a), -math.cos(a)
            low = (.028 * max(0, -y) ** 2 - .050 * max(0, y) - .030 * abs(x) ** 3) if i == 0 else (.028 * max(0, -y) ** 2 - .050 * max(0, y) - .030 * abs(x) ** 3) * (1 - i / 12) ** 2
            row.append((x * .114 * r, y * .134 * r + .004, z + low))
        R.append(row)
    P = [C.loft('shell', R, K, cap_end=True)]
    fit = lambda z: max(.05, 1 - min(1, z / .118) ** 2.1) ** .41      # how wide the shell is at a height
    P += [C.poly_tube('edge', R[0], .0052, B, closed=True, sides=8)]
    for s in (-1, 1):
        P += [C.poly_tube('rail', [(s * (.1165 - .02 * abs(t) ** 2), .075 * t, .028 + .006 * t) for t in [-1 + k / 6 for k in range(13)]], .006, B, closed=False, sides=6)]
        P += [C.lathe('cup', [(0, .026), (.024, .024), (.032, .012), (.034, 0), (.026, -.004)], segs=28, mat=m['park'])]
        P[-1].data.transform(Matrix.Translation((s * .094, .012, -.052)) @ Matrix.Rotation(math.pi / 2 * s, 4, 'Y') @ Matrix.Diagonal((1.25, 1, 1, 1)))
        P += [C.tube('chin', [(s * .104, -.022, -.018), (s * .095, -.040, -.062), (s * .080, -.060, -.100), (s * .050, -.080, -.128), (s * .020, -.092, -.140), (0, -.094, -.141)], radius=.0045, mat=B, res=6, bevel_res=2), C.tube('nape', [(s * .102, .045, -.030), (s * .098, .012, -.068), (s * .080, -.060, -.100)], radius=.004, mat=B, res=6, bevel_res=2)]
    P += [C.poly_tube('strap', [(.114 * fit(.05) * math.sin(math.radians(a)) * 1.03, -.134 * fit(.05) * math.cos(math.radians(a)) * 1.03 + .004, .050) for a in range(0, 360, 6)], .0055, B, closed=True, sides=8)]
    G = []                      # the goggles: one curved lens in a soft frame
    for z in (.034, .046, .066, .082, .092):
        k = 1 - abs(z - .063) / .06
        f = fit(.030 + (z - .034) * .55)
        G.append([((.114 * f + .010 + .005 * k) * math.sin(math.radians(a)), -(.134 * f + .010 + .007 * k) * math.cos(math.radians(a)) + .004, z) for a in range(-48, 49, 4)])
    P += [solid(C.loft('lens', G, m['glass'], closed=False), .005, 1)]
    P += [C.poly_tube('frame', G[0] + [r[-1] for r in G[1:]] + G[-1][::-1][1:] + [r[0] for r in G[::-1]][1:-1], .0068, B, closed=True, sides=8)]
    P += [C.rbox('mount', (.034, .012, .026), (0, -.112, .088), B, bev=.003)]
    return out(P, 'Tactical helmet')


def c_belt():
    m = M()
    B, S = m['rub'], m['steel']
    P = [solid(C.loft('belt', [ell(.178, .132, -.026), ell(.180, .134, 0), ell(.178, .132, .026)], B), .005, 1)]
    bk = plate(S, [(-.024, -.022), (.024, -.022), (.024, .022), (-.024, .022)], .006, .002)
    bk.data.transform(Matrix.Translation((0, -.141, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'Z'))
    P.append(bk)
    def on(deg, size, mat, dz=0.0):
        a = math.radians(deg)
        o = C.apply_mods(C.softbox('case', size, radius=min(size) * .28, step=.01, mat=mat, uv=.2))
        o.data.transform(Matrix.Translation((math.sin(a) * (.184 + size[1] / 2), -math.cos(a) * (.138 + size[1] / 2), dz)) @ Matrix.Rotation(a, 4, 'Z'))
        return o
    P += [on(-88, (.052, .046, .150), B, -.055), on(-88, (.030, .034, .070), m['poly'], .048), on(-52, (.058, .034, .064), B, .004), on(48, (.034, .030, .086), B, -.006), on(66, (.034, .030, .086), B, -.006), on(96, (.050, .036, .078), B, -.004), on(140, (.044, .044, .100), B, -.02)]
    P += [C.tube('baton', [(.150, .110, .03), (.158, .116, -.17)], radius=.0125, mat=B, res=4, bevel_res=4, smooth_path=False)]
    return out(P, 'Duty belt')


def lbl(txt, size, mat, x, y, z):
    """raised lettering on a face that looks to -Y"""
    cu = bpy.data.curves.new('mark', 'FONT')
    cu.body, cu.size, cu.extrude, cu.align_x, cu.align_y, cu.resolution_u = txt, size, .0005, 'CENTER', 'CENTER', 2
    cu.materials.append(mat)
    o = C.apply_mods(C.link(bpy.data.objects.new('mark', cu)))
    o.data.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    return o


def dial(m, prof, x, y, z, segs=48):
    o = C.lathe('dial', prof, segs=segs, mat=m)
    o.data.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    return o


# ------------------------------------------------------------------ what is in the back of a place: a floor safe (box and door), the alarm box, the recorder
SW, SD, SH = .56, .52, .74


def v_safe():
    """open in front (-Y), the door is its own piece hung at the left"""
    m = M()
    G, S, K = m['park'], m['steel'], m['rub']
    t = .055
    P = [C.rbox('side', (t, SD, SH), (s * (SW - t) / 2, 0, SH / 2 + .03), G, bev=.006) for s in (-1, 1)]
    P += [C.rbox('top', (SW - .01, SD, t), (0, 0, z), G, bev=.006) for z in (.03 + t / 2, .03 + SH - t / 2)]
    P += [C.rbox('back', (SW - .02, t, SH - .02), (0, SD / 2 - t / 2, SH / 2 + .03), G, bev=.004)]
    P += [C.rbox('lip', (.012, .02, SH - 2 * t), (s * (SW / 2 - t - .004), -SD / 2 + .075, SH / 2 + .03), S, bev=.002) for s in (-1, 1)]
    P += [C.rbox('shelf', (SW - 2 * t, SD - .16, .008), (0, .03, .43), S, bev=.002)]
    P += [dial(S, [(0, 0), (.011, 0), (.011, -.004), (0, -.006)], SW / 2 - t / 2, -SD / 2 + .0, z, 20) for z in (.2, .4, .6)]
    P += [C.lathe('foot', [(0, 0), (.026, 0), (.028, .004), (.024, .03), (0, .03)], segs=24, mat=K) for _ in range(4)]
    for o, (x, y) in zip(P[-4:], ((-.22, -.2), (.22, -.2), (-.22, .2), (.22, .2))):
        o.data.transform(Matrix.Translation((x, y, 0)))
    for z in (.19, .61):
        P.append(C.lathe('hinge', [(0, -.045), (.011, -.045), (.013, -.04), (.013, .04), (.011, .045), (0, .045)], segs=20, mat=S))
        P[-1].data.transform(Matrix.Translation((-SW / 2 - .006, -SD / 2 - .004, z)))
    return out(P, 'Floor safe')


def v_safedoor():
    """hinge line at the origin, the door runs to +X, its face looks to -Y"""
    m = M()
    G, S, K, W = m['park'], m['steel'], m['rub'], m['white']
    w, h, cx, cz = SW - .012, SH - .012, SW / 2, SH / 2 + .03
    P = [C.rbox('leaf', (w, .034, h), (cx, -.017, cz), G, bev=.007, segs=4), C.rbox('plug', (w - .13, .05, h - .13), (cx, .025, cz), G, bev=.005),
         C.rbox('frame', (w - .07, .004, h - .07), (cx, -.0355, cz), G, bev=.0015)]
    P += [dial(S, [(0, 0), (.014, 0), (.014, .05), (.012, .054), (0, .054)], 0, 0, 0, 20) for _ in range(3)]
    for o, z in zip(P[-3:], (.2, .4, .6)):
        o.data.transform(Matrix.Translation((cx + w / 2 - .075, .03, z)) @ Matrix.Rotation(math.pi / 2, 4, 'Z'))
    dx, dz = cx - .06, .52         # the combination dial, its ring of marks
    P += [dial(S, [(0, .004), (.058, .004), (.060, 0), (.058, .012), (0, .012)], dx, -.036, dz), dial(K, [(0, .012), (.046, .012), (.044, .022), (.026, .026), (.024, .044), (.020, .048), (0, .048)], dx, -.036, dz)]
    for i in range(40):
        a, L = TAU * i / 40, (.008 if i % 5 == 0 else .0045)
        o = C.rbox('tick', (.0011, .0009, L), (0, 0, .040 - L / 2), W, bev=0)
        o.data.transform(Matrix.Translation((dx, -.0585 + .0005, dz)) @ Matrix.Rotation(a, 4, 'Y'))
        P.append(o)
    hx, hz = cx + .07, .33         # the three-spoke wheel
    P += [dial(S, [(0, 0), (.030, 0), (.031, .006), (.016, .012), (.015, .046), (.019, .052), (.015, .060), (0, .063)], hx, -.036, hz)]
    for i in range(3):
        a = TAU * i / 3 + .5
        P.append(C.tube('spoke', [(hx + math.cos(a) * .012, -.087, hz + math.sin(a) * .012), (hx + math.cos(a) * .078, -.092, hz + math.sin(a) * .078)], radius=.0062, mat=S, res=4, bevel_res=4, smooth_path=False))
        P.append(C.softbox('ball', (.024, .024, .024), radius=.0119, step=.004, mat=K, loc=(hx + math.cos(a) * .084, -.0925, hz + math.sin(a) * .084), uv=0))
    P += [C.rbox('plate', (.13, .003, .036), (cx, -.0385, .66), S, bev=.001), lbl('BRANNOCK', .017, K, cx, -.0403, .660)]
    return out(P, 'Floor safe door')


def v_alarm():
    """on a wall behind it (+Y): the keypad with its little screen, the lit keys, the horn slots"""
    m = M()
    W, K, S = m['white'], m['rub'], m['steel']
    P = [C.softbox('case', (.155, .030, .205), radius=.012, step=.006, mat=W, loc=(0, -.015, 0), uv=0), C.rbox('screen', (.112, .003, .040), (0, -.0305, .066), m['glass'], bev=.0012), C.rbox('bezel', (.122, .002, .050), (0, -.0295, .066), K, bev=.001)]
    for r in range(4):
        for c in range(3):
            x, z = (c - 1) * .034, .022 - r * .026
            P += [C.softbox('key', (.027, .008, .019), radius=.0035, step=.004, mat=K, loc=(x, -.0325, z), uv=0), lbl('123456789*0#'[r * 3 + c], .010, W, x, -.0368, z)]
    P += [C.rbox('slot', (.05, .002, .0022), (0, -.0302, -.078 - i * .0048), K, bev=.0004) for i in range(4)]
    P += [dial(m['red'], [(0, 0), (.0035, 0), (.0032, .002), (0, .003)], .058, -.030, .096, 16)]
    P += [C.tube('lead', [(.0, -.006, .10), (.0, -.006, .32)], radius=.0055, mat=W, res=4, bevel_res=3, smooth_path=False)]
    return out(P, 'Alarm keypad')


def v_dvr():
    """the recorder on a shelf: four camera leads out of the back, a small screen on top showing nothing"""
    m = M()
    K, S, G = m['rub'], m['steel'], m['poly']
    P = [C.rbox('case', (.38, .30, .062), (0, 0, .043), m['park'], bev=.004), C.rbox('face', (.38, .012, .058), (0, -.154, .043), G, bev=.004), C.rbox('tray', (.15, .002, .016), (-.09, -.161, .052), K, bev=.0008)]
    P += [dial(S, [(0, 0), (.013, 0), (.012, .006), (0, .007)], .150, -.160, .043, 32), dial(m['lit'], [(0, 0), (.0022, 0), (0, .001)], .02, -.160, .056, 12), dial(m['red'], [(0, 0), (.0022, 0), (0, .001)], .035, -.160, .056, 12)]
    P += [C.softbox('btn', (.014, .005, .008), radius=.002, step=.003, mat=S, loc=(.02 + i * .021, -.161, .034), uv=0) for i in range(4)]
    P += [C.rbox('vent', (.0022, .15, .001), (-.14 + i * .011, .03, .0742), K, bev=0) for i in range(26)]
    P += [C.lathe('foot', [(0, 0), (.014, 0), (.013, .012), (0, .012)], segs=20, mat=K) for _ in range(4)]
    for o, (x, y) in zip(P[-4:], ((-.16, -.12), (.16, -.12), (-.16, .12), (.16, .12))):
        o.data.transform(Matrix.Translation((x, y, 0)))
    for i in range(4):
        x = -.10 + i * .045
        P += [C.tube('lead', [(x, .15, .045), (x, .185, .042), (x * .6 - .02, .21, .004), (x * .3 - .09, .24, .004)], radius=.0032, mat=K, res=8, bevel_res=3), ]
    P += [C.softbox('monitor', (.24, .030, .165), radius=.008, step=.008, mat=G, loc=(.03, .02, .185), uv=0), C.rbox('panel', (.215, .002, .130), (.03, .0045, .190), m['glass'], bev=.0008), C.rbox('neck', (.05, .02, .05), (.03, .04, .095), G, bev=.004), C.rbox('base', (.15, .10, .008), (.03, .03, .079), G, bev=.003)]
    return out(P, 'Camera recorder')


BUILDERS = {k: v for k, v in list(globals().items()) if k[:2] in ('g_', 'm_', 't_', 'b_', 'c_', 'v_') and callable(v) and getattr(v, '__module__', '') == __name__}
if __name__ == '__main__':
    C.run(BUILDERS)
