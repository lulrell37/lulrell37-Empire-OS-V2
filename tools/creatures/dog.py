"""The dogs (owner's Sims list: pets, 2026-12-26). One anatomy from real proportions (elbow at half the height, a body a little longer than it is tall, hock at a
quarter, head two fifths), and what makes each breed itself: muzzle, skull, ears, bulk, tail, coat.
    BREED=lab .tools/blender.sh -b -t 3 --python tools/creatures/dog.py -- quick clay side head      the shape alone (out/creatures/dog_lab_*.png)
    .tools/blender.sh -b -t 3 --python tools/creatures/bake.py -- dog_lab                             the game's model (dog_<breed>.py are one line each)
Terms as in sculpt.py; 1 = the height of the withers.
"""
import os, sys, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from sculpt import *
import bmesh as bm
C.PREVIEW_DIR = os.path.join(C.ROOT, 'scratch', 'office-look3', 'out', 'creatures')
# size m; bw chest, hw loin, leg thickness; hs head; ml muzzle length, mw its width, md its depth; sw skull; ears; tail; lip how far the flews hang; crest neck thickness; hair length of coat (for the fur in the game)
BREEDS = {
    'lab':      dict(H=.57, bw=1.06, lw=1.05, hs=1.00, ml=1.00, mw=1.06, md=1.0, sw=1.04, ear='drop', tail='otter', lip=.010, neck=1.05),
    'shepherd': dict(H=.63, bw=.98, lw=.98, hs=1.00, ml=1.16, mw=.90, md=.92, sw=.98, ear='prick', tail='brush', lip=.002, neck=1.18),
    'pit':      dict(H=.48, bw=1.22, lw=1.14, hs=1.04, ml=.78, mw=1.24, md=1.08, sw=1.22, ear='rose', tail='whip', lip=.012, neck=1.16),
    'rott':     dict(H=.64, bw=1.22, lw=1.20, hs=1.03, ml=.82, mw=1.24, md=1.10, sw=1.18, ear='tri', tail='otter', lip=.018, neck=1.22),
    'cane':     dict(H=.67, bw=1.16, lw=1.18, hs=1.04, ml=.80, mw=1.34, md=1.24, sw=1.16, ear='tri', tail='whip', lip=.030, neck=1.20),
    'frenchie': dict(H=.31, bw=1.46, lw=1.36, hs=1.34, ml=.30, mw=1.50, md=1.10, sw=1.18, ear='bat', tail='dock', lip=.026, neck=1.30),
    'husky':    dict(H=.56, bw=1.04, lw=1.00, hs=.96, ml=1.00, mw=.92, md=.92, sw=1.04, ear='prick', tail='curl', lip=.002, neck=1.24),
}
NAME = os.environ.get('BREED', 'lab'); B = BREEDS[NAME]; H = B['H']; VOX = .004
POLL, SLOPE = A(.575, 0, 1.400), math.radians(-13); _cs, _sn = math.cos(SLOPE), math.sin(SLOPE)
def use(n):
    global NAME, B, H; NAME = n; B = BREEDS[n]; H = B['H']
# the head has its own level: u from the back of the skull to the nose, v up. The muzzle (u > .195) is drawn longer or shorter, wider or narrower
def _u(u): return u if u < .195 else .195 + (u - .195) * B['ml']
def hw(u, x, v): s = B['hs']; k = float(smooth((u - .15) / .07)); return (POLL[0] + s * (_u(u) * _cs - v * _sn), x * s * (B['sw'] * (1 - k) + B['mw'] * k), POLL[2] + s * (_u(u) * _sn + v * _cs))
def huv(P):
    d = (P - POLL) / B['hs']; u = d[:, 0] * _cs + d[:, 2] * _sn; v = -d[:, 0] * _sn + d[:, 2] * _cs; u = np.where(u < .195, u, .195 + (u - .195) / B['ml']); k = smooth((u - .15) / .07); return u, d[:, 1] / (B['sw'] * (1 - k) + B['mw'] * k), v
EYE = (.186, .050, -.024)


