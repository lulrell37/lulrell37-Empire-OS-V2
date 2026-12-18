# Stage 1: her body, shaped and posed like the reference photo (standing, arms down, feet in her platform pumps).
#   blender.sh -b --python tools/characters/ara_hq/body.py
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "common.py")).read())
G = mpfb(); HS, TS, LS, HOP = G["HS"], G["TS"], G["LS"], G["HOP"]
bpy.ops.wm.read_factory_settings(use_empty=True)

MACRO = dict(gender=0.0, age=0.47, muscle=0.35, weight=0.78, height=0.42, proportions=0.8,
             cupsize=0.85, firmness=0.6, caucasian=0.82, asian=0.03, african=0.15)
TARGETS = {
    # full, soft hourglass: small waist relative to big hips, thick thighs and arms
    "torso/measure-waist-circ-decr": 0.3, "torso/measure-hips-circ-incr": 0.35, "hip/hip-scale-horiz-incr": 0.18,
    "hip/hip-waist-up": 0.2, "buttocks/buttocks-volume-incr": 0.6, "stomach/stomach-tone-incr": 0.5,
    "legs/l-upperleg-fat-incr": 0.75, "legs/r-upperleg-fat-incr": 0.75, "legs/measure-thigh-circ-incr": 0.55,
    "legs/l-lowerleg-fat-incr": 0.55, "legs/r-lowerleg-fat-incr": 0.55, "legs/measure-calf-circ-incr": 0.3, "legs/measure-knee-circ-incr": 0.2,
    "legs/upperlegs-height-decr": 0.25, "legs/lowerlegs-height-decr": 0.15,
    "arms/l-upperarm-fat-incr": 0.6, "arms/r-upperarm-fat-incr": 0.6, "arms/l-lowerarm-fat-incr": 0.25, "arms/r-lowerarm-fat-incr": 0.25,
    "torso/measure-bust-circ-incr": 0.45, "breast/breast-volume-vert-up": 0.35, "torso/measure-shoulder-dist-decr": 0.1,
    "neck/measure-neck-circ-incr": 0.15,
    # her face: round-full face, strong jaw line, full lips, straight narrow nose, heavy-lidded almond eyes
    "head/head-oval": 0.45, "head/head-fat-incr": 0.1, "chin/chin-prominent-incr": 0.25, "chin/chin-width-incr": 0.1,
    "chin/chin-bones-incr": 0.3, "head/head-scale-horiz-decr": 0.12,
    "cheek/l-cheek-volume-incr": 0.15, "cheek/r-cheek-volume-incr": 0.15, "cheek/l-cheek-bones-incr": 0.35, "cheek/r-cheek-bones-incr": 0.35,
    "mouth/mouth-lowerlip-volume-incr": 1.0, "mouth/mouth-upperlip-volume-incr": 1.0, "mouth/mouth-cupidsbow-incr": 0.6,
    "mouth/mouth-lowerlip-height-incr": 0.7, "mouth/mouth-upperlip-height-incr": 0.6, "mouth/mouth-scale-horiz-incr": 0.2,
    "mouth/mouth-upperlip-middle-up": 0.3, "mouth/mouth-trans-forward": 0.2,
    "nose/nose-scale-horiz-decr": 0.2, "nose/nose-point-width-decr": 0.3, "nose/nose-hump-decr": 0.3, "nose/nose-point-up": 0.1,
    "nose/nose-scale-vert-incr": 0.25, "nose/nose-trans-forward": 0.15, "nose/nose-width1-decr": 0.2,
    "eyebrows/eyebrows-angle-up": 0.25, "eyebrows/eyebrows-trans-down": 0.15,
    "eyes/l-eye-scale-incr": 0.15, "eyes/r-eye-scale-incr": 0.15, "eyes/l-eye-corner2-up": 0.3, "eyes/r-eye-corner2-up": 0.3,
    "eyes/l-eye-eyefold-down": 0.5, "eyes/r-eye-eyefold-down": 0.5, "eyes/l-eye-height2-decr": 0.25, "eyes/r-eye-height2-decr": 0.25,
    "eyes/l-eye-corner1-down": 0.2, "eyes/r-eye-corner1-down": 0.2,
    "chin/chin-jaw-drop-incr": 0.15, "neck/neck-double-decr": 0.3,
}
MACRO = SPEC.get("macro", MACRO); TARGETS = SPEC.get("targets", TARGETS); SK = SPEC.get("skin", {})
h = HS.create_human()
for k, v in MACRO.items(): HOP.set_value(k, v, entity_reference=h)
TS.reapply_macro_details(h)
troot = LS.get_mpfb_data("targets")
for name, w in TARGETS.items():
    f = os.path.join(troot, name + ".target.gz")
    if os.path.exists(f):
        n0 = {k.name for k in h.data.shape_keys.key_blocks} if h.data.shape_keys else set()
        TS.load_target(h, f, weight=w)
        if w > 1:                          # a slider stops at 1 unless told otherwise: without this the extra is silently dropped
            for k in h.data.shape_keys.key_blocks:
                if k.name not in n0: k.slider_max = w; k.value = w; print("PIECE past 1:", k.name, round(k.value, 2))
    else: print("NO TARGET", name)
