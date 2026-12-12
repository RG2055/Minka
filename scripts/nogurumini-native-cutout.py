#!/usr/bin/env python3
"""Cut out and register all 36 native 1024x1024 Nano Banana 3 Nogurumiņi hold sprites
(12 kinds x 3 states: hold-low, hold-high, hold-crit) to crisp 512x512 Retina RGBA WebP.
ZERO Python splicing — every sprite is a 100% native Nano Banana 3 render.
"""
import os, sys, glob, collections
from PIL import Image

BRAIN = "/Users/rihards/.gemini/antigravity/brain"
ART = f"{BRAIN}/177c60e6-2ad2-41a5-8062-865839556b9d"
MIZI_DIR = f"{BRAIN}/c1db5a20-db42-4f2c-809d-9b4d9ccab859"
BUTNES = "/Users/rihards/Downloads/Minka-perf/kalendars/assets/butnes"
OUT_PNG = "/tmp/butnes_native_512"
os.makedirs(OUT_PNG, exist_ok=True)

KINDS = 'aksi antenas asns astonis cekuls koro lacis lumo mizi pele pufs zakis'.split()
STATE_COLOR = [
    ('hold-low',  'green'),
    ('hold-high', 'orange'),
    ('hold-crit', 'red'),
]

def find_native(kind, color):
    pattern = f"{kind}_curved_{color}_*.jpg"
    hits = sorted(glob.glob(f"{ART}/{pattern}") + glob.glob(f"{MIZI_DIR}/{pattern}"))
    if not hits:
        raise FileNotFoundError(f"Missing native render for {kind}_{color}")
    return hits[-1]

def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)

def cutout_1024(jpg_path):
    """Flood-fill remove pure black (#000000) background at full 1024x1024 resolution
    with smooth 4px anti-aliased edge and gentle un-premultiply (zero dark fringe)."""
    im = Image.open(jpg_path).convert("RGB")
    w, h = im.size
    px = im.load()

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

    # Distance from background up to 5px inward for smooth anti-aliased rim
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

def align_to_ref_512(rgba_1024, ref_webp_path):
    """Check foot bottom & right-paw alignment against original 256px reference,
    and render cleanly to 512x512 Retina RGBA so PAW_DRINK=[197,98,58] & foot=231 match 1:1."""
    ref = Image.open(ref_webp_path).convert("RGBA")
    rpx = ref.load()

    # Measure ref right-paw tip & bottom foot in 256px coords
    # Right paw region: x=180..240, y=130..205; feet bottom: x=60..196, y=200..245
    ref_foot_y = max((y for y in range(200, 250) for x in range(60, 196) if rpx[x, y][3] > 128), default=231)
    ref_paw_x = max((x for y in range(130, 195) for x in range(180, 250) if rpx[x, y][3] > 128), default=228)

    # Downsample to 512x512 first
    s512 = rgba_1024.resize((512, 512), Image.LANCZOS)
    spx = s512.load()
    new_foot_y = max((y for y in range(380, 510) for x in range(120, 392) if spx[x, y][3] > 128), default=462)
    new_paw_x = max((x for y in range(250, 395) for x in range(340, 508) if spx[x, y][3] > 128), default=456)

    # Expected in 512px coords: ref_foot_y*2, ref_paw_x*2
    dy = ref_foot_y * 2 - new_foot_y
    dx = ref_paw_x * 2 - new_paw_x

    # Clamp small shifts; if drift is small (<= 16px in 512px = 8px in 256px), shift cleanly
    # Wait: only shift dx if right paw shifted noticeably, and always lock foot bottom within +-2px!
    # Also check horizontal center of feet (x=120..392, y=new_foot_y-30..new_foot_y)
    ref_fx = [x for y in range(ref_foot_y - 14, ref_foot_y + 1) for x in range(60, 196) if rpx[x, y][3] > 128]
    new_fx = [x for y in range(new_foot_y - 28, new_foot_y + 1) for x in range(120, 392) if spx[x, y][3] > 128]
    ref_cx = (min(ref_fx) + max(ref_fx)) if ref_fx else 256  # already *2!
    new_cx = (min(new_fx) + max(new_fx)) / 2.0 if new_fx else 256.0
    shift_x = round(ref_cx - new_cx)
    shift_y = dy

    # If the creature is noticeably larger/smaller (paw_x - cx differs by > 8%), scale gently around foot center!
    ref_paw_dx = ref_paw_x * 2 - ref_cx
    new_paw_dx = new_paw_x - new_cx
    scale = 1.0
    if new_paw_dx > 40 and ref_paw_dx > 40:
        ratio = ref_paw_dx / new_paw_dx
        if abs(ratio - 1.0) > 0.035 and 0.85 <= ratio <= 1.18:
            scale = ratio

    if scale != 1.0 or abs(shift_x) > 1 or abs(shift_y) > 1:
        # Apply single-pass high-res affine directly from 1024x1024 -> 512x512 (zero double-resampling!)
        # In 512 space: out_x = ref_cx + (in_512_x - new_cx) * scale
        #               out_y = ref_foot_y*2 + (in_512_y - new_foot_y) * scale
        # Inverse mapping out(ox, oy) -> in_1024(ix, iy) = 2 * in_512:
        # in_512_x = new_cx + (ox - ref_cx) / scale
        # ix = 2 * (new_cx + (ox - ref_cx) / scale) = (2/scale)*ox + 2*(new_cx - ref_cx/scale)
        a = 2.0 / scale
        c = 2.0 * (new_cx - ref_cx / scale)
        f = 2.0 * (new_foot_y - (ref_foot_y * 2.0) / scale)
        out = rgba_1024.transform((512, 512), Image.AFFINE, (a, 0.0, c, 0.0, a, f), resample=Image.BICUBIC)
        return out, (round(scale, 3), shift_x, shift_y)
    return s512, (1.0, 0, 0)

