"""The raptor, done over like the Tyrant: hips 1.28 m, a long low skull, a stiff balancing tail, the hooked claw held clear of the ground, a crest of quills.
    .tools/blender.sh -b -t 3 --python tools/creatures/raptor.py -- [quick] side front head leg
"""
import os, sys, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from sculpt import *
import rex as X
C.PREVIEW_DIR = os.path.join(C.ROOT, 'scratch', 'office-look3', 'out', 'creatures')
H = 1.28
LIP = [(1.085, 1.552), (1.15, 1.549), (1.23, 1.539), (1.32, 1.531), (1.42, 1.529), (1.50, 1.534), (1.56, 1.539), (1.62, 1.538)]
lip = lambda f: float(np.interp(f, *zip(*LIP)))
WU = ((1.08, 1.2, 1.33, 1.47, 1.56, 1.61), (.076, .066, .046, .034, .027, .012)); wu = lambda f: float(np.interp(f, *WU))   # half width at the upper lip
# The skull, second cut (owner, 2026-12-25: "i dont like the raptor head"): shorter and deeper, a blunt strong snout, a bigger eye under a hard brow. The first cut's
# outline is what everything on the head is measured from; `cut` carries a point of it to the new skull and `uncut` back again.
_tab = lambda *q: tuple(np.array(k, float) for k in zip(*q))
_F = _tab((1.04, 1.04), (1.10, 1.096), (1.20, 1.178), (1.30, 1.260), (1.42, 1.356), (1.545, 1.454), (1.585, 1.486), (1.618, 1.513))
_TO = _tab((1.04, 1.655), (1.085, 1.674), (1.15, 1.686), (1.205, 1.684), (1.26, 1.668), (1.33, 1.648), (1.41, 1.632), (1.48, 1.624), (1.545, 1.614), (1.585, 1.598), (1.608, 1.578), (1.618, 1.562))
_TN = _tab((1.04, 1.658), (1.085, 1.690), (1.15, 1.712), (1.205, 1.716), (1.26, 1.698), (1.33, 1.670), (1.41, 1.646), (1.48, 1.632), (1.545, 1.615), (1.585, 1.597), (1.608, 1.577), (1.618, 1.562))
_BO = _tab((1.06, 1.488), (1.11, 1.470), (1.17, 1.472), (1.25, 1.480), (1.34, 1.486), (1.43, 1.490), (1.51, 1.496), (1.56, 1.504), (1.592, 1.514), (1.604, 1.522), (1.618, 1.530))
_BN = _tab((1.06, 1.484), (1.11, 1.450), (1.17, 1.444), (1.25, 1.452), (1.34, 1.468), (1.43, 1.479), (1.51, 1.489), (1.56, 1.499), (1.592, 1.511), (1.604, 1.519), (1.618, 1.524))
_LN = _tab((1.04, 1.556), (1.085, 1.560), (1.15, 1.560), (1.23, 1.545), (1.32, 1.532), (1.42, 1.530), (1.50, 1.539), (1.56, 1.545), (1.618, 1.540))
_W = _tab((1.04, 1.0), (1.10, 1.10), (1.20, 1.06), (1.30, 1.06), (1.42, 1.06), (1.545, 1.12), (1.618, 1.15))
def _skull(P, back):
    P = np.array(P, float); one = P.ndim == 1; Q = np.atleast_2d(P); M = (Q[:, 0] > 1.036) & (Q[:, 2] > 1.40); q = Q[M]
    fo = np.interp(q[:, 0], _F[1], _F[0]) if back else q[:, 0]; i = lambda T: np.interp(fo, *T); lo = np.interp(fo, *_tab(*LIP)); k = i(_W); L0, L1 = (i(_LN), lo) if back else (lo, i(_LN)); T0, T1, B0, B1 = (i(_TN), i(_TO), i(_BN), i(_BO)) if back else (i(_TO), i(_TN), i(_BO), i(_BN))
    z = q[:, 2]; Q[M] = np.stack([fo if back else np.interp(fo, *_F) + np.maximum(0, fo - 1.618), q[:, 1] / k if back else q[:, 1] * k, np.where(z >= L0, L1 + (z - L0) * (T1 - L1) / (T0 - L0), L1 + (z - L0) * (L1 - B1) / (L0 - B0))], 1); return Q[0] if one else Q
cut = lambda P: _skull(P, False); uncut = lambda P: _skull(P, True)
EYE = (1.180, 1.656); EYE_R = .0205


