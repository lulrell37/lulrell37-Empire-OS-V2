"""Abraham's Chapel (2026-12-25), modelled in Blender: replaces the block-built church of 2026-12-13 (src/estates2.js), outside and inside.
    .tools/blender.sh -b -t 3 --python tools/city/chapel.py -- [ch_body ch_roof ch_pew ch_altar ch_pulpit ch_lectern ch_font ch_organ ch_corona ch_lychgate ch_wall ch_grave_a ...]
Fronts face -Y (the game's +Z). ch_body and ch_roof share one origin: the middle of the front wall's inner line, the nave running to +Y.
src/chapelLot.js says where each stands. English Gothic Revival after Pugin and Street: buttressed nave, west tower with a slate spire,
hammerbeam roof, stained glass in every bay. The roof is its own model because it lifts off when the camera goes above the eaves.
"""
import os, sys, math, random
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import castle as K
import latveria as L
from latveria import F, C, box, turned, pipe, RX, RY, RZ, TAU, Vector, Matrix, mesh, wall, archivolt, arch_h, rise, roof_side, ridge, pinnacle, finial, crocket, flat, glow, surf, beam
from castle import at, around, buttress, merlon, drum
from schools import bake
import bpy

PAL = {'r': (.62, .02, .04), 'b': (.03, .10, .55), 'g': (.03, .33, .13), 'y': (.92, .60, .08), 'w': (.86, .88, .80), 'p': (.30, .05, .38), 's': (.16, .42, .72), 'o': (.80, .27, .04)}
RUBY, BLUE, GREEN, GOLD, WHITE, PURP, SKY, AMBER = [np.array(PAL[k], np.float32) for k in 'rbgywpso']


def glass_map(U, V):
    """four lancet lights side by side: ruby and blue quarries, three gold-ringed medallions each with a plain emblem, a beaded border"""
    n = U.shape[0]
    x, y = (U * 4) % 1, (1 - V) * 4
    col = np.minimum(3, (U * 4).astype(int))
    rs = np.random.RandomState(7)
    s = .165
    a, b = (x + y * .62) / s, (x - y * .62) / s
    ia, ib = np.floor(a).astype(int), np.floor(b).astype(int)
    pal = np.stack([BLUE, BLUE * .8, SKY * .8, BLUE, RUBY, GREEN, BLUE * .9, PURP])
    pal2 = np.stack([RUBY, RUBY * .8, AMBER * .8, RUBY, BLUE, RUBY * .9, GREEN, GOLD * .8])
    h = (ia * 7919 + ib * 104729 + 13) % 8
    out = np.where((col % 2 == 0)[..., None], pal[h], pal2[h])
    fa, fb = np.abs(a - np.round(a)), np.abs(b - np.round(b))
    lead = np.minimum(fa, fb) < .055
    knot = (np.hypot(a - np.round(a), b - np.round(b)) < .17)
    out[knot] = GOLD
    # border of ruby and blue bars with white beads
    e = np.minimum(x, 1 - x)
    bar = np.floor(y / .14).astype(int)
    m = e < .105
    out = np.where(m[..., None], np.where((bar % 3 == 0)[..., None], WHITE, np.where((bar % 3 == 1)[..., None], RUBY, BLUE)), out)
    lead = np.where(m, (np.abs(y / .14 - np.round(y / .14)) < .07) | (np.abs(e - .1) < .011) | (e < .015), lead)
    for k, cy in enumerate((.62, 1.86, 3.05)):
        dx, dy = (x - .5) / .36, (y - cy) / .36
        r, th = np.hypot(dx, dy), np.arctan2(dy, dx)
        inside = r < 1.12
        ring = (r > .88) & inside
        seg = np.floor(th / TAU * 16).astype(int)
        disc = np.where((seg % 2 == 0)[..., None], np.where(((col + k) % 2 == 0)[..., None], RUBY, BLUE), np.where(((col + k) % 2 == 0)[..., None], RUBY * .72, BLUE * .72))
        for c in range(4):
            z = (c * 3 + k) % 12
            X, Y = dx, dy
            E = np.zeros_like(x, bool)
            G = np.zeros_like(x, bool)
            tri = lambda ax, ay, bx, by, cx, cy_: ((bx - ax) * (Y - ay) - (by - ay) * (X - ax) >= 0) & ((cx - bx) * (Y - by) - (cy_ - by) * (X - bx) >= 0) & ((ax - cx) * (Y - cy_) - (ay - cy_) * (X - cx) >= 0)
            if z == 0:      # cross
                E = ((np.abs(X) < .12) & (np.abs(Y) < .66)) | ((np.abs(Y - .16) < .12) & (np.abs(X) < .46)); G = np.abs(np.hypot(X, Y - .16) - .30) < .055
            elif z == 1:    # dove, coming down
                E = (np.hypot(X / .20, (Y - .02) / .42) < 1) | tri(-.62, .42, -.05, -.10, .02, .30) | tri(.62, .42, -.02, .30, .05, -.10) | tri(-.24, .66, 0, .30, .24, .66); G = np.hypot(X, Y + .46) < .10
            elif z == 2:    # star
                q = np.abs(((th + math.pi / 2) % (TAU / 8)) - TAU / 16); E = r * (1 + 1.1 * (TAU / 16 - q) * 2.4) < .72; G = r < .16
            elif z == 3:    # chalice and host
                E = ((Y > -.05) & (Y < .22) & (np.abs(X) < .36 * np.sqrt(np.clip((Y + .07) / .29, 0, 1)))) | ((np.abs(X) < .06) & (Y < 0) & (Y > -.5)) | ((np.abs(X) < .28) & (Y < -.48) & (Y > -.6)); G = np.hypot(X, Y - .46) < .19
            elif z == 4:    # book
                E = (np.abs(X) < .56) & (np.abs(Y + .05 * np.cos(X * 5.5)) < .34) & (np.abs(X) > .03); G = (np.abs(X) < .045) & (np.abs(Y) < .44)
            elif z == 5:    # crown
                E = (Y > -.36) & (Y < .10 + .36 * np.abs(((X * 2.4) % 1) - .5) * 2) & (np.abs(X) < .58); G = (Y < -.36) & (Y > -.5) & (np.abs(X) < .6)
            elif z == 6:    # flame
                E = np.hypot(X / (.36 * np.clip(1 - (Y + .1) / .9, 0, 1.2) + .001), (Y + .18) / .62) < 1; G = np.hypot(X / .17, (Y + .28) / .3) < 1
            elif z == 7:    # lamp of the shepherd: a crook and a staff
                E = (np.abs(X + .02) < .065) & (Y < .3) & (Y > -.7) | (np.abs(np.hypot(X - .16, Y - .3) - .2) < .065) & (Y > .26); G = np.hypot(X - .34, Y + .3) < .14
            elif z == 8:    # fish
                E = (np.abs(Y) < .30 * np.cos(np.clip((X + .12) * 2.5, -1.57, 1.57))) & (X < .5) | tri(.36, 0, .70, -.26, .70, .26); G = np.hypot(X + .42, Y - .05) < .05
            elif z == 9:    # rose
                E = r < .36 + .22 * np.abs(np.cos(th * 2.5)); G = r < .19
            elif z == 10:   # anchor
                E = ((np.abs(X) < .06) & (np.abs(Y) < .6)) | ((np.abs(Y - .3) < .05) & (np.abs(X) < .3)) | ((np.abs(np.hypot(X, Y + .1) - .46) < .07) & (Y < -.2)); G = np.abs(np.hypot(X, Y - .62) - .10) < .04
            else:           # wheat
                E = np.zeros_like(E)
                for t in (-.5, -.25, 0, .25, .5):
                    qx = X - t * (Y + .6) * .8
                    E |= (np.abs(qx) < .025) & (np.abs(Y) < .6) | (np.abs(qx) < .07 * np.abs(np.sin(Y * 22))) & (Y > .1) & (Y < .68)
                G = (np.abs(Y + .22) < .07) & (np.abs(X) < .3)
            sel = (col == c)
            edge = np.zeros_like(E)
            edge[2:-2, 2:-2] = (E[2:-2, 2:-2] ^ E[:-4, 2:-2]) | (E[2:-2, 2:-2] ^ E[4:, 2:-2]) | (E[2:-2, 2:-2] ^ E[2:-2, :-4]) | (E[2:-2, 2:-2] ^ E[2:-2, 4:])
            disc = np.where((sel & E)[..., None], WHITE, disc)
            disc = np.where((sel & G)[..., None], GOLD, disc)
            disc = np.where((sel & edge & (r < .86))[..., None], .02, disc)
        out = np.where(inside[..., None], np.where(ring[..., None], GOLD * np.where(np.abs(((th / TAU * 22) % 1) - .5) < .22, 1.0, .55)[..., None], disc), out)
        l2 = (np.abs(r - .88) < .03) | (np.abs(r - 1.12) < .035) | ((r < .88) & (r > .74) & (np.abs(((th / TAU * 16) % 1)) < .06))
        lead = np.where(inside | (r < 1.16), l2, lead)
    streak = .82 + .30 * C.noise2(U, V, 90, 4, 3) + .12 * np.sin(y * 31 + x * 9) * .5
    out = out * np.clip(streak, .6, 1.25)[..., None]
    out[lead] = .012
    sad = np.abs(y / .42 - np.round(y / .42)) < .012       # iron saddle bars
    out[sad] = .02
    return out


