"""Inside the Flamingo on Ocean Drive (src/decoIn.js furnishes it): Miami deco, coral velvet, terrazzo, brass and pink neon. Fronts face -Y; metres;
origin on the floor in the middle (hanging pieces: their lowest point).
    .tools/blender.sh -b -t 3 --python tools/interiors/deco_in.py -- all | fd_desk ...
"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Vector
import works_in as W
from works_in import D, C, Lz, rb, turned, pipe, at, flat, glow, RX, RY, RZ, TAU, softbox, loft, pbr, fab, ring, Z, cyl, bottle
V, PI = Vector, math.pi
D.MAKE.update({
    'cor': fab('fd_coral', (.80, .22, .17), .8), 'pnk': fab('fd_pink', (.84, .40, .43), .82), 'crm': fab('fd_cream', (.80, .73, .62), .85), 'tea': fab('fd_teal', (.03, .24, .25), .8), 'lin': fab('fd_linen', (.86, .85, .82), .92, .45),
    'lac': lambda: flat('fd_lacquer', (.88, .85, .78), .16, coat=.8), 'lacp': lambda: flat('fd_lacpink', (.84, .42, .42), .18, coat=.8), 'lact': lambda: flat('fd_lacteal', (.05, .30, .30), .18, coat=.8), 'ebo': lambda: pbr('fd_ebony', asset='Wood051', tint=(.045, .025, .018), mix=.85, rough=.22, normal=.3, size=1024),
    'wal': lambda: pbr('fd_burl', asset='Wood051', tint=(.24, .115, .05), mix=.72, rough=.24, normal=.3, size=1024),
    'neo': lambda: glow('fd_neonpink', (1., .36, .56), (1., .22, .46), 3.0), 'net': lambda: glow('fd_neonteal', (.35, 1., .92), (.16, .9, .82), 2.4), 'mlk': lambda: glow('fd_milk', (1., .93, .82), (1., .84, .64), 1.6), 'brz': lambda: flat('fd_brass', (.80, .58, .27), .2, metal=1.0), 'chr': lambda: flat('fd_chrome', (.82, .83, .85), .09, metal=1.0),
    'mrr': lambda: flat('fd_mirror', (.72, .75, .76), .05, metal=1.0), 'mrp': lambda: flat('fd_mirrorpink', (.86, .58, .55), .07, metal=1.0), 'bir': lambda: flat('fd_bird', (.93, .40, .42), .3, coat=.5), 'bil': lambda: flat('fd_bill', (.03, .03, .035), .3), 'grn2': lambda: flat('fd_leaf', (.06, .22, .10), .5),
})
R = random.Random(7)


def soft(*a):
    """a round cushion: the weave runs straight across it, not round it"""
    o = turned(*a); C.uv_box(o, .5); return o


def flutes(M, m, x0, x1, y, z0, z1, n, d=.03):
    """reeding: half-round ribs side by side, facing -Y; one skin"""
    pts = []
    for i in range(n):
        for k in range(8): a = PI * k / 8; pts.append((x0 + (x1 - x0) * (i + (1 - math.cos(a)) / 2) / n, y - d * math.sin(a)))
    pts.append((x1, y)); return loft('fl', [[(a, b, z) for a, b in pts] for z in (z0, z1)], M[m], closed=False, smooth=False)


def stadium(w, d, r=None, n=14, z=0, front=True):
    """plan of a counter: straight back, front corners rounded"""
    r = r or d * .8; P = [(-w / 2, d / 2), (-w / 2, -d / 2 + r)]
    P += [(-w / 2 + r - r * math.cos(a), -d / 2 + r - r * math.sin(a)) for a in [PI / 2 * k / n for k in range(1, n + 1)]] + [(w / 2 - r + r * math.sin(a), -d / 2 + r - r * math.cos(a)) for a in [PI / 2 * k / n for k in range(n + 1)]]
    return P + [(w / 2, d / 2)]


def slab(M, m, plan, z0, z1, off=0., b=.008, cap=True):
    """the plan pulled out by off, z0 to z1, its edges eased"""
    n = len(plan); N = []
    for i in range(n):
        a, q = V(plan[max(0, i - 1)]), V(plan[min(n - 1, i + 1)]); t = (q - a).normalized(); N.append(V((t.y, -t.x)))
    P = lambda o: [(plan[i][0] + N[i].x * o, (plan[i][1] + N[i].y * o) if 0 < i < n - 1 else plan[i][1]) for i in range(n)]
    o = loft('slab', [[(*p, z) for p in P(q)] for q, z in ((off - b, z0), (off, z0 + b), (off, z1 - b), (off - b, z1))], M[m], cap_start=cap, cap_end=cap, smooth=False); C.uv_box(o, .8); return o


def edge(M, m, plan, z, off, r=.009):
    n = len(plan); N = []
    for i in range(n):
        a, q = V(plan[max(0, i - 1)]), V(plan[min(n - 1, i + 1)]); t = (q - a).normalized(); N.append(V((t.y, -t.x)))
    return C.poly_tube('edge', [(plan[i][0] + N[i].x * off, plan[i][1] + N[i].y * off, z) for i in range(n)], r, M[m], closed=False, sides=8)


def ribs(M, m, plan, z0, z1, off=0., p=.055, d=.022):
    """reeding that follows a plan"""
    S = [0.]
    for a, b in zip(plan, plan[1:]): S.append(S[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    n = round(S[-1] / p); pts = []
    for i in range(n * 7 + 1):
        s = S[-1] * i / (n * 7); k = next(j for j in range(1, len(S)) if S[j] >= s - 1e-6); f = (s - S[k - 1]) / max(1e-6, S[k] - S[k - 1]); a, b = V(plan[k - 1]), V(plan[k]); t = (b - a).normalized(); q = a.lerp(b, f); h = off + d * abs(math.sin(PI * (i % 7) / 7)); pts.append((q.x + t.y * h, q.y - t.x * h))
    return loft('ribs', [[(*q, z) for q in pts] for z in (z0, z1)], M[m], closed=False, smooth=False)


def bird(M, x, y, z, s=1., yaw=0, head='up', m='bir'):
    """a flamingo: one leg tucked, the neck an S, the bill turned down"""
    P = [loft('body', [[(0 + .13 * r * math.cos(a), -.30 + .62 * t + 0, 1.02 + .10 * math.sin(PI * t) - .06 * t + .155 * r * math.sin(a)) for a in [TAU * i / 20 for i in range(20)]] for t, r in ((0, .05), (.06, .42), (.16, .74), (.32, .98), (.48, 1.), (.64, .86), (.8, .58), (.92, .30), (1., .06))], M[m], cap_start=True, cap_end=True)]
    for q in (-1, 1): P.append(loft('wing', [[(q * (.075 + .07 * abs(math.sin(PI * t)) ** .6 + .012 * math.cos(a)), -.20 + .60 * t + .05 * 0, 1.05 + .06 * math.sin(PI * t) - .07 * t + .12 * abs(math.sin(PI * min(1, t * 1.05))) ** .7 * math.sin(a)) for a in [TAU * i / 16 for i in range(16)]] for t in [k / 10 for k in range(11)]], M[m], cap_start=True, cap_end=True))
    N = [(0, -.26, 1.06), (0, -.40, 1.13), (0, -.47, 1.26), (0, -.42, 1.40), (0, -.31, 1.51), (0, -.27, 1.64), (0, -.33, 1.75), (0, -.44, 1.77)]
    P.append(C.tube('neck', N, .03, M[m], res=10, bevel_res=5, taper=[1.45, .8]))
    P += [C.ico('hd', .047, 3, M[m]) if hasattr(C, 'ico') else turned(M, m, [(0, -.045), (.03, -.034), (.045, 0), (.03, .034), (0, .045)], (0, -.45, 1.765), RX(90), 18), loft('bill', [[(.021 * r * math.cos(a), -.48 - .055 * t - .035 * t * (1 - t), 1.765 - .115 * t * t + .021 * r * math.sin(a)) for a in [TAU * i / 12 for i in range(12)]] for t, r in ((0, 1.3), (.35, 1.15), (.7, .8), (1, .2))], M['bil'], cap_start=True, cap_end=True)]
    if hasattr(C, 'ico'): at(P[-2], (0, -.45, 1.765))
    P += [pipe(M, m, [(.03, .02, .92), (.02, .03, .5), (.02, .02, .03)], .013), turned(M, m, [(0, -.02), (.02, -.014), (.022, 0), (.02, .014), (0, .02)], (.02, .03, .5), None, 12), pipe(M, m, [(-.03, .02, .92), (-.05, -.20, .74), (-.02, .06, .66)], .012)] + [pipe(M, m, [(.02, .02, .02), (.02 + .06 * math.sin(a), .02 - .09 * math.cos(a), .008)], .007) for a in (-.6, 0, .6)]
    T = RZ(yaw)
    for o in P: o.scale = (s, s, s); C.apply_xform(o); at(o, (x, y, z), T)
    return P


def b_desk():
    """3.6 m of reception: reeded coral lacquer round its corners, brass and neon lines, a pale stone top, bell, book, lamp, a little brass flamingo"""
    M, P = Lz(), []; pl = stadium(3.6, .86, .43)
    P += [slab(M, 'ebo', pl, 0, .1, -.05), slab(M, 'lacp', pl, .1, 1.0, -.03, cap=False), ribs(M, 'lacp', pl, .16, .92, -.028, .06, .024), slab(M, 'lac', pl, 1.03, 1.09, .05, .014), slab(M, 'lac', pl, .985, 1.03, .012, .006)]
    P += [edge(M, 'brz', pl, .13, -.012, .012), edge(M, 'brz', pl, .955, -.004, .010), edge(M, 'neo', pl, 1.008, .026, .009)]
    P += [rb(M, 'lac', (3.3, .02, .9), (0, .42, .55), .004)] + [rb(M, 'ebo', (.7, .012, .22), (x, .433, .82), .006) for x in (-1.2, 0, 1.2)]
    f = turned(M, 'brz', [(0, .0), (.30, .0), (.30, .012), (0, .012)], (0, -.462, .55), RX(90), 40); P += [f] + [rb(M, 'lac', (.014, .012, .22), (.15 * math.cos(a), -.478, .55 + .15 * math.sin(a)), .002, RY(90 - math.degrees(a))) for a in [PI * k / 8 for k in range(9)]] + [turned(M, 'lacp', [(0, 0), (.06, 0), (.06, .022), (0, .022)], (0, -.468, .55), RX(90), 28)]
    P += [turned(M, 'brz', [(0, .055), (.02, .055), (.045, .038), (.055, .01), (.058, 0), (0, 0)], (.35, -.2, 1.092), None, 28), turned(M, 'brz', [(0, .068), (.007, .068), (.007, .05)], (.35, -.2, 1.09), None, 12)]
    P += [rb(M, 'pap', (.24, .33, .018), (s * .122 - .35, -.08, 1.102), .004, RY(s * 2)) for s in (-1, 1)] + [rb(M, 'blk', (.18 * R.uniform(.5, 1), .003, .001), (s * .12 - .35, .05 - i * .026, 1.1135), 0) for s in (-1, 1) for i in range(10)] + [pipe(M, 'brz', [(-.1, -.1, 1.1), (.02, .03, 1.1)], .005)]
    P += [turned(M, 'brz', [(0, 0), (.09, 0), (.09, .012), (.05, .03), (.014, .05), (.012, .30), (0, .30)], (-1.3, .05, 1.09), None, 30), turned(M, 'mlk', [(.17, .26), (.165, .31), (.12, .38), (.05, .42), (0, .425)], (-1.3, .05, 1.09), None, 34)]
    P += bird(M, 1.32, .02, 1.09, .27, 28, m='brz'); P += [turned(M, 'ebo', [(0, 0), (.09, 0), (.09, .02), (0, .02)], (1.32, .02, 1.085), None, 28)]
    return P, 'Flamingo reception desk', {}


def b_keys():
    """behind the desk: burr walnut, fifty pigeonholes, brass keys on coral tags, letters, the name in neon under a fan of mirrors"""
    M, P = Lz(), []; w, h = 3.2, 2.0
    P += [rb(M, 'wal', (w, .03, 1.74), (0, .115, 1.24), .004), rb(M, 'ebo', (w + .08, .26, .06), (0, 0, .35), .008), rb(M, 'ebo', (w + .08, .26, .06), (0, 0, 2.12), .008), rb(M, 'wal', (w, .22, .32), (0, .01, .18), .006)] + [rb(M, 'ebo', (.05, .24, 1.8), (s * (w / 2 - .0), 0, 1.24), .006) for s in (-1, 1)]
    nx, nz = 12, 5; a = (w - .1) / nx; b = 1.70 / nz
    P += [rb(M, 'wal', (.012, .19, 1.70), (-w / 2 + .05 + a * i, .01, 1.235), 0) for i in range(1, nx)] + [rb(M, 'wal', (w - .1, .19, .012), (0, .01, .385 + b * k), 0) for k in range(1, nz)]
    for i in range(nx):
        for k in range(nz):
            x, z = -w / 2 + .05 + a * (i + .5), .385 + b * k; P.append(turned(M, 'brz', [(0, 0), (.008, 0), (.006, .02), (0, .022)], (x, -.09, z + b - .05), RX(90), 10))
            if R.random() < .72: P += [pipe(M, 'brz', [(x, -.105, z + b - .055), (x + .004, -.105, z + b - .13)], .003), turned(M, 'lacp', [(0, 0), (.02, 0), (.02, .006), (0, .006)], (x + .004, -.10, z + b - .15), RX(90), 14)]
            if R.random() < .45: P += [rb(M, 'pap', (.15, .004, .10), (x + R.uniform(-.02, .02), .02 + j * .012, z + .062), 0, RY(R.uniform(-7, 7))) for j in range(R.randint(1, 3))]
    n = 11
    for i in range(n):
        t0, t1 = PI * i / n, PI * (i + 1) / n; r0, r1 = .34, .98 if i % 2 == 0 else .90; q = [(r0 * math.cos(t0), r0 * math.sin(t0)), (r1 * math.cos(t0 + .012), r1 * math.sin(t0 + .012)), (r1 * math.cos((t0 + t1) / 2) * 1.02, r1 * math.sin((t0 + t1) / 2) * 1.02), (r1 * math.cos(t1 - .012), r1 * math.sin(t1 - .012)), (r0 * math.cos(t1), r0 * math.sin(t1))]
        P.append(loft('fan', [[(-u, y, 2.18 + v) for u, v in q] for y in (.08, .05)], M['mrp' if i % 2 else 'mrr'], cap_start=True, cap_end=True, smooth=False))
    P += [C.poly_tube('arc', [(-r * math.cos(a), .04, 2.18 + r * math.sin(a)) for a in [PI * i / 40 for i in range(41)]], .011, M[m], closed=False, sides=8) for r, m in ((1.03, 'brz'), (.33, 'brz'), (1.075, 'neo'))]
    return P, 'key rack and mail', {}


def channel(M, m, path, tops, z0, t=.17, p=.115):
    """an upholstered back in upright channels, following path (its middle line); tops(u) = height along it"""
    S = [0.]
    for a, b in zip(path, path[1:]): S.append(S[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    n = max(6, round(S[-1] / p)); m8 = n * 8; rings = []
    for i in range(m8 + 1):
        s = S[-1] * i / m8; k = next(j for j in range(1, len(S)) if S[j] >= s - 1e-6); f = (s - S[k - 1]) / max(1e-6, S[k] - S[k - 1]); a, b = V(path[k - 1]), V(path[k]); td = (b - a).normalized(); q = a.lerp(b, f); nn = V((td.y, -td.x)); g = abs(math.sin(PI * (i % 8) / 8)) ** .55 * .030 - .015; zt = tops(s / S[-1]) + g * .8; h = t / 2
        prof = [(-h, z0), (-h, zt - .07), (-h + .02, zt - .025), (-h * .3, zt), (h * .3, zt), (h - .01 + g * .5, zt - .03), (h + g, zt - .09), (h + .012 + g, z0 + (zt - z0) * .5), (h + .02 + g, z0)]
        rings.append([(q.x + nn.x * o, q.y + nn.y * o, z) for o, z in prof])
    return loft('chan', rings, M[m], cap_start=True, cap_end=True, closed=True, smooth=True, uv=.5)


def b_sofa():
    """a curved sofa, 2.9 m: fan-topped channels, a roll of seat in three, brass plinth"""
    M, P = Lz(), []; Rr = 2.4; A = .60; c = lambda r, a: (r * math.sin(a), -(Rr - .30) + r * math.cos(a))
    arc = lambda r, a0, a1, n: [c(r, a0 + (a1 - a0) * i / n) for i in range(n + 1)]
    P.append(channel(M, 'cor', [(x, y) for x, y in arc(Rr + .28 - .02, -A, A, 40)], lambda u: .74 + .22 * abs(math.sin(PI * u)) ** .8, .12, .18))
    for a0, a1 in ((-A, -A / 3), (-A / 3, A / 3), (A / 3, A)):
        g = .004; rg = []
        for r, z in ((Rr - .47, .20), (Rr - .505, .26), (Rr - .505, .37), (Rr - .47, .435), (Rr - .38, .462), (Rr - .1, .468), (Rr + .17, .45), (Rr + .17, .20)): rg.append([(*c(r, a0 + g + (a1 - a0 - 2 * g) * i / 14), z + (.0 if z < .4 else -.018 * (abs(i / 7 - 1) ** 5))) for i in range(15)])
        P.append(loft('seat', [[rg[k][i] for k in range(len(rg))] for i in range(15)], M['cor'], cap_start=True, cap_end=True, closed=True, smooth=True, uv=.5)); C.smooth_by_angle(P[-1], 50)
    for q, m, z0, z1 in ((-.42, 'ebo', 0, .09), (-.45, 'brz', .09, .105), (-.44, 'cor', .105, .2)):
        o = [c(Rr + q, -A + .02 + (2 * A - .04) * i / 24) for i in range(25)] + [c(Rr + .30, A - .02 - (2 * A - .04) * i / 24) for i in range(25)]; P.append(loft('pl', [[(*p, z) for p in o] for z in (z0, z1)], M[m], cap_start=True, cap_end=True, smooth=False))
    for q in (-1, 1): x, y = c(Rr - .15, q * (A - .07)); P.append(at(softbox('pil', (.42, .13, .40), .05, .03, M['crm' if q < 0 else 'tea'], C.pillow_deform(1.0, .05)), (x - q * .06, y + .06, .66), RZ(-q * 26) @ RX(-16)))
    return P, 'curved velvet sofa', {}


def b_chair():
    """a tub chair in channels of cream, on a swivel base of brass"""
    M, P = Lz(), []; r = .36; pth = [(r * math.sin(a), .03 + r * math.cos(a)) for a in [(-2.15 + 4.3 * i / 40) for i in range(41)]]
    P += [channel(M, 'crm', pth, lambda u: .62 + .20 * abs(math.sin(PI * u)) ** 1.2, .14, .12, .09), soft(M, 'crm', [(0, .16), (.30, .16), (.335, .22), (.34, .36), (.31, .415), (.22, .437), (0, .443)], (0, -.02, 0), None, 40), turned(M, 'brz', [(0, 0), (.27, 0), (.275, .012), (.25, .03), (.08, .05), (.07, .15), (0, .15)], (0, 0, 0), None, 40)]
    return P, 'tub chair', {}


def b_table():
    """a drum table: three brass hoops, a mirror top the colour of peach, a bowl of oranges"""
    M, P = Lz(), []
    P += [turned(M, 'ebo', [(0, 0), (.30, 0), (.30, .05), (0, .05)], (0, 0, 0), None, 44), turned(M, 'mrp', [(0, .405), (.47, .405), (.48, .412), (.48, .425), (.47, .432), (0, .432)], (0, 0, 0), None, 56), turned(M, 'brz', [(.475, .40), (.49, .40), (.49, .437), (.475, .437)], (0, 0, 0), None, 56)]
    P += [C.poly_tube('hoop', [(.34 * math.cos(a), .34 * math.sin(a), z) for a in [TAU * i / 44 for i in range(44)]], .010, M['brz'], closed=True, sides=8) for z in (.12, .22, .32)] + [pipe(M, 'brz', [(.34 * math.cos(a), .34 * math.sin(a), .03), (.34 * math.cos(a), .34 * math.sin(a), .405)], .013) for a in [TAU * i / 6 for i in range(6)]]
    P += [turned(M, 'lac', [(0, 0), (.06, 0), (.07, .012), (.15, .07), (.155, .075), (.145, .075), (.06, .02), (0, .018)], (.08, .06, .432), None, 34)] + [turned(M, 'org', [(0, -.036), (.022, -.029), (.036, 0), (.022, .029), (0, .036)], (.08 + .055 * math.cos(a) * k, .06 + .055 * math.sin(a) * k, .432 + .055 + (1 - k) * .045), None, 14) for a, k in ((0, 1), (2.1, 1), (4.2, 1), (1, 0))]
    P += [rb(M, 'pap', (.21, .28, .008), (-.2, -.1, .437), .002, RZ(14)), rb(M, 'lact', (.19, .25, .003), (-.2, -.1, .4425), .001, RZ(14))]
    return P, 'drum table', {}


def b_bar():
    """the Pink Room's bar, 4.8 m: reeded teal lacquer, stepped ends, three neon lines, brass foot rail, a black stone top with coasters and a tray"""
    M, P, w = Lz(), [], 4.8; pl = stadium(w, .8, .4)
    P += [slab(M, 'ebo', pl, 0, .14, -.07), slab(M, 'lact', pl, .14, 1.02, -.03, cap=False), ribs(M, 'lact', pl, .3, .86, -.028, .075, .03), slab(M, 'ebo', pl, 1.05, 1.11, .09, .016), slab(M, 'lac', pl, 1.0, 1.05, .02, .008)]
    P += [edge(M, 'neo', pl, z, .0 if z < .9 else .03, .010) for z in (.22, .93, 1.035)] + [edge(M, 'brz', pl, z, -.006, .011) for z in (.285, .875)] + [edge(M, 'brz', pl, .19, .17, .022)]
    P += [pipe(M, 'brz', [(x, -.42, .19), (x, -.57, .19)], .013) for x in (-1.6, -.8, 0, .8, 1.6)] + [rb(M, 'chr', (w - .5, .5, .02), (0, .12, .86), .003), rb(M, 'lac', (w - .3, .03, .86), (0, .385, .5), .003)]
    for i, x in enumerate((-1.7, -.6, .5, 1.6)): P += [turned(M, 'lacp', [(0, 0), (.048, 0), (.048, .005), (0, .005)], (x, -.28, 1.111), None, 24)]
    P += [turned(M, 'chr', [(0, 0), (.2, 0), (.21, .012), (.2, .018), (.19, .008), (0, .008)], (1.0, .05, 1.11), None, 40), turned(M, 'chr', [(0, 0), (.042, 0), (.05, .14), (.045, .16), (.03, .20), (.03, .215), (0, .22)], (1.06, .1, 1.118), None, 26)] + [turned(M, 'gls', [(0, 0), (.032, 0), (.03, .004), (.004, .008), (.004, .085), (.052, .135), (.05, .135), (.0, .088)], (.93 + .1 * i, -.03 + .03 * i, 1.118), None, 22) for i in range(2)]
    return P, 'the Pink Room bar', {}


