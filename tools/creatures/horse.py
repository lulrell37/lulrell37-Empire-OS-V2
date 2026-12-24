"""The horse he rides in the Marches, and the ones before the chariots of fire (src/faithHost.js): a heavy riding horse, 1.62 m at the withers, from real proportions
(head two fifths of the height, body as long as it is tall, knee at three tenths, hock at a third).
    .tools/blender.sh -b -t 3 --python tools/creatures/horse.py -- quick clay side      the shape alone (out/creatures/horse_*.png)
    .tools/blender.sh -b -t 3 --python tools/creatures/bake.py -- horse                 the game's model
Terms as in sculpt.py; 1 = the height of the withers.
"""
import os, sys, math, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from sculpt import *
C.PREVIEW_DIR = os.path.join(C.ROOT, 'scratch', 'office-look3', 'out', 'creatures')
H = 1.62
# the head has its own level: u from the poll down the face, v up out of the forehead. It hangs at this slope from here
POLL, SLOPE = A(.800, 0, 1.338), math.radians(-47)
_cs, _sn = math.cos(SLOPE), math.sin(SLOPE)
hw = lambda u, x, v: (POLL[0] + u * _cs - v * _sn, x, POLL[2] + u * _sn + v * _cs)
def huv(P): d = P - POLL; return d[:, 0] * _cs + d[:, 2] * _sn, d[:, 1], -d[:, 0] * _sn + d[:, 2] * _cs


