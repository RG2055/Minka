# Konfektes: the game's interface art, drawn here and written as static SVG files (kalendars/assets/candy/).
# Run after changing a shape or a colour:  python3 tools/candy-art.py
# Every colour ramp is picked by hand and turns towards its neighbour hue as it gets lighter or darker
# (pink: coral light, wine shade; mint: lime-white light, blue-teal shade; yellow: lemon light, orange shade),
# never one hex lightened. Everything is still: a file is painted once and costs nothing while the game runs.
import math, os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'kalendars', 'assets', 'candy')
os.makedirs(OUT, exist_ok=True)

PINK = dict(hi='#FFD0D4', a='#FF8FB0', b='#F4478C', c='#D4246F', lip='#A8165B', ink='#7A0E44')
TEAL = dict(hi='#D4FFF0', a='#74EED4', b='#24C6B4', c='#109C9E', lip='#0B7684', ink='#075664')
CREAM = dict(hi='#FFFFFF', a='#FFFAEA', b='#FFF0CE', c='#FFDFB0', lip='#F0B07A', ink='#C07844')
YELL = dict(hi='#FFFDD6', a='#FFF48A', b='#FFDD3C', c='#FFC81E', lip='#F5A313', ink='#B56A08')
RED = dict(hi='#FFC4B0', a='#FF8672', b='#F2334F', c='#C8163F', lip='#980E36', ink='#6E0A2C')


def save(name, w, h, body, extra=''):
    with open(os.path.join(OUT, name), 'w') as f:
        f.write('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %g %g" width="%g" height="%g"%s>%s</svg>\n' % (w, h, w, h, extra, body))


def rr(x, y, w, h, r):
    r = min(r, w / 2, h / 2)
    return 'M%g %gH%gA%g %g 0 0 1 %g %gV%gA%g %g 0 0 1 %g %gH%gA%g %g 0 0 1 %g %gV%gA%g %g 0 0 1 %g %gZ' % (
        x + r, y, x + w - r, r, r, x + w, y + r, y + h - r, r, r, x + w - r, y + h, x + r, r, r, x, y + h - r, y + r, r, r, x + r, y)


def grad(i, p, x2=0, y2=1):
    return '<linearGradient id="%s" x1="0" y1="0" x2="%g" y2="%g"><stop offset="0" stop-color="%s"/><stop offset=".5" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % (i, x2, y2, p['a'], p['b'], p['c'])


# a candy body: a dark contour, a lip under the face (its thickness), the face in its ramp, a wet light along the top
def body(w, h, r, p, lip=7, gloss=True, extra='', face_extra=''):
    fh = h - 6 - lip
    s = '<defs>' + grad('g', p) + extra + '</defs>'
    s += '<path d="%s" fill="%s"/>' % (rr(0, 0, w, h, r), p['ink'])
    s += '<path d="%s" fill="%s"/>' % (rr(3, 3, w - 6, h - 6, r - 3), p['lip'])
    s += '<path d="%s" fill="url(#g)"/>' % rr(3, 3, w - 6, fh, r - 3)
    s += face_extra
    # the light the table throws back, along the face's lower edge
    s += '<path d="M%g %gH%g" stroke="%s" stroke-width="2" stroke-linecap="round" opacity=".45" fill="none"/>' % (r * .8 + 3, 3 + fh - 3.5, w - r * .8 - 3, p['hi'])
    if gloss:
        gx = max(8, r * .42 + 3)
        s += '<path d="%s" fill="#fff" opacity=".55"/>' % rr(gx, 7, w - 2 * gx, min(9, fh * .2), 5)
        s += '<circle cx="%g" cy="%g" r="2.4" fill="#fff" opacity=".8"/>' % (gx + 1, 7 + min(9, fh * .2) + 6)
    return s


# ── nine-slice bodies (border-image): the level card, the points panel, the dialog card, the pill buttons ──
save('card-pink.svg', 120, 108, body(120, 108, 30, PINK))
stripe = '<pattern id="st" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(-38)"><rect width="14" height="14" fill="#FFF6E6"/><rect width="7" height="14" fill="#FF7FA8"/></pattern>'
# the points panel: marshmallow cream, its lip a twisted candy stick
save('card-cream.svg', 120, 108,
     '<defs>' + grad('g', CREAM) + stripe + '</defs>'
     + '<path d="%s" fill="%s"/>' % (rr(0, 0, 120, 108, 30), CREAM['ink'])
     + '<path d="%s" fill="url(#st)"/>' % rr(3, 3, 114, 102, 27)
     + '<path d="%s" fill="#D4246F" opacity=".18"/>' % rr(3, 60, 114, 45, 27)
     + '<path d="%s" fill="url(#g)"/>' % rr(3, 3, 114, 92, 27)
     + '<path d="M27 91.500H93" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".7" fill="none"/>'
     + '<path d="%s" fill="#fff" opacity=".85"/>' % rr(15, 7, 90, 8, 4))
