import json
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent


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


def chroma_key_rgba(rgb: np.ndarray) -> Image.Image:
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    max_rb = np.maximum(r, b)
    g_excess = g - max_rb
    is_chroma = (g_excess > 42.0) & (g > 115.0)
    bg_region = flood_fill_exterior(is_chroma) | ((g_excess > 90.0) & (g > 170.0))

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


def row_runs(mask_1d: np.ndarray) -> list[tuple[int, int]]:
    edges = np.diff(np.concatenate([[0], mask_1d.astype(np.int8), [0]]))
    return list(zip(np.where(edges == 1)[0].tolist(), np.where(edges == -1)[0].tolist()))


def erode(mask: np.ndarray, r: int = 2) -> np.ndarray:
    return ~dilate(~mask, r)


def flood_fill_mask(passable: np.ndarray, seeds: list[tuple[int, int]]) -> np.ndarray:
    h, w = passable.shape
    visited = np.zeros((h, w), dtype=bool)
    q = deque()
    for sy, sx in seeds:
        if 0 <= sy < h and 0 <= sx < w and passable[sy, sx] and not visited[sy, sx]:
            visited[sy, sx] = True
            q.append((sy, sx))
    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and passable[ny, nx] and not visited[ny, nx]:
                visited[ny, nx] = True
                q.append((ny, nx))
    return visited


def extract_arm_erase_mask(arr: np.ndarray, is_melon: bool) -> np.ndarray:
    """
    Flood-fill warm arm skin from known bare mid-arm bands so sleeve cuffs,
    collars, and waist bows stay 100% intact without ragged cuts or ghost chunks.
    """
    h, w, _ = arr.shape
    a = arr[:, :, 3]
    r = arr[:, :, 0].astype(np.float32)
    g = arr[:, :, 1].astype(np.float32)
    b = arr[:, :, 2].astype(np.float32)
    lum = 0.299 * r + 0.587 * g + 0.114 * b

    if is_melon:
        is_skin = (a > 40) & (r > 165) & (g > 110) & (r > g) & ((r - b) > 22) & ((g - b) >= 10)
        y_top, y_bot = 468, 710
        yy, xx = np.mgrid[0:h, 0:w]
        seed_l = (yy >= 520) & (yy <= 560) & (xx < 310) & is_skin
        seed_r = (yy >= 520) & (yy <= 560) & (xx > 554) & is_skin
    else:
        is_skin = (a > 40) & (r > 140) & (g > 80) & (r > g) & ((r - b) > 24) & ((g - b) >= 12)
        y_top, y_bot = 405, 860
        yy, xx = np.mgrid[0:h, 0:w]
        seed_l = (yy >= 530) & (yy <= 590) & (xx < 340) & is_skin
        seed_r = (yy >= 530) & (yy <= 590) & (xx > 524) & is_skin

    roi = np.zeros((h, w), dtype=bool)
    roi[y_top:y_bot, :] = True

    lys, lxs = np.where(seed_l)
    rys, rxs = np.where(seed_r)
    seeds = list(zip(lys.tolist(), lxs.tolist())) + list(zip(rys.tolist(), rxs.tolist()))
    skin_cc = flood_fill_mask(is_skin & roi, seeds)

    is_fabric = (a > 40) & (~is_skin) & (lum >= 125)
    fabric_protected = is_fabric | dilate(is_fabric, 1)
    arm_outline = dilate(skin_cc, 4) & (~skin_cc) & (~fabric_protected) & roi
    return skin_cc | arm_outline


def keep_largest_torso_cc(arr: np.ndarray) -> None:
    """Zero out any stray disconnected outline specks outside the main torso/dress."""
    mask = arr[:, :, 3] > 12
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
    keep = np.zeros((h, w), dtype=bool)
    if best_comp:
        ys, xs = zip(*best_comp)
        keep[ys, xs] = True
    arr[~keep, 3] = 0


def process_melon_outfit(raw_path: Path, out_path: Path) -> Image.Image:
    im = Image.open(raw_path).convert("RGB").resize((864, 1152), Image.Resampling.LANCZOS)
    rgba = chroma_key_rgba(np.asarray(im, dtype=np.float32))
    arr = np.asarray(rgba).copy()
    h, w, _ = arr.shape
    a = arr[:, :, 3]

    # Connected-component arm skin + outer outline removal (never eats pink puff sleeves)
    erase_arm = extract_arm_erase_mask(arr, is_melon=True)
    arr[erase_arm, 3] = 0

    # Also erase any separated outer arm/hand runs below y=495
    for y in range(495, 710):
        runs = row_runs(a[y] > 15)
        dress_run = next((rn for rn in runs if rn[0] <= 432 <= rn[1]), None)
        if dress_run:
            sd, ed = dress_run
            if any(rn[1] < sd - 2 and rn[0] < 310 for rn in runs):
                arr[y, :sd, 3] = 0
            if any(rn[0] > ed + 2 and rn[1] > 554 for rn in runs):
                arr[y, ed:, 3] = 0

    # Erase legs/feet below skirt hem (find lowest wide skirt row around y in [780, 860])
    hem_y = 828
    for y in range(780, 860):
        runs = row_runs(a[y] > 20)
        if any(rn[0] <= 432 <= rn[1] and (rn[1] - rn[0]) > 140 for rn in runs):
            hem_y = y
    arr[hem_y + 2 :, :, 3] = 0
    # Morphological whisker-trim in sleeve-exit zone (y in [470, 560], outer sleeves)
    thick_outfit = dilate(erode(arr[:, :, 3] > 40, 3), 4)
    whisker_zone = np.zeros((h, w), dtype=bool)
    whisker_zone[470:560, :322] = True
    whisker_zone[470:560, 542:] = True
    arr[whisker_zone & (~thick_outfit), 3] = 0
    keep_largest_torso_cc(arr)

    out_im = Image.fromarray(arr, mode="RGBA")
    out_im.save(out_path)
    return out_im


