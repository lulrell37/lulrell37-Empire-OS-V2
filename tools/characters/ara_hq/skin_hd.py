# Real skin for the Create-A-Sim bases (owner, 2026-12-26: "go all out with the realism"): CHAR=base_m blender.sh -b --python ara_hq/skin_hd.py -- <src> <dst>
# Every region of a face has its own skin: big open pores on the nose and inner cheeks, fine ones on the forehead, none on the lids, vertical creases on the lips;
# blood close under the nose, cheeks, ears and knuckles; darker round the eyes; oil on the T-zone; a beard's shadow on a man. The regions are painted
# from the person's own landmarks into point colours, the relief and colour are nodes in metres on the unposed body, so they can be baked to any size.
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
import numpy as np
SRC, DST = (ARGV + ["s1_body_rest", "s2_skin"])[:2] if len(ARGV) >= 2 else ("s1_body_rest", "s2_skin")
load(SRC); body = obj("body"); me = body.data; S = SPEC.get("skin", {}); MALE = SPEC["macro"]["gender"] > .5
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
hid = [m for m in body.modifiers if m.type != 'ARMATURE' and m.show_viewport]
for m in hid: m.show_viewport = False
bpy.context.view_layer.update()
def pts(o):
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; X = np.empty(len(e.vertices) * 3); e.vertices.foreach_get("co", X); return X.reshape(-1, 3) @ np.array(o.matrix_world.to_3x3()).T + np.array(o.matrix_world.translation)
X = pts(body); assert len(X) == len(me.vertices); n = len(X)
for m in hid: m.show_viewport = True
def group(name):
    g = body.vertex_groups.get(name); w = np.zeros(n)
    if g:
        for v in me.vertices:
            for q in v.groups:
                if q.group == g.index: w[v.index] = q.weight
    return w
isb = group("body") > .5; EY = pts(next(o for o in bpy.data.objects if o.name.startswith("eyes")))
eye = {s: EY[EY[:, 0] * s > 0].mean(0) for s in (1, -1)}; er = np.ptp(EY[EY[:, 0] > 0][:, 0]) / 2; ez = (eye[1][2] + eye[-1][2]) / 2
B = X[isb]; mid = B[(np.abs(B[:, 0]) < .006) & (B[:, 2] < ez) & (B[:, 2] > ez - .07)]; nose = mid[mid[:, 1].argmin()]
lips = group("lips"); lc = X[(lips > .5)].mean(0) if (lips > .5).any() else nose + [0, .015, -.035]; lw = np.abs(X[lips > .5][:, 0]).max() if (lips > .5).any() else .026
cm = B[(np.abs(B[:, 0]) < .01) & (B[:, 2] < lc[2] - .015) & (B[:, 2] > lc[2] - .06)]; chin = cm[cm[:, 1].argmin()]; top = B[:, 2].max()
print("PIECE landmarks eye", ez.round(4), "nose", nose.round(4), "lips", lc.round(4), "chin", chin.round(4), "top", top.round(4))
x, y, z = X.T; ax = np.abs(x); ball = lambda c, r, k=(1, 1, 1): 1 - sm(.35, 1, np.sqrt((((X - np.array(c)) / (np.array(r) if np.ndim(r) else r)) ** 2 * np.array(k)).sum(1)))
two = lambda f: np.maximum(f(1), f(-1)); face = sm(chin[2] - .05, chin[2] - .015, z) * (1 - sm(.0, .045, y - (eye[1][1] + .03)))
nosem = ball(nose + [0, .012, .004], (.024, .034, .024)); bridge = ball(nose + [0, .012, .028], (.013, .02, .032))
cheek = two(lambda s: ball([s * .038, nose[1] + .03, nose[2] + .004], (.028, .035, .028))); fore = ball([0, eye[1][1] - .012, ez + .062], (.062, .05, .034))
lid = two(lambda s: ball([eye[s][0], eye[s][1] - er, ez], (er * 1.65, er * 1.8, er * 1.25))); under = two(lambda s: ball([eye[s][0] - s * .003, eye[s][1] - er, ez - .0145], (.021, .024, .0085)))
ear = np.zeros(n)                       # the ears are their own slot on the body, so nothing of the scalp beside them is caught
for p_ in me.polygons:
    if "ear" in (me.materials[p_.material_index].name if me.materials[p_.material_index] else ""): ear[list(p_.vertices)] = 1
