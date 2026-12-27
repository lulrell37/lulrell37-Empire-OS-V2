"""The cats (owner's Sims list: pets). A cat is not a small dog: long and low, hips as high as the withers, fine legs under a loose belly, a round skull with a very
short muzzle, big forward eyes with a slit, whisker pads, ears as wide as they are tall, a tail nearly as long as the body.
    BREED=tabby .tools/blender.sh -b -t 3 --python tools/creatures/cat.py -- quick side head        the shape and coat (out/creatures/cat_tabby_*.png)
    .tools/blender.sh -b -t 3 --python tools/creatures/bake.py -- cat_tabby                          the game's model (cat_<breed>.py are one line each)
Terms as in sculpt.py; 1 = the height of the withers.
"""
import os, sys, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from sculpt import *
import bmesh as bm
_b = os.environ.pop('BREED', None)
import dog as D_
if _b: os.environ['BREED'] = _b
C.PREVIEW_DIR = os.path.join(C.ROOT, 'scratch', 'office-look3', 'out', 'creatures')
BREEDS = {'tabby': dict(H=.25, w=1.0, l=1.0, ch=1.0, tw=1.0, hair=.45), 'black': dict(H=.25, w=.94, l=.96, ch=.94, tw=.92, hair=.30), 'tux': dict(H=.25, w=1.04, l=1.02, ch=1.06, tw=1.0, hair=.40), 'longhair': dict(H=.27, w=1.20, l=1.16, ch=1.16, tw=2.3, hair=1.1)}
NAME = os.environ.get('BREED', 'tabby') if os.environ.get('BREED') in BREEDS else 'tabby'; B = BREEDS[NAME]; H = B['H']; VOX = .004
def use(n):
    global NAME, B, H; NAME = n; B = BREEDS[n]; H = B['H']
POLL, SLOPE = A(.470, 0, 1.180), math.radians(-7); _cs, _sn = math.cos(SLOPE), math.sin(SLOPE)
def hw(u, x, v): return (POLL[0] + u * _cs - v * _sn, x, POLL[2] + u * _sn + v * _cs)
def huv(P): d = P - POLL; return d[:, 0] * _cs + d[:, 2] * _sn, d[:, 1], -d[:, 0] * _sn + d[:, 2] * _cs
EYE = (.252, .062, .012); ER = .0365; LOOK = A(.90, .42, .04); LOOK /= np.linalg.norm(LOOK)
FX, HX = .072, .078
MOUTH = [(.330, .004, -.066), (.318, .020, -.078), (.292, .040, -.080), (.262, .056, -.068)]