def body(voxel):
    global VOX; VOX = voxel; K = Clay(); w, l, n = B['bw'], B['lw'], B['neck']; flat = B['ml'] < .5; d = B['md']
    tuck = .0 if w < 1.15 else -.02
    K.trunk([(-.535, .800, .715, .028, .5, 2), (-.505, .868, .650, .070, .5, 2.1), (-.445, .925, .610, .108 * (.5 + .5 * w), .52, 2.2), (-.350, .958, .600, .126 * (.4 + .6 * w), .56, 2.2), (-.240, .956, .622 + tuck, .120 * (.4 + .6 * w), .56, 2.2), (-.130, .944, .592 + tuck, .126 * (.2 + .8 * w), .52, 2.2), (-.010, .944, .536, .142 * w, .48, 2.2),
             (.100, .956, .494, .150 * w, .46, 2.2), (.190, .984, .478, .146 * w, .46, 2.2), (.255, 1.0, .490, .134 * w, .46, 2.2), (.325, 1.010, .530, .118 * w, .44, 2.2), (.390, 1.050, .600, .102 * n, .42, 2.1), (.445, 1.120, .700, .090 * n, .42, 2.1), (.500, 1.205, .800, .082 * n, .44, 2.1), (.555, 1.290, .900, .078 * n, .46, 2.1), (.610, 1.350, .990 + .06, .066, .5, 2.1), (.650, 1.360, 1.12, .040, .5, 2)])
    T = Clay(); b = B['lip']
    T.trunk([(-.040, -.030, -.100, .026, .5, 2), (-.012, -.008, -.134, .058, .55, 2.1), (.035, .012, -.150, .080, .60, 2.2), (.085, .020, -.158, .088, .58, 2.2), (.135, .016, -.158, .086, .54, 2.2), (.170, .002, -.152, .073, .50, 2.3), (.200, -.022, -.146 * d, .058, .46, 2.4),
             (.240, -.040, -.142 * d, .050, .46, 2.6), (.290, -.046, -.138 * d, .047, .46, 2.6), (.335, -.050, -.133 * d, .044, .46, 2.6), (.375, -.054, -.126 * d, .040, .48, 2.5), (.402, -.060, -.114 * d, .032, .5, 2.3), (.418, -.070, -.100 * d, .018, .5, 2)], 56, 8)
    K.add([hw(*q) for q in np.concatenate(T.V)], T.F)
    egg = lambda c, r, sides=(1, -1): K.egg(hw(*c), [q * B['hs'] for q in r], (_cs, 0, _sn), sides)
    egg((.092, .066, -.078), (.060, .026, .052)); egg((.075, .042, .004), (.075, .040, .022)); egg((.176, .044, .004), (.024, .020, .014))        # the chewing muscle, the two halves of the skull, the brow
    egg((.405, 0, -.068), (.022, .026, .019), (1,)); egg((.318, .036, -.100 * d), (.075, .015, .030)); egg((.330, .034, -.118 * d - b * .5), (.055, .012, .016 + b))      # nose, the pads the whiskers grow in, the flews
    # ears
    ear = B['ear']; E = lambda *q: A(*hw(*q))
    def flap(L, W, t, bow=.0):
        Q = catmull([E(*q) for q in L], 5); WW = catmull([[q] for q in W], 5)[:, 0]
        for s in (1, -1):
            R = []
            for i, q in enumerate(Q):
                a = Q[min(i + 1, len(Q) - 1)] - Q[max(i - 1, 0)]; a /= np.linalg.norm(a); side = A(*ax) - a * (A(*ax) @ a); side /= np.linalg.norm(side); nn = np.cross(a, side); g = WW[i] * B['hs']; R.append([(q + side * math.cos(z) * g + nn * (math.sin(z) * t + bow * g * math.cos(z) ** 2)) * (1, s, 1) for z in np.arange(24) / 24 * math.tau])
            K.rings(R)
    if ear in ('drop', 'tri'): ax = (_cs, 0, _sn); k = 1 if ear == 'drop' else .74; flap([(.022, .058, .004), (.030, .086, .004), (.044, .100, -.028 * k), (.056, .101, -.070 * k), (.064, .097, -.108 * k), (.070, .092, -.134 * k)], [.026, .040, .050, .049, .036, .012], .0085, .10)
    elif ear == 'rose': ax = (_cs, 0, _sn); flap([(.030, .052, .010), (.026, .078, .024), (.018, .098, .018), (.020, .112, -.008), (.034, .118, -.034)], [.022, .032, .032, .024, .008], .0080, .14)
    else: ax = (.45, 1, 0); big = 1.12 if ear == 'bat' else 1; flap([(.030, .046, .000), (.026, .054, .036), (.022, .060, .078 * big), (.022, .064, .116 * big), (.024, .066, .148 * big)], [.040, .044, .037 * big, .025 * big * big, .006 * big * big], .0085, -.30)
    # shoulder: blade, the point, upper arm; breastbone
    x = .5 + .5 * w
    K.egg((.265, .092 * x, .800), (.165, .040, .078), (.40, -.1, -1)); K.egg((.325, .088 * x, .665), (.090, .044, .062), (.6, .1, -1)); K.egg((.245, .108 * x, .600), (.115, .044, .070), (-.7, .05, -1)); K.egg((.385, .040 * x, .640), (.095, .048, .060), (-.25, 0, 1)); K.egg((.300, .048, .530), (.10, .046, .050), (1, 0, .1))
    # quarters
    K.egg((-.330, .086 * x, .850), (.150, .056, .085), (1, 0, -.1)); K.egg((-.360, .102 * x, .700), (.165, .050 * l, .105), (.10, .05, -1)); K.egg((-.435, .078 * x, .690), (.145, .044 * l, .060), (.15, .05, -1)); K.egg((-.285, .108 * x, .640), (.115, .038 * l, .062), (.10, .05, -1))
    fx, hx = .094 * (.35 + .65 * w), .094 * (.45 + .55 * w)
    K.limb([(.235, fx + .012, .620, .046 * l, .080), (.200, fx + .012, .545, .042 * l, .066), (.202, fx + .008, .460, .036 * l, .048 * l), (.214, fx + .004, .360, .029 * l, .037 * l), (.221, fx, .265, .0265 * l, .031 * l), (.223, fx, .215, .0285 * l, .0325 * l), (.219, fx, .165, .0245 * l, .0275 * l), (.226, fx, .100, .0255 * l, .0275 * l), (.244, fx, .055, .031 * l, .032 * l), (.256, fx, .034, .033 * l, .032)])
    K.egg((.165, fx + .012, .520), (.030, .018, .020), (0, 0, 1)); K.egg((.206, fx + .010, .440), (.100, .031 * l, .038 * l), (.08, 0, -1)); K.egg((.196, fx, .205), (.014, .014, .012), (0, 0, 1))    # the point of the elbow, forearm, the pad behind the wrist
    K.limb([(-.375, hx + .004, .790, .048 * l, .105), (-.335, hx + .012, .670, .050 * l, .100), (-.300, hx + .012, .570, .045 * l, .080), (-.312, hx + .008, .490, .037 * l, .058), (-.372, hx + .003, .405, .0275 * l, .042 * l), (-.438, hx, .325, .0225 * l, .032 * l), (-.478, hx, .268, .0235 * l, .033 * l), (-.486, hx, .215, .0225 * l, .029 * l), (-.476, hx, .145, .0215 * l, .0255 * l), (-.468, hx, .090, .0235 * l, .0265 * l), (-.452, hx, .052, .0295 * l, .031 * l), (-.440, hx, .033, .031 * l, .031)])
    K.egg((-.325, hx + .010, .465), (.090, .028 * l, .036), (-.55, 0, -1)); K.egg((-.506, hx, .278), (.026, .0125 * l, .013), (-.35, 0, 1)); K.limb([(-.400, hx + .001, .435, .010, .013), (-.455, hx, .365, .0085, .011), (-.503, hx, .290, .010, .012)])
    for f0, x0 in ((.272, fx), (-.425, hx)):     # the paws: a pad behind, four toes, each bent up at its knuckle
        K.egg((f0 - .012, x0, .030), (.042, .036 * l, .029))
        for q, (dx, df) in enumerate(((-.030, -.006), (-.0105, .013), (.0105, .013), (.030, -.006))): K.egg((f0 + .022 + df, x0 + dx * l, .034), (.024, .0128 * l, .023), (1, dx * 6, -.25)); K.egg((f0 + .040 + df, x0 + dx * l * 1.12, .017), (.017, .0118 * l, .0165), (1, dx * 6, 0))
    t = B['tail']; P = {'otter': [(-.470, 0, .905, .040, .036), (-.530, 0, .880, .037, .034), (-.590, 0, .800, .034, .032), (-.640, 0, .690, .029, .027), (-.665, 0, .570, .022, .021), (-.660, 0, .470, .013, .013), (-.652, 0, .440, .006, .006)],
        'brush': [(-.470, 0, .900, .036, .034), (-.530, 0, .860, .040, .044), (-.575, 0, .750, .046, .056), (-.595, 0, .610, .048, .060), (-.600, 0, .470, .042, .052), (-.620, 0, .340, .028, .034), (-.655, 0, .265, .008, .010)],
        'whip': [(-.470, 0, .895, .030, .028), (-.530, 0, .865, .025, .024), (-.590, 0, .775, .021, .020), (-.635, 0, .655, .017, .016), (-.665, 0, .540, .012, .012), (-.690, 0, .450, .006, .006)],
        'dock': [(-.480, 0, .860, .034, .030), (-.530, 0, .835, .030, .026), (-.560, 0, .800, .018, .018)],
        'curl': [(-.460, 0, .915, .036, .036), (-.520, 0, .960, .046, .050), (-.540, .004, 1.060, .054, .064), (-.480, .012, 1.140, .056, .068), (-.390, .024, 1.150, .050, .062), (-.320, .040, 1.090, .034, .044), (-.300, .050, 1.030, .010, .014)]}[t]
    K.limb(P, sides=(1,)); return K.fuse(voxel, 5)


