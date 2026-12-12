import json
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "assets" / "raw"
PARTS_DIR = ROOT / "assets" / "parts"
PARTS_DIR.mkdir(parents=True, exist_ok=True)


def load_rgb(path: Path, target_size: tuple[int, int] | None = None) -> np.ndarray:
    im = Image.open(path).convert("RGB")
    if target_size is not None and im.size != target_size:
        im = im.resize(target_size, Image.Resampling.LANCZOS)
    return np.asarray(im, dtype=np.float32)


def flood_fill_exterior(mask: np.ndarray) -> np.ndarray:
    """Flood fill True pixels in `mask` starting from all 4 image borders."""
    h, w = mask.shape
    visited = np.zeros((h, w), dtype=bool)
    q = deque()

    for x in range(w):
        if mask[0, x] and not visited[0, x]:
            visited[0, x] = True
            q.append((0, x))
        if mask[h - 1, x] and not visited[h - 1, x]:
            visited[h - 1, x] = True
            q.append((h - 1, x))
    for y in range(h):
        if mask[y, 0] and not visited[y, 0]:
            visited[y, 0] = True
            q.append((y, 0))
        if mask[y, w - 1] and not visited[y, w - 1]:
            visited[y, w - 1] = True
            q.append((y, w - 1))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not visited[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))
    return visited


def dilate_mask(mask: np.ndarray, radius: int = 2) -> np.ndarray:
    h, w = mask.shape
    out = mask.copy()
    for dy in range(-radius, radius + 1):
        for dx in range(-radius, radius + 1):
            if dy == 0 and dx == 0:
                continue
            y0_src, y1_src = max(0, -dy), min(h, h - dy)
            x0_src, x1_src = max(0, -dx), min(w, w - dx)
            y0_dst, y1_dst = max(0, dy), min(h, h + dy)
            x0_dst, x1_dst = max(0, dx), min(w, w + dx)
            out[y0_dst:y1_dst, x0_dst:x1_dst] |= mask[y0_src:y1_src, x0_src:x1_src]
    return out


def chroma_key_rgba(rgb: np.ndarray, key_interior_holes: bool = False) -> Image.Image:
    """Standard chroma-key with border-seeded flood fill and green despill."""
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    max_rb = np.maximum(r, b)
    g_excess = g - max_rb
    is_chroma = (g_excess > 42.0) & (g > 115.0)

    if key_interior_holes:
        bg_region = is_chroma
    else:
        bg_region = flood_fill_exterior(is_chroma)
        bg_region |= (g_excess > 95.0) & (g > 175.0)

    edge_band = dilate_mask(bg_region, radius=3) & (~bg_region)
    alpha = np.where(bg_region, 0.0, 255.0)
    edge_ramp = np.clip(1.0 - (g_excess - 18.0) / 72.0, 0.0, 1.0)
    alpha = np.where(edge_band & (g_excess > 18.0) & (g > 95.0), edge_ramp * 255.0, alpha)

    despill_mask = edge_band | bg_region
    despilled_g = np.minimum(g, max_rb + 4.0)
    out_r = np.where(alpha < 1.0, 0.0, r)
    out_g = np.where(alpha < 1.0, 0.0, np.where(despill_mask & (g_excess > 12.0), despilled_g, g))
    out_b = np.where(alpha < 1.0, 0.0, b)

    rgba = np.stack([out_r, out_g, out_b, alpha], axis=-1)
    return Image.fromarray(np.clip(np.round(rgba), 0, 255).astype(np.uint8), mode="RGBA")


