"""The Tyrant, from real proportions: hips 3.35 m, about 12 m nose to tail, a skull just under a metre and a half.
    .tools/blender.sh -b -t 3 --python tools/creatures/rex.py -- clay        the shape alone, in clay (out/creatures/rex2_*.png)
"""
import os, sys, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from sculpt import *
C.PREVIEW_DIR = os.path.join(C.ROOT, 'scratch', 'office-look3', 'out', 'creatures')
H = 3.35
LIP = [(1.085, 1.238), (1.16, 1.243), (1.24, 1.240), (1.32, 1.233), (1.40, 1.236), (1.47, 1.248), (1.525, 1.254), (1.575, 1.254)]   # the upper lip's edge, back to front
lip = lambda f: float(np.interp(f, *zip(*LIP)))


def body(voxel):
    K = Clay()
    # tail, hips, belly, chest and the neck's S: (f, top, bottom, half width, widest at, squareness)
    K.trunk([(-2.10, 1.075, 1.050, .010, .5, 2), (-1.80, 1.100, 1.035, .026, .5, 2), (-1.45, 1.135, .995, .052, .52, 2), (-1.10, 1.175, .935, .088, .52, 2.1), (-.80, 1.215, .865, .122, .5, 2.1), (-.50, 1.255, .790, .158, .48, 2.1), (-.22, 1.290, .715, .190, .47, 2.1),
             (0, 1.300, .690, .200, .47, 2.1), (.22, 1.292, .665, .212, .44, 2.1), (.44, 1.272, .640, .222, .44, 2.1), (.62, 1.258, .655, .205, .47, 2.1), (.76, 1.275, .750, .165, .50, 2.1), (.87, 1.325, .880, .128, .52, 2.1), (.96, 1.390, 1.005, .112, .54, 2.1), (1.04, 1.440, 1.095, .106, .56, 2.1), (1.10, 1.455, 1.150, .100, .56, 2.1)])
    # upper skull: half outlines from the crown to the palate's middle
    def up(f, t, tw, bw, by, cw, lw, pal): z = lip(f); return (f, [(0, t), (tw, t - .004), (bw, by), (cw, z + (by - z) * .42), (lw, z + .012), (lw * .80, z - .001), (lw * .55, z + .010 + pal), (0, z + .018 + pal)])
    K.shape([up(1.030, 1.452, .050, .098, 1.415, .106, .092, .0), up(1.085, 1.474, .058, .120, 1.425, .132, .118, .004), (up(1.150, 1.486, .062, .116, 1.432, .134, .122, .010)), up(1.205, 1.482, .058, .096, 1.436, .112, .112, .016), up(1.260, 1.455, .044, .070, 1.410, .088, .098, .020),
             up(1.330, 1.436, .036, .058, 1.390, .073, .086, .020), up(1.400, 1.424, .032, .052, 1.376, .066, .077, .017), up(1.465, 1.408, .030, .048, 1.362, .060, .068, .012), up(1.520, 1.380, .026, .041, 1.342, .050, .054, .006), up(1.555, 1.346, .020, .033, 1.326, .041, .044, .0), up(1.576, 1.318, .012, .022, 1.304, .028, .031, -.006), up(1.588, 1.290, .006, .012, 1.284, .016, .018, -.012)])
    # lower jaw: deep behind, a shallow bow in the middle, a chin
    def lo(f, b, tw, w, bw, gap=.011): z = lip(f) - gap; return (f, [(0, z - .012), (tw * .55, z - .010), (tw * .86, z), (tw, z - .010), (w, z + (b - z) * .45), (bw, b + .010), (bw * .55, b + .001), (0, b)])
    K.shape([lo(1.055, 1.128, .100, .104, .060, .0), lo(1.115, 1.102, .108, .114, .062, .004), lo(1.180, 1.104, .100, .102, .054), lo(1.260, 1.122, .083, .080, .045), lo(1.340, 1.140, .070, .066, .040), lo(1.420, 1.152, .060, .057, .036), lo(1.490, 1.166, .050, .050, .034), lo(1.530, 1.176, .038, .040, .027), lo(1.556, 1.196, .024, .027, .017), lo(1.568, 1.214, .012, .014, .009)])
    # the bite's muscle, and the neck's great cords to the back of the skull
    K.egg((1.095, .104, 1.330), (.085, .040, .062), (.5, .1, -1)); K.egg((1.105, .092, 1.180), (.075, .036, .042), (1, .1, .1))
    K.limb([(1.09, .060, 1.440, .048, .036), (.99, .066, 1.392, .056, .050), (.86, .075, 1.310, .066, .060), (.72, .090, 1.225, .060, .050), (.56, .100, 1.175, .050, .040), (.40, .110, 1.120, .03, .02)]); K.limb([(1.06, .075, 1.250, .034, .044), (.96, .080, 1.130, .044, .054), (.84, .095, .985, .052, .062), (.72, .110, .870, .040, .050)])
    # hip blade, thigh in its three masses, the tail's pull on the leg
    K.egg((.02, .110, 1.110), (.30, .078, .150), (1, .05, -.05)); K.egg((.03, .185, .820), (.225, .094, .175), (.30, .12, -1)); K.egg((.135, .190, .770), (.200, .074, .098), (.42, .08, -1)); K.egg((-.085, .165, .800), (.205, .072, .088), (.25, .02, -1)); K.egg((-.36, .085, .985), (.50, .066, .085), (1, .10, -.15))
    # the leg is measured off a real one (Sue: thigh 1.31 m, shin 1.14-1.24, foot bones .7-.8 at this size); the shin had been a quarter too long and had no calf
    K.limb([(.02, .170, .930, .084, .165), (.09, .196, .760, .088, .160), (.155, .197, .640, .080, .128), (.178, .194, .570, .074, .098), (.140, .190, .500, .074, .104), (.075, .186, .425, .068, .092), (.000, .180, .350, .055, .066), (-.052, .176, .296, .053, .056), (-.058, .175, .245, .051, .051), (-.042, .174, .175, .051, .049), (-.018, .174, .105, .055, .050), (.008, .174, .066, .060, .046), (.04, .174, .042, .058, .035)])
    K.egg((.066, .190, .476), (.150, .066, .078), (.60, .02, 1)); K.egg((.012, .178, .430), (.120, .044, .050), (.50, .02, 1)); K.egg((.172, .202, .590), (.050, .044, .052), (0, 0, 1)); K.limb([(-.16, .150, .840, .058, .080), (-.09, .172, .720, .062, .080), (-.005, .182, .600, .056, .070), (.045, .184, .500, .044, .055)])   # calf, kneecap
    # feet: three toes on their pads, and the little one behind
    for a, L in ((-.42, .245), (0, .290), (.44, .235)):
        d, w = math.cos(a), math.sin(a); K.limb([(-.02, .174, .060, .042, .036), (.03 + d * L * .22, .174 + w * L * .30, .050, .037, .034), (.03 + d * L * .62, .174 + w * L * .72, .037, .032, .030), (.03 + d * L, .174 + w * L, .028, .023, .023)])
        for t, r in ((.30, .037), (.60, .034), (.90, .028)): K.egg((.03 + d * L * t, .174 + w * L * t, .020), (r * 1.15, r, .021), (d, w, 0))
    K.limb([(-.055, .150, .135, .014, .014), (-.085, .132, .105, .013, .013), (-.098, .126, .078, .009, .009)])
    # the small arms, stronger than they look
    K.egg((.640, .172, .845), (.090, .040, .070), (.35, .1, -1)); K.limb([(.640, .190, .860, .036, .046), (.655, .212, .790, .033, .040), (.650, .218, .735, .024, .028), (.700, .214, .700, .022, .026), (.745, .208, .690, .016, .018), (.768, .206, .680, .015, .016)], seg=18)
    for x in (-.012, .012): K.limb([(.764, .206 + x * .6, .682, .010, .010), (.788, .206 + x * 1.3, .668, .009, .009), (.803, .206 + x * 1.5, .648, .006, .006)], seg=12)
    return K.fuse(voxel, 5)


