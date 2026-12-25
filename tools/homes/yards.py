"""What stands in the yards of a street of houses (src/yards.js places it, drawn with the homes): mailboxes, planted beds along the walls, the wheeled
bins, a basketball hoop, and behind the house a fence, a shed, a swing set, a grill patio, raised vegetable beds, a birdbath.
    .tools/blender.sh -b -t 3 --python tools/homes/yards.py -- all | yd_bed yd_mail [look]
Fronts face -Y (the game's +Z), origin = the middle at ground level. `paint_accent` and `paint_trim` take the house's own colours."""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
for d in ('../city', '.'):
    sys.path.insert(0, os.path.join(HERE, d))
import bpy
import rstreet as RS
from rstreet import Leafage, K, F, C, flat, pipe, turned, RX, RY, RZ, TAU, Matrix, Vector
at = K.at
OUT = os.path.join(HERE, '..', '..', 'assets', 'models', 'homes')

F.Lazy.MAKE.update({
    'accent': lambda: C.pbr('paint_accent_yard', asset='Metal032', tint=(.95, .95, .95), mix=.92, rough=.38, metal=0.0, normal=.25),
    'trim': lambda: C.pbr('paint_trim_yard', asset='Wood051', tint=(.95, .95, .95), mix=.92, rough=.55, normal=.8),
    'mulch': lambda: C.pbr('yd_mulch', asset='Asphalt010', tint=(.17, .085, .045), mix=.8, rough=1.0, normal=1.9),
    'edge': lambda: C.pbr('yd_edging', asset='Bricks102', tint=(.44, .19, .13), mix=.85, contrast=1.0, rough=.9, normal=1.2),
    'cedarb': lambda: C.pbr('yd_cedar', asset='Wood049', tint=(.44, .27, .16), mix=.7, contrast=1.1, rough=.78, normal=1.1),
    'greyb': lambda: C.pbr('yd_weathered', asset='Wood051', tint=(.40, .37, .33), mix=.8, contrast=1.1, rough=.85, normal=1.2),
    'flag': lambda: C.pbr('yd_flagstone', asset='Concrete034', tint=(.46, .43, .38), rough=.85, normal=1.0),
    'capst': lambda: C.pbr('yd_capstone', asset='Concrete034', tint=(.68, .65, .59), rough=.8, normal=.7),
    'binp': lambda: flat('yd_bin_green', (.03, .10, .055), .55), 'binb': lambda: flat('yd_bin_blue', (.03, .09, .21), .55), 'bink': lambda: flat('yd_bin_black', (.022, .023, .025), .6),
    'blk': lambda: flat('yd_black', (.018, .018, .02), .42), 'galv': lambda: C.pbr('yd_galv', asset='Metal049A', tint=(.62, .64, .65), rough=.38, metal=.9, normal=.3),
    'chromy': lambda: flat('yd_chrome', (.8, .8, .82), .15, metal=1.0), 'redp': lambda: flat('yd_red', (.52, .02, .018), .32, coat=.4), 'yelp': lambda: flat('yd_yellow', (.86, .53, .03), .35, coat=.3),
    'bluep': lambda: flat('yd_blue', (.03, .16, .48), .34, coat=.3), 'poly': lambda: flat('yd_board', (.80, .82, .84), .16), 'netw': lambda: flat('yd_net', (.86, .86, .84), .9),
    'orng': lambda: flat('yd_orange', (.82, .17, .02), .38), 'canv': lambda: C.pbr('yd_canvas', asset='Fabric026', tint=(.74, .68, .54), mix=.9, rough=.85, normal=.6),
    'shing': lambda: C.pbr('yd_shingle', asset='RoofingTiles003', tint=(.20, .20, .215), contrast=.8, rough=.95, normal=1.5),
    'water': lambda: flat('yd_water', (.10, .17, .18), .03, metal=.3), 'lampg': lambda: F.glow('yd_lampglass', (.95, .86, .66), (1., .78, .48), 1.2),
    'pinkf': lambda: flat('yd_petal_pink', (.78, .20, .38), .7), 'whitef': lambda: flat('yd_petal_white', (.88, .86, .80), .7), 'bluef': lambda: flat('yd_petal_blue', (.22, .27, .72), .7),
    'purpf': lambda: flat('yd_petal_purple', (.36, .15, .58), .7), 'yelf': lambda: flat('yd_petal_yellow', (.90, .60, .05), .7), 'redf': lambda: flat('yd_petal_red', (.66, .03, .03), .7),
    'tom': lambda: flat('yd_tomato', (.62, .045, .02), .25, coat=.4), 'blade': lambda: flat('yd_blade', (.16, .30, .07), .7), 'plume': lambda: flat('yd_plume', (.62, .50, .34), .9),
    'heart': lambda: flat('yd_heart', (.018, .045, .014), .95), 'soil': lambda: C.pbr('yd_soil', asset='Asphalt010', tint=(.10, .062, .04), mix=.85, rough=1.0, normal=1.8),
})


def b(M, m, s, l, bv=.006, rot=None, uv=.6, segs=2):
    o = C.rbox('b', s, (0, 0, 0), M[m], bev=bv, segs=segs, uv=uv)
    return at(o, l, rot)


def tl(M, pts, r, m='blk', sm=False):
    return pipe(M, m, pts, r, sm)


def dome(r, h, seed, sq=1.0):
    q = random.Random(seed)
    k = [q.random() * TAU for _ in range(4)]
    return lambda t, e: (r * (1 + .10 * math.sin(3 * t + k[0]) * math.cos(e) + .07 * math.sin(5 * t + k[1] + 2 * e)), h * (1 + .07 * math.sin(2 * t + k[2])))


