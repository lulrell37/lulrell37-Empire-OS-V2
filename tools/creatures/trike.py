"""The three-horn, done over: hips 2.15 m, a barrel on pillars, elbows out, a skull as long as a man with its frill of living skin, sheathed horns and a parrot's beak.
    .tools/blender.sh -b -t 3 --python tools/creatures/trike.py -- [quick] side front head leg
"""
import os, sys, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from sculpt import *
import rex as X
C.PREVIEW_DIR = os.path.join(C.ROOT, 'scratch', 'office-look3', 'out', 'creatures')
H = 2.15
LIP = [(1.06, .735), (1.20, .735), (1.30, .715), (1.42, .685), (1.55, .655), (1.66, .635), (1.76, .612), (1.84, .580), (1.87, .562)]
lip = lambda f: np.interp(f, *zip(*LIP))
WU = ((1.10, 1.30, 1.40, 1.50, 1.60, 1.69, 1.77, 1.83), (.160, .150, .120, .095, .077, .058, .037, .018)); wu = lambda f: np.interp(f, *WU)
EYE = (1.350, .925); EYE_R = .0240
# the frill: a saddle-shaped shield standing up and back off the skull. FO its root, U the way it rises, FN its outer face
FO = A(1.17, 0, .955); U = A(-.72, 0, .694); FN = A(.694, 0, .72); FX = A(0, 1, 0)
_ra = np.radians((0, 12, 35, 60, 85, 105, 125, 150, 180)); _rr = (.655, .675, .665, .630, .575, .520, .430, .260, .200); rim = lambda a: np.interp(np.abs(a), _ra, _rr)
bow = lambda s, x: -.55 * x * x - .06 * np.sin(np.clip(s / .65, 0, 1) * math.pi) + .10 * np.clip(s - .35, 0, 1) ** 1.5
def sheet(P):
    """where a point is on the frill: how far off its face, its angle, and how far out it lies (1 = the rim)"""
    q = np.asarray(P, float) - FO; s, x, n = q @ U, q[..., 1], q @ FN; a = np.arctan2(x, s); return n - bow(s, x), a, np.hypot(s, x) / rim(a)
def on(a, r, off=0.): R = r * float(rim(a)); s, x = math.cos(a) * R, math.sin(a) * R; return FO + U * s + FX * x + FN * (float(bow(s, x)) + off)