def settle(S):
    """the masses sink into one another: everything but the head, the hands and the feet"""
    P = S.P; f, x, z = P.T; m = smooth((1.10 - f) / .10) * smooth((z - .16) / .16) * (1 - ((f > .67) & (z < .76) & (np.abs(x) > .15))); S.relax(m, 110); S.relax(np.full(len(P), .5) * (1 - m), 6); return S


def work(S):
    s = S.stroke
    # ---- the skull under the skin
    s([(1.335, .046, 1.440), (1.270, .072, 1.458), (1.215, .096, 1.474), (1.150, .108, 1.468), (1.110, .110, 1.452)], .036, .024, .75, .2)    # brow, a ridge that hoods the eye
    s([(1.250, .076, 1.474), (1.224, .090, 1.490), (1.200, .094, 1.488)], .026, .020, .9, .2)                                          # its horn in front of the eye
    s([(1.150, .116, 1.470), (1.122, .120, 1.452)], .028, .015, .9, 0)                                                                # and the knob behind
    s([(1.226, .098, 1.432), (1.198, .108, 1.430), (1.170, .116, 1.428)], .030, -.028, .7, 0)                                          # the socket
    s([(1.385, .062, 1.330), (1.340, .072, 1.340), (1.290, .082, 1.352), (1.256, .092, 1.372)], .050, -.022, .65, .3)                 # the hollow before the eye
    s([(1.262, .084, 1.420), (1.250, .090, 1.380), (1.240, .098, 1.330), (1.225, .102, 1.290)], .022, .013, .9, .2)                    # the strut that carries the brow
    s([(1.090, .126, 1.425), (1.112, .132, 1.385), (1.118, .132, 1.335)], .036, -.018, .75, .3)                                       # and the hollow behind
    s([(1.225, .102, 1.300), (1.180, .120, 1.318), (1.130, .130, 1.312), (1.075, .124, 1.290)], .024, .013, .9, .25)                  # cheekbone
    s([(1.185, .118, 1.400), (1.176, .124, 1.360), (1.172, .124, 1.320)], .018, .009, .9, .25)
    s([(1.560, .022, 1.360), (1.500, .032, 1.396), (1.420, .036, 1.420), (1.340, .038, 1.438), (1.260, .050, 1.460)], .022, .011, .9, .2)   # the nose's paired ridge
    s([(1.500, 0, 1.396), (1.380, 0, 1.428), (1.250, 0, 1.458), (1.160, 0, 1.484)], .020, -.010, 1, .2, False)
    s([(1.538, .040, 1.332), (1.518, .047, 1.342), (1.500, .049, 1.340)], .016, -.026, .8, .1); s([(1.552, .036, 1.338), (1.532, .042, 1.360), (1.498, .046, 1.360), (1.482, .052, 1.338)], .012, .007, 1, .2)   # nostril and its rim
    s([(f, float(np.interp(f, (1.08, 1.2, 1.33, 1.47, 1.58), (.128, .114, .085, .067, .034))), lip(f) + .015) for f in (1.10, 1.18, 1.26, 1.34, 1.42, 1.50, 1.56)], .016, .0075, .9, .1)    # lips
    s([(f, float(np.interp(f, (1.08, 1.2, 1.33, 1.47, 1.58), (.122, .110, .080, .062, .028))), lip(f) + .040) for f in (1.16, 1.25, 1.34, 1.43, 1.51)], .018, -.0045, .9, .2)
    s([(f, float(np.interp(f, (1.08, 1.2, 1.33, 1.47, 1.55), (.116, .100, .071, .052, .022))), lip(f) - .024) for f in (1.12, 1.20, 1.28, 1.36, 1.44, 1.52)], .013, .0055, .9, .1)
    s([(1.085, .112, 1.150), (1.150, .108, 1.128), (1.240, .080, 1.134), (1.340, .058, 1.152), (1.450, .044, 1.162)], .020, .009, 1, .2); s([(1.130, .116, 1.190), (1.220, .096, 1.188), (1.330, .070, 1.192), (1.42, .058, 1.200)], .030, -.012, .85, .3)   # jaw line, the hollow above it
    # ---- neck and trunk
    s([(1.045, .100, 1.420), (1.050, .118, 1.350), (1.040, .110, 1.240), (1.030, .085, 1.150)], .022, -.010, 1, .2)                  # where the head meets the neck
    s([(1.00, .108, 1.330), (.90, .125, 1.215), (.78, .155, 1.100), (.68, .195, 1.010)], .040, -.012, .9, .25)                       # between the neck's cords
    s([(.62, .180, 1.210), (.58, .215, 1.100), (.56, .235, .960), (.60, .225, .840)], .060, .014, .7, .25); s([(.70, .175, 1.120), (.70, .190, 1.000), (.71, .180, .900)], .040, -.010, .9, .3)   # shoulder blade
    for i in range(8): f = .52 - i * .062; s([(f + .05, .175, 1.165), (f + .02, .228, 1.03), (f - .015, .238, .88), (f - .055, .215, .74)], .021, .0050 * (1 - i * .06), .9, .35)              # ribs, felt more than seen
    s([(.26, .180, 1.190), (.215, .225, 1.02), (.175, .235, .84), (.20, .20, .68)], .055, -.018, .8, .25)                            # flank, before the thigh
    s([(.16, .165, 1.255), (.0, .165, 1.262), (-.17, .150, 1.245)], .040, .012, .8, .3); s([(-.23, .185, 1.12), (-.225, .205, .98), (-.17, .205, .82), (-.14, .195, .70)], .042, -.015, .8, .25)
    s([(-.25, .165, 1.105), (-.60, .135, 1.085), (-1.0, .092, 1.085), (-1.45, .050, 1.080)], .035, -.009, .9, .2)                     # tail, its upper and lower muscle
    s([(1.02, 0, 1.445), (.80, 0, 1.30), (.55, 0, 1.262), (.2, 0, 1.293), (-.2, 0, 1.292), (-.7, 0, 1.23), (-1.3, 0, 1.15)], .030, .010, 1.2, .1, False)   # backbone
    # ---- legs
    s([(.09, .272, .88), (.15, .272, .76), (.185, .250, .64)], .032, -.011, .9, .3); s([(-.02, .262, .90), (-.01, .262, .78), (.05, .240, .66)], .034, -.012, .9, .3)   # between the thigh's masses
    s([(.165, .245, .54), (.120, .245, .46), (.045, .232, .37)], .022, .007, 1, .3); s([(.115, .252, .53), (.055, .250, .45), (.0, .235, .39)], .026, -.009, .9, .3)                      # shin's edge
    s([(-.030, .176, .42), (-.075, .176, .35), (-.108, .175, .285)], .020, .010, 1.1, .2); s([(-.090, .212, .290), (-.050, .222, .295)], .022, .010, .9, 0)              # the heel cord, the ankle
    for x in (-.022, .0, .022): s([(-.010, .174 + x, .230), (.022, .174 + x * 1.2, .140), (.050, .174 + x * 1.7, .090)], .011, .0045, 1, .3)                             # tendons over the foot
    # the eye's lids, thick and creased
    q = S.P[(np.abs(S.P[:, 0] - 1.197) < .012) & (np.abs(S.P[:, 2] - 1.4295) < .009) & (S.P[:, 1] > .05)]; ex = float(np.median(q[:, 1]))
    for a, b, k, up in ((-.35, 3.5, .0125, .0125), (3.3, 6.2, .0095, .0125)): s([(1.197 + math.cos(t) * .0205, ex + .003, 1.4295 + math.sin(t) * up) for t in np.linspace(a, b, 11)], .0125, k, .8, .12)
    s([(1.197 + math.cos(t) * .034, ex + .004, 1.4295 + math.sin(t) * .026) for t in np.linspace(3.2, 6.1, 9)], .010, -.0050, 1, .2)
    S.write(); S.relax(smooth((S.P[:, 0] - 1.535) / .03) * .6, 8); return S