def stained(name, day):
    def make():
        p = C.gen_map('chapel_glass4', 2048, glass_map)
        m = C.pbr(name, maps={'Color': p}, rough=.22, rough_tex=False, normal_tex=False)
        nt, b = m.node_tree, m.node_tree.nodes['Principled BSDF']
        t = next(q for q in nt.nodes if q.type == 'TEX_IMAGE')
        nt.links.new(t.outputs['Color'], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = day
        return m
    return make


F.Lazy.MAKE.update({
    'ashlar': lambda: surf('ch_stone', 'castle', rough=0.9, tint=(0.50, 0.46, 0.38), mix=0.45),
    'coping': lambda: C.pbr('ch_dressing', asset='Travertine009', tint=(0.64, 0.58, 0.47), mix=0.75, rough=0.82, normal=0.9),
    'dressed': lambda: C.pbr('ch_dressing', asset='Travertine009', tint=(0.64, 0.58, 0.47), mix=0.75, rough=0.82, normal=0.9),
    'weathered': lambda: C.pbr('ch_weathered', asset='Concrete034', tint=(0.42, 0.40, 0.33), mix=0.6, contrast=1.25, rough=0.93, rough_tex=False, normal=1.3),
    'slate': lambda: C.pbr('ch_slate', asset='RoofingTiles003', tint=(0.20, 0.22, 0.25), mix=0.8, rough=0.55, normal=1.1),
    'limewash': lambda: C.pbr('ch_limewash', asset='Travertine009', tint=(0.80, 0.755, 0.65), mix=0.92, rough=0.95, normal=0.35),
    'timber': lambda: C.pbr('ch_oak', asset='Wood049', tint=(0.25, 0.14, 0.07), mix=0.8, rough=0.55, normal=0.9),
    'oak': lambda: C.pbr('ch_oak', asset='Wood049', tint=(0.25, 0.14, 0.07), mix=0.8, rough=0.55, normal=0.9),
    'board': lambda: C.pbr('ch_boards', asset='Wood051', tint=(0.34, 0.21, 0.11), mix=0.75, rough=0.7, normal=0.9),
    'flag': lambda: surf('ch_flags', 'flags', rough=0.6, tint=(0.52, 0.48, 0.41), mix=0.35),
    'runner': lambda: C.pbr('ch_runner', asset='Carpet016', tint=(0.36, 0.022, 0.035), mix=0.95, rough=0.95, normal=0.8),
    'gilt': lambda: flat('ch_gilt', (0.72, 0.47, 0.13), 0.3, metal=0.9),
    'brass': lambda: flat('ch_brass', (0.66, 0.44, 0.16), 0.25, metal=1.0),
    'lead': lambda: C.pbr('ch_leadwork', asset='Metal032', tint=(0.22, 0.23, 0.25), mix=0.9, rough=0.6, metal=0.4, normal=0.5),
    'pane_in': stained('ch_stained', .9),
    'pane_out': stained('ch_stained_out', .1),
    'wax': lambda: flat('ch_wax', (0.90, 0.85, 0.70), 0.5),
    'flame': lambda: glow('lat_flame', (1.0, 0.8, 0.5), (1.0, 0.62, 0.22), 3.0),
    'linen': lambda: C.pbr('canvas_ch_linen', asset='Fabric026', tint=(0.90, 0.88, 0.82), mix=0.9, rough=0.9, normal=0.5),
    'frontal': lambda: C.pbr('canvas_ch_frontal', asset='Fabric048', tint=(0.40, 0.02, 0.05), mix=0.95, rough=0.85, normal=0.7),
    'kneel': lambda: C.pbr('ch_kneeler', asset='Fabric048', tint=(0.30, 0.03, 0.06), mix=0.95, rough=0.9, normal=1.0),
    'cover_r': lambda: flat('ch_hymnal', (0.24, 0.02, 0.03), 0.6),
    'cover_b': lambda: flat('ch_bible', (0.03, 0.04, 0.10), 0.6),
    'page': lambda: flat('ch_page', (0.86, 0.81, 0.68), 0.8),
    'tin': lambda: flat('ch_pipe', (0.58, 0.57, 0.54), 0.28, metal=0.9),
    'dark': lambda: flat('ch_dark', (0.012, 0.012, 0.014), 0.9),
    'moss': lambda: flat('lat_moss', (0.13, 0.17, 0.06), 0.95),
    'signgreen': lambda: flat('ch_sign_green', (0.02, 0.075, 0.045), 0.4),
    'ivory': lambda: flat('ch_ivory', (0.88, 0.83, 0.70), 0.5),
})
C.MAX_BYTES = 12 * 1024 * 1024
KEEP = ({'origin': (0, 0, 0)}, {'_none': 0})
HW, Y0, Y1, H, PITCH = 11.3, -.3, 30.3, 7.5, 1.0
RZ_ = H + HW * PITCH                      # the ridge, 18.8 m
BAYS = (5, 10, 15, 20, 25)
POSTS = (2.4, 7.5, 12.5, 17.5, 22.5, 27.6)


def done(P, desc, **cam):
    return bake([p for p in P if p]), desc, *KEEP, cam or {'dir': (0.7, -1.0, 0.3), 'zoom': 0.95}


def set_uv(o, uv):
    d = o.data.uv_layers.new(name='UVMap').data if not o.data.uv_layers else o.data.uv_layers[0].data
    for p in o.data.polygons:
        for l in p.loop_indices:
            d[l].uv = uv[o.data.loops[l].vertex_index]
    return o


def back(P):
    """parts made facing -Y turned to face +Y"""
    return [at(o, (0, 0, 0), RZ(180)) for o in P]


def lights(M, c, w, sill, spr, n, y, inner, seed=0):
    """the glass of a pointed window of n lights: each light takes its own picture"""
    V, Fc, U = [], [], []
    top = spr + rise(w, 'gothic')
    for k in range(n):
        a, b = c - w / 2 + w * k / n, c - w / 2 + w * (k + 1) / n
        N = 8
        pts = [(a, sill), (b, sill)] + [(b + (a - b) * i / N, spr + arch_h(max(-1, min(1, (b + (a - b) * i / N - c) / (w / 2))), w, 'gothic')) for i in range(N + 1)]
        g = (k + seed) % 4
        i0 = len(V)
        for x, z in pts:
            V.append((x, y, z))
            q = (x - a) / (b - a)
            U.append(((g + min(.998, max(.002, 1 - q if inner else q))) / 4, (z - sill) / (top - sill)))
        f = tuple(range(i0, len(V)))
        Fc.append(f[::-1] if inner else f)
    return set_uv(C.mesh_obj('glass', V, Fc, M['pane_in' if inner else 'pane_out']), U)


def tracery(M, c, w, sill, spr, n, y=.16, d=.14):
    """mullions, a pointed head on every light, and rings of stone in the head of the window"""
    P = []
    lw = w / n
    s2 = spr - lw * .35
    for k in range(1, n):
        P.append(box(M, 'dressed', (.13, d + .06, s2 - sill + .1), (c - w / 2 + lw * k, y, (sill + s2) / 2), .035, 2))
    for k in range(n):
        x = c - w / 2 + lw * (k + .5)
        P.append(archivolt(M, 'dressed', x, lw * .86, s2, 'gothic', y + d / 2, lw * .07, d, n=10, jamb=sill))
        q = lw * .86                      # cusps in each head
        for s in (-1, 1):
            P.append(at(C.lathe('cusp', [(0, -.03), (q * .10, -.03), (q * .10, .03), (0, .03)], segs=8, mat=M['dressed'], cap=False), (x + s * q * .30, y, s2 + q * .22), RX(90)))

    def ring(x, z, r, foils=4):
        P.append(at(C.lathe('ring', [(r * .80, -d / 2), (r * .84, d / 2), (r, d / 2), (r * 1.02, -d / 2)], segs=20, mat=M['dressed'], cap=False), (x, y, z), RX(90)))
        for i in range(foils):
            a = TAU * (i + .5) / foils
            P.append(at(C.lathe('foil', [(0, -.04), (r * .20, -.04), (r * .20, .04), (0, .04)], segs=8, mat=M['dressed'], cap=False), (x + math.cos(a) * r * .74, y, z + math.sin(a) * r * .74), RX(90)))
    R = rise(w, 'gothic')
    if n == 2:
        ring(c, spr + R * .50, w * .19)
    elif n == 3:
        ring(c, spr + R * .62, w * .15); ring(c - w * .19, spr + R * .27, w * .115); ring(c + w * .19, spr + R * .27, w * .115)
    elif n >= 4:
        ring(c, spr + R * .55, w * .19, 6); ring(c - w * .27, spr + R * .17, w * .10); ring(c + w * .27, spr + R * .17, w * .10)
    return P


def win_out(M, c, w, sill, spr, n, seed=0):
    P = [lights(M, c, w, sill, spr, n, .30, False, seed)] + tracery(M, c, w, sill, spr, n)
    P += [archivolt(M, 'dressed', c, w, spr, 'gothic', 0, .22, .07, n=14, jamb=sill), archivolt(M, 'dressed', c, w + .5, spr, 'gothic', 0, .13, .20, n=14, jamb=spr - .1)]
    for s in (-1, 1):                     # label stops: small carved heads of leaves
        P.append(at(C.lathe('stop', [(0, -.16), (.10, -.12), (.17, 0), (.12, .12), (0, .15)], segs=10, mat=M['dressed']), (c + s * (w / 2 + .32), -.12, spr - .18)))
    P.append(at(C.loft('sill', [[(c - w / 2 - .3, -.22, sill - .24), (c + w / 2 + .3, -.22, sill - .24), (c + w / 2 + .3, .3, sill - .24), (c - w / 2 - .3, .3, sill - .24)],
                                [(c - w / 2 - .3, -.22, sill - .14), (c + w / 2 + .3, -.22, sill - .14), (c + w / 2 + .3, .3, sill + .02), (c - w / 2 - .3, .3, sill + .02)]], M['dressed'], cap_start=True, cap_end=True, smooth=False, uv=.9), (0, 0, 0)))
    return P


def win_in(M, c, w, sill, spr, n, seed=0):
    """seen from inside (made facing -Y at y 0, the glass .28 behind)"""
    P = [lights(M, c, w, sill, spr, n, .27, True, seed)]
    for o in P:                           # `lights` winds inner glass for +Y; here the part still faces -Y
        o.data.flip_normals()
    P += tracery(M, c, w, sill, spr, n, .15, .12)
    P += [archivolt(M, 'dressed', c, w, spr, 'gothic', 0, .20, .05, n=14, jamb=sill), archivolt(M, 'dressed', c, w + .46, spr, 'gothic', 0, .10, .12, n=14, jamb=spr)]
    P.append(box(M, 'dressed', (w + .5, .30, .10), (c, .05, sill - .05), .03, 2))
    return P


def gable(M, m, hw, ze, k, ops, y=0.0, t=.3, uv=2.6, z0=0.0, n=44):
    """a gable-ended wall facing -Y with openings one above another. ops: (centre, width, sill, springing) pointed; sill below z0 = a doorway"""
    xs = {-hw, 0.0, hw}
    for c, w, s, p in ops:
        xs |= {c - w / 2 + w * i / 16 for i in range(17)}
    xs = sorted(xs)
    roof = lambda x: ze + (hw - abs(x)) * k
    Q = []
    for a, b in zip(xs, xs[1:]):
        mid = (a + b) / 2
        cut = sorted([o for o in ops if abs(mid - o[0]) < o[1] / 2], key=lambda o: o[2])
        lo = [z0, z0]
        for c, w, s, p in cut:
            if s > lo[0] + 1e-3:
                Q.append([(a, y, lo[0]), (b, y, lo[1]), (b, y, s), (a, y, s)])
                Q.append([(a, y, s), (b, y, s), (b, y + t, s), (a, y + t, s)])
            f = lambda x: p + arch_h(max(-1, min(1, (x - c) / (w / 2))), w, 'gothic')
            Q.append([(a, y, f(a)), (a, y + t, f(a)), (b, y + t, f(b)), (b, y, f(b))])
            lo = [f(a), f(b)]
        Q.append([(a, y, lo[0]), (b, y, lo[1]), (b, y, roof(b)), (a, y, roof(a))])
    for c, w, s, p in ops:
        s_ = max(s, z0)
        Q.append([(c - w / 2, y, s_), (c - w / 2, y + t, s_), (c - w / 2, y + t, p), (c - w / 2, y, p)])
        Q.append([(c + w / 2, y, s_), (c + w / 2, y, p), (c + w / 2, y + t, p), (c + w / 2, y + t, s_)])
    return mesh(M, m, Q, uv, 'gable')


def curve(M, m, pts, w, d, uv=1.2):
    """a bent timber through pts (in x, z), d thick along Y"""
    rings = []
    for i, (x, z) in enumerate(pts):
        a, b = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]
        l = math.hypot(b[0] - a[0], b[1] - a[1]) or 1
        nx, nz = -(b[1] - a[1]) / l * w / 2, (b[0] - a[0]) / l * w / 2
        rings.append([(x - nx, -d / 2, z - nz), (x + nx, -d / 2, z + nz), (x + nx, d / 2, z + nz), (x - nx, d / 2, z - nz)])
    o = C.loft('curve', rings, M[m], cap_start=True, cap_end=True, smooth=False, uv=uv)
    return o


def quoins(M, hw, z1, y=0.0, both=(-1, 1)):
    P = []
    for i in range(int(z1 / .42)):
        for s in both:
            w = .62 if i % 2 else .38
            P.append(box(M, 'dressed', (w, .10, .39), (s * (hw - w / 2 + .03), y - .01, .60 + i * .42), .025, 1, uv=.9))
    return P


def coping(M, hw, ze, k, y=0.0, over=.35):
    """raised stone coping up a gable, kneelers at its foot, a cross at the top"""
    zr = ze + hw * k
    P = []
    for s in (-1, 1):
        a, b = (0, zr + .28), (s * (hw + .28), ze + .28 - .28 * k)
        n = 14
        for i in range(n):
            t0, t1 = i / n, (i + .985) / n
            p, q = (a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0), (a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1)
            P.append(at(curve(M, 'dressed', [p, q], .26, .62, .9), (0, y + .20, 0)))
        P.append(box(M, 'dressed', (.7, .74, .55), (s * (hw + .12), y + .20, ze - .05), .06, 2))
        P.append(at(C.lathe('kneel', [(0, -.3), (.14, -.24), (.22, 0), (.10, .2), (0, .24)], segs=10, mat=M['dressed']), (s * (hw + .15), y - .05, ze - .52)))
    return P


def cross(M, z, s=1.0, y=0.0, m='dressed', base=True):   # (the arms are a little thinner than the shaft: level faces baked black where they crossed)
    P = [box(M, m, (.55 * s, .55 * s, .34 * s), (0, y, z + .17 * s), .06 * s, 2)] if base else []   # (made only when wanted: a spare one stayed behind on the floor)
    P += [box(M, m, (.17 * s, .17 * s, 1.55 * s), (0, y, z + 1.0 * s), .03 * s, 2), box(M, m, (1.0 * s, .145 * s, .165 * s), (0, y, z + 1.22 * s), .03 * s, 2)]
    P.append(at(C.lathe('halo', [(.25 * s, -.06 * s), (.25 * s, .06 * s), (.33 * s, .06 * s), (.33 * s, -.06 * s), (.25 * s, -.06 * s)], segs=20, mat=M[m], cap=False), (0, y, z + 1.22 * s), RX(90)))
    return P


