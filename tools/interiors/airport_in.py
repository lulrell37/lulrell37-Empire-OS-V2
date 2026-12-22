"""The inside of Empire International (src/airportIn.js puts it in the terminal). Fronts face -Y; metres; real construction, no stand-in blocks.
    .tools/blender.sh -b -t 2 --python tools/interiors/airport_in.py -- all | ap_checkin ap_carousel …
"""
import os, sys, math, random
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import hospital as H
from hospital import D, C, F, Lz, sheet, monitor, keyboard, phone, box, turned, pipe, letters, at, flat, glow, RX, RY, RZ, TAU, softbox, lathe, tube, loft, pbr, soft

D.MAKE.update({
    'walnut': lambda: pbr('ap_walnut', asset='Wood049', tint=(0.30, 0.17, 0.09), mix=0.6, rough=0.38, normal=0.4, size=512),
    'solid': lambda: pbr('ap_solid', asset='Marble012', tint=(0.90, 0.89, 0.87), mix=0.88, rough=0.22, normal=0.08, size=512),
    'royal': lambda: pbr('ap_royal', asset='Metal032', tint=(0.03, 0.09, 0.30), mix=0.95, rough=0.38, metal=0.1, normal=0.15, size=512),
    'hide': lambda: pbr('ap_leather', asset='Fabric026', tint=(0.055, 0.06, 0.075), mix=0.93, rough=0.48, normal=0.25, size=512),
    'belt': lambda: pbr('ap_belt', asset='Fabric026', tint=(0.035, 0.035, 0.038), mix=0.95, rough=0.8, normal=0.5, size=512),
    'plate': lambda: pbr('ap_plate', asset='Fabric026', tint=(0.05, 0.05, 0.055), mix=0.95, rough=0.62, normal=0.3, size=512),
    'tray': lambda: flat('ap_tray', (0.34, 0.37, 0.41), 0.5),
    'boardbk': lambda: flat('ap_board', (0.008, 0.011, 0.02), 0.25, coat=0.3),
    'txw': lambda: glow('ap_txt_white', (0.9, 0.93, 1.0), (0.86, 0.92, 1.0), 1.0),
    'txy': lambda: glow('ap_txt_yellow', (1.0, 0.74, 0.12), (1.0, 0.70, 0.08), 1.2),
    'signy': lambda: flat('ap_sign_amber', (0.86, 0.50, 0.03), 0.45),
    'txg': lambda: glow('ap_txt_green', (0.2, 0.95, 0.45), (0.16, 0.9, 0.4), 1.1),
    'txr': lambda: glow('ap_txt_red', (1.0, 0.2, 0.14), (1.0, 0.16, 0.1), 1.2),
    'blueglow': lambda: glow('ap_screen_blue', (0.03, 0.10, 0.34), (0.03, 0.12, 0.42), 0.8),
    'orange': lambda: flat('ap_orange', (0.80, 0.24, 0.03), 0.45),
    'teal2': lambda: flat('ap_tealcase', (0.03, 0.30, 0.33), 0.35, coat=0.3),
    'olive': lambda: flat('ap_olive', (0.16, 0.19, 0.09), 0.7),
    'rose': lambda: flat('ap_rose', (0.62, 0.30, 0.30), 0.35, coat=0.3),
    'silver': lambda: flat('ap_silvercase', (0.55, 0.57, 0.60), 0.3, metal=0.6) if 'metal' in flat.__code__.co_varnames else flat('ap_silvercase', (0.55, 0.57, 0.60), 0.3),
})
R0 = random.Random


def T(M, s, h, m, x, z, y, left=False, depth=0.0012):
    """a line of sign text on a face looking at -Y; left: x is its left edge"""
    o = letters(s, h, M[m], (0, 0, 0), depth=depth, bevel=0.0)
    if left:
        xs = [v.co.x for v in o.data.vertices] if o.type == 'MESH' else [b[0] for b in o.bound_box]
        x = x - min(xs)
    return at(o, (x, y, z))


def move(P, x, y, z=0.0, rz=0):
    return [at(p, (x, y, z), RZ(rz)) for p in P]


def case(M, m, w=0.42, d=0.26, h=0.62, handle=True, lying=False, st=0.035):
    """a hard-shell suitcase: ribbed shell in two halves, a zip line, corner guards, spinner wheels, a telescopic handle"""
    P = [soft(M, m, (w, d * 0.485, h), (0, -d * 0.25, 0.055 + h / 2), 0.045, st), soft(M, m, (w, d * 0.485, h), (0, d * 0.25, 0.055 + h / 2), 0.045, st),
         soft(M, 'black', (w - 0.012, d * 0.09, h - 0.012), (0, 0, 0.055 + h / 2), 0.03, 0.05)]
    n = 6
    for s in (-1, 1):
        for k in range(n):
            x = (k - (n - 1) / 2) * w * 0.135
            P.append(softbox('rb', (w * 0.045, 0.012, h * 0.8), radius=0.005, step=0.05, mat=M[m]))
            at(P[-1], (x, s * d * 0.495, 0.055 + h / 2))
    for x in (-1, 1):
        for y in (-1, 1):
            P.append(turned(M, 'black', [(0, 0.03), (0.014, 0.03), (0.016, 0.06), (0, 0.062)], (x * (w / 2 - 0.05), y * (d / 2 - 0.05), 0), segs=14))
            P.append(at(turned(M, 'rubber', [(0, -0.012), (0.02, -0.012), (0.024, -0.007), (0.024, 0.007), (0.02, 0.012), (0, 0.012)], (0, 0, 0), RX(90), 18), (x * (w / 2 - 0.05), y * (d / 2 - 0.05), 0.024), RZ(20 * x + 30 * y)))
    z = 0.055 + h
    P.append(tube('hd', [(-0.07, 0, z - 0.004), (-0.065, 0, z + 0.022), (0.065, 0, z + 0.022), (0.07, 0, z - 0.004)], radius=0.009, mat=M['black'], res=6, bevel_res=3))
    P.append(tube('hs', [(w / 2 - 0.002, 0, 0.055 + h * 0.4), (w / 2 + 0.022, 0, 0.055 + h * 0.42), (w / 2 + 0.022, 0, 0.055 + h * 0.6), (w / 2 - 0.002, 0, 0.055 + h * 0.62)], radius=0.008, mat=M['black'], res=6, bevel_res=3))
    if handle:
        for s in (-1, 1):
            P.append(pipe(M, 'steel', [(s * 0.075, d * 0.36, z - 0.03), (s * 0.075, d * 0.36, z + 0.36)], 0.007))
        P.append(soft(M, 'black', (0.19, 0.03, 0.032), (0, d * 0.36, z + 0.37), 0.012, 0.02))
    P.append(at(softbox('tg', (0.05, 0.004, 0.09), radius=0.0015, step=0.03, mat=M['orange']), (0.05, -0.022, z - 0.03), RX(14)))
    if lying:
        P = [at(p, (0, 0, 0), RX(-90)) for p in P]
        P = [at(p, (0, -(0.055 + h / 2), d / 2)) for p in P]
    return P


def duffel(M, m, L=0.6, r=0.15):
    """a soft holdall sagging on its base, two webbing handles and a zip"""
    rg = []
    for i in range(15):
        t = i / 14
        s = min(1.0, math.sin(math.pi * min(max(t, 0.03), 0.97)) ** 0.28)
        rg.append([(-L / 2 + L * t, r * 1.02 * s * math.copysign(abs(math.cos(a)) ** 0.75, math.cos(a)), r * 0.92 + r * 0.92 * s * math.copysign(abs(math.sin(a)) ** 0.8, math.sin(a)) - 0.012 * math.sin(math.pi * t) * (math.sin(a) > 0)) for a in [TAU * j / 26 for j in range(26)]])
    P = [loft('df', rg, M[m], cap_start=True, cap_end=True)]
    P.append(tube('zp', [(-L * 0.42, 0, r * 1.78), (0, 0, r * 1.83), (L * 0.42, 0, r * 1.78)], radius=0.005, mat=M['steel'], res=6, bevel_res=2))
    for s in (-1, 1):
        P.append(tube('wb', [(-L * 0.2, s * r * 1.03, r * 0.5), (-L * 0.2, s * r * 0.86, r * 1.45), (-L * 0.12, s * r * 0.35, r * 2.3), (L * 0.12, s * r * 0.35, r * 2.3), (L * 0.2, s * r * 0.86, r * 1.45), (L * 0.2, s * r * 1.03, r * 0.5)], radius=0.011, mat=M['black'], res=8, bevel_res=2))
    return P


