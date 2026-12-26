# Real eyes for the Create-A-Sim bases: a clear wet shell over a brown iris with fibres, a dark ring at its edge, and a white that is never white (veins, pink corners, lid shade).
#   CHAR=base_m blender.sh -b --python ara_hq/eye_hd.py -- <src> <dst>      (after groom_hd.py)
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
import numpy as np
SRC, DST = (ARGV + ["s3_groom", "s4_eyes"])[:2] if len(ARGV) >= 2 else ("s3_groom", "s4_eyes")
load(SRC); o = next(o for o in bpy.data.objects if o.name.startswith("eyes")); me = o.data; E = SPEC.get("eye_hd", {})
P = np.array([v.co for v in me.vertices]); par = list(range(len(P)))
def f(i):
    while par[i] != i: par[i] = par[par[i]]; i = par[i]
    return i
for e in me.edges: par[f(e.vertices[0])] = f(e.vertices[1])
r = np.array([f(i) for i in range(len(P))]); loc = np.zeros((len(P), 3)); shell = np.zeros(len(P), bool)
for s in (1, -1):
    ks = [k for k in np.unique(r) if P[r == k][:, 0].mean() * s > 0]; front = {k: P[r == k][:, 1].min() for k in ks}; outer = min(front, key=front.get)      # the clear shell is the one in front
    for k in ks: q = r == k; c = (P[q].max(0) + P[q].min(0)) / 2; R = np.ptp(P[q][:, 0]) / 2; loc[q] = (P[q] - c) / R * [s, 1, 1]; shell[q] = k == outer; P[q] = c + (P[q] - c) * (1.022 if k == outer else 1)      # the shell clear of the ball all round
me.vertices.foreach_set("co", P.astype(np.float32).ravel()); a = me.attributes.get("eyeloc") or me.attributes.new("eyeloc", 'FLOAT_VECTOR', 'POINT'); a.data.foreach_set("vector", loc.astype(np.float32).ravel())
def mat(name): m = bpy.data.materials.new(name); m.use_nodes = True; m.node_tree.nodes.clear(); return m, m.node_tree.nodes, m.node_tree.links
# the wet shell: only its reflection, so light still reaches the iris
m1, N, L = mat("eye_wet"); out = N.new("ShaderNodeOutputMaterial"); mx = N.new("ShaderNodeMixShader"); fr = N.new("ShaderNodeFresnel"); fr.inputs[0].default_value = 1.38
gl = N.new("ShaderNodeBsdfGlossy"); gl.inputs["Roughness"].default_value = .025; tr = N.new("ShaderNodeBsdfTransparent"); L.new(fr.outputs[0], mx.inputs[0]); L.new(tr.outputs[0], mx.inputs[1]); L.new(gl.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], out.inputs[0])
# the eyeball
m2, N, L = mat("eye_ball"); out = N.new("ShaderNodeOutputMaterial"); B = N.new("ShaderNodeBsdfPrincipled"); L.new(B.outputs[0], out.inputs[0]); at = N.new("ShaderNodeAttribute"); at.attribute_name = "eyeloc"; sp = N.new("ShaderNodeSeparateXYZ"); L.new(at.outputs["Vector"], sp.inputs[0])
def M(op, *v):
    n = N.new("ShaderNodeMath"); n.operation = op
    for i, q in enumerate(v):
        if isinstance(q, (int, float)): n.inputs[i].default_value = q
        else: L.new(q, n.inputs[i])
    return n.outputs[0]
def S(v, a, b): n = N.new("ShaderNodeMapRange"); n.interpolation_type = 'SMOOTHSTEP'; L.new(v, n.inputs[0]); n.inputs[1].default_value = a; n.inputs[2].default_value = b; return n.outputs[0]
def mix(f_, a, b, mode='MIX'):
    n = N.new("ShaderNodeMix"); n.data_type = 'RGBA'; n.blend_type = mode; L.new(f_, n.inputs[0]) if not isinstance(f_, (int, float)) else setattr(n.inputs[0], "default_value", f_)
    for i, q in ((6, a), (7, b)):
        if isinstance(q, tuple): n.inputs[i].default_value = (*q, 1)
        else: L.new(q, n.inputs[i])
    return n.outputs[2]
