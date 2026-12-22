"""Empire General Hospital's furniture (src/hospital.js puts it in the building). Fronts face -Y; metres; real construction, no stand-in blocks.
    .tools/blender.sh -b -t 2 --python tools/interiors/hospital.py -- all | hs_bed hs_ct …
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import police as D
from police import C, F, Lz, sheet, monitor, keyboard, phone, box, turned, pipe, letters, at, flat, glow, RX, RY, RZ, TAU, softbox, lathe, tube, loft, pbr

D.MAKE.update({
    'shell': lambda: pbr('hs_shell', asset='Metal032', tint=(0.84, 0.86, 0.87), mix=0.96, rough=0.36, metal=0.0, normal=0.12, size=512),
    'teal': lambda: pbr('hs_teal', asset='Metal032', tint=(0.07, 0.36, 0.40), mix=0.95, rough=0.4, metal=0.0, normal=0.12, size=512),
    'vinyl': lambda: flat('hs_vinyl', (0.035, 0.17, 0.21), 0.42, coat=0.15),
    'signgreen': lambda: flat('hs_signgreen', (0.02, 0.22, 0.13), 0.35, coat=0.3),
    'linen': lambda: pbr('hs_linen', asset='Fabric026', tint=(1.0, 1.0, 1.0), mix=0.985, rough=0.9, normal=0.6, size=512),
    'blanket': lambda: pbr('hs_blanket', asset='Fabric026', tint=(0.42, 0.62, 0.70), mix=0.9, rough=0.95, normal=0.8, size=512),
    'curtain': lambda: pbr('hs_curtain', asset='Fabric026', tint=(0.52, 0.70, 0.70), mix=0.9, rough=0.92, normal=0.5, size=512),
    'maple': lambda: pbr('hs_maple', asset='Wood049', tint=(0.74, 0.55, 0.35), mix=0.7, rough=0.42, normal=0.35, size=512),
    'counter': lambda: pbr('hs_solid', asset='Marble012', tint=(0.86, 0.85, 0.82), mix=0.85, rough=0.25, normal=0.1, size=512),
    'pink': lambda: flat('hs_pink', (0.93, 0.62, 0.68), 0.8),
    'baby': lambda: flat('hs_babyblue', (0.55, 0.74, 0.90), 0.8),
    'green2': lambda: pbr('hs_drape', asset='Fabric026', tint=(0.08, 0.36, 0.33), mix=0.92, rough=0.95, normal=0.7, size=512),
    'bright': lambda: glow('hs_bright', (1, 1, 1), (1.0, 0.98, 0.94), 2.6),
    'cyan': lambda: glow('hs_trace', (0.2, 0.9, 1.0), (0.2, 0.9, 1.0), 1.8),
    'heat': lambda: glow('hs_heat', (1, 0.45, 0.2), (1, 0.35, 0.12), 1.6),
})
R0 = random.Random


def soft(M, m, size, loc, r=0.02, step=0.04, rot=None):
    o = softbox('sb', size, radius=r, step=step, mat=M[m])
    return at(o, loc, rot)


def castor(M, x, y, r=0.05, rz=0):
    """a swivel castor: fork, tyre with a hub, the brake pedal"""
    c, s = math.cos(math.radians(rz)), math.sin(math.radians(rz))
    P = [at(turned(M, 'rubber', [(0, -0.013), (r * 0.8, -0.013), (r, -0.007), (r, 0.007), (r * 0.8, 0.013), (0, 0.013)], (0, 0, 0), RX(90), 22), (x, y, r), RZ(rz)),
         at(turned(M, 'steel', [(0, -0.0145), (r * 0.42, -0.0145), (r * 0.42, 0.0145), (0, 0.0145)], (0, 0, 0), RX(90), 16), (x, y, r), RZ(rz))]
    for q in (-1, 1):
        P.append(at(C.rbox('fk', (0.022, 0.004, r * 1.35), (0.004, q * 0.02, r * 0.62), M['steel'], bev=0.0015, segs=1), (x, y, r), RZ(rz)))
    P.append(turned(M, 'steel', [(0, 0), (0.022, 0), (0.022, 0.01), (0.012, 0.014), (0.012, 0.03), (0, 0.03)], (x, y, r * 2.25), segs=16))
    return P


def rail(M, m, x0, x1, y, z0, z1, n=5, r=0.012):
    """a bed side rail: a bent loop with uprights"""
    e = 0.07
    P = [tube('rl', [(x0, y, z0), (x0, y, z1 - e), (x0 + e * 0.3, y, z1 - e * 0.3), (x0 + e, y, z1), (x1 - e, y, z1), (x1 - e * 0.3, y, z1 - e * 0.3), (x1, y, z1 - e), (x1, y, z0)], radius=r, mat=M[m], res=5, bevel_res=3)]
    P.append(pipe(M, m, [(x0, y, z0 + 0.02), (x1, y, z0 + 0.02)], r * 0.9))
    for k in range(1, n):
        x = x0 + (x1 - x0) * k / n
        P.append(pipe(M, m, [(x, y, z0), (x, y, z1 - 0.004)], r * 0.55))
    return P


def pillow(M, loc, w=0.6, d=0.4, h=0.13, m='linen', rot=None):
    rings = []
    for k in range(13):
        a = -math.pi / 2 + math.pi * k / 12
        t, z = max(0.02, math.cos(a)) ** 0.45, math.sin(a)
        ring = []
        for i in range(40):
            b = TAU * i / 40
            cx, cy = math.copysign(abs(math.cos(b)) ** 0.42, math.cos(b)), math.copysign(abs(math.sin(b)) ** 0.42, math.sin(b))
            edge = max(abs(cx), abs(cy))
            ring.append((cx * w / 2 * t, cy * d / 2 * t, h / 2 * z * (1.0 - 0.25 * edge ** 3) + 0.006 * math.sin(5 * b + k)))
        rings.append(ring)
    return at(loft('pil', rings, M[m], cap_start=True, cap_end=True, closed=True), loc, rot)


def mattress(M, y0, y1, w, z, t, back=0, m='linen', knee=0):
    """a bed top (head at +y): foot, seat and a raised back, its corners rolled"""
    n = 28
    rings = []
    hinge = y0 + (y1 - y0) * 0.58
    for i in range(n + 1):
        y = y0 + (y1 - y0) * i / n
        zz, yy = z, y
        if y > hinge and back:
            d = y - hinge
            zz, yy = z + d * math.sin(math.radians(back)), hinge + d * math.cos(math.radians(back))
        e = min(i, n - i)
        k = 1 if e > 1 else (0.93 if e == 1 else 0.78)
        ring = []
        for j in range(36):
            a = TAU * j / 36
            cx, cz = math.copysign(abs(math.cos(a)) ** 0.3, math.cos(a)), math.copysign(abs(math.sin(a)) ** 0.3, math.sin(a))
            ring.append((cx * w / 2 * (1 if e else 0.97), yy, zz + t / 2 + cz * t / 2 * k))
        rings.append(ring)
    return loft('mat', rings, M[m], cap_start=True, cap_end=True, closed=True)


def cover(M, y0, y1, w, z, m, seed=1, drop=0.16):
    """a blanket lying over the bed with a turned-down edge and soft folds"""
    r = R0(seed)
    ph = [r.random() * 6 for _ in range(4)]
    n, rows = 34, 26
    rings = []
    for i in range(rows + 1):
        y = y0 + (y1 - y0) * i / rows
        ring = []
        for j in range(n + 1):
            u = -1 + 2 * j / n
            s = u * (w / 2 + drop)
            over = abs(s) - w / 2 * 0.97
            if over > 0:
                x, zz = math.copysign(w / 2 * 0.97 + 0.02 + 0.012 * math.sin(y * 14 + ph[0]), s), z - over
            else:
                x, zz = s, z + 0.008 * math.sin(s * 9 + ph[1] + y * 3) * math.sin(y * 7 + ph[2]) + 0.05 * math.exp(-((s - 0.13) / 0.13) ** 2) + 0.05 * math.exp(-((s + 0.13) / 0.13) ** 2) * (1 if True else 0)
            ring.append((x, y, zz + 0.012))
        rings.append(ring)
    o = loft('cov', rings, M[m], closed=False)
    C.solidify(o, 0.012, 0)
    P = [o]
    t = tube('turn', [(-w / 2 - 0.01, y1, z - 0.1), (-w / 2 * 0.98, y1, z + 0.01), (-0.13, y1, z + 0.075), (0.13, y1, z + 0.075), (w / 2 * 0.98, y1, z + 0.01), (w / 2 + 0.01, y1, z - 0.1)], radius=0.022, mat=M['linen'], res=6, bevel_res=3)
    return P + [t]


# ---------------------------------------------------------------- the pieces
def b_bed(birth=False):
    M, P = Lz(), []
    L, w, h = 2.1, 0.9, 0.52
    for sx in (-1, 1):                                  # base frame, column lifts, castors
        P.append(box(M, 'shell', (0.05, 1.7, 0.07), (sx * 0.34, 0, 0.17), 0.012, 2))
        for sy in (-1, 1):
            P += castor(M, sx * 0.34, sy * 0.82, 0.062, 20 * sx * sy)
    P.append(soft(M, 'shell', (0.62, 1.25, 0.1), (0, 0, 0.2), 0.03))
    for sy in (-1, 1):
        P.append(box(M, 'shell', (0.74, 0.06, 0.06), (0, sy * 0.72, 0.17), 0.012, 2))
        for k, r in enumerate((0.085, 0.07, 0.056)):
            P.append(turned(M, 'steel', [(0, 0), (r, 0), (r, 0.09), (0, 0.09)], (0, sy * 0.42, 0.22 + k * 0.08), segs=28))
    P.append(box(M, 'shell', (0.86, 1.95, 0.035), (0, 0, h - 0.04), 0.012, 2))
    back = 34 if not birth else 48
    P.append(mattress(M, -1.0 if not birth else -0.45, 0.98, w - 0.04, h, 0.15, back, 'vinyl' if birth else 'linen'))
    hy = (-1.0 if not birth else -0.45)
    hinge = hy + (0.98 - hy) * 0.58
    d = 0.98 - hinge - 0.24
    P.append(pillow(M, (0, hinge + d * math.cos(math.radians(back)) - 0.1 * math.sin(math.radians(back)), h + 0.19 + d * math.sin(math.radians(back)) + 0.05), 0.62, 0.4, 0.14, rot=RX(back)))
    P.append(box(M, 'shell', (0.8, 0.03, 0.5), (0, hinge + 0.62 * math.cos(math.radians(back)) + 0.2, h + 0.18), 0.01, 2, ) if False else soft(M, 'shell', (0.8, 0.6, 0.03), (0, hinge + 0.33, h + 0.12), 0.012, 0.06, RX(back)))
    if birth:
        P.append(soft(M, 'vinyl', (0.8, 0.5, 0.14), (0, -0.74, h + 0.02), 0.04))
        for s in (-1, 1):
            P.append(tube('leg', [(s * 0.4, -0.5, h), (s * 0.52, -0.62, h + 0.1), (s * 0.52, -0.72, h + 0.36)], radius=0.018, mat=M['steel'], res=8, bevel_res=4))
            rg = [[(s * 0.52 + 0.075 * math.cos(math.pi * (1 + j / 14)) , -0.95 + 0.46 * i / 8, h + 0.42 + 0.03 * math.sin(i * 0.4) + 0.07 * math.sin(math.pi * (1 + j / 14))) for j in range(15)] for i in range(9)]
            o = loft('cuff', rg, M['vinyl'], closed=False)
            C.solidify(o, 0.022, 0)
            P.append(o)
    else:
        P += cover(M, -0.96, hinge - 0.02, w, h + 0.15, 'blanket', 3)
    for s in (-1, 1):
        P += rail(M, 'shell', *(0, 0, 0, 0, 0), n=1) if False else []
        a = -0.42 if not birth else 0.02
        o = rail(M, 'shell', a, 0.32, 0, 0.0, 0.34, 5, 0.013)
        P += [at(q, (s * (w / 2 + 0.03), 0, h + 0.02), RZ(90)) for q in o]
        P.append(box(M, 'teal', (0.02, 0.2, 0.09), (s * (w / 2 + 0.045), 0.2, h + 0.25), 0.008, 2))
        for k in range(4):
            P.append(turned(M, 'white' if k % 2 else 'led', [(0, 0), (0.011, 0), (0.01, 0.004), (0, 0.005)], (s * (w / 2 + 0.055), 0.135 + k * 0.043, h + 0.25), RY(90 * s), 12))
    for y, hh, m in ((1.08, 0.62, 1), (-1.06, 0.36, 0)):    # head and foot boards: moulded, with grab slots
        if birth and not m:
            continue
        rg = []
        for z in range(13):
            t = z / 12
            half = 0.44 - 0.05 * t ** 4
            rg.append([(half * math.copysign(abs(math.cos(TAU * j / 40)) ** 0.35, math.cos(TAU * j / 40)), y + 0.022 * math.copysign(abs(math.sin(TAU * j / 40)) ** 0.6, math.sin(TAU * j / 40)) + 0.02 * t * t * (1 if m else -1), h - 0.05 + hh * t) for j in range(40)])
        P.append(loft('bd', rg, M['shell'], cap_start=True, cap_end=True, closed=True))
        P.append(soft(M, 'maple', (0.6, 0.012, hh * 0.52), (0, y - 0.03 if m else y - 0.036, h + hh * 0.42), 0.005, 0.05))
        for s in (-1, 1):
            P.append(tube('gr', [(s * 0.26, y, h + hh - 0.06), (s * 0.26, y, h + hh + 0.0), (s * 0.12, y, h + hh + 0.0), (s * 0.12, y, h + hh - 0.06)], radius=0.014, mat=M['shell'], res=5, bevel_res=3))
    if not birth:
        P.append(soft(M, 'teal', (0.24, 0.05, 0.16), (0, -1.12, h + 0.02), 0.014, 0.03))      # chart holder
        P.append(C.rbox('ch', (0.2, 0.004, 0.2), (0, -1.115, h + 0.15), M['paper'], bev=0.001, segs=1))
    return P, 'birthing bed' if birth else 'hospital bed', {'origin': (0, 0, 0)}


def b_gurney():
    M, P = Lz(), []
    for sx in (-1, 1):
        for sy in (-1, 1):
            P += castor(M, sx * 0.26, sy * 0.78, 0.075, 15 * sx)
            P.append(tube('sc', [(sx * 0.24, sy * 0.78, 0.2), (sx * 0.24, -sy * 0.1, 0.5), (sx * 0.24, -sy * 0.7, 0.72)], radius=0.016, mat=M['steel'], res=4, bevel_res=3, smooth_path=False) if False else pipe(M, 'steel', [(sx * (0.23 + 0.012 * sy), sy * 0.78, 0.19), (sx * (0.23 + 0.012 * sy), -sy * 0.72, 0.73)], 0.015))
        P.append(pipe(M, 'yellow', [(sx * 0.3, -0.98, 0.76), (sx * 0.3, 0.98, 0.76)], 0.019))
        P.append(pipe(M, 'yellow', [(sx * 0.26, -0.82, 0.2), (sx * 0.26, 0.82, 0.2)], 0.017))
        o = rail(M, 'steel', -0.5, 0.25, 0, 0, 0.2, 6, 0.009)
        P += [at(q, (sx * 0.325, 0, 0.77), RZ(90)) for q in o]
    for y in (-0.98, -0.4, 0.3, 0.98):
        P.append(pipe(M, 'yellow', [(-0.3, y, 0.76), (0.3, y, 0.76)], 0.016))
    P.append(mattress(M, -0.95, 0.95, 0.56, 0.775, 0.085, 30, 'black'))
    P.append(pillow(M, (0, 0.63, 1.12), 0.46, 0.3, 0.1, rot=RX(30)))
    for y in (-0.6, -0.15, 0.2):                        # restraint straps with buckles
        P.append(tube('st', [(-0.3, y, 0.8), (-0.27, y, 0.872), (0, y, 0.878), (0.27, y, 0.872), (0.3, y, 0.8)], radius=0.011, mat=M['red'], res=6, bevel_res=2))
        P.append(box(M, 'steel', (0.06, 0.045, 0.014), (0.05, y, 0.886), 0.004, 2))
    P.append(tube('push', [(-0.28, -0.98, 0.76), (-0.28, -1.1, 0.8), (-0.2, -1.14, 0.82), (0.2, -1.14, 0.82), (0.28, -1.1, 0.8), (0.28, -0.98, 0.76)], radius=0.015, mat=M['steel'], res=6, bevel_res=3))
    return P, 'ambulance stretcher', {'origin': (0, 0, 0)}


def b_exam():
    M, P = Lz(), []
    P.append(soft(M, 'maple', (0.66, 1.5, 0.6), (0, 0.05, 0.36), 0.014, 0.08))
    P.append(box(M, 'black', (0.58, 1.4, 0.08), (0, 0.05, 0.04), 0.006, 1))
    for k in range(3):                                  # drawers down the side facing the doctor
        for z in (0.22, 0.42, 0.58):
            y = -0.42 + k * 0.47
            hh = 0.17 if z < 0.5 else 0.1
            P.append(box(M, 'shell', (0.014, 0.44, hh), (-0.335, y, z), 0.005, 2))
            P.append(tube('hd', [(-0.34, y - 0.07, z), (-0.362, y - 0.06, z), (-0.362, y + 0.06, z), (-0.34, y + 0.07, z)], radius=0.005, mat=M['steel'], res=5, bevel_res=2))
    P.append(mattress(M, -0.92, 0.92, 0.7, 0.67, 0.1, 28, 'vinyl'))
    rg = []                                             # the paper: down the middle, over the back, off the foot
    for i in range(30):
        t = i / 29
        if t < 0.06:
            y, z = -0.935, 0.72 + t / 0.06 * 0.05
        elif t < 0.6:
            y, z = -0.92 + (t - 0.06) / 0.54 * 1.06, 0.776
        else:
            q = (t - 0.6) / 0.4 * 0.74
            y, z = 0.14 + q * math.cos(math.radians(28)), 0.778 + q * math.sin(math.radians(28)) + 0.004
        rg.append([(-0.27 + 0.54 * j / 10, y, z + 0.0025 * math.sin(j * 2.1 + i * 1.7)) for j in range(11)])
    o = loft('pap', rg, M['paper'], closed=False)
    C.solidify(o, 0.0016, 0)
    P.append(o)
    P.append(at(turned(M, 'paper', [(0.018, -0.27), (0.06, -0.27), (0.06, 0.27), (0.018, 0.27)], (0, 0, 0), RY(90), 28), (0, 0.9, 1.08)))
    P.append(pipe(M, 'steel', [(-0.32, 0.9, 1.08), (0.32, 0.9, 1.08)], 0.009))
    P.append(soft(M, 'black', (0.46, 0.26, 0.035), (0, -0.92, 0.2), 0.01, 0.04))                 # pull-out step
    for k in range(8):
        P.append(box(M, 'rubber', (0.42, 0.01, 0.004), (0, -1.01 + k * 0.027, 0.219), 0.001, 1))
    return P, 'examination table', {'origin': (0, 0, 0)}


def screenbox(M, x, y, z, w, h, rows, tilt=0, rz=0):
    """a patient monitor: rounded case, the traces drawn as real lines, a row of keys"""
    P = [softbox('mc', (w, 0.1, h), radius=0.018, step=0.03, mat=M['shell']), C.rbox('ms', (w - 0.05, 0.004, h - 0.085), (0, -0.0515, 0.018), M['black'], bev=0.002, segs=1)]
    cols = ['led', 'cyan', 'amber', 'lit']
    for r in range(rows):
        zz = 0.018 + (h - 0.12) * (0.5 - (r + 0.5) / rows)
        amp = (h - 0.12) / rows * 0.4
        pts = []
        for k in range(61):
            t = k / 60 * 4 % 1
            if r == 0:
                v = 0.12 * math.exp(-((t - .25) / .04) ** 2) - 0.2 * math.exp(-((t - .4) / .012) ** 2) + math.exp(-((t - .44) / .014) ** 2) - 0.35 * math.exp(-((t - .48) / .014) ** 2) + 0.25 * math.exp(-((t - .7) / .05) ** 2)
            elif r == 1:
                v = math.sin(math.pi * min(1, t * 1.7)) ** 1.4 * (1 if t < 0.59 else 0) + 0.15 * math.exp(-((t - .62) / .06) ** 2)
            else:
                v = 0.8 * math.sin(t * math.pi) ** 2
            pts.append((-w / 2 + 0.04 + (w * 0.62) * k / 60, -0.0545, zz - amp * 0.4 + v * amp))
        P.append(tube('tr', pts, radius=0.0011, mat=M[cols[r % 4]], res=1, bevel_res=1, smooth_path=False))
        o = letters(['72', '98', '118/76', '16'][r % 4], amp * (1.5 if r != 2 else 1.0), M[cols[r % 4]], (w * 0.315, -0.055, zz), depth=0.0008, bevel=0.0002)
        P.append(o)
    for k in range(6):
        P.append(soft(M, 'teal' if k else 'red', (0.026, 0.006, 0.012), (-w / 2 + 0.05 + k * 0.036, -0.052, -h / 2 + 0.022), 0.002, 0.01))
    P.append(at(softbox('al', (0.07, 0.03, 0.016), radius=0.006, step=0.012, mat=M['amber']), (0, 0, h / 2 + 0.006)))
    return [at(p, (x, y, z), RZ(rz) @ RX(tilt)) for p in P]


def rollstand(M, h, r=0.27, n=5, m='steel'):
    P = []
    for k in range(n):
        a = TAU * k / n + 0.3
        P.append(tube('ft', [(0.02 * math.cos(a), 0.02 * math.sin(a), 0.13), (r * 0.6 * math.cos(a), r * 0.6 * math.sin(a), 0.115), (r * math.cos(a), r * math.sin(a), 0.085)], radius=0.012, mat=M[m], res=5, bevel_res=3))
        P += castor(M, r * math.cos(a), r * math.sin(a), 0.033, math.degrees(a))
    P.append(turned(M, m, [(0, 0.1), (0.045, 0.1), (0.045, 0.14), (0.022, 0.17), (0.014, 0.19), (0.014, h), (0, h)], (0, 0, 0), segs=24))
    return P


def b_iv():
    M, P = Lz(), rollstand(Lz(), 0.2)
    P = rollstand(M, 1.98)
    P.append(turned(M, 'black', [(0.014, 1.2), (0.026, 1.205), (0.03, 1.23), (0.026, 1.255), (0.014, 1.26)], (0, 0, 0), segs=20))
    for a in (0, 90):
        P.append(tube('hk', [((-0.15) * math.cos(math.radians(a)), -0.15 * math.sin(math.radians(a)), 2.04), (-0.14 * math.cos(math.radians(a)), -0.14 * math.sin(math.radians(a)), 2.0), (0, 0, 1.98), (0.14 * math.cos(math.radians(a)), 0.14 * math.sin(math.radians(a)), 2.0), (0.15 * math.cos(math.radians(a)), 0.15 * math.sin(math.radians(a)), 2.04)], radius=0.005, mat=M['steel'], res=6, bevel_res=3))
    for s, m in ((-1, 'glass'), (1, 'glass')):          # two bags, the fluid level, ports, the lines down through the pump
        rg = []
        for k in range(12):
            t = k / 11
            hw = 0.058 * (1 - 0.35 * max(0, t - 0.8) / 0.2) * (1 - 0.3 * max(0, 0.15 - t) / 0.15)
            th = 0.02 * math.sin(math.pi * min(1, max(0.06, 1 - t) * 1.25)) + 0.003
            rg.append([(s * 0.145 + hw * math.copysign(abs(math.cos(TAU * j / 28)) ** 0.7, math.cos(TAU * j / 28)), th * math.sin(TAU * j / 28), 1.72 + 0.25 * t) for j in range(28)])
        P.append(loft('bag', rg, M['glass'], cap_start=True, cap_end=True, closed=True))
        P.append(loft('fl', [[(x * 0.94 + s * 0.145 * 0.06, y * 0.9, z) for x, y, z in q] for q in rg[:8]], M['baby' if s < 0 else 'amber'] if False else M['glass'], cap_start=True, cap_end=True, closed=True))
        P.append(at(sheet(M, 'white', 0.07, 0.09, (0, 0, 0)), (s * 0.145, -0.0215, 1.83), RX(90)))
        for k in range(4):
            P.append(C.rbox('tx', (0.05 - 0.01 * (k % 2), 0.0008, 0.004), (s * 0.145, -0.0225, 1.86 - k * 0.016), M['blue'], bev=0.0002, segs=1))
        P.append(tube('ln', [(s * 0.145, 0, 1.72), (s * 0.145, -0.01, 1.6), (s * 0.12, -0.03, 1.45), (s * 0.06, -0.06, 1.36)], radius=0.0025, mat=M['glass'], res=6, bevel_res=2))
        P.append(turned(M, 'glass', [(0, 0), (0.009, 0), (0.01, 0.05), (0, 0.055)], (s * 0.145, 0, 1.62), segs=14))
    P += [at(q, (0, 0, 0)) for q in screenbox(M, 0, -0.08, 1.3, 0.2, 0.16, 2)]
    P.append(tube('out', [(0, -0.1, 1.21), (0.02, -0.14, 1.0), (0.1, -0.2, 0.8), (0.14, -0.12, 0.95), (0.08, -0.06, 1.16)], radius=0.0025, mat=M['glass'], res=8, bevel_res=2))
    return P, 'IV stand with a pump', {'origin': (0, 0, 0)}


def b_vitals():
    M = Lz()
    P = rollstand(M, 1.12)
    P += screenbox(M, 0, -0.03, 1.27, 0.36, 0.28, 4, -8)
    P.append(at(tube('bk', [(0.13 * math.cos(TAU * k / 28) * (1), -0.12 + 0.0, 0.1 * math.sin(TAU * k / 28)) for k in range(28)], radius=0.006, mat=M['steel'], closed=True, res=1, bevel_res=2), (0, 0.12, 0.74), RX(90)))
    for z in (0.7, 0.74, 0.78):
        P.append(tube('bw', [(0.15 * math.cos(TAU * k / 32), -0.09 + 0.1 * math.sin(TAU * k / 32), z) for k in range(32)], radius=0.003, mat=M['steel'], closed=True, res=1, bevel_res=1))
    for k in range(16):
        a = TAU * k / 16
        P.append(pipe(M, 'steel', [(0.15 * math.cos(a), -0.09 + 0.1 * math.sin(a), 0.7), (0.15 * math.cos(a), -0.09 + 0.1 * math.sin(a), 0.78)], 0.002))
    P.append(at(softbox('cf', (0.18, 0.08, 0.1), radius=0.03, step=0.02, mat=M['navy']), (0, -0.09, 0.77)))
    P.append(tube('cb', [(0.1, 0.0, 1.16), (0.2, -0.03, 1.0), (0.22, -0.06, 0.8), (0.12, -0.12, 0.7), (0.05, -0.12, 0.76)], radius=0.005, mat=M['black'], res=8, bevel_res=3))
    P.append(tube('cb', [(-0.1, 0.0, 1.16), (-0.19, -0.03, 1.02), (-0.2, -0.1, 0.86), (-0.17, -0.1, 0.95)], radius=0.0035, mat=M['teal'], res=8, bevel_res=2))
    return P, 'vitals monitor on a stand', {'origin': (0, 0, 0)}


def b_headwall():
    """the panel over a bed: gases, sockets, a reading light, the call button; hangs with its foot at z 0 (stand it 1.05 up)"""
    M, P = Lz(), []
    w = 1.7
    P.append(soft(M, 'maple', (w, 0.05, 0.62), (0, -0.025, 0.31), 0.01, 0.08))
    P.append(soft(M, 'shell', (w - 0.1, 0.05, 0.16), (0, -0.065, 0.2), 0.014, 0.05))
    for k, (m, t) in enumerate((('white', 'O2'), ('yellow', 'AIR'), ('white', 'VAC'), ('white', 'VAC'))):
        x = -0.66 + k * 0.17
        P.append(turned(M, m, [(0, 0), (0.042, 0), (0.042, 0.012), (0.026, 0.018), (0.024, 0.03), (0.012, 0.031), (0.011, 0.02), (0, 0.02)], (x, -0.09, 0.2), RX(90), 28))
        P.append(letters(t, 0.022, M['black'], (x, -0.0915, 0.262), depth=0.0008, bevel=0.0002))
    P.append(turned(M, 'glass', [(0, 0), (0.024, 0), (0.026, 0.02), (0.02, 0.17), (0, 0.18)], (-0.66, -0.15, 0.22), segs=20))      # flow meter + its tube
    P.append(tube('tb', [(-0.66, -0.15, 0.22), (-0.66, -0.17, 0.05), (-0.5, -0.18, -0.12), (-0.38, -0.16, 0.0), (-0.42, -0.1, 0.13)], radius=0.005, mat=M['glass'], res=8, bevel_res=2))
    for k in range(4):
        x = 0.1 + k * 0.13
        P.append(soft(M, 'red' if k < 2 else 'white', (0.075, 0.008, 0.115), (x, -0.092, 0.2), 0.003, 0.03))
        for z in (-0.024, 0.024):
            for dx in (-0.008, 0.008):
                P.append(C.rbox('sl', (0.0025, 0.002, 0.01), (x + dx, -0.0965, 0.2 + z), M['black'], bev=0.0002, segs=1))
    P.append(soft(M, 'shell', (1.15, 0.13, 0.075), (0, -0.11, 0.56), 0.02, 0.05))
    P.append(box(M, 'bright', (1.05, 0.09, 0.006), (0, -0.115, 0.52), 0.002, 1))
    P.append(tube('cl', [(0.7, -0.09, 0.22), (0.72, -0.14, 0.05), (0.66, -0.17, -0.1), (0.58, -0.14, -0.02)], radius=0.004, mat=M['white'], res=8, bevel_res=2))
    P.append(at(softbox('bt', (0.035, 0.025, 0.09), radius=0.01, step=0.012, mat=M['white']), (0.58, -0.14, 0.0), RX(-20)))
    P.append(turned(M, 'red', [(0, 0), (0.008, 0), (0.007, 0.004), (0, 0.005)], (0.58, -0.155, 0.015), RX(75), 12))
    return P, 'bed-head panel', {'origin': (0, 0, 0)}


def b_curtain(w=2.3):
    """a bay's curtain drawn along its track: deep folds, the mesh band on top, hooks and runners"""
    M, P = Lz(), []
    H, n = 2.62, 150
    P.append(box(M, 'shell', (w + 0.1, 0.03, 0.028), (0, 0, H + 0.03), 0.006, 2))
    for s in (-1, 0, 1):
        P.append(pipe(M, 'shell', [(s * w * 0.45, 0, H + 0.04), (s * w * 0.45, 0, 3.28)], 0.008))
    def pt(k, z):
        t = k / n
        a = t * TAU * 11
        amp = 0.055 * (0.8 + 0.25 * math.sin(t * 9)) * (1.0 - 0.25 * z / H)
        return (-w / 2 + w * t + 0.02 * math.sin(2 * a) + 0.004 * math.sin(z * 4 + t * 20), amp * math.sin(a) + 0.008 * math.sin(z * 3 + t * 7), z)
    rows = [0.32 + (2.12 - 0.32) * i / 9 for i in range(10)]
    cu = loft('cu', [[pt(k, z) for k in range(n + 1)] for z in rows], M['curtain'], closed=False)
    C.solidify(cu, 0.005, 0)
    P.append(cu)
    P.append(tube('hem', [pt(k, 0.325) for k in range(0, n + 1, 2)], radius=0.005, mat=M['curtain'], res=2, bevel_res=2))
    for i in range(9):                                  # the open mesh above: fine cords, not a sheet
        z = 2.14 + i * 0.055
        P.append(tube('mh', [pt(k, z) for k in range(0, n + 1, 3)], radius=0.0016, mat=M['white'], res=1, bevel_res=0))
    for k in range(0, n + 1, 3):
        P.append(pipe(M, 'white', [pt(k, 2.12), pt(k, H)], 0.0014))
    for k in range(0, n + 1, 7):
        x, y, _ = pt(k, H)
        P.append(pipe(M, 'steel', [(x, y, H - 0.01), (x, 0, H + 0.02)], 0.002))
    return P, 'bay curtain', {'origin': (0, 0, 0)}


