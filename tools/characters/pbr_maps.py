# Surface-detail maps for the Sims-style characters: normal + roughness, made from what the asset has.
#
# Pure numpy (no PIL, no scipy) so the SAME code runs inside Blender (build_character.py) and standalone
# (pbr_upgrade.py, which adds the maps to already-built GLBs). Every function takes / returns float32 arrays
# in 0..1, shape (H, W, C), row 0 = the TOP of the image (glTF / PNG order).
#
# MakeHuman's skins ship a diffuse texture only (checked: makehuman_system_assets_cc0, skins/*, no normal,
# bump or specular images; the .mhmat only switches its own litsphere shader's "bump" on), so the skin's
# relief is derived: the painted detail of the diffuse (wrinkles, lip lines, nails, creases) as height, plus a
# band-passed pore layer. Roughness follows the skin: lips and the redder, oilier areas a little glossier.
# Garments with no texture of their own get a tiled weave (fabric) or a fine grain (leather / satin).
import numpy as np

FORMAT_VERSION = 2   # 2 (2026-12-17): subtler skin, satin left smooth, finer leather; 1 read as stucco up close. bump when the maps change, so pbr_upgrade.py knows a GLB needs redoing


# skin relief mix (v2). Change these, bump FORMAT_VERSION, rerun pbr_upgrade.py --force on the full-detail GLBs.
SKIN_RELIEF, SKIN_PORES, SKIN_SOFT, SKIN_STRENGTH = 0.5, 0.12, 0.0, 0.16
WEAVE_STRENGTH = 0.18     # woven garments (v1 0.3)
LEATHER_STRENGTH = 0.025  # shoes / leather (v1 0.06 on every "smooth" garment, which hammered satin dresses)


def luminance(rgb):
    return (rgb[..., 0] * 0.2126 + rgb[..., 1] * 0.7152 + rgb[..., 2] * 0.0722).astype(np.float32)


def resize(a, h, w):
    """Separable linear resize (numpy only). a: (H, W) or (H, W, C)."""
    a = np.asarray(a, np.float32)
    H, W = a.shape[:2]
    if (H, W) == (h, w):
        return a.copy()
    ys = (np.arange(h, dtype=np.float32) + 0.5) * H / h - 0.5
    xs = (np.arange(w, dtype=np.float32) + 0.5) * W / w - 0.5
    y0 = np.clip(np.floor(ys).astype(int), 0, H - 1); y1 = np.clip(y0 + 1, 0, H - 1)
    x0 = np.clip(np.floor(xs).astype(int), 0, W - 1); x1 = np.clip(x0 + 1, 0, W - 1)
    fy = np.clip(ys - np.floor(ys), 0, 1); fx = np.clip(xs - np.floor(xs), 0, 1)
    if a.ndim == 3:
        fy = fy[:, None, None]; fx = fx[None, :, None]
    else:
        fy = fy[:, None]; fx = fx[None, :]
    top = a[y0][:, x0] * (1 - fx) + a[y0][:, x1] * fx
    bot = a[y1][:, x0] * (1 - fx) + a[y1][:, x1] * fx
    return (top * (1 - fy) + bot * fy).astype(np.float32)


def blur(a, sigma):
    """Gaussian blur of a 2-D array via FFT (wraps at the border, which is harmless on a UV atlas)."""
    if sigma <= 0:
        return a.astype(np.float32)
    H, W = a.shape
    fy = np.fft.fftfreq(H)[:, None]; fx = np.fft.rfftfreq(W)[None, :]
    g = np.exp(-2 * (np.pi ** 2) * (sigma ** 2) * (fx ** 2 + fy ** 2))
    return np.fft.irfft2(np.fft.rfft2(a) * g, s=(H, W)).astype(np.float32)


def height_to_normal(h, strength):
    """Height (H, W) -> tangent-space normal map (H, W, 3) in 0..1, glTF / OpenGL convention (+Y = up the image)."""
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * 0.5
    drow = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * 0.5
    nx = -dx * strength
    ny = drow * strength          # up the image = decreasing row, so +Y tilts against d(height)/d(row)
    nz = np.ones_like(h)
    inv = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
    return (np.stack([nx * inv, ny * inv, nz * inv], -1) * 0.5 + 0.5).astype(np.float32)


def _noise(h, w, seed):
    return np.random.default_rng(seed).random((h, w), dtype=np.float32)


