// Deterministic Date-Seeded Daily Challenge for Colleagues (YYYY-MM-DD, 20 moves)!

export function todayKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function dailySeed(dateStr = todayKey()) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < dateStr.length; i++) {
    h ^= dateStr.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

const STORAGE_KEY = 'well_pop_daily_v1';

export function getDailyBest(dateStr = todayKey()) {
  try {
    const db = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return db[dateStr] || null;
  } catch {
    return null;
  }
}

export function saveDailyResult(score, maxCombo, bestMove, dateStr = todayKey()) {
  try {
    const db = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    const prev = db[dateStr];
    if (!prev || score > prev.score) {
      db[dateStr] = { score, maxCombo, bestMove, at: Date.now() };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
    }
    return db[dateStr];
  } catch {
    return { score, maxCombo, bestMove };
  }
}

export function buildColleagueShareText({ score, maxCombo, bestMove, wellCount, dateStr = todayKey() }) {
  const rating = score >= 14000 ? '😈😈😈😈😈' : score >= 9000 ? '😈😈😈😈' : score >= 5000 ? '😈😈😈' : '😈😈';
  return [
    `😈 WELL WELL WELL! POP — Dienas izaicinājums (${dateStr})`,
    `🏆 Punkti (20 gājieni): ${score.toLocaleString('lv-LV')}`,
    `💥 Labākais gājiens: +${bestMove.toLocaleString('lv-LV')} · Maks. kombo: ${maxCombo}x`,
    `🥃 "Well... well... well..." aktivizācijas: ${wellCount}`,
    `${rating} Kaķim joprojām vienalga.`,
  ].join('\n');
}
