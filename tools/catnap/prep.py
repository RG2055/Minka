# Kaķu miegs: the game's pictures from the RG Cat Nap asset kit -> kalendars/assets/catnap.
# Each cat: its body box found (the ears stick out past the cells on the head's side), scaled so one cell = CELL px,
# alpha made solid; cats.json says the cells (checked against the picture, the kit's masks are a first guess),
# head, tail and the body box. The floor as it is; the rug's fabric made seamless.
#   python3 tools/catnap/prep.py KIT_DIR kalendars/assets/catnap [ADDITIONAL_CATS_KIT_DIR]
import sys, os, json
from PIL import Image, ImageFilter, ImageChops
kit, out = sys.argv[1:3]; extra = sys.argv[3] if len(sys.argv) > 3 else None; CELL = 128; os.makedirs(out, exist_ok=True)
# (kit file, cells, head index, tail index, ear side, id, name, purr voice); the gray cat is three cells tall, not
# four as the kit's mask says: at four its cells would be 0.75 of its width (a squashed cat)
CATS = [
    ('gray-fork', [[0, 2], [0, 1], [0, 0], [1, 1]], 0, 2, 'b', 'n0', 'Mākonītis', 0),
    ('calico-corner', [[1, 1], [1, 0], [0, 0]], 0, 2, 'b', 'n1', 'Kanēlis', 1),
    ('orange-l', [[0, 0], [1, 0], [2, 0], [2, 1]], 0, 3, 'l', 'n2', 'Marmelāde', 2),
    ('cream-z', [[1, 2], [1, 1], [0, 1], [0, 0]], 0, 3, 'b', 'n3', 'Zefīrs', 3),
    ('charcoal-l', [[2, 0], [2, 1], [1, 1], [0, 1]], 0, 3, 't', 'n4', 'Pūka', 4),
    ('seal-square', [[0, 0], [1, 0], [1, 1], [0, 1]], 0, 2, '', 'n5', 'Pipars', 0),
]
# the additional kit: one new cat a level from level 7 (the order here). The zigzag one is mirrored into an S (no Z
# shapes in RG); the slate S's ears stand in its own empty corner cell, so its picture is its cells as they are
EXTRA = [
    ('silver-curl', [[0, 0]], 0, 0, 't', 'a0', 'Mēness', 1),
    ('cream-ginger-domino', [[0, 0], [1, 0]], 0, 1, 't', 'a1', 'Persiks', 2),
    ('charcoal-stretch', [[0, 0], [1, 0], [2, 0]], 0, 2, 't', 'a2', 'Ogle', 3),
    ('calico-little-l', [[0, 0], [0, 1], [1, 1]], 0, 2, 't', 'a3', 'Raibulis', 4),
    ('caramel-t', [[0, 0], [1, 0], [2, 0], [1, 1]], 0, 2, 't', 'a4', 'Karamele', 0),
    ('smoke-square', [[0, 0], [1, 0], [1, 1], [0, 1]], 0, 2, 't', 'a5', 'Dūmiņš', 1),
    ('blue-tabby-long', [[0, 0], [0, 1], [0, 2]], 0, 2, 't', 'a6', 'Lietutiņš', 2),
    ('ginger-long-l', [[0, 0], [1, 0], [2, 0], [2, 1]], 0, 3, 't', 'a7', 'Burkāns', 3),
    ('siamese-domino', [[0, 0], [1, 0]], 0, 1, 't', 'a8', 'Latte', 4),
    ('cocoa-tall-l', [[0, 0], [0, 1], [0, 2], [1, 2]], 0, 3, 't', 'a9', 'Kakao', 0),
    ('cinnamon-z', [[1, 0], [2, 0], [0, 1], [1, 1]], 1, 2, 't', 'a10', 'Rieksts', 1, True),
    ('calico-j', [[0, 0], [1, 0], [1, 1], [1, 2]], 0, 3, 't', 'a11', 'Bumbulis', 2),
    ('sand-tabby-u', [[0, 0], [0, 1], [1, 1], [2, 1], [2, 0]], 0, 4, 't', 'a12', 'Kāpa', 3),
    ('ginger-j', [[1, 2], [1, 1], [1, 0], [0, 0]], 0, 3, 'b', 'a13', 'Ingvers', 4),
    ('slate-s', [[0, 1], [1, 1], [1, 0], [2, 0]], 0, 3, '', 'a14', 'Grafīts', 0),
    ('taupe-p', [[0, 0], [1, 0], [1, 1], [0, 1], [0, 2]], 0, 4, 't', 'a15', 'Čiekurs', 1),
    ('beige-w', [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]], 0, 4, 't', 'a16', 'Vafele', 2),
    ('ginger-u', [[0, 0], [1, 0], [2, 0], [2, 1], [0, 1]], 0, 3, 't', 'a17', 'Apelsīns', 3),
]
jobs = [(kit,) + c for c in CATS] + ([(extra,) + c for c in EXTRA] if extra else [])
meta = []
for job in jobs:
    base, src, cells, head, tail, ear, cid, name, purr = job[:9]; flip = len(job) > 9 and job[9]
    im = Image.open(os.path.join(base, 'assets/cats', src + '.webp')).convert('RGBA'); im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox())
    if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
    a = im.getchannel('A').point(lambda v: 255 if v >= 200 else v); im.putalpha(a)
    w, h = im.size; A = a.load(); gw = max(c[0] for c in cells) + 1; gh = max(c[1] for c in cells) + 1
    # the body box: from the ear side inward to the first line whose run across the head's cell is nearly full
    x0, y0, x1, y1 = 0, 0, w, h
    if ear:
        hc = cells[head]
        def run(line, horiz):   # longest opaque run along a row (horiz) or a column
            best = cur = 0
            rng = range(w) if horiz else range(h)
            for i in rng:
                v = A[i, line] if horiz else A[line, i]
                cur = cur + 1 if v > 128 else 0; best = max(best, cur)
            return best
        if ear in 'bt':
            cw = w / gw
            lines = range(h - 1, -1, -1) if ear == 'b' else range(h)
            for y in lines:
                if run(y, True) >= 0.8 * cw: break
            if ear == 'b': y1 = y + 1
            else: y0 = y
        else:
            ch = h / gh
            for x in range(w):
                if run(x, False) >= 0.8 * ch: break
            x0 = x
    bw, bh = x1 - x0, y1 - y0
    sx, sy = gw * CELL / bw, gh * CELL / bh
    g = (sx * sy) ** 0.5; sx, sy = g * min(1.07, max(0.93, sx / g)), g * min(1.07, max(0.93, sy / g))   # never squashed past 7 %: the body may then over- or under-fill its cells a little
    im2 = im.resize((round(w * sx), round(h * sy)), Image.LANCZOS)
    im2.save(os.path.join(out, cid + '.webp'), 'WEBP', quality=88, method=6, alpha_quality=90)
    bx = [round(x0 * sx), round(y0 * sy), round(x1 * sx), round(y1 * sy)]
    meta.append({'id': cid, 'name': name, 'cells': cells, 'head': head, 'tail': tail, 'purr': purr, 'src': cid + '.webp', 'body': bx, 'size': list(im2.size)})
    print(cid, name, 'grid', gw, gh, 'cell px src', round(bw / gw), round(bh / gh), 'body', bx, 'size', im2.size)