VOX = .0034
def body(voxel):
    global VOX; VOX = voxel
    K = Clay()
    # quarters, barrel, chest, then the neck rising out of the shoulders: (f, top, bottom, half width, widest at, squareness)
    K.trunk([(-.505, .800, .700, .030, .5, 2), (-.480, .880, .640, .075, .5, 2.1), (-.420, .945, .610, .122, .52, 2.2), (-.330, .985, .600, .155, .56, 2.2), (-.230, .993, .585, .168, .58, 2.2), (-.120, .965, .550, .166, .50, 2.2), (-.010, .938, .518, .172, .46, 2.2), (.090, .934, .505, .172, .45, 2.2),
             (.190, .962, .512, .158, .44, 2.2), (.270, .998, .530, .138, .44, 2.2), (.340, .996, .560, .128, .42, 2.2), (.410, 1.030, .600, .118, .38, 2.1), (.470, 1.082, .660, .101, .36, 2.1), (.530, 1.146, .765, .085, .40, 2.1), (.590, 1.212, .872, .073, .44, 2.1), (.650, 1.272, .972, .064, .46, 2.1), (.710, 1.318, 1.062, .058, .48, 2.1), (.765, 1.336, 1.140, .050, .5, 2.1), (.805, 1.338, 1.190, .040, .5, 2)])
    # the head, in its own level
    T = Clay(); T.trunk([(-.022, -.012, -.070, .030, .5, 2), (.010, .006, -.110, .046, .55, 2.1), (.055, .012, -.158, .058, .60, 2.2), (.100, .012, -.178, .066, .66, 2.3), (.145, .008, -.168, .068, .70, 2.4), (.190, .003, -.143, .056, .66, 2.4), (.235, -.002, -.118, .045, .60, 2.4), (.280, -.007, -.101, .039, .56, 2.4), (.320, -.012, -.094, .040, .52, 2.3), (.352, -.018, -.095, .042, .48, 2.3), (.378, -.030, -.092, .037, .48, 2.2), (.394, -.048, -.080, .022, .5, 2)], 48)
    V = np.concatenate(T.V); K.add([hw(*q) for q in V], T.F)
    K.egg(hw(.105, .050, -.110), (.070, .020, .058), (_cs, 0, _sn)); K.egg(hw(.372, .018, -.092), (.026, .018, .016), (_cs, 0, _sn))      # the round of the cheek; the lower lip
    # ears, pricked
    for s in (1, -1):
        R = []; b, t = A(.795, .036, 1.330), A(.822, .056, 1.442); d = (t - b) / np.linalg.norm(t - b); w = A(.35, 1, 0) - d * (A(.35, 1, 0) @ d); w /= np.linalg.norm(w); v = np.cross(d, w)
        for i in range(12):
            k = i / 11; c = b + (t - b) * k; r = .021 * math.sin(min(1, .24 + k * .80) * math.pi) ** .8 + .0022; R.append([(c + w * math.cos(a) * r + v * math.sin(a) * r * (.62 if math.sin(a) * 1 < 0 else .38)) * (1, s, 1) for a in np.arange(20) / 20 * math.tau])
        K.rings(R)
    # shoulder: blade, point, the thick of the upper arm; breast
    K.egg((.340, .096, .790), (.185, .044, .090), (.42, -.10, -1)); K.egg((.425, .090, .715), (.090, .046, .068), (.5, .1, -1)); K.egg((.330, .122, .655), (.130, .046, .078), (-.55, .05, -1)); K.egg((.462, .055, .705), (.085, .050, .072), (0, 0, 1)); K.egg((.360, .062, .590), (.115, .052, .058), (1, 0, .1))
    # quarters: the muscle over the hip, down behind to the gaskin, and the stifle in front
    K.egg((-.270, .098, .885), (.175, .074, .105), (1, 0, -.1)); K.egg((-.300, .120, .755), (.190, .062, .125), (-.12, .05, -1)); K.egg((-.395, .084, .735), (.165, .056, .072), (.22, .05, -1)); K.egg((-.205, .128, .660), (.120, .046, .070), (.45, .05, -1))
    # fore legs: forearm, knee, cannon with its tendon, fetlock, pastern
    K.limb([(.318, .104, .660, .046, .080), (.318, .108, .580, .045, .067), (.324, .106, .510, .038, .054), (.332, .103, .440, .031, .041), (.338, .101, .380, .027, .033), (.341, .100, .335, .0275, .0325), (.342, .100, .300, .0275, .0325), (.338, .100, .265, .0215, .0265), (.335, .100, .215, .0185, .0235), (.334, .100, .165, .0190, .0250), (.334, .100, .128, .0245, .0305), (.341, .100, .100, .0225, .0265), (.352, .100, .074, .0230, .0260), (.362, .100, .052, .0290, .0330), (.366, .100, .040, .0310, .0360)], seg=30)
    K.egg((.306, .108, .570), (.105, .034, .042), (.10, 0, -1)); K.egg((.357, .108, .520), (.095, .028, .030), (-.10, 0, -1)); K.egg((.316, .100, .300), (.020, .017, .014), (0, 0, 1)); K.egg((.311, .100, .122), (.018, .014, .013), (.3, 0, -1))
    # hind legs: gaskin, the point of the hock, cannon, fetlock
    K.limb([(-.250, .118, .720, .060, .110), (-.235, .122, .640, .056, .094), (-.270, .118, .560, .047, .076), (-.325, .113, .490, .037, .057), (-.380, .109, .430, .030, .044), (-.420, .106, .385, .028, .043), (-.440, .104, .345, .0295, .044), (-.438, .103, .305, .0265, .037), (-.430, .102, .255, .0205, .0285), (-.424, .102, .200, .0195, .0265), (-.420, .102, .160, .0205, .0275), (-.416, .102, .128, .0255, .0320), (-.406, .102, .100, .0230, .0275), (-.394, .102, .074, .0235, .0265), (-.384, .102, .052, .0290, .0325), (-.380, .102, .040, .0310, .0350)], seg=30)
    K.egg((-.285, .122, .565), (.120, .036, .046), (-.52, 0, -1)); K.egg((-.462, .104, .385), (.036, .014, .015), (-.35, 0, 1)); K.limb([(-.375, .106, .510, .012, .014), (-.425, .105, .450, .010, .012), (-.470, .104, .405, .011, .013)]); K.egg((-.441, .102, .122), (.018, .014, .013), (.3, 0, -1))
    K.limb([(-.455, 0, .925, .036, .030), (-.500, 0, .905, .030, .026), (-.530, 0, .860, .022, .020), (-.542, 0, .800, .012, .012)], sides=(1,))    # the dock of the tail
    return K.fuse(voxel, 6)


