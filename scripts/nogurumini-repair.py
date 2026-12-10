# The side cards' creatures ("Gummy Bear" set, kalendars/assets/butnes): repairs what the set's own build left in the faces.
#   python3 scripts/nogurumini-repair.py <folder of the build's lossless 256 px PNGs> <out folder>
# then each written PNG: cwebp -q 88 -alpha_q 95 <png> -o kalendars/assets/butnes/<name>.webp (and a new ?v= for the pictures).
# What it does: the rabbit's happy face (it had the bear's snout), the cat's and the horned one's green mouths (a red
# line under the green one), the chick's beak (one orange beak in all seven pictures) and the cheeks of the yellow,
# orange and red pictures (the right one grey: mended on the picture's own shading, with the left one's blush),
# and the stray strokes beside the body of three kinds in the pictures where the paws are up.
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
        if v < .85 and sat > .15 and hd(h * 360, bh) > 18:
            nr, ng, nb = colorsys.hsv_to_rgb(((bh + 8) % 360) / 360., .72, max(.44, min(.6, v))); px[x, y] = (int(nr * 255), int(ng * 255), int(nb * 255)); n += 1
    save(name, put(im, Image.composite(blur(crop, .6), crop, blur(ZONE_M, 1)), ZONE_M)); return n   # (a touch soft: the line was one hard pixel wide)
def one_line(name, donor):   # two lines (a teal one over the old red-brown one): both are wiped, and the mouth's line is
    # drawn once, in the green line's colour, where the donor picture of the same creature has its own. Its fang stays.
    im = load(name); like, bh, bs = body_like(im); px = im.crop(C).convert('RGB').load(); zl = ZONE_M.load(); vals = []
    for i in range(W * Hh):
        x, y = i % W, i // W; r, g, b = px[x, y]; h, sat, v = colorsys.rgb_to_hsv(r / 255., g / 255., b / 255.)
        line = sat > .3 and (v < .7 or hd(h * 360, bh) > 25)
        vals.append(255 if zl[x, y] and line and C[1] + y > 134 else 0)
    hole = blur(L(vals), 1.4).point(lambda v: 255 if v > 24 else 0)
    clean = wipe(im, hole)
    dn = load(donor); dp = dn.crop(C).convert('RGB').load(); m = []
    for i in range(W * Hh):
        x, y = i % W, i // W; r, g, b = dp[x, y]; h, sat, v = colorsys.rgb_to_hsv(r / 255., g / 255., b / 255.)
        m.append(255 * max(0., min(1., (.74 - v) / .16)) if zl[x, y] and sat > .3 and C[1] + y > 134 else 0)
    nr, ng, nb = colorsys.hsv_to_rgb(((bh + 8) % 360) / 360., .74, .40)
    drawn = Image.composite(Image.new('RGB', (W, Hh), (int(nr * 255), int(ng * 255), int(nb * 255))), clean, blur(L(m), .6))
    fang = []   # its white fang, as it was (the wipe's soft edge took some of it)
    for i in range(W * Hh):
        x, y = i % W, i // W; r, g, b = px[x, y]; h, sat, v = colorsys.rgb_to_hsv(r / 255., g / 255., b / 255.)
        fang.append(255 if zl[x, y] and sat < .3 and v > .72 and C[1] + y > 140 else 0)
    drawn = Image.composite(im.crop(C).convert('RGB'), drawn, blur(L(fang), .5))
    save(name, put(im, drawn, blur(ImageChops.lighter(hole, L(m)), 2).point(lambda v: 255 if v > 6 else 0)))
    return sum(1 for v in vals if v), sum(1 for v in m if v > 128)
print('lines wiped / drawn px:', one_line('koro-happy', 'koro-normal'), '| recoloured line pixels:', relines('mizi-happy'))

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

# The cheeks of the yellow, orange and red pictures: the left one is a soft blush, the right one came out grey or brown.
# Only the right one is mended. The body under it is a plane fitted to the body round it (lighter above, darker below,
# as the picture is), the picture's own fine light and shade stay on it, and it gets the left cheek's blush: what the
# left cheek adds to its own body. A wipe to one flat colour with a drawn oval on it looked painted on (the user).
LEFT, RIGHT = (79, 145), (175, 143)
def plane(crop, like, cx, cy, rx, ry):   # least squares a + b x + c y per channel over the body in a ring round the ellipse
    px = crop.load(); ll = like.load(); pts = []
    for i in range(W * Hh):
        x, y = i % W, i // W; e = ell(C[0] + x, C[1] + y, cx, cy, rx, ry)
        if 1.25 < e < 2.6 and ll[x, y]: pts.append((x, y, px[x, y]))
    n = len(pts); sx = sum(p[0] for p in pts); sy = sum(p[1] for p in pts); sxx = sum(p[0] ** 2 for p in pts); syy = sum(p[1] ** 2 for p in pts); sxy = sum(p[0] * p[1] for p in pts)
    det = lambda m: m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0])
    A = [[n, sx, sy], [sx, sxx, sxy], [sy, sxy, syy]]; d = det(A); out = []
    for k in range(3):
        bv = [sum(p[2][k] for p in pts), sum(p[0] * p[2][k] for p in pts), sum(p[1] * p[2][k] for p in pts)]
        co = [det([[bv[r] if c == j else A[r][c] for c in range(3)] for r in range(3)]) / d for j in range(3)]; out.append(co)
    return lambda x, y: tuple(out[k][0] + out[k][1] * x + out[k][2] * y for k in range(3))