def body(voxel):
    global VOX; VOX = voxel; K = Clay(); w, l, ch = B['w'], B['l'], B['ch']
    K.trunk([(-.715, .840, .740, .030, .5, 2), (-.685, .905, .670, .074, .5, 2.1), (-.620, .965, .600, .112 * w, .54, 2.2), (-.520, .995, .560, .130 * w, .56, 2.2), (-.400, .985, .520, .132 * w, .52, 2.2), (-.260, .962, .455, .136 * w, .46, 2.2), (-.110, .950, .430, .142 * w, .44, 2.2),
             (.040, .955, .440, .140 * w, .44, 2.2), (.150, .980, .465, .132 * w, .46, 2.2), (.235, 1.0, .500, .124 * w, .46, 2.2), (.310, 1.010, .555, .114 * w, .46, 2.2), (.375, 1.040, .640, .104 * w, .46, 2.1), (.430, 1.090, .740, .097 * w, .48, 2.1), (.480, 1.150, .850, .092 * w, .5, 2.1), (.530, 1.200, .960, .076, .5, 2.1), (.560, 1.190, 1.06, .045, .5, 2)])
    egg = lambda c, r, sides=(1, -1), to=None: K.egg(hw(*c), r, to or (_cs, 0, _sn), sides)
    egg((.140, 0, .004), (.150, .124, .104), (1,)); egg((.225, 0, -.012), (.090, .092, .078), (1,)); egg((.165, .066 * ch, -.056), (.095, .058 * ch, .058)); egg((.200, 0, .052), (.075, .078, .040), (1,))     # skull, face, cheeks, forehead
    egg((.180, 0, -.070), (.110, .072, .050), (1,)); egg((.288, 0, -.010), (.062, .030, .036), (1,)); egg((.300, .027, -.052), (.044, .034, .031)); egg((.296, 0, -.090), (.036, .030, .020), (1,)); egg((.334, 0, -.030), (.012, .016, .011), (1,))   # jaw, bridge, whisker pads, chin, nose
    # ears: a cup, wide at its root, open forward and out
    E = lambda *q: A(*hw(*q)); ax = A(.42, 1, -.05)
    Q = catmull([E(*q) for q in ((.118, .074, .050), (.108, .088, .090), (.098, .100, .130), (.090, .110, .166), (.086, .115, .190))], 5); W = catmull([[q] for q in (.062, .058, .043, .022, .004)], 5)[:, 0]
    for s in (1, -1):
        R = []
        for i, q in enumerate(Q):
            a = Q[min(i + 1, len(Q) - 1)] - Q[max(i - 1, 0)]; a /= np.linalg.norm(a); side = ax - a * (ax @ a); side /= np.linalg.norm(side); nn = np.cross(a, side); g = W[i]; R.append([(q + side * math.cos(z) * g + nn * (math.sin(z) * .0085 - .42 * g * math.cos(z) ** 2)) * (1, s, 1) for z in np.arange(28) / 28 * math.tau])
        K.rings(R)
    # shoulder blades that stand up, upper arm, breast
    K.egg((.215, .072 * w, .850), (.150, .036, .070), (.36, -.1, -1)); K.egg((.265, .082 * w, .680), (.085, .040, .056), (.6, .1, -1)); K.egg((.180, .090 * w, .600), (.105, .038, .060), (-.7, .02, -1)); K.egg((.320, .036, .660), (.085, .044, .055), (-.25, 0, 1))
    # quarters
    K.egg((-.520, .080 * w, .840), (.140, .054, .085), (1, 0, -.1)); K.egg((-.520, .092 * w, .690), (.160, .050 * l, .100), (.35, .05, -1)); K.egg((-.600, .078 * w, .680), (.130, .042 * l, .058), (.15, .05, -1)); K.egg((-.420, .098 * w, .600), (.105, .038 * l, .062), (.30, .05, -1))
    K.limb([(.180, FX + .012, .620, .040 * l, .074), (.128, FX + .010, .520, .037 * l, .056), (.150, FX + .006, .430, .034 * l, .044 * l), (.180, FX + .002, .330, .030 * l, .036 * l), (.202, FX, .235, .0265 * l, .031 * l), (.210, FX, .165, .0275 * l, .031 * l), (.216, FX, .105, .0265 * l, .029 * l), (.232, FX, .060, .031 * l, .032 * l), (.244, FX, .036, .034 * l, .034)])
    K.egg((.100, FX + .010, .500), (.026, .017, .018), (0, 0, 1)); K.egg((.143, FX + .008, .430), (.095, .031 * l, .036 * l), (.16, 0, -1))
    K.limb([(-.540, HX + .004, .790, .046 * l, .100), (-.480, HX + .016, .660, .048 * l, .098), (-.430, HX + .018, .560, .043 * l, .076), (-.450, HX + .012, .480, .036 * l, .054), (-.520, HX + .006, .395, .0285 * l, .042 * l), (-.590, HX + .002, .320, .0245 * l, .034 * l), (-.640, HX, .258, .0245 * l, .032 * l), (-.640, HX, .195, .0235 * l, .029 * l), (-.622, HX, .125, .0235 * l, .027 * l), (-.606, HX, .075, .026 * l, .029 * l), (-.590, HX, .036, .032 * l, .031)])
    K.egg((-.462, HX + .012, .465), (.080, .028 * l, .036), (-.6, 0, -1)); K.egg((-.664, HX, .262), (.026, .013 * l, .013), (-.25, 0, 1))
    for f0, x0 in ((.262, FX), (-.572, HX)):
        K.egg((f0 - .010, x0, .032), (.044, .037 * l, .030))
        for dx, df in ((-.029, -.007), (-.0102, .011), (.0102, .011), (.029, -.007)): K.egg((f0 + .024 + df, x0 + dx * l, .031), (.027, .0140 * l, .024), (1, dx * 5, -.18))
    t = B['tw']; K.limb([(-.680, 0, .880, .036 * (.5 + .5 * t), .036 * (.5 + .5 * t)), (-.760, 0, .830, .031 * t, .031 * t), (-.850, 0, .720, .029 * t, .029 * t), (-.930, 0, .580, .028 * t, .028 * t), (-1.010, 0, .450, .027 * t, .027 * t), (-1.110, 0, .370, .026 * t, .026 * t), (-1.225, 0, .360, .024 * t, .024 * t), (-1.325, 0, .415, .020 * t, .020 * t), (-1.375, 0, .470, .010, .010)], sides=(1,))
    if B['hair'] > 1: K.egg((.340, 0, .860), (.200, .118, .110), (-.55, 0, 1), (1,)); K.egg((-.560, .076, .600), (.150, .056, .100), (.2, 0, -1))     # the ruff, the breeches
    return K.fuse(voxel, 5)


