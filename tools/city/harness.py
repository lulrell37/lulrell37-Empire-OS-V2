"""The harness, to be worn: the suits on their stands in Castle Doom (tools/interiors/castle_in.py stand) cut up by limb and laid onto the body's own bind
pose, so every plate goes on its bone in the game (src/harness.js). One set of plates for every body: its metal is chosen in the game. And the arms he
carries, each with its grip at the origin and its length along +Z (the game's +Y).
    .tools/blender.sh -b -t 3 --python tools/city/harness.py -- hw_chest hw_longsword ...
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); sys.path.insert(0, os.path.join(HERE, '..', 'interiors'))
import marches as K
from marches import F, C, at, move, box, turned, pipe, RX, RY, RZ, TAU, Vector, Matrix, mesh, flat, glow, limb, boulder, bell, briar
import castle_in as I
import bpy, bmesh
from mathutils.bvhtree import BVHTree
C.OUT_DIR = os.path.join(F.ROOT, 'assets', 'models', 'fronts'); C.CATALOG = os.path.join(C.OUT_DIR, 'catalog.json'); C.PREVIEW_DIR = os.path.join(F.ROOT, 'scratch', 'office-look3', 'out', 'fronts')   # castle_in points these at the rooms' folder

KEEP = ({'origin': (0, 0, 0)}, {'_none': 0})
F.Lazy.MAKE.update({
    'steel': lambda: C.pbr('hw_metal', asset='Metal032', tint=(.50, .51, .52), mix=.9, rough=.33, metal=.95, normal=.5),
    'trim': lambda: C.pbr('hw_trim', asset='Metal032', tint=(.46, .33, .13), mix=.9, rough=.36, metal=.95, normal=.5),
    'grip': lambda: C.pbr('hw_grip', asset='Leather026', tint=(.10, .045, .028), mix=.9, rough=.6, normal=.9), 'soot': lambda: flat('hw_dark', (.006, .006, .007), .9),
    'wood': lambda: C.pbr('hw_wood', asset='Wood049', tint=(.17, .10, .055), mix=.85, rough=.62, normal=.9), 'face': lambda: C.pbr('hw_shield_face', asset='Leather026', tint=(.82, .79, .72), mix=.92, rough=.55, normal=.5),
    'red': lambda: C.pbr('hw_red', asset='Leather026', tint=(.42, .022, .02), mix=.93, rough=.5, normal=.5), 'hood': lambda: C.pbr('hw_hood', asset='Fabric026', tint=(.10, .085, .07), mix=.95, rough=.95, normal=.9), 'rune': lambda: glow('hw_rune', (.3, 1., .6), (.2, 1., .5), 2.6),
})
Lz = F.Lazy
METAL, TRIM = F.Lazy.MAKE['steel'], F.Lazy.MAKE['trim']   # every suit's metal and its trim come out under two names; the game chooses their colour
SUIT = {'cross': ('steel', 'bras'), 'iron': ('dst', 'iron'), 'ash': ('dst', None), 'bell': ('bras', 'dst'), 'crown': ('gild', 'steel')}


def lerp(T, u):
    """T: [(u, values…)] rising or falling in u"""
    if (T[0][0] - T[-1][0]) * 1 > 0: T = T[::-1]
    if u <= T[0][0]: a, b = T[0], T[1]
    elif u >= T[-1][0]: a, b = T[-2], T[-1]
    else: a, b = next((p, q) for p, q in zip(T, T[1:]) if p[0] <= u <= q[0])
    t = (u - a[0]) / (b[0] - a[0]); return [p + (q - p) * t for p, q in zip(a[1:], b[1:])]


# the body in its bind pose, game axes (x its left, y up, z the way it faces), measured off the models. u = the stand's own height
TORSO = [(.52, .60, -.137, 1.20, 1.16), (.655, .765, -.137, 1.20, 1.16), (.80, .905, -.137, 1.16, 1.14), (.98, 1.055, -.135, 1.14, 1.10), (1.14, 1.16, -.131, 1.13, 1.08), (1.26, 1.27, -.135, 1.13, 1.06), (1.405, 1.392, -.143, 1.10, 1.08), (1.47, 1.462, -.135, 1.10, 1.20), (1.56, 1.52, -.120, 1.10, 1.22)]
ARM = [(1.52, .10, 1.372, -.150, 1.10), (1.405, .172, 1.368, -.150, 1.10), (1.24, .285, 1.362, -.153, 1.08), (1.055, .398, 1.377, -.154, 1.05), (.93, .505, 1.386, -.120, 1.10), (.80, .632, 1.404, -.030, 1.02), (.74, .672, 1.402, .045, 1.05), (.69, .706, 1.398, .085, 1.05), (.615, .80, 1.396, .135, 1.05)]
SARM = [(1.52, .230, 0), (1.405, .240, 0), (1.24, .272, 0), (1.055, .288, -.004), (.93, .296, -.012), (.80, .301, -.028), (.69, .303, -.036), (.615, .303, -.04)]
LEG = [(.84, .102, .93, -.128, 1.32), (.66, .122, .69, -.134, 1.32), (.53, .148, .56, -.124, 1.34), (.485, .158, .505, -.120, 1.24), (.33, .182, .315, -.156, 1.22), (.2, .211, .17, -.166, 1.52), (.135, .219, .085, -.170, 1.42)]


def torso(p):
    y, z0, sx, sz = lerp(TORSO, p.z); return (p.x * sx, y, z0 - p.y * sz)


def arm(s, hand=False):
    def f(p):
        cx, cy = lerp(SARM, p.z); X, Y, Z, k = lerp(ARM, p.z); a, b = lerp(ARM, p.z + .02), lerp(ARM, p.z - .02); t = Vector((b[0] - a[0], 0, b[2] - a[2])).normalized(); w = Vector((-t.z, 0, t.x))   # w: forward, square to the limb
        o, fw = (p.x * s - cx) * k, -(p.y - cy) * k
        q = Vector((X, Y, Z)) + (w * (-o) + Vector((0, fw, 0)) if hand else Vector((0, o, 0)) + w * fw); return (q.x * s, q.y, q.z)
    return f


def leg(s):
    def f(p): X, Y, Z, k = lerp(LEG, p.z); return ((X + (p.x * s - .102) * k) * s, Y, Z - p.y * k)
    return f


def foot(s): return lambda p: ((.234 + (p.x * s - .106) * 1.32) * s, -.166 + (p.z - .112) * 1.22, -.128 + (-p.y - .02) * 1.22)


def head(p): return (p.x * 1.10, 1.543 + (p.z - 1.55) * .96, -.106 - p.y * 1.08)


MAP = {'chest': torso, 'fauld': torso, 'tabard': torso, 'skirtF': torso, 'skirtB': torso, 'belt': torso, 'cape': torso, 'helm': head, 'spaulder': arm, 'arm': arm, 'vambrace': arm, 'tasset': leg, 'cuisse': leg, 'greave': leg, 'sabaton': foot}


def hug(o, tree):
    """a slit, a cross or a rivet on the front of a helm, bent to lie on the helm's own curve instead of standing off it as a straight bar"""
    b = bmesh.new(); b.from_mesh(o.data)
    if len(b.verts) > 1:
        for ax in (0, 2):
            E = [e for e in b.edges if abs((e.verts[0].co - e.verts[1].co)[ax]) > .02]
            if E: bmesh.ops.subdivide_edges(b, edges=E, cuts=9, use_grid_fill=True)
    X = [v.co.x for v in b.verts]; n = len(X); mx = sum(X) / n; my = sum(v.co.y for v in b.verts) / n; sxx = sum((x - mx) ** 2 for x in X); k = sum((v.co.x - mx) * (v.co.y - my) for v in b.verts) / sxx if sxx > 1e-9 else 0
    hw = max(abs(v.co.y - my - k * (v.co.x - mx)) for v in b.verts)
    for v in b.verts:
        off = v.co.y - my - k * (v.co.x - mx); q = Vector((v.co.x, -1, v.co.z)); hit = tree.ray_cast(q, Vector((0, 1, 0)))
        if not hit[0] or hit[0].y > -.045:                              # round the side: down onto the plate, square to it
            c, nn, _, _ = tree.find_nearest(Vector((v.co.x * .97, -.06, v.co.z)))
            if c: v.co.x, v.co.y = c.x + nn.x * (.0035 if off < 0 else -.004), c.y + nn.y * (.0035 if off < 0 else -.004)
        else: v.co.y = hit[0].y + (-.0035 if off < 0 else .004) * min(1, abs(off) / max(hw, 1e-6) * 1.6)
    b.to_mesh(o.data); b.free(); o.data.update()


