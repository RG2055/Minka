/* The roster store pipeline: the /api/schedule reply -> the store every view reads (calendar.js g_init).
   Shared by the page and minka-api (cloudflare/minka-api/src/fatigue.js), which builds the same store to
   precompute the fatigue model; both must produce the same store or the precomputed numbers are not used. */
(function (root) {
  "use strict";
  const MONTH_LABELS = {
    1: "JANVĀRIS",
    2: "FEBRUĀRIS",
    3: "MARTS",
    4: "APRĪLIS",
    5: "MAIJS",
    6: "JŪNIJS",
    7: "JŪLIJS",
    8: "AUGUSTS",
    9: "SEPTEMBRIS",
    10: "OKTOBRIS",
    11: "NOVEMBRIS",
    12: "DECEMBRIS"
  };

  const MONTH_ALIASES = {
    "JANVARIS": 1,
    "FEBRUARIS": 2,
    "MARTS": 3,
    "APRILIS": 4,
    "MAIJS": 5,
    "JUNIJS": 6,
    "JULIJS": 7,
    "AUGUSTS": 8,
    "SEPTEMBRIS": 9,
    "OKTOBRIS": 10,
    "NOVEMBRIS": 11,
    "DECEMBRIS": 12
  };

  function foldMonthText(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase();
  }

  function parseMonthYearKey(value) {
    const raw = String(value || '').trim();
    if (!raw) return null;
    const folded = foldMonthText(raw);
    const tokens = folded.split(/[^A-Z0-9]+/).filter(Boolean);
    let month = null;
    for (const token of tokens) {
      if (MONTH_ALIASES[token]) {
        month = MONTH_ALIASES[token];
        break;
      }
    }
    if (!month) return null;

    const year4 = tokens.find(token => /^20\d{2}$/.test(token));
    const year2 = tokens.find(token => /^\d{2}$/.test(token));
    const year = year4 ? parseInt(year4, 10) : (year2 ? 2000 + parseInt(year2, 10) : null);
    if (!year) return null;
    return { year, month };
  }

  function parseDateMonthYear(dateStr) {
    const m = String(dateStr || '').trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);
    if (!m) return null;
    const month = parseInt(m[2], 10);
    const year = parseInt(m[3], 10);
    if (!Number.isFinite(month) || !Number.isFinite(year) || month < 1 || month > 12) return null;
    return { year, month };
  }

  // Normalize any sheet month key to "MĒNESIS YYYY" format using exact month+year parsing.
  function normalizeMonthKey(raw) {
    const s = String(raw || '').trim();
    const parsed = parseMonthYearKey(s);
    return parsed ? (MONTH_LABELS[parsed.month] + ' ' + parsed.year) : s;
  }

  function normalizeDaysForMonthKey(days, monthYear) {
    if (!Array.isArray(days) || !monthYear) return Array.isArray(days) ? days : [];
    return days.map(day => {
      if (!day || typeof day !== 'object') return day;
      const dateMatch = String(day.date || '').trim().match(/^(\d{1,2})(?:\.(\d{1,2}))?(?:\.(\d{4}))?$/);
      if (!dateMatch) return day;
      const dayNumber = parseInt(dateMatch[1], 10);
      if (!Number.isFinite(dayNumber) || dayNumber < 1 || dayNumber > 31) return day;
      return {
        ...day,
        date: [
          String(dayNumber).padStart(2, '0'),
          String(monthYear.month).padStart(2, '0'),
          monthYear.year
        ].join('.'),
        workers: Array.isArray(day.workers) ? day.workers.map(worker => ({ ...worker })) : day.workers
      };
    });
  }

  // Normalize store keys and dates by an exact sheet month+year pair.
  function normalizeStoreKeys(storeObj) {
    const result = {};
    for (const raw of Object.keys(storeObj || {})) {
      const monthYear = parseMonthYearKey(raw);
      const norm = monthYear ? (MONTH_LABELS[monthYear.month] + ' ' + monthYear.year) : normalizeMonthKey(raw);
      const days = normalizeDaysForMonthKey(storeObj[raw], monthYear);
      if (!result[norm]) result[norm] = days;
      else result[norm] = [...result[norm], ...days];
    }
    return result;
  }

  function getScheduleChannel(payload, channel) {
    if (!payload || typeof payload !== 'object') return {};
    if (channel === 'radiologists') {
      return payload.radiologists && typeof payload.radiologists === 'object'
        ? payload.radiologists
        : (payload.radiologi || {});
    }
    return payload.radiographers && typeof payload.radiographers === 'object'
      ? payload.radiographers
      : (payload.allMonths || {});
  }

  // SOURCE_URL may stop returning the old month as soon as the calendar flips
  // at 00:00. Keep only the cached duty month and its immediate predecessor so
  // an overnight shift can still show 31 July until 08:00 and July remains
  // selectable in August. Exact year+month matching prevents stale same-name
  // months from another year being merged. Fresh API months always win.
  function mergeCachedDutyMonths(freshStore, cachedStore, dutyDateStr) {
    const fresh = normalizeStoreKeys(freshStore || {});
    const cached = normalizeStoreKeys(cachedStore || {});
    const dutyMonth = parseDateMonthYear(dutyDateStr);
    if (!dutyMonth) return fresh;

    const dutyIndex = dutyMonth.year * 12 + (dutyMonth.month - 1);
    const keepIndexes = new Set([dutyIndex - 1, dutyIndex]);
    const freshIndexes = new Set(
      Object.keys(fresh)
        .map(parseMonthYearKey)
        .filter(Boolean)
        .map(part => part.year * 12 + (part.month - 1))
    );

    Object.keys(cached).forEach(key => {
      const part = parseMonthYearKey(key);
      if (!part) return;
      const index = part.year * 12 + (part.month - 1);
      if (!keepIndexes.has(index) || freshIndexes.has(index)) return;
      fresh[key] = cached[key];
      freshIndexes.add(index);
    });
    return fresh;
  }

  // Stable identities for declared name changes. The mapping uses irreversible
  // hashes so private roster names never become part of the source repository.
  const WORKER_IDENTITY_ALIASES = Object.freeze({
    '3vftwm': 'worker-identity-01',
    'bdyfi3': 'worker-identity-01'
  });
  const WORKER_CANONICAL_HASHES = Object.freeze({
    'worker-identity-01': 'bdyfi3'
  });

  function rawWorkerIdentity(name) {
    const raw = String(name || '').trim().toLowerCase();
    return raw.normalize ? raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : raw;
  }

  function workerIdentityHash(rawIdentity) {
    let hash = 2166136261;
    for (let i = 0; i < rawIdentity.length; i++) {
      hash ^= rawIdentity.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(36);
  }

  function workerIdentity(name) {
    const raw = rawWorkerIdentity(name);
    return WORKER_IDENTITY_ALIASES[workerIdentityHash(raw)] || raw;
  }

  function isExplicitWorkerRename(previousName, currentName) {
    const previousHash = workerIdentityHash(rawWorkerIdentity(previousName));
    const currentHash = workerIdentityHash(rawWorkerIdentity(currentName));
    return previousHash !== currentHash &&
      Object.prototype.hasOwnProperty.call(WORKER_IDENTITY_ALIASES, previousHash) &&
      Object.prototype.hasOwnProperty.call(WORKER_IDENTITY_ALIASES, currentHash) &&
      WORKER_IDENTITY_ALIASES[previousHash] === WORKER_IDENTITY_ALIASES[currentHash];
  }

  function patchWorkerCanonicalNames(storeRef) {
    const canonicalNames = Object.create(null);
    Object.keys(storeRef || {}).forEach(month => {
      const days = storeRef[month];
      if (!Array.isArray(days)) return;
      days.forEach(day => {
        if (!Array.isArray(day && day.workers)) return;
        day.workers.forEach(worker => {
          const raw = rawWorkerIdentity(worker && worker.name);
          const hash = workerIdentityHash(raw);
          const identity = WORKER_IDENTITY_ALIASES[hash];
          if (identity && WORKER_CANONICAL_HASHES[identity] === hash && !canonicalNames[identity]) {
            canonicalNames[identity] = worker.name;
          }
        });
      });
    });
    Object.keys(storeRef || {}).forEach(month => {
      const days = storeRef[month];
      if (!Array.isArray(days)) return;
      days.forEach(day => {
        if (!Array.isArray(day && day.workers)) return;
        day.workers.forEach(worker => {
          const canonicalName = canonicalNames[workerIdentity(worker && worker.name)];
          if (canonicalName) worker.name = canonicalName;
        });
      });
    });
  }

  // Infer NAKTS type for cross-month night continuations.
  // When a worker has an unknown-type short shift on the 1st of a month
  // and the same worker had a NAKTS shift on the last day of the previous month,
  // the 1st-of-month entry is a night continuation — mark it NAKTS.
  function patchCrossMonthContinuations(storeRef) {
    const monthMap2 = {
      "JANVĀRIS":0,"JANVARIS":0,"FEBRUĀRIS":1,"FEBRUARIS":1,"MARTS":2,
      "APRĪLIS":3,"APRILIS":3,"MAIJS":4,"JŪNIJS":5,"JUNIJS":5,
      "JŪLIJS":6,"JULIJS":6,"AUGUSTS":7,"SEPTEMBRIS":8,
      "OKTOBRIS":9,"NOVEMBRIS":10,"DECEMBRIS":11
    };
    const monthOrder = [];
    for (const key of Object.keys(storeRef)) {
      const parts = key.toUpperCase().split(' ');
      const m = monthMap2[parts[0]];
      const y = parseInt(parts[1]) || 0;
      if (m !== undefined) monthOrder.push({ key, sort: y * 12 + m });
    }
    monthOrder.sort((a, b) => a.sort - b.sort);

    for (let i = 1; i < monthOrder.length; i++) {
      // A continuation is only possible across adjacent calendar months.
      // Never bridge missing buckets (for example September 2025 -> July 2026).
      if (monthOrder[i].sort - monthOrder[i - 1].sort !== 1) continue;
      const curKey  = monthOrder[i].key;
      const prevKey = monthOrder[i - 1].key;
      const curDays  = storeRef[curKey]  || [];
      const prevDays = storeRef[prevKey] || [];

      const prevLastDay = prevDays.reduce((max, d) => parseInt(d.date) > parseInt(max) ? d.date : max, '0');
      const prevEntry = prevDays.find(d => d.date === prevLastDay);
      if (!prevEntry || !Array.isArray(prevEntry.workers)) continue;

      // Map: name → { type, hrs } for all non-explicitly-NAKTS/DIENNAKTS workers on last day of prev month
      // Include DIENA too — we need their hours for the sum-pattern check
      const prevWorkerMap = new Map();
      prevEntry.workers.forEach(w => {
        const tp = String(w.type || '').toUpperCase();
        if (tp === 'NAKTS' || tp === 'DIENNAKTS') {
          prevWorkerMap.set(workerIdentity(w.name), { type: tp, hrs: 999, name: w.name });
          return;
        }
        const hrs = Math.round((w.hours || 0) || parseFloat(String(w.shift || '').replace(',', '.')) || 0);
        if (hrs < 1) return;
        prevWorkerMap.set(workerIdentity(w.name), { type: tp, hrs, name: w.name });
      });
      if (!prevWorkerMap.size) continue;

      const day1Entry = curDays.find(d => parseInt(d.date) === 1);
      if (!day1Entry || !Array.isArray(day1Entry.workers)) continue;
      day1Entry.workers.forEach(w => {
        const tp = String(w.type || '').toUpperCase();
        if (tp === 'NAKTS' || tp === 'DIENNAKTS') return; // already correct

        const hrs = Math.round((w.hours || 0) || parseFloat(String(w.shift || '').replace(',', '.')) || 0);
        if (hrs < 1 || hrs > 12) return;
        const name = workerIdentity(w.name);
        const prev = prevWorkerMap.get(name);
        if (!prev) return;

        // Signal 1: startTime in early morning (00:00–07:xx) → definitive night continuation
        // Overrides even explicit DIENA type because the time is the ground truth
        const st = String(w.startTime || '');
        const stHr = st ? parseInt(st.split(':')[0], 10) : -1;
        if (stHr >= 0 && stHr <= 7) {
          w.type = 'NAKTS'; w.isNight = true; w.__minkaCarryover = true;
          if (!w.startTime) w.startTime = '00:00';
          if (!w.endTime) w.endTime = '08:00';
          return;
        }

        // Signal 2: previous month pattern (skip only if already correct)
        // Condition A: prev month entry is explicitly NAKTS
        const isNakts = prev.type === 'NAKTS' || prev.type === 'DIENNAKTS';
        // Condition B: prev entry has short unknown/day-coded hours that sum to standard shift
        // e.g. 4h (May 31) + 8h (Jun 1) = 12h night
        const isContinuation = !isNakts && prev.hrs <= 8 &&
          [12, 16, 24].includes(prev.hrs + hrs);
        // A declared surname change can sit exactly on the month boundary. In
        // that case the sheet may encode a 24h duty as 16h on the last day and
        // an apparently daytime 8h row on the 1st. The explicit identity alias
        // is the missing evidence that this is one duty, not two employees.
        const isRenamed24hTail = isExplicitWorkerRename(prev.name, w.name) &&
          prev.hrs === 16 && hrs === 8;
        if (isNakts || isContinuation || isRenamed24hTail) {
          w.type = 'NAKTS'; w.isNight = true; w.__minkaCarryover = true;
          w.startTime = '00:00';
          w.endTime = '08:00';
        }
      });
    }
  }

  function patchAdjacentDayContinuations(storeRef) {
    const entries = [];
    for (const month of Object.keys(storeRef || {})) {
      const days = storeRef[month];
      if (!Array.isArray(days)) continue;
      days.forEach(day => {
        const p = String(day && day.date || '').split('.').map(Number);
        if (p.length !== 3 || !p[0] || !p[1] || !p[2] || !Array.isArray(day.workers)) return;
        // UTC keys: a local-midnight key minus 24 h misses the day after a
        // clock change (25 h Sunday in October, 23 h in March).
        entries.push({ key: Date.UTC(p[2], p[1] - 1, p[0]), day });
      });
    }
    const byKey = new Map(entries.map(e => [e.key, e.day]));
    entries.forEach(({ key, day }) => {
      const prev = byKey.get(key - 86400000);
      if (!prev || !Array.isArray(prev.workers)) return;
      const prevByName = new Map();
      prev.workers.forEach(w => {
        const name = workerIdentity(w && w.name);
        if (!name) return;
        const hrs = Math.round((w.hours || 0) || parseFloat(String(w.shift || '').replace(',', '.')) || 0);
        const type = String(w.type || '').toUpperCase();
        const startHour = parseInt(String(w.startTime || '').split(':')[0], 10);
        prevByName.set(name, { hrs, type, startHour });
      });
      day.workers.forEach(w => {
        const name = workerIdentity(w && w.name);
        if (!name || w.__minkaCarryover) return;
        const startHour = parseInt(String(w.startTime || '').split(':')[0], 10);
        const hrs = Math.round((w.hours || 0) || parseFloat(String(w.shift || '').replace(',', '.')) || 0);
        // A carryover is the leftover *fragment* of a night, always shorter than a
        // full shift. A 12h (or longer) shift is a complete standalone night — even
        // if its source start time is a wrong 00:00 — so never flag it as a tail.
        if (hrs < 1 || hrs >= 12) return;
        const prevInfo = prevByName.get(name);
        if (!prevInfo) return;
        // A carryover is the *morning tail* of a night that started the evening
        // before, so it can only ever start in the early hours (00:00–07:xx).
        // A shift that starts at/after 08:00 — most importantly a fresh evening
        // night like 20:00 — is a real same-day shift, never the previous night's
        // tail, even when the worker also worked (e.g. a 24h) the day before.
        // If there is no start time we fall back to the split-hours math below.
        const currentIsMorningStart = Number.isFinite(startHour) && startHour <= 7;
        if (Number.isFinite(startHour) && startHour >= 8) return;
        const prevIsNight = prevInfo.type === 'NAKTS' || prevInfo.type === 'DIENNAKTS';
        const splitTotal = (prevInfo.hrs || 0) + hrs;
        const splitFromEvening = Number.isFinite(prevInfo.startHour) && prevInfo.startHour >= 18 && [12, 15, 16, 24].includes(splitTotal);
        const splitFromMorning = currentIsMorningStart && [12, 15, 16, 24].includes(splitTotal);
        // prevIsNight alone is not enough: require this shift to actually look like
        // a morning fragment (early start, or timeless with matching split hours).
        const prevNightTail = prevIsNight && (currentIsMorningStart ||
          (!Number.isFinite(startHour) && [12, 15, 16, 24].includes(splitTotal)));
        if (prevNightTail || splitFromEvening || splitFromMorning) {
          w.type = 'NAKTS';
          w.isNight = true;
          w.__minkaCarryover = true;
          w.startTime = '00:00';
          w.endTime = '08:00';
        }
      });
    });
  }

  // Join a split physical duty without changing the hours that belong to each
  // accounting month. Example: 31 July 16h + 1 August 8h is one 24h duty for
  // live UI/timers, while monthly totals still remain 16h and 8h.
  function patchSplitDutyContinuations(storeRef) {
    const daysByTime = new Map();
    for (const month of Object.keys(storeRef || {})) {
      const days = storeRef[month];
      if (!Array.isArray(days)) continue;
      days.forEach(day => {
        const parts = String(day && day.date || '').split('.').map(Number);
        if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2] || !Array.isArray(day.workers)) return;
        const key = Date.UTC(parts[2], parts[1] - 1, parts[0]);
        if (!daysByTime.has(key)) daysByTime.set(key, []);
        daysByTime.get(key).push(day);
      });
    }

    // Join a declared surname change into the same physical duty. The card then
    // shows the real 24h shift, while source/month totals stay split as 16h + 8h.
    const workerKey = worker => workerIdentity(worker && worker.name);
    const sourceHours = worker =>
      Math.round((worker && worker.hours || 0) || parseFloat(String(worker && worker.shift || '').replace(',', '.')) || 0);

    for (const [currentKey, currentDays] of daysByTime) {
      const previousDays = daysByTime.get(currentKey - 86400000);
      if (!previousDays) continue;
      const previousWorkers = previousDays.flatMap(day => day.workers || []);
      const previousByName = new Map(previousWorkers.map(worker => [workerKey(worker), worker]));

      currentDays.flatMap(day => day.workers || []).forEach(current => {
        const currentHours = sourceHours(current);
        const startHour = parseInt(String(current && current.startTime || '').split(':')[0], 10);
        const isMorningTail = current && current.__minkaCarryover === true ||
          (Number.isFinite(startHour) && startHour >= 0 && startHour < 8);
        if (!isMorningTail || currentHours < 1 || currentHours >= 12) return;

        const previous = previousByName.get(workerKey(current));
        if (!previous) return;
        const previousHours = sourceHours(previous);
        const dutyHours = previousHours + currentHours;
        if (previousHours < 1 || ![12, 15, 16, 24].includes(dutyHours)) return;

        current.__minkaCarryover = true;
        current.__minkaContinuesDutyFrom = previousDays[0].date;
        previous.__minkaDutyHours = dutyHours;
        previous.__minkaDutyStartTime = previous.startTime || (dutyHours >= 24 ? '08:00' : '');
        previous.__minkaDutyEndTime = current.endTime || '08:00';
        previous.__minkaDutyType = dutyHours >= 24 ? 'DIENNAKTS' : 'NAKTS';
        previous.__minkaContinuesInto = currentDays[0].date;
      });
    }
  }

  // A night shift's start is fully determined by its end and its duration, so
  // recompute it from those and ignore a wrong source start time. Sheet rows
  // arrive with inconsistent starts: a 12h night stored as 00:00 (should be
  // 20:00), or a 20h night stored as 20:00 (should be 12:00 — 20:00→08:00 is
  // only 12h, not 20h). A wrong start makes the worker look "not on duty yet"
  // and stops their live timer. Canonical end: long evening nights (15–23h)
  // always finish at 08:00 by hospital rule; 12–14h nights end at their endTime.
  // Day shifts: the sheet gives a short day shift the full day's end (8 h from
  // 08:00 stored as 08:00–20:00), so their end is start + hours, set here once
  // for every view (header, cards, month) instead of each one correcting it.
  function patchShiftTimes(storeRef) {
    for (const month of Object.keys(storeRef || {})) {
      const days = storeRef[month];
      if (!Array.isArray(days)) continue;
      days.forEach(day => {
        if (!Array.isArray(day.workers)) return;
        day.workers.forEach(w => {
          fixDayShiftEnd(w);
          if (String(w.type || '').toUpperCase() !== 'NAKTS') return;
          if (w.__minkaCarryover === true) return; // genuine morning tail — leave as-is
          const hrs = Math.round((w.hours || 0) || parseFloat(String(w.shift || '').replace(',', '.')) || 0);
          if (hrs < 12 || hrs >= 24) return;
          let endMin;
          if (hrs >= 15) {
            endMin = 8 * 60;
            w.endTime = '08:00'; // align endTime with the getShiftEnd hospital rule
          } else {
            if (!w.endTime) return;
            const em = String(w.endTime).split(':').map(Number);
            if (!Number.isFinite(em[0])) return;
            endMin = em[0] * 60 + (em[1] || 0);
          }
          const startMin = ((endMin - hrs * 60) % 1440 + 1440) % 1440;
          const sh = String(Math.floor(startMin / 60)).padStart(2, '0');
          const sm = String(startMin % 60).padStart(2, '0');
          w.startTime = sh + ':' + sm;
        });
      });
    }
  }

  function fixDayShiftEnd(w) {
    const tp = String(w.type || '').toUpperCase();
    if (tp === 'NAKTS' || tp === 'DIENNAKTS' || w.__minkaCarryover || w.__minkaDutyEndTime) return;
    const hrs = Number(w.hours) || parseFloat(String(w.shift || '').replace(',', '.')) || 0;
    if (hrs <= 0 || hrs > 12) return;
    const s = String(w.startTime || '').split(':').map(Number), e = String(w.endTime || '').split(':').map(Number);
    if (!Number.isFinite(s[0]) || !Number.isFinite(e[0])) return;
    const startMin = s[0] * 60 + (s[1] || 0), endMin = e[0] * 60 + (e[1] || 0);
    if (endMin <= startMin || endMin - startMin <= hrs * 60 + 30) return;
    const m = startMin + Math.round(hrs * 60);
    w.endTime = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  }

  function findDay(storeObj, dateStr) {
    for (const m of Object.keys(storeObj || {})) {
      const arr = storeObj[m];
      if (!Array.isArray(arr)) continue;
      const day = arr.find(e => e && e.date === dateStr);
      if (day) return { month: m, day };
    }
    return null;
  }
  // Department doctors (/api/dept-doctors days) go into the radiologists' days, marked dept.
  function mergeDeptDoctors(storeObj, deptDays) {
    for (const [date, list] of Object.entries(deptDays || {})) {
      const found = findDay(storeObj, date);
      if (!found || !Array.isArray(found.day.workers)) continue;   // shortcut: a day missing from the radiologists' sheet shows none
      for (const e of list) {
        const name = String(e.name).toUpperCase();
        if (found.day.workers.some(w => String(w.name || "").toUpperCase() === name)) continue;
        const hours = (parseInt(e.end, 10) - parseInt(e.start, 10) + 24) % 24 || 8;
        found.day.workers.push({ name, shift: String(hours), type: "DIENA", startTime: e.start, endTime: e.end, dept: true });
      }
    }
  }
  // The page persists and compares the schedule between these two
  // passes. Derived shifts and department staff must not enter that cache.
  function prepareRoster(store, storeRad) {
    patchCrossMonthContinuations(store);
    patchCrossMonthContinuations(storeRad);
    patchWorkerCanonicalNames(store);
    patchWorkerCanonicalNames(storeRad);
  }

  function completeRoster(store, storeRad, deptDays) {
    patchAdjacentDayContinuations(store);
    patchAdjacentDayContinuations(storeRad);
    patchSplitDutyContinuations(store);
    patchSplitDutyContinuations(storeRad);
    patchShiftTimes(store);
    patchShiftTimes(storeRad);
    mergeDeptDoctors(storeRad, deptDays);
  }

  // g_init's order for a fresh reply without a cached copy to merge.
  function buildStores(payload, deptDays) {
    const store = normalizeStoreKeys(getScheduleChannel(payload, "radiographers"));
    const storeRad = normalizeStoreKeys(getScheduleChannel(payload, "radiologists"));
    prepareRoster(store, storeRad);
    completeRoster(store, storeRad, deptDays);
    return { store, storeRad };
  }

  root.MinkaStoreBuild = { MONTH_LABELS, parseMonthYearKey, parseDateMonthYear, normalizeStoreKeys, getScheduleChannel, mergeCachedDutyMonths, workerIdentity, patchWorkerCanonicalNames, patchCrossMonthContinuations, patchAdjacentDayContinuations, patchSplitDutyContinuations, patchShiftTimes, fixDayShiftEnd, mergeDeptDoctors, findDay, prepareRoster, completeRoster, buildStores };
})(globalThis);