def bush(M, L, loc, r, h, n, seed, leaf=(.045, .075), up=.25, flowers=None, nf=0, fr=.03):
    """a shrub: a dark heart, scanned leaves standing off it every way, flower heads set among them"""
    q, f, P = random.Random(seed), dome(r, h, seed), []
    x0, y0, z0 = loc
    P.append(at(C.loft('heart', [[(math.cos(t) * math.cos(e) * f(t, e)[0] * .66, math.sin(t) * math.cos(e) * f(t, e)[0] * .66, f(t, e)[1] * .5 * (1 + math.sin(e) * .68)) for t in [TAU * j / 12 for j in range(12)]] for e in (-1.2, -.6, 0, .5, .95, 1.35)], M['heart'], cap_start=True, cap_end=True), loc))
    for i in range(n):
        t, e = q.random() * TAU, math.asin(q.uniform(-.78, 1))
        R_, H_ = f(t, e)
        k = q.uniform(.68, 1.03)
        p = Vector((x0 + math.cos(t) * math.cos(e) * R_ * k, y0 + math.sin(t) * math.cos(e) * R_ * k, z0 + H_ * .5 * (1 + math.sin(e) * k)))
        d = Vector((math.cos(t) * math.cos(e), math.sin(t) * math.cos(e), math.sin(e) + up)) + Vector((q.gauss(0, .55), q.gauss(0, .55), q.gauss(0, .45)))
        L.leaf(p, d, Vector((q.gauss(0, .3), q.gauss(0, .3), 1)), q.uniform(*leaf), .3, q)
    if flowers:
        for i in range(nf):
            t, e = TAU * i * .618 + q.random() * .4, math.asin(q.uniform(.0, 1))
            R_, H_ = f(t, e)
            n_ = Vector((math.cos(t) * math.cos(e), math.sin(t) * math.cos(e), math.sin(e) + .3)).normalized()
            p = Vector((x0 + math.cos(t) * math.cos(e) * R_ * 1.02, y0 + math.sin(t) * math.cos(e) * R_ * 1.02, z0 + H_ * .5 * (1 + math.sin(e)) + .005))
            m = flowers[i % len(flowers)]
            P.append(head(M, m, p, n_, fr * q.uniform(.8, 1.2), q))
    return P


def head(M, m, p, n, r, q):
    """a flower head: small four-petal florets over a ball (hydrangea, geranium)"""
    V, Fc = [], []
    for i in range(16):
        z = 1 - 1.35 * (i + .5) / 16
        a = i * 2.399 + q.random()
        s = math.sqrt(max(0, 1 - z * z))
        w = Vector((math.cos(a) * s, math.sin(a) * s, z))
        u = w.orthogonal().normalized()
        v = w.cross(u)
        c = w * r
        k = len(V)
        g = r * .50
        for j in range(4):
            t = TAU * j / 4 + a
            V.append(c + (u * math.cos(t) + v * math.sin(t)) * g + w * r * .10)
        V.append(c - w * r * .12)
        for j in range(4):
            Fc.append((k + j, k + (j + 1) % 4, k + 4))
    o = C.mesh_obj('fl', [tuple(v_) for v_ in V], Fc, M[m])
    o.data.transform(Matrix.Translation(p) @ n.to_track_quat('Z', 'Y').to_matrix().to_4x4())
    return o


def daisies(M, L, cx, cy, w, d, z, n, cols, q, tall=(.12, .24)):
    """bedding flowers: a rosette of leaves, stalks, five-petal flowers looking up and a little to the front"""
    V = {c: ([], []) for c in cols}
    st = ([], [])
    for i in range(n):
        x, y, h = cx + q.uniform(-w, w) / 2, cy + q.uniform(-d, d) / 2, q.uniform(*tall)
        for j in range(4):
            a = q.random() * TAU
            L.leaf(Vector((x, y, z)), Vector((math.cos(a), math.sin(a), q.uniform(.3, 1.2))), Vector((0, 0, 1)), q.uniform(.05, .09), .3, q)
        t = Vector((x + q.gauss(0, .02), y + q.gauss(-.01, .02), z + h))
        k = len(st[0])
        st[0].extend([(x - .002, y, z), (x + .002, y, z), (t.x + .002, t.y, t.z), (t.x - .002, t.y, t.z)])
        st[1].append((k, k + 1, k + 2, k + 3))
        nrm = Vector((q.gauss(0, .3), q.gauss(-.35, .25), 1)).normalized()
        u = nrm.orthogonal().normalized()
        v = nrm.cross(u)
        c = q.choice(cols)
        vv, ff = V[c]
        r = q.uniform(.020, .032)
        for j in range(5):
            a = TAU * j / 5
            e = u * math.cos(a) + v * math.sin(a)
            s = u * -math.sin(a) + v * math.cos(a)
            k = len(vv)
            vv.extend([tuple(t), tuple(t + e * r * .6 + s * r * .36 + nrm * r * .2), tuple(t + e * r * 1.1 + nrm * r * .12), tuple(t + e * r * .6 - s * r * .36 + nrm * r * .2)])
            ff.append((k, k + 1, k + 2, k + 3))
    P = [C.mesh_obj('petals', *V[c], M[c]) for c in cols if V[c][0]]
    P.append(C.mesh_obj('stalks', *st, M['blade']))
    return P


def tuft(M, x, y, z, r, h, n, q, plumes=0):
    """an ornamental grass: blades arching out of one crown"""
    V, Fc = [], []
    for i in range(n):
        a, l, sp = q.random() * TAU, h * q.uniform(.7, 1.1), r * q.uniform(.35, 1.0)
        w = q.uniform(.004, .007)
        k = len(V)
        for j in range(5):
            t = j / 4
            dd = .04 + sp * t ** 1.7
            zz = l * (t - .28 * t ** 3 * (sp / r))
            ww = w * (1 - t ** 2) + .0006
            V.extend([(x + math.cos(a) * dd - math.sin(a) * ww, y + math.sin(a) * dd + math.cos(a) * ww, z + zz), (x + math.cos(a) * dd + math.sin(a) * ww, y + math.sin(a) * dd - math.cos(a) * ww, z + zz)])
        for j in range(4):
            Fc.append((k + j * 2, k + j * 2 + 1, k + j * 2 + 3, k + j * 2 + 2))
    P = [C.mesh_obj('grass', V, Fc, M['blade'], smooth=True)]
    for i in range(plumes):
        a, sp = TAU * i / plumes + q.random(), r * q.uniform(.15, .5)
        p1 = (x + math.cos(a) * sp, y + math.sin(a) * sp, z + h * q.uniform(1.15, 1.35))
        P.append(tl(M, [(x, y, z + .1), (x + math.cos(a) * sp * .5, y + math.sin(a) * sp * .5, z + h * .8), p1], .0025, 'plume'))
        o = C.lathe('pl', [(0, 0), (.012, .03), (.016, .09), (.010, .17), (0, .22)], 7, M['plume'])
        P.append(at(o, p1, RZ(math.degrees(a)) @ RY(14)))
    return P


def bed(M, w, d, q, brick=True):
    """a mounded, mulched bed with a brick-on-edge border along its front and sides (its back stands against the wall)"""
    P = []
    o = C.grid('mulch', w, d, int(w / .09), int(d / .09), 0, mat=M['mulch'])
    for v in o.data.vertices:
        e = min((w / 2 - abs(v.co.x)) / .2, (v.co.y + d / 2) / .2, 1)
        v.co.z = .025 + .085 * math.sin(max(0, e) * math.pi / 2) + q.uniform(-.013, .015)
    C.set_smooth(o)
    C.uv_box(o, .5)
    P.append(o)
    if brick:
        n = int(w / .078)
        for i in range(n):
            P.append(b(M, 'edge', (.066, .11, .12), (-w / 2 + (i + .5) * w / n, -d / 2 - .03 + q.uniform(-.004, .004), .035 + q.uniform(-.006, .006)), .008, RZ(q.uniform(-1.5, 1.5)), uv=.9, segs=1))
        for s in (-1, 1):
            for i in range(int(d / .078)):
                P.append(b(M, 'edge', (.11, .066, .12), (s * (w / 2 + .03), -d / 2 + (i + .5) * .078, .035 + q.uniform(-.006, .006)), .008, uv=.9, segs=1))
    return P


