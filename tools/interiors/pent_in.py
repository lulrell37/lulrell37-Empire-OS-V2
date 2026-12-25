"""His penthouse's own pieces (src/furnish.js). pt_rack: one 1.2 m bay of the wine room's cellar wall; bays stand side by side.
Looked at first: built-in cellar walls in apartments (walnut uprights, bottles lying on pairs of steel pegs with their labels out, a lit ledge at waist
height with standing bottles and a decanter, drawers under it, a light strip in the head).
Fronts face -Y; metres; origin on the floor in the middle.
    .tools/blender.sh -b -t 3 --python tools/interiors/pent_in.py -- pt_rack
"""
import os, sys, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from steph import (D, C, Lz, rb, turned, pipe, at, flat, glow, RX, RY, RZ, loft, pbr, ring, ball, cylx, cyly)
from dion import bottle
FO = lambda n, c, r=0.35, m=0.0: (lambda: flat('pt_' + n, c, r, metal=m))
D.MAKE.update({
    'bordo': lambda: flat('pt_bordeaux', (0.012, 0.022, 0.010), 0.07, coat=1.0), 'burg': lambda: flat('pt_burgundy', (0.045, 0.060, 0.016), 0.08, coat=1.0), 'champ': lambda: flat('pt_champagne', (0.020, 0.045, 0.018), 0.10, coat=1.0),
    'cap1': FO('foil_red', (0.20, 0.008, 0.014), 0.35, 0.5), 'cap2': FO('foil_gold', (0.70, 0.48, 0.16), 0.3, 0.9), 'cap3': FO('foil_black', (0.02, 0.02, 0.022), 0.35, 0.4), 'cap4': FO('foil_navy', (0.02, 0.035, 0.11), 0.35, 0.5),
    'lab1': FO('label_cream', (0.78, 0.72, 0.60), 0.8), 'lab2': FO('label_white', (0.84, 0.83, 0.80), 0.75), 'lab3': FO('label_ink', (0.045, 0.045, 0.05), 0.7), 'gilt': FO('label_gilt', (0.72, 0.50, 0.18), 0.35, 0.8),
    'peg': lambda: pbr('pt_peg', asset='Metal049A', tint=(0.16, 0.15, 0.14), rough=0.34, metal=0.95, normal=0.15, size=512),
    'back': lambda: pbr('pt_backpanel', asset='Wood051', tint=(0.050, 0.026, 0.015), mix=0.6, rough=0.45, normal=0.5, size=1024),
})


def lying(M, x, z, y0, k, rnd):
    """a bottle on its side on two pegs: the neck to the room, its label up; y0 = the back"""
    fat = k % 5 == 3
    r = 0.0375 if not fat else 0.041
    g, cp, lb = ('bordo', 'bordo', 'burg', 'burg', 'champ')[rnd.randrange(5)], 'cap%d' % (1 + rnd.randrange(4)), 'lab%d' % (1 + rnd.randrange(3))
    q = RX(90)                                                    # its own up axis turns to -Y, the room
    body = [(0, 0), (r * 0.9, 0.001), (r, 0.008), (r, 0.185), (r * 0.86, 0.207), (0.017, 0.235), (0.0145, 0.25), (0.0145, 0.268)]
    P = [turned(M, g, body, (0, 0, 0), None, 14), turned(M, cp, [(0.0152, 0.236), (0.0156, 0.262), (0.0168, 0.264), (0.0168, 0.272), (0.0156, 0.274), (0.0156, 0.299), (0.013, 0.302), (0, 0.302)], (0, 0, 0), None, 14),
         turned(M, lb, [(r + 0.0004, 0.055), (r + 0.0006, 0.056), (r + 0.0006, 0.150), (r + 0.0004, 0.151)], (0, 0, 0), None, 14), turned(M, 'gilt' if lb != 'lab2' else 'lab3', [(r + 0.0009, 0.122), (r + 0.0009, 0.130)], (0, 0, 0), None, 14)]
    return [at(o, (x, y0 - 0.012 - rnd.random() * 0.012, z), q) for o in P]