def extract_hat_unmixed(rgb: np.ndarray) -> Image.Image:
    """
    White-over-Green analytical unmixing to preserve 100% of the delicate white
    mesh netting veil and fine feather strands without green halos.
    """
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    max_rb = np.maximum(r, b)
    min_rb = np.minimum(r, b)
    g_excess = g - max_rb

    is_opaque = g_excess < 18.0

    alpha_veil = np.clip((min_rb - 12.0) / 185.0, 0.0, 1.0)
    thin_thread = (~is_opaque) & (alpha_veil > 0.03) & (alpha_veil < 0.85)
    alpha_veil = np.where(thin_thread, np.clip(alpha_veil * 1.45, 0.0, 1.0), alpha_veil)

    alpha = np.where(is_opaque, 1.0, alpha_veil)

    safe_a = np.maximum(alpha, 0.04)
    out_r = np.where(is_opaque, r, np.clip(r / safe_a, 0.0, 255.0))
    out_b = np.where(is_opaque, b, np.clip(b / safe_a, 0.0, 255.0))
    neutral_g = (out_r + out_b) * 0.5
    out_g = np.where(is_opaque & (g_excess <= 8.0), g, np.minimum(g / safe_a, neutral_g + 2.0))

    out_r = np.where(alpha < 0.02, 0.0, out_r)
    out_g = np.where(alpha < 0.02, 0.0, out_g)
    out_b = np.where(alpha < 0.02, 0.0, out_b)
    alpha_u8 = np.where(alpha < 0.02, 0.0, alpha * 255.0)

    rgba = np.stack([out_r, out_g, out_b, alpha_u8], axis=-1)
    return Image.fromarray(np.clip(np.round(rgba), 0, 255).astype(np.uint8), mode="RGBA")


def extract_glasses_unmixed(rgb: np.ndarray) -> Image.Image:
    """
    Pink-over-Green analytical unmixing to recover 100% of the complete round
    pink glasses frames (including thin bottom rims) with zero yellow-green tint.
    """
    r = rgb[:, :, 0]
    alpha = np.clip((r - 20.0) / 135.0, 0.0, 1.0)
    alpha = np.where((alpha > 0.04) & (alpha < 0.92), np.clip(alpha * 1.4, 0.0, 1.0), alpha)

    lum_factor = np.clip(r / 215.0, 0.72, 1.05)
    out_r = np.where(alpha < 0.03, 0.0, np.clip(244.0 * lum_factor, 0, 255))
    out_g = np.where(alpha < 0.03, 0.0, np.clip(164.0 * lum_factor, 0, 255))
    out_b = np.where(alpha < 0.03, 0.0, np.clip(186.0 * lum_factor, 0, 255))
    alpha_u8 = np.where(alpha < 0.03, 0.0, alpha * 255.0)

    rgba = np.stack([out_r, out_g, out_b, alpha_u8], axis=-1)
    return Image.fromarray(np.clip(np.round(rgba), 0, 255).astype(np.uint8), mode="RGBA")


def bbox_from_alpha(im: Image.Image, thresh: int = 20) -> tuple[int, int, int, int]:
    arr = np.asarray(im)[:, :, 3]
    ys, xs = np.where(arr > thresh)
    if len(xs) == 0:
        return (0, 0, im.width, im.height)
    return (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max()))


def align_head_image(src_rgb: np.ndarray, ref_face_rgba: Image.Image) -> np.ndarray:
    """Align `src_rgb` head center to `ref_face_rgba` if shifted by a few pixels."""
    src_rgba = chroma_key_rgba(src_rgb, key_interior_holes=True)
    sx0, sy0, sx1, sy1 = bbox_from_alpha(src_rgba)
    rx0, ry0, rx1, ry1 = bbox_from_alpha(ref_face_rgba)
    dx = int(round((rx0 + rx1) * 0.5 - (sx0 + sx1) * 0.5))
    dy = int(round((ry0 + ry1) * 0.5 - (sy0 + sy1) * 0.5))
    if abs(dx) <= 1 and abs(dy) <= 1:
        return src_rgb
    print(f"Aligning face layer by dx={dx}, dy={dy}")
    im = Image.fromarray(src_rgb.astype(np.uint8), mode="RGB")
    shifted = Image.new("RGB", im.size, (0, 255, 0))
    shifted.paste(im, (dx, dy))
    return np.asarray(shifted, dtype=np.float32)


