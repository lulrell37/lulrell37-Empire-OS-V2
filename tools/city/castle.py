"""Castle Doom, modelled in Blender (headless): replaces the block-built walls, towers, hall and great tower of 2026-12-12 (src/estates.js).
    .tools/blender.sh -b -t 3 --python tools/city/castle.py -- [cd_curtain cd_tower cd_tower_s cd_gate cd_keep cd_donjon cd_brazier cd_ruin_wall ...]
Fronts face -Y (the game's +Z). src/castle.js says where each stands. Drum walls are laid round with their own coordinates, so the stones keep
their size and there is no seam. Roofs are standing-seam copper gone green. After Hohenzollern, Bran, Pierrefonds and Cochem.
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import latveria as L
from latveria import F, C, at, box, turned, pipe, RX, RY, RZ, TAU, Vector, Matrix, mesh, wall, archivolt, arch_h, rise, roof_side, ridge, pinnacle, finial, crocket, flat, glow, surf
from schools import bake

F.Lazy.MAKE.update({
    'ashlar': lambda: surf('cd_wall', 'castle', rough=0.92, tint=(0.40, 0.41, 0.39), mix=0.35),
    'ashlard': lambda: surf('cd_wall_dark', 'castle', rough=0.95, tint=(0.24, 0.25, 0.24), mix=0.55),
    'coping': lambda: C.pbr('cd_coping', asset='Travertine009', tint=(0.40, 0.40, 0.37), mix=0.8, rough=0.88, normal=0.9),
    'seam': lambda: C.pbr('cd_copper', asset='Metal032', tint=(0.13, 0.27, 0.21), mix=0.92, rough=0.55, metal=0.35, normal=0.7),
    'gild': lambda: flat('cd_gold', (0.72, 0.47, 0.12), 0.32, metal=0.9),
    'banner': lambda: C.pbr('cd_banner', asset='Fabric048', tint=(0.035, 0.17, 0.085), mix=0.95, rough=0.85, normal=0.8),
    'coal': lambda: glow('cd_coal', (0.5, 0.12, 0.02), (1.0, 0.32, 0.06), 2.2),
    'fire': lambda: glow('cd_fire', (1.0, 0.6, 0.2), (1.0, 0.5, 0.12), 3.0),
    'ghost': lambda: glow('cd_ghost', (0.3, 1.0, 0.6), (0.2, 1.0, 0.5), 2.6),
})
C.MAX_BYTES = 9 * 1024 * 1024
KEEP = ({'origin': (0, 0, 0)}, {'_none': 0})


def done(P, desc, **cam):
    return bake([p for p in P if p]), desc, *KEEP, cam or {'dir': (0.7, -1.0, 0.3), 'zoom': 0.95}


_at = at


def at(o, loc, rot=None):
    """like fronts.at, but a part's own place and turn are settled first, so a group moves and turns as one"""
    o = C.apply_mods(o); o.data.transform(o.matrix_basis); o.matrix_basis = Matrix.Identity(4)
    return _at(o, loc, rot)


def move(P, loc, rot=None):
    return [at(o, loc, rot) for o in P]


def drum(M, m, prof, seg=40, uv=2.6, a0=0.0, a1=TAU, flip=False):
    """a round wall from its profile [(r, z)], stones laid round it at their true size"""
    V, Fc, U = [], [], []
    zz, R = 0, max(p[0] for p in prof)
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        h = math.hypot(r1 - r0, z1 - z0)
        for k in range(seg):
            s, t = a0 + (a1 - a0) * k / seg, a0 + (a1 - a0) * (k + 1) / seg
            b = len(V)
            q = [(r0, s, z0), (r0, t, z0), (r1, t, z1), (r1, s, z1)]
            V += [(r * math.cos(a), r * math.sin(a), z) for r, a, z in q]
            Fc.append((b, b + 1, b + 2, b + 3) if not flip else (b + 3, b + 2, b + 1, b))
            u = [(R * s / uv, zz / uv), (R * t / uv, zz / uv), (R * t / uv, (zz + h) / uv), (R * s / uv, (zz + h) / uv)]
            U += u if not flip else u[::-1]
        zz += h
    o = C.mesh_obj('drum', V, Fc, M[m])
    d = o.data.uv_layers.new(name='UVMap').data
    i = 0
    for p in o.data.polygons:
        for l in p.loop_indices:
            d[l].uv = U[i]
            i += 1
    return o


def ringband(M, m, r, z, h=0.34, out=0.22, seg=40):
    return drum(M, m, [(r - .05, z), (r + out * .6, z), (r + out, z + h * .3), (r + out, z + h * .75), (r + out * .3, z + h), (r - .05, z + h)], seg, 1.2)