def b_backbar():
    """behind it: a stepped, mirrored cabinet of bottles, a round peach mirror with a flamingo in neon"""
    M, P = Lz(), []
    P += [rb(M, 'lac', (4.4, .46, .9), (0, .0, .45), .01), rb(M, 'ebo', (4.46, .5, .05), (0, 0, .925), .008)] + [rb(M, 'lact', (.84, .014, .74), (-1.76 + i * .88, -.236, .47), .006) for i in range(5)] + [pipe(M, 'brz', [(-1.76 + i * .88 + .3, -.243, .7), (-1.76 + i * .88 + .3, -.275, .69), (-1.76 + i * .88 + .3, -.275, .45), (-1.76 + i * .88 + .3, -.243, .44)], .007) for i in range(5)]
    for s in (-1, 1):
        for w, x0, h in ((.62, 1.9, 1.35), (.62, 1.28, 1.85)):
            x = s * x0; P += [rb(M, 'lac', (.035, .3, h - .95), (x + q * w / 2, .08, .95 + (h - .95) / 2), .006) for q in (-1, 1)] + [rb(M, 'mrr', (w, .012, h - .95), (x, .222, .95 + (h - .95) / 2), 0), rb(M, 'lac', (w + .07, .34, .045), (x, .07, h), .01), pipe(M, 'neo', [(x - w / 2 - .03, -.106, h), (x + w / 2 + .03, -.106, h)], .009)]
            nz = 1 if h < 1.6 else 2
            for k in range(nz + 0):
                z = .95 if k == 0 else 1.38
                if k: P += [rb(M, 'gls', (w - .04, .26, .012), (x, .08, z), .002)]
                for i in range(6): P += bottle(M, 'b%d' % (1 + (i * 3 + k + int(x0)) % 4), x - .25 + i * .1, .05 + .05 * (i % 2), z + .008, .26 + .04 * ((i * 5) % 3) / 2, .034, ('brs2', 'red', 'pap')[(i + k) % 3])
    P += [turned(M, 'mrp', [(0, 0), (.82, 0), (.84, .012), (.82, .02), (0, .02)], (0, .21, 1.86), RX(90), 72), C.poly_tube('hoop', [(.87 * math.cos(a), .19, 1.86 + .87 * math.sin(a)) for a in [TAU * i / 72 for i in range(72)]], .012, M['neo'], closed=True, sides=8), C.poly_tube('hoop', [(.83 * math.cos(a), .185, 1.86 + .83 * math.sin(a)) for a in [TAU * i / 72 for i in range(72)]], .014, M['brz'], closed=True, sides=8)]
    N = lambda L, m='neo': P.append(pipe(M, m, [(x, .165, 1.30 + z) for x, z in L], .010))
    N([(.24, .55), (.10, .64), (-.10, .63), (-.21, .55), (-.24, .47), (-.12, .40), (.06, .40), (.22, .47), (.36, .44), (.24, .55)]); N([(-.21, .56), (-.31, .62), (-.33, .74), (-.24, .85), (-.15, .93), (-.17, 1.02), (-.26, 1.05), (-.33, 1.0), (-.36, .92)]); N([(.0, .40), (.02, .2), (.0, .03), (-.08, .02)], 'net'); N([(.05, .40), (.18, .26), (.03, .2)], 'net'); N([(-.5, .02), (-.3, .06), (-.1, .02), (.1, .06), (.3, .02), (.5, .06)], 'net')
    return P, 'mirrored back bar', {}


