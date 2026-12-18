"""Empire City's fleet: hundreds of distinct modelled vehicles from body families (owner, 2026-12-18: "7 cars in the game is not
gonna cut it, i need hundreds of cars modeled and put in the game").

    blender -b -t 2 --python tools/vehicles/fleet.py -- [all | <family> | <id> ...] [--list] [--preview]

Same build as vehicles.py (one lofted body with glass, shut lines, cut arches, lathed tyres and rims, lamps, grille, mirrors,
handles, plates placed on the real surface by ray cast), but the body curves come from a few shape numbers per family
(`spec`), and each family makes several variants from a seed: length, width, ride height, hood and deck height, windscreen rake,
where the roof starts and ends, roof height, overhangs, wheel size and rim style, lamp and grille sizes, two or four doors. No
brands. Families with extra parts: fins, whitewalls and chrome bars (cruiser), wire rims and a low stance (lowrider), hood scoop
and stripes (muscle), rear wing (sports), a long body with extra windows (limo), a box with a light bar and livery (ambulance),
a separate cargo box behind the cab (box truck), roll-up rear and step (step van), an open top with seats (convertible).
Output joins vehicles.py's: assets/models/vehicles/f_<family>_<n>.glb (+ _lod) in the same catalog.json.
"""
import os
import sys
import math
import random

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import vehicles as V
from vehicles import C, curve, Matrix