def folds(S):
    P = S.P; f, x, z = P.T; ax = np.abs(x); L = 1.
    # how much the hide is worked, by place
    def blob(c, r): return smooth(1 - np.linalg.norm((P * (1, 1, 1) - 0)[:, [0, 2]] - c, axis=1) / r)
    neck = smooth((f - .62) / .16) * smooth((1.10 - f) / .06); belly = smooth((.80 - z) / .15) * smooth((f + .1) / .2) * smooth((.75 - f) / .2) * smooth((.30 - ax) / .1) * (z > .55)
    knee = blob((.17, .56), .15); ankle = blob((-.055, .290), .12); toes = smooth((.13 - z) / .06); hipf = blob((.20, .92), .26) + blob((-.17, .82), .22); arm = smooth((f - .60) / .05) * smooth((.88 - z) / .08) * (ax > .15) * (f < .85); tail = smooth((-f - .2) / .3)
    head = smooth((f - 1.05) / .06)
    n = lambda k, o=3: fbm(P * k, o); w = np.stack([n(6), n(6.3), n(5.7)], 1) * .06
    h = n(7) * .0055 * (1 - head) + n(16) * .0022 * (1 - .4 * head)                                                         # weight and unevenness
    ring = creases((P + w) * (17, 5, 7)); h -= ring * .0062 * neck                                                          # folds that ring the neck
    sag = creases((P + w) * (6, 9, 21)); h -= sag * .0050 * (belly + .55 * neck * smooth((1.15 - z) / .2))                  # hang under the belly and throat
    diag = creases(np.stack([(f + z) * 12, x * 6, (z - f) * 5], 1) + w * 14); h -= diag * .0050 * np.minimum(hipf, 1) * (1 - neck)
    h -= creases((P + w) * (9, 9, 34)) * (.0046 * knee + .0044 * ankle + .0024 * toes + .003 * arm)
    h -= creases((P + w * .7) * (24, 6, 8), 2) * .0028 * tail * smooth((f + 1.9) / .4)
    h -= creases((P + w * .5) * 30, 2) * .0014 * (1 - head) ; h += n(46, 2) * .0011
    # the head's hide is tight on the bone: rough over nose and brow, fine creases at the lip and the jaw's corner
    crown = smooth((z - 1.405) / .035) * smooth((f - 1.16) / .05); h += head * crown * (np.maximum(0, n(38, 2)) * .0075 + np.abs(n(70, 2)) * .0022)
    corner = smooth(1 - np.linalg.norm(P[:, [0, 2]] - (1.10, 1.255), axis=1) / .085); h -= creases((P + w * .5) * (40, 14, 16)) * .0036 * corner; h -= head * creases(P * (34, 20, 26) + w * 8, 2) * .0014 * (1 - crown)
    return S.field(h)


