#!/usr/bin/env python3
"""Build the three SVG decorations retained by the RG card picker."""
import os

ROOT = os.path.join(os.path.dirname(__file__), '..', 'kalendars', 'data', 'card-addons')
OUT = os.path.join(ROOT, 'focus-v1')
WHITE = '#f4f2ec'

def svg(name, body, vb, extra=''):
    with open(os.path.join(OUT, name + '.svg'), 'w') as f:
        w, h = vb.split()[2:]
        # Intrinsic size = the viewBox: <img> then knows its aspect (and naturalWidth for effects).
        f.write('<svg xmlns="http://www.w3.org/2000/svg" width="%s" height="%s" viewBox="%s"%s>%s</svg>\n' % (w, h, vb, extra, body))

MONO = "font-family='SF Mono,Menlo,Consolas,monospace'"

svg('label-rec', f"<g fill='none' stroke='{WHITE}' stroke-width='1.6' stroke-linecap='square'><path d='M3 14V3h11M186 3h11v11M3 56v11h11M186 67h11V56'/></g>"
    f"<circle cx='26' cy='35' r='7' fill='#ff4b3e'/><g fill='{WHITE}' {MONO} font-weight='600'><text x='40' y='41' font-size='17' letter-spacing='1'>REC</text><text x='182' y='41' font-size='15' text-anchor='end'>00:24:00</text></g>", '0 0 200 70')

def light(name, defs, body):
    svg(name, '<defs>%s</defs>%s' % (defs, body), '0 0 100 100', " preserveAspectRatio='none'")
def rg(id_, stops, cx=.5, cy=.5, r=.5):
    return "<radialGradient id='%s' cx='%s' cy='%s' r='%s'>%s</radialGradient>" % (id_, cx, cy, r, ''.join("<stop offset='%s' stop-color='%s' stop-opacity='%s'/>" % st for st in stops))
light('light-leak-warm', rg('a', [(0, '#ffb35a', .85), (.35, '#f67a18', .45), (1, '#f25a1e', 0)]) + rg('b', [(0, '#ff5a3c', .5), (1, '#ff5a3c', 0)]),
      "<ellipse cx='96' cy='4' rx='62' ry='54' fill='url(#a)'/><ellipse cx='100' cy='40' rx='16' ry='30' fill='url(#b)'/>")
light('light-shine', "<linearGradient id='s' x1='0' y1='0' x2='1' y2='1'><stop offset='.28' stop-color='#fff' stop-opacity='0'/><stop offset='.42' stop-color='#fff' stop-opacity='.2'/><stop offset='.46' stop-color='#fff' stop-opacity='.05'/><stop offset='.52' stop-color='#fff' stop-opacity='.16'/><stop offset='.62' stop-color='#fff' stop-opacity='0'/></linearGradient>",
      "<rect width='100' height='100' fill='url(#s)'/>")
print('ok', sorted(os.listdir(OUT)))
