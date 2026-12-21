"""RG Toy: Lilita One (SIL OFL 1.1) with the Latvian letters it lacks. python3 build-toy-font.py LilitaOne-Regular.ttf out.woff2
The licence reserves the name Lilita, so the changed font has its own; the licence text ships beside it."""
import sys
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools import subset

f = TTFont(sys.argv[1]); gs = f.getGlyphSet(); cm = f.getBestCmap()
def box(g):
    p = BoundsPen(gs); gs[g].draw(p); return p.bounds
def flat(pen, g, t=(1, 0, 0, 1, 0, 0)):
    # DecomposingRecordingPen exists for this, a TransformPen over each component does the same
    glyph = f['glyf'][g]
    if glyph.isComposite():
        for c in glyph.components:
            a, b = c.getComponentInfo(); flat(pen, a, tuple(b[:4]) + (b[4] + t[4], b[5] + t[5]) if t[:4] == (1, 0, 0, 1) else t)
    else: glyph.draw(TransformPen(pen, t), f['glyf'])
em = f['head'].unitsPerEm
stem = box(cm[ord('-')]); bar = stem[3] - stem[1]
gap = box(cm[ord('i')])[3] - box(cm[ord('ı')])[3] - bar if ord('ı') in cm else em * .05
gap = max(em * .035, min(em * .06, gap))
comma = box(cm[ord(',')]); caron = box(cm[ord('ˇ')])
made = {}
def make(ch, base, kind):
    g = cm[ord(base)]; x0, y0, x1, y1 = box(g); mid = (x0 + x1) / 2; pen = TTGlyphPen(None); flat(pen, g)
    if kind == 'macron':
        w = max((x1 - x0) * .74, em * .2) / 2; h = bar * .72; y = y1 + gap; s = h * .16
        pts = [(mid - w, y), (mid - w + s, y + h), (mid + w - s * .4, y + h * 1.06), (mid + w, y + h * .06)]   # flared like the letters
        pen.moveTo(pts[0]); [pen.lineTo(p) for p in pts[1:]]; pen.closePath()
    elif kind == 'caron':
        flat(pen, cm[ord('ˇ')], (1, 0, 0, 1, mid - (caron[0] + caron[2]) / 2, y1 + gap - caron[1]))
    elif kind == 'below':
        k = .72; flat(pen, cm[ord(',')], (k, 0, 0, k, mid - k * (comma[0] + comma[2]) / 2, y0 - gap * .7 - k * comma[3]))
    elif kind == 'above':   # ģ: the comma stands on its head
        k = .72; flat(pen, cm[ord(',')], (-k, 0, 0, -k, mid + k * (comma[0] + comma[2]) / 2, y1 + gap * .7 + k * comma[3]))
    name = 'uni%04X' % ord(ch); made[ord(ch)] = (name, pen.glyph(), f['hmtx'][g])
for ch, b in zip('āēūĀĒĪŪ', 'aeuAEIU'): make(ch, b, 'macron')
make('ī', 'ı', 'macron'); make('č', 'c', 'caron'); make('Č', 'C', 'caron'); make('ģ', 'g', 'above')
for ch, b in zip('ķļņĶĻŅĢ', 'klnKLNG'): make(ch, b, 'below')
order = f.getGlyphOrder()[:]
for code, (name, glyph, m) in made.items():
    if name not in order: order.append(name)
    f['glyf'].glyphs[name] = glyph; f['hmtx'].metrics[name] = m
    for t in f['cmap'].tables:
        if t.isUnicode(): t.cmap[code] = name
f.setGlyphOrder(order); f['glyf'].glyphOrder = order
for name, _, m in made.values():
    g = f['glyf'][name]; g.recalcBounds(f['glyf']); f['hmtx'][name] = (m[0], g.xMin)
top = max(f['glyf'][n].yMax for n, _, _ in made.values()); low = min(f['glyf'][n].yMin for n, _, _ in made.values())
f['OS/2'].usWinAscent = max(f['OS/2'].usWinAscent, top); f['OS/2'].usWinDescent = max(f['OS/2'].usWinDescent, -low)
for r in f['name'].names:
    if r.nameID in (1, 3, 4, 6, 16): r.string = 'RGToy' if r.nameID == 6 else 'RG Toy'
for t in ('DSIG', 'FFTM'):
    if t in f: del f[t]
o = subset.Options(); o.layout_features = ['*']; o.name_IDs = ['*']; o.flavor = 'woff2'; o.hinting = False
s = subset.Subsetter(o); s.populate(unicodes=[*range(32, 127), *map(ord, '×–—·…„”“’%'), *map(ord, 'āčēģīķļņšūžĀČĒĢĪĶĻŅŠŪŽõäöüÕÄÖÜ')]); s.subset(f)
f.flavor = 'woff2'; f.save(sys.argv[2])
assert all(ord(c) in TTFont(sys.argv[2]).getBestCmap() for c in 'āčēģīķļņšūžĀČĒĢĪĶĻŅŠŪŽ0123456789')