def spines(S):
    """a low broken crest down the back, part of the hide"""
    r = np.random.default_rng(3); T = [(1.02, 1.447), (.80, 1.300), (.55, 1.262), (.2, 1.295), (-.2, 1.295), (-.7, 1.232), (-1.3, 1.155), (-1.9, 1.095)]; f = 1.0
    while f > -1.85: k = .013 * (.7 + .6 * r.random()) * (1 - .45 * smooth(-f / 1.8)); z = float(np.interp(-f, [-a for a, _ in T], [b for _, b in T])); S.stroke([(f + k, (r.random() - .5) * .006, z + .006), (f - k * .8, 0, z + .012)], k * 1.5, k * 1.15, 1.1, 0, False, (-.35, 0, 1), False); f -= k * (2.5 + r.random() * 1.2)
    for sd in (1, -1):
        for i in range(60): f = .95 - 2.5 * r.random(); off = .045 + .05 * r.random(); M = S.near([(f, off * sd, 1.2)], .3); q = S.P[M]; e = (q[:, 0] - f) ** 2 + (q[:, 1] - off * sd) ** 2 - q[:, 2] * .02 * 0; m = M[(e < .0002)]
        # scattered bosses beside it
        for i in range(70):
            f = .95 - 2.6 * r.random(); off = (.040 + .075 * r.random()) * (1 - .5 * smooth(-f / 1.6)); M = np.nonzero((np.abs(S.P[:, 0] - f) < .012) & (np.abs(S.P[:, 1] - off * sd) < .012) & (S.N[:, 2] > .3))[0]
            if len(M): c = S.P[M[S.P[M, 2].argmax()]]; k = .006 + .007 * r.random(); S.stroke([c], k * 1.5, k * .55, .8, 0, False)
    S.write(); return S


# ---- what is not skin
def hard(S):
    """eyes, teeth, claws: set where the finished skin really is"""
    import bmesh as bm; from mathutils import Vector; r = np.random.default_rng(8); out = {'eye': Clay(), 'tooth': Clay(), 'claw': Clay(), 'tongue': Clay()}; P = S.P
    def cone(K, c, n, bend, L, r0, flat=.72, seg=12, rows=9, tip=.06):
        """a tooth or a claw: from c, out along n, leaning to bend as it goes"""
        n = n / np.linalg.norm(n); bend = np.asarray(bend, float); R = []; w = np.cross(n, bend); w /= np.linalg.norm(w) + 1e-9
        for i in range(rows):
            t = i / (rows - 1); q = c + n * L * t + bend * L * t * t; d = n + bend * 2 * t; d /= np.linalg.norm(d); v = np.cross(d, w); k = r0 * ((1 - t) ** .62 * (1 - tip) + tip) * (1 + .10 * math.sin(t * 3.1)); R.append([q + w * math.cos(a) * k * flat + v * math.sin(a) * k for a in np.arange(seg) / seg * math.tau])
        K.rings(R)
    E = []
    for sd in (1, -1):
        M = np.nonzero((np.abs(P[:, 0] - 1.197) < .010) & (np.abs(P[:, 2] - 1.4295) < .007) & (P[:, 1] * sd > .05))[0]; x = np.median(np.abs(P[M, 1])); E.append((1.197, (x - .0105) * sd, 1.4295))
    # upper teeth: long ones a third of the way back, uneven, some half grown; lower ones shorter and closer
    L = [1.548, 1.528, 1.503, 1.474, 1.443, 1.410, 1.376, 1.342, 1.308, 1.275, 1.244, 1.215, 1.190]; Z = [.020, .026, .036, .044, .048, .046, .041, .037, .030, .025, .020, .016, .012]
    for sd in (1, -1):
        for f, l in zip(L, Z): l *= .82 + .36 * r.random(); f += (r.random() - .5) * .008; x = float(np.interp(f, (1.1, 1.2, 1.33, 1.47, 1.55), (.094, .090, .069, .054, .034))); cone(out['tooth'], A(f, x * sd, lip(f) + .012), A(.10 * (r.random() - .5), .05 * sd, -1), A(-.16, -.04 * sd, 0), l + .013, .0072 + l * .072)
        for f in np.arange(1.215, 1.545, .0285): l = float(np.interp(f, (1.2, 1.45, 1.54), (.012, .026, .020))) * (.7 + .5 * r.random()); x = float(np.interp(f, (1.1, 1.2, 1.33, 1.47, 1.55), (.086, .080, .058, .040, .016))); cone(out['tooth'], A(f, x * sd, lip(f) - .026), A(0, .06 * sd, 1), A(-.12, -.03 * sd, 0), l + .014, .0062 + l * .06)
        for a, Lt in ((-.42, .245), (0, .290), (.44, .235)): d, w = math.cos(a), math.sin(a); cone(out['claw'], A(.03 + d * (Lt - .008), (.174 + w * (Lt - .008)) * sd, .032), A(d, w * sd, .10), A(0, 0, -.42), .082, .0205, .8, 14, 12)
        cone(out['claw'], A(-.094, .128 * sd, .084), A(-.35, -.2 * sd, -.8), A(.2, 0, -.1), .034, .009, .8)
        for x in (-.012, .012): cone(out['claw'], A(.800, (.206 + x * 1.5) * sd, .652), A(.35, 0, -.9), A(-.35, 0, -.05), .034, .0068, .75)
    out['tongue'].limb([(1.120, 0, 1.196, .044, .016), (1.200, 0, 1.216, .052, .016), (1.300, 0, 1.222, .044, .013), (1.390, 0, 1.226, .034, .010), (1.450, 0, 1.232, .022, .007), (1.472, 0, 1.235, .008, .004)], seg=24, n=6, sides=(1,))
    obs = []
    for k in ('tooth', 'claw', 'tongue'): K = out[k]; o = C.mesh_obj('rex_' + k, [(v[1], -v[0], v[2]) for v in np.concatenate(K.V)], K.F, None, True); b = bm.new(); b.from_mesh(o.data); bm.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); obs.append(o)
    for c in E: bpy.ops.mesh.primitive_uv_sphere_add(radius=.0165, segments=48, ring_count=24, location=(c[1], -c[0], c[2]), rotation=(0, math.radians(88 if c[1] > 0 else -88), math.radians(-14 if c[1] > 0 else 14))); o = bpy.context.object; o.name = 'rex_eye'; C.set_smooth(o); obs.append(o)
    return obs