# (the dialogs' buttons are flat fills in the page's own CSS: no pill pictures)


# ── the round and the square button (fixed shapes: used whole) ──
def squircle(p):
    s = body(128, 128, 40, p, lip=9, gloss=False)
    s += '<path d="M24 34C26 17 38 11 54 11H74C90 11 102 17 104 34C80 25 48 25 24 34Z" fill="#fff" opacity=".5"/>'
    s += '<circle cx="27" cy="45" r="3.4" fill="#fff" opacity=".8"/>'
    return s


save('btn-yellow.svg', 128, 128, squircle(YELL))
save('btn-pink.svg', 128, 128, squircle(PINK))
save('btn-cream.svg', 128, 128, squircle(CREAM))


def disc(p):
    s = '<defs><radialGradient id="g" cx=".36" cy=".26" r=".85"><stop offset="0" stop-color="%s"/><stop offset=".5" stop-color="%s"/><stop offset="1" stop-color="%s"/></radialGradient></defs>' % (p['a'], p['b'], p['c'])
    s += '<circle cx="64" cy="64" r="64" fill="%s"/><circle cx="64" cy="64" r="61" fill="%s"/><circle cx="64" cy="59.500" r="56.500" fill="url(#g)"/>' % (p['ink'], p['lip'])
    s += '<path d="M24 44C32 18 60 8 86 16C64 14 40 24 24 44Z" fill="#fff" opacity=".6"/><circle cx="24" cy="56" r="3.400" fill="#fff" opacity=".8"/>'
    s += '<path d="M30 103C50 116 80 116 98 103" stroke="%s" stroke-width="2.500" stroke-linecap="round" opacity=".5" fill="none"/>' % p['hi']
    return s


save('btn-teal.svg', 128, 128, disc(TEAL))


# ── the moves' badge: a scalloped biscuit, a mint (or, for the last moves, a red) rim round a cream middle ──
def scallop(R, e, n=10, cx=64, cy=64, rot=-90, a0=0, a1=360, close=True, steps=180):
    pts = []
    for i in range(steps + 1):
        t = math.radians(a0 + (a1 - a0) * i / steps)
        r = R * (1 + e * math.cos(n * (t - math.radians(rot))))
        pts.append('%.1f %.1f' % (cx + r * math.cos(t), cy + r * math.sin(t)))
    return 'M' + 'L'.join(pts) + ('Z' if close else '')


def moves(p):
    s = '<defs><linearGradient id="g" x1=".2" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="%s"/><stop offset=".5" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % (p['a'], p['b'], p['c'])
    s += '<radialGradient id="c" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".55" stop-color="#FFF3D6"/><stop offset="1" stop-color="#FFDDAE"/></radialGradient></defs>'
    s += '<path d="%s" fill="%s"/>' % (scallop(59.5, .062), p['ink'])
    s += '<path d="%s" fill="%s"/>' % (scallop(56.5, .062), p['lip'])
    s += '<path d="%s" fill="url(#g)"/>' % scallop(54.5, .062, cy=61.5)
    s += '<path d="%s" fill="none" stroke="#fff" stroke-width="3.200" stroke-linecap="round" opacity=".65"/>' % scallop(49.5, .062, cy=61.5, a0=196, a1=292, close=False, steps=60)
    s += '<path d="%s" fill="%s"/>' % (scallop(45, .05, cy=62.5), p['lip'])
    s += '<path d="%s" fill="url(#c)"/>' % scallop(43.5, .05, cy=61)
    s += '<ellipse cx="55" cy="36" rx="20" ry="6.500" fill="#fff" opacity=".8" transform="rotate(-12 55 36)"/>'
    return s


save('moves.svg', 128, 128, moves(TEAL))
save('moves-low.svg', 128, 128, moves(RED))


# ── stars ──
def star_path(cx, cy, R, r):
    pts = []
    for i in range(10):
        a = math.radians(-90 + i * 36)
        q = R if i % 2 == 0 else r
        pts.append('%.1f %.1f' % (cx + q * math.cos(a), cy + q * math.sin(a)))
    return 'M' + 'L'.join(pts) + 'Z'


def star(cx=64, cy=66, R=50, pre='s'):
    d = star_path(cx, cy, R, R * .5)
    s = '<linearGradient id="%sg" x1=".2" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#FFF8B8"/><stop offset=".45" stop-color="#FFD338"/><stop offset="1" stop-color="#FF9F1A"/></linearGradient>' % pre
    b = '<path d="%s" fill="#A44E0A" stroke="#A44E0A" stroke-width="%g" stroke-linejoin="round"/>' % (d, R * .34)
    b += '<path d="%s" fill="#E67C12" stroke="#E67C12" stroke-width="%g" stroke-linejoin="round"/>' % (d, R * .22)
    b += '<path d="%s" fill="url(#%sg)" stroke="url(#%sg)" stroke-width="%g" stroke-linejoin="round" transform="translate(0 %g)"/>' % (d, pre, pre, R * .2, -R * .05)
    b += '<path d="M%g %gL%g %gL%g %g" stroke="#fff" stroke-width="%g" stroke-linecap="round" stroke-linejoin="round" opacity=".8" fill="none"/>' % (
        cx - R * .5, cy - R * .22, cx - R * .16, cy - R * .34, cx - R * .02, cy - R * .72, R * .11)
    return s, b