def b_stool():
    M, P = Lz(), []
    P += [turned(M, 'chr', [(0, 0), (.2, 0), (.205, .012), (.17, .03), (.04, .05), (.028, .1), (.026, .66), (0, .66)], (0, 0, 0), None, 40), soft(M, 'cor', [(0, .67), (.17, .67), (.19, .69), (.195, .745), (.17, .775), (0, .785)], (0, 0, 0), None, 40), turned(M, 'chr', [(.186, .672), (.2, .672), (.2, .70), (.186, .70)], (0, 0, 0), None, 44), C.poly_tube('ft', [(.15 * math.cos(a), .15 * math.sin(a), .24) for a in [TAU * i / 36 for i in range(36)]], .011, M['chr'], closed=True, sides=8)] + [pipe(M, 'chr', [(.02 * math.cos(a), .02 * math.sin(a), .24), (.15 * math.cos(a), .15 * math.sin(a), .24)], .008) for a in (0, TAU / 3, TAU * 2 / 3)]
    return P, 'bar stool', {}


def b_torch():
    """a torchere: an ebony stem in brass collars, a stepped bowl of light"""
    M, P = Lz(), []
    P += [turned(M, 'ebo', [(0, 0), (.17, 0), (.175, .02), (.12, .045), (.1, .05), (.095, .07), (.03, .09), (.025, .8), (.022, 1.5), (0, 1.5)], (0, 0, 0), None, 36)] + [turned(M, 'brz', [(.02, z - .012), (.036, z - .01), (.036, z + .01), (.02, z + .012)], (0, 0, 0), None, 28) for z in (.12, .6, 1.08, 1.5)]
    P += [turned(M, 'mlk', [(.03, 1.52), (.09, 1.53), (.1, 1.58), (.15, 1.59), (.16, 1.65), (.21, 1.66), (.225, 1.74), (.21, 1.735), (.14, 1.66), (0, 1.6)], (0, 0, 0), None, 48)] + [C.poly_tube('h', [(r * math.cos(a), r * math.sin(a), z) for a in [TAU * i / 44 for i in range(44)]], .006, M['brz'], closed=True, sides=7) for r, z in ((.1, 1.585), (.16, 1.655), (.226, 1.742))]
    return P, 'torchere', {}