def settle(S):
    P = S.P; f, x, z = P.T; q = (.004 / VOX) ** 2; hd = smooth((f - .50) / .06) * smooth((z - 1.02) / .06); m = (1 - hd) * smooth((z - .42) / .12); S.relax(m, int(90 * q)); g = smooth((z - .09) / .04) * smooth((.50 - z) / .06); S.relax(g, int(14 * q)); u, hx, v = huv(P); S.relax(hd * smooth((.17 - u) / .05) * .9, int(16 * q)); S.relax(np.full(len(P), .5), 4); return S


def work(S):
    s = S.stroke; h = lambda *L: [hw(*q) for q in L]; k = B['hs']; flat = B['ml'] < .5; d = B['md']; l = B['lw']; lip = B['lip']; eu, ex, ev = EYE
    fx, hx = .094 * (.35 + .65 * B['bw']), .094 * (.45 + .55 * B['bw'])
    # ---- the head
    s(h((-.01, 0, .02), (.08, 0, .03), (.165, 0, .012)), .020 * k, -.0065 * k, .9, .25, False)                                                # the furrow up the forehead
    s(h((eu - .026, ex + .006, ev + .020), (eu, ex + .002, ev + .026), (eu + .020, ex - .010, ev + .018)), .016 * k, .0055 * k, .9, .3)            # brow
    s(h((eu - .010, ex + .006, ev), (eu + .010, ex - .003, ev - .001)), .021 * k, -.0125 * k, .75, .15); s(h((eu + .022, ex - .016, ev - .008), (eu + .030, ex - .020, ev - .014)), .010 * k, -.005 * k, .9, .1)      # the socket, its inner corner
    s(h((eu - .022, ex + .010, ev - .012), (eu, ex + .002, ev - .021), (eu + .022, ex - .010, ev - .018)), .011 * k, .0036 * k, .9, .25)           # lower lid
    s(h((.215, .030, -.044), (.27, .030, -.056), (.33, .030, -.060)), .018 * k, -.0035 * k, .8, .3); s(h((.20, 0, -.028), (.29, 0, -.040), (.37, 0, -.046)), .015 * k, .0030 * k, .8, .3, False)      # beside the bridge; the bridge
    s(h((.150, .068, -.062), (.120, .084, -.056), (.080, .086, -.052)), .018 * k, .0045 * k, .8, .35)                                          # cheekbone
    s(h((.392, .020, -.106 * d), (.360, .038, -.114 * d - lip * .55), (.310, .044, -.118 * d - lip), (.255, .048, -.112 * d - lip * .8), (.205, .056, -.100 * d)), .0085 * k, -.0125 * k, 1, .12)       # the mouth
    s(h((.385, .024, -.098 * d), (.340, .040, -.106 * d - lip * .5), (.270, .047, -.104 * d - lip * .7)), .012 * k, .0035 * k, .9, .25)           # the upper lip over it
    s(h((.418, 0, -.066), (.416, 0, -.092), (.405, 0, -.108)), .0055 * k, -.0065 * k, 1, .15, False)                                            # the split under the nose
    s(h((.421, .010, -.066), (.414, .0185, -.066), (.402, .0245, -.070)), .0062 * k, -.0130 * k, .9, .12); s(h((.400, .016, -.050), (.398, .026, -.058), (.392, .029, -.072)), .0065 * k, -.0035 * k, 1, .2)      # nostrils; the edge of the nose leather
    for i in range(3): s(h((.36 - i * .022, .043, -.082 * d), (.35 - i * .022, .044, -.098 * d)), .0045 * k, -.0016 * k, 1, .4)                       # the rows the whiskers come out of
    if flat or lip > .024:   # folds over a short nose, and hanging from a heavy one
        for a, r in (((.196, .000), .010), ((.176, .030), .010)): s(h((a[0] + .010, .046, -.040 - a[1] * .3), (a[0] + .020, .024, -.026), (a[0] + .022, 0, -.020)), r * k, -.0085 * k * (1 if flat else .5), .9, .2)
        s(h((.150, .080, -.090), (.120, .088, -.130), (.090, .070, -.158)), .012 * k, -.006 * k, .9, .3)
    if B['ear'] in ('prick', 'bat'): s(h((.044, .052, .034), (.042, .058, .080), (.036, .062, .118)), .026 * k, -.013 * k, .8, .2, way=(-.85, -.45, 0))
    # ---- neck and trunk
    s([(.560, .058, 1.150), (.490, .072, 1.000), (.410, .096, .860), (.350, .110, .740)], .032, .006, .8, .3); s([(.590, .030, 1.080), (.520, .038, .930), (.450, .050, .790)], .022, -.007, .9, .3)
    s([(.250, .098, .945), (.290, .120, .830), (.335, .124, .720)], .026, .007, .8, .25); s([(.205, .115, .900), (.225, .140, .780), (.215, .145, .660)], .034, -.009, .8, .25); s([(.355, .110, .690), (.300, .124, .650), (.250, .125, .640)], .020, -.005, .9, .3)
    s([(.430, 0, .700), (.400, 0, .610), (.350, 0, .540)], .020, .006, .9, .3, False)
    for i in range(8): f = .130 - i * .036; s([(f + .015, .140, .800), (f, .155, .700), (f - .018, .145, .600)], .013, .0020, 1, .4)
    s([(-.180, .110, .850), (-.210, .125, .740), (-.205, .110, .660)], .042, -.011, .8, .25); s([(-.250, .090, .940), (-.290, .110, .915), (-.320, .115, .890)], .030, .006, .7, .4); s([(-.150, 0, .962), (0, 0, .955), (.120, 0, .965)], .020, -.0035, .8, .3, False)
    s([(-.460, .085, .800), (-.445, .110, .680), (-.400, .115, .580)], .022, -.008, .85, .3); s([(-.310, .120, .800), (-.280, .135, .680), (-.270, .125, .590)], .030, .005, .8, .3); s([(-.300, hx + .042, .560), (-.285, hx + .040, .530)], .022, .005, .9, .2)
    # ---- legs and feet: the string of the hock, bone in front, a cut between each toe
    s([(-.425, hx + .018, .375), (-.470, hx + .014, .315)], .015, -.0085, .9, .2); s([(-.425, hx - .016, .375), (-.470, hx - .014, .315)], .015, -.0070, .9, .2); s([(.246, fx + .018, .235), (.246, fx + .018, .205)], .012, .0025, .9, .2)
    for f0, x0 in ((.272, fx), (-.425, hx)):
        for q in (-.0205, 0, .0205): s([(f0 + .000, x0 + q * l, .060), (f0 + .032, x0 + q * l * 1.05, .050), (f0 + .054, x0 + q * l * 1.1, .026), (f0 + .056, x0 + q * l * 1.1, .006)], .0068, -.0100, .9, .15)
    S.write(); return S