sd, sb = star()
save('star.svg', 128, 128, '<defs>' + sd + '</defs>' + sb)
d = star_path(64, 66, 50, 25)
save('star-off.svg', 128, 128,
     '<path d="%s" fill="#fff" stroke="#fff" stroke-width="17" stroke-linejoin="round" opacity=".9" transform="translate(0 3)"/>' % d
     + '<path d="%s" fill="#D99A62" stroke="#D99A62" stroke-width="17" stroke-linejoin="round"/>' % d
     + '<path d="%s" fill="#F1C99A" stroke="#F1C99A" stroke-width="13" stroke-linejoin="round" transform="translate(0 2.500)"/>' % d)


# ── icing: a strip in three parts (left end, a middle that repeats, right end), drips of uneven length, sprinkles ──
def icing(name, drips, h, sprinkles=True):
    L, M = 44, 132                      # the end caps' width, the repeating middle's width
    W = L * 2 + M
    top, val = 5, 20                    # the strip's top edge, the height between two drips
    def profile(dy=0):
        d = 'M%g %g' % (L * .5, top + dy)
        d += 'H%g' % (W - L * .5)
        d += 'C%g %g %g %g %g %g' % (W - 2, top + dy, W - 2, 34 + dy, W - 16, 34 + dy)          # the right end: a fat last drop
        d += 'C%g %g %g %g %g %g' % (W - 28, 34 + dy, W - 30, val + dy, W - L, val + dy)
        xs = [(L + M - x, y, hw) for (x, y, hw) in reversed(drips)]                            # right to left over the middle
        x = W - L
        for (cx, ty, hw) in xs:
            d += 'H%g' % (cx + hw)
            d += 'C%g %g %g %g %g %g' % (cx + hw * .45, val + dy, cx + hw * .95, ty + dy, cx, ty + dy)
            d += 'C%g %g %g %g %g %g' % (cx - hw * .95, ty + dy, cx - hw * .45, val + dy, cx - hw, val + dy)
        d += 'H%g' % L
        d += 'C%g %g %g %g %g %g' % (30, val + dy, 28, 38 + dy, 16, 38 + dy)                   # the left end
        d += 'C%g %g %g %g %g %gZ' % (2, 38 + dy, 2, top + dy, L * .5, top + dy)
        return d
    s = '<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".5" stop-color="#FFF6DE"/><stop offset="1" stop-color="#FFE7BC"/></linearGradient></defs>'
    s += '<path d="%s" fill="#C98248" opacity=".9"/>' % profile(3)                              # the contour, heavier underneath
    s += '<path d="%s" fill="#F4BE86"/>' % profile(1.5)
    s += '<path d="%s" fill="url(#g)"/>' % profile(-1)
    s += '<path d="M%g 9.500H%g" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/>' % (L * .5 + 6, W - L * .5 - 6)
    for (cx, ty, hw) in drips:
        if ty > val + 8:                                                                        # a wet light on the longer drips
            s += '<path d="M%g %gV%g" stroke="#fff" stroke-width="2.400" stroke-linecap="round" fill="none" opacity=".9"/>' % (L + cx - hw * .38, val + 2, ty - 8)
    if sprinkles:
        cols = ['#F4478C', '#24C6B4', '#FFB21E', '#FF7A5C', '#3FA9F5']
        sp = [(8, 13, 20), (27, 15, -35), (47, 12, 60), (66, 15, -15), (86, 13, 40), (105, 15, -50), (122, 12.5, 10)]
        for i, (x, y, a) in enumerate(sp):
            for base in ([L] if True else []):
                s += '<path d="M-4 0H4" stroke="%s" stroke-width="3.600" stroke-linecap="round" transform="translate(%g %g) rotate(%g)"/>' % (cols[i % 5], base + x, y, a)
        s += '<path d="M-4 0H4" stroke="#F4478C" stroke-width="3.600" stroke-linecap="round" transform="translate(22 15) rotate(-30)"/>'
        s += '<path d="M-4 0H4" stroke="#24C6B4" stroke-width="3.600" stroke-linecap="round" transform="translate(%g 14) rotate(35)"/>' % (W - 24)
    save(name, W, h, s)


