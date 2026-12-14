// Built-in Club Penguin warm wooden «Mākslas studija» easel right inside the game viewport.
// Supports Brush, Spray, Marker, Flood Fill, Eraser, Sizes, Undo, Clear, Stamps, Frames & upload via opts.onSaveArtwork.
// Zero middle dots in UI strings.

const PALETTE = [
  '#1f2937', '#ef4444', '#f97316', '#facc15', '#22c55e', '#14b8a6',
  '#3b82f6', '#6366f1', '#ec4899', '#92400e', '#ffffff', '#94a3b8'
];

const STAMPS = ['⭐', '❤️', '👑', '☕', '🐱', '✨', '🌈', '🎵'];

export function mountArtStudio(container, { onSave, onClose, onToast, info, extraStickers = [] }) {
  const allStamps = STAMPS.concat(extraStickers.filter((s) => !STAMPS.includes(s)));
  container.innerHTML = `
    <div class="mx-studio">
      <div class="mx-studio-head">
        <span class="mx-studio-title">Mākslas studija</span>
        <input type="text" class="mx-studio-name" placeholder="Darba nosaukums..." maxlength="40">
        <button type="button" class="mx-cp-x" data-mclose data-studio-close aria-label="Aizvērt">×</button>
      </div>
      <div class="mx-studio-body">
        <div class="mx-studio-left">
          <div class="mx-studio-tools">
            <button type="button" class="is-on" data-tool="brush">Otiņa</button>
            <button type="button" data-tool="marker">Marķieris</button>
            <button type="button" data-tool="spray">Aerosols</button>
            <button type="button" data-tool="fill">Spainis</button>
            <button type="button" data-tool="eraser">Dzēst</button>
          </div>
          <label class="mx-studio-sz">
            <span>Izmērs</span>
            <input type="range" min="2" max="28" value="8" data-size>
          </label>
          <div class="mx-studio-stamps">
            ${allStamps.map((s) => `<button type="button" data-stamp="${s}">${s}</button>`).join('')}
          </div>
          <div class="mx-studio-acts">
            <button type="button" data-undo>Atsaukt</button>
            <button type="button" data-clear>Notīrīt</button>
            <button type="button" data-frame>Rāmis</button>
          </div>
        </div>
        <div class="mx-studio-canvas-wrap">
          <canvas class="mx-studio-canvas" width="520" height="340"></canvas>
        </div>
      </div>
      <div class="mx-studio-foot">
        <div class="mx-studio-pal">
          ${PALETTE.map((c, i) => `<button type="button" class="${i === 0 ? 'is-on' : ''}" data-col="${c}" style="background:${c}" aria-label="${c}"></button>`).join('')}
        </div>
        <button type="button" class="mx-cp-btn is-gold" data-publish>Izstādīt muzejā</button>
      </div>
    </div>
  `;

  const cv = container.querySelector('.mx-studio-canvas');
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  const nameInput = container.querySelector('.mx-studio-name');
  const quest = info?.sketch;
  if (quest) {
    container.querySelector('.mx-studio-title').textContent=quest+' ar divām krāsām';
    nameInput.hidden=true;
  }
  const sizeInput = container.querySelector('[data-size]');

  let tool = 'brush';
  let color = PALETTE[0];
  let stamp = '';
  let frameStyle = 0;
  const inks=new Set();
  let drawing = false;
  let lastPt = null;
  const history = [];

  const fillWhite = () => {
    ctx.fillStyle = '#fffdf7';
    ctx.fillRect(0, 0, cv.width, cv.height);
  };
  const pushHist = () => {
    history.push(ctx.getImageData(0, 0, cv.width, cv.height));
    if (history.length > 20) history.shift();
  };
  fillWhite();
  pushHist();

  // If overpainting an existing artwork, draw it as base
  if (info && info.base) {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => {
      ctx.drawImage(im, 0, 0, cv.width, cv.height);
      pushHist();
    };
    im.src = info.base;
  }

  const getPt = (e) => {
    const r = cv.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * cv.width, y: ((e.clientY - r.top) / r.height) * cv.height };
  };

  function floodFill(sx, sy, hex) {
    const ix = Math.floor(sx), iy = Math.floor(sy);
    if (ix < 0 || iy < 0 || ix >= cv.width || iy >= cv.height) return;
    const img = ctx.getImageData(0, 0, cv.width, cv.height);
    const d = img.data;
    const w = cv.width, h = cv.height;
    const p0 = (iy * w + ix) * 4;
    const sr = d[p0], sg = d[p0 + 1], sb = d[p0 + 2];
    const fv = parseInt(hex.slice(1), 16);
    const fr = (fv >> 16) & 255, fg = (fv >> 8) & 255, fb = fv & 255;
    if (Math.abs(sr - fr) < 6 && Math.abs(sg - fg) < 6 && Math.abs(sb - fb) < 6) return;
    const stack = [[ix, iy]];
    const seen = new Uint8Array(w * h);
    while (stack.length) {
      const [x, y] = stack.pop();
      const idx = y * w + x;
      if (seen[idx]) continue;
      const o = idx * 4;
      if (Math.abs(d[o] - sr) + Math.abs(d[o + 1] - sg) + Math.abs(d[o + 2] - sb) > 36) continue;
      seen[idx] = 1;
      d[o] = fr; d[o + 1] = fg; d[o + 2] = fb; d[o + 3] = 255;
      if (x > 0) stack.push([x - 1, y]);
      if (x < w - 1) stack.push([x + 1, y]);
      if (y > 0) stack.push([x, y - 1]);
      if (y < h - 1) stack.push([x, y + 1]);
    }
    ctx.putImageData(img, 0, 0);
  }

  function strokeTo(pt) {
    const sz = Number(sizeInput.value) || 8;
    if (tool === 'spray') {
      ctx.fillStyle = color;
      for (let i = 0; i < sz * 2; i++) {
        const ang = Math.random() * Math.PI * 2;
        const rad = Math.random() * sz * 1.6;
        ctx.fillRect(pt.x + Math.cos(ang) * rad, pt.y + Math.sin(ang) * rad, 2, 2);
      }
      return;
    }
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = tool === 'eraser' ? sz * 1.8 : sz;
    ctx.strokeStyle = tool === 'eraser' ? '#fffdf7' : color;
    ctx.globalAlpha = tool === 'marker' ? 0.45 : 1;
    ctx.beginPath();
    ctx.moveTo(lastPt.x, lastPt.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    ctx.restore();
  }

  cv.addEventListener('pointerdown', (e) => {
    if (tool!=='eraser') inks.add(color);
    const pt = getPt(e);
    if (stamp) {
      pushHist();
      ctx.save();
      ctx.font = `${Math.max(22, Number(sizeInput.value) * 3)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(stamp, pt.x, pt.y);
      ctx.restore();
      return;
    }
    if (tool === 'fill') {
      pushHist();
      floodFill(pt.x, pt.y, color);
      return;
    }
    pushHist();
    drawing = true;
    lastPt = pt;
    strokeTo(pt);
    cv.setPointerCapture(e.pointerId);
  });

  cv.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    const pt = getPt(e);
    strokeTo(pt);
    lastPt = pt;
  });

  const endDraw = () => { drawing = false; lastPt = null; };
  cv.addEventListener('pointerup', endDraw);
  cv.addEventListener('pointercancel', endDraw);

  container.querySelectorAll('[data-tool]').forEach((b) => {
    b.addEventListener('click', () => {
      tool = b.dataset.tool;
      stamp = '';
      container.querySelectorAll('[data-tool], [data-stamp]').forEach((el) => el.classList.remove('is-on'));
      b.classList.add('is-on');
    });
  });

  container.querySelectorAll('[data-stamp]').forEach((b) => {
    b.addEventListener('click', () => {
      stamp = b.dataset.stamp;
      container.querySelectorAll('[data-tool], [data-stamp]').forEach((el) => el.classList.remove('is-on'));
      b.classList.add('is-on');
    });
  });

  container.querySelectorAll('[data-col]').forEach((b) => {
    b.addEventListener('click', () => {
      color = b.dataset.col;
      container.querySelectorAll('[data-col]').forEach((el) => el.classList.remove('is-on'));
      b.classList.add('is-on');
    });
  });

  container.querySelector('[data-undo]').addEventListener('click', () => {
    if (history.length > 1) {
      const prev = history.pop();
      ctx.putImageData(prev, 0, 0);
    }
  });

  container.querySelector('[data-clear]').addEventListener('click', () => {
    pushHist();
    fillWhite();
  });

  container.querySelector('[data-frame]').addEventListener('click', () => {
    pushHist();
    frameStyle = (frameStyle + 1) % 3;
    const cols = ['#d4a63f', '#2563eb', '#e11d48'];
    ctx.save();
    ctx.strokeStyle = cols[frameStyle];
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, cv.width - 14, cv.height - 14);
    ctx.restore();
  });

  let disposed = false;
  let dirty = false;
  const markDirty = () => { dirty = true; };
  cv.addEventListener('pointerdown', markDirty);
  container.querySelector('[data-studio-close]').addEventListener('click', () => onClose());

  const pubBtn = container.querySelector('[data-publish]');
  if (quest) pubBtn.textContent='Pabeigt (+2 gājieni)';
  pubBtn.addEventListener('click', () => {
    if (quest) {
      const px=ctx.getImageData(0,0,cv.width,cv.height).data;
      let strokes=0;
      const colours = new Set();
      for(let y=16;y<cv.height-16;y+=2) for(let x=16;x<cv.width-16;x+=2) {
        const k=(y*cv.width+x)*4;
        const r=px[k],g=px[k+1],b=px[k+2];
        if(Math.min(r,g,b)>240) continue;
        strokes++;
        colours.add(r*65536+g*256+b);
      }
      if (strokes<60 || colours.size<2 || inks.size<2) {
        pubBtn.textContent='Izmanto 2 krāsas';
        onToast('Pievieno vēl līnijas un krāsas!');
        return;
      }
      dirty=false;
      onSave(null,quest,info);
      return;
    }
    pubBtn.disabled = true;
    pubBtn.textContent = 'Saglabā...';
    const title = nameInput.value.trim();
    cv.toBlob((blob) => {
      if (disposed || !blob) {
        pubBtn.disabled = false;
        pubBtn.textContent = 'Izstādīt muzejā';
        return;
      }
      Promise.resolve(onSave ? onSave(blob, title, info || {}) : null).then(() => {
        dirty = false;
        if (!disposed) onClose(true);
      }, () => {
        pubBtn.disabled = false;
        pubBtn.textContent = 'Izstādīt muzejā';
        if (onToast) onToast('Neizdevās augšupielādēt zīmējumu');
      });
    }, 'image/png');
  });

  const cleanup = () => {
    disposed = true;
    history.length = 0;
    cv.width = 0; cv.height = 0;
  };
  cleanup.isDirty = () => dirty;
  return cleanup;
}