def settle(S):
    P = S.P; f, x, z = P.T; q = (.004 / VOX) ** 2; hd = smooth((f - .47) / .05) * smooth((z - 1.0) / .06); S.relax((1 - hd) * smooth((z - .40) / .12), int(90 * q)); S.relax(smooth((z - .09) / .04) * smooth((.50 - z) / .06), int(16 * q)); u, hx, v = huv(S.P); S.relax(hd * smooth((.235 - u) / .05) * smooth((.085 - v) / .03) * .9, int(22 * q)); S.relax(np.full(len(P), .5), 5); return S


def work(S):
    s = S.stroke; h = lambda *L: [hw(*q) for q in L]; eu, ex, ev = EYE; w = B['w']; l = B['l']
    s(h((eu - .012, ex + .004, ev), (eu + .010, ex - .004, ev)), .032, -.0150, .75, .15); s(h((eu + .024, ex - .026, ev - .010), (eu + .040, ex - .036, ev - .024)), .011, -.0050, .9, .1)          # the socket, its inner corner
    s(h((eu - .034, ex + .026, ev + .012), (eu - .006, ex + .010, ev + .036), (eu + .024, ex - .018, ev + .024)), .013, .0050, .9, .25); s(h((eu - .030, ex + .026, ev - .012), (eu + .002, ex + .006, ev - .034), (eu + .030, ex - .020, ev - .020)), .011, .0036, .9, .25)    # lids
    s(h((.200, .030, .072), (.150, .034, .100)), .020, .0028, .8, .3); s(h((.150, 0, .104), (.215, 0, .078), (.262, 0, .036)), .017, -.0036, .9, .25, False)
    s(h((.262, .022, .006), (.292, .024, -.012), (.314, .022, -.026)), .015, -.0034, .8, .3); s(h((.262, 0, .024), (.300, 0, .008), (.330, 0, -.014)), .013, .0022, .8, .3, False)
    s(h(*MOUTH), .0078, -.0110, 1, .15); s(h((.340, 0, -.038), (.340, 0, -.054), (.332, 0, -.070)), .0058, -.0080, 1, .12, False); s(h((.341, .0085, -.031), (.334, .0145, -.032)), .0052, -.0080, .9, .12)     # mouth, the split lip, nostrils
    for i in range(4): s(h((.318 - i * .012, .044 + i * .003, -.040 + i * .001), (.312 - i * .012, .048 + i * .003, -.062)), .0045, -.0016, 1, .4)                                      # whisker rows
    s(h((.130, .080, .052), (.118, .094, .098), (.104, .106, .142)), .030, -.016, .8, .15, way=(-.90, -.35, 0)); s(h((.100, .124, .044), (.092, .132, .066)), .012, -.007, .9, .2)       # inside the ear, the fold at its edge
    s(h((.205, .110, -.040), (.170, .122, -.064), (.120, .110, -.090)), .030, .0045 * B['ch'], .8, .3)
    s([(.470, .070, 1.060), (.420, .086, .930), (.350, .100, .800)], .034, .005, .8, .3); s([(.255, .092, .970), (.225, .094, .880), (.215, .100, .790)], .024, .0055, .8, .3); s([(.165, .105, .900), (.170, .125, .790), (.150, .130, .660)], .034, -.008, .8, .25)
    s([(-.330, .118, .850), (-.365, .130, .740), (-.370, .115, .640)], .044, -.011, .8, .25); s([(-.400, .070, .560), (-.330, .080, .490), (-.240, .080, .450)], .034, -.007, .8, .3)
    s([(-.640, .080, .800), (-.620, .100, .680), (-.560, .105, .580)], .022, -.006, .85, .3); s([(-.590, HX + .018, .365), (-.640, HX + .014, .300)], .015, -.0070, .9, .2); s([(-.590, HX - .016, .365), (-.640, HX - .014, .300)], .015, -.0060, .9, .2)
    for f0, x0 in ((.262, FX), (-.572, HX)):
        for q in (-.0196, 0, .0196): s([(f0 + .004, x0 + q * l, .058), (f0 + .034, x0 + q * l, .048), (f0 + .056, x0 + q * l, .026), (f0 + .058, x0 + q * l, .006)], .0062, -.0075, .9, .15)
    if B['hair'] > .7:      # the coat falls in locks
        P = S.P; f, x, z = P.T; bodyy = smooth((z - .38) / .1) * (1 - smooth((f - .52) / .04) * smooth((z - 1.02) / .05)); n = perlin(np.stack([f * 7 + z * 5, x * 16, z * 8], 1)) + .6 * perlin(np.stack([f * 16 + z * 9, x * 34, z * 15], 1)); S.field(n * .010 * bodyy)
    S.write(); return S


