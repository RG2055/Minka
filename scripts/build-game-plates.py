"""Draws the games' plates and frames (kalendars/assets/candy/kit/*.svg), used as border-image in candy-game.css."""
import os
OUT = os.path.join(os.path.dirname(__file__), '..', 'kalendars', 'assets', 'candy', 'kit')
os.makedirs(OUT, exist_ok=True)
GOLD = '<linearGradient id="g" x2="0" y2="1"><stop stop-color="#fff6c2"/><stop offset=".22" stop-color="#ffd35c"/><stop offset=".5" stop-color="#c47a1a"/><stop offset=".72" stop-color="#f3b63c"/><stop offset="1" stop-color="#8a4a10"/></linearGradient>'
def svg(name, w, h, defs, body):
    open(f'{OUT}/{name}.svg', 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}"><defs>{defs}</defs>{body}</svg>')
def hexa(i, w=160, h=60, top=1, cut=22):   # a bar with pointed ends, i px inside its outline
    m = top + h / 2 - .5; k = i * 1.35
    return f'M{1+k:g} {m:g}L{cut+i*.55:g} {top+i}H{w-cut-i*.55:g}L{w-1-k:g} {m:g}L{w-cut-i*.55:g} {top+h-1-i}H{cut+i*.55:g}z'
def gem(x, y, r=8):
    return (f'<path fill="#5f3006" d="M{x} {y-r-2.5}l{r+2.5} {r+2.5}-{r+2.5} {r+2.5}-{r+2.5}-{r+2.5}z"/><path fill="#ffe08a" d="M{x} {y-r-1}l{r+1} {r+1}-{r+1} {r+1}-{r+1}-{r+1}z"/>'
            f'<path fill="#c1082c" d="M{x} {y-r+1.500}l{r-1.5} {r-1.5}-{r-1.5} {r-1.5}-{r-1.5}-{r-1.5}z"/><path fill="#ff5d70" d="M{x} {y-r+1.500}v{r-1.5}h-{r-1.5}z"/><path fill="#ffc3c6" d="M{x-3.4} {y-1}l3-3.200v3.200z"/>')
FACES = {'ruby': ('#ff5a78', '#d4153f', '#8e0628'), 'green': ('#7fd63c', '#3c9c17', '#1d5f0a'), 'blue': ('#45b6ee', '#1674bd', '#0b437f'), 'navy': ('#1f6aa8', '#123f78', '#0a2650')}
for n, (a, b, c) in FACES.items():
    face = f'<linearGradient id="f" x2="0" y2="1"><stop stop-color="{a}"/><stop offset=".48" stop-color="{b}"/><stop offset=".52" stop-color="{b}"/><stop offset="1" stop-color="{c}"/></linearGradient>'
    base = (f'<path fill="#4a2205" d="{hexa(0, top=4)}"/><path fill="#4a2205" d="{hexa(0)}"/><path fill="url(#g)" d="{hexa(1.5)}"/><path fill="#5a2a06" d="{hexa(6)}"/><path fill="url(#f)" d="{hexa(7.5)}"/>'
            f'<path fill="#fff" fill-opacity=".2" d="M{22+4.6:g} 9.500H{138-4.6:g}L146 23H14z"/>')
    svg('plate-' + n, 160, 64, GOLD + face, base)
    if n != 'navy': svg('gem-' + n, 160, 64, GOLD + face, base + gem(31, 30.5) + gem(129, 30.5))
def octa(i, s=96, c=24):
    k = c + i * .41; e = s - i
    return f'M{k:g} {i}H{s-k:g}L{e} {k:g}V{s-k:g}L{s-k:g} {e}H{k:g}L{i} {s-k:g}V{k:g}z'
CORNERS = ''.join(f'<g transform="translate({x} {y}) scale({sx} {sy})"><path fill="#4a2205" d="M0 0h19L0 19z"/><path fill="url(#g)" d="M1.500 1.500h14l-14 14z"/><path fill="#fff3b8" d="M1.500 1.500h14l-3 3H4.500v8l-3 3z"/></g>' for x, y, sx, sy in ((0, 0, 1, 1), (96, 0, -1, 1), (0, 96, 1, -1), (96, 96, -1, -1)))
def ring(a, b, fill): return f'<path fill="{fill}" fill-rule="evenodd" d="{octa(a)}{octa(b)}"/>'
RING = ring(0, 8, '#4a2205') + ring(1.5, 6.5, 'url(#g)') + ring(1.5, 3, '#fff0a8')
svg('frame', 96, 96, GOLD, RING + CORNERS)
svg('frame-paper', 96, 96, GOLD, f'<path fill="#fff4dc" d="{octa(4)}"/>' + ring(8, 10, '#e9c48c') + RING + CORNERS)
svg('frame-crystal', 96, 96, GOLD, f'<path fill="#0e437f" d="{octa(4)}"/>' + ring(8, 10, '#2f8cc4') + RING + CORNERS)
