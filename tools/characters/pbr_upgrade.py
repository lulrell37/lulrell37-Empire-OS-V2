#!/usr/bin/env python3
# Add normal + roughness maps to an already-built FULL-DETAIL character GLB (the close-camera copy), in place.
#
#   python3 tools/characters/pbr_upgrade.py assets/models/characters/ara.glb [more.glb ...] [--force] [--out DIR]
#
# Why a post-process as well as build_character.py: the committed GLBs carry hand fixes made after the build
# (fix_rig.py, inflate_garment.js, transplant_shoes.js, the private face bakes), so rebuilding them from scratch
# would lose that work. This adds the maps to what is there. Run it again after any rebuild or face bake.
#
#  * skin: normal map NORMAL_PX (2048) from the skin texture's own detail + pores, roughness map ROUGH_PX (2048)
#  * garments without alpha: a shared tileable weave / leather-grain normal + roughness (1024)
#  * glasses, jewellery, eyes, hair, brows, lashes: untouched
#  * the far-camera *_lod.glb copies are refused: they stay at their small budget with no extra maps
# Idempotent: a GLB already at pbr_maps.FORMAT_VERSION is skipped; --force (or a newer version) strips the maps
# this tool added and makes them again. Needs numpy + pillow.
import sys, os, json, struct, io
import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pbr_maps as P

NORMAL_PX = int(os.environ.get("PBR_NORMAL_PX", 2048))  # = the skin colour texture; v1 4096 was an upscale (85 MB of GPU memory per body)
ROUGH_PX = int(os.environ.get("PBR_ROUGH_PX", 1024))
FABRIC_PX = 256       # one seamless tile ...
FABRIC_REPEAT = 4     # ... repeated over the garment's UVs (KHR_texture_transform): 256 threads across the UV square
TAG = "pbr_"          # every image this tool adds is named pbr_*, so --force can find and strip them


def read_glb(path):
    b = open(path, "rb").read()
    magic, ver, length = struct.unpack_from("<III", b, 0)
    if magic != 0x46546C67:
        raise ValueError("not a GLB: " + path)
    off = 12; js = None; bin_ = b""
    while off < length:
        cl, ct = struct.unpack_from("<II", b, off)
        chunk = b[off + 8: off + 8 + cl]
        if ct == 0x4E4F534A: js = json.loads(chunk.decode("utf8"))
        elif ct == 0x004E4942: bin_ = chunk
        off += 8 + cl
    return js, bin_