def worn(kind, tags, fn, desc, **cam):
    mt, tr = SUIT[kind]; was = dict(F.Lazy.MAKE); F.Lazy.MAKE[mt] = METAL
    if tr: F.Lazy.MAKE[tr] = TRIM
    M, P = I.stand(kind, True)(); F.Lazy.MAKE.clear(); F.Lazy.MAKE.update(was); keep = [o for o, t in zip(P, P.tags) if t in tags]
    for o in P:
        if o not in keep: bpy.data.objects.remove(o, do_unlink=True)
    out = []
    for i, o in enumerate(keep):
        nm = o.data.materials[0].name if o.data.materials else ''; nf = len(o.data.polygons)
        if nf >= 8 and nm.startswith(('hw_metal', 'hw_trim')):          # beaten plate: no corners along its curves, and a rolled edge
            m = o.modifiers.new('round', 'SUBSURF'); m.levels = m.render_levels = 2 if nf < 170 else 1
        o = C.apply_mods(o); o.data.transform(o.matrix_basis); o.matrix_basis = Matrix.Identity(4); keep[i] = o
    if tags == ('helm',):
        zm = lambda o: sum(v.co.z for v in o.data.vertices) / len(o.data.vertices)
        for o in [o for o in keep if zm(o) < 1.48]: keep.remove(o); bpy.data.objects.remove(o, do_unlink=True)
        shell = keep[:1] if kind == 'cross' else keep[:2]; V, Fc = [], []
        for o in shell: k = len(V); V += [v.co.copy() for v in o.data.vertices]; Fc += [[k + i for i in q.vertices] for q in o.data.polygons]
        tree = BVHTree.FromPolygons(V, Fc)
        for o in keep[len(shell):]:
            ys = [v.co.y for v in o.data.vertices]
            if sum(ys) / len(ys) < -.08 and max(v.co.z for v in o.data.vertices) < 1.83 and len(o.data.polygons) < 90: hug(o, tree)
    for o in keep:
        for v in o.data.vertices: x, y, z = fn(v.co); v.co = (x, -z, y)
        o.data.update()
        out.append(o)
    return K.done(out, desc, **(cam or {'dir': (-.5, -1, .2)}))