def b_chand():
    """hangs 1.15 m: three drums of milk glass, each smaller, in brass, on three rods"""
    M, P = Lz(), []
    for r, z0, z1 in ((.62, .42, .60), (.44, .22, .42), (.26, .04, .22)): P += [turned(M, 'mlk', [(0, z0), (r - .01, z0), (r, z0 + .01), (r, z1), (r - .03, z1)], (0, 0, 0), None, 64)] + [C.poly_tube('h', [((r + .004) * math.cos(a), (r + .004) * math.sin(a), z) for a in [TAU * i / 64 for i in range(64)]], .010, M['brz'], closed=True, sides=8) for z in (z0 + .004, z1)] + [rb(M, 'brz', (.012, .012, z1 - z0), ((r + .004) * math.cos(a), (r + .004) * math.sin(a), (z0 + z1) / 2), 0, RZ(math.degrees(a))) for a in [TAU * i / 12 for i in range(12)]]
    P += [turned(M, 'brz', [(0, 0), (.03, .012), (.035, .04), (0, .04)], (0, 0, 0), None, 24), turned(M, 'brz', [(0, 1.15), (.14, 1.15), (.13, 1.11), (.05, 1.09), (0, 1.09)], (0, 0, 0), None, 36)] + [pipe(M, 'brz', [(.3 * math.cos(a), .3 * math.sin(a), .6), (.05 * math.cos(a), .05 * math.sin(a), 1.1)], .008) for a in (0, TAU / 3, TAU * 2 / 3)]
    return P, 'stepped chandelier', {}