json.dump({'v': 1, 'cell': CELL, 'cats': meta}, open(os.path.join(out, 'cats.json'), 'w'), ensure_ascii=False, indent=1)
# the floor: the kit's, as it is (full and lite)
import shutil
for n in ('wood-room.webp', 'wood-room-lite.webp'): shutil.copy(os.path.join(kit, 'assets/background', n), os.path.join(out, n))
# the rug's fabric: a seamless tile (the half-shifted copy blended in over a soft cross at the edges)
f = Image.open(os.path.join(kit, 'assets/rug/coral-weave.webp')).convert('RGB')
T = 384; t = f.crop(((f.width - T) // 2, (f.height - T) // 2, (f.width + T) // 2, (f.height + T) // 2))
sh = ImageChops.offset(t, T // 2, T // 2)
m = Image.new('L', (T, T)); M = m.load()
for y in range(T):
    for x in range(T):
        dx = abs(x - T / 2) / (T / 2); dy = abs(y - T / 2) / (T / 2); d = max(dx, dy)
        M[x, y] = int(255 * min(1, max(0, (d - 0.55) / 0.4)))   # 255 near the edges: the shifted copy (seamless there)
tile = Image.composite(sh, t, m)
tile.save(os.path.join(out, 'fabric.webp'), 'WEBP', quality=84, method=6)
print('ok', [ (n, os.path.getsize(os.path.join(out, n))) for n in sorted(os.listdir(out)) ])