def hard(S):
    P = S.P; r = np.random.default_rng(6); out = {'claw': Clay(), 'whisker': Clay()}; l = B['lw']; k = B['hs']; fx, hx = .094 * (.35 + .65 * B['bw']), .094 * (.45 + .55 * B['bw'])
    def rod(L, w, K, m=8, n=4):
        Q = catmull(L, n); R = []
        for i, q in enumerate(Q): d = Q[min(i + 1, len(Q) - 1)] - Q[max(i - 1, 0)]; d /= np.linalg.norm(d); u = np.cross(d, A(.01, 1, .02)); u /= np.linalg.norm(u); v = np.cross(d, u); g = w * (1 - .88 * (i / (len(Q) - 1)) ** 1.6); R.append([q + u * math.cos(a) * g * .75 + v * math.sin(a) * g for a in np.arange(m) / m * math.tau])
        K.rings(R)
    for f0, x0 in ((.272, fx), (-.425, hx)):
        for dx, df in ((-.030, -.006), (-.0105, .013), (.0105, .013), (.030, -.006)):
            for s in (1, -1): a = A(f0 + .050 + df, (x0 + dx * l * 1.12) * s, .021); rod([a, a + A(.012, 0, .001), a + A(.021, 0, -.007), a + A(.024, 0, -.016)], .0052, out['claw'])
    for s in (1, -1):
        for i in range(9): u0 = .355 - .020 * (i % 5) ; v0 = -.080 - .012 * (i // 3); a = A(*hw(u0, .043, v0 * B['md'])) * (1, s, 1); q = .055 + .035 * r.random(); rod([a, a + A(-.10 * q, s * q * .6, .05 * q), a + A(-.45 * q, s * q * 1.05, -.10 * q)], .0007, out['whisker'], 4, 3)
    obs = []
    for n in out: K = out[n]; o = C.mesh_obj('dog_' + n, [(v[1], -v[0], v[2]) for v in np.concatenate(K.V)], K.F, None, True); b = bm.new(); b.from_mesh(o.data); bm.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); C.set_smooth(o); obs.append(o)
    R = .0195 * k; eu, ex, ev = EYE; u, x, v = huv(P); M = np.nonzero((np.abs(u - eu) < .008) & (np.abs(v - ev) < .007) & (x > .02))[0]; surf = float(np.median(P[M, 1])) if len(M) else ex * k; c0 = A(*hw(eu, 0, ev)); look_ = A(.80, .60, .02); look_ /= np.linalg.norm(look_)
    c = A(float(np.median(P[M, 0])), surf, c0[2]) - look_ * R * .62
    for s in (1, -1):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=R, segments=64, ring_count=40, location=(c[1] * s, -c[0], c[2])); o = bpy.context.object; o.name = 'dog_eye'; C.set_smooth(o); me = o.data; a = me.color_attributes.new('paint', 'FLOAT_COLOR', 'POINT'); q = np.array([tuple(p.co) for p in me.vertices]) / R; t = np.degrees(np.arccos(np.clip(q @ A(look_[1] * s, -look_[0], look_[2]), -1, 1)))
        iris = {'husky': A(.16, .30, .46), 'cane': A(.20, .13, .06), 'pit': A(.16, .085, .035)}.get(NAME, A(.085, .036, .014)); col = np.where((t < 17)[:, None], A(.002, .002, .002), np.where((t < 42)[:, None], iris * (1.25 - .5 * np.abs(t - 28) / 14)[:, None], np.where((t < 47)[:, None], A(.006, .004, .003), A(.34, .30, .26)))); a.data.foreach_set('color', np.concatenate([col, np.ones((len(col), 1))], 1).ravel()); obs.append(o)
    return obs