def b_bed():
    """a queen bed under a scallop shell of coral velvet, white linen turned down, a teal throw; the head at +Y"""
    M, P = Lz(), []; n = 9; cz = .42
    for i in range(n):
        t0, t1 = PI * (i + .02) / n, PI * (i + .98) / n; rg = []
        for k in range(9):
            r = .22 + .86 * k / 8; e = 1 if k < 8 else .985; row = []
            for j in range(9): u = j / 8; t = t0 + (t1 - t0) * u; b = abs(math.sin(PI * u)) ** .6; rr = r * e + (.05 * b if k == 8 else 0); row.append((-rr * math.cos(t) * .92, 1.02 - .075 * b * (.35 + .65 * k / 8) - (0 if k < 8 else -.05), cz + rr * math.sin(t) * .98))
            rg.append(row)
        P.append(loft('sc', rg, M['cor'], closed=False, smooth=True, uv=.5))
    pl = [(-(1.13) * math.cos(a) * .92, cz + 1.13 * math.sin(a) * .98) for a in [PI * i / 48 for i in range(49)]]
    P += [loft('bk', [[(x, y, z) for x, z in [(pl[0][0], .06)] + pl + [(pl[-1][0], .06)]] for y in (1.0, 1.07)], M['cor'], cap_start=True, cap_end=True, smooth=False, uv=.5), C.poly_tube('rim', [(x, .985, z) for x, z in pl], .014, M['brz'], closed=False, sides=8)]
    P += [rb(M, 'ebo', (1.66, 2.0, .1), (0, 0, .07), .01), rb(M, 'cor', (1.7, 2.06, .2), (0, -.01, .21), .03), rb(M, 'brz', (1.71, 2.07, .012), (0, -.01, .118), .002)]
    P += [at(softbox('mat', (1.64, 2.0, .26), .07, .12, M['lin']), (0, 0, .43)), at(softbox('duv', (1.76, 1.45, .12), .055, .06, M['lin'], C.pillow_deform(.25, .0, 3., .5, 3)), (0, -.29, .555)), at(softbox('fold', (1.77, .34, .07), .03, .07, M['pnk']), (0, .36, .605)), at(softbox('thr', (1.80, .55, .05), .022, .07, M['tea']), (0, -.66, .625))]
    for s in (-1, 1): P += [at(softbox('pw', (.70, .42, .17), .07, .05, M['lin'], C.pillow_deform(1., .05, 3., .3, 4 + s)), (s * .41, .78, .68), RX(34)), at(softbox('pc', (.5, .32, .15), .06, .05, M['pnk'], C.pillow_deform(1., .05)), (s * .36, .55, .71), RX(42))]
    P.append(at(softbox('bol', (.62, .16, .16), .078, .05, M['tea']), (0, .42, .72)))
    return P, 'scallop bed', {}


