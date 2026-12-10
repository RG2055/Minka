(function MinkaGalleryPC() {
  'use strict';
  var SELF = document.currentScript && document.currentScript.src || '';   // where this file is: its pictures stand beside it

  /* Vecais dators galerijā (mood-gallery-3d.js, priekšmets "oldpc"): Windows 98 darbvirsma
     vaporwave krāsās. Uz tās:
       Konfektes 98: trīs rindā (kā Candy Crush), dienas laukums visiem vienāds, 20 gājieni,
                      dienas rekordu tabula kolēģiem (minka-api /api/candy).
       Hronika.txt:  galerijas stāsts, katru dienu atveras nākamā nodaļa.
       Mans dators, Atkritumi: mazi joki. Katru dienu cits "Kļūda!" logs.
     Viss strādā tikai, kamēr logs atvērts; spēles kanvu pārzīmē tikai kustībā. */
  var START_DAY = '2026-10-03';                                     // the chronicle's first chapter
  var BEST_KEY = 'minkaCandyBestV1';
  var N = 8, CELL = 44, MOVES = 20;

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  // Riga's calendar day (summer and winter time alike): en-CA formats as YYYY-MM-DD
  var RIGA_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Riga', year: 'numeric', month: '2-digit', day: '2-digit' });
  function rigaDay(ms) { return RIGA_DAY.format(ms == null ? Date.now() : ms); }
  function daysSince(a, b) { return Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 86400000); }
  function seedOf(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = seed >>> 0 || 1, f = function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.get = function () { return a; }; f.set = function (v) { a = v >>> 0; }; return f; }   // get/set: the autosave keeps the generator's place
  function api() {
    function ready(a) { return a && typeof a.apiFetch === 'function' && a.getToken && a.getToken(); }
    try { if (ready(window.MinkaApi)) return window.MinkaApi; } catch (_e) {}
    try { if (window.parent !== window && ready(window.parent.MinkaApi)) return window.parent.MinkaApi; } catch (_e) {}
    return null;
  }

  /* ── the chronicle: one chapter a day (no names, no patients) ── */
  var CHRONICLE = [
    ['1. Pagrabs', 'Šo datoru atradām pagrabā aiz vecajām kasetēm. Uz tā bija uzlīme: "NEIZSLĒGT. Nakts dežūrai." Kāds to bija atstājis ieslēgtu kopš 1998. gada. Monitors vēl silts.'],
    ['2. Divi kaķi', 'Pirmie, kas atnāca paskatīties, bija divi melni kaķi. Viens visu apšļaka ar smidzinātāju, ja kaut kas viņam nepatīk. Otrs nāca klibodams, bet nāca pirmais. Tā viņus arī nosauca: Špricētājs un Klibais.'],
    ['3. Löfbergs', 'Kafijas aparāts ir vecāks par datoru. Dienā tas ņurd un dod remdenu kafiju. Naktī, kad nodaļā kluss, tas pēkšņi gatavo labāko kapučīno pilsētā. Neviens nezina, kāpēc. Neviens arī nejautā.'],
    ['4. Mona Liza', 'Glezna pie sienas ir kopija. Vismaz tā visi saka. Bet ir pamanīts: kad pēc nakts maiņas kāds aiziet mājās nepateicis "ar labu nakti", viņas smaids rīt ir nedaudz šaurāks.'],
    ['5. Akvārijs', 'Zivtiņas akvārijā nekad neviens nav skaitījis vienādi. Kāds saka seši, kāds astoņi. Vienīgais, par ko visi vienojas: zelta zivtiņa pieceļas tieši tad, kad kāds iesaka tai pabarot.'],
    ['6. Statuja', 'Marmora statuja ar abiem kaķiem parādījās vienā rītā zāles vidū. Neviens to neatveda. Uz pamatnes iekalti vārdi. Klibais uz to skatās ilgi. Špricētājs to apšļaka. Abi izskatās apmierināti.'],
    ['7. Konfektes 98', 'Vienīgā spēle uz šī datora. Kāds radiogrāfs 1999. gadā tajā uzstādīja rekordu, kuru neviens nav pārspējis. Rekordu tabula bija izdzēsta. Palika tikai uzraksts: "Pārspēj mani nākamajā dežūrā."'],
    ['8. Zīmējumi', 'Sienas sākumā bija tukšas. Tad kāds uzzīmēja sirdi. Nākamajā naktī blakus parādījās roze. Tagad zāle aug līdzi zīmējumiem: katram jaunam rāmim vieta atrodas pati.'],
    ['9. Gramofons', 'Gramofons spēlē vienu plati. Mūzika ir tā pati, bet katram, kurš klausās, tā šķiet nedaudz cita. Klibais pie tās aizmieg. Špricētājs nekad.'],
    ['10. Monster', 'White Monster kaste stūrī nekad netukšojas. Paņem bundžu, un nākamreiz tā atkal ir pilna. Inventarizācijā kaste nav uzskaitīta. Labāk tā arī paliek.'],
    ['11. Gultas', 'Nakts istabā gultām uz kājgaļa ir vārdi. Tie mainās katru nakti paši. Kad visi guļ pēc plāna, lampiņas pie gultām deg mazliet siltāk.'],
    ['12. Desmitā medaļa', 'Medaļu ir desmit. Deviņas var atrast, staigājot. Desmitā ir tiem, kuri izstaigā visu zāli līdz galam un atpakaļ. Kāds saka, ka tur, zāles galā, ir vēl viena durvis. Neviens nav pārbaudījis.'],
    ['13. Uzlīme', 'Uzlīmei uz monitora otrā pusē bija vēl viens teikums: "Ja to lasi, tu esi nakts dežūras daļa. Uzzīmē kaut ko. Nākamais to ieraudzīs."'],
    ['14. Turpinājums', 'Hronika turpinās tur, kur to raksta paši dežūranti. Uzzīmē, iedzer kafiju, pabaro zivtiņas. Rīt šeit būs kas jauns.']
  ];
  var ERRORS = [
    ['Kļūda!', 'Kafija beigusies. Lūdzu, ievietojiet nākamo maiņu.'],
    ['Brīdinājums', 'Monster līmenis asinīs zems. Turpināt?'],
    ['Kļūda!', 'Kas ir realitātes būtība?'],
    ['Sistēma', 'Nakts dežūra ir sākusies. Izslēgt nav iespējams.'],
    ['Kļūda!', 'Kaķis uz tastatūras. Nospiediet jebkuru kaķi, lai turpinātu.'],
    ['Paziņojums', 'Šodien pārspēts nav neviens rekords. Vēl.'],
    ['Kļūda!', 'Klibais ir pārāk mīļš. Atmiņa pārpildīta.'],
    ['Brīdinājums', 'Špricētājs tuvojas. Saglabājiet darbu.'],
    ['Sistēma', 'Atrasts jauns zīmējums galerijā. Atvērt sirdi?'],
    ['Kļūda!', 'Pārāk daudz mīlestības pret Löfbergs. Restartējiet kafiju.']
  ];

  /* ── pixel icons for the desktop and the pieces ── */
  var iconCache = {};
  function pix(kind, n) {
    var key = kind + n;
    if (iconCache[key]) return iconCache[key];
    var c = canvas(32, 32), g = c.getContext('2d');
    var R = function (x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); };
    if (kind === 'candy') { R(10, 8, 12, 16, '#ff5fb0'); R(12, 10, 8, 12, '#ff9ad2'); R(4, 12, 6, 8, '#ffd84a'); R(22, 12, 6, 8, '#ffd84a'); R(13, 11, 3, 3, '#fff'); }
    else if (kind === 'note') { R(6, 3, 20, 26, '#000'); R(7, 4, 18, 24, '#fff'); for (var y = 9; y < 26; y += 4) R(10, y, 12, 1, '#6a6a9a'); R(7, 4, 18, 3, '#7a8cff'); }
    else if (kind === 'pc') { R(4, 3, 24, 18, '#000'); R(5, 4, 22, 16, '#d8cfb8'); R(7, 6, 18, 12, '#3a52a8'); R(12, 21, 8, 3, '#a89c80'); R(6, 24, 20, 5, '#d8cfb8'); R(6, 28, 20, 1, '#000'); }
    else if (kind === 'bin') { R(9, 8, 14, 20, '#000'); R(10, 9, 12, 18, '#cfd8ff'); for (var x = 12; x < 22; x += 3) R(x, 11, 1, 14, '#7a86c0'); R(8, 5, 16, 3, '#9aa6e0'); }
    else if (kind === 'mine') { R(9, 9, 14, 14, '#000'); R(7, 13, 18, 6, '#000'); R(13, 7, 6, 18, '#000'); R(15, 4, 2, 24, '#000'); R(4, 15, 24, 2, '#000'); R(11, 11, 4, 4, '#fff'); }
    else if (kind === 'music') { R(11, 5, 3, 18, '#2a1d48'); R(22, 3, 3, 18, '#2a1d48'); R(11, 3, 14, 4, '#2a1d48'); R(5, 19, 9, 7, '#ff5fb0'); R(16, 17, 9, 7, '#5aa8ff'); R(7, 20, 3, 2, '#ffc0d0'); R(18, 18, 3, 2, '#bfe0ff'); }
    else if (kind === 'gear') { R(12, 3, 8, 26, '#8f7ab8'); R(3, 12, 26, 8, '#8f7ab8'); R(6, 6, 20, 20, '#8f7ab8'); R(11, 11, 10, 10, '#d8c8f0'); R(14, 14, 4, 4, '#2a1d48'); }
    else if (kind === 'face' || kind === 'faceWin' || kind === 'faceDead' || kind === 'faceO') {                 // the minesweeper's face: a black cat
      R(6, 4, 4, 7, '#1d1a22'); R(22, 4, 4, 7, '#1d1a22'); R(6, 9, 20, 17, '#1d1a22'); R(4, 12, 24, 11, '#1d1a22');
      if (kind === 'faceWin') { R(8, 13, 7, 4, '#000'); R(17, 13, 7, 4, '#000'); R(9, 14, 2, 1, '#888'); R(18, 14, 2, 1, '#888'); R(15, 14, 2, 1, '#000'); }
      else if (kind === 'faceDead') { R(10, 13, 1, 1, '#d7dd55'); R(12, 15, 1, 1, '#d7dd55'); R(12, 13, 1, 1, '#d7dd55'); R(10, 15, 1, 1, '#d7dd55'); R(11, 14, 1, 1, '#d7dd55'); R(20, 13, 1, 1, '#d7dd55'); R(22, 15, 1, 1, '#d7dd55'); R(22, 13, 1, 1, '#d7dd55'); R(20, 15, 1, 1, '#d7dd55'); R(21, 14, 1, 1, '#d7dd55'); }
      else if (kind === 'faceO') { R(8, 12, 5, 5, '#d7dd55'); R(19, 12, 5, 5, '#d7dd55'); R(10, 14, 1, 1, '#000'); R(21, 14, 1, 1, '#000'); R(14, 21, 4, 3, '#000'); }   // pressing: eyes wide, an "o"
      else { R(9, 13, 4, 4, '#d7dd55'); R(19, 13, 4, 4, '#d7dd55'); R(10, 14, 2, 2, '#000'); R(20, 14, 2, 2, '#000'); }
      R(15, 19, 2, 2, '#ff8a9a');
    }
    else if (kind === 'pinball') { R(4, 4, 24, 24, '#000'); R(5, 5, 22, 22, '#0b1030'); R(9, 7, 1, 1, '#fff'); R(22, 9, 1, 1, '#fff'); R(14, 6, 1, 1, '#9fb0ff'); R(13, 11, 6, 6, '#c8ccd4'); R(14, 12, 2, 2, '#fff'); R(7, 22, 8, 3, '#ff8a1f'); R(17, 22, 8, 3, '#ff8a1f'); R(6, 21, 2, 2, '#ffd23f'); R(24, 21, 2, 2, '#ffd23f'); }
    else if (kind === 'trophy') { R(9, 4, 14, 10, '#ffcf3a'); R(11, 14, 10, 3, '#ffcf3a'); R(14, 17, 4, 5, '#d9a21a'); R(10, 22, 12, 4, '#d9a21a'); R(5, 5, 4, 6, '#ffcf3a'); R(23, 5, 4, 6, '#ffcf3a'); }
    var big = canvas(n, n), bg = big.getContext('2d'); bg.imageSmoothingEnabled = false; bg.drawImage(c, 0, 0, n, n);
    return (iconCache[key] = big.toDataURL('image/png'));
  }
  /* 1-bit lettering: a word drawn small with the system font, its soft edges cut to on/off,
     an outline round it, kept; drawn at a whole multiple it is 90s bitmap type */
  var wordCache = {};
  function rgbOf(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function pixWord(text, col, outline) {
    var key = text + '|' + col + '|' + (outline || ''); if (wordCache[key]) return wordCache[key];
    var m = canvas(4, 4).getContext('2d'); m.font = '700 10px Tahoma, Verdana, sans-serif';
    var wd = Math.ceil(m.measureText(text).width) + 4, ht = 15, c = canvas(wd, ht), q = c.getContext('2d');
    q.font = m.font; q.textBaseline = 'top'; q.fillStyle = '#000'; q.fillText(text, 2, 2);
    var d = q.getImageData(0, 0, wd, ht), src = d.data, out = q.createImageData(wd, ht), o = out.data, ci = rgbOf(col), oi = outline ? rgbOf(outline) : null;
    var on = function (x, y) { return x >= 0 && y >= 0 && x < wd && y < ht && src[(y * wd + x) * 4 + 3] > 120; };
    for (var y = 0; y < ht; y++) for (var x = 0; x < wd; x++) {
      var i = (y * wd + x) * 4, use = on(x, y) ? ci : oi && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) ? oi : null;
      if (use) { o[i] = use[0]; o[i + 1] = use[1]; o[i + 2] = use[2]; o[i + 3] = 255; }
    }
    q.putImageData(out, 0, 0);
    if (Object.keys(wordCache).length > 80) wordCache = {};
    return (wordCache[key] = c);
  }
  function drawWord(g, text, col, outline, cx, cy, z) {           // centred, at a whole scale, on whole pixels
    var c = pixWord(text, col, outline), ww = c.width * z, hh = c.height * z;
    g.drawImage(c, Math.round(cx - ww / 2), Math.round(cy - hh / 2), ww, hh);
  }
  function pxLine(g, x0, y0, x1, y1, col, t) {                   // Bresenham, square pen
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); t = t || 1;
    var dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, e = dx + dy;
    g.fillStyle = col;
    for (var guard = 0; guard < 4000; guard++) {
      g.fillRect(x0 - (t >> 1), y0 - (t >> 1), t, t);
      if (x0 === x1 && y0 === y1) break;
      var e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; }
    }
  }
  function dotted(g, x, y, w, h, col, phase) {                   // the Windows focus rectangle: 1 px dots
    g.fillStyle = col; phase = phase || 0;
    for (var i = phase; i < w; i += 2) { g.fillRect(x + i, y, 1, 1); g.fillRect(x + i, y + h - 1, 1, 1); }
    for (i = phase; i < h; i += 2) { g.fillRect(x, y + i, 1, 1); g.fillRect(x + w - 1, y + i, 1, 1); }
  }

  function img(kind, n) { return '<img class="pc98-pix" src="' + pix(kind, n) + '" width="' + n + '" height="' + n + '" alt="" draggable="false">'; }

  // the six pieces (16×16 pixel art, drawn crisp at the cell's size): coffee, Monster, cat, heart, star, pill
  var PIECES = [];
  function makePieces() {
    if (PIECES.length) return;
    var defs = [
      function (R) { R(4, 5, 8, 9, '#f5efe6'); R(5, 6, 6, 2, '#6b3d1e'); R(12, 7, 2, 4, '#f5efe6'); R(11, 8, 2, 2, '#c9a77a'); R(3, 14, 10, 1, '#c9a77a'); R(6, 2, 1, 2, '#ffffff'); R(9, 1, 1, 3, '#ffffff'); },   // coffee
      function (R) { R(5, 1, 6, 1, '#b0b6b0'); R(4, 2, 8, 13, '#eef0ee'); R(4, 14, 8, 1, '#b0b6b0'); R(5, 4, 1, 6, '#3a3f3a'); R(7, 4, 1, 6, '#3a3f3a'); R(9, 4, 1, 6, '#3a3f3a'); R(5, 4, 5, 1, '#3a3f3a'); R(5, 11, 6, 1, '#7fa0c8'); },   // Monster
      function (R) { R(3, 2, 2, 4, '#1d1a22'); R(11, 2, 2, 4, '#1d1a22'); R(3, 5, 10, 8, '#1d1a22'); R(2, 6, 12, 6, '#1d1a22'); R(5, 7, 2, 2, '#d7dd55'); R(9, 7, 2, 2, '#d7dd55'); R(7, 10, 2, 1, '#ff8a9a'); R(4, 13, 8, 1, '#1d1a22'); },   // cat
      function (R) { R(2, 4, 5, 5, '#ff4f7a'); R(9, 4, 5, 5, '#ff4f7a'); R(3, 3, 3, 1, '#ff4f7a'); R(10, 3, 3, 1, '#ff4f7a'); R(3, 9, 10, 2, '#ff4f7a'); R(4, 11, 8, 1, '#ff4f7a'); R(5, 12, 6, 1, '#ff4f7a'); R(6, 13, 4, 1, '#ff4f7a'); R(7, 14, 2, 1, '#ff4f7a'); R(4, 5, 2, 2, '#ffc0d0'); },   // heart
      function (R) { R(7, 1, 2, 3, '#ffd23f'); R(5, 4, 6, 2, '#ffd23f'); R(1, 6, 14, 2, '#ffd23f'); R(3, 8, 10, 2, '#ffd23f'); R(4, 10, 8, 2, '#ffd23f'); R(3, 12, 3, 2, '#ffd23f'); R(10, 12, 3, 2, '#ffd23f'); R(7, 5, 2, 2, '#fff3b0'); },   // star
      function (R) { R(3, 6, 5, 5, '#5aa8ff'); R(8, 6, 5, 5, '#f5f6ff'); R(4, 5, 4, 1, '#5aa8ff'); R(8, 5, 4, 1, '#f5f6ff'); R(4, 11, 4, 1, '#5aa8ff'); R(8, 11, 4, 1, '#f5f6ff'); R(4, 7, 2, 1, '#bfe0ff'); }   // pill
    ];
    defs.forEach(function (d) {
      var c = canvas(16, 16), g = c.getContext('2d');
      d(function (x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); });
      PIECES.push(c);
    });
  }

  /* The pieces as the coffee menu's drinks (calendar.js coffeeIcon: the cans' photos, the drawn machines),
     each on a 128 px canvas, so they stay sharp at any cell size. Until they are loaded, and where the
     menu's icons are not there, the six pixel pieces above are used. The seventh (Red Bull) joins the
     board on the later levels. */
  var DRINKS = ['narvesen', 'monster', 'kongstrong', 'lofbergs', 'dynamit', 'brite', 'redbull'], HQ = false, drinkJob = null;
  var NOG = ['pufs-happy', 'koro-tired', 'zakis-very-tired'];   // the Nogurumiņi among the sweets: green, orange, red
  /* Konfektes 2.0 (variant D, tools/blender/candy2_sprites.py): the sweets, jelly and blockers rendered once in Blender with
     one light and one camera, shipped as WebP and drawn at the cell's own size. On for everyone; ?candy2=0 (or
     localStorage minkaCandy2=0) keeps the drawn look, and a sprite that fails to load does too. */
  var C2 = null, C2_ON = (function () { try { return !/[?&]candy2=0/.test(location.search) && localStorage.getItem('minkaCandy2') !== '0'; } catch (_e) { return true; } })();   // 2.0 for everyone; ?candy2=0 (or minkaCandy2 '0') the old look
  var C2_NAMES = 'jelly1 jelly2 p17 p17h p17v p15 p15h p15v p14 p14h p14v bomb choc ice2 ice1 lock bean fx_shard fx_ice fx_choc fx_gel'.split(' ');
  var C3 = null, C3_NAMES = 'king bot18 bot19 bot20 mini_ice ice_tile glaze1 glaze2 berry'.split(' ');
  function loadC2() {
    if (!C2_ON) return Promise.resolve();
    return Promise.all(C2_NAMES.map(function (n) {
      return new Promise(function (ok) { var im = new Image(); im.onload = function () { var c = canvas(im.width, im.height); c.getContext('2d').drawImage(im, 0, 0); ok([n, c]); }; im.onerror = function () { ok(null); };
        im.src = new URL('../../assets/candy/d/' + n + '.webp?v=1', SELF || location.href).href; });
    })).then(function (list) {
      var got = {}; list.forEach(function (e) { if (e) got[e[0]] = e[1]; });
      if (Object.keys(got).length < C2_NAMES.length) return;   // all or nothing: never half one style, half the other
      C2 = got; [14, 15, 17].forEach(function (t) { PIECES[t] = got['p' + t]; });
    });
  }
  function loadC3() {
    return Promise.all(C3_NAMES.map(function (n) {
      return new Promise(function (ok) { var im = new Image(); im.onload = function () { var c = canvas(im.width, im.height); c.getContext('2d').drawImage(im, 0, 0); ok([n, c]); }; im.onerror = function () { ok(null); };
        im.src = new URL('../../assets/candy/s/' + n + '.webp?v=2', SELF || location.href).href; });
    })).then(function (list) {
      var got = {}; list.forEach(function (e) { if (e) got[e[0]] = e[1]; });
      if (!Object.keys(got).length) return;
      C3 = got;
      if (got.berry) PIECES[14] = got.berry;
    });
  }
  /* The old pixel pieces (pill, cat, star, heart) stay in the game beside the drinks, drawn again as
     smooth shapes on the same 128 px canvas: types 7 to 10. */
  var OLD = [
    function (q) {   // pill: a capsule, half blue, half white
      q.translate(64, 64); q.rotate(-0.6);
      q.beginPath(); q.roundRect(-50, -24, 100, 48, 24); q.clip();
      var a = q.createLinearGradient(0, -24, 0, 24); a.addColorStop(0, '#8cc6ff'); a.addColorStop(1, '#2f7fe6'); q.fillStyle = a; q.fillRect(-50, -24, 50, 48);
      var b = q.createLinearGradient(0, -24, 0, 24); b.addColorStop(0, '#ffffff'); b.addColorStop(1, '#c9d2e6'); q.fillStyle = b; q.fillRect(0, -24, 50, 48);
      q.fillStyle = 'rgba(255,255,255,.55)'; q.beginPath(); q.roundRect(-38, -17, 76, 9, 5); q.fill();
    },
    function (q) {   // cat: the black face with the yellow eyes
      var a = q.createLinearGradient(0, 14, 0, 116); a.addColorStop(0, '#4a4358'); a.addColorStop(1, '#1d1a22');
      q.fillStyle = q.strokeStyle = a; q.lineJoin = 'round'; q.lineWidth = 10;
      [[18, 62, 22, 14, 56, 36], [110, 62, 106, 14, 72, 36]].forEach(function (e) { q.beginPath(); q.moveTo(e[0], e[1]); q.lineTo(e[2], e[3]); q.lineTo(e[4], e[5]); q.closePath(); q.fill(); q.stroke(); });
      q.beginPath(); q.ellipse(64, 72, 52, 42, 0, 0, 7); q.fill();
      [44, 84].forEach(function (x) {
        q.fillStyle = '#e6ee4f'; q.beginPath(); q.ellipse(x, 66, 11, 12, 0, 0, 7); q.fill();
        q.fillStyle = '#1d1a22'; q.beginPath(); q.ellipse(x, 66, 4, 10, 0, 0, 7); q.fill();
        q.fillStyle = '#ffffff'; q.beginPath(); q.arc(x - 4, 61, 3, 0, 7); q.fill();
      });
      q.fillStyle = '#ff8a9a'; q.beginPath(); q.moveTo(57, 84); q.lineTo(71, 84); q.lineTo(64, 93); q.closePath(); q.fill();
      q.strokeStyle = 'rgba(255,255,255,.5)'; q.lineWidth = 2; q.lineCap = 'round';
      [[36, 90, 12, 86], [36, 96, 14, 102], [92, 90, 116, 86], [92, 96, 114, 102]].forEach(function (l) { q.beginPath(); q.moveTo(l[0], l[1]); q.lineTo(l[2], l[3]); q.stroke(); });
    },
    function (q) {   // star
      var a = q.createLinearGradient(0, 10, 0, 118); a.addColorStop(0, '#fff0a0'); a.addColorStop(0.5, '#ffd23f'); a.addColorStop(1, '#f59e0b');
      q.fillStyle = q.strokeStyle = a; q.lineJoin = 'round'; q.lineWidth = 12;
      q.beginPath(); for (var i = 0; i < 10; i++) { var r = i % 2 ? 22 : 48, an = -Math.PI / 2 + i * Math.PI / 5; q.lineTo(64 + Math.cos(an) * r, 68 + Math.sin(an) * r); } q.closePath(); q.fill(); q.stroke();
      q.fillStyle = 'rgba(255,255,255,.6)'; q.beginPath(); q.ellipse(52, 52, 9, 5, -0.7, 0, 7); q.fill();
    },
    function (q) {   // heart
      var a = q.createLinearGradient(0, 16, 0, 116); a.addColorStop(0, '#ff8fae'); a.addColorStop(1, '#e0245e'); q.fillStyle = a;
      q.beginPath(); q.moveTo(64, 114); q.bezierCurveTo(-4, 70, 12, 16, 40, 16); q.bezierCurveTo(54, 16, 62, 26, 64, 36); q.bezierCurveTo(66, 26, 74, 16, 88, 16); q.bezierCurveTo(116, 16, 132, 70, 64, 114); q.fill();
      q.fillStyle = 'rgba(255,255,255,.6)'; q.beginPath(); q.ellipse(38, 40, 11, 7, -0.7, 0, 7); q.fill();
    }
  ];
  /* Sweets for the game in the calendar's middle (types 11 to 16), drawn here as glossy jelly: a body in
     its colour lit from the top left, a darker rim, a white shine, the shadow under it baked in (no
     shadow drawn per frame). Gummy bear, swirl lollipop, sugared cube, drop, iced ring, lemon slice. */
  function gloss(q, path, top, mid, rim) {
    q.save(); q.shadowColor = 'rgba(0,0,0,.35)'; q.shadowBlur = 8; q.shadowOffsetY = 5; q.fillStyle = rim; path(); q.fill(); q.restore();
    var a = q.createRadialGradient(46, 36, 6, 64, 66, 70); a.addColorStop(0, top); a.addColorStop(0.55, mid); a.addColorStop(1, rim);
    q.fillStyle = a; path(); q.fill();
    q.lineWidth = 3; q.strokeStyle = 'rgba(0,0,0,.18)'; path(); q.stroke();
  }
  function shine(q, x, y, rx, ry, rot) { q.fillStyle = 'rgba(255,255,255,.75)'; q.beginPath(); q.ellipse(x, y, rx, ry, rot || -0.6, 0, 7); q.fill(); q.fillStyle = 'rgba(255,255,255,.95)'; q.beginPath(); q.arc(x + rx * 0.9, y + ry * 1.6, Math.max(2, ry * 0.45), 0, 7); q.fill(); }
  var SWEETS = [
    function (q) {   // gummy bear, red
      gloss(q, function () { q.beginPath(); q.arc(40, 30, 13, 0, 7); q.arc(88, 30, 13, 0, 7); q.moveTo(94, 50); q.arc(64, 50, 30, 0, 7); q.moveTo(102, 92); q.ellipse(64, 90, 38, 30, 0, 0, 7);
        q.moveTo(40, 120); q.ellipse(42, 114, 16, 11, 0, 0, 7); q.moveTo(102, 114); q.ellipse(86, 114, 16, 11, 0, 0, 7); q.moveTo(32, 80); q.ellipse(26, 80, 12, 9, -0.6, 0, 7); q.moveTo(114, 80); q.ellipse(102, 80, 12, 9, 0.6, 0, 7); },
        '#ff9aa6', '#f0283f', '#a3081d');
      q.fillStyle = 'rgba(90,0,10,.55)'; [[53, 48], [75, 48]].forEach(function (e) { q.beginPath(); q.arc(e[0], e[1], 3.5, 0, 7); q.fill(); });
      q.beginPath(); q.ellipse(64, 60, 9, 6, 0, 0, 7); q.fill();
      shine(q, 50, 34, 12, 6); shine(q, 46, 78, 10, 5);
    },
    function (q) {   // swirl lollipop, orange and cream
      var disc = function () { q.beginPath(); q.arc(64, 62, 50, 0, 7); };
      gloss(q, disc, '#ffd29a', '#ff8a12', '#c25400');
      q.save(); disc(); q.clip(); q.strokeStyle = '#fff3df'; q.lineWidth = 9; q.lineCap = 'round'; q.beginPath();
      for (var i = 0; i < 70; i++) { var an = i * 0.32, r = 2 + i * 0.68; q.lineTo(64 + Math.cos(an) * r, 62 + Math.sin(an) * r); } q.stroke(); q.restore();
      q.lineWidth = 3; q.strokeStyle = 'rgba(0,0,0,.16)'; disc(); q.stroke();
      shine(q, 44, 36, 15, 7);
    },
    function (q) {   // sugared gummy cube, green
      var cube = function () { q.beginPath(); q.roundRect(18, 16, 92, 92, 26); };
      gloss(q, cube, '#c9ffb0', '#3fcb3a', '#13802a');
      q.fillStyle = 'rgba(255,255,255,.75)';
      for (var i = 0; i < 26; i++) { var x = 26 + ((i * 37) % 76), y = 24 + ((i * 53) % 76); q.fillRect(x, y, 3, 3); }
      shine(q, 42, 34, 16, 7);
    },
    function (q) {   // drop, blue
      gloss(q, function () { q.beginPath(); q.moveTo(64, 10); q.bezierCurveTo(78, 34, 106, 54, 106, 80); q.arc(64, 80, 42, 0, Math.PI); q.bezierCurveTo(22, 54, 50, 34, 64, 10); q.closePath(); },
        '#b8e2ff', '#2f8bff', '#0b4fb8');
      shine(q, 50, 62, 9, 16, 0.35);
    },
    function (q) {   // iced ring, strawberry pink with sprinkles
      var ring = function () { q.beginPath(); q.arc(64, 64, 50, 0, 7); q.arc(64, 64, 17, 0, 7, true); };
      gloss(q, ring, '#ffc4de', '#ff4f9a', '#c0165f');
      var cols = ['#fff6a8', '#8ef0ff', '#ffffff', '#9dff8a'];
      for (var i = 0; i < 16; i++) { var an = i / 16 * Math.PI * 2 + 0.2, r = 33 + (i % 3) * 5; q.save(); q.translate(64 + Math.cos(an) * r, 64 + Math.sin(an) * r); q.rotate(an * 2.3); q.fillStyle = cols[i % 4]; q.beginPath(); q.roundRect(-5, -1.6, 10, 3.2, 1.6); q.fill(); q.restore(); }
      shine(q, 40, 32, 13, 6);
    },
    function (q) {   // lemon slice, yellow
      var half = function () { q.beginPath(); q.arc(64, 74, 54, Math.PI, 0); q.closePath(); };
      gloss(q, half, '#fff6b0', '#ffd21c', '#d99200');
      q.fillStyle = '#fff4a0'; q.beginPath(); q.arc(64, 74, 44, Math.PI, 0); q.closePath(); q.fill();
      q.strokeStyle = '#ffffff'; q.lineWidth = 3;
      for (var i = 1; i < 5; i++) { var an = Math.PI + i * Math.PI / 5; q.beginPath(); q.moveTo(64, 72); q.lineTo(64 + Math.cos(an) * 44, 72 + Math.sin(an) * 44); q.stroke(); }
      q.fillStyle = 'rgba(255,190,0,.35)'; q.beginPath(); q.arc(64, 74, 44, Math.PI, 0); q.closePath(); q.fill();
      shine(q, 36, 46, 12, 5, -0.9);
    },
    function (q) {   // the game's own sweet: the gold wrapped candy of its button (card-layout.js), glossy
      var ends = function () { q.beginPath(); q.moveTo(40, 64); q.lineTo(8, 36); q.quadraticCurveTo(2, 64, 8, 92); q.closePath(); q.moveTo(88, 64); q.lineTo(120, 36); q.quadraticCurveTo(126, 64, 120, 92); q.closePath(); };
      gloss(q, ends, '#fff1b0', '#f2b829', '#a86a06');
      q.strokeStyle = 'rgba(120,70,0,.45)'; q.lineWidth = 2.5; q.lineCap = 'round';
      [[12, 50, 34, 62], [12, 78, 34, 66], [116, 50, 94, 62], [116, 78, 94, 66]].forEach(function (l) { q.beginPath(); q.moveTo(l[0], l[1]); q.lineTo(l[2], l[3]); q.stroke(); });
      gloss(q, function () { q.beginPath(); q.arc(64, 64, 30, 0, 7); }, '#fff6c8', '#ffcf3a', '#b97d0a');
      q.save(); q.beginPath(); q.arc(64, 64, 30, 0, 7); q.clip(); q.strokeStyle = 'rgba(168,106,6,.5)'; q.lineWidth = 5;
      q.beginPath(); q.moveTo(36, 54); q.quadraticCurveTo(64, 66, 92, 54); q.moveTo(36, 72); q.quadraticCurveTo(64, 84, 92, 72); q.stroke(); q.restore();
      shine(q, 54, 48, 10, 5);
    }
  ];
  function drinkPieces() {
    if (drinkJob) return drinkJob;
    var icon = window.__minkaCoffeeIcon;
    if (typeof icon !== 'function') return Promise.resolve(false);
    drinkJob = Promise.all(DRINKS.map(function (src) {
      return new Promise(function (ok, no) {
        var html = String(icon(src) || ''), file = /<image[^>]*href="([^"]+)"/.exec(html), im = new Image();
        im.onload = function () { ok(im); }; im.onerror = no;
        im.src = file ? file[1] : 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(html.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" '));
      });
    })).then(function (ims) {
      PIECES = ims.map(function (im) {
        var S = 128, c = canvas(S, S), q = c.getContext('2d'), k = Math.min(S / im.width, S / im.height);
        q.imageSmoothingQuality = 'high';
        q.drawImage(im, (S - im.width * k) / 2, (S - im.height * k) / 2, im.width * k, im.height * k);
        return c;
      }).concat(OLD.concat(SWEETS).map(function (paint) { var c = canvas(128, 128), q = c.getContext('2d'); paint(q); return c; }));
      // The user's Nogurumiņi as sweets too (Konfektes in the calendar's middle): three fluffy creatures, each
      // wholly in the colour of its fatigue: rested green, tired orange, very tired red (pieces 18 to 20). The
      // game's own pictures (assets/candy/nog), not the side cards': when those became the translucent Jelly
      // ones, all three read as the same green at a piece's size and could not be told apart (the user).
      // Fetched here, with the game; without them the game plays with the old set.
      return Promise.all(NOG.map(function (name) {
        return new Promise(function (ok, no) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = no; im.src = new URL('../../assets/candy/nog/' + name + '.webp?v=1', SELF || location.href).href; });
      })).then(function (list) {
        list.forEach(function (im) {
          var S = 128, c = canvas(S, S), q = c.getContext('2d'), k = Math.min(S / im.width, S / im.height) * 0.96;
          q.imageSmoothingQuality = 'high';
          q.drawImage(im, (S - im.width * k) / 2, (S - im.height * k) / 2, im.width * k, im.height * k);
          PIECES.push(c);
        });
      }, function () {}).then(loadC2).then(loadC3).then(function () { HQ = true; return true; });
    }, function () { drinkJob = null; return false; });
    return drinkJob;
  }

  /* ── sounds: short and dry ── */
  var actx = null;
  var sfxOff = false; try { sfxOff = localStorage.getItem('minkaCandySfxOff') === '1'; } catch (_e) {}
  function blip(freq, dur, type, vol) {
    if (sfxOff) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
      o.type = type || 'square'; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * 1.5, t + dur);
      g.gain.setValueAtTime(vol || 0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
    } catch (_e) {}
  }

  // Konfektes: soft sounds made offline (sfx/patches/candy, the game-sfx skill) and kept as Opus in assets/candy/sfx/: all
  // fetched and decoded on the first sound, then each play is one buffer, a hair off in pitch and level so repeats never
  // sound alike; step lifts it by notes of the key (C major pentatonic) for chains; half as loud while other audio plays
  var CANDY_SFX = 'select no match special land star goal gold win rush lose close bomb lock choc ice crumb sticker'.split(' '), candyBufs = null;
  var PENT = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  function sndIco() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="' + (sfxOff ? 'M3 9v6h4l5 5V4L7 9zm13.6 3 2.7-2.7-1.4-1.4-2.7 2.7-2.7-2.7-1.4 1.4 2.7 2.7-2.7 2.7 1.4 1.4 2.7-2.7 2.7 2.7 1.4-1.4z' : 'M3 9v6h4l5 5V4L7 9zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z') + '"/></svg>'; }
  // also called when the game opens (a click), so the first move already finds every sound decoded
  function candySounds() {
    if (sfxOff) return false;
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    if (!candyBufs) {
      candyBufs = {}; var a0 = actx;
      CANDY_SFX.forEach(function (n) {
        candyBufs[n] = fetch(new URL('../../assets/candy/sfx/' + n + '.opus?v=2', SELF || location.href).href).then(function (r) { return r.arrayBuffer(); })
          .then(function (b) { return new Promise(function (ok) { a0.decodeAudioData(b, ok, function () { ok(null); }); }); }).catch(function () { return null; });
      });
    }
    return true;
  }
  function snd(name, step, vol) {
    try {
      if (!candySounds()) return;
      var t0 = performance.now(), a = actx;
      candyBufs[name].then(function (b) {
        if (!b || a !== actx || a.state === 'closed' || performance.now() - t0 > 400) return;   // too late to belong to the move: skipped
        var src = a.createBufferSource(), g = a.createGain(), duck = 1, m = document.querySelectorAll('audio,video');
        for (var i = 0; i < m.length; i++) if (!m[i].paused && !m[i].muted) duck = 0.5;
        src.buffer = b; src.playbackRate.value = Math.pow(2, PENT[Math.min(PENT.length - 1, step || 0)] / 12) * (0.985 + Math.random() * 0.03);
        g.gain.value = (vol || 1) * (0.9 + Math.random() * 0.1) * duck;
        src.connect(g); g.connect(a.destination); src.onended = function () { g.disconnect(); }; src.start();
      });
    } catch (_e) {}
  }

  var openNow = null;
  function open(opts) {
    opts = opts || {};
    if (openNow) return openNow;
    // opts.mount: one game inside that box (the calendar's middle, card-layout.js): no desktop, no
    // window frame, no music, no keys taken from the page, bigger pieces; opts.endless: Konfektes
    // without a move limit
    var embed = !!opts.mount, fitObs = null;
    // scale (not zoom): zoom also scales the window's 50% offsets, which pushed it out of the box
    function embedFit(el) {
      el.style.zoom = ''; el.style.scale = '';
      // the sweet game sizes its own board (at most 600 px, its HUD in exact px): only ever shrunk to fit, never grown
      var rb = root.getBoundingClientRect(), z = Math.min(el.classList.contains('sw-win') ? 1 : 3, rb.width / el.offsetWidth, rb.height / el.offsetHeight);
      if (z > 0) el.style.scale = z.toFixed(3);
    }
    if (embed) opts.solo = true;
    N = embed ? 7 : 8;
    makePieces();
    var today = rigaDay(), me = opts.me || {};
    var root = el('div', 'pc98-root');
    root.innerHTML = '<div class="pc98-desk"></div><div class="pc98-wins"></div>'
      + '<div class="pc98-taskbar"><button type="button" class="pc98-start"><span class="pc98-flag"></span><b>Sākt</b></button><span class="pc98-sep"></span><div class="pc98-tasks"></div><span class="pc98-tray"><span class="pc98-clock"></span></span></div>'
      + '<div class="pc98-startmenu" hidden><span class="pc98-band"><b>Windows</b>98</span><div class="pc98-items">'
      + '<button type="button" data-open="candy">' + img('candy', 24) + '<span>Konfektes 98</span></button>'
      + '<button type="button" data-open="mines">' + img('mine', 24) + '<span>Mīnas 98</span></button>'
      + '<button type="button" data-open="pinball">' + img('pinball', 24) + '<span>Pinbols 98</span></button>'
      + '<button type="button" data-open="music">' + img('music', 24) + '<span>Mūzika 98</span></button>'
      + '<button type="button" data-open="chronicle">' + img('note', 24) + '<span>Hronika.txt</span></button>'
      + '<button type="button" data-open="settings">' + img('gear', 24) + '<span>Iestatījumi</span></button>'
      + '<button type="button" data-open="mypc">' + img('pc', 24) + '<span>Mans dators</span></button><hr>'
      + '<button type="button" data-act="off">' + img('pc', 24) + '<span>Izslēgt datoru…</span></button></div></div>'
      + '<div class="pc98-boot"><b>Windows 98</b><span>Startē…</span></div>';
    if (opts.solo) root.classList.add('pc98-solo');
    if (embed) root.classList.add('pc98-embed');
    (embed ? opts.mount : document.body).appendChild(root);
    var $ = function (s) { return root.querySelector(s); };
    var WALL_KEY = 'minkaPC98Wall';
    try { root.dataset.wall = localStorage.getItem(WALL_KEY) || 'teal'; } catch (_e) { root.dataset.wall = 'teal'; }   // the classic 98 teal first
    if (!embed && window.MinkaGallery3D && window.MinkaGallery3D.pause) window.MinkaGallery3D.pause(true);
    // a clicked button gives its focus back: otherwise Space (the pinball's plunger, or just a key)
    // pressed it again and "Jauna spēle" or the cat's face restarted the game
    var inDialog = function (el) { var wnd = el.closest('.pc98-win'); return !!(wnd && wnd.querySelector('.pc98-dlg')); };
    root.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && !inDialog(b)) setTimeout(function () { b.blur(); }, 0); }, true);

    // the desktop's icons
    var desk = $('.pc98-desk');
    [['candy', 'candy', 'Konfektes 98'], ['mines', 'mine', 'Mīnas 98'], ['pinball', 'pinball', 'Pinbols 98'], ['music', 'music', 'Mūzika 98'], ['chronicle', 'note', 'Hronika.txt'], ['mypc', 'pc', 'Mans dators'], ['settings', 'gear', 'Iestatījumi'], ['bin', 'bin', 'Atkritumi']].forEach(function (d) {
      var b = el('button', 'pc98-icon', img(d[1], 32) + '<span>' + d[2] + '</span>'); b.type = 'button'; b.dataset.open = d[0]; desk.appendChild(b);
    });

    /* windows: draggable, a taskbar button each, the one in front blue */
    var wins = {}, z = 10;
    function front(id) {
      Object.keys(wins).forEach(function (k) { var w = wins[k]; w.el.classList.toggle('is-off', k !== id); w.task.classList.toggle('is-on', k === id); });
      if (wins[id]) wins[id].el.style.zIndex = ++z;
    }
    function win(id, title, icon, body, w, x, y) {
      if (wins[id]) { front(id); return wins[id]; }
      var e = el('section', 'pc98-win');
      e.innerHTML = '<header class="pc98-tb">' + img(icon, 16) + '<b>' + esc(title) + '</b><button type="button" class="pc98-mx" aria-label="Maksimizēt"></button><button type="button" class="pc98-x" aria-label="Aizvērt"></button></header><div class="pc98-body">' + body + '</div>';
      var r = root.getBoundingClientRect();
      e.style.width = Math.min(w, r.width - 16) + 'px';
      e.style.left = Math.max(6, Math.min(r.width - Math.min(w, r.width - 16) - 6, x)) + 'px'; e.style.top = Math.max(6, y) + 'px';
      $('.pc98-wins').appendChild(e);
      var t = el('button', 'pc98-task', img(icon, 16) + '<span>' + esc(title) + '</span>'); t.type = 'button'; $('.pc98-tasks').appendChild(t);
      var o = wins[id] = { el: e, task: t };
      t.addEventListener('click', function () { front(id); });
      e.addEventListener('pointerdown', function () { front(id); }, true);
      e.querySelector('.pc98-x').addEventListener('click', function () { closeWin(id); });
      var tb = e.querySelector('.pc98-tb'), at = null;
      tb.addEventListener('pointerdown', function (ev) { if (ev.target.closest('button')) return; tb.setPointerCapture(ev.pointerId); at = [ev.clientX - e.offsetLeft, ev.clientY - e.offsetTop]; });
      tb.addEventListener('pointermove', function (ev) { if (!at) return; var rr = root.getBoundingClientRect(); e.style.left = Math.max(-e.offsetWidth + 60, Math.min(rr.width - 60, ev.clientX - at[0])) + 'px'; e.style.top = Math.max(0, Math.min(rr.height - 60, ev.clientY - at[1])) + 'px'; });
      tb.addEventListener('pointerup', function () { at = null; });
      var maxi = function () { e.classList.toggle('is-max'); if (o.onResize) o.onResize(); };
      e.querySelector('.pc98-mx').addEventListener('click', maxi);
      tb.addEventListener('dblclick', function (ev) { if (!ev.target.closest('button')) maxi(); });
      front(id);
      return o;
    }
    function closeWin(id) {
      var w = wins[id]; if (!w) return;
      if (w.onClose) w.onClose();
      w.el.remove(); w.task.remove(); delete wins[id];
      if (opts.solo && id === opts.app) { close(); return; }        // from the arcade: the game is all there is
      var rest = Object.keys(wins); if (rest.length) front(rest[rest.length - 1]);
    }
    function dialog(title, text, icon) {
      var id = 'dlg' + (++z);
      var r = root.getBoundingClientRect();                         // in the middle, a little lower each time
      var w = win(id, title, 'pc', '<div class="pc98-dlg"><i class="pc98-dlg-ico is-' + (icon || 'err') + '"></i><p>' + esc(text) + '</p></div><div class="pc98-btns"><button type="button" class="pc98-btn is-default">Labi</button></div>', 330, (r.width - 330) / 2 + (z % 4) * 18, r.height * 0.32 + (z % 4) * 18);
      w.el.querySelector('.pc98-btn').addEventListener('click', function () { closeWin(id); });
      w.el.querySelector('.pc98-btn').focus();
      return w;
    }

    /* Hronika.txt: the chapters opened so far, today's last */
    function chronicle() {
      var n = Math.max(1, Math.min(CHRONICLE.length, daysSince(START_DAY, today) + 1));
      var text = CHRONICLE.slice(0, n).map(function (c) { return '<h3>' + esc(c[0]) + '</h3><p>' + esc(c[1]) + '</p>'; }).join('')
        + (n < CHRONICLE.length ? '<p class="pc98-next">Nākamā nodaļa: rīt.</p>' : '');
      var w = win('chronicle', 'Hronika.txt - Notepad', 'note', '<nav class="pc98-menu"><u>F</u>ails <u>L</u>abot <u>M</u>eklēt <u>P</u>alīdzība</nav><div class="pc98-note">' + text + '</div>', 440, 110, 40);
      var box = w.el.querySelector('.pc98-note'); box.scrollTop = box.scrollHeight;
    }
    function mypc() {
      dialog('Mans dators', 'Windows 98. Pentium II 300 MHz, 64 MB RAM, 2 kaķi. Darbojas kopš 1998. gada nakts dežūras. Uz cietā diska: Konfektes 98 un viena hronika.', 'info');
    }
    function bin() { dialog('Atkritumi', 'Atkritumi ir tukši. Kā vienmēr pēc nakts dežūras.', 'info'); }

    /* ── Konfektes 98 (match-3), built on the puzzle skill's rules: the board is the truth and the
       picture only plays out what resolution did; resolve until stable; input locked meanwhile;
       a seeded refill (the day's board); deadlock → reshuffle. Juice in three tiers (game-feel):
       small (3 in a row): sparks, a soft pop, the points rising; medium (a special made, a chain):
       a little shake, more sparks; large (a blast, a bomb, a combo): a flash, a short hit-stop,
       a beam across the board, a word. Hints when idle; tips the first times. ── */
    // the drinks' colours (their sparks, and the soft tile behind each so six cans are told apart at a glance)
    var PCOL = ['#f08a24', '#7bdc3a', '#4f8dff', '#a678e0', '#ffe14a', '#b5e655', '#e5484d', '#5aa8ff', '#9a8fb8', '#ffd23f', '#ff4f7a',
      '#f0283f', '#ff8a12', '#3fcb3a', '#a838e8', '#ff4f9a', '#ffd21c', '#f2b829', '#34d089', '#ff9a3c', '#ff5d6c'];
    // what is collected, as said after a number ("Savāc 20 lācīšus")
    var PMANY = ['Narvesen kafijas', 'Monster bundžas', 'Kong Strong bundžas', 'Löfbergs kafijas', 'Dynamit bundžas', 'Brite bundžas', 'Red Bull bundžas', 'tabletes', 'kaķus', 'zvaigznes', 'sirdis',
      'lācīšus', 'virpuļus', 'kubiņus', 'ogas', 'virtuļus', 'citronus', 'konfektes', 'zaļos Nogurumiņus', 'oranžos Nogurumiņus', 'sarkanos Nogurumiņus'];
    var PNAME = ['Narvesen', 'Monster', 'Kong Strong', 'Löfbergs', 'Dynamit', 'Brite', 'Red Bull', 'Tablete', 'Kaķis', 'Zvaigzne', 'Sirds',
      'Lācītis', 'Virpulis', 'Kubiņš', 'Oga', 'Virtulis', 'Citrons', 'Konfekte', 'Zaļais Nogurumiņš', 'Oranžais Nogurumiņš', 'Sarkanais Nogurumiņš'];
    // The game in the calendar's middle (SW): glossy sweets and the drinks on one board. Each game deals
    // three of the menu's drinks and three sweets, no two of one colour family; one more sweet joins later.
    var SW = embed;
    var HUE = { 0: 'o', 1: 'g', 2: 'b', 3: 'p', 4: 'y', 5: 'g', 6: 'r', 11: 'r', 12: 'o', 13: 'g', 14: 'b', 15: 'p', 16: 'y', 17: 'y', 18: 'g', 19: 'o', 20: 'r' };
    function sweetSet(r, lv) {
      // with the Nogurumiņi in (the user: they are the sweets): the gold candy, the three of them, and one blue and
      // one pink piece beside them, so all six are told apart by colour at a glance; no seventh piece later
      // five kinds up to level 12 (more matches fall by themselves, more specials, as Candy Crush's first levels), six after
      if (PIECES.length > 20) { r(); return { set: (lv || 99) < 13 ? [17, 18, 19, 20, 15] : [17, 18, 19, 20, 14, 15], extra: -1 }; }
      var pick = function (pool, n, used) { var out = []; pool = pool.slice(); while (out.length < n && pool.length) { var t = pool.splice((r() * pool.length) | 0, 1)[0]; if (!used[HUE[t]]) { used[HUE[t]] = 1; out.push(t); } } return out; };
      // the gold wrapped candy (the game's own sign) is in every game; the yellows step aside for it
      var used = { y: 1 }, drinks = pick([0, 1, 2, 5], 2, used), sweets = pick([11, 12, 13, 14, 15], 4, used);
      return { set: [17].concat(drinks, sweets.slice(0, 3)), extra: sweets[3] != null ? sweets[3] : -1 };
    }
    // A drink and an old piece of the same colour: a game takes one of the two, so every board is a mix
    // and no two of its pieces look alike. Red Bull or the heart joins on the later levels.
    var PAIR = [[2, 7], [3, 8], [4, 9]];
    // Levels (the game in the calendar's middle): each has its moves and its points to reach; what is
    // left of the moves is paid out, a bonus is dealt, and the next asks for more.
    var LV_MOVES = 18, LV_KEY = 'minkaCandyLevelsV1';
    // The levels never end and the one reached is kept on this computer: out of moves means the same
    // level again, not the first one.
    // shortcut: the points asked stop growing at level 6 (a guess, not play-tested), tune if a level proves too easy or stuck
    function lvNeed(level) { return 900 + 300 * Math.min(level, 6); }
    var WORDS = ['Lieliski!', 'Super!', 'Fantastiski!', 'Neticami!'];
    // "Dienas maiņa": the board is the day's for everyone; each weekday changes one rule
    var CANDY_RULES = {
      1: ['Pirmdiena', 'parasta maiņa', {}], 2: ['Otrdiena', 'kafijas diena: mērķis ir kafija', { goal: 0 }],
      3: ['Trešdiena', 'ātrā maiņa: 15 gājieni', { moves: 15 }], 4: ['Ceturtdiena', 'želejas diena', { jelly: 2 }],
      5: ['Piektdiena', 'biežāk zelta krūzītes', { gold: 3 }], 6: ['Sestdiena', 'brīvdiena: 25 gājieni', { moves: 25 }], 0: ['Svētdiena', 'brīvdiena: 25 gājieni', { moves: 25 }]
    };
    var CANDY_WEEK_KEY = 'minkaCandyWeekV1';
    function candy() {
      if (wins.candy) { front('candy'); return; }
      try { candySounds(); } catch (_e) {}
      var rr0 = root.getBoundingClientRect();
      // SW: the panel stands at the board's side (the board takes the whole height), SIDE px wide
      // (wider with a taller board, up to 176 px: the panel grows with the board instead of leaving a gap)
      var sideFor = function (h) { return Math.round(Math.max(132, Math.min(176, h * 0.26))); }, SIDE = sideFor(rr0.height);
      // SW: no panels (the user: one game, not three windows): the moves, level, goal, points and buttons in one row
      // over the board, 1.2 cells high (card-layout.css). The board is N x N: the game takes no more width than it needs.
      var RAIL = 0, vertFor = function () { return false; }, VERT = false;
      // SW: as many columns as the width gives (7 to 9) at the rows' cell size: a wider box, a wider board
      var NX = N, NY = N;
      // (chosen once, when the game opens: a level's board is laid at that many columns. The headless simulation keeps 7, so
      // the levels' calibration, tools/candy-sim.mjs, stays the same.)
      // the game is as wide as the rating pill under it (the visible pill, not its row: the user), never wider than the box
      var gameW = function (r) { var g = root.closest('.mk-cl-game'), t = g && g.querySelector('.mk-cl-moodrow > *'), pw = t ? t.getBoundingClientRect().width : 0; return Math.floor(pw > 100 && pw < r.width ? pw : r.width); };
      // columns: as many as fill the width at the height's cell size; past a third of one more, that one too (the cells a
      // little smaller), so the board spans the rating pill (the user)
      // FRAME, FOOT: the room either side of the board and under it for its sleek glossy glass frame and a strip of the world behind
      var fwFor = function (r) { return Math.max(12, Math.min(20, Math.round(gameW(r) * 0.042))); }, frameFor = function (r) { return Math.round(fwFor(r) * 0.72 + 10); }, footFor = function (r) { return Math.round(fwFor(r) * 0.92 + 8); };
      if (SW && !window.__candySim) { var rowCell = (rr0.height - footFor(rr0) - 64) / NY, fit = (Math.min(gameW(rr0), 616) - frameFor(rr0)) / Math.max(1, rowCell); NX = Math.max(N, Math.min(10, fit - Math.floor(fit) > 0.3 ? Math.ceil(fit) : Math.floor(fit))); }

      // the board: at most 600 px wide (the spec), under the HUD's own room: 56 + 12 px, under 520 px 52 + 12, under 300 px 46 + 12
      // the window (and so the HUD) is the box's whole width, as the rating row under it (the user); the board is as large
      // as the height leaves, centred, its gold edge 6 px round it
      var swWinW = function (bw, r) { return Math.max(bw + frameFor(r), gameW(r)); };
      var swCell = function (r) {
        var hud = function (bw) { var w2 = swWinW(bw, r) - 4; return w2 < 300 ? 58 : w2 < 520 ? 64 : 68; }, c = Math.min((gameW(r) - frameFor(r)) / NX, 600 / NX), k = 0;
        for (var h = 68; k < 3; k++) { var c2 = Math.min(c, (r.height - footFor(r) - h) / NY); if (hud(c2 * NX) === h) return c2; h = hud(c2 * NX); }   // (10: the window's 4 px and the gold edge's 6 under the board)
        return Math.min(c, (r.height - footFor(r) - 68) / NY);
      };
      var cellFor = function (r) { return Math.max(24, Math.floor(VERT ? Math.min((r.width - 4) / NX, (r.height - 78) / NY) : swCell(r))); };
      CELL = SW ? cellFor(rr0)
        : embed ? Math.max(24, Math.floor(Math.min(rr0.width - 14, rr0.height - 52) / N))
        : Math.max(36, Math.min(80, Math.floor(Math.min(rr0.width - 60, rr0.height - 236) / N)));
      var size = NX * CELL, sizeH = NY * CELL;
      var BTNS = '<button type="button" class="pc98-btn" data-c="new">Jauna spēle</button><button type="button" class="pc98-btn" data-c="table">Dienas tabula</button><button type="button" class="pc98-btn" data-c="help">Kā spēlēt?</button><button type="button" class="pc98-btn pc98-mbtn" data-c="music" title="Mūzika">♪</button>';
      var STAT = '<span class="pc98-crule"></span><span class="pc98-week" title="Šīs nedēļas zvaigznes"></span><span>Rekords šodien: <b class="pc98-best">0</b></span>';
      var ICON = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; };
      var w = SW ? win('candy', 'Konfektes', 'candy',
        '<div class="pc98-candy sw-candy"><aside class="sw-side">'
        + '<div class="sw-lvpill" title="Līmenis"><small>Līmenis</small><b class="sw-lvn">1</b></div>'
        + '<b class="pc98-lvl sw-title">Līmenis 1</b>'
        + '<div class="sw-path" aria-label="Līmeņi"></div>'
        + '<div class="sw-moves" title="Atlikušie gājieni"><svg class="sw-flower" viewBox="0 0 100 100" aria-hidden="true"><use href="#rg-flower"/></svg><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/><circle class="sw-ring" cx="50" cy="50" r="44"/></svg>'
        + '<span><b class="pc98-moves">' + MOVES + '</b><small>gājieni</small></span></div>'
        + '<div class="sw-prog" title="Punkti: trīs zvaigznes"><span><small>Punkti</small><b class="pc98-score">0</b><em class="sw-st">' + [0, 1, 2].map(function () { return '<i><svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16 2 20.1 11.1 30 12.1 22.6 18.9 24.7 29 16 24 7.3 29 9.4 18.9 2 12.1 11.9 11.1Z"/></svg></i>'; }).join('') + '</em></span>'
        + '<div class="pc98-stars"><i class="pc98-sfill"></i><b data-s="0">★</b><b data-s="1">★</b><b data-s="2">★</b></div></div>'
        + '<div class="sw-goals"><div class="pc98-goal" title="Mērķis: savāc šīs"><i class="pc98-gico"></i><b class="pc98-gnum">0/0</b></div>'
        + '<div class="pc98-jelly" title="Želeja: saliec konfektes virs tās"><i class="pc98-jico"></i><b class="pc98-jnum">0</b></div>'
        + '<div class="sw-icechip" title="Ledus kubi: saliec konfektes blakus tiem"><i class="sw-iico"></i><b class="sw-inum">0</b></div></div>'
        + '<p class="sw-rank"></p><ol class="sw-top"></ol><p class="sw-streak" hidden></p>'
        + '<div class="sw-boost" hidden></div>'
        + '<div class="sw-btns"><button type="button" class="pc98-btn" data-c="new" hidden></button>'
        + '<button type="button" class="pc98-btn" data-c="boost" title="Palīgi" aria-label="Palīgi"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#rg-lolly"/></svg><em class="sw-badge"></em></button>'
        + '<button type="button" class="pc98-btn" data-c="table" title="Rekordi" aria-label="Rekordi"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#rg-stats"/></svg></button>'
        + '<button type="button" class="pc98-btn" data-c="snd" title="Skaņa" aria-label="Skaņa" aria-pressed="' + !sfxOff + '">' + sndIco() + '</button>'
        + '<button type="button" class="pc98-btn" data-c="who" title="Kas spēlē?" aria-label="Kas spēlē?"><i class="sw-ava"></i></button>'
        + '<button type="button" class="pc98-btn" data-c="help" hidden></button><button type="button" class="pc98-btn pc98-mbtn" data-c="music" hidden></button></div>'
        + '<div class="pc98-cstat" hidden>' + STAT + '</div></aside>'
        + '<div class="pc98-well"><canvas class="pc98-board" width="' + size + '" height="' + sizeH + '"></canvas></div></div>',
        SW ? swWinW(size, rr0) : size + 4, 0, 0)
      : win('candy', 'Konfektes 98', 'candy',
        '<div class="pc98-candy"><div class="pc98-cbar"><span>' + (opts.endless ? '<em class="pc98-lvl" style="font-style:normal">Līmenis 1</em>' : 'Punkti') + ' <b class="pc98-score">0</b></span><span>Gājieni <b class="pc98-moves">' + MOVES + '</b></span>'
        + '<span class="pc98-goal" title="Dienas mērķis"><i class="pc98-gico"></i><b class="pc98-gnum">0/0</b></span><span class="pc98-jelly" title="Želeja"><i class="pc98-jico"></i><b class="pc98-jnum">0</b></span></div>'
        + '<div class="pc98-stars"><i class="pc98-sfill"></i><b data-s="0">★</b><b data-s="1">★</b><b data-s="2">★</b></div>'
        + '<div class="pc98-well"><canvas class="pc98-board" width="' + size + '" height="' + sizeH + '"></canvas></div>'
        + '<div class="pc98-cfoot">' + BTNS + '</div><div class="pc98-cstat">' + STAT + '</div></div>',
        size + 34, Math.max(100, (rr0.width - size - 34) / 2), Math.max(6, (rr0.height - size - 216) / 2));
      if (SW && !document.getElementById('rg-arcade')) document.body.insertAdjacentHTML('afterbegin', '<svg id="rg-arcade" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true"><defs><linearGradient id=\'rg-aqua\' x2=\'.2\' y2=\'1\' gradientUnits=\'objectBoundingBox\'><stop stop-color=\'#B9FFF4\'/><stop offset=\'.31\' stop-color=\'#39E1E5\'/><stop offset=\'1\' stop-color=\'#068CB9\'/></linearGradient><linearGradient id=\'rg-pink\' x2=\'.2\' y2=\'1\' gradientUnits=\'objectBoundingBox\'><stop stop-color=\'#FFCCF0\'/><stop offset=\'.34\' stop-color=\'#FF69C3\'/><stop offset=\'1\' stop-color=\'#DA247C\'/></linearGradient><linearGradient id=\'rg-gold\' x2=\'.2\' y2=\'1\' gradientUnits=\'objectBoundingBox\'><stop stop-color=\'#FFF4AE\'/><stop offset=\'.42\' stop-color=\'#FFD55B\'/><stop offset=\'1\' stop-color=\'#EFA531\'/></linearGradient><linearGradient id=\'rg-plum\' x2=\'.2\' y2=\'1\' gradientUnits=\'objectBoundingBox\'><stop stop-color=\'#5835A1\'/><stop offset=\'1\' stop-color=\'#26134C\'/></linearGradient><pattern id=\'rg-dither\' width=\'4\' height=\'4\' patternUnits=\'userSpaceOnUse\'><path d=\'M0 0h1v1H0zM2 2h1v1H2z\' fill=\'currentColor\' opacity=\'.25\'/></pattern><symbol id=\'rg-flower\' viewBox=\'0 0 100 100\'><path d=\'M50 5C60 5 64 15 70 18C78 20 88 16 93 25C98 34 91 41 92 47C92 54 100 61 94 70C89 79 80 75 73 80C66 85 65 95 55 96C45 97 41 89 34 86C27 82 16 86 10 78C4 69 11 62 10 54C9 47 1 42 6 33C11 24 21 27 28 23C35 19 39 5 50 5Z\' fill=\'url(#rg-aqua)\' stroke=\'#AFFCF2\' stroke-width=\'2\'/><path d=\'M17 34C22 28 31 32 39 23C43 17 47 13 51 13\' fill=\'none\' stroke=\'#DAFFF9\' stroke-width=\'2.5\' stroke-linecap=\'round\' opacity=\'.85\'/></symbol><symbol id=\'rg-star\' viewBox=\'0 0 32 32\'><path d=\'M16 2 20.1 11.1 30 12.1 22.6 18.9 24.7 29 16 24 7.3 29 9.4 18.9 2 12.1 11.9 11.1Z\' fill=\'currentColor\' stroke=\'#8D5420\' stroke-width=\'1.5\' stroke-linejoin=\'round\'/></symbol><symbol id=\'rg-restart\' viewBox=\'0 0 24 24\'><path d=\'M20 4v6h-6M20 10A8 8 0 1 0 20 15\' fill=\'none\' stroke=\'currentColor\' stroke-width=\'2.7\' stroke-linecap=\'round\' stroke-linejoin=\'round\'/></symbol><symbol id=\'rg-stats\' viewBox=\'0 0 24 24\'><path d=\'M3 20h18\' fill=\'none\' stroke=\'currentColor\' stroke-width=\'2\' stroke-linecap=\'round\'/><rect x=\'4\' y=\'11\' width=\'4\' height=\'7\' rx=\'1\' fill=\'currentColor\'/><rect x=\'10\' y=\'3\' width=\'4\' height=\'15\' rx=\'1\' fill=\'currentColor\'/><rect x=\'16\' y=\'8\' width=\'4\' height=\'10\' rx=\'1\' fill=\'currentColor\'/></symbol><symbol id=\'rg-lolly\' viewBox=\'0 0 24 24\'><path d=\'M12 15.5v7\' stroke=\'#2bbfae\' stroke-width=\'2.6\' stroke-linecap=\'round\'/><circle cx=\'12\' cy=\'9\' r=\'7.4\' fill=\'#ff4f93\' stroke=\'#c2306a\' stroke-width=\'1\'/><path d=\'M12 9.2a1.4 1.4 0 0 1-1.4-1.4 2.6 2.6 0 0 1 2.8-2.6 3.9 3.9 0 0 1 3.7 4.1 5.2 5.2 0 0 1-5.4 5 6.4 6.4 0 0 1-6.2-6.6\' fill=\'none\' stroke=\'#fff\' stroke-width=\'1.7\' stroke-linecap=\'round\'/></symbol><symbol id=\'rg-xray\' viewBox=\'0 0 24 24\'><rect x=\'3\' y=\'7\' width=\'18\' height=\'10\' rx=\'5\' fill=\'currentColor\'/><path d=\'M7 7l-2 10M11 7l-2 10M15 7l-2 10M19 7l-2 10\' stroke=\'#fff\' stroke-opacity=\'.6\' stroke-width=\'1.6\'/></symbol><symbol id=\'rg-hand\' viewBox=\'0 0 24 24\'><path d=\'M8 11V5a1.5 1.5 0 0 1 3 0v5V3.5a1.5 1.5 0 0 1 3 0V10V5a1.5 1.5 0 0 1 3 0v6.5V8a1.5 1.5 0 0 1 3 0v6c0 4.4-3 8-7.5 8-3 0-4.6-1.4-6.2-3.6L3.6 14.2a1.6 1.6 0 0 1 2.6-1.9Z\' fill=\'currentColor\'/></symbol><symbol id=\'rg-spark\' viewBox=\'0 0 24 24\'><path d=\'M9 2h6v7h7v6h-7v7H9v-7H2V9h7Z\' fill=\'currentColor\'/></symbol><symbol id=\'rg-twinkle\' viewBox=\'0 0 40 40\'><path d=\'M20 0Q22 17 40 20Q22 23 20 40Q18 23 0 20Q18 17 20 0Z\' fill=\'currentColor\'/></symbol><symbol id=\'rg-combo\' viewBox=\'0 0 240 80\'><path d=\'M15 6H225V12H233V20H239V62H231V70H223V77H15V71H7V63H1V20H9V12H15Z\' fill=\'#35174F\'/><path d=\'M15 1H225V7H233V15H239V57H231V65H223V72H15V66H7V58H1V15H9V7H15Z\' fill=\'#74E9D4\' stroke=\'#251344\' stroke-width=\'2\'/><path d=\'M19 7H219V13H227V20H231V53H223V61H15V54H9V20H15Z\' fill=\'#FFF0AA\' stroke=\'#251344\' stroke-width=\'2\'/><path d=\'M15 56H225V61H219V67H21V62H15Z\' fill=\'url(#rg-dither)\' color=\'#AD2277\'/></symbol><symbol id=\'rg-wave\' viewBox=\'0 0 320 80\'><path d=\'M8 64Q82 1 153 40T312 12\' fill=\'none\' stroke=\'#F85AB7\' stroke-width=\'12\' stroke-linecap=\'round\' opacity=\'.8\'/><path d=\'M8 64Q82 1 153 40T312 12\' fill=\'none\' stroke=\'#FFF2AD\' stroke-width=\'4\' stroke-linecap=\'round\'/></symbol></defs></svg>');   // the RG Match-3 spec's own symbols (RG-Match3-SVG-preview.svg), once
      if (SW) { w.el.classList.add('sw-win'); w.el.style.setProperty('--sw-side', (SIDE - 10) + 'px'); w.el.querySelector('.sw-candy').classList.add('sw-hud'); w.el.style.setProperty('--sw-cell', CELL + 'px'); w.el.style.setProperty('--sw-n', NX); w.el.style.setProperty('--sw-fw', fwFor(rr0) + 'px'); }
      // SW: the box the game sits in grows with the walls making room: the board is laid out again for it
      // (the cells are counted in CELL, so nothing else moves)
      if (SW) w.refit = function () {
        var rr = root.getBoundingClientRect(); if (!rr.height) return;
        SIDE = sideFor(rr.height); w.el.style.setProperty('--sw-side', (SIDE - 10) + 'px'); w.el.style.setProperty('--sw-fw', fwFor(rr) + 'px');
        var c2 = cellFor(rr); if (c2 === CELL) { w.el.style.width = swWinW(size, rr) + 'px'; return; }   // the box may have settled wider: the window follows it
        CELL = c2; size = NX * CELL; sizeH = NY * CELL; cv.width = size * K; cv.height = sizeH * K; if (SW) { cv.style.width = size + 'px'; cv.style.height = sizeH + 'px'; cv.parentNode.style.width = size + 'px'; } w.el.style.width = (SW ? swWinW(size, rr) : size + 4) + 'px'; w.el.style.setProperty('--sw-cell', CELL + 'px'); draw(); if (SW) paintRing();
      };
      // drawn at two or three times the cell's size and scaled down by the page: sharp pieces on any screen
      // SW: drawn at the screen's own density (1 on the work PCs: a quarter of the pixels of 2, no lag)
      var K = SW ? Math.min(2, Math.max(1, window.devicePixelRatio || 1)) : (window.devicePixelRatio || 1) > 1.5 ? 3 : 2;
      var cv = w.el.querySelector('.pc98-board'); cv.width = size * K; cv.height = sizeH * K; cv.style.imageRendering = 'auto';
      if (SW) { cv.style.width = size + 'px'; cv.style.height = sizeH + 'px'; cv.parentNode.style.width = size + 'px'; cv.parentNode.style.margin = '0 auto'; }   // its own size, never the window's (a wider HUD stretched it: blurred, skewed); the well (and the gold edge on it) the board's
      var g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
      // Effects quality, adapted to the frames the computer really makes (with hysteresis): 2 full, 1 fewer particles,
      // 0 few and drawn at 30 fps while only effects move. The game itself (layout, rules, tweens) is the same at all three.
      // tools/candy-sim.mjs sets window.__candySim before the game loads: every tween ends at once, nothing is drawn
      var SIM = !!window.__candySim, FF = false, rushStep = null;   // FF: the window is closing, what is in motion is finished at once (finishNow)
      var RM = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);   // reduced motion: no particles, no confetti, no shaking
      var Q = 1, qFix = false, QCAP = [24, 48, 96], QMUL = [0.35, 0.65, 1], qEma = 0, qBad = 0, qGood = 0, qOdd = false, qHalf = false, pool = [];
      var G = {}, anim = [], fx = { parts: [], floats: [], beams: [], rings: [], bubbles: [], blooms: [], pix: [], chunks: [], cracks: [], fly: [], stamp: null, flash: 0, shake: 0, word: null, stopUntil: 0 }, raf = 0, busy = false, sel = null, drag = null, hov = null;
      // Soda Saga visual state & world themes (kept outside G so colleague saves & PRNG stay 100% deterministic)
      var sodaVis = 0, sodaWave = 0, sodaBubs = [], curTheme = 'classic';
      var THEME_PAL = {
        classic: { bg0: '#5e1639', bg1: '#541433', bg2: '#4a102e', a1: 'rgba(255, 170, 190, 0.20)', a0: 'rgba(255, 150, 180, 0.13)', f0: '#FFB8E0', f1: '#E6469A', f2: '#9E1862', fs: '#4A0830' },
        soda:    { bg0: '#3d3266', bg1: '#352b5c', bg2: '#2d2450', a1: 'rgba(214, 200, 255, 0.15)', a0: 'rgba(200, 186, 255, 0.09)', f0: '#F2B8FF', f1: '#B646E8', f2: '#6816A8', fs: '#2E0852' },
        mint:    { bg0: '#27507a', bg1: '#22476e', bg2: '#1d3d61', a1: 'rgba(180, 230, 255, 0.16)', a0: 'rgba(170, 222, 255, 0.10)', f0: '#B0F8FF', f1: '#28C0E4', f2: '#0B6EA8', fs: '#063258' },
        ice:     { bg0: '#31547f', bg1: '#2b4b73', bg2: '#254166', a1: 'rgba(214, 240, 255, 0.17)', a0: 'rgba(204, 234, 255, 0.10)', f0: '#ECFAFF', f1: '#72C8F6', f2: '#2B78C4', fs: '#0C3466' },
        berry:   { bg0: '#58264a', bg1: '#4e2042', bg2: '#441b3a', a1: 'rgba(255, 200, 214, 0.17)', a0: 'rgba(255, 190, 208, 0.10)', f0: '#FFD8BE', f1: '#F46E98', f2: '#A82658', fs: '#4A0C28' }
      };
      var THEME_ROT = ['classic', 'ice', 'soda', 'mint', 'berry'];
      function themeFor(d, lv) {
        if (d) {
          if (d.theme && THEME_PAL[d.theme]) return d.theme;
          if (d.soda) return 'soda';
          if (d.stream) return 'mint';
          if (d.goals && (d.goals.indexOf('glaze') >= 0 || d.goals.indexOf('bubbles') >= 0)) return 'berry';
          if (d.goals && (d.goals.indexOf('ice') >= 0 || d.goals.indexOf('jelly') >= 0)) return 'ice';
        }
        return THEME_ROT[Math.floor((Math.max(1, lv || 1) - 1) / 3) % THEME_ROT.length];
      }
      function applyTheme() {
        if (!SW) return;
        curTheme = themeFor(G.def, G.level);
        var host = w.el.querySelector('.sw-candy');
        if (host) host.dataset.theme = curTheme;
        paintFrame();
      }
      function sodaStart(d) { return SW && d && d.soda ? d.soda : 0; }
      function sodaReset() {
        sodaVis = SW ? (G.soda || 0) : 0; sodaWave = 0; sodaBubs = [];
        if (!SW || !sodaVis) return;
        for (var bi = 0; bi < 20; bi++) sodaBubs.push({ x: Math.random() * size, y: sizeH - Math.random() * Math.max(CELL, sodaVis * CELL), r: 1.8 + Math.random() * 4.2, vy: 14 + Math.random() * 24, ph: Math.random() * 6.28 });
      }
      function bottlesOn() { var n = 0; if (!G.board) return 0; for (var y = 0; y < NY; y++) for (var x = 0; x < NX; x++) if (G.board[y][x] && G.board[y][x].bottle) n++; return n; }
      function seedBottles() {
        if (!SW || SIM || !G.board || !(G.soda > 0)) return;
        var byT = {}, any = [], want = G.bottlesNeed ? Math.min(4, G.bottlesNeed) : 3;
        for (var y = 1; y < NY - 1; y++) for (var x = 0; x < NX; x++) {
          var c = G.board[y][x];
          if (!c || c.t < 0 || c.s || c.lock || c.glaze || c.timer || c.bottle) continue;
          (byT[c.t] = byT[c.t] || []).push(c);
          if (c.t >= 18 && c.t <= 20) any.push(c);
        }
        // pick only monster colors (green 18, orange 19, red 20) so every bottle uses the 3D glass bottle sprites
        var picked = 0, order = [18, 19, 20, 18, 19, 20];
        for (var i = 0; i < order.length && picked < want; i++) {
          var list = (byT[order[i]] || []).filter(function (q) { return !q.bottle; });
          if (!list.length) continue;
          list[(G.rnd() * list.length) | 0].bottle = true;
          picked++;
        }
        while (picked < want && any.length) {
          var cand = any.splice((G.rnd() * any.length) | 0, 1)[0];
          if (!cand.bottle) { cand.bottle = true; picked++; }
        }
      }
      var hint = null, hintAt = 0, idleAt = performance.now(), swapOff = null, overEl = null;
      function sheetUp() { return !!(overEl && overEl.isConnected && !overEl.classList.contains('is-out')); }   // a card over the board: no hint is due under it
      var best = 0; try { var b0 = JSON.parse(localStorage.getItem(BEST_KEY) || '{}'); best = b0.day === today ? b0.score : 0; } catch (_e) {}
      w.el.querySelector('.pc98-best').textContent = best;
      function newGame() {
        if (SW && HQ) { newLevel(); if (w.refit) w.refit(); return; }
        // the day's board for everyone in the gallery's game; with levels every game is a new one
        var r = rng(opts.endless ? (Math.random() * 4294967296) >>> 0 : seedOf('candy:' + today));
        var rule = CANDY_RULES[new Date(today + 'T12:00:00Z').getUTCDay()], rx = rule[2];
        var lv = opts.endless ? Math.max(1, levelsBest().level) : 1;
        G = { rnd: r, board: [], score: 0, moves: opts.endless ? (lv >= 7 ? LV_MOVES - 2 : LV_MOVES) : rx.moves || MOVES, over: false, chain: 0, goal: { t: 0, need: 24, got: 0, done: false }, stars: 0, rule: rx,
          set: [0, 1, 2, 3, 4, 5], extra: -1, level: lv, lvFrom: 0, lvNeed: lvNeed(lv) };
        if (lv > 1) G.goal.need = Math.min(40, 20 + 2 * lv);
        if (HQ && SW) { var ss = sweetSet(r, lv); G.set = ss.set; G.extra = ss.extra; if (lv >= 4 && G.extra >= 0) G.set.push(G.extra); }
        else if (HQ) { var must = (r() * 3) | 0; PAIR.forEach(function (pr, i) { G.set[pr[0]] = pr[i === must || r() < 0.5 ? 1 : 0]; }); G.extra = r() < 0.5 ? 6 : 10; if (lv >= 4) G.set.push(G.extra); }
        var old = w.el.querySelector('.pc98-over'); if (old) old.remove();
        w.el.querySelector('.pc98-crule').textContent = rule[0] + ': ' + rule[1];
        // the day's jelly: a mirrored patch under the pieces; matching on it clears it (+2000 for all)
        var jr = rng(seedOf('jelly:' + today)); G.jelly = []; G.jCrack = []; G.jellyLeft = 0; G.jellyDone = false;
        for (var jy = 0; jy < NY; jy++) { G.jelly.push([]); G.jCrack.push([]); for (var jx = 0; jx < NX; jx++) { G.jelly[jy].push(0); G.jCrack[jy].push(0); } }
        for (jy = 1; jy < NY - 1; jy++) for (jx = 0; jx < NX / 2; jx++) if (jr() < (jy > 2 && jy < 6 ? 0.55 : 0.25) * (rx.jelly || 1)) { G.jelly[jy][jx] = G.jelly[jy][NX - 1 - jx] = 1; }
        G.jelly.forEach(function (row) { row.forEach(function (v) { G.jellyLeft += v; }); });
        G.jellyTotal = G.jellyLeft; G.soda = sodaStart(null);
        for (var y = 0; y < NY; y++) { G.board.push([]); for (var x = 0; x < NX; x++) G.board[y].push(fresh(x, y, true)); }
        if (!hasMove()) shuffle();
        if (SW) { seedBottles(); sodaReset(); }
        // the goal: the day's rule, else the piece the board has least of (so it takes aiming)
        if (rx.goal != null) G.goal.t = G.set[rx.goal];
        else { var cnt = PCOL.map(function (_, t) { return G.set.indexOf(t) < 0 ? 1e9 : 0; }); G.board.forEach(function (row) { row.forEach(function (c) { if (c.t >= 0) cnt[c.t]++; }); }); G.goal.t = cnt.indexOf(Math.min.apply(null, cnt)); }
        paintWeek();
        fx.parts = []; fx.floats = []; fx.beams = []; fx.rings = []; fx.bubbles = []; fx.blooms = []; fx.pix = []; fx.chunks = []; fx.cracks = []; fx.fly = []; fx.stamp = null; fx.word = null; hint = null; idleAt = performance.now();
        goalIcon();
        paintBar(); draw();
        if (SW) { paintPath(); var sn = streak(), se = w.el.querySelector('.sw-streak'); se.hidden = sn < 2; se.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 5 5.5 5 11a5 5 0 0 1-10 0c0-2.5 1.2-4 2.5-5 .2 2 1 3 2 3.5C11 9 11 5 12 2z"/></svg><b>' + sn + '</b> dienas pēc kārtas'; }
      }
      function art(t) { return t === 14 && C3 && C3.berry ? c3Fit('berry') : C2 && C2['p' + t] ? c2Fit('p' + t) : PIECES[t]; }   // the menu's own pictures for the drinks, always
      function goalIcon() { w.el.querySelector('.pc98-gico').style.backgroundImage = 'url(' + art(G.goal.t).toDataURL() + ')'; }
      // the next piece from the board's own seeded random, by the weights if the level has them (G.wt, one per kind;
      // the same for everyone who plays that board: never changed by how the player is doing)
      function pickT() {
        if (!G.wt) return G.set[(G.rnd() * G.set.length) | 0];
        var sum = 0, i, r; for (i = 0; i < G.set.length; i++) sum += G.wt[i];
        r = G.rnd() * sum; for (i = 0; i < G.set.length; i++) { r -= G.wt[i]; if (r < 0) return G.set[i]; }
        return G.set[G.set.length - 1];
      }
      function fresh(x, y, noMatch) {
        var t, guard = 0;
        do { t = pickT(); guard++; } while (noMatch && guard < 20 && ((x >= 2 && G.board[y][x - 1].t === t && G.board[y][x - 2].t === t) || (y >= 2 && G.board[y - 1][x].t === t && G.board[y - 2][x].t === t)));
        var c = { t: t, s: '', dy: 0, k: 1, a: 1, sq: 0 };
        if (G.def && !noMatch) {
          if (G.beanSpawn > 0 && beansOn() < 2 && G.rnd() < 0.14) { G.beanSpawn--; return { t: BEAN, s: '', dy: 0, k: 1, a: 1, sq: 0 }; }
          if (G.timerSpawn > 0 && G.rnd() < 0.05) { G.timerSpawn--; c.timer = G.def.timer || 12; }
        }
        if (!noMatch && G.rnd() < 0.022 * ((G.rule && G.rule.gold) || 1)) c.gold = true;   // now and then a golden cup (+2 moves)
        if (SW && !SIM && !noMatch && !c.timer && G.soda > 0 && G.soda < NY) {
          var maxBot = G.bottlesNeed ? Math.min(3, Math.max(1, G.bottlesNeed - (G.bottlesGot || 0))) : 2;
          var botCh = G.bottlesNeed ? 0.14 : 0.085;
          if (bottlesOn() < maxBot && ((t >= 18 && t <= 20) || G.set.indexOf(18) < 0) && G.rnd() < botCh) c.bottle = true;
        }
        return c;
      }
      function paintBar() {
        w.el.querySelector('.pc98-score').textContent = G.score;
        var mv = w.el.querySelector('.pc98-moves'); mv.textContent = G.moves; mv.classList.toggle('is-low', G.moves <= 5);
        if (G.def) { paintLevelBar(); return; }
        if (opts.endless) {   // points shown as this level's: "350 / 1200"
          w.el.querySelector('.pc98-lvl').textContent = 'Līmenis ' + G.level;
          w.el.querySelector('.pc98-score').textContent = SW ? Math.max(0, G.score - G.lvFrom) + ' / ' + G.lvNeed : (G.score - G.lvFrom) + '/' + G.lvNeed;
          if (SW) {   // the ring round the moves empties as they are spent
            if (!G.mMax || G.moves > G.mMax) G.mMax = G.moves;
            var ring = w.el.querySelector('.sw-ring'); ring.style.strokeDashoffset = (276.5 * (1 - G.moves / G.mMax)).toFixed(1);
            w.el.querySelector('.sw-moves').classList.toggle('is-low', G.moves <= 5);
          }
          var frac = Math.min(1, (G.score - G.lvFrom) / G.lvNeed);
          w.el.querySelector('.pc98-sfill').style.width = frac * 100 + '%';
          if (SW) w.el.querySelectorAll('.pc98-stars b').forEach(function (b, i) { b.classList.toggle('is-on', frac >= [0.33, 0.66, 1][i]); });
        }
        w.el.querySelector('.pc98-gnum').textContent = Math.min(G.goal.got, G.goal.need) + '/' + G.goal.need;
        w.el.querySelector('.pc98-goal').classList.toggle('is-done', G.goal.done);
        w.el.querySelector('.pc98-jnum').textContent = G.jellyLeft;
        w.el.querySelector('.pc98-jelly').classList.toggle('is-done', G.jellyDone);
        // three stars, as Candy Crush: 1500, 3000, 5000
        if (opts.endless) return;
        var STAR = [1500, 3000, 5000], got = STAR.filter(function (v) { return G.score >= v; }).length;
        w.el.querySelector('.pc98-sfill').style.width = Math.min(100, G.score / STAR[2] * 100) + '%';
        w.el.querySelectorAll('.pc98-stars b').forEach(function (b, i) { b.classList.toggle('is-on', i < got); });
        if (got > G.stars) { G.stars = got; snd('star', got - 1); saveWeek(got); }
      }
      function paintLevelBar() {
        var q = function (s2) { return w.el.querySelector(s2); }, d = G.def, has = function (k) { return d.goals.indexOf(k) >= 0; };
        q('.sw-lvn').textContent = G.daily ? 'mīkla' : G.level; q('.sw-lvpill small').textContent = G.daily ? 'Dienas' : 'Līmenis'; q('.pc98-lvl').textContent = G.daily ? 'Dienas mīkla' : 'Līmenis ' + G.level;
        q('.pc98-score').textContent = G.score;
        var stars = G.starAt.filter(function (v) { return G.score >= v; }).length;
        w.el.querySelectorAll('.sw-st i').forEach(function (b, i) { b.classList.toggle('on', i < stars); });
        if (stars > G.stars) { G.stars = stars; snd('star', stars - 1); }
        q('.pc98-sfill').style.width = Math.min(100, G.score / G.starAt[2] * 100) + '%';
        paintRing();
        var bar = q('.pc98-stars'); bar.style.setProperty('--s1', G.starAt[0] / G.starAt[2] * 100 + '%'); bar.style.setProperty('--s2', G.starAt[1] / G.starAt[2] * 100 + '%');   // the first two stars' marks
        if (!G.mMax || G.moves > G.mMax) G.mMax = G.moves;
        q('.sw-ring').style.strokeDashoffset = (276.5 * (1 - G.moves / G.mMax)).toFixed(1);
        q('.sw-moves').classList.toggle('is-low', G.moves <= 5);
        var chips = w.el.querySelectorAll('.sw-chip'), multi = chips.length > 1;
        chips.forEach(function (e) {
          var k = e.dataset.k, n = Math.max(0, leftOf(k)), fr = !multi && goalFrac(k);
          e.querySelector('b').textContent = fr ? fr[0] + '/' + fr[1] : n;
          e.classList.toggle('is-done', !n);
        });
      }
      // the week: seven boxes, Monday first, each with the stars that day earned on this computer
      function weekStore() { try { return JSON.parse(localStorage.getItem(CANDY_WEEK_KEY) || '{}') || {}; } catch (_e) { return {}; } }
      function saveWeek(n) { var st = weekStore(); if ((st[today] || 0) >= n) return; st[today] = n; var keys = Object.keys(st).sort(); while (keys.length > 21) delete st[keys.shift()]; try { localStorage.setItem(CANDY_WEEK_KEY, JSON.stringify(st)); } catch (_e) {} paintWeek(); }
      function paintWeek() {
        var st = weekStore(), d = new Date(today + 'T12:00:00Z'), dow = (d.getUTCDay() + 6) % 7, html = '', L = ['P', 'O', 'T', 'C', 'P', 'S', 'S'];
        d.setUTCDate(d.getUTCDate() - dow);
        for (var i = 0; i < 7; i++) { var key = d.toISOString().slice(0, 10), n = st[key] || 0; html += '<i data-n="' + n + '"' + (i === dow ? ' class="is-today"' : '') + '><b>' + L[i] + '</b>' + '★★★'.slice(0, n) + '</i>'; d.setUTCDate(d.getUTCDate() + 1); }
        w.el.querySelector('.pc98-week').innerHTML = html;
      }
      var at = function (x, y) { return x >= 0 && y >= 0 && x < NX && y < NY ? G.board[y][x] : null; };
      function runs() {
        var out = [];
        for (var y = 0; y < NY; y++) for (var x = 0; x < NX;) { var t = G.board[y][x].t, e = x + 1; while (t >= 0 && e < NX && G.board[y][e].t === t) e++; if (t >= 0 && e - x >= 3) out.push({ t: t, dir: 'h', cells: seq(x, e).map(function (i) { return [i, y]; }) }); x = e; }
        for (x = 0; x < NX; x++) for (y = 0; y < NY;) { var t2 = G.board[y][x].t, e2 = y + 1; while (t2 >= 0 && e2 < NY && G.board[e2][x].t === t2) e2++; if (t2 >= 0 && e2 - y >= 3) out.push({ t: t2, dir: 'v', cells: seq(y, e2).map(function (i) { return [x, i]; }) }); y = e2; }
        return out;
      }
      function seq(a, b) { var r = []; for (var i = a; i < b; i++) r.push(i); return r; }
      function swapIn(x1, y1, x2, y2) { var t = G.board[y1][x1]; G.board[y1][x1] = G.board[y2][x2]; G.board[y2][x2] = t; }
      // SW levels' things on the board: an ice block (breaks from matches beside it, falls), a hole, a
      // chocolate square (stays, breaks from matches beside it, spreads when none broke), a coffee bean
      // (falls, leaves at the bottom), a King Monster bubble (stays buoyant, rises on matches below/beside it,
      // leaves at the top). A sweet may also be locked, glazed (sticky donut frosting), or carry a countdown.
      var ICE = -2, HOLE = -3, CHOC = -4, BEAN = -5, BUBBLE = -6;
      function fixed(c) { return !c || c.t === ICE || c.t === HOLE || c.t === CHOC || !!c.lock || !!c.glaze; }   // never swapped
      function stays(c) { return !!c && (c.t === HOLE || c.t === CHOC || c.t === BUBBLE || !!c.lock || !!c.glaze); }               // pieces fall past it
      function special(c) { return c && (c.s || c.t === -1); }
      // how good a swap is (for the hint): matched pieces, more for specials made or used
      function swapValue(x1, y1, x2, y2) {
        var A = G.board[y1][x1], B = G.board[y2][x2];
        if (fixed(A) || fixed(B)) return 0;
        if (special(A) && special(B)) return 60;
        if ((A.t === -1 && (B.t === BEAN || B.t === BUBBLE)) || (B.t === -1 && (A.t === BEAN || A.t === BUBBLE))) return 0;   // a colour bomb has nothing to take from a bean or bubble: the move would be wasted
        if (A.t === -1 || B.t === -1) return 40;
        swapIn(x1, y1, x2, y2);
        var rs = runs(), v = 0;
        rs.forEach(function (r) { v += r.cells.length + (r.cells.length >= 5 ? 20 : r.cells.length === 4 ? 8 : 0); });
        if (rs.length > 1) v += 6;
        // what the level asks counts too (the hint and tools/candy-sim.mjs): a countdown about to go off, chocolate,
        // ice, glaze, soda bottles, King bubble, locks, jelly under, the goal's own kind
        if (v && G.def) rs.forEach(function (r) { r.cells.forEach(function (q) {
          var c = G.board[q[1]][q[0]];
          if (c.timer) v += c.timer <= 3 ? 30 : 6;
          if (c.lock) v += 3;
          if (c.glaze) v += 4;
          if (c.bottle) v += 5;
          if (G.jelly[q[1]] && G.jelly[q[1]][q[0]]) v += 2;
          if (c.t === G.goal.t && !G.goal.done) v += 1;
          for (var by = q[1] - 1; by >= 0; by--) { var bc = G.board[by][q[0]]; if (bc && bc.t === BEAN) { v += 3; break; } if (bc && bc.t === BUBBLE && q[1] - by <= 2) { v += 6; break; } }
          [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var n = at(q[0] + d[0], q[1] + d[1]); if (!n) return; if (n.t === CHOC || n.t === ICE) v += n.t === CHOC ? 6 : 2; if (n.glaze) v += 4; if (n.t === BUBBLE) v += 5; });
        }); });
        swapIn(x1, y1, x2, y2);
        return v;
      }
      function bestMove() {
        var bestV = 0, mv = null;
        for (var y = 0; y < NY; y++) for (var x = 0; x < NX; x++) [[1, 0], [0, 1]].forEach(function (d) {
          var nx = x + d[0], ny = y + d[1]; if (nx >= NX || ny >= NY) return;
          var v = swapValue(x, y, nx, ny); if (v > bestV) { bestV = v; mv = [x, y, nx, ny]; }
        });
        return mv;
      }
      function hasMove() { return !!bestMove(); }
      function shuffle() {
        for (var round = 0; round < 40; round++) {
          var guard = 0;
          do {
            // only what can move: ice and holes keep their places
            var all = [], pos = []; G.board.forEach(function (r, y) { r.forEach(function (c, x) { if (!fixed(c)) { all.push(c); pos.push([x, y]); } }); });
            for (var i = all.length - 1; i > 0; i--) { var j = (G.rnd() * (i + 1)) | 0, tmp = all[i]; all[i] = all[j]; all[j] = tmp; }
            pos.forEach(function (q, k) { G.board[q[1]][q[0]] = all[k]; });
          } while ((runs().length || !hasMove()) && ++guard < 80);
          if (hasMove()) return;
          // Too few pieces can move for any deal to hold a move (tools/candy-scenarios.mjs: level 963, a diamond with 14
          // ice blocks and 8 locks, stood still from its first second): a lock opens, else an ice block melts, and the
          // pieces are dealt again. Never a board nobody can play.
          var freed = false, x2, y2, c2;
          for (y2 = 0; y2 < NY && !freed; y2++) for (x2 = 0; x2 < NX && !freed; x2++) { c2 = G.board[y2][x2]; if (c2 && c2.lock) { c2.lock = false; G.lockLeft = Math.max(0, G.lockLeft - 1); freed = true; } }
          for (y2 = 0; y2 < NY && !freed; y2++) for (x2 = 0; x2 < NX && !freed; x2++) { c2 = G.board[y2][x2]; if (c2 && c2.glaze) { c2.glaze = 0; G.glazeLeft = Math.max(0, (G.glazeLeft || 0) - 1); freed = true; } }
          for (y2 = 0; y2 < NY && !freed; y2++) for (x2 = 0; x2 < NX && !freed; x2++) { c2 = G.board[y2][x2]; if (c2 && c2.t === ICE) { G.board[y2][x2] = { t: G.set[(G.rnd() * G.set.length) | 0], s: '', dy: 0, k: 1, a: 1, sq: 0 }; G.iceLeft = Math.max(0, G.iceLeft - 1); freed = true; } }
          if (!freed) return;
        }
      }

      /* ── a move ── */
      function trySwap(x1, y1, x2, y2) {
        if (busy || G.over || G.moves <= 0) return;
        hint = null; idleAt = performance.now();
        var A = G.board[y1][x1], B = G.board[y2][x2];
        if (fixed(A) || fixed(B) || (A.t === -1 && (B.t === BEAN || B.t === BUBBLE)) || (B.t === -1 && (A.t === BEAN || A.t === BUBBLE))) { snd('no'); return; }   // ice, glaze and holes stay put; bomb with bean/bubble does nothing
        var combo = (special(A) && special(B)) || A.t === -1 || B.t === -1;
        swapIn(x1, y1, x2, y2);
        if (!combo && !runs().length) {                              // no match: they go there and come back
          swapIn(x1, y1, x2, y2); snd('no');
          var bo = { x1: x1, y1: y1, x2: x2, y2: y2, k: 0 }; busy = true;   // input locked while it bounces back
          tween(180, function (k) { bo.k = Math.sin(k * Math.PI) * 0.45; swapOff = bo; }, function () { if (swapOff === bo) swapOff = null; busy = false; });
          return;
        }
        G.moves--; G.chain = 0; G.chocHit = false; G.streamDone = false; paintBar(); busy = true;
        pixelTada((x1 + x2) / 2, (y1 + y2) / 2);
        var so = swapOff = { x1: x2, y1: y2, x2: x1, y2: y1, k: 1 };
        if (SW && navigator.vibrate) try { navigator.vibrate(8); } catch (_e) {}
        tween(SW ? 150 : 130, function (k) { so.k = SW ? 1 - swapEase(k) : 1 - k; swapOff = so; }, function () {
          if (swapOff === so) swapOff = null;
          if (SW) { var pa = G.board[y1][x1], pb = G.board[y2][x2]; [pa, pb].forEach(function (q) { if (q) q.sq = 0.7; }); tween(140, function (k) { [pa, pb].forEach(function (q) { if (q) q.sq = 0.7 * (1 - k); }); }, null); }
          if (combo) comboBlast(x2, y2, x1, y1); else resolve([x2, y2]);
        });
      }
      // two specials (or the bomb with anything) swapped: their combined effect at once
      function comboBlast(xa, ya, xb, yb) {
        var A = G.board[ya][xa], B = G.board[yb][xb], kill = [], fxs = [];
        G.score += 300; floatText((xa + xb) / 2, (ya + yb) / 2 - 0.6, 'Kombo +300', '#7ef0e6', 1.3);   // two specials together: the skill, paid
        var line = function (c) { return c && (c.s === 'h' || c.s === 'v'); };
        var addRow = function (y) { for (var x = 0; x < NX; x++) kill.push([x, y]); fxs.push({ beam: 'row', i: y }); };
        var addCol = function (x) { for (var y = 0; y < NY; y++) kill.push([x, y]); fxs.push({ beam: 'col', i: x }); };
        var box = function (cx, cy, r) { for (var y = cy - r; y <= cy + r; y++) for (var x = cx - r; x <= cx + r; x++) if (at(x, y)) kill.push([x, y]); fxs.push({ ring: [cx, cy, r] }); };
        G.chain = 1;
        if (!(A.t === -1 && B.t === -1)) sticker('IZCILI!', 'mint', true, false, (xa + xb) / 2, (ya + yb) / 2);   // two specials together
        waveAt((xa + xb) / 2, (ya + yb) / 2);
        if (A.t === -1 && B.t === -1) { for (var y = 0; y < NY; y++) for (var x = 0; x < NX; x++) kill.push([x, y]); fxs.push({ ring: [xa, ya, 8] }); if (SW) sticker('LEĢENDĀRI!', 'rose', true, false, xa, ya); else word(3); }
        else if (A.t === -1 || B.t === -1) {
          var bomb = A.t === -1 ? A : B, other = A.t === -1 ? B : A, col = other.t, bx = A.t === -1 ? xa : xb, by = A.t === -1 ? ya : yb;
          kill.push([bx, by]);
          for (var yy = 0; yy < NY; yy++) for (var xx = 0; xx < NX; xx++) {
            var c = G.board[yy][xx]; if (c.t !== col) continue;
            if (other.s && c !== other) c.s = other.s === 'w' ? 'w' : (G.rnd() < 0.5 ? 'h' : 'v');   // the bomb makes them all special first
            kill.push([xx, yy]); fxs.push({ zap: [bx, by, xx, yy] });
          }
          word(other.s ? 3 : 2);
        } else if (line(A) && line(B)) { addRow(ya); addCol(xa); word(2); }
        else if ((line(A) && B.s === 'w') || (line(B) && A.s === 'w')) { for (var d = -1; d <= 1; d++) { addRow(ya + d < 0 || ya + d >= NY ? ya : ya + d); addCol(xa + d < 0 || xa + d >= NX ? xa : xa + d); } word(3); }
        else if (A.s === 'w' && B.s === 'w') { box(xa, ya, 2); word(3); }
        else { resolve([xa, ya]); return; }
        A.spent = B.spent = true;                                    // their power is spent in the combo
        clearCells(kill, null, fxs, 'large', function () { resolve(null); });
      }
      // resolve until stable: find runs, make specials, clear (specials set each other off), fall, stream shift, again
      function resolve(made) {
        if (G.def && dropBeans(made)) return;
        if (G.def && liftBubbles(made)) return;
        var rs = runs();
        if (!rs.length) {
          if (SW && G.stream && !G.streamDone && !G.rushing && !(G.def && levelMet())) {
            G.streamDone = true;
            if (shiftStream(function () { resolve(null); })) return;
          }
          busy = false; afterMove(); saveRun(); return;
        }
        G.chain++;
        var kill = [], spawn = [], used = {};
        rs.forEach(function (r) { r.cells.forEach(function (c) { kill.push(c); }); });
        // L / T: a horizontal and a vertical run of one colour crossing → a coffee blast at the crossing
        rs.forEach(function (h) {
          if (h.dir !== 'h') return;
          rs.forEach(function (v) {
            if (v.dir !== 'v' || v.t !== h.t) return;
            var cross = h.cells.find(function (a) { return v.cells.some(function (b) { return a[0] === b[0] && a[1] === b[1]; }); });
            if (cross && !used[h.cells[0] + ''] && !used[v.cells[0] + '']) { used[h.cells[0] + ''] = used[v.cells[0] + ''] = 1; spawn.push({ at: cross, t: h.t, s: 'w' }); }
          });
        });
        rs.forEach(function (r) {
          if (used[r.cells[0] + ''] || r.cells.length < 4) return;
          var p = r.cells.find(function (c) { return made && c[0] === made[0] && c[1] === made[1]; }) || r.cells[(r.cells.length / 2) | 0];
          spawn.push({ at: p, t: r.cells.length >= 5 ? -1 : r.t, s: r.cells.length >= 5 ? 'b' : r.dir });
        });
        if (G.def && G.spNeed) G.spGot += spawn.length;
        if (SW) spawn.forEach(function (sp2) {
          if (sp2.s === 'h' || sp2.s === 'v') fx.beams.push({ kind: sp2.s === 'h' ? 'row' : 'col', i: sp2.s === 'h' ? sp2.at[1] : sp2.at[0], life: 1, soft: 1 });
          else if (sp2.s === 'b') { G.set.forEach(function (t) { burst(sp2.at[0], sp2.at[1], PCOL[t], 4, 0.45); }); waveAt(sp2.at[0], sp2.at[1]); }
        });
        var tier = spawn.length || G.chain >= 3 ? (spawn.some(function (s) { return s.s === 'b'; }) || G.chain >= 4 ? 'large' : 'medium') : G.chain >= 2 ? 'medium' : 'small';
        if (SW) {   // the sticker by the size of what happened, over the cleared cells; a plain three gets none
          var kx = 0, ky = 0; kill.forEach(function (c) { kx += c[0]; ky += c[1]; }); kx /= kill.length; ky /= kill.length;
          if (G.chain >= 5) sticker('LEĢENDĀRI!', 'rose', true, false, kx, ky);
          else if (G.chain >= 4) sticker('IZCILI!', 'mint', true, false, kx, ky);
          else if (G.chain === 3) sticker('COMBO ×3', 'sun', true, false, kx, ky);
          else if (G.chain === 2) sticker('COMBO ×2', 'sun', false, false, kx, ky);
          else if (spawn.some(function (q) { return q.s === 'b'; })) sticker('IZCILI!', 'mint', true, false, kx, ky);
          else if (spawn.length) sticker('SUPER!', 'mint', false, false, kx, ky);
        } else if (G.chain >= 3) word(Math.min(3, G.chain - 2));
        if (G.chain >= 2) {                                           // a cascade: "x2", "x3" stamped where it fell, rising in pitch
          var sx = 0, sy = 0; kill.forEach(function (c) { sx += c[0]; sy += c[1]; });
          if (!SW) fx.stamp = { t: 'x' + G.chain, x: (sx / kill.length + 0.5) * CELL, y: (sy / kill.length + 0.5) * CELL, life: 0.4 };
          if (SW) burst(sx / kill.length, sy / kill.length, '#ffe066', 6, 0.4);
          if (G.chain >= 3) { var cb = 100 * (G.chain - 2); G.score += cb; floatText(sx / kill.length, sy / kill.length + 0.6, 'Kaskāde +' + cb, '#ffe066', 1.1); }
          if (G.chain >= 3) fx.shake = Math.max(fx.shake, 0.45);
        }
        clearCells(kill, spawn, [], tier, function () { resolve(null); });
      }
      // clear these cells; a special among them goes off and takes its line / box / colour with it
      function clearCells(list, spawn, fxs, tier, done) {
        var seen = {}, cells = [], spawnAt = {}, goldGot = 0, iceHit = {}, glazeHit = {};
        (spawn || []).forEach(function (s) { spawnAt[s.at[0] + ',' + s.at[1]] = s; });
        function add(x, y) {
          var key = x + ',' + y, c = at(x, y); if (!c || seen[key] || c.t === HOLE || c.t === BEAN) return;
          if (c.t === BUBBLE) { c.lift = true; return; }
          if (c.t === ICE || c.t === CHOC) { iceHit[key] = [x, y]; return; }
          if (c.lock) { seen[key] = 1; c.lock = false; G.lockLeft--; lockBreak(x, y); return; }   // the lock goes, the sweet stays
          if (c.glaze) { seen[key] = 1; glazeHit[key] = [x, y]; return; }   // sticky donut glaze absorbs hit, piece stays
          seen[key] = 1;
          cells.push([x, y]);
          if (spawnAt[key] || c.spent) return;                       // a new special born here stays; a spent one does nothing more
          if (c.gold) goldGot++;
          if (c.s === 'h') { fxs.push({ beam: 'row', i: y }); for (var i = 0; i < NX; i++) add(i, y); tier = 'large'; }
          else if (c.s === 'v') { fxs.push({ beam: 'col', i: x }); for (var j = 0; j < NY; j++) add(x, j); tier = 'large'; }
          else if (c.s === 'w') { fxs.push({ ring: [x, y, 1] }); for (var yy = y - 1; yy <= y + 1; yy++) for (var xx = x - 1; xx <= x + 1; xx++) add(xx, yy); tier = 'large'; }
          else if (c.t === -1) {                                     // a bomb set off by others: the most common colour
            var count = PCOL.map(function () { return 0; }); G.board.forEach(function (r) { r.forEach(function (q) { if (q.t >= 0) count[q.t]++; }); });
            var col = count.indexOf(Math.max.apply(null, count));
            for (var by = 0; by < NY; by++) for (var bx = 0; bx < NX; bx++) if (G.board[by][bx].t === col) { fxs.push({ zap: [x, y, bx, by] }); add(bx, by); }
            tier = 'large';
          }
        }
        list.forEach(function (c) { add(c[0], c[1]); });
        var chain = Math.max(1, G.chain), gain = 0;
        // ice, chocolate, donut glaze & King bubble: adjacent matches damage blockers or lift the bubble
        cells.forEach(function (c) {
          [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
            var nx = c[0] + d[0], ny = c[1] + d[1], q = at(nx, ny);
            if (!q) return;
            if (q.t === ICE || q.t === CHOC) iceHit[nx + ',' + ny] = [nx, ny];
            if (q.glaze) glazeHit[nx + ',' + ny] = [nx, ny];
            if (q.t === BUBBLE) q.lift = true;
          });
          // match directly beneath a King Bubble (within 2 rows) also lifts it upward
          for (var uy = c[1] - 1; uy >= Math.max(0, c[1] - 2); uy--) { var ub = at(c[0], uy); if (ub && ub.t === BUBBLE) ub.lift = true; }
        });
        Object.keys(glazeHit).forEach(function (k) {
          var q = glazeHit[k], b = G.board[q[1]][q[0]];
          if (!b || !b.glaze) return;
          b.glaze--; gain += 45; glazeBreak(q[0], q[1]);
          if (b.glaze <= 0) { b.glaze = 0; G.glazeLeft = Math.max(0, (G.glazeLeft || 0) - 1); }
        });
        Object.keys(iceHit).forEach(function (k) {
          var q = iceHit[k], b = G.board[q[1]][q[0]];
          if (b.t === CHOC) { gain += 40; G.chocHit = true; chocBreak(q[0], q[1]); if (!seen[k]) { seen[k] = 1; cells.push(q); G.chocLeft--; } return; }
          b.ice--; gain += 40; iceCrack(q[0], q[1], b.ice <= 0);
          if (b.ice <= 0 && !seen[k]) { seen[k] = 1; cells.push(q); G.iceLeft--; }
        });
        var bottlesHit = [];
        cells.forEach(function (c) {
          if (G.jelly[c[1]][c[0]]) {
            if (G.jelly[c[1]][c[0]] === 2 && G.jCrack && G.jCrack[c[1]]) G.jCrack[c[1]][c[0]] = 1;
            G.jelly[c[1]][c[0]]--;
            if (!G.jelly[c[1]][c[0]]) { G.jellyLeft--; if (G.jCrack && G.jCrack[c[1]]) G.jCrack[c[1]][c[0]] = 0; }
            gain += 50; jellyBreak(c[0], c[1]);
          }
          var p = G.board[c[1]][c[0]];
          if (p && p.bottle) bottlesHit.push([c[0], c[1], p.t]);
          if (SW && G.soda > 0 && c[1] >= NY - G.soda) sodaSplash(c[0], c[1], '#ec68f8', 4);
          if (!spawnAt[c[0] + ',' + c[1]] && p.t === G.goal.t) { G.goal.got++; if (fx.fly.length < 4) fx.fly.push({ t: p.t, x: c[0], y: c[1], age: 0 }); }
          gain += 10 * chain;
        });
        if (bottlesHit.length) {
          bottlesHit.forEach(function (bh) {
            if (G.bottlesNeed) G.bottlesGot = (G.bottlesGot || 0) + 1;
            if (G.soda != null && G.soda < NY) {
              if (G.bottlesNeed && G.def && G.def.soda) G.soda = Math.min(NY, G.def.soda + (NY - G.def.soda) * Math.min(1, (G.bottlesGot || 0) / G.bottlesNeed));
              else G.soda = Math.min(NY, G.soda + 1);
            }
            gain += 100;
            sodaSplash(bh[0], bh[1], PCOL[bh[2]] || '#f062e8', 10);
            floatText(bh[0], bh[1] - 0.25, 'Soda ↑', '#ffb6fa', 1.25);
          });
          sodaWave = Math.min(1.6, sodaWave + 0.85);
          snd('special', 2, 0.72);
        }
        gain += (spawn || []).length * 60;
        G.score += gain;
        if (!G.goal.done && G.goal.got >= G.goal.need) { G.goal.done = true; G.score += 1000; floatText(NX / 2 - 0.5, NY / 2, '+1000', '#1db954', 1.8); snd('goal'); }
        if (!G.jellyDone && G.jellyLeft === 0) { G.jellyDone = true; G.score += 2000; floatText(NX / 2 - 0.5, NY / 2 + 1, '+2000', '#ff5fb0', 1.8); fx.word = { text: 'Visa želeja!', life: 1 }; snd('goal', 1); }
        if (goldGot) { G.moves += goldGot * 2; floatText(cells[0][0], cells[0][1], '+' + (goldGot * 2), '#ffcf3a', 1.5); snd('gold'); }
        paintBar();
        // the feedback, by tier
        var cx = 0, cy = 0; cells.forEach(function (c) { cx += c[0]; cy += c[1]; }); cx /= cells.length; cy /= cells.length;
        // every kind of piece cleared shows its own effect, large, in the middle of its pieces
        // (js/page/coffee-fx.js: the gorilla, the claws, the wings, the blast...); more than a plain
        // three also says the drink's line
        var byT = {};
        cells.forEach(function (c) { var q = G.board[c[1]][c[0]]; if (q && q.t >= 0) (byT[q.t] = byT[q.t] || []).push(c); });
        Object.keys(byT).slice(0, 3).forEach(function (t) { var cs = byT[t], m = cs[(cs.length / 2) | 0]; drinkFx(m[0], m[1], +t, tier !== 'small'); });
        cells.forEach(function (c) {
          var p = G.board[c[1]][c[0]];
          burst(c[0], c[1], p.t === -1 ? '#ffffff' : p.t < 0 ? '#d8f3ff' : PCOL[p.t], tier === 'small' ? 5 : tier === 'medium' ? 7 : 9, tier === 'small' ? 0.25 : tier === 'medium' ? 0.35 : 0.45);
          if (!SW) fx.bubbles.push({ x: c[0], y: c[1], n: 10 * chain, life: 1 });       // a white glow with the piece's points in it
          else if (C2 && !RM) fx.blooms.push({ x: c[0], y: c[1], col: p.t === -1 ? '#ffffff' : p.t < 0 ? '#d8f3ff' : PCOL[p.t], life: 1 });   // 2.0: a soft sugar bloom where it was
        });
        if (SW && cells.length) fx.bubbles.push({ x: cx, y: cy, n: gain, life: 1 });
        fxs.forEach(function (f) { if (f.beam) fx.beams.push({ kind: f.beam, i: f.i, life: 1 }); if (f.ring) fx.rings.push({ x: f.ring[0], y: f.ring[1], r: f.ring[2], life: 1 }); if (f.zap) fx.beams.push({ kind: 'zap', p: f.zap, life: 1 }); });
        if (tier === 'medium') fx.shake = Math.max(fx.shake, SW ? 0.12 : 0.35);
        if (tier === 'large') { fx.shake = Math.max(fx.shake, SW ? 0.3 : 0.8); fx.flash = SW ? 0.22 : 0.5; fx.stopUntil = performance.now() + 70; }
        snd('match', Math.min(5, chain - 1));   // a chain climbs the key a note a step
        if (tier === 'large') snd('special');
        // the pieces swell and fade, the specials born pop in with an overshoot
        tween(tier === 'small' ? 150 : 190, function (k) {
          cells.forEach(function (c) { var p = G.board[c[1]][c[0]]; if (spawnAt[c[0] + ',' + c[1]]) return;
            if (SW) { var u2 = (k - 0.35) / 0.65; p.k = k < 0.35 ? 1 + 0.12 * k / 0.35 : 1.12 - 0.9 * u2 * u2; p.a = k < 0.35 ? 1 : 1 - u2; }
            else { p.k = 1 + k * 0.4; p.a = 1 - k; } });
        }, function () {
          cells.forEach(function (c) {
            var s = spawnAt[c[0] + ',' + c[1]];
            G.board[c[1]][c[0]] = s ? { t: s.t, s: s.s === 'b' ? '' : s.s, dy: 0, k: 0.2, a: 1, sq: 0, born: true } : null;
            if (s && s.s === 'b') G.board[c[1]][c[0]].t = -1;
          });
          var born = [];
          G.board.forEach(function (r) { r.forEach(function (p) { if (p && p.born) { born.push(p); p.born = false; } }); });
          if (born.length) tween(260, function (k) { born.forEach(function (p) { p.k = backOut(k); }); }, null);
          fall(done);
        });
      }
      var oldPic = {};
      function drinkFx(x, y, t, say) {
        var F = window.MkCoffeeFx;
        if (C2 && !DRINKS[t]) return;   // 2.0: a sweet blooms on the board (swFx), no cut picture over the page
        if (!HQ || !F || !F.burst || document.querySelectorAll('.mk-cfx').length > 150) return;   // a long cascade: no more than the page can carry
        var r = cv.getBoundingClientRect(), u = r.width / NX;
        // an old piece has no drink's effect of its own: its picture is cut in two, in its colour
        if (!DRINKS[t] && !oldPic[t]) oldPic[t] = '<img src="' + PIECES[t].toDataURL() + '" alt="" style="display:block;width:100%;height:100%">';
        F.burst(r.left + (x + 0.5) * u, r.top + (y + 0.5) * u, DRINKS[t], Math.round(u * 1.1), oldPic[t], PCOL[t], true, say);
      }
      function bez(x1, y1, x2, y2) { return function (t) { var lo = 0, hi = 1, m, x; for (var i = 0; i < 12; i++) { m = (lo + hi) / 2; x = 3 * m * (1 - m) * (1 - m) * x1 + 3 * m * m * (1 - m) * x2 + m * m * m; if (x < t) lo = m; else hi = m; } m = (lo + hi) / 2; return 3 * m * (1 - m) * (1 - m) * y1 + 3 * m * m * (1 - m) * y2 + m * m * m; }; }
      var swapEase = bez(0.2, 0.75, 0.25, 1);   // the spec's swap curve
      function backOut(k) { var s = 1.70158; k -= 1; return k * k * ((s + 1) * k + s) + 1; }
      function fall(done) {
        var maxD = 0, moved = [], useSodaRev = SW && G.soda > 0 && !(G.def && G.def.goals.indexOf('beans') >= 0);
        var sodaTop = useSodaRev ? Math.max(0, NY - Math.round(G.soda)) : NY;   // the level rises in parts of a row (5 bottles over 4 rows): rows are whole
        for (var x = 0; x < NX; x++) {
          // air zone above soda (0 .. sodaTop-1): normal downward gravity
          var airRows = []; for (var ry = 0; ry < sodaTop; ry++) if (!stays(G.board[ry][x])) airRows.push(ry);
          var w2 = airRows.length - 1;
          for (var i = airRows.length - 1; i >= 0; i--) { var y = airRows[i], c = G.board[y][x]; if (!c) continue; var to = airRows[w2]; if (to !== y) { c.dy = -(to - y); G.board[to][x] = c; G.board[y][x] = null; maxD = Math.max(maxD, to - y); moved.push(c); } w2--; }
          var top = w2 >= 0 ? airRows[w2] + 1 : 0;
          for (var k = w2; k >= 0; k--) { var f = fresh(x, airRows[k], false); f.dy = -top; G.board[airRows[k]][x] = f; maxD = Math.max(maxD, top); moved.push(f); }
          // submerged soda zone (sodaTop .. NY-1): reverse gravity — pieces float upward toward the soda surface!
          if (sodaTop < NY) {
            var sodaRows = []; for (var sy = sodaTop; sy < NY; sy++) if (!stays(G.board[sy][x])) sodaRows.push(sy);
            var w1 = 0;
            for (var si = 0; si < sodaRows.length; si++) { var sy0 = sodaRows[si], sc = G.board[sy0][x]; if (!sc) continue; var sto = sodaRows[w1]; if (sto !== sy0) { sc.dy = sy0 - sto; G.board[sto][x] = sc; G.board[sy0][x] = null; maxD = Math.max(maxD, sy0 - sto); moved.push(sc); } w1++; }
            var botD = w1 < sodaRows.length ? NY - sodaRows[w1] : 0;
            for (var sk = w1; sk < sodaRows.length; sk++) { var sf = fresh(x, sodaRows[sk], false); sf.dy = botD; G.board[sodaRows[sk]][x] = sf; maxD = Math.max(maxD, botD); moved.push(sf); }
            if (botD > 0 && !SIM && !RM) sodaSplash(x, NY - 1, '#e87cf8', 2);
          }
        }
        // guarantee at least 1 soda bottle on the board if soda goal still needs bottles
        if (SW && G.bottlesNeed && (G.bottlesGot || 0) < G.bottlesNeed && bottlesOn() === 0) {
          var candB = [];
          for (var by2 = 0; by2 < NY; by2++) for (var bx2 = 0; bx2 < NX; bx2++) { var bc2 = G.board[by2][bx2]; if (bc2 && bc2.t >= 18 && bc2.t <= 20 && !bc2.s && !bc2.lock && !bc2.glaze && !bc2.timer && !bc2.bottle) candB.push(bc2); }
          if (candB.length) candB[(G.rnd() * candB.length) | 0].bottle = true;
        }
        var start = moved.map(function (c) { return c.dy; });
        tween(Math.min(340, 145 + maxD * 32), function (k) {
          var eDown = k * k, eUp = 1 - Math.pow(1 - k, 2.15);
          moved.forEach(function (c, idx) { c.dy = start[idx] * (1 - (start[idx] > 0 ? eUp : eDown)); });
        }, function () {
          moved.forEach(function (c, idx) { c.dy = 0; c.sq = start[idx] > 0 ? -0.32 : 0.48; });
          tween(35, function (k) { moved.forEach(function (c, idx) { c.sq = (start[idx] > 0 ? -0.32 : 0.48) * (1 - k); }); }, function () { moved.forEach(function (c) { c.sq = 0; }); });
          snd('land');
          done();
        });
      }
      function afterMove() {
        if (!hasMove()) { shuffle(); fx.flash = 0.4; kick(); }
        if (G.rushing) { G.rushing = false; if (G.def) levelDone(); else levelUp(); return; }
        if (G.def) {
          var free = G.free; G.free = false;
          if (levelMet()) { if (SIM) { G.over = true; G.result = 'win'; return; } if (G.moves > 0) sugarRush(); else levelDone(); return; }
          if (free) return;
          if (tickTimers()) { G.over = true; if (SIM) { G.result = 'bomb'; return; } swOver('bomb'); return; }
          spreadChoc();
          if (G.moves <= 0) { if (SIM) { G.over = true; G.result = 'lose'; return; } swOver(); }
          return;
        }
        if (opts.endless && G.score - G.lvFrom >= G.lvNeed) { if (SW && G.moves > 0) sugarRush(); else levelUp(); return; }
        if (G.moves <= 0) finale();
      }
      // The level is made: the moves left are paid out (a few carried over), the next level asks for
      // more, and a bonus is dealt onto the board. From level 4 a seventh drink joins; every third level
      // new jelly is laid; each level has its own drink to collect.
      function levelUp() {
        var left = G.moves, pay = left * 40;
        G.mMax = 0;
        if (SW) { saveStars(G.level, G.rushed >= 6 ? 3 : G.rushed >= 3 ? 2 : 1); G.rushed = 0; G.extraUsed = false; }
        G.score += pay; G.level++; G.lvFrom = G.score; G.lvNeed = lvNeed(G.level);
        G.moves = (G.level >= 7 ? LV_MOVES - 2 : LV_MOVES) + Math.min(left, 5);
        if (G.level >= 4 && G.extra >= 0 && G.set.indexOf(G.extra) < 0) G.set.push(G.extra);
        G.goal = { t: G.set[(G.rnd() * G.set.length) | 0], need: Math.min(40, 20 + 2 * G.level), got: 0, done: false }; goalIcon();
        if (G.level % 3 === 0) {
          for (var j = 0; j < 8; j++) { var jx = (G.rnd() * NX) | 0, jy = (G.rnd() * NY) | 0; if (!G.jelly[jy][jx]) { G.jelly[jy][jx] = 1; G.jellyLeft++; } }
          G.jellyDone = false;
        }
        var plain = [];
        G.board.forEach(function (row, y) { row.forEach(function (c, x) { if (c && c.t >= 0 && !c.s && !c.gold) plain.push([x, y]); }); });
        var take = function () { if (!plain.length) return null; var q = plain.splice((G.rnd() * plain.length) | 0, 1)[0]; return G.board[q[1]][q[0]]; };
        var deal = [
          ['Rentgeni', function () { for (var i = 0; i < 2; i++) { var c = take(); if (c) c.s = G.rnd() < 0.5 ? 'h' : 'v'; } }],
          ['Kafijas sprādziens', function () { var c = take(); if (c) c.s = 'w'; }],
          ['MR bumba', function () { var c = take(); if (c) { c.t = -1; c.s = ''; } }],
          ['Zelta krūzītes', function () { for (var i = 0; i < 3; i++) { var c = take(); if (c) c.gold = true; } }],
          ['+5 gājieni', function () { G.moves += 5; }]
        ][(G.rnd() * 5) | 0];
        deal[1]();
        fx.word = { text: 'Līmenis ' + G.level + '!', life: 1 }; fx.flash = 0.5;
        if (pay) floatText(NX / 2 - 0.5, NY / 2 - 1, '+' + pay, '#1db954', 1.6);
        floatText(NX / 2 - 0.5, NY / 2 + 0.6, 'Bonuss: ' + deal[0], '#000080', 1.3);
        snd('win');
        saveLevels(); paintBar(); kick();
        if (!hasMove()) { shuffle(); kick(); }
        if (SW) { social.post(G.score); paintPath(); }
      }
      /* Saldais fināls (SW): the level is made with moves to spare; each move left turns a sweet into a
         striped one, one by one with a rising note, then all of them go off together, and only then the
         next level. The moves are the reward made visible. */
      function sugarRush() {
        if (G.rushing) return;                                        // once per level
        busy = true; G.rushing = true; G.rushed = G.moves;
        var n = Math.min(G.moves, 10), i = 0;
        fx.word = { text: 'Saldais fināls!', life: 1 };
        var step = rushStep = function () {
          if (!wins.candy || !G.rushing) return;
          if (i >= n) {
            var left = []; G.board.forEach(function (r, y) { r.forEach(function (c, x) { if (special(c)) left.push([x, y]); }); });
            G.chain = 2; clearCells(left, null, [], 'large', function () { busy = true; resolve(null); });
            return;
          }
          var plain = []; G.board.forEach(function (r, y) { r.forEach(function (c, x) { if (c && c.t >= 0 && !c.s && !c.lock) plain.push([x, y]); }); });
          var q = plain[(G.rnd() * plain.length) | 0];
          if (q) { var c = G.board[q[1]][q[0]]; c.s = G.rnd() < 0.5 ? 'h' : 'v'; c.k = 1.5; tween(220, function (k) { c.k = 1 + 0.5 * (1 - backOut(k)); }, null); burst(q[0], q[1], PCOL[c.t], 6); }
          G.moves = Math.max(0, G.moves - 1); G.score += 60; paintBar(); snd('rush', i);
          i++; if (!G.moves) i = n; if (FF) step(); else setTimeout(step, 110);
        };
        setTimeout(step, 450);
      }
      function levelsBest() { try { return JSON.parse(localStorage.getItem(lvKey()) || 'null') || { level: 0, score: 0 }; } catch (_e) { return { level: 0, score: 0 }; } }
      function saveLevels() {
        if (G.level > levelsBest().level) { try { localStorage.setItem(lvKey(), JSON.stringify({ level: G.level })); } catch (_e) {} }
      }
      /* ── SW: who plays, the shared records, the levels' map, the boosters (design/gdd/konfektes-speletaji.md) ──
         The PC at work is shared: the player is chosen at the door ("Kas spēlē?"), and each player keeps their own level,
         stars and boosters on this computer; the level and the points also go to minka-api (/api/candy/players), so the
         records are everyone's. The levels are a known number (MAX_LV), in ten worlds of a hundred, drawn as a map. */
      var MAX_LV = 999, PLAYER_KEY = 'minkaCandyPlayerV1', BOARD_KEY = 'minkaCandyBoardV1', BOOST_KEY = 'minkaCandyBoostV1';
      var WORLDS = ['Uzņemšana', 'Rentgens', 'Datortomogrāfija', 'Magnētiskā rezonanse', 'Ultrasonogrāfija', 'Mamogrāfija', 'Angiogrāfija', 'Kodolmedicīna', 'Operāciju zāle', 'Nakts dežūra'];
      var player = nice(store(PLAYER_KEY).name), choosing = false, boardCache = null, armed = null;
      // the roster's names come in capitals: shown (and kept) as a name is written, "Alfa Tests"
      function nice(n) { n = String(n || '').trim(); return n === n.toLocaleUpperCase('lv') ? n.toLocaleLowerCase('lv').replace(/(^|[\s-])(\S)/g, function (m, a, b) { return a + b.toLocaleUpperCase('lv'); }) : n; }
      function lvKey() { return LV_KEY + (player ? '|' + player : ''); }
      function animals() { try { return (window.MinkaAnimals || window.parent.MinkaAnimals)() || []; } catch (_e) { return []; } }
      // a shared PC: a person's name is not kept from one opening to the next (the door offered "Turpināt: <name>" on every
      // computer that name had played on); only an anonymous animal goes on, so its level stays with this computer
      if (player && !animals().some(function (a) { return a.name === player; })) player = '';
      function ava(name) {
        var a = animals().filter(function (x) { return x.name === name; })[0]; if (a) return a.emoji;
        var p = String(name || '?').trim().split(/\s+/); return ((p[0] || '?').charAt(0) + (p[1] ? p[1].charAt(0) : '')).toUpperCase();
      }
      function paintWho() {
        var b = w.el.querySelector('[data-c="who"]'); if (!b) return;
        b.querySelector('.sw-ava').textContent = player ? ava(player) : '?';
        b.title = b.ariaLabel = player ? 'Spēlē ' + player + '. Mainīt spēlētāju' : 'Kas spēlē?';
      }
      // the records: the server's list with this computer's own entries over it (higher wins), best level first
      function loadBoard() {
        var local = store(BOARD_KEY), a = api();
        var merge = function (list) {
          var by = {};
          (list || []).forEach(function (p) { if (p && p.name) by[p.name] = { name: p.name, level: +p.level || 1, points: +p.points || 0 }; });
          Object.keys(local).forEach(function (n) { var l = local[n], s0 = by[n]; by[n] = { name: n, level: Math.max(s0 ? s0.level : 1, +l.level || 1), points: Math.max(s0 ? s0.points : 0, +l.points || 0) }; });
          return (boardCache = Object.keys(by).map(function (k) { return by[k]; }).sort(function (x, y) { return y.level - x.level || y.points - x.points; }));
        };
        if (!a) return Promise.resolve(merge([]));
        return a.apiFetch('/api/candy/players').then(function (r) { return r.json(); }).then(function (d) { return merge(d && d.ok ? d.players : []); }, function () { return merge([]); });
      }
      function boardOf(name) { return (boardCache || []).filter(function (p) { return p.name === name; })[0] || null; }
      // a level made: the player's level and points to this computer and to everyone's records
      // The outbox: a made level (its own id, so a retry is never counted twice: minka-api candy_plays) and the player's
      // progress wait on this computer until the server has them; sent at once, again on open and when the net returns.
      var OUT_KEY = 'minkaCandyOutboxV1', outBusy = false;
      function outbox(item) { var q = store(OUT_KEY).q || []; if (item.k === 'prog') q = q.filter(function (x) { return !(x.k === 'prog' && x.name === item.name); }); q.push(item); keep(OUT_KEY, { q: q.slice(-300) }); sendOut(); }
      function progOf(name) { var st = {}, lv = 1; try { st = JSON.parse(localStorage.getItem(STARS_KEY + '|' + name) || '{}') || {}; lv = (JSON.parse(localStorage.getItem(LV_KEY + '|' + name) || 'null') || {}).level || 1; } catch (_e) {} return { lv: lv, st: st }; }
      function sendOut() {
        var a = api(), q = store(OUT_KEY).q || [];
        if (!a || outBusy || !q.length) return;
        outBusy = true; var it = q[0];
        var req = it.k === 'prog' ? ['/api/candy/progress', { name: it.name, data: progOf(it.name) }] : ['/api/candy/players', { name: it.name, level: it.level, score: it.score, stars: it.stars, playId: it.id }];
        a.apiFetch(req[0], { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(req[1]) }).then(function (r) {
          // kept for another try: no login, too many, the server down; dropped: a request the server will never take
          if (!r.ok && (r.status < 400 || r.status >= 500 || r.status === 401 || r.status === 408 || r.status === 429)) throw new Error('later');
          var left = (store(OUT_KEY).q || []).filter(function (x) { return x !== it && !(x.id && x.id === it.id) && !(x.k === 'prog' && it.k === 'prog' && x.name === it.name && x.at === it.at); });
          keep(OUT_KEY, { q: left }); outBusy = false; sendOut();
        }).catch(function () { outBusy = false; });
      }
      // the player's progress from the server (another computer may have more stars or a further level): highest wins
      function pullProg(name) {
        var a = api(); if (!a) return Promise.resolve();
        return a.apiFetch('/api/candy/progress?name=' + encodeURIComponent(name)).then(function (r) { return r.json(); }).then(function (d) {
          if (!d || !d.ok || !d.data) return;
          var mine = progOf(name), st = mine.st, more = false;
          Object.keys(d.data.st || {}).forEach(function (k) { if ((st[k] || 0) < d.data.st[k]) { st[k] = d.data.st[k]; more = true; } });
          if (more) keep(STARS_KEY + '|' + name, st);
          if ((d.data.lv || 1) > mine.lv) keep(LV_KEY + '|' + name, { level: Math.min(MAX_LV, d.data.lv) });
          if (Object.keys(st).length > Object.keys(d.data.st || {}).length || mine.lv > (d.data.lv || 1)) outbox({ k: 'prog', name: name, at: Date.now() });
        }).catch(function () {});
      }
      function recordPlay(add, stars) {
        if (!player) return;
        var b = store(BOARD_KEY), r = b[player] || { level: 1, points: 0, games: 0 };
        r.level = Math.max(r.level, levelsBest().level || 1); r.points += add; r.games = (r.games || 0) + 1; b[player] = r; keep(BOARD_KEY, b);
        try { window.dispatchEvent(new CustomEvent('minkaCandyPlayed')); } catch (_e) {}   // the count on the sweet's button (card-layout.js)
        var mine = boardOf(player); if (mine) { mine.level = Math.max(mine.level, r.level); mine.points = Math.max(mine.points + add, r.points); }
        // the day's puzzle counts in the day's table and the week cup (/api/candy), not in a level's best
        if (!G.daily) outbox({ k: 'play', id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10), name: player, level: G.level, score: add, stars: stars || 0 });
        outbox({ k: 'prog', name: player, at: Date.now() });
      }
      function choose(name) {
        player = name; keep(PLAYER_KEY, { name: name }); choosing = false;
        var known = boardOf(name), have = levelsBest().level || 0;   // another computer may have taken them further
        if (known && known.level > have) keep(lvKey(), { level: Math.min(MAX_LV, known.level) });
        paintWho(); paintBoost(); newLevel(); if (w.refit) w.refit(); kick();
        pullProg(name); sendOut();
      }
      // "Kas spēlē?" at the door: today's radiographers on duty as faces to tap; under them the last player's name (when it
      // is someone else), the anonymous play and the whole list (search)
      function whoSheet() {
        choosing = true; armBoost(null);
        var day = window.MinkaMyAnimal ? window.MinkaMyAnimal() : '';
        // today's radiographers on duty, each with the picture from their own card on an M3 shape of its own, in its own colour (the user's picture)
        // and their first name: one tap and it is them
        var duty = [], onDuty = false;
        // anonymous play goes on under the animal this computer already played as (its level stays), else the day's one
        var anon = player && animals().some(function (a) { return a.name === player; }) ? player : day;
        try { duty = (window.__minkaGetDutyRosterForDate() || []).filter(function (p) { return p.role === 'rg'; }).map(function (p) { return p.name; }); } catch (_e) {}
        var faces = duty.map(function (raw, fi) {
          var n = nice(raw), c = null; try { c = document.querySelector(':is(#radiographers-duty, #radiologists-duty) .mk-side-card[data-worker="' + CSS.escape(raw) + '"] .mk-emoji-side'); } catch (_e) {}
          var e = ''; try { e = (window.MinkaEmoji && window.MinkaEmoji.get(raw)) || ''; } catch (_e) {}   // the person's own emoji (the app's store), else what their side card shows
          if (!e && c) e = c.textContent.trim(); if (n === player) onDuty = true;
          // a 3D emoji is kept as the emoji with its picture's name in invisible tag characters: shown as that picture
          var E3 = window.MinkaEmoji3D, id = null; try { id = e && E3 && E3.decode ? E3.decode(e) : null; } catch (_e) {}
          var pic = id ? '<img alt="" draggable="false" src="' + esc(new URL(E3.url(id, 128), location.href).href) + '">' : esc(e.replace(/\uDB40[\uDC00-\uDC7F]/g, '') || ava(n));
          return '<button type="button" class="sw-face' + (n === player ? ' is-me' : '') + '" data-s="' + (fi % 6) + '" data-x="p:' + esc(n) + '" title="' + esc(n) + '"><i' + (e ? '' : ' class="sw-ava"') + '>' + pic + '</i><span>' + esc(n.split(' ')[0]) + '</span></button>';
        }).join('');
        var o = sheet('<div class="sw-doortools"><button type="button" class="sw-chipb" data-x="board"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#rg-stats"/></svg>Rekordi</button>'
          + '<button type="button" class="sw-chipb" data-x="map"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 9 2 3 4v18l6-2 6 2 6-2V2zm-1 2.2v13.5l-4-1.3V4.9zM5 5.4l3-1v13.5l-3 1zm11 14.2V6.1l3-1v13.5z"/></svg>Karte</button></div>'
          + '<b class="sw-head">Konfektes?</b>'
          + (faces ? '<div class="sw-faces" data-rows="' + (duty.length <= 4 ? 1 : 2) + '" style="--n:' + (duty.length <= 4 ? duty.length : Math.ceil(duty.length / 2)) + '">' + faces + '</div>' : '')
          + '<div class="sw-row2">' + (player && !onDuty && player !== anon ? '<button type="button" class="sw-go" data-x="p:' + esc(player) + '" aria-label="Turpināt: ' + esc(player) + '"><i class="sw-ava">' + esc(ava(player)) + '</i><span>' + esc(player) + '</span></button>' : '')
          + (anon ? '<button type="button" class="sw-anonb' + (anon === player ? ' is-me' : '') + '" data-x="p:' + esc(anon) + '" title="' + esc(anon) + '"><i aria-hidden="true"></i>Anonīmi</button>' : '')
          + '<button type="button" class="sw-sq" data-x="find" title="Meklēt kolēģi" aria-label="Meklēt kolēģi"></button></div>',
          function (x) { if (x === 'find') findSheet(); else if (x === 'board') boardSheet(); else if (x === 'map') mapSheet(); else if (x.indexOf('p:') === 0) choose(x.slice(2)); });
        o.querySelector('.sw-card').classList.add('sw-door');
        loadBoard();
      }
      // "Meklēt kolēģi": the day's radiographers on duty first, then everyone, then the anonymous names of Saziņa
      function findSheet() {
        choosing = true; armBoost(null);
        var duty = [], all = [], seen = {};
        try { duty = (window.__minkaGetDutyRosterForDate() || []).filter(function (p) { return p.role === 'rg'; }).map(function (p) { return p.name; }); } catch (_e) {}
        try { var aw = window.__minkaGetAllWorkers(); all = (aw.rg || []).concat(aw.rd || []); } catch (_e) {}
        duty = duty.map(nice); all = all.map(nice);
        duty.forEach(function (n) { seen[n] = 1; });
        all = all.filter(function (n) { if (seen[n]) return false; seen[n] = 1; return true; }).sort(function (x, y) { return x.localeCompare(y, 'lv'); });
        var row = function (n) { var b = boardOf(n); return '<button type="button" class="sw-prow" data-x="p:' + esc(n) + '" data-n="' + esc(n.toLocaleLowerCase('lv')) + '"><i class="sw-ava">' + esc(ava(n)) + '</i><span>' + esc(n) + '</span><small>' + (b ? 'Līmenis ' + b.level : '') + '</small></button>'; };
        var day = window.MinkaMyAnimal ? window.MinkaMyAnimal() : '', an = animals();
        an.sort(function (x, y) { return (y.name === day) - (x.name === day); });
        var o = sheet('<div class="sw-cardtools"><button type="button" class="sw-ib" data-x="back" title="Atpakaļ" aria-label="Atpakaļ"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button></div><b class="sw-head">Kas spēlē?</b>'
          + (player ? '<button type="button" class="sw-go" data-x="p:' + esc(player) + '"><i class="sw-ava">' + esc(ava(player)) + '</i>Turpināt: ' + esc(player) + '</button>' : '')
          + '<input class="sw-find" type="search" placeholder="Meklēt vārdu" aria-label="Meklēt vārdu" autocomplete="off">'
          + '<div class="sw-plist">'
          + (duty.length ? '<h4>Šodien dežūrā</h4>' + duty.map(row).join('') : '')
          + (all.length ? '<h4>Visi</h4>' + all.map(row).join('') : '')
          + (an.length ? '<h4>Anonīmi</h4><div class="sw-anon">' + an.map(function (a) { return '<button type="button" class="sw-prow is-anon" data-x="p:' + esc(a.name) + '" data-n="' + esc(a.name.toLocaleLowerCase('lv')) + '" title="' + esc(a.name) + '"><i class="sw-ava">' + a.emoji + '</i><span>' + esc(a.name.replace(/^Anonīm(ā|ais) /, '')) + '</span></button>'; }).join('') + '</div>' : '')
          + '</div>', function (x) { if (x.indexOf('p:') === 0) choose(x.slice(2)); else whoSheet(); });
        o.querySelector('.sw-card').classList.add('sw-wide');
        var find = o.querySelector('.sw-find');
        find.addEventListener('input', function () {
          var q = find.value.trim().toLocaleLowerCase('lv');
          o.querySelectorAll('.sw-plist .sw-prow').forEach(function (b) { b.hidden = !!q && b.dataset.n.indexOf(q) < 0; });
          o.querySelectorAll('.sw-plist h4').forEach(function (h) { var n = h.nextElementSibling, any = false; while (n && n.tagName !== 'H4') { if (n.classList.contains('sw-anon') ? n.querySelector('.sw-prow:not([hidden])') : !n.hidden) any = true; n = n.nextElementSibling; } h.hidden = !any; });
        });
        // the levels come with the records: filled in where the list already stands
        loadBoard().then(function (list) {
          o.querySelectorAll('.sw-plist .sw-prow:not(.is-anon)').forEach(function (b) { var p = boardOf(b.dataset.x.slice(2)); if (p) b.querySelector('small').textContent = 'Līmenis ' + p.level; });
        });
      }
      // an anonymous animal is listed by the animal alone ("Flamingo"): the row's picture already says it is anonymous
      function shortName(n) { var t = String(n).replace(/^Anonīm(ā|ais) /, ''); return t.charAt(0).toLocaleUpperCase('lv') + t.slice(1); }
      // Rekordi: everyone's level and points
      // the records: all time (levels and points) or this week's cup (/api/candy/week: each name's three best day's puzzles)
      function boardSheet(week) {
        armBoost(null);
        var o = sheet('<div class="sw-doortools" role="group" aria-label="Rekordi"><button type="button" class="sw-chipb' + (week ? '' : ' is-on') + '" data-x="all" aria-pressed="' + !week + '">Visu laiku</button>'
          + '<button type="button" class="sw-chipb' + (week ? ' is-on' : '') + '" data-x="week" aria-pressed="' + !!week + '">Šonedēļ</button></div>'
          + '<b class="sw-head">' + (week ? 'Nedēļas kauss' : 'Rekordi') + '</b><ol class="sw-board"><li class="sw-bnone">Ielādē…</li></ol>'
          + '<div class="sw-row2"><button type="button" class="sw-ghost" data-x="map">Karte</button><button type="button" class="sw-go" data-x="ok">Labi</button></div>', function (x) {
            if (x === 'all' || x === 'week') boardSheet(x === 'week'); else if (x === 'map') mapSheet(); else if (choosing) whoSheet(); });
        o.querySelector('.sw-card').classList.add('sw-wide');
        if (week) { weekCup(o); return; }
        loadBoard().then(function (list) {
          // looked at: what the records show now is "seen" on this computer, so the sweet's button stops saying "new"
          var seen = {}; list.forEach(function (p) { seen[p.name] = p.points; }); keep('minkaCandySeenV1', seen);
          try { window.dispatchEvent(new CustomEvent('minkaCandyPlayed')); } catch (_e) {}
          var ol = o.querySelector('.sw-board'); if (!ol) return;
          ol.innerHTML = list.length ? list.slice(0, 50).map(function (p, i) {
            return '<li' + (p.name === player ? ' class="is-me"' : '') + '><b>' + (i + 1) + '</b><i class="sw-ava">' + esc(ava(p.name)) + '</i><span title="' + esc(p.name) + '">' + esc(shortName(p.name)) + '</span><em>Līmenis ' + p.level + '</em><strong>' + p.points.toLocaleString('lv') + '</strong></li>';
          }).join('') : '<li class="sw-bnone">Vēl neviens nav pabeidzis līmeni. Esi pirmais!</li>';
          var me = ol.querySelector('.is-me'); if (me) me.scrollIntoView({ block: 'nearest' });
        });
      }
      function weekCup(o) {
        var a = api(), ol = o.querySelector('.sw-board');
        var paint = function (cup) {
          if (!ol.isConnected) return;
          ol.innerHTML = cup && cup.length ? cup.map(function (p, i) {
            return '<li' + (p.name === player ? ' class="is-me"' : '') + '><b>' + (i + 1) + '</b><i class="sw-ava">' + esc(ava(p.name)) + '</i><span title="' + esc(p.name) + '">' + esc(shortName(p.name)) + '</span><em>' + p.days + (p.days === 1 ? ' diena' : ' dienas') + '</em><strong>' + (+p.points || 0).toLocaleString('lv') + '</strong></li>';
          }).join('') : '<li class="sw-bnone">' + (cup ? 'Šonedēļ vēl neviena dienas mīkla. Skaitās trīs labākās dienas.' : 'Nevar ielādēt. Pamēģini vēlāk.') + '</li>';
          var me = ol.querySelector('.is-me'); if (me) me.scrollIntoView({ block: 'nearest' });
        };
        if (!a) { paint(null); return; }
        a.apiFetch('/api/candy/week').then(function (r) { return r.json(); }).then(function (d) { paint(d && d.ok ? d.cup || [] : null); }, function () { paint(null); });
      }
      /* The map: one winding candy road from level 1 at the bottom to MAX_LV at the top, through ten worlds of a
         hundred levels (each its own sky, its name pinned to the top while one scrolls through it). A stop made is a
         pink sweet with its stars, the one to play a yellow one with the player's pin over it, the rest pale;
         colleagues' faces stand at the level they are on. Twenty levels are one piece, drawn when it comes near
         the view (a thousand stops at once would be four thousand elements for nothing). */
      function mapSheet() {
        armBoost(null);
        var now = Math.min(MAX_LV, Math.max(1, levelsBest().level || 1)), st = starsOf(), STEP = 58, PER = 20, SECS = Math.ceil(MAX_LV / PER), pals = {};
        var xOf = function (n) { return 50 + Math.sin(n * 0.62) * 29; };
        var piece = function (i) {   // levels i*20+1 .. i*20+20, the highest at the top
          var n0 = i * PER + 1, top = n0 + PER - 0.5, pts = [], nodes = '';
          for (var t = n0 - 0.5; t <= Math.min(MAX_LV + 0.01, top); t += 0.25) pts.push(xOf(t).toFixed(1) + ' ' + ((top - t) * STEP).toFixed(0));
          for (var n = Math.min(MAX_LV, n0 + PER - 1); n >= n0; n--) {
            var k = n < now ? 'is-done' : n === now ? 'is-now' : 'is-lock', s2 = st[n] || 0, who = pals[n];
            nodes += '<button type="button" class="sw-node ' + k + '" data-x="lv:' + n + '" style="left:' + xOf(n).toFixed(1) + '%;top:' + ((top - n) * STEP).toFixed(0) + 'px"' + (n > now ? ' disabled aria-disabled="true"' : '') + ' aria-label="Līmenis ' + n + (n < now ? ', ' + (s2 || 1) + ' no 3 zvaigznēm' : n === now ? ', tagad' : '') + '"><b>' + n + '</b>'
              + (n < now ? '<s>' + [0, 1, 2].map(function (d) { return '<u' + (d < (s2 || 1) ? ' class="on"' : '') + '></u>'; }).join('') + '</s>' : '')
              + (n === now ? '<i class="sw-pin">' + esc(player ? ava(player) : '') + '</i>' : '')
              + (who ? '<span class="sw-pals" title="' + esc(who.join(', ')) + '">' + who.slice(0, 2).map(function (nm) { return '<i class="sw-ava">' + esc(ava(nm)) + '</i>'; }).join('') + (who.length > 2 ? '<em>+' + (who.length - 2) + '</em>' : '') + '</span>' : '') + '</button>';
          }
          var d = 'M' + pts.join('L');
          return '<svg class="sw-way" viewBox="0 0 100 ' + (PER * STEP) + '" preserveAspectRatio="none" aria-hidden="true"><path d="' + d + '"/><path d="' + d + '"/><path d="' + d + '"/></svg>' + nodes;
        };
        var html = '';
        for (var wd = Math.ceil(MAX_LV / 100) - 1; wd >= 0; wd--) {
          html += '<div class="sw-world" data-w="' + (wd % 4) + '"><div class="sw-wname"><span><b>' + esc(WORLDS[wd % WORLDS.length]) + '</b><small>' + (wd * 100 + 1) + '–' + Math.min(MAX_LV, wd * 100 + 100) + '</small></span></div>';
          for (var i2 = Math.min(SECS, wd * 5 + 5) - 1; i2 >= wd * 5; i2--) html += '<div class="sw-sec" data-s="' + i2 + '" style="height:' + (PER * STEP) + 'px"></div>';
          html += '</div>';
        }
        var o = sheet('<div class="sw-maphead"><span><b class="sw-head">' + esc(WORLDS[((now - 1) / 100 | 0) % WORLDS.length]) + '</b><small>Līmenis ' + now + ' no ' + MAX_LV + '</small></span>'
          + '<button type="button" class="sw-ib" data-x="board" title="Rekordi" aria-label="Rekordi"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#rg-stats"/></svg></button>'
          + '<button type="button" class="sw-ib" data-x="close" title="Aizvērt" aria-label="Aizvērt"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button></div>'
          + '<div class="sw-map">' + html + '</div>', function (x) {
            if (io) io.disconnect();   // any button leaves the map: its sections need no more filling
            if (x === 'board') boardSheet();
            else if (choosing && (x === 'close' || !player)) whoSheet();   // from the door: back to it (a level needs its player first)
            else if (x.indexOf('lv:') === 0) { choosing = false; newLevel({ level: +x.slice(3) }); if (w.refit) w.refit(); kick(); }
          });
        o.querySelector('.sw-card').classList.add('sw-mapcard');
        var map = o.querySelector('.sw-map'), fill = function (sec) { if (!sec.firstChild) sec.innerHTML = piece(+sec.dataset.s); };
        var mine = map.querySelector('.sw-sec[data-s="' + ((now - 1) / PER | 0) + '"]'); fill(mine);
        var cur = mine.querySelector('.sw-node.is-now');
        map.scrollTop = cur.offsetTop + mine.offsetTop + mine.parentNode.offsetTop - map.clientHeight * 0.55;   // by offsets (the map is their offset parent): the card is still scaling in, so rectangles are off by a few levels
        setTimeout(function () { try { cur.focus({ preventScroll: true }); } catch (_e) {} }, 0);
        var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { fill(e.target); io.unobserve(e.target); } }); }, { root: map, rootMargin: '700px 0px' });
        map.querySelectorAll('.sw-sec').forEach(function (sec) { if (sec !== mine) io.observe(sec); });
        loadBoard().then(function (list) {   // colleagues' faces: two at a stop, then "+n"; the pieces already drawn are drawn again with them
          list.forEach(function (p) { if (p.name !== player) { var lv = Math.min(MAX_LV, p.level); (pals[lv] = pals[lv] || []).push(p.name); } });
          if (!map.isConnected) return;
          Object.keys(pals).forEach(function (lv) { var sec = map.querySelector('.sw-sec[data-s="' + ((lv - 1) / PER | 0) + '"]'); if (sec && sec.firstChild) { var keep = map.scrollTop; sec.innerHTML = piece(+sec.dataset.s); map.scrollTop = keep; } });
        });
      }
      // Boosters (as Candy Crush's lollipop hammer, striped brush and free switch): none costs a move. Each player starts
      // with one of each; a level's first three stars, or the day's puzzle made (once a day), gives one more (at most five of a
      // kind): a helper is rare enough to be saved for a wall, and replaying an easy level earns none.
      var BOOSTS = [['hammer', 'Āmurs', 'rg-lolly', 'Pieskaries konfektei: tā pazūd'], ['row', 'Rentgens', 'rg-xray', 'Pieskaries rindai: visa rinda pazūd'], ['hand', 'Roka', 'rg-hand', 'Samaini jebkuras divas blakus konfektes']];
      function boosts() { var all = store(BOOST_KEY), b = all[player || '?']; return b && typeof b === 'object' ? b : { hammer: 1, row: 1, hand: 1 }; }
      function saveBoosts(b) { var all = store(BOOST_KEY); all[player || '?'] = b; keep(BOOST_KEY, all); paintBoost(); }
      function giveBoost() { var b = boosts(), k = BOOSTS[(Math.random() * 3) | 0]; b[k[0]] = Math.min(5, (b[k[0]] || 0) + 1); saveBoosts(b); return k[1]; }
      function paintBoost() {
        if (!SW) return;
        var b = boosts(), sum = (b.hammer || 0) + (b.row || 0) + (b.hand || 0), tray = w.el.querySelector('.sw-boost');
        var badge = w.el.querySelector('[data-c="boost"] .sw-badge'); if (badge) badge.textContent = sum || '';
        tray.innerHTML = BOOSTS.map(function (k) { var n = b[k[0]] || 0; return '<button type="button" class="sw-bb' + (armed === k[0] ? ' is-armed' : '') + '" data-b="' + k[0] + '"' + (n ? '' : ' disabled') + ' title="' + k[1] + ': ' + k[3] + '" aria-pressed="' + (armed === k[0]) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#' + k[2] + '"/></svg><em class="sw-badge">' + n + '</em></button>'; }).join('')
          + '<span class="sw-bhint">' + (armed ? BOOSTS.filter(function (k) { return k[0] === armed; })[0][3] : 'Palīgi netērē gājienus') + '</span>'
          + '<button type="button" class="sw-bb is-x" data-b="x" title="Aizvērt" aria-label="Aizvērt palīgus"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>';
      }
      function armBoost(k) { armed = k; sel = null; if (!SW) return; paintBoost(); kick(); }
      function openTray(on) { var side = w.el.querySelector('.sw-side'); side.classList.toggle('is-boost', on); w.el.querySelector('.sw-boost').hidden = !on; if (!on) armBoost(null); else paintBoost(); }
      function spend(k) { var b = boosts(); b[k] = Math.max(0, (b[k] || 0) - 1); armed = null; sel = null; saveBoosts(b); if (!b.hammer && !b.row && !b.hand) openTray(false); }
      // a booster on the board: the hammer and the X-ray clear at once; the hand takes a first and a second tap
      function useBoost(c) {
        var x = c[0], y = c[1], p = at(x, y), no = function () { snd('no'); };
        if (!p) return no();
        if (armed === 'hand') {
          if (!sel || Math.abs(sel[0] - x) + Math.abs(sel[1] - y) !== 1) { if (fixed(p)) return no(); sel = c; snd('select'); kick(); return; }
          var s0 = sel, A = G.board[s0[1]][s0[0]];
          if (fixed(A) || fixed(p)) { sel = null; kick(); return no(); }
          spend('hand'); G.free = true; G.streamDone = true; G.chain = 0; busy = true;
          var combo = (special(A) && special(p)) || A.t === -1 || p.t === -1;
          swapIn(s0[0], s0[1], x, y);
          var so = swapOff = { x1: x, y1: y, x2: s0[0], y2: s0[1], k: 1 };
          tween(150, function (k) { so.k = 1 - swapEase(k); swapOff = so; }, function () {
            if (swapOff === so) swapOff = null;
            if (combo) comboBlast(x, y, s0[0], s0[1]); else if (runs().length) resolve([x, y]); else { busy = false; G.free = false; }
          });
          return;
        }
        if (p.t === HOLE || p.t === BEAN || (p.t === BUBBLE && armed !== 'row')) return no();
        var kind = armed; spend(kind); G.free = true; G.streamDone = true; G.chain = 0; busy = true;
        var list = [], fxs = [];
        if (kind === 'row') { for (var i = 0; i < NX; i++) list.push([i, y]); fxs.push({ beam: 'row', i: y }); } else list.push([x, y]);
        if (navigator.vibrate) try { navigator.vibrate(12); } catch (_e) {}
        clearCells(list, null, fxs, kind === 'row' ? 'large' : 'medium', function () { resolve(null); });
      }
      // "Saldais fināls": the moves are spent; every special still on the board goes off for a bonus
      function finale() {
        var left = [];
        G.board.forEach(function (r, y) { r.forEach(function (c, x) { if (special(c)) left.push([x, y]); }); });
        if (!left.length) { gameOver(); return; }
        busy = true; word(-1);
        G.chain = 2;
        clearCells(left, null, [], 'large', function () { busy = true; var rs = runs(); if (rs.length) resolve(null); else { busy = false; gameOver(); } });
      }
      function gameOver() {
        G.over = true; hint = null;
        if (opts.endless && SW) { swOver(); return; }
        if (opts.endless) {   // with levels: the same level again
          snd('lose');
          var over = el('div', 'pc98-over',
            '<b style="font:900 22px/1.1 Inter,system-ui,sans-serif">Līmenis ' + G.level + ' neizdevās</b>'
            + '<span style="font:700 15px/1.3 Inter,system-ui,sans-serif">' + (G.score - G.lvFrom) + ' no ' + G.lvNeed + ' punktiem</span>'
            + '<button type="button" style="margin-top:6px;padding:9px 22px;border:0;border-radius:999px;background:#ffd23f;color:#201a05;font:800 14px/1 Inter,system-ui,sans-serif;cursor:pointer">Mēģināt vēlreiz</button>');
          over.style.cssText = 'position:absolute;inset:0;z-index:3;display:grid;place-content:center;justify-items:center;gap:6px;text-align:center;line-height:1.2;background:rgba(10,12,18,.78);color:#fff;border-radius:inherit';
          over.querySelector('button').addEventListener('click', function () { newGame(); kick(); });
          w.el.querySelector('.pc98-well').appendChild(over);
          return;
        }
        if (G.score > best) { best = G.score; try { localStorage.setItem(BEST_KEY, JSON.stringify({ day: today, score: best })); } catch (_e) {} }
        w.el.querySelector('.pc98-best').textContent = best;
        snd('goal');
        var head = 'Spēle beigusies: ' + G.score + ' punkti.' + (G.goal.done ? ' Dienas mērķis izpildīts!' : '');
        submit(G.score).then(function () { table(head); }, function () { table(head); });
      }
      // SW: out of moves. Close to the goal: say how close, and offer five more moves once per level
      // (the moment to keep going is right then); otherwise the same level again.
      function swOver(why) {
        var tries = G.def ? fails(true) : 0, helpBtn = tries >= 2 && !G.daily ? '<button type="button" class="sw-ghost" data-x="help">Ar palīgu: +3 gājieni un viena speciālā</button>' : '';
        var again = function (x) { var o = { daily: G.daily, assist: x === 'help' }; newLevel(o); if (w.refit) w.refit(); kick(); };
        if (G.def && why === 'bomb') {
          snd('bomb'); fx.flash = 0.4; kick();
          sheet('<span class="sw-eyebrow">Līmenis ' + G.level + '</span><b class="sw-head">Bumba uzsprāga</b><span class="sw-note">Taimeris nonāca līdz nullei. Saliec bumbas konfekti, pirms tas notiek.</span>' + helpBtn + '<button type="button" class="sw-go" data-x="again">Mēģināt vēlreiz</button>',
            again);
          return;
        }
        if (G.def) {   // a level: how much of its goals is left
          var left = G.def.goals.filter(function (k) { return leftOf(k) > 0; }).map(function (k) { return goalWords(true)[G.def.goals.indexOf(k)]; }), d = G.def;
          var close = !G.extraUsed && d.goals.every(function (k) { var n = leftOf(k); return n <= 0 || (k === 'jelly' ? n <= 4 : k === 'collect' ? n <= 5 : k === 'score' ? G.score >= G.starAt[0] * 0.8 : n <= 2); });
          snd(close ? 'close' : 'lose');
          sheet(close ? '<span class="sw-eyebrow">Līmenis ' + G.level + '</span><b class="sw-head">Tik tuvu!</b><span class="sw-note">Trūka tikai: ' + left.join(', ') + '</span><button type="button" class="sw-go" data-x="more">+5 gājieni</button><button type="button" class="sw-ghost" data-x="again">Sākt līmeni no jauna</button>'
            : '<span class="sw-eyebrow">' + (G.daily ? 'Dienas mīkla' : 'Līmenis ' + G.level) + '</span><b class="sw-head">Gājieni beigušies</b><span class="sw-note">Vēl trūka: ' + left.join(', ') + '</span>' + helpBtn + '<button type="button" class="sw-go" data-x="again">Mēģināt vēlreiz</button>',
            function (x) { if (x === 'more') { keep(FAIL_KEY, { k: recKey(), n: tries - 1 }); G.extraUsed = true; G.over = false; G.moves += 5; paintBar(); fx.word = { text: '+5 gājieni', life: 1 }; kick(); } else again(x); });
          return;
        }
        var got = G.score - G.lvFrom, need = G.lvNeed, near = got / need >= 0.7 && !G.extraUsed;
        snd(near ? 'close' : 'lose');
        var over = el('div', 'sw-over', near
          ? '<b>Tik tuvu!</b><span>Trūka tikai ' + (need - got) + ' punktu</span><button type="button" class="sw-go" data-x="more">+5 gājieni</button><button type="button" class="sw-ghost" data-x="again">Sākt līmeni no jauna</button>'
          : '<b>Līmenis ' + G.level + '</b><span>' + got + ' no ' + need + ' punktiem</span><button type="button" class="sw-go" data-x="again">Mēģināt vēlreiz</button>');
        over.addEventListener('click', function (e) {
          var b = e.target.closest('button'); if (!b) return;
          over.remove();
          if (b.dataset.x === 'more') { G.extraUsed = true; G.over = false; G.moves += 5; paintBar(); fx.word = { text: '+5 gājieni', life: 1 }; kick(); }
          else { newGame(); kick(); }
        });
        w.el.querySelector('.pc98-well').appendChild(over);
      }
      /* ── SW levels: gradual introduction of all 6 Soda Saga mechanics (1-6), then classics & combos (7-20) ── */
      // 1: intro, 2: 3D jelly/ice + sleeping mini-monsters, 3: fizzy soda + bottles + reverse gravity,
      // 4: soda + jelly combined, 5: blue water current, 6: donut glaze + King Monster bubble!
      // Level 12 kept classic full-board for tools/candy-fx-check.mjs compatibility.
      var LEVELS = [
        { moves: 20, goals: ['collect'], shape: 'full', collect: 18, theme: 'classic' },
        { moves: 22, goals: ['jelly'], shape: 'corners', jelly: 'center', theme: 'ice' },
        { moves: 24, goals: ['soda'], shape: 'full', soda: 3, bottles: 4, theme: 'soda' },
        { moves: 26, goals: ['jelly'], shape: 'corners', jelly: 'center', soda: 3, theme: 'soda' },
        { moves: 24, goals: ['collect'], shape: 'full', collect: 20, stream: { rows: [2, 3], dir: 1 }, theme: 'mint' },
        { moves: 28, goals: ['bubbles', 'glaze'], shape: 'full', glaze: 'middle', bubbles: 1, theme: 'berry' },
        { moves: 22, goals: ['ice'], shape: 'full', ice: 'middle', layers: 1, theme: 'ice' },
        { moves: 28, goals: ['choc'], shape: 'full', choc: 'bottom', theme: 'classic' },
        { moves: 26, goals: ['jelly'], shape: 'hole', jelly: 'center', jelly2: true, theme: 'ice' },
        { moves: 24, goals: ['glaze'], shape: 'full', glaze: 'scatter', glazeN: 12, theme: 'berry' },
        { moves: 24, goals: ['beans'], shape: 'full', beans: 2, theme: 'classic' },
        { moves: 24, goals: ['collect'], shape: 'full', collect: 24, timers: 2, timer: 16, theme: 'classic' },
        { moves: 26, goals: ['locks'], shape: 'full', locks: 6, soda: 3, theme: 'soda' },
        { moves: 30, goals: ['jelly'], shape: 'corners', jelly: 'center', stream: { rows: [2, 3], dir: -1 }, theme: 'mint' },
        { moves: 34, goals: ['soda', 'jelly'], shape: 'full', soda: 3, bottles: 5, jelly: 'checker', theme: 'soda' },
        { moves: 30, goals: ['ice', 'jelly'], shape: 'diamond', ice: 'scatter', iceN: 10, layers: 2, jelly: 'center', theme: 'ice' },
        { moves: 30, goals: ['bubbles'], shape: 'pillars', bubbles: 2, soda: 2, theme: 'soda' },
        { moves: 30, goals: ['choc', 'ice'], shape: 'full', choc: 'middle', ice: 'scatter', iceN: 5, layers: 2, theme: 'ice' },
        { moves: 30, goals: ['glaze', 'collect'], shape: 'full', glaze: 'sides', collect: 20, theme: 'berry' },
        { moves: 34, goals: ['beans', 'locks'], shape: 'full', beans: 2, locks: 6, theme: 'classic' }
      ];
      var SHAPES = {   // true: a hole
        full: function () { return false; },
        corners: function (x, y) { return Math.min(x, NX - 1 - x) + Math.min(y, NY - 1 - y) < 1; },
        diamond: function (x, y) { return Math.min(x, NX - 1 - x) + Math.min(y, NY - 1 - y) < 2; },
        hole: function (x, y) { return Math.abs(x - (NX - 1) / 2) < 1 && Math.abs(y - (NY - 1) / 2) < 1; },
        pillars: function (x, y) { return (x === 2 || x === NX - 3) && (y === 2 || y === NY - 3); }
      };
      var JELLY = {
        all: function () { return true; },
        center: function (x, y) { return Math.abs(x - (NX - 1) / 2) <= 1.5 && Math.abs(y - (NY - 1) / 2) <= 1.5; },
        border: function (x, y) { return !x || !y || x === NX - 1 || y === NY - 1 || G.hole[y][x - 1] || G.hole[y][x + 1] || (G.hole[y - 1] || [])[x] || (G.hole[y + 1] || [])[x]; },
        checker: function (x, y) { return !((x + y) & 1); },
        rows: function (x, y) { return y >= NY - 2; }
      };
      // moves added where tools/candy-sim.mjs found a wall (its simple player under 25 %), by TUNE=1 runs of it
      // 2026-12-03, tools/candy-balance.mjs (200 runs a level, moves chosen on one set of seeds and checked on another):
      // 33 of the first hundred were walls (the bot under 35 %); these bring them to about 40 %. 11 was won 98 % of the time.
      var TUNE = { 11: -9, 13: 6, 19: 12, 20: 15, 22: 9, 37: 9, 38: 15, 45: 12, 46: 12, 47: 6, 48: 18, 50: 15, 53: 15, 55: 9, 57: 6, 62: 3, 63: 12, 66: 12, 69: 6, 70: 12, 71: 6, 72: 9, 73: 3, 77: 12, 81: 3, 83: 6, 86: 12, 87: 12, 88: 9, 90: 12, 93: 6, 94: 12, 95: 12, 97: 9, 98: 12 };
      function levelDef(n) { var d = levelBase(n); return TUNE[n] ? Object.assign({}, d, { moves: d.moves + TUNE[n] }) : d; }
      function levelBase(n) {
        if (n <= LEVELS.length) return LEVELS[n - 1];
        // past the drawn ones: one or two goals of any kind, the things to clear growing slowly, now and
        // then countdowns
        // In waves of five (not a straight climb): three steady, the fourth harder (fewer moves, always two goals),
        // the fifth a breather (more moves, one goal)
        var r = rng(seedOf('candy-level:' + n)), pick = function (a) { return a[(r() * a.length) | 0]; }, wave = n % 5;
        var kinds = ['jelly', 'ice', 'collect', 'beans', 'choc', 'locks', 'specials'], g1 = pick(kinds), g2 = r() < 0.55 ? pick(kinds) : g1;
        if (wave === 3) while (g2 === g1) g2 = pick(kinds);
        var hard = ['beans', 'choc', 'locks'];   // tools/candy-sim.mjs: two of these together were walls (0-15 %)
        if (g1 !== g2 && hard.indexOf(g1) >= 0 && hard.indexOf(g2) >= 0) g2 = 'collect';
        if (wave === 4) g2 = g1;
        // moves by what the goals ask (tools/candy-sim.mjs: beans and chocolate took the most), more for two goals
        var nb = 2 + Math.min(1, (n / 30) | 0), j2 = r() < 0.3, tm = n > 24 && r() < 0.25 ? 1 : 0, cp = pick(['bottom', 'corners', 'middle']);
        var cost = { beans: 4 * nb, choc: cp === 'corners' ? 12 : 8, locks: 4, specials: 5, jelly: j2 ? 6 : 2, ice: 1, collect: 2 }, extra = cost[g1] + (g2 !== g1 ? cost[g2] + 3 : 0) + tm * 4;
        var mvr = (r() * 6) | 0;   // (drawn before the shape, as it always was: the levels stay the ones that were measured)
        var shp = (function (sh) { return sh === 'pillars' && (g1 === 'choc' || g2 === 'choc') ? 'full' : sh; })(pick(Object.keys(SHAPES)));   // chocolate behind pillars was out of reach
        // past the first hundred (their moves are fitted one by one, TUNE): the pillars board and the beans were the walls of
        // the sweep (pillars 21 % against 49 %, beans 24 % against 49 %; after those, jelly 32 % and locks 34 %), so they get
        // more moves, and the wave's hard level is three moves short instead of six (it was 37 of the 99 walls of 101-400)
        var has2 = function (g) { return g1 === g || g2 === g; };
        if (n > 100) extra += (shp === 'pillars' ? 9 : 0) + (has2('beans') ? 3 * nb : 0) + (has2('jelly') ? 5 : 0) + (has2('locks') ? 4 : 0);
        var outDef = { moves: 22 + mvr + extra + (wave === 3 ? (n > 100 ? -3 : -6) : wave === 4 ? 6 : 0), goals: g1 === g2 ? [g1] : [g1, g2], specials: 3 + Math.min(3, (n / 15) | 0), shape: shp,   // jelly: pick(Object.keys(JELLY)), jelly2: j2,
          ice: pick(['middle', 'bottom', 'scatter']), iceN: 6 + Math.min(8, (n / 5) | 0), layers: n > 25 || r() < 0.4 ? 2 : 1, collect: 18 + Math.min(8, (n / 6) | 0),
          beans: nb, choc: cp, locks: 5 + Math.min(3, (n / 12) | 0),
          timers: tm, timer: 20, soda: (n % 10 === 0 && !has2('beans')) ? 3 : 0 };
        // deterministically weave in Water Current, Donut Glaze, and King Bubble on periodic levels (without touching PRNG or levels 26/27)
        if (n % 10 === 5 && !has2('beans') && !has2('choc') && !has2('locks') && shp === 'full') outDef.stream = { rows: [2, 3], dir: (n & 1) ? 1 : -1 };
        else if (n % 12 === 4 && !has2('beans') && !has2('choc') && !has2('locks')) { outDef.goals = ['glaze']; outDef.glaze = 'scatter'; outDef.glazeN = 12; outDef.moves = Math.max(24, outDef.moves); }
        else if (n % 12 === 8 && shp === 'full' && !has2('beans')) { outDef.goals = ['bubbles']; outDef.bubbles = 1 + (n > 60 ? 1 : 0); outDef.soda = 2; outDef.moves = Math.max(26, outDef.moves); }
        return outDef;
      }
      // personal records (each level's best points, each day's puzzle) and failed tries in a row (for the offer of help)
      var BEST_KEY = 'minkaCandyBestV1', FAIL_KEY = 'minkaCandyFailsV1';
      function store(k) { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (_e) { return {}; } }
      function keep(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_e) {} }
      function recKey() { return G.daily ? 'd' + today : String(G.level); }
      function fails(add) { var f = store(FAIL_KEY), k = recKey(); f = { k: k, n: f.k === k ? f.n || 0 : 0 }; if (add != null) { f.n = add ? f.n + 1 : 0; keep(FAIL_KEY, f); } return f.n; }
      function dailyDef() { return levelDef(21 + ((rng(seedOf('candy-daily:' + today))() * 30) | 0)); }
      var total = 0;   // today's points over all the levels played (the day's table)
      // Autosave (one run per player): the board, moves, goals, points, the generator's place and the rules' version,
      // written whenever the board stands still (a move resolved, a level laid) and on close, so the game opens where
      // it was left. A run from older rules (RUN_V) or another board width is dropped, not mended.
      var RUN_KEY = 'minkaCandyRunV1', RUN_V = 1;
      function runKey() { return RUN_KEY + '|' + (player || '?'); }
      function saveRun() {
        if (!SW || SIM || choosing || !G.board || !G.board.length) return;
        if (G.over) { try { localStorage.removeItem(runKey()); } catch (_e) {} return; }
        if (busy) return;   // half a move: the last still board stays saved
        keep(runKey(), { v: RUN_V, nx: NX, ny: NY, day: today, rs: G.rnd.get(), at: Date.now(), g: G });
      }
      // what is moving ends now, in order (a cascade, a sugar rush), as the logic would have it: then there is a still board to keep
      function finishNow() {
        if (SIM || !G.board) return;
        FF = true;
        try {
          if (G.rushing && rushStep) rushStep();
          for (var guard = 0; anim.length && guard < 5000; guard++) { var list = anim; anim = []; list.forEach(function (a) { a.each(1); if (a.done) a.done(); }); }
        } catch (_e) {}
        FF = false;
      }
      function resumeRun(o) {
        var r = store(runKey()), g = r.g;
        if (!g || r.v !== RUN_V || r.nx !== NX || r.ny !== NY || !g.board || g.over || !(g.moves > 0)) return false;   // out of moves: that try is over, a fresh board
        if (g.daily ? (r.day !== today || (o.level && !o.daily)) : (o.daily || (o.level && o.level !== g.level))) return false;
        var curDef = g.daily ? dailyDef() : levelDef(g.level);
        if (g.def) { g.def.soda = curDef.soda || 0; g.def.stream = curDef.stream || null; g.def.theme = curDef.theme || g.def.theme; }
        var isSoda = !!(curDef && curDef.soda);
        g.board.forEach(function (row) { row.forEach(function (c) { if (c) { c.dx = 0; c.dy = 0; c.k = 1; c.a = 1; c.sq = 0; delete c.spent; delete c.lift; if (!isSoda) delete c.bottle; if (c.t === 2 && g.set && g.set.indexOf(18) >= 0) c.t = 14; } }); });
        if (g.set && g.set.indexOf(18) >= 0) { g.set = g.set.map(function (t) { return t === 2 ? 14 : t; }); if (g.goal && g.goal.t === 2) g.goal.t = 14; }
        if (g.jellyTotal == null) g.jellyTotal = g.jellyLeft || 0;
        if (g.iceTotal == null) g.iceTotal = g.iceLeft || 0;
        if (g.chocTotal == null) g.chocTotal = g.chocLeft || 0;
        if (g.lockTotal == null) g.lockTotal = g.lockLeft || 0;
        if (g.glazeLeft == null) g.glazeLeft = 0;
        if (g.glazeTotal == null) g.glazeTotal = g.glazeLeft;
        if (g.bubbleNeed == null) g.bubbleNeed = 0;
        if (g.bubbleGot == null) g.bubbleGot = 0;
        if (g.bottlesNeed == null) g.bottlesNeed = 0;
        if (g.bottlesGot == null) g.bottlesGot = 0;
        g.stream = curDef && curDef.stream ? curDef.stream : null;
        g.streamDone = true;
        if (!g.jCrack) { g.jCrack = []; for (var cy = 0; cy < NY; cy++) { g.jCrack.push([]); for (var cx = 0; cx < NX; cx++) g.jCrack[cy].push(0); } }
        g.soda = isSoda ? (g.soda || curDef.soda) : 0;
        G = g; G.rnd = rng(1); G.rnd.set(r.rs); G.free = false; G.rushing = false;
        laid(); return true;
      }
      // o: { level, seed, daily: the day's puzzle, assist: the help the player chose after failing (said on its button) }
      function newLevel(o) {
        o = o || {};
        if (SW && !SIM && o.seed == null && !o.assist && resumeRun(o)) return;
        var daily = !!o.daily, lv = daily ? 0 : Math.min(MAX_LV, o.level || Math.max(1, levelsBest().level)), d = daily ? dailyDef() : levelDef(lv);
        var seed = o.seed != null ? o.seed >>> 0 : daily ? seedOf('candy-daily-board:' + today) : (Math.random() * 4294967296) >>> 0;
        var r = rng(seed), ss = sweetSet(r, daily ? 13 : lv);
        G = { rnd: r, board: [], score: 0, moves: d.moves, over: false, chain: 0, stars: 0, set: ss.set, extra: ss.extra, level: lv, lvFrom: 0, def: null, daily: daily, seed: seed, spNeed: 0, spGot: 0,
          goal: { t: -99, need: 0, got: 0, done: true }, starAt: [d.moves * 80, d.moves * 130, d.moves * 190], hole: [], jelly: [], jCrack: [], jellyLeft: 0, jellyTotal: 0, iceLeft: 0, iceTotal: 0,
          glazeLeft: 0, glazeTotal: 0, bubbleNeed: 0, bubbleGot: 0, bottlesNeed: 0, bottlesGot: 0, stream: d.stream || null, streamDone: true, soda: sodaStart(d) };
        G.lvNeed = G.starAt[0];   // (G.def is set once the board is laid: fresh() deals beans and countdowns only in play)
        var has = function (k) { return d.goals.indexOf(k) >= 0; }, holeAt = SHAPES[d.shape] || SHAPES.full, y, x;
        for (y = 0; y < NY; y++) { G.hole.push([]); for (x = 0; x < NX; x++) G.hole[y].push(!!holeAt(x, y)); }
        for (y = 0; y < NY; y++) { G.jelly.push([]); G.jCrack.push([]); for (x = 0; x < NX; x++) { var j = has('jelly') && !G.hole[y][x] && JELLY[d.jelly || 'all'](x, y) ? 1 : 0; G.jelly[y].push(j); G.jCrack[y].push(0); G.jellyLeft += j; } }
        G.jellyTotal = G.jellyLeft;
        G.jellyDone = !G.jellyLeft;
        for (y = 0; y < NY; y++) { G.board.push([]); for (x = 0; x < NX; x++) G.board[y].push(G.hole[y][x] ? { t: HOLE, s: '', dy: 0, k: 1, a: 1, sq: 0 } : fresh(x, y, true)); }
        if (has('ice')) {
          var spots = [];
          for (y = 1; y < NY; y++) for (x = 0; x < NX; x++) if (!G.hole[y][x] && (d.ice === 'middle' ? y === (NY >> 1) : d.ice === 'bottom' ? y === NY - 1 : true)) spots.push([x, y]);
          if (d.ice === 'scatter') { for (var i = spots.length - 1; i > 0; i--) { var jj = (r() * (i + 1)) | 0, t0 = spots[i]; spots[i] = spots[jj]; spots[jj] = t0; } spots = spots.slice(0, d.iceN || 8); }
          spots.forEach(function (q) { G.board[q[1]][q[0]] = { t: ICE, ice: d.layers || 1, s: '', dy: 0, k: 1, a: 1, sq: 0 }; G.iceLeft++; });
        }
        if (d.jelly2) for (y = 0; y < NY; y++) for (x = 0; x < NX; x++) if (G.jelly[y][x] && JELLY.center(x, y)) G.jelly[y][x] = 2;   // the middle twice
        var plain = function (fromRow) { var out = []; for (var yy = fromRow || 0; yy < NY; yy++) for (var xx = 0; xx < NX; xx++) { var c = G.board[yy][xx]; if (c && c.t >= 0 && !c.lock && !c.timer) out.push([xx, yy]); } for (var k = out.length - 1; k > 0; k--) { var m = (r() * (k + 1)) | 0, t1 = out[k]; out[k] = out[m]; out[m] = t1; } return out; };
        G.chocLeft = 0; G.lockLeft = 0; G.beanGot = 0; G.beanNeed = 0; G.beanSpawn = 0; G.timerSpawn = 0;
        if (has('choc')) {
          var cx0 = (NX - 1) / 2;
          for (y = 0; y < NY; y++) for (x = 0; x < NX; x++) {
            if (G.hole[y][x] || G.board[y][x].t < 0) continue;
            var on = d.choc === 'bottom' ? y >= NY - 2 && Math.abs(x - cx0) <= 2 : d.choc === 'corners' ? y >= NY - 2 && (x < 2 || x > NX - 3) : y === (NY >> 1) && Math.abs(x - cx0) <= 2;
            if (on) { G.board[y][x] = { t: CHOC, s: '', dy: 0, k: 1, a: 1, sq: 0 }; G.chocLeft++; }
          }
          // the ice may have taken every one of its places (tools/candy-scenarios.mjs: levels 668, 895, 980): then four
          // pieces of the lower rows are chocolate, so the goal is never met before the first move
          if (!G.chocLeft) { var alt = plain(NY - 2); if (!alt.length) alt = plain(0); alt.slice(0, 4).forEach(function (q) { G.board[q[1]][q[0]] = { t: CHOC, s: '', dy: 0, k: 1, a: 1, sq: 0 }; G.chocLeft++; }); }
        }
        if (has('locks')) plain(1).slice(0, d.locks || 6).forEach(function (q) { G.board[q[1]][q[0]].lock = true; G.lockLeft++; });
        if (d.timers) { plain(0).filter(function (q) { return q[1] < NY / 2; }).slice(0, d.timers).forEach(function (q) { G.board[q[1]][q[0]].timer = d.timer || 12; }); G.timerSpawn = d.timers; }
        if (has('beans')) {
          G.beanNeed = d.beans || 2;
          var tops = []; for (x = 0; x < NX; x++) if (!G.hole[0][x] && G.board[0][x].t >= 0) tops.push(x);
          for (var bi = 0; bi < Math.min(2, G.beanNeed) && tops.length; bi++) { var bx = tops.splice((r() * tops.length) | 0, 1)[0]; G.board[0][bx] = { t: BEAN, s: '', dy: 0, k: 1, a: 1, sq: 0 }; }
          G.beanSpawn = G.beanNeed - Math.min(2, G.beanNeed);
        }
        if (has('glaze')) {
          var gSpots = [];
          for (y = 1; y < NY - 1; y++) for (x = 0; x < NX; x++) {
            var gc0 = G.board[y][x];
            if (G.hole[y][x] || !gc0 || gc0.t < 0 || gc0.lock || gc0.timer) continue;
            var gOn = d.glaze === 'middle' ? (y >= 2 && y <= 3 && x >= 1 && x <= NX - 2)
              : d.glaze === 'sides' ? ((x <= 1 || x >= NX - 2) && y >= 1 && y <= NY - 2)
              : true;
            if (gOn) gSpots.push([x, y]);
          }
          if (d.glaze === 'scatter') {
            for (var gi = gSpots.length - 1; gi > 0; gi--) { var gj = (r() * (gi + 1)) | 0, gt = gSpots[gi]; gSpots[gi] = gSpots[gj]; gSpots[gj] = gt; }
            gSpots = gSpots.slice(0, d.glazeN || 10);
          }
          gSpots.forEach(function (q) { G.board[q[1]][q[0]].glaze = d.glaze2 ? 2 : 1; G.glazeLeft++; });
        }
        if (has('bubbles')) {
          G.bubbleNeed = d.bubbles || 1; G.bubbleGot = 0;
          var bCols = [];
          for (x = 0; x < NX; x++) { for (var by0 = NY - 1; by0 >= 0 && G.hole[by0][x]; by0--); if (by0 >= 2 && G.board[by0][x] && G.board[by0][x].t >= 0) bCols.push([x, by0]); }
          bCols.sort(function (a, b) { return Math.abs(a[0] - (NX - 1) / 2) - Math.abs(b[0] - (NX - 1) / 2); });
          for (var kb = 0; kb < Math.min(G.bubbleNeed, bCols.length); kb++) {
            var bpos = bCols[kb];
            G.board[bpos[1]][bpos[0]] = { t: BUBBLE, s: '', dx: 0, dy: 0, k: 1, a: 1, sq: 0 };
          }
          G.bubbleNeed = Math.min(G.bubbleNeed, bCols.length);
        }
        if (has('soda')) { G.bottlesNeed = d.bottles || 4; G.bottlesGot = 0; if (!G.soda) G.soda = 3; }
        if (has('collect')) G.goal = { t: G.set[(r() * G.set.length) | 0], need: d.collect || 20, got: 0, done: false };
        if (!hasMove()) shuffle();
        G.iceTotal = G.iceLeft; G.chocTotal = G.chocLeft; G.lockTotal = G.lockLeft; G.glazeTotal = G.glazeLeft;
        seedBottles();
        if (d.goals.indexOf('specials') >= 0) G.spNeed = d.specials || 3;
        if (o.assist) {   // chosen by the player after two failed tries: three more moves, one striped piece, the goal's kind a little more often
          G.moves += 3; G.assisted = true;
          var pa = plain(); if (pa.length) G.board[pa[0][1]][pa[0][0]].s = G.rnd() < 0.5 ? 'h' : 'v';
          if (G.goal.t >= 0) G.wt = G.set.map(function (t) { return t === G.goal.t ? 1.3 : 1; });
        }
        G.def = d; laid(); saveRun();
      }
      function laid() {
        applyTheme();
        buildChips();
        fx.parts = []; fx.floats = []; fx.beams = []; fx.rings = []; fx.bubbles = []; fx.blooms = []; fx.pix = []; fx.chunks = []; fx.cracks = []; fx.fly = []; fx.stamp = null; fx.word = null; hint = null; idleAt = performance.now();
        sodaReset();
        var old = !choosing && w.el.querySelector('.sw-over'); if (old) old.remove();   // "Kas spēlē?" stays over a board laid under it
        if (G.goal.t >= 0) goalIcon();
        busy = false; paintBar(); draw(); if (!choosing) swIntro();
      }
      // what is left of a goal (0: done)
      function leftOf(k) {
        return k === 'jelly' ? G.jellyLeft : k === 'ice' ? G.iceLeft : k === 'collect' ? G.goal.need - G.goal.got : k === 'beans' ? G.beanNeed - G.beanGot
          : k === 'choc' ? G.chocLeft : k === 'locks' ? G.lockLeft : k === 'specials' ? G.spNeed - G.spGot
          : k === 'soda' ? Math.max(0, (G.bottlesNeed || 0) - (G.bottlesGot || 0))
          : k === 'glaze' ? (G.glazeLeft || 0)
          : k === 'bubbles' ? Math.max(0, (G.bubbleNeed || 0) - (G.bubbleGot || 0))
          : G.starAt[0] - G.score;
      }
      function goalFrac(k) {
        var tot = k === 'jelly' ? Math.max(G.jellyTotal || 0, G.jellyLeft)
          : k === 'ice' ? Math.max(G.iceTotal || 0, G.iceLeft)
          : k === 'collect' ? G.goal.need
          : k === 'beans' ? G.beanNeed
          : k === 'choc' ? Math.max(G.chocTotal || 0, G.chocLeft)
          : k === 'locks' ? Math.max(G.lockTotal || 0, G.lockLeft)
          : k === 'soda' ? (G.bottlesNeed || 0)
          : k === 'glaze' ? Math.max(G.glazeTotal || 0, G.glazeLeft || 0)
          : k === 'bubbles' ? (G.bubbleNeed || 0)
          : k === 'specials' ? G.spNeed : 0;
        if (!tot) return null;
        return [Math.max(0, Math.min(tot, tot - Math.max(0, leftOf(k)))), tot];
      }
      function levelMet() { return G.def.goals.every(function (k) { return leftOf(k) <= 0; }); }
      // SW helpers for the board's things
      function beansOn() { var n = 0; G.board.forEach(function (r) { r.forEach(function (c) { if (c && c.t === BEAN) n++; }); }); return n; }
      // a bean on the lowest cell of its column leaves the board (and counts); then the rest falls
      function dropBeans(made) {
        var out = [];
        for (var x = 0; x < NX; x++) { for (var y = NY - 1; y >= 0 && G.board[y][x] && G.board[y][x].t === HOLE; y--); if (y >= 0 && G.board[y][x] && G.board[y][x].t === BEAN) out.push([x, y]); }
        if (!out.length) return false;
        busy = true; G.beanGot += out.length; G.score += 300 * out.length;
        out.forEach(function (q) { floatText(q[0], q[1], '+300', '#ffd75e', 1.3); burst(q[0], q[1], '#8a5a2c', 10); });
        snd('goal');
        paintBar();
        tween(220, function (k) { out.forEach(function (q) { var c = G.board[q[1]][q[0]]; c.dy = k * 0.6; c.a = 1 - k; }); }, function () {
          out.forEach(function (q) { G.board[q[1]][q[0]] = null; });
          fall(function () { resolve(made); });
        });
        return true;
      }
      function lockBreak(x, y) { burst(x, y, '#5b3a52', 8); snd('lock'); }
      function chocBreak(x, y) { burst(x, y, '#7a4a22', 9); snd('choc'); }
      function glazeBreak(x, y) { sodaSplash(x, y, '#ff6fb6', 8); burst(x, y, '#ff9ad2', 6, 0.35); snd('crumb'); }
      // King Monster Bubble: floats upward when matched below/beside, exits from the top playable cell of its column
      function liftBubbles(made) {
        var exit = [], rises = [];
        for (var y = 0; y < NY; y++) for (var x = 0; x < NX; x++) {
          var c = G.board[y][x];
          if (!c || c.t !== BUBBLE) continue;
          var ty = y - 1;
          while (ty >= 0 && G.board[ty][x] && G.board[ty][x].t === HOLE) ty--;
          if (ty < 0) { exit.push([x, y]); continue; }
          if (c.lift) {
            c.lift = false;
            var above = G.board[ty][x];
            if (above && !fixed(above) && above.t !== BUBBLE) rises.push([x, y, ty]);
            else { sodaSplash(x, y, '#9cf4ff', 4); }
          }
        }
        if (exit.length) {
          busy = true; G.bubbleGot = (G.bubbleGot || 0) + exit.length; G.score += 400 * exit.length;
          exit.forEach(function (q) { floatText(q[0], q[1], 'Karalis brīvs! +400', '#9cf4ff', 1.25); sodaSplash(q[0], q[1], '#7ef0e6', 12); });
          snd('goal', 2); paintBar();
          tween(260, function (k) { exit.forEach(function (q) { var c = G.board[q[1]][q[0]]; if (c) { c.dy = -k * 0.9; c.a = 1 - k; } }); }, function () {
            exit.forEach(function (q) { G.board[q[1]][q[0]] = null; });
            fall(function () { resolve(made); });
          });
          return true;
        }
        if (!rises.length) return false;
        busy = true;
        var pairs = [];
        rises.forEach(function (q) {
          var bx = q[0], by = q[1], ty2 = q[2], bub = G.board[by][bx], abv = G.board[ty2][bx];
          swapIn(bx, by, bx, ty2);
          bub.dy = by - ty2; if (abv) abv.dy = ty2 - by;
          pairs.push([bub, by - ty2, abv, ty2 - by]);
          sodaSplash(bx, ty2, '#a8f0ff', 6);
        });
        snd('special', 1, 0.55);
        tween(230, function (k) {
          var e = 1 - Math.pow(1 - k, 2.2);
          pairs.forEach(function (p) { p[0].dy = p[1] * (1 - e); if (p[2]) p[2].dy = p[3] * (1 - e); });
        }, function () {
          pairs.forEach(function (p) { p[0].dy = 0; if (p[2]) p[2].dy = 0; });
          resolve(made);
        });
        return true;
      }
      // Water Current: shifts movable pieces in stream rows by 1 cell in current's direction after each move
      function shiftStream(done) {
        if (!G.stream || !G.stream.rows || !G.stream.rows.length) return false;
        var dir = G.stream.dir < 0 ? -1 : 1, moved = [];
        G.stream.rows.forEach(function (ry) {
          if (ry < 0 || ry >= NY) return;
          var xs = [];
          for (var x = 0; x < NX; x++) { var c = G.board[ry][x]; if (c && !stays(c)) xs.push(x); }
          if (xs.length < 2) return;
          var pcs = xs.map(function (x) { return G.board[ry][x]; });
          for (var i = 0; i < xs.length; i++) {
            var fromIdx = dir > 0 ? (i - 1 + xs.length) % xs.length : (i + 1) % xs.length;
            var piece0 = pcs[fromIdx], toX = xs[i], fromX = xs[fromIdx];
            var off = fromX - toX;
            if (Math.abs(off) > 1) off = -dir;   // smooth wrap entry from stream edge
            piece0.dx = off;
            G.board[ry][toX] = piece0;
            moved.push([piece0, off]);
          }
          if (!SIM && !RM) sodaSplash(dir > 0 ? xs[0] : xs[xs.length - 1], ry, '#6be0ff', 3);
        });
        if (!moved.length) return false;
        busy = true;
        tween(210, function (k) {
          var e = 1 - Math.pow(1 - k, 2);
          moved.forEach(function (m) { m[0].dx = m[1] * (1 - e); });
        }, function () {
          moved.forEach(function (m) { m[0].dx = 0; });
          done();
        });
        return true;
      }
      // the countdowns go down by one a move; true when one reached 0
      function tickTimers() {
        var boom = false;
        G.board.forEach(function (r) { r.forEach(function (c) { if (c && c.timer) { c.timer--; if (c.timer <= 0) boom = true; } }); });
        return boom;
      }
      // no chocolate broken this move: it takes a sweet beside it
      function spreadChoc() {
        // it grows after two moves in a row that did not touch it (tools/candy-sim.mjs: after every one it outran the player)
        if (!G.chocLeft || G.chocHit) { G.chocIdle = 0; return; }
        G.chocIdle = (G.chocIdle || 0) + 1; if (G.chocIdle < 2) return;
        G.chocIdle = 0;
        var can = [];
        G.board.forEach(function (r, y) { r.forEach(function (c, x) { if (!c || c.t !== CHOC) return;
          [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var q = at(x + d[0], y + d[1]); if (q && q.t >= 0 && !q.s && !q.lock && !q.timer) can.push([x + d[0], y + d[1]]); }); }); });
        if (!can.length) return;
        var p = can[(G.rnd() * can.length) | 0];
        G.board[p[1]][p[0]] = { t: CHOC, s: '', dy: 0, k: 0.3, a: 1, sq: 0 }; G.chocLeft++;
        var c = G.board[p[1]][p[0]]; tween(240, function (k) { c.k = 0.3 + 0.7 * backOut(k); }, null);
        snd('choc', 0, 0.7); paintBar(); kick();
        if (!hasMove()) { shuffle(); kick(); }
      }
      // the level's goals in words (the start card, the near miss)
      function goalWords(left) {
        return G.def.goals.map(function (k) {
          if (k === 'jelly') return left ? G.jellyLeft + ' želejas/ledus kluči' : 'Atbrīvo visus mini-mošķīšus';
          if (k === 'ice') return left ? G.iceLeft + ' ledus kubi' : 'Salauz visus ledus kubus (' + G.iceLeft + ')';
          if (k === 'collect') return left ? (G.goal.need - G.goal.got) + ' ' + PMANY[G.goal.t] : 'Savāc ' + G.goal.need + ' ' + PMANY[G.goal.t];
          if (k === 'beans') return left ? (G.beanNeed - G.beanGot) + ' kafijas pupiņas' : 'Nogādā lejā ' + G.beanNeed + ' kafijas pupiņas';
          if (k === 'choc') return left ? G.chocLeft + ' šokolādes gabali' : 'Notīri visu sīrupu/šokolādi';
          if (k === 'locks') return left ? G.lockLeft + ' slēdzenes' : 'Atbrīvo ' + G.lockLeft + ' saslēgtās konfektes';
          if (k === 'soda') return left ? leftOf('soda') + ' sodas pudeles' : 'Pacel sodu (' + G.bottlesNeed + ' pudeles)';
          if (k === 'glaze') return left ? G.glazeLeft + ' glazūras lauciņi' : 'Notīri visu virtuļu glazūru';
          if (k === 'bubbles') return left ? leftOf('bubbles') + ' Karalis burbulī' : 'Pacel Karali Mošķīti līdz augšai';
          if (k === 'specials') return left ? (G.spNeed - G.spGot) + ' speciālās' : 'Izveido ' + G.spNeed + ' speciālās konfektes (4 vai 5 rindā, L vai T)';
          return left ? (G.starAt[0] - G.score) + ' punkti' : 'Savāc ' + G.starAt[0] + ' punktus';
        });
      }
      function sheet(html, onClick) {
        var old = w.el.querySelector('.sw-over'); if (old) old.remove();
        // one card for another (Rekordi, Karte from the door): no fade in, the game was seen through it for a moment
        var o = el('div', 'sw-over' + (old ? ' is-swap' : ''), '<div class="sw-card">' + html + '</div>');
        // leaving: a short fade and settle, then gone (the board was not reachable under it)
        o.addEventListener('click', function (e) {
          var b = e.target.closest('button'); if (!b || o.classList.contains('is-out')) return;
          o.classList.add('is-out'); setTimeout(function () { o.remove(); }, window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180); onClick(b.dataset.x);
        });
        (SW && w.el.querySelector('.sw-candy.sw-hud') || w.el.querySelector('.pc98-well')).appendChild(o);   // the sweet game: over the whole game (HUD and board), centred
        overEl = o; hint = null;
        return o;
      }
      // the start card: what this level asks, in plain words; a tap starts it
      // the jelly as it is met on the board: a sweet sitting on its pink cell (the start card's picture)
      function jellyArt() {
        if (C3 && C3.mini_ice) return '<img alt="" src="' + C3.mini_ice.toDataURL() + '">';
        var c = canvas(160, 160), q = c.getContext('2d'); q.imageSmoothingEnabled = true; q.imageSmoothingQuality = 'high';
        q.drawImage(swJelly(1), 0, 0, 160, 160); var t = G.set[G.set.length - 1]; if (t != null && art(t)) q.drawImage(C2 && C2['p' + t] || art(t), 20, 18, 120, 120);   // (2.0: the full-size sprite, not the cell-sized one)
        return '<img alt="" src="' + c.toDataURL() + '">';
      }
      function swIntro() {
        var icon = G.goal.t >= 0 ? '<img alt="" src="' + art(G.goal.t).toDataURL() + '">' : '';
        // the goal shown, nothing more (the user: less text): the level, each goal's picture large with two or three words,
        // Sākt; the day's puzzle and the sound two small icons in the corner (the moves are on the HUD's flower)
        var SHORT = { jelly: 'Atbrīvo mošķīšus', ice: 'Salauz ledu', beans: 'Nogādā pupiņas', choc: 'Notīri šokolādi', locks: 'Atbrīvo konfektes', soda: 'Pacel sodu', glaze: 'Notīri glazūru', bubbles: 'Pacel Karali', specials: 'Izveido ' + G.spNeed + ' speciālās', score: 'Savāc ' + G.starAt[0] + ' punktus' };
        var goals = G.def.goals.map(function (k, i) {
          var word = k === 'collect' ? 'Savāc ' + G.goal.need : k === 'ice' ? 'Salauz ' + G.iceLeft + ' kubus' : k === 'soda' ? 'Sodas pudeles: ' + G.bottlesNeed : k === 'glaze' ? 'Glazūra: ' + G.glazeLeft : SHORT[k] || '';
          return '<div class="sw-gbig" style="--i:' + i + '"><span class="sw-gart">' + (k === 'collect' ? icon : k === 'jelly' && SW && HQ ? jellyArt() : kindIcon(k)) + '</span><b>' + word + '</b></div>'; }).join('');
        var ICO = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; };
        var mechNote = G.def.soda ? 'Sodas līmenis: pudeles ceļ sodu, sodā konfektes peld uz augšu'
          : G.def.stream ? 'Ūdens straume: pēc katra gājiena vidējās rindas slīd ' + (G.def.stream.dir < 0 ? 'pa kreisi' : 'pa labi')
          : G.def.goals.indexOf('bubbles') >= 0 ? 'Burbulis ceļas uz augšu, kad savieno konfektes zem vai blakus tam'
          : G.def.goals.indexOf('glaze') >= 0 ? 'Lipīgā glazūra: notīri to, veidojot kombinācijas blakus tai' : '';
        sheet((SW ? '<button type="button" class="sw-who" data-x="who" title="Mainīt spēlētāju"><i class="sw-ava">' + esc(player ? ava(player) : '?') + '</i><span>' + esc(player || 'Kas spēlē?') + '</span></button>' : '')
          + '<div class="sw-cardtools">' + (SW ? '<button type="button" class="sw-ib" data-x="map" title="Līmeņu karte" aria-label="Līmeņu karte">' + ICO('M15 4 9 2 3 4v18l6-2 6 2 6-2V2zm-1 2.2v13.5l-4-1.3V4.9zM5 5.4l3-1v13.5l-3 1zm11 14.2V6.1l3-1v13.5z') + '</button>' : '') + (G.daily ? '' : '<button type="button" class="sw-ib" data-x="daily" title="Dienas mīkla" aria-label="Dienas mīkla">' + ICO('M7 2v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2zM5 9h14v11H5zm2 2v4h4v-4z') + '</button>')
          + '<button type="button" class="sw-ib" data-x="sfx" aria-pressed="' + !sfxOff + '" title="Skaņa" aria-label="Skaņa ' + (sfxOff ? 'izslēgta' : 'ieslēgta') + '">' + ICO(sfxOff ? 'M3 9v6h4l5 5V4L7 9zm13.6 3 2.7-2.7-1.4-1.4-2.7 2.7-2.7-2.7-1.4 1.4 2.7 2.7-2.7 2.7 1.4 1.4 2.7-2.7 2.7 2.7 1.4-1.4z' : 'M3 9v6h4l5 5V4L7 9zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z') + '</button></div>'
          + '<span class="sw-eyebrow">' + (G.daily ? 'Dienas mīkla' : 'Līmenis ' + G.level) + '</span>'
          + '<div class="sw-goalset" data-n="' + G.def.goals.length + '">' + goals + '</div>'
          + (G.def.timers ? '<p class="sw-bombs"><i class="sw-k-timer">' + (G.def.timer || 12) + '</i>Saliec bumbas laikā</p>' : '')
          + (mechNote ? '<p class="sw-sodanote">' + mechNote + '</p>' : '')
          + '<button type="button" class="sw-go" data-x="go">Sākt</button>', function (x) {
            if (x === 'who') { whoSheet(); return; }
            if (x === 'map') { mapSheet(); return; }
            if (x === 'sfx') { sfxOff = !sfxOff; try { localStorage.setItem('minkaCandySfxOff', sfxOff ? '1' : '0'); } catch (_e) {} var hb = w.el.querySelector('[data-c="snd"]'); if (hb) { hb.setAttribute('aria-pressed', String(!sfxOff)); hb.innerHTML = sndIco(); } swIntro(); return; }
            if (x === 'daily') { newLevel({ daily: true }); if (w.refit) w.refit(); } kick(); });
      }
      // made: stars by points, the next level opened, today's points to the day's table
      function levelDone() {
        G.over = true; total += G.score; hint = null;
        saveRun();   // the level is over: its kept run goes
        var n = Math.max(1, G.starAt.filter(function (v) { return G.score >= v; }).length);
        var best = store(BEST_KEY), was = best[recKey()] || 0, rec = G.score > was;
        if (rec) { best[recKey()] = G.score; keep(BEST_KEY, best); }
        fails(false);
        var earned = SW && n === 3 && !G.daily && (starsOf()[G.level] || 0) < 3;   // the first three stars on this level
        if (SW && G.daily) { var dp = store('minkaCandyDailyPrizeV1'), who = player || '?'; if (dp[who] !== today) { dp[who] = today; keep('minkaCandyDailyPrizeV1', dp); earned = true; } }
        if (!G.daily) {
          saveStars(G.level, n);
          if (levelsBest().level <= G.level) { try { localStorage.setItem(lvKey(), JSON.stringify({ level: Math.min(MAX_LV, G.level + 1) })); } catch (_e) {} }
        }
        social.post(total);
        var prize = earned ? giveBoost() : '', last = !G.daily && G.level >= MAX_LV;
        if (SW) recordPlay(G.score, n);
        snd('win');
        if (SW) confetti();
        if (rec && was) sticker('JAUNS REKORDS!', 'rose', true, true);
        setTimeout(function () { if (wins.candy) sheet('<span class="sw-eyebrow">' + (G.daily ? 'Dienas mīkla' : 'Līmenis ' + G.level) + '</span><b class="sw-head">Izdevās!</b><p class="sw-big-stars">' + [0, 1, 2].map(function (i) { return '<i class="' + (i < n ? 'on' : '') + '" style="--d:' + (i * 180) + 'ms">★</i>'; }).join('') + '</p>'
          + '<span class="sw-note">' + G.score + ' punkti' + (rec && was ? ': jauns rekords!' : !rec ? ' (rekords ' + was + ')' : '') + '</span>'
          + (prize ? '<span class="sw-prize"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#' + BOOSTS.filter(function (k) { return k[1] === prize; })[0][2] + '"/></svg>Balva: ' + prize + ' +1</span>' : '')
          + (last ? '<span class="sw-note">Visi ' + MAX_LV + ' līmeņi izieti! Zvaigznes var uzlabot kartē.</span>' : '')
          + '<button type="button" class="sw-go" data-x="next">' + (last ? 'Līmeņu karte' : G.daily ? 'Uz līmeņiem' : 'Nākamais līmenis') + '</button>', function () { if (last) { mapSheet(); return; } newLevel(); if (w.refit) w.refit(); kick(); }); }, SW ? 200 : 0);   // the summary almost at once, the confetti under it
      }
      function iceCrack(x, y, gone) {
        if (SW && !RM) fx.cracks.push({ x: x, y: y, life: 1 });
        for (var i = 0; i < (gone ? 14 : 8) * QMUL[Q] && fx.parts.length < QCAP[Q]; i++) {
          var an = Math.random() * Math.PI * 2, sp = 1.6 + Math.random() * 3.8, p = part();
          p.kind = SW ? 'shard' : ''; p.x = (x + 0.5) * CELL; p.y = (y + 0.5) * CELL; p.vx = Math.cos(an) * sp; p.vy = Math.sin(an) * sp - 2.2; p.life = 1; p.fade = 1.5; p.col = i % 3 ? '#e8faff' : '#9ee4ff'; p.s = 3 + (Math.random() * 3.5 | 0); p.star = false; p.rot = Math.random() * 6.28; p.vr = (Math.random() - 0.5) * 12;
        }
        snd('ice', gone ? 0 : 2, gone ? 1 : 0.7);
      }
      // SW: each level's stars, the levels' path, the days in a row, the day's place among colleagues
      var STARS_KEY = 'minkaCandyStarsV1', STREAK_KEY = 'minkaCandyStreakV1';
      function starsOf() { try { return JSON.parse(localStorage.getItem(STARS_KEY + (player ? '|' + player : '')) || '{}') || {}; } catch (_e) { return {}; } }
      function saveStars(lv, n) { var st = starsOf(); if ((st[lv] || 0) >= n) return; st[lv] = n; try { localStorage.setItem(STARS_KEY + (player ? '|' + player : ''), JSON.stringify(st)); } catch (_e) {} }
      function paintPath() {
        var host = w.el.querySelector('.sw-path'); if (!host) return;
        var st = starsOf(), html = '';
        for (var lv = Math.max(1, G.level - 2), end = lv + 5; lv < end; lv++) {
          var k = lv < G.level ? 'is-done' : lv === G.level ? 'is-now' : 'is-next', n = st[lv] || 0;
          var dots = lv < G.level ? '<s>' + [0, 1, 2].map(function (d) { return '<u' + (d < (n || 1) ? ' class="on"' : '') + '></u>'; }).join('') + '</s>' : '';
          html += '<i class="' + k + '" title="Līmenis ' + lv + (lv < G.level ? ': ' + (n || 1) + ' no 3 zvaigznēm' : lv === G.level ? ': tagad' : '') + '"><b>' + lv + '</b>' + dots + '</i>';
        }
        host.innerHTML = html;
      }
      function streak() {
        var st = { last: '', n: 0 }; try { st = JSON.parse(localStorage.getItem(STREAK_KEY) || 'null') || st; } catch (_e) {}
        if (st.last !== today) { st.n = st.last && daysSince(st.last, today) === 1 ? st.n + 1 : 1; st.last = today; try { localStorage.setItem(STREAK_KEY, JSON.stringify(st)); } catch (_e) {} }
        return st.n;
      }
      var social = {
        top: null, sent: 0,
        post: function (score) {
          var a = api(); if (!a || score <= social.sent) return;
          social.sent = score;
          submit(score).then(function () { social.load(); }, function () {});
        },
        load: function () {
          var a = api(); if (!a) return;
          a.apiFetch('/api/candy?day=' + today + '&name=' + encodeURIComponent((SW && player) || me.name || 'Anonīms')).then(function (r) { return r.json(); }).then(function (d) { if (d && d.ok) { social.top = d.top || []; social.paint(); } }).catch(function () {});
        },
        paint: function () {
          var host = w.el.querySelector('.sw-rank'); if (!host || !social.top) return;
          var t = social.top, mine = -1;
          t.forEach(function (e, i) { if (e.me) mine = i; });
          var line;
          if (!t.length) line = 'Šodien vēl neviens. Esi pirmais!';
          else if (mine < 0) line = 'Līderis šodien: <b>' + esc(t[0].name) + '</b> ' + t[0].score;
          else if (mine === 0) line = '<b>Tu esi 1. šodien</b>' + (t[1] ? ' ar ' + (t[0].score - t[1].score) + ' punktu pārsvaru' : '');
          else line = '<b>' + (mine + 1) + '. vieta šodien</b>: līdz ' + mine + '. trūkst ' + (t[mine - 1].score - t[mine].score + 1);
          host.innerHTML = line;
          var top = w.el.querySelector('.sw-top');
          if (top) top.innerHTML = t.slice(0, 5).map(function (e, i) { return '<li' + (e.me ? ' class="is-me"' : '') + '><i>' + (i + 1) + '</i><span>' + esc(e.name) + '</span><b>' + e.score + '</b></li>'; }).join('');
        }
      };
      function submit(score) {
        var a = api(); if (!a || !score) return Promise.reject();
        return a.apiFetch('/api/candy', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ day: today, score: score, name: (SW && player) || me.name || 'Anonīms' }) });
      }
      function table(head) {
        var a = api(), id = 'table';
        var t = win(id, 'Dienas tabula', 'trophy', '<div class="pc98-table"><p>' + esc(head || 'Šodienas labākie') + '</p><ol class="pc98-top"><li>Ielādē…</li></ol></div><div class="pc98-btns"><button type="button" class="pc98-btn is-default">Labi</button></div>', 300, 420, 70);
        t.el.querySelector('.pc98-btn').addEventListener('click', function () { closeWin(id); });
        var list = t.el.querySelector('.pc98-top');
        if (head) t.el.querySelector('p').textContent = head;
        if (!a) { list.innerHTML = '<li>Tavs rekords šodien: ' + best + '</li>'; return; }
        a.apiFetch('/api/candy?day=' + today + '&name=' + encodeURIComponent((SW && player) || me.name || 'Anonīms')).then(function (r) { return r.json(); }).then(function (d) {
          if (!d || !d.ok) throw new Error();
          list.innerHTML = d.top.length ? d.top.map(function (e) { return '<li' + (e.me ? ' class="is-me"' : '') + '><span>' + esc(e.name) + '</span><b>' + e.score + '</b></li>'; }).join('') : '<li>Šodien vēl neviens nav spēlējis. Esi pirmais!</li>';
        }).catch(function () { list.innerHTML = '<li>Tavs rekords šodien: ' + best + '</li>'; });
      }
      function help() {
        var id = 'help';
        var row = function (draw, text) { return '<li><span class="pc98-hico">' + draw + '</span><span>' + text + '</span></li>'; };
        var t = win(id, 'Kā spēlēt?', 'candy', '<div class="pc98-table"><ul class="pc98-help">'
          + row('3', 'Samaini divas blakus konfektes, lai 3 vai vairāk vienādas būtu rindā.')
          + row('4', '4 rindā: rentgens. Notīra visu rindu vai kolonnu.')
          + row('L', 'L vai T forma: kafijas sprādziens. Notīra 3×3.')
          + row('5', '5 rindā: MR bumba. Samaini ar konfekti, un visas tās krāsas pazūd.')
          + row('★', 'Zelta krūzīte: +2 gājieni.')
          + row('+', 'Divas speciālās kopā: kombo (krusts, 3 rindas, 5×5, viss laukums).')
          + row('◎', 'Dienas mērķis augšā: savāc konfektes, un +1000. Beigās speciālās uzsprāgst bonusā.')
          + row('▢', 'Rozā želeja: saliec konfektes virs tās. Visa želeja nost: +2000.')
          + row('★', 'Zvaigznes: 1500, 3000 un 5000 punkti.')
          + '</ul></div><div class="pc98-btns"><button type="button" class="pc98-btn is-default">Labi</button></div>', 420, 380, 60);
        t.el.querySelector('.pc98-btn').addEventListener('click', function () { closeWin(id); });
      }

      /* ── effects ── */
      // a burst of sparks in the piece's colour, lasting dur s (a plain three short, a big one longer); pooled objects,
      // never more than the quality's cap alive
      var TWINKLE = typeof Path2D === 'function' ? new Path2D('M20 0Q22 17 40 20Q22 23 20 40Q18 23 0 20Q18 17 20 0Z') : null, atlas = {};
      function twinkle(col) { if (atlas[col]) return atlas[col]; var c = canvas(40, 40), q = c.getContext('2d'); q.fillStyle = col; if (TWINKLE) q.fill(TWINKLE); return (atlas[col] = c); }
      // 2.0 chips: four turns of one rendered piece in a strip (64 px each), tinted once per colour and kept: hard candy in
      // the sweet's colour, ice shards for ice, chocolate for chocolate and beans
      var bits = {};
      function c2Bits(col) {
        if (bits[col]) return bits[col];
        var src = col === '#d8f3ff' ? C2.fx_ice : col === '#7a4a22' || col === '#8a5a2c' ? C2.fx_choc : C2.fx_shard, c = canvas(256, 64), q = c.getContext('2d');
        var lay = function () { for (var i = 0; i < 4; i++) { q.save(); q.translate(32 + i * 64, 32); q.rotate(i * Math.PI / 2 + 0.4); q.drawImage(src, -30, -30, 60, 60); q.restore(); } };
        lay();
        if (src === C2.fx_shard && col !== '#ffffff') {
          q.globalCompositeOperation = 'multiply'; q.fillStyle = col === '#5b3a52' ? '#9a2a40' : col; q.fillRect(0, 0, 256, 64);   // liquorice: a red one
          q.globalCompositeOperation = 'destination-in'; lay();
          q.globalCompositeOperation = 'screen'; q.globalAlpha = 0.35; lay();   // its white shine back
        }
        return (bits[col] = c);
      }
      var blooms = {};
      function c2Bloom(col) {   // a white sugar core, the sweet's colour round it, nothing at the edge
        if (blooms[col]) return blooms[col];
        var c = canvas(128, 128), q = c.getContext('2d'), a = q.createRadialGradient(64, 64, 0, 64, 64, 64);
        a.addColorStop(0, 'rgba(255,255,255,.85)'); a.addColorStop(0.18, col + 'a0'); a.addColorStop(0.5, col + '38'); a.addColorStop(1, col + '00');
        q.fillStyle = a; q.fillRect(0, 0, 128, 128); return (blooms[col] = c);
      }
      var c2wv = null;   // (not "wave": that name is taken in this scope)
      function c2Wave() {
        if (c2wv) return c2wv;
        c2wv = canvas(256, 256); var q = c2wv.getContext('2d'), a = q.createRadialGradient(128, 128, 0, 128, 128, 128);
        a.addColorStop(0.55, 'rgba(255,255,255,0)'); a.addColorStop(0.8, 'rgba(255,250,235,.9)'); a.addColorStop(0.9, 'rgba(255,143,196,.6)'); a.addColorStop(1, 'rgba(255,143,196,0)');
        q.fillStyle = a; q.fillRect(0, 0, 256, 256); return c2wv;
      }
      function part() { if (RM) return { conf: false, kind: '', rot: 0, vr: 0, ph: 0 }; var p = pool.pop() || {}; p.conf = false; p.kind = ''; p.rot = 0; p.vr = 0; p.ph = 0; fx.parts.push(p); return p; }
      function burst(x, y, col, n, dur) {
        n = RM ? 0 : Math.round(n * QMUL[Q]);
        for (var i = 0; i < n && fx.parts.length < QCAP[Q]; i++) {
          var an = Math.random() * Math.PI * 2, sp = 1.5 + Math.random() * 3.5, p = part();
          p.x = (x + 0.5) * CELL; p.y = (y + 0.5) * CELL; p.vx = Math.cos(an) * sp; p.vy = Math.sin(an) * sp - 2; p.life = 1; p.fade = 1 / (dur || 0.6);
          p.col = col; p.s = 2 + (Math.random() * 3 | 0); p.star = Math.random() < 0.35; p.f = (Math.random() * 4) | 0;
        }
      }
      // juicy soda splash droplets & rising fizzy bubbles (when matching inside soda or popping a soda bottle)
      function sodaSplash(x, y, col, n) {
        if (!SW || RM || SIM) return;
        var m = Math.max(2, Math.round((n || 6) * QMUL[Q]));
        for (var i = 0; i < m && fx.parts.length < QCAP[Q]; i++) {
          var isBub = i % 2 === 0, an = -Math.PI * (0.15 + Math.random() * 0.7), sp = (isBub ? 0.6 : 1.8) + Math.random() * (isBub ? 1.4 : 3.2), p = part();
          p.kind = isBub ? 'bubble' : 'splash';
          p.x = (x + 0.25 + Math.random() * 0.5) * CELL; p.y = (y + 0.25 + Math.random() * 0.5) * CELL;
          p.vx = isBub ? (Math.random() - 0.5) * 0.9 : Math.cos(an) * sp;
          p.vy = isBub ? -(1.2 + Math.random() * 1.8) : Math.sin(an) * sp - 1.2;
          p.life = 1; p.fade = isBub ? 0.85 : 1.65; p.col = isBub ? '#ffffff' : (col || '#f062e8');
          p.s = isBub ? 2.5 + Math.random() * 4 : 2.8 + Math.random() * 3.4; p.ph = Math.random() * 6.28; p.star = false;
        }
        kick();
      }
      // the level won: confetti over the board for 1.2 s, in the game's tones (no violet)
      var CONF = ['#ff9cc4', '#7ef0e6', '#ffe08a', '#8fc5ff', '#ffffff', '#ffb547'];
      function confetti() {
        var n = RM ? 0 : Math.round(90 * QMUL[Q]);
        for (var i = 0; i < n && fx.parts.length < QCAP[Q]; i++) {
          var p = part();
          p.conf = true; p.x = Math.random() * size; p.y = -Math.random() * sizeH * 0.35; p.vx = (Math.random() - 0.5) * 2; p.vy = 2 + Math.random() * 2.5;
          p.life = 1; p.fade = 1 / 0.8; p.col = CONF[i % CONF.length];   // the spec: 600-900 ms p.s = Math.max(5, CELL * 0.18); p.star = false; p.rot = Math.random() * 6; p.vr = 6 + Math.random() * 8;
        }
        kick();
      }
      // a cleared jelly: luminous crack flash + crystal ice/jelly shatter shards + gel drops
      function jellyBreak(x, y) {
        var q = (CELL / 4) | 0;
        fx.chunks.push({ edge: true, x: x * CELL, y: y * CELL, life: 0.05 });
        [[0, 0, -1], [2, 0, 1], [0, 2, -1], [2, 2, 1]].forEach(function (o) { fx.chunks.push({ x: x * CELL + o[0] * q + 2, y: y * CELL + o[1] * q + 2, s: q, vx: o[2] * 48, vy: -72, life: 0.28 }); });
        if (SW && !RM) {
          fx.cracks.push({ x: x, y: y, life: 1 });
          var sn = Math.max(4, Math.round(9 * QMUL[Q]));
          for (var si = 0; si < sn && fx.parts.length < QCAP[Q]; si++) {
            var an = Math.random() * Math.PI * 2, sp = 1.6 + Math.random() * 3.6, p = part();
            p.kind = 'shard'; p.x = (x + 0.5) * CELL; p.y = (y + 0.5) * CELL; p.vx = Math.cos(an) * sp; p.vy = Math.sin(an) * sp - 2.1;
            p.life = 1; p.fade = 1.6; p.col = si % 3 === 0 ? '#ffd8f4' : si % 2 === 0 ? '#d8f6ff' : '#ffffff';
            p.s = 3 + (Math.random() * 3.2 | 0); p.star = false; p.rot = Math.random() * 6.28; p.vr = (Math.random() - 0.5) * 12;
          }
        }
        snd('crumb');
      }
      function floatText(x, y, text, col, scale) { fx.floats.push({ x: (x + 0.5) * CELL, y: (y + 0.5) * CELL, text: text, col: col, s: scale || 1, life: 1 }); kick(); }
      // the arcade sticker over the board (card-layout.css .sw-stk): one element, made on first use, its CSS animation
      // restarted by flipping data-n (no layout read); nothing runs between events
      var stk = null;
      // at (cx, cy) in cells: over the cells just cleared (they are empty then); gone before the next move can start
      function sticker(text, tone, big, top, cx, cy) {
        if (!SW || SIM) return;
        if (!stk) { stk = el('div', 'sw-stk', '<svg viewBox="0 0 240 80" preserveAspectRatio="none" aria-hidden="true"><use href="#rg-combo"/></svg><span></span>'); stk.setAttribute('aria-hidden', 'true'); }
        var well = w.el.querySelector('.pc98-well'); if (stk.parentNode !== well) well.appendChild(stk);
        stk.lastChild.textContent = text; stk.className = 'sw-stk is-' + tone + (big ? ' is-big' : '') + (top ? ' is-top' : '');
        stk.style.left = top || cx == null ? '' : Math.max(18, Math.min(82, (cx + 0.5) / NX * 100)) + '%';
        stk.style.top = top || cy == null ? '' : Math.max(10, Math.min(90, (cy + 0.5) / NY * 100)) + '%';
        stk.dataset.n = stk.dataset.n === 'a' ? 'b' : 'a';
        if (!top) snd('sticker', big ? 2 : 0);   // the sticker's own sound, with it
      }
      // The board's edge as the side cards' (MkOutline): a gold line round it, as long as the way to the third star, the
      // star set into the line at the top's middle. Drawn again only when the percent or the board's size changes; the
      // sheet's own transition carries the length (no loop of ours).
      var ring = null, frame = null;
      /* Sleek glossy translucent glass frame matching the active world theme (no bow, zero blur filters). */
      function paintFrame() {
        if (!SW || SIM) return;
        var well = w.el.querySelector('.pc98-well'), fw = parseFloat(w.el.style.getPropertyValue('--sw-fw')) || 14, pad = fw * 0.36;
        var W = size + pad * 2, H = sizeH + pad * 2, key = curTheme + ':' + size + 'x' + sizeH + 'x' + fw;
        if (!frame) { frame = el('div', 'sw-frame'); frame.setAttribute('aria-hidden', 'true'); }
        if (frame.parentNode !== well) well.appendChild(frame);
        if (frame.dataset.k === key) return;
        frame.dataset.k = key;
        var pal = THEME_PAL[curTheme] || THEME_PAL.classic, f1 = function (v) { return Math.round(v * 10) / 10; }, r0 = 13;
        frame.innerHTML = '<svg viewBox="0 0 ' + f1(W) + ' ' + f1(H) + '" preserveAspectRatio="none"><defs>'
          + '<linearGradient id="sw-fr-b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + pal.f0 + '"/><stop offset=".45" stop-color="' + pal.f1 + '"/><stop offset="1" stop-color="' + pal.f2 + '"/></linearGradient>'
          + '<linearGradient id="sw-fr-hi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".9"/><stop offset=".35" stop-color="' + pal.f0 + '" stop-opacity=".42"/><stop offset="1" stop-color="' + pal.f1 + '" stop-opacity=".22"/></linearGradient></defs>'
          + '<rect x="1.5" y="3.5" width="' + f1(W - 3) + '" height="' + f1(H - 3) + '" rx="' + r0 + '" fill="none" stroke="' + pal.fs + '" stroke-opacity=".28" stroke-width="5"/>'
          + '<rect x="2" y="2" width="' + f1(W - 4) + '" height="' + f1(H - 4) + '" rx="' + r0 + '" fill="none" stroke="url(#sw-fr-b)" stroke-width="4.6"/>'
          + '<rect x="3.5" y="3.5" width="' + f1(W - 7) + '" height="' + f1(H - 7) + '" rx="' + (r0 - 1.5) + '" fill="none" stroke="url(#sw-fr-hi)" stroke-width="1.8"/></svg>';
      }
      function paintRing() {
        paintFrame();
        if (!SW || SIM || !window.MkOutline || !G.starAt) return;
        var m = 6, r = 10 + m - 3, W = size + 2 * m,   // the corners round about the board's own (10 px): the line stays clear of the corner cells
        H = sizeH + 2 * m, x0 = 3, y0 = 3, x1 = W - 3, y1 = H - 3, cx = W / 2;
        var pf = Math.max(0, Math.min(100, Math.round(G.score / G.starAt[2] * 100))), sz = W + 'x' + H;
        if (!ring) { ring = el('div', 'sw-ring-wrap'); ring.setAttribute('aria-hidden', 'true'); }
        var well = w.el.querySelector('.pc98-well'); if (ring.parentNode !== well) well.appendChild(ring);
        if (ring.dataset.pf === String(pf) && ring.dataset.sz === sz) return;
        ring.dataset.pf = pf; ring.dataset.sz = sz; ring.style.setProperty('--cx', cx + 'px');
        var d = 'M' + cx + ' ' + y0 + 'H' + (x1 - r) + 'A' + r + ' ' + r + ' 0 0 1 ' + x1 + ' ' + (y0 + r) + 'V' + (y1 - r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (x1 - r) + ' ' + y1
          + 'H' + (x0 + r) + 'A' + r + ' ' + r + ' 0 0 1 ' + x0 + ' ' + (y1 - r) + 'V' + (y0 + r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (x0 + r) + ' ' + y0 + 'Z';
        ring.innerHTML = window.MkOutline.svg('<path d="' + d + '" pathLength="100"/>', { cls: 'sw-ring', attrs: 'viewBox="0 0 ' + W + ' ' + H + '"', key: 'candy-board', pf: pf, marks: [{ at: 0, icon: 'star' }] });
        window.MkOutline.settle(ring);
      }
      var wave = null;
      function waveAt(cx, cy) {
        if (!SW || SIM || RM) return;
        if (!wave) wave = el('div', 'sw-wave', '<svg viewBox="0 0 320 80" aria-hidden="true"><use href="#rg-wave"/></svg>');
        var well = w.el.querySelector('.pc98-well'); if (wave.parentNode !== well) well.appendChild(wave);
        wave.style.left = (cx + 0.5) / NX * 100 + '%'; wave.style.top = (cy + 0.5) / NY * 100 + '%';
        wave.dataset.n = wave.dataset.n === 'a' ? 'b' : 'a';
      }
      function word(i) { fx.word = { text: i < 0 ? 'Saldais fināls!' : WORDS[Math.max(0, Math.min(WORDS.length - 1, i))], life: 1 }; kick(); }
      /* A move: 8-bit rings ripple out from between the two pieces in stepped
         frames (14 a second, no smooth tween), the colours stepping round the
         ring each frame, and pixel crosses flung out with them. Squares on
         one grid, a few dozen fillRects a frame: nothing for an old PC. */
      var PIX_COLS = ['#ff3d96', '#000080', '#16b4dc', '#ffb800', '#2fc95a'], PIX_STEP = 70, PIX_FRAMES = 9;   // on the light board: no white
      function pixelTada(x, y) {
        var crosses = [];
        for (var i = 0; i < 7; i++) crosses.push({ a: i / 7 * Math.PI * 2 + Math.random() * 0.6, d: 0.8 + Math.random() * 0.7, c: (Math.random() * PIX_COLS.length) | 0 });
        fx.pix.push({ x: (x + 0.5) * CELL, y: (y + 0.5) * CELL, t0: performance.now(), crosses: crosses });
        if (fx.pix.length > 4) fx.pix.shift();
        kick();
      }
      function drawPixelTada(now) {
        var P = Math.max(4, Math.round(CELL * 0.1));
        var sq = function (px, py, c) { g.fillStyle = c; g.fillRect(Math.round(px / P) * P - (P >> 1), Math.round(py / P) * P - (P >> 1), P - 1, P - 1); };
        fx.pix.forEach(function (t) {
          var f = Math.floor((now - t.t0) / PIX_STEP);
          if (f < 0 || f >= PIX_FRAMES) return;
          // two rings, the second a step behind; the leading one thins out at the end
          [f, f - 3].forEach(function (rf, ri) {
            if (rf < 0) return;
            var rad = P * (2.5 + rf * 1.9), n = Math.max(8, Math.round(rad * 2 * Math.PI / (P * 1.35)));
            for (var i = 0; i < n; i++) {
              if (rf > PIX_FRAMES - 4 && (i + rf) % 2) continue;
              var an = i / n * Math.PI * 2;
              sq(t.x + Math.cos(an) * rad, t.y + Math.sin(an) * rad, PIX_COLS[(i + f + ri * 2) % PIX_COLS.length]);
            }
          });
          // crosses: a plus of five squares, stepping outward
          if (f >= 1) t.crosses.forEach(function (c) {
            var r = P * (4 + f * 2.6) * c.d, cx = t.x + Math.cos(c.a) * r, cy = t.y + Math.sin(c.a) * r, col = PIX_COLS[(c.c + (f >> 1)) % PIX_COLS.length];
            sq(cx, cy, col); sq(cx - P, cy, col); sq(cx + P, cy, col); sq(cx, cy - P, col); sq(cx, cy + P, col);
          });
        });
      }
      function fxActive() { return fx.chunks.length || fx.cracks.length || fx.fly.length || fx.stamp || fx.pix.length || fx.parts.length || fx.floats.length || fx.beams.length || fx.rings.length || fx.bubbles.length || fx.blooms.length || fx.flash > 0 || fx.shake > 0.01 || fx.word || hint || Math.abs(sodaVis - (G.soda || 0)) > 0.01 || sodaWave > 0.01; }
      function kick() { if (!raf && !SIM) raf = requestAnimationFrame(tick); }

      /* ── soda layer rendering: lush wavy purple/pink fizzy soda + multi-layer foamy crest + rising bubbles ── */
      function sodaSurfaceY(px, now) {
        var baseY = sizeH - sodaVis * CELL, sc = CELL / 56;
        var a1 = (3.6 + sodaWave * 7.2) * sc, a2 = (1.8 + sodaWave * 3.6) * sc;
        return baseY + Math.sin(px * 0.028 + now * 0.0028) * a1 + Math.sin(px * 0.064 - now * 0.0044) * a2;
      }
      function traceSodaWave(now, yOff) {
        var step = Math.max(8, size / 36);
        g.beginPath(); g.moveTo(0, sodaSurfaceY(0, now) + (yOff || 0));
        for (var wx = step; wx < size; wx += step) g.lineTo(wx, sodaSurfaceY(wx, now) + (yOff || 0));
        g.lineTo(size, sodaSurfaceY(size, now) + (yOff || 0));
      }
      function drawSodaBack(now) {
        if (!SW || sodaVis <= 0.02) return;
        g.save();
        g.beginPath(); g.roundRect(0, 0, size, sizeH, 10); g.clip();
        var topY = Math.max(0, sizeH - sodaVis * CELL - 16);
        // back translucent pink-violet splash crest (slightly behind main wave for 3D depth)
        traceSodaWave(now + 520, -3.5);
        g.lineTo(size, sizeH); g.lineTo(0, sizeH); g.closePath();
        g.fillStyle = 'rgba(255, 178, 255, 0.24)'; g.fill();
        // main vibrant fizzy soda body gradient
        traceSodaWave(now, 0);
        g.lineTo(size, sizeH); g.lineTo(0, sizeH); g.closePath();
        var sg = g.createLinearGradient(0, topY, 0, sizeH);
        sg.addColorStop(0, 'rgba(246, 118, 242, 0.44)');
        sg.addColorStop(0.24, 'rgba(208, 56, 224, 0.52)');
        sg.addColorStop(0.72, 'rgba(154, 34, 208, 0.60)');
        sg.addColorStop(1, 'rgba(108, 20, 182, 0.68)');
        g.fillStyle = sg; g.fill();
        // soft backlit caustic shimmer ribbon under the wave
        traceSodaWave(now + 340, 5.5);
        g.strokeStyle = 'rgba(255, 220, 255, 0.36)'; g.lineWidth = Math.max(4, CELL * 0.12); g.stroke();
        g.restore();
      }
      function drawSodaFront(now) {
        if (!SW || sodaVis <= 0.02) return;
        g.save();
        g.beginPath(); g.roundRect(0, 0, size, sizeH, 10); g.clip();
        var topY = Math.max(0, sizeH - sodaVis * CELL - 16);
        // subtle glossy pink-purple liquid tint over submerged pieces
        traceSodaWave(now, 0);
        g.lineTo(size, sizeH); g.lineTo(0, sizeH); g.closePath();
        var og = g.createLinearGradient(0, topY, 0, sizeH);
        og.addColorStop(0, 'rgba(236, 150, 250, 0.26)');
        og.addColorStop(1, 'rgba(140, 40, 214, 0.34)');
        g.fillStyle = og; g.fill();
        // multi-layer sparkling fizzy white-pink foam meniscus along the soda surface
        if (sodaVis < NY - 0.05) {
          traceSodaWave(now, 2.5);
          g.strokeStyle = 'rgba(255, 134, 240, 0.55)'; g.lineWidth = Math.max(6, CELL * 0.16); g.lineCap = 'round'; g.stroke();
          traceSodaWave(now, 0.2);
          g.strokeStyle = 'rgba(255, 224, 255, 0.78)'; g.lineWidth = Math.max(3.6, CELL * 0.09); g.stroke();
          traceSodaWave(now, -1.0);
          g.strokeStyle = 'rgba(255, 252, 255, 0.96)'; g.lineWidth = Math.max(2, CELL * 0.048); g.stroke();
          // sparkling fizzy foam pearls & micro-splashes along the wave crest
          var nFoam = Math.min(18, Math.max(7, Math.round(size / (Q === 0 ? 48 : 24))));
          for (var fi = 0; fi < nFoam; fi++) {
            var fx0 = ((fi + 0.5) / nFoam) * size + Math.sin(now * 0.0018 + fi * 2.3) * 6;
            var fy0 = sodaSurfaceY(fx0, now) + Math.sin(now * 0.004 + fi * 1.7) * 2.0;
            var fr0 = (2.4 + (fi % 3) * 1.55) * (CELL / 56);
            g.fillStyle = 'rgba(255, 248, 255, 0.48)'; g.beginPath(); g.arc(fx0, fy0, fr0, 0, 7); g.fill();
            g.strokeStyle = 'rgba(255, 255, 255, 0.9)'; g.lineWidth = 1.1; g.stroke();
            if (Q > 0) { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(fx0 - fr0 * 0.32, fy0 - fr0 * 0.32, fr0 * 0.3, 0, 7); g.fill(); }
          }
        }
        // rising fizzy bubbles floating up through the soda (step 2 on Q === 0)
        for (var bi = 0, bStep = Q === 0 ? 2 : 1; bi < sodaBubs.length; bi += bStep) {
          var b = sodaBubs[bi], bx = b.x + Math.sin(now * 0.0025 + b.ph) * 4.5, sy = sodaSurfaceY(bx, now);
          if (b.y < sy + 2) continue;
          var br = b.r * (CELL / 56), fadeTop = Math.min(1, (b.y - sy) / 14);
          g.globalAlpha = 0.78 * fadeTop;
          g.fillStyle = 'rgba(255, 232, 255, 0.28)'; g.beginPath(); g.arc(bx, b.y, br, 0, 7); g.fill();
          g.strokeStyle = 'rgba(255, 255, 255, 0.88)'; g.lineWidth = 1.15; g.stroke();
          if (Q > 0) { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(bx - br * 0.32, b.y - br * 0.32, Math.max(0.9, br * 0.28), 0, 7); g.fill(); }
        }
        g.globalAlpha = 1;
        g.restore();
      }
      // Water Current band: lush shimmering turquoise river water with wavy foamy crests, caustics & sleek flow arrows
      function drawStream(now) {
        if (!SW || !G.stream || !G.stream.rows || !G.stream.rows.length) return;
        var dir = G.stream.dir < 0 ? -1 : 1, drift = ((now * 0.036) % CELL) * dir;
        var minR = Math.min.apply(null, G.stream.rows), maxR = Math.max.apply(null, G.stream.rows);
        var yTop = minR * CELL, yBot = (maxR + 1) * CELL, step = Math.max(10, size / 32), sc = CELL / 56;
        g.save();
        g.beginPath(); g.roundRect(0, 0, size, sizeH, 10); g.clip();
        // unified wavy turquoise lagoon current channel spanning contiguous stream rows
        var waveY = function (base, px, ph) { return base + Math.sin(px * 0.032 - dir * now * 0.0032 + ph) * 2.6 * sc + Math.sin(px * 0.072 + dir * now * 0.0046 + ph) * 1.1 * sc; };
        g.beginPath();
        g.moveTo(0, waveY(yTop, 0, 0));
        for (var wx = step; wx < size; wx += step) g.lineTo(wx, waveY(yTop, wx, 0));
        g.lineTo(size, waveY(yTop, size, 0));
        g.lineTo(size, waveY(yBot, size, 2.2));
        for (var wx2 = size - step; wx2 > 0; wx2 -= step) g.lineTo(wx2, waveY(yBot, wx2, 2.2));
        g.lineTo(0, waveY(yBot, 0, 2.2));
        g.closePath();
        var wg = g.createLinearGradient(0, yTop, 0, yBot);
        wg.addColorStop(0, 'rgba(94, 236, 255, 0.42)');
        wg.addColorStop(0.22, 'rgba(26, 188, 242, 0.48)');
        wg.addColorStop(0.78, 'rgba(12, 148, 224, 0.50)');
        wg.addColorStop(1, 'rgba(56, 214, 248, 0.42)');
        g.fillStyle = wg; g.fill();
        // shimmering aquatic caustic ribbons & translucent flow arrows per row
        G.stream.rows.forEach(function (ry, idx) {
          if (ry < 0 || ry >= NY) return;
          var y0 = ry * CELL, cy = y0 + CELL * 0.5;
          // sleek double-chevron flow indicator
          g.strokeStyle = 'rgba(255, 255, 255, 0.8)';
          g.lineWidth = Math.max(2.5, CELL * 0.075); g.lineJoin = 'round'; g.lineCap = 'round';
          var ch = CELL * 0.24, cw = CELL * 0.15;
          for (var sx = -CELL; sx <= size + CELL; sx += CELL) {
            var ax = sx + drift + CELL * 0.5;
            g.beginPath();
            g.moveTo(ax - dir * cw, cy - ch); g.lineTo(ax + dir * cw, cy); g.lineTo(ax - dir * cw, cy + ch);
            g.stroke();
          }
          if (Q > 0) {
            for (var bi2 = 0; bi2 < NX; bi2++) {
              var bx2 = ((bi2 * CELL + drift * 1.45 + idx * 19 + size * 2) % size);
              var by2 = y0 + CELL * (0.22 + ((bi2 * 3 + idx) % 5) * 0.14);
              var br2 = (1.6 + (bi2 % 3) * 0.9) * sc;
              g.fillStyle = 'rgba(255, 255, 255, 0.34)'; g.beginPath(); g.arc(bx2, by2, br2, 0, 7); g.fill();
              g.strokeStyle = 'rgba(255, 255, 255, 0.78)'; g.lineWidth = 0.9; g.stroke();
            }
          }
        });
        // sparkling wavy foamy crests along top and bottom water borders (like panel #2)
        [[yTop, 0], [yBot, 2.2]].forEach(function (edge) {
          g.beginPath(); g.moveTo(0, waveY(edge[0], 0, edge[1]));
          for (var ex = step; ex < size; ex += step) g.lineTo(ex, waveY(edge[0], ex, edge[1]));
          g.lineTo(size, waveY(edge[0], size, edge[1]));
          g.strokeStyle = 'rgba(130, 240, 255, 0.62)'; g.lineWidth = Math.max(4.5, CELL * 0.12); g.stroke();
          g.strokeStyle = 'rgba(255, 255, 255, 0.94)'; g.lineWidth = Math.max(2, CELL * 0.05); g.stroke();
        });
        g.restore();
      }

      /* ── drawing (only while something moves, sparks fly or a hint shows) ── */
      // While only the hint wobbles (the board otherwise still, up to 3.6 s every 20 s), a frame is the two hinted
      // cells put back from a copy of the still board and the two pieces drawn again, not all 64 cells
      var still = null, stillKey = '', noHint = false, wholeDraw = false;
      function hintOnly() {
        if (SW && (sodaVis > 0.02 || G.stream)) return false;
        return !noHint && !wholeDraw && !anim.length && !swapOff && !(fx.chunks.length || fx.cracks.length || fx.fly.length || fx.stamp || fx.pix.length || fx.parts.length || fx.floats.length
          || fx.beams.length || fx.rings.length || fx.bubbles.length || fx.blooms.length || fx.flash > 0 || fx.shake > 0.01 || fx.word);
      }
      function stillSig() {   // everything the still board shows: any change draws it whole again
        var s = curTheme + ':' + size + 'x' + sizeH + 'x' + K + 'q' + Q + 'L' + G.level + 'h' + hint + 'v' + hov + 's' + sel + armed + busy + '|';
        for (var y = 0; y < NY; y++) for (var x = 0; x < NX; x++) { var c = G.board[y][x]; s += (G.jelly[y][x] || 0) + (c ? c.t + (c.s || '') + (c.gold ? 'g' : '') + (c.lock ? 'l' : '') + (c.glaze || '') + (c.ice || '') + (c.timer || '') + '/' + (c.k || 1) + '/' + (c.dx || 0) + '/' + (c.dy || 0) + '/' + (c.a == null ? 1 : c.a) + '/' + (c.sq || 0) : '_') + ','; }
        return s;
      }
      function hintFrame(now) {
        var sig = stillSig();
        if (sig !== stillKey) {   // the board drawn whole without the two, kept
          noHint = true; draw(now); noHint = false;
          if (!still) still = canvas(1, 1);
          if (still.width !== cv.width || still.height !== cv.height) { still.width = cv.width; still.height = cv.height; }
          var sq = still.getContext('2d'); sq.clearRect(0, 0, still.width, still.height); sq.drawImage(cv, 0, 0); stillKey = sig;
        }
        var m = CELL * 0.3, x0 = Math.max(0, Math.min(hint[0], hint[2]) * CELL - m), y0 = Math.max(0, Math.min(hint[1], hint[3]) * CELL - m);   // (a wrapped or golden frame reaches past its cell)
        var X = Math.floor(x0 * K), Y = Math.floor(y0 * K), W2 = Math.ceil(Math.min(size, (Math.max(hint[0], hint[2]) + 1) * CELL + m) * K) - X, H2 = Math.ceil(Math.min(sizeH, (Math.max(hint[1], hint[3]) + 1) * CELL + m) * K) - Y;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(X, Y, W2, H2); g.drawImage(still, X, Y, W2, H2, X, Y, W2, H2);
        g.setTransform(K, 0, 0, K, 0, 0); g.save(); g.beginPath(); g.rect(X / K, Y / K, W2 / K, H2 / K); g.clip();
        var hw = Math.sin(now / 110) * 0.08;
        [[hint[0], hint[1], hint[2] - hint[0], hint[3] - hint[1]], [hint[2], hint[3], hint[0] - hint[2], hint[1] - hint[3]]].forEach(function (h) {
          var c = G.board[h[1]][h[0]]; if (c) piece(c, (h[0] + h[2] * hw) * CELL, (h[1] + (c.dy || 0) + h[3] * hw) * CELL, now, true);
        });
        hintRing(now);
        g.restore();
      }
      function draw(now) {
        now = now || performance.now();
        if (SW && hint && hintOnly()) { hintFrame(now); return; }
        var sh = RM ? 0 : fx.shake * fx.shake * 7, ox = sh ? Math.sin(now * 0.09) * sh : 0, oy = sh ? Math.cos(now * 0.11) * sh : 0;
        g.setTransform(K, 0, 0, K, 0, 0);
        if (SW) { g.clearRect(0, 0, size, sizeH); g.drawImage(swBoard(), 0, 0, size, sizeH); }
        else { g.fillStyle = '#ece9e1'; g.fillRect(0, 0, size, sizeH); }
        g.setTransform(K, 0, 0, K, Math.round(ox) * K, Math.round(oy) * K);
        if (SW) {
          drawSodaBack(now);
          drawStream(now);
          // subtle frosted ice/jelly crystal backplate behind pieces
          for (y = 0; y < NY; y++) for (x = 0; x < NX; x++) if (G.jelly[y][x]) {
            if (C3 && C3.ice_tile) {
              g.fillStyle = G.jelly[y][x] > 1 ? 'rgba(255, 194, 236, 0.34)' : 'rgba(186, 238, 255, 0.24)';
              g.beginPath(); g.roundRect(x * CELL + 2, y * CELL + 2, CELL - 4, CELL - 4, CELL * 0.18); g.fill();
            } else {
              g.drawImage(swJelly(G.jelly[y][x], !!(G.jCrack && G.jCrack[y] && G.jCrack[y][x])), x * CELL, y * CELL, CELL, CELL);
            }
          }
          // the cell's own edge (the tile: 1 px in, 7 px round, swBoard): a 2 px border on it, inside it, as a selected cell's border
          var ring = function (cx, cy, col, lw) { g.save(); g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.roundRect(cx * CELL + 1 + lw / 2, cy * CELL + 1 + lw / 2, CELL - 2 - lw, CELL - 2 - lw, Math.max(0, 7 - lw / 2)); g.stroke(); g.restore(); };
          if (hov && !busy && (!sel || hov[0] !== sel[0] || hov[1] !== sel[1])) ring(hov[0], hov[1], 'rgba(255,255,255,.45)', 2);
          if (sel) ring(sel[0], sel[1], armed === 'hand' ? '#ffd54a' : '#ffffff', 2.5);   // the chosen one: crisp bright highlight
        } else {
        for (var y = 0; y < NY; y++) for (var x = 0; x < NX; x++) if ((x + y) & 1) { g.fillStyle = '#dedad0'; g.fillRect(x * CELL, y * CELL, CELL, CELL); }
        for (y = 0; y < NY; y++) for (x = 0; x < NX; x++) if (G.jelly[y][x]) {   // jelly: flat pink, a 1 px darker edge, a dithered corner
          var jx0 = x * CELL + 2, jy0 = y * CELL + 2, js = CELL - 4;
          g.fillStyle = '#d0307f'; g.fillRect(jx0, jy0, js, js);
          g.fillStyle = '#ffaad7'; g.fillRect(jx0 + 1, jy0 + 1, js - 2, js - 2);
          g.fillStyle = '#ffffff'; for (var dy2 = 0; dy2 < 6; dy2++) for (var dx2 = (dy2 & 1); dx2 < 6 - dy2; dx2 += 2) g.fillRect(jx0 + 2 + dx2, jy0 + 2 + dy2, 1, 1);
        }
        // the pointer's cell and the chosen one: the Windows focus rectangle
        if (hov && !busy && (!sel || hov[0] !== sel[0] || hov[1] !== sel[1])) dotted(g, hov[0] * CELL + 2, hov[1] * CELL + 2, CELL - 4, CELL - 4, '#808080');
        if (sel) { dotted(g, sel[0] * CELL + 1, sel[1] * CELL + 1, CELL - 2, CELL - 2, '#000000'); dotted(g, sel[0] * CELL + 2, sel[1] * CELL + 2, CELL - 4, CELL - 4, '#000000', 1); }
        }
        var hw = hint ? Math.sin(now / 110) * 0.08 : 0;
        for (y = 0; y < NY; y++) for (x = 0; x < NX; x++) {
          var c = G.board[y][x]; if (!c) continue;
          var px = x + (c.dx || 0), py = y + (c.dy || 0);
          if (swapOff) {
            if (x === swapOff.x1 && y === swapOff.y1) { px += (swapOff.x2 - swapOff.x1) * swapOff.k; py += (swapOff.y2 - swapOff.y1) * swapOff.k; }
            else if (x === swapOff.x2 && y === swapOff.y2) { px += (swapOff.x1 - swapOff.x2) * swapOff.k; py += (swapOff.y1 - swapOff.y2) * swapOff.k; }
          }
          var hinted = hint && ((x === hint[0] && y === hint[1]) || (x === hint[2] && y === hint[3]));
          if (hinted && noHint) continue;                            // the still board: the two are drawn over it (hintFrame)
          if (hinted) { px += (x === hint[0] && y === hint[1] ? hint[2] - hint[0] : hint[0] - hint[2]) * hw; py += (x === hint[0] && y === hint[1] ? hint[3] - hint[1] : hint[1] - hint[3]) * hw; }
          piece(c, px * CELL, py * CELL, now, hinted);
        }
        if (hint && !SW) {                                            // the hinted move: the focus rectangle round both, blinking in steps
          var hx = Math.min(hint[0], hint[2]) * CELL + 3, hy = Math.min(hint[1], hint[3]) * CELL + 3;
          if (((now / 300) | 0) % 2) dotted(g, hx, hy, (Math.abs(hint[2] - hint[0]) + 1) * CELL - 6, (Math.abs(hint[3] - hint[1]) + 1) * CELL - 6, '#000080');
        }
        if (SW) {
          // 3D hollow frosted crystal ice cube shell framing pieces on jelly/ice tiles
          for (y = 0; y < NY; y++) for (x = 0; x < NX; x++) if (G.jelly[y][x]) {
            if (C3 && C3.ice_tile) {
              g.drawImage(swJelly(G.jelly[y][x], !!(G.jCrack && G.jCrack[y] && G.jCrack[y][x])), x * CELL, y * CELL, CELL, CELL);
            } else {
              g.save(); g.globalAlpha = 0.88;
              g.drawImage(swMiniMonster((x * 7 + y * 13) % 3), x * CELL + CELL * 0.56, y * CELL + CELL * 0.56, CELL * 0.42, CELL * 0.42);
              g.restore();
            }
          }
          drawSodaFront(now); swFx(now); g.setTransform(K, 0, 0, K, 0, 0); if (fx.flash > 0.05 && !SW) { g.fillStyle = 'rgba(255,255,255,' + (fx.flash * 0.6).toFixed(3) + ')'; g.beginPath(); g.roundRect(0, 0, size, sizeH, CELL * 0.34); g.fill(); } return;
        }
        var Z = Math.max(2, Math.round(CELL / 26));                   // the whole scale for pixel lettering here
        fx.beams.forEach(function (b) {
          var L = Math.max(0, b.life);
          if (b.kind === 'row' || b.kind === 'col') {                 // a flat beam that narrows in steps: white core, blue edges
            var horiz = b.kind === 'row', mid = Math.round((b.i + 0.5) * CELL), half = Math.max(2, Math.round(CELL * 0.4 * L / 4) * 4) / 2;
            g.fillStyle = '#5aa8ff'; if (horiz) g.fillRect(0, mid - half - 2, size, half * 2 + 4); else g.fillRect(mid - half - 2, 0, half * 2 + 4, sizeH);
            g.fillStyle = '#ffffff'; if (horiz) g.fillRect(0, mid - half, size, half * 2); else g.fillRect(mid - half, 0, half * 2, sizeH);
          } else {                                                    // lightning from the bomb: a jagged pixel bolt, new each frame
            var x0 = (b.p[0] + 0.5) * CELL, y0 = (b.p[1] + 0.5) * CELL, x1 = (b.p[2] + 0.5) * CELL, y1 = (b.p[3] + 0.5) * CELL;
            var segs = 7, nx = -(y1 - y0), ny = x1 - x0, nl = Math.hypot(nx, ny) || 1, pts = [[x0, y0]]; nx /= nl; ny /= nl;
            for (var k = 1; k < segs; k++) { var f = k / segs, j2 = (Math.random() - 0.5) * CELL * 0.45; pts.push([x0 + (x1 - x0) * f + nx * j2, y0 + (y1 - y0) * f + ny * j2]); }
            pts.push([x1, y1]);
            for (k = 1; k < pts.length; k++) pxLine(g, pts[k - 1][0], pts[k - 1][1], pts[k][0], pts[k][1], '#000080', 4);
            for (k = 1; k < pts.length; k++) pxLine(g, pts[k - 1][0], pts[k - 1][1], pts[k][0], pts[k][1], '#ffffff', 2);
          }
        });
        fx.rings.forEach(function (r) {                               // the wrapped blast: a stepped ring of squares
          var rad = (r.r + 0.5) * CELL * (1.25 - Math.max(0, r.life) * 0.6), cx = (r.x + 0.5) * CELL, cy = (r.y + 0.5) * CELL, P = Math.max(4, Math.round(CELL * 0.1));
          var n = Math.max(12, Math.round(rad * 2 * Math.PI / (P * 1.4)));
          for (var i = 0; i < n; i++) { var an = i / n * Math.PI * 2; g.fillStyle = i % 2 ? '#ffd23f' : '#ffffff'; g.fillRect(Math.round((cx + Math.cos(an) * rad) / P) * P - (P >> 1), Math.round((cy + Math.sin(an) * rad) / P) * P - (P >> 1), P - 1, P - 1); }
        });
        fx.parts.forEach(function (p) {                               // sparks: whole pixels, gone at once (no fading)
          if (p.life < 0.12 && ((p.life * 60) | 0) % 2) return;
          g.fillStyle = p.star ? '#ffffff' : p.col;
          var px0 = Math.round(p.x), py0 = Math.round(p.y);
          if (p.star) { var m = p.s + 1; g.fillRect(px0 - m, py0, m * 2 + 1, 1); g.fillRect(px0, py0 - m, 1, m * 2 + 1); }
          else g.fillRect(px0, py0, p.s, p.s);
        });
        fx.chunks.forEach(function (c) {                              // the jelly breaking: an edge, then four chunks stepping darker
          if (c.edge) { dotted(g, Math.round(c.x), Math.round(c.y), CELL, CELL, '#ffffff'); return; }
          g.fillStyle = c.life > 0.17 ? '#ffaad7' : c.life > 0.08 ? '#f06eb4' : '#d0307f'; g.fillRect(Math.round(c.x), Math.round(c.y), c.s, c.s);
        });
        drawPixelTada(now);
        // each cleared piece's points: pixel digits with a dark edge, rising a pixel at a time
        fx.bubbles.forEach(function (b) { if (b.life < 0.15) return; drawWord(g, String(b.n), '#ffffff', '#000080', (b.x + 0.5) * CELL, (b.y + 0.5) * CELL - Math.round((1 - b.life) * 6) * Z, Z); });
        fx.floats.forEach(function (f) { drawWord(g, f.text, f.col, '#000000', f.x, f.y, Math.max(2, Math.round(Z * f.s))); });
        // the goal's pieces jump to the counter above in six steps
        fx.fly.forEach(function (f) {
          var gc = w.el.querySelector('.pc98-goal'), cr = cv.getBoundingClientRect(), gr = gc.getBoundingClientRect(), sc = size / cr.width;
          var tx = (gr.left + 12 - cr.left) * sc, ty = (gr.top + gr.height / 2 - cr.top) * sc, k = Math.min(6, Math.floor(f.age / 0.05)) / 6;
          var sx0 = (f.x + 0.5) * CELL, sy0 = (f.y + 0.5) * CELL, fx2 = sx0 + (tx - sx0) * k, fy2 = sy0 + (ty - sy0) * k - Math.sin(k * Math.PI) * CELL, s2 = 32;
          g.drawImage(PIECES[f.t], Math.round(fx2 - s2 / 2), Math.round(fy2 - s2 / 2), s2, s2);
        });
        if (fx.stamp) {                                               // "x2": 1×, 2×, 1× in three frames, then held
          var age = 0.4 - fx.stamp.life, zz = age < 0.05 ? Z : age < 0.1 ? Z * 2 : Z;
          drawWord(g, fx.stamp.t, '#ffd23f', '#000000', fx.stamp.x, fx.stamp.y, zz);
        }
        if (fx.word) {                                                // the praise word: 1-bit lettering popping in whole steps
          var wl = fx.word.life, zw = Math.max(3, Math.round(CELL / 14));
          drawWord(g, fx.word.text, '#ff5fb0', '#000000', size / 2, Math.round(sizeH * 0.42), wl > 0.9 ? zw + 2 : wl > 0.8 ? zw + 1 : zw);
        }
        g.setTransform(K, 0, 0, K, 0, 0);
        if (fx.flash > 0.25) { g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(0, 0, size, sizeH); }
      }
      // SW: the same effects, smooth: glowing beams, round sparks, falling jelly, lettering with a dark edge
      function swText(text, col, x, y, px) {
        g.save(); g.font = '900 ' + Math.round(px) + 'px Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
        g.lineWidth = Math.max(3, px * 0.22); g.strokeStyle = 'rgba(20,10,40,.85)'; g.strokeText(text, x, y);
        g.fillStyle = col; g.fillText(text, x, y); g.restore();
      }
      function swFx(now) {
        fx.beams.forEach(function (b) {
          var L = Math.max(0, b.life);
          g.save(); g.globalAlpha = Math.min(1, L * 1.6);
          if (b.kind === 'row' || b.kind === 'col') {
            var horiz = b.kind === 'row', mid = (b.i + 0.5) * CELL, half = CELL * (b.soft ? 0.2 : 0.42) * L + 2;
            if (b.soft) g.globalAlpha *= 0.7;   // a match of four: an energy wave along its line, lighter than the blast
            var gr = horiz ? g.createLinearGradient(0, mid - half, 0, mid + half) : g.createLinearGradient(mid - half, 0, mid + half, 0);
            if (C2) { gr.addColorStop(0, 'rgba(255,170,210,0)'); gr.addColorStop(0.28, 'rgba(255,150,200,.75)'); gr.addColorStop(0.42, 'rgba(255,236,214,.95)'); gr.addColorStop(0.5, '#ffffff'); gr.addColorStop(0.58, 'rgba(255,236,214,.95)'); gr.addColorStop(0.72, 'rgba(255,150,200,.75)'); gr.addColorStop(1, 'rgba(255,170,210,0)'); }   // 2.0: a cream-and-pink ribbon of light
            else { gr.addColorStop(0, 'rgba(126,240,230,0)'); gr.addColorStop(0.3, 'rgba(255,156,196,.85)'); gr.addColorStop(0.5, '#fff6c8'); gr.addColorStop(0.7, 'rgba(255,214,92,.85)'); gr.addColorStop(1, 'rgba(126,240,230,0)'); }
            g.fillStyle = gr; if (horiz) g.fillRect(0, mid - half, size, half * 2); else g.fillRect(mid - half, 0, half * 2, sizeH);
          } else {
            var x0 = (b.p[0] + 0.5) * CELL, y0 = (b.p[1] + 0.5) * CELL, x1 = (b.p[2] + 0.5) * CELL, y1 = (b.p[3] + 0.5) * CELL;
            var nx = -(y1 - y0), ny = x1 - x0, nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
            [[10, 'rgba(' + ink() + ',.55)'], [3, '#ffffff']].forEach(function (pen) {
              g.strokeStyle = pen[1]; g.lineWidth = pen[0]; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x0, y0);
              for (var k = 1; k < 7; k++) { var f = k / 7, j2 = Math.sin(now / 40 + k * 2.1) * CELL * 0.2; g.lineTo(x0 + (x1 - x0) * f + nx * j2, y0 + (y1 - y0) * f + ny * j2); }
              g.lineTo(x1, y1); g.stroke();
            });
          }
          g.restore();
        });
        fx.rings.forEach(function (r) {
          var rad = (r.r + 0.5) * CELL * (1.25 - Math.max(0, r.life) * 0.6), L = Math.max(0, r.life);
          g.save(); g.globalAlpha = Math.min(1, L * 1.5);
          if (C2) { var rr2 = rad * 1.15; g.drawImage(c2Wave(), (r.x + 0.5) * CELL - rr2, (r.y + 0.5) * CELL - rr2, rr2 * 2, rr2 * 2); }   // 2.0: a soft sugar shockwave
          else { g.strokeStyle = 'rgb(' + ink() + ')'; g.lineWidth = CELL * 0.18 * L + 2; g.beginPath(); g.arc((r.x + 0.5) * CELL, (r.y + 0.5) * CELL, rad, 0, 7); g.stroke(); }
          g.restore();
        });
        fx.pix.forEach(function (t) {                                 // the move: a soft ring of dots
          var f = (now - t.t0) / (PIX_STEP * PIX_FRAMES); if (f < 0 || f >= 1) return;
          g.save(); g.globalAlpha = 1 - f;
          t.crosses.forEach(function (c) { var r = CELL * (0.3 + f * 1.1) * c.d; g.fillStyle = c.c % 2 ? '#ffffff' : 'rgb(' + ink() + ')'; g.beginPath(); g.arc(t.x + Math.cos(c.a) * r, t.y + Math.sin(c.a) * r, CELL * 0.06 * (1 - f) + 1, 0, 7); g.fill(); });
          g.restore();
        });
        fx.blooms.forEach(function (b) {                              // 2.0: grows a little and fades, under the chips
          var L = b.life, r2 = CELL * (0.3 + 0.4 * (1 - L * L));
          g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, L * 1.2); g.drawImage(c2Bloom(b.col), (b.x + 0.5) * CELL - r2, (b.y + 0.5) * CELL - r2, r2 * 2, r2 * 2);
          g.globalCompositeOperation = 'source-over';
        });
        fx.cracks.forEach(function (ck) {
          var L = Math.max(0, ck.life), cx0 = ck.x * CELL, cy0 = ck.y * CELL;
          g.save(); g.globalAlpha = Math.min(1, L * 1.6);
          g.fillStyle = 'rgba(230, 250, 255, ' + (0.45 * L).toFixed(2) + ')';
          g.beginPath(); g.roundRect(cx0 + 2, cy0 + 2, CELL - 4, CELL - 4, CELL * 0.18); g.fill();
          g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(2, CELL * 0.045); g.lineCap = 'round'; g.lineJoin = 'round';
          g.beginPath();
          g.moveTo(cx0 + CELL * 0.18, cy0 + CELL * 0.22); g.lineTo(cx0 + CELL * 0.46, cy0 + CELL * 0.48); g.lineTo(cx0 + CELL * 0.36, cy0 + CELL * 0.82);
          g.moveTo(cx0 + CELL * 0.46, cy0 + CELL * 0.48); g.lineTo(cx0 + CELL * 0.78, cy0 + CELL * 0.56); g.lineTo(cx0 + CELL * 0.84, cy0 + CELL * 0.24);
          g.moveTo(cx0 + CELL * 0.78, cy0 + CELL * 0.56); g.lineTo(cx0 + CELL * 0.82, cy0 + CELL * 0.86);
          g.stroke(); g.restore();
        });
        fx.parts.forEach(function (p) {
          if (p.conf) { g.globalAlpha = Math.min(1, p.life * 3); g.fillStyle = p.col; var cw = p.s * Math.abs(Math.cos(p.rot)) + 1; g.fillRect(p.x - cw / 2, p.y - p.s * 0.35, cw, p.s * 0.7); return; }
          if (p.kind === 'bubble') {
            var br = p.s * (0.7 + 0.3 * p.life);
            g.save(); g.globalAlpha = Math.min(0.9, p.life * 1.5);
            g.fillStyle = 'rgba(255, 224, 255, 0.32)'; g.beginPath(); g.arc(p.x, p.y, br, 0, 7); g.fill();
            g.strokeStyle = '#ffffff'; g.lineWidth = 1.3; g.stroke();
            g.fillStyle = '#ffffff'; g.beginPath(); g.arc(p.x - br * 0.32, p.y - br * 0.32, Math.max(1, br * 0.28), 0, 7); g.fill();
            g.restore(); return;
          }
          if (p.kind === 'splash') {
            var sr = p.s * (0.55 + 0.45 * p.life), ang = Math.atan2(p.vy, p.vx);
            g.save(); g.globalAlpha = Math.min(0.92, p.life * 1.45);
            g.translate(p.x, p.y); g.rotate(ang);
            g.fillStyle = p.col; g.beginPath(); g.ellipse(0, 0, sr * 1.45, sr * 0.78, 0, 0, 7); g.fill();
            g.fillStyle = 'rgba(255, 255, 255, 0.78)'; g.beginPath(); g.ellipse(-sr * 0.25, -sr * 0.22, sr * 0.45, sr * 0.22, 0, 0, 7); g.fill();
            g.restore(); return;
          }
          if (p.kind === 'shard') {
            var shs = p.s * (0.75 + 0.35 * p.life);
            g.save(); g.globalAlpha = Math.min(0.95, p.life * 1.5);
            g.translate(p.x, p.y); g.rotate(p.rot);
            g.fillStyle = p.col; g.beginPath(); g.moveTo(0, -shs * 1.3); g.lineTo(shs * 0.9, 0); g.lineTo(0, shs * 1.15); g.lineTo(-shs * 0.75, 0); g.closePath(); g.fill();
            g.strokeStyle = '#ffffff'; g.lineWidth = 1.1; g.stroke();
            g.restore(); return;
          }
          g.globalAlpha = Math.min(1, p.life * 1.4); g.fillStyle = p.star ? '#ffffff' : p.col;   // (only alpha and fill change: no save/restore a piece)
          if (p.star) { var m = p.s * 3.4; g.drawImage(twinkle('#ffffff'), p.x - m / 2, p.y - m / 2, m, m); }
          else if (C2) { var m2 = p.s * 4.4; g.drawImage(c2Bits(p.col), (p.f || 0) * 64, 0, 64, 64, p.x - m2 / 2, p.y - m2 / 2, m2, m2); }   // 2.0: a chip of that sweet
          else { g.beginPath(); g.arc(p.x, p.y, p.s * 0.8, 0, 7); g.fill(); }
        });
        g.globalAlpha = 1;
        fx.chunks.forEach(function (c) {
          if (c.edge) return;
          g.save(); g.globalAlpha = Math.min(1, c.life * 4);
          if (C2) g.drawImage(C2.fx_gel, c.x - c.s * 0.1, c.y - c.s * 0.1, c.s * 1.2, c.s * 1.2);   // 2.0: a drop of the jelly itself
          else { g.fillStyle = '#ff6fb6'; g.beginPath(); g.roundRect(c.x, c.y, c.s, c.s, c.s * 0.3); g.fill(); }
          g.restore();
        });
        fx.bubbles.forEach(function (b) { if (b.life < 0.15) return; swText('+' + b.n, '#ffffff', (b.x + 0.5) * CELL, (b.y + 0.5) * CELL - (1 - b.life) * CELL * 0.5, CELL * 0.28); });
        fx.floats.forEach(function (f) { swText(f.text, f.col === '#000080' ? '#bfe0ff' : f.col, f.x, f.y, CELL * 0.3 * f.s); });
        fx.fly.forEach(function (f) {
          if (f.tx == null) { var gc = w.el.querySelector('.pc98-gico'), cr = cv.getBoundingClientRect(), gr = gc.getBoundingClientRect(), sc = size / cr.width; f.tx = (gr.left + gr.width / 2 - cr.left) * sc; f.ty = (gr.top + gr.height / 2 - cr.top) * sc; }
          var tx = f.tx, ty = f.ty, k = Math.min(1, f.age / 0.3), e = k * k;
          var sx0 = (f.x + 0.5) * CELL, sy0 = (f.y + 0.5) * CELL, s2 = CELL * (0.8 - 0.4 * k);
          g.drawImage(art(f.t), sx0 + (tx - sx0) * e - s2 / 2, sy0 + (ty - sy0) * e - Math.sin(k * Math.PI) * CELL - s2 / 2, s2, s2);
        });
        if (fx.stamp) swText(fx.stamp.t, '#ffd23f', fx.stamp.x, fx.stamp.y, CELL * 0.5);
        if (fx.word) { var wl = fx.word.life, pop = wl > 0.85 ? 1 + (wl - 0.85) * 2 : 1; swText(fx.word.text, '#ffe066', size / 2, sizeH * 0.42, CELL * 0.62 * pop); }
        if (!noHint) hintRing(now);
      }
      function hintRing(now) {   // the hinted pair's outline, blinking
        if (!hint || !(((now / 300) | 0) % 2)) return;
        var hx = Math.min(hint[0], hint[2]) * CELL + 2, hy = Math.min(hint[1], hint[3]) * CELL + 2;
        g.save(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3; g.beginPath(); g.roundRect(hx, hy, (Math.abs(hint[2] - hint[0]) + 1) * CELL - 4, (Math.abs(hint[3] - hint[1]) + 1) * CELL - 4, CELL * 0.24); g.stroke(); g.restore();
      }
      // the MR bomb as pixel art: a dark disc, the six colours stepping round it, "MR" in 3×5 letters
      var bombFrames = [];
      function bombFrame(i) {
        if (bombFrames[i]) return bombFrames[i];
        var c = canvas(16, 16), q = c.getContext('2d'), R = function (x, y, w2, h2, col) { q.fillStyle = col; q.fillRect(x, y, w2, h2); };
        for (var y = 0; y < 16; y++) { var hw = Math.floor(Math.sqrt(64 - (y - 7.5) * (y - 7.5))); R(8 - hw, y, hw * 2, 1, '#1b1530'); }
        for (var k = 0; k < 6; k++) { var an = (k + i) / 6 * Math.PI * 2; R(Math.round(7 + Math.cos(an) * 5) - 1, Math.round(7 + Math.sin(an) * 5) - 1, 3, 3, PCOL[k]); }
        [[5, 7, 7, 5, 5], [6, 5, 6, 5, 5]].forEach(function (rows, li) { for (var ry = 0; ry < 5; ry++) for (var rx = 0; rx < 3; rx++) if (rows[ry] & (4 >> rx)) R(4 + li * 4 + rx, 6 + ry, 1, 1, '#ffffff'); });
        return (bombFrames[i] = c);
      }
      var striped = {};
      function stripedOf(t, dir) {
        var key = t + dir; if (C2 && C2['p' + key] && !(t === 14 && C3 && C3.berry)) return c2Fit('p' + key); if (striped[key]) return striped[key];
        var P0 = art(t), S = P0.width, B = S / 16, c = canvas(S, S), q = c.getContext('2d'); q.drawImage(P0, 0, 0);   // the piece's own size: 16 px pixel art or a 128 px drink
        var d = q.getImageData(0, 0, S, S), px = d.data;
        for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) {
          var i = (y * S + x) * 4, band = ((((dir === 'h' ? y : x) / B) | 0) + 1) % 4;
          if (!px[i + 3]) continue;
          if (band < 2) { px[i] = px[i] + (255 - px[i]) * 0.72; px[i + 1] = px[i + 1] + (255 - px[i + 1]) * 0.72; px[i + 2] = px[i + 2] + (255 - px[i + 2]) * 0.72; }
          else { px[i] *= 0.82; px[i + 1] *= 0.82; px[i + 2] *= 0.82; }
        }
        q.putImageData(d, 0, 0);
        return (striped[key] = c);
      }
      /* SW: the board as glass sweets lie on, drawn once per size and kept */
      var swCache = {};
      function swCanvas(key, w2, h2, paint) {
        if (swCache[key]) return swCache[key];
        if (Object.keys(swCache).length > 120) swCache = {};   // keyed by size/theme: never thrashes across sprites
        var c2 = canvas(Math.round(w2), Math.round(h2)), q = c2.getContext('2d'); paint(q, c2.width, c2.height);
        return (swCache[key] = c2);
      }
      // the mood's colour (card-layout.js --ink), as r,g,b: the board's cells are tinted with it
      var inkRGB = null;
      function ink() {
        if (inkRGB) return inkRGB;
        // SW: the game's accent (--sw-ink, the RG theme's colour in the middle, card-layout.css), read once a game
        var el = SW && w && w.el.querySelector('.sw-candy'), v = (getComputedStyle(el || root).getPropertyValue(SW ? '--sw-ink' : '--ink') || '').trim() || (SW ? '#8fc5ff' : '#a8c7fa'), q = canvas(1, 1).getContext('2d');
        q.fillStyle = v; q.fillRect(0, 0, 1, 1); var d = q.getImageData(0, 0, 1, 1).data;
        return (inkRGB = d[0] + ',' + d[1] + ',' + d[2]);
      }
      function swBoard() {
        var holes = G.hole ? G.hole.map(function (r) { return r.map(function (v) { return v ? 1 : 0; }).join(''); }).join('') : '';
        var pal = THEME_PAL[curTheme] || THEME_PAL.classic;
        return swCanvas('b_' + curTheme + '_' + size + 'x' + sizeH + 'x' + K + holes, size * K, sizeH * K, function (q, W) {
          // One deep opaque panel in the world's ink, a rounded tile per cell a hair lighter (the user's picture): the pieces stand out, the scene stays round the board
          var u = W / NX, gp = 0.8 * K, H2 = q.canvas.height;
          var bg = q.createLinearGradient(0, 0, 0, H2);
          bg.addColorStop(0, pal.bg0);
          bg.addColorStop(0.55, pal.bg1);
          bg.addColorStop(1, pal.bg2);
          q.fillStyle = bg; q.beginPath(); q.roundRect(0, 0, W, H2, 10 * K); q.fill();
          for (var y = 0; y < NY; y++) for (var x = 0; x < NX; x++) {
            if (G.hole && G.hole[y][x]) continue;
            var alt = (x + y) & 1, cx = x * u + gp, cy = y * u + gp, cw = u - gp * 2, rr = 5 * K;
            q.fillStyle = alt ? pal.a1 : pal.a0;
            q.beginPath(); q.roundRect(cx, cy, cw, cw, rr); q.fill();
          }
        });
      }
      // cute sleeping mini-monster hidden underneath translucent 3D jelly/ice blocks
      function swMiniMonster(ci) {
        return swCanvas('mmon' + ci, 64, 64, function (q) {
          var cols = [['#8ef4c8', '#34c986', '#168056'], ['#ffd294', '#ff923a', '#ba5010'], ['#ffadc8', '#f2588c', '#a81c52']][ci % 3];
          q.fillStyle = cols[2];
          q.beginPath(); q.arc(20, 19, 8, 0, 7); q.arc(44, 19, 8, 0, 7); q.fill();
          var g0 = q.createRadialGradient(26, 24, 4, 32, 36, 26);
          g0.addColorStop(0, cols[0]); g0.addColorStop(0.55, cols[1]); g0.addColorStop(1, cols[2]);
          q.fillStyle = g0; q.beginPath(); q.ellipse(32, 36, 22, 19, 0, 0, 7); q.fill();
          // rosy cheeks + peaceful closed sleeping eyes
          q.fillStyle = 'rgba(255, 120, 160, 0.45)';
          q.beginPath(); q.ellipse(20, 39, 4.5, 2.8, 0, 0, 7); q.ellipse(44, 39, 4.5, 2.8, 0, 0, 7); q.fill();
          q.strokeStyle = '#2d1832'; q.lineWidth = 2.4; q.lineCap = 'round';
          q.beginPath(); q.arc(24, 34, 4.2, 0.15, Math.PI - 0.15); q.stroke();
          q.beginPath(); q.arc(40, 34, 4.2, 0.15, Math.PI - 0.15); q.stroke();
          q.beginPath(); q.arc(32, 41, 2.6, 0.2, Math.PI - 0.2); q.stroke();
          q.fillStyle = 'rgba(255, 255, 255, 0.6)'; q.beginPath(); q.ellipse(26, 25, 6, 3, -0.4, 0, 7); q.fill();
        });
      }
      // thick sticky dripping pink & honey donut glaze (uses 3D rendered Nano Banana 3 WebP sprites when loaded!)
      function swGlaze(n) {
        if (C3 && (n > 1 ? C3.glaze2 : C3.glaze1)) return c3Fit(n > 1 ? 'glaze2' : 'glaze1', 1.14);
        return swCanvas('glz_' + (n > 1 ? 2 : 1), 128, 128, function (q) {
          var topC = n > 1 ? '#ffe89a' : '#ffd2ea', midC = n > 1 ? '#ff9d3b' : '#ff68b4', rimC = n > 1 ? '#c65610' : '#c62474';
          var blob = function () {
            q.beginPath();
            q.moveTo(22, 10); q.lineTo(106, 10); q.quadraticCurveTo(120, 10, 120, 24);
            q.bezierCurveTo(122, 48, 116, 66, 118, 92);
            q.quadraticCurveTo(118, 116, 98, 116);
            q.bezierCurveTo(86, 116, 84, 104, 74, 106);
            q.bezierCurveTo(64, 108, 62, 120, 50, 120);
            q.bezierCurveTo(36, 120, 36, 106, 26, 108);
            q.quadraticCurveTo(10, 110, 10, 92);
            q.bezierCurveTo(8, 66, 12, 48, 10, 24);
            q.quadraticCurveTo(10, 10, 22, 10);
            q.closePath();
          };
          q.save();
          // soft shadow under melted frosting
          q.fillStyle = 'rgba(72, 12, 42, 0.28)';
          q.save(); q.translate(0, 4); blob(); q.moveTo(64 + 34, 62); q.arc(64, 62, 34, 0, 7, true); q.fill('evenodd'); q.restore();
          // rich glossy melted strawberry/honey glaze frame with clean center peek window
          blob();
          q.moveTo(64 + 34, 62); q.arc(64, 62, 34, 0, 7, true);
          var g1 = q.createLinearGradient(0, 10, 0, 120);
          g1.addColorStop(0, topC); g1.addColorStop(0.52, midC); g1.addColorStop(1, rimC);
          q.fillStyle = g1; q.fill('evenodd');
          // soft glossy rim & inner icing bevel
          q.strokeStyle = 'rgba(255, 255, 255, 0.55)'; q.lineWidth = 2.4; blob(); q.stroke();
          q.strokeStyle = 'rgba(130, 14, 64, 0.42)'; q.lineWidth = 2.6; q.beginPath(); q.arc(64, 62, 34, 0, 7); q.stroke();
          // wet specular icing highlights on top & drips
          q.fillStyle = 'rgba(255, 255, 255, 0.72)';
          q.beginPath(); q.roundRect(22, 15, 62, 8, 4); q.fill();
          q.beginPath(); q.ellipse(94, 19, 9, 4, 0.2, 0, 7); q.fill();
          q.fillStyle = 'rgba(255, 255, 255, 0.52)';
          q.beginPath(); q.ellipse(50, 111, 5, 3, 0, 0, 7); q.ellipse(100, 107, 5, 3, 0, 0, 7); q.fill();
          // colorful sugar sprinkles
          var spC = ['#fff59d', '#80f0ff', '#ffffff', '#9cff88'];
          [[24, 34, 0.5], [52, 22, -0.3], [88, 26, 0.7], [108, 44, -0.6], [24, 92, 0.4], [94, 96, -0.5]].forEach(function (s, idx) {
            q.save(); q.translate(s[0], s[1]); q.rotate(s[2]);
            q.fillStyle = spC[idx % 4]; q.beginPath(); q.roundRect(-5.5, -2.2, 11, 4.4, 2.2); q.fill(); q.restore();
          });
          q.restore();
        });
      }
      // King Monster inside a giant iridescent floating soap bubble (3D rendered fluffy green King Monster in soap bubble!)
      function swKingBubble() {
        if (C3 && C3.king) return c3Fit('king', 1.12);
        return swCanvas('kingbub', 128, 128, function (q) {
          // soft iridescent soap bubble interior
          var bg = q.createRadialGradient(46, 42, 8, 64, 64, 56);
          bg.addColorStop(0, 'rgba(255, 255, 255, 0.48)');
          bg.addColorStop(0.58, 'rgba(134, 232, 255, 0.32)');
          bg.addColorStop(0.84, 'rgba(255, 152, 236, 0.45)');
          bg.addColorStop(1, 'rgba(116, 224, 255, 0.78)');
          q.fillStyle = bg; q.beginPath(); q.arc(64, 64, 55, 0, 7); q.fill();
          // cute fluffy King Monster sitting inside the bubble
          var mg = q.createRadialGradient(56, 62, 6, 64, 72, 34);
          mg.addColorStop(0, '#96ffd0'); mg.addColorStop(0.55, '#2fd08c'); mg.addColorStop(1, '#128056');
          q.fillStyle = mg; q.beginPath(); q.ellipse(64, 74, 30, 26, 0, 0, 7); q.fill();
          // ears
          q.fillStyle = '#22a672'; q.beginPath(); q.arc(42, 56, 8, 0, 7); q.arc(86, 56, 8, 0, 7); q.fill();
          // royal golden crown with ruby jewel
          var cg = q.createLinearGradient(0, 30, 0, 54);
          cg.addColorStop(0, '#fff4a8'); cg.addColorStop(0.55, '#ffc82c'); cg.addColorStop(1, '#c87c08');
          q.fillStyle = cg; q.strokeStyle = '#804a00'; q.lineWidth = 2.5; q.lineJoin = 'round';
          q.beginPath(); q.moveTo(46, 52); q.lineTo(43, 34); q.lineTo(56, 44); q.lineTo(64, 28); q.lineTo(72, 44); q.lineTo(85, 34); q.lineTo(82, 52); q.closePath(); q.fill(); q.stroke();
          q.fillStyle = '#ff3878'; q.beginPath(); q.arc(64, 45, 4, 0, 7); q.fill();
          // bright happy eyes & rosy cheeks
          q.fillStyle = '#1b1426'; q.beginPath(); q.arc(53, 72, 5, 0, 7); q.arc(75, 72, 5, 0, 7); q.fill();
          q.fillStyle = '#ffffff'; q.beginPath(); q.arc(51, 70, 2, 0, 7); q.arc(73, 70, 2, 0, 7); q.fill();
          q.fillStyle = 'rgba(255, 120, 165, 0.55)'; q.beginPath(); q.ellipse(44, 78, 5, 3, 0, 0, 7); q.ellipse(84, 78, 5, 3, 0, 0, 7); q.fill();
          q.strokeStyle = '#1b1426'; q.lineWidth = 2.8; q.lineCap = 'round'; q.beginPath(); q.arc(64, 78, 5.5, 0.2, Math.PI - 0.2); q.stroke();
          // soap bubble rainbow rim & crisp specular arc
          q.strokeStyle = 'rgba(255, 255, 255, 0.92)'; q.lineWidth = 3.5; q.beginPath(); q.arc(64, 64, 54, 0, 7); q.stroke();
          q.fillStyle = 'rgba(255, 255, 255, 0.82)'; q.beginPath(); q.ellipse(40, 34, 15, 7, -0.65, 0, 7); q.fill();
          q.fillStyle = '#ffffff'; q.beginPath(); q.arc(28, 48, 4.5, 0, 7); q.fill();
        });
      }
      function swJelly(n, cracked) {
        var key = 'j3d' + (C3 && C3.ice_tile ? 's' : '') + (n > 1 ? 2 : 1) + (cracked ? 'c' : '') + '_' + CELL + 'x' + K;
        return swCanvas(key, CELL * K, CELL * K, function (q, W) {
          if (C3 && C3.ice_tile) {
            q.imageSmoothingEnabled = true; q.imageSmoothingQuality = 'high';
            if (n > 1) {
              q.fillStyle = 'rgba(255, 182, 232, 0.24)'; q.beginPath(); q.roundRect(W * 0.04, W * 0.04, W * 0.92, W * 0.92, W * 0.16); q.fill();
            }
            q.drawImage(C3.ice_tile, 0, 0, W, W);
            if (cracked) {
              q.strokeStyle = 'rgba(28, 92, 152, 0.72)'; q.lineWidth = Math.max(1.8, W * 0.036); q.lineCap = 'round'; q.lineJoin = 'round';
              q.beginPath(); q.moveTo(W * 0.18, W * 0.22); q.lineTo(W * 0.46, W * 0.48); q.lineTo(W * 0.36, W * 0.82);
              q.moveTo(W * 0.46, W * 0.48); q.lineTo(W * 0.78, W * 0.56); q.lineTo(W * 0.84, W * 0.24); q.stroke();
              q.strokeStyle = 'rgba(255, 255, 255, 0.94)'; q.lineWidth = Math.max(1.1, W * 0.02);
              q.beginPath(); q.moveTo(W * 0.17, W * 0.21); q.lineTo(W * 0.45, W * 0.47); q.lineTo(W * 0.35, W * 0.81);
              q.moveTo(W * 0.45, W * 0.47); q.lineTo(W * 0.77, W * 0.55); q.lineTo(W * 0.83, W * 0.23); q.stroke();
            }
            return;
          }
          var m = W * 0.04, s2 = W - m * 2, rr = W * 0.18, rim = W * (n > 1 ? 0.1 : 0.075);
          // soft 3D translucent frosted crystal/jelly block (glassy edges, no harsh cartoon outlines)
          q.fillStyle = 'rgba(10, 44, 96, 0.2)'; q.beginPath(); q.roundRect(m, m + W * 0.03, s2, s2, rr); q.fill();
          var baseG = q.createLinearGradient(0, m, 0, W - m);
          baseG.addColorStop(0, n > 1 ? 'rgba(255, 234, 248, 0.78)' : 'rgba(240, 236, 255, 0.54)');
          baseG.addColorStop(0.55, n > 1 ? 'rgba(232, 168, 230, 0.72)' : 'rgba(198, 186, 246, 0.44)');
          baseG.addColorStop(1, n > 1 ? 'rgba(184, 124, 214, 0.78)' : 'rgba(148, 152, 232, 0.54)');
          q.fillStyle = baseG; q.beginPath(); q.roundRect(m, m, s2, s2, rr); q.fill();
          var inM = m + rim, inS = s2 - rim * 2, inR = Math.max(2, rr - rim * 0.6);
          var bodyG = q.createLinearGradient(0, inM, 0, inM + inS);
          bodyG.addColorStop(0, n > 1 ? 'rgba(255, 248, 254, 0.52)' : 'rgba(255, 250, 255, 0.34)');
          bodyG.addColorStop(0.6, n > 1 ? 'rgba(232, 196, 242, 0.36)' : 'rgba(208, 216, 255, 0.22)');
          bodyG.addColorStop(1, n > 1 ? 'rgba(196, 154, 224, 0.46)' : 'rgba(170, 178, 242, 0.3)');
          q.fillStyle = bodyG; q.beginPath(); q.roundRect(inM, inM, inS, inS, inR); q.fill();
          q.strokeStyle = 'rgba(255, 255, 255, 0.72)'; q.lineWidth = Math.max(1.2, W * 0.024);
          q.beginPath(); q.roundRect(m + W * 0.012, m + W * 0.012, s2 - W * 0.024, s2 - W * 0.024, rr); q.stroke();
          q.fillStyle = 'rgba(255, 255, 255, 0.62)';
          q.beginPath(); q.roundRect(m + W * 0.14, m + W * 0.06, s2 - W * 0.34, W * 0.085, W * 0.045); q.fill();
          q.fillStyle = 'rgba(255, 255, 255, 0.8)';
          q.beginPath(); q.arc(m + W * 0.15, m + W * 0.22, W * 0.026, 0, 7); q.fill();
          if (n > 1) {
            q.strokeStyle = 'rgba(255, 255, 255, 0.52)'; q.lineWidth = Math.max(1.1, W * 0.02);
            q.beginPath(); q.roundRect(inM, inM, inS, inS, inR); q.stroke();
          }
          // visible fracture/crack state when hit or cracked down from layer 2
          if (cracked) {
            q.strokeStyle = 'rgba(34, 96, 158, 0.68)'; q.lineWidth = Math.max(1.8, W * 0.036); q.lineCap = 'round'; q.lineJoin = 'round';
            q.beginPath(); q.moveTo(W * 0.2, W * 0.24); q.lineTo(W * 0.48, W * 0.48); q.lineTo(W * 0.38, W * 0.8);
            q.moveTo(W * 0.48, W * 0.48); q.lineTo(W * 0.78, W * 0.56); q.lineTo(W * 0.84, W * 0.26);
            q.moveTo(W * 0.78, W * 0.56); q.lineTo(W * 0.82, W * 0.82); q.stroke();
            q.strokeStyle = 'rgba(255, 255, 255, 0.94)'; q.lineWidth = Math.max(1.1, W * 0.02);
            q.beginPath(); q.moveTo(W * 0.19, W * 0.23); q.lineTo(W * 0.47, W * 0.47); q.lineTo(W * 0.37, W * 0.79);
            q.moveTo(W * 0.47, W * 0.47); q.lineTo(W * 0.77, W * 0.55); q.lineTo(W * 0.83, W * 0.25); q.stroke();
          }
        });
      }
      // soft elliptical contact drop shadow rendered under all pieces so they pop against the lighter glass board
      function swShadow() {
        return swCanvas('shd' + CELL + 'x' + K, Math.max(16, CELL * K), Math.max(16, Math.round(CELL * K * 0.45)), function (q, W, H) {
          var a = q.createRadialGradient(W / 2, H / 2, W * 0.08, W / 2, H / 2, W * 0.46);
          a.addColorStop(0, 'rgba(8, 28, 68, 0.42)');
          a.addColorStop(0.55, 'rgba(8, 28, 68, 0.22)');
          a.addColorStop(1, 'rgba(8, 28, 68, 0)');
          q.save(); q.scale(1, H / W); q.fillStyle = a; q.beginPath(); q.arc(W / 2, W / 2, W * 0.46, 0, 7); q.fill(); q.restore();
        });
      }
      // glowing aura behind 4-match striped, wrapped, and 5-match color bombs
      function swGlow(col) {
        return swCanvas('glw' + col, 128, 128, function (q) {
          var a = q.createRadialGradient(64, 64, 14, 64, 64, 62);
          a.addColorStop(0, '#ffffff');
          a.addColorStop(0.38, col);
          a.addColorStop(1, 'rgba(255, 255, 255, 0)');
          q.fillStyle = a; q.fillRect(0, 0, 128, 128);
        });
      }
      // colored glossy 3D soda bottle matching the piece/monster's color: matching it raises the soda level!
      var BOTTLE_Z = 1.34;   // a bottle stands taller than its cell
      function swBottle(t) {
        if (C3) {
          var bk = t === 18 ? 'bot18' : t === 19 ? 'bot19' : t === 20 ? 'bot20' : null;
          if (bk && C3[bk]) return c3Fit(bk, BOTTLE_Z);
        }
        return swCanvas('bot' + t, 128, 128, function (q) {
          var col = PCOL[t] || '#ec4899';
          q.save(); q.translate(64, 66); q.rotate(0.36);
          // bottle silhouette path
          var bPath = function () {
            q.beginPath();
            q.moveTo(-11, -50); q.lineTo(11, -50); q.lineTo(12, -30);
            q.bezierCurveTo(14, -20, 27, -14, 27, 2);
            q.lineTo(27, 40); q.quadraticCurveTo(27, 50, 16, 50);
            q.lineTo(-16, 50); q.quadraticCurveTo(-27, 50, -27, 40);
            q.lineTo(-27, 2); q.bezierCurveTo(-27, -14, -14, -20, -12, -30);
            q.closePath();
          };
          // glass outer dark outline + frosted shell
          q.fillStyle = 'rgba(10, 32, 68, 0.35)'; bPath(); q.fill();
          q.save(); bPath(); q.clip();
          // pale glass upper neck background
          q.fillStyle = 'rgba(235, 248, 255, 0.85)'; q.fillRect(-30, -54, 60, 110);
          // fizzy colored soda liquid inside (matching monster/piece color)
          q.fillStyle = col; q.fillRect(-30, -26, 60, 80);
          var shade = q.createLinearGradient(-27, 0, 27, 0);
          shade.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
          shade.addColorStop(0.28, 'rgba(255, 255, 255, 0.08)');
          shade.addColorStop(0.75, 'rgba(0, 0, 0, 0.14)');
          shade.addColorStop(1, 'rgba(0, 0, 0, 0.34)');
          q.fillStyle = shade; q.fillRect(-30, -54, 60, 110);
          // fizz meniscus inside bottle neck
          q.fillStyle = 'rgba(255, 255, 255, 0.72)'; q.beginPath(); q.ellipse(0, -25, 13, 3.5, 0, 0, 7); q.fill();
          // internal rising soda bubbles
          q.fillStyle = 'rgba(255, 255, 255, 0.65)';
          [[-11, 32, 3.4], [8, 24, 2.8], [-5, 12, 2.2], [13, 36, 2.4], [2, -8, 2.6], [-14, 18, 2]].forEach(function (b) { q.beginPath(); q.arc(b[0], b[1], b[2], 0, 7); q.fill(); });
          // crisp tilted white "Soda" band/label
          q.fillStyle = 'rgba(255, 255, 255, 0.24)'; q.fillRect(-27, -2, 54, 26);
          q.fillStyle = '#ffffff'; q.font = '900 18px Inter, system-ui, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle';
          q.strokeStyle = 'rgba(10, 28, 60, 0.48)'; q.lineWidth = 3.5; q.lineJoin = 'round';
          q.strokeText('Soda', 0, 12); q.fillText('Soda', 0, 12);
          // curved glossy glass highlight along left side
          q.fillStyle = 'rgba(255, 255, 255, 0.68)';
          q.beginPath(); q.roundRect(-21, -8, 7, 46, 3.5); q.fill();
          q.beginPath(); q.roundRect(-9, -42, 4, 22, 2); q.fill();
          q.restore();
          // crisp white glass outline
          q.strokeStyle = 'rgba(255, 255, 255, 0.88)'; q.lineWidth = 2.6; bPath(); q.stroke();
          // metallic crimped bottle cap
          var capG = q.createLinearGradient(-13, -56, 13, -56);
          capG.addColorStop(0, '#eef7ff'); capG.addColorStop(0.5, '#b8d4ea'); capG.addColorStop(1, '#6f8ea8');
          q.fillStyle = capG; q.beginPath(); q.roundRect(-13, -57, 26, 9, 3.5); q.fill();
          q.strokeStyle = '#36506b'; q.lineWidth = 2; q.stroke();
          q.restore();
        });
      }
      // a drink stands on a glossy bubble in its colour, so a can reads as a sweet among sweets
      function swTile(t) {
        return swCanvas('t' + t, 128, 128, function (q) {
          var col = PCOL[t], a = q.createRadialGradient(44, 34, 4, 64, 64, 66);
          a.addColorStop(0, 'rgba(255,255,255,.95)'); a.addColorStop(0.35, col); a.addColorStop(1, 'rgba(0,0,0,.55)');
          q.save(); q.shadowColor = 'rgba(0,0,0,.35)'; q.shadowBlur = 8; q.shadowOffsetY = 5; q.fillStyle = col; q.beginPath(); q.roundRect(8, 8, 112, 112, 34); q.fill(); q.restore();
          q.globalAlpha = 0.75; q.fillStyle = a; q.beginPath(); q.roundRect(8, 8, 112, 112, 34); q.fill(); q.globalAlpha = 1;
          q.fillStyle = 'rgba(255,255,255,.45)'; q.beginPath(); q.roundRect(20, 14, 88, 26, 13); q.fill();
        });
      }
      // a drink: its own picture, a soft glow of its colour behind it and drawn a little larger, so a
      // narrow can weighs as much on the board as a round sweet (the picture itself is not changed)
      function swDrink(t) {
        return swCanvas('d' + t, 128, 128, function (q) {
          var a = q.createRadialGradient(64, 66, 8, 64, 66, 58); a.addColorStop(0, PCOL[t]); a.addColorStop(1, 'rgba(0,0,0,0)');
          q.globalAlpha = 0.45; q.fillStyle = a; q.beginPath(); q.arc(64, 66, 58, 0, 7); q.fill(); q.globalAlpha = 1;
          q.shadowColor = 'rgba(0,0,0,.4)'; q.shadowBlur = 7; q.shadowOffsetY = 5;
          q.imageSmoothingQuality = 'high'; q.drawImage(PIECES[t], 2, 0, 124, 124);
        });
      }
      // Kafijas sprādziens (wrapped): a shining cellophane twist round the sweet
      // 2.0: the frame round a special sweet, inset px from a 256 canvas: a soft cream fill, a cream rim, brighter corners
      // 2.0: each sprite made once at the size it is drawn (the cell's own pixels), not 256 px scaled down every frame
      var fitPx = 0, fitC = {};
      function c2Fit(key, sc, make) {
        var px = Math.round(CELL * K);
        if (px !== fitPx) { fitC = {}; fitPx = px; }   // resized: made again at the new size
        if (fitC[key]) return fitC[key];
        var n = Math.round(px * (sc || 1)), c = canvas(n, n), q = c.getContext('2d');
        q.imageSmoothingEnabled = true; q.imageSmoothingQuality = 'high'; q.drawImage(make ? make() : C2[key], 0, 0, n, n);
        return (fitC[key] = c);
      }
      function c3Fit(key, sc) {
        var px = Math.round(CELL * K);
        if (px !== fitPx) { fitC = {}; fitPx = px; }
        var ck = 'c3_' + key + '_' + (sc || 1);
        if (fitC[ck]) return fitC[ck];
        var n = Math.max(16, Math.round(px * (sc || 1))), c = canvas(n, n), q = c.getContext('2d');
        q.imageSmoothingEnabled = true; q.imageSmoothingQuality = 'high'; q.drawImage(C3[key], 0, 0, n, n);
        return (fitC[ck] = c);
      }
      function c2Frame(q, m) {
        var w = 256 - m * 2, r = w * 0.16;
        q.fillStyle = 'rgba(255,232,200,.13)'; q.beginPath(); q.roundRect(m, m, w, w, r); q.fill();
        q.strokeStyle = 'rgba(255,226,180,.85)'; q.lineWidth = 5; q.stroke();
        q.strokeStyle = '#fff6e6'; q.lineWidth = 6; q.lineCap = 'round'; var k = w * 0.13, e = m + 12, f = 256 - m - 12;
        [[e, e, 1, 1], [f, e, -1, 1], [e, f, 1, -1], [f, f, -1, -1]].forEach(function (c) { q.beginPath(); q.moveTo(c[0], c[1] + c[3] * k); q.quadraticCurveTo(c[0], c[1], c[0] + c[2] * k, c[1]); q.stroke(); });
      }
      function swWrap(t) {
        if (C2) return c2Fit('w2', 1.24, function () { var c = canvas(256, 256), q = c.getContext('2d');   // 2.0 (the user's mockup): a cream frame with bright corners, gold twists at the sweet's sides
          c2Frame(q, 16);
          [-1, 1].forEach(function (d) {
            var x0 = 128 + d * 80, x1 = 128 + d * 120, a = q.createLinearGradient(0, 94, 0, 162);
            a.addColorStop(0, '#fff0b0'); a.addColorStop(0.5, '#f2c033'); a.addColorStop(1, '#b8800f');
            q.fillStyle = a; q.beginPath(); q.moveTo(x0, 128); q.quadraticCurveTo(x0 + d * 12, 108, x1, 94); q.quadraticCurveTo(x1 - d * 8, 128, x1, 162); q.quadraticCurveTo(x0 + d * 12, 148, x0, 128); q.fill();
            q.fillStyle = 'rgba(255,255,255,.55)'; q.beginPath(); q.moveTo(x0 + d * 8, 123); q.lineTo(x1 - d * 5, 101); q.lineTo(x1 - d * 10, 113); q.closePath(); q.fill();
          });
          return c;
        });
        return swCanvas('w' + t, 128, 128, function (q) {
          var col = PCOL[t] || '#ffd23f', a = q.createRadialGradient(64, 64, 10, 64, 64, 62);
          a.addColorStop(0, 'rgba(255,255,255,.9)'); a.addColorStop(0.5, col); a.addColorStop(1, 'rgba(255,255,255,0)');
          q.fillStyle = a; q.beginPath(); q.arc(64, 64, 62, 0, 7); q.fill();
          q.fillStyle = 'rgba(255,255,255,.85)'; q.strokeStyle = col; q.lineWidth = 3;
          [[22, 1], [106, -1]].forEach(function (e) { q.beginPath(); q.moveTo(e[0], 64); q.lineTo(e[0] - e[1] * 22, 40); q.lineTo(e[0] - e[1] * 16, 64); q.lineTo(e[0] - e[1] * 22, 88); q.closePath(); q.fill(); q.stroke(); });
        });
      }
      // MR bumba: a glossy dark ball, the sweets' colours round it, "MR" on it
      function swBomb() {
        if (C2) return c2Fit('bomb');
        return swCanvas('mr', 128, 128, function (q) {
          q.save(); q.shadowColor = 'rgba(0,0,0,.4)'; q.shadowBlur = 8; q.shadowOffsetY = 5;
          var a = q.createRadialGradient(46, 40, 6, 64, 66, 58); a.addColorStop(0, '#5b6bb0'); a.addColorStop(0.5, '#1d2350'); a.addColorStop(1, '#070915');
          q.fillStyle = a; q.beginPath(); q.arc(64, 64, 54, 0, 7); q.fill(); q.restore();
          var cols = ['#f0283f', '#ff8a12', '#ffd21c', '#3fcb3a', '#2f8bff', '#ff4f9a'];
          for (var i = 0; i < 18; i++) { var an = i / 18 * Math.PI * 2; q.fillStyle = cols[i % 6]; q.beginPath(); q.arc(64 + Math.cos(an) * 42, 64 + Math.sin(an) * 42, 6.5, 0, 7); q.fill(); }
          q.fillStyle = '#ffffff'; q.font = '900 34px Inter, system-ui, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('MR', 64, 67);
          shine(q, 44, 32, 13, 6);
        });
      }
      function swGold() {
        if (C2) return c2Fit('g2', 1.2, function () { var c = canvas(256, 256); c2Frame(c.getContext('2d'), 28); return c; });   // the same frame; the star is drawn over it
        return swCanvas('g', 128, 128, function (q) {
          var a = q.createRadialGradient(64, 64, 30, 64, 64, 64); a.addColorStop(0, 'rgba(255,214,80,0)'); a.addColorStop(0.75, 'rgba(255,214,80,.55)'); a.addColorStop(1, 'rgba(255,214,80,0)');
          q.fillStyle = a; q.fillRect(0, 0, 128, 128);
        });
      }
      // an ice block: glossy 3D semi-transparent frosted crystal cube with thick edges, highlights & sharp crack state when hit
      function swIce(n) {
        return swCanvas('ice3d_' + (n > 1 ? 2 : 1), 128, 128, function (q) {
          q.save(); q.shadowColor = 'rgba(8, 42, 92, 0.34)'; q.shadowBlur = 7; q.shadowOffsetY = 5;
          var a = q.createLinearGradient(0, 8, 0, 120);
          a.addColorStop(0, n > 1 ? 'rgba(242, 252, 255, 0.96)' : 'rgba(222, 246, 255, 0.88)');
          a.addColorStop(0.55, n > 1 ? 'rgba(176, 226, 252, 0.93)' : 'rgba(148, 212, 248, 0.82)');
          a.addColorStop(1, n > 1 ? 'rgba(112, 186, 236, 0.96)' : 'rgba(98, 174, 230, 0.86)');
          q.fillStyle = a; q.beginPath(); q.roundRect(8, 8, 112, 112, 24); q.fill(); q.restore();
          // thick outer luminous ice bevel & recessed crystal pane
          q.strokeStyle = 'rgba(255, 255, 255, 0.95)'; q.lineWidth = 4; q.beginPath(); q.roundRect(10, 10, 108, 108, 22); q.stroke();
          q.fillStyle = n > 1 ? 'rgba(255, 255, 255, 0.35)' : 'rgba(225, 248, 255, 0.22)';
          q.beginPath(); q.roundRect(22, 22, 84, 84, 14); q.fill();
          q.strokeStyle = 'rgba(255, 255, 255, 0.72)'; q.lineWidth = 2.5; q.stroke();
          q.fillStyle = 'rgba(255, 255, 255, 0.85)'; q.beginPath(); q.roundRect(20, 15, 72, 13, 6.5); q.fill();
          q.fillStyle = 'rgba(255, 255, 255, 0.92)'; q.beginPath(); q.arc(24, 36, 4, 0, 7); q.fill();
          for (var i = 0; i < 10; i++) { q.fillStyle = 'rgba(255, 255, 255, 0.78)'; q.fillRect(22 + ((i * 39) % 80), 36 + ((i * 29) % 68), 3.5, 3.5); }
          if (n <= 1) {
            q.strokeStyle = 'rgba(28, 92, 148, 0.78)'; q.lineWidth = 4; q.lineCap = 'round'; q.lineJoin = 'round';
            q.beginPath(); q.moveTo(26, 36); q.lineTo(56, 62); q.lineTo(44, 98); q.moveTo(56, 62); q.lineTo(90, 72); q.lineTo(102, 104); q.moveTo(90, 72); q.lineTo(98, 34); q.stroke();
            q.strokeStyle = 'rgba(255, 255, 255, 0.95)'; q.lineWidth = 1.8;
            q.beginPath(); q.moveTo(25, 34); q.lineTo(55, 60); q.lineTo(43, 96); q.moveTo(55, 60); q.lineTo(89, 70); q.lineTo(97, 32); q.stroke();
          }
        });
      }
      function pieceSW(c, px, py, now) {
        if (c.t === HOLE) return;
        var k = c.k || 1, sq = c.sq || 0, s = CELL * 0.88 * k;   // the spec: a piece is 88 % of its cell
        var sw = s * (1 + sq * 0.14), shh = s * (1 - sq * 0.14), ox = (CELL - sw) / 2, oy = CELL - (CELL - s) / 2 - shh;   // squash from the bottom
        var X = px + ox, Y = py + oy;
        var alpha = c.a == null ? 1 : Math.max(0, c.a);
        g.globalAlpha = alpha;
        g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
        // soft contact drop shadow under all monsters, donuts, candies, bottles, and blockers so they pop off the glass grid
        g.drawImage(swShadow(), X + sw * 0.04, Y + shh * 0.68, sw * 0.92, shh * 0.42);
        if (c.gold) g.drawImage(swGold(), px - CELL * 0.1, py - CELL * 0.1, CELL * 1.2, CELL * 1.2);
        if (c.t === ICE) g.drawImage(swIce(c.ice), X, Y, sw, shh);
        else if (c.t === CHOC) g.drawImage(swChoc(), X, Y, sw, shh);
        else if (c.t === BEAN) g.drawImage(swBean(), X, Y, sw, shh);
        else if (c.t === BUBBLE) {
          var bob = RM ? 0 : Math.sin(now * 0.004) * CELL * 0.025;
          g.drawImage(swKingBubble(), X - sw * 0.06, Y - shh * 0.06 + bob, sw * 1.12, shh * 1.12);
        } else if (c.t === -1) {
          // 5-match color bomb: pulsing multi-color glowing halo + twinkling sparkles
          var pulse = 0.5 + 0.5 * Math.sin(now / 210), p = 1 + Math.sin(now / 260) * 0.045;
          g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha * (0.45 + pulse * 0.3);
          g.drawImage(swGlow('#ffe066'), X - sw * 0.24, Y - shh * 0.24, sw * 1.48, shh * 1.48);
          g.restore(); g.globalAlpha = alpha;
          g.drawImage(swBomb(), X + sw * (1 - p) / 2, Y + shh * (1 - p) / 2, sw * p, shh * p);
          if (!RM && Q > 0) {
            for (var si = 0; si < 3; si++) {
              var san = now * 0.0024 + si * 2.09, stx = px + CELL * 0.5 + Math.cos(san) * CELL * 0.36, sty = py + CELL * 0.5 + Math.sin(san) * CELL * 0.36, stm = CELL * (0.24 + 0.08 * Math.sin(now * 0.008 + si));
              g.drawImage(twinkle('#ffffff'), stx - stm / 2, sty - stm / 2, stm, stm);
            }
          }
        } else {
          var gNow = (hint && !anim.length && !swapOff && !fx.parts.length) ? 0 : now;
          if (c.s === 'w') {
            var wp = 0.5 + 0.5 * Math.sin(gNow / 220);
            g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha * (0.42 + wp * 0.28);
            g.drawImage(swGlow(PCOL[c.t] || '#ffd23f'), X - sw * 0.22, Y - shh * 0.22, sw * 1.44, shh * 1.44);
            g.restore(); g.globalAlpha = alpha;
            g.drawImage(swWrap(c.t), X - sw * 0.12, Y - shh * 0.12, sw * 1.24, shh * 1.24);
          } else if (c.s === 'h' || c.s === 'v') {
            // 4-match striped power-up: luminous pulsing glow aura behind piece
            var sp2 = 0.5 + 0.5 * Math.sin(gNow / 200);
            g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = alpha * (0.42 + sp2 * 0.28);
            g.drawImage(swGlow(PCOL[c.t] || '#ffffff'), X - sw * 0.2, Y - shh * 0.2, sw * 1.4, shh * 1.4);
            g.restore(); g.globalAlpha = alpha;
          }
          var pic = c.bottle ? swBottle(c.t) : (c.s === 'h' || c.s === 'v' ? stripedOf(c.t, c.s) : c.t <= 6 ? swDrink(c.t) : art(c.t)), z = c.s === 'w' ? 0.8 : c.bottle ? BOTTLE_Z : 1;
          g.drawImage(pic, X + sw * (1 - z) / 2, Y + shh * (1 - z) / 2, sw * z, shh * z);
          if (c.s === 'h' || c.s === 'v') {
            // crisp glowing directional laser stripes & animated chevron accents so 4-match power-ups pop on all pieces
            var cx = px + CELL * 0.5, cy = py + CELL * 0.5, glowA = 0.65 + 0.3 * Math.sin(gNow / 170), chev = CELL * 0.37 + Math.sin(gNow / 190) * CELL * 0.03;
            g.save(); g.globalAlpha = alpha * glowA;
            g.strokeStyle = 'rgba(255, 255, 255, 0.92)'; g.lineWidth = Math.max(2, CELL * 0.055); g.lineCap = 'round';
            if (c.s === 'h') {
              g.beginPath(); g.moveTo(X + sw * 0.12, cy - shh * 0.16); g.lineTo(X + sw * 0.88, cy - shh * 0.16); g.moveTo(X + sw * 0.12, cy + shh * 0.16); g.lineTo(X + sw * 0.88, cy + shh * 0.16); g.stroke();
              g.fillStyle = '#ffffff';
              [[-1, cx - chev], [1, cx + chev]].forEach(function (d) { g.beginPath(); g.moveTo(d[1] + d[0] * CELL * 0.09, cy); g.lineTo(d[1] - d[0] * CELL * 0.03, cy - CELL * 0.08); g.lineTo(d[1] - d[0] * CELL * 0.03, cy + CELL * 0.08); g.closePath(); g.fill(); });
            } else {
              g.beginPath(); g.moveTo(cx - sw * 0.16, Y + shh * 0.12); g.lineTo(cx - sw * 0.16, Y + shh * 0.88); g.moveTo(cx + sw * 0.16, Y + shh * 0.12); g.lineTo(cx + sw * 0.16, Y + shh * 0.88); g.stroke();
              g.fillStyle = '#ffffff';
              [[-1, cy - chev], [1, cy + chev]].forEach(function (d) { g.beginPath(); g.moveTo(cx, d[1] + d[0] * CELL * 0.09); g.lineTo(cx - CELL * 0.08, d[1] - d[0] * CELL * 0.03); g.lineTo(cx + CELL * 0.08, d[1] - d[0] * CELL * 0.03); g.closePath(); g.fill(); });
            }
            g.restore(); g.globalAlpha = alpha;
          }
          if (c.gold) { g.fillStyle = '#ffd23f'; g.strokeStyle = '#7a4a00'; g.lineWidth = 2; g.font = '900 ' + Math.round(CELL * 0.32) + 'px Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeText('★', px + CELL * 0.82, py + CELL * 0.2); g.fillText('★', px + CELL * 0.82, py + CELL * 0.2); }
          if (c.lock) g.drawImage(swLock(), px, py, CELL, CELL);
          if (c.glaze) g.drawImage(swGlaze(c.glaze), px - CELL * 0.07, py - CELL * 0.07, CELL * 1.14, CELL * 1.14);
          if (c.timer) {   // the countdown: a dark disc at the bottom right, red when 3 or less
            var bx = px + CELL * 0.74, by = py + CELL * 0.74, br = CELL * 0.2;
            g.fillStyle = c.timer <= 3 ? '#e5484d' : '#141a2b'; g.beginPath(); g.arc(bx, by, br, 0, 7); g.fill();
            g.lineWidth = Math.max(1.5, CELL * 0.03); g.strokeStyle = c.timer <= 3 ? '#ffd0d2' : '#8fc5ff'; g.stroke();
            g.fillStyle = '#ffffff'; g.font = '800 ' + Math.round(br * 1.15) + 'px Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(c.timer), bx, by + 0.5);
          }
        }
        g.globalAlpha = 1; g.imageSmoothingEnabled = false;
      }
      // chocolate: a square of dark chocolate in four pieces, lit from the top left
      function swChoc() {
        if (C2) return c2Fit('choc');
        return swCanvas('choc', 128, 128, function (q) {
          q.save(); q.shadowColor = 'rgba(0,0,0,.35)'; q.shadowBlur = 6; q.shadowOffsetY = 4; q.fillStyle = '#4a2a16'; q.beginPath(); q.roundRect(8, 8, 112, 112, 16); q.fill(); q.restore();
          [[12, 12], [66, 12], [12, 66], [66, 66]].forEach(function (o) {
            var a = q.createLinearGradient(o[0], o[1], o[0] + 50, o[1] + 50); a.addColorStop(0, '#9a6236'); a.addColorStop(0.45, '#6e3f1f'); a.addColorStop(1, '#4a2a16');
            q.fillStyle = a; q.beginPath(); q.roundRect(o[0], o[1], 50, 50, 10); q.fill();
            q.fillStyle = 'rgba(255,220,180,.22)'; q.beginPath(); q.roundRect(o[0] + 5, o[1] + 4, 30, 6, 3); q.fill();
          });
        });
      }
      // a coffee bean to bring down: large, glossy, its crease
      function swBean() {
        if (C2) return c2Fit('bean');
        return swCanvas('bean', 128, 128, function (q) {
          q.save(); q.translate(64, 66); q.rotate(-0.5);
          q.shadowColor = 'rgba(0,0,0,.35)'; q.shadowBlur = 8; q.shadowOffsetY = 5;
          var a = q.createRadialGradient(-14, -20, 4, 0, 0, 56); a.addColorStop(0, '#c58a52'); a.addColorStop(0.5, '#7a4a22'); a.addColorStop(1, '#3d220f');
          q.fillStyle = a; q.beginPath(); q.ellipse(0, 0, 38, 50, 0, 0, 7); q.fill(); q.shadowColor = 'transparent';
          q.strokeStyle = '#2a160a'; q.lineWidth = 6; q.lineCap = 'round'; q.beginPath(); q.moveTo(2, -40); q.bezierCurveTo(-14, -14, 16, 12, -2, 40); q.stroke();
          q.fillStyle = 'rgba(255,230,200,.45)'; q.beginPath(); q.ellipse(-16, -22, 8, 14, 0.3, 0, 7); q.fill(); q.restore();
        });
      }
      // a lock: two dark liquorice straps across the sweet
      function swLock() {
        if (C2) return c2Fit('lock');
        return swCanvas('lock' + CELL + 'x' + K, CELL * K, CELL * K, function (q, W) {
          q.lineCap = 'round';
          [[0.18, 0.22, 0.82, 0.78], [0.82, 0.22, 0.18, 0.78]].forEach(function (l) {
            q.strokeStyle = 'rgba(28,18,30,.92)'; q.lineWidth = W * 0.14; q.beginPath(); q.moveTo(l[0] * W, l[1] * W); q.lineTo(l[2] * W, l[3] * W); q.stroke();
            q.strokeStyle = 'rgba(160,120,170,.45)'; q.lineWidth = W * 0.03; q.beginPath(); q.moveTo(l[0] * W, l[1] * W - W * 0.03); q.lineTo(l[2] * W, l[3] * W - W * 0.03); q.stroke();
          });
        });
      }
      // the goals' pictures (chips, the start card)
      var kindPic = {};
      function kindIcon(k) {
        if (k === 'collect') return '<i class="pc98-gico" style="background-image:url(' + art(G.goal.t).toDataURL() + ')"></i>';
        if (k === 'jelly' && SW && HQ) {
          if (C3 && C3.mini_ice) {
            if (!kindPic.jelly3) kindPic.jelly3 = C3.mini_ice.toDataURL();
            return '<img alt="" src="' + kindPic.jelly3 + '">';
          }
          if (!kindPic.jelly) {
            var jc = canvas(128, 128), jq = jc.getContext('2d');
            jq.drawImage(swMiniMonster(0), 18, 20, 92, 92);
            jq.drawImage(swJelly(1), 0, 0, 128, 128);
            kindPic.jelly = jc.toDataURL();
          }
          return '<img alt="" src="' + kindPic.jelly + '">';
        }
        if (k === 'jelly' || k === 'score') return '<i class="sw-k-' + k + '"></i>';
        if (k === 'specials') return '<img alt="" src="' + stripedOf(G.set[0], 'h').toDataURL() + '">';
        var ck = k + (C3 ? '_3' : '');
        if (!kindPic[ck]) kindPic[ck] = (k === 'ice' ? swIce(2) : k === 'choc' ? swChoc() : k === 'beans' ? swBean() : k === 'soda' ? (C3 && C3.bot18 ? C3.bot18 : swBottle(18)) : k === 'glaze' ? (C3 && C3.glaze1 ? C3.glaze1 : swGlaze(1)) : k === 'bubbles' ? (C3 && C3.king ? C3.king : swKingBubble()) : (function () { var c = canvas(128, 128), q = c.getContext('2d');
          q.fillStyle = '#ff8a12'; q.beginPath(); q.arc(64, 64, 40, 0, 7); q.fill(); q.lineCap = 'round'; [[24, 28, 104, 100], [104, 28, 24, 100]].forEach(function (l) { q.strokeStyle = '#1c121e'; q.lineWidth = 18; q.beginPath(); q.moveTo(l[0], l[1]); q.lineTo(l[2], l[3]); q.stroke(); }); return c; })()).toDataURL();
        return '<img alt="" src="' + kindPic[ck] + '">';
      }
      // the chips in the strip: one per goal, its picture and what is left
      function buildChips() {
        var host = w.el.querySelector('.sw-goals');
        host.innerHTML = G.def.goals.filter(function (k) { return k !== 'score'; }).map(function (k) { return '<div class="sw-chip" data-k="' + k + '">' + kindIcon(k) + '<b>0</b></div>'; }).join('');
      }
      function piece(c, px, py, now, hinted) {
        if (SW && HQ) { pieceSW(c, px, py, now); return; }
        var k = c.k || 1, sq = c.sq || 0, s = Math.round(CELL * (HQ ? 0.86 : 0.74) * k);
        g.imageSmoothingEnabled = HQ && c.t >= 0; if (HQ) g.imageSmoothingQuality = 'high';
        var sw = s * (1 + sq * 0.14), shh = s * (1 - sq * 0.14), ox = (CELL - sw) / 2, oy = CELL - (CELL - s) / 2 - shh;   // squash from the bottom
        g.globalAlpha = c.a == null ? 1 : Math.max(0, c.a);
        if (HQ && c.t >= 0) {   // a soft tile in the drink's colour
          var pad = Math.max(2, CELL * 0.06) + (1 - Math.min(1, k)) * CELL * 0.3, ts = CELL - pad * 2;
          g.save(); g.globalAlpha *= 0.3; g.fillStyle = PCOL[c.t]; g.beginPath();
          if (g.roundRect) g.roundRect(px + pad, py + pad, ts, ts, CELL * 0.2); else g.rect(px + pad, py + pad, ts, ts);
          g.fill(); g.restore();
        }
        if (c.gold && ((now / 250) | 0) % 2) { g.fillStyle = '#ffcf3a'; g.fillRect(Math.round(px) + 3, Math.round(py) + 3, CELL - 6, 2); g.fillRect(Math.round(px) + 3, Math.round(py) + CELL - 5, CELL - 6, 2); g.fillRect(Math.round(px) + 3, Math.round(py) + 3, 2, CELL - 6); g.fillRect(Math.round(px) + CELL - 5, Math.round(py) + 3, 2, CELL - 6); }
        if (c.t < 0) {                                                // the MR bomb: a dark disc with the six colours turning round it
          g.drawImage(bombFrame(((now / 120) | 0) % 6), px + ox, py + oy, sw, shh);   // 16×16, six frames, drawn nearest
        } else {
          if (c.s === 'w') {                                          // wrapped: a pink-and-yellow wrapper with twists at the sides
            g.fillStyle = '#ff9ad2'; g.fillRect(px + ox - sw * 0.08, py + oy + shh * 0.1, sw * 1.16, shh * 0.8);
            g.fillStyle = '#ffd23f'; for (var j = 0; j < 4; j++) g.fillRect(px + ox + j * sw / 4, py + oy + shh * 0.1, sw / 8, shh * 0.8);
            g.fillStyle = '#ff5fb0'; g.beginPath(); g.moveTo(px + ox - sw * 0.08, py + oy + shh / 2); g.lineTo(px + ox - sw * 0.28, py + oy + shh * 0.2); g.lineTo(px + ox - sw * 0.28, py + oy + shh * 0.8); g.fill();
            g.beginPath(); g.moveTo(px + ox + sw * 1.08, py + oy + shh / 2); g.lineTo(px + ox + sw * 1.28, py + oy + shh * 0.2); g.lineTo(px + ox + sw * 1.28, py + oy + shh * 0.8); g.fill();
            g.drawImage(PIECES[c.t], px + ox + sw * 0.15, py + oy + shh * 0.15, sw * 0.7, shh * 0.7);
          } else if (c.s === 'h' || c.s === 'v') {                    // an X-ray: the candy itself striped, a soft glow round it
            g.drawImage(stripedOf(c.t, c.s), px + ox, py + oy, sw, shh);
          } else g.drawImage(PIECES[c.t], px + ox, py + oy, sw, shh);
          if (c.gold) { g.fillStyle = '#ffcf3a'; g.font = '900 ' + Math.round(CELL * 0.3) + 'px Tahoma, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('★', px + CELL * 0.8, py + CELL * 0.2); }
        }
        g.globalAlpha = 1; g.imageSmoothingEnabled = false;
      }
      function tween(ms, each, done) { if (SIM || FF) { each(1); if (done) done(); return; } anim.push({ t0: performance.now(), ms: ms, each: each, done: done }); kick(); }
      var last = 0;
      function tick(now) {
        raf = 0;
        // Low quality: while only effects move (no tween), every other frame is skipped: 30 fps for the sparks
        if (Q === 0 && !anim.length && (qOdd = !qOdd)) { qHalf = true; raf = requestAnimationFrame(tick); return; }
        if (last && SW) {   // the frames the computer makes while something moves: slow for 1.5 s steps down, quick for 6 s steps up
          var ms = (now - last) / (qHalf ? 2 : 1);
          if (ms < 100) qEma = qEma ? qEma * 0.9 + ms * 0.1 : ms;   // longer: the loop was resting, not slow
          if (ms >= 100 || qFix) {} else if (qEma > 25) { qGood = 0; qBad += ms; if (qBad > 1500 && Q > 0) { Q--; qBad = 0; qEma = 0; } }
          else if (qEma < 18) { qBad = 0; qGood += ms; if (qGood > 5000 && Q < 2) { Q++; qGood = 0; } }
        }
        qHalf = false;
        var dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
        if (now < fx.stopUntil) { raf = requestAnimationFrame(tick); return; }   // the hit-stop: a few frames held
        var keep = [], fin = [];
        anim.forEach(function (a) { var k = Math.min(1, (now - a.t0) / a.ms); a.each(k); if (k < 1) keep.push(a); else fin.push(a); });
        anim = keep;
        for (var pi = 0, pn = 0, P = fx.parts; pi < P.length; pi++) {   // in place: the spent ones back to the pool
          var p = P[pi];
          if (p.kind === 'bubble') { p.x += (p.vx + Math.sin(now * 0.008 + p.ph) * 0.45) * dt * 60; p.y += p.vy * dt * 60; p.vy -= 0.03 * dt * 60; }
          else { p.x += p.vx * dt * 60; p.y += p.vy * dt * 60; p.vy += (p.conf ? 0.04 : p.kind === 'splash' ? 0.18 : 0.22) * dt * 60; }
          p.rot += p.vr * dt; p.life -= dt * (p.fade || 1.6);
          if (p.life > 0) P[pn++] = p; else if (pool.length < 200) pool.push(p);
          if (pi === P.length - 1) P.length = pn;
        }
        fx.floats.forEach(function (f) { f.y -= dt * 40; f.life -= dt * 1.1; }); fx.floats = fx.floats.filter(function (f) { return f.life > 0; });
        fx.beams.forEach(function (b) { b.life -= dt * (b.kind === 'zap' ? 2.2 : b.soft ? 3.4 : 2.6); }); fx.beams = fx.beams.filter(function (b) { return b.life > 0; });
        fx.pix = fx.pix.filter(function (t) { return now - t.t0 < PIX_STEP * PIX_FRAMES; });
        fx.rings.forEach(function (r) { r.life -= dt * 2.4; }); fx.rings = fx.rings.filter(function (r) { return r.life > 0; });
        fx.bubbles.forEach(function (b) { b.life -= dt * 2.2; }); fx.bubbles = fx.bubbles.filter(function (b) { return b.life > 0; });
        fx.blooms.forEach(function (b) { b.life -= dt * 3.4; }); fx.blooms = fx.blooms.filter(function (b) { return b.life > 0; });
        fx.chunks.forEach(function (c) { c.life -= dt; if (!c.edge) { c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 900 * dt; } }); fx.chunks = fx.chunks.filter(function (c) { return c.life > 0; });
        fx.cracks.forEach(function (ck) { ck.life -= dt * 4.2; }); fx.cracks = fx.cracks.filter(function (ck) { return ck.life > 0; });
        if (SW) {
          var sTarget = G.soda || 0;
          if (Math.abs(sodaVis - sTarget) > 0.004) sodaVis += (sTarget - sodaVis) * Math.min(1, dt * 5.2); else sodaVis = sTarget;
          if (sodaWave > 0.005) sodaWave = Math.max(0, sodaWave - dt * 1.45); else sodaWave = 0;
          if (sodaVis > 0.02 && !RM) {
            var sTopPx = sizeH - sodaVis * CELL;
            for (var sbi = 0; sbi < sodaBubs.length; sbi++) {
              var sb = sodaBubs[sbi]; sb.y -= sb.vy * dt;
              if (sb.y < sTopPx + 3 || sb.x > size) { sb.x = Math.random() * size; sb.y = sizeH + Math.random() * 14; sb.r = 1.8 + Math.random() * 4.2; sb.vy = 14 + Math.random() * 24; }
            }
          }
        }
        fx.fly.forEach(function (f) { f.age += dt; if (f.age >= 0.3 && !f.done) { f.done = true; var gc = w.el.querySelector('.sw-chip[data-k="collect"], .pc98-goal'); if (gc) { gc.classList.add('is-hit'); setTimeout(function () { gc.classList.remove('is-hit'); }, 80); } } });
        fx.fly = fx.fly.filter(function (f) { return f.age < 0.3; });
        if (fx.stamp) { fx.stamp.life -= dt; if (fx.stamp.life <= 0) fx.stamp = null; }
        fx.flash = Math.max(0, fx.flash - dt * 3); fx.shake = Math.max(0, fx.shake - dt * 2.2);
        if (fx.word) { fx.word.life -= dt * 0.9; if (fx.word.life <= 0) fx.word = null; }
        // the hint: after 5 s with nothing pressed, the best move wobbles
        if (!busy && !G.over && !hint && !sel && now - idleAt > 5000 && !sheetUp()) { hint = bestMove(); hintAt = now; }
        if (SW && hint && now - hintAt > 3600) { hint = null; idleAt = now + 15000; }   // then quiet: no drawing every frame while nobody plays
        draw(now);
        fin.forEach(function (a) { if (a.done) a.done(); });
        var liquidAlive = SW && !RM && !SIM && !G.over && !sheetUp() && !document.hidden && (sodaVis > 0.02 || !!G.stream);
        if (anim.length || fxActive() || !G.over) {
          if (!raf) {
            if (anim.length || fxActive()) raf = requestAnimationFrame(tick);
            else if (liquidAlive) { clearTimeout(idleT); idleT = setTimeout(function () { if (wins.candy && !raf && !G.over) raf = requestAnimationFrame(tick); }, Q === 0 ? 70 : 48); }
            else raf = requestAnimationFrame(idle);
          }
        }
      }
      // nothing moving: check for the hint once a second instead of every frame
      // (only when the hint is due: no drawing at all while the board just stands there)
      var idleT = 0;
      function idle() {
        raf = 0;
        if (anim.length || fxActive()) { raf = requestAnimationFrame(tick); return; }   // a move begun in the frame it went quiet (kick saw raf taken): it would never be drawn, the board frozen
        if (G.over || !wins.candy) return;   // nothing more till a new level (it kicks)
        if (SW && !RM && !SIM && !sheetUp() && !document.hidden && (sodaVis > 0.02 || !!G.stream)) {
          clearTimeout(idleT); idleT = setTimeout(function () { if (wins.candy && !raf && !G.over) { last = 0; raf = requestAnimationFrame(tick); } }, Q === 0 ? 70 : 48);
          return;
        }
        var due = idleAt + 5000 - performance.now(), free = !busy && !hint && !sel && !sheetUp();
        clearTimeout(idleT); idleT = setTimeout(function () {   // one waiting at a time; asleep till the hint is due, not woken every second (a sheet or a choice open: looked at again in 1 s)
          if (!wins.candy || raf) return;
          if (!busy && !G.over && !hint && !sel && performance.now() - idleAt > 5000 && !sheetUp()) { last = 0; raf = requestAnimationFrame(tick); } else idle();
        }, free && due > 0 ? due + 20 : 1000);
      }

      /* ── input: click two neighbours, or drag one onto the next ── */
      function cellAt(ev) { var r = cv.getBoundingClientRect(); return [Math.floor((ev.clientX - r.left) / r.width * NX), Math.floor((ev.clientY - r.top) / r.height * NY)]; }
      cv.addEventListener('pointerdown', function (ev) {
        idleAt = performance.now(); hint = null;
        if (busy || G.over) return;
        var c = cellAt(ev); try { cv.setPointerCapture(ev.pointerId); } catch (_e) {}
        if (SW && armed) { useBoost(c); return; }
        if (sel && Math.abs(sel[0] - c[0]) + Math.abs(sel[1] - c[1]) === 1) { var s0 = sel; sel = null; trySwap(s0[0], s0[1], c[0], c[1]); return; }
        sel = c; drag = { c: c, x: ev.clientX, y: ev.clientY }; snd('select'); kick();
        if (stk && stk.dataset.n) stk.dataset.n = '';   // a new move: the sticker goes at once
        var sp = SW && G.board[c[1]] && G.board[c[1]][c[0]];   // chosen: a squash and a stretch, 110 ms
        if (sp) tween(110, function (k) { sp.k = k < 0.35 ? 1 - 0.04 * k / 0.35 : k < 0.7 ? 0.96 + 0.08 * (k - 0.35) / 0.35 : 1.04 - 0.04 * (k - 0.7) / 0.3; }, function () { sp.k = 1; });
      });
      cv.addEventListener('pointermove', function (ev) {
        if (ev.pointerType === 'mouse' && !drag) { var hc = cellAt(ev); if (!hov || hc[0] !== hov[0] || hc[1] !== hov[1]) { hov = hc[0] >= 0 && hc[1] >= 0 && hc[0] < NX && hc[1] < NY ? hc : null; kick(); } }
        if (!drag || busy) return;
        var dx = ev.clientX - drag.x, dy = ev.clientY - drag.y, r = cv.getBoundingClientRect(), th = r.width / NX * 0.35;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < th) return;
        var c = drag.c, t = Math.abs(dx) > Math.abs(dy) ? [c[0] + Math.sign(dx), c[1]] : [c[0], c[1] + Math.sign(dy)];
        drag = null; sel = null;
        if (t[0] >= 0 && t[1] >= 0 && t[0] < NX && t[1] < NY) trySwap(c[0], c[1], t[0], t[1]); else kick();
      });
      cv.addEventListener('pointerup', function () { drag = null; });
      cv.addEventListener('pointerleave', function () { if (hov) { hov = null; kick(); } });
      w.el.querySelector('[data-c="new"]').addEventListener('click', function () { if (!busy) newGame(); });
      w.el.querySelector('[data-c="table"]').addEventListener('click', function () { if (SW) boardSheet(); else table(); });
      if (SW) {
        w.el.querySelector('[data-c="who"]').addEventListener('click', function () { if (!busy) whoSheet(); });
        w.el.querySelector('[data-c="snd"]').addEventListener('click', function () {   // the sounds on and off, kept on this computer
          sfxOff = !sfxOff; try { localStorage.setItem('minkaCandySfxOff', sfxOff ? '1' : '0'); } catch (_e) {}
          this.setAttribute('aria-pressed', String(!sfxOff)); this.innerHTML = sndIco(); if (!sfxOff) snd('select');
        });
        w.el.querySelector('[data-c="boost"]').addEventListener('click', function () { openTray(!w.el.querySelector('.sw-side').classList.contains('is-boost')); });
        w.el.querySelector('.sw-boost').addEventListener('click', function (e) {
          var b = e.target.closest('.sw-bb'); if (!b) return;
          if (b.dataset.b === 'x') openTray(false); else armBoost(armed === b.dataset.b ? null : b.dataset.b);
        });
        var lvp = w.el.querySelector('.sw-lvpill'); lvp.tabIndex = 0; lvp.setAttribute('role', 'button'); lvp.title = 'Līmeņu karte';
        lvp.addEventListener('click', function () { if (!busy) mapSheet(); });
        lvp.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); mapSheet(); } });
      }
      w.el.querySelector('[data-c="help"]').addEventListener('click', help);
      var tune = null, tuneGain = null, tuneOn = !!opts.solo && !embed;
      function tuneStart() {
        if (tune) return;
        actx = actx || new (window.AudioContext || window.webkitAudioContext)();
        if (actx.state === 'suspended') actx.resume();
        tuneGain = tuneGain || (function () { var gn = actx.createGain(); gn.gain.value = 0.15; gn.connect(actx.destination); return gn; })();
        var loop = function () { tune = chipPlay(CHIP[0], tuneGain, function () { tune = null; if (tuneOn && wins.candy) loop(); }); };
        loop();
      }
      function tuneStop() { if (tune) { tune.stop(); tune = null; } }
      var mbtn = w.el.querySelector('[data-c="music"]');
      mbtn.classList.toggle('is-on', tuneOn);
      mbtn.addEventListener('click', function () { tuneOn = !tuneOn; mbtn.classList.toggle('is-on', tuneOn); if (tuneOn) tuneStart(); else tuneStop(); });
      if (tuneOn) tuneStart();
      w.onClose = function () { still = null; clearTimeout(idleT); finishNow(); saveRun(); window.removeEventListener('pagehide', onHide); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('online', sendOut); if (raf) cancelAnimationFrame(raf); raf = 0; anim = []; tuneOn = false; tuneStop();
        if (actx && !wins.music) { try { actx.close(); } catch (_e) {} actx = null; tuneGain = null; candyBufs = null; }   // an open context keeps the audio thread awake; the music window shares it
      };
      // the page closed or hidden (the PC shut, another tab): what is in motion is finished and the game saved as it stands
      var onHide = function (e) { if (e.type === 'pagehide' || document.visibilityState === 'hidden') { finishNow(); saveRun(); } };
      window.addEventListener('pagehide', onHide); document.addEventListener('visibilitychange', onHide); window.addEventListener('online', sendOut);
      if (SW && !SIM && !window.__candyTest) choosing = true;   // the door first: the level is laid once the player is known
      newGame(); kick();
      if (SW) { social.load(); sendOut(); paintWho(); paintBoost(); if (choosing) whoSheet(); }
      // the drinks as pieces, once their pictures are in
      var whole = w.el.querySelector('.pc98-candy'); whole.style.visibility = 'hidden';   // no board in the pixel pieces for the seconds the drinks' pictures take to load
      drinkPieces().then(function (ok) { if (!wins.candy) return; whole.style.visibility = ''; if (!ok) return; striped = {}; newGame(); kick(); draw(); });
      if (window.__candyTest) window.__candyTest({ G: function () { return G; },
        sticker: function (t, tone, big, top) { sticker(t, tone, big, top); },
        start: function (lv, seed, extra) { newLevel({ level: lv, seed: seed }); G.moves += extra || 0; var o = w.el.querySelector('.sw-over'); if (o) o.remove(); },
        // a simple player: the best-looking move most of the time, a random valid one otherwise (as people do)
        // boosts (tools/candy-sim.mjs BOOST=n): n X-rays, each fired near the end on the row with the most left to clear
        bot: function (rand, boosts) {
          // its own seeded choices: the same run gives the same result
          var br = rng(seedOf('bot:' + G.seed)), guard = 0, nb = boosts || 0; while (!G.over && guard++ < 200) {
            if (nb && G.moves <= 2 && G.def) {
              var bestY = 0, bestN = -1;
              for (var ry = 0; ry < NY; ry++) { var cnt = 0; for (var rx = 0; rx < NX; rx++) { var rc = G.board[ry][rx]; if (G.jelly[ry][rx] || (rc && (rc.t === ICE || rc.t === CHOC || rc.lock || rc.t === G.goal.t))) cnt++; } if (cnt > bestN) { bestN = cnt; bestY = ry; } }
              nb--; busy = false; armed = 'row'; useBoost([0, bestY]); armed = null; continue;
            }
            var all = []; for (var y = 0; y < NY; y++) for (var x = 0; x < NX; x++) [[1, 0], [0, 1]].forEach(function (d) { var nx = x + d[0], ny = y + d[1]; if (nx < NX && ny < NY && swapValue(x, y, nx, ny) > 0) all.push([x, y, nx, ny]); });
            if (!all.length) { shuffle(); continue; }
            var m = br() < (rand == null ? 0.3 : rand) ? all[(br() * all.length) | 0] : bestMove();
            busy = false; trySwap(m[0], m[1], m[2], m[3]);
          }
          return { result: G.result || 'none', moves: G.moves, score: G.score, left: G.def ? G.def.goals.map(function (k) { return Math.max(0, leftOf(k)); }) : [] };
        }, q: function () { return [Q, fx.parts.length, pool.length]; }, setQ: function (v, fix) { Q = v; qFix = !!fix; }, swap: function (a, b, c, d) { trySwap(a, b, c, d); }, paint: function (now, whole) { wholeDraw = !!whole; draw(now); wholeDraw = false; return cv.toDataURL(); }, intro: function () { swIntro(); }, hintNow: function () { hint = bestMove(); hintAt = performance.now(); kick(); return hint; },
        state: function () { return { busy: busy, anim: anim.length, a0: anim.length ? [anim[0].ms, Math.round(performance.now() - anim[0].t0), String(anim[0].each).slice(0, 90)] : null, over: !!G.over, fx: fx.chunks.length + fx.fly.length + fx.parts.length + fx.beams.length + fx.rings.length + fx.blooms.length + fx.bubbles.length }; },   // (the hint and a word may stay)
        boost: function (k, c, c2) { busy = false; armed = k; if (k === 'hand') { sel = c; useBoost(c2); } else useBoost(c); }, win: function () { levelDone(); }, outBusy: function () { return outBusy; }, sendOut: function () { sendOut(); }, combo: function (xa, ya, xb, yb) { busy = true; comboBlast(xa, ya, xb, yb); } });   // the test page only
    }

    /* ── Iestatījumi: the desktop's wallpaper (as YesterPlayOS lets you change it) ── */
    function settings() {
      var WALLS = [['teal', 'Klasiskā zaļganzilā'], ['vapor', 'Vaporwave'], ['sunset', 'Saulriets'], ['grid', 'Sintvilnis']];
      var w = win('settings', 'Iestatījumi', 'gear', '<div class="pc98-set"><p>Fona tapete:</p><div class="pc98-walls">'
        + WALLS.map(function (x) { return '<button type="button" class="pc98-wall" data-wall="' + x[0] + '"><i data-wall="' + x[0] + '"></i><span>' + x[1] + '</span></button>'; }).join('')
        + '</div></div><div class="pc98-btns"><button type="button" class="pc98-btn is-default" data-s="ok">Labi</button></div>', 380, 200, 80);
      var paint = function () { w.el.querySelectorAll('.pc98-wall').forEach(function (b) { b.classList.toggle('is-on', b.dataset.wall === root.dataset.wall); }); };
      w.el.querySelector('.pc98-walls').addEventListener('click', function (e) {
        var b = e.target.closest('.pc98-wall'); if (!b) return;
        root.dataset.wall = b.dataset.wall; try { localStorage.setItem(WALL_KEY, b.dataset.wall); } catch (_e) {} paint();
      });
      w.el.querySelector('[data-s="ok"]').addEventListener('click', function () { closeWin('settings'); });
      paint();
    }

    /* ── Mīnas 98: the classic, a black cat for the face ── */
    /* ── Mīnas 98: the classic rules (first click safe, chording, flags, best times) and
       "Dienas": one 16×16 board a day, the same for everyone and solvable without a
       guess from its marked start (a small solver checks each candidate board); the
       first try of the day counts and keeps the streak, later ones are practice.
       Every press answers at once: the cell sinks, the cat opens its mouth, an empty
       field opens in waves, a lost board shows its mines one by one. */
    var MINE_LEVELS = [['Iesācējs', 9, 9, 10], ['Vidējs', 16, 16, 40], ['Eksperts', 30, 16, 99], ['Dienas', 16, 16, 40]], MINE_KEY = 'minkaMinesBestV1';
    var MINE_DAILY_KEY = 'minkaMinesDailyV1', MINE_LV_KEY = 'minkaMinesLevelV1', DAILY = 3;
    function mineNear(w, h, k, fn) { var x = k % w, y = (k / w) | 0; for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) { var nx = x + dx, ny = y + dy; if ((dx || dy) && nx >= 0 && ny >= 0 && nx < w && ny < h) fn(ny * w + nx); } }
    // can the board be cleared from `start` by logic alone (single cells, then pairs of cells)?
    function mineSolvable(w, h, mine, near, start) {
      var N = w * h, open = new Uint8Array(N), flag = new Uint8Array(N), left = N - mine.reduce(function (a, b) { return a + b; }, 0), opened = 0;
      function reveal(k) { var st = [k]; while (st.length) { var i = st.pop(); if (open[i] || flag[i]) continue; if (mine[i]) return false; open[i] = 1; opened++; if (!near[i]) mineNear(w, h, i, function (n) { if (!open[n]) st.push(n); }); } return true; }
      reveal(start);
      var unk = function (k) { var u = []; mineNear(w, h, k, function (n) { if (!open[n] && !flag[n]) u.push(n); }); return u; };
      var flags = function (k) { var f = 0; mineNear(w, h, k, function (n) { if (flag[n]) f++; }); return f; };
      for (var guard = 0; guard < 400 && opened < left; guard++) {
        var moved = false, front = [];
        for (var k = 0; k < N; k++) {
          if (!open[k] || !near[k]) continue;
          var u = unk(k); if (!u.length) continue;
          var rem = near[k] - flags(k);
          if (rem === 0) { u.forEach(reveal); moved = true; }
          else if (rem === u.length) { u.forEach(function (n) { flag[n] = 1; }); moved = true; }
          else front.push(k);
        }
        if (moved) continue;
        // pairs: if A's unknowns are all B's, the rest of B's is settled by the difference
        for (var a = 0; a < front.length && !moved; a++) {
          var A = front[a], ua = unk(A), ra = near[A] - flags(A);
          for (var b2 = 0; b2 < front.length && !moved; b2++) {
            var B = front[b2]; if (A === B || Math.abs(A % w - B % w) > 2 || Math.abs(((A / w) | 0) - ((B / w) | 0)) > 2) continue;
            var ub = unk(B), rb = near[B] - flags(B);
            if (!ua.every(function (n) { return ub.indexOf(n) >= 0; })) continue;
            var diff = ub.filter(function (n) { return ua.indexOf(n) < 0; }); if (!diff.length) continue;
            if (rb - ra === 0) { diff.forEach(reveal); moved = true; }
            else if (rb - ra === diff.length) { diff.forEach(function (n) { flag[n] = 1; }); moved = true; }
          }
        }
        if (!moved) return false;
      }
      return opened >= left;
    }
    function mineDailyBoard(day, w, h, n) {
      var start = ((h >> 1) * w) + (w >> 1), N = w * h, mine, near;
      for (var attempt = 0; attempt < 500; attempt++) {
        var r = rng(seedOf('mines:' + day + ':' + attempt)), keep = {}; keep[start] = 1; mineNear(w, h, start, function (q) { keep[q] = 1; });
        var free = []; for (var k = 0; k < N; k++) if (!keep[k]) free.push(k);
        mine = new Array(N).fill(0);
        for (var i = 0; i < n; i++) { var j = i + ((r() * (free.length - i)) | 0), t = free[i]; free[i] = free[j]; free[j] = t; mine[free[i]] = 1; }
        near = new Array(N).fill(0); for (k = 0; k < N; k++) mineNear(w, h, k, function (q) { if (mine[q]) near[k]++; });
        if (mineSolvable(w, h, mine, near, start)) break;
      }
      return { mine: mine, start: start };
    }
    function mineDailyStore() { try { return JSON.parse(localStorage.getItem(MINE_DAILY_KEY) || '{}') || {}; } catch (_e) { return {}; } }
    function mineStreak(store, today) {
      var d = new Date(today + 'T12:00:00Z'), n = 0;
      if (!(store[today] && store[today].won)) d.setUTCDate(d.getUTCDate() - 1);   // not yet today: count up to yesterday
      for (var i = 0; i < 400; i++) { var key = d.toISOString().slice(0, 10); if (!(store[key] && store[key].won)) break; n++; d.setUTCDate(d.getUTCDate() - 1); }
      return n;
    }
    function mines() {
      if (wins.mines) { front('mines'); return; }
      var lv = DAILY, M, timer = 0, tStart = 0, waves = [];
      try { var saved = localStorage.getItem(MINE_LV_KEY); if (saved !== null && MINE_LEVELS[+saved]) lv = +saved; } catch (_e) {}
      if (embed) lv = 0;
      var w = win('mines', 'Mīnas 98', 'mine', '<nav class="pc98-menu pc98-mlevels">' + MINE_LEVELS.map(function (l, i) { return '<button type="button" data-lv="' + i + '">' + l[0] + '</button>'; }).join('') + '</nav>'
        + '<div class="pc98-mines"><div class="pc98-mtop"><span class="pc98-led pc98-mleft">010</span><button type="button" class="pc98-face">' + img('face', 26) + '</button><span class="pc98-led pc98-mtime">000</span></div><div class="pc98-mgrid"></div>' + (embed ? '<div class="pc98-mend" role="status" hidden><b></b><button type="button">Vēlreiz</button></div>' : '') + '<div class="pc98-mstat"><span class="pc98-mst1"></span><span class="pc98-mst2"></span></div></div>', 260, 160, 30);
      // in the centre the face shows the mood, not the game: the end is said in words, with a way on
      var endEl = w.el.querySelector('.pc98-mend'), endT = 0;
      function showEnd(text) {
        if (!endEl) return;
        clearTimeout(endT);
        endT = setTimeout(function () { endEl.firstChild.textContent = text; endEl.hidden = false; endEl.querySelector('button').focus({ preventScroll: true }); }, 700);   // after the mines have shown
      }
      if (endEl) endEl.querySelector('button').addEventListener('click', function () { start(lv); });
      var grid = w.el.querySelector('.pc98-mgrid'), face = w.el.querySelector('.pc98-face'), timeEl = w.el.querySelector('.pc98-mtime'), leftEl = w.el.querySelector('.pc98-mleft');
      var led = function (n) { n = Math.max(-99, Math.min(999, n | 0)); return (n < 0 ? '-' + String(-n).padStart(2, '0') : String(n).padStart(3, '0')); };
      var setFace = function (k) { face.innerHTML = img(k, 26); };
      function bestOf() { try { return JSON.parse(localStorage.getItem(MINE_KEY) || '{}') || {}; } catch (_e) { return {}; } }
      function stat() {
        var s1 = w.el.querySelector('.pc98-mst1'), s2 = w.el.querySelector('.pc98-mst2');
        if (lv === DAILY) {
          var st = mineDailyStore(), d = st[today], streak = mineStreak(st, today);
          s1.textContent = 'Sērija: ' + streak + (streak === 1 ? ' diena' : ' dienas');
          s2.textContent = d ? (d.won ? 'Šodien: ' + d.time + ' s' : 'Šodien: zaudēts') + (M && M.practice ? ', treniņš' : '') : 'Šodienas laukums';
        } else {
          var b = bestOf()[lv]; s1.textContent = MINE_LEVELS[lv][0]; s2.textContent = b ? 'Labākais: ' + b + ' s' : 'Labākā vēl nav';
        }
      }
      // in the arcade the window grows by a whole number when there is room (crisp, nearest)
      function fit() {
        if (!opts.solo) return;
        w.el.style.zoom = ''; var rr = root.getBoundingClientRect(), z = Math.max(1, Math.min(3, Math.floor(Math.min((rr.height - 40) / w.el.offsetHeight, (rr.width - 40) / w.el.offsetWidth))));
        if (embed) { embedFit(w.el); return; }
        w.el.style.zoom = z > 1 ? String(z) : '';
        if (!embed && window.MinkaDitherBackdrop) window.MinkaDitherBackdrop.attach(root, { box: w.el });
      }
      function start(i) {
        lv = i; try { localStorage.setItem(MINE_LV_KEY, String(i)); } catch (_e) {}
        var L = MINE_LEVELS[lv];
        waves.forEach(clearTimeout); waves = [];
        if (endEl) { clearTimeout(endT); endEl.hidden = true; }
        M = { w: L[1], h: L[2], n: L[3], cells: [], placed: false, over: false, open: 0, flags: 0, start: -1, practice: false };
        for (var k = 0; k < M.w * M.h; k++) M.cells.push({ mine: false, open: false, flag: false, near: 0 });
        if (lv === DAILY) {
          var day = mineDailyBoard(today, M.w, M.h, M.n);
          day.mine.forEach(function (m, k) { M.cells[k].mine = !!m; });
          M.cells.forEach(function (c, k) { mineNear(M.w, M.h, k, function (n) { if (M.cells[n].mine) c.near++; }); });
          M.start = day.start; M.practice = !!mineDailyStore()[today];
        }
        clearInterval(timer); timer = 0; tStart = 0;
        timeEl.textContent = '000'; timeEl.classList.remove('is-best'); leftEl.classList.remove('is-blink'); timeEl.classList.remove('is-blink');
        w.el.style.width = (M.w * 24 + 34) + 'px';
        grid.style.gridTemplateColumns = 'repeat(' + M.w + ', 24px)';
        grid.innerHTML = M.cells.map(function (_c, k) { return '<i data-k="' + k + '"' + (k === M.start ? ' class="is-start"' : '') + '></i>'; }).join('');
        w.el.querySelectorAll('[data-lv]').forEach(function (b) { b.classList.toggle('is-on', +b.dataset.lv === lv); });
        setFace('face'); paintLeft(); stat(); fit();
      }
      function around(k, fn) { mineNear(M.w, M.h, k, fn); }
      function place(safe) {                                        // the first click is never a mine, nor its neighbours
        if (lv !== DAILY) {
          var keep = { }; keep[safe] = 1; around(safe, function (n) { keep[n] = 1; });
          var free = []; for (var k = 0; k < M.cells.length; k++) if (!keep[k]) free.push(k);
          for (var i = 0; i < M.n; i++) { var j = i + ((Math.random() * (free.length - i)) | 0), t = free[i]; free[i] = free[j]; free[j] = t; M.cells[free[i]].mine = true; }
          M.cells.forEach(function (c, k) { around(k, function (n) { if (M.cells[n].mine) c.near++; }); });
        }
        M.placed = true; tStart = Date.now();
        timer = setInterval(function () { timeEl.textContent = led((Date.now() - tStart) / 1000); }, 500);
      }
      function paintCell(k, fresh) {
        var c = M.cells[k], e = grid.children[k];
        e.className = (c.open ? 'is-open' + (c.mine ? ' is-boom' : '') : c.flag ? 'is-flag' : (k === M.start && !M.placed ? 'is-start' : '')) + (fresh ? ' is-fresh' : '');
        e.textContent = c.open && !c.mine && c.near ? c.near : '';
        if (c.open && c.near) e.dataset.n = c.near;
      }
      function paintLeft() { leftEl.textContent = led(M.n - M.flags); }
      // an empty field opens in waves, one ring of cells per frame (all within ~150 ms)
      function reveal(k) {
        var queue = [[k, 0]], rings = [];
        while (queue.length) {
          var q = queue.shift(), i = q[0], c = M.cells[i];
          if (c.open || c.flag) continue;
          c.open = true; M.open++;
          (rings[q[1]] = rings[q[1]] || []).push(i);
          if (!c.mine && !c.near) around(i, function (n) { if (!M.cells[n].open) queue.push([n, q[1] + 1]); });
        }
        var step = rings.length > 1 ? Math.min(16, 150 / rings.length) : 0;
        rings.forEach(function (ring, d) {
          var show = function () { ring.forEach(function (i) { paintCell(i, true); }); setTimeout(function () { ring.forEach(function (i) { var e = grid.children[i]; if (e) e.classList.remove('is-fresh'); }); }, 40); };
          if (!d) show(); else waves.push(setTimeout(show, d * step));
        });
      }
      function lose(k) {
        M.over = true; clearInterval(timer); setFace('faceDead'); blip(90, 0.06, 'square', 0.06);
        grid.children[k].classList.add('is-hit');
        w.el.style.marginTop = '1px'; setTimeout(function () { w.el.style.marginTop = ''; }, 70);   // the window jolts a pixel
        var rest = []; M.cells.forEach(function (c, i) { if (c.mine && !c.open) rest.push(i); else if (c.flag && !c.mine) grid.children[i].className = 'is-wrong'; });
        var gap = Math.min(25, 600 / Math.max(1, rest.length));
        rest.forEach(function (i, n) { waves.push(setTimeout(function () { M.cells[i].open = true; paintCell(i); }, (n + 1) * gap)); });
        recordDaily(false);
        showEnd('Mīna! Šoreiz zaudēji.');
      }
      function recordDaily(won, secs) {
        if (lv !== DAILY || M.practice) { stat(); return; }
        var st = mineDailyStore(); st[today] = { won: won, time: won ? secs : null }; M.practice = true;
        try { localStorage.setItem(MINE_DAILY_KEY, JSON.stringify(st)); } catch (_e) {}
        stat();
      }
      function checkWin() {
        if (M.open !== M.cells.length - M.n) return;
        M.over = true; clearInterval(timer); setFace('faceWin');
        M.cells.forEach(function (c, i) { if (c.mine && !c.flag) { c.flag = true; paintCell(i); } }); M.flags = M.n; paintLeft();
        var secs = Math.round((Date.now() - tStart) / 1000), best = bestOf(), record = false;
        timeEl.textContent = led(secs);
        if (lv !== DAILY) {
          record = !best[lv] || secs < best[lv];
          if (record) { best[lv] = secs; try { localStorage.setItem(MINE_KEY, JSON.stringify(best)); } catch (_e) {} }
        }
        leftEl.classList.add('is-blink'); timeEl.classList.add(record ? 'is-best' : 'is-blink');
        blip(660, 0.15, 'triangle', 0.06); setTimeout(function () { blip(990, 0.2, 'triangle', 0.06); }, 140);
        recordDaily(true, secs);
        showEnd('Uzvara! ' + secs + ' s');
      }
      function open1(k) {
        var c = M.cells[k]; if (M.over || c.flag) return;
        if (!M.placed && lv === DAILY && k !== M.start) {             // the day's board starts at its marked cell
          var s = grid.children[M.start]; s.classList.remove('is-nudge'); void s.offsetWidth; s.classList.add('is-nudge'); blip(140, 0.04, 'square', 0.03); return;
        }
        if (!M.placed) place(k);
        if (c.open) {                                               // a number with its flags around it: open the rest
          var f = 0; around(k, function (n) { if (M.cells[n].flag) f++; });
          if (c.near && f === c.near) around(k, function (n) { var d = M.cells[n]; if (!d.open && !d.flag) { if (d.mine) { d.open = true; M.open++; paintCell(n); if (!M.over) lose(n); } else reveal(n); } });
        } else if (c.mine) { c.open = true; M.open++; paintCell(k); lose(k); return; }
        else { reveal(k); blip(700, 0.02, 'square', 0.02); }
        if (!M.over) checkWin();
      }
      function flag(k) {
        var c = M.cells[k]; if (M.over || c.open) return;
        c.flag = !c.flag; M.flags += c.flag ? 1 : -1; paintCell(k, c.flag); paintLeft(); blip(c.flag ? 900 : 500, 0.03, 'square', 0.02);
        if (c.flag) setTimeout(function () { var e = grid.children[k]; if (e) e.classList.remove('is-fresh'); }, 40);
      }
      // the press: the cell (or the 3×3 under a number) sinks while held, the cat says "o"
      var press = null, sunk = [];
      function sink(k) {
        unsink();
        var c = M.cells[k];
        var list = c.open ? [] : [k]; if (c.open && c.near) around(k, function (n) { if (!M.cells[n].open && !M.cells[n].flag) list.push(n); });
        list.forEach(function (i) { if (!M.cells[i].flag) grid.children[i].classList.add('is-press'); }); sunk = list;
      }
      function unsink() { sunk.forEach(function (i) { var e = grid.children[i]; if (e) e.classList.remove('is-press'); }); sunk = []; }
      grid.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      grid.addEventListener('pointerdown', function (e) {
        var t = e.target.closest('[data-k]'); if (!t || M.over) return;
        var k = +t.dataset.k;
        if (e.button === 2) { flag(k); return; }
        setFace('faceO'); sink(k);
        press = { k: k, at: Date.now(), timer: e.pointerType === 'touch' ? setTimeout(function () { unsink(); flag(k); press = null; setFace('face'); }, 420) : 0 };
      });
      grid.addEventListener('pointerover', function (e) { if (!press || e.pointerType === 'touch') return; var t = e.target.closest('[data-k]'); if (t) { press.k = +t.dataset.k; sink(press.k); } });
      grid.addEventListener('pointerleave', function () { unsink(); });
      grid.addEventListener('pointerup', function (e) {
        if (!press) return;
        clearTimeout(press.timer); unsink();
        var t = e.target.closest('[data-k]'), k = press.k; press = null;
        if (!M.over) setFace('face');
        if (t && +t.dataset.k === k) open1(k);
      });
      face.addEventListener('click', function () { start(lv); });
      w.el.querySelector('.pc98-mlevels').addEventListener('click', function (e) { var b = e.target.closest('[data-lv]'); if (b) start(+b.dataset.lv); });
      w.onClose = function () { clearInterval(timer); waves.forEach(clearTimeout); };
      start(lv);
    }

    /* ── Mūzika 98: a player in Spotify's manner (playlists, a big cover, the now-playing bar,
       shuffle, repeat, hearts, a little spectrum) in the old window; the hall's classics and
       two chiptunes made here note by note ── */
    var LIKE_KEY = 'minkaPC98Likes';
    var CHIP = [
      { title: 'Konfektes 98 tēma', by: 'Vecais dators', bpm: 138, key: 0, prog: [0, 9, 5, 7], seed: 3 },
      { title: 'Nakts dežūra', by: 'Vecais dators', bpm: 96, key: 9, prog: [0, 8, 3, 10], minor: true, seed: 11 },
      { title: 'Löfbergs boogie', by: 'Vecais dators', bpm: 160, key: 7, prog: [0, 0, 5, 7], seed: 21 }
    ];
    function music() {
      if (wins.music) { front('music'); return; }
      var classic = (opts.music || []).map(function (t) { return { title: t.title, by: 'PM Music, Philip Milman', src: t.src }; });
      var LISTS = [
        { id: 'classic', name: 'Klasika zālē', note: 'Ieraksti: PM Music, diriģents Philip Milman, CC BY 3.0', cover: ['#3a6ad8', '#b07ae0'], tracks: classic },
        { id: 'chip', name: 'Čiptjūns 98', note: 'Uzrakstīts šim datoram, nots pa notij', cover: ['#ff5fb0', '#ffd23f'], tracks: CHIP.map(function (c) { return Object.assign({ chip: c }, c); }) }
      ];
      var likes = {}; try { likes = JSON.parse(localStorage.getItem(LIKE_KEY) || '{}') || {}; } catch (_e) {}
      var all = LISTS[0].tracks.concat(LISTS[1].tracks);
      LISTS.push({ id: 'liked', name: 'Patīk', note: 'Tavas sirsniņas', cover: ['#4a2fb0', '#1db954'], tracks: null });
      var w = win('music', 'Mūzika 98', 'music', '<div class="pc98-mu"><aside class="pc98-mside"><b>Tava bibliotēka</b>'
        + LISTS.map(function (l, i) { return '<button type="button" data-l="' + i + '"><i class="pc98-cover" style="--a:' + l.cover[0] + ';--b:' + l.cover[1] + '"></i><span>' + esc(l.name) + '</span></button>'; }).join('')
        + '</aside><main class="pc98-mmain"></main></div>'
        + '<div class="pc98-now"><i class="pc98-cover pc98-ncover"></i><div class="pc98-ntitle"><b>—</b><span></span></div>'
        + '<div class="pc98-ctrl"><div class="pc98-cbtn"><button type="button" data-p="shuffle" title="Sajaukt">⤨</button><button type="button" data-p="prev" title="Iepriekšējā">⏮</button><button type="button" data-p="play" class="pc98-play" title="Atskaņot">▶</button><button type="button" data-p="next" title="Nākamā">⏭</button><button type="button" data-p="repeat" title="Atkārtot">⟲</button></div>'
        + '<div class="pc98-prog"><span class="pc98-t0">0:00</span><div class="pc98-bar"><i></i></div><span class="pc98-t1">0:00</span></div></div>'
        + '<canvas class="pc98-spec" width="96" height="36"></canvas><input type="range" class="pc98-vol" min="0" max="100" value="70" aria-label="Skaļums"></div>', 680, 120, 30);
      var main = w.el.querySelector('.pc98-mmain'), cur = null, curList = null, shuffle = false, repeat = false, playing = false;
      var a = actxGet(), out = a.createGain(), an = a.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = 0.72; out.gain.value = 0.7; out.connect(an); an.connect(a.destination);
      var au = new Audio(); au.preload = 'none'; var srcNode = null;
      var chip = null, raf = 0;
      function actxGet() { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); return actx; }
      function fmt(s) { s = Math.max(0, s | 0); return (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); }
      function listTracks(l) { return l.id === 'liked' ? all.filter(function (t) { return likes[t.title]; }) : l.tracks; }
      function showList(i) {
        var l = LISTS[i], tr = listTracks(l);
        w.el.querySelectorAll('[data-l]').forEach(function (b) { b.classList.toggle('is-on', +b.dataset.l === i); });
        main.innerHTML = '<header class="pc98-mhead"><i class="pc98-cover pc98-big" style="--a:' + l.cover[0] + ';--b:' + l.cover[1] + '"></i><div><small>Atskaņošanas saraksts</small><h2>' + esc(l.name) + '</h2><p>' + esc(l.note) + '. ' + tr.length + ' dziesmas</p>'
          + '<button type="button" class="pc98-bigplay" data-play-list="' + i + '"' + (tr.length ? '' : ' disabled') + '>▶</button></div></header>'
          + '<ol class="pc98-tracks">' + (tr.length ? tr.map(function (t, j) { return '<li data-t="' + j + '" class="' + (cur === t ? 'is-cur' : '') + '"><span class="pc98-tn">' + (j + 1) + '</span><span class="pc98-tt"><b>' + esc(t.title) + '</b><small>' + esc(t.by) + '</small></span><button type="button" class="pc98-heart' + (likes[t.title] ? ' is-on' : '') + '" data-like="' + j + '" title="Patīk">♥</button></li>'; }).join('') : '<li class="pc98-empty">Nospied ♥ pie dziesmas, un tā būs šeit.</li>') + '</ol>';
        main.dataset.l = i;
      }
      main.addEventListener('click', function (e) {
        var l = LISTS[+main.dataset.l], tr = listTracks(l);
        var like = e.target.closest('[data-like]');
        if (like) { var t = tr[+like.dataset.like]; likes[t.title] = !likes[t.title]; if (!likes[t.title]) delete likes[t.title]; try { localStorage.setItem(LIKE_KEY, JSON.stringify(likes)); } catch (_e) {} showList(+main.dataset.l); return; }
        if (e.target.closest('[data-play-list]')) { curList = tr.slice(); play(shuffle ? curList[(Math.random() * curList.length) | 0] : curList[0]); return; }
        var li = e.target.closest('[data-t]'); if (li) { curList = tr.slice(); play(tr[+li.dataset.t]); }
      });
      w.el.querySelector('.pc98-mside').addEventListener('click', function (e) { var b = e.target.closest('[data-l]'); if (b) showList(+b.dataset.l); });
      function stopAll() { au.pause(); if (chip) { chip.stop(); chip = null; } }
      function play(t) {
        if (!t) return;
        stopAll(); cur = t; playing = true;
        if (a.state === 'suspended') a.resume();
        if (t.src) {
          if (!srcNode) { try { srcNode = a.createMediaElementSource(au); srcNode.connect(out); } catch (_e) {} }
          if (au.getAttribute('src') !== t.src) au.src = t.src;
          au.currentTime = 0; var pr = au.play(); if (pr && pr.catch) pr.catch(function () {});
        } else chip = chipPlay(t.chip, out, function () { next(true); });
        w.el.querySelector('.pc98-ntitle b').textContent = t.title; w.el.querySelector('.pc98-ntitle span').textContent = t.by;
        var l = LISTS.find(function (x) { return x.tracks && x.tracks.indexOf(t) >= 0; }) || LISTS[0];
        w.el.querySelector('.pc98-ncover').style.cssText = '--a:' + l.cover[0] + ';--b:' + l.cover[1];
        w.el.querySelector('.pc98-play').textContent = '⏸';
        showList(+main.dataset.l || 0);
        if (!raf) raf = requestAnimationFrame(frame);
      }
      function next(auto) {
        if (!curList || !curList.length) return;
        if (auto && repeat) { play(cur); return; }
        var i = curList.indexOf(cur), j = shuffle ? (Math.random() * curList.length) | 0 : (i + 1) % curList.length;
        play(curList[j]);
      }
      function prev() { if (!curList) return; var i = curList.indexOf(cur); play(curList[(i - 1 + curList.length) % curList.length]); }
      au.addEventListener('ended', function () { next(true); });
      function toggle() {
        if (!cur) { curList = listTracks(LISTS[+main.dataset.l || 0]).slice(); play(curList[0]); return; }
        playing = !playing;
        if (cur.src) { if (playing) au.play(); else au.pause(); } else if (playing) { chip = chipPlay(cur.chip, out, function () { next(true); }); } else if (chip) { chip.stop(); chip = null; }
        w.el.querySelector('.pc98-play').textContent = playing ? '⏸' : '▶';
        if (playing && !raf) raf = requestAnimationFrame(frame);
      }
      w.el.querySelector('.pc98-cbtn').addEventListener('click', function (e) {
        var b = e.target.closest('[data-p]'); if (!b) return;
        var k = b.dataset.p;
        if (k === 'play') toggle(); else if (k === 'next') next(false); else if (k === 'prev') prev();
        else if (k === 'shuffle') { shuffle = !shuffle; b.classList.toggle('is-on', shuffle); }
        else if (k === 'repeat') { repeat = !repeat; b.classList.toggle('is-on', repeat); }
      });
      w.el.querySelector('.pc98-vol').addEventListener('input', function () { out.gain.value = this.value / 100; });
      w.el.querySelector('.pc98-bar').addEventListener('click', function (e) {
        if (!cur || !cur.src || !au.duration) return;
        var r = this.getBoundingClientRect(); au.currentTime = (e.clientX - r.left) / r.width * au.duration;
      });
      // the bar, the times and the spectrum: ~20 times a second, only while it plays
      var spec = w.el.querySelector('.pc98-spec'), sg = spec.getContext('2d'), bins = new Uint8Array(an.frequencyBinCount), lastDraw = 0, caps = [];
      function frame(now) {
        raf = 0;
        if (!wins.music) return;
        if (now - lastDraw > 50) {
          lastDraw = now;
          var t = cur && cur.src ? au.currentTime : chip ? chip.time() : 0, d = cur && cur.src ? (au.duration || 0) : chip ? chip.length : 0;
          w.el.querySelector('.pc98-t0').textContent = fmt(t); w.el.querySelector('.pc98-t1').textContent = fmt(d);
          w.el.querySelector('.pc98-bar i').style.width = (d ? t / d * 100 : 0) + '%';
          an.getByteFrequencyData(bins);
          sg.clearRect(0, 0, 96, 36);
          // 16 bars from 60 Hz to 12 kHz on a log scale (as the ear hears), the highs lifted a little,
          // each with a cap that falls slowly
          var nyq = a.sampleRate / 2, B = 16;
          for (var i = 0; i < B; i++) {
            var f0 = 60 * Math.pow(200, i / B), f1 = 60 * Math.pow(200, (i + 1) / B);
            var b0 = Math.max(1, Math.floor(f0 / nyq * bins.length)), b1 = Math.max(b0 + 1, Math.ceil(f1 / nyq * bins.length)), m = 0;
            for (var b = b0; b < b1 && b < bins.length; b++) m = Math.max(m, bins[b]);
            var v = Math.min(1, m / 255 * (1 + i / B * 0.9)), hgt = Math.max(1, Math.round(v * 32));
            caps[i] = Math.max(hgt, (caps[i] || 0) - 1);
            sg.fillStyle = '#6a3fd0'; sg.fillRect(i * 6, 36 - hgt, 5, hgt);
            sg.fillStyle = '#1db954'; sg.fillRect(i * 6, 36 - hgt, 5, Math.min(hgt, 3));
            sg.fillStyle = '#f6f0ff'; sg.fillRect(i * 6, 35 - caps[i], 5, 1);
          }
        }
        if (playing) raf = requestAnimationFrame(frame);
      }
      w.onClose = function () { stopAll(); if (raf) cancelAnimationFrame(raf); raf = 0; try { out.disconnect(); } catch (_e) {} };
      showList(0);
    }
    // a chiptune from its chords: a square lead over the chord's tones, a triangle bass, a soft noise hat
    function chipPlay(c, dest, onEnd) {
      var a = actx, beat = 60 / c.bpm, bars = 16, len = bars * 4 * beat, t0 = a.currentTime + 0.05, nodes = [], r = rng(c.seed), stopped = false;
      var hz = function (semi) { return 440 * Math.pow(2, (semi - 9) / 12); };
      var nb = a.createBuffer(1, a.sampleRate * 0.05, a.sampleRate), d = nb.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      function note(type, f, at, dur, vol) {
        var o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = f;
        g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
        o.connect(g); g.connect(dest); o.start(at); o.stop(at + dur + 0.02); nodes.push(o);
      }
      var phrase = []; for (var s = 0; s < 8; s++) phrase.push([0, 2, 4, 2, 7, 4, 9, 7][(r() * 8) | 0]);
      for (var bar = 0; bar < bars; bar++) {
        var root = c.key + c.prog[bar % 4], third = c.minor && bar % 4 === 0 ? 3 : 4, chord = [0, third, 7];
        for (var q = 0; q < 4; q++) {
          var at = t0 + (bar * 4 + q) * beat;
          note('triangle', hz(root - 24 + (q % 2 ? 7 : 0)), at, beat * 0.9, 0.14);
          var hat = a.createBufferSource(), hg = a.createGain(); hat.buffer = nb; hg.gain.value = 0.02; hat.connect(hg); hg.connect(dest); hat.start(at + beat / 2); nodes.push(hat);
          for (var e8 = 0; e8 < 2; e8++) {
            var step = phrase[(bar * 2 + q * 2 + e8) % 8], tone = chord[step % 3] + (step > 4 ? 12 : 0);
            if (bar % 8 > 5 && e8) continue;                         // a breath at the end of each phrase
            note('square', hz(root + tone), at + e8 * beat / 2, beat * 0.42, 0.045);
          }
        }
      }
      var endT = setTimeout(function () { if (!stopped) onEnd(); }, len * 1000 + 80);
      return {
        length: len,
        time: function () { return Math.min(len, a.currentTime - t0); },
        stop: function () { stopped = true; clearTimeout(endT); nodes.forEach(function (n) { try { n.stop(); } catch (_e) {} }); }
      };
    }

    /* ── Pinbols 98: a pinball table of our own (not Space Cadet: its pictures and
       sounds are Microsoft's). As a 90s game: one fixed 320×480 canvas shown at a
       whole multiple, every shape set pixel by pixel (no smoothing, no gradients),
       the still table painted once, the physics in fixed small steps so the ball
       never tunnels on a slow PC. Z / Shift / ← and / / Shift / → the flippers,
       Space or ↓ held pulls the plunger, X and . nudge; the mouse's buttons too.
       Missions and ranks as on a real table: each mission is a target on the
       playfield (the drop bank, the planet, the bumpers, the lanes); done, the
       rank goes up and every ball ends with a rank bonus. */
    var PIN_KEY = 'minkaPinball98', PIN_RANK_KEY = 'minkaPinball98Rank';
    var RANKS = ['Kadets', 'Pilots', 'Kapteinis', 'Majors', 'Komandieris', 'Admirālis'];
    function pinball() {
      if (wins.pinball) { front('pinball'); return; }
      var PW = 320, PH = 480, rr = root.getBoundingClientRect();
      // a whole number of screen pixels per game pixel (on a 2× screen 1.5 here is 3 real
      // pixels: still crisp); if that leaves it small, it fills the height (nearest-neighbour)
      var dpr = window.devicePixelRatio || 1, availH = rr.height - (opts.solo ? 96 : 132), availW = rr.width - 60;   // the taskbar's room on the desktop
      var kpx = Math.max(1, Math.floor(Math.min(availH * dpr / PH, availW * dpr / PW))), k = kpx / dpr;
      if (PH * k < availH * 0.8) k = Math.max(1, Math.min(availH / PH, availW / PW));
      k = Math.round(k * PH) / PH;
      var w = win('pinball', 'Pinbols 98', 'pinball',
        '<div class="pc98-pin"><div class="pc98-cbar"><span>Punkti <b class="pc98-pscore">0</b></span><span>Bumba <b class="pc98-pball">1/3</b></span><span>Reiz. <b class="pc98-pmul">×1</b></span><span>Rangs <b class="pc98-prank">Kadets</b></span><span>Rekords <b class="pc98-pbest">0</b></span></div>'
        + '<div class="pc98-well"><canvas class="pc98-pcv" width="' + PW + '" height="' + PH + '" style="width:' + Math.round(PW * k) + 'px;height:' + Math.round(PH * k) + 'px"></canvas></div>'
        + '<div class="pc98-pmsg"></div></div>',
        Math.max(Math.round(PW * k) + 22, 420), Math.max(6, (rr.width - Math.max(PW * k + 22, 420)) / 2), Math.max(4, (rr.height - (opts.solo ? 0 : 34) - PH * k - 92) / 2));
      var cv = w.el.querySelector('.pc98-pcv'), g = cv.getContext('2d');
      g.imageSmoothingEnabled = false;
      var msgEl = w.el.querySelector('.pc98-pmsg');
      var best = 0, bestRank = 0;
      try { best = +localStorage.getItem(PIN_KEY) || 0; bestRank = +localStorage.getItem(PIN_RANK_KEY) || 0; } catch (_e) {}
      w.el.querySelector('.pc98-pbest').textContent = best + (bestRank ? ' (' + RANKS[Math.min(bestRank, RANKS.length - 1)] + ')' : '');

      // pixel drawing: a rect, a Bresenham line, a filled circle
      function R(c, x, y, ww, hh, col) { c.fillStyle = col; c.fillRect(x | 0, y | 0, ww, hh); }
      function line(c, x0, y0, x1, y1, col, t) {
        x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); t = t || 1;
        var dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, e = dx + dy;
        c.fillStyle = col;
        for (var guard = 0; guard < 2000; guard++) {
          c.fillRect(x0 - (t >> 1), y0 - (t >> 1), t, t);
          if (x0 === x1 && y0 === y1) break;
          var e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; }
        }
      }
      function disc(c, cx, cy, r, col) { c.fillStyle = col; for (var y = -r; y <= r; y++) { var hw = Math.floor(Math.sqrt(r * r - y * y + r * 0.6)); c.fillRect(cx - hw, cy + y, hw * 2 + 1, 1); } }
      function sprite(ww, hh, draw) { var c = canvas(ww, hh), x = c.getContext('2d'); draw(x); return c; }
      // a 3×5 bitmap font: digits, signs and the letters the table writes
      var PIXFONT = { '0': [7, 5, 5, 5, 7], '1': [2, 6, 2, 2, 7], '2': [7, 1, 7, 4, 7], '3': [7, 1, 3, 1, 7], '4': [5, 5, 7, 1, 1], '5': [7, 4, 7, 1, 7], '6': [7, 4, 7, 5, 7], '7': [7, 1, 2, 2, 2], '8': [7, 5, 7, 5, 7], '9': [7, 5, 7, 1, 7], '+': [0, 2, 7, 2, 0], 'x': [0, 5, 2, 5, 0],
        P: [6, 5, 6, 4, 4], I: [7, 2, 2, 2, 7], N: [5, 7, 7, 5, 5], B: [6, 5, 6, 5, 6], O: [7, 5, 5, 5, 7], L: [4, 4, 4, 4, 7], S: [7, 4, 7, 1, 7], ' ': [0, 0, 0, 0, 0] };
      function text(c, s, x, y, col, z) {
        z = z || 1; c.fillStyle = col;
        for (var i = 0; i < s.length; i++) {
          var rows = PIXFONT[s[i]]; if (!rows) continue;
          for (var ry = 0; ry < 5; ry++) for (var rx = 0; rx < 3; rx++) if (rows[ry] & (4 >> rx)) c.fillRect(x + (i * 4 + rx) * z, y + ry * z, z, z);
        }
      }

      // the table (logical px): walls as segments, the ball comes up the lane on the right
      var WALLS = [
        [12, 70, 20, 40], [20, 40, 40, 20], [40, 20, 70, 12], [70, 12, 250, 12], [250, 12, 280, 20], [280, 20, 300, 40], [300, 40, 308, 80],
        [308, 80, 308, 470], [12, 70, 12, 360], [284, 120, 284, 470], [12, 360, 84, 414], [284, 360, 212, 414],
        [34, 300, 34, 356], [34, 356, 62, 372], [262, 300, 262, 356], [262, 356, 234, 372],
        // the guide posts between the three top lanes
        [124, 40, 124, 64], [172, 40, 172, 64], [76, 46, 76, 70], [220, 46, 220, 70]
      ];
      var KICK = [[34, 300, 62, 372, 1], [262, 300, 234, 372, -1]];        // the slingshots' kicking faces
      var BUMP = [[112, 150], [184, 150], [148, 206]], BR = 15;
      var ROLL = [[100, 54], [148, 50], [196, 54]];
      var DROP = [[14, 168], [14, 190], [14, 212]], DW = 5, DH = 16;       // the drop bank on the left flank
      var PLANET = [234, 270], PR = 20;
      var FL = [{ px: 88, py: 418, dir: 1, a: 0.5, w: 0, up: false }, { px: 208, py: 418, dir: -1, a: 0.5, w: 0, up: false }];
      var FLEN = 46, REST = 0.5, UP = -0.45;
      var PAL = { bg: '#0b1030', shade: '#050818', wall: '#c8ccd4', wall2: '#5a6478', lane: '#141c48', star: '#ffffff', star2: '#6f80d8', orange: '#ff8a1f', yellow: '#ffd23f', red: '#e0303a', dark: '#5a1418', ink: '#000000', blue: '#3f7af0', blue2: '#2c5fd0' };
      // the ring round the planet: its pixels, so a mission's end can run a marquee round it
      var RING = [];
      (function () { var x0 = 204, y0 = 282, x1 = 266, y1 = 258, n = 40; for (var i = 0; i <= n; i++) RING.push([Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n)]); })();

      // the still table: drawn once
      var bg = canvas(PW, PH), b = bg.getContext('2d');
      R(b, 0, 0, PW, PH, PAL.bg);
      var sr = rng(seedOf('pinball-stars'));
      for (var i = 0; i < 140; i++) R(b, (sr() * PW) | 0, (sr() * PH) | 0, 1, 1, sr() < 0.3 ? PAL.star : PAL.star2);
      // the planet: a shadow, flat bands
      disc(b, PLANET[0] + 2, PLANET[1] + 2, PR, PAL.shade); disc(b, PLANET[0], PLANET[1], PR, PAL.blue2); disc(b, PLANET[0] - 3, PLANET[1] - 3, PR - 4, PAL.blue);
      for (var py = PLANET[1] - 14; py < PLANET[1] + 16; py += 6) R(b, PLANET[0] - 18, py, 36, 2, PAL.blue2);
      R(b, 285, 120, 23, 360, PAL.lane);
      // rails: a dark base, a light top
      WALLS.forEach(function (sgm) { line(b, sgm[0] + 1, sgm[1] + 1, sgm[2] + 1, sgm[3] + 1, PAL.shade, 4); });
      WALLS.forEach(function (sgm) { line(b, sgm[0], sgm[1], sgm[2], sgm[3], PAL.wall2, 3); });
      WALLS.forEach(function (sgm) { line(b, sgm[0], sgm[1], sgm[2], sgm[3], PAL.wall, 1); });
      KICK.forEach(function (kk) { line(b, kk[0], kk[1], kk[2], kk[3], PAL.red, 3); });   // the slingshots' rubber
      for (i = 0; i < 3; i++) { R(b, 40 + i * 8, 330 - i * 4, 4, 4, PAL.orange); R(b, 252 - i * 8, 330 - i * 4, 4, 4, PAL.orange); }
      // the apron, in the dead corners under the inlanes: the table's name, the gauge's frame
      text(b, 'PINBOLS', 16, 452, PAL.shade, 2); text(b, 'PINBOLS', 15, 451, PAL.yellow, 2);
      text(b, '98', 46, 466, PAL.orange, 2);
      R(b, 223, 455, 56, 12, PAL.ink); R(b, 224, 456, 54, 10, PAL.lane);

      var ballS = sprite(15, 15, function (x) { disc(x, 8, 8, 6, PAL.shade); disc(x, 6, 6, 6, '#5a6478'); disc(x, 6, 6, 5, '#c8ccd4'); R(x, 3, 3, 3, 2, '#ffffff'); });
      var bumpS = [false, true].map(function (lit) { return sprite(BR * 2 + 4, BR * 2 + 4, function (x) { disc(x, BR + 2, BR + 2, BR, PAL.shade); disc(x, BR, BR, BR, PAL.ink); disc(x, BR, BR, BR - 1, lit ? '#ffffff' : PAL.yellow); disc(x, BR, BR, BR - 5, lit ? PAL.yellow : PAL.orange); disc(x, BR, BR, 3, lit ? '#ffffff' : PAL.red); }); });

      var G = null, keys = { l: false, r: false, p: false }, raf = 0, last = 0, acc = 0;
      /* Feedback in tiers (game-feel): small = flash + click; medium = + "+100" in pixel
         digits and a 1 px shake; large = + a 2–3 px shake and a jingle. The shake is
         whole pixels of the picture only, the ball's world never moves. Sounds vary a
         few percent each time (audio-design: no machine-gun repeats). */
      var trauma = 0, shakeT = 0, pops = [], dust = [];
      function sfx(f, d, t, v) { blip(f * (0.96 + Math.random() * 0.08), d, t, v); }
      function feel(tier, x, y, n) {
        if (tier >= 2) trauma = Math.min(1, trauma + (tier === 2 ? 0.25 : 0.6));
        if (n) pops.push({ x: Math.round(x), y: Math.round(y), t: '+' + n, life: 0.9 });
        if (pops.length > 10) pops.shift();
      }
      function jingle() { [660, 880, 1320].forEach(function (f, i) { setTimeout(function () { blip(f, 0.06, 'square', 0.035); }, i * 70); }); }

      // the missions, in turn; each lap round them asks a little more
      var MISSIONS = [['drop', 'Asteroīdi', 'nogāz mērķus kreisajā malā', 2], ['planet', 'Planēta', 'trāpi planētai', 6], ['bump', 'Bumperi', 'atsitieni', 15], ['lanes', 'Lampas', 'iededz visas trīs augšā', 2]];
      function mission() { var m = MISSIONS[G.mi % MISSIONS.length]; return { key: m[0], name: m[1], what: m[2], need: Math.round(m[3] * (1 + 0.5 * Math.floor(G.mi / MISSIONS.length))) }; }
      function progress(key) {
        var m = mission(); if (m.key !== key || G.over) return;
        G.mp++;
        if (G.mp >= m.need) {
          var bonus = 5000 * (G.rank + 1); add(bonus); G.rank = Math.min(RANKS.length - 1, G.rank + 1); G.mi++; G.mp = 0; G.chase = 0.6;
          jingle(); feel(3, 200, 230, bonus * G.mul);
          say('Misija izpildīta! Rangs: ' + RANKS[G.rank]); G.sayUntil = performance.now() + 2500;
        }
        paint();
      }
      function newGame() {
        G = { score: 0, ball: 1, mul: 1, lit: [0, 0, 0], litBlink: 0, bumps: 0, flash: [0, 0, 0], kick: [0, 0], charge: 0, over: false, still: 0,
          drop: [1, 1, 1], dropAnim: [0, 0, 0], dropFlash: [0, 0, 0], dropReset: 0, planetFlash: 0, mi: 0, mp: 0, rank: 0, chase: 0, sayUntil: 0 };
        serve(); paint();
      }
      function serve() { G.x = 296; G.y = 440; G.vx = 0; G.vy = 0; G.inLane = true; G.charge = 0; }
      function say(t) { if (msgEl.textContent !== t) msgEl.textContent = t; }
      function paint() {
        w.el.querySelector('.pc98-pscore').textContent = G.score;
        w.el.querySelector('.pc98-pball').textContent = Math.min(G.ball, 3) + '/3';
        w.el.querySelector('.pc98-pmul').textContent = '×' + G.mul;
        w.el.querySelector('.pc98-prank').textContent = RANKS[G.rank];
      }
      function status() {                                         // the message line: the mission while playing
        if (performance.now() < G.sayUntil) return;
        if (G.over) return;
        if (G.inLane) { say('Atstarpe vai ↓: atspere. Z un /: plaukstiņas. X un .: pagrūst.'); return; }
        var m = mission(); say('Misija: ' + m.name + ' ' + G.mp + '/' + m.need + ' (' + m.what + ')');
      }
      function add(n) { G.score += n * G.mul; paint(); }

      // one fixed physics step (1/480 s)
      var STEP = 1 / 480, GRAV = 560, RB = 6;
      function collideSeg(x0, y0, x1, y1, e, rad) {
        var dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy, t = L ? ((G.x - x0) * dx + (G.y - y0) * dy) / L : 0;
        t = Math.max(0, Math.min(1, t));
        var qx = x0 + dx * t, qy = y0 + dy * t, nx = G.x - qx, ny = G.y - qy, d = Math.hypot(nx, ny), lim = RB + (rad || 1);
        if (d >= lim || d === 0) return null;
        nx /= d; ny /= d; G.x = qx + nx * lim; G.y = qy + ny * lim;
        var vn = G.vx * nx + G.vy * ny;
        if (vn < 0) { G.vx -= (1 + e) * vn * nx; G.vy -= (1 + e) * vn * ny; }
        return [nx, ny, qx, qy, vn];
      }
      function collideCircle(cx, cy, r) {
        var nx = G.x - cx, ny = G.y - cy, d = Math.hypot(nx, ny), lim = RB + r;
        if (d >= lim || d === 0) return null;
        nx /= d; ny /= d; G.x = cx + nx * lim; G.y = cy + ny * lim;
        return [nx, ny, G.vx * nx + G.vy * ny];
      }
      function tip(f) { var an = f.dir > 0 ? f.a : Math.PI - f.a; return [f.px + Math.cos(an) * FLEN, f.py + Math.sin(an) * FLEN]; }
      function step() {
        // flippers turn fast towards up or rest (the angle is mirrored for the right one)
        FL.forEach(function (f) {
          var target = f.up ? UP : REST, sp = 28, old = f.a;
          f.a += Math.max(-sp * STEP, Math.min(sp * STEP, target - f.a));
          f.w = (f.a - old) / STEP * f.dir;                          // + is clockwise on screen
        });
        if (G.inLane) { G.y = 440 + G.charge * 14; G.vy = 0; G.vx = 0; return; }   // on the plunger
        G.vy += GRAV * STEP;
        var sp2 = Math.hypot(G.vx, G.vy); if (sp2 > 900) { G.vx *= 900 / sp2; G.vy *= 900 / sp2; }
        G.x += G.vx * STEP; G.y += G.vy * STEP;
        WALLS.forEach(function (sgm) { collideSeg(sgm[0], sgm[1], sgm[2], sgm[3], 0.45); });
        KICK.forEach(function (kk, i) {
          var hit = collideSeg(kk[0], kk[1], kk[2], kk[3], 0.45);
          if (hit && Math.hypot(G.vx, G.vy) > 60 && G.kick[i] <= 0) { G.vx += hit[0] * 260; G.vy += hit[1] * 260; G.kick[i] = 0.12; add(10); sfx(520, 0.04, 'square', 0.035); feel(1); }
        });
        // the drop bank: a standing target is a short wall; hit, it drops into the table
        DROP.forEach(function (d, i) {
          if (!G.drop[i]) return;
          var hit = collideSeg(d[0] + DW, d[1], d[0] + DW, d[1] + DH, 0.35);
          if (hit && hit[4] < -40) {
            G.drop[i] = 0; G.dropFlash[i] = 0.035; G.dropAnim[i] = 0.07; add(250); sfx(300, 0.05, 'square', 0.04); feel(2, d[0] + 8, d[1] - 2, 250 * G.mul);
            for (var q = 0; q < 4; q++) dust.push({ x: d[0] + 1 + q, y: d[1] + DH, vy: 20 + q * 12, life: 0.1 });
            if (!G.drop[0] && !G.drop[1] && !G.drop[2]) { add(1500); G.dropReset = 1.5; feel(3, 30, 150, 1500 * G.mul); jingle(); progress('drop'); }
          }
        });
        BUMP.forEach(function (bp, i) {
          var hit = collideCircle(bp[0], bp[1], BR); if (!hit) return;
          var vn = hit[2]; G.vx += (380 - Math.min(vn, 0)) * hit[0] * 0.9; G.vy += (380 - Math.min(vn, 0)) * hit[1] * 0.9;
          if (G.flash[i] <= 0) {
            G.flash[i] = 0.06; add(100); sfx(880 + i * 90, 0.05, 'square', 0.04); feel(2, bp[0] - 8, bp[1] - BR - 12, 100 * G.mul);
            if (++G.bumps % 25 === 0) { add(2500); jingle(); feel(3, 136, 100, 2500 * G.mul); }
            progress('bump');
          }
        });
        // the planet: solid, a dull bounce, it counts its hits
        var ph = collideCircle(PLANET[0], PLANET[1], PR);
        if (ph && ph[2] < 0) {
          G.vx -= 1.6 * ph[2] * ph[0]; G.vy -= 1.6 * ph[2] * ph[1];
          if (ph[2] < -60 && G.planetFlash <= 0) { G.planetFlash = 0.08; add(75); sfx(240, 0.06, 'triangle', 0.04); feel(1, PLANET[0] - 8, PLANET[1] - PR - 10, 75 * G.mul); progress('planet'); }
        }
        FL.forEach(function (f) {
          var t = tip(f), hit = collideSeg(f.px, f.py, t[0], t[1], 0, 5);
          if (!hit) return;
          // the flipper's own speed where the ball touches: ω × r
          var rx = hit[2] - f.px, ry = hit[3] - f.py, cvx = -f.w * ry, cvy = f.w * rx;
          var rvx = G.vx - cvx, rvy = G.vy - cvy, rvn = rvx * hit[0] + rvy * hit[1];
          if (rvn < 0) { G.vx -= 1.3 * rvn * hit[0]; G.vy -= 1.3 * rvn * hit[1]; }
        });
        ROLL.forEach(function (rl, i) {
          if (!G.lit[i] && G.litBlink <= 0 && Math.abs(G.x - rl[0]) < 8 && Math.abs(G.y - rl[1]) < 9) {
            G.lit[i] = 1; add(50); sfx(1200, 0.04, 'triangle', 0.03); feel(1, rl[0] - 6, rl[1] + 8, 50 * G.mul);
            if (G.lit[0] && G.lit[1] && G.lit[2]) { G.litBlink = 0.6; G.mul = Math.min(5, G.mul + 1); add(1000); paint(); jingle(); feel(3, 132, 70, 1000); progress('lanes'); }
          }
        });
        if (G.x > 286 && G.y > 438 && G.vy > 0) { G.inLane = true; G.charge = 0; }   // fell back down the lane: onto the plunger again
        if (G.y > PH + 10) drain();
      }
      function drain() {
        blip(110, 0.4, 'sawtooth', 0.05); feel(3);
        var bonus = G.rank * 1000;
        if (bonus) { G.score += bonus; say('Bumba beigusies. Ranga bonuss +' + bonus); G.sayUntil = performance.now() + 2200; }
        G.ball++; G.mul = 1; G.lit = [0, 0, 0];
        if (G.ball > 3) { G.over = true; paint(); gameOver(); return; }
        paint(); serve();
      }
      function gameOver() {
        G.overAt = performance.now(); keys.p = false;
        var rec = G.score > best;
        if (rec) { best = G.score; try { localStorage.setItem(PIN_KEY, String(best)); } catch (_e) {} }
        if (G.rank > bestRank) { bestRank = G.rank; try { localStorage.setItem(PIN_RANK_KEY, String(bestRank)); } catch (_e) {} }
        w.el.querySelector('.pc98-pbest').textContent = best + (bestRank ? ' (' + RANKS[bestRank] + ')' : '');
        G.sayUntil = 0; say('Spēle beigusies. Rangs: ' + RANKS[G.rank] + '. ' + (rec ? 'Jauns rekords! ' : '') + 'Atstarpe: jauna spēle.');
        blip(330, 0.2, 'square', 0.04); setTimeout(function () { blip(220, 0.3, 'square', 0.04); }, 180);
      }
      function launch() {
        if (!G.inLane) return;
        G.inLane = false; G.vy = -(380 + G.charge * 520); G.vx = 0; G.charge = 0;
        blip(200, 0.1, 'sawtooth', 0.035);
      }

      // the flipper: rasterized every frame (distance to its axis, wide at the pivot, thin at the tip), its shadow first
      function drawFlipper(f, shadow) {
        var t = tip(f), o = shadow ? 2 : 0, x0 = Math.min(f.px, t[0]) - 8, x1 = Math.max(f.px, t[0]) + 8, y0 = Math.min(f.py, t[1]) - 8, y1 = Math.max(f.py, t[1]) + 8;
        var dx = t[0] - f.px, dy = t[1] - f.py, L = dx * dx + dy * dy;
        for (var y = y0 | 0; y <= y1; y++) for (var x = x0 | 0; x <= x1; x++) {
          var u = Math.max(0, Math.min(1, ((x + 0.5 - f.px) * dx + (y + 0.5 - f.py) * dy) / L));
          var d = Math.hypot(x + 0.5 - f.px - dx * u, y + 0.5 - f.py - dy * u), rad = 6 - u * 3;
          if (d <= rad) { g.fillStyle = shadow ? PAL.shade : d > rad - 1.3 ? PAL.ink : (u < 0.15 ? PAL.yellow : PAL.orange); g.fillRect(x + o, y + o, 1, 1); }
        }
      }
      function draw(dt) {
        trauma = Math.max(0, trauma - (dt || 0) * 1.6); shakeT += (dt || 0) * 30;
        var sh = trauma * trauma, ox = Math.round(3 * sh * Math.sin(shakeT * 1.7)), oy = Math.round(2 * sh * Math.sin(shakeT * 2.3));
        g.setTransform(1, 0, 0, 1, 0, 0);
        if (ox || oy) { g.fillStyle = '#000'; g.fillRect(0, 0, PW, PH); }
        g.setTransform(1, 0, 0, 1, ox, oy);
        g.drawImage(bg, 0, 0);
        // the lanes' lamps: dark red unlit, yellow lit; all three blink together when done
        var blinkOn = G.litBlink > 0 && ((G.litBlink * 10) | 0) % 2 === 0;
        ROLL.forEach(function (rl, i) { R(g, rl[0] - 5, rl[1] - 3, 10, 6, PAL.ink); R(g, rl[0] - 4, rl[1] - 2, 8, 4, G.litBlink > 0 ? (blinkOn ? '#ffffff' : PAL.yellow) : G.lit[i] ? PAL.yellow : PAL.dark); });
        // the drop bank: standing targets, a white flash when hit, then they sink a row at a time
        DROP.forEach(function (d, i) {
          if (G.drop[i]) { R(g, d[0] + 1, d[1] + 1, DW, DH, PAL.shade); R(g, d[0], d[1], DW, DH, PAL.ink); R(g, d[0] + 1, d[1] + 1, DW - 2, DH - 2, PAL.orange); R(g, d[0] + 1, d[1] + 1, DW - 2, 2, PAL.yellow); }
          else if (G.dropFlash[i] > 0) R(g, d[0], d[1], DW, DH, '#ffffff');
          else if (G.dropAnim[i] > 0) { var hh = Math.max(1, Math.round(DH * G.dropAnim[i] / 0.07)); R(g, d[0], d[1] + DH - hh, DW, hh, PAL.dark); }
          else R(g, d[0], d[1] + DH - 2, DW, 2, PAL.dark);
        });
        dust.forEach(function (p) { R(g, p.x, p.y, 1, 1, PAL.wall); });
        if (G.planetFlash > 0) { disc(g, PLANET[0], PLANET[1], PR, '#ffffff'); }
        // the planet's ring; after a mission a white marquee runs round it
        RING.forEach(function (p, i) { var on = G.chase > 0 && ((i + Math.floor((0.6 - G.chase) * 60)) % 8) < 3; R(g, p[0], p[1], 2, 2, on ? '#ffffff' : PAL.yellow); });
        BUMP.forEach(function (bp, i) { g.drawImage(bumpS[G.flash[i] > 0 ? 1 : 0], bp[0] - BR, bp[1] - BR); });
        KICK.forEach(function (kk, i) { if (G.kick[i] > 0) line(g, kk[0], kk[1], kk[2], kk[3], '#ffffff', 3); });
        FL.forEach(function (f) { drawFlipper(f, true); });
        FL.forEach(function (f) { drawFlipper(f, false); });
        // the plunger, pulled down while held, and its gauge on the apron: eight cells filling
        var pz = 452 + Math.round(G.charge * 14);
        R(g, 291, pz, 10, 4, PAL.red); R(g, 294, pz + 4, 4, 470 - pz, PAL.wall);
        var cells = Math.round(G.charge * 8);
        for (var c = 0; c < 8; c++) R(g, 226 + c * 6 + 1, 458, 4, 6, c < cells ? (c < 5 ? PAL.yellow : c < 7 ? PAL.orange : PAL.red) : '#1c2660');
        // the rank lamps on the apron
        for (c = 0; c < RANKS.length - 1; c++) R(g, 226 + c * 10, 470, 6, 4, c < G.rank ? PAL.yellow : PAL.dark);
        g.drawImage(ballS, Math.round(G.x) - 6, Math.round(G.y) - 6);
        // "+100" in 3×5 pixel digits at 2×, rising in whole pixels, blinking off at the end
        pops.forEach(function (p) {
          p.life -= dt || 0;
          if (p.life > 0 && (p.life > 0.2 || ((p.life * 40) | 0) % 2)) { var yy = p.y - Math.round((0.9 - p.life) * 16); text(g, p.t, p.x + 1, yy + 1, '#000', 2); text(g, p.t, p.x, yy, '#ffffff', 2); }
        });
        pops = pops.filter(function (p) { return p.life > 0; });
      }
      function frame(now) {
        raf = 0;
        if (!wins.pinball) return;
        var dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
        if (!G.over) {
          if (G.inLane && keys.p) G.charge = Math.min(1, G.charge + dt * 1.6);
          acc += dt;
          while (acc >= STEP) { step(); acc -= STEP; if (G.over) break; }
          for (var i = 0; i < 3; i++) { G.flash[i] -= dt; G.dropFlash[i] -= dt; if (G.dropFlash[i] <= 0) G.dropAnim[i] -= dt; }
          G.kick[0] -= dt; G.kick[1] -= dt; G.planetFlash -= dt; G.chase = Math.max(0, G.chase - dt);
          if (G.litBlink > 0) { G.litBlink -= dt; if (G.litBlink <= 0) G.lit = [0, 0, 0]; }
          if (G.dropReset > 0) { G.dropReset -= dt; if (G.dropReset <= 0) { G.drop = [1, 1, 1]; sfx(500, 0.05, 'square', 0.03); } }
          dust.forEach(function (p) { p.y += p.vy * dt; p.life -= dt; }); dust = dust.filter(function (p) { return p.life > 0; });
          // a ball resting somewhere with no way out gets a nudge
          if (!G.inLane && Math.hypot(G.vx, G.vy) < 8) { G.still += dt; if (G.still > 2.5) { G.vy = -260; G.vx = (Math.random() - 0.5) * 120; G.still = 0; } } else G.still = 0;
          status();
        }
        draw(dt);
        raf = requestAnimationFrame(frame);
      }

      // the keys: the computer's own Esc handler stays; these only for the table
      function setKey(e, down) {
        if (!wins.pinball || wins.pinball.el.classList.contains('is-off')) return;
        var c = e.code, hit = true;
        if (c === 'KeyZ' || c === 'ShiftLeft' || c === 'ArrowLeft') { if (down && !keys.l) sfx(160, 0.04, 'square', 0.03); keys.l = down; FL[0].up = down; }
        else if (c === 'Slash' || c === 'ShiftRight' || c === 'ArrowRight' || c === 'KeyM') { if (down && !keys.r) sfx(170, 0.04, 'square', 0.03); keys.r = down; FL[1].up = down; }
        else if ((c === 'KeyX' || c === 'Period') && down) {                // a nudge, as on the real table: once in a while
          if (!G.inLane && !G.over && (G.nudgeAt || 0) < performance.now() - 700) { G.nudgeAt = performance.now(); G.vx += c === 'KeyX' ? 70 : -70; G.vy -= 40; trauma = Math.min(1, trauma + 0.35); sfx(90, 0.08, 'square', 0.04); }
        }
        else if (c === 'Space' || c === 'ArrowDown' || c === 'Enter') {
          if (down && G.over) { if (performance.now() - G.overAt > 1500) newGame(); } else if (!down && keys.p) launch();   // a held plunger key at the end does not start the next game
          keys.p = down;
        } else hit = false;
        if (hit) e.preventDefault();
      }
      var kd = function (e) { if (!e.repeat) setKey(e, true); else if (/^(Space|ArrowDown|Slash|KeyZ)$/.test(e.code)) e.preventDefault(); };
      var ku = function (e) { setKey(e, false); };
      window.addEventListener('keydown', kd, true);
      window.addEventListener('keyup', ku, true);
      // the mouse: left button the left flipper, right button the right one; on the plunger both pull it
      cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
      cv.addEventListener('pointerdown', function (e) {
        e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (_e) {}
        if (G.over) { if (performance.now() - G.overAt > 1500) newGame(); return; }
        if (G.inLane) { keys.p = true; return; }
        var r = cv.getBoundingClientRect(), right = e.pointerType === 'mouse' ? e.button === 2 : e.clientX > r.left + r.width / 2;
        var f = FL[right ? 1 : 0]; f.up = true; f.ptr = e.pointerId; sfx(right ? 170 : 160, 0.04, 'square', 0.03);
      });
      var up = function (e) {
        if (keys.p) { keys.p = false; launch(); }
        FL.forEach(function (f) { if (f.ptr === e.pointerId || e.pointerType === 'mouse') { f.up = false; f.ptr = null; } });
      };
      cv.addEventListener('pointerup', up);
      cv.addEventListener('pointercancel', up);

      w.onClose = function () { if (raf) cancelAnimationFrame(raf); raf = 0; window.removeEventListener('keydown', kd, true); window.removeEventListener('keyup', ku, true); };
      newGame();
      raf = requestAnimationFrame(frame);
    }

    var OPEN = { candy: candy, chronicle: chronicle, mypc: mypc, bin: bin, mines: mines, pinball: pinball, music: music, settings: settings };
    desk.addEventListener('dblclick', function (e) { var b = e.target.closest('[data-open]'); if (b) OPEN[b.dataset.open](); });
    desk.addEventListener('click', function (e) {
      var b = e.target.closest('[data-open]');
      desk.querySelectorAll('.pc98-icon').forEach(function (x) { x.classList.toggle('is-sel', x === b); });
      if (b && !matchMedia('(pointer: fine)').matches) OPEN[b.dataset.open]();   // a touch: one tap opens
    });
    var sm = $('.pc98-startmenu');
    $('.pc98-start').addEventListener('click', function (e) { e.stopPropagation(); sm.hidden = !sm.hidden; $('.pc98-start').classList.toggle('is-on', !sm.hidden); });
    sm.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      sm.hidden = true; $('.pc98-start').classList.remove('is-on');
      if (b.dataset.act === 'off') close(); else OPEN[b.dataset.open]();
    });
    root.addEventListener('pointerdown', function (e) { if (!e.target.closest('.pc98-startmenu, .pc98-start')) { sm.hidden = true; $('.pc98-start').classList.remove('is-on'); } }, true);
    function tickClock() { var d = new Date(); $('.pc98-clock').textContent = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
    tickClock(); var clock = embed ? 0 : setInterval(tickClock, 15000);
    // the keys stay here; Esc closes the window in front, then the computer
    function onKey(e) {
      e.stopPropagation();
      var fb = e.target && e.target.closest && e.target.closest('.pc98-win button');   // Space never presses a game's button
      if ((e.key === ' ' || e.code === 'Space') && fb && !inDialog(fb)) e.preventDefault();
      if (e.key === 'Escape') { e.preventDefault(); var ids = Object.keys(wins); if (ids.length) { var top = ids.reduce(function (a, b) { return +wins[a].el.style.zIndex > +wins[b].el.style.zIndex ? a : b; }); closeWin(top); } else close(); }
      else if (e.key === 'Enter') { var d = root.querySelector('.pc98-win:last-child .pc98-btn.is-default'); if (d) { e.preventDefault(); d.click(); } }
    }
    function swallow(e) { e.stopPropagation(); }
    if (!embed) { window.addEventListener('keydown', onKey, true); window.addEventListener('keyup', swallow, true); }
    function close() {
      if (!openNow) return;
      if (fitObs) { fitObs.disconnect(); fitObs = null; }
      Object.keys(wins).forEach(closeWin);
      clearInterval(clock);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('keyup', swallow, true);
      if (window.MinkaDitherBackdrop) window.MinkaDitherBackdrop.detach(root);
      root.remove(); openNow = null;
      if (!embed && window.MinkaGallery3D && window.MinkaGallery3D.pause) window.MinkaGallery3D.pause(false);
      if (opts.onClose) opts.onClose();
    }
    // the boot screen, then the day's error and (the first time today) the new chapter
    if (opts.solo) {                                                // the arcade: straight into the game, the gallery's dither round it
      $('.pc98-boot').remove();
      (OPEN[opts.app] || candy)();
      var game = wins[opts.app] || wins.candy;
      if (!embed && window.MinkaDitherBackdrop && game) window.MinkaDitherBackdrop.attach(root, { box: game.el });
      // in a box the window never sticks out of it: a little smaller when it would
      // in a box the game fills it and never sticks out, also when the box changes size
      if (embed && game) {
        embedFit(game.el);
        if (window.ResizeObserver) { fitObs = new ResizeObserver(function () { if (game.refit) game.refit(); embedFit(game.el); }); fitObs.observe(root); }
      }
      openNow = { close: close };
      return openNow;
    }
    setTimeout(function () {
      var bt = $('.pc98-boot'); if (bt) bt.remove();
      if (opts.app && OPEN[opts.app]) { OPEN[opts.app](); return; }   // from the arcade machine: straight into the game
      var seenKey = 'minkaChronicleSeen';
      var seen = ''; try { seen = localStorage.getItem(seenKey) || ''; } catch (_e) {}
      if (seen !== today) { try { localStorage.setItem(seenKey, today); } catch (_e) {} chronicle(); }
      var e = ERRORS[seedOf(today) % ERRORS.length];
      dialog(e[0], e[1], e[0] === 'Kļūda!' ? 'err' : 'info');      // the day's message, on top
      blip(330, 0.12, 'triangle', 0.05); setTimeout(function () { blip(495, 0.16, 'triangle', 0.05); }, 110);
    }, 900);
    openNow = { close: close };
    return openNow;
  }

  window.MinkaGalleryPC = { open: open, isOpen: function () { return !!openNow; } };
})();