def body(voxel):
    K = Clay()
    K.trunk([(-2.25, 1.148, 1.132, .007, .5, 2), (-1.95, 1.150, 1.108, .018, .5, 2), (-1.55, 1.146, 1.072, .031, .5, 2), (-1.15, 1.138, 1.018, .050, .5, 2), (-.80, 1.140, .952, .076, .5, 2.1), (-.50, 1.156, .872, .106, .5, 2.1), (-.24, 1.176, .800, .132, .5, 2.1),
             (0, 1.182, .775, .142, .5, 2.1), (.20, 1.174, .755, .150, .47, 2.1), (.40, 1.166, .738, .156, .45, 2.1), (.56, 1.172, .752, .146, .47, 2.1), (.68, 1.196, .806, .120, .5, 2.1), (.77, 1.220, .880, .090, .52, 2.0), (.84, 1.240, .970, .055, .5, 2)])
    K.limb([(.56, 0, 1.000, .122, .175), (.70, 0, 1.050, .102, .150), (.82, 0, 1.150, .080, .114), (.905, 0, 1.275, .064, .092), (.960, 0, 1.400, .058, .080), (1.010, 0, 1.510, .060, .076), (1.075, 0, 1.580, .060, .070), (1.13, 0, 1.600, .040, .045)], sides=(1,), seg=40)
    def up(f, t, tw, bw, by, cw, lw, pal): z = lip(f); return (f, [(0, t), (tw, t - .003), (bw, by), (cw, z + (by - z) * .42), (lw, z + .008), (lw * .82, z - .001), (lw * .55, z + .006 + pal), (0, z + .012 + pal)])
    sk = lambda L: [(float(cut(A(q[0], 0, 1.55))[0]), [tuple(cut(A(q[0], x, z))[1:]) for x, z in q[1]]) for q in L]
    K.shape(sk([up(1.040, 1.655, .026, .048, 1.632, .058, .050, .0), up(1.085, 1.674, .034, .062, 1.645, .074, .070, .002), up(1.150, 1.686, .038, .066, 1.652, .076, .072, .006), up(1.205, 1.684, .036, .058, 1.654, .062, .066, .010), up(1.260, 1.668, .028, .043, 1.640, .049, .057, .012), up(1.330, 1.648, .021, .035, 1.620, .040, .046, .012),
             up(1.410, 1.632, .017, .029, 1.606, .033, .038, .011), up(1.480, 1.624, .015, .026, 1.598, .029, .033, .008), up(1.545, 1.614, .014, .023, 1.590, .026, .028, .004), up(1.585, 1.598, .010, .018, 1.578, .020, .021, .0), up(1.608, 1.578, .006, .011, 1.566, .013, .014, -.004), up(1.618, 1.562, .003, .006, 1.557, .007, .008, -.008)]))
    def lo(f, b, tw, w, bw, gap=.003): z = lip(f) - gap; return (f, [(0, z - .008), (tw * .55, z - .006), (tw * .86, z), (tw, z - .006), (w, z + (b - z) * .45), (bw, b + .006), (bw * .55, b + .001), (0, b)])
    K.shape(sk([lo(1.060, 1.488, .054, .056, .034, .0), lo(1.110, 1.470, .061, .064, .036, .003), lo(1.170, 1.472, .058, .059, .032), lo(1.250, 1.480, .050, .048, .028), lo(1.340, 1.486, .038, .037, .023), lo(1.430, 1.490, .030, .029, .019), lo(1.510, 1.496, .025, .024, .017), lo(1.560, 1.504, .020, .020, .014), lo(1.592, 1.514, .013, .014, .009), lo(1.604, 1.522, .007, .008, .005)]))
    K.egg((1.095, .062, 1.600), (.066, .025, .044), (.5, .1, -1)); K.egg((1.098, .052, 1.494), (.060, .024, .034), (1, .1, .1))
    K.limb([(1.07, .030, 1.628, .024, .022), (1.00, .034, 1.565, .030, .030), (.93, .036, 1.440, .026, .028), (.85, .044, 1.290, .030, .032), (.74, .062, 1.180, .040, .040), (.58, .070, 1.110, .030, .025)])
    K.limb([(1.05, .036, 1.530, .018, .024), (.99, .040, 1.420, .024, .030), (.92, .046, 1.260, .030, .036), (.82, .062, 1.080, .036, .040), (.70, .080, .940, .034, .036)])
    # hip, thigh, the pull of the tail on the leg
    K.egg((.00, .078, 1.045), (.24, .052, .108), (1, .05, -.05)); K.egg((.05, .130, .820), (.215, .066, .130), (.42, .12, -1)); K.egg((.135, .134, .760), (.180, .052, .070), (.50, .08, -1)); K.egg((-.055, .118, .800), (.185, .052, .068), (.30, .02, -1)); K.egg((-.34, .058, .975), (.42, .044, .058), (1, .08, -.12))
    # leg: thigh short, shin long and light, foot bones long: a runner
    K.limb([(.02, .118, .930, .056, .115), (.085, .136, .790, .060, .112), (.160, .140, .670, .054, .086), (.190, .139, .600, .047, .064), (.160, .137, .540, .047, .068), (.085, .133, .455, .041, .058), (.000, .129, .372, .030, .040), (-.066, .126, .308, .029, .034), (-.076, .126, .262, .028, .031), (-.054, .126, .185, .025, .026), (-.026, .126, .110, .027, .026), (-.004, .126, .064, .030, .026), (.024, .127, .040, .030, .022)])
    K.egg((.088, .136, .505), (.125, .044, .052), (.68, .02, 1)); K.egg((.188, .146, .612), (.032, .029, .034), (0, 0, 1)); K.limb([(-.12, .108, .840, .038, .054), (-.03, .126, .730, .044, .064), (.075, .134, .635, .042, .066), (.100, .136, .530, .036, .046)])
    # feet: two toes carry it, the third is held up with its hook
    for a, L in ((.02, .235), (.46, .195)):
        d, w = math.cos(a), math.sin(a); K.limb([(-.014, .128, .044, .026, .022), (.02 + d * L * .22, .130 + w * L * .30, .037, .021, .020), (.02 + d * L * .62, .130 + w * L * .72, .025, .018, .018), (.02 + d * L, .130 + w * L, .019, .013, .013)])
        for t, r in ((.28, .021), (.58, .020), (.88, .016)): K.egg((.02 + d * L * t, .130 + w * L * t, .013), (r * 1.2, r, .013), (d, w, 0))
    K.limb([(-.012, .112, .062, .019, .019), (.026, .098, .078, .017, .017), (.062, .091, .108, .017, .018), (.092, .088, .112, .015, .017), (.108, .087, .106, .011, .012)], seg=20); K.egg((.050, .092, .086), (.020, .013, .011), (1, -.2, .7))
    K.limb([(-.048, .112, .100, .010, .010), (-.070, .100, .072, .009, .009), (-.080, .096, .052, .006, .006)], seg=14)
    # long arms, folded, three fingers
    K.egg((.640, .112, .930), (.080, .030, .058), (.25, .1, -1)); K.egg((.60, .110, 1.06), (.115, .022, .036), (1, .1, .35)); K.limb([(.655, .122, .950, .030, .042), (.632, .148, .870, .029, .036), (.596, .160, .785, .022, .026), (.632, .162, .755, .022, .026), (.708, .160, .730, .017, .021), (.762, .157, .716, .013, .015), (.790, .156, .706, .014, .015)], seg=20)
    for x, L, dz in ((-.013, .062, -.004), (.001, .092, .0), (.014, .078, -.006)): K.limb([(.788, .156 + x * .6, .706, .0088, .0095), (.788 + L * .5, .156 + x * 1.4, .700 + dz, .0078, .0085), (.788 + L, .156 + x * 1.9, .676 + dz, .0056, .0062)], seg=14)
    return K.fuse(voxel, 4)