# ---------------------------------------------------------------------------------------------------------------------------
# families: name -> (count, base spec, jitter {key: +/- amount}). u runs 0 (nose) .. 1 (tail).
# keys: L length, W half width, ride sill height, belt belt height mid, hood hood height at nose, deck tail deck height,
# roof roof height, a windscreen base, b roof start, c roof end, d rear glass foot, style notch|fast|hatch|wagon|box|bed|open|mono,
# fw/rw wheel centre u, wr wheel radius, tw tyre width, doors 2|4, rim spokes, roofw roof width fraction
FAM = {
    'compact':   (12, dict(L=4.45, W=0.88, ride=0.24, belt=0.88, hood=0.62, deck=0.9, roof=1.42, a=0.30, b=0.45, c=0.70, d=0.86, style='notch', fw=0.19, rw=0.80, wr=0.32, tw=0.215, doors=4, rim=5),
                  dict(L=0.2, W=0.03, belt=0.03, roof=0.04, a=0.02, b=0.02, c=0.03, hood=0.04, wr=0.015)),
    'midsize':   (14, dict(L=4.85, W=0.925, ride=0.22, belt=0.9, hood=0.6, deck=0.96, roof=1.43, a=0.305, b=0.45, c=0.69, d=0.86, style='notch', fw=0.2, rw=0.79, wr=0.34, tw=0.235, doors=4, rim=5),
                  dict(L=0.2, W=0.02, belt=0.03, roof=0.04, a=0.02, b=0.025, c=0.03, d=0.02, hood=0.04, wr=0.015)),
    'fullsize':  (10, dict(L=5.15, W=0.95, ride=0.23, belt=0.93, hood=0.64, deck=0.98, roof=1.46, a=0.31, b=0.45, c=0.70, d=0.85, style='notch', fw=0.19, rw=0.79, wr=0.355, tw=0.245, doors=4, rim=6),
                  dict(L=0.2, W=0.02, belt=0.03, roof=0.03, a=0.015, b=0.02, c=0.02, hood=0.03, wr=0.015)),
    'luxury':    (10, dict(L=5.25, W=0.96, ride=0.21, belt=0.92, hood=0.66, deck=0.99, roof=1.45, a=0.33, b=0.47, c=0.71, d=0.86, style='notch', fw=0.18, rw=0.8, wr=0.37, tw=0.255, doors=4, rim=10),
                  dict(L=0.15, W=0.015, belt=0.02, roof=0.03, a=0.015, b=0.02, c=0.02, wr=0.01)),
    'coupe':     (10, dict(L=4.7, W=0.93, ride=0.2, belt=0.86, hood=0.58, deck=0.9, roof=1.33, a=0.33, b=0.5, c=0.64, d=0.88, style='fast', fw=0.19, rw=0.8, wr=0.35, tw=0.25, doors=2, rim=7),
                  dict(L=0.2, W=0.02, belt=0.03, roof=0.04, a=0.02, b=0.03, c=0.04, d=0.03, wr=0.015)),
    'hatch':     (12, dict(L=4.2, W=0.88, ride=0.24, belt=0.9, hood=0.64, deck=1.0, roof=1.46, a=0.28, b=0.43, c=0.86, d=0.975, style='hatch', fw=0.17, rw=0.82, wr=0.32, tw=0.21, doors=4, rim=5),
                  dict(L=0.25, W=0.03, belt=0.03, roof=0.05, a=0.02, b=0.02, c=0.03, wr=0.015, doors=1)),
    'wagon':     (8, dict(L=4.9, W=0.92, ride=0.23, belt=0.9, hood=0.62, deck=1.0, roof=1.47, a=0.3, b=0.44, c=0.92, d=0.985, style='wagon', fw=0.19, rw=0.8, wr=0.34, tw=0.235, doors=4, rim=6),
                  dict(L=0.2, W=0.02, belt=0.03, roof=0.03, a=0.02, b=0.02, wr=0.015)),
    'sports':    (12, dict(L=4.5, W=0.97, ride=0.15, belt=0.8, hood=0.66, deck=0.86, roof=1.2, a=0.37, b=0.55, c=0.66, d=0.9, style='fast', fw=0.2, rw=0.8, wr=0.335, tw=0.28, doors=2, rim=10),
                  dict(L=0.25, W=0.02, belt=0.03, roof=0.04, a=0.03, b=0.03, c=0.03, d=0.03, hood=0.04, wr=0.01)),
    'muscle':    (10, dict(L=4.85, W=0.96, ride=0.21, belt=0.92, hood=0.74, deck=0.94, roof=1.36, a=0.38, b=0.53, c=0.67, d=0.86, style='fast', fw=0.17, rw=0.8, wr=0.36, tw=0.28, doors=2, rim=5),
                  dict(L=0.2, W=0.02, belt=0.03, roof=0.03, a=0.02, b=0.02, c=0.03, d=0.02, wr=0.01)),
    'convertible': (8, dict(L=4.6, W=0.93, ride=0.19, belt=0.86, hood=0.6, deck=0.9, roof=1.25, a=0.35, b=0.42, c=0.42, d=0.42, style='open', fw=0.19, rw=0.8, wr=0.35, tw=0.25, doors=2, rim=8),
                  dict(L=0.2, W=0.02, belt=0.03, a=0.02, wr=0.01)),
    'cruiser':   (10, dict(L=5.4, W=0.98, ride=0.26, belt=0.95, hood=0.78, deck=0.98, roof=1.42, a=0.33, b=0.44, c=0.66, d=0.8, style='notch', fw=0.18, rw=0.77, wr=0.36, tw=0.23, doors=4, rim=0, fins=1),
                  dict(L=0.25, W=0.02, belt=0.03, roof=0.03, a=0.02, c=0.02, doors=1)),
    'lowrider':  (8, dict(L=5.35, W=0.97, ride=0.1, belt=0.84, hood=0.66, deck=0.9, roof=1.28, a=0.32, b=0.45, c=0.68, d=0.84, style='notch', fw=0.18, rw=0.78, wr=0.34, tw=0.2, doors=2, rim=0, wire=1),
                  dict(L=0.25, W=0.02, belt=0.03, roof=0.03, a=0.02, c=0.02, doors=1)),
    'crossover': (12, dict(L=4.6, W=0.93, ride=0.32, belt=1.0, hood=0.72, deck=1.08, roof=1.64, a=0.29, b=0.43, c=0.86, d=0.975, style='hatch', fw=0.18, rw=0.81, wr=0.36, tw=0.235, doors=4, rim=5),
                  dict(L=0.25, W=0.02, belt=0.03, roof=0.05, a=0.02, b=0.02, c=0.03, wr=0.015)),
    'suv':       (12, dict(L=4.95, W=0.96, ride=0.36, belt=1.07, hood=0.8, deck=1.12, roof=1.78, a=0.28, b=0.41, c=0.93, d=0.98, style='wagon', fw=0.18, rw=0.81, wr=0.38, tw=0.26, doors=4, rim=6),
                  dict(L=0.3, W=0.02, belt=0.04, roof=0.06, a=0.02, b=0.02, wr=0.02)),
    'pickup':    (12, dict(L=5.6, W=0.98, ride=0.36, belt=1.12, hood=0.85, deck=1.2, roof=1.8, a=0.27, b=0.37, c=0.58, d=0.6, style='bed', fw=0.17, rw=0.79, wr=0.39, tw=0.275, doors=4, rim=6),
                  dict(L=0.35, W=0.02, belt=0.04, roof=0.05, c=0.04, wr=0.02, doors=1)),
    'minivan':   (8, dict(L=5.1, W=0.97, ride=0.28, belt=1.0, hood=0.75, deck=1.05, roof=1.76, a=0.2, b=0.38, c=0.93, d=0.985, style='mono', fw=0.17, rw=0.8, wr=0.35, tw=0.235, doors=4, rim=5),
                  dict(L=0.2, W=0.015, belt=0.03, roof=0.04, a=0.02, b=0.02, wr=0.01)),
    'cargovan':  (8, dict(L=5.6, W=0.99, ride=0.32, belt=1.1, hood=0.82, deck=1.14, roof=2.25, a=0.16, b=0.32, c=0.97, d=0.995, style='box', fw=0.15, rw=0.8, wr=0.36, tw=0.23, doors=2, rim=0, steel=1),
                  dict(L=0.5, W=0.02, roof=0.15, b=0.02, wr=0.01)),
    'limo':      (6, dict(L=7.4, W=0.97, ride=0.22, belt=0.94, hood=0.64, deck=0.98, roof=1.44, a=0.22, b=0.32, c=0.78, d=0.89, style='notch', fw=0.13, rw=0.86, wr=0.36, tw=0.245, doors=4, rim=10, limo=1),
                  dict(L=0.5, roof=0.03, wr=0.01)),
    'ambulance': (5, dict(L=6.4, W=1.08, ride=0.36, belt=1.15, hood=0.9, deck=1.2, roof=2.7, a=0.13, b=0.24, c=0.3, d=0.31, style='bed', fw=0.15, rw=0.8, wr=0.4, tw=0.26, doors=2, rim=0, steel=1, box='ambulance'),
                  dict(L=0.3, wr=0.01)),
    'boxtruck':  (7, dict(L=7.4, W=1.1, ride=0.42, belt=1.25, hood=0.95, deck=1.3, roof=2.45, a=0.1, b=0.2, c=0.27, d=0.28, style='bed', fw=0.12, rw=0.74, wr=0.45, tw=0.27, doors=2, rim=0, steel=1, box='cargo'),
                  dict(L=0.8, roof=0.1, wr=0.02)),
    'stepvan':   (5, dict(L=6.6, W=1.1, ride=0.4, belt=1.2, hood=0.95, deck=1.2, roof=2.85, a=0.05, b=0.1, c=0.985, d=0.995, style='box', fw=0.14, rw=0.76, wr=0.42, tw=0.25, doors=2, rim=0, steel=1, step=1),
                  dict(L=0.4, roof=0.1, wr=0.01)),
    'taxi':      (6, dict(L=4.85, W=0.925, ride=0.23, belt=0.9, hood=0.6, deck=0.96, roof=1.45, a=0.305, b=0.45, c=0.7, d=0.86, style='notch', fw=0.2, rw=0.79, wr=0.34, tw=0.235, doors=4, rim=0, steel=1, livery='taxi'),
                  dict(L=0.2, roof=0.03, c=0.02)),
    'police':    (6, dict(L=5.05, W=0.95, ride=0.23, belt=0.92, hood=0.62, deck=0.97, roof=1.45, a=0.31, b=0.45, c=0.7, d=0.85, style='notch', fw=0.19, rw=0.79, wr=0.35, tw=0.245, doors=4, rim=0, steel=1, livery='police'),
                  dict(L=0.2, roof=0.03, c=0.02)),
}