def leaf(M, w, spr, side):
    """half of a pair of pointed oak doors with iron strap hinges, standing open; hinge at x 0, leaf running to +x (side 1) or -x, facing -Y"""
    N, P = 7, []
    hw = w / 2
    for i in range(N):
        a, b = hw * i / N, hw * (i + 1) / N
        za, zb = (spr + arch_h(min(1, 1 - x / hw), w, 'gothic') for x in (a + .004, b - .004))
        q = [(side * (a + .006), z_) for z_ in (.03,)] + [(side * (b - .006), .03), (side * (b - .006), zb), (side * (a + .006), za)]
        r = lambda y_: [(x, y_, z) for x, z in (q if side > 0 else q[::-1])]
        o = C.loft('plank', [r(.04), r(-.04)], M['oak'], cap_start=True, cap_end=True, smooth=False, uv=1.0)
        P.append(o)
    for z in (.55, 1.75, 2.75):
        for y_ in (-.05, .05):
            P.append(box(M, 'iron', (hw * .82, .014, .075), (side * hw * .42, y_, z), .004, 1))
            P.append(at(C.lathe('scroll', [(.05, -.007), (.05, .007), (.085, .007), (.085, -.007), (.05, -.007)], segs=14, mat=M['iron'], cap=False), (side * hw * .86, y_, z), RX(90)))
            for i in range(5):
                P.append(at(C.lathe('nail', [(0, .018), (.02, .010), (.024, 0)], segs=8, mat=M['iron'], cap=False), (side * hw * (.12 + i * .16), y_ + (-.007 if y_ < 0 else .007), z), RX(90 if y_ < 0 else -90)))
    P.append(at(C.lathe('ring', [(.075, -.012), (.10, 0), (.075, .012), (.062, 0), (.075, -.012)], segs=16, mat=M['iron'], cap=False), (side * hw * .90, -.075, 1.12), RX(90)))
    return P


def ch_body():
    M = F.Lazy()
    P = []
    N = Y1 - Y0
    # ---- the long walls: coursed stone out, limewash in, five traceried windows a side
    for sx in (-1, 1):
        cs = [b - Y0 if sx > 0 else Y1 - b for b in BAYS]
        ops = [(c - 1.05, c + 1.05, 2.3, 4.7, 'gothic') for c in cs]
        q = [wall(M, 'ashlar', 0, N, 0, H, ops, 0, .3, 2.6)]
        for i, c in enumerate(cs):
            q += win_out(M, c, 2.1, 2.3, 4.7, 2, i * 2 + (sx > 0))
        q += [box(M, 'dressed', (N + .3, .34, .5), (N / 2, -.08, .25), .06, 2), at(C.loft('water', [[(0, -.25, .5), (N, -.25, .5), (N, .05, .5), (0, .05, .5)], [(0, -.03, .66), (N, -.03, .66), (N, .05, .66), (0, .05, .66)]], M['dressed'], cap_end=True, smooth=False, uv=.9), (0, 0, 0))]
        q += [box(M, 'dressed', (N, .16, .13), (N / 2, -.05, 1.92), .04, 2), box(M, 'dressed', (N, .30, .26), (N / 2, -.12, H - .16), .05, 2)]
        k = 0
        while .4 + k * .6 < N:            # the corbel table under the eaves
            q.append(box(M, 'dressed', (.20, .24, .24), (.4 + k * .6, -.12, H - .40), .06, 2)); k += 1
        q.append(pipe(M, 'lead', [(0, -.42, H - .02), (N, -.42, H - .02)], .085))
        for by in (3.35, 26.7):           # rainwater heads and downpipes
            u = by - Y0 if sx > 0 else Y1 - by
            q += [box(M, 'lead', (.34, .26, .34), (u, -.36, H - .45), .04, 2), pipe(M, 'lead', [(u, -.36, H - .6), (u, -.20, H - .95), (u, -.20, .25), (u, -.42, .08)], .055)]
            q += [box(M, 'lead', (.26, .05, .07), (u, -.10, z), .01, 1) for z in (1.4, 3.4, 5.4)]
        for by in POSTS:
            u = by - Y0 if sx > 0 else Y1 - by
            q += [at(o, (u, 0, 0)) for o in buttress_plain(M, 7.0, 1.1, .92)]
        T = ((HW, Y0, 0), RZ(90)) if sx > 0 else ((-HW, Y1, 0), RZ(-90))
        P += [at(o, *T) for o in q]
        # inside face
        ci = [-c for c in cs]
        q = [wall(M, 'limewash', -N + .3, -.3, 0, H + .1, [(c - 1.05, c + 1.05, 2.3, 4.7, 'gothic') for c in ci], 0, .3, 2.2)]
        for i, c in enumerate(ci):
            q += win_in(M, c, 2.1, 2.3, 4.7, 2, i * 2 + (sx > 0))
        q += [box(M, 'dressed', (N - .6, .12, .16), (-N / 2, -.03, 5.0 + 2.05), .04, 2)]
        for by in POSTS:                  # carved corbels that carry the roof's wall posts
            u = -(by - Y0 if sx > 0 else Y1 - by)
            q.append(at(C.loft('corb', [[(-.10, 0, 0), (.10, 0, 0), (.10, -.06, 0), (-.10, -.06, 0)], [(-.20, 0, .3), (.20, 0, .3), (.20, -.24, .3), (-.20, -.24, .3)], [(-.26, 0, .5), (.26, 0, .5), (.26, -.36, .5), (-.26, -.36, .5)], [(-.26, 0, .62), (.26, 0, .62), (.26, -.36, .62), (-.26, -.36, .62)]], M['dressed'], cap_start=True, cap_end=True, smooth=False, uv=.9), (u, 0, 4.3)))
        # oak panelling, two rails and a moulded cap, from the door to the chancel
        a0, a1 = (-(24.4 - Y0), -(.1 - Y0)) if sx > 0 else (-(Y1 - .1), -(Y1 - 24.4))
        q += [box(M, 'oak', (a1 - a0, .035, 1.18), ((a0 + a1) / 2, -.02, .64), .004, 1), box(M, 'oak', (a1 - a0, .10, .06), ((a0 + a1) / 2, -.05, 1.26), .018, 3), box(M, 'oak', (a1 - a0, .075, .16), ((a0 + a1) / 2, -.035, .13), .015, 2)]
        n = int((a1 - a0) / .62)
        for i in range(n + 1):
            q.append(box(M, 'oak', (.085, .06, 1.02), (a0 + (a1 - a0) * i / n, -.035, .72), .010, 1))
        q += [box(M, 'oak', (a1 - a0, .056, .09), ((a0 + a1) / 2, -.034, z), .010, 1) for z in (1.17, .72)]
        T = ((HW - .6, Y0, 0), RZ(90 + 180)) if sx > 0 else ((-HW + .6, Y1, 0), RZ(-90 + 180))
        P += [at(o, *T) for o in q]
    # ---- the front gable: the door in the porch, a four-light window over it, a small light in the gable
    big, door, eye = (0, 4.4, 8.1, 11.0), (0, 3.6, -1, 2.55), (0, .7, 16.0, 16.7)
    q = [gable(M, 'ashlar', HW, H, PITCH, [door, big, eye])] + win_out(M, 0, 4.4, 8.1, 11.0, 4) + win_out(M, 0, .7, 16.0, 16.7, 1, 2)[:1]
    q += [archivolt(M, 'dressed', 0, .7, 16.7, 'gothic', 0, .14, .08, n=8, jamb=16.0)]
    for i, (g, d) in enumerate(((.0, .08), (.24, .16), (.48, .24))):     # three orders of moulding round the door
        q.append(archivolt(M, 'dressed', 0, 3.6 + g * 2, 2.55, 'gothic', 0, .24, d, n=18, jamb=0))
    for s in (-1, 1):
        for i, (x, y_) in enumerate(((1.92, -.12), (2.17, -.20))):
            q += [turned(M, 'dressed', [(.12, 0), (.12, .10), (.075, .16), (.065, .24), (.065, 2.2), (.08, 2.26), (.06, 2.32), (.10, 2.44), (.14, 2.52), (.14, 2.60), (0, 2.6)], (s * x, y_, 0), segs=14)]
    q += quoins(M, HW, H - .7) + coping(M, HW, H, PITCH) + [at(o, (0, .2, RZ_ + .3)) for o in cross(M, 0, 1.0)]
    q += [box(M, 'dressed', (2 * HW, .16, .14), (0, -.05, 7.55), .04, 2)]
    for s in (-1, 1):
        q += [box(M, 'dressed', ((HW - 3.4) , .34, .5), (s * (HW + 3.4) / 2, -.08, .25), .06, 2)]
        q += [at(o, (s * 7.6, 0, 0)) for o in buttress_plain(M, 9.4, 1.0, .85)] if s < 0 else []
    P += [at(o, (0, Y0, 0)) for o in q]
    q = [gable(M, 'limewash', HW - .55, H + .1, PITCH, [door, big, eye], 0, .3, 2.2)] + [at(o, (0, 0, 0), RZ(0)) for o in win_in(M, 0, 4.4, 8.1, 11.0, 4)] + [archivolt(M, 'dressed', 0, 3.6, 2.55, 'gothic', 0, .26, .07, n=18, jamb=0)] + win_in(M, 0, .7, 16.0, 16.7, 1, 2)[:1]
    P += [at(o, (0, Y0 + .6, 0), RZ(180)) for o in q]
    for s in (-1, 1):                     # the doors stand open, folded back into the church
        P += [at(o, (s * 1.80, .42, 0), RZ(s * 78)) for o in leaf(M, 3.6, 2.55, -s)]
    # ---- the altar end: a three-light window high over the altar
    w3 = (0, 4.4, 4.4, 9.2)
    q = [gable(M, 'ashlar', HW, H, PITCH, [w3])] + win_out(M, 0, 4.4, 4.4, 9.2, 3, 1) + quoins(M, HW, H - .7) + coping(M, HW, H, PITCH) + [at(o, (0, .2, RZ_ + .3)) for o in cross(M, 0, 1.15)]
    q += [box(M, 'dressed', (2 * HW, .34, .5), (0, -.08, .25), .06, 2), box(M, 'dressed', (2 * HW, .16, .13), (0, -.05, 3.8), .04, 2)]
    for s in (-1, 1):
        q += [at(o, (s * 4.4, 0, 0)) for o in buttress_plain(M, 10.4, 1.2, .95)]
    P += [at(o, (0, Y1, 0), RZ(180)) for o in q]
    q = [gable(M, 'limewash', HW - .55, H + .1, PITCH, [w3], 0, .3, 2.2)] + win_in(M, 0, 4.4, 4.4, 9.2, 3, 1)
    P += [at(o, (0, Y1 - .6, 0)) for o in q]
    # carved oak reredos behind the altar: seven pointed panels, a cresting
    q = [box(M, 'oak', (7.2, .10, 2.5), (0, 0, 1.65), .01, 1), box(M, 'oak', (7.4, .22, .12), (0, -.05, 2.92), .03, 3), box(M, 'oak', (7.3, .16, .22), (0, -.03, .52), .02, 2)]
    for i in range(7):
        x = (i - 3) * 1.0
        q += [archivolt(M, 'oak', x, .74, 1.75, 'gothic', -.05, .07, .07, n=10, jamb=.7), mesh(M, 'gilt' if i % 2 else 'frontal', [[(x - .36, -.055, .72), (x + .36, -.055, .72), (x + .36, -.055, 1.75), (x + .18, -.055, 2.13), (x, -.055, 2.36), (x - .18, -.055, 2.13), (x - .36, -.055, 1.75)]], .5)]
        q += [at(o, (x, -.08, 1.05)) for o in cross(M, 0, .52, 0, 'gilt' if i % 2 == 0 else 'oak', base=False)]
        q += [at(finial(M, (0, 0, 0), .55, 'oak'), (x, -.04, 2.96))]
    P += [at(o, (0, Y1 - .75, .32)) for o in q]
    # ---- floor: stone flags, two chancel steps, the red runner with its gold lines
    P += [mesh(M, 'flag', [[(-10.7, -.4, .05), (10.7, -.4, .05), (10.7, 24.6, .05), (-10.7, 24.6, .05)]], 2.2)]
    for y_, z, x in ((24.6, .2, 9.0), (25.6, .4, 7.6)):
        P += [box(M, 'dressed', (2 * x, .34, .16), (0, y_ + .15, z - .08), .03, 3, uv=.9), mesh(M, 'flag', [[(-10.7 if z < .3 else -x, y_ + .1, z), (10.7 if z < .3 else x, y_ + .1, z), (10.7 if z < .3 else x, 29.7, z), (-10.7 if z < .3 else -x, 29.7, z)]], 2.2)]
        for s in (-1, 1):
            P.append(box(M, 'dressed', (.3, 5.0, .16), (s * (x - .13), y_ + 2.6, z - .08), .03, 2, uv=.9))
    P += [mesh(M, 'flag', [[(s * 9.0, 24.7, .05), (s * 10.7, 24.7, .05), (s * 10.7, 24.7, .2), (s * 9.0, 24.7, .2)][::s]], 2.2) for s in (-1, 1)]
    P += [mesh(M, 'runner', [[(-1.5, .9, .068), (1.5, .9, .068), (1.5, 24.6, .068), (-1.5, 24.6, .068)]], 1.2), mesh(M, 'gilt', [[(s * a, .9, .070), (s * a + .035, .9, .070), (s * a + .035, 24.6, .070), (s * a, 24.6, .070)] for s in (-1, 1) for a in (1.30, 1.40)], 1.0)]
    # oil-lamp brackets are the corona's; hymn boards by the chancel
    for s in (-1, 1):
        q = [box(M, 'oak', (.62, .05, .95), (0, 0, 0), .012, 2), mesh(M, 'oak', [[(-.36, -.03, .47), (.36, -.03, .47), (0, -.03, .80)]], 1.0)]
        R = random.Random(5 + s)
        for i in range(4):
            q.append(box(M, 'dark', (.50, .012, .15), (0, -.03, .32 - i * .2), .002, 1))
            q.append(F.letters(str(R.choice([23, 48, 117, 204, 266, 311, 372, 480, 507])), .13, M['ivory'], (0, -.040, .32 - i * .2), depth=.002, bevel=0))
        P += [at(o, (s * 9.6, Y1 - .72, 3.0)) for o in q] if False else [at(o, (s * (HW - .66), 23.7, 2.6), RZ(-90 * s)) for o in q]
    P += porch(M) + tower(M)
    return done(P, "Abraham's Chapel: walls, porch and tower", dir=(0.55, -1.0, 0.28), zoom=0.9)