# ---- hide: paint laid on the skin by place, and scales that are really there (the shader's height; baked for the game later)
def paint(S):
    P, N = S.P, S.N; f, x, z = P.T; ax = np.abs(x); n = lambda k, o=3, q=0.: fbm(P * k + q, o); mix = lambda a, b, t: a + (np.asarray(b) - a) * np.clip(t, 0, 1)[:, None]
    top = np.interp(-f, [2.1, 1.1, .2, -.5, -1.0, -1.2, -1.6][::-1], [1.07, 1.17, 1.30, 1.265, 1.42, 1.48, 1.36][::-1]); down = smooth((top - z) / .42 + n(3) * .22)
    c = np.tile(A(.060, .050, .034), (len(P), 1)); c = mix(c, (.155, .118, .070), down); c = mix(c, (.36, .285, .185), smooth((down - .62) / .38) * smooth((-N[:, 2] + .55) / 1.0))                 # dark back, tan flank, pale under
    band = smooth((np.sin(f * 15 + n(2.4) * 5 + (z - 1) * 4) - .10 + n(6) * .7) / .55) * smooth((1.1 - f) / .1) * (1 - smooth((down - .55) / .3)); c = mix(c, (.022, .019, .015), band * .80)                                     # broken bars down the back and the tail
    c = mix(c, (.24, .175, .095), smooth((n(11) - .28) / .2) * .45 * (1 - band)); c = mix(c, (.040, .034, .026), smooth((n(23, 2, 4) - .30) / .15) * .5)                                               # flecks
    leg = smooth((.52 - z) / .30) * (f < .5); c = mix(c, (.052, .042, .031), leg * .85)
    hd = smooth((f - 1.06) / .06); crown = hd * smooth((z - 1.40 + n(18) * .02) / .035); c = mix(c, (.13, .036, .020), crown * .62 * smooth((1.52 - f) / .1)); c = mix(c, (.030, .026, .021), hd * smooth(1 - np.hypot(f - 1.20, z - 1.43) / .055) * .85)      # old blood red over the brow, dark round the eye
    c = mix(c, (.33, .27, .185), hd * smooth((lip(1.3) + .035 - z) / .05) * smooth((z - 1.06) / .02) * .65)
    # inside the mouth
    gap = np.interp(f, *zip(*LIP)); inn = ((np.abs(z - gap + .005) < .034) & (ax < np.interp(f, (1.08, 1.2, 1.33, 1.47, 1.56), (.104, .088, .066, .048, .024))) & (f > 1.06) & (np.abs(N[:, 2]) > .25)).astype(float); inn = np.maximum(inn, ((N[:, 2] < -.25) & (z > gap) & (z < gap + .075) & (ax < np.interp(f, (1.08, 1.2, 1.33, 1.47, 1.56), (.098, .084, .062, .046, .022))) & (f > 1.05)).astype(float)); c = mix(c, (.20, .045, .040), inn)
    # old wounds: pale, without scales
    scar = np.zeros(len(P))
    for L in ([(1.44, .062, 1.40), (1.38, .074, 1.355), (1.33, .080, 1.30)], [(1.41, .066, 1.41), (1.35, .078, 1.36), (1.305, .086, 1.312)], [(.45, .235, 1.10), (.36, .23, 1.0), (.30, .23, .90)], [(.41, .235, 1.11), (.33, .23, 1.01), (.27, .23, .93)], [(-.72, .13, 1.12), (-.80, .13, 1.02)]): d, _ = S.dist(catmull(L, 5)); scar = np.maximum(scar, smooth(1 - d / .0085))
    c = mix(c, (.34, .235, .175), scar * .75); c *= (1 + .30 * n(5, 2, 9))[:, None]; c = np.clip(c, .004, 1)
    me = S.ob.data
    for nm, q in (('paint', c), ('mask', np.stack([hd, np.clip(leg * smooth((.34 - z) / .1), 0, 1), np.maximum(inn, scar)], 1))): a = me.color_attributes.new(nm, 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([q, np.ones((len(q), 1))], 1).ravel())