def b_checkin():
    """two check-in positions: curved white counters with a walnut face and a lit base, between them the bag scales feeding a moving belt; screens over head height"""
    M, P = Lz(), []
    W = 3.7
    for s in (-1, 1):
        x = s * 1.16
        P.append(box(M, 'black', (1.3, 0.56, 0.1), (x, 0.0, 0.05), 0.01, 2))
        P.append(box(M, 'lit', (1.31, 0.57, 0.012), (x, 0.0, 0.107), 0.002, 1))
        P.append(soft(M, 'walnut', (1.36, 0.6, 0.94), (x, 0.0, 0.585), 0.07, 0.2))
        P.append(soft(M, 'royal', (1.368, 0.608, 0.05), (x, 0.0, 0.26), 0.02, 0.2))
        P.append(soft(M, 'solid', (1.46, 0.5, 0.045), (x, -0.1, 1.08), 0.02, 0.2))
        P.append(soft(M, 'solid', (1.36, 0.42, 0.03), (x, 0.32, 0.76), 0.012, 0.06))
        P += monitor(M, x - 0.22 * s, 0.25, 0.775, 0.46, 180)
        P += keyboard(M, x - 0.22 * s, 0.42, 0.775, 180)
        P += phone(M, x + 0.35 * s, 0.33, 0.775, 180)
        P.append(soft(M, 'black', (0.15, 0.2, 0.12), (x + 0.42 * s, -0.02, 1.163), 0.02, 0.03))       # boarding-pass printer with a pass coming out
        P.append(at(C.rbox('bp', (0.082, 0.17, 0.0008), (0, 0, 0), M['paper'], bev=0.0002, segs=1), (x + 0.42 * s, -0.17, 1.185), RX(-12)))
        P.append(soft(M, 'glass', (0.1, 0.07, 0.15), (x - 0.42 * s, -0.12, 1.178), 0.006, 0.03))
        P.append(letters('EMPIRE', 0.13, M['gold'], (x, -0.304, 0.72), depth=0.01, bevel=0.002, spacing=1.12))
    # bag drops: a stainless scale plate, then the belt running back under a rubber-flap opening
    for s in (-1, 1):
        x = s * 0.24
        P.append(soft(M, 'steel', (0.46, 1.36, 0.26), (x, 0.32, 0.14), 0.015, 0.08))
        P.append(box(M, 'belt', (0.4, 1.3, 0.014), (x, 0.33, 0.274), 0.004, 1))
        P.append(at(turned(M, 'belt', [(0, -0.2), (0.026, -0.2), (0.026, 0.2), (0, 0.2)], (0, 0, 0), RY(90), 22), (x, -0.33, 0.255)))
        for k in range(7):
            P.append(box(M, 'black', (0.4, 0.006, 0.002), (x, -0.2 + k * 0.17, 0.282), 0.0005, 1))
    P.append(soft(M, 'steel', (0.05, 1.3, 0.42), (0, 0.34, 0.27), 0.012, 0.08))
    P.append(soft(M, 'boardbk', (0.24, 0.04, 0.12), (0, -0.3, 0.62), 0.012, 0.03)); P.append(pipe(M, 'steel', [(0, -0.27, 0.1), (0, -0.27, 0.56)], 0.014))
    P.append(T(M, '21.4 kg', 0.05, 'txg', 0, 0.62, -0.3225))
    P += [at(p, (-0.24, 0.34, 0.283), RZ(0)) for p in case(M, 'teal2', 0.36, 0.24, 0.58, handle=False, st=0.12)]
    # the back wall: slatted walnut, a lit line, the belt's mouth, two screens
    P.append(box(M, 'walnut', (W, 0.06, 2.55), (0, 1.55, 1.275), 0.006, 2))
    for k in range(46):
        P.append(C.rbox('sl', (0.03, 0.03, 1.5), (-W / 2 + 0.04 + k * (W - 0.08) / 45, 1.51, 1.42), M['walnut'], bev=0.006, segs=2))
    P.append(box(M, 'lit', (W - 0.04, 0.02, 0.02), (0, 1.505, 2.2), 0.004, 1))
    P.append(box(M, 'belt', (1.0, 0.5, 0.05), (0, 1.25, 0.26), 0.01, 2)); P.append(box(M, 'boardbk', (1.04, 0.012, 0.62), (0, 1.514, 0.56), 0.004, 1))
    for k in range(9):
        P.append(at(softbox('fl', (0.105, 0.006, 0.6), radius=0.002, step=0.06, mat=M['rubber']), (-0.46 + k * 0.115, 1.5, 0.55), RX(R0(k).uniform(-3, 5))))
    for s, a, b in ((-1, 'FIRST · CROWN CLUB', 'txy'), (1, 'ALL PASSENGERS', 'txw')):
        x = s * 0.95
        P.append(soft(M, 'black', (1.12, 0.05, 0.56), (x, 1.49, 2.5), 0.012, 0.07)); P.append(box(M, 'blueglow', (1.08, 0.004, 0.52), (x, 1.4635, 2.5), 0.001, 1))
        P += [T(M, 'CHECK-IN', 0.105, 'txw', x, 2.61, 1.461), T(M, a, 0.062, b, x, 2.47, 1.461), T(M, 'EMPIRE AIR · ALL FLIGHTS', 0.04, 'txw', x, 2.34, 1.461)]
    return P, 'check-in desks and bag drops', {'origin': (0, 0, 0)}


def b_kiosk():
    """two self-service check-in kiosks back to back on one foot: tilted touch screens, passport readers, printers"""
    M, P = Lz(), []
    for s in (-1, 1):
        x = s * 0.36
        P.append(turned(M, 'steel', [(0, 0), (0.24, 0), (0.24, 0.012), (0.1, 0.02), (0, 0.02)], (x, 0, 0), segs=40))
        rg = [[(x + a * w, b * d + y, z) for a, b in [(math.copysign(abs(math.cos(q)) ** 0.5, math.cos(q)), math.copysign(abs(math.sin(q)) ** 0.5, math.sin(q))) for q in [TAU * j / 32 for j in range(32)]]] for z, w, d, y in ((0.015, 0.15, 0.09, 0.03), (0.4, 0.135, 0.075, 0.03), (0.8, 0.17, 0.1, 0.02), (1.0, 0.215, 0.13, 0.0), (1.08, 0.22, 0.12, 0.02), (1.1, 0.2, 0.1, 0.03))]
        P.append(loft('kb', rg, M['solid'], cap_start=True, cap_end=True))
        Q = [soft(M, 'black', (0.46, 0.045, 0.62), (0, 0, 0), 0.02, 0.05), box(M, 'blueglow', (0.41, 0.004, 0.55), (0, -0.0235, 0.005), 0.001, 1)]
        Q += [T(M, 'EMPIRE AIR', 0.045, 'txy', 0, 0.22, -0.0262), T(M, 'Welcome', 0.06, 'txw', 0, 0.12, -0.0262)]
        for k, t in enumerate(('Check in', 'Print boarding pass', 'Bag tags', 'Change my seat')):
            Q.append(softbox('bt', (0.34, 0.004, 0.062), radius=0.0015, step=0.05, mat=M['txw' if k == 0 else 'screen'])); at(Q[-1], (0, -0.026, 0.035 - k * 0.075))
            Q.append(T(M, t, 0.028, 'boardbk' if k == 0 else 'txw', 0, 0.035 - k * 0.075, -0.0292))
        P += [at(q, (x, 0.05, 1.38), RX(-14)) for q in Q]
        P.append(soft(M, 'royal', (0.34, 0.03, 0.16), (x, -0.118, 0.9), 0.012, 0.03))
        P.append(box(M, 'black', (0.11, 0.006, 0.01), (x - 0.07, -0.135, 0.93), 0.002, 1)); P.append(box(M, 'led', (0.12, 0.003, 0.004), (x - 0.07, -0.1345, 0.945), 0.001, 1))
        P.append(at(C.rbox('bp', (0.082, 0.1, 0.0008), (0, 0, 0), M['paper'], bev=0.0002, segs=1), (x - 0.07, -0.17, 0.925), RX(-24)))
        P.append(box(M, 'black', (0.1, 0.02, 0.07), (x + 0.09, -0.13, 0.9), 0.006, 2)); P.append(box(M, 'cyan', (0.07, 0.003, 0.03), (x + 0.09, -0.1415, 0.9), 0.001, 1))
        P.append(at(letters('✈' if False else 'CHECK-IN', 0.05, M['royal'], (0, 0, 0), depth=0.002, bevel=0.0), (x, -0.066, 0.55), RX(-3)))
    return P, 'self-service check-in kiosks', {'origin': (0, 0, 0)}


FL = [('09:15', 'EA 108', 'LATVERIA', '3', 'BOARDING', 'txg'), ('09:40', 'EA 221', 'GOTHAM', '1', 'ON TIME', 'txw'), ('10:05', 'IS 014', 'SAVAGE LAND', '4', 'ON TIME', 'txw'), ('10:30', 'EA 330', 'NEW YORK', '2', 'ON TIME', 'txw'), ('11:10', 'EA 077', 'ATLANTA', '1', 'DELAYED', 'txr'),
      ('11:45', 'EA 412', 'LONDON', '3', 'ON TIME', 'txw'), ('12:20', 'IS 022', 'KINGSTON', '4', 'ON TIME', 'txw'), ('13:05', 'EA 519', 'LOS ANGELES', '2', 'ON TIME', 'txw'), ('13:50', 'EA 640', 'DUBAI', '1', 'ON TIME', 'txw')]


def b_fids(kind='DEPARTURES'):
    """the big flight board: a slim black frame hung on rods, a yellow heading, nine flights, a clock"""
    M, P = Lz(), []
    W, HH = 4.2, 1.7
    P += [soft(M, 'steel', (W + 0.06, 0.09, HH + 0.06), (0, 0.01, 0), 0.02, 0.12), soft(M, 'boardbk', (W, 0.03, HH), (0, -0.03, 0), 0.008, 0.12)]
    y = -0.0465
    P.append(box(M, 'txy', (W - 0.06, 0.002, 0.2), (0, y + 0.001, HH / 2 - 0.13), 0.0005, 1))
    P.append(T(M, kind, 0.14, 'boardbk', -W / 2 + 0.1, HH / 2 - 0.13, y - 0.0015, True)); P.append(T(M, '08:52', 0.14, 'boardbk', W / 2 - 0.3, HH / 2 - 0.13, y - 0.0015))
    X = (-W / 2 + 0.1, -W / 2 + 0.6, -W / 2 + 1.25, 0.62, 1.2)
    arr = kind != 'DEPARTURES'
    for x, h in zip(X, ('TIME', 'FLIGHT', 'FROM' if arr else 'TO', 'BELT' if arr else 'GATE', 'STATUS')):
        P.append(T(M, h, 0.052, 'txy', x, HH / 2 - 0.3, y, True))
    for k, f in enumerate(FL):
        z = HH / 2 - 0.415 - k * 0.139
        if k % 2 == 0:
            P.append(box(M, 'royal', (W - 0.08, 0.001, 0.13), (0, y + 0.0022, z), 0.0002, 1))
        st, m = (('LANDED', 'txg') if k < 2 else ('ON TIME', 'txw')) if arr else f[4:6]
        for x, t, mm in zip(X, (f[0], f[1][:2] + ' ' + '%03d' % (int(f[1][3:]) + arr), f[2], '1' if arr else f[3], st), ('txy', 'txw', 'txw', 'txy', m)):
            P.append(T(M, t, 0.085, mm, x, z, y, True))
    for s in (-1, 1):
        P.append(pipe(M, 'steel', [(s * 1.5, 0.01, HH / 2), (s * 1.5, 0.01, HH / 2 + 0.55)], 0.014))
        P.append(turned(M, 'steel', [(0, 0), (0.05, 0), (0.05, 0.012), (0, 0.016)], (s * 1.5, 0.01, HH / 2 + 0.54), segs=22))
    return P, 'flight board, ' + kind.lower(), {'origin': (0, 0, 0)}


