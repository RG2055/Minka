// Scores are written over HTTP. WebSocket messages only ask visible boards to read again.
(function () {
  'use strict';
  const prefix = 'minkaScorePendingV1:', dayMs = 86400000;
  const memory = new Map();
  let active, retry, delay = 3000;
  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch (_) { return null; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (_) { return false; }
  }
  function notify(message) {
    let notice = document.getElementById('rg-score-status');
    if (!notice) {
      notice = document.createElement('div');
      notice.id = 'rg-score-status';
      notice.setAttribute('role','status');
      document.body.appendChild(notice);
    }
    notice.textContent = message;
    clearTimeout(notice.hide);
    notice.hide = setTimeout(() => notice.remove(), 5500);
  }
  // One key per pending version. An acknowledgement can never erase a newer score,
  // even when a second tab writes it during the request.
  function pending() {
    const items = new Map(memory);
    try {
      for (const key of Object.keys(localStorage)) {
        if (!key.startsWith(prefix)) continue;
        const item = read(key);
        if (item && ['daily','bubble','pool'].includes(item.kind) && item.body?.name) items.set(key, item);
      }
    } catch (_) {}
    return items;
  }
  function forget(key) {
    try { localStorage.removeItem(key); } catch (_) {}
    memory.delete(key);
  }
  function enqueue(kind, body) {
    const older = [];
    // each game of pool is its own, counted once by its id: nothing to merge
    if (kind !== 'pool') for (const [key,item] of pending()) {
      if (item.kind !== kind || item.body.name !== body.name || item.body.day !== body.day) continue;
      for (const field of kind === 'daily' ? ['score'] : ['points','level','stars','proBest']) {
        body[field] = Math.max(body[field] || 0, item.body[field] || 0);
      }
      older.push(key);
    }
    const key = prefix + Date.now() + '-' + Math.random().toString(36).slice(2);
    const item = {kind, body};
    if (save(key, item)) older.forEach(forget);
    else {
      memory.set(key,item);
      notify('Ierīcē nepietiek vietas. Atstāj lapu atvērtu, kamēr nosūtām rezultātu.');
    }
    return flush();
  }
  function schedule(wait = delay) {
    clearTimeout(retry);
    retry = setTimeout(flush, wait);
    delay = Math.min(delay * 2, 120000);
  }
  async function drain() {
    const deferred = new Set();
    for (;;) {
      const items = pending();
      const first = Array.from(items).find(([key]) => !deferred.has(key));
      if (!first) {
        if (items.size) { schedule(120000); return false; }
        delay = 3000;
        return true;
      }
      const [key, item] = first;
      const {kind,body} = item;
      const api = window.MinkaApi;
      if (!navigator.onLine || !api?.getToken()) { schedule(); return false; }
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      try {
        const response = await api.apiFetch(kind === 'daily' ? '/api/candy' : '/api/' + kind + '/players', {
          method:'POST', headers:{'content-type':'application/json'},
          signal:controller.signal, body:JSON.stringify(body)
        });
        if (response.status === 400 || response.status === 422) {
          const error = await response.json();
          // A client may update before the Worker. Keep valid daily totals refused
          // by the old 500k limit without blocking another game or player.
          if (kind === 'daily' && error.error === 'bad score' && Number.isSafeInteger(body.score)
              && body.score > 500000 && body.score <= 2147483647) {
            deferred.add(key);
            if (!item.warned) {
              notify('Serveris vēl nepieņem šo summu. Mēģināsim vēlreiz.');
              item.warned = true;
              if (!memory.has(key) && read(key)) save(key,item);
            }
            continue;
          }
          notify(error.error === 'day not open' ? 'Dienas tops jau slēgts. Rezultāts paliek ierīcē.' :
            'Serveris nepieņēma rezultātu. Tas paliek šajā ierīcē.');
          forget(key);
          continue;
        }
        // A game the server does not know yet waits without holding up the others.
        if (response.status === 404) { deferred.add(key); continue; }
        if (!response.ok || !(await response.json()).ok) throw Error('retry');
        forget(key);
        delay = 3000;
        window.dispatchEvent(new CustomEvent('minkaScoreSaved', {detail:kind}));
      } catch (_) {
        schedule();
        return false;
      } finally { clearTimeout(timeout); }
    }
  }
  function flush() {
    if (active) return active;
    clearTimeout(retry);
    active = drain().finally(() => { active = null; });
    return active;
  }

  // Positions reflect this device's last successful view of the same competition.
  // Refreshes with identical places must not reset or extend an arrow.
  function movements(board, period, names, now = Date.now()) {
    const key = 'minkaPlacesV1:' + board;
    const saved = read(key);
    const previous = new Map(saved?.period === period && Array.isArray(saved.rows) ? saved.rows : []);
    const seen = new Set(), duplicate = new Set(), rows = [];
    names.forEach(name => { if (seen.has(name)) duplicate.add(name); seen.add(name); });
    const moves = names.map((name,index) => {
      if (duplicate.has(name)) return null;
      const rank = index + 1, old = previous.get(name);
      const delta = old ? old.rank - rank : 0;
      const move = delta ? {delta, until:now + dayMs} : old?.move?.until > now ? old.move : null;
      rows.push([name,{rank,move}]);
      return move;
    });
    const next = {period,rows};
    if (JSON.stringify(saved) !== JSON.stringify(next)) save(key,next);
    return moves;
  }
  // A single timer across boards, with no references to detached dialogs.
  let expiry;
  function expire() {
    clearTimeout(expiry);
    const now = Date.now();
    let next = Infinity;
    for (const badge of document.querySelectorAll('.rg-place[data-until]')) {
      const until = Number(badge.dataset.until);
      if (until <= now) badge.remove();
      else next = Math.min(next,until);
    }
    if (next < Infinity) expiry = setTimeout(expire,next-now);
  }
  function mark(ol, board, list, period = '') {
    if (!ol?.isConnected || !list) return;
    const lines = ol.querySelectorAll('li:not(.cn-bhead)');
    const moves = movements(board, period, list.map(row => row.name));
    moves.forEach((move,i) => {
      const name = lines[i]?.querySelector(':scope > span');
      if (!move || !name) return;
      const badge = document.createElement('small');
      const up = move.delta > 0;
      badge.className = 'rg-place ' + (up ? 'rg-up' : 'rg-down');
      badge.title = 'No ' + (i+1+move.delta) + '. uz ' + (i+1) + '. vietu. Pēdējā izmaiņa šajā ierīcē 24 stundu laikā.';
      badge.dataset.until = String(move.until);
      badge.setAttribute('aria-label',badge.title);
      badge.textContent = (up ? '↑' : '↓') + Math.abs(move.delta);
      name.prepend(badge);
    });
    expire();
  }
  window.MinkaRecords = {enqueue,flush,mark,movements};
  window.addEventListener('online',flush);
  window.addEventListener('pageshow',flush);
  document.addEventListener('visibilitychange',() => { if (!document.hidden) flush(); });
  if (pending().size) flush();
})();
