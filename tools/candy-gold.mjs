// Bake just the three gold sweets. Run from the repository root:
// NODE_PATH=tests/e2e/node_modules node tools/candy-gold.mjs
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');

function render(dir) {
  const c = document.createElement('canvas');
  c.width = c.height = 768;
  const q = c.getContext('2d');
  q.scale(6, 6);
  function gradient(g, colors) {
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }
  const vertical = (top, bottom, ...colors) => gradient(q.createLinearGradient(0, top, 0, bottom), colors);
  function fill(shape, color) {
    q.fillStyle = color;
    q.fill(typeof shape === 'string' ? new Path2D(shape) : shape);
  }

  // Pleated foil fans. Both gathered necks tuck under the oval.
  for (const sign of [1, -1]) {
    q.save();
    q.translate(sign === 1 ? 0 : 128, 0);
    q.scale(sign, 1);
    const fan = new Path2D('M36 58 Q26 56 13 42 Q9 38 8 44 L5 55 Q4 58 7 61 L4 65 Q3 67 5 70 L8 82 Q9 87 13 85 Q24 74 36 70 Z');
    fill(fan, vertical(40, 86, '#fffba1', '#ffbc00', '#ff9c00', '#ffda12', '#e67400'));
    q.save();
    q.clip(fan);
    fill('M6 39 Q18 57 30 61 L3 55Z', vertical(41, 58, '#fffacd', '#ffdb2e', '#e57800'));
    fill('M3 53 Q17 53 31 63 Q14 58 6 62Z', vertical(53, 61, '#fffcc3', '#ffda0e', '#ff9e00'));
    fill('M3 59 Q14 55 31 64 Q13 62 2 70Z', vertical(57, 67, '#e57500', '#ffba00', '#fff890'));
    fill('M2 67 Q15 61 32 64 Q14 66 6 73Z', '#fff580');
    fill('M4 72 Q18 65 31 65 Q17 71 8 84Z', vertical(65, 81, '#ce5900', '#ff9800', '#ffe53d'));
    fill('M10 84 Q17 71 31 67 L11 88Z', vertical(68, 84, '#ffa100', '#ffdc04', '#ff9700'));
    fill('M6 79 L10 83 Q6 72 6 68 L9 61 L7 56 L11 40 L3 42 L1 70Z', '#fffac080');
    fill(fan, gradient(q.createLinearGradient(16, 64, 32, 64), ['#b2390000', '#be480041', '#9c2600']));
    q.restore();
    fill('M25 57 Q29 52 34 57 L34 71 Q30 76 25 72 Q22 64 25 57Z',
      vertical(55, 74, '#fff58e', '#ffca00', '#ed7e00', '#b23d00'));
    fill('M26 56 Q24 61 26 69 Q26 61 30 55Z', '#fffad4');
    q.restore();
  }

  // Rounded boiled sugar with a warm reflected lower edge.
  const body = new Path2D();
  body.ellipse(64, 64, 35, 31, 0, 0, 2 * Math.PI);
  q.save();
  q.clip(body);
  q.translate(64, 64);
  q.scale(1, 31 / 35);
  const sugar = q.createRadialGradient(-10, -16, 1, 0, 0, 35);
  for (const [stop, color] of [[0, '#fff675'], [.38, '#ffdf12'], [.67, '#ffc000'], [.85, '#ffa200'], [.96, '#f48100'], [1, '#ffc42a']]) {
    sugar.addColorStop(stop, color);
  }
  q.fillStyle = sugar;
  q.fillRect(-36, -36, 72, 72);
  if (dir) {
    const cream = gradient(q.createRadialGradient(-8, -8, 8, 0, 0, 35), ['#fff', '#fffef9', '#fffcf2', '#ffd796']);
    if (dir === 'v') {
      // Four parallel bands, with a yellow stripe through the centre.
      q.fillStyle = cream;
      for (const x of [-28.5, -9.5, 9.5, 28.5]) q.fillRect(x - 5, -35, 10, 70);
    } else {
      fill('M-37 -13 Q0 -26 37 -13 V-2 Q0 -14 -37 -2Z M-37 6 Q0 -4 37 6 V18 Q0 8 -37 18Z M-37 26 Q0 21 37 26 V38 H-37Z', cream);
    }
  }
  q.restore();
  fill(body, vertical(33, 54, '#ffffd3', '#fff39540', '#ffffcc00'));
  fill('M32 60 C36 39 61 26 84 41 C62 31 42 39 32 60Z', '#ffffeb');
  fill('M38 52 C41 46 49 41 55 41 C59 41 60 44 56 46 C50 49 47 51 43 56 C39 60 35 58 38 52Z', '#fffef2');
  fill('M62 43 C58 41 62 38 66 40 C69 42 66 45 62 43Z', '#fffde8');
  fill('M38 81 Q67 102 93 76 C81 96 53 98 38 81Z', '#ffef8777');
  fill('M78 86 Q89 80 94 71 Q91 82 78 86Z', '#fffadeb0');

  const out = document.createElement('canvas');
  out.width = out.height = 256;
  const ctx = out.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(c, 0, 0, 256, 256);
  return out.toDataURL('image/webp', 0.96).split(',')[1];
}

const browser = await chromium.launch({ channel: process.env.CHANNEL });
try {
  const page = await browser.newPage();
  for (const dir of ['', 'h', 'v']) {
    const data = await page.evaluate(render, dir);
    writeFileSync('kalendars/assets/candy/d/p17' + dir + '.webp', Buffer.from(data, 'base64'));
  }
} finally {
  await browser.close();
}
