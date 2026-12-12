import json
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
PARTS_DIR = ROOT / "assets" / "parts"
REF_PATH = Path(
    r"C:\Users\lkula\.gemini\antigravity\brain\a7e49282-62dd-44a9-8daf-29513008a513\.user_uploaded\media_1796877824076_c74b63e9.jpg"
)

H_ORIG = 1152
H_FULL = 1392
W_FULL = 864


def flood_fill_white_bg(rgb: np.ndarray) -> np.ndarray:
    """Flood-fill exterior white background from crop borders."""
    h, w, _ = rgb.shape
    cmin = rgb.min(axis=-1)
    cmax = rgb.max(axis=-1)
    is_bg = (cmin > 236) & ((cmax - cmin) < 20)

    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if is_bg[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if is_bg[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and is_bg[ny, nx] and not visited[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))
    return visited


def find_leg_span(alpha_row: np.ndarray) -> tuple[float, float]:
    xs = np.where(alpha_row > 40)[0]
    if len(xs) == 0:
        return (0.0, 0.0)
    return (float(xs.min() + xs.max()) * 0.5, float(xs.max() - xs.min()))


def scale_rect_y(rect: list[float], factor: float) -> list[float]:
    return [rect[0], round(rect[1] * factor, 5), rect[2], round(rect[3] * factor, 5)]


def main() -> None:
    backup_body = PARTS_DIR / "_body_1152_backup.png"
    body_path = PARTS_DIR / "body_base.png"
    body_cur = Image.open(body_path).convert("RGBA")
    if body_cur.height == H_ORIG:
        body_cur.save(backup_body)
    body_orig = Image.open(backup_body).convert("RGBA")

    # Sample exact tights color at y=1142 of body_orig (excluding dark outer outlines)
    orig_arr = np.asarray(body_orig, dtype=np.float32)
    row1142 = orig_arr[1142]
    tights_px = row1142[(row1142[:, 3] > 240) & (row1142[:, :3].min(axis=-1) > 175)]
    target_tint = np.median(tights_px[:, :3], axis=0) if len(tights_px) else np.array([216.0, 206.0, 224.0])

    ref = Image.open(REF_PATH).convert("RGB")
    ref_arr = np.asarray(ref)
    crop_l_rgb = ref_arr[402:502, 120:194]
    crop_r_rgb = ref_arr[402:502, 194:270]

    # Measure ref leg width at row 18
    bg_l0 = flood_fill_white_bg(crop_l_rgb)
    bg_r0 = flood_fill_white_bg(crop_r_rgb)
    _, ref_lw = find_leg_span(np.where(bg_l0[18], 0, 255))
    _, ref_rw = find_leg_span(np.where(bg_r0[18], 0, 255))

    ba_orig = orig_arr[:, :, 3]
    lx_xs = np.where(ba_orig[1138, :432] > 40)[0]
    rx_xs = np.where(ba_orig[1138, 432:] > 40)[0] + 432
    body_lcx, body_lw = float(lx_xs.min() + lx_xs.max()) * 0.5, float(lx_xs.max() - lx_xs.min())
    body_rcx, body_rw = float(rx_xs.min() + rx_xs.max()) * 0.5, float(rx_xs.max() - rx_xs.min())

    scale = ((body_lw / max(ref_lw, 1.0)) + (body_rw / max(ref_rw, 1.0))) * 0.5
    print(f"Scale={scale:.3f} | Tights target tint={target_tint.round(1)}")

    def build_smooth_leg(crop_rgb: np.ndarray) -> Image.Image:
        # 1. Upscale RGB cleanly first
        h0, w0, _ = crop_rgb.shape
        nw, nh = int(round(w0 * scale)), int(round(h0 * scale))
        up_rgb_im = Image.fromarray(crop_rgb, "RGB").resize((nw, nh), Image.Resampling.LANCZOS)
        up_rgb = np.asarray(up_rgb_im, dtype=np.float32)

        # 2. Upscale binary interior mask and smooth contour to eliminate stair-steps
        bg0 = flood_fill_white_bg(crop_rgb)
        fg_mask_im = Image.fromarray(np.where(bg0, 0, 255).astype(np.uint8), "L")
        fg_up = fg_mask_im.resize((nw, nh), Image.Resampling.BILINEAR).filter(ImageFilter.GaussianBlur(radius=1.8))
        fg_arr = np.asarray(fg_up, dtype=np.float32)
        # Crisp anti-aliased alpha curve
        alpha = np.clip((fg_arr - 95.0) / 55.0, 0.0, 1.0) * 255.0

        # 3. Sharpen internal shoe details & match tights color
        sharp_im = up_rgb_im.filter(ImageFilter.UnsharpMask(radius=1.3, percent=140, threshold=3))
        s_arr = np.asarray(sharp_im, dtype=np.float32)
        lum = 0.299 * s_arr[:, :, 0] + 0.587 * s_arr[:, :, 1] + 0.114 * s_arr[:, :, 2]

        # Tights region (above sneakers: y < int(56 * scale)) -> match exact lavender-white tint of body_orig
        shoe_start_y = int(round(56 * scale))
        yy = np.arange(nh)[:, None]
        tights_zone = (yy < shoe_start_y) & (lum > 185.0)
        # Scale s_arr proportionally to target_tint so shading is preserved without white jump
        tint_ratio = target_tint / 245.0
        matched_tights = np.clip(s_arr * tint_ratio[None, None, :], 0, 255)
        tights_blend = np.clip((shoe_start_y - yy) / 14.0, 0.0, 1.0)
        s_arr = np.where(tights_zone[:, :, None], s_arr * (1.0 - tights_blend[:, :, None]) + matched_tights * tights_blend[:, :, None], s_arr)

        # 4. Crisp cel-shaded outline along outer silhouette (fg_arr between 85 and 185)
        outline_weight = np.clip(1.0 - np.abs(fg_arr - 135.0) / 48.0, 0.0, 1.0) * 0.85
        outline_col = np.array([56.0, 44.0, 50.0], dtype=np.float32)
        s_arr = s_arr * (1.0 - outline_weight[:, :, None]) + outline_col[None, None, :] * outline_weight[:, :, None]

        # Darken internal sneaker lineart slightly for crisp cel-shaded look
        internal_ink = (lum < 175.0) & (fg_arr > 170.0)
        s_arr = np.where(internal_ink[:, :, None], s_arr * 0.86, s_arr)

        rgba = np.dstack([s_arr, alpha]).clip(0, 255).astype(np.uint8)
        return Image.fromarray(rgba, mode="RGBA")

    up_l = build_smooth_leg(crop_l_rgb)
    up_r = build_smooth_leg(crop_r_rgb)

    y_top = int(round(1138 - 18 * scale))
    l_row = min(up_l.height - 1, int(round(18 * scale)))
    r_row = min(up_r.height - 1, int(round(18 * scale)))
    l_cx_up, _ = find_leg_span(np.asarray(up_l)[l_row, :, 3])
    r_cx_up, _ = find_leg_span(np.asarray(up_r)[r_row, :, 3])

    lower_canvas = Image.new("RGBA", (W_FULL, H_FULL), (0, 0, 0, 0))
    lower_canvas.paste(up_l, (int(round(body_lcx - l_cx_up)), y_top), up_l)
    lower_canvas.paste(up_r, (int(round(body_rcx - r_cx_up)), y_top), up_r)

    body_full_arr = np.zeros((H_FULL, W_FULL, 4), dtype=np.float32)
    low_arr = np.asarray(lower_canvas, dtype=np.float32)

    body_full_arr[:1126] = orig_arr[:1126]
    body_full_arr[1150:] = low_arr[1150:]

    for y in range(1126, 1150):
        t = (y - 1126) / (1150 - 1126)
        oa = orig_arr[y, :, 3:4] / 255.0
        la = low_arr[y, :, 3:4] / 255.0
        p_mix = orig_arr[y, :, :3] * oa * (1.0 - t) + low_arr[y, :, :3] * la * t
        a_mix = oa * (1.0 - t) + la * t
        rgb_mix = np.where(a_mix > 0.01, p_mix / np.maximum(a_mix, 0.01), 0.0)
        body_full_arr[y, :, :3] = rgb_mix
        body_full_arr[y, :, 3:4] = a_mix * 255.0

    body_full = Image.fromarray(np.clip(np.round(body_full_arr), 0, 255).astype(np.uint8), "RGBA")
    body_full.save(body_path)

    ba_full = np.asarray(body_full)[:, :, 3]
    bys, bxs = np.where(ba_full > 20)
    feet_y = int(bys.max())
    body_bbox = [int(bxs.min()) / W_FULL, int(bys.min()) / H_FULL, int(bxs.max()) / W_FULL, feet_y / H_FULL]

    for fname in ("back_hair.png", "face_base.png", "bangs_hair.png", "glasses.png", "hat_fascinator.png"):
        p = PARTS_DIR / fname
        backup_p = PARTS_DIR / f"_orig_1152_{fname}"
        im = Image.open(p).convert("RGBA")
        if im.height == H_ORIG:
            im.save(backup_p)
        src = Image.open(backup_p).convert("RGBA")
        padded = Image.new("RGBA", (W_FULL, H_FULL), (0, 0, 0, 0))
        padded.paste(src, (0, 0))
        padded.save(p)

    cfg_path = PARTS_DIR / "rig_config.json"
    backup_cfg = PARTS_DIR / "_orig_1152_rig_config.json"
    if not backup_cfg.exists():
        backup_cfg.write_text(cfg_path.read_text(encoding="utf-8"), encoding="utf-8")
    cfg = json.loads(backup_cfg.read_text(encoding="utf-8"))

    fy = H_ORIG / H_FULL
    cfg["width"] = W_FULL
    cfg["height"] = H_FULL
    cfg["feetY"] = round(feet_y / H_FULL, 5)
    cfg["headPivot"] = [cfg["headPivot"][0], round(cfg["headPivot"][1] * fy, 5)]
    cfg["headBBox"] = scale_rect_y(cfg["headBBox"], fy)

    lm = cfg["landmarks"]
    for ek in ("eyeL", "eyeR"):
        lm[ek]["cy"] = round(lm[ek]["cy"] * fy, 5)
        lm[ek]["ry"] = round(lm[ek]["ry"] * fy, 5)
        lm[ek]["irisRy"] = round(lm[ek]["irisRy"] * fy, 5)
        lm[ek]["lashRect"] = scale_rect_y(lm[ek]["lashRect"], fy)
        lm[ek]["closedRect"] = scale_rect_y(lm[ek]["closedRect"], fy)
    for bk in ("browL", "browR"):
        lm[bk]["rect"] = scale_rect_y(lm[bk]["rect"], fy)
    lm["mouth"]["rect"] = scale_rect_y(lm["mouth"]["rect"], fy)
    lm["mouth"]["cy"] = round(lm["mouth"]["cy"] * fy, 5)
    for blk in ("blushL", "blushR"):
        lm[blk]["cy"] = round(lm[blk]["cy"] * fy, 5)
        lm[blk]["ry"] = round(lm[blk]["ry"] * fy, 5)

    for layer in cfg["layers"]:
        if layer["id"] == "body_base":
            layer["bbox"] = body_bbox
        else:
            layer["bbox"] = scale_rect_y(layer["bbox"], fy)

    cfg_path.write_text(json.dumps(cfg, indent=2), encoding="utf-8")

    comp = Image.new("RGBA", (W_FULL, H_FULL), (22, 27, 38, 255))
    for lname in ("back_hair.png", "body_base.png", "face_base.png", "bangs_hair.png", "glasses.png", "hat_fascinator.png"):
        comp = Image.alpha_composite(comp, Image.open(PARTS_DIR / lname).convert("RGBA"))
    comp.save(PARTS_DIR / "_fullbody_preview.png")

    legs_crop = comp.crop((220, 1020, 644, 1380)).resize((848, 720), Image.Resampling.LANCZOS)
    legs_crop.save(PARTS_DIR / "_legs_closeup_preview.png")
    print("Saved smooth cel-shaded _fullbody_preview.png and _legs_closeup_preview.png")


if __name__ == "__main__":
    main()