# the drips: (centre x inside the middle, tip y, half width); the middle begins and ends between two drips
# (the board's own icing has these drips, drawn at the board's width by the game: (13, 31, 11), (40, 44, 13), (68, 29, 10), (95, 39, 12), (120, 30, 10))
icing('icing-low.svg', [(13, 27, 11), (40, 33, 13), (68, 26, 10), (95, 31, 12), (120, 27, 10)], 44)


# (the board's frame, a twisted candy stick with a mint rim, is drawn by the game at the board's own size: paintFrame in mood-gallery-pc.js)

# ── the bow with the star, on the frame's top edge ──
sd, sb = star(100, 54, 30, 'b')
loop_l = 'M100 60C84 34 46 8 22 18C2 28 4 86 24 96C48 106 84 82 100 60Z'
bow = '<defs>' + sd + '<linearGradient id="p" x1=".2" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#FF9DB6"/><stop offset=".5" stop-color="#F4478C"/><stop offset="1" stop-color="#C41A6A"/></linearGradient></defs>'
for mirror in ('', ' transform="translate(200 0) scale(-1 1)"'):
    bow += '<g%s><path d="M96 66L72 106L88 100L96 110L106 70Z" fill="#C41A6A" stroke="#7A0E44" stroke-width="4" stroke-linejoin="round"/>' % mirror
    bow += '<path d="%s" fill="url(#p)" stroke="#7A0E44" stroke-width="5" stroke-linejoin="round"/>' % loop_l
    bow += '<path d="M100 60C82 50 62 46 44 52C60 62 82 66 100 60Z" fill="#A8165B" opacity=".75"/>'
    bow += '<path d="M24 34C34 22 52 22 66 32" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".6" fill="none"/></g>'
save('bow.svg', 200, 114, bow + sb)


# ── icons on the buttons ──
# the lollipop: a pink swirl on a cream stick with a small mint bow
save('lolly.svg', 128, 128,
     '<defs><radialGradient id="g" cx=".36" cy=".28" r=".8"><stop offset="0" stop-color="#FFC6CF"/><stop offset=".55" stop-color="#F4478C"/><stop offset="1" stop-color="#C41A6A"/></radialGradient></defs>'
     + '<path d="M60 78L52 118Q52 124 59 124Q66 124 67 118L74 80" fill="#FFF6DE" stroke="#C07844" stroke-width="3.500" stroke-linejoin="round"/>'
     + '<circle cx="64" cy="46" r="40" fill="#7A0E44"/><circle cx="64" cy="46" r="36" fill="url(#g)"/>'
     + '<path d="M64 46C64 38 76 38 76 48C76 62 54 64 50 48C46 30 66 20 80 28C96 38 94 62 78 72" fill="none" stroke="#FFF3F0" stroke-width="7.500" stroke-linecap="round"/>'
     + '<path d="M36 30Q46 14 66 14" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".85" fill="none"/>'
     + '<path d="M63 92L42 82Q38 92 44 102ZM63 92L84 82Q90 92 84 102Z" fill="#24C6B4" stroke="#075664" stroke-width="3.500" stroke-linejoin="round"/><circle cx="63" cy="92" r="6" fill="#74EED4" stroke="#075664" stroke-width="3.500"/>')
# the records: three candy bars of rising height
bars = '<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#FFE3C4"/></linearGradient></defs>'
for (x, y) in ((22, 66), (52, 30), (82, 48)):
    bars += '<path d="%s" fill="#7A0E44"/>' % rr(x - 3, y - 3, 30, 108 - y + 6, 10)
    bars += '<path d="%s" fill="url(#g)"/>' % rr(x, y, 24, 108 - y, 7.5)
    bars += '<path d="M%g %gV%g" stroke="#fff" stroke-width="4" stroke-linecap="round"/>' % (x + 7, y + 8, min(100, y + 26))
save('bars.svg', 128, 128, bars)
save('search.svg', 128, 128, '<circle cx="58" cy="58" r="30" fill="none" stroke="#7A0E44" stroke-width="14"/><path d="M82 82L104 104" stroke="#7A0E44" stroke-width="16" stroke-linecap="round"/>')
# anonymous: a carnival mask
save('mask.svg', 128, 128, '<path d="M14 50C14 38 26 34 44 38C54 40 58 46 64 46C70 46 74 40 84 38C102 34 114 38 114 50C114 72 100 90 84 90C74 90 70 78 64 78C58 78 54 90 44 90C28 90 14 72 14 50Z" fill="#7A0E44"/><ellipse cx="42" cy="60" rx="11" ry="8" fill="#FFF0CE" transform="rotate(12 42 60)"/><ellipse cx="86" cy="60" rx="11" ry="8" fill="#FFF0CE" transform="rotate(-12 86 60)"/>')