def b_seats(n=4):
    """linked waiting chairs on a beam: moulded plywood shells with pads, arms between, a table at one end"""
    M, P = Lz(), []
    w = 0.6
    L = n * w
    P.append(box(M, 'steel', (L, 0.06, 0.04), (0, 0.02, 0.33), 0.008, 2))
    for s in (-1, 1):
        x = s * (L / 2 - 0.35)
        P.append(tube('lg', [(x, -0.27, 0.025), (x, -0.2, 0.05), (x, 0.0, 0.2), (x, 0.02, 0.32)], radius=0.018, mat=M['steel'], res=8, bevel_res=4))
        P.append(tube('lg', [(x, 0.32, 0.025), (x, 0.24, 0.05), (x, 0.06, 0.2), (x, 0.02, 0.32)], radius=0.018, mat=M['steel'], res=8, bevel_res=4))
        for y in (-0.27, 0.32):
            P.append(turned(M, 'rubber', [(0, 0), (0.026, 0), (0.024, 0.02), (0, 0.024)], (x, y, 0), segs=18))
    prof = [(-0.26, 0.415), (-0.245, 0.435), (-0.2, 0.442), (-0.05, 0.425), (0.1, 0.41), (0.17, 0.42), (0.205, 0.46), (0.23, 0.56), (0.26, 0.7), (0.285, 0.84), (0.295, 0.875)]
    for k in range(n):
        x0 = -L / 2 + w * (k + 0.5)
        for m, off, hw, a, b, th in (('maple', 0, 0.265, 0, 11, 0.012), ('vinyl', 0.016, 0.235, 1, 10, 0.034)):
            rg = []
            for y, z in prof[a:b]:
                rg.append([(x0 + u * hw, y - (0.012 if z > 0.45 else 0) * (m == 'vinyl') + 0.02 * u * u * (z > 0.45) * -1, z + off * (z < 0.46) + 0.012 * u * u * (z < 0.46)) for u in [-1 + 2 * j / 14 for j in range(15)]])
            o = loft('sh', rg, M[m], closed=False)
            C.solidify(o, th, 0 if m == 'maple' else 1)
            P.append(o)
    for k in range(n + 1):
        x = -L / 2 + w * k
        P.append(tube('am', [(x, 0.13, 0.35), (x, 0.13, 0.6), (x, 0.09, 0.645), (x, -0.1, 0.65), (x, -0.17, 0.62), (x, -0.17, 0.36), (x, -0.05, 0.335)], radius=0.012, mat=M['steel'], res=6, bevel_res=3))
        P.append(soft(M, 'black', (0.05, 0.26, 0.022), (x, -0.02, 0.667), 0.009, 0.03))
    return P, 'linked waiting chairs', {'origin': (0, 0, 0)}