def save_diff_sprite(
    fg_rgb: np.ndarray,
    bg_rgb: np.ndarray,
    zone: tuple[int, int, int, int],
    out_path: Path,
    diff_low: float = 16.0,
    diff_high: float = 48.0,
    pad: int = 4,
) -> list[float]:
    """Crop a facial feature by diffing fg_rgb vs bg_rgb inside `zone`, returning normalized rect."""
    h, w, _ = fg_rgb.shape
    zx0, zy0, zx1, zy1 = zone
    sub_fg = fg_rgb[zy0:zy1, zx0:zx1]
    sub_bg = bg_rgb[zy0:zy1, zx0:zx1]
    diff = np.linalg.norm(sub_fg - sub_bg, axis=-1)
    alpha = np.clip((diff - diff_low) / (diff_high - diff_low), 0.0, 1.0) * 255.0

    ys, xs = np.where(alpha > 18.0)
    if len(xs) == 0:
        Image.new("RGBA", (16, 16), (0, 0, 0, 0)).save(out_path)
        return [zx0 / w, zy0 / h, zx1 / w, zy1 / h]

    lx0 = max(0, int(xs.min()) - pad)
    ly0 = max(0, int(ys.min()) - pad)
    lx1 = min(zx1 - zx0, int(xs.max()) + pad + 1)
    ly1 = min(zy1 - zy0, int(ys.max()) + pad + 1)

    patch_rgb = sub_fg[ly0:ly1, lx0:lx1]
    patch_a = alpha[ly0:ly1, lx0:lx1]
    rgba = np.dstack([patch_rgb, patch_a]).clip(0, 255).astype(np.uint8)
    Image.fromarray(rgba, mode="RGBA").save(out_path)

    gx0, gy0 = zx0 + lx0, zy0 + ly0
    gx1, gy1 = zx0 + lx1, zy0 + ly1
    return [round(gx0 / w, 5), round(gy0 / h, 5), round(gx1 / w, 5), round(gy1 / h, 5)]


