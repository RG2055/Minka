#!/usr/bin/env python3
"""The square white gloss low on the belly's left of the side cards' Nogurumiņi (kalendars/assets/butnes), taken off
(the user: "only that gloss"), after scripts/nogurumini-repair.py. Each row inside its box is drawn again from the
body's own colour at the box's left and right edge (so the belly's horizontal ridges stay), only where a pixel is
lighter than that. Only the 256 px poses: the hold-* ones are Nano Banana's 512 px (scripts/nogurumini-native-cutout.py)
and have no such gloss; this never writes them.
  python3 scripts/nogurumini-gloss.py <repair's out folder> <the build's out_png> <out folder>
then each PNG: cwebp -q 88 -alpha_q 95 <png> -o kalendars/assets/butnes/<name>.webp (and a new ?v= for the pictures).
PIL only. Nothing but the out folder is written."""
import sys, os
from PIL import Image

KINDS = 'aksi antenas asns astonis cekuls koro lacis lumo mizi pele pufs zakis'.split()
STATES = ['happy', 'normal', 'tired', 'very-tired', 'sip-low']
BOX = (60, 156, 112, 200)   # x0, y0, x1, y1: the gloss sits at about 68..102 x 166..192 in every 256 px picture
FEATHER = 6                 # the box's soft rim, px


def lum(p): return .299 * p[0] + .587 * p[1] + .114 * p[2]
def smooth(t): t = max(0., min(1., t)); return t * t * (3 - 2 * t)
def mid(vals): vals = sorted(vals); return vals[len(vals) // 2]


def deglare(im):
    im = im.copy(); px = im.load()
    x0, y0, x1, y1 = BOX
    for y in range(y0, y1):
        L = [mid([px[x, y][c] for x in range(x0 - 3, x0 + 1)]) for c in range(3)]
        R = [mid([px[x, y][c] for x in range(x1, x1 + 4)]) for c in range(3)]
        for x in range(x0, x1):
            p = px[x, y]
            if p[3] < 250: continue
            t = (x - x0) / (x1 - x0)
            base = [L[c] + (R[c] - L[c]) * t for c in range(3)]
            rim = smooth(min(x - x0, x1 - 1 - x, y - y0, y1 - 1 - y) / FEATHER)
            m = rim * smooth((lum(p) - lum(base) + 2) / 8)   # only what is lighter than the body there
            if m <= 0: continue
            px[x, y] = tuple(round(p[c] + (base[c] - p[c]) * m) for c in range(3)) + (p[3],)   # no grain: the gloss's own sparkle drew its box again
    return im


if __name__ == '__main__':
    assert smooth(2) == 1 and smooth(-1) == 0 and mid([3, 1, 2]) == 2
    REP, SRC, OUT = sys.argv[1:4]
    for k in KINDS:
        for st in STATES:
            n = k + '-' + st; f = os.path.join(REP, n + '.png')
            im = deglare(Image.open(f if os.path.exists(f) else os.path.join(SRC, n + '.png')).convert('RGBA'))
            im.save(os.path.join(OUT, n + '.png'))
    print('written:', len(KINDS) * len(STATES))
