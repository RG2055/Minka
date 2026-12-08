"""Pack the user's emoji Nogurumiņi (their own generated set, RG-nogurumini-v2: 512 px PNG, the head's centre at
256, 256 and 336 px across in every file) for the side cards (kalendars/js/page/mk-side-faces.js, kind 'emoji'):

  faces/crit/01..05        -> emoji/crit_1..5.webp   128 px, cut to the frame the other rows' faces have (the face's
                                                      radius 52.5 of 128); 06 is left out (the user's choice)
  faces/crit/07            -> emoji/crit_rare.webp    its nightcap whole, so its own box
  animations/<row>/<vessel>/01_hold -> emoji/<row>-<vessel>-hold.webp   192 px, the same frame as the faces
  ... 01_hold, 02_sip, 03_after     -> emoji/<row>-<vessel>-film.webp   the three side by side

Needs Pillow and cwebp.

    python3 scripts/build-emoji.py ~/Downloads/RG-nogurumini-v2
"""
import os
import subprocess
import sys
import tempfile

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.expanduser(sys.argv[1])
OUT = os.path.join(ROOT, 'kalendars', 'assets', 'butnes', 'emoji')
BOX = (51, 51, 461, 461)       # 336 px of head in 410: the faces' frame (105 of 256)
RARE_BOX = (82, 12, 502, 432)  # the nightcap whole


def webp(im, box, size, out, q=84):
    with tempfile.NamedTemporaryFile(suffix='.png') as t:
        im.crop(box).resize(size, Image.LANCZOS).save(t.name)
        subprocess.run(['cwebp', '-quiet', '-q', str(q), '-alpha_q', '90', '-m', '6', t.name, '-o', out], check=True)
    return os.path.getsize(out)


os.makedirs(OUT, exist_ok=True)
total = 0
for i, name in enumerate(('01_heavy_eyelids', '02_deep_yawn', '03_microsleep', '04_dozing_z', '05_fatigue_tear'), 1):
    im = Image.open(os.path.join(SRC, 'faces', 'crit', name + '.png')).convert('RGBA')
    total += webp(im, BOX, (128, 128), os.path.join(OUT, 'crit_%d.webp' % i))
total += webp(Image.open(os.path.join(SRC, 'faces', 'crit', '07_rare_nightcap.png')).convert('RGBA'), RARE_BOX, (128, 128), os.path.join(OUT, 'crit_rare.webp'))
F = 192
for row in ('high', 'mid', 'low', 'crit'):
    for vessel in ('can', 'cup'):
        frames = [Image.open(os.path.join(SRC, 'animations', row, vessel, f + '.png')).convert('RGBA').crop(BOX).resize((F, F), Image.LANCZOS)
                  for f in ('01_hold', '02_sip', '03_after')]
        total += webp(frames[0], (0, 0, F, F), (F, F), os.path.join(OUT, '%s-%s-hold.webp' % (row, vessel)))
        strip = Image.new('RGBA', (F * 3, F))
        for n, fr in enumerate(frames):
            strip.paste(fr, (n * F, 0))
        total += webp(strip, (0, 0, F * 3, F), (F * 3, F), os.path.join(OUT, '%s-%s-film.webp' % (row, vessel)))
print('emoji: 6 crit faces, 8 holds, 8 films, %d KB' % (total // 1024))