def settle(S):
    f, x, z = S.P.T; ax = np.abs(x); m = smooth((1.06 - f) / .08) * smooth((z - .20) / .16) * (1 - ((f > .57) & (z < .90) & (ax > .118))); S.relax(m, 60); S.relax(np.full(len(f), .5) * (1 - m), 4); return S


def work(S):
    s = lambda L, *a, **k: S.stroke(cut(np.array(L, float)), *a, **k)
    # ---- skull: a hard brow over the eye, hollows before and behind it, thin lips
    s([(1.360, .028, 1.628), (1.290, .040, 1.643), (1.235, .055, 1.657), (1.195, .063, 1.668), (1.150, .066, 1.674), (1.105, .060, 1.668)], .021, .017, .85, .45)
    s([(1.226, .056, 1.636), (1.200, .062, 1.634), (1.176, .067, 1.633)], .019, -.016, .7, 0)
    s([(1.400, .033, 1.576), (1.350, .039, 1.584), (1.300, .046, 1.592), (1.262, .050, 1.604)], .030, -.015, .65, .3)
    s([(1.240, .054, 1.624), (1.232, .058, 1.596), (1.222, .063, 1.568)], .012, .007, .9, .2); s([(1.094, .070, 1.640), (1.106, .076, 1.612), (1.108, .078, 1.585)], .022, -.011, .75, .3)
    s([(1.232, .060, 1.572), (1.190, .070, 1.582), (1.140, .076, 1.580), (1.080, .072, 1.570)], .014, .007, .9, .25)
    s([(1.590, .011, 1.592), (1.520, .018, 1.612), (1.430, .020, 1.624), (1.340, .023, 1.640), (1.270, .031, 1.658)], .012, .0055, .9, .2); s([(1.540, 0, 1.616), (1.420, 0, 1.630), (1.280, 0, 1.660), (1.170, 0, 1.686)], .013, -.005, 1, .2, False)
    s([(1.580, .018, 1.575), (1.562, .023, 1.580), (1.546, .025, 1.578)], .0095, -.013, .8, .1); s([(1.586, .016, 1.582), (1.566, .021, 1.592), (1.540, .024, 1.590), (1.528, .026, 1.578)], .007, .0035, 1, .2)
    s([(f, wu(f), lip(f) + .010) for f in (1.10, 1.18, 1.26, 1.34, 1.42, 1.50, 1.57)], .0095, .0036, .9, .1); s([(f, wu(f) - .003, lip(f) + .025) for f in (1.16, 1.25, 1.34, 1.43, 1.52)], .010, -.0022, .9, .2); s([(f, wu(f) - .008, lip(f) - .015) for f in (1.12, 1.20, 1.28, 1.36, 1.44, 1.53)], .008, .0028, .9, .1)
    s([(1.080, .062, 1.496), (1.150, .062, 1.484), (1.240, .047, 1.486), (1.340, .034, 1.492), (1.460, .026, 1.496)], .012, .005, 1, .2); s([(1.130, .063, 1.516), (1.220, .054, 1.512), (1.330, .040, 1.510), (1.43, .031, 1.511)], .016, -.0055, .85, .3)
    # ---- neck, shoulder, ribs, flank
    s([(1.045, .046, 1.625), (1.035, .056, 1.580), (1.030, .050, 1.530)], .016, -.007, 1, .2); s([(1.000, .054, 1.500), (.945, .058, 1.370), (.875, .068, 1.240), (.77, .092, 1.110)], .024, -.0085, .9, .25); s([(1.035, .020, 1.515), (.975, .016, 1.370), (.92, .016, 1.215)], .018, .005, 1, .3)   # cords; windpipe
    s([(.48, .125, 1.100), (.56, .134, 1.075), (.64, .128, 1.020), (.67, .130, .950)], .034, .011, .75, .25); s([(.70, .108, 1.060), (.715, .110, .980), (.70, .104, .900)], .026, -.007, .9, .3)
    for i in range(9): f = .52 - i * .048; s([(f + .035, .118, 1.095), (f + .012, .152, 1.00), (f - .014, .160, .90), (f - .045, .140, .81)], .0145, .0042 * (1 - i * .05), .95, .35)
    s([(.20, .120, 1.100), (.165, .152, .98), (.145, .154, .86), (.18, .130, .77)], .036, -.012, .8, .25); s([(.13, .108, 1.140), (0, .110, 1.150), (-.14, .098, 1.142)], .026, .008, .8, .3); s([(-.20, .120, 1.04), (-.195, .132, .94), (-.15, .134, .82)], .028, -.010, .8, .25)
    s([(-.25, .106, 1.040), (-.60, .080, 1.045), (-1.0, .054, 1.075), (-1.6, .028, 1.110)], .022, -.0055, .9, .2); s([(.70, 0, 1.205), (.40, 0, 1.166), (.1, 0, 1.180), (-.2, 0, 1.175), (-.7, 0, 1.146), (-1.4, 0, 1.144)], .020, .007, 1.2, .1, False)
    # ---- legs
    s([(.105, .192, .86), (.155, .192, .76), (.190, .178, .67)], .022, -.0075, .9, .3); s([(-.01, .182, .87), (.01, .184, .77), (.065, .172, .66)], .023, -.008, .9, .3); s([(.180, .174, .565), (.130, .174, .485), (.045, .160, .395)], .014, .0045, 1, .3); s([(.125, .178, .55), (.070, .176, .47), (.01, .162, .40)], .018, -.006, .9, .3)
    s([(-.012, .127, .44), (-.070, .127, .37), (-.108, .126, .305)], .013, .007, 1.1, .2); s([(-.092, .150, .310), (-.060, .155, .314)], .014, .006, .9, 0)
    for x in (-.013, .0, .013): s([(-.036, .126 + x, .235), (-.006, .126 + x * 1.2, .150), (.016, .127 + x * 1.5, .080)], .0068, .0030, 1, .3)
    s([(.625, .180, .77), (.700, .178, .745), (.765, .170, .724)], .010, .003, 1, .3); s([(.630, .176, .90), (.606, .184, .83)], .014, .004, .9, .3)
    q = S.P[(np.abs(S.P[:, 0] - EYE[0]) < .010) & (np.abs(S.P[:, 2] - EYE[1]) < .008) & (S.P[:, 1] > .03)]; ex = float(np.median(q[:, 1])); s = S.stroke
    for a, b, k, u in ((-.35, 3.5, .0100, .0165), (3.3, 6.2, .0065, .0160)): s([(EYE[0] + math.cos(t) * .0250, ex + .002, EYE[1] + math.sin(t) * u) for t in np.linspace(a, b, 11)], .0100, k, .8, .12)
    s([(EYE[0] + math.cos(t) * .036, ex + .002, EYE[1] + math.sin(t) * .026) for t in np.linspace(3.2, 6.1, 9)], .008, -.0034, 1, .2); s([(EYE[0] + math.cos(t) * .044, ex + .002, EYE[1] + math.sin(t) * .034) for t in np.linspace(3.4, 5.6, 9)], .008, -.0024, 1, .2)
    s([(EYE[0] + .046, ex - .004, EYE[1] + .004), (EYE[0] + .020, ex + .004, EYE[1] + .015), (EYE[0] - .008, ex + .007, EYE[1] + .023), (EYE[0] - .040, ex + .006, EYE[1] + .028)], .013, .013, .9, .3)   # the brow's edge hangs over the eye
    S.write(); return S