def b_night():
    """a round-fronted bedside table in burr walnut, a globe lamp, a telephone"""
    M, P = Lz(), []; pl = stadium(.5, .4, .2)
    P += [slab(M, 'ebo', pl, 0, .06, -.03), slab(M, 'wal', pl, .06, .54, 0, .006), slab(M, 'ebo', pl, .54, .57, .015, .008), edge(M, 'brz', pl, .3, .003, .006), edge(M, 'brz', pl, .075, .003, .006)] + [turned(M, 'brz', [(0, 0), (.018, 0), (.02, .012), (0, .02)], (0, -.2, z), RX(90), 18) for z in (.18, .42)]
    P += [turned(M, 'brz', [(0, 0), (.065, 0), (.065, .012), (.02, .024), (.014, .09), (0, .09)], (.1, .07, .57), None, 28), turned(M, 'mlk', [(.1 * math.sin(a), .178 - .1 * math.cos(a)) for a in [.25 + (PI - .25) * i / 18 for i in range(19)]], (.1, .07, .57), None, 32)]
    P += [rb(M, 'lac', (.15, .13, .05), (-.11, -.03, .6), .02), turned(M, 'brz', [(0, 0), (.04, 0), (.04, .006), (0, .008)], (-.11, -.045, .625), RX(-14), 24), pipe(M, 'lac', [(-.21, .01, .665), (-.19, .01, .672), (-.03, .01, .672), (-.01, .01, .665)], .013)] + [turned(M, 'lac', [(0, 0), (.024, 0), (.026, .02), (0, .026)], (x, .01, .645), None, 18) for x in (-.21, -.01)] + [rb(M, 'lac', (.02, .03, .03), (x, .01, .645), .004) for x in (-.15, -.07)]
    return P, 'bedside table', {}


