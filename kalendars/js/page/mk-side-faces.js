/* Side-card faces. A person may give their card on the side (today's full card) another face than the classic one:
   the look's "sf" part (minka-skins.js keeps and syncs it, calendar.js puts it on the card as data-sf and loads this
   file on the first need). The faces follow sports-watch faces: black, flat bright colour, very large numerals,
   little text. A face is drawn from the card's own data (calendar.js writes name, today's hours, the next shift,
   the fatigue and the caffeine on it; a face card has no classic content under it), and nothing here runs on a
   timer: calendar.js calls sync() where it repaints the cards.
   The person's emoji is never touched: it stays the card's own element, in its place and at its size, in every
   face. A press anywhere else on a face opens the person's fatigue, as the ring does. */
(function () {
  'use strict';
  // (Klasiskais and Spīdums taken out: not wanted.) Emoji is its own entry in the picker (the user), kept as a
  // Nogurumiņš kind: sf 'b-emoji'
  var FACES = [['b', 'Nogurumiņš'], ['p', 'Dzīvnieks'], ['e', 'Seja']];
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* The person's own correction to their fatigue (points; minka-skins.js keeps it in the look as "fa": points and
     the minute of the first press; fatigue.js carries it through the whole model from then on, with no end). */
  function manual(worker) { return window.__fatigue && window.__fatigue.manualShift ? window.__fatigue.manualShift(worker) : 0; }
  function signed(n) { return n > 0 ? '+' + n : n < 0 ? '−' + -n : '0'; }

  // what the face shows, from the card's own data (calendar.js renderSideDutyCards: a face card has no classic markup)
  function read(card) {
    var s = card.dataset;
    return {
      who: s.worker || '', sfp: s.sfp || '', first: s.sfFirst || '', last: s.sfLast || '', chip: s.sfChip || '',
      score: String(s.fatScore || '0'), label: s.fatLabel || '', level: s.fatigue || '', next: s.sfNext || '', caf: s.mg || '',
      adj: manual(s.worker || ''),
      cf: (function (m) { return m ? { src: m[1], pts: +m[2], mg: +m[3] } : null; })(/^([a-z]{2,20}),(\d{1,2}),(\d{1,4})$/.exec(s.cf || ''))
    };
  }

  // the shared pieces (after the user's own sketch of the card: round capsules, a clock in the shift's one, a
  // calendar before the next shift)
  function name(d) { return '<b>' + esc(d.first) + '</b>' + (d.last ? '<i>' + esc(d.last) + '</i>' : ''); }
  function caf(d) { var t = d.caf ? boostTone(d) : null; return d.caf ? '<span class="sf-caf"' + (t ? ' style="--sf-boost:' + t[1] + '"' : '') + '><b>' + esc(d.caf) + '</b><small>mg</small></span>' : ''; }   // in the tone of the caffeine's part of the ring
  function hrs(v) { return String(v || '').replace(/(\d)\s*h$/i, '$1\u2009h'); }

  /* Būtne: a jelly creature in the fatigue colour, after the stress screen of a sports band and the user's brief:
     a slightly lopsided soft body with one highlight and a shadow on the ground, two glossy eyes and a small
     mouth. Its face and posture follow the fatigue: bright, open-mouthed and upright when rested; heavier
     eyelids, a flat mouth and a slump as the fatigue grows; melted with eyes nearly shut at the top. It breathes,
     blinks now and then, and a few sparks twinkle around it; a press squashes it and it springs back; after a
     correction (+5 / −5) it sinks or perks up once. Plain boxes shaped and moved by the sheet (transform and
     opacity only), no pictures and no libraries. */
  // Būtne: a rendered plush creature (assets/butnes, scripts/blender/rg_mascot.py). Its kind is the person's own:
  // the one they chose (their look's "sf:b-<kind>", so it follows them to every device), or until then one drawn by
  // lot from their name. Its expression follows the fatigue.
  // LOT: the six the lot draws from (unchanged, so nobody's creature swaps under them); the other six are chosen
  // by hand. All twelve are one family (scripts/blender/rg_master.py): the body takes the fatigue's colour, the
  // cheeks, the inside of the ears and what each wears on its head are its own and stay.
  var LOT = ['pufs', 'astonis', 'lacis', 'zakis', 'antenas', 'cekuls'];
  var ALL_KINDS = LOT.concat(['mizi', 'lumo', 'koro', 'aksi', 'asns', 'pele', 'emoji']);
  // The "Gummy Bear" pictures (2026-12-10) are all 256x256 with air round the creature. The seated body is the same
  // in every one: BODY px across and down to its feet; ears, wings and the melted puddle lie outside it. The card
  // lays out the body, as it did when the pictures were cut to the fur: KIND_TOP is where each kind begins (the top
  // of its ears), KIND_AR that box's width to height, KIND_FIT the whole picture placed so the body fills the box.
  // (The set's melted creature in a puddle, for the heaviest fatigue, is not used: the user did not like it at all.
  // The heaviest step shows the very tired one.)
  var KIND_TOP = { pufs: 61, astonis: 59, lacis: 53, zakis: 16, antenas: 40, cekuls: 31, mizi: 52, lumo: 58, koro: 42, aksi: 57, asns: 28, pele: 40 };
  var BODY = { left: 39, width: 178, foot: 231, pic: 256 };
  // the drink at the raised paw (228 px across, 132..159 down, in every kind's hold picture): its left, top, height, px
  var PAW_DRINK = [197, 98, 58];
  var KIND_AR = { emoji: 1 }, KIND_FIT = {}, KIND_DZ = {};
  Object.keys(KIND_TOP).forEach(function (k) {
    var top = KIND_TOP[k], h = BODY.foot - top, pc = function (v, of) { return +(v / of * 100).toFixed(1); };
    KIND_AR[k] = +(BODY.width / h).toFixed(3);
    KIND_FIT[k] = 'left:' + pc(-BODY.left, BODY.width) + '%;top:' + pc(-top, h) + '%;width:' + pc(BODY.pic, BODY.width) + '%;height:' + pc(BODY.pic, h) + '%';
    KIND_DZ[k] = [pc(PAW_DRINK[0] - BODY.left, BODY.width), pc(PAW_DRINK[1] - top, h), pc(PAW_DRINK[2], h)];   // left, top, height in % of the box; its width its own (a slim can and a wide mug keep their shape)
  });
  var KINDS = ALL_KINDS.filter(function (k) { return KIND_AR[k]; });   // a kind is offered once its pictures are there
  var KIND_NAMES = { pufs: 'Pūka', astonis: 'Astoņkājis', lacis: 'Lācis', zakis: 'Zaķis', antenas: 'Antenas', cekuls: 'Cekuls', mizi: 'Kaķis', lumo: 'Garausis', koro: 'Radziņš', aksi: 'Aksolotls', asns: 'Lapiņas', pele: 'Pele', emoji: 'Seja' };
  function nameHash(s) { for (var h = 0, i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
  // by lot: half of the people get the emoji faces (the user), the rest keep the creature they had
  function kindOf(name) {
    var h = nameHash(name);
    return Math.floor(h / LOT.length) % 2 ? 'emoji' : LOT[h % LOT.length];
  }
  var PICK = '<button type="button" class="sf-pick" aria-label="Mainīt nogurumiņu vai kartītes skatu" title="Mainīt nogurumiņu"></button>';
  function petKind(d) { return KINDS.indexOf(d.sfp) >= 0 ? d.sfp : kindOf(d.who); }
  // A drink in its paw (the card's data-cf: calendar.js __minkaCaffeineNow), for as long as the caffeine works: the
  // creature's picture is then the one where it holds its paw up (<kind>-hold-low: green, for the two lighter
  // steps of fatigue; <kind>-hold-high: orange, for high, as its card; <kind>-hold-crit: red, for critical), and the drink itself is laid over the paw
  // (dz-<drink>: the whole drink, one picture for every pose). Another drink logged is another picture on top;
  // when the caffeine is gone the card is drawn without both.
  // (Since 2026-12-09 the creatures are the user's translucent "Jelly" ones; the fluffy ones before them had a
  // hold picture per step, drinks cut by the paw and a 38-frame film of the sip: 11 MB of pictures, gone.)
  var DRINKS = ['philips', 'lofbergs', 'narvesen', 'monster', 'monsterultra', 'redbull', 'brite', 'dynamit', 'kongstrong', 'cupcoffee', 'mycoffee'];
  function held(d, kind) { return d.cf && KIND_DZ[kind] && DRINKS.indexOf(d.cf.src) >= 0 ? d.cf : null; }
  // The pictures' addresses carry a version: the service worker keeps a picture for good under its address (sw.js),
  // and these stand under the names the fluffy ones had. Changed pictures need a new one.
  var ART = '.webp?v=gb13';
  function holdSrc(kind, d) { return 'assets/butnes/' + kind + '-hold-' + (d.level === 'low' || d.level === 'mid' ? 'low' : d.level === 'high' ? 'high' : 'crit') + ART; }
  /* Seja (kind 'emoji'): the face of the energy the card shows, one of the user's twenty (mk-outline.js energyFace,
     the same pictures as the team's face in the mood card). One still picture per band of energy; no drink in
     hand and no film (the set has none: before 2026-12-09 it was an older set of four coloured rows with those). */
  function emojiSrc(d) { return window.MkOutline.energyFace(100 - Math.max(0, Math.min(100, +d.score || 0))); }
  function petSrc(kind, d) {
    if (kind === 'emoji') return emojiSrc(d);
    if (held(d, kind)) return holdSrc(kind, d);
    return 'assets/butnes/' + kind + '-' + ({ low: 'happy', mid: 'normal', high: 'tired' }[d.level] || 'very-tired') + ART;
  }
  function pet(d) {
    var k = petKind(d), cf = held(d, k), at = KIND_DZ[k], src = petSrc(k, d);
    return '<div class="sf-pet" data-l="' + esc(d.level || 'mid') + '" style="--ar:' + KIND_AR[k] + '"><i class="gs" aria-hidden="true"></i><span class="ps"><img class="pi" src="' + src + '" alt="" draggable="false" decoding="async" style="' + (KIND_FIT[k] || '') + '">'
      + (cf && at ? '<img class="pd" src="assets/butnes/dz-' + cf.src + ART + '" alt="" draggable="false" decoding="async" style="left:' + at[0] + '%;top:' + at[1] + '%;height:' + at[2] + '%">' : '')
      + '</span></div>';   // the faces' button is the card's, in its corner (sketch)
  }
  // a press on the creature: it squashes and springs back (and the press does not open the card)
  document.addEventListener('click', function (e) {
    var pt = e.target && e.target.closest && e.target.closest('.mk-sf .sf-pet');
    if (!pt || e.target.closest('.sf-pick')) return;   // the faces' button lives in the figure: its own handler
    e.preventDefault(); e.stopPropagation();
    pt.classList.remove('tap', 'up', 'dn'); void pt.offsetWidth; pt.classList.add('tap');
  }, true);
  /* a squeeze toy's short squeak with the squash: made on the press (no file), the sound card put to sleep after it,
     so nothing runs while nobody presses */
  var ac = null, acT = 0;
  // the sound card, awake while pressed again soon (waking takes a moment), asleep 20 s after the last sound
  function wake() {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state === 'suspended') ac.resume();
    clearTimeout(acT); acT = setTimeout(function () { if (ac) ac.suspend(); }, 20000);
    return ac;
  }
  // one note: its pitch path (Hz at seconds), wave, loudness and length
  function tone(path, type, vol, len) {
    try {
      wake();
      var t = ac.currentTime + (ac.state === 'running' ? .002 : .02), o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
      o.type = type; f.type = 'lowpass'; f.frequency.value = 2600;
      path.forEach(function (p, i) { if (i) o.frequency.exponentialRampToValueAtTime(p[0], t + p[1]); else o.frequency.setValueAtTime(p[0], t); });
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .005); g.gain.exponentialRampToValueAtTime(.001, t + len);
      o.connect(f); f.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + len + .02);
    } catch (_) {}
  }
  // the more tired the creature, the lower and slower its squeak (0 fresh: bright and quick; 100: a low, drawn-out one)
  function squish(score) {
    var u = Math.max(0, Math.min(100, score || 0)) / 100, k = (1 - .5 * u) * (.94 + Math.random() * .12), w = 1 + 1.6 * u;
    tone([[420 * k, 0], [980 * k, .045 * w], [560 * k, .12 * w]], 'triangle', .16, .14 * w);
  }
  /* A press on the creature: it says the person's name in its own voice (page/mk-say-name.js, loaded on the
     first press; the same law as the squeak: the more tired, the lower and slower). Until the voice is here,
     and for a card with no name to say, the squeak. */
  var SAY_SRC = 'js/page/mk-say-name.js?v=20261201sn6', sayLoad = 0;
  // voice: the speaker's own settings for this one word (a Dzīvnieks); the creature's own are put back right after
  // (say() reads them when it starts)
  function sayName(card, score, voice) {
    var name = card ? card.dataset.sfFirst || '' : '';
    if (!name) return false;
    var seed = 0, who = card.dataset.worker || name;
    for (var i = 0; i < who.length; i++) seed = (seed * 31 + who.charCodeAt(i)) % 9973;
    var speak = function () {
      var S = window.MinkaSayName, saved = voice && S.tune && S.tune();
      try { if (voice && S.tune) S.tune(typeof voice === 'function' ? voice(saved) : voice); return S.say(wake(), name, { score: score, seed: seed }) > 0; }
      catch (_) { return false; }
      finally { if (saved) S.tune(saved); }
    };
    if (window.MinkaSayName) return speak();
    if (sayLoad) return false;                       // still on its way: the squeak for now
    sayLoad = 1;
    try { wake(); } catch (_) {}                     // the press itself must wake the sound card
    var sc = document.createElement('script');
    sc.src = SAY_SRC;
    sc.onload = function () { if (!speak()) squish(score); };
    sc.onerror = function () { sayLoad = 0; squish(score); };
    document.head.appendChild(sc);
    return true;
  }
  // the stepper's arrows: a short dry tick, up a step higher than down
  function tick(up) { var f = up ? 1180 : 820; tone([[f, 0], [f * .9, .03]], 'sine', .12, .045); }
  // the sounds go with the finger going down, not with the click's release: no lag behind the press
  document.addEventListener('pointerdown', function (e) {
    if (e.button || !e.target || !e.target.closest) return;
    var b = e.target.closest('.mk-sf .sf-adj button');
    if (b) { if (!b.disabled) tick(+b.dataset.d > 0); return; }
    var pt = e.target.closest('.mk-sf .sf-pet');
    if (pt && !e.target.closest('.sf-pick')) { var card = pt.closest('.mk-side-card'), score = +((card || {}).dataset || {}).fatScore || 0; if (!sayName(card, score)) squish(score); }
  }, true);

  /* Dzīvnieks: one of the animated pets of codex-pets.net beside the number (sheets of 8 x 9 frames): the cats of
     the daily pet's catalogue (data/codex-cats.json) and the groups of data/side-pets.json. It idles; with high
     fatigue it waits, with critical it lies down; a press on it makes it wave. The person's pet is the part after
     the dash in "sf" (p-<id>); without one, a pet picked by the name, so everyone starts with their own. */
  var ACT = { idle: [0, 6, 2.6], waving: [3, 4, .7], failed: [5, 8, 2.4], waiting: [6, 6, 2.2] };   // row, frames, seconds a loop
  var pets = null, groups = ['Kaķi'], petsAsked = false;
  function petName(name, id) {
    // a name in letters this app's font has: else the id, as words
    name = String(name || '').trim();
    if (!name || /[^\u0000-ɏ]/.test(name)) name = id.replace(/-+/g, ' ');
    return name.replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); }).slice(0, 40);
  }
  function loadPets() {
    if (petsAsked) return;
    petsAsked = true;
    function json(url) { return fetch(url).then(function (r) { return r.json(); }); }
    Promise.all([json('data/codex-cats.json?v=20260825dailycat1'), json('data/side-pets.json?v=20261121sp1').catch(function () { return {}; })]).then(function (res) {
      var all = [], base = 'https://codex-pets.net/assets/pets/';
      (Array.isArray(res[0]) ? res[0] : []).forEach(function (x) {
        var m = x && /^[a-z0-9-]{1,40}$/.test(x.id || '') && /^https:\/\/codex-pets\.net\/assets\/pets\/([\w./-]+\/)preview\.webp$/.exec(x.previewUrl || '');
        if (m) all.push({ id: x.id, name: petName(x.displayName, x.id), dir: base + m[1], g: 0 });
      });
      ((res[1] && res[1].groups) || []).forEach(function (grp) {
        var g = groups.push(String(grp.title || '').slice(0, 30)) - 1;
        (grp.pets || []).forEach(function (x) {
          if (/^[a-z0-9-]{1,40}$/.test(x[0] || '') && /^\d{6,16}$/.test(x[1] || '')) all.push({ id: x[0], name: petName('', x[0]), dir: base + 'v/' + x[1] + '/' + x[0] + '/', g: g });
        });
      });
      pets = all;
      sync();
      if (pick) petPanel();
    }).catch(function () { petsAsked = false; });
  }
  function petIndex(card) {
    if (!pets || !pets.length) return -1;
    var id = card.dataset.sfp || '', i = id ? pets.findIndex(function (x) { return x.id === id; }) : -1;
    if (i >= 0) return i;
    var h = 0, name = card.dataset.worker || '';
    for (var k = 0; k < name.length; k++) h = (h * 31 + name.charCodeAt(k)) >>> 0;
    return h % pets.length;
  }
  // critical fatigue: it sleeps, held on the last frame of its own falling-over row (each pet draws its own lying pose)
  ACT.sleep = ACT.failed;
  function sprite(d) {
    var act = d.level === 'crit' ? 'sleep' : d.level === 'high' ? 'waiting' : 'idle', a = ACT[act];
    return '<div class="sf-spr" data-act="' + act + '" title="' + esc(d.petName || '') + '">' + (d.pet ? '<i style="background-image:url(&quot;' + esc(d.pet) + '&quot;);--row:' + a[0] + ';--n:' + a[1] + ';--t:' + a[2] + 's"></i>' : '') + '</div>';
  }
  // a press on the pet: it waves twice, then goes back to what it was doing (the press does not open the card)
  document.addEventListener('click', function (e) {
    var spr = e.target && e.target.closest && e.target.closest('.sf-spr'), i = spr && spr.firstChild;
    if (!i) return;
    e.preventDefault(); e.stopPropagation();
    var back = ACT[spr.dataset.act] || ACT.idle;
    function play(a) { i.style.setProperty('--row', a[0]); i.style.setProperty('--n', a[1]); i.style.setProperty('--t', a[2] + 's'); }
    clearTimeout(spr.__t);
    spr.classList.add('is-up');                      // a sleeping one wakes for its wave
    play(ACT.waving);
    spr.__t = setTimeout(function () { play(back); spr.classList.remove('is-up'); }, ACT.waving[2] * 2000);
    petVoice(spr.closest('[data-worker]'));
  }, true);
  /* and it says the person's name as Nogurumiņš does (page/mk-say-name.js): the same kawaii squeak, only a shade of
     its own per kind (the user: Nogurumiņš's voice is right, a different timbre was not): a cat a little higher and
     chirpier, a bear or panda a little lower and rounder, a capybara nearly the same. Relative to the creature's own
     settings, so tuning those tunes these too; set for that one word (MinkaSayName.tune). */
  var PET_VOICE = {
    cat: { pitch: 1.16, chirp: .05, speed: 1.05, wobble: 1 },
    bear: { pitch: .88, chirp: -.02, speed: .95, wobble: .7 },
    capy: { pitch: .95, chirp: 0, speed: .97, wobble: 1 },
    other: { pitch: 1.06, chirp: .02, speed: 1, wobble: 1 }
  };
  function petShade(v) { return function (b) { return { pitch: b.pitch * v.pitch, chirp: Math.max(0, b.chirp + v.chirp), speed: b.speed * v.speed, wobble: b.wobble * v.wobble }; }; }
  function petVoice(card) {
    if (!card) return;
    var i = pets ? petIndex(card) : -1, g = i >= 0 ? groups[pets[i].g] || '' : '', score = +card.dataset.fatScore || 0;
    var v = /kaķ/i.test(g) ? PET_VOICE.cat : /lāč|pand/i.test(g) ? PET_VOICE.bear : /kapibar/i.test(g) ? PET_VOICE.capy : PET_VOICE.other;
    if (!sayName(card, score, petShade(v))) squish(score);
  }

  /* Būtne and Dzīvnieks follow the user's sketch and brief: the figure stays large on the right and nothing
     lies over it; beside the emoji the name and the surname; under the emoji one row of capsules (the shift,
     the month's done/all, its kinds in the kinds' colours), then one row with the fatigue ("Nogurums | 22", in
     the fatigue colour, the number the strong part) and the next shift; along the very bottom the shift's
     fatigue as a thin strip of ticks with no box around it (each as tall as the fatigue then, in its level's
     colour, the one now marked); the caffeine, when there is any, stands at the strip's right end. */
  /* "Band" (the user, looking at a Xiaomi Band at the end of a 24-hour shift): few things, big, no boxes or borders.
     The fatigue goes round the card as a thick ring (as a band shows its battery), the creature and the fatigue number
     are the heroes, and under them only today's hours and when the next shift is, said so that it cannot be taken for
     the time now ("rīt 08:00", not a bare clock). The month's count, the kinds of shifts and the strip of the shift's
     hours are left out of it. */
  var MONTHS = ['janv', 'febr', 'marts', 'apr', 'maijs', 'jūn', 'jūl', 'aug', 'sept', 'okt', 'nov', 'dec'];
  function when(next, short) {   // short: a far day as 29.11. (for a narrow card)
    var m = /^(\d{1,2})\.\s*([a-zāčēģīķļņšūž]+)\.?\s+(\d{1,2}:\d{2})$/i.exec(next || '');
    if (!m) return next || '';
    var mi = MONTHS.indexOf(m[2].toLowerCase().replace(/\.$/, '')), now = new Date();
    if (mi < 0) return next;
    var day = new Date(now.getFullYear(), mi, +m[1]);
    if (day < new Date(now.getFullYear(), now.getMonth(), now.getDate()) - 180 * 864e5) day.setFullYear(day.getFullYear() + 1);
    var n = Math.round((day - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
    return (n === 0 ? 'šodien ' : n === 1 ? 'rīt ' : n === 2 ? 'parīt ' : short ? m[1] + '.' + (mi + 1) + '. ' : m[1] + '. ' + m[2] + '. ') + m[3];
  }
  // the caffeine's two tones for this card: from the last drink's colour, kept apart from the fatigue's own (MkOutline.tone)
  function boostTone(d) {
    if (!d.cf || !d.cf.pts || !window.MkOutline) return null;
    var drink = window.__minkaCoffeeColor ? window.__minkaCoffeeColor(d.cf.src) : '', lvl = '';
    try { lvl = d.ringC || window.__fatigue.getPresentation(+d.score || 0).color; } catch (_) {}
    return window.MkOutline.tone(drink, lvl);
  }
  /* What the card shows is energy, as a battery does (the user, 2026-11-24): what is left, so more is better.
     Nothing is worked out anew: the fatigue model and the caffeine's points are as they were (calendar.js
     getSideFatigue), only turned round. base = 100 less the model's fatigue; boost = the points the caffeine takes
     off for now; shown = base + boost (= 100 less the fatigue the card used to show). Colours, levels and the
     creature still go by the fatigue. */
  function energy(d) {
    var fat = Math.max(0, Math.min(100, +d.score || 0)), boost = d.cf && d.cf.pts ? Math.max(0, Math.min(100 - fat, d.cf.pts)) : 0;
    return { base: 100 - fat - boost, boost: boost, shown: 100 - fat };
  }
  // energy (the default) or the fatigue as before: the switch on the mood card's team number (MkOutline.energyView)
  function EN() { return !window.MkOutline || window.MkOutline.energyView(); }
  function energyTip(d) {
    var e = energy(d);
    if (!EN()) return d.label + (d.adj ? ' (ar roku ' + signed(d.adj) + ')' : '') + (d.cf && d.cf.pts ? ' (kofeīns uz laiku −' + d.cf.pts + ', ' + (d.caf || d.cf.mg) + ' mg organismā)' : '');
    return 'Bāzes enerģija: ' + e.base + '%' + (e.boost ? '\nKofeīna atbalsts: +' + e.boost : '') + '\nEfektīvā enerģija: ' + e.shown + '%'
      + (d.caf || (d.cf && d.cf.mg) ? '\nAktīvais kofeīns: ' + (d.caf || d.cf.mg) + ' mg' : '') + (d.adj ? '\nAr roku: ' + signed(-d.adj) : '') + '\nNogurums: ' + d.label + '\nModelēts novērtējums, nav mērījums';
  }
  // The energy round the card's edge, from the top's middle clockwise: what is left of one's own, then on the same
  // line what the caffeine adds for now, then the empty track. Drawn by MkOutline (js/page/mk-outline.js), the
  // same way as the colleagues' rings on the mood card. The path here is the card's rounded rectangle; its size,
  // length and start are CSS (no measuring).
  function band(d) {
    var e = energy(d), first = EN() ? e.base : 100 - e.shown;   // the fatigue view: the fatigue shown, then what the caffeine holds off
    if (!window.MkOutline) return '<svg class="sf-ring" aria-hidden="true"></svg>';
    // set into the line: a bolt where it starts, a bean in the middle of the caffeine's part (when that is long enough to hold one)
    var marks = [{ at: 0, icon: 'bolt' }];
    if (e.boost >= 3) marks.push({ at: first + e.boost / 2, icon: 'bean' });
    return window.MkOutline.svg('<rect style="x:4.5px;y:4.5px;width:calc(100% - 9px);height:calc(100% - 9px);rx:21.5px"/>', { cls: 'sf-ring', key: 'sf|' + d.who, pf: first, pb: e.boost, tone: e.boost ? boostTone(d) : null, marks: marks, cut: 'paint' });
  }
  function sketch(d, figure) {
    return band(d) + '<div class="sf-top"' + (d.ar ? ' style="--ar:' + d.ar + '"' : '') + '><i class="sf-av" aria-hidden="true"></i><div class="sf-nm"><div class="sf-id">' + name(d) + '</div></div><div class="sf-fig">' + figure + '</div></div>'
      + '<div class="sf-pl">' + (d.chip ? '<span class="sf-bv sf-bh" title="Šodien">' + esc(hrs(d.chip)) + '</span>' : '')
      + '<div class="sf-fat" title="' + esc(energyTip(d)) + '"><span>' + (EN() ? 'Enerģija' : 'Nogurums') + '</span>' + (EN() ? '<div class="sf-num" data-n="' + String(energy(d).shown).length + '">' + energy(d).shown + '<small>%</small></div>' : '<div class="sf-num" data-n="' + d.score.length + '">' + esc(d.score) + '</div>') + (d.adj ? '<em class="sf-ad" data-s="' + (d.adj > 0 ? 'p' : 'm') + '">' + signed(d.adj) + '</em>' : '') + adjust(d) + '</div></div>'
      + (d.next ? '<div class="sf-rc"><span class="sf-bv sf-bn" title="Nākamā maiņa: ' + esc(d.next) + '" data-l="' + esc(when(d.next)) + '" data-s="' + esc(when(d.next, true)) + '">' + esc(when(d.next)) + '</span></div>' : '')
      + caf(d) + (figure.indexOf('sf-pick') < 0 ? PICK : '');
  }
  var DRAW = {
    b: function (d) { d.ar = KIND_AR[petKind(d)]; return sketch(d, pet(d)); },
    p: function (d) { return sketch(d, sprite(d)); }
  };

  function paint(card) {
    var id = card.dataset.sf, layer = card.querySelector(':scope > .mk-sf');
    // drawn as soon as the card exists, before its fatigue ticks arrive: no frame of an empty card
    if (!id || !DRAW[id]) { if (layer) layer.remove(); return; }
    var d = read(card);
    if (id === 'p') { loadPets(); var pi = petIndex(card); if (pi >= 0) { d.pet = pets[pi].dir + 'spritesheet.webp'; d.petName = pets[pi].name; } }
    var sig = id + (EN() ? 'e' : 'f') + JSON.stringify(d);
    if (layer && layer.__sig === sig) return;
    if (layer && layer.__sip) { layer.__sip = 2; return; }   // a sip is playing on it: drawn again when that ends (drinkIt)
    if (!layer) {
      layer = document.createElement('div');
      layer.tabIndex = 0; layer.setAttribute('role', 'button');
      card.appendChild(layer);
    }
    layer.__sig = sig;
    layer.className = 'mk-sf mk-sf-' + id;
    layer.dataset.level = d.level;
    if (d.cf && d.cf.pts) d.ringC = getComputedStyle(layer).getPropertyValue('--c').trim();   // the ring's own colour at this level (the caffeine's tone keeps clear of it); read only for a card with caffeine
    layer.setAttribute('aria-label', d.first + (EN() ? ': enerģija ' + energy(d).shown + ' %, nogurums ' + String(d.label).toLowerCase() : ': nogurums ' + d.score + ', ' + d.label) + '. Atvērt');
    var seen = layer.querySelector('.sf-pet .pi'), was = seen && seen.complete && seen.naturalWidth ? seen.getAttribute('src') : '';
    layer.innerHTML = DRAW[id](d);
    // A transient failure of either asset must not leave the same signature
    // permanently missing its cup. Retry once, only on the current face.
    if (d.cf) layer.querySelectorAll('.sf-pet .pd, .sf-pet .pi').forEach(function (image) {
      var src = image.getAttribute('src');
      image.addEventListener('error', function () {
        if (image.isConnected && image.getAttribute('src') === src) image.src = src;
      }, {once:true});
    });
    if (window.MkOutline) window.MkOutline.settle(layer);
    carry(layer, was);
    var mv = settle[card.dataset.worker || ''], fig = mv && performance.now() - mv[1] < 1000 && layer.querySelector('.sf-pet, .sf-spr');
    if (mv && !fig) delete settle[card.dataset.worker || ''];
    // the same movement, carried on from where it is: a second drawing must not start it again
    if (fig) { fig.style.setProperty('--sf-late', -Math.round(performance.now() - mv[1]) + 'ms'); fig.classList.add(mv[0]); }
  }
  /* A creature's picture changes (another step of fatigue, a drink taken or put away): the picture that was there
     stays until the new one can be drawn, and then the new one comes in over it in a fifth of a second: the creature
     is never missing while a file arrives, and one picture does not jump to the next. Only between two pictures of
     the same kind: they are the same size and stand in the same place. With reduced motion the change is at once. */
  function carry(layer, was) {
    var pi = layer.querySelector('.sf-pet .pi');
    if (!pi || !was) return;
    var now = pi.getAttribute('src'), kind = function (u) { return u.split('/').pop().split('-')[0]; };
    if (was === now || kind(was) !== kind(now)) return;
    var ps = pi.parentNode, pd = ps.querySelector('.pd'), still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    ps.style.background = 'url("' + was + '") 50% 100% / 100% 100% no-repeat';
    pi.style.opacity = '0';
    if (pd) pd.style.opacity = '0';
    function shown() {
      if (!pi.isConnected) return;
      pi.style.opacity = ''; if (pd) pd.style.opacity = '';
      if (still || !pi.animate) { ps.style.background = ''; return; }
      var fade = pi.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
      if (pd) pd.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
      fade.onfinish = fade.oncancel = function () { ps.style.background = ''; };
    }
    if (pi.complete && pi.naturalWidth) shown();
    else { pi.addEventListener('load', shown, { once: true }); pi.addEventListener('error', function () { pi.style.opacity = ''; if (pd) pd.style.opacity = ''; ps.style.background = ''; }, { once: true }); }
  }
  /* And the pictures a card may need next are fetched ahead, once, when the page is idle: the eleven drinks (47 KB
     together), and for each creature on the screen the two pictures a logged drink shows next (sipping, and
     holding at its step of fatigue now). Never the whole set. */
  var warmed = {}, warmTimer = 0;
  function warm() {
    warmTimer = 0;
    // The phone has no side panels (display: none): nothing there to fetch ahead for.
    if (document.documentElement.classList.contains('mk-mobile-shell')) return;
    var urls = DRINKS.map(function (s) { return 'assets/butnes/dz-' + s + ART; });
    document.querySelectorAll(':is(#radiographers-duty, #radiologists-duty) > .mk-side-card[data-sf="b"]').forEach(function (card) {
      var d = read(card), k = petKind(d);
      if (KIND_DZ[k]) urls.push('assets/butnes/' + k + '-sip-low' + ART, holdSrc(k, d));
    });
    urls.forEach(function (u) { if (!warmed[u]) { (warmed[u] = new Image()).src = u; } });   // kept: a picture let go may have to be read again
  }
  function sync() {
    document.querySelectorAll(':is(#radiographers-duty, #radiologists-duty) > .mk-side-card:is([data-sf], :has(> .mk-sf))').forEach(paint);
    fitAhead();
    fitNames();
    if (!warmTimer) warmTimer = setTimeout(function () { (window.requestIdleCallback || setTimeout)(warm); }, 1200);
  }
  // Each name as large as its own room allows, the whole of it, never cut: a long name comes out smaller, a short one
  // stops at the cap below. Measured, not guessed: --sf-fs / --sf-fs2 on its .sf-id (the sheet guesses until then).
  // The surname stays under two thirds of the name.
  // Run once the browser has laid the new cards out (js/mk-frame.js): the first measure is then free and the
  // passes below lay out only the side cards again; run straight after a rebuild, it paid for the whole page.
  var fitQueued = false;
  function fitNames() {
    if (fitQueued) return;
    fitQueued = true;
    MkFrame.fit(function () { fitQueued = false; fitNamesNow(); });
  }
  /* The fit's results remembered per card (on this computer, across reloads): a card drawn the same way (its sketch's
     signature), in a column of the same size and zoom, comes out the same, so a day of people already seen is
     sized from memory with no measuring at all (the passes below laid the side columns out four times, ~11 ms of a
     day switch on the slow PC). One card not seen yet and the whole day is measured, as before. Stored only once
     the page's fonts are in: a fit made with a stand-in font is not kept. */
  var MEMO_KEY = document.host ? 'mkSfFitV3' : 'mkSfFitV1', MEMO_MAX = 400, memo = null, memoSave = 0;
  function memoLoad() {
    if (memo) return memo;
    memo = new Map();
    try { var o = JSON.parse(localStorage.getItem(MEMO_KEY) || 'null'); if (o && o.b === window.__minkaLocalBuild) Object.keys(o.m).forEach(function (k) { memo.set(k, o.m[k]); }); } catch (e) {}
    return memo;
  }
  function memoPut(k, v) {
    memo.delete(k); memo.set(k, v);   // newest last: the oldest go first
    while (memo.size > MEMO_MAX) memo.delete(memo.keys().next().value);
    if (memoSave) return;
    memoSave = setTimeout(function () {
      memoSave = 0;
      var m = {}; memo.forEach(function (v, k) { m[k] = v; });
      try { localStorage.setItem(MEMO_KEY, JSON.stringify({ b: window.__minkaLocalBuild, m: m })); } catch (e) {}
    }, 2000);
  }
  function hash(s) { for (var h = 2166136261, i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); }
  // what decides the fit: the card's drawing, its column, its size and zoom (read once, together: layout is clean here)
  function cardKey(card, z) {
    var L = card.querySelector(':scope > .mk-sf');
    if (!L || !L.__sig) return null;
    return hash(card.parentElement.id + '|' + card.className + '|' + card.clientWidth + 'x' + card.clientHeight + '|' + z + '|' + L.className + '|' + L.__sig);
  }
  var SIDE = ':is(#radiographers-duty, #radiologists-duty) > .mk-side-card';
  function faced() { return [].map.call(document.querySelectorAll(SIDE + ' > .mk-sf'), function (L) { return L.parentElement; }); }
  // A text in place of another in the same text node. A new node (textContent) counts as the element's children
  // changing, and every :has() rule above it then restyles the whole face: 260 elements on each return to today.
  function say(el, text) {
    var t = el.firstChild;
    if (t && t === el.lastChild && t.nodeType === 3) { if (t.data !== text) t.data = text; }
    else if (el.textContent !== text) el.textContent = text;
  }
  /* Cards drawn before in this window take their remembered fit as they are built, so the first frame styles and
     lays them out once, in their final sizes. The fit after the layout still checks it against the real sizes. */
  var ahead = new Map();   // keyed by winSize: reading innerWidth here forced a style pass of the half-built day
  function aheadKey(card, n) { return card.parentElement.id + '|' + winSize + '|' + n + '|' + card.querySelector(':scope > .mk-sf').__sig; }
  function mostCards() { return Math.max.apply(null, [].map.call(cols(), function (c) { return c.childElementCount; })); }   // the fuller column sizes the cards of both
  function fitAhead() {
    var cards = faced(), n = cards.length && mostCards(), m = cards.length && memoLoad();
    var known = cards.map(function (c) { return ahead.get(aheadKey(c, n)); });
    if (cards.length && known.every(function (a) { return a && m.has(a.k); })) fitFromMemo(cards, known.map(function (a) { return m.get(a.k); }), known.map(function (a) { return a.z; }));
  }
  function fitNamesNow() {
    var cards = faced();
    if (!cards.length) return;   // a day with no faces: nothing to size
    var zc = cards.map(function (c) { return parseFloat(getComputedStyle(c).zoom) || 1; });
    var keys = cards.map(function (c, i) { return cardKey(c, zc[i]); });
    var n = mostCards();
    if (ahead.size > MEMO_MAX) ahead.clear();
    cards.forEach(function (c, i) { if (keys[i]) ahead.set(aheadKey(c, n), { k: keys[i], z: zc[i] }); });
    var m = memoLoad(), hit = cards.length && keys.every(function (k) { return k && m.has(k); });
    if (hit) { fitFromMemo(cards, keys.map(function (k) { return m.get(k); }), zc); return; }
    var ids = fitMeasured();
    if (!document.fonts || document.fonts.status !== 'loaded' || document.querySelector('.sf-resizing')) return;   // nor the sizes a window passes through while dragged
    cards.forEach(function (c, i) {
      if (!keys[i]) return;
      var L = c.querySelector(':scope > .mk-sf'), id = L.querySelector('.sf-id'), x = ids.filter(function (x) { return x.e === id; })[0];
      var bit = function (el) { return el ? [el.textContent, el.style.fontSize, el.style.width] : null; }, fat = L.querySelector('.sf-pl > .sf-fat');
      memoPut(keys[i], { mr: fat ? fat.style.marginRight : '', h: bit(L.querySelector('.sf-pl > .sf-bh')), n: bit(L.querySelector('.sf-rc > .sf-bn')), o: x ? x.own : null, o2: x ? x.own2 : null });
    });
  }
  // the same writes the measuring made, and the shared name sizes worked out from each card's remembered fit
  function fitFromMemo(cards, vs, zc) {
    var ids = [];
    cards.forEach(function (c, i) {
      var L = c.querySelector(':scope > .mk-sf'), v = vs[i], fat = L.querySelector('.sf-pl > .sf-fat');
      if (fat) { if (v.mr) fat.style.marginRight = v.mr; else fat.style.removeProperty('margin-right'); }
      [[L.querySelector('.sf-pl > .sf-bh'), v.h], [L.querySelector('.sf-rc > .sf-bn'), v.n]].forEach(function (p) {
        var el = p[0], b = p[1];
        if (!el || !b) return;
        say(el, b[0]);
        if (b[1]) el.style.fontSize = b[1]; else el.style.removeProperty('font-size');
        if (b[2]) el.style.width = b[2]; else el.style.removeProperty('width');
      });
      var e = L.querySelector('.sf-id');
      if (e && v.o != null) ids.push({ e: e, z: zc[i], own: v.o, own2: v.o2 });
    });
    sizeNames(ids);
  }
  function fitMeasured() {
    /* Measured in passes over all the cards: every write, then every read, then the writes that follow from them. A
       write and a read card by card made the browser lay the whole page out again for each (22 times in one day
       switch, most of its time); the cards do not move each other, so the results are the same. */
    var rings = [].slice.call(document.querySelectorAll(':is(#radiographers-duty, #radiologists-duty) > .mk-side-card > .mk-sf > .sf-ring'));
    var zs = rings.map(function (r) { return parseFloat(getComputedStyle(r.parentElement.parentElement).zoom) || 1; });
    // the stepper is centred on the creature; on a narrow card it would reach the ring: moved in by as much
    var fats = rings.map(function (r) { return r.parentElement.querySelector('.sf-pl > .sf-fat'); });
    fats.forEach(function (f) { if (f) f.style.removeProperty('margin-right'); });
    var overs = rings.map(function (r, i) { return fats[i] ? fats[i].getBoundingClientRect().right - (r.parentElement.getBoundingClientRect().right - 13 * zs[i]) : 0; });
    fats.forEach(function (f, i) { if (f && overs[i] > 0) f.style.marginRight = (overs[i] / zs[i]).toFixed(1) + 'px'; });
    /* Band: today's hours and the next shift as large as their places let them (the user: on a crowded column the
       card is small, the text came out small with it). The hours reach to the creature, the next shift to the
       stepper; each no taller than its row, and at most 26 / 18px on the screen. Sizes in the card's own px.
       The hours of every card first, then the next shifts (a card's hours may move its stepper). */
    [0, 1].forEach(function (kind) {
      var jobs = [];
      rings.forEach(function (r, i) {
        var L = r.parentElement;
        var t = kind ? [L.querySelector('.sf-rc > .sf-bn'), L.querySelector('.sf-fat .sf-adj button'), 32, 18] : [L.querySelector('.sf-pl > .sf-bh'), L.querySelector('.sf-fig .ps, .sf-fig .sf-spr'), 38, 26];
        if (t[0] && t[1]) jobs.push({ el: t[0], to: t[1], max: t[2], cap: t[3], z: zs[i] });
      });
      jobs.forEach(function (j) {
        if (j.el.dataset.l) say(j.el, j.el.dataset.l);   // the long day again, then fitted
        j.el.style.removeProperty('width');
      });
      var fit = function (j) { var w = j.el.getBoundingClientRect().width, fs = parseFloat(getComputedStyle(j.el).fontSize); return w > 0 && j.room > 0 ? fs * j.room / w * .97 : 0; };
      jobs.forEach(function (j) {
        // its place: from the row's start (the emoji's edge) to the creature or the stepper; the text centred in it
        j.room = j.to.getBoundingClientRect().left - 8 * j.z - j.el.parentElement.getBoundingClientRect().left;
        j.f = fit(j);
      });
      var narrow = jobs.filter(function (j) { return j.f && j.f * j.z < 12 && j.el.dataset.s && j.el.dataset.s !== j.el.textContent; });   // too narrow for "29. nov.": "29.11."
      narrow.forEach(function (j) { say(j.el, j.el.dataset.s); });
      narrow.forEach(function (j) { j.f = fit(j); });
      jobs.forEach(function (j) {
        // never past the stepper: below 12px on the screen only when even the short day needs it (10px at the least)
        if (j.f) j.el.style.fontSize = Math.max(10 / j.z, Math.min(j.max, j.cap / j.z, j.f)).toFixed(1) + 'px';
        if (j.room > 0) j.el.style.width = (j.room / j.z).toFixed(1) + 'px';
      });
    });
    /* The names: as large as each card lets them, and every card's at one size on the screen (the user: a
       radiologist's name came out small beside the radiographers'; then: all of them too small for the room they
       have). Each first name's own fit is measured two ways, the larger kept: in its cell beside the creature (its
       height shared with the surname), or, in Band, on its own line over the creature (the creature stands on the
       stepper, the room above it is the name's). All take the smallest fit among those that reach 17px on the
       screen; a name that cannot reach it keeps its own, the others are not pulled down with it. Sizes set in each
       card's own px (the columns are zoomed differently); surnames alike, a step smaller, always beside the creature. */
    var rg = document.createRange();
    function tw(el) { rg.selectNodeContents(el); return rg.getBoundingClientRect().width; }   // the text's own width on the screen
    var ids = [].map.call(document.querySelectorAll(':is(#radiographers-duty, #radiologists-duty) > .mk-side-card > .mk-sf .sf-id'), function (e) {
      var cell = e.parentElement.classList.contains('sf-nm') ? e.parentElement : null, L = e.closest('.mk-sf'), band = !!L.querySelector(':scope > .sf-ring');
      var b = e.querySelector('b'), i = e.querySelector('i'), z = parseFloat(getComputedStyle(e.closest('.mk-side-card')).zoom) || 1;
      var room = (cell ? cell.clientWidth - 16 : e.clientWidth) * z, wb = b && tw(b);
      if (!room || !wb) return null;
      var fs = parseFloat(getComputedStyle(b).fontSize) * z, cap = band ? 34 : 23;
      var own = Math.min(room / wb * fs * .97, band ? 86 * z / 1.9 : 99);
      var img = null;   // (a name run on over the creature was tried; centred between the emoji and the creature it stays in its cell)
      if (img) {
        var br = b.getBoundingClientRect(), lr = L.getBoundingClientRect();
        var pk = L.querySelector(':scope > .sf-pick'), end = pk ? pk.getBoundingClientRect().left - 4 * z : lr.right - 18 * z;   // clear of the corner's button
        own = Math.max(own, Math.min((end - br.left) / wb * fs * .97, (img.getBoundingClientRect().top - 3 * z - br.top) / 1.12));
      }
      return { e: e, z: z, own: Math.min(cap, own), room: room, img: img, right: L.getBoundingClientRect().right - 18 * z };
    }).filter(Boolean);
    sizeNames(ids, tw);
    return ids;
  }
  // tw: measure the surnames (after the names are written); without it each x.own2 is known already
  function sizeNames(ids, tw) {
    // all at the smallest fit among those that reach 17px (or, in a small window where few do, the middle one's)
    var ow = ids.map(function (x) { return x.own; }).sort(function (a, b) { return a - b; }), bar = Math.min(17, ow.length ? ow[Math.floor((ow.length - 1) / 2)] : 17);
    var fit = ow.filter(function (v) { return v >= bar; });
    var one = fit.length ? fit[0] : 15;
    ids.forEach(function (x) {
      var f1 = Math.max(11, Math.floor(Math.min(one, x.own) / x.z * 4) / 4);   // quarter px: a resize moves it in small steps, not whole px
      if (x.e.style.getPropertyValue('--sf-fs') !== f1 + 'px') x.e.style.setProperty('--sf-fs', f1 + 'px');
      x.f1 = f1 * x.z;
    });
    if (tw) ids.forEach(function (x) {   // (a pass of its own: all the names' sizes written, then all the surnames measured, one layout)
      // the surname, now that the first name has its size: beside the creature, or on over it while above the picture
      var i = x.e.querySelector('i'), wi = i && tw(i), img = x.img;
      if (!wi) { x.own2 = 99; return; }
      var fs = parseFloat(getComputedStyle(i).fontSize) * x.z;
      x.own2 = x.room / wi * fs * .97;
      if (img) { var ir = i.getBoundingClientRect(); x.own2 = Math.max(x.own2, Math.min((x.right - ir.left) / wi * fs * .97, (img.getBoundingClientRect().top - 2 * x.z - ir.top) / 1.15)); }
    });
    // surnames: the size most of them can take (the middle one's fit), not the longest's: a long surname alone keeps
    // its own smaller fit (the user: all surnames came out small for one long one)
    var o2 = ids.map(function (x) { return x.own2; }).sort(function (a, b) { return a - b; });
    var two = Math.max(12, Math.min(one * .78, o2.length ? o2[Math.floor((o2.length - 1) / 2)] : 99));
    ids.forEach(function (x) {
      var f2 = Math.max(10, Math.floor(Math.min(two, x.own2, x.f1 * .78) / x.z * 4) / 4);   // the surname about three quarters of the name (the user's sketch)
      if (x.e.style.getPropertyValue('--sf-fs2') !== f2 + 'px') x.e.style.setProperty('--sf-fs2', f2 + 'px');
    });
  }
  // a narrower window makes narrower cards, and the brand font may arrive after the first measure
  var fitWait = 0, fitEase = 0;
  function fitSoon() { fitNames(); }
  /* A window being resized: the fit runs at most every 120 ms while it moves (not every frame: the measuring
     loaded the computer), once more when it rests, and the texts glide between the fits (mk-side-faces.css),
     so they follow the window instead of jumping (the user). The ring is CSS: it follows by itself. */
  var cols = function () { return document.querySelectorAll('#radiographers-duty, #radiologists-duty'); };
  var winSize = innerWidth + 'x' + innerHeight;
  function resized() {
    // a column that changed size because its cards changed (a day switch), not the window: the fit alone, with no
    // gliding (that restyled both columns twice) and none at all when the redraw has queued it already
    var size = innerWidth + 'x' + innerHeight;
    if (size === winSize) { fitNames(); return; }
    winSize = size;
    // the texts glide only while the window moves (mk-side-faces.css .sf-resizing): a card drawn anew, after a
    // fatigue press say, takes its sizes at once and does not grow into them
    [].forEach.call(cols(), function (c) { c.classList.add('sf-resizing'); });
    clearTimeout(fitWait);
    fitWait = setTimeout(function () { fitNames(); setTimeout(function () { [].forEach.call(cols(), function (c) { c.classList.remove('sf-resizing'); }); }, 160); }, 130);   // the last word, when the window rests
    if (fitEase) return;
    fitNames();   // later in this same frame, with every other read before any write (js/mk-frame.js)
    fitEase = setTimeout(function () { fitEase = 0; }, 120);
  }
  if (window.ResizeObserver) { var ro = new ResizeObserver(resized); ['radiographers-duty', 'radiologists-duty'].forEach(function (id) { var c = document.getElementById(id); if (c) ro.observe(c); }); }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitSoon);
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.classList && e.target.classList.contains('mk-sf')) { e.preventDefault(); e.target.click(); }
  });

  /* Under the figure: − (green, less tired) and + (red, more tired). Each press moves the person's fatigue by 5
     points (30 at most either way); the correction is saved to their look at once, so everyone sees it, and it
     stays until they change it. A PIN-locked card refuses as it does for the look. */
  /* A press shows on the card's number, as a coffee lands in the curve (calendar.js flyCoffeeToCurve): two rings
     in the press's colour, the number gives a little pop, and a few specks go up (less tired) or fall (more tired).
     Nothing flies there (the user: "numbers flying in from somewhere" is silly). Web Animations only: nothing loops,
     every node removes itself, nothing at all with reduced motion. The card is drawn again just after the press, so
     the number is looked up once the new one is there. */
  function cardOf(worker) {
    return [].find.call(document.querySelectorAll(':is(#radiographers-duty, #radiologists-duty) > .mk-side-card'), function (c) { return c.dataset.worker === worker; });
  }
  function numOf(worker) { var c = cardOf(worker); return c && c.querySelector(':scope > .mk-sf .sf-fat .sf-num'); }
  function speck(css) {
    var el = document.createElement('i');
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText = 'position:fixed;z-index:2147483001;pointer-events:none;' + css;
    document.body.appendChild(el);
    return el;
  }
  function gone(a, el) { a.onfinish = a.oncancel = function () { el.remove(); }; }
  function fly(btn, worker, delta) {
    if (!btn.animate || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    setTimeout(function () { land(numOf(worker), delta < 0 ? '#42d991' : '#ff5c70', delta); }, 160);
    if (window.MinkaEmojiParticles && window.MinkaEmojiParticles.haptic) window.MinkaEmojiParticles.haptic('light');
  }
  function land(num, col, delta) {
    if (!num) return;
    var r = num.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    [0, 130].forEach(function (delay) {
      var ring = speck('left:' + (cx - 20) + 'px;top:' + (cy - 20) + 'px;width:40px;height:40px;border-radius:50%;border:3px solid ' + col);
      gone(ring.animate([{ transform: 'scale(.35)', opacity: 1 }, { transform: 'scale(2.2)', opacity: 0 }], { duration: 620, delay: delay, easing: 'cubic-bezier(.2, .7, .3, 1)', fill: 'backwards' }), ring);
    });
    for (var i = 0; i < 7; i++) {
      var x = (Math.random() - .5) * 70, up = delta < 0, s = 4 + Math.random() * 3;
      var dot = speck('left:' + (cx - s / 2) + 'px;top:' + (cy - s / 2) + 'px;width:' + s + 'px;height:' + s + 'px;border-radius:50%;background:' + col);
      gone(dot.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: 'translate(' + x.toFixed(1) + 'px,' + ((up ? -1 : 1) * (26 + Math.random() * 26)).toFixed(1) + 'px) scale(.4)', opacity: 0 }],
        { duration: 560 + Math.random() * 260, delay: Math.random() * 90, easing: up ? 'cubic-bezier(.2, .7, .3, 1)' : 'cubic-bezier(.5, 0, .9, .6)', fill: 'backwards' }), dot);
    }
    num.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.1)', offset: .35 }, { transform: 'scale(1)' }], { duration: 460, easing: 'ease-out' });   // small: it must not grow over the arrows
  }
  // worker -> ['up' | 'dn', when]: how the figure moves once after the correction that was just made. The card is
  // drawn twice after a press (the look at once, the new number a moment later), so the move is kept for a second.
  var settle = {};
  function adjust(d) {
    var tip = ' Paliek, līdz to maini; redz visi.';
    // data-d: where the shown number goes. With the energy shown, down is "more tired" (the person's correction
    // to the fatigue, d.adj, goes up by 5) and up is "less tired"; with the fatigue shown it is the other way round
    // A press that cannot move the shown number is not offered: the fatigue is capped at 100 before the caffeine is
    // taken off (so at the top "more tired" changed nothing: the user's "with coffee ↓ does not lower the energy"),
    // and at 0 "less tired" changed nothing either.
    var cf = d.cf && +d.cf.pts || 0, noMore = d.adj >= 30 || (+d.score || 0) + cf >= 100, noLess = d.adj <= -30 || (+d.score || 0) <= 0;
    if (!EN()) return '<div class="sf-adj"><button type="button" data-d="-5" aria-label="Mazāks nogurums" title="Jūtos mazāk noguris: −5.' + tip + '"' + (noLess ? ' disabled' : '') + '>↓</button>'
      + '<button type="button" data-d="5" aria-label="Lielāks nogurums" title="Jūtos vairāk noguris: +5.' + tip + '"' + (noMore ? ' disabled' : '') + '>↑</button></div>';
    return '<div class="sf-adj"><button type="button" data-d="-5" aria-label="Mazāk enerģijas" title="Jūtos vairāk noguris: enerģija −5.' + tip + '"' + (noMore ? ' disabled' : '') + '>↓</button>'
      + '<button type="button" data-d="5" aria-label="Vairāk enerģijas" title="Jūtos mazāk noguris: enerģija +5.' + tip + '"' + (noLess ? ' disabled' : '') + '>↑</button></div>';
  }
  /* A drink (calendar.js playCoffeeAddedEffect). The latest drink is in the creature's paw for as long as its
     caffeine works (pet() above). When it is added, the creature takes a sip (drinkIt) and answers in the drink's own way. sip (every coffee): it leans back, content; buzz (the energy drinks): it
     shivers and hops; fizz (Brite): a squash and a bounce; flex (Kong Strong): it swells with strength.
     One movement of under a second, carried over a redrawn card like a correction's (settle). Nothing with reduced
     motion, and nothing moves between drinks. */
  var DRINK = { monster: 'buzz', monsterultra: 'buzz', redbull: 'buzz', dynamit: 'buzz', brite: 'fizz', kongstrong: 'flex' };
  var MOVES = ['sip', 'buzz', 'fizz', 'flex', 'up', 'dn'];
  /* The sip: the drink comes to its paw, the creature lifts it to its mouth and drinks, and is left holding it.
     Three pictures of the creature (as it was, sipping, holding) and the drink's own picture moved over them, once,
     about two seconds, then the drink's answer (react). Only transform and opacity move, through Web Animations: the
     browser makes a layer for this one card while it plays and lets it go after; nothing is left running. The two
     pictures it changes to are decoded before it starts, so no frame is empty; if one cannot be had, the card just
     shows the creature holding the drink. While it plays the card is not redrawn (paint waits for it).
     The moves were drawn for a creature 184 px wide (the user's own page of them) and are scaled to this one. */
  function drinkIt(card, fig, source, how) {
    var d = read(card), k = petKind(d), layer = fig.closest('.mk-sf'), ps = fig.querySelector('.ps'), pi = ps && ps.querySelector('.pi'), pd = ps && ps.querySelector('.pd');
    if (layer && layer.__sip) { layer.__sip = 2; return true; }
    if (!pi || !pd || !layer || !held(d, k) || !ps.animate || !window.Promise) return false;
    var after = pi.getAttribute('src'), before = petSrc(k, { level: d.level, score: d.score, who: d.who }), sipping = 'assets/butnes/' + k + '-sip-low' + ART;
    var u = ps.offsetWidth / 184;
    var at = function (x, y, s, r, o, off) { var f = { transform: 'translate(' + (x * u).toFixed(1) + 'px,' + (y * u).toFixed(1) + 'px) scale(' + s + ') rotate(' + r + 'deg)' }; if (o != null) f.opacity = o; if (off != null) f.offset = off; return f; };
    var body = function (sx, sy, y, off) { var f = { transform: 'translateY(' + (y * u).toFixed(1) + 'px) scale(' + sx + ',' + sy + ')' }; if (off != null) f.offset = off; return f; };
    var ended = false;
    function end(played) {
      if (ended) return;
      ended = true;
      pd.style.opacity = '';
      if (pi.isConnected) pi.src = after;
      var again = layer.__sip === 2;
      layer.__sip = 0;
      if (again && card.isConnected) { paint(card); fitNames(); }
      else if (played && fig.isConnected) react(card, fig, how);
    }
    layer.__sip = 1;
    pd.style.opacity = '0';   // not in its paw yet
    pi.src = before;
    Promise.all([before, sipping].map(function (src) { var im = new Image(); im.src = src; return im.decode ? im.decode() : new Promise(function (ok, no) { im.onload = ok; im.onerror = no; }); })).then(function () {
      if (!fig.isConnected) return end(false);
      pd.style.opacity = '';
      ps.animate([body(1, 1, 0), body(1.06, .94, 0, .45), body(.98, 1.03, 0)], { duration: 420, easing: 'ease-out' });
      var reach = pd.animate([at(26, 28, .2, 18, 0), at(14, 4, 1.08, -6, 1, .65), at(10, 6, 1, 0, 1)], { duration: 420, easing: 'cubic-bezier(.22, 1.2, .36, 1)', fill: 'forwards' });
      reach.oncancel = function () { end(false); };
      reach.onfinish = function () {
        reach.oncancel = null;
        if (!fig.isConnected) return end(false);
        pi.src = sipping;
        ps.animate([body(1, 1, 0), body(.95, 1.06, -4, .28), body(1.09, .91, 5, .58), body(.96, 1.05, -3, .8), body(1, 1, 0)], { duration: 1120, easing: 'ease-in-out' });
        var lift = pd.animate([at(10, 6, 1, 0), at(-80, 18, 1.12, -26, null, .32), at(-84, 15, 1.14, -42, null, .62), at(-72, 16, 1.08, -20, null, .82), at(0, 0, 1, 0)], { duration: 1120, easing: 'cubic-bezier(.35, 0, .25, 1)' });   // (from the raised paw at the body's side across to the mouth: the paw is higher than the mouth now)
        lift.onfinish = lift.oncancel = function () { pd.getAnimations().forEach(function (a) { a.cancel(); }); end(true); };
      };
    }).catch(function () { end(false); });
    return true;
  }
  // the drink's answer: the creature's own short move for that drink, and the line round it
  function react(card, fig, how) {
    settle[card.dataset.worker || ''] = [how, performance.now()];
    MOVES.forEach(function (c) { fig.classList.remove(c); });
    void fig.offsetWidth;   // the same move twice in a row starts again
    fig.style.setProperty('--sf-late', '0ms');
    fig.classList.add(how);
    swoosh(fig, card);
  }
  /* The drink's moment, as in the user's own picture of it: one thin line sweeps round the creature low down, in
     front of it, and two small four-pointed stars come and go at its sides. Drawn once over the figure (not over the
     name or the numbers), in the fatigue's colour lightened; no blur, no glow; the node removes itself. (Specks rising
     by the mouth, and a spring with a ring round the drink, were tried before and turned down.) */
  function swoosh(fig, card) {
    var r = fig.getBoundingClientRect(), col = getComputedStyle(card).getPropertyValue('--mk-side-fat-color').trim() || '#fff';
    var el = speck('left:' + (r.left - r.width * .08) + 'px;top:' + (r.top - r.height * .04) + 'px;width:' + r.width * 1.16 + 'px;height:' + r.height * 1.08 + 'px');
    el.innerHTML = '<svg viewBox="0 0 116 100" width="100%" height="100%" style="display:block;overflow:visible" fill="none" stroke-linecap="round">'
      + '<path d="M9 50C12 80 100 88 108 54" stroke="color-mix(in srgb, ' + col + ' 45%, #fff)" stroke-width="2.6" pathLength="100" stroke-dasharray="34 100" stroke-dashoffset="34"/>'
      + '<path d="M15 12l2.4 6 6 2.4-6 2.4-2.4 6-2.4-6-6-2.4 6-2.4z" fill="#fff" style="transform-box:fill-box;transform-origin:50% 50%"/>'
      + '<path d="M101 24l1.7 4.3 4.3 1.7-4.3 1.7-1.7 4.3-1.7-4.3-4.3-1.7 4.3-1.7z" fill="#fff" style="transform-box:fill-box;transform-origin:50% 50%"/></svg>';
    var k = el.firstChild.children, star = [{ transform: 'scale(0) rotate(-40deg)', opacity: 0 }, { transform: 'scale(1) rotate(0deg)', opacity: 1, offset: .45 }, { transform: 'scale(0) rotate(40deg)', opacity: 0 }];
    // a short stroke runs the length of the line, left to right, and thins out at its end
    k[0].animate([{ strokeDashoffset: 34, opacity: 1 }, { strokeDashoffset: -66, opacity: 1, offset: .8 }, { strokeDashoffset: -100, opacity: 0 }], { duration: 620, easing: 'cubic-bezier(.3, .1, .3, 1)', fill: 'both' });
    k[1].animate(star, { duration: 520, delay: 140, easing: 'ease-out', fill: 'both' });
    gone(k[2].animate(star, { duration: 520, delay: 320, easing: 'ease-out', fill: 'both' }), el);
  }
  window.__minkaSideFaceDrink = function (card, source) {
    var layer = card && card.querySelector(':scope > .mk-sf'), fig = layer && layer.querySelector('.sf-pet, .sf-spr');
    // with reduced motion nothing plays: the card already shows the creature holding the drink
    if (!fig || !fig.animate || document.documentElement.dataset.motion === 'reduced' || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    var how = DRINK[source] || 'sip';
    if (!drinkIt(card, fig, source, how)) react(card, fig, how);
  };
  function withPin(worker, change) { var L = window.MinkaCardLock; if (L && L.withPin) L.withPin(worker, change); else change(); }
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('.mk-sf .sf-adj button'), card = b && b.closest('.mk-side-card');
    if (!card) { if (e.target && e.target.closest && e.target.closest('.mk-sf .sf-fat')) { e.preventDefault(); e.stopPropagation(); } return; }   // the stepper's number and gaps: its own, not the card's window
    e.preventDefault(); e.stopPropagation();   // not the card's own press (the person's window)
    if (b.disabled || !window.mkPatchWorkerSkin) return;
    var step = EN() ? -(+b.dataset.d) : +b.dataset.d;   // with the energy shown the button's number is the energy's; the correction is kept as fatigue
    var worker = card.dataset.worker || '';
    withPin(worker, function () { correct(b, worker, step); });
  }, true);
  function correct(b, worker, step) {
    var live = b.isConnected, n = Math.max(-30, Math.min(30, manual(worker) + step));   // live: the day may be drawn again while the PIN is asked
    settle[worker] = [step > 0 ? 'dn' : 'up', performance.now()];
    // the points change, the minute of the first press stays: the whole time since then carries the person's judgement
    var was = /^-?\d{1,2},(\d{7,9})$/.exec(((window.mkGetWorkerSkin && window.mkGetWorkerSkin(worker)) || {}).fa || '');
    // a run of presses is one save: the store takes one write a second and refused the quick second one
    window.mkPatchWorkerSkin(worker, { fa: n ? n + ',' + (was ? was[1] : Math.floor(Date.now() / 60000)) : null }, 600);
    if (live) fly(b, worker, step);
  }

  /* The picker: the faces by name beside the card; a press puts the face on the card at once and saves it to
     the person's look (everyone sees it; a PIN-locked card refuses as it does for the look). With Dzīvnieks
     chosen, the pets open beside the list: their groups, twelve pictures a page (no scrolling), a press takes one. */
  var ICON = {
    b: '<path d="M10 23C10 10 16 4 22 4s12 6 12 19c0 3-24 3-24 0Z" fill="none" stroke-width="2.4"/><circle cx="18" cy="14" r="1.6" stroke="none" fill="currentColor"/><circle cx="26" cy="14" r="1.6" stroke="none" fill="currentColor"/>',
    p: '<path d="M11 23V11l-1-7 6 4h12l6-4-1 7v12Z" fill="none" stroke-width="2.4"/><circle cx="18" cy="15" r="1.6" stroke="none" fill="currentColor"/><circle cx="26" cy="15" r="1.6" stroke="none" fill="currentColor"/>',
    e: '<circle cx="22" cy="13" r="10.6" fill="none" stroke-width="2.4"/><circle cx="18" cy="10.5" r="1.6" stroke="none" fill="currentColor"/><circle cx="26" cy="10.5" r="1.6" stroke="none" fill="currentColor"/><path d="M17 15.5c2.6 3.2 7.4 3.2 10 0" fill="none" stroke-width="2.2"/>'
  };
  // which of the picker's entries a card wears
  function faceOf(card) { return card.dataset.sf === 'p' ? 'p' : petKind(read(card)) === 'emoji' ? 'e' : 'b'; }
  var PAGE = 12, pick = null;
  function place() {
    var el = pick.el, r = pick.card.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight, left = r.left > innerWidth / 2 ? r.left - w - 10 : r.right + 10;
    el.style.left = Math.max(8, Math.min(innerWidth - w - 8, left)) + 'px';
    el.style.top = Math.max(8, Math.min(innerHeight - h - 8, r.top)) + 'px';
  }
  function petPanel() {
    if (!pick) return;
    var box = pick.el.querySelector('.sfp-pets'), card = pick.card, on = (card.dataset.sf || 'b') === 'p';
    if (faceOf(card) === 'e') {   // nothing to choose: the face is the energy's; four of the twenty, to show it
      box.hidden = false;
      box.innerHTML = '<div class="sfp-grid sfp-kinds">' + [95, 75, 40, 10].map(function (e) {
        return '<span><img src="' + window.MkOutline.energyFace(e) + '" alt="" draggable="false"></span>';
      }).join('') + '</div><div class="sfp-nav"><span>Seja mainās pēc enerģijas</span></div>';
      place();
      return;
    }
    if (card.dataset.sf === 'b') {
      var d = read(card), mine = petKind(d);
      box.hidden = false;
      box.innerHTML = '<div class="sfp-grid sfp-kinds">' + KINDS.filter(function (k) { return k !== 'emoji'; }).map(function (k) {
        return '<button type="button" data-kind="' + k + '" aria-pressed="' + (k === mine) + '" title="' + KIND_NAMES[k] + '"><img src="' + petSrc(k, { level: d.level, score: d.score, who: d.who }) + '" alt="' + KIND_NAMES[k] + '" draggable="false"></button>';
      }).join('') + '</div>';
      place();
      return;
    }
    if (on) loadPets();
    box.hidden = !on || !pets || !pets.length;
    if (box.hidden) { place(); return; }
    var cur = pets[petIndex(card)];
    if (pick.group == null) { pick.group = cur.g; pick.page = Math.floor(pets.filter(function (x) { return x.g === cur.g; }).indexOf(cur) / PAGE); }
    var list = pets.filter(function (x) { return x.g === pick.group; }), pages = Math.max(1, Math.ceil(list.length / PAGE));
    pick.page = Math.max(0, Math.min(pages - 1, pick.page));
    box.innerHTML = '<div class="sfp-tabs">' + groups.map(function (t, i) { return '<button type="button" data-group="' + i + '" aria-pressed="' + (i === pick.group) + '">' + esc(t) + '</button>'; }).join('') + '</div>'
      + '<div class="sfp-grid">' + list.slice(pick.page * PAGE, pick.page * PAGE + PAGE).map(function (x) {
        return '<button type="button" data-pet="' + x.id + '" aria-pressed="' + (x === cur) + '" title="' + esc(x.name) + '"><img src="' + esc(x.dir) + 'poster.webp" alt="' + esc(x.name) + '" loading="lazy" decoding="async" draggable="false"></button>';
      }).join('') + '</div>'
      + '<div class="sfp-nav"><button type="button" data-page="-1" aria-label="Iepriekšējā lapa"' + (pick.page ? '' : ' disabled') + '>‹</button><span>' + esc(cur.name) + '</span><button type="button" data-page="1" aria-label="Nākamā lapa"' + (pick.page < pages - 1 ? '' : ' disabled') + '>›</button></div>';
    place();
  }
  function close() {
    if (!pick) return;
    pick.el.remove(); pick = null;
    document.removeEventListener('pointerdown', outside, true);
    document.removeEventListener('keydown', onKey, true);
  }
  function outside(e) { if (pick && !pick.el.contains(e.target) && !(e.target.closest && e.target.closest('.mk-side-plus, .sf-pick'))) close(); }
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest && e.target.closest('.mk-sf .sf-pick'), card = b && b.closest('.mk-side-card');
    if (!card) return;
    e.preventDefault(); e.stopPropagation();   // not the card's own press (the person's window)
    open(card);
  }, true);
  function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
  function open(card) {
    var worker = card.dataset.worker || '';
    if (pick && pick.worker === worker) { close(); return; }
    close();
    var el = document.createElement('div'), cur = faceOf(card);
    el.id = 'mkSfPick'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Kartītes skats');
    el.innerHTML = '<div class="sfp-faces">' + FACES.map(function (f) {
      return '<button type="button" data-f="' + f[0] + '" aria-pressed="' + (f[0] === cur) + '"><svg viewBox="0 0 44 26" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICON[f[0]] + '</svg>' + f[1] + '</button>';
    }).join('') + '</div><div class="sfp-pets" hidden></div>';
    document.body.appendChild(el);
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b || !window.mkPatchWorkerSkin) return;
      if (b.dataset.f) {
        // "k" is kept (not removed), so going back to the classic face reaches the other devices too; the pet stays the chosen one
        // the chosen pet or kind goes along only to the face it belongs to
        // the chosen pet or kind goes along to the face it belongs to, also after a look at another face
        if (card.dataset.sfp && card.dataset.sfp !== 'emoji') pick.own[card.dataset.sf] = card.dataset.sfp;
        var f = b.dataset.f, own = pick.own[f];
        // Nogurumiņš for someone whose lot is the emoji: the creature they had before the emoji came
        if (f === 'b' && !own && kindOf(worker) === 'emoji') own = LOT[nameHash(worker) % LOT.length];
        window.mkPatchWorkerSkin(worker, { sf: f === 'e' ? 'b-emoji' : own ? f + '-' + own : f });
        [].forEach.call(el.querySelectorAll('button[data-f]'), function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      } else if (b.dataset.pet) window.mkPatchWorkerSkin(worker, { sf: 'p-' + b.dataset.pet });
      else if (b.dataset.kind) window.mkPatchWorkerSkin(worker, { sf: 'b-' + b.dataset.kind });
      else if (b.dataset.group) { pick.group = +b.dataset.group; pick.page = 0; }
      else if (b.dataset.page) pick.page += +b.dataset.page;
      petPanel();
    });
    pick = { el: el, worker: worker, card: card, group: null, page: 0, own: {} };
    petPanel();
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', onKey, true);
    (el.querySelector('[aria-pressed="true"]') || el.querySelector('button')).focus();
  }

  window.addEventListener('mk-energy-view', sync);   // the switch: energy or fatigue
  window.MkSideFaces = { sync: sync, open: function (card) { withPin(card.dataset.worker || '', function () { if (card.isConnected) open(card); }); }, close: close, faces: FACES };
})();