def hard(S):
    P = S.P; r = np.random.default_rng(6); W = Clay(); K = Clay(); l = B['l']
    def rod(L, w, K, m=8, n=4):
        Q = catmull(L, n); R = []
        for i, q in enumerate(Q): d = Q[min(i + 1, len(Q) - 1)] - Q[max(i - 1, 0)]; d /= np.linalg.norm(d); u = np.cross(d, A(.01, 1, .02)); u /= np.linalg.norm(u); v = np.cross(d, u); g = w * (1 - .88 * (i / (len(Q) - 1)) ** 1.6); R.append([q + u * math.cos(a) * g * .75 + v * math.sin(a) * g for a in np.arange(m) / m * math.tau])
        K.rings(R)
    for f0, x0 in ((.262, FX), (-.572, HX)):      # claws are drawn in: only the tips
        for dx, df in ((-.029, -.007), (-.0102, .011), (.0102, .011), (.029, -.007)):
            for s in (1, -1): a = A(f0 + .040 + df, (x0 + dx * l * 1.05) * s, .026); rod([a, a + A(.009, 0, .000), a + A(.015, 0, -.006), a + A(.017, 0, -.011)], .0036, K)
    for s in (1, -1):
        for i in range(12): j = i % 4; a = A(*hw(.318 - j * .012, .048 + j * .003, -.040 - .010 * (i // 4))) * (1, s, 1); q = .19 + .09 * r.random(); up = .12 - .16 * (i // 4); rod([a, a + A(.05 * q, s * q * .55, (up + .12) * q), a + A(-.12 * q, s * q * 1.02, up * q)], .0010, W, 4, 4)
        for i in range(4): a = A(*hw(.232 + i * .007, .052 - i * .008, .052)) * (1, s, 1); rod([a, a + A(.05, s * .035, .07), a + A(.05, s * .075, .13)], .0008, W, 4, 3)
    obs = []
    for n, k in (('claw', K), ('whisker', W)): o = C.mesh_obj('cat_' + n, [(v[1], -v[0], v[2]) for v in np.concatenate(k.V)], k.F, None, True); b = bm.new(); b.from_mesh(o.data); bm.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); C.set_smooth(o); obs.append(o)
    eu, ex, ev = EYE; u, x, v = huv(P); M = np.nonzero((np.abs(u - eu) < .010) & (np.abs(v - ev) < .009) & (x > .03))[0]; surf = P[M].mean(0) if len(M) else A(*hw(eu, ex, ev)); c = surf - LOOK * ER * .60
    iris = {'tabby': (A(.36, .40, .10), A(.50, .34, .05)), 'black': (A(.62, .42, .03), A(.72, .36, .02)), 'tux': (A(.26, .42, .12), A(.42, .40, .08)), 'longhair': (A(.10, .30, .42), A(.16, .36, .46))}[NAME]
    for s in (1, -1):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=ER, segments=96, ring_count=64, location=(c[1] * s, -c[0], c[2])); o = bpy.context.object; o.name = 'cat_eye'; C.set_smooth(o); me = o.data; a = me.color_attributes.new('paint', 'FLOAT_COLOR', 'POINT'); q = np.array([tuple(p.co) for p in me.vertices]) / ER
        d = A(LOOK[1] * s, -LOOK[0], LOOK[2]); t = np.degrees(np.arccos(np.clip(q @ d, -1, 1))); side = np.cross(A(0, 0, 1), d); side /= np.linalg.norm(side); sx, sz = q @ side, q @ np.cross(d, side); slit = (sx / (.105 * np.clip(1 - (sz / .56) ** 2, 0, 1) ** .7 + 1e-4)) ** 2 < 1
        k = smooth((t - 18) / 30)[:, None]; g = 1 + .22 * np.sin(np.arctan2(sz, sx) * 34)[:, None]; col = np.where((t < 52)[:, None], (iris[1] * (1 - k) + iris[0] * k) * g, np.where((t < 58)[:, None], A(.012, .010, .008), A(.42, .38, .34))); col[slit & (t < 50)] = (.002, .002, .002); a.data.foreach_set('color', np.concatenate([col, np.ones((len(col), 1))], 1).ravel()); obs.append(o)
    return obs


WHITE = (.66, .63, .59)
def paint(S, coat=0):
    P, N = S.P, S.N; f, x, z = P.T; n = lambda k, o=3, q=0.: fbm(P * k + q, o); mix = lambda a, b, t: a + (np.asarray(b) - a) * np.clip(t, 0, 1)[:, None]; u, hx, v = huv(P); hd = smooth((f - .50) / .04) * smooth((z - 1.03) / .06); ax = np.abs(x); ah = np.abs(hx); wob = n(7) * .05; T = lambda c: np.tile(A(*c), (len(P), 1))
    belly = smooth((.58 - z + wob) / .08) * smooth((.10 - ax) / .05) * (f > -.52); leg = smooth((.42 - z + wob) / .10) * (f > -.72); toes = smooth((.085 - z + wob * .7) / .02); chest = smooth((f - .28 + wob) / .05) * smooth((.90 - z) / .10) * smooth((.080 - ax) / .03); tail = smooth((-.74 - f) / .05); chin = hd * smooth((-.050 - v + wob * .2) / .016) * smooth((u - .20) / .04); pads = hd * smooth((u - .285) / .014) * smooth((-.026 - v) / .012)
    if NAME == 'tabby':      # mackerel stripes down the flanks, rings on legs and tail, an M on the brow, lines from the eye
        c = T((.200, .130, .072)); c = mix(c, (.36, .26, .165), np.maximum(belly, chest * .5)); d = (.022, .015, .010); w = n(5, 3, 3.) * .5
        st = smooth((np.sin((f * 1.0 - (z - .8) ** 2 * .55 + w * .13) * 58 + w * 2) - .28) / .42) * smooth((z - .50) / .08) * (1 - hd) * (1 - tail) * (.55 + .45 * smooth((n(9) + .1) / .3)); sp = smooth((.028 - ax + wob * .15) / .012) * smooth((z - .90) / .03) * (1 - hd) * (1 - tail)
        rg = leg * smooth((np.sin(z * 62 + w * 3) - .30) / .4) * .85; s_ = np.interp(f, (-1.38, -1.23, -1.11, -1.01, -.93, -.85, -.76, -.68), (.86, .70, .58, .44, .30, .17, .06, 0)); tr = tail * np.maximum(smooth((np.sin(s_ * 48) - .15) / .4), smooth((-1.29 - f) / .03))
        hb = hd * np.maximum.reduce([smooth((np.sin(ah * 150 + .6) - .1) / .5) * smooth((v - .055) / .02) * smooth((u - .10) / .03), smooth(1 - np.abs(v - (.004 - (.23 - u) * .28)) / .009) * smooth((.225 - u) / .012) * smooth((u - .08) / .03), smooth(1 - np.abs(v - (-.040 - (.23 - u) * .30)) / .008) * smooth((.225 - u) / .012) * smooth((u - .09) / .03)])
        c = mix(c, d, np.maximum.reduce([st, sp, rg, tr, hb]) * .86); c = mix(c, WHITE, np.maximum(chin * .8, pads * .7)); ring = hd * smooth(1 - np.abs(np.hypot(u - EYE[0], (v - EYE[2]) * 1.1) - .044) / .010) * (ah > .02); c = mix(c, (.46, .35, .23), ring * .7)
    elif NAME == 'black': c = T((.0125, .0110, .0105)); c = mix(c, (.022, .015, .011), smooth((n(3) + .1) / .5) * .5)
    elif NAME == 'tux': c = T((.0135, .0125, .0125)); bl = hd * smooth((.012 + .050 * smooth((u - .235) / .08) - ah + wob * .12) / .007) * (v < .075) * (u > .19); c = mix(c, WHITE, np.maximum.reduce([bl, pads, chin, smooth((f - .22 + wob) / .03) * smooth((.98 - z) / .06) * smooth((.088 - ax + wob * .3) / .015) * (1 - hd), belly, smooth((.165 - z + wob * .8) / .012) * (f > 0), smooth((.215 - z + wob * .8) / .012) * (f < 0) * (f > -.72)]))
    else: c = T([(.56, .45, .32), (.17, .175, .185)][coat]); pt = np.maximum.reduce([hd * smooth((u - .215) / .05) * .9, hd * smooth((v - .080) / .02), leg * smooth((.22 - z) / .10) * .8, tail * .85]); c = mix(c, (.105, .066, .046), pt); c = mix(c, (.70, .64, .55), np.maximum(chest, belly) * .7)
    ns = hd * smooth(1.35 - np.sqrt(((u - .336) / .013) ** 2 + (np.maximum(0, ah - .003) / .0125) ** 2 + ((v + .030) / .0105) ** 2)); li = np.zeros(len(P))
    for s in (1, -1): li = np.maximum(li, hd * smooth(1 - S.dist([A(*hw(*q)) * (1, s, 1) for q in MOUTH])[0] / .0062))
    rim = hd * smooth(1 - np.abs(np.hypot(u - EYE[0], (v - EYE[2]) * 1.05) - .031) / .009) * (ah > .02); pad = smooth((.010 - z) / .006); bare = np.maximum.reduce([ns, li * .9, rim * .9, pad]); pink = {'tabby': (.30, .115, .085), 'tux': (.045, .028, .026), 'black': (.012, .010, .010), 'longhair': (.10, .055, .045)}[NAME]
    c = mix(c, (.014, .011, .010), np.maximum(li * .85, rim * .9)); c = mix(c, pink, np.maximum(ns, pad)); inner = hd * smooth((v - .064) / .016) * smooth((N[:, 0] - .30) / .2) * smooth((ah - .060) / .012); c = mix(c, (.34, .185, .145) if NAME != 'black' else (.060, .038, .034), inner * .85)
    c = c * (1 + .13 * n(11, 2, 5) + .12 * n(46, 2, 1))[:, None]; c = np.clip(c, .003, 1); me = S.ob.data; hl = np.clip((1 - bare) * (1 - inner * .7) * (.35 + .65 * (1 - hd) * (1 - leg * .7)) * B['hair'], 0, 1)
    for nm, q in (('paint', c), ('mask', np.stack([ns, bare, hl], 1))): a = me.color_attributes.get(nm) or me.color_attributes.new(nm, 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([q, np.ones((len(q), 1))], 1).ravel())


def others(obs):
    D_.others(obs)
    for o in obs:
        m = o.data.materials[0]; q = m.node_tree.nodes['Principled BSDF']
        if 'whisker' in o.name: q.inputs['Base Color'].default_value = (.75, .73, .70, 1)
        elif 'claw' in o.name: q.inputs['Base Color'].default_value = (.42, .32, .27, 1)


def rig():
    spine = [(-.70, 0, .80, .10), (-.60, 0, .79, .16), (-.46, 0, .77, .18), (-.28, 0, .72, .20), (-.08, 0, .69, .21), (.10, 0, .71, .21), (.25, 0, .76, .20), (.35, 0, .83, .17), (.43, 0, .93, .14), (.49, 0, 1.04, .13), (.53, 0, 1.13, .13), (.66, 0, 1.17, .14), (.80, 0, 1.13, .10)]; at = lambda v: float(np.interp(v, [p[0] for p in spine], range(len(spine))))
    hind = [(-.525, HX, .790, .11), (-.430, HX + .016, .560, .080), (-.460, HX + .012, .470, .056), (-.550, HX + .004, .360, .040), (-.640, HX, .258, .036), (-.636, HX, .160, .028), (-.612, HX, .070, .034), (-.560, HX, .02, .050)]
    fore = [(.270, FX, .680, .085), (.130, FX + .010, .520, .060), (.150, FX + .006, .430, .044), (.186, FX, .310, .034), (.208, FX, .190, .032), (.216, FX, .110, .030), (.238, FX, .050, .036), (.290, FX, .02, .045)]
    tail = [(-.66, 0, .89, .04), (-.76, 0, .83, .05), (-.93, 0, .58, .06), (-1.06, 0, .40, .06), (-1.225, 0, .36, .06), (-1.375, 0, .47, .05)]; sd = lambda L, s: [(f, x * s, z, r) for f, x, z, r in L]
    def hard_weigh(P):
        f, x, z = P.T; W = {}; foot = z < .06; s_ = np.where(x > 0, '_l', '_r')
        for s in ('_l', '_r'): W['foot' + s] = (foot & (f < 0) & (s_ == s)).astype(float); W['hand' + s] = (foot & (f > 0) & (s_ == s)).astype(float)
        W['head'] = (~foot).astype(float); return W
    def charts(P, N):
        f, x, z = P.T; L = (x > 0).astype(int); ax = np.abs(x); tl = f < -.73; c = np.where(f > -.18, 0, 2) + L; leg = (z < .46) & (ax > .02) & ~tl; c = np.where(leg, 4 + L + 2 * (ax > np.where(f > 0, FX, HX)) + 4 * (f > 0), c); c = np.where(tl, 24 + L, c); hd = (f > .515) & (z > 1.02); u, q, v = huv(P); ear = hd & (v > .088) & (np.abs(q) > .050); c = np.where((f > .36) & ~hd & ~leg, 14 + L, c); c = np.where(hd, 18 + L, c); return np.where(ear, 20 + L + 2 * (N[:, 0] > 0), c)
    return {'charts': charts, 'tris': 15000, 'head_from': .515, 'is_head': lambda P: (P[:, 0] > .515) & (P[:, 2] > 1.02), 'about': 'a cat: ' + NAME, 'hard_weigh': hard_weigh, 'hard_ratio': .7, 'dense': lambda P: .30 + .70 * smooth((P[:, 0] - .52) / .05) * (P[:, 2] > 1.02) + .45 * smooth((.09 - P[:, 2]) / .03),
        'bones': [('root', None, (0, 0, 0)), ('hips', 'root', (-.48, 0, .82)), ('spine', 'hips', (-.22, 0, .79)), ('chest', 'spine', (.06, 0, .79)), ('neck1', 'chest', (.31, 0, .86)), ('neck2', 'neck1', (.42, 0, 1.00)), ('head', 'neck2', (.520, 0, 1.140)), ('tail1', 'hips', (-.68, 0, .885)), ('tail2', 'tail1', (-.85, 0, .72)), ('tail3', 'tail2', (-1.01, 0, .45)), ('tail4', 'tail3', (-1.18, 0, .36))]
            + [q for s, t in ((1, '_l'), (-1, '_r')) for q in (('thigh' + t, 'hips', (-.530, HX * s, .790)), ('shin' + t, 'thigh' + t, (-.425, (HX + .014) * s, .530)), ('meta' + t, 'shin' + t, (-.640, HX * s, .260)), ('foot' + t, 'meta' + t, (-.612, HX * s, .062)), ('arm' + t, 'chest', (.275, FX * s, .680)), ('fore' + t, 'arm' + t, (.112, (FX + .010) * s, .500)), ('hand' + t, 'fore' + t, (.212, FX * s, .160)))],
        'chains': [(spine, [('hips', -99, 1), ('spine', at(-.24), 1.2), ('chest', at(.04), 1.2), ('neck1', at(.31), 1.), ('neck2', at(.42), 1.), ('head', at(.520), .7)]), (tail, [('hips', -99, 1), ('tail1', .3, .8), ('tail2', 1.5, 1.), ('tail3', 2.7, 1.), ('tail4', 3.7, 1.)])]
            + [c for s, t in ((1, '_l'), (-1, '_r')) for c in ((sd(hind, s), [('hips', -99, 1), ('thigh' + t, .30, .9), ('shin' + t, 1.35, .8), ('meta' + t, 4., .7), ('foot' + t, 6., .5)]), (sd(fore, s), [('chest', -99, 1), ('arm' + t, .25, .8), ('fore' + t, 1.2, .7), ('hand' + t, 4., .6)]))]}
POSES = {'rest': {}}
CAMS = {'side': ((-.20, 4.6, .80), (-.20, 0, .62), 50), 'front': ((3.0, 1.7, 1.05), (.05, 0, .66), 50), 'back': ((-2.9, 2.4, 1.2), (-.20, 0, .62), 48), 'head': ((1.75, .72, 1.30), (.64, 0, 1.18), 85)}
def main(a):
    C.reset(); C.PREVIEW_DIR = os.path.join(C.ROOT, 'scratch', 'office-look3', 'out', 'creatures'); t = time.time(); lap = lambda w: print(w, round(time.time() - t), flush=True); blend = os.path.join(C.PREVIEW_DIR, f'cat_{NAME}_sculpt.blend')
    if 'again' in a: bpy.ops.wm.open_mainfile(filepath=blend); obs = [o for o in bpy.data.objects if o.type == 'MESH']
    else: S = body(.0050 if 'quick' in a else .0034); lap('fused %d' % len(S.P)); settle(S); work(S); lap('worked'); obs = hard(S); C.set_smooth(S.ob); paint(S); S.ob.data.materials.clear(); S.ob.data.materials.append(D_.hide()); others(obs); obs.append(S.ob); lap('dressed'); bpy.ops.wm.save_as_mainfile(filepath=blend)
    if 'only' in a: return
    clay_view(obs, 'cat_' + NAME, {k: v for k, v in CAMS.items() if k in a}, 640, 16, 'all' if 'clay' in a else False); lap('seen')
RIG = rig()
if __name__ == '__main__': main(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['side'])