def part(tag, kind='bell', side='L'):
    def f():
        limbs = tag not in ('chest', 'fauld', 'tabard', 'skirtF', 'skirtB', 'belt', 'cape', 'helm'); fn = MAP[tag](1) if limbs and tag not in ('sabaton',) else foot(1) if tag == 'sabaton' else MAP[tag]
        return worn(kind, (tag + side,) if limbs else (tag,), fn, 'worn: ' + tag)
    return f


for t in ('chest', 'fauld', 'tabard', 'skirtF', 'skirtB', 'belt', 'spaulder', 'arm', 'vambrace', 'tasset', 'cuisse', 'greave', 'sabaton'): globals()['hw_' + t.lower()] = part(t, 'cross' if t in ('tabard', 'skirtF', 'skirtB', 'belt') else 'bell')
hw_cape = part('cape', 'crown')
for k_ in ('cross', 'iron', 'ash', 'bell', 'crown'): globals()['hw_helm_' + k_] = part('helm', k_)


def fist(plate):
    """a hand closed on a hilt, in place of the body's open one (its fingers don't move): in the bind pose the arm runs out along +x, palm down, thumb forward.
    The hilt lies along the game's z through GRIP; the blade leaves on the thumb's side."""
    M = Lz(); P = []; G = (.722, 1.384, -.050); cv = lambda x, y, z: (x, -z, y); lea = 'grip'; top = 'steel' if plate else 'grip'
    el = lambda secs, m, n=24: P.append(C.loft('g', [[cv(x + sk * math.sin(t), y + b * math.sin(t), z + a * math.cos(t)) for t in [TAU * i / n for i in range(n)]] for x, y, z, b, a, sk in secs], M[m], cap_start=True, cap_end=True))
    el([(.612, 1.406, -.036, .034, .036, 0), (.640, 1.416, -.048, .031, .035, 0), (.668, 1.416, -.050, .021, .039, 0), (.706, 1.414, -.050, .016, .043, 0), (.738, 1.409, -.050, .014, .043, 0), (.752, 1.404, -.050, .010, .042, 0)], lea)
    if plate:                                                          # the flared cuff, the back plate in lames, the knuckle bar
        el([(.560, 1.394, -.080, .064, .068, .006), (.585, 1.398, -.062, .056, .060, .004), (.625, 1.410, -.044, .042, .046, 0), (.642, 1.416, -.049, .039, .044, 0)], 'steel')
        el([(.557, 1.394, -.081, .067, .071, .006), (.566, 1.395, -.075, .066, .070, .006)], 'trim')
        for k in range(4):
            x = .645 + .022 * k; P.append(C.loft('bk', [[cv(xx, 1.417 - .010 * (xx - .66) / .08 + (.030 - .002 * k + lift) * math.sin(t), -.050 + (.047 + .0014 * k) * math.cos(t)) for t in [math.radians(8 + 164 * i / 14) for i in range(15)]] for xx, lift in ((x, .0018), (x + .013, .0022), (x + .027, -.0006))], M['steel'], closed=False)); C.solidify(P[-1], .0022)
    for f in range(4):                                                  # little finger to forefinger, each wound round the hilt
        z = -.050 + (-.034 + .0227 * f); r = .0106 if f else .0094; L = (.92, 1.0, 1.04, 1.0)[f]; path = [(.742, 1.409), (.760 + .004 * L, 1.394), (.759 + .003 * L, 1.373), (.744, 1.359), (.722, 1.357), (.705, 1.366)]
        P.append(C.tube('fi', [cv(x, y, z) for x, y in path], radius=r, mat=M[lea], res=5, bevel_res=3))
        if plate:
            for (x0, y0), (x1, y1), w in zip(path, path[1:3] + path[3:4], (1.0, .98, .95)):
                d = Vector((x1 - x0, y1 - y0)); n = Vector((-d.y, d.x)).normalized(); n = n if n.dot(Vector(((x0 + x1) / 2 - G[0], (y0 + y1) / 2 - G[1]))) > 0 else -n
                P.append(C.loft('fl', [[cv(x0 + d.x * u + n.x * (r * w + .0026) * math.sin(t), y0 + d.y * u + n.y * (r * w + .0026) * math.sin(t), z + (r * w + .0024) * math.cos(t)) for t in [math.radians(6 + 168 * i / 8) for i in range(9)]] for u in (-.06, .3, .75, 1.08)], M['steel'], closed=False)); C.solidify(P[-1], .0016)
            P.append(at(turned(M, 'steel', [(0, .0125), (.009, .010), (.0115, .003), (.0115, 0)], (0, 0, 0), None, 14), cv(.752, 1.408, z), RY(38)))
    P.append(C.tube('th', [cv(x, y, z) for x, y, z in ((.668, 1.404, -.018), (.694, 1.392, .000), (.716, 1.372, .004), (.738, 1.364, -.002))], radius=.0115, mat=M[lea], res=5, bevel_res=3))
    if plate: P.append(C.tube('tp', [cv(x, y, z) for x, y, z in ((.676, 1.407, -.012), (.696, 1.396, .004), (.712, 1.381, .008))], radius=.0128, mat=M[top], res=5, bevel_res=3))
    return K.done(P, 'a closed gauntlet' if plate else 'a closed glove', dir=(.3, -1, .5))


