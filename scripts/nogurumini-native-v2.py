#!/usr/bin/env python3
"""Cut out and register all available native 1024x1024 Nano Banana 3 Nogurumiņi
regular & sip-low sprites (happy, normal, tired, very-tired, sip-low) to crisp
512x512 Retina RGBA WebP. Safe to re-run once any remaining quota-limited renders finish.
"""
import os, sys, glob, collections
from PIL import Image

ART = "/Users/rihards/.gemini/antigravity/brain/177c60e6-2ad2-41a5-8062-865839556b9d"
BUTNES = "/Users/rihards/Downloads/Minka-perf/kalendars/assets/butnes"
OUT_PNG = "/tmp/butnes_native_v2_512"
os.makedirs(OUT_PNG, exist_ok=True)

KINDS = 'aksi antenas asns astonis cekuls koro lacis lumo mizi pele pufs zakis'.split()
STATES = [
    ('happy',      'happy'),
    ('normal',     'normal'),
    ('tired',      'tired'),
    ('very-tired', 'very_tired'),
    ('sip-low',    'sip_low'),
]

def find_native_v2(kind, tag):
    st_dash = tag.replace('_', '-')
    out_dir = f"{ART}/scratch/gemini_14_out"
    hits = sorted(
        glob.glob(f"{ART}/{kind}_v2_{tag}_*.jpg")
        + glob.glob(f"{ART}/{kind}_v2_{tag}_*.png")
        + glob.glob(f"{out_dir}/{kind}-{st_dash}.*")
        + glob.glob(f"{out_dir}/{kind}_{tag}.*")
    )
    return hits[-1] if hits else None

def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)

def cutout_1024(jpg_path):
    im = Image.open(jpg_path).convert("RGB")
    w, h = im.size
    px = im.load()

    # Wipe Gemini web bottom-right sparkle watermark corner (always empty black bg outside creature)
    wm = max(64, int(w * 0.11))
    for y in range(h - wm, h):
        for x in range(w - wm, w):
            px[x, y] = (0, 0, 0)

    bg = bytearray(w * h)
    q = collections.deque()
    THRESH = 20
    for x in range(w):
        for y in (0, h - 1):
            if max(px[x, y]) <= THRESH:
                idx = y * w + x
                if not bg[idx]:
                    bg[idx] = 1; q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if max(px[x, y]) <= THRESH:
                idx = y * w + x
                if not bg[idx]:
                    bg[idx] = 1; q.append((x, y))
    while q:
        x, y = q.popleft()
        for nx, ny in ((x-1, y), (x+1, y), (x, y-1), (x, y+1)):
            if 0 <= nx < w and 0 <= ny < h:
                idx = ny * w + nx
                if not bg[idx] and max(px[nx, ny]) <= THRESH:
                    bg[idx] = 1; q.append((nx, ny))

    dist = [-1] * (w * h)
    dq = collections.deque()
    for i in range(w * h):
        if bg[i]:
            dist[i] = 0; dq.append(i)
    while dq:
        i = dq.popleft()
        d = dist[i]
        if d >= 5: continue
        x, y = i % w, i // w
        for nx, ny in ((x-1, y), (x+1, y), (x, y-1), (x, y+1)):
            if 0 <= nx < w and 0 <= ny < h:
                ni = ny * w + nx
                if dist[ni] == -1:
                    dist[ni] = d + 1; dq.append(ni)

    rgba = Image.new("RGBA", (w, h))
    out_px = rgba.load()
    for y in range(h):
        row = y * w
        for x in range(w):
            i = row + x
            if bg[i]:
                out_px[x, y] = (0, 0, 0, 0)
            else:
                r, g, b = px[x, y]
                d = dist[i]
                if 1 <= d <= 4:
                    mx = max(r, g, b)
                    if d == 1:   a = smooth((mx - 14) / 60.0)
                    elif d == 2: a = smooth((mx - 8) / 42.0)
                    elif d == 3: a = max(0.65, smooth((mx - 4) / 30.0))
                    else:        a = 1.0
                    if 0.08 < a < 0.99:
                        inv = min(1.75, 1.0 / a)
                        r = min(255, int(r * inv))
                        g = min(255, int(g * inv))
                        b = min(255, int(b * inv))
                    out_px[x, y] = (r, g, b, int(a * 255 + 0.5))
                else:
                    out_px[x, y] = (r, g, b, 255)
    return rgba

