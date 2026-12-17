# Konfektes 2.0: the Blender renders (512 px PNG) -> the game's sprites (256 px WebP, alpha kept), kalendars/assets/candy/d/
#   python3 tools/blender/candy2_pack.py design/konfektes-2/D/raw
import sys, os, glob
from PIL import Image, ImageDraw, ImageChops, ImageFilter
FULL = {'jelly1', 'jelly2', 'lock', 'choc', 'ice1', 'ice2'}   # cell-filling sprites keep their square
SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'kalendars', 'assets', 'candy', 'd')
os.makedirs(OUT, exist_ok=True)
total = 0
for f in sorted(glob.glob(os.path.join(SRC, '*.png'))):
    if os.path.basename(f) in {'p17.png', 'p17h.png', 'p17v.png'}:
        continue  # These sprites are now baked directly by tools/candy-gold.mjs.
    side = 96 if os.path.basename(f).startswith('fx_') else 256   # particles are drawn a few px wide
    im = Image.open(f).convert('RGBA').resize((side, side), Image.LANCZOS)
    if os.path.basename(f)[:-4] not in FULL:   # a sweet's shadow fades out before the sprite's edge: no square shows on the board
        r, g, b, al = im.split(); m = Image.new('L', im.size, 0); e = side * 0.04; ImageDraw.Draw(m).ellipse((e, e, side - e, side - e), fill=255)
        im = Image.merge('RGBA', (r, g, b, ImageChops.multiply(al, m.filter(ImageFilter.GaussianBlur(side * 0.04)))))
    else:   # a cell sprite: the shadow catcher's faint haze over the whole square taken out, and its cast shadow
        # faded before the square's edge (else on a light sheet, the level's intro, it shows as a grey tile with a cut corner)
        r, g, b, al = im.split(); mx = ImageChops.lighter(ImageChops.lighter(r, g), b)
        sh = ImageChops.multiply(mx.point(lambda v: 255 if v < 40 else 0), al.point(lambda v: 255 if v < 170 else 0))   # dark and see-through: shadow, not sweet
        m = Image.new('L', im.size, 0); e = side * 0.07; ImageDraw.Draw(m).rounded_rectangle((e, e, side - e, side - e), radius=side * 0.2, fill=255)
        soft = ImageChops.multiply(al.point(lambda v: int(max(0, v - 16) * 0.8)), m.filter(ImageFilter.GaussianBlur(side * 0.04)))
        im = Image.merge('RGBA', (r, g, b, Image.composite(soft, al, sh)))
    dst = os.path.join(OUT, os.path.basename(f)[:-4] + '.webp')
    im.save(dst, 'WEBP', quality=88, alpha_quality=90, method=6)
    total += os.path.getsize(dst)
print('%d sprites, %.0f KB' % (len(glob.glob(os.path.join(OUT, '*.webp'))), total / 1024))