def hw_gauntlet(): return fist(True)
def hw_glove(): return fist(False)


def hw_hood():
    """a deep hood and its mantle over the shoulders"""
    M = Lz(); R = random.Random(2); sec = []
    for z, w, d, y0, op in ((1.36, .245, .185, .0, 0), (1.44, .205, .165, .0, 0), (1.50, .135, .135, .01, .25), (1.55, .112, .13, .008, .9), (1.63, .118, .142, .0, 1.05), (1.72, .118, .148, -.005, 1.05), (1.80, .10, .135, .0, .95), (1.855, .06, .09, .015, .7), (1.88, .012, .02, .03, .3)):
        sec.append([(w * math.sin(a) * (1 + .02 * math.sin(a * 11 + z * 20)), y0 - d * -math.cos(a) * (1 + .018 * math.sin(a * 9 + z * 31)), z - .02 * math.cos(a * 2)) for a in [math.radians(-180 + op * 52 + (360 - op * 104) * i / 40) for i in range(41)]])
    o = C.loft('hood', sec, M['hood'], closed=False); C.solidify(o, .006); o = C.apply_mods(o)
    for v in o.data.vertices: p = v.co; q = head(p) if p.z > 1.55 else torso(p) if p.z < 1.47 else [a + (b - a) * (p.z - 1.47) / .08 for a, b in zip(torso(p), head(p))]; v.co = (q[0], -q[2], q[1])
    return K.done([o], 'a hood', dir=(-.4, -1, .2))