def hide(k0=1.):
    m = bpy.data.materials.new('rex_hide'); m.use_nodes = True; T = m.node_tree; N, K = T.nodes, T.links; B = N['Principled BSDF']
    def nd(t, **k): q = N.new('ShaderNode' + t); [setattr(q, a, b) for a, b in k.items()]; return q
    def mth(op, a, b=None, c=None):
        q = nd('Math', operation=op)
        for i, v in enumerate((a, b, c)):
            if v is None: continue
            if isinstance(v, (int, float)): q.inputs[i].default_value = v
            else: K.new(v, q.inputs[i])
        return q.outputs[0]
    co = nd('TexCoord').outputs['Object']; wob = nd('TexNoise'); wob.inputs['Scale'].default_value = 22 * k0; K.new(co, wob.inputs['Vector']); wv = nd('VectorMath', operation='MULTIPLY_ADD'); K.new(wob.outputs['Color'], wv.inputs[0]); wv.inputs[1].default_value = (.007 / k0,) * 3; K.new(co, wv.inputs[2])
    def scale(sc):
        sc *= k0; e = nd('TexVoronoi', feature='DISTANCE_TO_EDGE'); e.inputs['Scale'].default_value = sc; K.new(wv.outputs[0], e.inputs['Vector']); c = nd('TexVoronoi', feature='F1'); c.inputs['Scale'].default_value = sc; K.new(wv.outputs[0], c.inputs['Vector']); s = nd('SeparateColor'); K.new(c.outputs['Color'], s.inputs[0]); q = nd('MapRange', interpolation_type='SMOOTHSTEP'); K.new(e.outputs['Distance'], q.inputs[0]); q.inputs[1].default_value = .0; q.inputs[2].default_value = .20; dome = mth('SUBTRACT', 1., mth('MULTIPLY', mth('MULTIPLY', c.outputs['Distance'], c.outputs['Distance']), .75)); return mth('MULTIPLY', mth('MULTIPLY', q.outputs[0], dome), mth('MULTIPLY_ADD', s.outputs[0], .35, .75)), s.outputs[1]
    big, bc = scale(88); fine, fc = scale(190); scute, sc = scale(46); mk = nd('SeparateColor'); a = nd('VertexColor', layer_name='mask'); K.new(a.outputs[0], mk.inputs[0]); hd, lg, bare = mk.outputs
    rare = nd('TexNoise'); rare.inputs['Scale'].default_value = 9; K.new(co, rare.inputs['Vector']); pick = mth('MULTIPLY', mth('SUBTRACT', rare.outputs['Fac'], .47), 7.); pick = nd('Clamp'); K.new(mth('MULTIPLY', mth('SUBTRACT', rare.outputs['Fac'], .47), 7.), pick.inputs[0]); fk = mth('MAXIMUM', hd, pick.outputs[0]); fk = mth('MULTIPLY', fk, .82)
    def lerp(a, b, t): return mth('ADD', mth('MULTIPLY', a, mth('SUBTRACT', 1., t)), mth('MULTIPLY', b, t))
    h = lerp(lerp(big, fine, fk), scute, lg); cell = lerp(lerp(bc, fc, fk), sc, lg); h = mth('MULTIPLY', h, mth('SUBTRACT', 1., mth('MULTIPLY', bare, .92))); gr = nd('TexNoise'); gr.inputs['Scale'].default_value = 420; gr.inputs['Detail'].default_value = 3; K.new(co, gr.inputs['Vector']); h2 = mth('MULTIPLY_ADD', gr.outputs['Fac'], .16, h)
    bp = nd('Bump'); bp.inputs['Strength'].default_value = 1; bp.inputs['Distance'].default_value = .0016 / k0 ** .7; K.new(h2, bp.inputs['Height']); K.new(bp.outputs[0], B.inputs['Normal'])
    pt = nd('VertexColor', layer_name='paint'); geo = nd('NewGeometry'); cav = nd('MapRange'); K.new(geo.outputs['Pointiness'], cav.inputs[0]); cav.inputs[1].default_value = .455; cav.inputs[2].default_value = .545; cav.inputs[3].default_value = .42; cav.inputs[4].default_value = 1.42
    k = mth('MULTIPLY', mth('MULTIPLY', cav.outputs[0], mth('MULTIPLY_ADD', h, .42, .62)), mth('MULTIPLY_ADD', cell, .42, .80)); v = nd('VectorMath', operation='SCALE'); K.new(pt.outputs[0], v.inputs[0]); K.new(k, v.inputs['Scale']); K.new(v.outputs[0], B.inputs['Base Color'])
    K.new(mth('SUBTRACT', mth('SUBTRACT', .84, mth('MULTIPLY', h, .22)), mth('MULTIPLY', bare, .28)), B.inputs['Roughness']); B.inputs['Specular IOR Level'].default_value = .42; B.inputs['Subsurface Weight'].default_value = .0; m['height'] = 1; return m


