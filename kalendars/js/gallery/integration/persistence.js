// Persistence helpers for Candy Club medals, player profile, separate leaderboard rating,
// FPS cap and quality tier. Never modifies standalone Konfektes saves!

export const BADGE_KEY = 'minkaGalleryBadgesV1';
export const GOLD_KEY = 'minkaGalleryGoldV1';
export const FPS_CAP_KEY = 'minkaGalleryFpsCapV1';
export const QUALITY_KEY = 'minkaGalleryQualityV1';
export const CLUB_PLAYER_KEY = 'rgCandyClubPlayerV1';
export const CLUB_RATING_KEY = 'rgCandyClubRatingV1';

export const BADGES = [
  ['pc',      'Konfekšu meistars (1000+)'],
  ['combo',   'Saldais Kombo (x3+)'],
  ['portal',  'Portāla sūtījums (10 konfektes)'],
  ['art',     'Mākslas studijas darbs'],
  ['fish',    'Pabarotas zivtiņas'],
  ['cats',    'Oranžais kaķis pabarots'],
  ['coffee',  'Burves māceklis'],
  ['monster', 'Rītausma atgriezusies'],
  ['cafe',    'Kāmja zemeņu recepte'],
  ['night',   'Nakts kluba viesis']
];

export function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJson(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
}

export function loadBadges() {
  const b = readJson(BADGE_KEY, {});
  return (b && typeof b === 'object') ? b : {};
}

export function saveBadge(id) {
  const b = loadBadges();
  if (b[id]) return { isNew: false, all: b };
  b[id] = Date.now();
  writeJson(BADGE_KEY, b);
  return { isNew: true, all: b };
}

export function badgeCount(all) {
  let n = 0;
  for (const [id] of BADGES) if (all[id]) n++;
  return n;
}

export function loadClubPlayer() {
  try {
    const v = String(localStorage.getItem(CLUB_PLAYER_KEY) || '').trim();
    return v || '';
  } catch { return ''; }
}

export function saveClubPlayer(name) {
  const clean = String(name || '').trim().slice(0, 24);
  try {
    if (clean) localStorage.setItem(CLUB_PLAYER_KEY, clean);
    else localStorage.removeItem(CLUB_PLAYER_KEY);
  } catch {}
  return clean;
}

function monday(){
  const d=new Date();
  d.setHours(0,0,0,0);
  d.setDate(d.getDate()-(d.getDay()+6)%7);
  return +d;
}
function scores(){
  const raw=readJson(CLUB_RATING_KEY,{});
  return Object.fromEntries(Object.entries(raw||{}).filter(([,v])=>v?.name && !v.seed));
}
function ranked(map){
  return Object.values(map).sort((a,b)=>(b.stage||1)-(a.stage||1)||b.totalScore-a.totalScore);
}
export function loadClubRating(mode='all',level=1){
  const map=scores();
  if(mode==='all')return ranked(map);
  return Object.values(map).map(r=>({...r,points:mode==='week'?
    (r.week===monday()?r.weekScore:0):r.records?.[level]})).filter(r=>r.points>0).sort((a,b)=>b.points-a.points);
}

export function recordClubScore(playerName,runScore,deltaPts,combo=1,level=1,stage=1,levelScore=0){
  const name=String(playerName||'').trim().slice(0,24);
  const map=scores();
  const prevRank=ranked(map).findIndex(r=>r.name===name)+1||99;
  const prev=Object.hasOwn(map,name)?map[name]:{};
  const week=monday(), points=Math.max(0,Math.round(deltaPts||0));
  const records={...prev.records};
  if(levelScore>0)records[stage]=Math.max(records[stage]||0,levelScore);
  const entry={name,stage:Math.max(prev.stage||1,stage),level:Math.max(prev.level||1,level),
    totalScore:(prev.totalScore||0)+points,bestScore:Math.max(prev.bestScore||0,runScore),
    bestCombo:Math.max(prev.bestCombo||1,combo),updatedAt:Date.now(),records,week,
    weekScore:(prev.week===week?prev.weekScore||0:0)+points};
  const next={...map,[name]:entry};
  writeJson(CLUB_RATING_KEY,next);
  const rows=ranked(next),rank=rows.findIndex(r=>r.name===name)+1;
  return {rows,rank,climbed:rank<prevRank,entry};
}

export function isGoldTakenToday(today) {
  if (!today) return false;
  try { return localStorage.getItem(GOLD_KEY) === String(today); } catch { return false; }
}

export function markGoldTakenToday(today) {
  if (!today) return;
  try { localStorage.setItem(GOLD_KEY, String(today)); } catch {}
}

export function loadFpsCap() {
  try { return Number(localStorage.getItem(FPS_CAP_KEY)) === 30 ? 30 : 60; } catch { return 60; }
}

export function saveFpsCap(cap) {
  try { localStorage.setItem(FPS_CAP_KEY, String(cap === 30 ? 30 : 60)); } catch {}
}

export function loadQualityTier() {
  try {
    const raw = localStorage.getItem(QUALITY_KEY);
    if (raw == null) return 1;
    const v = Number(raw);
    if (v === 0 || v === 1 || v === 2) return v;
    return 1;
  } catch { return 1; }
}

export function saveQualityTier(tier) {
  try { localStorage.setItem(QUALITY_KEY, String(Math.max(0, Math.min(2, tier | 0)))); } catch {}
}