def noise(vec, sc, det=3.): n = N.new("ShaderNodeTexNoise"); L.new(vec, n.inputs["Vector"]); n.inputs["Scale"].default_value = sc; n.inputs["Detail"].default_value = det; return n.outputs["Fac"]
x_, z_ = sp.outputs[0], sp.outputs[2]; rad = M('SQRT', M('ADD', M('MULTIPLY', x_, x_), M('MULTIPLY', z_, z_))); safe = M('MAXIMUM', rad, .001)
co = N.new("ShaderNodeCombineXYZ"); L.new(M('DIVIDE', x_, safe), co.inputs[0]); L.new(M('DIVIDE', z_, safe), co.inputs[1]); L.new(M('MULTIPLY', rad, 1.2), co.inputs[2])
IR = E.get("iris", .385); PU = E.get("pupil", .135); wob = M('MULTIPLY', M('SUBTRACT', noise(co.outputs[0], 3.), .5), .035); fib = S(noise(co.outputs[0], 11., 5.), .34, .68)
iris = mix(fib, E.get("dark", (.045, .015, .005)), E.get("light", (.21, .085, .026))); ring = M('SUBTRACT', 1., S(M('ABSOLUTE', M('SUBTRACT', M('ADD', rad, wob), PU + .07)), .0, .07)); iris = mix(M('MULTIPLY', ring, .5), iris, E.get("ring", (.24, .11, .04)))
iris = mix(S(rad, IR * .72, IR * .98), iris, (.012, .007, .005)); iris = mix(S(M('ADD', rad, M('MULTIPLY', wob, .2)), PU - .012, PU + .012), (.0015, .0015, .0015), iris)
vein = M('SUBTRACT', 1., S(M('ABSOLUTE', M('SUBTRACT', noise(at.outputs["Vector"], 4.2, 7.), .5)), .0, .022)); white = mix(S(rad, .5, 1.), (.80, .74, .69), (.68, .50, .43)); white = mix(M('MULTIPLY', vein, M('MULTIPLY', S(rad, .40, .72), .85)), white, (.42, .13, .09))
white = mix(M('MULTIPLY', S(M('MULTIPLY', x_, -1.), .50, .68), .9), white, (.50, .21, .17)); col = mix(S(rad, IR - .02, IR + .035), iris, white); ao = N.new("ShaderNodeAmbientOcclusion"); ao.inputs["Distance"].default_value = .007; ao.samples = 8; col = mix(1., col, mix(S(ao.outputs["AO"], .05, .6), (.42, .33, .29), (1., 1., 1.)), 'MULTIPLY')   # the lids' own shade
L.new(col, B.inputs["Base Color"]); B.inputs["Roughness"].default_value = .55; B.inputs["Specular IOR Level"].default_value = 0.; B.inputs["Subsurface Weight"].default_value = .15; B.inputs["Subsurface Radius"].default_value = (1., .4, .25); B.inputs["Subsurface Scale"].default_value = .001
me.materials.clear(); me.materials.append(m2); me.materials.append(m1); me.polygons.foreach_set("material_index", [int(shell[p.vertices[0]]) for p in me.polygons]); me.update(); print("PIECE eyes", int(shell.sum()), "shell points of", len(P)); 
for t in bpy.data.objects:      # the back teeth came through the skin at the corners of the mouth
    if t.name.startswith(("teeth", "tongue")):
        q = np.empty(len(t.data.vertices) * 3); t.data.vertices.foreach_get("co", q); q = q.reshape(-1, 3); q[:, 0] *= .88; q[:, 1] += .0035; t.data.vertices.foreach_set("co", q.astype(np.float32).ravel()); t.data.update(); print("PIECE", t.name, "in from the corners")
save(DST)