def settle(S):
    P = S.P; f, x, z = P.T; m = smooth((.80 - f) / .10) * smooth((z - .40) / .14); S.relax(m, int(150 * (.0034 / VOX) ** 2)); g = smooth((z - .15) / .05) * smooth((.52 - z) / .06); S.relax(g, int(16 * (.0034 / VOX) ** 2)); S.relax(np.full(len(P), .5) * (1 - m), 5); return S


def work(S):
    s = S.stroke; h = lambda *L: [hw(*q) for q in L]
    # ---- the head: bone close under thin skin
    s(h((.118, .060, -.004), (.140, .067, -.012), (.166, .062, -.022)), .026, .0065, .7, .3); s(h((.128, .066, -.036), (.146, .070, -.040), (.164, .066, -.043)), .021, -.0085, .7, .1)   # brow, and the socket under it
    s(h((.126, .069, -.049), (.146, .072, -.053), (.166, .067, -.055)), .013, .006, .9, .2)
    s(h((.150, .068, -.066), (.190, .060, -.066), (.235, .049, -.064), (.268, .042, -.061)), .013, .0085, 1, .3); s(h((.200, .054, -.092), (.255, .042, -.086), (.300, .040, -.076)), .024, -.006, .8, .3)   # the crest of the cheekbone
    s(h((.195, .044, -.020), (.245, .036, -.022), (.300, .033, -.028)), .022, -.006, .8, .3); s(h((.060, .056, -.030), (.085, .063, -.026), (.105, .064, -.026)), .022, -.0055, .8, .45)                    # beside the nose; the hollow over the eye
    s(h((.060, .056, -.070), (.050, .058, -.110), (.075, .056, -.160), (.120, .058, -.172), (.165, .052, -.155)), .014, .006, 1, .2)                                             # the edge of the jaw
    s(h((.342, .036, -.026), (.357, .042, -.036), (.368, .041, -.050), (.362, .040, -.060)), .0125, -.019, .8, .1); s(h((.332, .034, -.024), (.347, .043, -.024), (.374, .044, -.036), (.380, .040, -.054), (.366, .041, -.066)), .010, .0065, 1, .15)   # nostril and its rim
    s(h((.392, .012, -.072), (.378, .031, -.073), (.350, .040, -.074), (.318, .041, -.074)), .0070, -.0085, 1, .15); s(h((.385, .022, -.066), (.350, .039, -.066)), .012, .0035, .9, .2)   # the mouth
    for i in range(3): s(h((.150 + i * .010, .066, -.072 - i * .004), (.170 + i * .008, .058, -.115)), .007, .0022, 1, .35)                                                     # veins on the cheek
    s([(.808, .049, 1.352), (.815, .055, 1.392), (.820, .057, 1.425)], .013, -.012, .8, .2, way=(-.95, -.15, 0))                                                               # the cup of the ear
    # ---- neck: the crest, the groove the great vein runs in, the root at the shoulder
    s([(.760, .040, 1.165), (.690, .054, 1.080), (.610, .066, .975), (.530, .080, .870), (.470, .090, .780)], .024, -.011, .85, .25); s([(.760, .036, 1.150), (.660, .040, 1.015), (.560, .050, .845)], .022, .006, .9, .3)
    s([(.740, .030, 1.310), (.640, .036, 1.222), (.520, .044, 1.090), (.400, .060, 1.000)], .030, .006, .8, .3); s([(.730, .050, 1.235), (.620, .064, 1.115), (.500, .092, .975), (.420, .112, .880)], .035, .007, .8, .3)
    # ---- shoulder and barrel
    s([(.300, .098, .985), (.350, .124, .880), (.415, .134, .775), (.462, .126, .705)], .032, .009, .8, .25); s([(.265, .110, .960), (.300, .140, .850), (.350, .150, .745)], .036, -.008, .8, .25)      # blade's spine, hollow behind
    s([(.225, .150, .800), (.265, .158, .690), (.300, .146, .610)], .040, -.013, .8, .25); s([(.440, .125, .660), (.390, .135, .625), (.330, .136, .600)], .022, -.007, .9, .3); s([(.545, .0, .760), (.530, 0, .690), (.490, 0, .610)], .022, -.013, .9, .2, False)   # triceps' back edge; the breast's middle
    for i in range(9): f = .180 - i * .036; s([(f + .012, .155, .800), (f, .174, .710), (f - .015, .166, .610)], .014, .0022, 1, .4)
    s([(-.140, .150, .860), (-.165, .163, .760), (-.170, .150, .650), (-.140, .110, .575)], .050, -.013, .8, .25); s([(-.120, .120, .945), (-.150, .142, .905), (-.175, .150, .870)], .045, .007, .6, .45)   # flank; point of the hip
    # ---- quarters
    s([(-.455, .098, .860), (-.430, .128, .760), (-.400, .132, .660), (-.360, .126, .570)], .026, -.009, .85, .3); s([(-.330, .150, .860), (-.300, .166, .740), (-.260, .160, .640)], .040, .006, .8, .3); s([(-.170, .140, .660), (-.190, .156, .625), (-.225, .152, .600)], .028, .008, .8, .2)
    s([(-.300, .0, .990), (-.400, 0, .958)], .030, -.007, .8, .2, False)
    # ---- the legs: tendons behind, bone in front, knees and hocks squared
    s([(.314, .121, .290), (.314, .117, .220), (.314, .118, .150)], .010, -.0055, 1, .2); s([(.314, .079, .290), (.314, .083, .220), (.314, .082, .150)], .010, -.0055, 1, .2)
    s([(-.452, .122, .290), (-.445, .119, .220), (-.440, .120, .150)], .010, -.0055, 1, .2); s([(-.452, .083, .290), (-.445, .084, .220), (-.440, .083, .150)], .010, -.0055, 1, .2)
    s([(.330, .126, .352), (.352, .127, .336)], .014, .0045, .9, .1); s([(.368, .100, .345), (.371, .100, .305)], .018, .0040, .8, .2, False if False else True); s([(.330, .126, .470), (.335, .128, .420), (.338, .126, .375)], .012, -.0035, 1, .3)
    s([(-.420, .132, .400), (-.425, .131, .350)], .018, .0050, .8, .2); s([(-.440, .120, .470), (-.452, .116, .425)], .016, -.0100, .8, .2); s([(-.440, .092, .470), (-.452, .092, .425)], .016, -.0080, .8, .2)
    S.write(); q = S.P; f, x, z = q.T; S.field(.0010 * fbm(q * 9, 3) * smooth((z - .4) / .2)); return S