def b_reception():
    """the front desk: a long bow-fronted counter, slatted maple over a lit plinth, stone tops, a low place for a wheelchair, screens"""
    M, P = Lz(), []
    n = 72
    W = 4.6
    def fr(t, o=0.0):                                    # the bow, 0..1 along the front; o = out from it
        a = (t - 0.5) * 1.25
        Rr = W / 2 / math.sin(0.625)
        return ((Rr + o) * math.sin(a), Rr * math.cos(0.625) - (Rr + o) * math.cos(a))
    def band(z0, z1, o0, o1, m, t0=0.0, t1=1.0, r=0.006):
        rg = []
        for i in range(n + 1):
            t = t0 + (t1 - t0) * i / n
            q = [(o1 - r, z0), (o1, z0 + r), (o1, z1 - r), (o1 - r, z1), (o0 + r, z1), (o0, z1 - r), (o0, z0 + r), (o0 + r, z0)]
            rg.append([(*fr(t, o), z) for o, z in q])
        P.append(loft('bn', rg, M[m], cap_start=True, cap_end=True, closed=True, smooth=False))
    band(0, 0.1, -0.5, -0.05, 'black')
    band(0.1, 0.112, -0.09, -0.035, 'lit')
    band(0.115, 1.03, -0.09, -0.03, 'maple', 0.0, 0.74)
    band(0.115, 0.7, -0.09, -0.03, 'maple', 0.74, 1.0)
    band(1.03, 1.075, -0.36, 0.05, 'counter', -0.005, 0.745, 0.01)
    band(0.72, 0.755, -0.62, 0.05, 'counter', 0.745, 1.005, 0.01)
    band(0.7, 0.735, -0.85, -0.09, 'shell', 0.0, 0.74)
    for k in range(118):                                 # slats
        t = 0.004 + k * 0.99 / 117
        x, y = fr(t, -0.02)
        a = math.degrees((t - 0.5) * 1.25)
        z1 = 1.02 if t < 0.738 else 0.69
        P.append(at(C.rbox('sl', (0.022, 0.024, z1 - 0.125), (0, 0, (z1 + 0.125) / 2), M['maple'], bev=0.004, segs=1), (x, y, 0), RZ(a)))
    for t in (0.0, 0.74, 1.0):                           # end panels
        x, y = fr(t, -0.45 if t < 1 else -0.33)
        P.append(at(C.rbox('ep', (0.03, 0.78 if t < 1 else 0.55, 0.7), (0, 0, 0.36), M['shell'], bev=0.004), (x, y, 0), RZ(math.degrees((t - 0.5) * 1.25))))
    for t, k in ((0.2, 0), (0.52, 1)):
        x, y = fr(t, -0.58)
        a = math.degrees((t - 0.5) * 1.25)
        P += monitor(M, x, y - 0.02, 0.735, 0.5, a + 180)
        x2, y2 = fr(t, -0.74)
        P += keyboard(M, x2, y2, 0.735, a + 180)
        x3, y3 = fr(t + 0.13, -0.55)
        P += phone(M, x3, y3, 0.735, a + 180)
    x, y = fr(0.36, 0.0)
    for s, m in ((-1, 'teal'), (1, 'white')):            # leaflets in a holder, hand sanitiser, a pen on a chain
        P.append(soft(M, 'glass', (0.12, 0.06, 0.14), (x + s * 0.09, y + 0.13, 1.145), 0.006, 0.03))
        for j in range(5):
            P.append(at(C.rbox('lf', (0.1, 0.0015, 0.2), (0, 0, 0.1), M[m if j % 2 else 'paper'], bev=0.0004, segs=1), (x + s * 0.09, y + 0.115 + j * 0.006, 1.08), RX(-8)))
    x, y = fr(0.66, -0.12)
    P.append(turned(M, 'glass', [(0, 0), (0.034, 0), (0.036, 0.01), (0.036, 0.11), (0.014, 0.135), (0.014, 0.15), (0, 0.15)], (x, y, 1.075), segs=24))
    P.append(tube('pp', [(x, y, 1.225), (x, y, 1.27), (x, y - 0.045, 1.272), (x, y - 0.05, 1.262)], radius=0.005, mat=M['white'], res=5, bevel_res=2))
    # the name on the front
    for i, ch in enumerate('EMPIRE GENERAL'):
        if ch == ' ':
            continue
        t = 0.37 + (i - 6.5) * 0.0215
        x, y = fr(t, -0.004)
        P.append(at(letters(ch, 0.105, M['steel'], (0, 0, 0), depth=0.012, bevel=0.003), (x, y, 0.62), RZ(math.degrees((t - 0.5) * 1.25))))
    return P, 'hospital front desk', {'origin': (0, 0, 0)}


def b_nurse():
    """a nurses' station: straight two-tier counter with a glass screen, three screens, charts, the call panel"""
    M, P = Lz(), []
    W = 3.6
    P.append(box(M, 'black', (W - 0.06, 0.62, 0.1), (0, 0.06, 0.05), 0.006, 1))
    P.append(soft(M, 'shell', (W, 0.06, 0.96), (0, -0.33, 0.58), 0.012, 0.1))
    P.append(soft(M, 'teal', (W - 0.02, 0.012, 0.3), (0, -0.364, 0.3), 0.004, 0.08))
    P.append(soft(M, 'counter', (W + 0.06, 0.34, 0.036), (0, -0.27, 1.08), 0.012, 0.08))
    P.append(soft(M, 'maple', (W, 0.68, 0.03), (0, 0.06, 0.73), 0.01, 0.08))
    for x in (-W / 2 + 0.015, -0.6, 0.6, W / 2 - 0.015):
        P.append(box(M, 'shell', (0.03, 0.66, 0.62), (x, 0.06, 0.41), 0.005, 2))
    for x, k in ((-1.2, 0), (0, 1), (1.2, 2)):
        P += monitor(M, x, 0.0, 0.745, 0.5, 180)
        P += keyboard(M, x, 0.22, 0.745, 180)
    for j in range(3):                                   # drawers
        P.append(box(M, 'shell', (0.42, 0.02, 0.17), (-0.85 + 0.0, 0.39, 0.6 - j * 0.19), 0.006, 2))
        P.append(tube('h', [(-0.92, 0.4, 0.6 - j * 0.19), (-0.92, 0.425, 0.6 - j * 0.19), (-0.78, 0.425, 0.6 - j * 0.19), (-0.78, 0.4, 0.6 - j * 0.19)], radius=0.005, mat=M['steel'], res=4, bevel_res=2))
    for k in range(9):                                   # charts standing in a rack
        P.append(at(softbox('ct', (0.024, 0.24, 0.31), radius=0.004, step=0.04, mat=M[['teal', 'navy', 'red', 'white'][k % 4]]), (0.52 + k * 0.031, -0.25, 1.265), RY(R0(k).uniform(-4, 4))))
    P.append(tube('rk', [(0.47, -0.38, 1.1), (0.47, -0.38, 1.2), (0.83, -0.38, 1.2), (0.83, -0.38, 1.1)], radius=0.005, mat=M['steel'], res=4, bevel_res=2))
    P += phone(M, 0.62, 0.15, 0.745, 180)
    P.append(turned(M, 'white', [(0, 0), (0.036, 0), (0.04, 0.09), (0.036, 0.09), (0.033, 0.006), (0, 0.006)], (-0.5, 0.1, 0.745), segs=26))
    P.append(tube('mg', [(-0.462, 0.1, 0.77), (-0.435, 0.1, 0.78), (-0.435, 0.1, 0.81), (-0.462, 0.1, 0.82)], radius=0.005, mat=M['white'], res=6, bevel_res=2))
    P.append(letters('NURSES', 0.15, M['steel'], (-1.0, -0.372, 0.82), depth=0.008, bevel=0.002, spacing=1.2))
    return P, "nurses' station", {'origin': (0, 0, 0)}


def cabinet(M, P, w, d, z0, z1, x=0, y=0, doors=2, m='shell', drawers=0):
    P.append(soft(M, m, (w, d, z1 - z0), (x, y, (z0 + z1) / 2), 0.008, 0.08))
    for k in range(doors):
        dw = w / doors
        cx = x - w / 2 + dw * (k + 0.5)
        top = z1 - 0.02 - (0.16 if drawers else 0)
        P.append(soft(M, m, (dw - 0.008, 0.02, top - z0 - 0.02), (cx, y - d / 2 - 0.01, (top + z0) / 2 + 0.01), 0.004, 0.08))
        hx = cx + (dw / 2 - 0.05) * (1 if k % 2 == 0 else -1)
        zz = top - 0.12 if z0 < 0.7 else z0 + 0.12
        P.append(tube('hd', [(hx, y - d / 2 - 0.02, zz - 0.06), (hx, y - d / 2 - 0.045, zz - 0.05), (hx, y - d / 2 - 0.045, zz + 0.05), (hx, y - d / 2 - 0.02, zz + 0.06)], radius=0.005, mat=M['steel'], res=5, bevel_res=2))
        if drawers:
            P.append(soft(M, m, (dw - 0.008, 0.02, 0.145), (cx, y - d / 2 - 0.01, z1 - 0.09), 0.004, 0.06))
            P.append(tube('hd', [(cx - 0.06, y - d / 2 - 0.02, z1 - 0.09), (cx - 0.05, y - d / 2 - 0.045, z1 - 0.09), (cx + 0.05, y - d / 2 - 0.045, z1 - 0.09), (cx + 0.06, y - d / 2 - 0.02, z1 - 0.09)], radius=0.005, mat=M['steel'], res=5, bevel_res=2))


