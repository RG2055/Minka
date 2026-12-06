/* Precomputed fatigue: the page's own model (kalendars/js/fatigue.js, unchanged) run here on the store the page
   builds (kalendars/js/store-build.js), with Europe/Riga as local time (./riga-date.js). The result is every
   person's model score hour by hour over the roster's months; the page uses it while its own inputs give the
   same `rev` and the same 08:00 day, and runs the model itself otherwise. See /api/fatigue in ./index.js. */
import { pageWindow, pageStorage } from "./fatigue-env.js";
import "../../../kalendars/js/store-build.js";
import "../../../kalendars/js/night-plan-history.js";
import "../../../kalendars/js/sleep-model.js";
import "../../../kalendars/js/fatigue.js";
import { withRigaClock } from "./riga-date.js";

const SB = globalThis.MinkaStoreBuild;
const PLAN_DAYS = 42;   // night plans are kept 42 days after their night (index.js /api/ns-order ttl)

// The roster day (date of the latest 08:00 in Riga), "YYYY-MM-DD".
export function rigaDay(now) { return withRigaClock(now, () => pageWindow.__fatigue.preDay()); }

function horizon(day) { const [y, m, d] = day.split("-").map(Number); return +new Date(y, m - 1, d - PLAN_DAYS); }
function storeDates(stores) {
  const out = new Set();
  for (const store of stores) for (const days of Object.values(store)) for (const d of Array.isArray(days) ? days : []) if (d && d.date) out.add(d.date);
  return [...out];
}

// The nights whose plans the model may read: roster dates the server still keeps plans for.
export function planDates({ schedule, deptDays, now }) {
  return withRigaClock(now, () => {
    const { store, storeRad } = SB.buildStores(schedule, deptDays);
    const h = horizon(pageWindow.__fatigue.preDay());
    return storeDates([store, storeRad]).filter((ds) => { const [d, m, y] = ds.split(".").map(Number); return +new Date(y, m - 1, d) >= h; });
  });
}

// schedule: the /api/schedule body; deptDays: /api/dept-doctors days; plans: { "DD.MM.YYYY": ns:: plan };
// habit: computeNightStats().parts; now: ms. Synchronous and pure (same inputs, same JSON).
export function precomputeFatigue({ schedule, deptDays, plans, habit, now }) {
  return withRigaClock(now, () => {
    const { store, storeRad } = SB.buildStores(schedule, deptDays);
    pageWindow.__grafiksStore = store;
    pageWindow.__grafiksStoreRad = storeRad;
    pageStorage.clear();
    pageStorage.set("minkaNightSplitByDateV1", JSON.stringify(plans || {}));
    pageStorage.set("minkaNightStatsV1", JSON.stringify({ at: now, data: { parts: habit || {} } }));
    const F = pageWindow.__fatigue;
    F.clearCache();
    const months = [...Object.keys(store), ...Object.keys(storeRad)].map(SB.parseMonthYearKey).filter(Boolean).map((p) => p.year * 12 + p.month - 1);
    const day = F.preDay();
    const out = { v: 1, rev: F.inputsDigest(day), day, at: now, w0: 0, w1: 0, h: horizon(day), habit: habit || {}, plans: plans || {}, workers: {} };
    if (!months.length) return out;
    const first = Math.min(...months), last = Math.max(...months) + 1;
    out.w0 = +new Date(Math.floor(first / 12), first % 12, 1);
    out.w1 = +new Date(Math.floor(last / 12), last % 12, 1);
    const names = new Set();
    for (const s of [store, storeRad]) for (const days of Object.values(s)) for (const d of Array.isArray(days) ? days : []) for (const w of (d && Array.isArray(d.workers) ? d.workers : [])) if (w && w.name) names.add(w.name);
    for (const name of names) { const s = F.modelSamples(name, out.w0, out.w1); if (s) out.workers[name] = s; }
    return out;
  });
}