BLACK, TAN, WHITE = (.011, .010, .010), (.20, .088, .030), (.62, .59, .54)
def paint(S, coat=0):
    P, N = S.P, S.N; f, x, z = P.T; n = lambda k, o=3, q=0.: fbm(P * k + q, o); mix = lambda a, b, t: a + (np.asarray(b) - a) * np.clip(t, 0, 1)[:, None]; u, hx, v = huv(P); hd = smooth((f - .555) / .05) * smooth((z - 1.05) / .08); ax = np.abs(x); wob = n(7) * .05
    T = lambda c: np.tile(A(*c), (len(P), 1)); belly = smooth((.60 - z + wob) / .10) * smooth((.10 - ax) / .05) * (f > -.45); leg = smooth((.40 - z + wob) / .10); chest = smooth((f - .30 + wob) / .05) * smooth((.86 - z) / .08) * smooth((.085 - ax) / .03); toes = smooth((.075 - z + wob * .6) / .02); ear = hd * smooth((np.abs(hx) - .070) / .012) * (u < .09)
    muz = hd * smooth((u - .225) / .05); mask = hd * smooth((u - .165 + wob * .4) / .05)
    if NAME == 'lab': c = T([(.014, .012, .011), (.52, .345, .165), (.062, .026, .013)][coat]); c = mix(c, c * 1.35, belly * .6); c = mix(c, c * .78, ear * .6)
    elif NAME == 'pit': c = T([(.17, .175, .19), (.30, .135, .052), (.020, .017, .016), (.60, .56, .50)][coat]); c = mix(c, WHITE, np.maximum(chest * smooth((.055 - ax + wob * .5) / .02), toes)); c = mix(c, WHITE, hd * smooth((.013 + .02 * smooth((u - .22) / .08) - np.abs(hx) + wob * .15) / .008) * (v > -.09) * (0 if coat == 2 else .9))
    elif NAME == 'shepherd': c = T((.27, .135, .052)); sad = smooth((z - .74 + n(5) * .09) / .10) * smooth((.42 - f) / .12); c = mix(c, (.018, .014, .012), np.maximum(sad, smooth((z - 1.10 + wob) / .1) * (1 - hd) * .55)); c = mix(c, (.020, .015, .012), mask * .95); c = mix(c, (.05, .03, .02), ear * .7); c = mix(c, (.38, .24, .12), np.maximum(belly, leg * .5))
    elif NAME == 'rott':
        c = T(BLACK); pts = np.maximum.reduce([leg * smooth((.36 - z + wob) / .06), chest * smooth((ax - .022) / .015), hd * smooth((u - .215) / .03) * smooth((np.abs(hx) - .024) / .010) * smooth((-.052 - v) / .015), hd * smooth(1 - np.hypot(u - .183, np.abs(hx) - .034, ) / .013) * (v > -.012), smooth((-.44 - f) / .03) * smooth((.80 - z) / .03) * smooth((.055 - ax) / .02)]); c = mix(c, (.24, .098, .030), pts)
    elif NAME == 'cane': c = T([(.022, .022, .024), (.105, .108, .115)][coat]); st = smooth((np.sin((z * 1.0 + f * .55 + n(4) * .16) * 62) - .35) / .5); c = mix(c, (.095, .058, .032), st * (.55 if coat == 0 else .15) * (1 - hd * .5)); c = mix(c, (.010, .010, .011), mask * .8); c = mix(c, WHITE, chest * smooth((.030 - ax + wob * .4) / .015) * .8)
    elif NAME == 'frenchie': c = T([(.42, .255, .125), (.030, .026, .025), (.62, .57, .50)][coat]); c = mix(c, (.018, .015, .014), mask * (.95 if coat == 0 else .25)); c = mix(c, WHITE, chest * smooth((.060 - ax) / .02) * .85)
    else:
        c = T((.085, .088, .095)); under = np.maximum.reduce([smooth((.70 - z + n(5) * .06) / .06), chest, hd * smooth((np.abs(hx) - .012 + .045 * smooth((u - .15) / .07) - .030 * smooth((.13 - u) / .05)) / .012) * smooth((.030 - v) / .02) * smooth((u - .06) / .04), smooth((f - .40) / .06) * smooth((1.12 - z) / .06) * smooth((.09 - ax) / .02)]); c = mix(c, (.72, .70, .67), under); c = mix(c, (.030, .031, .035), smooth((z - .90 + wob) / .06) * (1 - hd) * .6)
    # what no hair covers: nose, lips, the rims of the eyes, pads
    ns = hd * smooth(1 - np.sqrt(((u - .404) / .026) ** 2 + (np.minimum(0, .026 - np.abs(hx)) / .006) ** 2 + ((v + .066) / .024) ** 2) + .35); li = hd * smooth(1 - S.dist([hw(.392, .020, -.106 * B['md']), hw(.360, .038, -.114 * B['md'] - B['lip'] * .55), hw(.310, .044, -.118 * B['md'] - B['lip']), hw(.255, .048, -.112 * B['md'] - B['lip'] * .8), hw(.205, .056, -.100 * B['md'])])[0] / (.0085 * B['hs']))
    li = np.maximum(li, hd * smooth(1 - S.dist([A(*hw(.392, .020, -.106 * B['md'])) * (1, -1, 1), A(*hw(.310, .044, -.118 * B['md'] - B['lip'])) * (1, -1, 1), A(*hw(.205, .056, -.100 * B['md'])) * (1, -1, 1)])[0] / (.0085 * B['hs']))); rim = hd * smooth(1 - np.sqrt((u - EYE[0]) ** 2 + (v - EYE[2]) ** 2) / .026) * (np.abs(hx) > .02); pad = smooth((.010 - z) / .006)
    bare = np.maximum.reduce([ns, li, rim * .9, pad]); c = mix(c, (.012, .010, .010), bare); inner = hd * (B['ear'] in ('prick', 'bat')) * smooth((v - .020) / .02) * smooth((N[:, 0] - .35) / .2); c = mix(c, (.30, .15, .12), inner * .8)
    c = c * (1 + .13 * n(9, 2, 5) + .10 * n(40, 2, 1))[:, None]; c = np.clip(c, .003, 1); me = S.ob.data
    # how long the hair stands (the fur in the game reads it): 0 on nose and pads, short on face and shins, longest on the ruff, breeches and tail
    long = {'shepherd': 1., 'husky': 1.05, 'lab': .55}.get(NAME, .22); hl = np.clip((1 - bare) * (1 - inner * .7) * (.30 + .70 * (1 - hd) * (1 - leg * .7)) * long, 0, 1)
    for nm, q in (('paint', c), ('mask', np.stack([ns, bare, hl], 1))):
        a = me.color_attributes.get(nm) or me.color_attributes.new(nm, 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([q, np.ones((len(q), 1))], 1).ravel())