def hw_bellhelm():
    """the Bell Warden's head: a cracked church bell worn mouth down, two slots burnt through it"""
    M = Lz(); P = move(bell(M, .205, 'bronze', True), (0, .106, 1.50)) + [box(M, 'rune', (.055, .012, .013), (s * .045, .106 - .128, 1.645), .003, 1) for s in (-1, 1)]; return K.done(P, "the warden's bell", dir=(-.4, -1, .1))


def hw_thorncrown():
    M = Lz(); R = random.Random(8); P = []
    for k in range(3): P.append(limb(M, 'thorn', [((.108 + .012 * math.sin(a * 3 + k * 2)) * math.cos(a), .106 + (.128 + .012 * math.cos(a * 4 + k)) * math.sin(a), 1.715 + .018 * math.sin(a * 2 + k * 2.1)) for a in [TAU * i / 26 for i in range(27)]], [.0085] * 27, 7, .2, k, False))
    for k in range(17): a = TAU * k / 17; h = .10 + .13 * R.random(); P.append(limb(M, 'thorn', [(.112 * math.cos(a), .106 + .132 * math.sin(a), 1.715), (.128 * math.cos(a + .1), .106 + .150 * math.sin(a + .1), 1.72 + h * .5), (.135 * math.cos(a - .05), .106 + .155 * math.sin(a - .05), 1.72 + h)], [.0095, .006, .0012], 6, .15, k))
    return K.done(P, "Mother Thorn's crown", dir=(-.4, -1, .2))


# ---------------------------------------------------------------- arms: grip at the origin, the blade up +Z, its edge toward -Y
def blade(M, z0, L, w, t, fuller=.55, m='steel', tip=.12, taper=.62, seg=26):
    """a double-edged blade with a fuller down it: its section is drawn at every step, not a flat plate"""
    sec = []
    for i in range(seg + 1):
        u = i / seg; z = z0 + L * u; k = 1 - (1 - taper) * u; e = max(0, (z - (z0 + L - tip)) / tip); k *= math.sqrt(max(0, 1 - e ** 1.8)) if e else 1; k = max(k, .012); g = t * (1 - .45 * u) * (1 if e < .6 else 1 - (e - .6)); f = .42 if u < fuller else .42 + .58 * min(1, (u - fuller) / .06); W, H = w / 2 * k, g / 2
        sec.append([(0 + H * a, W * b, z) for a, b in ((0, -1), (.62, -.62), (1, -.30), (f, -.10), (f, .10), (1, .30), (.62, .62), (0, 1), (-.62, .62), (-1, .30), (-f, .10), (-f, -.10), (-1, -.30), (-.62, -.62))])
    return C.loft('bl', sec, M[m], cap_start=True, cap_end=True, smooth=False)


