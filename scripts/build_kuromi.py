import json
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "assets" / "kuromi" / "raw"
PARTS_DIR = ROOT / "assets" / "kuromi" / "parts"
PARTS_DIR.mkdir(parents=True, exist_ok=True)


def load_rgb(path: Path, target_size: tuple[int, int] | None = None) -> np.ndarray:
    im = Image.open(path).convert("RGB")
    if target_size is not None and im.size != target_size:
        im = im.resize(target_size, Image.Resampling.LANCZOS)
    return np.asarray(im, dtype=np.float32)


def dilate(mask: np.ndarray, r: int = 2) -> np.ndarray:
    h, w = mask.shape
    out = mask.copy()
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            if dy == 0 and dx == 0:
                continue
            y0s, y1s = max(0, -dy), min(h, h - dy)
            x0s, x1s = max(0, -dx), min(w, w - dx)
            y0d, y1d = max(0, dy), min(h, h + dy)
            x0d, x1d = max(0, dx), min(w, w + dx)
            out[y0d:y1d, x0d:x1d] |= mask[y0s:y1s, x0s:x1s]
    return out


def flood_fill_exterior(mask: np.ndarray) -> np.ndarray:
    h, w = mask.shape
    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if mask[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if mask[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not visited[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))
    return visited


def chroma_key_rgba(rgb: np.ndarray, key_interior_holes: bool = False) -> Image.Image:
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    max_rb = np.maximum(r, b)
    g_excess = g - max_rb
    is_chroma = (g_excess > 42.0) & (g > 115.0)
    bg_region = is_chroma if key_interior_holes else (flood_fill_exterior(is_chroma) | ((g_excess > 90.0) & (g > 170.0)))

    edge_band = dilate(bg_region, 3) & (~bg_region)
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


def bbox_from_alpha(im: Image.Image, thresh: int = 20) -> list[float]:
    arr = np.asarray(im)[:, :, 3]
    ys, xs = np.where(arr > thresh)
    if len(xs) == 0:
        return [0.0, 0.0, 1.0, 1.0]
    h, w = arr.shape
    return [int(xs.min()) / w, int(ys.min()) / h, int(xs.max()) / w, int(ys.max()) / h]


def align_head_image(src_rgb: np.ndarray, ref_face_rgba: Image.Image) -> np.ndarray:
    src_rgba = chroma_key_rgba(src_rgb, key_interior_holes=True)
    sx0, sy0, sx1, sy1 = [int(round(v * d)) for v, d in zip(bbox_from_alpha(src_rgba), (src_rgba.width, src_rgba.height, src_rgba.width, src_rgba.height))]
    rx0, ry0, rx1, ry1 = [int(round(v * d)) for v, d in zip(bbox_from_alpha(ref_face_rgba), (ref_face_rgba.width, ref_face_rgba.height, ref_face_rgba.width, ref_face_rgba.height))]
    dx = int(round((rx0 + rx1) * 0.5 - (sx0 + sx1) * 0.5))
    dy = int(round((ry0 + ry1) * 0.5 - (sy0 + sy1) * 0.5))
    if abs(dx) <= 1 and abs(dy) <= 1:
        return src_rgb
    print(f"Aligning Kuromi face layer by dx={dx}, dy={dy}")
    im = Image.fromarray(src_rgb.astype(np.uint8), mode="RGB")
    shifted = Image.new("RGB", im.size, (0, 255, 0))
    shifted.paste(im, (dx, dy))
    return np.asarray(shifted, dtype=np.float32)


def save_diff_sprite(fg_rgb: np.ndarray, bg_rgb: np.ndarray, zone: tuple[int, int, int, int], out_path: Path, diff_low: float = 16.0, diff_high: float = 48.0, pad: int = 4) -> list[float]:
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
    rgba = np.dstack([sub_fg[ly0:ly1, lx0:lx1], alpha[ly0:ly1, lx0:lx1]]).clip(0, 255).astype(np.uint8)
    Image.fromarray(rgba, mode="RGBA").save(out_path)
    return [round((zx0 + lx0) / w, 5), round((zy0 + ly0) / h, 5), round((zx0 + lx1) / w, 5), round((zy0 + ly1) / h, 5)]


def extract_eye_parts(open_rgb: np.ndarray, base_rgb: np.ndarray, zone: tuple[int, int, int, int], iris_out: Path, lashes_out: Path) -> dict:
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
    lx0, ly0 = max(0, ex0 - pad_l), max(0, ey0 - pad_l)
    lx1, ly1 = min(zw, ex1 + pad_l + 1), min(zh, ey1 + pad_l + 1)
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


def row_runs(mask_1d: np.ndarray) -> list[tuple[int, int]]:
    edges = np.diff(np.concatenate([[0], mask_1d.astype(np.int8), [0]]))
    return list(zip(np.where(edges == 1)[0].tolist(), np.where(edges == -1)[0].tolist()))


def largest_cc(mask: np.ndarray) -> np.ndarray:
    h, w = mask.shape
    visited = np.zeros((h, w), dtype=bool)
    best_comp = []
    for y0, x0 in zip(*np.where(mask)):
        if visited[y0, x0]:
            continue
        comp = []
        q = deque([(int(y0), int(x0))])
        visited[y0, x0] = True
        while q:
            cy, cx = q.popleft()
            comp.append((cy, cx))
            for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not visited[ny, nx]:
                    visited[ny, nx] = True
                    q.append((ny, nx))
        if len(comp) > len(best_comp):
            best_comp = comp
    out = np.zeros((h, w), dtype=bool)
    if best_comp:
        ys, xs = zip(*best_comp)
        out[ys, xs] = True
    return out


def extract_kuromi_arm(arr: np.ndarray, is_left: bool) -> tuple[Image.Image, np.ndarray, tuple[int, int]]:
    """
    Separate arm emerging from underneath the black short sleeve, tucking a clean
    warm-peach rounded shoulder cap inside the sleeve cuff.
    """
    h, w, _ = arr.shape
    a = arr[:, :, 3]
    r = arr[:, :, 0].astype(np.float32)
    g = arr[:, :, 1].astype(np.float32)
    b = arr[:, :, 2].astype(np.float32)
    lum = 0.299 * r + 0.587 * g + 0.114 * b

    # Warm fair-peach skin (excludes black t-shirt lum < 95 and lavender skirt b > g + 15)
    is_skin = (a > 60) & (r > 180) & (g > 130) & ((r - b) > 25) & (r > g)
    is_black_sleeve = (a > 60) & (lum < 95)

    mask = np.zeros((h, w), dtype=bool)
    for y in range(470, 690):
        runs = row_runs(a[y] > 12)
        dress_run = next((rn for rn in runs if rn[0] <= 432 <= rn[1]), None)
        if dress_run is None:
            continue
        sd, ed = dress_run
        if is_left:
            # Outer run to the left of torso/skirt, OR skin below black sleeve
            if any(rn[1] < sd - 2 and rn[0] < 310 for rn in runs):
                mask[y, 130 : sd - 1] = a[y, 130 : sd - 1] > 12
            else:
                sxs = np.where(is_skin[y, 240:320])[0] + 240
                if len(sxs):
                    mask[y, max(235, int(sxs.min()) - 3) : min(325, int(sxs.max()) + 3)] = (
                        (a[y, max(235, int(sxs.min()) - 3) : min(325, int(sxs.max()) + 3)] > 12)
                        & (~is_black_sleeve[y, max(235, int(sxs.min()) - 3) : min(325, int(sxs.max()) + 3)])
                    )
        else:
            if any(rn[0] > ed + 2 and rn[1] > 554 for rn in runs):
                mask[y, ed + 1 : 735] = a[y, ed + 1 : 735] > 12
            else:
                sxs = np.where(is_skin[y, 544:625])[0] + 544
                if len(sxs):
                    mask[y, max(540, int(sxs.min()) - 3) : min(630, int(sxs.max()) + 3)] = (
                        (a[y, max(540, int(sxs.min()) - 3) : min(630, int(sxs.max()) + 3)] > 12)
                        & (~is_black_sleeve[y, max(540, int(sxs.min()) - 3) : min(630, int(sxs.max()) + 3)])
                    )

    mask = largest_cc(mask)
    ys_s, xs_s = np.where(mask & is_skin)
    top_y = int(ys_s.min())
    top_xs = xs_s[ys_s < top_y + 18]
    scx = int(round(float(top_xs.mean())))
    # Place pivot tucked 18px up inside the black short sleeve!
    scy = top_y - 12

    sample_patch = arr[top_y + 10 : top_y + 30, scx - 10 : scx + 10]
    skin_px = sample_patch[sample_patch[:, :, 3] > 200][:, :3]
    cap_rgb = np.median(skin_px, axis=0).astype(np.uint8) if len(skin_px) else np.array([250, 212, 185], dtype=np.uint8)

    arm_arr = np.zeros_like(arr)
    arm_arr[mask] = arr[mask]
    arm_im = Image.fromarray(arm_arr, mode="RGBA")

    cap = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(cap)
    draw.ellipse(
        (scx - 18, scy - 16, scx + 18, top_y + 22),
        fill=(int(cap_rgb[0]), int(cap_rgb[1]), int(cap_rgb[2]), 255),
    )
    arm_im = Image.alpha_composite(cap, arm_im)
    return arm_im, mask, (scx, scy)


def extract_kuromi_leg(arr: np.ndarray, x0: int, x1: int, hem_y_map: np.ndarray) -> Image.Image:
    h, w, _ = arr.shape
    leg_mask = np.zeros((h, w), dtype=bool)
    for x in range(x0, x1):
        hy = int(hem_y_map[x])
        leg_mask[hy:, x] = arr[hy:, x, 3] > 15

    leg_arr = np.zeros_like(arr)
    leg_arr[leg_mask] = arr[leg_mask]
    for x in range(x0, x1):
        hy = int(hem_y_map[x])
        col_ys = np.where(leg_mask[hy : hy + 18, x])[0]
        if len(col_ys) == 0:
            continue
        sample_y = hy + int(col_ys[0]) + 2
        if sample_y < h:
            leg_arr[max(0, hy - 45) : hy, x] = leg_arr[sample_y, x]
    return Image.fromarray(leg_arr, mode="RGBA")


def main() -> None:
    master_rgb = load_rgb(RAW_DIR / "master.jpg")
    h, w, _ = master_rgb.shape
    target_size = (w, h)
    print(f"Kuromi Master resolution: {w}x{h}")

    extracted: dict[str, Image.Image] = {}
    for name, key_holes in (("back_hair", True), ("body_base", False), ("face_base", True), ("bangs_hair", True)):
        rgb = load_rgb(RAW_DIR / f"{name}.jpg", target_size=target_size)
        rgba = chroma_key_rgba(rgb, key_interior_holes=key_holes)
        rgba.save(PARTS_DIR / f"{name}.png")
        extracted[name] = rgba

    # Align and extract real facial features
    base_rgb = load_rgb(RAW_DIR / "face_base.jpg", target_size=target_size)
    open_rgb = align_head_image(load_rgb(RAW_DIR / "face_open.jpg", target_size=target_size), extracted["face_base"])
    closed_rgb = align_head_image(load_rgb(RAW_DIR / "face_closed.jpg", target_size=target_size), extracted["face_base"])

    fx0, fy0, fx1, fy1 = [int(round(v * d)) for v, d in zip(bbox_from_alpha(extracted["face_base"]), (w, h, w, h))]
    fw, fh = fx1 - fx0, fy1 - fy0

    def zone(rx0: float, ry0: float, rx1: float, ry1: float) -> tuple[int, int, int, int]:
        return (int(fx0 + rx0 * fw), int(fy0 + ry0 * fh), int(fx0 + rx1 * fw), int(fy0 + ry1 * fh))

    eye_l = extract_eye_parts(open_rgb, base_rgb, zone(0.17, 0.45, 0.46, 0.68), PARTS_DIR / "eye_iris_l.png", PARTS_DIR / "eye_lashes_l.png")
    eye_r = extract_eye_parts(open_rgb, base_rgb, zone(0.54, 0.45, 0.83, 0.68), PARTS_DIR / "eye_iris_r.png", PARTS_DIR / "eye_lashes_r.png")
    closed_l_rect = save_diff_sprite(closed_rgb, base_rgb, zone(0.17, 0.45, 0.46, 0.68), PARTS_DIR / "eye_closed_l.png")
    closed_r_rect = save_diff_sprite(closed_rgb, base_rgb, zone(0.54, 0.45, 0.83, 0.68), PARTS_DIR / "eye_closed_r.png")
    brow_l_rect = save_diff_sprite(open_rgb, base_rgb, zone(0.11, 0.31, 0.45, 0.46), PARTS_DIR / "brow_l.png")
    brow_r_rect = save_diff_sprite(open_rgb, base_rgb, zone(0.55, 0.31, 0.89, 0.46), PARTS_DIR / "brow_r.png")
    mouth_rect = save_diff_sprite(open_rgb, base_rgb, zone(0.35, 0.74, 0.65, 0.90), PARTS_DIR / "mouth_smile.png", diff_low=14.0, diff_high=40.0)

    # Separate arms & legs from body_base
    body_arr = np.asarray(extracted["body_base"]).copy()
    arm_l_im, arm_l_mask, pivot_l = extract_kuromi_arm(body_arr, is_left=True)
    arm_r_im, arm_r_mask, pivot_r = extract_kuromi_arm(body_arr, is_left=False)
    arm_l_im.save(PARTS_DIR / "arm_l.png")
    arm_r_im.save(PARTS_DIR / "arm_r.png")

    # Detect lavender tutu skirt hem (y in [805, 845]) across leg columns
    r_f, g_f, b_f, a_f = body_arr[:, :, 0].astype(np.float32), body_arr[:, :, 1].astype(np.float32), body_arr[:, :, 2].astype(np.float32), body_arr[:, :, 3]
    is_skirt_lavender = (a_f > 100) & ((b_f - g_f) > 8)
    hem_y = np.full(w, 828, dtype=int)
    for x in range(320, 545):
        ys = np.where(is_skirt_lavender[795:850, x])[0]
        if len(ys):
            hem_y[x] = 795 + int(ys.max()) + 2

    leg_l_im = extract_kuromi_leg(body_arr, 320, 430, hem_y)
    leg_r_im = extract_kuromi_leg(body_arr, 434, 545, hem_y)
    leg_l_im.save(PARTS_DIR / "leg_l.png")
    leg_r_im.save(PARTS_DIR / "leg_r.png")

    # Erase arms + lower legs from torso/dress (scope black sleeve protection strictly to y < 515!)
    torso_arr = body_arr.copy()
    torso_arr[arm_l_mask | arm_r_mask, 3] = 0
    lum = 0.299 * r_f + 0.587 * g_f + 0.114 * b_f
    black_sleeve_protected = np.zeros((h, w), dtype=bool)
    black_sleeve_protected[:515, :] = (a_f[:515, :] > 60) & (lum[:515, :] < 95)
    erase_arms = dilate(arm_l_mask | arm_r_mask, 2) & (~black_sleeve_protected)
    torso_arr[erase_arms, 3] = 0
    for x in range(320, 430):
        torso_arr[hem_y[x] + 1 :, x, 3] = 0
    for x in range(434, 545):
        torso_arr[hem_y[x] + 1 :, x, 3] = 0
    torso_im = Image.fromarray(torso_arr, mode="RGBA")
    torso_im.save(PARTS_DIR / "body_base.png")

    bys, _ = np.where(a_f > 20)
    feet_y = int(bys.max())
    head_cx = (fx0 + fx1) * 0.5

    rig_config = {
        "width": w,
        "height": h,
        "basePath": "assets/kuromi/parts",
        "headPivot": [round(head_cx / w, 5), round((fy1 + 0.008 * h) / h, 5)],
        "headBBox": [round(v, 5) for v in bbox_from_alpha(extracted["face_base"])],
        "feetY": round(feet_y / h, 5),
        "armPivotL": [round(pivot_l[0] / w, 5), round(pivot_l[1] / h, 5)],
        "armPivotR": [round(pivot_r[0] / w, 5), round(pivot_r[1] / h, 5)],
        "legPivotL": [0.435, 0.705],
        "legPivotR": [0.565, 0.705],
        "skirtBand": [0.45, 0.725],
        "armLen": 0.20,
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
            "blushL": {"cx": round(eye_l["cx"] - 0.006, 5), "cy": round(eye_l["cy"] + 0.024, 5), "rx": 0.026, "ry": 0.008},
            "blushR": {"cx": round(eye_r["cx"] + 0.006, 5), "cy": round(eye_r["cy"] + 0.024, 5), "rx": 0.026, "ry": 0.008},
        },
        "layers": [
            {"id": "back_hair", "file": "assets/kuromi/parts/back_hair.png", "label": "Back Hair", "z": 0, "depth": -0.55, "bbox": bbox_from_alpha(extracted["back_hair"])},
            {"id": "leg_l", "file": "assets/kuromi/parts/leg_l.png", "label": "Left Leg", "z": 1, "depth": 0.0, "bbox": bbox_from_alpha(leg_l_im)},
            {"id": "leg_r", "file": "assets/kuromi/parts/leg_r.png", "label": "Right Leg", "z": 2, "depth": 0.0, "bbox": bbox_from_alpha(leg_r_im)},
            {"id": "arm_l", "file": "assets/kuromi/parts/arm_l.png", "label": "Left Arm", "z": 3, "depth": 0.05, "bbox": bbox_from_alpha(arm_l_im)},
            {"id": "arm_r", "file": "assets/kuromi/parts/arm_r.png", "label": "Right Arm", "z": 4, "depth": 0.05, "bbox": bbox_from_alpha(arm_r_im)},
            {"id": "body_base", "file": "assets/kuromi/parts/body_base.png", "label": "Torso & Dress", "z": 5, "depth": 0.0, "bbox": bbox_from_alpha(torso_im)},
            {"id": "face_base", "file": "assets/kuromi/parts/face_base.png", "label": "Face", "z": 6, "depth": 0.25, "bbox": bbox_from_alpha(extracted["face_base"])},
            {"id": "face_features", "file": None, "label": "Eyes & Mouth", "z": 7, "depth": 0.42, "bbox": bbox_from_alpha(extracted["face_base"])},
            {"id": "bangs_hair", "file": "assets/kuromi/parts/bangs_hair.png", "label": "Bangs", "z": 8, "depth": 0.62, "bbox": bbox_from_alpha(extracted["bangs_hair"])},
        ],
    }

    (PARTS_DIR / "rig_config.json").write_text(json.dumps(rig_config, indent=2), encoding="utf-8")

    # 1. Close-up face composite preview
    comp = Image.new("RGBA", (w, h), (22, 27, 38, 255))
    comp = Image.alpha_composite(comp, extracted["back_hair"])
    comp = Image.alpha_composite(comp, leg_l_im)
    comp = Image.alpha_composite(comp, leg_r_im)
    comp = Image.alpha_composite(comp, arm_l_im)
    comp = Image.alpha_composite(comp, arm_r_im)
    comp = Image.alpha_composite(comp, torso_im)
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
    for sname, rect in (("brow_l.png", brow_l_rect), ("brow_r.png", brow_r_rect), ("mouth_smile.png", mouth_rect)):
        sp = Image.open(PARTS_DIR / sname)
        comp.paste(sp, (int(round(rect[0] * w)), int(round(rect[1] * h))), sp)
    comp = Image.alpha_composite(comp, extracted["bangs_hair"])

    cx0, cy0 = max(0, int(w * 0.28)), max(0, int(h * 0.05))
    cx1, cy1 = min(w, int(w * 0.72)), min(h, int(h * 0.36))
    comp.crop((cx0, cy0, cx1, cy1)).resize(((cx1 - cx0) * 2, (cy1 - cy0) * 2), Image.Resampling.LANCZOS).save(PARTS_DIR / "_kuromi_closeup.png")

    # 2. 4-panel stress test (Rest, Wave, Cheer, Shy)
    poses = [(0, 0), (10, 120), (130, 130), (-18, -18)]
    stress = Image.new("RGBA", (w * 4, h), (22, 27, 38, 255))
    for idx, (ang_l, ang_r) in enumerate(poses):
        p = Image.new("RGBA", (w, h), (22, 27, 38, 255))
        p = Image.alpha_composite(p, extracted["back_hair"])
        p = Image.alpha_composite(p, leg_l_im)
        p = Image.alpha_composite(p, leg_r_im)
        al = arm_l_im.rotate(-ang_l, resample=Image.Resampling.BICUBIC, center=pivot_l)
        ar = arm_r_im.rotate(ang_r, resample=Image.Resampling.BICUBIC, center=pivot_r)
        p = Image.alpha_composite(p, al)
        p = Image.alpha_composite(p, ar)
        p = Image.alpha_composite(p, torso_im)
        p = Image.alpha_composite(p, extracted["face_base"])
        p = Image.alpha_composite(p, extracted["bangs_hair"])
        stress.paste(p, (idx * w, 0))
    stress.resize((w * 2, h // 2), Image.Resampling.LANCZOS).save(PARTS_DIR / "_kuromi_stress_test.png")
    print(f"Done! armPivotL={pivot_l}, armPivotR={pivot_r}, feetY={feet_y}")


if __name__ == "__main__":
    main()
