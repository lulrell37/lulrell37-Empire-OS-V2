"""Inside Empire Arms (src/armoryIn.js furnishes it; owner, 2026-12-22: "Gun store + range"). Fronts face -Y; metres; origin on the floor in the
middle (wall pieces: their back is +Y at 0; hanging pieces: their top). The guns on the wall and in the case are the game's own (tools/weapons/arms.py).
    .tools/blender.sh -b -t 3 --python tools/interiors/armory.py -- all | ea_wall ea_case ...
"""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import night_in as N
from night_in import (D, C, Lz, rb, turned, pipe, at, flat, glow, RX, RY, RZ, TAU, softbox, T, cyl, V, ME, WD, LE, GL)
from mathutils import Matrix
D.MAKE.update({
    'easlat': lambda: C.pbr('ea_slat', asset='Wood051', tint=(.075, .062, .052), mix=.8, rough=.5, normal=.5),
    'eaoak': lambda: C.pbr('ea_oak', asset='Wood051', tint=(.36, .21, .10), mix=.5, rough=.42, normal=.6),
    'easteel': lambda: C.pbr('ea_steel', asset='Metal032', tint=(.05, .053, .058), mix=.9, rough=.42, metal=.7, normal=.35),
    'eabr': ME('ea_brushed', (.62, .63, .65), .3), 'eafelt': lambda: flat('ea_felt', (.012, .03, .022), .95),
    'eawarm': GL('ea_warmline', (1.0, .86, .62), (1.0, .76, .44), 2.2), 'eacool': GL('ea_line', (.96, .97, 1.0), (.94, .97, 1.0), 2.4),
    'eafoam': lambda: flat('ea_foam', (.035, .037, .042), .98), 'earub': lambda: C.pbr('ea_rubber', asset='Concrete034', tint=(.05, .05, .052), mix=.95, rough=.95, normal=.9),
    'eapap': lambda: flat('ea_paper', (.80, .77, .68), .9), 'eaink': lambda: flat('ea_ink', (.02, .02, .022), .85), 'eared': lambda: flat('ea_red', (.60, .03, .02), .5),
    'eayel': lambda: flat('ea_yellow', (.78, .52, .03), .5), 'eawht': lambda: flat('ea_white', (.80, .80, .78), .4), 'eagreen': lambda: flat('ea_green', (.05, .15, .08), .5), 'eablue': lambda: flat('ea_blue', (.03, .09, .28), .5),
})



def b_wall():
    """3 m of slatted walnut with a lit head and a shelf at the foot: pegs for three long guns, one over another"""
    M = Lz()
    P = [rb(M, 'easteel', (3.0, .03, 2.5), (0, -.015, 1.25), .003)]
    for i in range(21):
        P.append(rb(M, 'easlat', (2.92, .022, .088), (0, -.041, .42 + i * .098), .003))
    for s in (-1, 1):
        P.append(rb(M, 'easteel', (.05, .10, 2.5), (s * 1.5, -.05, 1.25), .005))
    P += [rb(M, 'easteel', (3.05, .26, .09), (0, -.13, 2.52), .006), rb(M, 'eawarm', (2.8, .03, .012), (0, -.215, 2.47), .003)]
    P += [rb(M, 'eaoak', (2.96, .30, .035), (0, -.15, .36), .005), rb(M, 'easteel', (2.96, .28, .33), (0, -.14, .165), .006)]
    for i in range(3):
        P += [rb(M, 'easteel', (.94, .012, .27), (-.98 + i * .98, -.284, .175), .004), pipe(M, 'eabr', [(-1.08 + i * .98, -.292, .25), (-1.08 + i * .98, -.318, .25), (-.88 + i * .98, -.318, .25), (-.88 + i * .98, -.292, .25)], .006)]
    for z in (.92, 1.45, 1.98):                 # two padded cradles a gun, a card holder under it
        for x in (-.30, .30):
            P += [pipe(M, 'eabr', [(x, -.05, z - .055), (x, -.145, z - .055), (x, -.155, z - .03)], .007), rb(M, 'rub', (.028, .075, .014), (x, -.112, z - .045), .004)]
        P += [rb(M, 'eabr', (.20, .006, .075), (1.12, -.058, z), .002), rb(M, 'eawht', (.188, .003, .063), (1.12, -.063, z), .001)]
        for k in range(3):
            P.append(rb(M, 'eaink', (.13 - .03 * k, .001, .006), (1.10 - .015 * k, -.0652, z + .018 - .017 * k), 0))
    return P, 'the gun wall', {}