# ── the world behind the game: a warm sky over candy hills and a soda sea; the board covers its middle ──
def world():
    W, H = 800, 600
    s = '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE9CF"/><stop offset=".3" stop-color="#FFD0D4"/><stop offset=".62" stop-color="#FFB0CB"/><stop offset="1" stop-color="#FF9CC6"/></linearGradient>'
    s += '<radialGradient id="sun" cx=".5" cy=".12" r=".6"><stop offset="0" stop-color="#FFFBE8" stop-opacity=".95"/><stop offset=".5" stop-color="#FFE9CF" stop-opacity=".4"/><stop offset="1" stop-color="#FFE9CF" stop-opacity="0"/></radialGradient>'
    s += '<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B8FBE6"/><stop offset=".4" stop-color="#58E0CC"/><stop offset="1" stop-color="#1FB0B4"/></linearGradient>'
    s += '<linearGradient id="h1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFB7C6"/><stop offset="1" stop-color="#FF8DB4"/></linearGradient>'
    s += '<linearGradient id="h2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF8FB0"/><stop offset="1" stop-color="#EE5C98"/></linearGradient>'
    s += '<linearGradient id="h3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C6F8D8"/><stop offset="1" stop-color="#7DE3C4"/></linearGradient></defs>'
    s += '<rect width="800" height="600" fill="url(#sky)"/><rect width="800" height="600" fill="url(#sun)"/>'
    # clouds
    for (x, y, k) in ((90, 70, 1), (700, 96, .8), (560, 40, .55), (250, 36, .5)):
        s += '<g transform="translate(%g %g) scale(%g)" fill="#FFFDF4" opacity=".9"><ellipse cx="0" cy="18" rx="62" ry="20"/><circle cx="-24" cy="6" r="22"/><circle cx="8" cy="-4" r="28"/><circle cx="38" cy="10" r="18"/></g>' % (x, y, k)
    # far hills, then the scoops at the sides with their icing
    s += '<path d="M0 420C80 330 170 330 250 410C330 340 430 330 520 410C600 340 700 330 800 400V600H0Z" fill="url(#h1)"/>'
    s += '<path d="M-40 600V400C-20 300 140 290 170 400V600Z" fill="url(#h2)"/><path d="M-40 404C-20 300 140 290 170 404C150 420 138 392 118 404C98 418 84 440 64 412C48 392 30 424 8 408C-8 396 -24 420 -40 404Z" fill="#FFF8E4"/>'
    s += '<path d="M640 600V410C660 318 810 310 840 410V600Z" fill="url(#h3)"/><path d="M640 414C660 318 810 310 840 414C822 430 806 400 788 414C768 430 756 452 736 422C720 400 702 434 682 418C666 406 654 430 640 414Z" fill="#FFF8E4"/>'
    for (x, y, a, c) in ((20, 372, 20, '#F4478C'), (70, 350, -40, '#24C6B4'), (120, 376, 60, '#FFB21E'), (690, 380, -20, '#F4478C'), (744, 356, 40, '#FFB21E'), (790, 384, -60, '#24C6B4')):
        s += '<path d="M-7 0H7" stroke="%s" stroke-width="6" stroke-linecap="round" transform="translate(%g %g) rotate(%g)"/>' % (c, x, y, a)
    # a lollipop either side
    for (x, y, r, c1, c2) in ((214, 300, 40, '#F4478C', '#FFE3EA'), (604, 286, 34, '#FFB21E', '#FFF6C8')):
        s += '<path d="M%g %gV%g" stroke="#FFF8E4" stroke-width="9" stroke-linecap="round"/>' % (x, y, y + 190)
        s += '<circle cx="%g" cy="%g" r="%g" fill="%s"/>' % (x, y, r, c1)
        s += '<path d="M%g %gm0 0a%g %g 0 0 1 %g %ga%g %g 0 0 1 %g %ga%g %g 0 0 1 %g %g" fill="none" stroke="%s" stroke-width="%g" stroke-linecap="round"/>' % (
            x, y, r * .2, r * .2, r * .4, 0, r * .4, r * .4, -r * .8, 0, r * .62, r * .62, r * 1.24, 0, c2, r * .17)
        s += '<path d="M%g %gQ%g %g %g %g" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7" fill="none"/>' % (x - r * .7, y - r * .3, x - r * .5, y - r * .75, x - r * .05, y - r * .8)
    # near hills and the sea
    s += '<path d="M0 500C90 430 190 440 270 500C360 440 450 440 540 500C620 446 720 440 800 496V600H0Z" fill="#FFC4D0"/>'
    s += '<path d="M0 520C60 500 110 500 170 520S280 540 340 520S450 500 510 520S620 540 680 520S760 506 800 516V600H0Z" fill="url(#sea)"/>'
    s += '<path d="M20 532C60 520 100 520 150 534M300 536C350 522 400 522 450 536M610 534C660 520 700 522 760 530" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7" fill="none"/>'
    for (x, y, r) in ((40, 566, 15), (96, 548, 8), (742, 562, 17), (690, 580, 9), (400, 572, 11), (250, 584, 7), (560, 560, 8), (30, 150, 12), (770, 190, 10), (56, 250, 7), (752, 270, 13)):
        s += '<circle cx="%g" cy="%g" r="%g" fill="#fff" fill-opacity=".22" stroke="#fff" stroke-opacity=".8" stroke-width="2"/><path d="M%g %gQ%g %g %g %g" stroke="#fff" stroke-width="2.500" stroke-linecap="round" fill="none"/>' % (
            x, y, r, x - r * .55, y - r * .2, x - r * .45, y - r * .6, x, y - r * .62)
    save('world.svg', W, H, s, ' preserveAspectRatio="xMidYMid slice"')