def folds(S):
    P = uncut(S.P); f, x, z = P.T; ax = np.abs(x); blob = lambda c, r: smooth(1 - np.linalg.norm(P[:, [0, 2]] - c, axis=1) / r); n = lambda k, o=3: fbm(P * k, o); w = np.stack([n(6), n(6.3), n(5.7)], 1) * .05
    head = smooth((f - 1.05) / .05) * (z > 1.4); neck = smooth((f - .66) / .12) * (1 - head) * (z > .98); belly = smooth((.88 - z) / .10) * smooth((f + .05) / .15) * smooth((.70 - f) / .12) * (z > .65) * (ax < .13)
    knee = blob((.18, .60), .11); ankle = blob((-.072, .290), .085); toes = smooth((.12 - z) / .05); hipf = blob((.17, .92), .18) + blob((-.15, .85), .16); arm = (f > .57) * (z < .90) * (ax > .118) * smooth((.88 - z) / .06); tail = smooth((-f - .2) / .3)
    h = n(8) * .0030 * (1 - head) + n(24) * .0009 * (1 - .4 * head); al = np.stack([(f * .55 + z) * 21, x * 7, (f - z) * 5], 1)
    h -= creases(al * 1.7 + w * 20) * .0024 * neck; h -= creases((P + w) * (15, 18, 46)) * .0017 * (belly + .4 * neck); h -= creases(np.stack([(f + z) * 17, x * 8, (z - f) * 7], 1) + w * 18) * .0028 * np.minimum(hipf, 1)
    h -= creases((P + w) * (12, 12, 48)) * (.0030 * knee + .0028 * ankle + .0014 * arm); h -= creases(np.stack([f * 62, x * 10, z * 14], 1) + w * 9) * .0017 * toes; h -= creases((P + w * .7) * (30, 8, 10), 2) * .0014 * tail * smooth((f + 2.0) / .4)
    h -= creases((P + w * .5) * 74, 2) * .0005 * (1 - head); crown = smooth((z - 1.628) / .02) * smooth((f - 1.13) / .05); h += head * crown * (np.maximum(0, n(52, 2)) * .0032 + np.abs(n(95, 2)) * .0010)
    h -= creases((P + w * .5) * (55, 18, 22)) * .0018 * smooth(1 - np.linalg.norm(P[:, [0, 2]] - (1.092, 1.552), axis=1) / .055); h -= head * creases(P * (84, 46, 62) + w * 10, 2) * .0005 * (1 - crown); return S.field(h)