def body(voxel):
    K = Clay()
    K.trunk([(-1.44, .640, .615, .010, .5, 2), (-1.22, .730, .665, .032, .5, 2), (-.96, .850, .705, .070, .5, 2), (-.70, .975, .710, .125, .52, 2.1), (-.45, 1.062, .650, .200, .52, 2.1), (-.20, 1.112, .555, .285, .50, 2.15), (.05, 1.118, .490, .340, .48, 2.2), (.30, 1.090, .450, .365, .46, 2.2), (.52, 1.060, .455, .350, .47, 2.2),
             (.72, 1.050, .500, .300, .50, 2.1), (.90, 1.055, .570, .240, .52, 2.1), (1.05, 1.050, .630, .190, .52, 2.1), (1.18, 1.020, .690, .140, .5, 2)], seg=72)
    def up(f, t, tw, b, c, lw): z = float(lip(f)); return (f, [(0, t), (tw, t - .004), b, c, (lw, z + .012), (lw * .80, z - .003), (lw * .5, z + (.014 if f < 1.75 else -.004)), (0, z + (.024 if f < 1.75 else -.005))])
    K.shape([up(1.06, 1.060, .060, (.150, 1.000), (.190, .860), .150), up(1.18, 1.095, .070, (.165, 1.035), (.205, .840), .165), up(1.30, 1.090, .070, (.160, 1.015), (.195, .820), .150), up(1.40, 1.040, .060, (.135, .960), (.152, .800), .120), up(1.50, .985, .050, (.105, .915), (.116, .770), .095),
             up(1.60, .945, .040, (.085, .872), (.092, .745), .077), up(1.69, .892, .030, (.062, .820), (.068, .715), .058), up(1.77, .812, .018, (.037, .758), (.042, .680), .037), up(1.83, .730, .014, (.026, .690), (.029, .638), .026), up(1.862, .650, .010, (.018, .618), (.018, .584), .016)])
    def lo(f, b, tw, w, bw, gap=.004): z = float(lip(f)) - gap; return (f, [(0, z - .012), (tw * .55, z - .009), (tw * .86, z), (tw, z - .008), (w, z + (b - z) * .45), (bw, b + .008), (bw * .55, b + .001), (0, b)])
    K.shape([lo(1.13, .625, .120, .130, .080, 0), lo(1.26, .588, .118, .126, .080), lo(1.38, .570, .096, .100, .062), lo(1.50, .563, .074, .078, .050), lo(1.60, .556, .058, .062, .040), lo(1.69, .548, .040, .044, .028), lo(1.75, .552, .027, .030, .020), lo(1.785, .562, .018, .020, .014)])
    K.egg((1.255, .188, .775), (.105, .040, .062), (.35, .25, -1)); K.egg((1.215, .150, .690), (.110, .046, .070), (.6, -.05, -.7)); K.egg((1.375, .118, 1.030), (.085, .042, .040), (1, -.12, -.25)); K.egg((1.620, 0, .920), (.095, .050, .050), (1, 0, -.45), sides=(1,))   # cheekbone, jaw muscle, the brow the horn stands on, the nose
    # the frill
    V, F = [], []; n, m = 132, 26
    for sd in (1, -1):
        for k in range(m + 1):
            for i in range(n): a = i / n * math.tau - math.pi; r = k / m; th = (.030 + .030 * (1 - r) ** 2 - .009 * r) * (1 - .55 * float(smooth((r - .95) / .05))); V.append(on(a, r, th * sd))
    N = n * (m + 1)
    for s in (0, 1):
        for k in range(m):
            for i in range(n): j = (i + 1) % n; q = (s * N + k * n + i, s * N + (k + 1) * n + i, s * N + (k + 1) * n + j, s * N + k * n + j); F.append(q[::-1] if s else q)
    F += [(m * n + i, N + m * n + i, N + m * n + (i + 1) % n, m * n + (i + 1) % n) for i in range(n)]; K.add(V, F)
    for i in range(10):   # the bony points round its edge, none alike
        for sd in (1, -1):
            a = math.radians(6 + i * 13.2) * sd; c = on(a, .955); d = on(a, 1.08) - on(a, .93); d /= np.linalg.norm(d); w = np.cross(FN, d); w /= np.linalg.norm(w); L, W = .078 - .003 * abs(i - 4), .066 - .002 * i; R = []
            for t in np.linspace(0, 1, 9): k = (1 - t ** 1.7) ** .8 + .02; R.append([c + d * L * t + w * math.cos(b) * W * k + FN * math.sin(b) * .027 * (k * .7 + .3 * (1 - t)) for b in np.arange(18) / 18 * math.tau])
            K.rings(R)
    # shoulders, hips, the muscle that pulls the tail
    K.egg((.665, .265, .850), (.250, .075, .140), (.22, .1, -1)); K.egg((.60, .225, .985), (.230, .075, .080), (1, .10, -.1)); K.egg((.80, .180, .760), (.150, .080, .110), (.6, .1, -.8)); K.egg((-.10, .185, .965), (.300, .100, .130), (1, .04, .02)); K.egg((-.42, .100, .845), (.360, .070, .085), (1, .10, -.10))
    K.egg((-.035, .262, .770), (.270, .095, .180), (.35, .12, -1)); K.egg((-.130, .235, .720), (.210, .080, .090), (.42, .10, -1)); K.egg((-.055, .294, .430), (.150, .058, .062), (.10, 0, -1)); K.egg((.66, .345, .620), (.150, .070, .080), (-.1, .22, -1)); K.egg((.690, .368, .420), (.120, .048, .052), (.22, -.05, -1))
    # hind and fore legs: pillars behind, elbows out in front
    K.limb([(-.10, .195, .950, .10, .19), (-.02, .262, .780, .112, .195), (.045, .286, .620, .102, .150), (.055, .292, .500, .084, .112), (.000, .292, .370, .073, .090), (-.050, .290, .250, .068, .078), (-.055, .290, .155, .076, .086), (-.040, .290, .070, .095, .108), (-.034, .290, .022, .102, .118), (-.034, .290, .004, .098, .112)], seg=40)
    K.limb([(.70, .215, .830, .090, .150), (.665, .310, .680, .092, .122), (.645, .356, .550, .078, .098), (.660, .364, .430, .066, .078), (.718, .352, .300, .057, .064), (.765, .336, .185, .054, .058), (.783, .328, .095, .068, .074), (.790, .325, .028, .080, .090), (.790, .325, .004, .076, .086)], seg=40)
    for i, (c, r, R0, k) in enumerate((((-.034, .290), .112, (-.95, -.32, .32, .95), .036), ((.790, .325), .084, (-.80, 0., .80), .031))):
        for a in R0: K.egg((c[0] + math.cos(a) * r * .92, c[1] + math.sin(a) * r * .86, k * .95), (k * 1.25, k, k * .92), (math.cos(a), math.sin(a), -.05))
    return K.fuse(voxel, 5)


def zones(P):
    f, x, z = P.T; ax = np.abs(x); h, a, r = sheet(P); fr = smooth((.075 - np.abs(h)) / .03) * smooth((r - .42) / .12) * (r < 1.25) * (z > .70) * (f < 1.28)
    hd = np.maximum(fr, smooth((f - 1.10) / .07) * (z > .52)); hind = (f < .30) * (z < .62) * (ax > .15); fore = (f > .45) * (f < 1.0) * (z < .62) * (ax > .20 + .10 * smooth((z - .40) / .15)); return fr, hd, (hind | fore).astype(float), h, a, r


def settle(S):
    fr, hd, leg, *_ = zones(S.P); z = S.P[:, 2]; m = (1 - np.maximum(hd, leg)) * smooth((z - .45) / .1); S.relax(m, 70); S.relax((1 - m) * .5, 5); return S


