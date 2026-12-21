(function(){
  if (document.documentElement.classList.contains('mk-mobile-shell')) return;

  var mounted = false;
  var dutyObserver = null;
  var headerResizeObserver = null, bootFrame = 0;

  function ensureWingLayer(wrap) {
    var layer = document.getElementById('mkDutyWingLayer');
    if (layer) return layer;
    layer = document.createElement('div');
    layer.id = 'mkDutyWingLayer';
    layer.setAttribute('aria-label', 'Dežūru kopsavilkums');
    layer.innerHTML =
      '<section class="mk-duty-wing mk-duty-wing-rg" aria-label="' + (window.__mkLeftRole || { many: 'Radiogrāferi' }).many + '"><div id="mkDutyWingRg" class="mk-duty-wing-slot"></div></section>' +
      '<section class="mk-duty-wing mk-duty-wing-rd" aria-label="Radiologi"><div id="mkDutyWingRd" class="mk-duty-wing-slot"></div></section>';
    wrap.insertBefore(layer, wrap.firstChild);
    return layer;
  }

  function moveHeaderControls(wrap) {
    if (!wrap) return;
    var dateControls = wrap.querySelector('.scroll-row .mk-date-controls');
    var search = document.getElementById('mkSearchLaunch');
    var menu = document.getElementById('minkaBarMenu');
    if (!dateControls || !search || !menu) return;
    var actions = document.getElementById('mkRailActions');
    if (!actions) {
      actions = document.createElement('span');
      actions.id = 'mkRailActions';
      actions.setAttribute('aria-label', 'Meklēšana un kontaktu saraksts');
      dateControls.insertBefore(actions, dateControls.firstChild);
    }
    if (search.parentElement !== actions) actions.appendChild(search);
    if (menu.parentElement !== actions) actions.appendChild(menu);

    var lanes = document.getElementById('lanes-mini-toggle');
    var night = document.getElementById('ns-bar-toggle');
    var modes = document.getElementById('mkRailModes');
    if (!modes) {
      modes = document.createElement('span');
      modes.id = 'mkRailModes';
      modes.setAttribute('aria-label', 'Maiņu skata režīmi');
      dateControls.insertBefore(modes, actions);
    }
    if (lanes && lanes.parentElement !== modes) modes.appendChild(lanes);
    if (night && night.parentElement !== modes) modes.appendChild(night);
  }

  function moveNamedayToDateLane(wrap) {
    if (!wrap) return;
    var people = wrap.querySelector('#mkPeopleEvents');
    var nameday = document.getElementById('mkNamedayBar');
    if (!people || !nameday) return;
    if (nameday.parentElement !== people) people.appendChild(nameday);
    var dayChip = document.getElementById('mkDayChip');
    if (dayChip && dayChip.parentElement !== people) people.appendChild(dayChip);
    var staleDock = document.getElementById('mkHeaderNamedayDock');
    if (staleDock) staleDock.remove();
  }

  function moveDutyNodes() {
    var rgSlot = document.getElementById('mkDutyWingRg');
    var rdSlot = document.getElementById('mkDutyWingRd');
    if (!rgSlot || !rdSlot) return;
    var rgTag = document.querySelector('.status-tag.radiographers');
    var rdTag = document.querySelector('.status-tag.radiologists');
    var rgStrip = document.getElementById('radiographers-shift-count-strip');
    var rdStrip = document.getElementById('radiologists-shift-count-strip');
    if (rgTag && rgTag.parentElement !== rgSlot) rgSlot.appendChild(rgTag);
    if (rgStrip && rgStrip.parentElement !== rgSlot) rgSlot.appendChild(rgStrip);
    if (rdTag && rdTag.parentElement !== rdSlot) rdSlot.appendChild(rdTag);
    if (rdStrip && rdStrip.parentElement !== rdSlot) rdSlot.appendChild(rdStrip);
    [rgSlot, rdSlot].forEach(function(slot) {
      var wing = slot.closest('.mk-duty-wing');
      var rows = slot.querySelectorAll('.mk-duty-strip .mk-duty-avatar-group').length;
      if (!wing) return;
      wing.classList.toggle('mk-duty-few', rows <= 2);
      wing.classList.toggle('mk-duty-many', rows >= 4);
      wing.setAttribute('data-duty-rows', String(rows));
    });
  }

  /* Geometry comes only from ResizeObserver entries (border boxes, reported after
     layout): this module never reads layout itself. The header used to read the
     panels, the duty slots, the day row and its own height between its writes:
     four forced layouts on every resize, roster change and day switch. */
  var box = new WeakMap();
  function size(el) { return el && box.get(el) || null; }
  function syncGeometry() {
    var app = document.getElementById('grafiks-app');
    var wrap = document.getElementById('minkaBarWrap');
    var left = app && app.querySelector(':scope > .left-panel');
    var right = app && app.querySelector(':scope > .right-panel');
    var a = size(app), l = size(left), r = size(right);
    if (!a || !wrap || !l || !r) return;
    var appWidth = a[0];
    var compact = appWidth <= 1180;
    var desktopWing = Math.min(appWidth >= 1700 ? 380 : 300, appWidth * .20);
    setVar(app, '--mk-wing-left', Math.round(compact ? Math.max(l[0], 250) : Math.max(l[0], desktopWing)) + 'px');
    setVar(app, '--mk-wing-right', Math.round(compact ? Math.max(r[0], 250) : Math.max(r[0], desktopWing)) + 'px');
    // Wrapped names grow the scenic top row instead of clipping (tiles: 107, else 87; css/page/mk-header-x.css).
    var rootEl = document.documentElement;
    var dutyHeight = rootEl.dataset.headerLayout === 'tiles' && rootEl.classList.contains('mk-hx') && !rootEl.classList.contains('mk-mobile-shell') ? 107 : 87;
    wrap.querySelectorAll('.mk-duty-wing-slot').forEach(function(slot) {
      var s = size(slot);
      if (s) dutyHeight = Math.max(dutyHeight, Math.ceil(s[1]) + 8);
    });
    setVar(wrap, '--mk-duty-summary-height', dutyHeight + 'px');
    var w = size(wrap);
    if (w && w[1] > 0) setVar(app, '--mk-header-h', Math.ceil(w[1]) + 'px');
  }
  function setVar(el, name, value) {
    if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value);
  }
  var revealPending = false;
  function revealActiveDay() {
    if (revealPending) return;
    revealPending = true;
    // The main calendar already handles the selected pill in its fit pass.
    // Avoid a forced layout during mount and preserve standalone fallback.
    var reveal = function () {
      revealPending = false;
      var wrap = document.getElementById('minkaBarWrap');
      var active = wrap && wrap.querySelector('.scroll-row .scroller .pill.active');
      if (!active) return;
      var row = active.parentElement.getBoundingClientRect();
      var rect = active.getBoundingClientRect();
      if (rect.left < row.left || rect.right > row.right)
        active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };
    if (window.MkFrame) MkFrame.fit(reveal, 0);
    else requestAnimationFrame(reveal);
  }

  function mount() {
    if (mounted) return;
    var app = document.getElementById('grafiks-app');
    var wrap = document.getElementById('minkaBarWrap');
    var scrollRow = document.querySelector('.main-panel > .scroll-row');
    if (!app || !wrap || !scrollRow) return;
    mounted = true;
    app.appendChild(wrap);
    ensureWingLayer(wrap);
    wrap.appendChild(scrollRow);
    moveHeaderControls(wrap);
    moveNamedayToDateLane(wrap);
    moveDutyNodes();

    dutyObserver = new MutationObserver(moveDutyNodes);   // the slots' ResizeObserver redoes the geometry
    ['radiographers-duty', 'radiologists-duty'].forEach(function(id){
      var node = document.getElementById(id);
      if (node && node.parentElement) dutyObserver.observe(node.parentElement, { childList: true, subtree: false });
    });

    headerResizeObserver = new ResizeObserver(function (entries) {
      entries.forEach(function (e) {
        var b = e.borderBoxSize && e.borderBoxSize[0];
        box.set(e.target, b ? [b.inlineSize, b.blockSize] : [e.contentRect.width, e.contentRect.height]);
      });
      // Behind the launch screen: with the next frame's restyle, not a second whole layout in this one.
      if (document.host && document.documentElement.classList.contains('mk-schedule-booting')) {
        if (!bootFrame) bootFrame = requestAnimationFrame(function () { bootFrame = 0; syncGeometry(); });
      } else syncGeometry();
    });
    [wrap, app, app.querySelector(':scope > .left-panel'), app.querySelector(':scope > .right-panel')]
      .concat([].slice.call(wrap.querySelectorAll('.mk-duty-wing-slot')))
      .forEach(function (el) { if (el) headerResizeObserver.observe(el); });
    // g_selectDay already reveals the chosen pill through MkFrame after layout.
    // Only the initial mount and a rebuilt month need their own reveal here.
    document.addEventListener('minka:monthReady', function(){
      moveDutyNodes();
      revealActiveDay();
    });
    revealActiveDay();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
  window.addEventListener('load', function(){
    var wrap = document.getElementById('minkaBarWrap');
    mount();
    moveHeaderControls(wrap);
    moveNamedayToDateLane(wrap);
    moveDutyNodes();
  }, { once: true });
})();