def quills(S, Q):
    """a crest from the skull down the neck, a few down the back, a fringe behind the forearm, a fan at the tail's end: each a flat blade with its own bend, set in the skin"""
    r = np.random.default_rng(12); P = S.P; back = lambda f, x: P[(np.abs(P[:, 0] - f) < .010) & (np.abs(P[:, 1] - x) < .007) & (S.N[:, 2] > -.1) & (P[:, 2] > .9)]
    def blade(c, d, bend, L, w, across):
        d = d / np.linalg.norm(d); R = []; v = np.asarray(across, float); v = v - d * v.dot(d); v /= np.linalg.norm(v); u = np.cross(d, v)
        for i in range(6): t = i / 5; k = w * (.42 + 1.1 * t - 1.44 * t * t) if t < 1 else w * .05; q = c + d * L * t + np.asarray(bend) * L * t * t; R.append([q + v * math.cos(a) * k + u * math.sin(a) * k * .26 for a in np.arange(6) / 6 * math.tau])
        Q.rings(R)
    for i in range(420):
        u = (i + r.random() * .8) / 420; f = 1.135 - .95 * u; x = r.normal() * (.020 + .012 * u); q = back(f, x)
        if not len(q): continue
        c = q[q[:, 2].argmax()]; steep = smooth((f - .80) / .12) * smooth((1.10 - f) / .06); L = (.032 + .066 * max(0, math.sin(min(1, u * 1.15 + .12) * math.pi)) ** .8) * (.6 + .7 * r.random()); blade(c - A(0, 0, .004), A(-1, x * 5, .50 + .25 * r.random() - .2 * steep), A(-.05, 0, -.28 - .2 * r.random()), L, .0060 + .0035 * r.random(), A(0, 1, r.normal() * .5))
    for sd in (1, -1):
        for i in range(26): t = i / 25; c = A(.606 + .158 * t, (.166 - .008 * t) * sd, .752 - .040 * t); blade(c, A(-.85, .25 * sd + .08 * r.normal(), -.55 + .12 * r.normal()), A(-.12, 0, .10), .150 - .070 * t + .018 * r.random(), .0100, A(0, .25, 1))
        for i in range(30): t = i / 29; f = -1.62 - .60 * t; c = A(f, .012 * sd * (1 - .5 * t), 1.124 + .014 * t); blade(c, A(-1, (.70 - .42 * t) * sd, .16 * r.normal() + .05), A(-.1, -.14 * sd, .05), .13 + .07 * math.sin(t * math.pi) + .02 * r.random(), .0125, A(0, 1, .35 * sd))


def hard(S):
    r = np.random.default_rng(8); out = {k: Clay() for k in ('tooth', 'claw', 'tongue', 'quill')}; P = S.P
    def cone(K, c, n, bend, L, r0, flat=.72, seg=10, rows=7, tip=.06):
        n = n / np.linalg.norm(n); bend = np.asarray(bend, float); R = []; w = np.cross(n, bend); w /= np.linalg.norm(w) + 1e-9
        for i in range(rows):
            t = i / (rows - 1); q = c + n * L * t + bend * L * t * t; d = n + bend * 2 * t; d /= np.linalg.norm(d); v = np.cross(d, w); k = r0 * ((1 - t) ** .62 * (1 - tip) + tip) * (1 + .10 * math.sin(t * 3.1)); R.append([q + w * math.cos(a) * k * flat + v * math.sin(a) * k for a in np.arange(seg) / seg * math.tau])
        K.rings(R)
    tooth = lambda c, *a: cone(out['tooth'], cut(c), *a)
    E = []
    for sd in (1, -1): M = np.nonzero((np.abs(P[:, 0] - EYE[0]) < .008) & (np.abs(P[:, 2] - EYE[1]) < .006) & (P[:, 1] * sd > .03))[0]; E.append((EYE[0], (np.median(np.abs(P[M, 1])) - .0120) * sd, EYE[1]))
    for sd in (1, -1):
        for i, f in enumerate(np.linspace(1.592, 1.205, 17)): l = float(np.interp(f, (1.2, 1.32, 1.47, 1.56, 1.6), (.008, .015, .020, .017, .012))) * (.78 + .44 * r.random()); tooth(A(f, (wu(f) * .86 - .002) * sd, lip(f) + .007), A(.1 * (r.random() - .5), .05 * sd, -1), A(-.26, -.04 * sd, 0), l + .008, .0040 + l * .06, .6)
        for f in np.arange(1.225, 1.590, .0235): l = float(np.interp(f, (1.2, 1.45, 1.59), (.007, .013, .009))) * (.7 + .5 * r.random()); tooth(A(f, (wu(f) * .80 - .006) * sd, lip(f) - .016), A(0, .06 * sd, 1), A(-.2, -.03 * sd, 0), l + .009, .0036, .6)
        for a, L in ((.02, .235), (.46, .195)): d, w = math.cos(a), math.sin(a); cone(out['claw'], A(.02 + d * (L - .006), (.130 + w * (L - .006)) * sd, .020), A(d, w * sd, .16), A(0, 0, -.46), .050, .0118, .75, 12, 10)
        cone(out['claw'], A(.098, .0875 * sd, .108), A(1, 0, .62), A(-.42, 0, -1.55), .098, .0165, .52, 14, 14, .03)   # the hook
        cone(out['claw'], A(-.078, .0965 * sd, .056), A(-.35, -.2 * sd, -.8), A(.2, 0, -.1), .022, .0056, .8)
        for x, L, dz in ((-.013, .062, -.004), (.001, .092, .0), (.014, .078, -.006)): cone(out['claw'], A(.785 + L, (.156 + x * 1.9) * sd, .678 + dz), A(.75, 0, -.55), A(-.45, 0, -.55), .040, .0066, .6, 10, 9, .04)
    out['tongue'].limb([(*cut(A(a, 0, b)), c, d) for a, b, c, d in ((1.140, 1.520, .024, .008), (1.240, 1.522, .026, .008), (1.360, 1.518, .020, .006), (1.460, 1.519, .013, .004), (1.520, 1.521, .005, .002))], seg=20, n=6, sides=(1,)); quills(S, out['quill']); obs = []
    for k, K in out.items(): o = C.mesh_obj('raptor_' + k, [(v[1], -v[0], v[2]) for v in np.concatenate(K.V)], K.F, None, True); b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); obs.append(o)
    for c in E: bpy.ops.mesh.primitive_uv_sphere_add(radius=EYE_R, segments=40, ring_count=20, location=(c[1], -c[0], c[2]), rotation=(0, math.radians(86 if c[1] > 0 else -86), math.radians(-16 if c[1] > 0 else 16))); o = bpy.context.object; o.name = 'raptor_eye'; C.set_smooth(o); obs.append(o)
    return obs