def fit_outline():
    """Her outline drawn by hand where the sliders are too coarse (spec "outline"): `back` = how far out her back, seat and thighs reach
    from the side, `half` = how wide she is from the front, each a list of [height as a fraction of her own, metres]. Only what is
    behind her middle (back) or to the sides (half) moves; a shape key, so nothing under it is lost."""
    import numpy as np
    O = SPEC.get(os.environ.get("OUTLINE", "outline"))          # OUTLINE=outline_b builds another version to compare
    if not O: return
    masks = [m for m in h.modifiers if m.type == "MASK" and m.show_viewport]
    for m in masks: m.show_viewport = False      # the hidden helper points must be read too, or their places are whatever was in memory
    bpy.context.view_layer.update(); e = h.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; X = np.empty(len(h.data.vertices) * 3); e.vertices.foreach_get("co", X); X = X.reshape(-1, 3)
    assert len(e.vertices) == len(h.data.vertices)
    for m in masks: m.show_viewport = True
    bg = h.vertex_groups["body"].index; sk = np.array([any(g.group == bg and g.weight > .5 for g in v.groups) for v in h.data.vertices]); S = X[sk]; z0, H = S[:, 2].min(), np.ptp(S[:, 2]); near = lambda q: 1 - np.clip((np.abs(q[:, 0]) - .25) / .03, 0, 1); T = S[near(S) > .5]     # her arms hang clear of this in the rest pose
    zs = np.arange(.28, .74, .004); blur = lambda y: np.convolve(np.pad(y, 4, mode="edge"), np.hanning(11)[1:-1] / np.hanning(11).sum(), "valid")
    E = np.array([e_.vertices[:] for e_ in h.data.edges]); ok = sk & (near(X) > .5); E = E[ok[E[:, 0]] & ok[E[:, 1]]]; a, b = X[E[:, 0]], X[E[:, 1]]
    def cut(f):                         # the exact slice through the skin at that height, not just the points near it
        z = z0 + f * H; m = (a[:, 2] - z) * (b[:, 2] - z) <= 0; p, q = a[m], b[m]; t = (z - p[:, 2]) / np.where(np.abs(q[:, 2] - p[:, 2]) < 1e-9, 1, q[:, 2] - p[:, 2]); return p + (q - p) * np.clip(t, 0, 1)[:, None]
    rows = [cut(f) for f in zs]; f_ = (X[:, 2] - z0) / H; Y = X.copy()
    for k, (key, cur) in {"back": (1, [r[:, 1].max() for r in rows]), "half": (0, [np.abs(r[:, 0]).max() for r in rows])}.items():
        if k not in O: continue
        cur = blur(np.array(cur)); t = np.array(O[k]); want = np.interp(zs, t[:, 0], t[:, 1]); inside = (zs >= t[0, 0]) & (zs <= t[-1, 0]); want = blur(np.where(inside, want, cur))
        c = blur(np.array([(r[:, 1].max() + r[:, 1].min()) / 2 for r in rows])) if k == "back" else 0 * zs
        ratio = np.interp(f_, zs, (want - c) / (cur - c), left=1, right=1); cc = np.interp(f_, zs, c); d = X[:, key] - cc; on_ = np.clip(d / .02, 0, 1) if k == "back" else 1
        Y[:, key] += d * (ratio - 1) * on_ * near(X)
    b0 = np.empty(len(X) * 3); h.data.shape_keys.key_blocks[0].data.foreach_get("co", b0); key_ = h.shape_key_add(name="outline", from_mix=False); key_.data.foreach_set("co", b0 + (Y - X).ravel()); key_.value = 1; h.data.update()
    print("PIECE outline moved up to", round(float(np.abs(Y - X).max()) * 1000), "mm")
fit_outline()
h.name = "body"
rig = HS.add_builtin_rig(h, "default"); rig.name = "rig"

