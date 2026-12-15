/* Coffee marks. The picker, the live level and the landing use one set of
   glyphs. The separate burst API retains the game's original particle art. */
(function () {
  'use strict';
  var reduce = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  var Z = 2147483001;   // over the menu and the flying drink

  function node(x, y, w, h, html, css) {
    var el = document.createElement('div');
    el.className = 'mk-cfx';
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText = 'position:fixed;left:' + (x - w / 2).toFixed(1) + 'px;top:' + (y - h / 2).toFixed(1) + 'px;width:' + w + 'px;height:' + h
      + 'px;z-index:' + Z + ';pointer-events:none;' + (css || '');
    if (html) el.innerHTML = html;
    document.body.appendChild(el);
    return el;
  }
  function run(el, frames, opt) {
    var o = { duration: 700, easing: 'linear', fill: 'both' };
    for (var k in opt) o[k] = opt[k];
    var a = el.animate(frames, o);
    a.onfinish = a.oncancel = function () { el.remove(); };
    return a;
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function svg(box, body) { return '<svg viewBox="' + box + '" width="100%" height="100%" style="display:block;overflow:visible">' + body + '</svg>'; }

  /* ── the slice itself ───────────────────────────────────────────────────── */
  // the blade: a lens-shaped streak with a glow, drawn across in a blink, then gone
  function blade(c, len, deg) {
    var el = node(c.x, c.y, len, 14, '<svg viewBox="0 0 100 14" width="' + len + '" height="14" preserveAspectRatio="none"><path d="M0 7Q50 0 100 7Q50 14 0 7Z" fill="#fff"/></svg>',
      'filter:drop-shadow(0 0 5px rgba(255,255,255,.9)) drop-shadow(0 0 10px rgba(180,220,255,.6));transform-origin:0 50%;');
    run(el, [
      { transform: 'rotate(' + deg + 'deg) scaleX(0)', opacity: 1 },
      { transform: 'rotate(' + deg + 'deg) scaleX(1)', opacity: 1, offset: .35 },
      { transform: 'rotate(' + deg + 'deg) scaleX(1) scaleY(.2)', opacity: 0 }
    ], { duration: 260, easing: 'cubic-bezier(.2,.8,.3,1)' });
  }
  // Monster's cut: three claw marks along the cut instead of a blade
  function claws(c, color, size, deg) {
    var el = node(c.x, c.y, size, size, svg('0 0 40 40', '<g fill="none" stroke="' + color + '" stroke-width="3.4" stroke-linecap="round"><path d="M9 4q7 15 2 32"/><path d="M19 2q7 16 2 35"/><path d="M29 4q7 15 2 32"/></g>'),
      'filter:drop-shadow(0 0 4px ' + color + ');transform:rotate(' + (deg + 90) + 'deg);');
    [].forEach.call(el.querySelectorAll('path'), function (p, i) {
      p.style.strokeDasharray = '42'; p.style.strokeDashoffset = '42';
      p.animate([{ strokeDashoffset: 42 }, { strokeDashoffset: 0 }], { duration: 170, delay: i * 55, fill: 'forwards', easing: 'ease-in' });
    });
    run(el, [{ opacity: 1 }, { opacity: 1, offset: .6 }, { opacity: 0 }], { duration: 720 });
  }
  // the two halves: the drink drawn twice, clipped along the cut, flying apart and falling
  function halves(c, html, w, h, deg, power) {
    var k = Math.max(-40, Math.min(40, Math.tan(deg * Math.PI / 180) * 50 * w / h));   // the cut's slope in % of the height
    var cuts = [
      'polygon(0 0,100% 0,100% ' + (50 + k) + '%,0 ' + (50 - k) + '%)',
      'polygon(0 ' + (50 - k) + '%,100% ' + (50 + k) + '%,100% 100%,0 100%)'
    ];
    [-1, 1].forEach(function (side, i) {
      var el = node(c.x, c.y, w, h, html, 'clip-path:' + cuts[i] + ';');
      var pic = el.querySelector('svg'); if (pic) { pic.setAttribute('width', w); pic.setAttribute('height', h); pic.style.display = 'block'; }
      var dx = side * rnd(14, 22) * power, up = rnd(10, 18) * power, fall = rnd(60, 90) * power, spin = side * rnd(28, 55);
      run(el, [
        { transform: 'translate(0,0) rotate(0)', opacity: 1 },
        { transform: 'translate(' + (dx * .35).toFixed(1) + 'px,' + (side < 0 ? -up : -up * .4).toFixed(1) + 'px) rotate(' + (spin * .3).toFixed(1) + 'deg)', opacity: 1, offset: .25 },
        { transform: 'translate(' + (dx * .75).toFixed(1) + 'px,' + (fall * .35).toFixed(1) + 'px) rotate(' + (spin * .7).toFixed(1) + 'deg)', opacity: 1, offset: .6 },
        { transform: 'translate(' + dx.toFixed(1) + 'px,' + fall.toFixed(1) + 'px) rotate(' + spin.toFixed(1) + 'deg)', opacity: 0 }
      ], { duration: 780, easing: 'cubic-bezier(.3,0,.7,1)' });
    });
  }
  // juice: round drops thrown out across the cut, arcing down under gravity
  function juice(c, colors, n, power, deg) {
    var nrm = (deg - 90) * Math.PI / 180;   // across the cut
    for (var i = 0; i < n; i++) {
      var side = i % 2 ? 1 : -1, ang = nrm + (side < 0 ? Math.PI : 0) + rnd(-.9, .9);
      var d = rnd(20, 46) * power, s = Math.round(rnd(3, 8) * (power > 1 ? 1.2 : 1));
      var x = Math.cos(ang) * d, y = Math.sin(ang) * d;
      var el = node(c.x, c.y, s, s, '', 'border-radius:50%;background:' + colors[i % colors.length] + ';');
      run(el, [
        { transform: 'translate(0,0) scale(1)', opacity: 1 },
        { transform: 'translate(' + (x * .6).toFixed(1) + 'px,' + (y * .6 - 6 * power).toFixed(1) + 'px) scale(1)', opacity: 1, offset: .35 },
        { transform: 'translate(' + x.toFixed(1) + 'px,' + (y + 34 * power).toFixed(1) + 'px) scale(.5)', opacity: 0 }
      ], { duration: rnd(560, 820), easing: 'cubic-bezier(.25,.6,.6,1)' });
    }
  }
  // the stain the juice leaves: a blot with a few drops around it, fading away
  function stain(c, color, size) {
    var blobs = '<i style="position:absolute;inset:18%;border-radius:46% 54% 50% 50%;background:' + color + '"></i>';
    for (var i = 0; i < 6; i++) {
      var a = i / 6 * Math.PI * 2 + rnd(-.4, .4), r = rnd(.3, .46), s = rnd(.08, .16);
      blobs += '<i style="position:absolute;left:' + ((.5 + Math.cos(a) * r - s / 2) * 100).toFixed(1) + '%;top:' + ((.5 + Math.sin(a) * r - s / 2) * 100).toFixed(1)
        + '%;width:' + (s * 100).toFixed(1) + '%;height:' + (s * 100).toFixed(1) + '%;border-radius:50%;background:' + color + '"></i>';
    }
    var el = node(c.x, c.y, size, size, blobs, 'opacity:.5;');
    run(el, [{ transform: 'scale(.4) rotate(' + rnd(-30, 30).toFixed(0) + 'deg)', opacity: .65 }, { transform: 'scale(1)', opacity: .55, offset: .12 }, { transform: 'scale(1.04)', opacity: .4, offset: .55 }, { transform: 'scale(1.06)', opacity: 0 }],
      { duration: 1300, easing: 'ease-out' });
  }

  /* ── what each drink throws out ─────────────────────────────────────────── */
  // pieces thrown up and out of the cut, spinning, then falling: [html, width, height, css]
  function toss(c, pieces, n, power, opt) {
    opt = opt || {};
    for (var i = 0; i < n; i++) {
      var p = pieces[i % pieces.length], s = (opt.scale || 1) * rnd(.85, 1.2);
      var ang = rnd(-Math.PI * .9, -Math.PI * .1), d = rnd(26, 54) * power;
      var x = Math.cos(ang) * d, y = Math.sin(ang) * d, spin = rnd(180, 520) * (Math.random() < .5 ? -1 : 1);
      var el = node(c.x, c.y, Math.round(p[1] * s), Math.round(p[2] * s), p[0], p[3] || '');
      run(el, [
        { transform: 'translate(0,0) rotate(0) scale(.3)', opacity: 0 },
        { transform: 'translate(' + (x * .7).toFixed(1) + 'px,' + (y * .9).toFixed(1) + 'px) rotate(' + (spin * .45).toFixed(0) + 'deg) scale(1)', opacity: 1, offset: .32 },
        { transform: 'translate(' + (x * .95).toFixed(1) + 'px,' + (y * .7).toFixed(1) + 'px) rotate(' + (spin * .7).toFixed(0) + 'deg) scale(1)', opacity: 1, offset: .6 },
        { transform: 'translate(' + (x * 1.15).toFixed(1) + 'px,' + (y * .1 + 46 * power).toFixed(1) + 'px) rotate(' + spin.toFixed(0) + 'deg) scale(.8)', opacity: 0 }
      ], { duration: rnd(820, 1100), delay: (opt.delay || 0) + i * (opt.stagger || 18), easing: 'cubic-bezier(.3,.5,.6,1)' });
    }
  }
  var BEAN = [svg('0 0 12 16', '<ellipse cx="6" cy="8" rx="5" ry="7" fill="#6b3f1d"/><path d="M6.6 1.6q-3.4 6.4 0 12.8" stroke="#2f1a0c" stroke-width="1.5" fill="none" stroke-linecap="round"/><ellipse cx="4" cy="5.5" rx="1.2" ry="2.2" fill="#8a5a2c"/>'), 9, 12];
  var COIN = [svg('0 0 14 14', '<circle cx="7" cy="7" r="6.2" fill="#f5c542" stroke="#a9780c" stroke-width="1.4"/><circle cx="7" cy="7" r="3.4" fill="none" stroke="#a9780c" stroke-width="1.1"/><circle cx="5" cy="4.8" r="1.1" fill="#fff3b8"/>'), 12, 12];
  function wheel(rind, pulp) {
    return [svg('0 0 16 16', '<circle cx="8" cy="8" r="7.6" fill="' + rind + '"/><circle cx="8" cy="8" r="6" fill="' + pulp + '"/><path d="M8 2.6v10.8M2.6 8h10.8M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6" stroke="' + rind
      + '" stroke-opacity=".55" stroke-width=".9"/><circle cx="8" cy="8" r="1" fill="' + rind + '"/>'), 15, 15];
  }
  var LEMON = wheel('#f2c918', '#fff2a0'), LIME = wheel('#6dbb2c', '#d9f29a');
  var BOLT = [svg('0 0 24 24', '<path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" fill="#ffe14a" stroke="#141518" stroke-width="1.6" stroke-linejoin="round"/>'), 18, 18];
  var HEART = [svg('0 0 8 7', '<path d="M1 0h2v1h2V0h2v1h1v2H7v1H6v1H5v1H3V5H2V4H1V3H0V1h1Z" fill="#ff6f9c" shape-rendering="crispEdges"/>'), 14, 12];
  var STAR = [svg('0 0 12 12', '<path d="M6 0l1.5 4.5L12 6 7.5 7.5 6 12 4.5 7.5 0 6l4.5-1.5Z" fill="#e6f4ff"/>'), 11, 11];
  function chip(color) { return ['', 7, 4, 'background:' + color + ';border-radius:1px;']; }
  var N_CONFETTI = ['#1b2a6b', '#3fae49', '#f6c21c', '#f08a24', '#ffffff'].map(chip);   // Narvesen's "N": navy, green, yellow, orange

  function flash(c, color, size) {
    run(node(c.x, c.y, size, size, '', 'border-radius:50%;background:radial-gradient(closest-side,' + color + ',transparent);'),
      [{ transform: 'scale(.2)', opacity: 1 }, { transform: 'scale(1.5)', opacity: 0 }], { duration: 420, easing: 'ease-out' });
  }
  function rings(c, color, count, size) {
    for (var i = 0; i < count; i++) {
      run(node(c.x, c.y, size, size, '', 'border-radius:50%;border:3px solid ' + color + ';box-sizing:border-box;'),
        [{ transform: 'scale(.3)', opacity: .9 }, { transform: 'scale(1.5)', opacity: 0 }], { duration: 560, delay: 380 + i * 300, easing: 'ease-out' });
    }
  }
  // Red Bull's wings: unfold at the cut, beat twice and carry on upward
  var WING = svg('0 0 26 16', '<path d="M1 13C5 4 14 1 25 1c-3 2-4 3-7 4 2 0 4 0 6 1-3 2-6 2-9 3 2 1 3 1 5 1-4 2-10 4-19 3Z" fill="#fff" stroke="#8a93a6" stroke-width="1"/>');
  function wings(c, big) {
    var w = big ? 50 : 34, h = big ? 31 : 21, lift = big ? 46 : 26;
    [-1, 1].forEach(function (side) {
      // the drawing is a right wing with its root at the left: the left one is mirrored in place,
      // and each turns about its root at the can
      var el = node(c.x + side * (w * .5 + 3), c.y - 4, w, h, WING, 'transform-origin:' + (side < 0 ? '100%' : '0%') + ' 85%;');
      if (side < 0) el.firstChild.style.transform = 'scaleX(-1)';
      var f = function (rot, up, o, off, s) {
        var k = { transform: 'translateY(-' + up + 'px) rotate(' + side * rot + 'deg) scale(' + (s || 1) + ')', opacity: o };
        if (off != null) k.offset = off;
        return k;
      };
      run(el, [f(0, 0, 0, null, .1), f(-26, lift * .15, 1, .16), f(16, lift * .4, 1, .36), f(-26, lift * .6, 1, .56), f(16, lift * .85, 1, .78), f(-10, lift, 0)],
        { duration: 1150, delay: 90, easing: 'ease-in-out' });
    });
  }
  // Kong Strong's gorilla, out of the cut can, beating its chest
  function gorilla(c, big) {
    var size = big ? 48 : 32, rise = big ? 34 : 24;
    var el = node(c.x, c.y, size, size, '🦍', 'font-size:' + Math.round(size * .9) + 'px;line-height:' + size + 'px;text-align:center;filter:drop-shadow(0 3px 4px rgba(0,0,0,.5));');
    var at = function (s, o, off) { var k = { transform: 'translateY(-' + rise + 'px) scale(' + s + ')' }; if (o != null) k.opacity = o; if (off != null) k.offset = off; return k; };
    run(el, [
      { transform: 'translateY(0) scale(.2)', opacity: 0 },
      at(1.25, 1, .2), at(1, null, .3), at(1.16, null, .42), at(1, null, .54), at(1.16, null, .66), at(1, 1, .82),
      { transform: 'translateY(-' + (rise + 10) + 'px) scale(.9)', opacity: 0 }
    ], { duration: 1500, delay: 120, easing: 'ease-out' });
    rings({ x: c.x, y: c.y - rise }, '#6aa0ff', 2, size * 1.5);
  }
  // the drink's line, in big type with a dark edge, like a combo
  function line(c, text, color) {
    var el = node(c.x, c.y - 52, 240, 34, '<span style="font:900 22px/34px Inter,system-ui,sans-serif;color:' + color
      + ';letter-spacing:.01em;-webkit-text-stroke:5px #1a120c;paint-order:stroke fill;white-space:nowrap">' + text + '</span>', 'text-align:center;');
    run(el, [{ transform: 'scale(.3) rotate(-8deg)', opacity: 0 }, { transform: 'scale(1.18) rotate(-4deg)', opacity: 1, offset: .14 }, { transform: 'scale(1) rotate(-4deg)', offset: .24 }, { transform: 'translateY(-6px) scale(1) rotate(-4deg)', opacity: 1, offset: .75 }, { transform: 'translateY(-18px) scale(.95) rotate(-4deg)', opacity: 0 }],
      { duration: 1500, delay: 140, easing: 'ease-out' });
  }

  var COFFEE = ['#5a3216', '#7a4a22', '#c89a5c'];
  /* each drink: its juice, its stain, its line, and what it throws out (c: where, big: on saving) */
  var FX = {
    philips: { juice: COFFEE, stain: '#5a3216', line: ['Bez maksas!', '#f3c58e'],
      extra: function (c, big) { toss(c, [BEAN], big ? 9 : 6, big ? 1.4 : 1); } },
    lofbergs: { juice: COFFEE.concat('#9b6ad1'), stain: '#4a2a14', line: ['Löfbergs!', '#d6b4f5'],   // the vending machine pays out
      extra: function (c, big) { toss(c, [COIN, COIN, BEAN], big ? 9 : 6, big ? 1.4 : 1); } },
    narvesen: { juice: COFFEE.concat('#f08a24'), stain: '#5a3216', line: ['Paķerts pa ceļam!', '#ffc48a'],
      extra: function (c, big) { toss(c, N_CONFETTI, big ? 14 : 9, big ? 1.4 : 1); toss(c, [BEAN], big ? 4 : 2, big ? 1.3 : 1); } },
    monster: { juice: ['#7bdc3a', '#b6f57a', '#3fa51c'], stain: '#5fc42a', line: ['Zvērs ir vaļā!', '#8ff04a'], claw: '#8ff04a' },
    monsterultra: { juice: ['#ffffff', '#dfeaf5', '#b9c6d2'], stain: '#dfeaf5', line: ['Ultra!', '#f2f6fa'], claw: '#f2f6fa',
      extra: function (c, big) { toss(c, [STAR], big ? 9 : 6, big ? 1.4 : 1); } },
    redbull: { juice: ['#f2c94c', '#ffe9a0', '#d61f26', '#3c5bd8'], stain: '#e6b93a', line: ['Spārni klāt!', '#ffd94a'],
      extra: function (c, big) { wings(c, big); } },
    brite: { juice: ['#b5e655', '#f6e04b', '#e9f9c8'], stain: '#a8dc48', line: ['Fokuss!', '#c4f07a'],
      extra: function (c, big) { toss(c, [LEMON, LIME], big ? 7 : 5, big ? 1.4 : 1, { scale: big ? 1.3 : 1 }); } },
    dynamit: { juice: ['#ffe14a', '#ff9a1f', '#fff3a0'], stain: '#f5c623', line: ['BUM!', '#ffe14a'], power: 1.5,   // it goes off
      extra: function (c, big) { flash(c, 'rgba(255,225,74,.9)', big ? 130 : 84); toss(c, [BOLT], big ? 7 : 5, big ? 1.6 : 1.15, { scale: big ? 1.4 : 1 }); } },
    kongstrong: { juice: ['#4f8dff', '#9fc0ff', '#1f4fa3'], stain: '#3f7ae6', line: ['Gorillas spēks!', '#8fb6ff'],
      extra: function (c, big) { gorilla(c, big); } },
    cupcoffee: { juice: COFFEE, stain: '#5a3216', line: ['Kafija!', '#f3c58e'],
      extra: function (c, big) { toss(c, [BEAN], big ? 8 : 5, big ? 1.4 : 1); } },
    mycoffee: { juice: COFFEE.concat('#2f6fe0'), stain: '#5a3216', line: ['Savā krūzē!', '#9cc2ff'],
      extra: function (c, big) { toss(c, [HEART, HEART, BEAN], big ? 8 : 5, big ? 1.4 : 1); } }
  };

  /* ── the drink's mark on the person's card ─── */
  // A 24-unit silhouette and one lit facet. Keep cut-outs open at 13px and
  // let monochrome watch faces recolour both paths without losing the outline.
  function mark(ink, shape, light, facet) {
    return svg('0 0 24 24', '<path fill-rule="evenodd" style="--mark-ink:' + ink + '" fill="' + ink + '" d="' + shape + '"/>'
      + (facet ? '<path class="mk-cfx-light" style="--mark-ink:' + light + '" fill="' + light + '" d="' + facet + '"/>' : ''));
  }
  function clawsMark(ink, light) {
    return mark(ink, 'M1 3Q10 7 6 21L3 15ZM8 1Q18 7 13 23L10 15ZM15 3Q25 6 20 21L17 14Z',
      light, 'M1 3Q9 6 6 15ZM8 1Q16 5 13 15ZM15 3Q23 6 20 15Z');
  }
  // Three inks at 24 units. The same paths are used at counter, menu and
  // animation sizes. Only the card can override them for a personal palette.
  function emblem(layers) {
    return svg('0 0 24 24', layers.map(function(layer) {
      var role = layer[0], ink = layer[1];
      return '<path class="mk-cfx-' + role + '" fill-rule="evenodd" style="--mark-ink:' + ink
        + '" fill="' + ink + '" d="' + layer[2] + '"/>';
    }).join(''));
  }
  var purpleCup = mark('#af82ff','M3 7.5H18.6C25.8 7.5 24.7 18.5 16.3 18.5Q14.3 22 9.7 22C4.4 22 1.5 18 1.5 11V9Q1.5 7.5 3 7.5ZM18 10Q18 13.4 17.3 15.8C21.5 15.3 22.1 10 18.7 10Z',
    '#d5baff','M7 6C9 4 5 3 8 1Q9 0 9 2C8 3 11 5 8 6ZM12 6C14 4 10 3 13 1Q14 0 14 2C13 3 16 5 13 6Z');
  var gorilla = emblem([
    ['base','#589eff','M4 7Q5 3 9 2L12 .5L15 2Q19 3 20 7C25 5 25 14 21 15L19 19L16 18L15 21Q12 24 9 21L8 18L5 19L3 15C-1 14-1 5 4 7Z'],
    ['light','#b7e0ff','M5 7Q8 2 12 2Q16 2 19 7Q14 6 12 9Q10 6 5 7Z'],
    ['cut','#101e47','M3 9Q5 5 12 9Q19 5 21 9Q21 14 17 15L18 19Q18 23 12 23Q6 23 6 19L7 15Q3 14 3 9Z'],
    ['light','#f1f8ff','M5 9L10.5 11Q6 14 5 9ZM19 9L13.5 11Q18 14 19 9Z'],
    ['base','#83c5ff','M6 18Q6 14 9 14Q10 11 12 11Q14 11 15 14Q18 14 18 18Q18 22 12 22Q6 22 6 18Z'],
    ['cut','#111e3e','M9 14Q12 13 15 14L13 16H11ZM8 19Q12 16 16 19Q12 18.5 8 19Z']
  ]);

  var MARK = {
    mycoffee: mark('#ff6679','M1 6H3V4H9V6H11V8H13V6H15V4H21V6H23V14H21V16H19V18H17V20H15V22H9V20H7V18H5V16H3V14H1Z',
      '#ffc8c3','M4 7H8V9H6V11H4Z'),
    philips: mark('#d99158', 'M3 17C0 9 10 0 17 2Q11 4 10 10Q9 15 3 17ZM4 19Q11 17 12 11Q13 5 19 3C27 11 14 28 4 19Z',
      '#ffdaa1', 'M3 17C0 9 10 0 17 2Q11 4 10 10Q9 15 3 17Z'),
    narvesen: mark('#ff973e','M4 7H20L18 22H6ZM2 6V3H4V1H20V3H22V6Z','#ffe3bd','M4.5 10H19.5L19 14H5ZM2 6V3H4V1H20V3H22V6Z'),
    cupcoffee: mark('#e5b696','M3 5H16Q18 5 18 7H19C26 7 24 17 17 17H16Q14 21 10 21C4 21 2 16 2 8V6Q2 5 3 5ZM18 9.5L17 14.5Q21 14 21 11.5Q21 9.5 18 9.5Z',
      '#fff1db','M2 7H14Q14 16 6 18Q2 15 2 7Z'),
    monster: clawsMark('#85df37','#d3ff91'),
    monsterultra: clawsMark('#c2d6ef','#ffffff'),
    redbull: mark('#95bfff','M1 18C4 8 11 4 23 3Q22 8 10 11L20 9Q18 14 8 15L15 15Q12 21 3 21Q1 21 1 18Z',
      '#fff4d8','M1 18C4 8 11 4 23 3Q22 8 10 11Q5 13 1 18Z'),
    brite: mark('#a7d92f','M2 14A9 9 0 1 1 20 14A9 9 0 1 1 2 14ZM12 4Q15 0 23 1Q22 7 17 6Z',
      '#fff6a2','M5 13Q5 9 10 8V13ZM12 8Q16 9 17 13H12ZM5 15H10V20Q6 19 5 15ZM12 15H17Q16 19 12 20Z'),
    lofbergs: purpleCup,
    dynamit: mark('#ffb537','M13 1H21L14 10H21L6 23L10 14H3Z','#fff781','M13 1H21L14 10L3 14Z'),
    kongstrong: gorilla
  };
  // The card and its earned cups use the same path geometry and local inks.
  var TINT = { gold: ['#fff0bf','#f0b736'], diamond: ['#ffffff','#8fc8ec'] };
  function tintCup(kind) {
    var c=TINT[kind], art=window.__minkaCupSvg && window.__minkaCupSvg('filled');
    return art ? art.replace('<path ', '<g style="--brew-hi:'+c[0]+';--brew-body:'+c[1]+'"><path ').replace('</svg>','</g></svg>') : BEAN[0];
  }
  function tone(source) {
    return source === 'mycoffee' ? '#ff8eac' : source === 'narvesen' ? '#ffad57' :
      source === 'cupcoffee' ? '#ffdfbe' : FX[source].line[1];
  }
  // Preserve the selected mark and earned tier at rest without a frame loop.
  function aura(card, source, gold) {
    if (!card) return;
    var tier = gold === 'diamond' ? 'diamond' : gold ? 'gold' : '';
    var el = card.querySelector('.mk-cfx-aura'), fx = Object.prototype.hasOwnProperty.call(FX, source) && FX[source];
    var key = (fx ? source : '') + (tier ? '|' + tier : '');
    var cup = card.querySelector('.mk-coffee-mid .mk-coffee-cup'), want = tier ? tier + 'cup' : fx ? source : '';
    if (el && el.dataset.k === key && (!cup || cup.dataset.cfx === want)) return;
    if (!key && !el && !card.__stopPour && !(cup && cup.dataset.cfx)) return;
    var button = cup && cup.closest('.mk-coffee-mid');
    if (button) {
      // A gold/diamond icon may outlive the drink. Keep their states independent.
      var drink = fx ? source : tier;
      if (drink) button.setAttribute('data-drink', drink);
      else button.removeAttribute('data-drink');
      // Reuse the drink palette used by the picker. A tier alone is not a drink.
      if (fx) button.style.setProperty('--rg-drink', window.__minkaCoffeeColor?.(source) || tone(source));
      else button.style.removeProperty('--rg-drink');
      var text = [fx && window.__minkaCoffeeLabel && window.__minkaCoffeeLabel(source),
        tier === 'diamond' ? 'Dimanta krūzīte' : tier ? 'Zelta krūzīte' : ''].filter(Boolean).join(', ');
      if ((button.getAttribute('aria-description') || '') !== text) {
        if (text) { button.setAttribute('aria-description', text); button.title = text; }
        else { button.removeAttribute('aria-description'); button.removeAttribute('title'); }
      }
    }
    if (!key) { if (card.__stopPour) card.__stopPour(); if (el) el.remove(); cupMark(cup, ''); return; }
    if (el && card.__stopPour && el.dataset.k.split('|')[0] !== source) card.__stopPour();
    if (!el) { el = document.createElement('div'); el.className = 'mk-cfx-aura'; el.setAttribute('aria-hidden', 'true'); card.appendChild(el); }
    el.dataset.k = key;
    el.style.cssText = 'position:absolute;inset:0;border-radius:inherit;overflow:hidden;pointer-events:none;z-index:6;'
      + (tier === 'diamond' ? 'box-shadow:inset 0 0 0 1.5px #cfeeff;' : tier ? 'box-shadow:inset 0 0 0 1.5px #e9c25a;' : '');
    el.innerHTML = '';
    cupMark(cup, want);
  }
  // The drink's mark is drawn in the coffee pill's own cup icon, so it sits where every card face already
  // keeps room for it and lies on top of nothing (loose marks in the corners covered the name and hours).
  // The cup <svg> itself stays, so each face's size and ink rules still apply; its drawing is put back after.
  function cupMark(cup, what) {
    if (!cup || (cup.dataset.cfx || '') === what) return;
    if (!cup.dataset.cfx) cup.__cfxCup = [cup.getAttribute('viewBox'), cup.innerHTML, cup.getAttribute('shape-rendering')];
    var cupKind = what === 'goldcup' ? 'gold' : what === 'diamondcup' ? 'diamond' : '';
    var src = cupKind ? tintCup(cupKind) : MARK[what];
    var m = src && /viewBox="([^"]+)"[^>]*>([\s\S]*)<\/svg>$/.exec(src), old = cup.__cfxCup;
    // An earned cup's passing light is an HTML layer over the cup (mk-layer-fix-v1.css .mk-cup-glint) that the
    // compositor moves; drawn inside the SVG it restyled, laid out and painted the page every frame of the pass.
    var glint = cup.nextElementSibling && cup.nextElementSibling.classList.contains('mk-cup-glint') ? cup.nextElementSibling : null;
    if (cupKind && !((reduce && reduce.matches) || document.documentElement?.dataset?.motion==='reduced')) { if (!glint) { glint = document.createElement('i'); glint.className = 'mk-cup-glint'; glint.setAttribute('aria-hidden', 'true'); cup.after(glint); } }
    else if (glint) glint.remove();
    if (m) {
      cup.dataset.cfx = what;
      cup.setAttribute('viewBox', m[1]); cup.setAttribute('shape-rendering', 'geometricPrecision'); cup.innerHTML = m[2];
    } else if (old) {
      delete cup.dataset.cfx;
      cup.setAttribute('viewBox', old[0]); cup.innerHTML = old[1];
      if (old[2]) cup.setAttribute('shape-rendering', old[2]); else cup.removeAttribute('shape-rendering');
    }
  }
  // Each response has one owner. A new selection, undo or motion preference
  // change can retire it synchronously, including animations on existing nodes.
  var active = new Set();
  function response(owner, layer) {
    if (owner.__stopPour) owner.__stopPour();
    var playing = [];
    function stop() {
      if (!active.delete(stop)) return;
      delete owner.__stopPour;
      playing.forEach(function (a) { a.onfinish = a.oncancel = null; a.cancel(); });
      layer.remove();
    }
    active.add(stop);
    owner.__stopPour = stop;
    return function (el, frames, duration, delay, last) {
      var a = el.animate(frames, {duration: duration, delay: delay || 0, easing: frames.length > 2 ? 'cubic-bezier(.3,.1,.4,1)' : 'ease-out', fill: 'both'});
      playing.push(a);
      if (last) a.onfinish = a.oncancel = stop;
    };
  }
  if (reduce && reduce.addEventListener) reduce.addEventListener('change', function () {
    if (!reduce.matches) return;
    active.forEach(function (stop) { stop(); });
    document.querySelectorAll('.mk-coffee-ring,.mk-coffee-flyer').forEach(function (el) {
      el.getAnimations().forEach(function (a) { a.cancel(); });
      el.remove();
    });
  });

  // One soft reflection and a pair of small rising marks, anchored to the
  // real cup rather than a fixed point in the layout. No idle animation.
  function bloom(play, anchor, source, size, room) {
    var color = tone(source);
    // Tiny, pre-painted highlight rays radiate from the drink in a single
    // transform. Static art is never re-rasterized during the transition.
    var rays = document.createElement('i');
    rays.style.cssText = 'position:absolute;inset:-38%;color:'+color;
    rays.innerHTML = svg('0 0 40 40','<g fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M20 2v3M5 10l3 2M35 10l-3 2M7 30l2-2M33 30l-2-2"/></g><path fill="#ffe4a3" d="M29 2l1.2 3.8L34 7l-3.8 1.2L29 12l-1.2-3.8L24 7l3.8-1.2Z"/>');
    anchor.appendChild(rays);
    play(rays,[{transform:'scale(.42)',opacity:0},{transform:'scale(.77)',opacity:1,offset:.34},{transform:'scale(1.09)',opacity:0}],440,50);
    var halo = document.createElement('i');
    halo.style.cssText = 'position:absolute;inset:-65%;border-radius:50%;background:radial-gradient(' + color + '99,#ffbbbf52 38%,transparent 69%)';
    anchor.appendChild(halo);
    play(halo, [{opacity:0,transform:'scale(.45)'},{opacity:1,transform:'scale(.82)',offset:.28},{opacity:0,transform:'scale(1.2)'}], 520);
    // On the card the mark springs out of the cup, turns towards the
    // viewer and lands back on its anchor. The picker keeps its twin sparks.
    if (room != null) {
      if (room < size * .96) return;
      var badge = document.createElement('i');
      badge.style.cssText='position:absolute;inset:0;filter:drop-shadow(0 1px 1px #11182766)';
      badge.innerHTML=MARK[source];
      anchor.appendChild(badge);
      var rise=Math.min(1.38,room/size-.57);
      function pose(height, turn, scale) {
        return 'perspective(96px) translateY('+(-height*rise*size)+'px) rotateY('+turn+'deg) scale('+scale+')';
      }
      play(badge,[
        {opacity:0,transform:pose(0,-68,.25)},
        {opacity:1,transform:pose(.84,-24,.9),offset:.23},
        {opacity:1,transform:pose(1,12,1.08),offset:.41},
        {opacity:1,transform:pose(.89,0,.94),offset:.65},
        {opacity:0,transform:pose(0,0,.3)}
      ],535,20);
      return;
    }
    [1, -1].forEach(function (side, i) {
      var dot = document.createElement('i');
      var w = Math.round(size * (i ? .46 : .64));
      dot.style.cssText = 'position:absolute;top:50%;left:50%;width:' + w + 'px;height:' + w + 'px;margin:' + (-w/2) + 'px';
      dot.innerHTML = MARK[source];
      anchor.appendChild(dot);
      function at(x, y, scale) {
        return 'translate(' + side*x*size + 'px,' + y*size + 'px) scale(' + scale + ')';
      }
      play(dot, [{opacity:0,transform:at(.3,-.25,.4)}, {opacity:1,transform:at(.6,-.72,1),offset:.26},
        {opacity:.94,transform:at(.76,-1,1),offset:.57}, {opacity:0,transform:at(.78,-1.34,.68)}], 560, i*80);
    });
  }
  // Read once per save, before inserting any layer. Coordinates are in the
  // same viewport even when the editor or the duty grid is scaled.
  function spaceAbove(card, rect, cup, width) {
    var x = cup.left + cup.width/2, y = cup.top + cup.height/2;
    var edge = Math.min(x - rect.left, rect.right - x);
    var top = rect.top + rect.height * (edge < rect.width * .2 ? .11 : .04);
    if (edge < width) return 0;
    var labels = card.querySelectorAll('[data-wf-part]:not([data-wf-part="coffee"]):not([data-wf-part="emoji"]),.name-main,.name-sub,.mk-mid-hours,.mk-mid-month-num,.duty-timer');
    labels.forEach(function (label) {
      if (label.querySelector('.mk-coffee-mid')) return;
      var r = label.getBoundingClientRect();
      if (r.width && r.height && r.top < y && r.right > x-width && r.left < x+width) top = Math.max(top, r.bottom);
    });
    return y - top;
  }
  function pour(card, source) {
    if (!card) return;
    if (card.__stopPour) card.__stopPour();
    if (!Object.prototype.hasOwnProperty.call(MARK, source) || !card.isConnected || !card.animate || ((reduce && reduce.matches) || document.documentElement?.dataset?.motion==='reduced')) return;
    var cup = card.querySelector('.mk-coffee-mid .mk-coffee-cup');
    var rect = card.getBoundingClientRect(), r = cup && cup.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    var scale = card.offsetWidth / rect.width;
    var visible = r && r.width && r.height && scale;
    var size = visible ? Math.max(18, Math.min(42, r.width * scale * 1.15)) : 0;
    var room = visible ? spaceAbove(card, rect, r, size / scale) * scale : 0;
    var el = document.createElement('div');
    el.className = 'mk-cfx-pour';
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText = 'position:absolute;inset:0;border-radius:inherit;overflow:hidden;pointer-events:none;z-index:29;';
    card.appendChild(el);
    var play = response(card, el);
    if (visible) {
      var anchor = document.createElement('div');
      anchor.style.cssText = 'position:absolute;left:' + ((r.left+r.width/2-rect.left)*100/rect.width) + '%;top:' + ((r.top+r.height/2-rect.top)*100/rect.height)
        + '%;width:' + size + 'px;height:' + size + 'px;margin:' + (-size/2) + 'px';
      el.appendChild(anchor);
      bloom(play, anchor, source, size, room);
      play(cup,[{scale:'.86'},{scale:'1.21',offset:.23},{scale:'1',offset:.56},
        {scale:'1.12',offset:.85},{scale:'1'}],620);
    }
    var count = card.querySelector('.mk-coffee-num');
    if (visible && count) play(count, [{opacity:0,translate:'0 .32em'}, {opacity:1,translate:'0 0'}], 200, 45);
    // A quick rim light acknowledges the change even when the cup is hidden.
    var gleam = document.createElement('i');
    gleam.style.cssText = 'position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 0 0 2px ' + tone(source) + ',inset 0 0 14px ' + tone(source) + '35';
    el.appendChild(gleam);
    play(gleam,[{opacity:0},{opacity:.68,offset:.19},{opacity:0}],675,0,true);

  }

  // The product art stays visible in the picker. Keep fruit slicing, stains
  // and particle showers in the game, where the burst API still uses them.
  function pick(btn, source) {
    if (!Object.prototype.hasOwnProperty.call(MARK, source) || !btn || !btn.animate || ((reduce && reduce.matches) || document.documentElement?.dataset?.motion==='reduced')) return;
    var icon = btn.querySelector('.mk-coffee-source-icon') || btn;
    var r = icon.getBoundingClientRect(), size = Math.min(34, r.width);
    var anchor = node(r.left + r.width/2, r.top + r.height/2, size, size);
    var play = response(btn.parentNode || btn, anchor);
    bloom(play, anchor, source, size);
    play(icon, [{scale:'.91'}, {scale:'1'}], 280);
    play(anchor, [{opacity:1},{opacity:1,offset:.7},{opacity:0}], 650, 0, true);
  }
  function land(x, y, source) {
    if (!Object.prototype.hasOwnProperty.call(MARK, source) || ((reduce && reduce.matches) || document.documentElement?.dataset?.motion==='reduced') || !document.body.animate) return;
    var label = FX[source].line[0];
    var left = Math.max(86, Math.min(innerWidth - 86, x));
    var el = node(left, y < 62 ? y + 34 : y - 34, 168, 32, '', 'display:flex;justify-content:center;align-items:center');
    el.innerHTML = '<span style="display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:18px;background:#111720f2;color:#fff;font-size:13px;font-weight:600;line-height:18px;white-space:nowrap">'
      + '<i style="width:18px;height:18px">' + MARK[source] + '</i>' + label + '</span>';
    response(land, el)(el, [{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'none',offset:.16},
      {opacity:1,transform:'none',offset:.76},{opacity:0,transform:'translateY(-6px)'}], 1080, 0, true);
  }
  // The reward keeps its cup and rim. A local gleam replaces the full-card flash.
  function goldBurst(card, kind) {
    if (!card || !card.isConnected || !card.animate || ((reduce && reduce.matches) || document.documentElement?.dataset?.motion==='reduced')) return;
    var dia = kind === 'diamond', color = dia ? '#bfe9ff' : '#ffd24a';
    var r = card.getBoundingClientRect();
    var above = r.top >= 48, y = above ? r.top - 26 : r.bottom + 26;
    if (y + 22 > innerHeight || y < 22) return;
    var badge = node(Math.max(82,Math.min(innerWidth-82, r.left+r.width/2)), y, 152, 32, '',
      'display:flex;align-items:center;justify-content:center;gap:6px;border-radius:20px;background:#15191ef5;font-size:13px;font-weight:650;color:' + color);
    badge.innerHTML = '<i style="width:20px;height:20px;display:grid;place-items:center">' + tintCup(dia ? 'diamond' : 'gold').replace(/ class="mk-coffee-cup[^"]*"/,'').replace('<svg ', '<svg style="display:block;width:18px;height:18px" ') + '</i>'
      + (dia ? 'Dimanta krūzīte!' : 'Zelta krūzīte!');
    response(goldBurst, badge)(badge, [{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none',offset:.15},
      {opacity:1,transform:'none',offset:.78},{opacity:0,transform:'translateY(-5px)'}], 1450, 0, true);
  }
  // the marks of drinks that have worn off are taken down (they beat only when a drink is poured in)
  setInterval(function () {
    if (!document.hidden && window.__minkaCoffeeAuraRefresh) window.__minkaCoffeeAuraRefresh();
  }, 60000);

  function slice(fx, c, html, w, h, big) {
    var deg = rnd(-34, -16) * (Math.random() < .5 ? 1 : -1);
    var p = (big ? 1.5 : 1) * (fx.power || 1);
    stain(c, fx.stain, (big ? 1.9 : 1.3) * Math.max(w, h));
    if (fx.claw) claws(c, fx.claw, Math.max(w, h) * 1.5, deg);
    else blade({ x: c.x - Math.cos(deg * Math.PI / 180) * w, y: c.y - Math.sin(deg * Math.PI / 180) * w }, w * 2, deg);
    if (html) halves(c, html, w, h, deg, p);
    juice(c, fx.juice, big ? 18 : 12, p, deg);
    if (fx.extra) fx.extra(c, big);
  }

  window.MkCoffeeFx = {
    // These two products have legible small emblems as well as product art.
    pickerMark: function (source) {
      return source === 'lofbergs' || source === 'kongstrong' ? MARK[source] : '';
    },
    aura: aura,
    pour: pour,
    gold: goldBurst,
    pick: pick,
    land: land,
    // a drink sliced at a point of the page, small (Konfektes: the pieces a match clears)
    // (not a drink: the caller's own picture and colour)
    burst: function (x, y, source, size, html, color, big, say) {
      var fx = FX[source] || (color && { juice: [color, '#ffffff', color], stain: color });
      if (!fx || ((reduce && reduce.matches) || document.documentElement?.dataset?.motion==='reduced')) return;
      slice(fx, { x: x, y: y }, html || (window.__minkaCoffeeIcon ? window.__minkaCoffeeIcon(source) : ''), size, size, !!big);
      if (say && fx.line) line({ x: x, y: y }, fx.line[0], fx.line[1]);
    }
  };
  if (window.__minkaCoffeeAuraRefresh) window.__minkaCoffeeAuraRefresh();   // cards drawn before this file loaded
})();