mended = 0
for k in ['pufs', 'astonis', 'lacis', 'zakis', 'antenas', 'cekuls', 'mizi', 'lumo', 'koro', 'aksi', 'asns', 'pele']:
    for st in ('normal', 'tired', 'very-tired', 'hold-crit'):
        t = load(k + '-' + st); like, bh, bs = body_like(t); crop = t.crop(C).convert('RGB'); px = crop.load()
        fl = plane(crop, like, LEFT[0], LEFT[1], 17, 13); fr = plane(crop, like, RIGHT[0], RIGHT[1], 20, 15)
        mean = lambda c: tuple(sum(px[x, y][j] for y in range(c[1] - C[1] - 3, c[1] - C[1] + 4) for x in range(c[0] - C[0] - 4, c[0] - C[0] + 5)) / 63. for j in range(3))
        ml, mr = mean(LEFT), mean(RIGHT); bl_, br_ = fl(LEFT[0] - C[0], LEFT[1] - C[1]), fr(RIGHT[0] - C[0], RIGHT[1] - C[1])
        delta = tuple(ml[j] - bl_[j] for j in range(3))                      # the left cheek's blush over its body
        red = bh > 328 or bh < 22
        if red:   # (a red one's left cheek has a grey spot in its middle: its blush is read from its pink part only)
            pink = []
            for yy in range(LEFT[1] - 9, LEFT[1] + 10):
                for xx in range(LEFT[0] - 12, LEFT[0] + 13):
                    if ell(xx, yy, LEFT[0], LEFT[1], 12, 9) < 1:
                        q = px[xx - C[0], yy - C[1]]; f0 = fl(xx - C[0], yy - C[1]); hh, ss, vv = colorsys.rgb_to_hsv(q[0] / 255., q[1] / 255., q[2] / 255.)
                        if q[1] - f0[1] > 18 and ss > .3 and (hh > .9 or hh < .06): pink.append(tuple(q[j] - f0[j] for j in range(3)))
            delta = tuple(median([p_[j] for p_ in pink]) * .85 for j in range(3)) if len(pink) > 20 else (0, 0, 0)
        if max(abs(mr[j] - (br_[j] + delta[j])) for j in range(3)) < 13: continue   # the right one is already its like
        soft = blur(crop, 2.2).load(); out = []; hm = []
        sides = ((LEFT, fl, 17, 13), (RIGHT, fr, 20, 15)) if red else ((RIGHT, fr, 20, 15),)
        for i in range(W * Hh):
            x, y = i % W, i // W; X, Y = C[0] + x, C[1] + y; val = px[x, y]; inside = 0
            for (cx, cy), f_, rx, ry in sides:
                e = ell(X, Y, cx, cy, rx, ry)
                if e >= 1.5 or in_eye(X, Y, -2.5): continue
                a = 2.718281828 ** (-((X - cx) ** 2 / 98. + (Y - cy) ** 2 / 50.)); f = f_(x, y)
                val = tuple(max(0, min(255, int(f[j] + .45 * (px[x, y][j] - soft[x, y][j]) + a * delta[j] + .5))) for j in range(3)); inside = 255 if e < 1 else 0
            out.append(val); hm.append(inside)
        o = Image.new('RGB', (W, Hh)); o.putdata(out); hole = L(hm)
        save(k + '-' + st, put(t, Image.composite(o, crop, blur(hole, 3.2)), blur(hole, 5).point(lambda v: 255 if v > 4 else 0))); mended += 1
print('pictures with cheeks mended:', mended)

# The pictures where the paws are up (holding a drink, sipping): three kinds kept the outline of their own lowered arms
# as a thin stroke beside the body. What lies outside the plain creature's body there, beside it and below the ears,
# is taken away (the octopus' legs begin lower and stay).
for k, rows in (('lumo', (153, 204)), ('aksi', (142, 204)), ('astonis', (146, 193))):
    for st in ('hold-low', 'hold-crit', 'sip-low'):
        t = load(k + '-' + st); plain = load('pufs-' + st).split()[3].load(); al = t.split()[3]; pa = al.load(); cut = Image.new('L', (N, N), 0); pc = cut.load(); n = 0
        for y in range(rows[0], rows[1]):
            for x in list(range(36, 61)) + list(range(196, 221)):   # (the strokes hug the body: an ear's or a wing's tip further out is not touched)
                if pa[x, y] > 0 and plain[x, y] < 40: pc[x, y] = 255; n += 1
        t.putalpha(ImageChops.multiply(al, ImageChops.invert(cut.filter(ImageFilter.GaussianBlur(.5)).point(lambda v: min(255, v * 2)))))
        save(k + '-' + st, t)
print('written:', len(set(done)), 'pictures')
