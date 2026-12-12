import json
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
PARTS_DIR = ROOT / "assets" / "parts"


def bbox_from_alpha(im: Image.Image, thresh: int = 20) -> list[float]:
    arr = np.asarray(im)[:, :, 3]
    ys, xs = np.where(arr > thresh)
    if len(xs) == 0:
        return [0.0, 0.0, 1.0, 1.0]
    h, w = arr.shape
    return [int(xs.min()) / w, int(ys.min()) / h, int(xs.max()) / w, int(ys.max()) / h]


def row_runs(mask_1d: np.ndarray) -> list[tuple[int, int]]:
    edges = np.diff(np.concatenate([[0], mask_1d.astype(np.int8), [0]]))
    starts = np.where(edges == 1)[0]
    ends = np.where(edges == -1)[0]
    return list(zip(starts.tolist(), ends.tolist()))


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


def extract_clean_arm_l(arr: np.ndarray) -> tuple[Image.Image, np.ndarray]:
    """Extract viewer's left arm (+ pearl bracelet) with zero specks and clean shoulder cap."""
    h, w, _ = arr.shape
    a = arr[:, :, 3]
    r = arr[:, :, 0].astype(np.float32)
    g = arr[:, :, 1].astype(np.float32)
    b = arr[:, :, 2].astype(np.float32)

    is_skin = (a > 60) & (r > 155) & (g > 95) & ((r - b) > 30) & (r > g)
    is_green_leaf = (g > r - 8) & (a > 60)
    is_dress_white = (a > 60) & (b > 165) & (r > 180)

    # Collect clean air-gap split_l for y in [505, 845]
    split_l = {}
    for y in range(505, 845):
        runs = row_runs(a[y] > 12)
        dress_run = next((rn for rn in runs if rn[0] <= 432 <= rn[1]), None)
        if dress_run is None:
            continue
        sd, _ = dress_run
        left_fg = [rn for rn in runs if rn[1] < sd - 2 and rn[0] < 355]
        if left_fg:
            split_l[y] = sd - 1

    known_ys = sorted(split_l.keys())
    y_first = known_ys[0]
    x_first = split_l[y_first]

    mask = np.zeros((h, w), dtype=bool)
    for y in range(448, 845):
        row_fg = a[y] > 12
        if y < 505:
            # Armpit zone: strictly warm skin + 2px dark outline, NO dress/leaves
            skin_xs = np.where(is_skin[y, 285:352])[0] + 285
            if len(skin_xs):
                sx0 = max(280, int(skin_xs.min()) - 3)
                sx1 = min(352, int(skin_xs.max()) + 3)
                mask[y, sx0:sx1] = row_fg[sx0:sx1] & (~is_green_leaf[y, sx0:sx1]) & (~is_dress_white[y, sx0:sx1])
        else:
            if y in split_l:
                sx = split_l[y]
            else:
                nearest_y = min(known_ys, key=lambda ky: abs(ky - y))
                sx = split_l[nearest_y]
            mask[y, 175:sx] = row_fg[175:sx]

    # Keep ONLY largest connected component to guarantee zero floating specks
    mask = largest_cc(mask)

    arm_arr = np.zeros_like(arr)
    arm_arr[mask] = arr[mask]

    # Sample mid-upper arm warm peach skin (y in [495, 525]) for seamless shoulder extension
    sample_patch = arm_arr[495:525, 295:340]
    skin_px = sample_patch[sample_patch[:, :, 3] > 200][:, :3]
    cap_rgb = np.median(skin_px, axis=0).astype(np.uint8) if len(skin_px) else np.array([245, 195, 145], dtype=np.uint8)

    arm_im = Image.fromarray(arm_arr, mode="RGBA")
    # Paint smooth rounded shoulder socket extension tucked behind flutter sleeve
    cap = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(cap)
    # Centered inside shoulder socket (328, 468)
    draw.ellipse(
        (306, 442, 344, 496),
        fill=(int(cap_rgb[0]), int(cap_rgb[1]), int(cap_rgb[2]), 255),
    )
    arm_im = Image.alpha_composite(cap, arm_im)
    return arm_im, mask