def lancet(M, w, sill, spr, d=.34, glass='pane', mull=False, hood=True):
    """a pointed window built proud of the wall it is set on: moulded jambs, a dark reveal, leaded glass, sill and hood. Faces -Y, wall at y 0"""
    P = [archivolt(M, 'coping', 0, w, spr, 'gothic', 0, .2, d, n=12, jamb=sill)]
    if hood:
        P.append(archivolt(M, 'coping', 0, w + .4, spr, 'gothic', 0, .12, d + .12, n=12, jamb=spr - .2))
    n, pts = 10, [(-w / 2, sill), (w / 2, sill)]
    pts += [((1 - 2 * k / n) * w / 2, spr + arch_h(1 - 2 * k / n, w, 'gothic')) for k in range(n + 1)]
    P.append(mesh(M, glass, [[(x, -.06, z) for x, z in pts]], 1.0))
    P.append(box(M, 'coping', (w + .62, d + .16, .16), (0, -d / 2, sill - .08), .03, 1))
    top = spr + rise(w, 'gothic')
    if mull:
        P.append(box(M, 'coping', (.13, .2, spr - sill + .3), (0, -.14, (spr + sill) / 2 + .1), .02, 1))
        for s in (-1, 1):
            P.append(archivolt(M, 'coping', s * w * .245, w * .43, spr - .35, 'gothic', -.05, .08, .16, n=8, jamb=sill))
        P.append(at(C.lathe('q', [(w * .13, 0), (w * .14, .13), (w * .19, .13), (w * .2, 0)], segs=16, mat=M['coping'], cap=False), (0, -.05, spr + w * .33), RX(90)))
    z = sill + .45
    while z < spr:
        P.append(box(M, 'iron', (w, .02, .03), (0, -.085, z), 0, 1)); z += .5
    for k in range(1, max(2, int(w / .3))):
        x = -w / 2 + w * k / max(2, int(w / .3))
        P.append(box(M, 'iron', (.018, .018, spr - sill), (x, -.08, (spr + sill) / 2), 0, 1))
    return P


def loop(M, z, h=1.7):
    """an arrow loop: a splayed slit with a cross slot"""
    P = [box(M, 'coping', (.8, .16, h + .5), (0, -.04, z + h / 2), .05, 2), box(M, 'soot', (.13, .2, h), (0, -.04, z + h / 2), .02, 1), box(M, 'soot', (.5, .2, .12), (0, -.04, z + h * .62), .02, 1)]
    return P


F.Lazy.MAKE['soot'] = lambda: flat('cd_dark', (0.012, 0.013, 0.014), 1.0)


def around(P, r, deg):
    """parts made facing -Y at y 0, set on a drum of radius r, `deg` round from the front"""
    return [at(o, (0, 0, 0), RZ(deg) @ Matrix.Translation((0, -r, 0))) for o in P]


def merlon(M, w=1.25, h=1.35, t=.62, slit=True):
    P = [box(M, 'ashlar', (w, t, h), (0, 0, h / 2), .03, 1, uv=2.6),
         C.loft('cap', [[(sx * (w / 2 + .09), sy * (t / 2 + .09), 0) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(sx * (w / 2 + .09), sy * (t / 2 + .09), .12) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))],
                        [(sx * (w / 2 - .12), sy * .04, .42) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]], M['coping'], cap_end=True, smooth=False, uv=.9)]
    P[1] = at(P[1], (0, 0, h))
    if slit:
        P.append(box(M, 'soot', (.1, t + .02, .7), (0, 0, h * .5), 0, 1))
    return P


def corbel(M, d=.95, w=.4, h=1.15):
    """a stepped corbel carrying the overhang: three rounded courses"""
    P = []
    for k in range(3):
        P.append(box(M, 'coping', (w, d * (k + 1) / 3 + .1, h / 3 + .01), (0, -d * (k + 1) / 6 + .05, h * (k + .5) / 3), .06, 2))
    return P


def spire(M, r, z, h, seg=16, ribs=16, dorm=0, eave=.75):
    """a steep standing-seam copper cone with a bell-cast foot, seams, bands, a gilded finial, little dormers"""
    pr = [(r + eave, z), (r + eave * .55, z + h * .035), (r + .02, z + h * .085)] + [((r + .02) * (1 - t), z + h * (.085 + .915 * t)) for t in (.25, .5, .75, .985)]
    P = [drum(M, 'seam', pr, seg * 2, 1.6), drum(M, 'coping', [(r - .3, z - .02), (r + eave + .02, z - .02), (r + eave + .02, z + .1)], seg * 2, 1.2)]
    for k in range(ribs):
        a = TAU * k / ribs
        P.append(C.tube('seam', [(q[0] * math.cos(a), q[0] * math.sin(a), q[1] + .02) for q in pr], radius=.045, mat=M['seam'], res=1, bevel_res=1, smooth_path=False))
    for t in (.3, .62):
        rr = (r + .02) * (1 - (t - .085) / .915)
        P.append(ringband(M, 'seam', rr, z + h * t, .22, .1, seg * 2))
    P.append(finial(M, (0, 0, z + h * .97), 2.6 if r > 3 else 1.7, 'gild'))
    for k in range(dorm):
        D = [box(M, 'coping', (1.0, 1.5, 1.3), (0, .6, .65), .03, 1), box(M, 'pane', (.5, .02, .8), (0, -.16, .62), 0, 1)]
        for s in (-1, 1):
            D.append(roof_side(M, 'seam', *(((.72, -.35, 1.2), (.72, 1.6, 1.2), (0, 1.6, 2.2), (0, -.35, 2.2)) if s > 0 else ((-.72, 1.6, 1.2), (-.72, -.35, 1.2), (0, -.35, 2.2), (0, 1.6, 2.2))), step=.5))
        D.append(mesh(M, 'coping', [[(-.6, -.15, 1.25), (.6, -.15, 1.25), (0, -.15, 2.12)]], .9)); D.append(finial(M, (0, -.3, 2.15), .7, 'gild'))
        rr = (r + .02) * (1 - .12)
        P += [at(o, (0, 0, z + h * .15), RZ(360 * k / dorm + 45) @ Matrix.Translation((0, -rr, 0))) for o in D]
    return P