# ── the map's scenery: one tall tile of sweets standing at the road's sides (no sky: each world lays its own colour under it) ──
def scene():
    W, H = 400, 580
    s = '<defs><linearGradient id="p" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF9DB6"/><stop offset="1" stop-color="#EE5C98"/></linearGradient>'
    s += '<linearGradient id="m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B4F6DE"/><stop offset="1" stop-color="#56D8BE"/></linearGradient>'
    s += '<linearGradient id="y" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFE98A"/><stop offset="1" stop-color="#FFB93A"/></linearGradient></defs>'
    def lolly(x, y, r, c1, c2):
        t = '<path d="M%g %gV%g" stroke="#FFFAEA" stroke-width="7" stroke-linecap="round"/><path d="M%g %gV%g" stroke="#E9B98A" stroke-width="1.500" opacity=".6"/>' % (x, y, y + r * 3.2, x + 3.5, y + r, y + r * 3.2)
        t += '<circle cx="%g" cy="%g" r="%g" fill="%s"/>' % (x, y, r, c1)
        t += '<path d="M%g %ga%g %g 0 0 1 %g 0a%g %g 0 0 1 %g 0a%g %g 0 0 1 %g 0" fill="none" stroke="%s" stroke-width="%g" stroke-linecap="round"/>' % (x, y, r * .2, r * .2, r * .4, r * .4, r * .4, -r * .8, r * .62, r * .62, r * 1.24, c2, r * .17)
        t += '<path d="M%g %gQ%g %g %g %g" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".75" fill="none"/>' % (x - r * .7, y - r * .3, x - r * .5, y - r * .75, x - r * .05, y - r * .8)
        return t
    def scoop(x, y, w, h, fill):                # an ice-cream hill with icing, standing in from the side
        t = '<path d="M%g %gC%g %g %g %g %g %gV%gH%gZ" fill="%s"/>' % (x, y + h, x, y - h * .25, x + w, y - h * .25, x + w, y + h, y + h, x, fill)
        t += '<path d="M%g %gC%g %g %g %g %g %gC%g %g %g %g %g %gC%g %g %g %g %g %gC%g %g %g %g %g %gZ" fill="#FFFAEA"/>' % (
            x, y + h * .46, x, y - h * .25, x + w, y - h * .25, x + w, y + h * .46,
            x + w * .9, y + h * .62, x + w * .82, y + h * .38, x + w * .7, y + h * .46,
            x + w * .58, y + h * .56, x + w * .5, y + h * .8, x + w * .38, y + h * .52,
            x + w * .26, y + h * .34, x + w * .14, y + h * .64, x, y + h * .46)
        for i, (fx, fy, a, c) in enumerate(((.25, .2, 30, '#F4478C'), (.5, .08, -40, '#24C6B4'), (.72, .22, 60, '#FFB21E'))):
            t += '<path d="M-5 0H5" stroke="%s" stroke-width="4.500" stroke-linecap="round" transform="translate(%g %g) rotate(%g)"/>' % (c, x + w * fx, y + h * fy, a)
        return t
    def cloud(x, y, k):
        return '<g transform="translate(%g %g) scale(%g)" fill="#fff" opacity=".85"><ellipse cx="0" cy="18" rx="56" ry="18"/><circle cx="-22" cy="6" r="20"/><circle cx="8" cy="-4" r="26"/><circle cx="36" cy="10" r="16"/></g>' % (x, y, k)
    def drop(x, y, r, g):                        # a gumdrop
        return '<path d="M%g %gC%g %g %g %g %g %gZ" fill="url(#%s)"/><path d="M%g %gQ%g %g %g %g" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7" fill="none"/>' % (
            x - r, y, x - r, y - r * 1.9, x + r, y - r * 1.9, x + r, y, g, x - r * .55, y - r * .5, x - r * .45, y - r * 1.05, x - r * .05, y - r * 1.15)
    s += cloud(330, 40, .7) + lolly(44, 86, 26, '#F4478C', '#FFE3EA') + scoop(318, 150, 120, 96, 'url(#m)')
    s += drop(96, 262, 15, 'y') + drop(64, 270, 11, 'p') + cloud(70, 330, .6) + lolly(352, 372, 22, '#FFB21E', '#FFF6C8')
    s += scoop(-40, 430, 118, 92, 'url(#p)') + drop(318, 520, 14, 'm') + drop(346, 526, 10, 'y')
    for (x, y, r) in ((372, 250, 9), (30, 200, 7), (388, 470, 6), (16, 548, 8)):
        s += '<circle cx="%g" cy="%g" r="%g" fill="#fff" fill-opacity=".3" stroke="#fff" stroke-opacity=".9" stroke-width="2"/>' % (x, y, r)
    save('map-scene.svg', W, H, s, ' preserveAspectRatio="none"')


