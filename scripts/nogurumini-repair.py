# The side cards' creatures ("Gummy Bear" set, kalendars/assets/butnes): repairs what the set's own build left in the faces.
#   python3 scripts/nogurumini-repair.py <folder of the build's lossless 256 px PNGs> <out folder>
# then each written PNG: cwebp -q 88 -alpha_q 95 <png> -o kalendars/assets/butnes/<name>.webp (and a new ?v= for the pictures).
# What it does: the rabbit's happy face (it had the bear's snout), the cat's and the horned one's green mouths (a red
# line under the green one), the chick's beak (one orange beak in all seven pictures) and the cheeks of the yellow,
# orange and red pictures (one grey, one pink: both wiped, the same soft blush on each).
# A part is wiped with the body's colour round it, grown inward ring by ring. PIL only. Nothing but the out folder is written.
import sys, os, colorsys
from PIL import Image, ImageFilter, ImageChops
SRC, OUT = sys.argv[1], sys.argv[2]
N = 256
C = (52, 96, 204, 188)                 # the face, with room for the blurs
W, Hh = C[2] - C[0], C[3] - C[1]
EYES = [(96, 124.5), (160, 124.5)]
ZONE = (128, 144, 31, 24)              # everything a mouth, a snout or its ring can cover
def ell(x, y, cx, cy, rx, ry): return ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
def hd(h, to): return abs((h - to + 180) % 360 - 180)
def L(vals): m = Image.new('L', (W, Hh)); m.putdata([max(0, min(255, int(v + .5))) for v in vals]); return m
def XY(): return ((C[0] + i % W, C[1] + i // W) for i in range(W * Hh))
def blur(m, s): return m.filter(ImageFilter.GaussianBlur(s))
def median(v): v = sorted(v); return v[len(v) // 2]
def load(name):   # a picture already repaired here is repaired further
    done_one = os.path.join(OUT, name + '.png'); return Image.open(done_one if os.path.exists(done_one) else os.path.join(SRC, name + '.png')).convert('RGBA')
def in_eye(x, y, grow=0): return min(ell(x, y, ex, ey, 17 + grow, 15 + grow) for ex, ey in EYES) < 1
ZONE_M = L([255 if ell(x, y, *ZONE) < 1 and not in_eye(x, y, -2.5) else 0 for x, y in XY()])   # (up to the eyes' own rims: a smile's corners and a snout's ring reach that far)

def body_like(im):   # a mask of plain body in the face crop, and the body's hue
    px = list(im.getdata()); belly = []
    for y in range(150, 200):
        for x in range(70, 186):
            r, g, b, a = px[y * N + x]
            if a > 200:
                h, s, v = colorsys.rgb_to_hsv(r / 255., g / 255., b / 255.)
                if s > .3 and v > .4 and ell(x, y, 128, 175, 58, 25) < 1: belly.append((h * 360, s))
    red = sum(1 for h, s in belly if h > 328 or h < 22) > len(belly) / 2
    bh = (median([(h + 180) % 360 for h, s in belly]) - 180) % 360 if red else median([h for h, s in belly]); bs = median([s for h, s in belly])
    out = []
    for x, y in XY():
        r, g, b, a = px[y * N + x]; h, s, v = colorsys.rgb_to_hsv(r / 255., g / 255., b / 255.)
        out.append(255 if a > 200 and hd(h * 360, bh) < 13 and (s > .74 * bs or v > .9) and v > .45 and not in_eye(x, y, 5) else 0)
    return L(out), bh, bs

def wipe(im, hole):   # the crop as RGB with the hole filled from the body round it, grown inward ring by ring
    crop = im.crop(C).convert('RGB'); like, bh, bs = body_like(im)
    near = blur(hole, 2).point(lambda v: 255 if v > 12 else 0)
    known = ImageChops.multiply(like, ImageChops.invert(near)); todo = hole.copy(); ch = list(crop.split())
    need = 56
    for _ in range(80):
        if not todo.getbbox(): break
        w = blur(known, 3); wl = w.load(); tl = todo.load(); new = [0] * (W * Hh); hit = False
        bl = [blur(ImageChops.multiply(c, known), 3).load() for c in ch]; cl = [c.load() for c in ch]
        for i in range(W * Hh):
            x, y = i % W, i // W
            if tl[x, y] and wl[x, y] >= need:
                for k in range(3): cl[k][x, y] = min(255, int(bl[k][x, y] * 255. / wl[x, y] + .5))
                new[i] = 255; hit = True
        if not hit:   # no body near enough: reach further rather than leave the smear
            need //= 2
            if need < 3: break
            continue
        nm = L(new); known = ImageChops.lighter(known, nm); todo = ImageChops.subtract(todo, nm)
    full = ImageChops.lighter(known, hole); wl = blur(full, 2.5).load()   # one smoothing pass over the filled part
    sm = [blur(ImageChops.multiply(c, full), 2.5).load() for c in ch]
    out = Image.merge('RGB', [L([min(255, sm[k][i % W, i // W] * 255. / max(1, wl[i % W, i // W])) for i in range(W * Hh)]) for k in range(3)])
    return Image.composite(out, Image.merge('RGB', ch), blur(hole, 1.2))

def matte(a, b, lo=6, span=24):   # how far picture a is from its wiped self b: where the mouth is
    pa, pb = a.load(), b.load()
    return L([255 * max(0., min(1., (max(abs(pa[i % W, i // W][k] - pb[i % W, i // W][k]) for k in range(3)) - lo) / span)) for i in range(W * Hh)])

def lay(tb, d, db, how):   # the donor's mouth on the wiped target. 'copy': as it is (same body colour); 'ratio': its lines as darkening, its light parts copied
    al = matte(d, db).load(); pt, pd, pb = tb.load(), d.load(), db.load(); out = []
    for i in range(W * Hh):
        x, y = i % W, i // W; t, dd, bb = pt[x, y], pd[x, y], pb[x, y]; a = al[x, y] / 255.
        dark = sum(dd) < sum(bb)
        if how == 'ratio' and dark: out.append(tuple(min(255, int(t[k] * dd[k] / max(1, bb[k]) + .5)) for k in range(3)))
        else: out.append(tuple(int(t[k] * (1 - a) + dd[k] * a + .5) for k in range(3)))
    o = Image.new('RGB', (W, Hh)); o.putdata(out); return o

def put(im, crop, mask):   # the repaired crop back into the picture, inside the mask only
    base = im.crop(C).convert('RGB'); res = Image.composite(crop, base, blur(mask, 1.4)); res.putalpha(im.crop(C).split()[3])
    out = im.copy(); out.paste(res, (C[0], C[1])); return out

os.makedirs(OUT, exist_ok=True); done = []
def save(name, im): im.save(os.path.join(OUT, name + '.png')); done.append(name)
def transplant(target, donor, how):
    t, d = load(target), load(donor)
    save(target, put(t, lay(wipe(t, ZONE_M), d.crop(C).convert('RGB'), wipe(d, ZONE_M), how), ZONE_M))
# The rabbit, happy: its face was the bear's (snout and ring). The same green body, so the plain one's whole mouth
# area goes over it, with a soft edge.
t = load('zakis-happy'); save('zakis-happy', put(t, Image.composite(load('pufs-happy').crop(C).convert('RGB'), t.crop(C).convert('RGB'), blur(ZONE_M, 2.5)), blur(ZONE_M, 4).point(lambda v: 255 if v > 6 else 0)))

# The cat's and the horned one's green mouths: the line kept its old red-brown under the recoloured one. That line takes
# the green line's dark colour (their white fang, the eyes and the cheeks are not in it).
def relines(name):
    im = load(name); like, bh, bs = body_like(im); crop = im.crop(C).convert('RGB'); px = crop.load(); zl = ZONE_M.load(); n = 0
    for i in range(W * Hh):
        x, y = i % W, i // W
        if not zl[x, y]: continue
        r, g, b = px[x, y]; h, sat, v = colorsys.rgb_to_hsv(r / 255., g / 255., b / 255.)
        if v < .8 and sat > .2 and hd(h * 360, bh) > 25:
            nr, ng, nb = colorsys.hsv_to_rgb(((bh + 8) % 360) / 360., .72, max(.44, min(.6, v))); px[x, y] = (int(nr * 255), int(ng * 255), int(nb * 255)); n += 1
    save(name, put(im, Image.composite(blur(crop, .6), crop, blur(ZONE_M, 1)), ZONE_M)); return n   # (a touch soft: the line was one hard pixel wide)
print('recoloured line pixels:', relines('mizi-happy'), relines('koro-happy'))

# The chick. Its beak is the same lips in the four colours, drawn in the body's colour; in the yellow picture they are
# orange already. That beak, a touch deeper, goes on all seven pictures: where the yellow picture is more orange than
# its body is the beak's shape.
Y = load('cekuls-normal'); yc = Y.crop(C).convert('RGB'); yp = yc.load(); al = []; bk = []
for i in range(W * Hh):
    x, y = i % W, i // W; r, g, b = yp[x, y]; h, sat, v = colorsys.rgb_to_hsv(r / 255., g / 255., b / 255.)
    inside = max(0., min(1., (1.15 - ell(C[0] + x, C[1] + y, 128, 141, 24, 14)) / .3))
    a = max(0., min(1., (45.5 - h * 360) / 6.)) if sat > .45 and h * 360 < 60 else 0.
    al.append(255 * a * inside)
    nr, ng, nb = colorsys.hsv_to_rgb(max(0, h * 360 - 6) / 360., min(1., sat * 1.08), v); bk.append((int(nr * 255), int(ng * 255), int(nb * 255)))
alpha = blur(L(al), .7); beak_px = Image.new('RGB', (W, Hh)); beak_px.putdata(bk)
solid = blur(alpha, 1.5).point(lambda v: 255 if v > 90 else 0)
rim = blur(ImageChops.subtract(blur(solid, 1.4).point(lambda v: 255 if v > 30 else 0), blur(solid, 1.4).point(lambda v: 255 if v > 215 else 0)), .8)
rimmed = Image.composite(Image.eval(beak_px, lambda v: int(v * .74)), beak_px, rim.point(lambda v: int(v * .8)))
cover = ImageChops.lighter(alpha, blur(solid, .9))   # the whole shape, its glints too: on a wiped face the body showed through them
print('beak shape px:', sum(1 for v in solid.getdata() if v), 'box', solid.getbbox())
for name in ('cekuls-happy', 'cekuls-normal', 'cekuls-tired', 'cekuls-very-tired'):
    t = load(name); save(name, put(t, Image.composite(rimmed, t.crop(C).convert('RGB'), cover), blur(solid, 3).point(lambda v: 255 if v > 4 else 0)))
for name in ('cekuls-hold-low', 'cekuls-sip-low', 'cekuls-hold-crit'):
    t = load(name); save(name, put(t, Image.composite(rimmed, wipe(t, ZONE_M), cover), ZONE_M))

# The cheeks of the yellow, orange and red pictures: the right one came out grey or brown, the left one pink. Both are
# wiped to the body's colour and get the same soft blush (the green ones' cheeks are their own pink and stay).
CHEEKS = [(79, 145), (175, 143)]
CHEEK_M = L([255 if min(ell(x, y, cx, cy, 20, 15) for cx, cy in CHEEKS) < 1 and not in_eye(x, y, -2.5) else 0 for x, y in XY()])
BLUSH = {'normal': ((255, 138, 128), .36), 'tired': ((255, 104, 84), .28), 'very-tired': ((255, 142, 150), .24), 'hold-crit': ((255, 142, 150), .24)}
for k in ['pufs', 'astonis', 'lacis', 'zakis', 'antenas', 'cekuls', 'mizi', 'lumo', 'koro', 'aksi', 'asns', 'pele']:
    for st, (col, strength) in BLUSH.items():
        t = load(k + '-' + st); clean = wipe(t, CHEEK_M)
        glow = blur(L([255 * strength * max(0., 1 - min(ell(x, y, cx, cy, 13, 8.5) for cx, cy in CHEEKS)) for x, y in XY()]), 2.4)
        save(k + '-' + st, put(t, Image.composite(Image.new('RGB', (W, Hh), col), clean, glow), blur(CHEEK_M, 3).point(lambda v: 255 if v > 6 else 0)))
print('written:', len(set(done)), 'pictures')