def paint(S):
    P, N = uncut(S.P), S.N; f, x, z = P.T; ax = np.abs(x); n = lambda k, o=3, q=0.: fbm(P * k + q, o); mix = lambda a, b, t: a + (np.asarray(b) - a) * np.clip(t, 0, 1)[:, None]
    top = np.interp(f, (-2.2, -1.1, -.5, 0, .5, .7, .84, .95, 1.05, 1.15, 1.6), (1.15, 1.14, 1.156, 1.182, 1.17, 1.205, 1.32, 1.52, 1.66, 1.686, 1.59)); down = smooth((top - z) / np.interp(f, (-1.5, 0, .7, .9), (.10, .38, .36, .30)) + n(3.5) * .20)
    c = np.tile(A(.115, .058, .026), (len(P), 1)); c = mix(c, (.250, .140, .062), smooth(down * 1.6)); c = mix(c, (.47, .375, .235), smooth((down - .58) / .42) * smooth((-N[:, 2] + .6) / 1.0))        # rust back, sand flank, cream under
    warp = n(2.6) * 4.2 + n(7, 2) * 1.1; lean = np.where(f < .72, f * 21 + (z - 1) * 7, f * 13 + z * 15); st = smooth((np.sin(lean + warp) - .22 + n(9, 2) * .35) / .30) * (1 - smooth((down - .62) / .30)) * (1 - smooth((f - 1.03) / .05)); c = mix(c, (.020, .015, .011), st * .93)   # tiger bars, broken and forked
    c = mix(c, (.36, .215, .095), smooth((n(15, 2, 3) - .30) / .2) * .4 * (1 - st)); c = mix(c, (.035, .026, .019), smooth((n(34, 2, 4) - .32) / .14) * .5 * (1 - st))
    leg = smooth((.50 - z) / .30) * (f < .5); c = mix(c, (.040, .030, .022), leg * .88); arm = ((f > .57) & (z < .86) & (ax > .118)) * smooth((.84 - z) / .10); c = mix(c, (.060, .040, .026), arm * .6)
    hd = smooth((f - 1.05) / .05) * (z > 1.4); c = mix(c, (.022, .017, .013), hd * smooth((z - 1.632 + n(20) * .008) / .024) * .85); bars = smooth((np.sin(f * 78 + (z - 1.6) * 46 + n(9, 2) * 3.4) - .30 + n(24, 2) * .4) / .35) * smooth((z - lip(1.3) - .034) / .03); c = mix(c, (.030, .022, .016), hd * bars * smooth((1.50 - f) / .10) * .72); c = mix(c, (.33, .115, .030), hd * smooth(1 - np.abs(z - 1.655 + .10 * np.abs(f - 1.22) + n(30, 2) * .004) / .010) * smooth((f - 1.20) / .03) * smooth((1.40 - f) / .08) * .75)          # a dark mask, bars down the cheek, a rust line along the snout
    c = mix(c, (.018, .014, .011), hd * smooth(1 - np.hypot((f - 1.185) / 1.9, z - 1.636) / .036) * .9); c = mix(c, (.45, .36, .225), hd * smooth((lip(1.3) + .026 - z) / .022) * .75)
    gap = np.interp(f, *zip(*LIP)); wi = np.interp(f, *WU) - .010 - .007 * (z < gap - .004); inn = ((np.abs(z - gap + .003) < .020) & (ax < wi) & (f > 1.105) & (np.abs(N[:, 2]) > .25)).astype(float); inn = np.maximum(inn, ((N[:, 2] < -.25) & (z > gap) & (z < gap + .040) & (ax < wi) & (f > 1.105)).astype(float)); c = mix(c, (.23, .050, .048), inn)
    scar = np.zeros(len(P))
    for L in ([(1.40, .034, 1.600), (1.36, .040, 1.575), (1.33, .043, 1.55)], [(.30, .150, 1.04), (.24, .155, .96), (.20, .155, .90)]): d, _ = S.dist(catmull(L, 5)); scar = np.maximum(scar, smooth(1 - d / .0055))
    c = mix(c, (.36, .22, .16), scar * .7); c *= (1 + .26 * n(6, 2, 9))[:, None]; c = np.clip(c, .004, 1); me = S.ob.data
    for nm, q in (('paint', c), ('mask', np.stack([hd, np.clip(leg * smooth((.32 - z) / .1), 0, 1), np.maximum(inn, scar)], 1))): a = me.color_attributes.new(nm, 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([q, np.ones((len(q), 1))], 1).ravel())