def work(S):
    s = S.stroke
    # ---- the face: brow, the hollow before the eye, cheekbone, nostril in its big pit, beak's edge
    s([(1.440, .118, .950), (1.395, .140, .968), (1.345, .158, .972), (1.290, .170, .962)], .034, .020, .85, .3); s([(1.520, .102, .850), (1.450, .120, .860), (1.400, .140, .870)], .045, -.016, .7, .3)
    s([(1.300, .190, .915), (1.265, .205, .860), (1.245, .214, .790), (1.250, .205, .725)], .034, .014, .85, .3); s([(1.210, .198, .960), (1.180, .206, .900), (1.170, .205, .840)], .036, -.018, .8, .3)
    s([(1.690, .058, .780), (1.660, .070, .795), (1.625, .080, .790)], .034, -.030, .8, .1); s([(1.715, .052, .795), (1.680, .066, .830), (1.625, .082, .832), (1.590, .088, .795)], .017, .008, 1, .2); s([(1.595, .090, .760), (1.640, .080, .745), (1.690, .062, .750)], .016, .006, 1, .2)
    s([(1.560, .084, .880), (1.500, .102, .905), (1.450, .120, .930)], .022, .007, .9, .3); s([(f, float(wu(f)), float(lip(f)) + .016) for f in (1.26, 1.36, 1.46, 1.56, 1.66, 1.75)], .016, .006, .9, .15); s([(f, float(wu(f)) + .004, float(lip(f)) + .042) for f in (1.28, 1.38, 1.48, 1.58)], .018, -.005, .9, .2)
    s([(1.700, .060, .890), (1.690, .068, .800), (1.672, .066, .710), (1.655, .066, .650)], .010, -.0065, 1.1, .1); s([(1.665, .048, .640), (1.655, .055, .600), (1.650, .034, .560)], .009, -.0055, 1.1, .1)   # where the beak's horn begins
    s([(1.180, .128, .655), (1.300, .122, .610), (1.430, .092, .600), (1.560, .068, .598)], .026, -.008, .85, .25); s([(1.160, .122, .600), (1.290, .100, .584), (1.420, .070, .574)], .020, .006, .9, .25)
    # ---- the frill: ribs of bone under the skin, a groove inside the rim, veins that branch to the edge
    for i in range(6): a = math.radians(10 + i * 19); s([on(a * (1 - .10 * (1 - t)), t, .03) for t in (.45, .62, .78, .92)], .050, .009, .8, .3)
    s([on(a, .865, .025) for a in np.radians(np.linspace(-118, 118, 40))], .024, -.0060, .9, .05, False); s([on(a, .945, .022) for a in np.radians(np.linspace(-118, 118, 40))], .018, .0050, .9, .05, False)
    r = np.random.default_rng(4)
    for i in range(15):
        a = math.radians(4 + i * 7.6 + r.normal() * 1.5); L = [on(a * (.90 + .10 * t) + .02 * math.sin(t * 9 + i), t, .03) for t in np.linspace(.46, .84, 6)]; s(L, .0095, .0034, 1, .3); b = L[2 + i % 2]; s([b, on(a + .05 * (1 if i % 2 else -1), .74, .03), on(a + .075 * (1 if i % 2 else -1), .86, .03)], .008, .0028, 1, .3)
    # ---- the barrel: shoulder blade, ribs, flank, hip bone, spine
    s([(.57, .265, 1.030), (.62, .310, .920), (.66, .345, .790)], .045, .012, .8, .3); s([(.50, .330, .960), (.53, .362, .840), (.56, .375, .720)], .050, -.017, .85, .3)
    for i in range(10): f = .47 - i * .052; s([(f + .03, .290, .980), (f + .005, .350, .860), (f - .02, .368, .720), (f - .035, .335, .580)], .022, .0050 * (1 - i * .04), .95, .35)
    s([(-.07, .300, 1.000), (-.02, .350, .880), (.085, .365, .740), (.13, .350, .610)], .060, -.021, .85, .25); s([(.06, .230, 1.070), (-.08, .240, 1.080), (-.24, .200, 1.062)], .045, .013, .8, .3); s([(-.30, .235, .960), (-.29, .245, .840), (-.24, .250, .720)], .050, -.015, .85, .3)
    s([(-.34, .180, .860), (-.68, .125, .850), (-1.02, .065, .780)], .030, -.008, .9, .25); s([(.85, 0, 1.060), (.4, 0, 1.080), (0, 0, 1.120), (-.4, 0, 1.080), (-.8, 0, .930), (-1.25, 0, .720)], .034, .013, 1.1, .1, False)
    s([(1.02, .185, .800), (.92, .225, .760), (.83, .250, .690)], .040, -.013, .85, .3); s([(1.10, .060, .640), (.95, .070, .575), (.80, .070, .515)], .035, .010, .9, .3)
    # ---- legs: elbow, knee, the cords down to the feet
    s([(.590, .372, .600), (.572, .372, .555)], .040, .018, .9, 0); s([(.610, .400, .660), (.650, .420, .560), (.690, .410, .450)], .034, -.010, .85, .3); s([(.700, .404, .340), (.750, .386, .230)], .022, .006, .9, .3)
    s([(.140, .340, .560), (.165, .300, .500), (.140, .260, .450)], .034, .011, .85, .2); s([(.075, .372, .720), (.120, .372, .620), (.110, .360, .530)], .040, -.013, .85, .3); s([(-.110, .345, .700), (-.090, .345, .560), (-.070, .345, .440)], .034, -.010, .85, .3); s([(-.125, .292, .330), (-.135, .290, .220), (-.150, .290, .110)], .026, .009, .9, .25)
    q = S.P[(np.abs(S.P[:, 0] - EYE[0]) < .012) & (np.abs(S.P[:, 2] - EYE[1]) < .010) & (S.P[:, 1] > .03)]; ex = float(np.median(q[:, 1])); s([(EYE[0], ex, EYE[1])], .038, -.010, .7, 0)
    for a, b, k, u in ((-.3, 3.45, .0125, .0195), (3.3, 6.15, .0095, .0190)): s([(EYE[0] + math.cos(t) * .0300, ex + .002, EYE[1] + math.sin(t) * u) for t in np.linspace(a, b, 11)], .0100, k, .8, .12)
    for g, w, v in ((.044, .032, -.0040), (.055, .042, .0030), (.066, .052, -.0036)): s([(EYE[0] + math.cos(t) * g, ex + .004, EYE[1] + math.sin(t) * w) for t in np.linspace(3.1, 6.3, 10)], .0085, v, 1, .2)
    S.write(); return S


