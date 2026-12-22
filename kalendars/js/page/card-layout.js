/* Card layouts for the desktop calendar without the radio (RG; css/page/card-layout.css).
   A small tile under the mood card's left part (it follows the card in every view; the daily
   cat waits under its right end) opens a menu: ready views drawn as small pictures, and "Savs", one's own view built from a few
   controls (the walls' angle, card size, rows, tilt, the mood card's size or none at all). With
   the radio open there is no mood card: its Cover Flow has its own carousel/grid button.
   Whatever is picked shows on the page at once (the page itself is the preview); Atcelt brings
   the last one back. Saglabāt keeps it on this computer until the next handover (08:00), so the
   following shift starts with the default (flat) view again; "Manam kontam" also keeps it for the
   person logged in (the one shared account, js/media-profile.js), back whenever they log in.
   corridor.js lays the cards out from window.MkCardLayout. */
(function () {
  'use strict';
  var root = document.documentElement;
  if (root.classList.contains('mk-mobile-shell') || window.MINKA_APP === 'rad') return;
  var list = document.getElementById('grafiks-list');
  if (!list) return;

  // scatter: photos on a table;
  // angle: the walls' turn toward the mood card (negative: away from it); max/min: card size in
  // px; rows: exactly that many rows per wall; tilt: cards leaning back; mood false: no mood card;
  // moodScale: its size; angle null: the usual grid
  var LAYOUTS = [
    { id: 'koridors', name: 'Telpa', note: 'Kartītes uz sienām telpā ap noskaņu', angle: 22 },
    { id: 'galerija', name: 'Plakans', note: 'Sienas taisni pret tevi (noklusējums)', angle: 0 },
    { id: 'fotografijas', name: 'Kolāža', note: 'Kartītes kā fotogrāfijas uz galda', angle: 0, scatter: true },
    { id: 'fokuss', name: 'Kartītes', note: 'Tikai kartītes, lielākas, bez noskaņas', angle: 12, mood: false, max: 280 },
    { id: 'rezgis', name: 'Režģis', note: 'Visi vienā tīklā, noskaņa sānā', angle: null },
    { id: 'lielas', name: 'Lielās', note: 'Visas kartītes lielas rindās, bez noskaņas', angle: null, carousel: true, flat: true, mood: false }
  ];
  var DEFAULT = 'galerija', KEY = 'mkCardLayout:';
  // Google 2026 AI-Era shared SVG gradients & clipPaths (mounted once in document.body to prevent duplicate IDs)
  var GEAR_D = 'M79.2 43.2Q83.4 41.4 83.9 36.3L84.8 26.0Q85.3 20.8 90.6 20.8L101.4 20.8Q106.7 20.8 107.2 26.0L108.1 36.3Q108.6 41.4 112.8 43.2L121.3 46.7Q125.6 48.5 129.6 45.2L137.6 38.5Q141.6 35.2 145.4 39.0L153.0 46.6Q156.8 50.4 153.5 54.4L146.8 62.4Q143.5 66.4 145.3 70.7L148.8 79.2Q150.6 83.4 155.8 83.9L166.0 84.8Q171.2 85.3 171.2 90.6L171.2 101.4Q171.2 106.7 166.0 107.2L155.8 108.1Q150.6 108.6 148.8 112.8L145.3 121.3Q143.5 125.6 146.8 129.6L153.5 137.6Q156.8 141.6 153.0 145.4L145.4 153.0Q141.6 156.8 137.6 153.5L129.6 146.8Q125.6 143.5 121.3 145.3L112.8 148.8Q108.6 150.6 108.1 155.8L107.2 166.0Q106.7 171.2 101.4 171.2L90.6 171.2Q85.3 171.2 84.8 166.0L83.9 155.8Q83.4 150.6 79.2 148.8L70.7 145.3Q66.4 143.5 62.4 146.8L54.4 153.5Q50.4 156.8 46.6 153.0L39.0 145.4Q35.2 141.6 38.5 137.6L45.2 129.6Q48.5 125.6 46.7 121.3L43.2 112.8Q41.4 108.6 36.3 108.1L26.0 107.2Q20.8 106.7 20.8 101.4L20.8 90.6Q20.8 85.3 26.0 84.8L36.3 83.9Q41.4 83.4 43.2 79.2L46.7 70.7Q48.5 66.4 45.2 62.4L38.5 54.4Q35.2 50.4 39.0 46.6L46.6 39.0Q50.4 35.2 54.4 38.5L62.4 45.2Q66.4 48.5 70.7 46.7Z';
  var CHAT_D = 'M64 52h66c21 0 38 17 38 38v16c0 21-17 38-38 38H94l-26 20c-4.4 3.4-10.8.3-10.8-5.2v-15.4C39.6 140.8 26 125 26 106V90c0-21 17-38 38-38Z';
  var GE_DEFS_SVG = '<svg class="mk-ge-defs" aria-hidden="true" width="0" height="0" focusable="false"><defs>' +
    '<clipPath id="ge-cp-opt"><path d="' + GEAR_D + '"/></clipPath>' +
    '<clipPath id="ge-cp-draw"><rect x="26" y="26" width="140" height="140" rx="38"/></clipPath>' +
    '<clipPath id="ge-cp-chat"><path d="' + CHAT_D + '"/></clipPath>' +
    '<clipPath id="ge-cp-cal"><rect x="30" y="34" width="132" height="128" rx="32"/></clipPath>' +
    '<clipPath id="ge-cp-circ"><circle cx="96" cy="96" r="64"/></clipPath>' +
    '<clipPath id="ge-cp-timer"><circle cx="96" cy="106" r="58"/></clipPath>' +
    '<clipPath id="ge-cp-radio"><circle cx="88" cy="100" r="56"/></clipPath>' +
    '<linearGradient id="ge-g-blue" x1="14%" y1="10%" x2="86%" y2="90%"><stop offset="0%" stop-color="#6BB5FF"/><stop offset="48%" stop-color="#3186FF"/><stop offset="100%" stop-color="#1E62E0"/></linearGradient>' +
    '<linearGradient id="ge-g-blue-fold" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#CBE7FF"/><stop offset="100%" stop-color="#76BBFF" stop-opacity=".15"/></linearGradient>' +
    '<radialGradient id="ge-r-periwinkle" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#E6DFFF" stop-opacity="1"/><stop offset="45%" stop-color="#A9A8FF" stop-opacity=".92"/><stop offset="100%" stop-color="#A9A8FF" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="ge-r-blue-plume" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#C8CCFF" stop-opacity=".86"/><stop offset="46%" stop-color="#76BBFF" stop-opacity=".58"/><stop offset="82%" stop-color="#3186FF" stop-opacity=".16"/><stop offset="100%" stop-color="#3186FF" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="ge-g-keep" x1="12%" y1="8%" x2="88%" y2="92%"><stop offset="6%" stop-color="#FFE921"/><stop offset="52%" stop-color="#FDD313"/><stop offset="100%" stop-color="#F6A100"/></linearGradient>' +
    '<linearGradient id="ge-g-amber-arm" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#FF9D5C"/><stop offset="100%" stop-color="#FF6B8A"/></linearGradient>' +
    '<radialGradient id="ge-r-pink" cx="50%" cy="54%" r="52%"><stop offset="0%" stop-color="#FFD4EE" stop-opacity="1"/><stop offset="50%" stop-color="#FFB5E8" stop-opacity=".92"/><stop offset="100%" stop-color="#FFB8DD" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="ge-r-keep-plume" cx="50%" cy="54%" r="50%"><stop offset="0%" stop-color="#FFF0A8" stop-opacity=".86"/><stop offset="44%" stop-color="#FFB5E8" stop-opacity=".64"/><stop offset="80%" stop-color="#FFE921" stop-opacity=".18"/><stop offset="100%" stop-color="#FFE921" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="ge-g-emerald" x1="12%" y1="10%" x2="88%" y2="90%"><stop offset="0%" stop-color="#2AD47C"/><stop offset="56%" stop-color="#0EBC5F"/><stop offset="100%" stop-color="#009954"/></linearGradient>' +
    '<radialGradient id="ge-r-cyan" cx="42%" cy="38%" r="56%"><stop offset="0%" stop-color="#B8EBFF" stop-opacity=".98"/><stop offset="42%" stop-color="#78C9FF" stop-opacity=".86"/><stop offset="100%" stop-color="#0EBC5F" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="ge-r-chat-plume" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#B2ECFF" stop-opacity=".84"/><stop offset="45%" stop-color="#78C9FF" stop-opacity=".58"/><stop offset="80%" stop-color="#0EBC5F" stop-opacity=".16"/><stop offset="100%" stop-color="#0EBC5F" stop-opacity="0"/></radialGradient>' +
    '<linearGradient id="ge-g-coral" x1="12%" y1="12%" x2="88%" y2="88%"><stop offset="0%" stop-color="#FF8CA3"/><stop offset="54%" stop-color="#FF5C8A"/><stop offset="100%" stop-color="#E03E6B"/></linearGradient>' +
    '<radialGradient id="ge-r-coral-glow" cx="50%" cy="50%" r="52%"><stop offset="0%" stop-color="#FFEAB8" stop-opacity=".94"/><stop offset="50%" stop-color="#FFB5E8" stop-opacity=".82"/><stop offset="100%" stop-color="#FF5C8A" stop-opacity="0"/></radialGradient>' +
  '</defs></svg>';
  (function mountGeDefs() {
    if (document.querySelector('.mk-ge-defs')) return;
    var w = document.createElement('div'); w.innerHTML = GE_DEFS_SVG;
    if (w.firstChild) document.body.appendChild(w.firstChild);
  })();

  // Authentic Google 2026 AI-Era layered SVG icons: mathematically symmetric contours + strictly clipped 1+1=3 luminance
  function geSvgOptions(extraClass) {
    return '<svg class="mk-ge-svg mk-ai-opt-svg' + (extraClass ? ' ' + extraClass : '') + '" viewBox="0 0 192 192" aria-hidden="true">' +
      '<circle data-ge="plume" cx="96" cy="96" r="88" fill="url(#ge-r-blue-plume)" opacity="0"/>' +
      '<g data-ge="body">' +
        '<path fill="url(#ge-g-blue)" d="' + GEAR_D + '"/>' +
        '<g clip-path="url(#ge-cp-opt)">' +
          '<path data-ge="fold" d="M96 16h84v84H96Z" fill="url(#ge-g-blue-fold)"/>' +
          '<circle data-ge="third" cx="62" cy="134" r="78" fill="url(#ge-r-periwinkle)" opacity=".92"/>' +
        '</g>' +
      '</g>' +
      '<circle cx="96" cy="96" r="28" fill="#FFFFFF"/>' +
      '<circle data-ge="detail" cx="96" cy="96" r="11" fill="url(#ge-g-blue)"/>' +
    '</svg>';
  }
  function geSvgDraw(extraClass) {
    return '<svg class="mk-ge-svg' + (extraClass ? ' ' + extraClass : '') + '" viewBox="0 0 192 192" aria-hidden="true">' +
      '<circle data-ge="plume" cx="96" cy="96" r="88" fill="url(#ge-r-keep-plume)" opacity="0"/>' +
      '<g data-ge="body">' +
        '<rect x="26" y="26" width="140" height="140" rx="38" fill="url(#ge-g-keep)"/>' +
        '<g clip-path="url(#ge-cp-draw)">' +
          '<circle data-ge="third" cx="68" cy="138" r="88" fill="url(#ge-r-pink)" opacity=".95"/>' +
          '<path data-ge="fold" d="M104 20h72v72l-72-72Z" fill="#FFF4B0" opacity=".48"/>' +
        '</g>' +
      '</g>' +
      // Crisp symmetric white artist paintbrush angled 45 deg + luminous self-writing tip stroke
      '<path fill="#FFFFFF" d="M137.5 54.5c5.8 5.8 5.8 15.2 0 21l-36.5 36.5-21-21 36.5-36.5c5.8-5.8 15.2-5.8 21 0Z"/>' +
      '<path data-ge="line" fill="#FFFFFF" d="M76 96c-11.5 1.5-19 10-20.5 21.5-1 7.6-5.5 13-11.5 15.8 6.5 4.2 15.6 5.6 24.4 3.4 13.8-3.5 23.2-15.2 22.8-29.4L76 96Z"/>' +
    '</svg>';
  }
  function geSvgChat(extraClass) {
    return '<svg class="mk-ge-svg' + (extraClass ? ' ' + extraClass : '') + '" viewBox="0 0 192 192" aria-hidden="true">' +
      '<circle data-ge="plume" cx="96" cy="96" r="88" fill="url(#ge-r-chat-plume)" opacity="0"/>' +
      '<rect data-ge="fold" x="28" y="34" width="102" height="72" rx="34" fill="#009954" opacity=".82"/>' +
      '<g data-ge="body">' +
        '<path fill="url(#ge-g-emerald)" d="' + CHAT_D + '"/>' +
        '<g clip-path="url(#ge-cp-chat)">' +
          '<circle data-ge="third" cx="72" cy="64" r="74" fill="url(#ge-r-cyan)" opacity=".94"/>' +
        '</g>' +
      '</g>' +
      '<path data-ge="line" d="M70 98Q96 118 122 98" fill="none" stroke="#FFFFFF" stroke-width="14" stroke-linecap="round"/>' +
    '</svg>';
  }
  // Bespoke Google 2026 1+1=3 icons for menu tabs, useful tools, and status chips (all strictly clipped!)
  function geIcon(kind) {
    var d = new Date(); if (d.getHours() < 8) d.setDate(d.getDate() - 1);
    var dayNum = d.getDate();
    if (kind === 'tab-center') return '<svg class="mk-ge-ico" viewBox="0 0 48 48" aria-hidden="true"><circle cx="20" cy="26" r="13" fill="url(#ge-g-blue)" opacity=".9"/><path d="M29 6c2 8 6 12 14 14-8 2-12 6-14 14-2-8-6-12-14-14 8-2 12-6 14-14Z" fill="#A9A8FF"/><circle cx="29" cy="20" r="4.5" fill="#FFFFFF"/></svg>';
    if (kind === 'tab-layout') return '<svg class="mk-ge-ico" viewBox="0 0 48 48" aria-hidden="true"><rect x="6" y="10" width="22" height="28" rx="7" fill="url(#ge-g-emerald)"/><rect x="20" y="14" width="22" height="24" rx="7" fill="url(#ge-g-blue)" opacity=".88"/><rect x="20" y="14" width="8" height="24" rx="4" fill="#78C9FF" opacity=".82"/></svg>';
    if (kind === 'shift') return '<svg class="mk-ge-svg" viewBox="0 0 192 192" aria-hidden="true"><circle data-ge="plume" cx="96" cy="96" r="86" fill="url(#ge-r-chat-plume)" opacity="0"/><g data-ge="body"><circle cx="96" cy="96" r="64" fill="url(#ge-g-emerald)"/><g clip-path="url(#ge-cp-circ)"><circle data-ge="third" cx="136" cy="56" r="76" fill="url(#ge-r-cyan)" opacity=".95"/></g></g><path data-ge="line" d="M96 58v39l26 15" fill="none" stroke="#FFFFFF" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    if (kind === 'timer') return '<svg class="mk-ge-svg" viewBox="0 0 192 192" aria-hidden="true"><circle data-ge="plume" cx="96" cy="100" r="86" fill="url(#ge-r-keep-plume)" opacity="0"/><rect x="74" y="24" width="44" height="16" rx="8" fill="#F6A100"/><g data-ge="body"><circle cx="96" cy="106" r="58" fill="url(#ge-g-keep)"/><g clip-path="url(#ge-cp-timer)"><circle data-ge="third" cx="72" cy="144" r="74" fill="url(#ge-r-pink)" opacity=".95"/></g></g><path data-ge="line" d="M96 74v32l22 13" fill="none" stroke="#FFFFFF" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    if (kind === 'month') return '<svg class="mk-ge-svg" viewBox="0 0 192 192" aria-hidden="true"><circle data-ge="plume" cx="96" cy="96" r="86" fill="url(#ge-r-blue-plume)" opacity="0"/><g data-ge="body"><rect x="30" y="34" width="132" height="128" rx="32" fill="url(#ge-g-blue)"/><g clip-path="url(#ge-cp-cal)"><rect data-ge="fold" x="30" y="34" width="132" height="42" fill="#76BBFF" opacity=".78"/><circle data-ge="third" cx="132" cy="144" r="78" fill="url(#ge-r-periwinkle)" opacity=".9"/></g></g><text x="96" y="138" text-anchor="middle" fill="#FFFFFF" font-family="Google Sans,Inter,system-ui,sans-serif" font-weight="800" font-size="60">' + dayNum + '</text></svg>';
    if (kind === 'radio') return '<svg class="mk-ge-svg" viewBox="0 0 192 192" aria-hidden="true"><circle data-ge="plume" cx="96" cy="96" r="86" fill="url(#ge-r-keep-plume)" opacity="0"/><g data-ge="body"><circle cx="88" cy="100" r="56" fill="url(#ge-g-coral)"/><g clip-path="url(#ge-cp-radio)"><circle data-ge="third" cx="122" cy="126" r="68" fill="url(#ge-r-coral-glow)" opacity=".95"/></g></g><path data-ge="fold" d="M144 62a58 58 0 0 1 0 76" fill="none" stroke="#FF8CA3" stroke-width="14" stroke-linecap="round" opacity=".88"/><path data-ge="line" d="M76 78l36 22-36 22Z" fill="#FFFFFF"/></svg>';
    if (kind === 'emoji') return '<svg class="mk-ge-svg" viewBox="0 0 192 192" aria-hidden="true"><circle data-ge="plume" cx="96" cy="96" r="86" fill="url(#ge-r-keep-plume)" opacity="0"/><g data-ge="body"><circle cx="96" cy="96" r="64" fill="url(#ge-g-keep)"/><g clip-path="url(#ge-cp-circ)"><circle data-ge="third" cx="96" cy="142" r="74" fill="url(#ge-r-pink)" opacity=".94"/></g></g><circle cx="74" cy="84" r="9" fill="#FFFFFF"/><circle cx="118" cy="84" r="9" fill="#FFFFFF"/><path data-ge="line" d="M70 112Q96 132 122 112" fill="none" stroke="#FFFFFF" stroke-width="13" stroke-linecap="round"/></svg>';
    if (kind === 'mines') return '<svg class="mk-ge-svg" viewBox="0 0 192 192" aria-hidden="true"><circle data-ge="plume" cx="96" cy="96" r="86" fill="url(#ge-r-blue-plume)" opacity="0"/><g data-ge="body"><rect x="30" y="30" width="60" height="60" rx="18" fill="url(#ge-g-blue)"/><rect x="102" y="30" width="60" height="60" rx="18" fill="#76BBFF"/><rect x="30" y="102" width="60" height="60" rx="18" fill="#A9A8FF"/><rect data-ge="fold" x="102" y="102" width="60" height="60" rx="18" fill="url(#ge-g-coral)"/></g><circle data-ge="detail" cx="132" cy="132" r="14" fill="#FFFFFF"/></svg>';
    if (kind === 'bolt') return '<svg class="mk-ge-ico" viewBox="0 0 48 48" aria-hidden="true"><path d="M27 6 11 26h11l-3 16 18-22H26l1-14Z" fill="url(#ge-g-keep)"/></svg>';
    if (kind === 'cup') return '<svg class="mk-ge-ico" viewBox="0 0 48 48" aria-hidden="true"><path d="M9 17h22v14a9 9 0 0 1-9 9h-4a9 9 0 0 1-9-9V17Z" fill="url(#ge-g-amber-arm)"/><path d="M31 20h3a5.5 5.5 0 0 1 0 11h-3" fill="none" stroke="#FFE921" stroke-width="3.6" stroke-linecap="round"/><ellipse cx="20" cy="17" rx="11" ry="4" fill="#FFB5E8"/></svg>';
    if (kind === 'sliders') return '<svg class="mk-ge-ico" viewBox="0 0 48 48" aria-hidden="true"><rect x="8" y="13" width="32" height="4.5" rx="2.2" fill="#76BBFF" opacity=".55"/><rect x="8" y="23" width="32" height="4.5" rx="2.2" fill="#76BBFF" opacity=".55"/><rect x="8" y="33" width="32" height="4.5" rx="2.2" fill="#76BBFF" opacity=".55"/><circle cx="18" cy="15.2" r="5.5" fill="#3186FF"/><circle cx="31" cy="25.2" r="5.5" fill="#A9A8FF"/><circle cx="22" cy="35.2" r="5.5" fill="#0EBC5F"/></svg>';
    return '';
  }

  // Legacy dither IDs map cleanly to the new Google 2026 Luminous Energy scenes so no saved profile breaks
  var LEGACY_CENTER = {
    wellpop: 'candy',  // Old saved shortcuts now open Konfektes.
    galaxy: 'vilnis', orb: 'vilnis', ripples: 'vilnis',
    aurora: 'aura', waves: 'aura', ridgelines: 'aura',
    fire: 'gaisma', eclipse: 'gaisma', rits: 'gaisma',
    retrogrid: 'prizma', tunnel: 'prizma',
    silk: 'prizma', smoke: 'tema'
  };
  var CENTERS = [
    { id: 'mood', name: 'Noskaņa', note: 'Komandas noskaņa', group: 'scene' },
    { id: 'gaisma', name: 'Gaisma', note: 'Silts zelta un rozā mirdzums', group: 'scene', scene: 'gaisma' },
    { id: 'vilnis', name: 'Vilnis', note: 'Zils un lavandas gaismas slānis', group: 'scene', scene: 'vilnis' },
    { id: 'aura', name: 'Aura', note: 'Smaragda un debess loka gaisma', group: 'scene', scene: 'aura' },
    { id: 'prizma', name: 'Prizma', note: 'Krustojošas gaismas plaknes', group: 'scene', scene: 'prizma' },
    { id: 'tema', name: 'Tēma', note: 'Dienas attēla gaismas krāsa', group: 'scene', scene: 'tema' },
    // Useful tools for real hospital shifts
    { id: 'shift', name: 'Maiņa', note: 'Laiks līdz 08:00 maiņas nodošanai', group: 'tool', widget: 'shift' },
    { id: 'timer', name: 'Pauze', note: 'Ātrs 5, 15 vai 20 min taimeris', group: 'tool', widget: 'timer' },
    { id: 'month', name: 'Kalendārs', note: 'Mēneša kalendārs ar ātru pāreju', group: 'tool', widget: 'month' },
    { id: 'radio', name: 'Radio', note: 'Radio vadība centrā', group: 'tool', widget: 'radio' },
    { id: 'emoji', name: 'Emoji', note: 'Liels 3D emoji centrā', group: 'tool', widget: 'emoji' },
    { id: 'mines', name: 'Mīnas', note: 'Ātrā mīnu spēle', group: 'tool', game: 'mines' },
    // Games live directly in the bottom dock bar (kept registered here for setCenter/byCenter)
    { id: 'candy', name: 'Konfektes', note: 'Konfektes 98', game: 'candy', inMenu: false },
    { id: 'runner', name: 'Saldumu Burbuļi', note: 'Saldumu Burbuļi', game: 'runner', inMenu: false },
    { id: 'catnap', name: 'Kaķu miegs', note: 'Kaķu miegs', game: 'catnap', inMenu: false },
    { id: 'pool', name: 'Biljards 9', note: 'Biljards 9', game: 'pool', inMenu: false }
  ];
  function clampOwn(o) {
    o = o || {};
    var n = function (v, lo, hi, d) { v = Number(v); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
    // few controls, each always giving a sound layout: no forced rows, no tilt, no walls turned away
    // max from 100: in a low window the largest cards that fit are smaller than the usual 140 px,
    // and the slider must still have somewhere to go
    return { angle: n(o.angle, 0, 40, 22), max: n(o.max, 100, 340, 240), rows: 0, tilt: 0,
      mood: o.mood !== false, moodScale: n(o.moodScale, 0.7, 1.3, 1) };
  }
  function ownLayout(o) {
    o = clampOwn(o);
    return { id: 'savs', name: 'Pielāgot', note: 'Savs izkārtojums ar slīdņiem', angle: o.angle, max: o.max, min: Math.min(140, o.max - 10),
      rows: o.rows || 0, tilt: o.tilt, mood: o.mood, moodScale: o.moodScale, own: o };
  }
  function byId(id) { for (var i = 0; i < LAYOUTS.length; i++) if (LAYOUTS[i].id === id) return LAYOUTS[i]; return null; }

  // The account lives in the shell (js/media-profile.js); the calendar may also run alone.
  function media() {
    try { if (window.parent !== window && window.parent.__mkUnifiedMedia) return window.parent.__mkUnifiedMedia; } catch (_e) {}
    return window.__mkUnifiedMedia || null;
  }
  function person() { var m = media(), s = m && m.getSession && m.getSession(); return s && s.workerId ? s : null; }
  // A saved layout: a ready view's id, or {"own": {...}} for one's own.
  function parse(v) {
    if (!v) return null;
    if (typeof v === 'string' && v.charAt(0) !== '{') return byId(v);
    var o = typeof v === 'string' ? JSON.parse(v) : v;
    return o && o.own ? ownLayout(o.own) : null;
  }
  function asStored(l) { return l.id === 'savs' ? JSON.stringify({ own: l.own }) : l.id; }
  // the person's profile settings (the shared account, js/media-profile.js), once loaded
  function profile() {
    var m = media();
    if (!person() || !m || (m.isLoaded && !m.isLoaded())) return null;
    var r = m.getRadio && m.getRadio();
    return r && r.settings || null;
  }
  // the person's own, while they are logged in: from their account (any computer), else as kept here
  function accountSaved() {
    var p = person();
    if (!p) return null;
    var st = profile();
    try { return st && st.cardLayout ? parse(st.cardLayout) : parse(localStorage.getItem(KEY + p.workerId)); } catch (_e) { return null; }
  }
  // this computer's, until the next handover (8:00 in Riga, as js/media-profile.js)
  var DEVICE = KEY + 'device';
  function nextHandover(now) {
    var format = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Riga', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
    var parts = function (t) { var o = {}; format.formatToParts(new Date(t)).forEach(function (p) { if (p.type !== 'literal') o[p.type] = Number(p.value); }); return o; };
    var p = parts(now), wall = Date.UTC(p.year, p.month - 1, p.day + (p.hour >= 8 ? 1 : 0), 8), z = parts(wall);
    return wall - (Date.UTC(z.year, z.month - 1, z.day, z.hour, z.minute, z.second) - wall);
  }
  var expiryTimer = 0, expiresAt = 0;
  function deviceSaved() {
    try {
      var raw = localStorage.getItem(DEVICE);
      var v = raw && JSON.parse(raw), now = Date.now();
      var until = v && v.until > now ? v.until : 0;
      if (expiresAt !== until) {
        clearTimeout(expiryTimer);
        expiresAt = until;
        if (until) expiryTimer = setTimeout(function () {
          expiresAt = 0;
          apply();
        }, Math.min(until - now + 1000, 2147483000));
      }
      if (!until) return null;
      return parse(v.layout);
    } catch (_e) { return null; }
  }
  var preview = null, own = clampOwn({}), shownKey = '';
  function current() { return preview || accountSaved() || deviceSaved() || byId(DEFAULT); }
  function keyOf(l) { return l.id === 'savs' ? 'savs:' + JSON.stringify(l.own) : l.id; }
  // On a wide window the cards grow with the room while the mood card, one fixed size, was left small among them
  // (the user, on the work PC's 1920 px monitor, where he had set 130 % by hand). A layout that names no size for
  // it takes one from the window's width: 100 % up to 1470 px, 130 % from about 1900. One's own layout keeps its own.
  // The window's own enlargement (index.html --rg-screen) counts in: an uneven total goes to the nearest
  // quarter. At 1.16 x 1.125 the thin lines and small faces fell between pixels: soft and dull on a 1920 px monitor.
  function moodScaleOf(l) {
    if (l.mood === false) return 1;
    if (l.moodScale) return l.moodScale;
    var s = Math.max(1, Math.min(1.25, Math.round(window.innerWidth / 1470 * 8) / 8)), dpr = window.devicePixelRatio || 1;
    var px = s * dpr * 8;
    return s === 1 || Math.abs(px - Math.round(px)) < .01 ? s : Math.round(px / 2) / 4 / dpr;
  }
  function apply() {
    var l = current(), s = moodScaleOf(l), key = keyOf(l) + '|' + s;
    if (key === shownKey) return;
    shownKey = key;
    // the mood card: hidden (still measured in the corridor), or sized with one scale
    root.classList.toggle('mk-cl-nomood', l.mood === false);
    if (s === 1) list.style.removeProperty('--mk-mood-s'); else list.style.setProperty('--mk-mood-s', String(s));
    window.__mkMoodScale = s;   // the mood's canvases draw at this size (mood-trend.js / mood-feedback.js moodDpr)
    window.dispatchEvent(new Event('mk-card-layout'));
    if (isOpen) paint();   // the menu's own state and pictures: only while it is shown (open() paints it)
    paintBtn(l);
  }
  // With the game in the mood's place the walls give it more room (the cards get smaller, down to
  // 96 px; their names shrink to fit, card-name-fit in corridor.js): the corridor reads this, the mood card itself keeps its size underneath (placeCenter).
  // The game asks for just what it uses: the board is square and as tall as the box allows, the panel
  // stands at its side (mood-gallery-pc.js SW), so its width is the board's height plus the panel. Wider
  // would only leave empty bands beside the board and make the cards smaller for nothing.
  // Where the middle's room ends: above the frame's own bottom, and with the radio in the middle of the dock (the
  // shell's mk-cdock, wide screens) above where that radio's top stands when it opens, open or not, so opening it
  // moves nothing (the user: nothing overlapping, nothing resizing on open). The radio is #rmx's height, its bottom
  // on the dock's bottom (js/radio-max.js place()).
  function roomBottom() {
    var b = window.innerHeight - 8;
    try {
      var P = window.parent.document, fe = window.frameElement;
      if (fe && P.documentElement.classList.contains('mk-cdock')) {
        var bar = P.getElementById('bottomBtnBar'), rmx = P.getElementById('rmx');
        var rh = rmx && rmx.offsetHeight || parseFloat(getComputedStyle(rmx || P.documentElement).height) || 136;
        if (bar) b = Math.min(b, bar.getBoundingClientRect().bottom - rh - fe.getBoundingClientRect().top - 12);
      }
    } catch (_e) {}
    return b;
  }
  function gameOn() { var c = centerNow(); return (c === 'candy' || c === 'runner' || c === 'catnap' || c === 'pool') && current().mood !== false; }
  function gameSpan() {
    // (the host ends this frame above its dock already: a further 64 px "for the dock" left an empty band under the game, as
    // it did under the walls, f07f8134)
    var Hb = header && header.getBoundingClientRect(), top = Hb && Hb.height ? Hb.bottom + 8 : 4, h = roomBottom() - top;
    // what is not the game in the box (the mood's line and the rating row), as last measured
    var gb = centerEl.querySelector('.mk-cl-game-box'), over = !centerEl.hidden && gb && gb.offsetHeight ? centerEl.offsetHeight - gb.offsetHeight : 150;
    // the board as tall as what is left under the strip (78), plus the picture's padding; never
    // narrower than the rating row under it
    // nine columns of the rows' cell size at most (mood-gallery-pc.js NX): the board may be wider than tall
    // a square board as tall as the box, its HUD in its corners or one row over it (mood-gallery-pc.js): no wider
    return { top: top, h: h, w: Math.max(320, Math.round(Math.max(240, h - over - 4)) + 36) };
  }
  window.MkCardLayout = { list: LAYOUTS, current: function () {
    var l = current(), mood = gameOn() && list.querySelector('.rg-feedback-card'), mw = mood && mood.offsetWidth;
    if (l.mood !== false && !l.moodScale) l = Object.assign({}, l, { moodScale: moodScaleOf(l) });   // (the size the window gives it: the walls make room for that)
    if (!mw) return l;
    var base = l.moodScale || 1, want = Math.max(base, Math.min(2.6, gameSpan().w / mw));
    return Object.assign({}, l, { moodScale: want, grow: base, min: 96 });
  } };
  // the game's box: the mood card's place grown round its middle as far as the corridor made room
  // (moodScaleNow, corridor.js) and no wider than the game uses, the whole height above the switch's
  // row. In the usual grid nothing made room: the mood card's own place.
  // Any layout: the box takes the free room between the cards beside the mood card, never over one.
  // In the corridor the walls have stepped back for it and it runs the whole height; elsewhere it keeps
  // the mood card's height and widens into whatever is free at its sides.
  function centreRect(M) {
    if (M && M.width && gameMaxNow()) {   // large: the list's whole room (the side cards are outside it), down to the room's floor
      // (the floor: the frame's own bottom, which ends above the dock. The band kept free for the radio's panel is used too:
      // while that panel is open the middle is not shown at all, host-radio-open in placeBtn)
      var Lm = list.getBoundingClientRect(), tm = Math.max(Lm.top + 4, gameSpan().top), bm = window.innerHeight - 2;
      return { left: Lm.left + 8, right: Lm.right - 8, top: tm, bottom: bm, width: Lm.width - 16, height: bm - tm };
    }
    if (!M || !M.width || !gameOn()) return M;
    var span = gameSpan(), cor = root.classList.contains('mk-corridor'), L = list.getBoundingClientRect();
    var top = cor ? Math.max(L.top + 4, span.top) : M.top, bot = cor ? roomBottom() : M.bottom;
    var cx = M.left + M.width / 2, lo = Math.max(L.left + 8, 8), hi = Math.min(L.right - 8, window.innerWidth - 8);
    [].forEach.call(list.querySelectorAll('.card.mk-mid-card:not(.rg-feedback-card), .cards-section-label'), function (c) {
      var r = c.getBoundingClientRect();
      if (!r.width || r.bottom <= top || r.top >= bot) return;
      if (r.right <= cx) lo = Math.max(lo, r.right + 14); else if (r.left >= cx) hi = Math.min(hi, r.left - 14);
    });
    var w = Math.min(span.w, hi - lo);
    if (w <= M.width) { if (!cor) return M; w = M.width; }
    var left = Math.max(lo, Math.min(cx - w / 2, hi - w));
    return { left: left, right: left + w, top: top, bottom: bot, width: w, height: bot - top };
  }

  /* Pictures: Google 2026 luminous layered layout thumbnails (translucent cobalt cards + glowing periwinkle/pink center). */
  function picture(l) {
    var cards = '', i, x, y;
    var glow = '<circle class="mk-cl-mood-glow" cx="50" cy="28" r="17" fill="url(#ge-r-periwinkle)" opacity=".45"/>';
    if (l.carousel && l.flat) {
      for (i = 0; i < 6; i++) cards += '<rect x="' + (14 + (i % 3) * 25) + '" y="' + (6 + Math.floor(i / 3) * 23) + '" width="22" height="21" rx="4"/>';
      return '<svg viewBox="0 0 100 56" aria-hidden="true"><g class="mk-cl-cards" fill="url(#ge-g-blue)">' + cards + '</g></svg>';
    }
    if (l.carousel) {
      cards = [[50, 26], [28, 22], [72, 22], [13, 18], [87, 18]].map(function (q, j) { var w = j ? (j < 3 ? 12 : 8) : 26; return '<rect x="' + (q[0] - w / 2) + '" y="' + (28 - q[1] / 2) + '" width="' + w + '" height="' + q[1] + '" rx="3"/>'; }).join('');
      return '<svg viewBox="0 0 100 56" aria-hidden="true"><g class="mk-cl-cards" fill="url(#ge-g-blue)">' + cards + '</g></svg>';
    }
    if (l.angle == null) {
      for (i = 0; i < 8; i++) { x = 6 + (i % 4) * 16; y = 9 + Math.floor(i / 4) * 21; cards += '<rect x="' + x + '" y="' + y + '" width="13" height="16" rx="3.5"/>'; }
      return '<svg viewBox="0 0 100 56" aria-hidden="true"><g class="mk-cl-cards" fill="url(#ge-g-blue)">' + cards + '</g><rect class="mk-cl-mood-box" x="72" y="9" width="22" height="37" rx="5"/><circle cx="83" cy="26" r="11" fill="url(#ge-r-pink)" opacity=".55"/><circle class="mk-cl-mood" cx="83" cy="26" r="6.5" fill="url(#ge-g-keep)"/></svg>';
    }
    var r = function (cx, cy, w, h, deg) { return '<rect x="' + (cx - w / 2).toFixed(1) + '" y="' + (cy - h / 2).toFixed(1) + '" width="' + w + '" height="' + h + '" rx="3"' + (deg ? ' transform="rotate(' + deg + ' ' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ')"' : '') + '/>'; };
    var dot = glow + '<circle class="mk-cl-mood" cx="50" cy="28" r="9" fill="url(#ge-g-keep)"/>';
    if (l.scatter) {
      [-1, 1].forEach(function (s) { for (i = 0; i < 4; i++) { var h = (i * 7 + (s > 0 ? 3 : 0)) % 11; cards += r(50 + s * (21 + (i % 2) * 16) + (h % 3 - 1), 18 + Math.floor(i / 2) * 20, 14, 15, (h - 5) * 2.4); } });
      return '<svg viewBox="0 0 100 56" aria-hidden="true"><g class="mk-cl-cards" fill="url(#ge-g-blue)">' + cards + '</g>' + dot + '</svg>';
    }
    var k = Math.sin(l.angle * Math.PI / 180), rows = l.rows || 2, cols = Math.ceil(4 / rows);
    var z = Math.max(0.72, Math.min(1.15, (l.max || 240) / 240)), tilt = l.tilt ? Math.cos(l.tilt * Math.PI / 180) : 1;
    var inner = l.mood === false ? 5 : 15 * (l.moodScale || 1);
    var cell = Math.min(15, (50 - inner - 2 - 2 * cols) / cols) * z;
    [-1, 1].forEach(function (s) {
      for (var col = 0; col < cols; col++) for (var row = 0; row < rows; row++) {
        var depth = 1 - k * 0.3 * (cols > 1 ? 1 - col / (cols - 1) : 0.5);
        var w = cell * depth * (1 - Math.abs(k) * 0.4), h = cell * depth * tilt;
        var cx = 50 + s * (inner + (col + 0.5) * (cell * (1 - Math.abs(k) * 0.3) + 2));
        var top = 28 - (rows * (h + 3) - 3) / 2 + row * (h + 3);
        var nearX = cx - s * w / 2, farX = cx + s * w / 2, d = k * h * 0.22;
        cards += '<path d="M' + farX.toFixed(1) + ' ' + top.toFixed(1) + 'L' + nearX.toFixed(1) + ' ' + (top + d).toFixed(1) +
          'V' + (top + h - d).toFixed(1) + 'L' + farX.toFixed(1) + ' ' + (top + h).toFixed(1) + 'Z"/>';
      }
    });
    var mood = l.mood === false ? '' : glow + '<circle class="mk-cl-mood" cx="50" cy="28" r="' + (10 * (l.moodScale || 1)).toFixed(1) + '" fill="url(#ge-g-keep)"/>';
    return '<svg viewBox="0 0 100 56" aria-hidden="true"><g class="mk-cl-cards" fill="url(#ge-g-blue)">' + cards + '</g>' + mood + '</svg>';
  }

  // the same layouts as 24 px icons for the M3 toolbar (the thumbnails above are for the big chooser): cards as
  // rounded tiles, the mood as the dot, the walls' angle as the tiles' inner edge
  function glyph(l) {
    var c = '', i, R = function (x, y, w, h, t) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="1.5"' + (t ? ' transform="rotate(' + t + ' ' + (x + w / 2) + ' ' + (y + h / 2) + ')"' : '') + '/>'; };
    var dot = '<circle class="mk-cl-mood" cx="12" cy="12" r="3"/>';
    if (l.carousel && l.flat) { for (i = 0; i < 6; i++) c += R(2 + (i % 3) * 7, 5 + Math.floor(i / 3) * 7.5, 6, 6.5); return '<svg viewBox="0 0 24 24" aria-hidden="true"><g class="mk-cl-cards">' + c + '</g></svg>'; }
    if (l.angle == null) { for (i = 0; i < 4; i++) c += R(2 + (i % 2) * 6.5, 5 + Math.floor(i / 2) * 7.5, 5.5, 6.5); return '<svg viewBox="0 0 24 24" aria-hidden="true"><g class="mk-cl-cards">' + c + R(15.5, 5, 6.5, 14) + '</g><circle class="mk-cl-mood" cx="18.75" cy="12" r="2"/></svg>'; }
    if (l.scatter) { c = R(2.5, 4, 6, 6, -10) + R(15.5, 4, 6, 6, 8) + R(2.5, 14, 6, 6, 6) + R(15.5, 14, 6, 6, -9); return '<svg viewBox="0 0 24 24" aria-hidden="true"><g class="mk-cl-cards">' + c + '</g>' + dot + '</svg>'; }
    var cols = l.mood === false ? 2 : 1, w = l.mood === false ? 4.5 : 6, inner = l.mood === false ? 1.5 : 5.5, d = Math.sin(l.angle * Math.PI / 180) * 2.4;
    [-1, 1].forEach(function (s) { for (var col = 0; col < cols; col++) for (var row = 0; row < 2; row++) {
      var near = 12 + s * (inner + col * (w + 1)), far = near + s * w, top = 4.5 + row * 8, h = 7;
      c += '<path d="M' + far.toFixed(1) + ' ' + top + 'L' + near.toFixed(1) + ' ' + (top + d).toFixed(1) + 'V' + (top + h - d).toFixed(1) + 'L' + far.toFixed(1) + ' ' + (top + h) + 'Z" stroke-linejoin="round"/>';
    } });
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><g class="mk-cl-cards">' + c + '</g>' + (l.mood === false ? '' : dot) + '</svg>';
  }

  /* Under the mood card: a small segmented switch with the three layouts used last (one click
     shows one and keeps it, as Saglabāt does) and "⋯" opening all of them. */
  // a wrapped sweet in gold: glossy body with a twist, pleated wrapper ends, a highlight;
  // the glow and the sparks round it are the button's own (card-layout.css)
  // the sweet in the layered look of the comments' bubble beside it (two wings behind, the body in a pink ramp, a lighter
  // sheet over its top, two white stripes): assets/candy/ico-chat.svg is its pair
  // Game icons preserve their exact artwork inside a clipped Google Energy optical overlay wrapper
  function gameIconWrap(src, cls) {
    return '<span class="mk-ge-game-wrap"><img class="mk-ios-ico' + (cls ? ' ' + cls : '') + '" src="' + src + '" alt="" width="34" height="34" draggable="false"><i class="mk-ge-game-plume" aria-hidden="true"></i><i class="mk-ge-game-sheen" aria-hidden="true"></i></span>';
  }
  var CANDY_ICON = gameIconWrap('assets/candy/ui/ico-candy.webp?v=5', 'mk-cl-candy-img');
  var RUN_ICON = gameIconWrap('assets/candy/ui/ico-bubble.webp?v=3', '');
  var NAP_ICON = gameIconWrap('assets/candy/ui/ico-catnap.webp?v=3', '');
  var POOL_ICON = gameIconWrap('assets/candy/ui/ico-pool.webp?v=1', '');

  var OPT_ICON = '<span class="mk-ge-dock-tile is-opt">' + geSvgOptions() + '</span>';
  var bar = document.createElement('div');
  bar.className = 'mk-cl-bar';
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Spēles un opcijas');
  bar.innerHTML = '<span class="mk-cl-quick"></span>' +
    '<button type="button" class="mk-cl-candy" aria-pressed="false" aria-label="Konfektes: spēle noskaņas vietā" title="Konfektes">' + CANDY_ICON + '</button>' +
    '<button type="button" class="mk-cl-run" aria-pressed="false" aria-label="Saldumu Burbuļi: spēle noskaņas vietā" title="Saldumu Burbuļi">' + RUN_ICON + '</button>' +
    '<button type="button" class="mk-cl-run mk-cl-nap" aria-pressed="false" aria-label="Kaķu miegs: spēle noskaņas vietā" title="Kaķu miegs">' + NAP_ICON + '</button>' +
    '<button type="button" class="mk-cl-run mk-cl-pool" aria-pressed="false" aria-label="Biljards 9: spēle noskaņas vietā" title="Biljards 9">' + POOL_ICON + '</button>' +
    '<button type="button" class="mk-cl-more" aria-haspopup="dialog" aria-expanded="false" aria-label="Opcijas un izkārtojums" title="Opcijas">' + OPT_ICON + '</button>';

  // Upgrade the Draw (.mx-draw-tap) and Chat (.rg-pulse-write--comment) dock tiles to Google 2026 layered SVGs
  function upgradeDockIcons(scope) {
    var rootEl = scope || document;
    var draws = rootEl.querySelectorAll('.mx-draw-tap > span:first-child');
    [].forEach.call(draws, function (sp) {
      if (sp.querySelector('.mk-ge-svg')) return;
      sp.classList.add('mk-ge-dock-tile', 'is-draw');
      sp.innerHTML = geSvgDraw();
    });
    var chats = rootEl.querySelectorAll('.rg-pulse-write--comment .rg-comment-icon');
    [].forEach.call(chats, function (ic) {
      if (ic.querySelector('.mk-ge-svg')) return;
      ic.classList.add('mk-ge-dock-tile', 'is-chat');
      ic.innerHTML = geSvgChat();
    });
  }
  var quick = bar.querySelector('.mk-cl-quick'), btn = bar.querySelector('.mk-cl-more'), quickKey = '';
  // the game in the mood's place, and back to the mood again
  var candyBtn = bar.querySelector('.mk-cl-candy');
  // Only a deliberate press starts the downloads. Keyboard and alternate
  // entries also begin before the next layout frame. loadPC shares both jobs.
  candyBtn.addEventListener('pointerdown', function (e) {
    if (e.button === 0 && !pcLoad) loadPC().catch(function () {});
  }, {passive:true});
  candyBtn.addEventListener('click', function () { setCenter(centerNow() === 'candy' ? 'mood' : 'candy'); });
  var runBtn = bar.querySelector('.mk-cl-run');
  runBtn.addEventListener('click', function () { setCenter(centerNow() === 'runner' ? 'mood' : 'runner'); });
  /* News on a game's button, as a notification (the user: not a count of games): how many players have a result
     this computer has not seen yet. "Seen" is what the game's Rekordi showed when last opened here (each name's
     points, written by the game); a player whose points are higher than that, or who is not in it, is news. This
     computer's own records count at once, everyone's when the server has answered: one request when the bar is made,
     and again on coming back to the tab after ten minutes. Nothing runs in between. Konfektes: mood-gallery-pc.js;
     Saldumu Burbuļi (points of the levels and Pro added): mk-bubble.js. */
  var gameNews = {};   // a game's news count, also on its button in the games' toolbar (gameToolbarHtml)
  function newsBadge(id, b, label, boardKey, seenKey, path, evt, pts) {
    var el = document.createElement('small'), server = {}, at = 0;
    el.className = 'mk-cl-candy-n'; el.hidden = true; b.appendChild(el);
    function count() {
      var by = {}, seen = {}, k, n = 0;
      for (k in server) by[k] = server[k];
      try { var loc = boardKey ? JSON.parse(localStorage.getItem(boardKey) || '{}') : {}; for (k in loc) by[k] = Math.max(by[k] || 0, loc[k] ? pts(loc[k]) : 0); } catch (_e) {}
      try { seen = JSON.parse(localStorage.getItem(seenKey) || '{}') || {}; } catch (_e) {}
      for (k in by) if (by[k] > (+seen[k] || 0)) n++;
      el.textContent = gameNews[id] = n > 99 ? '99+' : n; el.hidden = !n;
      document.querySelectorAll('[data-gt-news="' + id + '"]').forEach(function (e) { e.textContent = n ? gameNews[id] : ''; e.hidden = !n; });
      b.setAttribute('aria-label', label + (n ? ', jauni rezultāti: ' + n : ''));
      if (typeof paintOnThisDay === 'function') paintOnThisDay();
    }
    function newsPull() {
      at = Date.now();
      try {
        var capi = window.MinkaApi && window.MinkaApi.apiFetch ? window.MinkaApi : window.parent !== window && window.parent.MinkaApi;
        if (capi && capi.apiFetch && capi.getToken && capi.getToken()) capi.apiFetch(path).then(function (r) { return r.json(); }).then(function (d) {
          if (!d || !d.ok) return;
          server = {}; (d.players || []).forEach(function (pl) { server[pl.name] = pts(pl); });
          count();
        }).catch(function () {});
      } catch (_e) {}
    }
    window.addEventListener(evt, count);   // (the game: a level made, or the records looked at)
    document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - at > 600000) newsPull(); });
    count(); newsPull();
  }
  newsBadge('candy', candyBtn, 'Konfektes: spēle noskaņas vietā', 'minkaCandyBoardV1', 'minkaCandySeenV1', '/api/candy/players', 'minkaCandyPlayed', function (r) { return +r.points || 0; });
  newsBadge('runner', runBtn, 'Saldumu Burbuļi: spēle noskaņas vietā', 'minka_bubble_board_v1', 'minkaBubbleSeenV1', '/api/bubble/players', 'minkaBubblePlayed', function (r) { return (+r.points || 0) + (+r.proBest || 0); });
  var napBtn = bar.querySelector('.mk-cl-nap');
  napBtn.addEventListener('click', function () { setCenter(centerNow() === 'catnap' ? 'mood' : 'catnap'); });
  newsBadge('catnap', napBtn, 'Kaķu miegs: spēle noskaņas vietā', null, 'minkaCatNapSeenV1', '/api/catnap/players', 'minkaCatNapPlayed', function (r) { return +r.level || 0; });
  var poolBtn = bar.querySelector('.mk-cl-pool');
  poolBtn.addEventListener('click', function () { setCenter(centerNow() === 'pool' ? 'mood' : 'pool'); });
  newsBadge('pool', poolBtn, 'Biljards 9: spēle noskaņas vietā', null, 'minkaPoolSeenV1', '/api/pool/players', 'minkaPoolPlayed', function (r) { return +r.points || 0; });
  window.__mkOpenClub = function () { setCenter('candy'); };
  // The sweet twinkles now and then, not all the time (running without end it cost more than the whole mood card
  // while the app idled): three breaths when the bar appears, when another day is opened and under the pointer;
  // the CSS animation itself is as it was (card-layout.css), only its class comes and goes. No timer.
  // (restarted without asking for a layout: the class goes now and comes back in the next frame)
  var candyRaf = 0;
  function candyTwinkle() {
    candyBtn.classList.remove('mk-cl-candy-live');
    cancelAnimationFrame(candyRaf);
    candyRaf = requestAnimationFrame(function () { candyBtn.classList.add('mk-cl-candy-live'); });
  }
  candyBtn.addEventListener('animationend', function (e) { if (e.animationName === 'mk-cl-candy-glow') candyBtn.classList.remove('mk-cl-candy-live'); });
  candyBtn.addEventListener('pointerenter', candyTwinkle);
  window.addEventListener('daySelected', candyTwinkle);
  candyTwinkle();
  var RECENT = KEY + 'recent', OWN = KEY + 'own';
  function lastOwn() { try { return ownLayout(JSON.parse(localStorage.getItem(OWN) || 'null') || own); } catch (_e) { return ownLayout(own); } }
  function recent() {
    var r = null;
    try { r = JSON.parse(localStorage.getItem(RECENT) || 'null'); } catch (_e) {}
    r = Array.isArray(r) ? r.filter(function (id) { return id === 'savs' || byId(id); }) : [];
    ['koridors', 'galerija', 'rezgis'].forEach(function (id) { if (r.length < 3 && r.indexOf(id) < 0) r.push(id); });
    return r.slice(0, 3);
  }
  // the switch keeps its order (no segment jumps under the pointer): a layout not on it yet takes
  // the place of the one used longest ago (kept in "used", newest first)
  function remember(l) {
    var r = recent(), used = null;
    try { used = JSON.parse(localStorage.getItem(RECENT + ':used') || 'null'); } catch (_e) {}
    used = (Array.isArray(used) ? used : r.slice()).filter(function (x) { return x !== l.id; });
    used.unshift(l.id);
    if (r.indexOf(l.id) < 0) {
      var oldest = r.slice().sort(function (a, b) { return (used.indexOf(a) < 0 ? 99 : used.indexOf(a)) - (used.indexOf(b) < 0 ? 99 : used.indexOf(b)); }).pop();
      r[r.indexOf(oldest)] = l.id;
    }
    try {
      localStorage.setItem(RECENT, JSON.stringify(r));
      localStorage.setItem(RECENT + ':used', JSON.stringify(used.slice(0, 6)));
      if (l.id === 'savs') localStorage.setItem(OWN, JSON.stringify(l.own));
    } catch (_e) {}
  }
  function paintBtn(l) {
    var ids = recent();
    if (ids.indexOf(l.id) < 0) ids = ids.slice(0, 2).concat(l.id);   // shown now but not kept on it: at its end
    var a = !preview && accountSaved(), fromAcc = !!(a && keyOf(a) === keyOf(l));
    var k = keyOf(l) + '|' + ids.join(',') + '|' + fromAcc;
    if (k === quickKey) return;
    quickKey = k;
    quick.innerHTML = ids.map(function (id) {
      var x = id === l.id ? l : id === 'savs' ? lastOwn() : byId(id), mine = fromAcc && id === l.id;
      return '<button type="button" class="mk-cl-q" data-q="' + id + '" aria-pressed="' + (id === l.id) + '" title="' + x.name + (mine ? ': no tava konta' : '') + '">' + (root.classList.contains('mk-m3') ? glyph(x) : picture(x)) + '<span>' + x.name + '</span>' +
        (mine ? '<i class="mk-cl-qacct" aria-label="No tava konta"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0 2c-4.4 0-8 2.2-8 5v1.5h16V19c0-2.8-3.6-5-8-5Z"/></svg></i>' : '') + '</button>';
    }).join('');
    schedulePlace();
  }
  bar.hidden = true;
  document.body.appendChild(bar);
  var M3DOCK = document.documentElement.classList.contains('mk-m3');
  var placed = '', header = document.getElementById('minkaBarWrap');
  function placeBtn() {
    var mood = list.querySelector('.rg-feedback-card');
    // without a mood card on the page (hidden by the layout) the pill keeps its last place
    var off = root.classList.contains('host-radio-open');
    // The mood row is the dock's own flex container. Only floating controls
    // and overlaid games/widgets use viewport coordinates.
    var dockOnly = !off && M3DOCK && mood && current().mood !== false &&
      centerNow() === 'mood' && mood.querySelector('.rg-pulse-taps');
    var M = !off && !dockOnly && mood && mood.getBoundingClientRect();
    if (!off && !dockOnly && (!M || !M.width)) { var L0 = list.getBoundingClientRect(); M = { left: L0.left + L0.width / 2, right: L0.left + L0.width / 2, width: 0.01, top: L0.bottom, bottom: L0.bottom, height: 0 }; mood = null; }
    if (mood && !off && !dockOnly) M = centreRect(M);   // the game, larger than the mood card
    // The first of a few places that covers no card, the mood card's rating row nor the header and
    // stays above the dock: under the mood card's left part (the pet waits under its right end,
    // daily-cat.js), over it, beside its rating row, the roster's bottom corner.
    var key = placed;
    if (off) key = 'off';
    // The rating row owns the dock position. Measuring every other card for a
    // floating position is redundant here, even when the game needs its bounds.
    else if (dockOnly || (M3DOCK && mood && current().mood !== false && M && M.width)) {
      if (!bar.classList.contains('is-docked')) { bar.classList.add('is-docked'); placed = ''; }
      bar.classList.remove('in-rail', 'is-compact');
      key = 'dock,';
    } else if (M && M.width) {
      var Hb = header && header.getBoundingClientRect(), under = Hb && Hb.height ? Hb.bottom : 0;
      var wide = bar.classList.contains('is-compact') || bar.classList.contains('is-docked');   // (its own width then is not the whole switch's)
      var measured = !wide && bar.offsetWidth;
      if (measured) bar.__fullW = measured;
      var full = wide ? (bar.__fullW || 260) : (measured || 260);
      var w = full, h = 40, ih = window.innerHeight, iw = window.innerWidth;
      // the rating row on screen: the middle's own copy while a picture or game covers the mood card
      // (the card's row is hidden under it, wherever the card now stands)
      var covered = !centerEl.hidden && centerEl.querySelector('.mk-cl-moodrow');
      var taps = covered || (mood && mood.querySelector('.rg-pulse-taps')), T = taps && taps.getBoundingClientRect(), ty = T && T.height ? T.top + T.height / 2 - h / 2 : M.bottom - h;
      var L = list.getBoundingClientRect();
      var busy = [].slice.call(list.querySelectorAll('.card.mk-mid-card')).filter(function (c) { return c !== mood; })
        .map(function (c) { return c.getBoundingClientRect(); }).filter(function (r) { return r.width; });
      // the carousel's own ‹ › and view buttons
      [].slice.call(list.querySelectorAll('.mk-cf-nav')).forEach(function (n) { var r = n.getBoundingClientRect(); if (r.width) busy.push(r); });
      busy.push(T && T.width ? T : M);
      // the pet is not in the way: at home it stands beside the switch (daily-cat.js)
      var free = function (x, y) {
        // inside the roster: never over the side columns (radiographers', radiologists')
        if (x < Math.max(6, L.left + 4) || x + w > Math.min(iw - 6, L.right - 4) || y < under + 4 || y + h > ih - 6) return false;
        if (x < M.right && x + w > M.left && y < M.bottom && y + h > M.top) return false;
        return busy.every(function (r) { return x + w <= r.left - 4 || x >= r.right + 4 || y + h <= r.top - 4 || y >= r.bottom + 4; });
      };
      // right in the middle under the rating row; with no mood card shown, the roster's bottom middle first
      var left0 = M.left + 6;
      var bottomMid = [L.left + L.width / 2 - w / 2, Math.min(L.bottom, ih) - h - 8];
      var spots = (current().mood === false ? [bottomMid] : []).concat([[M.left + M.width / 2 - w / 2, M.bottom + 12], [left0, M.bottom + 12],
        [M.left + M.width / 2 - w / 2, M.top - h - 8], [M.right + 12, ty], [M.left - w - 12, ty],
        [L.right - w - 12, Math.min(L.bottom, ih) - h - 8], [L.left + 12, Math.min(L.bottom, ih) - h - 8], bottomMid]);
      var pick = function () { return spots.filter(function (p) { return p && free(p[0], p[1]); })[0]; };
      if (bar.classList.contains('is-docked')) { bar.classList.remove('is-docked'); placed = ''; }
      var spot = pick(), compact = false;
      // no room for the whole switch (a short window, many people): only "⋯", in a gap
      if (!spot) {
        compact = true; w = 92;   // "⋯" and the sweet
        left0 = M.left + 6;
        spots = [[M.left + M.width / 2 - w / 2, M.bottom + 8], [M.right + 8, ty], [M.left - w - 8, ty], [M.right - w, M.bottom + 8], [M.left, M.bottom + 8],
          [L.right - w - 12, Math.min(L.bottom, ih) - 48], [L.left + 12, Math.min(L.bottom, ih) - 48]];
        spot = pick();
      }
      // nowhere free at all: "⋯" waits in the day rail, by the month and the calendar
      var rail = !spot && document.querySelector('#minkaBarWrap .mk-date-controls');
      if (rail) { if (bar.parentNode !== rail) rail.insertBefore(bar, rail.firstChild); bar.classList.add('in-rail'); spot = [0, 0]; }
      else if (bar.parentNode !== document.body) { document.body.appendChild(bar); bar.classList.remove('in-rail'); }
      if (!spot) spot = [M.right - 40, Math.min(M.bottom + 8, ih - 46)];
      if (bar.classList.contains('is-compact') !== compact) { bar.classList.toggle('is-compact', compact); placed = ''; }
      key = Math.round(spot[0]) + ',' + Math.round(spot[1]);
    }
    placeCenter(off ? null : M);
    // In the rating row's own box: the game's copy of the row while a game or picture covers the card, else the
    // card's own row (on a day not yet begun a line of words stands under the row: the switch must not land on
    // it). After placeCenter: only then is it known which of the two rows is on show.
    if (!off && M3DOCK && bar.classList.contains('is-docked')) {
      // inside the row itself, the copy's as the card's: the switch is the toolbar's second row (its buttons join the row's own flex box)
      var dockHost = (!centerEl.hidden && (centerEl.querySelector('.mk-cl-moodrow .rg-pulse-taps') || centerEl.querySelector('.mk-cl-moodrow'))) || (mood && mood.querySelector('.rg-pulse-taps'));
      if (dockHost && bar.parentNode !== dockHost) dockHost.appendChild(bar);
      upgradeDockIcons(dockHost || document);
      // its boxes are read after this very write: behind the launch screen that waits for the next frame's layout
      if (document.host && root.classList.contains('mk-schedule-booting')) MkFrame.fit(dockInd, 2); else dockInd();
    }
    if (key === placed && !off === !bar.hidden) return;
    bar.hidden = off;
    if (off) { placed = ''; close(); return; }
    placed = key;
    var k = key.split(',');
    bar.style.left = k[0] === 'dock' ? '' : k[0] + 'px'; bar.style.top = k[0] === 'dock' ? '' : k[1] + 'px';   // docked: the stylesheet places it in the card
    if (isOpen) placePanel();
    window.dispatchEvent(new Event('mk-cl-bar-placed'));   // the pet stands beside it at home
  }
  // The layout shown now has one pill in the docked row, and it flows from the old layout to the new (the user:
  // natural and fluid; MinkaMotion.liquid, as the app's tabs). Read and moved only when the layout or the row
  // it stands in is another.
  var dockIndKey = '';
  function dockInd() {
    var LQ = window.MinkaMotion;
    if (!LQ || !LQ.liquid) return;
    var ind = bar.querySelector(':scope > .m3-ind'), t = bar.querySelector('.mk-cl-q[aria-pressed="true"]');
    if (!ind) { ind = document.createElement('i'); ind.className = 'm3-ind'; ind.setAttribute('aria-hidden', 'true'); bar.insertBefore(ind, bar.firstChild); dockIndKey = ''; }
    var host = bar.parentNode && bar.parentNode.className, key = t ? t.dataset.q + '|' + host : '';
    if (key === dockIndKey) return;
    var flow = !!dockIndKey && !!key && dockIndKey.split('|')[1] === String(host);   // the same row: it flows; another row: it stands there at once
    dockIndKey = key;
    if (!t) { ind.classList.remove('is-on'); return; }
    if (LQ.liquid(ind, bar, t, { animate: flow })) ind.classList.add('is-on'); else dockIndKey = '';
  }
  var placeFrame = 0;
  function schedulePlace() {
    if (placeFrame) return;
    placeFrame = 1;
    function place() { placeFrame = 0; placeBtn(); }
    // Read the settled box after the header, before the next paint.
    if (window.MkFrame) MkFrame.fit(place, 2);
    else requestAnimationFrame(place);
  }
  // what moves the mood card: a resize, the roster rebuilt (day switch), the layout changed (the
  // cards glide for ~0.5 s), scrolling the corridor, the radio; and its own height
  var moodRO = typeof ResizeObserver === 'function' ? new ResizeObserver(schedulePlace) : null, moodSeen = null;
  function watchMood() { var m = list.querySelector('.rg-feedback-card'); if (moodRO && m && m !== moodSeen) { if (moodSeen) moodRO.unobserve(moodSeen); moodRO.observe(m); moodSeen = m; } paintOnThisDay(); upgradeDockIcons(m || document); schedulePlace(); }
  list.addEventListener('rg:patched', watchMood);   // the roster written by RG Engine
  // <html>'s class changes for many reasons (the night panel, a dialog, the weather); only these
  // move the mood card. Placing reads a dozen boxes, which costs a whole layout when the page has
  // just changed, so it is not done for the others.
  var rootSig = '';
  new MutationObserver(function () {
    var c = root.classList, sig = ['host-radio-open', 'mk-corridor', 'mk-cf', 'mk-cf-solo', 'mk-cl-nomood', 'mk-mobile-shell'].map(function (k) { return c.contains(k) ? 1 : 0; }).join('');
    if (sig === rootSig) return;
    rootSig = sig;
    schedulePlace();
  }).observe(root, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('resize', schedulePlace);
  window.addEventListener('resize', apply);   // (the mood card's size may follow the window's width: moodScaleOf)
  window.addEventListener('mk-card-layout', function () { schedulePlace(); setTimeout(schedulePlace, 600); });
  window.addEventListener('mk-corridor-placed', schedulePlace);   // the walls moved: the middle's box follows in the same frame's wake
  list.addEventListener('scroll', schedulePlace, { passive: true });

  /* Unified Google 2026 / Material 3 Expressive floating menu (dummy-proof, minimal text, live preview). */
  var panel = document.createElement('div');
  panel.className = 'mk-cl-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Skats un centrs');
  panel.hidden = true;
  document.body.appendChild(panel);
  var activeTab = 'center';
  function range(name, label, min, max, step) {
    return '<label class="mk-cl-range"><span>' + label + '</span><output data-out="' + name + '"></output>' +
      '<input type="range" data-own="' + name + '" min="' + min + '" max="' + max + '" step="' + step + '"></label>';
  }
  var CUP = geIcon('cup');
  var BOLT = geIcon('bolt');
  // Pure CSS/SVG Google 2026 Luminous Energy miniature & full-size scene markup (zero dithering, zero WebGL)
  function energySceneHtml(id) {
    return '<div class="mk-ge-scene" data-scene="' + id + '" aria-hidden="true">' +
      '<span class="mk-ge-s-a"></span><span class="mk-ge-s-b"></span><span class="mk-ge-s-c"></span>' +
    '</div>';
  }
  function sceneTile(c) {
    var pic = c.scene ? energySceneHtml(c.scene)
      : '<div class="mk-ge-scene" data-scene="mood" aria-hidden="true"><span class="mk-ge-s-a"></span><span class="mk-ge-s-b"></span></div>';
    return '<button type="button" class="mk-cl-tile" data-center="' + c.id + '" aria-pressed="false" title="' + c.note + '">' +
      '<i class="mk-cl-cpic" data-c="' + c.id + '">' + pic + '<b class="mk-cl-cface" aria-hidden="true"></b></i>' +
      '<span>' + c.name + '</span></button>';
  }
  function toolTile(c) {
    return '<button type="button" class="mk-cl-tool" data-center="' + c.id + '" aria-pressed="false" title="' + c.note + '">' +
      '<i class="mk-cl-tic">' + geIcon(c.id) + '</i>' +
      '<span>' + c.name + '</span></button>';
  }
  // Keep the dialog shell for theme variables and delegated events. Its
  // controls are needed only on first open, never for a saved layout.
  var ownBox;
  function ensureControls() {
    if (ownBox) return;
    var sceneCenters = CENTERS.filter(function (c) { return c.group === 'scene' && c.inMenu !== false; });
    var toolCenters = CENTERS.filter(function (c) { return c.group === 'tool' && c.inMenu !== false; });
    panel.innerHTML =
      '<section class="mk-cl-sheet mk-cl-unified" aria-label="Iestatījumi">' +
        '<div class="mk-cl-tabs" role="tablist" aria-label="Sadaļas">' +
          '<button type="button" class="mk-cl-tab" role="tab" data-tab="center" aria-selected="true">' + geIcon('tab-center') + '<span>Centrs</span></button>' +
          '<button type="button" class="mk-cl-tab" role="tab" data-tab="layout" aria-selected="false">' + geIcon('tab-layout') + '<span>Skats</span></button>' +
        '</div>' +
        '<div class="mk-cl-pane" data-pane="center">' +
          '<div data-candy-settings hidden><div class="mk-cl-sec">Konfektes</div>' +
            '<label class="mk-cl-switch"><input type="checkbox" role="switch" data-candy-hints><span>Gājienu mājieni</span></label></div>' +
          '<div class="mk-cl-sec">Gaisma</div>' +
          '<div class="mk-cl-centers">' + sceneCenters.map(sceneTile).join('') + '</div>' +
          '<div class="mk-cl-sec">Rīki</div>' +
          '<div class="mk-cl-tools">' + toolCenters.map(toolTile).join('') + '</div>' +
          '<div class="mk-cl-cshow" role="group" aria-label="Rādīt">' +
            '<label class="mk-cl-switch" title="Maiņas nogurums"><input type="checkbox" role="switch" data-chip-on="fatigue"><span>' + BOLT + 'Nogurums</span></label>' +
            '<label class="mk-cl-switch" title="Dežūras kafija"><input type="checkbox" role="switch" data-chip-on="coffee"><span>' + CUP + 'Kafija</span></label>' +
          '</div>' +
        '</div>' +
        '<div class="mk-cl-pane" data-pane="layout" hidden>' +
          '<div class="mk-cl-grid">' + LAYOUTS.map(function (l, i) {
            return '<button type="button" class="mk-cl-opt" data-layout="' + l.id + '" aria-pressed="false" title="' + l.note + '" style="--i:' + i + '">' +
              picture(l) + '<span class="mk-cl-name">' + l.name + '</span>' +
              '<i class="mk-cl-check" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m6 12.5 4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg></i></button>';
          }).join('') + '</div>' +
          '<button type="button" class="mk-cl-own-btn" data-layout="savs" aria-pressed="false" aria-expanded="false">' + geIcon('sliders') + '<span>Pielāgot</span></button>' +
          '<section class="mk-cl-own" hidden>' +
            range('max', 'Izmērs', 100, 340, 10) + range('angle', 'Leņķis', 0, 40, 1) + range('moodScale', 'Centrs', 0.7, 1.3, 0.05) +
            '<label class="mk-cl-switch"><input type="checkbox" role="switch" data-own="mood"><span>Rādīt centru</span></label>' +
          '</section>' +
        '</div>' +
        '<footer class="mk-cl-foot">' +
          '<button type="button" class="mk-cl-cancel">Atcelt</button>' +
          '<button type="button" class="mk-cl-account" title="Saglabā tavā kontā"></button>' +
          '<button type="button" class="mk-cl-save" title="Saglabā līdz 08:00">Gatavs</button>' +
        '</footer>' +
      '</section>';
    ownBox = panel.querySelector('.mk-cl-own');
    panel.querySelector('[data-candy-hints]').addEventListener('change',function(){
      window.__mkCandyCmd?.hints?.(this.checked);
    });
  }

  var PERSON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0 2c-4.4 0-8 2.2-8 5v1.5h16V19c0-2.8-3.6-5-8-5Z"/></svg>';
  var CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 12.5 4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function paintWho() {
    var p = person(), acc = panel.querySelector('.mk-cl-account'), a = accountSaved(), st = profile();
    if (!acc) return;
    var same = !!(p && a && keyOf(a) === keyOf(current()) && (!st || (st.cardCenter || 'mood') === centerNow()));
    var first = p && p.name ? String(p.name).trim().split(/\s+/)[0].replace(/[<>&]/g, '') : '';
    acc.innerHTML = !p ? PERSON + '<span>Konts</span>' : (same ? CHECK : PERSON) + '<span>' + (first || 'Konts') + '</span>';
    acc.setAttribute('aria-pressed', String(same));
    acc.classList.toggle('is-out', !p);
    acc.title = !p ? 'Ielogoties un saglabāt kontā' : same ? 'Saglabāts kontā' : 'Saglabāt savā kontā';
  }
  function setTab(tab) {
    activeTab = tab === 'layout' ? 'layout' : 'center';
    [].forEach.call(panel.querySelectorAll('.mk-cl-tab'), function (b) {
      b.setAttribute('aria-selected', String(b.dataset.tab === activeTab));
    });
    [].forEach.call(panel.querySelectorAll('.mk-cl-pane'), function (pn) {
      pn.hidden = pn.dataset.pane !== activeTab;
    });
  }
  function paint() {
    var game=window.__mkCandyCmd;
    panel.querySelector('[data-candy-settings]').hidden=!game?.hints;
    if(game?.hints)panel.querySelector('[data-candy-hints]').checked=game.hints();
    paintTiles(panel);
    paintWho();
    setTab(activeTab);
    var mc = list.querySelector('.rg-feedback-card'), mf = mc && mc.querySelector('.rg-mood-fluent-face'), mfont = mf ? getComputedStyle(mf).fontFamily : '';
    Array.prototype.forEach.call(panel.querySelectorAll('.mk-cl-cface'), function (e) { e.textContent = moodNow(mc).face; if (mfont) e.style.fontFamily = mfont; });
    var ch = chipsOn();
    Array.prototype.forEach.call(panel.querySelectorAll('[data-chip-on]'), function (i) { i.checked = ch[i.dataset.chipOn]; });
    var c = centerNow();
    Array.prototype.forEach.call(panel.querySelectorAll('[data-center]'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.center === c)); });
    var l = current();
    Array.prototype.forEach.call(panel.querySelectorAll('[data-layout]'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.layout === l.id)); });
    var isOwn = l.id === 'savs';
    var ownBtn = panel.querySelector('.mk-cl-own-btn');
    if (ownBtn) ownBtn.setAttribute('aria-expanded', String(isOwn));
    ownBox.hidden = !isOwn;
    if (isOwn) {
      var o = l.own;
      Array.prototype.forEach.call(panel.querySelectorAll('[data-own]'), function (input) {
        var k = input.dataset.own;
        var free = k === 'max' && window.MkCardLayout.free || 0, shown = free ? Math.min(o.max, free) : o.max;
        if (k === 'max') input.max = String(free ? Math.max(120, Math.min(340, Math.ceil(free / 10) * 10)) : 340);
        if (input.type === 'checkbox') input.checked = o.mood; else if (Number(input.value) !== (k === 'max' ? Math.min(o.max, Number(input.max)) : o[k])) input.value = String(o[k]);
        var out = panel.querySelector('[data-out="' + k + '"]');
        if (out) out.textContent = k === 'moodScale' ? Math.round(o[k] * 100) + '%' : k === 'max' ? shown + ' px' : o[k] + '°';
        if (k === 'moodScale') input.disabled = !o.mood;
      });
    }
  }
  function setOwn(patch) {
    for (var k in patch) own[k] = patch[k];
    own = clampOwn(own);
    preview = ownLayout(own);
    apply();
  }

  function placePanel() {
    var w = Math.round(Math.max(296, Math.min(332, window.innerWidth - 24)));
    panel.style.setProperty('--mk-cl-side', w + 'px');
  }
  window.addEventListener('resize', function () { if (isOpen) placePanel(); });
  window.addEventListener('mk-corridor-fit', function () { if (isOpen) paint(); });

  var MM = window.MinkaMotion, isOpen = false;
  function open() {
    if (isOpen) return;
    ensureControls();
    isOpen = true;
    preview = null;
    var l = current();
    if (l.id === 'savs') own = clampOwn(l.own);
    panel.hidden = false;
    placePanel();
    btn.setAttribute('aria-expanded', 'true');
    paint();
    var sh = panel.querySelector('.mk-cl-sheet');
    if (MM && sh) MM.animate(sh, [{ opacity: 0, translate: '22px 0' }, { opacity: 1, translate: '0 0' }], 'spring-default');
    panel.classList.add('is-entering');
    clearTimeout(open.t); open.t = setTimeout(function () { panel.classList.remove('is-entering'); }, 450);
    var sel = panel.querySelector('.mk-cl-tab[aria-selected="true"]');
    if (sel) sel.focus({ preventScroll: true });
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('pointerdown', onOutside, true);
  }
  function close(keep) {
    if (!isOpen) return;
    isOpen = false;
    if (!keep) preview = null;
    pendingSave = null;
    apply();
    btn.setAttribute('aria-expanded', 'false');
    root.classList.remove('mk-cl-live');
    schedulePlace();
    document.removeEventListener('keydown', onKey, true);
    document.removeEventListener('pointerdown', onOutside, true);
    var hide = function () { if (!isOpen) panel.hidden = true; };
    var sh = panel.querySelector('.mk-cl-sheet');
    if (!MM || !sh) { hide(); return; }
    var an = MM.animate(sh, [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '18px 0' }], 'effects-fast', { fill: 'forwards' });
    if (an && an.finished) an.finished.catch(function () {}).then(function () { hide(); try { an.cancel(); } catch (_e) {} });
    else hide();
  }
  function onKey(e) { if (e.key === 'Escape') { e.preventDefault(); close(); btn.focus(); } }
  function onOutside(e) { if (!panel.contains(e.target) && !btn.contains(e.target)) close(); }
  quick.addEventListener('click', function (e) {
    var q = e.target.closest('[data-q]');
    if (!q) return;
    var l = q.dataset.q === 'savs' ? (current().id === 'savs' ? current() : lastOwn()) : byId(q.dataset.q);
    close();
    saveDevice(l); saveAccount(l); remember(l);
    preview = null;
    apply();
  });
  watchMood();

  var pendingSave = null;
  function saveDevice(l) {
    try {
      if (l.id === DEFAULT) localStorage.removeItem(DEVICE);
      else localStorage.setItem(DEVICE, JSON.stringify({ layout: asStored(l), until: nextHandover(Date.now()) }));
    } catch (_e) {}
  }
  function saveAccount(l) {
    var p = person(), m = media();
    if (!p) return false;
    try { localStorage.setItem(KEY + p.workerId, asStored(l)); } catch (_e) {}
    if (m && m.change && profile()) m.change({ type: 'settings', settings: { cardLayout: asStored(l), cardCenter: centerNow(), cardChips: chipsOn() } });
    return true;
  }
  btn.addEventListener('click', function () { if (isOpen) close(); else open(); });
  panel.addEventListener('click', function (e) {
    var tb = e.target.closest('.mk-cl-tab');
    if (tb) { setTab(tb.dataset.tab); return; }
    var opt = e.target.closest('[data-layout]');
    if (opt) {
      if (opt.dataset.layout === 'savs' && current().id === 'savs') {
        preview = byId(DEFAULT);
      } else {
        preview = opt.dataset.layout === 'savs' ? ownLayout(own) : byId(opt.dataset.layout);
      }
      apply(); paint(); return;
    }
    var cb = e.target.closest('[data-center]');
    if (cb) { setCenter(cb.dataset.center); triggerGoogleEnergy(cb, 'click'); paint(); return; }
    if (e.target.closest('.mk-cl-cancel')) { close(); return; }
    var l = current();
    if (e.target.closest('.mk-cl-save')) { saveDevice(l); saveAccount(l); remember(l); preview = null; close(true); return; }
    if (e.target.closest('.mk-cl-account')) {
      saveDevice(l); remember(l);
      if (saveAccount(l)) { preview = null; close(true); return; }
      pendingSave = l;
      var m = media();
      if (m && m.open) m.open({ center: true });
    }
  });
  var liveTimer = 0;
  panel.addEventListener('input', function (e) {
    // fatigue / coffee on the centre: a display choice, kept on this computer at once
    var chip = e.target.dataset && e.target.dataset.chipOn;
    if (chip) {
      var ch = chipsOn(); ch[chip] = e.target.checked;
      try { localStorage.setItem(CHIPS, JSON.stringify(ch)); } catch (_e) {}
      paintChips(list.querySelector('.rg-feedback-card'));
      return;
    }
    var k = e.target.dataset && e.target.dataset.own;
    if (!k) return;
    root.classList.add('mk-cl-live');
    clearTimeout(liveTimer);
    liveTimer = setTimeout(function () { root.classList.remove('mk-cl-live'); }, 400);
    var patch = {};
    patch[k] = e.target.type === 'checkbox' ? e.target.checked : Number(e.target.value);
    setOwn(patch);
  });

  /* The centre: the mood card (default) or one of a few pictures in its place, each of them still
     the team's mood: the ink takes the mood's own colour, the mood's face sits on the picture with
     its word, and the rating faces are under it (a tap there is the mood card's own button). Moving
     dither from dithercn's examples (js/page/mk-dither.js), the cat with the sword in the rain, and
     the gallery's two games, Mīnas and Konfektes, opened from here
     (js/page/mood-gallery-pc.js). The mood card stays underneath, hidden, so the layout measures
     it as before. Kept like the quick switch: this computer until 8:00. */
  var CENTER = KEY + 'center';
  function normalizeCenterId(id) {
    if (id === 'club') return 'candy';
    if (!id) return null;
    if (LEGACY_CENTER[id]) id = LEGACY_CENTER[id];
    return byCenter(id) ? id : null;
  }
  function centerNow() {
    try { var v = JSON.parse(localStorage.getItem(CENTER) || 'null'); var lid = v && v.until > Date.now() ? normalizeCenterId(v.id) : null; if (lid) return lid; } catch (_e) {}
    var st = profile();
    var pid = st && st.cardCenter ? normalizeCenterId(st.cardCenter) : null;
    return pid || 'mood';
  }
  function byCenter(id) {
    if (LEGACY_CENTER[id]) id = LEGACY_CENTER[id];
    for (var i = 0; i < CENTERS.length; i++) if (CENTERS[i].id === id) return CENTERS[i];
    return null;
  }
  function setCenter(id) {
    if (id === 'candy' && !pcLoad) loadPC().catch(function () {});
    var wasGame = gameOn();
    // the mood too is a choice of its own (removing the key let the account's saved centre come back at once)
    try { localStorage.setItem(CENTER, JSON.stringify({ id: id, until: nextHandover(Date.now()) })); } catch (_e) {}
    centerSig = '';
    schedulePlace();
    if (wasGame !== gameOn()) {   // the walls make room for the game, or close in again: at once, no glide
      var moving = [].slice.call(list.querySelectorAll('.card.mk-mid-card'));
      moving.forEach(function (c) { c.classList.add('mk-cor-fresh'); });
      window.dispatchEvent(new Event('mk-card-layout'));
      setTimeout(function () { moving.forEach(function (c) { c.classList.remove('mk-cor-fresh'); }); }, 160);
    }
  }
  var centerEl = document.createElement('div');
  centerEl.className = 'mk-cl-center';
  centerEl.hidden = true;
  document.body.appendChild(centerEl);
  var centerSig = '';
  var MOOD_WORD = { excellent: 'Lieliski', good: 'Labi', ok: 'Normāli', bad: 'Slikti', terrible: 'Ļoti slikti' };
  // the mood as the mood card shows it now: its key, colours and face
  function moodNow(mood) {
    var st = mood && mood.querySelector('.rg-mood-stage'), face = mood && mood.querySelector('.rg-mood-fluent-face');
    var key = st ? st.dataset.rgMood : 'none';
    // no words for no rating (the user: room for the game)
    return { key: key, word: MOOD_WORD[key] || '', face: face ? face.textContent.trim() : '🙂',
      c1: st && st.style.getPropertyValue('--rg-mood-primary') || '', c2: st && st.style.getPropertyValue('--rg-mood-secondary') || '' };
  }
  // The rating row: the mood card's own row, copied, and dressed by the mood card's own rules: they
  // are written for "#grafiks-list .rg-feedback-card …", so they are copied once with that part
  // read as ".mk-cl-moodrow" (every rule about the row, its buttons, counts and the comments' icon,
  // also inside @media and @layer). The same buttons, the same look, whatever the card wears.
  // A press is the card's own button.
  function rateRow() { return '<div class="mk-cl-moodrow" role="group" aria-label="Novērtē maiņu"></div>'; }
  var rowStyled = false, ROW_RE = /rg-pulse|rg-comment-icon|rg-feedback-badge|mx-draw/;
  function mirrorRowStyles() {
    if (rowStyled) return;
    rowStyled = true;
    var out = [];
    // split a selector list at its own commas only (never inside :is(a, b) / :not(a, b))
    var parts = function (sel) {
      var out = [], depth = 0, from = 0;
      for (var i = 0; i < sel.length; i++) {
        var ch = sel.charAt(i);
        if (ch === '(') depth++; else if (ch === ')') depth--;
        else if (ch === ',' && !depth) { out.push(sel.slice(from, i)); from = i + 1; }
      }
      out.push(sel.slice(from));
      return out;
    };
    var rewrite = function (sel) {
      return parts(sel).filter(function (x) { return ROW_RE.test(x) && /rg-feedback-card/.test(x); })
        .map(function (x) { return x.replace(/#grafiks-list\s*/g, '').replace(/\.card(?=\.)/g, '').replace(/\.rg-feedback-card(?:\.[\w-]+|:not\([^)]*\))*/g, '.mk-cl-moodrow'); }).join(',');
    };
    var walk = function (rules, wrap) {
      [].forEach.call(rules, function (r) {
        if (r.selectorText) {
          if (!ROW_RE.test(r.selectorText)) return;
          var sel = rewrite(r.selectorText);
          if (sel) out.push(wrap(sel + '{' + r.style.cssText + '}'));
        } else if (r.cssRules) {
          // keep each rule's condition and layer: a layered !important outranks an unlayered one
          var at = r instanceof CSSMediaRule ? '@media ' + r.media.mediaText
            : window.CSSContainerRule && r instanceof CSSContainerRule ? '@container ' + (r.containerName ? r.containerName + ' ' : '') + (r.containerQuery || r.conditionText)
            : r instanceof CSSSupportsRule ? '@supports ' + r.conditionText
            : window.CSSLayerBlockRule && r instanceof CSSLayerBlockRule ? '@layer ' + r.name : '';
          walk(r.cssRules, at ? function (t) { return wrap(at + '{' + t + '}'); } : wrap);
        }
      });
    };
    [].forEach.call(document.styleSheets, function (sh) { var rs; try { rs = sh.cssRules; } catch (_e) { return; } if (rs) walk(rs, function (t) { return t; }); });
    var st = document.createElement('style');
    st.id = 'mk-cl-moodrow-css';
    st.textContent = out.join('\n');
    document.head.appendChild(st);
  }
  function paintRate() {
    var host = centerEl.querySelector('.mk-cl-moodrow'), mood = list.querySelector('.rg-feedback-card'), taps = mood && mood.querySelector('.rg-pulse-taps');
    if (!host || !taps) return;
    mirrorRowStyles();
    var copy = taps.cloneNode(true), sw = copy.querySelector('.mk-cl-bar');
    if (sw) sw.remove();                                    // (the layout switch docked in the card's row is not part of the copy)
    copy.classList.remove('has-drop', 'has-drop-today', 'is-drop-ready');   // (nor the rated day's tab: there is no day strip over a game)
    copy.querySelectorAll('[id]').forEach(function (e) { e.removeAttribute('id'); });
    [].forEach.call(copy.children, function (b, i) { b.dataset.tap = i; });
    // the card's own custom properties (sizes, colours) on the host
    var cs = getComputedStyle(mood);
    for (var i = 0; i < cs.length; i++) { var p = cs[i]; if (p.charCodeAt(0) === 45 && p.charCodeAt(1) === 45 && /^--(rg|mx|mk-mx|tap|pulse|md-sys|m3-|mb-)/.test(p)) host.style.setProperty(p, cs.getPropertyValue(p)); }   // (md-sys, m3, mb: the M3 look's tones)
    var docked = host.querySelector('.mk-cl-bar');   // the layout switch docked in the row stays (M3), in the new copy
    host.replaceChildren(copy);
    if (docked) copy.appendChild(docked);
    upgradeDockIcons(host);
  }
  // the mood line: its face and word, then the shift's fatigue and coffee as on the mood card (each
  // can be switched off in the menu); the coffee chip opens the coffee statistics, as there
  function moodLine() {
    return '<div class="mk-cl-mood-line" title="Komandas noskaņa"><span class="mk-cl-mface" aria-hidden="true"></span><span class="mk-cl-mword"></span>' +
      '<span class="mk-cl-chip" data-chip="fatigue" title="Maiņas nogurums">' + BOLT + '<b></b></span>' +
      '<button type="button" class="mk-cl-chip" data-chip="coffee" title="Šīs dežūras kafija: atver statistiku">' + CUP + '<b></b></button></div>';
  }
  var CHIPS = KEY + 'chips';
  function chipsOn() {
    try { var v = JSON.parse(localStorage.getItem(CHIPS) || 'null'); if (v) return { fatigue: v.fatigue !== false, coffee: v.coffee !== false, cat: v.cat !== false }; } catch (_e) {}
    var st = profile(), a = st && st.cardChips;
    return a ? { fatigue: a.fatigue !== false, coffee: a.coffee !== false, cat: a.cat !== false } : { fatigue: true, coffee: true, cat: true };
  }
  // the daily cat and what it says can be switched off with the other two (css/page/card-layout.css)
  root.classList.toggle('mk-cl-nocat', !chipsOn().cat);
  function paintChips(mood) {
    var on = chipsOn(), box = centerEl.firstElementChild;
    root.classList.toggle('mk-cl-nocat', !on.cat);
    if (!box) return;
    ['fatigue', 'coffee'].forEach(function (k) {
      var chip = box.querySelector('.mk-cl-chip[data-chip="' + k + '"]'), src = mood && mood.querySelector(k === 'fatigue' ? '[data-rg-fatigue-num]' : '[data-rg-coffee-num]');
      if (!chip) return;
      chip.hidden = !on[k] || !src;
      if (src) chip.querySelector('b').textContent = src.textContent.trim();
    });
  }
  function gameStat(id) {
    try {
      var today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Riga', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
      if (id === 'mines') { var d = (JSON.parse(localStorage.getItem('minkaMinesDailyV1') || '{}') || {})[today]; return d ? (d.won ? 'Šodien: ' + d.time + ' s' : 'Šodien: zaudēts') : 'Šodienas laukums gaida'; }
      var b = JSON.parse(localStorage.getItem('minkaCandyBestV1') || 'null');
      var v = b && typeof b === 'object' ? b[today] : b;
      return v ? 'Tavs labākais: ' + (v.score != null ? v.score : v) : 'Dienas laukums visiem vienāds';
    } catch (_e) { return ''; }
  }
  // A game's three window buttons, at its top right (the user): close; the usual size; large, over the whole middle between the
  // side cards (the middle cards step out of sight for it: card-layout.css, mk-cl-game-max). Colleagues could not see the
  // pieces in the small box. The choice is kept on this computer, for every game.
  var MAX_KEY = 'minkaGameMaxV1';
  var WCTL = '<div class="mk-cl-wctl" role="group" aria-label="Spēles logs">'
    + '<button type="button" class="mk-cl-wb is-close" data-w="close" title="Aizvērt spēli" aria-label="Aizvērt spēli"></button>'
    + '<button type="button" class="mk-cl-wb is-min" data-w="min" title="Parastais izmērs" aria-label="Parastais izmērs"></button>'
    + '<button type="button" class="mk-cl-wb is-max" data-w="max" title="Liels: pa visu vidu" aria-label="Liels: pa visu vidu"></button></div>';
  function gameMaxNow() { var c = byCenter(centerNow()); try { return !!(c && c.game) && current().mood !== false && localStorage.getItem(MAX_KEY) === '1'; } catch (_e) { return false; } }
  // (the same game goes on in its new box: each game follows its box by itself, and Konfektes keeps its count of columns)
  function setGameMax(on) { if (on === gameMaxNow()) return; try { localStorage.setItem(MAX_KEY, on ? '1' : '0'); } catch (_e) {} schedulePlace(); }
  function gameThemeMap(th, gameId) {
    if (gameId && gameId !== 'candy') return (gameId === 'catnap') ? 'donut' : gameId === 'mines' ? 'frozen' : 'classic';
    if (/^realm[0-6]$/.test(th)) return th;
    if (th === 'frozen' || th === 'ice') return 'frozen';
    if (th === 'devil') return 'devil';
    if (th === 'soda' || th === 'mint') return 'soda';
    if (th === 'berry') return 'donut';
    return 'classic';
  }
  var curGameTheme = 'classic';
  function gtNews(id) { var n = gameNews[id]; return '<em class="mk-gt-cnt" data-gt-news="' + id + '"' + (n ? '>' + n : ' hidden>') + '</em>'; }
  function gameToolbarHtml(id) {
    var gt = gameThemeMap(curGameTheme, id), isC = id === 'candy';
    // Inline the three icons so cold starts do not depend on the Konfektes sprite.
    return '<div class="mk-gtool" data-gt="' + gt + '" role="toolbar" aria-label="Spēles rīkjosla">'
      + (isC ? '<div class="mk-gt-grp is-boost">'
        + '<button type="button" class="mk-gtb mk-gtb-b" data-gt="boost:hammer" title="Āmurs: noņem vienu lauciņu"><svg class="mk-gt-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15.5v7" stroke="#2bbfae" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="9" r="7.4" fill="#ff4f93" stroke="#c2306a" stroke-width="1"/><path d="M12 9.2a1.4 1.4 0 0 1-1.4-1.4 2.6 2.6 0 0 1 2.8-2.6 3.9 3.9 0 0 1 3.7 4.1 5.2 5.2 0 0 1-5.4 5 6.4 6.4 0 0 1-6.2-6.6" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/></svg><em class="mk-gt-cnt" data-gt-b="hammer">0</em></button>'
        + '<button type="button" class="mk-gtb mk-gtb-b" data-gt="boost:row" title="Rentgens: notīra rindu"><svg class="mk-gt-ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="18" height="10" rx="5" fill="currentColor"/><path d="M7 7l-2 10M11 7l-2 10M15 7l-2 10M19 7l-2 10" stroke="#fff" stroke-opacity=".6" stroke-width="1.6"/></svg><em class="mk-gt-cnt" data-gt-b="row">0</em></button>'
        + '<button type="button" class="mk-gtb mk-gtb-b" data-gt="boost:hand" title="Roka: brīvi samaina 2 blakus lauciņus"><svg class="mk-gt-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 11V5a1.5 1.5 0 0 1 3 0v5V3.5a1.5 1.5 0 0 1 3 0V10V5a1.5 1.5 0 0 1 3 0v6.5V8a1.5 1.5 0 0 1 3 0v6c0 4.4-3 8-7.5 8-3 0-4.6-1.4-6.2-3.6L3.6 14.2a1.6 1.6 0 0 1 2.6-1.9Z" fill="currentColor"/></svg><em class="mk-gt-cnt" data-gt-b="hand">0</em></button>'
        + '</div><i class="mk-gt-sep" aria-hidden="true"></i>' : '')
      + '<div class="mk-gt-grp">'
      + '<button type="button" class="mk-gtb" data-gt="add" title="Pievienot reakciju" aria-label="Pievienot reakciju"><svg class="mk-gt-plus" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" aria-hidden="true"><path d="M8 2.5v11M2.5 8h11"/></svg></button>'
      + '<button type="button" class="mk-gtb mk-gtb-ios" data-gt="chat" title="Komentāri" aria-label="Komentāri"><span class="mk-ge-dock-tile is-chat is-sm">' + geSvgChat() + '</span><em class="mk-gt-cnt is-chat" data-gt-chat hidden></em></button>'
      + '</div><i class="mk-gt-sep" aria-hidden="true"></i>'
      + '<div class="mk-gt-grp is-games">'
      + '<button type="button" class="mk-gtb mk-gtb-ios mk-gtb-g' + (id === 'candy' ? ' is-on' : '') + '" data-gt="game:candy" title="Konfektes" aria-label="Konfektes">' + gameIconWrap('assets/candy/ui/ico-candy.webp?v=5', '') + gtNews('candy') + '</button>'
      + '<button type="button" class="mk-gtb mk-gtb-ios mk-gtb-g' + (id === 'runner' ? ' is-on' : '') + '" data-gt="game:runner" title="Saldumu Burbuļi" aria-label="Saldumu Burbuļi">' + gameIconWrap('assets/candy/ui/ico-bubble.webp?v=3', '') + gtNews('runner') + '</button>'
      + '<button type="button" class="mk-gtb mk-gtb-ios mk-gtb-g' + (id === 'catnap' ? ' is-on' : '') + '" data-gt="game:catnap" title="Kaķu miegs" aria-label="Kaķu miegs">' + gameIconWrap('assets/candy/ui/ico-catnap.webp?v=3', '') + gtNews('catnap') + '</button>'
      + '<button type="button" class="mk-gtb mk-gtb-ios mk-gtb-g' + (id === 'pool' ? ' is-on' : '') + '" data-gt="game:pool" title="Biljards 9" aria-label="Biljards 9">' + POOL_ICON + gtNews('pool') + '</button>'
      + '</div>'
      + '<div class="mk-gt-grp is-right">'
      + '<button type="button" class="mk-gtb-ico is-vol" data-gt="sound" title="Skaņa" aria-label="Skaņa" aria-pressed="true"></button>'
      + '<button type="button" class="mk-gtb-ico is-opt" data-gt="options" title="Opcijas un izkārtojums" aria-label="Opcijas un izkārtojums" aria-haspopup="dialog"></button>'
      + '</div></div>';
  }
  function syncGameToolbar(hud) {
    var tb = centerEl.querySelector('.mk-gtool'); if (!tb) return;
    var cid = centerNow();
    if (hud && hud.theme) curGameTheme = hud.theme;
    tb.dataset.gt = gameThemeMap(curGameTheme, cid);
    var liveSt = window.__mkCandyCmd && window.__mkCandyCmd.state ? window.__mkCandyCmd.state() : null;
    var st = liveSt ? Object.assign({}, liveSt, hud || {}) : hud;
    var group=tb.querySelector('.is-boost'), tools=st && st.tools;
    if (group && !!tools !== tb.hasAttribute('data-syrup')) {
      tb.toggleAttribute('data-syrup',!!tools);
      if(tools){
        group._sweetButtons=group.innerHTML;
        group.innerHTML=tools.map(function(t){
          return '<button type="button" class="mk-gtb mk-gtb-b" data-gt="boost:'+t.key+'" title="'+t.title+'" aria-label="'+t.title+'">'+
            '<img alt="" class="mk-gt-ic" src="'+t.src+'"><em class="mk-gt-cnt" data-gt-b="'+t.key+'"></em></button>';
        }).join('');
      } else group.innerHTML=group._sweetButtons;
    }
    if (tools || (st && st.hammer != null)) {
      var active=tools ? st.activeTool : st.armed;
      (tools || ['hammer', 'row', 'hand']).forEach(function (item) {
        var k=tools ? item.key : item;
        var el2 = tb.querySelector('[data-gt-b="' + k + '"]'), btn2 = el2 && el2.parentNode;
        if (!el2 || !btn2) return;
        var v = tools ? item.count : +st[k] || 0;
        el2.textContent = v;
        el2.hidden = v <= 0;
        btn2.disabled = v <= 0;
        btn2.classList.toggle('is-armed', active === k);
        btn2.setAttribute('aria-pressed', String(active === k));
      });
    }
    if (st && st.sfxOff != null) {
      var vb = tb.querySelector('[data-gt="sound"]');
      if (vb) { vb.classList.toggle('is-muted', !!st.sfxOff); vb.setAttribute('aria-pressed', String(!st.sfxOff)); }
    }
    syncChatCount(tb);
  }
  function syncChatCount(tb) {
    var mood = list.querySelector('.rg-feedback-card');
    var cc = mood && mood.querySelector('.rg-pulse-write--comment .rg-feedback-action-count');
    var cEl = tb.querySelector('[data-gt-chat]');
    if (cEl) {
      var txt = cc ? cc.textContent.trim() : '';
      if (cEl.textContent !== txt) cEl.textContent = txt;
      cEl.hidden = !txt || txt === '0';
    }
  }
  window.addEventListener('mk-candy-theme', function (e) { syncGameToolbar(e.detail || {}); });
  window.addEventListener('mk-candy-hud', function (e) { syncGameToolbar(e.detail || {}); });
  function centerHtml(id, mood) {
    var c = byCenter(id);
    if (c.game) return '<div class="mk-cl-art mk-cl-game' + (gameMaxNow() ? ' is-big' : '') + '" data-c="' + id + '">' + WCTL + '<div class="mk-cl-game-box"></div>' + gameToolbarHtml(id) + rateRow() + '</div>';
    if (c.widget) return '<div class="mk-cl-art mk-cl-widget" data-c="' + id + '"><div class="mk-cl-wbox"></div>' + moodLine() + rateRow() + '</div>';
    var art = energySceneHtml(c.scene || 'vilnis');
    return '<div class="mk-cl-art mk-cl-energy" data-c="' + id + '"><div class="mk-cl-stage">' + art + '<span class="mk-cl-bigface" aria-hidden="true"></span></div>' + moodLine() + rateRow() + '</div>';
  }
  function paintMood() {
    var box = centerEl.firstElementChild, mood = list.querySelector('.rg-feedback-card');
    if (!box || !mood) return;
    var m = moodNow(mood), th = theme(), ink = css(th.ramp(.8));
    box.style.setProperty('--ink', ink);
    box.style.setProperty('--ink2', css(th.ramp(.45)));
    box.style.setProperty('--ink3', css(th.third));
    box.dataset.mood = m.key;
    var ff = mood.querySelector('.rg-mood-fluent-face'), font = ff ? getComputedStyle(ff).fontFamily : '';
    Array.prototype.forEach.call(box.querySelectorAll('.mk-cl-mface, .mk-cl-bigface'), function (e) { e.textContent = m.face; delete e.dataset.own; if (font) e.style.fontFamily = font; });
    var w = box.querySelector('.mk-cl-mword'); if (w) w.textContent = m.word;
    paintChips(mood);
    centerEl.style.setProperty('--mk-face', JSON.stringify(m.face || '🙂'));
    if (font) centerEl.style.setProperty('--mk-face-font', font);
  }
  // a new header picture changes the theme's colour: the centre follows
  // (the header's palette is written inline on #minkaBarWrap: header-appearance.js)
  var themeWatch = new MutationObserver(function () { var was = themeCache; if (!centerEl.hidden && was && theme() !== was) paintMood(); });
  (function watchTheme() { var w = document.getElementById('minkaBarWrap'); if (w) themeWatch.observe(w, { attributes: true, attributeFilter: ['style'] }); else setTimeout(watchTheme, 500); })();
  var moodWatch = null, moodWatched = null;
  function watchMoodState(mood) {
    var st = mood && mood.querySelector('.rg-mood-stage');
    if (st === moodWatched) return;
    if (moodWatch) moodWatch.disconnect();
    moodWatched = st;
    if (!st) return;
    moodWatch = new MutationObserver(function () {
      if (centerEl.hidden) return;
      paintMood(); paintRate();
      // Comments can arrive after the initial game HUD event.
      var toolbar = centerEl.querySelector('.mk-gtool');
      if (toolbar) syncChatCount(toolbar);
    });
    var actions = mood.querySelector('.rg-feedback-card-actions');
    if (actions) moodWatch.observe(actions, { childList: true, characterData: true, subtree: true });
    moodWatch.observe(st, { attributes: true, attributeFilter: ['data-rg-mood', 'style'] });
    var face = mood.querySelector('.rg-mood-fluent-face');
    if (face) moodWatch.observe(face, { childList: true, characterData: true, subtree: true });
    // the fatigue and coffee numbers
    Array.prototype.forEach.call(mood.querySelectorAll('[data-rg-fatigue-num], [data-rg-coffee-num]'), function (n) { moodWatch.observe(n, { childList: true, characterData: true, subtree: true }); });
    // the row too: counts, the comments' number, the chosen face
    var taps = mood.querySelector('.rg-pulse-taps');
    if (taps) moodWatch.observe(taps, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'data-total'] });
  }
  function placeCenter(M) {
    var id = centerNow(), l = current(), mood = list.querySelector('.rg-feedback-card');
    var on = id !== 'mood' && !!M && !!mood && l.mood !== false;
    candyBtn.setAttribute('aria-pressed', String(on && id === 'candy'));
    runBtn.setAttribute('aria-pressed', String(on && id === 'runner'));
    napBtn.setAttribute('aria-pressed', String(on && id === 'catnap'));
    poolBtn.setAttribute('aria-pressed', String(on && id === 'pool'));

    // The game in the usual grid (Režģis): the mood card is one cell of two columns among the cards; for
    // the game it takes four and the height down to the switch, and the cards close up in the rest
    // (card-layout.css mk-cl-game-grid).
    var gameGrid = on && id === 'candy' && !root.classList.contains('mk-corridor');
    if (root.classList.contains('mk-cl-game-grid') !== gameGrid) root.classList.toggle('mk-cl-game-grid', gameGrid);
    if (mood) {
      var mh = gameGrid ? Math.max(0, Math.round(roomBottom() - mood.getBoundingClientRect().top)) + 'px' : '';
      if (mood.style.getPropertyValue('min-height') !== mh) { if (mh) mood.style.setProperty('min-height', mh, 'important'); else mood.style.removeProperty('min-height'); }
    }
    if (on !== root.classList.contains('mk-cl-center-on')) document.dispatchEvent(new CustomEvent('mk-mood-covered', { detail: on }));
    root.classList.toggle('mk-cl-center-on', on);
    var max = on && gameMaxNow(), gEl = centerEl.querySelector('.mk-cl-game');
    if (root.classList.contains('mk-cl-game-max') !== max) root.classList.toggle('mk-cl-game-max', max);
    if (gEl && gEl.classList.contains('is-big') !== max) gEl.classList.toggle('is-big', max);   // (the game reads it for its width, mood-gallery-pc.js gameW)
    centerEl.hidden = !on;
    if (!on) { if (centerSig || centerEl.firstChild) { centerSig = ''; centerMood = null; centerBox = ''; unmountGame(); unmountWidget(); stopLive(); centerEl.innerHTML = ''; } return; }   // (firstChild: setCenter has already cleared centerSig, and the game stayed alive, hidden)
    // The picture (its worker and WebGL program) or the game lives on through day switches: only a
    // new choice builds it again. The mood's face, word and rating row follow the day's own mood
    // card when that card is a new one; later changes to it come through watchMoodState.
    var fresh = id !== centerSig;
    if (fresh) {
      centerSig = id; unmountGame(); unmountWidget(); stopLive();
      centerEl.dataset.center = id; centerEl.innerHTML = centerHtml(id, mood);
      var cc = byCenter(id);
      if (cc.game) mountGame(cc.game); else if (cc.widget) mountWidget(cc.widget); else startFx(cc);
    }
    else if (widget && widget.sync) widget.sync();   // a day switch: the month follows the shown day
    if (fresh) { centerMood = mood; watchMoodState(mood); paintMood(); paintRate(); syncGameToolbar(); }
    else if (mood !== centerMood) {
      // a new day's mood card: its face and row are copied right after this frame is painted (the
      // copy reads the card's styles; before the paint that would hold the new day back)
      centerMood = mood;
      setTimeout(function () { if (centerMood !== mood || centerEl.hidden) return; watchMoodState(mood); paintMood(); paintRate(); }, 0);
    }
    // a mood card scrolled up under the day rail: what is under the rail is not shown (the box is
    // fixed and above the page, it would lie over the rail)
    var Hb = header && header.getBoundingClientRect(), cut = Hb && Hb.height ? Math.max(0, Math.round(Hb.bottom - M.top)) : 0;
    var box = Math.round(M.left) + ',' + Math.round(M.top) + ',' + Math.round(M.width) + ',' + Math.round(M.height) + ',' + cut;
    if (box !== centerBox) {
      centerBox = box;
      // the game is shown once its box has stopped changing (the walls step back over ~0.6 s): it
      // appears at its size instead of growing in front of you
      if (game && Date.now() < settleUntil) { clearTimeout(settleTimer); settleTimer = setTimeout(settled, 90); }
      centerEl.style.left = Math.round(M.left) + 'px'; centerEl.style.top = Math.round(M.top) + 'px';
      centerEl.style.width = Math.round(M.width) + 'px'; centerEl.style.height = Math.round(M.height) + 'px';
      centerEl.style.clipPath = cut ? 'inset(' + cut + 'px 0 0 0)' : '';
    }
  }
  var centerMood = null, centerBox = '', settleUntil = 0, settleTimer = 0;
  function settled() { settleUntil = 0; centerEl.classList.remove('is-settling'); }
  // The game stream is separate from RG. Only a mounted records window
  // needs it. Incoming messages can refresh a list, never the active game.
  var stopBoard;
  window.MinkaWatchBoard = function (node, topics, read) {
    if (stopBoard) stopBoard();
    var api = window.MinkaApi;
    if (!node || !api || !api.base || !api.getToken()) return;
    var socket, pending, timer, stopped, reading, again, rollover;
    function nextDay() {
      if (!topics.includes('daily')) return;
      var fmt = new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/Riga', year:'numeric', month:'2-digit', day:'2-digit'});
      var now = Date.now(), day = fmt.format(now);
      var lo = now, hi = now + 26 * 3600000;
      while (hi-lo > 500) {
        var mid = Math.floor((lo+hi)/2);
        if (fmt.format(mid) === day) lo = mid; else hi = mid;
      }
      rollover = setTimeout(function () { if (open()) { refresh(); nextDay(); } }, hi-now+100);
    }
    function open() { return !stopped && node.isConnected && !node.closest('[hidden]'); }
    function refresh() {
      if (!open() || document.hidden) return;
      if (reading) { again = true; return; }
      reading = true;
      Promise.resolve().then(read).catch(function () {}).finally(function () {
        reading = false;
        if (again) { again = false; refresh(); }
      });
    }
    function disconnect() {
      clearTimeout(timer);
      if (pending) pending.abort();
      pending = null;
      if (socket) socket.close(1000);
      socket = null;
    }
    var removed = new MutationObserver(function () { if (!open()) stop(); });
    function stop() {
      stopped = true;
      clearTimeout(rollover);
      disconnect();
      removed.disconnect();
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('online', resume);
      window.removeEventListener('offline', disconnect);
      window.removeEventListener('pagehide', disconnect);
      window.removeEventListener('pageshow', resume);
      if (stopBoard === stop) stopBoard = null;
    }
    function retry() {
      clearTimeout(timer);
      if (open() && !document.hidden) timer = setTimeout(function () { refresh(); connect(); }, 30000);
    }
    async function connect() {
      if (socket || pending || !open() || document.hidden || !navigator.onLine || !api.getToken()) return;
      if (!window.WebSocket) { retry(); return; }
      var controller = pending = new AbortController();
      try {
        var res = await api.apiFetch('/api/games/live', {method:'POST',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])});
        if (!res.ok) { retry(); return; }
        var ticket = (await res.json()).ticket;
        if (controller.signal.aborted || !ticket || document.hidden || !open()) return;
        var ws = socket = new WebSocket(api.base.replace(/^http/, 'ws') + '/api/games/live', ticket);
        ws.onopen = function () { if (socket === ws) refresh(); };
        ws.onmessage = function (e) { if (socket === ws && topics.includes(e.data)) refresh(); };
        ws.onclose = function () { if (socket === ws) { socket = null; retry(); } };
      } catch (_e) { if (!controller.signal.aborted) retry(); }
      finally { if (pending === controller) pending = null; }
    }
    function resume() { if (document.hidden) disconnect(); else connect(); }
    stopBoard = stop;
    queueMicrotask(function () {
      if (!open()) { stop(); return; }
      // Watch removal and hidden flags only, never the animated subtree.
      for (var el = node; el; el = el.parentElement) {
        removed.observe(el, {childList:el !== node,attributes:true,attributeFilter:['hidden']});
      }
      document.addEventListener('visibilitychange', resume);
      window.addEventListener('online', resume);
      window.addEventListener('offline', disconnect);
      window.addEventListener('pagehide', disconnect);
      window.addEventListener('pageshow', resume);
      nextDay();
      connect();
    });
  };
  // the games: the gallery's own Windows 98 (js/page/mood-gallery-pc.js), one game mounted in the box
  var PC_SRC = 'js/page/mood-gallery-pc.js?v=20261222kitL', pcLoad = null, game = null;
  var BOSS_ENG_SRC = 'js/page/boss-engine.js?v=20261212boss30';
  var BUB_SRC = 'js/page/mk-bubble.js?v=20261222kitL', bubLoad = null;
  var NAP_SRC = 'js/page/mk-catnap.js?v=20261222kitL', napLoad = null;
  var POOL_SRC = 'js/page/mk-pool.js?v=20261222pool1', poolLoad = null;
  function mountGame(app) {
    var box = centerEl.querySelector('.mk-cl-game-box');
    if (app === 'pool') {   // its own file, no pictures
      if (!poolLoad) poolLoad = new Promise(function (ok, no) {
        if (window.MinkaPool) { ok(); return; }
        var sc = document.createElement('script'); sc.src = POOL_SRC; sc.onload = ok; sc.onerror = function () { poolLoad = null; no(); }; document.head.appendChild(sc);
      });
      poolLoad.then(function () { if (box.isConnected && !game && centerNow() === 'pool') game = window.MinkaPool.open({ mount: box }); }, function () {});
      return;
    }
    if (app === 'catnap') {   // its own file and pictures, fetched on the first opening
      if (!napLoad) napLoad = new Promise(function (ok, no) {
        if (window.MinkaCatNap) { ok(); return; }
        var sc = document.createElement('script'); sc.src = NAP_SRC; sc.onload = ok; sc.onerror = function () { napLoad = null; no(); }; document.head.appendChild(sc);
      });
      napLoad.then(function () { if (box.isConnected && !game && centerNow() === 'catnap') game = window.MinkaCatNap.open({ mount: box }); }, function () {});
      return;
    }
    if (app === 'runner') {
      if (!bubLoad) bubLoad = new Promise(function (ok, no) {
        if (window.MinkaBubble && window.MinkaBossEngine) { ok(); return; }
        function loadBub() {
          if (window.MinkaBubble) { ok(); return; }
          var sc = document.createElement('script'); sc.src = BUB_SRC; sc.onload = ok; sc.onerror = function () { bubLoad = null; no(); }; document.head.appendChild(sc);
        }
        if (window.MinkaBossEngine) { loadBub(); return; }
        var be = document.createElement('script'); be.src = BOSS_ENG_SRC; be.onload = loadBub; be.onerror = loadBub; document.head.appendChild(be);
      });
      bubLoad.then(function () { if (box.isConnected && !game && centerNow() === 'runner') game = window.MinkaBubble.open({ mount: box }); }, function () {});
      return;
    }
    loadPC().then(function () {
      if (!box.isConnected || game || window.MinkaGalleryPC.isOpen()) return;
      centerEl.classList.add('is-settling'); settleUntil = Date.now() + 700;
      clearTimeout(settleTimer); settleTimer = setTimeout(settled, 120);
      game = window.MinkaGalleryPC.open({ app: app, mount: box, endless: true, me: { name: window.MinkaMyAnimal ? window.MinkaMyAnimal() : '' } });
    }, function () {});
  }
  function unmountGame() { clearTimeout(settleTimer); if (settleUntil) settled(); if (game) { var g = game; game = null; try { g.close(); } catch (_e) {} } }
  // the game's own styles (css/page/candy-game.css, 100 kB: not in the page's start) load with its script; the game is
  // opened when both are there, so it is never seen unstyled (a failed stylesheet does not hold the game back)
  var PC_CSS = 'css/page/candy-game.css?v=20261222kitL', pcCss = null;
  function loadPC() {
    if (!pcCss) pcCss = new Promise(function (ok) {
      var ln = document.createElement('link'); ln.rel = 'stylesheet'; ln.href = PC_CSS; ln.onload = ok; ln.onerror = ok;
      // right after card-layout.css, where these rules stood: sheets linked later (the mood's) must not come before them
      var base = document.querySelector('link[href*="css/page/card-layout.css"]');
      if (base && base.parentNode) base.parentNode.insertBefore(ln, base.nextSibling); else document.head.appendChild(ln);
    });
    if (!pcLoad) pcLoad = new Promise(function (ok, no) {
      if (window.MinkaGalleryPC) { ok(); return; }
      var sc = document.createElement('script'); sc.src = PC_SRC; sc.onload = ok; sc.onerror = function () { pcLoad = null; no(); }; document.head.appendChild(sc);
    });
    return Promise.all([pcLoad, pcCss]);
  }

  /* Widgets in the mood's place: a big emoji of one's choice (still, or with a quiet movement),
     the month (a click opens that day) and the radio's controls (the radio window stays shut).
     Plain DOM, drawn when something changes: nothing runs while a widget only stands there (the
     emoji's movement is one composited CSS animation). */
  var widget = null;
  function unmountWidget() { if (widget) { var w = widget; widget = null; if (w.off) try { w.off(); } catch (_e) {} } }
  function mountWidget(kind) {
    var box = centerEl.querySelector('.mk-cl-wbox');
    if (!box) return;
    var fn = kind === 'shift' ? shiftWidget : kind === 'timer' ? timerWidget : kind === 'emoji' ? emojiWidget : kind === 'month' ? monthWidget : radioWidget;
    widget = fn(box) || {};
  }
  function esc(t) { return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // Shift Handover Countdown (Maiņa): luminous Google 2026 progress ring to 08:00 Riga handover.
  // Ticks only every 15s while mounted — zero idle CPU.
  function shiftWidget(box) {
    var R = 74, C = 2 * Math.PI * R;
    box.innerHTML =
      '<div class="mk-w-ring">' +
        '<svg viewBox="0 0 180 180" aria-hidden="true">' +
          '<circle class="mk-w-track" cx="90" cy="90" r="' + R + '"/>' +
          '<circle class="mk-w-arc" cx="90" cy="90" r="' + R + '" stroke="url(#ge-g-emerald)" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + C.toFixed(1) + '"/>' +
          '<circle class="mk-w-glow" cx="90" cy="90" r="56" fill="url(#ge-r-cyan)" opacity=".18"/>' +
        '</svg>' +
        '<div class="mk-w-mid"><b class="mk-w-big"></b><span class="mk-w-sub">līdz 08:00</span><em class="mk-w-pct"></em></div>' +
      '</div>';
    var arc = box.querySelector('.mk-w-arc'), big = box.querySelector('.mk-w-big'), pct = box.querySelector('.mk-w-pct');
    function paint() {
      var now = Date.now(), end = nextHandover(now), leftMs = Math.max(0, end - now);
      var totalMs = 24 * 3600000, doneFrac = Math.max(0, Math.min(1, 1 - leftMs / totalMs));
      var mins = Math.ceil(leftMs / 60000), h = Math.floor(mins / 60), m = mins % 60;
      big.textContent = (h > 0 ? h + 'h ' : '') + (m < 10 && h > 0 ? '0' : '') + m + 'm';
      pct.textContent = Math.round(doneFrac * 100) + '%';
      arc.style.strokeDashoffset = (C * (1 - doneFrac)).toFixed(1);
    }
    paint();
    var iv = setInterval(paint, 15000);
    return { sync: paint, off: function () { clearInterval(iv); } };
  }

  // Quick Break / Power-Nap Timer (Pauze): dummy-proof 1-tap 5 / 15 / 20 min Keep-gold countdown ring.
  var TIMER_KEY = 'mkBreakTimerV1';
  function softChime() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      var ac = new AC(), t = ac.currentTime;
      [523.25, 659.25, 783.99].forEach(function (f, i) {
        var o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t + i * 0.14);
        g.gain.exponentialRampToValueAtTime(0.07, t + i * 0.14 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.14 + 0.42);
        o.connect(g); g.connect(ac.destination); o.start(t + i * 0.14); o.stop(t + i * 0.14 + 0.45);
      });
      setTimeout(function () { try { ac.close(); } catch (_e) {} }, 1200);
    } catch (_e) {}
  }
  function timerWidget(box) {
    var R = 68, C = 2 * Math.PI * R;
    var st = { total: 900, rem: 900, end: 0, run: false };
    try {
      var saved = JSON.parse(sessionStorage.getItem(TIMER_KEY) || 'null');
      if (saved && saved.total) {
        st = saved;
        if (st.run && st.end) {
          st.rem = Math.max(0, Math.ceil((st.end - Date.now()) / 1000));
          if (st.rem <= 0) { st.run = false; st.end = 0; }
        }
      }
    } catch (_e) {}
    box.innerHTML =
      '<div class="mk-w-ring is-timer">' +
        '<svg viewBox="0 0 180 180" aria-hidden="true">' +
          '<circle class="mk-w-track" cx="90" cy="90" r="' + R + '"/>' +
          '<circle class="mk-w-arc" cx="90" cy="90" r="' + R + '" stroke="url(#ge-g-keep)" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="0"/>' +
          '<circle class="mk-w-glow" cx="90" cy="90" r="52" fill="url(#ge-r-pink)" opacity=".2"/>' +
        '</svg>' +
        '<div class="mk-w-mid"><b class="mk-w-big">15:00</b><span class="mk-w-sub">Pauze</span></div>' +
      '</div>' +
      '<div class="mk-w-presets">' +
        '<button type="button" data-tm="300">5 min</button>' +
        '<button type="button" data-tm="900">15 min</button>' +
        '<button type="button" data-tm="1200">20 min</button>' +
      '</div>' +
      '<div class="mk-w-acts">' +
        '<button type="button" class="mk-w-go" data-tact="toggle">Sākt</button>' +
        '<button type="button" class="mk-w-rst" data-tact="reset" aria-label="Atiestatīt">↺</button>' +
      '</div>';
    var arc = box.querySelector('.mk-w-arc'), big = box.querySelector('.mk-w-big'), sub = box.querySelector('.mk-w-sub'), go = box.querySelector('.mk-w-go');
    var iv = 0;
    function save() { try { sessionStorage.setItem(TIMER_KEY, JSON.stringify(st)); } catch (_e) {} }
    function paint() {
      if (st.run && st.end) {
        st.rem = Math.max(0, Math.ceil((st.end - Date.now()) / 1000));
        if (st.rem <= 0) { st.run = false; st.end = 0; save(); stopTick(); softChime(); }
      }
      var mm = Math.floor(st.rem / 60), ss = st.rem % 60;
      big.textContent = (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
      sub.textContent = st.rem === 0 ? 'Pauze beigusies' : st.run ? 'Notiek' : 'Gatavs';
      var frac = st.total ? st.rem / st.total : 0;
      arc.style.strokeDashoffset = (C * (1 - frac)).toFixed(1);
      go.textContent = st.run ? 'Pauze' : st.rem === 0 ? 'Vēlreiz' : 'Sākt';
      [].forEach.call(box.querySelectorAll('[data-tm]'), function (b) { b.setAttribute('aria-pressed', String(+b.dataset.tm === st.total)); });
    }
    function stopTick() { if (iv) { clearInterval(iv); iv = 0; } }
    function startTick() { stopTick(); iv = setInterval(paint, 1000); }
    box.addEventListener('click', function (e) {
      var pm = e.target.closest('[data-tm]');
      if (pm) { st.total = +pm.dataset.tm; st.rem = st.total; st.run = false; st.end = 0; stopTick(); save(); paint(); return; }
      var ac = e.target.closest('[data-tact]');
      if (!ac) return;
      if (ac.dataset.tact === 'reset') { st.rem = st.total; st.run = false; st.end = 0; stopTick(); save(); paint(); return; }
      if (st.run) { st.run = false; st.end = 0; stopTick(); }
      else { if (st.rem <= 0) st.rem = st.total; st.run = true; st.end = Date.now() + st.rem * 1000; startTick(); }
      save(); paint();
    });
    if (st.run) startTick();
    paint();
    return { off: stopTick };
  }

  // The big emoji: one of the app's own 3D pictures (js/emoji3d.js: Noto 3D, Emoji 18, Roji,
  // Baloni), chosen from a menu by set, with small pieces of itself drifting up around it (they
  // can be switched off). It plays its own animation while the pointer is on it, where it has one.
  // Kept on this computer.
  var EMOJI = KEY + 'emoji';
  // tabs: Noto 3D (with the few Emoji 18 ones), the classic Noto that can move, Roji, Baloni
  var EMOJI_SETS = [['noto', 'Noto 3D'], ['notoanim', 'Kustīgie'], ['roji', 'Roji'], ['balloon', 'Baloni']];
  function emojiTab(set) { return set === 'noto18' ? 'noto' : set; }
  // where the eight pieces rise: left %, size px, how far along its way each one starts
  var EMOJI_BITS = [[8, 26, 0], [22, 18, 3], [36, 22, 6], [62, 20, 1], [76, 28, 4], [90, 18, 7], [48, 16, 5], [14, 20, 2]];
  function emojiWidget(box) {
    var E3 = window.MinkaEmoji3D;
    if (!E3) { box.innerHTML = '<p class="mk-cl-rnote">Emoji šeit nav pieejami.</p>'; return {}; }
    var first = E3.decode(E3.styled('noto', '😎') || '') || (E3.list('noto')[0] || E3.list()[0]).id;
    var st = { id: first, bits: true, set: 'noto' };
    try { var v = JSON.parse(localStorage.getItem(EMOJI) || 'null'); if (v && E3.get(v.id)) st = { id: v.id, bits: v.bits !== false, set: emojiTab(E3.get(v.id).set) }; } catch (_e) {}
    var src = function (id, big) { return new URL(E3.url(id, big ? 320 : 128), location.href).href; };
    box.innerHTML = '<div class="mk-cl-ebits" aria-hidden="true"></div>' +
      '<button type="button" class="mk-cl-emo" aria-haspopup="dialog" aria-expanded="false" title="Mainīt emoji"><img alt="" draggable="false"></button>' +
      '<div class="mk-cl-emopick" role="dialog" aria-label="Emoji" hidden>' +
      '<div class="mk-cl-emotabs" role="group" aria-label="Komplekts">' + EMOJI_SETS.map(function (t) { return '<button type="button" data-emoset="' + t[0] + '" aria-pressed="false">' + t[1] + '</button>'; }).join('') + '</div>' +
      '<div class="mk-cl-emogrid"></div>' +
      '<label class="mk-cl-switch mk-cl-emobits"><input type="checkbox" role="switch" data-emobits><span>Gabaliņi apkārt</span></label></div>';
    var pick = box.querySelector('.mk-cl-emopick'), big = box.querySelector('.mk-cl-emo'), img = big.firstElementChild, grid = box.querySelector('.mk-cl-emogrid'), bits = box.querySelector('.mk-cl-ebits');
    var gridSet = '';
    function paintGrid() {
      if (gridSet !== st.set) {   // a set's pictures: small ones, each loaded when it scrolls into sight
        gridSet = st.set;
        grid.innerHTML = (st.set === 'noto' ? E3.list('noto').concat(E3.list('noto18')) : E3.list(st.set)).map(function (it) { return '<button type="button" data-emo="' + it.id + '" title="' + esc(it.label) + '" aria-pressed="false"><img alt="' + esc(it.label) + '" loading="lazy" decoding="async" src="' + src(it.id) + '"></button>'; }).join('');
        grid.scrollTop = 0;
      }
      [].forEach.call(grid.children, function (b) { b.setAttribute('aria-pressed', String(b.dataset.emo === st.id)); });
      [].forEach.call(box.querySelectorAll('[data-emoset]'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.emoset === st.set)); });
    }
    function paint() {
      img.src = src(st.id, true);
      img.alt = E3.get(st.id).label;
      bits.innerHTML = st.bits ? EMOJI_BITS.map(function (b) { return '<img alt="" src="' + src(st.id) + '" style="left:' + b[0] + '%;width:' + b[1] + 'px;animation-delay:-' + b[2] + 's">'; }).join('') : '';
      box.querySelector('[data-emobits]').checked = st.bits;
      if (!pick.hidden) paintGrid();
    }
    function save() { try { localStorage.setItem(EMOJI, JSON.stringify({ id: st.id, bits: st.bits })); } catch (_e) {} }
    function toggle(open) { pick.hidden = !open; big.setAttribute('aria-expanded', String(open)); if (open) { st.set = emojiTab(E3.get(st.id).set); paintGrid(); } }
    function onClick(e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (b === big) toggle(pick.hidden);
      else if (b.dataset.emoset) { st.set = b.dataset.emoset; paintGrid(); }
      else if (b.dataset.emo) { st.id = b.dataset.emo; save(); paint(); toggle(false); }
    }
    function onInput(e) { if (e.target.matches('[data-emobits]')) { st.bits = e.target.checked; save(); paint(); } }
    // its own animation while the pointer is on it
    function play() { var a = E3.animUrl(st.id); if (a && pick.hidden) img.src = new URL(a, location.href).href; }
    function still() { img.src = src(st.id, true); }
    function away(e) { if (!pick.hidden && !box.contains(e.target)) toggle(false); }
    box.addEventListener('click', onClick);
    box.addEventListener('input', onInput);
    big.addEventListener('pointerenter', play);
    big.addEventListener('pointerleave', still);
    document.addEventListener('pointerdown', away, true);
    paint();
    return { off: function () { document.removeEventListener('pointerdown', away, true); } };
  }

  // The month of the shown day; a click opens that day.
  var MONTHS = ['Janvāris', 'Februāris', 'Marts', 'Aprīlis', 'Maijs', 'Jūnijs', 'Jūlijs', 'Augusts', 'Septembris', 'Oktobris', 'Novembris', 'Decembris'];
  function monthWidget(box) {
    var shown = '';
    var two = function (n) { return (n < 10 ? '0' : '') + n; };
    function paint() {
      var act = String(window.__activeDateStr || ''), p = act.split('.').map(Number);
      if (act === shown || p.length !== 3 || !p[2]) return;
      shown = act;
      var y = p[2], m = p[1] - 1, lead = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
      // the duty day (until 08:00 it is still yesterday's), as everywhere in the calendar
      var now = new Date(); if (now.getHours() < 8) now.setDate(now.getDate() - 1);
      var today = now.getFullYear() === y && now.getMonth() === m ? now.getDate() : 0;
      var html = '<div class="mk-cl-mhead">' + MONTHS[m] + ' ' + y + '</div><div class="mk-cl-mgrid">' +
        ['P', 'O', 'T', 'C', 'Pk', 'S', 'Sv'].map(function (w, i) { return '<span class="mk-cl-mwd' + (i > 4 ? ' is-we' : '') + '" aria-hidden="true">' + w + '</span>'; }).join('');
      for (var i = 0; i < lead; i++) html += '<span></span>';
      for (var d = 1; d <= days; d++) {
        var we = (lead + d - 1) % 7 > 4;
        html += '<button type="button" data-day="' + two(d) + '.' + two(m + 1) + '.' + y + '" class="' + (d === today ? 'is-today' : '') + (we ? ' is-we' : '') + '" aria-pressed="' + (d === p[0]) + '">' + d + '</button>';
      }
      box.innerHTML = html + '</div>';
    }
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-day]');
      if (b && window.g_goToDate) window.g_goToDate(b.dataset.day);
    });
    paint();
    return { sync: paint };
  }

  // The radio's controls: station, what plays, play / pause, previous and next station. The radio
  // itself lives in the shell page; its window stays shut. Its own elements say what it does
  // (observed, not polled).
  function radioWidget(box) {
    var P = null;
    try { if (window.parent !== window && window.parent.document.getElementById('playBtn')) P = window.parent; } catch (_e) {}
    if (!P) { box.innerHTML = '<p class="mk-cl-rnote">Radio šeit nav pieejams.</p>'; return {}; }
    var ICON = { prev: '<path d="M7 6v12M19 6 9.5 12 19 18Z"/>', next: '<path d="M17 6v12M5 6l9.5 6L5 18Z"/>', play: '<path d="M8 5v14l11-7Z"/>', pause: '<path d="M8 5v14M16 5v14"/>' };
    var svg = function (k) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + ICON[k] + '</svg>'; };
    box.innerHTML = '<div class="mk-cl-rnow"><b></b><span></span></div>' +
      '<div class="mk-cl-rbtns"><button type="button" data-r="prev" aria-label="Iepriekšējā stacija" title="Iepriekšējā stacija">' + svg('prev') + '</button>' +
      '<button type="button" data-r="play" class="mk-cl-rplay" aria-label="Atskaņot"></button>' +
      '<button type="button" data-r="next" aria-label="Nākamā stacija" title="Nākamā stacija">' + svg('next') + '</button></div>' +
      '<div class="mk-cl-rmore"><button type="button" class="mk-cl-ropen" data-r="stations" title="Izvēlēties staciju">Stacijas</button>' +
      '<button type="button" class="mk-cl-ropen" data-r="open">Atvērt radio</button></div>';
    var doc = P.document, text = function (id) { var n = doc.getElementById(id); return n ? n.textContent.trim() : ''; };
    function paint() {
      var st = P.__mkRadioPlaybackState ? P.__mkRadioPlaybackState() : null, playing = !!st && !st.paused;
      var station = text('curStation'), track = [text('npArtist'), text('npTitle')].filter(Boolean).join(' – ');
      box.querySelector('.mk-cl-rnow b').textContent = station || 'Radio';
      box.querySelector('.mk-cl-rnow span').textContent = track || (playing ? 'Skan' : 'Nospied, lai klausītos');
      var play = box.querySelector('.mk-cl-rplay');
      play.innerHTML = svg(playing ? 'pause' : 'play');
      play.setAttribute('aria-label', playing ? 'Pauze' : 'Atskaņot');
      play.title = playing ? 'Pauze' : 'Atskaņot';
    }
    // the radio's scripts load on first use (as when its window is opened)
    function ready() { return Promise.resolve(typeof P.loadRadioScripts === 'function' ? P.loadRadioScripts() : true); }
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-r]'), what = b && b.dataset.r;
      if (!what) return;
      if (what === 'open') { var t = doc.getElementById('radioToggle'); if (t) t.click(); return; }
      ready().then(function () {
        if (what === 'play') doc.getElementById('playBtn').click();
        else if (what === 'stations') { if (typeof P.toggleMenu === 'function') P.toggleMenu(true); }   // the radio's own station list
        else if (typeof P.stepStation === 'function') P.stepStation(what === 'next' ? 1 : -1);
        setTimeout(paint, 60);
      }, function () {});
    });
    var mo = new MutationObserver(paint);
    ['curStation', 'npTitle', 'npArtist', 'playBtn'].forEach(function (id) { var n = doc.getElementById(id); if (n) mo.observe(n, { childList: true, characterData: true, subtree: true }); });
    paint();
    return { off: function () { mo.disconnect(); } };
  }

  // Google 2026 Luminous Energy scenes run purely on CSS/SVG gradients (no mk-dither.js WebGL worker overhead)
  var live = null;
  function stopLive() { live = null; }
  function startFx() {}
  function paintTiles() {}
  function hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn, h = 0, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    if (d) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, s, l];
  }
  function rgbFromHsl(h, s, l) {
    var c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2, k = Math.floor(h / 60) % 6;
    var t = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][k];
    return [Math.round((t[0] + m) * 255), Math.round((t[1] + m) * 255), Math.round((t[2] + m) * 255), 255];
  }
  function css(c) { return 'rgb(' + c[0] + ' ' + c[1] + ' ' + c[2] + ')'; }
  var themeCache = null;
  function theme() {
    var w = document.getElementById('minkaBarWrap'), a = w ? w.style.getPropertyValue('--hs-accent').trim() : '', sf = w ? w.style.getPropertyValue('--hs-surface').trim() : '';
    if (!a || !sf) { var cs = getComputedStyle(centerEl); a = a || cs.getPropertyValue('--mk-cl-accent').trim() || '#76bbff'; sf = sf || cs.getPropertyValue('--mk-cl-surface').trim() || '#1a2026'; }
    if (themeCache && themeCache.key === a + '|' + sf) return themeCache;
    var A = hsl.apply(null, rgbOf(a)), S = hsl.apply(null, rgbOf(sf));
    var hue = A[1] > .12 ? A[0] : S[1] > .12 ? S[0] : 215, sat = A[1] > .12 || S[1] > .12 ? Math.max(.68, Math.min(.92, Math.max(A[1], S[1]))) : .72;
    // Hue-shifted luminous 3rd color (+42 deg rotation, never chalky linear tint)
    var thirdHue = (hue + 42) % 360;
    return (themeCache = { key: a + '|' + sf, third: rgbFromHsl(thirdHue, .92, .78), ramp: function (t) { return rgbFromHsl(hue, sat, .34 + .44 * t); } });
  }
  function rgbOf(col) { var c = document.createElement('canvas').getContext('2d'); c.fillStyle = col; var h = c.fillStyle; if (h.charAt(0) === '#') return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; var m = h.match(/\d+/g) || [200, 210, 225]; return [+m[0], +m[1], +m[2]]; }
  // over a rating face, the big face shows it at once (as the mood card's glass does); back on leave
  centerEl.addEventListener('pointerover', function (e) {
    // only the rating faces (they carry their emoji); not the comments' or the drawing's button
    var b = e.target.closest && e.target.closest('.mk-cl-moodrow [data-tap][data-rg-pulse][data-emoji]'), big = centerEl.querySelector('.mk-cl-bigface');
    if (!b || !big) return;
    var em = b.dataset.emoji;
    if (!em || big.textContent === em) return;
    if (big.dataset.own == null) big.dataset.own = big.textContent;
    big.textContent = em;
    if (window.MinkaMotion) window.MinkaMotion.animate(big, [{ scale: '.8' }, { scale: '1' }], 'spring-fast');
  });
  centerEl.addEventListener('pointerout', function (e) {
    var b = e.target.closest && e.target.closest('.mk-cl-moodrow [data-tap][data-rg-pulse]'), big = centerEl.querySelector('.mk-cl-bigface');
    if (!b || !big || big.dataset.own == null || (e.relatedTarget && b.contains(e.relatedTarget))) return;
    var into = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.mk-cl-moodrow [data-tap][data-rg-pulse][data-emoji]');
    if (into) return;   // straight onto the next face: its own pointerover takes over
    big.textContent = big.dataset.own; delete big.dataset.own;
  });
  centerEl.addEventListener('click', function (e) {
    var wb = e.target.closest('.mk-cl-wb');
    if (wb) { if (wb.dataset.w === 'close') setCenter('mood'); else setGameMax(wb.dataset.w === 'max'); return; }
    var gt = e.target.closest('[data-gt]');
    if (gt) {
      var act = gt.dataset.gt, moodCard = list.querySelector('.rg-feedback-card');
      if (act === 'options') { open(); return; }
      if (act === 'sound') { if (window.__mkCandyCmd) window.__mkCandyCmd.sound(); else if (window.__mkBubbleCmd) window.__mkBubbleCmd.sound(); else if (window.__mkPoolCmd) window.__mkPoolCmd.sound(); return; }
      if (act.indexOf('boost:') === 0) { if (window.__mkCandyCmd) window.__mkCandyCmd.boost(act.slice(6)); return; }
      if (act.indexOf('game:') === 0) { var gid = act.slice(5); setCenter(centerNow() === gid ? 'mood' : gid); return; }
      if (act === 'draw' && moodCard) { var dt = moodCard.querySelector('[data-mx-draw]'); if (dt) dt.click(); return; }
      if (act === 'add' && moodCard) { var ad = moodCard.querySelector('.rg-pulse-own'); if (ad) ad.click(); return; }
      if (act === 'chat' && moodCard) { var ch = moodCard.querySelector('.rg-pulse-write--comment'); if (ch) ch.click(); return; }
      return;
    }
    if (e.target.closest('.mk-cl-chip[data-chip="coffee"]')) { var cup = list.querySelector('.rg-feedback-card [data-rg-coffee-open]'); if (cup) cup.click(); return; }
    var b = e.target.closest('[data-tap]'), taps = list.querySelector('.rg-feedback-card .rg-pulse-taps');
    if (!b || !taps) return;
    var real = taps.children[+b.dataset.tap];
    if (real) real.click();
  });

  // Login, logout and the handover (the session ends at 8:00): the layout follows the person.
  function onProfile() {
    // logged in from "Ielogoties un saglabāt": saved once the profile is there (it loads after the login)
    if (pendingSave && person() && profile()) { var l = pendingSave; pendingSave = null; saveAccount(l); preview = null; close(true); }
    if (isOpen) paint();
    quickKey = ''; shownKey = '';
    apply();
    centerMood = null; schedulePlace();   // the same picture stays; its face, row and chips are painted again
    if (acc && !acc.hidden) { if (person()) paintAccount(); else closeAccount(); }
  }
  try { (window.parent !== window ? window.parent.document : document).addEventListener('media-profile-change', onProfile); }
  catch (_e) { document.addEventListener('media-profile-change', onProfile); }

  /* ── Tavs konts: what the account keeps, at a glance (the header's name opens it) ─────────────
     The person's own card as it looks, with its editors; the layout, the centre and the chips as
     kept in the account; the radio in one line (its stations and look stay in the shell's
     profile window). Logged out, the header opens the login instead (mk-header-x.js). */
  var acc = null;
  function rosterName(p) {
    var key = String(p.name || '').trim().toLocaleUpperCase('lv-LV'), hit = null;
    Array.prototype.some.call(document.querySelectorAll('#grafiks-list .card.mk-mid-card[data-worker]'), function (c) {
      if (c.closest('.mk-skin-preview-list') || c.getAttribute('data-worker').trim().toLocaleUpperCase('lv-LV') !== key) return false;
      hit = c; return true;
    });
    return { key: key, card: hit };
  }
  // a still copy of the person's card, at its own shape, scaled into the stage
  function cardCopy(p, stage) {
    var r = rosterName(p), src = r.card || (typeof window.__minkaBuildPreviewCard === 'function' ? window.__minkaBuildPreviewCard(r.key) : null);
    if (!src) { stage.innerHTML = '<p class="mk-acc-nocard">Tava kartīte parādīsies, kad būsi grafikā.</p>'; return; }
    var w = src.offsetWidth || 180, h = src.offsetHeight || 180;
    var c = src.cloneNode(true);
    ['--cs', '--cor-x', '--cyo', '--cz', '--cry', '--crx', '--crz', '--cin', '--chz', '--chry', 'z-index'].forEach(function (k) { c.style.removeProperty(k); });
    c.classList.remove('mk-cor-hot', 'mk-cor-fresh');
    c.removeAttribute('data-worker'); c.removeAttribute('id');
    c.querySelectorAll('[id],[data-worker]').forEach(function (el) { el.removeAttribute('id'); el.removeAttribute('data-worker'); });
    c.querySelectorAll('button,input,select,textarea,a').forEach(function (el) { el.setAttribute('tabindex', '-1'); el.setAttribute('aria-hidden', 'true'); });
    ['position:absolute', 'left:0', 'top:0', 'margin:0', 'transform-origin:0 0', 'pointer-events:none', 'min-height:0', 'max-height:none', 'aspect-ratio:auto', 'width:' + w + 'px', 'height:' + h + 'px'].forEach(function (d) {
      var i = d.indexOf(':'); c.style.setProperty(d.slice(0, i), d.slice(i + 1), 'important');
    });
    var wrap = document.createElement('div'); wrap.id = 'grafiks-list'; wrap.className = 'grid-view mk-skin-preview-list mk-acc-wrap';
    // the card inherits its text from the list it stands in: the copy gets the real list's, not
    // this window's (the cards' own rules reach it as ".mk-acc #grafiks-list", see card-faces.css)
    var ls = getComputedStyle(list);
    ['font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing', 'color', 'text-align', 'font-variant-numeric', '-webkit-font-smoothing'].forEach(function (k) { wrap.style.setProperty(k, ls.getPropertyValue(k)); });
    wrap.appendChild(c); stage.replaceChildren(wrap);
    var side = Math.min(stage.clientWidth || 200, 220), k = side / Math.max(w, h);
    stage.style.height = Math.round(h * k) + 'px';
    c.style.setProperty('transform', 'scale(' + k.toFixed(4) + ')', 'important');
  }
  function accRow(icon, title, value, note, act, actLabel) {
    return '<div class="mk-acc-row"><i class="mk-acc-ic" aria-hidden="true">' + icon + '</i><div class="mk-acc-txt"><b>' + title + '</b><span>' + value + '</span>' + (note ? '<small>' + note + '</small>' : '') + '</div>' +
      (act ? '<button type="button" class="mk-acc-go" data-acc="' + act + '">' + actLabel + '</button>' : '') + '</div>';
  }
  function paintAccount() {
    var p = person(), st = profile() || {}, m = media();
    if (!acc || !p) return;
    var a = accountSaved(), saved = !!st.cardLayout, lay = a || current(), cid = st.cardCenter || centerNow(), cen = byCenter(cid) || byCenter('mood');
    var ch = st.cardChips || chipsOn(), r = m && m.getRadio && m.getRadio(), fav = r && r.favorites ? r.favorites.length : 0;
    var LAYI = geIcon('tab-layout'), CENI = geIcon('tab-center'), RADI = geIcon('radio');
    var where = saved ? CHECK + 'Kontā' : 'Vēl nav kontā';
    acc.querySelector('.mk-acc-name').textContent = p.name || '';
    acc.querySelector('.mk-acc-rows').innerHTML =
      accRow(LAYI, 'Izkārtojums', esc(lay.name), where, 'layout', 'Mainīt') +
      accRow(CENI, 'Centrā', esc(cen.name), cen.id === 'mood' ? 'Noskaņas kartīte' : esc(cen.note), 'layout', 'Mainīt') +
      '<div class="mk-acc-row mk-acc-chips"><i class="mk-acc-ic" aria-hidden="true">' + BOLT + '</i><div class="mk-acc-txt"><b>Centrā rāda arī</b><span>' +
        '<label class="mk-cl-switch"><input type="checkbox" role="switch" data-acc-chip="fatigue"' + (ch.fatigue !== false ? ' checked' : '') + '><span>' + BOLT + 'Nogurums</span></label>' +
        '<label class="mk-cl-switch"><input type="checkbox" role="switch" data-acc-chip="coffee"' + (ch.coffee !== false ? ' checked' : '') + '><span>' + CUP + 'Kafija</span></label></span></div></div>' +
      accRow(RADI, 'Radio', fav ? fav + (fav === 1 ? ' favorīts' : ' favorīti') : 'Vēl nav favorītu', 'Stacijas, radio izskats un pamācība', 'radio', 'Atvērt');
    cardCopy(p, acc.querySelector('.mk-acc-stage'));
  }
  function closeAccount() {
    if (!acc || acc.hidden) return;
    document.removeEventListener('keydown', accKey, true);
    var el = acc, done = function () { el.hidden = true; };
    if (MM && MM.animate) { var an = MM.animate(el.firstElementChild, [{ opacity: 1, scale: '1' }, { opacity: 0, scale: '.97' }], 'effects-fast', { fill: 'forwards' }); if (an && an.finished) an.finished.then(function () { done(); an.cancel(); }, done); else done(); }
    else done();
  }
  function accKey(e) { if (e.key === 'Escape') { e.preventDefault(); closeAccount(); } }
  function openAccount() {
    var p = person(), m = media();
    if (!p) { if (m && m.open) m.open({ center: true }); return; }
    if (!acc) {
      acc = document.createElement('div');
      acc.className = 'mk-acc';
      acc.innerHTML = '<section class="mk-acc-box" role="dialog" aria-modal="true" aria-labelledby="mkAccName">' +
        '<div class="mk-acc-cardcol"><div class="mk-acc-stage"></div>' +
          '<button type="button" class="mk-acc-btn" data-acc="look">Mainīt izskatu</button><button type="button" class="mk-acc-btn mk-acc-btn2" data-acc="emoji">Mainīt emoji</button></div>' +
        '<div class="mk-acc-main"><header><div><small>Tavs konts</small><h2 class="mk-acc-name" id="mkAccName"></h2></div>' +
          '<button type="button" class="mk-acc-x" data-acc="close" aria-label="Aizvērt"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></header>' +
          '<div class="mk-acc-rows"></div>' +
          '<footer><button type="button" class="mk-acc-link" data-acc="switch">Mainīt profilu</button><button type="button" class="mk-acc-link" data-acc="logout">Iziet</button></footer></div></section>';
      document.body.appendChild(acc);
      acc.addEventListener('click', function (e) {
        if (e.target === acc) { closeAccount(); return; }
        var b = e.target.closest('[data-acc]'), mm = media(), pp = person();
        if (!b) return;
        var what = b.dataset.acc, rn = pp && rosterName(pp).key;
        if (what === 'close') closeAccount();
        else if (what === 'layout') { closeAccount(); open(); }
        else if (what === 'look' || what === 'emoji') { closeAccount(); if (typeof window.showWorkerSchedule === 'function' && rn) window.showWorkerSchedule(rn, null, { view: what === 'look' ? 'skin' : 'emoji' }); }
        else if (what === 'radio') { closeAccount(); if (mm && mm.open) mm.open({ center: true }); }
        else if (what === 'switch') { closeAccount(); if (mm && mm.logout) Promise.resolve(mm.logout()).then(function () { if (mm.open) mm.open({ center: true }); }); }
        else if (what === 'logout') { closeAccount(); if (mm && mm.logout) mm.logout(); }
      });
      // the chips: kept on this computer at once and in the account
      acc.addEventListener('input', function (e) {
        var k = e.target.dataset && e.target.dataset.accChip, mm = media();
        if (!k) return;
        var ch = chipsOn(); ch[k] = e.target.checked;
        try { localStorage.setItem(CHIPS, JSON.stringify(ch)); } catch (_e) {}
        if (mm && mm.change && profile()) mm.change({ type: 'settings', settings: { cardChips: ch } });
        paintChips(list.querySelector('.rg-feedback-card'));
      });
    }
    acc.hidden = false;
    paintAccount();
    document.addEventListener('keydown', accKey, true);
    if (MM && MM.animate) MM.animate(acc.firstElementChild, [{ opacity: 0, scale: '.96' }, { opacity: 1, scale: '1' }], 'spring-default');
    var x = acc.querySelector('.mk-acc-x'); if (x) x.focus({ preventScroll: true });
  }
  // Shift check-in reward (+50 coins + 1 hammer once/day) + fogged header Bing background + 5-mood popover
  var RATE_KEY = 'minkaRateRewardDayV1';
  function shiftDayId() {
    var d = new Date(); if (d.getHours() < 8) d.setDate(d.getDate() - 1);
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Riga', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d); }
    catch (_e) { return d.toISOString().slice(0, 10); }
  }
  function rewardedToday() { try { return localStorage.getItem(RATE_KEY) === shiftDayId(); } catch (_e) { return false; } }
  function showHubToast(msg) {
    var old = document.querySelector('.mk-gc-toast'); if (old) old.remove();
    var t = document.createElement('div'); t.className = 'mk-gc-toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { if (t.isConnected) t.remove(); }, 3200);
  }
  function awardRatingBonus() {
    if (rewardedToday()) return;
    var day = shiftDayId(), pl = '?';
    try {
      var p = JSON.parse(localStorage.getItem('minkaCandyPlayerV1') || '{}'); if (p && p.name) pl = String(p.name).trim();
      localStorage.setItem(RATE_KEY, day);
      var mk = 'minkaCandyMetaV1|' + pl, m = JSON.parse(localStorage.getItem(mk) || 'null');
      if (!m || typeof m !== 'object' || m.coins == null) m = { coins: 350, spinDay: '', chests: {}, donuts: 12, fed: {}, villageDay: '', qDay: day, qProg: { levels: 0, donuts: 0, specials: 0, devils: 0 }, qClaim: {} };
      m.coins = (+m.coins || 0) + 50; localStorage.setItem(mk, JSON.stringify(m));
      var bk = 'minkaCandyBoostV1', allB = JSON.parse(localStorage.getItem(bk) || '{}') || {};
      var b = allB[pl] && typeof allB[pl] === 'object' ? allB[pl] : { hammer: 1, row: 1, hand: 1 };
      b.hammer = Math.min(5, (+b.hammer || 0) + 1); allB[pl] = b; localStorage.setItem(bk, JSON.stringify(allB));
    } catch (_e) {}
    window.dispatchEvent(new Event('minkaCandyPlayed')); syncGameToolbar();
    showHubToast('Paldies par novērtējumu! +50 🪙 un +1 🔨 Konfektēs');
  }
  function checkRatingAward(el) {
    if (!el || rewardedToday()) return;
    setTimeout(function () {
      var c = list.querySelector('.rg-feedback-card'); if (!c || rewardedToday()) return;
      var d = c.querySelector('.rg-pulse-dial');
      if ((d && d.dataset.mood) || c.querySelector('.rg-pulse-tap[data-rg-pulse].is-selected')) awardRatingBonus();
    }, 180);
  }
  function headerPhotoUrl() {
    var dp = window.__mkDayPhoto; if (dp && dp.url) return dp.url;
    var box = document.querySelector('#minkaBarWrap .hx-dateblock');
    if (box) {
      if (box.__photo) return box.__photo;
      var m = /url\(["']?([^"')]+)["']?\)/.exec(box.style.getPropertyValue('--hx-photo'));
      if (m && m[1]) return m[1];
    }
    var sc = document.querySelector('#minkaBarWrap .mk-header-scenic-img');
    return (sc && (sc.currentSrc || sc.src)) || '';
  }
  function paintOnThisDay() {
    var c = list.querySelector('.rg-feedback-card'), host = c && (c.querySelector('.rg-feedback-card-main') || c);
    if (!host) return;
    var bg = host.querySelector('.mk-otd-bg');
    if (!bg) { bg = document.createElement('div'); bg.className = 'mk-otd-bg'; bg.setAttribute('aria-hidden', 'true'); host.insertBefore(bg, host.firstChild); }
    var u = headerPhotoUrl();
    if (u) { bg.style.backgroundImage = 'url("' + u + '")'; bg.classList.add('has-img'); } else bg.classList.remove('has-img');
  }
  window.addEventListener('mk-daily-photo', paintOnThisDay);
  window.addEventListener('daySelected', function () { setTimeout(paintOnThisDay, 30); });

  var DIAL_OPTS = [['terrible', '😠', 'Ļoti slikti'], ['bad', '😞', 'Slikti'], ['ok', '😐', 'Normāli'], ['good', '🙂', 'Labi'], ['excellent', '😍', 'Lieliski']];
  window.__mkDialOpts = DIAL_OPTS;   // the coffee window's "Kā iet maiņa?" shows the same five (calendar.js askMood)
  var dialDownX = 0, dialDownY = 0, dialDownEl = null;
  function closeDialPop() { var p = list.querySelector('.rg-feedback-card .mk-dial-pop'); if (p) p.hidden = true; }
  function toggleDialPop(dial) {
    var c = dial.closest('.rg-feedback-card'), host = c && (c.querySelector('.rg-feedback-card-main') || c);
    if (!host) return;
    var pop = host.querySelector('.mk-dial-pop');
    if (!pop) {
      pop = document.createElement('div'); pop.className = 'mk-dial-pop'; pop.setAttribute('role', 'group'); pop.setAttribute('aria-label', 'Novērtē maiņu');
      pop.innerHTML = DIAL_OPTS.map(function (o) { return '<button type="button" class="mk-dial-opt" data-mk-dial="' + o[0] + '" title="' + o[2] + '" aria-label="' + o[2] + '">' + o[1] + '</button>'; }).join('')
        + '<button type="button" class="mk-dial-opt mk-dial-own" data-mk-dial-own="1" title="Savs emoji un pāris vārdi par maiņu" aria-label="Savs emoji un pāris vārdi par maiņu"></button>';
      pop.addEventListener('click', function (ev) {
        var own = ev.target.closest && ev.target.closest('[data-mk-dial-own]');
        if (own) {
          ev.stopPropagation();
          closeDialPop();
          var orig = c && c.querySelector('.rg-pulse-taps > .rg-pulse-own');
          if (orig) orig.click();
          return;
        }
        var btn = ev.target.closest && ev.target.closest('[data-mk-dial]'); if (!btn) return;
        ev.stopPropagation();
        if (window.MinkaMoodDial && window.MinkaMoodDial.vote) window.MinkaMoodDial.vote(btn.getAttribute('data-mk-dial'));
        closeDialPop(); checkRatingAward(btn);
      });
      host.appendChild(pop); pop.hidden = true;
    }
    var cur = dial.dataset.mood || '';
    pop.querySelectorAll('.mk-dial-opt').forEach(function (b) { b.classList.toggle('is-cur', b.getAttribute('data-mk-dial') === cur); });
    pop.hidden = !pop.hidden;
  }
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('.rg-feedback-card [data-rg-pulse], .rg-feedback-card .rg-pulse-dial')) checkRatingAward(e.target); }, true);
  document.addEventListener('pointerdown', function (e) {
    var d = e.target.closest && e.target.closest('.rg-feedback-card .rg-pulse-taps > .rg-pulse-dial');
    if (d && e.button === 0) { dialDownEl = d; dialDownX = e.clientX; dialDownY = e.clientY; }
    else { dialDownEl = null; if (!e.target.closest || !e.target.closest('.mk-dial-pop')) closeDialPop(); }
  }, true);
  document.addEventListener('pointerup', function (e) {
    if (dialDownEl && Math.abs(e.clientX - dialDownX) < 5 && Math.abs(e.clientY - dialDownY) < 5) {
      var d = dialDownEl; dialDownEl = null;
      if (d.getAttribute('aria-disabled') !== 'true') toggleDialPop(d);
    } else dialDownEl = null;
    if (e.target.closest && e.target.closest('.rg-feedback-card .rg-pulse-dial')) checkRatingAward(e.target);
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDialPop(); });

  /* Google Energy 2026 Icon Motion Engine (reverse-engineered from IconsBento_003.mp4):
     - Utility icons (Options, Draw, Chat) + Menu Tool icons: full optical focus crystallization
       ([data-ge="plume"]), 1+1=3 third-color activation ([data-ge="third"]), fold shift ([data-ge="fold"]),
       and self-writing internal detail reveal ([data-ge="line"]).
     - Game icons (Candy, Bubble, CatNap): preserve 100% of original character artwork while running
       internal optical plume + diagonal glass crystallization sheen strictly inside the clipped squircle.
     - Zero idle CPU/GPU: Web Animations API strictly on hover/click, damping=1.0 (never bounces opacity). */
  var ALIVE_SEL = '.rg-pulse-taps:has(> .mk-cl-bar.is-docked) > .rg-pulse-dial, '
    + '.rg-pulse-taps:has(> .mk-cl-bar.is-docked) > .mx-draw-tap, '
    + '.rg-pulse-taps:has(> .mk-cl-bar.is-docked) > .rg-pulse-write--comment, '
    + '.mk-cl-bar.is-docked .mk-cl-more, '
    + '.mk-cl-bar.is-docked .mk-cl-candy, '
    + '.mk-cl-bar.is-docked .mk-cl-run, '
    + '.mk-gtool .mk-gtb-ios, '
    + '.mk-dial-pop .mk-dial-opt';
  function bloomPalette(el) {
    if (el.classList.contains('mk-cl-more')) return ['#A9A8FF', '#76BBFF'];
    if (el.classList.contains('mx-draw-tap') || el.getAttribute('data-gt') === 'draw') return ['#FFB5E8', '#FFE921'];
    if (el.classList.contains('rg-pulse-write--comment') || el.getAttribute('data-gt') === 'chat') return ['#78C9FF', '#0EBC5F'];
    if (el.classList.contains('mk-cl-candy') || el.getAttribute('data-gt') === 'game:candy') return ['#FFB5E8', '#FEC700'];

    if (el.classList.contains('mk-cl-nap') || el.getAttribute('data-gt') === 'game:catnap') return ['#A9A8FF', '#78C9FF'];
    if (el.classList.contains('mk-cl-pool') || el.getAttribute('data-gt') === 'game:pool') return ['#EDBE55', '#39B58A'];
    if (el.classList.contains('mk-cl-run') || el.getAttribute('data-gt') === 'game:runner') return ['#FFB5E8', '#FFBE00'];
    return ['#A9A8FF', '#76BBFF'];
  }
  function isReducedMotion() {
    if (document.documentElement.getAttribute('data-motion') === 'reduced') return true;
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function animOnce(node, keyframes, dur, ease) {
    if (!node || !node.animate) return;
    if (node.getAnimations) node.getAnimations().forEach(function (a) { a.cancel(); });
    var a = node.animate(keyframes, { duration: dur, easing: ease || 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'none' });
    a.onfinish = function () { try { a.cancel(); } catch (_e) {} };
  }
  function triggerGoogleEnergy(el, mode, clientX, clientY) {
    if (!el || isReducedMotion()) return;
    var isClick = mode === 'click';
    var dur = isClick ? 680 : 480;
    var ease = 'cubic-bezier(0.22, 1, 0.36, 1)';
    var pal = bloomPalette(el);

    // 1. Layered Google 2026 SVG icon motion (Options, Draw, Chat, Menu Tools)
    var svg = el.querySelector('.mk-ge-svg');
    if (svg) {
      var plume = svg.querySelector('[data-ge="plume"]');
      var body = svg.querySelector('[data-ge="body"]');
      var fold = svg.querySelector('[data-ge="fold"]');
      var third = svg.querySelector('[data-ge="third"]');
      var line = svg.querySelector('[data-ge="line"]');
      var detail = svg.querySelector('[data-ge="detail"]');

      // Optical focus crystallization plume (expands softly then tightens into sharp geometry)
      animOnce(plume, [
        { opacity: 0, transform: 'scale(.46)', offset: 0 },
        { opacity: isClick ? .96 : .58, transform: 'scale(1.06)', offset: .32 },
        { opacity: isClick ? .34 : .16, transform: 'scale(.98)', offset: .72 },
        { opacity: 0, transform: 'scale(.92)', offset: 1 }
      ], dur, ease);

      // Subtle optical crystallization tighten on body (zero bounce!)
      if (isClick) {
        animOnce(body, [
          { opacity: .78, transform: 'scale(.94)', offset: 0 },
          { opacity: 1, transform: 'scale(1)', offset: .55 },
          { opacity: 1, transform: 'scale(1)', offset: 1 }
        ], dur, ease);
      }

      // 1+1=3 unexpected third-color intersection bloom
      animOnce(third, [
        { opacity: .78, transform: 'scale(.82)', offset: 0 },
        { opacity: 1, transform: isClick ? 'scale(1.22)' : 'scale(1.12)', offset: .42 },
        { opacity: .88, transform: 'scale(1)', offset: 1 }
      ], dur, ease);

      // Translucent fold layer subtle optical shift
      animOnce(fold, [
        { transform: 'translate(0, 0)', offset: 0 },
        { transform: isClick ? 'translate(-4px, 4px)' : 'translate(-2px, 2px)', offset: .36 },
        { transform: 'translate(0, 0)', offset: 1 }
      ], dur, ease);

      // Self-writing internal detail line (Docs/Keep collision reveal!)
      if (line && line.getTotalLength) {
        try {
          var len = Math.ceil(line.getTotalLength());
          animOnce(line, [
            { strokeDasharray: len + ' ' + len, strokeDashoffset: isClick ? len : Math.round(len * .55), opacity: .45, offset: 0 },
            { strokeDasharray: len + ' ' + len, strokeDashoffset: 0, opacity: 1, offset: .76 },
            { strokeDasharray: len + ' ' + len, strokeDashoffset: 0, opacity: 1, offset: 1 }
          ], Math.round(dur * .92), 'cubic-bezier(0.25, 0.9, 0.3, 1)');
        } catch (_e) {}
      }
      if (detail) {
        animOnce(detail, [
          { transform: 'scale(.72)', opacity: .7, offset: 0 },
          { transform: 'scale(1.14)', opacity: 1, offset: .48 },
          { transform: 'scale(1)', opacity: 1, offset: 1 }
        ], dur, ease);
      }
    }

    // 2. Game icons (Candy, Bubble, CatNap): internal 1+1=3 optical bloom + glass crystallization sweep
    var gWrap = el.querySelector('.mk-ge-game-wrap');
    if (gWrap) {
      gWrap.style.setProperty('--mk-b3', pal[0]);
      gWrap.style.setProperty('--mk-b1', pal[1]);
      var gp = gWrap.querySelector('.mk-ge-game-plume');
      var gs = gWrap.querySelector('.mk-ge-game-sheen');
      animOnce(gp, [
        { opacity: 0, transform: 'translate(-50%, -50%) scale(.36)', offset: 0 },
        { opacity: isClick ? .72 : .42, transform: 'translate(-50%, -50%) scale(1.02)', offset: .34 },
        { opacity: 0, transform: 'translate(-50%, -50%) scale(1.26)', offset: 1 }
      ], dur, ease);
      animOnce(gs, [
        { opacity: 0, transform: 'translateX(-135%) skewX(-22deg)', offset: 0 },
        { opacity: isClick ? .68 : .38, transform: 'translateX(-10%) skewX(-22deg)', offset: .42 },
        { opacity: 0, transform: 'translateX(135%) skewX(-22deg)', offset: 1 }
      ], Math.round(dur * .95), ease);
    }

    // 3. Novērtē pill bloom + subtle dock bar ambient energy current (strictly on click)
    if (!isClick) return;
    var host = el.classList.contains('rg-pulse-dial') ? (el.querySelector('.rg-pulse-dial-thumb') || el) : el;
    var r = host.getBoundingClientRect();
    if (el.classList.contains('rg-pulse-dial') || el.classList.contains('mk-dial-opt')) {
      var bx = r.width > 0 && clientX != null ? Math.max(18, Math.min(82, Math.round((clientX - r.left) / r.width * 100))) : 50;
      var by = r.height > 0 && clientY != null ? Math.max(24, Math.min(84, Math.round((clientY - r.top) / r.height * 100))) : 68;
      var old = host.querySelector('.mk-bloom-fx');
      if (old) old.remove();
      var fx = document.createElement('i');
      fx.className = 'mk-bloom-fx'; fx.setAttribute('aria-hidden', 'true');
      fx.style.setProperty('--mk-bx', bx + '%'); fx.style.setProperty('--mk-by', by + '%');
      fx.style.setProperty('--mk-b3', pal[0]); fx.style.setProperty('--mk-b1', pal[1]);
      host.appendChild(fx);
      setTimeout(function () { if (fx.parentNode) fx.remove(); }, 760);
    }

    var dockRow = el.closest && el.closest('.rg-pulse-taps:has(> .mk-cl-bar.is-docked)');
    if (dockRow) {
      var dr = dockRow.getBoundingClientRect();
      var dx = dr.width > 0 ? Math.max(6, Math.min(94, Math.round((r.left + r.width / 2 - dr.left) / dr.width * 100))) : 50;
      var oldBar = dockRow.querySelector('.mk-bar-energy');
      if (oldBar) oldBar.remove();
      var barFx = document.createElement('i');
      barFx.className = 'mk-bar-energy'; barFx.setAttribute('aria-hidden', 'true');
      barFx.style.setProperty('--mk-ex', dx + '%');
      barFx.style.setProperty('--mk-b3', pal[0]); barFx.style.setProperty('--mk-b1', pal[1]);
      dockRow.appendChild(barFx);
      clearTimeout(dockRow.__mkBarT);
      dockRow.__mkBarT = setTimeout(function () { if (barFx.parentNode) barFx.remove(); }, 760);
    }
  }
  document.addEventListener('pointerdown', function (e) {
    if (e.button && e.button !== 0) return;
    var t = e.target && e.target.closest && e.target.closest(ALIVE_SEL);
    if (t) triggerGoogleEnergy(t, 'click', e.clientX, e.clientY);
  }, true);
  document.addEventListener('pointerenter', function (e) {
    var t = e.target && e.target.closest && e.target.closest(ALIVE_SEL + ', .mk-cl-tool');
    if (t && e.target === t) triggerGoogleEnergy(t, 'hover');
  }, true);

  window.MkAccount = { open: openAccount, close: closeAccount };
  apply();
  paintOnThisDay();
  upgradeDockIcons(document);
})();