def spec(fam, n):
    """The n-th variant of a family: the base spec moved by a seeded amount inside the family's ranges."""
    cnt, base, jit = FAM[fam]
    r = random.Random(f'{fam}-{n}')
    s = dict(base)
    if n:   # variant 0 is the family's base
        for k, a in jit.items():
            if k == 'doors':
                s['doors'] = r.choice((2, 4))
            else:
                s[k] = base[k] + r.uniform(-a, a)
        s['b'] = max(s['b'], s['a'] + 0.09)
        s['c'] = max(s['c'], s['b'] + (0.0 if s['style'] in ('open',) else 0.1))
        s['d'] = max(s['d'], s['c'] + (0.0 if s['style'] in ('open', 'bed') else 0.06))
        if not s.get('wire') and not s.get('steel') and s.get('rim'):
            s['rim'] = r.choice((5, 5, 6, 7, 8, 10))
        s['lamp'] = r.uniform(0.8, 1.2)
        s['grille'] = r.uniform(0.8, 1.25)
        s['tail'] = r.uniform(0.8, 1.3)
    s['fam'], s['n'] = fam, n
    return s


def P_from(s):
    """vehicles.py's shape dict (curves over u) from a spec."""
    L, W, a, b, c, d = s['L'], s['W'], s['a'], s['b'], s['c'], s['d']
    st, roof, belt = s['style'], s['roof'], s['belt']
    zb_mid, zb_end = s['ride'] + 0.0, s['ride'] + 0.22
    P = dict(L=L)
    P['w'] = curve([(0, W * 0.78), (0.04, W * 0.92), (0.12, W * 0.98), (0.35, W), (0.65, W), (0.88, W * 0.98), (0.97, W * 0.93), (1, W * 0.82)])
    P['zb'] = curve([(0, zb_end + 0.02), (0.05, zb_mid + 0.08), (0.16, zb_mid), (0.84, zb_mid), (0.95, zb_mid + 0.08), (1, zb_end + 0.04)])
    hood, deck = s['hood'], s['deck']
    tall = st in ('box', 'mono')
    if tall:   # one-box: the hood is short and climbs straight into the windscreen
        z1 = [(0, hood - 0.06), (0.03, hood + 0.06), (max(0.06, a * 0.6), belt - 0.04), (a, belt), (0.6, belt + 0.03), (1, deck)]
    else:
        z1 = [(0, hood - 0.08), (0.03, hood + 0.02), (0.12, hood + (belt - hood) * 0.55), (a * 0.9, belt - 0.02), (0.5, belt + 0.02),
              (min(0.86, max(d, 0.6) + 0.02), deck - 0.01), (0.95, deck), (1, deck - 0.14)]
    z1 = sorted(z1)
    P['z1'] = curve(z1)
    za = P['z1'](a)
    if st == 'notch':
        z2 = [(0, 0), (a - 0.025, 0), (a, za + 0.03), (b, roof - 0.04), ((b + c) / 2, roof), (c, roof - 0.04), (d, P['z1'](d) + 0.1), (d + 0.035, 0), (1, 0)]
    elif st == 'fast':
        z2 = [(0, 0), (a - 0.025, 0), (a, za + 0.03), (b, roof - 0.02), ((b + c) / 2, roof), (c, roof - 0.05), (d, P['z1'](d) + 0.05), (d + 0.03, 0), (1, 0)]
    elif st in ('hatch', 'wagon', 'mono'):
        drop = 0.06 if st == 'wagon' else (0.14 if st == 'hatch' else 0.05)
        z2 = [(0, 0), (a - 0.025, 0), (a, za + 0.03), (b, roof - 0.03), ((b + c) / 2, roof), (c, roof - 0.02 - drop * 0.3), (d, roof - drop - 0.12), (0.995, deck + 0.25), (1, 0)]
    elif st == 'box':
        z2 = [(0, 0), (a - 0.02, 0), (a, za + 0.03), (b, roof - 0.08), (b + 0.06, roof), (c, roof), (d, roof - 0.06), (1, 0)]
    elif st == 'bed':   # cab only, the rest is the bed (or a box added on)
        z2 = [(0, 0), (a - 0.025, 0), (a, za + 0.03), (b, roof - 0.04), ((b + c) / 2, roof), (c - 0.012, roof - 0.02), (c, P['z1'](c) + 0.05), (c + 0.02, 0), (1, 0)]
    elif st == 'open':  # only the windscreen frame stands above the belt
        z2 = [(0, 0), (a - 0.025, 0), (a, za + 0.03), (b, za + 0.42), (b + 0.012, 0), (1, 0)]
    z2 = sorted({round(u, 4): v for u, v in z2}.items())
    P['z2'] = curve(z2)
    rw = s.get('roofw', 0.8 if not tall else 0.93) * W
    P['wr'] = curve([(0, rw * 0.85), (a, rw), (0.5, rw), (c, rw * 0.98), (1, rw * 0.9)])
    # glass, pillars, screens, doors, handles
    if st == 'open':
        P.update(glass=(a, b), pillars=[(0, a + 0.004), (b - 0.005, 1)], screens=[(a - 0.01, b + 0.01)], screen_w=0.9)
    else:
        gl0 = a + 0.025
        gl1 = {'notch': c + (d - c) * 0.55, 'fast': c + (d - c) * 0.6, 'bed': c - 0.012, 'box': min(0.45, c), 'mono': d - 0.03,
               'hatch': c + (d - c) * 0.35, 'wagon': d - 0.035}[st]
        pil = [(0.0, gl0)]
        if s['doors'] == 4 and st not in ('box',):
            bm = gl0 + (gl1 - gl0) * (0.46 if st in ('notch', 'fast', 'bed') else 0.4)
            pil.append((bm - 0.016, bm + 0.016))
            if st in ('wagon', 'mono', 'hatch') and gl1 - bm > 0.3:
                cm = bm + (gl1 - bm) * 0.62
                pil.append((cm - 0.014, cm + 0.014))
        elif st in ('notch', 'fast'):
            qm = gl0 + (gl1 - gl0) * 0.66       # two doors: a quarter window behind the long door
            pil.append((qm - 0.01, qm + 0.01))
        if s.get('limo'):
            for k in (0.3, 0.55, 0.78):
                m = gl0 + (gl1 - gl0) * k
                pil.append((m - 0.01, m + 0.01))
        pil.append((gl1, 1.0))
        scr = [(a - 0.012, b + 0.005)]
        if st in ('notch', 'fast'):
            scr.append((c + 0.005, d - 0.004))
        elif st in ('hatch', 'wagon', 'mono'):
            scr.append((d - 0.01, 0.995))
        elif st == 'bed':
            scr.append((c - 0.014, c + 0.01))
        P.update(glass=(gl0, gl1), pillars=sorted(pil), screens=scr, screen_w=0.86 if not tall else 0.92)
    g0, g1 = P['glass']
    if s['doors'] == 4 and st not in ('box', 'open'):
        bmid = sum(P['pillars'][1]) / 2 if len(P['pillars']) > 2 else (g0 + g1) / 2
        rear_end = min(g1 + 0.02, s['rw'] - s['wr'] * 1.15 / L)
        P['doors'] = [g0 + 0.005, bmid - 0.012, bmid + 0.012, rear_end]
        P['handles'] = [bmid - 0.03, rear_end - 0.03]
    else:
        door_end = min(g0 + (g1 - g0) * (0.66 if st in ('notch', 'fast') else 1.0) + 0.01, s['rw'] - s['wr'] * 1.15 / L)
        P['doors'] = [g0 + 0.005, max(g0 + 0.15, door_end)]
        P['handles'] = [max(g0 + 0.13, door_end - 0.03)]
    P['wheels_y'] = [-L / 2 + s['fw'] * L, -L / 2 + s['rw'] * L]
    P['wheel_r'], P['tyre_w'] = s['wr'], s['tw']
    P['arch_r'] = s['wr'] + 0.05
    lm, gm, tm = s.get('lamp', 1.0), s.get('grille', 1.0), s.get('tail', 1.0)
    P['head'] = (0.4 * lm, 0.07, 0.12 * (0.9 + 0.2 * (lm - 1)))
    P['tail'] = (0.28 * tm, 0.06, 0.13 * (1 if not tall else 2.4))
    P['round_head'] = {'cruiser': 2, 'lowrider': 1, 'muscle': 1 + s['n'] % 2, 'cargovan': 1 if s['n'] % 3 == 0 else 0}.get(s['fam'], 0)
    P['grille'] = (min(W * 1.5, 0.85 * gm), min(0.34, 0.22 * gm * (1.3 if tall or st == 'bed' else 1)))
    return P


