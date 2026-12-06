// A synthetic roster shaped like /api/schedule (no real names): radiographers on 24 h duties, 12 h
// nights and days, 8 h days, a 07:30 start, a night split over the month's end, leave ("A") and a
// mark "N"; radiologists on days and 24 h duties; department doctors; saved 4-person night plans
// (one with two revisions, one at 23:30) and night habits.
const MONTHS_LV = ["JANVĀRIS", "FEBRUĀRIS", "MARTS", "APRĪLIS", "MAIJS", "JŪNIJS", "JŪLIJS", "AUGUSTS", "SEPTEMBRIS", "OKTOBRIS", "NOVEMBRIS", "DECEMBRIS"];
const pad = (n) => String(n).padStart(2, "0");

export function makeFixture({ year, month, months = 3, tech = 24, docs = 16, now }) {
  let seed = year * 100 + month;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const techNames = Array.from({ length: tech }, (_, i) => "RG TEST " + pad(i + 1));
  const docNames = Array.from({ length: docs }, (_, i) => "DR TEST " + pad(i + 1));
  const radiographers = {}, radiologists = {}, nights = [];
  let k = 0;
  for (let mi = 0; mi < months; mi++) {
    const y = year + Math.floor((month - 1 + mi) / 12), m = (month - 1 + mi) % 12;
    const len = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const key = MONTHS_LV[m] + " " + y;
    radiographers[key] = []; radiologists[key] = [];
    for (let d = 1; d <= len; d++, k++) {
      const date = pad(d) + "." + pad(m + 1) + "." + y;
      const t = [], r = [];
      const at = (i) => techNames[(k * 5 + i) % tech];
      // the night team: two 24 h duties and two 12 h nights
      t.push({ name: at(0), shift: "24", type: "DIENNAKTS", startTime: "08:00", endTime: "08:00" });
      t.push({ name: at(1), shift: "24", type: "DIENNAKTS", startTime: "08:00", endTime: "08:00" });
      if (d === len) {   // a night written as 4 h today and 8 h on the 1st
        t.push({ name: at(2), shift: "4", type: "", startTime: "20:00", endTime: "00:00" });
      } else t.push({ name: at(2), shift: "12", type: "NAKTS", startTime: "20:00", endTime: "08:00" });
      t.push({ name: at(3), shift: "12", type: "NAKTS", startTime: "20:00", endTime: "08:00" });
      t.push({ name: at(4), shift: "12", type: "DIENA", startTime: "08:00", endTime: "20:00" });
      t.push({ name: at(7), shift: "8", type: "DIENA", startTime: "08:00", endTime: "20:00" });   // sheet placeholder end
      if (d % 3 === 0) t.push({ name: at(9), shift: "12", type: "DIENA", startTime: "07:30", endTime: "19:30" });
      if (d % 7 === 2) t.push({ name: at(11), shift: "A", type: "", startTime: "", endTime: "" });
      if (d % 9 === 4) t.push({ name: at(13), shift: "N", type: "", startTime: "", endTime: "" });
      if (d === 1 && mi > 0) t.push({ name: techNames[((k - 1) * 5 + 2) % tech], shift: "8", type: "", startTime: "00:00", endTime: "08:00" });
      nights.push({ date, team: [at(0), at(1), at(2), at(3)], split: d === len });
      for (let i = 0; i < 5; i++) r.push({ name: docNames[(k * 3 + i) % docs], shift: "8", type: "DIENA", startTime: "08:00", endTime: "16:00" });
      if (rnd() < 0.8) r.push({ name: docNames[(k * 3 + 7) % docs], shift: "24", type: "DIENNAKTS", startTime: "08:00", endTime: "08:00" });
      radiographers[key].push({ date: String(d), workers: t });
      radiologists[key].push({ date: String(d), workers: r });
    }
  }
  const deptDays = {};
  for (const n of nights.filter((_, i) => i % 11 === 5)) deptDays[n.date] = [{ name: "DEPT TEST 01", start: "09:00", end: "17:00" }];
  // plans on most nights before `now`, the order rotating; one night with a later change
  const plans = {};
  nights.filter((n, i) => !n.split && i % 4 !== 3).forEach((n, i) => {
    const [d, m, y] = n.date.split(".").map(Number);
    const from = Date.UTC(y, m - 1, d, 18);
    if (from > now) return;
    const order = n.team.slice(i % 4).concat(n.team.slice(0, i % 4));
    const sh = i % 13 === 6 ? 23.5 : 0, ei = i % 3;
    const revisions = [{ order, sh, ei, from }];
    if (i % 10 === 4) revisions.push({ order: order.slice().reverse(), sh, ei, from: from + 3 * 3600000 });
    const last = revisions.at(-1);
    plans[n.date] = { order: last.order, sh, ei, revisions, mode: "fatigue", savedAt: last.from };
  });
  const habit = Object.fromEntries(techNames.slice(0, 18).map((n, i) => [n, [i % 5, (i * 3) % 4, 2, 1 + (i % 2)]]));
  return { schedule: { success: true, radiographers, radiologists, knownCarryovers: {} }, deptDays, plans, habit, now };
}