def write_glb(path, js, views):
    """views: list of bytes, one per bufferView (in order). Packs a fresh BIN chunk, 4-byte aligned."""
    out = bytearray()
    for i, data in enumerate(views):
        while len(out) % 4: out.append(0)
        bv = js["bufferViews"][i]; bv["byteOffset"] = len(out); bv["byteLength"] = len(data); bv["buffer"] = 0
        out += data
    while len(out) % 4: out.append(0)
    js["buffers"] = [{"byteLength": len(out)}]
    jb = json.dumps(js, separators=(",", ":")).encode("utf8")
    while len(jb) % 4: jb += b" "
    total = 12 + 8 + len(jb) + 8 + len(out)
    with open(path + ".tmp", "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total))
        f.write(struct.pack("<II", len(jb), 0x4E4F534A)); f.write(jb)
        f.write(struct.pack("<II", len(out), 0x004E4942)); f.write(out)
    os.replace(path + ".tmp", path)


def view_bytes(js, bin_, i):
    bv = js["bufferViews"][i]; o = bv.get("byteOffset", 0)
    return bytes(bin_[o: o + bv["byteLength"]])


def strip_added(js, views):
    """Remove images / textures / bufferViews this tool added before (name pbr_*) and the material slots using them."""
    imgs = js.get("images", [])
    drop_img = {i for i, im in enumerate(imgs) if (im.get("name") or "").startswith(TAG)}
    if not drop_img:
        return
    texs = js.get("textures", [])
    drop_tex = {i for i, t in enumerate(texs) if t.get("source") in drop_img}
    keep_tex = [i for i in range(len(texs)) if i not in drop_tex]
    tmap = {o: n for n, o in enumerate(keep_tex)}
    keep_img = [i for i in range(len(imgs)) if i not in drop_img]
    imap = {o: n for n, o in enumerate(keep_img)}
    for m in js.get("materials", []):
        if (m.get("normalTexture") or {}).get("index") in drop_tex: m.pop("normalTexture", None)
        pmr = m.get("pbrMetallicRoughness", {})
        if (pmr.get("metallicRoughnessTexture") or {}).get("index") in drop_tex:
            pmr.pop("metallicRoughnessTexture", None)
            ex = m.get("extras", {})
            if "pbr_rough_factor" in ex: pmr["roughnessFactor"] = ex["pbr_rough_factor"]
        m.get("extras", {}).pop("pbr", None); m.get("extras", {}).pop("pbr_rough_factor", None)
        if m.get("extras") == {}: m.pop("extras")
    # remap every texture reference that remains
    def remap(o):
        if isinstance(o, dict):
            for k, v in list(o.items()):
                if k in ("baseColorTexture", "normalTexture", "metallicRoughnessTexture", "emissiveTexture", "occlusionTexture",
                         "specularTexture", "specularColorTexture") and isinstance(v, dict) and "index" in v:
                    v["index"] = tmap[v["index"]]
                else: remap(v)
        elif isinstance(o, list):
            for v in o: remap(v)
    remap(js.get("materials", []))
    js["textures"] = [texs[i] for i in keep_tex]
    for t in js["textures"]: t["source"] = imap[t["source"]]
    drop_views = {imgs[i]["bufferView"] for i in drop_img}
    js["images"] = [imgs[i] for i in keep_img]
    keep_v = [i for i in range(len(js["bufferViews"])) if i not in drop_views]
    vmap = {o: n for n, o in enumerate(keep_v)}
    js["bufferViews"] = [js["bufferViews"][i] for i in keep_v]
    views[:] = [views[i] for i in keep_v]
    for a in js.get("accessors", []):
        if "bufferView" in a: a["bufferView"] = vmap[a["bufferView"]]
    for im in js["images"]: im["bufferView"] = vmap[im["bufferView"]]


def add_image(js, views, name, arr, fmt="JPEG", quality=92):
    a = np.clip(arr * 255 + 0.5, 0, 255).astype(np.uint8)
    buf = io.BytesIO()
    if fmt == "JPEG":
        Image.fromarray(a).save(buf, "JPEG", quality=quality, subsampling=0, optimize=True); mime = "image/jpeg"
    else:
        Image.fromarray(a).save(buf, "PNG", optimize=True); mime = "image/png"
    views.append(buf.getvalue()); js["bufferViews"].append({"buffer": 0, "byteLength": 0})
    js.setdefault("images", []).append({"name": TAG + name, "mimeType": mime, "bufferView": len(js["bufferViews"]) - 1})
    samplers = js.setdefault("samplers", [])
    rep = next((i for i, s in enumerate(samplers) if s.get("wrapS", 10497) == 10497 and s.get("wrapT", 10497) == 10497
                and s.get("minFilter") == 9987), None)
    if rep is None:
        samplers.append({"magFilter": 9729, "minFilter": 9987}); rep = len(samplers) - 1
    js.setdefault("textures", []).append({"sampler": rep, "source": len(js["images"]) - 1})
    return len(js["textures"]) - 1


def mats_with_uv(js):
    ok = set(); no = set()
    for m in js.get("meshes", []):
        for p in m.get("primitives", []):
            if "material" in p:
                (ok if "TEXCOORD_0" in p.get("attributes", {}) else no).add(p["material"])
    return ok - no


def upgrade(path, force=False, out=None):
    base = os.path.basename(path)
    if base.endswith("_lod.glb"):
        print("SKIP (far-camera copy keeps its small budget, no extra maps):", path); return False
    js, bin_ = read_glb(path)
    views = [view_bytes(js, bin_, i) for i in range(len(js.get("bufferViews", [])))]
    have = [m.get("extras", {}).get("pbr") for m in js.get("materials", [])]
    if any(v == P.FORMAT_VERSION for v in have) and not force:
        print("ALREADY", path); return False
    strip_added(js, views)
    mats = js.get("materials", [])
    uv = mats_with_uv(js)
    skin = next((i for i, m in enumerate(mats) if m.get("name") == "skin"), None)
    done = []
    if skin is not None and skin in uv:
        m = mats[skin]; pmr = m.setdefault("pbrMetallicRoughness", {})
        bct = pmr.get("baseColorTexture")
        if bct is None:
            raise RuntimeError("skin has no texture to derive its maps from: " + path)
        img = js["images"][js["textures"][bct["index"]]["source"]]
        diffuse = np.asarray(Image.open(io.BytesIO(views[img["bufferView"]])).convert("RGB"), np.float32) / 255
        normal, rough = P.skin_maps(diffuse, NORMAL_PX, ROUGH_PX)
        m["normalTexture"] = {"index": add_image(js, views, "skin_normal", normal, quality=85), "scale": 1.0}
        mr = np.stack([np.ones_like(rough), rough, np.zeros_like(rough)], -1)
        pmr["metallicRoughnessTexture"] = {"index": add_image(js, views, "skin_rough", mr, quality=92)}
        m.setdefault("extras", {})["pbr_rough_factor"] = pmr.get("roughnessFactor", 1.0)
        pmr["roughnessFactor"] = 1.0; pmr["metallicFactor"] = 0.0
        m["extras"]["pbr"] = P.FORMAT_VERSION
        done.append("skin %dpx normal + %dpx roughness" % (NORMAL_PX, ROUGH_PX))
    shared = {}
    for i, m in enumerate(mats):
        if i == skin or i not in uv or not (m.get("name") or "").startswith("clothes_"):
            continue
        if m.get("alphaMode") in ("BLEND", "MASK"):
            continue
        pmr = m.setdefault("pbrMetallicRoughness", {})
        kind = P.garment_kind(m["name"], pmr.get("roughnessFactor", 1.0))
        if not kind:
            continue
        if kind not in shared:
            n, rs = P.fabric_maps(FABRIC_PX, kind)
            mr = np.stack([np.ones_like(rs), rs, np.zeros_like(rs)], -1)
            shared[kind] = (add_image(js, views, kind + "_normal", n, quality=94), add_image(js, views, kind + "_rough", mr, quality=92))
        nt, rt = shared[kind]
        tr = {"KHR_texture_transform": {"scale": [FABRIC_REPEAT, FABRIC_REPEAT]}}
        if "normalTexture" not in m:   # a garment with its own folds (build_character.py fold_maps) keeps them
            m["normalTexture"] = {"index": nt, "scale": 1.0, "extensions": json.loads(json.dumps(tr))}
        pmr["metallicRoughnessTexture"] = {"index": rt, "extensions": json.loads(json.dumps(tr))}
        for k in ("extensionsUsed",):
            if "KHR_texture_transform" not in js.setdefault(k, []): js[k].append("KHR_texture_transform")
        m.setdefault("extras", {})["pbr"] = P.FORMAT_VERSION
        pmr.setdefault("metallicFactor", 0.0)
        done.append("%s %s" % (m["name"].replace("clothes_", ""), kind))
    if not done:
        print("NOTHING to add:", path); return False
    dst = os.path.join(out, base) if out else path
    write_glb(dst, js, views)
    print("UPGRADED", dst, os.path.getsize(dst), "|", "; ".join(done))
    return True


if __name__ == "__main__":
    args = [a for a in sys.argv[1:]]
    force = "--force" in args
    out = None
    if "--out" in args:
        out = args[args.index("--out") + 1]; os.makedirs(out, exist_ok=True)
        args = [a for j, a in enumerate(args) if a != "--out" and (j == 0 or args[j - 1] != "--out")]
    for p in [a for a in args if a.endswith(".glb")]:
        upgrade(p, force=force, out=out)