# ---- hair, horn, eyes
def hard(S):
    from mathutils import Vector; import bmesh as bm; r = np.random.default_rng(4); P = S.P; out = {'hair': Clay(), 'hoof': Clay()}
    def lock(L, w, t, seg=6, n=5, tip=.12):
        """one lock: a flat, tapering strand through the points"""
        Q = catmull(L, n); R = []
        for i, q in enumerate(Q):
            k = i / (len(Q) - 1); d = Q[min(i + 1, len(Q) - 1)] - Q[max(i - 1, 0)]; d /= np.linalg.norm(d) + 1e-9; u = np.cross(d, A(0, 1, 0)); u = u / (np.linalg.norm(u) + 1e-9); v = np.cross(d, u); g = w * (1 - (1 - tip) * k ** 1.7) * (.75 + .25 * math.sin(min(1, k * 4) * math.pi / 2)); R.append([q + u * math.cos(a) * g + v * math.sin(a) * t for a in np.arange(seg) / seg * math.tau])
        out['hair'].rings(R)
    crest = catmull([(.355, 0, 1.000), (.430, 0, 1.050), (.520, 0, 1.134), (.610, 0, 1.232), (.700, 0, 1.311), (.775, 0, 1.340)], 8)
    def side(f, z):
        M = np.nonzero((np.abs(P[:, 0] - f) < .016) & (np.abs(P[:, 2] - z) < .016) & (P[:, 1] > 0))[0]; return float(P[M, 1].max()) if len(M) else .03
    # the mane falls to his right, over itself in layers, a few strands to the left
    for lay in range(3):
        for i in range(44):
            k = (i + r.random() * .9) / 44; p = crest[min(len(crest) - 1, int(k * len(crest)))]; Ln = (.17 + .09 * math.sin(k * 2.6)) * (.75 + .5 * r.random()) * (1 - .12 * lay); sd = -1 if (i + lay) % 2 else 1; back = -.10 - .10 * r.random(); L = [p + A(0, 0, -.012)]
            for t in (.18, .42, .70, 1.0): q = p + A(back * t * Ln * 3 * .5 + .012 * math.sin(t * 7 + i), 0, -Ln * t + .010 * (t < .3)); x = side(q[0], q[2]) + .006 + .005 * lay + .010 * t * t + .006 * math.sin(t * 9 + i * 1.7); L.append(A(q[0], sd * x * min(1, .45 + t * 2.2), q[2] + (.012 if t < .3 else 0)))
            lock(L, .0165 + .008 * r.random(), .0032, 6, 5, .06)
    for i in range(15):   # the forelock, down between the eyes
        x = (r.random() - .5) * .036; ln = .10 + .07 * r.random(); lock([hw(-.030, x * .4, -.004), hw(-.012, x * .5, .012), hw(.020, x, .024), hw(.02 + ln * .5, x * 1.6, .021), hw(.02 + ln, x * 2.2 + .004 * math.sin(i), .014)], .0105, .0028)
    for i in range(74):   # the tail
        a = r.random() * math.tau; q = r.random() ** .6; b = A(-.505 - .030 * q, .022 * math.cos(a) * q, .905 - .055 * r.random()); ln = .50 + .22 * r.random(); w = .055 * q; c, d = math.cos(a), math.sin(a)
        lock([b, b + A(-.050, w * .5 * c, -.035), b + A(-.082 + .4 * w * d, w * c * .9, -.16), b + A(-.080 + .9 * w * d, w * c * 1.15, -ln * .62), b + A(-.060 + .8 * w * d, w * c * .85 + .008 * math.sin(i), -ln)], .0145 + .007 * r.random(), .0040, 6, 6, .05)
    for f0, x0 in ((.366, .100), (-.380, .102)):   # a little feather behind each fetlock; the hoof
        for s in (1, -1):
            R = []
            for z, rf, rb, w, fo in ((.052, .034, .034, .0325, 0), (.046, .0375, .036, .0355, .001), (.022, .0475, .038, .0405, .005), (.004, .0545, .0385, .0440, .009), (0, .0535, .0375, .0430, .009)): R.append([(f0 + fo + math.cos(a) * (rf if math.cos(a) > 0 else rb), s * x0 + math.sin(a) * w, z) for a in np.arange(32) / 32 * math.tau])
            out['hoof'].rings(R)
    obs = []
    for k in ('hair', 'hoof'): K = out[k]; o = C.mesh_obj('horse_' + k, [(v[1], -v[0], v[2]) for v in np.concatenate(K.V)], K.F, None, True); b = bm.new(); b.from_mesh(o.data); bm.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); C.set_smooth(o); obs.append(o)
    u, x, v = huv(P); M = np.nonzero((np.abs(u - .146) < .012) & (np.abs(v + .040) < .009) & (x > .03))[0]; ex = float(np.median(x[M])); c0 = hw(.146, ex - .0096, -.040)
    for s in (1, -1): bpy.ops.mesh.primitive_uv_sphere_add(radius=.0150, segments=40, ring_count=22, location=(c0[1] * s, -c0[0], c0[2]), rotation=(0, math.radians(82 * s), math.radians(-18 * s))); o = bpy.context.object; o.name = 'horse_eye'; C.set_smooth(o); obs.append(o)
    return obs