def hide():
    """short hair lying back along the body; wet leather at the nose"""
    m = bpy.data.materials.new('dog_hide'); m.use_nodes = True; T = m.node_tree; N, K = T.nodes, T.links; S = N['Principled BSDF']; co = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (330, 80, 130); K.new(co.outputs['Object'], mp.inputs[0]); t = N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 1; t.inputs['Detail'].default_value = 3; K.new(mp.outputs[0], t.inputs['Vector'])
    ma = N.new('ShaderNodeVertexColor'); ma.layer_name = 'mask'; sp = N.new('ShaderNodeSeparateColor'); K.new(ma.outputs[0], sp.inputs[0]); peb = N.new('ShaderNodeTexVoronoi'); peb.inputs['Scale'].default_value = 330; K.new(co.outputs['Object'], peb.inputs['Vector']); mx = N.new('ShaderNodeMix'); K.new(sp.outputs[0], mx.inputs[0]); K.new(t.outputs['Fac'], mx.inputs[2]); K.new(peb.outputs['Distance'], mx.inputs[3])
    bp = N.new('ShaderNodeBump'); bp.inputs['Distance'].default_value = .0009; bp.inputs['Strength'].default_value = .8; K.new(mx.outputs[0], bp.inputs['Height']); K.new(bp.outputs[0], S.inputs['Normal']); p = N.new('ShaderNodeVertexColor'); p.layer_name = 'paint'; r = N.new('ShaderNodeMapRange'); K.new(t.outputs['Fac'], r.inputs[0]); r.inputs[1].default_value = .3; r.inputs[2].default_value = .7; r.inputs[3].default_value = .72; r.inputs[4].default_value = 1.22
    g = N.new('ShaderNodeNewGeometry'); cav = N.new('ShaderNodeMapRange'); K.new(g.outputs['Pointiness'], cav.inputs[0]); cav.inputs[1].default_value = .45; cav.inputs[2].default_value = .55; cav.inputs[3].default_value = .62; cav.inputs[4].default_value = 1.2; k = N.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; K.new(r.outputs[0], k.inputs[0]); K.new(cav.outputs[0], k.inputs[1])
    v = N.new('ShaderNodeVectorMath'); v.operation = 'SCALE'; K.new(p.outputs[0], v.inputs[0]); K.new(k.outputs[0], v.inputs['Scale']); K.new(v.outputs[0], S.inputs['Base Color']); ro = N.new('ShaderNodeMapRange'); K.new(sp.outputs[1], ro.inputs[0]); ro.inputs[3].default_value = .62; ro.inputs[4].default_value = .30; K.new(ro.outputs[0], S.inputs['Roughness']); S.inputs['Specular IOR Level'].default_value = .4; return m


