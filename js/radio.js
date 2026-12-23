//  RADIO PLAYER – from stable (full)
// ------------------------------------------------------------
const RG_DEBUG = false; // Set true for development logging
const _log  = (...a) => { if (RG_DEBUG) console.log(...a); };
const _warn = (...a) => { if (RG_DEBUG) console.warn(...a); };
const _err  = (...a) => { if (RG_DEBUG) console.error(...a); };
const MK_PERF = window.__mkPerfProfile || {};
const MK_LOW_SPEC = !!MK_PERF.lowSpec;
// Buddy is an optional lightweight Classic visualizer.
const MK_BUDDY_VIZ = 11;
const MK_NO_VIZ = 12;
const MK_FLOW_VIZ = 13;
const isModernViz = mode => mode === MK_FLOW_VIZ || (mode >= 20 && mode <= 31);
const modernBaseMode = mode => mode === MK_FLOW_VIZ ? 4 : mode - 20;
// cliamp termināļa spektri (github.com/bjarneo/cliamp, MIT): tikai Pioneer un Pixel skatiem.
const MK_TERM_BY_LAYOUT = {pioneer:[40,41,42,43],pixel:[44,45,46]};
// "no 241 valsts", "no 200 valstīm" (skaitlis ar galā 1, bet ne 11 – vienskaitlis).
const countriesFrom = n => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'valsts' : 'valstīm'}`;
const isTermViz = mode => mode >= 40 && mode <= 46;
const termVizFor = layout => MK_TERM_BY_LAYOUT[layout] || [];
const MK_DEFAULT_VIZ = 7;
let __mkLastSpectrum = MK_DEFAULT_VIZ;
let aCtx, analyser, src, hls, masterGain, radioBus, radioPath, spacePath, radioImpulse, radioNoise;
let radioBalance = 0, radioEqConnected = false;
// The dock's mini player draws the music's spectrum from the same analyser (index.html __mkMiniDock.spectrum).
window.__mkRadioAnalyser = () => analyser || null;
let stationsList = [];
let recordStations = [];
let latvianStations = [];
let worldStations = [];
let extraLatvianStations = [];
let ehrStationRows = [];   // data/ehr-stations.json (scripts/build-ehr-stations.mjs): the "EHR" tab
// The "GTA" tab: data/wheel-stations.json names the games and stations; the audio (one long file per
// station) and the logos are on the home server only (the music host's /fm/ path), never in this repo or on the site.
const GTA_BASE = (localStorage.getItem('mk_gta_base') || 'https://music.rgapp.page/fm').replace(/\/+$/, '') + '/';
let gtaGames = [], gtaStations = [];
// A station is on air by the wall clock: everyone hears the same second of its recording.
const gtaLiveSecond = station => Math.floor(Date.now() / 1000 % station.gta.dur);
// Expose stationsList globally so lazy-load caller can detect when ready
Object.defineProperty(window, 'stationsList', { get(){ return stationsList; }, configurable:true });
Object.defineProperty(window, 'recordStations', { get(){ return recordStations; }, configurable:true });
Object.defineProperty(window, 'latvianStations', { get(){ return latvianStations; }, configurable:true });
// Station list loaded from external JSON (keeps this file readable)
let STATIONS_LOCAL = [];
async function loadLocalStationsJSON(){
    try {
        const r = await fetch('data/stations.json', { cache:'no-store' });
        if (!r.ok) throw new Error('stations.json fetch failed');
        STATIONS_LOCAL = await r.json();
    } catch(_e) { _warn('[Stations] Failed to load stations.json, using empty list'); STATIONS_LOCAL = []; }
}
function mergeUniqueStations(a,b){
    const out=[]; const seen=new Set();
    for (const src of [a||[], b||[]]) for (const s of src){
        if(!s || s.group === 'separator'){ out.push(s); continue; }
        const k = s.catalogKey || String((s.prefix||'').trim().toLowerCase()) || (String(s.title||'').trim().toLowerCase()+'|'+String(s.stream_hls||s.stream_128||s.stream_64||s.url||'').trim());
        if (seen.has(k)) continue;
        seen.add(k); out.push(s);
    }
    return out;
}
function refreshCombinedStations(){
    const currentKey = stationsList[currentIndex] && radioStationKey(stationsList[currentIndex]);
    stationsList = mergeUniqueStations(mergeUniqueStations(recordStations, latvianStations.concat(gtaStations)), worldStations);
    if (currentKey) { const index = stationsList.findIndex(s => s && radioStationKey(s) === currentKey); if (index >= 0) currentIndex = index; }
    window.dispatchEvent(new Event('rg-stations-ready'));
}

let currentIndex = 0;
let vizStyle = (function(){
    try {
        const defaultsVersion = '3';
        if (localStorage.getItem('mkRadioVizDefaultsVersion') !== defaultsVersion) {
            localStorage.setItem('mkRadioVizDefaultsVersion', defaultsVersion);
            localStorage.setItem('mkRadioViz', `spectrum:${MK_DEFAULT_VIZ}`);
        }
        const s = localStorage.getItem('mkRadioViz');
        if (s === 'buddy') return MK_BUDDY_VIZ;
        if (s && s.indexOf('spectrum:') === 0) { const n = +s.slice(9); if ((n >= 0 && n < MK_BUDDY_VIZ) || n === MK_NO_VIZ || isModernViz(n) || isTermViz(n)) { __mkLastSpectrum = n; return n; } }
    } catch(e){}
    return MK_DEFAULT_VIZ;
})();
let vizFamily = isTermViz(vizStyle) ? 'term' : isModernViz(vizStyle) ? 'new' : 'classic';
let isAdjustingVol = false;
let volTimeout;
let isFirstPlay = true; 

let __radioVizAccentRGB = [30, 215, 96];
let __radioImageSkin = false;
window.__radioVizAccentRGB = __radioVizAccentRGB;

const cvs = document.getElementById('vizCanvas');
const ctx = cvs.getContext('2d');
const dGif = document.getElementById('dolphin-bg');
const audio = new Audio();
audio.crossOrigin = "anonymous";
audio.preload = "none";
// The console's own spectrum is gone: on the desktop the one skeleton (#rmx, js/radio-max.js) covers the console
// and draws its own, and the phone has no radio window. What is left here only says when visuals rest.
function radioVisualsInactive() {
    // radio-anim: the dock-button reveal is running; the spectrum stays frozen
    // for those 300 ms and is restarted by the host once the reveal finishes.
    return document.hidden || window.__mkRadioSupersededByLacitis ||
        document.body.classList.contains('radio-hidden') ||
        document.body.classList.contains('radio-idle') ||
        document.body.classList.contains('radio-anim');
}
// Amp draws its own spectrum; the classic console, this canvas
// included, sits collapsed to 1x1 px under their shell. Analysing and painting
// it there was a second full visualizer loop nobody could see.
const radioWin = document.getElementById('radioWindow');
function radioConsoleCovered() {
    const layout = radioWin && radioWin.dataset.radioLayout;
    // The maximized skeleton (index.html #rmx, js/radio-max.js) draws its own spectrum over the console.
    return layout === 'amp' || !!(radioWin && radioWin.dataset.radioSkin);
}
window.__mkRadioConsoleCovered = radioConsoleCovered;
audio.addEventListener('play', () => {
    if (window.__mkRadioSupersededByLacitis) audio.pause();
});
// Idle the entire audio graph (EQ, reverb, vinyl noise, analyser)
// while paused; resume it on play. Frees CPU and stops the looping vinyl source.
audio.addEventListener('pause', () => {
    if (!audio.paused || aCtx?.state !== 'running') return;
    aCtx.suspend().then(() => {
        if (!audio.paused && !window.__mkRadioSupersededByLacitis && aCtx.state === 'suspended') return aCtx.resume();
    }).catch(() => {});
});
audio.addEventListener('play', () => {
    if (window.__mkRadioSupersededByLacitis) return;
    if (aCtx?.state === 'suspended' || aCtx?.state === 'interrupted') aCtx.resume().catch(() => {});
});
window.__mkPauseRadioForLacitis = function() {
    window.__mkRadioSupersededByLacitis = true;
    radioSession?.pause();
    window.rgListening?.release();
    const wasPlaying = !audio.paused;
    try { audio.pause(); } catch(e) {}
    syncRadioVisualLoops();
    const playButton = document.getElementById('playBtn');
    if (playButton) playButton.innerHTML = '<i class="fas fa-play"></i>';
    return wasPlaying;
};
window.__mkRadioPlaybackState = function() {
    return { paused: audio.paused, context: aCtx ? aCtx.state : 'none' };
};

function syncRadioVisualLoops() {
    syncMetadataPolling();
    window.rgPioneer?.sync();
}
window.__mkSyncRadioVisuals = syncRadioVisualLoops;

document.addEventListener('visibilitychange', syncRadioVisualLoops, { passive: true });

window.addEventListener('online', resumeDiscovery);
document.addEventListener('visibilitychange', resumeDiscovery);

const segContainer = document.getElementById('osd-segments');
for(let i=0; i<50; i++) {
    const s = document.createElement('div');
    s.className = 'seg';
    segContainer.appendChild(s);
}

const iconMap = {'lo-fi': 'fa-mug-hot', 'deep': 'fa-keyboard', 'techno': 'fa-microchip', 'house': 'fa-home', 'dance': 'fa-bolt', 'chill': 'fa-leaf', 'rock': 'fa-guitar'};
function getIcon(title) {
    const t = title.toLowerCase();
    for (let key in iconMap) { if (t.includes(key)) return iconMap[key]; }
    return 'fa-compact-disc';
}

// ------------------------------------------------------------
//  One now-playing lifecycle for every source. Record supplies a directory
//  and a track endpoint; other adapters use the current mount or station ID.
// ------------------------------------------------------------
const RR_PROXY_BASE = "https://radio.rgapp.page/api";
const RR_STATIONS_URL = RR_PROXY_BASE + '/stations/?rg=compact';
const RR_NOW_URL = `${RR_PROXY_BASE}/stations/now/`;

let rrPrefixToId = null;      // { prefix: id }
let rrMapPromise = null;
let rrCatalogPending = null;
let rrCompact = false;
let npTimer = null;
let npBlankTimer = 0;   // the wait before a newly chosen station's own picture is shown (startNowPlaying)
let npLastKey = "";
let npGeneration = 0;
let npInFlight = null;
let npFitTimer = null;
let npStationLogo = "";
const npMini = document.getElementById('radioMini');
if (npMini) new MutationObserver(syncMetadataPolling).observe(npMini, {attributes:true, attributeFilter:['hidden']});
let npMetadataController = null;
audio.addEventListener('pause', () => { if (audio.paused) syncMetadataPolling(); });
audio.addEventListener('playing', () => {
    if (radioStreamURL) radioHealth.mark(radioStreamURL, true);
    syncMetadataPolling();
});

function npEl(id){ return document.getElementById(id); }

// Auto-fit Now Playing text so it stays inside the tech panel.
// We shrink font-size (within safe bounds) if the line would overflow.
function fitTextToWidth(el, maxPx, minPx){
    if (!el) return;
    const parent = el.parentElement;
    if (!parent) return;

    // Reset to max, then shrink until it fits (or hits min).
    let size = maxPx;
    el.style.fontSize = size + "px";

    // Use parent width (np-lines) as the available area.
    const avail = parent.clientWidth || 0;
    if (!avail) return;

    // If it already fits, we’re done.
    if (el.scrollWidth <= avail) return;

    for (size = maxPx; size >= minPx; size -= 0.5){
        el.style.fontSize = size + "px";
        if (el.scrollWidth <= avail) break;
    }
}

function fitNowPlaying(){
    const a = npEl("npArtist");
    const t = npEl("npTitle");
    if (!a || !t) return;
    // Wait 1 frame so layout is up-to-date (important after text changes).
    requestAnimationFrame(() => {
        fitTextToWidth(a, 12, 8);
        fitTextToWidth(t, 11, 8);
    });
}

function deriveRRPrefix(st){
    if (st?.group && st.group !== 'radiorecord' && st.group !== 'record') return '';
    // Prefer explicit prefix if present
    if (st && st.prefix) return st.prefix;

    const url = String(st?.stream_hls || st?.hls || st?.url || "");
    // Typical: http(s)://hls-01-radiorecord.hostingradio.ru/<prefix>/playlist.m3u8
    const m = url.match(/hostingradio\.ru\/([^\/\?]+)\//i);
    if (m && m[1]) return m[1];
    return "";
}

function setNowUI(artist = "", title = "", coverUrl = ""){
    clearTimeout(npBlankTimer);
    const a = npEl("npArtist");
    const t = npEl("npTitle");
    const cover = npEl("npCover");

    if (a) a.textContent = String(artist || "").trim();
    if (t) t.textContent = String(title || "").trim();
    if (document.getElementById('stationOverlay')?.style.display === 'grid') syncPickerTrack();

    // Keep both lines inside the box by shrinking text when needed.
    fitNowPlaying();

    if (!cover) return;
    // No crossOrigin on the visible cover: CORS-less art hosts made the image
    // fail outright (broken icon). Ambilight samples colors via its own
    // crossOrigin Image, so the visible img doesn't need it.
    if (!cover._mkErrBound) {
        cover._mkErrBound = true;
        cover.addEventListener('error', () => {
            const fallback = cover._mkStationLogo || LACITIS_RADIO_FALLBACK;
            if (cover.getAttribute('src') === LACITIS_RADIO_FALLBACK) return;
            cover.src = cover.getAttribute('src') === fallback ? LACITIS_RADIO_FALLBACK : fallback;
            cover.style.display = "block";
            cover.style.opacity = "0.92";
            window.rgListening?.metadata();
        });
    }
    cover.removeAttribute("crossorigin");
    cover._mkStationLogo = npStationLogo;
    // Record answers its own "no art" placeholder as a site-relative path
    // (/local/templates/.../DefaultTrack_600.png): against this app it is a
    // 404 and a broken cover first. The station logo stands in instead.
    if (!/^https?:\/\//i.test(coverUrl)) coverUrl = "";
    const nextSrc = coverUrl || npStationLogo || LACITIS_RADIO_FALLBACK;
    if (cover.getAttribute('src') !== nextSrc) cover.src = nextSrc;
    cover.style.display = "block";
    cover.style.opacity = "0.92";
    document.dispatchEvent(new CustomEvent('rg-now-playing-art', {
        detail: { artist, title, coverUrl: nextSrc }
    }));
}

// Native media controls apply their own mask. Keep the dock artwork inside a safe square.
function radioArtwork() {
    const cover = npEl('npCover');
    if (!cover?.getAttribute('src') || /\/radio-default\.svg(?:[?#]|$)/.test(cover.src)) {
        return [{src:new URL('data/radio-default.png', document.baseURI).href, sizes:'512x512', type:'image/png'}];
    }
    return [{src:cover.src}];
}

// Re-fit Now Playing text when the window / radio panel changes size (debounced).
window.addEventListener("resize", () => {
    clearTimeout(npFitTimer);
    npFitTimer = setTimeout(fitNowPlaying, 120);
});

// The catalogue and an early play can request the same directory.
// Share the in-flight response; retain only the small alias index afterwards.
function recordDirectory() {
    if (!rrCatalogPending) {
        rrCatalogPending = fetchRadioJson(RR_STATIONS_URL)
            .then(json => {
                const root = json?.result || json?.data || json;
                if (!(Array.isArray(root) ? root : root?.stations)?.length) throw new Error('Empty catalogue');
                return json;
            })
            .catch(error => {
                if (error.name === 'AbortError' || navigator.onLine === false) throw error;
                return fetchRadioJson(RR_PROXY_BASE + '/stations/');
            })
            .finally(() => { rrCatalogPending = null; });
    }
    return rrCatalogPending;
}

async function fetchRadioJson(url, signal){
    if (signal?.aborted) throw signal.reason;
    const cancel = () => controller.abort();
    const controller = new AbortController();
    let timer;
    signal?.addEventListener('abort', cancel, {once:true});
    const deadline = new Promise((_resolve, reject) => {
        timer = setTimeout(() => { controller.abort(); reject(new Error('Radio metadata timed out')); }, 20000);
    });
    const request = Promise.resolve().then(() => fetch(url, { cache: 'no-store', signal: controller.signal }))
        .then(r => { if (!r.ok) throw new Error('Radio metadata unavailable'); return r.json(); });
    try { return await Promise.race([request, deadline]); }
    finally { clearTimeout(timer); signal?.removeEventListener('abort', cancel); }
}

async function ensureRRPrefixMap(directory){
    if (rrPrefixToId) return rrPrefixToId;
    if (rrMapPromise) return rrMapPromise;

    rrMapPromise = (async () => {
        try {
            const json = directory || await (typeof recordDirectory === 'function' ? recordDirectory() : fetchRadioJson(RR_STATIONS_URL));
            const root = json?.result || json?.data || json;
            const list = Array.isArray(root) ? root : (Array.isArray(root?.stations) ? root.stations : null);
            if (!list || !list.length) throw new Error("Invalid radio station list");
            const map = {};
            for (const s of list){
                const prefix = String(s?.prefix || s?.code || "").trim();
                const id = String(s?.id ?? s?.station_id ?? "").trim();
                if (prefix && id) map[prefix] = id;
                // The embedded HLS list uses paths such as record-rmx, while
                // the API's canonical prefix is rmx. Both identify one station.
                if (id) {
                    for (const url of [s?.stream_hls, s?.hls, s?.url]) {
                        const streamPrefix = deriveRRPrefix({url});
                        if (streamPrefix) map[streamPrefix] = id;
                    }
                }
            }
            rrPrefixToId = map;
            return rrPrefixToId;
        } catch(e) {
            return {}; // A temporary failure must not permanently cache an empty map.
        }
    })();
    // (after the assignment: a list refused at once would otherwise stay the answer for good)
    rrMapPromise.finally(() => { rrMapPromise = null; });

    return rrMapPromise;
}

function parseNowList(json){
    const arr = json?.result || json?.data || json;
    return Array.isArray(arr) ? arr : [];
}

function pickCover(tr){
    return tr?.image600 || tr?.image200 || tr?.image100 || tr?.cover || "";
}

// A Latvian station's song from RG Music's server, the same one "Tagad ēterā" shows: some streams (POWER FM,
// CAPITAL FM) cannot be read by a page. No answer there: the page tries the stream itself.
async function streamSong(st, signal) {
    if (st.group !== 'latvija' || st.ehr) return null;
    try {
        const limit = AbortSignal.any([signal, AbortSignal.timeout(6000)]);
        const song = (await fetchRadioJson(RG_MUSIC_API + '/now?s=' + encodeURIComponent(st.title), limit)).songs[st.title];
        return song ? { artist: song[0], title: song[1], cover: largeCover(song[2]) } : null;
    } catch (_) { return null; }
}

async function fetchNowForStation(st, signal){
    const prefix = deriveRRPrefix(st);
    if (!prefix) return await streamSong(st, signal) || window.rgRadioMetadata?.fetch(st, signal, radioStreamURL) || null;

    const map = st.id ? null : await ensureRRPrefixMap();
    const id = st.id || map?.[prefix];
    if (!id || signal?.aborted) return null;

    // Filter only if the Worker advertised support in its catalogue.
    const compact = typeof rrCompact !== 'undefined' && rrCompact;
    const json = await fetchRadioJson(compact ? RR_NOW_URL + '?rg_station=' + encodeURIComponent(id) : RR_NOW_URL, signal);
    const list = parseNowList(json);
    const item = list.find(x => String(x?.id ?? x?.station_id ?? "") === String(id));
    const tr = item?.track || null;
    if (!tr) return null;

    const artist = String(tr.artist || "").trim();
    const title = String(tr.song || tr.title || "").trim();
    const cover = pickCover(tr);

    if (!artist && !title) return null;
    return { artist, title, cover };
}

async function updateNowPlaying(st){
    if (!radioMetadataVisible() || audio.paused || npInFlight === npGeneration) return;
    const generation = npGeneration;
    if (!npMetadataController || npMetadataController.signal.aborted) npMetadataController = new AbortController();
    npInFlight = generation;
    try {
        const signal = npMetadataController.signal;
        const hit = await fetchNowForStation(st, signal);
        if (generation !== npGeneration || signal.aborted || !radioMetadataVisible() || audio.paused) return;
        const key = hit ? JSON.stringify([hit.artist, hit.title, hit.cover || '']) : 'none';
        if (key === npLastKey) return;
        npLastKey = key;
        if (!hit) {
            setNowUI("", "", "");
            return;
        }
        setNowUI(hit.artist || "", hit.title || "", hit.cover || "");
        if (!/^https?:/i.test(hit.cover || '') && hit.artist && hit.title) void songCover(hit.artist, hit.title).then(cover => {
            if (cover && generation === npGeneration && npLastKey === key) setNowUI(hit.artist, hit.title, cover);
        });
    } catch(e) {
        // keep last value
    } finally {
        if (npInFlight === generation) npInFlight = null;
    }
}

function radioMetadataVisible() {
    if (typeof window !== 'undefined' && window.__mkRadioSupersededByLacitis) return false;
    if (!radioVisualsInactive()) return true;
    if (typeof document === 'undefined' || document.hidden) return false;
    return document.getElementById('radioMini')?.hidden === false;
}

let npStation = null;
function syncMetadataPolling(){
    if (!npStation || !radioMetadataVisible() || audio.paused) {
        if (npInFlight !== null) {
            npGeneration++;
            npInFlight = null;
            npMetadataController?.abort();
        }
        clearInterval(npTimer);
        npTimer = null;
        return;
    }
    if (npTimer) return;
    const st = npStation;
    const delay = deriveRRPrefix(st) ? (MK_LOW_SPEC ? 20000 : 8000) : 30000;
    updateNowPlaying(st);
    let last = Date.now();
    npTimer = setInterval(() => {
        // An older proxy returns tracks for every station. Limit this cost
        // while only the small dock is visible, until the proxy is upgraded.
        if (typeof rrCompact !== 'undefined' && !rrCompact && deriveRRPrefix(st)
            && radioVisualsInactive() && Date.now() - last < 30000) return;
        last = Date.now();
        updateNowPlaying(st);
    }, delay);
}

// true: the new station's song is on its way, and what is shown changes when it lands
function startNowPlaying(st){
    clearInterval(npTimer);
    npTimer = null;
    npStation = null;
    npGeneration++;
    npMetadataController?.abort();
    npMetadataController = new AbortController();
    npStationLogo = stationLogoUrl(st);
    npLastKey = "";
    const blank = () => { setNowUI("", "", ""); return false; };
    if (st.gta) return blank();   // one long recording: there is no song list to ask

    // One session owns metadata, even while the large player is closed.
    const p = deriveRRPrefix(st);
    if (!p && !window.rgRadioMetadata) return blank();

    npStation = st;
    syncMetadataPolling();
    if (!radioMetadataVisible()) return blank();   // no player is shown: nothing will be asked
    // The station's own picture with "RG Radio" used to flash for a moment before its song came (the user,
    // 2026-12-17). The last song stays until the new one is known (it is asked once the station plays), or
    // 900 ms have passed without it.
    clearTimeout(npBlankTimer);
    const known = airTimer && airSongs.get(radioStationKey(st));   // chosen in "Tagad ēterā": its song is on the screen already
    if (known) setNowUI(known[1], known[0], largeCover(known[2]));
    else npBlankTimer = setTimeout(blank, 900);
    return true;
}

function toggleMenu(forceOpen) {
    const el = document.getElementById('stationOverlay');
    if (!el) return;
    const iframe = document.getElementById('calIframe');
    const closing = !!el._mkClosing;
    const isNowOpen = typeof forceOpen === 'boolean' ? forceOpen : (el.style.display !== 'grid' || closing);
    const MM = window.MinkaMotion;
    // Grows out of the button that opened it and returns into it (js/mk-motion.js).
    const origin = (MM && MM.recentLauncher && MM.recentLauncher()) || Array.from(document.querySelectorAll('.station-btn')).find(b => b.getClientRects().length) || null;
    const wasVisible = el.style.display === 'grid' && !closing;
    if (!isNowOpen && !wasVisible) return;

    if (isNowOpen) {
        el._mkClosing = false;
        if (el.style.display !== 'grid' || closing) {
            // Always opens on Populārākās, RG's most played (the user, 2026-11-29)
            stationPickerSource = 'popular';
            stationPickerQuery = '';
            clearTimeout(stationPickerSearchTimer);
            const search = el.querySelector('#stationPickerSearch');
            if (search) search.value = '';
        }
        // Placed before it shows: tell the placement it is opening (the center dock widens the player for it). The player
        // takes its wide place at once, still down by the dock (mk-cd-snap: no width/left transition), then rises with the
        // list as one wide surface; a width eased during the rise ran a layout every frame and left the list wider than it.
        if (!wasVisible) { const rwSnap = document.getElementById('radioWindow'); if (rwSnap) { rwSnap.classList.add('mk-cd-snap'); setTimeout(() => rwSnap.classList.remove('mk-cd-snap'), 420); } }
        el._mkWillOpen = true;
        positionStationPicker(el);
        el._mkWillOpen = false;
    }

    // Kalendārs izgaist, kamēr saraksts ir atvērts; aizverot atgriežas (M3 kustība CSS).
    document.documentElement.classList.toggle('mk-stations-full', isNowOpen && stationPickerFull());
    const joined = !!el.classList?.contains('mk-st-joined');
    const rwin = document.getElementById('radioWindow');
    const still = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !el.animate;
    // The player and the list are one surface (as a music app's sheet): the list starts as far down as the player rises
    // and rides up glued under it, same distance, time and curve, instead of fading in at the top while the player is
    // still on its way (the user: the list showed first, the player arrived after). Transform and opacity only: both on
    // the compositor (a clip-path reveal repainted the whole list every frame, which stuttered on the work PCs).
    const ride = el._mkLift || 0;
    const grow = [{ opacity: 0, transform: `translateY(${ride}px)`, offset: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, transform: 'none', offset: 1 }];
    const lifted = `0 ${-(el._mkLift || 0)}px`;
    if (isNowOpen) {
        el.style.display = 'grid';
        el.style.pointerEvents = '';
        rwin?.classList.toggle('mk-st-joined', joined);
        if (joined && rwin) rwin.style.translate = lifted;
        if (!wasVisible) {
            el._mkOrigin = origin;
            if (joined) {
                if (!still) {
                    el.animate(grow, { duration: 360, easing: 'cubic-bezier(.2,0,0,1)' });
                    rwin?.animate([{ translate: '0 0' }, { translate: lifted }], { duration: 360, easing: 'cubic-bezier(.2,0,0,1)' });
                }
            } else if (MM) MM.openSurface(el, { key: 'stations', origin });
        }
    } else if (joined) {
        el._mkClosing = true;
        el.style.pointerEvents = 'none';
        const done = () => { el._mkClosing = false; el.style.pointerEvents = ''; el.style.display = 'none'; if (rwin) { rwin.classList.remove('mk-st-joined'); rwin.style.translate = ''; } };
        if (still) done();
        else {
            if (rwin) { rwin.style.translate = ''; rwin.animate([{ translate: lifted }, { translate: '0 0' }], { duration: 320, easing: 'cubic-bezier(.4,0,.2,1)' }); }   // down and landing softly in the dock (an accelerating 260 ms looked like a fall: the user)
            el.animate([{ opacity: 1, transform: 'none', offset: 0 }, { opacity: 0, offset: 0.25 }, { opacity: 0, transform: `translateY(${ride}px)`, offset: 1 }], { duration: 320, easing: 'linear' }).finished.then(done, done);   // fades out first, while the player narrows and goes down
        }
    } else if (MM) {
        el._mkClosing = true;
        el.style.pointerEvents = 'none';
        MM.closeSurface(el, { key: 'stations', origin: el._mkOrigin || origin }, () => {
            el._mkClosing = false;
            el.style.pointerEvents = '';
            el.style.display = 'none';
        });
    } else {
        el.style.display = 'none';
    }
    if (isNowOpen) {
        renderStationOverlay();
        if (stationPickerSource === 'featured') void loadFeaturedStations();
        if (!wasVisible) requestAnimationFrame(() => el.querySelector('.station-tile.is-current')?.scrollIntoView({ block: 'center', inline: 'nearest' }));
        el.querySelectorAll('[data-station-source]').forEach(button => {
            const active = button.dataset.stationSource === stationPickerSource;
            button.classList.toggle('active', active);
            button.setAttribute('aria-selected', String(active));
        });
    }
    el.setAttribute('aria-hidden', isNowOpen ? 'false' : 'true');
    document.querySelectorAll('.station-btn').forEach(button => button.setAttribute('aria-expanded', String(isNowOpen)));
    // Disable iframe pointer events while overlay is open (prevents click-through)
    if (iframe) iframe.style.pointerEvents = isNowOpen ? 'none' : '';
    if (isNowOpen) {
        requestAnimationFrame(() => {
            if (el.style.display !== 'grid') return;
            const search = document.getElementById('stationPickerSearch');
            if (search) search.focus({ preventScroll: true });
        });
    }
}

// Datorā saraksts atveras kalendāra vietā (viss kalendārs uz to brīdi izgaist).
function stationPickerFull() {
    return window.innerWidth >= 900 && !document.documentElement.classList.contains('mk-mobile-shell') && !!document.getElementById('calendarEmbed');
}
// On a desktop, with the radio window open, the list is the player opening up: the player rises to where the calendar
// starts and the list fills the room under it, exactly as wide, so the two read as one player (mk-st-joined on both).
function stationPickerJoined() {
    const rw = document.getElementById('radioWindow');
    return stationPickerFull() && !!rw && rw.offsetWidth > 0 && !document.body.classList.contains('radio-hidden') && !document.body.classList.contains('radio-idle');
}
function positionStationPicker(el) {
    const joined = stationPickerJoined();
    el.classList?.toggle('mk-st-joined', joined);
    document.getElementById('radioWindow')?.classList?.toggle('mk-st-joined', joined && el.style.display === 'grid');
    if (joined) {
        // The visible player: Amp draws a narrower shell inside a full-width window. Its height and top are read
        // from layout (offset*), which the lift below does not change.
        // Only Amp draws on a transparent full-width window; the other looks are the window itself (its frame
        // included), so the list takes the window's own edges there.
        const rw = document.getElementById('radioWindow'), w = rw.getBoundingClientRect();
        // The visible shell only: the full-width drag strip and the source bar are children too, and taking their
        // outer edges made the list wider than the player on some window sizes.
        // Both shells stay in the DOM once built: take the one for the current look, never the first in the page.
        const shellEl = rw.dataset.radioLayout === 'amp' ? rw.querySelector?.(':scope > .amp-shell') : null;
        const b = shellEl && shellEl.offsetWidth > 10 ? shellEl.getBoundingClientRect() : w;
        let left = b.left, right = b.right;
        const c = document.getElementById('calendarEmbed').getBoundingClientRect();
        // The player rises to where the calendar starts; the list fills the room it leaves, right under it.
        const top = Math.max(6, c.top), lift = Math.max(200, Math.round(rw.offsetTop - top));
        // In the center dock (js/radio-max.js) the player stands in the dock's row, narrow: with the list open it widens
        // (index.html html.mk-cd-st) and the list ends above the dock's row, clear of the dock's two halves.
        const root = document.documentElement, cdock = root.classList.contains('mk-cdock') && (el.style.display === 'grid' || el._mkWillOpen) && !el._mkClosing;
        let height = lift;
        if (cdock) {
            const wide = Math.min(Math.round(1140 * (parseFloat(getComputedStyle(document.getElementById('bottomBtnBar')).zoom) || 1)), window.innerWidth - 24), wl = Math.round((window.innerWidth - wide) / 2);
            // on the player, not on the root: a custom property there restyles every element of the page, the calendar too
            rw.style.setProperty('--mkcd-st-left', wl + 'px'); rw.style.setProperty('--mkcd-st-w', wide + 'px');
            root.classList.add('mk-cd-st');
            left = wl; right = wl + wide;
            const dockTop = document.getElementById('bottomBtnBar')?.getBoundingClientRect().top || window.innerHeight;
            height = Math.max(160, lift - (rw.offsetTop + rw.offsetHeight - (dockTop - 10)));
        }
        // Under the lifted player itself: on short windows the lift (at least 200 px) is more than the room above it.
        Object.assign(el.style, { left: left + 'px', width: (right - left) + 'px', top: (rw.offsetTop - lift + rw.offsetHeight) + 'px', height: height + 'px', right: 'auto', bottom: 'auto' });
        el._mkLift = lift;
        if (el.style.display === 'grid' && !el._mkClosing) rw.style.translate = `0 ${-lift}px`;
        return;
    }
    if (stationPickerFull()) {
        const r = document.getElementById('calendarEmbed').getBoundingClientRect();
        Object.assign(el.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', right: 'auto', bottom: 'auto' });
        return;
    }
    // Position near the radio window
    const win = document.getElementById('radioWindow');
    if (win) {
        const r = win.getBoundingClientRect();
        // Wide enough for three station columns on a desktop screen; centred,
        // so it may be wider than the player below it.
        const ow = Math.max(280, Math.min(window.innerWidth - 24, 1040));
        const dock = document.getElementById('dockShelf');
        const dockTop = dock?.getBoundingClientRect().top || window.innerHeight;
        // The picker always lives above the radio/dock. Opening it below the
        // player made its last rows disappear behind Minka's fixed toolbar.
        const overlayBottom = Math.min(window.innerHeight - 12, Math.max(192, Math.min(r.top - 12, dockTop - 12)));
        const oh = Math.min(window.innerHeight - 24, Math.max(180, Math.min(470, overlayBottom - 12)));
        el.style.width = ow + "px";
        el.style.height = oh + "px";
        el.style.right = "auto";
        el.style.bottom = "auto";

        // Keep the picker visually balanced instead of pinning it to the
        // right edge like a side panel.
        const left = Math.max(12, (window.innerWidth - ow) / 2);

        const top = Math.max(12, overlayBottom - oh);

        el.style.left = left + "px";
        el.style.top = top + "px";
    }

}

window.addEventListener('resize', () => {
    const overlay = document.getElementById('stationOverlay');
    if (overlay?.style.display === 'grid') positionStationPicker(overlay);
});

document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || document.getElementById('mediaProfile')?.open) return;
    const el = document.getElementById('stationOverlay');
    if (el && el.style.display === 'grid') toggleMenu(false);
});

document.addEventListener('pointerdown', (event) => {
    const overlay = document.getElementById('stationOverlay');
    if (!overlay || overlay.style.display !== 'grid') return;
    const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
    const clickedOverlay = path.includes(overlay) || overlay.contains(event.target);
    // Pogas "Stacijas" (arī Amp) pašas pārslēdz sarakstu: otrs klikšķis to aizver.
    const clickedTrigger = path.some(node => node?.classList?.contains('station-btn') || node?.dataset?.act === 'stations');
    // Joined to the radio, the player below is part of it: playing or skipping there keeps the list open.
    const clickedPlayer = !!overlay.classList?.contains('mk-st-joined') && path.includes(document.getElementById('radioWindow'));
    // The player's own sheets (sound effects, the 10-band EQ dialog) are part of it too: using them keeps the list
    // open (closing it here dropped the lifted player back to the dock, which read as the radio minimising).
    const clickedSheet = path.some(node => node?.id === 'mediaProfile' || node?.id === 'slowFxPanel' || node?.classList?.contains('minka-eq'));
    if (!clickedOverlay && !clickedTrigger && !clickedPlayer && !clickedSheet) toggleMenu(false);
}, true);


// Spectrum modes, including the original Pioneer dolphin.
const VIZ_MODES = [
    { idx: 31, label: "PIXEL VILNIS", hint: "PixelPlayer Material vilnis" },
    ...['PIXEL','MIRROR','LINE','CLASSIC','CENTER','PEAKS','WAVE','MATRIX','VU','LED','DOT VU'].map((label,i)=>({idx:20+i,label,hint:'Jaunais skats'})),
    { idx: 0, label: "PIXEL", hint: "pixel bars" },
    { idx: 1, label: "MIRROR", hint: "mirror bars" },
    { idx: 2, label: "LINE", hint: "line scope" },
    { idx: 3, label: "CLASSIC", hint: "bars" },
    { idx: 4, label: "CENTER", hint: "center bars" },
    { idx: 5, label: "DOLPHIN", hint: "side peaks" },
    { idx: 6, label: "WAVE", hint: "smooth wave" },
    { idx: 7, label: "MATRIX", hint: "dot grid" },
    { idx: 8, label: "VU", hint: "VU needle meters" },
    { idx: 9, label: "LED", hint: "LED bar spectrum" },
    { idx: 10, label: "DOT VU", hint: "dot-matrix spectrum" },
    { idx: 40, label: "STEREO", hint: "cliamp: kreisais un labais kanāls" },
    { idx: 41, label: "SPOGULIS", hint: "cliamp: spoguļstabiņi" },
    { idx: 42, label: "RETRO", hint: "cliamp: synthwave saule un režģis" },
    { idx: 43, label: "KALNI", hint: "cliamp: skaļuma kalni" },
    { idx: 44, label: "LIESMAS", hint: "cliamp: liesmas" },
    { idx: 45, label: "PUNKTI", hint: "cliamp: braille punktu stabiņi" },
    { idx: 46, label: "RED SECTOR", hint: "cliamp: Amiga demo stabiņi" },
    { idx: MK_BUDDY_VIZ, label: "BUDDY", hint: "Viegls pikseļu tēls" },
    { idx: MK_NO_VIZ, label: "Bez vizualizācijas", hint: "Nekas netiek zīmēts" },
];

function getVizMode(idx){
    if(idx === MK_FLOW_VIZ) idx = 24;
    if (idx === MK_BUDDY_VIZ) return { idx: MK_BUDDY_VIZ, label: "BUDDY", hint: "pixel buddy" };
    return VIZ_MODES.find(m => m.idx === idx) || VIZ_MODES[3];
}

function setVizStyle(idx){
    if(idx===MK_FLOW_VIZ)idx=24;
    if(idx!==MK_NO_VIZ)vizFamily=isTermViz(idx)?'term':isModernViz(idx)?'new':'classic';
    // Spectrum only
    vizStyle = VIZ_MODES.some(m => m.idx === idx) || idx === MK_BUDDY_VIZ ? idx : MK_DEFAULT_VIZ;
    mkSaveVizPref();
    updateVizLabel();
    applyVizMode();
}

function switchVizFamily(family){
    if(family==='term'){const list=termVizFor(document.getElementById('radioWindow')?.dataset.radioLayout);if(list.length)setVizStyle(list.includes(vizStyle)?vizStyle:list[0]);return;}
    const base=isModernViz(vizStyle)?modernBaseMode(vizStyle):(vizStyle<=10?vizStyle:4);
    setVizStyle(family==='new'?20+base:(base===11?6:base));
}

function mkSaveVizPref(){
    try { localStorage.setItem('mkRadioViz', vizStyle === MK_BUDDY_VIZ ? 'buddy' : ('spectrum:' + vizStyle)); } catch(e){}
    if (vizStyle !== MK_BUDDY_VIZ) __mkLastSpectrum = vizStyle;
}

// Shared by station names, search fields and appearance controls.
function escapeHtml(s){
    return String(s).replace(/[&<>"']/g, (m) => ({
        '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
    }[m]));
}

function updateVizLabel(){

    const el = document.getElementById('vizLabel');
    if(!el) return;
    el.textContent = '';
    el.style.display = 'none';
}


let pioneerPlayerPromise = null;
function ensurePioneerPlayer() {
    if (!pioneerPlayerPromise) pioneerPlayerPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'js/radio-pioneer.js?v=20261012dot1';
        script.onload = () => {
            window.rgPioneer.init({image:dGif, button:document.getElementById('vizBtn'), audio,
                isActive:() => vizStyle === 5, getAnalyser:() => analyser,
                isCovered:() => isAdjustingVol,
                isRunning:() => !audio.paused && !radioVisualsInactive(),
                selectMode:() => setVizStyle(5), disable:() => setVizStyle(MK_NO_VIZ)});
            resolve(window.rgPioneer);
        };
        script.onerror = () => { script.remove(); pioneerPlayerPromise = null; reject(new Error('Pioneer load failed')); };
        document.head.appendChild(script);
    });
    return pioneerPlayerPromise;
}
document.getElementById('vizBtn')?.addEventListener('click', async event => {
    event.preventDefault();event.stopPropagation();
    try { (await ensurePioneerPlayer()).open(); }
    catch (_) { event.currentTarget?.setAttribute('title','Neizdevās ielādēt skatus. Nospied vēlreiz.'); }
});

function tuneRadioAnalyser() {
    // At 48 kHz a 256-point FFT pools almost all of the bass in bin zero.
    // The desktop M3 curve and dancers share this one analyser.
    const m3 = !!radioWin?.dataset.radioSkin;
    const term = !m3 && isTermViz(vizStyle);
    const modern = m3 || isModernViz(vizStyle);
    const size = term ? 2048 : modern ? 1024 : 256;
    analyser.fftSize = MK_LOW_SPEC ? size / 2 : size;
    analyser.minDecibels = modern ? -85 : -100;
    analyser.maxDecibels = modern ? -5 : -30;
    analyser.smoothingTimeConstant = m3 ? .22 : term ? 0 : modern ? .12 : .8;
}

function applyVizMode() {
    const disabled = vizStyle === MK_NO_VIZ;
    document.body.classList.toggle('radio-viz-off', disabled);
    document.body.classList.toggle('radio-viz-flow', isModernViz(vizStyle));
    document.body.classList.toggle('radio-viz-dolphin', vizStyle === 5);
    document.body.classList.toggle('radio-viz-term', isTermViz(vizStyle));
    if (analyser) tuneRadioAnalyser();
    // Clear previous layers at selection time, even while paused or in an extra renderer.
    if(dGif){dGif.style.display=vizStyle===5?'block':'none';dGif.style.opacity=vizStyle===5?'1':'0';}
    if(ctx&&cvs)ctx.clearRect(0,0,cvs.width,cvs.height);
    if (vizStyle === 5) void ensurePioneerPlayer().then(player => player.sync()).catch(() => {});
    window.dispatchEvent(new Event('rg-viz-change'));
    if (disabled) {
        if (dGif) dGif.style.opacity = 0;
        if (ctx && cvs) ctx.clearRect(0, 0, cvs.width, cvs.height);
    }

}

updateVizLabel();
applyVizMode();

// ── Latvian stations loaded from provided M3U file (embedded for offline/file://) ──
const LATVIAN_STATIONS = [
  {title:"──── LATVIJAS RADIO (M3U) ────",group:"separator",stream_128:"",stream_320:"",stream_hls:"",stream_64:"",prefix:"",id:""},
  {title:"ABC LOUNGE",group:"latvija",stream_128:"https://listen.openstream.co/4457/audio",stream_320:"https://listen.openstream.co/4457/audio",stream_hls:"",stream_64:"https://listen.openstream.co/4457/audio",prefix:"",id:""},
  {title:"ABSOLUTE CHILLOUT",group:"latvija",stream_128:"https://streaming.live365.com/b05055_128mp3",stream_320:"https://streaming.live365.com/b05055_128mp3",stream_hls:"",stream_64:"https://streaming.live365.com/b05055_128mp3",prefix:"",id:""},
  {title:"ALISE PLUS",group:"latvija",stream_128:"https://fm2inet.aliseplus.lv:8000",stream_320:"https://fm2inet.aliseplus.lv:8000",stream_hls:"",stream_64:"https://fm2inet.aliseplus.lv:8000",prefix:"",id:""},
  {title:"AVTORADIO",group:"latvija",stream_128:"https://live.relaxfm.lv/03",stream_320:"https://live.relaxfm.lv/03",stream_hls:"",stream_64:"https://live.relaxfm.lv/03",prefix:"",id:""},
  {title:"BALTKOM RADIO",group:"latvija",stream_128:"https://live.relaxfm.lv/08",stream_320:"https://live.relaxfm.lv/08",stream_hls:"",stream_64:"https://live.relaxfm.lv/08",prefix:"",id:""},
  {title:"BIG RADIO – 70s FM",group:"latvija",stream_128:"https://bigrradio.cdnstream1.com/5182_128?listenerid=ea4ef9d7-dc2d-496b-9f18-5bbd5ca7923a&cb=974096.mp3",stream_320:"https://bigrradio.cdnstream1.com/5182_128?listenerid=ea4ef9d7-dc2d-496b-9f18-5bbd5ca7923a&cb=974096.mp3",stream_hls:"",stream_64:"https://bigrradio.cdnstream1.com/5182_128?listenerid=ea4ef9d7-dc2d-496b-9f18-5bbd5ca7923a&cb=974096.mp3",prefix:"",id:""},
  {title:"CAPITAL FM",group:"latvija",stream_128:"https://media-ssl.musicradio.com/CapitalTeesside",stream_320:"https://media-ssl.musicradio.com/CapitalTeesside",stream_hls:"",stream_64:"https://media-ssl.musicradio.com/CapitalTeesside",prefix:"",id:""},
  {title:"CHILLTRAX",group:"latvija",stream_128:"https://streamssl.chilltrax.com/",stream_320:"https://streamssl.chilltrax.com/",stream_hls:"",stream_64:"https://streamssl.chilltrax.com/",prefix:"",id:""},
  {title:"DETSKOE",group:"latvija",stream_128:"https://pub0101.101.ru:8000/stream/air/aac/64/199",stream_320:"https://pub0101.101.ru:8000/stream/air/aac/64/199",stream_hls:"",stream_64:"https://pub0101.101.ru:8000/stream/air/aac/64/199",prefix:"",id:""},
  {title:"DFM",group:"latvija",stream_128:"https://dfm.hostingradio.ru/dfm128.mp3",stream_320:"https://dfm.hostingradio.ru/dfm128.mp3",stream_hls:"",stream_64:"https://dfm.hostingradio.ru/dfm128.mp3",prefix:"",id:""},
  {title:"DIVU KRASTU RADIO",group:"latvija",stream_128:"https://live.dkradio.lv/01",stream_320:"https://live.dkradio.lv/01",stream_hls:"",stream_64:"https://live.dkradio.lv/01",prefix:"",id:""},
  {title:"DOROZNOE RADIO",group:"latvija",stream_128:"https://dor2server.streamr.ru:8000/dor_64_no",stream_320:"https://dor2server.streamr.ru:8000/dor_64_no",stream_hls:"",stream_64:"https://dor2server.streamr.ru:8000/dor_64_no",prefix:"",id:""},
  {title:"EHR ACCOUSTIC",group:"latvija",stream_128:"https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_SUPER_HITS_CHILLOUT.mp3",stream_320:"https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_SUPER_HITS_CHILLOUT.mp3",stream_hls:"",stream_64:"https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_SUPER_HITS_CHILLOUT.mp3",prefix:"",id:""},
  {title:"EHR DANCE",group:"latvija",stream_128:"https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_DANCE.mp3",stream_320:"https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_DANCE.mp3",stream_hls:"",stream_64:"https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_DANCE.mp3",prefix:"",id:""},
  {title:"EHR FRESH",group:"latvija",stream_128:"https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_FRESH.mp3",stream_320:"https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_FRESH.mp3",stream_hls:"",stream_64:"https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_FRESH.mp3",prefix:"",id:""},
  {title:"EHR LATVIEŠU HITI",group:"latvija",stream_128:"https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_LATVIESU_HITI.mp3",stream_320:"https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_LATVIESU_HITI.mp3",stream_hls:"",stream_64:"https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_LATVIESU_HITI.mp3",prefix:"",id:""},
  {title:"EHR SUPERHITS",group:"latvija",stream_128:"https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_SUPERHITS.mp3",stream_320:"https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_SUPERHITS.mp3",stream_hls:"",stream_64:"https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_SUPERHITS.mp3",prefix:"",id:""},
  {title:"EIROPAS HĪTU RADIO",group:"latvija",stream_128:"https://playerservices.streamtheworld.com/api/livestream-redirect/EHR.mp3",stream_320:"https://playerservices.streamtheworld.com/api/livestream-redirect/EHR.mp3",stream_hls:"",stream_64:"https://playerservices.streamtheworld.com/api/livestream-redirect/EHR.mp3",prefix:"",id:""},
  {title:"ESC RADIO",group:"latvija",stream_128:"https://icepool.silvacast.com/ESCRADIO.mp3",stream_320:"https://icepool.silvacast.com/ESCRADIO.mp3",stream_hls:"",stream_64:"https://icepool.silvacast.com/ESCRADIO.mp3",prefix:"",id:""},
  {title:"EUROPA PLUS",group:"latvija",stream_128:"https://ep128.hostingradio.ru:8030/ep128",stream_320:"https://ep128.hostingradio.ru:8030/ep128",stream_hls:"",stream_64:"https://ep128.hostingradio.ru:8030/ep128",prefix:"",id:""},
  {title:"FIP RADIO",group:"latvija",stream_128:"https://icecast.radiofrance.fr/fip-midfi.mp3",stream_320:"https://icecast.radiofrance.fr/fip-midfi.mp3",stream_hls:"",stream_64:"https://icecast.radiofrance.fr/fip-midfi.mp3",prefix:"",id:""},
  {title:"GRADIO",group:"latvija",stream_128:"https://stream.gradio.lv/gradio.mp3",stream_320:"https://stream.gradio.lv/gradio.mp3",stream_hls:"",stream_64:"https://stream.gradio.lv/gradio.mp3",prefix:"",id:""},
  {title:"HIT FM",group:"latvija",stream_128:"https://hitfm.hostingradio.ru/hitfm128.mp3",stream_320:"https://hitfm.hostingradio.ru/hitfm128.mp3",stream_hls:"",stream_64:"https://hitfm.hostingradio.ru/hitfm128.mp3",prefix:"",id:""},
  {title:"JAZZ FM",group:"latvija",stream_128:"https://nashe1.hostingradio.ru/jazz-128.mp3",stream_320:"https://nashe1.hostingradio.ru/jazz-128.mp3",stream_hls:"",stream_64:"https://nashe1.hostingradio.ru/jazz-128.mp3",prefix:"",id:""},
  {title:"KISS KISS ITALIA",group:"latvija",stream_128:"https://kisskiss.fluidstream.eu/KKItalia.aac?FLID=8&type=.aac",stream_320:"https://kisskiss.fluidstream.eu/KKItalia.aac?FLID=8&type=.aac",stream_hls:"",stream_64:"https://kisskiss.fluidstream.eu/KKItalia.aac?FLID=8&type=.aac",prefix:"",id:""},
  {title:"KURZEMES RADIO",group:"latvija",stream_128:"https://31.170.16.6:8000/;stream.mp3",stream_320:"https://31.170.16.6:8000/;stream.mp3",stream_hls:"",stream_64:"https://31.170.16.6:8000/;stream.mp3",prefix:"",id:""},
  {title:"LATGALES RADIO",group:"latvija",stream_128:"https://www.radiolg.lv:8000/128_mp3",stream_320:"https://www.radiolg.lv:8000/128_mp3",stream_hls:"",stream_64:"https://www.radiolg.lv:8000/128_mp3",prefix:"",id:""},
  {title:"LATVIEŠU DEJU HITI",group:"latvija",stream_128:"https://playerservices.streamtheworld.com/api/livestream-redirect/LATVIESU_HITI_DEJU_HITI.mp3",stream_320:"https://playerservices.streamtheworld.com/api/livestream-redirect/LATVIESU_HITI_DEJU_HITI.mp3",stream_hls:"",stream_64:"https://playerservices.streamtheworld.com/api/livestream-redirect/LATVIESU_HITI_DEJU_HITI.mp3",prefix:"",id:""},
  {title:"LATVIEŠU REPA HITI",group:"latvija",stream_128:"https://playerservices.streamtheworld.com/api/livestream-redirect/LATVIESU_HITI_LV_REPS.mp3",stream_320:"https://playerservices.streamtheworld.com/api/livestream-redirect/LATVIESU_HITI_LV_REPS.mp3",stream_hls:"",stream_64:"https://playerservices.streamtheworld.com/api/livestream-redirect/LATVIESU_HITI_LV_REPS.mp3",prefix:"",id:""},
  {title:"LATVIJAS KRISTĪGAIS RADIO",group:"latvija",stream_128:"https://shoutcast.lkr.lv:7007/;stream.mp3",stream_320:"https://shoutcast.lkr.lv:7007/;stream.mp3",stream_hls:"",stream_64:"https://shoutcast.lkr.lv:7007/;stream.mp3",prefix:"",id:""},
  {title:"LATVIJAS RADIO 1",group:"latvija",stream_128:"https://lr1mp1.latvijasradio.lv:8012/;stream.mp3",stream_320:"https://lr1mp1.latvijasradio.lv:8012/;stream.mp3",stream_hls:"",stream_64:"https://lr1mp1.latvijasradio.lv:8012/;stream.mp3",prefix:"",id:""},
  {title:"LATVIJAS RADIO 2",group:"latvija",stream_128:"https://lr2mp1.latvijasradio.lv:8002/;stream.mp3",stream_320:"https://lr2mp1.latvijasradio.lv:8002/;stream.mp3",stream_hls:"",stream_64:"https://lr2mp1.latvijasradio.lv:8002/;stream.mp3",prefix:"",id:""},
  {title:"LATVIJAS RADIO 3 (KLASIKA)",group:"latvija",stream_128:"https://lr3mp0.latvijasradio.lv:8004/;stream.mp3",stream_320:"https://lr3mp0.latvijasradio.lv:8004/;stream.mp3",stream_hls:"",stream_64:"https://lr3mp0.latvijasradio.lv:8004/;stream.mp3",prefix:"",id:""},
  {title:"LATVIJAS RADIO 4 (DOMA LAUKUMS)",group:"latvija",stream_128:"https://lr4mp1.latvijasradio.lv:8020/;stream.mp3",stream_320:"https://lr4mp1.latvijasradio.lv:8020/;stream.mp3",stream_hls:"",stream_64:"https://lr4mp1.latvijasradio.lv:8020/;stream.mp3",prefix:"",id:""},
  {title:"LOUNGE FM",group:"latvija",stream_128:"https://stream.loungefm.lv:8443/lounge",stream_320:"https://stream.loungefm.lv:8443/lounge",stream_hls:"",stream_64:"https://stream.loungefm.lv:8443/lounge",prefix:"",id:""},
  {title:"LOVE RADIO",group:"latvija",stream_128:"https://radioshahab.stream.laut.fm/radioshahab",stream_320:"https://radioshahab.stream.laut.fm/radioshahab",stream_hls:"",stream_64:"https://radioshahab.stream.laut.fm/radioshahab",prefix:"",id:""},
  {title:"LUSTĪGS RADIO",group:"latvija",stream_128:"https://stream.lustigsradio.lv/live",stream_320:"https://stream.lustigsradio.lv/live",stream_hls:"",stream_64:"https://stream.lustigsradio.lv/live",prefix:"",id:""},
  {title:"MARIJA",group:"latvija",stream_128:"https://195.122.25.178:8000/;stream.mp3",stream_320:"https://195.122.25.178:8000/;stream.mp3",stream_hls:"",stream_64:"https://195.122.25.178:8000/;stream.mp3",prefix:"",id:""},
  {title:"MARUSJA FM",group:"latvija",stream_128:"https://radio-holding.ru:9000/marusya_default",stream_320:"https://radio-holding.ru:9000/marusya_default",stream_hls:"",stream_64:"https://radio-holding.ru:9000/marusya_default",prefix:"",id:""},
  {title:"MAXIMUM",group:"latvija",stream_128:"https://maximum.hostingradio.ru/maximum128.mp3",stream_320:"https://maximum.hostingradio.ru/maximum128.mp3",stream_hls:"",stream_64:"https://maximum.hostingradio.ru/maximum128.mp3",prefix:"",id:""},
  {title:"MIX FM",group:"latvija",stream_128:"https://195.130.205.203:8000/07",stream_320:"https://195.130.205.203:8000/07",stream_hls:"",stream_64:"https://195.130.205.203:8000/07",prefix:"",id:""},
  {title:"NASHE",group:"latvija",stream_128:"https://nashe.streamr.ru/nashe-128.mp3",stream_320:"https://nashe.streamr.ru/nashe-128.mp3",stream_hls:"",stream_64:"https://nashe.streamr.ru/nashe-128.mp3",prefix:"",id:""},
  {title:"NEMIERS",group:"latvija",stream_128:"https://stream.radionemiers.com/nmrs/playlist.m3u8",stream_320:"https://stream.radionemiers.com/nmrs/playlist.m3u8",stream_hls:"https://stream.radionemiers.com/nmrs/playlist.m3u8",stream_64:"https://stream.radionemiers.com/nmrs/playlist.m3u8",prefix:"",id:""},
  {title:"NORDIC BEAT",group:"latvija",stream_128:"https://play.radioking.io/nordic-chillout-radio/736489",stream_320:"https://play.radioking.io/nordic-chillout-radio/736489",stream_hls:"",stream_64:"https://play.radioking.io/nordic-chillout-radio/736489",prefix:"",id:""},
  {title:"NORMA",group:"latvija",codec:"MP3",bitrate:256,stream_128:"https://normaradio.lv/norma",stream_320:"https://normaradio.lv/norma",stream_hls:"",stream_64:"https://normaradio.lv/norma",prefix:"",id:""},
  {title:"NOVOE RADIO",group:"latvija",stream_128:"https://icecast-newradio.cdnvideo.ru/newradio3",stream_320:"https://icecast-newradio.cdnvideo.ru/newradio3",stream_hls:"",stream_64:"https://icecast-newradio.cdnvideo.ru/newradio3",prefix:"",id:""},
  {title:"NRJ",group:"latvija",stream_128:"https://pub0302.101.ru:8443/stream/air/aac/64/99",stream_320:"https://pub0302.101.ru:8443/stream/air/aac/64/99",stream_hls:"",stream_64:"https://pub0302.101.ru:8443/stream/air/aac/64/99",prefix:"",id:""},
  {title:"ORFEI",group:"latvija",stream_128:"https://orfeyfm.hostingradio.ru:8034/orfeyfm128.mp3",stream_320:"https://orfeyfm.hostingradio.ru:8034/orfeyfm128.mp3",stream_hls:"",stream_64:"https://orfeyfm.hostingradio.ru:8034/orfeyfm128.mp3",prefix:"",id:""},
  {title:"PASAULES MŪZIKAS RADIO",group:"latvija",stream_128:"https://pmr.lt/streams/pmr-web?1622900449507",stream_320:"https://pmr.lt/streams/pmr-web?1622900449507",stream_hls:"",stream_64:"https://pmr.lt/streams/pmr-web?1622900449507",prefix:"",id:""},
  {title:"PIK",group:"latvija",stream_128:"https://91.90.255.85:8000/01",stream_320:"https://91.90.255.85:8000/01",stream_hls:"",stream_64:"https://91.90.255.85:8000/01",prefix:"",id:""},
  {title:"POWER FM",group:"latvija",stream_128:"https://radio.powerfm.lv:8000/;stream.mp3",stream_320:"https://radio.powerfm.lv:8000/;stream.mp3",stream_hls:"",stream_64:"https://radio.powerfm.lv:8000/;stream.mp3",prefix:"",id:""},
  {title:"POWER HIT RADIO",group:"latvija",stream_128:"https://stream.rcs.revma.com/f31w7e0fveuvv",stream_320:"https://stream.rcs.revma.com/f31w7e0fveuvv",stream_hls:"",stream_64:"https://stream.rcs.revma.com/f31w7e0fveuvv",prefix:"",id:""},
  {title:"RADIO 1 JĒKABPILS",group:"latvija",stream_128:"https://www.radio1.lv:8000/stream.aac",stream_320:"https://www.radio1.lv:8000/stream.aac",stream_hls:"",stream_64:"https://www.radio1.lv:8000/stream.aac",prefix:"",id:""},
  {title:"RADIO 9",group:"latvija",codec:"AAC",bitrate:128,stream_128:"https://streams.radioskonto.lv:8443/radio9",stream_320:"https://streams.radioskonto.lv:8443/radio9",stream_hls:"",stream_64:"https://streams.radioskonto.lv:8443/radio9",prefix:"",id:""},
  {title:"RELAX FM",group:"latvija",stream_128:"https://live.relaxfm.lv/02",stream_320:"https://live.relaxfm.lv/02",stream_hls:"",stream_64:"https://live.relaxfm.lv/02",prefix:"",id:""},
  {title:"RETRO DISCO",group:"latvija",stream_128:"https://playerservices.streamtheworld.com/api/livestream-redirect/RETRO_FM_LATVIJA_DISCO.mp3",stream_320:"https://playerservices.streamtheworld.com/api/livestream-redirect/RETRO_FM_LATVIJA_DISCO.mp3",stream_hls:"",stream_64:"https://playerservices.streamtheworld.com/api/livestream-redirect/RETRO_FM_LATVIJA_DISCO.mp3",prefix:"",id:""},
  {title:"RETRO FM",group:"latvija",stream_128:"https://playerservices.streamtheworld.com/api/livestream-redirect/RETRO_FM.mp3",stream_320:"https://playerservices.streamtheworld.com/api/livestream-redirect/RETRO_FM.mp3",stream_hls:"",stream_64:"https://playerservices.streamtheworld.com/api/livestream-redirect/RETRO_FM.mp3",prefix:"",id:""},
  {title:"RĒZEKNE",group:"latvija",stream_128:"https://live.radio-rezekne.lv:8000/live.mp3",stream_320:"https://live.radio-rezekne.lv:8000/live.mp3",stream_hls:"",stream_64:"https://live.radio-rezekne.lv:8000/live.mp3",prefix:"",id:""},
  {title:"RMF FM",group:"latvija",stream_128:"https://rs202-krk.rmfstream.pl/RMFFM48",stream_320:"https://rs202-krk.rmfstream.pl/RMFFM48",stream_hls:"",stream_64:"https://rs202-krk.rmfstream.pl/RMFFM48",prefix:"",id:""},
  {title:"ROMANTIKA",group:"latvija",stream_128:"https://ic6.101.ru:8000/stream/air/aac/64/101",stream_320:"https://ic6.101.ru:8000/stream/air/aac/64/101",stream_hls:"",stream_64:"https://ic6.101.ru:8000/stream/air/aac/64/101",prefix:"",id:""},
  {title:"RUSSKIE PESNI",group:"latvija",stream_128:"https://listen.rusongs.ru/ru-aac-64",stream_320:"https://listen.rusongs.ru/ru-aac-64",stream_hls:"",stream_64:"https://listen.rusongs.ru/ru-aac-64",prefix:"",id:""},
  {title:"SEREBRJANIIJ DOZD",group:"latvija",stream_128:"https://silverrain.hostingradio.ru/silver128.mp3",stream_320:"https://silverrain.hostingradio.ru/silver128.mp3",stream_hls:"",stream_64:"https://silverrain.hostingradio.ru/silver128.mp3",prefix:"",id:""},
  {title:"SCHLAGER TIME",group:"latvija",stream_128:"https://schlagers.org:8760/;",stream_320:"https://schlagers.org:8760/;",stream_hls:"",stream_64:"https://schlagers.org:8760/;",prefix:"",id:""},
  {title:"SHOKOLAD",group:"latvija",stream_128:"https://choco.hostingradio.ru:10010/fm",stream_320:"https://choco.hostingradio.ru:10010/fm",stream_hls:"",stream_64:"https://choco.hostingradio.ru:10010/fm",prefix:"",id:""},
  {title:"SHANSON",group:"latvija",stream_128:"https://chanson.hostingradio.ru:8041/chanson64.mp3",stream_320:"https://chanson.hostingradio.ru:8041/chanson64.mp3",stream_hls:"",stream_64:"https://chanson.hostingradio.ru:8041/chanson64.mp3",prefix:"",id:""},
  {title:"SMOOTH",group:"latvija",stream_128:"https://media-ssl.musicradio.com/SmoothLondonMP3",stream_320:"https://media-ssl.musicradio.com/SmoothLondonMP3",stream_hls:"",stream_64:"https://media-ssl.musicradio.com/SmoothLondonMP3",prefix:"",id:""},
  {title:"SKONTO",group:"latvija",stream_128:"https://stream.radioskonto.lv:8443/stereo",stream_320:"https://stream.radioskonto.lv:8443/stereo",stream_hls:"",stream_64:"https://stream.radioskonto.lv:8443/stereo",prefix:"",id:""},
  {title:"SKONTO PLUS",group:"latvija",stream_128:"https://stream.radioskontoplus.lv:8443/st128",stream_320:"https://stream.radioskontoplus.lv:8443/st128",stream_hls:"",stream_64:"https://stream.radioskontoplus.lv:8443/st128",prefix:"",id:""},
  {title:"SOULSIDE RADIO",group:"latvija",stream_128:"https://radio2.vip-radios.fm:18068/stream-128kmp3-CafeSoulside",stream_320:"https://radio2.vip-radios.fm:18068/stream-128kmp3-CafeSoulside",stream_hls:"",stream_64:"https://radio2.vip-radios.fm:18068/stream-128kmp3-CafeSoulside",prefix:"",id:""},
  {title:"STAR FM",group:"latvija",stream_128:"https://starfm.live.advailo.com/audio/mp3/icecast.audio",stream_320:"https://starfm.live.advailo.com/audio/mp3/icecast.audio",stream_hls:"",stream_64:"https://starfm.live.advailo.com/audio/mp3/icecast.audio",prefix:"",id:""},
  {title:"SUNSHINE FM",group:"latvija",stream_128:"https://23203.live.streamtheworld.com/4SFM_SC",stream_320:"https://23203.live.streamtheworld.com/4SFM_SC",stream_hls:"",stream_64:"https://23203.live.streamtheworld.com/4SFM_SC",prefix:"",id:""},
  {title:"SUPER FM",group:"latvija",stream_128:"https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_SUPERHITS.mp3",stream_320:"https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_SUPERHITS.mp3",stream_hls:"",stream_64:"https://playerservices.streamtheworld.com/api/livestream-redirect/EHR_SUPERHITS.mp3",prefix:"",id:""},
  {title:"SVOBODA",group:"latvija",stream_128:"https://stream.radiojar.com/hcrb063nn3quv",stream_320:"https://stream.radiojar.com/hcrb063nn3quv",stream_hls:"",stream_64:"https://stream.radiojar.com/hcrb063nn3quv",prefix:"",id:""},
  {title:"SWH",group:"latvija",stream_128:"https://live.radioswh.lv:8443/swhmp3",stream_320:"https://live.radioswh.lv:8443/swhmp3",stream_hls:"",stream_64:"https://live.radioswh.lv:8443/swhmp3",prefix:"",id:""},
  {title:"SWH GOLD",group:"latvija",stream_128:"https://live.radioswh.lv:8443/goldmp3",stream_320:"https://live.radioswh.lv:8443/goldmp3",stream_hls:"",stream_64:"https://live.radioswh.lv:8443/goldmp3",prefix:"",id:""},
  {title:"SWH LV",group:"latvija",stream_128:"https://live.radioswh.lv:8443/swh_lv",stream_320:"https://live.radioswh.lv:8443/swh_lv",stream_hls:"",stream_64:"https://live.radioswh.lv:8443/swh_lv",prefix:"",id:""},
  {title:"SWH PLUS",group:"latvija",stream_128:"https://live.radioswh.lv:8443/plusmp3",stream_320:"https://live.radioswh.lv:8443/plusmp3",stream_hls:"",stream_64:"https://live.radioswh.lv:8443/plusmp3",prefix:"",id:""},
  {title:"SWH ROCK",group:"latvija",stream_128:"https://live.radioswh.lv:8443/rockmp3",stream_320:"https://live.radioswh.lv:8443/rockmp3",stream_hls:"",stream_64:"https://live.radioswh.lv:8443/rockmp3",prefix:"",id:""},
  {title:"SWH SPIN",group:"latvija",stream_128:"https://live.radioswh.lv:8443/spinmp3",stream_320:"https://live.radioswh.lv:8443/spinmp3",stream_hls:"",stream_64:"https://live.radioswh.lv:8443/spinmp3",prefix:"",id:""},
  {title:"TOP RADIO",group:"latvija",stream_128:"https://topradio.live.advailo.com/topradio/mp3/icecast.audio",stream_320:"https://topradio.live.advailo.com/topradio/mp3/icecast.audio",stream_hls:"",stream_64:"https://topradio.live.advailo.com/topradio/mp3/icecast.audio",prefix:"",id:""},
  {title:"TRANCE RADIO",group:"latvija",stream_128:"https://strmreg.1.fm/atr_mobile_mp3",stream_320:"https://strmreg.1.fm/atr_mobile_mp3",stream_hls:"",stream_64:"https://strmreg.1.fm/atr_mobile_mp3",prefix:"",id:""},
  {title:"VANJA",group:"latvija",stream_128:"https://listen.radio.tomsk.ru/vanya",stream_320:"https://listen.radio.tomsk.ru/vanya",stream_hls:"",stream_64:"https://listen.radio.tomsk.ru/vanya",prefix:"",id:""},
  {title:"VATIKĀNS",group:"latvija",stream_128:"https://media.vaticannews.va/media/audio/program/449/lettone_011122.mp3",stream_320:"https://media.vaticannews.va/media/audio/program/449/lettone_011122.mp3",stream_hls:"",stream_64:"https://media.vaticannews.va/media/audio/program/449/lettone_011122.mp3",prefix:"",id:""},
  {title:"VIKERRAADIO",group:"latvija",stream_128:"https://icecast.err.ee/vikerraadio.mp3",stream_320:"https://icecast.err.ee/vikerraadio.mp3",stream_hls:"",stream_64:"https://icecast.err.ee/vikerraadio.mp3",prefix:"",id:""},
  {title:"ZET",group:"latvija",stream_128:"https://25593.live.streamtheworld.com/RADIO_ZET.mp3",stream_320:"https://25593.live.streamtheworld.com/RADIO_ZET.mp3",stream_hls:"",stream_64:"https://25593.live.streamtheworld.com/RADIO_ZET.mp3",prefix:"",id:""},
  {title:"X RADIO",group:"latvija",stream_128:"https://185.8.60.5:8000/;stream.mp3",stream_320:"https://185.8.60.5:8000/;stream.mp3",stream_hls:"",stream_64:"https://185.8.60.5:8000/;stream.mp3",prefix:"",id:""},
  {title:"XOFM",group:"latvija",stream_128:"https://live.xo.fm/xofm128",stream_320:"https://live.xo.fm/xofm128",stream_hls:"",stream_64:"https://live.xo.fm/xofm128",prefix:"",id:""},
];

// July 2026 stream audit: old Icecast ports and forced-HTTPS variants were
// still shown as playable even though an HTTPS PWA cannot use them. Keep only
// verified web-safe stations and replace the few services that have moved.
const LV_STREAM_OVERRIDES = new Map([
    ['LATVIJAS RADIO 1', 'https://muste.latvijasradio.lv/shoutcast/mp4:lr1a.stream/playlist.m3u8'],
    ['LATVIJAS RADIO 2', 'https://muste.latvijasradio.lv/shoutcast/mp4:lr2a.stream/playlist.m3u8'],
    ['VIKERRAADIO', 'https://sb.err.ee/live/vikerraadio.m3u8'],
    ['CHILLTRAX', 'https://streamssl.chilltrax.com/;'],
    ['PASAULES MUZIKAS RADIO', 'https://stream.pmr.lt/pmr.mp3'],
    ['NRJ', 'https://hls-01-gpm.hostingradio.ru/energyfm495/playlist.m3u8'],
    ['LATVIJAS RADIO 3 (KLASIKA)', 'https://muste.latvijasradio.lv/shoutcast/mp4:lr3a.stream/playlist.m3u8'],
    ['LATVIJAS KRISTIGAIS RADIO', 'https://radio.lkr.lv/;?type=http&nocache=40'],
    ['MIX FM', 'https://live.relaxfm.lv/07'],
    ['VATIKANS', 'https://radio.vaticannews.va/stream-lv']
]);

const LV_DISABLED_STATIONS = new Set([
    'ALISE PLUS',
    'DETSKOE',
    'KURZEMES RADIO',
    'LATGALES RADIO',
    'LATVIJAS RADIO 4 (DOMA LAUKUMS)',
    'LUSTIGS RADIO',
    'MARIJA',
    'MARUSJA FM',
    'PIK',
    'REZEKNE',
    'ROMANTIKA',
    'RUSSKIE PESNI',
    'SCHLAGER TIME',
    'SUNSHINE FM',
    'TRANCE RADIO',
    'X RADIO'
]);

const LV_STATION_ADDITIONS = [
    { title:'NABA', group:'latvija', tooltip:'Latvijas radio', stream_128:'https://muste.latvijasradio.lv/shoutcast/mp4:naba.stream/playlist.m3u8', stream_320:'https://muste.latvijasradio.lv/shoutcast/mp4:naba.stream/playlist.m3u8', stream_hls:'https://muste.latvijasradio.lv/shoutcast/mp4:naba.stream/playlist.m3u8', stream_64:'', prefix:'', id:'lv-naba' },
    { title:'NJOY RADIO', group:'latvija', tooltip:'Latvijas radio', stream_128:'https://live.njoyradio.lv/02', stream_320:'https://live.njoyradio.lv/02', stream_hls:'', stream_64:'https://live.njoyradio.lv/02', prefix:'', id:'lv-njoy' },
    { title:'RADIO ROKS', group:'latvija', tooltip:'Latvijas radio', stream_128:'https://live.relaxfm.lv/06', stream_320:'https://live.relaxfm.lv/06', stream_hls:'', stream_64:'https://live.relaxfm.lv/06', prefix:'', id:'lv-roks' },
    { title:'RADIO TEV', group:'latvija', tooltip:'Latvijas radio', stream_128:'https://stream.radiotev.lv:8443/radiov', stream_320:'https://stream.radiotev.lv:8443/radiov', stream_hls:'', stream_64:'https://stream.radiotev.lv:8443/radiov', prefix:'', id:'lv-tev' }
];

// The player and the listening history need the group in the name ("SuperHits Rock",
// not a bare "Rock" that Radio Record also has); the tile shows the group above it.
const EHR_GROUP_NAMES = { 'EHR': 'EHR', 'SuperHits': 'SuperHits', 'Latviešu hiti': 'Latviešu hiti', 'EHR+': 'EHR+', 'Retro FM Latvija': 'Retro FM' };
const ehrFullName = row => row.category === 'FM radio' ? row.title : (EHR_GROUP_NAMES[row.category] || row.category) + ' ' + row.title;

function buildLatvianStations() {
    const stations = (Array.isArray(LATVIAN_STATIONS) ? LATVIAN_STATIONS : [])
        .filter(station => !LV_DISABLED_STATIONS.has(normalizeStationText(station.title)))
        .map(station => {
            const key = normalizeStationText(station.title);
            const next = { ...station, tooltip: station.tooltip || 'Latvijas radio' };
            const replacement = LV_STREAM_OVERRIDES.get(key);
            if (replacement) {
                next.stream_128 = replacement;
                next.stream_320 = replacement;
                next.stream_64 = replacement;
                next.stream_hls = replacement.includes('.m3u8') ? replacement : '';
            }
            // Verified on the current LKR mount (audio/aacp, HE-AAC, 128 kbps).
            // Its URL has no file extension. Do not apply this to the legacy MP3 mount.
            if (replacement && key === 'LATVIJAS KRISTIGAIS RADIO') {
                next.codec = 'AAC';
                next.bitrate = 128;
            }
            if (key === 'BALTKOM RADIO') next.title = 'RADIO MELODIJA';
            return next;
        });
    const known = new Set(stations.map(station => normalizeStationText(station.title)));
    [...LV_STATION_ADDITIONS, ...extraLatvianStations].forEach(station => {
        if (!known.has(normalizeStationText(station.title))) stations.push(station);
    });
    if (!ehrStationRows.length) return stations;
    // EHR's own streams leave "Latvija" for the "EHR" tab; a favorite saved under
    // the old Latvian name stays a favorite (its key moves to the EHR station).
    const ehrMounts = new Set(ehrStationRows.map(row => row.mount)), legacyKeys = new Map();
    const mountOf = station => (String(station.stream_128 || station.url || '').match(/livestream-redirect\/([A-Z0-9_]+?)(?:AAC)?\.(?:mp3|aac)\b/) || [])[1];
    return stations.filter(station => {
        const mount = mountOf(station);
        if (!mount || !ehrMounts.has(mount)) return true;
        if (!legacyKeys.has(mount)) legacyKeys.set(mount, radioStationKey(station));
        return false;
    }).concat(ehrStationRows.map(row => ({
        title: ehrFullName(row), group: 'latvija', ehr: row, tooltip: row.category, cover: row.logo,
        catalogKey: legacyKeys.get(row.mount) || 'ehr:' + row.mount.toLowerCase(),
        stream_128: row.url, stream_320: row.url, stream_64: row.url, stream_hls: '', prefix: '', id: ''
    })));
}

async function initStations() {
    // Load local JSON asynchronously first (non-blocking startup for page)
    await Promise.all([loadLocalStationsJSON(), (async () => {
        try {
            const response = await fetch('data/latvia-extra.json?v=20261223lv3');
            if (!response.ok) return;
            const rows = await response.json();
            extraLatvianStations = rows.filter(s => s.title && /^https:\/\//.test(s.url)).map(s => ({
                title: s.title, cover: s.cover || '', tooltip: s.tooltip || 'Latvijas radio', group: 'latvija',
                stream_128: s.url, stream_320: s.url, stream_64: s.url,
                stream_hls: s.url.includes('.m3u8') ? s.url : '', prefix: '', id: ''
            }));
        } catch (_) { /* The embedded stations remain usable offline. */ }
    })(), (async () => {
        try {
            const response = await fetch('data/ehr-stations.json?v=20261223ehr2');
            if (response.ok) ehrStationRows = (await response.json()).filter(r => r && r.mount && /^https:\/\//.test(r.url));
        } catch (_) { /* Without it the EHR streams stay in the Latvian list. */ }
    })(), (async () => {
        try {
            const response = await fetch('data/wheel-stations.json?v=20261127fm1');
            if (!response.ok) return;
            gtaGames = await response.json();
            gtaStations = gtaGames.flatMap(game => game.stations.map(([id, title, dur]) => {
                const url = GTA_BASE + game.id + '/' + id;
                return { title, group: 'gta', gta: { game: game.id, dur }, tooltip: game.short, cover: url + '.webp', catalogKey: 'gta:' + game.id + '/' + id,
                    stream_128: url + '.m4a', stream_320: url + '.m4a', stream_64: '', stream_hls: '', prefix: '', id: '' };
            }));
        } catch (_) { /* Without it the GTA tab stays empty. */ }
    })()]);
    // 1) Instant fallback list (so play/menu works even if network is slow after radio opens)
    recordStations = (STATIONS_LOCAL || []).map(s => ({
        title: s.title,
        group: s.group || 'radiorecord',
        tooltip: s.tooltip || 'Radio Record',
        cover: s.cover || '',
        prefix: (() => {
            const stream = String(s.hls || s.url || '');
            const m = stream.match(/hostingradio\.ru\/([^\/\?]+)\//i);
            return (m && m[1]) ? m[1] : '';
        })(),
        stream_hls: s.hls || '',
        stream_128: s.url || s.hls || '',
        stream_64: s.url || '',
        stream_320: s.url || s.hls || '',
        id: ''
    }));

    // Keep Latvian stations as a separate source (embedded, works offline/file://)
    latvianStations = buildLatvianStations();
    // The local Record fallback contains legacy Latvian streams too, sometimes HTTP.
    // Prefer the current entry for the same saved station, even before the feed arrives.
    const localIds = new Set(latvianStations.map(radioStationKey));
    // A disabled station must not reappear from the legacy Record snapshot.
    recordStations = recordStations.filter(station => station.group !== 'latvija' ||
        (!LV_DISABLED_STATIONS.has(normalizeStationText(station.title)) && !localIds.has(radioStationKey(station))));
    refreshCombinedStations();
    renderStationOverlay();

    // 2) Upgrade the Record directory. Stream field names are not bitrates.
    loadStationsFromWorker().catch(() => {});
}

const LACITIS_RADIO_LOGO_BASE = 'data/radio-logos/';
const LACITIS_RADIO_FALLBACK = 'data/radio-default.svg';
const LV_STATION_LOGO_RULES = [
    ['POWER HIT RADIO', 'powerfm.webp'], ['RADIO 1 JEKABPILS', 'radio1.webp'], ['SUPER FM', 'ehrsuperhits.png'],
    ['NABA', 'naba.webp'],
    ['SWH GOLD', 'swhgold.webp'], ['SWH PLUS', 'swhplus.webp'], ['SWH ROCK', 'swhrock.webp'],
    ['SWH SPIN', 'swhspin.webp'], ['SWH LV', 'swhlv.webp'], ['SKONTO PLUS', 'skontoplus.webp'],
    ['EHR ACCOUSTIC', 'ehraccoustic.png'], ['EHR DANCE', 'ehrdance.png'],
    ['EHR FRESH', 'ehrfresh.png'], ['EHR LATVIESU', 'ehrlatviesu.webp'],
    ['EHR SUPERHITS', 'ehrsuperhits.png'], ['LATVIESU DEJU HITI', 'dejuhiti.png'],
    ['LATVIESU REPA HITI', 'repahiti.png'], ['LATVIJAS RADIO 1', 'lr1.webp'],
    ['LATVIJAS RADIO 2', 'lr2.webp'], ['LATVIJAS RADIO 3', 'lr3.webp'],
    ['ALISE PLUS', 'aliseplus.webp'], ['AVTORADIO', 'avtoradio.webp'],
    ['COMEDY RADIO', 'comedy.png'], ['DIVU KRASTU', 'divukrastu.webp'],
    ['EIROPAS HITU RADIO', 'ehr.webp'], ['ENERGY', 'energyfm.webp'],
    ['FLASH SOUND', 'flash-sound.webp'], ['GRADIO', 'gradio.webp'],
    ['JAZZ FM', 'jazzfm.webp'], ['KURZEMES', 'kurzemes.webp'],
    ['LATGALES', 'latgales.png'], ['KRISTIGAIS', 'lkr.webp'],
    ['LOUNGE FM', 'loungefm.webp'], ['LOVE RADIO', 'love.webp'],
    ['LUSTIGS', 'lustigs.webp'], ['MARIJA', 'marija.webp'],
    ['MELODIJA', 'melodija.webp'], ['MIX FM', 'mixfm.webp'],
    ['NEMIERS', 'nemiers.webp'], ['NJOY', 'njoy.webp'],
    ['RADIO ROKS', 'radioroks.webp'],
    ['NORDIC BEAT', 'nordic-chillout.webp'], ['NORMA', 'norma.webp'],
    ['PIK', 'pikfm.png'], ['PASAULES MUZIKAS', 'pmr.webp'],
    ['POWER FM', 'powerfm.webp'], ['RADIO 9', 'radio9.webp'],
    ['RELAX FM', 'relaxfm.webp'], ['RETRO DISCO', 'retrodisco.png'],
    ['RETRO FM', 'retrofm.webp'], ['REZEKNE', 'rezekne.png'],
    ['SHANSON', 'shanson.webp'],
    ['SCHLAGER', 'schlagertime.png'], ['SKONTO', 'skonto.webp'],
    ['STAR FM', 'starfm.webp'], ['RADIO TEV', 'tev.webp'],
    ['EF-EI', 'efei.webp'], ['TOP RADIO', 'topradio.webp'], ['VATIKAN', 'vatikans.webp'],
    ['XOFM', 'xofm.webp'], ['X RADIO', 'xradio.webp'], ['SWH', 'swh.webp'],
    ['EHR', 'ehr.webp']
];
const LV_STATION_EXTRA_LOGOS = {
    "SKONTO HITI": "skonto-hiti.webp",
    "SKONTO 70-80-90": "skonto-708090.webp",
    "SKONTO LV": "skonto-lv.webp",
    "SKONTO CHILL": "skonto-chill.webp",
    "SKONTONS": "skontons.webp",
    "RADIO TEV LV": "tev-lv.webp",
    "RADIO TEV DANCE": "tev-dance.webp",
    "LOUNGE PRIVATE": "loungefm.webp",
    "CHILLAX FM": "chillax.webp",
    "LATVIJAS RADIO 5": "lr5.webp",
    "PIECI HITI": "lr5.webp",
    "PIECI LATVIESI": "lr5.webp",
    "PIECI LATGALIESI": "lr5.webp",
    "HIP HOP STRAVA": "lr5.webp",
    "PIECI UKRAINU MUZIKA": "lr5.webp",
    "LATVIESU HITI SIGULDA": "ehrlatviesu.webp",
    "RADIO 7": "radio7.webp",
    "RADIO VIENS": "viens.webp",
    "RADIO LIEPAJA": "liepaja.webp",
    "TIRKULTURA": "tirkultura.webp",
    "NEWDANCERADIO": "newdance.webp",
    "DANCE STATION RADIO": "dance-station.webp",
    "FRED FILM RADIO": "fred.webp",
    "NORDIC CHILLOUT": "nordic-chillout.webp",
    "NORDIC BEAT": "nordic-chillout.webp",
    "BIG RADIO – 70S FM": "bigr.webp",
    "CAPITAL FM": "capital.webp",
    "SMOOTH": "smooth.webp",
    "DFM": "dfm.webp",
    "DOROZNOE RADIO": "doroznoe.webp",
    "FIP RADIO": "featured-builtin-fip.png",
    "NRJ": "nrj.webp",
    "EUROPA PLUS": "europa-plus.webp",
    "GRADIO.LV ONE": "gradio.webp",
    "RELAX FM BUDDHA BAR": "relax-buddha.webp",
    "RELAX FM CHRISTMAS": "relax-christmas.webp",
    "RELAX FM CLASSIC": "relax-classic.webp",
    "RELAX FM COUNTRY": "relax-country.webp",
    "RELAX FM COVERS": "relax-covers.webp",
    "RELAX FM DELUXE": "relax-deluxe.webp",
    "RELAX FM JAZZ CAFE": "relax-jazz.webp",
    "RELAX FM KINO": "relax-kino.webp",
    "RELAX FM SLEEP": "relax-sleep.webp",
    "RELAX FM SOUL": "relax-soul.webp",
    "RELAX FM SOUNDTRACKS": "relax-soundtracks.webp",
    "RELAX FM VACATION": "relax-vacation.webp",
    "RELAX FM VINTAGE CAFE": "relax-vintage.webp",
    "AVTORADIO ДИСКОТЕКА 80-Х": "avto-disco80.webp",
    "AVTORADIO ДЛЯ ТЕХ, КТО В ПУТИ": "avto-road.webp",
    "AVTORADIO КИНОМУЗЫКА": "avto-kino.webp",
    "AVTORADIO НА БИС": "avto-encore.webp",
    "AVTORADIO НОСТАЛЬГИЯ": "avto-nostalgia.webp",
    "AVTORADIO РОМАНТИКА": "avto-romantika.webp",
    "MIX FM BIG HITS": "mix-1.webp",
    "MIX FM HOUSE HITS": "mix-2.webp",
    "MIX FM RUSSIAN MIX": "mix-3.webp",
    "MIX FM 1990": "mix-4.webp",
    "MIX FM 2000": "mix-5.webp",
    "MIX FM 2010": "mix-6.webp",
    "MIX FM PROGRESSIVE": "mix-7.webp",
    "MIX FM DRUM'N'BASS": "mix-8.webp",
    "MIX FM DISCO HOUSE": "mix-9.webp",
    "MIX FM PARTY": "mix-10.webp",
    "ABSOLUTE CHILLOUT": "extra-0.ico",
    "CHILLTRAX": "extra-3.png",
    "ESC RADIO": "extra-6.png",
    "HIT FM": "extra-9.png",
    "KISS KISS ITALIA": "extra-10.png",
    "MAXIMUM": "extra-11.ico",
    "NASHE": "extra-12.png",
    "NOVOE RADIO": "extra-13.ico",
    "ORFEI": "extra-14.png",
    "RMF FM": "extra-15.png",
    "SEREBRJANIIJ DOZD": "extra-16.ico",
    "SHOKOLAD": "extra-17.ico",
    "SVOBODA": "extra-18.png",
    "VIKERRAADIO": "extra-19.png",
    "ZET": "extra-20.png",
    "ABC LOUNGE": "extra-21.png"
};

let stationPickerSource = 'popular';   // the picker opens on RG's most played (the user)
let stationPickerQuery = '';
let stationReturnScroll = 0, returnGtaGame = false;
let stationPickerSearchTimer = 0;
let stationPickerCatalogue = null;
let stationPickerEntries = [];

let featuredKeys = new Set();
/* Station health, checked from this browser (its network, its CORS rules). The
   player loads streams with crossOrigin (EQ and spectrum need the samples), so a
   station whose server sends no CORS header cannot play here at all — the
   directory's own "working" flag does not know that. Results are remembered
   (working: 3 days, failing: 1 day); playback outcomes update them too. */
const radioHealth = (() => {
    const KEY = 'minka:radio-health:v2', OK_TTL = 3 * 864e5, FAIL_TTL = 864e5;   // v2: pārbauda ar audio elementu
    let store = {};
    try { store = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) {}
    let saveTimer = 0;
    const save = () => {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => {
            try {
                const keys = Object.keys(store);
                if (keys.length > 400) keys.sort((a, b) => store[a][1] - store[b][1]).slice(0, keys.length - 400).forEach(k => delete store[k]);
                localStorage.setItem(KEY, JSON.stringify(store));
            } catch (_) {}
        }, 500);
    };
    const status = url => {
        const e = url && store[url];
        if (!e || Date.now() - e[1] > (e[0] ? OK_TTL : FAIL_TTL)) return '';
        return e[0] ? 'ok' : 'fail';
    };
    const mark = (url, ok) => {
        if (!url || (store[url]?.[0] === Number(ok) && Date.now() - store[url][1] < 60000)) return;
        store[url] = [ok ? 1 : 0, Date.now()];
        save();
    };
    // Pārbauda tieši tā, kā atskaņotājs: audio elements ar crossOrigin="anonymous"
    // (bez skaņas). fetch() derēja arī stacijām, kuras Chrome audio tik un tā
    // noraida ("Format error", piem. SomaFM). HLS paliek pie fetch (hls.js ceļš).
    function probe(url) {
        if (/\.m3u8(\?|$)/i.test(url) || typeof Audio !== 'function') return probeFetch(url);
        return new Promise(resolve => {
            const a = new Audio();
            a.crossOrigin = 'anonymous'; a.muted = true; a.preload = 'auto';
            let done = false;
            const finish = ok => {
                if (done) return; done = true; clearTimeout(timer);
                try { a.removeAttribute('src'); a.load(); } catch (_) {}
                resolve(ok);
            };
            const timer = setTimeout(() => finish(a.readyState >= 3), 8000);
            a.addEventListener('canplay', () => finish(true), { once: true });
            a.addEventListener('error', () => finish(false), { once: true });
            a.src = url;
            a.load();
        });
    }
    // One tiny request per station: headers plus the first chunk, then cancelled.
    async function probeFetch(url) {
        const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 7000);
        try {
            const response = await fetch(url, { mode: 'cors', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer', signal: controller.signal });
            if (!response.ok || !response.body) return false;
            const reader = response.body.getReader(), first = await reader.read();
            return !!(first.value && first.value.length);
        } catch (_) { return false; }
        finally { clearTimeout(timer); controller.abort(); }
    }
    const queue = [], pending = new Map();
    let running = 0;
    function pump() {
        while (running < 2 && queue.length) {
            const [url, resolve] = queue.shift();
            running++;
            probe(url).then(ok => {
                if (ok || navigator.onLine !== false) mark(url, ok);
                pending.delete(url); running--; resolve(ok); pump();
            });
        }
    }
    function check(url) {
        const known = status(url);
        if (known) return Promise.resolve(known === 'ok');
        if (pending.has(url)) return pending.get(url);
        const task = new Promise(resolve => queue.push([url, resolve]));
        pending.set(url, task); pump();
        return task;
    }
    return { status, mark, check };
})();
const STATION_CARD_COLORS = ['#1e3264','#148a08','#b4212f','#8d67ab','#7d4b32','#c4126a','#3d6f86','#b4570a','#2d6fd6','#1f7a5e','#5a3a64','#9b2385'];
function stationCardColor(station) {
    const t = String(station?.title || station?.name || '');
    let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0;
    return STATION_CARD_COLORS[h % STATION_CARD_COLORS.length];
}
function stationStreamUrl(s) { return s ? (s.stream_320 || s.stream_128 || s.stream_hls || s.stream_64 || '') : ''; }

let discoveryGenres = [], discoveryStations = [], discoveryLoaded = false, discoveryLoading = false, discoveryRevision = 0;
const DISCOVERY_SHOWN = 14;
let discoveryChecking = false;
let worldPageKeys = new Set(), worldCountry = '', worldGenre = '', worldQuality = 0, worldOffset = 0; // kvalitātes filtrs vairs netiek rādīts
let worldLoading = false, worldError = '', worldHasNext = false, worldRevision = 0, worldRequest = 0;
let worldCatalogLoad = null, worldCountries = null, worldStats = (() => { try { const v = JSON.parse(localStorage.getItem('rg_world_stats_v1') || 'null'); return v && Number.isFinite(v.stations) ? v : null; } catch (_) { return null; } })();
// The tab opens on the tops, shelves as in RG Music (a title, a few stations, "Skatīt visas"): made on RG's server
// in the background, nothing is fetched per station or tried here. The catalogue is one list, most played first,
// that region, country and genre narrow together, as radio directories do it (the user: a page cut into region
// groups, where a region showed only that page's few, was "ļoti dīvaini").
let worldTopsOn = true, worldRegion = '', worldExpand = '';
const worldCursors = [0];   // a region's page n starts reading the directory here (the server says where)
const TOP_NAMES = { foryou: 'Mums varētu patikt', hot: 'Šobrīd populārākās', rising: 'Strauji augošās', loved: 'Visu laiku iecienītākās', lv: 'Latvijas TOP', gems: 'Mazāk zināmas, bet labas' };
const TOP_COL = 4;   // side by side on the first screen, 4 each (the user's layout)
let worldTops = null;
const worldTopsMode = () => worldTopsOn && !worldRegion && !worldCountry && !worldGenre && !stationPickerQuery.trim();
const REGION_CODES = {
    'Eiropa': 'AD AL AT AX BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS RU SE SI SJ SK SM UA VA XK',
    'Ziemeļamerika': 'US CA MX AG AI AW BB BL BM BQ BS BZ CR CU CW DM DO GD GL GP GT HN HT JM KN KY LC MF MQ MS NI PA PM PR SV SX TC TT VC VG VI',
    'Dienvidamerika': 'AR BO BR CL CO EC FK GF GY PE PY SR UY VE',
    'Āzija': 'AE AF AM AZ BD BH BN BT CN GE HK ID IL IN IQ IR JO JP KG KH KP KR KW KZ LA LB LK MM MN MO MV MY NP OM PH PK PS QA SA SG SY TH TJ TL TM TR TW UZ VN YE',
    'Āfrika': 'AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG EH ER ET GA GH GM GN GQ GW KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RE RW SC SD SH SL SN SO SS ST SZ TD TG TN TZ UG YT ZA ZM ZW',
    'Okeānija': 'AS AU CK FJ FM GU KI MH MP NC NF NR NU NZ PF PG PN PW SB TK TO TV VU WF WS'
};
const REGION_OF = {};
Object.entries(REGION_CODES).forEach(([region, codes]) => codes.split(' ').forEach(code => { REGION_OF[code] = region; }));
// Favorīti: "Tavas stacijas" (favourites) and the ones played lately on this computer. Populārākās (its own tab):
// RG's most played, from the shared history the statistics read (feedback /api/radio, day + station, 30 days).
const RECENT_KEY = 'rg_radio_recent_v1';
const RECENT_TIMES = 'rg_radio_recent_times_v1';
function recentTimes() {
    try { return JSON.parse(localStorage.getItem(RECENT_TIMES) || '{}') || {}; } catch (_) { return {}; }
}
function recentKeys() {
    try { const v = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); return Array.isArray(v) ? v.filter(k => typeof k === 'string').slice(0, 12) : []; } catch (_) { return []; }
}
function rememberRecent(station) {
    const key = station && radioStationKey(station); if (!key) return;
    try {
        const ids = [key, ...recentKeys().filter(k => k !== key)].slice(0, 12);
        const times = recentTimes();
        localStorage.setItem(RECENT_KEY, JSON.stringify(ids));
        localStorage.setItem(RECENT_TIMES, JSON.stringify(Object.fromEntries(ids.map(id => [id, id === key ? Date.now() : times[id]]))));
    } catch (_) {}
}
let popularNames = null, popularAt = 0, popularFailed = false;
function loadPopular() {
    if (typeof fetch !== 'function') return;
    if (popularAt && Date.now() - popularAt < 30 * 60000) return;
    popularAt = Date.now();
    const base = String(window.MINKA_FEEDBACK_API_BASE || 'https://feedback.rgapp.page').replace(/\/$/, '');
    const day = d => d.toISOString().slice(0, 10);
    fetch(base + '/api/radio?from=' + day(new Date(Date.now() - 29 * 86400000)) + '&to=' + day(new Date()), { cache: 'no-store' })
        .then(r => r.ok ? r.json() : null)
        .then(data => {
            const counts = new Map();
            (data?.days || []).forEach(d => { const k = normalizeStationText(d.station); if (k) counts.set(k, (counts.get(k) || 0) + 1); });
            popularNames = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(e => e[0]); popularFailed = false;
            if (stationPickerSource === 'favorites' || stationPickerSource === 'popular' || (stationPickerSource === 'world' && worldTopsMode())) renderStationPickerList();
        })
        .catch(() => { popularNames = popularNames || []; popularFailed = true; popularAt = Date.now() - 25 * 60000; if (stationPickerSource === 'popular') renderStationPickerList(); });
}
const worldFavoriteAttempts = new Set(), worldFavoritePending = new Set();
function loadWorldCatalog() {
    if (window.rgRadioCatalog) return Promise.resolve(window.rgRadioCatalog);
    if (worldCatalogLoad) return worldCatalogLoad;
    worldCatalogLoad = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'js/radio-catalog.js?v=20261206rd11';
        script.onload = () => resolve(window.rgRadioCatalog);
        script.onerror = () => { script.remove(); worldCatalogLoad = null; reject(new Error('Neizdevās ielādēt staciju katalogu.')); };
        document.head.appendChild(script);
    });
    return worldCatalogLoad;
}
function installWorldStations(rows, page = false) {
    const base = stationsList.filter(s => s && s.group !== 'world' && s.group !== 'separator');
    const keys = [];
    for (const row of rows) {
        const existing = base.find(s => [s.stream_320, s.stream_128, s.stream_hls].includes(row.stream_128)
            || (row.country === 'LV' && s.group === 'latvija' && normalizeStationText(s.title) === normalizeStationText(row.title)));
        if (existing && page) { keys.push(radioStationKey(existing)); continue; }
        keys.push(row.catalogKey);
        const at = worldStations.findIndex(s => s.catalogKey === row.catalogKey);
        if (at >= 0) worldStations[at] = row; else worldStations.push(row);
    }
    if (page) worldPageKeys = new Set(keys);
    // Keep only this page, current playback and this profile's favorites.
    const keep = new Set([...featuredKeys, ...worldPageKeys, ...(window.__mkUnifiedMedia?.getRadio()?.favorites || []),
        stationsList[currentIndex] && radioStationKey(stationsList[currentIndex]), ...keys]);
    worldStations = worldStations.filter(s => keep.has(s.catalogKey));
    refreshCombinedStations();
    renderStationOverlay();
}
async function loadFeaturedStations() {
    try {
        const api = await loadWorldCatalog(), rows = await api.featured();
        featuredKeys = new Set(rows.map(s => s.catalogKey));
        // featured() is memoised: on every later picker open these rows are
        // already in the catalogue, and installing them again only built a new
        // station array, i.e. a full rebuild of the open list and its images.
        if (!rows.every(row => stationsList.some(s => s && radioStationKey(s) === row.catalogKey))) installWorldStations(rows);
        void loadDiscoveryOverview(api);
    } catch (_) {
        const list = document.getElementById('stationPickerList');
        if (stationPickerSource === 'featured' && list) list.innerHTML = '<div class="station-picker-empty">Neizdevās ielādēt. Atver cilni vēlreiz.</div>';
    }
}
const DISCOVERY_GENRE_NAMES = {pop:'Pop', rock:'Roks', news:'Ziņas', oldies:'Retro', latin:'Latīņu', talk:'Sarunas', public:'Sabiedriskais', dance:'Dance', electronic:'Elektroniskā', jazz:'Džezs', classical:'Klasika', 'classical music':'Klasika', chillout:'Chillout', ambient:'Ambient', house:'House', techno:'Techno', trance:'Trance', 'hip hop':'Hiphops', soul:'Soul', blues:'Blūzs', metal:'Metāls', reggae:'Reggae', country:'Kantrī', '80s':'80. gadi', '90s':'90. gadi'};
const DISCOVERY_CACHE_KEY = 'minka:radio-discovery:v1';
function readDiscoveryCache() {
    try {
        const c = JSON.parse(localStorage.getItem(DISCOVERY_CACHE_KEY) || 'null');
        if (!c || Date.now() - c.t > 864e5) return null;
        worldStats = c.stats || worldStats; worldCountries = c.countries || worldCountries;
        discoveryGenres = c.genres || discoveryGenres; discoveryStations = Array.isArray(c.stations) ? c.stations : discoveryStations;
        discoveryRevision++;
        return c;
    } catch (_) { return null; }
}
// Pārlūkā pārbaudīts pasaules saraksts (scripts/verify-world-radio.mjs) — rāda uzreiz.
let discoveryVerified = [], discoveryVerifiedLoad = null;
function loadVerifiedStations() {
    if (!discoveryVerifiedLoad) discoveryVerifiedLoad = fetch('data/radio-world-verified.json?v=20261012dot1').then(r => r.ok ? r.json() : null)
        .then(d => { discoveryVerified = Array.isArray(d?.stations) ? d.stations : []; discoveryRevision++; if (stationPickerSource === 'featured') renderStationPickerList(); })
        .catch(() => { discoveryVerifiedLoad = null; });
    return discoveryVerifiedLoad;
}
async function loadDiscoveryOverview(api) {
    void loadVerifiedStations();
    if (discoveryLoaded || discoveryLoading) return;
    const cached = readDiscoveryCache();
    if (cached) {
        if (stationPickerSource === 'featured') renderStationPickerList();
        // Fresh enough: no network at all. Older than 6 h: shown now, refreshed behind.
        if (Date.now() - cached.t < 6 * 36e5) { discoveryLoaded = true; return; }
    }
    discoveryLoading = true;
    const results = await Promise.allSettled([api.stats(), api.countries(), api.genres(), api.search()]);
    if (results[0].status === 'fulfilled') worldStats = results[0].value;
    if (results[1].status === 'fulfilled') worldCountries = results[1].value;
    if (results[2].status === 'fulfilled') discoveryGenres = results[2].value;
    if (results[3].status === 'fulfilled') {
        // Candidates in popularity order; only the ones this browser can play are shown.
        discoveryStations = results[3].value.items.slice(0, 40);
    }
    discoveryLoaded = results.every(r => r.status === 'fulfilled');
    if (discoveryLoaded) {
        try { localStorage.setItem(DISCOVERY_CACHE_KEY, JSON.stringify({ t: Date.now(), stats: worldStats, countries: worldCountries, genres: discoveryGenres, stations: discoveryStations })); } catch (_) {}
    }
    discoveryLoading = false; discoveryRevision++;
    if (stationPickerSource === 'featured') renderStationPickerList();
}
function discoveryCount(value) {
    return Number(value).toLocaleString('lv-LV', {notation:'compact', maximumFractionDigits:1});
}
function discoveryRail(content, label, name) {
    return `<div class="discovery-rail"><button type="button" data-discovery-scroll="-1" aria-label="${label}: ritināt pa kreisi">‹</button><div class="discovery-rail-content"${name ? ` data-rail="${name}"` : ''}>${content}</div><button type="button" data-discovery-scroll="1" aria-label="${label}: ritināt pa labi">›</button></div>`;
}
// "Stacijas visā pasaulē": the hand-picked ones, then the most popular stations that
// passed the health check in this browser. Unchecked ones wait as quiet placeholders.
function discoveryLogoStations() {
    const featured = stationsList.filter(s => s && featuredKeys.has(radioStationKey(s)) && radioHealth.status(stationStreamUrl(s)) !== 'fail');
    // Shown at once (no empty placeholders while streams are probed); a station
    // that fails its check in the background simply drops out of the row.
    // Vispirms pārlūkā pārbaudītās (neko nerāda, kas šajā pārlūkā jau neizdevās),
    // tad populārās — tikai pēc tam, kad šis pārlūks tās pārbaudījis.
    const keys = new Set(featured.map(radioStationKey));
    const verified = discoveryVerified.filter(s => !keys.has(s.catalogKey) && radioHealth.status(stationStreamUrl(s)) !== 'fail');
    verified.forEach(s => keys.add(s.catalogKey));
    const working = discoveryStations.filter(s => !keys.has(radioStationKey(s)) && radioHealth.status(stationStreamUrl(s)) === 'ok');
    return [...featured, ...verified, ...working].slice(0, DISCOVERY_SHOWN);
}
function discoveryLogosHTML(logos) {
    const holes = !logos.length && !discoveryLoaded ? 6 : 0;
    return logos.map(station => `<button type="button" class="discovery-logo" style="--st-c:${stationCardColor(station)}" data-discovery-play="${escapeHtml(radioStationKey(station))}" aria-label="Atskaņot ${escapeHtml(station.title)}" title="${escapeHtml(station.title)}"><span class="discovery-logo-tag" aria-hidden="true">RADIO</span><span class="discovery-logo-img"><img ${stationLogoAttrs(station)} alt="" loading="lazy" decoding="async"></span><span class="discovery-logo-name">${escapeHtml(station.title)}</span></button>`).join('')
        + '<span class="discovery-logo is-checking" aria-hidden="true"><span class="discovery-logo-img"></span><span class="discovery-logo-name"></span></span>'.repeat(holes);
}
let discoveryRailTimer = 0;
function refreshDiscoveryRail() {
    clearTimeout(discoveryRailTimer);
    discoveryRailTimer = setTimeout(() => {
        const rail = document.querySelector('#stationPickerList .discovery-rail-content[data-rail="stations"]');
        if (!rail) return;
        const html = discoveryLogosHTML(discoveryLogoStations());
        if (rail.__html !== html) { rail.__html = html; rail.innerHTML = html; }
    }, 160);
}
// Checks candidates in order until enough work; stops when the picker closes.
async function checkDiscoveryStations() {
    if (discoveryChecking || document.hidden || navigator.onLine === false) return;
    discoveryChecking = true;
    try {
        const featured = stationsList.filter(s => s && featuredKeys.has(radioStationKey(s)));
        // Redzamās (izceltās + pārbaudītās), tad populārās, lai aizpildītu izkritušās.
        const visible = new Set([...featured, ...discoveryVerified.slice(0, DISCOVERY_SHOWN)].map(stationStreamUrl));
        const queue = [...new Set([...visible, ...discoveryStations.map(stationStreamUrl)])];
        // Recheck visible logos. Only open additional streams to fill holes.
        const worker = async () => {
            while (queue.length) {
                const overlay = document.getElementById('stationOverlay');
                if (!overlay || overlay.style.display !== 'grid' || stationPickerSource !== 'featured') return;
                if (document.hidden || navigator.onLine === false) return;
                const url = queue.shift();
                if (!url || radioHealth.status(url)) continue;
                if (!visible.has(url) && discoveryLogoStations().length >= DISCOVERY_SHOWN) return;
                if (url === radioStreamURL && !audio.paused) continue;
                await radioHealth.check(url);
                refreshDiscoveryRail();
            }
        };
        if (audio.paused) await Promise.all([worker(), worker()]);
        else await worker();
    } finally {
        discoveryChecking = false; refreshDiscoveryRail();
        // A pending playback or a hidden/offline document is not a failed
        // station. Resume on the next real catalogue or visibility change.
        const overlay = document.getElementById('stationOverlay');
        if (overlay?.style.display === 'grid' && stationPickerSource === 'featured'
            && !document.hidden && navigator.onLine !== false
            && discoveryLogoStations().length < DISCOVERY_SHOWN
            && discoveryStations.some(s => {
                const url = stationStreamUrl(s);
                return url && url !== radioStreamURL && !radioHealth.status(url);
            })) setTimeout(checkDiscoveryStations, 0);
    }
}
function resumeDiscovery() {
    if (stationPickerSource === 'featured' && document.getElementById('stationOverlay')?.style.display === 'grid') {
        void checkDiscoveryStations();
    }
}
function enableDiscoveryDrag(list) {
    const selector = '.discovery-rail-content, .discovery-featured-row';
    let cancelGesture = null;
    list.addEventListener('dragstart', event => {
        if (event.target.closest(selector)) event.preventDefault();
    });
    list.addEventListener('pointerdown', event => {
        if (event.pointerType !== 'mouse' || event.button !== 0 || !event.isPrimary) return;
        cancelGesture?.();
        const row = event.target.closest(selector);
        if (!row || row.scrollWidth <= row.clientWidth + 1) return;
        const x = event.clientX, y = event.clientY, start = row.scrollLeft, pointer = event.pointerId;
        let dragging = false, suppressClick = false, clickTimer;
        const blockClick = click => {
            if (!suppressClick || click.detail === 0) return;
            click.preventDefault(); click.stopImmediatePropagation();
            suppressClick = false;
        };
        const removeClickGuard = () => { window.removeEventListener('click', blockClick, true); clearTimeout(clickTimer); };
        const finish = up => {
            if (up && up.pointerId !== pointer) return;
            row.classList.remove('is-dragging');
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', finish);
            window.removeEventListener('pointercancel', cancel);
            window.removeEventListener('blur', cancel);
            cancelGesture = null;
            // The click generated by this release must not select a chip,
            // start a station or toggle a favorite, including outside the row.
            if (up?.type === 'pointerup' && dragging) clickTimer = setTimeout(removeClickGuard, 0);
            else removeClickGuard();
        };
        const cancel = () => finish();
        const move = next => {
            if (next.pointerId !== pointer) return;
            if (!row.isConnected || !(next.buttons & 1)) { finish(); return; }
            const dx = next.clientX-x, dy = next.clientY-y;
            if (!dragging) {
                if (Math.abs(dx) < 7) return;
                if (Math.abs(dy) > Math.abs(dx)) { finish(); return; }
                dragging = true; suppressClick = true;
                row.classList.add('is-dragging');
                window.addEventListener('click', blockClick, true);
            }
            next.preventDefault(); row.scrollLeft = start-dx;
        };
        cancelGesture = cancel;
        window.addEventListener('pointermove', move, {passive:false});
        window.addEventListener('pointerup', finish);
        window.addEventListener('pointercancel', cancel);
        window.addEventListener('blur', cancel);
    });
}
function discoveryOverviewHTML() {
    const knownGenres = discoveryGenres.filter(t => Object.hasOwn(DISCOVERY_GENRE_NAMES, t.name));
    const tags = knownGenres.length ? knownGenres : Object.keys(DISCOVERY_GENRE_NAMES).slice(0, 12).map(name => ({name}));
    const countries = [...(worldCountries || [])].sort((a,b) => b.count - a.count).slice(0, 20);
    const logos = discoveryLogoStations();
    return `<div class="discovery-intro"><strong>Atklāj radio</strong><span class="discovery-mouse-hint">Rindas vari vilkt ar peli ↔</span><span>${worldStats ? `${worldStats.stations.toLocaleString('lv-LV')} stacijas no ${countriesFrom(worldStats.countries)} pasaules katalogā` : 'Mūzika un balsis no visas pasaules'}</span></div>
        <section class="discovery-section"><div class="discovery-section-head"><h3>Stacijas visā pasaulē</h3><button type="button" class="discovery-link" data-discovery-all>Skatīt visas ↗</button></div>${discoveryRail(discoveryLogosHTML(logos), 'Stacijas', 'stations')}</section>
        <section class="discovery-section"><h3>Pēc žanra</h3>${discoveryRail(tags.map(t => `<button type="button" class="discovery-chip" data-discovery-genre="${escapeHtml(t.name)}"><span>${escapeHtml(DISCOVERY_GENRE_NAMES[t.name] || t.name)}</span>${t.count ? `<small>${discoveryCount(t.count)}</small>` : ''}</button>`).join(''), 'Žanri')}</section>
        <section class="discovery-section"><div class="discovery-section-head"><h3>Pēc valsts</h3><button type="button" class="discovery-link" data-discovery-countries>Visas valstis ↗</button></div>${countries.length ? discoveryRail(countries.map(c => `<button type="button" class="discovery-chip" data-discovery-country="${c.code}">${countryFlag(c.code)}<span>${escapeHtml(c.code === 'US' ? 'ASV' : c.name)}</span><small>${discoveryCount(c.count)}</small></button>`).join(''), 'Valstis') : '<span class="discovery-muted">Valstu saraksts ielādējas, vai atver “Visas valstis”.</span>'}</section>
        <div class="discovery-section-head"><h3>Izcelts klausīšanai</h3><span class="discovery-muted">Katrai savs raksturs</span></div>`;
}
let stationKeyPlayRequest = 0;
function playStationKey(key) {
    const request = ++stationKeyPlayRequest;
    const index = stationsList.findIndex(s => s && radioStationKey(s) === key);
    if (index >= 0) { selectStation(index); return; }
    if (!/^(rb:|featured:)/.test(key)) return;
    const known = discoveryVerified.find(s => radioStationKey(s) === key) || discoveryStations.find(s => radioStationKey(s) === key);
    if (known) {
        installWorldStations([known]);
        const at = stationsList.findIndex(s => s && radioStationKey(s) === key);
        if (at >= 0) { selectStation(at); return; }
    }
    loadWorldCatalog().then(api => api.resolve([key])).then(rows => {
        if (request !== stationKeyPlayRequest) return;
        installWorldStations(rows);
        const index = stationsList.findIndex(s => s && radioStationKey(s) === key);
        if (index >= 0) selectStation(index);
    }).catch(() => {});
}
function ensureWorldFavorites(favorites) {
    const missing = (favorites || []).filter(key => /^(?:rb:[a-f0-9-]{36}|featured:[a-z0-9-]+)$/i.test(key) && !stationsList.some(s => s && radioStationKey(s) === key));
    const fresh = missing.filter(key => !worldFavoriteAttempts.has(key) && !worldFavoritePending.has(key));
    if (fresh.length) {
        fresh.forEach(key => worldFavoritePending.add(key));
        loadWorldCatalog().then(api => api.resolve(fresh)).then(rows => {
            fresh.forEach(key => { worldFavoritePending.delete(key); worldFavoriteAttempts.add(key); });
            installWorldStations(rows);
        }).catch(() => {
            fresh.forEach(key => { worldFavoritePending.delete(key); worldFavoriteAttempts.add(key); });
            window.dispatchEvent(new Event('rg-stations-ready'));
        });
    }
    return missing.some(key => worldFavoritePending.has(key));
}
function countryFlag(code) {
    return /^[A-Z]{2}$/.test(code) ? `<img class="station-country-flag" src="https://flagcdn.com/w40/${code.toLowerCase()}.png" width="24" height="16" alt="" loading="lazy" decoding="async" onerror="this.hidden=true">` : '<span aria-hidden="true">🌍</span>';
}
const WORLD_GENRES = [['pop','Pop'],['rock','Roks'],['dance','Dance'],['electronic','Elektroniskā'],['jazz','Džezs'],['classical','Klasika'],['chillout','Chillout'],['ambient','Ambient'],['house','House'],['techno','Techno'],['trance','Trance'],['hip hop','Hiphops'],['soul','Soul'],['blues','Blūzs'],['metal','Metāls'],['reggae','Reggae'],['country','Kantrī'],['80s','80. gadi'],['90s','90. gadi'],['news','Ziņas']];
function renderWorldCountries() {
    const controls = document.getElementById('worldStationControls');
    const list = controls?.querySelector('#worldCountryList'); if (!list) return;
    const query = normalizeStationText(controls.querySelector('#worldCountrySearch').value);
    const countries = [{code:'',name:'Visas valstis'}, ...(worldCountries || [])]
        .filter(c => !worldRegion || !c.code || REGION_OF[c.code] === worldRegion).filter(c => !query || normalizeStationText(c.name + ' ' + c.code).includes(query));
    list.innerHTML = countries.map(c => `<button type="button" data-country="${c.code}" aria-pressed="${worldCountry === c.code}">${countryFlag(c.code)}<span>${escapeHtml(c.name)}</span></button>`).join('') || '<span class="world-country-empty">Valsts nav atrasta.</span>';
}
function syncWorldPicker() {
    const controls = document.getElementById('worldStationControls');
    if (!controls) return;
    const visible = stationPickerSource === 'world';
    controls.hidden = !visible;
    if (!visible) { const details = controls.querySelector('details'); if (details) details.open = false; return; }
    // one row (the user's design): three menus that narrow the one list (region, country, genre), tops or catalogue, the pages.
    // Built once: it was rebuilt on every sync, each time with one more click listener on the controls.
    if (!controls.querySelector('.world-bar')) {
        const dd = (cls, ic, id, label, inner) => `<details class="world-dd ${cls}"><summary><span class="world-dd-ic" aria-hidden="true">${ic}</span><span id="${id}">${label}</span><svg class="world-dd-caret" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.4 8.6 12 13.2l4.6-4.6L18 10l-6 6-6-6z"/></svg></summary><div class="world-country-popover">${inner}</div></details>`;
        controls.innerHTML = `<div class="world-bar">
            ${dd('world-region-picker', GROUP_ICON.globe, 'worldRegionSelected', 'Reģioni', '<div class="world-country-list" role="group" aria-label="Reģioni">' + ['', ...Object.keys(REGION_CODES)].map(r => `<button type="button" data-wregion="${r}" aria-pressed="false"><span>${r || 'Visi reģioni'}</span></button>`).join('') + '</div>')}
            ${dd('world-country-picker', '<svg viewBox="0 0 24 24"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5Z"/></svg>', 'worldCountrySelected', 'Valstis', '<input id="worldCountrySearch" type="search" placeholder="Meklēt valsti…" aria-label="Meklēt valsti" autocomplete="off"><div id="worldCountryList" class="world-country-list" role="group" aria-label="Valstis"></div>')}
            ${dd('world-genre-picker', GROUP_ICON.note, 'worldGenreSelected', 'Žanri', '<div class="world-country-list" data-world-genres role="group" aria-label="Žanri"></div>')}
            <button type="button" class="top-chip world-switch" data-world-switch></button>
            <div class="world-station-pages"><button type="button" data-world-page="prev" aria-label="Iepriekšējās stacijas">‹</button><span id="worldStationPage" aria-live="polite"></span><button type="button" data-world-page="next" aria-label="Nākamās stacijas">›</button></div></div>`;
        for (const [kind,label] of [['region','reģionu'],['country','valsti'],['genre','žanru']]) {
            const field = controls.querySelector('.world-' + kind + '-picker');
            const clear = document.createElement('button');
            clear.type = 'button'; clear.className = 'world-remove';
            clear.textContent = '×'; clear.title = 'Noņemt ' + label;
            clear.setAttribute('aria-label', clear.title);
            field.after(clear);
            clear.onclick = () => {
                if (kind === 'region') worldRegion = '';
                if (kind === 'country') worldCountry = '';
                if (kind === 'genre') worldGenre = '';
                worldOffset = 0; worldExpand = ''; closeAll();
                field.querySelector('summary').focus(); void loadWorldPage();
            };
        }
        const details = controls.querySelector('.world-country-picker');
        const closeAll = except => controls.querySelectorAll('details.world-dd').forEach(d => { if (d !== except) d.open = false; });
        controls.querySelectorAll('details.world-dd').forEach(d => {
            d.addEventListener('toggle', () => { if (!d.open) return; closeAll(d); if (d === details) { renderWorldCountries(); controls.querySelector('#worldCountrySearch').focus(); } });
            d.addEventListener('keydown', event => { if (event.key === 'Escape' && d.open) { event.stopPropagation(); d.open = false; d.querySelector('summary').focus(); } });
        });
        controls.querySelector('#worldCountrySearch').addEventListener('input', renderWorldCountries);
        controls.querySelector('#worldCountryList').addEventListener('click', event => {
            const button = event.target.closest('[data-country]'); if (!button) return;
            worldCountry = button.dataset.country; worldOffset = 0; worldExpand = ''; details.open = false;
            if (worldCountry && REGION_OF[worldCountry] !== worldRegion) worldRegion = '';
            controls.querySelector('#worldCountrySearch').value = ''; details.querySelector('summary').focus();
            void loadWorldPage();
        });
        controls.addEventListener('click', event => {
            const g = event.target.closest('[data-wg]'), region = event.target.closest('[data-wregion]');
            if (g) worldGenre = g.dataset.wg;
            else if (region) { worldRegion = region.dataset.wregion; if (worldRegion && REGION_OF[worldCountry] !== worldRegion) worldCountry = ''; }   // a country stays while it is in the region
            else return;
            worldOffset = 0; worldExpand = ''; closeAll(); void loadWorldPage();
        });
        controls.querySelector('[data-world-page="prev"]').addEventListener('click', () => { worldOffset = Math.max(0, worldOffset - 60); void loadWorldPage(); });
        controls.querySelector('[data-world-page="next"]').addEventListener('click', () => { worldOffset += 60; void loadWorldPage(); });
        // one press between the tops and the whole directory (the user: the tops stay, the rest must be as easy to reach as before)
        controls.querySelector('[data-world-switch]').addEventListener('click', () => {
            const toTops = !worldTopsMode();
            worldTopsOn = toTops; worldExpand = ''; worldOffset = 0;
            if (toTops) { worldRegion = ''; worldCountry = ''; worldGenre = ''; stationPickerQuery = ''; const search = document.getElementById('stationPickerSearch'); if (search) search.value = ''; }
            closeAll(); void loadWorldPage();
        });
    }
    const genres = WORLD_GENRES.some(([v]) => v === worldGenre) || !worldGenre ? WORLD_GENRES : [[worldGenre, DISCOVERY_GENRE_NAMES[worldGenre] || worldGenre], ...WORLD_GENRES];
    const genreHtml = `<button type="button" data-wg="" aria-pressed="${!worldGenre}"><span>Visi žanri</span></button>` + genres.map(([v, t]) => `<button type="button" data-wg="${escapeHtml(v)}" aria-pressed="${v === worldGenre}"><span>${escapeHtml(t)}</span></button>`).join('');
    const gRow = controls.querySelector('[data-world-genres]');
    if (gRow.__html !== genreHtml) { gRow.__html = genreHtml; gRow.innerHTML = genreHtml; }
    controls.querySelectorAll('[data-wregion]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.wregion === worldRegion)));
    const selected = worldCountries?.find(c => c.code === worldCountry), genre = genres.find(([v]) => v === worldGenre);
    controls.querySelector('#worldCountrySelected').innerHTML = selected ? `${countryFlag(selected.code)} ${escapeHtml(selected.code === 'US' ? 'ASV' : selected.name)}` : 'Valstis';
    controls.querySelector('#worldGenreSelected').textContent = worldGenre && genre ? genre[1] : 'Žanri';
    controls.querySelector('#worldRegionSelected').textContent = worldRegion || 'Reģioni';
    // a menu that narrows the list shows it (its value is its label)
    [['region', worldRegion], ['country', worldCountry], ['genre', worldGenre]].forEach(([k, on]) => controls.querySelector('.world-' + k + '-picker').classList.toggle('is-on', !!on));
    paintWorldCount();
    if (worldCountryOpen(controls)) renderWorldCountries();
    controls.querySelector('[data-world-page="prev"]').disabled = worldLoading || worldOffset === 0;
    controls.querySelector('[data-world-page="next"]').disabled = worldLoading || !worldHasNext;
    const total = worldGenre || stationPickerQuery.trim() ? 0 : worldCountry ? (worldCountries?.find(c => c.code === worldCountry)?.count || 0)
        : worldRegion ? (worldCountries || []).reduce((n, c) => n + (REGION_OF[c.code] === worldRegion ? c.count : 0), 0) : (worldStats?.stations || 0);
    controls.querySelector('.world-station-pages').hidden = worldTopsMode() || !!worldError || (!worldHasNext && !worldOffset);   // tops are one list, not pages
    controls.querySelector('[data-world-switch]').textContent = worldTopsMode() ? `Viss katalogs${worldStats ? ': ' + worldStats.stations.toLocaleString('lv-LV') + ' ' + stationsWord(worldStats.stations) : ''} ›` : '‹ Topi';
    controls.querySelector('#worldStationPage').textContent = worldLoading ? '…' : `${Math.floor(worldOffset / 60) + 1}${total ? '/' + Math.max(1, Math.ceil(total / 60)) : ''}`;
}
// the world's station count on its tab, as the other tabs show theirs (the line "… stacijas no … valstīm" is gone)
function paintWorldCount() {
    const span = document.querySelector('#stationOverlay [data-station-source="world"] span');
    if (span && worldStats) span.textContent = worldStats.stations.toLocaleString('lv-LV');
}
function worldCountryOpen(controls) { return !!controls.querySelector('.world-country-picker')?.open; }

// The tops: the copy kept in this browser at once, then the server's (one small file), shown again only if it is newer.
async function loadWorldTops() {
    const request = ++worldRequest;
    loadPopular();   // "Mums varētu patikt" reads RG's shared history, as the Populārākās tab
    worldLoading = !worldTops; worldError = ''; worldHasNext = false; worldOffset = 0;
    syncWorldPicker(); renderStationPickerList();
    const show = tops => {
        if (!tops || request !== worldRequest || stationPickerSource !== 'world' || !worldTopsMode()) return;
        worldTops = tops; worldLoading = false; worldRevision++;
        installWorldStations([...new Map(tops.tops.flatMap(t => t.items).map(s => [s.catalogKey, s])).values()], true);
        syncWorldPicker(); renderStationPickerList();
    };
    try {
        const api = await loadWorldCatalog();
        show(worldTops || api.cachedTops());   // (also on the way back from the directory: its stations are in the list again)
        const fresh = await api.tops();
        if (fresh && (!worldTops || fresh.at !== worldTops.at)) show(fresh);
    } catch (_) {}
    // no tops to show (the first visit with the server away): the directory itself
    if (!worldTops && request === worldRequest && worldTopsMode()) { worldTopsOn = false; void loadWorldPage(); }
}
async function loadWorldPage() {
    if (worldTopsMode()) return loadWorldTops();
    const request = ++worldRequest;
    worldLoading = true; worldError = ''; worldRevision++;
    syncWorldPicker(); renderStationPickerList();
    try {
        const api = await loadWorldCatalog();
        if (request !== worldRequest || stationPickerSource !== 'world') return;
        if (!worldStats) api.stats().then(stats => { worldStats = stats; syncWorldPicker(); }).catch(() => {});
        if (!worldCountries) api.countries().then(rows => { worldCountries = rows; syncWorldPicker(); }).catch(() => {});
        // a whole region: the server reads it out of the directory and says where its next page starts
        const page = worldOffset / 60, countries = worldRegion && !worldCountry ? REGION_CODES[worldRegion].replaceAll(' ', ',') : '';
        const result = await api.search({country: worldCountry, countries, genre: worldGenre, query: stationPickerQuery, offset: countries ? worldCursors[page] || 0 : worldOffset, bitrateMin: worldQuality});
        if (request !== worldRequest || stationPickerSource !== 'world') return;
        if (result.next != null) worldCursors[page + 1] = result.next;
        worldHasNext = result.hasNext; worldLoading = false; worldRevision++;
        installWorldStations(result.items, true);
    } catch (error) {
        if (request !== worldRequest || stationPickerSource !== 'world') return;
        worldLoading = false; worldHasNext = false; worldError = error.message; worldPageKeys = new Set(); worldRevision++;
    }
    if (request === worldRequest) {
        syncWorldPicker(); renderStationPickerList();
        const list = document.getElementById('stationPickerList'); if (list) list.scrollTop = 0;
    }
}


// Prepare search strings once per catalogue, not once per keystroke/open.
function stationPickerIndex() {
    if (stationPickerCatalogue !== stationsList) {
        stationPickerCatalogue = stationsList;
        stationPickerEntries = stationsList.flatMap((station, index) =>
            !station || station.group === 'separator' ? [] : [{ station, index,
                name: normalizeStationText(station.title || ''),
                search: normalizeStationText(`${station.title || ''} ${station.tooltip || ''} ${station.prefix || ''}`)
            }]);
    }
    return stationPickerEntries;
}

function normalizeStationText(value) {
    return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
}

function latvianLogoUrl(title) {
    const key = normalizeStationText(title);
    if (LV_STATION_EXTRA_LOGOS[key]) return LACITIS_RADIO_LOGO_BASE + LV_STATION_EXTRA_LOGOS[key];
    const match = LV_STATION_LOGO_RULES.find(([needle]) => key.includes(needle));
    return match ? LACITIS_RADIO_LOGO_BASE + match[1] : '';
}
/* Station artwork. The world catalogue (Radio Browser) is user-maintained:
   about a third of its favicons are dead (404/403, an HTML page, a Drive
   sign-in) and many Latvian rows have none. A URL that failed once is
   remembered for the session, so re-rendering the list neither requests it
   again nor flashes a broken tile first; a Latvian row falls back to the
   bundled logo of the same station before the generic one. */
const failedStationLogos = new Set();
function stationLogoFallback(station) {
    return (station?.country === 'LV' && latvianLogoUrl(station.title)) || LACITIS_RADIO_FALLBACK;
}
function stationLogoUrl(station) {
    if (station?.group === 'latvija' && !station.ehr) {
        const local = latvianLogoUrl(station.title);
        if (local) return local;
    }
    const direct = String(station?.cover || station?.bg_image_mobile || station?.bg_image || '').trim();
    return direct && !failedStationLogos.has(direct) ? direct : stationLogoFallback(station);
}
function stationLogoFailed(img) {
    const url = img.getAttribute('src') || '';
    if (!url || url === LACITIS_RADIO_FALLBACK) { img.onerror = null; return; }
    failedStationLogos.add(url);
    const next = img.getAttribute('data-fallback');
    img.src = next && next !== url && !failedStationLogos.has(next) ? next : LACITIS_RADIO_FALLBACK;
}
function stationLogoAttrs(station) {
    const src = stationLogoUrl(station), fallback = stationLogoFallback(station);
    return `src="${escapeHtml(src)}"${fallback !== src && fallback !== LACITIS_RADIO_FALLBACK ? ` data-fallback="${escapeHtml(fallback)}"` : ''} onerror="stationLogoFailed(this)"`;
}

function radioStationKey(station){return station.catalogKey || (station.group==='latvija'?'lv:':'record:')+String(station.title||'').normalize('NFC').trim().toLocaleLowerCase('lv-LV');}
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.1 10.8 19C6.3 14.9 3.4 12.3 3.4 9a4.6 4.6 0 0 1 4.7-4.7c1.5 0 2.9.7 3.9 1.8 1-1.1 2.4-1.8 3.9-1.8A4.6 4.6 0 0 1 20.6 9c0 3.3-2.9 5.9-7.4 10L12 20.1Z"/></svg>';   // filled by CSS when aria-pressed
function updateStationFavorites(){
    const favoriteIds=window.__mkUnifiedMedia?.getRadio()?.favorites||[],tops=stationPickerSource==='world'&&worldTopsMode()&&!!worldTops;
    const list = document.getElementById('stationPickerList');
    if (!list) return;
    // A rebuild can reuse the same list node. Cache only the work for its current children.
    const key = JSON.stringify([!!tops, favoriteIds]);
    if (list.__favorites === key && list.__favoriteRows === list.firstElementChild) return;
    list.__favorites = key;
    list.__favoriteRows = list.firstElementChild;
    const positions = new Map();
    favoriteIds.forEach((id, i) => { if (!positions.has(id)) positions.set(id, i); });
    document.querySelectorAll('#stationPickerList .station-entry').forEach(entry=>{
        const index=Number(entry.querySelector('[data-station-index]')?.dataset.stationIndex),station=stationsList[index];if(!station)return;
        const position=positions.get(radioStationKey(station)),on=position!==undefined,button=entry.querySelector('.station-favorite');
        if (button && button.getAttribute('aria-pressed') !== String(on)) {
            button.setAttribute('aria-pressed', String(on));
            button.setAttribute('aria-label', (on ? 'Noņemt no favorītiem ' : 'Pievienot favorītiem ') + station.title);
        }
        entry.style.order=tops || stationPickerQuery.trim() || stationPickerSource==='popular' || stationPickerSource==='air' || stationPickerSource==='latvija' ? '' : String(on?position:1000+index);   // (a top keeps its own order: the order is the top)
    });
    const count=document.querySelector('[data-station-source="favorites"] span');if(count)count.textContent=favoriteIds.length;
}
function favoriteStationIndex(favorites){
    for(const id of favorites||[]){const index=stationsList.findIndex(s=>s&&s.group!=='separator'&&radioStationKey(s)===id);if(index>=0)return index;}
    return -1;
}
let initialDeadline=0;
window.rgStations={startInitial(){
    const profile=window.__mkUnifiedMedia;
    if(profile?.getSession()&&!profile.isLoaded())return false;
    // A profile or an explicit station selection may finish before lazy loading.
    // Never replace that selection with the default catalogue entry.
    if(!isFirstPlay){if(audio.paused)requestRadioPlayback();return true;}
    // The last station played on this device, then the first favourite, RG's most played, Remix (the user's order).
    if(!stationsList.some(s=>s&&s.group!=='separator'))return false;
    const last=recentKeys()[0];
    let index=last?stationIndexByKey(last):-1;
    if(index<0){
        const favorite=profile?.getSession()?favoriteStationIndex(profile.getRadio()?.favorites):-1;
        // A world station or the popular list comes over the network: a short wait (the caller asks again), then the next in line.
        if(last||(favorite<0&&popularNames===null)){
            if(!initialDeadline){initialDeadline=Date.now()+(last?3000:1000);if(last)ensureWorldFavorites([last]);else loadPopular();}
            if(Date.now()<initialDeadline)return false;
        }
        const remix=stationsList.findIndex(s=>s&&s.group!=='world'&&s.group!=='latvija'&&String(s.title).trim().toLowerCase()==='remix');
        index=favorite>=0?favorite:popularEntries()[0]?.index??(remix>=0?remix:stationsList.findIndex(s=>s&&s.group!=='separator'));
    }
    if(index<0)return false;
    selectStation(index);return true;
},startFavorite(favorites){
    if(document.body.classList.contains('radio-idle')||document.body.classList.contains('radio-hidden')||window.__mkRadioSupersededByLacitis||window.isRadioMobileView?.())return false;
    // Compatibility hook used when the profile finishes signing in.
    return window.rgStations.startInitial();
},list:()=>stationsList.filter(s=>s&&s.group!=='separator').map(s=>({key:radioStationKey(s),title:s.title})),play:playStationKey};
document.addEventListener('media-profile-change',()=>{
    ensureWorldFavorites(window.__mkUnifiedMedia?.getRadio()?.favorites || []);
    const list=document.getElementById('stationPickerList');if(!list)return;
    const open=document.getElementById('stationOverlay')?.style.display==='grid';
    if(stationPickerSource==='favorites'){list.__filter=null;if(open)renderStationPickerList();}
    if(open)updateStationFavorites();
});

function popularEntries() {
    const byName = new Map(), out = [];
    stationsList.forEach((st, i) => { if (st && st.group !== 'separator' && st.group !== 'world') { const k = normalizeStationText(st.title); if (!byName.has(k)) byName.set(k, i); } });
    (popularNames || []).forEach(n => { const i = byName.get(n); if (i != null && out.length < 40) out.push({ station: stationsList[i], index: i }); });
    return out;
}
// Fifty5Blue, Latvia, June–November 2026. Daily reach (thousands), using the
// catalogue's normalised names. https://www.fifty5blue.lv/petijumu-dati/radio-dati/
// Daily reach table https://e.infogram.com/3d232f5d-341a-4ece-92a6-40360829e848?src=embed
// Only rank matching streams. Unmeasured stations get an alphabetical section of their own.
const lvDailyReach = new Map([
    ['SKONTO',170.1], ['LATVIJAS RADIO 2',159.2], ['LATVIJAS RADIO 1',98.7],
    ['SWH',84.6], ['EIROPAS HITU RADIO',70.8], ['EHR',70.8], ['STAR FM',70.3], ['TOP RADIO',64.2],
    ['SWH PLUS',59], ['RETRO FM',54.8], ['RETRO FM LV',54.8], ['RADIO TEV',54], ['SWH ROCK',44.8],
    ['AVTORADIO',44.4], ['RELAX FM',39.3], ['MIX FM',32.8], ['EHR+',31.5],
    ['LATVIJAS RADIO 5',31.5], ['LOUNGE FM',29.9], ['EHR SUPERHITS',29.5],
    ['SKONTO PLUS',26], ['SWH LV',23.4], ['EHR LATVIESU HITI',20.9],
    ['KURZEMES RADIO',18.6], ['ALISE PLUS',17.5], ['RADIO MELODIJA',14.7],
    ['LATVIJAS RADIO 3 (KLASIKA)',14.6], ['LATVIJAS KRISTIGAIS RADIO',13.6],
    ['RADIO ROKS',10.7], ['DIVU KRASTU RADIO',7.1], ['NABA',6.7], ['SWH GOLD',6.3],
    ['CHILLAX FM',5.6], ['RADIO 1 JEKABPILS',3.1], ['SWH SPIN',2.6], ['RADIO MARIJA',0.7]
]);
function latvianPickerItems() {
    // Sort only a filtered copy. Playback, history and favourites keep the original ids and indices.
    return stationPickerIndex().filter(({station}) => station.group === 'latvija' && !station.ehr)
        .sort((a,b) => (lvDailyReach.get(b.name) || 0) - (lvDailyReach.get(a.name) || 0)
            || a.station.title.localeCompare(b.station.title, 'lv'));
}

function stationPickerItems() {
    const query = normalizeStationText(stationPickerQuery.trim());
    if (stationPickerSource === 'popular' && !query) return popularEntries();
    // Typing searches all stations whatever tab is open (a name from another tab
    // used to look like "nothing found").
    if (query && stationPickerSource !== 'world') {
        const exact = [], prefix = [], other = [];
        for (const item of stationPickerIndex()) {
            if (item.name === query) exact.push(item);
            else if (item.name.startsWith(query)) prefix.push(item);
            else if (item.search.includes(query)) other.push(item);
        }
        return exact.concat(prefix, other);
    }
    if (stationPickerSource === 'latvija') return latvianPickerItems();
    return stationPickerIndex()
        .filter(({ station }) => stationPickerSource === 'featured' ? featuredKeys.has(radioStationKey(station)) : stationPickerSource === 'world' ? worldPageKeys.has(radioStationKey(station)) && (station === stationsList[currentIndex] || radioHealth.status(stationStreamUrl(station)) !== 'fail') : stationPickerSource === 'favorites' ? (window.__mkUnifiedMedia?.getRadio()?.favorites||[]).includes(radioStationKey(station)) : stationPickerSource === 'ehr' ? !!station.ehr : stationPickerSource === 'gta' ? station.group === 'gta' : station.group !== 'latvija' && station.group !== 'world' && station.group !== 'gta')
        .filter(({ search }) => !query || search.includes(query));
}

const STATION_PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5a1.5 1.5 0 0 1 2.3-1.27l9 5.5a1.5 1.5 0 0 1 0 2.54l-9 5.5A1.5 1.5 0 0 1 8 16.5Z"/></svg>';
// the equaliser's bars stand on one baseline (the middle one reached 2 units lower than the others: lopsided)
const STATION_SELECTED_ICON = '<svg class="st-eq" viewBox="0 0 24 24" aria-hidden="true"><rect x="4.5" y="9" width="3.6" height="11" rx="1.8"/><rect x="10.2" y="4" width="3.6" height="16" rx="1.8"/><rect x="15.9" y="7" width="3.6" height="13" rx="1.8"/></svg>';
const stationsWord = n => (n % 10 === 1 && n % 100 !== 11) ? 'stacija' : 'stacijas';

function updateStationPickerSelection() {
    const list = document.getElementById('stationPickerList');
    if (!list) return;
    const next = list.querySelector(`[data-station-index="${currentIndex}"]`);
    const previous = list.querySelector('.is-current');
    if (previous === next) return;
    for (const [button, selected] of [[previous, false], [next, true]]) {
        if (!button) continue;
        button.classList.toggle('is-current', selected);
        button.setAttribute('aria-current', String(selected));
        const mark = button.querySelector('.station-play-mark');   // a GTA wheel slot has none
        if (mark) mark.innerHTML = selected ? STATION_SELECTED_ICON : STATION_PLAY_ICON;
    }
    window.rgGta?.mid(list);
    syncPickerTrack();
}

function syncPickerTrack() {
    const list = document.getElementById('stationPickerList');
    if (!list || stationPickerQuery || !['record','ehr'].includes(stationPickerSource)) return;
    const label = document.querySelector('#stationPickerList .station-tile.is-current .station-song');
    if (!label) return;
    const song = document.getElementById('npTitle')?.textContent?.trim() || '';
    if (label.textContent !== song) label.textContent = song;
}
function renderStationPickerList() {
    const list = document.getElementById('stationPickerList');
    if (!list) return;
    const key = stationPickerSource + '|' + normalizeStationText(stationPickerQuery) + (stationPickerSource === 'world' ? '|' + worldRevision + '|' + worldExpand
        : stationPickerSource === 'featured' ? '|' + discoveryRevision
        : stationPickerSource === 'favorites' ? '|' + recentKeys().join(',') : stationPickerSource === 'popular' ? '|' + (popularNames ? popularNames.length : -1) : '');
    if (list.__catalogue === stationsList && list.__filter === key) {
        updateStationPickerSelection();
        updateStationFavorites();
        // Reopening a cached EHR tab after its timer expired must restart updates.
        if (stationPickerSource === 'ehr' && !stationPickerQuery && !ehrNowTimer) refreshEhrNow();
        if (stationPickerSource === 'air' && !stationPickerQuery && !airTimer) refreshAir();
        return;
    }
    if (stationPickerSource === 'air' && !stationPickerQuery) { list.__catalogue = stationsList; list.__filter = key; list.dataset.mode = 'grid'; paintAir(list, true); if (!airTimer) refreshAir(); return; }
    // Pasaules filtri ritinās kopā ar stacijām (aiziet uz augšu), nevis aizņem
    // pusi saraksta augstuma; pirms pārzīmēšanas tos izceļ ārā, pēc — ieliek atpakaļ.
    const worldControls = document.getElementById('worldStationControls');
    if (worldControls && list.contains(worldControls)) list.before(worldControls);
    const placeWorldControls = () => { if (stationPickerSource === 'world' && worldControls) list.prepend(worldControls); };
    const scrollTop = list.scrollTop;
    list.__favorites = null;
    list.__catalogue = stationsList;
    list.__filter = key;
    const items = stationPickerItems();
    list.dataset.mode = 'grid';
    if (stationPickerSource === 'world' && worldLoading) { list.innerHTML = '<div class="station-picker-empty" role="status">Ielādē stacijas…</div>'; placeWorldControls(); return; }
    const worldSearch = stationPickerQuery.trim() && stationPickerSource !== 'world'
        ? `<button type="button" class="station-search-world" data-search-world><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-9 9h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z"/></svg><span>Meklēt „${escapeHtml(stationPickerQuery.trim())}” visā pasaulē</span><b aria-hidden="true">↗</b></button>` : '';
    const sections = !stationPickerQuery.trim() && (stationPickerSource === 'favorites' || (stationPickerSource === 'world' && !worldError));
    if (stationPickerSource === 'popular') loadPopular();
    if (!items.length && !(sections && stationPickerSource === 'favorites')) {
        const retry = stationPickerSource === 'world' && worldError ? '<button type="button" class="station-search-world" data-world-retry>↻ <span>Mēģināt vēlreiz</span></button>' : '';
        const empty = stationPickerSource === 'world' && worldError ? worldError
            : stationPickerSource === 'popular' && !stationPickerQuery.trim() ? (popularFailed ? 'Populārās stacijas pašlaik neizdevās ielādēt. Mēģināsim vēlreiz pēc brīža.' : popularNames ? 'Pēdējās 30 dienās RG vēl nav klausījies radio.' : 'Ielādē populārākās…')
            : stationPickerSource === 'world' ? (worldHasNext ? 'Šajā lapā tādu nav, pāršķir tālāk.' : 'Tādu staciju nav.') : 'Mūsu sarakstā tādas nav.';
        const local = stationPickerSource === 'popular' && !stationPickerQuery.trim() && (popularNames || popularFailed)
            ? '<button type="button" class="station-search-world" data-open-local>Atvērt Latvijas stacijas</button>' : '';
        list.innerHTML = '<div class="station-picker-empty" role="status">' + escapeHtml(empty) + '</div>' + retry + worldSearch + local;
        placeWorldControls();
        return;
    }
    const discovery = stationPickerSource === 'featured' && !stationPickerQuery;
    const ehrView = stationPickerSource === 'ehr' && !stationPickerQuery;
    list.dataset.mode = discovery ? 'discovery' : ehrView ? 'ehr' : 'grid';
    // GTA: the games and the chosen game's station wheel (js/radio-wheel.js) instead of tiles; a search shows tiles as usual.
    if (stationPickerSource === 'gta' && !stationPickerQuery && window.rgGta) { list.dataset.mode = 'gta'; window.rgGta.render(list, gtaGames, GTA_BASE, stationsList, () => currentIndex, returnGtaGame); returnGtaGame = false; return; }
    if (discovery) void checkDiscoveryStations();
    const head = stationPickerSource === 'popular' && !stationPickerQuery
        ? '<div class="station-period">RG kopējais tops pēdējās 30 dienās</div>' : '';
    const rows = list => list.map(({ station, index }) => stationRowHTML(station, index)).join('');
    const body = sections ? (stationPickerSource === 'favorites' ? favoritesSectionsHTML(items) : worldListHTML(items))
        : head + (discovery ? discoveryOverviewHTML() + '<div class="discovery-featured-row">' : '') + rows(items) + (discovery ? '</div>' : '');
    list.innerHTML = body + worldSearch;
    syncPickerTrack();
    placeWorldControls();
    updateStationFavorites();
    list.scrollTop = scrollTop;
    if (ehrView) { paintEhrNow(); if (!ehrNowTimer) refreshEhrNow(); }
}

const STATION_OFFLINE_NOTE = '<b class="station-offline-note">Pēdējoreiz nesasniedzama</b>';
const stationInitials = station => (station.title || 'RG').trim().split(/\s+/).slice(0,2).map(part => Array.from(part)[0]).join('').toLocaleUpperCase('lv');
// One station row, the same in every list (favourites, catalogues, the world, a search)
function stationRowHTML(station, index, time = '') {
    const isCurrent = index === currentIndex;
    const title = escapeHtml(station.title || 'Radio');
    // EHR's channels: the song playing now under the name (ehr.fm's list, paintEhrNow), its group until it comes
    const description = station.ehr ? escapeHtml(station.ehr.description || station.ehr.category || 'EHR')
        : escapeHtml(station.group === 'latvija' && (!station.tooltip || station.tooltip === 'Radio Record')
        ? 'Latvijas radio' : (station.tooltip || 'Radio Record'));
    const localName = stationPickerSource === 'latvija' && !stationPickerQuery && !station.ehr;
    const initials = stationInitials(station);
    const offline = radioHealth.status(stationStreamUrl(station)) === 'fail';
    return `<div class="station-entry"><button class="station-tile${station.group === 'latvija' ? ' station-lv' : station.group === 'world' ? ' station-world' : ''}${isCurrent ? ' is-current' : ''}${offline ? ' is-offline' : ''}"
        type="button" style="--st-c:${stationCardColor(station)}" data-station-index="${index}" aria-label="Atskaņot ${title}" aria-description="${description}" aria-current="${isCurrent ? 'true' : 'false'}">
        <span class="station-logo-wrap">
            <span class="station-initials" aria-hidden="true">${escapeHtml(initials)}</span>
            <img class="station-logo" ${stationLogoAttrs(station)} alt="" width="44" height="44" loading="lazy" decoding="async" fetchpriority="low">
        </span>
        <span class="station-copy${localName && !offline ? ' local-name' : ''}"><strong><span class="station-name">${title}</span>${time ? '<time class="station-last">' + escapeHtml(time) + '</time>' : ''}</strong><small${station.ehr ? ` data-ehr-now="${escapeHtml(station.ehr.mount)}"` : ''}>${offline ? STATION_OFFLINE_NOTE : ''}${station.group === 'world' ? countryFlag(station.country) : ''}${description}</small><span class="station-song"></span></span>
        <span class="station-play-mark" aria-hidden="true">${isCurrent ? STATION_SELECTED_ICON : STATION_PLAY_ICON}</span>
    </button><button type="button" class="station-favorite" data-favorite-index="${index}" aria-pressed="false" aria-label="Pievienot favorītiem ${title}">${HEART}</button></div>`;
}
function stationGroupHTML(title, icon, inner, count, more, cls) {
    return `<section class="station-group${cls ? ' ' + cls : ''}"><div class="station-group-head">${icon ? `<span class="station-group-ic" aria-hidden="true">${icon}</span>` : ''}<strong>${escapeHtml(title)}</strong>${count != null ? `<span class="station-group-n">${count} ${stationsWord(count)}</span>` : ''}${more || ''}</div>${inner}</section>`;
}
const GROUP_ICON = {
    heart: HEART,
    recent: '<svg viewBox="0 0 24 24"><path d="M12 4a8 8 0 1 0 8 8h-2a6 6 0 1 1-1.8-4.3L14 10h6V4l-2.3 2.3A8 8 0 0 0 12 4Zm-1 4v5l4.2 2.5.8-1.3-3.5-2.1V8Z"/></svg>',
    globe: '<svg viewBox="0 0 24 24"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm6.9 6h-3a15.6 15.6 0 0 0-1.4-3.6A8 8 0 0 1 18.9 8ZM12 4c.8 1.2 1.5 2.5 1.9 4h-3.8c.4-1.5 1.1-2.8 1.9-4ZM4.3 14a8.2 8.2 0 0 1 0-4h3.4a16.5 16.5 0 0 0 0 4H4.3Zm.8 2h3a15.6 15.6 0 0 0 1.4 3.6A8 8 0 0 1 5.1 16Zm3-8h-3a8 8 0 0 1 4.4-3.6C8.9 5.5 8.4 6.7 8.1 8ZM12 20c-.8-1.2-1.5-2.5-1.9-4h3.8c-.4 1.5-1.1 2.8-1.9 4Zm2.3-6H9.7a14.7 14.7 0 0 1 0-4h4.6a14.7 14.7 0 0 1 0 4Zm.2 5.6c.6-1.1 1.1-2.3 1.4-3.6h3a8 8 0 0 1-4.4 3.6Zm1.8-5.6a16.5 16.5 0 0 0 0-4h3.4a8.2 8.2 0 0 1 0 4h-3.4Z"/></svg>',
    note: '<svg viewBox="0 0 24 24"><path d="M12 3v10.6A4 4 0 1 0 14 17V7h4V3h-6Z"/></svg>',
    fire: '<svg viewBox="0 0 24 24"><path d="M13.5 2s.7 2.6.7 4.7c0 2-1.3 3.6-3.3 3.6S7.6 8.7 7.6 6.7l.1-.4A9.6 9.6 0 0 0 5 13a7 7 0 0 0 14 0c0-4.5-2.3-8.5-5.5-11Z"/></svg>',
    trend: '<svg viewBox="0 0 24 24"><path d="M15 6h6v6h-2V9.4l-5.6 5.6-4-4L4.4 16 3 14.6 9.4 8.2l4 4L17.6 8H15V6Z"/></svg>',
    gem: '<svg viewBox="0 0 24 24"><path d="M7 3h10l4 6-9 12L3 9l4-6Zm1.1 2L6 8h3.4l1.2-3H8.1Zm4.6 0 1.2 3H17.3l-2-3h-2.6ZM12 5.8 11.1 8h1.8L12 5.8ZM6.2 10l4 5.4L8.9 10H6.2Zm4.8 0 1 4.6 1-4.6h-2Zm4.1 0-1.3 5.4 4-5.4h-2.7Z"/></svg>'
};
function stationIndexByKey(key) { return stationsList.findIndex(s => s && s.group !== 'separator' && radioStationKey(s) === key); }
function favoritesSectionsHTML(favs) {
    const shown = new Set(favs.map(x => x.index)), entry = index => ({ station: stationsList[index], index });
    const rows = list => list.map(({ station, index }) => stationRowHTML(station, index)).join('');
    const recent = recentKeys().map(stationIndexByKey).filter(i => i >= 0 && !shown.has(i)).slice(0, 8).map(entry);
    recent.forEach(x => shown.add(x.index));
    const times = recentTimes(), profile = window.__mkUnifiedMedia?.getSession?.();
    const historyRows = recent.map(({station,index}) => {
        const stamp = times[radioStationKey(station)];
        const label = Number.isFinite(stamp) ? new Date(stamp).toLocaleTimeString('lv-LV',{hour:'2-digit',minute:'2-digit'}) : '';
        return stationRowHTML(station,index,label);
    }).join('');
    return stationGroupHTML(profile?.name ? profile.name.split(' ')[0] + ', tavas stacijas' : 'Tavas stacijas', GROUP_ICON.heart, favs.length ? rows(favs) : '<p class="station-group-empty">Nospied sirdi pie stacijas, un tā būs šeit.</p>', favs.length)
        + (recent.length ? stationGroupHTML('Nesen klausītās šajā ierīcē', GROUP_ICON.recent, historyRows) : '');
}
// "Mums varētu patikt": the genres of what RG plays most (the shared history, by station name) as the tops know
// them, and the tops' stations in those genres that RG has not played. Worked out here from the one tops file.
function topsForUs() {
    if (!worldTops || !popularNames || !popularNames.length) return null;
    const all = new Map(), played = new Set(popularNames.slice(0, 20)), tags = new Map();
    worldTops.tops.forEach(t => t.items.forEach(s => all.set(s.catalogKey, s)));
    const tagsOf = s => String(s.tags || '').split(',').map(t => t.trim()).filter(Boolean);
    all.forEach(s => { if (played.has(normalizeStationText(s.title))) tagsOf(s).forEach(t => tags.set(t, (tags.get(t) || 0) + 1)); });
    const why = [...tags.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(e => e[0]);
    const items = [...all.values()].filter(s => !played.has(normalizeStationText(s.title)) && tagsOf(s).some(t => why.includes(t))).slice(0, 20);
    return items.length >= 4 ? { id: 'foryou', items, why } : null;
}
function worldTopsHTML(items) {
    // a station RG has in its own list is shown as that one (installWorldStations: the same stream, or in Latvia the same name)
    const at = new Map();
    items.forEach(it => {
        at.set(radioStationKey(it.station), it);
        [it.station.stream_320, it.station.stream_128, it.station.stream_hls].forEach(u => { if (u) at.set(u, it); });
        if (it.station.group === 'latvija') at.set('lv ' + normalizeStationText(it.station.title), it);
    });
    const entry = s => at.get(s.catalogKey) || at.get(stationStreamUrl(s)) || (s.country === 'LV' ? at.get('lv ' + normalizeStationText(s.title)) : null);
    let tops = worldTops.tops.filter(t => !/^[cg]:/.test(t.id));   // a country's or a genre's top opens from its chip
    const us = topsForUs();
    if (us) tops = [us, ...tops];
    const country = code => code === 'US' ? 'ASV' : (worldCountries?.find(c => c.code === code)?.name || (() => { try { return new Intl.DisplayNames(['lv'], { type: 'region' }).of(code); } catch (_) { return code; } })());
    const title = id => id.startsWith('c:') ? country(id.slice(2)) : id.startsWith('g:') ? (DISCOVERY_GENRE_NAMES[id.slice(2)] || id.charAt(2).toUpperCase() + id.slice(3)) : (TOP_NAMES[id] || id);
    const icon = id => id.startsWith('c:') ? `<span class="station-group-flag">${countryFlag(id.slice(2))}</span>` : id === 'lv' ? `<span class="station-group-flag">${countryFlag('LV')}</span>` : id.startsWith('g:') ? GROUP_ICON.note
        : ({ hot: GROUP_ICON.fire, rising: GROUP_ICON.trend, loved: GROUP_ICON.heart, gems: GROUP_ICON.gem, foryou: GROUP_ICON.recent })[id] || GROUP_ICON.globe;
    // in the top's own order, no numbers (the user); a station this browser could not play is passed over for the next
    const rows = (top, n) => top.items.map(entry).filter(Boolean).slice(0, n).map(it => stationRowHTML(it.station, it.index)).join('');
    const note = top => top.why ? `<p class="station-group-note">Pēc tā, ko RG klausās: ${escapeHtml(top.why.map(t => DISCOVERY_GENRE_NAMES[t] || t).join(', '))}</p>` : '';
    const more = top => top.items.length > TOP_COL ? `<button type="button" class="station-group-more" data-group-more="${escapeHtml(top.id)}">Skatīt visas ›</button>` : '';
    const open = worldExpand && [...(us ? [us] : []), ...worldTops.tops].find(t => t.id === worldExpand);
    if (open) return stationGroupHTML(title(open.id), icon(open.id), note(open) + rows(open, 20), null, '<button type="button" class="station-group-more" data-group-back>‹ Visi topi</button>');
    // The first screen (the user's layout, in RG's own tiles and tones): three tops side by side, four stations each;
    // under them Latvia's top across two columns and, beside it, the genres as chips that open their tops; then
    // what RG might like, the less known ones, and the countries as chips. Each top is one column of the list's own grid.
    const by = id => tops.find(t => t.id === id), col = (top, cls) => top ? stationGroupHTML(title(top.id), icon(top.id), note(top) + rows(top, TOP_COL), null, more(top), cls || 'top-col') : '';
    const chips = prefix => worldTops.tops.filter(t => t.id.startsWith(prefix)).map(t => `<button type="button" class="top-chip" data-group-more="${escapeHtml(t.id)}">${prefix === 'c:' ? countryFlag(t.id.slice(2)) : ''}<span>${escapeHtml(title(t.id))}</span></button>`).join('');
    const chipHead = (text, ic) => `<div class="station-group-head"><span class="station-group-ic" aria-hidden="true">${ic}</span><strong>${text}</strong></div>`;
    const chipCol = (text, ic, html) => html ? `<section class="station-group top-col">${chipHead(text, ic)}<div class="top-chip-row">${html}</div></section>` : '';
    return col(by('hot')) + col(by('rising')) + col(by('loved'))
        + col(by('lv'), 'top-wide') + chipCol('Pēc žanra', GROUP_ICON.note, chips('g:'))
        + col(by('foryou')) + col(by('gems')) + chipCol('Pēc valsts', GROUP_ICON.globe, chips('c:'));
}
function worldListHTML(items) {
    if (worldTopsMode() && worldTops) return worldTopsHTML(items);
    const country = worldCountry && (worldCountry === 'US' ? 'ASV' : (worldCountries?.find(c => c.code === worldCountry)?.name || worldCountry));
    const genre = worldGenre && (WORLD_GENRES.find(([v]) => v === worldGenre)?.[1] || DISCOVERY_GENRE_NAMES[worldGenre] || worldGenre);
    const icon = worldCountry ? `<span class="station-group-flag">${countryFlag(worldCountry)}</span>` : genre && !worldRegion ? GROUP_ICON.note : GROUP_ICON.globe;
    // a region's countries as chips, the biggest first: one press narrows the list to that country
    const chips = worldRegion && !worldCountry ? (worldCountries || []).filter(c => REGION_OF[c.code] === worldRegion).sort((a, b) => b.count - a.count).slice(0, 14)
        .map(c => `<button type="button" class="top-chip" data-wcountry="${c.code}">${countryFlag(c.code)}<span>${escapeHtml(c.name)}</span></button>`).join('') : '';
    return stationGroupHTML([country || worldRegion, genre].filter(Boolean).join(', ') || 'Visas stacijas', icon,
        (chips ? `<div class="top-chip-row">${chips}</div>` : '') + items.map(({ station, index }) => stationRowHTML(station, index)).join(''));
}

// "Tagad ēterā": what every station of ours plays now, with the song's cover. Record and EHR publish their own
// lists; the other stations only say it inside the stream, which RG Music's server reads for us (radio.py there).
const RG_MUSIC_API = 'https://music.rgapp.page';
const airSongs = new Map();   // station key -> [title, artist, cover, when it was last heard of]
let airTimer = 0, airLoaded = 0;
const airCover = url => /^https:/.test(url || '') && !/fallback\.png/.test(url) ? url : '';
const largeCover = url => airCover(url).replace('/250x250-', '/500x500-');
function airGroups() {
    const groups = [['Latvija', []], ['EHR', []], ['Radio Record', []]];
    stationsList.forEach((station, index) => {
        if (!station || !airSongs.has(radioStationKey(station))) return;
        groups[station.ehr ? 1 : station.group === 'latvija' ? 0 : 2][1].push({ station, index });
    });
    const reach = x => lvDailyReach.get(normalizeStationText(x.station.title)) || 0;
    groups[0][1].sort((a, b) => reach(b) - reach(a));
    return groups;
}
function airRowHTML({ station, index }) {
    const [title, artist, cover] = airSongs.get(radioStationKey(station)), name = escapeHtml(station.title), current = index === currentIndex;
    const logo = stationLogoAttrs(station), art = cover ? `src="${escapeHtml(cover)}" data-fallback="${escapeHtml(stationLogoUrl(station))}" onerror="stationLogoFailed(this)"` : logo;
    return `<div class="station-entry"><button class="station-tile${current ? ' is-current' : ''}" type="button" data-station-index="${index}" aria-label="Atskaņot ${name}: ${escapeHtml(artist)}, ${escapeHtml(title)}" aria-current="${current}">
        <span class="station-logo-wrap"><span class="station-initials" aria-hidden="true">${escapeHtml(stationInitials(station))}</span><img class="station-logo${cover ? ' air-art' : ''}" ${art} alt="" width="64" height="64" loading="lazy" decoding="async"></span>
        <span class="station-copy"><strong><span class="station-name">${escapeHtml(title)}</span></strong><small>${escapeHtml(artist)}</small><span class="air-station"><img ${logo} alt="" width="20" height="20" loading="lazy" decoding="async">${name}</span></span>
    </button><button type="button" class="station-favorite" data-favorite-index="${index}" aria-pressed="false" aria-label="Pievienot favorītiem ${name}">${HEART}</button></div>`;
}
// A song on the screen changes in its own row: new words, and the new cover once it has loaded. Rows are never
// drawn again, only added and taken away, so nothing blinks while one looks at the list.
function updateAirRow(entry, row) {
    const next = document.createElement('div');   // read the new row's words and picture from the same HTML
    next.innerHTML = airRowHTML(row);
    for (const part of ['.station-name', 'small']) {
        const old = entry.querySelector(part), text = next.querySelector(part).textContent;
        if (old.textContent !== text) old.textContent = text;
    }
    entry.querySelector('.station-tile').setAttribute('aria-label', next.querySelector('.station-tile').getAttribute('aria-label'));
    const img = entry.querySelector('.station-logo'), fresh = next.querySelector('.station-logo'), src = fresh.getAttribute('src');
    if ((entry.__art || img.getAttribute('src')) === src) return;
    entry.__art = src;
    const show = () => { if (entry.__art === src) img.replaceWith(fresh); };
    fresh.loading = 'eager';
    fresh.decode().then(show, () => { stationLogoFailed(fresh); show(); });
}
function paintAir(list, whole) {
    const groups = airGroups().filter(g => g[1].length);
    if (!groups.length) {
        list.innerHTML = '<div class="station-picker-empty" role="status">' + (airLoaded >= 3 ? 'Dziesmu sarakstus pašlaik neizdevās ielādēt. Mēģināsim vēlreiz pēc brīža.' : 'Ielādē, kas skan…') + '</div>';
        return;
    }
    const html = (name, items) => stationGroupHTML(name, '', items.map(airRowHTML).join(''));
    if (whole || !list.querySelector('.station-group')) list.innerHTML = groups.map(([name, items]) => html(name, items)).join('');
    else {
        const make = text => { const box = document.createElement('div'); box.innerHTML = text; return box.firstElementChild; };
        const old = new Map([...list.children].map(section => [section.querySelector('strong').textContent, section]));
        let at = list.firstElementChild;
        const place = (parent, node, before) => { if (node === before) return before.nextElementSibling; parent.insertBefore(node, before); return before; };
        for (const [name, items] of groups) {
            const section = old.get(name);
            old.delete(name);
            at = place(list, section || make(html(name, items)), at);
            if (!section) continue;
            const rows = new Map([...section.querySelectorAll('.station-entry')].map(entry => [Number(entry.querySelector('[data-station-index]').dataset.stationIndex), entry]));
            for (const [index, entry] of rows) if (!items.some(row => row.index === index)) entry.remove();
            let next = section.querySelector('.station-group-head').nextElementSibling;
            for (const row of items) {
                const entry = rows.get(row.index);
                next = place(section, entry || make(airRowHTML(row)), next);
                if (entry) updateAirRow(entry, row);
            }
        }
        old.forEach(section => section.remove());
    }
    list.__favorites = null;
    updateStationFavorites();
}
function refreshAir() {
    clearTimeout(airTimer); airTimer = 0;
    const list = document.getElementById('stationPickerList');
    const shown = () => stationPickerSource === 'air' && !stationPickerQuery && document.getElementById('stationOverlay')?.style.display === 'grid';
    if (!shown()) return;
    airTimer = setTimeout(refreshAir, 30000);
    if (document.hidden) return;
    airLoaded = 0;
    const load = (url, stations, read) => fetchRadioJson(url).then(json => {
        const found = read(json);
        stations.forEach(st => {
            const song = found(st), key = radioStationKey(st);
            // while the server still looks for a new song's cover, the last song stays: one change, not two
            if (song && song[0] && !(json.busy && !song[2] && airSongs.has(key))) airSongs.set(key, [String(song[0]), String(song[1] || ''), airCover(song[2]), Date.now()]);
        });
        return json.busy;
    }).catch(() => {}).then(busy => {
        // A jingle or one lost answer does not take a row away; two minutes without a song (or without the server) do.
        if (!busy) stations.forEach(st => { const key = radioStationKey(st); if (Date.now() - airSongs.get(key)?.[3] > 120000) airSongs.delete(key); });
        airLoaded++;
        if (shown()) paintAir(list);
    });
    const all = stationsList.filter(s => s && s.group !== 'separator' && s.group !== 'world' && s.group !== 'gta');
    void ensureRRPrefixMap().then(ids => load(RR_NOW_URL, all.filter(s => s.group !== 'latvija'), json => {
        const tracks = new Map(parseNowList(json).map(x => [String(x.id ?? x.station_id), x.track]));
        return st => { const t = tracks.get(String(st.id || ids[deriveRRPrefix(st)])); return t && [t.song || t.title, t.artist, t.image200 || t.image100]; };
    }));
    load('https://www.ehr.fm/api/channels/now_playing_all', all.filter(s => s.ehr), json => st => { const t = json?.[st.ehr.mount]?.[0]; return t && [t.name, t.artist, t.image_thumb_url || t.image_url]; });
    load(RG_MUSIC_API + '/now', all.filter(s => s.group === 'latvija' && !s.ehr), json => {
        if (json.busy) { clearTimeout(airTimer); airTimer = setTimeout(refreshAir, 4000); }   // it is still reading the stations
        return st => { const t = json.songs[st.title]; return t && [t[1], t[0], t[2]]; };
    });
}
// The cover of a song whose station sends only its name. Asked once a song; '' when nobody knows it.
let coverAsked = '', coverFound = null;
function songCover(artist, title) {
    const key = artist + '|' + title;
    if (key !== coverAsked) {
        coverAsked = key;
        coverFound = fetchRadioJson(RG_MUSIC_API + '/art?a=' + encodeURIComponent(artist) + '&t=' + encodeURIComponent(title))
            .then(json => largeCover(json.cover)).catch(() => '');
    }
    return coverFound;
}

// EHR tab: the song playing on each channel, from ehr.fm's public list (CORS *), every 30 s while shown.
let ehrNowTimer = 0, ehrNowSongs = null;
function paintEhrNow() {
    if (!ehrNowSongs) return;
    document.querySelectorAll('#stationPickerList [data-ehr-now]').forEach(el => {
        const song = (ehrNowSongs[el.dataset.ehrNow] || [])[0];
        if (!song?.name) return;
        const text = song.artist ? `${song.name} – ${song.artist}` : song.name;
        if (el.textContent !== text) el.textContent = text;
    });
}
function refreshEhrNow() {
    clearTimeout(ehrNowTimer); ehrNowTimer = 0;
    if (stationPickerSource !== 'ehr' || stationPickerQuery || document.getElementById('stationOverlay')?.style.display !== 'grid') return;
    ehrNowTimer = setTimeout(refreshEhrNow, 30000);
    if (document.hidden) return;
    fetch('https://www.ehr.fm/api/channels/now_playing_all', { cache: 'no-store' })
        .then(response => response.ok ? response.json() : null)
        .then(songs => { if (songs && typeof songs === 'object') { ehrNowSongs = songs; paintEhrNow(); } })
        .catch(() => {});
}

function renderStationOverlay() {
    const overlay = document.getElementById('stationOverlay');
    if (!overlay || overlay.style.display !== 'grid') return;
    const recordCount = stationsList.filter(s => s && s.group !== 'latvija' && s.group !== 'world' && s.group !== 'gta' && s.group !== 'separator').length;
    const latviaCount = stationsList.filter(s => s && s.group === 'latvija' && !s.ehr).length;
    const ehrCount = stationsList.filter(s => s && s.ehr).length;
    overlay.setAttribute?.('data-station-view', stationPickerSource);
    syncWorldPicker();
    if (overlay.querySelector('#stationPickerList')) {
        overlay.querySelector('[data-station-source="record"] span').textContent = recordCount;
        overlay.querySelector('[data-station-source="latvija"] span').textContent = latviaCount;
        overlay.querySelector('[data-station-source="ehr"] span').textContent = ehrCount;
        renderStationPickerList();
        return;
    }
    overlay.innerHTML = `
        <div class="station-picker-head">
            <div class="station-picker-title"><strong>Stacijas</strong><span>Izvēle neaizver sarakstu</span></div>
            <div class="station-picker-search">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m21 21-4.35-4.35M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z"/></svg>
                <input id="stationPickerSearch" type="search" aria-label="Meklēt staciju" placeholder="Meklēt" value="${escapeHtml(stationPickerQuery)}" autocomplete="off">
                <button class="station-clear" type="button" aria-label="Notīrīt meklējumu">×</button>
            </div>
            <button class="station-picker-close" type="button" aria-label="Aizvērt stacijas"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>
        </div>
        <div class="station-picker-tabs" role="tablist" aria-label="Staciju avots">
            <button type="button" data-station-source="favorites" role="tab" aria-selected="${stationPickerSource === 'favorites'}"><svg class="station-tab-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.1 10.8 19C6.3 14.9 3.4 12.3 3.4 9a4.6 4.6 0 0 1 4.7-4.7c1.5 0 2.9.7 3.9 1.8 1-1.1 2.4-1.8 3.9-1.8A4.6 4.6 0 0 1 20.6 9c0 3.3-2.9 5.9-7.4 10L12 20.1Z"/></svg>Favorīti <span>0</span></button>
            <button type="button" data-station-source="popular" role="tab" aria-selected="${stationPickerSource === 'popular'}"><svg class="station-tab-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 2s.7 2.6.7 4.7c0 2-1.3 3.6-3.3 3.6S7.6 8.7 7.6 6.7l.1-.4A9.6 9.6 0 0 0 5 13a7 7 0 0 0 14 0c0-4.5-2.3-8.5-5.5-11Z"/></svg>Populārākās</button>
            <button type="button" data-station-source="air" role="tab" aria-selected="${stationPickerSource === 'air'}"><svg class="station-tab-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v10.6A4 4 0 1 0 14 17V7h4V3h-6Z"/></svg>Tagad ēterā</button>
            <button type="button" data-station-source="latvija" role="tab" aria-selected="${stationPickerSource === 'latvija'}"
                class="${stationPickerSource === 'latvija' ? 'active' : ''}">Latvija <span>${latviaCount}</span></button>
            <button type="button" data-station-source="ehr" role="tab" aria-selected="${stationPickerSource === 'ehr'}"
                class="${stationPickerSource === 'ehr' ? 'active' : ''}">EHR <span>${ehrCount}</span></button>
            <button type="button" data-station-source="record" role="tab" aria-selected="${stationPickerSource === 'record'}"
                class="${stationPickerSource === 'record' ? 'active' : ''}">Radio Record <span>${recordCount}</span></button>
            <button type="button" data-station-source="world" role="tab" aria-selected="false">Pasaule <span></span></button>
            ${gtaStations.length ? `<button type="button" data-station-source="gta" role="tab" aria-selected="${stationPickerSource === 'gta'}"
                class="${stationPickerSource === 'gta' ? 'active' : ''}">GTA <span>${gtaStations.length}</span></button>` : ''}

        </div>
        <div id="worldStationControls" class="world-station-controls" hidden></div>
        <div class="station-picker-list" id="stationPickerList"></div>`;
    // one compact row (the user): the tabs, then the search as an M3 field taking the rest; no title row, no close
    // button (Escape, a click outside or the station button close it)
    const tabsRow = overlay.querySelector('.station-picker-tabs'), searchField = overlay.querySelector('.station-picker-search');
    if (tabsRow && searchField) tabsRow.appendChild(searchField);
    overlay.querySelector('.station-picker-close')?.addEventListener('click', () => toggleMenu(false));
    paintWorldCount();
    loadWorldCatalog().then(api => api.stats()).then(stats => { worldStats = stats; paintWorldCount(); try { localStorage.setItem('rg_world_stats_v1', JSON.stringify({ stations: stats.stations, countries: stats.countries })); } catch (_) {} }).catch(() => {});
    overlay.querySelectorAll('[data-station-source]').forEach(button => {
        button.addEventListener('click', () => {
            clearTimeout(stationPickerSearchTimer);
            if(button.dataset.stationSource==='favorites'&&!window.__mkUnifiedMedia?.getSession()){window.__mkUnifiedMedia?.open();return;}
            stationPickerSource = ['latvija','ehr','gta','favorites','featured','world','popular','air'].includes(button.dataset.stationSource) ? button.dataset.stationSource : 'record';
            // A search that made sense for one catalogue often produces an
            // apparently broken empty state in the other one. Source switches
            // should start from the complete station list.
            stationPickerQuery = '';
            const search = overlay.querySelector('#stationPickerSearch');
            if (search) search.value = '';
            overlay.querySelectorAll('[data-station-source]').forEach(item => {
                const active = item.dataset.stationSource === stationPickerSource;
                item.classList.toggle('active', active);
                item.setAttribute('aria-selected', active ? 'true' : 'false');
            });
            overlay.setAttribute('data-station-view', stationPickerSource);
            syncWorldPicker();
            if (stationPickerSource === 'world') { worldOffset = 0; void loadWorldPage(); }
            else { ++worldRequest; worldLoading = false; if (stationPickerSource === 'featured') void loadFeaturedStations(); }
            renderStationPickerList();
            overlay.querySelector('#stationPickerList').scrollTop = 0;
        });
    });
    const clearSearch = () => {
        const field = overlay.querySelector('#stationPickerSearch');
        field.value = ''; field.dispatchEvent(new Event('input',{bubbles:true})); field.focus();
    };
    overlay.querySelector('.station-clear')?.addEventListener('click', clearSearch);
    overlay.querySelector('#stationPickerSearch')?.addEventListener('keydown', event => {
        if (event.key === 'Escape' && event.target.value) {
            event.stopPropagation(); event.preventDefault(); clearSearch();
        }
    });
    overlay.querySelector('#stationPickerSearch')?.addEventListener('input', event => {
        clearTimeout(stationPickerSearchTimer);
        const list = overlay.querySelector('#stationPickerList');
        if (!stationPickerQuery) stationReturnScroll = list.scrollTop;
        stationPickerQuery = event.target.value.trim();
        stationPickerSearchTimer = setTimeout(() => {
            if (overlay.style.display !== 'grid') return;
            if (stationPickerSource === 'world') { worldOffset = 0; void loadWorldPage(); return; }
            returnGtaGame = stationPickerSource === 'gta' && !stationPickerQuery;
            renderStationPickerList();
            list.scrollTop = stationPickerQuery ? 0 : stationReturnScroll;
        }, stationPickerSource === 'world' ? 350 : 80);
    });
    enableDiscoveryDrag(overlay.querySelector('#stationPickerList'));
    // Uzbraucot uz stacijas, pārlūks jau atver savienojumu ar tās serveri (DNS+TLS),
    // tāpēc pēc klikšķa skaņa sākas ātrāk. Viena <link> katram serverim.
    const preconnected = new Set();
    overlay.querySelector('#stationPickerList')?.addEventListener('pointerover', event => {
        const tile = event.target.closest('[data-station-index],[data-discovery-play]');
        if (!tile) return;
        const key = tile.dataset.discoveryPlay;
        const station = key ? (stationsList.find(s => s && radioStationKey(s) === key) || discoveryVerified.find(s => s.catalogKey === key) || discoveryStations.find(s => radioStationKey(s) === key))
            : stationsList[Number(tile.dataset.stationIndex)];
        let origin = ''; try { origin = new URL(stationStreamUrl(station)).origin; } catch (_) {}
        if (!origin || preconnected.has(origin) || preconnected.size > 40) return;
        preconnected.add(origin);
        const link = document.createElement('link'); link.rel = 'preconnect'; link.href = origin; link.crossOrigin = 'anonymous';
        document.head.appendChild(link);
    });
    overlay.querySelector('#stationPickerList')?.addEventListener('click', event => {
        if (event.target.closest('[data-open-local]')) {
            overlay.querySelector('[data-station-source="latvija"]').click();
            overlay.querySelector('[data-station-source="latvija"]').focus(); return;
        }
        const scroll = event.target.closest('[data-discovery-scroll]');
        if (scroll) { scroll.parentElement.querySelector('.discovery-rail-content').scrollBy({left:Number(scroll.dataset.discoveryScroll)*320, behavior:'smooth'}); return; }
        const shortcut = event.target.closest('[data-discovery-country],[data-discovery-genre],[data-discovery-all],[data-discovery-countries]');
        if (shortcut) {
            worldRegion = ''; worldCountry = shortcut.dataset.discoveryCountry || ''; worldGenre = shortcut.dataset.discoveryGenre || ''; worldQuality = 0;
            overlay.querySelector('[data-station-source="world"]').click();
            if (shortcut.hasAttribute('data-discovery-countries')) overlay.querySelector('.world-country-picker').open = true;
            return;
        }
        const more = event.target.closest('[data-group-more]'), inCountry = event.target.closest('[data-wcountry]');
        if (more) { worldExpand = more.dataset.groupMore; renderStationPickerList(); return; }
        if (inCountry) { worldCountry = inCountry.dataset.wcountry; worldOffset = 0; void loadWorldPage(); return; }
        if (event.target.closest('[data-group-back]')) { worldExpand = ''; renderStationPickerList(); return; }
        if (event.target.closest('[data-world-retry]')) {
            worldFavoriteAttempts.clear(); failedStationLogos.clear();
            ensureWorldFavorites(window.__mkUnifiedMedia?.getRadio()?.favorites || []); void loadWorldPage();
            return;
        }
        if (event.target.closest('[data-search-world]')) {
            const q = stationPickerQuery.trim();
            overlay.querySelector('[data-station-source="world"]').click();
            const search = overlay.querySelector('#stationPickerSearch');
            if (search) search.value = q;
            stationPickerQuery = q; worldOffset = 0; void loadWorldPage();
            return;
        }
        const preview = event.target.closest('[data-discovery-play]');
        if (preview) { playStationKey(preview.dataset.discoveryPlay); return; }
        const favorite=event.target.closest('[data-favorite-index]');
        if (favorite) {
            const station = stationsList[Number(favorite.dataset.favoriteIndex)], profile = window.__mkUnifiedMedia;
            if (!station || !profile) return;
            const id = radioStationKey(station);
            if (!profile.getSession()) {
                profile.open({favorite:{id,title:station.title}});
                return;
            }
            const on = (profile.getRadio()?.favorites || []).includes(id);
            profile.change({type:on?'favorite-remove':'favorite-add',id});
            return;
        }
        const button = event.target.closest('[data-station-index]');
        if (!button) return;
        selectStation(Number(button.dataset.stationIndex));
    });
    renderStationPickerList();
}

// Pull stations from the same Cloudflare Worker API used for "Now Playing".
// Keeps everything else intact (HLS/MP3 logic, UI, effects, etc.)
async function loadStationsFromWorker() {
    // If fetch is blocked/offline, we silently keep the local list.
    const json = await recordDirectory();
    rrCompact = json?.rg === 1;
    await ensureRRPrefixMap(json);
    const root = json?.result || json?.data || json;
    const list = Array.isArray(root) ? root : (Array.isArray(root?.stations) ? root.stations : []);
    if (!Array.isArray(list) || !list.length) throw new Error("no stations");

    const pick = (s) => s?.stream_320 || s?.stream_256 || s?.stream_192 || s?.stream_128 || s?.stream_96 || s?.stream_64 || s?.stream || s?.url || "";
    const derivePrefix = (s, url) => {
        const p = String(s?.prefix || s?.code || "").trim();
        if (p) return p;
        const u = String(url || "");
        const m = u.match(/hostingradio\.ru\/([^\/\?]+)\//i);
        return (m && m[1]) ? m[1] : "";
    };

    const fresh = list.map(s => {
        const title = (s?.title || s?.name || "Unnamed").trim();
        const bestUrl = pick(s);
        const prefix = derivePrefix(s, bestUrl);
        const streamHls = s?.hls || s?.stream_hls || (String(bestUrl).includes(".m3u8") ? bestUrl : "");
        return {
            id: String(s?.id ?? s?.station_id ?? "").trim(),
            title,
            tooltip: String(s?.tooltip || s?.description || 'Radio Record').trim(),
            cover: String(s?.bg_image_mobile || s?.bg_image || s?.cover || '').trim(),
            group: 'radiorecord',
            prefix,
            stream_hls: streamHls || "",
            stream_320: String(s?.stream_320 || s?.stream_256 || s?.stream_192 || "").trim() || String(bestUrl).trim(),
            stream_128: String(s?.stream_128 || s?.stream_96 || s?.stream_64 || s?.stream || s?.url || "").trim() || String(bestUrl).trim(),
            stream_64: String(s?.stream_64 || "").trim(),
        };
    }).filter(s => s.title && (s.stream_320 || s.stream_128 || s.stream_hls));

    if (!fresh.length) throw new Error("normalized empty");

    // Rebuild around the stable station key, including local and saved world stations.
    recordStations = fresh;
    refreshCombinedStations();
    renderStationOverlay();
}


window.__slowFx = window.__slowFx || { volume:100, pitch:0, speed:88, reverb:40, keepPitch:false, panelInit:false };

function toggleSlowPanel(force){
    const p = document.getElementById('slowFxPanel');
    if(!p) return;
    const shouldOpen = (typeof force === 'boolean') ? force : !p.classList.contains('open');
    p.classList.toggle('open', shouldOpen);
    p.setAttribute('aria-hidden', shouldOpen ? 'false' : 'true');
    if (shouldOpen) {
      if(p.parentElement!==document.body)document.body.append(p);
      initSlowFxPanel();positionSlowPanel();
    }
    try{ document.body.classList.toggle('slowfx-open', shouldOpen); }catch(e){}
}


function positionSlowPanel(){
    try{
      const p = document.getElementById('slowFxPanel');
      const btn = document.getElementById('eq-chilldeep');
      const rw = document.getElementById('radioWindow');
      if(!p || !btn) return;
      // fixed-position popup so parent overflow can't clip it
      p.style.position = 'fixed';
      p.style.left = '8px';
      p.style.top = '8px';
      p.style.right = 'auto';
      p.style.bottom = 'auto';
      p.style.maxWidth = 'min(320px, calc(100vw - 16px))';
      const pRect = p.getBoundingClientRect();
      const btnRect = btn.getBoundingClientRect();
      const hostRect = rw ? rw.getBoundingClientRect() : { left: 0, right: window.innerWidth };
      const targetLeft = (btnRect.left + btnRect.width/2) - (pRect.width/2);
      const minLeft = Math.max(6, hostRect.left + 6);
      const maxLeft = Math.max(minLeft, Math.min(window.innerWidth - pRect.width - 6, hostRect.right - pRect.width - 6));
      const clampedLeft = Math.min(maxLeft, Math.max(minLeft, targetLeft));
      let top = btnRect.top - pRect.height - 10;
      if(top < 6){ top = Math.min(window.innerHeight - pRect.height - 6, btnRect.bottom + 10); }
      p.style.left = clampedLeft + 'px';
      p.style.top = top + 'px';
      // arrow aligns to button center inside panel
      const arrowX = Math.max(14, Math.min(pRect.width - 18, (btnRect.left + btnRect.width/2) - clampedLeft));
      p.style.setProperty('--slowfx-arrow-x', arrowX + 'px');
      p.classList.toggle('arrow-bottom', top < btnRect.top);
      p.classList.toggle('arrow-top', top >= btnRect.top);
    }catch(e){}
}

function refreshSlowFxLabels(){
    const v=document.getElementById('slowfxVolumeVal'); if(v) v.textContent = `${Math.round(__slowFx.volume)}%`;
    const p=document.getElementById('slowfxPitchVal'); if(p){ const x=(Math.round(__slowFx.pitch*100)/100).toFixed(2); p.textContent = __slowFx.keepPitch?'Oriģinālais':`${__slowFx.pitch>=0?'+':''}${x}`; }
    const s=document.getElementById('slowfxSpeedVal'); if(s) s.textContent = `${Math.round(__slowFx.speed)}%`;
    const r=document.getElementById('slowfxReverbVal'); if(r) r.textContent = `${Math.round(__slowFx.reverb)}%`;
    const pitchInput=document.getElementById('slowfxPitch');if(pitchInput)pitchInput.disabled=!!__slowFx.keepPitch;
    const pitchHint=document.getElementById('slowfxPitchHint');if(pitchHint)pitchHint.textContent=__slowFx.keepPitch?'Tonis ir saglabāts. Izslēdz slēdzi augšā, lai to mainītu.':'Maina balss augstumu un arī ātrumu.';
    for(const id of ['Volume','Pitch','Speed','Reverb']){const input=document.getElementById('slowfx'+id);if(input)input.style.setProperty('--slowfx-fill',((Number(input.value)-Number(input.min))/(Number(input.max)-Number(input.min))*100)+'%');}
}

function applySlowFxCustom(){
    if(!audio)return;
    const mode=window.__eqMode||'none',slow=mode==='chilldeep';
    const finite=(value,fallback)=>Number.isFinite(Number(value))?Number(value):fallback;
    const keepPitch=slow&&!!__slowFx.keepPitch;
    const pitch=keepPitch?1:Math.pow(2,Math.max(-6,Math.min(6,finite(__slowFx.pitch,0)))/12);
    const speed=Math.max(.6,Math.min(1.3,finite(__slowFx.speed,88)/100));
    const rate=slow?Math.max(.45,Math.min(1.8,speed*pitch)):mode==='chill'?.92:1;
    // One final rate per action. Do not bounce through 1.0 and the base preset:
    // each write can make a streaming decoder refill/reconfigure its buffer.
    try{
      for(const property of ['preservesPitch','mozPreservesPitch','webkitPreservesPitch'])if(audio[property]!==keepPitch)audio[property]=keepPitch;
      // load() resets the rate to its default on station changes.
      if(audio.defaultPlaybackRate!==rate)audio.defaultPlaybackRate=rate;
      if(Math.abs(audio.playbackRate-rate)>.000001)audio.playbackRate=rate;
    }catch(_){}
    const rv=Math.max(0,Math.min(100,finite(__slowFx.reverb,40)))/100;
    if (!masterGain) return;
    routeRadioEffects(mode, rv);
    const now = aCtx.currentTime;
    radioRamp(masterGain.gain, slow ? Math.max(.5,Math.min(1.6,finite(__slowFx.volume,100)/100)) : 1, now);
    const wet = radioPath.reverb;
    if (wet) {
        radioRamp(wet.wet.gain, slow ? .75*rv : .55, now);
        radioRamp(wet.feedback.gain, slow ? .30*rv : .22, now);
    }
}

function initSlowFxPanel(){
    if(__slowFx.panelInit) {
      const keep = document.getElementById('slowfxKeepPitch');
      if (keep) keep.checked = !!__slowFx.keepPitch;
      refreshSlowFxLabels();
      return;
    }
    document.getElementById('slowfxClose')?.addEventListener('click',()=>toggleSlowPanel(false));
    const ids = ['Volume','Pitch','Speed','Reverb'];
    ids.forEach((name)=>{
      const el = document.getElementById('slowfx'+name);
      if(!el) return;
      const key = name.toLowerCase();
      if (typeof __slowFx[key] !== 'undefined') el.value = __slowFx[key];
      el.addEventListener('input', ()=>{
        __slowFx[key] = parseFloat(el.value);
        refreshSlowFxLabels();
        applySlowFxCustom();
      });
    });
    const keepPitchEl = document.getElementById('slowfxKeepPitch');
    if (keepPitchEl) {
      keepPitchEl.checked = !!__slowFx.keepPitch;
      keepPitchEl.addEventListener('change', ()=>{
        __slowFx.keepPitch = !!keepPitchEl.checked;
        refreshSlowFxLabels();applySlowFxCustom();
      });
    }
    document.addEventListener('pointerdown', (e)=>{
      const p = document.getElementById('slowFxPanel');
      if (!p || !p.classList.contains('open')) return;
      const btn = document.getElementById('eq-chilldeep');
      if (p.contains(e.target) || (btn && btn.contains(e.target))) return;
      // the big radio's EQ key toggles the sheet itself, and the 10-band EQ dialog opens from inside it
      if (e.target.closest?.('[data-rmx="eq"], dialog.minka-eq')) return;
      toggleSlowPanel(false);
    }, true);
    __slowFx.panelInit = true;
    refreshSlowFxLabels();
}

function setupAudio() {
    if (aCtx) return;
    // Match the game's output buffer on macOS Chromium. Opening a second
    // context with a shorter block can interrupt the running output device.
    const macChrome = /Macintosh/.test(navigator.userAgent) && /Chrome\//.test(navigator.userAgent);
    aCtx = new (window.AudioContext || window.webkitAudioContext)({latencyHint: macChrome ? 'interactive' : 'playback'});
    analyser = aCtx.createAnalyser();
    tuneRadioAnalyser();
    masterGain = aCtx.createGain();
    radioBus = aCtx.createGain();
    src = aCtx.createMediaElementSource(audio);
    masterGain.connect(radioBus);
    radioBus.connect(analyser);
    analyser.connect(aCtx.destination);
    connectRadioEq();
    setRadioBalance(radioBalance);
    setEQ(window.__eqMode || 'none');
}

// Effects feed the saved curve. Space is mixed after it, before the analyser.
// The EQ script can finish loading either before or after a station starts.
function connectRadioEq() {
    if (!masterGain || !window.rgEqualizer || radioEqConnected) return;
    window.rgEqualizer.connect(aCtx, masterGain, [radioBus]);
    masterGain.disconnect(radioBus);
    radioEqConnected = true;
}

function setRadioBalance(value) {
    radioBalance = Math.max(-1, Math.min(1, value));
    if (!analyser || (!radioBalance && !window._rgPanner)) return;
    if (!window._rgPanner) {
        window._rgPanner = aCtx.createStereoPanner();
        window._rgPanner.connect(aCtx.destination);
        analyser.connect(window._rgPanner);
        analyser.disconnect(aCtx.destination);
    }
    window._rgPanner.pan.setTargetAtTime(radioBalance, aCtx.currentTime, .035);
}

function radioRamp(param, target, now) {
    if (param.cancelAndHoldAtTime) param.cancelAndHoldAtTime(now);
    else {
        const value = param.value;
        param.cancelScheduledValues(now);
        param.setValueAtTime(value, now);
    }
    param.linearRampToValueAtTime(target, now + .08);
}

// Retire only edges belonging to this path, after the audio clock has
// completed the fade. A suspended device may never reach the deadline.
function retireRadioPath(now, dispose) {
    function check() {
        if (aCtx.state === 'running' && aCtx.currentTime < now + .08) setTimeout(check, 30);
        else dispose();
    }
    if (aCtx.state === 'running') setTimeout(check, 110);
    else dispose();
}

function radioReverb(path, enabled) {
    if (!enabled) {
        if (path.reverb) {
            const old = path.reverb;
            path.reverb = null;
            radioRamp(old.wet.gain, 0, aCtx.currentTime);
            retireRadioPath(aCtx.currentTime, old.dispose);
        }
        return;
    }
    if (path.reverb) return;
    if (!radioImpulse) {
        const rate = aCtx.sampleRate, length = Math.floor(rate * 1.6);
        radioImpulse = aCtx.createBuffer(2, length, rate);
        for (let ch = 0; ch < 2; ch++) {
            const data = radioImpulse.getChannelData(ch);
            for (let i = 0; i < length; i++) data[i] = (Math.random()*2-1) * Math.pow(1-i/length, 3.2);
        }
    }
    const delay = aCtx.createDelay(2), convolver = aCtx.createConvolver();
    const feedback = aCtx.createGain(), wet = aCtx.createGain();
    feedback.gain.value = wet.gain.value = 0;
    delay.delayTime.value = path.mode === 'chilldeep' ? .16 : .12;
    convolver.buffer = radioImpulse;
    path.tone.connect(delay);
    delay.connect(feedback).connect(delay);
    delay.connect(convolver).connect(wet).connect(path.fade);
    path.reverb = {wet, feedback, dispose() {
        path.tone.disconnect(delay);
        delay.disconnect(); feedback.disconnect(); convolver.disconnect(); wet.disconnect();
    }};
}

function radioVinyl(path) {
    if (!radioNoise) {
        radioNoise = aCtx.createBuffer(1, aCtx.sampleRate * 2, aCtx.sampleRate);
        const data = radioNoise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = (Math.random()*2-1) * (Math.random() < .002 ? .9 : .08);
    }
    const source = aCtx.createBufferSource(), filter = aCtx.createBiquadFilter(), level = aCtx.createGain();
    source.buffer = radioNoise;
    source.loop = true;
    filter.type = 'lowpass';
    filter.frequency.value = path.mode === 'vinyl' ? 4800 : 5200;
    level.gain.value = path.mode === 'vinyl' ? .006 : .004;
    source.connect(filter).connect(level).connect(path.fade);
    source.start();
    path.stopNoise = () => { source.stop(); source.disconnect(); filter.disconnect(); level.disconnect(); };
}

function radioSpace(enabled, now) {
    if (enabled && !spacePath) {
        const split = aCtx.createChannelSplitter(2), merge = aCtx.createChannelMerger(2);
        const delay = aCtx.createDelay(.05), level = aCtx.createGain();
        delay.delayTime.value = .012;
        level.gain.value = 0;
        radioBus.connect(split);
        split.connect(merge, 0, 0);
        split.connect(delay, 1);
        delay.connect(merge, 0, 1);
        merge.connect(level).connect(analyser);
        radioRamp(level.gain, .35, now);
        spacePath = {level, dispose() {
            radioBus.disconnect(split);
            split.disconnect(); delay.disconnect(); merge.disconnect(); level.disconnect();
        }};
    } else if (!enabled && spacePath) {
        const old = spacePath;
        spacePath = null;
        radioRamp(old.level.gain, 0, now);
        retireRadioPath(now, old.dispose);
    }
}

const radioTones = {
    radio:     ['highpass', 500, 0, 'lowpass', 2500, 0],
    chill:     ['lowshelf', 120, 3.5, 'highshelf', 3500, -4],
    chilldeep: ['lowshelf', 120, 4.5, 'highshelf', 3300, -5.5],
    vinyl:     ['lowshelf', 120, 2, 'highshelf', 5200, -6],
    lofi:      ['lowshelf', 200, 3.5, 'lowpass', 6000, 0]
};

function routeRadioEffects(mode, reverb) {
    if (!src) return;
    const old = radioPath;
    // Space shares the unfiltered dry signal with Original.
    const tone = radioTones[mode], key = tone ? mode : 'none';
    if (old?.mode !== key) {
        const fade = aCtx.createGain();
        fade.gain.value = old ? 0 : 1;
        const path = {mode:key, fade, tone:src, first:fade};
        if (tone) {
            const low = aCtx.createBiquadFilter(), high = aCtx.createBiquadFilter();
            [low.type, low.frequency.value, low.gain.value, high.type, high.frequency.value, high.gain.value] = tone;
            low.connect(high).connect(fade);
            path.first = low;
            path.tone = high;
        }
        if (key === 'vinyl' || key === 'lofi') radioVinyl(path);
        src.connect(path.first);
        fade.connect(masterGain);
        radioPath = path;
    }
    radioReverb(radioPath, mode === 'chill' || (mode === 'chilldeep' && reverb > 0));
    const now = aCtx.currentTime;
    radioSpace(mode === 'depth', now);
    if (old && old !== radioPath) {
        radioRamp(radioPath.fade.gain, 1, now);
        radioRamp(old.fade.gain, 0, now);
        retireRadioPath(now, () => {
            src.disconnect(old.first);
            old.stopNoise?.();
            old.reverb?.dispose();
            old.fade.disconnect();
        });
    }
}


function selectStation(index) {
    if (!stationsList[index] || stationsList[index].group === 'separator') return;
    ++stationKeyPlayRequest;
    const s = stationsList[index];
    const session = window.RGStationEngine?.session(s, radioHealth.status);
    const url = session?.url || stationStreamUrl(s);
    if (!url) return;
    currentIndex = index;
    isFirstPlay = false;
    // A GTA station: its game stands above the name in the players (in place of "RG Radio"), its logo is shown whole.
    document.body.classList.toggle('radio-gta', !!s.gta);
    radioStreamLive = s.gta ? s : null;
    document.getElementById('curStation').dataset.sub = s.gta ? s.tooltip : '';
    document.getElementById('curStation').style.opacity = 1;
    document.getElementById('metaWrap').style.visibility = 'visible';
    if (session) startStationSession(session);
    else {
        // A missing optional script on a partial PWA update must not mute radio.
        document.getElementById('ui-codec').textContent = 'AUDIO';
        document.getElementById('ui-kbps').textContent = 'LIVE';
        play(url, s.title);
    }
    rememberRecent(s);
    updateStationPickerSelection();
    // one arrival: with the song on its way the players move when it lands, not now and again then
    if (!startNowPlaying(s)) window.rgRadioMotion?.swap();
    if(window.__mkUnifiedMedia?.getSession())window.__mkUnifiedMedia.change({type:'station',id:radioStationKey(s)});

    // Re-apply EQ button highlight — audio nodes persist, just sync the UI
    const savedMode = window.__eqMode || 'none';
    const idMap = {
        'none':'eq-none','bass':'eq-bass','clear':'eq-clear','radio':'eq-radio',
        'chill':'eq-chill','bassplus':'eq-bassplus','studio':'eq-studio',
        'depth':'eq-depth','lofi':'eq-lofi','chilldeep':'eq-chilldeep'
    };
    document.querySelectorAll('.eq-btn, .eq-seg-btn, .epb').forEach(b => b.classList.remove('active'));
    const activeBtn = document.getElementById(idMap[savedMode] || 'eq-none');
    if (activeBtn) activeBtn.classList.add('active');
}

let radioPlayAttempt = 0;
let parkedRadioURL = '';
function requestRadioPlayback() {
    radioSession?.resume();
    if (parkedRadioURL) {
        audio.src = parkedRadioURL;
        parkedRadioURL = '';
    }
    const attempt = ++radioPlayAttempt;
    const button = document.getElementById('playBtn');
    const paint = (playing, blocked = false) => {
        if (attempt !== radioPlayAttempt || window.__mkRadioSupersededByLacitis) return;
        button.innerHTML = playing ? '<i class="fas fa-pause"></i>' : '<i class="fas fa-play"></i>';
        button.title = blocked ? 'Nospied, lai sāktu atskaņošanu' : playing ? 'Pauze' : 'Atskaņot';
        button.setAttribute('aria-label', button.title);
    };
    // A blocked resume promise can stay pending until a gesture. Start the
    // media request in the same gesture instead of waiting for that promise.
    if (aCtx && aCtx.state === 'suspended') {
        aCtx.resume().then(() => { if (!audio.paused) paint(true); }).catch(() => paint(false, true));
    }
    paint(false);
    // A paused GTA station comes back where it is on air now, not where it was left.
    if (radioStreamLive && audio.readyState) audio.currentTime = gtaLiveSecond(radioStreamLive);
    return audio.play().then(() => {
        const blocked = aCtx && aCtx.state === 'suspended';
        paint(!audio.paused && !blocked, blocked);
    }).catch(error => {
        if (attempt === radioPlayAttempt && error?.name === 'NotAllowedError') radioSession?.pause();
        paint(false, error?.name === 'NotAllowedError');
    });
}

let radioStreamGeneration = 0, radioStreamURL = '', radioStreamCleanup = null, radioStreamLive = null;   // radioStreamLive: the GTA station on air, set by selectStation
let radioSession = null;
function startStationSession(session) {
    if (radioSession && radioSession.url === radioStreamURL && session.url === radioStreamURL && !audio.error && !radioSession.failed) {
        document.getElementById('curStation').textContent = session.station.title;
        if (audio.paused && (audio.src || hls || parkedRadioURL)) requestRadioPlayback();
        return;
    }
    radioSession?.close();
    radioSession = session;
    openRadioStream(session.url, session.station.title, session, true);
}

function play(url, name) {
    radioSession?.close();
    radioSession = null;
    openRadioStream(url, name, null);
}

// Direct live streams. A pending fetch read wakes JS for every incoming
// packet. Once there is enough audio, leave bytes in the browser's network
// queue until the next refill. No JS copy, parallel timer race or read-ahead.
async function feedRadioBuffer(buffer, reader, media, signal) {
    let wake, timer;
    function resume() {
        clearTimeout(timer);
        buffer.removeEventListener('updateend', resume);
        const done = wake;
        wake = null;
        done?.();
    }
    const settled = () => new Promise(resolve => {
        wake = resolve;
        buffer.addEventListener('updateend', resume, {once:true});
    });
    const sleep = ms => new Promise(resolve => {
        wake = resolve;
        timer = setTimeout(resume, ms);
    });
    signal.addEventListener('abort', resume, {once:true});
    try {
        while (!signal.aborted) {
            const {value, done} = await reader.read();
            if (signal.aborted || done) return;
            buffer.appendBuffer(value);
            await settled();
            if (signal.aborted) return;
            const played = buffer.buffered;
            if (!played.length) continue;
            const start = played.start(0), end = played.end(played.length - 1);
            // Only a short tail is useful on live radio. Keep a safe margin
            // for the active audio frame and trim infrequently.
            if (media.currentTime - start > 10) {
                buffer.remove(start, media.currentTime - 2);
                await settled();
            }
            // Apply backpressure also at SLOW speeds. The audio clock stops
            // on pause and the stream's AbortController wakes a sleeping loop.
            while (!signal.aborted && end - media.currentTime > 15) await sleep(500);
            if (signal.aborted || media.paused || played.length !== 1) continue;
            const reserve = (end - media.currentTime) * 1000 / Math.max(.25, media.playbackRate);
            if (reserve >= 350) await sleep(Math.min(400, reserve - 260));
        }
    } finally {
        signal.removeEventListener('abort', resume);
        resume();
    }
}

function openRadioStream(url, name, session, force = false) {
    setupAudio();
    document.getElementById('curStation').textContent = name;
    // Re-selecting the playing station must not reopen its network stream.
    if (!force && url === radioStreamURL && !audio.error) {
        if (audio.paused && (audio.src || hls || parkedRadioURL)) requestRadioPlayback();
        return;
    }
    radioStreamCleanup?.();
    const generation = ++radioStreamGeneration;
    ++radioPlayAttempt;
    radioStreamURL = url;
    const cleanup = [];
    const active = () => generation === radioStreamGeneration && !window.__mkRadioSupersededByLacitis;
    let retiring = false;
    const describe = level => {
        if (!session || !active() || retiring) return;
        const meta = describeStationStream(url, session.station, level);
        document.getElementById('ui-codec').textContent = meta.codec;
        document.getElementById('ui-kbps').textContent = meta.quality;
    };
    describe();
    radioStreamCleanup = () => { for (const dispose of cleanup.splice(0)) dispose(); };
    try { audio.pause(); } catch (_) {}
    // An empty src URL emits a spurious error while the lazy HLS script loads.
    if (typeof audio.removeAttribute === 'function') audio.removeAttribute('src');
    else audio.src = '';
    audio.load();
    // A station's server may answer wrong once and right the next time (seen: the top's first station sent a
    // garbled CORS header in one answer of three, and the user got "nesasniedzama" on a station that works).
    // So a direct stream is asked once more before it is called unreachable.
    let directTries = 0, retryTimer = 0;
    cleanup.push(() => clearTimeout(retryTimer));
    const failedPlayback = () => {
        if (!active() || retiring || session?.paused || retryTimer) return;
        if (session && typeof navigator !== 'undefined' && navigator.onLine === false) {
            retiring = true;
            session.failed = true;
            radioStreamCleanup();
            session.clear();
            audio.pause();
            audio.removeAttribute('src');
            audio.load();
            const reconnect = () => {
                if (active() && !session.paused) openRadioStream(url, name, session, true);
            };
            window.addEventListener('online', reconnect, {once:true});
            cleanup.push(() => window.removeEventListener('online', reconnect));
            return;
        }
        if (directTries === 1 && !hls) {
            retryTimer = setTimeout(() => { retryTimer = 0; direct(); }, 700);
            return;
        }
        retiring = true;
        if (typeof navigator === 'undefined' || navigator.onLine !== false) radioHealth.mark(url, false);
        if (session) {
            radioStreamCleanup();
            session.failed = true;
            audio.pause();
            audio.removeAttribute('src');
            audio.load();
            if (session.recover(() => {
                if (active()) openRadioStream(session.url, name, session, true);
            })) return;
        }
        console.warn('[radio] Media playback failed '+JSON.stringify({code:audio.error?.code,message:audio.error?.message,rate:audio.playbackRate,readyState:audio.readyState,format:url.includes('.m3u8')?'hls':'direct',engine:hls?'hls.js':'native'}));
        const title = document.getElementById('npTitle');
        if (title) { title.textContent = 'Stacija pašlaik nav sasniedzama. Mēģini citu staciju.'; title.setAttribute?.('role', 'status'); }
        const button = document.getElementById('playBtn');
        if (button) { button.innerHTML = '<i class="fas fa-play"></i>'; button.title = 'Mēģināt atskaņot vēlreiz'; button.setAttribute('aria-label',button.title); }
    };
    audio.addEventListener?.('error', failedPlayback);
    cleanup.push(() => audio.removeEventListener?.('error', failedPlayback));
    // A GTA station is one long recording: it opens at the second that is on air (the #t media fragment makes the
    // browser ask the server for that part only) and runs round.
    const live = radioStreamLive;
    audio.loop = !!live;
    let stopFast = null;
    const direct = () => {
        if (!active() || retiring || session?.paused) return;
        stopFast?.();
        directTries++;
        session?.watch(failedPlayback);
        audio.src = live ? url + '#t=' + gtaLiveSecond(live) : url;
        requestRadioPlayback();
    };
    // Feed the original MP3 or ADTS bytes directly to Chromium's decoder.
    // Unknown formats, unsupported browsers and mismatched MIME use native src.
    const fast = mime => {
        if (!active() || retiring || session.paused) return;
        directTries++;
        session.watch(failedPlayback);
        const source = new MediaSource(), abort = new AbortController(), blob = URL.createObjectURL(source);
        let stopped = false, parked = false;
        const stop = () => { stopped = true; abort.abort(); };
        stopFast = stop;
        cleanup.push(() => { stop(); URL.revokeObjectURL(blob); });
        const fallback = () => { if (!stopped && active() && !retiring) direct(); };
        // A paused radio reads nothing, and comes back on air, not where it was left (as the HLS stations do).
        const park = () => {
            parked = true; stop();
            try { const b = audio.buffered; if (b.length) audio.currentTime = b.end(b.length - 1); } catch (_) {}
        };
        const onPause = () => { if (audio.paused && active() && !stopped) park(); };
        const onPlay = () => { if (parked && active()) openRadioStream(url, name, session, true); };
        audio.addEventListener('pause', onPause);
        audio.addEventListener('play', onPlay);
        cleanup.push(() => { audio.removeEventListener('pause', onPause); audio.removeEventListener('play', onPlay); });
        // Start the connection while Chromium attaches the media source.
        // Handle rejection immediately, even if a station switch cancels sourceopen.
        // Range as the audio element itself sends it: without it the EHR servers give 2 s of sound and hang up.
        const ask = () => fetch(url, {signal:abort.signal, headers:{Range:'bytes=0-'}, cache:'no-store', credentials:'omit', referrerPolicy:'no-referrer'}).catch(() => null);
        const download = ask();
        let reader = null, stallTimer = 0;
        // Out of sound for a second: let go of the silent connection, the loop below asks for a new one.
        const onDry = () => { clearTimeout(stallTimer); stallTimer = setTimeout(() => { if (!stopped && !audio.paused && audio.readyState < 3) reader?.cancel().catch(() => {}); }, 1000); };
        audio.addEventListener('waiting', onDry);
        cleanup.push(() => { clearTimeout(stallTimer); audio.removeEventListener('waiting', onDry); });
        source.addEventListener('sourceopen', async () => {
            try {
                const accepted = mime === 'audio/aac' ? ['audio/aac', 'audio/aacp'] : ['audio/mpeg', 'audio/mp3'];
                const usable = r => !!r?.ok && !!r.body && accepted.includes((r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase());
                let response = await download;
                if (stopped) return;
                if (!usable(response)) { fallback(); return; }
                const buffer = source.addSourceBuffer(mime);
                buffer.mode = 'sequence';
                // The station hung up or went silent: a new connection continues in the same buffer while the rest of it
                // still plays. One that did not last 10 s is left to the slower retries ("ended" below).
                for (let since = 0; usable(response) && Date.now() - since > 10000; response = await ask()) {
                    since = Date.now();
                    reader = response.body.getReader();
                    try { await feedRadioBuffer(buffer, reader, audio, abort.signal); }
                    catch (error) { if (stopped || buffer.updating || audio.error) throw error; }   // the network broke, not the sound
                    if (stopped) return;
                    buffer.abort();   // drops the half frame the old connection ended on
                }
                if (stopped) return;
                if (source.readyState === 'open') source.endOfStream();   // the station closed the stream: "ended" reconnects
            } catch (_) { fallback(); }
        }, {once:true});
        audio.src = blob;
        requestRadioPlayback();
    };
    const isHLS = session ? window.RGStationEngine.isHls(url) || session.station.stream_hls === url : /\.m3u8(?:[?#]|$)/i.test(url);
    if (session) {
        session.failed = false;
        // A fallback may use a different Icecast mount. Invalidate the old
        // request even when its response was already queued before pause.
        if (npStation === session.station) syncMetadataPolling();
        const monitor = () => { if (active() && !retiring && !audio.paused) session.watch(failedPlayback); };
        const playing = () => { if (active() && !retiring) session.playing(); };
        const ended = () => { if (!live) failedPlayback(); };
        for (const [type, fn] of Object.entries({waiting:monitor, play:monitor, playing, ended})) {
            audio.addEventListener(type, fn);
            cleanup.push(() => audio.removeEventListener(type, fn));
        }
        session.watch(failedPlayback);
    }
    // A native Icecast source can keep downloading indefinitely on pause.
    // Chromium may fetch again on load() despite preload=none. Keep the URL
    // outside the element until play. MSE, HLS and recordings pause separately.
    if (session && !live && !isHLS) {
        const parkDirect = () => {
            if (active() && !retiring && audio.paused && !audio.error && audio.src === url &&
                audio.networkState === audio.NETWORK_LOADING && audio.removeAttribute) {
                parkedRadioURL = url;
                audio.removeAttribute('src');
                audio.load();
            }
        };
        audio.addEventListener('pause', parkDirect);
        cleanup.push(() => {
            audio.removeEventListener('pause', parkDirect);
            parkedRadioURL = '';
        });
    }
    // Chrome advertises native HLS, but changing a live stream to .88 speed
    // can fail with DEMUXER_ERROR_COULD_NOT_PARSE (observed on Record Remix).
    // Use MSE/hls.js there from the start so SLOW never switches decoders.
    // Safari keeps native HLS; non-HLS stations need no extra library.
    const chromiumHls = typeof navigator !== 'undefined' && /(?:Chrome|Chromium|Edg|OPR)\//.test(navigator.userAgent || '');
    const needsHlsParser = chromiumHls || url.startsWith('https://sb.err.ee/');
    if (!isHLS || (!needsHlsParser && audio.canPlayType('application/vnd.apple.mpegurl'))) {
        const codec = !isHLS && chromiumHls && session && !live && describeStationStream(url, session.station).codec;
        const mime = codec === 'MP3' ? 'audio/mpeg' : codec === 'AAC' ? 'audio/aac' : '';
        if (mime && window.MediaSource?.isTypeSupported?.(mime)) {
            try { fast(mime); } catch (_) { direct(); }
        } else direct();
        return;
    }
    const connectHls = () => {
        if (!active() || retiring || session?.paused) return;
        if (!window.Hls || !Hls.isSupported()) { direct(); return; }
        const player = new Hls({enableWorker:true, lowLatencyMode:true, backBufferLength:0});
        hls = player;
        let loadingPaused = false;
        const pauseLoading = () => { if (generation !== radioStreamGeneration || !audio.paused) return; loadingPaused = true; player.stopLoad(); };
        const resumeLoading = () => { if (active() && loadingPaused) { loadingPaused = false; player.startLoad(-1); } };
        audio.addEventListener('pause', pauseLoading);
        audio.addEventListener('play', resumeLoading);
        cleanup.push(() => { audio.removeEventListener('pause', pauseLoading); audio.removeEventListener('play', resumeLoading); });
        cleanup.push(() => { player.destroy(); if (hls === player) hls = null; });
        let started = false;
        const start = () => { if (!active() || started || retiring || session?.paused) return; started = true; requestRadioPlayback(); };
        player.on(Hls.Events.MANIFEST_PARSED, start);
        player.on(Hls.Events.FRAG_LOADED, start);
        const timer = setTimeout(start, 1500);
        cleanup.push(() => clearTimeout(timer));
        if (Hls.Events.LEVEL_SWITCHED) player.on(Hls.Events.LEVEL_SWITCHED, (_event, data) => {
            if (active() && player === hls) describe(player.levels?.[data.level]);
        });
        let networkRetry = false, mediaRetry = false;
        player.on(Hls.Events.ERROR, (_event, data) => {
            if (!active() || retiring || session?.paused || !data.fatal) return;
            if (data.type === Hls.ErrorTypes.NETWORK_ERROR && !networkRetry && player.levels?.length) {
                networkRetry = true; player.startLoad();
            } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR && !mediaRetry) {
                mediaRetry = true; player.recoverMediaError();
            } else failedPlayback();
        });
        player.loadSource(url);
        player.attachMedia(audio);
    };
    if (window.Hls) { connectHls(); return; }
    let loader = document.getElementById('mk-hls-loader');
    if (!loader) {
        loader = document.createElement('script');
        loader.id = 'mk-hls-loader';
        loader.src = 'https://cdn.jsdelivr.net/npm/hls.js@1.5.13/dist/hls.min.js';
        // Subresource integrity: other bytes from the CDN are refused (then the stream plays directly).
        loader.integrity = 'sha384-w6Gb3fXHb5e1LUYa/hYA5Q41bEDglN5ZPCG7Jvnoo8/X90oGnlPqBlBJCe38mEMm';
        loader.crossOrigin = 'anonymous';
        document.head.appendChild(loader);
    }
    const failed = () => {
        loader.remove();
        if (session && !audio.canPlayType('application/vnd.apple.mpegurl')) failedPlayback();
        else direct();
    };
    loader.addEventListener('load', connectHls, {once:true});
    loader.addEventListener('error', failed, {once:true});
    cleanup.push(() => { loader.removeEventListener('load', connectHls); loader.removeEventListener('error', failed); });
}

function describeStationStream(url, station, level) {
    return window.RGStationEngine.describe(url, station, level);
}

function stepStation(direction) {
    if (!stationsList.length) return;
    for (let step = 1; step <= stationsList.length; step++) {
        const index = (currentIndex + direction * step + stationsList.length) % stationsList.length;
        if (stationsList[index] && stationsList[index].group !== 'separator') {
            selectStation(index);
            return;
        }
    }
}

function playNext() { stepStation(1); }
function playPrev() { stepStation(-1); }

function toggleMorePresets(){
    const panel = document.getElementById('morePanel');
    const btn = document.getElementById('eq-more');
    if(!panel) return;

    const willOpen = !panel.classList.contains('open');
    panel.classList.toggle('open', willOpen);
    panel.setAttribute('aria-hidden', willOpen ? 'false' : 'true');

    if(btn){
        btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        const moreModes = new Set(['bassplus','studio','depth','chilldeep','lofi']);
        const cur = window.__eqMode || 'none';
        if(willOpen) btn.classList.add('active');
        else {
            if(moreModes.has(cur)) btn.classList.add('active');
            else btn.classList.remove('active');
        }
    }
}

function setEQ(mode) {
    // The tone profiles (BASS, BASS+, CRISP, STUDIO) are curves of the 10-band equalizer now (js/radio-equalizer.js):
    // a saved or synced one sets that curve and leaves no effect running. The modes left here are the effects.
    // (STUDIO is gone: its nearest curve is CRISP. RADIO stays a mode: it is an effect now, the sound it always had.)
    if (/^(bass|bassplus|clear|studio)$/.test(mode)) {
        const curve = mode === 'studio' ? 'clear' : mode;
        if (window.rgEqualizer) window.rgEqualizer.preset(curve); else window.__mkPendingEqPreset = curve;
        mode = 'none';
    }
    // Set the requested mode before initialization or custom rate/gain reads it.
    window.__eqMode = mode;
    const moreModes = new Set(['bassplus','studio','depth','chilldeep','lofi']);
    document.body.classList.remove('slowed-active');
    if (mode === 'chilldeep') document.body.classList.add('slowed-active');

    if (!window.__manualSlowPanelControl) {
        if (mode === 'chilldeep') { try{ initSlowFxPanel(); toggleSlowPanel(true); }catch(e){} } else { try{ toggleSlowPanel(false); }catch(e){} }
    }
    applySlowFxCustom();

    // Keep the selected visualizer informed of the active speed effect.
    window.__vizSlowed = (mode === 'chilldeep');

    document.querySelectorAll('.eq-btn, .eq-seg-btn, .epb').forEach(b => b.classList.remove('active'));

    const idMap = {
        'none':'eq-none',
        'bass':'eq-bass',
        'clear':'eq-clear',
        'radio':'eq-radio',
        'chill':'eq-chill',
        'bassplus':'eq-bassplus',
        'studio':'eq-studio',
        'depth':'eq-depth',
        'lofi':'eq-lofi',
        'chilldeep':'eq-chilldeep'
    };

    const activeId = idMap[mode] || 'eq-none';
    const activeBtn = document.getElementById(activeId);
    if (activeBtn) activeBtn.classList.add('active');

    const moreBtn = document.getElementById('eq-more');
    const panel = document.getElementById('morePanel');
    if (moreBtn){
        if (moreModes.has(mode)) moreBtn.classList.add('active');
        else moreBtn.classList.remove('active');
        moreBtn.setAttribute('aria-expanded', panel && panel.classList.contains('open') ? 'true' : 'false');
    }
    if (panel){
        panel.classList.remove('open');
        panel.setAttribute('aria-hidden','true');
        if (moreBtn) moreBtn.setAttribute('aria-expanded','false');
    }
}

document.getElementById('playBtn').onclick = () => {
    if (isFirstPlay) {
        const start = () => { if (isFirstPlay && !window.rgStations.startInitial()) setTimeout(start, 100); };
        start();
    } else {
        if ((audio.error || radioSession?.failed) && radioStreamURL) {
            selectStation(currentIndex);
        } else if (audio.paused) {
            requestRadioPlayback();
        } else { 
            radioSession?.pause();
            audio.pause();
            const button=document.getElementById('playBtn');
            button.innerHTML = '<i class="fas fa-play"></i>';
            button.title='Atskaņot';button.setAttribute('aria-label','Atskaņot');
        }
    }
};

document.getElementById('vol').oninput = (e) => {
    const val = e.target.value; audio.volume = val; window.rgListening?.setVolume(Number(val)); isAdjustingVol = true;
    const osd = document.getElementById('volumeOSD'); const numDisplay = document.getElementById('osd-num');
    const monitor = document.querySelector('#radioWindow .monitor-frame');
    if (monitor) monitor.classList.add('volume-adjusting');
    const segs = document.querySelectorAll('.seg'); osd.style.display = 'flex';
    const displayVal = Math.floor(val * 100); numDisplay.textContent = displayVal.toString().padStart(2, '0');
    const litSegments = Math.floor(displayVal / 2);
    segs.forEach((s, i) => { if(i < litSegments) s.classList.add('on'); else s.classList.remove('on'); });
    clearTimeout(volTimeout); volTimeout = setTimeout(() => {
        isAdjustingVol = false;
        osd.style.display = 'none';
        if (monitor) monitor.classList.remove('volume-adjusting');
    }, 1200);
};

initStations();

// Focus radio (called from topbar)
function focusRadio(){
    const win = document.getElementById('radioWindow');
    if (!win) return;
    win.classList.remove('hidden');
    win.classList.add('attention');
    win.style.zIndex = 65000;
    setTimeout(()=>win.classList.remove('attention'), 650);
}

// Draggable for grafiks (only)
(function(){
  const allowDesktopDragging = window.matchMedia && window.matchMedia('(pointer: fine)').matches && window.innerWidth > 900;
  const grafiksWin = document.getElementById("grafiks-app");
  const grafiksHandle = document.getElementById("grafiksDragZone");
  if(!allowDesktopDragging || !grafiksWin || !grafiksHandle) return;
  let draggingGrafiks = false;
  let startGrafiksPos = [0,0];
  grafiksHandle.onmousedown = (e) => {
    draggingGrafiks = true;
    startGrafiksPos = [grafiksWin.offsetLeft - e.clientX, grafiksWin.offsetTop - e.clientY];
  };
  document.addEventListener("mousemove", (e) => {
    if (!draggingGrafiks) return;
    grafiksWin.style.left = (e.clientX + startGrafiksPos[0]) + "px";
    grafiksWin.style.top = (e.clientY + startGrafiksPos[1]) + "px";
  });
  document.addEventListener("mouseup", () => { draggingGrafiks = false; });
})();

// Resize for grafiks-app (vertical and horizontal)
(function(){
  const allowDesktopResize = window.matchMedia && window.matchMedia('(pointer: fine)').matches && window.innerWidth > 900;
  const grafiksApp = document.getElementById("grafiks-app");
  const resizeBottom = document.getElementById("grafiksResizeBottom");
  const resizeRight = document.getElementById("grafiksResizeRight");
  if(!allowDesktopResize || !grafiksApp || !resizeBottom || !resizeRight) return;
  let resizing = false;
  let resizeType = null;
  let startX, startY, startWidth, startHeight;
  function startResize(e, type) {
    resizing = true;
    resizeType = type;
    startX = e.clientX;
    startY = e.clientY;
    startWidth = grafiksApp.offsetWidth;
    startHeight = grafiksApp.offsetHeight;
    e.preventDefault();
  }
  resizeBottom.addEventListener("mousedown", (e) => startResize(e, "bottom"));
  resizeRight.addEventListener("mousedown", (e) => startResize(e, "right"));
  document.addEventListener("mousemove", (e) => {
    if (!resizing) return;
    if (resizeType === "bottom") {
      const dy = e.clientY - startY;
      grafiksApp.style.height = (startHeight + dy) + "px";
    } else if (resizeType === "right") {
      const dx = e.clientX - startX;
      grafiksApp.style.width = (startWidth + dx) + "px";
    }
  });
  document.addEventListener("mouseup", () => { resizing = false; });
})();

/* ============================================================
   RADIO WINDOW BEHAVIOR (drag / resize / persist)
   ============================================================ */
(function(){
  const win = document.getElementById('radioWindow');
  const header = document.getElementById('radioWinHeader');
  const btnClose = document.getElementById('radioWinClose');
  const btnMin = document.getElementById('radioWinMin');
  const btnReset = document.getElementById('radioWinReset');
  const btnStations = document.getElementById('radioWinStations');

  if (!win || !header) return;

  const key = "minka_radio_window_v1";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function save(){
    const r = win.getBoundingClientRect();
    win.style.transform = "none";
    win.style.left = r.left + "px";
    win.style.top = r.top + "px";
    win.style.bottom = "auto";
    const data = {
      left: r.left,
      top: r.top,
      width: r.width,
      height: win.dataset.radioLayout ? 190 : r.height,
      minimized: win.classList.contains('minimized'),
      hidden: win.classList.contains('hidden')
    };
    localStorage.setItem(key, JSON.stringify(data));
  }

  function dock(resetSize=false){
    win.style.left = "50%";
    win.style.bottom = "calc(var(--dock-h) + 12px)";
    win.style.top = "auto";
    win.style.right = "auto";
    win.style.transform = "translateX(-50%)";
    if(resetSize){
      win.style.width = "";
      win.style.height = "";
    }
  }

  function load(){
    try{
      const raw = localStorage.getItem(key);
      if(raw){
        const d = JSON.parse(raw);
        if (typeof d.width === "number") win.style.width = clamp(d.width, 860, Math.min(1400, window.innerWidth - 24)) + "px";
        if (typeof d.height === "number") win.style.height = clamp(d.height, 170, Math.min(260, window.innerHeight - 80)) + "px";
        win.classList.toggle('minimized', !!d.minimized);
        win.classList.toggle('hidden', !!d.hidden)
        // Always show radio on startup (requested)
        win.classList.remove('hidden');
        win.classList.remove('minimized');;
      }
    }catch(e){}
    dock(false);
  }
  load();

// Drag
  let dragging = false, ox = 0, oy = 0;
  header.addEventListener('mousedown', (e)=>{
    if (e.target && (e.target.id === 'radioWinClose' || e.target.id === 'radioWinMin' || e.target.id === 'radioWinReset' || e.target.id === 'radioWinStations')) return;
    dragging = true;
    const r = win.getBoundingClientRect();
    ox = e.clientX - r.left;
    oy = e.clientY - r.top;
    win.style.zIndex = 65000;
    win.style.bottom = "auto";
    document.body.style.userSelect = "none";
  });
  window.addEventListener('mousemove', (e)=>{
    if(!dragging) return;
    const left = clamp(e.clientX - ox, 8, window.innerWidth - 120);
    const top  = clamp(e.clientY - oy, 8, window.innerHeight - 44);
    win.style.left = left + "px";
    win.style.top  = top + "px";
  });
  window.addEventListener('mouseup', ()=>{
    if(!dragging) return;
    dragging = false;
    document.body.style.userSelect = "";
    save();
  });

  // Resize persistence (CSS resize)
  let ro;
  try{
    ro = new ResizeObserver(()=>{
      save();
    });
    ro.observe(win);
  }catch(e){
    window.addEventListener('mouseup', save);
  }

  // Controls
  if (btnStations) btnStations.addEventListener('click', (e)=>{ e.stopPropagation(); toggleMenu(); });
  if (btnClose) btnClose.addEventListener('click', (e)=>{ e.stopPropagation(); win.classList.add('hidden'); save(); });
  if (btnMin) btnMin.addEventListener('click', (e)=>{ e.stopPropagation(); win.classList.toggle('minimized'); save(); });
  if (btnReset) btnReset.addEventListener('click', (e)=>{
    e.stopPropagation();
    win.classList.remove('hidden');
    win.classList.remove('minimized');
    win.style.left = "50%";
    win.style.bottom = "calc(var(--dock-h) + 12px)";
    win.style.top = "auto";
    win.style.right = "auto";
    win.style.transform = "translateX(-50%)";
    win.style.width = "min(1400px, 95vw)";
    win.style.height = "190px";
    save();
  });

  win.addEventListener('mousedown', ()=>{ win.style.zIndex = 65000; });

  const focusBtn = document.getElementById('tbFocusRadio');
  if (focusBtn) {
    focusBtn.addEventListener('click', ()=>{
      win.classList.remove('hidden');
      if (win.classList.contains('minimized')) win.classList.remove('minimized');
      focusRadio();
      save();
    });
  }
})();

/* The MacScape parallax (--mx/--my on this page's <html> from the mouse) is gone: its only reader, the
   orbs of #macscapeBg, live in the calendar's own document (where these variables never arrive) and are
   display:none there. Each mouse frame over the radio or the dock restyled this whole page (354 elements)
   for nothing, competing with the cards' hover on the same main thread. */



// --- THEME SYSTEM (WindowGlass presets) ---

(function(){
  const themeBtn = document.getElementById('themeBtn');
  const panel = document.getElementById('themePanel');
  const closeBtn = document.getElementById('themeClose');
  const listEl = document.getElementById('themeList');
  const accentEl = document.getElementById('accentPicker');
  const accentModeEl = document.getElementById('accentModeList');

  if (!themeBtn || !panel || !listEl || !accentEl || !accentModeEl) return;

  const STORAGE = {
    name: 'rg_theme_name',
    accent: 'rg_theme_accent',
    accentMode: 'rg_theme_accent_mode',
    enabled: 'rg_theme_enabled'
  };

  // The default background: no photo, the album's own colour lighting a dark window from two corners. It follows
  // --radio-accent-rgb (set on the window per album) by itself, and costs no image download or decode.
  const ALBUM_TONE_BG='radial-gradient(120% 170% at 0% 0%,rgba(var(--radio-accent-rgb,83,201,232),.5),rgba(var(--radio-accent-rgb,83,201,232),0) 64%),radial-gradient(90% 150% at 100% 100%,rgba(var(--radio-accent-rgb,83,201,232),.22),rgba(var(--radio-accent-rgb,83,201,232),0) 60%),linear-gradient(#07090c,#07090c)';
  const ALBUM_TONE='Albuma tonis';
  const THEMES = [
    {name: ALBUM_TONE, description: 'Fons seko albuma krāsai', chip: '#53c9e8', album: true, surfaceRGB: [7,9,12], background: ALBUM_TONE_BG, vars: {}},
    {
      name: 'Melns',
      description: 'Klasiskais RG skats',
      chip: '#1ed760',
      surfaceRGB: [5,7,6],
      image: '',
      vars: {
        '--bg-color': '#000000',
        '--panel': '#070908',
        '--search-bar-bg': '#101311',
        '--search-border': 'rgba(255,255,255,.10)',
        '--search-hover': '#171b18'
      }
    },
    {
      name: 'Dziļais okeāns',
      description: 'Tumšs un mierīgs',
      chip: '#53c9e8',
      surfaceRGB: [5,16,20],
      image: 'kalendars/data/radio-skins/deep-ocean-2400x400.jpg',
      preview: 'kalendars/data/radio-skins/deep-ocean-preview.jpg',
      isDefault: true,
      vars: {
        '--bg-color': '#030a0d',
        '--panel': '#081317',
        '--search-bar-bg': '#0d1b20',
        '--search-border': 'rgba(83,201,232,.16)',
        '--search-hover': '#12252b'
      }
    },
    {
      name: 'Miglas mežs',
      description: 'Kluss un dziļš',
      chip: '#66a58b',
      surfaceRGB: [6,14,14],
      image: 'kalendars/data/radio-skins/mist-forest-2400x400.jpg',
      preview: 'kalendars/data/radio-skins/mist-forest-preview.jpg',
      vars: {
        '--bg-color': '#040a09',
        '--panel': '#0a1412',
        '--search-bar-bg': '#101c19',
        '--search-border': 'rgba(102,165,139,.16)',
        '--search-hover': '#15251f'
      }
    },
    {
      name: 'Zelta horizonts',
      description: 'Silta vakara gaisma',
      chip: '#f2ad62',
      surfaceRGB: [20,13,7],
      image: 'kalendars/data/radio-skins/golden-horizon-2400x400.jpg',
      preview: 'kalendars/data/radio-skins/golden-horizon-preview.jpg',
      vars: {
        '--bg-color': '#0b0704',
        '--panel': '#171008',
        '--search-bar-bg': '#1e160e',
        '--search-border': 'rgba(242,173,98,.16)',
        '--search-hover': '#291d12'
      }
    },
    {
      name: 'Sarkanā vētra',
      description: 'Tumšs un dramatisks',
      chip: '#e33d35',
      surfaceRGB: [18,5,7],
      image: 'kalendars/data/radio-skins/red-storm-2400x400.jpg',
      preview: 'kalendars/data/radio-skins/red-storm-preview.jpg',
      vars: {
        '--bg-color': '#0b0304',
        '--panel': '#160708',
        '--search-bar-bg': '#1e0b0c',
        '--search-border': 'rgba(227,61,53,.16)',
        '--search-hover': '#2a0f11'
      }
    }
  ];

  [
    ['Pusnakts','Tumši zils miers','#729cde','linear-gradient(125deg,#172b46,#080f1d 65%,#21394e)'],
    ['Grafīts','Neitrāls un atturīgs','#b7c1c8','linear-gradient(135deg,#343b42,#101418 65%,#242d33)'],
    ['Dzintars','Maigs vakara siltums','#e5b67d','linear-gradient(125deg,#473420,#181411 65%,#372517)'],
    ['Jūras stikls','Mierīgi zaļi toņi','#8fd3bd','linear-gradient(125deg,#23473f,#0b1b1b 65%,#20403c)'],
    ['Sudraba migla','Vēss un maigs','#c1d5de','linear-gradient(125deg,#4a5c68,#1b262d 65%,#364b57)']
  ].forEach(([name,description,chip,background])=>THEMES.push({name,description,chip,background,surfaceRGB:[9,16,21],vars:{}}));

  [
    ['Grieķu kolonnas','Akmens un silta gaisma','greek-columns','#c8b293'],
    ['Marmora seja','Tumšs antīkais portrets','marble-face','#c6bda5'],
    ['Antīkais marmors','Skulptūra melnā telpā','marble-bust','#c9c9c3'],
    ['Filozofs','Dramatiskas marmora ēnas','marble-shadow','#b4bac0'],
    ['Klusās arkas','Ritms un dziļas ēnas','stone-arches','#b5bfc6'],
    ['Saules galerija','Kolonnas un mierīgs pagalms','quiet-gallery','#d2b390'],
    ['Kāpu ēnas','Smilšu raksti un vakara gaisma','dune-shadows','#cba679'],
    ['Kalni miglā','Vēss akmens un mākoņi','mist-peaks','#97b8c4'],
    ['Pilsēta miglā','Kluss, sapņains siluets','fog-city','#9ab9a9'],
    ['Ziemeļblāzma','Nakts debesis un zaļa gaisma','aurora','#87c9b0']
  ].forEach(([name,description,file,chip])=>THEMES.push({name,description,chip,surfaceRGB:[8,14,18],vars:{},image:`kalendars/data/radio-skins/${file}.webp`,preview:`kalendars/data/radio-skins/${file}-preview.webp`}));
  // Super Visuals foni, sagriezti radio dekam (1140×238 → 1536×321).
  [
    ['Zilā zīda vilnis','Tumši zils zīds un gaisma','sv-zila-zida-vilnis','#3f78fd'],
    ['Nakts kalni','Zili kalni tumsā','sv-nakts-kalni','#3d8eff'],
    ['Zeme no kosmosa','Planētas mala naktī','sv-zeme-no-kosmosa','#3da3ff'],
    ['Zilie stari','Gaismas strēles tumsā','sv-zilie-stari','#4083fc'],
    ['Zelta ceļš','Mirdzošs ceļš miglā','sv-zelta-cels','#e99c53'],
    ['Mākoņu jūra','Saulriets virs mākoņiem','sv-makonu-jura','#f8ac72'],
    ['Kalnu krēsla','Oranža vakara gaisma','sv-kalnu-kresla','#f88f45'],
    ['Kāpas','Silts tuksnesis un debesis','sv-kapas','#ff993d'],
    ['Smaragda dūmi','Tumši zaļš un oglēm sarkans','sv-smaragda-dumi','#c3ad79'],
    ['Tirkīza līnija','Tumsa un vēsa gaisma','sv-tirkiza-linija','#6ecfcb'],
    ['Komētas','Oranžas strēles naktī','sv-kometas','#ffa73d'],
    ['Sarkanie monolīti','Dramatiska vakara gaisma','sv-sarkanie-monoliti','#dc7260']
  ].forEach(([name,description,file,chip])=>THEMES.push({sv:true,name,description,chip,surfaceRGB:[8,14,18],vars:{},image:`kalendars/data/radio-skins/${file}.webp`,preview:`kalendars/data/radio-skins/${file}-preview.webp`}));

  THEMES.push(...(window.rgPixel?.palettes||[]).map(p=>({
    name:'Pixel '+p.name,description:'Krāsains korpuss ar Pixel vilni',chip:p.accent,
    surfaceRGB:p.surface.slice(1).match(/../g).map(v=>parseInt(v,16)),
    background:`linear-gradient(120deg,${p.surface} 55%,${p.accent})`,pixel:p
  })));

  const themeRank=t=>t.album?0:t.pixel?3:t.image?2:1;
  THEMES.sort((a,b)=>themeRank(a)-themeRank(b));

  function clamp(n, a, b){ return Math.max(a, Math.min(b, n)); }

  function setVar(k,v){ document.documentElement.style.setProperty(k, v); }

  function applyGlassIntensity(_intensity, theme){
    const rgb = theme?.surfaceRGB || [10,14,12];
    const border = 'rgba(255,255,255,.12)';
    const solidWin = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
    const solidMonitor = `rgb(${Math.max(0,rgb[0]-5)},${Math.max(0,rgb[1]-5)},${Math.max(0,rgb[2]-5)})`;
    const image = theme?.image ? new URL(theme.image, document.baseURI).href : '';

    setVar('--glass-blur', '0px');
    setVar('--glass-bg', solidWin);
    setVar('--glass-border', border);
    setVar('--glass-shadow', '0 24px 64px rgba(0,0,0,.58)');

    try {
      const rw = document.getElementById('radioWindow');
      const body = rw?.querySelector('.radio-win-body');
      const consoleEl = rw?.querySelector('.bottom-console');
      const techPanels = rw?.querySelectorAll('.tech-panel') || [];
      const monitorFrames = rw?.querySelectorAll('.monitor-frame') || [];
      const controlPanels = rw?.querySelectorAll('.control-panel') || [];
      const stationButtons = rw?.querySelectorAll('.station-btn, .viz-icon-btn, .nav-btn, .play-trigger, .md-mini-btn') || [];

      if (rw) {
        rw.style.setProperty('--radio-ambient-rgb', parseColorToRGBStr(theme?.chip || '#53c9e8'));
        __radioImageSkin = !!image;
        rw.classList.toggle('radio-image-skin', __radioImageSkin);
        rw.classList.toggle('radio-black-skin', !__radioImageSkin);
        rw.style.setProperty('background', solidWin, 'important');
        rw.style.setProperty(
          'background-image',
          image
            ? `linear-gradient(100deg, rgba(${rgb[0]},${rgb[1]},${rgb[2]},.94), rgba(${rgb[0]},${rgb[1]},${rgb[2]},.84) 58%, rgba(${rgb[0]},${rgb[1]},${rgb[2]},.94)), url("${image}")`
            : 'none',
          'important'
        );
        rw.style.setProperty('background-position', 'center', 'important');
        rw.style.setProperty('background-size', 'cover', 'important');
        rw.style.setProperty('background-repeat', 'no-repeat', 'important');
        rw.style.setProperty('border-color', border, 'important');
        rw.style.setProperty('backdrop-filter', 'none', 'important');
        rw.style.setProperty('-webkit-backdrop-filter', 'none', 'important');
      }
      if (body) body.style.setProperty('background', 'transparent', 'important');
      if (consoleEl) consoleEl.style.setProperty('background', 'transparent', 'important');
      techPanels.forEach(el => {
        el.style.setProperty('background', 'transparent', 'important');
        el.style.setProperty('border-color', 'transparent', 'important');
        el.style.setProperty('box-shadow', 'none', 'important');
        el.style.setProperty('backdrop-filter', 'none', 'important');
        el.style.setProperty('-webkit-backdrop-filter', 'none', 'important');
      });
      monitorFrames.forEach(el => {
        // Keep theme defaults separate from the user's spectrum window choice.
        el.style.setProperty('--radio-monitor-background', image ? 'rgba(0,0,0,.12)' : solidMonitor);
        el.style.setProperty('--radio-monitor-border', image ? 'rgba(var(--radio-accent-rgb,30,215,96),.13)' : border);
        el.style.setProperty('--radio-monitor-shadow', image ? 'none' : '0 12px 34px rgba(0,0,0,.28)');
        ['background','border-color','box-shadow'].forEach(property => el.style.removeProperty(property));
      });
      controlPanels.forEach(el => {
        el.style.setProperty('background', 'transparent', 'important');
        el.style.setProperty('border-color', 'transparent', 'important');
        el.style.setProperty('box-shadow', 'none', 'important');
        el.style.setProperty('backdrop-filter', 'none', 'important');
        el.style.setProperty('-webkit-backdrop-filter', 'none', 'important');
      });
      stationButtons.forEach(el => el.style.setProperty('border-color', border, 'important'));
    } catch(e) {}
  }

  function parseColorToRGBStr(color){
    const c = String(color||'').trim();
    // hex #rgb or #rrggbb
    let m = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (m){
      let h = m[1];
      if (h.length === 3) h = h.split('').map(ch=>ch+ch).join('');
      const r = parseInt(h.slice(0,2),16);
      const g = parseInt(h.slice(2,4),16);
      const b = parseInt(h.slice(4,6),16);
      return `${r},${g},${b}`;
    }
    // rgb/rgba
    m = c.match(/^rgba?\(([^)]+)\)$/i);
    if (m){
      const parts = m[1].split(',').map(s=>s.trim());
      const r = Math.max(0, Math.min(255, parseInt(parts[0],10)||0));
      const g = Math.max(0, Math.min(255, parseInt(parts[1],10)||0));
      const b = Math.max(0, Math.min(255, parseInt(parts[2],10)||0));
      return `${r},${g},${b}`;
    }
    return '0,255,136'; // fallback RG green
  }

  function applyAccent(color){
    if (!color) return;
    const rgb = parseColorToRGBStr(color);
    __radioVizAccentRGB = rgb.split(',').map(Number);
    window.__radioVizAccentRGB = __radioVizAccentRGB;
    if (dGif) {
      const [r, g, b] = __radioVizAccentRGB.map(value => value / 255);
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const delta = max - min;
      let hue = 0;
      if (delta) {
        if (max === r) hue = 60 * (((g - b) / delta) % 6);
        else if (max === g) hue = 60 * (((b - r) / delta) + 2);
        else hue = 60 * (((r - g) / delta) + 4);
      }
      if (hue < 0) hue += 360;
      dGif.style.filter = `grayscale(1) brightness(.8) sepia(1) saturate(3) hue-rotate(${Math.round(hue - 39)}deg)`;
      window.rgPioneer?.sync();
    }
    [
      document.getElementById('radioWindow'),
      document.getElementById('pioneerPicker'),
      document.getElementById('ceqPanel'),
      // Staciju saraksts tonēts tajā pašā albuma / skina krāsā.
      document.getElementById('stationOverlay'),
      // The dock's radio icon wears the same accent as the player (skin / album).
      document.getElementById('radioIdleBtn'),
      document.getElementById('radioToggle')
    ].filter(Boolean).forEach(target => {
      target.style.setProperty('--radio-accent', color);
      target.style.setProperty('--radio-accent-rgb', rgb);
    });
    accentEl.value = color;
  }

  function getSaved(){
    return {
      name: themeName(localStorage.getItem(STORAGE.name) || ALBUM_TONE),
      accent: localStorage.getItem(STORAGE.accent) || '#1ed760',
      accentMode: localStorage.getItem(STORAGE.accentMode) || 'album',
      enabled: localStorage.getItem(STORAGE.enabled) === '1'
    };
  }

  // Accept the old separator in saved Pixel themes.
  function themeName(name){ return String(name || '').replace(/^Pixel \u00b7 /, 'Pixel '); }

  function isEnabled(){
    return localStorage.getItem(STORAGE.enabled) === '1';
  }
  function setEnabled(v){
    localStorage.setItem(STORAGE.enabled, v ? '1' : '0');
  }

  function setSaved({name, accent, accentMode, enabled}){
    if (name) localStorage.setItem(STORAGE.name, name);
    if (accent != null) localStorage.setItem(STORAGE.accent, accent);
    if (accentMode != null) localStorage.setItem(STORAGE.accentMode, accentMode);
    if (enabled != null) localStorage.setItem(STORAGE.enabled, enabled ? '1' : '0');
  }

  // Remove the old purple/glass presets once and start from the modern picker.
  (function themeMigration(){
    const VER_KEY = 'rg_theme_version';
    const VER = '7';
    if (localStorage.getItem(VER_KEY) === VER) return;
    localStorage.setItem(VER_KEY, VER);
    localStorage.setItem(STORAGE.name, ALBUM_TONE);
    localStorage.setItem(STORAGE.accent, '#1ed760');
    localStorage.setItem(STORAGE.accentMode, 'album');
    localStorage.removeItem('rg_theme_glass');
    localStorage.setItem(STORAGE.enabled, '1');
  })();

  const FIXED_ACCENTS = {
    green: '#1ed760',
    warm: '#f59a45',
    ice: '#58c7f3',
    mono: '#d7ded9'
  };
  let lastAlbumAccentKey = '';

  function setAccentModeActive(mode){
    accentModeEl.querySelectorAll('[data-accent-mode]').forEach(button => {
      const active = button.dataset.accentMode === mode;
      button.classList.toggle('active', active);
      button.setAttribute('aria-checked', active ? 'true' : 'false');
    });
  }

  function applyAlbumSurface(color){
    const rw = document.getElementById('radioWindow');
    if (!rw) return;
    rw.style.setProperty('--radio-ambient-rgb', parseColorToRGBStr(color));
    const values = parseColorToRGBStr(color).split(',').map(Number);
    const [r, g, b] = values;
    const theme = findTheme(getSaved().name);
    const base = theme?.surfaceRGB || [5,7,6];
    const image = theme?.image ? new URL(theme.image, document.baseURI).href : '';
    const dark = values.map(value => Math.max(3, Math.round(value * .13)));
    rw.style.setProperty('background-color', `rgb(${dark[0]},${dark[1]},${dark[2]})`, 'important');
    rw.style.setProperty(
      'background-image',
      image
        ? `linear-gradient(112deg, rgba(${r},${g},${b},.28), rgba(${base[0]},${base[1]},${base[2]},.86) 58%, rgba(${r},${g},${b},.17)), url("${image}")`
        : `linear-gradient(112deg, rgba(${r},${g},${b},.34), rgba(${dark[0]},${dark[1]},${dark[2]},.96) 72%)`,
      'important'
    );
    rw.style.setProperty('background-position', 'center', 'important');
    rw.style.setProperty('background-size', 'cover', 'important');
    rw.style.setProperty('background-repeat', 'no-repeat', 'important');
  }

  const PIONEER_ICE = '#a8d8ff';
  const AMP_ACCENT = '#56c98f'; // Amp's one accent (restrained emerald), like Pioneer's fixed ice
  function applyAlbumColor(color, second = '', known = true){
    function isBrownish(color){
      const hex = /^#([0-9a-f]{6})$/i.exec(String(color).trim()), v = hex ? [0, 2, 4].map(i => parseInt(hex[1].slice(i, i + 2), 16)) : (String(color).match(/\d+(\.\d+)?/g) || []).slice(0, 3).map(Number);
      if (v.length < 3) return false;
      const [r, g, b] = v.map(x => x / 255);
      const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
      if (!d) return false;
      const sat = d / (1 - Math.abs(2 * l - 1));
      let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360;
      return h >= 8 && h <= 50 && (l < .5 || sat < .55);
    }
    // Brown is never worn: the cover's other colour then, else grey. No hue the cover lacks is invented.
    if (color && isBrownish(color)) { color = second && !isBrownish(second) ? second : '#d2d2d2'; second = ''; }
    // Albuma krāsa atnāk asinhroni; ja tas notiek atvēršanas lidojuma laikā,
    // pilna pārzīmēšana bloķēja ~180 ms un lidojums noraustījās — tā gaida
    // lidojuma beigas (pārējā pārzīmēšana notiek uzreiz, lai stāvoklis ir pareizs).
    if(document.body.classList.contains('radio-anim')){
      clearInterval(applyAlbumColor._wait);
      applyAlbumColor._wait=setInterval(()=>{
        if(document.body.classList.contains('radio-anim'))return;
        clearInterval(applyAlbumColor._wait);applyAlbumColor._wait=0;applyAlbumColor(color, second, known);
      },120);
      return;
    }
    albumColor=color;
    // The header follows the album independently of the player's fixed palette.
    // (a cover that could not be read gives the header nothing, so it keeps the theme's colour)
    const rw = document.getElementById('radioWindow');
    rw?.style.setProperty('--radio-album-color', known ? color : '');
    rw?.style.setProperty('--radio-album-second', known ? second : '');
    // Pioneer keeps its fixed icy display colour (the reference deck), so an album colour never repaints it.
    if (appearance.layout === 'pioneer' || appearance.layout === 'amp' || getSaved().accentMode !== 'album') return;
    applyAccent(color);
    applyAlbumSurface(color);
    paintAppearance();
  }

  // The cover's own colours, by the principle of ytm-rs art.rs `analyse` (RG Music's tint comes from there; the
  // user asked for the same here), with its numbers. Bright saturated pixels vote by hue in twelve sectors; the
  // strongest sector with its neighbours, if it covers a real share of the cover, is the accent, and the next one
  // clear of it the second colour. A cover with colour but nothing vivid gives its mean, lifted within a bound and
  // faded toward grey as the colour drains; a grey cover stays grey. No hue the cover lacks is invented (before:
  // Vibrant, an 8x8 average and a list of fallback colours, which gave a white cover Spotify green).
  function albumHues(px){
    const step = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const bins = Array.from({length: 12}, () => [0, 0, 0, 0, 0]), sum = [0, 0, 0];
    let n = 0, chroma = 0, vivid = 0;
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] < 180) continue;
      const r = px[i] / 255, g = px[i + 1] / 255, b = px[i + 2] / 255, max = Math.max(r, g, b), d = max - Math.min(r, g, b);
      n++; sum[0] += r; sum[1] += g; sum[2] += b; chroma += d;
      if (max <= .45) continue;
      const score = (d / max) ** 2 * (1 - Math.abs(max - .75)) * step(.45, .6, max);
      if (score <= .05) continue;
      const hue = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4, bin = bins[Math.min(11, Math.floor(hue * 2))];
      bin[0] += r * score; bin[1] += g * score; bin[2] += b * score; bin[3] += score; bin[4]++; vivid++;
    }
    if (!n) return { accent: '#d2d2d2', second: '' };
    const mean = sum.map(v => v / n * 255), neutral = (.299 * mean[0] + .587 * mean[1] + .114 * mean[2]) / 255 > .6 ? 140 : 210;
    // lifted to read on a dark surface, by no more than `cap`; a colour still dark to the eye is washed toward white
    const hex = (c, cap) => {
      const k = Math.min(cap, Math.max(1, 220 / Math.max(c[0], c[1], c[2], 1)));
      c = c.map(v => Math.min(255, v * k));
      const l = .299 * c[0] + .587 * c[1] + .114 * c[2], t = Math.min(1, Math.max(0, (90 - l) / (255 - l)));
      return '#' + c.map(v => Math.round(v + (255 - v) * t).toString(16).padStart(2, '0')).join('');
    };
    const group = i => [11, 0, 1].reduce((g, k) => g.map((v, c) => v + bins[(i + k) % 12][c]), [0, 0, 0, 0, 0]);
    const groups = bins.map((bin, i) => { const g = group(i); return bin[3] * 4 >= g[3] && g[4] / n >= .015 ? g : null; });
    const best = at => groups.reduce((top, g, i) => g && (at < 0 || Math.min((i - at + 12) % 12, (at - i + 12) % 12) >= 3) && (top < 0 || g[3] > groups[top][3]) ? i : top, -1);
    const first = best(-1), other = first < 0 ? -1 : best(first), of = g => hex(g.slice(0, 3).map(v => v / g[3] * 255), 3.5);
    // Skin is not a cover's colour (the user: a white sleeve with turquoise type and a tanned figure gave the tan):
    // a warm, half-saturated first colour gives way to the other one, which then leads; a vivid orange stays first.
    const skin = g => { const c = g.slice(0, 3).map(v => v / g[3]), max = Math.max(...c), d = max - Math.min(...c), hue = 60 * (max === c[0] ? ((c[1] - c[2]) / d + 6) % 6 : 9); return hue >= 8 && hue <= 48 && d / max < .62; };
    // (colour: how much colour the cover carries, 0..1; the backdrop's tint scales with it)
    const colour = step(.05, .26, Math.min(1, chroma / n + vivid / n * .35)), keep = Math.min(1, colour * 2);
    if (first >= 0 && other >= 0 && skin(groups[first]) && !skin(groups[other])) return { accent: of(groups[other]), second: of(groups[first]), colour };
    if (first >= 0) return { accent: of(groups[first]), second: other >= 0 ? of(groups[other]) : '', colour };
    const grey = hex([neutral, neutral, neutral], 1);
    if (colour <= 0) return { accent: grey, second: '', colour };
    const wash = hex(mean, 3).slice(1).match(/../g).map(v => parseInt(v, 16));
    return { accent: hex(wash.map(v => neutral + (v - neutral) * keep), 1), second: '', colour };
  }

  // The page's backdrop under an album: index.html (__mkAlbumBackdrop), shared with RG Music
  // The backdrop changes together with the header's colours, which settle up to a second after the cover: it waits
  // for the page's album tone to change, and goes by itself if the page is not following the album or its tone
  // stays the same. No fade: a fade of the whole window held back everything else that changed with it (the user).
  let albumArt = '', albumArtShown = null, pageTone = '', pageTimer = 0;
  function showAlbumArt(){
    clearTimeout(pageTimer);
    if (albumArtShown === albumArt) return;
    albumArtShown = albumArt;
    if (albumArt) document.documentElement.style.setProperty('--mk-album-art', 'url("' + albumArt + '")');
    document.documentElement.toggleAttribute('data-album-art', !!albumArt);
  }
  function queueAlbumArt(){
    const root = document.documentElement;
    pageTone = root.style.getPropertyValue('--hxr-glow-a'); clearTimeout(pageTimer);
    if (root.hasAttribute('data-album-glow')) pageTimer = setTimeout(showAlbumArt, 1500); else showAlbumArt();
  }
  new MutationObserver(() => {
    if (albumArt !== albumArtShown && document.documentElement.style.getPropertyValue('--hxr-glow-a') !== pageTone) showAlbumArt();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });

  function updateAlbumAccent(detail = {}){
    const visibleCover = document.getElementById('npCover');
    const coverUrl = String(detail.coverUrl || visibleCover?.currentSrc || visibleCover?.src || '');
    const seed = `${detail.artist || ''}|${detail.title || ''}|${coverUrl}`;
    if (seed === lastAlbumAccentKey) return;
    lastAlbumAccentKey = seed;

    const fallback = () => {
      if (seed === lastAlbumAccentKey) { albumArt = ''; queueAlbumArt(); applyAlbumColor(safeColor(appearance.cardAccent, '#d2d2d2'), '', false); }
    };
    if (!coverUrl) {
      fallback();
      return;
    }

    const probe = new Image();
    probe.crossOrigin = 'anonymous';
    probe.decoding = 'async';
    probe.onload = () => {
      if (seed !== lastAlbumAccentKey) return;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 64;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        context.drawImage(probe, 0, 0, 64, 64);
        const pixels = context.getImageData(0, 0, 64, 64).data, found = albumHues(pixels);
        applyAlbumColor(found.accent, found.second);
        // the backdrop is made when the page is idle, once per cover: never in the way of the radio's own work
        (window.requestIdleCallback || setTimeout)(() => {
          if (seed !== lastAlbumAccentKey) return;
          window.__mkAlbumBackdrop(pixels, found.accent, found.colour, coverUrl + '|' + found.accent).then(art => {
            if (seed !== lastAlbumAccentKey) return;
            albumArt = art; queueAlbumArt();
          });
        }, { timeout: 800 });
      } catch (_) {
        fallback();
      }
    };
    probe.onerror = fallback;
    probe.src = coverUrl;
  }

  function applyAccentMode(mode, persist = true){
    const nextMode = ['off', 'album', 'green', 'warm', 'ice', 'mono', 'custom', 'card'].includes(mode) ? mode : 'off';
    if (persist) {
      setEnabled(true);
      setSaved({ accentMode: nextMode });
    }
    setAccentModeActive(nextMode);
    if (nextMode === 'album' || appearance.layout === 'pioneer') {
      lastAlbumAccentKey = '';
      updateAlbumAccent({
        artist: document.getElementById('npArtist')?.textContent || '',
        title: document.getElementById('npTitle')?.textContent || '',
        coverUrl: document.getElementById('npCover')?.src || ''
      });
      return;
    }
    applyGlassIntensity(0, findTheme(getSaved().name));
    applyAccent(nextMode === 'card' ? safeColor(appearance.cardAccent,'#53c9e8') : nextMode === 'custom' ? getSaved().accent : (nextMode === 'off' ? '#1ed760' : FIXED_ACCENTS[nextMode]));
    paintAppearance();
  }

  document.addEventListener('rg-now-playing-art', event => updateAlbumAccent(event.detail || {}));

  function findTheme(name){
    name=themeName(name);
    if(name==='Mana kartīte')return {...THEMES[0],name,chip:safeColor(appearance.cardAccent,'#53c9e8')};
    return THEMES.find(t => t.name.toLowerCase() === String(name||'').toLowerCase()) || THEMES.find(t=>t.album);
  }

  function applyTheme(name){
    const theme = findTheme(name);
    Object.entries(theme.vars || {}).forEach(([k,v]) => setVar(k,v));
    const saved = getSaved();
    applyGlassIntensity(0, theme);
    setSaved({name: theme.name});
    highlightActive(theme.name);
    applyAccentMode(saved.accentMode, false);
    paintAppearance();
  }

  function highlightActive(name){
    [...listEl.querySelectorAll('.theme-item')].forEach(el => {
      const active = el.dataset.name === name;
      el.classList.toggle('active', active);
      el.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    syncCardChoice();
  }

  function renderList(){
    listEl.innerHTML = '';
    const saved = getSaved();

    THEMES.forEach(t => {
      const row = document.createElement('button');
      row.type = 'button';
      row.setAttribute('role', 'option');
      row.className = 'theme-item' + (saved.name === t.name ? ' active' : '');
      if (t.isDefault) row.classList.add('is-default');
      row.dataset.name = t.name;
      row.dataset.category = t.pixel ? 'pixel' : t.image ? 'photos' : 'colors';
      // A re-render keeps the chosen filter (it used to show every background again on each open).
      const shownFilter = document.querySelector('.radio-theme-filters [aria-pressed="true"]')?.dataset.themeFilter || 'all';
      row.hidden = shownFilter !== 'all' && row.dataset.category !== shownFilter;
      const previewAsset = t.preview || t.image;
      const previewUrl = previewAsset ? new URL(previewAsset, document.baseURI).href : '';
      row.style.setProperty('--theme-preview',t.background||'linear-gradient(#16211d,#070b09)');
      row.innerHTML = `
        <span class="theme-card-shade"></span>
        <span class="theme-card-copy">
          <strong>${t.name}</strong>
          <small>${t.description}</small>
        </span>
        <span class="theme-check" aria-hidden="true">✓</span>
      `;
      if(previewUrl){const img=document.createElement('img');img.className='theme-photo';img.alt='';img.loading='lazy';img.decoding='async';img.width=480;img.height=96;img.src=previewUrl;row.prepend(img);}
      row.addEventListener('click', (e)=>{
        e.stopPropagation();
        setEnabled(true);
        setSaved({
          name: t.name,
          accentMode: t.pixel?'custom':getSaved().accentMode,
          ...(t.pixel?{accent:t.chip}:{})
        });
        if(t.pixel){appearance.layout='pixel';lookVizFamily='new';setVizStyle(31);localStorage.setItem('rg_pixel_wave_v1','1');}
        else if(t.image&&appearance.layout==='pixel'){appearance.layout='clean';}
        applyTheme(t.name);
      });
      listEl.appendChild(row);
    });
  }

  // The editor sits over the radio's own width, just above it, so the radio itself is the live preview.
  // Only when there is no room above (short screens) does it fall back to a centred sheet.
  function positionPanel(){
    const radio = document.getElementById('radioWindow');
    // offset* ignore the radio's open/morph transforms, which made the sheet a few px narrower than the radio.
    const r = radio && {left:radio.offsetLeft, top:radio.offsetTop, width:radio.offsetWidth, height:radio.offsetHeight};
    // Amp draws its visible frame inset inside the radio window: line up with that frame.
    const shell = radio?.querySelector?.(':scope[data-radio-layout="amp"] .amp-shell');
    if (r && shell?.offsetWidth) { let x = 0, el = shell; while (el && el !== radio) { x += el.offsetLeft; el = el.offsetParent; } if (el === radio) { r.left += x; r.width = shell.offsetWidth; } }
    const vw = window.innerWidth, vh = window.innerHeight, z = parseFloat(getComputedStyle(panel).zoom) || 1;   // its own px are the window's / z (index.html --rg-dock)
    const above = r && r.height ? r.top - 24 : 0;
    const docked = above >= 300;
    const pw = docked ? Math.max(Math.min(r.width, vw - 24), Math.min(720, vw - 24)) : Math.min(920, vw - 24);
    const ph = docked ? above : Math.min(900, vh - 24);
    panel.classList?.toggle('is-docked', docked);
    panel.style.width = pw / z + 'px';
    panel.style.maxHeight = ph / z + 'px';
    panel.style.height = panel.dataset?.step === 'layout' ? 'auto' : ph / z + 'px';
    panel.style.left = Math.max(12, docked ? r.left + (r.width - pw) / 2 : (vw - pw) / 2) / z + 'px';
    panel.style.top = (panel.dataset?.step === 'layout' ?
        Math.max(12, docked ? r.top - panel.offsetHeight * z - 12 : (vh - panel.offsetHeight * z) / 2) : 12) / z + 'px';
  }

  function openPanel(){
    spectrumMoveEnabled=false;spectrumDrag=null;
    lookVizFamily=null;lookPioneerBefore=localStorage.getItem('mkRadioPioneer')||'original';
    lookBefore=lookSnapshot();
    imageCropDraft={...appearance.imageCrops};
    buildLookControls();
    simplifyLookMenu();
    lookSteps?.go('layout');
    syncLookControls();
    panel.classList.add('open');
    panel.setAttribute('aria-hidden','false');
    renderList();
    setAccentModeActive(getSaved().accentMode);
    requestAnimationFrame(()=>{positionPanel();syncLayoutPreview();paintImagePosition();});
    if(!openPanel.ro&&typeof ResizeObserver==='function'){openPanel.ro=new ResizeObserver(()=>{if(panel.classList.contains('open'))positionPanel();});openPanel.ro.observe(document.getElementById('radioWindow'));}
  }
  function closePanel(){
    imageCropDraft=null;imageDrag=null;spectrumMoveEnabled=false;spectrumDrag=null;
    if(lookBefore){const previous=lookBefore;lookBefore=null;if(window.rgPioneer&&localStorage.getItem('mkRadioPioneer')!==lookPioneerBefore)window.rgPioneer.select(lookPioneerBefore);lookVizFamily=null;applyLookSettings(previous);}
    panel.classList.remove('open');
    panel.setAttribute('aria-hidden','true');
  }

  // Image framing is part of the shared profile. Read the old device store only for migration.
  const IMAGE_CROP_KEY='rg_radio_image_crop_v1';
  function cleanImageCrop(value){
    if(!value||![value.x,value.y,value.zoom].every(Number.isFinite))return null;
    return {x:clamp(value.x,-.75,.75),y:clamp(value.y,-2,2),zoom:clamp(value.zoom,.6,2)};
  }
  function readImageCrops(){
    try{const data=JSON.parse(localStorage.getItem(IMAGE_CROP_KEY)||'{}');return Object.fromEntries(Object.entries(data).slice(-100).filter(([key,value])=>key.length<2000&&cleanImageCrop(value)).map(([key,value])=>[key,cleanImageCrop(value)]));}catch(_){return {};}
  }
  function stableImageKey(source){
    try{const url=new URL(source,document.baseURI),start=url.pathname.indexOf('/kalendars/');return start<0?'':url.pathname.slice(start+1);}catch(_){return '';}
  }
  function cleanImageCrops(value){
    if(!value||typeof value!=='object'||Array.isArray(value))return {};
    return Object.fromEntries(Object.entries(value).filter(([key,crop])=>key.startsWith('kalendars/')&&key.length<=500&&cleanImageCrop(crop)).slice(-32).map(([key,crop])=>[key,cleanImageCrop(crop)]));
  }
  function legacyImageCrops(owner){
    const result={};for(const [key,crop] of Object.entries(readImageCrops())){try{const [person,source]=JSON.parse(key),image=stableImageKey(source);if(person===owner&&image)result[image]=crop;}catch(_){}}
    return cleanImageCrops(result);
  }
  let imageCropDraft=null,imageDrag=null,imageSource='',imageMetrics=null,imageLoading='';
  const imageSizes=new Map();
  function imageCropKey(){return stableImageKey(imageSource);}
  function imageGeometry(width,height,naturalWidth,naturalHeight,crop,position='center'){
    const scale=Math.max(width/naturalWidth,height/naturalHeight),zoom=crop?.zoom||1;
    const w=naturalWidth*scale*zoom,h=naturalHeight*scale*zoom;
    const limitX=(w/width+1)/2-Math.min(w/width,1)*.25,limitY=(h/height+1)/2-Math.min(h/height,1)*.25;
    const x=clamp(crop?.x??(position==='left'?(w-width)/(2*width):position==='right'?(width-w)/(2*width):0),-limitX,limitX);
    const y=clamp(crop?.y??(position==='top'?(h-height)/(2*height):position==='bottom'?(height-h)/(2*height):0),-limitY,limitY);
    return {width:w,height:h,left:(width-w)/2+x*width,top:(height-h)/2+y*height,x,y,zoom};
  }
  // The window's layout size (offsetWidth/Height): a bounding rect read while the open/close animation still scales
  // the window gave an image a few % too small, which then stayed short of the right edge.
  function windowSize(el){return el?{width:el.offsetWidth,height:el.offsetHeight}:null;}
  function currentImageCrop(){
    const r=windowSize(document.getElementById('radioWindow'));
    if(!r?.width||!r.height||!imageMetrics)return null;
    return imageGeometry(r.width,r.height,imageMetrics.width,imageMetrics.height,(imageCropDraft||appearance.imageCrops)[imageCropKey()],appearance.position);
  }
  // Measures #radioWindow: read it at its final size even while the
  // reveal is still growing it out of the dock button (MinkaMotion.atRest).
  function paintImagePosition(){return window.MinkaMotion?.atRest?window.MinkaMotion.atRest('radio',paintImagePositionNow):paintImagePositionNow();}
  // The skin image is laid out in px for the window's size, so it follows every resize of the window. It used to
  // start following only once the look panel had been opened: a window that grew later kept the old width and
  // showed a bare band at its right edge.
  if(typeof ResizeObserver==='function'&&document.getElementById('radioWindow'))new ResizeObserver(()=>paintImagePosition()).observe(document.getElementById('radioWindow'));
  function paintImagePositionNow(){
    const rw=document.getElementById('radioWindow'),preview=document.getElementById('radioLookPreview'),tools=document.getElementById('radioImageTools');
    const geometry=currentImageCrop(),enabled=appearance.layout!=='pioneer'&&!!imageSource;
    if(tools)tools.hidden=!enabled;
    if(preview){preview.classList.toggle('is-positionable',enabled&&!!geometry);preview.tabIndex=spectrumMoveEnabled||(enabled&&geometry)?0:-1;}
    const slider=document.getElementById('radioImageZoom'),reset=document.getElementById('radioImageReset'),hint=document.getElementById('radioImageHint');
    if(slider){slider.disabled=!geometry;slider.value=Math.round((geometry?.zoom||1)*100);document.getElementById('radioImageZoomValue').textContent=slider.value+'%';}
    if(reset)reset.disabled=!geometry;
    if(hint)hint.textContent=geometry?(window.__mkUnifiedMedia?.getSession()?'Velc attēlu priekšskatījumā. Saglabājas tavā profilā visās ierīcēs.':'Velc attēlu priekšskatījumā. Ielogojies, lai saglabātu visās ierīcēs.'):'Ielādē attēlu…';
    // Amp draws three floating panes on a transparent window; the skin image
    // never shows there, so its backing colour must not either — otherwise the
    // window becomes a full-width dark band with hard edges beside the panes.
    const ampWindow=appearance.layout==='amp';
    if(rw&&ampWindow)['background-color','background-size','background-position','background-repeat'].forEach(p=>rw.style.removeProperty(p));
    if(!enabled||!geometry||!rw)return;
    const r=windowSize(rw);
    for(const el of [rw,preview]){
      if(!el||(el===rw&&ampWindow))continue;
      const ratio=el===rw?1:el.offsetWidth/r.width;if(!ratio)continue;
      el.style.setProperty('background-size',`100% 100%,100% 100%,${geometry.width*ratio}px ${geometry.height*ratio}px`,'important');
      el.style.setProperty('background-position',`center,center,${geometry.left*ratio}px ${geometry.top*ratio}px`,'important');
      el.style.setProperty('background-repeat','no-repeat','important');
      el.style.setProperty('background-color','#0a1015','important');
    }
  }
  function prepareImagePosition(background){
    const url=appearance.layout==='pioneer'?'':background.match(/^url\("([^"]+)"\)$/)?.[1]||'';
    imageSource=url;imageMetrics=imageSizes.get(url)||null;
    if(url&&!imageMetrics&&imageLoading!==url&&typeof Image==='function'){
      imageLoading=url;const img=new Image();img.decoding='async';
      img.onload=()=>{if(img.naturalWidth&&img.naturalHeight){imageSizes.set(url,{width:img.naturalWidth,height:img.naturalHeight});if(imageSizes.size>24)imageSizes.delete(imageSizes.keys().next().value);}if(imageSource===url){imageMetrics=imageSizes.get(url);paintImagePosition();}if(imageLoading===url)imageLoading='';};
      img.onerror=()=>{if(imageLoading===url)imageLoading='';if(imageSource===url){const hint=document.getElementById('radioImageHint');if(hint)hint.textContent='Attēlu neizdevās ielādēt.';}};
      img.src=url;
    }
    paintImagePosition();
  }
  function changeImageCrop(value){
    if(!imageCropDraft||!imageSource)return;
    imageCropDraft[imageCropKey()]=cleanImageCrop(value);paintImagePosition();
  }
  function cleanVizPositions(value){
    const result={};
    for(const layout of ['classic','clean','pioneer','pixel','amp']){
      const point=value?.[layout];if(point&&Number.isFinite(point.x)&&Number.isFinite(point.y))result[layout]={x:clamp(point.x,-1,1),y:clamp(point.y,-1,1)};
    }
    return result;
  }
  function placeSpectrum(){return window.MinkaMotion?.atRest?window.MinkaMotion.atRest('radio',placeSpectrumNow):placeSpectrumNow();}
  function placeSpectrumNow(){
    const rw=document.getElementById('radioWindow'),monitor=rw?.querySelector?.('.monitor-frame');
    if(!monitor||!rw.getBoundingClientRect)return;
    monitor.style.removeProperty('translate');
    const frame=rw.getBoundingClientRect(),box=monitor.getBoundingClientRect();if(!frame.width||!frame.height)return;
    // The skin can be Pioneer while the engine draws no Pioneer display (the #rmx skeleton): fall back to the window.
    const boundary=(rw.dataset.radioLayout==='pioneer'&&rw.querySelector('.pioneer-display')||rw).getBoundingClientRect();
    const point=appearance.vizPositions?.[appearance.layout]||{x:0,y:0};
    const x=clamp(point.x*frame.width,Math.min(0,boundary.left+6-box.left),Math.max(0,boundary.right-6-box.right));
    const y=clamp(point.y*frame.height,Math.min(0,boundary.top+6-box.top),Math.max(0,boundary.bottom-6-box.bottom));
    monitor.style.setProperty('translate',`${x}px ${y}px`,'important');
    window.rgPioneerLayout?.syncMatrix?.();
    return {x:x/frame.width,y:y/frame.height};
  }
  function changeSpectrumPosition(point){
    appearance.vizPositions={...appearance.vizPositions,[appearance.layout]:{x:clamp(point.x,-1,1),y:clamp(point.y,-1,1)}};
    const actual=placeSpectrum();if(actual)appearance.vizPositions[appearance.layout]=actual;
    syncLayoutPreview();
  }
  function syncSpectrumMoveControls(){
    const preview=document.getElementById('radioLookPreview'),toggle=document.getElementById('radioMoveSpectrum');
    if(!preview||!toggle)return;
    toggle.setAttribute('aria-pressed',String(spectrumMoveEnabled));
    preview.classList.toggle('is-spectrum-positionable',spectrumMoveEnabled);
    const hint=document.getElementById('radioSpectrumMoveHint');
    if(hint)hint.textContent=spectrumMoveEnabled?'Velc spektru priekšskatījumā. Fons šajā režīmā paliek savā vietā.':'Ieslēdz, lai priekšskatījumā pārvietotu spektru.';
    preview.setAttribute('aria-label',spectrumMoveEnabled?'Spektra novietojums. Velc vai lieto bulttaustiņus.':appearance.layout==='pioneer'?'Pioneer atskaņotāja priekšskatījums.':'Fona attēla novietojums. Velc attēlu vai lieto bulttaustiņus.');
    if(spectrumMoveEnabled)preview.tabIndex=0;
  }
  function wireImagePosition(){
    const preview=document.getElementById('radioLookPreview'),slider=document.getElementById('radioImageZoom');
    preview.addEventListener('pointerdown',event=>{
      if(spectrumMoveEnabled){
        if(event.button!==0||vizStyle===MK_NO_VIZ)return;
        const rect=preview.getBoundingClientRect(),point=placeSpectrum()||{x:0,y:0};
        spectrumDrag={id:event.pointerId,x:event.clientX,y:event.clientY,width:rect.width,height:rect.height,point};
        preview.setPointerCapture(event.pointerId);event.preventDefault();preview.focus({preventScroll:true});return;
      }
      const crop=currentImageCrop();if(event.button!==0||!crop||!imageSource)return;
      const rect=preview.getBoundingClientRect();
      imageDrag={id:event.pointerId,key:imageCropKey(),x:event.clientX,y:event.clientY,width:rect.width,height:rect.height,crop};
      preview.setPointerCapture(event.pointerId);preview.classList.add('is-dragging');event.preventDefault();preview.focus({preventScroll:true});
    });
    preview.addEventListener('pointermove',event=>{
      if(spectrumMoveEnabled){
        const drag=spectrumDrag;if(drag?.id===event.pointerId)changeSpectrumPosition({x:drag.point.x+(event.clientX-drag.x)/drag.width,y:drag.point.y+(event.clientY-drag.y)/drag.height});return;
      }
      if(!imageDrag||imageDrag.id!==event.pointerId||imageDrag.key!==imageCropKey())return;
      const drag=imageDrag;
      changeImageCrop({x:drag.crop.x+(event.clientX-drag.x)/drag.width,y:drag.crop.y+(event.clientY-drag.y)/drag.height,zoom:drag.crop.zoom});
    });
    const end=()=>{imageDrag=null;spectrumDrag=null;preview.classList.remove('is-dragging');};
    preview.addEventListener('pointerup',end);preview.addEventListener('pointercancel',end);preview.addEventListener('lostpointercapture',end);
    preview.addEventListener('keydown',event=>{
      if(spectrumMoveEnabled){
        const step=event.shiftKey?.05:.01,delta={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[event.key];
        if(delta||event.key==='Home'){event.preventDefault();const point=placeSpectrum()||{x:0,y:0};changeSpectrumPosition(event.key==='Home'?{x:0,y:0}:{x:point.x+delta[0],y:point.y+delta[1]});}return;
      }
      const crop=currentImageCrop();if(!crop||!imageSource)return;
      const step=event.shiftKey?.05:.01,delta={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[event.key];
      if(!delta&&event.key!=='Home')return;event.preventDefault();
      changeImageCrop(event.key==='Home'?{x:0,y:0,zoom:1}:{x:crop.x+delta[0],y:crop.y+delta[1],zoom:crop.zoom});
    });
    slider.addEventListener('input',()=>{const crop=currentImageCrop();if(crop)changeImageCrop({x:crop.x,y:crop.y,zoom:Number(slider.value)/100});});
    document.getElementById('radioImageReset').onclick=()=>changeImageCrop({x:0,y:0,zoom:1});
  }

  const LOOK_KEY='rg_radio_appearance_v1';
  const LOOK_DEFAULTS={darkness:64,tint:28,glass:24,glow:45,layout:'classic',ampVis:'webamp',metalColor:'#9ca4aa',metalLight:50,metalShine:65,pioneerPixels:false,vizFrame:'auto',position:'center',text:'#f3f7f5',background:'',cardName:'',imageCrops:{},vizPositions:{}};
  let appearance;try{appearance={...LOOK_DEFAULTS,...JSON.parse(localStorage.getItem(LOOK_KEY)||'{}')};}catch(_){appearance={...LOOK_DEFAULTS};}
  appearance.imageCrops=cleanImageCrops(appearance.imageCrops);
  appearance.vizPositions=cleanVizPositions(appearance.vizPositions);
  let spectrumMoveEnabled=false,spectrumDrag=null;
  let lookVizFamily=null,lookPioneerBefore='original';
  let lookBefore=null,albumColor='#53c9e8',applyingProfile=false;
  const safeColor=(value,fallback='#f3f7f5')=>/^#[\da-f]{6}$/i.test(value||'')?value:fallback;
  function safeBackground(value){
    if(typeof value!=='string'||value.length>1600)return '';
    if(/^linear-gradient\([\w\s.,%#()+-]+\)$/.test(value)&&CSS.supports('background-image',value))return value;
    const m=value.match(/^url\("([^"]+)"\)$/);if(m){try{const u=new URL(m[1],location.href);if(u.origin===location.origin&&u.pathname.includes('/kalendars/')&&!/[\n\r]/.test(value))return `url("${u.href}")`;}catch(_){}}
    return '';
  }
  function paintAppearance(){
    // One look change reaches here up to four times (accent mode, theme,
    // settings, controls). While applyLookSettings runs, every call is
    // batched into its single final paint: one set of style writes, one
    // set of geometry reads, instead of a write→read→write cycle per pass.
    if(applyingProfile)return;
    const rw=document.getElementById('radioWindow');if(!rw)return;
    // Termināļa spektri pieder tikai savam skatam; citā skatā – tā skata parastais spektrs.
    if(isTermViz(vizStyle)&&!termVizFor(appearance.layout).includes(vizStyle)){if(lookVizFamily==='term')lookVizFamily=null;setVizStyle(appearance.layout==='pixel'?31:MK_DEFAULT_VIZ);}
    const previousLayout=rw.dataset.radioLayout;
    // One skeleton for every skin on the desktop (#rmx): the skin is only a look (data-radio-skin) and the engine
    // underneath is always the classic console, so no layout builds its own shell, loop or controls. The phone keeps
    // its own radio and its layouts.
    const skin=['classic','clean','pioneer','pixel','amp'].includes(appearance.layout)?appearance.layout:'classic';
    const skeleton=!!document.getElementById('rmx')&&!(window.isRadioMobileView&&window.isRadioMobileView());
    rw.dataset.radioLayout=skeleton?'classic':skin;
    const hadSkin = !!rw.dataset.radioSkin;
    if(skeleton)rw.dataset.radioSkin=skin;else delete rw.dataset.radioSkin;
    if (hadSkin !== skeleton && window.__mkRadioAnalyser?.()) tuneRadioAnalyser();
    rw.dataset.vizFrame=['on','off'].includes(appearance.vizFrame)?appearance.vizFrame:'auto';
    const lookButton=document.getElementById('themeBtn');
    if(lookButton){const home=rw.querySelector(rw.dataset.radioLayout==='pioneer'?'.bottom-console':rw.dataset.radioLayout==='amp'?'.amp-eq-tools':['clean','pixel'].includes(rw.dataset.radioLayout)?'.control-panel':'.tech-panel .branding');if(home&&lookButton.parentElement!==home)home.prepend(lookButton);}
    const saved=getSaved(),theme=findTheme(saved.name);
    const background=saved.name==='Mana kartīte'?safeBackground(appearance.background):(theme.image?`url("${new URL(theme.image,document.baseURI).href}")`:theme.background||'');
    const color=appearance.layout==='pioneer'?PIONEER_ICE:appearance.layout==='amp'?AMP_ACCENT:saved.accentMode==='album'?albumColor:saved.accentMode==='card'?safeColor(appearance.cardAccent,'#53c9e8'):saved.accentMode==='custom'?saved.accent:(FIXED_ACCENTS[saved.accentMode]||theme.chip);
    const rgb=parseColorToRGBStr(color),dark=clamp(Number(appearance.darkness)/100,.30,.92),tint=clamp(Number(appearance.tint)/100,0,.65),glass=clamp(Number(appearance.glass)/100,0,1);
    rw.style.setProperty('background-image',`linear-gradient(to top,rgba(6,13,19,.8),rgba(6,13,19,0) 24px),linear-gradient(110deg,rgba(${rgb},${tint}),rgba(4,9,13,${dark}) 62%),${background||'linear-gradient(#0a1419,#0a1419)'}`,'important');
    if(appearance.layout==='pixel'&&window.rgPixel){
      const palette=theme.pixel&&saved.accentMode==='custom'&&saved.accent===theme.chip?theme.pixel:window.rgPixel.fromAccent(color);
      for(const key of ['surface','text','accent','play'])rw.style.setProperty('--pixel-'+key,palette[key]);
      rw.style.setProperty('background',palette.surface,'important');
      rw.style.setProperty('--radio-personal-text',palette.text);
      if(__radioVizAccentRGB.join(',')!==parseColorToRGBStr(palette.accent))applyAccent(palette.accent);
    }else if(previousLayout==='pixel'){rw.style.setProperty('background-color',`rgb(${(theme.surfaceRGB||[10,14,12]).join(',')})`,'important');}
    if(appearance.layout==='pioneer'||appearance.layout==='amp'){
      rw.style.removeProperty('background');rw.style.removeProperty('background-image');
      if(__radioVizAccentRGB.join(',')!==rgb)applyAccent(color);
    }
    window.rgPioneerLayout?.apply(rw,appearance);
    window.rgAmpLayout?.apply(rw,appearance);
    // Leaving Amp uncovers the console canvas: wake its loop.
    if(previousLayout!==rw.dataset.radioLayout)window.__mkSyncRadioVisuals?.();
    rw.style.setProperty('background-position',['left','center','right','top','bottom'].includes(appearance.position)?appearance.position:'center','important');
    rw.style.setProperty('background-size','cover','important');
    if(appearance.layout==='pioneer'||appearance.layout==='amp'){['border-color','border-top-color','box-shadow'].forEach(p=>rw.style.removeProperty(p));}
    else{// centrēta kartīte: viena vienmērīga mala visapkārt (augšējā vien noapaļotos stūros izskatījās nogriezta)
    const edge=`rgba(225,239,246,${glass*.42})`;
    rw.style.setProperty('border-color',edge,'important');
    rw.style.setProperty('border-top-color',edge,'important');
    rw.style.setProperty('--radio-edge',edge);
    rw.style.setProperty('box-shadow','none','important');   // no glass rim or shadow: round the corners they showed as a coloured edge and a dark square on a light page (css/radio_lacitis_v2.css)
    }
    // A restrained text fallback keeps names legible on the dark overlay.
    const text=safeColor(appearance.text),v=parseColorToRGBStr(text).split(',').map(Number);
    if(appearance.layout!=='pixel')rw.style.setProperty('--radio-personal-text',(.2126*v[0]+.7152*v[1]+.0722*v[2])<150?'#f3f7f5':text);
    const strength=clamp(Number(appearance.glow)/100,0,1);document.documentElement.style.setProperty('--radio-glow-strength',String(strength));
    rw.style.setProperty('--radio-glow-strength',String(strength));
    const preview=document.getElementById('radioLookPreview');if(preview){preview.style.backgroundImage=appearance.layout==='pioneer'?getComputedStyle(rw).backgroundImage:rw.style.backgroundImage;preview.style.backgroundColor=appearance.layout==='pixel'?rw.style.getPropertyValue('--pixel-surface'):'';preview.style.setProperty('background-position',rw.style.backgroundPosition,'important');preview.style.setProperty('background-size','cover','important');preview.style.color=rw.style.getPropertyValue('--radio-personal-text');preview.style.setProperty('--radio-preview-accent',color);preview.style.boxShadow=rw.style.getPropertyValue('box-shadow');renderLookPreviews();syncLayoutPreview();}
    prepareImagePosition(appearance.layout==='pixel'?'':background);placeSpectrum();syncSpectrumMoveControls();
    const displayControls=document.getElementById('pioneerDisplayControls');
    if(displayControls){displayControls.hidden=appearance.layout!=='pioneer';document.getElementById('pioneerPixelGrid').setAttribute('aria-checked',String(appearance.pioneerPixels===true));}
    const ampControls=document.getElementById('ampVisControls');
    if(ampControls){ampControls.hidden=appearance.layout!=='amp';ampControls.querySelectorAll('[data-amp-vis]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.ampVis===(['classic','mirror','wave'].includes(appearance.ampVis)?appearance.ampVis:'webamp'))));}
    const metalControls=document.getElementById('pioneerMetalControls');
    if(metalControls){metalControls.hidden=appearance.layout!=='pioneer';metalControls.querySelectorAll('[data-metal-color]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.metalColor===appearance.metalColor)));for(const input of metalControls.querySelectorAll('[data-look]'))input.value=appearance[input.dataset.look]??LOOK_DEFAULTS[input.dataset.look];}
    const themePanel=document.getElementById('themePanel');
    if(themePanel)themePanel.dataset.radioLayout=skin;
    lookSteps?.sync();
    const pixelControls=document.getElementById('pixelPaletteControls');
    if(pixelControls){pixelControls.hidden=appearance.layout!=='pixel';pixelControls.querySelectorAll('[data-pixel-palette]').forEach(b=>b.setAttribute('aria-pressed',String(saved.name===b.dataset.pixelPalette&&saved.accentMode==='custom'&&saved.accent===theme.chip)));pixelControls.querySelector('[data-pixel-album]').setAttribute('aria-pressed',String(saved.accentMode==='album'));}
    const framed=appearance.vizFrame==='on'||(appearance.vizFrame!=='off'&&!isModernViz(vizStyle));
    themePanel?.querySelectorAll('[data-viz-frame-choice]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.vizFrameChoice==='on')===framed)));
    themePanel?.querySelectorAll('[data-radio-layout-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.radioLayoutChoice===skin)));
    const termList=termVizFor(appearance.layout);
    let family=lookVizFamily||(vizStyle===5?'pioneer':vizFamily);
    if(family==='term'&&!termList.length)family='classic';
    themePanel?.querySelectorAll('[data-viz-choice]').forEach(b=>{const idx=Number(b.dataset.vizChoice);b.setAttribute('aria-pressed',String(idx===vizStyle||(vizStyle===MK_FLOW_VIZ&&idx===24)));b.hidden=family==='term'?!termList.includes(idx):idx!==MK_NO_VIZ&&(isTermViz(idx)||family==='pioneer'||isModernViz(idx)!==(family==='new'));});
    themePanel?.querySelectorAll('[data-viz-family]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.vizFamily===family));if(b.dataset.vizFamily==='term')b.hidden=!termList.length;});
    const gallery=themePanel?.querySelector('[data-pioneer-gallery]');
    if(gallery){gallery.hidden=family!=='pioneer';if(!gallery.hidden)void ensurePioneerPlayer().then(player=>player.mountGallery(gallery,()=>{lookVizFamily='pioneer';paintAppearance();})).catch(()=>{gallery.textContent='Neizdevās ielādēt Pioneer. Atver cilni vēlreiz.';});}
    const familyNote=themePanel?.querySelector('.radio-viz-choices .radio-viz-family-note');if(familyNote)familyNote.textContent=family==='term'?'Termināļa spektri no cliamp (bjarneo/cliamp, MIT), izvēlēti tieši šim skatam.':family==='pioneer'?'Pioneer animācijas un audio indikatori.':family==='new'?'Gludas formas. Ātra reakcija uz mūziku.':'Iepriekšējie efekti, delfīni un Buddy.';
  }
  function lookSnapshot(){const s=getSaved();return {...appearance,theme:s.name,accent:s.accent,accentMode:s.accentMode,eq:window.__eqMode||'none',viz:String(vizStyle)};}
  const GUEST_LOOK_KEY='rg_radio_guest_look_v1';
  function storedGuestLook(){
    try{const value=JSON.parse(localStorage.getItem(GUEST_LOOK_KEY)||'null');return value&&typeof value==='object'&&!Array.isArray(value)?value:null;}catch(_){return null;}
  }
  function captureGuestLook(){
    const value=storedGuestLook()||lookSnapshot();
    try{localStorage.setItem(GUEST_LOOK_KEY,JSON.stringify(value));}catch(_){}
    return value;
  }
  function restoreGuestLook(fallback){
    const value=storedGuestLook()||fallback;
    if(value)applyLookSettings(value);
    try{localStorage.removeItem(GUEST_LOOK_KEY);}catch(_){}
  }
  function applyLookSettings(data={}){
    applyingProfile=true;
    appearance={...LOOK_DEFAULTS,...data,background:safeBackground(data.background),imageCrops:cleanImageCrops(data.imageCrops),vizPositions:cleanVizPositions(data.vizPositions)};
    appearance.layout=['classic','clean','pioneer','pixel','amp'].includes(data.layout)?data.layout:'classic';
    appearance.vizFrame=['on','off'].includes(data.vizFrame)?data.vizFrame:'auto';
    appearance.metalColor=safeColor(data.metalColor,LOOK_DEFAULTS.metalColor);
    appearance.pioneerPixels=data.pioneerPixels===true;
    appearance.ampVis=['classic','mirror','wave'].includes(data.ampVis)?data.ampVis:'webamp';
    for(const key of ['metalLight','metalShine'])appearance[key]=clamp(Number.isFinite(Number(data[key]))?Number(data[key]):LOOK_DEFAULTS[key],0,100);
    for(const key of ['darkness','tint','glass','glow'])appearance[key]=clamp(Number(appearance[key])||0,0,100);
    localStorage.setItem(LOOK_KEY,JSON.stringify(appearance));
    setSaved({name:data.theme||ALBUM_TONE,accent:safeColor(data.accent,'#1ed760'),accentMode:data.accentMode||'album',enabled:true});
    if(/^(none|bass|bassplus|clear|studio|radio|chill|depth|lofi)$/.test(data.eq||'')){window.__eqMode=data.eq;if(typeof aCtx!=="undefined" && aCtx)setEQ(data.eq);}
    if(/^\d+$/.test(data.viz||''))setVizStyle(Number(data.viz));
    else if(appearance.layout==='pixel')setVizStyle(31);
    applyTheme(getSaved().name);applyingProfile=false;paintAppearance();
  }
  function vizPreviewSource(mode){
    if(mode===31)return 'kalendars/data/radio-viz/pixel-wave.svg';
    if(isTermViz(mode))return `kalendars/data/radio-viz/term-${mode}.svg?v=20261012cl1`;
    return `kalendars/data/radio-viz/${mode===MK_FLOW_VIZ?24:mode}.webp?v=${mode===5?'20260908d1':'20260908c2'}`;
  }
  function vizPreview(mode){
    if(mode===MK_NO_VIZ)return '';
    return `<img class="radio-viz-thumbnail" src="${vizPreviewSource(mode)}" width="600" height="80" loading="lazy" decoding="async" alt="" aria-hidden="true">`;
  }
  function renderLookPreviews(){
    const preview=document.getElementById('radioLookVizImage');if(!preview)return;
    preview.hidden=vizStyle===MK_NO_VIZ;
    const sample=preview.parentElement,modern=isModernViz(vizStyle);
    sample.classList.toggle('is-modern',modern&&!preview.hidden);
    sample.classList.toggle('has-frame',!preview.hidden&&(appearance.vizFrame==='on'||(appearance.vizFrame!=='off'&&!modern)));
    if(!preview.hidden){const src=vizPreviewSource(vizStyle);if(preview.getAttribute('src')!==src)preview.src=src;sample.style.setProperty('--viz-preview-mask',modern?`url("${new URL(src,document.baseURI).href}")`:'none');}else sample.style.setProperty('--viz-preview-mask','none');
  }
  function syncLayoutPreview(){return window.MinkaMotion?.atRest?window.MinkaMotion.atRest('radio',syncLayoutPreviewNow):syncLayoutPreviewNow();}
  function syncLayoutPreviewNow(){
    const rw=document.getElementById('radioWindow'),preview=document.getElementById('radioLookPreview');
    if(!rw||!preview||!panel.classList.contains('open'))return;
    const rect=rw.getBoundingClientRect();if(!rect.width||!rect.height)return;
    placeSpectrum();syncSpectrumMoveControls();
    preview.style.aspectRatio=`${rect.width} / ${rect.height}`;
    preview.dataset.layout=['classic','clean','pioneer','pixel','amp'].includes(appearance.layout)?appearance.layout:'classic';
    if(appearance.layout==='pioneer'){window.rgPioneerLayout?.renderPreview(preview);return;}
    preview.querySelector('.pioneer-real-preview')?.remove();
    const station=preview.querySelector('.radio-preview-station');
    if(station)station.textContent=document.getElementById('curStation')?.textContent||'Radio';
    // Match the displayed monitor rectangle, including the chosen layout.
    const monitor=rw.querySelector('.monitor-frame')?.getBoundingClientRect(),sample=preview.querySelector('.radio-viz-sample');
    if(monitor&&sample){sample.style.left=((monitor.left-rect.left)/rect.width*100)+'%';sample.style.top=((monitor.top-rect.top)/rect.height*100)+'%';sample.style.width=(monitor.width/rect.width*100)+'%';sample.style.height=(monitor.height/rect.height*100)+'%';}
  }
  // The look menu in three plain steps (layout, background, colour); everything finer sits folded under
  // "Vairāk iestatījumu". Only moves the controls buildLookControls made, so their wiring stays as it is.
  let lookSteps=null;
  function simplifyLookMenu(){
    const box=document.getElementById('radioLookControls');
    if(!box||box.dataset.simple)return;
    box.dataset.simple='1';
    const q=sel=>box.querySelector(sel);
    const layoutSet=q('[data-radio-layout-choice]')?.closest('fieldset');
    if(layoutSet)layoutSet.classList.add('radio-look-layouts');
    // Drawn pictures of each layout: the same composition, proportions and colours as the real thing.
    // Each look as the radio is now (one skeleton): cover and title on top, the tools at the right, the M3 wavy
    // spectrum across in the look's accent, the keys under it; each look its own surface, accent and corners.
    const LAYOUT_THUMBS=(()=>{
      // [surface, tonal well, primary, ink on primary, outer corner, key corner, cover corner]: the tones index.html
      // mixes from each look's default accent (M3: surface, secondary container, primary).
      const L={classic:['#1f2b25','#2d4036','#b7e8cd','#173323',12,4.5,3],clean:['#313944','#404b5a','#bfd3f4','#1d2a3f',14,4.5,5],pioneer:['#080b0d','#141a1f','#b9e0ff','#0f1a24',8,2,1.5],pixel:['#36483a','#465d4a','#c6eecd','#20382a',16,4.5,6.5],amp:['#101c15','#172d21','#82d7ac','#0d2b1c',5,1,1]};
      const out={};
      Object.keys(L).forEach(k=>{
        const [bg,well,acc,on,r,kr,ar]=L[k];
        const key=(x,y,w,h,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${c}" fill="${well}"/>`;
        let d='M10 36';for(let x=10;x<=150;x+=2){const a=(x<62?6.5-(x-10)/16:3.2-(x-62)/60);d+=` L${x} ${(36+Math.sin(x/9-1)*a).toFixed(1)}`;}
        const wave=`<path d="${d}" fill="none" stroke="${acc}" stroke-width="2.4" stroke-linecap="round"/>`;
        // Jauns: the three tools each a round key of their own; the others one tonal group.
        const tools=k==='clean'?key(102,8,24,11,5.5)+key(129,8,11,11,5.5)+key(143,8,11,11,5.5):key(102,8,23,11,kr)+key(128,8,24,11,kr);
        const pw=k==='clean'?18:k==='pixel'?16:14,px=80-pw/2;
        out[k]=`<rect x="1" y="1" width="158" height="70" rx="${r}" fill="${bg}"/>`
          +key(9,8,13,13,ar)+`<rect x="26" y="9" width="18" height="3" rx="1.5" fill="${acc}" opacity=".8"/><rect x="26" y="15" width="40" height="4" rx="2" fill="${k==='amp'?acc:'#eef2f0'}"/>`
          +tools+wave
          +key(9,51,24,11,kr)+key(px-14,51,11,11,kr===4.5?5.5:kr)+`<rect x="${px}" y="51" width="${pw}" height="11" rx="${k==='pixel'?3.5:kr===4.5?5.5:kr}" fill="${acc}"/><path d="M${78.6} 54.2v4.6M${81.4} 54.2v4.6" stroke="${on}" stroke-width="1.4"/>`+key(px+pw+3,51,11,11,kr===4.5?5.5:kr)
          +`<rect x="112" y="55.5" width="38" height="2" rx="1" fill="${well}"/><rect x="112" y="55.5" width="22" height="2" rx="1" fill="${acc}"/>`;
      });
      return out;
    })();
    layoutSet?.querySelectorAll('[data-radio-layout-choice]').forEach(b=>{if(!b.querySelector('.rb-thumb'))b.insertAdjacentHTML('afterbegin',`<svg class="rb-thumb" viewBox="0 0 160 72" aria-hidden="true">${LAYOUT_THUMBS[b.dataset.radioLayoutChoice]||''}</svg>`);});

    const frameSet=q('[data-viz-frame-choice]')?.closest('fieldset');
    const filters=q('.radio-theme-filters');
    const colours=q('.theme-controls');
    if(filters){
      // Tones first and chosen by default; photos one tap away.
      const label={colors:'Toņi',photos:'Attēli',all:'Visi'};
      ['colors','photos','all'].forEach(k=>{const b=filters.querySelector(`[data-theme-filter="${k}"]`);if(b){b.textContent=label[k];filters.append(b);}});
      filters.querySelector('[data-theme-filter="colors"]')?.click();
    }
    // A builder like the card builder: one step at a time, so nothing scrolls. The real radio under the sheet is
    // the live preview. Steps a layout has no use for drop out (Pioneer: fixed colour; Pixel/Pioneer/Amp: no photo).
    const page=(key,nodes)=>{const p=document.createElement('section');p.className='rb-page';p.dataset.step=key;nodes.forEach(el=>{if(el)p.append(el);});return p;};
    const pages=[
      page('layout',[layoutSet]),
      page('finish',[q('#pioneerMetalControls'),q('#pixelPaletteControls'),q('#ampVisControls')]),
      page('bg',[document.getElementById('radioUseCard'),filters,listEl]),
      page('colour',[colours,q('#radioLookNote')]),
      page('motion',[q('.radio-viz-choices')]),
      page('more',[page('more-a',[q('#radioLookPreview'),q('.radio-clean-actions'),q(':scope > details')]),page('more-b',[frameSet,q('.radio-spectrum-position'),q('#radioImageTools')])])
    ];
    const INFO={
      layout:['Izkārtojums','Kāds būs radio','Radio zem šī loga mainās uzreiz.'],
      bg:['Fons','Fons','Toņi ir mierīgāki, attēli krāsaināki.'],
      colour:['Krāsa','Pogu un spektra krāsa','Albuma krāsa mainās līdzi mūzikai.'],
      motion:['Animācija','Kas kustas displejā','Spektrs vai attēls, kas kustas līdzi mūzikai.'],
      more:['Smalkāk','Smalkāki iestatījumi','Rāmis, spektra vieta un fona attēla novietojums.'],
      finish:{pioneer:['Korpuss','Korpusa metāls','Metāla tonis korpusam un pogām.'],pixel:['Paletes','Pixel krāsas','Palete vai albuma krāsa.'],amp:['Spektrs','Amp spektrs','Kā kustas spektrs.']}
    };
    const head=document.createElement('header');head.className='rb-head';head.innerHTML='<h3></h3><p></p>';
    const steps=document.createElement('ol');steps.className='rb-steps';steps.setAttribute('aria-label','Soļi');
    document.querySelector('#themePanel .theme-head')?.insertBefore(steps,document.getElementById('themeClose'));
    const actions=document.querySelector('#themePanel .radio-look-actions');
    const prev=document.createElement('button');prev.type='button';prev.className='rb-prev';prev.textContent='Atpakaļ';
    const next=document.createElement('button');next.type='button';next.className='rb-next';next.textContent='Tālāk';
    actions?.insertBefore(next,document.getElementById('radioLookApply'));actions?.insertBefore(prev,next);
    let current='layout';
    // With the one skeleton (#rmx) the spectrum belongs to the skin: the steps that drove the old displays drop out,
    // and "Smalkāk" too (its preview drew the old layout; frame, glass, glow and text colour change nothing on #rmx).
    const visible=()=>{const L=document.getElementById('themePanel')?.dataset.radioLayout||'classic';const rmx=!!document.getElementById('radioWindow')?.dataset.radioSkin;return pages.filter(p=>rmx&&(p.dataset.step==='motion'||p.dataset.step==='more'||(p.dataset.step==='finish'&&L!=='pixel'))?false:p.dataset.step==='finish'?!!INFO.finish[L]:p.dataset.step==='bg'?['classic','clean'].includes(L):p.dataset.step==='colour'?!['pioneer','amp'].includes(L):true);};
    const info=key=>{const L=document.getElementById('themePanel')?.dataset.radioLayout||'classic';return key==='finish'?INFO.finish[L]||['','','']:INFO[key];};
    function sync(){
      const shown=visible();if(!shown.some(p=>p.dataset.step===current))current='layout';
      panel.dataset.step = current;
      pages.forEach(p=>{p.hidden=p.dataset.step!==current;});
      steps.innerHTML=shown.map((p,i)=>`<li><button type="button" data-go="${p.dataset.step}"${p.dataset.step===current?' aria-current="step"':''}><span>${i+1}</span>${info(p.dataset.step)[0]}</button></li>`).join('');
      const [,title,tip]=info(current);head.firstElementChild.textContent=title;head.lastElementChild.textContent=tip;
      const at=shown.findIndex(p=>p.dataset.step===current);prev.disabled=at<=0;next.hidden=at>=shown.length-1;
      if(panel.classList.contains('open'))positionPanel();
    }
    const go=key=>{current=key;sync();box.closest('.radio-theme-scroll')?.scrollTo(0,0);};
    steps.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b)go(b.dataset.go);});
    prev.onclick=()=>{const shown=visible(),at=shown.findIndex(p=>p.dataset.step===current);if(at>0)go(shown[at-1].dataset.step);};
    next.onclick=()=>{const shown=visible(),at=shown.findIndex(p=>p.dataset.step===current);if(at<shown.length-1)go(shown[at+1].dataset.step);};
    box.append(head,...pages);
    lookSteps={sync,go};
    // The own-colour swatch goes after the colour choices, in the flow (it sat over "Sava krāsa").
    const colourHead=colours?.querySelector('.theme-control-head');
    if(colourHead)colours.append(colourHead);
    document.getElementById('themePanel')?.classList.add('radio-builder');
    box.querySelectorAll('.radio-display-options').forEach(el=>{if(!el.children.length)el.remove();});
  }
  function buildLookControls(){
    if(document.getElementById('radioLookControls'))return;
    const box=document.createElement('section');box.id='radioLookControls';box.innerHTML=`
      <button type="button" id="radioUseCard">Kā mana kartīte</button><p id="radioLookNote" role="status">Fons paliek tavs. Albuma režīmā krāsa mainās līdzi mūzikai.</p>
      <fieldset class="radio-layout-choices"><legend>Izkārtojums</legend><div class="radio-viz-families"><button type="button" data-radio-layout-choice="classic" aria-pressed="true">Klasiskais</button><button type="button" data-radio-layout-choice="clean" aria-pressed="false">Jauns</button><button type="button" data-radio-layout-choice="pioneer" aria-pressed="false">Pioneer</button><button type="button" data-radio-layout-choice="pixel" aria-pressed="false">Pixel</button><button type="button" data-radio-layout-choice="amp" aria-pressed="false">Amp</button></div><p class="radio-viz-family-note">Pixel: albuma attēls, maigas formas un izteiksmīga atskaņošanas poga.</p></fieldset>
      <fieldset id="pixelPaletteControls" class="radio-layout-choices" hidden><legend>Pixel krāsas</legend><p class="radio-viz-family-note">Krāsa seko albumam. Izvēloties paleti, tonis paliek nemainīgs.</p><div class="pixel-palette-choices">${(window.rgPixel?.palettes||[]).map(p=>`<button type="button" data-pixel-palette="Pixel ${p.name}" aria-pressed="false" style="--swatch:${p.surface};--swatch-accent:${p.accent}"><i aria-hidden="true"></i>${p.name}</button>`).join('')}<button type="button" data-pixel-album aria-pressed="false">No albuma</button></div></fieldset>
      <div id="radioLookPreview" role="group" aria-label="Fona attēla novietojums. Velc attēlu vai lieto bulttaustiņus." aria-describedby="radioImageHint"><div class="radio-preview-copy"><strong class="radio-preview-station">Radio</strong><span>Tava mūzika</span></div><div class="radio-preview-toolbar" aria-hidden="true">◉ &nbsp; RADIO &nbsp; MŪZIKA</div><div class="radio-preview-buttons" aria-hidden="true">▣ &nbsp; ♫ &nbsp; ◀ &nbsp; <b>▶</b> &nbsp; ▶ &nbsp; ━━</div><div class="radio-viz-sample"><img id="radioLookVizImage" width="600" height="80" decoding="async" alt="Izvēlētās vizualizācijas momentuzņēmums"></div></div>
      <div class="radio-spectrum-position"><button type="button" id="radioMoveSpectrum" aria-pressed="false">Pārvietot spektru</button><button type="button" id="radioResetSpectrum">Atiestatīt pozīciju</button><div id="pioneerDisplayControls" hidden><button type="button" id="pioneerPixelGrid" role="switch" aria-checked="false" title="OEL pikseļu matrica"><span>Pikseļu matrica</span><i aria-hidden="true"></i></button></div><p id="radioSpectrumMoveHint">Ieslēdz, lai priekšskatījumā pārvietotu spektru.</p></div>
      <fieldset id="ampVisControls" class="radio-layout-choices" hidden><legend>Amp spektrs</legend><div class="radio-viz-families"><button type="button" data-amp-vis="webamp" aria-pressed="true">Webamp</button><button type="button" data-amp-vis="classic" aria-pressed="false">Klasiskais Winamp</button><button type="button" data-amp-vis="mirror" aria-pressed="false">Spoguļots</button><button type="button" data-amp-vis="wave" aria-pressed="false">Vilnis</button></div><p class="radio-viz-family-note">Webamp: gaišas joslas ar pīķiem. Klasiskais: zaļi-dzeltenā-oranžā kāpne. Spoguļots: joslas ap viduslīniju. Vilnis: osciloskopa līnija.</p></fieldset>
      <fieldset id="pioneerMetalControls" hidden><legend>Pioneer korpuss</legend><p>Metāla tonis korpusam un pogām. Displeja izgaismojums seko albumam.</p><div class="pioneer-metal-presets">${(window.rgPioneerLayout?.finishes||[]).map(f=>`<button type="button" data-metal-color="${f.color}" style="--metal-swatch:${f.color}" aria-pressed="false"><i aria-hidden="true"></i><span>${f.name}</span></button>`).join('')}</div><div class="pioneer-metal-custom"><label>Sava krāsa<input type="color" data-look="metalColor" aria-label="Korpusa krāsa"></label><label>Gaišums<input type="range" min="0" max="100" data-look="metalLight"></label><label>Spīdums<input type="range" min="0" max="100" data-look="metalShine"></label><button type="button" id="pioneerMetalReset">Atiestatīt metālu</button></div></fieldset>
      <div id="radioImageTools" class="radio-image-tools" hidden><p id="radioImageHint">Velc attēlu priekšskatījumā.</p><div><label for="radioImageZoom">Attēla izmērs</label><input id="radioImageZoom" type="range" min="60" max="200" step="1" value="100"><output id="radioImageZoomValue" for="radioImageZoom">100%</output><button type="button" id="radioImageReset">Atiestatīt</button></div></div>
      <fieldset class="radio-viz-choices"><legend>Vizualizācija</legend><div class="radio-viz-families"><button type="button" data-viz-family="new">Jaunais skats</button><button type="button" data-viz-family="classic">Classic</button><button type="button" data-viz-family="pioneer">Pioneer</button><button type="button" data-viz-family="term">Termināls</button></div><p class="radio-viz-family-note"></p><div data-pioneer-gallery hidden></div><div class="radio-viz-grid">${[...VIZ_MODES.filter(m=>m.idx!==MK_NO_VIZ),getVizMode(MK_NO_VIZ)].map(m=>`<button type="button" data-viz-choice="${m.idx}" aria-pressed="false">${vizPreview(m.idx)}<span>${m.label}</span></button>`).join('')}</div></fieldset>
      <fieldset class="radio-layout-choices"><legend>Spektra logs</legend><div class="radio-viz-families"><button type="button" data-viz-frame-choice="off">Bez loga</button><button type="button" data-viz-frame-choice="on">Ar logu</button></div></fieldset>
      <div class="radio-clean-actions"><button type="button" id="radioEffectsOff">Izslēgt visus efektus</button><button type="button" id="radioBackgroundOff">Bez fona attēla</button></div>
      <details><summary>Pielāgot vairāk</summary>
       <label data-radio-background-only>Fona tumšums<input type="range" min="30" max="92" data-look="darkness"></label>
       <label data-radio-background-only>Krāsas pārklājums<input type="range" min="0" max="65" data-look="tint"></label>
       <label>Stikla maliņa<input type="range" min="0" max="100" data-look="glass"></label>
       <label>Apkārtējā gaisma<input type="range" min="0" max="100" data-look="glow"></label>
       <label>Burtu krāsa<input type="color" data-look="text"></label>
      </details><div class="radio-look-actions"><button type="button" id="radioLookReset">Atiestatīt izskatu</button><button type="button" id="radioLookCancel">Atcelt</button><button type="button" id="radioLookApply">Lietot</button></div>`;
    panel.append(box);
    if(typeof ResizeObserver==='function')new ResizeObserver(()=>{placeSpectrum();syncLayoutPreview();}).observe(document.getElementById('radioWindow'));
    const footer=box.querySelector('.radio-look-actions');
    const scroll=document.createElement('div');scroll.className='radio-theme-scroll';
    const filters=document.createElement('div');filters.className='radio-theme-filters';filters.setAttribute('aria-label','Fonu veids');
    filters.innerHTML='<button type="button" data-theme-filter="all" aria-pressed="true">Visi foni</button><button type="button" data-theme-filter="photos" aria-pressed="false">Attēli</button><button type="button" data-theme-filter="colors" aria-pressed="false">Vienkārši toņi</button>';
    filters.addEventListener('click',e=>{const b=e.target.closest('[data-theme-filter]');if(!b)return;filters.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));listEl.querySelectorAll('.theme-item').forEach(x=>x.hidden=b.dataset.themeFilter!=='all'&&x.dataset.category!==b.dataset.themeFilter);});
    const displayOptions=document.createElement('div');displayOptions.className='radio-display-options';
    displayOptions.append(box.querySelector('[data-radio-layout-choice]').closest('fieldset'),box.querySelector('[data-viz-frame-choice]').closest('fieldset'));
    box.prepend(displayOptions);
    box.querySelector('#radioImageTools').after(filters,listEl,panel.querySelector('.theme-controls'));
    wireImagePosition();
    if(typeof ResizeObserver==='function')new ResizeObserver(()=>{paintImagePosition();syncLayoutPreview();}).observe(box.querySelector('#radioLookPreview'));
    scroll.append(box);panel.append(scroll,footer);
    const quick=box.querySelector('#radioUseCard');quick.className='radio-card-shortcut';panel.insertBefore(quick,scroll);
    quick.innerHTML='<span class="radio-card-preview" aria-hidden="true"><span class="radio-card-emoji"></span></span><span class="radio-card-copy"><strong>Mana kartīte</strong><span class="radio-card-owner"></span><small class="radio-card-hint"></small></span><span class="radio-card-check" aria-hidden="true">✓</span>';
    const cardMode=document.createElement('button');cardMode.type='button';cardMode.dataset.accentMode='card';cardMode.innerHTML='<b>Kartītes krāsas</b><small>Nemainīgas</small>';accentModeEl.append(cardMode);
    const customMode=document.createElement('button');customMode.type='button';customMode.dataset.accentMode='custom';customMode.innerHTML='<b>Sava krāsa</b><small>Izvēlies toni</small>';accentModeEl.append(customMode);
    const more=document.createElement('details');more.className='radio-more-colors';const summary=document.createElement('summary');summary.textContent='Vēl krāsu režīmi';more.append(summary);
    ['off','green','warm','ice','mono'].forEach(mode=>{const b=accentModeEl.querySelector('[data-accent-mode="'+mode+'"]');if(b)more.append(b);});accentModeEl.append(more);

    box.addEventListener('input',e=>{
      const key=e.target.dataset.look;if(!key)return;
      appearance[key]=e.target.type==='range'?Number(e.target.value):e.target.value;
      if(key==='viz')setVizStyle(Number(e.target.value));
      paintAppearance();
    });
    box.querySelectorAll('[data-pixel-palette]').forEach(button=>button.onclick=()=>{
      const t=findTheme(button.dataset.pixelPalette);
      appearance.layout='pixel';setSaved({name:t.name,accent:t.chip,accentMode:'custom',enabled:true});applyTheme(t.name);
    });
    box.querySelector('[data-pixel-album]').onclick=()=>applyAccentMode('album');
    box.querySelectorAll('[data-metal-color]').forEach(button=>button.onclick=()=>{appearance.metalColor=button.dataset.metalColor;paintAppearance();});
    document.getElementById('radioMoveSpectrum').onclick=()=>{spectrumMoveEnabled=!spectrumMoveEnabled;imageDrag=null;spectrumDrag=null;paintImagePosition();syncSpectrumMoveControls();};
    document.getElementById('radioResetSpectrum').onclick=()=>changeSpectrumPosition({x:0,y:0});
    document.getElementById('pioneerPixelGrid').onclick=()=>{appearance.pioneerPixels=appearance.pioneerPixels!==true;paintAppearance();};
    document.getElementById('pioneerMetalReset').onclick=()=>{for(const key of ['metalColor','metalLight','metalShine'])appearance[key]=LOOK_DEFAULTS[key];paintAppearance();};
    document.getElementById('radioUseCard').onclick=()=>{
      const person=window.__mkUnifiedMedia?.getSession();if(!person){closePanel();window.__mkUnifiedMedia?.open();return;}
      let skin;try{skin=document.getElementById('calIframe')?.contentWindow?.mkGetRadioSkin?.(person.name);}catch(_){}
      if(!skin||!safeBackground(skin.background)){document.getElementById('radioLookNote').textContent='Vispirms izvēlies fonu savas darbinieka kartītes sadaļā Izskats.';return;}
      appearance={...appearance,background:safeBackground(skin.background),text:skin.text||'#f3f7f5',cardAccent:skin.accent||'#53c9e8',cardName:person.name};
      setSaved({name:'Mana kartīte',accent:appearance.cardAccent,accentMode:'album'});applyTheme('Mana kartīte');syncLookControls();
      document.getElementById('radioLookNote').textContent='Pārņemts '+document.querySelector('#radioUseCard .radio-card-owner').textContent+' izskats. Krāsas turpina mainīties pēc albuma.';
    };
    box.querySelectorAll('[data-viz-frame-choice]').forEach(b=>b.onclick=()=>{appearance.vizFrame=b.dataset.vizFrameChoice==='on'?'on':'off';paintAppearance();});
    box.querySelectorAll('[data-amp-vis]').forEach(b=>b.onclick=()=>{appearance.ampVis=['classic','mirror','wave'].includes(b.dataset.ampVis)?b.dataset.ampVis:'webamp';paintAppearance();});
    box.querySelectorAll('[data-radio-layout-choice]').forEach(b=>b.onclick=()=>{appearance.layout=['classic','clean','pioneer','pixel','amp'].includes(b.dataset.radioLayoutChoice)?b.dataset.radioLayoutChoice:'classic';if(appearance.layout==='pixel'){lookVizFamily='new';setVizStyle(31);localStorage.setItem('rg_pixel_wave_v1','1');applyAccentMode('album');}paintAppearance();if(appearance.layout==='pioneer'||appearance.layout==='amp'){lastAlbumAccentKey='';updateAlbumAccent();}});
    box.querySelectorAll('[data-viz-family]').forEach(b=>b.onclick=()=>{lookVizFamily=b.dataset.vizFamily;if(lookVizFamily!=='pioneer')switchVizFamily(lookVizFamily);paintAppearance();});
    box.querySelectorAll('[data-viz-choice]').forEach(b=>b.onclick=()=>{lookVizFamily=null;setVizStyle(Number(b.dataset.vizChoice));paintAppearance();});
    document.getElementById('radioEffectsOff').onclick=()=>{
      appearance={...appearance,tint:0,glass:0,glow:0,vizFrame:'off'};setVizStyle(MK_NO_VIZ);syncLookControls();
      document.getElementById('radioLookNote').textContent='Vizualizācija, krāsas pārklājums, stikls un apkārtējā gaisma ir izslēgti. Fons un skaņa paliek.';
    };
    document.getElementById('radioBackgroundOff').onclick=()=>{appearance.background='';appearance.cardName='';setSaved({name:'Melns'});applyTheme('Melns');syncLookControls();};
    document.getElementById('radioLookReset').onclick=()=>{setVizStyle(MK_DEFAULT_VIZ);applyLookSettings({});syncLookControls();};
    document.getElementById('radioLookCancel').onclick=()=>closePanel();
    document.getElementById('radioLookApply').onclick=()=>{
      if(appearance.layout==='pixel')localStorage.setItem('rg_pixel_wave_v1','1');
      const data={...lookSnapshot(),imageCrops:cleanImageCrops(imageCropDraft||appearance.imageCrops)};
      if(window.__mkUnifiedMedia?.getSession()&&!window.__mkUnifiedMedia.change({type:'settings',settings:data}))return;
      appearance.imageCrops=data.imageCrops;
      localStorage.setItem(LOOK_KEY,JSON.stringify(appearance));
      lookBefore=null;closePanel();
    };
  }
  function syncCardChoice(){
    const quick=document.getElementById('radioUseCard');if(!quick)return;
    const person=window.__mkUnifiedMedia?.getSession();let skin=null,emoji='';
    try{const calendar=document.getElementById('calIframe')?.contentWindow;if(person){skin=calendar?.mkGetRadioSkin?.(person.name);emoji=calendar?.MinkaEmoji?.get(person.name)||'';}}catch(_){}
    const background=safeBackground(skin?.background),name=person?person.name.toLocaleLowerCase('lv-LV').replace(/(^|[\s-])([a-zāčēģīķļņōŗšūž])/g,(_,a,b)=>a+b.toLocaleUpperCase('lv-LV')):'';
    quick.querySelector('.radio-card-owner').textContent=name||'Tavs personīgais izskats';
    quick.querySelector('.radio-card-hint').textContent=!person?'Ielogojies, lai izmantotu savu kartīti':background?'Pārņemt fonu un krāsas':'Kartītei vēl nav izvēlēts fons';
    const preview=quick.querySelector('.radio-card-preview');preview.style.backgroundImage=background||'linear-gradient(135deg,#243c37,#10202b)';
    quick.querySelector('.radio-card-emoji').textContent=emoji||(person?person.name.trim().split(/\s+/).map(p=>p[0]).slice(0,2).join(''):'');
    preview.style.color=safeColor(skin?.text);quick.querySelector('.radio-card-emoji').classList.toggle('has-emoji',!!emoji);
    quick.setAttribute('aria-pressed',String(!!person&&getSaved().name==='Mana kartīte'&&appearance.cardName===person.name));
    quick.setAttribute('aria-label',person?'Izmantot savu kartītes izskatu '+name:'Ielogoties, lai izmantotu savu kartītes izskatu');
  }
  function syncLookControls(repaint=true){
    syncCardChoice();const data=lookSnapshot();panel.querySelectorAll('[data-look]').forEach(e=>{e.value=data[e.dataset.look]??LOOK_DEFAULTS[e.dataset.look]??'0';});if(repaint)paintAppearance();
  }
  const closeProfileLook=()=>{lookBefore=null;imageCropDraft=null;imageDrag=null;panel.classList.remove('open');panel.setAttribute('aria-hidden','true');};
  window.rgTheme={snapshot:lookSnapshot,captureGuest:captureGuestLook,restoreGuest:data=>{closeProfileLook();restoreGuestLook(data);},applyProfile:data=>{closeProfileLook();applyLookSettings({...data,imageCrops:data.imageCrops??legacyImageCrops(window.__mkUnifiedMedia?.getSession()?.workerId)});}};
  document.getElementById('eqRow')?.addEventListener('click',e=>{if(e.target.closest('button')&&window.__mkUnifiedMedia?.getSession())window.__mkUnifiedMedia.change({type:'settings',settings:{eq:window.__eqMode||'none'}});});

  // init
  const saved = getSaved();
  renderList();

  if (isEnabled()) {
    applyTheme(saved.name);
  } else {
    accentEl.value = saved.accent;
    highlightActive(saved.name);
    applyAccentMode(saved.accentMode, false);
  }

  // A reload must not turn the last person's persisted appearance into the guest default.
  // Older builds did not keep a guest snapshot; discard their personal card background.
  restoreGuestLook(getSaved().name==='Mana kartīte'?{}:null);
  if(window.rgPixel&&appearance.layout==='pixel'&&!localStorage.getItem('rg_pixel_wave_v1')){setVizStyle(31);localStorage.setItem('rg_pixel_wave_v1','1');paintAppearance();}

  // Without a profile the radio wears a different skin every time it is opened
  // (and so on every new shift) — a taste of what a profile would keep.
  // Katram radio skatam savi piemērotie spektri (citi tam nepiestāv); viesim tie
  // nāk pēc kārtas, līdz katrs ir parādījies, tad cikls sākas no jauna.
  const GUEST_VIZ_BY_LAYOUT={
    classic:[0,3,4,7,9,10],                // RG pikseļu stabiņi, LED, punktu režģis (the ghost sprite left the rotation: it looked like a placeholder)
    clean:[21,22,23,24,25,26],             // gludās M3 formas: spogulis, līnija, stabiņi, plūsma, virsotnes, vilnis
    pioneer:[5,8,9,10,29,30,40,41,42,43],  // auto magnetola: Pioneer animācijas, VU, LED segmenti + cliamp (stereo, spogulis, retro, kalni)
    pixel:[31,44,45,46],                   // PixelPlayer vilnis + cliamp (liesmas, punkti, Red Sector)
    amp:[23]                               // tam sava vizualizācija (ampVis)
  };
  function guestCycle(name,list,current){
    const key='rg_radio_guest_cycle_v2:'+name;
    let seen=[];
    try{const stored=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(stored))seen=stored.filter(v=>list.includes(v));}catch(_){}
    let remaining=list.filter(v=>!seen.includes(v));
    if(!remaining.length){seen=[];remaining=list;}
    const different=remaining.filter(v=>String(v)!==String(current));
    const choices=different.length?different:remaining;
    const chosen=choices[Math.floor(Math.random()*choices.length)];
    try{localStorage.setItem(key,JSON.stringify([...seen,chosen]));}catch(_){}
    return chosen;
  }
  function nextGuestSpectrum(current,layout){
    const curated=(GUEST_VIZ_BY_LAYOUT[layout]||[]).filter(n=>n===MK_BUDDY_VIZ||VIZ_MODES.some(m=>m.idx===n));
    if(curated.length)return guestCycle('viz:'+layout,curated,Number(current));
    const key='rg_radio_guest_spectrum_cycle_v1';
    const modes=[...new Set(VIZ_MODES.filter(m=>m.idx!==MK_NO_VIZ&&m.idx!==31).map(m=>m.idx))];
    let seen=[];
    try{const stored=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(stored))seen=stored.filter(n=>modes.includes(n));}catch(_){}
    let remaining=modes.filter(n=>!seen.includes(n));
    if(!remaining.length){seen=[];remaining=modes;}
    const different=remaining.filter(n=>String(n)!==current);
    const choices=different.length?different:remaining;
    const chosen=choices[Math.floor(Math.random()*choices.length)];
    try{localStorage.setItem(key,JSON.stringify([...seen,chosen]));}catch(_){}
    return chosen;
  }
  function randomGuestLook(){
    if (window.__mkUnifiedMedia?.getSession?.()) return;
    const rand = list => list[Math.floor(Math.random() * list.length)];
    const now = lookSnapshot();
    // All five layouts rotate. Pixel keeps its default wave and album colors.
    const layout = rand(['classic', 'clean', 'pioneer', 'amp', 'pixel'].filter(l => l !== now.layout));
    // Guests get the album tone (the colour changes with every song); Pixel keeps its own palettes.
    const choices=layout==='pixel'?THEMES.filter(t=>t.pixel):THEMES.filter(t=>t.album);
    const theme=(layout==='pixel'?rand(choices.filter(t=>t.name!==now.theme)):choices[0])||choices[0]||THEMES[0];
    const viz=nextGuestSpectrum(now.viz,layout);
    closeProfileLook();
    const ampVis = guestCycle('amp', ['webamp', 'classic', 'mirror', 'wave'], now.ampVis);
    applyLookSettings({ ...now, theme: theme.name, layout, viz: String(viz), ampVis, accentMode:'album',accent:theme.chip, background: '', cardName: '' });
    try { syncLookControls(false); } catch (_) {}   // applyLookSettings already painted this look
  }
  // The shell consumes this on every open, including the first after reload.
  (window.rgTheme = window.rgTheme || {}).randomGuest = randomGuestLook;
  window.dispatchEvent(new Event('rg-theme-ready'));
  // events
  themeBtn.addEventListener('click', (e)=>{
    e.stopPropagation();
    const open = panel.classList.contains('open');
    if (open) closePanel(); else openPanel();
  });
  closeBtn.addEventListener('click', (e)=>{ e.stopPropagation(); closePanel(); });

  accentEl.addEventListener('input', ()=>{
    const color = accentEl.value;
    applyAccent(color);
    setEnabled(true);
    setSaved({accent: color, accentMode: 'custom'});
    setAccentModeActive('custom');
    paintAppearance();
  });

  accentModeEl.addEventListener('click', event => {
    const button = event.target.closest('[data-accent-mode]');
    if (!button) return;
    event.stopPropagation();
    applyAccentMode(button.dataset.accentMode);
  });

  document.addEventListener('pointerdown', (e)=>{
    if (!panel.classList.contains('open')) return;
    if (panel.contains(e.target) || themeBtn.contains(e.target)) return;
    closePanel();
  });

  window.addEventListener('keydown', (e)=>{
    if (e.key === 'Escape' && panel.classList.contains('open')) closePanel();
  });

  window.addEventListener('resize', ()=>{ if(panel.classList.contains('open')) positionPanel(); }, {passive:true});
})();

try{ window.toggleSlowPanel = toggleSlowPanel; }catch(e){}

try{ window.addEventListener('resize', ()=>{ const p=document.getElementById('slowFxPanel'); if(p && p.classList.contains('open')) positionSlowPanel(); }); }catch(e){}

function openSlowFxMenu(ev){
  try{
    if (ev && ev.preventDefault) ev.preventDefault();
    if (ev && ev.stopPropagation) ev.stopPropagation();
    const p = document.getElementById('slowFxPanel');
    const btn = document.getElementById('eq-chilldeep');
    if(!p) return false;
    const isOpen = p.classList.contains('open');
    if (isOpen) { toggleSlowPanel(false); return false; }

    // OPEN FIRST (independent from audio/EQ init)
    initSlowFxPanel();
    toggleSlowPanel(true);
    try{ positionSlowPanel(); }catch(e){}

    // Try enabling SLOW preset, but never let it cancel the menu
    try {
      window.__manualSlowPanelControl = true;
      if(window.__eqMode!=='chilldeep')setEQ('chilldeep');
      else if(!audio.paused&&aCtx?.state==='suspended')void aCtx.resume().catch(()=>{});
    } catch(e) {
      try{ console.warn('setEQ chilldeep failed, menu stays open', e); }catch(_){ }
    } finally {
      window.__manualSlowPanelControl = false;
    }

    positionSlowPanel();
    return false;
  }catch(e){
    try{ console.error('openSlowFxMenu error', e); }catch(_){ }
    return false;
  }
}

function handleSlowButton(){ return openSlowFxMenu(); }
try{ window.openSlowFxMenu = openSlowFxMenu; }catch(e){}
try{ window.handleSlowButton = handleSlowButton; }catch(e){}


/* ── Release audio + GPU resources on unload ──
   Without this, refreshing leaves the old AudioContext + WebGL context alive
   until Chrome lazily reclaims them, so the new page's memory stacks on top
   (the "310 → 510 on refresh" effect). Free them the instant we leave. */
(function(){
  let __mkCleaned = false;
  function mkReleaseResources(){
    if (__mkCleaned) return; __mkCleaned = true;
    radioSession?.close();
    radioStreamGeneration++;
    radioStreamCleanup?.();
    npMetadataController?.abort();
    clearInterval(npTimer);
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    // Close the whole audio graph (EQ, reverb, vinyl, analyser, …)
    try { if (typeof aCtx !== 'undefined' && aCtx && aCtx.state !== 'closed') aCtx.close(); } catch(e){}
  }
  window.addEventListener('pagehide', function(e){
    // If the page is being frozen for back/forward cache, keep resources so
    // restoring is instant — only release on a real unload/refresh.
    if (e.persisted) return;
    mkReleaseResources();
  });
})();

window.MinkaShiftRadio?.attach(audio);

// One controller follows the original audio element through every layout.
(function(){
  const shell = document.getElementById('radioWindow');
  const controller = window.MinkaListening.create({
    audios:[audio], current:()=>audio, enabled:()=>!window.__mkRadioSupersededByLacitis,
    volumeKey:'minka:radio-volume:v1',
    play:()=>document.getElementById('playBtn').click(),
    pause:()=>{ ++radioPlayAttempt; radioSession?.pause(); audio.pause(); }, next:playNext, previous:playPrev,
    metadata:()=>({title:npEl('npTitle')?.textContent || npEl('curStation')?.textContent || 'Radio', artist:npEl('npArtist')?.textContent || '', album:npEl('curStation')?.textContent || 'RG Radio', artwork:radioArtwork()}),
    render(value){
      if (shell.dataset.playback !== value.state) shell.dataset.playback=value.state;
      const volume=document.getElementById('vol');volume.value=String(value.volume);volume.setAttribute('aria-valuetext',Math.round(value.volume*100)+'%');
      const button=document.getElementById('playBtn');
      const running=value.state==='playing'||value.state==='loading'&&!audio.paused;
      if (!button.firstElementChild?.classList.contains(running ? 'fa-pause' : 'fa-play'))
        button.innerHTML=running?'<i class="fas fa-pause" aria-hidden="true"></i>':'<i class="fas fa-play" aria-hidden="true"></i>';
      button.setAttribute('aria-label',running?'Pauze':value.state==='error'?'Mēģināt vēlreiz':'Atskaņot');
      button.title=button.getAttribute('aria-label');
      // The dock's radio mini player (index.html) follows this, no polling.
      document.dispatchEvent(new CustomEvent('rg-radio-state',{detail:{state:value.state,muted:!!value.muted}}));
    }
  });
  window.rgListening=controller;
  document.addEventListener('rg-now-playing-art',()=>controller.metadata());
})();

/* Staciju saraksts gatavs jau pirms atvēršanas: kad pārlūks ir brīvs, ielādē
   izcelto sarakstu, žanrus, valstis un populārās stacijas (dienu glabājas
   pārlūkā), lai saraksts atveras uzreiz, nevis ar tukšām vietām. */
setTimeout(() => {
    const go = () => { try { void loadFeaturedStations(); } catch (_) {} };
    if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 8000 }); else setTimeout(go, 0);
}, 2500);

/* Kamēr nekas nav atskaņots, vāka vietā izvēlētās stacijas logo (nevis tukšums). */
function mkFillIdleCover() {
    try {
        const c = document.getElementById('npCover'), st = stationsList[currentIndex];
        if (!c || c.getAttribute('src') || !st) return;
        const u = stationLogoUrl(st); if (!u) return;
        npStationLogo = npStationLogo || u; c._mkStationLogo = u;
        c.src = u; c.style.display = 'block'; c.style.opacity = '0.92';
    } catch (_) {}
}
window.addEventListener('rg-stations-ready', mkFillIdleCover);
setTimeout(mkFillIdleCover, 1200);