def b_case():
    """the counter: an oak and steel body, glass top and front, green felt inside, lit"""
    M = Lz()
    P = [rb(M, 'eaoak', (2.2, .60, .50), (0, 0, .33), .008), rb(M, 'easteel', (2.14, .54, .08), (0, .0, .04), .004), rb(M, 'easteel', (2.24, .64, .03), (0, 0, .595), .006)]
    for i in range(4):
        P.append(rb(M, 'eaoak', (.50, .014, .40), (-.81 + i * .54, -.304, .335), .006))
    P += [rb(M, 'eafelt', (2.12, .54, .02), (0, .0, .625), .004), rb(M, 'eafelt', (2.10, .30, .03), (0, .08, .70), .004)]
    P += [rb(M, 'gls', (2.2, .008, .37), (0, -.306, .80), .001), rb(M, 'gls', (2.22, .64, .012), (0, 0, .995), .002)]
    P += [rb(M, 'gls', (.008, .60, .37), (s * 1.10, 0, .80), .001) for s in (-1, 1)]
    P += [rb(M, 'easteel', (.022, .022, .39), (s * 1.10, -.306, .80), .003) for s in (-1, 1)] + [rb(M, 'easteel', (.022, .022, .39), (s * 1.10, .306, .80), .003) for s in (-1, 1)]
    P += [rb(M, 'eabr', (2.22, .02, .016), (0, -.31, .982), .003), rb(M, 'eawarm', (2.1, .016, .010), (0, -.285, .972), .002)]
    P += [rb(M, 'easteel', (1.06, .010, .34), (s * .54, .304 + .006 * s, .80), .003) for s in (-1, 1)]
    P += [rb(M, 'eawht', (.075, .045, .003), (-.78 + i * .52, -.20, .640), .001) for i in range(4)]
    P += [cyl(M, 'eabr', .012, .012, (-.02, .318, .80), 16, .001)]
    return P, 'the glass counter', {}


def b_ammo():
    """a shelf of boxed rounds, four colours by calibre, the printed end facing out"""
    M = Lz()
    P = [rb(M, 'easteel', (2.0, .42, .06), (0, -.21, .03), .004), rb(M, 'easteel', (2.0, .015, 2.1), (0, -.008, 1.05), .002)]
    P += [rb(M, 'easteel', (.03, .42, 2.1), (s * 1.0, -.21, 1.05), .004) for s in (-1, 1)] + [rb(M, 'easteel', (2.03, .44, .05), (0, -.22, 2.12), .005), rb(M, 'eawarm', (1.9, .02, .01), (0, -.40, 2.092), .002)]
    K = [('eared', .115, .06, .075), ('eablue', .13, .065, .08), ('eayel', .12, .115, .07), ('eagreen', .14, .085, .09)]
    for r in range(5):
        z = .10 + r * .40
        P += [rb(M, 'eaoak', (1.96, .39, .025), (0, -.205, z), .003), rb(M, 'eabr', (1.96, .006, .034), (0, -.403, z + .004), .001)]
        c, w, h, d = K[r % 4]
        n = int(1.86 / (w + .008))
        for i in range(n):
            up = 2 + (i * 7 + r * 5) % 2 if h > .08 else 3 + (i * 5 + r) % 2
            for k in range(up):
                x = -.93 + w / 2 + i * (w + .008)
                j = ((i * 13 + k * 7 + r) % 5 - 2) * .0025
                P.append(rb(M, c, (w, .17, h - .003), (x, -.285 + j, z + .0135 + h / 2 + k * h), .0015))
                if k == up - 1 or k == 0:
                    P += [rb(M, 'eawht', (w * .82, .0012, h * .38), (x, -.371 + j, z + .0135 + h * .62 + k * h), 0), rb(M, 'eaink', (w * .5, .0012, h * .09), (x - w * .1, -.3722 + j, z + .0135 + h * .64 + k * h), 0)]
    return P, 'shelves of rounds', {}