def align_body_512(rgba_1024, ref_webp_path):
    """Align bottom foot baseline (y=231*2) and horizontal feet center (x=128*2) cleanly to 512x512."""
    ref = Image.open(ref_webp_path).convert("RGBA")
    rw, rh = ref.size
    rmul = 512.0 / rw  # 2.0 for 256px ref, 1.0 for 512px ref
    rpx = ref.load()

    # Ref feet bottom & center
    ry0, ry1 = int(200 / rmul * 2) if rw == 512 else 200, int(250 / rmul * 2) if rw == 512 else 250
    rx0, rx1 = int(60 * (rw / 256.0)), int(196 * (rw / 256.0))
    ref_foot_y = max((y for y in range(int(200*(rw/256.0)), int(250*(rw/256.0))) for x in range(rx0, rx1) if rpx[x, y][3] > 128), default=int(231*(rw/256.0)))
    ref_fx = [x for y in range(ref_foot_y - int(14*(rw/256.0)), ref_foot_y + 1) for x in range(rx0, rx1) if rpx[x, y][3] > 128]
    ref_foot_512 = ref_foot_y * rmul
    ref_cx_512 = ((min(ref_fx) + max(ref_fx)) / 2.0) * rmul if ref_fx else 256.0

    # New render feet bottom & center in 512px space
    s512 = rgba_1024.resize((512, 512), Image.LANCZOS)
    spx = s512.load()
    new_foot_y = max((y for y in range(380, 510) for x in range(120, 392) if spx[x, y][3] > 128), default=462)
    new_fx = [x for y in range(new_foot_y - 28, new_foot_y + 1) for x in range(120, 392) if spx[x, y][3] > 128]
    new_cx = (min(new_fx) + max(new_fx)) / 2.0 if new_fx else 256.0

    # Check body width at feet span (to guard against any scale drift)
    ref_fw = (max(ref_fx) - min(ref_fx)) * rmul if ref_fx else 240.0
    new_fw = (max(new_fx) - min(new_fx)) if new_fx else 240.0
    scale = 1.0
    if new_fw > 80 and ref_fw > 80:
        ratio = ref_fw / new_fw
        if abs(ratio - 1.0) > 0.04 and 0.85 <= ratio <= 1.18:
            scale = ratio

    shift_x = round(ref_cx_512 - new_cx)
    shift_y = round(ref_foot_512 - new_foot_y)
    if scale != 1.0 or abs(shift_x) > 1 or abs(shift_y) > 1:
        a = 2.0 / scale
        c = 2.0 * (new_cx - ref_cx_512 / scale)
        f = 2.0 * (new_foot_y - ref_foot_512 / scale)
        out = rgba_1024.transform((512, 512), Image.AFFINE, (a, 0.0, c, 0.0, a, f), resample=Image.BICUBIC)
        return out, (round(scale, 3), shift_x, shift_y)
    return s512, (1.0, 0, 0)

def main():
    apply_mode = "--apply" in sys.argv
    done_cnt = 0
    missing = []
    for k in KINDS:
        for st, tag in STATES:
            src = find_native_v2(k, tag)
            if not src:
                missing.append(f"{k}-{st}")
                continue
            rgba_1024 = cutout_1024(src)
            ref_path = f"{BUTNES}/{k}-{st}.webp"
            out_512, info = align_body_512(rgba_1024, ref_path)
            out_512.save(f"{OUT_PNG}/{k}-{st}.png")
            if apply_mode:
                out_512.save(ref_path, "WEBP", quality=92, method=6)
            done_cnt += 1
            print(f"{k:8s} {st:10s} <- {os.path.basename(src):38s} fit={info}")

    # Build verification contact sheet (12 rows x 5 cols, missing tiles tinted dark red-gray with old sprite dim)
    grid = Image.new("RGBA", (224 * 5, 224 * 12), (12, 12, 16, 255))
    for r, k in enumerate(KINDS):
        for c, (st, _) in enumerate(STATES):
            p = f"{OUT_PNG}/{k}-{st}.png"
            if os.path.exists(p):
                im = Image.open(p).convert("RGBA").resize((224, 224), Image.LANCZOS)
                grid.alpha_composite(im, (c * 224, r * 224))
            else:
                # mark pending quota tile visibly
                tile = Image.new("RGBA", (224, 224), (35, 18, 22, 255))
                grid.alpha_composite(tile, (c * 224, r * 224))
    grid.save(f"{ART}/native_v2_46_grid.png")
    print(f"PROCESSED: {done_cnt}, MISSING ({len(missing)}): {', '.join(missing)}")

if __name__ == "__main__":
    main()