print("PIECE ear points", int(ear.sum()))
beard = np.clip(two(lambda s: ball([s * .05, chin[1] + .062, chin[2] + .026], (.036, .07, .042))) + ball(chin + [0, .012, -.002], (.04, .04, .028)) * 1.1 + ball(lc + [0, .0, .0135], (.031, .02, .0085)) * 1.1 + ball(chin + [0, .045, -.026], (.055, .055, .022)) * .7, 0, 1) * (1 - lips) * (1 - sm(.0, .02, z - (nose[2] - .003)))
smile = two(lambda s: 1 - sm(.25, 1, np.abs((ax - (.017 + (nose[2] + .008 - z) * .44)) / .0045))) * (x * 0 + sm(lc[2] - .012, lc[2] + .006, z) * (1 - sm(nose[2] + .004, nose[2] + .014, z))) * face
hands = np.clip(sum(group(g) for g in [v.name for v in body.vertex_groups] if any(k in g.lower() for k in ("hand", "finger", "metacarpal", "wrist"))) if True else 0, 0, 1) if False else 0 * x
def attr(name, *c):
    a = me.color_attributes.get(name) or me.color_attributes.new(name, 'FLOAT_COLOR', 'POINT'); d = np.ones((n, 4)); d[:, :len(c)] = np.clip(np.stack(c, 1), 0, 1); a.data.foreach_set("color", d.ravel().astype(np.float32))
attr("reg_a", np.clip(nosem + bridge * .4, 0, 1), cheek, fore); attr("reg_b", lid, under, lips); attr("reg_c", ear, beard if MALE else beard * 0, smile); attr("reg_d", face, ball(chin + [0, .012, 0], (.026, .03, .02)), np.clip(nosem * 1.2 + bridge + fore * .8, 0, 1))
from mathutils.kdtree import KDTree
kd = KDTree(len(EY)); [kd.insert(V(q), i) for i, q in enumerate(EY)]; kd.balance(); near = np.array([kd.find(V(q))[2] if abs(q[2] - ez) < .03 and q[1] < eye[1][1] + .02 else 1. for q in X])
attr("reg_e", 1 - sm(.0011, .0032, near), two(lambda s: ball([s * lw, lc[1] + .008, lc[2]], (.0045, .012, .0045))), two(lambda s: ball([eye[s][0] - s * .0132, eye[s][1] - er * .55, ez - .0022], (.0036, .012, .0027))))      # the bare edge of the lids; the corners of the mouth
r = me.attributes.get("rest") or me.attributes.new("rest", 'FLOAT_VECTOR', 'POINT'); r.data.foreach_set("vector", X.astype(np.float32).ravel())
body["face_marks"] = json.dumps({k: float(v) for k, v in dict(ez=ez, ey=eye[1][1], ex=eye[1][0], er=er, lipz=lc[2], chinz=chin[2], chiny=chin[1]).items()})
# smooth at any distance: the body's own points are 8 mm apart, a cheek's outline showed its corners
if not any(m_.type == 'SUBSURF' for m_ in body.modifiers): body.modifiers.new("smooth", 'SUBSURF')
for m_ in body.modifiers:
    if m_.type == 'SUBSURF': m_.levels = m_.render_levels = 2