def b_bay():
    """a firing point: the bench he stands at, sound walls either side with their foam, the number, the switch for the target, a lamp"""
    M = Lz()
    P = []
    for s in (-1, 1):
        P += [rb(M, 'easteel', (.07, 1.9, 2.2), (s * .74, .15, 1.15), .006)]
        for i in range(9):
            for k in range(9):
                P.append(at(rb(M, 'eafoam', (.022, .19, .20), (0, 0, 0), .009), (s * .694, -.66 + i * .2, .30 + k * .222), RZ(0) @ RX((i + k) % 2 * 90)))
        P.append(rb(M, 'eabr', (.075, .02, 2.2), (s * .74, -.805, 1.15), .004))
        P += [rb(M, 'gls', (.012, .8, .9), (s * .74, -1.21, 1.6), .002)]
    P += [rb(M, 'easteel', (1.42, .46, .04), (0, .80, 1.0), .006), rb(M, 'rub', (1.36, .40, .010), (0, .80, 1.025), .003), rb(M, 'eabr', (1.42, .02, .06), (0, .565, 1.0), .004)]
    P += [rb(M, 'easteel', (1.42, .06, .92), (0, .98, .52), .006)]
    P += [rb(M, 'easteel', (1.55, 2.0, .06), (0, .15, 2.28), .008), rb(M, 'eacool', (1.1, .06, .02), (0, -.1, 2.245), .004)]
    P += [rb(M, 'eayel', (.05, .006, .12), (.52, .555, 1.2), .001), rb(M, 'easteel', (.10, .06, .18), (.60, .60, 1.16), .006), cyl(M, 'eared', .016, .02, (.60, .565, 1.20), 20, .002, RX(90)), cyl(M, 'eagreen', .016, .02, (.60, .565, 1.12), 20, .002, RX(90))]
    P += [rb(M, 'easteel', (.30, .03, .30), (0, -.86, 2.13), .006)]
    return P, 'a firing point', {}


def b_target():
    """hangs from the rail (origin = the middle of the paper): a grey figure with its scoring rings, on card, in a clip"""
    M = Lz()
    P = [rb(M, 'eapap', (.56, .006, .88), (0, 0, 0), .0)]
    body = [(-.19, -.40), (.19, -.40), (.20, .06), (.16, .15), (.065, .19), (.06, .215), (.085, .26), (.085, .32), (.05, .385), (0, .40), (-.05, .385), (-.085, .32), (-.085, .26), (-.06, .215), (-.065, .19), (-.16, .15), (-.20, .06)]
    o = C.mesh_obj('fig', [(x, -.0036, z) for x, z in body], [tuple(range(len(body)))], M['eaink'])
    P.append(o)
    for r in (.17, .125, .08, .04):
        for sx, sz in ((r, r * 1.25),):
            P.append(C.poly_tube('ring', [(sx * math.cos(TAU * i / 56), -.0042, -.06 + sz * math.sin(TAU * i / 56)) for i in range(56)], .0012, M['eawht'], closed=True, sides=4))
    P.append(C.poly_tube('hring', [(.045 * math.cos(TAU * i / 40), -.0042, .315 + .055 * math.sin(TAU * i / 40)) for i in range(40)], .0012, M['eawht'], closed=True, sides=4))
    P += [rb(M, 'easteel', (.60, .03, .035), (0, .0, .455), .004)] + [rb(M, 'eabr', (.05, .036, .05), (x, 0, .445), .003) for x in (-.2, .2)]
    P += [pipe(M, 'easteel', [(x, 0, .47), (x * .3, 0, .78)], .007) for x in (-.2, .2)] + [rb(M, 'easteel', (.18, .12, .10), (0, 0, .82), .01)] + [cyl(M, 'eabr', .022, .015, (x, y, .885), 20, .002, RX(90)) for x in (-.05, .05) for y in (-.03, .03)]
    return P, 'a paper target', {}