scene()
# the comments' bubble of the toolbar under the centre, in the layered look (a darker sheet behind, the bubble in a green
# ramp with a lighter top, a white smile); the sweet's icon beside it is drawn the same way in card-layout.js
save('ico-chat.svg', 48, 44,
     '<defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1FB866"/><stop offset="1" stop-color="#0C8F49"/></linearGradient>'
     + '<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#A9F5CB"/><stop offset=".45" stop-color="#3FD184"/><stop offset="1" stop-color="#12A455"/></linearGradient></defs>'
     + '<path d="%s" fill="url(#a)"/>' % rr(7, 2, 34, 24, 11)
     + '<path d="M11 31L10 40.500Q10 43 12.200 41.600L25 33Z" fill="#12A455"/>'
     + '<path d="%s" fill="url(#b)"/>' % rr(2, 8, 44, 26, 13)
     + '<path d="M16 19Q24 26.500 32 19" fill="none" stroke="#fff" stroke-width="3.400" stroke-linecap="round"/>')
# M3 Expressive shapes behind the faces at the door (masks: the page gives each its own colour): a squircle, a
# twelve-lobed cookie, a rounded diamond, a rounded hexagon, a four-leaf clover, a six-petal flower
def poly(n, R, rot):
    return 'M' + 'L'.join('%.1f %.1f' % (64 + R * math.cos(math.radians(rot + 360 * i / n)), 64 + R * math.sin(math.radians(rot + 360 * i / n))) for i in range(n)) + 'Z'


save('shape-0.svg', 128, 128, '<path d="%s"/>' % rr(6, 6, 116, 116, 36))
save('shape-1.svg', 128, 128, '<path d="%s"/>' % scallop(58 / 1.06, .06, n=12))
save('shape-2.svg', 128, 128, '<path d="%s" stroke="#000" stroke-width="30" stroke-linejoin="round"/>' % poly(4, 46, 0))
save('shape-3.svg', 128, 128, '<path d="%s" stroke="#000" stroke-width="26" stroke-linejoin="round"/>' % poly(6, 48, 0))
save('shape-4.svg', 128, 128, '<path d="%s"/>' % scallop(58 / 1.15, .15, n=4))
save('shape-5.svg', 128, 128, '<path d="%s"/>' % scallop(58 / 1.11, .11, n=6))
# a pin over the stop to play: the player stands in it
save('pin.svg', 96, 120,
     '<defs><linearGradient id="g" x1=".2" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="#74EED4"/><stop offset=".5" stop-color="#24C6B4"/><stop offset="1" stop-color="#109C9E"/></linearGradient></defs>'
     + '<path d="M48 118C30 92 4 74 4 46A44 44 0 0 1 92 46C92 74 66 92 48 118Z" fill="#075664"/>'
     + '<path d="M48 110C32 88 9 72 9 46A39 39 0 0 1 87 46C87 72 64 88 48 110Z" fill="url(#g)"/>'
     + '<circle cx="48" cy="46" r="30" fill="#FFFAEA"/><path d="M20 30C26 16 40 9 54 10" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7" fill="none"/>')