def fin(P, L=None, M=None, desc='', **kw):
    if L and L.v:
        P.append(L.build(M['leaves']))
    return K.bake(P), desc, kw


def yd_bed():
    M, q, L = F.Lazy(), random.Random(3), Leafage()
    P = bed(M, 3.4, 1.0, q)
    for i, x in enumerate((-1.25, 0, 1.25)):
        P += bush(M, L, (x, .16, .05), .40, .82 + .1 * (i % 2), 1500, 11 + i, (.045, .072))
    for i, x in enumerate((-.63, .63)):
        P += bush(M, L, (x, .06, .05), .34, .62, 560, 21 + i, (.085, .13), flowers=['bluef', 'purpf'] if i else ['pinkf', 'whitef'], nf=13, fr=.062)
    P += daisies(M, L, 0, -.33, 3.1, .22, .09, 70, ['whitef', 'yelf', 'purpf'], q)
    return fin(P, L, M, 'a planted bed along a wall: clipped box, hydrangeas and bedding flowers in mulch behind a brick edge')


def yd_bed2():
    M, q, L = F.Lazy(), random.Random(9), Leafage()
    P = bed(M, 2.6, 1.0, q, False)
    P += tuft(M, -.85, .08, .08, .55, .85, 210, q, 7) + tuft(M, .15, .18, .08, .45, .7, 170, q)
    P += bush(M, L, (.88, .10, .05), .42, .74, 900, 5, (.06, .095), flowers=['redf', 'redf', 'pinkf'], nf=20, fr=.036)
    for x, y, s in ((-.25, -.28, .21), (-.02, -.33, .12), (1.18, -.33, .13)):
        o = C.softbox('rock', (s * 2, s * 1.5, s * 1.2), radius=s * .5, step=s * .2, mat=M['capst'], loc=(0, 0, 0))
        for v in o.data.vertices:
            v.co *= 1 + .10 * math.sin(v.co.x * 19 / (s * 5) + s * 70) + .07 * math.sin(v.co.y * 31 / (s * 5) + v.co.z * 17)
        P.append(at(o, (x, y, .06 + s * .3), RZ(s * 900)))
    for i in range(26):       # a border of round river stones
        a = -1.32 + i * 2.64 / 25
        s = q.uniform(.045, .075)
        P.append(at(C.softbox('st', (s * 2, s * 1.6, s * 1.3), radius=s * .62, step=s * .5, mat=M['flag'], loc=(0, 0, 0)), (a, -.52 + q.uniform(-.02, .02), .035), RZ(q.uniform(0, 180))))
    P += daisies(M, L, .35, -.25, .9, .22, .09, 26, ['yelf', 'whitef'], q)
    return fin(P, L, M, 'a rock bed: plume grass, a flowering shrub, boulders and river stones')


def flagarm(M, x, y, z):
    return [b(M, 'redp', (.006, .025, .17), (x, y, z + .06), .002), b(M, 'redp', (.006, .07, .055), (x, y - .022, z + .145), .002), at(C.lathe('pv', [(0, 0), (.011, 0), (.011, .008), (0, .010)], 12, M['chromy']), (x, y, z), RY(90))]


def box_(M, z, m='accent'):
    """the tin box itself, long axis to the street: a barrel top, a hinged door with a pull, the flag"""
    P = []
    prof = [(-.085, 0), (-.085, .11)] + [(-.085 * math.cos(math.pi * k / 12), .11 + .085 * math.sin(math.pi * k / 12)) for k in range(1, 12)] + [(.085, .11), (.085, 0)]
    P.append(C.loft('mb', [[(x, y, z + h) for x, h in prof] for y in (-.235, .235)], M[m], cap_start=True, cap_end=True, smooth=False))
    big = [(x * 1.07, (h - .1) * 1.05 + .1) for x, h in prof]
    for y0, y1 in ((-.249, -.225), (.226, .240)):
        P.append(C.loft('lip', [[(x, y, z + h) for x, h in big] for y in (y0, y1)], M[m], cap_start=True, cap_end=True, smooth=False))
    P += [tl(M, [(-.018, -.25, z + .15), (-.018, -.275, z + .155), (.018, -.275, z + .155), (.018, -.25, z + .15)], .004, 'chromy'), b(M, 'galv', (.20, .5, .012), (0, 0, z - .008), .002)]
    return P + flagarm(M, .093, .06, z + .07)


def yd_mail():
    M, q, L = F.Lazy(), random.Random(4), Leafage()
    P = [b(M, 'trim', (.10, .10, 1.42), (0, .05, .71), .008, uv=.5), b(M, 'trim', (.085, .74, .085), (0, -.03, .985), .006, uv=.5)]
    P += [at(C.loft('cap', [[(-.066, -.066, 0), (.066, -.066, 0), (.066, .066, 0), (-.066, .066, 0)], [(-.066, -.066, .02), (.066, -.066, .02), (.066, .066, .02), (-.066, .066, .02)], [(-.004, -.004, .075), (.004, -.004, .075), (.004, .004, .075), (-.004, .004, .075)]], M['trim'], cap_start=True, cap_end=True, smooth=False), (0, .05, 1.42))]
    o = b(M, 'trim', (.07, .42, .07), (0, -.115, .82), .006, RX(-45), uv=.5)
    P.append(o)
    P += [at(p, (0, -.17, 0)) for p in box_(M, 1.045)]
    P += [K.at(p, (0, -.03, 0)) for p in daisies(M, L, 0, .05, .62, .5, .03, 34, ['yelf', 'whitef', 'pinkf'], q)]
    P.append(at(C.lathe('mound', [(0, .055), (.2, .045), (.33, .015), (.37, -.01)], 26, M['mulch']), (0, .02, 0)))
    P += bush(M, L, (.17, .12, .0), .15, .3, 260, 3, (.04, .06))
    return fin(P, L, M, 'a mailbox on a timber post with flowers round its foot')