def skin_maps(diffuse, normal_px, rough_px, seed=7):
    """diffuse (H, W, 3+) 0..1 -> (normal (n, n, 3), rough (r, r) absolute roughness 0..1)."""
    rgb = diffuse[..., :3].astype(np.float32)
    # painted relief: the diffuse's own fine detail, darker = lower (creases, lip lines, nail edges)
    L = luminance(resize(rgb, normal_px, normal_px))
    s = normal_px / 2048.0
    L = blur(L, 0.6 * s)                      # the texture is usually a re-saved JPEG: don't turn its 8x8 blocks into bumps
    relief = L - blur(L, 5.0 * s)
    relief = relief / (np.percentile(np.abs(relief), 99) + 1e-6)
    relief = np.clip(relief, -1.5, 1.5)
    rng = np.random.default_rng(seed)
    # pores: sparse small pits (not dense noise: that reads as sandpaper and doesn't compress)
    dots = (rng.random((normal_px, normal_px), dtype=np.float32) < 0.03).astype(np.float32)
    pores = -blur(dots, 1.1 * s)
    pores = pores / (np.std(pores) + 1e-6)
    # a broader, softer layer so larger skin areas aren't perfectly smooth either
    a, b = rng.random((normal_px, normal_px), dtype=np.float32), rng.random((normal_px, normal_px), dtype=np.float32)
    soft = blur(a, 6.0 * s) - blur(b, 18.0 * s)
    soft = soft / (np.std(soft) + 1e-6)
    # v2: a quarter of v1's slope. At v1 strength a close-up read as orange peel / stucco, not clean skin; the bar is a
    # polished photo, so the relief only has to catch the light on creases and give pores a faint grain.
    height = relief * SKIN_RELIEF + pores * SKIN_PORES + soft * SKIN_SOFT
    normal = height_to_normal(height, SKIN_STRENGTH * s)
    # roughness: skin ~0.58; redder (lips, cheeks) and darker creases differ a little; pores add grain
    small = resize(rgb, rough_px, rough_px)
    red = small[..., 0] - small[..., 1]
    red_n = np.clip((red - np.median(red)) / 0.16, 0, 1)
    Ls = luminance(small)
    crease = np.clip((blur(Ls, 4.0 * rough_px / 2048) - Ls) / 0.06, 0, 1)
    grain = resize(soft[..., None], rough_px, rough_px)[..., 0]
    rough = 0.54 - 0.18 * red_n + 0.08 * crease + 0.03 * np.clip(grain, -2, 2)
    return normal, np.clip(rough, 0.32, 0.85).astype(np.float32)


def fabric_maps(px=256, kind="fabric", periods=64, seed=11):
    """Tileable garment detail (seamless: whole periods across the tile, the FFT blur wraps). kind 'fabric' = woven threads, 'smooth' = leather / satin grain.
    Returns (normal (px, px, 3), rough_scale (px, px)) where rough_scale multiplies the material's own roughness."""
    y, x = np.mgrid[0:px, 0:px].astype(np.float32)
    t = 2 * np.pi * periods / px
    n = _noise(px, px, seed)
    if kind == "fabric":
        warp = np.sin(x * t) * 0.5 + 0.5
        weft = np.sin(y * t) * 0.5 + 0.5
        over = (np.sin(x * t * 0.5) * np.sin(y * t * 0.5)) > 0     # over/under: the plain weave
        h = np.where(over, warp * 0.7 + weft * 0.3, weft * 0.7 + warp * 0.3)
        fuzz = blur(n, 0.6) - blur(n, 1.5)
        h = h + fuzz / (np.std(fuzz) + 1e-6) * 0.08
        normal = height_to_normal(h, WEAVE_STRENGTH)
        rs = 0.9 + 0.1 * (h - h.min()) / (np.ptp(h) + 1e-6)
    else:
        grain = blur(n, 1.0) - blur(n, 2.5)
        grain = grain / (np.std(grain) + 1e-6)
        normal = height_to_normal(grain, LEATHER_STRENGTH)
        rs = 0.92 + 0.08 * np.clip(grain * 0.5 + 0.5, 0, 1)
    return normal, np.clip(rs, 0, 1).astype(np.float32)


def garment_kind(name, roughness):
    """'fabric', 'smooth', or None (no relief: glasses, jewellery, eyes, hair, brows, lashes)."""
    n = (name or "").lower()
    if any(k in n for k in ("glasses", "opticals", "pearl", "necklace", "eye", "hair", "brow", "lash")):
        return None
    if any(k in n for k in ("bootie", "boot", "heel", "stiletto", "flats", "sandal", "shoe", "pump")):
        return "smooth"
    # satin / silk / glossy (low roughness): no relief at all. A grain on a glossy garment reads as hammered metal.
    if roughness is not None and roughness <= 0.35:
        return None
    return "fabric"