def b_dresser():
    """a dressing table: two drums of drawers, a low bridge, a great round mirror, a stool under it"""
    M, P = Lz(), []
    for s in (-1, 1):
        q = [(x + s * .52, y) for x, y in stadium(.44, .44, .22)]; P += [slab(M, 'ebo', q, 0, .05, -.02), slab(M, 'wal', q, .05, .70, 0, .006), slab(M, 'ebo', q, .70, .73, .015, .008)] + [edge(M, 'brz', q, z, .003, .005) for z in (.27, .48)] + [turned(M, 'brz', [(0, 0), (.018, 0), (.02, .012), (0, .02)], (s * .52, -.22, z), RX(90), 16) for z in (.16, .375, .59)]
    P += [rb(M, 'wal', (.64, .38, .05), (0, .02, .60), .008), turned(M, 'mrr', [(0, 0), (.42, 0), (.44, 0), (.445, .003), (.445, .009), (.44, .012), (.42, .012), (0, .012)], (0, .185, 1.15), RX(90), 64), C.poly_tube('h', [(.455 * math.cos(a), .18, 1.15 + .455 * math.sin(a)) for a in [TAU * i / 64 for i in range(64)]], .012, M['brz'], closed=True, sides=8), rb(M, 'wal', (.3, .05, .2), (0, .19, .70), .01)]
    P += [turned(M, 'mlk', [(0, 0), (.035, 0), (.035, .22), (.03, .235), (0, .24)], (s * .56, .1, .755), None, 24) for s in (-1, 1)] + [turned(M, 'brz', [(0, 0), (.05, 0), (.045, .025), (0, .026)], (s * .56, .1, .73), None, 24) for s in (-1, 1)]
    P += [turned(M, 'b3', [(0, 0), (.022, 0), (.03, .03), (.02, .055), (.008, .06), (.008, .075), (0, .075)], (.42, -.06, .73), None, 18), turned(M, 'lacp', [(0, 0), (.035, 0), (.035, .03), (0, .034)], (-.45, -.08, .73), None, 22), rb(M, 'brz', (.09, .16, .012), (-.6, -.04, .737), .004, RZ(12))]
    P += [soft(M, 'pnk', [(0, .30), (.18, .30), (.2, .33), (.2, .4), (.17, .435), (0, .445)], (0, -.3, 0), None, 36), turned(M, 'brz', [(0, 0), (.15, 0), (.15, .012), (.04, .03), (.03, .3), (0, .3)], (0, -.3, 0), None, 32)]
    return P, 'dressing table', {}