def extract_eye_parts(
    open_rgb: np.ndarray,
    base_rgb: np.ndarray,
    zone: tuple[int, int, int, int],
    iris_out: Path,
    lashes_out: Path,
) -> dict:
    """
    From a clean unobstructed eye zone in `face_beauty_open`, extract:
    1) `eye_iris_*.png` (crisp amber-brown iris + pupil + highlights, NO skin/lashes)
    2) `eye_lashes_*.png` (real hand-drawn upper eyelashes, eyelid crease, lower lash)
    """
    h, w, _ = open_rgb.shape
    zx0, zy0, zx1, zy1 = zone
    sub_open = open_rgb[zy0:zy1, zx0:zx1]
    sub_base = base_rgb[zy0:zy1, zx0:zx1]

    diff = np.linalg.norm(sub_open - sub_base, axis=-1)
    lum = 0.299 * sub_open[:, :, 0] + 0.587 * sub_open[:, :, 1] + 0.114 * sub_open[:, :, 2]

    eye_ys, eye_xs = np.where(diff > 22.0)
    ex0, ey0, ex1, ey1 = int(eye_xs.min()), int(eye_ys.min()), int(eye_xs.max()), int(eye_ys.max())
    ecx = (ex0 + ex1) * 0.5
    ecy = ey0 + (ey1 - ey0) * 0.54

    zh, zw = diff.shape
    yy, xx = np.mgrid[0:zh, 0:zw]
    near_center = (np.abs(xx - ecx) < (ex1 - ex0) * 0.34) & (yy > ey0 + (ey1 - ey0) * 0.22) & (yy < ey1 - 2)
    iris_mask = near_center & (diff > 24.0) & (lum < 165.0)
    iys, ixs = np.where(iris_mask)
    icx = float(ixs.mean()) if len(ixs) else ecx
    icy = float(iys.mean()) if len(iys) else ecy
    irx = max(10.0, (float(ixs.max() - ixs.min()) * 0.52) if len(ixs) else (ex1 - ex0) * 0.28)
    iry = max(11.0, (float(iys.max() - iys.min()) * 0.52) if len(iys) else (ey1 - ey0) * 0.36)

    pad_i = 3
    ix0 = max(0, int(round(icx - irx)) - pad_i)
    iy0 = max(0, int(round(icy - iry)) - pad_i)
    ix1 = min(zw, int(round(icx + irx)) + pad_i + 1)
    iy1 = min(zh, int(round(icy + iry)) + pad_i + 1)
    iyy, ixx = np.mgrid[iy0:iy1, ix0:ix1]
    dist_i = np.sqrt(((ixx - icx) / irx) ** 2 + ((iyy - icy) / iry) ** 2)
    iris_alpha = np.clip((1.03 - dist_i) / 0.10, 0.0, 1.0) * 255.0
    iris_rgba = np.dstack([sub_open[iy0:iy1, ix0:ix1], iris_alpha]).clip(0, 255).astype(np.uint8)
    Image.fromarray(iris_rgba, mode="RGBA").save(iris_out)

    lash_alpha = np.clip((diff - 16.0) / 42.0, 0.0, 1.0)
    sclera_rx = (ex1 - ex0) * 0.44
    sclera_ry = (ey1 - ey0) * 0.36
    dist_sclera = np.sqrt(((xx - ecx) / max(sclera_rx, 1.0)) ** 2 + ((yy - (ey0 + (ey1 - ey0) * 0.58)) / max(sclera_ry, 1.0)) ** 2)
    is_interior = (dist_sclera < 0.88) & (yy > ey0 + (ey1 - ey0) * 0.32)
    is_sclera_white = (lum > 205.0) & (dist_sclera < 1.05)
    is_iris_core = (np.sqrt(((xx - icx) / (irx * 0.96)) ** 2 + ((yy - icy) / (iry * 0.96)) ** 2) < 1.0) & (yy > ey0 + (ey1 - ey0) * 0.30)
    lash_alpha = np.where(is_sclera_white | is_iris_core | (is_interior & (lum > 110.0)), 0.0, lash_alpha) * 255.0

    pad_l = 4
    lx0 = max(0, ex0 - pad_l)
    ly0 = max(0, ey0 - pad_l)
    lx1 = min(zw, ex1 + pad_l + 1)
    ly1 = min(zh, ey1 + pad_l + 1)
    lash_rgba = np.dstack([sub_open[ly0:ly1, lx0:lx1], lash_alpha[ly0:ly1, lx0:lx1]]).clip(0, 255).astype(np.uint8)
    Image.fromarray(lash_rgba, mode="RGBA").save(lashes_out)

    return {
        "cx": round((zx0 + ecx) / w, 5),
        "cy": round((zy0 + ecy) / h, 5),
        "rx": round((ex1 - ex0) * 0.42 / w, 5),
        "ry": round((ey1 - ey0) * 0.34 / h, 5),
        "irisRx": round(irx / w, 5),
        "irisRy": round(iry / h, 5),
        "lashRect": [round((zx0 + lx0) / w, 5), round((zy0 + ly0) / h, 5), round((zx0 + lx1) / w, 5), round((zy0 + ly1) / h, 5)],
    }