def b_trap():
    """6.4 m of the far wall: hung rubber sheets over the granulate slope, a lit line, deflector plates above"""
    M = Lz()
    P = [rb(M, 'easteel', (6.4, .05, 3.0), (0, -.025, 1.5), .004)]
    s = C.mesh_obj('slope', [(-3.2, -1.5, .02), (3.2, -1.5, .02), (3.2, -.05, 1.25), (-3.2, -.05, 1.25), (-3.2, -.05, .02), (3.2, -.05, .02)], [(0, 1, 2, 3), (0, 3, 4), (1, 5, 2)], M['earub'])
    C.uv_box(s, .8)
    P.append(s)
    P.append(rb(M, 'easteel', (6.4, .05, .22), (0, -1.52, .11), .006))
    for i in range(16):
        P.append(at(rb(M, 'earub', (.41, .022, 2.0), (0, 0, 0), .004, ), (-3.0 + i * .4, -.36 - .03 * (i % 2), 1.98), RX(0) @ RZ(((i * 37) % 7 - 3) * .7)))
    P += [rb(M, 'easteel', (6.4, .5, .05), (0, -.38, 3.0), .006)]
    P += [at(rb(M, 'easteel', (6.4, .02, .55), (0, 0, 0), .003), (0, -1.05 - k * .9, 2.85), RX(-38)) for k in range(2)]
    P += [rb(M, 'eacool', (6.0, .07, .03), (0, -1.55, 2.62), .004)]
    return P, 'the bullet trap', {}


def b_rail():
    """four lanes of overhead track, 11.6 m long (origin = the track's underside, the middle of the range), rods to the roof, a light bar and two steel baffles"""
    M = Lz()
    P = []
    for i in range(4):
        y = -2.325 + i * 1.55
        P += [rb(M, 'easteel', (11.6, .06, .05), (0, y, .025), .004), rb(M, 'eabr', (11.6, .014, .012), (0, y, -.004), .002)]
        P += [rb(M, 'easteel', (.03, .03, .92), (x, y, .50), .003) for x in (-5.4, -1.8, 1.8, 5.4)]
    for x in (-4.6, -.4, 3.0):
        P += [rb(M, 'easteel', (.16, 6.2, .10), (x, 0, .62), .008), rb(M, 'eacool', (.10, 6.0, .02), (x, 0, .565), .003)]
    for x in (-2.6, 1.2):
        P.append(at(rb(M, 'easteel', (.02, 6.3, .55), (0, 0, 0), .003), (x, 0, .66), RY(28)))
    return P, 'the target rails', {}


def b_gear():
    """an open steel rack: folded vests, two duffels' worth of bags on hooks below the shelf, first aid boxes, masks in a tray"""
    M = Lz()
    P = [rb(M, 'easteel', (.04, .04, 2.0), (x, y, 1.0), .004) for x in (-.9, .9) for y in (-.03, -.47)]
    for z in (.12, .72, 1.30, 1.88):
        P += [rb(M, 'easteel', (1.86, .48, .03), (0, -.25, z), .004), rb(M, 'eaoak', (1.80, .43, .016), (0, -.25, z + .022), .003)]
    for i in range(3):                          # folded body armour, stacked
        for k in range(2):
            P.append(softbox('v', (.46, .34, .085), .03, .04, M['easteel' if False else 'rub'], loc=(-.58 + i * .58, -.25, .795 + k * .09)))
        P.append(rb(M, 'eawht', (.12, .002, .03), (-.58 + i * .58, -.422, .885), 0))
    for i in range(4):                          # first aid
        P += [rb(M, 'eared', (.30, .20, .19), (-.62 + i * .41, -.24, 1.435), .02), rb(M, 'eawht', (.10, .003, .03), (-.62 + i * .41, -.3415, 1.44), 0), rb(M, 'eawht', (.03, .003, .10), (-.62 + i * .41, -.3415, 1.44), 0), pipe(M, 'rub', [(-.68 + i * .41, -.24, 1.53), (-.67 + i * .41, -.24, 1.565), (-.57 + i * .41, -.24, 1.565), (-.56 + i * .41, -.24, 1.53)], .008)]
    for i in range(3):                          # bags on the bottom shelf
        P += [softbox('b', (.54, .36, .34), .11, .05, M['eagreen' if i == 1 else 'rub'], loc=(-.60 + i * .60, -.25, .315)), pipe(M, 'rub', [(-.74 + i * .6, -.30, .46), (-.70 + i * .6, -.32, .60), (-.50 + i * .6, -.32, .60), (-.46 + i * .6, -.30, .46)], .012)]
    P += [rb(M, 'eabr', (.62, .34, .012), (-.4, -.25, 1.92), .003)] + [softbox('m', (.17, .13, .07), .028, .03, M['rub'], loc=(-.6 + i * .2, -.25, 1.965)) for i in range(3)]
    for i in range(4):                          # ear defenders
        x = .18 + i * .2
        P += [pipe(M, 'rub', [(x - .075, -.25, 1.96)] + [(x - .075 * math.cos(math.pi * k / 8), -.25, 2.0 + .075 * math.sin(math.pi * k / 8)) for k in range(9)] + [(x + .075, -.25, 1.96)], .007)]
        P += [softbox('e', (.032, .075, .09), .015, .02, M['eayel' if i % 2 else 'eared'], loc=(x + s * .078, -.25, 1.965)) for s in (-1, 1)]
    return P, 'the gear rack', {}


