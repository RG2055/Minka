// The header tiles' Mica colours (Windows' Mica: the wallpaper's colours, taken once, under the theme's tint).
// The day's picture is a baseline JPEG; its 8x8 blocks' average colours (the DC terms) are all that is needed, so
// only the entropy stream is walked (no IDCT). micaColors(jpeg) gives 4 columns x 2 rows of deep, quiet colours,
// left to right, top row first, as "#rrggbb" (null for a file this cannot read: progressive, 12-bit, CMYK).

export function micaColors(buf) {
  const d = new Uint8Array(buf);
  const qt = [], dc = [], ac = [];
  let frame = null, scan = null, restart = 0, p = 2;
  if (d[0] !== 0xff || d[1] !== 0xd8) return null;
  while (p + 4 <= d.length) {
    if (d[p] !== 0xff) return null;
    const m = d[p + 1], len = (d[p + 2] << 8) | d[p + 3], s = p + 4, e = p + 2 + len;
    if (m === 0xc2 || m === 0xc1 || (m >= 0xc3 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc)) return null;
    if (m === 0xdb) for (let i = s; i < e;) { const pq = d[i] >> 4; qt[d[i] & 15] = pq ? (d[i + 1] << 8) | d[i + 2] : d[i + 1]; i += 1 + 64 * (pq ? 2 : 1); }
    else if (m === 0xc4) for (let i = s; i < e;) {
      const cls = d[i] >> 4, id = d[i] & 15, counts = d.subarray(i + 1, i + 17), map = new Map();
      let code = 0, k = i + 17;
      for (let l = 1; l <= 16; l++) { for (let n = 0; n < counts[l - 1]; n++) map.set((l << 16) | code++, d[k++]); code <<= 1; }
      (cls ? ac : dc)[id] = map; i = k;
    }
    else if (m === 0xdd) restart = (d[s] << 8) | d[s + 1];
    else if (m === 0xc0) {
      if (d[s] !== 8) return null;
      const comps = [];
      for (let i = 0; i < d[s + 5]; i++) { const o = s + 6 + i * 3; comps.push({ id: d[o], h: d[o + 1] >> 4, v: d[o + 1] & 15, q: d[o + 2] }); }
      frame = { h: (d[s + 1] << 8) | d[s + 2], w: (d[s + 3] << 8) | d[s + 4], comps };
    }
    else if (m === 0xda) { scan = s; p = e; break; }
    p = e;
  }
  if (!frame || scan == null || (frame.comps.length !== 3 && frame.comps.length !== 1)) return null;
  const comps = frame.comps;
  for (let i = 0; i < d[scan]; i++) { const c = comps.find((x) => x.id === d[scan + 1 + i * 2]); if (!c) return null; c.dc = dc[d[scan + 2 + i * 2] >> 4]; c.ac = ac[d[scan + 2 + i * 2] & 15]; }
  const hm = Math.max(...comps.map((c) => c.h)), vm = Math.max(...comps.map((c) => c.v));
  const mx = Math.ceil(frame.w / (8 * hm)), my = Math.ceil(frame.h / (8 * vm));
  // each component's block averages on its own grid
  for (const c of comps) { c.bw = mx * c.h; c.out = new Float32Array(mx * c.h * my * c.v); c.pred = 0; if (!c.dc || !c.ac || qt[c.q] == null) return null; }

  let bits = 0, nbits = 0;
  const bit = () => {
    if (!nbits) {
      if (p >= d.length) throw 0;
      let b = d[p++];
      if (b === 0xff) { const n = d[p++]; if (n !== 0) throw 0; }   // (0xff00 is a stuffed 0xff; any other marker here is the end)
      bits = b; nbits = 8;
    }
    return (bits >> --nbits) & 1;
  };
  const huff = (map) => { let code = 0; for (let l = 1; l <= 16; l++) { code = (code << 1) | bit(); const v = map.get((l << 16) | code); if (v !== undefined) return v; } throw 0; };
  const receive = (n) => { let v = 0; for (let i = 0; i < n; i++) v = (v << 1) | bit(); return n && v < 1 << (n - 1) ? v - (1 << n) + 1 : v; };
  try {
    for (let mcu = 0; mcu < mx * my; mcu++) {
      if (restart && mcu && mcu % restart === 0) { nbits = 0; while (p < d.length && !(d[p] === 0xff && d[p + 1] >= 0xd0 && d[p + 1] <= 0xd7)) p++; p += 2; for (const c of comps) c.pred = 0; }
      const X = mcu % mx, Y = (mcu / mx) | 0;
      for (const c of comps) for (let by = 0; by < c.v; by++) for (let bx = 0; bx < c.h; bx++) {
        c.pred += receive(huff(c.dc));
        for (let k = 1; k < 64; k++) { const rs = huff(c.ac); if (!rs) break; k += rs >> 4; receive(rs & 15); }
        c.out[(Y * c.v + by) * c.bw + X * c.h + bx] = c.pred * qt[c.q] / 8 + 128;
      }
    }
  } catch (_e) { return null; }

  // 4 x 2 regions of the picture, averaged in linear light, then made deep and quiet in OKLCH
  const lin = (x) => { x = Math.min(1, Math.max(0, x / 255)); return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; };
  const W = Math.ceil(frame.w / 8), H = Math.ceil(frame.h / 8), out = [];
  const at = (c, x, y) => c.out[Math.min(Math.floor(y * c.v / vm), my * c.v - 1) * c.bw + Math.min(Math.floor(x * c.h / hm), c.bw - 1)];
  for (let row = 0; row < 2; row++) for (let col = 0; col < 4; col++) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = Math.floor(row * H / 2); y < Math.floor((row + 1) * H / 2); y++) for (let x = Math.floor(col * W / 4); x < Math.floor((col + 1) * W / 4); x++) {
      const Yv = at(comps[0], x, y), cb = comps[1] ? at(comps[1], x, y) - 128 : 0, cr = comps[2] ? at(comps[2], x, y) - 128 : 0;
      r += lin(Yv + 1.402 * cr); g += lin(Yv - .344136 * cb - .714136 * cr); b += lin(Yv + 1.772 * cb); n++;
    }
    out.push(deep(r / n, g / n, b / n));
  }
  return out;
}