def bulk(S):
    """eight tonnes: the barrel, neck and legs filled out over the bones, feet and skull left as they are"""
    P = S.P; f, x, z = P.T; fr, hd, leg, *_ = zones(P); b = (1 - hd) * smooth((1.16 - f) / .16) * smooth((f + 1.25) / .7); up = smooth((z - .50) / .22); low = smooth((z - .10) / .16); belly = smooth((.72 - z) / .2) * smooth((.34 - np.abs(x)) / .1) * smooth((f + .55) / .3) * smooth((.80 - f) / .25) * (z > .40)
    S.P += S.N * (b * (.022 * low + .030 * up))[:, None] + A(0, 0, 1) * (b * (.030 * up * smooth((.75 - np.abs(f - .1)) / .5) * smooth((z - .8) / .2) - .045 * belly))[:, None]; S.write(); S.relax(b * .5 * (1 - low * .4), 1); return S


def studs():
    """the big round scales scattered down its flanks, as the skin found with one shows"""
    r = np.random.default_rng(21); o = []
    while len(o) < 230:
        f, z = r.uniform(-.75, .85), r.uniform(.56, 1.09); R = r.uniform(.010, .021)
        if all((f - a) ** 2 + (z - b) ** 2 > (R + c + .020) ** 2 for a, b, c in o): o.append((f, z, R))
    return np.array(o)
STUDS = studs()
def studded(P):
    f, x, z = P.T; h = np.zeros(len(P)); M = np.nonzero((f > -.8) & (f < .9) & (z > .52) & (np.abs(x) > .10))[0]
    for s in range(0, len(M), 20000): m = M[s:s + 20000]; d = np.hypot(P[m, None, 0] - STUDS[None, :, 0], P[m, None, 2] - STUDS[None, :, 1]) / STUDS[None, :, 2]; h[m] = smooth((1 - d.min(1)) / .55)
    return h


def folds(S):
    P = S.P; f, x, z = P.T; ax = np.abs(x); fr, hd, leg, _, a, r = zones(P); blob = lambda c, q: smooth(1 - np.linalg.norm(P[:, [0, 2]] - c, axis=1) / q); n = lambda k, o=3: fbm(P * k, o); w = np.stack([n(4), n(4.3), n(3.7)], 1) * .07
    bod = 1 - np.maximum(hd, leg); neck = smooth((f - .74) / .12) * (1 - hd) * smooth((1.10 - f) / .10); belly = smooth((.66 - z) / .12) * bod; tail = smooth((-f - .35) / .3) * bod
    pits = blob((.10, .66), .22) + blob((-.24, .74), .18) + blob((.80, .66), .20) + blob((.54, .66), .16); joint = blob((.05, .48), .13) + blob((.66, .44), .12) + .7 * blob((-.05, .20), .09) + .7 * blob((.77, .16), .08); toes = smooth((.11 - z) / .04)
    h = n(5) * .0060 * bod + n(16) * .0018 * (1 - .5 * hd) + studded(P) * .0062 * bod
    h -= creases(np.stack([(f * 1.0 + z * .25) * 15, x * 4, (z - f * .3) * 4], 1) + w * 14) * .0065 * neck; h -= creases((P + w) * (7, 9, 24)) * .0045 * (belly + .3 * neck); h -= creases(np.stack([(f + z * .5) * 11, x * 5, (z - f) * 4], 1) + w * 13) * .0062 * np.minimum(pits, 1) * (1 - hd)
    h -= creases((P + w * .8) * (8, 8, 30)) * .0060 * np.minimum(joint, 1); h -= creases((P + w * .6) * (13, 13, 17)) * .0030 * leg * smooth((z - .08) / .06); h -= creases((P + w * .6) * (18, 6, 7), 2) * .0030 * tail; h -= creases((P + w * .4) * (26, 26, 40)) * .0022 * toes
    h -= creases((P + w * .4) * 36, 2) * .0013 * (1 - hd); face = hd * (1 - fr) * smooth((1.66 - f) / .04); h -= creases((P + w * .4) * (24, 20, 28)) * .0026 * face; h += face * np.maximum(0, n(38, 2)) * .0050; h -= creases(np.stack([f * 30, x * 6, z * 12], 1) + w * 8) * .0030 * blob((1.27, .70), .10) * hd
    fa = np.stack([a * 9, r * 3.2, 0 * a], 1); h -= fr * creases(fa + w * 5, 2) * .0022 * (r < .95); h += fr * np.maximum(0, n(30, 2)) * .0034 * smooth((r - .45) / .3)
    beak = smooth((f - 1.675) / .02) * (z > .5); h += beak * (np.sin((f * .8 + z * .5) * 210 + n(9, 2) * 5) * .0007 + n(60, 2) * .0008); return S.field(h)