def dress(obs):
    q = [o for o in obs if 'quill' in o.name]; X.others([o for o in obs if o not in q]); m = bpy.data.materials.new('raptor_quill'); m.use_nodes = True; T = m.node_tree; B = T.nodes['Principled BSDF']; g = T.nodes.new('ShaderNodeTexNoise'); g.inputs['Scale'].default_value = 26; g.inputs['Detail'].default_value = 5; r = T.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position = .38; e[0].color = (.014, .011, .010, 1); e[1].position = .66; e[1].color = (.17, .060, .022, 1); T.links.new(g.outputs['Fac'], r.inputs[0]); T.links.new(r.outputs[0], B.inputs['Base Color']); B.inputs['Roughness'].default_value = .5
    for o in q: o.data.materials.clear(); o.data.materials.append(m)


# ---- the skeleton
def _mend(P, T, ix):
    f, x, z = uncut(P).T; g = np.interp(f, *zip(*LIP)) - .0035; w = np.interp(f, (1.055, 1.10, 1.15), (.036, .018, .0010)); k = smooth((g - z) / (2 * w) + .5) * smooth((f - 1.045) / .04); hd = smooth((f - 1.035) / .05) * (z > 1.4)
    T = T * (1 - hd)[:, None]; T[:, ix['head']] += hd * (1 - k); T[:, ix['jaw']] += hd * k; return T
def _hard_bone(P):
    """each tooth, claw and quill is one piece and goes whole with the bone it grows from"""
    P = uncut(P); ob = bpy.data.objects['raptor_hard']; n = len(P); e = np.empty(len(ob.data.edges) * 2, int); ob.data.edges.foreach_get('vertices', e); a, b = e[::2], e[1::2]; par = np.arange(n)
    for _ in range(200):
        q = par.copy(); np.minimum.at(q, a, par[b]); np.minimum.at(q, b, par[a]); q = q[q]
        if (q == par).all(): break
        par = q
    r = np.full(n, 'head', object)
    for c in np.unique(par):
        m = np.nonzero(par == c)[0]; Q = P[m]; f, x, z = Q.T; mid = Q.mean(0); s = '_l' if mid[1] > 0 else '_r'; F = f.max()
        if mid[2] < .3: k = 'foot' + s
        elif mid[0] < -1.3: k = 'tail4' if F < -1.80 else 'tail3'
        elif mid[2] < .85 and F > .5: k = 'fore' + s
        elif np.ptp(f) > .25 and mid[2] > 1.4: k = 'jaw'                                   # the tongue
        elif F > 1.19 and z.max() < 1.60: h = (z.max() + z.min()) / 2; up, dn = f[z > h], f[z <= h]; k = 'jaw' if np.ptp(dn) > np.ptp(up) else 'head'
        else: k = 'head' if F > 1.05 else 'neck2' if F > .925 else 'neck1' if F > .79 else 'chest'
        r[m] = k
    return r
_spine = [(-2.25, 0, 1.14, .015), (-1.95, 0, 1.13, .03), (-1.55, 0, 1.11, .045), (-1.15, 0, 1.08, .07), (-.80, 0, 1.05, .10), (-.50, 0, 1.015, .15), (-.24, 0, .99, .19), (0, 0, .98, .20), (.20, 0, .965, .21), (.40, 0, .955, .21), (.56, 0, .97, .20), (.70, 0, 1.05, .15), (.82, 0, 1.15, .115), (.905, 0, 1.275, .09), (.960, 0, 1.400, .08), (1.010, 0, 1.505, .075), (1.10, 0, 1.59, .08), (1.30, 0, 1.58, .07), (1.60, 0, 1.55, .04)]
_at = lambda v: float(np.interp(v, [p[0] for p in _spine], range(len(_spine))))
_leg = [(.02, .108, .940, .105), (.085, .134, .800, .10), (.170, .139, .655, .072), (.190, .139, .600, .052), (.160, .137, .540, .060), (.085, .133, .455, .052), (.000, .129, .372, .036), (-.070, .126, .300, .032), (-.056, .126, .185, .027), (-.004, .126, .064, .034), (.09, .135, .035, .045), (.22, .15, .025, .04)]
_arm = [(.645, .108, .955, .038), (.632, .148, .870, .032), (.596, .160, .785, .024), (.632, .162, .755, .024), (.708, .160, .730, .019), (.80, .156, .70, .022), (.87, .156, .68, .02)]
_sd = lambda L, s: [(f, x * s, z, r) for f, x, z, r in L]
def _charts(P, N):
    f, x, z = uncut(P).T; ax = np.abs(x); L = (x > 0).astype(int); c = np.where(f > -.70, 0, 2) + L; g = np.interp(f, *zip(*LIP)); hd = (f > 1.03) & (z > 1.4); neck = (f > .80) & (z > 1.18) & ~hd; c = np.where(neck, 40 + L, c)
    lx = np.interp(z, (0, .3, .6, .82), (.126, .128, .139, .118)); leg = (z < .66) & (f < .5); c = np.where(leg, 4 + L + 2 * (ax > lx), c); foot = (z < .13) & (f < .5) & (f > -.03); c = np.where(foot, 8 + L + 2 * (N[:, 2] < -.35), c)
    arm = (f > .565) & (f < .95) & (z < .85) & (ax > .125); c = np.where(arm, 12 + L + 2 * (N[:, 1] * np.sign(x) > 0), c); c = np.where(hd, 20 + L + 2 * (z < g - .0025), c); wi = np.interp(f, *WU) - .007; lined = hd & (f > 1.065) & (ax < wi)
    c = np.where(lined & (N[:, 2] < -.3) & (z > g - .003) & (z < g + .042), 30, c); return np.where(lined & (N[:, 2] > .3) & (z < g - .002) & (z > g - .034), 31, c)
