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
  // Source sprites outlive the window. Keep their recipe, never a reference
  // to a closed game. A GPU reset can restore many surfaces in one frame.
  var repaintCandy = null;
  function surfaceRestored() {
    wordCache = {};
    if (repaintCandy) repaintCandy();
  }
  function canvas(w, h, paint) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    if (paint) {
      function bake() {
        var ctx = c.getContext('2d');
        ctx.save();
        try { paint(ctx); } finally { ctx.restore(); }
      }
      bake();
      c.addEventListener('contextrestored', bake);
    }
    c.addEventListener('contextrestored', surfaceRestored);
    return c;
  }
  function sprite(w, h, image, ...rect) {
    return canvas(w, h, function (ctx) {
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, ...rect);
    });
  }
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

  // Keep the numeric tile IDs used by saved boards and by the classic daily game.
  // Reserve 0–6 for drinks and 7–10 for their alternatives. Both use the same
  // local candy art until the optional coffee menu icons are available.
  var PIECES = [];
  function makePieces() {
    if (PIECES.length) return;
    var sweets = SWEETS.map(function (paint) {
      return canvas(128, 128, paint);
    });
    PIECES = [1, 2, 3, 4, 5, 6, 0, 3, 4, 5, 0].map(function (i) { return sweets[i]; }).concat(sweets);
  }

  var DRINKS = ['narvesen', 'monster', 'kongstrong', 'lofbergs', 'dynamit', 'brite', 'redbull'], HQ = false, drinkJob = null;
  var NOG = ['pufs-happy', 'koro-tired', 'zakis-very-tired'];   // the Nogurumiņi among the sweets: green, orange, red
  /* Konfektes 2.0 (variant D, tools/blender/candy2_sprites.py): the sweets, jelly and blockers rendered once in Blender with
     one light and one camera, shipped as WebP and drawn at the cell's own size. On for everyone; ?candy2=0 (or
     localStorage minkaCandy2=0) keeps the drawn look, and a sprite that fails to load does too. */
  var C2 = null, C2_ON = (function () { try { return !/[?&]candy2=0/.test(location.search) && localStorage.getItem('minkaCandy2') !== '0'; } catch (_e) { return true; } })();   // 2.0 for everyone; ?candy2=0 (or minkaCandy2 '0') the old look
  var C2_NAMES = 'jelly1 jelly2 p17 p17h p17v p15 p15h p15v p14 p14h p14v bomb choc ice2 ice1 lock bean fx_shard fx_ice fx_choc fx_gel'.split(' ');
  var C3 = null, C3_NAMES = 'king bot18 bot19 bot20 bot_magma bot_frozen snowflake mini_ice ice_tile glaze1 glaze2 flame_glaze berry devil boss chili magma_tile devil_magma devil_bubble devil_cage obsidian_rock obsidian_crack cinnamon_roll cinnamon_crack'.split(' ');
  function candySpriteUrl(file) { return file + (file.indexOf('d/p17') === 0 ? '?v=2' : '?v=1'); }
  function loadC2() {
    if (!C2_ON) return Promise.resolve();
    return Promise.all(C2_NAMES.map(function (n) {
      return new Promise(function (ok) { var im = new Image(); im.onload = function () { im.onload = im.onerror = null; ok([n, sprite(im.width, im.height, im, 0, 0)]); }; im.onerror = function () { ok(null); };
        im.src = new URL('../../assets/candy/' + candySpriteUrl('d/' + n + '.webp'), SELF || location.href).href; });
    })).then(function (list) {
      var got = {}; list.forEach(function (e) { if (e) got[e[0]] = e[1]; });
      if (Object.keys(got).length < C2_NAMES.length) return;   // all or nothing: never half one style, half the other
      C2 = got; [14, 15, 17].forEach(function (t) { PIECES[t] = got['p' + t]; });
    });
  }
  function loadC3() {
    return Promise.all(C3_NAMES.map(function (n) {
      return new Promise(function (ok) { var im = new Image(); im.onload = function () { im.onload = im.onerror = null; ok([n, sprite(im.width, im.height, im, 0, 0)]); }; im.onerror = function () { ok(null); };
        im.src = new URL('../../assets/candy/s/' + n + '.webp?v=6', SELF || location.href).href; });
    })).then(function (list) {
      var got = {}; list.forEach(function (e) { if (e) got[e[0]] = e[1]; });
      if (!Object.keys(got).length) return;
      C3 = got;
      if (got.berry) PIECES[14] = got.berry;
      if (got.devil) PIECES[21] = got.devil;
      if (got.chili) PIECES[22] = got.chili;
    });
  }
  /* Sweets for the game in the calendar's middle (types 11 to 17), drawn here as glossy jelly: a body in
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
  function pieceCanvas(im, scale) {
    var S = 128, k = Math.min(S / im.width, S / im.height) * scale;
    return sprite(S, S, im, (S - im.width * k) / 2, (S - im.height * k) / 2, im.width * k, im.height * k);
  }
  function drinkPieces() {
    if (drinkJob) return drinkJob;
    var icon = window.__minkaCoffeeIcon;
    drinkJob = Promise.all(DRINKS.map(function (src) {
      if (typeof icon !== 'function') return null;
      return new Promise(function (ok, no) {
        var html = String(icon(src) || ''), file = /<image[^>]*href="([^"]+)"/.exec(html), im = new Image();
        im.onload = function () { ok(im); }; im.onerror = no;
        im.src = file ? file[1] : 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(html.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" '));
      }).catch(function () { return null; });
    })).then(function (ims) {
      ims.forEach(function (im, i) {
        if (im) PIECES[i] = pieceCanvas(im, 1);
      });
      // The user's Nogurumiņi as sweets too (Konfektes in the calendar's middle): three fluffy creatures, each
      // wholly in the colour of its fatigue: rested green, tired orange, very tired red (pieces 18 to 20). The
      // game's own pictures (assets/candy/nog), not the side cards': when those became the translucent Jelly
      // ones, all three read as the same green at a piece's size and could not be told apart (the user).
      // One unavailable texture must not discard the other characters.
      return Promise.all(NOG.map(function (name) {
        return new Promise(function (ok) {
          var im = new Image();
          im.onload = function () { ok(im); }; im.onerror = function () { ok(null); };
          im.src = new URL('../../assets/candy/nog/' + name + '.webp?v=1', SELF || location.href).href;
        });
      })).then(function (list) {
        var fallback = [13, 12, 11]; // green, orange, red
        list.forEach(function (im, i) {
          PIECES[18 + i] = im ? pieceCanvas(im, 0.96) : PIECES[fallback[i]];
        });
        // Devil World pieces (21 = glossy Red Devil, 22 = Spicy Flaming Chili Pepper): procedural fallbacks overwritten by loadC3() WebPs
        [function (q) {
          gloss(q, function () { q.beginPath(); q.arc(64, 68, 44, 0, 7); }, '#ff7a7a', '#e8262e', '#8c0c14');
          q.fillStyle = '#fff5e6'; q.beginPath(); q.moveTo(32, 36); q.quadraticCurveTo(22, 12, 42, 16); q.quadraticCurveTo(46, 26, 44, 34); q.closePath(); q.fill();
          q.beginPath(); q.moveTo(96, 36); q.quadraticCurveTo(106, 12, 86, 16); q.quadraticCurveTo(82, 26, 84, 34); q.closePath(); q.fill();
          q.fillStyle = '#220a0e'; q.beginPath(); q.arc(48, 66, 7, 0, 7); q.arc(80, 66, 7, 0, 7); q.fill();
          shine(q, 48, 44, 12, 6);
        }, function (q) {
          gloss(q, function () { q.beginPath(); q.moveTo(86, 26); q.bezierCurveTo(108, 48, 96, 98, 30, 110); q.bezierCurveTo(18, 112, 18, 100, 32, 92); q.bezierCurveTo(64, 76, 70, 44, 66, 30); q.closePath(); }, '#ffbe55', '#ff4414', '#a80c08');
          gloss(q, function () { q.beginPath(); q.moveTo(70, 26); q.quadraticCurveTo(82, 10, 96, 18); q.quadraticCurveTo(86, 34, 72, 34); q.closePath(); }, '#90ff70', '#2eb836', '#10661a');
          shine(q, 76, 56, 7, 16, 0.45);
        }].forEach(function (paint) { PIECES.push(canvas(128, 128, paint)); });
        // Piece 23: Frozen Light-Blue Fluffy Pūkainītis (Nano Banana 3) — icy fallback replaced immediately when WebP loads
        var fzC = canvas(128, 128, function (q) {
          gloss(q, function () { q.beginPath(); q.arc(64, 66, 46, 0, 7); }, '#ccf4ff', '#62ceff', '#2482c8');
        });
        PIECES.push(fzC);
        return new Promise(function (ok) {
          var fim = new Image();
          fim.onload = function () { PIECES[23] = pieceCanvas(fim, 0.96); ok(); };
          fim.onerror = ok;
          fim.src = new URL('../../assets/candy/nog/pufs-frozen.webp?v=1', SELF || location.href).href;
        });
      }).then(loadC2).then(loadC3).then(function () { HQ = true; return true; });
    });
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

  // Konfektes Addictive Cozy Audio Engine (Royal Match / Candy Crush acoustics + audio-design skill):
  // Pure procedural layered Web Audio (ZERO dull external sine-bloop .opus files!):
  // 1) Crisp 8ms organic candy-bead transient + warm Helmholtz bubble pop + woody marimba/celesta shimmer
  // 2) Warm Master Bus: 5.4kHz silky high-shelf + DynamicsCompressor + 0.36s velvet room Convolver
  // 3) C-major pentatonic dopamine ladder (9 steps), stereo board panning, anti-flange cooldowns, smooth media ducking.
  var PENT_HZ = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51, 1567.98];
  var candyBus = null, candyNoise = null, candyLastAt = Object.create(null);
  var CANDY_CD = { land: 65, crumb: 45, choc: 45, ice: 45, lock: 45, select: 28, match: 38, rush: 55 };

  function getCandyNoise(a) {
    if (candyNoise && candyNoise.sampleRate === a.sampleRate) return candyNoise;
    var len = Math.floor(a.sampleRate * 0.25), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    candyNoise = buf;
    return buf;
  }
  function makeRoomIR(a) {
    var sr = a.sampleRate, len = Math.floor(sr * 0.36), ir = a.createBuffer(2, len, sr);
    for (var ch = 0; ch < 2; ch++) {
      var d = ir.getChannelData(ch), lp = 0;
      for (var i = 0; i < len; i++) {
        var env = Math.pow(1 - i / len, 3.0) * (i < 40 ? i / 40 : 1);
        var wn = (Math.random() * 2 - 1) * env;
        lp = lp * 0.74 + wn * 0.26;
        d[i] = lp * 0.38;
      }
    }
    return ir;
  }
  function ensureCandyBus(a) {
    if (candyBus && candyBus.ctx === a) return candyBus;
    var input = a.createGain();
    var shelf = a.createBiquadFilter();
    shelf.type = 'highshelf'; shelf.frequency.value = 5400; shelf.gain.value = -2.2;
    var comp = a.createDynamicsCompressor();
    comp.threshold.value = -11; comp.knee.value = 14; comp.ratio.value = 3.8; comp.attack.value = 0.004; comp.release.value = 0.13;
    var master = a.createGain(); master.gain.value = 0.92;
    var wet = a.createGain(); wet.gain.value = 0.095;
    try {
      var conv = a.createConvolver();
      conv.buffer = makeRoomIR(a);
      input.connect(wet); wet.connect(conv); conv.connect(shelf);
    } catch (_e) {}
    input.connect(shelf); shelf.connect(comp); comp.connect(master); master.connect(a.destination);
    candyBus = { ctx: a, in: input, master: master };
    return candyBus;
  }
  function connectPan(a, node, pan) {
    var bus = ensureCandyBus(a);
    if (pan && typeof a.createStereoPanner === 'function') {
      var p = a.createStereoPanner();
      p.pan.value = Math.max(-0.45, Math.min(0.45, pan));
      node.connect(p); p.connect(bus.in);
      return p;
    }
    node.connect(bus.in);
    return null;
  }
  // Crisp micro-transient click/snap (8..18ms filtered burst — gives tactile physical candy feel!)
  // A sound is made only while the audio runs: a suspended context (no press yet, a hidden tab, the headless sim) never
  // ends its nodes, so their onended never fired and every move left its nodes and handlers behind (measured: some 150
  // a level, the page crashed after 400 levels of the sim). The first sound after a press may be skipped while it wakes.
  function candySnap(a, opts) {
    if (!a || a.state !== 'running') return;
    var t0 = a.currentTime + (opts.delay || 0), dur = opts.dur || 0.014;
    var src = a.createBufferSource(); src.buffer = getCandyNoise(a);
    var bp = a.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.setValueAtTime(opts.freq || 2300, t0);
    if (opts.f1) bp.frequency.exponentialRampToValueAtTime(opts.f1, t0 + dur);
    bp.Q.setValueAtTime(opts.q || 2.8, t0);
    var g = a.createGain(), vol = Math.max(0.0001, opts.vol || 0.07);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bp); bp.connect(g);
    var p = connectPan(a, g, opts.pan || 0);
    src.onended = function () { try { src.disconnect(); bp.disconnect(); g.disconnect(); if (p) p.disconnect(); } catch (_e) {} };
    src.start(t0); src.stop(t0 + dur + 0.015);
  }
  // Organic Marimba / Bubble / Celesta tone generator
  function candyNote(a, opts) {
    if (!a || a.state !== 'running') return;
    var t0 = a.currentTime + (opts.delay || 0), dur = opts.dur || 0.16, f0 = opts.f0 || 523.25;
    var vol = Math.max(0.0001, opts.vol || 0.11), atk = Math.min(dur * 0.25, opts.atk || 0.005);
    var o = a.createOscillator(), g = a.createGain(), lp = a.createBiquadFilter();
    o.type = opts.type || 'sine';
    o.frequency.setValueAtTime(f0, t0);
    if (opts.f1 && opts.f1 !== f0) o.frequency.exponentialRampToValueAtTime(opts.f1, t0 + (opts.sweepDur || dur));
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(opts.cut || 3800, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(lp); lp.connect(g);
    var panNode = connectPan(a, g, opts.pan || 0);
    o.onended = function () { try { o.disconnect(); lp.disconnect(); g.disconnect(); if (panNode) panNode.disconnect(); } catch (_e) {} };
    o.start(t0); o.stop(t0 + dur + 0.025);
    if (opts.wood) {
      var o2 = a.createOscillator(), g2 = a.createGain();
      o2.type = 'sine'; o2.frequency.setValueAtTime(Math.min(5200, f0 * 3.98), t0);
      g2.gain.setValueAtTime(0.0001, t0);
      g2.gain.linearRampToValueAtTime(vol * 0.24, t0 + 0.0025);
      g2.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.032);
      o2.connect(g2);
      var p2 = connectPan(a, g2, opts.pan || 0);
      o2.onended = function () { try { o2.disconnect(); g2.disconnect(); if (p2) p2.disconnect(); } catch (_e) {} };
      o2.start(t0); o2.stop(t0 + 0.045);
    }
    if (opts.bell) {
      var o3 = a.createOscillator(), g3 = a.createGain();
      o3.type = 'sine'; o3.frequency.setValueAtTime(Math.min(5600, f0 * 2.0), t0);
      g3.gain.setValueAtTime(0.0001, t0);
      g3.gain.linearRampToValueAtTime(vol * 0.28, t0 + 0.004);
      g3.gain.exponentialRampToValueAtTime(0.0001, t0 + dur * 0.72);
      o3.connect(g3);
      var p3 = connectPan(a, g3, -(opts.pan || 0) * 0.5);
      o3.onended = function () { try { o3.disconnect(); g3.disconnect(); if (p3) p3.disconnect(); } catch (_e) {} };
      o3.start(t0); o3.stop(t0 + dur * 0.75 + 0.02);
    }
  }
  // Crystal dust: a few tiny high grains scattered after the strike (the light on a cut gem, as a sound).
  function candyDust(a, n, vol, pan, delay) {
    for (var i = 0; i < n; i++) candyNote(a, { f0: 4300 + Math.random() * 3000, delay: (delay || 0) + .02 + i * .034 + Math.random() * .02,
      dur: .09 + Math.random() * .08, vol: vol * (1 - i / (n + 2)), atk: .002, cut: 11000, pan: (pan || 0) + (Math.random() - .5) * .5 });
  }
  // A special piece goes off: a round drop on a drum. Never a hiss: noise longer than a click (candySnap over 30 ms) was
  // heard as a cheap explosion ("dusss"), so every big moment here is made of tones only.
  function candyPlop(a, vol, pan) {
    candyNote(a, { f0: 208, f1: 98, dur: .17, vol: vol * 1.1, atk: .004, cut: 460, pan: pan });
    candyNote(a, { f0: 392, f1: 784, sweepDur: .06, dur: .13, vol: vol * .7, atk: .004, cut: 2400, pan: pan });
  }
  // Water: a few round drops, each a tone sliding up.
  function candyWater(a, n, vol, pan) {
    for (var i = 0; i < n; i++) { var f = 260 + Math.random() * 380;
      candyNote(a, { f0: f, f1: f * 2.3, sweepDur: .07, delay: i * .045 + Math.random() * .02, dur: .1, vol: vol * (1 - i / (n + 1)), atk: .003, cut: 2600, pan: (pan || 0) + (Math.random() - .5) * .4 }); }
  }
  function sndIco() { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="' + (sfxOff ? 'M3 9v6h4l5 5V4L7 9zm13.6 3 2.7-2.7-1.4-1.4-2.7 2.7-2.7-2.7-1.4 1.4 2.7 2.7-2.7 2.7 1.4 1.4 2.7-2.7 2.7 2.7 1.4-1.4z' : 'M3 9v6h4l5 5V4L7 9zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z') + '"/></svg>'; }
  function candySounds() {
    if (sfxOff || window.__candySim) return false;   // (the sim plays four games in a few ms: their sounds all at once filled the audio thread)
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    ensureCandyBus(actx);
    return true;
  }
  var duckVal = 1, duckAt = 0;
  function mediaDuck() {
    var now = performance.now();
    if (now - duckAt < 500) return duckVal;
    duckAt = now; duckVal = 1;
    var m = document.querySelectorAll('audio,video');
    for (var i = 0; i < m.length; i++) if (!m[i].paused && !m[i].muted) { duckVal = 0.5; break; }
    if (candyBus && actx && actx.state === 'running') {
      try { candyBus.master.gain.setTargetAtTime(0.92 * duckVal, actx.currentTime, 0.06); } catch (_e) {}
    }
    return duckVal;
  }
  // One soft glass strike per clear, with distinct resonances for each design.
  // Frequencies are fixed, including during cascades. No sweep or noise transient.
  function glassBell(voice, pan) {
    if (!voice || !candySounds() || actx.state !== 'running') return;
    var now = performance.now();
    if (now - (candyLastAt.glass || -100) < 70) return;
    candyLastAt.glass = now;
    mediaDuck();
    var root = voice[0], tail = voice[1], ratio = voice[2];
    var parts = [[1,.086,1],[1.003,.028,.91],[ratio,.027,.58],[3.18,.009,.32]];
    parts.forEach(function (part) {
      candyNote(actx,{ f0:root*part[0], dur:tail*part[2], vol:part[1], atk:.004, pan:pan, cut:4800 });
    });
    candyNote(actx, { f0: 168, f1: 92, dur: .06, vol: .07, atk: .003, cut: 420, pan: pan });
    candyDust(actx, 3, .017, pan);
  }
  function toggleCandyMute() {
    sfxOff = !sfxOff;
    if (candyBus && actx) {
      var gain = candyBus.master.gain;
      gain.cancelScheduledValues(actx.currentTime);
      gain.setTargetAtTime(sfxOff ? 0 : .92*duckVal,actx.currentTime,.008);
    }
    try { localStorage.setItem('minkaCandySfxOff', sfxOff ? '1' : '0'); } catch (_e) {}
  }
  function snd(name, step, vol, pan) {
    try {
      if (!candySounds()) return;
      var t0 = performance.now(), a = actx, cd = CANDY_CD[name] || 0;
      if (cd && t0 - (candyLastAt[name] || 0) < cd) return;
      candyLastAt[name] = t0;
      mediaDuck();
      var v = (vol == null ? 1 : vol) * (0.93 + Math.random() * 0.07);
      var jit = 0.985 + Math.random() * 0.03;
      var st = Math.max(0, Math.min(PENT_HZ.length - 1, Math.round(step || 0)));
      var f = PENT_HZ[st] * jit;
      var pn = pan || 0;

      if (name === 'select') {
        // Glossy sugar-bead tactile touch
        candySnap(a, { freq: 2400 * jit, dur: 0.008, vol: 0.045 * v, q: 3.2, pan: pn });
        candyNote(a, { f0: 540 * jit, f1: 760 * jit, dur: 0.048, vol: 0.075 * v, atk: 0.003, pan: pn, cut: 2800 });
      } else if (name === 'no') {
        // Soft plush rubbery bounce (polite, never harsh)
        candyNote(a, { f0: 300, f1: 215, dur: 0.09, vol: 0.095 * v, atk: 0.005, cut: 900 });
        candyNote(a, { f0: 235, f1: 175, delay: 0.065, dur: 0.11, vol: 0.08 * v, atk: 0.005, cut: 800 });
      } else if (name === 'match') {
        // Signature Royal Match / Candy Crush 3-layer juicy pop + pentatonic climb!
        candySnap(a, { freq: 2200 + st * 140, dur: 0.011, vol: 0.065 * v, q: 2.6, pan: pn });
        candyNote(a, { f0: 175, f1: 96, dur: 0.052, vol: 0.095 * v, atk: 0.003, cut: 420, pan: pn }); // plush weight
        candyNote(a, { f0: f * 0.68, f1: f * 1.03, sweepDur: 0.042, dur: 0.14, vol: 0.145 * v, wood: true, pan: pn }); // Helmholtz bubble-marimba
        if (st >= 1) {
          candyNote(a, { f0: Math.min(2637, f * 1.5), delay: 0.022, dur: 0.19, vol: (0.052 + st * 0.006) * v, bell: true, pan: -pn * 0.55 });
        }
        if (st >= 3) {
          candyNote(a, { f0: Math.min(3136, f * 2.0), delay: 0.045, dur: 0.22, vol: 0.048 * v, pan: pn * 0.7 });
        }
      } else if (name === 'special') {
        candyPlop(a, .1 * v, pn);
        candyDust(a, 6, .02 * v, pn, .1);
        var baseS = PENT_HZ[Math.min(5, st)];
        [baseS, baseS * 1.25, baseS * 1.5, baseS * 2].forEach(function (hz, i) {
          candyNote(a, { f0: Math.min(2637, hz), delay: i * 0.026, dur: 0.24, vol: 0.095 * v, wood: i < 2, bell: i >= 2, pan: -0.25 + i * 0.17 });
        });
      } else if (name === 'land') {
        // Ultra-soft felt raindrop settle
        candyNote(a, { f0: 250 * jit, f1: 185 * jit, dur: 0.032, vol: 0.032 * v, atk: 0.003, cut: 750, pan: (Math.random() - 0.5) * 0.4 });
      } else if (name === 'ice') {
        // Twinkling crystal sugar-ice chime
        candySnap(a, { freq: 3600 * jit, dur: 0.015, vol: 0.06 * v, q: 3.5, pan: pn });
        candyNote(a, { f0: (1318.5 + st * 130) * jit, dur: 0.18, vol: 0.08 * v, bell: true, pan: pn, cut: 5200 });
        candyNote(a, { f0: (2093 + st * 160) * jit, delay: 0.018, dur: 0.16, vol: 0.055 * v, pan: -pn * 0.4, cut: 5400 });
      } else if (name === 'choc') {
        // Crisp warm chocolate-bar snap
        candySnap(a, { freq: 1750 * jit, dur: 0.012, vol: 0.08 * v, q: 2.2, pan: pn });
        candyNote(a, { f0: 440 * jit, f1: 310 * jit, dur: 0.065, vol: 0.11 * v, wood: true, pan: pn, cut: 1900 });
      } else if (name === 'lock') {
        // Bouncy wrapper/ribbon snap
        candySnap(a, { freq: 2600 * jit, dur: 0.012, vol: 0.06 * v, q: 2.5, pan: pn });
        candyNote(a, { f0: 620 * jit, f1: 960 * jit, sweepDur: 0.04, dur: 0.11, vol: 0.10 * v, wood: true, pan: pn });
      } else if (name === 'crumb') {
        // Light crispy glaze nibble
        candySnap(a, { freq: 2500 * jit, dur: 0.010, vol: 0.05 * v, q: 2.4, pan: pn });
        candyNote(a, { f0: 510 * jit, f1: 680 * jit, dur: 0.055, vol: 0.065 * v, pan: pn, cut: 2400 });
      } else if (name === 'star') {
        // Gleaming rising star bell chord (scales up for Star 1, 2, 3!)
        var stChords = [[783.99, 1046.5, 1318.51], [880, 1174.66, 1567.98], [1046.5, 1318.51, 1567.98, 2093]];
        var ch = stChords[Math.min(2, st)];
        ch.forEach(function (hz, i) {
          candyNote(a, { f0: hz, delay: i * 0.042, dur: 0.34, vol: 0.105 * v, wood: i === 0, bell: true, pan: -0.22 + i * 0.18 });
        });
      } else if (name === 'goal') {
        // Joyful marimba-celesta goal chime
        [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach(function (hz, i) {
          candyNote(a, { f0: hz, delay: i * 0.048, dur: 0.30, vol: 0.10 * v, wood: i < 3, bell: i >= 2, pan: -0.28 + i * 0.14 });
        });
      } else if (name === 'gold') {
        // Sparkling twin sugar-coin chime
        candyNote(a, { f0: 1318.51, dur: 0.22, vol: 0.095 * v, bell: true, pan: -0.15 });
        candyNote(a, { f0: 1975.53, delay: 0.055, dur: 0.28, vol: 0.095 * v, bell: true, pan: 0.18 });
      } else if (name === 'rush') {
        // Rapid ascending bonus-move pop
        candyNote(a, { f0: f * 0.78, f1: f, sweepDur: 0.032, dur: 0.10, vol: 0.09 * v, wood: true, pan: ((st % 5) - 2) * 0.15 });
      } else if (name === 'sticker') {
        // Playful upward fairy-sparkle gliss
        [783.99, 1046.5, 1318.51].forEach(function (hz, i) {
          candyNote(a, { f0: hz * (st ? 1.12 : 1), delay: i * 0.036, dur: 0.22, vol: 0.08 * v, bell: true, pan: (i - 1) * 0.22 });
        });
      } else if (name === 'win') {
        // Lush Royal Match celebration harp & marimba fanfare!
        var winN = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.51, 1567.98];
        var winT = [0, 0.075, 0.15, 0.23, 0.34, 0.43, 0.51, 0.60];
        winN.forEach(function (hz, i) {
          candyNote(a, { f0: hz, delay: winT[i], dur: i >= 6 ? 0.55 : 0.26, vol: (i === 7 ? 0.13 : 0.10) * v, wood: i < 5, bell: i >= 3, pan: -0.3 + i * 0.085 });
        });
        candyNote(a, { f0: 261.63, delay: 0.23, dur: 0.65, vol: 0.075 * v, cut: 900 });
        candyDust(a, 9, .02 * v, 0, .6);
      } else if (name === 'close') {
        candyNote(a, { f0: 659.25, dur: 0.22, vol: 0.09 * v, wood: true, pan: -0.1 });
        candyNote(a, { f0: 783.99, delay: 0.12, dur: 0.28, vol: 0.095 * v, wood: true, pan: 0.12 });
      } else if (name === 'lose' || name === 'bomb') {
        // Soft polite marimba sigh (warm, encouraging retry)
        [523.25, 440, 349.23, 329.63].forEach(function (hz, i) {
          candyNote(a, { f0: hz, delay: i * 0.10, dur: 0.28, vol: 0.095 * v, wood: true, cut: 1800, pan: 0.15 - i * 0.1 });
        });
      }
    } catch (_e) {}
  }
  // Cozy Candy Marimba & Celesta stingers (Swap, Bloom, Combo, Super, Chuckle, Overtake, Chest, Companion)
  function sfxSide(kind, step) {
    try {
      if (sfxOff || !candySounds() || !actx || actx.state === 'closed') return;
      var a = actx; mediaDuck();
      if (kind === 'swap') {
        var pan = typeof step === 'number' ? step : 0, jit = 0.96 + Math.random() * 0.08;
        candySnap(a, { freq: 1600 * jit, f1: 2600 * jit, dur: 0.022, vol: 0.032, q: 1.8, pan: pan });
        candyNote(a, { f0: 360 * jit, f1: 580 * jit, sweepDur: 0.045, dur: 0.068, vol: 0.06, atk: 0.004, pan: pan, cut: 2400 });
      } else if (kind === 'water') {
        candyWater(a, 3 + Math.round(step || 0), .085, 0);
      } else if (kind === 'jet') {           // a line blast: glass run from one side to the other
        [1046.5, 1318.5, 1568, 2093, 2637].forEach(function (f, i) { candyNote(a, { f0: f, delay: .04 + i * .032, dur: .2, vol: .034, bell: true, cut: 9000, pan: -.4 + i * .2 }); });
      } else if (kind === 'nova') {          // the great burst: a breath in, the drop, stars scattering
        candyNote(a, { f0: 190, f1: 760, dur: .13, vol: .06, atk: .1, cut: 1800 });
        candyNote(a, { f0: 165, f1: 82, delay: .12, dur: .26, vol: .15, atk: .005, cut: 420 });
        [523.25, 784, 1174.7, 1568].forEach(function (f, i) { candyNote(a, { f0: f, delay: .15 + i * .02, dur: .5, vol: .04, bell: true, cut: 6000, pan: (i % 2 ? .35 : -.35) }); });
        candyDust(a, 8, .02, 0, .2);
      } else if (kind === 'comet') {         // falls with a whistle, rings where it lands
        candyNote(a, { f0: 2400, f1: 620, dur: .44, vol: .035, atk: .06, cut: 5000, pan: .35 });
        candyNote(a, { f0: 120, f1: 55, delay: .45, dur: .2, vol: .13, atk: .003, cut: 300 });
        [1568, 2093, 3136].forEach(function (f, i) { candyNote(a, { f0: f, delay: .45 + i * .03, dur: .4, vol: .045, bell: true, cut: 9000, pan: -.2 + i * .2 }); });
        candyDust(a, 6, .02, 0, .5);
      } else if (kind === 'throw') {         // a boss flings something
        candyNote(a, { f0: 300, f1: 880, dur: .2, vol: .045, atk: .03, cut: 2200 });
        candyNote(a, { f0: 190, f1: 90, delay: .36, dur: .14, vol: .11, atk: .003, cut: 420 });
      } else if (kind === 'roar') {          // a round cartoon growl, each boss at a pitch of its own
        var rf = [104, 78, 118, 66, 58, 142][step || 0] || 90;
        [1, 1.012, 1.5].forEach(function (m, i) { candyNote(a, { f0: rf * m * 1.25, f1: rf * m * .72, dur: .42, vol: i > 1 ? .035 : .075, atk: .05, type: 'sawtooth', cut: 520 + i * 160, pan: (i - 1) * .2 }); });
      } else if (kind === 'fallen') {        // a boss beaten: he slides down, the brass answers
        candyNote(a, { f0: 330, f1: 52, dur: .6, vol: .12, atk: .01, type: 'triangle', cut: 900 });
        candyNote(a, { f0: 196, f1: 82, delay: .52, dur: .2, vol: .13, atk: .004, cut: 420 });
        [392, 523.25, 659.25, 784, 1046.5].forEach(function (f, i) { candyNote(a, { f0: f, delay: .62 + i * .07, dur: i === 4 ? .7 : .24, vol: .085, wood: true, bell: i > 2, pan: -.2 + i * .1 }); });
        candyDust(a, 10, .02, 0, .9);
      } else if (kind === 'deal') {          // the board pours in, a quick harp
        for (var di = 0; di < 7; di++) candyNote(a, { f0: PENT_HZ[Math.min(PENT_HZ.length - 1, di)], delay: di * .045, dur: .2, vol: .04, wood: true, pan: -.35 + di * .115 });
      } else if (kind === 'rocket') {
        candyNote(a, { f0: 500, f1: 1700, dur: .3, vol: .022, atk: .05, cut: 3000 });
        candyNote(a, { f0: 1046.5, f1: 523.25, sweepDur: .05, delay: .32, dur: .16, vol: .06, wood: true });
        candyDust(a, 5, .018, 0, .36);
      } else if (kind === 'bloom') {
        var idxB = Math.max(0, Math.min(5, Math.round(step || 0))), root = PENT_HZ[idxB];
        [root, root * 1.25, root * 1.5].forEach(function (f, i) {
          candyNote(a, { f0: Math.min(2093, f), delay: i * 0.03, dur: 0.25, vol: 0.068, wood: i === 0, bell: i === 2, pan: (i - 1) * 0.22 });
        });
      } else if (kind === 'combo') {
        var f0 = PENT_HZ[Math.max(0, Math.min(PENT_HZ.length - 2, Math.round(step || 0)))];
        candyNote(a, { f0: f0, dur: 0.20, vol: 0.095, wood: true, pan: -0.1 });
        candyNote(a, { f0: Math.min(2093, f0 * 1.5), delay: 0.03, dur: 0.17, vol: 0.052, bell: true, pan: 0.15 });
      } else if (kind === 'super' || kind === 'buddy') {
        [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach(function (f, idx) {
          candyNote(a, { f0: f, delay: idx * 0.044, dur: 0.30, vol: 0.095, wood: idx < 3, bell: idx >= 3, pan: -0.3 + idx * 0.12 });
        });
      } else if (kind === 'chuckle') {
        candyNote(a, { f0: 659.25, f1: 783.99, dur: 0.085, vol: 0.082, wood: true, pan: -0.12 });
        candyNote(a, { f0: 783.99, f1: 880.0, delay: 0.082, dur: 0.095, vol: 0.086, wood: true, pan: 0.04 });
        candyNote(a, { f0: 880.0, f1: 1046.5, delay: 0.165, dur: 0.14, vol: 0.092, wood: true, bell: true, pan: 0.16 });
      } else if (kind === 'overtake') {
        candyNote(a, { f0: 783.99, delay: 0, dur: 0.14, vol: 0.095, wood: true, pan: -0.15 });
        candyNote(a, { f0: 1046.5, delay: 0.085, dur: 0.18, vol: 0.105, wood: true, pan: 0.05 });
        candyNote(a, { f0: 1318.51, delay: 0.17, dur: 0.28, vol: 0.088, bell: true, pan: 0.22 });
      } else if (kind === 'chest') {
        [523.25, 659.25, 783.99, 1046.5].forEach(function (f, idx) {
          candyNote(a, { f0: f, delay: idx * 0.058, dur: 0.36, vol: 0.105, wood: true, pan: -0.24 + idx * 0.16 });
        });
        [1567.98, 2093.0].forEach(function (f, idx) {
          candyNote(a, { f0: f, delay: 0.23 + idx * 0.065, dur: 0.42, vol: 0.058, bell: true, pan: idx ? 0.26 : -0.22, cut: 4400 });
        });
      }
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
    root.innerHTML = embed ? '<div class="pc98-wins"></div>' : '<div class="pc98-desk"></div><div class="pc98-wins"></div>'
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
    if (!embed) [['candy', 'candy', 'Konfektes 98'], ['mines', 'mine', 'Mīnas 98'], ['pinball', 'pinball', 'Pinbols 98'], ['music', 'music', 'Mūzika 98'], ['chronicle', 'note', 'Hronika.txt'], ['mypc', 'pc', 'Mans dators'], ['settings', 'gear', 'Iestatījumi'], ['bin', 'bin', 'Atkritumi']].forEach(function (d) {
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
      var t = el('button', 'pc98-task', embed ? '' : img(icon, 16) + '<span>' + esc(title) + '</span>');
      if (!embed) { t.type = 'button'; $('.pc98-tasks').appendChild(t); }
      var o = wins[id] = { el: e, task: t };
      t.addEventListener('click', function () { front(id); });
      if (!embed) e.addEventListener('pointerdown', function () { front(id); }, true);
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
      '#f0283f', '#ff8a12', '#3fcb3a', '#a838e8', '#ff4f9a', '#ffd21c', '#f2b829', '#34d089', '#ff9a3c', '#ff5d6c', '#e8262e', '#ff571a', '#56c8ff'];
    // what is collected, as said after a number ("Savāc 20 lācīšus")
    var PMANY = ['Narvesen kafijas', 'Monster bundžas', 'Kong Strong bundžas', 'Löfbergs kafijas', 'Dynamit bundžas', 'Brite bundžas', 'Red Bull bundžas', 'tabletes', 'kaķus', 'zvaigznes', 'sirdis',
      'lācīšus', 'virpuļus', 'kubiņus', 'ogas', 'virtuļus', 'citronus', 'dzeltenās konfektes', 'zaļos mošķīšus', 'oranžos mošķīšus', 'sarkanos mošķīšus', 'dēmoniņus', 'pikantos čili', 'ledus pūkainīšus'];
    var PNAME = ['Narvesen', 'Monster', 'Kong Strong', 'Löfbergs', 'Dynamit', 'Brite', 'Red Bull', 'Tablete', 'Kaķis', 'Zvaigzne', 'Sirds',
      'Lācītis', 'Virpulis', 'Kubiņš', 'Oga', 'Virtulis', 'Citrons', 'Konfekte', 'Zaļais mošķītis', 'Oranžais mošķītis', 'Sarkanais mošķītis', 'Dēmoniņš', 'Pikantais čili', 'Ledus pūkainītis'];
    // The game in the calendar's middle (SW): glossy sweets and the drinks on one board. Each game deals
    // three of the menu's drinks and three sweets, no two of one colour family; one more sweet joins later.
    var SW = embed;
    var HUE = { 0: 'o', 1: 'g', 2: 'b', 3: 'p', 4: 'y', 5: 'g', 6: 'r', 11: 'r', 12: 'o', 13: 'g', 14: 'b', 15: 'p', 16: 'y', 17: 'y', 18: 'g', 19: 'o', 20: 'r', 21: 'r', 22: 'o', 23: 'b' };
    var magicTypes=[17,20,23,18,15,14];
    function sweetSet(r, lv, def) {
      if(def && def.magic){
        // Longer workshop orders retain the six-colour deal and its initial RNG draw.
        if(def.fullPalette){r();return {set:magicTypes.slice(),extra:-1};}
        // Rotate the familiars around the moon and bean on five-colour boards.
        var magicSet=magicTypes.slice(0,5);
        magicSet[1+(def.rotation%4)]=magicTypes[5];
        return {set:magicSet,extra:-1};
      }
      // with the Nogurumiņi in (the user: they are the sweets): the gold candy, the fluffy monsters (including the new
      // icy sky-blue Frozen Pūkainītis 23!), and pink donut beside them, so all pieces pop cleanly by hue & silhouette
      if (PIECES.length > 20) {
        r();
        if (def && (def.devil || def.theme === 'devil') && PIECES.length > 22) {
          // Devil World: NEVER spawn fuzzy red monster (20) alongside the glossy red Devil (21)!
          // On Chili levels also swap out orange monster (19) for Spicy Chili (22) so all 6 silhouettes & hues pop cleanly.
          return { set: def.chili ? [17, 18, 22, 21, 14, 15] : [17, 18, 19, 21, 14, 15], extra: -1 };
        }
        var hasFz = PIECES.length > 23;
        var wantFz = hasFz && ((def && (def.frozen || def.theme === 'frozen' || def.theme === 'ice')) || ((lv || 99) >= 2 && ((lv % 2 === 0) || (lv % 5 === 1))));
        if ((lv || 99) < 13) {
          return { set: wantFz ? [17, 18, 19, 23, 15] : [17, 18, 19, 20, 15], extra: -1 };
        }
        return { set: wantFz ? [17, 18, 19, 20, 23, 15] : [17, 18, 19, 20, 14, 15], extra: -1 };
      }
      var pick = function (pool, n, used) { var out = []; pool = pool.slice(); while (out.length < n && pool.length) { var t = pool.splice((r() * pool.length) | 0, 1)[0]; if (!used[HUE[t]]) { used[HUE[t]] = 1; out.push(t); } } return out; };
      // the gold wrapped candy (the game's own sign) is in every game; the yellows step aside for it
      var used = { y: 1 }, drinks = pick([0, 1, 2, 5], 2, used), sweets = pick([11, 12, 13, 14, 15], 4, used);
      return { set: [17].concat(drinks, sweets.slice(0, 3)), extra: sweets[3] != null ? sweets[3] : -1 };
    }
    // The classic daily game uses only one of each pair. The seventh type joins later.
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
      5: ['Piektdiena', 'biežāk +2 gājieni', { gold: 3 }], 6: ['Sestdiena', 'brīvdiena: 25 gājieni', { moves: 25 }], 0: ['Svētdiena', 'brīvdiena: 25 gājieni', { moves: 25 }]
    };
    var CANDY_WEEK_KEY = 'minkaCandyWeekV1';
    function candy() {
      if (wins.candy) { front('candy'); return; }
      var today = rigaDay();
      try { candySounds(); } catch (_e) {}
      // Lazy-load syrup CSS + controller on demand (zero startup cost!)
      var cwReady = window.__mkCwReady || (window.__mkCwReady = Promise.all([
        new Promise(function (ok) {
          if (document.querySelector('link[href*="coffee-world.css"]')) { ok(); return; }
          var ln = document.createElement('link'); ln.rel = 'stylesheet'; ln.href = 'css/page/coffee-world.css?v=20261222kitK'; ln.onload = ok; ln.onerror = ok;
          document.head.appendChild(ln);
        }),
        new Promise(function (ok) {
          if (window.MinkaCoffeeWorld) { ok(); return; }
          var sc = document.createElement('script'); sc.src = 'js/page/coffee-world.js?v=20261222kitK'; sc.onload = ok; sc.onerror = ok;
          document.head.appendChild(sc);
        })
      ]));
      var rr0 = root.getBoundingClientRect();
      // SW: the panel stands at the board's side (the board takes the whole height), SIDE px wide
      // (wider with a taller board, up to 176 px: the panel grows with the board instead of leaving a gap)
      var sideFor = function (h) { return Math.round(Math.max(132, Math.min(176, h * 0.26))); }, SIDE = sideFor(rr0.height);
      // SW: no panels (the user: one game, not three windows): the moves, level, goal, points and buttons in one row
      // over the board, 1.2 cells high (card-layout.css). The board scales to fit the available space.
      var RAIL = 0, vertFor = function () { return false; }, VERT = false;
      // Every new calendar deal uses the same 10 by 7 grid, including in the simulator.
      // Level masks carve out holes. Legacy saves are widened on load.
      var NX = SW ? 10 : N, NY = N;
      // the game is as wide as the rating pill under it (the visible pill, not its row: the user), never wider than the box
      // All sizing helpers in a fit receive the same freshly measured DOMRect.
      // Read the mood pill just once, before writing the HUD's CSS variables.
      var measuredRect, measuredWidth;
      function gameW(r) {
        if (measuredRect !== r) {
          var host = root.closest('.mk-cl-game');
          var pill = host && !host.classList.contains('is-big') && host.querySelector('.mk-cl-moodrow > *');
          var pw = pill ? pill.getBoundingClientRect().width : 0;
          measuredRect = r;
          measuredWidth = Math.floor(pw > 100 && pw < r.width ? pw : r.width);
        }
        return measuredWidth;
      }
      // FRAME, FOOT: the room either side of the board and under it for its glossy frame + integrated 5-theme bottom toolbar
      var fwFor = function (r) { return Math.max(12, Math.min(20, Math.round(gameW(r) * 0.042))); }, frameFor = function (r) { return Math.round(fwFor(r) * 0.72 + 10); }, footFor = function (r) { return Math.round(fwFor(r) * 0.92 + (root.closest('.mk-cl-game') ? 44 : 8)); };
      // Large, over the whole middle (the user: no empty room at the board's sides): the HUD hangs under the picture, at both
      // sides of the page's own bar (card-layout.css, candy-game.css is-foothud); the board takes the picture's whole height
      // under a low strip for the window's three buttons (TOP_PAD)
      var TOP_PAD = 36, isBig = function () { return !!root.closest('.mk-cl-game.is-big'); };
      // the board: at most 600 px wide (the spec), under the HUD's own room: 56 + 12 px, under 520 px 52 + 12, under 300 px 46 + 12
      // the window (and so the HUD) is the box's whole width, as the rating row under it (the user); the board is as large
      // as the height leaves, centred, its gold edge 6 px round it
      var swWinW = function (bw, r) { var w0 = Math.max(bw + frameFor(r), gameW(r)); return r && r.width > 120 ? Math.min(Math.floor(r.width), w0) : w0; };
      var swCellTop = function (r) {
        var hud = function (bw) { var w2 = swWinW(bw, r) - 4; return w2 < 300 ? 58 : w2 < 520 ? 64 : 68; }, c = Math.min((gameW(r) - frameFor(r)) / NX, 600 / NX), k = 0;
        for (var h = 68; k < 3; k++) { var c2 = Math.min(c, (r.height - footFor(r) - h) / NY); if (hud(c2 * NX) === h) return c2; h = hud(c2 * NX); }   // (10: the window's 4 px and the gold edge's 6 under the board)
        return Math.min(c, (r.height - footFor(r) - 68) / NY);
      };
      // Where the HUD stands in the large box: as the user laid it out himself (2026-12-10, with tools/candy-hud-editor.js, in a
      // box of 942×342): the board the picture's whole height in the middle; at the left edge the moves, large, and the points
      // under them; at the right edge, under the window's three buttons, the helper and sound buttons and the level's card with
      // the player's name. All of it grows with the box's height (HUDK, 1 at 342 px). Without room at the sides for those two
      // columns (176 px each at HUDK 1), the HUD goes under the picture, at both sides of the page's bar.
      var FOOTHUD = false, SIDEHUD = false, TIGHT = false, HUDK = 1;
      var swCell = function (r) {
        FOOTHUD = SIDEHUD = TIGHT = false;
        var wide = !isBig() && gameW(r) >= 710 && r.height >= 300 && gameW(r) >= r.height * 1.8;
        if (!isBig() && !wide) return swCellTop(r);
        // (the two columns shrink before the board does: HUDK also by the room the full-height board leaves at its sides)
        var room = r.height - (isBig() && root.closest('.mk-cl-game') ? 46 : 0);
        var ch = (room - 30) / NY;
        HUDK = Math.max(wide ? .86 : .7, Math.min(1.7, room / 342, (gameW(r) - frameFor(r) - NX * Math.floor(ch)) / 2 / 176));
        var cw = (gameW(r) - frameFor(r) - 2 * 176 * HUDK) / NX;
        if (cw >= ch * (wide ? .82 : .85)) { SIDEHUD = true; var cs = Math.min(ch, cw); TIGHT = (gameW(r) - frameFor(r) - NX * Math.floor(cs)) / 2 < 96 + 80 * HUDK; return cs; }
        if(wide) return swCellTop(r);
        // The shared toolbar occupies the full footer on compact cards.
        if (root.closest('.mk-cl-game') && gameW(r)<800) return swCellTop(r);
        FOOTHUD = true; return Math.min((gameW(r) - frameFor(r)) / NX, (r.height - footFor(r) - TOP_PAD) / NY);
      };
      var hudClass = function () { var sc = w.el.querySelector('.sw-candy'); sc.classList.toggle('is-foothud', FOOTHUD); sc.classList.toggle('is-sidehud', SIDEHUD); sc.classList.toggle('is-tight', TIGHT); sc.style.setProperty('--k', HUDK.toFixed(3)); if (syrup) syrup.placeKing(); };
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
        + '<div class="sw-lvpill" title="Līmenis"><span class="sw-profile"><i class="sw-lvava" aria-hidden="true"></i><i class="sw-lvwho"></i></span><small>Līmenis</small><b class="sw-lvn">1</b></div>'
        + '<b class="pc98-lvl sw-title">Līmenis 1</b>'
        + '<div class="sw-path" aria-label="Līmeņi"></div>'
        + '<div class="sw-moves" title="Atlikušie gājieni"><svg class="sw-flower" viewBox="0 0 100 100" aria-hidden="true"><use href="#rg-flower"/></svg><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/><circle class="sw-ring" cx="50" cy="50" r="44"/></svg>'
        + '<span><b class="pc98-moves">' + MOVES + '</b><small>gājieni</small></span></div>'
        + '<div class="sw-prog" title="Punkti: trīs zvaigznes"><span><small>Punkti</small><b class="pc98-score">0</b><em class="sw-st">' + [0, 1, 2].map(function () { return '<i><svg viewBox="0 0 32 32" aria-hidden="true"><path fill="currentColor" d="M16 2 20.1 11.1 30 12.1 22.6 18.9 24.7 29 16 24 7.3 29 9.4 18.9 2 12.1 11.9 11.1Z"/></svg></i>'; }).join('') + '</em></span>'
        + '<div class="pc98-stars"><i class="pc98-sfill"></i><b data-s="0">★</b><b data-s="1">★</b><b data-s="2">★</b></div></div>'
        + '<div class="sw-goals"><div class="pc98-goal" title="Mērķis: savāc šīs"><i class="pc98-gico"></i><b class="pc98-gnum">0/0</b></div>'
        + '<div class="pc98-jelly" title="Želeja: saliec konfektes virs tās"><i class="pc98-jico"></i><b class="pc98-jnum">0</b></div>'
        + '<div class="sw-icechip" title="Ledus kubi: saliec konfektes blakus tiem"><i class="sw-iico"></i><b class="sw-inum">0</b></div></div>'
        + '<button type="button" class="sw-mapgo" title="Līmeņu karte"><img src="assets/candy/ui/ico-map.webp?v=4" alt=""><b>Karte</b></button>'   // (shown in the large view, under the level's card)
        + '<div class="sw-lstack">'
        + '<div class="sw-combo" data-state="low" title="Punkti, zvaigznes un Kombo (pilns Kombo dod ×2 un bumbu!)">'
        + '<div class="sw-score-top"><b class="sw-side-score">0</b><span class="sw-kchip"><i class="sw-kchip-fill"></i><em>⚡ Kombo</em></span></div>'
        + '<div class="sw-power-key" hidden></div>'
        + '<div class="sw-combo-body">'
        + '<div class="sw-combo-tube"><div class="sw-combo-track"><i class="sw-combo-fill"></i></div><div class="sw-combo-sparks" aria-hidden="true"><i></i><i></i><i></i><i></i></div></div>'
        + '<div class="sw-combo-pips" aria-hidden="true">' + [0, 1, 2].map(function (i) { return '<i data-st="' + i + '"><img src="assets/candy/ui/ico-star.webp?v=1" alt="★"></i>'; }).join('') + '</div>'
        + '</div></div>'
        + '<button type="button" class="sw-mascot" data-pose="sit" title="Talismans Velniņš" aria-label="Talismans Velniņš"><i class="sw-mascot-spr"></i><em class="sw-mascot-pop" aria-hidden="true"></em></button>'
        + '</div>'
        + '<div class="sw-rstack">'
        + '<button type="button" class="sw-live-lb" title="Rekordi" aria-label="Rekordi">'
        + '<img class="sw-lb-crown" src="assets/candy/ui/crown-gold.webp?v=3" alt="" aria-hidden="true">'
        + '<div class="sw-lb-head">Rekordi<small>Līmeņu un salu punkti</small></div>'
        + '<ol class="sw-lb-list"></ol>'
        + '<div class="sw-rchest-rib"><i class="sw-rchest-prog"></i><span>Balva: +50<img class="sw-rcoin" src="assets/candy/ui/ico-coin.webp?v=1" alt=""> +1<svg class="sw-rlolly" viewBox="0 0 24 24" aria-hidden="true"><use href="#rg-lolly"/></svg></span></div>'
        + '</button>'
        + '<div class="sw-rchest-box">'
        + '<div class="sw-rfloor">'
        + '<button type="button" class="sw-buddy" data-el="buddy" title="Palīgs uzlādējas ar katru gājienu" aria-label="Mošķītis-palīgs">'
        + '<span class="sw-buddy-stage"><img class="sw-buddy-img" src="assets/candy/ui/buddy-green.webp?v=2" alt=""><img class="sw-buddy-hat" alt="" hidden></span>'
        + '<span class="sw-buddy-bar"><i class="sw-buddy-fill"></i><em class="sw-buddy-num">0/12</em></span>'
        + '</button>'
        + '<button type="button" class="sw-rchest" data-state="closed" title="Izpildi līmeņa mērķi, lai saņemtu +50 monētas un +1 āmuriņu!">'
        + '<img class="sw-rchest-img" src="assets/candy/ui/chest-closed.webp?v=2" alt="Balvas lādīte">'
        + '<span class="sw-rchest-tag" hidden>ATVER!</span>'
        + '<span class="sw-rchest-burst" aria-hidden="true"></span>'
        + '</button></div></div>'
        + '</div>'
        + '<p class="sw-rank"></p><ol class="sw-top"></ol><p class="sw-streak" hidden></p>'
        + '<div class="sw-boost" hidden></div>'
        + '<div class="sw-btns"><button type="button" class="pc98-btn" data-c="new" hidden></button>'
        + '<button type="button" class="pc98-btn" data-c="boost" title="Palīgi" aria-label="Palīgi"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#rg-lolly"/></svg><em class="sw-badge"></em></button>'
        + '<button type="button" class="pc98-btn" data-c="table" title="Rekordi" aria-label="Rekordi"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#rg-stats"/></svg></button>'
        + '<button type="button" class="pc98-btn" data-c="snd" title="Skaņa" aria-label="Skaņa" aria-pressed="' + !sfxOff + '">' + sndIco() + '</button>'
        + '<button type="button" class="pc98-btn" data-c="who" title="Kas spēlē?" aria-label="Kas spēlē?"><i class="sw-ava"></i></button>'
        + '<button type="button" class="pc98-btn" data-c="help" hidden></button><button type="button" class="pc98-btn pc98-mbtn" data-c="music" hidden></button></div>'
        + '<div class="pc98-cstat" hidden>' + STAT + '</div></aside>'
        + '<div class="pc98-well"><canvas class="pc98-board" width="' + size + '" height="' + sizeH + '"></canvas></div>'
        + '<div class="sw-mini-strip" aria-hidden="false"><div class="sw-mini-combo" data-state="low" title="Kombo mērītājs"><i>⚡</i><span class="sw-mc-track"><b class="sw-mc-fill"></b></span><em class="sw-mc-lbl">KOMBO</em></div><button type="button" class="sw-mini-chest" data-state="closed" title="Balvas lādīte"><img src="assets/candy/ui/chest-closed.webp?v=2" alt="Balva"></button></div></div>',
        SW ? swWinW(size, rr0) : size + 4, 0, 0)
      : win('candy', 'Konfektes 98', 'candy',
        '<div class="pc98-candy"><div class="pc98-cbar"><span>' + (opts.endless ? '<em class="pc98-lvl" style="font-style:normal">Līmenis 1</em>' : 'Punkti') + ' <b class="pc98-score">0</b></span><span>Gājieni <b class="pc98-moves">' + MOVES + '</b></span>'
        + '<span class="pc98-goal" title="Dienas mērķis"><i class="pc98-gico"></i><b class="pc98-gnum">0/0</b></span><span class="pc98-jelly" title="Želeja"><i class="pc98-jico"></i><b class="pc98-jnum">0</b></span></div>'
        + '<div class="pc98-stars"><i class="pc98-sfill"></i><b data-s="0">★</b><b data-s="1">★</b><b data-s="2">★</b></div>'
        + '<div class="pc98-well"><canvas class="pc98-board" width="' + size + '" height="' + sizeH + '"></canvas></div>'
        + '<div class="pc98-cfoot">' + BTNS + '</div><div class="pc98-cstat">' + STAT + '</div></div>',
        size + 34, Math.max(100, (rr0.width - size - 34) / 2), Math.max(6, (rr0.height - size - 216) / 2));
      if (SW && !document.getElementById('rg-arcade')) document.body.insertAdjacentHTML('afterbegin', '<svg id="rg-arcade" width="0" height="0" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true"><defs><linearGradient id=\'rg-aqua\' x2=\'.2\' y2=\'1\' gradientUnits=\'objectBoundingBox\'><stop stop-color=\'#B9FFF4\'/><stop offset=\'.31\' stop-color=\'#39E1E5\'/><stop offset=\'1\' stop-color=\'#068CB9\'/></linearGradient><linearGradient id=\'rg-pink\' x2=\'.2\' y2=\'1\' gradientUnits=\'objectBoundingBox\'><stop stop-color=\'#FFCCF0\'/><stop offset=\'.34\' stop-color=\'#FF69C3\'/><stop offset=\'1\' stop-color=\'#DA247C\'/></linearGradient><linearGradient id=\'rg-gold\' x2=\'.2\' y2=\'1\' gradientUnits=\'objectBoundingBox\'><stop stop-color=\'#FFF4AE\'/><stop offset=\'.42\' stop-color=\'#FFD55B\'/><stop offset=\'1\' stop-color=\'#EFA531\'/></linearGradient><linearGradient id=\'rg-plum\' x2=\'.2\' y2=\'1\' gradientUnits=\'objectBoundingBox\'><stop stop-color=\'#5835A1\'/><stop offset=\'1\' stop-color=\'#26134C\'/></linearGradient><pattern id=\'rg-dither\' width=\'4\' height=\'4\' patternUnits=\'userSpaceOnUse\'><path d=\'M0 0h1v1H0zM2 2h1v1H2z\' fill=\'currentColor\' opacity=\'.25\'/></pattern><symbol id=\'rg-flower\' viewBox=\'0 0 100 100\'><path d=\'M50 5C60 5 64 15 70 18C78 20 88 16 93 25C98 34 91 41 92 47C92 54 100 61 94 70C89 79 80 75 73 80C66 85 65 95 55 96C45 97 41 89 34 86C27 82 16 86 10 78C4 69 11 62 10 54C9 47 1 42 6 33C11 24 21 27 28 23C35 19 39 5 50 5Z\' fill=\'url(#rg-aqua)\' stroke=\'#AFFCF2\' stroke-width=\'2\'/><path d=\'M17 34C22 28 31 32 39 23C43 17 47 13 51 13\' fill=\'none\' stroke=\'#DAFFF9\' stroke-width=\'2.5\' stroke-linecap=\'round\' opacity=\'.85\'/></symbol><symbol id=\'rg-star\' viewBox=\'0 0 32 32\'><path d=\'M16 2 20.1 11.1 30 12.1 22.6 18.9 24.7 29 16 24 7.3 29 9.4 18.9 2 12.1 11.9 11.1Z\' fill=\'currentColor\' stroke=\'#8D5420\' stroke-width=\'1.5\' stroke-linejoin=\'round\'/></symbol><symbol id=\'rg-restart\' viewBox=\'0 0 24 24\'><path d=\'M20 4v6h-6M20 10A8 8 0 1 0 20 15\' fill=\'none\' stroke=\'currentColor\' stroke-width=\'2.7\' stroke-linecap=\'round\' stroke-linejoin=\'round\'/></symbol><symbol id=\'rg-stats\' viewBox=\'0 0 24 24\'><path d=\'M3 20h18\' fill=\'none\' stroke=\'currentColor\' stroke-width=\'2\' stroke-linecap=\'round\'/><rect x=\'4\' y=\'11\' width=\'4\' height=\'7\' rx=\'1\' fill=\'currentColor\'/><rect x=\'10\' y=\'3\' width=\'4\' height=\'15\' rx=\'1\' fill=\'currentColor\'/><rect x=\'16\' y=\'8\' width=\'4\' height=\'10\' rx=\'1\' fill=\'currentColor\'/></symbol><symbol id=\'rg-lolly\' viewBox=\'0 0 24 24\'><path d=\'M12 15.5v7\' stroke=\'#2bbfae\' stroke-width=\'2.6\' stroke-linecap=\'round\'/><circle cx=\'12\' cy=\'9\' r=\'7.4\' fill=\'#ff4f93\' stroke=\'#c2306a\' stroke-width=\'1\'/><path d=\'M12 9.2a1.4 1.4 0 0 1-1.4-1.4 2.6 2.6 0 0 1 2.8-2.6 3.9 3.9 0 0 1 3.7 4.1 5.2 5.2 0 0 1-5.4 5 6.4 6.4 0 0 1-6.2-6.6\' fill=\'none\' stroke=\'#fff\' stroke-width=\'1.7\' stroke-linecap=\'round\'/></symbol><symbol id=\'rg-xray\' viewBox=\'0 0 24 24\'><rect x=\'3\' y=\'7\' width=\'18\' height=\'10\' rx=\'5\' fill=\'currentColor\'/><path d=\'M7 7l-2 10M11 7l-2 10M15 7l-2 10M19 7l-2 10\' stroke=\'#fff\' stroke-opacity=\'.6\' stroke-width=\'1.6\'/></symbol><symbol id=\'rg-hand\' viewBox=\'0 0 24 24\'><path d=\'M8 11V5a1.5 1.5 0 0 1 3 0v5V3.5a1.5 1.5 0 0 1 3 0V10V5a1.5 1.5 0 0 1 3 0v6.5V8a1.5 1.5 0 0 1 3 0v6c0 4.4-3 8-7.5 8-3 0-4.6-1.4-6.2-3.6L3.6 14.2a1.6 1.6 0 0 1 2.6-1.9Z\' fill=\'currentColor\'/></symbol><symbol id=\'rg-spark\' viewBox=\'0 0 24 24\'><path d=\'M9 2h6v7h7v6h-7v7H9v-7H2V9h7Z\' fill=\'currentColor\'/></symbol><symbol id=\'rg-twinkle\' viewBox=\'0 0 40 40\'><path d=\'M20 0Q22 17 40 20Q22 23 20 40Q18 23 0 20Q18 17 20 0Z\' fill=\'currentColor\'/></symbol></defs></svg>');   // the RG Match-3 spec's own symbols (RG-Match3-SVG-preview.svg), once
      if (SW) { w.el.classList.add('sw-win'); w.el.style.setProperty('--sw-side', (SIDE - 10) + 'px'); w.el.querySelector('.sw-candy').classList.add('sw-hud'); hudClass(); w.el.style.setProperty('--sw-cell', CELL + 'px'); w.el.style.setProperty('--sw-n', NX); w.el.style.setProperty('--sw-fw', fwFor(rr0) + 'px'); }
      // SW: the box the game sits in grows with the walls making room: the board is laid out again for it
      // (the cells are counted in CELL, so nothing else moves)
      if (SW) w.refit = function () {
        resetFlights();
        var rr = root.getBoundingClientRect(); if (!rr.height) return;
        var fw = fwFor(rr);
        SIDE = sideFor(rr.height); w.el.style.setProperty('--sw-side', (SIDE - 10) + 'px'); w.el.style.setProperty('--sw-fw', fw + 'px');
        var c2 = cellFor(rr);
        var room = islandId >= workshopId && !SIM;
        var wideRoom = room && rr.width >= 670 && rr.width >= rr.height * 1.35;
        w.el.querySelector('.sw-candy').classList.toggle('has-room-side', wideRoom);
        if (!room) w.el.style.removeProperty('--room-top');
        if (room) {
          // Keep the normal HUD. Reserve the right part of a wide window or the foot of a small one for the moving room.
          SIDEHUD=wideRoom;FOOTHUD=false;
          if(!wideRoom)c2=swCellTop(rr);
          if(wideRoom){
            TIGHT=true;
            HUDK=Math.min(rr.height/385,rr.width*.12/140,1.45);
          }
          var head=Math.round(Math.max(46,Math.min(74,rr.height*.12)));
          w.el.style.setProperty('--room-top',head+'px');
          var maxW=wideRoom?rr.width*.50-22:rr.width-frameFor(rr);
          // On a compact card the combo and chest flank the actors in one footer.
          var stageH=Math.max(62,Math.min(116,rr.height*(islandId===magicId?.20:.23)));
          var maxH=wideRoom?rr.height*.83-head-28:rr.height-(gameW(rr)<300?66:gameW(rr)<520?72:76)-stageH;
          if(wideRoom && islandId===magicId){
            // Leave room for the header and the three-star tray.
            maxH=rr.height-Math.max(head,Math.ceil(rr.height*.15)+3)-76;
          }
          c2=Math.max(18,Math.floor(Math.min(wideRoom?Infinity:c2,maxW/NX,maxH/NY)));
        }
        hudClass(); if (c2 === CELL && size === NX * CELL && sizeH === NY * CELL) { w.el.style.width = swWinW(size, rr) + 'px'; return; }   // the box may have settled wider: the window follows it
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
      var hoverScales = new Map();
      var syrup = null, spotlight = null;
      if (SW && !SIM && !RM) {
        import('./candy-impact.js?v=20261222kitK').then(function(m){
          spotlight = new m.CandyImpact();
        }).catch(function(){ /* Offline: keep the original wave and particles. */ });
      }
      var G = {}, anim = [], fx = { parts: [], floats: [], beams: [], rings: [], bubbles: [], blooms: [], pix: [], chunks: [], cracks: [], fly: [], stamp: null, flash: 0, shake: 0, word: null, stopUntil: 0 }, raf = 0, busy = false, sel = null, drag = null, hov = null;
      // Soda Saga visual state & world themes (kept outside G so colleague saves & PRNG stay 100% deterministic)
      var sodaVis = 0, sodaWave = 0, sodaBubs = [], curTheme = 'classic';
      // 3-Zone Interactive Sidebar state: Combo Meter, Reactive Red Devil Mascot, Live Colleagues Rekordi & Rewards Chest
      var COMBO_MAX = 6, comboVal = 0, comboX2 = 0, comboLastAt = 0;
      var mascotPose = 'sit', mascotTimer = 0, mascotBlinkT = 0;
      var liveLbSig = '';
      function isHardLevel(n) { return n >= 10 && n % 5 === 0 && !isBossLevel(n); }
      function petNeed(pet, flv) { return pet.needBase - Math.min(4, Math.max(0, flv - 1)); }
      function petHatObj(petId, mm) {
        var hatId = mm && mm.petHat && mm.petHat[petId];
        if (!hatId) return null;
        return PET_HATS.filter(function (h) { return h.id === hatId; })[0] || null;
      }
      function getActivePet() {
        var mm = metaLoad(), pid = mm.activePet || 'green';
        var pet = VILLAGE_PETS.filter(function (vp) { return vp.id === pid; })[0] || VILLAGE_PETS[0];
        var flv = (mm.fed && mm.fed[pet.id] ? mm.fed[pet.id] : 0) + 1;
        var need = petNeed(pet, flv);
        var hat = petHatObj(pet.id, mm);
        return { pet: pet, flv: flv, need: need, hat: hat };
      }
      function buddyHintText(bp, rem) {
        var effect = bp.pet.power === 'fire' && !G.bossHp ? 'Svītrainā' : bp.pet.pLabel;
        return rem ? effect + ' pēc ' + rem + (rem === 1 ? ' gājiena' : ' gājieniem') : 'Palīgs gatavs!';
      }
      var buddyJoyT = 0, buddyJoyOn = false, buddyPending = false;
      function syncBuddy(popFire) {
        if (syrup) return;
        if (!SW || SIM) return;
        var box = w.el.querySelector('[data-el="buddy"]'); if (!box) return;
        var bp = getActivePet();
        var img = box.querySelector('.sw-buddy-img'), hatEl = box.querySelector('.sw-buddy-hat');
        var fill = box.querySelector('.sw-buddy-fill'), num = box.querySelector('.sw-buddy-num');
        if (popFire) {
          buddyJoyOn = true;
          clearTimeout(buddyJoyT);
          buddyJoyT = setTimeout(function () {
            buddyJoyOn = false;
            if (img && box.isConnected) img.src = getActivePet().pet.img;
          }, 1150);
          box.classList.remove('is-fire'); void box.offsetWidth; box.classList.add('is-fire');
          setTimeout(function () { if (box) box.classList.remove('is-fire'); }, 760);
        }
        var wantSrc = (buddyJoyOn && bp.pet.joy) ? bp.pet.joy : bp.pet.img;
        if (img && img.getAttribute('src') !== wantSrc) img.src = wantSrc;
        if (hatEl) {
          if (bp.hat) { hatEl.src = bp.hat.img; hatEl.dataset.h = bp.hat.id; hatEl.hidden = false; }
          else hatEl.hidden = true;
        }
        var buddyCharge = G.buddyId === bp.pet.id ? G.buddyMoves || 0 : 0;
        var pct = Math.min(100, Math.round(buddyCharge / bp.need * 100));
        if (fill) fill.style.width = pct + '%';
        if (num) num.textContent = Math.min(buddyCharge, bp.need) + '/' + bp.need;
        box.title = bp.pet.name + ' — ' + buddyHintText(bp, Math.max(0, bp.need - buddyCharge));
        box.setAttribute('aria-label', box.title);
      }
      function fireBuddyPower(done) {
        if (!SW || SIM || G.over || !G.board || !G.board.length) return false;
        var bp = getActivePet(), pwr = bp.pet.power;
        sfxSide('buddy'); syncBuddy(true);
        var plain = [], obs = [];
        for (var ry = 0; ry < NY; ry++) for (var rx = 0; rx < NX; rx++) {
          var c = G.board[ry][rx];
          if (!c || c.t === HOLE) continue;
          if (c.t >= 0 && !c.s && !c.lock && !c.glaze && !c.timer && !c.bottle) plain.push([rx, ry]);
          if (c.t === ICE || c.t === CHOC || c.lock || c.glaze || (G.jelly && G.jelly[ry] && G.jelly[ry][rx] > 0)) obs.push([rx, ry]);
        }
        var pickFrom = function (arr) { return arr.length ? arr.splice((Math.random() * arr.length) | 0, 1)[0] : null; };
        if (pwr === 'smart' && obs.length) {
          var hits = 0, needFall = false;
          var q = pickFrom(obs);
          if (q) {
            var oc = G.board[q[1]][q[0]];
            if (oc) {
              if (oc.t === ICE) { oc.ice = Math.max(0, (oc.ice || 1) - 1); iceCrack(q[0], q[1], !oc.ice); if (!oc.ice) { G.board[q[1]][q[0]] = null; G.iceLeft = Math.max(0, G.iceLeft - 1); needFall = true; } }
              else if (oc.t === CHOC) { G.chocHit = true; chocBreak(q[0], q[1]); G.board[q[1]][q[0]] = null; G.chocLeft = Math.max(0, G.chocLeft - 1); needFall = true; }
              else if (oc.lock) { oc.lock = false; lockBreak(q[0], q[1]); G.lockLeft = Math.max(0, G.lockLeft - 1); }
              else if (oc.glaze) { oc.glaze = Math.max(0, oc.glaze - 1); glazeBreak(q[0], q[1]); if (!oc.glaze) G.glazeLeft = Math.max(0, G.glazeLeft - 1); }
              else if (G.jelly[q[1]][q[0]] > 0) {
                G.jelly[q[1]][q[0]]--;
                if (!G.jelly[q[1]][q[0]]) G.jellyLeft = Math.max(0, G.jellyLeft - 1);
                if (G.jCrack) G.jCrack[q[1]][q[0]] = G.jelly[q[1]][q[0]] ? 1 : 0;
                burst(q[0], q[1], '#7cf4ff', 10);
              }
              hits++;
            }
          }
          if (hits) {
            floatText(q[0], q[1], 'SITIENS PA ŠĶĒRSLI!', '#7cf4ff', 1.3);
            paintBar();
            if (needFall) { fall(done || function () { resolve(null); }); return true; }
            kick();
            return false;
          }
        }
        var tgt = pickFrom(plain);
        if (tgt) {
          var cell = G.board[tgt[1]][tgt[0]];
          cell.s = pwr === 'wrap' ? 'w' : (Math.random() < 0.5 ? 'h' : 'v');
          cell.k = 1.55;
          tween(260, function (k) { cell.k = 1 + 0.55 * (1 - backOut(k)); }, null);
          fx.beams.push({ kind: 'row', i: tgt[1], life: 0.9, soft: 1 });
          burst(tgt[0], tgt[1], '#ffe468', 16);
          floatText(tgt[0], tgt[1], pwr === 'wrap' ? '3×3 bumba!' : pwr === 'fire' && G.bossHp > 0 ? 'Svītrainā un −10 bosam!' : 'Svītrainā konfekte!', '#ffe468', 1.35);
          if (pwr === 'fire' && G.bossHp > 0) { G.bossHp = Math.max(0, G.bossHp - 10); paintBar(); }
          kick();
        }
        return false;
      }
      // Count only accepted swaps. Cascades, free tools and the helper's own effects
      // never advance the meter. G is saved at rest, including the selected pet's progress.
      function chargeBuddy() {
        if (syrup) return;
        if (!SW || SIM || G.over || G.rushing) return;
        var bp = getActivePet();
        G.buddyMoves = G.buddyId === bp.pet.id ? (G.buddyMoves || 0) + 1 : 1;
        G.buddyId = bp.pet.id;
        buddyPending = G.buddyMoves >= bp.need;
        syncBuddy(false);
      }
      function changeBuddy(mm, id) {
        if (mm.activePet !== id) {
          G.buddyMoves = 0;
          buddyPending = false;
          mm.activePet = id;
          metaSave(mm);
        }
      }
      function buddySheet(returnToIntro) {
        if (!SW || SIM) return;
        var mm = metaLoad(), nowLv = Math.max(1, levelsBest().level || G.level || 1);
        var actId = mm.activePet || 'green';
        var cards = VILLAGE_PETS.map(function (vp) {
          var unlocked = nowLv >= vp.unlock, flv = (mm.fed && mm.fed[vp.id] ? mm.fed[vp.id] : 0) + 1;
          var needC = petNeed(vp, flv);
          var isAct = unlocked && actId === vp.id;
          var hObj = petHatObj(vp.id, mm);
          return '<div class="sw-bp-card' + (isAct ? ' is-active' : '') + (unlocked ? '' : ' is-lock') + '">'
            + '<div class="sw-bp-top">'
            + '<span class="sw-bp-stage"><img class="sw-bp-pet" src="' + (isAct && vp.joy ? vp.joy : vp.img) + '" alt="">'
            + (hObj ? '<img class="sw-bp-hat" data-h="' + hObj.id + '" src="' + hObj.img + '" alt="">' : '')
            + '</span>'
            + '<div class="sw-bp-meta"><b>' + vp.name + '</b>'
            + '<span class="sw-vhearts">' + (unlocked ? ('♥'.repeat(flv) + '<span>' + '♡'.repeat(5 - flv) + '</span>') : ('No ' + vp.unlock + '. līmeņa')) + '</span></div>'
            + '</div>'
            + '<div class="sw-bp-eq">'
            + '<span class="sw-bp-chip"><b>Ik pēc ' + needC + ' gājieniem</b></span>'
            + '<i class="sw-bp-arr">➜</i>'
            + '<span class="sw-bp-chip is-out"><img src="' + vp.pIco + '" alt=""><b>' + vp.pLabel + '</b></span>'
            + '</div>'
            + '<p class="sw-bp-desc">' + vp.role + '</p>'
            + (unlocked
              ? '<button type="button" class="sw-vbtn sw-bp-pick' + (isAct ? ' is-on' : '') + '" data-x="bpick:' + vp.id + '"' + (isAct ? ' disabled' : '') + '>' + (isAct ? 'Aktīvs ✓' : 'Izvēlēties') + '</button>'
              : '<span class="sw-bp-lock"><img src="assets/candy/d/lock.webp?v=1" alt="">' + vp.unlock + '. līmenī</span>')
            + '</div>';
        }).join('');
        var html = '<div class="sw-winbox sw-bp-box">'
          + '<button type="button" class="sw-bp-close" data-x="close" aria-label="Aizvērt">✕</button>'
          + '<div class="sw-wb-ribbon is-title"><img class="sw-wb-crown" src="assets/candy/ui/crown-gold.webp?v=3" alt="" aria-hidden="true"><b>IZVĒLIES PALĪGU</b></div>'
          + '<div class="sw-bp-how">Palīdz tikai izvēlētais palīgs. Mainot palīgu, uzlāde sākas no jauna.</div>'
          + '<div class="sw-bp-grid">' + cards + '</div>'
          + '<div class="sw-row2 sw-wb-acts">'
          + '<button type="button" class="sw-wb-map" data-x="village"><img src="assets/candy/ui/ico-house.webp?v=4" alt=""><span>Ciemats</span></button>'
          + '<button type="button" class="sw-go sw-wb-next" data-x="close">' + (returnToIntro ? 'Atpakaļ' : 'Turpināt') + '</button>'
          + '</div></div>';
        var oBp = sheet(html, function (x) {
          if (x && x.indexOf('bpick:') === 0) {
            var pid = x.slice(6), m2 = metaLoad();
            changeBuddy(m2, pid); syncBuddy(true); sfxSide('buddy');
            buddySheet(returnToIntro);
            return;
          }
          if (x === 'village') { mapSheet('village'); return; }
          if (returnToIntro) swIntro();
        });
        if (oBp) { var cBp = oBp.querySelector('.sw-card'); if (cBp) cBp.classList.add('is-win', 'is-buddy-pick'); }
      }
      function setMascot(pose, holdMs, popText) {
        if (!SW || SIM) return;
        if (syrup) popText = '';
        var elM = w.el.querySelector('.sw-mascot'); if (!elM) return;
        mascotPose = pose || 'sit';
        elM.dataset.pose = pose === 'poke' ? 'idle' : mascotPose;
        // Zero-reflow animation restart via data-anim flip (avoids forced layout flush mid-explosion!)
        if (pose === 'happy' || pose === 'wave') elM.dataset.anim = elM.dataset.anim === 'ha' ? 'hb' : 'ha';
        else if (pose === 'poke') elM.dataset.anim = elM.dataset.anim === 'pa' ? 'pb' : 'pa';
        else delete elM.dataset.anim;
        var pop = elM.querySelector('.sw-mascot-pop');
        if (pop) {
          if (popText) { pop.textContent = popText; pop.dataset.on = pop.dataset.on === 'a' ? 'b' : 'a'; }
          else delete pop.dataset.on;
        }
        clearTimeout(mascotTimer);
        if (holdMs > 0) mascotTimer = setTimeout(function () { if (wins.candy && !G.over) setMascot(comboX2 > 0 ? 'wave' : 'sit', 0); }, holdMs);
      }
      function paintSideGauge() {
        if (!SW || SIM) return;
        var box = w.el.querySelector('.sw-combo'); if (!box) return;
        var scEl = box.querySelector('.sw-side-score');
        if (scEl) {
          var value=fmtScore(G.score || 0);
          if (scEl.textContent!==value) {
            scEl.textContent=value;
            if (G.score>0 && busy) accent(scEl,1.08);
          }
          scEl.classList.toggle('is-long',value.length>5);
        }
        var sAt = (G.def && G.starAt && G.starAt[2]) ? G.starAt : [1500, 3000, 5000];
        var maxS = Math.max(1, sAt[2]);
        var spct = Math.max(0, Math.min(100, ((G.score || 0) / maxS) * 100));
        var fill = box.querySelector('.sw-combo-fill'); if (fill) fill.style.height = spct.toFixed(1) + '%';
        var pips = box.querySelectorAll('.sw-combo-pips i');
        if(workshop && workshop.magic)w.el.querySelectorAll('.sw-magic-deck i').forEach(function(star,i){
          star.classList.toggle('on',G.score>=sAt[i]);
        });
        for (var i = 0; i < pips.length; i++) pips[i].classList.toggle('on', (G.score || 0) >= sAt[i]);
      }
      function paintCombo() {
        if (!SW || SIM) return;
        var box = w.el.querySelector('.sw-combo');
        var pct = Math.max(0, Math.min(100, (comboX2 > 0 ? 1 : comboVal / COMBO_MAX) * 100));
        var st = comboX2 > 0 || comboVal >= COMBO_MAX ? 'full' : comboVal >= COMBO_MAX * 0.5 ? 'mid' : 'low';
        if (box) {
          if(box.dataset.state!==st)box.dataset.state=st;
          var kf = box.querySelector('.sw-kchip-fill'); if (kf) kf.style.width = pct.toFixed(1) + '%';
          var ke = box.querySelector('.sw-kchip em'); if (ke) {var label=comboX2>0?'⚡ Kombo ×2 ('+comboX2+')':'⚡ Kombo'; if(ke.textContent!==label)ke.textContent=label;}
        }
        paintSideGauge();
        var mc = w.el.querySelector('.sw-mini-combo');
        if (mc) {
          if(mc.dataset.state!==st)mc.dataset.state=st;
          var mf = mc.querySelector('.sw-mc-fill'); if (mf) mf.style.width = pct.toFixed(1) + '%';
          var ml = mc.querySelector('.sw-mc-lbl'); if (ml) {var short=comboX2>0?'×2 ('+comboX2+')':'KOMBO'; if(ml.textContent!==short)ml.textContent=short;}
        }
      }
      function spawnComboBomb() {
        var plain = [];
        for (var y = 0; y < NY; y++) for (var x = 0; x < NX; x++) {
          var c = G.board[y] && G.board[y][x];
          if (c && c.t >= 0 && !c.s && !c.lock && !c.glaze && !c.timer && !c.bottle) plain.push([x, y]);
        }
        if (!plain.length) return;
        var pick = plain[(Math.random() * plain.length) | 0], pc = G.board[pick[1]][pick[0]];
        if (Math.random() < 0.35) { pc.t = -1; pc.s = ''; } else { pc.s = 'w'; }
        pc.k = 1.55;
        tween(240, function (k) { pc.k = 1 + 0.55 * (1 - backOut(k)); }, null);
        burst(pick[0], pick[1], '#ffe066', 12, 0.55);
        floatText(pick[0], Math.max(0.5, pick[1] - 0.35), 'SUPER KOMBO ×2!', '#ffe066', 1.35);
      }
      function addCombo(delta,soft) {
        if (!SW || SIM || G.over || G.rushing) return;
        comboLastAt = performance.now();
        if (delta < 0) {
          if (comboX2 > 0) return;
          comboVal = Math.max(0, comboVal + delta);
          paintCombo();
          return;
        }
        if (comboX2 > 0) { paintCombo(); return; }
        comboVal = Math.min(COMBO_MAX, comboVal + delta);
        if (!soft) sfxSide('combo', comboVal);
        if (comboVal >= COMBO_MAX) {
          comboX2 = 3;
          sfxSide('super');
          spawnComboBomb();
          setMascot('wave', 2200, 'SUPER ×2!');
        }
        paintCombo();
      }
      function fmtScore(n) { return String(Math.max(0, Math.round(n || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0'); }
      // This panel and the full table use the same completed plays, never the unfinished board.
      function paintLiveLb() {
        if (!SW || SIM) return;
        var list = w.el.querySelector('.sw-lb-list'); if (!list) return;
        var rows = (syrup ? window.MinkaCoffeeWorld.getLeaderboard() : boardCache || []).slice(0,3);
        var sig = JSON.stringify([player, rows]);
        if (sig === liveLbSig) return;
        liveLbSig = sig;
        list.innerHTML = rows.map(function (r, idx) {
          var parts = shortName(r.name).split(/\s+/), label = parts[0];
          if (parts[1] && rows.some(function (other) { return other !== r && shortName(other.name).split(/\s+/)[0] === parts[0]; })) label += " " + parts[1].charAt(0) + ".";
          var points = fmtScore(r.points);
          return '<li class="sw-lb-row' + (r.name === player ? ' is-me' : '') + '">'
            + '<i class="sw-lb-med" data-r="' + idx + '" aria-hidden="true"></i>'
            + '<span class="sw-lb-name" title="' + esc(shortName(r.name)) + '">' + esc(label) + '</span>'
            + '<b class="sw-lb-pts" style="--score-width:' + (.64 * points.length) + '">' + points + '</b></li>';
        }).join('') || '<li class="sw-lb-empty">Vēl nav rezultātu</li>';
      }
      function syncChest() {
        if (!SW || SIM) return;
        var met = G.def ? levelMet() : (G.score >= (G.lvNeed || 1500));
        var ready = !syrup && !G.chestClaimed && (met || (G.stars >= 3 && G.score > 0));
        var st = G.chestClaimed ? 'open' : ready ? 'ready' : 'closed';
        var srcImg = st === 'open' ? 'assets/candy/ui/chest-open.webp?v=2' : 'assets/candy/ui/chest-closed.webp?v=2';
        var ttl = st === 'open' ? 'Balva saņemta (+50 monētas, +1 āmuriņš)!' : st === 'ready' ? 'Spied, lai atvērtu: +50 monētas un +1 āmuriņš!' : 'Izpildi līmeņa mērķi → +50 monētas un +1 āmuriņš!';
        // Update chest goal progress bar on the Balva ribbon
        var progPct = G.chestClaimed || ready ? 100 : 0;
        if (!progPct && G.def && G.def.goals && G.def.goals.length) {
          var sumP = 0;
          G.def.goals.forEach(function (gk) { var fr = goalFrac(gk); sumP += fr ? (fr[0] / Math.max(1, fr[1])) : (leftOf(gk) <= 0 ? 1 : 0); });
          progPct = Math.max(0, Math.min(100, Math.round((sumP / G.def.goals.length) * 100)));
        }
        var pBar = w.el.querySelector('.sw-rchest-prog');
        if (pBar) pBar.style.width = progPct + '%';
        var ribTxt = w.el.querySelector('.sw-rchest-rib span');
        if (syrup) {
          ttl = G.chestClaimed ? 'Balva saņemta' : syrupPrize();
          if (ribTxt && ribTxt.dataset.reward !== ttl) {
            ribTxt.dataset.reward = ttl;
            ribTxt.innerHTML = G.chestClaimed ? 'Saņemts ✓' : 'Balva +' + (G.level % 5 ? 5 : 15) + '<img class="sw-rcoin" src="assets/candy/syrup/drop.webp" alt="pilieni">' + (G.level % 5 ? '' : ' +1<img class="sw-rcoin" src="assets/candy/syrup/cup.webp" alt="kauss">');
          }
        } else if (ribTxt) {
          delete ribTxt.dataset.reward;
          ribTxt.innerHTML = st === 'open' ? 'Saņemts ✓' : 'Balva: +50<img class="sw-rcoin" src="assets/candy/ui/ico-coin.webp?v=1" alt=""> +1<svg class="sw-rlolly" viewBox="0 0 24 24" aria-hidden="true"><use href="#rg-lolly"/></svg>';
        }
        var btn = w.el.querySelector('.sw-rchest');
        if (btn) btn.title = ttl;
        if (btn && btn.dataset.state !== st) {
          btn.dataset.state = st;
          var imgEl = btn.querySelector('.sw-rchest-img'), tag = btn.querySelector('.sw-rchest-tag');
          if (imgEl) imgEl.src = srcImg;
          if (tag) tag.hidden = st !== 'ready';
        }
        var mbtn = w.el.querySelector('.sw-mini-chest');
        if (mbtn) mbtn.title = ttl;
        if (mbtn && mbtn.dataset.state !== st) {
          mbtn.dataset.state = st;
          var mi = mbtn.querySelector('img'); if (mi) mi.src = srcImg;
        }
      }
      function syrupPrize() {
        return G.level % 5 ? 'Uzvari un saņem 5 pilienus' : 'Uzvari un saņem 15 pilienus un kausu';
      }
      function claimChest(auto) {
        if (syrup) {
          if (!auto && !G.over) sagaToast(w.el.querySelector('.sw-candy.sw-hud'), syrupPrize());
          return false;
        }
        if (!SW || SIM || G.chestClaimed) return false;
        var met = G.def ? levelMet() : (G.score >= (G.lvNeed || 1500));
        var ready = auto || met || (G.stars >= 3 && G.score > 0);
        var btn = w.el.querySelector('.sw-rchest');
        if (!ready) {
          [btn, w.el.querySelector('.sw-mini-chest')].forEach(function (b0) {
            if (!b0) return;
            b0.classList.remove('is-shake'); void b0.offsetWidth; b0.classList.add('is-shake');
          });
          var ribEl = w.el.querySelector('.sw-rchest-rib'), ribSp = ribEl && ribEl.querySelector('span');
          if (ribEl && ribSp) {
            clearTimeout(ribEl._wt);
            ribEl.classList.add('is-warn');
            ribSp.textContent = 'Izpildi līmeņa mērķi!';
            ribEl._wt = setTimeout(function () {
              ribEl.classList.remove('is-warn');
              syncChest();
            }, 1450);
          }
          snd('no');
          return false;
        }
        G.chestClaimed = true;
        var mm = metaLoad(); mm.coins = (mm.coins || 0) + 50; metaSave(mm);
        var b = boosts(); b.hammer = Math.min(5, (b.hammer || 0) + 1); saveBoosts(b);
        syncChest();
        sfxSide('chest');
        setMascot('happy', 1900, 'BALVA!');
        if (btn) {
          var br = btn.querySelector('.sw-rchest-burst');
          if (br) {
            br.innerHTML = '<b class="sw-rchest-msg">+50 🪙 +1 🔨</b><i>★</i><i>★</i><i>★</i><i>●</i><i>●</i><i>★</i>';
            br.classList.remove('is-go'); void br.offsetWidth; br.classList.add('is-go');
          }
        }
        return true;
      }
      function resetSidebar() {
        comboVal = 0; comboX2 = 0; comboLastAt = performance.now();
        G.chestClaimed = !!G.chestClaimed;
        liveLbSig = '';
        paintCombo(); paintLiveLb(); syncChest();
        setMascot('wave', 1400);
      }
      var THEME_PAL = {
        classic: { bg0: '#5e1639', bg1: '#541433', bg2: '#4a102e', a1: 'rgba(255, 170, 190, 0.20)', a0: 'rgba(255, 150, 180, 0.13)', f0: '#FFB8E0', f1: '#E6469A', f2: '#9E1862', fs: '#4A0830' },
        soda:    { bg0: '#3d3266', bg1: '#352b5c', bg2: '#2d2450', a1: 'rgba(214, 200, 255, 0.15)', a0: 'rgba(200, 186, 255, 0.09)', f0: '#F2B8FF', f1: '#B646E8', f2: '#6816A8', fs: '#2E0852' },
        mint:    { bg0: '#27507a', bg1: '#22476e', bg2: '#1d3d61', a1: 'rgba(180, 230, 255, 0.16)', a0: 'rgba(170, 222, 255, 0.10)', f0: '#B0F8FF', f1: '#28C0E4', f2: '#0B6EA8', fs: '#063258' },
        ice:     { bg0: '#31547f', bg1: '#2b4b73', bg2: '#254166', a1: 'rgba(214, 240, 255, 0.17)', a0: 'rgba(204, 234, 255, 0.10)', f0: '#ECFAFF', f1: '#72C8F6', f2: '#2B78C4', fs: '#0C3466' },
        frozen:  { bg0: '#274876', bg1: '#213f69', bg2: '#1b355a', a1: 'rgba(186, 234, 255, 0.22)', a0: 'rgba(164, 222, 255, 0.13)', f0: '#F2FCFF', f1: '#7ED6FF', f2: '#2B84D8', fs: '#0A2E5C' },
        berry:   { bg0: '#58264a', bg1: '#4e2042', bg2: '#441b3a', a1: 'rgba(255, 200, 214, 0.17)', a0: 'rgba(255, 190, 208, 0.10)', f0: '#FFD8BE', f1: '#F46E98', f2: '#A82658', fs: '#4A0C28' },
        devil:   { bg0: '#4a1219', bg1: '#3d0e15', bg2: '#300a10', a1: 'rgba(255, 166, 92, 0.18)', a0: 'rgba(255, 118, 62, 0.10)', f0: '#FFD278', f1: '#FF6B22', f2: '#B21C14', fs: '#3A0608' }
      };
      var THEME_ROT = ['classic', 'frozen', 'soda', 'mint', 'berry'];
      function isBossLevel(n) { return n >= 20 && n % 10 === 0; }
      function isDevilLevel(n) { return isBossLevel(n) || (n <= LEVELS.length ? !!(LEVELS[n - 1] && LEVELS[n - 1].devil) : n % 5 === 3); }
      function isDevil() { return !syrup && !!(G.def && (G.def.devil || G.def.boss || G.def.theme === 'devil')); }
      function isFrozen() { return !!(G.def && (G.def.frozen || G.def.theme === 'frozen')); }
      function isMagma() { return !!(G.def && G.def.magma); }
      function isCinnamon() { return !!(G.def && G.def.cinnamon); }
      function buildLavaPath(nx, ny) {
        // Winding S-curve volcanic conveyor path from bottom-right up to top summit exit (1, 0)
        var p = [], r0 = ny - 2, r1 = Math.max(1, ny - 4), r2 = 1, x;
        for (x = nx - 2; x >= 1; x--) p.push([x, r0]);
        for (var y = r0 - 1; y > r1; y--) p.push([1, y]);
        for (x = 1; x <= nx - 2; x++) p.push([x, r1]);
        for (y = r1 - 1; y > r2; y--) p.push([nx - 2, y]);
        for (x = nx - 2; x >= 1; x--) p.push([x, r2]);
        p.push([1, 0]);
        return p;
      }
      function lvNum(n, sg, pl) { n = Math.abs(n | 0); return (n % 10 === 1 && n % 100 !== 11) ? sg : pl; }
      ['mint','ice','classic','mint','soda','frozen','mint'].forEach(function(key,i){
        var ink=[
          ['#104a61','#123853','#102e46'],['#32649f','#234981','#172f62'],
          ['#61263d','#421c35','#25182c'],['#6d3925','#512d27','#302239'],
          ['#623663','#43244d','#2d1f42'],['#12607b','#084368','#062d52'],['#28536e','#173553','#102338']
        ][i];
        THEME_PAL['realm'+i]=Object.assign({},THEME_PAL[key],{bg0:ink[0],bg1:ink[1],bg2:ink[2],f0:'#fffbc0',f1:['#ffaf31','#82eaff','#ff7a24','#ffc62a','#fb69a1','#ffb73a'][i]});
      });
      THEME_PAL.realm7=Object.assign({},THEME_PAL.soda,{bg0:'#302c58',bg1:'#242244',bg2:'#191932',f0:'#fffacb',f1:'#ffc057',f2:'#ab5530'});
      function themeFor(d, lv) {
        if (d) {
          if (d.theme && THEME_PAL[d.theme]) return d.theme;
          if (d.frozen) return 'frozen';
          if (d.devil || d.magma) return 'devil';
          if (d.soda) return 'soda';
          if (d.stream) return 'mint';
          if (d.goals && (d.goals.indexOf('glaze') >= 0 || d.goals.indexOf('bubbles') >= 0)) return 'berry';
          if (d.goals && (d.goals.indexOf('ice') >= 0 || d.goals.indexOf('jelly') >= 0)) return 'frozen';
        }
        return THEME_ROT[Math.floor((Math.max(1, lv || 1) - 1) / 3) % THEME_ROT.length];
      }
      // Keep game IDs and the PRNG untouched. Three local sweets share the
      // classic yellow, red and blue slots. The other three stay familiar.
      var isleArt=null, isleAtlas=null, islandId=-1;
      var isleWords=[
        ['ananasus','hibiskus','tukānus','saules plāksnes'],
        ['ledus zvaigznes','rubīna sirdis','kristālus','sniega blokus'],
        ['saulītes','liesmas','dimantus','lavas klučus'],
        ['banānus','ābolus','gorillas','Konga kastes'],
        ['notis','ģitāras','austiņas','klavieru taustiņus'],
        ['jūras zvaigznes','gliemežvākus','vaļus','pērļu cepumus'],
        ['citronus','zemenes','zvaigznītes','šokolādi','Pufus','zivtiņas'],
        ['mēnestiņus','zemenes','zilās zvaigznes','zaļās želejas','oranžās zivtiņas','rozā virtuļus']
      ];
      var workshop=null, workshopId=6, magicId=7, cubeId=8, workshopTiles, magicTiles;
      var magicBells=[[1046.5,.75,2.1],[659.25,.42,2.24],[880,.54,2.05],[523.25,.47,2.14],[783.99,.53,2.16],[1318.51,.42,2.3]];
      // Slot 3 in the witch set is a playable green familiar, never a blocker.
      function themedChocolate(){return isleArt && isleSlot(CHOC)>=0;}
      function isleSlot(t){
        if(islandId===magicId)return magicTypes.indexOf(t);
        if(islandId===workshopId && (t===18 || t===19))return t===18?4:5;
        return t===17?0:t===20?1:(t===14||t===23)?2:t===CHOC?3:-1;
      }
      function friendLevel(){
        return !SIM && !G.bonus && G.def && !G.def.magic && (G.level===7 || G.level%5===4 && excursion(G.level)<0) && !G.def.devil;
      }
      function friendIndex(t){
        if(!friends)return -1;
        var id=G.level===7?1:G.level===9?2:G.level%10===4?0:(Math.floor(G.level/10)+2)%3;
        return (id===0?t===15:id===1?t===14 || t===23:t===17)?id:-1;
      }
      var friends=null, friendWords=['rozā garausīšus','ametistus','zelta bites'];
      var friendPops=['heart ff8ad5 float','crystal c757ff orbit','ray ffd733 swirl'];
      function isleName(t){
        if(friendIndex(t)>=0)return friendWords[friendIndex(t)];
        var slot=isleSlot(t);
        return isleArt && slot>=0 ? (altTiles && altTiles[slot]?expeditionNames[islandId][slot]:isleWords[islandId][slot]) : PMANY[t];
      }
      // Slot IDs never change. An alternate set replaces only the marked colours.
      var expeditionSheet, expeditionRows=[], altTiles=null;
      var expeditionNames=[
        [null,'ķiršus','tauriņus'],[null,null,'pingvīnus'],['meteorus','fēniksus'],
        ['cepures','bungas','hameleonus'],['saksofonus','mediatorus','mikrofonus'],
        ['jūraszirdziņus','krabjus'],['medus podiņus']
      ];
      var expeditionPops=[
        [null,'heart ff1435 orbit','feather 22c8ff fan'],[null,null,'drop 49d9ff frost'],
        ['fire ffab21 jet','feather ff3723 swirl'],['leaf ffbe27 drift','ring fd3542 stereo','curl 12dfff spin'],
        ['note ffbe32 strings','bolt ff3248 pulse','ring 23bdff stereo'],
        ['bubble ffbd20 float','chip ff2621 fan'],['drop ffac13 float']
      ];
      // [fundamental Hz, decay seconds, first upper partial]. Same IDs as the art.
      var friendBells = [[784,.42,2.4],[1318.51,.82,2.18],[987.77,.54,2.62]];
      var expeditionBells = [
        [null,[880,.35,2.35],[1174.66,.53,2.1]], [null,null,[698.46,.46,2.63]],
        [[523.25,.43,2.37],[1046.5,.62,2.23]],
        [[587.33,.46,2.51],[440,.35,2.15],[830.61,.59,2.61]],
        [[659.26,.55,2.02],[1108.73,.46,2.38],[739.99,.64,2.24]],
        [[932.33,.52,2.12],[622.25,.38,2.55]], [[783.99,.62,2.16]]
      ];
      var gemBells = [[1567.98,.72,2.12],[1174.66,.68,2.32]];
      function bellFor(t) {
        if (syrup) return syrup.bells[t-11];
        var friend=friendIndex(t);
        if(friend>=0)return friendBells[friend];
        if(!isleArt)return null;
        var slot=isleSlot(t);
        if(islandId===magicId)return magicBells[slot];
        if(altTiles && altTiles[slot])return expeditionBells[islandId][slot];
        return slot===2 && (islandId===1 || islandId===2) ? gemBells[islandId-1] : null;
      }
      function useExpedition(){
        if(islandId<0 || islandId===magicId || SIM)return false;
        if(G.bonus)return G.bonus>1000 && leg(G.bonus)%2===0;
        if(islandId===workshopId)return Math.floor((G.level-6)/5)%2===1;
        return G.level<201 ? excursion(G.level)!==-1 && excursion(G.level)<12 : G.level%2===0;
      }
      function refreshIslandArt(){
        if(!wins.candy || !w.el.isConnected || (!isleArt && !friends))return;
        stillKey=sodaStillKey='';
        buildChips();
        if(syrup)return;
        if(G.goal.t>=0)goalIcon();
        paintBar();
        w.el.querySelectorAll('.sw-introbox .sw-gbig').forEach(function(el,i){
          var k=G.def.goals[i], slot=el.querySelector('.sw-gart');
          if(k==='specials' && islandId===magicId && isleArt){
            var result=el.querySelector('.sw-result-piece');
            if(result)result.src=stripedOf(17,'h').toDataURL();
          }
          if(!slot || !['collect','choc'].includes(k))return;
          var count=slot.querySelector('em');
          slot.innerHTML=k==='collect'?'<img alt="" src="'+art(G.goal.t).toDataURL()+'">':kindIcon(k);
          if(count)slot.appendChild(count);
          if(k==='collect')el.querySelector('b').textContent=(G.goal.t===21?'Atbrīvo ':'Savāc ')+isleName(G.goal.t);
          if(k==='choc' && themedChocolate())el.querySelector('b').textContent='Salauz '+isleName(CHOC);
        });
        draw(); kick();
      }
      function chooseExpedition(){
        altTiles=friends=null;
        if(!useExpedition() && !friendLevel())return;
        if(!expeditionSheet){
          var sheet=expeditionSheet=new Image();
          sheet.onload=function(){if(useExpedition() || friendLevel()){chooseExpedition();refreshIslandArt();}};
          sheet.onerror=function(){expeditionSheet=null;};
          sheet.src='assets/candy/expedition.png';
        }
        if(!expeditionSheet.naturalWidth)return;
        var row=friendLevel()?7:islandId;
        if(!expeditionRows[row])expeditionRows[row]=(row===7?friendWords:expeditionNames[row]).map(function(label,i){
          if(!label)return null;
          return sprite(128,128,expeditionSheet,128*i,128*row,128,128,0,0,128,128);
        });
        if(row===7)friends=expeditionRows[row];else altTiles=expeditionRows[row];
      }
      function prepareIsland(){
        if(isleAtlas || SIM)return;
        var sheet=isleAtlas=new Image();
        sheet.onload=function(){
          if(islandId<0 || islandId>=workshopId)return;
          cutSweets();refreshIslandArt();
        };
        sheet.onerror=function(){isleAtlas=null;};
        sheet.src='assets/club/textures/konfektes-islands.webp';
      }
      function cutSweets(){
        if(!isleAtlas || !isleAtlas.naturalWidth)return;
        // Exact cell centres on the 768 x 512 atlas, including transparent trim.
        var left=[2,133,258,385,512,639,767], top=[4,131,256,376,507];
        var i=islandId, x=left[i], width=left[i+1]-x;
        isleArt=[0,1,2,3].map(function(row){
          var y=top[row], height=top[row+1]-y;
          var scale=(row===3?128:121)/Math.max(width,height);
          return sprite(128,128,isleAtlas,x,y,width,height,(128-width*scale)/2,(128-height*scale)/2,width*scale,height*scale);
        });
      }
      var portalPowers=['Visa krāsa','4 mērķi','Divi sprādzieni'];
      function workshopPower(){
        return G.bonus>1000?(leg(G.bonus)-1)%3:Math.max(0,Math.floor((G.level-6)/5))%3;
      }
      function workshopScene(host,magic) {
        if(workshop && workshop.magic!==magic){workshop.close();workshop=null;}
        if(workshop){workshop.reset();return;}
        var mount=el('div',magic?'sw-magic':'sw-workshop'), gate=el('div','sw-vortex');
        gate.setAttribute('role','status');
        gate.setAttribute('aria-label',magic?'Atveras Burves automāts':'Atveras portāls uz Karameļu darbnīcu');
        gate.innerHTML='<i></i>';
        host.prepend(mount);host.append(gate);
        var scene,closed=false,deck,fade,hold;
        if(magic){
          deck=el('div','sw-magic-deck');
          deck.setAttribute('aria-hidden','true');
          deck.innerHTML='<i></i><i></i><i></i>';
          cv.parentElement.append(deck);
        }
        workshop={magic:magic,
          reset:function(){if(scene)scene.reset();},
          reflect:function(){if(scene && magic)scene.reflect();},
          mute:function(){if(scene)scene.quiet();},
          send:function(hits,chain){if(scene)scene.send(hits,chain,art,NX,NY);},
          close:function(){closed=true;clearTimeout(timeout);clearTimeout(fade);clearTimeout(hold);if(scene)scene.close();if(deck)deck.remove();mount.remove();gate.remove();}
        };
        var timeout=setTimeout(function(){gate.remove();},6500);
        var ready=(magic?import('./candy-magic.js?v=20261220mix2'):import('./candy-workshop.js?v=20261220mix2')).then(function(mod){
          if(closed)return;
          return mod.createWorkshop(mount,cv,RM,function(){
            if(!sfxOff && !document.hidden && candySounds())return {ctx:actx,output:candyBus.in};
          }).then(function(view){if(closed)view.close();else scene=view;});
        }).catch(function(err){console.warn('Darbnīcas 3D fons',err);});
        // Same saved tile IDs, goals and rotation. Only the moon is unique
        // to the wizard. Familiar candy silhouettes carry the other colours.
        if(magic && !magicTiles)magicTiles=Promise.all(['moon','strawberry','blue_star','green_jelly','orange_fish','pink_donut'].map(async function(name){
          var img=new Image();
          img.src=name==='moon'?'assets/candy/magic/moon.webp':'assets/club/icons/'+name+'.webp';
          await img.decode();
          return pieceCanvas(img,1);
        })).catch(function(){magicTiles=null;return null;});
        if(!magic && !workshopTiles)workshopTiles=Promise.all(['yellow_lemon','strawberry','blue_star',null,'green_jelly','orange_fish'].map(function(name){
          if(!name)return null;
          var img=new Image();img.src='assets/club/icons/'+name+'.webp';
          return img.decode().then(function(){return sprite(128,128,img,0,0,128,128);});
        })).catch(function(){workshopTiles=null;return null;});
        var icons=(magic?magicTiles:workshopTiles).then(function(tiles){
          if(closed||!tiles)return;
          isleArt=tiles;refreshIslandArt();if(magic)workshop.reflect();
        });
        Promise.all([ready,icons,new Promise(function(resolve){hold=setTimeout(resolve,RM?0:680);})]).finally(function(){
          clearTimeout(timeout);if(closed)return;
          gate.classList.add('is-open');fade=setTimeout(function(){gate.remove();},RM?0:380);
        });
      }
      function applyTheme() {
        if (!SW) return;
        var world=G.muris?-1:G.bonus>1000?island(G.bonus):routeIsland(G.level,G.def);
        if(islandId!==world){
          islandId=world; isleArt=null;
          if(world>=0 && world<workshopId && !SIM){prepareIsland();cutSweets();}
        }
        chooseExpedition();
        curTheme=world<0?themeFor(G.def,G.level):'realm'+world;
        var host = w.el.querySelector('.sw-candy');
        if (host) {
          host.dataset.theme = curTheme;
          host.dataset.look = lookOf();
          if (world < workshopId) {
            host.classList.remove('has-room-side');
            w.el.style.removeProperty('--room-top');
          }
        }
        if(!SIM && world>=workshopId)workshopScene(host,world===magicId);
        else if(workshop){workshop.close();workshop=null;}
        try { window.dispatchEvent(new CustomEvent('mk-candy-theme', { detail: { theme: curTheme, level: G.level } })); } catch (_e) {}
        if (typeof emitHud === 'function') emitHud();
        paintFrame();
      }
      function sodaStart(d) { return SW && d && d.soda ? d.soda : 0; }
      function sodaReset() {
        sodaVis = SW ? (G.soda || 0) : 0; sodaWave = 0; sodaBubs = [];
        if (!SW || !sodaVis) return;
        for (var bi = 0; bi < 20; bi++) sodaBubs.push({ x: Math.random() * size, y: sizeH - Math.random() * Math.max(CELL, sodaVis * CELL), r: 1.8 + Math.random() * 4.2, vy: 14 + Math.random() * 24, ph: Math.random() * 6.28 });
      }
      function bottlesOn() { var n = 0; if (!G.board) return 0; for (var y = 0; y < NY; y++) for (var x = 0; x < NX; x++) if (G.board[y][x] && G.board[y][x].bottle) n++; return n; }
      function magmaBotT() { return G.set && G.set.indexOf(22) >= 0 ? 22 : 21; }
      function seedBottles(defOpt) {
        if (syrup || !SW || SIM || !G.board || !(G.soda > 0)) return;
        var def = defOpt || G.def, mag = !!(def && def.magma), fz = !!(def && (def.frozen || def.theme === 'frozen'));
        var byT = {}, any = [], want = G.bottlesNeed ? Math.min(4, G.bottlesNeed) : 3;
        for (var y = 1; y < NY - 1; y++) for (var x = 0; x < NX; x++) {
          var c = G.board[y][x];
          if (!c || c.t < 0 || c.s || c.lock || c.glaze || c.timer || c.bottle) continue;
          (byT[c.t] = byT[c.t] || []).push(c);
          if (c.t >= 18 && c.t <= 23) any.push(c);
        }
        // On magma levels, ALL bottles match Chili (22); on frozen levels, ALL bottles match Frozen Pūkainītis (23);
        // on regular soda levels, bottles match the monster colors (18 green, 19 orange, 20 red, 23 frozen).
        var picked = 0, mt = magmaBotT(), fzT = G.set && G.set.indexOf(23) >= 0 ? 23 : 18;
        var order = mag ? [mt, mt, mt, mt] : fz ? [fzT, fzT, fzT, fzT] : [18, 19, 20, 23, 18, 19];
        for (var i = 0; i < order.length && picked < want; i++) {
          var list = (byT[order[i]] || []).filter(function (q) { return !q.bottle; });
          if (!list.length) continue;
          list[(G.rnd() * list.length) | 0].bottle = true;
          picked++;
        }
        if ((mag || fz) && picked < want) {
          var tgtT = mag ? mt : fzT;
          for (var y2 = 1; y2 < NY - 1 && picked < want; y2++) for (var x2 = 0; x2 < NX && picked < want; x2++) {
            var c2 = G.board[y2][x2];
            if (!c2 || c2.t < 0 || c2.s || c2.lock || c2.glaze || c2.timer || c2.bottle || (mag && c2.t === 21)) continue;
            c2.t = tgtT; c2.bottle = true; picked++;
          }
        }
        while (!mag && !fz && picked < want && any.length) {
          var cand = any.splice((G.rnd() * any.length) | 0, 1)[0];
          if (!cand.bottle) { cand.bottle = true; picked++; }
        }
      }
      var hintsEnabled=store('minkaCandyHintsV1').on!==false;
      var hint = null, hintAt = 0, idleAt = performance.now(), swapOff = null, overEl = null;
      function sheetUp() { return !!(overEl && overEl.isConnected && !overEl.classList.contains('is-out')); }   // a card over the board: no hint is due under it
      var best = 0; try { var b0 = JSON.parse(localStorage.getItem(BEST_KEY) || '{}'); best = b0.day === today ? b0.score : 0; } catch (_e) {}
      w.el.querySelector('.pc98-best').textContent = best;
      function newGame() {
        syncDay();
        runOwner = player;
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
        fx.parts = []; fx.floats = []; fx.beams = []; fx.rings = []; fx.bubbles = []; fx.blooms = []; fx.pix = []; fx.chunks = []; fx.cracks = []; resetFlights(); fx.stamp = null; fx.word = null; hint = null; idleAt = performance.now();
        goalIcon();
        paintBar(); draw();
        if (SW) { paintPath(); var sn = streak(), se = w.el.querySelector('.sw-streak'); se.hidden = sn < 2; se.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2c1 4 5 5.5 5 11a5 5 0 0 1-10 0c0-2.5 1.2-4 2.5-5 .2 2 1 3 2 3.5C11 9 11 5 12 2z"/></svg><b>' + sn + '</b> dienas pēc kārtas'; }
      }
      // the board's lamp on a sweet: warm from the upper left, shade below, a bright upper edge. Made once a picture.
      var litOf = new WeakMap();
      function lamplit(pic) {
        if (!SW || !pic || !pic.width) return pic;
        var done = litOf.get(pic); if (done) return done;
        var W = pic.width, H = pic.height, c = canvas(W, H), q = c.getContext('2d'), rim = canvas(W, H), r = rim.getContext('2d');
        q.filter = 'saturate(1.22) contrast(1.06)'; q.drawImage(pic, 0, 0, W, H); q.filter = 'none';
        var a = q.createLinearGradient(W * .25, 0, W * .7, H);
        a.addColorStop(0, 'rgba(255,248,220,.62)'); a.addColorStop(.45, 'rgba(255,255,255,.06)'); a.addColorStop(1, 'rgba(6,14,50,.5)');
        q.globalCompositeOperation = 'soft-light'; q.fillStyle = a; q.fillRect(0, 0, W, H);
        q.globalCompositeOperation = 'destination-in'; q.drawImage(pic, 0, 0, W, H);
        r.drawImage(pic, 0, 0, W, H);
        r.globalCompositeOperation = 'source-in'; r.fillStyle = '#fffbe8'; r.fillRect(0, 0, W, H);
        r.globalCompositeOperation = 'destination-out'; r.drawImage(pic, W * .018, H * .03, W, H);
        q.globalCompositeOperation = 'source-atop'; q.globalAlpha = .7; q.drawImage(rim, 0, 0);
        litOf.set(pic, c);
        return c;
      }
      function art(t) { return lamplit(rawArt(t)); }
      function rawArt(t) {
        if (syrup) return syrup.art[t-11];
        if(friendIndex(t)>=0)return friends[friendIndex(t)];
        if(isleArt && isleArt[isleSlot(t)])return (altTiles && altTiles[isleSlot(t)]) || isleArt[isleSlot(t)];
        if (C3) {
          if (t === 14 && C3.berry) return c3Fit('berry');
          if (t === 21 && C3.devil) return c3Fit('devil', 1.05);
          if (t === 22 && C3.chili) return c3Fit('chili', 1.05);
        }
        return (C2 && C2['p' + t] ? c2Fit('p' + t) : PIECES[t]) || PIECES[Math.abs(t) % PIECES.length];
      }   // the menu's own pictures for the drinks, always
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
        if (!noMatch && !(G.def && G.def.magic) && G.rnd() < 0.022 * ((G.rule && G.rule.gold) || 1)) c.gold = true;   // now and then a golden sweet (+2 moves)
        if (!syrup && SW && !SIM && !noMatch && !c.timer && G.soda > 0 && G.soda < NY) {
          var maxBot = G.bottlesNeed ? Math.min(3, Math.max(1, G.bottlesNeed - (G.bottlesGot || 0))) : 2;
          var botCh = G.bottlesNeed ? ((isMagma() || isFrozen()) ? 0.24 : 0.14) : 0.085;
          var botOk = isMagma() ? (t === magmaBotT()) : isFrozen() ? (t === 23 || (G.set.indexOf(23) < 0 && t === 18)) : ((t >= 18 && t <= 20) || t === 23 || G.set.indexOf(18) < 0);
          if (bottlesOn() < maxBot && botOk && G.rnd() < botCh) c.bottle = true;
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
        var legend = q('.sw-power-key');
        var activePower = islandId >= 0 && islandId !== magicId && G.board.some(function(row){return row.some(function(tile){return tile && tile.gift==='gem';});});
        legend.hidden = !activePower;
        var powerKey=islandId+'-'+(islandId===workshopId?workshopPower():0);
        if (activePower && legend.dataset.world !== powerKey) {
          legend.dataset.world = powerKey;
          legend.innerHTML = '<strong>Zelta bonuss</strong><span>'+['Sprādziens 3×3','Abas diagonāles','Divas rindas','Trīs kolonnas','Rinda un kolonna','+2 gājieni',portalPowers[workshopPower()]][islandId]+'</span>';
        }
        q('.sw-lvn').textContent = G.bonus>1000?leg(G.bonus)+'/'+ISLAND_SIZE:G.bonus || (G.daily ? 'mīkla' : G.level); q('.sw-lvpill small').textContent = G.bonus>1000?['Džungļi','Ledus','Lava','Kongs','Notis','Līcis','Portāls','Burve','Mura kubs'][G.muris?cubeId:islandId]:G.bonus ? 'Kaste' : G.daily ? 'Dienas' : 'Līmenis'; q('.pc98-lvl').textContent = G.bonus>1000?islandTitle(G.bonus):G.bonus ? 'Kaste '+G.bonus : G.daily ? 'Dienas mīkla' : 'Līmenis ' + G.level;
        q('.pc98-score').textContent = G.score;
        var stars = G.starAt.filter(function (v) { return G.score >= v; }).length;
        w.el.querySelectorAll('.sw-st i').forEach(function (b, i) { b.classList.toggle('on', i < stars); });
        if (stars > G.stars) { G.stars = stars; snd('star', stars - 1); }
        q('.pc98-sfill').style.width = Math.min(100, G.score / G.starAt[2] * 100) + '%';
        paintRing();
        paintSideGauge();
        syncChest();
        var bar = q('.pc98-stars'); bar.style.setProperty('--s1', G.starAt[0] / G.starAt[2] * 100 + '%'); bar.style.setProperty('--s2', G.starAt[1] / G.starAt[2] * 100 + '%');   // the first two stars' marks
        if (!G.mMax || G.moves > G.mMax) G.mMax = G.moves;
        q('.sw-ring').style.strokeDashoffset = (276.5 * (1 - G.moves / G.mMax)).toFixed(1);
        q('.sw-moves').classList.toggle('is-low', G.moves <= 5);
        var chips = w.el.querySelectorAll('.sw-chip'), multi = chips.length > 1;
        chips.forEach(function (e) {
          var k = e.dataset.k, n = Math.max(0, leftOf(k)), fr = !multi && goalFrac(k);
          if(k==='brew' && G.brew.kind==='layers'){
            var b=G.brew;
            e.querySelectorAll('img').forEach(function(icon,i){
              icon.classList.toggle('is-current',i===b.got);
              icon.classList.toggle('is-filled',i<b.got);
            });
            e.querySelector('b').textContent=n?b.filled+'/'+b.portion:'✓';
          }else if (k === 'boss') {
            var bm = G.bossMax || 110, pct = Math.max(0, Math.min(100, Math.round(n / bm * 100)));
            var bf = e.querySelector('.sw-bfill'); if (bf) bf.style.width = pct + '%';
            e.querySelector('b').textContent = n;
          } else {
            e.querySelector('b').textContent = fr ? fr[0] + '/' + fr[1] : n;
          }
          if (k==='collect' && fr && e._remaining!==n) {
            e.parentNode.style.setProperty('--sw-collected',String(fr[0]/Math.max(1,fr[1])));
          }
          if (e._remaining>n && k!=='collect' && k!=='specials' && k!=='boss') accent(e,1.08);
          e._remaining=n;
          e.classList.toggle('is-done', !n);
        });
      }
      // the week: seven boxes, Monday first, each with the stars that day earned on this computer
      function weekStore() { try { return JSON.parse(localStorage.getItem(CANDY_WEEK_KEY) || '{}') || {}; } catch (_e) { return {}; } }
      function saveWeek(n) { syncDay(); var st = weekStore(); if ((st[today] || 0) >= n) return; st[today] = n; var keys = Object.keys(st).sort(); while (keys.length > 21) delete st[keys.shift()]; try { localStorage.setItem(CANDY_WEEK_KEY, JSON.stringify(st)); } catch (_e) {} paintWeek(); }
      function paintWeek() {
        var st = weekStore(), d = new Date(today + 'T12:00:00Z'), dow = (d.getUTCDay() + 6) % 7, html = '', L = ['P', 'O', 'T', 'C', 'P', 'S', 'S'];
        d.setUTCDate(d.getUTCDate() - dow);
        for (var i = 0; i < 7; i++) { var key = d.toISOString().slice(0, 10), n = st[key] || 0; html += '<i data-n="' + n + '"' + (i === dow ? ' class="is-today"' : '') + '><b>' + L[i] + '</b>' + '★★★'.slice(0, n) + '</i>'; d.setUTCDate(d.getUTCDate() + 1); }
        w.el.querySelector('.pc98-week').innerHTML = html;
      }
      var at = function (x, y) { return x >= 0 && y >= 0 && x < NX && y < NY ? G.board[y][x] : null; };
      function runs() {
        var out = [];
        for (var y = 0; y < NY; y++) for (var x = 0; x < NX;) { var c0 = G.board[y][x], t = c0 ? c0.t : -99, e = x + 1; while (t >= 0 && e < NX && G.board[y][e] && G.board[y][e].t === t) e++; if (t >= 0 && e - x >= 3) out.push({ t: t, dir: 'h', cells: seq(x, e).map(function (i) { return [i, y]; }) }); x = e; }
        for (x = 0; x < NX; x++) for (y = 0; y < NY;) { var c1 = G.board[y][x], t2 = c1 ? c1.t : -99, e2 = y + 1; while (t2 >= 0 && e2 < NY && G.board[e2][x] && G.board[e2][x].t === t2) e2++; if (t2 >= 0 && e2 - y >= 3) out.push({ t: t2, dir: 'v', cells: seq(y, e2).map(function (i) { return [x, i]; }) }); y = e2; }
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
        // A ready-made bonus doesn't advance a creation goal. Prefer a new line or T/L.
        if (G.spGot < G.spNeed && rs.some(function (r, i) {
          return r.cells.length >= 4 || rs.slice(i + 1).some(function (other) {
            return other.dir !== r.dir && r.t === other.t && r.cells.some(function (a) {
              return other.cells.some(function (b) { return a[0] === b[0] && a[1] === b[1]; });
            });
          });
        })) v += 70;
        // what the level asks counts too (the hint and tools/candy-sim.mjs): a countdown about to go off, chocolate,
        // ice, glaze, soda bottles, King bubble, locks, jelly under, the goal's own kind
        if (v && G.def) rs.forEach(function (r) { r.cells.forEach(function (q) {
          var c = G.board[q[1]][q[0]];
          if(G.brew)v+=syrup.barista.value(G.brew,q[0],q[1],c.t);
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
        if (!G.board || !G.board.length) return null;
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
            // only regular/special candies shuffle: ice, holes, locks, glaze, Coffee Beans (BEAN) and Bubbles (BUBBLE) NEVER lose their progress!
            var all = [], pos = []; G.board.forEach(function (r, y) { r.forEach(function (c, x) { if (!fixed(c) && c.t !== BEAN && c.t !== BUBBLE) { all.push(c); pos.push([x, y]); } }); });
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
          swapIn(x1, y1, x2, y2); snd('no'); addCombo(-1.5);
          var bo = { x1: x1, y1: y1, x2: x2, y2: y2, k: 0 }; busy = true;   // input locked while it bounces back
          tween(125, function (k) { bo.k = Math.sin(k * Math.PI) * (SW ? (RM ? .10 : .31) : .45); swapOff = bo; }, function () { if (swapOff === bo) swapOff = null; busy = false; });
          return;
        }
        G.moves--; chargeBuddy(); if (starLevel()) G.starTurn = (G.starTurn || 0) + 1; G.chain = 0; G.chocHit = false; G.streamDone = false; paintBar(); busy = true;
        sfxSide('swap', (((x1 + x2) / 2) / Math.max(1, NX - 1) - 0.5) * 0.7);
        pixelTada((x1 + x2) / 2, (y1 + y2) / 2);
        var so = swapOff = { arc: SW && !RM, x1: x2, y1: y2, x2: x1, y2: y1, k: 1 };
        if (SW && navigator.vibrate) try { navigator.vibrate(8); } catch (_e) {}
        tween(SW ? (RM ? 72 : 134) : 100, function (k) { so.k = SW ? 1 - swapEase(k) : 1 - k; swapOff = so; }, function () {
          if (swapOff === so) swapOff = null;
          if (SW && !RM) { var pa = G.board[y1][x1], pb = G.board[y2][x2]; [pa, pb].forEach(function (q) { if (q) q.sq = 0.6; }); tween(90, function (k) { [pa, pb].forEach(function (q) { if (q) q.sq = 0.6 * (1 - k) * (1 - k); }); }, null); }
          if (combo) comboBlast(x2, y2, x1, y1); else resolve([x2, y2]);
        });
      }
      // two specials (or the bomb with anything) swapped: their combined effect at once
      function comboBlast(xa, ya, xb, yb) {
        var A = G.board[ya][xa], B = G.board[yb][xb], kill = [], fxs = [];
        G.score += 300; if(!SW)floatText((xa + xb) / 2, (ya + yb) / 2 - 0.6, 'Kombo +300', '#7ef0e6', 1.3);   // two specials together: the skill, paid
        if (SW && !SIM) { addCombo(2); setMascot('happy', 1200, 'IZCILI!'); sfxSide('chuckle'); }
        var line = function (c) { return c && (c.s === 'h' || c.s === 'v'); };
        var addRow = function (y) { for (var x = 0; x < NX; x++) kill.push([x, y]); fxs.push({ beam: 'row', i: y, from: xa }); };
        var addCol = function (x) { for (var y = 0; y < NY; y++) kill.push([x, y]); fxs.push({ beam: 'col', i: x, from: ya }); };
        var box = function (cx, cy, r) { for (var y = cy - r; y <= cy + r; y++) for (var x = cx - r; x <= cx + r; x++) if (at(x, y)) kill.push([x, y]); fxs.push({ ring: [cx, cy, r] }); };
        G.chain = 1;
        if (!(A.t === -1 && B.t === -1)) sticker('IZCILI!', 'mint', true, false, (xa + xb) / 2, (ya + yb) / 2);   // two specials together
        if (G.level >= 50 && !SIM && (A.t === -1 || B.t === -1) && !(A.t === -1 && B.t === -1)) {
          // Level 50+ Veteran Mastery: Color Bomb swap also sparks an extra Striped candy blast!
          var mk = kill.filter(function (pt) { var c = G.board[pt[1]][pt[0]]; return c && c.t >= 0 && !c.s; });
          if (mk.length) {
            var mp = mk[(Math.random() * mk.length) | 0];
            for (var mx = 0; mx < NX; mx++) kill.push([mx, mp[1]]);
            fxs.push({ beam: 'row', i: mp[1], from: mp[0] });
            sticker('MEISTARS!', 'mint', true, false, mp[0], mp[1]);
          }
        }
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
          // Resolve the latte on a settled board so the row can trigger other specials.
          if (syrup && G.latte>=3 && !G.rushing && !levelMet()) {
            var row=G.latteRow, sweep=[];
            for(var sx=0;sx<NX;sx++)if(!G.hole[row][sx])sweep.push([sx,row]);
            var beams=[{beam:'row',i:row,from:0,latte:true}];
            if(G.def.coffee && G.latteCol!=null){
              var col=G.latteCol;
              for(var sy=0;sy<NY;sy++)if(sy!==row && !G.hole[sy][col])sweep.push([col,sy]);
              beams.push({beam:'col',i:col,from:row,latte:true});
            }
            G.latte-=3;
            if(!SIM){
              syrup.charge(Math.min(3,G.latte));
              glassBell(syrup.bells[4],0);
              sticker('LATTE!', 'rose',true,false,NX/2,row);
            }
            clearCells(sweep,null,beams,'large',function(){resolve(null);});
            return;
          }
          if (SW && (G.stream || G.lavaPath) && !G.streamDone && !G.rushing && !(G.def && levelMet())) {
            G.streamDone = true;
            if (shiftStream(function () { resolve(null); })) return;
          }
          if (SW && !SIM && buddyPending && !G.rushing && !G.over && !(G.def && levelMet())) {
            buddyPending = false; G.buddyMoves = 0;
            if (fireBuddyPower(function () { resolve(null); })) return;
          }
          if (fallStar()) return;
          busy = false; afterMove(); saveRun(); return;
        }
        G.chain++;
        if (G.chain === 5 && !G.rushing) G.starGift = true;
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
        if (syrup && spawn.length && !G.rushing) {
          G.latte=(G.latte||0)+spawn.length;
          G.latteRow=spawn[0].at[1]; G.latteCol=spawn[0].at[0];
          if(!SIM)syrup.charge(Math.min(3,G.latte));
        }
        if (G.def && G.spNeed && spawn.length) {
          G.spGot += spawn.length;
          spawn.forEach(function (sp3) {
            if(!SW)floatText(sp3.at[0], sp3.at[1] - 0.3, '+1 speciālā!', '#ffe066', 1.25);
            if (SW && fx.fly.length < 4) fx.fly.push({ t: sp3.t, s: sp3.s, x: sp3.at[0], y: sp3.at[1], age: 0, target: 'specials' });
          });
        }
        if (SW) spawn.forEach(function (sp2) {
          if (sp2.s === 'h' || sp2.s === 'v') fx.beams.push({ kind: sp2.s === 'h' ? 'row' : 'col', i: sp2.s === 'h' ? sp2.at[1] : sp2.at[0], from: sp2.s === 'h' ? sp2.at[0] : sp2.at[1], life: 1, soft: 1 });
          else if (sp2.s === 'b') { G.set.forEach(function (t) { burst(sp2.at[0], sp2.at[1], PCOL[t], 4, 0.45); }); }
        });
        var tier = spawn.length || G.chain >= 3 ? (spawn.some(function (s) { return s.s === 'b'; }) || G.chain >= 4 ? 'large' : 'medium') : G.chain >= 2 ? 'medium' : 'small';
        if (SW && !SIM) {
          var cDelta = G.chain >= 2 ? 1.5 : (spawn.length || rs.some(function (r) { return r.cells.length >= 4; })) ? 2 : 1;
          var glass=kill.some(function(c){return bellFor(G.board[c[1]][c[0]].t);});
          addCombo(cDelta,glass);
          if (spawn.length || G.chain >= 2) {
            setMascot('happy', 1100, G.chain >= 3 ? 'KOMBO ×' + G.chain + '!' : '');
            syncBuddy(true);
            if (!glass && spawn.length && G.chain === 1) sfxSide('chuckle');
          }
        }
        if (SW) {   // the sticker by the size of what happened, over the cleared cells; a plain three gets none
          var kx = 0, ky = 0; kill.forEach(function (c) { kx += c[0]; ky += c[1]; }); kx /= kill.length; ky /= kill.length;
          if (G.chain >= 5) sticker('LEĢENDĀRI!', 'rose', true, false, kx, ky);
          else if (G.chain >= 4) sticker('IZCILI!', 'mint', true, false, kx, ky);
          else if (G.chain === 3) sticker('KOMBO ×3', 'sun', true, false, kx, ky);
          else if (G.chain === 2) sticker('KOMBO ×2', 'sun', false, false, kx, ky);
          else if (spawn.some(function (q) { return q.s === 'b'; })) sticker('IZCILI!', 'mint', true, false, kx, ky);
          else if (spawn.length) sticker('SUPER!', 'mint', false, false, kx, ky);
        } else if (G.chain >= 3) word(Math.min(3, G.chain - 2));
        if (G.chain >= 2) {                                           // a cascade: "x2", "x3" stamped where it fell, rising in pitch
          var sx = 0, sy = 0; kill.forEach(function (c) { sx += c[0]; sy += c[1]; });
          if (!SW) fx.stamp = { t: 'x' + G.chain, x: (sx / kill.length + 0.5) * CELL, y: (sy / kill.length + 0.5) * CELL, life: 0.4 };
          if (SW) burst(sx / kill.length, sy / kill.length, '#ffe066', 6, 0.4);
          if (G.chain >= 3) { var cb = 100 * (G.chain - 2); G.score += cb; if(!SW)floatText(sx / kill.length, sy / kill.length + 0.6, 'Kaskāde +' + cb, '#ffe066', 1.1); }
          if (G.chain >= 3) fx.shake = Math.max(fx.shake, 0.45);
        }
        clearCells(kill, spawn, [], tier, function () { resolve(null); });
      }
      // Capture the source artwork now. Gravity can replace its slot before the
      // light dies away. Never show a full-line blast for simply making a stripe.
      function highlightClear(events,spawn,cells) {
        if(!spotlight || FF || !cells.length)return;
        var line=events.find(function(f){return f.beam;});
        var flash=events.find(function(f){return f.zap || f.ring;});
        var born=spawn && spawn[0], row=false, col=false, point;
        if(flash && flash.zap && at(flash.zap[0],flash.zap[1])?.t===-1)line=null;
        if(line){
          row=line.beam==='row';
          col=!row;
          point=row?[line.from,line.i]:[line.i,line.from];
          var cross=events.find(function(f){return f.beam && f.beam!==line.beam &&
              (f.i===line.from || f.from===line.i);});
          if(cross){
            point=row?[cross.i,line.i]:[line.i,cross.i];
            row=col=true;
          }
        }else if(flash)point=flash.zap || flash.ring;
        else point=born?born.at:cells[cells.length>>1];
        var x=point[0], y=point[1], tile=born&&!line&&!flash?born:at(x,y);
        if(!tile || tile.t < -1)tile=at(cells[0][0],cells[0][1]);
        if(!tile || tile.t < -1)return;
        var t=tile.t, pic=t===-1?swBomb():born && !line && !flash && (tile.s==='h'||tile.s==='v')?stripedOf(t,tile.s):art(t);
        var power=line||flash||t===-1||G.chain>=4 ? 3 : born||G.chain>=2 ? 2 : 1;
        if(line||flash)sfxSide(line?'jet':'nova');
        var tint=syrup ? [0,2,1,1,3,4][t-11] : isDevil()?5:[3,0,2,1,4,1,5,5,1,2][t-14];
        spotlight.start({x:x,y:y,pic:pic,power:power,tint:t===-1?3:tint,row:row,col:col,
          syrup:!!syrup,cols:NX,rows:NY});
      }
      // A single, bounded timeline drives both the light front and the cells.
      // Scoring and board mutations remain a single transaction.
      function planImpact(events) {
        var lines={}, times=[], travel=180/Math.max(NX,NY);
        var moving=SW && !RM && !SIM && !FF;
        var charge=moving && events.some(function(f){return !!f.zap;}) ? 145 : 0;
        function hit(x,y,ms){
          var index=y*NX+x;
          if(times[index]==null || ms<times[index])times[index]=ms;
        }
        events.forEach(function(f){
          if(f.beam){
            var key=f.beam+f.i;
            if(lines[key])return;
            lines[key]=true;
            var row=f.beam==='row', start=f.from, n=row?NX:NY;
            fx.beams.push({kind:f.beam,i:f.i,from:start,life:1,wait:charge,travel:travel,latte:f.latte});
            if(moving)for(var j=0;j<n;j++)hit(row?j:f.i,row?f.i:j,charge+Math.abs(j-start)*travel);
          }
          if(f.zap){
            var a=f.zap, d=Math.hypot(a[2]-a[0],a[3]-a[1]);
            fx.beams.push({kind:'zap',p:a,life:1,travel:55+d*7});
            if(moving){hit(a[0],a[1],0);hit(a[2],a[3],charge);}
          }
          if(f.ring){
            var r=f.ring;
            fx.rings.push({x:r[0],y:r[1],r:r[2],life:1,wait:charge});
            if(moving)for(var y=0;y<NY;y++)for(var x=0;x<NX;x++){
              if(Math.max(Math.abs(x-r[0]),Math.abs(y-r[1]))<=r[2])
                hit(x,y,charge+Math.min(190,Math.hypot(x-r[0],y-r[1])*135/(r[2]+.5)));
            }
          }
        });
        return times;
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
          if (c.gift && (G.bonus || islandId>=0)) {
            var gift=c.gift;
            delete c.gift;
            var effect=gift==='gem'?islandId:-1;
            popAt(x,y,effect>=0?islePops[effect][effect>=workshopId?6:4]:gift==='clock'?'ring ffdf61 orbit':'ray 89ecff frost',true);
            if(effect===magicId){
              // Lightning links the three nearest moons, even across a gap.
              var moons=[];
              G.board.forEach(function(row,ty){row.forEach(function(tile,tx){
                if(tile && tile.t===17 && !seen[tx+','+ty] && !spawnAt[tx+','+ty])moons.push({x:tx,y:ty,d:(tx-x)**2+(ty-y)**2});
              });});
              moons.sort(function(a,b){return a.d-b.d;}).slice(0,3).forEach(function(q){
                fxs.push({zap:[x,y,q.x,q.y]});add(q.x,q.y);
              });
              tier='large';
            } else if(effect===workshopId && workshopPower()===1){
              var targets=[];
              G.board.forEach(function(row,ty){row.forEach(function(tile,tx){
                if(!tile || seen[tx+','+ty] || tile.t===HOLE || tile.t===BEAN || iceHit[tx+','+ty])return;
                var goal=tile.t===ICE || tile.t===CHOC || tile.t===BUBBLE || tile.lock || tile.glaze ||
                  tile.bottle || G.jelly[ty][tx] || (!G.goal.done && tile.t===G.goal.t);
                targets.push({x:tx,y:ty,order:(goal?0:NX+NY)+Math.abs(x-tx)+Math.abs(y-ty)});
              });});
              targets.sort(function(a,b){return a.order-b.order;}).slice(0,4).forEach(function(q){
                fxs.push({zap:[x,y,q.x,q.y]});add(q.x,q.y);
              });
              tier='large';
            } else if(effect===workshopId && workshopPower()===2){
              [[x,y],[NX-1-x,NY-1-y]].forEach(function(p){
                fxs.push({ring:[p[0],p[1],1]});
                for(var dy=-1;dy<=1;dy++)for(var dx=-1;dx<=1;dx++)add(p[0]+dx,p[1]+dy);
              });
              tier='large';
            } else if(effect===workshopId && c.t>=0){
              G.board.forEach(function(row,yy){row.forEach(function(tile,xx){
                if(tile.t!==c.t || seen[xx+','+yy])return;
                fxs.push({zap:[x,y,xx,yy]});add(xx,yy);
              });});
              tier='large';
            } else if(effect===0 || effect===2 || effect===3 || effect===4){
              if(effect===0)fxs.push({ring:[x,y,1]});
              if(effect===2 || effect===4)fxs.push({beam:'row',i:y,from:x});
              if(effect===2)fxs.push({beam:'row',i:y?y-1:1,from:x});
              if(effect===4)fxs.push({beam:'col',i:x,from:y});
              if(effect===3){
                var middle=Math.min(NX-2,Math.max(1,x));
                for(var lane=middle-1;lane<=middle+1;lane++)fxs.push({beam:'col',i:lane,from:y});
              }
              for(var yy=0;yy<NY;yy++) for(var xx=0;xx<NX;xx++){
                if(effect===0 ? Math.max(Math.abs(x-xx),Math.abs(y-yy))===1 :
                  effect===2 ? yy===y || yy===(y?y-1:1) :
                  effect===3 ? Math.abs(xx-Math.min(NX-2,Math.max(1,x)))<=1 : xx===x || yy===y) add(xx,yy);
              }
              tier='large';
            } else if (gift==='clock'||effect===5) {
              grantBoardMoves(2, x, y, '#ffe185', 1.25);
            } else {
              fxs.push({ring:[x,y,2]});
              for(var diag=-NX;diag<=NX;diag++) if(diag) {
                if(at(x+diag,y+diag))fxs.push({zap:[x,y,x+diag,y+diag]});
                if(at(x+diag,y-diag))fxs.push({zap:[x,y,x+diag,y-diag]});
                add(x+diag,y+diag); add(x+diag,y-diag);
              }
              tier='large';
            }
          }
          if (spawnAt[key] || c.spent) return;                       // a new special born here stays; a spent one does nothing more
          if (c.gold) goldGot++;
          if (c.s === 'h') { fxs.push({ beam: 'row', i: y, from: x }); for (var i = 0; i < NX; i++) add(i, y); tier = 'large'; }
          else if (c.s === 'v') { fxs.push({ beam: 'col', i: x, from: y }); for (var j = 0; j < NY; j++) add(x, j); tier = 'large'; }
          else if (c.s === 'w') { fxs.push({ ring: [x, y, 1] }); for (var yy = y - 1; yy <= y + 1; yy++) for (var xx = x - 1; xx <= x + 1; xx++) add(xx, yy); tier = 'large'; }
          else if (c.t === -1) {                                     // a bomb set off by others: the most common colour
            var count = PCOL.map(function () { return 0; }); G.board.forEach(function (r) { r.forEach(function (q) { if (q.t >= 0) count[q.t]++; }); });
            var col = count.indexOf(Math.max.apply(null, count));
            for (var by = 0; by < NY; by++) for (var bx = 0; bx < NX; bx++) if (G.board[by][bx].t === col) { fxs.push({ zap: [x, y, bx, by] }); add(bx, by); }
            tier = 'large';
          }
        }
        list.forEach(function (c) { add(c[0], c[1]); });
        if(G.brew && !G.rushing){
          var pour=syrup.barista.match(G.brew,cells,G.board);
          if(pour){
            var inlet=pour.at, outlet=pour.out;
            if(outlet){
              fxs.push({zap:[inlet[0],inlet[1],outlet[0],outlet[1]]});
              fxs.push({beam:'row',i:outlet[1],from:outlet[0],latte:true});
              for(var spout=0;spout<NX;spout++)add(spout,outlet[1]);
              tier='large';
            }
            if(!SIM && !FF){
              popAt(inlet[0],inlet[1],G.brew.kind==='foam'?'bubble 8befff float':'drop ffac3d swirl',!!outlet);
              glassBell(syrup.bells[Math.min(5,G.brew.got)],0);
              if(pour.layer)floatText(inlet[0],inlet[1],G.brew.got+'. kārta!', '#ffdc81',1.1);
            }
          }
        }
        var chain = Math.max(1, G.chain), gain = 0;
        // ice/obsidian/cinnamon, chocolate, donut/flame glaze, Devil iron cages, flames & King/Devil bubble: adjacent matches hit blockers or lift the bubble
        var cageHit = {};
        cells.forEach(function (c) {
          if (G.flames && G.flames[c[1]] && G.flames[c[1]][c[0]]) { G.flames[c[1]][c[0]] = 0; burst(c[0], c[1], '#ff8822', 8, 0.38); gain += 30; }
          [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
            var nx = c[0] + d[0], ny = c[1] + d[1], q = at(nx, ny);
            if (!q) return;
            if (q.t === ICE || q.t === CHOC) iceHit[nx + ',' + ny] = [nx, ny];
            if (q.glaze) glazeHit[nx + ',' + ny] = [nx, ny];
            if (isDevil() && q.lock) cageHit[nx + ',' + ny] = [nx, ny];
            if (G.flames && G.flames[ny] && G.flames[ny][nx]) { G.flames[ny][nx] = 0; burst(nx, ny, '#ff9830', 6, 0.35); gain += 20; }
            if (q.t === BUBBLE) q.lift = true;
          });
          // match directly beneath a King/Devil Bubble (within 2 rows) also lifts it upward
          for (var uy = c[1] - 1; uy >= Math.max(0, c[1] - 2); uy--) { var ub = at(c[0], uy); if (ub && ub.t === BUBBLE) ub.lift = true; }
        });
        Object.keys(cageHit).forEach(function (k) {
          var q = cageHit[k], b = G.board[q[1]][q[0]];
          if (!b || !b.lock) return;
          b.lock = false; G.lockLeft = Math.max(0, G.lockLeft - 1); gain += 50; lockBreak(q[0], q[1]);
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
        var impact=planImpact(fxs);
        var sweeping=spotlight && fxs.length>0;
        highlightClear(fxs,spawn,cells);
        var bottlesHit = [], inLiq = 0, aboveLiq = 0, liqTop = SW && G.soda > 0 ? NY - G.soda : NY;
        cells.forEach(function (c) {
          if (G.jelly[c[1]][c[0]]) {
            if (G.jelly[c[1]][c[0]] === 2 && G.jCrack && G.jCrack[c[1]]) G.jCrack[c[1]][c[0]] = 1;
            G.jelly[c[1]][c[0]]--;
            if (!G.jelly[c[1]][c[0]]) { G.jellyLeft--; if (G.jCrack && G.jCrack[c[1]]) G.jCrack[c[1]][c[0]] = 0; }
            gain += 50; jellyBreak(c[0], c[1]);
          }
          var p = G.board[c[1]][c[0]];
          if (p && p.bottle) bottlesHit.push([c[0], c[1], p.t]);
          if (SW && !SIM && p) {
            if (p.t === 15 && friendIndex(p.t)<0) metaTrack('donuts', 1);   // (15 is the pink donut; 17, counted here before, is the yellow sweet)
            if (p.t === 21) metaTrack('devils', 1);
          }
          if (SW && G.soda > 0) {
            if (c[1] + 0.5 >= liqTop) { inLiq++; sodaSplash(c[0], c[1], isMagma() ? '#ff8828' : isFrozen() ? '#7ce8ff' : '#ec68f8', 4); }
            else aboveLiq++;
          }
          if (!spawnAt[c[0] + ',' + c[1]] && p.t === G.goal.t) { G.goal.got++; if (fx.fly.length < 4) fx.fly.push({ t: p.t, x: c[0], y: c[1], age: -(impact[c[1]*NX+c[0]]||0)/1000 }); }
          gain += 10 * chain;
        });
        // Shared boss damage. Matching the opponent's weakness doubles the tile damage.
        if (SW && G.bossMax > 0 && G.bossHp > 0 && cells.length) {
          var weakHits = 0;
          cells.forEach(function (c) { var bp = G.board[c[1]][c[0]]; if (bp && (bp.t === 21 || bp.t === 22 || (G.def.chief && bp.t===G.def.chief.weak))) weakHits++; });
          var bDmg = cells.length * 2 + weakHits * 2 + (spawn || []).length * 10 + (tier === 'big' ? 10 : tier === 'medium' ? 4 : 0);
          var beforeHit=G.bossHp;
          G.bossHp = Math.max(0, G.bossHp - bDmg);
          if(G.def.tide && beforeHit>G.bossMax/2 && G.bossHp<=G.bossMax/2 && G.bossHp>0){
            G.stream=G.def.tide;
            if(!SIM){
              glassBell(syrup.bells[1],0);
              sticker('PAISUMS!', 'rose',true,false,NX/2,2);
            }
          }
          if (!SIM) {
            var bossOn = BOSS_HOLE(NX >> 1, 0) && G.hole[0][NX >> 1], bcx = (NX >> 1) * CELL, bcy = CELL;   // his slot's middle
            if (bossOn) { fx.bossHit = 1; floatText((NX >> 1) - 0.5, 1.3, '-' + bDmg, '#ffcf48', 1.35); cells.slice(0, 3).forEach(function (c) { var bp2 = G.board[c[1]][c[0]]; if (bp2 && bp2.t >= 0 && fx.fly.length < 6) fx.fly.push({ t: bp2.t, x: c[0], y: c[1], age: 0, tx: bcx, ty: bcy, boss: true }); }); }
            else floatText(cells[0][0], Math.max(0.4, cells[0][1] - 0.35), '-' + bDmg, '#ffcf48', 1.35);
            var bEl = w.el.querySelector('.sw-chip.sw-bossbar');
            if (bEl) { bEl.classList.remove('is-hit'); void bEl.offsetWidth; bEl.classList.add('is-hit'); }
            if (G.bossHp === 0) { fx.word = { text: (syrup ? G.def.chief : theBoss()).name + ' uzveikts!', life: 1.2 }; sfxSide('fallen'); fx.shake = .8; if (spotlight && bossOn) spotlight.add('nova', { x1: NX >> 1, y1: 1, size: 8.5, duration: 1.1, ink: theBoss().ink || '#ff5542' }); }
          }
        }
        if (SW && !SIM && (spawn || []).length) metaTrack('specials', spawn.length);
        if (bottlesHit.length) {
          bottlesHit.forEach(function (bh) {
            if (G.bottlesNeed) G.bottlesGot = (G.bottlesGot || 0) + 1;
            if (G.soda != null && G.soda < NY) G.soda = Math.min(NY, G.soda + 1.05);
            gain += 100;
            popAt(bh[0],bh[1],isMagma()?'fire ffb438 jet':isFrozen()?'crystal 9defff jet':'bubble 72eaff jet');
            sodaSplash(bh[0], bh[1], isMagma() ? '#ff8828' : isFrozen() ? '#7ce8ff' : (PCOL[bh[2]] || '#f062e8'), 10);
            floatText(bh[0], bh[1] - 0.25, isMagma() ? 'Magma ↑' : isFrozen() ? 'Ledus ↑' : 'Soda ↑', isMagma() ? '#ffd066' : isFrozen() ? '#aef0ff' : '#ffb6fa', 1.25);
          });
          sodaWave = Math.min(1.6, sodaWave + 0.85); if (!SIM) sodaRipple(bottlesHit[0][0], 1.5);
          snd('special', 2, 0.72);
        } else if (SW && G.soda > 0 && cells.length) {
          if (inLiq && !SIM) sodaRipple(cells[0][0], .8);
          // Dynamic liquid tide: matches inside the liquid raise it, matches above lower it (min 1 row so liquid stays alive)
          if (inLiq > aboveLiq && G.soda < NY - 0.6) {
            G.soda = Math.min(NY - 0.6, G.soda + 0.4);
            sodaWave = Math.min(1.3, sodaWave + 0.45);
          } else if (aboveLiq > inLiq && G.soda > 1) {
            G.soda = Math.max(1, G.soda - 0.35);
            sodaWave = Math.min(1.1, sodaWave + 0.32);
          }
        }
        gain += (spawn || []).length * 60;
        if (SW && comboX2 > 0 && gain > 0) {
          gain *= 2;
          comboX2--;
          if (comboX2 <= 0) { comboX2 = 0; comboVal = 0; }
          paintCombo();
        }
        G.score += gain;
        if (!G.goal.done && G.goal.got >= G.goal.need) { G.goal.done = true; G.score += 1000; floatText(NX / 2 - 0.5, NY / 2, '+1000', '#1db954', 1.8); snd('goal'); }
        if (!G.jellyDone && G.jellyLeft === 0) { G.jellyDone = true; G.score += 2000; floatText(NX / 2 - 0.5, NY / 2 + 1, '+2000', '#ff5fb0', 1.8); fx.word = { text: 'Visa želeja!', life: 1 }; snd('goal', 1); }
        if (goldGot) { grantBoardMoves(goldGot * 2, cells[0][0], cells[0][1], '#ffcf3a', 1.5); snd('gold'); }
        paintBar();
        // the feedback, by tier
        var cx = 0, cy = 0; cells.forEach(function (c) { cx += c[0]; cy += c[1]; }); cx /= cells.length; cy /= cells.length;
        // every kind of piece cleared shows its own effect, large, in the middle of its pieces
        // (js/page/coffee-fx.js: the gorilla, the claws, the wings, the blast...); more than a plain
        // three also says the drink's line
        var byT = {};
        cells.forEach(function (c) { var q = G.board[c[1]][c[0]]; if (q && q.t >= 0) (byT[q.t] = byT[q.t] || []).push(c); });
        Object.keys(byT).slice(0, 3).forEach(function (t) { var cs = byT[t], m = cs[(cs.length / 2) | 0]; drinkFx(m[0], m[1], +t, tier !== 'small'); });
        var popMs=tier==='small'?105:128, duration=popMs;
        var hits=cells.map(function(c){
          var x=c[0], y=c[1], tile=G.board[y][x], t=tile.t;
          var delay=impact[y*NX+x]||0;
          var slot=isleArt?isleSlot(t):-1;
          var style=t===-1?'star fff4ad orbit':classicPops[t];
          if(syrup && t>=11 && t<=16)style=syrup.pops[t-11];
          if(slot>=0)style=altTiles && altTiles[slot]?expeditionPops[islandId][slot]:islePops[islandId][slot];
          if(friendIndex(t)>=0)style=friendPops[friendIndex(t)];
          duration=Math.max(duration,delay+popMs);
          return {x:x,y:y,p:tile,t:t,delay:delay,style:style,born:!!spawnAt[x+','+y],fired:false};
        });
        if(workshop && !FF && !SIM)workshop.send(hits,chain);
        if (SW && cells.length) fx.bubbles.push({ x: cx, y: cy, n: gain, life: 1, chain:chain, wait: Math.max(0,duration-popMs) });
        if (tier === 'medium') fx.shake = Math.max(fx.shake, SW ? 0.08 : 0.35);
        if (tier === 'large') { fx.shake = Math.max(fx.shake, SW ? 0.18 : 0.8); fx.flash = SW ? 0.06 : 0.5; if (!SW) fx.stopUntil = performance.now() + 28; }
        var mPan = (cx / Math.max(1, NX - 1) - 0.5) * 0.72;
        var bell=null;
        if(SW && !SIM && !FF && !sfxOff) {
          if(byT[G.goal.t])bell=bellFor(G.goal.t);
          for(var bi=0;!bell && bi<hits.length;bi++)bell=bellFor(hits[bi].t);
        }
        if(bell) glassBell(bell,mPan);
        else if(!FF) {
          snd('match',Math.min(8,chain-1),1,mPan);
          if(tier==='medium')sfxSide('bloom',Math.min(5,chain-1));
          if(tier==='large'){snd('special',Math.min(4,chain-1),1,mPan);sfxSide('bloom',Math.min(5,chain));}
        }
        // the pieces swell and fade, the specials born pop in with an overshoot (fast, snappy feel)
        tween(duration, function (k) {
          hits.forEach(function(h){
            var u=(k*duration-h.delay)/popMs;
            if(u<0 || h.born)return;
            u=Math.min(1,u);
            if(!h.fired && u>=.16){
              h.fired=true;
              var col=h.t===-1?'#ffffff':h.t<0?'#d8f3ff':PCOL[h.t];
              if(SW && h.style && h.t!==CHOC && !SIM && !RM && !FF){
                if(!sweeping || h.t===-1)popAt(h.x,h.y,h.style,h.t===-1);
                col=stampFor(h.style).color;
              }
              if(!SIM && !FF)burst(h.x,h.y,col,sweeping ? 2 : SW && h.style ? 4 : 7,tier==='small' ? .26 : .4);
              if(!SW)fx.bubbles.push({x:h.x,y:h.y,n:10*chain,life:1});
            }
            if(SW){
              var v=Math.max(0,(u-.29)/.71), shrink=v*v*(3-2*v);
              var peak=RM?1:1.15;
              h.p.k=u<.29 ? 1+(peak-1)*Math.sin(u/.29*Math.PI*.5) : peak-(peak-.12)*shrink;
              h.p.a=1-shrink;
            }else{h.p.k=1+u*.4;h.p.a=1-u;}
          });
        }, function () {
          cells.forEach(function (c) {
            var s = spawnAt[c[0] + ',' + c[1]];
            G.board[c[1]][c[0]] = s ? { t: s.t, s: s.s === 'b' ? '' : s.s, dy: 0, k: 0.2, a: 1, sq: 0, born: true } : null;
            if (s && s.s === 'b') G.board[c[1]][c[0]].t = -1;
          });
          var born = [];
          G.board.forEach(function (r) { r.forEach(function (p) { if (p && p.born) { born.push(p); p.born = false; } }); });
          if (born.length) tween(165, function (k) { born.forEach(function (p) { p.k = .2 + .8 * backOut(k); }); }, null);
          fall(done);
        });
      }
      var oldPic = {};
      function drinkFx(x, y, t, say) {
        if (syrup) return;
        if(friendIndex(t)>=0 || (isleArt && isleSlot(t)>=0))return;
        var F = window.MkCoffeeFx;
        if (C2 && !DRINKS[t]) return;   // 2.0: a sweet blooms on the board (swFx), no cut picture over the page
        if (!HQ || !F || !F.burst || document.querySelectorAll('.mk-cfx').length > 150) return;   // a long cascade: no more than the page can carry
        var r = cv.getBoundingClientRect(), u = r.width / NX;
        // an old piece has no drink's effect of its own: its picture is cut in two, in its colour
        if (!DRINKS[t] && !oldPic[t]) oldPic[t] = '<img src="' + PIECES[t].toDataURL() + '" alt="" style="display:block;width:100%;height:100%">';
        F.burst(r.left + (x + 0.5) * u, r.top + (y + 0.5) * u, DRINKS[t], Math.round(u * 1.1), oldPic[t], PCOL[t], true, say);
      }
      function bez(x1, y1, x2, y2) { return function (t) { var lo = 0, hi = 1, m, x; for (var i = 0; i < 12; i++) { m = (lo + hi) / 2; x = 3 * m * (1 - m) * (1 - m) * x1 + 3 * m * m * (1 - m) * x2 + m * m * m; if (x < t) lo = m; else hi = m; } m = (lo + hi) / 2; return 3 * m * (1 - m) * (1 - m) * y1 + 3 * m * m * (1 - m) * y2 + m * m * m; }; }
      var swapEase = bez(.28, .04, .26, 1);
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
        // guarantee enough bottles on the board while soda/magma/frozen goal still needs bottles
        var needBotNow = SW && G.bottlesNeed ? Math.min(2, Math.max(0, G.bottlesNeed - (G.bottlesGot || 0))) : 0;
        if (needBotNow > 0 && bottlesOn() < needBotNow) {
          var candB = [], magOnly = isMagma(), fzOnly = isFrozen(), mt2 = magmaBotT(), fzT2 = G.set && G.set.indexOf(23) >= 0 ? 23 : 18;
          for (var by2 = 0; by2 < NY; by2++) for (var bx2 = 0; bx2 < NX; bx2++) {
            var bc2 = G.board[by2][bx2];
            if (!bc2 || bc2.s || bc2.lock || bc2.glaze || bc2.timer || bc2.bottle) continue;
            if (magOnly ? bc2.t === mt2 : fzOnly ? bc2.t === fzT2 : ((bc2.t >= 18 && bc2.t <= 20) || bc2.t === 23)) candB.push(bc2);
          }
          while (bottlesOn() < needBotNow && candB.length) {
            var pickB = candB.splice((G.rnd() * candB.length) | 0, 1)[0];
            if (!pickB.bottle) pickB.bottle = true;
          }
        }
        var start = moved.map(function (c) { return c.dy; });
        // A single clock for each fall. Short drops settle first, without delaying the next cascade.
        var soft = SW && !RM && !SIM && !FF && maxD>0;
        var travel = soft ? Math.min(265, 105 + Math.sqrt(maxD) * 51) : Math.min(220, 92 + maxD * 22);
        tween(travel, function (k) {
          for (var j=0; j<moved.length; j++) {
            var dist=start[j], t=soft ? Math.min(1,k*(1+.14*(1-Math.abs(dist)/maxD))) : k;
            var progress=dist>0 ? 1-(1-t)*(1-t) : t*t;
            if (soft) {
              // Reverse gravity slows near the surface. Airborne pieces accelerate toward the tray.
              progress=dist>0 ? t*(1.55-.55*t) : t*(.23+.77*t);
            }
            moved[j].dy=dist*(1-progress);
          }
        }, function () {
          var impact=soft ? .46 : (SW ? 0 : .42);
          for(var j=0;j<moved.length;j++){
            moved[j].dy=0;
            moved[j].sq=start[j]>0 ? -impact*.65 : impact;
          }
          if(impact && moved.length)tween(soft?94:28, function(k){
            var settle=soft ? (1-k)*(1-k)*Math.cos(4*k) : 1-k;
            for(var j=0;j<moved.length;j++)moved[j].sq=settle===0?0:impact*(start[j]>0?-.65:1)*settle;
          });
          snd('land');
          done();
        });
      }
      function afterMove() {
        if(workshop && workshop.magic)workshop.reflect();
        if (!hasMove()) { shuffle(); fx.flash = 0.4; kick(); }
        if (G.rushing) { G.rushing = false; if (G.def) levelDone(); else levelUp(); return; }
        if (G.def) {
          var free = G.free; G.free = false;
          if (levelMet()) { if (SIM) { G.over = true; G.result = 'win'; return; } if (G.moves > 0) sugarRush(); else levelDone(); return; }
          if (free) return;
          if(G.brew && G.brew.kind==='foam')G.brew.turn++;
          if (tickTimers()) { G.over = true; if (SIM) { G.result = 'bomb'; return; } swOver('bomb'); return; }
          spreadChoc();
          if (G.moves <= 0) { if (SIM) { G.over = true; G.result = 'lose'; return; } swOver(); }
          else bossTurn();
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
        if (SW) { saveStars(mainId(G.level), G.rushed >= 6 ? 3 : G.rushed >= 3 ? 2 : 1); G.rushed = 0; G.extraUsed = false; }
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
          ['Pārsteigumi: +2 gājieni', function () { for (var i = 0; i < 3; i++) { var c = take(); if (c) c.gold = true; } }],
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
      // Cap the animation at ten stripes. All moves left at victory still earn points,
      // including when closing the window fast-forwards the animation.
      var MOVE_POINTS = 250;
      function grantBoardMoves(count, x, y, color, size) {
        // Moves won by automatic explosions after victory cannot be played.
        // Score them as cascade points, keeping G.rushed for the player's own finish.
        var cashOut = G.def && G.rushing;
        if (cashOut) G.score += count * MOVE_POINTS;
        else G.moves += count;
        if (!SIM) floatText(x, y, cashOut ? '+' + fmtScore(count * MOVE_POINTS) + ' p.' : '+' + count, color, size);
      }
      function moveBonusLine() {
        return G.rushed ? '<small>Atlikušie gājieni ' + G.rushed + ' × ' + MOVE_POINTS
          + ' = +' + fmtScore(G.rushed * MOVE_POINTS) + '</small>' : '';
      }
      function sugarRush() {
        if (G.rushing) return;                                        // once per level
        busy = true; G.rushing = true; G.rushed = G.moves;
        var n = Math.min(G.moves, 10), i = 0;
        fx.word = { text: 'Saldais fināls!', life: 1 };
        var rushBoard=G;
        var step = rushStep = function () {
          if (G!==rushBoard || !wins.candy || !G.rushing || rushStep !== step) return;
          if (i >= n) {
            rushStep = null; // finishNow can also run while the final cascade is resolving
            var left = []; G.board.forEach(function (r, y) { r.forEach(function (c, x) { if (special(c)) left.push([x, y]); }); });
            G.chain = 2; clearCells(left, null, [], 'large', function () { busy = true; resolve(null); });
            return;
          }
          var plain = []; G.board.forEach(function (r, y) { r.forEach(function (c, x) { if (c && c.t >= 0 && !c.s && !c.lock) plain.push([x, y]); }); });
          var q = plain[(G.rnd() * plain.length) | 0];
          if (q) { var c = G.board[q[1]][q[0]]; c.s = G.rnd() < 0.5 ? 'h' : 'v'; c.k = 1.5; tween(220, function (k) { c.k = 1 + 0.5 * (1 - backOut(k)); }, null); burst(q[0], q[1], PCOL[c.t], 6); }
          // Endless mode carries its remaining moves into levelUp, as before.
          var count = G.def ? Math.ceil(G.moves / (n - i)) : 1;
          G.moves -= count;
          G.score += count * (G.def ? MOVE_POINTS : 60);
          paintBar(); snd('rush', i);
          i++; if (!G.moves) i = n; if (FF) step(); else setTimeout(step, 70);
        };
        setTimeout(step, 240);
      }
      // A shared PC can have an older board, or fail to persist the new level.
      var sessionLevel = 0;
      function levelsBest() {
        return {level: Math.max(sessionLevel, Number(store(lvKey()).level) || 0)};
      }
      function saveLevels() {
        if (G.level > levelsBest().level) { try { localStorage.setItem(lvKey(), JSON.stringify({ level: G.level })); } catch (_e) {} }
      }
      /* ── SW: who plays, the shared records, the levels' map, the boosters (design/gdd/konfektes-speletaji.md) ──
         The PC at work is shared: the player is chosen at the door ("Kas spēlē?"), and each player keeps their own level,
         stars and boosters on this computer; the level and the points also go to minka-api (/api/candy/players), so the
         records are everyone's. The levels are a known number (MAX_LV), in episodes of ten, drawn as a map. */
      // IDs 1001..1270 already belong to island records. Never renumber an existing save.
      function mainId(lv) { return lv > 1000 ? lv + 1000 : lv; }
      var MAX_LV = 2000, PLAYER_KEY = 'minkaCandyPlayerV1', BOARD_KEY = 'minkaCandyBoardV1', BOOST_KEY = 'minkaCandyBoostV1', META_KEY = 'minkaCandyMetaV1';
      var BIOMES = [
        { name: 'Limonādes upe', cls: 'b-soda', w: 3, mascot: 'assets/candy/nog/pufs-happy.webp?v=1', ribbon: '#9E3AD6' },
        { name: 'Ledus želejas kalni', cls: 'b-ice', w: 2, mascot: 'assets/candy/nog/pufs-frozen.webp?v=1', ribbon: '#2E98E6' },
        { name: 'Virtuļu glazūras ieleja', cls: 'b-berry', w: 0, mascot: 'assets/candy/nog/koro-tired.webp?v=1', ribbon: '#E84892' },
        { name: 'Dēmonu vulkāns', cls: 'b-devil', w: 4, mascot: 'assets/candy/s/devil.webp?v=3', ribbon: '#D92B2B' },
        { name: 'Piparmētru lagūna', cls: 'b-mint', w: 1, mascot: 'assets/candy/nog/pufs-happy.webp?v=1', ribbon: '#18A88C' },
        { name: 'Sarmas virsotnes', cls: 'b-ice', w: 2, mascot: 'assets/candy/nog/pufs-frozen.webp?v=1', ribbon: '#2E98E6' },
        { name: 'Medus un vafeļu ieleja', cls: 'b-berry', w: 0, mascot: 'assets/candy/nog/koro-tired.webp?v=1', ribbon: '#E84892' },
        { name: 'Magmas cietoksnis', cls: 'b-devil', w: 4, mascot: 'assets/candy/s/devil.webp?v=3', ribbon: '#D92B2B' },
        { name: 'Burbuļu līcis', cls: 'b-soda', w: 3, mascot: 'assets/candy/nog/pufs-happy.webp?v=1', ribbon: '#9E3AD6' },
        { name: 'Kristāla ledāji', cls: 'b-ice', w: 2, mascot: 'assets/candy/nog/pufs-frozen.webp?v=1', ribbon: '#2E98E6' },
        { name: 'Pankūku pļavas', cls: 'b-berry', w: 0, mascot: 'assets/candy/nog/koro-tired.webp?v=1', ribbon: '#E84892' },
        { name: 'Vulkāna tronis', cls: 'b-devil', w: 4, mascot: 'assets/candy/s/devil.webp?v=3', ribbon: '#D92B2B' }
      ];
      // Later main-map episodes share the islands' pieces, scenery and bonus tile.
      // Keep the original objective, seed, stars, boss and level number.
      function cubeVisit(lv){
        // Once in twenty levels up to 199, then twice, as often as the witch (the user, 2026-12-20):
        // 8, 39, 59 ... 199, 204, 219, 224, 239 ... The second slot is the only plain level left in
        // each twenty. It skips the hand-authored devil at 19, every boss, devil, frozen, witch,
        // workshop, chest and island visit.
        if(lv===8)return 1;
        if(!(lv%20===19 && lv>=39) && !(lv%20===4 && lv>=204))return 0;
        return 2+Math.floor((lv-39)/20)+(lv>=204 ? Math.floor((lv-204)/20)+1 : 0);
      }
      // After the introduction each pair of episodes has three workshop
      // visits and two witch visits. The existing moon boards stay in place.
      function workshopSlot(lv){return lv>=6 && lv%5===1;}
      function moonLevel(lv){return lv>=29 && lv%20===9;}
      function magicLevel(lv){return moonLevel(lv) || (lv>=36 && lv%20===16);}
      function portalLevel(lv){return workshopSlot(lv) && !magicLevel(lv);}
      function chapterIsland(lv){
        return lv>=201?Math.floor((lv-201)/10)%workshopId:-1;
      }
      function excursion(lv){
        return lv>=24 && lv<=194 && lv%10===4 ? (lv-24)/10 : -1;
      }
      function routeIsland(lv,def){
        // A saved deal predating the witch keeps its original art and bonus.
        if(magicLevel(lv) && (!def || def.magic))return magicId;
        var visit=excursion(lv);
        if(visit>=0)return visit%workshopId;
        return workshopSlot(lv)?workshopId:chapterIsland(lv);
      }
      function biomeFor(lv) {
        var i=chapterIsland(lv);
        if(i>=0)return {name:islands[i][0],cls:'b-isle',w:'isle'+i,mascot:islandIcon(i),ribbon:['#087887','#1667ab','#b73d22','#9a4f18','#be3178','#027f95','#b6471c'][i]};

        return BIOMES[Math.floor((Math.max(1, lv) - 1) / 10) % BIOMES.length];
      }
      function chestAt(lv) { return lv === 10 || (lv >= 15 && lv % 10 === 5); }
      var QUESTS_DEF = [
        { id: 'q_lv', title: 'Izej 2 līmeņus', key: 'levels', need: 2, coins: 80, boost: false },
        { id: 'q_dn', title: 'Savāc 25 rozā virtuļus', key: 'donuts', need: 25, coins: 60, boost: false },
        { id: 'q_sp', title: 'Izveido 4 speciālās konfektes', key: 'specials', need: 4, coins: 90, boost: true },
        { id: 'q_dv', title: 'Savāc 15 dēmoniņus', key: 'devils', need: 15, coins: 100, boost: false }
      ];
      var VILLAGE_PETS = [
        { id: 'green',  name: 'Zaļais Pūkainītis', unlock: 1,  img: 'assets/candy/ui/buddy-green.webp?v=2',  joy: 'assets/candy/ui/buddy-green-joy.webp?v=2',  power: 'stripe', pLabel: 'Svītrainā',  pIco: 'assets/candy/d/p15h.webp?v=1', needBase: 12, role: 'Iedod svītrainu konfekti. Aktivizē to, lai notīrītu rindu vai kolonnu.', effect: 'Svītrainā konfekte' },
        { id: 'frozen', name: 'Ledus Pūkainītis',  unlock: 2,  img: 'assets/candy/ui/buddy-frozen.webp?v=4', joy: 'assets/candy/ui/buddy-frozen-joy.webp?v=4', power: 'smart',  pLabel: 'Sit šķērsli', pIco: 'assets/candy/d/ice2.webp?v=1', needBase: 13, role: 'Noņem vienu šķēršļa kārtu. Ja šķēršļu nav, iedod svītrainu konfekti.', effect: 'Noņem 1 šķēršļa kārtu' },
        { id: 'orange', name: 'Ragainītis',        unlock: 11, img: 'assets/candy/ui/buddy-orange.webp?v=2', joy: 'assets/candy/ui/buddy-orange-joy.webp?v=2', power: 'wrap',   pLabel: '3×3 bumba',     pIco: 'assets/candy/d/bomb.webp?v=1', needBase: 14, role: 'Iedod bumbu. Aktivizē to, lai notīrītu 3×3 rūtiņas.', effect: '3×3 bumba' },
        { id: 'devil',  name: 'Uguns Dēmoniņš',    unlock: 13, img: 'assets/candy/ui/buddy-devil.webp?v=2',  joy: 'assets/candy/ui/buddy-devil-joy.webp?v=2',  power: 'fire',   pLabel: 'Svītrainā + sitiens',      pIco: 'assets/candy/s/boss.webp?v=2', needBase: 14, role: 'Iedod svītrainu konfekti. Bosam papildus atņem 10 dzīvības punktus.', effect: 'Svītrainā, bosam −10' }
      ];
      var PET_HATS = [
        { id: 'chef',    name: 'Pavāra cepure',   price: 120, img: 'assets/candy/ui/hat-chef.webp?v=1' },
        { id: 'party',   name: 'Ballītes cepure', price: 150, img: 'assets/candy/ui/hat-party.webp?v=1' },
        { id: 'glasses', name: 'Zvaigžņu brilles',price: 180, img: 'assets/candy/ui/hat-glasses.webp?v=1' },
        { id: 'crown',   name: 'Zelta kronis',    price: 220, img: 'assets/candy/ui/hat-crown.webp?v=1' }
      ];
      var COIN_ICO = '<img class="sw-mcoin" src="assets/candy/ui/ico-coin.webp?v=1" alt="">';
      var DONUT_ICO = '<img class="sw-mdonut" src="assets/candy/d/p15.webp?v=1" alt="">';
      function metaKey() { return META_KEY + '|' + (player || '?'); }
      function metaLoad() {
        var m = store(metaKey());
        if (!m || typeof m !== 'object' || m.coins == null) {
          m = { coins: 350, spinDay: '', chests: {}, donuts: 12, fed: {}, villageDay: '', qDay: today, qProg: { levels: 0, donuts: 0, specials: 0, devils: 0 }, qClaim: {}, winStreak: 0, activePet: 'green', hats: {}, petHat: {}, epClaim: {} };
        }
        if (!m.chests) m.chests = {};
        if (!m.fed) m.fed = {};
        if (!m.hats) m.hats = {};
        if (!m.petHat) m.petHat = {};
        if (!m.epClaim) m.epClaim = {};
        if (!m.activePet) m.activePet = 'green';
        if (m.winStreak == null) m.winStreak = 0;
        if (m.donuts == null) m.donuts = 12;
        if (m.qDay !== today) { m.qDay = today; m.qProg = { levels: 0, donuts: 0, specials: 0, devils: 0 }; m.qClaim = {}; }
        if (!m.qProg) m.qProg = { levels: 0, donuts: 0, specials: 0, devils: 0 };
        if (!m.qClaim) m.qClaim = {};
        return m;
      }
      function metaSave(m) { keep(metaKey(), m); }
      var metaFlushT = 0, metaPending = null;
      function metaTrack(k, n) {
        if (syrup) return;
        if (!SW || SIM) return;
        metaPending = metaPending || {};
        metaPending[k] = (metaPending[k] || 0) + (n || 1);
        if (!metaFlushT) metaFlushT = setTimeout(function () {
          metaFlushT = 0;
          var mp = metaPending; metaPending = null; if (!mp) return;
          var m = metaLoad();
          Object.keys(mp).forEach(function (kk) {
            if (kk === 'donuts') m.donuts = (m.donuts || 0) + mp[kk];
            m.qProg[kk] = (m.qProg[kk] || 0) + mp[kk];
          });
          metaSave(m);
        }, 350);
      }
      function totalStarsEarned() {
        var st = starsOf(), sum = 0;
        Object.keys(st).forEach(function (k) { sum += Math.min(3, +st[k] || 0); });
        return sum;
      }
      var player = nice(store(PLAYER_KEY).name), choosing = false, boardCache = null, armed = null;
      // the roster's names come in capitals: shown (and kept) as a name is written, "Alfa Tests"
      function nice(n) { n = String(n || '').trim(); return n === n.toLocaleUpperCase('lv') ? n.toLocaleLowerCase('lv').replace(/(^|[\s-])(\S)/g, function (m, a, b) { return a + b.toLocaleUpperCase('lv'); }) : n; }
      function lvKey() { return LV_KEY + (player ? '|' + player : ''); }
      function animals() { try { return (window.MinkaAnimals || window.parent.MinkaAnimals)() || []; } catch (_e) { return []; } }
      function isAnonPlayer(name) {
        var n = String(name || '').trim();
        return !n || /^Anonīm(ā|ais) /i.test(n) || animals().some(function (a) { return a.name === n; });
      }
      // a shared PC: a person's name is not kept from one opening to the next (the door offered "Turpināt: <name>" on every
      // computer that name had played on); only an anonymous animal goes on, so its level stays with this computer
      if (player && !animals().some(function (a) { return a.name === player; })) player = '';
      function ava(name) {
        var a = animals().filter(function (x) { return x.name === name; })[0]; if (a) return a.emoji;
        var p = String(name || '?').trim().split(/\s+/); return ((p[0] || '?').charAt(0) + (p[1] ? p[1].charAt(0) : '')).toUpperCase();
      }
      // Use the same identity for the door, the world selector, the route and scores.
      // A side-card image has no textContent, and personal emoji can arrive after the roster.
      function faceHtml(name, raw) {
        if (!name) return '';
        var e = '', id, E3 = window.MinkaEmoji3D;
        try {
          if (!raw && window.__minkaGetAllWorkers) {
            var aw = window.__minkaGetAllWorkers();
            raw = (aw.rg || []).concat(aw.rd || []).find(function (x) { return nice(x) === name; });
          }
          if (window.MinkaEmoji) e = window.MinkaEmoji.get(raw || name) || window.MinkaEmoji.get(name) || '';
        } catch (_e) {}
        if (!e) {
          var cards = document.querySelectorAll('.mk-side-card[data-worker]');
          for (var i = 0; i < cards.length; i++) {
            if (nice(cards[i].dataset.worker) !== name) continue;
            var el = cards[i].querySelector('.mk-emoji-side');
            if (!el) continue;
            var img = el.querySelector('img[src]');
            if (img && img.src) return '<img alt="" draggable="false" src="' + esc(img.src) + '">';
            e = el.dataset.mkEmoji || el.textContent.trim();
            if (e) break;
          }
        }
        try { id = e && E3 && E3.decode ? E3.decode(e) : null; } catch (_e) {}
        if (id) return '<img alt="" draggable="false" src="' + esc(new URL(E3.url(id, 128), location.href).href) + '">';
        var clean = e.replace(/\uDB40[\uDC00-\uDC7F]/g, '').trim();
        if (clean) return esc(clean);
        if (isAnonPlayer(name)) return esc(ava(name));
        var choices = ['🐬','🦋','🐳','🐧','🐨','🐸','🦊','🐼','🦉','🐝','🐙','🐢','🐯','🐞','🦄','🐠'];
        var hash = 0;
        for (var k = 0; k < name.length; k++) hash = (hash * 31 + name.charCodeAt(k)) >>> 0;
        return choices[hash % choices.length];
      }
      function refreshFaces() {
        w.el.querySelectorAll('.sw-face[data-x]').forEach(function (b) {
          b.querySelector('i').innerHTML = faceHtml(b.dataset.x.slice(2));
        });
        if (player) w.el.querySelectorAll('.sw-lvava,.sw-pin,.sw-who .sw-ava,.sw-sstat.is-who .sw-ava').forEach(function (el) {
          el.innerHTML = faceHtml(player);
        });
      }
      document.addEventListener('minka:personal-emoji', refreshFaces);
      function paintWho() {
        var b = w.el.querySelector('[data-c="who"]'); if (!b) return;
        b.querySelector('.sw-ava').innerHTML = player ? faceHtml(player) : '?';
        b.title = b.ariaLabel = player ? 'Spēlē ' + player + '. Mainīt spēlētāju' : 'Kas spēlē?';
        var lw = w.el.querySelector('.sw-lvwho'); if (lw) lw.textContent = player ? String(player).trim().split(/\s+/)[0] : '';   // (the large view shows who plays, beside the level)
        var la = w.el.querySelector('.sw-lvava'); if (la) la.innerHTML = faceHtml(player);
      }
      // the records: the server's list with this computer's own entries over it (higher wins), best level first
      function loadBoard(onRemote) {
        var a = api();
        var merge = function (list) {
          var local = store(BOARD_KEY);
          var by = {};
          (list || []).forEach(function (p) { if (p && p.name) by[p.name] = { name: p.name, level: +p.level || 1, points: +p.points || 0 }; });
          Object.keys(local).forEach(function (n) { var l = local[n], s0 = by[n]; by[n] = { name: n, level: Math.max(s0 ? s0.level : 1, +l.level || 1), points: Math.max(s0 ? s0.points : 0, +l.points || 0) }; });
          boardCache = Object.keys(by).map(function (k) { return by[k]; }).sort(function (x, y) { return y.points - x.points || y.level - x.level || x.name.localeCompare(y.name,'lv'); });
          paintLiveLb();
          return boardCache;
        };
        if (!a) return Promise.resolve(merge([]));
        return a.apiFetch('/api/candy/players').then(function (r) { return r.json(); }).then(function (d) { if (d && d.ok && onRemote) onRemote(); return merge(d && d.ok ? d.players : []); }, function () { return merge([]); });
      }
      function boardOf(name) { return (boardCache || []).filter(function (p) { return p.name === name; })[0] || null; }
      // a level made: the player's level and points to this computer and to everyone's records
      // The outbox: a made level (its own id, so a retry is never counted twice: minka-api candy_plays) and the player's
      // progress wait on this computer until the server has them; sent at once, again on open and when the net returns.
      var OUT_KEY = 'minkaCandyOutboxV1', outBusy = false, islandRetryAt = 0, outRetry, outDelay = 5000;
      function retryPlays(delay) {
        if (!w.el.isConnected) return;
        clearTimeout(outRetry);
        outRetry = setTimeout(sendOut, delay || outDelay);
        outDelay = Math.min(120000, outDelay * 2);
      }
      function outbox(item) { var q = store(OUT_KEY).q || []; if (item.k === 'prog') q = q.filter(function (x) { return !(x.k === 'prog' && x.name === item.name); }); q.push(item); keep(OUT_KEY, { q: q.slice(-300) }); sendOut(); }
      function progOf(name) {
        var st = {}, lv = 1;
        try { st = JSON.parse(localStorage.getItem(STARS_KEY + '|' + name) || '{}') || {}; lv = (JSON.parse(localStorage.getItem(LV_KEY + '|' + name) || 'null') || {}).level || 1; } catch (_e) {}
        // The upload queue can run before the optional coffee script has finished loading.
        var cw = window.MinkaCoffeeWorld ? window.MinkaCoffeeWorld.getProg(name) : store('minkaCoffeeWorldV1')[name];
        return cw ? { lv: lv, st: st, cw: { unlocked: cw.unlocked, stars: cw.stars, beans: cw.beans, cups: cw.cups, bestScore: cw.bestScore || 0, scores: cw.scores || {} } } : { lv: lv, st: st };
      }
      function sendOut() {
        clearTimeout(outRetry);
        var a = api(), q = store(OUT_KEY).q || [];
        if (!a || outBusy || !q.length) return;
        var it = q.find(function (item) { return !(item.level>1000 && Date.now()<islandRetryAt); });
        if (!it) { retryPlays(Math.max(1000,islandRetryAt-Date.now())); return; }
        outBusy = true;
        var req = it.k === 'prog' ? ['/api/candy/progress', { name: it.name, data: progOf(it.name) }] : ['/api/candy/players', { name: it.name, level: it.level, score: it.score, stars: it.stars, playId: it.id }];
        a.apiFetch(req[0], { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(req[1]) }).then(async function (r) {
          // kept for another try: no login, too many, the server down; dropped: a request the server will never take
          if (!r.ok && it.level>1000 && r.status===400) {
            // Keep the result during a staggered rollout to an older worker.
            var failed = await r.json().catch(function(){return {};});
            if (failed.error==='bad level') {
              islandRetryAt = Date.now()+60000;
              outBusy = false; sendOut(); return;
            }
          }
          if (!r.ok && (r.status < 400 || r.status >= 500 || r.status === 401 || r.status === 408 || r.status === 429)) throw new Error('later');
          var left = (store(OUT_KEY).q || []).filter(function (x) { return x !== it && !(x.id && x.id === it.id) && !(x.k === 'prog' && it.k === 'prog' && x.name === it.name && x.at === it.at); });
          keep(OUT_KEY, { q: left }); outDelay = 5000; outBusy = false; sendOut();
        }).catch(function () { outBusy = false; retryPlays(); });
      }
      // the player's progress from the server (another computer may have more stars or a further level): highest wins
      function pullProg(name) {
        var a = api(); if (!a) return Promise.resolve();
        return a.apiFetch('/api/candy/progress?name=' + encodeURIComponent(name), {
          signal: AbortSignal.timeout(5000)
        }).then(function (r) { return r.json(); }).then(function (d) {
          if (!d || !d.ok || !d.data) return;
          var mine = progOf(name), st = mine.st, more = false;
          var best = store(personalKey(name)), next = Math.max(mine.lv, d.data.lv || 1);
          // A confirmed win can precede its progress upload. Skip island IDs.
          Object.keys(d.bests || {}).forEach(function (id) {
            best[id] = Math.max(best[id] || 0, d.bests[id]);
            var n = Number(id);
            if (n > 2000) n -= 1000;
            else if (n > 1000) return;
            if (Number.isInteger(n) && n > 0 && n <= MAX_LV) next = Math.max(next, n + 1);
          });
          keep(personalKey(name),best);
          Object.keys(d.data.st || {}).forEach(function (k) { if ((st[k] || 0) < d.data.st[k]) { st[k] = d.data.st[k]; more = true; } });
          // A finished leg also restores the route and medal on another computer.
          islands.forEach(function (_,i) {
            var key = islandKey(i,name), saved = store(key).done || 0;
            for (var j=ISLAND_SIZE; j>saved; j--) {
              if (st[1000+i*ISLAND_SIZE+j]) { keep(key,{done:j}); break; }
            }
          });
          if (more) keep(STARS_KEY + '|' + name, st);
          next = Math.min(MAX_LV, next);
          if (next > mine.lv) keep(LV_KEY + '|' + name, { level: next });
          if (d.data.cw && window.MinkaCoffeeWorld) window.MinkaCoffeeWorld.mergeRemoteProg(name, d.data.cw);
          var c = mine.cw, sc = d.data.cw || {};
          var cwMore = c && (c.unlocked > (sc.unlocked || 1) || c.beans > (sc.beans || 0) || c.cups > (sc.cups || 0) || (c.bestScore || 0) > (sc.bestScore || 0) ||
            Object.keys(c.scores || {}).some(function (lv) { return c.scores[lv] > ((sc.scores || {})[lv] || 0); }));
          if (Object.keys(st).length > Object.keys(d.data.st || {}).length || mine.lv > (d.data.lv || 1) || cwMore) outbox({ k: 'prog', name: name, at: Date.now() });
          return next;
        }).catch(function () {});
      }
      // every colleague's Kafijas sīrups progress into this computer's store (highest wins), for the coffee records
      function cwPullAll() {
        var a = api(), CW = window.MinkaCoffeeWorld;
        if (!a || !CW) return Promise.resolve(false);
        return a.apiFetch('/api/candy/progress?coffee=1', { cache: 'no-store' }).then(function (r) {
          if (!r.ok) return null;
          return r.json();
        }).then(function (d) {
          if (!d || !d.ok || !Array.isArray(d.players)) return false;
          d.players.forEach(function (p) { if (p && p.name && p.cw) CW.mergeRemoteProg(p.name, p.cw); });
          return true;
        }).catch(function () { return false; });
      }
      function personalKey(name) { return 'minkaCandyLevelBestsV1|' + name; }
      // A finished play belongs to its completion day. Pending requests retain their original day.
      function syncDay() {
        var day = rigaDay();
        if (day === today) return;
        today = day;
        var daily = store('minkaCandyDayV1|' + player);
        total = daily.day === day ? daily.points || 0 : 0;
        var high = store(BEST_KEY);
        best = high.day === day ? high.score || 0 : 0;
        w.el.querySelector('.pc98-best').textContent = best;
        social.top = null;
      }
      function recordPlay(score, stars) {
        syncDay();
        var id = G.bonus || mainId(G.level), key = G.daily ? 'd'+today : id;
        var best = store(personalKey(player)), was = best[key] || 0, gain = Math.max(0, score - was);
        if (gain) { best[key] = score; keep(personalKey(player),best); }
        var latest = store('minkaCandyDayV1|' + player);
        total = Math.max(total, latest.day === today ? latest.points || 0 : 0) + score;
        keep('minkaCandyDayV1|' + player, {day:today, points:total});
        social.post(total);
        if (!player || G.daily) return was;
        var b = store(BOARD_KEY), r = b[player] || { level: 1, points: 0, games: 0 };
        var mine = boardOf(player), oldRank = mine ? boardCache.indexOf(mine) : Infinity;
        r.level = Math.max(r.level, levelsBest().level || 1);
        r.points = Math.max(r.points || 0, mine ? mine.points : 0) + gain;
        r.games = (r.games || 0) + 1; b[player] = r; keep(BOARD_KEY, b);
        try { window.dispatchEvent(new CustomEvent('minkaCandyPlayed')); } catch (_e) {}
        if (!boardCache) boardCache = [];
        if (!mine) { mine = {name:player}; boardCache.push(mine); }
        mine.level = r.level; mine.points = r.points;
        boardCache.sort(function (a,b) { return b.points - a.points || b.level - a.level; });
        paintLiveLb();
        if (boardCache.indexOf(mine) < Math.min(oldRank,3)) sfxSide('overtake');
        // Always submit the full best candidate. The server independently computes the gain.
        outbox({ k:'play', id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10), name:player, level:id, score:score, stars:stars });
        outbox({ k:'prog', name:player, at:Date.now() });
        return was;
      }
      var sweetBooted = false;
      function enterSweet(opts, onReady) {
        if(syrup)window.MinkaCoffeeWorld.closeAll(w.el.querySelector('.sw-candy.sw-hud'));
        var sc = w.el.querySelector('.sw-candy.sw-hud');
        var finish = function () {
          if (!wins.candy) return;
          choosing=false;
          if (sc) sc.classList.remove('is-idle-gate');
          newLevel(opts); if (w.refit) w.refit(); kick(); draw();
          if (onReady) onReady();
        };
        if (!sweetBooted) {
          sweetBooted = true;
          drinkPieces().then(function (ok) {
            if (!wins.candy) return;
            if (ok) striped = {};
            finish();
          });
          return;
        }
        finish();
      }
      // The portal borrows the same canvas, pointer handlers, match resolver and FX loop.
      // No second animator or save slot in the main campaign.
      function playSyrup(mode) {
        finishNow();
        var sc=w.el.querySelector('.sw-candy.sw-hud'), wasChoosing=choosing, prior=G, owner=runOwner, theme=curTheme;
        var oldCombo=[comboVal,comboX2,comboLastAt], oldIsland=[islandId,isleArt,altTiles,friends];
        if(workshop){workshop.close();workshop=null;}
        islandId=-1; isleArt=altTiles=friends=null;
        comboX2=mode.full?3:0; comboVal=0; comboLastAt=performance.now();
        choosing=false; armed=null; busy=false; anim=[];
        syrup=mode; curTheme=mode.def.theme;
        sc.classList.remove('is-idle-gate');
        // Keep one interactive mascot and its handlers through compact/wide resizes.
        var king=sc.querySelector('.sw-mascot'), stack=king.parentNode;
        var slot=el('div','ks-king-slot',''), oldTitle=king.title;
        sc.appendChild(slot);
        king.title='Sīrupa karalis';
        king.setAttribute('aria-label',king.title);
        mode.placeKing=function(){
          var target=SIDEHUD ? stack : slot;
          if(king.parentNode!==target)target.appendChild(king);
        };
        mode.placeKing();
        setMascot('sit');
        sc.dataset.scene=mode.def.scene;
        sc.classList.add('is-syrup');
        sc.dataset.theme=curTheme;
        delete sc.dataset.look;
        var lbTitle=sc.querySelector('.sw-lb-head small'), originalTitle=lbTitle.textContent;
        lbTitle.textContent='Līmeņu punkti';
        mode.pops=['heart ff475c fan','bubble 72eaff orbit','star aff942 pulse','ray ffd733 swirl','crystal c67cff frost','heart ff86bd float'];
        mode.bells=[[523,.28,2.1],[659,.31,2.4],[784,.29,2.01],[587,.3,2.18],[880,.34,2.25],[1046,.25,2.1]];
        var meters=['.sw-rfloor','.sw-mini-strip'].map(function(selector){
          var meter=el('span','ks-latte','<img src="assets/candy/syrup/latte.webp" alt="Latte"><b></b>');
          meter.title='Trīs īpašās konfektes piepilda latte un notīra rindu'+(mode.def.coffee?' un kolonnu':'');
          var parent=sc.querySelector(selector);
          parent.insertBefore(meter,parent.lastElementChild);
          return meter;
        });
        mode.charge=function(n){
          meters.forEach(function(meter){
            if(n>0 && n!==meter._charge && busy) accent(meter.firstChild,n===3?1.22:1.13);
            meter._charge=n;
            meter.classList.toggle('is-charged',n===3);
            meter.style.setProperty('--charge',n*100/3+'%');
            meter.lastChild.textContent=n+'/3';
          });
        };
        var losses=store(syrupFailKey(mode.lv)).count || 0;
        newLevel({level:mode.lv,syrup:mode,seed:mode.seed,assist:losses>=2});
        w.refit();
        kick();
        mode.use=function(kind){
            if (busy || G.over || sheetUp() || !mode.toolbar().some(function(t){return t.key===kind && t.count;})) return;
            sel=drag=hint=null;
            if(kind==='syrup'||kind==='moka'){
              if(!mode.spend(kind))return;
              mode.armed=null;
              if(kind==='syrup')G.moves+=2; else comboX2+=3;
              snd('goal',1);
            } else mode.armed=mode.armed===kind?null:kind;
            paintBar();paintCombo();emitHud();saveRun();kick();
        };
        return {
          close:function(){
            sc.classList.add('is-idle-gate');
            finishNow();
            saveRun();
            meters.forEach(function(m){m.remove();});
            setMascot('sit');
            king.title=oldTitle;
            king.setAttribute('aria-label',oldTitle);
            stack.appendChild(king);
            slot.remove();
            delete sc.dataset.scene;
            sc.classList.remove('is-syrup');
            lbTitle.textContent=originalTitle;
            sc.dataset.theme=theme;
            sc.dataset.look=lookOf();
            cancelAnimationFrame(raf);raf=0;clearTimeout(idleT);
            anim=[];sel=drag=hov=hint=rushStep=null;busy=false;
            syrup=null; G=prior; runOwner=owner; curTheme=theme;
            comboVal=oldCombo[0];comboX2=oldCombo[1];comboLastAt=oldCombo[2];
            islandId=oldIsland[0];isleArt=oldIsland[1];altTiles=oldIsland[2];friends=oldIsland[3];
            choosing=wasChoosing;still=sodaStill=null;
            paintLiveLb();emitHud();
            if(G.board){syncChest();w.refit();}
          }
        };
      }
      function syrupBoost(pos){
        var x=pos[0],y=pos[1],tile=G.board[y]&&G.board[y][x],kind=syrup.armed;
        if(!tile||tile.t===HOLE||(kind==='grinder'&&tile.t<0)||!syrup.spend(kind))return;
        var cells=[],fxs=[];
        G.board.forEach(function(row,j){row.forEach(function(c,i){
          if(!c||c.t===HOLE)return;
          if(kind==='grinder'?c.t===tile.t:kind==='frother'?i===x||j===y:Math.abs(i-x)<=1&&Math.abs(j-y)<=1)cells.push([i,j]);
        });});
        if(kind==='frother')fxs.push({beam:'row',i:y,from:x},{beam:'col',i:x,from:y});
        syrup.armed=null;emitHud();G.free=true;G.streamDone=true;G.chain=0;busy=true;
        paintBar();
        clearCells(cells,null,fxs,'large',function(){ resolve(null); });
      }
      function openWorldSelector() {
        var sc = w.el.querySelector('.sw-candy.sw-hud');
        if (!SW || SIM || !sc || isAnonPlayer(player)) {
          enterSweet();
          return;
        }
        var go = function () {
          if (!wins.candy) return;
          if (!window.MinkaCoffeeWorld) { enterSweet(); return; }
          var pic = faceHtml(player);
          var mmHub = metaLoad();
          var vilDotHub = mmHub.villageDay !== today;
          var evDotHub = mmHub.spinDay !== today || QUESTS_DEF.some(function (q) { return !mmHub.qClaim[q.id] && (mmHub.qProg[q.key] || 0) >= q.need; });
          var coffeePlayer = player;
          window.MinkaCoffeeWorld.openSelector({
            playSyrup: playSyrup,
            host: sc,
            player: player,
            shortName: shortName(player),
            ava: ava(player),
            avatarHtml: pic,
            sweetLevel: levelsBest().level || 1,
            vilDot: vilDotHub,
            evDot: evDotHub,
            sfx: snd,
            openWho: function () { whoSheet(); },
            openTab: function (tab) {
              if (window.MinkaCoffeeWorld) window.MinkaCoffeeWorld.closeAll(sc);
              mapSheet(tab, false, true);
            },
            enterSweet: function (done) { enterSweet(null, done); },
            pullBoard: cwPullAll,
            onProgress: function () {
              // Keep Kafijas sīrups completely separate from Saldumu pasaule rating/scores!
              if (coffeePlayer) outbox({ k: 'prog', name: coffeePlayer, at: Date.now() });
            }
          });
          // Remove old door overlay only AFTER World Selector (.cw-ov) is already mounted on top (0-frame flash!)
          var oldDoor = sc.querySelector('.sw-over');
          if (oldDoor) oldDoor.remove();
        };
        if (window.MinkaCoffeeWorld) go(); else cwReady.then(go);
      }
      var selection;
      function choose(name) {
        player = name;
        sessionLevel = 0;
        syncDay();
        var dailyTotal = store('minkaCandyDayV1|' + name);
        total = dailyTotal.day === today ? dailyTotal.points || 0 : 0;
        paintLiveLb();
        keep(PLAYER_KEY, { name: name }); choosing = false;
        var known = boardOf(name), have = levelsBest().level || 0;   // another computer may have taken them further
        if (known && known.level > have) keep(lvKey(), { level: Math.min(MAX_LV, known.level) });
        paintWho(); paintBoost();
        var door = overEl;
        if (door) {
          door.setAttribute('aria-busy', 'true');
          var selected = Array.from(door.querySelectorAll('[data-x]')).find(function (b) { return b.dataset.x === 'p:' + name; });
          if (selected) selected.disabled = true;
        }
        var pending = cwReady.then(function () { sendOut(); return pullProg(name); }).catch(function () { return 0; });
        selection = pending;
        pending.then(function (level) {
          if (selected) selected.disabled = false;
          if (selection !== pending || wins.candy !== w || player !== name || overEl !== door) return;
          sessionLevel = level || 0;
          if (door) door.removeAttribute('aria-busy');
          openWorldSelector();
        });
      }
      // "Kas spēlē?" at the door: today's radiographers on duty as faces to tap; under them the last player's name (when it
      // is someone else), the anonymous play and the whole list (search)
      // A detached door used to retain the whole game until its last hop timer fired.
      var doorJobs = new Set();
      function runDoorJob(job) {
        if (document.hidden || job.due != null) return;
        job.due = performance.now() + job.delay;
        job.timer = setTimeout(function () { doorJobs.delete(job); job.fn(); }, job.delay);
      }
      function doorAfter(fn, delay) {
        var job = {fn:fn, delay:delay};
        doorJobs.add(job);
        runDoorJob(job);
      }
      function clearDoor() {
        doorJobs.forEach(function (job) { clearTimeout(job.timer); });
        doorJobs.clear();
      }
      function whoSheet() {
        closeCube();
        if (syrup) window.MinkaCoffeeWorld.closeAll(w.el.querySelector('.sw-candy.sw-hud'));
        choosing = true; armBoost(null);
        var sc0 = w.el.querySelector('.sw-candy.sw-hud');
        var day = window.MinkaMyAnimal ? window.MinkaMyAnimal() : '';
        // today's radiographers on duty, each with the picture from their own card on an M3 shape of its own, in its own colour (the user's picture)
        // and their first name: one tap and it is them
        var duty = [], onDuty = false;
        // anonymous play goes on under the animal this computer already played as (its level stays), else the day's one
        var anon = player && animals().some(function (a) { return a.name === player; }) ? player : day;
        try { duty = (window.__minkaGetDutyRosterForDate() || []).filter(function (p) { return p.role === 'rg'; }).map(function (p) { return p.name; }); } catch (_e) {}
        var faces = duty.map(function (raw, fi) {
          var n = nice(raw), first = n.split(' ')[0];
          if (n === player) onDuty = true;
          var same = duty.some(function (x) { return nice(x) !== n && nice(x).split(' ')[0] === first; });
          var label = same ? first + ' ' + (n.split(' ')[1] || '').charAt(0) : first;
          return '<button type="button" class="sw-face' + (n === player ? ' is-me' : '') + '" data-s="' + (fi % 6) + '" data-x="p:' + esc(n) + '" title="' + esc(n) + '"><i aria-hidden="true">' + faceHtml(n, raw) + '</i><span>' + esc(label) + '</span></button>';
        }).join('');
        var o = sheet('<div class="sw-doorbox">'
          + '<div class="sw-doortools"><button type="button" class="sw-chipb" data-x="board"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#rg-stats"/></svg>Rekordi</button></div>'
          + '<div class="sw-door-title">'
            + '<button type="button" class="sw-door-hero" title="Saldumu velniņš" aria-label="Saldumu velniņš"><img src="assets/candy/ui/door-devil-hero.webp?v=1" alt="" draggable="false"></button>'
            + '<img class="sw-door-logo" src="assets/candy/ui/door-logo-konfektes.webp?v=1" alt="Konfektes?" draggable="false">'
          + '</div>'
          + (faces ? '<div class="sw-faces" data-rows="' + (duty.length <= 4 ? 1 : 2) + '" style="--n:' + (duty.length <= 4 ? duty.length : Math.ceil(duty.length / 2)) + '">' + faces + '</div>' : '')
          + '<div class="sw-row2">' + (player && !onDuty && player !== anon ? '<button type="button" class="sw-go" data-x="p:' + esc(player) + '" aria-label="Turpināt: ' + esc(player) + '"><i class="sw-ava">' + faceHtml(player) + '</i><span>' + esc(player.split(/\s+/)[0]) + '</span></button>' : '')
          + '<div class="sw-door-options">'
          + (anon ? '<button type="button" class="sw-anonb' + (anon === player ? ' is-me' : '') + '" data-x="p:' + esc(anon) + '" title="' + esc(anon) + '"><i aria-hidden="true"></i>Anonīmi</button>' : '')
          + '<button type="button" class="sw-sq" data-x="find" title="Meklēt kolēģi" aria-label="Meklēt kolēģi"></button></div></div></div>',
          function (x) { if (x === 'find') findSheet(); else if (x === 'board') boardSheet(); else if (x === 'map') mapSheet(); else if (x.indexOf('p:') === 0) choose(x.slice(2)); }, true);
        var card = o.querySelector('.sw-card');
        // Switching players replaces the previous screen without exposing its board.
        if (player) o.classList.add('is-swap');
        card.classList.add('sw-door');
        // Playful click wiggle on the Logo Devil Hero!
        var heroBtn = card.querySelector('.sw-door-hero');
        if (heroBtn) {
          heroBtn.addEventListener('click', function (ev) {
            ev.stopPropagation();
            heroBtn.classList.remove('is-boing');
            void heroBtn.offsetWidth;
            heroBtn.classList.add('is-boing');
            snd('pop', 5, 0.6);
          });
        }
        // Animated Candy Kingdom side life: hopping/peeking clickable fluffy moskīši + REAL Konfektes candies + twinkling stars!
        var stage = document.createElement('div');
        stage.className = 'sw-door-bg';
        var cArt = 'assets/candy/';
        var cDefs = [
          // Left side: orange moskītis on sprinkle hill + green peeker behind lollipop hill + pink hopper on left biscuit bank
          { k: 0, mode: 'hop',  s: 'left:10%;bottom:24%;width:48px;height:48px;', wide: 1 },
          { k: 2, mode: 'peek', s: 'left:21%;top:51%;width:40px;height:40px;', wide: 1 },
          { k: 1, mode: 'hop',  s: 'left:22%;bottom:7%;width:42px;height:42px;', wide: 0 },
          // Right side: pink moskītis on biscuit path + orange peeker right in cupcake doorway + green peeker near bottom-right cream
          { k: 1, mode: 'hop',  s: 'right:21%;bottom:18%;width:48px;height:48px;', flip: 1, wide: 1 },
          { k: 0, mode: 'peek', s: 'right:18%;top:55%;width:40px;height:40px;', flip: 1, wide: 1 },
          { k: 2, mode: 'peek', s: 'right:6%;bottom:8%;width:38px;height:38px;', flip: 1, wide: 0 }
        ];
        var fDefs = [
          { img: 'd/p17.webp',  s: 'left:5%;top:11%;width:36px;height:36px;--dur:5.4s;--del:-1.2s;--dx:7px;--r0:-12deg;--r1:12deg;', wide: 1 },
          { img: 'd/p15.webp',  s: 'left:20%;top:15%;width:28px;height:28px;--dur:6.2s;--del:-2.8s;--dx:-6px;--r0:8deg;--r1:-10deg;', wide: 1 },
          { img: 'd/p14.webp',  s: 'left:8%;top:27%;width:24px;height:24px;--dur:5.0s;--del:-0.5s;--dx:5px;--r0:-8deg;--r1:10deg;', wide: 1 },
          { img: 'd/p17h.webp', s: 'right:5%;top:11%;width:36px;height:36px;--dur:5.8s;--del:-2.1s;--dx:-7px;--r0:12deg;--r1:-12deg;', wide: 1 },
          { img: 's/berry.webp',s: 'right:22%;top:14%;width:26px;height:26px;--dur:6.5s;--del:-3.5s;--dx:6px;--r0:-9deg;--r1:9deg;', wide: 1 },
          { img: 'd/p15h.webp', s: 'right:11%;top:25%;width:26px;height:26px;--dur:5.2s;--del:-1.6s;--dx:-5px;--r0:6deg;--r1:-10deg;', wide: 1 }
        ];
        var sDefs = [
          'left:11%;top:22%;--sz:15px;--dur:2.8s;--del:-0.4s;',
          'left:26%;top:12%;--sz:12px;--dur:3.4s;--del:-1.5s;',
          'left:14%;bottom:44%;--sz:13px;--dur:3.1s;--del:-2.1s;',
          'right:12%;top:24%;--sz:16px;--dur:2.9s;--del:-0.9s;',
          'right:25%;top:11%;--sz:12px;--dur:3.6s;--del:-2.4s;',
          'right:10%;bottom:38%;--sz:14px;--dur:3.2s;--del:-1.2s;'
        ];
        stage.innerHTML =
          fDefs.map(function (f) { return '<img class="sw-df' + (f.wide ? ' is-wide' : '') + '" src="' + cArt + candySpriteUrl(f.img) + '" alt="" draggable="false" style="' + f.s + '">'; }).join('')
          + sDefs.map(function (st0) { return '<i class="sw-ds" style="' + st0 + '"></i>'; }).join('')
          + cDefs.map(function (c, i) {
              return '<button type="button" class="sw-dc' + (c.wide ? ' is-wide' : '') + (c.flip ? ' is-flip' : '') + (c.mode === 'peek' ? ' is-hide' : '') + '" data-ci="' + i + '" data-kind="' + c.k + '" data-st="' + (c.mode === 'peek' ? 'peek' : 'idle') + '" style="' + c.s + '" aria-label="Pūkainītis"><i class="sw-dc-spr"></i><i class="sw-dc-dust"></i></button>';
            }).join('');
        card.insertBefore(stage, card.firstChild);
        // Staggered organic hop/peek timers (auto-stop the instant door closes!)
        stage.querySelectorAll('.sw-dc').forEach(function (el, idx) {
          var def = cDefs[idx], busy = false;
          function triggerPlay() {
            if (busy || !stage.isConnected) return;
            busy = true;
            el.classList.remove('is-hide', 'is-jump', 'is-dust');
            el.classList.add('is-peek');
            el.setAttribute('data-st', 'play');
            snd('pop', 2 + (idx % 4), 0.55);
            doorAfter(function () {
              if (!stage.isConnected) return;
              busy = false;
              if (def.mode === 'peek') { el.setAttribute('data-st', 'peek'); el.classList.remove('is-peek'); el.classList.add('is-hide'); }
              else el.setAttribute('data-st', 'idle');
            }, 780);
          }
          el.addEventListener('click', function (ev) { ev.stopPropagation(); triggerPlay(); });
          function tick() {
            if (!stage.isConnected) return;
            if (!busy) {
              if (def.mode === 'hop') {
                busy = true;
                el.setAttribute('data-st', 'jump'); el.classList.add('is-jump');
                doorAfter(function () {
                  if (!stage.isConnected) return;
                  el.classList.remove('is-jump'); el.setAttribute('data-st', 'land'); el.classList.add('is-dust');
                  doorAfter(function () {
                    if (!stage.isConnected) return;
                    el.setAttribute('data-st', 'idle'); el.classList.remove('is-dust'); busy = false;
                  }, 220);
                }, 360);
              } else {
                busy = true;
                el.setAttribute('data-st', 'peek'); el.classList.remove('is-hide'); el.classList.add('is-peek');
                doorAfter(function () {
                  if (!stage.isConnected) return;
                  el.classList.remove('is-peek'); el.classList.add('is-hide'); busy = false;
                }, 2400);
              }
            }
            doorAfter(tick, 3400 + Math.random() * 4800);
          }
          doorAfter(tick, 700 + idx * 950 + Math.random() * 1400);
        });
        if (sc0 && window.MinkaCoffeeWorld) window.MinkaCoffeeWorld.closeAll(sc0);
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
        var row = function (n) { var b = boardOf(n); return '<button type="button" class="sw-prow" data-x="p:' + esc(n) + '" data-n="' + esc(n.toLocaleLowerCase('lv')) + '"><i class="sw-ava">' + faceHtml(n) + '</i><span>' + esc(n) + '</span><small>' + (b ? 'Līmenis ' + b.level : '') + '</small></button>'; };
        var day = window.MinkaMyAnimal ? window.MinkaMyAnimal() : '', an = animals();
        an.sort(function (x, y) { return (y.name === day) - (x.name === day); });
        var o = sheet('<div class="sw-cardtools"><button type="button" class="sw-ib" data-x="back" title="Atpakaļ" aria-label="Atpakaļ"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H6m5-6-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div><b class="sw-head">Kas spēlē?</b>'
          + (player ? '<button type="button" class="sw-go" data-x="p:' + esc(player) + '"><i class="sw-ava">' + faceHtml(player) + '</i>Turpināt: ' + esc(player) + '</button>' : '')
          + '<input class="sw-find" type="search" placeholder="Meklēt vārdu" aria-label="Meklēt vārdu" autocomplete="off">'
          + '<div class="sw-plist">'
          + duty.map(row).join('')
          + (all.length ? '<h4>Visi</h4>' + all.map(row).join('') : '')
          + (an.length ? '<h4>Anonīmi</h4><div class="sw-anon">' + an.map(function (a) { return '<button type="button" class="sw-prow is-anon" data-x="p:' + esc(a.name) + '" data-n="' + esc(a.name.toLocaleLowerCase('lv')) + '" title="' + esc(a.name) + '"><i class="sw-ava">' + a.emoji + '</i><span>' + esc(a.name.replace(/^Anonīm(ā|ais) /, '')) + '</span></button>'; }).join('') + '</div>' : '')
          + '</div>', function (x) { if (x.indexOf('p:') === 0) choose(x.slice(2)); else whoSheet(); }, true);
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
        mapSheet('records', !!week);
      }
      function recordRow(i, name, detail, result, finished, label) {
        var medal = i < 3 ? '<i class="sw-lb-med" data-r="' + i + '" aria-hidden="true"></i>' : '';
        return '<li class="' + (name === player ? 'is-me ' : '') + (finished ? 'is-finished' : '') + '">'
          + '<b>' + medal + (i + 1) + '</b><i class="sw-ava">' + faceHtml(name) + '</i>'
          + '<span title="' + esc(name) + '">' + esc(shortName(name)) + '</span>'
          + '<em>' + (label ? '<span>' + label + ' </span>' : '') + esc(detail) + '</em><strong>' + result + '</strong></li>';
      }
      function updateRankLink(ol) {
        var panel = ol.closest('.sw-recs'), me = ol.querySelector('.is-me'), jump = panel.querySelector('.sw-rank-jump');
        var table = panel.querySelector('.sw-standings');
        if (!ol.dataset.loaded) { table.scrollTop = 0; ol.dataset.loaded = "1"; }
        jump.hidden = !me;
        if (me) {
          jump.textContent = 'Mana vieta (' + me.querySelector('b').textContent + ')';
          jump.onclick = function () {
            var header = table.querySelector('.sw-rank-head').offsetHeight;
            table.scrollTop = me.offsetTop - (table.clientHeight + header - me.offsetHeight) / 2;
          };
        }
      }
      // A day total can be reported by multiple devices or older app sessions.
      function dailyLeaders(rows) {
        var seen=new Map();
        (rows || []).forEach(function(row){
          var key=row.name.normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('lv');
          var prior=seen.get(key);
          if(!prior)seen.set(key,Object.assign({},row));
          else {
            prior.me=prior.me || row.me;
            prior.score=Math.max(prior.score,row.score);
          }
        });
        return Array.from(seen.values()).sort(function(a,b){return b.score-a.score;}).slice(0,10);
      }
      function periodBoard(o, mode) {
        var a = api(), ol = o.querySelector('.sw-board'), rev = 0, daily = mode === 'today';
        function message(text) { ol.innerHTML = '<li class="sw-bnone">' + text + '</li>'; }
        if (!a) { message('Lai skatītu kopīgos rekordus, pieslēdzies RG.'); return; }
        async function readPeriod() {
          var current = ++rev, day = rigaDay();
          try {
            var path = daily ? '/api/candy?day=' + day + '&name=' + encodeURIComponent(player || me.name || 'Anonīms') : '/api/candy/week';
            var response = await a.apiFetch(path), d = await response.json();
            if (!response.ok || !d.ok) throw Error();
            if (current !== rev || !ol.isConnected || day !== rigaDay()) return;
            var rows = daily ? dailyLeaders(d.top) : d.cup;
            if (!rows.length) message(daily ? 'Šodien vēl nav rezultātu.' : 'Šonedēļ vēl nav rezultātu.');
            else ol.innerHTML = rows.map(function (p,i) {
              var detail = daily ? (p.score === rows[0].score ? 'Līderis' : '−' + fmtScore(rows[0].score - p.score)) : p.days + (p.days === 1 ? ' diena' : ' dienas');
              return recordRow(i, p.name, detail, fmtScore(daily ? p.score : p.points));
            }).join('');
            window.MinkaRecords?.mark(ol,daily ? 'daily' : 'week',rows,daily ? day : d.from);
            updateRankLink(ol);
          } catch (_) {
            if (current === rev && ol.isConnected) {
              message('Nevar ielādēt. ');
              var button = document.createElement('button');
              button.type = 'button'; button.className = 'sw-chipb'; button.textContent = 'Mēģināt vēlreiz';
              button.onclick = function () { button.disabled = true; readPeriod(); };
              ol.firstElementChild.appendChild(button);
            }
          }
        }
        readPeriod();
        window.MinkaWatchBoard?.(ol, ['daily'], readPeriod);
      }
      /* ── MOŠĶĪŠU PASAULE: World Saga Map, Laimes Rats, Ciemats, Izaicinājumi, Rekordi ── */
      function sagaTopHtml(m, now, guestRec) {
        if (guestRec) {
          return '<div class="sw-saga-top">'
            + '<button type="button" class="sw-ib sw-sback" data-x="close" title="Atpakaļ" aria-label="Atpakaļ"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H6m5-6-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>'
            + '<b class="sw-saga-gtitle">Spēlētāju rekordi</b>'
            + '</div>';
        }
        var earned = syrup ? Object.values(syrup.progress().stars).reduce(function(a,v){return a+Number(v);},0) : totalStarsEarned(), cap = Math.min((MAX_LV + islandCount) * 3, Math.max(120, Math.ceil(now / 40) * 120, Math.ceil(earned / 120) * 120));
        if(syrup) cap=syrup.max*3;
        var pName = player ? (/^Anonīm/i.test(player) ? player : player.split(' ')[0]) : '';
        return '<div class="sw-saga-top">'
          + '<button type="button" class="sw-ib sw-sback" data-x="close" title="Atpakaļ" aria-label="Atpakaļ"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H6m5-6-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>'
          + (pName ? '<span class="sw-player-slot"><button type="button" class="sw-sstat is-who" data-x="who" aria-label="Mainīt spēlētāju, ' + esc(player) + '" title="' + esc(player + ' — mainīt spēlētāju') + '"><i class="sw-ava">' + faceHtml(player) + '</i><b>' + esc(pName) + '</b></button></span>' : '')
          + (syrup ? '<span class="sw-sstat is-coin" title="Sīrupa pilieni"><img src="assets/candy/syrup/drop.webp" alt=""><b>'+syrup.progress().beans+'</b></span>'
            : '<span class="sw-sstat is-coin" title="Monētas (izmanto +5 gājieniem vai veikalam)"><img src="assets/candy/ui/ico-coin.webp?v=1" alt=""><b>' + (m.coins || 0) + '</b></span>')
          + '<span class="sw-sstat is-star" title="Līmeņu un salu zvaigznes"><img src="assets/candy/ui/ico-star.webp?v=4" alt=""><b>' + earned + '<span class="sw-star-cap"> / ' + cap + '</span></b></span>'
          + '</div>';
      }
      function sagaNavHtml(tab, m) {
        var hasQuest = m.spinDay !== today || QUESTS_DEF.some(function (q) { return !m.qClaim[q.id] && (m.qProg[q.key] || 0) >= q.need; });
        var hasVil = m.villageDay !== today;
        var tabs = [
          ['map', 'Karte', 'assets/candy/syrup/nav-map.webp', false],
          ['village', 'Ciemats', 'assets/candy/syrup/nav-village.webp', hasVil],
          ['events', 'Izaicinājumi', 'assets/candy/syrup/nav-events.webp', hasQuest],
          ['records', 'Rekordi', 'assets/candy/syrup/nav-records.webp', false]
        ];
        return '<nav class="sw-saga-nav" aria-label="Spēles sadaļas">' + tabs.map(function (t) {
          return '<button type="button" class="sw-stab' + (tab === t[0] ? ' is-on' : '') + '" data-x="tab:' + t[0] + '" aria-pressed="' + (tab === t[0]) + '">'
            + '<span class="sw-stico"><img src="' + t[2] + '" alt="">' + (t[3] ? '<i class="sw-dot"></i>' : '') + '</span>'
            + '<b>' + t[1] + '</b></button>';
        }).join('') + '</nav>';
      }
      function sagaToast(host, msg) {
        var old = host.querySelector('.sw-stoast'); if (old) old.remove();
        var t = el('div', 'sw-stoast', msg);
        host.appendChild(t);
        setTimeout(function () { if (t.isConnected) t.remove(); }, 2200);
      }
      // Interactive Daily Spin Wheel ("LAIMES RATS")
      var SPIN_PRIZES = [
        { label: '+100', sub: 'Monētas', col: '#FF5E96', kind: 'coins', val: 100 },
        { label: 'Āmurs', sub: '+1 palīgs', col: '#8BD63C', kind: 'boost', val: 'hammer' },
        { label: '+50', sub: 'Monētas', col: '#FFD23F', kind: 'coins', val: 50 },
        { label: '+150', sub: 'Monētas', col: '#2FA7E0', kind: 'coins', val: 150 },
        { label: '+200', sub: 'Monētas', col: '#FF8A38', kind: 'coins', val: 200 },
        { label: 'Rentgens', sub: '+1 palīgs', col: '#54D67A', kind: 'boost', val: 'row' },
        { label: '+75', sub: 'Monētas', col: '#FF6B6B', kind: 'coins', val: 75 },
        { label: 'Roka', sub: '+1 palīgs', col: '#3CC8B8', kind: 'boost', val: 'hand' }
      ];
      function openSpinModal(card, onUpdate) {
        var oldT = card.querySelector('.sw-stoast'); if (oldT) oldT.remove();
        var oldM = card.querySelector('.sw-spin-back'); if (oldM) oldM.remove();
        var m = metaLoad(), free = m.spinDay !== today, spinning = false, curDeg = 0;
        // the wedges, each with its name along the spoke (read from the hub on the right half, towards it on the left: none upside down)
        var wedges = SPIN_PRIZES.map(function (pr, i) {
          var a0 = (i * 45 - 90) * Math.PI / 180, a1 = ((i + 1) * 45 - 90) * Math.PI / 180;
          var x0 = 100 + 92 * Math.cos(a0), y0 = 100 + 92 * Math.sin(a0);
          var x1 = 100 + 92 * Math.cos(a1), y1 = 100 + 92 * Math.sin(a1);
          var mid = i * 45 + 22.5;
          var px = 100 + 89 * Math.cos(a0), py = 100 + 89 * Math.sin(a0);
          return '<path d="M100 100 L' + x0.toFixed(1) + ' ' + y0.toFixed(1) + ' A92 92 0 0 1 ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + ' Z" fill="' + pr.col + '" stroke="#FFF6D6" stroke-width="1.6"/>'
            + '<text transform="rotate(' + mid + ' 100 100) translate(100 43) rotate(' + (mid < 180 ? -90 : 90) + ')" text-anchor="middle" dominant-baseline="central" fill="#FFFFFF" stroke="rgba(68,10,36,0.55)" stroke-width="2.6" paint-order="stroke" font-size="15" font-weight="900"' + (pr.label.length > 6 ? ' textLength="54" lengthAdjust="spacingAndGlyphs"' : '') + '>' + pr.label + '</text>'
            + '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="3.2" fill="#FFFDF5" stroke="#D88818" stroke-width="1.2"/>';
        }).join('');
        var wheelSvg = '<svg class="sw-wsvg" viewBox="0 0 200 200" aria-hidden="true">' + wedges + '<circle cx="100" cy="100" r="93" fill="none" stroke="#FFC93C" stroke-width="7"/><circle cx="100" cy="100" r="96.5" fill="none" stroke="#D67C10" stroke-width="1.5"/></svg>';
        var modal = el('div', 'sw-spin-back',
          '<div class="sw-spin-box">'
          + '<button type="button" class="sw-ib sw-spin-x" data-sp="close" title="Aizvērt" aria-label="Aizvērt"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H6m5-6-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>'
          + '<b class="sw-head">Laimes rats</b>'
          + '<div class="sw-wheel-wrap"><i class="sw-wptr" aria-hidden="true"></i><div class="sw-wheel">' + wheelSvg + '<em class="sw-whub">★</em></div></div>'
          + '<p class="sw-spin-res" aria-live="polite">' + (free ? 'Dienas grieziens gatavs' : 'Vēl viens grieziens: 100 monētas') + '</p>'
          + '<button type="button" class="sw-go sw-spin-go" data-sp="go">' + (free ? 'Griezt!' : 'Griezt (100 ' + COIN_ICO + ')') + '</button>'
          + '</div>');
        card.appendChild(modal);
        var wheel = modal.querySelector('.sw-wheel'), resEl = modal.querySelector('.sw-spin-res'), goB = modal.querySelector('.sw-spin-go');
        modal.addEventListener('click', function (e) {
          var b = e.target.closest('button'); if (!b) { if (e.target === modal && !spinning) modal.remove(); return; }
          if (b.dataset.sp === 'close') { if (!spinning) modal.remove(); return; }
          if (b.dataset.sp === 'go' && !spinning) {
            var mm = metaLoad(), isFree = mm.spinDay !== today;
            if (!isFree && (mm.coins || 0) < 100) { resEl.textContent = 'Nepietiek monētu (vajag 100)'; snd('no'); return; }
            if (isFree) mm.spinDay = today; else mm.coins -= 100;
            metaSave(mm); onUpdate();
            spinning = true; goB.disabled = true; resEl.textContent = 'Griežas…';
            var idx = (Math.random() * SPIN_PRIZES.length) | 0;
            var targetSegCenter = idx * 45 + 22.5;
            var extra = 360 * 5 + (360 - targetSegCenter) + ((Math.random() - 0.5) * 14);
            curDeg = Math.floor(curDeg / 360) * 360 + extra;
            wheel.style.transform = 'rotate(' + curDeg + 'deg)';
            var ticks = 0, tickIv = setInterval(function () { ticks++; snd('select', 0, 0.35); if (ticks >= 12) clearInterval(tickIv); }, 180);
            setTimeout(function () {
              clearInterval(tickIv);
              var pr = SPIN_PRIZES[idx], mm2 = metaLoad();
              if (pr.kind === 'coins') { mm2.coins = (mm2.coins || 0) + pr.val; }
              else if (pr.kind === 'boost') { var bb = boosts(); bb[pr.val] = Math.min(5, (bb[pr.val] || 0) + 1); saveBoosts(bb); }
              metaSave(mm2); onUpdate();
              snd('win');
              resEl.innerHTML = 'Tu laimēji: <b>' + pr.label + ' ' + pr.sub + '</b>';
              goB.innerHTML = 'Griezt vēlreiz (100 ' + COIN_ICO + ')';
              goB.disabled = false; spinning = false;
            }, 3100);
          }
        });
      }
      function mapSheet(activeTab, recWeek, fromHub) {
        if (syrup && busy) return;
        armBoost(null);
        var guestRec = !!(choosing || !player);
        var tab = guestRec ? 'records' : (activeTab || 'map'), week = !!recWeek;
        var host = SW && w.el.querySelector('.sw-candy.sw-hud') || w.el.querySelector('.pc98-well');
        var old = host.querySelector('.sw-over'); if (old) old.remove();
        var campaign=syrup, progress=campaign && campaign.progress();
        var now = progress ? progress.unlocked : Math.min(MAX_LV, Math.max(1, levelsBest().level || 1));
        var st = progress ? progress.stars : starsOf(), m0 = metaLoad();
        var o = el('div', 'sw-over sw-saga-over' + (old ? ' is-swap' : ''), '<div class="sw-card sw-mapcard sw-saga">' + sagaTopHtml(m0, now, guestRec) + '<div class="sw-saga-body"></div>' + (guestRec ? '' : sagaNavHtml(tab, m0)) + '</div>');
        host.appendChild(o);
        var ribbon=o.querySelector('.sw-wb-ribbon');
        if(ribbon)curveRibbon(ribbon);
        overEl = o; hint = null;
        var card = o.querySelector('.sw-card'), body = o.querySelector('.sw-saga-body'), io = null, resizeMap = null, pals = {};
        function stopMap() {
          if (io) io.disconnect();
          if (resizeMap) resizeMap.disconnect();
          io = resizeMap = null;
        }

        var refreshChrome = function () {
          if (!o.isConnected) return;
          var mm = metaLoad();
          var topEl = card.querySelector('.sw-saga-top'), navEl = card.querySelector('.sw-saga-nav');
          if (topEl) topEl.outerHTML = sagaTopHtml(mm, now, guestRec);
          if (navEl && !guestRec) navEl.outerHTML = sagaNavHtml(tab, mm);
          var spDot = card.querySelector('.sw-float-btn[data-x="spin"] .sw-dot');
          if (spDot) spDot.hidden = mm.spinDay === today;
        };
        var leave = function (fn) {
          stopMap();
          o.classList.add('is-out');
          setTimeout(function () { o.remove(); }, window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 160);
          if (fn) fn();
        };

        var renderMap = function () {
          stopMap();
          var limit=campaign?campaign.max:MAX_LV, regionFor=campaign?campaign.region:biomeFor;
          var bossAt=campaign?function(n){return n%5===0;}:isBossLevel;
          // The first five stops sit between the floating title and the dock.
          var mapH, mapW, bottom, top, STEP, firstStep, firstGap;
          var mm = metaLoad(), PER = 10, SECS = Math.ceil(limit / PER);
          function measureRoad() {
            mapH = body.clientHeight;
            mapW = body.clientWidth;
            var wide = mapW >= 900;
            bottom = Math.max(114, Math.min(290, Math.round(mapH * (wide ? .317 : .216))));
            top = Math.max(wide ? 106 : 144, Math.round(mapH * (wide ? .20 : .27)));
            // The first bend has more horizontal space than later stops. Fit it
            // under the title without shrinking the rest of the scrollable road.
            var room = mapH - bottom - top;
            STEP = Math.max(53, Math.min(128, Math.floor((room - (campaign ? 78 : 40)) / 4)));
            firstGap = Math.max(16, Math.min(39, Math.floor((room - 140) / 4)));
            firstStep = Math.max(34, Math.min(STEP, Math.floor((room - (campaign ? 2 : 1) * firstGap) / 4)));
          }
          measureRoad();
          var xOf = function (n) {
            var bend = Math.sin((n - 1) * Math.PI / 4);
            return 48 + bend * (mapW < 540 ? 23 : 17);
          };
          // Adjacent SVGs meet at the same half-level, under the shared cloud sign.
          // Reserve room for the boss caption and the player's pin in the road itself.
          var yOf = function (last, n) {
            var boss = bossAt(last);
            var y = (boss ? 74 : 56) + (last - n) * STEP;
            if (boss && n < last) y += 30;
            var firstBend = last === PER && n <= 5 && now <= 4;
            if (firstBend) y += (5 - n) * (firstStep - STEP);
            if (n <= last-5 && (campaign || last === PER)) y += top + (campaign && n < last-5 ? (firstBend ? firstGap : 38) : 0);
            if (now <= last && n <= now) y += firstBend ? firstGap : 40;
            if (last === limit) y += top + 36; // clear the fixed header and final sign
            return y;
          };
          var secHeight = function (first, last) { return yOf(last, first) + (first === 1 ? bottom : 72); };
          var piece = function (i) {
            var n0 = i * PER + 1, n1 = Math.min(limit, n0 + PER - 1), pts = [], nodes = '';
            var bm = regionFor(n0), height = secHeight(n0, n1);
            var point = function (n, y) { pts.push(xOf(n).toFixed(2) + ' ' + y); };
            if (n1 < limit) point(n1 + 0.5, 0);
            for (var level = n1; level > n0; level--) {
              var y = yOf(n1, level), dy = yOf(n1, level - 1) - y;
              for (var q = 0; q < 12; q++) point(level - q / 12, y + q * dy / 12);
            }
            point(n0, yOf(n1, n0));
            if (n0 > 1) point(n0 - 0.5, height);
            // Cute biome mascot standing beside the path!
            var mLv = n0 + 1, mX = xOf(mLv) > 50 ? 18 : 82, mY = yOf(n1, mLv);
            if (!campaign) nodes += '<img class="sw-biome-mascot" src="' + bm.mascot + '" alt="" style="left:' + mX + '%;top:' + mY + 'px" loading="lazy">';
            for (var n = n1; n >= n0; n--) {
              var boss = bossAt(n), dev = !campaign && isDevilLevel(n), s2 = st[mainId(n)] || 0, who = pals[n];
              var k = (n < now ? 'is-done' : n === now ? 'is-now' : 'is-lock') + (boss ? ' is-boss' : campaign ? '' : dev ? ' is-devil' : cubeVisit(n) ? ' is-cube' : magicLevel(n) ? ' is-magic' : portalLevel(n) ? ' is-workshop' : excursion(n)>=0 ? ' is-excursion' : '') + ' ' + bm.cls;
              var py = yOf(n1, n), px = xOf(n).toFixed(2);
              if (boss) {
                var chief=campaign && campaign.bossFor(n);
                var bossName=(chief||bossOf(n)).name;
                var bossPic=chief?'assets/candy/syrup/'+chief.icon+'.webp':bossOf(n).pic;
                nodes += '<button type="button" class="sw-node sw-bossnode ' + k + '" data-x="lv:' + n + '" style="left:' + px + '%;top:' + py + 'px"' + (n > now ? ' disabled aria-disabled="true"' : n===now ? ' aria-current="step"' : '') + ' aria-label="Līmenis ' + n + ': ' + bossName + '">'
                  + '<img class="sw-bossimg" src="' + bossPic + '" alt="">'
                  + '<span class="sw-bosslbl"><b>' + n + '.</b> ' + bossName + '</span>'
                  + (n < now || n===limit && s2 ? '<s>' + [0, 1, 2].map(function (d) { return '<u' + (d < (s2 || 1) ? ' class="on"' : '') + '></u>'; }).join('') + '</s>' : '')
                  + (n === now ? '<i class="sw-pin">' + faceHtml(player) + '</i>' : '')
                  + '</button>';
              } else {
                nodes += '<button type="button" class="sw-node ' + k + '" data-x="lv:' + n + '" style="left:' + px + '%;top:' + py + 'px"' + (n > now ? ' disabled aria-disabled="true"' : n===now ? ' aria-current="step"' : '') + ' aria-label="' + (campaign ? 'Līmenis ' : dev ? 'Dēmona līmenis ' : cubeVisit(n) ? 'Mura kubs, līmenis ' : magicLevel(n) ? islands[magicId][0]+', līmenis ' : portalLevel(n) ? 'Darbnīcas portāls, līmenis ' : excursion(n)>=0 ? islands[routeIsland(n)][0]+', līmenis ' : 'Līmenis ') + n + '"><b>' + n + '</b>'
                  + (n === now && !s2 ? '<span class="sw-starttag">SĀKT</span>' : '')
                  + (n < now || n===limit && s2 ? '<s>' + [0, 1, 2].map(function (d) { return '<u' + (d < (s2 || 1) ? ' class="on"' : '') + '></u>'; }).join('') + '</s>' : '')
                  + (n === now ? '<i class="sw-pin">' + faceHtml(player) + '</i>' : '')
                  + (who ? '<span class="sw-pals' + (xOf(n) > 50 ? ' is-left' : '') + (n - 1 === now ? ' is-up' : '') + '" title="' + esc(who.join(', ')) + '">' + who.slice(0, 2).map(function (nm) { return '<i class="sw-ava">' + faceHtml(nm) + '</i>'; }).join('') + (who.length > 2 ? '<em>+' + (who.length - 2) + '</em>' : '') + '</span>' : '')
                  + '</button>';
              }
              if (!campaign && chestAt(n)) {
                var cUnlocked = now > n, cClaimed = !!(mm.chests && mm.chests[n]);
                var cx = xOf(n) > 50 ? Math.max(15, xOf(n) - 26) : Math.min(85, xOf(n) + 26);
                nodes += '<button type="button" class="sw-chest' + (cClaimed ? ' is-open' : cUnlocked ? ' is-ready' : ' is-lock') + '" data-x="chest:' + n + '" style="left:' + cx.toFixed(1) + '%;top:' + py + 'px" title="' + (cClaimed ? 'Lāde atvērta' : cUnlocked ? 'Atvērt dārgumu lādi!' : 'Atslēdzas pēc ' + n + '. līmeņa') + '"><img src="assets/candy/ui/ico-chest.webp?v=4" alt="">' + (cUnlocked && !cClaimed ? '<em>Atvērt!</em>' : '') + '</button>';
              }
            }
            var d = 'M' + pts.join('L');
            return '<svg class="sw-way" viewBox="0 0 100 ' + height + '" preserveAspectRatio="none" aria-hidden="true"><path d="' + d + '"/><path d="' + d + '"/><path d="' + d + '"/></svg>' + nodes;
          };
          var html = '';
          for (var i2 = SECS - 1; i2 >= 0; i2--) {
            var lvStart = i2 * PER + 1, lvEnd = Math.min(limit, lvStart + PER - 1), bm2 = regionFor(lvStart);
            html += '<div class="sw-world ' + bm2.cls + '" data-w="' + bm2.w + '"><div class="sw-wbg" aria-hidden="true"></div>'
              + '<div class="sw-wname" style="--seam:' + xOf(lvEnd + 0.5).toFixed(2) + '%"><span style="--rb:' + bm2.ribbon + '"><b>' + esc(bm2.name.toUpperCase()) + '</b><small>' + lvStart + '–' + lvEnd + '</small></span></div>'
              + '<div class="sw-sec" data-s="' + i2 + '" style="height:' + secHeight(lvStart, lvEnd) + 'px"></div></div>';
          }
          var epIdx = Math.floor((now - 1) / PER);
          var epStart = epIdx * PER + 1, epEnd = Math.min(limit, epStart + PER - 1);
          var epDone = Math.max(0, Math.min(epEnd - epStart + 1, now - epStart + (now === limit && st[mainId(now)] ? 1 : 0)));
          // Check if any completed 10-level episode has an unclaimed Episode Race chest!
          var claimableEp = -1;
          for (var eci = 0; !campaign && eci < epIdx + (epDone === PER ? 1 : 0); eci++) { if (!mm.epClaim || !mm.epClaim[eci]) { claimableEp = eci; break; } }
          var epPct = Math.round(epDone / (epEnd - epStart + 1) * 100);
          var epBarHtml = '<div class="sw-ep-bar" style="--n:' + regionFor(now).name.length + '">'
            + '<img class="sw-ep-ico" src="' + (campaign?'assets/candy/syrup/nav-latte.webp':'assets/candy/ui/ico-race.webp?v=1') + '" alt="">'
            + '<button type="button" class="sw-ep-mid" title="Rādīt manu līmeni kartē" aria-label="Rādīt ' + now + '. līmeni. ' + esc(regionFor(now).name) + '. Pabeigti ' + epDone + ' no ' + (epEnd - epStart + 1) + '"><b>' + esc(regionFor(now).name) + '</b>'
            + '<span class="sw-ep-track"><i style="width:' + epPct + '%"></i><em>' + epDone + ' / ' + (epEnd - epStart + 1) + '</em></span></button>'
            + (!campaign && mm.winStreak > 0 ? '<span class="sw-ep-streak" title="Uzvaru sērija — Super-Starts!"><img src="assets/candy/ui/ico-streak.webp?v=1" alt=""><b>×' + mm.winStreak + '</b></span>' : '')
            + (claimableEp >= 0 ? '<button type="button" class="sw-vbtn sw-ep-claim" data-x="epclaim:' + claimableEp + '" title="Saņemt ' + (claimableEp+1) + '. epizodes balvu">Lāde</button>' : '')
            + '</div>';
          body.innerHTML = '<div class="sw-map-shell">'
            + epBarHtml
            + '<div class="sw-float-acts">'
            + '<button type="button" class="sw-float-btn" data-x="spin" title="Laimes rats" aria-label="Laimes rats"><img src="assets/candy/ui/ico-wheel.webp?v=3" alt=""><b>Laimes rats</b><i class="sw-dot"' + (mm.spinDay === today ? ' hidden' : '') + '></i></button>'
            + '</div>'
            + '<div class="sw-map" tabindex="0" aria-label="Līmeņu karte">' + html + '</div></div>';
          var map = body.querySelector('.sw-map'), fill = function (sec) { if (!sec.firstChild) sec.innerHTML = piece(+sec.dataset.s); };
          var curIdx = Math.floor((now - 1) / PER);
          var mine = map.querySelector('.sw-sec[data-s="' + curIdx + '"]');
          if (mine) fill(mine);
          // Also prefill immediate neighbor sections so the viewport looks rich immediately!
          [curIdx - 1, curIdx + 1].forEach(function (ni) { var ns = map.querySelector('.sw-sec[data-s="' + ni + '"]'); if (ns) fill(ns); });
          function locatePlayer(){
            if(!mine)return;
            fill(mine);
            var cur=mine.querySelector('.sw-node.is-now');
            if(cur)map.scrollTop=mine.parentNode.offsetTop+mine.offsetTop+cur.offsetTop+cur.offsetHeight/2-map.clientHeight*.53;
          }
          // When the map opens at the start, the lane ends at the fifth level.
          // Scroll up to reveal the road to the next five levels.
          function markStart() {
            map.classList.toggle('at-start', map.scrollHeight - map.scrollTop - map.clientHeight < 6);
          }
          function alignMap() {
            locatePlayer();
            map.style.setProperty('--first-stop',yOf(PER,5)+'px');
            markStart();
          }
          alignMap();
          map.addEventListener('scroll',markStart,{passive:true});
          body.querySelector('.sw-ep-mid').onclick=alignMap;
          if (window.ResizeObserver) {
            resizeMap = new ResizeObserver(function () {
              if (!map.isConnected) { if (!o.isConnected) stopMap(); return; }
              if (!body.clientHeight) return;
              if (mapH === body.clientHeight && mapW === body.clientWidth) return;
              measureRoad();
              map.querySelectorAll('.sw-sec').forEach(function (sec) {
                var idx = +sec.dataset.s, first = idx * PER + 1;
                sec.style.height = secHeight(first, Math.min(limit, first+PER-1)) + 'px';
                if (sec.firstChild) sec.innerHTML = piece(idx);
              });
              alignMap();
            });
            resizeMap.observe(body);
          }
          // Keep the fixed-height route but retire distant buttons and SVG paths.
          io = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
              var sec=entry.target;
              if(entry.isIntersecting)fill(sec);
              else if(sec.firstChild && !sec.contains(document.activeElement))sec.replaceChildren();
            });
          }, {root:map,rootMargin:'800px 0px'});
          map.querySelectorAll('.sw-sec').forEach(function(sec){io.observe(sec);});
          var players=campaign ? cwPullAll().then(function(){return window.MinkaCoffeeWorld.getLeaderboard();}) : loadBoard();
          players.then(function (list) {
            if (!map.isConnected) return;
            if(campaign)paintLiveLb();
            pals = {};
            list.forEach(function (p) { if (p.name !== player) { var lv = Math.min(limit, p.level); (pals[lv] = pals[lv] || []).push(p.name); } });
            var changed = new Set(Object.keys(pals).map(function(lv){return Math.floor((+lv-1)/PER);}));
            changed.forEach(function (idx) { var sec = map.querySelector('.sw-sec[data-s="' + idx + '"]'); if (sec && sec.firstChild) { var keepS = map.scrollTop; sec.innerHTML = piece(+sec.dataset.s); map.scrollTop = keepS; } });
          });
        };

        var renderVillage = function () {
          if (io) io.disconnect();
          var previous = body.querySelector('.sw-village'), scroll = previous ? previous.scrollTop : 0;
          var mm = metaLoad(), giftReady = mm.villageDay !== today, totalLv = 0;
          VILLAGE_PETS.forEach(function (vp) { totalLv += (mm.fed[vp.id] || 0); });
          var giftCoins = 60 + totalLv * 15;
          var actId = mm.activePet || 'green';
          var cards = VILLAGE_PETS.map(function (vp) {
            var unlocked = now >= vp.unlock, flv = (mm.fed[vp.id] || 0) + 1, maxed = flv >= 5, canFeed = unlocked && !maxed && (mm.donuts || 0) >= 5;
            var isAct = unlocked && actId === vp.id;
            var needC = petNeed(vp, flv);
            var hObj = petHatObj(vp.id, mm);
            return '<div class="sw-vtile' + (unlocked ? '' : ' is-lock') + (isAct ? ' is-active' : '') + '">'
              + '<div class="sw-vstage"><img src="' + (isAct && vp.joy ? vp.joy : vp.img) + '" alt="">'
              + (hObj ? '<img class="sw-vhat" data-h="' + hObj.id + '" src="' + hObj.img + '" alt="">' : '')
              + (unlocked ? '<span class="sw-vlv">Līm. ' + flv + '</span>' : '')
              + '</div>'
              + '<b>' + vp.name + '</b>'
              + '<small class="sw-vpow">' + (unlocked ? (vp.effect + '<span>Ik pēc ' + needC + ' gājieniem</span>') : ('No ' + vp.unlock + '. līmeņa')) + '</small>'
              + (unlocked ? '<div class="sw-vhearts">' + '♥'.repeat(flv) + '<span>' + '♡'.repeat(5 - flv) + '</span></div>'
                + '<div class="sw-vacts">'
                + '<button type="button" class="sw-vbtn' + (isAct ? ' is-on' : '') + '" data-x="pickpet:' + vp.id + '"' + (isAct ? ' disabled' : '') + '>' + (isAct ? 'Aktīvs' : 'Izvēlēties') + '</button>'
                + '<button type="button" class="sw-vbtn" data-x="feed:' + vp.id + '"' + (canFeed ? '' : ' disabled') + '>' + (maxed ? 'Maksimums' : '<span>Barot</span><span class="sw-cost">5' + DONUT_ICO + '</span>') + '</button>'
                + '</div>' : '')
              + '</div>';
          }).join('');
          var curHat = mm.petHat && mm.petHat[actId], stock = boosts();
          var packFull = stock.hammer >= 9 || stock.row >= 9;
          var shopItems = PET_HATS.map(function (h) {
            var owned = !!(mm.hats && mm.hats[h.id]), eq = curHat === h.id, canBuy = !owned && (mm.coins || 0) >= h.price;
            return '<button type="button" class="sw-shop-item' + (eq ? ' is-eq' : owned ? ' is-own' : '') + '" data-x="hat:' + h.id + '"' + (!owned && !canBuy ? ' disabled' : '') + '>'
              + '<img src="' + h.img + '" alt=""><span>' + h.name + '</span>'
              + '<em>' + (eq ? 'Noņemt' : owned ? 'Uzlikt' : (h.price + ' ' + COIN_ICO)) + '</em></button>';
          }).join('');
          var pack = '<button type="button" class="sw-shop-item is-pack" data-x="buypack"' + (packFull || (mm.coins || 0) < 200 ? ' disabled' : '') + '>'
            + '<img src="assets/candy/ui/ico-race.webp?v=1" alt=""><span>1 āmurs un 1 rentgens</span><em>'
            + (packFull ? 'Nav vietas' : '200 ' + COIN_ICO) + '</em></button>';
          body.innerHTML = '<div class="sw-subpane sw-village">'
            + '<div class="sw-vhero"><img src="assets/candy/ui/ico-house.webp?v=4" alt=""><div><b>Mošķīšu ciemats</b><small>' + DONUT_ICO + ' <b>' + (mm.donuts || 0) + '</b> virtuļi, ' + COIN_ICO + ' <b>' + (mm.coins || 0) + '</b></small></div>'
            + '<button type="button" class="sw-go sw-vgift" data-x="vgift"' + (giftReady ? '' : ' disabled') + '>' + (giftReady ? '<span>Dāvana</span><span class="sw-cost">+' + giftCoins + COIN_ICO + '</span>' : 'Saņemta') + '</button></div>'
            + '<div class="sw-vgrid">' + cards + '</div>'
            + '<div class="sw-shop-box"><section><b>Rotājumi</b><small>Cepures, brilles un kronis maina tikai izskatu.</small>'
            + '<div class="sw-shop-row">' + shopItems + '</div></section>'
            + '<section><b>Spēles bonusi</b><small>' + (packFull ? 'Vispirms izmanto kādu rīku.' : 'Vienreizējai lietošanai') + '</small>' + pack + '</section></div>'
            + '</div>';
          if (scroll) body.querySelector('.sw-village').scrollTop = scroll;
        };

        // the day's tasks (the user's picture, 2026-12-10): each with its own picture, a bar that turns green with a tick when the
        // task is made, the prize beside it and a green "Saņemt" while it waits to be taken; under the list, when the day's
        // tasks start over (the Riga day's end; worked out when the list is drawn, no timer)
        var QUEST_ICO = { levels: 'assets/candy/ui/ico-map.webp?v=4', donuts: 'assets/candy/d/p15.webp?v=1', specials: 'assets/candy/' + candySpriteUrl('d/p17h.webp'), devils: 'assets/candy/s/devil.webp?v=3' };
        var renderEvents = function () {
          if (io) io.disconnect();
          var mm = metaLoad();
          var qHtml = QUESTS_DEF.map(function (q) {
            var prog = Math.min(q.need, mm.qProg[q.key] || 0), done = prog >= q.need, claimed = !!mm.qClaim[q.id];
            var pct = Math.round(prog / q.need * 100), prize = '+' + q.coins + ' ' + COIN_ICO + (q.boost ? ' +1' : '');
            return '<div class="sw-qrow' + (done ? ' is-ready' : '') + (claimed ? ' is-done' : '') + '">'
              + '<img class="sw-qico" src="' + QUEST_ICO[q.key] + '" alt="">'
              + '<div class="sw-qinfo"><b>' + q.title + '</b><span class="sw-qbar"><i style="width:' + pct + '%"></i><em>' + prog + ' / ' + q.need + (done ? ' ✓' : '') + '</em></span></div>'
              + (claimed ? '<span class="sw-qprize is-got">Saņemts</span>'
                : '<span class="sw-qprize">' + prize + '</span>' + (done ? '<button type="button" class="sw-vbtn sw-qclaim" data-x="qclaim:' + q.id + '">Saņemt</button>' : ''))
              + '</div>';
          }).join('');
          var left = '';
          try { var hm = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Riga', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(Date.now()).split(':'), mins = 1440 - (+hm[0] * 60 + +hm[1]);
            left = 'Atjaunojas pēc ' + Math.floor(mins / 60) + ' h ' + String(mins % 60).padStart(2, '0') + ' min'; } catch (_e) {}
          body.innerHTML = '<div class="sw-subpane sw-events">'
            + '<div class="sw-vhero is-ev"><img src="assets/candy/ui/ico-star.webp?v=4" alt=""><div><b>Izaicinājumi</b><small>Medaļa un līdz 250 monētām</small></div>'
            + '<button type="button" class="sw-go sw-vgift" data-x="daily">Dienas mīkla</button></div>'
            + islandMenu()
            + '<div class="sw-evspin"><img src="assets/candy/ui/ico-star.webp?v=4" alt=""><div><b>Meistara kaste</b><small>' + boxDone() + ' / ' + BOX_COUNT + ' — Divas īpašās konfektes</small></div><button type="button" class="sw-vbtn" data-x="box">Spēlēt</button></div>'
            + '<div class="sw-evspin"><img src="assets/candy/ui/ico-wheel.webp?v=3" alt=""><div><b>Laimes rats</b><small>' + (mm.spinDay !== today ? 'Šodienas grieziens gaida' : 'Vēl viens grieziens: 100 monētas') + '</small></div>'
            + '<button type="button" class="sw-vbtn" data-x="spin">Atvērt</button></div>'
            + '<div class="sw-qlist">' + qHtml + '</div>'
            + (left ? '<p class="sw-qnext">' + left + '</p>' : '') + '</div>';
        };

        var recMode = campaign ? 'coffee' : week ? 'week' : 'all';
        function challengeBoard(){
          var ol=body.querySelector('.sw-board'), people=new Map(), online=false;
          body.querySelector('.sw-rank-info').insertAdjacentHTML('afterbegin','<div class="sw-challenge-filter"><select aria-label="Izvēlies salu"><option value="-1">Visas salas</option>'+
            islands.map(function(item,i){return '<option value="'+i+'">'+item[0]+'</option>';}).join('')+
            '</select><small aria-live="polite"></small></div>');
          var filter=body.querySelector('.sw-challenge-filter'), picker=filter.querySelector('select');
          function merge(name,st){
            if(!name || !st)return;
            var winsByLevel=people.get(name)||{};
            Object.keys(st).forEach(function(k){
              var lv=Number(k), stars=Number(st[k]);
              if(Number.isInteger(lv) && lv>1000 && lv<=1000+islandCount && stars>=1 && stars<=3)
                winsByLevel[lv]=Math.max(winsByLevel[lv]||0,stars);
            });
            if(Object.keys(winsByLevel).length)people.set(name,winsByLevel);
          }
          function paint(){
            if(!ol.isConnected)return;
            var selected=Number(picker.value), all=selected<0, rows=[];
            people.forEach(function(st,name){
              var progress=islands.map(function(){return 0;}), done=0, stars=0;
              Object.keys(st).forEach(function(k){
                var i=island(+k);if(!all && i!==selected)return;
                progress[i]++;done++;stars+=st[k];
              });
              if(done)rows.push({name:name,done:done,stars:stars,finished:progress.filter(function(n){return n===ISLAND_SIZE;}).length});
            });
            rows.sort(function(a,b){return b.finished-a.finished || b.done-a.done || b.stars-a.stars || a.name.localeCompare(b.name,'lv');});
            var total=rows.filter(function(r){return r.finished===(all?islands.length:1);}).length;
            filter.querySelector('small').textContent=online?(all?'Visas salas pabeiguši ':'Salu pabeiguši ')+total:'Šajā ierīcē';
            ol.innerHTML=rows.map(function(r,i){
              var complete=all?r.finished===islands.length:r.finished===1;
              var detail=all?'Pabeigtas salas '+r.finished+' / '+islands.length:complete?'Sala pabeigta!':'Atlikušie līmeņi '+(ISLAND_SIZE-r.done);
              return recordRow(i,r.name,detail,(complete?'✓ ':'')+r.done+' / '+(all?islandCount:ISLAND_SIZE)+'<small>★ '+r.stars+'</small>',complete);
            }).join('') || '<li class="sw-bnone">'+(online?'Vēl nav pabeigts neviens līmenis.':'Ierīcē nav rezultātu. Kopējie rekordi nav pieejami.')+'</li>';
            if (online) window.MinkaRecords?.mark(ol,'island-'+selected,rows);
            updateRankLink(ol);
          }
          picker.onchange=paint;
          try{
            var prefix=STARS_KEY+'|';
            Object.keys(localStorage).forEach(function(key){if(key.startsWith(prefix))merge(key.slice(prefix.length),store(key));});
          }catch(_e){}
          if(people.size)paint();
          var client=api();
          if(!client){paint();return;}
          function readChallenges() {
            return client.apiFetch('/api/candy/progress?challenges=1',{cache:'no-store'}).then(function(r){return r.json();}).then(function(d){
              if(d && d.ok && Array.isArray(d.players)){online=true;d.players.forEach(function(p){merge(p.name,p.st);});}
            }).catch(function(){}).then(paint);
          }
          readChallenges();
          window.MinkaWatchBoard?.(ol, ['candy', 'progress'], readChallenges);
        }
        var renderRecords = function () {
          if (io) io.disconnect();
          var view = {
            all: ['Pamatlīmenis', 'Punkti', 'Saskaita labāko rezultātu katrā pamatlīmenī un salu mīklā.'],
            today: ['Līdz 1. vietai', 'Punkti', 'Šodienas labākie rezultāti līdz pusnaktij pēc Rīgas laika.'],
            week: ['Spēļu dienas', 'Punkti', 'Saskaita trīs labāko dienu punktus no pirmdienas līdz svētdienai.'],
            coffee: ['Līmenis', 'Punkti', 'Saskaita katra uzvarētā līmeņa labāko rezultātu.'],
            challenges: ['Progress', 'Līmeņi', '']
          }[recMode];
          body.innerHTML = '<div class="sw-subpane sw-recs" data-mode="' + recMode + '">'
            + '<div class="sw-doortools" role="group" aria-label="Rekordi">'
            + '<button type="button" class="sw-chipb' + (recMode === 'all' ? ' is-on' : '') + '" data-x="rec:all" aria-pressed="' + (recMode === 'all') + '">Kopā</button>'
            + '<button type="button" class="sw-chipb' + (recMode === 'today' ? ' is-on' : '') + '" data-x="rec:today" aria-pressed="' + (recMode === 'today') + '">Šodien</button>'
            + '<button type="button" class="sw-chipb' + (recMode === 'week' ? ' is-on' : '') + '" data-x="rec:week" aria-pressed="' + (recMode === 'week') + '">Šonedēļ</button>'
            + '<button type="button" class="sw-chipb' + (recMode === 'coffee' ? ' is-on' : '') + '" data-x="rec:coffee" aria-pressed="' + (recMode === 'coffee') + '"><img class="sw-chip-ico" src="assets/candy/syrup/drop.webp" alt="">Kafijas sīrups</button>'
            + '<button type="button" class="sw-chipb' + (recMode === 'challenges' ? ' is-on' : '') + '" data-x="rec:challenges" aria-pressed="' + (recMode === 'challenges') + '">Izaicinājumi</button></div>'
            + '<div class="sw-rank-info">' + (view[2] ? '<p class="sw-rank-rule">' + view[2] + '</p>' : '')
            + '<button type="button" class="sw-rank-jump" hidden></button></div>'
            + '<div class="sw-standings"><div class="sw-rank-head"><span>Vieta</span><span>Spēlētājs</span><span>' + view[0] + '</span><span>' + view[1] + '</span></div>'
            + '<ol class="sw-board" aria-label="Rekordi"><li class="sw-bnone">Ielādē…</li></ol></div></div>';
          if (recMode === 'challenges') { challengeBoard();return; }
          if (recMode === 'week' || recMode === 'today') { periodBoard(body, recMode); return; }
          if (recMode === 'coffee') {
            var olC = body.querySelector('.sw-board'); if (!olC) return;
            var paintC = function () {
              var cwRows = window.MinkaCoffeeWorld && window.MinkaCoffeeWorld.getLeaderboard ? window.MinkaCoffeeWorld.getLeaderboard() : [];
              olC.innerHTML = cwRows.length ? cwRows.slice(0, 50).map(function (r, i) {
                return recordRow(i, r.name, r.level, fmtScore(r.points), false, 'Līmenis');
              }).join('') : '<li class="sw-bnone">Vēl neviens nav sācis spēli “Kafijas sīrups”.</li>';
              if (cwRows.length && olC.parentNode.querySelector('.cw-sync')?.hidden) window.MinkaRecords?.mark(olC,'coffee',cwRows);
              updateRankLink(olC);
            };
            cwReady.then(function () {
              if (!olC.isConnected) return;
              if (!window.MinkaCoffeeWorld) { olC.innerHTML = '<li class="sw-bnone">Spēle “Kafijas sīrups” nav ielādēta. Pārlādē lapu.</li>'; return; }
              window.MinkaCoffeeWorld.refreshRecords(olC, cwPullAll, paintC);
            });
            return;
          }
          var ol = body.querySelector('.sw-board');
          function readPlayers() {
            var confirmed = false;
            return loadBoard(function () { confirmed = true; }).then(function (list) {
              if (!ol || !ol.isConnected) return;
              var seen = {}; list.forEach(function (p) { seen[p.name] = p.points; }); keep('minkaCandySeenV1', seen);
              try { window.dispatchEvent(new CustomEvent('minkaCandyPlayed')); } catch (_e) {}
              ol.innerHTML = list.length ? list.slice(0, 50).map(function (p, i) {
                return recordRow(i, p.name, p.level, fmtScore(p.points), false, 'Pamatlīmenis');
              }).join('') : '<li class="sw-bnone">Vēl neviens nav pabeidzis līmeni. Esi pirmais!</li>';
              if (confirmed) window.MinkaRecords?.mark(ol,'candy',list);
              updateRankLink(ol);
            });
          }
          readPlayers();
          window.MinkaWatchBoard?.(ol, ['candy'], readPlayers);
        };

        var renderTab = function () {
          stopMap();
          card.classList.toggle('is-route', tab === 'map');
          refreshChrome();
          if (tab === 'map') renderMap();
          else if (tab === 'village') renderVillage();
          else if (tab === 'events') renderEvents();
          else renderRecords();
        };

        o.addEventListener('click', function (e) {
          var b = e.target.closest('button'); if (!b || o.classList.contains('is-out')) return;
          var x = b.dataset.x || '';
          if (!x) return;
          if (x === 'close') { leave(function () { if (campaign && G.over) campaign.home();
            else if (campaign && campaign.intro) swIntro();
            else if (choosing || !player) whoSheet();
            else if (fromHub) openWorldSelector(); else if (G.muris && G.over) enterSweet({}); }); return; }
          if (x === 'who') { leave(function () { whoSheet(); }); return; }
          var recordsTab = /^rec:(all|today|week|coffee|challenges)$/.test(x);
          if (guestRec && !recordsTab) { leave(function () { whoSheet(); }); return; }
          if (/^isle:[0-9]+$/.test(x) && Number(x.slice(5))<islands.length) {
            var i=Number(x.slice(5));
            leave(function(){choosing=false; enterSweet({bonus:1001+i*ISLAND_SIZE+explored(i)%ISLAND_SIZE});});
            return;
          }
          if (x === 'box') { leave(function(){ choosing=false; enterSweet({bonus:Math.min(BOX_COUNT,boxDone()+1)}); }); return; }
          if (x === 'daily') { leave(function () { choosing = false; enterSweet({ daily: true }); }); return; }
          if (x === 'spin') { openSpinModal(card, refreshChrome); return; }
          if (x.indexOf('tab:') === 0) { var oldT2 = card.querySelector('.sw-stoast'); if (oldT2) oldT2.remove(); tab = x.slice(4); renderTab(); return; }
          if (recordsTab) { recMode = x.slice(4); week = recMode === 'week'; renderRecords(); return; }
          if (x === 'go:coffee') { leave(function () { if (!player || isAnonPlayer(player)) whoSheet(); else if (campaign) campaign.home(); else openWorldSelector(); }); return; }
          if (x.indexOf('chest:') === 0) {
            var clv = +x.slice(6), mm = metaLoad();
            if (now <= clv) { sagaToast(card, 'Atslēdzas pēc ' + clv + '. līmeņa!'); snd('no'); return; }
            if (mm.chests[clv]) { sagaToast(card, 'Šī lāde jau atvērta!'); return; }
            mm.chests[clv] = 1; mm.coins = (mm.coins || 0) + 100; metaSave(mm);
            var bp = giveBoost();
            snd('win');
            b.classList.remove('is-ready'); b.classList.add('is-open');
            var em = b.querySelector('em'); if (em) em.remove();
            refreshChrome();
            sagaToast(card, 'Lāde atvērta: +100 ' + COIN_ICO + ' un ' + bp + ' +1!');
            return;
          }
          if (x.indexOf('epclaim:') === 0) {
            var epN = +x.slice(8), mEp = metaLoad();
            if (mEp.epClaim && mEp.epClaim[epN]) return;
            mEp.epClaim[epN] = 1; mEp.coins = (mEp.coins || 0) + 200; mEp.donuts = (mEp.donuts || 0) + 10;
            metaSave(mEp); var eb = giveBoost(); sfxSide('chest');
            renderMap(); refreshChrome();
            sagaToast(card, 'Epizodes lāde: +200 ' + COIN_ICO + ', +10 ' + DONUT_ICO + ' un ' + eb + ' +1!');
            return;
          }
          if (x.indexOf('pickpet:') === 0) {
            var ppid = x.slice(8), mPp = metaLoad();
            changeBuddy(mPp, ppid); snd('goal'); syncBuddy(false);
            renderVillage();
            sagaToast(card, 'Aktīvais palīgs nomainīts!');
            return;
          }
          if (x.indexOf('hat:') === 0) {
            var hid = x.slice(4), hDef = PET_HATS.filter(function (h) { return h.id === hid; })[0], mHt = metaLoad();
            if (!hDef) return;
            var actP = mHt.activePet || 'green';
            if (!mHt.hats[hid]) {
              if ((mHt.coins || 0) < hDef.price) { snd('no'); return; }
              mHt.coins -= hDef.price; mHt.hats[hid] = 1; sfxSide('chest');
            } else { snd('select'); }
            mHt.petHat[actP] = (mHt.petHat[actP] === hid) ? '' : hid;
            metaSave(mHt); syncBuddy(false); renderVillage(); refreshChrome();
            sagaToast(card, mHt.petHat[actP] ? 'Palīgs aprīkots!' : 'Aprīkojums noņemts');
            return;
          }
          if (x === 'buypack') {
            var mPk = metaLoad(), bNow = boosts(); if ((mPk.coins || 0) < 200 || bNow.hammer >= 9 || bNow.row >= 9) { snd('no'); return; }
            mPk.coins -= 200; metaSave(mPk);
            bNow.hammer = (bNow.hammer || 0) + 1; bNow.row = (bNow.row || 0) + 1; saveBoosts(bNow);
            sfxSide('chest'); renderVillage(); refreshChrome();
            sagaToast(card, 'Boosteru paka: +1 Āmurs un +1 Rentgens!');
            return;
          }
          if (x.indexOf('feed:') === 0) {
            var pid = x.slice(5), mm2 = metaLoad();
            if ((mm2.donuts || 0) < 5 || (mm2.fed[pid] || 0) >= 4) return;
            mm2.donuts -= 5; mm2.fed[pid] = (mm2.fed[pid] || 0) + 1; mm2.coins = (mm2.coins || 0) + 30;
            metaSave(mm2); snd('goal');
            renderVillage(); refreshChrome();
            sagaToast(card, DONUT_ICO + ' Pabarots! Uzlāde par 1 gājienu ātrāka. +30 ' + COIN_ICO);
            return;
          }
          if (x === 'vgift') {
            var mm3 = metaLoad(); if (mm3.villageDay === today) return;
            var tlv = 0; VILLAGE_PETS.forEach(function (vp) { tlv += (mm3.fed[vp.id] || 0); });
            var gc = 60 + tlv * 15;
            mm3.villageDay = today; mm3.coins = (mm3.coins || 0) + gc;
            metaSave(mm3); var gb = giveBoost(); snd('win');
            renderVillage(); refreshChrome();
            sagaToast(card, 'Dienas dāvana: +' + gc + ' ' + COIN_ICO + ' un ' + gb + ' +1');
            return;
          }
          if (x.indexOf('qclaim:') === 0) {
            var qid = x.slice(7), qd = QUESTS_DEF.filter(function (q) { return q.id === qid; })[0], mm4 = metaLoad();
            if (!qd || mm4.qClaim[qid] || (mm4.qProg[qd.key] || 0) < qd.need) return;
            mm4.qClaim[qid] = 1; mm4.coins = (mm4.coins || 0) + qd.coins; metaSave(mm4);
            var qb = qd.boost ? giveBoost() : '';
            snd('win'); renderEvents(); refreshChrome();
            sagaToast(card, 'Balva: +' + qd.coins + ' ' + COIN_ICO + (qb ? ' un ' + qb + ' +1' : '') + '!');
            return;
          }
          if (x.indexOf('lv:') === 0) {
            var lvNum2 = +x.slice(3);
            if (campaign) leave(function(){campaign.start(lvNum2);});
            else leave(function () { choosing = false; enterSweet({ level: lvNum2 }); });
          }
        });
        renderTab();
      }
      // Boosters (as Candy Crush's lollipop hammer, striped brush and free switch): none costs a move. Each player starts
      // with one of each; a level's first three stars, or the day's puzzle made (once a day), gives one more (at most five of a
      // kind): a helper is rare enough to be saved for a wall, and replaying an easy level earns none.
      var BOOSTS = [['hammer', 'Āmurs', 'rg-lolly', 'Pieskaries konfektei: tā pazūd'], ['row', 'Rentgens', 'rg-xray', 'Pieskaries rindai: visa rinda pazūd'], ['hand', 'Roka', 'rg-hand', 'Samaini jebkuras divas blakus konfektes']];
      function boosts() { var all = store(BOOST_KEY), b = all[player || '?']; return b && typeof b === 'object' ? b : { hammer: 1, row: 1, hand: 1 }; }
      function saveBoosts(b) { var all = store(BOOST_KEY); all[player || '?'] = b; keep(BOOST_KEY, all); paintBoost(); }
      function giveBoost() { var b = boosts(), k = BOOSTS[(Math.random() * 3) | 0]; b[k[0]] = Math.min(5, (b[k[0]] || 0) + 1); saveBoosts(b); return k[1]; }
      function emitHud() {
        if (!SW) return;
        var b = boosts();
        try {
          window.dispatchEvent(new CustomEvent('mk-candy-hud', {
            detail: { theme: curTheme, level: G.level || 1, hammer: b.hammer || 0, row: b.row || 0, hand: b.hand || 0, armed: armed || '', sfxOff: !!sfxOff }
          }));
        } catch (_e) {}
      }
      function paintBoost() {
        if (!SW) return;
        var b = boosts(), sum = (b.hammer || 0) + (b.row || 0) + (b.hand || 0), tray = w.el.querySelector('.sw-boost');
        var badge = w.el.querySelector('[data-c="boost"] .sw-badge'); if (badge) badge.textContent = sum || '';
        tray.innerHTML = BOOSTS.map(function (k) { var n = b[k[0]] || 0; return '<button type="button" class="sw-bb' + (armed === k[0] ? ' is-armed' : '') + '" data-b="' + k[0] + '"' + (n ? '' : ' disabled') + ' title="' + k[1] + ': ' + k[3] + '" aria-pressed="' + (armed === k[0]) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#' + k[2] + '"/></svg><em class="sw-badge">' + n + '</em></button>'; }).join('')
          + '<span class="sw-bhint">' + (armed ? BOOSTS.filter(function (k) { return k[0] === armed; })[0][3] : 'Palīgi neatņem gājienus') + '</span>'
          + '<button type="button" class="sw-bb is-x" data-b="x" title="Aizvērt" aria-label="Aizvērt palīgus"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>';
        emitHud();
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
          tween(105, function (k) { so.k = 1 - swapEase(k); swapOff = so; }, function () {
            if (swapOff === so) swapOff = null;
            if (combo) comboBlast(x, y, s0[0], s0[1]); else if (runs().length) resolve([x, y]); else { busy = false; G.free = false; }
          });
          return;
        }
        if (p.t === HOLE || p.t === BEAN || (p.t === BUBBLE && armed !== 'row')) return no();
        var kind = armed; spend(kind); G.free = true; G.streamDone = true; G.chain = 0; busy = true;
        var list = [], fxs = [];
        if (kind === 'row') { for (var i = 0; i < NX; i++) list.push([i, y]); fxs.push({ beam: 'row', i: y, from: x }); } else list.push([x, y]);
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
        syncDay();
        if (G.score > best) { best = G.score; try { localStorage.setItem(BEST_KEY, JSON.stringify({ day: today, score: best })); } catch (_e) {} }
        w.el.querySelector('.pc98-best').textContent = best;
        snd('goal');
        var head = 'Spēle beigusies: ' + G.score + ' punkti.' + (G.goal.done ? ' Dienas mērķis izpildīts!' : '');
        submit(G.score).then(function () { table(head); }, function () { table(head); });
      }
      // SW: out of moves. Close to the goal: say how close, and offer five more moves once per level
      // (the moment to keep going is right then); otherwise the same level again.
      function swOver(why) {
        if (syrup) return syrupResult(false);
        if (G.bonus) return boxEnd(false);
        var tries = G.def ? fails(true) : 0, helpBtn = tries >= 2 && !G.daily ? '<button type="button" class="sw-ghost" data-x="help">Ar palīgu: +3 gājieni un viena speciālā</button>' : '';
        if (SW) setMascot('sleep', 0);
        var again = function (x) { var o = { daily: G.daily, level: G.replay ? G.level : 0, assist: x === 'help' }; newLevel(o); if (w.refit) w.refit(); kick(); };
        if (G.def && why === 'bomb') {
          snd('bomb'); fx.flash = 0.4; kick();
          sheet('<span class="sw-eyebrow">Līmenis ' + G.level + '</span><b class="sw-head">Bumba uzsprāga</b><span class="sw-note">Taimeris nonāca līdz nullei. Saliec bumbas konfekti, pirms tas notiek.</span>' + helpBtn + '<button type="button" class="sw-go" data-x="again">Mēģināt vēlreiz</button>',
            again);
          return;
        }
        if (G.def) {   // a level: how much of its goals is left
          var mm2 = metaLoad(), canBuyMoves = !G.extraUsed && (mm2.coins || 0) >= 100, wsLost = !G.daily ? (mm2.winStreak || 0) : 0;
          var left = G.def.goals.filter(function (k) { return leftOf(k) > 0; }).map(function (k) { return goalWords(true)[G.def.goals.indexOf(k)]; }), d = G.def;
          var close = !G.extraUsed && d.goals.every(function (k) { var n = leftOf(k); return n <= 0 || (k === 'jelly' ? n <= 4 : k === 'collect' ? n <= 5 : k === 'boss' ? n <= 28 : k === 'score' ? G.score >= G.starAt[0] * 0.8 : n <= 2); });
          snd(close ? 'close' : 'lose');
          var streakWarn = wsLost > 0 ? '<div class="sw-streak-warn"><img src="assets/candy/ui/ico-streak.webp?v=1" alt=""><span>Glāb savu Zelta sēriju ×' + wsLost + '!</span></div>' : '';
          var coinBtn = !close && canBuyMoves ? '<button type="button" class="sw-go sw-wb-next sw-coinbtn" data-x="buymore">+5 gājieni (100 <img src="assets/candy/ui/ico-coin.webp?v=1" alt="">)</button>' : '';
          var loseHtml = '<div class="sw-winbox sw-losebox">'
            + '<div class="sw-wb-ribbon is-lose"><span>' + (G.bonus>1000 ? islandTitle(G.bonus) : G.bonus ? 'KASTE '+G.bonus+' / '+BOX_COUNT : G.daily ? 'DIENAS MĪKLA' : 'LĪMENIS ' + G.level) + '</span><b>' + (close ? 'TIK TUVU!' : 'GĀJIENI BEIGUŠIES') + '</b></div>'
            + '<i class="sw-wb-sleep" aria-hidden="true"></i>'
            + '<p class="sw-sodanote sw-ib-note">' + (close ? 'Trūka tikai: ' : 'Vēl trūka: ') + left.join(', ') + '</p>'
            + streakWarn + helpBtn + coinBtn
            + (close
              ? '<div class="sw-row2 sw-wb-acts"><button type="button" class="sw-wb-map" data-x="again">No jauna</button><button type="button" class="sw-go sw-wb-next" data-x="more">+5 gājieni</button></div>'
              : '<div class="sw-row2 sw-wb-acts"><button type="button" class="sw-wb-map" data-x="map"><img src="assets/candy/ui/ico-map.webp?v=4" alt=""><span>Karte</span></button><button type="button" class="sw-go sw-wb-next" data-x="again">Mēģināt vēlreiz</button></div>')
            + '</div>';
          var oLs = sheet(loseHtml,
            function (x) {
              if (x === 'more' || x === 'buymore') {
                if (x === 'buymore') { var m3 = metaLoad(); if ((m3.coins || 0) < 100) { again('again'); return; } m3.coins -= 100; metaSave(m3); }
                keep(FAIL_KEY, { k: recKey(), n: tries - 1 }); G.extraUsed = true; G.over = false; G.moves += 5; paintBar(); fx.word = { text: '+5 gājieni', life: 1 }; kick();
              } else {
                if (!G.daily) { var mZ = metaLoad(); if (mZ.winStreak) { mZ.winStreak = 0; metaSave(mZ); } }
                if (x === 'map') { mapSheet(); return; }
                again(x);
              }
            });
          if (oLs) { var cLs = oLs.querySelector('.sw-card'); if (cLs) cLs.classList.add('is-win'); }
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
        { moves: 22, goals: ['jelly'], shape: 'corners', jelly: 'center', frozen: true, theme: 'frozen' },
        { moves: 24, goals: ['soda'], shape: 'full', soda: 3, bottles: 4, theme: 'soda' },
        { moves: 26, goals: ['jelly'], shape: 'corners', jelly: 'center', soda: 3, theme: 'soda' },
        { moves: 24, goals: ['collect'], shape: 'full', collect: 20, stream: { rows: [2, 3], dir: 1 }, theme: 'mint' },
        { moves: 28, goals: ['bubbles', 'glaze'], shape: 'full', glaze: 'middle', bubbles: 1, theme: 'berry' },
        { moves: 24, goals: ['ice', 'collect'], shape: 'full', ice: 'middle', layers: 1, collect: 16, collectT: 23, frozen: true, theme: 'frozen' },
        { moves: 28, goals: ['choc'], shape: 'full', choc: 'bottom', theme: 'classic' },
        { moves: 26, goals: ['jelly'], shape: 'hole', jelly: 'center', jelly2: true, frozen: true, theme: 'frozen' },
        { moves: 24, goals: ['glaze'], shape: 'full', glaze: 'scatter', glazeN: 12, theme: 'berry' },
        { moves: 24, goals: ['beans'], shape: 'full', beans: 2, theme: 'classic' },
        { moves: 24, goals: ['collect'], shape: 'full', collect: 24, timers: 2, timer: 16, theme: 'classic' },
        { moves: 26, goals: ['soda', 'collect'], shape: 'full', soda: 3, bottles: 4, collect: 12, collectT: 21, magma: true, devil: true, chili: true, theme: 'devil' },
        { moves: 28, goals: ['soda', 'ice'], shape: 'full', soda: 2, bottles: 4, ice: 'scatter', iceN: 8, layers: 2, frozen: true, theme: 'frozen' },
        { moves: 28, goals: ['bubbles'], shape: 'full', bubbles: 1, lavaPath: true, magma: true, devil: true, chili: true, theme: 'devil' },
        { moves: 30, goals: ['ice', 'jelly'], shape: 'diamond', ice: 'scatter', iceN: 10, layers: 2, jelly: 'center', frozen: true, theme: 'frozen' },
        { moves: 30, goals: ['bubbles'], shape: 'pillars', bubbles: 2, soda: 2, theme: 'soda' },
        { moves: 28, goals: ['locks', 'ice'], shape: 'full', locks: 12, lockDevils: true, ice: 'scatter', iceN: 6, layers: 2, flames: 'center', devil: true, magma: true, theme: 'devil' },
        { moves: 30, goals: ['collect', 'ice'], shape: 'full', collect: 24, collectT: 22, ice: 'sides', layers: 2, cinnamon: true, glaze: 'middle', glazeN: 6, devil: true, chili: true, magma: true, theme: 'devil' },
        { moves: 28, goals: ['boss'], bossHp: 420, shape: 'full', devil: true, chili: true, magma: true, boss: true, theme: 'devil' }
      ];
      var SHAPES = {   // true: a hole
        heart: function(x,y) { var edge=Math.min(x,NX-1-x); return y===0 ? edge===0 || edge===4 : edge<y-3; },
        bow: function(x,y) { return Math.min(y,NY-1-y)+Math.abs(x-(NX-1)/2)<2; },
        cup: function(x,y) { return (y===0 && (x===0 || x===NX-1)) || (y>=NY-2 && (x<y-NY+3 || x>=NX-(y-NY+3))); },
        full: function () { return false; },
        corners: function (x, y) { return Math.min(x, NX - 1 - x) + Math.min(y, NY - 1 - y) < 1; },
        diamond: function (x, y) { return Math.min(x, NX - 1 - x) + Math.min(y, NY - 1 - y) < 2; },
        hole: function (x, y) { return Math.abs(x - (NX - 1) / 2) < 1 && Math.abs(y - (NY - 1) / 2) < 1; },
        pillars: function (x, y) { return (x === 2 || x === NX - 3) && (y === 2 || y === NY - 3); }
      };
      // More boards for the generated levels that would stand on the plain full one. Apart from SHAPES on purpose: the seeded
      // levels pick from that list, and a longer list would change every one of them.
      var FORMS = {
        waist: function (x, y) { return Math.min(x, NX - 1 - x) < 2 - Math.abs(y - (NY - 1) / 2); },
        rooms: function (x, y) { return Math.abs(x - (NX - 1) / 2) < 1 && Math.abs(y - (NY - 1) / 2) > 1; },
        slope: function (x, y) { return x + y < 3 || NX + NY - 2 - x - y < 3; },
        crown: function (x, y) { return y === 0 && Math.min(x, NX - 1 - x) % 3 === 1; },
        gates: function (x, y) { return y === (NY - 1) / 2 && Math.min(x, NX - 1 - x) === 1; }
      };
      var FORM_NAMES = Object.keys(FORMS);
      function formLevel(n, d) {
        return n > LEVELS.length && d.shape === 'full' && !d.boss && !d.stream && !d.lavaPath && !magicLevel(n) && !portalLevel(n) &&
          !d.goals.includes('beans') && !d.goals.includes('choc');
      }
      // the big devil of every tenth level sits in a slot of his own at the top of the board (two by two), so the player sees whom the
      // matches hit; kept out of SHAPES, which the drawn-by-seed levels pick from (their boards stay the ones that were measured)
      // Six of them in turn. The first only stands there; each of the others does one thing to the board after every fourth move.
      var CHIEFS = [
        { name: 'Lielais Dēmoniņš', acc: 'Lielo Dēmoniņu', dat: 'Lielajam Dēmoniņam', look: 'lava', pic: 'assets/candy/s/boss.webp?v=2' },
        { name: 'Espreso Milzis', acc: 'Espreso Milzi', dat: 'Espreso Milzim', look: 'lagoon', act: 'glaze', n: 3, word: 'KARSTAIS ŠPRICS!', ink: '#ff8b2e', hint: 'Ik pēc 4 gājieniem Espreso Milzis aplej trīs konfektes. Savieno blakus, lai tās atbrīvotu!' },
        { name: 'Krēma Jetijs', acc: 'Krēma Jetiju', dat: 'Krēma Jetijam', look: 'sunset', act: 'wind', word: 'FŪŪŪ!', ink: '#fff0d8', hint: 'Ik pēc 4 gājieniem Krēma Jetijs iepūš un pabīda veselu rindu!' },
        { name: 'Ledus Golems', acc: 'Ledus Golemu', dat: 'Ledus Golemam', look: 'ice', act: 'freeze', n: 3, word: 'SASALSTI!', ink: '#7ce8ff', hint: 'Ik pēc 4 gājieniem Ledus Golems ieslēdz trīs konfektes. Savieno blakus, lai tās atbrīvotu!' },
        { name: 'Kūpošais Vulkāns', acc: 'Kūpošo Vulkānu', dat: 'Kūpošajam Vulkānam', look: 'ash', act: 'rock', n: 2, word: 'IZVIRDUMS!', ink: '#ff5a1f', hint: 'Ik pēc 4 gājieniem Kūpošais Vulkāns izmet divus akmeņus. Sasit tos ar kombinācijām blakus!' },
        { name: 'Karameļu Burvis', acc: 'Karameļu Burvi', dat: 'Karameļu Burvim', look: 'grove', act: 'spell', n: 4, word: 'ABRAKADABRA!', ink: '#ffc12e', hint: 'Ik pēc 4 gājieniem Karameļu Burvis pārvērš četras konfektes vienā krāsā. Izmanto to!' }
      ];
      CHIEFS.forEach(function (c, i) { c.id = i; if (i) c.pic = 'assets/candy/boss/' + (i - 1) + '.webp?v=1'; });
      function bossOf(n) { return CHIEFS[n >= 20 ? Math.floor(n / 10 - 2) % CHIEFS.length : 0]; }
      function theBoss() { return syrup ? G.def && G.def.chief || {} : bossOf(G.bonus || G.daily ? 0 : G.level); }
      // five poses side by side: standing, casting, hit, dizzy, melted; fetched when his level is laid
      var chiefSheet = null, chiefId = -1;
      function loadChief() {
        var b = theBoss(); if (SIM || syrup || !b.id || !G.def || !G.def.boss || chiefId === b.id) return;
        var im = new Image(); chiefId = b.id; chiefSheet = null;
        im.onload = function () { if (chiefId === b.id) { chiefSheet = im; still = sodaStill = null; stillKey = sodaStillKey = ''; kick(); } };
        im.onerror = function () { chiefId = -1; };
        im.src = new URL('../../assets/candy/coffee/boss-' + (b.id - 1) + '-sheet5.webp', SELF || location.href).href;
      }
      function chiefPose(i, px) {
        return swCanvas('chief' + chiefId + '_' + i + '_' + px, px, px, function (q) { q.imageSmoothingQuality = 'high'; q.drawImage(chiefSheet, i * 420, 0, 420, 420, 0, 0, px, px); });
      }
      function plainCells(from) {
        var out = [];
        for (var y = from || 0; y < NY; y++) for (var x = 0; x < NX; x++) { var c = G.board[y][x]; if (c && c.t >= 0 && !c.s && !c.lock && !c.glaze && !c.timer && !c.bottle && !c.gold && !c.gift) out.push([x, y]); }
        return out;
      }
      function bossTurn() {
        var b = theBoss(), run = G;
        if (!SW || !G.def.boss || !b.act || !(G.bossHp > 0)) return;
        G.bossTurn = (G.bossTurn || 0) + 1;
        if (G.bossTurn < 4) { kick(); return; }
        G.bossTurn = 0;
        var cells = plainCells(b.act === 'wind' ? 2 : 0), hit = [], row = 2 + (G.rnd() * (NY - 2) | 0), paint = 0;
        if (b.act === 'spell' && cells.length) { var q0 = cells[G.rnd() * cells.length | 0]; paint = G.board[q0[1]][q0[0]].t; cells = cells.filter(function (q) { return G.board[q[1]][q[0]].t !== paint; }); }
        for (var i = 0; i < (b.n || 0) && cells.length; i++) hit.push(cells.splice(G.rnd() * cells.length | 0, 1)[0]);
        if (!SIM) {
          fx.bossCast = 1; sfxSide('roar', b.id); sfxSide('throw'); sticker(b.word, 'rose', true, false, NX / 2 - .5, 0);
          if (spotlight) hit.forEach(function (q, i) { spotlight.add('comet', { x0: NX / 2, y0: 1, x1: q[0] + .5, y1: q[1] + .5, arc: 1.4, size: .8, fly: .4, duration: .8, ink: b.ink, wait: i * .05 }); });
          if (spotlight && b.act === 'wind') for (i = 0; i < 5; i++) spotlight.add('comet', { x0: -1, y0: row + .15 + i * .17, x1: NX + 1, y1: row + .15 + i * .17, size: .5, fly: .42 + i * .03, duration: .5 + i * .03, ink: b.ink, wait: i * .03 });
        }
        busy = true;
        tween(430, function () {}, function () {
          if (G !== run || G.over) return;
          busy = false; G.chain = 0;
          if (b.act === 'wind') {
            var was = G.stream; G.stream = { rows: [row], dir: G.rnd() < .5 ? -1 : 1 }; G.free = true;
            var blown = shiftStream(function () { resolve(null); }); G.stream = was;
            if (blown) return;
            G.free = false;
          }
          hit.forEach(function (q) {
            var c = G.board[q[1]][q[0]];
            if (b.act === 'glaze') { c.glaze = 1; G.glazeLeft++; G.glazeTotal = Math.max(G.glazeTotal, G.glazeLeft); }
            else if (b.act === 'freeze') { c.lock = true; G.lockLeft++; G.lockTotal = Math.max(G.lockTotal || 0, G.lockLeft); }
            else if (b.act === 'rock') { c = G.board[q[1]][q[0]] = { t: ICE, ice: 1, s: '', dy: 0, k: 1, a: 1, sq: 0 }; G.iceLeft++; G.iceTotal = Math.max(G.iceTotal, G.iceLeft); }
            else c.t = paint;
            tween(220, function (k) { c.k = 1 + .4 * (1 - backOut(k)); }, function () { c.k = 1; });
          });
          if (!SIM) fx.shake = Math.max(fx.shake, .2);
          if (runs().length) { G.free = true; busy = true; resolve(null); return; }
          if (!hasMove()) shuffle();
          paintBar(); saveRun(); kick();
        });
      }
      // A star falls: on every seventh level after each fifth move, anywhere as thanks for a cascade of five. Where it lands a piece turns striped.
      function starLevel() { return !!(SW && G.def && G.def.star); }
      function fallStar() {
        if (!G.def || G.rushing || G.over || syrup && !G.def.star || !(G.starGift || G.starTurn >= 5) || levelMet()) return false;
        G.starGift = false; if (G.starTurn >= 5) G.starTurn = 0;
        var cells = plainCells(0), q = cells[G.rnd() * cells.length | 0], run = G, dir = G.rnd() < .5 ? 'h' : 'v';
        if (!q) return false;
        if (!SIM) { sfxSide('comet'); if (spotlight) spotlight.add('comet', { x0: q[0] + 5, y0: -2.5, x1: q[0] + .5, y1: q[1] + .5, size: 1.35, fly: .46, duration: 1, ink: '#ffc72f' }); }
        busy = true;
        tween(470, function () {}, function () {
          if (G !== run || G.over) return;
          var c = G.board[q[1]][q[0]];
          if (c && c.t >= 0) { c.s = dir; tween(260, function (k) { c.k = 1 + .6 * (1 - backOut(k)); }, function () { c.k = 1; }); }
          if (!SIM) { fx.shake = Math.max(fx.shake, .25); sticker('ZVAIGZNE!', 'sun', false, false, q[0], q[1]); }
          resolve(null);
        });
        return true;
      }
      var BOSS_HOLE = function (x, y) { return y < 2 && (x === (NX >> 1) - 1 || x === (NX >> 1)); };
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
      // Three visits per island before the full ten-level chapters begin.
      function islandTrip(visit){
        var rank=Math.floor(visit/6), world=visit%6;
        var d=[
          {goals:['collect','choc'],collectT:17,collect:10+rank*3,choc:rank===1?'corners':'bottom',shape:'full',moves:24},
          {goals:['ice','jelly'],ice:'scatter',iceN:5+rank*2,layers:1,jelly:'center',jelly2:rank===2,shape:'corners',moves:25},
          {goals:['choc','specials'],choc:'bottom',specials:2+rank,shape:'hole',moves:24},
          {goals:['beans','collect'],beans:2+rank,collectT:20,collect:11+rank*2,shape:'corners',moves:26},
          {goals:['locks','specials'],locks:5+rank*2,specials:2+rank,shape:'diamond',moves:24},
          {goals:['glaze','collect'],glaze:'scatter',glazeN:6+rank*2,collectT:23,collect:10+rank*3,shape:'pillars',moves:24}
        ][world];
        d.theme='realm'+world;
        d.moves+=rank*2;
        if(rank && (world===4 || world===5))d.stream={rows:[2,3],dir:rank===1?1:-1};
        return d;
      }
      // Two set pieces per late episode. Rotate the delivery orders separately
      // from the scenery so subsequent visits to the same island play differently.
      function lateOrder(n) {
        var episode = Math.floor((n - 1001) / 10), lap = Math.floor(episode / workshopId);
        var rank = lap % 3, world = chapterIsland(n);
        if (n % 10 === 4) {
          var trip = islandTrip(world + 6 * rank);
          trip.moves += 4;
          if (world === 0) trip.choc = ['bottom','corners','middle'][rank];
          if (world === 2) trip.shape = ['hole','corners','full'][rank];
          if (world === 3) trip.moves += 7;
          if (world === 5) { trip.shape = rank === 0 ? 'pillars' : 'full'; trip.collectT = 23; }
          return trip;
        }
        var recipe = [
          {goals:['collect','glaze'],collectT:18,collect:16+rank*2,glaze:'scatter',glazeN:6+rank,shape:'corners',moves:30},
          {goals:['jelly','specials'],jelly:'center',jelly2:rank>0,specials:4+rank,shape:'full',moves:32},
          {goals:['ice','collect'],ice:'scatter',iceN:7+rank,layers:2,collectT:23,collect:16+rank,shape:'hole',moves:32},
          {goals:['locks','collect'],locks:6+rank,collectT:17,collect:14+rank*2,shape:'diamond',moves:34},
          {goals:['bubbles','specials'],bubbles:1+Number(rank===2),soda:2,specials:3+rank,shape:'full',moves:32}
        ][episode % 5];
        if (episode % 5 < 2) recipe.stream = {rows:[2,3],dir:lap%2 ? -1 : 1};
        return recipe;
      }
      // Shape, moon target, moves, secondary objective and amount, fixed deal.
      // Keep the original first deal so an existing run can be resumed.
      var magicStages=[
        ['corners',24,17,null,0,1229],
        ['full',22,16,'specials',2,1230],
        ['diamond',22,18,null,0,1231],
        ['corners',19,17,'ice',4,1332],
        ['hole',20,19,'locks',3,1833],
        ['full',20,20,'jelly','center',1434],
        ['pillars',22,19,'specials',3,1435],
        ['diamond',21,18,'glaze',4,1236],
        ['hole',25,18,null,0,2137],
        ['corners',23,19,'ice',6,1538],
        ['full',23,20,'locks',5,1239],
        ['pillars',19,22,'jelly','center',2740],
        ['diamond',24,20,'specials',4,1241],
        ['hole',21,22,'glaze',5,1242],
        ['corners',20,24,'jelly','rows',2643],
        ['full',28,18,null,0,1244],
        ['diamond',23,20,'ice',7,1245],
        ['pillars',22,23,'locks',4,2246],
        ['corners',26,19,'specials',5,1347],
        ['full',23,24,'jelly','checker',2148],
        ['hole',23,23,'ice',7,2949],
        ['corners',24,20,'glaze',7,1650],
        ['diamond',22,24,'locks',6,1551],
        ['pillars',28,21,null,0,1652],
        ['full',26,21,'ice',9,1453],
        ['hole',24,24,'jelly','rows',1954],
        ['corners',26,22,'specials',6,1655],
        ['diamond',24,25,'glaze',8,1356],
        ['corners',24,25,'locks',5,2857],
        ['corners',30,26,'jelly','checker',1858]
      ];
      function magicChallenge(stage){
        var row=magicStages[stage-1],kind=row[3],count=row[4];
        var d={magic:true,rotation:stage-1,theme:'realm7',shape:row[0],goals:['collect'],collectT:17,collect:row[1],
          moves:row[2]+(NX===7 && stage>1?2:0),deal:row[5]};
        if(kind){
          d.goals.push(kind);
          if(kind==='ice'||kind==='glaze'){d[kind]='scatter';d[kind+'N']=count;}
          else d[kind]=count;
        }
        return d;
      }
      function magicDef(n){
        return {magic:true,rotation:Math.floor((n-29)/20),theme:'realm7',shape:'corners',goals:['collect'],collectT:17,collect:n>=209?26:24,moves:NX===7 ? 17 : 15};
      }
      function levelDef(n,daily) {
        if(!daily && moonLevel(n))return magicDef(n);
        var visit=excursion(n);
        if(!daily && visit>=0)return islandTrip(visit);
        var late = !daily && n>1000 && (n%10===4 || n%10===6);
        var d = late ? lateOrder(n) : levelBase(n);
        // At the new visits retain the generated layout, obstacles, move budget
        // and goals. When collecting a colour, the witch always asks for moons.
        if(!daily && magicLevel(n)){
          d.magic=true;
          d.theme='realm7';
          // Jelly and delivery goals need more chances to make matches near the bottom.
          d.fullPalette=!d.goals.includes('jelly') && !d.goals.includes('beans');
          d.rotation=Math.floor((n-36)/20)+2;
          if(d.goals.includes('collect'))d.collectT=17;
        }
        if (!daily && !late && formLevel(n, d)) {
          d.shape = FORM_NAMES[(n + Math.floor(n / 5)) % FORM_NAMES.length];
          d.moves += {gates: 4, waist: 2, rooms: 2}[d.shape] || 0;   // measured against the full board, 30 runs a level
        }
        // Falling stars and what the bosses throw also help: fewer moves and stronger bosses in return (24 runs a level)
        if (!daily && n > 6 && n % 7 === 4 && !d.devil && !d.boss && !d.magic) d = Object.assign({}, d, { star: true, moves: d.moves - 4 });
        if (!daily && d.boss) d = Object.assign({}, d, { bossHp: Math.round(d.bossHp * [1, 1.04, 1.28, 1, 1, 1.28][bossOf(n).id]) });
        // First workshop creation order after the boss. Keep its original move budget.
        if (!daily && n === 51) d.specials = 4;
        return TUNE[n] && !d.devil ? Object.assign({}, d, { moves: d.moves + TUNE[n] }) : d; }   // (the devil's levels took the places of measured ones: those fittings are not theirs)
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
        // Candy Crush pacing across levels 21–2000: every 5th-wave boss slot (n % 5 === 3: L23, L28, L33, L38, ...) is a
        // full Devil Boss level rotating through all 4 Devil World mechanics so colleagues on high levels hit them regularly!
        // Protected calibration/test levels (L26, L27, L35) remain untouched.
        // Every 10th level from L20 (L20, L30, L40, L50... right after each chapter's Devil levels): Epic Red Devil BOSS FIGHT with HP bar!
        if (isBossLevel(n)) {
          outDef.theme = 'devil'; outDef.devil = true; outDef.magma = true; outDef.chili = true; outDef.boss = true;
          outDef.shape = 'full'; outDef.goals = ['boss']; outDef.soda = 0; outDef.stream = null; outDef.lavaPath = false;
          // his strength by what the simple player takes off him in a level's moves (2026-12-10, 60 runs a level: about 19 a
          // move, a quarter of the runs under 17): 15 a move at first (won nine times in ten), 18.5 from level 90 (about half)
          outDef.moves = 28 + (n >= 60 ? 2 : 0);
          outDef.bossHp = Math.round(outDef.moves * (15 + Math.min(3.5, Math.floor((n - 20) / 10) * 0.5)));
        }
        else if (n % 5 === 3) {
          outDef.theme = 'devil'; outDef.devil = true; outDef.magma = true; outDef.chili = true;
          var dvMode = Math.floor((n - 23) / 5) % 4;
          var sc = Math.min(6, Math.floor((n - 20) / 40));
          if (dvMode === 0) { outDef.shape = 'full'; outDef.goals = ['soda', 'collect']; outDef.soda = 3; outDef.bottles = 4 + (n > 80 ? 1 : 0); outDef.collect = 12 + sc; outDef.collectT = 21; outDef.moves = Math.max(26, outDef.moves); }
          else if (dvMode === 1) { outDef.shape = 'full'; outDef.goals = ['bubbles']; outDef.bubbles = 1; outDef.lavaPath = true; outDef.moves = Math.max(28, outDef.moves); }
          else if (dvMode === 2) { outDef.shape = 'full'; outDef.goals = ['locks', 'ice']; outDef.locks = 10 + Math.min(4, sc); outDef.lockDevils = true; outDef.ice = 'scatter'; outDef.iceN = 6 + Math.min(3, sc); outDef.layers = 2; outDef.flames = 'center'; outDef.chili = false; outDef.moves = Math.max(28, outDef.moves); }
          else { outDef.shape = 'full'; outDef.goals = ['collect', 'ice']; outDef.collect = 22 + sc; outDef.collectT = 22; outDef.ice = 'sides'; outDef.layers = 2; outDef.cinnamon = true; outDef.glaze = 'middle'; outDef.glazeN = 6; outDef.moves = Math.max(30, outDef.moves); }
        }
        else if (n !== 27 && n % 5 === 2) {
          // New Frozen World levels across L22, L32, L37, L42... rotating Frozen Soda+Ice, Frozen Pufs+Ice, Frozen Glacier Jelly
          outDef.theme = 'frozen'; outDef.frozen = true;
          var fzMode = Math.floor((n - 22) / 5) % 3, fsc = Math.min(6, Math.floor((n - 20) / 40));
          if (fzMode === 0) { outDef.shape = 'full'; outDef.goals = ['soda', 'ice']; outDef.soda = 2; outDef.bottles = 4; outDef.ice = 'scatter'; outDef.iceN = 7 + Math.min(4, fsc); outDef.layers = 2; outDef.moves = Math.max(28, outDef.moves); }
          else if (fzMode === 1) { outDef.shape = 'full'; outDef.goals = ['collect', 'ice']; outDef.collect = 18 + fsc; outDef.collectT = 23; outDef.ice = 'middle'; outDef.layers = 2; outDef.moves = Math.max(26, outDef.moves); }
          else { outDef.shape = 'corners'; outDef.goals = ['jelly', 'ice']; outDef.jelly = 'center'; outDef.jelly2 = true; outDef.ice = 'scatter'; outDef.iceN = 6 + Math.min(4, fsc); outDef.layers = 2; outDef.moves = Math.max(28, outDef.moves); }
        }
        else if (n !== 35 && n % 10 === 5 && !has2('beans') && !has2('choc') && !has2('locks') && shp === 'full') outDef.stream = { rows: [2, 3], dir: (n & 1) ? 1 : -1 };
        else if (n % 12 === 4 && !has2('beans') && !has2('choc') && !has2('locks')) { outDef.goals = ['glaze']; outDef.glaze = 'scatter'; outDef.glazeN = 12; outDef.moves = Math.max(24, outDef.moves); }
        else if (n % 12 === 8 && shp === 'full' && !has2('beans')) { outDef.goals = ['bubbles']; outDef.bubbles = 1 + (n > 60 ? 1 : 0); outDef.soda = 2; outDef.moves = Math.max(26, outDef.moves); }
        return outDef;
      }
      // personal records (each level's best points, each day's puzzle) and failed tries in a row (for the offer of help)
      var BEST_KEY = 'minkaCandyBestV1', FAIL_KEY = 'minkaCandyFailsV1';
      function store(k) { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (_e) { return {}; } }
      function keep(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_e) {} }
      // Independent workshop challenges. Never insert into the classic seeded
      // SHAPES or LEVELS tables: that would change deals already in progress.
      var BOX_COUNT = 240;
      // The islands have their own runs. Slots 1..240 still belong to the Master Box.
      var ISLAND_SIZE=30, islands=[
        ['Saules džungļi','Zelta rūtiņa notīra astoņus kaimiņus.',0,4,1,3,2,5],
        ['Ledus pils','Zelta rūtiņa notīra abas diagonāles.',2,0,3,2,1,4],
        ['Lavas upe','Zelta rūtiņa izkausē divas rindas.',5,4,0,3,1,5],
        ['Konga spēks','Zelta rūtiņa notīra trīs kolonnas.',3,0,5,4,2,3],
        ['Nošu pilsēta','Zelta rūtiņa notīra rindu un kolonnu.',1,3,2,0,5,4],
        ['Pērļu līcis','Zelta rūtiņa dod divus gājienus.',4,1,0,2,5,3],
        ['Karameļu darbnīca','Savieno konfekti zelta rāmī, un portāls ievilks visas tās krāsas konfektes.',0,2,1,4,3,5],
        ['Burves automāts','Savieno figūru zelta rāmī. Burves zibens savāks līdz trim mēnestiņiem!'],
        ['Mura kubs','Izpildi katras kuba puses uzdevumu.']
      ];
      var islandCount=islands.length*ISLAND_SIZE;
      function island(n) { return Math.floor((n-1001)/ISLAND_SIZE); }
      function leg(n) { return 1+(n-1001)%ISLAND_SIZE; }
      function islandKey(i,name) { return 'minkaCandyIsleV1:'+i+'|'+(name||player||'?'); }
      function explored(i) { return Math.min(ISLAND_SIZE,Math.max(0,store(islandKey(i)).done|0)); }
      function islandTitle(n) { if(island(n)===magicId)return islands[magicId][0]+' '+leg(n)+'/'+ISLAND_SIZE; return (island(n)===workshopId?'Darbnīca':islands[island(n)][0])+' '+leg(n)+' / '+ISLAND_SIZE; }
      var medalNames = ['Saules zieds','Ledus roze','Lavas sirds','Konga zelts','Zelta akords','Jūras pērle','Portāla atslēga','Mēness medaļa','Mura kristāls'];
      function islandIcon(i){return i===cubeId?'games/wellpop/assets/gem.webp':i===magicId?'assets/candy/magic/moon.webp':i===workshopId?'assets/club/textures/fx_blue_portal.webp':'assets/club/textures/gem'+i+'.webp';}
      function islandCover(i){return i===cubeId?'games/wellpop/assets/muris-cover.webp':i===magicId?'assets/candy/magic/stage.webp':i===workshopId?'assets/club/salon.webp':'assets/club/textures/realm'+i+'.webp';}
      function medal(i) {
        return '<i class="sw-isle-medal" title="'+medalNames[i]+'"><img src="'+islandIcon(i)+'" alt="'+medalNames[i]+'"></i>';
      }
      // Match the cabinet aperture in the 1774 x 887 workshop painting.
      function arcadePreview(){
        var icons=['d/p15','nog/pufs-happy','nog/koro-tired','nog/zakis-very-tired','nog/pufs-frozen'];
        var rows=['14032','23140','12401','30243'];
        return '<svg class="sw-arcade-preview" aria-hidden="true" viewBox="43 185 751 472" preserveAspectRatio="xMidYMid slice">'
          +'<image href="assets/club/salon.webp" width="1774" height="887"/>'
          +'<path fill="#142849" d="M170 327L292 328Q302 328 304 338L325 437Q327 447 316 447L192 455Q184 455 182 445L162 338Q160 327 170 327"/>'
          +'<g transform="matrix(1 -.025 .187 1 165 333)">'+rows.map(function(row,y){
            return row.split('').map(function(id,x){
              return '<image href="assets/candy/'+icons[id]+'.webp" width="27" height="27" x="'+(x*27.4)+'" y="'+(y*29)+'"/>';
            }).join('');
          }).join('')+'</g><circle cx="238" cy="456" r="13" fill="url(#sw-stick)"/>'
          +'<defs><radialGradient id="sw-stick" cx=".35" cy=".2" r=".75"><stop stop-color="#ffd59f"/><stop offset=".32" stop-color="#ff3926"/><stop offset="1" stop-color="#961112"/></radialGradient></defs></svg>';
      }
      function magicPreview(){
        return '<div class="sw-magic-preview" aria-hidden="true"><img src="assets/candy/magic/moon.webp" alt=""><img src="assets/candy/magic/witch_cat_art.webp" alt=""><img src="assets/club/icons/blue_star.webp" alt=""></div>';
      }
      function islandMenu(){
        var st = starsOf();
        prepareIsland();
        return '<div class="sw-islands">'+islands.map(function(info,i){
          var done = explored(i), count = 0;
          for (var j=1; j<=ISLAND_SIZE; j++) count += st[1000+i*ISLAND_SIZE+j] || 0;
          var shade = i===cubeId?'linear-gradient(transparent 58%,#161336ad 100%),linear-gradient(40deg,#18143aba,transparent 52%)':'linear-gradient(transparent 25%,#132041ee 95%)';
          return '<button type="button" data-x="isle:'+i+'" style="background-image:'+shade+',url('+islandCover(i)+')">'+(i===workshopId?arcadePreview():i===magicId?magicPreview():'')+(done===ISLAND_SIZE?medal(i):'')+'<b>'+info[0]+'</b><span>'+done+' / '+ISLAND_SIZE+'<em>★ '+count+'</em></span></button>';
        }).join('')+'</div>';
      }
      function boxKey() { return 'minkaCandyBoxV1|' + (player || '?'); }
      function boxDone() { return Math.min(BOX_COUNT, Math.max(0, store(boxKey()).done | 0)); }
      function boxDef(n) {
        // Use the ordinary host's board schema for storage and the result sheet.
        if(island(n)===cubeId)return {moves:24,goals:['collect'],collect:12,theme:'classic'};
        if(island(n)===magicId)return magicChallenge(leg(n));
        if(n>1000){
          var world=island(n), j=leg(n)-1, rank=Math.floor(j/6);
          var profile=islands[world][2+j%6], d=boxDef(1+42*rank+profile);
          d.theme='realm'+world;
          if(d.goals.includes('collect'))d.collectT=[17,20,23][(world+j+rank)%3];
          d.moves+=j<3?3:1;
          if(world===workshopId){
            if(d.goals.includes('collect'))d.collectT=[18,20,17,23,19][(j+rank)%5];
            if(profile===1)d.jelly=rank%2?'all':'center';
          }
          // The perforated ring cuts the two bottom pockets off from normal matches.
          if(profile===5)d.choc=islandShape(n)===1?'middle':j%2?'bottom':'corners';
          return d;
        }
        var tier = Math.floor((n - 1) / 40), slot = (n - 1) % 6;
        var goals = [['collect'], ['jelly'], ['ice','collect'], ['locks','specials'], ['glaze','collect'], ['choc','specials']][slot];
        return { moves: [20,21,26,27,25,30][slot] + (tier >= 3 ? 2 : 0), goals: goals,
          theme: ['mint','berry','frozen','classic','berry','classic'][slot],
          collect: 13 + tier * 2, ice: 'scatter', iceN: 6 + tier, layers: tier >= 4 ? 2 : 1,
          jelly: 'center', jelly2: slot===1 && tier>=2, locks: 4+tier,
          glaze: slot===4?'scatter':null, glazeN: 5+tier, specials: 2+Math.floor(tier/3),
          choc: (n/6)%2 ? 'corners' : 'bottom' };
      }
      function islandShape(n) { return (island(n)+leg(n)+Math.floor(leg(n)/5))%6; }
      function boxHole(n) {
        var shape = (n-1+Math.floor((n-1)/8)*3)%8;
        return function (x,y) {
          var a=Math.min(x,NX-1-x), b=Math.min(y,NY-1-y);
          if(n>1000){
            if(island(n)===workshopId){
              // A chute, two opposing gates and a narrow waist alternate with the ring boards.
              switch(leg(n)%6){
                case 1:return y>=NY-2 && a<y-NY+3;
                case 2:return b===0 && a===2 || b===2 && !a;
                case 3:return a+b<1 || b===3 && a<2;
              }
            }
            switch(islandShape(n)) {
              case 0:return a+b<2 || a===2 && !b;
              case 1:return a===1 && b===2 || a===2 && b===1;
              case 2:return !a && b!==2;
              case 3:return !b && a<2 || a===1 && b===3;
              case 4:return x%2===0 && (y===0 || y===NY-1);
              case 5:return a===0 && b===0 || a===2 && b===2;
            }
          }
          switch (shape) {
            case 0: return !a && b===3 || !b && a>=3;
            case 1: return a===2 && (b===1 || b===2);
            case 2: return a+b<2;
            case 3: return a===1 && b===1 || !a && b===2;
            case 4: return a<2 && b===3;
            case 5: return b===1 && (a===1 || a===2);
            case 6: return b===0 && a===2 || a===0 && b===2;
            default: return (x===1 && y<3) || (x===NX-2 && y>NY-4);
          }
        };
      }
      function earnedStars() {
        return Math.max(1, G.starAt.filter(function (v) { return G.score >= v; }).length);
      }
      function winStars(n) {
        return '<p class="sw-big-stars sw-wb-stars" aria-label="'+n+' / 3">' + [0,1,2].map(function (i) {
          return '<i class="'+(i<n?'on':'')+(i===1?' is-mid':'')+'" style="--d:'+i*170+'ms"><img src="assets/candy/ui/ico-star.webp?v=1" alt=""></i>';
        }).join('')+'</p>';
      }
      function scoreSummary(was) {
        var gain = Math.max(0,G.score-was);
        return '<div class="sw-wb-score"><b>'+fmtScore(G.score)+'</b>'+moveBonusLine()+'<small>'+(gain?(was?'Jauns līmeņa rekords':'Tavs līmeņa rekords'):'Tavs līmeņa rekords '+fmtScore(was))+'</small>'
          + (G.daily ? '' : '<small>'+(gain?'Kopvērtējumā +'+fmtScore(gain):'Kopvērtējums nemainās')+'</small>')+'</div>';
      }
      function boxEnd(win) {
        var n=G.bonus;
        G.over=true; hint=null; saveRun();
        if(n>1000){
          var i=island(n), last=leg(n)===ISLAND_SIZE;
          var result = '', first = leg(n)>explored(i);
          if(win){
            var stars = earnedStars();
            saveStars(n,stars);
            if(first) keep(islandKey(i),{done:leg(n)});
            var previous = recordPlay(G.score,stars);
            var chest = !G.chestClaimed && claimChest(true);
            var mm = metaLoad();
            mm.qProg.levels = (mm.qProg.levels || 0)+1;
            var prize=250;
            if (first && last) mm.coins += prize;
            metaSave(mm);
            confetti();
            result = winStars(stars)+scoreSummary(previous)
              + (last ? '<div class="sw-isle-prize">'+medal(i)+medalNames[i]+(first?' +'+prize+' '+COIN_ICO:'')+'</div>' : '')
              + (chest ? '<div class="sw-wb-chip">'+COIN_ICO+' +50 un āmuriņš</div>' : '');
          }
          snd(win?'goal':'lose');
          var panel = sheet('<div class="sw-winbox sw-isle-result"><div class="sw-wb-ribbon'+(win?'':' is-lose')+'"><span>'+islandTitle(n)+'</span><b>'
            +(win?(last?'Sala izpētīta!':i===magicId?'Burvestība izdevās!':'Izdevās!'):'Gājieni beigušies')+'</b></div>'+result
            +'<div class="sw-row2 sw-wb-acts"><button type="button" class="sw-wb-map" data-x="back">Karte</button>'
            +(win?'<button type="button" class="sw-wb-map" data-x="again">Atkārtot</button>':'')
            +'<button type="button" class="sw-go sw-wb-next" data-x="'+(win?'next':'again')+'">'+(win?(last?'Nākamā sala':'Tālāk'):'Vēlreiz')+'</button></div></div>',function(x){
              if(x==='back'){enterSweet({},function(){mapSheet('events');}); return;}
              var next=(i+1)%islands.length;
              enterSweet({bonus:x!=='next'?n:last?1001+next*ISLAND_SIZE+explored(next)%ISLAND_SIZE:n+1});
            });
          panel.querySelector('.sw-card').classList.add('is-win');
          return;
        }
        if (win) keep(boxKey(),{done:Math.max(n,boxDone())});
        snd(win?'goal':'lose');
        sheet('<h3>Meistara kaste '+n+' / '+BOX_COUNT+'</h3><p>'+
          (win ? (n===BOX_COUNT?'Visas kastes atvērtas!':'Kaste atvērta!') : 'Gājieni beigušies')+'<br>'+G.score+' p.'+(win && G.rushed ? '<br>'+moveBonusLine() : '')+'</p>'+
          '<button type="button" class="sw-go" data-x="box">'+(win && n<BOX_COUNT?'Nākamā kaste':'Spēlēt vēlreiz')+'</button>'+
          '<button type="button" class="sw-ghost" data-x="back">Atpakaļ pie līmeņiem</button>',function(x){
            enterSweet(x==='box' ? {bonus:win?Math.min(n+1,BOX_COUNT):n} : {});
          });
      }
      function recKey() { return G.bonus ? 'box'+G.bonus : G.daily ? 'd' + today : String(G.level); }
      function fails(add) { var f = store(FAIL_KEY), k = recKey(); f = { k: k, n: f.k === k ? f.n || 0 : 0 }; if (add != null) { f.n = add ? f.n + 1 : 0; keep(FAIL_KEY, f); } return f.n; }
      function dailyDef() { return levelDef(21 + ((rng(seedOf('candy-daily:' + today))() * 30) | 0),true); }
      var total = 0;   // today's points over all the levels played (the day's table)
      // Autosave (one run per player): the board, moves, goals, points, the generator's place and the rules' version,
      // written whenever the board stands still (a move resolved, a level laid) and on close, so the game opens where
      // it was left. Older valid widths are upgraded without resetting the attempt.
      var RUN_KEY = 'minkaCandyRunV1', RUN_V = 1;
      function syrupFailKey(lv){return 'minkaSyrupFailsV1|'+player+'|'+lv;}
      // A replay from the map gets one separate slot per player. Decide when
      // dealing, so progress sync or a win cannot change which slot we clear.
      function isReplay(o) {
        return !o.syrup && !o.bonus && !o.daily && o.level > 0 && o.level < levelsBest().level;
      }
      function runKey(box, replay) {
        if(syrup)return 'minkaSyrupRunV1|'+player+'|'+syrup.lv;
        return (box>1000 ? 'minkaCandyIslandRunV1:'+island(box) : box ? 'minkaCandyBoxRunV1' : replay ? 'minkaCandyReplayV1' : RUN_KEY) + '|' + (player || '?'); }
      var runOwner = null;   // who the board on screen belongs to: after "Kas spēlē?" it is still the last player's until a level starts
      function saveRun() {
        if (!SW || SIM || choosing || !G.board || !G.board.length || runOwner !== player) return;
        if (G.over) { try { localStorage.removeItem(runKey(G.bonus, G.replay)); } catch (_e) {} return; }
        if (busy) return;   // half a move: the last still board stays saved
        keep(runKey(G.bonus, G.replay), { v: RUN_V, nx: NX, ny: NY, day: today, rs: G.rnd.get(), at: Date.now(), g: G, doubleMoves:syrup?comboX2:undefined });
      }
      // what is moving ends now, in order (a cascade, a sugar rush), as the logic would have it: then there is a still board to keep
      function finishNow() {
        if (SIM || !G.board) return;
        FF = true;
        try {
          if (G.rushing && rushStep) rushStep();
          for (var guard = 0; anim.length && guard < 5000; guard++) { var list = anim; anim = []; list.forEach(function (a) { a.each(1); if (a.done) a.done(); }); }
        } catch (_e) {}
        resetFlights();
        FF = false;
      }
      function levelHoles(d, bonus) {
        return bonus && !d.magic ? boxHole(bonus) : d.boss ? BOSS_HOLE : SHAPES[d.shape] || FORMS[d.shape] || SHAPES.full;
      }
      // Upgrade a saved 7–9 column deal in place. Keep tiles at their old coordinates
      // unless the wider level mask or the turn of the lava path moves their slot.
      function widenRun(cols) {
        var holeAt = levelHoles(G.def, G.bonus), added = [], changed = [];
        for (var y = 0; y < NY; y++) {
          var from = [], spare = [], displaced = [], x;
          for (x = 0; x < NX; x++) {
            var hole = !!holeAt(x, y);
            if (x < cols && !G.hole[y][x]) {
              if (hole) displaced.push(x);
              else from[x] = x;
            } else if (!hole) spare.push(x);
            G.hole[y][x] = hole;
          }
          // The vertical turn on the right follows the penultimate column.
          if (G.lavaPath && y === 2) {
            from[cols - 2] = from[NX - 2];
            from[NX - 2] = cols - 2;
          }
          displaced.forEach(function (src) { from[spare.shift()] = src; });
          var row = G.board[y];
          changed[y] = G.hole[y].map(function (_, i) { return from[i] !== i; });
          G.board[y] = G.hole[y].map(function (hole, i) {
            return hole ? { t: HOLE, s: '', dy: 0, k: 1, a: 1, sq: 0 } : row[from[i]] || null;
          });
          ['jelly', 'jCrack', 'flames'].forEach(function (key) {
            if (!G[key]) return;
            var layer = G[key][y];
            G[key][y] = G.hole[y].map(function (_, i) { return layer[from[i]] || 0; });
          });
          for (x = 0; x < NX; x++) if (!G.board[y][x]) {
            added[y * NX + x] = true;
            G.board[y][x] = fresh(x, y, true);
          }
        }
        // A saved line of locked devils can be intentional. Resolve only lines
        // formed by the expansion, without discarding a displaced glazed tile.
        function newLine() {
          return runs().find(function (line) {
            return line.cells.some(function (p) { return changed[p[1]][p[0]]; });
          });
        }
        for (var pass = 0; pass < 24; pass++) {
          var line = newLine();
          if (!line) break;
          var p = line.cells.find(function (q) { return added[q[1] * NX + q[0]]; });
          if (p) {
            G.board[p[1]][p[0]] = fresh(p[0], p[1], true);
          } else {
            // Move the displaced sweet into a new slot of a different colour.
            p = line.cells.find(function (q) { return changed[q[1]][q[0]]; });
            var slot = added.findIndex(function (free, i) {
              return free && G.board[Math.floor(i / NX)][i % NX].t !== line.t;
            });
            if (slot < 0) break;
            swapIn(p[0], p[1], slot % NX, Math.floor(slot / NX));
            added[slot] = false;
            added[p[1] * NX + p[0]] = true;
          }
        }
        if (newLine() || !hasMove()) shuffle();
      }
      function resumeRun(o) {
        var r = store(runKey(o.bonus)), g = r.g;
        // An older version may have saved this exact level in the original slot.
        if ((!g || g.level !== o.level) && isReplay(o)) {
          r = store(runKey(0, true));
          g = r.g;
        }
        if (g && (g.bonus||0)!==(o.bonus||0)) return false;
        if (!g || r.v !== RUN_V || !Number.isInteger(r.nx) || r.nx < N || r.nx > NX || r.ny !== NY || !Array.isArray(g.board) || g.board.length !== NY || !g.board.every(function (row) { return Array.isArray(row) && row.length === r.nx; }) || g.over || !(g.moves > 0)) return false;   // out of moves: that try is over, a fresh board
        if (g.daily ? (r.day !== today || (o.level && !o.daily)) : (o.daily || (o.level && o.level !== g.level))) return false;
        // A default launch follows the latest unlock. A deliberate map replay can still resume.
        if (!g.daily && !g.bonus && !o.level && Math.max(g.level, g.replayThrough || 0) < levelsBest().level) return false;
        if(o.syrup) {
          if(!g.def || !Array.isArray(g.set) || !Array.isArray(g.hole) || g.level!==o.level ||
             (g.brew && g.brew.cols!==NX) || g.def.scene!==o.syrup.def.scene || g.set.join()!==o.syrup.def.set.join() || g.def.goals.join()!==o.syrup.def.goals.join())return false;
          // A stable save may coincide with the last cosmetic landing tween.
          g.board.forEach(function(row){row.forEach(function(c){
            if(c){ c.dx=c.dy=c.sq=0; c.k=c.a=1; }
          });});
          G=g; G.rnd=rng(1); G.rnd.set(r.rs); G.free=G.rushing=false;
          comboX2=r.doubleMoves||0;
          if(r.nx<NX)widenRun(r.nx);
          laid();
          return true;
        }
        var curDef = magicLevel(g.level) && g.def && !g.def.magic ? g.def : g.bonus ? boxDef(g.bonus) : g.daily ? dailyDef() : levelDef(g.level);
        if (g.def) { g.def.soda = curDef.soda || 0; g.def.stream = curDef.stream || null; g.def.lavaPath = !!curDef.lavaPath; g.def.cinnamon = !!curDef.cinnamon; g.def.chili = !!curDef.chili; g.def.theme = curDef.theme || g.def.theme; g.def.devil = !!curDef.devil; g.def.magma = !!curDef.magma; g.def.boss = !!curDef.boss; g.def.frozen = !!curDef.frozen; }
        // Keep the deal and every special already made when resuming an older target.
        if (g.level === 51 && !g.daily && !g.bonus && g.def && g.spNeed > curDef.specials) {
          g.spNeed = g.def.specials = curDef.specials;
        }
        var isSoda = !!(curDef && curDef.soda), isDev = !!(curDef && (curDef.devil || curDef.theme === 'devil')), isMag = !!(curDef && curDef.magma);
        var magT = g.set && g.set.indexOf(22) >= 0 ? 22 : 21;
        g.board.forEach(function (row) { row.forEach(function (c) { if (c) { c.dx = 0; c.dy = 0; c.k = 1; c.a = 1; c.sq = 0; delete c.spent; delete c.lift; if (!isSoda) delete c.bottle; if (c.t === 2 && g.set && g.set.indexOf(18) >= 0) c.t = 14; if (isDev && c.t === 20) c.t = 21; if (isMag && c.bottle && c.t !== magT) c.t = magT; } }); });
        if (g.set && g.set.indexOf(18) >= 0) { g.set = g.set.map(function (t) { return t === 2 ? 14 : (isDev && t === 20) ? 21 : t; }); if (g.goal && g.goal.t === 2) g.goal.t = 14; if (isDev && g.goal && g.goal.t === 20) g.goal.t = 21; }
        if (g.jellyTotal == null) g.jellyTotal = g.jellyLeft || 0;
        if (g.iceTotal == null) g.iceTotal = g.iceLeft || 0;
        if (g.chocTotal == null) g.chocTotal = g.chocLeft || 0;
        if (g.lockTotal == null) g.lockTotal = g.lockLeft || 0;
        var glazeCnt = 0;
        g.board.forEach(function (row) { row.forEach(function (c) { if (c && c.glaze > 0) glazeCnt++; }); });
        if (g.glazeLeft == null || (glazeCnt > 0 && g.glazeLeft === 0)) g.glazeLeft = glazeCnt;
        if (g.glazeTotal == null || g.glazeTotal < g.glazeLeft) g.glazeTotal = g.glazeLeft;
        if (g.bubbleNeed == null) g.bubbleNeed = 0;
        if (g.bubbleGot == null) g.bubbleGot = 0;
        if (g.bottlesNeed == null) g.bottlesNeed = 0;
        if (g.bottlesGot == null) g.bottlesGot = 0;
        g.stream = curDef && curDef.stream ? curDef.stream : null;
        g.lavaPath = curDef && curDef.lavaPath ? buildLavaPath(NX, NY) : null;
        g.streamDone = true;
        if (!g.jCrack) { g.jCrack = []; for (var cy = 0; cy < NY; cy++) { g.jCrack.push([]); for (var cx = 0; cx < NX; cx++) g.jCrack[cy].push(0); } }
        g.soda = isSoda ? (g.soda || curDef.soda) : 0;
        G = g; G.rnd = rng(1); G.rnd.set(r.rs); G.free = false; G.rushing = false;
        buddyPending = false;
        if (r.nx < NX) widenRun(r.nx);
        for (var hy = 0; hy < NY; hy++) for (var hx = 0; hx < NX; hx++) {
          if (!G.board[hy][hx]) G.board[hy][hx] = (G.hole && G.hole[hy] && G.hole[hy][hx]) ? { t: HOLE, s: '', dy: 0, k: 1, a: 1, sq: 0 } : fresh(hx, hy, false);
        }
        laid();
        if (r.nx < NX) saveRun();
        return true;
      }
      // o: { level, seed, daily, assist }
      // The campaign owns the attempt, inventory, scores and rewards. The frame
      // only plays one specified cube. Its own profile and progression stay idle.
      var cubeFrame = null;
      function closeCube() {
        if (cubeFrame) cubeFrame.close();
        cubeFrame = null;
      }
      function mountCube(previous) {
        // Keep the result visible and inert while the next WebGL board starts.
        function uncover(){
          if(previous)previous.remove();
          previous=null;
        }
        var host=w.el.querySelector('.sw-candy.sw-hud'), run=G, owner=player;
        var cover=el('div','sw-cube', '<div class="sw-cube-load"><b>Mura kubs</b><span>Saliec trīs. Izpildi mērķi, lai kubs pagrieztos.</span><button type="button" class="sw-go" hidden>Vēlreiz</button><button type="button" class="sw-ghost">Karte</button></div>');
        var frame=document.createElement('iframe'), ready=false;
        frame.title='Mura kubs';
        frame.allow='autoplay';
        var label=run.bonus?leg(run.bonus)+' / '+ISLAND_SIZE:run.level;
        var src=new URL('../../games/wellpop/index.html',SELF);
        src.search='?embed=1&candy=1&v=20261221engine1';
        function send(type,data){
          if(frame.contentWindow)frame.contentWindow.postMessage(Object.assign({type:type},data),location.origin);
        }
        function sync(){
          send('candy:inventory',{boosts:boosts(),muted:sfxOff});
        }
        function fail(){
          if(ready)return;
          uncover();
          cover.classList.add('is-failed');
          cover.querySelector('span').textContent='Kubu neizdevās ielādēt. Pārbaudi WebGL un savienojumu.';
          cover.querySelector('.sw-go').hidden=false;
          // A device without WebGL must still be able to finish the campaign.
          if(!run.bonus && !cover.querySelector('.sw-cube-classic')){
            var classic=el('button','sw-ghost sw-cube-classic','Spēlēt parasto līmeni');
            classic.type='button';
            classic.onclick=function(){
              closeCube();
              delete run.muris;
              delete run.murisState;
              laid();saveRun();kick();
            };
            cover.querySelector('.sw-cube-load').appendChild(classic);
          }
        }
        function receive(e){
          if(e.origin!==location.origin || e.source!==frame.contentWindow || !e.data ||
              G!==run || player!==owner || run.over || choosing)return;
          var d=e.data;
          if(d.type==='candy:failed'){fail();return;}
          if(d.type==='candy:ready' && !ready){
            send('candy:start',{level:run.muris,label:label,player:owner,avatar:faceHtml(owner),
              leaders:(boardCache||[]).slice(0,3).map(function(r){return [r.name,{points:r.points}];}),
              boosts:boosts(),muted:sfxOff,state:run.murisState});
          }else if(d.type==='candy:playing'){
            clearTimeout(timer);
            ready=true;
            cover.classList.add('is-ready');
            uncover();
            if(sheetUp())send('candy:pause',{paused:true});
          }else if(ready && d.type==='candy:save'){
            run.murisState=d.state;
            saveRun();
          }else if(ready && d.type==='candy:win'){
            if(!Number.isSafeInteger(d.score) || d.score<1 || d.score>200000)return;
            run.score=d.score;
            send('candy:pause',{paused:true});
            armed=null;
            levelDone();
            paintBoost();
            kick();
          }else if(ready && d.type==='candy:bonus'){
            // One slicing round precedes the final boss face. A restart can repeat it.
            if(!run.murisReward && BOOSTS.some(function(k){return k[0]===d.kind;})){
              var b=boosts();
              run.murisReward=true;
              saveRun();
              if((b[d.kind]||0)<5){b[d.kind]=(b[d.kind]||0)+1;saveBoosts(b);}
            }
            sync();
          }else if(ready && d.type==='candy:spend'){
            if(BOOSTS.some(function(k){return k[0]===d.kind;}) && boosts()[d.kind]>0)spend(d.kind);
            sync();
          }else if(ready && d.type==='wellpop:hud' && d.hud){
            armed=d.hud.armed;
            emitHud();
          }else if(ready && !sheetUp()){
            if(d.type==='candy:map')mapSheet(run.bonus?'events':'map');
            if(d.type==='candy:records')boardSheet();
            if(d.type==='candy:who')whoSheet();
            if(d.type==='candy:sound')window.__mkCandyCmd.sound();
          }
        }
        cover.querySelector('.sw-go').onclick=function(){closeCube();mountCube();};
        cover.querySelector('.sw-ghost').onclick=function(){mapSheet(run.bonus?'events':'map');};
        var timer=setTimeout(fail,18000);
        var observer=new MutationObserver(function(){
          if(!ready)return;
          if(run.over && sheetUp()){closeCube();kick();return;}
          send('candy:pause',{paused:sheetUp()});
          if(!sheetUp())sync();
        });
        observer.observe(host,{childList:true});
        cubeFrame={sync:sync,boost:function(k){
          if(ready && !sheetUp())send('wellpop:boost',{kind:k});
        },close:function(){
          clearTimeout(timer);
          observer.disconnect();
          uncover();
          window.removeEventListener('message',receive);
          // Removal can discard queued messages. Drain WebGL and media first.
          try {
            var api=frame.contentWindow && frame.contentWindow.__rgCube;
            if(api)api.destroy();else send('wellpop:close');
          } catch (_e) { /* navigation or an incomplete load */ }
          cover.remove();
          armed=null;
        }};
        window.addEventListener('message',receive);
        frame.addEventListener('load',function(){
          if(!ready && !frame.contentDocument)fail();
        });
        frame.src=src.href;
        cover.appendChild(frame);
        host.appendChild(cover);
      }
      function newLevel(o) {
        closeCube();
        syncDay();
        sel = drag = hov = null;
        hoverScales.clear();
        o = o || {};
        runOwner = player;
        buddyPending = false;
        if (SW && !SIM && o.seed == null && (!o.assist || o.syrup) && resumeRun(o)) return;
        var daily = !!o.daily, lv = daily || o.bonus ? 0 : Math.min(MAX_LV, o.level || Math.max(1, levelsBest().level)), d = o.bonus ? boxDef(o.bonus) : daily ? dailyDef() : o.syrup ? o.syrup.def : levelDef(lv);
        var seed = o.seed != null ? o.seed >>> 0 : o.bonus && d.magic ? d.deal : o.bonus ? seedOf('atelier:'+o.bonus) : daily ? seedOf('candy-daily-board:' + today) : (Math.random() * 4294967296) >>> 0;
        var r = rng(seed), ss = o.syrup ? {set:d.set,extra:-1} : sweetSet(r, o.bonus ? (o.bonus<41?7:13) : daily ? 13 : lv, d);
        G = { rnd: r, board: [], score: 0, moves: d.moves, over: false, chain: 0, stars: 0, set: ss.set, extra: ss.extra, level: lv, lvFrom: 0, def: null, daily: daily, seed: seed, spNeed: 0, spGot: 0,
          goal: { t: -99, need: 0, got: 0, done: true }, starAt: [d.moves * 80, d.moves * 130, d.moves * 190], hole: [], jelly: [], jCrack: [], flames: null, jellyLeft: 0, jellyTotal: 0, iceLeft: 0, iceTotal: 0,
          glazeLeft: 0, glazeTotal: 0, bubbleNeed: 0, bubbleGot: 0, bottlesNeed: 0, bottlesGot: 0, stream: d.stream || null, lavaPath: d.lavaPath ? buildLavaPath(NX, NY) : null, streamDone: true, soda: sodaStart(d) };
        if (o.bonus) G.bonus=o.bonus;
        G.lvNeed = G.starAt[0];   // (G.def is set once the board is laid: fresh() deals beans and countdowns only in play)
        var has = function (k) { return d.goals.indexOf(k) >= 0; }, holeAt = levelHoles(d, o.bonus), y, x;
        for (y = 0; y < NY; y++) { G.hole.push([]); for (x = 0; x < NX; x++) G.hole[y].push(!!holeAt(x, y)); }
        for (y = 0; y < NY; y++) { G.jelly.push([]); G.jCrack.push([]); for (x = 0; x < NX; x++) { var j = has('jelly') && !G.hole[y][x] && JELLY[d.jelly || 'all'](x, y) ? 1 : 0; G.jelly[y].push(j); G.jCrack[y].push(0); G.jellyLeft += j; } }
        G.jellyTotal = G.jellyLeft;
        G.jellyDone = !G.jellyLeft;
        for (y = 0; y < NY; y++) { G.board.push([]); for (x = 0; x < NX; x++) G.board[y].push(G.hole[y][x] ? { t: HOLE, s: '', dy: 0, k: 1, a: 1, sq: 0 } : fresh(x, y, true)); }
        if (has('ice')) {
          var spots = [];
          for (y = 1; y < NY; y++) for (x = 0; x < NX; x++) if (!G.hole[y][x] && (d.ice === 'middle' ? y === (NY >> 1) : d.ice === 'bottom' ? y === NY - 1 : d.ice === 'sides' ? ((x === 0 || x === NX - 1) && y >= 1 && y <= NY - 2) : true)) spots.push([x, y]);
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
        if (has('locks')) {
          plain(1).slice(0, d.locks || 6).forEach(function (q) {
            var lc = G.board[q[1]][q[0]];
            if (d.lockDevils && G.set.indexOf(21) >= 0) lc.t = 21;
            lc.lock = true; G.lockLeft++;
          });
        }
        if (d.flames) {
          G.flames = [];
          for (y = 0; y < NY; y++) { G.flames.push([]); for (x = 0; x < NX; x++) G.flames[y].push(0); }
          for (y = 1; y < NY - 1; y++) for (x = 1; x < NX - 1; x++) {
            var fc = G.board[y][x];
            if (!G.hole[y][x] && fc && fc.t >= 0 && !fc.lock && ((x + y) % 3 === 0)) G.flames[y][x] = 1;
          }
        }
        if (d.timers) { plain(0).filter(function (q) { return q[1] < NY / 2; }).slice(0, d.timers).forEach(function (q) { G.board[q[1]][q[0]].timer = d.timer || 12; }); G.timerSpawn = d.timers; }
        if (has('beans')) {
          G.beanNeed = d.beans || 2;
          var tops = []; for (x = 0; x < NX; x++) if (!G.hole[0][x] && G.board[0][x].t >= 0) tops.push(x);
          for (var bi = 0; bi < Math.min(2, G.beanNeed) && tops.length; bi++) { var bx = tops.splice((r() * tops.length) | 0, 1)[0]; G.board[0][bx] = { t: BEAN, s: '', dy: 0, k: 1, a: 1, sq: 0 }; }
          G.beanSpawn = G.beanNeed - Math.min(2, G.beanNeed);
        }
        if (has('glaze') || d.glaze) {
          var gSpots = [];
          for (y = 1; y < NY - 1; y++) for (x = 0; x < NX; x++) {
            var gc0 = G.board[y][x];
            if (G.hole[y][x] || !gc0 || gc0.t < 0 || gc0.lock || gc0.timer) continue;
            var gOn = d.glaze === 'middle' ? (y >= 2 && y <= 3 && x >= 1 && x <= NX - 2)
              : d.glaze === 'sides' ? ((x <= 1 || x >= NX - 2) && y >= 1 && y <= NY - 2)
              : true;
            if (gOn) gSpots.push([x, y]);
          }
          if (d.glaze === 'scatter' || d.glazeN) {
            for (var gi = gSpots.length - 1; gi > 0; gi--) { var gj = (r() * (gi + 1)) | 0, gt = gSpots[gi]; gSpots[gi] = gSpots[gj]; gSpots[gj] = gt; }
            gSpots = gSpots.slice(0, d.glazeN || 10);
          }
          gSpots.forEach(function (q) { G.board[q[1]][q[0]].glaze = d.glaze2 ? 2 : 1; G.glazeLeft++; });
        }
        if (has('bubbles')) {
          G.bubbleNeed = d.bubbles || 1; G.bubbleGot = 0;
          if (G.lavaPath && G.lavaPath.length >= 6) {
            var lp0 = G.lavaPath[0];
            G.board[lp0[1]][lp0[0]] = { t: BUBBLE, s: '', dx: 0, dy: 0, k: 1, a: 1, sq: 0 };
            // place 2 cracked volcanic obsidian rocks along the winding lava conveyor turns to smash open the path!
            [4, Math.min(G.lavaPath.length - 3, 10)].forEach(function (idx) {
              var rp = G.lavaPath[idx];
              if (rp && G.board[rp[1]][rp[0]] && G.board[rp[1]][rp[0]].t >= 0) {
                G.board[rp[1]][rp[0]] = { t: ICE, ice: 1, s: '', dy: 0, k: 1, a: 1, sq: 0 };
              }
            });
            G.bubbleNeed = 1;
          } else {
            var bCols = [];
            for (x = 0; x < NX; x++) { for (var by0 = NY - 1; by0 >= 0 && G.hole[by0][x]; by0--); if (by0 >= 2 && G.board[by0][x] && G.board[by0][x].t >= 0) bCols.push([x, by0]); }
            bCols.sort(function (a, b) { return Math.abs(a[0] - (NX - 1) / 2) - Math.abs(b[0] - (NX - 1) / 2); });
            for (var kb = 0; kb < Math.min(G.bubbleNeed, bCols.length); kb++) {
              var bpos = bCols[kb];
              G.board[bpos[1]][bpos[0]] = { t: BUBBLE, s: '', dx: 0, dy: 0, k: 1, a: 1, sq: 0 };
            }
            G.bubbleNeed = Math.min(G.bubbleNeed, bCols.length);
          }
        }
        if (has('soda')) { G.bottlesNeed = d.bottles || 4; G.bottlesGot = 0; if (!G.soda) G.soda = 3; }
        if (has('boss')) { G.bossMax = d.bossHp || 110; G.bossHp = G.bossMax; } else { G.bossMax = 0; G.bossHp = 0; }
        if (has('collect') && (o.bonus>1000 || excursion(lv)>=0) && d.collectT===23 && G.set.indexOf(23)<0)d.collectT=14;
        if (has('collect')) G.goal = { t: d.collectT != null && G.set.indexOf(d.collectT) >= 0 ? d.collectT : G.set[(r() * G.set.length) | 0], need: d.collect || 20, got: 0, done: false };
        if (!hasMove()) shuffle();
        G.iceTotal = G.iceLeft; G.chocTotal = G.chocLeft; G.lockTotal = G.lockLeft; G.glazeTotal = G.glazeLeft;
        seedBottles(d);
        if (d.goals.indexOf('specials') >= 0) G.spNeed = d.specials || 3;
        if (o.assist) {   // chosen by the player after two failed tries: three more moves, one striped piece, the goal's kind a little more often
          G.moves += 3; G.assisted = true;
          var pa = plain(); if (pa.length) G.board[pa[0][1]][pa[0][0]].s = G.rnd() < 0.5 ? 'h' : 'v';
          if (G.goal.t >= 0) G.wt = G.set.map(function (t) { return t === G.goal.t ? 1.3 : 1; });
        }
        if (o.bonus) {
          var gifts=plain().filter(function(q){return !G.board[q[1]][q[0]].glaze;});
          (o.bonus>1000?['gem','gem']:['clock','prism']).forEach(function(kind,i){
            var q=gifts[i]; if(q) G.board[q[1]][q[0]].gift=kind;
          });
        }
        // Royal Match Win-Streak Super-Start (1 win: +1 striped | 2 wins: +striped+wrapped | 3+ Gold Streak: +Color Bomb + Striped!)
        if (SW && !SIM && !daily && !o.bonus && !o.syrup) {
          var ws0 = metaLoad().winStreak || 0;
          if (ws0 >= 1) {
            var spList = plain().filter(function (q) { var c = G.board[q[1]][q[0]]; return c && c.t >= 0 && !c.s && !c.glaze && !c.bottle; });
            var takeSp = function () { return spList.length ? spList.shift() : null; };
            var p1 = takeSp(); if (p1) G.board[p1[1]][p1[0]].s = G.rnd() < 0.5 ? 'h' : 'v';
            if (ws0 === 2) { var p2 = takeSp(); if (p2) G.board[p2[1]][p2[0]].s = 'w'; }
            else if (ws0 >= 3) { var p3 = takeSp(); if (p3) { G.board[p3[1]][p3[0]].t = -1; G.board[p3[1]][p3[0]].s = 'b'; } }
          }
        }
        if(!o.syrup && routeIsland(lv)>=0 && !d.boss && !d.devil && SW){
          var candidates=[];
          G.board.forEach(function(row){row.forEach(function(tile){
            if(tile && tile.t>=0 && !tile.lock && !tile.timer && !tile.s && !tile.glaze && !tile.bottle)candidates.push(tile);
          });});
          if(candidates.length)candidates[seed%candidates.length].gift='gem';
          if(d.magic && candidates.length>1)candidates[(seed+Math.floor(candidates.length/2))%candidates.length].gift='gem';
        }
        if (o.level && !o.syrup) {
          var unlocked = levelsBest().level;
          if (o.level < unlocked) G.replayThrough = unlocked;
        }
        if(d.brew)G.brew=syrup.barista.start(d.brew,NX,NY);
        G.def = d;
        if (SW && !SIM && isReplay(o)) G.replay = true;
        // Only new deals opt in. An old saved match at this level stays playable.
        if(SW && !SIM && !daily && !o.syrup && o.seed==null){
          var visit=o.bonus ? (island(o.bonus)===cubeId ? leg(o.bonus) : 0) : cubeVisit(lv);
          if(visit)G.muris=visit;
        }
        laid(); saveRun();
      }
      function laid() {
        still = sodaStill = null;
        stillKey = sodaStillKey = '';
        if (!syrup) applyTheme(); else w.el.querySelector('.sw-candy').dataset.look = lookOf();
        loadChief(); fx.bossHit = fx.bossCast = 0;
        buildChips();
        fx.parts = []; fx.floats = []; fx.beams = []; fx.rings = []; fx.bubbles = []; fx.blooms = []; fx.pix = []; fx.chunks = []; fx.cracks = []; resetFlights(); fx.stamp = null; fx.word = null; hint = null; idleAt = performance.now();
        sodaReset();
        if (syrup) {
          busy=false; still=sodaStill=null;
          paintBar(); paintCombo(); paintLiveLb(); emitHud();
          if (!SIM) {
            syrup.charge(G.latte||0);
            syrup.intro=true;
            swIntro();kick();
          }
          return;
        }
        // sheet() swaps an existing card opaquely. Removing it here would fade
        // the next intro in over an already playable board for several frames.
        var old = !choosing && w.el.querySelector('.sw-over');
        if (G.goal.t >= 0) goalIcon();
        busy = false; if (SW) { resetSidebar(); syncBuddy(false); } paintBar(); draw();
        if(G.muris && !choosing && !SIM){
          if(old && !old.inert){old.remove();old=null;}
          mountCube(old);return;
        }
        if (!choosing && !SIM && G.spNeed && G.spGot >= G.spNeed && levelMet()) { if(old)old.remove(); afterMove(); return; }
        if (!choosing) swIntro();
        // Pre-warm active level's striped pieces smoothly during idle so the 1st 4-match explosion has 0ms synthesis hitch!
        if (SW && !SIM && G.set && G.set.length) {
          var pwQ = [];
          G.set.forEach(function (t0) { pwQ.push([t0, 'h'], [t0, 'v']); });
          var pwStep = function () {
            if (!wins.candy || !pwQ.length) return;
            var it = pwQ.shift();
            stripedOf(it[0], it[1]);
            if (pwQ.length) setTimeout(pwStep, 28);
          };
          setTimeout(pwStep, 180);
        }
      }
      // what is left of a goal (0: done)
      function leftOf(k) {
        return k === 'brew' ? G.brew.need-G.brew.got : k === 'jelly' ? G.jellyLeft : k === 'ice' ? G.iceLeft : k === 'collect' ? G.goal.need - G.goal.got : k === 'beans' ? G.beanNeed - G.beanGot
          : k === 'choc' ? G.chocLeft : k === 'locks' ? G.lockLeft : k === 'specials' ? G.spNeed - G.spGot
          : k === 'soda' ? Math.max(0, (G.bottlesNeed || 0) - (G.bottlesGot || 0))
          : k === 'glaze' ? (G.glazeLeft || 0)
          : k === 'bubbles' ? Math.max(0, (G.bubbleNeed || 0) - (G.bubbleGot || 0))
          : k === 'boss' ? Math.max(0, G.bossHp || 0)
          : G.starAt[0] - G.score;
      }
      function goalFrac(k) {
        var tot = k === 'brew' ? G.brew.need : k === 'jelly' ? Math.max(G.jellyTotal || 0, G.jellyLeft)
          : k === 'ice' ? Math.max(G.iceTotal || 0, G.iceLeft)
          : k === 'collect' ? G.goal.need
          : k === 'beans' ? G.beanNeed
          : k === 'choc' ? Math.max(G.chocTotal || 0, G.chocLeft)
          : k === 'locks' ? Math.max(G.lockTotal || 0, G.lockLeft)
          : k === 'soda' ? (G.bottlesNeed || 0)
          : k === 'glaze' ? Math.max(G.glazeTotal || 0, G.glazeLeft || 0)
          : k === 'bubbles' ? (G.bubbleNeed || 0)
          : k === 'boss' ? (G.bossMax || 0)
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
        out.forEach(function (q) { popAt(q[0],q[1],'curl ca8141 float'); floatText(q[0], q[1], '+300', '#ffd75e', 1.3); burst(q[0], q[1], '#8a5a2c', 10); });
        snd('goal');
        paintBar();
        tween(150, function (k) { out.forEach(function (q) { var c = G.board[q[1]][q[0]]; c.dy = k * 0.6; c.a = 1 - k; }); }, function () {
          out.forEach(function (q) { G.board[q[1]][q[0]] = null; });
          fall(function () { resolve(made); });
        });
        return true;
      }
      function lockBreak(x, y) { popAt(x,y,'ring ffca50 stereo'); burst(x, y, isDevil() ? '#ff7a22' : '#5b3a52', isDevil() ? 12 : 8); if (isDevil()) sodaSplash(x, y, '#ffd066', 5); snd('lock'); }
      function chocBreak(x, y) { popAt(x,y,themedChocolate()?islePops[islandId][3]:'chip bc6327 spin'); burst(x,y,themedChocolate()?'#ffe7bf':'#7a4a22',5); snd('choc'); }
      function glazeBreak(x, y) { popAt(x,y,'drop ff89bb swirl'); sodaSplash(x, y, isDevil() ? '#ff7822' : '#ff6fb6', 8); burst(x, y, isDevil() ? '#ffd066' : '#ff9ad2', 6, 0.35); snd('crumb'); }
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
          exit.forEach(function (q) { popAt(q[0],q[1],isDevil()?'fire ff6236 orbit':'bubble 37eeda float'); floatText(q[0], q[1], syrup ? 'Sīrups +400' : isDevil() ? 'Dēmoniņš brīvs! +400' : 'Karalis brīvs! +400', isDevil() ? '#ffd066' : '#9cf4ff', 1.25); sodaSplash(q[0], q[1], isDevil() ? '#ff7a28' : '#7ef0e6', 12); });
          snd('goal', 2); paintBar();
          tween(175, function (k) { exit.forEach(function (q) { var c = G.board[q[1]][q[0]]; if (c) { c.dy = -k * 0.9; c.a = 1 - k; } }); }, function () {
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
        tween(155, function (k) {
          var e = 1 - Math.pow(1 - k, 2.2);
          pairs.forEach(function (p) { p[0].dy = p[1] * (1 - e); if (p[2]) p[2].dy = p[3] * (1 - e); });
        }, function () {
          pairs.forEach(function (p) { p[0].dy = 0; if (p[2]) p[2].dy = 0; });
          resolve(made);
        });
        return true;
      }
      // Water Current & Winding Lava Conveyor: shifts pieces 1 step forward along rows or along the S-curve lava path after each move
      function shiftStream(done) {
        if (G.lavaPath && G.lavaPath.length >= 2) {
          var path = G.lavaPath, movedL = [], canMove = function (q) { return q && (q.t === BUBBLE || !stays(q)); };
          // collect contiguous/movable slots along the winding lava path and shift forward by 1 cell toward the summit
          var slots = [];
          for (var pi = 0; pi < path.length; pi++) {
            var px = path[pi][0], py = path[pi][1], pc = G.board[py] && G.board[py][px];
            if (canMove(pc)) slots.push([pi, px, py, pc]);
          }
          if (slots.length < 2) return false;
          for (var si = 0; si < slots.length; si++) {
            var src = slots[(si - 1 + slots.length) % slots.length], dst = slots[si];
            var p0 = src[3], ox = src[1] - dst[1], oy = src[2] - dst[2];
            if (Math.abs(ox) + Math.abs(oy) > 2) { ox = 0; oy = 0.7; }
            p0.dx = ox; p0.dy = oy;
            G.board[dst[2]][dst[1]] = p0;
            movedL.push([p0, ox, oy]);
          }
          if (!SIM && !RM) sodaSplash(path[0][0], path[0][1], '#ff8a24', 4);
          busy = true;
          tween(155, function (k) {
            var e = 1 - Math.pow(1 - k, 2);
            movedL.forEach(function (m) { m[0].dx = m[1] * (1 - e); m[0].dy = m[2] * (1 - e); });
          }, function () {
            movedL.forEach(function (m) { m[0].dx = 0; m[0].dy = 0; });
            done();
          });
          return true;
        }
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
          if (!SIM && !RM) sodaSplash(dir > 0 ? xs[0] : xs[xs.length - 1], ry, isMagma() ? '#ff8a24' : '#6be0ff', 3);
        });
        if (!moved.length) return false;
        busy = true;
        tween(145, function (k) {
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
      // the level's goals in words (the start card, the near miss) — proper Latvian singular/plural grammar
      function goalWords(left) {
        return G.def.goals.map(function (k) {
          var n;
          if(k==='brew')return syrup.barista.drinks[G.brew.kind][1];
          if (k === 'jelly') {
            n = G.jellyLeft;
            if (isDevil()) return left ? n + ' ' + lvNum(n, 'magmas klucis', 'magmas kluči') : 'Izglāb visus dēmoniņus (' + n + ')';
            return left ? n + ' ' + lvNum(n, 'ledus klucis', 'ledus kluči') : 'Atbrīvo visus mošķīšus (' + n + ')';
          }
          if (k === 'ice') {
            n = G.iceLeft;
            if (isCinnamon()) return left ? n + ' ' + lvNum(n, 'kanēļa rullītis', 'kanēļa rullīši') : 'Salauz ' + n + ' ' + lvNum(n, 'kanēļa rullīti', 'kanēļa rullīšus');
            if (isDevil()) return left ? n + ' ' + lvNum(n, 'obsidiāna klucis', 'obsidiāna kluči') : 'Salauz ' + n + ' ' + lvNum(n, 'obsidiāna kluci', 'obsidiāna klučus');
            return left ? n + ' ' + lvNum(n, 'ledus kubs', 'ledus kubi') : 'Salauz ' + n + ' ' + lvNum(n, 'ledus kubu', 'ledus kubus');
          }
          if (k === 'collect') { n = G.goal.need - G.goal.got; return left ? n + ' ' + isleName(G.goal.t) : (G.goal.t === 21 ? 'Atbrīvo ' : 'Savāc ') + G.goal.need + ' ' + isleName(G.goal.t); }
          if (k === 'beans') { n = G.beanNeed - G.beanGot; return left ? n + ' ' + lvNum(n, 'kafijas pupiņa', 'kafijas pupiņas') : 'Nogādā lejā ' + G.beanNeed + ' ' + lvNum(G.beanNeed, 'kafijas pupiņu', 'kafijas pupiņas'); }
          if (k === 'choc') { n = G.chocLeft; if(themedChocolate())return left?'Atlicis '+n:'Salauz '+isleName(CHOC); return left ? n + ' ' + lvNum(n, 'šokolādes gabals', 'šokolādes gabali') : 'Notīri visu šokolādi'; }
          if (k === 'locks') {
            n = G.lockLeft;
            if (isDevil()) return left ? n + ' ' + lvNum(n, 'dēmoniņš būrī', 'dēmoniņi būros') : 'Izglāb ' + n + ' ' + lvNum(n, 'dēmoniņu', 'dēmoniņus');
            return left ? n + ' ' + lvNum(n, 'slēdzene', 'slēdzenes') : 'Atbrīvo ' + n + ' ' + lvNum(n, 'saslēgto konfekti', 'saslēgtās konfektes');
          }
          if (k === 'soda') { n = leftOf('soda'); return left ? n + ' ' + lvNum(n, isMagma() ? 'magmas pudele' : 'sodas pudele', isMagma() ? 'magmas pudeles' : 'sodas pudeles') : (isMagma() ? 'Pacel magmu (' : 'Pacel sodu (') + G.bottlesNeed + ' ' + lvNum(G.bottlesNeed, 'pudele', 'pudeles') + ')'; }
          if (k === 'glaze') { n = G.glazeLeft; return left ? n + ' ' + lvNum(n, isDevil() ? 'liesmu lauciņš' : 'glazūras lauciņš', isDevil() ? 'liesmu lauciņi' : 'glazūras lauciņi') : (isDevil() ? 'Notīri lavas garozu' : 'Notīri visu glazūru'); }
          if (k === 'bubbles') { n = leftOf('bubbles'); if(syrup)return left?n+' '+lvNum(n,'piliens','pilieni'):'Pacel sīrupu'; return left ? (isDevil() ? n + ' ' + lvNum(n, 'dēmoniņš', 'dēmoniņi') : n + ' ' + lvNum(n, 'Karalis burbulī', 'Karaļi burbuļos')) : (G.lavaPath ? 'Sasniedz virsotni' : isDevil() ? 'Pacel dēmoniņu līdz augšai' : 'Pacel Karali līdz augšai'); }
          if (k === 'boss') { n = leftOf('boss'); if(syrup)return left?G.def.chief.name+' – '+n:'Uzveic '+G.def.chief.target; return left ? theBoss().dat + ' vēl ' + n : 'Uzveic ' + theBoss().acc; }
          if (k === 'specials') { n = G.spNeed - G.spGot; return left ? n + ' ' + lvNum(n, 'speciālā konfekte', 'speciālās konfektes') : 'Izveido ' + G.spNeed + ' ' + lvNum(G.spNeed, 'speciālo konfekti', 'speciālās konfektes'); }
          n = G.starAt[0] - G.score;
          return left ? n + ' ' + lvNum(n, 'punkts', 'punkti') : 'Savāc ' + G.starAt[0] + ' punktus';
        });
      }
      // Ribbon face at x=270 occupies y=11..89 on the 540 x 153 pink
      // artwork. At x=90 and 450 its centre is ~16px lower. Scale the
      // curve with the artwork, but keep the type at its own aspect ratio.
      var ribbonObserver, ribbonSerial=0;
      function curveRibbon(ribbon){
        var ns='http://www.w3.org/2000/svg', rows=[];
        function node(tag){return document.createElementNS(ns,tag);}
        ribbon.querySelectorAll('span,b').forEach(function(label){
          var svg=node('svg'), path=node('path'), text=node('text'), line=node('textPath');
          path.id='sw-arc-'+(++ribbonSerial);
          path.setAttribute('fill','none');
          line.setAttribute('href','#'+path.id);
          line.setAttribute('startOffset','50%');
          text.setAttribute('text-anchor','middle');
          line.textContent=label.textContent;
          svg.innerHTML='<linearGradient id="'+path.id+'g" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".6" stop-color="#fdfef6"/><stop offset="1" stop-color="#cfeeea"/></linearGradient>';
          text.style.fill='url(#'+path.id+'g)';
          text.append(line);svg.append(path,text);label.replaceChildren(svg);
          rows.push({label:label,path:path,text:text});
        });
        ribbon.classList.add('sw-curved');
        function layout(){
          var width=ribbon.clientWidth,height=ribbon.clientHeight;
          if(!width || !height)return;
          rows.forEach(function(row,i){
            var single=rows.length===1;
            var size=Math.min(parseFloat(getComputedStyle(row.label).fontSize),height*(single?.28:i?.21:.15));
            var mid=height*(single?.338:i?.421:.207), rise=height*.123;
            function typeset(){
              var y=mid+.335*size;
              row.path.setAttribute('d','M '+(.13*width)+' '+(y+rise)+' Q '+(width/2)+' '+(y-rise)+' '+(.87*width)+' '+(y+rise));
              row.text.style.fontSize=size+'px';
            }
            typeset();
            var length=row.text.getComputedTextLength();
            if(length>width*.66){size*=width*.66/length;typeset();}
          });
        }
        layout();
        ribbonObserver=new ResizeObserver(layout);
        ribbonObserver.observe(ribbon);
        document.fonts.ready.then(function(){if(ribbon.isConnected)layout();});
      }
      function sheet(html, onClick, keepOnAct) {
        clearDoor();
        if(ribbonObserver){ribbonObserver.disconnect();ribbonObserver=null;}
        var old = w.el.querySelector('.sw-over'); if (old) old.remove();
        // one card for another (Rekordi, Karte from the door): no fade in, the game was seen through it for a moment
        var o = el('div', 'sw-over' + (old || cubeFrame ? ' is-swap' : ''), '<div class="sw-card">' + html + '</div>');
        // leaving: a short fade and settle, then gone (the board was not reachable under it)
        o.addEventListener('click', function (e) {
          var b = e.target.closest('button'); if (!b || o.classList.contains('is-out')) return;
          if(o.inert)return;
          if (!keepOnAct && b.closest('.sw-wb-acts') && /^(next|again|retry)$/.test(b.dataset.x)) {
            o.inert=true;
            o.setAttribute('aria-busy','true');
          } else if (!keepOnAct) {
            o.classList.add('is-out');
            setTimeout(function () { o.remove(); }, window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180);
          }
          onClick(b.dataset.x);
        });
        (SW && w.el.querySelector('.sw-candy.sw-hud') || w.el.querySelector('.pc98-well')).appendChild(o);   // the sweet game: over the whole game (HUD and board), centred
        var ribbon=o.querySelector('.sw-wb-ribbon');
        if(ribbon)curveRibbon(ribbon);
        overEl = o; hint = null;
        return o;
      }
      // the start card: what this level asks, in plain words; a tap starts it
      // the jelly as it is met on the board: a sweet sitting on its pink cell (the start card's picture)
      function jellyArt() {
        if (isDevil() && C3 && C3.devil_magma) return '<img alt="" src="' + C3.devil_magma.toDataURL() + '">';
        if (C3 && C3.mini_ice) return '<img alt="" src="' + C3.mini_ice.toDataURL() + '">';
        var c = canvas(160, 160), q = c.getContext('2d'); q.imageSmoothingEnabled = true; q.imageSmoothingQuality = 'high';
        q.drawImage(swJelly(1), 0, 0, 160, 160); var t = G.set[G.set.length - 1]; if (t != null && art(t)) q.drawImage(art(t), 20, 18, 120, 120);
        return '<img alt="" src="' + c.toDataURL() + '">';
      }
      function swIntro() {
        var icon = syrup ? '' : G.goal.t >= 0 ? '<img alt="" src="' + art(G.goal.t).toDataURL() + '">' : '';
        var SHORT = {
          jelly: isDevil() ? 'Izglāb dēmoniņus' : 'Atbrīvo mošķīšus',
          ice: isCinnamon() ? 'Salauz rullīšus' : isDevil() ? 'Salauz obsidiānu' : 'Salauz ledu',
          beans: 'Nogādā pupiņas',
          choc: themedChocolate()?'Salauz '+isleName(CHOC):'Notīri šokolādi',
          locks: isDevil() ? 'Izglāb dēmoniņus' : 'Atbrīvo konfektes',
          soda: isMagma() ? 'Magmas pudeles' : 'Sodas pudeles',
          glaze: isDevil() ? 'Notīri lavas garozu' : 'Notīri glazūru',
          bubbles: G.lavaPath ? 'Sasniedz virsotni' : isDevil() ? 'Pacel dēmoniņu augšā' : 'Pacel Karali augšā',
          boss: 'Uzveic ' + theBoss().acc,
          specials: 'Izveido īpašās konfektes',
          score: 'Savāc punktus'
        };
        var COUNT = {
          collect: G.goal.need,
          jelly: G.jellyLeft,
          ice: G.iceLeft,
          beans: G.beanNeed,
          choc: G.chocLeft || 0,
          locks: G.lockLeft,
          soda: G.bottlesNeed,
          glaze: G.glazeLeft,
          specials: G.spNeed,
          score: G.starAt[0]
        };
        var goals = G.def.goals.map(function (k, i) {
          if(syrup){
            var count = Math.max(0, leftOf(k));
            var amount = '<strong>' + count + '</strong> ';
            var task;
            if (!count) task = 'Izpildīts ✓';
            else if(k==='brew')task=syrup.barista.drinks[G.brew.kind][1];
            else if (k === 'collect') {
              var names = [['zemeni','zemenes'],['želejas konfekti','želejas konfektes'],['zvaigzni','zvaigznes'],
                ['karameli','karameles'],['makarūnu','makarūnus'],['sirsniņu','sirsniņas']];
              var forms = names[G.def.collectT - 11];
              task = 'Savāc ' + amount + lvNum(count, forms[0], forms[1]);
            } else if (k === 'specials') task = 'Izveido ' + amount + lvNum(count,'īpašo konfekti','īpašās konfektes');
            else if (k === 'bubbles') task = 'Pacel ' + amount + lvNum(count,'sīrupa pilienu','sīrupa pilienus');
            else if (k === 'boss') task = 'Uzveic '+G.def.chief.target+' <small>Spēks ' + amount + '</small>';
            else if (k === 'ice') task = 'Salauz ' + amount + lvNum(count,'ledus kluci','ledus klučus');
            else task = 'Notīri ' + amount + lvNum(count,'rūtiņu','rūtiņas') + (k === 'glaze' ? ' ar glazūru' : ' ar želeju');
            return '<div class="sw-gbig" style="--i:'+i+'"><span class="sw-gart">'+kindIcon(k)+'</span><b>'+task+'</b></div>';
          }
          var word = k === 'collect' ? (G.goal.t === 21 ? 'Atbrīvo ' : 'Savāc ') + isleName(G.goal.t) : SHORT[k] || '';
          if (k === 'specials') {
            var need = Math.max(0, G.spNeed - G.spGot);
            var label = 'Izveido ' + (G.spGot ? 'vēl ' : '') + need + ' ' + lvNum(need, 'īpašo konfekti', 'īpašās konfektes');
            var sample = G.def.magic ? 'assets/candy/magic/moon.webp' : 'assets/candy/d/p15.webp?v=1';
            var example = ('<img src="' + sample + '" alt="">').repeat(4)
              + '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h17m-7-7 7 7-7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'
              + '<img class="sw-result-piece" src="' + (G.def.magic && isleArt ? stripedOf(17,'h').toDataURL() : 'assets/candy/d/p15h.webp?v=1') + '" alt="">';
            return '<div class="sw-gbig" style="--i:' + i + '"><span class="sw-example" aria-hidden="true">' + example + '</span><b>' + label + '</b></div>';
          }
          // A single, matchable target can teach the first move without a tutorial.
          if (SW && k==='collect' && G.def.goals.length===1 && G.goal.t!==21 && icon) {
            return '<div class="sw-gbig sw-trio"><span class="sw-gart">' + icon.repeat(3)
              + '</span><b>Savāc <strong>' + COUNT[k] + '</strong> ' + isleName(G.goal.t) + '</b></div>';
          }
          var cnt = COUNT[k] > 0 ? '<em class="sw-gcnt">' + COUNT[k] + '</em>' : '';
          return '<div class="sw-gbig" style="--i:' + i + '"><span class="sw-gart">' + (k === 'collect' ? icon : k === 'jelly' && SW && HQ ? jellyArt() : kindIcon(k)) + cnt + '</span><b>' + word + '</b></div>'; }).join('');
        var ICO = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; };
        var mechNote = G.def.boss && theBoss().hint ? theBoss().hint : G.def.boss ? 'Katra kombinācija trāpa Lielajam Dēmoniņam. Dēmoniņi, čili un speciālās konfektes trāpa stiprāk.'
          : G.lavaPath ? 'Lavas straume: pēc katra gājiena figūras slīd pa kvēlojošo trasi uz virsotni!'
          : G.def.magic && G.def.goals.includes('bubbles') ? 'Savieno konfektes zem burbuļa vai blakus tam, lai paceltu Karali!'
          : G.def.magic && G.def.goals.includes('beans') ? 'Notīri konfektes zem kafijas pupiņām, lai tās nokristu līdz apakšai!'
          : G.def.soda ? (isMagma() ? 'Magma: savieno uguns pudeles ar čili pipariem — magmā līmenis ceļas, virs tās krītas!' : 'Savieno pudeles ar tādas pašas krāsas konfektēm!')
          : G.def.stream ? ((isMagma() ? 'Lavas straume: ' : 'Ūdens straume: ') + 'pēc katra gājiena vidējās rindas slīd ' + (G.def.stream.dir < 0 ? 'pa kreisi!' : 'pa labi!'))
          : (isDevil() && G.def.goals.indexOf('locks') >= 0) ? 'Piķis un liesmas: sasit dzelzs būrus un obsidiāna klučus ar blakus kombinācijām!'
          : isCinnamon() ? 'Pikantais čili: vāc ugunīgos čili piparus un sasit kanēļa rullīšus!'
          : G.def.goals.indexOf('bubbles') >= 0 ? ((isDevil() ? 'Dēmoniņš burbulī ' : 'Karalis burbulī ') + 'ceļas uz augšu, kad savieno konfektes zem vai blakus tam!')
          : G.def.goals.indexOf('glaze') >= 0 ? 'Lipīgā glazūra: notīri to, veidojot kombinācijas blakus tai!'
          : (isDevil() && G.def.goals.indexOf('jelly') >= 0) ? 'Sasit visus magmas klučus, lai atbrīvotu dēmoniņus!'
          : starLevel() ? 'Zvaigžņu lietus: ik pēc 5 gājieniem nokrīt zvaigzne un uzbur svītraino konfekti!' : '';
        var whoLabel = !player ? 'Kas spēlē?' : /^Anonīm/i.test(player) ? player : player.split(' ')[0];
        var mmIn = metaLoad(), wsIn = !G.bonus && !G.daily ? (mmIn.winStreak || 0) : 0, hardIn = !G.bonus && !G.daily && isHardLevel(G.level);
        if(islandId===workshopId)mechNote=[islands[workshopId][1],
          'Savieno konfekti zelta rāmī, lai trāpītu četrām rūtiņām. Vispirms portāls izvēlas mērķus.',
          'Savieno konfekti zelta rāmī. Tā sprāgs gan te, gan pretējā laukuma pusē.'][workshopPower()];
        else if(!G.bonus && islandId>=0 && !G.def.boss && !G.def.devil && !mechNote)mechNote=islands[islandId][1];
        else if(G.bonus>1000) mechNote=islands[island(G.bonus)][1];
        else if(G.bonus) mechNote='Savieno zelta konfektes: viena dod divus gājienus, otra notīra abas diagonāles.';
        if (G.spNeed) mechNote = 'Saliec 4 vai 5 vienādas konfektes rindā vai veido T vai L formu. Der jebkura krāsa!';
        if(syrup){
          hardIn=false; wsIn=0;
          mechNote=G.brew?syrup.barista.drinks[G.brew.kind][2]:
            G.def.tide?'Kad karalim atliks puse spēka, straume sāks bīdīt rindas.':
            G.def.boss?G.def.chief.hint:
            G.def.star?'Zvaigžņu lietus: ik pēc 5 gājieniem nokrīt zvaigzne un uzbur svītraino konfekti!':
            G.lavaPath?'Pēc katra gājiena lava virza figūras pa taku uz augšu.':
            G.bubbleNeed?'Savieno konfektes blakus pilienam, lai tas uzpeldētu līdz augšai.':
            G.stream?'Pēc katra gājiena straume pabīda divas rindas '+(G.stream.dir<0?'pa kreisi.':'pa labi.'):
            G.def.coffee?'Izveido 3 īpašās konfektes. Latte notīrīs rindu un kolonnu!':
            G.soda?'Zem '+(G.def.magma?'lavas':'ūdens')+' virsmas konfektes peld augšup.':
            G.spNeed?'Savieno vismaz četras vienādas konfektes.':G.glazeLeft?'Veido kombinācijas blakus glazūrai.':
            '<img src="assets/candy/syrup/latte.webp" alt=""><span>Izveido 3 īpašās konfektes, lai latte notīrītu rindu.</span>';
        }
        var bpIn = getActivePet();
        var streakPill = wsIn > 0
          ? '<div class="sw-ib-perk is-streak"><img src="assets/candy/ui/ico-streak.webp?v=1" alt=""><span>' + (wsIn >= 3 ? ('Zelta sērija ×' + wsIn + ': Krāsu bumba + Svītrainā!') : wsIn === 2 ? 'Sērija ×2: Svītrainā + 3×3 Bumba!' : 'Sērija ×1: +1 Svītrainā!') + '</span></div>'
          : '';
        var hardPill = hardIn ? '<div class="sw-ib-perk is-hard"><img src="assets/candy/ui/ico-hard.webp?v=1" alt=""><span>GRŪTS LĪMENIS: 2× balvas!</span></div>' : '';
        var buddySide = SW && !syrup
          ? '<button type="button" class="sw-intro-pal" data-x="buddy" title="Uzspied, lai mainītu palīgu!">'
            + '<span class="sw-intro-pal-stage"><img class="sw-intro-pal-img" src="' + (bpIn.pet.joy || bpIn.pet.img) + '" alt="">'
            + (bpIn.hat ? '<img class="sw-intro-pal-hat" data-h="' + bpIn.hat.id + '" src="' + bpIn.hat.img + '" alt="">' : '')
            + '</span><span class="sw-intro-pal-tag"><img src="' + bpIn.pet.pIco + '" alt=""><b>' + esc(bpIn.pet.power === 'fire' && !G.bossHp ? 'Svītrainā' : bpIn.pet.pLabel) + '</b></span>'
            + '<em class="sw-intro-pal-sub">Mainīt palīgu</em></button>'
          : '';
        var introHtml = (SW ? '<button type="button" class="sw-who" data-x="who" title="' + esc(player ? player + ' — mainīt spēlētāju' : 'Mainīt spēlētāju') + '"><i class="sw-ava">' + (player ? faceHtml(player) : '?') + '</i><span>' + esc(whoLabel) + '</span></button>' : '')
          + '<div class="sw-cardtools">' + (SW ? '<button type="button" class="sw-ib" data-x="village" title="Mošķīšu ciemats & veikals" aria-label="Ciemats"><img src="assets/candy/ui/ico-house.webp?v=4" alt=""></button><button type="button" class="sw-ib" data-x="map" title="Līmeņu karte" aria-label="Līmeņu karte">' + ICO('M15 4 9 2 3 4v18l6-2 6 2 6-2V2zm-1 2.2v13.5l-4-1.3V4.9zM5 5.4l3-1v13.5l-3 1zm11 14.2V6.1l3-1v13.5z') + '</button>' : '') + (G.daily ? '' : '<button type="button" class="sw-ib" data-x="daily" title="Dienas mīkla" aria-label="Dienas mīkla">' + ICO('M7 2v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2zM5 9h14v11H5zm2 2v4h4v-4z') + '</button>')
          + '<button type="button" class="sw-ib" data-x="sfx" aria-pressed="' + !sfxOff + '" title="Skaņa" aria-label="Skaņa ' + (sfxOff ? 'izslēgta' : 'ieslēgta') + '">' + ICO(sfxOff ? 'M3 9v6h4l5 5V4L7 9zm13.6 3 2.7-2.7-1.4-1.4-2.7 2.7-2.7-2.7-1.4 1.4 2.7 2.7-2.7 2.7 1.4 1.4 2.7-2.7 2.7 2.7 1.4-1.4z' : 'M3 9v6h4l5 5V4L7 9zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z') + '</button></div>'
          + '<div class="sw-winbox sw-introbox" data-goals="' + G.def.goals.length + '">'
          + buddySide
          + '<div class="sw-wb-ribbon is-title"><img class="sw-wb-crown" src="assets/candy/ui/crown-gold.webp?v=3" alt="" aria-hidden="true"><b>' + (G.bonus>1000 ? islandTitle(G.bonus) : G.bonus ? 'KASTE '+G.bonus+' / '+BOX_COUNT : G.daily ? 'DIENAS MĪKLA' : 'LĪMENIS ' + G.level) + '</b></div>'
          + (syrup?'<div class="ks-flavour">'+G.def.flavour+(G.assisted?' (+3 gājieni)':'')+'</div>':'')
          + hardPill + streakPill
          + '<div class="sw-ib-wrap"><div class="sw-goalset sw-ib-goals" data-n="' + G.def.goals.length + '">' + goals + '</div>'
          + '<span class="sw-ib-moves"><b>' + G.moves + '</b> ' + lvNum(G.moves, 'gājiens', 'gājieni') + '</span></div>'
          + (G.def.timers ? '<p class="sw-bombs"><i class="sw-k-timer">' + (G.def.timer || 12) + '</i>Notīri bumbas, pirms laiks beidzas!</p>' : '')
          + (mechNote ? '<p class="sw-sodanote sw-ib-note">' + mechNote + '</p>' : '')
          + '<button type="button" class="sw-go sw-wb-next sw-ib-go" data-x="go">'+(syrup && G.score>0?'Turpināt':'Sākt')+'</button>'
          + '</div>';
        var oIn = sheet(introHtml, function (x) {
            if(syrup && x==='go'){syrup.intro=false; idleAt=performance.now();}
            if (x === 'go') dealIn();
            if (x === 'who') { whoSheet(); return; }
            if (x === 'village') { mapSheet('village'); return; }
            if (x === 'map') { mapSheet(); return; }
            if (x === 'buddy') { buddySheet(true); return; }
            if (x === 'sfx') { toggleCandyMute(); if(sfxOff && workshop)workshop.mute(); var hb = w.el.querySelector('[data-c="snd"]'); if (hb) { hb.setAttribute('aria-pressed', String(!sfxOff)); hb.innerHTML = sndIco(); } swIntro(); return; }
            if (x === 'daily') { newLevel({ daily: true }); if (w.refit) w.refit(); }
            kick(); });
        // The world selector and loading screen aren't .sw-over sheets.
        // Cover the board on the first frame, even when sheet() found no previous card.
        if (SW) oIn.classList.add('is-swap');
        if(syrup)oIn.querySelectorAll('[data-x=village],[data-x=daily],[data-x=sfx]').forEach(function(b){b.remove();});
        if (oIn) { var cIn = oIn.querySelector('.sw-card'); if (cIn) cIn.classList.add('is-win', 'is-intro'); }
      }
      // made: stars by points, the next level opened, today's points to the day's table
      function syrupResult(won) {
        G.over=true; hint=null; busy=false;
        var n=syrup.finish(won,G), last=G.level===syrup.max;
        if (won) { G.chestClaimed=true; syncChest(); paintLiveLb(); }
        saveRun();
        var key=syrupFailKey(G.level), losses=won?0:(store(key).count||0)+1;
        keep(key,{count:losses});
        snd(won?'win':'lose');
        if (won) confetti();
        var html='<div class="sw-winbox'+(won?'':' sw-losebox')+'">'
          + '<div class="sw-wb-ribbon'+(won?'':' is-lose')+'">'+
            (won?'<img class="sw-wb-crown" src="assets/candy/ui/crown-gold.webp?v=3" alt="">':'')+
            '<span>LĪMENIS '+G.level+'</span><b>'
          + (won?(G.bossMax?'UZVARA!':'IZDEVĀS!'):'GĀJIENI BEIGUŠIES')+'</b></div>'
          + (losses>=2?'<p class="sw-sodanote sw-ib-note">Nākamreiz saņemsi 3 papildu gājienus un svītraino konfekti.</p>':'')
          + (won?'<div class="sw-wb-stage"><i class="sw-wb-mascot"></i>'+winStars(n)+'</div>':'')
          + '<div class="sw-wb-score"><b>'+fmtScore(G.score)+'</b>'+(won && G.rushed ? moveBonusLine() : '<small>Punkti</small>')+'</div>'
          + (won?'<div class="sw-wb-loot"><span class="sw-wb-chip"><img src="assets/candy/syrup/drop.webp" alt=""><b>+'+(G.bossMax?15:5)+'</b><small>pilieni</small></span>'
          + (G.bossMax?'<span class="sw-wb-chip"><img src="assets/candy/syrup/cup.webp" alt=""><b>+1</b><small>kauss</small></span>':'')+'</div>':'')
            + '<div class="sw-row2 sw-wb-acts"><button type="button" class="sw-wb-map" data-x="map"><img src="assets/candy/ui/ico-map.webp?v=4" alt=""><span>Karte</span></button>'
            + '<button type="button" class="sw-wb-map sw-wb-retry" data-x="retry"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 5V2L7 6.5 12 11V8c2.8 0 5 2.2 5 5a5 5 0 0 1-8.8 3.2l-2.1 2.1A8 8 0 1 0 12 5z"/></svg><span>Atkārtot</span></button>'
            + '<button type="button" class="sw-go sw-wb-next" data-x="next">' + (!won ? 'Mēģināt vēlreiz' : last ? 'Līmeņu karte' : G.daily ? 'Uz līmeņiem' : 'Tālāk') + '</button></div>'
            + '</div>';
        var over=sheet(html,function(x){
          if(x==='map'||(x==='next'&&last&&won))mapSheet();
          else syrup.start(G.level+(x==='next'&&won?1:0));
        });
        if(!won)over.querySelector('.sw-wb-retry').remove();
        over.querySelector('.sw-card').classList.add('is-win');
      }
      function levelDone() {
        if (G.over) return;
        if (syrup) return syrupResult(true);
        syncDay();
        if (G.bonus) return boxEnd(true);
        G.over = true; hint = null;
        saveRun();   // the level is over: its kept run goes
        var n = earnedStars();
        fails(false);
        var earned = SW && n === 3 && !G.daily && (starsOf()[mainId(G.level)] || 0) < 3;   // the first three stars on this level
        if (SW && G.daily) { var dp = store('minkaCandyDailyPrizeV1'), who = player || '?'; if (dp[who] !== today) { dp[who] = today; keep('minkaCandyDailyPrizeV1', dp); earned = true; } }
        if (!G.daily) {
          saveStars(mainId(G.level), n);
          if (levelsBest().level <= G.level) {
            sessionLevel = Math.min(MAX_LV, G.level + 1);
            keep(lvKey(), { level: sessionLevel });
          }
        }
        var prize = earned ? giveBoost() : '', last = !G.daily && G.level >= MAX_LV;
        var hardMul = (!G.daily && isHardLevel(G.level)) ? 2 : 1;
        var winCoins = SW ? ((G.bossMax > 0 ? 150 : n === 3 ? 60 : n === 2 ? 40 : 25) * hardMul) : 0;
        var newStreak = 0;
        if (SW && !SIM) {
          var mm = metaLoad();
          mm.coins = (mm.coins || 0) + winCoins;
          if (hardMul > 1 || G.bossMax > 0) mm.donuts = (mm.donuts || 0) + 3;
          if (!G.daily) { mm.winStreak = (mm.winStreak || 0) + 1; newStreak = mm.winStreak; }
          mm.qProg.levels = (mm.qProg.levels || 0) + 1;
          metaSave(mm);
        }
        var was = recordPlay(G.score, n), rec = G.score > was;
        var chestWon = false;
        if (SW) { setMascot('happy', 3000, 'UZVARA!'); syncBuddy(true); if (!G.chestClaimed) chestWon = claimChest(true); else syncChest(); }
        snd('win');
        if (SW) confetti();
        if (rec && was) sticker('JAUNS REKORDS!', 'rose', true, true);
        setTimeout(function () {
          if (!wins.candy) return;
          var boostSym = prize ? BOOSTS.filter(function (k) { return k[1] === prize; })[0][2] : '';
          var totalCoins = winCoins + (chestWon ? 50 : 0);
          var sameHam = chestWon && prize === 'Āmurs';
          var winHtml = '<div class="sw-winbox' + (G.muris ? ' is-muris-win' : '') + '">'
            + '<div class="sw-wb-ribbon"><img class="sw-wb-crown" src="assets/candy/ui/crown-gold.webp?v=3" alt="" aria-hidden="true"><span>' + (G.bonus>1000 ? islandTitle(G.bonus) : G.bonus ? 'KASTE '+G.bonus+' / '+BOX_COUNT : G.daily ? 'DIENAS MĪKLA' : 'LĪMENIS ' + G.level) + '</span><b>' + (G.bossMax > 0 ? 'DĒMONIŅŠ UZVEIKTS!' : 'IZDEVĀS!') + '</b></div>'
            + '<div class="sw-wb-stage"><i class="sw-wb-mascot" aria-hidden="true"></i>'
            + winStars(n) + '</div>' + scoreSummary(was)
            + (totalCoins || prize || chestWon ? '<div class="sw-wb-loot">'
              + (totalCoins ? '<span class="sw-wb-chip"><img src="assets/candy/ui/ico-coin.webp?v=1" alt=""><b>+' + totalCoins + '</b><small>monētas</small></span>' : '')
              + (newStreak > 0 ? '<span class="sw-wb-chip"><img src="assets/candy/ui/ico-streak.webp?v=1" alt=""><b>×' + newStreak + '</b><small>sērija</small></span>' : '')
              + (chestWon ? '<span class="sw-wb-chip"><img src="assets/candy/ui/chest-open.webp?v=2" alt=""><b>+' + (sameHam ? 2 : 1) + '</b><small>' + (sameHam ? 'Āmuri' : 'Āmurs') + '</small></span>' : '')
              + (prize && !sameHam ? '<span class="sw-wb-chip"><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#' + boostSym + '"/></svg><b>+1</b><small>' + prize + '</small></span>' : '')
              + '</div>' : '')
            + (last ? '<span class="sw-note">Visi ' + MAX_LV + ' līmeņi izieti! Zvaigznes var uzlabot kartē.</span>' : '')
            + '<div class="sw-row2 sw-wb-acts"><button type="button" class="sw-wb-map" data-x="map"><img src="assets/candy/ui/ico-map.webp?v=4" alt=""><span>Karte</span></button>'
            + '<button type="button" class="sw-wb-map sw-wb-retry" data-x="retry"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 5V2L7 6.5 12 11V8c2.8 0 5 2.2 5 5a5 5 0 0 1-8.8 3.2l-2.1 2.1A8 8 0 1 0 12 5z"/></svg><span>Atkārtot</span></button>'
            + '<button type="button" class="sw-go sw-wb-next" data-x="next">' + (last ? 'Līmeņu karte' : G.daily ? 'Uz līmeņiem' : 'Tālāk') + '</button></div>'
            + '</div>';
          var oWin = sheet(winHtml, function (x) {
            if (x === 'retry') { newLevel(G.daily ? { daily: true } : { level: G.level }); if (w.refit) w.refit(); kick(); return; }
            if (last || x === 'map') { mapSheet(); return; }
            newLevel(); if (w.refit) w.refit(); kick();
          });
          if (oWin) { var cWin = oWin.querySelector('.sw-card'); if (cWin) cWin.classList.add('is-win'); }
        }, SW ? 200 : 0);   // the summary almost at once, the confetti under it
      }
      function iceCrack(x, y, gone) {
        if(gone)popAt(x,y,isCinnamon()?'curl ffbb57 spin':isDevil()?'fire ff8136 pulse':'crystal b0faff spin');
        if (SW && !RM) fx.cracks.push({ x: x, y: y, life: 1 });
        var c0 = isCinnamon() ? '#f2b866' : isDevil() ? '#ff8224' : '#e8faff';
        var c1 = isCinnamon() ? '#9a521c' : isDevil() ? '#4a2428' : '#9ee4ff';
        for (var i = 0; i < (gone ? 14 : 8) * QMUL[Q] && fx.parts.length < QCAP[Q]; i++) {
          var an = Math.random() * Math.PI * 2, sp = 1.6 + Math.random() * 3.8, p = part();
          p.kind = SW ? 'shard' : ''; p.x = (x + 0.5) * CELL; p.y = (y + 0.5) * CELL; p.vx = Math.cos(an) * sp; p.vy = Math.sin(an) * sp - 2.2; p.life = 1; p.fade = 1.5; p.col = i % 3 ? c0 : c1; p.s = 3 + (Math.random() * 3.5 | 0); p.star = false; p.rot = Math.random() * 6.28; p.vr = (Math.random() - 0.5) * 12;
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
          var k = lv < G.level ? 'is-done' : lv === G.level ? 'is-now' : 'is-next', n = st[mainId(lv)] || 0;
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
        top: null,
        post: function (score) {
          if (!score || SIM) return;
          submit(score).catch(function () {});
        },
        load: function () {
          var a = api(); if (!a) return;
          var day = rigaDay(), who = (SW && player) || me.name || 'Anonīms';
          a.apiFetch('/api/candy?day=' + day + '&name=' + encodeURIComponent(who)).then(function (r) { return r.json(); }).then(function (d) {
            if (d && d.ok && day === rigaDay() && who === ((SW && player) || me.name || 'Anonīms')) {
              social.top = dailyLeaders(d.top); social.paint();
            }
          }).catch(function () {});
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
      function onScoreSaved(e) { if (e.detail === 'daily') social.load(); }
      window.addEventListener('minkaScoreSaved',onScoreSaved);
      function submit(score) {
        if (!score || SIM) return Promise.resolve(false);
        var body = {day:rigaDay(), score:score, name:(SW && player) || me.name || 'Anonīms'};
        if (window.MinkaRecords) return window.MinkaRecords.enqueue('daily',body);
        var a = api();
        if (!a) return Promise.resolve(false);
        return a.apiFetch('/api/candy', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(body)}).then(function (r) {
          if (r.ok) social.load();
          return r.ok;
        });
      }
      function table(head) {
        syncDay();
        var a = api(), id = 'table', revision = 0;
        var t = win(id, 'Dienas tabula', 'trophy', '<div class="pc98-table"><p>' + esc(head || 'Šodienas labākie') + '</p><ol class="pc98-top"><li>Ielādē…</li></ol></div><div class="pc98-btns"><button type="button" class="pc98-btn is-default">Labi</button></div>', 300, 420, 70);
        t.el.querySelector('.pc98-btn').addEventListener('click', function () { closeWin(id); });
        var list = t.el.querySelector('.pc98-top');
        if (head) t.el.querySelector('p').textContent = head;
        if (!a) { list.innerHTML = '<li>Tavs rekords šodien: ' + best + '</li>'; return; }
        function readDaily() {
          var day = rigaDay(), request = ++revision;
          return a.apiFetch('/api/candy?day=' + day + '&name=' + encodeURIComponent((SW && player) || me.name || 'Anonīms')).then(function (r) { return r.json(); }).then(function (d) {
            if (!d || !d.ok) throw new Error();
            if (request !== revision || day !== rigaDay() || !list.isConnected) return;
            d.top = dailyLeaders(d.top);
            list.innerHTML = d.top.length ? d.top.map(function (e) { return '<li' + (e.me ? ' class="is-me"' : '') + '><span>' + esc(e.name) + '</span><b>' + e.score + '</b></li>'; }).join('') : '<li>Šodien vēl neviens nav spēlējis. Esi pirmais!</li>';
            window.MinkaRecords?.mark(list,'daily',d.top,day);
          }).catch(function () { if (request === revision && list.isConnected) list.innerHTML = '<li>Tavs rekords šodien: ' + best + '</li>'; });
        }
        readDaily();
        window.MinkaWatchBoard?.(list, ['daily'], readDaily);
      }
      function help() {
        var id = 'help';
        var row = function (draw, text) { return '<li><span class="pc98-hico">' + draw + '</span><span>' + text + '</span></li>'; };
        var t = win(id, 'Kā spēlēt?', 'candy', '<div class="pc98-table"><ul class="pc98-help">'
          + row('3', 'Samaini divas blakus konfektes, lai 3 vai vairāk vienādas būtu rindā.')
          + row('4', '4 rindā: rentgens. Notīra visu rindu vai kolonnu.')
          + row('L', 'L vai T forma: ' + (SW ? 'zelta konfekte' : 'kafijas sprādziens') + '. Notīra 3×3.')
          + row('5', '5 rindā: MR bumba. Samaini ar konfekti, un visas tās krāsas pazūd.')
          + row('★', SW ? 'Dažā konfektē ir pārsteigums: +2 gājieni.' : 'Zelta krūzīte: +2 gājieni.')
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
      // the first look at a new board: the pieces pour in column by column, a boss shows himself
      function dealIn() {
        if (!SW || SIM || RM || G.score) return;
        var run = G;
        sfxSide('deal'); if (G.def && G.def.boss) { fx.bossCast = 1; sfxSide('roar', theBoss().id); }
        // the board comes down in one piece, the lower rows a breath ahead: never a half-empty board with pieces strewn about
        var place = function (k) {
          if (G !== run || !G.board) return;
          G.board.forEach(function (row, y) { row.forEach(function (c) { if (!c || c.t === HOLE) return;
            var u = Math.max(0, Math.min(1, (k * 420 - (NY - 1 - y) * 14) / 330)); c.dy = -Math.pow(1 - u, 3) * NY; }); });
        };
        place(0); tween(420, place, null);
      }
      function confetti() {
        if (spotlight) for (var ri = 0; ri < (Q ? 7 : 3); ri++) spotlight.add('rocket', { x1: NX * (.14 + .72 * ((ri * .618) % 1)), y1: NY * (.18 + .3 * ((ri * .41) % 1)), size: ri % 3 ? 1 : 1.5, duration: 1.35, wait: ri * .22, ink: ['#ff388e', '#18ddff', '#ffac19', '#39f3ae'][ri % 4] });
        if (!RM) [0, 440, 880].forEach(function (ms) { setTimeout(function () { if (wins.candy === w) sfxSide('rocket'); }, ms); });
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
      // Combo lettering over the board (candy-game.css .sw-stk): one element, made on first use, its CSS animation
      // restarted by flipping data-n (no layout read); nothing runs between events
      var stk = null;
      // at (cx, cy) in cells: over the cells just cleared (they are empty then); gone before the next move can start
      function sticker(text, tone, big, top, cx, cy) {
        if (!SW || SIM) return;
        if (!stk) { stk = el('div', 'sw-stk', '<span></span>'); stk.setAttribute('aria-hidden', 'true'); }
        var well = w.el.querySelector('.pc98-well'); if (stk.parentNode !== well) well.appendChild(stk);
        if(!top && cy!=null)cy=cy<NY/2?NY-1.4:.35;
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
      function paintFrame() {
        if (!SW || SIM) return;
        var well = w.el.querySelector('.pc98-well');
        if (!frame) { frame = el('div', 'sw-frame'); frame.setAttribute('aria-hidden', 'true'); }
        if (frame.parentNode !== well) well.appendChild(frame);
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
      function word(i) { if(SW && i>=0)return; fx.word = { text: i < 0 ? 'Saldais fināls!' : WORDS[Math.max(0, Math.min(WORDS.length - 1, i))], life: 1 }; kick(); }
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
      function fxActive() { return fx.chunks.length || fx.cracks.length || fx.fly.length || fx.stamp || fx.pix.length || fx.parts.length || fx.floats.length || fx.beams.length || fx.rings.length || fx.bubbles.length || fx.blooms.length || (spotlight && spotlight.active) || fx.bossHit > 0 || fx.bossCast > 0 || fx.flash > 0 || fx.shake > 0.01 || fx.word || hint || Math.abs(sodaVis - (G.soda || 0)) > 0.01 || sodaWave > 0.01; }
      function kick() {
        if (SIM || document.hidden || wins.candy !== w) return;
        // A pointer event can arrive between the last paint and the idle check.
        if (idlePending) { cancelAnimationFrame(raf); idlePending = false; raf = 0; }
        clearTimeout(idleT);
        if (!raf) raf = requestAnimationFrame(tick);
      }

      /* ── soda/magma layer rendering: ultra-fast for old PCs (1 cached wave array, cached gradients & bubble sprite, zero clip masks) ── */
      var sodaPts = [], sodaPtsNow = -1, sodaGradC = {};
      function swBubbleSprite(mag) {
        return swCanvas(mag ? 'bub_m' : 'bub_s', 24, 24, function (q) {
          q.fillStyle = mag ? 'rgba(255, 224, 112, 0.44)' : 'rgba(255, 238, 255, 0.36)';
          q.beginPath(); q.arc(12, 12, 9.5, 0, 7); q.fill();
          q.strokeStyle = mag ? 'rgba(255, 246, 196, 0.92)' : 'rgba(255, 255, 255, 0.9)'; q.lineWidth = 1.8; q.stroke();
          q.fillStyle = '#ffffff'; q.beginPath(); q.arc(9, 8.8, 2.8, 0, 7); q.fill();
        });
      }
      function sodaSurfaceY(px, now) {
        var baseY = sizeH - sodaVis * CELL, sc = CELL / 56;
        var a1 = (3.4 + sodaWave * 6.8) * sc, a2 = (1.6 + sodaWave * 3.2) * sc;
        var y = baseY + Math.sin(px * 0.028 + now * 0.0028) * a1 + Math.sin(px * 0.064 - now * 0.0044) * a2;
        for (var i = 0; i < sodaRips.length; i++) {   // rings running out from where something broke the surface
          var d = Math.abs(px - sodaRips[i].x) / CELL, t = (now - sodaRips[i].t) / 1000;
          if (t < 1.6 && d < t * 9) y += Math.sin(d * 5 - t * 14) * Math.exp(-d * .7 - t * 2.6) * CELL * .24 * sodaRips[i].k;
        }
        return y;
      }
      var sodaRips = [];
      function sodaRipple(x, k) { sodaRips.unshift({ x: (x + .5) * CELL, t: performance.now(), k: k }); sodaRips.length = Math.min(4, sodaRips.length); sfxSide('water', k > 1 ? 3 : 0); }
      // Each level's drink has a flavour of its own: surface, middle, deep, then the light on the crest.
      var FLAVOURS = {
        m: ['255,196,72', '236,84,18', '120,14,8', '255,214,110'], f: ['190,246,255', '64,186,244', '14,92,186', '214,250,255'],
        latte: ['255,226,186', '214,126,58', '116,50,20', '255,232,196'], noon: ['126,232,255', '26,146,246', '8,52,170', '190,246,255'],
        night: ['132,214,255', '40,108,236', '10,30,140', '176,232,255'], lagoon: ['150,255,226', '18,186,172', '4,84,104', '206,255,236'],
        sunset: ['255,196,206', '246,70,120', '134,12,62', '255,220,214'], gold: ['255,232,140', '240,146,26', '142,62,6', '255,242,184'], grove: ['220,255,140', '86,196,60', '14,96,46', '236,255,186']
      };
      function flavour() { return isMagma() ? 'm' : syrup && G.def.coffee ? 'latte' : isFrozen() ? 'f' : FLAVOURS[lookOf()] ? lookOf() : 'noon'; }
      // The net of light on the bottom of a pool: distance to the nearest two of a few points, on a tile that repeats.
      function causticTile() {
        return swCanvas('caustic', 176, 176, function (q, W) {
          var im = q.createImageData(W, W), pts = []; for (var i = 0; i < 15; i++) pts.push([(i * .618034 % 1) * W, (i * .754878 % 1) * W]);
          for (var y = 0; y < W; y++) for (var x = 0; x < W; x++) {
            var a = 1e9, b = 1e9, wx = x + 7 * Math.sin(y / W * 12.566), wy = y + 7 * Math.sin(x / W * 12.566);
            for (i = 0; i < 15; i++) { var dx = Math.abs(wx - pts[i][0]) % W, dy = Math.abs(wy - pts[i][1]) % W; dx = Math.min(dx, W - dx); dy = Math.min(dy, W - dy); var d = Math.sqrt(dx * dx + dy * dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
            var o = (y * W + x) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = 255; im.data[o + 3] = 235 * Math.pow(Math.max(0, 1 - (b - a) / 13), 2.2);
          }
          q.putImageData(im, 0, 0);
        });
      }
      var caustic = null;
      // the current path filled with moving light; two sheets sliding across each other make the net open and close
      function fillLight(now, power, vx) {
        if (Q === 0 || RM) return;
        caustic = caustic || g.createPattern(causticTile(), 'repeat');
        var z = CELL / 62; g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = caustic;
        for (var i = 0; i < Q; i++) {
          caustic.setTransform(new DOMMatrix([z * (i ? 1.35 : 1), 0, 0, z * (i ? .85 : .62), now * (vx || .009) * (i ? -.6 : 1), Math.sin(now * .0005 + i * 2) * CELL * .4]));
          g.globalAlpha = power * (i ? .6 : 1); g.fill();
        }
        g.restore();
      }
      function buildSodaPts(now) {
        if (sodaPtsNow === now && sodaPts.length) return sodaPts;
        sodaPtsNow = now; sodaPts.length = 0;
        var segs = Q === 0 ? 14 : 24, step = size / segs;
        for (var i = 0; i <= segs; i++) { var wx = i * step; sodaPts.push(wx, sodaSurfaceY(wx, now)); }
        return sodaPts;
      }
      function traceSodaPts(yOff) {
        var o = yOff || 0, n = sodaPts.length;
        if (n < 4) return;
        g.beginPath(); g.moveTo(sodaPts[0], sodaPts[1] + o);
        for (var i = 2; i < n - 2; i += 2) {
          var mx = (sodaPts[i] + sodaPts[i + 2]) * 0.5, my = (sodaPts[i + 1] + sodaPts[i + 3]) * 0.5 + o;
          g.quadraticCurveTo(sodaPts[i], sodaPts[i + 1] + o, mx, my);
        }
        g.lineTo(sodaPts[n - 2], sodaPts[n - 1] + o);
      }
      function sodaGrad(topY) {
        var name = flavour(), qy = Math.round(topY / 8) * 8, key = name + '_' + qy + '_' + sizeH;
        if (sodaGradC[key]) return sodaGradC[key];
        if (Object.keys(sodaGradC).length > 32) sodaGradC = {};
        var c = FLAVOURS[name], gr = g.createLinearGradient(0, qy, 0, sizeH);
        gr.addColorStop(0, 'rgba(' + c[0] + ',.6)'); gr.addColorStop(.3, 'rgba(' + c[1] + ',.74)'); gr.addColorStop(1, 'rgba(' + c[2] + ',.88)');
        return (sodaGradC[key] = gr);
      }
      function sodaVeil() {
        var top = Math.round((sizeH - sodaVis * CELL) / 8) * 8, key = 'veil' + flavour() + '_' + top + '_' + sizeH;
        if (sodaGradC[key]) return sodaGradC[key];
        var c = FLAVOURS[flavour()], v = g.createLinearGradient(0, top, 0, sizeH);
        v.addColorStop(0, 'rgba(' + c[1] + ',.13)'); v.addColorStop(1, 'rgba(' + c[2] + ',.27)');
        return (sodaGradC[key] = v);
      }
      function drawSodaBack(now) {
        if (!SW || sodaVis <= 0.02) return;
        var topY = Math.max(0, sizeH - sodaVis * CELL - 16);
        buildSodaPts(now);
        // a second wave behind, the first one seen in a mirror, a little higher
        g.save(); g.translate(size, 0); g.scale(-1, 1); traceSodaPts(-CELL * .1); g.lineTo(size, sizeH); g.lineTo(0, sizeH); g.closePath(); g.restore();
        g.fillStyle = 'rgba(' + FLAVOURS[flavour()][0] + ',.42)'; g.fill();
        traceSodaPts(0);
        g.lineTo(size, sizeH); g.lineTo(0, sizeH); g.closePath();
        g.fillStyle = sodaGrad(topY); g.fill();
        fillLight(now, .19);
        // the cells stay readable through it: the same tiles once more, as light panes on the bottom, inside the water only
        g.save(); traceSodaPts(0); g.lineTo(size, sizeH); g.lineTo(0, sizeH); g.closePath(); g.clip();
        g.drawImage(waterCells(), 0, 0, size, sizeH); g.restore();
      }
      function drawSodaFront(now) {
        if (!SW || sodaVis <= 0.02) return;
        var mag = isMagma(), tone = FLAVOURS[flavour()], bubSpr = swBubbleSprite(mag), sc = CELL / 56;
        buildSodaPts(now);
        // The pieces are IN the water: its colour lies over them too, thin at the surface and deeper below, and the light
        // net plays across their faces. Kept under a third everywhere, so each piece is still told apart at a glance.
        traceSodaPts(0);
        g.lineTo(size, sizeH); g.lineTo(0, sizeH); g.closePath();
        g.fillStyle = sodaVeil(); g.fill();
        fillLight(now, .13);
        if (sodaVis < NY - 0.05) {
          g.lineCap = 'round';
          // the sheet of the surface in front of whatever it cuts through
          traceSodaPts(CELL * .15);
          g.strokeStyle = 'rgba(' + tone[0] + ',.28)'; g.lineWidth = CELL * .28; g.stroke();
          traceSodaPts(1.5);
          g.strokeStyle = 'rgba(' + tone[3] + ',.85)'; g.lineWidth = Math.max(3.5, CELL * 0.085); g.stroke();
          traceSodaPts(-0.6);
          g.strokeStyle = 'rgba(255, 254, 248, 0.96)'; g.lineWidth = Math.max(1.5, CELL * 0.034); g.stroke();
          var nFoam = Q === 0 ? 6 : 11;
          for (var fi = 0; fi < nFoam; fi++) {
            var fx0 = ((fi + 0.5) / nFoam) * size + Math.sin(now * 0.0018 + fi * 2.3) * 5;
            var fy0 = sodaSurfaceY(fx0, now) + Math.sin(now * 0.004 + fi * 1.7) * 1.6;
            var fd = (5.4 + (fi % 3) * 2.8) * sc;
            g.drawImage(bubSpr, fx0 - fd * 0.5, fy0 - fd * 0.5, fd, fd);
          }
        }
        var baseTop = sizeH - sodaVis * CELL;
        for (var bi = 0, bStep = Q === 0 ? 3 : Q === 1 ? 2 : 1; bi < sodaBubs.length; bi += bStep) {
          var b = sodaBubs[bi];
          if (b.y < baseTop + 4) continue;
          var bx = b.x + Math.sin(now * 0.0025 + b.ph) * 4, bd = b.r * 2.2 * sc;
          g.globalAlpha = Math.min(0.6, (b.y - baseTop) / 14);
          g.drawImage(bubSpr, bx - bd * 0.5, b.y - bd * 0.5, bd, bd);
        }
        g.globalAlpha = 1;
      }
      // Water / Lava Current band: fast cached-gradient turquoise/lava river + single batched chevron stroke + cached bubble blits
      function drawStream(now) {
        if (!SW || !G.stream || !G.stream.rows || !G.stream.rows.length) return;
        var mag = isMagma(), dir = G.stream.dir < 0 ? -1 : 1, drift = ((now * 0.036) % CELL) * dir;
        var minR = Math.min.apply(null, G.stream.rows), maxR = Math.max.apply(null, G.stream.rows);
        var yTop = minR * CELL, yBot = (maxR + 1) * CELL, segs = Q === 0 ? 10 : 16, step = size / segs, sc = CELL / 56;
        var waveY = function (base, px, ph) { return base + Math.sin(px * 0.032 - dir * now * 0.0032 + ph) * 2.4 * sc; };
        g.beginPath();
        g.moveTo(0, waveY(yTop, 0, 0));
        for (var i = 1; i <= segs; i++) g.lineTo(i * step, waveY(yTop, i * step, 0));
        for (var j = segs; j >= 0; j--) g.lineTo(j * step, waveY(yBot, j * step, 2.2));
        g.closePath();
        var sKey = 'st_' + (mag ? 'm' : 'w') + '_' + yTop + '_' + yBot;
        if (!sodaGradC[sKey]) {
          var wg = g.createLinearGradient(0, yTop, 0, yBot);
          if (mag) { wg.addColorStop(0, 'rgba(255, 198, 62, 0.50)'); wg.addColorStop(0.5, 'rgba(232, 76, 18, 0.56)'); wg.addColorStop(1, 'rgba(255, 168, 48, 0.48)'); }
          else { wg.addColorStop(0, 'rgba(94, 236, 255, 0.42)'); wg.addColorStop(0.5, 'rgba(20, 170, 236, 0.50)'); wg.addColorStop(1, 'rgba(56, 214, 248, 0.42)'); }
          sodaGradC[sKey] = wg;
        }
        g.fillStyle = sodaGradC[sKey]; g.fill();
        fillLight(now, .42, dir * .034);
        // batch ALL directional flow chevrons into ONE single stroke call!
        g.strokeStyle = mag ? 'rgba(255, 242, 164, 0.85)' : 'rgba(255, 255, 255, 0.8)';
        g.lineWidth = Math.max(2.4, CELL * 0.07); g.lineJoin = 'round'; g.lineCap = 'round';
        var ch = CELL * 0.22, cw = CELL * 0.14;
        g.beginPath();
        G.stream.rows.forEach(function (ry) {
          if (ry < 0 || ry >= NY) return;
          var cy = (ry + 0.5) * CELL;
          for (var sx = -CELL; sx <= size + CELL; sx += CELL) {
            var ax = sx + drift + CELL * 0.5;
            g.moveTo(ax - dir * cw, cy - ch); g.lineTo(ax + dir * cw, cy); g.lineTo(ax - dir * cw, cy + ch);
          }
        });
        g.stroke();
        if (Q > 0) {
          var bubSpr2 = swBubbleSprite(mag);
          g.globalAlpha = 0.72;
          G.stream.rows.forEach(function (ry, idx) {
            if (ry < 0 || ry >= NY) return;
            for (var bi2 = 0; bi2 < NX; bi2 += 2) {
              var bx2 = ((bi2 * CELL + drift * 1.45 + idx * 19 + size * 2) % size);
              var by2 = ry * CELL + CELL * (0.24 + ((bi2 * 3 + idx) % 5) * 0.13);
              var bd2 = (4.2 + (bi2 % 3) * 1.8) * sc;
              g.drawImage(bubSpr2, bx2 - bd2 * 0.5, by2 - bd2 * 0.5, bd2, bd2);
            }
          });
          g.globalAlpha = 1;
        }
        // crisp wavy top & bottom edges in 2 strokes
        g.strokeStyle = mag ? 'rgba(255, 244, 190, 0.92)' : 'rgba(255, 255, 255, 0.92)'; g.lineWidth = Math.max(2, CELL * 0.05);
        g.beginPath();
        g.moveTo(0, waveY(yTop, 0, 0)); for (var e1 = 1; e1 <= segs; e1++) g.lineTo(e1 * step, waveY(yTop, e1 * step, 0));
        g.moveTo(0, waveY(yBot, 0, 2.2)); for (var e2 = 1; e2 <= segs; e2++) g.lineTo(e2 * step, waveY(yBot, e2 * step, 2.2));
        g.stroke();
      }

      // The lava channel is part of the tray. Only its flow and portal move.
      function paintLavaTrack(q, W, path) {
        var H2 = q.canvas.height, u = W / NX;
        q.beginPath(); q.roundRect(0, 0, W, H2, 10 * K); q.clip();
        q.lineCap = 'round'; q.lineJoin = 'round';
        var trace = function () {
          q.beginPath();
          for (var i = 0; i < path.length; i++) {
            var cx = (path[i][0] + 0.5) * u, cy = (path[i][1] + 0.5) * u;
            if (i === 0) q.moveTo(cx, cy); else q.lineTo(cx, cy);
          }
        };
        trace(); q.strokeStyle = 'rgba(84, 14, 10, 0.85)'; q.lineWidth = u * 0.84; q.stroke();
        trace(); q.strokeStyle = 'rgba(220, 62, 16, 0.72)'; q.lineWidth = u * 0.72; q.stroke();
        trace(); q.strokeStyle = 'rgba(255, 152, 32, 0.55)'; q.lineWidth = u * 0.44; q.stroke();
      }
      function drawLavaPath(now) {
        if (!SW || !G.lavaPath || G.lavaPath.length < 2) return;
        var path = G.lavaPath, sc = CELL / 56;
        var phase = (now * 0.0014) % 1, ch = CELL * 0.16, cw = CELL * 0.11;
        g.save();
        g.lineCap = 'round'; g.lineJoin = 'round';
        g.strokeStyle = 'rgba(255, 244, 178, 0.85)'; g.lineWidth = Math.max(2.2, CELL * 0.06);
        for (var j = 0; j < path.length - 1; j++) {
          var x0 = (path[j][0] + 0.5) * CELL, y0 = (path[j][1] + 0.5) * CELL;
          var x1 = (path[j + 1][0] + 0.5) * CELL, y1 = (path[j + 1][1] + 0.5) * CELL;
          var ax = x0 + (x1 - x0) * phase, ay = y0 + (y1 - y0) * phase, dx = x1 - x0, dy = y1 - y0;
          var d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, px = -uy, py = ux;
          g.beginPath();
          g.moveTo(ax - ux * cw - px * ch, ay - uy * cw - py * ch);
          g.lineTo(ax + ux * cw, ay + uy * cw);
          g.lineTo(ax - ux * cw + px * ch, ay - uy * cw + py * ch);
          g.stroke();
        }
        var top = path[path.length - 1], tx = (top[0] + 0.5) * CELL, ty = (top[1] + 0.5) * CELL;
        g.strokeStyle = 'rgba(255, 232, 118, 0.88)'; g.lineWidth = Math.max(2.5, 3 * sc);
        g.beginPath(); g.arc(tx, ty, CELL * 0.43, 0, 7); g.stroke();
        g.restore();
      }
      // Cached crisp flame ember tile (zero per-frame radial gradients, minimal glow!)
      function swFlameTile() {
        return swCanvas('flmt_' + CELL + 'x' + K, Math.max(16, CELL * K), Math.max(16, CELL * K), function (q, W) {
          q.fillStyle = 'rgba(235, 78, 16, 0.24)'; q.beginPath(); q.roundRect(W * 0.06, W * 0.06, W * 0.88, W * 0.88, W * 0.16); q.fill();
          q.strokeStyle = 'rgba(255, 148, 34, 0.52)'; q.lineWidth = Math.max(1.5, W * 0.035); q.stroke();
          q.fillStyle = 'rgba(255, 198, 62, 0.78)';
          [-0.22, 0, 0.22].forEach(function (off, idx) {
            var lx = W * (0.5 + off), lh = W * (idx === 1 ? 0.28 : 0.2);
            q.beginPath(); q.moveTo(lx - W * 0.09, W * 0.92); q.quadraticCurveTo(lx, W * 0.92 - lh, lx + W * 0.09, W * 0.92); q.closePath(); q.fill();
          });
        });
      }
      // the big devil in his slot at the top of the board: two cells wide, what is left of him as a bar under his feet; he
      // flinches when hit (fx.bossHit, run down by the effects' own frames: nothing moves while the board is still)
      function drawBoss() {
        var bx = (NX >> 1) - 1;
        if (!G.bossMax || (!syrup && (!C3 || !C3.devil)) || !G.hole || !G.hole[0][bx] || !G.hole[1][bx + 1]) return;
        var hit = RM ? 0 : (fx.bossHit || 0), z = 1 - 0.1 * Math.sin(hit * Math.PI), left = Math.max(0, G.bossHp / G.bossMax);
        var s = CELL * 1.78 * z, cx = (bx + 1) * CELL, cy = CELL * 0.92 + hit * CELL * 0.05;
        g.save(); if (!left) g.globalAlpha = 0.35;
        if (syrup) {
          var chief=G.def.chief, sheet=syrup.art[chief.sheet];
          var frame=chief.sheet===6 ? sheet.naturalWidth/2 : sheet.naturalWidth;
          // the king has a laugh of his own for a strike, the others swell and hop
          var strike = RM || hit > 0 ? 0 : fx.bossCast || 0, reaction = hit > 0 ? frame : 0;
          s *= 1 + .1 * Math.sin(strike * Math.PI); cy -= CELL * .07 * Math.abs(Math.sin(strike * 6.28));
          g.drawImage(sheet, chief.sheet===6?reaction:0, chief.sheet===6 && strike > .3 ? frame : reaction, frame, frame, cx - s / 2, cy - s / 2, s, s);
        } else if (chiefSheet && theBoss().id === chiefId) {
          var cast = RM ? 0 : fx.bossCast || 0; g.globalAlpha = 1;
          s = CELL * (1.86 + .08 * Math.sin(cast * Math.PI)) * z;
          g.drawImage(chiefPose(!left ? 4 : cast > .3 ? 1 : hit > .1 ? 2 : left < .3 ? 3 : 0, Math.round(CELL * 1.94 * K)), cx - s / 2, CELL * 1.92 - s, s, s);
        } else g.drawImage(c3Fit(C3.boss ? 'boss' : 'devil', 1.78), cx - s / 2, cy - s / 2, s, s);
        g.restore();
        var bw = CELL * 1.5, bh = Math.max(5, CELL * 0.17), x0 = cx - bw / 2, y0 = CELL * 2 - bh - CELL * 0.07;
        g.fillStyle = 'rgba(30, 4, 8, 0.82)'; g.beginPath(); g.roundRect(x0, y0, bw, bh, bh / 2); g.fill();
        if (left) { var bg2 = g.createLinearGradient(x0, 0, x0 + bw, 0); bg2.addColorStop(0, '#ff3b1f'); bg2.addColorStop(0.65, '#ff9e22'); bg2.addColorStop(1, '#ffe266');
          g.fillStyle = bg2; g.beginPath(); g.roundRect(x0 + 1.5, y0 + 1.5, Math.max(bh - 3, (bw - 3) * left), bh - 3, (bh - 3) / 2); g.fill(); }
        g.strokeStyle = '#ffd278'; g.lineWidth = 1.2; g.beginPath(); g.roundRect(x0, y0, bw, bh, bh / 2); g.stroke();
        if (theBoss().act && left) for (var pip = 0; pip < 4; pip++) {   // four sparks: when all are lit he strikes
          g.beginPath(); g.arc(cx - CELL * .84, CELL * (1.5 - pip * .24), CELL * .075, 0, 7);
          g.fillStyle = pip < (G.bossTurn || 0) ? '#ffd23f' : 'rgba(30,4,8,.7)'; g.fill(); g.strokeStyle = '#ffd278'; g.stroke();
        }
      }
      function drawFlames(now) {
        if (!SW || !G.flames) return;
        var tile = swFlameTile();
        for (var fy = 0; fy < NY; fy++) for (var fx0 = 0; fx0 < NX; fx0++) {
          if (!G.flames[fy] || !G.flames[fy][fx0]) continue;
          g.globalAlpha = 0.72 + 0.22 * Math.sin(now * 0.008 + fx0 * 2.1 + fy * 3.7);
          g.drawImage(tile, fx0 * CELL, fy * CELL, CELL, CELL);
        }
        g.globalAlpha = 1;
      }

      /* ── drawing (only while something moves, sparks fly or a hint shows) ── */
      // While only the hint wobbles (the board otherwise still, up to 3.6 s every 20 s), a frame is the two hinted
      // cells put back from a copy of the still board and the two pieces drawn again, not all 64 cells
      var still = null, stillKey = '', noHint = false, wholeDraw = false;
      var sodaStill = null, sodaStillKey = '', noSodaFront = false;
      function sodaIdleOnly() {
        return SW && sodaVis > 0.02 && !noSodaFront && !wholeDraw && !G.stream && !G.lavaPath && !G.flames
          && !anim.length && !swapOff && !sel && !hint && !fxActive();
      }
      function sway(y, now) {
        var deep = y - (sizeH - sodaVis * CELL);
        return RM || deep <= 0 || sodaVis <= .02 ? 0 : Math.sin(y / CELL * 2.1 + now * .0021) * CELL * .05 * Math.min(1, deep / CELL);
      }
      function sodaIdleFrame(now) {
        var sig = stillSig() + '|' + Math.round(sodaVis * 100);
        if (sig !== sodaStillKey || !sodaStill || sodaStill.width !== cv.width || sodaStill.height !== cv.height) {
          noSodaFront = true; draw(now); noSodaFront = false;
          if (!sodaStill) sodaStill = canvas(1, 1);
          if (sodaStill.width !== cv.width || sodaStill.height !== cv.height) { sodaStill.width = cv.width; sodaStill.height = cv.height; }
          var sq = sodaStill.getContext('2d'); sq.clearRect(0, 0, sodaStill.width, sodaStill.height); sq.drawImage(cv, 0, 0);
          sodaStillKey = sig;
        }
        g.setTransform(K, 0, 0, K, 0, 0);
        g.clearRect(0, 0, size, sizeH);
        g.drawImage(swBoard(), 0, 0, size, sizeH);
        drawSodaBack(now);
        // under the surface the picture of the pieces sways in thin strips, as things do seen through water
        g.setTransform(1, 0, 0, 1, 0, 0);
        var W = sodaStill.width, H = sodaStill.height, wet = Math.max(0, Math.min(H, Math.round((sizeH - sodaVis * CELL) * K))), strip = Math.max(4, Math.round(CELL * K / 11));
        if (wet) g.drawImage(sodaStill, 0, 0, W, wet, 0, 0, W, wet);
        for (var sy = wet; sy < H; sy += strip) { var sh = Math.min(strip, H - sy); g.drawImage(sodaStill, 0, sy, W, sh, sway((sy + sh / 2) / K, now) * K, sy, W, sh); }
        g.setTransform(K, 0, 0, K, 0, 0);
        drawSodaFront(now);
      }
      function hintOnly() {
        if (SW && (sel || sodaVis > 0.02 || G.stream || G.lavaPath || G.flames)) return false;
        return !noHint && !wholeDraw && !anim.length && !swapOff && !(fx.chunks.length || fx.cracks.length || fx.fly.length || fx.stamp || fx.pix.length || fx.parts.length || fx.floats.length
          || fx.beams.length || fx.rings.length || fx.bubbles.length || fx.blooms.length || (spotlight && spotlight.active) || fx.bossHit > 0 || fx.bossCast > 0 || fx.flash > 0 || fx.shake > 0.01 || fx.word);
      }
      // Track exact cell values in reused storage. Stringifying every
      // cell on each frame of an idle wave or hint created a lot of garbage.
      var stillValues = [], stillIndex, stillVersion = 0;
      function remember(value) {
        if (stillValues[stillIndex] !== value) {
          stillValues[stillIndex] = value;
          stillVersion++;
        }
        stillIndex++;
      }
      function stillSig() {
        stillIndex = 0;
        remember(G.brew && G.brew.turn); remember(G.brew && G.brew.got);
        remember(curTheme); remember(size); remember(sizeH); remember(K); remember(Q); remember(G.level);
        remember(String(hint)); remember(String(hov)); remember(String(sel)); remember(armed); remember(busy);
        for (var y = 0; y < NY; y++) for (var x = 0; x < NX; x++) {
          var c = G.board[y][x];
          remember(G.jelly[y][x]); remember(!!c);
          if (!c) continue;
          remember(c.t); remember(c.s); remember(c.gift); remember(c.gold);
          remember(c.lock); remember(c.glaze); remember(c.ice); remember(c.timer);
          remember(c.k); remember(c.dx); remember(c.dy); remember(c.a); remember(c.sq);
        }
        if (stillValues.length !== stillIndex) { stillValues.length = stillIndex; stillVersion++; }
        return stillVersion;
      }
      // Candy Crush style dummy-proof hint motion: crisp rhythmic scale-pulse + lunge toward each other (no blurry glow, no box!)
      function hintMotion(now) {
        var ph = (now % 860) / 860;
        var beat = Math.sin(ph * Math.PI);
        return { lunge: Math.pow(beat, 1.5) * 0.16, scale: 1 + beat * beat * 0.14 };
      }
      function drawHintPiece(c, gx, gy, dx, dy, now) {
        var hm = hintMotion(now);
        var px = (gx + (c.dx || 0) + dx * hm.lunge) * CELL, py = (gy + (c.dy || 0) + dy * hm.lunge) * CELL;
        var prevK = c.k; c.k = (prevK || 1) * hm.scale;
        piece(c, px, py, now, true);
        c.k = prevK;
      }
      function hintFrame(now) {
        // A hint is one immutable pair. Any intervening full paint retires it.
        var sig = hint;
        if (sig !== stillKey) {   // the board drawn whole without the two, kept
          noHint = true; draw(now); noHint = false;
          if (!still) still = canvas(1, 1);
          if (still.width !== cv.width || still.height !== cv.height) { still.width = cv.width; still.height = cv.height; }
          var sq = still.getContext('2d'); sq.clearRect(0, 0, still.width, still.height); sq.drawImage(cv, 0, 0); stillKey = sig;
        }
        var m = CELL * 0.36, x0 = Math.max(0, Math.min(hint[0], hint[2]) * CELL - m), y0 = Math.max(0, Math.min(hint[1], hint[3]) * CELL - m);
        var X = Math.floor(x0 * K), Y = Math.floor(y0 * K), W2 = Math.ceil(Math.min(size, (Math.max(hint[0], hint[2]) + 1) * CELL + m) * K) - X, H2 = Math.ceil(Math.min(sizeH, (Math.max(hint[1], hint[3]) + 1) * CELL + m) * K) - Y;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(X, Y, W2, H2); g.drawImage(still, X, Y, W2, H2, X, Y, W2, H2);
        g.setTransform(K, 0, 0, K, 0, 0); g.save(); g.beginPath(); g.rect(X / K, Y / K, W2 / K, H2 / K); g.clip();
        [[hint[0], hint[1], hint[2] - hint[0], hint[3] - hint[1]], [hint[2], hint[3], hint[0] - hint[2], hint[1] - hint[3]]].forEach(function (h) {
          var c = G.board[h[1]][h[0]]; if (c) drawHintPiece(c, h[0], h[1], h[2], h[3], now);
        });
        g.restore();
      }
      function draw(now) {
        if (boardLost || !G || !G.board || !G.board.length || !G.jelly || !G.jelly.length) return;
        now = now || performance.now();
        if (SW && hint && hintOnly()) { hintFrame(now); return; }
        stillKey = '';
        if (sodaIdleOnly()) { sodaIdleFrame(now); return; }
        sodaStillKey = '';
        var sh = RM ? 0 : fx.shake * fx.shake * 7, ox = sh ? Math.sin(now * 0.09) * sh : 0, oy = sh ? Math.cos(now * 0.11) * sh : 0;
        g.setTransform(K, 0, 0, K, 0, 0);
        if (SW) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'medium'; g.clearRect(0, 0, size, sizeH); if (!noSodaFront) g.drawImage(swBoard(), 0, 0, size, sizeH); }
        else { g.imageSmoothingEnabled = false; g.fillStyle = '#ece9e1'; g.fillRect(0, 0, size, sizeH); }
        g.setTransform(K, 0, 0, K, Math.round(ox) * K, Math.round(oy) * K);
        if (SW) {
          if (!noSodaFront) drawSodaBack(now);
          drawStream(now);
          drawLavaPath(now);
          if(G.brew)syrup.barista.draw(g,G.brew,CELL);
          drawFlames(now);
          drawBoss();
          // subtle frosted ice or glowing magma backplate behind pieces
          for (y = 0; y < NY; y++) for (x = 0; x < NX; x++) if (G.jelly[y][x]) {
            if (!syrup && C3 && (isDevil() ? C3.magma_tile : C3.ice_tile)) {
              g.fillStyle = isDevil() ? (G.jelly[y][x] > 1 ? 'rgba(255, 118, 32, 0.36)' : 'rgba(218, 64, 24, 0.24)') : (G.jelly[y][x] > 1 ? 'rgba(255, 194, 236, 0.34)' : 'rgba(186, 238, 255, 0.24)');
              g.beginPath(); g.roundRect(x * CELL + 2, y * CELL + 2, CELL - 4, CELL - 4, CELL * 0.18); g.fill();
            } else {
              g.drawImage(swJelly(G.jelly[y][x], !!(G.jCrack && G.jCrack[y] && G.jCrack[y][x])), x * CELL, y * CELL, CELL, CELL);
            }
          }
          drawTints();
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
        var selDraw = null;
        for (y = 0; y < NY; y++) for (x = 0; x < NX; x++) {
          var c = G.board[y][x]; if (!c) continue;
          var px = x + (c.dx || 0), py = y + (c.dy || 0);
          if (SW && !noSodaFront) px += sway((py + .5) * CELL, now) / CELL;
          if (swapOff) {
            var dir = x === swapOff.x1 && y === swapOff.y1 ? 1 :
              x === swapOff.x2 && y === swapOff.y2 ? -1 : 0;
            if (dir) {
              var dxSwap = swapOff.x2 - swapOff.x1, dySwap = swapOff.y2 - swapOff.y1;
              var bend = swapOff.arc ? .14 * Math.sin(swapOff.k * Math.PI) : 0;
              px += dir * (dxSwap * swapOff.k - dySwap * bend);
              py += dir * (dySwap * swapOff.k + dxSwap * bend);
            }
          }
          // Under a gold sweet the whole cell takes the sweet's own colour, deep, so gold never lies on something pale.
          // Drawn here so that hover, hint and selection do not scale it.
          if (SW && c.t >= 0 && (c.s === 'w' || c.gift)) {
            g.globalAlpha = c.a == null ? 1 : Math.max(0, c.a);
            var rim = G.jelly[y] && G.jelly[y][x] ? CELL * .08 : 0;   // the jelly still to be cleared stays visible round it
            g.drawImage(goldCell(c.t), px * CELL + rim, py * CELL + rim, CELL - rim * 2, CELL - rim * 2);
            g.globalAlpha = 1;
          }
          var hinted = hint && ((x === hint[0] && y === hint[1]) || (x === hint[2] && y === hint[3]));
          if (hinted && noHint) continue;                            // the still board: the two are drawn over it (hintFrame)
          if (hinted && SW) {
            drawHintPiece(c, x, y, x === hint[0] && y === hint[1] ? hint[2] - hint[0] : hint[0] - hint[2], x === hint[0] && y === hint[1] ? hint[3] - hint[1] : hint[1] - hint[3], now);
            continue;
          }
          if (hinted) { var hw0 = Math.sin(now / 110) * 0.08; px += (x === hint[0] && y === hint[1] ? hint[2] - hint[0] : hint[0] - hint[2]) * hw0; py += (x === hint[0] && y === hint[1] ? hint[3] - hint[1] : hint[1] - hint[3]) * hw0; }
          // Draw the selected piece last, above its inset rim.
          if (SW && sel && !swapOff && x === sel[0] && y === sel[1]) { selDraw = [c, px * CELL, py * CELL]; continue; }
          var zoom = SW && !busy && !swapOff && hoverScales.size && hoverScales.get(y * NX + x);
          if (zoom && !fixed(c) && c.t >= 0 && c.s !== 'w') {
            g.save(); g.translate((px + 0.5) * CELL, (py + 0.5) * CELL);
            g.scale(zoom.scale, zoom.scale);
            piece(c, -CELL * 0.5, -CELL * 0.5, now, hinted); g.restore();
            continue;
          }
          piece(c, px * CELL, py * CELL, now, hinted);
        }
        if (selDraw) {
          var sc0 = selDraw[0], spx = selDraw[1], spy = selDraw[2];
          {
            g.save();
            g.lineWidth = Math.max(1.5, CELL * .038);
            var inset = .8 + g.lineWidth / 2;
            g.strokeStyle = armed === 'hand' ? '#ffd548' : '#ffe59a';
            g.beginPath();
            g.roundRect(spx + inset, spy + inset, CELL - 2 * inset, CELL - 2 * inset,
              Math.max(0, Math.min(CELL * .17, 8.5) - g.lineWidth / 2));
            g.stroke();
            g.restore();
          }
          var elapsed = Math.max(0, now - idleAt);
          var pulse = RM || elapsed >= 240 ? 0 : .04 * Math.sin(elapsed * Math.PI / 120) * (1 - elapsed / 240);
          var baseScale = RM || sc0.s === 'w' || sc0.t < 0 ? 1 : 1.07;
          var sx = baseScale + pulse, sy = baseScale - pulse;
          g.save();
          g.translate(spx + CELL * 0.5, spy + CELL * 0.5);
          g.scale(sx, sy);
          piece(sc0, -CELL * 0.5, -CELL * 0.5, now, false);
          g.restore();
        }
        if (hint && !SW) {                                            // the hinted move: the focus rectangle round both, blinking in steps
          var hx = Math.min(hint[0], hint[2]) * CELL + 3, hy = Math.min(hint[1], hint[3]) * CELL + 3;
          if (((now / 300) | 0) % 2) dotted(g, hx, hy, (Math.abs(hint[2] - hint[0]) + 1) * CELL - 6, (Math.abs(hint[3] - hint[1]) + 1) * CELL - 6, '#000080');
        }
        if (SW) {
          // 3D hollow frosted crystal ice cube (or glowing obsidian-magma tile on Devil levels) framing pieces
          if (!syrup) for (y = 0; y < NY; y++) for (x = 0; x < NX; x++) if (G.jelly[y][x]) {
            if (C3 && (isDevil() ? C3.magma_tile : C3.ice_tile)) {
              g.drawImage(swJelly(G.jelly[y][x], !!(G.jCrack && G.jCrack[y] && G.jCrack[y][x])), x * CELL, y * CELL, CELL, CELL);
            } else {
              g.save(); g.globalAlpha = 0.88;
              g.drawImage(swMiniMonster((x * 7 + y * 13) % 3), x * CELL + CELL * 0.56, y * CELL + CELL * 0.56, CELL * 0.42, CELL * 0.42);
              g.restore();
            }
          }
          if (!noSodaFront) drawSodaFront(now);
          swFx(now); g.setTransform(K, 0, 0, K, 0, 0); if (fx.flash > 0.05 && !SW) { g.fillStyle = 'rgba(255,255,255,' + (fx.flash * 0.6).toFixed(3) + ')'; g.beginPath(); g.roundRect(0, 0, size, sizeH, CELL * 0.34); g.fill(); } return;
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
        g.save(); g.font = '900 ' + Math.round(px) + 'px "RG Toy", Allo, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
        g.lineWidth = Math.max(2, px * .18); g.strokeStyle = 'rgba(54,16,40,.88)';
        // a word over an edge column ("Soda ↑" on a bottle at the board's side) stays whole inside the board
        var hw = g.measureText(text).width / 2 + g.lineWidth; x = Math.max(hw, Math.min(NX * CELL - hw, x)); y = Math.max(px * 0.7, y);
        g.strokeText(text, x, y);
        g.fillStyle = col; g.fillText(text, x, y); g.restore();
      }
      // Pre-bake the high-frequency details of a flash, a jet, and a sugar bead.
      // All drawing below is in cell coordinates so mini and full views match.
      function sparkSprite(col) {
        return swCanvas('spark'+col,144,144,function(q){
          q.translate(72,72);
          q.drawImage(c2Bloom(col),-72,-72,144,144);
          var a=q.createLinearGradient(0,0,66,0);
          a.addColorStop(0,'#ffffff');a.addColorStop(.28,'#fffadaec');
          a.addColorStop(.68,col+'b0');a.addColorStop(1,col+'00');
          q.fillStyle=a;
          for(var j=0;j<12;j++){
            var w=j%3?34:68,h=j%3?4:8;
            q.beginPath();q.moveTo(0,-h);q.quadraticCurveTo(10,-1,w,0);
            q.quadraticCurveTo(10,1,0,h);q.fill();q.rotate(Math.PI/6);
          }
          q.fillStyle='#fff';q.beginPath();q.arc(0,0,8,0,7);q.fill();
        });
      }
      function beamSprite(col){
        return swCanvas('jet'+col,192,80,function(q){
          var a=q.createLinearGradient(0,0,0,80);
          a.addColorStop(0,col+'00');a.addColorStop(.28,col+'b0');
          a.addColorStop(.42,'#fff7c0');a.addColorStop(.5,'#ffffff');
          a.addColorStop(.58,'#fff7c0');a.addColorStop(.72,col+'b0');a.addColorStop(1,col+'00');
          q.fillStyle=a;q.fillRect(0,0,192,80);
          q.fillStyle='#fff';q.fillRect(0,38,192,4);
          q.fillRect(22,25,156,2);q.fillRect(0,54,170,2);
          q.globalCompositeOperation='destination-in';
          var fade=q.createLinearGradient(0,0,192,0);
          fade.addColorStop(0,'#fff0');fade.addColorStop(.45,'#fffa');fade.addColorStop(1,'#fff');
          q.fillStyle=fade;q.fillRect(0,0,192,80);
        });
      }
      function beadSprite(col){
        return swCanvas('bead'+col,48,48,function(q){
          var ink=q.createRadialGradient(17,12,1,23,22,22);
          ink.addColorStop(0,'white');ink.addColorStop(.26,col);
          ink.addColorStop(.74,col);ink.addColorStop(.92,'#ffffffba');ink.addColorStop(1,col);
          q.beginPath();q.arc(24,24,21,0,7);q.fillStyle=ink;q.fill();
          q.fillStyle='#fff';q.beginPath();q.ellipse(17,13,6,3,-.55,0,7);q.fill();
        });
      }
      function paintJet(b,dev){
        var row=b.kind==='row', n=row?NX:NY;
        var col=b.latte?'#ff3691':dev?'#ff6025':row?'#ffc42d':'#28deff';
        var pos=b.from==null?n/2:b.from+.5, age=1-b.life;
        var distance=RM?n:age*(b.soft?230:390)/(b.travel||20);
        var spark=sparkSprite(col), jet=beamSprite(col);
        g.save();g.scale(CELL,CELL);
        if(row)g.translate(pos,b.i+.5);
        else{g.translate(b.i+.5,pos);g.rotate(Math.PI/2);}
        for(var s=-1;s<=1;s+=2){
          var edge=s<0?pos:n-pos, x=Math.min(edge,distance);
          var alpha=RM?b.life*.52:Math.max(0,1-(distance-edge)*.155);
          if(alpha<=0)continue;
          g.save();g.scale(s,1);g.globalAlpha=Math.min(1,alpha)*(b.soft ? .45 : 1);
          var width=(b.soft ? .45 : 1.04)*(.4+.6*b.life);
          g.drawImage(jet,x-Math.min(4,x+.1),-width/2,Math.min(4,x+.1),width);
          if(b.latte && !RM && s>0){
            var end=Math.min(x,n-pos-.1), start=Math.max(-pos,x-5);
            g.lineCap='round';
            g.lineWidth=.36*b.life;g.strokeStyle='#ff3485';
            g.beginPath();g.moveTo(start,0);g.lineTo(end,0);g.stroke();
            g.lineWidth=.07*b.life;g.strokeStyle='#ffe4b2';
            g.beginPath();g.moveTo(start,-.08);g.lineTo(end,-.08);g.stroke();
            for(var j0=Math.ceil(start);j0<end;j0++){
              g.lineWidth=.16*b.life;g.strokeStyle='#ff75ad';
              g.beginPath();g.moveTo(j0,.06);g.lineTo(j0,.12+.25*Math.abs(Math.sin(j0*4+age*7)));g.stroke();
            }
          }
          if(!RM){
            var head=width*1.65;
            g.drawImage(spark,x-head/2,-head/2,head,head);
            if(!b.soft && Q>0){
              for(var j=0;j<7;j++){
                var d=(distance*.76+j*.43)%2.4;
                if(d>x)continue;
                var y=(j%2?1:-1)*(.08+.27*d), u=(1-d/2.5)*.24;
                g.drawImage(spark,x-d-u/2,y-u/2,u,u);
              }
            }
          }
          g.restore();
        }
        g.restore();
      }
      var arcTints=['#28ecff','#ff73ce','#ffc72f','#88ff9a','#91aaff'];
      function paintArc(b){
        var p=b.p, x=p[0]+.5,y=p[1]+.5, dx=p[2]-p[0],dy=p[3]-p[1];
        var len=Math.hypot(dx,dy), age=(1-b.life)*255;
        if(!len)return;
        var col=arcTints[(p[2]+3*p[3])%arcTints.length];
        var u=RM?1:Math.min(1,age/b.travel), tip=u*len;
        g.save();g.scale(CELL,CELL);g.translate(x,y);g.rotate(Math.atan2(dy,dx));
        g.globalAlpha=RM ? .25 : Math.min(1,b.life*1.9);
        g.lineCap='round';g.lineJoin='round';
        g.beginPath();g.moveTo(0,0);
        for(var j=1;j<8;j++){
          var jitter=RM?0:Math.sin(j*2.7+len+age*.042)*.13;
          g.lineTo(tip*j/8,jitter);
        }
        g.lineTo(tip,0);g.strokeStyle=col+'72';g.lineWidth=.21;g.stroke();
        g.strokeStyle=col;g.lineWidth=.1;g.stroke();g.strokeStyle='#fff';g.lineWidth=.042;g.stroke();
        if(!RM){
          g.drawImage(sparkSprite(col),tip-.6,-.6,1.2,1.2);
        }
        g.restore();
      }
      function paintWave(r){
        var age=1-r.life, base=r.r+.5, radius=base*Math.min(1.2,age*420/135);
        var col=isDevil()?'#ff7125':r.r>2?'#4ef5ff':'#ffb319';
        g.save();g.scale(CELL,CELL);g.translate(r.x+.5,r.y+.5);
        g.globalAlpha=RM ? .28 : Math.min(1,r.life*1.4);
        var outer=radius+.21;
        g.drawImage(c2Wave(),-outer,-outer,2*outer,2*outer);
        if(!RM){
          g.beginPath();g.arc(0,0,radius,0,7);g.strokeStyle=col+'80';g.lineWidth=.29*r.life;g.stroke();
          g.strokeStyle='#fffad7';g.lineWidth=.074*r.life;g.stroke();
          var flash=2.3*r.life;
          g.drawImage(sparkSprite(col),-flash/2,-flash/2,flash,flash);
          if(Q>0)for(var j=0;j<14;j++){
            var a=j*2.4,d=radius*(j%2 ? .83 : 1.09),sz=r.life*(j%3 ? .38 : .62);
            g.drawImage(sparkSprite(col),d*Math.cos(a)-sz/2,d*Math.sin(a)-sz/2,sz,sz);
          }
        }
        g.restore();
      }
      // One small ink stamp is cached per shape/colour. The animation uses the
      // board's clock, camera and quality budget, never the level RNG.
      var stamps=Object.create(null), motifs={
        leaf:'M4 35Q0 5 36 4Q38 38 4 35M6 33L29 11',
        petal:'M20 38C-7 12 7 -3 20 8C33 -3 47 12 20 38',
        feather:'M4 37Q3 7 34 3L30 15L22 18L29 18L22 26L14 27L18 29ZM5 36L25 12',
        star:'M20 2L25 14L38 15L28 24L31 37L20 30L9 37L12 24L2 15L15 14Z',
        crystal:'M20 2L33 13L22 38L7 25ZM20 2L22 38M8 25L33 13',
        heart:'M20 36C-14 16 10 -3 20 11C30 -3 54 16 20 36Z',
        ray:'M20 1L25 15L39 20L25 24L20 39L15 24L1 20L15 15Z',
        fire:'M20 2Q43 30 24 37Q29 28 18 21Q12 30 18 37Q2 33 8 15L14 19Z',
        banana:'M4 8Q18 32 36 5C38 38 6 44 4 8Z',
        note:'M15 27V8L34 4V26C34 35 17 35 22 26Q25 22 30 23V12L19 15V31C18 40 1 38 6 30Q9 26 15 27Z',
        drop:'M20 3C10 17 -2 32 20 37C42 32 30 17 20 3Z',
        bubble:'M36 20A16 16 0 1 1 4 20A16 16 0 1 1 36 20M10 19Q11 12 17 10',
        bolt:'M20 3H33L24 16H34L10 38L15 24H6Z',
        key:'M13 3H27V37H13ZM13 17H27',
        paw:'M7 30Q20 5 33 30Q34 38 20 34Q6 38 7 30M10 14a4 4 0 1 1 -8 0a4 4 0 1 1 8 0M24 8a4 4 0 1 1 -8 0a4 4 0 1 1 8 0M38 14a4 4 0 1 1 -8 0a4 4 0 1 1 8 0',
        curl:'M4 25C-1 0 38 -4 37 22C36 41 8 41 10 21C12 10 28 11 27 21Q25 29 20 23',
        chip:'M5 10L32 4L36 27L12 36Z',
        ring:'M37 20A17 17 0 1 1 3 20A17 17 0 1 1 37 20M27 20A7 7 0 1 0 13 20A7 7 0 1 0 27 20'
      };
      var islePops=[
        ['leaf ffd33e fan','petal ff3660 swirl','feather 32caff drift','ray ffa921 pulse','petal ff619e orbit'],
        ['star fff3a4 spin','heart ff4651 float','crystal 4ee6ff fan','crystal a8eeff spin','ray ccfaff frost'],
        ['ray ffd438 pulse','fire ff5226 float','crystal 3adeff pulse','fire ff8a17 fan','fire ff3912 spin'],
        ['banana ffe041 spin','leaf ff4543 drift','paw 459afe pulse','chip e28d32 fan','banana ffce19 orbit'],
        ['note ffdb38 float','bolt ff3244 strings','note 4edbff stereo','key fff1be fan','note ff55cc swirl'],
        ['star ffca29 drift','bubble ff8086 swirl','drop 2ec8ff jet','bubble ffbcd7 float','ray 8bffff orbit'],
        ['ray ffd33e pulse','heart ff4651 float','star 50dfff spin','chip bc6327 spin','bubble 71fa93 swirl','drop ff9e30 jet','bolt 97f9ff orbit'],
        ['star ffe377 orbit','heart ff5868 swirl','drop 77eaff float','leaf 8affcb fan','fire ff8b21 jet','drop ffbb85 swirl','bolt a5f8ff orbit']
      ];
      // Indexed like PIECES, including the legacy drinks, pets and frozen pieces.
      var classicPops=[
        'curl ff9830 float','bolt a4ff46 spin','paw 61aaff fan','curl dfa6ff swirl',
        'bolt ffe130 pulse','leaf a6ff42 drift','bolt ff384e stereo','chip c6eeff spin',
        'paw ffd9ab drift','star ffe433 pulse','heart ff6189 float','paw ff5564 spin',
        'curl ff9820 swirl','chip 55ef7a pulse','bubble c86aff orbit','ring ff64b0 spin',
        'drop ffd124 jet','ray ffd454 fan','leaf 54ed91 swirl','star ff9d2b drift',
        'heart ff4545 fan','fire ff2617 pulse','fire ff843a jet','crystal 7aefff frost'
      ];
      function stampFor(spec){
        if(stamps[spec])return stamps[spec];
        var words=spec.split(' '), tile=canvas(40,40), ctx=tile.getContext('2d');
        var form=new Path2D(motifs[words[0]]), color='#'+words[1];
        var ink=ctx.createLinearGradient(4,3,14,35);
        ink.addColorStop(0,'#fff'); ink.addColorStop(.4,color); ink.addColorStop(1,color);
        ctx.fillStyle=ink; ctx.lineJoin='round'; ctx.strokeStyle='#fff9de'; ctx.lineWidth=2.3;
        ctx.fill(form); ctx.stroke(form);
        return stamps[spec]={tile:tile,color:color,mode:words[2]};
      }
      function popAt(x,y,spec,big){
        if(!spec || !SW || SIM || RM)return;
        if(!big && fx.blooms.length>=(Q===0?6:Q===1?12:22))return;
        fx.blooms.push({x:x,y:y,life:1,stamp:stampFor(spec),big:big});
      }
      function drawPop(b){
        var mode=b.stamp.mode, p=1-b.life, t=p*(2-p), reach=b.big?1.52:1;
        var count=mode==='frost'?4:Q===0?3:b.big?9:5, size=(.39-.2*p)*reach;
        g.save();
        g.translate((b.x+.5)*CELL,(b.y+.5)*CELL); g.scale(CELL,CELL);
        var light=sparkSprite(b.stamp.color);
        if(p<.62){
          var halo=(.85+t*.97)*reach;
          g.globalAlpha=1-p/.62;
          g.drawImage(light,-halo,-halo,halo*2,halo*2);
        }
        if(Q>0){
          var angle=b.x*1.3+b.y*2.4, bead=beadSprite(b.stamp.color);
          var n=Q===2?7:4;
          for(var q=0;q<n;q++){
            var a=angle+q*2.4, dist=(.23+1.06*t)*(q%3===0?1.26:.87)*reach;
            var dx0=dist*Math.cos(a),dy0=dist*Math.sin(a)+p*(p*1.8-1.08);
            var dia=(q%3===0 ? .34 : .21)*Math.sqrt(b.life);
            g.globalAlpha=Math.min(1,b.life*1.85);
            g.drawImage(q%3===2?light:bead,dx0-dia/2,dy0-dia/2,dia,dia);
          }
        }
        g.globalAlpha=Math.min(1,b.life*1.65);
        g.strokeStyle=b.stamp.color; g.lineWidth=.05*b.life; g.lineCap='round';
        if(mode==='strings'){
          for(var j=-1;j<=1;j++){
            var h=j*.14, vib=Math.sin(p*29)*.7*b.life;
            g.beginPath(); g.moveTo(-t,h); g.bezierCurveTo(-.45,h+vib,.45,h-vib,t,h); g.stroke();
          }
        }else if(mode==='pulse'||mode==='stereo'||mode==='frost'||b.big){
          for(var side=-1;side<=1;side+=2){
            var arc=mode==='stereo' ? .86 : 1.6, a0=side===1?0:Math.PI;
            g.beginPath();g.arc(0,0,(.12+t*.9)*reach,a0-arc,a0+arc);g.stroke();
          }
        }
        for(var i=0;i<count;i++){
          var u=i/(count-1)-.5, a=6.283*i/count+(b.x+b.y)*.57;
          var r=(.15+t*(i%2?.84:.68))*reach, rot=a+p*4, dx,dy;
          if(mode==='swirl'||mode==='orbit'){a+=t*3.4;rot=a; if(mode==='orbit')r=(.32+.5*Math.sin(Math.PI*p))*reach;}
          if(mode==='frost')a=i*Math.PI*.5+Math.PI*.25;
          dx=Math.cos(a)*r;dy=Math.sin(a)*r;
          if(mode==='fan'||mode==='jet'||mode==='drift'){
            dx=u*t*reach*(mode==='jet'?1.5:2.1);
            dy=reach*(p*p*1.8-p*((mode==='jet'?3.45:2.6)-Math.abs(u)*1.25));
            if(mode==='drift'){dx+=.19*Math.sin(7*p+i);dy+=p*.36;}
            rot=mode==='jet'?u*1.4:rot;
          }else if(mode==='float'){
            dx=reach*(u*1.4*t+.13*Math.sin(i+6*p));dy=-r*(i%2?1:1.48);rot=.38*Math.sin(i+5*p);
          }else if(mode==='stereo'||mode==='strings'){
            dx=(i%2?1:-1)*t;dy=u*t*1.25;rot=u;
          }
          g.save();g.translate(dx,dy);g.rotate(rot);
          g.drawImage(b.stamp.tile,-size/2,-size/2,size,size);g.restore();
        }
        g.restore();
      }
      function advanceBlasts(items,dt,ms){
        var count=0;
        for(var j=0;j<items.length;j++){
          var b=items[j], step=dt*1000;
          if(b.wait){var wait=Math.min(step,b.wait);b.wait-=wait;step-=wait;}
          b.life-=step/(b.soft?230:b.kind==='zap'?255:ms);
          if(b.life>0)items[count++]=b;
        }
        items.length=count;
      }
      // Only the collected pieces cross the board clip. Reuse up to three small
      // sprites and the game's own clock. No full-size transparent effect layer.
      var couriers = [], catchSeconds = .42;
      function accent(node, scale) {
        if (!node || !node.animate || RM || SIM || FF || Q===0 || node._pulse?.playState==='running') return;
        node._pulse=node.animate([{scale:'1'},{scale:String(scale),offset:.36},{scale:'1'}],
          {duration:222,easing:'ease-out'});
      }
      function releaseSprite(f) {
        if(!f.sprite)return;
        f.sprite.hidden=true;
        f.sprite=null;
      }
      function resetFlights() {
        if(spotlight)spotlight.reset();
        if (!fx) return;
        fx.fly.forEach(releaseSprite);
        fx.fly.length=0;
      }
      function flightGoal(f) {
        var key=f.boss?'boss':f.target||'collect';
        return w.el.querySelector('.sw-chip[data-k="'+key+'"]') ||
          (key==='collect' ? w.el.querySelector('.pc98-goal') : null);
      }
      function collectSprite(f,pic) {
        var host=w.el.querySelector('.sw-candy.sw-hud');
        var goal=flightGoal(f);
        if (!host || !goal) return;
        var node=couriers.find(function(c){return c.hidden;});
        if (!Q && couriers.some(function(c){return !c.hidden;}))return;
        if (!node && couriers.length>=(Q===2?3:2))return;
        var cr=cv.getBoundingClientRect(), hr=host.getBoundingClientRect();
        var gr=(goal.querySelector('img, .pc98-gico')||goal).getBoundingClientRect();
        if(!gr.width)gr=goal.getBoundingClientRect();
        if(!pic || !gr.width || !cr.width || !hr.width)return;
        var unit=host.offsetWidth/hr.width, cell=cr.width/NX;
        f.x0=(cr.left-hr.left+(f.x+.5)*cell)*unit;
        f.y0=(cr.top-hr.top+(f.y+.5)*cell)*unit;
        f.tx=(gr.left-hr.left+gr.width*.5)*unit;
        f.ty=(gr.top-hr.top+gr.height*.5)*unit;
        f.unit=cell*unit;
        if(!node){
          node=canvas(80,80);
          node.className='sw-catch';
          node.setAttribute('aria-hidden','true');
          couriers.push(node);
          host.appendChild(node);
        }
        var brush=node.getContext('2d');
        brush.clearRect(0,0,80,80);
        // Bake the light into the tiny sprite once, not into each rendered frame.
        var glow=brush.createRadialGradient(40,40,18,40,40,40);
        glow.addColorStop(0,'#fffade');glow.addColorStop(.45,'#ffde82d0');glow.addColorStop(1,'#ffad4000');
        brush.fillStyle=glow;brush.fillRect(0,0,80,80);
        brush.drawImage(pic,7,7,66,66);
        f.lane=couriers.indexOf(node);
        f.sprite=node;
        node.hidden=false;
      }
      function swFx(now) {
        var dev=isDevil();
        for(var bi=0;bi<fx.beams.length;bi++){
          var b=fx.beams[bi];
          if(b.wait>0)continue;
          if(b.kind==='zap')paintArc(b);else paintJet(b,dev);
        }
        for(var ri=0;ri<fx.rings.length;ri++)if(!fx.rings[ri].wait)paintWave(fx.rings[ri]);
        fx.pix.forEach(function (t) {                                 // the move: a soft ring of dots
          var f = (now - t.t0) / (PIX_STEP * PIX_FRAMES); if (f < 0 || f >= 1) return;
          g.save(); g.globalAlpha = 1 - f;
          t.crosses.forEach(function (c) { var r = CELL * (0.3 + f * 1.1) * c.d; g.fillStyle = c.c % 2 ? '#ffffff' : 'rgb(' + ink() + ')'; g.beginPath(); g.arc(t.x + Math.cos(c.a) * r, t.y + Math.sin(c.a) * r, CELL * 0.06 * (1 - f) + 1, 0, 7); g.fill(); });
          g.restore();
        });
        if (fx.blooms.length) {
          fx.blooms.forEach(drawPop);
          g.globalAlpha=1;
        }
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
        var bubPartSpr = fx.parts.length ? swBubbleSprite(isMagma()) : null;
        for (var pii = 0; pii < fx.parts.length; pii++) {
          var p = fx.parts[pii];
          if (p.conf) { g.globalAlpha = Math.min(1, p.life * 3); g.fillStyle = p.col; var cw = p.s * Math.abs(Math.cos(p.rot)) + 1; g.fillRect(p.x - cw / 2, p.y - p.s * 0.35, cw, p.s * 0.7); continue; }
          if (p.kind === 'bubble') {
            var bd0 = p.s * 2.1 * (0.7 + 0.3 * p.life);
            g.globalAlpha = Math.min(0.9, p.life * 1.5);
            g.drawImage(bubPartSpr, p.x - bd0 * 0.5, p.y - bd0 * 0.5, bd0, bd0);
            continue;
          }
          if (p.kind === 'splash') {
            var sr = p.s * (0.55 + 0.45 * p.life);
            g.globalAlpha = Math.min(0.92, p.life * 1.45);
            g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, sr, 0, 7); g.fill();
            continue;
          }
          if (p.kind === 'shard') {
            var shs = p.s * (0.75 + 0.35 * p.life);
            g.save(); g.globalAlpha = Math.min(0.95, p.life * 1.5);
            g.translate(p.x, p.y); g.rotate(p.rot);
            g.fillStyle = p.col; g.beginPath(); g.moveTo(0, -shs * 1.3); g.lineTo(shs * 0.9, 0); g.lineTo(0, shs * 1.15); g.lineTo(-shs * 0.75, 0); g.closePath(); g.fill();
            g.restore(); continue;
          }
          g.globalAlpha = Math.min(1, p.life * 1.4); g.fillStyle = p.star ? '#ffffff' : p.col;   // (only alpha and fill change: no save/restore a piece)
          if (p.star) { var m = p.s * (2 + 2.8 * p.life); g.drawImage(twinkle(p.life > .52 ? '#ffffff' : '#ffe59a'), p.x - m / 2, p.y - m / 2, m, m); }
          else if (C2) { var m2 = p.s * 4.4; g.drawImage(c2Bits(p.col), (p.f || 0) * 64, 0, 64, 64, p.x - m2 / 2, p.y - m2 / 2, m2, m2); }   // 2.0: a chip of that sweet
          else { g.beginPath(); g.arc(p.x, p.y, p.s * 0.8, 0, 7); g.fill(); }
        }
        g.globalAlpha = 1;
        fx.chunks.forEach(function (c) {
          if (c.edge) return;
          g.save(); g.globalAlpha = Math.min(1, c.life * 4);
          if (C2) g.drawImage(C2.fx_gel, c.x - c.s * 0.1, c.y - c.s * 0.1, c.s * 1.2, c.s * 1.2);   // 2.0: a drop of the jelly itself
          else { g.fillStyle = '#ff6fb6'; g.beginPath(); g.roundRect(c.x, c.y, c.s, c.s, c.s * 0.3); g.fill(); }
          g.restore();
        });
        if(spotlight && spotlight.active)spotlight.paint(g,CELL,Q);
        fx.bubbles.forEach(function (b) {
          if (b.wait>0) return;
          var t=1-b.life, lift=t*(2-t);
          g.globalAlpha=Math.min(1,t*9,b.life*4);
          var cascade=b.chain>1;
          var focus=spotlight && spotlight.current;
          var offset=0;
          if(focus && Math.abs(focus.x-b.x-.5)<1.4 && Math.abs(focus.y-b.y-.5)<1.55)
            offset=b.y<1.6 ? 1.02+lift*.73 : focus.power===1 ? -.56 : -.98;
          swText('+'+b.n, cascade||b.n>=500?'#ffdf67':'#fffdf3',(b.x+.5)*CELL,
            (b.y+.5+offset-(RM?0:lift*.72))*CELL,CELL*((cascade ? .44 : .37)+(RM?0:.065*Math.sin(t*Math.PI))));
        });
        fx.floats.forEach(function(f){
          g.globalAlpha=Math.min(1,f.life*4);
          swText(f.text,f.col==='#000080'?'#bfe0ff':f.col,f.x,f.y,CELL*.3*f.s);
        });
        g.globalAlpha=1;
        if(!RM && fx.fly.length){
          for(var fi=0;fi<fx.fly.length;fi++){
            var f=fx.fly[fi];
            if(f.age<0)continue;
            var k=Math.min(1,f.age/(f.boss ? .22 : catchSeconds)), e=k*k*(3-2*k);
            if(f.boss){
              var x0=(f.x+.5)*CELL,y0=(f.y+.5)*CELL,s=CELL*(.68-.45*k);
              g.drawImage(art(f.t),x0+(f.tx-x0)*e-s/2,y0+(f.ty-y0)*e-Math.sin(k*Math.PI)*CELL*.55-s/2,s,s);
            }else{
              if(!f.started){
                f.started=true;
                collectSprite(f,f.s==='b'?swBomb():f.s==='h'||f.s==='v'?stripedOf(f.t,f.s):art(f.t));
              }
              if(!f.sprite)continue;
              // Separate adjacent pieces in flight, with a shared landing time.
              e-=f.lane*.42*e*(1-e);
              var lift=Math.sin(k*Math.PI)*Math.min(f.unit*(1.55-f.lane*.48),f.y0*.64);
              // Leave the pieces legible until the last part of the arc.
              var px=f.x0+(f.tx-f.x0)*e-40, py=f.y0+(f.ty-f.y0)*e-lift-40;
              f.sprite.style.transform='translate3d('+px+'px,'+py+'px,0) scale('+(f.unit*(.98-.56*e*e)/80)+')';
              f.sprite.style.opacity=Math.min(1,k*9,(1-k)*7);
            }
          }
        }
        if (fx.stamp) swText(fx.stamp.t, '#ffd23f', fx.stamp.x, fx.stamp.y, CELL * 0.5);
        if (fx.word) swText(fx.word.text,'#ffe066',size/2,CELL*.65,Math.min(CELL*.42,size/Math.max(1,fx.word.text.length)));
      }
      function hintRing() {}   // Candy Crush style: pieces pulse & lunge toward each other instead of a blinking box!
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
      function hasLocalArt(t) { return !!syrup || friendIndex(t)>=0 || !!(isleArt && isleArt[isleSlot(t)]); }
      function stripedOf(t, dir) {
        var local = hasLocalArt(t);
        var key = (local?(altTiles?'trip':'isle')+islandId+'_':'')+t+dir;
        if(syrup)key='syrup'+t+dir;
        if(friendIndex(t)>=0)key='friend'+friendIndex(t)+dir;
        if (!local && C2 && C2['p' + key] && !(t === 14 && C3 && C3.berry)) return lamplit(c2Fit('p' + key)); if (striped[key]) return striped[key];
        var P0 = art(t), S = SW ? Math.min(128, P0.width) : P0.width, c = canvas(S, S), q = c.getContext('2d');
        if (SW && S >= 32) {
          // Authentic Candy Crush Soda Saga 3D striped candy: smooth spherically-curved glossy white candy stripes wrapping
          // the piece's 3D form (matching Blender p15h/p17h) — zero flat barcodes, zero cartoon arrows!
          q.imageSmoothingEnabled = true; q.imageSmoothingQuality = 'high';
          q.drawImage(P0, 0, 0, S, S);
          var imgD = q.getImageData(0, 0, S, S), px = imgD.data;
          var cx = S * 0.5, cy = S * 0.5, R = S * 0.44, isFace = (t >= 18 && t <= 21) || t === 23;
          for (var sy = 0; sy < S; sy++) for (var sx = 0; sx < S; sx++) {
            var ii = (sy * S + sx) * 4, a = px[ii + 3];
            if (a < 20) continue;
            var u = (sx - cx) / R, v = (sy - cy) / R, r2 = u * u + v * v;
            var z = Math.sqrt(Math.max(0.08, 1 - Math.min(0.92, r2 * 0.85)));
            // spherical wrap coordinate so stripes bend naturally around the 3D sphere contour
            var coord = dir === 'h' ? Math.asin(Math.max(-0.98, Math.min(0.98, v * 0.92))) : Math.asin(Math.max(-0.98, Math.min(0.98, u * 0.92)));
            var wave = Math.cos(coord * 3.4 * Math.PI);
            var band = wave <= 0.16 ? 0 : wave >= 0.52 ? 1 : (wave - 0.16) / 0.36;
            band = band * band * (3 - 2 * band);   // smooth anti-aliased candy stripe edge
            if (band <= 0.001) continue;
            var lum = 0.299 * px[ii] + 0.587 * px[ii + 1] + 0.114 * px[ii + 2];
            // keep cute monster/devil eyes & dark mouth crisp and expressive while stripes wrap cleanly over the fur/body
            var faceKeep = isFace && lum < 78 ? 0.12 : isFace && lum < 115 ? 0.55 : 1;
            // 3D top-left studio light shading on the glossy ivory-white candy stripes
            var lit = Math.min(1.06, 0.72 + 0.36 * Math.max(0, -0.35 * u - 0.55 * v + 0.76 * z));
            var mix = band * 0.86 * faceKeep;
            var wr = Math.min(255, 255 * lit), wg = Math.min(255, 252 * lit), wb = Math.min(255, 244 * lit);
            px[ii]     = Math.round(px[ii]     * (1 - mix) + wr * mix);
            px[ii + 1] = Math.round(px[ii + 1] * (1 - mix) + wg * mix);
            px[ii + 2] = Math.round(px[ii + 2] * (1 - mix) + wb * mix);
          }
          q.putImageData(imgD, 0, 0);
          return (striped[key] = c);
        }
        var B = S / 16; q.drawImage(P0, 0, 0);
        var d = q.getImageData(0, 0, S, S), px2 = d.data;
        for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) {
          var i = (y * S + x) * 4, band2 = ((((dir === 'h' ? y : x) / B) | 0) + 1) % 4;
          if (!px2[i + 3]) continue;
          if (band2 < 2) { px2[i] = px2[i] + (255 - px2[i]) * 0.72; px2[i + 1] = px2[i + 1] + (255 - px2[i + 1]) * 0.72; px2[i + 2] = px2[i + 2] + (255 - px2[i + 2]) * 0.72; }
          else { px2[i] *= 0.82; px2[i + 1] *= 0.82; px2[i + 2] *= 0.82; }
        }
        q.putImageData(d, 0, 0);
        return (striped[key] = c);
      }
      /* SW: the board as glass sweets lie on, drawn once per size and kept */
      var swCache = {}, lastTrackKey;
      function swCanvas(key, w2, h2, paint) {
        // swBoard already holds the current tray. Keeping one full-resolution
        // canvas per previous level in the sprite cache can cost hundreds of MB.
        var tray = key.indexOf('b_') === 0;
        if (!tray && swCache[key]) return swCache[key];
        if (key.indexOf('lvtrk_') === 0) {
          if (lastTrackKey) delete swCache[lastTrackKey];
          lastTrackKey = key;
        }
        if (Object.keys(swCache).length > 120) swCache = {};   // keyed by size/theme: never thrashes across sprites
        var c2 = canvas(Math.round(w2), Math.round(h2)), q = c2.getContext('2d'); paint(q, c2.width, c2.height);
        return tray ? c2 : (swCache[key] = c2);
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
      var cachedTray, trayBoard, traySize, trayWidth, trayCols, trayRows, trayScale, trayTheme;
      // Every level its own light and colours: the glass of the board, its frame and the sky (data-look in candy-game.css).
      // Neighbouring levels never share one; ice and lava keep to colours of their own kind.
      // top and bottom of the glass, the two cells of the checker, how much of it hides the world behind, the glow from below,
      // the cell's corner: round (part of its size) or, below zero, cut straight like a gem
      var LOOKS = {
        noon: ['#2387e8', '#093f97', '#4fa9f7', '#2b87e4', .9, '120,235,255', .16], lagoon: ['#10a39c', '#045560', '#38c9bb', '#17aba4', .88, '190,255,190', .5],
        sunset: ['#b02a5c', '#4d0a30', '#d64f80', '#b52f61', .9, '255,176,96', -.2], gold: ['#a55a16', '#4a1d06', '#cb8130', '#a9621b', .9, '255,220,110', -.12],
        grove: ['#2b8a45', '#0b4027', '#58b866', '#339a4c', .9, '226,255,130', .32], night: ['#2b429f', '#0a164f', '#4c6bcc', '#304cab', .92, '130,205,255', .5],
        ice: ['#1f9be6', '#0a4d9e', '#56bff5', '#2f9fe6', .74, '190,240,255', -.16], aurora: ['#138f9f', '#083a6b', '#40c4c4', '#1c9bab', .82, '150,255,200', .24],
        lava: ['#5c1410', '#1c0405', '#9a3a20', '#5e1a14', .9, '255,150,40', -.24], ash: ['#39435c', '#10141f', '#5d6c8c', '#404c69', .9, '255,120,40', .06]
      };
      var LOOK_SETS = { frozen: ['ice', 'sunset', 'aurora', 'night'], ice: ['ice', 'sunset', 'aurora', 'night'], devil: ['lava', 'ash', 'gold'], all: ['noon', 'sunset', 'lagoon', 'gold', 'night', 'grove'] };
      var SYRUP_LOOKS = { sugar: ['sunset', 'grove', 'noon', 'gold', 'lagoon'], water: ['lagoon', 'noon', 'aurora', 'ice'], lava: ['lava', 'ash', 'gold'], latte: ['gold', 'sunset', 'night'] };
      function lookOf() {
        if (G.def && G.def.boss) return theBoss().look || 'noon';
        if (starLevel()) return 'night';
        if (syrup) { var own = SYRUP_LOOKS[G.def && G.def.scene] || SYRUP_LOOKS.sugar; return own[(G.level + Math.floor(G.level / 5)) % own.length]; }
        if (/^realm/.test(curTheme)) return ['grove', 'ice', 'lava', 'gold', 'sunset', 'lagoon', 'sunset', 'night'][curTheme.slice(5)] || 'noon';
        var set = LOOK_SETS[isDevil() ? 'devil' : isFrozen() ? 'frozen' : curTheme] || LOOK_SETS.all, n = Math.max(1, G.level || 1) - 1;
        return set[(n + Math.floor(n / 10)) % set.length];
      }
      function cellShape(q, bend, unit, x, y, w, h) {
        var cut = Math.abs(bend) * unit;
        if (bend > 0) return q.roundRect(x, y, w, h, Math.min(cut, w / 2, h / 2));
        [[x + cut, y], [x + w - cut, y], [x + w, y + cut], [x + w, y + h - cut], [x + w - cut, y + h], [x + cut, y + h], [x, y + h - cut], [x, y + cut]].forEach(function (p, i) { q[i ? 'lineTo' : 'moveTo'](p[0], p[1]); });
        q.closePath();
      }
      // The glass under the pointed piece takes that piece's own colour, read from its picture: the mean of its saturated pixels.
      var tints = new WeakMap();
      function tintOf(t) {
        var pic = t < 0 ? null : art(t); if (!pic || !pic.width) return '255,214,96';
        if (tints.has(pic)) return tints.get(pic);
        var c = canvas(12, 12), q = c.getContext('2d'), sum = [0, 0, 0], all = .001; q.drawImage(pic, 0, 0, 12, 12);
        for (var d = q.getImageData(0, 0, 12, 12).data, i = 0; i < d.length; i += 4) { var hi = Math.max(d[i], d[i + 1], d[i + 2]), wt = d[i + 3] * (hi - Math.min(d[i], d[i + 1], d[i + 2])) * hi; all += wt; for (var j = 0; j < 3; j++) sum[j] += d[i + j] * wt; }
        var top = Math.max(1, sum[0], sum[1], sum[2]), rgb = sum.map(function (v) { return Math.round(255 * v / top); }).join();
        if (all < 1) rgb = '255,255,255';
        tints.set(pic, rgb); return rgb;
      }
      function goldCell(t) {
        var rgb = tintOf(t).split(','), bend = LOOKS[lookOf()][6], n = Math.round(CELL * K);
        // a dark yellow turns to mud, so the green of the warm ones is held back and they come out caramel
        function deep(k) { return 'rgb(' + rgb.map(function (v, i) { return Math.round(255 * Math.pow(v / 255, 1.7) * k * (i === 1 && rgb[0] > 250 && +rgb[2] < 120 ? .72 : 1)); }) + ')'; }
        return swCanvas('goldcell' + rgb + '_' + bend + '_' + n, n, n, function (q) {
          var a = q.createLinearGradient(0, 0, 0, n), m = 1.4 * K; a.addColorStop(0, deep(.3)); a.addColorStop(1, deep(.62));
          q.beginPath(); cellShape(q, bend, n, m, m, n - m * 2, n - m * 2); q.fillStyle = a; q.fill();
        });
      }
      function drawTint(x, y, power) {
        var c = G.board[y] && G.board[y][x]; if (!c || c.t < -1 || power <= .01) return;
        var rgb = tintOf(c.t), bend = LOOKS[lookOf()][6], px = Math.round(CELL * K), n = Math.round(px * 1.9);
        var pic = swCanvas('tint' + rgb + '_' + bend + '_' + px, n, n, function (q) {
          var o = n / 2, a = q.createRadialGradient(o, o, 0, o, o, o); a.addColorStop(0, 'rgba(' + rgb + ',.42)'); a.addColorStop(.5, 'rgba(' + rgb + ',.2)'); a.addColorStop(1, 'rgba(' + rgb + ',0)');
          q.fillStyle = a; q.fillRect(0, 0, n, n);
          var m = o - px / 2 + 1.4 * K, w = px - 2.8 * K, b = q.createLinearGradient(0, m, 0, m + w); b.addColorStop(0, 'rgba(' + rgb + ',.26)'); b.addColorStop(1, 'rgba(' + rgb + ',.72)');
          q.beginPath(); cellShape(q, bend, px, m, m, w, w); q.fillStyle = b; q.fill();
          q.strokeStyle = 'rgba(255,255,255,.5)'; q.lineWidth = K * 1.2; q.stroke();
        });
        g.globalAlpha = Math.min(1, power); g.drawImage(pic, (x - .45) * CELL, (y - .45) * CELL, CELL * 1.9, CELL * 1.9); g.globalAlpha = 1;
      }
      function drawTints() {
        if (busy || swapOff) return;
        if (RM && hov) drawTint(hov[0], hov[1], 1);
        hoverScales.forEach(function (st, key) { drawTint(key % NX, key / NX | 0, (st.scale - 1) / .04); });
        if (sel && !hoverScales.has(sel[1] * NX + sel[0])) drawTint(sel[0], sel[1], 1);
      }
      function swBoard() {
        // Shape stays fixed during a deal. Avoid rebuilding its key on every particle frame.
        if (cachedTray && trayBoard === G.hole && traySize === sizeH && trayWidth === size &&
            trayCols === NX && trayRows === NY && trayScale === K && trayTheme === curTheme + lookOf()) return cachedTray;
        trayBoard = G.hole; traySize = sizeH; trayWidth = size; trayTheme = curTheme + lookOf();
        trayCols = NX; trayRows = NY; trayScale = K;
        // Keep only the current full-size tray. A Retina tray can occupy several MB.
        var pal = LOOKS[lookOf()];
        cachedTray = canvas(Math.round(size * K), Math.round(sizeH * K));
        var q = cachedTray.getContext('2d'), W = cachedTray.width;
        // One deep opaque panel in the world's ink, a rounded tile per cell a hair lighter (the user's picture): the pieces stand out, the scene stays round the board
        var u = W / NX, gp = 0.42 * K, H2 = q.canvas.height, v = H2 / NY;
        var radius = Math.min(u * .16, v * .16, 15 * K);
        var bg = q.createLinearGradient(0, 0, 0, H2);
        bg.addColorStop(0, pal[0]);
        bg.addColorStop(1, pal[1]);
        q.save(); q.beginPath(); q.roundRect(0, 0, W, H2, radius + gp); q.clip();
        q.globalAlpha = pal[4]; q.fillStyle = bg; q.fillRect(0, 0, W, H2); q.globalAlpha = 1;
        // light in the glass: broad rays from the upper left and a glow rising from below
        q.globalCompositeOperation = 'lighter';
        [[.02, .13], [.3, .07], [.56, .17], [.9, .09]].forEach(function (r) {
          q.save(); q.transform(r[1] * W, 0, .3 * W, H2, r[0] * W, 0);
          var ray = q.createRadialGradient(0, 0, 0, 0, 0, 1);
          ray.addColorStop(0, 'rgba(255,244,205,.24)'); ray.addColorStop(1, 'rgba(255,244,205,0)');
          q.fillStyle = ray; q.fillRect(-1, 0, 2, 1); q.restore();
        });
        var glow = q.createRadialGradient(W * .5, H2 * 1.1, 0, W * .5, H2 * 1.1, W * .6);
        glow.addColorStop(0, 'rgba(' + pal[5] + ',.42)'); glow.addColorStop(1, 'rgba(' + pal[5] + ',0)');
        q.fillStyle = glow; q.fillRect(0, 0, W, H2);
        q.restore();
        // each cell a pillow of the same glass, every other one brighter
        gp = 1.4 * K;
        function cell(x, y, w, h) { cellShape(q, pal[6], Math.min(u, v), x, y, w, h); }
        for (var y = 0; y < NY; y++) for (var x = 0; x < NX; x++) {
          if (G.hole && G.hole[y][x]) continue;
          var cx = x * u + gp, cy = y * v + gp, cw = u - gp * 2, ch = v - gp * 2;
          var well = q.createLinearGradient(0, cy, 0, cy + ch);
          well.addColorStop(0, pal[2]); well.addColorStop(1, pal[3]);
          q.beginPath(); cell(cx, cy, cw, ch);
          q.globalAlpha = (x + y) & 1 ? .3 : .62; q.fillStyle = well; q.fill(); q.globalAlpha = 1;
          q.beginPath(); cell(cx + K / 2, cy + K / 2, cw - K, ch - K);
          var lip = q.createLinearGradient(0, cy, 0, cy + ch);
          lip.addColorStop(0, 'rgba(255,255,255,.5)'); lip.addColorStop(.4, 'rgba(255,255,255,.08)'); lip.addColorStop(1, 'rgba(0,10,50,.3)');
          q.strokeStyle = lip; q.lineWidth = K; q.stroke();
        }
        if (G.lavaPath && G.lavaPath.length >= 2) paintLavaTrack(q, W, G.lavaPath);
        return cachedTray;
      }
      var wetCells = null, wetKey = null;
      function waterCells() {
        var tray = swBoard(); if (wetKey === tray) return wetCells;
        wetKey = tray; wetCells = canvas(tray.width, tray.height);
        var q = wetCells.getContext('2d'), u = tray.width / NX, v = tray.height / NY, gp = 1.4 * K, bend = LOOKS[lookOf()][6];
        for (var y = 0; y < NY; y++) for (var x = 0; x < NX; x++) {
          if (G.hole && G.hole[y][x]) continue;
          q.beginPath(); cellShape(q, bend, Math.min(u, v), x * u + gp, y * v + gp, u - gp * 2, v - gp * 2);
          q.fillStyle = (x + y) & 1 ? 'rgba(4,14,60,.3)' : 'rgba(4,14,60,.18)'; q.fill();
          q.strokeStyle = 'rgba(255,255,255,.5)'; q.lineWidth = Math.max(1, 1.3 * K); q.stroke();
        }
        return wetCells;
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
      // thick sticky dripping pink & honey donut glaze (or glowing molten lava/flame crust on Devil levels!)
      function swGlaze(n) {
        if (isDevil() && C3 && C3.flame_glaze) return c3Fit('flame_glaze', 1.14);
        if (!syrup && C3 && (n > 1 ? C3.glaze2 : C3.glaze1)) return c3Fit(n > 1 ? 'glaze2' : 'glaze1', 1.14);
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
      // King Monster (or BIG glossy red Devil Boss on Devil levels!) inside an iridescent floating soap bubble
      function swKingBubble() {
        if(syrup)return swCanvas('syrupDrop',128,128,function(q){
          q.fillStyle='rgba(117,229,255,.35)';q.strokeStyle='#e2ffff';q.lineWidth=4;
          q.beginPath();q.arc(64,64,52,0,Math.PI*2);q.fill();q.stroke();
          q.drawImage(syrup.art[12],25,22,78,78);
          q.beginPath();q.arc(64,64,45,3.54,4.35);q.stroke();
        });
        if (isDevil() && C3 && C3.devil_bubble) return c3Fit('devil_bubble', 1.22);
        if (C3 && C3.king) return c3Fit('king', 1.22);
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
        if (syrup) return swCanvas('syrupJelly',128,128,function(q){
          var sheen=q.createLinearGradient(0,0,0,128);
          sheen.addColorStop(0,'#fff6fb');sheen.addColorStop(.12,'#ffb0dd');sheen.addColorStop(.7,'#ed4eaf');sheen.addColorStop(1,'#ff9dda');
          q.fillStyle=sheen;q.strokeStyle='#ffefef';q.lineWidth=5;
          q.beginPath();q.roundRect(5,5,118,118,22);q.fill();q.stroke();
        });
        var dev = isDevil(), tileIm = C3 && (dev ? C3.magma_tile : C3.ice_tile);
        var key = 'j3d' + (dev ? 'd' : '') + (tileIm ? 's' : '') + (n > 1 ? 2 : 1) + (cracked ? 'c' : '') + '_' + CELL + 'x' + K;
        return swCanvas(key, CELL * K, CELL * K, function (q, W) {
          if (tileIm) {
            q.imageSmoothingEnabled = true; q.imageSmoothingQuality = 'high';
            if (n > 1) {
              q.fillStyle = dev ? 'rgba(255, 130, 34, 0.28)' : 'rgba(255, 182, 232, 0.24)'; q.beginPath(); q.roundRect(W * 0.04, W * 0.04, W * 0.92, W * 0.92, W * 0.16); q.fill();
            }
            q.drawImage(tileIm, 0, 0, W, W);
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
          q.save(); q.scale(1, H / W);
          var a = q.createRadialGradient(W / 2, W / 2, W * 0.08, W / 2, W / 2, W * 0.46);
          a.addColorStop(0, 'rgba(31, 4, 10, 0.47)');
          a.addColorStop(0.55, 'rgba(31, 4, 10, 0.19)');
          a.addColorStop(1, 'rgba(31, 4, 10, 0)');
          q.fillStyle = a; q.beginPath(); q.arc(W / 2, W / 2, W * 0.46, 0, 7); q.fill(); q.restore();
        });
      }
      // subtle warm white glow behind striped, wrapped, and 5-match color bombs (Candy Crush Soda Saga style — no arrows!)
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
      var BOTTLE_Z = 1.06;   // leave a gap between stacked bottles
      function swBottle(t) {
        if (C3) {
          var bk = (isMagma() || t === 22) && C3.bot_magma ? 'bot_magma' : (isFrozen() || t === 23) && C3.bot_frozen ? 'bot_frozen' : t === 21 ? (C3.bot_magma || C3.bot20 ? (C3.bot_magma ? 'bot_magma' : 'bot20') : null) : t === 18 ? 'bot18' : t === 19 ? 'bot19' : t === 20 ? 'bot20' : null;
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
      // Special is gold: polished gold is poured over the sweet itself, nothing is drawn round it. Its foot keeps
      // its own colour, because the green and the blue ball differ by nothing else.
      var gilded = new WeakMap();
      function goldOf(pic) {
        var done = gilded.get(pic); if (done) return done;
        var S = Math.min(192, pic.width), c = canvas(S, S), q = c.getContext('2d', { willReadFrequently: true });
        q.imageSmoothingQuality = 'high'; q.drawImage(pic, 0, 0, S, S);
        var d = q.getImageData(0, 0, S, S), px = d.data, hist = new Uint32Array(256), n = 0, top = S, foot = 0, own = [0, 0, 0], i, x, y, l;
        function lum() { return px[i] * .4 + px[i + 1] * .45 + px[i + 2] * .15; }
        for (y = 0; y < S; y++) for (x = 0; x < S; x++) { i = (y * S + x) * 4; if (px[i + 3] > 100) { hist[lum() | 0]++; n++; own[0] += px[i]; own[1] += px[i + 1]; own[2] += px[i + 2]; if (y < top) top = y; foot = y; } }
        function at(f) { var sum = 0, v = 0; while (v < 255 && (sum += hist[v]) < n * f) v++; return v; }
        var lo = at(.05), hi = Math.max(lo + 40, at(.96)), tall = Math.max(1, foot - top);
        var amber = own[1] > own[0] * .45 && own[1] < own[0] * .95 && own[2] < own[0] * .62;   // gold on a yellow sweet would not show: its foot turns to dark caramel
        var ramp = [[176, 88, 0], [236, 146, 0], [255, 190, 16], [255, 224, 84], [255, 251, 216]];
        for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
          i = (y * S + x) * 4; if (px[i + 3] < 8) continue;
          var u = x / S, v = (y - top) / tall, raw = lum();
          var edge = .68 + .07 * Math.sin(u * 17 + .6) + .03 * Math.sin(u * 31), cover = Math.max(0, Math.min(1, (edge - v) * tall / 2 + .5));   // where the pour ends, in soft drops
          cover *= Math.max(0, Math.min(1, (raw - 26) / 34));   // eyes stay eyes
          if (amber && raw > 60) { px[i] *= .72; px[i + 1] *= .5; px[i + 2] *= .4; }
          if (!cover) continue;
          l = (raw - lo) / (hi - lo) * .5 + .42 - v * .34 + .5 * Math.exp(-Math.pow((u + v * .45 - .5) / .06, 2));   // lit from above, one slanting reflection
          if (edge - v < .06) l -= .22;   // the thick lip of the pour
          l = Math.max(0, Math.min(1, l));
          var k = l * 4, a = Math.min(3, k | 0), f = k - a;
          for (var e = 0; e < 3; e++) px[i + e] = (ramp[a][e] + (ramp[a + 1][e] - ramp[a][e]) * f) * cover + px[i + e] * (1 - cover);
        }
        q.putImageData(d, 0, 0);
        gilded.set(pic, c);
        return c;
      }
      // MR bumba: a glossy dark ball, the sweets' colours round it, "MR" on it
      function swBomb() {
        if (syrup) return syrup.art[8];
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
      // an ice block — OR 3D Volcanic Obsidian Rock on Devil levels — OR 3D Cinnamon Swirl Wafer Roll on Spicy Chili levels!
      function swIce(n) {
        if (syrup) return syrup.art[7];
        if (isCinnamon() && C3 && (n <= 1 && C3.cinnamon_crack ? C3.cinnamon_crack : C3.cinnamon_roll)) {
          return c3Fit(n <= 1 && C3.cinnamon_crack ? 'cinnamon_crack' : 'cinnamon_roll', 1.04);
        }
        if (isDevil() && C3 && (n <= 1 && C3.obsidian_crack ? C3.obsidian_crack : C3.obsidian_rock)) {
          return c3Fit(n <= 1 && C3.obsidian_crack ? 'obsidian_crack' : 'obsidian_rock', 1.04);
        }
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
      // One cached gold tile for the island powers. Draw underneath the matching sweet.
      // Individual sprites have different transparent margins. Measure their visible
      // bounds once per decoded sprite, never read pixels from the live board.
      var sweetCentres = new WeakMap(), probe;
      function sweetCentre(pic) {
        var centre = sweetCentres.get(pic);
        if (centre) return centre;
        var n = 128;
        if (!probe) probe = canvas(n,n).getContext('2d',{willReadFrequently:true});
        probe.clearRect(0,0,n,n);
        probe.drawImage(pic,0,0,n,n);
        var data = probe.getImageData(0,0,n,n).data;
        var l = n, r = -1, t = n, b = -1, ink = [0, 0, 0], many = 0;
        for (var y=0, i=3; y<n; y++) for (var x=0; x<n; x++, i+=4) {
          if (data[i] < 100) continue;
          many++; ink[0] += data[i-3]; ink[1] += data[i-2]; ink[2] += data[i-1];
          if (x<l) l=x;
          if (x>r) r=x;
          if (y<t) t=y;
          b=y;
        }
        centre = {x:(l+r+1)/(2*n), y:(t+b+1)/(2*n), ink:ink.map(function (v) { return Math.round(150 + v / Math.max(1, many) * .4); }).join(',')};
        sweetCentres.set(pic,centre);
        return centre;
      }
      // Flatten only a resting sweet and its contact shadow. Use the actual decoded
      // image as key so island art and character replacements cannot share a tile.
      var flatSweets = new WeakMap(), flatSize = 0;
      function drawSweet(pic, px, py) {
        var n = CELL * K;
        if (flatSize !== n) { flatSweets = new WeakMap(); flatSize = n; }
        var tile = flatSweets.get(pic);
        if (!tile) {
          var pad = Math.ceil(n * .12), side = Math.ceil(n) + 2 * pad;
          tile = canvas(side, side);
          var q = tile.getContext('2d'), d = n * .96, centre = sweetCentre(pic);
          q.imageSmoothingQuality = 'high';
          q.translate(pad, pad);
          // its own colour thrown on the glass under it
          var pool = q.createRadialGradient(n*.5, n*.62, 0, n*.5, n*.62, n*.5);
          pool.addColorStop(0, 'rgba(' + centre.ink + ',.6)'); pool.addColorStop(1, 'rgba(' + centre.ink + ',0)');
          q.fillStyle = pool; q.fillRect(0, 0, n, n);
          q.drawImage(swShadow(), n*.04, n*.62, n*.92, n*.4);
          q.drawImage(pic, n*.5 - d*centre.x, n*.5 - d*centre.y, d, d);
          flatSweets.set(pic, tile);
        }
        var offset = Math.ceil(n * .12) / K;
        g.drawImage(tile, px-offset, py-offset, tile.width/K, tile.height/K);
      }
      function pieceSW(c, px, py, now) {
        if (c.t === HOLE) return;
        var k = c.k || 1, sq = c.sq || 0, s = CELL * 0.96 * k;
        var sw = s * (1 + sq * 0.14), shh = s * (1 - sq * 0.14), ox = (CELL - sw) / 2, oy = CELL - (CELL - s) / 2 - shh;   // squash from the bottom
        var X = px + ox, Y = py + oy;
        var alpha = c.a == null ? 1 : Math.max(0, c.a);
        if (c.t >= 0 && !c.s && !c.bottle && !c.gold && !c.gift && !c.timer &&
            !c.glaze && !c.lock && !sq && k === 1 && alpha === 1 && Number.isInteger(CELL*K)) {
          var plain = c.t <= 6 ? swDrink(c.t) : art(c.t);
          if (plain) { drawSweet(plain, px, py); return; }
        }
        if (alpha !== 1) g.globalAlpha = alpha;
        // soft contact drop shadow under visible pieces (skip fading-out exploded pieces for extra explosion FPS)
        if (alpha > 0.28) {
          // The gold sweet ends at 74% of its sprite height. Keep the shadow against its base.
          var goldSweet = c.t === 17 && !c.bottle && !hasLocalArt(c.t);
          g.drawImage(swShadow(), X + sw * 0.035, Y + shh * (goldSweet ? 0.60 : 0.72), sw * 0.93, shh * 0.32);
        }
        if (c.t === ICE) g.drawImage(swIce(c.ice), X, Y, sw, shh);
        else if (c.t === CHOC) g.drawImage(swChoc(), X, Y, sw, shh);
        else if (c.t === BEAN) g.drawImage(swBean(), X, Y, sw, shh);
        else if (c.t === BUBBLE) {
          var bob = RM ? 0 : Math.sin(now * 0.004) * CELL * 0.025;
          g.drawImage(swKingBubble(), X - sw * 0.11, Y - shh * 0.11 + bob, sw * 1.22, shh * 1.22);
        } else if (c.t === -1) {
          // 5-match color bomb: crisp subtle breathe (zero blurry glow cloud, zero lighter blend overhead)
          var p = RM ? 1 : 1 + Math.sin(now / 260) * 0.035;
          g.drawImage(swBomb(), X + sw * (1 - p) / 2, Y + shh * (1 - p) / 2, sw * p, shh * p);
          if (!RM && Q >= 2) {
            for (var si = 0; si < 2; si++) {
              var san = now * 0.0024 + si * 3.14, stx = px + CELL * 0.5 + Math.cos(san) * CELL * 0.34, sty = py + CELL * 0.5 + Math.sin(san) * CELL * 0.34, stm = CELL * 0.2;
              g.drawImage(twinkle('#ffffff'), stx - stm / 2, sty - stm / 2, stm, stm);
            }
          }
        } else {
          var pic = c.bottle ? swBottle(c.t) : (c.s === 'h' || c.s === 'v' ? stripedOf(c.t, c.s) : c.t <= 6 ? swDrink(c.t) : art(c.t)), z = c.bottle ? BOTTLE_Z : 1;
          if (pic && SW && (c.s === 'w' || c.gift)) pic = goldOf(pic);
          if (pic) {
            var centre = sweetCentre(pic);
            g.drawImage(pic, X + sw * (.5 - centre.x * z), Y + shh * (.5 - centre.y * z), sw * z, shh * z);
          }
          if (c.lock) {
            var lpad = isDevil() && C3 && C3.devil_cage ? CELL * 0.04 : 0;
            g.drawImage(swLock(), px - lpad, py - lpad, CELL + lpad * 2, CELL + lpad * 2);
          }
          if (c.glaze) g.drawImage(swGlaze(c.glaze), px - CELL * 0.07, py - CELL * 0.07, CELL * 1.14, CELL * 1.14);
          if (c.timer) {   // the countdown: a dark disc at the bottom right, red when 3 or less
            var bx = px + CELL * 0.74, by = py + CELL * 0.74, br = CELL * 0.2;
            g.fillStyle = c.timer <= 3 ? '#e5484d' : '#141a2b'; g.beginPath(); g.arc(bx, by, br, 0, 7); g.fill();
            g.lineWidth = Math.max(1.5, CELL * 0.03); g.strokeStyle = c.timer <= 3 ? '#ffd0d2' : '#8fc5ff'; g.stroke();
            g.fillStyle = '#ffffff'; g.font = '800 ' + Math.round(br * 1.15) + 'px Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(c.timer), bx, by + 0.5);
          }
        }
        if (alpha !== 1) g.globalAlpha = 1;
      }
      // chocolate: a square of dark chocolate in four pieces, lit from the top left
      function swChoc() {
        if(themedChocolate() && isleArt[3])return isleArt[3];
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
      // a lock: two dark liquorice straps across the sweet (or 3D Iron Devil Cage on Devil levels!)
      function swLock() {
        if (C3 && C3.ice_tile && G.def && G.def.boss && theBoss().act === 'freeze') return c3Fit('ice_tile', 1.02);
        if (isDevil() && C3 && C3.devil_cage) return c3Fit('devil_cage', 1.08);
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
        if(syrup && k==='brew' && G.brew.kind==='layers'){
          return '<span class="ks-recipe">'+G.brew.types.map(function(t){
            return '<img src="'+syrup.art[t-11].src+'" alt="">';
          }).join('')+'</span>';
        }
        if (syrup) return syrup.icon(k);
        if (k === 'collect') return '<i class="pc98-gico" style="background-image:url(' + art(G.goal.t).toDataURL() + ')"></i>';
        if (k === 'jelly' && SW && HQ) {
          if (isDevil() && C3 && C3.devil_magma) {
            if (!kindPic.jellyD) kindPic.jellyD = C3.devil_magma.toDataURL();
            return '<img alt="" src="' + kindPic.jellyD + '">';
          }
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
        if (k === 'specials') return '<span class="sw-make" aria-label="Izveido īpašās konfektes">4+</span>';
        if (k === 'boss') return '<img alt="" src="' + theBoss().pic + '">';
        var ck = k + (isleArt && k==='choc'?curTheme:'') + (C3 ? '_3' : '') + (isDevil() ? '_d' : '') + (isFrozen() ? '_f' : '') + (isCinnamon() ? '_c' : '');
        if (!kindPic[ck]) kindPic[ck] = (k === 'ice' ? (isCinnamon() && C3 && C3.cinnamon_roll ? C3.cinnamon_roll : isDevil() && C3 && C3.obsidian_rock ? C3.obsidian_rock : swIce(2))
          : k === 'choc' ? swChoc() : k === 'beans' ? swBean()
          : k === 'soda' ? (isMagma() && C3 && C3.bot_magma ? C3.bot_magma : isFrozen() && C3 && C3.bot_frozen ? C3.bot_frozen : isMagma() && C3 && C3.bot20 ? C3.bot20 : C3 && C3.bot18 ? C3.bot18 : swBottle(18))
          : k === 'glaze' ? (isDevil() && C3 && C3.flame_glaze ? C3.flame_glaze : C3 && C3.glaze1 ? C3.glaze1 : swGlaze(1))
          : k === 'bubbles' ? (isDevil() && C3 && C3.devil_bubble ? C3.devil_bubble : C3 && C3.king ? C3.king : swKingBubble())
          : (isDevil() && C3 && C3.devil_cage && C3.devil ? (function () { var dc = canvas(128, 128), dq = dc.getContext('2d'); dq.drawImage(C3.devil, 14, 14, 100, 100); dq.drawImage(C3.devil_cage, 0, 0, 128, 128); return dc; })() : (function () { var c = canvas(128, 128), q = c.getContext('2d');
          q.fillStyle = '#ff8a12'; q.beginPath(); q.arc(64, 64, 40, 0, 7); q.fill(); q.lineCap = 'round'; [[24, 28, 104, 100], [104, 28, 24, 100]].forEach(function (l) { q.strokeStyle = '#1c121e'; q.lineWidth = 18; q.beginPath(); q.moveTo(l[0], l[1]); q.lineTo(l[2], l[3]); q.stroke(); }); return c; })())).toDataURL();
        return '<img alt="" src="' + kindPic[ck] + '">';
      }
      // the chips in the strip: one per goal, its picture and what is left
      function buildChips() {
        var host = w.el.querySelector('.sw-goals');
        host.innerHTML = G.def.goals.filter(function (k) { return k !== 'score'; }).map(function (k) {
          if(k==='brew' && G.brew.kind==='layers'){
            return '<div class="sw-chip ks-layers" data-k="brew">'+G.brew.types.map(function(t){
              return '<img src="'+syrup.art[t-11].src+'" alt="">';
            }).join('')+'<b></b></div>';
          }
          if (k === 'boss') return '<div class="sw-chip sw-bossbar" data-k="boss">' + kindIcon('boss') + '<span class="sw-btrack"><i class="sw-bfill" style="width:100%"></i></span><b>' + (G.bossHp || G.bossMax || 110) + '</b></div>';
          if (k === 'specials') return '<div class="sw-chip" data-k="specials" title="Saliec 4 vai 5 vienādas konfektes rindā vai veido T vai L formu">' + kindIcon(k) + '<span class="sw-make-label">Īpašās<span> konfektes</span></span><b>0</b></div>';
          return '<div class="sw-chip" data-k="' + k + '">' + kindIcon(k) + '<b>0</b></div>';
        }).join('');
      }
      function piece(c, px, py, now, hinted) {
        if (SW) { pieceSW(c, px, py, now); return; }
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
        }
        g.globalAlpha = 1; g.imageSmoothingEnabled = false;
      }
      function tween(ms, each, done) { if (SIM || FF) { each(1); if (done) done(); return; } anim.push({ t0: performance.now(), ms: ms, each: each, done: done }); kick(); }
      var last = 0;
      function tick(now) {
        raf = 0;
        if(cubeFrame)return;
        if (wins.candy !== w) return;
        // Low quality: while only effects move (no tween), every other frame is skipped: 30 fps for the sparks
        if ((Q === 0 || (sel && !busy && !fxActive())) && !anim.length && (qOdd = !qOdd)) { qHalf = true; raf = requestAnimationFrame(tick); return; }
        if (last && SW) {   // the frames the computer makes while something moves: slow for 1.5 s steps down, quick for 6 s steps up
          var ms = (now - last) / (qHalf ? 2 : 1);
          if (ms < 100) qEma = qEma ? qEma * 0.9 + ms * 0.1 : ms;   // longer: the loop was resting, not slow
          if (ms >= 100 || qFix) {} else if (qEma > 25) { qGood = 0; qBad += ms; if (qBad > 1500 && Q > 0) { Q--; qBad = 0; qEma = 0; } }
          else if (qEma < 18) { qBad = 0; qGood += ms; if (qGood > 5000 && Q < 2) { Q++; qGood = 0; } }
        }
        qHalf = false;
        var dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
        if (now < fx.stopUntil) { raf = requestAnimationFrame(tick); return; }   // the hit-stop: a few frames held
        var fin = null;
        if (anim.length) {
          var keep = [];
          fin = [];
          anim.forEach(function (a) { var k = Math.max(0, Math.min(1, (now - a.t0) / a.ms)); a.each(k); if (k < 1) keep.push(a); else fin.push(a); });
          anim = keep;
        }
        for (var pi = 0, pn = 0, P = fx.parts; pi < P.length; pi++) {   // in place: the spent ones back to the pool
          var p = P[pi];
          if (p.kind === 'bubble') { p.x += (p.vx + Math.sin(now * 0.008 + p.ph) * 0.45) * dt * 60; p.y += p.vy * dt * 60; p.vy -= 0.03 * dt * 60; }
          else { p.x += p.vx * dt * 60; p.y += p.vy * dt * 60; p.vy += (p.conf ? 0.04 : p.kind === 'splash' ? 0.18 : 0.22) * dt * 60; }
          p.rot += p.vr * dt; p.life -= dt * (p.fade || 1.6);
          if (p.life > 0) P[pn++] = p; else if (pool.length < 200) pool.push(p);
          if (pi === P.length - 1) P.length = pn;
        }
        if (fx.floats.length) { fx.floats.forEach(function (f) { f.y -= dt * 48; f.life -= dt * 1.4; }); fx.floats = fx.floats.filter(function (f) { return f.life > 0; }); }
        if(spotlight)spotlight.advance(dt);
        if(fx.beams.length)advanceBlasts(fx.beams,dt,390);
        if (fx.pix.length) fx.pix = fx.pix.filter(function (t) { return now - t.t0 < PIX_STEP * PIX_FRAMES; });
        if(fx.rings.length)advanceBlasts(fx.rings,dt,420);
        if (fx.bubbles.length) { fx.bubbles.forEach(function (b) { if(b.wait>0)b.wait-=dt*1000;else b.life -= dt * (SW ? 2 : 2.8); }); fx.bubbles = fx.bubbles.filter(function (b) { return b.life > 0; }); }
        if (fx.blooms.length) { fx.blooms.forEach(function (b) { b.life -= dt * (b.big ? 1.65 : 2.3); }); fx.blooms = fx.blooms.filter(function (b) { return b.life > 0; }); }
        if (fx.chunks.length) { fx.chunks.forEach(function (c) { c.life -= dt * 1.3; if (!c.edge) { c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 900 * dt; } }); fx.chunks = fx.chunks.filter(function (c) { return c.life > 0; }); }
        if (fx.cracks.length) { fx.cracks.forEach(function (ck) { ck.life -= dt * 5.0; }); fx.cracks = fx.cracks.filter(function (ck) { return ck.life > 0; }); }
        if (SW) {
          var sTarget = G.soda || 0;
          if (Math.abs(sodaVis - sTarget) > 0.004) sodaVis += (sTarget - sodaVis) * Math.min(1, dt * 6.5); else sodaVis = sTarget;
          if (sodaWave > 0.005) sodaWave = Math.max(0, sodaWave - dt * 1.8); else sodaWave = 0;
          if (sodaVis > 0.02 && !RM) {
            var sTopPx = sizeH - sodaVis * CELL;
            for (var sbi = 0; sbi < sodaBubs.length; sbi++) {
              var sb = sodaBubs[sbi]; sb.y -= sb.vy * dt;
              if (sb.y < sTopPx + 3 || sb.x > size) { sb.x = Math.random() * size; sb.y = sizeH + Math.random() * 14; sb.r = 1.8 + Math.random() * 4.2; sb.vy = 14 + Math.random() * 24; }
            }
          }
        }
        if (fx.fly.length) {
          var kept=0;
          for(var i=0;i<fx.fly.length;i++){
            var flight=fx.fly[i];
            flight.age+=dt;
            if(flight.age<(SW && !flight.boss ? catchSeconds : .22))fx.fly[kept++]=flight;
            else{
              releaseSprite(flight);
              if(SW && !RM && Q>0)accent(flightGoal(flight),1.11);
            }
          }
          fx.fly.length=kept;
        }
        if (fx.stamp) { fx.stamp.life -= dt * 1.25; if (fx.stamp.life <= 0) fx.stamp = null; }
        fx.flash = Math.max(0, fx.flash - dt * 4); fx.shake = Math.max(0, fx.shake - dt * 2.8); if (fx.bossHit) fx.bossHit = Math.max(0, fx.bossHit - dt * 2.6); if (fx.bossCast) fx.bossCast = Math.max(0, fx.bossCast - dt * 1.3);
        if (fx.word) { fx.word.life -= dt * 1.1; if (fx.word.life <= 0) fx.word = null; }
        // Combo gentle idle decay when player pauses > 9 s (zero overhead when already 0 or Super Combo active)
        if (SW && !SIM && !G.over && !busy && !sheetUp() && comboVal > 0 && comboX2 <= 0 && now - comboLastAt > 9000) {
          comboVal = Math.max(0, comboVal - dt * 0.22);
          paintCombo();
        }
        // Give the player time to study the board before suggesting a move.
        if (!busy && !G.over && !choosing && G.board && G.board.length && !hint && !sel && hintsEnabled && now - idleAt > 12000 && !sheetUp()) { hint = bestMove(); hintAt = now; if (SW && hint) setMascot('poke', 2600, '💡'); }
        if (SW && hint && now - hintAt > 3600) { hint = null; idleAt = now + 15000; }   // then quiet: no drawing every frame while nobody plays
        draw(now);
        if (fin) fin.forEach(function (a) { if (a.done) a.done(); });
        var liquidAlive = SW && !RM && !SIM && !G.over && !sheetUp() && !document.hidden && (sodaVis > 0.02 || !!G.stream || !!G.lavaPath || !!G.flames);
        if (anim.length || fxActive() || !G.over) {
          if (!raf) {
            if (anim.length || fxActive() || (SW && sel && now-idleAt < 240 && !RM && !sheetUp())) raf = requestAnimationFrame(tick);
            else if (liquidAlive) { clearTimeout(idleT); last=0; idleT=setTimeout(function(){if(wins.candy && !raf && !G.over)raf=requestAnimationFrame(tick);},Q===0?48:20); }
            else { idlePending = true; raf = requestAnimationFrame(idle); }
          }
        }
      }
      // nothing moving: check for the hint once a second instead of every frame
      // (only when the hint is due: no drawing at all while the board just stands there)
      var idleT = 0, idlePending = false;
      function idle() {
        idlePending = false; raf = 0;
        if (anim.length || fxActive()) { raf = requestAnimationFrame(tick); return; }   // a move begun in the frame it went quiet (kick saw raf taken): it would never be drawn, the board frozen
        if (G.over || !wins.candy) return;   // nothing more till a new level (it kicks)
        if (SW && !RM && !SIM && !sheetUp() && !document.hidden && (sodaVis > 0.02 || !!G.stream || !!G.lavaPath || !!G.flames)) {
          if (Q >= 1) { last = 0; raf = requestAnimationFrame(tick); return; }
          clearTimeout(idleT); idleT = setTimeout(function () { if (wins.candy && !raf && !G.over) { last = 0; raf = requestAnimationFrame(tick); } }, 33);
          return;
        }
        if (sel) return; // the highlight stays until the next input
        if(!hintsEnabled)return;
        var due = idleAt + 12000 - performance.now(), free = !busy && !hint && !sel && !sheetUp();
        clearTimeout(idleT); idleT = setTimeout(function () {   // one waiting at a time; asleep till the hint is due, not woken every second (a sheet or a choice open: looked at again in 1 s)
          if (!wins.candy || raf) return;
          if (hintsEnabled && !busy && !G.over && !hint && !sel && performance.now() - idleAt > 12000 && !sheetUp()) { last = 0; raf = requestAnimationFrame(tick); } else idle();
        }, free && due > 0 ? due + 20 : 1000);
      }

      /* ── input: click two neighbours, or drag one onto the next ── */
      // Keep pointer motion separate from piece physics. Reverse from the
      // current scale when the pointer crosses back before a tween finishes.
      function zoomCell(pos, target) {
        if (!SW || RM || !pos) return;
        var key = pos[1] * NX + pos[0], prev = hoverScales.get(key);
        var from = prev ? prev.scale : 1;
        var state = { scale: from };
        hoverScales.set(key, state);
        tween(target === 1 ? 130 : 90, function (k) {
          state.scale = target + (from - target) * Math.pow(1 - Math.max(0, k), 3);
          if (k === 1 && target === 1 && hoverScales.get(key) === state) hoverScales.delete(key);
        });
      }
      function setHover(next) {
        if (hov === next || (hov && next && hov[0] === next[0] && hov[1] === next[1])) return;
        if (hint) stillKey = ''; // The cached hint frame only redraws the two suggested pieces.
        zoomCell(hov, 1);
        hov = next;
        zoomCell(hov, 1.04);
        kick();
      }
      function cellAt(ev) { var r = cv.getBoundingClientRect(); return [Math.floor((ev.clientX - r.left) / r.width * NX), Math.floor((ev.clientY - r.top) / r.height * NY)]; }
      cv.addEventListener('pointerdown', function (ev) {
        idleAt = performance.now(); hint = null;
        if (busy || G.over) return;
        var c = cellAt(ev); try { cv.setPointerCapture(ev.pointerId); } catch (_e) {}
        if (syrup && syrup.armed) return syrupBoost(c);
        if (SW && armed) { useBoost(c); return; }
        if (sel && sel[0] === c[0] && sel[1] === c[1]) { sel = null; drag = null; kick(); return; }
        if (sel && Math.abs(sel[0] - c[0]) + Math.abs(sel[1] - c[1]) === 1) { var s0 = sel; sel = null; trySwap(s0[0], s0[1], c[0], c[1]); return; }
        sel = c; drag = { c: c, x: ev.clientX, y: ev.clientY }; snd('select'); kick();
        if (stk && stk.dataset.n) stk.dataset.n = '';   // a new move: the sticker goes at once
        var sp = SW && G.board[c[1]] && G.board[c[1]][c[0]];   // chosen: a squash and a stretch, 110 ms
        if (sp && !RM) tween(110, function (k) { sp.k = k < 0.35 ? 1 - 0.04 * k / 0.35 : k < 0.7 ? 0.96 + 0.08 * (k - 0.35) / 0.35 : 1.04 - 0.04 * (k - 0.7) / 0.3; }, function () { sp.k = 1; });
      });
      cv.addEventListener('pointermove', function (ev) {
        if (ev.pointerType === 'mouse' && !drag) {
          var hc = cellAt(ev);
          setHover(hc[0] >= 0 && hc[1] >= 0 && hc[0] < NX && hc[1] < NY ? hc : null);
        }
        if (!drag || busy) return;
        var dx = ev.clientX - drag.x, dy = ev.clientY - drag.y, r = cv.getBoundingClientRect(), th = r.width / NX * 0.35;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < th) return;
        var c = drag.c, t = Math.abs(dx) > Math.abs(dy) ? [c[0] + Math.sign(dx), c[1]] : [c[0], c[1] + Math.sign(dy)];
        drag = null; sel = null;
        if (t[0] >= 0 && t[1] >= 0 && t[0] < NX && t[1] < NY) trySwap(c[0], c[1], t[0], t[1]); else kick();
      });
      cv.addEventListener('pointerup', function () { drag = null; });
      cv.addEventListener('pointerleave', function () { setHover(null); });
      w.el.querySelector('[data-c="new"]').addEventListener('click', function () { if (!busy) newGame(); });
      w.el.querySelector('[data-c="table"]').addEventListener('click', function () { if (SW) boardSheet(); else table(); });
      if (SW) {
        w.el.querySelector('[data-c="who"]').addEventListener('click', function () { if (!busy) whoSheet(); });
        w.el.querySelector('[data-c="snd"]').addEventListener('click', function () {   // the sounds on and off, kept on this computer
          toggleCandyMute(); if(cubeFrame)cubeFrame.sync(); if(sfxOff && workshop)workshop.mute();
          this.setAttribute('aria-pressed', String(!sfxOff)); this.innerHTML = sndIco(); if (!sfxOff) snd('select');
          emitHud();
        });
        window.__mkCandyCmd = {
          hints:function(on){
            if(typeof on==='boolean'){
              hintsEnabled=on;
              keep('minkaCandyHintsV1',{on:on});
              hint=null;idleAt=performance.now();
              if(G.board && !choosing)kick();
            }
            return hintsEnabled;
          },
          boost: function (k) {
            if (syrup) return syrup.use(k);
            if (busy || choosing) return;
            if(cubeFrame){cubeFrame.boost(k);return;}
            var b = boosts();
            if (!(b[k] > 0)) { snd('no'); return; }
            armBoost(armed === k ? null : k);
            if (!sfxOff) snd('select');
          },
          sound: function () {
            var sb = w.el.querySelector('[data-c="snd"]');
            if (sb) sb.click();
          },
          map: function () { if (!busy && (!cubeFrame || !sheetUp())) mapSheet(G.muris && G.bonus?'events':'map'); },
          state: function () {
            if(syrup)return {tools:syrup.toolbar(),activeTool:syrup.armed,sfxOff:!!sfxOff,theme:curTheme};
            var b = boosts(); return { theme: curTheme, level: G.level || 1, hammer: b.hammer || 0, row: b.row || 0, hand: b.hand || 0, armed: armed || '', sfxOff: !!sfxOff }; }
        };
        w.el.querySelector('[data-c="boost"]').addEventListener('click', function () { openTray(!w.el.querySelector('.sw-side').classList.contains('is-boost')); });
        w.el.querySelector('.sw-boost').addEventListener('click', function (e) {
          var b = e.target.closest('.sw-bb'); if (!b) return;
          if (b.dataset.b === 'x') openTray(false); else armBoost(armed === b.dataset.b ? null : b.dataset.b);
        });
        var lvp = w.el.querySelector('.sw-lvpill'); lvp.tabIndex = 0; lvp.setAttribute('role', 'button'); lvp.title = 'Līmeņu karte';
        lvp.addEventListener('click', function () { if (!busy) mapSheet(); });
        lvp.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); mapSheet(); } });
        w.el.querySelector('.sw-mapgo').addEventListener('click', function () { if (!busy) mapSheet(); });
        var mBtn = w.el.querySelector('.sw-mascot');
        if (mBtn) mBtn.addEventListener('click', function () { if (syrup) { setMascot('happy', 750); snd('goal',1); return; } if (!G.over) { sfxSide('chuckle'); setMascot('happy', 950, '♥'); } });
        var bBtn = w.el.querySelector('[data-el="buddy"]');
        if (bBtn) bBtn.addEventListener('click', function () {
          if (!syrup && !G.over && !busy) { sfxSide('chuckle'); buddySheet(false); }
        });
        var lbBtn = w.el.querySelector('.sw-live-lb');
        if (lbBtn) lbBtn.addEventListener('click', function () { if (!busy) boardSheet(); });
        var chBtn = w.el.querySelector('.sw-rchest');
        if (chBtn) chBtn.addEventListener('click', function () { claimChest(false); });
        var mChBtn = w.el.querySelector('.sw-mini-chest');
        if (mChBtn) mChBtn.addEventListener('click', function () { claimChest(false); });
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
      // A restored 2D context has a fresh, empty bitmap. Rebuild only
      // derived pictures. No new deal, save, RNG call or animation restart.
      var repairFrame = 0, boardLost = false;
      function repair() {
        if (repairFrame || boardLost || SIM) return;
        repairFrame = requestAnimationFrame(function () {
          repairFrame = 0;
          if (!cv.isConnected || boardLost || g.isContextLost?.()) return;
          fitC = {}; swCache = {}; striped = {}; cachedTray = null;
          atlas = {}; bits = {}; blooms = {}; stamps = Object.create(null);
          c2wv = probe = null; sweetCentres = new WeakMap();
          kindPic = {}; oldPic = {}; sodaGradC = {};
          still = sodaStill = null; stillKey = sodaStillKey = '';
          if (!G.board || !G.board.length) return;
          wholeDraw = true;
          try { draw(performance.now()); } finally { wholeDraw = false; }
          if (workshop && workshop.magic) workshop.reflect();
        });
      }
      function lostBoard() { boardLost = true; }
      function restoreBoard() { boardLost = false; repair(); }
      repaintCandy = repair;
      cv.addEventListener('contextlost', lostBoard);
      cv.addEventListener('contextrestored', restoreBoard);
      w.onClose = function () {
        clearDoor();
        closeCube();
        if (window.MinkaCoffeeWorld) window.MinkaCoffeeWorld.closeAll(w.el.querySelector('.sw-candy.sw-hud'));
        if (repaintCandy === repair) repaintCandy = null;
        cv.removeEventListener('contextlost', lostBoard);
        cv.removeEventListener('contextrestored', restoreBoard);
        cancelAnimationFrame(repairFrame);
        clearTimeout(outRetry); window.removeEventListener('minkaScoreSaved',onScoreSaved); if(ribbonObserver)ribbonObserver.disconnect(); document.removeEventListener('minka:personal-emoji', refreshFaces); if(workshop){workshop.close();workshop=null;} if (window.__mkCandyCmd) delete window.__mkCandyCmd; still = null; sodaStill = null; clearTimeout(idleT); clearTimeout(mascotTimer); finishNow(); clearTimeout(idleT); saveRun(); window.removeEventListener('pagehide', onHide); document.removeEventListener('visibilitychange', onHide); window.removeEventListener('online', sendOut); if (raf) cancelAnimationFrame(raf); raf = 0; anim = []; tuneOn = false; tuneStop();
        if (actx && !wins.music) { try { actx.close(); } catch (_e) {} actx = null; tuneGain = null; candyBus = null; candyNoise = null; }   // an open context keeps the audio thread awake; the music window shares it
      };
      // the page closed or hidden (the PC shut, another tab): what is in motion is finished and the game saved as it stands
      var onHide = function (e) {
        if (e.type === 'pagehide' || document.visibilityState === 'hidden') {
          finishNow(); saveRun();
          clearTimeout(idleT); cancelAnimationFrame(raf); raf = 0; idlePending = false;
          doorJobs.forEach(function (job) {
            clearTimeout(job.timer);
            if (job.due != null) job.delay = Math.max(0, job.due - performance.now());
            job.due = null;
          });
        } else {
          doorJobs.forEach(runDoorJob);
          last = 0;
          if (G.board && !cubeFrame) kick();
        }
      };
      window.addEventListener('pagehide', onHide); document.addEventListener('visibilitychange', onHide); window.addEventListener('online', sendOut);
      if (SW && !SIM && !window.__candyTest) {
        choosing = true;   // the door first: zero board layout, zero Candy sprites decoded until Saldumu pasaule is actually entered!
        var scInit = w.el.querySelector('.sw-candy.sw-hud');
        if (scInit) scInit.classList.add('is-idle-gate');
        social.load(); loadBoard(); sendOut(); paintWho(); paintBoost(); whoSheet();
      } else {
        sweetBooted = true;
        newGame(); kick();
        if (SW) { social.load(); loadBoard(); sendOut(); paintWho(); paintBoost(); }
        var whole = w.el.querySelector('.pc98-candy'); whole.style.visibility = 'hidden';
        drinkPieces().then(function (ok) { if (wins.candy !== w) return; whole.style.visibility = ''; if (!ok) return; striped = {}; newGame(); kick(); draw(); });
      }
      if (window.__candyTest) window.__candyTest({ G: function () { return G; }, playSyrup: playSyrup, graphics2: function () { return !!C2; },
        sticker: function (t, tone, big, top) { sticker(t, tone, big, top); },
        start: function (lv, seed, extra) { newLevel({ level: lv, seed: seed }); if (w.refit && !SIM) w.refit(); G.moves += extra || 0; var o = w.el.querySelector('.sw-over'); if (o) o.remove(); },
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
    // The calendar shows only the game. Skip the hidden desktop and its listeners.
    if (!embed) {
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
      tickClock(); var clock = setInterval(tickClock, 15000);
    }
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
    var closing = false;
    function close() {
      if (!openNow || closing) return;
      closing = true;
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
      if (!embed) $('.pc98-boot').remove();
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