def others(obs):
    def mat(n, c0, c1, rough, k=60, ax=2):
        m = bpy.data.materials.new(n); m.use_nodes = True; T = m.node_tree; B = T.nodes['Principled BSDF']; x = T.nodes.new('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = k; x.inputs['Detail'].default_value = 6; r = T.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .35; r.color_ramp.elements[1].position = .68; r.color_ramp.elements[0].color = (*c0, 1); r.color_ramp.elements[1].color = (*c1, 1); g = T.nodes.new('ShaderNodeTexCoord'); p = T.nodes.new('ShaderNodeMapping'); p.inputs['Scale'].default_value = (1, 1, .22) if ax == 2 else (1, .22, 1); T.links.new(g.outputs['Object'], p.inputs[0]); T.links.new(p.outputs[0], x.inputs[0]); T.links.new(x.outputs[0], r.inputs[0]); T.links.new(r.outputs[0], B.inputs['Base Color']); B.inputs['Roughness'].default_value = rough; b = T.nodes.new('ShaderNodeBump'); b.inputs['Distance'].default_value = .0008; T.links.new(x.outputs[0], b.inputs['Height']); T.links.new(b.outputs[0], B.inputs['Normal']); return m
    te, cl = mat('rex_tooth', (.20, .135, .065), (.62, .52, .35), .28, 75), mat('rex_claw', (.012, .010, .008), (.075, .058, .042), .34, 90, 1)
    tg = mat('rex_tongue', (.16, .030, .030), (.34, .085, .075), .22, 110)
    # the eye: amber, a slit, dark at the rim, wet
    ey = bpy.data.materials.new('rex_eye'); ey.use_nodes = True; T = ey.node_tree; B = T.nodes['Principled BSDF']; g = T.nodes.new('ShaderNodeTexCoord'); s = T.nodes.new('ShaderNodeSeparateXYZ'); T.links.new(g.outputs['Object'], s.inputs[0])
    def mth(op, a, b):
        q = T.nodes.new('ShaderNodeMath'); q.operation = op
        for i, v in enumerate((a, b)):
            if isinstance(v, (int, float)): q.inputs[i].default_value = v
            else: T.links.new(v, q.inputs[i])
        return q.outputs[0]
    R = .0165; x, y = mth('DIVIDE', s.outputs[0], R), mth('DIVIDE', s.outputs[1], R); d = mth('SQRT', mth('ADD', mth('MULTIPLY', x, x), mth('MULTIPLY', y, y)), 0); sl = mth('SQRT', mth('ADD', mth('MULTIPLY', mth('MULTIPLY', x, x), .22), mth('MULTIPLY', mth('MULTIPLY', y, y), 5.)), 0)
    r = T.nodes.new('ShaderNodeValToRGB'); T.links.new(d, r.inputs[0]); e = r.color_ramp.elements; e[0].position = .10; e[0].color = (.30, .15, .025, 1); e[1].position = .80; e[1].color = (.012, .008, .005, 1); q = e.new(.45); q.color = (.19, .062, .010, 1); q = e.new(.66); q.color = (.10, .025, .006, 1)
    i = T.nodes.new('ShaderNodeMix'); i.data_type = 'RGBA'; i.inputs[6].default_value = (.002, .002, .002, 1); T.links.new(r.outputs[0], i.inputs[7]); k = T.nodes.new('ShaderNodeMapRange'); T.links.new(sl, k.inputs[0]); k.inputs[1].default_value = .20; k.inputs[2].default_value = .25; T.links.new(k.outputs[0], i.inputs['Factor']); T.links.new(i.outputs[2], B.inputs['Base Color']); B.inputs['Roughness'].default_value = .12; B.inputs['Coat Weight'].default_value = 1; B.inputs['Coat Roughness'].default_value = .02
    for o in obs: o.data.materials.clear(); o.data.materials.append(te if 'tooth' in o.name else cl if 'claw' in o.name else tg if 'tongue' in o.name else ey)


# ---- the skeleton, and which limb each piece of skin belongs to (tools/creatures/bake.py)
def _mend(P, T, ix):
    """the mouth: a clean cut between the jaws, and a cheek that stretches at the corner"""
    f, x, z = P.T; g = np.interp(f, *zip(*LIP)) - .005; w = np.interp(f, (1.05, 1.10, 1.15), (.060, .030, .0015)); k = smooth((g - z) / (2 * w) + .5) * smooth((f - 1.035) / .05); hd = smooth((f - 1.02) / .06)
    sk = T[:, ix['head']] + T[:, ix['jaw']]; T = T * (1 - hd)[:, None]; T[:, ix['head']] += hd * (1 - k); T[:, ix['jaw']] += hd * k; return T
def _hard_bone(P):
    f, x, z = P.T; sd = np.where(x > 0, '_l', '_r'); r = np.full(len(P), 'head', object); r[z < .2] = ('foot' + sd.astype(object))[z < .2]; a = (z > .5) & (z < .8); r[a] = ('fore' + sd.astype(object))[a]
    # a tooth goes with the jaw it is rooted in, whichever way its point goes: read by the slant of the row it stands in
    m = f > 1.1; ids = np.nonzero(m)[0]; r[ids] = np.where(TOOTH_LOW(P[ids]), 'jaw', 'head'); return r
_low = []
def TOOTH_LOW(Q):
    ob = bpy.data.objects['rex_hard']; n = len(ob.data.vertices); par = np.arange(n); e = np.empty(len(ob.data.edges) * 2, int); ob.data.edges.foreach_get('vertices', e); a, b = e[::2], e[1::2]
    for _ in range(80):
        q = par.copy(); np.minimum.at(q, a, par[b]); np.minimum.at(q, b, par[a]); q = q[q]
        if (q == par).all(): break
        par = q
    v = np.empty(n * 3); ob.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3); f, z = -v[:, 1], v[:, 2]; wide = np.zeros(n, bool)
    for c in np.unique(par):   # the root is the thick end: where it is, up or down, says which jaw
        m = np.nonzero(par == c)[0]; mid = (z[m].max() + z[m].min()) / 2; up, dn = m[z[m] > mid], m[z[m] <= mid]; sp = lambda i: np.ptp(f[i]) if len(i) else 0; wide[m] = sp(dn) > sp(up) or np.ptp(f[m]) > .15
    return wide[f > 1.1]