def tower(M, r, h, sp, base=1.4, dorm=4, ring=None, wins=(), n=None):
    """a round tower: battered foot, courses, arrow loops and lancets, corbelled crown with merlons, the spire standing inside it"""
    P = [drum(M, 'ashlard', [(r + base, -1.5), (r + base, 0), (r + base * .45, 2.2), (r + .06, 4.2)]), ringband(M, 'coping', r, 4.1), drum(M, 'ashlar', [(r, 4.2), (r, h - 1.6)])]
    P.append(ringband(M, 'coping', r, h * .58, .3, .16))
    R2, n = r + .85, n or int(TAU * (r + .85) / 1.15)
    P += [o for k in range(n) for o in around(corbel(M, .85, .42, 1.3), r - .03, 360 * k / n)]
    P = [at(o, (0, 0, 0)) for o in P]
    c0 = len(P) - n * 3
    for o in P[c0:]:
        at(o, (0, 0, h - 2.35))
    P += [drum(M, 'ashlar', [(r - .05, h - 1.07), (R2, h - 1.07), (R2, h + .35)]), ringband(M, 'coping', R2, h - .1, .26, .13), drum(M, 'ashlar', [(R2, h + .35), (R2 - .6, h + .35), (R2 - .6, h - .3)], flip=False), drum(M, 'coping', [(R2 - .5, h - .3), (0.01, h - .3)])]
    m = max(8, int(TAU * R2 / 2.15))
    for k in range(m):
        P += [at(o, (0, 0, h + .35)) for o in around(merlon(M, 1.12, 1.25, .55), R2 - .3, 360 * k / m)]
    ri = r - .75
    P += [drum(M, 'ashlar', [(ri, h - .3), (ri, h + 3.1)]), ringband(M, 'coping', ri, h + 2.85, .3, .2)]
    for k in range(6):
        P += [at(o, (0, 0, h)) for o in around(lancet(M, .55, .8, 1.75, .16, hood=False), ri, 60 * k + 30)]
    P += spire(M, ri, h + 3.1, sp, dorm=dorm)
    for deg, z, kind in wins:
        P += around(loop(M, z) if kind == 'l' else lancet(M, .8, z, z + 1.7, .26), r, deg)
    return P


WINS = [(0, 6, 'l'), (52, 8.6, 'l'), (-52, 11, 'l'), (105, 6.5, 'l'), (-105, 8, 'l'), (160, 11, 'l'), (-160, 6, 'l')]


def cd_tower():
    M = F.Lazy()
    return done(tower(M, 6.5, 22, 18, wins=WINS + [(a, 15.2, 'w') for a in range(20, 380, 60)]), 'Castle Doom: corner tower')


def cd_tower_s():
    M = F.Lazy()
    return done(tower(M, 4.4, 17, 12.5, 1.2, dorm=0, wins=[(0, 5.6, 'l'), (70, 8.2, 'l'), (-70, 10.8, 'l'), (0, 11.4, 'w'), (180, 9, 'w')]), 'Castle Doom: wall tower')


BAY, WH = 8.2, 12.5


def cd_curtain():
    """8.2 m of the curtain wall, outside toward -Y, the wall's middle on y 0 and 2.8 m thick; ends flush so bays join"""
    M, P = F.Lazy(), []
    x0, x1 = -BAY / 2, BAY / 2
    P.append(mesh(M, 'ashlard', [[(x0, -3.4, -1.5), (x1, -3.4, -1.5), (x1, -3.4, 0), (x0, -3.4, 0)], [(x0, -3.4, 0), (x1, -3.4, 0), (x1, -1.45, 3.6), (x0, -1.45, 3.6)]], 2.6))
    P.append(mesh(M, 'ashlar', [[(x0, -1.4, 3.6), (x1, -1.4, 3.6), (x1, -1.4, WH - 1.1), (x0, -1.4, WH - 1.1)], [(x1, 1.4, -.5), (x0, 1.4, -.5), (x0, 1.4, WH), (x1, 1.4, WH)]], 2.6))
    P.append(box(M, 'coping', (BAY, .34, .3), (0, -1.45, 3.65), .06, 2)); P.append(box(M, 'coping', (BAY, .3, .28), (0, 1.45, WH - .1), .05, 2))
    for k in range(7):                                                 # the gallery's corbels, its wall and a slot between each pair
        P += move(corbel(M, .95, .42, 1.3), (x0 + BAY * (k + .5) / 7, -1.38, WH - 2.4))
    P.append(mesh(M, 'ashlar', [[(x0, -2.35, WH - 1.1), (x1, -2.35, WH - 1.1), (x1, -2.35, WH + 1.1), (x0, -2.35, WH + 1.1)], [(x0, -2.35, WH + 1.1), (x1, -2.35, WH + 1.1), (x1, -1.75, WH + 1.1), (x0, -1.75, WH + 1.1)],
                               [(x1, -1.75, WH), (x0, -1.75, WH), (x0, -1.75, WH + 1.1), (x1, -1.75, WH + 1.1)], [(x1, -2.35, WH - 1.1), (x0, -2.35, WH - 1.1), (x0, -1.4, WH - 1.1), (x1, -1.4, WH - 1.1)]], 2.6))
    P.append(box(M, 'coping', (BAY, .16, .24), (0, -2.38, WH + .55), .05, 2))
    P.append(mesh(M, 'coping', [[(x0, -1.75, WH), (x1, -1.75, WH), (x1, 1.5, WH), (x0, 1.5, WH)]], 1.4))
    for k in range(4):
        P += move(merlon(M, 1.25, 1.35, .6), (x0 + BAY * (k + .5) / 4, -2.05, WH + 1.1))
    P += move(loop(M, 5.6, 1.9), (0, -1.4, 0))
    # inside: a blind arcade under the walk, a timber rail with its posts
    for k in range(2):
        x = x0 + BAY * (k + .5) / 2
        P.append(at(archivolt(M, 'coping', 0, 3.0, 6.2, 'round', 0, .36, .3, n=14, jamb=0), (x, 1.4, 0), RZ(180)))
        P.append(at(box(M, 'coping', (.72, .4, .3), (0, 0, 0), .05, 2), (x0 + BAY * k / 2 + .36, 1.5, 6.1)))
    for k in range(4):
        P.append(box(M, 'oak', (.12, .12, 1.15), (x0 + BAY * (k + .5) / 4, 1.36, WH + .55), .012, 1))
    for z in (.55, 1.08):
        P.append(box(M, 'oak', (BAY, .09, .12), (0, 1.36, WH + z), 0, 1))
    return done(P, 'Castle Doom: a bay of the curtain wall', dir=(-.5, -1.0, .35), zoom=.95)