def extract_clean_arm_r(arr: np.ndarray, arm_l_im: Image.Image) -> tuple[Image.Image, np.ndarray]:
    """
    Construct a 100% unbroken, bite-free right arm by using mirrored arm_l as the
    upper/mid-arm base silhouette and compositing the real unobstructed arm_r
    outer edge & wrist/hand (y >= 675, no bracelet) cleanly on top.
    """
    h, w, _ = arr.shape
    a = arr[:, :, 3]
    r = arr[:, :, 0].astype(np.float32)
    g = arr[:, :, 1].astype(np.float32)
    b = arr[:, :, 2].astype(np.float32)

    is_skin = (a > 60) & (r > 155) & (g > 95) & ((r - b) > 30) & (r > g)
    is_green_leaf = (g > r - 8) & (a > 60)
    is_dress_white = (a > 60) & (b > 165) & (r > 180)
    is_pink_bow = (a > 60) & (r > 135) & (g < 145) & (b > 85) & ((g - b) < 16)

    # Extract real unobstructed arm_r mask (for erasing from torso & compositing real hand)
    split_r = {}
    for y in range(505, 845):
        runs = row_runs(a[y] > 12)
        dress_run = next((rn for rn in runs if rn[0] <= 432 <= rn[1]), None)
        if dress_run is None:
            continue
        _, ed = dress_run
        if y < 730:
            rn = runs[-1]
            if len(runs) >= 2 and rn[0] > 545 and (rn[0] - runs[-2][1]) >= 2 and (y < 560 or rn[0] > 568):
                split_r[y] = rn[0] - 1
        else:
            right_fg = [rn for rn in runs if rn[0] > ed + 2 and rn[1] > 590]
            if right_fg:
                split_r[y] = ed + 1

    known_ys = sorted(split_r.keys())
    real_r_mask = np.zeros((h, w), dtype=bool)
    for y in range(454, 845):
        row_fg = a[y] > 12
        if y < 505:
            skin_xs = np.where(is_skin[y, 515:585])[0] + 515
            if len(skin_xs):
                sx0 = max(515, int(skin_xs.min()) - 3)
                sx1 = min(585, int(skin_xs.max()) + 3)
                real_r_mask[y, sx0:sx1] = row_fg[sx0:sx1] & (~is_green_leaf[y, sx0:sx1]) & (~is_dress_white[y, sx0:sx1]) & (~is_pink_bow[y, sx0:sx1])
        else:
            if y in split_r:
                sx = split_r[y]
            else:
                prev_ys = [ky for ky in known_ys if ky < y]
                next_ys = [ky for ky in known_ys if ky > y]
                if prev_ys and next_ys:
                    y0k, y1k = prev_ys[-1], next_ys[0]
                    t = (y - y0k) / max(y1k - y0k, 1)
                    sx = int(round(split_r[y0k] + (split_r[y1k] - split_r[y0k]) * t))
                else:
                    nearest_y = min(known_ys, key=lambda ky: abs(ky - y))
                    sx = split_r[nearest_y]
            real_r_mask[y, sx:700] = row_fg[sx:700] & (~is_pink_bow[y, sx:700])

    real_r_mask = largest_cc(real_r_mask)

    # Mirror arm_l horizontally across x = 432 as clean unbroken base silhouette
    arm_l_mirrored = arm_l_im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    mir_arr = np.asarray(arm_l_mirrored, dtype=np.float32).copy()

    real_arr = np.zeros_like(arr, dtype=np.float32)
    real_arr[real_r_mask] = arr[real_r_mask]

    # Align real_arr wrist horizontally to mir_arr wrist at y=695 so there is zero edge ghost
    mir_wxs = np.where(mir_arr[695, :, 3] > 120)[0]
    real_wxs = np.where(real_arr[695, :, 3] > 120)[0]
    if len(mir_wxs) and len(real_wxs):
        shift_x = int(round(mir_wxs.mean() - real_wxs.mean()))
        if abs(shift_x) > 0:
            real_arr = np.roll(real_arr, shift_x, axis=1)

    # Smooth transition across wrist (y in [685, 705]) without double-outline ghost
    out_arr = np.zeros_like(mir_arr)
    out_arr[:685] = mir_arr[:685]
    for y in range(685, 705):
        t = (y - 685) / 20.0
        ma = mir_arr[y, :, 3:4] / 255.0
        ra = real_arr[y, :, 3:4] / 255.0
        p_mix = mir_arr[y, :, :3] * ma * (1.0 - t) + real_arr[y, :, :3] * ra * t
        a_mix = ma * (1.0 - t) + ra * t
        out_arr[y, :, :3] = np.where(a_mix > 0.01, p_mix / np.maximum(a_mix, 0.01), 0.0)
        out_arr[y, :, 3:4] = a_mix * 255.0
    out_arr[705:] = real_arr[705:]

    # Final largest_cc on alpha to guarantee zero stray specks
    final_mask = largest_cc(out_arr[:, :, 3] > 12)
    out_arr[~final_mask] = 0.0

    arm_r_im = Image.fromarray(np.clip(np.round(out_arr), 0, 255).astype(np.uint8), mode="RGBA")
    return arm_r_im, real_r_mask