def b_scan():
    """a security lane: tray stack, roller table, the X-ray tunnel with lead curtains and its hood, the belt out, more rollers, the officer's screens"""
    M, P = Lz(), []
    def table(x0, x1):
        for y in (-0.4, 0.4):
            P.append(box(M, 'steel', (x1 - x0, 0.045, 0.11), ((x0 + x1) / 2, y, 0.74), 0.01, 2))
        n = int((x1 - x0) / 0.085)
        for k in range(n):
            P.append(at(turned(M, 'steel', [(0, -0.375), (0.024, -0.375), (0.026, -0.37), (0.026, 0.37), (0.024, 0.375), (0, 0.375)], (0, 0, 0), RX(90), 14), (x0 + (k + 0.5) * (x1 - x0) / n, 0, 0.765)))
        for x in (x0 + 0.12, x1 - 0.12):
            for y in (-0.36, 0.36):
                P.append(pipe(M, 'steel', [(x, y, 0.03), (x, y, 0.7)], 0.02)); P.append(turned(M, 'rubber', [(0, 0), (0.034, 0), (0.03, 0.02), (0, 0.034)], (x, y, 0), segs=16))
            P.append(pipe(M, 'steel', [(x, -0.36, 0.2), (x, 0.36, 0.2)], 0.012))
    table(-3.0, -1.15); table(1.15, 3.0)
    P.append(soft(M, 'grey', (2.3, 0.92, 0.6), (0, 0, 0.36), 0.03, 0.09))
    P.append(box(M, 'belt', (2.34, 0.62, 0.02), (0, 0, 0.775), 0.006, 2))
    # the hood: an arched tunnel, lofted, open at both ends
    pr = lambda w, h, r: [(-w, 0.70)] + [(-w + r - r * math.cos(a), 0.70 + h - r + r * math.sin(a)) for a in [math.pi / 2 * j / 8 for j in range(9)]] + [(w - r + r * math.sin(a), 0.70 + h - r + r * math.cos(a)) for a in [math.pi / 2 * j / 8 for j in range(9)]] + [(w, 0.70)]
    out, inn = pr(0.47, 0.72, 0.14), pr(0.33, 0.56, 0.05)
    P.append(loft('hd', [[(x, y, z) for y, z in out] for x in (-0.98, -0.96, 0.96, 0.98)], M['solid'], closed=False))
    P.append(loft('hi', [[(x, y, z) for y, z in inn] for x in (0.98, -0.98)], M['black'], closed=False))
    for x in (-0.98, 0.98):
        P.append(loft('he', [[(x, y, z) for y, z in q] for q in ((out, inn) if x > 0 else (inn, out))], M['royal'], closed=False))
        for k in range(8):
            P.append(at(softbox('lc', (0.004, 0.078, 0.46), radius=0.0015, step=0.05, mat=M['rubber']), (x * 0.985, -0.287 + k * 0.082, 1.02), RY(R0(k + int(x * 9)).uniform(-4, 4))))
    P.append(T(M, 'EMPIRE SECURITY', 0.085, 'white', 0, 1.12, -0.4755)); P.append(soft(M, 'royal', (1.7, 0.012, 0.17), (0, -0.468, 1.12), 0.004, 0.08))
    P.append(soft(M, 'red', (0.05, 0.02, 0.05), (0.84, -0.476, 0.9), 0.02, 0.012)); P.append(turned(M, 'txg', [(0, 0), (0.03, 0), (0.03, 0.05), (0.02, 0.065), (0, 0.068)], (0.6, 0.0, 1.42), segs=20)); P.append(turned(M, 'txr', [(0, 0), (0.03, 0), (0.03, 0.05), (0.02, 0.065), (0, 0.068)], (0.72, 0.0, 1.42), segs=20))
    # trays: a stack, and three with things in them
    def tray(x, y, z, rz=0):
        rg = [[(x + math.copysign(abs(math.cos(a)) ** 0.35, math.cos(a)) * w, y + math.copysign(abs(math.sin(a)) ** 0.35, math.sin(a)) * d, z + h) for a in [TAU * j / 28 for j in range(28)]] for w, d, h in ((0.2, 0.26, 0.008), (0.2, 0.26, 0.0), (0.235, 0.3, 0.1), (0.25, 0.315, 0.102), (0.25, 0.315, 0.108), (0.228, 0.292, 0.106), (0.196, 0.255, 0.01))]
        P.append(loft('ty', rg, M['tray'], cap_start=True, cap_end=True, closed=True))
    for k in range(9):
        tray(-2.68, 0, 0.793 + k * 0.022)
    for x in (-1.85, 1.6, 2.35):
        tray(x, 0.02, 0.793)
    P.append(soft(M, 'steel', (0.33, 0.235, 0.016), (-1.85, 0.05, 0.815), 0.006, 0.04))                                                              # a laptop
    P += [at(p, (1.6, 0.03, 0.8), RZ(90)) for p in duffel(M, 'olive', 0.42, 0.095)]
    for s in (-1, 1):                                                                                                                             # shoes
        rg = [[(2.35 + s * 0.06 + 0.042 * w * math.cos(a), -0.12 + 0.27 * t, 0.803 + max(0, h * math.sin(a))) for a in [TAU * j / 16 for j in range(16)]] for t, w, h in ((0, .3, .02), (.05, .85, .045), (.3, 1, .06), (.55, .85, .085), (.8, .9, .1), (.96, .75, .1), (1, .3, .05))]
        P.append(loft('sh', rg, M['white' if s < 0 else 'white'], cap_start=True, cap_end=True))
    # the officer's place behind the tunnel
    P.append(soft(M, 'solid', (1.3, 0.42, 0.035), (0, 0.74, 0.98), 0.014, 0.06)); P += [pipe(M, 'steel', [(x, 0.8, 0), (x, 0.8, 0.97)], 0.024) for x in (-0.55, 0.55)]
    P += monitor(M, -0.32, 0.72, 0.998, 0.5, 180); P += monitor(M, 0.32, 0.72, 0.998, 0.5, 180); P += keyboard(M, 0, 0.88, 0.998, 180)
    return P, 'security X-ray lane', {'origin': (0, 0, 0)}


def b_arch():
    """the walk-through metal detector: two deep curved pillars, a crosspiece, zone lights"""
    M, P = Lz(), []
    el = lambda x, w, d, z: [(x + w * math.copysign(abs(math.cos(a)) ** 0.6, math.cos(a)), d * math.copysign(abs(math.sin(a)) ** 0.6, math.sin(a)), z) for a in [TAU * j / 30 for j in range(30)]]
    for s in (-1, 1):
        P.append(loft('pl', [el(s * 0.46, w, d, z) for z, w, d in ((0, .055, .34), (.015, .065, .35), (.06, .05, .32), (2.1, .045, .3), (2.2, .045, .3))], M['solid'], cap_start=True, cap_end=True))
        for k in range(14):
            P.append(at(softbox('zl', (0.022, 0.012, 0.06), radius=0.004, step=0.02, mat=M['txg' if k < 11 else 'grey']), (s * 0.46, -0.3, 0.35 + k * 0.12)))
    P.append(soft(M, 'royal', (1.02, 0.6, 0.2), (0, 0, 2.27), 0.05, 0.05)); P.append(soft(M, 'boardbk', (0.42, 0.01, 0.11), (0, -0.302, 2.27), 0.004, 0.05)); P.append(T(M, 'WALK THROUGH', 0.042, 'txg', 0, 2.27, -0.3085))
    P.append(soft(M, 'rubber', (0.84, 0.95, 0.012), (0, 0, 0.007), 0.004, 0.08))
    return P, 'walk-through metal detector', {'origin': (0, 0, 0)}


def b_rope(n=4):
    """queue posts with their webbing belts, sagging a little"""
    M, P = Lz(), []
    s = 1.35
    for k in range(n):
        x = (k - (n - 1) / 2) * s
        P.append(turned(M, 'steel', [(0, 0), (0.165, 0), (0.168, 0.008), (0.15, 0.022), (0.05, 0.036), (0.032, 0.05), (0.032, 0.9), (0.036, 0.905), (0.036, 1.0), (0.03, 1.012), (0, 1.014)], (x, 0, 0), segs=34))
        P.append(turned(M, 'black', [(0.0335, 0), (0.0375, 0.002), (0.0375, 0.06), (0.0335, 0.062)], (x, 0, 0.92), segs=30))
        if k < n - 1:
            rg = [[(x + 0.036 + (s - 0.072) * i / 16, y, 0.95 - 0.028 * math.sin(math.pi * i / 16) + z) for y, z in ((-0.001, -0.024), (-0.001, 0.024), (0.001, 0.024), (0.001, -0.024))] for i in range(17)]
            P.append(loft('wb', rg, M['blue'], cap_start=True, cap_end=True))
    return P, 'queue posts and belts', {'origin': (0, 0, 0)}


