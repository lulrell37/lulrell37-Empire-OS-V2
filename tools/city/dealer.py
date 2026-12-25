"""The car dealerships (owner, 2026-12-24: "we need dealerships, real cars but chage them like gta"): a glass showroom he can walk into.
    .tools/blender.sh -b -t 3 --python tools/city/dealer.py -- dl_empire dl_westgate
The front faces -Y (the game's +Z); origin = the middle at ground level. The cars behind the glass and on the plinths outside are the game's
own (src/showroomIn.js), so what stands there can be bought. The inside: src/showroomIn.js; furniture: tools/interiors/showroom.py.
"""
import os, sys, math
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy
import works as K
from works import F, C, ST, box, at, flat, glow, letters, RX, RY, RZ, TAU, Matrix, Vector, acunit, bake

W, D, H = 40.0, 24.0, 7.0            # outside; the glass stands SET back from the front edge of the roof
SET = 2.6

F.Lazy.MAKE.update({
    'dlwhite': lambda: C.pbr('dl_panel_white', asset='Metal032', tint=(.86, .87, .88), mix=.93, rough=.32, metal=.1, normal=.2),
    'dldark': lambda: C.pbr('dl_panel_dark', asset='Metal032', tint=(.045, .05, .058), mix=.9, rough=.34, metal=.4, normal=.3),
    'dlconc': lambda: C.pbr('dl_concrete', asset='Concrete034', tint=(.66, .65, .62), mix=.55, rough=.8, normal=.8),
    'dlslab': lambda: C.pbr('dl_slab_dark', asset='Concrete034', tint=(.27, .275, .28), mix=.7, rough=.8, normal=.8),
    'dlcord': lambda: C.pbr('dl_cedar', asset='Wood051', tint=(.42, .25, .13), mix=.55, rough=.55, normal=.7),
    'dlfloor': lambda: C.pbr('dl_floor', asset='Concrete034', tint=(.72, .72, .71), mix=.9, rough=.12, normal=.06),
    'dlstone': lambda: C.pbr('dl_plinth', asset='Concrete034', tint=(.09, .095, .1), mix=.9, rough=.25, normal=.15),
    'dlstrip': lambda: glow('lit_cool_strip', (.95, .97, 1.0), (.93, .97, 1.0), 2.4),
    'dlgold': lambda: flat('dl_champagne', (.72, .55, .32), .24, metal=.95),
    'dlred': lambda: flat('dl_red', (.62, .025, .02), .25, coat=.8), 'dlredlit': lambda: glow('neon_red', (1.0, .25, .2), (1.0, .04, .03), 3.4),
    'dlgoldlit': lambda: glow('lit_warm_line', (1.0, .84, .55), (1.0, .7, .34), 2.2),
})


def glassfront(M, P, x0, x1, y, z0, z1, n, door=None, frame='dldark', side=None):
    """tall panes between slim fins, a transom at door height; door = (x0, x1) left open for the way in. side = turn matrix"""
    T = side or Matrix()
    q = lambda m, s, l, b=.0: ST.add(m, s, l, b, T, .8)
    step = (x1 - x0) / n
    for i in range(n + 1):
        x = x0 + i * step
        q(frame, (.07, .2, z1 - z0), (x, y, (z0 + z1) / 2), .008)
        q('steel', (.02, .06, z1 - z0), (x, y - .12, (z0 + z1) / 2), .004)
    for z in (z0 + .05, 3.05, z1 - .05):
        q(frame, (x1 - x0, .14, .09), ((x0 + x1) / 2, y, z), .008)
    for i in range(n):
        a, b = x0 + i * step, x0 + (i + 1) * step
        for za, zb in ((z0 + .09, 3.0), (3.1, z1 - .09)):
            if door and za < 1 and b > door[0] + .1 and a < door[1] - .1:
                continue
            q('clear', (b - a - .07, .018, zb - za), ((a + b) / 2, y, (za + zb) / 2))
    if door:                         # the sliding doors, standing half open, their pull bars
        for s in (-1, 1):
            c = (door[0] + door[1]) / 2 + s * (door[1] - door[0]) * .36
            w = (door[1] - door[0]) * .28
            q('clear', (w, .018, 2.8), (c, y + .09, 1.5))
            for e in (-1, 1):
                q(frame, (.05, .05, 2.85), (c + e * w / 2, y + .09, 1.5), .006)
            for z in (.1, 2.9):
                q(frame, (w, .05, .06), (c, y + .09, z), .006)
            P.append(C.tube('pull', [(c - s * w * .38, y - .0, .9), (c - s * w * .38, y - .05, .95), (c - s * w * .38, y - .05, 1.95), (c - s * w * .38, y - .0, 2.0)], radius=.016, mat=M['steel'], res=4, bevel_res=3))


