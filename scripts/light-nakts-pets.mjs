/* New light and shadow for the Nakts pets, from the 2x sheets as Blender rendered them
   (scripts/build-nakts-pets.py). The render's shadow fell far from the feet and ran into the
   frame's edges, so the pets seemed to float: it is taken out, and each frame gets a soft
   shadow under the paws, moonlight on the upper left edge and a darker underside. All of it is
   in the pictures; the page draws nothing extra.

     git show 3cb2c7c7:kalendars/assets/rooms/pets/cat-ginger-2x.webp > SRC/cat-ginger-2x.webp   (all *-2x)
     node scripts/light-nakts-pets.mjs SRC OUT */
import fs from 'node:fs'
import path from 'node:path'
import {createRequire} from 'node:module'
const {chromium} = createRequire(path.resolve('tests/e2e/x.js'))('playwright')
const [src, out] = process.argv.slice(2)
const M = JSON.parse(fs.readFileSync('kalendars/assets/rooms/pets/pets.json'))
const url = n => 'data:image/webp;base64,' + fs.readFileSync(path.join(src, n)).toString('base64')
// mask: whose silhouette tells pet from shadow (the black coat is as dark as its shadow)
const jobs = [['cat-ginger', 192, 'cat-ginger'], ['cat-grey', 192, 'cat-ginger'], ['cat-black', 192, 'cat-ginger'], ['mouse', 96, 'mouse'], ['box-back', 224, 'box-back'], ['fight', 320, 'fight']]
const browser = await chromium.launch({channel: 'chrome'}), page = await browser.newPage()
for (const [name, frame, by] of jobs) {
  const d = M[name.replace(/^cat-.*/, 'cat')] || {}
  const [x2, x1] = await page.evaluate(async ([a, b, S]) => {
    const px = async u => { const i = new Image; i.src = u; await i.decode(); const c = new OffscreenCanvas(i.width, i.height), x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(i, 0, 0); return x.getImageData(0, 0, i.width, i.height) }
    const SH = S, A = await px(a), B = await px(b), W = A.width, H = A.height, k = S / 192
    // how much of each pixel is the pet
    const m = new Float32Array(W * H), lum = i => Math.max(B.data[i], B.data[i + 1], B.data[i + 2])
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const n = y * W + x, al = B.data[n * 4 + 3]
      if (al >= 248) { m[n] = 1; continue }
      const l = lum(n * 4); if (al < 6 || l < 14) continue
      let s = 0, c = 0
      for (let v = Math.max(0, y - 3); v <= Math.min(H - 1, y + 3); v++) for (let u = Math.max(0, x - 3); u <= Math.min(W - 1, x + 3); u++) { const q = v * W + u; if (B.data[q * 4 + 3] >= 248) { s += lum(q * 4); c++ } }
      m[n] = c ? Math.min(al / 255, l * al / 255 / (s / c)) : al / 255
    }
    const big = new OffscreenCanvas(W, H), bx = big.getContext('2d')
    for (let cy = 0; cy < H; cy += SH) {
      const bottoms = []
      for (let cx = 0; cx < W; cx += S) { let b = -1; for (let y = cy + SH - 1; y >= cy && b < 0; y--) { let w = 0; for (let x = cx; x < cx + S; x++) if (m[y * W + x] > .5) w++; if (w >= 7 * k) b = y - cy } bottoms.push(b) }   // a paw or belly, not a tail
      const G = Math.max(...bottoms); if (G < 0) continue
      for (let f = 0; f < bottoms.length; f++) {
        if (bottoms[f] < 0) continue
        const cx = f * S, pet = new ImageData(S, SH), sil = new ImageData(S, SH), flat = new ImageData(S, SH)
        for (let y = 0; y < SH; y++) for (let x = 0; x < S; x++) flat.data[(y * S + x) * 4 + 3] = m[(cy + y) * W + cx + x] * 255
        const cv = i => { const c = new OffscreenCanvas(S, SH); c.getContext('2d').putImageData(i, 0, 0); return c }
        const blurred = b => { const c = new OffscreenCanvas(S, SH), t = c.getContext('2d'); t.filter = `blur(${b}px)`; t.drawImage(cv(flat), 0, 0); return t.getImageData(0, 0, S, SH).data }
        const near = blurred(2 * k), far = blurred(5 * k)
        const soft = (d, x, y) => { x = Math.round(x); y = Math.round(y); return x < 0 || y < 0 || x >= S || y >= SH ? 0 : d[(y * S + x) * 4 + 3] / 255 }
        for (let y = 0; y < SH; y++) for (let x = 0; x < S; x++) {
          const X = cx + x, Y = cy + y, n = Y * W + X, o = (y * S + x) * 4, v = m[n]; if (!v) continue
          const lit = v * (1 - soft(near, x - 2 * k, y - 3 * k)), dark = v * (1 - soft(far, x, y + 5 * k))
          const al = A.data[n * 4 + 3] / 255 || 1, moon = [206, 224, 255]
          for (let c = 0; c < 3; c++) {
            let q = A.data[n * 4 + c]; if (al < .97) q = Math.min(255, q * al / Math.max(v, .15))   // the shadow's black out of the edge
            q *= 1 - .5 * dark; q += (moon[c] - q) * .5 * lit
            pet.data[o + c] = q
          }
          pet.data[o + 3] = v * 255; sil.data[o] = 3; sil.data[o + 1] = 7; sil.data[o + 2] = 16; sil.data[o + 3] = v * 255
        }
        const P = cv(pet), Q = cv(sil)
        const up = G - bottoms[f], fade = Math.max(.35, 1 - up / (46 * k))
        const cell = new OffscreenCanvas(S, SH), x = cell.getContext('2d')
        // the body's shadow, flat on the floor and a little to the right, softer the higher the jump
        x.filter = `blur(${(4.5 * k + up * .12).toFixed(1)}px)`; x.globalAlpha = .78 * fade
        x.setTransform(1, 0, -.14, .3, .14 * G + 1.5 * k, G * .7 + 1 * k); x.drawImage(Q, 0, 0)
        // where the paws touch
        if (up < 5 * k) { x.setTransform(1, 0, 0, 1, 0, 0); x.filter = `blur(${(1.8 * k).toFixed(1)}px)`; x.globalAlpha = .75; const h = Math.round(9 * k); x.drawImage(Q, 0, bottoms[f] - h, S, h + 1, k, bottoms[f] - h + 2.2 * k, S, h + 1) }
        x.setTransform(1, 0, 0, 1, 0, 0); x.filter = 'none'; x.globalAlpha = 1; x.drawImage(P, 0, 0)
        bx.drawImage(cell, cx, cy)
      }
    }
    const small = new OffscreenCanvas(W / 2, H / 2), sx = small.getContext('2d'); sx.imageSmoothingQuality = 'high'; sx.drawImage(big, 0, 0, W / 2, H / 2)
    const b64 = async (c, q) => { const u = new Uint8Array(await (await c.convertToBlob({type: 'image/webp', quality: q})).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s) }
    return [await b64(big, .86), await b64(small, .88)]
  }, [url(name + '-2x.webp'), url(by + '-2x.webp'), frame])
  for (const [t, v] of [['2x', x2], ['1x', x1]]) { fs.writeFileSync(path.join(out, `${name}-${t}.webp`), Buffer.from(v, 'base64')); console.log(name, t, Math.round(v.length * .75 / 1024) + ' KB') }
}
await browser.close()