def b_seats(n=5):
    """gate seating: five padded leather seats on a polished beam, cast arms with cup holders and power, cast feet"""
    M, P = Lz(), []
    w = 0.6
    L = n * w
    P.append(loft('bm', [[(x, 0.03 + 0.045 * math.cos(a), 0.3 + 0.03 * math.sin(a)) for a in [TAU * j / 18 for j in range(18)]] for x in (-L / 2 - 0.03, L / 2 + 0.03)], M['steel'], cap_start=True, cap_end=True))
    for s in (-1, 1):
        x = s * (L / 2 - 0.6)
        for q in (-1, 1):
            P.append(tube('ft', [(x, 0.03, 0.3), (x, 0.03 + q * 0.08, 0.16), (x, 0.03 + q * 0.24, 0.045), (x, 0.03 + q * 0.33, 0.022)], radius=0.021, mat=M['steel'], res=9, bevel_res=4)); P.append(turned(M, 'rubber', [(0, 0), (0.028, 0), (0.026, 0.02), (0, 0.026)], (x, 0.03 + q * 0.33, 0), segs=18))
    prof = [(-0.265, 0.385), (-0.27, 0.42), (-0.235, 0.45), (-0.1, 0.44), (0.06, 0.422), (0.15, 0.425), (0.2, 0.455), (0.225, 0.54), (0.25, 0.66), (0.28, 0.8), (0.292, 0.88), (0.297, 0.905)]
    for k in range(n):
        x0 = -L / 2 + w * (k + 0.5)
        rg = [[(x0 + u * 0.262, y - 0.03 * u * u * (z > 0.47), z + 0.018 * abs(u) ** 3 * (z < 0.47) - 0.012 * (abs(u) < 0.02)) for u in [-1 + 2 * j / 16 for j in range(17)]] for y, z in prof]
        o = loft('pd', rg, M['hide'], closed=False); C.solidify(o, 0.055, 1); P.append(o)
        o = loft('bk', [[(x, y + 0.045 if z > 0.47 else y, z - (0.045 if z < 0.47 else 0)) for x, y, z in r] for r in rg[2:]], M['steel'], closed=False); C.solidify(o, 0.006, 0); P.append(o)
        for yy, zz in ((-0.09, 0.4405), (0.262, 0.71)):                                                              # a stitched seam across each pad
            P.append(tube('st', [(x0 - 0.24, yy - 0.03 * 0.84 * (zz > 0.5) - 0.0, zz + 0.012 * (zz < 0.5)), (x0, yy, zz + 0.001), (x0 + 0.24, yy - 0.03 * 0.84 * (zz > 0.5), zz + 0.012 * (zz < 0.5))], radius=0.0022, mat=M['black'], res=5, bevel_res=1))
    for k in range(n + 1):
        x = -L / 2 + w * k
        P.append(tube('am', [(x, 0.05, 0.31), (x, 0.1, 0.45), (x, 0.09, 0.6), (x, 0.0, 0.642), (x, -0.19, 0.642)], radius=0.015, mat=M['steel'], res=8, bevel_res=4)); P.append(soft(M, 'black', (0.06, 0.28, 0.026), (x, -0.07, 0.663), 0.011, 0.03))
        if 0 < k < n and k % 2:
            P.append(soft(M, 'steel', (0.05, 0.05, 0.09), (x, -0.13, 0.6), 0.01, 0.02)); P += [box(M, 'cyan', (0.002, 0.014, 0.006), (x + 0.0255, -0.13, 0.585 + q * 0.03), 0.0005, 1) for q in (0, 1)]
    return P, 'gate seats', {'origin': (0, 0, 0)}


def b_gate():
    """a gate desk: a curved walnut podium with a stone top, two screens, the boarding-pass reader on its post, the gate's sign above on two posts"""
    M, P = Lz(), []
    def fr(u, o): a = u * 0.62; r = 1.75; return ((r + o) * math.sin(a), r - (r + o) * math.cos(a))
    def band(z0, z1, o0, o1, m, k=1.0, r=0.008):
        P.append(loft('b', [[(*fr(u * k, o), z) for o, z in ((o1 - r, z0), (o1, z0 + r), (o1, z1 - r), (o1 - r, z1), (o0 + r, z1), (o0, z1 - r), (o0, z0 + r), (o0 + r, z0))] for u in [-1 + 2 * i / 44 for i in range(45)]], M[m], cap_start=True, cap_end=True, smooth=False))
    band(0, 0.09, -0.4, -0.05, 'black'); band(0.09, 0.102, -0.09, -0.035, 'lit'); band(0.105, 1.06, -0.1, -0.03, 'royal'); band(1.06, 1.105, -0.34, 0.06, 'solid', 1.02, 0.014); band(0.72, 0.755, -0.72, -0.1, 'solid'); band(0.7, 0.72, -0.7, -0.1, 'walnut', 0.99)
    for u in (-0.99, 0.99):
        x, y = fr(u, -0.38); P.append(at(C.rbox('ep', (0.035, 0.6, 0.71), (0, 0, 0.36), M['walnut'], bev=0.006), (x, y, 0), RZ(math.degrees(u * 0.62))))
    for i, ch in enumerate('EMPIRE AIR'):
        if ch != ' ':
            u = (i - 4.5) * 0.105; x, y = fr(u, -0.026); P.append(at(letters(ch, 0.15, M['gold'], (0, 0, 0), depth=0.012, bevel=0.003), (x, y, 0.62), RZ(math.degrees(u * 0.62))))
    for u in (-0.5, 0.5):
        x, y = fr(u, -0.45); P += monitor(M, x, y, 0.757, 0.48, 180 + math.degrees(u * 0.62)); x, y = fr(u, -0.62); P += keyboard(M, x, y, 0.757, 180 + math.degrees(u * 0.62))
    x, y = fr(0.02, -0.5); P += phone(M, x, y, 0.757, 180)
    for u in (-0.75, 0.75):                                                                                          # the pass scanner on the top
        x, y = fr(u, -0.1); P.append(soft(M, 'black', (0.12, 0.16, 0.09), (x, y, 1.15), 0.02, 0.03)); P.append(box(M, 'txr', (0.07, 0.05, 0.002), (x, y - 0.02, 1.196), 0.001, 1))
    return P, 'gate desk', {'origin': (0, 0, 0)}


def b_gsign(g=1):
    """the lit sign over a gate door: number, flight, where to, boarding"""
    f = [('EA 221', 'GOTHAM', '09:40', 'ON TIME'), ('EA 330', 'NEW YORK', '10:30', 'ON TIME'), ('EA 108', 'LATVERIA', '09:15', 'BOARDING'), ('IS 014', 'SAVAGE LAND', '10:05', 'ON TIME')][g - 1]
    M, P = Lz(), []
    W = 2.5
    P += [soft(M, 'steel', (W + 0.05, 0.12, 0.71), (0, 0.06, 0), 0.02, 0.1), box(M, 'boardbk', (W, 0.02, 0.66), (0, -0.005, 0), 0.004, 1), box(M, 'txy', (0.66, 0.003, 0.62), (-W / 2 + 0.35, -0.0165, 0), 0.001, 1)]
    P += [T(M, str(g), 0.5, 'boardbk', -W / 2 + 0.35, -0.045, -0.0185), T(M, 'GATE', 0.09, 'boardbk', -W / 2 + 0.35, 0.245, -0.0185)]
    P += [T(M, f[1], 0.17, 'txw', -W / 2 + 0.78, 0.17, -0.0165, True), T(M, f[0], 0.12, 'txy', -W / 2 + 0.78, -0.04, -0.0165, True), T(M, f[2], 0.12, 'txw', -W / 2 + 1.62, -0.04, -0.0165, True), T(M, f[3], 0.115, 'txg' if g == 3 else 'txw', -W / 2 + 0.78, -0.22, -0.0165, True)]
    return P, 'gate sign %d' % g, {'origin': (0, 0, 0)}


def b_gdoor():
    """the door to the jet bridge: a steel portal, two glazed leaves, the card reader, 'no re-entry'"""
    M, P = Lz(), []
    W, Hh = 2.2, 2.6
    for s in (-1, 1):
        P.append(soft(M, 'steel', (0.16, 0.24, Hh), (s * (W / 2 - 0.08), 0, Hh / 2), 0.02, 0.1))
        x = s * 0.47
        P += [box(M, 'royal', (0.92, 0.05, 0.3), (x, 0, 0.16), 0.008, 2), box(M, 'royal', (0.92, 0.05, 0.16), (x, 0, 2.27), 0.008, 2)] + [box(M, 'royal', (0.1, 0.058, 2.34), (x + q * 0.411, 0, 1.18), 0.01, 2) for q in (-1, 1)]
        P.append(box(M, 'glass', (0.74, 0.012, 1.9), (x, 0, 1.25), 0.002, 1))
        P.append(tube('pb', [(s * 0.1, -0.03, 0.95), (s * 0.1, -0.075, 0.97), (s * 0.1, -0.075, 1.33), (s * 0.1, -0.03, 1.35)], radius=0.012, mat=M['steel'], res=7, bevel_res=4))
        for z in (0.4, 1.2, 2.1):
            P.append(turned(M, 'steel', [(0, 0), (0.016, 0), (0.016, 0.11), (0, 0.11)], (s * 0.925, -0.03, z), segs=14))
        P.append(T(M, 'NO RE-ENTRY', 0.055, 'white', x, 1.58, -0.0085))
    P.append(soft(M, 'steel', (W + 0.03, 0.27, 0.25), (0, 0, Hh - 0.115), 0.02, 0.1)); P.append(box(M, 'txg', (0.6, 0.004, 0.11), (0, -0.137, Hh - 0.12), 0.001, 1)); P.append(T(M, 'BOARDING', 0.075, 'boardbk', 0, Hh - 0.12, -0.1405))
    P.append(soft(M, 'black', (0.09, 0.03, 0.14), (W / 2 - 0.08, -0.13, 1.15), 0.012, 0.03)); P.append(box(M, 'txr', (0.012, 0.004, 0.012), (W / 2 - 0.08, -0.147, 1.2), 0.001, 1))
    P.append(soft(M, 'rubber', (W - 0.32, 0.8, 0.012), (0, -0.5, 0.006), 0.004, 0.1))
    return P, 'jet bridge door', {'origin': (0, 0, 0)}


