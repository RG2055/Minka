/* ================================================================
   NOGURUMA INDIKATORS — MIEGA SCENĀRIJS v13
   
   Pielāgots 12h/24h maiņu radiogrāferiem.
   
   Rāda:
   - Nedēļas slodze (stundas / norma)
   - Maiņu skaits pēdējās 7 dienās
   - Tagad dežūrā / Kopš pēdējās maiņas / Atpūta
   - Nākamā maiņa
   - Nākamā brīvdiena
   - Problēmas (ja ir: pārāk maz atpūtas utt.)
   
   FIKSĒTIE BUGI (v3):
   - "Kopš pēdējās maiņas" tagad pareizi aprēķina laiku no maiņas BEIGU laika
   - Cilvēkiem kas šobrīd strādā vairs nerāda "Maiņa beigusies pirms"
   - Alt intervāli no nākotnes maiņām vairs nekļūst par "pēdējo maiņu"
   - Konsekventi rezultāti visiem darbiniekiem ar vienādu maiņas beigu laiku
   ================================================================ */
(function FatigueIndicator() {
  'use strict';

  // Microsoft Fluent System Icons (MIT). License: assets/licenses/LICENSE-fluent-system-icons.txt
  const FLUENT_ICONS = {"clock": "<svg class=\"wm-fluent-icon\" aria-hidden=\"true\" focusable=\"false\" width=\"20\" height=\"20\" viewBox=\"0 0 20 20\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M10 2C14.4183 2 18 5.58172 18 10C18 14.4183 14.4183 18 10 18C5.58172 18 2 14.4183 2 10C2 5.58172 5.58172 2 10 2ZM10 3C6.13401 3 3 6.13401 3 10C3 13.866 6.13401 17 10 17C13.866 17 17 13.866 17 10C17 6.13401 13.866 3 10 3ZM9.5 5C9.74546 5 9.94961 5.17688 9.99194 5.41012L10 5.5V10H12.5C12.7761 10 13 10.2239 13 10.5C13 10.7455 12.8231 10.9496 12.5899 10.9919L12.5 11H9.5C9.25454 11 9.05039 10.8231 9.00806 10.5899L9 10.5V5.5C9 5.22386 9.22386 5 9.5 5Z\" fill=\"currentColor\"/></svg>", "calendar_ltr": "<svg class=\"wm-fluent-icon\" aria-hidden=\"true\" focusable=\"false\" width=\"20\" height=\"20\" viewBox=\"0 0 20 20\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M7 11C7.55228 11 8 10.5523 8 10C8 9.44771 7.55228 9 7 9C6.44772 9 6 9.44771 6 10C6 10.5523 6.44772 11 7 11ZM8 13C8 13.5523 7.55228 14 7 14C6.44772 14 6 13.5523 6 13C6 12.4477 6.44772 12 7 12C7.55228 12 8 12.4477 8 13ZM10 11C10.5523 11 11 10.5523 11 10C11 9.44771 10.5523 9 10 9C9.44771 9 9 9.44771 9 10C9 10.5523 9.44771 11 10 11ZM11 13C11 13.5523 10.5523 14 10 14C9.44771 14 9 13.5523 9 13C9 12.4477 9.44771 12 10 12C10.5523 12 11 12.4477 11 13ZM13 11C13.5523 11 14 10.5523 14 10C14 9.44771 13.5523 9 13 9C12.4477 9 12 9.44771 12 10C12 10.5523 12.4477 11 13 11ZM17 5.5C17 4.11929 15.8807 3 14.5 3H5.5C4.11929 3 3 4.11929 3 5.5V14.5C3 15.8807 4.11929 17 5.5 17H14.5C15.8807 17 17 15.8807 17 14.5V5.5ZM4 7H16V14.5C16 15.3284 15.3284 16 14.5 16H5.5C4.67157 16 4 15.3284 4 14.5V7ZM5.5 4H14.5C15.3284 4 16 4.67157 16 5.5V6H4V5.5C4 4.67157 4.67157 4 5.5 4Z\" fill=\"currentColor\"/></svg>", "weather_moon": "<svg class=\"wm-fluent-icon\" aria-hidden=\"true\" focusable=\"false\" width=\"20\" height=\"20\" viewBox=\"0 0 20 20\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M15.4932 13.4967C13.5653 16.8358 9.2957 17.9798 5.95663 16.052C5.20013 15.6152 4.54451 15.0515 4.01047 14.3887C6.8412 13.3015 8.56844 11.9681 9.60339 9.99249C10.651 7.99273 10.9395 5.83183 10.3628 3.08319C11.2605 3.20148 12.1328 3.49537 12.9378 3.96018C16.2769 5.88799 17.421 10.1576 15.4932 13.4967ZM5.45663 16.918C9.27399 19.122 14.1552 17.8141 16.3592 13.9967C18.5631 10.1793 17.2552 5.2981 13.4378 3.09415C12.3371 2.45863 11.1233 2.10173 9.88082 2.03507C9.4801 2.01357 9.17217 2.38477 9.26732 2.77462C9.95545 5.59395 9.70125 7.65076 8.71759 9.52844C7.78322 11.312 6.17301 12.559 3.16661 13.635C2.79667 13.7674 2.65251 14.2143 2.87537 14.538C3.54192 15.5059 4.41706 16.3178 5.45663 16.918Z\" fill=\"currentColor\"/></svg>", "weather_sunny": "<svg class=\"wm-fluent-icon\" aria-hidden=\"true\" focusable=\"false\" width=\"20\" height=\"20\" viewBox=\"0 0 20 20\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M10 2C10.2761 2 10.5 2.22386 10.5 2.5V3.5C10.5 3.77614 10.2761 4 10 4C9.72386 4 9.5 3.77614 9.5 3.5V2.5C9.5 2.22386 9.72386 2 10 2ZM10 14C12.2091 14 14 12.2091 14 10C14 7.79086 12.2091 6 10 6C7.79086 6 6 7.79086 6 10C6 12.2091 7.79086 14 10 14ZM10 13C8.34315 13 7 11.6569 7 10C7 8.34315 8.34315 7 10 7C11.6569 7 13 8.34315 13 10C13 11.6569 11.6569 13 10 13ZM17.5 10.5C17.7761 10.5 18 10.2761 18 10C18 9.72386 17.7761 9.5 17.5 9.5H16.5C16.2239 9.5 16 9.72386 16 10C16 10.2761 16.2239 10.5 16.5 10.5H17.5ZM10 16C10.2761 16 10.5 16.2239 10.5 16.5V17.5C10.5 17.7761 10.2761 18 10 18C9.72386 18 9.5 17.7761 9.5 17.5V16.5C9.5 16.2239 9.72386 16 10 16ZM3.5 10.5C3.77614 10.5 4 10.2761 4 10C4 9.72386 3.77614 9.5 3.5 9.5H2.46289C2.18675 9.5 1.96289 9.72386 1.96289 10C1.96289 10.2761 2.18675 10.5 2.46289 10.5H3.5ZM4.14645 4.14645C4.34171 3.95118 4.65829 3.95118 4.85355 4.14645L5.85355 5.14645C6.04882 5.34171 6.04882 5.65829 5.85355 5.85355C5.65829 6.04882 5.34171 6.04882 5.14645 5.85355L4.14645 4.85355C3.95118 4.65829 3.95118 4.34171 4.14645 4.14645ZM4.85355 15.8536C4.65829 16.0488 4.34171 16.0488 4.14645 15.8536C3.95118 15.6583 3.95118 15.3417 4.14645 15.1464L5.14645 14.1464C5.34171 13.9512 5.65829 13.9512 5.85355 14.1464C6.04882 14.3417 6.04882 14.6583 5.85355 14.8536L4.85355 15.8536ZM15.8536 4.14645C15.6583 3.95118 15.3417 3.95118 15.1464 4.14645L14.1464 5.14645C13.9512 5.34171 13.9512 5.65829 14.1464 5.85355C14.3417 6.04882 14.6583 6.04882 14.8536 5.85355L15.8536 4.85355C16.0488 4.65829 16.0488 4.34171 15.8536 4.14645ZM15.1464 15.8536C15.3417 16.0488 15.6583 16.0488 15.8536 15.8536C16.0488 15.6583 16.0488 15.3417 15.8536 15.1464L14.8536 14.1464C14.6583 13.9512 14.3417 13.9512 14.1464 14.1464C13.9512 14.3417 13.9512 14.6583 14.1464 14.8536L15.1464 15.8536Z\" fill=\"currentColor\"/></svg>", "warning": "<svg class=\"wm-fluent-icon\" aria-hidden=\"true\" focusable=\"false\" width=\"20\" height=\"20\" viewBox=\"0 0 20 20\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M7.37013 3.55566C8.50949 1.48158 11.4895 1.48168 12.629 3.55566L18.1251 13.5605C19.2227 15.5597 17.7759 18.0046 15.4952 18.0049H4.5039C2.22288 18.0048 0.776902 15.5598 1.87498 13.5605L7.37013 3.55566ZM11.753 4.03711C10.9934 2.65441 9.00677 2.65456 8.24709 4.03711L2.75096 14.042C2.01908 15.3748 2.98329 17.0048 4.5039 17.0049H15.4952C17.0156 17.0046 17.9798 15.3747 17.2481 14.042L11.753 4.03711ZM10 12.75C10.4142 12.7501 10.75 13.0858 10.75 13.5C10.75 13.9141 10.4141 14.2499 10 14.25C9.58587 14.25 9.2501 13.9141 9.25003 13.5C9.25003 13.0858 9.58582 12.75 10 12.75ZM10 6.5C10.2761 6.50007 10.5 6.7239 10.5 7V11C10.5 11.276 10.2761 11.4999 10 11.5C9.72394 11.5 9.50011 11.2761 9.50003 11V7C9.50003 6.72386 9.72389 6.5 10 6.5Z\" fill=\"currentColor\"/></svg>", "checkmark": "<svg class=\"wm-fluent-icon\" aria-hidden=\"true\" focusable=\"false\" width=\"20\" height=\"20\" viewBox=\"0 0 20 20\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M3.37371 10.1678C3.19025 9.96143 2.87421 9.94284 2.66782 10.1263C2.46143 10.3098 2.44284 10.6258 2.6263 10.8322L6.6263 15.3322C6.81743 15.5472 7.15013 15.557 7.35356 15.3536L17.8536 4.85355C18.0488 4.65829 18.0488 4.34171 17.8536 4.14645C17.6583 3.95118 17.3417 3.95118 17.1465 4.14645L7.02141 14.2715L3.37371 10.1678Z\" fill=\"currentColor\"/></svg>", "info": "<svg class=\"wm-fluent-icon\" aria-hidden=\"true\" focusable=\"false\" width=\"20\" height=\"20\" viewBox=\"0 0 20 20\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M10.4921 8.91012C10.4497 8.67687 10.2456 8.49999 10.0001 8.49999C9.72397 8.49999 9.50011 8.72385 9.50011 8.99999V13.5021L9.50817 13.592C9.55051 13.8253 9.75465 14.0021 10.0001 14.0021C10.2763 14.0021 10.5001 13.7783 10.5001 13.5021V8.99999L10.4921 8.91012ZM10.7988 6.74999C10.7988 6.33578 10.463 5.99999 10.0488 5.99999C9.63461 5.99999 9.29883 6.33578 9.29883 6.74999C9.29883 7.16421 9.63461 7.49999 10.0488 7.49999C10.463 7.49999 10.7988 7.16421 10.7988 6.74999ZM18 10C18 5.58172 14.4183 2 10 2C5.58172 2 2 5.58172 2 10C2 14.4183 5.58172 18 10 18C14.4183 18 18 14.4183 18 10ZM3 10C3 6.13401 6.13401 3 10 3C13.866 3 17 6.13401 17 10C17 13.866 13.866 17 10 17C6.13401 17 3 13.866 3 10Z\" fill=\"currentColor\"/></svg>", "data_line": "<svg class=\"wm-fluent-icon\" aria-hidden=\"true\" focusable=\"false\" width=\"20\" height=\"20\" viewBox=\"0 0 20 20\" fill=\"none\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M15.5 4C14.6716 4 14 4.67157 14 5.5C14 6.32843 14.6716 7 15.5 7C16.3284 7 17 6.32843 17 5.5C17 4.67157 16.3284 4 15.5 4ZM13 5.5C13 4.11929 14.1193 3 15.5 3C16.8807 3 18 4.11929 18 5.5C18 6.88071 16.8807 8 15.5 8C15.1663 8 14.8479 7.93463 14.5569 7.81601L13.2748 9.73925C13.7231 10.1911 14 10.8132 14 11.5C14 12.8807 12.8807 14 11.5 14C10.6487 14 9.8968 13.5745 9.44534 12.9246L6.94887 13.9945C6.98239 14.1578 7 14.3268 7 14.5C7 15.8807 5.88071 17 4.5 17C3.11929 17 2 15.8807 2 14.5C2 13.1193 3.11929 12 4.5 12C5.35132 12 6.10325 12.4255 6.55471 13.0755L9.05115 12.0056C9.01761 11.8423 9 11.6732 9 11.5C9 10.1193 10.1193 9 11.5 9C11.8337 9 12.1521 9.06537 12.4431 9.18399L13.7252 7.26075C13.2769 6.8089 13 6.18679 13 5.5ZM10 11.5C10 12.3284 10.6716 13 11.5 13C12.3284 13 13 12.3284 13 11.5C13 10.6716 12.3284 10 11.5 10C10.6716 10 10 10.6716 10 11.5ZM3 14.5C3 15.3284 3.67157 16 4.5 16C5.32843 16 6 15.3284 6 14.5C6 13.6716 5.32843 13 4.5 13C3.67157 13 3 13.6716 3 14.5Z\" fill=\"currentColor\"/></svg>"};
  const fluentIcon = name => FLUENT_ICONS[name] || FLUENT_ICONS.clock;

  const THRESHOLDS = {
    weeklyHoursWarn: 48,
    weeklyHoursCrit: 60,
    shiftsPerWeekWarn: 4,
    shiftsPerWeekCrit: 5,
    minRestHours: 11,
  };

  const FATIGUE_LEVELS = [
    { max: 20, key: 'low', label: 'Zems', level: 'ZEMS', className: 'fatigue-low', color: '#42d991' },
    { max: 45, key: 'mid', label: 'Vidējs', level: 'VIDĒJS', className: 'fatigue-moderate', color: '#e7d34b' },
    { max: 70, key: 'high', label: 'Augsts', level: 'AUGSTS', className: 'fatigue-high', color: '#ff9f43' },
    { max: 100, key: 'crit', label: 'Kritisks', level: 'KRITISKS', className: 'fatigue-critical', color: '#ff5c70' },
  ];
  const historyCache = new Map();
  let shiftsByName = null;
  const resultCache = new Map();
  const sampleCache = new Map();
  const planCache = new Map();
  const forecastCache = new Map();
  const scenarioCache = new Map();
  const sleepCache = new Map();
  const habitCache = new Map();
  const seriesCache = new Map();
  const shiftIvCache = new WeakMap();
  let habitRaw = null;
  let habitParts = null;
  let nightPlanRaw = null;
  let nightPlans = {};
  let cachedGrafiksStore = null;
  let cachedGrafiksStoreRad = null;

  function clearFatigueCache() {
    historyCache.clear();
    shiftsByName = null;
    resultCache.clear();
    sampleCache.clear();
    planCache.clear();
    forecastCache.clear();
    scenarioCache.clear();
    sleepCache.clear();
    habitCache.clear();
    seriesCache.clear();
    cachedGrafiksStore = window.__grafiksStore || null;
    cachedGrafiksStoreRad = window.__grafiksStoreRad || null;
    preOk = null;
  }

  // Who a night-plan change can move: the roster of every changed night plus
  // any name written in the plan itself. null = cannot tell, clear everything.
  function nightPlanNames(prev, next) {
    try {
      const names = new Set();
      const collect = v => {
        if (typeof v === 'string') { if (v.trim()) names.add(v.trim()); }
        else if (v && typeof v === 'object') Object.values(v).forEach(collect);
      };
      new Set(Object.keys(prev || {}).concat(Object.keys(next || {}))).forEach(date => {
        if (JSON.stringify(prev[date]) === JSON.stringify(next[date])) return;
        workersOn(normalizeDateStr(date)).forEach(w => { if (w && w.name) names.add(String(w.name).trim()); });
        collect(prev[date]); collect(next[date]);
      });
      return names;
    } catch (_) { return null; }
  }

  /* ── Precomputed model (minka-api /api/fatigue) ──
     The server runs this same file on the same roster, habits and night plans and sends every person's model score
     hour by hour over the months of the roster (cloudflare/minka-api/src/fatigue.js). It is used only while it fits:
     the same store, habits and 08:00 day (rev), and per person no night plan that differs from the server's; otherwise,
     offline or for what-if scenarios the model below runs here as before. Between two hours the score is interpolated
     (the live "now"); shift starts off the hour are sent exactly. The person's own correction (fa) is added here. */
  const PRE_KEY = 'minkaFatigueV1', PRE_PATH = '/api/fatigue';
  let preMem = '', preText = null, preRaw = null, pre = null, preOk = null, preOkDay = '', preStale = null, usePre = true;
  // preOld: the kept result is the previous roster day's (stands until the new one is in); preWait: until when a kept
  // result that no longer fits stands in while the new one is fetched (0 not yet, 1 over), so a start never runs the
  // whole model locally just because the answer is a moment away
  let preOld = false, preWait = 0, preWaitTimer = 0, preWaitStore = null;
  const preWorkers = new Map();
  function readPre(text) {
    let p = null;
    try { p = JSON.parse(text || 'null'); } catch (_) {}
    return p && p.v === 1 && typeof p.rev === 'string' && p.workers && typeof p.workers === 'object' && p.plans && typeof p.plans === 'object' ? p : null;
  }
  // Night habits: the newer of this device's copy (nightsplit.js, /api/ns-stats) and the server's.
  function effectiveHabits(text) {
    let local = null;
    try { local = JSON.parse(text || 'null'); } catch (_) {}
    if (pre && !(Number(local && local.at) > pre.at)) return pre.habit;
    return local && local.data ? local.data.parts : null;
  }
  // Night plans: the server's copy is the shared one; a plan saved here later than it wins (not sent yet, or newer
  // than the precomputed result). With a server copy, plans older than it keeps (pre.h, ~42 days) count nowhere.
  function effectivePlans(raw) {
    let local = {};
    try { local = JSON.parse(raw || '{}') || {}; } catch (_) { local = {}; }
    if (!pre) return local;
    const out = { ...pre.plans };
    for (const [date, plan] of Object.entries(local)) {
      const d = parseDate(normalizeDateStr(date)), srv = pre.plans[date];
      if (!d || +d < pre.h) continue;
      if (!srv || Number(plan && plan.savedAt || 0) > Number(srv.savedAt || 0)) out[date] = plan;
    }
    return out;
  }
  // The roster day the model's habits and caches roll with: the date of the latest 08:00.
  function preDay() {
    const d = new Date();
    if (d.getHours() < 8) d.setDate(d.getDate() - 1);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function preDayBefore(day) {
    const d = new Date(day + 'T12:00:00');
    d.setDate(d.getDate() - 1);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function hash53(str) {
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) { const ch = str.charCodeAt(i); h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(36) + '.' + (h1 >>> 0).toString(36);
  }
  // Everything the model reads except the night plans (compared per person in preCheck): the store fields
  // gatherWorkerHistory and workersOn read, in store order, the habit counts and the roster day.
  function inputsDigest(day) {
    syncFatigueCache();
    const rows = [];
    for (const store of [window.__grafiksStore, window.__grafiksStoreRad]) {
      rows.push('#');
      for (const [month, days] of Object.entries(store || {})) {
        if (!Array.isArray(days)) continue;
        rows.push('@' + month);
        for (const d of days) {
          if (!d) continue;
          rows.push(String(d.date));
          if (Array.isArray(d.workers)) for (const w of d.workers) rows.push(w ? [w.name, w.shift, w.type, w.startTime, w.endTime].join('\u0001') : '');
        }
      }
    }
    const habits = habitParts && typeof habitParts === 'object' ? Object.keys(habitParts).sort().map(k => [k, habitParts[k]]) : (habitParts ?? null);
    return hash53(rows.join('\n') + '\n' + JSON.stringify(habits) + '\n' + day);
  }
  function preCheck() {
    const day = preDay();
    if (preOk === null || preOkDay !== day) {
      preOkDay = day;
      // The previous roster day's result fits too while the new one is on its way: its hours do not move with the day
      // (only the 42-day plan window moves on by a night). Same store and habits (its rev, made for its own day), made
      // within the last 36 h.
      const fresh = !!pre && pre.day === day;
      const old = !!pre && !fresh && pre.day === preDayBefore(day) && Date.now() - Number(pre.at) < 36 * 3600000;
      preOk = (fresh || old) && inputsDigest(pre.day) === pre.rev;
      preOld = preOk && old;
      preStale = preOk ? nightPlanNames(pre.plans, nightPlans) : null;   // people whose nights differ here
    }
    return preOk && !!preStale;
  }
  // One person's precomputed timeline for a model asked at `now`, or null. Valid from their first duty on (an earlier
  // `now` starts the local model's timeline earlier) up to the end of the roster's last month.
  function preTimeline(workerName, now) {
    if (!usePre || !pre) return null;
    if (!preCheck()) {
      // the kept result does not fit this store (a roster changed since): it stands in for a few seconds while the
      // fitting one is fetched (the server has it ready), and the cards are drawn again when it is in
      // (once per roster; a kept result older than 36 h never stands in)
      if (preWaitStore !== window.__grafiksStore) { preWaitStore = window.__grafiksStore; if (preWait === 1) preWait = 0; }
      if (!preWait && Date.now() - Number(pre.at) < 36 * 3600000) { preWait = Date.now() + 4000; preWaitTimer = setTimeout(preWaitOver, 4000); preFetchSoon(0); }
      if (!(Date.now() < preWait)) return null;
    } else if (preStale.has(workerName)) return null;
    const w = pre.workers[workerName];
    if (!w || +now < w.a || +now > pre.w1) return null;
    let d = preWorkers.get(workerName);
    if (!d) {
      const s = w.s, asleep = new Uint8Array(s.length), w0 = pre.w0;
      for (let i = 0, on = 0, k = 0; i < s.length; i++) { if (w.z[k] === i) { on ^= 1; k++; } asleep[i] = on; }
      d = { start: w.t0, end: pre.w1, precomputed: true, at(t) {
        const x = w.x[t];
        if (x !== undefined) return { score: x >> 1, asleep: !!(x & 1), precomputed: true };
        const f = (t - w0) / HOUR, i = Math.floor(f), a = s.charCodeAt(i) - 48;
        if (!(a >= 0)) return null;   // outside the sent hours
        if (f === i) return { score: a, asleep: !!asleep[i], precomputed: true };
        const b = s.charCodeAt(i + 1) - 48;
        return b >= 0 ? { score: Math.round(a + (b - a) * (f - i)), asleep: !!asleep[i], precomputed: true } : null;
      } };
      preWorkers.set(workerName, d);
    }
    return d;
  }
  // minka-api: one person's model score every hour from `from` to `to` (a char each, 48 + score; 47 before the
  // timeline starts), asleep as the indexes where it flips, exact scores at shift starts off the hour.
  function modelSamples(workerName, from, to) {
    syncFatigueCache();
    const history = gatherWorkerHistory(workerName);
    if (!history.length) return null;
    const tl = sleepTimelineModel(history, workerName, new Date(to), null);
    let s = '', on = false;
    const z = [], x = {};
    for (let i = 0, t = from; t <= to; t += HOUR, i++) {
      const v = t < tl.start ? null : tl.at(t);
      s += String.fromCharCode(v ? 48 + v.score : 47);
      if (!!(v && v.asleep) !== on) { on = !on; z.push(i); }
    }
    for (const e of history) {
      const t = +getShiftStartEnd(e).start;
      if (t >= from && t <= to && (t - from) % HOUR && t >= tl.start) { const v = tl.at(t); x[t] = v.score * 2 + (v.asleep ? 1 : 0); }
    }
    return { a: +mergeWorkWindows(history)[0].start, t0: tl.start, s, z, x };
  }
  // The modal's details (UMP parts, habit nights) come from the model run here, for that one person.
  function localOnly(fn) { const was = usePre; usePre = false; try { return fn(); } finally { usePre = was; } }
  // One request when the store is ready and the kept result does not fit (new roster, the 08:00 day, a habit
  // change); never per day switch. Kept on the device for offline use.
  const preFetch = { store: null, day: '', tries: 0, timer: 0, busy: false };
  function preFetchSoon(delay) { clearTimeout(preFetch.timer); preFetch.timer = setTimeout(fetchPre, delay); }
  // a stand-in result is over (the new one is in, or did not come): the numbers again from what fits now
  function preWaitOver() {
    clearTimeout(preWaitTimer);
    if (preWait <= 1) return;
    preWait = 1;
    clearFatigueCache();
    refreshNightFatigue();
  }
  async function fetchPre() {
    const api = window.MinkaApi;
    if (!api || typeof api.apiFetch !== 'function' || !(api.getToken && api.getToken()) || preFetch.busy) return;
    syncFatigueCache();
    const store = window.__grafiksStore || null, day = preDay();
    if (!store) return;
    const first = api.firstFatigue;
    delete api.firstFatigue;
    const wasOld = !!pre && preCheck() && preOld;
    const planChanged = preFetch.planChanged || (pre && preCheck() && preStale?.size > 0);
    if (!(pre && preCheck()) || preOld || planChanged) {
      preFetch.planChanged = false;
      if (preFetch.store !== store || preFetch.day !== day) { preFetch.store = store; preFetch.day = day; preFetch.tries = 0; }
      // shortcut: a store the server cannot build (a month kept only on this device) stays on the local model
      if (preFetch.tries >= 3) return;
      preFetch.tries++; preFetch.busy = true;
      try {
        // A completed early response can be used synchronously before the
        // first card. A slow one never holds up the roster or starts a second GET.
        let text;
        if (first) text = first.text ?? await first.pending;
        else {
          const r = await api.apiFetch(PRE_PATH);
          text = r.ok ? await r.text() : '';
        }
        if (readPre(text)) { preMem = preText = text; try { localStorage.setItem(PRE_KEY, text); } catch (_) { try { localStorage.removeItem(PRE_KEY); } catch (_e) {} } }
      } catch (_) {} finally { preFetch.busy = false; }
      syncFatigueCache();
      // A cold response is not a previously displayed stand-in. If it
      // does not match, use the normal local path until the next refresh.
      if (first && pre && !preCheck()) { preWaitStore = store; preWait = 1; }
      // the previous day's numbers or a stand-in were shown: drawn again from the new result (or the local model)
      if (planChanged || (wasOld && !(preCheck() && preOld))) { clearFatigueCache(); refreshNightFatigue(); }
      preWaitOver();
    }
    // after 08:00 the server's cron recomputes within two minutes; a miss is tried again in three
    const next = new Date(); next.setHours(8, 3, 0, 0); if (+next <= Date.now()) next.setDate(next.getDate() + 1);
    preFetchSoon(preFetch.planChanged ? 0 : pre && preCheck() && !preOld && !preStale?.size ? +next - Date.now() : 180000);
  }

  function syncFatigueCache() {
    // The kept result is read once (and again when another tab stores one), not on every call: it is large.
    if(preText===null){try{preText=localStorage.getItem(PRE_KEY)||preMem;}catch(_){preText=preMem;}}
    // A new precomputed result brings the server's habits and night plans: read both again.
    if(preText!==preRaw){preRaw=preText;pre=readPre(preText);preWorkers.clear();habitRaw=null;nightPlanRaw=null;}
    let habits='';
    try{habits=localStorage.getItem('minkaNightStatsV1')||'';}catch(_){}
    if(habits!==habitRaw){habitRaw=habits;habitParts=effectiveHabits(habits);clearFatigueCache();}
    let raw = '';
    try { raw = localStorage.getItem('minkaNightSplitByDateV1') || ''; } catch (_) {}
    if (raw !== nightPlanRaw) {
      const first = nightPlanRaw === null, prev = nightPlans;
      nightPlanRaw = raw;
      nightPlans = effectivePlans(raw);
      preOk = null;
      // A changed night touches only the people of that night: everyone else
      // (the radiologists above all) keeps their numbers, nothing recomputed.
      const names = first ? null : nightPlanNames(prev, nightPlans);
      [resultCache, sampleCache, planCache, forecastCache, scenarioCache, sleepCache, habitCache, seriesCache].forEach(cache => {
        if (!names) { cache.clear(); return; }
        for (const key of Array.from(cache.keys())) {
          if (names.has(String(key).slice(0, String(key).indexOf('|')))) cache.delete(key);
        }
      });
    }
    const nextGrafiks = window.__grafiksStore || null;
    const nextRadiologists = window.__grafiksStoreRad || null;
    if (nextGrafiks !== cachedGrafiksStore || nextRadiologists !== cachedGrafiksStoreRad) {
      clearFatigueCache();
    }
  }

  function getPresentation(value) {
    const score = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
    const level = FATIGUE_LEVELS.find(item => score <= item.max) || FATIGUE_LEVELS[FATIGUE_LEVELS.length - 1];
    return {
      score,
      key: level.key,
      label: level.label,
      level: level.level,
      levelClass: level.className,
      color: level.color,
    };
  }
  /* The energy view (MkOutline's one switch, on by default): the same model read the other way round, energy =
     100 - fatigue, with its own words; the colours stay, so green is still good. */
  const ENERGY_WORD = { low: 'Augsta', mid: 'Vidēja', high: 'Zema', crit: 'Kritiski zema' };
  function energyOn() { return !window.MkOutline || !window.MkOutline.energyView || window.MkOutline.energyView(); }
  function shown(score) { return energyOn() ? 100 - score : score; }
  function shownWord(p) { return energyOn() ? ENERGY_WORD[p.key] : p.label; }
  /* Material Symbols Rounded (Apache 2.0, fonts.gstatic.com), 0 -960 960 960 box, and an M3 "cookie" shape (n soft
     waves round a circle, 200 points on a 100 box) for the night parts' numbers. */
  const FE_ICON = {
    bolt: 'M360-360H236q-24 0-35.5-21.5T203-423l299-430q10-14 26-19.5t33 .5q17 6 25 21t6 32l-32 259h155q26 0 36.5 23t-6.5 43L416-100q-11 13-27 17t-31-3q-15-7-23.5-21.5T328-139l32-221Z',
    flag: 'M280-400v240q0 17-11.5 28.5T240-120q-17 0-28.5-11.5T200-160v-600q0-17 11.5-28.5T240-800h287q14 0 25 9t14 23l10 48h184q17 0 28.5 11.5T800-680v320q0 17-11.5 28.5T760-320H553q-14 0-25-9t-14-23l-10-48H280Z',
    schedule: 'M520-496v-144q0-17-11.5-28.5T480-680q-17 0-28.5 11.5T440-640v159q0 8 3 15.5t9 13.5l132 132q11 11 28 11t28-11q11-11 11-28t-11-28L520-496ZM480-80q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm0-400Zm0 320q133 0 226.5-93.5T800-480q0-133-93.5-226.5T480-800q-133 0-226.5 93.5T160-480q0 133 93.5 226.5T480-160Z',
    work: 'M160-120q-33 0-56.5-23.5T80-200v-440q0-33 23.5-56.5T160-720h160v-80q0-33 23.5-56.5T400-880h160q33 0 56.5 23.5T640-800v80h160q33 0 56.5 23.5T880-640v440q0 33-23.5 56.5T800-120H160Zm0-80h640v-440H160v440Zm240-520h160v-80H400v80ZM160-200v-440 440Z',
    close: 'M480-424 284-228q-11 11-28 11t-28-11q-11-11-11-28t11-28l196-196-196-196q-11-11-11-28t11-28q11-11 28-11t28 11l196 196 196-196q11-11 28-11t28 11q11 11 11 28t-11 28L536-480l196 196q11 11 11 28t-11 28q-11 11-28 11t-28-11L480-424Z',
    check: 'M382-354 721-693q12-12 28-12t28 12q12 12 12 28.5T777-636L410-268q-12 12-28 12t-28-12L182-440q-12-12-11.5-28.5T183-497q12-12 28.5-12t28.5 12l142 143Z',
    info: 'M508.5-291.5Q520-303 520-320v-160q0-17-11.5-28.5T480-520q-17 0-28.5 11.5T440-480v160q0 17 11.5 28.5T480-280q17 0 28.5-11.5Zm0-320Q520-623 520-640t-11.5-28.5Q497-680 480-680t-28.5 11.5Q440-657 440-640t11.5 28.5Q463-600 480-600t28.5-11.5ZM480-80q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm0-80q134 0 227-93t93-227q0-134-93-227t-227-93q-134 0-227 93t-93 227q0 134 93 227t227 93Zm0-320Z',
    down: 'M440-313v-447q0-17 11.5-28.5T480-800q17 0 28.5 11.5T520-760v447l196-196q12-12 28-11.5t28 12.5q11 12 11.5 28T772-452L508-188q-6 6-13 8.5t-15 2.5q-8 0-15-2.5t-13-8.5L188-452q-11-11-11-27.5t11-28.5q12-12 28.5-12t28.5 12l195 195Z',
    bedtime: 'M484-80q-84 0-157.5-32t-128-86.5Q144-253 112-326.5T80-484q0-128 72-232t193-146q22-8 41 5.5t18 36.5q-3 85 27 162t90 137q60 60 137 90t162 27q26-1 38.5 17.5T863-345q-44 120-147.5 192.5T484-80Z',
  };
  // "4 h 45 min", "2 h", "45 min": one way of writing a duration in the energy panel
  function feDur(hours) { const m = Math.max(0, Math.round(hours * 60)), h = Math.floor(m / 60), r = m % 60; return h ? h + ' h' + (r ? ' ' + String(r).padStart(2, '0') + ' min' : '') : r + ' min'; }
  function feIcon(name) { return '<svg class="fe-ic" viewBox="0 -960 960 960" aria-hidden="true"><path d="' + FE_ICON[name] + '"/></svg>'; }
  function feCookie(n, a) {
    let d = '';
    for (let i = 0; i < 200; i++) { const t = i / 200 * Math.PI * 2, r = 50 * (1 + a * Math.cos(n * t)) / (1 + a); d += (i ? 'L' : 'M') + (50 + r * Math.sin(t)).toFixed(2) + ',' + (50 - r * Math.cos(t)).toFixed(2); }
    return d + 'Z';
  }

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  //  UTILÄªTAS
  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

  function parseDate(dateStr) {
    const [d, m, y] = String(dateStr || '').split('.').map(Number);
    if (!d || !m || !y) return null;
    return new Date(y, m - 1, d);
  }

  function normalizeDateStr(dateStr) {
    const m = String(dateStr || '').trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    if (!m) return String(dateStr || '').trim();
    const dd = String(parseInt(m[1], 10)).padStart(2, '0');
    const mm = String(parseInt(m[2], 10)).padStart(2, '0');
    return dd + '.' + mm + '.' + m[3];
  }

  function shiftHours(shift) {
    const s = String(shift || '').replace(',', '.').match(/(\d+(?:\.\d+)?)/);
    return s ? Number(s[1]) : 8;
  }

  function isNightShift(type, shift, startTime) {
    const t = String(type || '').toUpperCase();
    // 24h shifts ARE exhausting and count as "heavy" (treated like night for scoring)
    if (t === 'DIENNAKTS') return true;
    if (t === 'NAKTS') return true;
    if (startTime) {
      const h = parseInt(String(startTime).split(':')[0], 10);
      if (h >= 19 || h <= 5) return true;
    }
    return false;
  }

  function shiftKind(entry) {
    if (!entry) return 'diena';
    const hrs = (typeof entry.hours === 'number') ? entry.hours : shiftHours(entry.shift);
    const t = String(entry.type || '').toUpperCase();
    if (hrs >= 24 || t === 'DIENNAKTS') return 'diennakts';
    if (t === 'NAKTS') return 'nakts';
    if (t === 'DIENA') return 'diena';
    return entry.isNight ? 'nakts' : 'diena';
  }

  function shiftKindIcon(entry) {
    const k = shiftKind(entry);
    if (k === 'nakts') return fluentIcon('weather_moon');
    if (k === 'diennakts') return fluentIcon('clock');
    return fluentIcon('weather_sunny');
  }

  //  MAIŅAS LAIKU APRĒĶINS
  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

  function getShiftStartEnd(entry) {
    if (!entry || !entry.date) return { start: null, end: null };
    const hit = shiftIvCache.get(entry);
    if (hit) return hit;

    const start = new Date(entry.date);
    const end = new Date(entry.date);

    let res;
    if (entry.startTime && entry.endTime) {
      const [sh, sm] = String(entry.startTime).split(':').map(Number);
      const [eh, em] = String(entry.endTime).split(':').map(Number);
      start.setHours(sh || 0, sm || 0, 0, 0);
      end.setHours(eh || 0, em || 0, 0, 0);
      if (end <= start) {
        end.setDate(end.getDate() + 1);
      }
      res = { start, end };
    } else {
      const hrs = entry.hours || shiftHours(entry.shift);
      if (hrs >= 24 || String(entry.type || '').toUpperCase() === 'DIENNAKTS') {
        start.setHours(8, 0, 0, 0);
        end.setHours(8, 0, 0, 0);
        end.setDate(end.getDate() + 1);
      } else if (hrs === 12) {
        if (entry.isNight) {
          start.setHours(20, 0, 0, 0);
          end.setHours(8, 0, 0, 0);
          end.setDate(end.getDate() + 1);
        } else {
          start.setHours(8, 0, 0, 0);
          end.setHours(20, 0, 0, 0);
        }
      } else {
        start.setHours(8, 0, 0, 0);
        end.setTime(start.getTime() + hrs * 3600000);
      }
      res = { start, end };
    }
    shiftIvCache.set(entry, res);
    return res;
  }

  /**
   * DaÅ¾Äs tabulÄs nakts/24h maiÅ†as ir ierakstÄ«tas pie BEIGU datuma.
   * PiemÄ“ram: 24h diennakts 19.02â†’20.02 var bÅ«t ierakstÄ«ta pie 20.02.
   * Katrai maiÅ†ai Ä£enerÄ“jam gan "normÄlo", gan "alt" (-1 diena) intervÄlu.
   */
  function getShiftIntervals(entry) {
    if (!entry || !entry.date) return [];

    const { start, end } = getShiftStartEnd(entry);
    if (!start || !end) return [];

    const intervals = [{ start, end, alt: false, entry }];

    const hrs = entry.hours || shiftHours(entry.shift);
    const kind = shiftKind(entry);
    const crossesMidnight = (kind === 'nakts' || kind === 'diennakts' || hrs >= 24);

    if (crossesMidnight) {
      const altStart = new Date(start.getTime() - 86400000);
      const altEnd = new Date(end.getTime() - 86400000);
      if (altEnd > altStart) {
        intervals.push({ start: altStart, end: altEnd, alt: true, entry });
      }
    }

    return intervals;
  }

  function formatDateShort(dateStr) {
    const [d, m] = String(dateStr || '').split('.').map(Number);
    const months = ['janvāris','februāris','marts','aprīlis','maijs','jūnijs','jūlijs','augusts','septembris','oktobris','novembris','decembris'];
    return `${d}. ${months[(m || 1) - 1]}`;
  }

  function pluralHours(n) { return n === 1 ? '1 stunda' : n + ' stundas'; }
  function pluralDays(n) { return n === 1 ? '1 diena' : n + ' dienas'; }

  /** FormatÄ“ ilgumu stundÄs cilvÄ“kiem saprotamÄ veidÄ */
  function formatDuration(totalHours) {
    if (totalHours < 0) return '—';
    const minutes = Math.round(totalHours * 60);
    const hrs = Math.floor(minutes / 60), mins = minutes % 60;
    if (hrs < 1) return mins + ' min';
    const tail = mins ? ` ${mins} min` : '';
    if (hrs < 24) return pluralHours(hrs) + tail;
    const days = Math.floor(hrs / 24), rem = hrs % 24;
    return (rem ? `${pluralDays(days)} ${rem}h` : pluralDays(days)) + tail;
  }

  function formatRemaining(hrsFloat) {
    const mins = Math.max(0, Math.floor(hrsFloat * 60));
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h <= 0) return m + ' min';
    return h + 'h ' + String(m).padStart(2, '0') + 'm';
  }

  //  DATU VĀKŠANA

  // The page and the Worker each publish a pair of finished stores.
  // Index once per cache lifetime. Preserve role, month and row order so
  // the first occurrence of a repeated shift remains authoritative.
  function indexHistoryRows() {
    const rows = new Map();
    for (const store of [window.__grafiksStore, window.__grafiksStoreRad]) {
      for (const days of Object.values(store || {})) {
        if (!Array.isArray(days)) continue;
        for (const day of days) {
          if (!Array.isArray(day?.workers)) continue;
          for (const worker of day.workers) {
            let list = rows.get(worker.name);
            if (!list) rows.set(worker.name, list = []);
            list.push({ date: day.date, worker });
          }
        }
      }
    }
    return rows;
  }

  function gatherWorkerHistory(workerName) {
    syncFatigueCache();
    const cacheKey = String(workerName || '').trim();
    if (historyCache.has(cacheKey)) return historyCache.get(cacheKey);
    shiftsByName ??= indexHistoryRows();
    const entries = [];
    const seen = new Set();
    for (const { date, worker: w } of shiftsByName.get(workerName) || []) {
      const shift = String(w.shift || '').toUpperCase().trim();
      if (shift === 'N' || shift.includes('A')) continue;
      const dateStr = normalizeDateStr(date);
      const startTime = w.startTime || '', endTime = w.endTime || '';
      const key = [dateStr, w.shift, startTime, endTime].join('|');
      if (seen.has(key)) continue;
      const parsed = parseDate(dateStr);
      if (!parsed) continue;
      seen.add(key);
      const hours = shiftHours(w.shift);
      const type = hours >= 24 ? 'DIENNAKTS' : (w.type || '');
      entries.push({
        date: parsed, dateStr, shift: w.shift, type, startTime, endTime, hours,
        isNight: isNightShift(type, w.shift, w.startTime)
      });
    }
    entries.sort((a, b) => a.date - b.date);
    historyCache.set(cacheKey, entries);
    return entries;
  }

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  //  DOM PALÄªGI
  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

  function _cssEscape(v) {
    return String(v || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  }

  function _parseHHMMSS(str) {
    const m = String(str || '').trim().match(/^(\d{1,3}):(\d{2}):(\d{2})$/);
    if (!m) return null;
    return ((parseInt(m[1], 10) || 0) * 3600 + (parseInt(m[2], 10) || 0) * 60 + (parseInt(m[3], 10) || 0)) * 1000;
  }

  function _getOnDutyFromDom(workerName) {
    const sel = `.duty-timer[data-worker="${_cssEscape(workerName)}"] .val`;
    const valEl = document.querySelector(sel);
    if (!valEl) return null;
    const ms = _parseHHMMSS(valEl.textContent);
    if (ms == null || ms <= 0) return null;
    return { msLeft: ms, end: new Date(Date.now() + ms) };
  }

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  //  GALVENAIS APRÄ’Ä¶INS
  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

  function _getSelectedDateStr() {
    try {
      const active = normalizeDateStr(window.__activeDateStr);
      if (/^\d{2}\.\d{2}\.\d{4}$/.test(active)) return active;
    } catch(e) {}
    const el = document.getElementById('grafiks-dateTitle');
    const txt = (el ? el.textContent : '') || '';
    const m = txt.match(/\b\d{1,2}\.\d{1,2}\.\d{4}\b/);
    return m ? normalizeDateStr(m[0]) : null;
  }

  const HOUR = 3600000;
  function overlapHours(start, end, from, to) {
    return Math.max(0, Math.min(+end, +to) - Math.max(+start, +from)) / HOUR;
  }

  const workWinCache = new WeakMap();
  function mergeWorkWindows(history) {
    const hit = workWinCache.get(history);
    if (hit) return hit;
    const intervals = history.map(entry => ({...getShiftStartEnd(entry), entry}))
      .filter(iv => iv.start && iv.end && iv.end > iv.start).sort((a,b) => a.start-b.start);
    const out = [];
    for (const iv of intervals) {
      const prev = out[out.length-1];
      if (prev && iv.start < prev.end) { if (iv.end > prev.end) prev.end = iv.end; }
      else out.push({...iv});
    }
    workWinCache.set(history, out);
    return out;
  }

  // Radiographer roster per normalized date, in store order. Night windows and
  // habit priors ask for one date many times per timeline; scanning the whole
  // store each time dominated the fatigue cost.
  let dayIndex = null, dayIndexStore = null;
  function workersOn(dateStr) {
    const store = window.__grafiksStore || null;
    if (!dayIndex || dayIndexStore !== store) {
      dayIndex = new Map(); dayIndexStore = store;
      for (const days of Object.values(store || {})) {
        for (const day of Array.isArray(days) ? days : []) {
          const key = normalizeDateStr(day.date);
          if (!dayIndex.has(key)) dayIndex.set(key, []);
          dayIndex.get(key).push(...(day.workers || []));
        }
      }
    }
    return dayIndex.get(dateStr) || [];
  }

  // The same night window is asked for over and over while one timeline is built
  // (every recovery and habit variant, every scenario): it is worked out once per
  // roster. The answer is only read, never changed, so it can be shared.
  const nightWindowSeen = new Map();
  let nightWindowStore = null;
  function savedNightWindow(entry, workerName, saved) {
    if (!saved || !Array.isArray(saved.order) || saved.order.length < 2 || saved.order.length > 8) return null;
    const store = window.__grafiksStore || null;
    if (store !== nightWindowStore) { nightWindowSeen.clear(); nightWindowStore = store; }
    const key = entry.dateStr + '|' + (+new Date(entry.date)) + '|' + workerName + '|' + saved.order.join('\u0001') + '|' + saved.sh + '|' + saved.ei;
    if (nightWindowSeen.has(key)) return nightWindowSeen.get(key);
    const found = savedNightWindowOf(entry, workerName, saved);
    if (nightWindowSeen.size > 2000) nightWindowSeen.clear();
    nightWindowSeen.set(key, found);
    return found;
  }
  function savedNightWindowOf(entry, workerName, saved) {
    const order = saved.order;
    if (new Set(order).size !== order.length || !order.includes(workerName)) return null;
    const NH = window.MinkaNightHistory;
    if (!NH || !NH.validTimes(saved.sh, saved.ei)) return null;
    // Match the persisted team against this roster, never infer rest from a
    // dynamically fatigue-sorted default or a stale three/four-person plan.
    const team = new Map();
    for (const w of workersOn(entry.dateStr)) {
      const hrs = shiftHours(w.shift);
      const type = String(w.type || '').toUpperCase();
      const startHour = w.startTime ? parseInt(w.startTime,10) : -1;
      if (hrs >= 12 && (hrs >= 24 || type === 'NAKTS' || type === 'DIENNAKTS' || startHour >= 18 || startHour >= 0 && startHour <= 5 || startHour === -1)) team.set(w.name,w);
    }
    if (team.size !== order.length || order.some(name => !team.has(name))) return null;
    const start = new Date(entry.date);
    if (saved.sh < 8) start.setDate(start.getDate()+1);
    start.setHours(Math.floor(saved.sh), Math.round(saved.sh%1*60), 0, 0);
    const endAt = NH.endMinute(saved.ei), end = new Date(start); end.setHours(Math.floor(endAt/60), endAt%60, 0, 0);
    if (end <= start) end.setDate(end.getDate()+1);
    // Every member must actually cover the shared night window.
    for (const w of team.values()) {
      const iv = getShiftStartEnd({...w,date:entry.date,hours:shiftHours(w.shift),isNight:isNightShift(w.type,w.shift,w.startTime)});
      if (iv.start > start || iv.end < end) return null;
    }
    // Match the night panel's wall-clock minute split, including DST nights.
    const startMinute=Math.round(saved.sh*60),endMinute=endAt+(saved.sh>=20?1440:0);
    const minutes = endMinute-startMinute, count = order.length, index = order.indexOf(workerName);
    const base = Math.floor(minutes/count), rem = minutes%count;
    const boundary=offset=>{const d=new Date(start);d.setMinutes(d.getMinutes()+offset);return +d;};
    const offset=index*base+Math.min(index,rem);
    const ownStart = boundary(offset);
    const ownEnd = boundary(offset+base+(index<rem?1:0));
    return {start:+start,end:+end,ownStart,ownEnd,parts:count,part:index+1};
  }

  const MODEL = Object.freeze({homeHours:8,recoveryHours:4,latencyMinutes:15});
  // Shared automatic assumptions; no worker input or stored personal settings.
  function sleepAssumptions(){ return {...MODEL}; }
  // Undated frequencies are a prior, never a fabricated saved assignment.
  // Four whole-history alternatives preserve nonlinear sleep dynamics. They
  // represent sensitivity scenarios, not statistically calibrated intervals.
  function habitHistory(history,workerName){
    const hKey=workerName+'|'+history.length+'|'+new Date().toDateString()+'|'+(new Date().getHours()>=8);
    if(habitCache.has(hKey))return habitCache.get(hKey);
    let counts;
    counts=habitParts?.[workerName];
    if(!Array.isArray(counts)||counts.length!==4){habitCache.set(hKey,null);return null;}
    counts=counts.map(n=>Number.isFinite(Number(n))?Math.min(1000000,Math.max(0,Number(n))):0);
    if(counts.reduce((a,b)=>a+b,0)<4){habitCache.set(hKey,null);return null;}
    const cutoff=new Date();cutoff.setHours(8,0,0,0);if(Date.now()<+cutoff)cutoff.setDate(cutoff.getDate()-1);
    const cutoffMs=+cutoff,minCut=cutoffMs-42*24*HOUR;
    const plans={};
    for(const entry of history){
      const iv=getShiftStartEnd(entry);
      if(+iv.end>cutoffMs||+iv.end<minCut||nightPlans[entry.dateStr])continue;
      const team=new Set();
      const a=new Date(entry.date);a.setDate(a.getDate()+1);a.setHours(0,0,0,0);
      const b=new Date(a);b.setHours(7,20,0,0);
      const aMs=+a,bMs=+b;
      for(const w of workersOn(entry.dateStr)){
        const hours=shiftHours(w.shift);
        if(hours<12)continue;
        const candidate=getShiftStartEnd({...w,date:entry.date,hours,isNight:isNightShift(w.type,w.shift,w.startTime)});
        if(+candidate.start<=aMs&&+candidate.end>=bMs)team.add(w.name);
      }
      if(![3,4].includes(team.size)||!team.has(workerName))continue;
      const order=[...team].sort();
      if(savedNightWindow(entry,workerName,{order,sh:0,ei:0}))plans[entry.dateStr]={order,sh:0,ei:0};
    }
    if(!Object.keys(plans).length){habitCache.set(hKey,null);return null;}
    const total=counts.reduce((a,b)=>a+b,0)+4;
    const out={plans,weights:counts.map(n=>(n+1)/total)};
    habitCache.set(hKey,out);
    return out;
  }
  /* A person's own correction ("I am more, or less, tired than the schedule says"): their look's "fa" part, the
     points and the minute of their first press (minka-skins.js), so everyone sees it on every device. It is their
     own judgement, so it never runs out: from that minute on every moment is that much higher or lower, and the whole
     model goes with it, the number, its level, the day, week and month curves, the ticks, the forecast and the
     month's figures; the duties after it add their fatigue on top as always. The time before it stays as computed.
     A later press changes the points and keeps the first minute; back to 0 removes it. */
  function manualOf(workerName){
    const skin=typeof window.mkGetWorkerSkin==='function'?window.mkGetWorkerSkin(workerName):null;
    const m=skin&&/^(-?\d{1,2}),(\d{7,9})$/.exec(skin.fa||'');
    return m&&+m[1]?[Math.max(-30,Math.min(30,+m[1])),+m[2]*60000]:null;
  }
  function manualAt(m,t){ return m&&+t>=m[1]-15*60000?m[0]:0; }
  function manualKey(workerName){const m=manualOf(workerName);return m?m.join(','):'';}
  function sleepTimeline(history,workerName,now,overrides,scenario,previewModels){
    const p=!(overrides&&Object.keys(overrides).length)&&!scenario&&preTimeline(workerName,now);
    let local=null;
    const model=p?{...p,at:t=>p.at(t)||(local||=sleepTimelineModel(history,workerName,now,overrides,scenario,previewModels)).at(t)}:sleepTimelineModel(history,workerName,now,overrides,scenario,previewModels),m=manualOf(workerName);
    if(!m)return model;
    return {...model,manual:m,at(t){
      const v=model.at(t),d=manualAt(m,t);
      return d?{...v,modelScore:v.score,score:Math.max(0,Math.min(100,Math.round(v.score+d)))}:v;
    }};
  }
  const HYBRID_PARAMS = Object.freeze({ceiling:50,workTauHours:24,dutyRestTauHours:48,offDutySleepTauHours:16,offDutyAwakeTauHours:96,carryTauHours:36,carryFree:.14,carryGain:6,carrySlowRecovery:2});
  function buildSingleTimeline(shared,workerName,nowMs,settings,piecesByWork){
    const {startMs,endMs,work,overnightSet,days,debts}=shared;
    const homeH=settings.homeHours,recH=settings.recoveryHomeHours??homeH,recNap=settings.recoveryHours;
    const opportunities=[],offDuty=[];
    for(let i=0;i<days.length;i++){
      const d=days[i],h=d.postCall?recH:homeH;
      let stopMs=d.ends[h];
      if(stopMs===undefined){const s=new Date(d.start);s.setHours(s.getHours()+h);stopMs=d.ends[h]=+s;}
      offDuty.push({start:d.start,end:stopMs});
    }
    const knownDates=new Set();
    for(let i=0;i<work.length;i++){
      const iv=work[i],pieces=piecesByWork[i];
      for(let j=0;j<pieces.length;j++){
        const p=pieces[j];
        if(p.rest&&settings.noSleepDutyDate!==iv.entry.dateStr)opportunities.push(p);
        if(p.inNight&&p.start<nowMs)knownDates.add(iv.entry.dateStr);
      }
      if(overnightSet.has(+iv.end)&&recNap>0)offDuty.push({start:+iv.end+HOUR,end:+iv.end+(1+recNap)*HOUR});
    }
    for(let i=0;i<offDuty.length;i++){
      const p=offDuty[i];
      let cursor=Math.max(startMs,p.start),stop=Math.min(endMs,p.end);
      for(let j=0;j<work.length;j++){
        const iv=work[j];
        if(+iv.end<=cursor)continue;if(+iv.start>=stop)break;
        if(+iv.start>cursor)opportunities.push({start:cursor,end:Math.min(stop,+iv.start)});
        cursor=Math.max(cursor,+iv.end);if(cursor>=stop)break;
      }
      if(cursor<stop)opportunities.push({start:cursor,end:stop});
    }
    const result=window.MinkaSleepModel.timeline(startMs,endMs,opportunities,settings.latencyMinutes);
    const hybrid=HYBRID_PARAMS;
    const carryAt=t=>{let c=0;for(let i=0;i<debts.length;i++){const d=debts[i];if(d.end>t)break;const age=(t-d.end)/HOUR;if(age<10*hybrid.carryTauHours)c+=d.weight*Math.exp(-age/hybrid.carryTauHours);}return c;};
    const exposure=[];let cursor=startMs,burden=0;
    const append=(a,b,mode)=>{
      if(b<=a)return;
      const carry=carryAt(a),excess=Math.max(0,carry-hybrid.carryFree),amp=1+hybrid.carryGain*excess,slow=1+hybrid.carrySlowRecovery*excess;
      const target=mode==='work'?Math.min(100,hybrid.ceiling*amp):0;
      const tau=mode==='work'?hybrid.workTauHours/amp:(mode==='rest'?hybrid.dutyRestTauHours:mode==='sleep'?hybrid.offDutySleepTauHours:hybrid.offDutyAwakeTauHours)*slow;
      exposure.push({start:a,end:b,initial:burden,target,tau});
      burden=target+(burden-target)*Math.exp(-(b-a)/HOUR/tau);
    };
    const sleepSpans=result.sleep;
    const appendOffDuty=(a,b)=>{
      for(let i=0;i<sleepSpans.length;i++){
        const span=sleepSpans[i];
        if(span.end<=a)continue;
        if(span.start>=b)break;
        append(a,Math.min(b,span.start),'off');
        append(Math.max(a,span.start),Math.min(b,span.end),'sleep');
        a=Math.min(b,span.end);
      }
      append(a,b,'off');
    };
    for(let i=0;i<work.length;i++){
      const iv=work[i],pieces=piecesByWork[i];
      appendOffDuty(cursor,+iv.start);
      for(let j=0;j<pieces.length;j++){
        const piece=pieces[j];
        append(piece.start,piece.end,piece.rest&&settings.noSleepDutyDate!==iv.entry.dateStr?'rest':'work');
      }
      cursor=+iv.end;
    }
    appendOffDuty(cursor,endMs);
    const sleepAt=result.at.bind(result);
    let lastExp=0;
    result.at=t=>{
      const base=sleepAt(t);
      let lo=lastExp;
      const cur=exposure[lo];
      if(!cur||t<cur.start||t>=cur.end){
        if(lo+1<exposure.length&&t>=exposure[lo+1].start&&t<exposure[lo+1].end){
          lo++;
        } else {
          lo=0;let hi=exposure.length-1;
          while(lo<hi){const mid=(lo+hi+1)>>1;if(exposure[mid].start<=t)lo=mid;else hi=mid-1;}
        }
        lastExp=lo;
      }
      const hit=exposure[lo];
      const piece=hit&&t>=hit.start&&t<hit.end?hit:(+t===endMs?exposure[exposure.length-1]:null);
      const dutyLoad=piece?piece.target+(piece.initial-piece.target)*Math.exp(-(+t-piece.start)/HOUR/piece.tau):0;
      const score=Math.max(0,Math.min(100,Math.round(base.score+(100-base.score)*dutyLoad/100)));
      return {...base,umpScore:base.score,dutyLoad,score};
    };
    result.hybridParameters=hybrid;
    result.assumptions=settings;result.knownPlanNights=knownDates.size;
    return result;
  }
  function sleepTimelineModel(history,workerName,now,overrides,scenario,previewModels){
    const settings={...sleepAssumptions(workerName),...overrides};
    const work=mergeWorkWindows(history);
    const nowMs=+now;
    const start=new Date(Math.min(+(work[0]?.start||now),nowMs));start.setDate(start.getDate()-21);start.setHours(7,0,0,0);
    const end=new Date(Math.max(nowMs,+work.at(-1)?.end||nowMs));end.setDate(end.getDate()+2);end.setHours(8,0,0,0);
    const startMs=+start,endMs=+end;
    const recoveryEnsemble=settings.recoveryVariant===undefined&&overrides?.homeHours===undefined&&overrides?.recoveryHours===undefined;
    const key=workerName+'|'+startMs+'|'+endMs+'|'+recoveryEnsemble+'|'+JSON.stringify(settings)+'|'+JSON.stringify(scenario)+'|'+new Date().toDateString()+'|'+(new Date().getHours()>=8);
    // A what-if plan has a millisecond start. Its full trees are only useful
    // while sampling this preview. Keep the compact results in scenarioCache
    // and forecastCache without evicting reusable real-roster models.
    const models=scenario ? (previewModels || new Map()) : sleepCache;
    if(models.has(key))return models.get(key);

    // Precompute schedule-only structures ONCE for this worker (reused across all recovery/habit variants).
    const overnightEnds=[];
    for(let i=0;i<work.length;i++){
      const iv=work[i],night=new Date(iv.start);night.setHours(2,0,0,0);
      while(night<iv.end){const stop=new Date(night);stop.setHours(6,0,0,0);if(overlapHours(iv.start,iv.end,night,stop)>0){overnightEnds.push(+iv.end);break;}night.setDate(night.getDate()+1);}
    }
    const overnightSet=new Set(overnightEnds);
    const days=[];
    const day=new Date(start);day.setDate(day.getDate()-1);day.setHours(23,0,0,0);
    while(day<end){
      const dMs=+day;
      let postCall=false;
      for(let i=0;i<overnightEnds.length;i++){const t=overnightEnds[i];if(t<=dMs&&dMs-t<24*HOUR){postCall=true;break;}}
      days.push({start:dMs,postCall,ends:Object.create(null)});
      day.setDate(day.getDate()+1);
    }
    const debts=work.map(iv=>({end:+iv.end,weight:((+iv.end-+iv.start)/HOUR)/(overnightSet.has(+iv.end)?24:96)}));
    const shared={startMs,endMs,work,overnightSet,days,debts};

    const inferred=settings.habitVariant===undefined?habitHistory(history,workerName):null;
    const planEnds=inferred?Object.keys(inferred.plans).map(date=>+getShiftStartEnd(history.find(e=>e.dateStr===date)).end):null;
    // Duty pieces depend on habitVariant, NOT recoveryVariant: compute each habit variant's pieces ONCE.
    const piecesByHabit=inferred
      ? inferred.weights.map((_,habitVariant)=>{
          const ts={...scenario,habitVariant,habitPlans:inferred.plans};
          return work.map(iv=>dutyPieces(iv,workerName,+iv.start,+iv.end,ts));
        })
      : [work.map(iv=>dutyPieces(iv,workerName,+iv.start,+iv.end,{...scenario,habitVariant:settings.habitVariant,habitPlans:settings.habitPlans}))];

    function buildWithHabits(s){
      if(!inferred) return buildSingleTimeline(shared,workerName,nowMs,s,piecesByHabit[0]);
      const variants=inferred.weights.map((weight,habitVariant)=>({
        weight,
        model:buildSingleTimeline(shared,workerName,nowMs,{...s,habitVariant,habitPlans:inferred.plans},piecesByHabit[habitVariant])
      }));
      const exemplar=variants[0].model;
      return {...exemplar,comparisonVariants:variants,at(t){
        let first=null,score=0,umpScore=0,dutyLoad=0,lapses=0,homeostaticLapses=0,circadianLapses=0,lo=Infinity,hi=-Infinity;
        for(let i=0;i<variants.length;i++){
          const w=variants[i].weight,v=variants[i].model.at(t);
          if(!first)first=v;
          score+=v.score*w;umpScore+=v.umpScore*w;dutyLoad+=v.dutyLoad*w;lapses+=v.lapses*w;
          homeostaticLapses+=v.homeostaticLapses*w;circadianLapses+=v.circadianLapses*w;
          if(v.score<lo)lo=v.score;if(v.score>hi)hi=v.score;
        }
        let est=0;for(let i=0;i<planEnds.length;i++)if(planEnds[i]<=t)est++;
        return {...first,score:Math.round(score),umpScore,dutyLoad,lapses,homeostaticLapses,circadianLapses,estimatedHistoryNights:est,historyRange:[lo,hi]};
      }};
    }

    let result;
    if(recoveryEnsemble){
      const variants=[{home:6,nap:2},{home:7,nap:3},{home:8,nap:4}].map((v,recoveryVariant)=>
        buildWithHabits({...settings,recoveryVariant,recoveryHomeHours:v.home,recoveryHours:v.nap}));
      const inv=1/variants.length;
      result={...variants[1],at(t){
        let mid=null,score=0,umpScore=0,dutyLoad=0,lapses=0,homeostaticLapses=0,circadianLapses=0,lo=Infinity,hi=-Infinity;
        for(let i=0;i<variants.length;i++){
          const v=variants[i].at(t);
          if(i===1)mid=v;
          score+=v.score;umpScore+=v.umpScore;dutyLoad+=v.dutyLoad;lapses+=v.lapses;
          homeostaticLapses+=v.homeostaticLapses;circadianLapses+=v.circadianLapses;
          const r=v.historyRange;
          if(r){if(r[0]<lo)lo=r[0];if(r[1]>hi)hi=r[1];}
          else{if(v.score<lo)lo=v.score;if(v.score>hi)hi=v.score;}
        }
        return {...mid,score:Math.round(score*inv),umpScore:umpScore*inv,dutyLoad:dutyLoad*inv,lapses:lapses*inv,homeostaticLapses:homeostaticLapses*inv,circadianLapses:circadianLapses*inv,recoveryRange:[lo,hi]};
      }};
    } else {
      result=buildWithHabits(settings);
    }
    models.set(key,result);if(models.size>240)models.delete(models.keys().next().value);
    return result;
  }
  function planTimeline(entry, workerName) {
    const key=workerName+'|'+entry.dateStr;
    if(planCache.has(key)) return planCache.get(key);
    const revisions=window.MinkaNightHistory.revisions(nightPlans[entry.dateStr]);
    const timeline=revisions.map((r,i)=>({from:r.from,to:revisions[i+1]?.from||Infinity,plan:savedNightWindow(entry,workerName,r)}));
    planCache.set(key,timeline);
    return timeline;
  }
  function dutyPieces(iv,workerName,from,to,scenario) {
    let revisions=planTimeline(iv.entry,workerName);
    if(!nightPlans[iv.entry.dateStr]&&scenario?.habitPlans?.[iv.entry.dateStr]){
      const prior=scenario.habitPlans[iv.entry.dateStr];
      const order=prior.order.filter(n=>n!==workerName);
      // Relative night position allows the four-bin habit to inform 3-person nights.
      const index=Math.min(order.length,Math.floor((scenario.habitVariant+0.5)*prior.order.length/4));
      order.splice(index,0,workerName);
      const plan=savedNightWindow(iv.entry,workerName,{...prior,order});
      if(plan)revisions=[{from:-Infinity,to:Infinity,plan}];
    }

    if(scenario&&scenario.date===iv.entry.dateStr){
      revisions=revisions.filter(r=>r.from<scenario.from).map(r=>({...r,to:Math.min(r.to,scenario.from)}));
      revisions.push({from:scenario.from,to:Infinity,plan:savedNightWindow(iv.entry,workerName,scenario.plan)});
    }
    const boundaries=[+from,+to,+iv.start+12*HOUR];
    for(const r of revisions){boundaries.push(r.from,r.to);if(r.plan)boundaries.push(r.plan.start,r.plan.end,r.plan.ownStart,r.plan.ownEnd);}
    const points=[...new Set(boundaries.filter(t=>t>=from&&t<=to))].sort((a,b)=>a-b);
    return points.slice(1).map((end,i)=>{
      const start=points[i],mid=(start+end)/2;
      const revision=revisions.find(r=>r.from<=mid&&r.to>mid),plan=revision?.plan;
      const inNight=!!plan&&mid>=plan.start&&mid<plan.end;
      const rest=inNight&&!(mid>=plan.ownStart&&mid<plan.ownEnd);
      return {start,end,rest,inNight,plan:inNight?plan:null};
    });
  }
  function calculateScheduleLoad(history, workerName, now, parameters={}, scenario=null) {
    let night=null;
    const cutoff=+now-42*24*HOUR;
    for(const iv of mergeWorkWindows(history)){
      if(+iv.start>=+now||+iv.end<=cutoff)continue;
      const start=Math.max(+iv.start,cutoff),end=Math.min(+iv.end,+now);
      const pieces=dutyPieces(iv,workerName,start,end,scenario);
      let restRun=0,workHours=0,restHours=0,longestRest=0,latest=null;
      for(const piece of pieces){
        const hours=(piece.end-piece.start)/HOUR;
        if(piece.inNight){
          latest=piece.plan;
          if(piece.rest){restHours+=hours;restRun+=hours;longestRest=Math.max(longestRest,restRun);}
          else{workHours+=hours;restRun=0;}
        }else restRun=0;
      }
      if(latest&&+now<=latest.end+24*HOUR)night={workHours,restHours,longestRestHours:longestRest,part:latest.part,parts:latest.parts};
    }
    const simulation=sleepTimeline(history,workerName,now,parameters,scenario);
    return {...simulation.at(+now),night,assumptions:simulation.assumptions,knownPlanNights:simulation.knownPlanNights};
  }
  function components(load,now){
    return {...load,raw:load.score};
  }
  const CAF_BEAN='<svg viewBox="-12 -12 24 24" aria-hidden="true"><g transform="rotate(34)"><ellipse rx="6.7" ry="9.3"/><path d="M0-9c-3.4 3.1 3.4 5.9 0 9s3.4 5.9 0 9"/></g></svg>';   // the side card ring's bean (mk-outline.js)
  function cafOf(name){try{return window.__minkaCaffeineAt?window.__minkaCaffeineAt(name):null;}catch(_e){return null;}}
  function lessCaf(caf,score,t){return caf?Math.max(0,score-caf.pts(t)):score;}
  function scoreAt(workerName,now,overrides){
    syncFatigueCache();
    const key=workerName+'|'+(+now)+'|'+manualKey(workerName);
    if(!overrides&&sampleCache.has(key))return sampleCache.get(key);
    const load=sleepTimeline(gatherWorkerHistory(workerName),workerName,now,overrides).at(+now);
    const score=components(load,now).score;
    if(!overrides){sampleCache.set(key,score);if(sampleCache.size>400)sampleCache.delete(sampleCache.keys().next().value);}
    return score;
  }
  // One person's month on the same scale as the card: the hybrid score every
  // stepHours, the awake peak and mean per day, and the duties that drove it.
  // One timeline per person (the card's own, when the schedule reaches past
  // the month), so the month costs a few hundred cheap samples.
  function seriesKey(workerName,year,month,stepHours){
    return workerName+'|'+(+new Date(year,month-1,1))+'|'+stepHours+'|'+new Date().toDateString()+'|'+(new Date().getHours()>=8)+'|'+manualKey(workerName);
  }
  function isMonthSeriesReady(workerName,year,month,stepHours=1){
    syncFatigueCache();
    return seriesCache.has(seriesKey(workerName,year,month,stepHours));
  }
  function monthSeries(workerName,year,month,stepHours=1){
    bindMonthCurveHover();
    syncFatigueCache();
    const from=+new Date(year,month-1,1),to=+new Date(year,month,1);
    const key=seriesKey(workerName,year,month,stepHours);
    if(seriesCache.has(key))return seriesCache.get(key);
    const history=gatherWorkerHistory(workerName);
    let result=null;
    if(history.length){
      const timeline=sleepTimeline(history,workerName,new Date(to),null);
      const samples=[],days=[];
      for(let t=from;t<=to;t+=stepHours*HOUR){
        if(t<timeline.start||t>timeline.end){samples.push(null);continue;}
        const v=timeline.at(t);samples.push({t,score:v.score,asleep:!!v.asleep});
      }
      // Days by the calendar, not every 24 samples: DST Sundays have 25 or 23 hours.
      const byDay=Array.from({length:new Date(year,month,0).getDate()},()=>[]);
      samples.forEach((v,i)=>{const t=from+i*stepHours*HOUR;if(v&&t<to)byDay[new Date(t).getDate()-1].push(v);});
      for(const day of byDay){
        const awake=day.filter(v=>!v.asleep),pool=awake.length?awake:day;
        if(!pool.length){days.push(null);continue;}
        let peak=pool[0];for(const v of pool)if(v.score>peak.score)peak=v;
        days.push({peak:peak.score,peakAt:peak.t,mean:Math.round(pool.reduce((a,v)=>a+v.score,0)/pool.length)});
      }
      const duties=mergeWorkWindows(history).filter(iv=>+iv.end>from&&+iv.start<to).map(iv=>({start:+iv.start,end:+iv.end,kind:shiftKind(iv.entry),hours:iv.entry.hours}));
      result={from,to,stepHours,samples,days,duties};
    }
    seriesCache.set(key,result);if(seriesCache.size>60)seriesCache.delete(seriesCache.keys().next().value);
    return result;
  }
  // The month numbers people compare: hours awake at Augsts or above, the
  // worst awake moment and the awake mean. Only up to `until` (now), so the
  // forecast part of the current month never counts as lived.
  const HIGH_FROM=FATIGUE_LEVELS[1].max; // above Vidējs = Augsts, as on the card
  function monthSummary(series,until=Date.now()){
    if(!series)return null;
    let high=0,sum=0,n=0,peak=null,last=null;
    for(const v of series.samples){
      if(!v||v.t>until)continue;
      last=v;
      if(v.asleep)continue;
      n++;sum+=v.score;
      if(v.score>HIGH_FROM)high+=series.stepHours;
      if(!peak||v.score>peak.score)peak=v;
    }
    return {highHours:high,mean:n?Math.round(sum/n):null,peak,current:last&&until<series.to?last.score:null};
  }
  // One person's month: the hourly score (asleep hours drawn thin, the
  // forecast after now dashed), the card's level bands and the duties under
  // it. Plain SVG stretched to the width; text and dots are HTML so they keep
  // their shape. Hover reads the numbers from data-fmc (bound once below).
  // The window a curve shows: the whole month, or the shift day (08:00 to
  // 08:00) or seven days around it, cut from the same hourly month series.
  // The shift day (08:00 to 08:00) of `at`, or the seven days around it, by the wall clock.
  function windowSpan(range,at){
    const start=new Date(at);if(start.getHours()<8)start.setDate(start.getDate()-1);start.setHours(8,0,0,0);
    if(range==='week')start.setDate(start.getDate()-3);
    const end=new Date(start);end.setDate(end.getDate()+(range==='day'?1:7));
    return {start,end};
  }
  // two months' hourly series as one (the second starts at the first one's last sample)
  function joinSeries(a,b){
    return {from:a.from,to:b.to,stepHours:a.stepHours,samples:a.samples.slice(0,-1).concat(b.samples),days:a.days.concat(b.days),duties:a.duties.concat(b.duties.filter(x=>!a.duties.some(y=>y.start===x.start)))};
  }
  function curveWindow(series,range,anchor){
    const n=series.samples.length-1;
    if(range!=='day'&&range!=='week')return {i0:0,i1:n,range:'month'};
    const at=Math.min(Math.max(+anchor||Date.now(),series.from),series.to-1);
    // Whole days by the wall clock (08:00 to 08:00): 25 or 23 samples on a DST night.
    const {start,end}=windowSpan(range,at);
    const step=series.stepHours*HOUR,len=Math.round((+end-+start)/step);
    let i0=Math.round((+start-series.from)/step);
    i0=Math.max(0,Math.min(n-len,i0));
    return {i0,i1:Math.min(n,i0+len),range};
  }
  function monthCurveHtml(workerName,year,month,opts={}){
    let series=monthSeries(workerName,year,month,1);
    if(!series)return '';
    if(opts.range==='day'||opts.range==='week'){
      // a shift day or week across the month's edge (after midnight on the 1st the shift began on the 30th): the
      // neighbouring month's hours joined on, so the window is not cut to the month
      const {start,end}=windowSpan(opts.range,Math.min(Math.max(+opts.anchor||Date.now(),series.from),series.to-1));
      if(+start<series.from){const p=monthSeries(workerName,month===1?year-1:year,month===1?12:month-1,1);if(p)series=joinSeries(p,series);}
      if(+end>series.to){const q=monthSeries(workerName,month===12?year+1:year,month===12?1:month+1,1);if(q)series=joinSeries(series,q);}
    }
    const now=Date.now(),win=curveWindow(series,opts.range,opts.anchor);
    // the curve with the caffeine still in the body, as the side card's number (the series itself stays the model's)
    const caf=cafOf(workerName),hasCaf=!!(caf&&caf.drinks.length);
    const S=series.samples.slice(win.i0,win.i1+1).map(v=>v&&hasCaf?{...v,score:lessCaf(caf,v.score,v.t)}:v),step=series.stepHours*HOUR;
    const wFrom=series.from+win.i0*step,wTo=series.from+win.i1*step,span=wTo-wFrom;
    const pct=t=>(100*(t-wFrom)/span).toFixed(3);
    // energy: high at the top; 4 % of air above and below, so a line at 0 or 100 is not cut by the plot's edge
    const EN=energyOn(),P=v=>4+.92*v,flip=v=>P(EN?v:100-v);
    const y=v=>flip(v).toFixed(1);
    const paths={awake:'',sleep:'',awakeF:'',sleepF:''};let prevKey=null;
    for(let i=0;i<S.length-1;i++){
      const a=S[i],b=S[i+1];
      if(!a||!b){prevKey=null;continue;}
      const key=(a.asleep?'sleep':'awake')+(a.t>=now?'F':'');
      if(key!==prevKey)paths[key]+='M'+i+' '+y(a.score);
      paths[key]+='L'+(i+1)+' '+y(b.score);
      prevKey=key;
    }
    let area='';
    S.forEach((v,i)=>{if(v)area+=(area?'L':'M')+i+' '+y(v.score);});
    if(area)area+='L'+(S.length-1)+' 100L'+S.findIndex(Boolean)+' 100Z';
    let weekends='',ticks='',lastTick=-100;
    if(win.range==='day'){
      // every four hours from the shift start: 08, 12, 16, 20, 00, 04, 08
      // (by the wall clock, so a DST night still ends at 08:00)
      for(const d=new Date(wFrom);+d<=wTo;d.setHours(d.getHours()+4)){const t=+d;ticks+=`<span style="left:${pct(t)}%"${t===wTo?' class="is-end"':''}>${String(d.getHours()).padStart(2,'0')}:00</span>`;}
    }else{
      const first=new Date(wFrom);first.setHours(0,0,0,0);
      for(let d=new Date(first);+d<wTo;d.setDate(d.getDate()+1)){
        const nx=new Date(d);nx.setDate(nx.getDate()+1);
        const t=+d,dow=d.getDay(),x=(Math.max(t,wFrom)-wFrom)/step,w=(Math.min(+nx,wTo)-Math.max(t,wFrom))/step;
        if((dow===0||dow===6)&&w>0)weekends+=`<rect x="${x}" y="0" width="${w}" height="100" class="fmc-we"/>`;
        // a mark too close to the one before it (1.11. beside a Monday 2.11.) is left out
        if(t>=wFrom&&(win.range==='week'||dow===1||t===series.from)&&pct(t)-lastTick>=6&&!(now>wFrom&&now<wTo&&Math.abs(pct(t)-pct(now))<6)){ticks+=`<span style="left:${pct(t)}%">${d.getDate()}.${d.getMonth()+1}.</span>`;lastTick=+pct(t);}
      }
    }
    const band=(from,to,cls)=>`<rect x="0" y="${P(EN?from:100-to)}" width="${S.length-1}" height="${(to-from)*.92}" class="${cls}"/>`;
    const lv=FATIGUE_LEVELS;
    const bands=band(lv[2].max,100,'fmc-z4')+band(lv[1].max,lv[2].max,'fmc-z3')+band(lv[0].max,lv[1].max,'fmc-z2');
    let stops=[[100,lv[3].color],[lv[2].max,lv[3].color],[lv[2].max,lv[2].color],[lv[1].max,lv[2].color],[lv[1].max,lv[1].color],[lv[0].max,lv[1].color],[lv[0].max,lv[0].color],[0,lv[0].color]]
      .map(([v,c])=>[flip(v),c]);   // stops must rise: the energy view reads the list backwards
    if(EN)stops.reverse();
    stops=stops.map(([o,c])=>`<stop offset="${o}%" stop-color="${c}"/>`).join('');
    const gid='fmcG'+Math.random().toString(36).slice(2,8);
    const sum=monthSummary(win.range==='month'?{...series,samples:S}:{samples:S,stepHours:series.stepHours,to:wTo},now);
    if(opts.out)opts.out.sum=sum,opts.out.from=wFrom,opts.out.to=wTo,opts.out.range=win.range;
    const inMonth=now>wFrom&&now<wTo;
    // the moment now for the hover (it snaps there by the dashed line): the same number as the Tagad tile
    const nowAttr=inMonth?` data-fmc-now="${now}" data-fmc-nowv="${Math.round(lessCaf(hasCaf?caf:null,scoreAt(workerName,new Date(now)),now))}"`:'';
    const nowMark=inMonth?`<i class="fmc-now" style="left:${pct(now)}%"><b>Tagad</b></i>`:'';
    // each drink, small, on the line where it was taken
    const cafMarks=hasCaf?caf.drinks.filter(d=>d.at>=wFrom&&d.at<=wTo).map(d=>{const v=S[Math.round((d.at-wFrom)/step)];return v?`<i class="fmc-caf" style="left:${pct(d.at)}%;top:${flip(v.score)}%">${CAF_BEAN}</i>`:'';}).join(''):'';
    // the worker window leaves out the worst-moment dot: without a label it said nothing (the user)
    const peakMark=!opts.compact&&sum?.peak?`<i class="fmc-peak" style="left:${pct(sum.peak.t)}%;top:${flip(sum.peak.score)}%;--c:${getPresentation(sum.peak.score).color}"></i>`:'';
    const duties=series.duties.filter(d=>d.end>wFrom&&d.start<wTo).map(d=>{
      const a=Math.max(d.start,wFrom),b=Math.min(d.end,wTo);
      return `<i class="fmc-duty is-${d.kind==='nakts'?'night':d.kind==='diennakts'?'allday':'day'}" style="left:${pct(a)}%;width:${(100*(b-a)/span).toFixed(3)}%"></i>`;
    }).join('');
    const lvLabel=(l,mid)=>`<span class="fmc-lvl" style="top:${flip(mid)}%">${EN?ENERGY_WORD[l.key]:l.label}</span>`;
    const levelLabels=lvLabel(lv[3],(lv[2].max+100)/2)+lvLabel(lv[2],(lv[1].max+lv[2].max)/2)+lvLabel(lv[1],(lv[0].max+lv[1].max)/2);
    const data=S.map(v=>v?(v.asleep?'-':'')+v.score:'').join(',');
    const label=EN?`${workerName}: enerģija ${win.range==='day'?'maiņas dienā':win.range==='week'?'septiņās dienās':month+'. mēnesī'}. Zemā enerģijā ${sum?.highHours??0} stundas nomodā${sum?.peak?', zemākā '+(100-sum.peak.score)+'/100':''}.`
      :`${workerName}: nogurums ${win.range==='day'?'maiņas dienā':win.range==='week'?'septiņās dienās':month+'. mēnesī'}. Augstā zonā ${sum?.highHours??0} stundas nomodā${sum?.peak?', augstākais '+sum.peak.score+'/100':''}.`;
    return `<figure class="fmc${opts.compact?' is-compact':''} is-${win.range}" data-fmc="${data}" data-fmc-from="${wFrom}" data-fmc-step="${series.stepHours}"${nowAttr}>
      <div class="fmc-plot" role="img" aria-label="${escapeHtml(label)}">
        <svg viewBox="0 0 ${S.length-1} 100" preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id="${gid}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100">${stops}</linearGradient></defs>
          ${bands}${weekends}
          <path d="${area}" class="fmc-area" fill="url(#${gid})"/>
          <path d="${paths.sleep}" class="fmc-line is-sleep" stroke="url(#${gid})"/>
          <path d="${paths.sleepF}" class="fmc-line is-sleep is-future" stroke="url(#${gid})"/>
          <path d="${paths.awake}" class="fmc-line" stroke="url(#${gid})"/>
          <path d="${paths.awakeF}" class="fmc-line is-future" stroke="url(#${gid})"/>
        </svg>
        ${levelLabels}${[0,20,40,60,80,100].map(d=>`<span class="fmc-yv${d%50?' is-minor':''}" style="top:${(4+.92*(100-d)).toFixed(2)}%">${d}</span>`).join('')}${nowMark}${peakMark}${cafMarks}<i class="fmc-cursor" hidden></i><div class="fmc-tip" hidden></div>
      </div>
      <div class="fmc-duties" aria-hidden="true">${duties}</div>
      <div class="fmc-x" aria-hidden="true">${ticks}</div>
      ${opts.compact?'':`<figcaption class="fmc-key"><span class="is-line">Nomodā</span><span class="is-sleep">Miegā (pieņemts)</span>${inMonth?'<span class="is-future">Prognoze</span>':''}<span class="is-day">Diena</span><span class="is-night">Nakts</span><span class="is-allday">24h</span></figcaption>`}
    </figure>`;
  }
  function escapeHtml(v){return String(v).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));}
  // Hover/touch readout for every month curve, one delegated listener.
  function bindMonthCurveHover(){
    if(bindMonthCurveHover.done)return;bindMonthCurveHover.done=true;
    let active=null;
    const move=e=>{
      const plot=e.target.closest&&e.target.closest('.fmc-plot');
      if(active&&active!==plot){active.classList.remove('is-reading');active.querySelector('.fmc-cursor').hidden=true;active.querySelector('.fmc-tip').hidden=true;active=null;}
      if(!plot)return;
      active=plot;
      const fig=plot.closest('.fmc'),vals=fig.dataset.fmc.split(','),r=plot.getBoundingClientRect();
      const x=(e.clientX-r.left)/r.width*(vals.length-1),i=Math.max(0,Math.min(vals.length-1,Math.round(x)));
      const from=Number(fig.dataset.fmcFrom),step=Number(fig.dataset.fmcStep)*HOUR,nowAt=Number(fig.dataset.fmcNow);
      // nearer the dashed "Tagad" line than the hour beside it: read the moment now, on that line
      const atNow=nowAt&&Math.abs(x-(nowAt-from)/step)<Math.abs(x-i);
      if(!atNow&&(vals[i]===''||vals[i]===undefined))return;
      const asleep=!atNow&&vals[i][0]==='-',score=atNow?Number(fig.dataset.fmcNowv):Math.abs(Number(vals[i])),t=atNow?nowAt:from+i*step;
      const p=getPresentation(score),d=new Date(t),left=atNow?100*(nowAt-from)/step/(vals.length-1):100*i/(vals.length-1);
      const cursor=plot.querySelector('.fmc-cursor'),tip=plot.querySelector('.fmc-tip');
      cursor.hidden=!!atNow;cursor.style.left=left+'%';
      tip.hidden=false;tip.style.left=left+'%';tip.classList.toggle('is-left',left>60);
      tip.innerHTML=`<small>${atNow?'Tagad':`${d.getDate()}.${d.getMonth()+1}. ${String(d.getHours()).padStart(2,'0')}:00${t>Date.now()?' prognoze':''}`}</small><b style="color:${p.color}">${shown(score)}<span>/100</span></b><small>${shownWord(p)}${asleep?', miegā':''}</small>`;
      plot.classList.add('is-reading');
    };
    document.addEventListener('pointermove',move,{passive:true});
    document.addEventListener('pointerdown',move,{passive:true});
  }
  // On-demand scientific comparison. Never add KSS/PVT outputs to the hybrid
  // index: their units and calibrations differ. No per-card background work.
  function compareRecovery(workerName,time){
    syncFatigueCache();
    const history=gatherWorkerHistory(workerName),when=new Date(time);
    const variants=[{recoveryHomeHours:6,recoveryHours:2},{recoveryHomeHours:7,recoveryHours:3},{recoveryHomeHours:8,recoveryHours:4}];
    const results=variants.map(settings=>{
      const base=sleepTimeline(history,workerName,when,settings);
      const native=(model,metric)=>{
        if(model.comparisonVariants){
          const values=model.comparisonVariants.map(v=>({...native(v.model,metric),weight:v.weight}));
          return {...values[0],value:values.reduce((s,v)=>s+v.value*v.weight,0),inertia:values.reduce((s,v)=>s+v.inertia*v.weight,0)};
        }
        const clipped={...model,end:+when,segments:model.segments.filter(s=>s.start<+when).map(s=>({...s,end:Math.min(s.end,+when)}))};
        return window.MinkaRecoveryModel.timeline(clipped,metric).at(+when);
      };
      return {settings,hybrid:base.at(+when).score,pvt:native(base,'PVT'),kss:native(base,'KSS')};
    });
    return {time:+when,variants:results,scope:'Post-call sleep sensitivity, native model outputs; not clinical validation'};
  }
  // Explicit light sensitivity, evaluated only on request. Same sleep and night
  // plan engine, no saved assignment writes and no uncalibrated score penalty.
  async function compareLight(workerName,entry,time){
    syncFatigueCache();
    const now=new Date(time),history=gatherWorkerHistory(workerName),shift=getShiftStartEnd(entry);
    const live=window.__ns?.getPlan?.();
    const shape=window.MinkaNightHistory.shape(live?.date===entry.dateStr?{order:live.segments.map(s=>s.name),sh:live.sh,ei:live.ei}:nightPlans[entry.dateStr]);
    const actual=shape&&savedNightWindow(entry,workerName,shape);
    if(!actual)return {options:[],missingPlan:true};
    const work=mergeWorkWindows(history),options=[];
    for(let i=0;i<shape.order.length;i++){
      const order=shape.order.filter(n=>n!==workerName);order.splice(i,0,workerName);
      const plan={...shape,order},slot=savedNightWindow(entry,workerName,plan);
      if(slot.ownStart<+now&&actual.part!==i+1)continue;
      // Middle post-call sleep scenario; light ranges are not probability bounds.
      const base=sleepTimeline(history,workerName,shift.end,{recoveryHomeHours:7,recoveryHours:3},{date:entry.dateStr,from:+now,plan});
      const leaves=m=>m.comparisonVariants?m.comparisonVariants.flatMap(v=>leaves(v.model)):[m];
      const values=[];
      for(const model of leaves(base))for(const dayLux of [100,1000])for(const workLux of [10,30,100]){
        await new Promise(resolve=>setTimeout(resolve,0));
        values.push(window.MinkaLightModel.simulate(model,work,+shift.end,{dayLux,workLux}).delayHours);
      }
      const lo=Math.min(...values),hi=Math.max(...values);
      options.push({part:i+1,start:slot.ownStart,end:slot.ownEnd,delayHours:[lo,hi],ambiguous:hi-lo>12});
    }
    return {options,at:+shift.end,assumed:true};
  }
  function restWindowSummary(from,to){
    if(!from||!to||to<=from)return null;
    let nights=0,nightHours=0;
    const day=new Date(from);day.setDate(day.getDate()-1);day.setHours(22,0,0,0);
    // Describe opportunities, never assume these hours were actually slept.
    for(let i=0;i<45&&day<to;i++,day.setDate(day.getDate()+1)){
      const end=new Date(day);end.setDate(end.getDate()+1);end.setHours(8,0,0,0);
      const hours=overlapHours(day,end,from,to);nightHours+=hours;if(hours>=7)nights++;
    }
    return {hours:(to-from)/HOUR,nightHours,nights};
  }
  function forecast(workerName,entry,scenario=null,previewModels=scenario ? new Map() : null){
    syncFatigueCache();
    const iv={...getShiftStartEnd(entry),entry};
    const key=workerName+'|'+(+iv.start)+'|'+(+iv.end)+'|'+JSON.stringify(scenario);
    if(forecastCache.has(key))return forecastCache.get(key);
    const pieces=dutyPieces(iv,workerName,+iv.start,+iv.end,scenario);
    const history=scenario?gatherWorkerHistory(workerName):null;
    const times=new Set([+iv.start,+iv.end]);
    for(let t=+iv.start;t<+iv.end;t+=30*60000)times.add(t);
    pieces.forEach(p=>{times.add(p.start);times.add(p.end);});
    let peak={score:-1,time:+iv.start},ownPeak=null;
    const samples=[];
    for(const t of [...times].sort((a,b)=>a-b)){
      const score=scenario?sleepTimeline(history,workerName,new Date(t),{},scenario,previewModels).at(t).score:scoreAt(workerName,new Date(t));
      samples.push({time:t,score});
      if(score>peak.score)peak={score,time:t};
      const own=pieces.some(p=>p.inNight&&!p.rest&&t>=p.start&&t<=p.end);
      if(own&&(!ownPeak||score>ownPeak.score))ownPeak={score,time:t};
    }
    const nightPieces=pieces.filter(p=>p.inNight);
    let run=0,longest=0;
    for(const p of pieces){run=p.inNight&&p.rest?run+(p.end-p.start)/HOUR:0;longest=Math.max(longest,run);}
    const own=nightPieces.filter(p=>!p.rest),first=own[0],last=own[own.length-1];
    const before=first?nightPieces.filter(p=>p.rest&&p.end<=first.start).reduce((n,p)=>n+(p.end-p.start)/HOUR,0):0;
    const after=last?nightPieces.filter(p=>p.rest&&p.start>=last.end).reduce((n,p)=>n+(p.end-p.start)/HOUR,0):0;
    const previous=mergeWorkWindows(gatherWorkerHistory(workerName)).filter(p=>p.end<=iv.start).at(-1);
    const nightBands=[];
    const day=new Date(iv.start);day.setHours(2,0,0,0);
    while(day<iv.end){
      const end=new Date(day);end.setHours(6,0,0,0);
      const start=Math.max(+iv.start,+day),stop=Math.min(+iv.end,+end);
      if(stop>start)nightBands.push({start,end:stop});
      day.setDate(day.getDate()+1);
    }
    const earlyNightWorkSpans=window.MinkaSleepModel.merge(pieces.filter(p=>!p.rest).flatMap(p=>nightBands.map(b=>({start:Math.max(p.start,b.start),end:Math.min(p.end,b.end)}))));
    const earlyNightWorkHours=earlyNightWorkSpans.reduce((sum,p)=>sum+(p.end-p.start)/HOUR,0);
    // A second, explicitly hypothetical case: no sleep in this duty. Earlier
    // duty/home assumptions stay identical; this is not a confidence interval.
    const noSleepModel=nightPieces.length?sleepTimeline(gatherWorkerHistory(workerName),workerName,iv.end,{noSleepDutyDate:entry.dateStr},scenario,previewModels):null;
    const noSleepSamples=noSleepModel?samples.map(s=>({time:s.time,score:noSleepModel.at(s.time).score})):null;
    const result={samples,noSleepSamples,noSleepEndScore:noSleepSamples?.at(-1).score??null,nightBands,restBands:pieces.filter(p=>p.rest).map(p=>({start:p.start,end:p.end})),earlyNightWorkHours,earlyNightWorkSpans,startScore:samples[0].score,endScore:samples.at(-1).score,peak,ownPeak,restBeforeHours:before,restAfterHours:after,longestRestHours:longest,hasNightPlan:nightPieces.length>0,nightParts:nightPieces.at(-1)?.plan?.parts??null,between:restWindowSummary(previous?.end,iv.start)};
    forecastCache.set(key,result);if(forecastCache.size>60)forecastCache.delete(forecastCache.keys().next().value);
    return result;
  }

  // Read-only alternatives: use the actual night panel's settings and team.
  // A hypothetical change takes effect now; already elapsed work is preserved.
  function nightScenarios(workerName,entry,now=new Date()) {
    syncFatigueCache();
    const live=window.__ns?.getPlan?.();
    const saved=nightPlans[entry.dateStr];
    const candidate=live?.date===entry.dateStr?{order:live.segments.map(s=>s.name),sh:live.sh,ei:live.ei}:saved;
    const shape=window.MinkaNightHistory.shape(candidate);
    const actual=shape&&savedNightWindow(entry,workerName,shape);
    if(!actual||+now>=actual.end)return null;
    const key=workerName+'|'+entry.dateStr+'|'+JSON.stringify(shape)+'|'+Math.floor(+now/60000)+'|'+shape.order.map((_,i)=>{
      const order=shape.order.filter(n=>n!==workerName);order.splice(i,0,workerName);
      return savedNightWindow(entry,workerName,{...shape,order}).ownStart<=+now;
    }).join(',');
    if(scenarioCache.has(key))return scenarioCache.get(key);
    const history=gatherWorkerHistory(workerName),shift=getShiftStartEnd(entry);
    // Share across the two endpoints and the selected option's forecast.
    const previewModels=new Map();
    const options=shape.order.map((_,i)=>{
      const order=shape.order.filter(n=>n!==workerName);order.splice(i,0,workerName);
      const plan={...shape,order},window=savedNightWindow(entry,workerName,plan);
      const selected=actual.part===i+1;
      if(window.ownStart<+now&&!selected)return {part:i+1,start:window.ownStart,end:window.ownEnd,unavailable:true,selected:false};
      const scenario={date:entry.dateStr,from:+now,plan};
      const sample=t=>sleepTimeline(history,workerName,new Date(t),{},scenario,previewModels).at(t).score;
      const simulation=sleepTimeline(history,workerName,shift.end,{},scenario,previewModels);
      const sleep=simulation.sleep.map(p=>({start:Math.max(p.start,window.start),end:Math.min(p.end,window.end)})).filter(p=>p.end>p.start);
      return {part:i+1,start:window.ownStart,end:window.ownEnd,selected,unavailable:window.ownEnd<=+now,endScore:sample(window.ownEnd),shiftEndScore:sample(+shift.end),sleep};
    });
    // The headline and curve use exactly the selected alternative's assumptions.
    // Draft plans only affect the future preview, never the live/history score.
    const projection=forecast(workerName,entry,{date:entry.dateStr,from:+now,plan:shape},previewModels);
    const result={options,projection,saved:!!saved&&window.MinkaNightHistory.shape(saved)&&JSON.stringify(shape)===JSON.stringify(window.MinkaNightHistory.shape(saved)),date:entry.dateStr};
    scenarioCache.set(key,result);if(scenarioCache.size>80)scenarioCache.delete(scenarioCache.keys().next().value);
    return result;
  }

  // `dateStr` evaluates the person as of another day than the one on screen.
  // The calendar uses it to warm the cache for the neighbouring days in idle
  // time, so stepping to them does not pay for the sleep model in the click.
  // The person's correction now, in points (the card's badge and its − / + start from it).
  function manualShift(workerName) { return Math.round(manualAt(manualOf(workerName), Date.now())); }
  // The model already carries the correction (sleepTimeline); on the live view the result also says how much of it
  // there is and what the schedule alone would give (modelScore).
  function calculateFatigue(workerName, dateStr) {
    const result = modelFatigue(workerName, dateStr), shift = result && result.viewMode === 'today' ? manualShift(workerName) : 0;
    if (!shift) return result;
    return Object.assign({}, result, { modelScore: Math.max(0, Math.min(100, result.score - shift)), manual: shift });
  }
  function modelFatigue(workerName, dateStr) {
    syncFatigueCache();
    const requestedDateStr = (dateStr ? normalizeDateStr(dateStr) : '') || _getSelectedDateStr() || '';
    // A past or future view below replaces `now` with a time simulated from the
    // selected shift and never reads the live duty timer, so its score cannot
    // change until the calendar day itself rolls over. Only today's view has to
    // expire with the clock. Bucketing every date by 30 seconds meant that
    // stepping back onto a day that was already on screen recomputed the whole
    // score for every person again — the single most expensive piece of a day
    // switch on a slow machine.
    const clock = new Date();
    const todayStr = [
      String(clock.getDate()).padStart(2, '0'),
      String(clock.getMonth() + 1).padStart(2, '0'),
      clock.getFullYear()
    ].join('.');
    const rosterDay = new Date(clock);
    if (rosterDay.getHours() < 8) rosterDay.setDate(rosterDay.getDate() - 1);
    const rosterStr = [String(rosterDay.getDate()).padStart(2, '0'), String(rosterDay.getMonth()+1).padStart(2, '0'), rosterDay.getFullYear()].join('.');
    const isLiveView = requestedDateStr === todayStr || requestedDateStr === rosterStr;
    const timeBucket = isLiveView
      ? Math.floor(clock.getTime() / 30000)
      : todayStr;
    const cacheKey = [String(workerName || '').trim(), requestedDateStr, timeBucket, manualKey(workerName)].join('|');
    if (resultCache.has(cacheKey)) return resultCache.get(cacheKey);
    const history = gatherWorkerHistory(workerName);
    if (!history.length) return null;

    const realNow = new Date();
    let now = realNow;
    const today = new Date(realNow.getFullYear(), realNow.getMonth(), realNow.getDate());

    // â”€â”€ SkatÄ«juma konteksts â”€â”€
    const selectedDateStr = requestedDateStr || null;
    const selectedDate = selectedDateStr ? parseDate(selectedDateStr) : null;
    let viewMode = 'today';
    if (selectedDate && selectedDate.getTime() > today.getTime()) viewMode = 'future';
    else if (selectedDate && selectedDate.getTime() < today.getTime() && !isLiveView) viewMode = 'past';

    // NÄkotnes/pagÄtnes skatÄ«jumÄ: simulÄ“ now = izvÄ“lÄ“tÄs maiÅ†as sÄkums
    // Tas Ä¼auj aprÄ“ÄinÄt "cik noguris bija/bÅ«s darbinieks TAJÄ€ dienÄ"
    if ((viewMode === 'future' || viewMode === 'past') && selectedDate) {
      const targetEntry = history.find(function(e) { return e.dateStr === selectedDateStr; });
      if (targetEntry) {
        const tse = getShiftStartEnd(targetEntry);
        now = tse.start || new Date(selectedDate.getTime() + 8 * 3600000);
      } else {
        now = new Date(selectedDate.getTime() + 8 * 3600000);
      }
    }

    let selectedShiftEntry = null;
    if (selectedDateStr) {
      selectedShiftEntry = history.find(e => e.dateStr === selectedDateStr) || null;
    }
    let selectedShift = null;
    if (selectedShiftEntry) {
      const { start, end } = getShiftStartEnd(selectedShiftEntry);
      if (start && end) selectedShift = { entry: selectedShiftEntry, start, end };
    }

    // â”€â”€ Visi intervÄli â”€â”€
    const allIntervals = [];
    for (const e of history) {
      for (const iv of getShiftIntervals(e)) {
        if (iv && iv.start && iv.end) {
          allIntervals.push(iv);
        }
      }
    }

    // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    //  1) "TAGAD DEÅ½ÅªRÄ€"
    // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    // Dzīvo DOM dežūras taimeri lieto TIKAI šodienas skatā — tas atspoguļo
    // reālo tagad. Pagātnes/nākotnes skatā tas nepareizi "pieliptu" citai
    // dienai; tur dežūru nosakām pēc simulētā `now` un intervāliem.
    const domDuty = (viewMode === 'today') ? _getOnDutyFromDom(workerName) : null;

    // MeklÄ“jam intervÄlu kurÄ iekrÄ«t NOW
    let currentInterval = null;
    for (const iv of allIntervals) {
      if (now >= iv.start && now < iv.end) {
        // Alt intervāls no NĀKOTNES ieraksta nav īsta aktīva dežūra.
        // (24h maiņas alt sniedzas dienu atpakaļ; rītdienas maiņa nedrīkst
        //  padarīt cilvēku "dežūrā" šodien.) Tāds pats fikss kā 2./score sekcijās.
        if (iv.alt) {
          const ps = getShiftStartEnd(iv.entry);
          if (ps.start && ps.start > now) continue;
        }
        if (!currentInterval || iv.end > currentInterval.end) {
          currentInterval = iv;
        }
      }
    }

    let onDuty = false;
    let currentShift = null;
    let currentShiftEnd = null;
    let hoursToShiftEnd = -1;

    if (domDuty && domDuty.msLeft > 0) {
      // DOM timer saka â€” cilvÄ“ks ir deÅ¾Å«rÄ
      onDuty = true;
      currentShiftEnd = domDuty.end;
      hoursToShiftEnd = Math.max(0, domDuty.msLeft / 3600000);

      let best = null, bestDiff = Infinity;
      for (const iv of allIntervals) {
        const diff = Math.abs(iv.end - currentShiftEnd);
        if (diff < bestDiff) { bestDiff = diff; best = iv; }
      }
      if (best && bestDiff <= 30 * 60 * 1000) {
        currentShift = best.entry;
        // A countdown is rounded and may be stale. The roster owns the end time.
        currentShiftEnd = best.end;
        hoursToShiftEnd = Math.max(0, (best.end - now) / HOUR);
        currentInterval = best; // SaglabÄjam lai izslÄ“gtu no "pÄ“dÄ“jÄs maiÅ†as"
      } else {
        currentShift = { hours: (hoursToShiftEnd > 12 ? 24 : 12), type: (hoursToShiftEnd > 12 ? 'DIENNAKTS' : 'NAKTS'), isNight: (hoursToShiftEnd <= 12) };
      }
    } else if (currentInterval) {
      onDuty = true;
      currentShift = currentInterval.entry;
      currentShiftEnd = currentInterval.end;
      hoursToShiftEnd = Math.max(0, (currentShiftEnd - now) / 3600000);
    }

    // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    //  2) PÄ’DÄ’JÄ€ PABEIGTÄ€ MAIÅ…A
    //     SVARÄªGI: meklÄ“jam pÄ“c BEIGU LAIKA, nevis datuma!
    //     Ja cilvÄ“ks tagad ir deÅ¾Å«rÄ â€” Å¡o maiÅ†u IZSLÄ’DZAM.
    // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    let lastShift = null;
    let lastShiftEnd = null;
    let hoursSinceLastShift = -1;

    let bestLastEnd = null;
    let bestLastEntry = null;

    for (const iv of allIntervals) {
      // IntervÄls jau beidzies
      if (iv.end > now) continue;

      // Ja cilvÄ“ks ir deÅ¾Å«rÄ â€” nedrÄ«kst Å†emt AKTÄªVO maiÅ†u kÄ "pÄ“dÄ“jo beidzies"
      if (onDuty && currentInterval) {
        // PÄrbaudÄm vai Å¡is ir tas pats entry kÄ aktÄ«vais
        if (iv.entry === currentInterval.entry) continue;
      }

      // Alt intervÄls no NÄ€KOTNES ieraksta â€” ignorÄ“jam
      // (piemÄ“ram, rÄ«t ir 24h maiÅ†a, tÄs alt beidzas Å¡odien â€” bet tÄ nav "pÄ“dÄ“jÄ maiÅ†a")
      if (iv.alt) {
        const primarySE = getShiftStartEnd(iv.entry);
        if (primarySE.start && primarySE.start > now) continue;
      }

      if (!bestLastEnd || iv.end > bestLastEnd) {
        bestLastEnd = iv.end;
        bestLastEntry = iv.entry;
      }
    }

    if (bestLastEnd && bestLastEntry) {
      lastShift = bestLastEntry;
      lastShiftEnd = bestLastEnd;
      hoursSinceLastShift = Math.max(0, (now - lastShiftEnd) / 3600000);
    }

    // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    //  3) NÄ€KAMÄ€ MAIÅ…A
    // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    let nextShift = null;
    let nextShiftStart = null;

    for (const iv of allIntervals) {
      if (iv.alt) continue;
      if (iv.start > now) {
        if (!nextShiftStart || iv.start < nextShiftStart) {
          nextShiftStart = iv.start;
          nextShift = iv.entry;
        }
      }
    }

    // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    //  4) NEDÄ’Ä»AS STATISTIKA
    //     Ja skatÄmies nÄkotni/pagÄtni, rÄ“ÄinÄm nedÄ“Ä¼u
    //     ap IZVÄ’LÄ’TO datumu, nevis Å¡odienu.
    // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    // "Konteksta diena" â€” datums, kuru lietotÄjs skatÄs
    const contextDay = (selectedDate && (viewMode === 'future' || viewMode === 'past'))
      ? selectedDate
      : today;

    // Ritošs 7 dienu logs, kas beidzas pie `now` (novērtējuma brīža), NEVIS
    // kalendārā Pr–Sv nedēļa. Kalendārā nedēļa pirmdienā nullējas, tāpēc smags
    // Pk–Sv tika ignorēts — ritošais logs godīgi rāda pēdējās 7×24h slodzi.
    void contextDay;
    const weekEndTs = now.getTime();
    const weekStartTs = weekEndTs - 7 * 86400000;
    const recentShifts = history.filter(e => {
      const se = getShiftStartEnd(e);
      const t = (se.start || e.date).getTime();
      return se.end && se.end.getTime() > weekStartTs && t < weekEndTs;
    });
    const workWindows = mergeWorkWindows(history);
    const weeklyHours = Math.round(workWindows.reduce((sum, iv) => sum + overlapHours(iv.start, iv.end, weekStartTs, weekEndTs), 0) * 100) / 100;
    const shiftsThisWeek = recentShifts.length;
    // TĪRĀS nakts maiņas (12h nakts) — 24h/diennakts ir atsevišķa kategorija un
    // tām ir savs sods, citādi viena diennakts tiktu sodīta gan kā nakts, gan kā 24h.
    const is24h = (e) => (e.hours >= 24) || String(e.type || '').toUpperCase() === 'DIENNAKTS';
    const nightShiftsThisWeek = recentShifts.filter(e => e.isNight && !is24h(e)).length;

    // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    //  5) ATPÅªTAS PÄ€RBAUDE
    // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    let shortRests = 0;
    let minRestHours = Infinity;
    for (let i = 1; i < workWindows.length; i++) {
      const prev = workWindows[i-1], curr = workWindows[i];
      if (+curr.start < weekStartTs || +curr.start > weekEndTs) continue;
      const restHrs = (curr.start-prev.end)/HOUR;
      if (restHrs >= 0 && restHrs < minRestHours) minRestHours = restHrs;
      if (restHrs >= 0 && restHrs < THRESHOLDS.minRestHours) shortRests++;
    }
    if (minRestHours === Infinity) minRestHours = -1;

    // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
    //  6) NÄ€KAMÄ€ BRÄªVDIENA
    // â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

    let nextDayOff = null;
    const dayOffBase = selectedDate && viewMode !== 'today' ? selectedDate : today;
    for (let i = 1; i <= 14; i++) {
      const checkDate = new Date(dayOffBase);
      checkDate.setDate(checkDate.getDate() + i);
      const endDate = new Date(checkDate); endDate.setDate(endDate.getDate() + 1);
      // No entry outside the loaded roster does not establish a day off.
      const key = [String(checkDate.getDate()).padStart(2,'0'), String(checkDate.getMonth()+1).padStart(2,'0'), checkDate.getFullYear()].join('.');
      const covered = [window.__grafiksStore, window.__grafiksStoreRad].some(store =>
        Object.values(store || {}).some(days => Array.isArray(days) && days.some(day => normalizeDateStr(day.date) === key)));
      if (!covered) continue;
      if (!workWindows.some(iv => iv.start < endDate && iv.end > checkDate)) { nextDayOff = checkDate; break; }
    }




    // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
    //  SCORE v8 â€” AtpÅ«ta AP Å ODIENU (ne pÄ“dÄ“jÄ maiÅ†a periodÄ)
    //
    //  LoÄ£ika:
    //   1) Atrodam pÄ“dÄ“jo PABEIGTO maiÅ†u (pirms now)
    //   2) AprÄ“ÄinÄm atpÅ«tu no tÄs beigÄm lÄ«dz now (vai nÄkamÄs maiÅ†as sÄkumam)
    //   3) Score balstÄs uz Å¡o atpÅ«tu
    // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

    // Published UMP dynamics with explicitly assumed sleep opportunities.
    // The display index is a product mapping, not measured sleepiness or probability.
    const load = calculateScheduleLoad(history, workerName, now);
    const scoreReasons = [];
    const detail=components(load,now);
    const rawScore=detail.raw,score=detail.score;
    if (!load.precomputed) {   // the precomputed score carries no UMP parts (the modal reads them via localOnly)
      scoreReasons.push({type:'info', text:'UMP prognozētās lēnās reakcijas', pts:detail.lapses.toFixed(1)});
      scoreReasons.push({type:'info', text:'Miega un nomoda ietekme', pts:detail.homeostaticLapses.toFixed(1)});
      scoreReasons.push({type:'info', text:'Diennakts ritma ietekme', pts:(detail.circadianLapses>=0?'+':'')+detail.circadianLapses.toFixed(1)});
    }
    if (load.night) {
      const n = load.night;
      scoreReasons.push({type:'info', text:'Līdz šim nakts plānā: ' + formatDuration(n.workHours) + ' darbam un ' + formatDuration(n.restHours) + ' atpūtai. Bez pārtraukuma — līdz ' + formatDuration(n.longestRestHours) + '. Tas nenozīmē, ka šis laiks nogulēts.', pts:''});
    }
    if (rawScore > 100) scoreReasons.push({type:'info', text:'Skala beidzas pie 100', pts:String(100 - rawScore)});
    scoreReasons.push({type:'info', text:'Skaitlis ir aprēķināts pēc grafika. Lietotne nezina, cik patiesībā gulēts un vai atpūtu pārtrauca darbs.', pts:''});

    const presentation = getPresentation(score);
    const result = {
      workerName, nightRest: load.night, modelVersion: 17, sleepModel:load,
      score, level: presentation.level, levelClass: presentation.levelClass, scoreReasons,
      weeklyHours, shiftsThisWeek, nightShiftsThisWeek,
      lastShift, lastShiftEnd, hoursSinceLastShift,
      onDuty, currentShift, currentShiftEnd, hoursToShiftEnd,
      shortRests, minRestHours,
      nextShift, nextDayOff, recentShifts,
      viewMode, selectedDateStr, selectedShift, evaluatedAt: +now,
      contextLabel: viewMode !== 'today' ? 'Prognoze maiņas sākumā' : 'Tagad',
    };
    resultCache.set(cacheKey, result);
    // A month of days x everyone on them (~3 KB each): at 200 a few far day jumps pushed out the days
    // already seen, and going back rebuilt every card's sleep model in the click.
    if (resultCache.size > 1500) {
      const oldestKey = resultCache.keys().next().value;
      resultCache.delete(oldestKey);
    }
    return result;
  }

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  //  UI KOMPONENTES
  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  //  TENDENCES GRAFIKS (28 dienas)
  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  //  TENDENCES GRAFIKS v2 â€” smooth bezier + interactive tooltip
  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•


  // â”€â”€ Tooltip binding â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  let _tt = null;
  function bindChartTooltips() {
    document.querySelectorAll('.fatigue-tendency-chart:not([data-tt])').forEach(chartEl => {
      chartEl.setAttribute('data-tt','1');
      let data;
      try { data = JSON.parse(decodeURIComponent(chartEl.getAttribute('data-chart') || '')); } catch(e) { return; }
      const svg = chartEl.querySelector('svg');
      const hover = chartEl.querySelector('.ft-hover');
      if (!hover || !svg) return;
      const days = data.length;
      const padL = 28, padR = 8, W = 340;

      function idx(cx) {
        const r = svg.getBoundingClientRect();
        const xn = (cx - r.left - (padL/W)*r.width) / ((W-padL-padR)/W*r.width);
        return Math.max(0, Math.min(days-1, Math.round(xn*(days-1))));
      }

      function tip(e) {
        if (!_tt) { _tt = document.createElement('div'); _tt.className='ft-tooltip'; document.body.appendChild(_tt); }
        const d = data[idx(e.clientX)];
        if (!d) return;
        const col = d.s>=75?'#ff3d5a':d.s>=50?'#ff8c42':d.s>=25?'#f5c518':'#00e67a';
        const shift = d.k ? (d.k === 'nakts' ? '🌙 Nakts maiņa' : d.k === 'diennakts' ? '🕛 Diennakts' : '☀️ Dienas maiņa') : '— Brīvdiena';
        _tt.innerHTML = `<div class="ft-tt-date">${d.l}</div><div class="ft-tt-score" style="color:${col}">${d.s}<span>/100</span></div><div class="ft-tt-shift">${shift}</div>`;
        _tt.style.cssText = `left:${e.clientX}px;top:${e.clientY}px`;
        _tt.classList.add('visible');
      }
      hover.addEventListener('mousemove', tip);
      hover.addEventListener('mouseleave', () => _tt && _tt.classList.remove('visible'));
    });
  }

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  //  MINI JOSLA
  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

  function createMiniBar(fatigue) {
    if (!fatigue) return '';
    const pct = fatigue.score;
    return `<div class="fatigue-mini" title="Nogurums: ${pct}% - ${fatigue.level}">` +
      `<div class="fatigue-mini-track">` +
        `<div class="fatigue-mini-fill ${fatigue.levelClass}" style="width:${pct}%"></div>` +
      `</div>` +
      `<span class="fatigue-mini-label ${fatigue.levelClass}">${pct}%</span>` +
    `</div>`;
  }

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  //  DETAÄ»U PANELIS â€” WHOOP ring header, same rows as before
  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•


  function createDetailPanel(fatigue) {
    if (!fatigue) {
      return `<div class="fatigue-panel fatigue-tab-panel"><div class="fatigue-nodata">Lai aprēķinātu nogurumu, vajadzīgs darba grafiks.</div></div>`;
    }

    const f = fatigue;
    const now = new Date();
    const target=f.selectedShift?.entry||f.currentShift;
    const comparison=target?.date?nightScenarios(f.workerName,target,now):null;
    const projection=comparison?.projection||(target?.date?forecast(f.workerName,target):null);

    const okIcon = `<span class="fatigue-ok">${fluentIcon('checkmark')}</span>`;
    const warnIcon = `<span class="fatigue-warn">${fluentIcon('warning')}</span>`;
    const rows = [];
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    // 1. Weekly hours
    const hoursOk = f.weeklyHours < THRESHOLDS.weeklyHoursWarn;
    rows.push(`<div class="fatigue-row">
      <span class="${hoursOk?'fatigue-neutral':'fatigue-warn'}">${fluentIcon('clock')}</span>
      <span class="fatigue-row-label">Darbs pēdējās 7 dienās</span>
      <span class="fatigue-row-val ${hoursOk ? '' : 'fatigue-val-warn'}">${formatRemaining(f.weeklyHours).replace(' 00m', '')}</span>
    </div>`);

    // 2. Shifts this week
    const shiftsOk = f.shiftsThisWeek < THRESHOLDS.shiftsPerWeekWarn;
    const shiftsWord = f.shiftsThisWeek === 1 ? '1 maiņa' : f.shiftsThisWeek + ' maiņas';
    rows.push(`<div class="fatigue-row">
      <span class="${shiftsOk?'fatigue-neutral':'fatigue-warn'}">${fluentIcon('calendar_ltr')}</span>
      <span class="fatigue-row-label">Maiņas pēdējās 7 dienās</span>
      <span class="fatigue-row-val ${shiftsOk ? '' : 'fatigue-val-warn'}">${shiftsWord}</span>
    </div>`);

    // 3. Status
    if (f.viewMode === 'future' && f.selectedShift && f.selectedShift.entry) {
      const s = f.selectedShift;
      const sIcon = shiftKindIcon(s.entry);
      const hrsToStart = (s.start - now) / 3600000;
      const hrsToEnd = (s.end - now) / 3600000;
      rows.push(`<div class="fatigue-row">
        <span class="fatigue-ok">${sIcon}</span>
        <span class="fatigue-row-label">Izvēlētā maiņa — ${s.entry.hours}h</span>
        <span class="fatigue-row-val">${formatDateShort(s.entry.dateStr)}</span>
      </div>`);
      if (hrsToStart > 0)
        rows.push(`<div class="fatigue-row">${okIcon}<span class="fatigue-row-label">Sāksies pēc</span><span class="fatigue-row-val">${formatRemaining(hrsToStart)}</span></div>`);
      else if (hrsToEnd > 0)
        rows.push(`<div class="fatigue-row">${okIcon}<span class="fatigue-row-label">Beigsies pēc</span><span class="fatigue-row-val">${formatRemaining(hrsToEnd)}</span></div>`);

    } else if (f.onDuty && f.currentShift && f.viewMode !== 'future') {
      const curIcon = shiftKindIcon(f.currentShift);
      rows.push(`<div class="fatigue-row">
        <span class="fatigue-ok">${curIcon}</span>
        <span class="fatigue-row-label">${f.viewMode === 'past' ? 'Maiņa šajā datumā' : 'Pašlaik darbā'} — ${f.currentShift.hours}h</span>
        <span class="fatigue-row-val">${f.viewMode === 'past' ? 'Tolaik atlikušas ' : 'Vēl '}${formatRemaining(f.hoursToShiftEnd)}</span>
      </div>`);

    } else if (f.viewMode !== 'future' && f.hoursSinceLastShift >= 0 && f.lastShift) {
      const lastIcon = shiftKindIcon(f.lastShift);
      const restText = formatDuration(f.hoursSinceLastShift);
      rows.push(`<div class="fatigue-row">
        <span class="fatigue-ok">${lastIcon}</span>
        <span class="fatigue-row-label">Kopš maiņas beigām</span>
        <span class="fatigue-row-val">${restText}</span>
      </div>`);
    }

    // 4. Next shift
    if (f.nextShift && !(f.viewMode === 'future' && f.selectedShift && f.selectedShift.entry && f.nextShift.dateStr === f.selectedShift.entry.dateStr)) {
      const nIcon = shiftKindIcon(f.nextShift);
      const nKind = shiftKind(f.nextShift);
      rows.push(`<div class="fatigue-row">
        <span class="fatigue-ok">${nIcon}</span>
        <span class="fatigue-row-label">Nākamā maiņa</span>
        <span class="fatigue-row-val">${formatDateShort(f.nextShift.dateStr)} — ${f.nextShift.hours}h ${nKind === 'nakts' ? 'naktī' : nKind === 'diena' ? 'dienā' : ''}</span>
      </div>`);
    }

    // 5. Next day off
    if (f.nextDayOff) {
      const diffDays = Math.round((f.nextDayOff - todayMidnight) / 86400000);
      let offText;
      if (f.viewMode !== 'today') offText = formatDateShort(`${f.nextDayOff.getDate()}.${f.nextDayOff.getMonth()+1}.${f.nextDayOff.getFullYear()}`);
      else if (diffDays <= 0) offText = 'šodien';
      else if (diffDays === 1) offText = 'rīt';
      else if (diffDays === 2) offText = 'parīt';
      else offText = 'pēc ' + diffDays + ' dienām';
      rows.push(`<div class="fatigue-row">
        ${okIcon}
        <span class="fatigue-row-label">Nākamā pilnā brīvdiena</span>
        <span class="fatigue-row-val">${offText}</span>
      </div>`);
    }

    // 6. Problems
    if (f.shortRests > 0) {
      const timesWord = f.shortRests === 1 ? '1 reize' : f.shortRests + ' reizes';
      rows.push(`<div class="fatigue-row fatigue-row-problem">
        ${warnIcon}
        <span class="fatigue-row-label">Starp maiņām mazāk par 11h</span>
        <span class="fatigue-row-val fatigue-val-warn">${timesWord} — īsākais ${formatDuration(f.minRestHours)}</span>
      </div>`);
    }
    if (f.nightShiftsThisWeek >= 3) {
      rows.push(`<div class="fatigue-row fatigue-row-problem">
        ${warnIcon}
        <span class="fatigue-row-label">Nakts maiņas pēdējās 7 dienās</span>
        <span class="fatigue-row-val fatigue-val-warn">${f.nightShiftsThisWeek} maiņas</span>
      </div>`);
    }

    const assumptions=sleepAssumptions(f.workerName);
    const shiftEnd=f.currentShiftEnd||f.selectedShift?.end;
    // the caffeine still in the body at that moment, as the side card counts it (calendar.js getSideFatigue)
    const caf=cafOf(f.workerName),less=(v,t)=>lessCaf(caf,v,t);
    const current=getPresentation(less(f.score,f.evaluatedAt||+now));
    const ending=projection?getPresentation(less(projection.endScore,shiftEnd)):null;
    const timeValue=f.viewMode==='future'&&f.selectedShift
      ? formatRemaining(Math.max(0,(f.selectedShift.start-now)/HOUR))
      : f.viewMode==='today'&&f.onDuty ? formatRemaining(f.hoursToShiftEnd)
      : f.viewMode==='past'&&shiftEnd ? new Date(shiftEnd).toLocaleTimeString('lv-LV',{hour:'2-digit',minute:'2-digit'})
      : f.hoursSinceLastShift>=0 ? formatRemaining(f.hoursSinceLastShift) : '—';
    const timeLabel=f.viewMode==='future'?'Maiņa sāksies pēc':f.viewMode==='today'&&f.onDuty?'Līdz maiņas beigām':f.viewMode==='past'?'Maiņas beigas':'Kopš maiņas beigām';
    const timeOnly=t=>new Date(t).toLocaleTimeString('lv-LV',{hour:'2-digit',minute:'2-digit'});
    /* A night part (the user's mockup): its number in its own M3 shape and colour, the work time, the sleep it leaves in big
       type, the night as one bar (work and sleep) with its hour marks, then the two numbers that matter: at the part's end
       and at 08:00, in energy or fatigue as the switch says. */
    const PART_LOOK=[[9,.07,'#a8c8ff'],[8,.1,'#ffc94a'],[4,.18,'#8ee6b8'],[6,.1,'#ffb8c2']];
    const nightCard=o=>{
      const total=(o.sleep||[]).reduce((sum,p)=>sum+p.end-p.start,0)/HOUR;
      const first=comparison.options[0].start,last=comparison.options.at(-1).end;
      const bar=(start,end,kind)=>`<i class="is-${kind}" style="left:${100*(start-first)/(last-first)}%;width:${100*(end-start)/(last-first)}%"></i>`;
      const longest=Math.max(0,...(o.sleep||[]).map(p=>(p.end-p.start)/HOUR));
      const marks=[first,...comparison.options.map(x=>x.end)].map(t=>`<span style="left:${100*(t-first)/(last-first)}%">${timeOnly(t)}</span>`).join('');
      const look=PART_LOOK[(o.part-1)%PART_LOOK.length];
      const num=`<span class="fe-part-n" style="--t:${look[2]}"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="${feCookie(look[0],look[1])}"/></svg><b>${o.part}</b></span>`;
      const head=`<div class="fe-part-head">${num}<div class="fe-part-when"><span class="fe-part-time">${feIcon('work')}${timeOnly(o.start)}–${timeOnly(o.end)}</span></div>${o.selected?'<span class="fe-part-check" title="Pēc plāna" aria-label="Pēc plāna"><svg viewBox="0 -960 960 960"><path d="m382-354 339-339q12-12 28-12t28 12q12 12 12 28.5T777-636L410-268q-12 12-28 12t-28-12L182-440q-12-12-11.5-28.5T183-497q12-12 28.5-12t28.5 12l142 143Z"/></svg></span>':''}</div>`;
      if(o.unavailable)return `<div class="fe-part is-unavailable">${head}<strong class="fe-part-past">Jau sākusies</strong></div>`;
      const sleepTimes=(o.sleep||[]).map(p=>`${timeOnly(p.start)}–${timeOnly(p.end)}`).join(' un ');
      const sc=(v,t)=>(v=less(v,t),`<b style="color:${getPresentation(v).color}">${energyOn()?feIcon('bolt'):''}${shown(v)}</b>`);   // the energy sign, as on the side cards
      return `<div class="fe-part${o.selected?' is-selected':''}">${head}`
        +`<div class="fe-part-sleep">${feIcon('bedtime')}<b>${feDur(total)}</b><small>miegam*</small></div>`
        +`<div class="fe-axis" aria-hidden="true"><div class="fe-axis-marks">${marks}</div><div class="fe-axis-bar">${bar(o.start,o.end,'work')}${(o.sleep||[]).map(p=>bar(p.start,p.end,'sleep')).join('')}</div></div>`
        +`<div class="fe-part-times" title="${(o.sleep||[]).length>1?o.sleep.length+' posmos, garākais '+feDur(longest):''}">${sleepTimes?'Miegs '+sleepTimes:'Miegs nav paredzēts'}</div>`
        +`<div class="fe-part-scores"><span>Pēc daļas ${sc(o.endScore,o.end)}</span><span>Rītā ${timeOnly(shiftEnd)} ${sc(o.shiftEndScore,shiftEnd)}</span></div></div>`;
    };
    // With the night parts shown, the footnote joins their note line (one row less).
    const footnote=`Aptuvena prognoze, nevis mērījums.${f.sleepModel.estimatedHistoryNights?' Daļa vēstures aplēsta pēc ieradumiem.':''}`;
    const ownPart=comparison?.options.find(o=>o.selected)?.part||null;   // the part this person works tonight
    const EN=energyOn();
    const comparisonHtml=comparison?`<section class="fe-parts"><div class="fe-parts-head"><h3>Kuru nakts daļu strādāt?</h3><div class="fe-legend"><span class="is-work">Darbs</span><span class="is-sleep">Miegs*</span></div></div><div class="fe-part-grid" style="--fh-parts:${comparison.options.length}">${comparison.options.map(nightCard).join('')}</div><p class="fe-note">* ${assumptions.latencyMinutes} min iemigšanai.${comparison.saved?'':' Nesaglabāts plāns.'} ${footnote}</p></section>`:'';
    // The person's fatigue on the card's scale (same curve as Statistika):
    // the month, or the shift day / seven days around it (fhMonthHtml).
    const monthHtml=fhMonthHtml(f);
    return `<div class="fatigue-panel fatigue-tab-panel mk-detail-fatigue fh-health ${f.levelClass}">
      <section class="fe-tiles" aria-label="Svarīgākais">
        <div class="fe-tile is-now" style="--t:${current.color}">${feIcon('bolt')}<div class="fe-tile-text"><span class="fe-num"><b>${shown(current.score)}</b><small>/100</small></span><span class="fe-sub">${f.viewMode==='today'?'Tagad':'Maiņas sākumā'}</span><em>${shownWord(current)}<span class="fe-em-tail"> ${energyOn()?'enerģija':'nogurums'}</span></em></div></div>
        <div class="fe-tile is-end" style="--t:${ending?.color||'#aeb9c4'}">${feIcon('flag')}<div class="fe-tile-text"><span class="fe-num"><b>${ending?shown(ending.score):'—'}</b>${ending?'<small>/100</small>':''}</span><span class="fe-sub">Maiņas beigās</span>${ownPart?`<em>Strādā ${ownPart}. no ${comparison.options.length} daļām</em>`:projection?.hasNightPlan&&projection.nightParts?`<em>Nakts dalīta ${projection.nightParts} daļās</em>`:target?`<em>${target.hours} h dežūra</em>`:''}</div></div>
        <div class="fe-tile is-time">${feIcon('schedule')}<div class="fe-tile-text"><span class="fe-num fe-num--time">${String(timeValue).replace(/^(\d+)h (\d+)m$/,'$1 h $2 min')}</span><span class="fe-sub">${f.viewMode==='today'&&f.onDuty&&shiftEnd?'Līdz '+timeOnly(shiftEnd):timeLabel}</span></div></div>
      </section>
      ${monthHtml}
      ${comparisonHtml}

      <dialog class="fe-how-dlg" aria-labelledby="fe-how-t">
        <div class="fe-how-head"><h3 id="fe-how-t">Kā aprēķina ${EN?'enerģiju':'nogurumu'}</h3><button type="button" class="fe-how-x" data-fe-how-close>${feIcon('close')}Aizvērt</button></div>
        <ol class="fe-how-steps">
          <li><b>Grafiks:</b> nostrādātās stundas un nakts maiņas pēc kārtas.</li>
          <li><b>Miegs:</b> 8 h naktī, pēc nakts dežūras miegs dienā.</li>
          <li><b>Dežūras pēc kārtas</b> nogurdina arvien vairāk.</li>
          <li><b>${EN?'100 = pilnīgi atpūties, 0 = pilnīgi noguris.':'0 = pilnīgi atpūties, 100 = pilnīgi noguris.'}</b></li>
        </ol>
        <div class="fe-how-zones">${(EN?FATIGUE_LEVELS.slice().reverse():FATIGUE_LEVELS).map(l=>{const i=FATIGUE_LEVELS.indexOf(l),lo=i?FATIGUE_LEVELS[i-1].max:0;return `<span style="--t:${l.color}"><b>${EN?ENERGY_WORD[l.key]:l.label}</b>${EN?(100-l.max)+'–'+(100-lo):lo+'–'+l.max}</span>`;}).join('')}</div>
        <h4>Ko šoreiz ņēma vērā</h4>
        <div class="fe-how-facts">${rows.join('').replace(/fatigue-row-label">([^<]*)</g,(m,l)=>'fatigue-row-label">'+feShortLabel(l)+'<')}</div>
        <details class="fh-model-details"><summary>Par modeli un skalu</summary><button type="button" class="fh-research-button" data-fatigue-compare>Salīdzināt ar 2024. gada modeli</button><p data-fatigue-comparison-output aria-live="polite"></p>${f.sleepModel.estimatedHistoryNights?`<p>${f.sleepModel.estimatedHistoryNights} agrākām naktīm trūkst plāna. Aplēse izmanto daļu biežumu un 00:00–07:20 logu. Šie laiki nav vēsturiski apstiprināti; 3 cilvēkiem pielāgota relatīvā nakts pozīcija. Variantu rezultāti: ${f.sleepModel.historyRange.join('–')}/100, nevis ticamības intervāls.</p>`:''}<p>UMP miega/nomoda prognoze apvienota ar eksperimentālu dežūras slodzes komponenti. Slodzes griesti 50, uzkrāšanās laika konstante 24h, atpūtas dežūrā 48h, ārpus darba pieņemtajā miegā 16h un nomodā 96h. Tās ir pakāpeniskas samazināšanās konstantes, nevis pilnas atkopšanās ilgums. Atkopšanās parāds: katra nakts vai diennakts dežūra atstāj parādu, kas dziest ar laika konstanti 36h (dienas dežūra ceturtdaļu no tā). Parāds, kas paliek pēc apmēram trim brīvām dienām, netiek skaitīts. Lielāks parāds liek jaunajai slodzei augt augstāk un ātrāk, un atpūta darbojas lēnāk. Tas kalibrēts pēc komandas pieredzes (diennakts pēc vienas brīvas dienas ap 90), nevis pēc klīniska pētījuma. Šie svari ir lietotnes pieņēmumi, nevis klīniski validēti koeficienti. 0–100 nav procents vai medicīnisks slieksnis. Netiek noteikts melatonīna daudzums vai pamošanās inerce. Parastās naktīs pieņemta 8h miega iespēja no 23.00. Pēc nakts dežūras salīdzināti trīs varianti: 2h dienā un 6h naktī, 3h un 7h, 4h un 8h. Katrā miegā atvēlētas 15min iemigšanai. Galvenais skaitlis ir šo variantu vidējais. Varianti un vienādie svari ir lietotnes pieņēmumi, nevis izmērītas varbūtības. Dienas miega iespēja sākas stundu pēc darba; darba intervāli tiek izslēgti. Darba laiks ir izslēgts. Faktiskais miegs nav zināms.</p></details>
      </dialog>
      ${comparison?'':`<p class="fh-footnote">${footnote}</p>`}
    </div>`;
  }


  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  //  INTEGRÄ€CIJA
  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•

  function injectDutyBlockBars() {
    return; // Disabled: calendar.js handles duty block fatigue bars
    document.querySelectorAll('.duty-block[data-worker]').forEach(block => {
      if (block.querySelector('.fatigue-mini')) return;
      const name = block.getAttribute('data-worker');
      if (!name) return;
      const fatigue = calculateFatigue(name);
      const html = createMiniBar(fatigue);
      if (!html) return;
      const badgeRow = block.querySelector('.badge-row');
      if (badgeRow) badgeRow.insertAdjacentHTML('afterend', html);
      else block.insertAdjacentHTML('beforeend', html);
    });
  }

  function injectCardBars() {
    return; // Disabled: calendar.js handles card fatigue bars
    document.querySelectorAll('.card[data-worker]').forEach(card => {
      if (card.querySelector('.fatigue-mini')) return;
      const name = card.getAttribute('data-worker');
      if (!name) return;
      const fatigue = calculateFatigue(name);
      if (!fatigue) return;
      card.insertAdjacentHTML('beforeend', createMiniBar(fatigue));
    });
  }

  /* Mēnesis / Nedēļa / Diena over the same curve. The worker window opens on
     the month; a tap on a side card's fatigue opens it on the shift day.
     Remembered while the window is open, reset by the next opening. */
  let curveRange='month';
  function setCurveRange(range){curveRange=['day','week','month'].includes(range)?range:'month';}
  // The app's one switch motion (MinkaMotion.liquid, as the window's tabs):
  // a pill under the pressed button, its edges on two springs, so it
  // stretches toward the new choice and settles; the curve swaps at once.
  function fhRangePill(bar,prevBtn,nextBtn,animate){
    const MM=window.MinkaMotion;
    if(!bar||!nextBtn||!MM||!MM.liquid)return;
    let pill=bar.querySelector(':scope > .fh-range-pill');
    if(!pill){pill=document.createElement('span');pill.className='fh-range-pill';pill.setAttribute('aria-hidden','true');bar.prepend(pill);}
    if(MM.liquid(pill,bar,nextBtn,{from:prevBtn,animate:!!animate&&!!prevBtn&&prevBtn!==nextBtn}))bar.classList.add('has-pill');
    else{pill.remove();bar.classList.remove('has-pill');}
  }
  // Switching keeps the header and its switch (the same pill rides on, as in
  // the window's tabs); only the title, facts and curve are swapped. The new
  // curve comes in on M3's shared X axis: from the side of the choice made,
  // a short slide and fade (transform + opacity, compositor only), never
  // from nothing.
  function fhSwitchRange(container,was){
    const section=container.querySelector('.fh-month');
    if(!section)return;
    const tpl=document.createElement('template');
    tpl.innerHTML=fhMonthHtml(calculateFatigue(container.dataset.worker)).trim();
    const fresh=tpl.content.firstElementChild;
    if(!fresh)return;
    const swap=sel=>{const a=section.querySelector(sel),b=fresh.querySelector(sel);if(a&&b)a.replaceWith(b);return b;};
    swap('.fe-mh');   // the hidden title's period follows the range
    swap('.fmc');
    feTickRoom(container);
    const bar=section.querySelector('.fh-range');
    if(bar){
      bar.querySelectorAll('[data-fmc-range]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.fmcRange===curveRange)));
      const next=bar.querySelector('[data-fmc-range="'+curveRange+'"]');
      fhRangePill(bar,bar.querySelector('[data-fmc-range="'+was+'"]'),next,true);
      if(next)next.focus({preventScroll:true});
    }
  }
  // the schedule facts in the "how" dialog: a few words each, the value says the rest
  const FE_SHORT=[[/^Darbs pēdējās 7 dienās$/,'darbā 7 dienās'],[/^Maiņas pēdējās 7 dienās$/,'maiņas 7 dienās'],[/^Nakts maiņas pēdējās 7 dienās$/,'naktis 7 dienās'],
    [/^(Pašlaik darbā|Maiņa šajā datumā) — .*$/,'šī maiņa'],[/^Nākamā pilnā brīvdiena$/,'brīvdiena'],[/^Nākamā maiņa$/,'nākamā maiņa'],
    [/^Starp maiņām mazāk par 11h$/,'atpūta zem 11 h'],[/^Kopš maiņas beigām$/,'kopš maiņas'],[/^Izvēlētā maiņa — .*$/,'izvēlētā maiņa']];
  function feShortLabel(l){const t=l.trim();for(const [re,w] of FE_SHORT)if(re.test(t))return w;return t.charAt(0).toLowerCase()+t.slice(1);}
  // a date under "Tagad" steps aside, measured once drawn (any width): the pill and a date never overlap
  function feTickRoom(root){
    const tag=root&&root.querySelector('.fh-month .fmc-now b');
    if(!tag)return;
    const t=tag.getBoundingClientRect();
    root.querySelectorAll('.fh-month .fmc-x span').forEach(x=>{const r=x.getBoundingClientRect();x.style.visibility=r.right>t.left-6&&r.left<t.right+6?'hidden':'';});
  }
  function fhMonthHtml(f){
    const monthAt=new Date(f.evaluatedAt||Date.now());
    const out={};
    const curve=monthCurveHtml(f.workerName,monthAt.getFullYear(),monthAt.getMonth()+1,{compact:true,range:curveRange,anchor:+monthAt,out});
    if(!curve)return '';
    const sum=out.sum,d=t=>{const x=new Date(t);return x.getDate()+'.'+(x.getMonth()+1)+'.';};
    const EN=energyOn(),W=EN?'Enerģija':'Nogurums';
    const MONTH_NAME=['Janvāris','Februāris','Marts','Aprīlis','Maijs','Jūnijs','Jūlijs','Augusts','Septembris','Oktobris','Novembris','Decembris'];
    const when=out.range==='day'?(Math.abs(Date.now()-(out.from+12*HOUR))<12*HOUR?'Šajā maiņā':d(out.from)):out.range==='week'?d(out.from)+'–'+d(out.to-HOUR):MONTH_NAME[monthAt.getMonth()];
    const seg=[['day','Diena'],['week','Nedēļa'],['month','Mēnesis']].map(([k,l])=>`<button type="button" data-fmc-range="${k}" aria-pressed="${out.range===k}">${feIcon('check')}${l}</button>`).join('');
    // the user's mockup: the title beside its shape, the range, then the two facts as tinted pills with their icons
    return `<section class="fh-month"><div class="fh-month-head">`
      // no title block: the tab says what it is, the period is in the buttons and on the dates; the line gets the room
      +`<h3 class="fe-mh db-visually-hidden">${W} ${when}</h3>`
      // the same switch as the mood card's (energy or fatigue everywhere, MkOutline), as joined buttons like the period's
      +`<div class="fe-view" role="group" aria-label="Rādīt"><button type="button" data-fe-view="energy" aria-pressed="${EN}">${feIcon('check')}Enerģija</button><button type="button" data-fe-view="fatigue" aria-pressed="${!EN}">${feIcon('check')}Nogurums</button></div>`
      // how it is counted, in the free middle of this row (the user: no empty line under the night parts)
      +`<button type="button" class="fe-how" data-fe-how>${feIcon('info')}Kā tas aprēķināts?</button>`
      +`<div class="fh-range" role="group" aria-label="Periods">${seg}</div>`
      +`</div>${curve}</section>`;
  }
  function renderModalFatigue() {
    const container = document.getElementById('modal-fatigue-view');
    if (!container) return;
    const tab = document.querySelector('#toggle-fatigue > span');
    if (tab) tab.textContent = energyOn() ? 'Enerģija' : 'Nogurums';
    if (!renderModalFatigue.bound) {   // the energy switch elsewhere redraws an open card
      renderModalFatigue.bound = true;
      window.addEventListener('mk-energy-view', () => { if (document.getElementById('worker-modal')?.open) renderModalFatigue(); });
      document.addEventListener('minka:coffee-changed', () => { if (document.getElementById('worker-modal')?.open) renderModalFatigue(); });   // a drink logged: the caffeine on the numbers and the curve
    }
    const nameEl = document.getElementById('modal-worker-name');
    const surnameEl = document.getElementById('modal-surname');
    if (!nameEl) return;
    const firstName = nameEl.textContent.trim();
    const surname = (surnameEl ? surnameEl.textContent.trim() : '');
    const fullName = findFullWorkerName(firstName, surname);
    if (!fullName) {
      container.innerHTML = '<div class="fatigue-panel fatigue-tab-panel"><div class="fatigue-nodata">Lai aprēķinātu nogurumu, vajadzīgs darba grafiks.</div></div>';
      return;
    }
    container.dataset.worker=fullName;
    const f = calculateFatigue(fullName);
    // a precomputed score has no UMP parts or habit nights: the model is run here for this one person
    container.innerHTML = createDetailPanel(f && f.sleepModel && f.sleepModel.precomputed
      ? { ...f, sleepModel: localOnly(() => calculateScheduleLoad(gatherWorkerHistory(fullName), fullName, new Date(f.evaluatedAt))) } : f);
    const rangeBar=container.querySelector('.fh-range');
    if(rangeBar)requestAnimationFrame(()=>{if(rangeBar.isConnected)fhRangePill(rangeBar,null,rangeBar.querySelector('[aria-pressed="true"]'),false);});
    if(!container.dataset.fatigueSectionsBound){
      container.dataset.fatigueSectionsBound='1';
      container.addEventListener('click',async event=>{
        const compare=event.target.closest('[data-fatigue-compare]');
        if(compare&&container.contains(compare)){
          compare.disabled=true;
          const output=container.querySelector('[data-fatigue-comparison-output]');
          output.textContent='Rēķina…';
          await new Promise(resolve=>setTimeout(resolve,0));
          if(!container.contains(compare))return;
          try{
            const f=calculateFatigue(container.dataset.worker),r=compareRecovery(f.workerName,f.evaluatedAt);
            const range=key=>{const v=r.variants.map(x=>x[key].value);return Math.min(...v).toFixed(1)+'–'+Math.max(...v).toFixed(1);};
            output.textContent='2024. gada modelis: miegainība '+range('kss')+' KSS skalā (1–9). Lēnas reakcijas uzmanības testā: '+range('pvt')+'. Miega scenāriji, nevis mērījumi. Šīs skalas nav mūsu 0–100 indekss.';
          }catch(error){output.textContent='Salīdzinājumu neizdevās aprēķināt.';}
          finally{compare.disabled=false;}
          return;
        }
        const view=event.target.closest('[data-fe-view]');
        if(view&&container.contains(view)){
          const want=view.dataset.feView==='energy';
          if(window.MkOutline&&window.MkOutline.setEnergyView&&energyOn()!==want)window.MkOutline.setEnergyView(want);   // redraws through mk-energy-view
          return;
        }
        const range=event.target.closest('[data-fmc-range]');
        if(range&&container.contains(range)){
          const was=curveRange;
          setCurveRange(range.dataset.fmcRange);
          if(was===curveRange)return;
          fhSwitchRange(container,was);
          return;
        }
        const dlg=container.querySelector('.fe-how-dlg');
        if(event.target.closest('[data-fe-how]')&&dlg){dlg.showModal();return;}
        if(event.target.closest('[data-fe-how-close]')&&dlg){dlg.close();return;}
        if(dlg&&event.target===dlg)dlg.close();   // a click on the dimmed area outside closes it
      });
    }
    requestAnimationFrame(()=>{bindChartTooltips();feTickRoom(container);});
    setTimeout(()=>feTickRoom(container),400);   // again after the window's opening motion
  }

  function findFullWorkerName(firstName, surname) {
    const stores = [window.__grafiksStore, window.__grafiksStoreRad];
    const firstUp = firstName.toUpperCase();
    for (const store of stores) {
      if (!store || typeof store !== 'object') continue;
      for (const month of Object.keys(store)) {
        const days = store[month];
        if (!Array.isArray(days)) continue;
        for (const day of days) {
          if (!day || !Array.isArray(day.workers)) continue;
          for (const w of day.workers) {
            const parts = String(w.name || '').trim().split(/\s+/);
            const wFirst = (parts[0] || '').toUpperCase();
            const wSurname = parts.slice(1).join(' ').toLowerCase();
            if (wFirst === firstUp && (!surname || wSurname.toLowerCase() === surname.toLowerCase())) return w.name;
          }
        }
      }
    }
    return null;
  }

  // Kartīšu renderis atjauno taimeru tekstu katru sekundi. Novērojot visu
  // subtree, katra teksta izmaiņa agrāk pārrēķināja visu fatigue/assistant
  // stāvokli un izveidoja nepārtrauktu MutationObserver cilpu. Mums vajag
  // reaģēt tikai tad, kad tiek nomainītas pašas augšējā līmeņa kartītes.
  let bridgeNotifyTimer = 0;
  function queueBridgeNotify(delay) {
    clearTimeout(bridgeNotifyTimer);
    bridgeNotifyTimer = setTimeout(() => {
      bridgeNotifyTimer = 0;
      if (!document.hidden) notifyMinkaBridge();
    }, Math.max(80, Number(delay) || 120));
  }

  // â”€â”€ NovÄ“rotÄji â”€â”€
  function observePanels() {
    ['radiographers-duty', 'radiologists-duty'].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      new MutationObserver(() => queueBridgeNotify(120))
        .observe(el, { childList: true });
    });
  }

  function observeCards() {
    const el = document.getElementById('grafiks-list');
    if (!el) return;
    el.addEventListener('rg:patched', () => queueBridgeNotify(120));   // written by RG Engine
  }

  function notifyMinkaBridge() {
    try { if (typeof window.__minkaPostAssistantState === 'function') window.__minkaPostAssistantState(); } catch(e) {}
  }

  function init() {
    if (!window.__grafiksStore && !window.__grafiksStoreRad) { setTimeout(init, 500); return; }
    setTimeout(() => {
      injectDutyBlockBars(); injectCardBars(); notifyMinkaBridge();
      // Trigger card fatigue bar refresh in calendar.js
      if (window.__refreshFatigueBars) window.__refreshFatigueBars();
      // Retry after another second in case cards rendered late
      setTimeout(() => { if (window.__refreshFatigueBars) window.__refreshFatigueBars(); }, 1200);
    }, 300);
    observePanels();
    observeCards();
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) queueBridgeNotify(500);
    }, { passive: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else setTimeout(init, 300);

  let nightRefreshTimer = 0;
  function refreshNightFatigue() {
    syncFatigueCache();
    clearTimeout(nightRefreshTimer);
    if (document.hidden) return;
    nightRefreshTimer = setTimeout(() => {
      if (document.hidden) return;
      if (window.__refreshFatigueBars) window.__refreshFatigueBars();
      if (window.g_updatePanelsForDate) window.g_updatePanelsForDate();
      const modal = document.getElementById('modal-fatigue-view');
      if (modal && modal.getClientRects().length) renderModalFatigue();
      notifyMinkaBridge();
      document.dispatchEvent(new CustomEvent('minka:fatigue-updated'));
    }, 450);   // after a dropped card has landed (nightsplit.js), not in the middle of it
  }
  document.addEventListener('minka:night-plan-changed', refreshNightFatigue);
  document.addEventListener('rg:change', e => {
    if (e.detail === 'fatigue' && !document.hidden) {
      preFetch.planChanged = true;
      preFetch.tries = 0;
      preFetchSoon(0);
    }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshNightFatigue(); });
  window.addEventListener('storage', e => { if (!e.key || e.key === 'minkaNightSplitByDateV1') refreshNightFatigue(); if (!e.key || e.key === PRE_KEY) preText = null; });
  document.addEventListener('minka:storeReady', () => {
    if (window.MinkaApi?.firstFatigue) fetchPre().catch(() => preFetchSoon(0));
    else preFetchSoon(0);
  });
  preFetchSoon(500);   // the store may have been ready before this script ran
  document.addEventListener('visibilitychange', () => { if (!document.hidden) preFetchSoon(1000); });

  window.__fatigue = { setCurveRange, calculateFatigue, gatherWorkerHistory, getPresentation, scoreAt, monthSeries, monthSummary, monthCurveHtml, isMonthSeriesReady, FATIGUE_LEVELS, forecast, nightScenarios, compareRecovery, compareLight, modelParameters: window.MinkaSleepModel.parameters, sleepAssumptions, savedNightWindow, clearCache: clearFatigueCache, manualShift, modelSamples, inputsDigest, preDay };
  window.__fatigueRenderModal = renderModalFatigue;
  window.__minkaFatigueReady = true;
  document.dispatchEvent(new CustomEvent('minka:fatigue-ready'));
  setTimeout(notifyMinkaBridge, 50);
  setTimeout(notifyMinkaBridge, 500);
})();