def hard(S):
    out = {k: Clay() for k in ('horn', 'claw', 'tongue')}; tone = []; P = S.P
    def horn(L, seg=36, n=14, wear=1.):
        """a sheath of horn: rings of growth at the root, long grooves, a worn tip"""
        L = catmull(L, n); m = len(L); R = []; g = np.random.default_rng(len(tone) + 3)
        for i, q in enumerate(L):
            d = L[min(i + 1, m - 1), :3] - L[max(i - 1, 0), :3]; d /= np.linalg.norm(d); u = np.cross(d, (0, 0, 1.)) if abs(d[2]) < .95 else np.cross(d, (1., 0, 0)); u /= np.linalg.norm(u); v = np.cross(d, u); t = i / (m - 1); k = q[3] * (1 + .035 * math.sin(i * 1.9) * (1 - t) ** 1.5 + .02 * math.sin(i * .7))
            R.append([q[:3] + (u * math.cos(b) + v * math.sin(b)) * max(k * (1 + .022 * math.sin(b * 11 + t * 2) * (1 - t) + .012 * math.sin(b * 23)), .0015) for b in np.arange(seg) / seg * math.tau]); tone.extend([t] * seg)
        out['horn'].rings(R); tone.extend([0, 1])
    for sd in (1, -1): horn([(1.350, .108 * sd, 1.000, .066), (1.385, .118 * sd, 1.075, .060), (1.460, .142 * sd, 1.175, .050), (1.575, .172 * sd, 1.265, .038), (1.710, .190 * sd, 1.320, .024), (1.850, .186 * sd, 1.335, .005)])
    horn([(1.610, 0, .895, .052), (1.632, 0, .965, .040), (1.668, 0, 1.030, .024), (1.712, 0, 1.080, .004)], 28, 9)
    def hoof(c, a, L, W, T):
        d, w = A(math.cos(a), math.sin(a), 0), A(-math.sin(a), math.cos(a), 0); R = []
        for t in np.linspace(0, 1, 9):
            k = math.sqrt(max(0, 1 - t ** 3.2)) * (.86 + .14 * math.sin(t * 2.4)); o = A(*c) + d * L * t; R.append([o + w * math.cos(b) * W * k + A(0, 0, 1) * max(.003, (T * (1 - .42 * t) * max(0, math.sin(b)) ** .8 if math.sin(b) > 0 else 0) * max(k, .3) + .003) for b in np.arange(18) / 18 * math.tau])
        out['claw'].rings(R)
    for sd in (1, -1):
        for a in (-.95, -.32, .32, .95): hoof((-.034 + math.cos(a) * .112, (.290 + math.sin(a) * .105) * sd, 0), a * sd, .050, .031, .056)
        for a in (-.80, 0., .80): hoof((.790 + math.cos(a) * .083, (.325 + math.sin(a) * .078) * sd, 0), a * sd, .042, .027, .047)
    out['tongue'].limb([(1.24, 0, .672, .045, .016), (1.36, 0, .660, .044, .016), (1.50, 0, .632, .030, .012), (1.62, 0, .608, .016, .008), (1.68, 0, .598, .006, .004)], seg=20, n=6, sides=(1,)); obs = []
    for k, K in out.items():
        o = C.mesh_obj('trike_' + k, [(v[1], -v[0], v[2]) for v in np.concatenate(K.V)], K.F, None, True); b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); obs.append(o)
        if k == 'horn': t = np.array(tone); at = o.data.color_attributes.new('along', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.stack([t, t, t, np.ones(len(t))], 1).ravel())
    for sd in (1, -1):
        M = np.nonzero((np.abs(P[:, 0] - EYE[0]) < .009) & (np.abs(P[:, 2] - EYE[1]) < .007) & (P[:, 1] * sd > .03))[0]; c = (EYE[0], (np.median(np.abs(P[M, 1])) - .0140) * sd, EYE[1]); bpy.ops.mesh.primitive_uv_sphere_add(radius=EYE_R, segments=40, ring_count=20, location=(c[1], -c[0], c[2]), rotation=(0, math.radians(84 * sd), math.radians(-14 * sd))); o = bpy.context.object; o.name = 'trike_eye'; C.set_smooth(o); obs.append(o)
    return obs