// Deep and desaturated: lightness .24-.36 from the region's own, chroma at most .05. Never a dark red-orange to yellow
// (it reads brown) and never violet (house rules): those keep only their lightness.
function deep(r, g, b) {
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  const L = .2104542553 * l + .793617785 * m - .0040720468 * s, A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .808675766 * s;
  const C = Math.hypot(A, B), h = (Math.atan2(B, A) * 180 / Math.PI + 360) % 360;
  const L2 = .24 + .12 * Math.min(1, Math.max(0, L)), C2 = (h >= 20 && h <= 120) || (h > 270 && h < 335) ? 0 : Math.min(C * .5, .05);
  const a = C ? A / C * C2 : 0, bb = C ? B / C * C2 : 0;
  const l3 = (L2 + .3963377774 * a + .2158037573 * bb) ** 3, m3 = (L2 - .1055613458 * a - .0638541728 * bb) ** 3, s3 = (L2 - .0894841775 * a - 1.291485548 * bb) ** 3;
  const rgb = [4.0767416621 * l3 - 3.3077115913 * m3 + .2309699292 * s3, -1.2684380046 * l3 + 2.6097574011 * m3 - .3413193965 * s3, -.0041960863 * l3 - .7034186147 * m3 + 1.707614701 * s3];
  return "#" + rgb.map((x) => { x = Math.min(1, Math.max(0, x)); x = x <= .0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - .055; return Math.round(x * 255).toString(16).padStart(2, "0"); }).join("");
}