def process_mankaew_outfit(raw_path: Path, out_path: Path) -> Image.Image:
    im = Image.open(raw_path).convert("RGB").resize((864, 1152), Image.Resampling.LANCZOS)
    rgba = chroma_key_rgba(np.asarray(im, dtype=np.float32))
    padded = Image.new("RGBA", (864, 1392), (0, 0, 0, 0))
    padded.paste(rgba, (0, 0))
    arr = np.asarray(padded).copy()
    h, w, _ = arr.shape
    a = arr[:, :, 3]

    # Connected-component arm/shoulder skin + outer outline removal (keeps collar & waist bow intact)
    erase_arm = extract_arm_erase_mask(arr, is_melon=False)
    arr[erase_arm, 3] = 0

    # Erase separated outer arm/hand runs outside central dress run (y in [500, 860])
    for y in range(500, 860):
        runs = row_runs(a[y] > 15)
        dress_run = next((rn for rn in runs if rn[0] <= 432 <= rn[1]), None)
        if dress_run:
            sd, ed = dress_run
            if any(rn[1] < sd - 2 and rn[0] < 355 for rn in runs):
                arr[y, :sd, 3] = 0
            if any(rn[0] > ed + 2 and rn[1] > 525 for rn in runs):
                arr[y, ed:, 3] = 0

    # Erase lower tights below skirt hem (find lowest wide skirt row around y in [1030, 1105])
    hem_y = 1074
    for y in range(1030, 1105):
        runs = row_runs(a[y] > 20)
        if any(rn[0] <= 432 <= rn[1] and (rn[1] - rn[0]) > 180 for rn in runs):
            hem_y = y
    arr[hem_y + 2 :, :, 3] = 0
    keep_largest_torso_cc(arr)

    out_im = Image.fromarray(arr, mode="RGBA")
    out_im.save(out_path)
    return out_im


def composite_preview(cfg_path: Path, outfit_img: Image.Image) -> Image.Image:
    cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
    w, h = cfg["width"], cfg["height"]
    comp = Image.new("RGBA", (w, h), (245, 236, 255, 255))
    for l in cfg["layers"]:
        if l["id"] == "body_base":
            comp = Image.alpha_composite(comp, outfit_img)
        elif l["file"]:
            comp = Image.alpha_composite(comp, Image.open(ROOT / l["file"]).convert("RGBA"))
    return comp


def main() -> None:
    kp = process_melon_outfit(ROOT / "assets/kuromi/raw/outfit_princess.jpg", ROOT / "assets/kuromi/parts/outfit_princess.png")
    ks = process_melon_outfit(ROOT / "assets/kuromi/raw/outfit_sailor.jpg", ROOT / "assets/kuromi/parts/outfit_sailor.png")
    mp = process_mankaew_outfit(ROOT / "assets/raw/outfit_princess.jpg", ROOT / "assets/parts/outfit_princess.png")
    ms = process_mankaew_outfit(ROOT / "assets/raw/outfit_sailor.jpg", ROOT / "assets/parts/outfit_sailor.png")

    c_kp = composite_preview(ROOT / "assets/kuromi/parts/rig_config.json", kp)
    c_ks = composite_preview(ROOT / "assets/kuromi/parts/rig_config.json", ks)
    c_mp = composite_preview(ROOT / "assets/parts/rig_config.json", mp).resize(c_kp.size, Image.Resampling.LANCZOS)
    c_ms = composite_preview(ROOT / "assets/parts/rig_config.json", ms).resize(c_kp.size, Image.Resampling.LANCZOS)

    grid = Image.new("RGBA", (c_kp.width * 4, c_kp.height), (245, 236, 255, 255))
    for i, c in enumerate((c_kp, c_ks, c_mp, c_ms)):
        grid.paste(c, (i * c_kp.width, 0))
    grid.resize((c_kp.width * 2, c_kp.height // 2), Image.Resampling.LANCZOS).save(ROOT / "assets/parts/_outfits_preview.png")
    print("Saved all 4 outfit PNGs and _outfits_preview.png")


if __name__ == "__main__":
    main()