def main() -> None:
    master_rgb = load_rgb(RAW_DIR / "master.jpg")
    h, w, _ = master_rgb.shape
    target_size = (w, h)
    print(f"Master resolution: {w}x{h}")

    extracted: dict[str, Image.Image] = {}
    bboxes: dict[str, list[float]] = {}

    for name, key_holes in (("back_hair", True), ("body_base", False), ("face_base", True), ("bangs_hair", True)):
        rgb = load_rgb(RAW_DIR / f"{name}.jpg", target_size=target_size)
        rgba = chroma_key_rgba(rgb, key_interior_holes=key_holes)
        rgba.save(PARTS_DIR / f"{name}.png")
        extracted[name] = rgba
        x0, y0, x1, y1 = bbox_from_alpha(rgba)
        bboxes[name] = [x0 / w, y0 / h, x1 / w, y1 / h]

    glasses_rgba = extract_glasses_unmixed(load_rgb(RAW_DIR / "glasses.jpg", target_size=target_size))
    glasses_rgba.save(PARTS_DIR / "glasses.png")
    extracted["glasses"] = glasses_rgba
    gx0, gy0, gx1, gy1 = bbox_from_alpha(glasses_rgba, thresh=10)
    bboxes["glasses"] = [gx0 / w, gy0 / h, gx1 / w, gy1 / h]

    hat_rgba = extract_hat_unmixed(load_rgb(RAW_DIR / "hat_fascinator.jpg", target_size=target_size))
    hat_rgba.save(PARTS_DIR / "hat_fascinator.png")
    extracted["hat_fascinator"] = hat_rgba
    hx0, hy0, hx1, hy1 = bbox_from_alpha(hat_rgba, thresh=10)
    bboxes["hat_fascinator"] = [hx0 / w, hy0 / h, hx1 / w, hy1 / h]

    base_rgb = load_rgb(RAW_DIR / "face_base.jpg", target_size=target_size)
    open_rgb = align_head_image(load_rgb(RAW_DIR / "face_beauty_open.jpg", target_size=target_size), extracted["face_base"])
    closed_rgb = align_head_image(load_rgb(RAW_DIR / "face_beauty_closed.jpg", target_size=target_size), extracted["face_base"])

    fx0, fy0, fx1, fy1 = bbox_from_alpha(extracted["face_base"])
    fw, fh = fx1 - fx0, fy1 - fy0

    def zone(rx0: float, ry0: float, rx1: float, ry1: float) -> tuple[int, int, int, int]:
        return (int(fx0 + rx0 * fw), int(fy0 + ry0 * fh), int(fx0 + rx1 * fw), int(fy0 + ry1 * fh))

    eye_l = extract_eye_parts(open_rgb, base_rgb, zone(0.10, 0.50, 0.45, 0.72), PARTS_DIR / "eye_iris_l.png", PARTS_DIR / "eye_lashes_l.png")
    eye_r = extract_eye_parts(open_rgb, base_rgb, zone(0.55, 0.50, 0.90, 0.72), PARTS_DIR / "eye_iris_r.png", PARTS_DIR / "eye_lashes_r.png")

    closed_l_rect = save_diff_sprite(closed_rgb, base_rgb, zone(0.10, 0.50, 0.45, 0.72), PARTS_DIR / "eye_closed_l.png")
    closed_r_rect = save_diff_sprite(closed_rgb, base_rgb, zone(0.55, 0.50, 0.90, 0.72), PARTS_DIR / "eye_closed_r.png")
    brow_l_rect = save_diff_sprite(open_rgb, base_rgb, zone(0.09, 0.36, 0.44, 0.51), PARTS_DIR / "brow_l.png")
    brow_r_rect = save_diff_sprite(open_rgb, base_rgb, zone(0.56, 0.36, 0.91, 0.51), PARTS_DIR / "brow_r.png")
    mouth_rect = save_diff_sprite(open_rgb, base_rgb, zone(0.35, 0.79, 0.65, 0.93), PARTS_DIR / "mouth_smile.png", diff_low=14.0, diff_high=40.0)

    head_cx = (fx0 + fx1) * 0.5
    rig_config = {
        "width": w,
        "height": h,
        "headPivot": [round(head_cx / w, 5), round((fy1 + 0.008 * h) / h, 5)],
        "headBBox": [round(v, 5) for v in bboxes["face_base"]],
        "landmarks": {
            "eyeL": {**eye_l, "closedRect": closed_l_rect},
            "eyeR": {**eye_r, "closedRect": closed_r_rect},
            "browL": {"rect": brow_l_rect},
            "browR": {"rect": brow_r_rect},
            "mouth": {
                "rect": mouth_rect,
                "cx": round((mouth_rect[0] + mouth_rect[2]) * 0.5, 5),
                "cy": round((mouth_rect[1] + mouth_rect[3]) * 0.5, 5),
                "w": round(mouth_rect[2] - mouth_rect[0], 5),
            },
            "blushL": {"cx": round(eye_l["cx"] - 0.008, 5), "cy": round(eye_l["cy"] + 0.022, 5), "rx": 0.026, "ry": 0.008},
            "blushR": {"cx": round(eye_r["cx"] + 0.008, 5), "cy": round(eye_r["cy"] + 0.022, 5), "rx": 0.026, "ry": 0.008},
        },
        "layers": [
            {"id": "back_hair", "file": "assets/parts/back_hair.png", "label": "Back Hair", "z": 0, "depth": -0.55, "bbox": bboxes["back_hair"]},
            {"id": "body_base", "file": "assets/parts/body_base.png", "label": "Body & Dress", "z": 1, "depth": 0.0, "bbox": bboxes["body_base"]},
            {"id": "face_base", "file": "assets/parts/face_base.png", "label": "Face", "z": 2, "depth": 0.25, "bbox": bboxes["face_base"]},
            {"id": "face_features", "file": None, "label": "Eyes & Mouth", "z": 3, "depth": 0.42, "bbox": bboxes["face_base"]},
            {"id": "bangs_hair", "file": "assets/parts/bangs_hair.png", "label": "Bangs", "z": 4, "depth": 0.62, "bbox": bboxes["bangs_hair"]},
            {"id": "glasses", "file": "assets/parts/glasses.png", "label": "Glasses", "z": 5, "depth": 0.72, "bbox": bboxes["glasses"]},
            {"id": "hat_fascinator", "file": "assets/parts/hat_fascinator.png", "label": "Hat & Veil", "z": 6, "depth": 0.58, "bbox": bboxes["hat_fascinator"]},
        ],
    }

    (PARTS_DIR / "rig_config.json").write_text(json.dumps(rig_config, indent=2), encoding="utf-8")

    comp = Image.new("RGBA", (w, h), (22, 27, 38, 255))
    comp = Image.alpha_composite(comp, extracted["back_hair"])
    comp = Image.alpha_composite(comp, extracted["body_base"])
    comp = Image.alpha_composite(comp, extracted["face_base"])

    draw = ImageDraw.Draw(comp)
    for side_key, suffix in (("eyeL", "l"), ("eyeR", "r")):
        ed = rig_config["landmarks"][side_key]
        ecx, ecy = ed["cx"] * w, ed["cy"] * h
        erx, ery = ed["rx"] * w, ed["ry"] * h
        draw.ellipse((ecx - erx, ecy - ery, ecx + erx, ecy + ery), fill=(253, 249, 247, 255))
        iris = Image.open(PARTS_DIR / f"eye_iris_{suffix}.png")
        iw, ih = iris.size
        comp.paste(iris, (int(round(ecx - iw / 2)), int(round(ecy - ih / 2))), iris)
        lashes = Image.open(PARTS_DIR / f"eye_lashes_{suffix}.png")
        lx0, ly0 = int(round(ed["lashRect"][0] * w)), int(round(ed["lashRect"][1] * h))
        comp.paste(lashes, (lx0, ly0), lashes)

    for sprite_name, rect in (
        ("brow_l.png", brow_l_rect),
        ("brow_r.png", brow_r_rect),
        ("mouth_smile.png", mouth_rect),
    ):
        sp = Image.open(PARTS_DIR / sprite_name)
        comp.paste(sp, (int(round(rect[0] * w)), int(round(rect[1] * h))), sp)

    comp = Image.alpha_composite(comp, extracted["bangs_hair"])
    comp = Image.alpha_composite(comp, extracted["glasses"])
    comp = Image.alpha_composite(comp, extracted["hat_fascinator"])
    comp.save(PARTS_DIR / "_composite_preview.png")

    cx0, cy0 = max(0, int(w * 0.30)), max(0, int(h * 0.02))
    cx1, cy1 = min(w, int(w * 0.70)), min(h, int(h * 0.35))
    closeup = comp.crop((cx0, cy0, cx1, cy1)).resize(((cx1 - cx0) * 2, (cy1 - cy0) * 2), Image.Resampling.LANCZOS)
    closeup.save(PARTS_DIR / "_face_closeup_preview.png")
    print("Saved all upgraded parts and _face_closeup_preview.png")


if __name__ == "__main__":
    main()