def b_carousel():
    """a baggage carousel: an oval of overlapping crescent plates round a steel island, brushed skirts, bags going round, the belt number"""
    M, P = Lz(), []
    A, R, w = 2.1, 1.05, 0.86                                                                                       # half the straight, centre-line radius, plate width
    S = 4 * A + TAU * R
    def pt(s, o):
        s %= S
        if s < 2 * A: return (-A + s, -R - o, 0.0)
        s -= 2 * A
        if s < math.pi * R: a = -math.pi / 2 + s / R; return (A + (R + o) * math.cos(a), (R + o) * math.sin(a), a + math.pi / 2)
        s -= math.pi * R
        if s < 2 * A: return (A - s, R + o, math.pi)
        s -= 2 * A; a = math.pi / 2 + s / R; return (-A + (R + o) * math.cos(a), (R + o) * math.sin(a), a + math.pi / 2)
    def ring(o0, z0, o1, z1, m, n=120):
        P.append(loft('rg', [[(*pt(S * i / n, o)[:2], z) for i in range(n)] for o, z in ((o0, z0), (o1, z1))], M[m]))
    zi, zo = 0.52, 0.40
    ring(w / 2 + 0.09, 0.0, w / 2 + 0.09, 0.36, 'steel'); ring(w / 2 + 0.09, 0.36, w / 2 + 0.06, 0.405, 'steel'); ring(w / 2 + 0.06, 0.405, w / 2 - 0.02, 0.40, 'black'); ring(w / 2 + 0.11, 0.0, w / 2 + 0.092, 0.1, 'rubber')
    n = 58                                                                                                          # the plates: each a crescent, one edge over the next
    for k in range(n):
        s0 = S * k / n; st = S / n
        rg = []
        for i in range(8):
            t = i / 7; bow = 0.07 * math.sin(math.pi * t); o = -w / 2 + w * t; z = zi + (zo - zi) * t
            rg.append([(*pt(s0 + bow, o)[:2], z + 0.012), (*pt(s0 + bow + 0.01, o)[:2], z + 0.018), (*pt(s0 + bow + st * 1.04, o)[:2], z + 0.006)])
        P.append(loft('pl', rg, M['plate'], closed=False))
    ring(-w / 2 + 0.02, zi + 0.03, -w / 2 - 0.05, zi + 0.05, 'steel'); ring(-w / 2 - 0.05, zi + 0.05, -w / 2 - 0.08, 0.86, 'solid'); ring(-w / 2 - 0.08, 0.86, -w / 2 - 0.16, 0.89, 'steel')
    P.append(loft('tp', [[(*pt(S * i / 120, -w / 2 - 0.16)[:2], 0.89) for i in range(120)], [(*pt(S * i / 120, -R + 0.05)[:2], 0.9) for i in range(120)]], M['steel'])); P.append(box(M, 'steel', (2 * A, 0.11, 0.012), (0, 0, 0.894), 0.003, 1))
    r = R0(7)
    for k, (m, kind) in enumerate((('teal2', 'c'), ('olive', 'd'), ('rose', 'c'), ('black', 'c'), ('orange', 'c'), ('royal', 'd'), ('silver', 'c'), ('red', 'c'))):
        s = S * (k + 0.35 + r.uniform(-.14, .14)) / 8; x, y, a = pt(s, 0.02)
        Q = duffel(M, m, 0.62, 0.15) if kind == 'd' else case(M, m, 0.42, 0.26, 0.6, handle=False, lying=True, st=0.12)
        tilt = math.degrees(math.atan2(zi - zo, w)); rz = math.degrees(a) + r.uniform(-25, 25) + (90 if k % 3 == 0 else 0)
        P += [at(q, (x, y, 0.478), RZ(math.degrees(a)) @ RX(tilt) @ RZ(rz - math.degrees(a))) for q in Q]
    for s in (-1, 1):                                                                                               # the sign on its two posts, read from both sides
        P.append(pipe(M, 'steel', [(s * 0.7, 0, 0.88), (s * 0.7, 0, 2.55)], 0.028)); P.append(turned(M, 'steel', [(0, 0), (0.07, 0), (0.07, 0.014), (0.03, 0.03), (0, 0.03)], (s * 0.7, 0, 0.895), segs=24))
    P.append(soft(M, 'steel', (2.1, 0.12, 0.62), (0, 0, 2.72), 0.02, 0.1))
    for rz in (0, 180):
        Q = [box(M, 'boardbk', (2.02, 0.006, 0.54), (0, -0.062, 0), 0.001, 1), box(M, 'txy', (0.5, 0.003, 0.5), (-0.74, -0.067, 0), 0.001, 1), T(M, '1', 0.4, 'boardbk', -0.74, 0.0, -0.0695), T(M, 'BAGGAGE', 0.11, 'txy', -0.4, 0.15, -0.066, True), T(M, 'EA 109  LATVERIA', 0.1, 'txw', -0.4, -0.02, -0.066, True), T(M, 'EA 222  GOTHAM', 0.1, 'txw', -0.4, -0.17, -0.066, True)]
        P += [at(q, (0, 0, 2.72), RZ(rz)) for q in Q]
    return P, 'baggage carousel', {'origin': (0, 0, 0)}


def b_trolley(n=5):
    """nested luggage trolleys: tube frames, wire baskets, a brake bar, small wheels"""
    M, P = Lz(), []
    for k in range(n):
        y = k * 0.24
        for s in (-1, 1):
            P.append(tube('fr', [(s * 0.2, y - 0.52, 0.17), (s * 0.27, y - 0.1, 0.17), (s * 0.29, y + 0.33, 0.18), (s * 0.285, y + 0.42, 0.24), (s * 0.27, y + 0.5, 0.6), (s * 0.26, y + 0.55, 0.96), (s * 0.24, y + 0.57, 1.02)], radius=0.014, mat=M['steel'], res=8, bevel_res=3))
            for yy, xx in ((-0.46, 0.18), (0.32, 0.29)):
                P += [at(turned(M, 'rubber', [(0, -0.017), (0.055, -0.017), (0.062, -0.01), (0.062, 0.01), (0.055, 0.017), (0, 0.017)], (0, 0, 0), RY(90), 22), (s * xx, y + yy, 0.062)), box(M, 'steel', (0.006, 0.03, 0.1), (s * (xx + 0.024), y + yy, 0.11), 0.002, 1)]
        P.append(tube('hb', [(-0.24, y + 0.57, 1.02), (0, y + 0.585, 1.025), (0.24, y + 0.57, 1.02)], radius=0.018, mat=M['black'], res=6, bevel_res=4)); P.append(tube('br', [(-0.24, y + 0.6, 0.97), (0, y + 0.62, 0.965), (0.24, y + 0.6, 0.97)], radius=0.01, mat=M['red'], res=6, bevel_res=3))
        for j in range(5):
            P.append(pipe(M, 'steel', [(-0.21 - 0.018 * j, y - 0.44 + j * 0.17, 0.18), (0.21 + 0.018 * j, y - 0.44 + j * 0.17, 0.18)], 0.008))
        for z in (0.74, 0.8, 0.86):
            P.append(tube('bk', [(-0.265, y + 0.53, z), (-0.24, y + 0.34, z - 0.02), (0.24, y + 0.34, z - 0.02), (0.265, y + 0.53, z)], radius=0.005, mat=M['steel'], res=5, bevel_res=2))
        for j in range(7):
            P.append(pipe(M, 'steel', [(-0.23 + j * 0.0767, y + 0.34, 0.72), (-0.23 + j * 0.0767, y + 0.34, 0.845)], 0.004))
        P.append(at(softbox('ad', (0.44, 0.008, 0.2), radius=0.003, step=0.06, mat=M['royal']), (0, y + 0.51, 0.62), RX(-8)))
    P.append(at(letters('EMPIRE', 0.09, M['white'], (0, 0, 0), depth=0.002, bevel=0.0), (0, 0.503, 0.62), RX(-8)))
    return P, 'luggage trolleys', {'origin': (0, 0, 0)}


def b_bags():
    """somebody's luggage, left standing by a seat"""
    M, P = Lz(), []
    P += move(case(M, 'royal', 0.46, 0.28, 0.68), 0, 0, 0, 8); P += move(case(M, 'rose', 0.36, 0.22, 0.48), 0.5, -0.1, 0, -14); P += move(duffel(M, 'olive', 0.55, 0.14), -0.1, -0.44, 0, 6)
    return P, 'luggage', {'origin': (0, 0, 0)}


def cup(M, x, y, z, s=1.0):
    return [turned(M, 'paper', [(0, 0), (0.028 * s, 0), (0.04 * s, 0.1 * s), (0, 0.1 * s)], (x, y, z), segs=22), turned(M, 'walnut', [(0.0315 * s, 0.024 * s), (0.0335 * s, 0.026 * s), (0.0385 * s, 0.07 * s), (0.0365 * s, 0.071 * s)], (x, y, z), segs=22), turned(M, 'black', [(0, 0.1 * s), (0.042 * s, 0.1 * s), (0.042 * s, 0.106 * s), (0.034 * s, 0.114 * s), (0, 0.112 * s)], (x, y, z), segs=22)]