def buttress_plain(M, h, d, w):
    """stepped twice, weathered set-offs, a gabled cap (no pinnacle)"""
    P = []
    for z0, z1, q in ((0, h * .46, d), (h * .46, h * .86, d * .62)):
        P.append(box(M, 'ashlar', (w, q, z1 - z0), (0, -q / 2 + .02, (z0 + z1) / 2), .03, 1, uv=2.6))
        o = .06
        P.append(C.loft('wt', [[(-w / 2 - o, -q - o, z1), (w / 2 + o, -q - o, z1), (w / 2 + o, .02, z1), (-w / 2 - o, .02, z1)], [(-w / 2 - o, -q - o, z1 + .09), (w / 2 + o, -q - o, z1 + .09), (w / 2 + o, .02, z1 + .09), (-w / 2 - o, .02, z1 + .09)],
                               [(-w / 2 - o, -(d * .60 if z0 == 0 else .02), z1 + (.62 if z0 == 0 else 1.0)), (w / 2 + o, -(d * .60 if z0 == 0 else .02), z1 + (.62 if z0 == 0 else 1.0)), (w / 2 + o, .02, z1 + (.62 if z0 == 0 else 1.0)), (-w / 2 - o, .02, z1 + (.62 if z0 == 0 else 1.0))]], M['dressed'], cap_end=True, smooth=False, uv=.9))
        for s in (-1, 1):                 # dressed corners
            for i in range(int((z1 - z0) / .42)):
                P.append(box(M, 'dressed', (.26 if i % 2 else .16, .20 if i % 2 else .32, .39), (s * (w / 2 - (.12 if i % 2 else .07)), -q + (.09 if i % 2 else .15), z0 + .22 + i * .42), .02, 1, uv=.9))
    P.append(box(M, 'dressed', (w + .22, d + .2, .5), (0, -d / 2 + .02, .25), .06, 2))
    return P


def porch(M):
    """a gabled stone porch, open arch in front, a bench down each side, its own slate roof"""
    hw, ze, k, y = 3.4, 3.3, 1.2, Y0 - 4.6
    P = [at(o, (0, y, 0)) for o in [gable(M, 'ashlar', hw, ze, k, [(0, 3.2, -1, 2.1)], 0, .8, 2.6), archivolt(M, 'dressed', 0, 3.2, 2.1, 'gothic', 0, .26, .07, n=16, jamb=0), archivolt(M, 'dressed', 0, 3.72, 2.1, 'gothic', 0, .16, .18, n=16, jamb=2.0)] + quoins(M, hw, ze - .6) + coping(M, hw, ze, k) + [at(o, (0, .2, ze + hw * k + .3)) for o in cross(M, 0, .7)]]
    P += [at(gable(M, 'limewash', hw - .8, ze, k, [(0, 3.2, -1, 2.1)], 0, .02, 2.2), (0, y + .8, 0), RZ(180))]
    n = turned(M, 'dressed', [(0, 0), (.34, 0), (.38, .05), (.34, .10), (0, .10)], segs=20)    # a small carved roundel with a cross over the arch
    P += [at(n, (0, y + .02, 5.45), RX(90))] + [at(o, (0, y - .09, 5.20)) for o in cross(M, 0, .32, 0, 'gilt', base=False)]
    L_ = 4.6
    for s in (-1, 1):
        op = [(1.5, 3.1, 1.5, 2.2, 'gothic')]
        q = [wall(M, 'ashlar', 0, L_, 0, ze, op, 0, .8, 2.6), archivolt(M, 'dressed', 2.3, 1.6, 2.2, 'gothic', 0, .16, .07, n=12, jamb=1.5), box(M, 'dressed', (L_, .3, .45), (L_ / 2, -.07, .22), .05, 2), box(M, 'dressed', (L_, .24, .18), (L_ / 2, -.08, ze - .1), .04, 2), box(M, 'dressed', (1.9, .34, .12), (2.3, -.03, 1.45), .03, 2)]
        q += tracery(M, 2.3, 1.6, 1.5, 2.2, 2, .4, .16)
        P += [at(o, (hw, y, 0), RZ(90)) if s > 0 else at(o, (-hw, y + L_, 0), RZ(-90)) for o in q]
        q = [wall(M, 'limewash', 0, L_, 0, ze, op, 0, .01, 2.2)]
        P += [at(o, (hw - .8, y + L_, 0), RZ(-90)) if s > 0 else at(o, (-hw + .8, y, 0), RZ(90)) for o in q]
        P += [box(M, 'dressed', (.62, 3.7, .10), (s * 2.28, Y0 - 2.1, .46), .03, 3), box(M, 'ashlar', (.52, 3.6, .42), (s * 2.32, Y0 - 2.1, .21), .02, 1, uv=2.6)]
    zl = ze - .30 * k
    r0, r1 = y + .42, Y0
    P += [roof_side(M, 'slate', (-hw - .3, r1, zl + .1), (-hw - .3, r0, zl + .1), (0, r0, ze + hw * k + .1), (0, r1, ze + hw * k + .1), step=.24), roof_side(M, 'slate', (hw + .3, r0, zl + .1), (hw + .3, r1, zl + .1), (0, r1, ze + hw * k + .1), (0, r0, ze + hw * k + .1), step=.24)]
    P += ridge(M, 'dressed', (0, r0, ze + hw * k + .13), (0, r1, ze + hw * k + .13), .11)
    P.append(mesh(M, 'board', [[(-hw, y + .8, ze), (-hw, Y0, ze), (0, Y0, ze + hw * k), (0, y + .8, ze + hw * k)][::-1], [(hw, Y0, ze), (hw, y + .8, ze), (0, y + .8, ze + hw * k), (0, Y0, ze + hw * k)][::-1]], 1.0))
    for i in range(3):                    # three little arch-braced trusses
        yy = y + 1.3 + i * 1.4
        q = [curve(M, 'oak', [(s * (2.6 - 2.6 * math.sin(t * 1.57)), 2.6 + 3.2 * (1 - math.cos(t * 1.57))) for t in [j / 7 for j in range(8)]], .14, .12) for s in (-1, 1)] + [beam(M, (0, ze + hw * k - .12), (s * 2.7, ze + .65), .16, .14, y=.07) for s in (-1, 1)]
        P += [at(o, (0, yy, 0)) for o in q]
    P += [mesh(M, 'flag', [[(-2.7, y - .6, .055), (2.7, y - .6, .055), (2.7, .4, .055), (-2.7, .4, .055)]], 2.2)]
    # a hanging lantern
    P += [pipe(M, 'iron', [(0, y + 2.6, 5.6), (0, y + 2.6, 4.15)], .012)] + [at(o, (0, y + 2.6, 3.75)) for o in lantern(M)]
    return P


def lantern(M, s=1.0):
    P = [C.lathe('cap', [(0, .42 * s), (.05 * s, .36 * s), (.17 * s, .25 * s), (.18 * s, .22 * s)], segs=6, mat=M['iron'], smooth=False), C.lathe('base', [(.16 * s, -.18 * s), (.17 * s, -.14 * s), (.10 * s, -.22 * s), (0, -.24 * s)], segs=6, mat=M['iron'], smooth=False), C.lathe('lite', [(.05 * s, -.14 * s), (.055 * s, .05 * s), (.03 * s, .12 * s), (0, .15 * s)], segs=10, mat=M['flame'])]
    for i in range(6):
        a = TAU * i / 6
        P.append(pipe(M, 'iron', [(math.cos(a) * .155 * s, math.sin(a) * .155 * s, -.16 * s), (math.cos(a) * .165 * s, math.sin(a) * .165 * s, .24 * s)], .010 * s))
    return P