def ribbed(M, T, L, z0, z1, m='dlwhite', step=.42):
    """standing-seam panels: a flat skin with a slim fin every step"""
    ST.add(m, (L, .1, z1 - z0), (0, 0, (z0 + z1) / 2), 0.0, T, 1.4)
    n = round(L / step)
    for i in range(n + 1):
        ST.add(m, (.035, .09, z1 - z0), (-L / 2 + i * L / n, -.08, (z0 + z1) / 2), .006, T, 1.4)


def dealer(name, sub, sign, line, wood, trimlit, reach=20.5):
    ST.by.clear()
    M, P = F.Lazy(), []
    yf = -D / 2 + SET
    q = lambda m, s, l, b=.01, uv=.8: ST.add(m, s, l, b, Matrix(), uv)
    # the slab, a granite kerb, the terrace in front
    q('dlfloor', (W - .4, D - SET - .3, .16), (0, SET / 2, .06), .0, .4)
    q('dlconc', (W + 1.2, SET + 1.6, .12), (0, -D / 2 + SET / 2 - .3, .03), .02)
    q('dlstone', (W + 1.3, .22, .16), (0, -D / 2 - 1.05, .03), .02)
    for i in range(12):            # joints in the terrace
        q('dark', (.012, SET + 1.3, .004), (-W / 2 + (i + .5) * W / 12, -D / 2 + SET / 2 - .3, .092), 0)
    # walls: back and sides panelled over a concrete base; the front corners turn in glass
    gl = 8.8                       # how far the glass runs back along each side
    back = Matrix.Translation((0, D / 2, 0)) @ RZ(180)
    ribbed(M, back, W, .7, H - .2)
    ST.add('dlconc', (W, .3, .7), (0, 0, .35), .015, back, 1.2)
    for s in (-1, 1):
        L = D - SET - gl
        T = Matrix.Translation((s * W / 2, yf + gl + L / 2, 0)) @ RZ(90 * s)
        ribbed(M, T, L, .7, H - .2)
        ST.add('dlconc', (L, .3, .7), (0, 0, .35), .015, T, 1.2)
        TG = Matrix.Translation((s * W / 2, yf + gl / 2, 0)) @ RZ(90 * s)
        glassfront(M, P, -gl / 2, gl / 2, .0, .14, H - .5, 4, side=TG)
    glassfront(M, P, -W / 2, W / 2, yf, .14, H - .5, 16, door=(-2.5, 2.5))
    # behind the glass: the back wall of the hall, its ceiling and rows of light
    q('dlwhite', (W - .6, .1, H - .8), (0, yf + 11.2, H / 2 - .2), .0)
    q('dlcord' if wood else 'dldark', (12, .12, H - 1.2), (0, yf + 11.1, H / 2 - .3), .0, .9)
    for i in range(30):
        q('dlcord' if wood else 'dldark', (.05, .06, H - 1.2), (-5.9 + i * .407, yf + 11.01, H / 2 - .3), .006, .9)
    q('dark', (W - .5, 11.2, .08), (0, yf + 5.6, H - .5), .0)
    for r in range(4):
        for k in range(5):
            q('dlstrip', (5.6, .09, .03), (-14.6 + k * 7.3, yf + 1.7 + r * 2.7, H - .56), .004)
    # the roof: a deep white blade reaching out over the terrace, a lit line under its edge, two raking columns
    q('dlwhite', (W + 2.4, D + 1.4, .16), (0, -.5, H + .5), .03)
    for (sx, sy, x, y) in ((W + 2.4, .16, 0, -D / 2 - 1.12), (W + 2.4, .16, 0, D / 2 + .12), (.16, D + 1.4, -W / 2 - 1.12, -.5), (.16, D + 1.4, W / 2 + 1.12, -.5)):
        q('dlwhite', (sx, sy, .95), (x, y, H + .1), .03)
    q('dlcord' if wood else 'dldark', (W + 2.1, SET + 1.0, .06), (0, -D / 2 + SET / 2 - .5, H - .34), .0, .9)
    if wood:
        for i in range(64):
            q('dark', (.018, SET + .9, .02), (-W / 2 - .9 + i * (W + 1.8) / 63, -D / 2 + SET / 2 - .5, H - .372), 0)
    q(trimlit, (W + 2.2, .05, .05), (0, -D / 2 - 1.18, H - .33), .006)
    for x in range(-18, 19, 4):    # downlights in the soffit
        P.append(C.lathe('dl', [(0, 0), (.1, 0), (.12, .015), (.12, .05)], segs=20, mat=M['dlstrip']))
        P[-1].location = (x, -D / 2 + .5, H - .39)
    for s in (-1, 1):
        for k in range(2):
            a, b = Vector((s * (W / 2 - 1.0), -D / 2 - .55, .1)), Vector((s * (W / 2 - 3.2 + k * 3.6), -D / 2 + .3 - k * .7, H - .35))
            P.append(C.poly_tube('col', [tuple(a), tuple(b)], .13, M['dldark'], closed=False))
        P.append(C.lathe('foot', [(0, .0), (.34, .0), (.34, .05), (.2, .09), (0, .1)], segs=32, mat=M['steel']))
        P[-1].location = (s * (W / 2 - 1.0), -D / 2 - .55, .08)
    # the name, on a dark panel standing over the entrance
    q('dldark', (19.5, .5, 2.3), (0, -D / 2 - .95, H + 1.55), .05)
    q(trimlit, (19.3, .05, .05), (0, -D / 2 - 1.22, H + .5), .006)
    P.append(letters(name, 1.02, M['lightbox'], (0, -D / 2 - 1.23, H + 1.78), depth=.06, bevel=.012, spacing=1.12))
    P.append(letters(sub, .32, M[sign], (0, -D / 2 - 1.23, H + .94), depth=.03, bevel=.005, spacing=1.5))
    # plinths on the terrace for the cars outside: a turned stone disc with a lit edge
    for x in (-13.5, 13.5):
        o = C.lathe('plinth', [(0, 0), (2.95, 0), (3.0, .05), (3.0, .2), (2.92, .26), (0, .26)], segs=96, mat=M['dlstone'])
        o.location = (x, -D / 2 - 4.4, 0)
        P.append(o)
        o = C.lathe('plit', [(3.005, .08), (3.03, .1), (3.005, .12)], segs=96, mat=M[trimlit], cap=False)
        o.location = (x, -D / 2 - 4.4, 0)
        P.append(o)
    # the forecourt out to the pavement: big pale slabs with open joints, a darker drive to each side
    y1 = -D / 2 - 1.2
    nx, ny = 14, max(2, round((reach + y1) / 2.9))
    sx, sy = W / nx, (reach + y1) / ny
    for i in range(nx):
        for j in range(ny):
            q('dlconc' if 2 <= i <= 11 else 'dlslab', (sx - .02, sy - .02, .07), (-W / 2 + (i + .5) * sx, y1 - (j + .5) * sy, .0), .006, .5)
    q('dark', (W, reach + y1, .03), (0, (y1 - reach) / 2, .0), 0)
    # the service side: two roller doors at the back, a canopy, lamps, the plant on the roof
    for x in (-11, -5):
        ST.add('dldark', (4.3, .16, 4.1), (x, -.1, 2.15), .02, back, .8)
        for i in range(17):
            ST.add('zinc', (3.9, .05, .2), (x, -.2 - .012 * (i % 2), .25 + i * .225), .012, back, .8)
        ST.add('dlstrip', (1.2, .12, .06), (x, -.3, 4.5), .01, back, .8)
    ST.add('dldark', (1.1, .12, 2.2), (4, -.1, 1.2), .012, back, .8)
    ST.add('dldark', (12, 1.4, .14), (-8, -.7, 4.75), .02, back, .8)
    for x, y in ((-9, 5), (3, 6), (11, 4)):
        acunit(M, P, x, y, H + .55)
    q('dldark', (26, .1, 1.5), (1, 1.4, H + 1.25), .01)
    for i in range(44):
        q('dldark', (.06, .16, 1.5), (-11.9 + i * .6, 1.32, H + 1.25), .006)
    # planters along the terrace's edge
    for s in (-1, 1):
        for x in (6.2, 9.0):
            q('dlstone', (2.0, .7, .55), (s * x, -D / 2 - .55, .35), .03)
    return bake([p for p in P if p] + ST.build(M)), f'{name}, a car dealership', {'origin': (0, 0, 0)}, {'_keep_origin': True}, {'dir': (-.42, -1.0, .30), 'zoom': .95}


BUILD = {'dl_empire': lambda: dealer('EMPIRE MOTORCARS', 'CORSARIO   REGENT   BRAWN   RIDGELINE', 'dlgoldlit', 'dlgold', True, 'dlgoldlit'),
         'dl_westgate': lambda: dealer('WESTGATE MOTORS', 'KITSUNE   HALDEN   VOLTA   RIDGELINE', 'dlredlit', 'dlred', False, 'dlredlit', 32.4)}

if __name__ == '__main__':
    C.run(BUILD)