def b_sinkcab():
    """an exam room's wall: base cabinets with a hand sink, wall cabinets, gloves, sharps bin, soap and towels"""
    M, P = Lz(), []
    P.append(box(M, 'black', (1.76, 0.42, 0.09), (0, 0.04, 0.045), 0.004, 1))
    cabinet(M, P, 1.8, 0.5, 0.09, 0.86, doors=4, m='maple', drawers=1)
    P.append(soft(M, 'counter', (1.84, 0.56, 0.034), (0, -0.02, 0.88), 0.01, 0.06))
    P.append(soft(M, 'counter', (1.84, 0.018, 0.1), (0, 0.25, 0.945), 0.005, 0.06))
    pr = [(0.0, 0.002), (0.02, 0.002), (0.09, 0.004), (0.15, 0.008), (0.19, 0.013), (0.2, 0.02), (0.193, 0.024), (0.18, 0.014), (0.1, 0.008), (0, 0.006)]
    P.append(turned(M, 'steel', pr, (0.5, -0.02, 0.896), segs=44))
    P.append(turned(M, 'black', [(0, 0), (0.022, 0), (0.02, 0.003), (0, 0.003)], (0.5, -0.02, 0.9025), segs=20))
    P.append(tube('tp', [(0.5, 0.17, 0.895), (0.5, 0.17, 1.1), (0.5, 0.15, 1.17), (0.5, 0.08, 1.19), (0.5, 0.02, 1.15), (0.5, 0.01, 1.11)], radius=0.012, mat=M['steel'], res=10, bevel_res=4))
    for s in (-1, 1):
        P.append(tube('lv', [(0.5 + s * 0.09, 0.17, 0.895), (0.5 + s * 0.09, 0.17, 0.95), (0.5 + s * 0.12, 0.05, 0.965)], radius=0.008, mat=M['steel'], res=6, bevel_res=3))
    cabinet(M, P, 1.8, 0.32, 1.45, 2.1, y=0.09, doors=4, m='maple')
    for k, m in enumerate(('blue', 'teal', 'blue')):      # boxes of gloves, small, medium, large
        P.append(soft(M, 'white', (0.24, 0.09, 0.12), (-0.62 + k * 0.255, 0.2, 1.25), 0.004, 0.04))
        P.append(soft(M, m, (0.2, 0.004, 0.05), (-0.62 + k * 0.255, 0.153, 1.265), 0.002, 0.04))
        P.append(pillow(M, (-0.62 + k * 0.255, 0.145, 1.22), 0.07, 0.03, 0.03, m))
    P.append(soft(M, 'red', (0.17, 0.13, 0.24), (0.1, 0.17, 1.03), 0.014, 0.03))
    P.append(soft(M, 'white', (0.175, 0.135, 0.05), (0.1, 0.17, 1.17), 0.012, 0.03))
    P.append(soft(M, 'white', (0.27, 0.12, 0.3), (0.77, 0.2, 1.25), 0.02, 0.03))
    P.append(at(sheet(M, 'paper', 0.2, 0.08, (0, 0, 0)), (0.77, 0.135, 1.07), RX(82)))
    for k in range(3):
        P.append(turned(M, 'glass', [(0, 0), (0.05, 0), (0.052, 0.01), (0.052, 0.13), (0.048, 0.13), (0.048, 0.008), (0, 0.008)], (-0.78 + k * 0.125, 0.12, 0.897), segs=26))
        P.append(turned(M, 'steel', [(0, 0.13), (0.055, 0.13), (0.05, 0.145), (0.012, 0.15), (0.014, 0.165), (0, 0.17)], (-0.78 + k * 0.125, 0.12, 0.897), segs=26))
        P.append(turned(M, ['linen', 'maple', 'baby'][k], [(0, 0.01), (0.045, 0.01), (0.044, 0.09), (0.02, 0.105), (0, 0.108)], (-0.78 + k * 0.125, 0.12, 0.897), segs=20))
    return P, 'exam-room sink wall', {'origin': (0, 0, 0)}


def b_crash():
    M, P = Lz(), []
    for sx in (-1, 1):
        for sy in (-1, 1):
            P += castor(M, sx * 0.29, sy * 0.19, 0.05, 25 * sx)
    P.append(soft(M, 'red', (0.68, 0.48, 0.76), (0, 0, 0.51), 0.012, 0.06))
    for k, hh in enumerate((0.09, 0.09, 0.09, 0.13, 0.2)):
        z = 0.845 - sum((0.09, 0.09, 0.09, 0.13, 0.2)[:k]) - hh / 2 - k * 0.012
        P.append(soft(M, 'red', (0.63, 0.018, hh), (0, -0.245, z), 0.004, 0.05))
        P.append(tube('h', [(-0.2, -0.254, z + hh * .2), (-0.2, -0.278, z + hh * .2), (0.2, -0.278, z + hh * .2), (0.2, -0.254, z + hh * .2)], radius=0.006, mat=M['steel'], res=4, bevel_res=2))
        P.append(soft(M, 'white', (0.12, 0.002, 0.022), (-0.24, -0.2555, z - hh * .2), 0.0008, 0.02))
    P.append(soft(M, 'shell', (0.72, 0.52, 0.03), (0, 0, 0.905), 0.01, 0.05))
    P.append(tube('gd', [(-0.33, -0.22, 0.92), (-0.33, -0.22, 0.965), (-0.33, 0.23, 0.965), (0.33, 0.23, 0.965), (0.33, -0.22, 0.965), (0.33, -0.22, 0.92)], radius=0.007, mat=M['steel'], res=4, bevel_res=2))
    P += screenbox(M, -0.12, 0.05, 1.05, 0.32, 0.25, 3)
    for s in (0, 1):                                     # paddles
        P.append(soft(M, 'navy', (0.085, 0.12, 0.05), (0.14 + s * 0.11, 0.06, 0.95), 0.014, 0.02))
        P.append(tube('ph', [(0.14 + s * 0.11, 0.02, 0.97), (0.14 + s * 0.11, 0.02, 1.01), (0.14 + s * 0.11, 0.1, 1.01), (0.14 + s * 0.11, 0.1, 0.97)], radius=0.011, mat=M['black'], res=5, bevel_res=3))
        P.append(tube('pc', [(0.14 + s * 0.11, 0.1, 0.98), (0.2, 0.17, 0.95), (0.1, 0.19, 0.95), (0.03, 0.12, 1.0)], radius=0.004, mat=M['black'], res=8, bevel_res=2))
    P.append(turned(M, 'green2', [(0, 0), (0.05, 0), (0.055, 0.02), (0.055, 0.46), (0.03, 0.52), (0.014, 0.53), (0.014, 0.56), (0, 0.56)], (0.42, 0.12, 0.3), segs=26))
    P.append(turned(M, 'steel', [(0, 0.55), (0.02, 0.55), (0.022, 0.59), (0.012, 0.62), (0, 0.62)], (0.42, 0.12, 0.3), segs=16))
    for z in (0.4, 0.7):
        P.append(tube('cl', [(0.42 + 0.06 * math.cos(TAU * k / 20), 0.12 + 0.06 * math.sin(TAU * k / 20), z) for k in range(20)], radius=0.005, mat=M['steel'], closed=True, res=1, bevel_res=1))
        P.append(box(M, 'steel', (0.04, 0.03, 0.012), (0.35, 0.12, z), 0.002, 1))
    return P, 'crash cart', {'origin': (0, 0, 0)}


def b_wheelchair():
    M, P = Lz(), []
    for s in (-1, 1):
        x = s * 0.3
        P.append(tube('ty', [(x, 0.1 + 0.3 * math.cos(TAU * k / 48), 0.31 + 0.3 * math.sin(TAU * k / 48)) for k in range(48)], radius=0.013, mat=M['rubber'], closed=True, res=1, bevel_res=3))
        P.append(tube('hr', [(x + s * 0.035, 0.1 + 0.265 * math.cos(TAU * k / 40), 0.31 + 0.265 * math.sin(TAU * k / 40)) for k in range(40)], radius=0.008, mat=M['steel'], closed=True, res=1, bevel_res=2))
        P.append(at(turned(M, 'steel', [(0, -0.03), (0.022, -0.03), (0.022, 0.03), (0, 0.03)], (0, 0, 0), RY(90), 18), (x, 0.1, 0.31)))
        for k in range(20):
            a = TAU * k / 20
            P.append(pipe(M, 'steel', [(x + 0.02 * (-1) ** k, 0.1, 0.31), (x, 0.1 + 0.288 * math.cos(a), 0.31 + 0.288 * math.sin(a))], 0.0014))
        P += castor(M, s * 0.22, -0.34, 0.075, 0)
        P.append(tube('fr', [(s * 0.23, 0.24, 0.98), (s * 0.23, 0.2, 0.92), (s * 0.23, 0.17, 0.5), (s * 0.23, 0.15, 0.24), (s * 0.23, -0.1, 0.2), (s * 0.23, -0.34, 0.24)], radius=0.012, mat=M['steel'], res=6, bevel_res=3))
        P.append(tube('fr', [(s * 0.23, 0.17, 0.5), (s * 0.23, -0.3, 0.52), (s * 0.23, -0.4, 0.46), (s * 0.23, -0.51, 0.2), (s * 0.23, -0.555, 0.13), (s * 0.2, -0.585, 0.112), (s * 0.13, -0.6, 0.11)], radius=0.012, mat=M['steel'], res=6, bevel_res=3))
        P.append(tube('hn', [(s * 0.23, 0.24, 0.98), (s * 0.23, 0.3, 0.985), (s * 0.23, 0.37, 0.98)], radius=0.017, mat=M['black'], res=4, bevel_res=4))
        P.append(tube('ar', [(s * 0.25, 0.17, 0.72), (s * 0.25, -0.2, 0.72), (s * 0.25, -0.25, 0.68), (s * 0.25, -0.25, 0.52)], radius=0.011, mat=M['steel'], res=6, bevel_res=3))
        P.append(soft(M, 'black', (0.05, 0.32, 0.03), (s * 0.25, -0.03, 0.745), 0.012, 0.03))
        P.append(at(softbox('fp', (0.15, 0.17, 0.015), radius=0.006, step=0.03, mat=M['black']), (s * 0.165, -0.6, 0.12), RX(-14)))
        P.append(soft(M, 'navy', (0.006, 0.36, 0.17), (s * 0.243, -0.03, 0.61), 0.002, 0.05))
    for a, b in ((-1, 1), (1, -1)):
        P.append(pipe(M, 'steel', [(a * 0.23, 0.0, 0.22), (b * 0.21, 0.0, 0.5)], 0.011))
    for (pa, pb, n) in (((-0.33, 0.515), (0.16, 0.5), 'seat'), ((0.17, 0.53), (0.21, 0.9), 'back')):
        rg = [[(-0.225 + 0.45 * j / 14, pa[0] + (pb[0] - pa[0]) * i / 8 + (0.03 * (1 - (2 * j / 14 - 1) ** 2) if n == 'back' else 0), pa[1] + (pb[1] - pa[1]) * i / 8 - (0.028 * (1 - (2 * j / 14 - 1) ** 2) if n == 'seat' else 0)) for j in range(15)] for i in range(9)]
        o = loft(n, rg, M['navy'], closed=False)
        C.solidify(o, 0.02, 0)
        P.append(o)
    return P, 'wheelchair', {'origin': (0, 0, 0)}