def extra_wheel(P, M, s, x, y):
    w = V.wheel(P, M, x, y, rim_style=max(3, s.get('rim') or 5))
    parts = [w]
    sx = 1 if x > 0 else -1
    zc = P['wheel_r']
    face = abs(x) + P['tyre_w'] / 2
    if s.get('steel') or s.get('wire') or s.get('fins'):
        # a full-face cover over the alloy: a pressed steel wheel with a hub cap, or chrome wire spokes, or a whitewall cruiser
        rr = P['wheel_r'] * 0.68
        disc = C.lathe('steelwheel', [(0.0, 0.0), (rr, 0.0), (rr + 0.01, -0.012), (rr * 0.8, -0.02), (rr * 0.55, -0.01), (rr * 0.3, -0.03), (0.0, -0.035)],
                       segs=48, mat=V.MATS['chrome'] if (s.get('wire') or s.get('fins')) else V.MATS['steel'])
        parts.append(disc)
        if s.get('wire'):
            for k in range(36):
                a = math.tau * k / 36
                sp = C.rbox('wire', (rr - 0.06, 0.006, 0.006), (0, 0, 0), V.MATS['chrome'], bev=0.0)
                sp = C.apply_mods(sp)
                sp.data.transform(Matrix.Translation(((rr - 0.06) / 2 + 0.05, 0, -0.04 - 0.012 * (k % 2))))
                sp.data.transform(Matrix.Rotation(a, 4, 'Z'))
                parts.append(sp)
            parts.append(C.lathe('knockoff', [(0.0, -0.09), (0.05, -0.08), (0.06, -0.05), (0.0, -0.05)], segs=8, mat=V.MATS['chrome']))
        if s.get('fins'):
            parts.append(C.lathe('whitewall', [(rr + 0.03, 0.004), (P['wheel_r'] - 0.07, 0.004), (P['wheel_r'] - 0.07, -0.002), (rr + 0.03, -0.002)], segs=56, mat=V.MATS['white']))
        for o in parts[1:]:
            o.data.transform(Matrix.Rotation(-math.pi / 2 if sx > 0 else math.pi / 2, 4, 'Y'))
            o.data.transform(Matrix.Translation((sx * face, y, zc)))
            o.data.update()
    return parts