def b_bench():
    """the gunsmith's bench: a vice, a lit magnifier, drawers, tools on a board, oil, a mat with a slide on it"""
    M = Lz()
    P = [rb(M, 'eaoak', (2.0, .72, .06), (0, -.36, .90), .008), rb(M, 'easteel', (.56, .62, .84), (-.68, -.36, .44), .006), rb(M, 'easteel', (.56, .62, .84), (.68, -.36, .44), .006)]
    for s in (-1, 1):
        for k in range(4):
            P += [rb(M, 'easteel', (.52, .012, .18), (s * .68, -.676, .15 + k * .2), .005), rb(M, 'eabr', (.16, .02, .012), (s * .68, -.692, .20 + k * .2), .003)]
    P += [rb(M, 'eagreen', (.80, .46, .008), (.05, -.38, .935), .002), rb(M, 'eabr', (.18, .026, .030), (.0, -.42, .955), .004), rb(M, 'gun', (.21, .012, .012), (.04, -.32, .946), .003), pipe(M, 'eabr', [(-.10, -.52, .944), (.10, -.50, .944)], .005)]
    P += [rb(M, 'easteel', (.12, .16, .10), (-.72, -.56, .98), .01), rb(M, 'easteel', (.13, .05, .08), (-.72, -.67, 1.06), .008), rb(M, 'easteel', (.13, .05, .08), (-.72, -.58, 1.06), .008), pipe(M, 'eabr', [(-.80, -.72, 1.03), (-.64, -.72, 1.03)], .007), pipe(M, 'eabr', [(-.72, -.58, 1.03), (-.72, -.74, 1.03)], .012)]
    P += [pipe(M, 'easteel', [(.80, -.10, .93), (.80, -.12, 1.35), (.45, -.34, 1.52), (.22, -.42, 1.38)], .012), turned(M, 'eawht', [(.075, 0), (.095, .0), (.10, .015), (.095, .035), (.075, .035)], (.20, -.42, 1.32), None, 40), turned(M, 'eacool', [(.076, .002), (.092, .002)], (.20, -.42, 1.317), None, 40)]
    P += [rb(M, 'easlat', (2.0, .025, .80), (0, -.013, 1.50), .004)]
    for i in range(9):
        x, L = -.84 + i * .17, .16 + (i * 7 % 5) * .03
        P += [pipe(M, 'eabr', [(x, -.035, 1.72), (x, -.035, 1.72 - L)], .0055), rb(M, ('eared', 'eayel', 'rub')[i % 3], (.026, .026, .09), (x, -.037, 1.74), .008)]
    for i in range(4):
        P += [turned(M, ('eayel', 'eared', 'eablue', 'eawht')[i], [(0, 0), (.028, 0), (.030, .004), (.030, .10), (.012, .125), (.008, .155), (0, .157)], (.50 + i * .08, -.16, .93), None, 24)]
    return P, 'the bench', {}


def b_word():
    """EMPIRE ARMS on the wall over the counter, lit from behind"""
    M = Lz()
    P = [T(M, 'EMPIRE ARMS', .34, 'eabr', (0, -.05, .2), None, None, .035, 1.18), rb(M, 'eawarm', (2.9, .012, .012), (0, -.012, -.04), .002), T(M, 'HALLORAN    BRANNOCK    KESTREL', .085, 'eawht', (0, -.03, -.16), None, None, .01, 1.3)]
    return P, 'the wall sign', {}


BUILDERS = {'ea_' + n[2:]: f for n, f in list(globals().items()) if n.startswith('b_') and callable(f) and f.__module__ == __name__}
if __name__ == '__main__':
    C.run(BUILDERS)