def hilt(M, z0, z1, r=.0145, turns=15):
    P = [turned(M, 'grip', [(0, z0), (r, z0), (r * 1.12, (z0 + z1) / 2), (r * .95, z1), (0, z1)], (0, 0, 0), None, 18)]
    n = turns * 14; P.append(C.tube('wr', [(r * 1.07 * math.cos(TAU * i / 14), r * 1.07 * math.sin(TAU * i / 14), z0 + (z1 - z0) * i / n) for i in range(n + 1)], radius=.0016, mat=M['trim'], res=1, bevel_res=1, smooth_path=False)); return P


def quillon(M, z, w, drop=.03, r=.0085):
    P = [C.loft('q', [[(r * g * math.cos(a), s * w * u, z + drop * u * u + r * g * math.sin(a)) for a in [TAU * i / 12 for i in range(12)]] for u, g in ((0, 1.35), (.15, 1.0), (.8, .85), (.93, 1.25), (1.0, 1.3), (1.03, .5))], M['trim'], cap_end=True) for s in (-1, 1)]; return P + [box(M, 'trim', (.034, .05, .03), (0, 0, z), .006, 2)]


def pommel(M, z, r=.026, m='trim'): return [turned(M, m, [(0, -.011), (r * .72, -.011), (r, -.005), (r, .005), (r * .72, .011), (0, .011)], (0, 0, z), RY(90), 28), turned(M, 'red', [(0, 0), (r * .5, 0), (r * .4, .004), (0, .005)], (.011, 0, z), RY(90), 20), turned(M, 'red', [(0, 0), (r * .5, 0), (r * .4, .004), (0, .005)], (-.011, 0, z), RY(-90), 20)]


def hw_longsword(): M = Lz(); return K.done([blade(M, .07, .92, .050, .0125)] + hilt(M, -.085, .06) + quillon(M, .065, .112) + pommel(M, -.105), 'a longsword', dir=(1, -.4, .1))
def hw_greatsword(): M = Lz(); return K.done([blade(M, .10, 1.30, .066, .015, .4)] + hilt(M, -.24, .09, .0165, 26) + quillon(M, .095, .165, .05, .011) + quillon(M, .23, .062, .04, .006)[:2] + pommel(M, -.268, .033), 'a greatsword', dir=(1, -.4, .1))
def hw_rusted(): M = Lz(); o = blade(M, .06, .74, .046, .010, .5, 'rust', .16); [setattr(v, 'co', v.co + Vector((0, .006 * K.noise.noise(v.co * 23), 0))) for v in o.data.vertices]; return K.done([o] + hilt(M, -.08, .055)[:1] + [box(M, 'rust', (.02, .19, .022), (0, 0, .06), .006, 2), turned(M, 'rust', [(0, -.02), (.02, -.012), (.02, .012), (0, .02)], (0, 0, -.095), None, 14)], 'a levy’s sword', dir=(1, -.4, .1))