# ---- the skin itself
tex = next(nd.image for mt in me.materials for g in mt.node_tree.nodes if g.type == 'GROUP' for nd in list(g.node_tree.nodes) + list(mt.node_tree.nodes) if nd.type == 'TEX_IMAGE' and nd.image and 'diffuse' in nd.image.name.lower())
print("PIECE skin picture", tex.name, tuple(tex.size))
px = np.array(tex.pixels[:], np.float32).reshape(tex.size[1], tex.size[0], 4); uvl = me.uv_layers[0]; fv = set(np.where((np.abs(x) < .03) & (z > ez + .03) & (z < ez + .055) & (y < eye[1][1] + .02))[0].tolist())
sam = np.array([px[int(uvl.data[l.index].uv[1] * (tex.size[1] - 1)), int(uvl.data[l.index].uv[0] * (tex.size[0] - 1)), :3] for l in me.loops if l.vertex_index in fv]).mean(0) ** 2.2; CHROMA = (sam / (sam @ np.array([.2126, .7152, .0722]))).tolist(); print("PIECE forehead warmth", np.round(CHROMA, 2), len(fv))
def build(kind):
    mt = bpy.data.materials.new("skin_hd" + kind); mt.use_nodes = True; N = mt.node_tree.nodes; L = mt.node_tree.links; P = N["Principled BSDF"]
    def nd(t, **k):
        o = N.new(t)
        for a, b in k.items(): setattr(o, a, b)
        return o
    def m(op, a, b=0., c=None):
        o = nd("ShaderNodeMath", operation=op)
        for i, v in enumerate((a, b) if c is None else (a, b, c)):
            if isinstance(v, (int, float)): o.inputs[i].default_value = v
            else: L.new(v, o.inputs[i])
        return o.outputs[0]
    def at(name):
        s = nd("ShaderNodeSeparateColor"); L.new(nd("ShaderNodeAttribute", attribute_name=name).outputs["Color"], s.inputs[0]); return s.outputs
    A, Bq, C, D = at("reg_a"), at("reg_b"), at("reg_c"), at("reg_d"); Er = at("reg_e"); pos = nd("ShaderNodeAttribute", attribute_name="rest").outputs["Vector"]
    def noise(sc, det=3., rough=.55, v=None): o = nd("ShaderNodeTexNoise"); L.new(v or pos, o.inputs["Vector"]); o.inputs["Scale"].default_value = sc; o.inputs["Detail"].default_value = det; o.inputs["Roughness"].default_value = rough; return o.outputs["Fac"]
    def bend(k, sc):   # the point moved a little by noise: no pattern in rows
        q = nd("ShaderNodeTexNoise"); L.new(pos, q.inputs["Vector"]); q.inputs["Scale"].default_value = sc; s = nd("ShaderNodeVectorMath", operation='SCALE'); L.new(q.outputs["Color"], s.inputs[0]); s.inputs["Scale"].default_value = k; a = nd("ShaderNodeVectorMath", operation='ADD'); L.new(pos, a.inputs[0]); L.new(s.outputs[0], a.inputs[1]); return a.outputs[0]
    warp = bend(.0012, 420.)
    def voro(sc, feat='F1', v=None): o = nd("ShaderNodeTexVoronoi", feature=feat); L.new(v or warp, o.inputs["Vector"]); o.inputs["Scale"].default_value = sc; return o.outputs["Distance"]
    def ramp(v, a, b): o = nd("ShaderNodeMapRange", interpolation_type='SMOOTHSTEP'); L.new(v, o.inputs[0]); o.inputs[1].default_value = a; o.inputs[2].default_value = b; return o.outputs[0]
    # relief in metres: open pores (nose, cheeks), fine pores, the net of tiny lines all skin has, lip creases, creases under the eyes, gooseflesh-soft lumps
    bald = m('SUBTRACT', 1., m('MAXIMUM', Bq[0], Bq[2]))
    open_ = m('SUBTRACT', ramp(voro(620.), .04, .25), 1.); fine = m('SUBTRACT', ramp(voro(1050.), .04, .28), 1.); net = m('SUBTRACT', ramp(voro(1700., 'DISTANCE_TO_EDGE'), .0, .16), 1.)
    some = m('ADD', .45, m('MULTIPLY', ramp(noise(120.), .3, .7), .55))
    h = m('MULTIPLY', m('MULTIPLY', open_, some), m('MULTIPLY', m('ADD', m('ADD', m('MULTIPLY', A[0], .00018), m('MULTIPLY', A[1], .00010)), m('ADD', m('MULTIPLY', D[1], .0001), m('MULTIPLY', D[0], .00012))), bald))
    h = m('ADD', h, m('MULTIPLY', fine, m('MULTIPLY', m('ADD', m('MULTIPLY', A[2], .00005), .00005), bald))); h = m('ADD', h, m('MULTIPLY', net, m('ADD', .000008, m('MULTIPLY', Bq[0], .000003))))
    def lines(sx, sz, sc, by=0.):
        mp = nd("ShaderNodeMapping"); L.new(bend(.0016, 130.), mp.inputs[0]); mp.inputs["Scale"].default_value = (sx, 1., sz); return noise(sc, 2., .5, mp.outputs[0])
    h = m('ADD', h, m('MULTIPLY', m('SUBTRACT', ramp(lines(1., .13, 900.), .36, .56), 1.), m('MULTIPLY', m('MULTIPLY', Bq[2], m('SUBTRACT', 1., Er[1])), .00011))); h = m('ADD', h, m('MULTIPLY', m('SUBTRACT', ramp(lines(.16, 1., 700.), .36, .56), 1.), m('MULTIPLY', Bq[1], .00007)))
    h = m('ADD', h, m('MULTIPLY', m('SUBTRACT', ramp(lines(.05, 1., 190.), .38, .5), 1.), m('MULTIPLY', A[2], .00009))); h = m('ADD', h, m('MULTIPLY', C[2], -.00035)); h = m('ADD', h, m('MULTIPLY', noise(170., 4.), .00022))
    bp = nd("ShaderNodeBump"); bp.inputs["Strength"].default_value = 1.; bp.inputs["Distance"].default_value = 1.; L.new(h, bp.inputs["Height"]); L.new(bp.outputs[0], P.inputs["Normal"])
    # colour: the skin's own picture, then blood, melanin and hair under it
    im = nd("ShaderNodeTexImage", image=tex); col = im.outputs["Color"]
    def over(c, rgb, f, mode='MULTIPLY'): o = nd("ShaderNodeMix", data_type='RGBA', blend_type=mode); L.new(f, o.inputs[0]) if not isinstance(f, (int, float)) else setattr(o.inputs[0], "default_value", f); L.new(c, o.inputs[6]); o.inputs[7].default_value = (*rgb, 1); return o.outputs[2]
    bw_ = nd("ShaderNodeRGBToBW"); L.new(col, bw_.inputs[0]); cc = nd("ShaderNodeCombineColor"); [L.new(m('MULTIPLY', bw_.outputs[0], q), cc.inputs[i]) for i, q in enumerate(CHROMA)]
    ev_ = nd("ShaderNodeMix", data_type='RGBA'); L.new(m('MULTIPLY', m('SUBTRACT', 1., Bq[2]), .93), ev_.inputs[0]); L.new(col, ev_.inputs[6]); L.new(cc.outputs[0], ev_.inputs[7]); col = ev_.outputs[2]      # grey patches in the picture take the forehead's own warmth
    col = over(col, S.get("tone", (1.28, 1.12, 1.0)), 1.)
    col = over(col, (1.12, .80, .74), m('MULTIPLY', m('ADD', m('ADD', m('MULTIPLY', A[0], .34), m('MULTIPLY', A[1], .24)), m('ADD', m('MULTIPLY', C[0], .25), m('MULTIPLY', D[1], .2))), ramp(noise(55., 4.), .25, .75)))
    col = over(col, (.88, .74, .66), m('MULTIPLY', m('ADD', m('MULTIPLY', Bq[0], .45), m('MULTIPLY', Bq[1], .5)), .8)); col = over(col, (.84, .77, .72), m('MULTIPLY', ramp(noise(38., 5., .6), .5, .8), .22)); col = over(col, (1.1, 1.08, 1.05), m('MULTIPLY', ramp(noise(90., 4.), .52, .8), .35))
    col = over(col, S.get("lips", (.95, .82, .78)), m('MULTIPLY', Bq[2], .9)); col = over(col, (.62, .5, .45), m('MULTIPLY', m('MULTIPLY', m('SUBTRACT', 1., ramp(voro(230., v=bend(.004, 60.)), .06, .16)), ramp(noise(31.), .56, .7)), m('MULTIPLY', D[0], S.get("freckles", .5))))
    if MALE: stub = m('SUBTRACT', 1., ramp(voro(1150.), .08, .2)); col = over(col, (.78, .70, .65), m('MULTIPLY', C[1], .42)); col = over(col, (.18, .15, .14), m('MULTIPLY', m('MULTIPLY', stub, C[1]), .8))
    col = over(col, (.44, .27, .24), m('MULTIPLY', Er[0], .9)); col = over(col, (.40, .13, .10), m('MULTIPLY', Er[2], .52 if MALE else .62), 'MIX'); col = over(col, (.42, .36, .34), m('MULTIPLY', nd("ShaderNodeAttribute", attribute_name="root_shade").outputs["Fac"], .75))
    L.new(col, P.inputs["Base Color"])
    ro = m('ADD', m('SUBTRACT', S.get("Roughness", .46) + .04, m('MULTIPLY', D[2], .13)), m('MULTIPLY', m('SUBTRACT', noise(300., 4.), .5), .22)); ro = m('SUBTRACT', ro, m('MULTIPLY', Bq[2], .09)); ro = m('ADD', ro, m('ADD', m('MULTIPLY', m('MAXIMUM', Bq[0], Bq[1]), .12), m('SUBTRACT', m("MULTIPLY", Er[1], .12), m('MULTIPLY', Er[2], .3)))); L.new(m('SUBTRACT', ro, m('MULTIPLY', open_, .1)), P.inputs["Roughness"])
    L.new(m("SUBTRACT", .42, m("MULTIPLY", Er[1], .22)), P.inputs["Specular IOR Level"]); P.subsurface_method = 'RANDOM_WALK_SKIN'; P.inputs["Subsurface Weight"].default_value = 1.; P.inputs["Subsurface Radius"].default_value = (1., .28, .14); P.inputs["Subsurface Scale"].default_value = .0012
    P.inputs["Coat Weight"].default_value = .07; P.inputs["Coat Roughness"].default_value = .28; P.inputs["Sheen Weight"].default_value = .02; P.inputs["Sheen Roughness"].default_value = .4   # the soft down on a face catches the light at its edges
    return mt
hd = build(""); names = [m.name if m else "" for m in me.materials]
for i, q in enumerate(names):
    if not any(k in q.lower() for k in ("nail", "inside", "mouth", "genital", "areol")): me.materials[i] = hd
print("PIECE slots", names, "->", [m.name for m in me.materials]); save(DST)