def paint(S):
    P, N = S.P, S.N; f, x, z = P.T; n = lambda k, o=3, q=0.: fbm(P * k + q, o); mix = lambda a, b, t: a + (np.asarray(b) - a) * np.clip(t, 0, 1)[:, None]; u, hx, v = huv(P); hd = smooth((f - .755) / .05) * (z > 1.0)
    c = np.tile(A(.088, .036, .015), (len(P), 1)); c = mix(c, (.150, .064, .026), smooth((n(4) + .1) / .7) * .7); c = mix(c, (.040, .017, .009), smooth((z - .90) / .12) * (1 - hd) * .75)     # a dark bay: near black along the back
    dap = smooth((perlin(P * 15 + .4) - .05) / .5) * smooth((f + .5) / .15) * smooth((.35 - f) / .2) * smooth((z - .58) / .1) * smooth((.93 - z) / .08); c = mix(c, (.185, .082, .034), dap * .55)                                                            # dapples
    leg = smooth((.47 - z) / .12); c = mix(c, (.010, .008, .007), leg * .96); muz = hd * smooth((u - .285) / .07); c = mix(c, (.022, .015, .013), muz * .9); c = mix(c, (.034, .014, .008), hd * smooth(1 - np.hypot(u - .146, v + .040) / .040) * .8)
    c = mix(c, (.018, .010, .008), smooth((z - 1.36) / .04) * .8); star = hd * smooth(1 - np.hypot((u - .112) * .8, hx) / .017) * (N @ A(-_sn, 0, _cs) > .5); c = mix(c, (.72, .69, .64), star)
    pink = hd * smooth(1 - np.hypot(u - .362, v + .046) / .013) * .7; c = mix(c, (.030, .010, .010), pink); c *= (1 + .16 * n(6, 2, 9))[:, None]; c = np.clip(c, .003, 1); me = S.ob.data
    for nm, q in (('paint', c), ('mask', np.stack([hd, leg, muz], 1))): a = me.color_attributes.new(nm, 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([q, np.ones((len(q), 1))], 1).ravel())


