/* A Date whose local time is Europe/Riga whatever the host's zone (Workers run in UTC).
   The fatigue model (kalendars/js/fatigue.js) works in the browser's local time; minka-api
   swaps this class in for the length of one synchronous computation, so the same code gives
   the same numbers. Only UTC methods of the real Date are used, so the host zone never leaks in.
   Riga follows the EU rule: UTC+2, UTC+3 from the last Sunday of March 01:00 UTC to the last
   Sunday of October 01:00 UTC (checked against Intl in test/riga-date.test.mjs). */
const NativeDate = Date;
const H = 3600000;
const bounds = new Map();
function dst(year) {
  let b = bounds.get(year);
  if (!b) {
    const lastSunday = (month) => { const d = NativeDate.UTC(year, month + 1, 0); return d - new NativeDate(d).getUTCDay() * 86400000 + H; };
    bounds.set(year, b = [lastSunday(2), lastSunday(9)]);
  }
  return b;
}
export function rigaOffset(utc) {
  const b = dst(new NativeDate(utc).getUTCFullYear());
  return utc >= b[0] && utc < b[1] ? 3 * H : 2 * H;
}
// Local wall-clock ms (as if UTC) -> instant, by the ECMAScript rule: a repeated hour takes the
// earlier instant, a skipped hour is read with the offset before the change (+2).
export function rigaLocalToUtc(local) {
  if (!Number.isFinite(local)) return NaN;
  if (rigaOffset(local - 3 * H) === 3 * H) return local - 3 * H;
  return local - 2 * H;
}
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// nowMs: the clock `new Date()` and Date.now() read (a number, or a function returning one).
export function makeRigaDate(nowMs) {
  const now = typeof nowMs === "function" ? nowMs : nowMs == null ? () => NativeDate.now() : () => nowMs;
  const local = (d) => { const t = d.getTime(); return new NativeDate(t + rigaOffset(t)); };
  const set = (d, f) => {   // f(fields) -> local wall-clock ms
    const l = local(d);
    if (Number.isNaN(l.getTime())) return NaN;
    return d.setTime(rigaLocalToUtc(f([l.getUTCFullYear(), l.getUTCMonth(), l.getUTCDate(), l.getUTCHours(), l.getUTCMinutes(), l.getUTCSeconds(), l.getUTCMilliseconds()])));
  };
  const or = (v, d) => (v === undefined ? d : v);
  class RigaDate extends NativeDate {
    constructor(...args) {
      if (args.length === 0) super(now());
      else if (args.length === 1) {
        const v = args[0];
        if (typeof v === "string" && !/(Z|[+-]\d\d:?\d\d)$/i.test(v.trim())) throw new Error("RigaDate: zoneless date strings are not supported");
        super(v instanceof NativeDate ? v.getTime() : v);
      } else {
        const [y, m, d = 1, h = 0, mi = 0, s = 0, ms = 0] = args;
        super(rigaLocalToUtc(NativeDate.UTC(y, m, d, h, mi, s, ms)));
      }
    }
    static now() { return now(); }
    getFullYear() { return local(this).getUTCFullYear(); }
    getMonth() { return local(this).getUTCMonth(); }
    getDate() { return local(this).getUTCDate(); }
    getDay() { return local(this).getUTCDay(); }
    getHours() { return local(this).getUTCHours(); }
    getMinutes() { return local(this).getUTCMinutes(); }
    getSeconds() { return local(this).getUTCSeconds(); }
    getMilliseconds() { return local(this).getUTCMilliseconds(); }
    getTimezoneOffset() { return -rigaOffset(this.getTime()) / 60000; }
    setFullYear(y, m, d) { return set(this, (f) => NativeDate.UTC(y, or(m, f[1]), or(d, f[2]), f[3], f[4], f[5], f[6])); }
    setMonth(m, d) { return set(this, (f) => NativeDate.UTC(f[0], m, or(d, f[2]), f[3], f[4], f[5], f[6])); }
    setDate(d) { return set(this, (f) => NativeDate.UTC(f[0], f[1], d, f[3], f[4], f[5], f[6])); }
    setHours(h, mi, s, ms) { return set(this, (f) => NativeDate.UTC(f[0], f[1], f[2], h, or(mi, f[4]), or(s, f[5]), or(ms, f[6]))); }
    setMinutes(mi, s, ms) { return set(this, (f) => NativeDate.UTC(f[0], f[1], f[2], f[3], mi, or(s, f[5]), or(ms, f[6]))); }
    setSeconds(s, ms) { return set(this, (f) => NativeDate.UTC(f[0], f[1], f[2], f[3], f[4], s, or(ms, f[6]))); }
    setMilliseconds(ms) { return set(this, (f) => NativeDate.UTC(f[0], f[1], f[2], f[3], f[4], f[5], ms)); }
    toDateString() {
      const l = local(this);
      if (Number.isNaN(l.getTime())) return "Invalid Date";
      return DAYS[l.getUTCDay()] + " " + MONTHS[l.getUTCMonth()] + " " + String(l.getUTCDate()).padStart(2, "0") + " " + l.getUTCFullYear();
    }
    toString() {
      if (Number.isNaN(this.getTime())) return "Invalid Date";
      const l = local(this), off = rigaOffset(this.getTime()) / H;
      return this.toDateString() + " " + [l.getUTCHours(), l.getUTCMinutes(), l.getUTCSeconds()].map((n) => String(n).padStart(2, "0")).join(":") + " GMT+0" + off + "00";
    }
  }
  return RigaDate;
}

// Runs fn with globalThis.Date = RigaDate (clock at nowMs). Synchronous only: an await inside
// would let other requests on this isolate see the swapped Date.
export function withRigaClock(nowMs, fn) {
  const saved = globalThis.Date;
  globalThis.Date = makeRigaDate(nowMs);
  try {
    const out = fn();
    if (out && typeof out.then === "function") throw new Error("withRigaClock: fn must be synchronous");
    return out;
  } finally {
    globalThis.Date = saved;
  }
}