def yd_mail2():
    M, P = F.Lazy(), []
    w, h = .46, 1.18
    P.append(b(M, 'edge', (w - .02, w - .02, h), (0, 0, h / 2), .004, uv=1.3))
    r = random.Random(2)
    for k in range(int(h / .077)):       # real courses, every other one turned
        z = .038 + k * .077
        off = .115 if k % 2 else 0
        for f in range(4):
            for i in (-1, 0, 1) if k % 2 else (-.5, .5):
                x = i * .23
                ln = min(w / 2, x + .109) - max(-w / 2, x - .109)
                if ln < .03:
                    continue
                cx = (min(w / 2, x + .109) + max(-w / 2, x - .109)) / 2
                P.append(at(C.rbox('br', (ln, .022, .066), (cx, -w / 2, z), M['edge'], bev=.004, segs=1, uv=.9), (0, 0, 0), RZ(90 * f)))
    P += [b(M, 'capst', (w + .12, w + .12, .07), (0, 0, h + .035), .014), at(C.loft('py', [[(-.27, -.27, 0), (.27, -.27, 0), (.27, .27, 0), (-.27, .27, 0)], [(-.02, -.02, .13), (.02, -.02, .13), (.02, .02, .13), (-.02, .02, .13)]], M['capst'], cap_end=True, smooth=False), (0, 0, h + .07))]
    P += [b(M, 'blk', (.25, .03, .24), (0, -w / 2 - .012, .92), .01), b(M, 'accent', (.205, .02, .195), (0, -w / 2 - .03, .92), .008), tl(M, [(-.03, -w / 2 - .04, .985), (-.03, -w / 2 - .06, .98), (.03, -w / 2 - .06, .98), (.03, -w / 2 - .04, .985)], .005, 'chromy')]
    P += [at(p, (w / 2 + .012, 0, .9)) for p in flagarm(M, 0, 0, 0)]
    for s in (-1, 1):        # a coach lamp on each cheek
        pass
    P += [at(C.lathe('post', [(.05, 0), (.05, .02), (.018, .035), (.016, .10), (.05, .115), (.058, .125)], 14, M['blk']), (0, 0, h + .18)), at(C.lathe('gl', [(.045, 0), (.062, .13), (0, .13)], 6, M['lampg'], smooth=False), (0, 0, h + .305)), at(C.lathe('hat', [(.082, 0), (.085, .012), (.03, .07), (.012, .085), (.014, .10), (0, .115)], 6, M['blk'], smooth=False), (0, 0, h + .435))]
    return fin(P, desc='a brick pillar with an iron letter box and a lantern on top')


def bin_(M, x, m, rot, q):
    P = []
    rg = lambda w, d, z: [(px, py, z) for px, py, _ in C.rrect_path(w, d, .05, z, 4)]
    P.append(C.loft('bin', [rg(.44, .46, .07), rg(.47, .50, .3), rg(.53, .60, .88), rg(.55, .62, .885), rg(.56, .635, .93), rg(.56, .635, .95)], M[m], cap_start=True, cap_end=True))
    lid = C.softbox('lid', (.585, .69, .07), radius=.032, step=.03, mat=M[m], loc=(0, -.01, .985))
    for v in lid.data.vertices:
        v.co.z += .03 * (1 - (v.co.x / .3) ** 2) * (v.co.z > .985)
    P.append(lid)
    P += [tl(M, [(-.19, .33, .93), (-.19, .40, .95), (.19, .40, .95), (.19, .33, .93)], .015, m), b(M, m, (.36, .02, .30), (0, -.262, .52), .008, RX(-6.5))]
    for s in (-1, 1):
        P += [at(C.lathe('wh', [(0, -.025), (.05, -.027), (.055, -.02), (.09, -.02), (.10, -.012), (.10, .012), (.09, .02), (.055, .02), (.05, .027), (0, .025)], 26, M['blk']), (s * .245, .235, .10), RY(90)), b(M, m, (.035, .05, .5), (s * .235, .1, .5), .01)]
    P.append(tl(M, [(-.24, .235, .10), (.24, .235, .10)], .012, 'galv'))
    return [at(p, (x, 0, 0), RZ(rot)) for p in P]


