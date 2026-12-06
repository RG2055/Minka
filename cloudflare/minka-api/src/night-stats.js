// Night history from night_stats_log: per date the newest non-empty order and
// bed layout. parts[name][i] counts the i-th place in the order, beds[name][bed]
// nights in each bed. Times: each night's span (sh = start hour, ei = end preset
// or minutes, as nightsplit.js) split equally in the order's sequence, as calc()
// does there; wins[name][i] is a person's usual (median) "HH:MM–HH:MM" in the i-th
// part, partWins[i] the same over everyone, starts and ends count the night's
// span, splits[name][start] the span's start on their nights.
const END_MIN = [440, 450, 480];
const BED_KEYS = ["main_left_top", "main_left_bottom", "main_right_top", "nmp_center"];   // nightsplit.js ROOM_BED_KEYS   // nightsplit.js END: 07:20, 07:30, 08:00
const hhmm = (m) => { m = ((m % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0"); };
const bump = (o, k) => { o[k] = (o[k] || 0) + 1; };
const night = (m) => (m < 720 ? m + 1440 : m);   // minutes on one axis across midnight, for the median
const median = (a) => { a.sort((x, y) => x - y); return a[a.length >> 1]; };

export function computeNightStats(rows) {
  const lastOrder = {}, lastBeds = {};
  for (const row of rows) {
    const date = row.date, t = Number(row.saved_at) || 0;
    if (!date) continue;
    if (row.order_json && row.order_json !== "[]" && t >= (lastOrder[date] ? lastOrder[date].t : 0)) lastOrder[date] = { t, json: row.order_json, sh: Number(row.sh), ei: Number(row.ei) };
    if (row.beds_json && row.beds_json !== "{}" && t >= (lastBeds[date] ? lastBeds[date].t : 0)) lastBeds[date] = { t, json: row.beds_json };
  }
  const parts = {}, beds = {}, known = {}, spans = {}, splits = {}, starts = {}, ends = {}, all = [[], [], [], []];
  const dates = new Set([...Object.keys(lastOrder), ...Object.keys(lastBeds)]);
  dates.forEach((d) => {
    const o = lastOrder[d];
    if (o) {
      let order = [];
      try { order = JSON.parse(o.json).filter(Boolean); } catch (_) {}
      order.forEach((n, i) => { (parts[n] = parts[n] || [0, 0, 0, 0])[i]++; });
      const sh = Number.isFinite(o.sh) ? o.sh : 0, ei = Number.isFinite(o.ei) ? o.ei : 0;
      const sm = Math.round(sh * 60);
      let em = END_MIN[ei] !== undefined ? END_MIN[ei] : (ei >= 360 && ei <= 540 ? ei : END_MIN[0]);
      if (sh >= 20) em += 1440;
      if (order.length && em > sm) {
        bump(starts, hhmm(sm)); bump(ends, hhmm(em));
        const base = Math.floor((em - sm) / order.length), rem = (em - sm) % order.length;
        let c = sm;
        order.forEach((n, i) => {
          const e = i === order.length - 1 ? em : c + base + (i < rem ? 1 : 0);
          const p = (spans[n] = spans[n] || [[], [], [], []])[i];
          if (p) { p.push([night(c % 1440), night(e % 1440)]); all[i].push(p[p.length - 1]); }
          bump(splits[n] = splits[n] || {}, hhmm(sm));
          c = e;
        });
      }
    }
    if (lastBeds[d] && !o) {   // beds without an order: counted as saved
      try { const b = JSON.parse(lastBeds[d].json); Object.keys(b).forEach((bed) => { const n = b[bed]; if (n) bump(beds[n] = beds[n] || {}, bed); }); } catch (_) {}
    }
  });
  // Beds follow the night's order, the newest truth about who was on: a saved layout keeps the people still in it;
  // a night nobody rearranged (or the one person a stale layout lacks) gets what the panel showed, each in the bed
  // they had most often (nightsplit.js statsBedOrder), from the arranged nights' counts. So beds count every night
  const saved = {};
  Object.keys(lastOrder).forEach((d) => {
    let b = {};
    try { b = lastBeds[d] ? JSON.parse(lastBeds[d].json) : {}; } catch (_) {}
    saved[d] = b;
    Object.keys(b).forEach((bed) => { const n = b[bed]; if (n) bump(known[n] = known[n] || {}, bed); });
  });
  Object.keys(lastOrder).forEach((d) => {
    let names = [];
    try { names = JSON.parse(lastOrder[d].json).filter(Boolean).slice(0, 4); } catch (_) {}
    const at = BED_KEYS.map((bed) => { const i = names.indexOf(saved[d][bed]); return i < 0 ? null : i; });
    const done = names.map((_, i) => at.includes(i));
    const cells = [];
    names.forEach((n, i) => BED_KEYS.forEach((bed, b) => cells.push({ i, b, c: (known[n] && known[n][bed]) || 0 })));
    cells.sort((x, y) => y.c - x.c);
    cells.forEach((x) => { if (x.c > 0 && !done[x.i] && at[x.b] === null) { at[x.b] = x.i; done[x.i] = true; } });
    const rest = names.map((_, i) => i).filter((i) => !done[i]);
    at.forEach((v, b) => { if (v === null && rest.length) at[b] = rest.shift(); });
    at.forEach((i, b) => { if (i !== null) bump(beds[names[i]] = beds[names[i]] || {}, BED_KEYS[b]); });
  });
  const win = (p) => (p.length ? hhmm(median(p.map((x) => x[0]))) + "–" + hhmm(median(p.map((x) => x[1]))) : "");
  const wins = {};
  Object.keys(spans).forEach((n) => { wins[n] = spans[n].map(win); });
  const partWins = all.map(win);
  // bedNights: the nights someone arranged the beds; the rest are counted as shown
  return { ok: true, nights: dates.size, bedNights: Object.keys(lastBeds).length, parts, beds, wins, partWins, splits, starts, ends };
}
