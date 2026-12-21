/* ================================================================
   CALENDAR EXTRAS v4 JS  – clean rewrite
   1. (moved to calendar.js updateTimers)
   2. Full-list modal fix (never auto-close on open)
   3. Cards auto-resize to fill available space
   ================================================================ */
(function CalendarExtrasV4() {
  'use strict';

  /* ── 1. Timer warning colours and shift end are owned by calendar.js
     updateTimers(): it already sets warning-low/-critical every second and turns
     an ended block into "Maiņa beigusies". A second 1 s text-parsing pass here
     duplicated the colours and could delete the whole block instead. ── */

  /* ── 2. FULL-LIST MODAL: guaranteed open on click ── */
  function fixFullListModal() {
    const btn   = document.querySelector('.full-list-btn');
    const modal = document.getElementById('full-list-modal');
    // The current header intentionally has no full-list button. Do not poll
    // forever for an optional control that may not exist in this layout.
    if (!btn || !modal) return;
    if (btn.__v4fixed) return;
    btn.__v4fixed = true;

    // Remove the inline onclick so we own the click
    btn.onclick = null; // clear inline handler
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      if (modal.classList.contains('open')) {
        if (typeof closeFullListModal === 'function') closeFullListModal();
      } else {
        if (typeof openFullListModal === 'function') openFullListModal(e);
      }
    });

    // Escape closes it
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal.classList.contains('open'))
        if (typeof closeFullListModal === 'function') closeFullListModal();
    });
  }

  /* ── 3. CARDS AUTO-RESIZE (square, fill grid neatly) ── */
  function autoSizeCards(widthHint) {
    const container = document.getElementById('grafiks-list');
    if (!container || !container.classList.contains('grid-view')) return;

    const grids = Array.from(container.querySelectorAll('.cards-subgrid'));
    if (!grids.length) return;
    const hintedWidth = Math.max(0, Number(widthHint) || 0);
    const sharedWidth = hintedWidth || Math.max(0, container.clientWidth || 0);

    const plans = grids.map(grid => {
      const cards = Array.from(grid.querySelectorAll('.card'));
      if (!cards.length) return null;

      const count = cards.length;
      // The feedback module spans two tracks, so it consumes one more grid
      // slot than its DOM node count suggests. Counting only elements made a
      // wide roster choose four columns for three workers + feedback; the
      // feedback then wrapped to a second row and left a large empty band.
      const occupiedSlots = count + (grid.querySelector('.rg-feedback-card') ? 1 : 0);
      const containerW = sharedWidth;
      // During a day switch the old roster supplied a stable width, so avoid a
      // second geometry read from the freshly mutated DOM. Resize/legacy paths
      // still retain the height-aware fallback.
      const containerH = hintedWidth ? 0 : Math.max(0, grid.clientHeight || container.clientHeight || 0);
      const gap = 9;
      if (!containerW) return null;

      let cols = Math.max(1, Math.min(occupiedSlots, Math.floor((containerW + gap) / 145)));
      if (containerH > 0 && occupiedSlots > cols) {
        const maxRows = Math.max(1, Math.floor(containerH / 136));
        cols = Math.max(cols, Math.ceil(occupiedSlots / maxRows));
      }

      const cardW = (containerW - gap * Math.max(0, cols - 1)) / cols;
      const cardH = Math.max(136, Math.min(182, Math.round(cardW * 0.82)));
      const shiftFontSize = Math.max(24, Math.min(56, Math.round(cardH * 0.34)));
      return { grid, cards, cols, cardH, shiftFontSize, occupiedSlots };
    }).filter(Boolean);

    // Large monitors pin 7 columns (index.html mk-large-monitor-layout-v1). A busy day
    // (6+ workers + the two-track mood card) then dropped the mood card a row and left a
    // blank band beside it: give every section the columns that section needs instead, so
    // the mood card stays beside the workers and both sections keep one card size.
    const moodPlan = plans.find(p => p.grid.querySelector('.rg-feedback-card'));
    const wide = moodPlan && moodPlan.occupiedSlots > 7 && window.matchMedia('(min-width: 1800px) and (min-height: 880px)').matches
      ? Math.min(moodPlan.occupiedSlots, Math.floor((sharedWidth + 9) / 145)) : 0;

    plans.forEach(({ grid, cards, cols, cardH, shiftFontSize, occupiedSlots }) => {
      if (wide > 7) {
        cardH = Math.max(136, Math.min(182, Math.round((sharedWidth - 9 * (wide - 1)) / wide * 0.82)));
        shiftFontSize = Math.max(24, Math.min(56, Math.round(cardH * 0.34)));
      }
      const signature = [cols, cardH, shiftFontSize, occupiedSlots, wide].join('|');
      if (grid.dataset.mkSizeSignature !== signature) {
        grid.dataset.mkSizeSignature = signature;
        grid.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
        if (wide > 7) grid.style.setProperty('grid-template-columns', `repeat(${wide}, minmax(0, 1fr))`, 'important');
      }
      // RG Engine keeps the cards that stay: only the new ones (or all, when the size changed) are written
      const minH = cardH + 'px', fontPx = shiftFontSize + 'px';
      cards.forEach(card => {
        if (card.style.minHeight === minH && card.style.aspectRatio) return;
        card.style.aspectRatio = '1 / 0.82';
        card.style.minHeight = minH;
        const shiftEl = card.querySelector('.card-shift');
        if (shiftEl && shiftEl.style.fontSize !== fontPx) shiftEl.style.fontSize = fontPx;
      });
    });
  }

  // Day navigation rebuilds the whole roster synchronously. Expose the same
  // sizing pass so calendar.js can finish the new grid before the browser gets
  // a chance to paint its temporary default-column layout.
  window.__minkaAutoSizeCardsNow = autoSizeCards;

  // Observe grafiks-list for changes and run auto-size
  function startCardObserver() {
    const container = document.getElementById('grafiks-list');
    if (!container) { setTimeout(startCardObserver, 400); return; }

    // No width hint here: a hint turns off the height-aware column count, and contentRect leaves out the padding clientWidth has.
    const ro = new ResizeObserver(() => autoSizeCards());
    ro.observe(container);

    // RG Engine says when it wrote the card list (rg:patched).
    container.addEventListener('rg:patched', () => {
      // The normal day-switch path now sizes every new grid synchronously.
      // Only queue another layout pass for legacy/initial renders whose grids
      // do not yet carry the sizing signature.
      const needsSizing = Array.from(container.querySelectorAll('.cards-subgrid'))
        .some(grid => !grid.dataset.mkSizeSignature);
      // rAF supplies a timestamp, not the optional container-width hint.
      if (needsSizing) {
        if (window.MkFrame && window.MkFrame.measure) window.MkFrame.measure(() => autoSizeCards());
        else requestAnimationFrame(() => autoSizeCards());
      }
      requestAnimationFrame(applyStaffAccents);
    });

    if (window.MkFrame && window.MkFrame.measure) window.MkFrame.measure(() => autoSizeCards());
    else autoSizeCards();
  }



  /* ── 4. ACTIVE / UP NEXT DUTY (the staff colour itself comes from the theme vars in CSS) ── */
  function applyStaffAccents() {
    const activeNames = new Set();

    document.querySelectorAll('.duty-block').forEach((block) => {
      const name = block.getAttribute('data-worker') || '';
      const timer = block.querySelector('.duty-timer');
      const done  = block.classList.contains('duty-done');
      const active = !!(timer && !done);
      // Each class only when it really changes. This runs every 10 s; it used to take both classes off every
      // card and put them back, and each such change restyled both side columns (the cards carry :has() rules).
      if (block.classList.contains('is-active-duty') !== active) block.classList.toggle('is-active-duty', active);
      if (active) activeNames.add(name);
    });

    // mark first non-done card in each duty column as UP NEXT only if there is no active timer
    const upNext = new Set();
    ['radiographers-duty','radiologists-duty'].forEach((id) => {
      const wrap = document.getElementById(id);
      if (!wrap) return;
      const hasActive = !!wrap.querySelector('.duty-block.is-active-duty');
      if (hasActive) return;
      const firstReady = Array.from(wrap.querySelectorAll('.duty-block:not(.duty-done)'))[0];
      if (firstReady) upNext.add(firstReady);
    });
    document.querySelectorAll('.duty-block').forEach((block) => {
      const next = upNext.has(block);
      if (block.classList.contains('is-up-next-duty') !== next) block.classList.toggle('is-up-next-duty', next);
    });

    document.querySelectorAll('.card').forEach((card) => {
      const name = card.getAttribute('data-worker') || '';
      if (card.classList.contains('is-active-duty') !== activeNames.has(name)) card.classList.toggle('is-active-duty', activeNames.has(name));
    });
  }

  // Init
  function startExtras() {
    fixFullListModal();
    startCardObserver();
    setTimeout(applyStaffAccents, 50);
    window.addEventListener('minka:duty-summary', applyStaffAccents);
    if (window.visibleEvery) window.visibleEvery(applyStaffAccents, 60000);
    else setInterval(() => { if (!document.hidden) applyStaffAccents(); }, 60000);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startExtras);
  } else {
    startExtras();
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) applyStaffAccents();
  }, { passive: true });
})();