RIG = {'charts': _charts, 'tris': 21000, 'head_from': 1.03, 'about': 'raptor: rust and black, quilled, a hooked claw on each foot', 'mend': _mend, 'hard_bone': _hard_bone, 'hard_ratio': .62,
    'dense': lambda P: .30 + .70 * smooth((P[:, 0] - 1.02) / .06) * (P[:, 2] > 1.4) + .30 * smooth((.30 - P[:, 2]) / .15) + .35 * ((P[:, 0] > .57) & (P[:, 2] < .82) & (np.abs(P[:, 1]) > .118)),
    'bones': [('root', None, (0, 0, 0)), ('hips', 'root', (0, 0, .98)), ('spine', 'hips', (.24, 0, .970)), ('chest', 'spine', (.50, 0, .975)), ('neck1', 'chest', (.72, 0, 1.075)), ('neck2', 'neck1', (.895, 0, 1.262)), ('head', 'neck2', (1.045, 0, 1.560)), ('jaw', 'head', (1.075, 0, 1.553)),
        ('tail1', 'hips', (-.24, 0, .995)), ('tail2', 'tail1', (-.66, 0, 1.035)), ('tail3', 'tail2', (-1.08, 0, 1.075)), ('tail4', 'tail3', (-1.55, 0, 1.11))]
        + [q for s, t in ((1, '_l'), (-1, '_r')) for q in (('thigh' + t, 'hips', (.03, .115 * s, .915)), ('shin' + t, 'thigh' + t, (.186, .139 * s, .610)), ('meta' + t, 'shin' + t, (-.070, .126 * s, .298)), ('foot' + t, 'meta' + t, (-.002, .126 * s, .056)), ('arm' + t, 'chest', (.645, .120 * s, .950)), ('fore' + t, 'arm' + t, (.598, .160 * s, .782)))],
    'chains': [(_spine, [('tail4', -99, 1), ('tail3', _at(-1.55), 1.), ('tail2', _at(-1.08), 1.), ('tail1', _at(-.66), 1.1), ('hips', _at(-.24), 1.2), ('spine', _at(.22), 1.1), ('chest', _at(.48), 1.1), ('neck1', _at(.72), 1.), ('neck2', _at(.895), 1.1), ('head', _at(1.035), .9)])]
        + [c for s, t in ((1, '_l'), (-1, '_r')) for c in ((_sd(_leg, s), [('hips', -99, 1), ('thigh' + t, .55, 1.0), ('shin' + t, 2.85, .9), ('meta' + t, 6.95, .8), ('foot' + t, 8.9, .7)]), (_sd(_arm, s), [('chest', -99, 1), ('arm' + t, .4, .8), ('fore' + t, 2.05, .8)]))]}
POSES = {'rest': {}, 'roar': {'jaw': (.62, 0, 0), 'neck1': (.10, 0, 0), 'neck2': (.15, .10, 0), 'head': (-.18, .12, 0), 'thigh_l': (-.45, 0, 0), 'shin_l': (.45, 0, 0), 'meta_l': (-.35, 0, 0), 'thigh_r': (.35, 0, 0), 'shin_r': (.15, 0, 0), 'meta_r': (.25, 0, 0), 'arm_l': (-.4, 0, 0), 'arm_r': (-.4, 0, 0), 'tail1': (-.05, .10, 0), 'tail2': (-.05, .12, 0), 'tail3': (0, .12, 0)}}
CAMS = {'side': ((-.2, 5.6, 1.05), (-.32, 0, .86), 50), 'front': ((3.1, 2.1, 1.35), (.35, 0, .95), 50), 'head': ((1.95, 1.02, 1.70), (1.22, 0, 1.585), 70), 'face': ((2.30, .46, 1.62), (1.22, 0, 1.585), 75), 'cheek': ((1.27, 1.25, 1.64), (1.24, 0, 1.585), 62), 'leg': ((1.0, 1.35, .45), (.05, .08, .42), 50), 'foot': ((.75, .55, .30), (.08, .12, .06), 60)}
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['side']; C.reset(); t = time.time(); lap = lambda w: print(w, round(time.time() - t), flush=True); blend = os.path.join(C.PREVIEW_DIR, 'raptor_sculpt.blend')
    if 'again' in a: bpy.ops.wm.open_mainfile(filepath=blend); obs = [o for o in bpy.data.objects if o.type == 'MESH']
    else:
        S = body(.0030 if 'quick' in a else .0020); lap('fused %d' % len(S.P)); settle(S); work(S); folds(S); lap('worked'); obs = hard(S); C.set_smooth(S.ob); paint(S); S.ob.data.materials.clear(); S.ob.data.materials.append(X.hide(1.9)); dress(obs); obs.append(S.ob); lap('dressed'); bpy.ops.wm.save_as_mainfile(filepath=blend)
    if 'only' in a: sys.exit()
    clay_view(obs, 'raptor2', {k: v for k, v in CAMS.items() if k in a}, 760, 20, 'all' if 'clay' in a else False); lap('seen')