def shield(M, z, s=1.0, y=0.0):
    """Doom's arms: a gilt-edged green shield with a crowned iron mask"""
    pts = [(-.8, 1.0), (.8, 1.0), (.8, .1), (.62, -.45), (.3, -.86), (0, -1.08), (-.3, -.86), (-.62, -.45), (-.8, .1)]
    P = [mesh(M, 'banner', [[(x * s, y - .16, z + q * s) for x, q in pts[::-1]][::-1]], 1.0)]
    P.append(C.tube('ed', [(x * s, y - .15, z + q * s) for x, q in pts], radius=.075 * s, mat=M['gild'], res=1, bevel_res=2, closed=True, smooth_path=False))
    m = [(-.36, .42), (.36, .42), (.4, .05), (.3, -.35), (.16, -.6), (-.16, -.6), (-.3, -.35), (-.4, .05)]
    P.append(C.loft('mk', [[(x * s, y - .16, z + q * s) for x, q in m], [(x * s * .92, y - .27, z + q * s * .92) for x, q in m], [(x * s * .5, y - .33, z + q * s * .5) for x, q in m]], M['mask'], cap_end=True, smooth=False))
    for sx in (-1, 1):
        P.append(at(box(M, 'soot', (.2 * s, .06, .07 * s), (0, 0, 0), .01, 1), (sx * .16 * s, y - .31, z + .12 * s), RY(sx * 12)))
    for k in range(4):
        P.append(box(M, 'soot', (.022 * s, .05, .2 * s), ((-.075 + .05 * k) * s, y - .31, z - .28 * s), 0, 1))
    for k in range(5):
        P.append(at(C.lathe('cr', [(.06 * s, 0), (.05 * s, .1 * s), (0, .3 * s)], segs=6, mat=M['gild']), ((-.36 + .18 * k) * s, y - .2, z + (.44 + (.07 if k == 2 else 0)) * s)))
    return P


def hanging(M, w, z0, z1, y=0.0, seed=1):
    """a long banner on its pole: cloth with folds, gold bands and a swallow tail"""
    R = random.Random(seed); nx, nz = 14, 16; ph = R.random() * 6
    f = lambda i, j: (-w / 2 + w * i / nx, y - .22 - .06 * math.sin(i / nx * 9 + ph) * (j / nz) - .05 * (j / nz), z1 - (z1 - z0) * j / nz + (abs(i / nx - .5) * 1.5 * w * .4 if j == nz else 0))
    P = [C.loft('bn', [[f(i, j) for i in range(nx + 1)] for j in range(nz + 1)], M['banner'], closed=False, uv=1.0)]
    C.solidify(P[0], .012, 0)
    for s in (-1, 1):
        P.append(C.tube('bd', [(f(nx / 2 + s * nx * .44, j)[0], f(nx / 2 + s * nx * .44, j)[1] - .012, f(nx / 2, j)[2] if j < nz else f(nx / 2, j)[2] + w * .26) for j in range(nz + 1)], radius=.022, mat=M['gild'], res=1, bevel_res=1))
    P += [turned(M, 'iron', [(.045, -w / 2 - .25), (.045, w / 2 + .25)], (0, y - .22, z1 + .03), RY(90), 10)] + [turned(M, 'gild', [(0, -.12), (.09, 0), (0, .12)], (s * (w / 2 + .3), y - .22, z1 + .03), RY(90), 10) for s in (-1, 1)]
    return P + move(shield(M, 0, w * .32), (0, y - .1, z1 - (z1 - z0) * .33))