def yd_bins():
    M, q = F.Lazy(), random.Random(1)
    P = bin_(M, -.36, 'bink', 3, q) + bin_(M, .33, 'binb', -4, q)
    # a hose on its reel beside them, the end trailing on the ground
    P += [b(M, 'blk', (.34, .05, .05), (1.0, .2, .28), .01), b(M, 'blk', (.05, .24, .5), (.86, .2, .25), .012), b(M, 'blk', (.05, .24, .5), (1.14, .2, .25), .012)]
    pts = []
    for i in range(150):
        a = i * TAU / 24
        k = i // 24
        pts.append((.90 + .20 * abs(((i / 24 / 1.0) % 2) - 1), .2 + (.125 + .012 * (k // 2)) * math.cos(a), .30 + (.125 + .012 * (k // 2)) * math.sin(a)))
    pts += [(1.0, .0, .12), (.95, -.18, .02), (.7, -.34, .015), (.3, -.42, .015), (.0, -.36, .015)]
    P.append(C.tube('hose', pts, .0105, M['binp'], res=2, bevel_res=1))
    P.append(at(C.lathe('noz', [(.012, 0), (.016, .02), (.011, .07), (.017, .10), (0, .10)], 12, M['yelp']), (.0, -.36, .015), RY(-90)))
    return fin(P, desc='the wheeled bins and the garden hose')


def yd_hoop():
    M, P = F.Lazy(), []
    P += [tl(M, [(0, .55, 0), (0, .55, 2.55), (0, .28, 3.05)], .055, 'blk'), at(C.lathe('fl', [(0, 0), (.16, 0), (.16, .015), (.075, .02), (.065, .07), (0, .07)], 26, M['blk']), (0, .55, 0))]
    for z0, z1 in ((2.62, 2.98), (3.02, 3.42)):
        for s in (-1, 1):
            P.append(tl(M, [(s * .05, .5 - .0, z0), (s * .16, -.02, z1)], .017, 'blk'))
    Z = 3.42
    P += [b(M, 'poly', (1.32, .022, .86), (0, -.05, Z), .006)]
    for s in (-1, 1):
        P += [b(M, 'blk', (.045, .05, .95), (s * .675, -.05, Z), .008), b(M, 'blk', (1.39, .05, .045), (0, -.05, Z + s * .45), .008), b(M, 'redp', (.035, .004, .45), (s * .28, -.063, Z - .14), .001), b(M, 'redp', (.59, .004, .035), (0, -.063, Z - .14 + s * .21), .001)]
    P += [b(M, 'blk', (1.32, .09, .07), (0, -.055, Z - .50), .025), b(M, 'orng', (.16, .10, .10), (0, -.10, 3.05), .012)]
    c = (0, -.385, 3.05)
    P.append(C.poly_tube('rim', [(c[0] + .228 * math.cos(a), c[1] + .228 * math.sin(a), c[2]) for a in [TAU * k / 40 for k in range(40)]], .0095, M['orng'], closed=True, sides=8))
    for k in range(12):      # the net: strings that cross and draw in
        for sg in (-1, 1):
            pts = [(c[0] + r * math.cos(TAU * k / 12 + sg * t * 1.05), c[1] + r * math.sin(TAU * k / 12 + sg * t * 1.05), c[2] - h) for t, r, h in ((0, .222, .01), (.25, .195, .12), (.5, .165, .22), (.75, .145, .32), (1, .150, .43))]
            P.append(C.poly_tube('net', pts, .0035, M['netw'], closed=False, sides=4))
    # the ball left at the foot of the pole
    P.append(at(C.lathe('ball', [(.119 * math.cos(a), .119 * math.sin(a)) for a in [(-.5 + k / 14) * math.pi for k in range(15)]], 26, M['orng'], cap=False), (.42, .1, .119)))
    for rot in (RX(0), RX(90), RY(90)):
        P.append(at(C.poly_tube('sm', [(.1195 * math.cos(a), .1195 * math.sin(a), 0) for a in [TAU * k / 32 for k in range(32)]], .002, M['blk'], closed=True, sides=4), (.42, .1, .119), RZ(25) @ rot))
    return fin(P, desc='a basketball hoop on its pole, the ball left under it')


def yd_fence():
    """2.4 m of cedar privacy fence: a capped post, three rails, dog-eared boards a little uneven, each with its own nails"""
    M, P, r = F.Lazy(), [], random.Random(6)
    w = 2.4
    P += [b(M, 'cedarb', (.095, .095, 1.92), (-w / 2, 0, .96), .006, uv=.5), b(M, 'cedarb', (.135, .135, .025), (-w / 2, 0, 1.932), .006), at(C.loft('pc', [[(-.05, -.05, 0), (.05, -.05, 0), (.05, .05, 0), (-.05, .05, 0)], [(-.004, -.004, .05), (.004, -.004, .05), (.004, .004, .05), (-.004, .004, .05)]], M['cedarb'], cap_end=True, smooth=False), (-w / 2, 0, 1.944))]
    for z in (.32, .95, 1.55):
        P.append(b(M, 'cedarb', (w, .038, .085), (0, .035, z), .004, uv=.5))
    n = 17
    for i in range(n):
        x = -w / 2 + .05 + (i + .5) * (w - .05) / n
        h, bw = 1.80 + r.uniform(-.012, .012), .134
        o = K.mesh_prism(M, bw, h) if hasattr(K, 'mesh_prism') else None
        prof = [(-bw / 2, 0), (bw / 2, 0), (bw / 2, h - .035), (bw / 2 - .032, h), (-bw / 2 + .032, h), (-bw / 2, h - .035)]
        o = C.loft('bd', [[(px, y, pz) for px, pz in prof] for y in (-.010, .010)], M['cedarb'], cap_start=True, cap_end=True, smooth=False)
        C.uv_box(o, .5, rot90=False, offset=(r.random(), r.random()))
        P.append(at(o, (x, 0, .035), RY(r.uniform(-.35, .35))))
    return fin(P, desc='a run of cedar privacy fence', _keep_origin=True)


def yd_shed():
    M, P = F.Lazy(), []
    W, D, H = 2.5, 2.0, 1.95
    P += [b(M, 'flag', (W + .2, D + .2, .10), (0, 0, .05), .01), b(M, 'trim', (W - .02, D - .02, H), (0, 0, .1 + H / 2), .003)]
    for f, (ln, off) in enumerate(((W, D / 2), (D, W / 2), (W, D / 2), (D, W / 2))):       # lapped boards on every side
        for k in range(int(H / .135)):
            z = .17 + k * .135
            o = C.rbox('lap', (ln + .01, .018, .15), (0, -off - .006, z), M['accent'], bev=.003, segs=1, uv=.7)
            o.data.transform(Matrix.Translation((0, 0, z)) @ Matrix.Translation((0, -off, 0)) @ RX(-4) @ Matrix.Translation((0, off, 0)) @ Matrix.Translation((0, 0, -z)))
            P.append(at(o, (0, 0, 0), RZ(90 * f)))
    for sx in (-1, 1):
        for sy in (-1, 1):
            P += [b(M, 'trim', (.09, .03, H), (sx * (W / 2 - .03), sy * (D / 2 + .022), .1 + H / 2), .004, uv=.5), b(M, 'trim', (.03, .09, H), (sx * (W / 2 + .022), sy * (D / 2 - .03), .1 + H / 2), .004, uv=.5)]
    # double doors with Z braces, strap hinges, a hasp
    P.append(b(M, 'trim', (1.36, .03, 1.78), (0, -D / 2 - .022, 1.0), .004))
    for s in (-1, 1):
        x = s * .315
        for i in range(5):
            P.append(b(M, 'accent', (.118, .02, 1.66), (x + (i - 2) * .121, -D / 2 - .046, .98), .004, uv=.6))
        for z in (.30, .98, 1.68):
            P.append(b(M, 'trim', (.60, .022, .10), (x, -D / 2 - .066, z), .004, uv=.5))
        for z0, z1 in ((.35, .93), (1.03, 1.63)):
            a = math.degrees(math.atan2(z1 - z0, .54))
            P.append(b(M, 'trim', (math.hypot(.50, z1 - z0) - .05, .018, .085), (x, -D / 2 - .064, (z0 + z1) / 2), .004, RY(-a * s), uv=.5))
        for z in (.30, 1.68):
            P.append(b(M, 'blk', (.24, .008, .04), (s * .52, -D / 2 - .082, z), .003))
    P += [b(M, 'blk', (.14, .012, .035), (0, -D / 2 - .084, .98), .003), at(C.lathe('lk', [(0, 0), (.024, 0), (.024, .012), (0, .014)], 14, M['chromy']), (.03, -D / 2 - .09, .945), RX(90))]
    # gable roof: shingles, bargeboards, a vent, a window in the flank with a planted box
    z0, rise, ov = .1 + H, .62, .16
    for s in (-1, 1):
        ln = math.hypot(D / 2 + ov, rise * (D / 2 + ov) / (D / 2))
        a = math.degrees(math.atan2(rise, D / 2))
        n = 7
        for k in range(n):
            o = C.rbox('sh', (W + .32, ln / n + .035, .018), (0, 0, 0), M['shing'], bev=.004, segs=1, uv=.9)
            t = (k + .5) / n
            P.append(at(o, (0, s * (D / 2 + ov) * (1 - t), z0 + rise - rise * (D / 2 + ov) / (D / 2) * (1 - t) + .03 + .004 * k), RX(-s * a + s * 1.4)))
        for sx in (-1, 1):
            P.append(at(C.rbox('bg', (.028, ln, .12), (0, 0, 0), M['trim'], bev=.004, uv=.5), (sx * (W / 2 + .165), s * (D / 2 + ov) / 2, z0 + rise - rise * (D / 2 + ov) / D - .02), RX(-s * a)))
    P.append(b(M, 'shing', (W + .34, .17, .03), (0, 0, z0 + rise + .055), .012))
    for sx in (-1, 1):
        g = C.mesh_obj('gb', [(sx * (W / 2 - .005), -D / 2, z0 - .02), (sx * (W / 2 - .005), D / 2, z0 - .02), (sx * (W / 2 - .005), 0, z0 + rise)], [(0, 1, 2), (2, 1, 0)], M['accent'])
        C.uv_box(g, .7)
        P.append(g)
        P.append(b(M, 'trim', (.03, .34, .28), (sx * (W / 2 + .012), 0, z0 + .22), .006))
        for k in range(5):
            P.append(b(M, 'trim', (.02, .28, .012), (sx * (W / 2 + .034), 0, z0 + .12 + k * .048), .002, RY(sx * 35)))
    x = W / 2 + .02
    P += [b(M, 'trim', (.04, .72, .72), (x, 0, 1.28), .006), b(M, 'heart', (.045, .6, .6), (x + .002, 0, 1.28), .002)]
    P += [b(M, 'trim', (.05, .022, .6), (x + .004, 0, 1.28), .003), b(M, 'trim', (.05, .6, .022), (x + .004, 0, 1.28), .003), b(M, 'cedarb', (.16, .74, .15), (x + .09, 0, .83), .008)]
    q, L = random.Random(3), Leafage()
    P += [at(p, (x + .09, 0, 0), RZ(90)) for p in daisies(M, L, 0, 0, .64, .10, .9, 26, ['redf', 'pinkf', 'whitef'], q, (.08, .16))]
    lf = L.build(M['leaves'])
    P.append(at(lf, (x + .09, 0, 0), RZ(90)))
    return fin(P, desc='a garden shed: lapped boards, braced doors, a shingle roof and a window box')


def yd_swing():
    M, P = F.Lazy(), []
    H = 2.25
    P.append(b(M, 'cedarb', (3.5, .10, .14), (-.2, 0, H), .01, uv=.5))
    for x in (-1.9, 1.5):
        for s in (-1, 1):
            a = Vector((x, s * .95, 0))
            t = Vector((x, s * .06, H + .02))
            o = C.rbox('leg', (.095, .095, (t - a).length), (0, 0, 0), M['cedarb'], bev=.008, uv=.5)
            P.append(at(o, tuple((a + t) / 2), RX(math.degrees(math.atan2(s * .89, H)))))
        P.append(b(M, 'cedarb', (.06, 1.28, .09), (x, 0, .72), .006, uv=.5))
    for i, x in enumerate((-1.3, -.55)):
        for s in (-1, 1):
            P.append(tl(M, [(x + s * .21, 0, H - .07), (x + s * .21, .02 + .10 * i, .52)], .006, 'galv'))
            P.append(tl(M, [(x + s * .21, .02 + .05 * i, 1.35), (x + s * .21, .02 + .10 * i, .75)], .015, 'yelp'))
            P.append(at(C.poly_tube('hk', [(.018 * math.cos(a), 0, .018 * math.sin(a)) for a in [TAU * k / 12 for k in range(12)]], .004, M['galv'], closed=True, sides=5), (x + s * .21, 0, H - .085)))
        rg = [[(x + u * .24, .02 + .10 * i + v * .08, .52 - .085 * math.cos(u * 1.5) + .0) for v in (-1, 1)] for u in [k / 8 - 1 for k in range(17)]]
        o = C.loft('seat', rg, M['redp' if i else 'bluep'], closed=False)
        C.solidify(o, .012)
        P.append(o)
    # trapeze bar with rings
    for s in (-1, 1):
        P.append(tl(M, [(.25 + s * .22, 0, H - .07), (.25 + s * .22, 0, 1.25)], .006, 'galv'))
        P.append(C.poly_tube('rg', [(.25 + s * .22 + .075 * math.cos(a), 0, 1.18 + .075 * math.sin(a)) for a in [TAU * k / 20 for k in range(20)]], .012, M['yelp'], closed=True, sides=8))
    P.append(tl(M, [(.03, 0, 1.40), (.47, 0, 1.40)], .017, 'yelp'))
    # the platform, its ladder, a slide off the front and a striped canvas over it
    X = 2.05
    for x in (X - .5, X + .5):
        for y in (-.5, .5):
            P.append(b(M, 'cedarb', (.09, .09, 2.55), (x, y, 1.275), .008, uv=.5))
    for k in range(8):
        P.append(b(M, 'cedarb', (1.08, .125, .028), (X, -.47 + k * .134, 1.22), .005, uv=.5))
    for y, z in ((.5, 1.55), (.5, 1.9)):
        P.append(b(M, 'cedarb', (1.0, .035, .09), (X, y, z), .005, uv=.5))
    for z in (1.55, 1.9):
        P.append(b(M, 'cedarb', (.035, 1.0, .09), (X + .5, 0, z), .005, uv=.5))
    for k in range(5):
        P.append(tl(M, [(X + .02, .54 + .30 * (1 - k / 5), .22 + k * .22), (X + .42, .54 + .30 * (1 - k / 5), .22 + k * .22)], .018, 'yelp'))
    for x in (X + .0, X + .44):
        P.append(tl(M, [(x, .92, 0), (x, .56, 1.24)], .028, 'cedarb'))
    prof = lambda t: (-.52 - 1.95 * t, 1.23 * (1 - t) ** 1.18 + .16 * t + .07 * math.sin(t * TAU * 1.0))
    sl = []
    for k in range(25):
        y, z = prof(k / 24)
        sl.append([(X + px, y, z + pz) for px, pz in ((-.27, .13), (-.255, .14), (-.235, .02), (-.17, 0), (.17, 0), (.235, .02), (.255, .14), (.27, .13), (.245, -.01), (.18, -.025), (-.18, -.025), (-.245, -.01))])
    P.append(C.loft('slide', sl, M['bluep'], cap_start=False, cap_end=False))
    rg = [[(X - .62 + 1.24 * u, -.64 + 1.28 * v, 2.62 + .42 * (1 - abs(2 * v - 1)) - .05 * math.sin(math.pi * u) * math.sin(TAU * v) ** 2) for u in [i / 8 for i in range(9)]] for v in [j / 14 for j in range(15)]]
    o = C.loft('can', rg, M['canv'], closed=False, smooth=False)
    C.solidify(o, .006)
    P.append(o)
    return fin(P, desc="the children's swing set: two swings, rings, a platform with a ladder, a slide and a canvas")


def yd_patio():
    M, P, r = F.Lazy(), [], random.Random(14)
    # irregular flags, each its own stone
    y = -1.55
    while y < 1.5:
        h = r.uniform(.42, .60)
        x = -1.9
        while x < 1.85:
            w = min(r.uniform(.45, .85), 1.95 - x)
            if w > .18:
                P.append(b(M, 'flag', (w - .025, h - .025, .06), (x + w / 2, y + h / 2, .015 + r.uniform(-.004, .005)), .012, RZ(r.uniform(-.8, .8)), uv=.8))
            x += w
        y += h
    # kettle grill
    g = lambda o: at(o, (-1.25, .85, 0))
    P += [g(C.lathe('kb', [(0, .52), (.10, .525), (.2, .57), (.265, .66), (.285, .76), (.292, .765), (.292, .775), (.28, .775)], 36, M['blk'])), g(C.lathe('kl', [(.29, .785), (.296, .79), (.28, .86), (.22, .95), (.12, 1.0), (0, 1.015)], 36, M['redp'])), g(tl(M, [(-.07, 0, 1.0), (-.07, 0, 1.06), (.07, 0, 1.06), (.07, 0, 1.0)], .010, 'cedarb')), g(C.lathe('ash', [(0, .30), (.13, .30), (.14, .36), (.135, .36), (.125, .31), (0, .31)], 26, M['galv']))]
    for k in range(3):
        a = TAU * k / 3 + .5
        P.append(g(tl(M, [(.16 * math.cos(a), .16 * math.sin(a), .56), (.31 * math.cos(a), .31 * math.sin(a), .02)], .011, 'galv')))
    P += [g(b(M, 'cedarb', (.30, .42, .022), (.46, 0, .76), .006)), g(tl(M, [(.42, -.12, .775), (.42, .20, .775)], .007, 'chromy'))]
    # table, four chairs, a parasol
    T = (.45, -.15)
    P += [at(C.lathe('tt', [(0, .72), (.56, .72), (.575, .73), (.575, .745), (.56, .755), (0, .755)], 44, M['cedarb']), (*T, 0)), at(C.lathe('tb', [(.27, 0), (.27, .03), (.05, .06), (.035, .1), (.035, .72)], 26, M['blk']), (*T, 0))]
    P.append(at(C.lathe('ps', [(.019, .7), (.019, 2.42), (.03, 2.43), (.012, 2.52), (0, 2.53)], 14, M['cedarb']), (*T, 0)))
    n = 8
    pt = lambda k, t: ((1.32 * t) * math.cos(TAU * k / n), (1.32 * t) * math.sin(TAU * k / n), 2.40 - .46 * t ** 1.25)
    for k in range(n):       # eight gores that hang a little between the ribs, a scalloped valance
        rg = []
        for i in range(7):
            t = .02 + .98 * i / 6
            A, B = Vector(pt(k, t)), Vector(pt(k + 1, t))
            rg.append([tuple(A.lerp(B, u) - Vector((0, 0, .055 * t * math.sin(math.pi * u)))) for u in (0, .25, .5, .75, 1)])
        A, B = Vector(pt(k, 1)), Vector(pt(k + 1, 1))
        rg.append([tuple(A.lerp(B, u) - Vector((0, 0, .055 * math.sin(math.pi * u) + .10 + .035 * math.sin(math.pi * u)))) for u in (0, .25, .5, .75, 1)])
        o = C.loft('gore', rg, M['accent' if k % 2 else 'canv'], closed=False)
        C.solidify(o, .004)
        P.append(at(o, (*T, 0)))
        P.append(at(tl(M, [(.03 * math.cos(TAU * k / n), .03 * math.sin(TAU * k / n), 2.03), tuple(Vector(pt(k, .55)) - Vector((0, 0, .02)))], .006, 'cedarb'), (*T, 0)))
        P.append(at(tl(M, [tuple(Vector(pt(k, t)) - Vector((0, 0, .015))) for t in (.03, .4, .7, .99)], .006, 'cedarb'), (*T, 0)))
    for k in range(4):
        a = 45 + 90 * k
        ch = []
        for i in range(6):
            ch.append(b(M, 'cedarb', (.42, .062, .020), (0, -.19 + i * .074, .445), .005, uv=.5))
        for s in (-1, 1):
            ch += [tl(M, [(s * .22, -.23, 0), (s * .22, -.21, .44)], .014, 'blk'), tl(M, [(s * .22, .26, 0), (s * .22, .20, .44), (s * .22, .30, .92)], .014, 'blk'), tl(M, [(s * .22, -.21, .44), (s * .22, .20, .44)], .012, 'blk'), tl(M, [(s * .24, .24, .66), (s * .25, -.18, .66), (s * .225, -.21, .44)], .012, 'blk', True)]
        for i in range(4):
            ch.append(b(M, 'cedarb', (.42, .016, .075), (0, .235 + i * .022, .58 + i * .095), .005, RX(-13), uv=.5))
        P += [at(o, (T[0] + 1.0 * math.sin(math.radians(a)), T[1] - 1.0 * math.cos(math.radians(a)), .04), RZ(a + 180 + r.uniform(-9, 9))) for o in ch]
    return fin(P, desc='a flagstone patio: a kettle grill, a table with four chairs under a parasol')


def yd_veg():
    M, P, q, L = F.Lazy(), [], random.Random(8), Leafage()
    for j, y in enumerate((-.75, .75)):
        for s in (-1, 1):
            for k in range(2):
                P += [b(M, 'greyb', (2.3, .04, .145), (0, y + s * .48, .075 + k * .15), .006, uv=.5), b(M, 'greyb', (.04, .92, .145), (s * 1.13, y, .075 + k * .15), .006, uv=.5)]
            P += [b(M, 'greyb', (.075, .075, .36), (s * 1.09, y + z * .43, .18), .006, uv=.5) for z in (-1, 1)]
        o = C.grid('soil', 2.2, .92, 26, 11, .27, mat=M['soil'])
        for v in o.data.vertices:
            v.co.y += y
            v.co.z += q.uniform(-.014, .018)
        C.uv_box(o, .5)
        P.append(o)
    for i in range(3):       # tomatoes in their wire cages
        x = -.75 + i * .75
        for z, R_ in ((.42, .15), (.68, .17), (.94, .19), (1.2, .21)):
            P.append(C.poly_tube('cg', [(x + R_ * math.cos(a), .75 + R_ * math.sin(a), z) for a in [TAU * k / 18 for k in range(18)]], .0035, M['galv'], closed=True, sides=4))
        for k in range(4):
            a = TAU * k / 4
            P.append(tl(M, [(x + .13 * math.cos(a), .75 + .13 * math.sin(a), .27), (x + .215 * math.cos(a), .75 + .215 * math.sin(a), 1.24)], .0035, 'galv'))
        for k in range(230):
            z, a = q.uniform(.34, 1.26), q.random() * TAU
            d = .19 * math.sqrt(q.random())
            L.leaf(Vector((x + d * math.cos(a), .75 + d * math.sin(a), z)), Vector((math.cos(a), math.sin(a), q.uniform(-.5, .6))), Vector((0, 0, 1)), q.uniform(.06, .10), .3, q)
        for k in range(11):
            a, z, r_ = q.random() * TAU, q.uniform(.42, 1.1), q.uniform(.022, .034)
            P.append(at(C.lathe('to', [(r_ * math.cos(t), r_ * .88 * math.sin(t)) for t in [(-.5 + i_ / 7) * math.pi for i_ in range(8)]], 10, M['tom'], cap=False), (x + .19 * math.cos(a), .75 + .19 * math.sin(a), z)))
    for i in range(9):       # lettuces in a row, herbs behind them
        x = -.98 + i * .245
        for k in range(30):
            a, u = k * 2.399, (k + 1) / 30
            L.leaf(Vector((x, -.95, .27)), Vector((math.cos(a), math.sin(a), 1.9 - 1.6 * u)), Vector((0, 0, 1)), .06 + .06 * u, .5, q)
        P += bush(M, L, (x, -.58, .26), .085, .20, 90, 30 + i, (.03, .045))
    P += [b(M, 'trim', (.09, .008, .06), (-.98, -1.2 + .1, .40), .002), b(M, 'greyb', (.018, .008, .16), (-.98, -1.095, .32), .002)]
    return fin(P, L, M, 'two raised vegetable beds: tomatoes in wire cages, lettuces and herbs')


def yd_bath():
    M, P, q, L = F.Lazy(), [], random.Random(5), Leafage()
    P.append(C.lathe('bb', [(0, 0), (.21, 0), (.21, .05), (.17, .07), (.11, .10), (.085, .16), (.10, .22), (.075, .28), (.062, .42), (.07, .56), (.10, .60), (.075, .64), (.12, .69), (.24, .73), (.33, .78), (.345, .80), (.34, .815), (.31, .805), (.2, .765), (0, .75)], 44, M['capst']))
    P.append(C.lathe('wt', [(0, .787), (.285, .787)], 40, M['water']))
    P.append(C.lathe('ring', [(.0, .05), (.4, .05), (.62, .03), (.72, -.01)], 40, M['mulch']))
    for i in range(24):
        a = TAU * i / 24
        s = q.uniform(.06, .085)
        P.append(at(C.softbox('st', (s * 2, s * 1.7, s * 1.3), radius=s * .62, step=s * .5, mat=M['flag'], loc=(0, 0, 0)), (.74 * math.cos(a), .74 * math.sin(a), .03), RZ(q.uniform(0, 180))))
    for i in range(6):
        a = TAU * i / 6 + .3
        P += daisies(M, L, .50 * math.cos(a), .50 * math.sin(a), .34, .34, .04, 15, [['purpf', 'whitef'], ['yelf'], ['pinkf', 'whitef']][i % 3], q)
    # two small brown birds: one drinking, one on the rim
    for x, y, rz, tip in ((.27, .10, 200, 34), (-.22, -.24, 70, -6)):
        o = [C.lathe('bd', [(0, -.055), (.018, -.045), (.030, -.015), (.032, .012), (.024, .038), (.012, .05), (0, .052)], 14, M['mulch']), at(C.lathe('hd', [(.020 * math.cos(t), .020 * math.sin(t)) for t in [(-.5 + k / 8) * math.pi for k in range(9)]], 12, M['mulch'], cap=False), (0, -.018, .052)), at(C.lathe('bk', [(.006, 0), (0, .016)], 8, M['yelp']), (0, -.018, .070)), at(C.rbox('tl', (.022, .005, .055), (0, 0, 0), M['mulch'], bev=.002, segs=1), (0, .010, -.072), RX(12))]
        P += [at(p, (x, y, .85), RZ(rz) @ RX(68 + tip)) for p in o]
        P += [tl(M, [(x + s * .010, y, .805), (x + s * .008, y, .835)], .0018, 'yelp') for s in (-1, 1)]
    return fin(P, L, M, 'a stone birdbath in a ring of flowers, two birds on it')


B = {k: v for k, v in list(globals().items()) if k.startswith('yd_')}
VIEWS = {'yd_bed': [((1.6, -3.4, 1.5), (0, 0, .4), 36)], 'yd_bed2': [((1.4, -3.0, 1.4), (0, 0, .4), 36)], 'yd_mail': [((1.2, -2.3, 1.5), (0, 0, .7), 38)], 'yd_mail2': [((1.4, -2.4, 1.6), (0, 0, .8), 38)], 'yd_bins': [((1.6, -2.8, 1.7), (.2, 0, .45), 38)],
         'yd_hoop': [((2.6, -4.6, 1.9), (0, 0, 2.0), 30)], 'yd_fence': [((1.8, -3.6, 1.6), (0, 0, .95), 34)], 'yd_shed': [((3.6, -4.6, 1.9), (0, 0, 1.2), 32)], 'yd_swing': [((3.4, -6.6, 2.2), (.4, -.4, 1.2), 32)], 'yd_patio': [((3.2, -5.2, 2.4), (0, 0, .9), 32)],
         'yd_veg': [((2.0, -3.8, 1.9), (0, 0, .5), 34)], 'yd_bath': [((1.0, -2.2, 1.6), (0, 0, .45), 36)]}

if __name__ == '__main__':
    C.OUT_DIR, C.CATALOG, C.PREVIEW_DIR = OUT, os.path.join(OUT, 'catalog.json'), os.path.join(HERE, '..', '..', 'scratch', 'office-look3', 'out', 'yards')
    os.makedirs(C.PREVIEW_DIR, exist_ok=True)
    want = [a for a in C.args() if a not in ('all', 'look')] or list(B)
    for nm in want:
        C.reset(); C.MATS.clear(); random.seed(nm)
        objs, desc, kw = B[nm]()
        RS.shoot(objs[0], nm, VIEWS[nm])
        print('TRIS', nm, C.tri_count(objs[0]))
        if 'look' not in C.args():
            C.finish(nm, objs, desc, {}, lod_ratio=.18, render=False, extra={'_keep_origin': True, **kw})