def b_wardrobe():
    """1.3 m, rounded shoulders, a book-matched front with half-moon handles"""
    M, P = Lz(), []; pl = stadium(1.3, .58, .2)
    P += [slab(M, 'ebo', pl, 0, .08, -.03), slab(M, 'wal', pl, .08, 1.96, 0, .01), slab(M, 'ebo', pl, 1.96, 2.0, .02, .012), slab(M, 'wal', pl, 2.0, 2.06, -.06, .02)] + [edge(M, 'brz', pl, z, .003, .006) for z in (.12, 1.9)] + [rb(M, 'ebo', (.006, .006, 1.76), (0, -.291, 1.01), 0)]
    for s in (-1, 1): P += [loft('hm', [[(s * (.012 + r * math.cos(a)), y, 1.05 + r * math.sin(a)) for r, a in [(.16, -PI / 2 + PI * i / 20) for i in range(21)]] for y in (-.29, -.302)], M['brz'], cap_start=True, cap_end=True, smooth=False)]
    return P, 'burr walnut wardrobe', {}


def b_bird():
    """two flamingos in a round planter of reeds: the lobby's own"""
    M, P = Lz(), []
    P += [turned(M, 'lac', [(0, 0), (.80, 0), (.82, .03), (.82, .34), (.85, .36), (.85, .40), (.77, .40), (.77, .33), (0, .33)], (0, 0, 0), None, 64), turned(M, 'mrr', [(0, .335), (.77, .335)], (0, 0, 0), None, 48), C.poly_tube('n', [(.835 * math.cos(a), .835 * math.sin(a), .345) for a in [TAU * i / 64 for i in range(64)]], .009, M['neo'], closed=True, sides=8)]
    P += bird(M, -.22, .1, .33, 1.0, -28) + bird(M, .30, -.12, .33, .82, 62)
    for i in range(46):
        a, r = R.uniform(0, TAU), R.uniform(.45, .72); x, y = r * math.cos(a), r * math.sin(a); h = R.uniform(.35, .85); b = R.uniform(-.16, .16); c = R.uniform(-.16, .16)
        if y < -.3 and h > .5: h *= .6
        P.append(loft('rd', [[(x + b * t * t - .009 * (1 - t), y + c * t * t, .33 + h * t), (x + b * t * t + .009 * (1 - t) + .0006, y + c * t * t + .004, .33 + h * t)] for t in (0, .3, .6, .85, 1)], M['grn2'], closed=False, smooth=True)); C.solidify(P[-1], .003)
    return P, 'the lobby flamingos', {}


def b_rug():
    """a round rug, 3.4 m: a sunburst in coral, cream and teal"""
    M, P = Lz(), []; n = 24
    P.append(soft(M, 'tea', [(1.60, 0), (1.70, 0), (1.70, .012), (1.60, .012)], (0, 0, 0), None, 96)); P.append(soft(M, 'crm', [(1.48, 0), (1.60, 0), (1.60, .012), (1.48, .012)], (0, 0, 0), None, 96))
    for i in range(n): P.append(loft('w', [[(r * math.cos(TAU * (i + u) / n), r * math.sin(TAU * (i + u) / n), .012) for u in (0, .25, .5, .75, 1)] for r in (.5, 1.48)], M['cor' if i % 2 else 'pnk'], closed=False, smooth=False, uv=.5))
    P += [soft(M, 'tea', [(.42, .012), (.5, .012)], (0, 0, 0), None, 72), soft(M, 'crm', [(0, .012), (.42, .012)], (0, 0, 0), None, 72)]
    return P, 'sunburst rug', {}


def b_fan():
    """a wall mirror: a rising sun of peach glass in brass, 1.1 m"""
    M, P = Lz(), []; n = 9
    for i in range(n):
        a0, a1 = PI * i / n + .008, PI * (i + 1) / n - .008; r = .55 if i % 2 == 0 else .49; P.append(loft('f', [[(-u, y, v) for u, v in ((.17 * math.cos(a0), .17 * math.sin(a0)), (r * math.cos(a0), r * math.sin(a0)), (r * math.cos((a0 + a1) / 2) * 1.015, r * math.sin((a0 + a1) / 2) * 1.015), (r * math.cos(a1), r * math.sin(a1)), (.17 * math.cos(a1), .17 * math.sin(a1)))] for y in (.015, -.005)], M['mrp' if i % 2 else 'mrr'], cap_start=True, cap_end=True, smooth=False))
    P += [loft('c', [[(.16 * math.cos(a), y, .16 * math.sin(a)) for a in [PI * i / 24 for i in range(25)]] for y in (.015, -.015)], M['brz'], cap_start=True, cap_end=True, smooth=False), rb(M, 'brz', (1.14, .03, .02), (0, 0, -.01), .004), C.poly_tube('a', [(.575 * math.cos(a), 0, .575 * math.sin(a)) for a in [PI * i / 40 for i in range(41)]], .008, M['brz'], closed=False, sides=8)]
    return P, 'sunrise mirror', {}


BUILDERS = {'fd_' + n[2:]: f for n, f in list(globals().items()) if n.startswith('b_') and callable(f) and f.__module__ == __name__}
if __name__ == '__main__':
    C.run(BUILDERS)