def cd_gate():
    """the gatehouse: two drum towers, a vaulted passage 6 m wide with its portcullis drawn up, a chamber over it, Doom's arms and banners.
    Wall line on y 0 (town side -Y), passage clear from z 0."""
    M, P = F.Lazy(), []
    for s in (-1, 1):
        P += move(tower(M, 4.0, 20, 13.5, .95, dorm=0, wins=[(s * -30, 6.2, 'l'), (0, 13.6, 'w'), (s * 60, 9.5, 'l'), (180, 8, 'w'), (180, 14, 'w')]), (s * 8.2, -1.0, 0))
        P += move(hanging(M, 1.7, 5.6, 12.6, 0, 3 + s), (s * 8.2, -5.05, 0))
    H = 16.4
    P.append(wall(M, 'ashlar', -4.7, 4.7, 0, H, [(-3, 3, 0, 3.3, 'gothic'), (-1.1, 1.1, 11.2, 13.3, 'gothic')], -2.8, .8, 2.6))
    P.append(at(wall(M, 'ashlar', -4.7, 4.7, 0, H, [(-3, 3, 0, 3.3, 'gothic'), (-1.1, 1.1, 10.6, 13, 'gothic')], 0, .8, 2.6), (0, 2.6, 0), RZ(180)))
    n = 18                                                             # the vault, its side walls and ribs
    vq = []
    for k in range(n):
        a, b = -1 + 2 * k / n, -1 + 2 * (k + 1) / n
        p, q = (a * 3, 3.3 + arch_h(a, 6, 'gothic')), (b * 3, 3.3 + arch_h(b, 6, 'gothic'))
        vq.append([(p[0], -2.1, p[1]), (p[0], 1.9, p[1]), (q[0], 1.9, q[1]), (q[0], -2.1, q[1])])
    for s in (-1, 1):
        vq.append([(s * 3, -2.1, 0), (s * 3, 1.9, 0), (s * 3, 1.9, 3.3), (s * 3, -2.1, 3.3)][::s])
    P.append(mesh(M, 'ashlar', vq, 2.6))
    P += [archivolt(M, 'coping', 0, 6.0, 3.3, 'gothic', -2.8, .36, .34, n=24, jamb=0), archivolt(M, 'coping', 0, 6.72, 3.3, 'gothic', -2.8, .34, .17, n=24, jamb=0)]
    P.append(at(archivolt(M, 'coping', 0, 6.0, 3.3, 'gothic', 0, .4, .25, n=24, jamb=0), (0, 2.6, 0), RZ(180)))
    P += move(lancet(M, 2.2, 11.2, 13.3, .3, mull=True), (0, -2.75, 0)) + [at(o, (0, 2.55, 0), RZ(180)) for o in lancet(M, 2.2, 10.6, 13, .3, mull=True)]
    P += move(shield(M, 0, 1.15), (0, -2.85, 9.95 - .55))
    for k in range(9):                                                 # portcullis, drawn up: its spikes show under the arch
        x = -2.7 + k * .675
        zt = 3.3 + arch_h(x / 3, 6, 'gothic')
        P.append(box(M, 'iron', (.11, .11, 2.6), (x, -1.5, zt + .5), .01, 1)); P.append(turned(M, 'iron', [(.055, 0), (.075, -.05), (0, -.38)], (x, -1.5, zt - .8), None, 6))
    for z in (4.9, 5.7, 6.5, 7.3):
        hw = 3 * max(.1, 1 - ((z - 3.3) / 5.2) ** 1.5)
        P.append(box(M, 'iron', (2 * hw + .4, .13, .1), (0, -1.5, z), .01, 1))
    for k in range(7):
        P += move(corbel(M, .8, .42, 1.2), (-3.6 + k * 1.2, -2.78, H - 1.75))
    P.append(box(M, 'ashlar', (9.4, .7, 1.7), (0, -3.25, H + .3), .03, 1, uv=2.6)); P.append(box(M, 'coping', (9.5, .16, .26), (0, -3.63, H + .1), .05, 2))
    P.append(mesh(M, 'coping', [[(-4.7, -3.6, H), (4.7, -3.6, H), (4.7, 2.7, H), (-4.7, 2.7, H)]], 1.4))
    for k in range(5):
        P += move(merlon(M, 1.15, 1.25, .6), (-3.8 + k * 1.9, -3.25, H + 1.15)); P += move(merlon(M, 1.15, 1.25, .5, False), (-3.8 + k * 1.9, 2.4, H))
    for s in (-1, 1):                                                  # the doors, folded back against the passage, and a lantern each side
        for k in range(6):
            P.append(box(M, 'plank', (.13, .44, 5.2 - .28 * (5 - k)), (s * 2.88, -.75 + k * .46, 2.6 - .14 * (5 - k)), .012, 1))
        for z in (.7, 2.1, 3.4):
            P.append(box(M, 'iron', (.03, 2.7, .12), (s * 2.79, .4, z), .006, 1))
        P += move(L.bracket_lantern(M, 0, 0, 0, .8), (s * 3.75, -2.85, 5.3))
    return done(P, 'Castle Doom: the gatehouse', dir=(-.45, -1.0, .22), zoom=.95)


def buttress(M, h, d=1.8, w=1.2):
    P = []
    for z0, z1, q in ((0, h * .42, d), (h * .42, h * .74, d * .7), (h * .74, h * .93, d * .42)):
        P.append(box(M, 'ashlar', (w, q, z1 - z0), (0, -q / 2 + .02, (z0 + z1) / 2), .04, 1, uv=2.6))
        P.append(at(C.loft('wt', [[(-w / 2 - .07, -q - .08, 0), (w / 2 + .07, -q - .08, 0), (w / 2 + .07, .02, 0), (-w / 2 - .07, .02, 0)], [(-w / 2 - .07, -q * .55, .85), (w / 2 + .07, -q * .55, .85), (w / 2 + .07, .02, .85), (-w / 2 - .07, .02, .85)]], M['coping'], cap_end=True, smooth=False, uv=.9), (0, 0, z1)))
    P.append(box(M, 'coping', (w + .3, d + .3, .5), (0, -d / 2, .25), .08, 2))
    return P + pinnacle(M, (0, -d * .28, h * .93 + .5), 4.4, .72)