def b_rack():
    M, P, rnd = Lz(), [], random.Random(5)
    W, H, T, Dp = 1.2, 2.86, 0.028, 0.36
    yb, yf = Dp / 2, -Dp / 2
    P += [rb(M, 'walnut', (T, Dp, H), (s * (W / 2 - T / 2), 0, H / 2), 0.002) for s in (-1, 1)] + [rb(M, 'back', (W - 2 * T, 0.014, H - 0.1), (0, yb - 0.008, H / 2 + 0.03), 0.001)]
    P += [rb(M, 'walnut', (W - 2 * T, Dp, 0.05), (0, 0, H - 0.025), 0.002), rb(M, 'back', (W - 0.02, Dp - 0.06, 0.08), (0, 0.03, 0.04), 0.002)]
    P += [rb(M, 'warml', (W - 2 * T - 0.04, 0.012, 0.008), (0, yf + 0.03, H - 0.055), 0.001)]
    for k in range(2):                                             # two deep drawers
        for i in range(2):
            x, z = (i - 0.5) * (W / 2 - 0.016), 0.21 + k * 0.245
            P += [rb(M, 'walnut', (W / 2 - 0.036, 0.022, 0.237), (x, yf + 0.012, z), 0.003), cylx(M, 'brassb', 0.006, 0.18, (x, yf - 0.024, z + 0.07), 14, 0.001)] + [cyly(M, 'brassb', 0.0045, 0.026, (x + s * 0.075, yf - 0.011, z + 0.07), 10, 0.001) for s in (-1, 1)]
    P += [rb(M, 'back', (W - 2 * T, Dp - 0.03, 0.02), (0, 0.012, 0.09), 0.001), rb(M, 'blackm', (W - 2 * T + 0.004, Dp + 0.03, 0.03), (0, -0.015, 0.60), 0.004)]
    P += [rb(M, 'walnut', (W - 2 * T, Dp - 0.02, 0.028), (0, 0.008, 1.075), 0.002), rb(M, 'warml', (W - 2 * T - 0.04, 0.012, 0.008), (0, yf + 0.045, 1.057), 0.001)]
    # the ledge: standing bottles, a decanter with wine in it, two glasses, a corkscrew
    for i, x in enumerate((-0.49, -0.40, -0.31, -0.215)):
        P += bottle(M, ('greeng', 'amberg', 'clearb', 'greeng')[i], x, 0.05 + 0.02 * (i % 2), 0.615, (4, 1, 6, 3)[i])
    P += [turned(M, 'wine', [(0, 0.004), (0.070, 0.006), (0.092, 0.022), (0.086, 0.050), (0, 0.052)], (0.10, 0.02, 0.615), None, 40), turned(M, 'crys', [(0, 0), (0.074, 0.001), (0.097, 0.020), (0.088, 0.060), (0.046, 0.105), (0.021, 0.150), (0.0185, 0.215), (0.034, 0.245), (0.032, 0.245), (0.0165, 0.214)], (0.10, 0.02, 0.615), None, 40)]
    for x, y in ((0.30, -0.02), (0.41, 0.05)):
        P.append(turned(M, 'crys', [(0, 0), (0.036, 0.001), (0.036, 0.003), (0.005, 0.008), (0.0038, 0.09), (0.012, 0.100), (0.040, 0.135), (0.043, 0.165), (0.033, 0.222), (0.0318, 0.222), (0.041, 0.165), (0.038, 0.136), (0, 0.104)], (x, y, 0.615), None, 28))
    # the bottles: nine across, a few places empty; each on two pairs of pegs
    n, z0, dz = 9, 1.165, 0.1125
    rows = int((H - 0.09 - z0) / dz)
    for j in range(rows + 1):
        z = z0 + j * dz
        for i in range(n):
            x = (i - (n - 1) / 2) * 0.1235
            for s in (-1, 1):
                P.append(cyly(M, 'peg', 0.0042, 0.24, (x + s * 0.026, yb - 0.135, z - 0.0325), 8, 0.0008))
            if rnd.random() > 0.07:
                P += lying(M, x, z, yb - 0.016, i + j * 3, rnd)
    return P, 'one bay of the cellar wall: 1.2 m, drawers, a lit ledge, about 130 bottles lying label up', {'origin': (0, 0, 0)}


ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'art')
D.MAKE.update({'ph%d' % i: (lambda i=i, n=n: pbr('pt_photo%d' % i, maps={'Color': os.path.join(ART, n)}, rough=0.32, size=1024)) for i, n in enumerate(('city_corner.jpg', 'city_palms.jpg', 'city_plaza.jpg'))})
D.MAKE.update({'mat': lambda: flat('pt_mat', (0.80, 0.785, 0.75), 0.9), 'cut': lambda: flat('pt_matcut', (0.92, 0.91, 0.88), 0.8), 'frk': lambda: pbr('pt_blackframe', asset='Wood051', tint=(0.022, 0.021, 0.020), mix=0.85, rough=0.4, normal=0.4, size=512)})