def others(obs):
    def flat(n, c, r): m = bpy.data.materials.new(n); m.use_nodes = True; q = m.node_tree.nodes['Principled BSDF']; q.inputs['Base Color'].default_value = (*c, 1); q.inputs['Roughness'].default_value = r; return m
    dark = NAME not in ('husky',); claw, whisk = flat('dog_claw', (.020, .017, .015) if dark else (.25, .20, .16), .35), flat('dog_whisker', (.05, .045, .04) if NAME != 'husky' else (.6, .6, .6), .5); ey = flat('dog_eye', (.03, .02, .01), .04); T = ey.node_tree; p = T.nodes.new('ShaderNodeVertexColor'); p.layer_name = 'paint'; T.links.new(p.outputs[0], T.nodes['Principled BSDF'].inputs['Base Color'])
    for o in obs: o.data.materials.clear(); o.data.materials.append(ey if 'eye' in o.name else whisk if 'whisker' in o.name else claw)


# ---- the skeleton (tools/creatures/bake.py)
def rig():
    fx, hx = .094 * (.35 + .65 * B['bw']), .094 * (.45 + .55 * B['bw']); curl = B['tail'] == 'curl'; nose = hw(.42, 0, -.07)
    spine = [(-.52, 0, .77, .10), (-.42, 0, .77, .15), (-.28, 0, .78, .17), (-.12, 0, .76, .18), (.05, 0, .73, .20), (.20, 0, .74, .22), (.33, 0, .78, .20), (.42, 0, .87, .17), (.50, 0, 1.00, .14), (.57, 0, 1.12, .13), (.62, 0, 1.24, .13), (.74, 0, 1.28, .12), (nose[0], 0, nose[2], .08)]; at = lambda v: float(np.interp(v, [p[0] for p in spine], range(len(spine))))
    hind = [(-.360, hx, .800, .11), (-.300, hx + .012, .570, .085), (-.330, hx + .008, .470, .060), (-.400, hx, .370, .040), (-.478, hx, .268, .036), (-.482, hx, .170, .028), (-.462, hx, .070, .034), (-.415, hx, .02, .050)]
    fore = [(.320, fx, .660, .085), (.215, fx + .012, .540, .065), (.205, fx + .006, .430, .046), (.219, fx, .290, .034), (.222, fx, .210, .032), (.222, fx, .120, .030), (.248, fx, .050, .034), (.290, fx, .02, .045)]
    tail = [(-.44, 0, .90, .040), (-.52, 0, .95, .05), (-.545, 0, 1.06, .06), (-.48, .01, 1.14, .06), (-.39, .02, 1.15, .06), (-.31, .045, 1.06, .05)] if curl else [(-.44, 0, .90, .040), (-.525, 0, .880, .038), (-.585, 0, .79, .04), (-.630, 0, .66, .05), (-.650, 0, .50, .05), (-.655, 0, .30, .05)]
    sd = lambda L, s: [(f, x * s, z, r) for f, x, z, r in L]; hz = POLL[2] - .13
    def hard_weigh(P):
        f, x, z = P.T; W = {}; foot = z < .06; s_ = np.where(x > 0, '_l', '_r')
        for s in ('_l', '_r'): W['foot' + s] = (foot & (f < 0) & (s_ == s)).astype(float); W['hand' + s] = (foot & (f > 0) & (s_ == s)).astype(float)
        W['head'] = (~foot).astype(float); return W
    def charts(P, N):
        f, x, z = P.T; L = (x > 0).astype(int); ax = np.abs(x); c = np.where(f > -.12, 0, 2) + L; leg = (z < .47) & (ax > .02); c = np.where(leg, 4 + L + 2 * (ax > np.where(f > 0, fx, hx)) + 4 * (f > 0), c); hd = (f > .555) & (z > 1.02); u, q, v = huv(P); ear = hd & (np.abs(q) > .082) & (u < .10); c = np.where((f > .40) & ~hd & ~leg, 14 + L, c); c = np.where(hd, 18 + L, c); return np.where(ear, 20 + L + 2 * (N[:, 1] * np.sign(x) > 0), c)
    return {'charts': charts, 'tris': 15000, 'head_from': .555, 'is_head': lambda P: (P[:, 0] > .555) & (P[:, 2] > 1.02), 'about': 'a dog: ' + NAME, 'hard_weigh': hard_weigh, 'hard_ratio': .7, 'dense': lambda P: .30 + .70 * smooth((P[:, 0] - .56) / .06) * (P[:, 2] > 1.02) + .45 * smooth((.09 - P[:, 2]) / .03),
        'bones': [('root', None, (0, 0, 0)), ('hips', 'root', (-.30, 0, .83)), ('spine', 'hips', (-.08, 0, .80)), ('chest', 'spine', (.14, 0, .80)), ('neck1', 'chest', (.38, 0, .86)), ('neck2', 'neck1', (.50, 0, 1.04)), ('head', 'neck2', (.600, 0, 1.250)), ('tail1', 'hips', (-.475, 0, .905)), ('tail2', 'tail1', tail[2][:1] + (0, tail[2][2])), ('tail3', 'tail2', tail[3][:1] + (0, tail[3][2])), ('tail4', 'tail3', tail[4][:1] + (0, tail[4][2]))]
            + [q for s, t in ((1, '_l'), (-1, '_r')) for q in (('thigh' + t, 'hips', (-.365, hx * s, .800)), ('shin' + t, 'thigh' + t, (-.292, (hx + .010) * s, .535)), ('meta' + t, 'shin' + t, (-.478, hx * s, .270)), ('foot' + t, 'meta' + t, (-.462, hx * s, .060)), ('arm' + t, 'chest', (.325, fx * s, .660)), ('fore' + t, 'arm' + t, (.195, (fx + .010) * s, .520)), ('hand' + t, 'fore' + t, (.222, fx * s, .205)))],
        'chains': [(spine, [('hips', -99, 1), ('spine', at(-.10), 1.2), ('chest', at(.12), 1.2), ('neck1', at(.38), 1.), ('neck2', at(.50), 1.), ('head', at(.585), .7)]), (tail, [('hips', -99, 1), ('tail1', .3, .8), ('tail2', 2., 1.), ('tail3', 3., 1.), ('tail4', 4., 1.)])]
            + [c for s, t in ((1, '_l'), (-1, '_r')) for c in ((sd(hind, s), [('hips', -99, 1), ('thigh' + t, .30, .9), ('shin' + t, 1.35, .8), ('meta' + t, 4., .7), ('foot' + t, 6., .5)]), (sd(fore, s), [('chest', -99, 1), ('arm' + t, .25, .8), ('fore' + t, 1.2, .7), ('hand' + t, 4., .6)]))]}