def build(fam, n):
    s = spec(fam, n)
    M = V.mats()
    M['steel'] = C.pbr('steel_wheel', color=(0.55, 0.56, 0.58), rough=0.4, metal=0.9, rough_tex=False, normal_tex=False)
    M['white'] = C.pbr('whitewall', color=(0.92, 0.92, 0.9), rough=0.6, rough_tex=False, normal_tex=False)
    M['seat'] = C.pbr('seat_leather', color=(0.3, 0.17, 0.1), rough=0.45, coat=0.3, rough_tex=False, normal_tex=False)
    V.MATS = M
    P = P_from(s)
    nm = f"f_{fam}_{n:02d}"
    ob, _ = V.body(nm, P, M, stations=96 if s['L'] > 6 else 72)
    V.glass_faces(ob, P, M)
    st = s['style']
    if st == 'bed' and not s.get('box'):
        u0, u1 = s['c'] + 0.02, 0.965
        y0, y1 = -P['L'] / 2 + u0 * P['L'], -P['L'] / 2 + u1 * P['L']
        wi = P['w'](0.8) - 0.07
        ob = C.boolean(ob, V.cutter_box(-wi, wi, y0, y1, s['deck'] - 0.55, 3.0))
        bed = [C.rbox('bedfloor', (wi * 2, y1 - y0, 0.02), (0, (y0 + y1) / 2, s['deck'] - 0.54), M['bed'], bev=0.004, uv=0.5)]
        for k in range(6):
            bed.append(C.rbox('rib', (0.05, y1 - y0 - 0.04, 0.02), (-wi + 0.2 + k * (wi * 2 - 0.4) / 5, (y0 + y1) / 2, s['deck'] - 0.52), M['bed'], bev=0.006))
    if st == 'open':   # cut the cockpit out and put seats in it
        u0, u1 = s['b'] + 0.02, min(0.78, s['rw'] - 0.12)
        y0, y1 = -P['L'] / 2 + u0 * P['L'], -P['L'] / 2 + u1 * P['L']
        wi = P['w'](0.5) - 0.1
        ob = C.boolean(ob, V.cutter_box(-wi, wi, y0, y1, s['belt'] - 0.4, 3.0))
    ob = C.boolean(ob, V.cutters_arches(P))
    ob = V.shut_lines(ob, P)
    C.smooth_by_angle(ob, 40)
    hit = V.hitter(ob)
    parts = [ob] + V.arch_liners(P, M) + V.details(P, M, 'sedan', hit)
    if st == 'bed' and not s.get('box'):
        parts += bed
    for sx in (-1, 1):
        for wy in P['wheels_y']:
            parts += extra_wheel(P, M, s, sx * (P['w'](0.5) - P['tyre_w'] / 2 - 0.035), wy)
    L = P['L']
    Y = lambda u: -L / 2 + u * L
    if st == 'open':
        for sx in (-1, 1):
            y = Y(s['b'] + 0.12)
            parts.append(C.softbox('seat', (0.5, 0.5, 0.16), radius=0.05, step=0.02, mat=M['seat'], loc=(sx * 0.38, y + 0.1, s['belt'] - 0.28)))
            parts.append(C.softbox('seatback', (0.5, 0.14, 0.62), radius=0.06, step=0.02, mat=M['seat'], loc=(sx * 0.38, y + 0.38, s['belt'] - 0.02)))
            parts.append(C.softbox('headrest', (0.26, 0.1, 0.18), radius=0.04, step=0.02, mat=M['seat'], loc=(sx * 0.38, y + 0.42, s['belt'] + 0.36)))
        sw = C.lathe('wheelrim', [(0.17, -0.012), (0.19, -0.012), (0.19, 0.012), (0.17, 0.012)], segs=32, mat=M['rubber'], cap=False)
        sw.data.transform(Matrix.Rotation(1.1, 4, 'X'))
        sw.data.transform(Matrix.Translation((0.38, Y(s['b'] + 0.04), s['belt'] + 0.1)))
        parts.append(sw)
        parts.append(C.rbox('dash', (P['w'](s['b']) * 1.8, 0.3, 0.14), (0, Y(s['b'] - 0.005), s['belt'] - 0.02), M['plastic'], bev=0.04, segs=2))
    if s.get('fins'):
        for sx in (-1, 1):
            fin = C.softbox('fin', (0.06, 0.9, 0.26), radius=0.025, step=0.02, mat=M['paint'])
            parts.append(turned(fin, 0.22, (sx * (P['w'](0.9) - 0.06), Y(0.92), s['deck'] + 0.08)))
            parts.append(lamp_on(hit, M, 'tail', (0.07, 0.04, 0.2), (sx * (P['w'](0.98) - 0.06), L / 2 + 2, s['deck'] + 0.06), (0, -1, 0)))
        for yy, dy in ((-L / 2 - 2, 1), (L / 2 + 2, -1)):      # full-width chrome bumper bars
            c, _ = V.on(hit, (0, yy, P['zb'](0.02) + 0.14), (0, dy, 0), 0.12, proud=0.06)
            if c:
                parts.append(C.rbox('bumperbar', (P['w'](0.02) * 2.05, 0.12, 0.1), c, M['chrome'], bev=0.04, segs=3))
        for sx in (-1, 1):   # chrome spear along the flank
            parts.append(C.rbox('spear', (0.012, L * 0.62, 0.025), (sx * (P['w'](0.5) + 0.004), Y(0.55), s['belt'] - 0.18), M['chrome'], bev=0.006))
    if s.get('wire'):
        for sx in (-1, 1):
            parts.append(C.rbox('trim', (0.01, L * 0.7, 0.018), (sx * (P['w'](0.5) + 0.004), 0, s['belt'] - 0.08), M['chrome'], bev=0.005))
    if fam == 'muscle':
        c, _ = V.on(hit, (0, Y(0.16), 3), (0, 0, -1), 0.1, proud=0.08)
        if c:
            parts.append(C.softbox('scoop', (0.55, 0.7, 0.12), radius=0.05, step=0.02, mat=M['paint'], loc=c))
            parts.append(C.rbox('scoopmouth', (0.42, 0.03, 0.06), (c.x, c.y - 0.34, c.z + 0.01), M['rubber'], bev=0.01))
        for sx in (-0.18, 0.18):     # twin stripes over hood, roof and deck
            for u0, u1 in ((0.02, s['a']), (s['b'], s['c']), (s['d'] + 0.03, 0.99)):
                for k in range(6):
                    u = u0 + (u1 - u0) * (k + 0.5) / 6
                    c, nrm = V.on(hit, (sx, Y(u), 4), (0, 0, -1), 0.004, proud=0.002)
                    if c:
                        st_ = C.rbox('stripe', (0.13, (u1 - u0) * L / 6 + 0.01, 0.004), (0, 0, 0), M['paint2'], bev=0.0)
                        parts.append(turned(st_, -math.atan2(nrm.y, nrm.z), tuple(c)))
    if fam == 'sports' and s['n'] % 2 == 0:
        yy = Y(0.965)
        zz = s['deck'] + 0.18
        parts.append(C.rbox('wing', (P['w'](0.95) * 1.85, 0.28, 0.03), (0, yy, zz), M['plastic'], bev=0.012, segs=2))
        for sx in (-0.5, 0.5):
            parts.append(C.rbox('wingpost', (0.03, 0.12, 0.2), (sx, yy, zz - 0.1), M['plastic'], bev=0.01))
    if s.get('box'):        # a box behind the cab: cargo box or ambulance module
        y0, y1 = Y(s['c'] + 0.015), Y(1.0)
        H = s['roof'] + (0.35 if s['box'] == 'cargo' else 0.0)
        bw = s['W'] * (1.06 if s['box'] == 'cargo' else 1.02)
        z0 = s['deck'] - 0.32
        parts.append(C.rbox('box', (bw * 2, y1 - y0, H - z0), (0, (y0 + y1) / 2, (H + z0) / 2), M['paint2'], bev=0.04, segs=3))
        parts.append(C.rbox('boxsill', (bw * 2 + 0.02, y1 - y0 + 0.02, 0.12), (0, (y0 + y1) / 2, z0 + 0.06), M['plastic'], bev=0.02))
        for sx in (-1, 1):   # tail lamps and reflectors on the rear of the box
            parts.append(lamp_on(None, M, 'tail', (0.12, 0.05, 0.3), (sx * (bw - 0.12), y1 + 0.02, z0 + 0.45), None))
        if s['box'] == 'cargo':
            for k in range(7):   # roll-up door slats
                parts.append(C.rbox('slat', (bw * 2 - 0.16, 0.02, 0.02), (0, y1 + 0.012, z0 + 0.3 + k * (H - z0 - 0.45) / 6), M['plastic'], bev=0.005))
            parts.append(C.rbox('rearbumper', (bw * 2 - 0.1, 0.16, 0.14), (0, y1 + 0.06, z0 - 0.08), M['plastic'], bev=0.02))
        else:
            for sx in (-1, 1):
                parts.append(C.rbox('stripe', (0.012, y1 - y0 - 0.1, 0.22), (sx * (bw + 0.003), (y0 + y1) / 2, z0 + 0.55), M['red'], bev=0.004))
                parts.append(C.rbox('reardoor', (bw - 0.06, 0.02, H - z0 - 0.3), (sx * (bw / 2), y1 + 0.012, (H + z0) / 2 - 0.05), M['paint2'], bev=0.01))
                parts.append(C.rbox('rwin', (bw * 0.6, 0.02, 0.45), (sx * (bw / 2), y1 + 0.022, H - 0.55), M['glass'], bev=0.02))
                for yy in (y0 + 0.12, y1 - 0.12):
                    parts.append(C.softbox('beacon', (0.16, 0.1, 0.1), radius=0.03, step=0.02, mat=M['red'], loc=(sx * (bw - 0.12), yy, H + 0.06)))
            parts.append(C.rbox('sidewin', (0.02, 0.7, 0.45), (-bw - 0.004, y0 + 0.9, H - 0.6), M['glass'], bev=0.02))
    if s.get('step'):        # step van: roll-up rear, side step, bulkhead window
        y1 = Y(1.0)
        for k in range(8):
            parts.append(C.rbox('slat', (s['W'] * 2 - 0.2, 0.02, 0.02), (0, y1 + 0.012, 0.75 + k * 0.24), M['plastic'], bev=0.005))
        parts.append(C.rbox('step', (0.25, 0.55, 0.05), (-s['W'] - 0.08, Y(0.22), 0.42), M['plastic'], bev=0.01))
    if s.get('livery') == 'taxi':
        u = 0.58
        z = P['z2'](u) + 0.02
        parts.append(C.softbox('sign', (0.7, 0.24, 0.2), radius=0.05, step=0.02, mat=M['taxisign'], loc=(0, Y(u), z + 0.12)))
        parts.append(C.rbox('signbase', (0.75, 0.3, 0.04), (0, Y(u), z + 0.02), M['rubber'], bev=0.01))
        for sx in (-1, 1):   # checker band
            for k in range(14):
                y = Y(s['a'] + 0.03) + k * (Y(0.78) - Y(s['a'] + 0.03)) / 14
                parts.append(C.rbox('check', (0.008, 0.07, 0.07), (sx * (P['w'](0.5) + 0.003), y, s['belt'] - 0.2 + 0.07 * (k % 2)), M['rubber'], bev=0.0))
    if s.get('livery') == 'police':
        u = 0.54
        z = P['z2'](u) + 0.02
        y = Y(u)
        parts.append(C.rbox('barbase', (1.25, 0.3, 0.05), (0, y, z + 0.025), M['rubber'], bev=0.012, segs=2))
        for sx, m in ((-1, 'red'), (1, 'blue')):
            parts.append(C.softbox('bar', (0.56, 0.26, 0.1), radius=0.04, step=0.02, mat=M[m], loc=(sx * 0.3, y, z + 0.1)))
        for sx in (-1, 1):
            y0, y1 = Y(P['doors'][0]), Y(P['doors'][-1])
            parts.append(C.rbox('livery', (0.01, y1 - y0 - 0.02, 0.36), (sx * (P['w'](0.5) + 0.002), (y0 + y1) / 2, P['z1'](0.5) - 0.3), M['paint2'], bev=0.004))
        c, _ = V.on(hit, (0, -L / 2 - 2, P['zb'](0.02) + 0.2), (0, 1, 0), 0.08, proud=0.1)
        if c:   # push bar: a tubular frame, two uprights and two rails, with rubber pads
            hw = min(0.42, P['w'](0.03) * 0.75)
            yb, z0 = c[1] - 0.09, c[2] - 0.2
            for sx in (-hw, hw):
                parts.append(C.tube('pushbar_post', [(sx, yb + 0.07, z0 - 0.02), (sx, yb, z0 + 0.06), (sx, yb, z0 + 0.42)], radius=0.022, mat=M['rubber'], res=6))
            for zz in (z0 + 0.12, z0 + 0.38):
                parts.append(C.tube('pushbar_rail', [(-hw, yb, zz), (hw, yb, zz)], radius=0.02, mat=M['rubber'], res=1, smooth_path=False))
                parts.append(C.rbox('pushbar_pad', (hw * 1.4, 0.035, 0.05), (0, yb - 0.025, zz), M['under'], bev=0.012))
    names = {'compact': 'compact sedan', 'midsize': 'mid-size sedan', 'fullsize': 'full-size sedan', 'luxury': 'luxury sedan', 'coupe': 'coupe',
             'hatch': 'hatchback', 'wagon': 'station wagon', 'sports': 'sports car', 'muscle': 'muscle car', 'convertible': 'convertible',
             'cruiser': "'50s cruiser with fins", 'lowrider': 'lowrider on wire wheels', 'crossover': 'crossover', 'suv': 'SUV', 'pickup': 'pickup',
             'minivan': 'minivan', 'cargovan': 'cargo van', 'limo': 'stretch limousine', 'ambulance': 'ambulance', 'boxtruck': 'box truck',
             'stepvan': 'step van', 'taxi': 'taxi', 'police': 'police cruiser'}
    tint = {'taxi': '#f2b705', 'police': '#14181f', 'ambulance': '#f4f4f2'}.get(fam)
    extra = {'paint': 'paint_body', 'tint': tint, 'family': fam, 'kind': kind_of(fam),
             'wheels': [list(C.blender_to_gltf((0, y, P['wheel_r']))) for y in P['wheels_y']]}
    return parts, f"{names[fam]} (variant {n + 1})", {}, extra, {'dir': (-0.75, -1.0, 0.32), 'zoom': 0.95 if L < 6 else 1.05}