def b_ct():
    """a CT scanner: the gantry's ring with its bore, the patient table on its pedestal, light and touch panels"""
    M, P = Lz(), []
    n, cz = 72, 1.02
    def outline(a, sc=1.0):                              # a rounded square 2.1 wide, 1.95 tall
        c, s = math.cos(a), math.sin(a)
        k = (abs(c) ** 4.5 + abs(s) ** 4.5) ** (-1 / 4.5)
        return (1.05 * c * k * sc, 0.96 * s * k * sc)
    rings = []
    for y, sc, bore in ((-0.42, None, 0.36), (-0.43, None, 0.40), (-0.45, None, 0.46), (-0.44, None, 0.56), (-0.40, 0.92, None), (-0.33, 0.985, None), (-0.24, 1, None), (0.24, 1, None), (0.33, 0.985, None), (0.40, 0.92, None), (0.44, None, 0.56), (0.45, None, 0.46), (0.42, None, 0.36), (0.2, None, 0.345), (-0.2, None, 0.345)):
        rings.append([(*((bore * math.cos(TAU * i / n), bore * math.sin(TAU * i / n)) if bore else outline(TAU * i / n, sc)), 0) for i in range(n)])
        rings[-1] = [(x, y, cz + z) for x, z, _ in rings[-1]]
    rings.append(rings[0])
    P.append(loft('gan', rings, M['shell'], closed=True))
    for y in (-0.452, 0.452):
        P.append(tube('hl', [(0.5 * math.cos(TAU * i / 64), y, cz + 0.5 * math.sin(TAU * i / 64)) for i in range(64)], radius=0.009, mat=M['cyan'], closed=True, res=1, bevel_res=2))
    P.append(tube('sl', [(0.347 * math.cos(TAU * i / 48), 0, cz + 0.347 * math.sin(TAU * i / 48)) for i in range(48)], radius=0.012, mat=M['black'], closed=True, res=1, bevel_res=2))
    P.append(soft(M, 'grey', (1.7, 0.72, 0.1), (0, 0, 0.05), 0.02, 0.08))
    for s in (-1, 1):
        P.append(soft(M, 'black', (0.2, 0.012, 0.26), (s * 0.76, -0.436, cz + 0.05), 0.005, 0.04, RX(0)))
        for k in range(6):
            P.append(turned(M, ['led', 'white', 'white', 'amber', 'white', 'red'][k], [(0, 0), (0.017, 0), (0.016, 0.004), (0, 0.005)], (s * 0.76 + (-0.04 if k % 2 else 0.04), -0.443, cz + 0.13 - (k // 2) * 0.075), RX(90), 16))
    P.append(letters('EG · CT 128', 0.09, M['teal'], (0, -0.445, cz + 0.72), depth=0.004, bevel=0.001, spacing=1.1))
    # the table: pedestal with a bellows cover, the cradle, its pad
    P.append(soft(M, 'grey', (0.62, 1.5, 0.08), (0, -1.55, 0.04), 0.02, 0.08))
    for k in range(9):
        w = 0.5 - (k % 2) * 0.03
        P.append(soft(M, 'black' if k % 2 else 'grey', (w, 1.2 - (k % 2) * 0.03, 0.062), (0, -1.55, 0.11 + k * 0.058), 0.012, 0.08))
    P.append(soft(M, 'shell', (0.56, 1.9, 0.12), (0, -1.5, 0.69), 0.035, 0.07))
    rg = []
    for i in range(25):
        y = -2.55 + 2.75 * i / 24
        rg.append([(0.23 * math.sin(a), y, 0.86 - 0.075 * math.cos(a)) for a in [-1.35 + 2.7 * j / 18 for j in range(19)]])
    o = loft('crd', rg, M['white'], closed=False)
    C.solidify(o, 0.02, 0)
    P.append(o)
    rg = [[(0.185 * math.sin(a), -2.45 + 2.5 * i / 24, 0.875 - 0.06 * math.cos(a)) for a in [-1.3 + 2.6 * j / 18 for j in range(19)]] for i in range(25)]
    o = loft('pad', rg, M['vinyl'], closed=False)
    C.solidify(o, 0.03, 1)
    P.append(o)
    P.append(pillow(M, (0, -0.35, 0.89), 0.3, 0.24, 0.07, 'linen'))
    return P, 'CT scanner', {'origin': (0, 0, 0)}


def b_control():
    M, P = Lz(), []
    W = 1.9
    P.append(soft(M, 'maple', (W, 0.72, 0.034), (0, 0, 0.74), 0.012, 0.07))
    for s in (-1, 1):
        P.append(soft(M, 'shell', (0.04, 0.66, 0.72), (s * (W / 2 - 0.06), 0, 0.36), 0.01, 0.07))
    P.append(box(M, 'shell', (W - 0.16, 0.02, 0.4), (0, 0.28, 0.5), 0.004, 1))
    r = R0(4)
    for k in (-1, 0, 1):                                  # three screens with a scan on each: rings of light that read as a slice
        ps = [softbox('mn', (0.56, 0.028, 0.35), radius=0.008, step=0.03, mat=M['black']), C.rbox('sc', (0.54, 0.002, 0.325), (0, -0.0148, 0.004), M['black'], bev=0.0004, segs=1)]
        for q in range(2):
            cx = -0.13 + q * 0.26
            for j in range(4):
                a0 = 0.11 - j * 0.024
                pts = [(cx + a0 * (1 + 0.06 * math.sin(3 * t + j + k)) * math.cos(t), -0.0165, 0.005 + a0 * 1.12 * (1 + 0.05 * math.cos(4 * t + j)) * math.sin(t)) for t in [TAU * i / 40 for i in range(40)]]
                ps.append(tube('sl', pts, radius=0.0022 if j else 0.004, mat=M['lit'], closed=True, res=1, bevel_res=1))
            for j in range(5):
                ps.append(at(softbox('bl', (0.016 + 0.014 * r.random(), 0.0012, 0.02), radius=0.0005, step=0.006, mat=M['lit' if j % 2 else 'screen']), (cx + r.uniform(-0.05, 0.05), -0.0168, r.uniform(-0.05, 0.06))))
        ps += [C.rbox('nk', (0.05, 0.02, 0.2), (0, 0.03, -0.2), M['black'], bev=0.006), softbox('bs', (0.24, 0.18, 0.012), radius=0.005, step=0.03, mat=M['black'], loc=(0, 0.02, -0.3))]
        P += [at(p, (k * 0.6, 0.16 - 0.05 * abs(k) * 1.4, 1.068), RZ(-14 * k)) for p in ps]
    P += keyboard(M, -0.05, -0.14, 0.757)
    P.append(soft(M, 'grey', (0.32, 0.2, 0.05), (0.62, -0.16, 0.782), 0.014, 0.03))
    for k in range(8):
        P.append(turned(M, ['white', 'led', 'amber', 'white'][k % 4], [(0, 0), (0.014, 0), (0.013, 0.006), (0, 0.007)], (0.51 + (k % 4) * 0.062, -0.2 + (k // 4) * 0.07, 0.807), segs=16))
    P.append(turned(M, 'red', [(0, 0), (0.022, 0), (0.022, 0.012), (0.03, 0.018), (0.028, 0.03), (0, 0.034)], (0.74, -0.165, 0.807), segs=22))
    P.append(tube('mk', [(-0.72, 0.1, 0.757), (-0.72, 0.09, 0.9), (-0.7, 0.0, 1.0), (-0.68, -0.05, 1.0)], radius=0.005, mat=M['black'], res=8, bevel_res=3))
    P.append(turned(M, 'black', [(0, 0), (0.05, 0), (0.05, 0.01), (0.012, 0.018), (0, 0.018)], (-0.72, 0.1, 0.757), segs=22))
    return P, 'scanner control desk', {'origin': (0, 0, 0)}


def b_ortable():
    M, P = Lz(), []
    P.append(soft(M, 'steel', (0.52, 0.95, 0.12), (0, 0, 0.075), 0.03, 0.06))
    for sx in (-1, 1):
        for sy in (-1, 1):
            P += castor(M, sx * 0.2, sy * 0.4, 0.03)
    for k in range(4):
        P.append(soft(M, 'steel', (0.32 - k * 0.035, 0.34 - k * 0.035, 0.16), (0, 0.05, 0.2 + k * 0.14), 0.014, 0.05))
    P.append(soft(M, 'steel', (0.5, 1.2, 0.05), (0, 0.02, 0.78), 0.012, 0.06))
    for y0, y1, tilt in ((-1.0, -0.42, 0), (-0.40, 0.18, 0), (0.20, 0.72, 0), (0.75, 1.02, 0)):
        w = 0.54 if y1 < 0.75 else 0.32
        P.append(soft(M, 'black', (w, y1 - y0, 0.085), (0, (y0 + y1) / 2, 0.86), 0.026, 0.045))
        P.append(box(M, 'steel', (w - 0.03, y1 - y0 - 0.03, 0.02), (0, (y0 + y1) / 2, 0.808), 0.004, 1))
    for s in (-1, 1):
        for y0, y1 in ((-0.95, -0.45), (-0.38, 0.16), (0.22, 0.7)):
            P.append(box(M, 'steel', (0.01, y1 - y0, 0.028), (s * 0.292, (y0 + y1) / 2, 0.82), 0.003, 1))
            for y in (y0 + 0.06, y1 - 0.06):
                P.append(box(M, 'steel', (0.03, 0.02, 0.018), (s * 0.278, y, 0.82), 0.002, 1))
        P.append(at(softbox('arm', (0.48, 0.15, 0.05), radius=0.018, step=0.035, mat=M['black']), (s * 0.55, 0.52, 0.865), RZ(-14 * s)))
        P.append(tube('ab', [(s * 0.29, 0.45, 0.82), (s * 0.42, 0.48, 0.825), (s * 0.7, 0.55, 0.83)], radius=0.011, mat=M['steel'], res=6, bevel_res=3))
    n = 26                                               # surgical drape over the lower half
    rg = []
    for i in range(22):
        y = -1.04 + 1.25 * i / 21
        ring = []
        for j in range(n + 1):
            u = -1 + 2 * j / n
            s = u * 0.66
            ov = abs(s) - 0.28
            fold = 0.016 * math.sin(y * 19 + (1 if u > 0 else 0)) * max(0, min(1, ov / 0.2))
            ring.append((math.copysign(0.28 + 0.02 + fold, s) if ov > 0 else s, y, 0.912 - max(0, ov) + 0.004 * math.sin(s * 14 + y * 9)))
        rg.append(ring)
    o = loft('drp', rg, M['green2'], closed=False)
    C.solidify(o, 0.006, 1)
    P.append(o)
    P.append(pillow(M, (0, 0.88, 0.94), 0.28, 0.22, 0.08, 'linen'))
    return P, 'operating table', {'origin': (0, 0, 0)}


def b_orlight():
    """the surgical lights: a ceiling column, two jointed arms, two dishes of lenses. The ceiling is at z 0; it hangs down"""
    M, P = Lz(), []
    P.append(turned(M, 'shell', [(0, 0), (0.2, 0), (0.2, -0.03), (0.09, -0.07), (0.055, -0.1), (0.055, -0.5), (0, -0.5)], (0, 0, 0), segs=36))
    for s, a1, a2, z in ((-1, 215, 160, -0.38), (1, 20, 75, -0.48)):
        q = lambda a, r, o=(0, 0): (o[0] + r * math.cos(math.radians(a)), o[1] + r * math.sin(math.radians(a)))
        e = q(a1, 0.52)
        P.append(turned(M, 'shell', [(0.05, z - 0.05), (0.075, z - 0.05), (0.075, z + 0.03), (0.05, z + 0.03)], (0, 0, 0), segs=28))
        P.append(tube('a1', [(0, 0, z), (*q(a1, 0.26), z + 0.01), (*e, z)], radius=0.032, mat=M['shell'], res=6, bevel_res=5))
        P.append(turned(M, 'shell', [(0, -0.09), (0.045, -0.09), (0.05, -0.05), (0.05, 0.03), (0.04, 0.05), (0, 0.05)], (*e, z), segs=24))
        f = q(a2, 0.48, e)
        zf = z - 0.42
        P.append(tube('a2', [(*e, z - 0.07), (*q(a2, 0.2, e), z - 0.2), (*f, zf)], radius=0.026, mat=M['shell'], res=8, bevel_res=5))
        R1 = 0.36 if s < 0 else 0.28
        T = [turned(M, 'shell', [(0, 0.09), (0.08, 0.088), (0.14, 0.07), (R1 * 0.8, 0.045), (R1 * 0.97, 0.01), (R1, -0.015), (R1 * 0.97, -0.03), (R1 * 0.9, -0.022), (0.06, -0.018), (0, -0.018)], (0, 0, 0), segs=52)]
        rings = [(0, 1), (0.105, 6), (0.21, 12), (0.3, 18)] if s < 0 else [(0, 1), (0.1, 6), (0.2, 12)]
        for rr, n in rings:
            for k in range(n):
                a = TAU * k / n
                T.append(turned(M, 'bright', [(0, -0.03), (0.03, -0.029), (0.038, -0.022), (0.04, -0.016), (0, -0.016)], (rr * math.cos(a), rr * math.sin(a), 0), segs=16))
        T.append(turned(M, 'white', [(0, -0.13), (0.02, -0.128), (0.024, -0.1), (0.02, -0.04), (0, -0.03)], (0.05, 0.05, 0), segs=18))
        for k in range(3):
            a = TAU * k / 3 + 0.4
            T.append(tube('gh', [((R1 - 0.01) * math.cos(a - 0.25), (R1 - 0.01) * math.sin(a - 0.25), 0), ((R1 + 0.055) * math.cos(a - 0.15), (R1 + 0.055) * math.sin(a - 0.15), 0), ((R1 + 0.055) * math.cos(a + 0.15), (R1 + 0.055) * math.sin(a + 0.15), 0), ((R1 - 0.01) * math.cos(a + 0.25), (R1 - 0.01) * math.sin(a + 0.25), 0)], radius=0.01, mat=M['steel'], res=6, bevel_res=3))
        P += [at(t, (*f, zf - 0.1), RX(12 * s) @ RY(9)) for t in T]
    return P, 'surgical lights', {'origin': (0, 0, 0)}


def b_anes():
    M, P = Lz(), []
    for sx in (-1, 1):
        for sy in (-1, 1):
            P += castor(M, sx * 0.3, sy * 0.24, 0.05)
    P.append(soft(M, 'shell', (0.7, 0.56, 0.62), (0, 0, 0.44), 0.02, 0.06))
    for k in range(3):
        P.append(soft(M, 'shell', (0.62, 0.016, 0.16), (0, -0.285, 0.24 + k * 0.18), 0.005, 0.05))
        P.append(tube('h', [(-0.16, -0.293, 0.27 + k * 0.18), (-0.16, -0.315, 0.27 + k * 0.18), (0.16, -0.315, 0.27 + k * 0.18), (0.16, -0.293, 0.27 + k * 0.18)], radius=0.006, mat=M['steel'], res=4, bevel_res=2))
    P.append(soft(M, 'steel', (0.74, 0.6, 0.024), (0, 0, 0.77), 0.008, 0.06))
    P.append(soft(M, 'shell', (0.7, 0.2, 0.78), (0, 0.17, 1.16), 0.02, 0.06))
    P += screenbox(M, -0.1, 0.02, 1.62, 0.44, 0.33, 4, -6)
    P += screenbox(M, -0.14, 0.05, 1.28, 0.3, 0.2, 2)
    for k, m in enumerate(('yellow', 'blue')):            # vaporisers
        P.append(turned(M, 'shell', [(0, 0), (0.05, 0), (0.05, 0.13), (0.045, 0.14), (0, 0.14)], (0.12 + k * 0.13, 0.03, 0.98), segs=28))
        P.append(turned(M, m, [(0.045, 0.14), (0.052, 0.145), (0.052, 0.175), (0.03, 0.185), (0, 0.186)], (0.12 + k * 0.13, 0.03, 0.98), segs=28))
    P.append(turned(M, 'glass', [(0, 0), (0.07, 0), (0.075, 0.01), (0.075, 0.2), (0.07, 0.21), (0, 0.21)], (0.25, -0.13, 0.785), segs=32))      # the soda-lime canister and the bellows
    P.append(turned(M, 'linen', [(0, 0.01), (0.066, 0.01), (0.066, 0.17), (0, 0.175)], (0.25, -0.13, 0.785), segs=28))
    pr = [(0, 0)] + [(0.058 if j % 2 else 0.042, 0.012 * j) for j in range(16)] + [(0, 0.19)]
    P.append(turned(M, 'black', pr, (-0.25, -0.12, 0.785), segs=30))
    P.append(turned(M, 'glass', [(0.068, 0), (0.07, 0), (0.07, 0.25), (0.05, 0.28), (0, 0.285)], (-0.25, -0.12, 0.783), segs=32))
    for s in (0, 1):                                      # corrugated hoses to the mask
        pts = [(0.25 + 0.04 * s, -0.2, 0.9), (0.3 + 0.05 * s, -0.38, 0.98), (0.12 + 0.05 * s, -0.5, 0.9), (0.0, -0.46 + 0.03 * s, 0.8)]
        P.append(tube('hs', pts, radius=0.013, mat=M['baby'], res=10, bevel_res=3))
        for k in range(26):
            t = k / 25 * 3
            i = min(2, int(t))
            f = t - i
            c = [pts[i][j] * (1 - f) + pts[i + 1][j] * f for j in range(3)]
    P.append(at(turned(M, 'glass', [(0.0, 0.05), (0.02, 0.05), (0.045, 0.03), (0.055, 0.0), (0.06, -0.01), (0.05, -0.012), (0.04, 0.02), (0, 0.04)], (0, 0, 0), None, 28), (-0.03, -0.43, 0.83), RX(60)))
    for k, m in enumerate(('green2', 'blue', 'yellow')):
        P.append(turned(M, m, [(0, 0), (0.05, 0), (0.055, 0.02), (0.055, 0.5), (0.03, 0.56), (0.014, 0.57), (0.014, 0.61), (0, 0.61)], (-0.2 + k * 0.2, 0.36, 0.2), segs=24))
    return P, 'anaesthesia machine', {'origin': (0, 0, 0)}


def b_mayo():
    M, P = Lz(), []
    P.append(tube('bs', [(-0.26, -0.2, 0.05), (-0.26, 0.16, 0.05), (-0.2, 0.2, 0.05), (0.2, 0.2, 0.05), (0.26, 0.16, 0.05), (0.26, -0.2, 0.05)], radius=0.013, mat=M['steel'], res=6, bevel_res=3))
    for x, y in ((-0.26, -0.2), (0.26, -0.2), (-0.22, 0.2), (0.22, 0.2)):
        P += castor(M, x, y, 0.02)
    P.append(pipe(M, 'steel', [(0.2, 0.2, 0.05), (0.2, 0.2, 0.96)], 0.014))
    P.append(tube('ar', [(0.2, 0.2, 0.96), (0.2, 0.16, 0.985), (0.1, 0.0, 0.985)], radius=0.011, mat=M['steel'], res=6, bevel_res=3))
    P.append(soft(M, 'steel', (0.66, 0.44, 0.012), (0, 0, 1.0), 0.005, 0.05))
    P.append(tube('lp', [(-0.32, -0.21, 1.015), (0.32, -0.21, 1.015), (0.32, 0.21, 1.015), (-0.32, 0.21, 1.015)], radius=0.008, mat=M['steel'], closed=True, res=1, bevel_res=2))
    P.append(soft(M, 'green2', (0.6, 0.38, 0.006), (0, 0, 1.009), 0.0025, 0.04))
    r = R0(6)
    for k in range(7):                                    # scissors, forceps, scalpels laid in a row
        x = -0.24 + k * 0.07
        z = 1.0165
        if k % 3 == 2:
            P.append(soft(M, 'steel', (0.011, 0.13, 0.005), (x, 0.02, z), 0.002, 0.01))
            P.append(at(C.rbox('bl', (0.012, 0.05, 0.0012), (0, 0, 0), M['steel'], bev=0.0003, segs=1), (x + 0.002, -0.066, z), RZ(4)))
            continue
        for s in (-1, 1):
            P.append(tube('sc', [(x + s * 0.004, -0.13, z), (x - s * 0.002, -0.05, z + 0.002), (x + s * 0.014, 0.05, z)], radius=0.0032, mat=M['steel'], res=5, bevel_res=2))
            P.append(tube('rg', [(x + s * 0.018 + 0.013 * math.cos(TAU * j / 16), 0.068 + 0.018 * math.sin(TAU * j / 16), z) for j in range(16)], radius=0.0026, mat=M['steel'], closed=True, res=1, bevel_res=2))
    P.append(turned(M, 'steel', [(0, 0), (0.05, 0), (0.07, 0.03), (0.078, 0.05), (0.074, 0.05), (0.066, 0.03), (0.046, 0.004), (0, 0.004)], (0.24, 0.1, 1.013), segs=30))
    for k in range(5):
        P.append(pillow(M, (0.24 + r.uniform(-.02, .02), -0.08 + r.uniform(-.02, .02), 1.02 + k * 0.008), 0.08, 0.08, 0.012, 'linen', RZ(r.uniform(0, 90))))
    return P, 'instrument stand', {'origin': (0, 0, 0)}


def b_scrub():
    """the surgeons' scrub sink: a long steel trough on the wall, three knee-operated spouts, soap, brushes"""
    M, P = Lz(), []
    W = 2.0
    sec = [(0.0, 0.52), (-0.46, 0.60), (-0.52, 0.66), (-0.53, 0.98), (-0.50, 1.0), (-0.47, 0.97), (-0.45, 0.78), (-0.08, 0.72), (-0.05, 0.78), (-0.05, 1.42), (0.0, 1.45)]
    rg = [[(x, y, z) for y, z in sec] for x in (-W / 2, -W / 2 + 0.01, W / 2 - 0.01, W / 2)]
    P.append(loft('tr', rg, M['steel'], closed=True, smooth=False))
    for s in (-1, 1):
        pf = [(0.0, 0.5), (-0.46, 0.585), (-0.535, 0.65), (-0.545, 0.99), (-0.5, 1.015), (-0.3, 1.05), (-0.12, 1.2), (-0.055, 1.45), (0.0, 1.46)]
        P.append(loft('ep', [[(s * (W / 2) + e, y, z) for y, z in pf] for e in (-0.006, 0.006)], M['steel'], closed=True, smooth=False, cap_start=True, cap_end=True))
    for k in (-1, 0, 1):
        x = k * 0.62
        P.append(tube('sp', [(x, -0.05, 1.2), (x, -0.12, 1.25), (x, -0.24, 1.27), (x, -0.31, 1.22), (x, -0.32, 1.16)], radius=0.014, mat=M['steel'], res=10, bevel_res=4))
        P.append(turned(M, 'steel', [(0, 0), (0.03, 0), (0.03, 0.01), (0.018, 0.016), (0, 0.016)], (x, -0.05, 1.2), RX(90), 22))
        P.append(soft(M, 'steel', (0.3, 0.012, 0.16), (x, -0.545, 0.72), 0.005, 0.04))
        P.append(soft(M, 'white', (0.11, 0.08, 0.2), (x + 0.24, -0.09, 1.25), 0.014, 0.03))
        P.append(soft(M, 'teal', (0.05, 0.01, 0.07), (x + 0.24, -0.133, 1.25), 0.003, 0.02))
        P.append(tube('nz', [(x + 0.24, -0.1, 1.15), (x + 0.24, -0.12, 1.12)], radius=0.006, mat=M['black'], res=2, bevel_res=2))
        P.append(turned(M, 'black', [(0, 0), (0.03, 0), (0.03, 0.004), (0, 0.004)], (x, -0.25, 0.757), segs=20))
    P.append(tube('dr', [(0, -0.22, 0.56), (0, -0.22, 0.4), (0, -0.16, 0.34), (0, -0.06, 0.34), (0, 0.0, 0.36)], radius=0.022, mat=M['steel'], res=8, bevel_res=4))
    return P, 'scrub sink', {'origin': (0, 0, 0)}


def b_bassinet():
    """a nursery bassinet: a clear tub on a maple cart, the baby asleep under a blanket, a name card"""
    M, P = Lz(), []
    for sx in (-1, 1):
        for sy in (-1, 1):
            P += castor(M, sx * 0.2, sy * 0.34, 0.04)
    cabinet(M, P, 0.46, 0.76, 0.13, 0.72, doors=1, m='maple', drawers=1)
    P.append(soft(M, 'maple', (0.5, 0.82, 0.03), (0, 0, 0.735), 0.01, 0.05))
    rg = []
    for k in range(10):
        t = k / 9
        a, b = 0.17 + 0.05 * t, 0.33 + 0.07 * t
        rg.append([(a * math.copysign(abs(math.cos(TAU * j / 44)) ** 0.35, math.cos(TAU * j / 44)), b * math.copysign(abs(math.sin(TAU * j / 44)) ** 0.35, math.sin(TAU * j / 44)), 0.76 + 0.24 * t) for j in range(44)])
    P.append(loft('tub', rg, M['glass'], cap_start=True, closed=True))
    P.append(tube('rm', [rg[-1][j] for j in range(44)], radius=0.008, mat=M['white'], closed=True, res=1, bevel_res=3))
    P.append(mattress(M, -0.32, 0.32, 0.33, 0.77, 0.05, 0, 'linen'))
    body = []                                             # swaddled: a tapering bundle with folds
    for i in range(15):
        t = i / 14
        w = 0.068 * math.sin(math.pi * (0.13 + 0.72 * t)) + 0.012
        body.append([(w * 1.15 * math.cos(TAU * j / 28) + 0.003 * math.sin(5 * TAU * j / 28 + 9 * t), -0.2 + 0.36 * t, 0.815 + w * 0.85 + w * 0.85 * math.sin(TAU * j / 28)) for j in range(28)])
    P.append(loft('bb', body, M['pink'], cap_start=True, cap_end=True, closed=True))
    P.append(tube('fd', [(0.07, -0.1, 0.9), (0.02, 0.0, 0.945), (-0.04, 0.1, 0.94), (-0.07, 0.14, 0.89)], radius=0.006, mat=M['pink'], res=8, bevel_res=2))
    hd = [[(0.052 * math.sin(math.pi * k / 12) * math.cos(TAU * j / 24), 0.205 + 0.058 * math.cos(math.pi * k / 12), 0.872 + 0.05 * math.sin(math.pi * k / 12) * math.sin(TAU * j / 24)) for j in range(24)] for k in range(1, 12)]
    P.append(loft('hd', hd, M['skin'], cap_start=True, cap_end=True, closed=True))
    cap = [[(0.057 * math.sin(math.pi * k / 12) * math.cos(TAU * j / 24), 0.21 + 0.063 * math.cos(math.pi * k / 12), 0.872 + 0.055 * math.sin(math.pi * k / 12) * math.sin(TAU * j / 24)) for j in range(24)] for k in range(1, 6)]
    P.append(loft('cp', cap, M['pink'], cap_start=True, closed=True))
    P.append(soft(M, 'white', (0.14, 0.004, 0.09), (0, -0.41, 0.93), 0.0015, 0.03))
    P.append(soft(M, 'pink', (0.13, 0.002, 0.022), (0, -0.413, 0.958), 0.0008, 0.03))
    P += D.lines(M, 0, 0.94, -0.4135, 0.1, 3, dz=0.016)
    return P, 'nursery bassinet', {'origin': (0, 0, 0)}


def b_warmer():
    M, P = Lz(), []
    for sx in (-1, 1):
        for sy in (-1, 1):
            P += castor(M, sx * 0.3, sy * 0.3, 0.05)
        P.append(tube('bf', [(sx * 0.3, -0.3, 0.12), (sx * 0.3, 0.3, 0.12)], radius=0.02, mat=M['shell'], res=2, bevel_res=4))
    P.append(tube('bx', [(-0.3, 0.3, 0.12), (0.3, 0.3, 0.12)], radius=0.02, mat=M['shell'], res=2, bevel_res=4))
    P.append(soft(M, 'shell', (0.3, 0.12, 1.75), (0, 0.33, 1.02), 0.03, 0.06))
    P.append(soft(M, 'shell', (0.68, 0.62, 0.1), (0, -0.02, 0.9), 0.03, 0.05))
    P.append(soft(M, 'shell', (0.4, 0.4, 0.6), (0, 0.08, 0.58), 0.02, 0.06))
    for k in range(2):
        P.append(soft(M, 'teal', (0.36, 0.014, 0.22), (0, -0.125, 0.44 + k * 0.25), 0.005, 0.05))
    P.append(mattress(M, -0.28, 0.24, 0.58, 0.95, 0.05, 0, 'linen'))
    for s in (-1, 1):
        P.append(soft(M, 'glass', (0.008, 0.58, 0.17), (s * 0.33, -0.02, 1.03), 0.003, 0.05))
    P.append(soft(M, 'glass', (0.66, 0.008, 0.17), (0, -0.32, 1.03), 0.003, 0.05))
    P.append(tube('nk', [(0, 0.33, 1.85), (0, 0.3, 1.95), (0, 0.15, 1.98), (0, 0.0, 1.95)], radius=0.035, mat=M['shell'], res=8, bevel_res=5))
    P.append(soft(M, 'shell', (0.62, 0.22, 0.1), (0, -0.03, 1.9), 0.035, 0.04))
    P.append(box(M, 'heat', (0.5, 0.09, 0.008), (0, -0.03, 1.848), 0.003, 1))
    for s in (-1, 1):
        P.append(turned(M, 'bright', [(0, 0), (0.03, 0.002), (0.034, 0.012), (0, 0.012)], (s * 0.27, -0.03, 1.842), segs=18))
    P += screenbox(M, 0, 0.22, 1.42, 0.27, 0.2, 2, -6)
    P.append(pillow(M, (0.1, 0.12, 1.02), 0.2, 0.12, 0.04, 'baby'))
    return P, 'infant warmer', {'origin': (0, 0, 0)}


def b_recliner():
    M, P = Lz(), []
    P.append(soft(M, 'maple', (0.62, 0.6, 0.07), (0, 0.02, 0.1), 0.012, 0.05))
    for sx in (-1, 1):
        for sy in (-1, 1):
            P.append(turned(M, 'black', [(0, 0), (0.025, 0), (0.022, 0.07), (0, 0.07)], (sx * 0.26, sy * 0.24, 0), segs=16))
        P.append(soft(M, 'vinyl', (0.13, 0.74, 0.44), (sx * 0.335, 0.0, 0.36), 0.05, 0.035))
        P.append(soft(M, 'maple', (0.11, 0.56, 0.026), (sx * 0.335, -0.04, 0.595), 0.011, 0.04))
    P.append(soft(M, 'vinyl', (0.53, 0.62, 0.18), (0, -0.06, 0.38), 0.06, 0.035))
    P.append(at(softbox('bk', (0.54, 0.17, 0.5), radius=0.065, step=0.035, mat=M['vinyl']), (0, 0.3, 0.68), RX(-14)))
    P.append(at(softbox('hr', (0.5, 0.15, 0.22), radius=0.065, step=0.03, mat=M['vinyl']), (0, 0.4, 1.02), RX(-10)))
    P.append(soft(M, 'vinyl', (0.52, 0.09, 0.27), (0, -0.4, 0.27), 0.04, 0.03, RX(8)))
    for z in (0.56, 0.72):
        P.append(at(tube('sm', [(-0.25, 0, 0), (0, -0.004, 0), (0.25, 0, 0)], radius=0.004, mat=M['black'], res=4, bevel_res=1), (0, 0.215 + (z - 0.6) * 0.24, z)))
    return P, 'bedside recliner', {'origin': (0, 0, 0)}


def b_pharm():
    """the pharmacy counter: a dispensing window with stone sill, glass with a speak-through, its lit green sign, the till"""
    M, P = Lz(), []
    W = 3.4
    P.append(soft(M, 'maple', (W, 0.5, 1.0), (0, 0.04, 0.5), 0.012, 0.1))
    P.append(box(M, 'black', (W - 0.04, 0.44, 0.09), (0, 0.04, 0.045), 0.004, 1))
    P.append(soft(M, 'counter', (W + 0.06, 0.66, 0.045), (0, 0, 1.03), 0.014, 0.07))
    for k in range(4):
        x = -W / 2 + W * k / 3
        P.append(soft(M, 'steel', (0.05, 0.05, 1.45), (max(-W / 2 + 0.025, min(W / 2 - 0.025, x)), 0.1, 1.77), 0.008, 0.08))
    for k in range(3):
        x = -W / 2 + W * (k + 0.5) / 3
        P.append(box(M, 'glass', (W / 3 - 0.07, 0.01, 1.05), (x, 0.1, 1.85), 0.002, 1))
        P.append(tube('sp', [(x + 0.07 * math.cos(TAU * j / 28), 0.092, 1.62 + 0.07 * math.sin(TAU * j / 28)) for j in range(28)], radius=0.006, mat=M['steel'], closed=True, res=1, bevel_res=2))
        for j in range(12):
            a = TAU * j / 12
            P.append(turned(M, 'steel', [(0, 0), (0.007, 0), (0, 0.004)], (x + 0.042 * math.cos(a), 0.094, 1.62 + 0.042 * math.sin(a)), RX(90), 10))
    P.append(soft(M, 'signgreen', (W, 0.12, 0.36), (0, 0.08, 2.62), 0.014, 0.07))
    P.append(letters('PHARMACY', 0.2, M['lit'], (0.12, 0.012, 2.62), depth=0.01, bevel=0.002, spacing=1.25))
    for a, b in ((0.2, 0.065), (0.065, 0.2)):
        P.append(soft(M, 'led', (a, 0.02, b), (-1.25, 0.012, 2.62), 0.006, 0.03))
    P += monitor(M, 0.75, 0.2, 1.05, 0.36, 180)
    P.append(soft(M, 'black', (0.09, 0.15, 0.03), (0.3, -0.16, 1.075), 0.01, 0.02, RX(20)))         # card reader
    P.append(C.rbox('cs', (0.06, 0.05, 0.002), (0.3, -0.125, 1.103), M['screen'], bev=0.0005, segs=1))
    r = R0(3)
    for k in range(5):                                    # filled bags waiting, stapled shut
        rg = [[((0.055 - 0.004 * z) * math.copysign(abs(math.cos(TAU * j / 24)) ** 0.5, math.cos(TAU * j / 24)), (0.028 * (1 - z / 5.2) + 0.002) * math.copysign(abs(math.sin(TAU * j / 24)) ** 0.7, math.sin(TAU * j / 24)), 0.034 * z) for j in range(24)] for z in range(6)]
        P.append(at(loft('bg', rg, M['paper'], cap_start=True, cap_end=True, closed=True), (-0.95 + k * 0.13, 0.2, 1.053), RZ(r.uniform(-12, 12))))
        P.append(C.rbox('lb', (0.05, 0.001, 0.05), (-0.95 + k * 0.13, 0.171, 1.13), M['white'], bev=0.0003, segs=1))
    return P, 'pharmacy counter', {'origin': (0, 0, 0)}


def b_medshelf():
    M, P = Lz(), []
    W, H, d = 1.2, 2.15, 0.36
    r = R0(9)
    for s in (-1, 1):
        P.append(box(M, 'shell', (0.025, d, H), (s * (W / 2 - 0.0125), 0, H / 2), 0.004, 2))
    P.append(box(M, 'shell', (W, 0.012, H), (0, d / 2 - 0.006, H / 2), 0.003, 1))
    P.append(box(M, 'black', (W - 0.06, d - 0.04, 0.08), (0, 0.01, 0.04), 0.003, 1))
    for k in range(7):
        z = 0.09 + k * 0.325
        P.append(box(M, 'shell', (W - 0.05, d - 0.02, 0.02), (0, -0.005, z), 0.004, 2))
        if k == 6:
            break
        P.append(box(M, 'teal' if k % 2 else 'white', (W - 0.05, 0.004, 0.026), (0, -d / 2 + 0.004, z + 0.006), 0.001, 1))
        x = -W / 2 + 0.05
        while x < W / 2 - 0.09:
            kind = r.random()
            y = -d / 2 + 0.09 + r.random() * 0.03
            if kind < 0.45:                               # boxes
                w, h = r.uniform(0.05, 0.11), r.uniform(0.09, 0.2)
                m = r.choice(['white', 'white', 'baby', 'teal', 'pink', 'yellow'])
                for j in range(r.randint(1, 2)):
                    if (j + 1) * h > 0.27:
                        break
                    P.append(C.rbox('bx', (w, 0.13, h - 0.002), (x + w / 2, y + 0.03, z + 0.011 + h * (j + 0.5)), M[m], bev=0.002, segs=1))
                    P.append(C.rbox('st', (w * 0.98, 0.001, h * 0.22), (x + w / 2, y - 0.0358, z + 0.011 + h * (j + 0.62)), M[r.choice(['blue', 'red', 'green2', 'navy'])], bev=0.0002, segs=1))
                x += w + 0.008
            else:                                         # bottles with caps
                q = r.uniform(0.02, 0.034)
                h = r.uniform(0.09, 0.17)
                m = r.choice(['amber2', 'white', 'white'])
                P.append(turned(M, m, [(0, 0), (q * 0.95, 0), (q, 0.004), (q, h * 0.74), (q * 0.62, h * 0.84), (q * 0.62, h * 0.86), (0, h * 0.86)], (x + q, y, z + 0.01), segs=20))
                P.append(turned(M, 'white' if m == 'amber2' else r.choice(['red', 'blue', 'white']), [(q * 0.72, h * 0.86), (q * 0.74, h * 0.87), (q * 0.74, h), (0, h * 1.01)], (x + q, y, z + 0.01), segs=20))
                P.append(turned(M, 'paper', [(q + 0.0006, h * 0.18), (q + 0.0008, h * 0.18), (q + 0.0008, h * 0.62), (q + 0.0006, h * 0.62)], (x + q, y, z + 0.01), segs=20))
                x += 2 * q + 0.008
    return P, 'medicine shelves', {'origin': (0, 0, 0)}


D.MAKE['amber2'] = lambda: flat('hs_amberglass', (0.55, 0.22, 0.03), 0.15)


def b_serve():
    """the cafeteria line: hot wells under heat lamps and a sneeze guard, tray rail, trays, desserts, the till"""
    M, P = Lz(), []
    W = 4.4
    P.append(box(M, 'black', (W - 0.08, 0.7, 0.1), (0, 0.05, 0.05), 0.004, 1))
    P.append(soft(M, 'maple', (W, 0.78, 0.74), (0, 0.05, 0.48), 0.01, 0.1))
    for k in range(11):
        P.append(soft(M, 'shell', (W / 11 - 0.02, 0.014, 0.62), (-W / 2 + W * (k + 0.5) / 11, -0.347, 0.46), 0.004, 0.08))
    P.append(soft(M, 'steel', (W + 0.04, 0.82, 0.035), (0, 0.05, 0.868), 0.01, 0.08))
    for k in range(4):
        P.append(pipe(M, 'steel', [(-W / 2, -0.42 - k * 0.075, 0.83), (W / 2, -0.42 - k * 0.075, 0.83)], 0.012))
    for x in (-2.0, -0.7, 0.7, 2.0):
        P.append(tube('bk', [(x, -0.34, 0.72), (x, -0.45, 0.8), (x, -0.66, 0.815)], radius=0.011, mat=M['steel'], res=6, bevel_res=3))
    r = R0(11)
    foods = [('yellow', 'heap'), ('red', 'heap'), ('green', 'leaf'), ('oak', 'slab'), ('manila', 'slab')]
    for k, (m, kind) in enumerate(foods):
        x = -1.75 + k * 0.54
        P.append(C.rbox('wl', (0.5, 0.42, 0.014), (x, 0.08, 0.89), M['steel'], bev=0.005))
        P.append(C.rbox('in', (0.45, 0.37, 0.004), (x, 0.08, 0.898), M['black'], bev=0.002, segs=1))
        for j in range(46 if kind != 'slab' else 10):
            if kind == 'slab':
                P.append(soft(M, m, (0.1, 0.075, 0.03), (x - 0.16 + (j % 4) * 0.105, 0.0 + (j // 4) * 0.085, 0.916 + r.random() * 0.006), 0.01, 0.025, RZ(r.uniform(-15, 15))))
            else:
                a, q = r.random() * TAU, math.sqrt(r.random()) * 0.19
                zz = 0.905 + 0.05 * (1 - (q / 0.2) ** 2)
                s = r.uniform(0.018, 0.032)
                o = softbox('fd', (s * 2, s * (0.8 if kind == 'leaf' else 1.4), s * (0.3 if kind == 'leaf' else 1.1)), radius=s * 0.14, step=s * 0.5, mat=M[m])
                P.append(at(o, (x + q * math.cos(a) * 1.05, 0.08 + q * math.sin(a) * 0.85, zz), RZ(r.uniform(0, 180)) @ RX(r.uniform(-40, 40))))
        P.append(tube('sn', [(x + 0.12, 0.0, 0.95), (x + 0.16, -0.12, 1.02), (x + 0.18, -0.2, 1.05)], radius=0.005, mat=M['steel'], res=5, bevel_res=2))
    # sneeze guard on bent posts with lamps under its shelf
    for x in (-2.05, -0.65, 0.75):
        P.append(tube('ps', [(x, 0.32, 0.88), (x, 0.32, 1.32), (x, 0.26, 1.4), (x, -0.16, 1.42)], radius=0.013, mat=M['steel'], res=8, bevel_res=4))
    P.append(box(M, 'glass', (2.9, 0.5, 0.01), (-0.65, 0.09, 1.435), 0.002, 1))
    P.append(at(C.rbox('gg', (2.9, 0.01, 0.34), (0, 0, 0), M['glass'], bev=0.002, segs=1), (-0.65, -0.24, 1.29), RX(-22)))
    for k in range(5):
        x = -1.75 + k * 0.54
        P.append(turned(M, 'steel', [(0.018, 0.09), (0.03, 0.08), (0.07, 0.0), (0.072, -0.006), (0.066, 0.0), (0.02, 0.07)], (x, 0.1, 1.33), segs=28))
        P.append(turned(M, 'heat', [(0, 0.0), (0.03, 0.005), (0.04, 0.03), (0, 0.05)], (x, 0.1, 1.33), segs=18))
    # desserts in a glass case, trays, the till
    P.append(soft(M, 'glass', (0.66, 0.5, 0.42), (1.12, 0.1, 1.1), 0.01, 0.07))
    P.append(box(M, 'steel', (0.62, 0.46, 0.008), (1.12, 0.1, 1.1), 0.002, 1))
    for k in range(8):
        zz = 0.89 if k < 4 else 1.106
        x, y = 0.9 + (k % 4) * 0.145, 0.06 + 0.1 * (k % 2)
        P.append(turned(M, 'white', [(0, 0), (0.04, 0), (0.062, 0.01), (0.06, 0.013), (0.04, 0.005), (0, 0.005)], (x, y, zz), segs=26))
        P.append(turned(M, ['pink', 'manila', 'oak', 'yellow'][k % 4], [(0, 0.004), (0.035, 0.004), (0.038, 0.03), (0.03, 0.048), (0.012, 0.055), (0, 0.056)], (x, y, zz), segs=22))
        P.append(turned(M, 'red', [(0, 0), (0.008, 0.004), (0.009, 0.01), (0, 0.017)], (x, y, zz + 0.055), segs=12))
    for k in range(9):
        P.append(soft(M, 'teal' if k % 3 else 'baby', (0.44, 0.33, 0.012), (-1.95, -0.0, 0.0) if False else (1.86, -0.05 + 0.002 * (k % 3), 0.893 + k * 0.014), 0.005, 0.06))
    P += monitor(M, 1.85, 0.32, 0.885, 0.32)
    return P, 'cafeteria serving line', {'origin': (0, 0, 0)}


def b_ctable():
    M, P = Lz(), []
    P.append(turned(M, 'counter', [(0, 0.725), (0.40, 0.725), (0.425, 0.735), (0.43, 0.745), (0.425, 0.755), (0, 0.757)], (0, 0, 0), segs=56))
    P.append(turned(M, 'steel', [(0, 0), (0.24, 0), (0.25, 0.012), (0.2, 0.022), (0.05, 0.035), (0.034, 0.06), (0.032, 0.68), (0.06, 0.7), (0.13, 0.722), (0, 0.724)], (0, 0, 0), segs=40))
    prof = [(-0.2, 0.445), (-0.185, 0.46), (-0.05, 0.452), (0.1, 0.44), (0.165, 0.45), (0.2, 0.5), (0.225, 0.6), (0.245, 0.72), (0.25, 0.8)]
    for q in range(4):
        T = []
        rg = [[(u * (0.2 + 0.015 * math.sin(i * 0.7)), y - 0.035 * u * u * (z > 0.48), z + 0.012 * u * u * (z < 0.48)) for u in [-1 + 2 * j / 12 for j in range(13)]] for i, (y, z) in enumerate(prof)]
        o = loft('ch', rg, M['teal' if q % 2 else 'shell'], closed=False)
        C.solidify(o, 0.012, 0)
        T.append(o)
        for s in (-1, 1):
            T.append(tube('lg', [(s * 0.21, -0.2, 0.01), (s * 0.175, -0.15, 0.39), (s * 0.17, -0.1, 0.42), (s * 0.17, 0.09, 0.415), (s * 0.175, 0.15, 0.385), (s * 0.21, 0.24, 0.01)], radius=0.009, mat=M['steel'], res=6, bevel_res=3))
        T.append(pipe(M, 'steel', [(-0.17, 0.0, 0.417), (0.17, 0.0, 0.417)], 0.008))
        P += [at(t, (0, 0, 0), RZ(45 + 90 * q) @ C.Matrix.Translation((0, 0.66, 0)) if hasattr(C, 'Matrix') else RZ(45 + 90 * q)) for t in T]
    P.append(soft(M, 'steel', (0.1, 0.06, 0.09), (0.0, 0.02, 0.802), 0.008, 0.02))
    P.append(soft(M, 'paper', (0.09, 0.05, 0.05), (0.0, 0.02, 0.85), 0.004, 0.02))
    for s, m in ((-1, 'white'), (1, 'black')):
        P.append(turned(M, 'glass', [(0, 0), (0.017, 0), (0.016, 0.055), (0, 0.055)], (0.1, s * 0.022, 0.757), segs=16))
        P.append(turned(M, 'steel', [(0.017, 0.055), (0.018, 0.06), (0.012, 0.075), (0, 0.078)], (0.1, s * 0.022, 0.757), segs=16))
        P.append(turned(M, m, [(0, 0.002), (0.014, 0.002), (0.0135, 0.04), (0, 0.04)], (0.1, s * 0.022, 0.757), segs=14))
    return P, 'cafeteria table', {'origin': (0, 0, 0)}


def b_elev():
    """a bed elevator: brushed doors in a stone surround, the floor indicator, the call buttons. Its back is at y 0"""
    M, P = Lz(), []
    W, H = 1.5, 2.2
    for s in (-1, 1):
        P.append(soft(M, 'counter', (0.2, 0.1, H), (s * (W / 2 + 0.1), -0.05, H / 2), 0.012, 0.08))
        P.append(soft(M, 'steel', (W / 2 - 0.004, 0.03, H), (s * W / 4, -0.03, H / 2), 0.004, 0.08))
        for k in range(5):
            P.append(box(M, 'steel', (0.004, 0.004, H - 0.2), (s * (0.1 + k * 0.14), -0.046, H / 2), 0.0015, 1))
    P.append(soft(M, 'counter', (W + 0.4, 0.1, 0.36), (0, -0.05, H + 0.18), 0.012, 0.08))
    P.append(box(M, 'black', (0.012, 0.02, H), (0, -0.03, H / 2), 0.002, 1))
    P.append(box(M, 'steel', (W, 0.1, 0.012), (0, -0.05, 0.006), 0.003, 1))
    P.append(soft(M, 'black', (0.36, 0.014, 0.14), (0, -0.104, H + 0.23), 0.005, 0.03))
    P.append(letters('1', 0.1, M['amber'], (0.06, -0.113, H + 0.23), depth=0.002, bevel=0.0005))
    v = [(-0.12, H + 0.19), (-0.04, H + 0.19), (-0.08, H + 0.26)]
    P.append(tube('ar', [(x, -0.113, z) for x, z in v], radius=0.005, mat=M['amber'], closed=True, res=1, bevel_res=2))
    P.append(soft(M, 'steel', (0.1, 0.014, 0.26), (W / 2 + 0.1, -0.104, 1.08), 0.005, 0.03))
    for k in (-1, 1):
        P.append(turned(M, 'steel', [(0, 0), (0.026, 0), (0.026, 0.006), (0.02, 0.008), (0, 0.008)], (W / 2 + 0.1, -0.111, 1.08 + k * 0.05), RX(90), 22))
        P.append(tube('rg', [(W / 2 + 0.1 + 0.027 * math.cos(TAU * j / 24), -0.114, 1.08 + k * 0.05 + 0.027 * math.sin(TAU * j / 24)) for j in range(24)], radius=0.002, mat=M['lit'], closed=True, res=1, bevel_res=1))
    return P, 'hospital elevator doors', {'origin': (0, 0, 0)}


def b_sign():
    """the wayfinding board on the wall: each department on its own coloured strip"""
    M, P = Lz(), []
    P.append(soft(M, 'shell', (1.5, 0.03, 1.1), (0, -0.015, 0.55), 0.01, 0.08))
    P.append(soft(M, 'teal', (1.5, 0.008, 0.2), (0, -0.034, 0.99), 0.003, 0.08))
    P.append(letters('EMPIRE GENERAL', 0.1, M['white'], (0, -0.04, 0.99), depth=0.003, bevel=0.0008, spacing=1.1))
    for k, (t, m) in enumerate((('EMERGENCY', 'red'), ('IMAGING', 'navy'), ('PHARMACY', 'green2'), ('CAFETERIA', 'yellow'), ('SURGERY · 2', 'blue'), ('MATERNITY · 2', 'pink'))):
        z = 0.8 - k * 0.135
        P.append(soft(M, m, (0.1, 0.008, 0.1), (-0.64, -0.034, z), 0.003, 0.03))
        o = letters(t, 0.075, M['black'], (0, 0, 0), depth=0.002, bevel=0.0005, spacing=1.08)
        xs = [(o.matrix_world @ C.Vector(c)).x for c in o.bound_box] if hasattr(C, 'Vector') else [-0.3]
        P.append(at(o, (-0.52 - min(xs), -0.033, z)))
        up = k > 3
        P.append(tube('ar', [(0.58, -0.034, z - 0.03), (0.63, -0.034, z), (0.58, -0.034, z + 0.03)] if not up else [(0.57, -0.034, z), (0.6, -0.034, z + 0.035), (0.63, -0.034, z)], radius=0.006, mat=M['black'], res=1, bevel_res=2, smooth_path=False))
    return P, 'department signs', {'origin': (0, 0, 0)}


def b_xray():
    """a wall light box with two films up"""
    M, P = Lz(), []
    P.append(soft(M, 'shell', (0.98, 0.09, 0.62), (0, -0.045, 0.31), 0.014, 0.06))
    P.append(box(M, 'lit', (0.9, 0.006, 0.5), (0, -0.092, 0.33), 0.002, 1))
    for s in (-1, 1):
        x = s * 0.225
        P.append(C.rbox('fm', (0.35, 0.002, 0.43), (x, -0.097, 0.33), M['navy'], bev=0.0005, segs=1))
        if s < 0:                                         # a chest: spine and ribs
            for k in range(9):
                P.append(soft(M, 'baby', (0.02, 0.002, 0.026), (x, -0.099, 0.5 - k * 0.04), 0.0008, 0.01))
            for k in range(7):
                for q in (-1, 1):
                    P.append(tube('rb', [(x + q * 0.014, -0.0995, 0.49 - k * 0.042), (x + q * 0.08, -0.0995, 0.505 - k * 0.043), (x + q * (0.125 + 0.004 * k), -0.0995, 0.47 - k * 0.043), (x + q * (0.1 + 0.004 * k), -0.0995, 0.435 - k * 0.043)], radius=0.0032, mat=M['baby'], res=6, bevel_res=1))
        else:                                             # a hand
            for k, (a, L, x0, z0) in enumerate(((-48, 0.105, -0.035, 0.235), (-13, 0.165, -0.026, 0.25), (-2, 0.18, -0.006, 0.254), (8, 0.168, 0.014, 0.252), (20, 0.14, 0.032, 0.246))):
                dx, dz = math.sin(math.radians(a)), math.cos(math.radians(a))
                q = 0.0
                for sg in ((0.44, 0.24, 0.18, 0.14) if k else (0.42, 0.32, 0.26)):
                    e = q + sg - 0.035
                    P.append(tube('bn', [(x + x0 + dx * L * q, -0.0995, z0 + dz * L * q), (x + x0 + dx * L * (q + e) / 2, -0.0995, z0 + dz * L * (q + e) / 2), (x + x0 + dx * L * e, -0.0995, z0 + dz * L * e)], radius=0.0056 - 0.002 * q, mat=M['baby'], res=2, bevel_res=2, taper=None))
                    for t in (q, e):
                        P.append(turned(M, 'baby', [(0, 0), (0.0072 - 0.0026 * q, 0), (0.006 - 0.0026 * q, 0.0012), (0, 0.0014)], (x + x0 + dx * L * t, -0.0995, z0 + dz * L * t), RX(90), 12))
                    q += sg
            for k in range(6):
                P.append(soft(M, 'baby', (0.02, 0.002, 0.018), (x - 0.03 + (k % 3) * 0.026, -0.0995, 0.225 - (k // 3) * 0.022), 0.0008, 0.008))
            for q in (-1, 1):
                P.append(tube('fa', [(x + q * 0.02, -0.0995, 0.18), (x + q * 0.017, -0.0995, 0.125)], radius=0.008, mat=M['baby'], res=2, bevel_res=2))
        P.append(soft(M, 'steel', (0.36, 0.016, 0.02), (x, -0.1, 0.565), 0.004, 0.03))
    return P, 'x-ray light box', {'origin': (0, 0, 0)}


def b_overbed():
    """the over-bed table with lunch on it"""
    M, P = Lz(), []
    P.append(tube('bs', [(-0.05, -0.36, 0.055), (-0.33, -0.36, 0.055), (-0.36, -0.3, 0.055), (-0.36, 0.3, 0.055), (-0.33, 0.36, 0.055), (-0.05, 0.36, 0.055)], radius=0.018, mat=M['shell'], res=6, bevel_res=4))
    for x, y in ((-0.05, -0.36), (-0.05, 0.36), (-0.35, -0.33), (-0.35, 0.33)):
        P += castor(M, x, y, 0.022)
    P.append(soft(M, 'shell', (0.06, 0.09, 0.62), (-0.36, 0, 0.36), 0.014, 0.04))
    P.append(soft(M, 'steel', (0.04, 0.065, 0.22), (-0.36, 0, 0.75), 0.008, 0.03))
    P.append(soft(M, 'maple', (0.42, 0.84, 0.024), (-0.17, 0, 0.87), 0.01, 0.05))
    P.append(soft(M, 'teal', (0.3, 0.42, 0.01), (-0.16, 0.05, 0.887), 0.004, 0.04))
    P.append(turned(M, 'white', [(0, 0), (0.06, 0), (0.1, 0.012), (0.098, 0.016), (0.06, 0.005), (0, 0.005)], (-0.16, 0.05, 0.893), segs=36))
    P.append(soft(M, 'oak', (0.075, 0.06, 0.018), (-0.18, 0.06, 0.91), 0.007, 0.015, RZ(20)))
    r = R0(5)
    for k in range(16):
        P.append(soft(M, 'green' if k % 2 else 'yellow', (0.016, 0.016, 0.013), (-0.125 + r.uniform(-.025, .025), 0.03 + r.uniform(-.03, .03), 0.905 + r.random() * 0.008), 0.004, 0.006))
    P.append(turned(M, 'glass', [(0, 0), (0.026, 0), (0.032, 0.095), (0.03, 0.095), (0.0245, 0.004), (0, 0.004)], (-0.08, 0.2, 0.893), segs=24))
    P.append(turned(M, 'amber2', [(0, 0.004), (0.024, 0.004), (0.028, 0.06), (0, 0.06)], (-0.08, 0.2, 0.893), segs=22))
    for x in (-0.275, -0.29):
        P.append(tube('ct', [(x + 0.225 * 1.0, -0.04 - 0.03, 0.896), (x + 0.225, -0.02 - 0.03 - 0.02, 0.9), (x + 0.225, -0.1, 0.897)] if False else [(x, -0.02, 0.896), (x, 0.06, 0.898), (x, 0.13, 0.896)], radius=0.0035, mat=M['steel'], res=4, bevel_res=2))
    return P, 'over-bed table', {'origin': (0, 0, 0)}


def b_doctor():
    """the eye chart and the scale: a physician's scale with its height rod"""
    M, P = Lz(), []
    P.append(soft(M, 'shell', (0.42, 0.52, 0.06), (0, 0, 0.05), 0.016, 0.05))
    P.append(soft(M, 'rubber', (0.34, 0.36, 0.006), (0, -0.05, 0.083), 0.0025, 0.04))
    for k in range(12):
        P.append(box(M, 'black', (0.32, 0.008, 0.003), (0, -0.21 + k * 0.029, 0.0875), 0.0008, 1))
    P.append(soft(M, 'shell', (0.07, 0.05, 1.32), (0, 0.22, 0.74), 0.014, 0.05))
    P.append(pipe(M, 'steel', [(0, 0.2, 1.35), (0, 0.2, 1.98)], 0.009))
    P.append(tube('hr', [(0, 0.2, 1.96), (0, 0.12, 1.965), (0, -0.12, 1.965)], radius=0.007, mat=M['steel'], res=3, bevel_res=2))
    for z, L in ((1.4, 0.42), (1.35, 0.42)):
        P.append(soft(M, 'steel', (L, 0.012, 0.024), (0, 0.17, z), 0.003, 0.03))
        for k in range(26):
            P.append(C.rbox('tk', (0.0015, 0.0008, 0.012 if k % 5 else 0.018), (-L / 2 + 0.02 + k * (L - 0.04) / 25, 0.1635, z), M['black'], bev=0.0001, segs=1))
    P.append(soft(M, 'black', (0.035, 0.03, 0.05), (-0.06, 0.165, 1.4), 0.006, 0.012))
    P.append(soft(M, 'black', (0.045, 0.034, 0.055), (0.05, 0.165, 1.35), 0.006, 0.012))
    P.append(turned(M, 'steel', [(0, -0.03), (0.02, -0.03), (0.02, 0.03), (0, 0.03)], (0.235, 0.17, 1.375), RY(90), 20))
    return P, "physician's scale", {'origin': (0, 0, 0)}


def b_eyechart():
    M, P = Lz(), []
    P.append(soft(M, 'shell', (0.5, 0.05, 0.85), (0, -0.025, 0.425), 0.01, 0.06))
    P.append(box(M, 'lit', (0.45, 0.004, 0.8), (0, -0.051, 0.425), 0.0015, 1))
    z = 0.75
    for t, s in (('E', 0.13), ('F P', 0.1), ('T O Z', 0.075), ('L P E D', 0.055), ('P E C F D', 0.042), ('E D F C Z P', 0.032), ('F E L O P Z D', 0.024)):
        P.append(letters(t, s, M['black'], (0, -0.0535, z - s / 2), depth=0.0012, bevel=0.0003, spacing=1.15))
        z -= s + 0.032
    return P, 'eye chart', {'origin': (0, 0, 0)}


def b_ambdoor():
    """the ambulance entrance from inside: glazed sliding doors in a steel frame, the red sign, crash rails. Its back is at y 0"""
    M, P = Lz(), []
    W, H = 2.6, 2.4
    for s in (-1, 1):
        P.append(soft(M, 'steel', (0.09, 0.14, H + 0.1), (s * (W / 2 + 0.045), -0.07, (H + 0.1) / 2), 0.008, 0.08))
    P.append(soft(M, 'steel', (W + 0.18, 0.18, 0.2), (0, -0.09, H + 0.18), 0.012, 0.08))
    P.append(box(M, 'lit', (W, 0.01, H), (0, -0.012, H / 2), 0.002, 1))
    for s in (-1, 1):
        cx = s * W / 4
        for e in (-1, 1):
            P.append(box(M, 'steel', (0.06, 0.04, H), (cx + e * (W / 4 - 0.03), -0.08, H / 2), 0.005, 2))
        for z, h in ((0.12, 0.24), (H - 0.04, 0.08), (0.98, 0.07)):
            P.append(box(M, 'steel', (W / 2 - 0.1, 0.036, h), (cx, -0.08, z), 0.005, 2))
        P.append(box(M, 'glass', (W / 2 - 0.1, 0.01, H - 0.3), (cx, -0.08, H / 2 + 0.08), 0.001, 1))
        P.append(box(M, 'red', (W / 2 - 0.12, 0.004, 0.07), (cx, -0.088, 1.45), 0.001, 1))
        P.append(tube('rl', [(cx - 0.45, -0.1, 0.86), (cx - 0.45, -0.14, 0.86), (cx + 0.45, -0.14, 0.86), (cx + 0.45, -0.1, 0.86)], radius=0.014, mat=M['rubber'], res=4, bevel_res=3))
    P.append(soft(M, 'red', (1.9, 0.05, 0.3), (0, -0.2, H + 0.42), 0.012, 0.06))
    P.append(letters('AMBULANCE ENTRANCE', 0.115, M['lit'], (0, -0.228, H + 0.42), depth=0.004, bevel=0.001, spacing=1.12))
    P.append(soft(M, 'black', (0.16, 0.05, 0.05), (0, -0.2, H + 0.13), 0.01, 0.02))
    return P, 'ambulance entrance doors', {'origin': (0, 0, 0)}


B = {'hs_bed': b_bed, 'hs_birth': lambda: b_bed(True), 'hs_gurney': b_gurney, 'hs_exam': b_exam, 'hs_iv': b_iv, 'hs_vitals': b_vitals, 'hs_headwall': b_headwall, 'hs_curtain': b_curtain,
     'hs_seats': b_seats, 'hs_seats2': lambda: b_seats(2), 'hs_reception': b_reception, 'hs_nurse': b_nurse, 'hs_sinkcab': b_sinkcab, 'hs_crash': b_crash, 'hs_wheelchair': b_wheelchair,
     'hs_ct': b_ct, 'hs_control': b_control, 'hs_ortable': b_ortable, 'hs_orlight': b_orlight, 'hs_anes': b_anes, 'hs_mayo': b_mayo, 'hs_scrub': b_scrub, 'hs_bassinet': b_bassinet,
     'hs_warmer': b_warmer, 'hs_recliner': b_recliner, 'hs_pharm': b_pharm, 'hs_medshelf': b_medshelf, 'hs_serve': b_serve, 'hs_ctable': b_ctable, 'hs_elev': b_elev, 'hs_sign': b_sign,
     'hs_xray': b_xray, 'hs_overbed': b_overbed, 'hs_scale': b_doctor, 'hs_eyechart': b_eyechart, 'hs_ambdoor': b_ambdoor}
if __name__ == '__main__':
    import traceback
    want = [a for a in C.args() if a in B] or list(B)
    for nm in want:
        try:
            sys.argv = sys.argv[:sys.argv.index('--') + 1] + [nm] if '--' in sys.argv else sys.argv
            C.run({nm: B[nm]})
        except Exception:
            print('FAILED', nm)
            traceback.print_exc()