def bartizan(M, r, z0, z1, sp):
    """a round turret carried on a corbelled cone at a corner"""
    P = [drum(M, 'coping', [(.15, z0 - 4.0), (.5, z0 - 3.4), (.55, z0 - 3.1), (1.1 * r / 2.4, z0 - 2.2), (1.2 * r / 2.4, z0 - 1.9), (r - .25, z0 - .6), (r - .2, z0 - .3), (r, z0)], 24, 1.2), drum(M, 'ashlar', [(r, z0), (r, z1)], 24), ringband(M, 'coping', r, z1 - .1, .34, .25, 24), ringband(M, 'coping', r, z0, .26, .12, 24)]
    for k in range(6):
        P += around(lancet(M, .5, z1 - 3.2, z1 - 1.7, .16, hood=False), r, 60 * k + 30)
    return P + spire(M, r, z1 + .2, sp, 12, 12, eave=.5)


def cd_keep():
    """the great hall: 38 x 30 m, 22 m to the eaves. Middle of the front wall on the origin; the hall runs to +Y"""
    M, P = F.Lazy(), []
    W, D, H = 19.0, 30.0, 22.0
    por = (-2.6, 2.6, .9, 4.2, 'gothic')
    P.append(wall(M, 'ashlar', -W, W, 0, H, [por], 0, 1.2, 2.6))
    P.append(L.shell(M, 'ashlar', -W, W, 0, D, 0, H, 2.6))
    P.append(mesh(M, 'ashlar', [[(-9, 0, H), (9, 0, H), (0, 0, H + 13.5)], [(9, D, H), (-9, D, H), (0, D, H + 13.5)]], 2.6))
    for a, ln, org, rot in (('s', 2 * W, (0, 0), 0), ('e', D, (W, D / 2), 90), ('w', D, (-W, D / 2), -90), ('n', 2 * W, (0, D), 180)):
        Q = [box(M, 'coping', (ln + .3, .5, .7), (0, -.12, .35), .1, 2), box(M, 'coping', (ln + .2, .4, .32), (0, -.12, 11.7), .06, 2), box(M, 'coping', (ln + .5, .7, .45), (0, -.2, H - .2), .09, 2)]
        for k in range(int(ln / .95)):
            Q.append(box(M, 'coping', (.32, .42, .42), (-ln / 2 + .5 + k * .95, -.12, H - .68), .05, 1))
        n = 7 if ln > 31 else 5
        for k in range(n):
            x = -ln / 2 + ln * (k + .5) / n
            if a == 's' and k == n // 2:
                continue
            Q += move(lancet(M, 2.0, 3.6, 8.4, .4, 'stained_r' if k % 2 else 'stained', True), (x, 0, 0)) + move(lancet(M, 2.0, 13.2, 18, .4, 'pane', True), (x, 0, 0))
        for k in range(n + 1):
            x = -ln / 2 + ln * k / n
            if 0 < k < n:
                Q += move(buttress(M, H), (x, 0, 0))
        for k in range(int(ln / 1.35)):                                # a pierced parapet: pointed arches under a rail
            x = -ln / 2 + .7 + k * 1.35
            if a in 'sn' and abs(x) < 9.2:
                continue
            Q.append(archivolt(M, 'coping', x, 1.0, H + .75, 'gothic', .1, .17, .22, n=6, jamb=H))
        for s in ((-1, 1) if a in 'sn' else (0,)):
            q0, q1 = (s * (ln / 2 + 9.2) / 2, ln / 2 - 9.2) if s else (0, ln)
            Q.append(box(M, 'coping', (q1, .34, .2), (q0, .02, H + 1.75), .05, 2))
        P += [at(o, (org[0], org[1], 0), RZ(rot)) for o in Q]
    # the portal: five orders on shafts, bronze doors, Doom's arms in the head, a steep gable with crockets, a rose over it, steps
    for k in range(5):
        w = 5.2 + .62 * k
        P.append(archivolt(M, 'coping', 0, w, 4.2, 'gothic', .7 - .36 * k, .3, .22, n=22, jamb=.9))
        for s in (-1, 1):
            P.append(turned(M, 'coping', [(0, 0), (.2, 0), (.2, .26), (.11, .4), (.11, 3.0), (.22, 3.25), (.22, 3.4), (0, 3.4)], (s * (w / 2 + .15), .45 - .36 * k, .9), segs=12))
    for s in (-1, 1):
        P.append(box(M, 'verdigris', (2.55, .14, 4.4), (s * 1.3, .95, 3.1), .02, 1))
        for i in range(2):
            for j in range(4):
                P.append(box(M, 'verdigris', (1.02, .1, .86), (s * (.72 + i * 1.16), .85, 1.5 + j * 1.05), .035, 2)); P.append(turned(M, 'gild', [(.13, 0), (.1, .05), (0, .08)], (s * (.72 + i * 1.16), .8, 1.5 + j * 1.05), RX(90), 12))
        P.append(at(C.lathe('rg', [(.17, -.025), (.2, 0), (.17, .025), (.14, 0), (.17, -.025)], segs=20, mat=M['gild'], cap=False), (s * .22, .76, 3.0), RX(90)))
    n = 14
    P.append(mesh(M, 'ashlard', [[(-2.6, 1.0, 5.3), (2.6, 1.0, 5.3)] + [((1 - 2 * k / n) * 2.6, 1.0, 4.2 + arch_h(1 - 2 * k / n, 5.2, 'gothic')) for k in range(n + 1) if arch_h(1 - 2 * k / n, 5.2, 'gothic') > 1.12]], 2.0))
    P.append(box(M, 'coping', (5.2, .4, .34), (0, .85, 5.3), .05, 2)); P += move(shield(M, 0, .95), (0, .95, 6.75))
    for s in (-1, 1):
        P.append(at(box(M, 'coping', (8.0, .7, .44), (0, 0, 0), .06, 2), (s * 2.35, -1.2, 9.65), RY(s * 58)))
        for k in range(7):
            t = (k + .6) / 7.4
            P.append(crocket(M, (s * (4.35 - 4.2 * t), -1.2, 6.65 + 6.75 * t), .24, 'coping'))
        P += move(pinnacle(M, (0, 0, 0), 6.0, .9), (s * 4.75, -1.1, 6.2)); P.append(box(M, 'ashlar', (1.0, 1.7, 6.2), (s * 4.75, -.8, 3.1), .05, 1, uv=2.6))
    P.append(finial(M, (0, -1.2, 13.1), 2.2, 'gild'))
    zc = 17.1
    for pr, m in (([(2.3, 0), (2.4, .3), (2.7, .42), (3.05, .3), (3.1, 0)], 'coping'), ([(2.35, .05), (0, .051)], 'stained_r'), ([(.5, .06), (.54, .26), (.72, .26), (.75, .06)], 'coping')):
        P.append(at(C.lathe('ro', pr, segs=48, mat=M[m], cap=False), (0, 0, zc), RX(90)))
    for k in range(12):
        a = TAU * k / 12; b = a + TAU / 24
        P.append(C.tube('sp', [(.68 * math.cos(a), -.16, zc + .68 * math.sin(a)), (2.35 * math.cos(a), -.16, zc + 2.35 * math.sin(a))], radius=.075, mat=M['coping'], res=1, bevel_res=1, smooth_path=False))
        P.append(at(C.lathe('fo', [(.36, .06), (.38, .2), (.47, .2), (.49, .06)], segs=14, mat=M['coping'], cap=False), (1.85 * math.cos(b), 0, zc + 1.85 * math.sin(b)), RX(90)))
    for k in range(6):
        P.append(box(M, 'coping', (11.0 - .7 * k, .5 * (6 - k) + .3, .15), (0, -.25 * (6 - k) - .1, .075 + .15 * k), .03, 2))
    P.append(box(M, 'coping', (5.2, 1.3, .06), (0, .45, .88), .01, 1))
    # the roof: a steep cross-gabled ridge behind the parapet, copper, with a crested ridge and dormers
    zr, e = H + 15.5, .2
    P.append(roof_side(M, 'seam', (-W + e, .8, H + .2), (W - e, .8, H + .2), (W - 11, D / 2, zr), (-W + 11, D / 2, zr), step=.9)); P.append(roof_side(M, 'seam', (W - e, D - .8, H + .2), (-W + e, D - .8, H + .2), (-W + 11, D / 2, zr), (W - 11, D / 2, zr), step=.9))
    P.append(roof_side(M, 'seam', (W - e, .8, H + .2), (W - e, D - .8, H + .2), (W - 11, D / 2, zr), (W - 11, D / 2 - .01, zr), step=.9)); P.append(roof_side(M, 'seam', (-W + e, D - .8, H + .2), (-W + e, .8, H + .2), (-W + 11, D / 2 - .01, zr), (-W + 11, D / 2, zr), step=.9))
    for y0, y1 in ((-.25, D / 2), (D + .25, D / 2)):                   # the front and back gables' own roofs
        for s in (-1, 1):
            q = [(s * 9.4, y0, H - .1), (s * 9.4, y1, H - .1), (0, y1, H + 13.9), (0, y0, H + 13.9)]
            P.append(roof_side(M, 'seam', *(q if s * (y1 - y0) > 0 else [q[1], q[0], q[3], q[2]]), step=.9))
            P.append(at(box(M, 'coping', (16.9, .75, .5), (0, 0, 0), .07, 2), (s * 4.7, y0 + (.1 if y0 < 0 else -.1), H + 7.0), RY(s * 56.2)))
            for k in range(9):
                t = (k + .5) / 9.3
                P.append(crocket(M, (s * 9.3 * (1 - t), y0, H + .7 + 13.7 * t), .3, 'coping'))
        P.append(finial(M, (0, y0, H + 13.9), 2.8, 'gild'))
    P += ridge(M, 'seam', (-W + 11, D / 2, zr), (W - 11, D / 2, zr), .22, 1.1)
    for k in range(17):
        P.append(turned(M, 'gild', [(.05, 0), (.04, .4), (.1, .5), (0, .85)], (-8 + k, D / 2, zr + .2), segs=6))
    for s in (-1, 1):
        P.append(finial(M, (s * 8.2, D / 2, zr), 3.0, 'gild'))
        for y in (0, D):
            P += move(bartizan(M, 2.5, 15.5, H + 5, 11.5), (s * (W - .2), y + (.2 if y == 0 else -.2), 0))
        P += move(hanging(M, 2.0, 11.9, 20.6, 0, 7 + s), (s * 5.45, -1.05 * 0 - .35, 0)) if False else []
    return done(P, 'Castle Doom: the great hall', dir=(-.55, -1.0, .24), zoom=.95)