def b_cafe():
    """the coffee bar: walnut slats under a stone top, a pastry case, a two-group espresso machine, grinder, cups, menu boards on the back wall"""
    M, P = Lz(), []
    W = 4.0
    P += [box(M, 'black', (W - 0.08, 0.62, 0.1), (0, 0.02, 0.05), 0.01, 2), box(M, 'lit', (W - 0.06, 0.64, 0.01), (0, 0.02, 0.106), 0.002, 1), soft(M, 'walnut', (W, 0.7, 0.86), (0, 0.02, 0.545), 0.04, 0.08)]
    for k in range(72):
        P.append(C.rbox('sl', (0.028, 0.026, 0.82), (-W / 2 + 0.05 + k * (W - 0.1) / 71, -0.34, 0.545), M['walnut'], bev=0.007, segs=2))
    P.append(soft(M, 'solid', (W + 0.1, 0.82, 0.045), (0, 0, 1.0), 0.018, 0.08))
    # pastry case: bent glass, two shelves of things
    x0, x1 = -1.9, -0.55
    prof = [(-0.36, 1.03), (-0.36, 1.25), (-0.33, 1.38), (-0.24, 1.46), (-0.1, 1.48), (0.22, 1.48)]
    P.append(loft('gl', [[(x, y, z) for y, z in prof] for x in (x1, x0)], M['glass'], closed=False)); C.solidify(P[-1], 0.006, 0)
    for x in (x0, x1):
        P.append(soft(M, 'steel', (0.02, 0.6, 0.03), (x, -0.06, 1.035), 0.005, 0.06)); P.append(tube('ge', [(x, y, z) for y, z in prof], radius=0.007, mat=M['steel'], res=5, bevel_res=2, smooth_path=False))
    P.append(box(M, 'glass', (x1 - x0, 0.42, 0.008), ((x0 + x1) / 2, 0.0, 1.25), 0.002, 1)); P.append(box(M, 'lit', (x1 - x0 - 0.04, 0.02, 0.012), ((x0 + x1) / 2, 0.16, 1.466), 0.003, 1))
    r = R0(3)
    for z in (1.027, 1.257):
        for i in range(6):
            for j in range(3 if z < 1.2 else 2):
                x, y, kd = x0 + 0.14 + i * 0.21, -0.22 + j * 0.15, (i // 2 + (z > 1.2) * 1) % 3
                if kd == 0:                                                                                         # croissant
                    pts = [(0.075 * math.sin(a), 0.045 - 0.075 * math.cos(a) * 0.8, 0.03 + 0.004 * math.sin(a * 9)) for a in [-1.35 + 2.7 * q / 24 for q in range(25)]]
                    rg = [[(px, py + (0.006 + 0.026 * math.sin(math.pi * (q + 0.6) / 25.2) * (1 + 0.1 * math.sin(q * 1.6))) * math.cos(a), pz + (0.006 + 0.024 * math.sin(math.pi * (q + 0.6) / 25.2) * (1 + 0.1 * math.sin(q * 1.6))) * math.sin(a)) for a in [TAU * w / 12 for w in range(12)]] for q, (px, py, pz) in enumerate(pts)]
                    P += move([loft('cr', rg, M['manila'], cap_start=True, cap_end=True)], x, y, z, r.uniform(-20, 20))
                elif kd == 1:                                                                                       # muffin
                    P.append(turned(M, 'paper', [(0, 0), (0.027, 0), (0.036, 0.045), (0, 0.045)], (x, y, z), segs=20)); P.append(turned(M, 'oak', [(0.034, 0.04), (0.046, 0.046), (0.046, 0.058), (0.034, 0.077), (0.014, 0.088), (0, 0.09)], (x, y, z), segs=22))
                else:                                                                                               # doughnut
                    P.append(turned(M, 'manila', [(0.016, 0.018), (0.022, 0.004), (0.036, 0.001), (0.049, 0.008), (0.053, 0.02)], (x, y, z), segs=26)); P.append(turned(M, ['pink', 'walnut'][i % 2], [(0.0535, 0.02), (0.049, 0.034), (0.036, 0.041), (0.022, 0.034), (0.016, 0.018)], (x, y, z), segs=26))
    # espresso machine
    x = 0.75
    P += [soft(M, 'steel', (0.74, 0.5, 0.2), (x, 0.08, 1.4), 0.03, 0.05), soft(M, 'steel', (0.7, 0.3, 0.34), (x, 0.17, 1.2), 0.02, 0.06), soft(M, 'steel', (0.74, 0.5, 0.06), (x, 0.06, 1.06), 0.012, 0.06), box(M, 'black', (0.64, 0.26, 0.006), (x, -0.04, 1.092), 0.001, 1), soft(M, 'royal', (0.6, 0.012, 0.09), (x, -0.172, 1.43), 0.004, 0.05), T(M, 'EMPIRE COFFEE', 0.045, 'white', x, 1.43, -0.1795)]
    for s in (-1, 1):
        gx = x + s * 0.17
        P.append(turned(M, 'steel', [(0, 0), (0.036, 0), (0.038, 0.05), (0.044, 0.06), (0.044, 0.085), (0, 0.085)], (gx, -0.06, 1.225), segs=26)); P.append(tube('pf', [(gx, -0.09, 1.245), (gx, -0.15, 1.243), (gx, -0.24, 1.232)], radius=0.011, mat=M['black'], res=6, bevel_res=4)); P += cup(M, gx, -0.05, 1.095, 0.75)
        P.append(tube('sw', [(x + s * 0.33, -0.1, 1.33), (x + s * 0.345, -0.17, 1.28), (x + s * 0.34, -0.18, 1.12)], radius=0.005, mat=M['steel'], res=8, bevel_res=3))
        P += [turned(M, 'black', [(0, 0), (0.02, 0), (0.018, 0.02), (0, 0.02)], (x + s * 0.3, -0.172, 1.35), RX(90), 18)]
    for i in range(6):
        for j in range(3):
            P.append(turned(M, 'white', [(0, 0), (0.024, 0), (0.035, 0.05), (0.032, 0.05), (0.022, 0.004), (0, 0.004)], (x - 0.27 + i * 0.108, 0.0 + j * 0.1, 1.502), segs=18))
    P += [turned(M, 'black', [(0, 0), (0.08, 0), (0.08, 0.03), (0.065, 0.05), (0.065, 0.26), (0.08, 0.28), (0, 0.28)], (1.36, 0.12, 1.022), segs=30), turned(M, 'glass', [(0.03, 0), (0.09, 0.12), (0.09, 0.2), (0, 0.205)], (1.36, 0.12, 1.302), segs=30), turned(M, 'walnut', [(0, 0.0), (0.028, 0.0), (0.08, 0.105), (0, 0.115)], (1.36, 0.12, 1.306), segs=24)]
    P += monitor(M, 0.02, 0.12, 1.022, 0.36, 180); P.append(soft(M, 'black', (0.08, 0.15, 0.03), (0.02, -0.25, 1.045), 0.01, 0.02))
    for k in range(3):
        for j in range(3):
            P += cup(M, 1.7 + (j % 2) * 0.09, -0.2 + k * 0.09, 1.022 + (j // 2) * 0.0, 0.85) if j < 2 else []
    # the back wall: tiles, a shelf with bags of beans and bottles, three lit menus
    P += [box(M, 'walnut', (W, 0.05, 2.7), (0, 1.55, 1.35), 0.006, 2), soft(M, 'solid', (W, 0.5, 0.04), (0, 1.3, 0.92), 0.014, 0.08), soft(M, 'royal', (W, 0.46, 0.86), (0, 1.3, 0.47), 0.02, 0.08), soft(M, 'walnut', (W - 0.3, 0.24, 0.035), (0, 1.42, 1.5), 0.008, 0.08), box(M, 'lit', (W - 0.34, 0.015, 0.01), (0, 1.33, 1.478), 0.003, 1)]
    for k in range(6):
        P.append(box(M, 'steel', (0.12, 0.012, 0.012), (-W / 2 + W * (k + 0.5) / 6, 1.06, 0.78), 0.004, 2)); P.append(box(M, 'black', (0.004, 0.002, 0.8), (-W / 2 + W * (k + 1) / 6, 1.069, 0.47), 0.0005, 1))
    for k in range(17):
        x = -1.65 + k * 0.205
        if k % 3 < 2:
            P.append(soft(M, ['black', 'manila', 'royal'][k // 3 % 3], (0.11, 0.075, 0.2), (x, 1.42, 1.62), 0.016, 0.025)); P.append(box(M, 'paper', (0.07, 0.003, 0.06), (x, 1.381, 1.61), 0.001, 1))
        else:
            P.append(turned(M, ['orange', 'olive', 'glass'][k // 3 % 3], [(0, 0), (0.034, 0), (0.036, 0.01), (0.036, 0.15), (0.013, 0.2), (0.013, 0.24), (0, 0.24)], (x, 1.42, 1.518), segs=20))
    for k, (h, L) in enumerate((('COFFEE', ('Espresso  3.25', 'Cappuccino  4.75', 'Cold brew  5.00', 'Mocha  5.25')), ('EMPIRE COFFEE', ('Fresh all day', 'Beans roasted downtown')), ('FOOD', ('Croissant  3.95', 'Muffin  3.75', 'Breakfast wrap  8.50', 'Doughnut  2.95')))):
        x = (k - 1) * 1.3
        P += [soft(M, 'black', (1.2, 0.04, 0.66), (x, 1.5, 2.27), 0.01, 0.08), box(M, 'boardbk', (1.15, 0.004, 0.61), (x, 1.479, 2.27), 0.001, 1), T(M, h, 0.1, 'txy', x, 2.47, 1.4765)] + [T(M, t, 0.06, 'txw', x, 2.34 - i * 0.092, 1.4765) for i, t in enumerate(L)]
    return P, 'coffee bar', {'origin': (0, 0, 0)}


def b_shop():
    """a newsstand unit: sloped racks of magazines and papers over drawers, snacks and drinks above, a lit header"""
    M, P = Lz(), []
    W = 2.4
    P += [soft(M, 'royal', (W, 0.6, 0.62), (0, 0.0, 0.36), 0.02, 0.08), box(M, 'black', (W - 0.06, 0.54, 0.06), (0, 0.02, 0.03), 0.005, 1), box(M, 'solid', (W, 0.03, 2.35), (0, 0.29, 1.175), 0.005, 2)] + [soft(M, 'royal', (0.035, 0.6, 2.35), (s * (W / 2 - 0.017), 0, 1.175), 0.01, 0.09) for s in (-1, 1)]
    for k in range(4):
        x = (k - 1.5) * (W - 0.1) / 4
        P.append(soft(M, 'royal', ((W - 0.1) / 4 - 0.02, 0.03, 0.5), (x, -0.3, 0.36), 0.012, 0.08)); P.append(tube('dh', [(x - 0.1, -0.312, 0.54), (x - 0.095, -0.345, 0.54), (x + 0.095, -0.345, 0.54), (x + 0.1, -0.312, 0.54)], radius=0.007, mat=M['steel'], res=6, bevel_res=3))
    ms = ['red', 'txw', 'teal2', 'orange', 'yellow', 'rose', 'navy', 'white', 'olive', 'manila']; r = R0(21)
    for row in range(3):
        z, y = 0.78 + row * 0.23, -0.2 + row * 0.15
        P.append(at(C.rbox('rk', (W - 0.08, 0.012, 0.3), (0, 0, 0), M['steel'], bev=0.003, segs=1), (0, y + 0.03, z + 0.06), RX(-22))); P.append(box(M, 'steel', (W - 0.08, 0.03, 0.02), (0, y - 0.045, z - 0.075), 0.005, 2))
        for k in range(10):
            x = -W / 2 + 0.16 + k * 0.231; m = ms[(k * 3 + row * 4) % 10]; m = 'white' if m == 'txw' else m
            Q = [C.rbox('mg', (0.2, 0.012, 0.27), (0, 0, 0), M['paper'], bev=0.001, segs=1), C.rbox('mc', (0.2, 0.0012, 0.27), (0, -0.007, 0), M[m], bev=0.0004, segs=1), T(M, ('EMPIRE', 'MONEY', 'STYLE', 'WORLD', 'HOOPS', 'BUILD', 'SPEED', 'FAITH', 'CHEF', 'TRAVEL')[(k + row) % 10], 0.036, 'black' if m in ('white', 'yellow', 'manila') else 'white', 0, 0.105, -0.0082), C.rbox('ph', (0.15, 0.0008, 0.13), (0, -0.0079, -0.01), M[('skin', 'grey', 'blue', 'map')[(k + row) % 4]], bev=0.0003, segs=1)]
            P += [at(q, (x, y + 0.012, z + 0.068), RZ(0) @ RX(-22)) for q in Q]
    for s, z in enumerate((1.5, 1.82)):
        P.append(soft(M, 'steel', (W - 0.07, 0.34, 0.018), (0, 0.11, z), 0.005, 0.08)); P.append(box(M, 'lit', (W - 0.1, 0.012, 0.01), (0, -0.05, z - 0.014), 0.003, 1))
        for k in range(17):
            x = -W / 2 + 0.12 + k * 0.135
            for j in range(2):
                if s: P += [turned(M, ('glass', 'orange', 'red', 'txw')[k // 4 % 4] if k // 4 % 4 != 3 else 'glass', [(0, 0), (0.03, 0), (0.032, 0.008), (0.031, 0.06), (0.032, 0.12), (0.013, 0.17), (0.013, 0.195), (0, 0.195)], (x, 0.0 + j * 0.1, z + 0.009), segs=16), turned(M, 'blue', [(0.0325, 0.05), (0.033, 0.052), (0.033, 0.1), (0.0325, 0.102)], (x, 0.0 + j * 0.1, z + 0.009), segs=16)]
                else: P.append(at(softbox('sn', (0.115, 0.045, 0.17), radius=0.02, step=0.022, mat=M[('red', 'yellow', 'teal2', 'olive', 'blue')[k // 3 % 5]]), (x, 0.0 + j * 0.09, z + 0.095), RX(-5)))
    P += [soft(M, 'royal', (W, 0.42, 0.26), (0, 0.09, 2.28), 0.02, 0.08), letters('NEWS & SNACKS', 0.13, M['txw'], (0, -0.124, 2.28), depth=0.01, bevel=0.001, spacing=1.1)]
    return P, 'newsstand', {'origin': (0, 0, 0)}


def b_way(n=0):
    """a hanging wayfinding sign, black on yellow, the arrow and the symbol cut like the real ones"""
    L = [('GATES 1-4', 1), ('BAGGAGE CLAIM', -1), ('CHECK-IN', -1), ('SECURITY', 1)][n]
    M, P = Lz(), []
    W = 2.6
    P += [soft(M, 'black', (W, 0.12, 0.42), (0, 0, 0), 0.02, 0.09)]
    for rz in (0, 180):
        d = L[1] if rz == 0 else -L[1]
        ax = d * (W / 2 - 0.25)
        ar = [(0.13, 0), (0.0, 0.115), (0.0, 0.045), (-0.13, 0.045), (-0.13, -0.045), (0.0, -0.045), (0.0, -0.115)]
        me = C.mesh_obj('ar', [(ax + d * a, -0.0665, b) for a, b in ar], [tuple(range(7))[::(-1 if d > 0 else 1)]], M['boardbk'])
        Q = [box(M, 'signy', (W - 0.06, 0.004, 0.36), (0, -0.0615, 0), 0.001, 1), me, T(M, L[0], 0.17, 'boardbk', -d * 0.2, 0, -0.0665)]
        P += [at(q, (0, 0, 0), RZ(rz)) for q in Q]
    for s in (-1, 1):
        P.append(pipe(M, 'steel', [(s * 0.95, 0, 0.2), (s * 0.95, 0, 0.75)], 0.012)); P.append(turned(M, 'steel', [(0, 0), (0.045, 0), (0.045, 0.012), (0, 0.016)], (s * 0.95, 0, 0.74), segs=20))
    return P, 'sign: ' + L[0].lower(), {'origin': (0, 0, 0)}


def b_plane():
    """a model of the flagship on a brass stand, for the middle of the hall"""
    M, P = Lz(), []
    r, L = 0.19, 3.0
    def rad(t):
        return r * (max(0.02, 1 - (1 - min(1, t / 0.12)) ** 2) ** 0.5 if t < 0.12 else 1 if t < 0.68 else max(0.06, 1 - ((t - 0.68) / 0.32) ** 1.6 * 0.93))
    up = lambda t: 0.1 * max(0, (t - 0.68) / 0.32) ** 1.4
    B = [[(rad(t) * math.cos(a), -L / 2 + L * t, up(t) + rad(t) * math.sin(a) - (0.03 * (1 - t / 0.12) ** 2 if t < 0.12 else 0)) for a in [TAU * j / 36 for j in range(36)]] for t in [0, 0.006, 0.02, 0.045, 0.08, 0.12, 0.3, 0.5, 0.68, 0.76, 0.84, 0.92, 0.98, 1]]
    P.append(loft('fu', B, M['solid'], cap_start=True, cap_end=True))
    def wing(root, tip, m, th=0.11):
        rg = []
        for k in range(9):
            t = k / 8; (x0, y0, z0, c0), (x1, y1, z1, c1) = root, tip; x, y, z, c = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, z0 + (z1 - z0) * t ** 1.4, c0 + (c1 - c0) * t ** 0.8
            f = [(0, 0), (.02, .16), (.1, .34), (.3, .5), (.6, .36), (1, 0), (.6, -.16), (.3, -.24), (.1, -.2), (.02, -.1)]
            rg.append([(x, y + u * c, z + v * th * c) if abs(x1 - x0) > 0.1 else (x + v * th * c, y + u * c, z) for u, v in f])
        P.append(loft('wg', rg, M[m], cap_start=True, cap_end=True))
    for s in (-1, 1):
        wing((s * 0.1, -0.42, -0.1, 0.72), (s * 1.42, 0.45, 0.08, 0.17), 'solid'); wing((s * 0.04, 1.16, 0.1, 0.34), (s * 0.55, 1.44, 0.15, 0.13), 'solid')
        P.append(turned(M, 'royal', [(0.0, 0.0), (0.075, 0.0), (0.094, 0.05), (0.096, 0.2), (0.07, 0.34), (0.04, 0.4), (0, 0.46)], (s * 0.5, -0.36, -0.17), RX(-90), 30)); P.append(turned(M, 'black', [(0, 0.012), (0.074, -0.001)], (s * 0.5, -0.362, -0.17), RX(-90), 30)); P.append(soft(M, 'solid', (0.02, 0.3, 0.09), (s * 0.5, -0.14, -0.08), 0.008, 0.04))
        for k in range(26):
            t = 0.16 + k * 0.021; P.append(at(softbox('wn', (0.006, 0.02, 0.028), radius=0.0025, step=0.01, mat=M['boardbk']), (s * r * 0.985, -L / 2 + L * t, 0.045)))
    wing((0, 0.98, 0.17, 0.46), (0, 1.42, 0.72, 0.22), 'royal', 0.09)
    P.append(at(letters('EMPIRE', 0.13, M['royal'], (0, 0, 0), depth=0.002, bevel=0.0), (r * 0.97, -0.55, 0.1), RZ(90) @ RX(-28))); P.append(at(letters('EMPIRE', 0.13, M['royal'], (0, 0, 0), depth=0.002, bevel=0.0), (-r * 0.97, -0.55, 0.1), RZ(-90) @ RX(-28)))
    P = [at(p, (0, 0, 1.75), RZ(0) @ RX(-7)) for p in P]
    P.append(tube('sd', [(0, 0.05, 0.62), (0, 0.05, 1.1), (0, 0.02, 1.58)], radius=0.028, mat=M['gold'], res=10, bevel_res=5))
    P.append(turned(M, 'walnut', [(0, 0), (0.62, 0), (0.64, 0.02), (0.64, 0.1), (0.56, 0.14), (0.5, 0.2), (0.48, 0.5), (0.54, 0.56), (0.56, 0.6), (0.54, 0.625), (0, 0.63)], (0, 0.05, 0), segs=56)); P.append(turned(M, 'gold', [(0.09, 0.0), (0.09, 0.02), (0.04, 0.05), (0.028, 0.09)], (0, 0.05, 0.625), segs=30))
    P.append(at(letters('THE FLAGSHIP', 0.07, M['gold'], (0, 0, 0), depth=0.006, bevel=0.001), (0, -0.442, 0.36)))
    return P, 'model airliner on a stand', {'origin': (0, 0, 0)}


def shape(M, col, pts, d):
    """one cut-paper layer of a poster: an outline in the picture's plane, d in front of the backing (faces -Y)"""
    a = sum(pts[i][0] * pts[(i + 1) % len(pts)][1] - pts[(i + 1) % len(pts)][0] * pts[i][1] for i in range(len(pts)))
    k = tuple(range(len(pts))) if a > 0 else tuple(range(len(pts)))[::-1]
    if col not in D.MAKE:
        c = tuple(int(col[j:j + 2], 16) / 255 for j in (1, 3, 5)); D.MAKE[col] = lambda: flat('ap_ink_' + col[1:], tuple(v ** 2.2 for v in c), 0.7)
    return C.mesh_obj('sh', [(x, -0.02 - d, z) for x, z in pts], [k], M[col])


def b_poster(n=0):
    """a framed travel poster in cut layers: Latveria, Gotham Heights, the Savage Land, Empire City"""
    M, P = Lz(), []; W, H2 = 1.35, 1.95; r = R0(n + 3); w, h = W / 2, H2
    circ = lambda x, z, q, m=40: [(x + q * math.cos(TAU * i / m), z + q * math.sin(TAU * i / m)) for i in range(m)]
    def ridge(z, amp, seed, base=0.36, m=46):
        q = R0(seed); f = [(q.uniform(1, 9), q.uniform(0, 6), q.uniform(.3, 1)) for _ in range(6)]
        top = [(-w + W * i / m, z + amp * sum(g * math.sin(a * (i / m) * 3 + b) for a, b, g in f) / 3 + q.uniform(-1, 1) * amp * .06) for i in range(m + 1)]
        return [(-w, base), (w, base)] + top[::-1]
    for b in (0, h): P.append(box(M, 'walnut', (W + .02, .046, .05), (0, -0.02, b), 0.004, 2))
    for s in (-1, 1): P.append(box(M, 'walnut', (.05, .05, h + .05), (s * (w + .025), -0.02, h / 2), 0.004, 2))
    P.append(box(M, 'boardbk', (W, 0.012, h), (0, -0.008, h / 2), 0.001, 1))
    name, line, sky, sun, inks = [('LATVERIA', 'FLY EMPIRE AIR', '#e9b872', '#f7e3b0', ['#8fa3a0', '#4f7a6c', '#234a43']), ('GOTHAM', 'HOLD ON TO YOUR HAT', '#27365e', '#f2e6b8', ['#3f5488', '#1b2747', '#0b1022']),
        ('SAVAGE LAND', 'BRING GOOD SHOES', '#f29a5c', '#ffe0a3', ['#c8603f', '#4c7a3c', '#1d4a2e']), ('EMPIRE CITY', 'WELCOME HOME', '#8cc5dc', '#fff4cf', ['#5e93b8', '#2f5f92', '#16305c'])][n]
    P.append(shape(M, sky, [(-w, 0), (w, 0), (w, h), (-w, h)], 0))
    for i in range(3): P.append(shape(M, sun if i == 0 else sky, circ(.22 if n % 2 else -.2, 1.42, [.27, 0.001, 0.001][i]), .001 + i * .0004))
    P.append(shape(M, inks[0], ridge(1.0, .16, n * 7 + 1), .003))
    if n == 0:      # the castle on its crag
        P.append(shape(M, inks[1], ridge(.84, .12, 5), .0045))
        c = [(-.16, .5), (.5, .5), (.5, 1.08), (.46, 1.08), (.41, 1.26), (.36, 1.08), (.32, 1.08), (.32, 1.2), (.27, 1.2), (.27, 1.42), (.29, 1.42), (.2, 1.72), (.11, 1.42), (.13, 1.42), (.13, 1.18), (.06, 1.18), (.06, 1.3), (.07, 1.3), (0, 1.52), (-.07, 1.3), (-.06, 1.3), (-.06, 1.02), (-.16, 1.02)]
        P.append(shape(M, inks[2], c, .006)); P += [shape(M, sun, [(x - .012, z), (x + .012, z), (x + .012, z + .05), (x, z + .068), (x - .012, z + .05)], .0072) for x, z in ((.2, 1.3), (.2, 1.0), (0, 1.12), (.41, .95), (.3, .95))]
        P.append(shape(M, inks[1], ridge(.62, .1, 9), .008)); P.append(shape(M, inks[2], ridge(.47, .06, 12), .0095))
    elif n == 2:    # a volcano, a long neck over the trees, ferns
        P.append(shape(M, inks[0], [(-.6, .7), (.05, .7), (-.18, 1.2), (-.24, 1.23), (-.3, 1.2), (-.36, 1.22)], .0045)); P.append(shape(M, inks[1], ridge(.72, .1, 4), .006))
        body = [(-.05, .5), (-.02, .78), (.1, .9), (.24, .92), (.33, 1.02), (.37, 1.2), (.36, 1.38), (.3, 1.45), (.2, 1.44), (.17, 1.48), (.24, 1.53), (.36, 1.53), (.43, 1.45), (.45, 1.25), (.46, 1.02), (.56, .9), (.6, .74), (.6, .5)]
        P.append(shape(M, inks[2], body, .0075)); P.append(shape(M, sun, circ(.27, 1.495, .011, 14), .0088)); P.append(shape(M, inks[1], ridge(.55, .08, 21), .009))
        for k in range(9):
            x = -.62 + k * .155; hh = r.uniform(.12, .24); P += [shape(M, inks[2], [(max(-w, min(w, a)), b) for a, b in ((x, .36), (x + q * hh * .5, .37 + hh), (x + q * hh * .95, .37 + hh * .85), (x + q * hh * .55, .37 + hh * .75))], .010 + k * 1e-4) for q in (-1, 1)]
    else:           # a skyline: two ranks of towers, windows lit
        for rank, (ink, top, d) in enumerate(((inks[1], 1.2, .0045), (inks[2], .9, .0065))):
            x = -w; o = [(-w, .36)]
            while x < w - .02:
                ww = min(r.uniform(.09, .17), w - x); t = top + r.uniform(-.2, .2) + (.38 if abs(x + ww / 2 + .2) < .09 and rank == 0 else 0); k = r.random()
                o += [(x, t), (x + ww * .25, t), (x + ww * .25, t + .05), (x + ww * .46, t + .07), (x + ww * .5, t + .2), (x + ww * .54, t + .07), (x + ww * .75, t + .05), (x + ww * .75, t), (x + ww, t)] if k < .4 else [(x, t), (x + ww * .5, t + .09), (x + ww, t)] if k < .55 else [(x, t), (x + ww, t)]
                for a in range(int(ww / .032) - 1):
                    for b in range(int((t - .45) / .06)):
                        if r.random() < .42: xx = x + .02 + a * .032; zz = .44 + b * .06; P.append(shape(M, sun, [(xx, zz), (xx + .013, zz), (xx + .013, zz + .028), (xx, zz + .028)], d + .0012))
                x += ww
            P.append(shape(M, ink, o + [(w, .36)], d))
    P.append(shape(M, inks[2], [(-w, 0), (w, 0), (w, .36), (-w, .36)], .012))
    pl = [(-.3, 0), (-.27, .02), (.2, .035), (.27, .11), (.31, .11), (.28, .03), (.34, .01), (.3, -.012), (.1, -.022), (.16, -.12), (.12, -.12), (-.05, -.024), (-.27, -.02)]
    P.append(shape(M, '#f7f4ea', [(x * .8 - .28 * (1 if n % 2 else -1), z * .8 + 1.78) for x, z in pl], .004))
    P.append(T(M, name, .15 if len(name) < 9 else .125, sun, 0, .19, -0.0325)); P.append(T(M, line, .052, '#f7f4ea', 0, .085, -0.0325))
    P.append(at(C.rbox('gl', (.001, .001, .001), (0, 0, 0), M['boardbk'], bev=.0002, segs=1), (0, -.03, .5)))
    return P, 'travel poster: ' + name.lower(), {'origin': (0, 0, 0)}


def b_panel():
    """a fluted walnut wall panel with a brass rail and a stone plinth, 3 m wide"""
    M, P = Lz(), []; W, H2 = 3.0, 3.0
    P.append(box(M, 'black', (W, 0.02, H2 - .1), (0, -0.01, H2 / 2), 0.002, 1)); P.append(soft(M, 'solid', (W + .02, .09, .16), (0, -.045, .08), .008, .02))
    for k in range(40):
        x = -W / 2 + .0375 + k * .075; o = [(x - .026, -.02), (x - .026, -.05), (x - .018, -.062), (x + .018, -.062), (x + .026, -.05), (x + .026, -.02)]
        P.append(loft('fl', [[(a, b, z) for a, b in o] for z in (.16, H2 - .06)], M['walnut'], cap_start=True, cap_end=True, smooth=False))
    P.append(soft(M, 'walnut', (W + .02, .085, .06), (0, -.0425, H2 - .03), .006, .015))
    P.append(pipe(M, 'gold', [(-W / 2, -.075, 1.05), (W / 2, -.075, 1.05)], .012))
    return P, 'fluted walnut wall panel', {'origin': (0, 0, 0)}


def b_club():
    """the Crown Club's name in brass with its crown"""
    M, P = Lz(), []
    P.append(at(letters('CROWN CLUB', .26, M['gold'], (0, 0, 0), depth=.02, bevel=.002), (0, -.03, .05)))
    for pts in ([(-.3, 0), (.3, 0), (.33, .15), (-.33, .15)], [(-.33, .149), (-.17, .149), (-.36, .3)], [(-.17, .149), (.17, .149), (0, .38)], [(.17, .149), (.33, .149), (.36, .3)]):
        P.append(loft('cr', [[(x, y, z + .5) for x, z in pts] for y in (-.012, -.05)], M['gold'], cap_start=True, cap_end=True, smooth=False))
    for x, z in ((-.36, .32), (0, .4), (.36, .32)): P.append(turned(M, 'gold', [(0, -.034), (.024, -.024), (.034, 0), (.024, .024), (0, .034)], (x, -.03, z + .5), segs=20))
    P.append(pipe(M, 'gold', [(-1.05, -.02, -.02), (1.05, -.02, -.02)], .008))
    return P, 'Crown Club sign', {'origin': (0, 0, 0)}


B = {**{'ap_poster%d' % (n + 1): (lambda n=n: b_poster(n)) for n in range(4)}, 'ap_panel': b_panel, 'ap_club': b_club, 'ap_checkin': b_checkin, 'ap_kiosk': b_kiosk, 'ap_dep': b_fids, 'ap_arr': lambda: b_fids('ARRIVALS'), 'ap_scan': b_scan, 'ap_arch': b_arch, 'ap_rope': b_rope, 'ap_seats': b_seats, 'ap_gate': b_gate, 'ap_gdoor': b_gdoor, 'ap_carousel': b_carousel,
     'ap_trolley': b_trolley, 'ap_bags': b_bags, 'ap_cafe': b_cafe, 'ap_shop': b_shop, 'ap_plane': b_plane, **{'ap_gsign%d' % g: (lambda g=g: b_gsign(g)) for g in (1, 2, 3, 4)}, **{'ap_way%d' % (n + 1): (lambda n=n: b_way(n)) for n in range(4)}}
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