def picture(ph, pw, ph_h, mat, wood, fw=0.022, deep=0.03):
    """a framed photograph, back on y = 0, lower edge on the floor line: moulded frame, a deep mat with a bevelled cut, the print"""
    M, P = Lz(), []
    W, H = pw + 2 * mat, ph_h + 2 * mat
    c = (0, 0, fw + H / 2)
    prof = [(0, 0), (0, deep * 0.8), (fw * 0.2, deep), (fw * 0.55, deep), (fw * 0.7, deep * 0.9), (fw * 0.8, deep * 0.72), (fw, deep * 0.66), (fw, 0)]
    # out from the wall is -Y; the frame is one mitred sweep, corner by corner
    rings = []
    for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1), (-1, -1)):
        rings.append([(sx * (W / 2 + fw - a), -b, c[2] + sz * (H / 2 + fw - a)) for a, b in prof])
    o = loft('frame', rings, M[wood], closed=True, smooth=False)
    C.uv_box(o, 1.6)
    P += [o, rb(M, 'mat', (W, 0.004, H), (0, -0.010, c[2]), 0.0)]
    e = 0.004
    P.append(loft('cut', [[(sx * (pw / 2 + q), y, c[2] + sz * (ph_h / 2 + q)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for q, y in ((e, -0.0125), (0, -0.0122))], M['cut'], closed=True, smooth=False))
    q = loft('print', [[(-pw / 2, -0.0128, c[2] + z), (pw / 2, -0.0128, c[2] + z)] for z in (-ph_h / 2, ph_h / 2)], M[ph], closed=False, smooth=False)
    me = q.data
    uv = me.uv_layers.active or me.uv_layers.new(name='UVMap')
    for l in me.loops:
        v = me.vertices[l.vertex_index].co
        uv.data[l.index].uv = (v.x / pw + 0.5, (v.z - c[2]) / ph_h + 0.5)
    P.append(q)
    return P


BUILDERS = {'pt_rack': b_rack,
            'pt_photo1': lambda: (picture('ph0', 0.78, 0.431, 0.09, 'frk'), 'framed photograph: a downtown corner at night, black and white', {'origin': (0, 0, 0)}),
            'pt_photo2': lambda: (picture('ph1', 0.58, 0.58, 0.09, 'walnut'), 'framed photograph: palms and the fountain', {'origin': (0, 0, 0)}),
            'pt_photo3': lambda: (picture('ph2', 1.0, 0.648, 0.08, 'brassb', 0.018), 'framed photograph: the plaza under its lights', {'origin': (0, 0, 0)})}
if __name__ == '__main__':
    C.run(BUILDERS)