POSES = {'rest': {}, 'sit': {}}
CAMS = {'side': ((.10, 4.2, .85), (.10, 0, .70), 52), 'front': ((3.0, 1.7, 1.15), (.12, 0, .74), 50), 'back': ((-2.6, 2.4, 1.2), (.05, 0, .70), 50), 'head': ((2.05, 1.05, 1.52), (.74, 0, 1.31), 85), 'paw': ((1.4, .9, .5), (.27, .05, .10), 80)}
def main(a):
    C.reset(); t = time.time(); lap = lambda w: print(w, round(time.time() - t), flush=True); blend = os.path.join(C.PREVIEW_DIR, f'dog_{NAME}_sculpt.blend')
    if 'again' in a: bpy.ops.wm.open_mainfile(filepath=blend); obs = [o for o in bpy.data.objects if o.type == 'MESH']
    else:
        S = body(.0052 if 'quick' in a else .0036); lap('fused %d' % len(S.P)); settle(S); work(S); lap('worked'); obs = hard(S); C.set_smooth(S.ob); paint(S); S.ob.data.materials.clear(); S.ob.data.materials.append(hide()); others(obs); obs.append(S.ob); lap('dressed'); bpy.ops.wm.save_as_mainfile(filepath=blend)
    if 'only' in a: return
    clay_view(obs, 'dog_' + NAME, {k: v for k, v in CAMS.items() if k in a}, 640, 16, 'all' if 'clay' in a else False); lap('seen')
RIG = rig()
if __name__ == '__main__': main(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['clay'])