def asset(sub, name, kind, mat="MAKESKIN"):
    path = os.path.join(ASSETS, sub, name, name + ".mhclo")
    o = HS.add_mhclo_asset(path, h, asset_type=kind, subdiv_levels=1, material_type=mat)
    o.name = sub + "_" + name; return o
eyes = asset("eyes", "high-poly", "Eyes", "PROCEDURAL_EYES")
brows = asset("eyebrows", SPEC.get("brows", "eyebrow010"), "Eyebrows")
lashes = asset("eyelashes", SPEC.get("lashes", "eyelashes04"), "Eyelashes")

if SPEC.get("teeth"): asset("teeth", SPEC["teeth"], "Teeth")
if SPEC.get("teeth"): asset("tongue", "tongue01", "Tongue")          # seen when the mouth opens in the game
# a resting expression (a warm smile), from MPFB's expression units; each stays its own shape key, so the game can animate it
for name, w in SPEC.get("expression", {}).items():
    f = os.path.join(troot, "expression", "units", SPEC.get("expression_set", "caucasian"), name + ".target.gz")
    if os.path.exists(f): TS.load_target(h, f, weight=w)
    else: print("NO EXPRESSION", name)
# skin: MPFB's enhanced subsurface skin
HS.set_character_skin(os.path.join(ASSETS, "skins", *[SK.get("asset", "young_caucasian_female2") + e for e in ("", ".mhmat")]), h, skin_type="ENHANCED_SSS")
print("BONES", [b.name for b in rig.data.bones][:80])
save("s1_body_rest")
if SPEC.get("teeth"):                  # clean ivory teeth: the texture's grey lines softened
    for m in obj("teeth_" + SPEC["teeth"]).data.materials:
        nt = m.node_tree; pb = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None); l = next((l for l in nt.links if pb and l.to_socket == pb.inputs["Base Color"]), None)
        print("TEETH", m.name, [n.type for n in nt.nodes])
        if l:
            mx = nt.nodes.new("ShaderNodeMixRGB"); mx.blend_type = 'LIGHTEN'; mx.inputs[0].default_value = 0.8; mx.inputs["Color2"].default_value = (0.62, 0.57, 0.5, 1); src = l.from_socket
            nt.links.new(src, mx.inputs["Color1"]); nt.links.new(mx.outputs[0], pb.inputs["Base Color"]); pb.inputs["Roughness"].default_value = 0.22

# ---- her skin tone, lips and nails (the photo: warm light-tan skin, glossy nude-mauve lips, black nails)
def grp(m):
    return next((n for n in m.node_tree.nodes if n.type == 'GROUP'), None)
_tree = grp(h.data.materials[0]).node_tree           # shared by every skin slot: make the tint multiply, not a weak blend
_mix = next(n for n in _tree.nodes if n.type == 'MIX_RGB'); _mix.blend_type = 'MULTIPLY'
for m in h.data.materials:
    g = grp(m)
    if not g: continue
    def setin(k, v):
        if k in g.inputs: g.inputs[k].default_value = v
    setin("colorMixIn", (*SK.get("tint", (0.97, 0.8, 0.67)), 1)); setin("colorMixInStrength", 1.0)
    setin("Pore strength", 0.32); setin("Pore scale", 2600.0); setin("SSS strength", SK.get("SSS strength", 0.3)); setin("Roughness", SK.get("Roughness", 0.42))
    if m.name.endswith("lips"):
        setin("colorMixIn", (*SK.get("lips", (0.8, 0.56, 0.52)), 1)); setin("colorMixInStrength", 1.0); setin("Roughness", SK.get("lip_rough", 0.18)); setin("Clearcoat", SK.get("lip_coat", 0.6)); setin("Pore strength", SK.get("lip_pore", 0.32))
    if m.name.endswith(("fingernails", "toenails")):
        setin("colorMixIn", (*SK.get("nails", (0.01, 0.01, 0.012)), 1)); setin("colorMixInStrength", 1.0); setin("Roughness", 0.08); setin("Clearcoat", 1.0); setin("Pore strength", 0.0)
# grey-blue eyes
_eg = next(n for n in eyes.data.materials[0].node_tree.nodes if n.type == 'GROUP')
for k, v in SPEC.get("eyes", {"IrisMajorColor": (0.34, 0.42, 0.5, 1), "IrisMinorColor": (0.16, 0.2, 0.25, 1), "IrisSection4Color": (0.04, 0.045, 0.06, 1),
             "EyeWhiteColor": (0.93, 0.91, 0.89, 1), "PupilSize": 0.36}).items():
    if k in _eg.inputs: _eg.inputs[k].default_value = v
save("s1_body_rest")