def paint(S):
    P, N = S.P, S.N; f, x, z = P.T; fr, hd, leg, off, a, r = zones(P); n = lambda k, o=3, q=0.: fbm(P * k + q, o); mix = lambda c, b, t: c + (np.asarray(b) - c) * np.clip(t, 0, 1)[:, None]; bod = 1 - hd
    c = np.tile(A(.150, .108, .070), (len(P), 1)); dn = smooth((.98 - z) / .55 + n(3) * .22); c = mix(c, (.265, .200, .130), dn * .9); c = mix(c, (.375, .300, .205), smooth((-N[:, 2] - .1) / .6) * smooth((.75 - z) / .2) * .8)      # umber back, dust flank, pale belly
    lean = f * 11 + np.sin(z * 5) * 1.2 + n(2.2) * 5; st = smooth((np.sin(lean) - .15 + n(7, 2) * .5) / .35) * smooth((z - .74 + n(4) * .10) / .16) * bod * (1 - leg); c = mix(c, (.040, .030, .022), st * .72); c = mix(c, (.33, .245, .150), studded(P) * .55 * bod)
    c = mix(c, (.34, .26, .17), smooth((n(11, 2, 3) - .28) / .2) * .35 * bod); c = mix(c, (.050, .038, .029), smooth((n(24, 2, 5) - .30) / .15) * .45); c = mix(c, (.080, .062, .047), leg * smooth((.40 - z) / .3) * .75); mud = smooth((.20 - z + n(8) * .10) / .10); c = mix(c, (.175, .130, .085), mud * .55)
    # the shield: rust and black in bars that fan to the rim, a pale edge, a ringed spot each side
    out = fr * (off > -.01); bars = smooth((np.cos(np.abs(a) * 8.2 + n(5, 2) * 1.5) + .10 + n(12, 2) * .35) / .4) * smooth((r - .50) / .18); c = mix(c, (.36, .125, .038), out * smooth((r - .40) / .25) * .88); c = mix(c, (.028, .020, .016), out * bars * .82); c = mix(c, (.46, .345, .200), out * smooth((r - .90 + n(9) * .03) / .05) * .85)
    h2 = np.hypot((np.abs(a) - .74) * .47, (r - .66) * .62); c = mix(c, (.46, .30, .115), out * smooth((.110 + n(9, 3) * .040 - h2) / .030) * .62); c = mix(c, (.030, .021, .016), out * smooth((.064 + n(10, 3) * .034 - h2) / .026) * .86)
    face = hd * (1 - fr); c = mix(c, (.215, .140, .082), face * .55); c = mix(c, (.038, .028, .021), face * smooth(1 - np.hypot((f - 1.37) / 1.6, z - .925) / .075) * .85); c = mix(c, (.36, .125, .040), face * smooth(1 - np.abs(z - .955 + (f - 1.35) * .45 + n(10) * .02) / .035) * smooth((f - 1.40) / .05) * .6); c = mix(c, (.36, .29, .195), face * smooth((lip(f) + .05 - z) / .05) * .5)
    beak = smooth((f - 1.668 - .02 * np.sin(z * 30)) / .012) * (z > .5); c = mix(c, (.052, .040, .031), beak * .96); c = mix(c, (.21, .165, .110), beak * smooth((n(26, 2) * .5 + np.sin((f + z * .5) * 150 + n(8) * 4) * .3 - .10) / .4) * .55)
    g = lip(f); wi = wu(f) - .016; inn = ((ax := np.abs(x)) < wi - .008 * (z < g)) & (f > 1.24) & (f < 1.80) & (((N[:, 2] < -.25) & (z > g - .002) & (z < g + .045)) | ((N[:, 2] > .25) & (z < g) & (z > g - .035))); inn = inn.astype(float); c = mix(c, (.22, .060, .052), inn)
    scar = np.zeros(len(P))
    for L in ([(1.26, .20, .86), (1.32, .18, .83), (1.38, .155, .82)], [(.36, .36, .90), (.28, .37, .80), (.25, .37, .70)], [on(.45, .62, .03), on(.52, .74, .03), on(.50, .86, .03)]): d, _ = S.dist(catmull(L, 5)); scar = np.maximum(scar, smooth(1 - d / .009))
    c = mix(c, (.38, .27, .20), scar * .7); c *= (1 + .24 * n(4, 2, 9))[:, None]; c = np.clip(c, .004, 1); me = S.ob.data
    for nm, q in (('paint', c), ('mask', np.stack([np.clip(face * .8 + fr * .4, 0, 1), np.clip(leg * smooth((.30 - z) / .12), 0, 1), np.maximum(np.maximum(inn, scar), beak * .85)], 1))): at = me.color_attributes.new(nm, 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.concatenate([q, np.ones((len(q), 1))], 1).ravel())