def extract_leg(arr: np.ndarray, x0: int, x1: int, hem_y_map: np.ndarray) -> Image.Image:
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
    body_path = PARTS_DIR / "body_base.png"
    backup_body = PARTS_DIR / "_body_full_unsplit_backup.png"
    cur_im = Image.open(body_path).convert("RGBA")
    if not backup_body.exists():
        cur_im.save(backup_body)
    src_im = Image.open(backup_body).convert("RGBA")
    arr = np.asarray(src_im).copy()
    h, w, _ = arr.shape

    arm_l_im, arm_l_mask = extract_clean_arm_l(arr)
    arm_r_im, arm_r_mask = extract_clean_arm_r(arr, arm_l_im)
    arm_l_im.save(PARTS_DIR / "arm_l.png")
    arm_r_im.save(PARTS_DIR / "arm_r.png")

    lum = 0.299 * arr[:, :, 0] + 0.587 * arr[:, :, 1] + 0.114 * arr[:, :, 2]
    hem_y = np.full(w, 1074, dtype=int)
    for x in range(305, 565):
        dark_ys = np.where((arr[1045:1090, x, 3] > 140) & (lum[1045:1090, x] < 115))[0]
        if len(dark_ys):
            hem_y[x] = 1045 + int(dark_ys.max())

    leg_l_im = extract_leg(arr, 305, 430, hem_y)
    leg_r_im = extract_leg(arr, 440, 565, hem_y)
    leg_l_im.save(PARTS_DIR / "leg_l.png")
    leg_r_im.save(PARTS_DIR / "leg_r.png")

    # 1) Unconditionally erase extracted arm masks (bracelet, hands, arms)
    torso_arr = arr.copy()
    torso_arr[arm_l_mask | arm_r_mask, 3] = 0

    # 2) Erase any remaining 2px outer AA fringe or right-arm skin sliver while protecting dress/bow/sleeves
    r_f = torso_arr[:, :, 0].astype(np.float32)
    g_f = torso_arr[:, :, 1].astype(np.float32)
    b_f = torso_arr[:, :, 2].astype(np.float32)
    a_f = torso_arr[:, :, 3]
    is_pink_bow = (a_f > 50) & (r_f > 135) & (g_f < 145) & (b_f > 85) & ((g_f - b_f) < 16)
    dress_protected = np.zeros((h, w), dtype=bool)
    dress_protected[:476, :] = a_f[:476, :] > 60
    dress_protected[476:635, 340:566] = (a_f[476:635, 340:566] > 60) & (
        ((b_f[476:635, 340:566] > 165) & (r_f[476:635, 340:566] > 180))
        | is_pink_bow[476:635, 340:566]
        | ((g_f[476:635, 340:566] > r_f[476:635, 340:566] - 8) & (b_f[476:635, 340:566] > 55))
    )
    dress_protected[635:, 265:592] = (a_f[635:, 265:592] > 60) & (
        ((b_f[635:, 265:592] > 165) & (r_f[635:, 265:592] > 180))
        | is_pink_bow[635:, 265:592]
        | ((g_f[635:, 265:592] > r_f[635:, 265:592] - 8) & (b_f[635:, 265:592] > 55))
    )

    right_skin_sliver = (a_f > 30) & (r_f > 145) & (g_f > 85) & ((r_f - b_f) > 25) & (~dress_protected)
    right_skin_sliver[:454, :] = False
    right_skin_sliver[720:, :] = False
    right_skin_sliver[:, :522] = False

    erase_mask = dilate(arm_l_mask | arm_r_mask | right_skin_sliver, 2) & (~dress_protected)
    torso_arr[erase_mask, 3] = 0
    # Clean any 1px stray fringe below fingertips (y > 740, outside dress)
    torso_arr[740:860, :265, 3] = 0
    torso_arr[740:860, 600:, 3] = 0
    for x in range(305, 430):
        torso_arr[hem_y[x] + 2 :, x, 3] = 0
    for x in range(440, 565):
        torso_arr[hem_y[x] + 2 :, x, 3] = 0
    torso_im = Image.fromarray(torso_arr, mode="RGBA")
    torso_im.save(body_path)

    # Symmetrical shoulder pivots centered inside shoulder sockets
    pivot_l = (328, 468)
    pivot_r = (536, 468)

    cfg_path = PARTS_DIR / "rig_config.json"
    backup_cfg = PARTS_DIR / "_rig_config_pre_limbs_backup.json"
    if not backup_cfg.exists():
        backup_cfg.write_text(cfg_path.read_text(encoding="utf-8"), encoding="utf-8")
    cfg = json.loads(backup_cfg.read_text(encoding="utf-8"))

    cfg["armPivotL"] = [round(pivot_l[0] / w, 5), round(pivot_l[1] / h, 5)]
    cfg["armPivotR"] = [round(pivot_r[0] / w, 5), round(pivot_r[1] / h, 5)]
    cfg["legPivotL"] = [0.419, 0.742]
    cfg["legPivotR"] = [0.579, 0.742]

    old_map = {l["id"]: l for l in cfg["layers"]}
    cfg["layers"] = [
        {**old_map["back_hair"], "z": 0},
        {"id": "leg_l", "file": "assets/parts/leg_l.png", "label": "Left Leg", "z": 1, "depth": 0.0, "bbox": bbox_from_alpha(leg_l_im)},
        {"id": "leg_r", "file": "assets/parts/leg_r.png", "label": "Right Leg", "z": 2, "depth": 0.0, "bbox": bbox_from_alpha(leg_r_im)},
        {"id": "arm_l", "file": "assets/parts/arm_l.png", "label": "Left Arm", "z": 3, "depth": 0.05, "bbox": bbox_from_alpha(arm_l_im)},
        {"id": "arm_r", "file": "assets/parts/arm_r.png", "label": "Right Arm", "z": 4, "depth": 0.05, "bbox": bbox_from_alpha(arm_r_im)},
        {**old_map["body_base"], "label": "Torso & Dress", "z": 5, "bbox": bbox_from_alpha(torso_im)},
        {**old_map["face_base"], "z": 6},
        {**old_map["face_features"], "z": 7},
        {**old_map["bangs_hair"], "z": 8},
        {**old_map["glasses"], "z": 9},
        {**old_map["hat_fascinator"], "z": 10},
    ]
    cfg_path.write_text(json.dumps(cfg, indent=2), encoding="utf-8")

    # 4-panel stress test: Rest (0/0), Wave (+10/+120), Cheer (+130/+130), Shy (-18/-18)
    back_hair = Image.open(PARTS_DIR / "back_hair.png").convert("RGBA")
    face_base = Image.open(PARTS_DIR / "face_base.png").convert("RGBA")
    bangs = Image.open(PARTS_DIR / "bangs_hair.png").convert("RGBA")
    glasses = Image.open(PARTS_DIR / "glasses.png").convert("RGBA")
    hat = Image.open(PARTS_DIR / "hat_fascinator.png").convert("RGBA")

    poses = [(0, 0), (10, 120), (130, 130), (-18, -18)]
    stress = Image.new("RGBA", (w * 4, h), (22, 27, 38, 255))
    for idx, (ang_l, ang_r) in enumerate(poses):
        p = Image.new("RGBA", (w, h), (22, 27, 38, 255))
        p = Image.alpha_composite(p, back_hair)
        p = Image.alpha_composite(p, leg_l_im)
        p = Image.alpha_composite(p, leg_r_im)
        al = arm_l_im.rotate(-ang_l, resample=Image.Resampling.BICUBIC, center=pivot_l)
        ar = arm_r_im.rotate(ang_r, resample=Image.Resampling.BICUBIC, center=pivot_r)
        p = Image.alpha_composite(p, al)
        p = Image.alpha_composite(p, ar)
        p = Image.alpha_composite(p, torso_im)
        p = Image.alpha_composite(p, face_base)
        p = Image.alpha_composite(p, bangs)
        p = Image.alpha_composite(p, glasses)
        p = Image.alpha_composite(p, hat)
        stress.paste(p, (idx * w, 0))

    stress.resize((w * 2, h // 2), Image.Resampling.LANCZOS).save(PARTS_DIR / "_arms_stress_test.png")
    print("Saved _arms_stress_test.png")


if __name__ == "__main__":
    main()