def hide():
    """a short summer coat: hair lying down and back, a sheen where it lies flat"""
    m = bpy.data.materials.new('horse_hide'); m.use_nodes = True; T = m.node_tree; N, K = T.nodes, T.links; B = N['Principled BSDF']; co = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (420, 90, 120); K.new(co.outputs['Object'], mp.inputs[0]); t = N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 1; t.inputs['Detail'].default_value = 4; K.new(mp.outputs[0], t.inputs['Vector'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Distance'].default_value = .0005; bp.inputs['Strength'].default_value = .7; K.new(t.outputs['Fac'], bp.inputs['Height']); K.new(bp.outputs[0], B.inputs['Normal']); p = N.new('ShaderNodeVertexColor'); p.layer_name = 'paint'; r = N.new('ShaderNodeMapRange'); K.new(t.outputs['Fac'], r.inputs[0]); r.inputs[1].default_value = .3; r.inputs[2].default_value = .7; r.inputs[3].default_value = .72; r.inputs[4].default_value = 1.30
    g = N.new('ShaderNodeNewGeometry'); cav = N.new('ShaderNodeMapRange'); K.new(g.outputs['Pointiness'], cav.inputs[0]); cav.inputs[1].default_value = .45; cav.inputs[2].default_value = .55; cav.inputs[3].default_value = .62; cav.inputs[4].default_value = 1.25; k = N.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; K.new(r.outputs[0], k.inputs[0]); K.new(cav.outputs[0], k.inputs[1])
    v = N.new('ShaderNodeVectorMath'); v.operation = 'SCALE'; K.new(p.outputs[0], v.inputs[0]); K.new(k.outputs[0], v.inputs['Scale']); K.new(v.outputs[0], B.inputs['Base Color']); B.inputs['Roughness'].default_value = .46; B.inputs['Specular IOR Level'].default_value = .45; return m


def others(obs):
    def mat(n, a, b, rough, sc):
        m = bpy.data.materials.new(n); m.use_nodes = True; T = m.node_tree; B = T.nodes['Principled BSDF']; co = T.nodes.new('ShaderNodeTexCoord'); mp = T.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = sc; T.links.new(co.outputs['Object'], mp.inputs[0]); x = T.nodes.new('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = 1; x.inputs['Detail'].default_value = 5; T.links.new(mp.outputs[0], x.inputs['Vector'])
        r = T.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .34; r.color_ramp.elements[1].position = .70; r.color_ramp.elements[0].color = (*a, 1); r.color_ramp.elements[1].color = (*b, 1); T.links.new(x.outputs['Fac'], r.inputs[0]); T.links.new(r.outputs[0], B.inputs['Base Color']); B.inputs['Roughness'].default_value = rough; return m
    hair, hoof = mat('horse_hair', (.004, .003, .003), (.030, .022, .018), .58, (260, 120, 26)), mat('horse_hoof', (.012, .010, .008), (.060, .046, .034), .36, (60, 60, 190)); ey = bpy.data.materials.new('horse_eye'); ey.use_nodes = True; B = ey.node_tree.nodes['Principled BSDF']; B.inputs['Base Color'].default_value = (.010, .005, .003, 1); B.inputs['Roughness'].default_value = .06; B.inputs['Coat Weight'].default_value = 1
    for o in obs: o.data.materials.clear(); o.data.materials.append(hair if 'hair' in o.name else hoof if 'hoof' in o.name else ey)


# ---- the skeleton (tools/creatures/bake.py)
_spine = [(-.50, 0, .78, .10), (-.42, 0, .78, .16), (-.28, 0, .79, .20), (-.12, 0, .76, .21), (.05, 0, .73, .215), (.20, 0, .74, .22), (.33, 0, .78, .21), (.44, 0, .84, .18), (.54, 0, .955, .15), (.63, 0, 1.08, .125), (.72, 0, 1.19, .110), (.80, 0, 1.255, .095), (.90, 0, 1.17, .085), (1.02, 0, 1.03, .06)]
_at = lambda v: float(np.interp(v, [p[0] for p in _spine], range(len(_spine))))
_hind = [(-.27, .100, .800, .12), (-.225, .122, .640, .085), (-.285, .117, .545, .066), (-.360, .110, .450, .044), (-.436, .104, .355, .040), (-.428, .102, .240, .028), (-.418, .102, .135, .030), (-.396, .102, .078, .028), (-.375, .102, .02, .045)]
_fore = [(.335, .098, .690, .085), (.318, .108, .580, .062), (.328, .104, .470, .042), (.340, .100, .330, .034), (.336, .100, .220, .026), (.334, .100, .130, .030), (.350, .100, .078, .028), (.370, .100, .02, .045)]
_tail = [(-.455, 0, .925, .030), (-.505, 0, .900, .030), (-.545, 0, .830, .03), (-.590, 0, .66, .05), (-.585, 0, .48, .06), (-.565, 0, .25, .06)]
_sd = lambda L, s: [(f, x * s, z, r) for f, x, z, r in L]
def _hard_weigh(P):
    """hair goes with what it grows from, bending down its length: {bone: weights}"""
    f, x, z = P.T; W = {}; n = len(P); sd = np.where(x > 0, '_l', '_r'); add = lambda k, w: W.__setitem__(k, W.get(k, 0) + w); foot = z < .10; tail = (f < -.47) & ~foot; u, hx, v = huv(P); hair = ~foot & ~tail
    for s in ('_l', '_r'): add('foot' + s, (foot & (f < 0) & (sd == s)).astype(float)); add('hand' + s, (foot & (f > 0) & (sd == s)).astype(float))
    k = np.interp(z, [.20, .40, .58, .76, .88], [4, 3.4, 2.4, 1.3, 1]); 
    for i in (1, 2, 3, 4): add('tail%d' % i, tail * np.clip(1 - np.abs(k - i), 0, 1))
    # a strand of the mane follows the place on the crest above it
    g = f + .10 * np.clip((np.interp(f, [.35, .52, .70, .78], [1.0, 1.134, 1.311, 1.34]) - z) / .25, 0, 1); q = np.interp(g, [.40, .52, .66, .77], [0, 1, 2, 3]); fl = (u > -.02) & (v > -.004) & (f > .775); q = np.where(fl, 3, q)
    for i, b in enumerate(('chest', 'neck1', 'neck2', 'head')): add(b, hair * np.clip(1 - np.abs(q - i), 0, 1))
    return W
def _charts(P, N):
    f, x, z = P.T; L = (x > 0).astype(int); ax = np.abs(x); c = np.where(f > -.12, 0, 2) + L; leg = (z < .53) & (ax > .02); c = np.where(leg, 4 + L + 2 * (ax > np.interp(z, (0, .3, .55), (.100, .102, .112))) + 4 * (f > 0), c); hd = (f > .775) & (z > .95); c = np.where((f > .42) & (z > .72) & ~hd, 14 + L, c); return np.where(hd, 20 + L, c)
RIG = {'charts': _charts, 'tris': 17000, 'head_from': .775, 'about': 'the horse of the Marches: a dark bay, heavy enough for a man in plate', 'hard_weigh': _hard_weigh, 'hard_ratio': .62,
    'dense': lambda P: .34 + .66 * smooth((P[:, 0] - .77) / .06) * (P[:, 2] > 1) + .34 * smooth((.42 - P[:, 2]) / .1),
    'bones': [('root', None, (0, 0, 0)), ('hips', 'root', (-.24, 0, .84)), ('spine', 'hips', (-.04, 0, .80)), ('chest', 'spine', (.20, 0, .80)), ('neck1', 'chest', (.43, 0, .86)), ('neck2', 'neck1', (.60, 0, 1.06)), ('head', 'neck2', (.785, 0, 1.275)), ('tail1', 'hips', (-.47, 0, .915)), ('tail2', 'tail1', (-.555, 0, .79)), ('tail3', 'tail2', (-.59, 0, .60)), ('tail4', 'tail3', (-.58, 0, .42))]
        + [q for s, t in ((1, '_l'), (-1, '_r')) for q in (('thigh' + t, 'hips', (-.285, .100 * s, .800)), ('shin' + t, 'thigh' + t, (-.200, .122 * s, .610)), ('meta' + t, 'shin' + t, (-.440, .104 * s, .362)), ('foot' + t, 'meta' + t, (-.417, .102 * s, .128)), ('arm' + t, 'chest', (.312, .100 * s, .625)), ('fore' + t, 'arm' + t, (.345, .100 * s, .318)), ('hand' + t, 'fore' + t, (.334, .100 * s, .128)))],
    'chains': [(_spine, [('hips', -99, 1), ('spine', _at(-.10), 1.2), ('chest', _at(.14), 1.2), ('neck1', _at(.43), 1.1), ('neck2', _at(.60), 1.1), ('head', _at(.775), .9)]), (_tail, [('hips', -99, 1), ('tail1', .3, .8), ('tail2', 2., 1.), ('tail3', 3., 1.), ('tail4', 4., 1.)])]
        + [c for s, t in ((1, '_l'), (-1, '_r')) for c in ((_sd(_hind, s), [('hips', -99, 1), ('thigh' + t, .35, .9), ('shin' + t, 1.35, .8), ('meta' + t, 4., .7), ('foot' + t, 6.1, .6)]), (_sd(_fore, s), [('chest', -99, 1), ('arm' + t, .7, .9), ('fore' + t, 3.05, .7), ('hand' + t, 5.1, .6)]))]}
POSES = {'rest': {}}
CAMS = {'side': ((.12, 4.4, .80), (.14, 0, .68), 55), 'front': ((3.0, 1.9, 1.05), (.15, 0, .72), 52), 'back': ((-2.8, 2.2, 1.1), (0, 0, .70), 52), 'head': ((1.75, 1.35, 1.30), (.88, 0, 1.17), 80), 'leg': ((1.6, 2.0, .45), (.0, .0, .38), 55)}
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['clay']; C.reset(); t = time.time(); lap = lambda w: print(w, round(time.time() - t), flush=True); blend = os.path.join(C.PREVIEW_DIR, 'horse_sculpt.blend')
    if 'again' in a: bpy.ops.wm.open_mainfile(filepath=blend); obs = [o for o in bpy.data.objects if o.type == 'MESH']
    else:
        S = body(.0034 if 'quick' in a else .0024); lap('fused %d' % len(S.P)); settle(S); work(S); lap('worked'); obs = hard(S); C.set_smooth(S.ob); paint(S); S.ob.data.materials.clear(); S.ob.data.materials.append(hide()); others(obs); obs.append(S.ob); lap('dressed'); bpy.ops.wm.save_as_mainfile(filepath=blend)
    if 'only' in a: sys.exit()
    clay_view(obs, 'horse', {k: v for k, v in CAMS.items() if not [q for q in a if q in CAMS] or k in a}, 640, 16, 'all' if 'clay' in a else False); lap('seen')