def cd_donjon():
    """Doom's tower: 12 m square, 50 m to its walk, a copper spire over it. The middle of its footprint on the origin"""
    M, P = F.Lazy(), []
    T, H = 6.0, 50.0
    for a in range(4):
        Q = [mesh(M, 'ashlard', [[(-T - 1.4, -1.4, -1.5), (T + 1.4, -1.4, -1.5), (T + 1.4, -1.4, .5), (-T - 1.4, -1.4, .5)], [(-T - 1.4, -1.4, .5), (T + 1.4, -1.4, .5), (T, 0, 6), (-T, 0, 6)]], 2.6), mesh(M, 'ashlar', [[(-T, 0, 6), (T, 0, 6), (T, 0, H), (-T, 0, H)]], 2.6)]
        for z in (6, 24, 37):
            Q.append(box(M, 'coping', (2 * T + .5, .42, .36), (0, -.1, z), .07, 2))
        for z in (10, 17):
            Q += move(loop(M, z, 2.0), (0, 0, 0))
        for z in (26.5, 31.6):
            for x in (-2.3, 2.3):
                Q += move(lancet(M, 1.3, z, z + 2.6, .32, 'pane', True), (x, 0, 0))
        Q += lancet(M, 3.2, 39, 43.6, .46, 'stained', True)            # his study's great window, one each way
        for x in (-4.3, 4.3):
            Q += move(lancet(M, .9, 39.4, 42.4, .3), (x, 0, 0))
        for x in (-T + .45, T - .45):
            for z0, z1, d in ((0, 24, 1.1), (24, 37, .75), (37, 45, .45)):
                Q.append(box(M, 'ashlar', (1.3, d, z1 - z0), (x, -d / 2 + .03, (z0 + z1) / 2), .04, 1, uv=2.6))
                Q.append(at(C.loft('w', [[(-.72, -d - .06, 0), (.72, -d - .06, 0), (.72, .02, 0), (-.72, .02, 0)], [(-.72, -.06, .9), (.72, -.06, .9), (.72, .02, .9), (-.72, .02, .9)]], M['coping'], smooth=False, uv=.9), (x, 0, z1)))
        for k in range(9):
            Q += move(corbel(M, 1.1, .46, 1.6), (-5.2 + k * 1.3, .02, H - 3.3))
        Q += [box(M, 'ashlar', (2 * T + 2.2, .7, 2.7), (0, -.78, H - .4), .03, 1, uv=2.6), box(M, 'coping', (2 * T + 2.4, .18, .3), (0, -1.15, H - .2), .06, 2)]
        for k in range(6):
            Q += move(merlon(M, 1.3, 1.5, .62), (-4.75 + k * 1.9, -.78, H + .95))
        # the belfry stage inside the walk
        Q += [at(o, (0, 2.2, 0)) for o in [wall(M, 'ashlar', -3.8, 3.8, H, H + 7.5, [(-1.2, 1.2, H + 1.4, H + 4.6, 'gothic')], 0, .6, 2.6), archivolt(M, 'coping', 0, 2.4, H + 4.6, 'gothic', 0, .3, .22, jamb=H + 1.4), box(M, 'coping', (8.0, .5, .4), (0, -.1, H + 7.4), .08, 2), box(M, 'soot', (2.4, .02, 5.4), (0, .5, H + 4), 0, 1)] + [at(box(M, 'oak', (2.3, .5, .08), (0, 0, 0), .01, 1), (0, .3, H + 1.7 + j * .6), RX(35)) for j in range(6)]]
        Q += [mesh(M, 'coping', [[(-4, 2.05, H + 7.5), (4, 2.05, H + 7.5), (0, 2.05, H + 11.5)]], .9)] + [at(box(M, 'coping', (5.9, .5, .36), (0, 0, 0), .05, 2), (s * 2.05, 2.0, H + 9.55), RY(s * 45)) for s in (-1, 1)] + [finial(M, (0, 2.0, H + 11.4), 1.8, 'gild')]
        P += [at(o, (0, 0, 0), RZ(a * 90) @ Matrix.Translation((0, -T, 0))) for o in Q]
        P += [at(o, (0, 0, 0), RZ(a * 90) @ Matrix.Translation((T + .3, -T - .3, 0))) for o in bartizan(M, 2.1, H - 2, H + 5, 10.5)]
    P.append(mesh(M, 'coping', [[(-T - 1, -T - 1, H), (T + 1, -T - 1, H), (T + 1, T + 1, H), (-T - 1, T + 1, H)]], 1.4))
    r, z0, SH = 5.1, H + 7.6, 28.0                                     # an eight-sided spire on the belfry
    for k in range(8):
        a0, a1 = math.radians(k * 45 - 22.5), math.radians(k * 45 + 22.5)
        P.append(roof_side(M, 'seam', (r * math.cos(a0), r * math.sin(a0), z0), (r * math.cos(a1), r * math.sin(a1), z0), (.05 * math.cos(a1), .05 * math.sin(a1), z0 + SH), (.05 * math.cos(a0), .05 * math.sin(a0), z0 + SH), step=1.0, thick=.05))
        P.append(C.tube('hip', [(r * math.cos(a1), r * math.sin(a1), z0), (.06 * math.cos(a1), .06 * math.sin(a1), z0 + SH)], radius=.13, mat=M['seam'], res=1, bevel_res=1, smooth_path=False))
        for j in range(12):
            t = (j + .8) / 13
            P.append(crocket(M, (r * (1 - t) * math.cos(a1), r * (1 - t) * math.sin(a1), z0 + SH * t), .26 * (1.1 - .6 * t), 'seam'))
    P.append(finial(M, (0, 0, z0 + SH - .4), 4.6, 'gild'))
    return done(P, "Castle Doom: Doom's tower", dir=(-.7, -1.0, .1), zoom=.97)


BUILDERS = {k: v for k, v in globals().items() if k.startswith('cd_') and callable(v)}
if __name__ == '__main__':
    C.run(BUILDERS)