_spine = [(-2.10, 0, 1.06, .02), (-1.45, 0, 1.065, .06), (-1.10, 0, 1.055, .10), (-.80, 0, 1.04, .15), (-.50, 0, 1.02, .20), (-.22, 0, 1.0, .25), (0, 0, .995, .27), (.22, 0, .98, .28), (.44, 0, .955, .28), (.62, 0, .955, .27), (.76, 0, 1.005, .24), (.87, 0, 1.10, .20), (.96, 0, 1.20, .175), (1.04, 0, 1.27, .16), (1.16, 0, 1.33, .15), (1.5, 0, 1.31, .12)]
_at = lambda v: float(np.interp(v, [p[0] for p in _spine], range(len(_spine))))
_leg = [(.02, .150, .960, .15), (.09, .190, .780, .135), (.175, .196, .625, .095), (.192, .192, .560, .075), (.140, .190, .500, .088), (.075, .186, .425, .080), (.000, .180, .350, .060), (-.055, .175, .285, .054), (-.042, .174, .175, .051), (.004, .174, .066, .060), (.12, .174, .035, .075), (.27, .174, .03, .06)]
_arm = [(.640, .165, .870, .055), (.655, .212, .790, .038), (.650, .218, .735, .026), (.700, .214, .700, .024), (.745, .208, .690, .018), (.79, .206, .67, .02)]
_sd = lambda L, s: [(f, x * s, z, r) for f, x, z, r in L]
RIG = {'charts': lambda P, N: _charts(P, N), 'tris': 24000, 'head_from': 1.03, 'about': 'the tyrant: twelve metres, scarred and dark', 'mend': _mend, 'hard_bone': _hard_bone, 'hard_ratio': .5,
    'dense': lambda P: .30 + .70 * smooth((P[:, 0] - 1.0) / .08) + .30 * smooth((.30 - P[:, 2]) / .15) + .35 * ((P[:, 0] > .67) & (P[:, 2] < .74) & (np.abs(P[:, 1]) > .16)),
    'bones': [('root', None, (0, 0, 0)), ('hips', 'root', (0, 0, 1.0)), ('spine', 'hips', (.26, 0, .985)), ('chest', 'spine', (.54, 0, .98)), ('neck1', 'chest', (.76, 0, 1.03)), ('neck2', 'neck1', (.91, 0, 1.17)), ('head', 'neck2', (1.05, 0, 1.345)), ('jaw', 'head', (1.075, 0, 1.265)),
        ('tail1', 'hips', (-.24, 0, 1.02)), ('tail2', 'tail1', (-.64, 0, 1.045)), ('tail3', 'tail2', (-1.06, 0, 1.06)), ('tail4', 'tail3', (-1.48, 0, 1.068))]
        + [q for s, t in ((1, '_l'), (-1, '_r')) for q in (('thigh' + t, 'hips', (.03, .15 * s, .93)), ('shin' + t, 'thigh' + t, (.185, .194 * s, .575)), ('meta' + t, 'shin' + t, (-.055, .175 * s, .292)), ('foot' + t, 'meta' + t, (.006, .174 * s, .058)), ('arm' + t, 'chest', (.640, .180 * s, .865)), ('fore' + t, 'arm' + t, (.655, .216 * s, .735)))],
    'chains': [(_spine, [('tail4', -99, 1), ('tail3', _at(-1.48), 1.1), ('tail2', _at(-1.06), 1.1), ('tail1', _at(-.64), 1.1), ('hips', _at(-.24), 1.2), ('spine', _at(.24), 1.1), ('chest', _at(.52), 1.1), ('neck1', _at(.76), 1.1), ('neck2', _at(.91), 1.), ('head', _at(1.05), .9)])]
        + [c for s, t in ((1, '_l'), (-1, '_r')) for c in ((_sd(_leg, s), [('hips', -99, 1), ('thigh' + t, .55, 1.0), ('shin' + t, 2.85, .9), ('meta' + t, 6.9, .8), ('foot' + t, 8.9, .7)]), (_sd(_arm, s), [('chest', -99, 1), ('arm' + t, .4, .8), ('fore' + t, 1.9, .8)]))]}
def _charts(P, N):
    """how the hide is cut to lie flat: down the middle of the back and belly, each leg inside and outside, the mouth's lining by itself"""
    f, x, z = P.T; ax = np.abs(x); L = (x > 0).astype(int); c = np.where(f > -.78, 0, 2) + L; g = np.interp(f, *zip(*LIP)); hd = f > 1.03
    lx = np.interp(z, (0, .3, .56, .80), (.174, .178, .192, .165)); leg = (z < .60) & (f < .5); c = np.where(leg, 4 + L + 2 * (ax > lx), c); foot = (z < .085) & (f < .5); c = np.where(foot, 8 + L + 2 * (N[:, 2] < -.35), c)
    arm = (f > .64) & (f < .85) & (z < .80) & (ax > .165); c = np.where(arm, 12 + L + 2 * (N[:, 1] * np.sign(x) > 0), c)
    c = np.where(hd, 20 + L + 2 * (z < g - .004), c); wide = np.interp(f, (1.08, 1.2, 1.33, 1.47, 1.56), (.100, .086, .064, .048, .024)); lined = hd & (f > 1.06) & (ax < wide)
    c = np.where(lined & (N[:, 2] < -.3) & (z > g - .004) & (z < g + .075), 30, c); return np.where(lined & (N[:, 2] > .3) & (z < g - .003) & (z > g - .055), 31, c)
POSES = {'rest': {}, 'roar': {'jaw': (.85, 0, 0), 'neck1': (-.12, 0, 0), 'neck2': (-.18, .12, 0), 'head': (-.05, .12, 0), 'thigh_l': (-.35, 0, 0), 'shin_l': (.35, 0, 0), 'meta_l': (-.25, 0, 0), 'thigh_r': (.32, 0, 0), 'shin_r': (.15, 0, 0), 'meta_r': (.25, 0, 0), 'tail1': (0, .10, 0), 'tail2': (0, .14, 0), 'tail3': (0, .18, 0)}}
CAMS = {'side': ((.0, 5.4, 1.0), (-.25, 0, .82), 50), 'front': ((3.4, 2.1, 1.05), (.35, 0, .92), 50), 'head': ((2.28, .78, 1.40), (1.27, 0, 1.31), 62), 'face': ((2.0, 1.05, 1.42), (1.29, .04, 1.33), 85), 'leg': ((1.1, 1.75, .55), (.05, .10, .55), 50)}
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['clay']; C.reset(); t = time.time(); lap = lambda w: print(w, round(time.time() - t), flush=True); blend = os.path.join(C.PREVIEW_DIR, 'rex_sculpt.blend')
    if 'again' in a: bpy.ops.wm.open_mainfile(filepath=blend); obs = [o for o in bpy.data.objects if o.type == 'MESH']   # look at the last sculpt without making it again
    else:
        S = body(.0034 if "quick" in a else .0026); lap('fused %d' % len(S.P)); settle(S); work(S); folds(S); spines(S); lap('worked'); obs = hard(S); C.set_smooth(S.ob); paint(S); S.ob.data.materials.clear(); S.ob.data.materials.append(hide()); others(obs); obs.append(S.ob); lap('dressed'); bpy.ops.wm.save_as_mainfile(filepath=blend)
    if 'only' in a: sys.exit()
    clay_view(obs, 'rex2', {k: v for k, v in CAMS.items() if not [q for q in a if q in CAMS] or k in a}, 760, 20, 'all' if 'clay' in a else False); lap('seen')