# ── rotating world theme skins (zero blur filters — crisp vector gradients for old PCs, rich Soda Saga palettes) ──
def themed_world(name, sky, mtnL, mtnR, hill1, hill2, sea, lolly1, lolly2):
    W, H = 800, 600
    s = '<defs>'
    s += '<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="%s"/><stop offset=".45" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % sky
    s += '<radialGradient id="sun" cx=".5" cy=".16" r=".62"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".9"/><stop offset=".5" stop-color="#FFFFFF" stop-opacity=".3"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>'
    s += '<linearGradient id="ml" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % mtnL
    s += '<linearGradient id="mr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % mtnR
    s += '<linearGradient id="h1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % hill1
    s += '<linearGradient id="h2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % hill2
    s += '<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % sea
    s += '</defs>'
    s += '<rect width="800" height="600" fill="url(#sky)"/><rect width="800" height="600" fill="url(#sun)"/>'
    for (x, y, k, op) in ((86, 60, 1.0, .92), (242, 42, .6, .78), (558, 44, .62, .78), (712, 72, .96, .92)):
        s += '<g transform="translate(%g %g) scale(%g)" opacity="%g"><ellipse cx="0" cy="20" rx="64" ry="19" fill="#FFFFFF"/><circle cx="-25" cy="6" r="23" fill="#FFFFFF"/><circle cx="10" cy="-5" r="28" fill="#FFFFFF"/><circle cx="38" cy="10" r="19" fill="#FFFFFF"/></g>' % (x, y, k, op)
    s += '<path d="M-40 440L88 215C108 184 148 184 170 215L290 440Z" fill="url(#ml)"/>'
    s += '<path d="M74 240L88 215C108 184 148 184 170 215L188 248C172 260 156 240 140 256C124 270 108 246 92 256Z" fill="#FFF8FF" opacity=".92"/>'
    s += '<path d="M530 450L668 206C690 174 736 174 758 206L860 450Z" fill="url(#mr)"/>'
    s += '<path d="M648 242L668 206C690 174 736 174 758 206L778 246C762 258 746 238 728 254C712 268 696 244 676 254Z" fill="#FFF9FC" opacity=".92"/>'
    s += '<path d="M12 290C54 290 76 320 76 410V560H-10V290Z" fill="url(#sea)" opacity=".82"/>'
    s += '<path d="M-30 390C40 340 120 350 185 415C245 470 300 480 380 480C490 480 560 430 645 360C710 308 770 318 830 365V600H-30Z" fill="url(#h1)"/>'
    s += '<path d="M-20 510C90 462 210 476 320 526C430 576 560 518 680 492C735 480 780 486 820 502V600H-20Z" fill="url(#h2)"/>'
    for (x, y, r, c1, c2, h_stem) in ((46, 224, 28, lolly1[0], lolly1[1], 110), (752, 294, 30, lolly2[0], lolly2[1], 115), (766, 514, 24, lolly1[0], lolly1[1], 86), (36, 444, 22, lolly2[0], lolly2[1], 82)):
        s += '<path d="M%g %gV%g" stroke="#FFF9EC" stroke-width="8" stroke-linecap="round"/>' % (x, y, y + h_stem)
        s += '<circle cx="%g" cy="%g" r="%g" fill="%s"/>' % (x, y, r, c1)
        s += '<path d="M%g %ga%g %g 0 0 1 %g 0a%g %g 0 0 1 %g 0a%g %g 0 0 1 %g 0" fill="none" stroke="%s" stroke-width="%g" stroke-linecap="round"/>' % (x, y, r * .2, r * .2, r * .4, r * .4, r * .4, -r * .8, r * .62, r * .62, r * 1.24, c2, r * .18)
    for (x, y, r) in ((32, 134, 12), (768, 162, 11), (46, 310, 8), (758, 248, 13), (28, 558, 14), (748, 562, 15)):
        s += '<circle cx="%g" cy="%g" r="%g" fill="#fff" fill-opacity=".22" stroke="#fff" stroke-opacity=".78" stroke-width="2"/>' % (x, y, r)
    save(name, W, H, s, ' preserveAspectRatio="xMidYMid slice"')


world()
themed_world('world-soda.svg', ('#B45CF6', '#E490F8', '#FFD8F4'), ('#FF92CC', '#C844A4'), ('#B27CF8', '#7834C8'), ('#8EE458', '#3FA638'), ('#C470E8', '#7A28B4'), ('#FF7EE2', '#9C28D6'), ('#FF4C94', '#FFE4F0'), ('#FFB224', '#FFF6CC'))
themed_world('world-mint.svg', ('#32B8F2', '#7CE2FF', '#D4F8FF'), ('#78CEFA', '#3896DC'), ('#9CE8D2', '#44BA9E'), ('#64D4A8', '#269682'), ('#56C8E8', '#1A84BC'), ('#84ECFF', '#2898DC'), ('#FF64A4', '#FFE4F2'), ('#FFB224', '#FFF6CC'))
themed_world('world-ice.svg', ('#76C8FF', '#BCE6FF', '#EEFAFF'), ('#B8E4FF', '#76B8EC'), ('#D4ECFF', '#8CC4F0'), ('#D8F4FF', '#92CFF2'), ('#EFFAFF', '#B4E2FA'), ('#96DCFF', '#58AEE6'), ('#FF5C9C', '#FFE6F2'), ('#3CC8E8', '#E6FBFF'))
themed_world('world-berry.svg', ('#FF9EC6', '#FFC8AE', '#FFF0D4'), ('#FF96B8', '#E05688'), ('#FFB88C', '#E47E52'), ('#FFBE98', '#E88462'), ('#FFD8B2', '#F2A476'), ('#FF80B8', '#D8387C'), ('#FF4C94', '#FFE4F0'), ('#FFB224', '#FFF6CC'))
print('written to', os.path.normpath(OUT), len(os.listdir(OUT)), 'files')