def tower(M):
    """the tower at the front corner: angle buttresses, belfry with louvres, a clock, battlements and pinnacles, a slate broach spire with lucarnes"""
    c, R, TH = (14.9, -3.5), 3.5, 20.0
    P = []
    for a in (0, 90, 180, 270):
        front = a == 0
        ops = [(0 - .75 - .02 + s * .85 - .0, 0, 0, 0) for s in ()]
        op = [(-1.55, -.15, 14.4, 17.0, 'gothic'), (.15, 1.55, 14.4, 17.0, 'gothic')]
        if a != 270:                      # its fourth side is against the church
            op.append((-.45, .45, 7.4, 9.2, 'gothic'))
        if front:
            op.append((-.55, .55, 0, 1.75, 'gothic'))
        q = [wall(M, 'ashlar', -R, R, 0, TH, op, 0, .5, 2.6)]
        for s in (-1, 1):                 # belfry: a pair of louvred openings
            x = s * .85
            q += [archivolt(M, 'dressed', x, 1.4, 17.0, 'gothic', 0, .15, .10, n=12, jamb=14.4), mesh(M, 'dark', [[(x - .7, .5, 14.4), (x + .7, .5, 14.4), (x + .7, .5, 18.3), (x - .7, .5, 18.3)]], 1.0)]
            for i in range(11):
                z = 14.6 + i * .32
                w = 1.38 if z < 17.0 else 1.38 * max(.12, 1 - ((z - 17.0) / 1.3) ** 1.6)
                q.append(at(box(M, 'board', (w, .36, .045), (0, 0, 0), .006, 1), (x, .26, z), RX(36)))
            q.append(turned(M, 'dressed', [(.09, 0), (.09, 2.3), (.14, 2.4), (.14, 2.55), (0, 2.55)], (s * 1.64, -.06, 14.4), segs=10))
        q += [archivolt(M, 'dressed', 0, 3.7, 16.55, 'gothic', 0, .14, .20, n=16, jamb=16.4), box(M, 'dressed', (4.0, .24, .14), (0, -.03, 14.33), .03, 2)]
        if a != 270:
            q += win_out(M, 0, .9, 7.4, 9.2, 1, a // 90)
        if front:
            q += [archivolt(M, 'dressed', 0, 1.1, 1.75, 'gothic', 0, .24, .10, n=12, jamb=0), mesh(M, 'oak', [[(-.55, .22, 0), (.55, .22, 0), (.55, .22, 1.8), (.3, .22, 2.3), (0, .22, 2.7), (-.3, .22, 2.3), (-.55, .22, 1.8)]], 1.0)] + [box(M, 'iron', (.8, .02, .06), (-.1, .205, z), .003, 1) for z in (.5, 1.5)] + [box(M, 'dressed', (1.7, .6, .16), (0, -.2, .08), .03, 2)]
        if a in (0, 90):                  # a clock on the two sides he comes from
            q += [at(C.lathe('face', [(0, .05), (.92, .05), (.92, .0)], segs=40, mat=M['ivory'], cap=False), (0, -.05, 11.9), RX(90)), at(C.lathe('rim', [(.90, .0), (.90, .10), (1.0, .14), (1.12, .08), (1.12, 0)], segs=40, mat=M['dressed'], cap=False), (0, 0, 11.9), RX(90)), at(C.lathe('gr', [(.60, .055), (.62, .06), (.64, .055)], segs=40, mat=M['gilt'], cap=False), (0, -.05, 11.9), RX(90))]
            for i in range(12):
                t = TAU * i / 12
                q.append(at(box(M, 'dark', (.045 if i % 3 else .075, .012, .17), (0, 0, .76), .002, 1), (0, -.108, 11.9), RY(math.degrees(t))))
            q += [at(box(M, 'dark', (.05, .014, .82), (0, 0, .33), .003, 1), (0, -.125, 11.9), RY(62)), at(box(M, 'dark', (.075, .014, .56), (0, 0, .22), .003, 1), (0, -.118, 11.9), RY(-52)), at(C.lathe('boss', [(0, .03), (.05, .02), (.06, 0)], segs=12, mat=M['gilt'], cap=False), (0, -.12, 11.9), RX(90))]
        q += quoins(M, R, TH - .8)
        q += [box(M, 'dressed', (2 * R + .4, .36, .55), (0, -.08, .27), .07, 2)] + [box(M, 'dressed', (2 * R + .30, .26, .20), (0, -.07, z), .05, 2) for z in (6.4, 10.4, 13.6)]
        # battlements
        q += [box(M, 'dressed', (2 * R + .5, .46, .34), (0, -.10, TH), .08, 2), box(M, 'ashlar', (2 * R + .2, .40, .62), (0, .10, TH + .45), .02, 1, uv=2.6)]
        for i in range(5):
            q += [at(o, ((i - 2) * 1.36, .10, TH + .74)) for o in merlon(M, .78, .72, .40, False)]
        for i in range(9):                # gargoyle-less corbels under the parapet
            q.append(box(M, 'dressed', (.22, .22, .26), ((i - 4) * .8, -.12, TH - .30), .06, 2))
        for s in (-1, 1):                 # angle buttresses, a pair at every corner
            q += [at(o, (s * (R - .46), 0, 0)) for o in buttress_plain(M, 12.6, .9, .85)]
        P += [at(o, (c[0], c[1], 0), RZ(a) @ Matrix.Translation((0, -R, 0))) for o in q]
    for sx in (-1, 1):
        for sy in (-1, 1):
            P += pinnacle(M, (c[0] + sx * (R - .1), c[1] + sy * (R - .1), TH + .7), 3.4, .56)
    # spire: eight slated faces on a square foot, bands of lighter slate, lucarnes, a gilt cross and cock
    zs, sh, r = TH + .75, 14.0, 3.05
    pr = [(r + .28, zs), (r - .1, zs + .5), (r * .5, zs + sh * .5), (.10, zs + sh)]
    sp = C.lathe('spire', [(a_, z) for a_, z in pr], segs=8, mat=M['slate'], smooth=False, cap=False)
    n = 34
    rings = []
    for i in range(n):                    # laid course by course so the edge steps
        t0, t1 = i / n, (i + 1.06) / n
        f = lambda t: (r + .2) * (1 - t) ** 1.02 + .09 * t
        for t, o in ((t0, .03), (min(1, t1), .0)):
            rings.append([((f(t) + o) * math.cos(TAU * (k + .5) / 8), (f(t) + o) * math.sin(TAU * (k + .5) / 8), zs + sh * t) for k in range(8)])
    bpy.data.objects.remove(sp)
    o = C.loft('spire', rings, M['slate'], smooth=False)
    C.uv_cyl(o, 2.4)
    P.append(at(o, (c[0], c[1], 0)))
    for k in range(8):
        a = TAU * (k + .5) / 8
        P.append(pipe(M, 'lead', [(c[0] + (r + .24) * math.cos(a), c[1] + (r + .24) * math.sin(a), zs), (c[0] + .1 * math.cos(a), c[1] + .1 * math.sin(a), zs + sh)], .06))
    for a in (0, 90, 180, 270):           # lucarnes low on the four main faces
        q = [box(M, 'board', (.8, .9, 1.3), (0, .45, .65), .02, 1), archivolt(M, 'dressed', 0, .5, .95, 'gothic', 0, .10, .06, n=8, jamb=.2)] + [at(box(M, 'dark', (.46, .10, .03), (0, 0, 0), .002, 1), (0, -.01, .32 + i * .16), RX(30)) for i in range(6)]
        q += [roof_side(M, 'slate', (-.55, 1.3, 1.2), (-.55, -.12, 1.2), (0, -.12, 2.2), (0, 1.9, 2.2), step=.2), roof_side(M, 'slate', (.55, -.12, 1.2), (.55, 1.3, 1.2), (0, 1.9, 2.2), (0, -.12, 2.2), step=.2), mesh(M, 'board', [[(-.42, -.02, 1.25), (.42, -.02, 1.25), (0, -.02, 2.1)]], 1.0), finial(M, (0, -.05, 2.2), .6)]
        P += [at(o, (c[0], c[1], zs + 1.5), RZ(a) @ Matrix.Translation((0, -2.72, 0))) for o in q]
    z = zs + sh
    P += [turned(M, 'gilt', [(0, 0), (.13, .02), (.22, .2), (.13, .38), (.05, .45), (.04, .9), (0, .9)], (c[0], c[1], z - .15), segs=16)] + [at(o, (c[0], c[1], z + .3)) for o in cross(M, 0, 1.25, 0, 'gilt', base=False)]
    return P


def ch_roof():
    """slates, ridge and the hammerbeam roof under them"""
    M = F.Lazy()
    P = []
    e = .55
    xe, ze, zr = HW + e, H - e * PITCH + .22, RZ_ + .22
    ya, yb = Y0 + .42, Y1 - .42
    P += [roof_side(M, 'slate', (-xe, yb, ze), (-xe, ya, ze), (0, ya, zr), (0, yb, zr), step=.27, thick=.05), roof_side(M, 'slate', (xe, ya, ze), (xe, yb, ze), (0, yb, zr), (0, ya, zr), step=.27, thick=.05)]
    P += ridge(M, 'dressed', (0, ya, zr + .04), (0, yb, zr + .04), .14)
    for i in range(12):                   # a pierced ridge cresting
        y = ya + 1.4 + i * (yb - ya - 2.8) / 11
        P.append(at(C.lathe('crest', [(.10, -.035), (.10, .035), (.19, .035), (.19, -.035), (.10, -.035)], segs=12, mat=M['dressed'], cap=False), (0, y, zr + .30), RZ(90) @ RX(90)))
    # boarded underside, purlins, common rafters
    xi, zi = HW - .6, H + .02
    top = RZ_ - .12
    P.append(mesh(M, 'board', [[(-xi - .1, ya, zi), (-xi - .1, yb, zi), (0, yb, top), (0, ya, top)][::-1], [(xi + .1, yb, zi), (xi + .1, ya, zi), (0, ya, top), (0, yb, top)][::-1]], 1.1, 'soffit'))
    for s in (-1, 1):
        for t in (.0, .27, .52, .77):
            x, z = s * xi * (1 - t), zi + (top - zi) * t - .10
            P.append(at(box(M, 'oak', (.20, yb - ya, .24), (0, 0, 0), .02, 1), (x, (ya + yb) / 2, z), RY(s * 45)))
        n = 40
        for i in range(n):
            y = ya + .3 + (yb - ya - .6) * i / (n - 1)
            P.append(at(beam(M, (0, top - .05), (s * xi, zi - .05), .10, .09, y=.045), (0, y, 0)))
    for y in POSTS:
        q = []
        for s in (-1, 1):
            X = lambda x: s * x
            q += [beam(M, (0, top - .28), (X(xi - .1), zi + .02), .34, .24, y=.12), box(M, 'oak', (.26, .24, 3.1), (X(xi - .15), 0, 6.45), .03, 2), box(M, 'oak', (3.9, .26, .32), (X(xi - 1.95), 0, H + .16), .04, 2)]
            hx, hz = xi - 3.7, H + .3
            zt = top - .3 - hx * (top - zi) / xi
            q += [box(M, 'oak', (.24, .22, zt - hz), (X(hx), 0, (hz + zt) / 2), .03, 2)]
            q += [curve(M, 'oak', [(X(xi - .25 - 3.1 * (1 - math.cos(t * 1.5708))), 5.05 + (H - 5.0) * math.sin(t * 1.5708)) for t in [i / 9 for i in range(10)]], .20, .18)]
            q += [curve(M, 'oak', [(X(hx * math.cos(t * 1.5708)), hz + .4 + (13.9 - hz - .55) * math.sin(t * 1.5708)) for t in [i / 11 for i in range(12)]], .24, .18)]
            q += [turned(M, 'oak', [(0, -.62), (.05, -.60), (.10, -.48), (.05, -.38), (.16, -.24), (.19, -.10), (.15, 0), (0, 0)], (X(hx), 0, H), segs=12), turned(M, 'gilt', [(.155, -.02), (.18, 0), (.155, .02)], (X(hx), 0, H - .12), segs=12)]
            q += [at(F_shield(M), (X(xi - 3.93), 0, H + .16), RZ(-90 * s))]
        w = xi * (1 - (13.9 - zi) / (top - zi))
        q += [box(M, 'oak', (2 * w, .24, .32), (0, 0, 13.9), .04, 2), box(M, 'oak', (.24, .22, top - 14.2), (0, 0, (14.0 + top) / 2 - .1), .03, 2), turned(M, 'oak', [(0, -.5), (.08, -.42), (.18, -.16), (.14, 0), (0, 0)], (0, 0, 13.75), segs=12)]
        for s in (-1, 1):
            q += [beam(M, (s * .12, 14.5), (s * w * .72, 14.05 + w * .28), .15, .14, y=.07)]
        P += [at(o, (0, y, 0)) for o in q]
    return done(P, "Abraham's Chapel: the roof", dir=(0.8, -1.0, -0.12), zoom=1.0)


def F_shield(M):
    o = mesh(M, 'gilt', [[(-.13, -.03, .15), (-.13, -.03, -.02), (0, -.03, -.17), (.13, -.03, -.02), (.13, -.03, .15)]], 1.0)
    C.solidify(o, .03)
    return o


def ch_pew():
    """an oak pew 5.7 m long, 14 a side of the aisle less... shaped ends with poppy heads, book ledge with hymnals, kneelers; you sit facing -Y"""
    M = F.Lazy()
    P = []
    W_ = 5.7
    P += [at(box(M, 'oak', (W_ - .1, .035, .60), (0, 0, 0), .01, 2, uv=1.0), (0, .30, .74), RX(-9)), box(M, 'oak', (W_ - .1, .44, .04), (0, .06, .44), .012, 3, uv=1.0), box(M, 'oak', (W_ - .1, .03, .26), (0, .10, .29), .006, 1, uv=1.0), box(M, 'oak', (W_ - .06, .085, .05), (0, .345, 1.045), .018, 3, uv=1.0)]
    for i in range(9):
        P.append(at(box(M, 'oak', (.07, .02, .50), (0, 0, 0), .005, 1), ((i - 4) * .69, .335, .76), RX(-9)))
    P += [box(M, 'oak', (W_ - .1, .15, .02), (0, .43, .80), .005, 1), box(M, 'oak', (W_ - .1, .015, .07), (0, .505, .83), .004, 1)]
    for s in (-1, 1):
        x = s * (W_ / 2 - .035)
        prof = [(-.27, .0), (.40, .0), (.40, .10), (.37, .14), (.37, .95), (.33, 1.03), (.22, 1.05), (.12, 1.0), (.04, .80), (-.12, .70), (-.24, .62), (-.25, .14), (-.27, .10)]
        o = C.loft('end', [[(x - .035, a, b) for a, b in prof], [(x + .035, a, b) for a, b in prof]], M['oak'], cap_start=True, cap_end=True, smooth=False, uv=.9)
        C.bevel(o, .008, 2)
        P.append(o)
        P.append(at(C.lathe('poppy', [(0, 0), (.05, .01), (.035, .06), (.07, .10), (.085, .16), (.05, .22), (.055, .25), (0, .30)], segs=10, mat=M['oak']), (x, .29, 1.04)))
        for sg in (-1, 1):                # a traceried panel cut into each face
            a = archivolt(M, 'oak', 0, .30, .50, 'gothic', 0, .03, .012, n=8, jamb=.20)
            P.append(at(a, (x + sg * .035, .10, 0), RZ(90 * sg)))
    R = random.Random(4)
    for i in range(9):
        x = -2.5 + i * .62 + R.uniform(-.08, .08)
        for j in range(R.choice((1, 1, 2))):
            P.append(at(box(M, R.choice(('cover_r', 'cover_r', 'cover_b')), (.135, .035, .20), (0, 0, 0), .004, 2), (x + j * .02, .455 + j * .036, .915), RX(R.uniform(-6, 6))))
            P.append(at(box(M, 'page', (.127, .027, .198), (0, 0, 0), .001, 1), (x + j * .02 + .005, .455 + j * .036, .918), RX(0)))
    P += [box(M, 'oak', (W_ - .5, .17, .03), (0, .72, .15), .006, 1)] + [box(M, 'oak', (.05, .15, .14), (x, .72, .07), .006, 1) for x in (-2.4, -.8, .8, 2.4)]
    for i in range(6):
        P.append(C.softbox('kneeler', (.80, .19, .07), radius=.025, step=.05, mat=M['kneel'], loc=((i - 2.5) * .86, .72, .20), uv=.4))
    return done(P, "Chapel pew", dir=(0.7, 1.0, 0.5), zoom=1.0)


def candle(M, x, y, z, h=.3, r=.02):
    return [C.lathe('wax', [(r, 0), (r, h - .004), (r * .6, h), (0, h - .006)], segs=10, mat=M['wax']) and at(C.lathe('wax', [(r, 0), (r, h - .004), (r * .6, h), (0, h - .006)], segs=10, mat=M['wax']), (x, y, z)), at(C.lathe('fl', [(0, 0), (.009, .012), (.011, .025), (.006, .045), (0, .062)], segs=8, mat=M['flame']), (x, y, z + h + .004))]


def ch_altar():
    """stone altar with a fair linen cloth and a red frontal, brass cross, six candles, an open Bible, chalice, two vases of lilies"""
    M = F.Lazy()
    P = [box(M, 'dressed', (6.4, .95, .16), (0, 0, .08), .03, 2), box(M, 'dressed', (6.2, .80, .74), (0, 0, .52), .02, 2, uv=.9), box(M, 'dressed', (6.8, 1.10, .13), (0, 0, .955), .035, 3)]
    for i in range(7):
        x = (i - 3) * .9
        P.append(archivolt(M, 'dressed', x, .62, .86 - rise(.62, 'gothic'), 'gothic', -.40, .07, .05, n=10, jamb=.16))
    P += [C.softbox('cloth', (6.9, 1.16, .02), radius=.009, step=.12, mat=M['linen'], loc=(0, 0, 1.032), uv=.5)]
    for s in (-1, 1):
        V = [[(s * 3.45, -.58 + 1.16 * i / 20, 1.03), (s * (3.46 + .02 * math.sin(i * 1.9)), -.58 + 1.16 * i / 20, .45)] for i in range(21)]
        P.append(mesh(M, 'linen', [[a[0], b[0], b[1], a[1]][::s] for a, b in zip(V, V[1:])], .5))
    n = 60
    fr = [(-1.6 + 3.2 * i / n, -.575 - .012 * math.sin(i * 1.3)) for i in range(n + 1)]
    P.append(mesh(M, 'frontal', [[(a[0], a[1], .22), (b[0], b[1], .22), (b[0], b[1], 1.035), (a[0], a[1], 1.035)] for a, b in zip(fr, fr[1:])], .5))
    P.append(mesh(M, 'gilt', [[(a[0], a[1] - .004, z), (b[0], b[1] - .004, z), (b[0], b[1] - .004, z + w), (a[0], a[1] - .004, z + w)] for a, b in zip(fr, fr[1:]) for z, w in ((.24, .03), (.92, .03))], 1.0))
    P += [at(o, (0, -.600, .36)) for o in cross(M, 0, .42, 0, 'gilt', base=False)]
    for i in range(54):                   # the frontal's fringe
        P.append(box(M, 'gilt', (.018, .008, .07), (-1.58 + i * 3.16 / 53, -.582, .19), 0, 1))
    P += [turned(M, 'brass', [(0, 0), (.17, 0), (.16, .03), (.07, .06), (.035, .12), (.05, .18), (.03, .24), (0, .24)], (0, .22, 1.04), segs=20)] + [at(o, (0, .22, 1.12)) for o in cross(M, 0, .72, 0, 'brass', base=False)]
    for s in (-1, 1):
        for i, h in enumerate((.42, .36, .30)):
            x = s * (.95 + i * .55)
            P += [turned(M, 'brass', [(0, 0), (.085, 0), (.08, .02), (.03, .05), (.022, .10), (.038, .15), (.02, .20), (.022, .28), (.055, .30), (.05, .315), (0, .315)], (x, .2, 1.04), segs=16)] + candle(M, x, .2, 1.35, h)
        P += lilies(M, s * 2.85, .1, 1.04, 3 + s)
    P += [turned(M, 'gilt', [(0, 0), (.075, 0), (.07, .012), (.018, .035), (.015, .08), (.028, .10), (.016, .12), (.045, .15), (.062, .20), (.058, .24), (.05, .20), (0, .16)], (.42, -.12, 1.04), segs=20)]
    P += book(M, -.05, -.22, 1.05)
    return done(P, 'Chapel altar', dir=(0.4, -1.0, 0.35), zoom=1.0)


def book(M, x, y, z, s=1.0, tilt=0):
    """an open Bible with a red ribbon"""
    P = [box(M, 'cover_b', (.50 * s, .34 * s, .014), (0, 0, .007), .003, 1)]
    for sd in (-1, 1):
        n = 8
        pts = [(sd * .235 * s * i / n, .016 + .030 * math.sin(min(1, i / 3) * 1.57) * (1 - .55 * i / n)) for i in range(n + 1)]
        P.append(mesh(M, 'page', [[(a[0], -.16 * s, a[1]), (b[0], -.16 * s, b[1]), (b[0], .16 * s, b[1]), (a[0], .16 * s, a[1])][::sd] for a, b in zip(pts, pts[1:])] + [[(sd * .235 * s, -.16 * s, .012), (sd * .235 * s, .16 * s, .012), (sd * .235 * s, .16 * s, pts[-1][1]), (sd * .235 * s, -.16 * s, pts[-1][1])][::sd]], 1.0))
        for k in range(11):
            P.append(mesh(M, 'dark', [[(a, y_, zz + .0008), (b, y_, zz2 + .0008), (b, y_ + .0035, zz2 + .0008), (a, y_ + .0035, zz + .0008)][::sd] for (a, zz), (b, zz2) in [((sd * .04 * s, .043), (sd * .20 * s, .030))] for y_ in [(-.125 + k * .024) * s]], 1.0))
    P.append(box(M, 'cover_r', (.014, .40 * s, .002), (.01, -.03 * s, .047), 0, 1))
    return [at(o, (x, y, z), RX(tilt)) for o in P]


def lilies(M, x, y, z, seed):
    R = random.Random(seed)
    P = [turned(M, 'brass', [(0, 0), (.07, 0), (.05, .02), (.09, .12), (.085, .2), (.045, .28), (.07, .32), (.06, .32), (0, .27)], (x, y, z), segs=18)]
    for i in range(11):
        a, l, h = R.random() * TAU, R.uniform(.08, .26), R.uniform(.55, .82)
        tip = (x + math.cos(a) * l, y + math.sin(a) * l * .8, z + h)
        P.append(pipe(M, 'moss', [(x, y, z + .28), (x + math.cos(a) * l * .4, y + math.sin(a) * l * .3, z + h * .7), tip], .005, True))
        b = R.random()
        q = [[(0, 0, 0), (.022, .05, .05), (0, .115, .075), (-.022, .05, .05)]]
        rot = RZ(math.degrees(a) - 90) @ RX(-10 + 40 * b)
        for k in range(6):
            P.append(at(mesh(M, 'ivory', q + [f[::-1] for f in q], 1.0), tip, rot @ RZ(60 * k)))
        for k in range(3):
            t = R.uniform(.3, .8)
            la = R.random() * 360
            f = [(0, 0, 0), (.02, .09, .04), (0, .22, .02), (-.02, .09, .04)]
            P.append(at(mesh(M, 'moss', [f, f[::-1]], 1.0), (x + math.cos(a) * l * t * .8, y + math.sin(a) * l * t * .6, z + .28 + (h - .28) * t), RZ(la)))
    return P


def ch_pulpit():
    """a six-sided oak pulpit on a stone stem, traceried panels, a curved stair with a rail, a sounding board and a brass reading lamp. He preaches to -Y"""
    M = F.Lazy()
    P = [turned(M, 'dressed', [(.62, 0), (.62, .14), (.40, .22), (.26, .34), (.22, .8), (.34, 1.0), (.72, 1.12), (.80, 1.16), (0, 1.16)], (0, 0, 0), segs=12), C.lathe('floor', [(0, 1.16), (.86, 1.16), (.86, 1.22), (0, 1.22)], segs=6, mat=M['oak'], smooth=False)]
    r = .86 * math.cos(math.pi / 6)
    for k in range(6):
        a = 60 * k
        w = .86
        if k == 3:
            continue                      # open at the back for the stair
        q = [box(M, 'oak', (w, .05, 1.05), (0, 0, 1.70), .01, 1, uv=.9), box(M, 'oak', (w + .10, .13, .07), (0, -.01, 2.25), .022, 3), box(M, 'oak', (w + .04, .09, .10), (0, -.01, 1.24), .02, 2)]
        for s in (-1, 1):
            q += [archivolt(M, 'oak', s * .20, .30, 1.82, 'gothic', -.025, .035, .03, n=8, jamb=1.36), mesh(M, 'gilt', [[(s * .20 - .15, -.027, 1.36), (s * .20 + .15, -.027, 1.36), (s * .20 + .15, -.027, 1.82), (s * .20, -.027, 2.08), (s * .20 - .15, -.027, 1.82)]], 1.0) if k == 0 else None]
        q.append(at(C.lathe('post', [(.05, 1.18), (.045, 1.3), (.035, 1.34), (.035, 2.1), (.05, 2.16), (.05, 2.24), (0, 2.24)], segs=8, mat=M['oak']), (w / 2, 0, 0)))
        P += [at(o, (0, 0, 0), RZ(a) @ Matrix.Translation((0, -r, 0))) for o in q if o]
    P += [at(box(M, 'oak', (.56, .40, .03), (0, 0, 0), .01, 2), (0, -.62, 2.42), RX(24))] + [at(o, (0, -.62, 2.44), RX(24)) for o in book(M, 0, 0, 0)] + [box(M, 'oak', (.06, .06, .2), (0, -.60, 2.32), .01, 1)]
    for i in range(6):                    # stair up from behind
        z = 1.16 * (6 - i) / 7
        P += [box(M, 'oak', (.80, .30, .04), (0, .98 + i * .26, z), .012, 2), box(M, 'oak', (.74, .02, .17), (0, 1.12 + i * .26, z - .09), .004, 1)]
        for s in (-1, 1):
            P.append(at(C.lathe('bal', [(.022, 0), (.03, .10), (.016, .2), (.026, .45), (.016, .7), (.024, .86)], segs=8, mat=M['oak'], cap=False), (s * .37, .98 + i * .26, z)))
    for s in (-1, 1):
        P += [pipe(M, 'oak', [(s * .37, .74, 2.24), (s * .37, .98, 1.88), (s * .37, 2.28, 1.06)], .035), box(M, 'oak', (.10, .10, 1.15), (s * .37, 2.42, .57), .015, 2), at(C.lathe('ball', [(0, 0), (.05, .02), (.065, .07), (.04, .12), (0, .14)], segs=12, mat=M['oak']), (s * .37, 2.42, 1.14)), box(M, 'oak', (.05, 1.7, .22), (s * .39, 1.65, .52), .008, 1) if False else at(beam(M, (.80, 1.14), (2.42, .16), .24, .05), (s * .39, 0, 0), RZ(90))]
    for s in (-1, 1):
        P += candle(M, s * .40, -.70, 2.30, .16, .016) + [turned(M, 'brass', [(0, 0), (.045, 0), (.04, .015), (.02, .02), (0, .02)], (s * .40, -.70, 2.285), segs=12)]
    return done(P, 'Chapel pulpit', dir=(0.8, -1.0, 0.3), zoom=1.0)


def ch_lectern():
    """a brass eagle lectern: the wings carry the Bible"""
    M = F.Lazy()
    P = [turned(M, 'brass', [(0, 0), (.30, 0), (.30, .05), (.20, .10), (.09, .16), (.06, .24), (.10, .32), (.05, .40), (.045, .72), (.09, .80), (.045, .86), (.05, .95), (.12, 1.0), (.10, 1.05), (0, 1.06)], segs=24)]
    for k in range(3):
        a = TAU * k / 3 + .5
        P.append(at(C.softbox('paw', (.10, .16, .07), radius=.03, step=.03, mat=M['brass'], loc=(0, 0, .035)), (math.cos(a) * .28, math.sin(a) * .28, 0), RZ(math.degrees(a) - 90)))
    P += [at(C.lathe('body', [(0, -.20), (.05, -.16), (.085, -.02), (.07, .10), (.045, .16), (.05, .21), (.03, .26), (0, .27)], segs=14, mat=M['brass']), (0, .02, 1.20), RX(-14)), at(C.lathe('beak', [(0, 0), (.018, .01), (.012, .04), (0, .065)], segs=8, mat=M['brass']), (0, -.05, 1.44), RX(115))]
    for s in (-1, 1):
        for i in range(9):                # feathers fanned out
            a = 14 + i * 8.5
            l = .42 - .022 * i
            f = [(0, 0, 0), (.022, l * .5, 0), (.014, l * .92, 0), (0, l, 0), (-.014, l * .92, 0), (-.022, l * .5, 0)]
            o = mesh(M, 'brass', [f, f[::-1]], 1.0)
            P.append(at(o, (s * .05, .03, 1.30 - i * .004), RX(-28) @ RZ(-s * a)))
    P += [at(box(M, 'brass', (.62, .42, .012), (0, 0, 0), .004, 1), (0, .16, 1.43), RX(28)), at(box(M, 'brass', (.62, .03, .04), (0, 0, 0), .006, 1), (0, -.03, 1.34), RX(28))] + [at(o, (0, .16, 1.44), RX(28)) for o in book(M, 0, 0, 0, 1.1)]
    return done(P, 'Chapel lectern', dir=(0.6, 1.0, 0.45), zoom=1.0)


def ch_font():
    """an eight-sided stone font on a stepped base with an oak cover"""
    M = F.Lazy()
    oct_ = lambda pr, m: C.lathe('oct', pr, segs=8, mat=M[m], smooth=False)
    P = [oct_([(0, 0), (.80, 0), (.80, .12), (.62, .12), (.62, .24), (0, .24)], 'dressed'), oct_([(.40, .24), (.34, .32), (.24, .38), (.22, .70), (.34, .80), (.52, .90), (.52, 1.16), (.55, 1.18), (.55, 1.24), (.40, 1.24), (.34, 1.08), (0, 1.05)], 'dressed')]
    for o in P:
        C.uv_cyl(o, .9)
    for k in range(8):
        a = 45 * k + 22.5
        q = [at(o, (0, -.485, .91)) for o in cross(M, 0, .16, 0, 'dressed', base=False)] if k % 2 else [at(C.lathe('rose', [(0, .02), (.05, .03), (.09, .015), (.10, 0)], segs=10, mat=M['dressed'], cap=False), (0, -.482, 1.03), RX(90))]
        P += [at(o, (0, 0, 0), RZ(a)) for o in q] + [at(turned(M, 'dressed', [(.035, .30), (.028, .34), (.028, .74), (.045, .80)], (0, -.30, 0), segs=8), (0, 0, 0), RZ(a + 22.5))]
    P += [oct_([(0, 1.72), (.05, 1.66), (.10, 1.52), (.30, 1.34), (.50, 1.29), (.52, 1.24), (0, 1.24)], 'oak'), finial(M, (0, 0, 1.68), .5, 'gilt')]
    for k in range(8):
        a = TAU * (k + 0) / 8
        P.append(pipe(M, 'oak', [(.51 * math.cos(a), .51 * math.sin(a), 1.30), (.30 * math.cos(a), .30 * math.sin(a), 1.36), (.10 * math.cos(a), .10 * math.sin(a), 1.54), (.03 * math.cos(a), .03 * math.sin(a), 1.70)], .016, True))
    return done(P, 'Chapel font', dir=(0.5, -1.0, 0.35), zoom=1.0)


def ch_organ():
    """a two-tower pipe organ in an oak case with its console, bench and an open hymnal"""
    M = F.Lazy()
    P = [box(M, 'oak', (3.2, .95, 2.05), (0, 0, 1.03), .02, 2, uv=1.0), box(M, 'oak', (3.36, 1.08, .12), (0, 0, 2.10), .03, 3), box(M, 'oak', (3.36, 1.06, .16), (0, 0, .08), .03, 2)]
    P.append(box(M, 'dark', (2.9, .3, 3.0), (0, .28, 3.6), 0, 1))
    def pipe_(x, y, z, h, r):
        q = [C.lathe('p', [(0, 0), (r * .25, .01), (r, r * 4.2), (r, h), (r * .92, h), (r * .92, h - .05)], segs=14, mat=M['tin'], cap=False)]
        m = r * 4.2 + r * .35              # the mouth
        q += [mesh(M, 'dark', [[(-r * .62, -r * .84, m), (r * .62, -r * .84, m), (r * .62, -r * .84, m + r * .5), (-r * .62, -r * .84, m + r * .5)]], 1.0), at(C.loft('lip', [[(-r * .66, -r * .8, 0), (r * .66, -r * .8, 0), (r * .66, -r * .95, 0), (-r * .66, -r * .95, 0)], [(-.004, -r * .95, r * 1.7), (.004, -r * .95, r * 1.7), (.004, -r * 1.02, r * 1.7), (-.004, -r * 1.02, r * 1.7)]], M['tin'], cap_start=True, smooth=False), (0, 0, m + r * .5))]
        return [at(o, (x, y, z)) for o in q]
    for s in (-1, 1):                     # two round towers and the flats between
        for i in range(5):
            a = math.radians(-70 + 35 * i)
            P += pipe_(s * 1.22 + math.sin(a) * .30, -.22 - math.cos(a) * .30, 2.16, 3.0 - abs(i - 2) * .28, .085)
        P += [turned(M, 'oak', [(.36, 2.12), (.46, 2.16), (.46, 2.2), (0, 2.2)], (s * 1.22, -.22, 0), segs=18), turned(M, 'oak', [(.38, 5.1), (.46, 5.16), (.52, 5.30), (.40, 5.36), (.44, 5.5), (0, 5.5)], (s * 1.22, -.22, 0), segs=18), finial(M, (s * 1.22, -.22, 5.5), .7, 'gilt')]
        P += [box(M, 'oak', (.12, .5, 3.1), (s * 1.64, .1, 3.68), .02, 1), box(M, 'oak', (.09, .12, 3.0), (s * .76, -.36, 3.66), .02, 1)]
    for i in range(9):
        P += pipe_((i - 4) * .155, -.34, 2.16, 2.35 - (4 - abs(i - 4)) * .16 + .3, .062)
    P += [curve(M, 'oak', [((i - 8) / 8 * .78, 4.55 + .55 * (abs(i - 8) / 8) ** 2) for i in range(17)], .13, .12)]
    P[-1] = at(P[-1], (0, -.36, 0))
    P += [mesh(M, 'gilt', [[((i - 8) / 8 * .74, -.43, 4.60 + .55 * (abs(i - 8) / 8) ** 2) for i in range(17)] + [(.74, -.43, 5.12), (-.74, -.43, 5.12)]], 1.0)] + [box(M, 'oak', (1.7, .2, .12), (0, -.36, 5.18), .03, 3)] + [at(o, (0, -.36, 5.15)) for o in cross(M, 0, .5, 0, 'gilt')]
    # console: two manuals, stops, pedals, music desk
    P += [box(M, 'dark', (1.6, .04, .75), (0, -.485, 1.35), .004, 1), box(M, 'oak', (1.7, .40, .06), (0, -.66, .78), .015, 2)]
    for r_, z in ((0, .83), (1, .90)):
        P += [box(M, 'ivory', (1.10, .15, .022), (0, -.78 + r_ * .13, z), .002, 1)]
        for i in range(32):
            if i % 7 not in (2, 6):
                P.append(box(M, 'dark', (.018, .09, .016), (-.55 + (i + 1) * 1.10 / 33, -.745 + r_ * .13, z + .018), .003, 1))
            P.append(box(M, 'dark', (.002, .152, .0232), (-.55 + (i + .5) * 1.10 / 33 + .016, -.78 + r_ * .13, z), 0, 1))
    for s in (-1, 1):
        for i in range(4):
            for j in range(3):
                P.append(at(C.lathe('stop', [(0, .045), (.016, .042), (.018, .03), (.008, .024), (.008, 0)], segs=10, mat=M['ivory']), (s * (.63 + j * .06), -.505, 1.05 + i * .10), RX(90)))
        P.append(box(M, 'oak', (.05, .36, .74), (s * .80, -.66, .39), .01, 1))
    P += [at(box(M, 'oak', (.7, .02, .32), (0, 0, 0), .006, 1), (0, -.58, 1.18), RX(-14))] + [at(o, (0, -.60, 1.17), RX(76)) for o in book(M, 0, 0, 0, .9)]
    for i in range(15):
        P.append(box(M, 'oak', (.035, .50, .03), ((i - 7) * .085, -.72, .09 + (.0 if i % 7 in (2, 6) else .0)), .006, 1))
    P += [box(M, 'oak', (1.15, .34, .05), (0, -1.28, .56), .015, 3)] + [box(M, 'oak', (.05, .30, .54), (s * .50, -1.28, .27), .012, 1) for s in (-1, 1)] + [box(M, 'oak', (.95, .04, .06), (0, -1.28, .22), .01, 1)]
    for s in (-1, 1):
        for i in range(3):
            P.append(archivolt(M, 'oak', s * (1.05 + (i - 1) * .38), .28, 1.35, 'gothic', -.475, .035, .03, n=8, jamb=.35))
    return done(P, 'Chapel organ', dir=(0.6, -1.0, 0.25), zoom=1.0)


def ch_corona():
    """a ring of candles: wrought iron and gilt, hung on three chains from the roof. Its origin is the ring; the chains go up 8 m"""
    M = F.Lazy()
    P = []
    for r, z in ((1.15, 0), (.62, .42)):
        P += [C.lathe('band', [(r - .012, -.055), (r + .012, -.055), (r + .012, .055), (r - .012, .055), (r - .012, -.055)], segs=48, mat=M['iron'], cap=False), C.lathe('gb', [(r + .013, -.045), (r + .02, -.035), (r + .013, -.025)], segs=48, mat=M['gilt'], cap=False), C.lathe('gb', [(r + .013, .025), (r + .02, .035), (r + .013, .045)], segs=48, mat=M['gilt'], cap=False)]
        for o in P[-3:]:
            o.data.transform(Matrix.Translation((0, 0, z)))
        n = 16 if r > 1 else 8
        for k in range(n):
            a = TAU * k / n
            x, y = math.cos(a) * r, math.sin(a) * r
            P += [turned(M, 'gilt', [(0, 0), (.05, .01), (.055, .025), (.02, .03), (.022, .06), (0, .06)], (x, y, z + .06), segs=10)] + candle(M, x, y, z + .11, .17, .014)
            P.append(at(mesh(M, 'gilt', [[(-.045, -.016, .055), (.045, -.016, .055), (0, -.016, .16)], [(-.03, -.016, -.055), (0, -.016, -.13), (.03, -.016, -.055)]], 1.0), (0, 0, z), RZ(math.degrees(a) + 90 + 180 / n) @ Matrix.Translation((0, -r, 0))))
    for k in range(3):
        a = TAU * k / 3
        c, s = math.cos(a), math.sin(a)
        P += [pipe(M, 'iron', [(c * 1.15, s * 1.15, .05), (c * .62, s * .62, .46), (0, 0, 1.6)], .011), pipe(M, 'iron', [(c * 1.15, s * 1.15, -.02), (c * .5, s * .5, -.20), (0, 0, -.10)], .014, True)]
    P += [turned(M, 'gilt', [(0, -.34), (.03, -.30), (.09, -.18), (.05, -.08), (.03, 0), (.02, .1), (0, .1)], segs=14), pipe(M, 'iron', [(0, 0, 1.55), (0, 0, 9.0)], .016), turned(M, 'gilt', [(0, 0), (.05, .02), (.07, .08), (.03, .16), (0, .17)], (0, 0, 1.5), segs=12)]
    return done(P, 'Chapel candle ring', dir=(0.6, -1.0, 0.25), zoom=1.0)


def ch_rail():
    """2 m of the oak communion rail with pierced arches"""
    M = F.Lazy()
    P = [box(M, 'oak', (2.0, .13, .06), (0, 0, .82), .02, 3), box(M, 'oak', (2.0, .08, .07), (0, 0, .06), .012, 2)]
    for i in range(6):
        x = (i - 2.5) * .333
        P += [archivolt(M, 'oak', x, .24, .52, 'gothic', .03, .045, .06, n=8, jamb=.09), at(archivolt(M, 'oak', -x, .24, .52, 'gothic', .03, .045, .06, n=8, jamb=.09), (0, 0, 0), RZ(180))]
    P += [box(M, 'oak', (.09, .10, .90), (s * .955, 0, .45), .012, 2) for s in (-1, 1)]
    P.append(C.softbox('kneel', (1.8, .28, .08), radius=.03, step=.05, mat=M['kneel'], loc=(0, -.34, .04), uv=.4))
    return done(P, 'Chapel communion rail', dir=(0.6, -1.0, 0.35), zoom=1.0)


def ch_candlestand():
    """a tiered wrought iron stand of prayer candles"""
    M = F.Lazy()
    P = []
    for i in range(4):
        z, y = .62 + i * .14, -.18 + i * .14
        P += [box(M, 'iron', (1.05, .11, .015), (0, y, z), .003, 1), box(M, 'iron', (1.05, .008, .03), (0, y - .055, z + .012), .002, 1)]
        for k in range(8):
            x = -.46 + k * .131
            lit = (i * 5 + k * 3) % 4
            P += [turned(M, 'cover_r' if (i + k) % 3 else 'cover_b', [(.025, 0), (.03, .055), (.026, .055), (.022, .01), (0, .01)], (x, y, z + .008), segs=12), at(C.lathe('w', [(.023, .008), (.023, .035), (0, .035)], segs=10, mat=M['wax']), (x, y, z + .008))]
            if lit:
                P.append(at(C.lathe('fl', [(0, 0), (.007, .01), (.009, .02), (.004, .035), (0, .048)], segs=8, mat=M['flame']), (x, y, z + .046)))
    for s in (-1, 1):
        P += [pipe(M, 'iron', [(s * .5, -.24, 0), (s * .5, -.20, .60), (s * .5, .26, 1.06), (s * .5, .30, 1.25)], .014), pipe(M, 'iron', [(s * .5, .34, 0), (s * .5, .27, 1.05)], .014), pipe(M, 'iron', [(s * .5, -.23, .12), (s * .5, .335, .12)], .010)]
    P += [pipe(M, 'iron', [(-.5, .30, 1.25), (0, .30, 1.42), (.5, .30, 1.25)], .012, True)] + [at(o, (0, .30, 1.36)) for o in cross(M, 0, .22, 0, 'gilt', base=False)] + [box(M, 'iron', (.24, .14, .16), (0, -.24, .40), .01, 1), pipe(M, 'iron', [(-.5, -.23, .12), (.5, -.23, .12)], .010)]
    return done(P, 'Chapel prayer candles', dir=(0.6, -1.0, 0.4), zoom=1.0)


def ch_lychgate():
    """the oak gate house where the path leaves the road: stone plinths, curved braces, a slate roof, a carved line over the way in"""
    M = F.Lazy()
    P = []
    hw, hd = 3.0, 1.5
    for sx in (-1, 1):
        P += [box(M, 'ashlar', (.62, 2 * hd + .7, .8), (sx * hw, 0, .4), .04, 2, uv=2.6), box(M, 'weathered', (.74, 2 * hd + .82, .12), (sx * hw, 0, .86), .04, 3)]
        for sy in (-1, 1):
            P.append(box(M, 'oak', (.26, .26, 1.9), (sx * hw, sy * hd, 1.85), .03, 2, uv=.8))
            q = [curve(M, 'oak', [(sx * (hw - .05 - 1.35 * (1 - math.cos(t * 1.57))), 1.55 + 1.25 * math.sin(t * 1.57)) for t in [i / 8 for i in range(9)]], .17, .14)]
            P += [at(o, (0, sy * hd, 0)) for o in q]
        P += [box(M, 'oak', (.22, 2 * hd + .9, .26), (sx * hw, 0, 2.92), .03, 2, uv=.8)]
        for i in range(7):
            P.append(at(C.lathe('bal', [(.03, 0), (.045, .12), (.025, .2), (.04, .45), (.025, .62), (.04, .72)], segs=8, mat=M['oak'], cap=False), (sx * hw, (i - 3) * .38, .92)))
        P.append(box(M, 'oak', (.14, 2 * hd, .08), (sx * hw, 0, 1.66), .02, 2))
    for sy in (-1, 1):
        P += [box(M, 'oak', (2 * hw + .9, .24, .30), (0, sy * hd, 2.95), .03, 2, uv=.8)]
        q = [beam(M, (0, 5.05), (s * (hw + .55), 2.95), .24, .16, y=.08) for s in (-1, 1)] + [box(M, 'oak', (.2, .16, 1.9), (0, 0, 4.0), .02, 1)] + [curve(M, 'oak', [(s * (.1 + 1.5 * t), 4.4 - 1.25 * t ** 1.6) for t in [i / 7 for i in range(8)]], .14, .12) for s in (-1, 1)]
        q += [mesh(M, 'board', [[(-hw - .3, .05, 3.08), (hw + .3, .05, 3.08), (0, .05, 5.0)]] if sy < 0 else [[(hw + .3, .05, 3.08), (-hw - .3, .05, 3.08), (0, .05, 5.0)]], .8)] if False else []
        P += [at(o, (0, sy * (hd + .3), 0)) for o in q]
    k = 2.1 / (hw + .55)
    r0, r1 = -hd - .75, hd + .75
    xe = hw + .95
    zl = 5.15 - xe * k
    P += [roof_side(M, 'slate', (-xe, r1, zl), (-xe, r0, zl), (0, r0, 5.15), (0, r1, 5.15), step=.22), roof_side(M, 'slate', (xe, r0, zl), (xe, r1, zl), (0, r1, 5.15), (0, r0, 5.15), step=.22)] + ridge(M, 'weathered', (0, r0, 5.18), (0, r1, 5.18), .10)
    P.append(mesh(M, 'board', [[(-xe, r0, zl - .02), (-xe, r1, zl - .02), (0, r1, 5.12), (0, r0, 5.12)][::-1], [(xe, r1, zl - .02), (xe, r0, zl - .02), (0, r0, 5.12), (0, r1, 5.12)][::-1]], .9))
    P += [F.letters('ENTER IN PEACE', .20, M['gilt'], (0, -hd - .135, 2.95), depth=.008, bevel=.002, spacing=1.15)] + [at(o, (0, r0 + .1, 5.2)) for o in cross(M, 0, .5, 0, 'oak', base=False)]
    P += [pipe(M, 'iron', [(0, 0, 5.0), (0, 0, 3.0)], .01)] + [at(o, (0, 0, 2.72)) for o in lantern(M, .9)]
    return done(P, 'Chapel lychgate', dir=(0.6, -1.0, 0.3), zoom=1.0)


def ch_wall():
    """3 m of churchyard wall: rubble with a half-round coping, moss on top"""
    M = F.Lazy()
    R = random.Random(8)
    P = [box(M, 'ashlar', (3.0, .50, .95), (0, 0, .475), .01, 1, uv=2.6), box(M, 'weathered', (3.0, .62, .10), (0, 0, .12), .03, 1)]
    for i in range(5):
        o = C.lathe('cope', [(.31, -.297), (.31, .297)], segs=20, mat=M['weathered'], smooth=True)
        P.append(at(o, ((i - 2) * .6, 0, .95), Matrix.Diagonal((1, 1, .62, 1)) @ RY(90)))
    for i in range(70):
        x, a = R.gauss((-.9, .2, 1.05)[i % 3], .16), R.uniform(-1, 1)
        P.append(at(C.lathe('moss', [(0, .012), (.016, .009), (.028, 0)], segs=6, mat=M['moss'], cap=False), (x, a * .22, .95 + .19 * math.sqrt(1 - (a * .22 / .31) ** 2)), RX(-a * 38) @ Matrix.Diagonal((R.uniform(.6, 1.9), R.uniform(.6, 1.3), 1, 1))))
    return done(P, 'Churchyard wall', dir=(0.6, -1.0, 0.35), zoom=1.0)


def stone(M, w, h, t, top, seed):
    """a weathered headstone. top: round, gothic, shoulder"""
    n, pts = 14, []
    for i in range(n + 1):
        s = 1 - 2 * i / n
        if top == 'gothic':
            z = h - rise(w, 'gothic') * .7 + arch_h(s, w, 'gothic') * .7
        elif top == 'shoulder':
            z = h - .22 + (.0 if abs(s) > .72 else .22 * math.sqrt(1 - (s / .72) ** 2))
        else:
            z = h - w * .5 + arch_h(s, w, 'round')
        pts.append((s * w / 2, z))
    ring = [(-w / 2, 0), (w / 2, 0)] + pts
    o = C.loft('stone', [[(x, t / 2, z) for x, z in ring], [(x, -t / 2, z) for x, z in ring]], M['weathered'], cap_start=True, cap_end=True, smooth=False, uv=.7)
    C.bevel(o, .015, 2)
    return o


def grave(kind):
    M = F.Lazy()
    R = random.Random(len(kind) * 7 + ord(kind[0]))
    P = []
    if kind == 'cross':
        P += [box(M, 'weathered', (.80, .55, .18), (0, 0, .09), .03, 2), box(M, 'weathered', (.58, .40, .18), (0, 0, .27), .03, 2)] + [at(o, (0, 0, .22)) for o in cross(M, 0, .82, 0, 'weathered', base=False)]
    else:
        w, h = {'gothic': (.72, 1.12), 'round': (.66, .86), 'shoulder': (.84, 1.0)}[kind]
        P += [stone(M, w, h, .13, kind, 1), box(M, 'weathered', (w + .24, .36, .13), (0, 0, .065), .025, 2)]
        nm, d = {'gothic': ('BELOVED', '1871 - 1934'), 'round': ('AT REST', '1902 - 1969'), 'shoulder': ('IN GOD WE TRUST', '1888 - 1951')}[kind]
        P += [F.letters(nm, .085 if len(nm) < 9 else .062, M['dark'], (0, -.066, h * .55), depth=.002, bevel=0), F.letters(d, .055, M['dark'], (0, -.066, h * .42), depth=.002, bevel=0)] + [at(o, (0, -.075, h * .60)) for o in cross(M, 0, .16, 0, 'weathered', base=False)]
        P.append(box(M, 'weathered', (w * .66, .012, .012), (0, -.068, h * .49), 0, 1))
    for i in range(46):
        a = (.6, 2.3, 4.4)[i % 3] + R.gauss(0, .16)
        P.append(at(C.lathe('moss', [(0, .011), (.012, .008), (.022, 0)], segs=6, mat=M['moss'], cap=False), (math.cos(a) * R.uniform(.12, .4), -abs(math.sin(a)) * .14 - .02, .13), Matrix.Diagonal((R.uniform(.6, 1.6), R.uniform(.5, 1), 1, 1))))
    if kind in ('round', 'cross'):        # somebody still brings flowers
        P += lilies(M, .22, -.32, 0, 9)
    return done(P, 'Headstone, ' + kind, dir=(0.5, -1.0, 0.3), zoom=1.0)


def ch_grave_a():
    return grave('gothic')


def ch_grave_b():
    return grave('round')


def ch_grave_c():
    return grave('shoulder')


def ch_grave_d():
    return grave('cross')


def ch_board():
    """the notice board by the gate"""
    M = F.Lazy()
    P = [box(M, 'oak', (.11, .11, 2.05), (s * .78, 0, 1.02), .015, 2) for s in (-1, 1)] + [box(M, 'signgreen', (1.46, .05, 1.05), (0, 0, 1.42), .008, 1), box(M, 'oak', (1.62, .09, .07), (0, 0, .87), .012, 2), box(M, 'oak', (1.62, .09, .07), (0, 0, 1.97), .012, 2)]
    P += [roof_side(M, 'slate', (-1.02, -.24, 2.06), (1.02, -.24, 2.06), (1.02, 0, 2.30), (-1.02, 0, 2.30), step=.12), roof_side(M, 'slate', (1.02, .24, 2.06), (-1.02, .24, 2.06), (-1.02, 0, 2.30), (1.02, 0, 2.30), step=.12)] + ridge(M, 'oak', (-1.02, 0, 2.31), (1.02, 0, 2.31), .035, 2.0)
    for t, s_, z in (("ABRAHAM'S CHAPEL", .115, 1.78), ('SUNDAY SERVICE  10 AM', .070, 1.56), ('BIBLE STUDY  WEDNESDAY 7 PM', .058, 1.42), ('ALL ARE WELCOME', .085, 1.20), ('PASTOR ABRAHAM', .050, 1.03)):
        P.append(F.letters(t, s_, M['gilt'], (0, -.028, z), depth=.003, bevel=.001))
    return done(P, 'Chapel notice board', dir=(0.4, -1.0, 0.2), zoom=1.0)


def ch_bench():
    """an oak churchyard bench"""
    M = F.Lazy()
    P = [box(M, 'oak', (1.9, .085, .035), (0, -.20 + i * .10, .44), .010, 2) for i in range(5)] + [box(M, 'oak', (1.9, .05, .09), (0, .30, .92), .018, 3), box(M, 'oak', (1.9, .045, .06), (0, .27, .58), .012, 2)]
    for i in range(12):
        P.append(at(box(M, 'oak', (.055, .02, .30), (0, 0, 0), .006, 1), ((i - 5.5) * .15, .285, .75), RX(-6)))
    for s in (-1, 1):
        x = s * .95
        P += [box(M, 'oak', (.075, .075, .64), (x, -.22, .32), .012, 2), at(box(M, 'oak', (.075, .075, .98), (0, 0, 0), .012, 2), (x, .27, .49), RX(-4)), box(M, 'oak', (.095, .60, .045), (x, .02, .655), .018, 3), box(M, 'oak', (.05, .46, .07), (x, .02, .38), .01, 1), box(M, 'oak', (.045, .46, .05), (x, .02, .14), .01, 1)]
    P.append(box(M, 'brass', (.20, .006, .05), (0, .276, .925), .002, 1))
    return done(P, 'Churchyard bench', dir=(0.6, -1.0, 0.4), zoom=1.0)


BUILDERS = {k: v for k, v in globals().items() if k.startswith('ch_') and callable(v)}
if __name__ == '__main__':
    C.run(BUILDERS)