def hw_spear():
    M = Lz(); P = [turned(M, 'wood', [(0, -.95), (.014, -.95), (.0165, -.2), (.0165, .5), (.0145, 1.0), (0, 1.0)], (0, 0, 0), None, 16), turned(M, 'steel', [(.0148, .92), (.0185, .93), (.017, 1.06), (.011, 1.10)], (0, 0, 0), None, 20), turned(M, 'steel', [(.0145, -.90), (.017, -.91), (.013, -.98), (0, -1.06)], (0, 0, 0), None, 14), blade(M, 1.07, .34, .062, .014, .0, 'steel', .28, .9)]
    P += [C.loft('w', [[(.005 * a, s * (.012 + .058 * u), .985 + .035 * u + .013 * b * (1 - u * .7)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for u in (0, .5, 1)], M['steel'], cap_end=True, smooth=False) for s in (-1, 1)] + hilt(M, -.09, .09, .0172, 14)[:1]
    return K.done(P, 'a winged spear', dir=(1, -.4, .1))


def hw_axe():
    M = Lz(); out = [(-.012, .505), (-.055, .515), (-.105, .56), (-.155, .60), (-.172, .56), (-.178, .50), (-.170, .42), (-.150, .335), (-.128, .345), (-.115, .40), (-.085, .445), (-.045, .455), (-.012, .455)]; n = len(out); V = []
    for sx in (-1, 1): V += [(sx * .011 * max(.05, 1 - abs(y) / .165), y, z) for y, z in out]
    Fc = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    P = [turned(M, 'wood', [(0, -.24), (.019, -.23), (.0155, -.1), (.0155, .3), (.0165, .56), (0, .565)], (0, 0, 0), None, 16), K.skin(M, 'steel', V, Fc, 3), box(M, 'steel', (.044, .05, .085), (0, .002, .48), .007, 2), C.loft('sp', [[(.012 * g * a, .026 + .05 * u, .48 + .018 * g * b) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for u, g in ((0, 1), (1, .1))], M['steel'], cap_end=True, smooth=False)] + hilt(M, -.2, .05, .0165, 16)[:1]
    return K.done(P, 'a bearded axe', dir=(1, -.4, .1))


def hw_maul(): M = Lz(); return K.done([turned(M, 'wood', [(0, -.5), (.021, -.49), (.02, .5), (.024, .62), (0, .62)], (0, 0, 0), None, 14), K.stones(M, 'rock', [((0, 0, .60), (.17, .34, .19), None)], 3, .03, 2.), box(M, 'rust', (.182, .045, .202), (0, -.09, .60), .006, 1), box(M, 'rust', (.182, .045, .202), (0, .09, .60), .006, 1)] + hilt(M, -.3, -.05, .0225, 16)[:1], 'a quarry maul', dir=(1, -.4, .1))
def hw_bellhammer(): M = Lz(); return K.done([turned(M, 'rust', [(0, -.75), (.024, -.74), (.021, .7), (.028, .85), (0, .85)], (0, 0, 0), None, 14)] + move(bell(M, .155), (0, 0, 0), RX(90))[:0] + [at(o, (0, .10, .82), RX(90)) for o in bell(M, .15)] + [turned(M, 'bronze', [(0, 0), (.07, 0), (.085, .02), (.085, .05), (0, .06)], (0, .105, .82), RX(-90), 24)], 'the bell hammer', dir=(1, -.4, .1))
def hw_staff(): M = Lz(); R = random.Random(3); Q = [(0, 0, -.95), (.01, .01, -.4), (0, 0, 0), (-.012, .012, .5), (.006, -.01, .85), (.03, -.05, 1.0), (.0, -.13, 1.09), (-.02, -.18, 1.02), (0, -.15, .94)]; return K.done([limb(M, 'thorn', Q, [.013, .015, .016, .017, .018, .016, .013, .009, .003], 9, .16, 2), boulder(M, 'rune', (.027, .027, .036), 4, 3, .15, .1, -1) and at(boulder(M, 'rune', (.027, .027, .036), 4, 3, .15, .1, -1), (0, -.095, 1.0))], 'a hexer’s staff', dir=(1, -.4, .1))


# ---------------------------------------------------------------- shields: the grip at the origin, their face toward -Y, straps behind
def shield(M, prof, bulge, face='face', cross=True, rim='steel'):
    """prof: [(z, half width)] top to bottom. Curved about the upright, a rim round it, the red cross laid in"""
    n = 22; sec = lambda lift, k=1.0, m=face: C.loft('sh', [[(w * k * (-1 + 2 * i / n), -.055 - lift + bulge * ((w * (-1 + 2 * i / n)) ** 2) - .012 * (1 - ((z - prof[0][0]) / (prof[-1][0] - prof[0][0]) * 2 - 1) ** 2), z) for i in range(n + 1)] for z, w in prof], M[m], closed=False)
    a = sec(0); C.solidify(a, .010); P = [a]
    y = lambda x, z, l: -.055 - l + bulge * x * x - .012 * (1 - ((z - prof[0][0]) / (prof[-1][0] - prof[0][0]) * 2 - 1) ** 2)
    ring = [(w, z) for z, w in prof] + [(-w, z) for z, w in prof[::-1]]; ring = [(-prof[0][1] + 2 * prof[0][1] * i / 8, prof[0][0]) for i in range(8)] + ring; P.append(C.tube('rim', [(x, y(x, z, .001), z) for x, z in ring] + [(ring[0][0], y(ring[0][0], ring[0][1], .001), ring[0][1])], radius=.0085, mat=M[rim], res=1, bevel_res=2, smooth_path=False))
    if cross:
        zt, zb = prof[0][0], prof[-1][0]; H = zt - zb; zc = zt - H * .34; hw = lerp([(z, w) for z, w in prof], zc)[0]; strip = lambda x0, x1, z0, z1, k: C.loft('cr', [[(x0 + (x1 - x0) * i / 14, y(x0 + (x1 - x0) * i / 14, z, .0035), z) for i in range(15)] for z in [z1 + (z0 - z1) * j / k for j in range(k + 1)]], M['red'], closed=False)
        P += [strip(-.038, .038, zb + H * .10, zt - .012, 14), strip(-hw * .97, hw * .97, zc - .038, zc + .038, 2)]
    P += [turned(M, rim, [(0, 0), (.011, 0), (.008, .006), (0, .009)], (x * .93, y(x * .93, z * .97, .001), z * .97), RX(90), 10) for x, z in ring[::4]]
    P += [C.tube('st', [(-.075, -.03, z), (-.05, .035, z), (.05, .035, z), (.075, -.03, z)], radius=.010, mat=M['grip'], res=5, bevel_res=2) for z in (.0, .17)]
    return P


def hw_kite(): return K.done(shield(Lz(), [(.42, .20), (.40, .265), (.33, .295), (.22, .295), (.06, .27), (-.12, .22), (-.30, .15), (-.44, .08), (-.52, .02)], .55), 'a kite shield', dir=(-.5, -1, .1))
def hw_heater(): return K.done(shield(Lz(), [(.30, .245), (.28, .25), (.16, .25), (.04, .235), (-.08, .19), (-.19, .12), (-.27, .035)], .5), 'a heater shield', dir=(-.5, -1, .1))
def hw_tower(): return K.done(shield(Lz(), [(.56, .22), (.52, .29), (.36, .315), (0, .315), (-.36, .315), (-.52, .29), (-.55, .24)], .62), 'a tower shield', dir=(-.5, -1, .1))
def hw_round():
    M = Lz(); r = .31; P = [box(M, 'wood', (.094, .014, 2 * math.sqrt(max(0, r * r - x * x))), (x, -.055, 0), .004, 1) for x in [-.255 + .102 * k for k in range(6)]] + [turned(M, 'rust', [(r - .012, -.012), (r + .006, -.010), (r + .006, .010), (r - .012, .012), (r - .012, -.012)], (0, -.055, 0), RX(90), 44), turned(M, 'rust', [(.095, 0), (.085, .01), (.07, .035), (.03, .062), (0, .067)], (0, -.062, 0), RX(90), 28)] + [turned(M, 'rust', [(0, 0), (.009, 0), (0, .006)], (.275 * math.cos(a), -.066, .275 * math.sin(a)), RX(90), 8) for a in [TAU * k / 12 for k in range(12)]] + [C.tube('st', [(-.075, -.03, z), (-.05, .035, z), (.05, .035, z), (.075, -.03, z)], radius=.010, mat=M['grip'], res=5, bevel_res=2) for z in (0, .17)]
    return K.done(P, 'a gate spear’s shield', dir=(-.5, -1, .1))


def hw_flask():
    M = Lz(); return K.done([turned(M, 'trim', [(0, 0), (.03, .001), (.038, .02), (.04, .05), (.03, .08), (.013, .095), (.012, .12), (.017, .125), (.012, .13), (0, .13)], (0, 0, 0), None, 26), turned(M, 'rune', [(.0402, .04), (.0412, .046), (.0402, .052)], (0, 0, 0), None, 26)], 'a flask of ember wine', dir=(-.5, -1, .2))


BUILDERS = {k: v for k, v in globals().items() if k.startswith('hw_') and callable(v)}
if __name__ == '__main__':
    C.run(BUILDERS)