def turned(o, rx, loc):
    """A part made at the origin, tilted about its own X axis, then moved into place."""
    o = C.apply_mods(o)
    o.data.transform(Matrix.Rotation(rx, 4, 'X'))
    o.data.transform(Matrix.Translation(loc))
    o.data.update()
    return o


def lamp_on(hit, M, mat, size, o, d):
    """A lamp at o (ray cast onto the body along d when hit is given)."""
    if hit is not None:
        c, _ = V.on(hit, o, d, size[1])
        o = c if c is not None else o
    return V.lamp(mat, M, mat, size, tuple(o), housing=True)


def kind_of(fam):
    """The traffic role the game gives a family (people.js VKIND): which lanes and stops it uses."""
    return {'taxi': 'taxi', 'police': 'police', 'ambulance': 'van', 'boxtruck': 'truck', 'stepvan': 'van', 'cargovan': 'van', 'minivan': 'van',
            'pickup': 'pickup', 'suv': 'suv', 'crossover': 'suv', 'limo': 'limo'}.get(fam, 'car')


V.MATS = {}
BUILDERS = {}
for fam, (cnt, _, _) in FAM.items():
    for n in range(cnt):
        BUILDERS[f"f_{fam}_{n:02d}"] = (lambda fam=fam, n=n: build(fam, n))

if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if '--list' in a:
        print(len(BUILDERS), 'vehicles:', ' '.join(BUILDERS))
        sys.exit(0)
    # a family name builds all of its variants
    picked = []
    for x in a:
        picked += [k for k in BUILDERS if k == x or k.startswith(f'f_{x}_')] if not x.startswith('--') else []
    if picked:
        sys.argv = sys.argv[:sys.argv.index('--') + 1] + picked + [x for x in a if x.startswith('--')]
    C.run(BUILDERS)