def main():
    apply_mode = "--apply" in sys.argv
    for k in KINDS:
        for st, color in STATE_COLOR:
            src = find_native(k, color)
            rgba_1024 = cutout_1024(src)
            ref_path = f"{BUTNES}/{k}-{st}.webp"
            out_512, info = align_to_ref_512(rgba_1024, ref_path)
            out_512.save(f"{OUT_PNG}/{k}-{st}.png")
            if apply_mode:
                out_512.save(f"{BUTNES}/{k}-{st}.webp", "WEBP", quality=92, method=6)
            print(f"{k:8s} {st:9s} <- {os.path.basename(src):38s} fit={info}")

    # Verification 1: Crisp 12x3 full contact sheet (all 36 native sprites at 256px each!)
    grid = Image.new("RGBA", (256 * 3, 256 * 12), (12, 12, 16, 255))
    for r, k in enumerate(KINDS):
        for c, (st, _) in enumerate(STATE_COLOR):
            im = Image.open(f"{OUT_PNG}/{k}-{st}.png").convert("RGBA").resize((256, 256), Image.LANCZOS)
            grid.alpha_composite(im, (c * 256, r * 256))
    grid.save(f"{ART}/native_36_grid.png")

    # Verification 2: 512x512 Retina closeup with Monster can overlaid at exact PAW_DRINK=[197*2, 98*2, 58*2]
    # Check the 5 critical creatures the user inspected: antenas, aksi, koro, lumo, astonis!
    monster = Image.open(f"{BUTNES}/dz-monster.webp").convert("RGBA")
    mw, mh = monster.size
    monster_512 = monster.resize((round(mw * 116.0 / mh), 116), Image.LANCZOS)

    checks = [
        ("antenas", "hold-high"),
        ("aksi",    "hold-high"),
        ("koro",    "hold-low"),
        ("lumo",    "hold-low"),
        ("astonis", "hold-low"),
        ("zakis",   "hold-crit"),
    ]
    hero = Image.new("RGBA", (512 * 3, 512 * 2), (10, 10, 14, 255))
    for i, (k, st) in enumerate(checks):
        im = Image.open(f"{OUT_PNG}/{k}-{st}.png").convert("RGBA")
        im.alpha_composite(monster_512, (394, 196))
        hero.alpha_composite(im, ((i % 3) * 512, (i // 3) * 512))
    hero.save(f"{ART}/native_hero_6_with_monster.png")
    print("DONE! Saved native_36_grid.png and native_hero_6_with_monster.png")

if __name__ == "__main__":
    main()
