/* The RG clock in the header's shift tile: the Dino (from the pack "RG Clock Rotation"), all day and night, the time
   and the real time left of the shift. mk-header-x.js paintShift calls update() from its own minute timer: no timer,
   canvas or network here; per minute only what changed is written; the colours follow the header's theme
   (setBackground, on a theme change). Styles: css/page/mk-header-x.css; art: assets/rg-clock. */
(function (root) {
  'use strict';
  function formatRemaining(min) {
    if (!isFinite(min) || min === null) return 'atlicis —';
    var m = Math.max(0, Math.ceil(min));
    return 'atlicis ' + (m >= 60 ? Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min' : m + ' min');
  }
  // the Dino's colours from a seed (the pack's backgroundPalette): a violet seed becomes blue, the white words keep
  // their contrast on any colour; darkened toward a neutral, not the pack's blue-black (that turned pink seeds lilac)
  var RGB = function (h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16); }); };
  var hx = function (a) { return '#' + a.map(function (n) { return Math.round(n).toString(16).padStart(2, '0'); }).join(''); };
  var mix = function (a, b, t) { var B = RGB(b); return hx(RGB(a).map(function (x, i) { return x * (1 - t) + B[i] * t; })); };
  var lum = function (h) { return RGB(h).map(function (x) { x /= 255; return x <= .04045 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }).reduce(function (n, x, i) { return n + x * [.2126, .7152, .0722][i]; }, 0); };
  var contrast = function (a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  function palette(seed) {
    if (!/^#[\da-f]{6}$/i.test(seed || '')) seed = '#c56a78';
    var c = RGB(seed).map(function (x) { return x / 255; }), M = Math.max.apply(0, c), n = Math.min.apply(0, c), d = M - n;
    var h = d < .08 ? -1 : 60 * (M === c[0] ? ((c[1] - c[2]) / d + 6) % 6 : M === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4);
    if (h >= 252 && h <= 320) seed = '#227cb9';
    var top = mix(seed, '#15171a', .42), bottom = mix(seed, '#ffffff', .12);
    while (contrast(top, '#ffffff') < 5.5) top = mix(top, '#15171a', .10);
    var mid = mix(top, bottom, .17);
    while (contrast(mid, '#ffffff') < 4.5) mid = mix(mid, '#15171a', .10);
    return { top: top, mid: mid, bottom: bottom, shade: mix(seed, '#15171a', .27) };
  }
  function mount(slot) {
    var face = document.createElement('div'), time = document.createElement('time'), left = document.createElement('p'), pt, pl, seed;
    face.className = 'rg-handover'; time.className = 'rg-handover__time'; left.className = 'rg-handover__left';
    face.append(time, left); slot.append(face);
    return {
      setBackground: function (next) {
        if (next === seed) return; seed = next;
        var p = palette(seed); for (var k in p) face.style.setProperty('--rg-handover-' + k, p[k]);
      },
      update: function (t, min) {
        if (t !== pt) { time.dateTime = t; time.textContent = t; pt = t; }
        var l = formatRemaining(min); if (l !== pl) { left.textContent = l; pl = l; }
      }
    };
  }
  root.RGClock = { mount: mount, formatRemaining: formatRemaining, palette: palette };
})(typeof window !== 'undefined' ? window : globalThis);