def dress(obs):
    q = [o for o in obs if 'horn' in o.name]; X.others([o for o in obs if o not in q]); m = bpy.data.materials.new('trike_horn'); m.use_nodes = True; T = m.node_tree; B = T.nodes['Principled BSDF']; nd = T.nodes.new; at = nd('ShaderNodeVertexColor'); at.layer_name = 'along'; g = nd('ShaderNodeTexNoise'); g.inputs['Scale'].default_value = 34; g.inputs['Detail'].default_value = 7; co = nd('ShaderNodeTexCoord'); mp = nd('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, .22, .45); T.links.new(co.outputs['Object'], mp.inputs[0]); T.links.new(mp.outputs[0], g.inputs['Vector'])
    k = nd('ShaderNodeMath'); k.operation = 'MULTIPLY_ADD'; T.links.new(g.outputs['Fac'], k.inputs[0]); k.inputs[1].default_value = .75; s = nd('ShaderNodeMath'); s.operation = 'SUBTRACT'; T.links.new(at.outputs[0], s.inputs[0]); s.inputs[1].default_value = .37; T.links.new(s.outputs[0], k.inputs[2]); r = nd('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position = .0; e[0].color = (.060, .043, .030, 1); e[1].position = .95; e[1].color = (.030, .023, .019, 1); w = e.new(.25); w.color = (.30, .225, .140, 1); w = e.new(.52); w.color = (.36, .285, .185, 1); T.links.new(k.outputs[0], r.inputs[0]); T.links.new(r.outputs[0], B.inputs['Base Color']); B.inputs['Roughness'].default_value = .38; b = nd('ShaderNodeBump'); b.inputs['Distance'].default_value = .002; T.links.new(g.outputs['Fac'], b.inputs['Height']); T.links.new(b.outputs[0], B.inputs['Normal'])
    for o in q: o.data.materials.clear(); o.data.materials.append(m)


# ---- the skeleton: the same bones the game has always moved
def _mend(P, T, ix):
    f, x, z = P.T; fr, hd, *_ = zones(P); g = lip(f) - .002; w = np.interp(f, (1.12, 1.20, 1.28), (.060, .030, .0015)); k = smooth((g - z) / (2 * w) + .5) * smooth((f - 1.12) / .06) * (1 - fr); T = T * (1 - hd)[:, None]; T[:, ix['head']] += hd * (1 - k); T[:, ix['jaw']] += hd * k; return T
def _hard_bone(P):
    f, x, z = P.T; s = np.where(x > 0, '_l', '_r').astype(object); r = np.full(len(P), 'head', object); m = (z < .3) & (f < .4); r[m] = ('foot' + s)[m]; m = (z < .3) & (f >= .4); r[m] = ('hand' + s)[m]; r[(z > .5) & (z < .70) & (f > 1.1) & (np.abs(x) < .06)] = 'jaw'; return r
_spine = [(-1.44, 0, .628, .014), (-1.22, 0, .698, .034), (-.96, 0, .78, .075), (-.70, 0, .845, .13), (-.45, 0, .86, .21), (-.20, 0, .84, .28), (.05, 0, .81, .32), (.30, 0, .78, .33), (.52, 0, .77, .32), (.72, 0, .785, .28), (.90, 0, .82, .24), (1.05, 0, .845, .20), (1.25, 0, .84, .20), (1.8, 0, .68, .10)]
_at = lambda v: float(np.interp(v, [p[0] for p in _spine], range(len(_spine))))
_hind = [(-.10, .175, .950, .17), (-.02, .255, .780, .155), (.045, .286, .620, .125), (.055, .292, .500, .098), (.000, .292, .370, .080), (-.050, .290, .250, .073), (-.055, .290, .155, .080), (-.040, .290, .060, .105), (-.034, .290, .01, .115)]
_fore = [(.70, .200, .830, .125), (.665, .305, .680, .108), (.645, .356, .550, .088), (.660, .364, .430, .072), (.718, .352, .300, .060), (.765, .336, .185, .056), (.783, .328, .095, .072), (.790, .325, .01, .088)]
_sd = lambda L, s: [(f, x * s, z, r) for f, x, z, r in L]
def _charts(P, N):
    f, x, z = P.T; ax = np.abs(x); L = (x > 0).astype(int); fr, hd, leg, off, a, r = zones(P); c = np.where(f > .72, 40, np.where(f > -.42, 0, 2)) + L; g = lip(f)
    b = (leg > 0) & (f < .4); c = np.where(b, 4 + L + 2 * (ax > .29), c); b = (leg > 0) & (f > .4); c = np.where(b, 12 + L + 2 * (ax > np.interp(z, (0, .43, .6), (.325, .364, .33))), c); c = np.where((z < .03) & (N[:, 2] < -.5), 8 + L + 2 * (f > .4), c)
    c = np.where((hd > .5) & (fr < .5), 20 + L + 2 * (z < g - .002), c); out = N @ np.array(FN); c = np.where(fr >= .5, np.where(out > 0, 50, 52) + L, c); wi = wu(f) - .010; lined = (hd > .5) & (f > 1.24) & (ax < wi)
    c = np.where(lined & (N[:, 2] < -.3) & (z > g - .003) & (z < g + .045), 30, c); return np.where(lined & (N[:, 2] > .3) & (z < g) & (z > g - .036), 31, c)
RIG = {'charts': _charts, 'tris': 24000, 'head_from': 1.08, 'is_head': lambda P: zones(P)[1] > .5, 'about': 'three-horn: a painted frill, a bad temper', 'mend': _mend, 'hard_bone': _hard_bone, 'hard_ratio': .55,
    'dense': lambda P: .34 + .66 * zones(P)[1] + .25 * smooth((.20 - P[:, 2]) / .10),
    'bones': [('root', None, (0, 0, 0)), ('hips', 'root', (0, 0, 1.011)), ('spine', 'hips', (.35, 0, .950)), ('chest', 'spine', (.72, 0, .8675)), ('neck1', 'chest', (.864, 0, .849)), ('neck2', 'neck1', (.986, 0, .846)), ('head', 'neck2', (1.10, 0, .860)), ('jaw', 'head', (1.20, 0, .725)), ('tail1', 'hips', (-.35, 0, 1.003)), ('tail2', 'tail1', (-.70, 0, .8875)), ('tail3', 'tail2', (-1.05, 0, .740))]
        + [q for s, t in ((1, '_l'), (-1, '_r')) for q in (('thigh' + t, 'hips', (-.12, .176 * s, .900)), ('shin' + t, 'thigh' + t, (.03, .292 * s, .470)), ('foot' + t, 'shin' + t, (-.05, .290 * s, .110)), ('arm' + t, 'chest', (.72, .208 * s, .780)), ('fore' + t, 'arm' + t, (.655, .360 * s, .440)), ('hand' + t, 'fore' + t, (.785, .328 * s, .100)))],
    'chains': [(_spine, [('tail3', -99, 1), ('tail2', _at(-1.05), 1.), ('tail1', _at(-.70), 1.), ('hips', _at(-.35), 1.1), ('spine', _at(.30), 1.2), ('chest', _at(.68), 1.1), ('neck1', _at(.864), .9), ('neck2', _at(.986), .9), ('head', _at(1.10), .8)])]
        + [c for s, t in ((1, '_l'), (-1, '_r')) for c in ((_sd(_hind, s), [('hips', -99, 1), ('thigh' + t, .5, 1.0), ('shin' + t, 3.2, .9), ('foot' + t, 6.5, .8)]), (_sd(_fore, s), [('chest', -99, 1), ('arm' + t, .45, .9), ('fore' + t, 2.9, .9), ('hand' + t, 6., .7)]))]}
POSES = {'rest': {}, 'roar': {'jaw': (.40, 0, 0), 'neck1': (.16, 0, 0), 'neck2': (.14, .12, 0), 'head': (.12, .12, 0), 'thigh_l': (-.30, 0, 0), 'shin_l': (.25, 0, 0), 'thigh_r': (.25, 0, 0), 'arm_l': (.25, 0, 0), 'arm_r': (-.30, 0, 0), 'fore_r': (.30, 0, 0), 'tail1': (0, .12, 0), 'tail2': (0, .16, 0)}}
CAMS = {'side': ((.2, 6.0, .95), (.2, 0, .66), 54), 'front': ((4.4, 2.9, 1.15), (.45, 0, .70), 58), 'head': ((3.3, 1.75, 1.15), (1.28, .02, .93), 62), 'leg': ((1.9, 2.4, .5), (.55, .25, .42), 50), 'back': ((-3.6, 3.2, 1.6), (.1, 0, .72), 50)}
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['side']; C.reset(); t = time.time(); lap = lambda w: print(w, round(time.time() - t), flush=True); blend = os.path.join(C.PREVIEW_DIR, 'trike_sculpt.blend')
    if 'again' in a: bpy.ops.wm.open_mainfile(filepath=blend); obs = [o for o in bpy.data.objects if o.type == 'MESH']
    else:
        S = body(.0060 if 'quick' in a else .0040); lap('fused %d' % len(S.P)); settle(S); work(S); bulk(S); folds(S); lap('worked'); obs = hard(S); C.set_smooth(S.ob); paint(S); S.ob.data.materials.clear(); S.ob.data.materials.append(X.hide(.85)); dress(obs); obs.append(S.ob); lap('dressed'); bpy.ops.wm.save_as_mainfile(filepath=blend)
    if 'only' in a: sys.exit()
    clay_view(obs, 'trike2', {k: v for k, v in CAMS.items() if k in a}, 760, 20, 'all' if 'clay' in a else False); lap('seen')
