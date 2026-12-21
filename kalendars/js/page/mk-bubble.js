/* Saldumu Burbuļi - 120 kampaņas līmeņi un atpūtas režīms */
(function () {
  'use strict';

  var ART = new URL('assets/bubble/', location.href).href;
  var BUB_CSS = 'css/page/mk-bubble.css?v=20261222kit1';
  var LEVELS_URL = ART + 'levels.json?v=2';
  function ensureCss() {
    if (document.querySelector('link[data-mk-bub-css]')) return;
    var ln = document.createElement('link');
    ln.rel = 'stylesheet';
    ln.href = BUB_CSS;
    ln.setAttribute('data-mk-bub-css', '1');
    document.head.appendChild(ln);
  }

  var PROG_KEY = 'minka_bubble_progress_v1';
  var BOARD_KEY = 'minka_bubble_board_v1';
  var MUTE_KEY = 'minkaBubbleMutedV1';

  var MAX_ROWS = 36;
  var SPEED = 1180;
  var MIN_ANG = -83 * Math.PI / 180;
  var MAX_ANG = 83 * Math.PI / 180;
  var HIT_RAD = 1.62;
  var COLORS = ['red', 'green', 'blue', 'yellow', 'pink', 'purple'];
  var COL_LV = {
    red: 'sarkanos', green: 'zaļos', blue: 'zilos',
    yellow: 'dzeltenos', pink: 'rozā', purple: 'violetos'
  };
  var COL_HEX = {
    red: '#FF3B4E', green: '#38D44E', blue: '#2AA2FF',
    yellow: '#FFD028', pink: '#FF5AA8', purple: '#A84BFF',
    star: '#FFE058', bomb: '#6B3418', stripe: '#FF8A24', mint: '#FF4F64', caramel: '#F4AE38', ice: '#8EE4FF',
    rocket: '#FFD648', key: '#FFE26A', timer: '#78F0FF', vortex: '#6A3820', spiky: '#C87228', rock: '#988272',
    banana: '#FFE048', bunch: '#FFB824'
  };
  var BOSS_BEHAVIOR = {
    scaleMultiplier: 1.3,
    laughCooldownMs: 22000,
    laughDurationMs: 700,
    addBubbleEveryNShots: 3,
    addBubbleCountMin: 2,
    addBubbleCountMax: 3,
    delayAttackOnComboSize: 8,
    disableAttackBelowShots: 3,
    safeBottomRows: 3
  };
  var CHAPTERS = [
    { id: 1, from: 1,  to: 10, bossLv: 10, miniLvs: [5],      bossKey: 'espresso', name: 'Espreso Milzis',    acc: 'Espreso Milzi',     fem: false, zone: 'Vafeļu Priekšpilsēta',          img: 'boss-espresso', maxHp: 16000, ability: 'rock',  intro: 'Espreso Milzis ir nobloķējis Vafeļu vārtus!' },
    { id: 2, from: 11, to: 25, bossLv: 25, miniLvs: [15, 20], bossKey: 'jelly',    name: 'Želejas Karaliene', acc: 'Želejas Karalieni', fem: true,  zone: 'Želejas rifs',                 img: 'boss-jelly',    maxHp: 22000, ability: 'jelly', intro: 'Želejas Karaliene ieslēdz Mošķīšus savā želejā!' },
    { id: 3, from: 26, to: 40, bossLv: 40, miniLvs: [30, 35], bossKey: 'dragon',   name: 'Karameļu Pūķēns',   acc: 'Karameļu Pūķēnu',   fem: false, zone: 'Karameļu Krāteri',              img: 'boss-dragon',   maxHp: 28000, ability: 'fire',  intro: 'Karameļu Pūķēns sargā zelta saldumu kalnu!' },
    { id: 4, from: 41, to: 50, bossLv: 50, miniLvs: [45],     bossKey: 'ice',      name: 'Ledus Karalis',     acc: 'Ledus Karali',      fem: false, zone: 'Piparmētru Virsotnes',          img: 'boss-ice',      maxHp: 34000, ability: 'chain', intro: 'Ledus Karalis grib iesaldēt visu karalisti!' },
    { id: 5, from: 51, to: 60, bossLv: 60, miniLvs: [55],     bossKey: 'kong',     name: 'Kong Strong',       acc: 'Kong Strong',       fem: false, zone: 'Šokolādes un Banānu Cietoksnis', img: 'boss-kong',    maxHp: 42000, ability: 'kong',  intro: 'Kong Strong ir nolaupījis pēdējos 6 Mošķīšus!' }
  ];
  var MINI_BOSSES = {
    1: { key: 'mini-waffle',  name: 'Vafeļu Kapteinis',   acc: 'Vafeļu Kapteini',   fem: false, img: 'mini-waffle',  maxHp: 8500,  ability: 'toss',   laughKey: 'espresso' },
    2: { key: 'mini-jelly',   name: 'Želejas Bruņinieks', acc: 'Želejas Bruņinieku', fem: false, img: 'mini-jelly',   maxHp: 11000, ability: 'jelly',  laughKey: 'jelly' },
    3: { key: 'mini-caramel', name: 'Karameļu Pūķītis',   acc: 'Karameļu Pūķīti',   fem: false, img: 'mini-caramel', maxHp: 13000, ability: 'fire',   laughKey: 'dragon' },
    4: { key: 'mini-mint',    name: 'Piparmētru Sargs',   acc: 'Piparmētru Sargu',  fem: false, img: 'mini-mint',    maxHp: 15000, ability: 'chain',  laughKey: 'ice' },
    5: { key: 'mini-banana',  name: 'Banānu Komandieris', acc: 'Banānu Komandieri', fem: false, img: 'mini-banana',  maxHp: 17000, ability: 'banana', laughKey: 'kong' }
  };
  function chapterOf(lvId) {
    var n = Math.max(1, lvId || 1);
    for (var i = 0; i < CHAPTERS.length; i++) if (n >= CHAPTERS[i].from && n <= CHAPTERS[i].to) return CHAPTERS[i];
    return CHAPTERS[Math.floor((n - 61) / 10) % CHAPTERS.length] || CHAPTERS[0];
  }
  function miniBossOf(lvId) {
    var ch = chapterOf(lvId);
    if (ch.miniLvs && ch.miniLvs.indexOf(lvId) >= 0) return MINI_BOSSES[ch.id] || null;
    return null;
  }

  // Candy sounds. Bake short mono samples lazily, then reuse one buffer per timbre.
  var Sound = (function () {
    var ctx, bus, muted = false, bank = Object.create(null), voices = new Set();
    var last = {}, run = 0, lastPop = -1, lastDrop = -1, popping = 0;
    var scale = [0,2,4,7,9,12,14,16,19];
    try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (_e) {}
    function ac() {
      if (muted || document.hidden) return;
      if (!ctx) {
        var C = window.AudioContext || window.webkitAudioContext;
        if (!C) return;
        try {
          ctx = new C();
          bus = ctx.createGain();
          bus.gain.value = .54;
          bus.connect(ctx.destination);
        } catch (_e) { ctx=null; return; }
      }
      if (ctx.state === 'suspended') ctx.resume().catch(function(){});
      return ctx;
    }
    function make(key) {
      var hz = 24000, dur = {water:.27,glass:.31,fruit:.18,tick:.09, launch:.205, wall:.135, swap:.19, jelly:.165, pearl:.24,
        chime:.46, frost:.34, boom:.47, fire:.4, row:.35, stick:.115}[key];
      var buf = ctx.createBuffer(1,Math.ceil(hz*dur),hz), data = buf.getChannelData(0);
      // A soft attack, a pitch sweep and a short decay. Noise is filtered at bake time.
      function part(at,len,from,to,amp,decay,noise) {
        var start=Math.floor(at*hz), count=Math.min(data.length-start,Math.floor(len*hz));
        var phase=0, lp=0, prev=0;
        for (var i=0;i<count;i++) {
          var u=i/count, env=Math.min(1,i/55)*Math.exp(-decay*u)*Math.min(1,(count-i)/150);
          var freq=to+(from-to)*(1-u)*(1-u), v;
          if (noise) {
            var n=Math.random()*2-1;
            lp+=Math.min(.96,freq*5.7/hz)*(n-lp);
            v=noise===2?lp-prev:lp; prev=lp;
          } else {
            phase+=freq*6.2831853/hz;
            v=Math.sin(phase);
          }
          data[start+i]+=amp*env*v;
        }
      }
      switch (key) {
        case 'tick': part(0,.08,870,580,.27,5); part(0,.038,2400,920,.14,5,2); break;
        case 'launch':
          part(0,.105,235,85,.42,4); part(.008,.165,300,1080,.24,4.6);
          part(.01,.19,2800,320,.24,3,1); break;
        case 'wall': part(0,.11,1320,770,.27,5); part(.012,.12,760,1160,.15,4); break;
        case 'swap': part(0,.1,860,415,.24,3);part(.062,.12,420,890,.23,4); break;
        case 'water':
          part(0,.135,190,745,.37,4); part(.047,.19,372,954,.21,5);
          part(.01,.17,720,240,.12,4,1); break;
        case 'glass':
          part(0,.30,676,659.26,.28,4.2); part(.001,.17,1707,1700,.067,5);
          part(.003,.12,2660,2656,.03,6); break;
        case 'fruit':
          part(0,.072,482,152,.38,4); part(.009,.16,296,392,.24,4.3);
          part(0,.051,2200,640,.15,5,2); break;
        case 'jelly':
          part(0,.085,215,770,.42,3.8); part(.009,.15,504,523.25,.25,4.6);
          part(0,.06,1900,650,.11,6,2); break;
        case 'stick': part(0,.095,430,210,.29,5);part(.008,.085,170,155,.18,4);break;
        case 'pearl': part(0,.225,670,659,.25,5.5);part(.002,.155,1380,1331,.09,6); break;
        case 'chime':
          part(0,.45,524,523.25,.34,4.3);part(0,.29,1048,1046.5,.13,5.5);
          part(.005,.145,1594,1591,.066,5);part(.054,.37,522,523,.09,4);break;
        case 'frost':
          part(0,.11,3900,670,.38,5,2);
          [1770,2553,1305,2140].forEach(function(f,j){part(j*.031,.23,f*1.04,f,.15,5.2);});break;
        case 'boom':
          part(0,.42,156,46,.57,4.5);part(0,.29,2950,138,.46,4,1);
          part(.032,.38,247,66,.21,5);break;
        case 'fire':
          part(0,.37,160,590,.19,4);part(0,.38,780,4250,.42,3,1);
          part(.038,.34,2450,160,.25,2.4,1);break;
        case 'row': part(0,.19,270,95,.29,4);part(.115,.23,184,81,.32,4);break;
      }
      return buf;
    }
    function play(key,semi,level,delay,rare) {
      if (!ac() || voices.size>=12 || (!rare && voices.size>=8)) return;
      var src=ctx.createBufferSource(), gain=ctx.createGain();
      src.buffer=bank[key] || (bank[key]=make(key));
      src.playbackRate.value=Math.pow(2,semi/12);
      gain.gain.value=level;
      src.connect(gain);gain.connect(bus);
      voices.add(src);
      src.onended=function(){ voices.delete(src);src.disconnect();gain.disconnect(); };
      src.start(ctx.currentTime+(delay||0));
    }
    function once(key,ms,semi,level) {
      if(!ac()) return;
      var t=ctx.currentTime;
      if (last[key]!=null && t-last[key]<ms*.001) return;
      last[key]=t;play(key,semi,level,0,true);
    }
    function motif(notes,gap,level) {
      notes.forEach(function(n,i){play('chime',n,level,i*gap,true);});
    }
    function stop() {
      voices.forEach(function(s){try{s.stop();}catch(_e){}});
      voices.clear();last={};lastPop=lastDrop=-1;
    }
    return {
      isMuted:function(){return muted;},
      toggle:function(){
        muted=!muted;
        try {localStorage.setItem(MUTE_KEY,muted?'1':'0');} catch(_e){}
        if(muted) stop(); else once('pearl',30,0,.8);
        return muted;
      },
      close:function(){
        stop();
        if(ctx){ctx.close().catch(function(){});ctx=null;bus=null;bank=Object.create(null);}
      },
      playClick:function(){once('tick',35,0,.72);},
      playShoot:function(){once('launch',32,Math.random()*.9-.45,.85);},
      playBounce:function(){once('wall',48,Math.random()*1.5,.73);},
      playStick:function(){once('stick',40,0,.8);},
      playSwap:function(){once('swap',50,0,.95);},
      playPop:function(idx,color,reef){
        if(!ac())return;
        var t=ctx.currentTime;
        if(t-lastPop>.055) {popping=0;run=0;lastPop=t;}
        if(popping>=5)return;
        var n=Math.min(8,Math.max(run,idx||0));
        var voice = reef ? 'water' : color==='blue'||color==='purple' ? 'glass'
          : color==='red'||color==='green' ? 'fruit' : 'jelly';
        var pitch = color==='purple'||color==='red'||color==='pink' ? -3 : 0;
        play(voice,scale[n]+pitch,.86-popping*.09,popping*.034);
        popping++;run=Math.min(8,n+1);
      },
      playDrop:function(idx){
        if(!ac() || ctx.currentTime-lastDrop<.038)return;
        lastDrop=ctx.currentTime;play('pearl',scale[(idx||0)%5],.65);
      },
      playIce:function(){once('frost',90,0,.79);},
      playBomb:function(){once('boom',90,0,.97);},
      playFlame:function(){once('fire',100,0,.94);},
      playDropRow:function(){once('row',140,0,.92);},
      playRelay:function(){
        if (!ac() || (last.relay!=null && ctx.currentTime-last.relay<.25)) return;
        last.relay=ctx.currentTime;
        play('chime',5,.42,0,true); play('pearl',12,.35,.075);
      },
      playRescue:function(){if(!ac() || (last.rescue!=null && ctx.currentTime-last.rescue<.26))return;
        last.rescue=ctx.currentTime;motif([4,7,12],.073,.65);},
      playWin:function(){stop();motif([-5,0,4,7,14,12],.092,.84);play('chime',0,.52,.46,true);},
      playLose:function(){stop();motif([4,2,-3,-5],.125,.64);},
      playBossLaugh:function(bossKey){
        // Low, rhythmic, tasteful Web Audio boss chuckle (0.65-0.85s, never high cartoon spam)
        if(!ac()) return;
        var k = bossKey || 'espresso';
        if (k === 'ice') {
          play('frost', -6, .52, 0, true); play('frost', -9, .46, .18, true); play('frost', -12, .42, .36, true);
        } else if (k === 'jelly') {
          play('jelly', -5, .64, 0, true); play('jelly', -2, .60, .17, true); play('jelly', -7, .54, .34, true);
        } else if (k === 'dragon') {
          play('fire', -8, .56, 0, true); play('row', -4, .58, .16, true); play('row', -7, .52, .34, true);
        } else {
          // Kong Strong & Espresso Giant: deep resonant rhythmic bass "hoh-hoh-hoh"
          play('row', -5, .72, 0, true); play('row', -8, .68, .19, true); play('row', -11, .64, .38, true);
          play('boom', -7, .42, .05, true);
        }
      },
      playThunder:function(){
        if(!ac()) return;
        play('boom', -9, .62, 0, true);
        play('row', -12, .56, .16, true);
        play('row', -15, .42, .38, true);
      },
      playWeatherAmb:function(kind){
        if(!ac()) return;
        if (kind === 'rain') { play('fire', 7, .16, 0, true); }
        else if (kind === 'snow') { play('frost', 5, .24, 0, true); }
        else if (kind === 'wind') { play('launch', -6, .28, 0, true); }
      }
    };
  })();

  /* ── Player Roster & Name-Based Leaderboard Helpers (mirrors Konfekšu pasaule) ── */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function niceName(n) {
    n = String(n || '').trim();
    return n === n.toLocaleUpperCase('lv')
      ? n.toLocaleLowerCase('lv').replace(/(^|[\s-])(\S)/g, function (_m, a, b) { return a + b.toLocaleUpperCase('lv'); })
      : n;
  }
  function animalsList() {
    try { return (window.MinkaAnimals || (window.parent && window.parent.MinkaAnimals))() || []; } catch (_e) { return []; }
  }
  function myAnimal() {
    try { return (window.MinkaMyAnimal || (window.parent && window.parent.MinkaMyAnimal))() || ''; } catch (_e) { return ''; }
  }
  function shortName(n) {
    var t = String(n || '').replace(/^Anonīm(ā|ais) /, '').trim();
    if (!t) return '?';
    var f = t.split(/\s+/)[0];
    return f.charAt(0).toLocaleUpperCase('lv') + f.slice(1);
  }
  function initials(n) {
    var p = String(n || '?').trim().split(/\s+/);
    return ((p[0] || '?').charAt(0) + (p[1] ? p[1].charAt(0) : '')).toUpperCase();
  }
  function findRawName(name) {
    if (!name) return '';
    try {
      var d = (window.__minkaGetDutyRosterForDate && window.__minkaGetDutyRosterForDate()) || [];
      for (var j = 0; j < d.length; j++) if (d[j] && niceName(d[j].name) === name) return d[j].name;
    } catch (_e) {}
    try {
      var aw = window.__minkaGetAllWorkers && window.__minkaGetAllWorkers();
      var all = aw ? (aw.rg || []).concat(aw.rd || []) : [];
      for (var i = 0; i < all.length; i++) if (niceName(all[i]) === name) return all[i];
    } catch (_e) {}
    return name;
  }
  function renderEmojiVal(e, fallbackName) {
    var E3 = window.MinkaEmoji3D, id = null;
    try { id = e && E3 && E3.decode ? E3.decode(e) : null; } catch (_e) {}
    if (id) return '<img alt="" draggable="false" src="' + esc(new URL(E3.url(id, 128), location.href).href) + '">';
    if (e && E3 && E3.html) {
      try { var h = E3.html(e); if (h) return h; } catch (_e) {}
    }
    var clean = String(e || '').replace(/\uDB40[\uDC00-\uDC7F]/g, '').trim();
    return esc(clean || initials(fallbackName));
  }
  function faceHtml(name, rawHint) {
    if (!name) return '?';
    var an = animalsList().filter(function (x) { return x.name === name; })[0];
    if (an) return esc(an.emoji);
    var raw = rawHint || findRawName(name);
    var e = '';
    try { e = (window.MinkaEmoji && (window.MinkaEmoji.get(raw) || window.MinkaEmoji.get(name))) || ''; } catch (_e) {}
    if (e) return renderEmojiVal(e, name);
    // Fallback to live side-panel card DOM (works for 3D emoji <img> AND unicode emoji!)
    var keys = raw && raw !== name ? [raw, name] : [name];
    for (var ki = 0; ki < keys.length; ki++) {
      try {
        var c = document.querySelector(':is(#radiographers-duty, #radiologists-duty) .mk-side-card[data-worker="' + CSS.escape(keys[ki]) + '"] .mk-emoji-side');
        if (c) {
          var im = c.querySelector('img');
          if (im && im.src) return '<img alt="" draggable="false" src="' + esc(im.src) + '">';
          var txt = (c.textContent || '').trim();
          if (txt) return renderEmojiVal(txt, name);
        }
      } catch (_e) {}
    }
    var icons = ['🐬','🐳','🦊','🐼','🦋','🐯','🐢','🐥','🐨','🐙','🐝','🐸'];
    var hash=0;
    for (var n=0;n<name.length;n++) hash=(Math.imul(hash,31)+name.charCodeAt(n))>>>0;
    return icons[hash%icons.length];
  }
  function getRoster() {
    var duty = [], dutyRaw = [], all = [], seen = {};
    try {
      var d = (window.__minkaGetDutyRosterForDate && window.__minkaGetDutyRosterForDate()) || [];
      var rgs = d.filter(function (p) { return p && p.role === 'rg'; });
      var use = rgs.length ? rgs : d;
      use.forEach(function (p) {
        var n = niceName(p && p.name);
        if (!n || seen[n]) return;
        seen[n] = 1;
        duty.push(n);
        dutyRaw.push(p.name);
      });
    } catch (_e) {}
    try {
      var aw = window.__minkaGetAllWorkers && window.__minkaGetAllWorkers();
      if (aw) {
        (aw.rg || []).concat(aw.rd || []).forEach(function (raw) {
          var n = niceName(raw);
          if (!n || seen[n]) return;
          seen[n] = 1;
          all.push(n);
        });
      }
    } catch (_e) {}
    all.sort(function (a, b) { return a.localeCompare(b, 'lv'); });
    return { duty: duty, dutyRaw: dutyRaw, all: all };
  }

  /* ── Per-Player Progress & Shared Bubble Leaderboard Storage ── */
  function progKey(who) { return who ? (PROG_KEY + '|' + who) : PROG_KEY; }
  function loadProg(who) {
    var def = { unlocked: 1, stars: {}, best: {}, lastLevel: 1, totalScore: 0, proBest: 0 };
    try {
      var raw = JSON.parse(localStorage.getItem(progKey(who)) || 'null');
      if (!raw && who) raw = JSON.parse(localStorage.getItem(PROG_KEY) || 'null');
      if (raw && typeof raw === 'object') {
        def.unlocked = Math.max(1, Math.min(120, raw.unlocked || 1));
        def.stars = raw.stars && typeof raw.stars === 'object' ? raw.stars : {};
        def.best = raw.best && typeof raw.best === 'object' ? raw.best : {};
        def.lastLevel = Math.max(1, Math.min(def.unlocked, raw.lastLevel || 1));
        def.totalScore = raw.totalScore || 0;
        def.proBest = raw.proBest || 0;
      }
    } catch (_e) {}
    return def;
  }
  function saveProg(who, p) {
    try { localStorage.setItem(progKey(who), JSON.stringify(p)); } catch (_e) {}
    if (who) updateBoard(who, p);
  }
  /* Everyone's records from minka-api (/api/bubble/players), merged with this computer's: each number at its highest.
     Fetched when the records are opened; this computer's totals are sent after each save (the server keeps the
     highest, so a lost send is made good by the next one). */
  var serverBoard = {};
  function api() {
    function ready(a) { return a && typeof a.apiFetch === 'function' && a.getToken && a.getToken(); }
    try { if (ready(window.MinkaApi)) return window.MinkaApi; } catch (_e) {}
    try { if (window.parent !== window && ready(window.parent.MinkaApi)) return window.parent.MinkaApi; } catch (_e) {}
    return null;
  }
  function pullBoard(done) {
    var a = api();
    if (!a) return;
    return a.apiFetch('/api/bubble/players').then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.ok) return;
      serverBoard = {};
      (d.players || []).forEach(function (p) { serverBoard[p.name] = p; });
      done();
    }).catch(function () {});
  }
  function pushBoard(who, r) {
    if (!r.points && !r.proBest) return;
    var body = {name:who, level:r.level, stars:r.stars, points:r.points, proBest:r.proBest};
    if (window.MinkaRecords) return window.MinkaRecords.enqueue('bubble',body);
    var a = api();
    if (a) a.apiFetch('/api/bubble/players', {method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(body)}).catch(function () {});
  }
  function loadBoard(mode) {
    try {
      var raw = JSON.parse(localStorage.getItem(BOARD_KEY) || '{}') || {};
      var all = {}, k;
      for (k in serverBoard) all[k] = serverBoard[k];
      for (k in raw) all[k] = all[k] ? { level: Math.max(+all[k].level || 1, +raw[k].level || 1), stars: Math.max(+all[k].stars || 0, +raw[k].stars || 0),
        points: Math.max(+all[k].points || 0, +raw[k].points || 0), proBest: Math.max(+all[k].proBest || 0, +raw[k].proBest || 0) } : raw[k];
      var arr = Object.keys(all).map(function (name) {
        var r = all[name] || {};
        return { name: name, level: +r.level || 1, stars: +r.stars || 0, points: +r.points || 0, proBest: +r.proBest || 0 };
      });
      if (mode === 'pro') {
        return arr.filter(function (x) { return x.proBest > 0; }).sort(function (a, b) { return b.proBest - a.proBest || a.name.localeCompare(b.name,'lv'); });
      }
      return arr.sort(function (a, b) { return b.points - a.points || b.level - a.level || b.stars - a.stars || a.name.localeCompare(b.name,'lv'); });
    } catch (_e) { return []; }
  }
  function updateBoard(who, p) {
    if (!who) return;
    try {
      var raw = JSON.parse(localStorage.getItem(BOARD_KEY) || '{}') || {};
      var starSum = Object.keys(p.stars || {}).reduce(function (s, k) { return s + Math.min(3, +p.stars[k] || 0); }, 0);
      var cur = raw[who] || { level: 1, stars: 0, points: 0, proBest: 0 };
      raw[who] = {
        level: Math.max(cur.level || 1, p.unlocked || 1),
        stars: Math.max(cur.stars || 0, starSum),
        points: Math.max(cur.points || 0, p.totalScore || 0),
        proBest: Math.max(cur.proBest || 0, p.proBest || 0)
      };
      localStorage.setItem(BOARD_KEY, JSON.stringify(raw));
      pushBoard(who, raw[who]);
    } catch (_e) {}
    try { window.dispatchEvent(new CustomEvent('minkaBubblePlayed')); } catch (_e) {}   // the count on the toolbar button (card-layout.js)
  }

  /* ── Levels Cache (loads 120 solver-verified levels from static JSON) ── */
  var levelsCache = null;
  var FALLBACK_LEVEL = {
    id: 1, shape: 'pyramid', shapeName: 'Piramīda', colors: 4, shots: 18, par: 12,
    goalType: 'clear', goalTarget: 108, stars: [3500, 5200, 7200],
    rows: [
      '00011122233300011122',
      '.00111222333000111.',
      '..1112223330001112..',
      '...12223330001112...',
      '....223330001112....',
      '.....3330001112.....',
      '......30001112......'
    ]
  };
  function loadLevelsJson() {
    if (levelsCache) return Promise.resolve(levelsCache);
    return fetch(LEVELS_URL).then(function (r) { return r.json(); }).then(function (d) {
      if (d && Array.isArray(d.levels) && d.levels.length) {
        levelsCache = d.levels;
        return levelsCache;
      }
      return [FALLBACK_LEVEL];
    }, function () { return [FALLBACK_LEVEL]; });
  }

  /* ── Sprite Preloader ── */
  var SPRITE_KEYS = [
    'b-red', 'b-green', 'b-blue', 'b-yellow', 'b-pink', 'b-purple',
    'sp-caramel', 'sp-stripe', 'sp-mint', 'sp-star', 'sp-bomb',
    'sp-rocket', 'sp-key', 'sp-timer', 'sp-vortex', 'sp-spiky',
    'sp-banana', 'sp-bunch', 'fx-crate', 'fx-barrel', 'fx-banana-boom',
    'sp-cage-locked', 'sp-cage-open', 'sp-fire', 'sp-jelly', 'sp-chain', 'obs-rock',
    'fx-meteor', 'fx-jellysplat', 'fx-icicle', 'fx-chocosplat',
    'pet-orange', 'pet-pink', 'pet-green', 'obs-ice',
    'fx-splash-red', 'fx-stars', 'fx-confetti', 'fx-splash-pink', 'fx-arrow',
    'cannon-barrel', 'cannon-base', 'devil-aim', 'devil-joy', 'devil-star',
    'hud-star', 'help-squad', 'mini-balloon',
    'wx-splash', 'wx-bolt-blue', 'wx-bolt-gold', 'wx-snow-swirl', 'wx-snow-flakes', 'wx-cloud', 'wx-wind-leaves',
    'hz-pod', 'hz-anchor', 'hz-ember', 'hz-prism', 'hz-crate'
  ];
  function loadSprites(onReady) {
    var map = {}, left = SPRITE_KEYS.length, done = false;
    function tick() { left--; if (left <= 0 && !done) { done = true; onReady(map); } }
    SPRITE_KEYS.forEach(function (k) {
      var img = new Image();
      img.decoding = 'async';
      img.onload = tick;
      img.onerror = tick;
      img.src = ART + k + '.webp?v=2';
      map[k] = img;
    });
    setTimeout(function () { if (!done) { done = true; onReady(map); } }, 1800);
    return map;
  }

  /* ── Main Mounted Game Instance ── */
  function open(opts) {
    ensureCss();
    opts = opts || {};
    var mount = opts.mount;
    if (!mount) return { close: function () {} };

    var player = niceName(opts.player || '');
    var levels = levelsCache || [FALLBACK_LEVEL];
    var prog = loadProg(player);
    var closed = false, rafId = 0, lastT = 0;
    var sprites = {};
    var lowSpec = document.documentElement.classList.contains('mk-low-spec') ||
      (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
      (navigator.deviceMemory && navigator.deviceMemory <= 4);
    var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

    // The controls and side characters are outside the two playfield layers.
    var root = document.createElement('div');
    root.className = 'mk-bub' + (lowSpec ? ' is-lite' : '');
    root.innerHTML =
      '<div class="mk-bub-cab"><div class="mk-bub-war" aria-hidden="true"><div class="reef-school"><i></i><i></i><i></i><i></i></div><div class="b-left"><i class="b-fort"><i class="b-cracks"></i><i class="b-melt"></i><i class="b-fire"></i><i class="b-smoke"></i><i class="b-alarm"></i></i><i class="b-king"></i><i class="b-flee"></i><i class="b-minion"></i><i class="b-launch"></i></div><div class="b-right"><i class="b-gate"></i><i class="b-cat"></i><i class="b-crew"></i><i class="b-shield"></i><div class="b-troops"></div></div></div>'
      + '<div class="mk-bub-top">'
        + '<div class="mk-bub-tip" hidden></div>'
        + '<button type="button" class="mk-bub-home" data-act="home" title="Sākuma izvēlne" aria-label="Sākuma izvēlne">'
          + '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 3 3 10.5h2.5V20h5.5v-5.5h2V20h5.5v-9.5H21z"/></svg>'
        + '</button>'
        + '<div class="mk-bub-pbar">'
          + '<div class="mk-bub-pbar-track"><i class="mk-bub-pbar-fill"></i></div>'
          + '<div class="mk-bub-pstars">'
            + '<img class="mk-bub-pstar" src="' + ART + 'hud-star.webp?v=1" alt="">'
            + '<img class="mk-bub-pstar" src="' + ART + 'hud-star.webp?v=1" alt="">'
            + '<img class="mk-bub-pstar" src="' + ART + 'hud-star.webp?v=1" alt="">'
          + '</div>'
        + '</div>'
        + '<div class="mk-bub-mid">'
          + '<div class="mk-bub-mode" role="group" aria-label="Spēles režīms">'
            + '<button type="button" class="is-on" data-mode="levels" title="Kampaņa: 120 līmeņi un 5 Bosi">Kampaņa</button>'
            + '<button type="button" data-mode="pro" title="Bezgalīga spēle bez sargiem">Atpūta</button>'
          + '</div>'
          + '<button type="button" class="mk-bub-lv" title="Kampaņas karte (1–120)">'
            + '<span><b>1</b><small>. līm.</small></span><svg class="mk-bub-lv-arr" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5"/></svg>'
          + '</button>'
          + '<span class="mk-bub-score">0</span>'
          + '<span class="mk-bub-goal" title="Līmeņa mērķis"><img src="' + ART + 'b-pink.webp?v=2" alt=""><span></span><b>0</b></span>'
          + '<button type="button" class="mk-bub-who" title="Spēlētājs / Mainīt vārdu"><i>?</i><span>Vārds</span></button>'
        + '</div>'
        + '<div class="mk-bub-right">'
          + '<button type="button" class="mk-bub-ibtn" data-act="board" title="Rekordi" aria-label="Rekordi">'
            + '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 4h12v5a6 6 0 0 1-12 0z M6 6H2q0 7 5 7 M18 6h4q0 7-5 7 M12 15v5 M8 21h8"/></svg>'
          + '</button>'
          + '<button type="button" class="mk-bub-ibtn" data-act="restart" title="Sākt līmeni no jauna" aria-label="Atkārtot">'
            + '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4v6h6 M3 10a9 9 0 1 1 1 7"/></svg>'
          + '</button>'
          + '<button type="button" class="mk-bub-ibtn" data-act="mute" title="Skaņa" aria-label="Skaņa"></button>'
        + '</div>'
      + '</div>'
      + '<div class="mk-bub-stage">'
        + '<canvas class="mk-bub-wx" aria-hidden="true"></canvas>'
        + '<button type="button" class="mk-bub-wxtag" hidden title="Mainīt laikapstākļus (W)"></button>'
        + '<div class="mk-bub-bosshud" hidden>'
          + '<div class="mk-bub-bossname"><img class="mk-bub-bosshp-ico" src="' + ART + 'boss-skull.webp?v=1" alt=""><span class="mk-bub-bosshp-name"></span></div>'
          + '<div class="mk-bub-bosshp">'
            + '<div class="mk-bub-bosshp-body"><i class="mk-bub-bosshp-trail"></i><i class="mk-bub-bosshp-fill"></i><span class="mk-bub-bosshp-txt"></span></div>'
          + '</div>'
          + '<div class="mk-bub-bosshp-foot">'
            + '<div class="mk-bub-bosshp-meter" hidden><i></i></div>'
            + '<span class="mk-bub-bosshp-cd" title="Bosa stāvoklis"></span>'
          + '</div>'
        + '</div>'
        + '<div class="mk-bub-field"><canvas class="mk-bub-grid" aria-hidden="true"></canvas><canvas class="mk-bub-cv" tabindex="0" aria-label="Tēmē ar bulttaustiņiem. Enter šauj, S maina burbuli."></canvas><div class="mk-bub-banner"></div></div>'
      + '</div>'
      + '<div class="mk-bub-bot">'
        + '<div class="mk-bub-boosts">'
          + '<button type="button" class="mk-bub-b" data-boost="bomb" title="Zelta zvaigžņu bumba (3×3 sprādziens + ledus)"><img alt="" src="' + ART + 'btn-bomb.webp?v=1"><em>2</em></button>'
          + '<button type="button" class="mk-bub-b" data-boost="flame" title="Ugunslode (iziet cauri visam taisnā līnijā!)"><img alt="" src="' + ART + 'btn-flame.webp?v=1"><em>2</em></button>'
          + '<button type="button" class="mk-bub-b" data-boost="aim" title="Palīdz trāpīt tuvākajā kombinācijā nākamajos 3 šāvienos"><img alt="" src="' + ART + 'btn-aim.webp?v=1"><em>2</em></button>'
        + '</div>'
        + '<div class="mk-bub-squad" hidden title="Mošķīšu Taktiskā Komanda">'
          + '<span class="mk-bub-sq-en" title="Komandas enerģija"><i></i><b>0</b></span>'
          + '<button type="button" class="mk-bub-sq-btn" data-sq="orange" title="Kaltuves Mošķītis (Q): Zelta Zvaigzne + avārijas šāvieni"><img alt="" src="' + ART + 'pet-orange.webp?v=2"><em>40</em></button>'
          + '<button type="button" class="mk-bub-sq-btn" data-sq="pink" title="Attīrītājs (E): Noņem bosa šķēršļus un nodara bojājumus"><img alt="" src="' + ART + 'pet-pink.webp?v=2"><em>35</em></button>'
          + '<button type="button" class="mk-bub-sq-btn" data-sq="green" title="Katapultas Šāvējs (C): Tiešs šāviens (×2 uzlādē vai apmulsumā!)"><img alt="" src="' + ART + 'pet-green.webp?v=2"><em>45</em></button>'
          + '<button type="button" class="mk-bub-sq-btn" data-sq="blue" title="Taktiķis (X): Tēmēšanas palīgs 2 šāvieniem"><img alt="" src="' + ART + 'btn-aim.webp?v=1"><em>30</em></button>'
        + '</div>'
        + '<button class="mk-bub-bank" type="button" aria-label="Rikošetu uzdevums" title="Rikošetu uzdevums"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 22V2 M20 20 5 13l14-9 M13 3l7 1-2 7"/></svg><b class="mk-bub-quest"></b></button><div class="mk-bub-ctrls">'
          + '<span class="mk-bub-streak" title="4 trāpījumi pēc kārtas dod ugunslodi"><img alt="" src="' + ART + 'btn-flame.webp?v=1"><b>×1</b></span>'
          + '<span class="mk-bub-miss" title="Kļūdas līdz jaunai rindai"><i></i><i></i><i></i><i></i></span>'
          + '<span class="mk-bub-shots" title="Atlikušie šāvieni">Šāvieni <b>20</b></span>'
          + '<button type="button" class="mk-bub-swap" title="Samainīt burbuļus (Space)"><img alt="" src="' + ART + 'btn-swap.webp?v=1"></button>'
        + '</div>'
      + '</div>'
      + '<div class="mk-bub-menu" hidden></div>'
      + '<div class="mk-bub-ov" hidden></div>'
      + '</div>';

    mount.innerHTML = '';
    mount.appendChild(root);

    var stageEl = root.querySelector('.mk-bub-stage');
    if (mount.closest('.mk-cl-game-box')) root.classList.add('in-calendar');
    var cv = root.querySelector('.mk-bub-cv');
    var layer = root.querySelector('.mk-bub-grid');
    var board = layer.getContext('2d'), front = cv.getContext('2d');
    var boardVersion = -1, boardOffset = -1, snapVersion = -1, snapSlots = [];
    var previousMotion = false, touchId = null, lastPaint = 0, orbs = bakeOrbs();
    var visible = true, ready = false;
    function wake() {
      if (!rafId && !closed && visible && !document.hidden && ready) rafId = requestAnimationFrame(loop);
    }
    function refreshArt() { boardVersion = -1; lastPaint = 0; wake(); }
    var bannerEl = root.querySelector('.mk-bub-banner');
    var scoreEl = root.querySelector('.mk-bub-score');
    var tipEl = root.querySelector('.mk-bub-tip');
    var goalEl = root.querySelector('.mk-bub-goal');
    var goalImg = goalEl.querySelector('img');
    var goalNum = goalEl.querySelector('b');
    var whoBtn = root.querySelector('.mk-bub-who');
    var pbarFill = root.querySelector('.mk-bub-pbar-fill');
    var pstars = root.querySelectorAll('.mk-bub-pstar');
    var lvBtn = root.querySelector('.mk-bub-lv');
    var lvNum = lvBtn.querySelector('b');
    var boardBtn = root.querySelector('[data-act="board"]');
    var muteBtn = root.querySelector('[data-act="mute"]');
    var restartBtn = root.querySelector('[data-act="restart"]');
    var shotsEl = root.querySelector('.mk-bub-shots');
    var shotsNum = shotsEl.querySelector('b');
    var missEl = root.querySelector('.mk-bub-miss');
    var streakEl = root.querySelector('.mk-bub-streak');
    var modeBtns = root.querySelectorAll('.mk-bub-mode button');
    var swapBtn = root.querySelector('.mk-bub-swap');
    var boostBtns = {
      bomb: root.querySelector('[data-boost="bomb"]'),
      flame: root.querySelector('[data-boost="flame"]'),
      aim: root.querySelector('[data-boost="aim"]')
    };
    var ovEl = root.querySelector('.mk-bub-ov');
    var menuEl = root.querySelector('.mk-bub-menu');
    var homeBtn = root.querySelector('[data-act="home"]');
    var bossHudEl = root.querySelector('.mk-bub-bosshud');
    var bossBarEl = root.querySelector('.mk-bub-bosshp');
    var bossNameEl = bossHudEl.querySelector('.mk-bub-bosshp-name');
    var bossFillEl = bossBarEl.querySelector('.mk-bub-bosshp-fill');
    var bossTrailEl = bossBarEl.querySelector('.mk-bub-bosshp-trail');
    var bossTxtEl = bossBarEl.querySelector('.mk-bub-bosshp-txt');
    var bossCdEl = bossHudEl.querySelector('.mk-bub-bosshp-cd');
    var bossMeterEl = bossHudEl.querySelector('.mk-bub-bosshp-meter');
    var bossMeterFill = bossMeterEl.querySelector('i');
    var squadEl = root.querySelector('.mk-bub-squad');
    var squadEnFill = squadEl.querySelector('.mk-bub-sq-en i');
    var squadEnTxt = squadEl.querySelector('.mk-bub-sq-en b');
    var squadBtns = {
      orange: squadEl.querySelector('[data-sq="orange"]'),
      pink: squadEl.querySelector('[data-sq="pink"]'),
      green: squadEl.querySelector('[data-sq="green"]'),
      blue: squadEl.querySelector('[data-sq="blue"]')
    };
    var bannerT = 0;

    // The siege is a presentation layer. Animation timing never controls the turn.
    var arena = root.querySelector('.mk-bub-war');
    var fort = arena.querySelector('.b-fort'), king = arena.querySelector('.b-king');
    var crew = arena.querySelector('.b-crew'), cat = arena.querySelector('.b-cat');
    var gate = arena.querySelector('.b-gate'), troops = arena.querySelector('.b-troops');
    var smallQuest = root.querySelector('.mk-bub-quest');
    var arenaWidth = 0, arenaHeight = 0, arenaLeft = 0, arenaTop = 0, boardScale = 1;
    var movingBits = new Set(), fight = new Set(), freed = 0;
    function motion(el,frames,duration,delay,done) {
      if (reduced || !el.animate || !visible || document.hidden) { if (done) done(); return; }
      var anim = el.animate(frames,{duration:duration,delay:delay || 0,easing:'linear'});
      fight.add(anim);
      anim.onfinish = anim.oncancel = function () {
        fight.delete(anim);
        if (done) done();
      };
    }
    function clearBattle() {
      fight.forEach(function (anim) { anim.onfinish = anim.oncancel = null; anim.cancel(); });
      fight.clear();
      movingBits.forEach(function (el) { el.remove(); });
      movingBits.clear();
      troops.replaceChildren();
      arena.classList.remove('has-won','is-open','is-fled');
      arena.dataset.damage = '0';
      freed = 0;
    }
    function burst(cls,x,y,dx,dy,lift,duration,delay) {
      if (reduced || !visible || movingBits.size >= (lowSpec ? 6 : 16)) return;
      var el = document.createElement('i');
      el.className = 'b-bit ' + cls;
      el.style.left = x+'px'; el.style.top = y+'px';
      var frames = [];
      for (var k=0;k<=16;k++) {
        var t = k/16;
        frames.push({transform:'translate3d('+(dx*t)+'px,'+(dy*t-4*lift*t*(1-t))+'px,0) rotate('+(t*300)+'deg) scale('+(k===0?.35:k===16?.5:1)+')',
          opacity:k===0 || k===16 ? 0 : 1});
      }
      movingBits.add(el); arena.appendChild(el);
      motion(el,frames,duration,delay,function () { movingBits.delete(el); el.remove(); });
    }
    function rally(big,double) {
      if (submerged) {
        motion(arena.querySelector('.reef-school'),[{translate:'0'},{translate:'0 -4%'},{translate:'0'}],big?610:320);
        return;
      }
      var delay = big ? 610 : 0;
      motion(crew,[{transform:'none'},{transform:'translateY(-28%) rotate(-12deg)'},{transform:'none'},{transform:'translateY(-16%) rotate(9deg)'},{transform:'none'}],510);
      motion(king,[{transform:'none'},{transform:'rotate(-10deg) scaleY(.88)'},{transform:'rotate(8deg)'},{transform:'rotate(-6deg)'},{transform:'none'}],big?540:310,delay);
      motion(fort,[{transform:'none'},{transform:'translateX(-4%)'},{transform:'translateX(3%)'},{transform:'none'}],230,delay);
      if (big) {
        motion(cat,[{transform:'none'},{transform:'rotate(17deg)'},{transform:'rotate(-29deg)'},{transform:'none'}],360);
        for (var i=0;i<(double?2:1);i++) {
          burst('b-shot',arenaWidth*.925,arenaHeight*.74,-arenaWidth*.85,-arenaHeight*.18,arenaHeight*(.46-i*.15),560,80+160*i);
        }
      }
      burst('b-splat',arenaWidth*.081,arenaHeight*.58,0,-12,8,380,delay);
      if (big && !lowSpec) {
        for (var j=0;j<4;j++) burst('b-flare',arenaWidth*.08,arenaHeight*.55,(j-1.5)*22,-10,24+j*5,470,delay+30*j);
      }
    }
    function releaseFriend(pet,x,y) {
      if (submerged) return;
      var destX=arenaWidth*.947, destY=arenaHeight*.71;
      var fromX=arenaLeft+x*boardScale, fromY=Math.max(0,arenaTop+y*boardScale);
      burst('b-friend '+pet,fromX,fromY,destX-fromX,destY-fromY,arenaHeight*.22,590,0);
      motion(fort.querySelector('.b-alarm'),[{opacity:0},{opacity:1},{opacity:0},{opacity:1},{opacity:0}],610);
      arena.classList.add('is-open');
      motion(gate,[{transform:'none'},{transform:'rotate(-22deg) translateY(-18%)'},{transform:'none'}],410,330);
      if (freed++ < 5) {
        var friend=document.createElement('i');
        friend.className='b-friend '+pet;
        troops.appendChild(friend);
        motion(friend,[{opacity:0,transform:'translateY(-80%)'},{opacity:0},{opacity:1,transform:'translateY(-32%)'},{opacity:1,transform:'none'}],850);
      }
    }
    function victory() {
      if (submerged) { rally(true); return; }
      arena.classList.add('has-won','is-open');
      arena.classList.remove('is-fled');
      var fleeEl = arena.querySelector('.b-flee');
      motion(fleeEl,[{transform:'translate(40%,50%)',opacity:1},{transform:'translate(-15%,0)',opacity:1},{transform:'translate(-85%,55%)',opacity:1},{transform:'translate(-210%,50%)',opacity:0}],1400,0,function(){ arena.classList.add('is-fled'); });
      // Crumple cleanly into smoking war-fort-ruin.webp (NEVER vanish & pop back!)
      motion(fort,[{transform:'scale(1.08, .90) rotate(-4deg)'},{transform:'scale(.95, .86) rotate(4deg)'},{transform:'scale(1.04, 1.04) rotate(0deg)'}],560);
      motion(crew,[{transform:'none'},{transform:'translateY(-53%)'},{transform:'none'},{transform:'translateY(-72%)'},{transform:'none'}],1040);
      for(var i=0;i<5;i++) burst('b-party',arenaWidth*.94,arenaHeight*.66,(i-2)*27,65,arenaHeight*.34,880,i*60);
    }
    function updateFriends() {
      var target=st.lvDef.goalType, left;
      if (st.mode==='pro') left=Math.max(0,1-st.score/35000);
      else if (target==='clear') left=countRemainingBubbles()/Math.max(1,st.originalCount);
      else if (target==='top') left=1-Math.max(0,st.topInitial-countTopOccupied())/st.goalTotal;
      else left=1-st.goalProg/st.goalTotal;
      var damage=left<.33 ? '2' : left<.66 ? '1' : '0';
      if (arena.dataset.damage!==damage) arena.dataset.damage=damage;
      smallQuest.textContent = st.banks === 2 ? '✓' : st.banks + '/2';
      var bankBtn = smallQuest && smallQuest.parentNode;
      if (bankBtn && bankBtn.classList) bankBtn.classList.toggle('is-done', st.banks === 2);
    }
    function counter() {
      // Casual mode has NO boss counter-attacks!
      if (st.mode === 'pro') return;
      // Only a coloured cell is chilled. No goal or piece can be destroyed by retaliation.
      var slot;
      for(var r=MAX_ROWS-1; r>=0 && !slot; r--) {
        for(var c=0;c<st.grid[r].length;c++) {
          var cell=st.grid[r][c];
          if (cell && cell.kind==='color' && !cell.frozen && !cell.chain) {slot=[r,c]; break;}
        }
      }
      if (!slot) return;
      var px=cellX(slot[0],slot[1]),py=cellY(slot[0]);
      st.grid[slot[0]][slot[1]].frozen=true;
      st.chill=st.grid[slot[0]][slot[1]];
      st.gridVer++; st.aimCache=null; refreshArt();
      burst('b-frost',arenaWidth*.096,arenaHeight*.83,arenaLeft+px*boardScale-arenaWidth*.096,arenaTop+py*boardScale-arenaHeight*.83,arenaHeight*.21,390);
      motion(crew,[{transform:'none'},{transform:'translateY(45%) scale(.78)'},{transform:'translateY(45%) scale(.78)'},{transform:'none'}],740);
      motion(arena.querySelector('.b-shield'),[{opacity:0},{opacity:1},{opacity:1},{opacity:0}],790);
      Sound.playIce();
    }
    var lastLaughAt = 0, bossPoseT = 0;
    function flashBossPose(cls, ms) {
      arena.classList.remove('is-tossing', 'is-angry');
      arena.classList.add(cls);
      clearTimeout(bossPoseT);
      bossPoseT = setTimeout(function () { arena.classList.remove('is-tossing', 'is-angry'); }, ms || 880);
    }
    function bossLaugh(force) {
      if (!st.boss || st.mode === 'pro' || st.boss.hp <= 0) return;
      var now = performance.now();
      if (!force && now - lastLaughAt < BOSS_BEHAVIOR.laughCooldownMs) return;
      lastLaughAt = now;
      Sound.playBossLaugh(st.boss.laughKey || st.boss.key);
      flashBossPose('is-angry', 840);
      motion(king, [
        { transform: 'scale(1)' },
        { transform: 'rotate(-8deg) translateY(-6%) scale(1.06)' },
        { transform: 'rotate(-5deg) translateY(0) scale(1.03)' },
        { transform: 'rotate(-9deg) translateY(-7%) scale(1.07)' },
        { transform: 'scale(1)' }
      ], 540);
      bossBarEl.classList.remove('is-hit'); void bossBarEl.offsetWidth; bossBarEl.classList.add('is-hit');
      burst('b-flare', arenaWidth * .09, arenaHeight * .48, 22, -16, 18, 420, 60);
    }
    function syncSquadHUD() {
      if (!st.boss || !st.boss.isEngine3 || !st.squad || st.mode === 'pro') {
        squadEl.hidden = true;
        return;
      }
      squadEl.hidden = false;
      var en = Math.round(st.squad.energy || 0);
      squadEnFill.style.width = Math.min(100, en) + '%';
      squadEnTxt.textContent = String(en);
      var BE = window.MinkaBossEngine;
      var brain = st.bossBrain;
      var primeGreen = brain && (brain.state === BE.BOSS_STATES.TELEGRAPH_WINDUP || brain.state === BE.BOSS_STATES.STAGGER || brain.state === BE.BOSS_STATES.FINISHER_VULNERABLE);
      ['orange', 'pink', 'green', 'blue'].forEach(function (cid) {
        var btn = squadBtns[cid];
        if (!btn) return;
        var def = BE.CREATURE_DEFS[cid];
        var cd = st.squad.cooldowns[cid] || 0;
        var ok = st.phase === 'play' && !st.proj && st.squad.canUse(cid);
        btn.disabled = !ok;
        btn.classList.toggle('is-ready', ok);
        btn.classList.toggle('is-prime', ok && cid === 'green' && !!primeGreen);
        btn.querySelector('em').textContent = cd > 0 ? ('⏱' + cd) : String(def.cost);
      });
    }

    function syncBossHUD() {
      if (!st.boss || st.mode === 'pro') {
        bossHudEl.hidden = true;
        squadEl.hidden = true;
        arena.classList.remove('is-telegraph', 'is-enraged', 'is-stagger', 'is-recovery', 'is-poise', 'is-phase', 'is-finisher');
        return;
      }
      bossHudEl.hidden = false;
      bossHudEl.classList.toggle('is-mini', !!st.boss.isMini);
      var ico = bossHudEl.querySelector('.mk-bub-bosshp-ico');
      var wantIco = st.boss.isMini ? (st.boss.img + '.webp?v=2') : (st.boss.key === 'kong' ? 'boss-kong-medal.webp?v=1' : 'boss-skull.webp?v=1');
      if (ico && ico.dataset.s !== wantIco) { ico.dataset.s = wantIco; ico.src = ART + wantIco; }
      bossNameEl.textContent = st.boss.name;

      if (st.boss.isEngine3 && st.bossBrain) {
        var BE = window.MinkaBossEngine;
        var b = st.bossBrain;
        st.boss.hp = b.hp;
        st.boss.maxHp = b.maxHp;
        var pct3 = Math.max(0, Math.min(100, (b.hp / b.maxHp) * 100));
        bossFillEl.style.width = pct3 + '%';
        bossTrailEl.style.width = pct3 + '%';
        bossTxtEl.textContent = Math.max(0, Math.round(b.hp)).toLocaleString('lv') + ' / ' + b.maxHp.toLocaleString('lv');

        bossMeterEl.hidden = false;
        bossMeterFill.style.width = Math.max(0, Math.min(100, b.meter || 0)) + '%';
        bossMeterEl.classList.toggle('is-phase', b.phaseActiveTurns > 0);
        bossMeterEl.title = (b.def.meterLabel || 'Fāze') + ': ' + Math.round(b.meter || 0) + '%';

        var stName = b.state;
        var isWind = stName === BE.BOSS_STATES.TELEGRAPH_WINDUP;
        var isStag = stName === BE.BOSS_STATES.STAGGER;
        var isRec = stName === BE.BOSS_STATES.RECOVERY;
        var isFin = stName === BE.BOSS_STATES.FINISHER_VULNERABLE;
        var isPhase = b.phaseActiveTurns > 0 || stName === BE.BOSS_STATES.PHASE_TRANSITION;
        var isPoise = b.turn <= b.poiseImmuneUntil;

        bossCdEl.textContent = isFin ? 'FINIŠS!'
          : isStag ? ('×1.5 (' + b.stateTurnsLeft + ')')
          : isRec ? '×1.25'
          : isWind ? ('⚡ ' + b.stateTurnsLeft)
          : isPhase ? '×1.4'
          : '●';
        bossCdEl.classList.toggle('is-warn', isWind);
        bossCdEl.classList.toggle('is-stagger', isStag);
        bossCdEl.classList.toggle('is-recovery', isRec);
        bossCdEl.classList.toggle('is-finisher', isFin);

        arena.classList.toggle('is-telegraph', isWind && !isStag);
        arena.classList.toggle('is-stagger', isStag);
        arena.classList.toggle('is-recovery', isRec);
        arena.classList.toggle('is-poise', isPoise && !isStag);
        arena.classList.toggle('is-phase', isPhase && !isStag);
        arena.classList.toggle('is-finisher', isFin);
        arena.classList.toggle('is-enraged', isPhase && !isStag);
        syncSquadHUD();
        return;
      }

      // Lightweight Mini-Boss HUD
      bossMeterEl.hidden = true;
      squadEl.hidden = true;
      var pct = Math.max(0, Math.min(100, (st.boss.hp / st.boss.maxHp) * 100));
      bossFillEl.style.width = pct + '%';
      bossTrailEl.style.width = pct + '%';
      bossTxtEl.textContent = Math.max(0, Math.round(st.boss.hp)).toLocaleString('lv') + ' / ' + st.boss.maxHp.toLocaleString('lv');
      var warn = st.boss.cd <= 1 && st.shots > BOSS_BEHAVIOR.disableAttackBelowShots;
      bossCdEl.textContent = st.shots <= BOSS_BEHAVIOR.disableAttackBelowShots ? 'Miers' : (warn ? '⚡' : ('⚡ ' + st.boss.cd));
      bossCdEl.classList.toggle('is-warn', warn);
      bossCdEl.classList.remove('is-stagger', 'is-recovery', 'is-finisher');
      arena.classList.toggle('is-telegraph', warn);
      arena.classList.toggle('is-enraged', !!(st.boss.phaseHalf && st.boss.hp > 0));
      arena.classList.remove('is-stagger', 'is-recovery', 'is-poise', 'is-phase', 'is-finisher');
    }

    function buildBoardSnapshot() {
      var colorCells = [], exposedColorCells = [], lowestRow = 0;
      var activePods = 0, activeAnchors = 0, activeEmbers = 0, activePrisms = 0, activeCrates = 0;
      for (var r = 0; r < MAX_ROWS; r++) {
        if (!st.grid[r]) continue;
        var cols = rowColsNow(r);
        for (var c = 0; c < cols; c++) {
          var cell = st.grid[r][c];
          if (!cell) continue;
          if (r > lowestRow) lowestRow = r;
          if (cell.pod) activePods++;
          if (cell.anchor) activeAnchors++;
          if (cell.ember) activeEmbers++;
          if (cell.kind === 'prism') activePrisms++;
          if (cell.crate) activeCrates++;
          if (cell.kind === 'color') {
            var hasHazard = !!(cell.pod || cell.anchor || cell.ember || cell.jelly || cell.chain || cell.choco || cell.crate);
            var entry = { r: r, c: c, color: cell.color, hasHazard: hasHazard };
            colorCells.push(entry);
            var nbs = hexNeighbors(r, c), open = false;
            for (var i = 0; i < nbs.length; i++) {
              if (nbs[i][0] >= r && !st.grid[nbs[i][0]][nbs[i][1]]) { open = true; break; }
            }
            if (open) exposedColorCells.push(entry);
          }
        }
      }
      var dangerY = cannonY - Math.max(UI_S * 2.2, R * 3.0);
      var effDangerRow = Math.floor((dangerY + st.scrollY - (padTop + 24) - R) / ROW_H);
      return {
        cols: COLS, lowestRow: lowestRow, dangerRow: effDangerRow,
        shotsLeft: st.shots, maxShots: st.maxShots || 24,
        colorCells: colorCells, exposedColorCells: exposedColorCells,
        activePods: activePods, activeAnchors: activeAnchors, activeEmbers: activeEmbers,
        activePrisms: activePrisms, activeCrates: activeCrates
      };
    }

    function applyBoss30Mutation(mutation) {
      if (!mutation || !st.boss) return;
      flashBossPose('is-tossing', 920);
      motion(king, [{ transform: 'none' }, { transform: 'scale(1.13) translateY(-7%)' }, { transform: 'scale(.96)' }, { transform: 'none' }], 440);
      triggerShake();
      function launchArc(r, c, cls, splashKey) {
        var px = cellX(r, c), py = cellY(r);
        burst(cls || 'b-shot', arenaWidth * .11, arenaHeight * .52, arenaLeft + px * boardScale - arenaWidth * .11, arenaTop + py * boardScale - arenaHeight * .52, arenaHeight * .22, 340, 0);
        if (splashKey) addSplash(px, py, splashKey, R * 3.4);
        addRing(px, py, '#FFE468', R * 2.6);
      }
      switch (mutation.action) {
        case 'SPAWN_POD':
          Sound.playBomb();
          (mutation.targets || []).forEach(function (t) {
            var cl = st.grid[t.r] && st.grid[t.r][t.c];
            if (cl && cl.kind === 'color') { cl.pod = mutation.fuseTurns || 2; cl.podDmg = mutation.reflectDamage || 2400; launchArc(t.r, t.c, 'b-shot', 'fx-chocosplat'); }
          });
          break;
        case 'SPAWN_POD_AND_ROCK':
          Sound.playBomb();
          (mutation.podTargets || []).forEach(function (t) {
            var cl = st.grid[t.r] && st.grid[t.r][t.c];
            if (cl && cl.kind === 'color') { cl.pod = mutation.fuseTurns || 2; cl.podDmg = mutation.reflectDamage || 2400; launchArc(t.r, t.c, 'b-shot', 'fx-chocosplat'); }
          });
          (mutation.rockTargets || []).forEach(function (t) {
            if (st.grid[t.r]) { st.grid[t.r][t.c] = { kind: 'rock' }; launchArc(t.r, t.c, 'b-shot', 'fx-chocosplat'); }
          });
          break;
        case 'ROCK_AND_TOSS':
          Sound.playBomb();
          (mutation.rockTargets || []).forEach(function (t) {
            if (st.grid[t.r]) { st.grid[t.r][t.c] = { kind: 'rock' }; launchArc(t.r, t.c, 'b-shot', 'fx-chocosplat'); }
          });
          bossTossBubbles(mutation.tossCount || 2);
          break;
        case 'TOSS_FAIR_BUBBLES':
          bossTossBubbles(mutation.tossCount || 2);
          break;
        case 'SPAWN_JELLY_WEB':
          Sound.playStick();
          (mutation.anchorTargets || []).forEach(function (t) {
            var cl = st.grid[t.r] && st.grid[t.r][t.c];
            if (cl && cl.kind === 'color') { cl.anchor = true; cl.anchorDmg = mutation.reflectDamage || 2400; launchArc(t.r, t.c, 'b-shot', 'fx-jellysplat'); }
          });
          (mutation.jellyTargets || []).forEach(function (t) {
            var cl = st.grid[t.r] && st.grid[t.r][t.c];
            if (cl && cl.kind === 'color') { cl.jelly = true; launchArc(t.r, t.c, 'b-shot', 'fx-jellysplat'); }
          });
          break;
        case 'SPAWN_EMBERS':
          Sound.playFlame();
          (mutation.targets || []).forEach(function (t) {
            var cl = st.grid[t.r] && st.grid[t.r][t.c];
            if (cl && cl.kind === 'color') { cl.ember = mutation.fuseTurns || 2; cl.emberFresh = true; cl.emberDmg = mutation.reflectDamage || 2400; launchArc(t.r, t.c, 'b-shot', 'fx-meteor'); }
          });
          if (mutation.tossCount) bossTossBubbles(mutation.tossCount);
          break;
        case 'SPAWN_PRISMS':
          Sound.playIce();
          (mutation.targets || []).forEach(function (t) {
            if (st.grid[t.r]) { st.grid[t.r][t.c] = { kind: 'prism', hp: 2 }; launchArc(t.r, t.c, 'b-frost', 'fx-icicle'); }
          });
          if (mutation.chillTurns) {
            st.chillAimTurns = mutation.chillTurns;
            addFloat(W * 0.5, cannonY - UI_S * 3.0, 'SALS! ATSTARO PRET PRIZMU!', '#82E8FF', true);
          }
          if (mutation.tossCount) bossTossBubbles(mutation.tossCount);
          break;
        case 'SPAWN_CHAINS':
          Sound.playIce();
          (mutation.targets || []).forEach(function (t) {
            var cl = st.grid[t.r] && st.grid[t.r][t.c];
            if (cl && cl.kind === 'color') { cl.chain = 1; launchArc(t.r, t.c, 'b-frost', 'fx-icicle'); }
          });
          if (mutation.tossCount) bossTossBubbles(mutation.tossCount);
          break;
        case 'SPAWN_BANANA_CRATES':
          Sound.playBomb();
          (mutation.crateTargets || []).forEach(function (t) {
            var cl = st.grid[t.r] && st.grid[t.r][t.c];
            if (cl && cl.kind === 'color') { cl.crate = mutation.fuseTurns || 2; cl.crateDmg = mutation.reflectDamage || 2800; launchArc(t.r, t.c, 'b-shot', 'fx-crate'); }
          });
          (mutation.chocoTargets || []).forEach(function (t) {
            var cl = st.grid[t.r] && st.grid[t.r][t.c];
            if (cl && cl.kind === 'color') { cl.choco = 2; launchArc(t.r, t.c, 'b-shot', 'fx-barrel'); }
          });
          if (mutation.tossCount) bossTossBubbles(mutation.tossCount);
          break;
      }
      if (mutation.callout) addFloat(W * 0.5, padTop + R * 3.4, mutation.callout, '#FFE46B', true);
      st.gridVer++; st.aimCache = null; refreshArt();
    }

    function tickBoss30Hazards() {
      var boomPush = false, extraToss = 0;
      for (var r = 0; r < MAX_ROWS; r++) {
        if (!st.grid[r]) continue;
        for (var c = 0; c < rowColsNow(r); c++) {
          var cl = st.grid[r][c];
          if (!cl) continue;
          if (cl.pod) {
            cl.pod--;
            if (cl.pod <= 0) {
              delete cl.pod;
              st.grid[r][c] = { kind: 'rock' };
              addSplash(cellX(r, c), cellY(r), 'fx-chocosplat', R * 3.8);
              extraToss++;
            }
          }
          if (cl.ember) {
            if (cl.emberFresh) cl.emberFresh = false;
            else {
              cl.ember--;
              if (cl.ember <= 0) {
                delete cl.ember;
                addSplash(cellX(r, c), cellY(r), 'fx-meteor', R * 4.2);
                boomPush = true;
              }
            }
          }
          if (cl.crate) {
            cl.crate--;
            if (cl.crate <= 0) {
              delete cl.crate;
              cl.choco = 2;
              addSplash(cellX(r, c), cellY(r), 'fx-barrel', R * 3.8);
              extraToss++;
            }
          }
        }
      }
      if (extraToss > 0) bossTossBubbles(1);
      if (boomPush) {
        Sound.playBomb();
        pushCeilingRow();
        addFloat(W * 0.5, padTop + R * 3.6, 'OGLES SPRĀDZIENS! ↓', '#FF6438', true);
      }
      if (extraToss > 0 || boomPush) { st.gridVer++; st.aimCache = null; refreshArt(); }
    }

    function processBoss30Events(events) {
      if (!events || !events.length || !st.boss) return false;
      var bossAttacked = false;
      for (var i = 0; i < events.length; i++) {
        var ev = events[i];
        if (ev.type === 'BOSS_DAMAGED') {
          bossBarEl.classList.remove('is-hit'); void bossBarEl.offsetWidth; bossBarEl.classList.add('is-hit');
          king.classList.add('is-hit'); setTimeout(function () { king.classList.remove('is-hit'); }, 180);
          if (ev.damage >= 900) addFloat(W * 0.5, padTop + R * 2.4, '-' + ev.damage + ' HP' + (ev.mult > 1.05 ? (' ×' + ev.mult.toFixed(2)) : '!'), ev.mult > 1.2 ? '#78F0FF' : '#FFE46B', true);
        } else if (ev.type === 'BOSS_ATTACK_EXECUTED') {
          bossAttacked = true;
          applyBoss30Mutation(ev.mutation);
        } else if (ev.type === 'BOSS_STAGGERED') {
          Sound.playRescue();
          triggerShake();
          rally(true, true);
          addRing(W * 0.5, padTop + R * 3.2, '#78F0FF', R * 5.8);
          addFloat(W * 0.5, padTop + R * 3.8, 'PRETUZBRUKUMS! BOSS APMULSIS ×1.5!', '#78F0FF', true);
        } else if (ev.type === 'BOSS_POISE_RESIST') {
          addFloat(W * 0.5, padTop + R * 3.6, 'BOSA LĪDZSVARS!', '#FFE058', true);
        } else if (ev.type === 'BOSS_RECOVERY_OPEN') {
          addFloat(W * 0.5, padTop + R * 3.2, 'BOSS ATVĒRTS ×1.25!', '#FFD658', true);
        } else if (ev.type === 'BOSS_PHASE_TRIGGERED') {
          bossLaugh(true);
          triggerShake();
          addRing(W * 0.5, padTop + R * 3.6, '#FF8848', R * 6.0);
          addFloat(W * 0.5, padTop + R * 4.0, (ev.phaseName || 'FĀZE') + '!', '#FFAE48', true);
        } else if (ev.type === 'BOSS_FINISHER_READY') {
          Sound.playRescue();
          addRing(W * 0.5, padTop + R * 3.2, '#FF5AA8', R * 6.0);
          addFloat(W * 0.5, padTop + R * 3.8, 'PĒDĒJAIS SITIENS GATAVS!', '#FF8AC4', true);
        } else if (ev.type === 'BOSS_FINISHER_TRIGGERED') {
          Sound.playBomb();
          triggerShake();
          rally(true, true);
          setTimeout(function () { if (!closed) rally(true, true); }, 220);
          addSplash(W * 0.5, H * 0.42, 'fx-confetti', R * 7.5);
          addFloat(W * 0.5, padTop + R * 4.0, 'IZŠĶIROŠAIS TRIECIENS!', '#FFE45C', true);
        }
      }
      syncBossHUD();
      refreshArt();
      return bossAttacked;
    }

    function activateSquadCreature(cid) {
      if (!st.boss || !st.boss.isEngine3 || !st.squad || !st.bossBrain || st.phase !== 'play' || st.proj) return;
      if (!st.squad.canUse(cid)) return;
      var res = st.squad.activate(cid, { shotsLeft: st.shots, maxShots: st.maxShots || 24 });
      if (!res) return;
      Sound.playRescue();
      if (res.ability === 'FORGE_WILD') {
        st.activeWild = true;
        if (res.bonusShots > 0) {
          st.shots += res.bonusShots;
          addFloat(cannonX, cannonY - UI_S * 3.0, 'ZELTA ZVAIGZNE UN +' + res.bonusShots + ' ŠĀVIENI!', '#FFE45C', true);
        } else {
          addFloat(cannonX, cannonY - UI_S * 3.0, 'ZELTA ZVAIGZNE IELĀDĒTA!', '#FFE45C', true);
        }
        setDevil('star', 1200);
      } else if (res.ability === 'HAZARD_CLEANSE') {
        var stripped = 0;
        for (var r = 0; r < MAX_ROWS && stripped < res.maxStrip; r++) {
          for (var c = 0; c < rowColsNow(r) && stripped < res.maxStrip; c++) {
            var cl = st.grid[r][c];
            if (cl && (cl.pod || cl.anchor || cl.jelly || cl.ember || cl.chain || cl.choco || cl.crate)) {
              delete cl.pod; delete cl.anchor; delete cl.jelly; delete cl.ember; delete cl.chain; delete cl.choco; delete cl.crate;
              addRing(cellX(r, c), cellY(r), '#FF78C4', R * 3.0);
              addSplash(cellX(r, c), cellY(r), 'fx-stars', R * 3.2);
              stripped++;
            }
          }
        }
        if (stripped > 0) {
          st.gridVer++; st.aimCache = null;
          addFloat(W * 0.5, padTop + R * 3.4, 'ATTĪRĪTI ' + stripped + ' ŠĶĒRŠĻI!', '#FF9AD0', true);
          var evsC = st.bossBrain.onGameplayEvent({ type: 'CREATURE_ABILITY', ability: 'HAZARD_CLEANSE', cleansedDamage: stripped * res.dmgPerHazard }, buildBoardSnapshot());
          processBoss30Events(evsC);
          dropFloating();
        } else {
          addFloat(W * 0.5, padTop + R * 3.4, 'MOŠĶĪŠU SPĒKS! +550 HP', '#FF9AD0', true);
          var evsC2 = st.bossBrain.onGameplayEvent({ type: 'CREATURE_ABILITY', ability: 'HAZARD_CLEANSE', cleansedDamage: 550 }, buildBoardSnapshot());
          processBoss30Events(evsC2);
        }
      } else if (res.ability === 'CATAPULT_VOLLEY') {
        rally(true, true);
        Sound.playBomb();
        triggerShake();
        var evsV = st.bossBrain.onGameplayEvent({ type: 'CREATURE_ABILITY', ability: 'CATAPULT_VOLLEY', baseDamage: res.baseDamage, interruptsWindup: true }, buildBoardSnapshot());
        processBoss30Events(evsV);
      } else if (res.ability === 'TACTICIAN_AIM') {
        st.superAimShots += res.turns || 2;
        st.chillAimTurns = 0;
        addFloat(cannonX, cannonY - UI_S * 3.0, 'TAKTIĶIS: SUPER-MĒRĶIS ×2!', '#7CE8FF', true);
      }
      syncBossHUD();
      syncHUD();
      checkWinLose();
      refreshArt();
    }

    function damageBoss(dmg, big, src) {
      if (!st.boss || st.boss.hp <= 0 || st.mode === 'pro') return;
      if (st.boss.isEngine3 && st.turnBossDmg) {
        var k = src || 'match';
        st.turnBossDmg[k] = (st.turnBossDmg[k] || 0) + dmg;
        return;
      }
      if (st.boss.isEngine3 && st.bossBrain) {
        var evDirect = st.bossBrain.onGameplayEvent({ type: 'CREATURE_ABILITY', ability: 'HAZARD_CLEANSE', cleansedDamage: dmg }, buildBoardSnapshot());
        processBoss30Events(evDirect);
        return;
      }
      var prevHp = st.boss.hp;
      st.boss.hp = Math.max(0, st.boss.hp - dmg);
      if (!st.boss.phaseHalf && prevHp > st.boss.maxHp * 0.5 && st.boss.hp <= st.boss.maxHp * 0.5 && st.boss.hp > 0) {
        st.boss.phaseHalf = true;
        bossLaugh(true);
      }
      syncBossHUD();
      bossBarEl.classList.remove('is-hit'); void bossBarEl.offsetWidth; bossBarEl.classList.add('is-hit');
      king.classList.add('is-hit'); setTimeout(function () { king.classList.remove('is-hit'); }, 180);
      if (big) rally(true, dmg >= 1500);
      if (dmg >= 600) addFloat(W * 0.5, padTop + R * 2.2, '-' + dmg + ' HP!', '#FFE46B', true);
    }
    function pickRandomColorCells(count) {
      var pool = [];
      for (var r = 1; r < MAX_ROWS; r++) {
        for (var c = 0; c < rowColsNow(r); c++) {
          var cell = st.grid[r] && st.grid[r][c];
          if (cell && cell.kind === 'color' && !cell.jelly && !cell.chain && !cell.burn && !cell.choco &&
              (st.lvDef.goalType !== 'color' || cell.color !== st.lvDef.goalColor)) pool.push([r, c]);
        }
      }
      var picked = [];
      while (picked.length < count && pool.length) {
        var idx = Math.max(0, pool.length - 1 - ((gameRandom() * Math.min(pool.length, 14)) | 0));
        picked.push(pool.splice(idx, 1)[0]);
      }
      return picked;
    }
    // Fair boss bubble toss: 1-3 bubbles of ONLY existing board colors, never in bottom 3 danger rows, disabled when shots <= 5
    function bossTossBubbles(count) {
      if (!st.boss || st.boss.hp <= 0 || st.shots <= BOSS_BEHAVIOR.disableAttackBelowShots) return 0;
      var pal = activeColorsOnBoard();
      if (!pal.length) return 0;
      var dangerY = cannonY - Math.max(UI_S * 2.2, R * 3.0);
      var safeMaxY = dangerY - ROW_H * BOSS_BEHAVIOR.safeBottomRows;
      if (snapVersion !== st.gridVer) rebuildFrontier();
      var safeSlots = snapSlots.filter(function (sl) { return cellY(sl[0]) <= safeMaxY; });
      if (!safeSlots.length) return 0;
      var placed = 0;
      for (var i = 0; i < count && safeSlots.length; i++) {
        var idx = (Math.random() * safeSlots.length) | 0;
        var sl = safeSlots.splice(idx, 1)[0];
        if (st.grid[sl[0]][sl[1]]) continue;
        var col = pal[(Math.random() * pal.length) | 0];
        st.grid[sl[0]][sl[1]] = { kind: 'color', color: col };
        var px = cellX(sl[0], sl[1]), py = cellY(sl[0]);
        burst('b-shot', arenaWidth * .11, arenaHeight * .56, arenaLeft + px * boardScale - arenaWidth * .11, arenaTop + py * boardScale - arenaHeight * .56, arenaHeight * .22, 360, i * 90);
        triggerImpactWobble(sl[0], sl[1], 1.1, 0.4, 0.2);
        addRing(px, py, COL_HEX[col] || '#FFE468', R * 2.2);
        placed++;
      }
      if (placed) { st.gridVer++; st.aimCache = null; refreshArt(); Sound.playStick(); }
      return placed;
    }
    function bossCounterAttack() {
      if (!st.boss || st.boss.hp <= 0 || st.phase !== 'play' || st.shots <= BOSS_BEHAVIOR.disableAttackBelowShots) return;
      var ab = st.boss.ability;
      flashBossPose('is-tossing', 980);
      motion(king, [{ transform: 'none' }, { transform: 'scale(1.14) translateY(-8%)' }, { transform: 'scale(.96)' }, { transform: 'none' }], 480);
      triggerShake();
      if (ab === 'kong') {
        if (st.boss.hp > st.boss.maxHp * 0.65) {
          Sound.playBomb();
          pickRandomColorCells(2).forEach(function (pos, i) {
            st.grid[pos[0]][pos[1]] = { kind: 'special', sp: 'bomb' };
            var px = cellX(pos[0], pos[1]), py = cellY(pos[0]);
            burst('b-shot', arenaWidth * .11, arenaHeight * .52, arenaLeft + px * boardScale - arenaWidth * .11, arenaTop + py * boardScale - arenaHeight * .52, arenaHeight * .22, 340, i * 80);
            addSplash(px, py, 'fx-crate', R * 4.0);
          });
          bossTossBubbles(3);
          addFloat(W * 0.5, padTop + R * 3.2, 'BANĀNU KASTE!', '#FFD858', true);
        } else if (st.boss.hp > st.boss.maxHp * 0.3) {
          Sound.playStick();
          pickRandomColorCells(4).forEach(function (pos, i) {
            var cl = st.grid[pos[0]][pos[1]]; if (cl) cl.choco = 2;
            var px = cellX(pos[0], pos[1]), py = cellY(pos[0]);
            burst('b-shot', arenaWidth * .11, arenaHeight * .52, arenaLeft + px * boardScale - arenaWidth * .11, arenaTop + py * boardScale - arenaHeight * .52, arenaHeight * .20, 340, i * 70);
            addSplash(px, py, 'fx-barrel', R * 3.8);
          });
          bossTossBubbles(2);
          addFloat(W * 0.5, padTop + R * 3.2, 'ŠOKOLĀDES MUCA!', '#D48A4C', true);
        } else {
          Sound.playBomb();
          pickRandomColorCells(2).forEach(function (pos, i) {
            st.grid[pos[0]][pos[1]] = { kind: 'spiky' };
            var px = cellX(pos[0], pos[1]), py = cellY(pos[0]);
            burst('b-shot', arenaWidth * .11, arenaHeight * .52, arenaLeft + px * boardScale - arenaWidth * .11, arenaTop + py * boardScale - arenaHeight * .52, arenaHeight * .22, 340, i * 90);
            addSplash(px, py, 'fx-chocosplat', R * 3.8);
          });
          bossTossBubbles(2);
          addFloat(W * 0.5, padTop + R * 3.2, 'DZELOŅAINĀS BUMBAS!', '#FF7A48', true);
        }
        st.gridVer++; st.aimCache = null; refreshArt();
        return;
      }
      // Chapter 1-4 Bosses & Mini-Bosses: punchy visible attacks + flying projectiles!
      var nTarg = st.boss.isMini ? (ab === 'fire' ? 1 : 2) : (ab === 'fire' ? 2 : 3);
      var targets = pickRandomColorCells(nTarg);
      function fireAt(pos, cls) {
        var px = cellX(pos[0], pos[1]), py = cellY(pos[0]);
        burst(cls || 'b-shot', arenaWidth * .11, arenaHeight * .52, arenaLeft + px * boardScale - arenaWidth * .11, arenaTop + py * boardScale - arenaHeight * .52, arenaHeight * .22, 340, 0);
      }
      if (ab === 'toss') {
        bossTossBubbles(3);
        addFloat(W * 0.5, padTop + R * 3.2, 'VAFEĻU ZALVE!', '#FFD858', true);
      } else if (ab === 'banana') {
        targets.slice(0, 2).forEach(function (pos) {
          fireAt(pos, 'b-shot');
          st.grid[pos[0]][pos[1]] = { kind: 'special', sp: 'banana' };
          addSplash(cellX(pos[0], pos[1]), cellY(pos[0]), 'fx-banana-boom', R * 3.6);
        });
        bossTossBubbles(2);
        addFloat(W * 0.5, padTop + R * 3.2, 'BANĀNU SŪTĪJUMS!', '#FFE048', true);
      } else if (ab === 'rock') {
        Sound.playBomb();
        targets.slice(0, 2).forEach(function (pos) {
          fireAt(pos, 'b-shot');
          st.grid[pos[0]][pos[1]] = { kind: 'rock' };
          addSplash(cellX(pos[0], pos[1]), cellY(pos[0]), 'fx-chocosplat', R * 3.6);
        });
        bossTossBubbles(2);
        addFloat(W * 0.5, padTop + R * 3.2, 'ŠOKOLĀDES METEORS!', '#FFAA58', true);
      } else if (ab === 'jelly') {
        Sound.playStick();
        targets.forEach(function (pos) {
          fireAt(pos, 'b-shot');
          var cl = st.grid[pos[0]][pos[1]]; if (cl) cl.jelly = true;
          addSplash(cellX(pos[0], pos[1]), cellY(pos[0]), 'fx-jellysplat', R * 3.6);
        });
        bossTossBubbles(2);
        addFloat(W * 0.5, padTop + R * 3.2, 'LIPĪGĀ ŽELEJA!', '#FF78C4', true);
      } else if (ab === 'fire') {
        Sound.playFlame();
        targets.forEach(function (pos) {
          fireAt(pos, 'b-shot');
          var cl = st.grid[pos[0]][pos[1]]; if (cl) cl.burn = st.boss.isMini ? 3 : 2;
          addSplash(cellX(pos[0], pos[1]), cellY(pos[0]), 'fx-meteor', R * 3.8);
        });
        bossTossBubbles(2);
        addFloat(W * 0.5, padTop + R * 3.2, 'UGUNS ŠĀVIENS!', '#FF7A38', true);
      } else if (ab === 'chain') {
        Sound.playIce();
        targets.forEach(function (pos) {
          fireAt(pos, 'b-frost');
          var cl = st.grid[pos[0]][pos[1]]; if (cl) cl.chain = 1;
          addSplash(cellX(pos[0], pos[1]), cellY(pos[0]), 'fx-icicle', R * 3.6);
        });
        bossTossBubbles(2);
        addFloat(W * 0.5, padTop + R * 3.2, 'SASALUMA VILNIS!', '#82E8FF', true);
      }
      st.gridVer++; st.aimCache = null; refreshArt();
    }
    function unlockAllCages() {
      var unlockedAny = false;
      for (var r = 0; r < MAX_ROWS; r++) {
        for (var c = 0; c < rowColsNow(r); c++) {
          var cell = st.grid[r] && st.grid[r][c];
          if (cell && cell.kind === 'pet' && cell.locked) {
            cell.locked = false;
            unlockedAny = true;
            var px = cellX(r, c), py = cellY(r);
            addSplash(px, py, 'sp-cage-open', R * 3.6);
            addRing(px, py, '#FFE46B', R * 3.4);
          }
        }
      }
      if (unlockedAny) {
        Sound.playRescue();
        addFloat(W * 0.5, padTop + R * 3, 'ATSLĒGA! BŪRIS ATVĒRTS!', '#FFE46B', true);
        st.gridVer++; refreshArt();
      }
    }
    function tickBurningCells() {
      var boom = false;
      for (var r = 0; r < MAX_ROWS; r++) {
        for (var c = 0; c < rowColsNow(r); c++) {
          var cell = st.grid[r] && st.grid[r][c];
          if (cell && cell.burn) {
            cell.burn--;
            if (cell.burn <= 0) {
              delete cell.burn;
              addSplash(cellX(r, c), cellY(r), 'fx-meteor', R * 4.2);
              boom = true;
            }
          }
        }
      }
      if (boom) {
        Sound.playBomb();
        pushCeilingRow();
        addFloat(W * 0.5, padTop + R * 3.6, 'UGUNS SPRĀDZIENS! ↓', '#FF6438', true);
      }
    }
    /* ── Full-Stage Atmospheric Weather Engine (Rain, Thunder, Snow, Wind across 100% width!) ── */
    var cabEl = root.querySelector('.mk-bub-cab');
    var submerged = false;
    function enterScene(scene) {
      cabEl.dataset.ch = scene;
      submerged = scene === '2' || scene === 'casual';
      if (submerged && !sprites.koi) {
        var koi = sprites.koi = new Image();
        koi.onload = refreshArt;
        koi.src = 'assets/club/icons/golden_fish.webp';
      }
      if (submerged && wx.kind !== 'clear') setWeather('clear');
      boardVersion = -1;
    }
    var wxCv = root.querySelector('.mk-bub-wx');
    var wxCtx = wxCv.getContext('2d');
    var wxW = 960, wxH = 440, wxDpr = 1;
    var wxTagEl = root.querySelector('.mk-bub-wxtag');
    var WX_LABELS = { rain: '🌧️ Lietus', thunder: '⚡ Negaiss', snow: '❄️ Sniegs', wind: '🌪️ Vējš' };
    var wx = {
      kind: 'clear', timer: 0, nextCheck: 10 + Math.random() * 6, duration: 0, totalDur: 22,
      alpha: 0, flash: 0, boltT: 0, boltX: 0.5, boltKind: 'wx-bolt-blue', boltNext: 0,
      parts: [], splashes: [], gusts: [], goldDrop: null, hadFirst: false
    };
    function resizeWx() {
      var sw = stageEl.clientWidth || 640, sh = stageEl.clientHeight || 360;
      wxW = sw; wxH = sh;
      wxDpr = lowSpec ? 1 : Math.min(1.5, window.devicePixelRatio || 1);
      var pw = Math.max(1, Math.round(sw * wxDpr)), ph = Math.max(1, Math.round(sh * wxDpr));
      if (wxCv.width !== pw || wxCv.height !== ph) { wxCv.width = pw; wxCv.height = ph; }
    }
    function spawnWxParticle(kind, randomPos) {
      var ww = wxW || 900, wh = wxH || 420;
      if (kind === 'rain' || kind === 'thunder') {
        var near = Math.random() < 0.38;
        return {
          x: randomPos ? Math.random() * (ww + 140) : Math.random() * (ww + 180) - 20,
          y: randomPos ? Math.random() * wh : -20 - Math.random() * 60,
          vx: (near ? -155 : -95) - Math.random() * 45,
          vy: (near ? 660 : 440) + Math.random() * 180,
          len: near ? (22 + Math.random() * 14) : (12 + Math.random() * 8),
          w: near ? 1.55 : 0.95,
          a: near ? (0.48 + Math.random() * 0.28) : (0.22 + Math.random() * 0.22),
          near: near
        };
      }
      if (kind === 'snow') {
        var big = Math.random() < 0.26;
        return {
          x: Math.random() * ww, y: randomPos ? Math.random() * wh : -12 - Math.random() * 40,
          vx: -18 + Math.random() * 36, vy: big ? (52 + Math.random() * 34) : (26 + Math.random() * 28),
          r: big ? (4.2 + Math.random() * 3.2) : (1.8 + Math.random() * 2.2),
          ph: Math.random() * 6.28, amp: 16 + Math.random() * 26,
          a: big ? (0.55 + Math.random() * 0.32) : (0.42 + Math.random() * 0.42),
          big: big
        };
      }
      // wind: soft translucent sakura/candy petals + curved ribbon gusts
      var cols = ['#ffadd2', '#ffe48c', '#b4f4a8', '#ffd09c', '#fff4e6'];
      return {
        x: randomPos ? Math.random() * ww : -24 - Math.random() * 80,
        y: Math.random() * wh,
        vx: 260 + Math.random() * 220, vy: -24 + Math.random() * 52,
        r: 3.2 + Math.random() * 3.0, rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 7,
        ph: Math.random() * 6.28, col: cols[(Math.random() * cols.length) | 0],
        a: 0.50 + Math.random() * 0.35
      };
    }
    function spawnWindGust(randomPos) {
      var ww = wxW || 900, wh = wxH || 420;
      return {
        x: randomPos ? Math.random() * ww : -180 - Math.random() * 140,
        y: wh * (0.14 + Math.random() * 0.72),
        len: 120 + Math.random() * 130,
        amp: 12 + Math.random() * 18,
        vx: 380 + Math.random() * 220,
        a: 0.22 + Math.random() * 0.22,
        ph: Math.random() * 6.28
      };
    }
    function strikeLightning() {
      wx.flash = 0.36;
      wx.boltT = 0.42;
      // Strike strictly in the left or right valley sky (NEVER over the center bubble board!)
      wx.boltX = Math.random() < 0.5 ? (wxW || 900) * 0.11 : (wxW || 900) * 0.89;
      wx.boltKind = Math.random() < 0.55 ? 'wx-bolt-blue' : 'wx-bolt-gold';
      wx.boltNext = 4.4 + Math.random() * 3.2;
      cabEl.classList.add('is-flash');
      setTimeout(function () { cabEl.classList.remove('is-flash'); }, 125);
      Sound.playThunder();
      triggerShake();
      if (st.boss && st.boss.hp > 0 && st.phase === 'play') {
        st.boss.cd = Math.min(st.boss.cdMax + 1, st.boss.cd + 1);
        syncBossHUD();
        king.classList.add('is-hit'); setTimeout(function () { king.classList.remove('is-hit'); }, 320);
        motion(king, [{ transform: 'none' }, { transform: 'translateX(-12%) rotate(-12deg) scale(.92)' }, { transform: 'none' }], 520);
        addFloat(W * 0.5, padTop + R * 3.2, 'ZIBENS! BOSS APMULSA!', '#A8E8FF', true);
      }
    }
    function setWeather(kind) {
      if (submerged) kind = 'clear';
      resizeWx();
      if (!kind || kind === 'clear') {
        wx.kind = 'clear'; wx.duration = 0; wx.alpha = 0; wx.flash = 0; wx.boltT = 0;
        wx.parts = []; wx.splashes = []; wx.gusts = []; wx.goldDrop = null; wx.timer = 0;
        wx.nextCheck = 22 + Math.random() * 12;
        cabEl.removeAttribute('data-wx');
        if (wxTagEl) wxTagEl.hidden = true;
        wxCtx.clearRect(0, 0, wxCv.width, wxCv.height);
        return;
      }
      wx.kind = kind;
      wx.hadFirst = true;
      wx.totalDur = 18 + Math.random() * 8;
      wx.duration = wx.totalDur;
      wx.alpha = 0.15;
      wx.parts = []; wx.splashes = []; wx.gusts = []; wx.goldDrop = null;
      cabEl.dataset.wx = kind;
      if (wxTagEl) { wxTagEl.textContent = WX_LABELS[kind] || kind; wxTagEl.hidden = false; }
      var cnt = lowSpec
        ? (kind === 'snow' ? 36 : kind === 'wind' ? 22 : 52)
        : (kind === 'snow' ? 84 : kind === 'wind' ? 42 : 115);
      for (var i = 0; i < cnt; i++) wx.parts.push(spawnWxParticle(kind, true));
      if (kind === 'wind') {
        for (var g = 0; g < (lowSpec ? 5 : 9); g++) wx.gusts.push(spawnWindGust(true));
      }
      if (kind === 'thunder') strikeLightning();
      else Sound.playWeatherAmb(kind);
      wake();
    }
    function cycleWeather() {
      var order = ['clear', 'rain', 'thunder', 'snow', 'wind'];
      var idx = order.indexOf(wx.kind);
      setWeather(order[(idx + 1) % order.length]);
    }
    if (wxTagEl) wxTagEl.addEventListener('click', function () { Sound.playClick(); cycleWeather(); });
    function updateWeather(dt) {
      if (submerged || reduced || st.daily || !ovEl.hidden || !menuEl.hidden || st.phase !== 'play') return;
      if (wx.flash > 0) wx.flash = Math.max(0, wx.flash - dt * 4.2);
      if (wx.boltT > 0) wx.boltT = Math.max(0, wx.boltT - dt);
      if (wx.kind === 'clear') {
        wx.timer += dt;
        if (wx.timer >= wx.nextCheck) {
          wx.timer = 0;
          wx.nextCheck = 20 + Math.random() * 12;
          if (Math.random() < (wx.hadFirst ? 0.65 : 0.88)) {
            var pool = ['rain', 'thunder', 'snow', 'wind'];
            if (st.chapter && st.chapter.id === 4 && Math.random() < 0.5) setWeather('snow');
            else setWeather(pool[(Math.random() * pool.length) | 0]);
          }
        }
        return;
      }
      wx.duration -= dt;
      if (wx.duration <= 0) { setWeather('clear'); return; }
      var fadeIn = Math.min(1, (wx.totalDur - wx.duration) / 1.1);
      var fadeOut = Math.min(1, wx.duration / 1.8);
      wx.alpha = Math.min(fadeIn, fadeOut);
      var ww = wxW || 900, wh = wxH || 420;
      if (wx.kind === 'thunder') {
        wx.boltNext -= dt;
        if (wx.boltNext <= 0 && wx.duration > 2.2) strikeLightning();
      }
      if (wx.kind === 'rain' && !wx.goldDrop && Math.random() < dt * 0.25) {
        wx.goldDrop = { x: padX + R * 3 + Math.random() * (W - padX * 2 - R * 6), y: padTop + R * 2, vy: 56, life: 1 };
      }
      if (wx.goldDrop) {
        wx.goldDrop.y += wx.goldDrop.vy * dt;
        if (st.proj && Math.hypot(st.proj.x - wx.goldDrop.x, st.proj.y - wx.goldDrop.y) < R * 2.8) {
          st.score += 50;
          Sound.playDrop(4);
          addRing(wx.goldDrop.x, wx.goldDrop.y, '#FFE45C', R * 3.0);
          addFloat(wx.goldDrop.x, wx.goldDrop.y, '+50 ZELTA PILIENS!', '#FFE46B', true);
          wx.goldDrop = null; syncHUD();
        } else if (wx.goldDrop.y > cannonY + 12) wx.goldDrop = null;
      }
      for (var i = 0; i < wx.parts.length; i++) {
        var pt = wx.parts[i];
        if (wx.kind === 'snow') {
          pt.ph += dt * 1.9;
          pt.x += (pt.vx + Math.sin(pt.ph) * pt.amp) * dt;
          pt.y += pt.vy * dt;
          if (pt.y > wh + 14 || pt.x < -20 || pt.x > ww + 20) wx.parts[i] = spawnWxParticle('snow', false);
        } else if (wx.kind === 'wind') {
          pt.ph += dt * 4.2;
          pt.x += pt.vx * dt; pt.y += (pt.vy + Math.sin(pt.ph) * 42) * dt; pt.rot += pt.vr * dt;
          if (pt.x > ww + 34) wx.parts[i] = spawnWxParticle('wind', false);
        } else {
          pt.x += pt.vx * dt; pt.y += pt.vy * dt;
          if (pt.y > wh - 18) {
            if (pt.near && wx.splashes.length < (lowSpec ? 7 : 16) && Math.random() < 0.28) {
              wx.splashes.push({ x: Math.max(12, Math.min(ww - 12, pt.x)), y: wh - 8 - Math.random() * 26, life: 1 });
            }
            wx.parts[i] = spawnWxParticle(wx.kind, false);
          }
        }
      }
      for (var g = 0; g < wx.gusts.length; g++) {
        wx.gusts[g].x += wx.gusts[g].vx * dt;
        wx.gusts[g].ph += dt * 5;
        if (wx.gusts[g].x > ww + 120) wx.gusts[g] = spawnWindGust(false);
      }
      for (var si = wx.splashes.length - 1; si >= 0; si--) {
        wx.splashes[si].life -= dt * 3.0;
        if (wx.splashes[si].life <= 0) wx.splashes.splice(si, 1);
      }
    }
    function drawWeatherFull() {
      // setWeather clears the surface when a storm ends.
      if (wx.kind === 'clear' && wx.flash <= 0) return;
      wxCtx.clearRect(0, 0, wxCv.width, wxCv.height);
      var ctx = wxCtx, ww = wxW, wh = wxH;
      ctx.save();
      ctx.scale(wxDpr, wxDpr);
      if (wx.kind === 'rain' || wx.kind === 'thunder') {
        // Layered tapered rain streaks across 100% of screen width (castles + board + cliffs!)
        ctx.lineCap = 'round';
        for (var i = 0; i < wx.parts.length; i++) {
          var p = wx.parts[i];
          var dx = p.vx * 0.032, dy = p.len;
          var grd = ctx.createLinearGradient(p.x, p.y, p.x + dx, p.y + dy);
          grd.addColorStop(0, 'rgba(186, 228, 255, 0)');
          grd.addColorStop(1, 'rgba(220, 244, 255,' + (p.a * wx.alpha).toFixed(3) + ')');
          ctx.strokeStyle = grd;
          ctx.lineWidth = p.w;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + dx, p.y + dy);
          ctx.stroke();
        }
        for (var si = 0; si < wx.splashes.length; si++) {
          var sp = wx.splashes[si];
          ctx.globalAlpha = Math.max(0, sp.life * wx.alpha * 0.85);
          drawSprite('wx-splash', sp.x, sp.y, 44 * (1.25 - sp.life * 0.35), 18, ctx);
        }
        if (wx.kind === 'thunder') {
          ctx.globalAlpha = wx.alpha * 0.88;
          // Storm clouds ONLY in left & right side sky wings — NEVER over center bubbles!
          drawSprite('wx-cloud', ww * 0.09, 26, 150, 52, ctx);
          drawSprite('wx-cloud', ww * 0.91, 28, 155, 54, ctx);
          if (wx.boltT > 0) {
            ctx.globalAlpha = Math.min(1, wx.boltT * 4.5);
            drawSprite(wx.boltKind, wx.boltX, 148, 190, 240, ctx);
          }
        }
      } else if (wx.kind === 'snow') {
        // Soft glowing bokeh snowflakes + real crystal flake clusters edge-to-edge!
        ctx.globalAlpha = wx.alpha * 0.65;
        drawSprite('wx-snow-swirl', ww * 0.14, wh * 0.30, 170, 58, ctx);
        drawSprite('wx-snow-flakes', ww * 0.86, wh * 0.24, 118, 58, ctx);
        drawSprite('wx-snow-flakes', ww * 0.22, wh * 0.62, 92, 46, ctx);
        for (var s2 = 0; s2 < wx.parts.length; s2++) {
          var f = wx.parts[s2];
          var fa = f.a * wx.alpha;
          var sg = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
          sg.addColorStop(0, 'rgba(255, 255, 255,' + fa.toFixed(3) + ')');
          sg.addColorStop(0.55, 'rgba(224, 246, 255,' + (fa * 0.68).toFixed(3) + ')');
          sg.addColorStop(1, 'rgba(210, 240, 255, 0)');
          ctx.fillStyle = sg;
          ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
        }
      } else if (wx.kind === 'wind') {
        // Graceful curved translucent wind ribbons + drifting sprite gusts & blossom petals!
        ctx.lineCap = 'round';
        for (var g = 0; g < wx.gusts.length; g++) {
          var gu = wx.gusts[g];
          var gg = ctx.createLinearGradient(gu.x - gu.len, gu.y, gu.x, gu.y);
          gg.addColorStop(0, 'rgba(255, 248, 232, 0)');
          gg.addColorStop(0.5, 'rgba(255, 248, 232,' + (gu.a * wx.alpha).toFixed(3) + ')');
          gg.addColorStop(1, 'rgba(255, 248, 232, 0)');
          ctx.strokeStyle = gg;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(gu.x - gu.len, gu.y + Math.sin(gu.ph) * gu.amp * 0.5);
          ctx.bezierCurveTo(
            gu.x - gu.len * 0.65, gu.y - gu.amp,
            gu.x - gu.len * 0.30, gu.y + gu.amp,
            gu.x, gu.y - Math.sin(gu.ph) * gu.amp * 0.4
          );
          ctx.stroke();
        }
        ctx.globalAlpha = wx.alpha * 0.52;
        // Keep wind-leaves & snow-swirls purely in the sky background behind bubbles!
        drawSprite('wx-wind-leaves', (st.time * 165) % (ww + 240) - 120, wh * 0.82, 165, 52, ctx);
        for (var w2 = 0; w2 < wx.parts.length; w2++) {
          var wp = wx.parts[w2];
          ctx.save();
          ctx.globalAlpha = wp.a * wx.alpha;
          ctx.translate(wp.x, wp.y);
          ctx.rotate(wp.rot);
          ctx.fillStyle = wp.col;
          ctx.beginPath();
          ctx.moveTo(-wp.r, 0);
          ctx.quadraticCurveTo(0, -wp.r * 0.9, wp.r, 0);
          ctx.quadraticCurveTo(0, wp.r * 0.75, -wp.r, 0);
          ctx.fill();
          ctx.restore();
        }
      }
      if (wx.flash > 0) {
        ctx.globalAlpha = Math.min(0.28, wx.flash);
        ctx.fillStyle = '#E8F6FF';
        ctx.fillRect(0, 0, ww, wh);
      }
      ctx.restore();
    }

    function openStartMenu() {
      returnToMenu = true;
      bannerEl.classList.remove('is-in');
      ovEl.classList.remove('is-entry');
      ovEl.hidden = true;
      whoMode = 'menu';
      var curLv = Math.min(levels.length, Math.max(1,prog.unlocked || 1));
      var casRec = prog.proBest ? ('Rekords: ' + prog.proBest.toLocaleString('lv')) : 'ATSLĀBINOŠI';
      menuEl.innerHTML =
        '<img class="mk-bub-mascot is-l" src="' + ART + 'menu-devil.webp?v=1" alt="">'
        + '<img class="mk-bub-mascot is-r" src="' + ART + 'menu-pinky.webp?v=1" alt="">'
        + '<div class="mk-bub-mhead">'
          + '<button type="button" class="mk-bub-mwho" data-menu="who" title="Mainīt spēlētāju"><i>' + faceHtml(player) + '</i><span>' + esc(player ? shortName(player) : 'Spēlētājs') + '</span></button>'
          + '<div class="mk-bub-mlogo"><span>SALDUMU BURBUĻI</span></div>'
        + '</div>'
        + '<div class="mk-bub-mcards">'
          + '<div class="mk-bub-mcard is-camp" data-menu="campaign" role="button" tabindex="0">'
            + '<div class="mk-bub-mcard-title">KAMPAŅA</div>'
            + '<div class="mk-bub-mcard-art"><img class="mk-bub-mprev" src="' + ART + 'menu-prev-camp.webp?v=1" alt=""><span class="mk-bub-mcard-badge">' + curLv + ' / ' + levels.length + '</span><img class="mk-bub-mcard-stars" src="' + ART + 'menu-stars.webp?v=1" alt=""></div>'
            + '<div class="mk-bub-mcard-rib"><span>Pieci salu sargi</span></div>'
            + '<span class="mk-bub-mplay">SPĒLĒT</span>'
          + '</div>'
          + '<div class="mk-bub-mcard is-casual" data-menu="casual" role="button" tabindex="0">'
            + '<div class="mk-bub-mcard-title">ATPŪTA</div>'
            + '<div class="mk-bub-mcard-art"><img class="mk-bub-mprev" src="' + ART + 'menu-prev-casual.webp?v=1" alt=""><span class="mk-bub-mcard-badge">' + esc(casRec) + '</span></div>'
            + '<div class="mk-bub-mcard-rib"><span>Bez laika limita</span></div>'
            + '<span class="mk-bub-mplay">SPĒLĒT</span>'
          + '</div>'
        + '</div>'
        + '<div class="mk-bub-mfoot">'
          + (hasRound && st.phase === 'play' ? '<button type="button" class="mk-bub-mpill" data-menu="resume">Turpināt</button>' : '')
          + '<button type="button" class="mk-bub-mpill" data-menu="map" title="Kampaņas karte"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/></svg><span>Karte</span></button>'
          + '<button type="button" class="mk-bub-mpill" data-menu="board" title="Rekordi"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 4h12v5a6 6 0 0 1-12 0z M6 6H2q0 7 5 7 M18 6h4q0 7-5 7 M12 15v5 M8 21h8"/></svg><span>Rekordi</span></button>'
          + '<button type="button" class="mk-bub-mpill' + (Sound.isMuted() ? ' is-muted' : '') + '" data-menu="sound" title="Skaņa"><svg viewBox="0 0 24 24" fill="currentColor">' + (Sound.isMuted() ? '<path d="M16.5 12A4.5 4.5 0 0 0 14 7.97v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.8 8.8 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a9 9 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4 9.91 6.09 12 8.18V4z"/>' : '<path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/>') + '</svg><span>' + (Sound.isMuted() ? 'Klusums' : 'Skaņa') + '</span></button>'
        + '</div>';
      menuEl.hidden = false;
    }
    function closeStartMenu() {
      menuEl.hidden = true;
      if (whoMode === 'menu') whoMode = null;
    }
    function thaw() {
      if (!st.chill) return;
      delete st.chill.frozen;
      st.chill=null;st.gridVer++;st.aimCache=null;
    }
    function creditBank() {
      if (st.banks === 2) return;
      st.banks++;
      if (st.banks === 2) {
        st.inv.flame++;
        Sound.playRescue();
        addFloat(W/2,cannonY-92,'Izglābts! +1 ugunslode','#fff8ab',true);
      } else {
        Sound.playIce();
        addFloat(W/2,cannonY-92,'Rikošets 1/2','#afffff',true);
      }
    }

    function syncWhoBtn() {
      var ic = whoBtn.querySelector('i'), sp = whoBtn.querySelector('span');
      if (player) {
        ic.innerHTML = faceHtml(player);
        sp.textContent = shortName(player);
        whoBtn.title = 'Spēlē ' + player + ' (mainīt spēlētāju)';
      } else {
        ic.textContent = '?';
        sp.textContent = 'Vārds';
        whoBtn.title = 'Izvēlies savu vārdu rekordiem!';
      }
    }
    syncWhoBtn();

    function syncMuteIcon() {
      var m = Sound.isMuted();
      muteBtn.setAttribute('aria-pressed',String(!m));
      muteBtn.title = m ? 'Ieslēgt skaņu (M)' : 'Izslēgt skaņu (M)';
      muteBtn.innerHTML = m
        ? '<svg viewBox="0 0 24 24"><path d="M16.5 12A4.5 4.5 0 0 0 14 7.97v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.8 8.8 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a9 9 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4 9.91 6.09 12 8.18V4z"/></svg>'
        : '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>';
    }
    syncMuteIcon();

    /* Board geometry */
    // One world for every player. Resizes change only the camera and its backing store.
    // Never reflow a live puzzle on resize. Narrow windows start on an 11-column board.
    var touchLayout = matchMedia('(pointer:coarse)').matches && Math.min(window.innerWidth,window.innerHeight) < 600;
    var mobile = touchLayout;
    var COLS=mobile ? 11 : 20, W=mobile ? 224 : 400, H=mobile ? 350 : 274;
    var padX=4, padTop=4, UI_S=14, pedH=19;
    var fieldEl=root.querySelector('.mk-bub-field'), cropRows=0;
    var R=(W-padX*2)/(2*COLS), ROW_H=R*Math.sqrt(3);
    var cannonX=W/2, cannonY=H-31, dpr=1, cvRect=null, pedGrad;
    function refreshCvRect() { cvRect = cv.getBoundingClientRect(); }
    // Choose the hex lattice once per deal. Resizing only changes the camera.
    function setLane(compact) {
      tipEl.hidden=true;
      hasRound = true; returnToMenu = false; whoMode = null;
      mobile = touchLayout || (root.clientWidth>0 && root.clientWidth<380);
      COLS = mobile || compact ? 11 : 20;
      W = COLS === 11 ? 224 : 400;
      R = (W - padX * 2) / (2 * COLS);
      ROW_H = R * Math.sqrt(3);
      cannonX = W / 2;
      setWeather('clear');
      st.aimCache = null;
      st.hoverAim = false;
      st.openingGuide = false; st.burst=null;
      st.swapAnim = null;
      st.scrollY = st.maxScrollY = st.targetScrollY = 0;
    }
    function resize() {
      var cab = root.querySelector('.mk-bub-cab');
      var space = root.classList.contains('in-calendar') ? parseFloat(getComputedStyle(mount).getPropertyValue('--wctl-w')) || 100 : 0;
      root.classList.toggle('is-stacked', cab.clientWidth - space < 655);
      root.style.setProperty('--clearance', space+'px');
      arenaWidth=stageEl.clientWidth; arenaHeight=stageEl.clientHeight;
      if (!arenaWidth || !arenaHeight) return;
      // Keep square world pixels even when the host changes the height independently.
      cropRows = 0;
      var minH = st.lvDef.compact ? 253 : mobile ? 340 : 274;
      var fraction = COLS === 11 ? .89 : arenaWidth < 600 ? .91 : .76;
      var scale = Math.min((arenaWidth * fraction) / W, arenaHeight / minH);
      var fw = scale * W;
      H = Math.max(minH, Math.round(arenaHeight / scale));
      st.aimCache = null;
      cannonY = H - 30;
      var fh = arenaHeight;
      arenaLeft = Math.max(0, (arenaWidth - fw) / 2);
      arenaTop = 0;
      boardScale = scale;
      root.classList.toggle('is-tight', arenaLeft < 56);
      root.classList.toggle('has-boss-space', arenaLeft >= 148);
      root.style.setProperty('--hint-y', Math.round(fh - 87*scale - 10)+'px');
      root.style.setProperty('--wing', Math.round(arenaLeft) + 'px');
      stageEl.style.setProperty('--field-h', fh + 'px');
      stageEl.style.setProperty('--field-w', fw + 'px');
      // Always render crisp retina resolution (min 2x on desktop, 1.5x on lowSpec) — board canvas is cached!
      var density = lowSpec ? Math.min(1.75, Math.max(1.5, window.devicePixelRatio || 1.5)) : Math.min(2.5, Math.max(2, window.devicePixelRatio || 2));
      var pixels = Math.max(1, Math.min(lowSpec ? 960 : 1920, Math.round(fw * density)));
      var pixelsH = Math.max(1, Math.ceil(H * (pixels / W)));
      dpr = pixels / W;
      stageEl.style.setProperty('--board-w', fw + 'px');
      stageEl.style.setProperty('--board-h', fh + 'px');
      if (cv.width !== pixels || cv.height !== pixelsH || !pedGrad) {
        layer.width = cv.width = pixels;
        layer.height = cv.height = pixelsH;
        board.imageSmoothingEnabled = front.imageSmoothingEnabled = true;
        board.imageSmoothingQuality = front.imageSmoothingQuality = 'high';
        pedGrad = front.createLinearGradient(0, H - pedH, 0, H);
        pedGrad.addColorStop(0, '#fff5ff'); pedGrad.addColorStop(.45, '#ffcee0'); pedGrad.addColorStop(1, '#da72ac');
      }
      updateScrollTarget(false);
      refreshCvRect();
      resizeWx();
      refreshArt();
    }

    function rowColsNow(r) { return ((r + st.rowShift) & 1) ? COLS - 1 : COLS; }
    function cellX(r, c) { return padX + R + c * (2 * R) + (((r + st.rowShift) & 1) ? R : 0); }
    function dropYOff() {
      if (!st.dropAnim) return 0;
      var u = 1 - st.dropAnim;
      return -ROW_H * Math.pow(1 - u, 3) + Math.sin(u * Math.PI) * 2.2;
    }
    function cellY(r) { return padTop + R + r * ROW_H - st.scrollY + dropYOff(); }

    /* ── Game State ── */
    var st = {
      lvDef: FALLBACK_LEVEL,
      grid: [],
      score: 0,
      shots: 18,
      goalProg: 0,
      goalTotal: 55,
      topInitial: 10,
      active: 'red',
      next: 'blue',
      angle: 0,
      drawAngle: 0,
      aiming: false,
      hoverAim: false,
      cancelled: false,
      queuedShot: null,
      aimCache: null,
      gridVer: 0,
      proj: null,
      falling: [],
      rescues: [],
      splashes: [],
      rings: [],
      sparks: [],
      popFx: [],
      wobbles: [],
      floats: [],
      beams: [],
      bonusStars: [],
      scrollY: 0,
      targetScrollY: 0,
      maxScrollY: 0,
      recoil: 0,
      devilPose: 'aim',
      devilUntil: 0,
      swapAnim: 0,
      boost: null,
      freeFlame: false,
      superAimShots: 0,
      inv: { bomb: 2, flame: 2, aim: 2 },
      mode: 'levels', // 'levels' | 'pro'
      streak: 0,
      proDropTimer: 15,
      phase: 'play',
      bonusTimer: 0,
      missCount: 0,
      missLimit: 6,
      missLeft: 6,
      dropAnim: 0,
      flyer: null,
      flyerNext: 6,
      rowShift: 0,
      time: 0
    };
    function casualMaxMisses() {
      return st.score >= 30000 ? 4 : st.score >= 10000 ? 5 : 6;
    }

    function hexNeighbors(r, c) {
      var out = [];
      var odd = ((r + st.rowShift) & 1) === 1;
      var dirs = odd
        ? [[0, -1], [0, 1], [-1, 0], [-1, 1], [1, 0], [1, 1]]
        : [[0, -1], [0, 1], [-1, -1], [-1, 0], [1, -1], [1, 0]];
      for (var i = 0; i < dirs.length; i++) {
        var nr = r + dirs[i][0], nc = c + dirs[i][1];
        if (nr >= 0 && nr < MAX_ROWS && nc >= 0 && nc < rowColsNow(nr)) out.push([nr, nc]);
      }
      return out;
    }

    function countRemainingBubbles() {
      var n = 0;
      for (var r = 0; r < MAX_ROWS; r++) {
        if (!st.grid[r]) continue;
        for (var c = 0; c < rowColsNow(r); c++) if (st.grid[r][c]) n++;
      }
      return n;
    }

    function countTopOccupied() {
      if (!st.grid[0]) return 0;
      var n = 0;
      for (var c = 0; c < st.grid[0].length; c++) if (st.grid[0][c]) n++;
      return n;
    }

    function activeColorsOnBoard() {
      var set = {}, arr = [];
      for (var r = 0; r < MAX_ROWS; r++) {
        if (!st.grid[r]) continue;
        for (var c = 0; c < rowColsNow(r); c++) {
          var cell = st.grid[r][c];
          if (cell && cell.kind === 'color' && !set[cell.color]) { set[cell.color] = 1; arr.push(cell.color); }
        }
      }
      if (!arr.length) {
        for (var i = 0; i < (st.lvDef.colors || 4); i++) arr.push(COLORS[i]);
      }
      return arr;
    }

    // Sample the lower silhouette, without counting colours buried behind ice.
    // Keep an already advertised colour as long as it still exists on the board.
    function exposedColors() {
      var pool = [];
      for (var c = 0; c < COLS; c++) {
        for (var r = MAX_ROWS - 1; r >= 0; r--) {
          var item = st.grid[r][c];
          if (!item) continue;
          if (item.kind === 'color' && pool.indexOf(item.color) < 0) pool.push(item.color);
          break;
        }
      }
      return pool;
    }

    // Keep cosmetic randomness (sparks, audio, etc.) out of the daily puzzle & boss fights.
    function gameRandom() {
      if (st.queueRng) return st.queueRng();
      if (!st.daily) return Math.random();
      st.seed = (Math.imul(st.seed,1664525) + 1013904223) >>> 0;
      return st.seed / 4294967296;
    }

    function pickSmartColor(avoid) {
      var pool = exposedColors();
      if (!pool.length || (pool.length === 1 && pool[0] === avoid)) pool = activeColorsOnBoard();
      if (avoid && pool.length > 1) pool = pool.filter(function (c) { return c !== avoid; });
      return pool[Math.floor(gameRandom()*pool.length)];
    }

    function ensureAmmoSmart() {
      var pool = activeColorsOnBoard();
      if (pool.indexOf(st.active) < 0) st.active = pickSmartColor(st.next);
      if (pool.indexOf(st.next) < 0 || (st.next === st.active && pool.length > 1)) st.next = pickSmartColor(st.active);
    }

    function setDevil(pose, ms) {
      st.devilPose = pose;
      st.devilUntil = ms > 0 ? st.time + ms / 1000 : 0;
    }

    function triggerShake() {
      if (lowSpec || reduced) return;
      root.classList.remove('is-shake');
      void root.offsetWidth;
      root.classList.add('is-shake');
    }

    function missionSummary(def) {
      if (st.boss) return { icon: st.boss.img+'.webp', title: 'Sakauj ' + (st.boss.acc || st.boss.name) + '!', short: st.boss.isMini ? 'Mini-Boss' : 'Boss' };
      if (def.goalType === 'sun') return { icon:'hud-star.webp',title:'Trāpi blakus zvaigznei, lai palaistu starus!',short:'Iededz' };
      if (def.goalType === 'drop') return { icon:'b-blue.webp',title:'Pārrauj savienojumus, lai burbuļi nokristu!',short:'Nogāz' };
      if (def.goalType === 'rescue') return { icon: 'pet-green.webp', title: 'Izglāb ' + def.goalTarget + ' mošķīšus!', short: 'Glāb' };
      if (def.goalType === 'ice') return { icon: 'obs-ice.webp', title: 'Sagrauj ' + def.goalTarget + ' ledus blokus!', short: 'Salauz' };
      if (def.goalType === 'color') return { icon: 'b-' + (def.goalColor || 'red') + '.webp', title: 'Savāc ' + def.goalTarget + ' ' + (COL_LV[def.goalColor] || '') + '!', short: 'Savāc' };
      if (def.goalType === 'top') return { icon: 'hud-star.webp', title: 'Atbrīvo ' + def.goalTarget + ' augšas šūnas!', short: 'Augšā' };
      return { icon: 'b-pink.webp', title: 'Notīri visu laukumu!', short: 'Notīri' };
    }

    function showBanner(def) {
      var intro = {top:'Atbrīvo augšējo rindu',sun:'Trāpi blakus zvaigznei',drop:'Pārrauj tiltu virs pudura',ice:'Trāpi grupās pie ledus',rescue:'Atbrīvo mošķīšus'};
      tipEl.textContent = st.boss ? st.boss.name : def.id===1 && !st.daily ? 'Saliec trīs vienā krāsā' : intro[def.goalType] || '';
      tipEl.hidden = !tipEl.textContent;
      clearTimeout(bannerT);
      bannerEl.classList.remove('is-in');
    }

    function currentGoalText() {
      if (st.boss) return Math.ceil((st.boss.hp / st.boss.maxHp) * 100) + '%';
      var gt = st.lvDef.goalType;
      if (gt === 'clear') return String(countRemainingBubbles());
      if (gt === 'top') {
        var opened = Math.max(0, st.topInitial - countTopOccupied());
        return Math.min(st.goalTotal, opened) + '/' + st.goalTotal;
      }
      return Math.min(st.goalTotal, st.goalProg) + '/' + st.goalTotal;
    }

    function isGoalMet() {
      if (st.boss) return st.boss.hp <= 0;
      var gt = st.lvDef.goalType;
      if (countRemainingBubbles() === 0) return true;
      if (gt === 'clear') return false;
      if (gt === 'top') return (st.topInitial - countTopOccupied()) >= st.goalTotal;
      return st.goalProg >= st.goalTotal;
    }

    function syncHUD() {
      lastPaint = 0; wake();
      root.classList.toggle('is-pro', st.mode === 'pro');
      updateFriends();
      scoreEl.textContent = st.score.toLocaleString('lv');
      modeBtns.forEach(function (b) { b.classList.toggle('is-on', b.dataset.mode === st.mode); b.setAttribute('aria-pressed',String(b.dataset.mode === st.mode)); });
      if (st.mode === 'pro') {
        goalEl.hidden = false;
        goalEl.querySelector('span').textContent='Vilnis';
        goalEl.classList.remove('is-hard');
        goalEl.title='Notīri laukumu, lai tiktu nākamajā vilnī';
        if (goalImg.dataset.icon!=='b-blue.webp') {
          goalImg.src=ART+'b-blue.webp?v=1';
          goalImg.dataset.icon='b-blue.webp';
        }
        goalNum.textContent=String(st.wave);
        lvBtn.hidden = true;
        shotsEl.hidden = true;
      } else {
        goalEl.hidden = false;
        lvBtn.hidden = false;
        shotsEl.hidden = false;
        var m = missionSummary(st.lvDef);
        if (goalImg.dataset.icon !== m.icon) { goalImg.dataset.icon = m.icon; goalImg.src = ART + m.icon + '?v=1'; }
        goalNum.textContent = currentGoalText();
        goalEl.title = m.title;
        goalEl.querySelector('span').textContent = st.boss ? 'Sargs' : m.short;
        goalEl.classList.toggle('is-hard', !!st.lvDef.hard);
        lvNum.textContent = st.daily ? 'Dienas' : String(st.lvDef.id);
        lvBtn.title = st.daily ? 'Dienas spēle: izvēlēties citu līmeni' : 'Atvērt Kampaņas karti (1–120)';
        var caption=lvBtn.querySelector('small');
        caption.hidden=!!st.daily;
        caption.textContent = '. līm.';
        shotsNum.textContent = String(st.shots);
        shotsEl.classList.toggle('is-low', st.shots <= 5 && st.phase === 'play');
      }
      if (streakEl) {
        var toFire = 4-st.streak;
        streakEl.querySelector('b').textContent = st.freeFlame ? '✓' : st.streak+'/4';
        streakEl.classList.toggle('is-hot', st.streak >= 3 || st.freeFlame);
        streakEl.title = st.freeFlame ? 'Bezmaksas Ugunslode ielādēta!' : ('Sērija ' + st.streak + ', vēl ' + toFire + ' līdz bezmaksas Ugunslodei!');
      }
      root.classList.toggle('is-onfire', st.streak >= 3 || st.freeFlame);
      if (missEl) {
        if (st.mode === 'pro') {
          var wantDots = st.missLimit || 6;
          if (missEl.children.length !== wantDots) {
            missEl.innerHTML = '<i></i>'.repeat(wantDots);
          }
          var dotsP = missEl.querySelectorAll('i');
          for (var mp = 0; mp < dotsP.length; mp++) {
            dotsP[mp].classList.toggle('is-on', mp < st.missLeft);
          }
          missEl.title = 'Atlikušas ' + st.missLeft + ' kļūdas līdz jaunai rindai';
          missEl.classList.toggle('is-warn', st.missLeft <= 1);
        } else {
          if (missEl.children.length !== 4) missEl.innerHTML = '<i></i><i></i><i></i><i></i>';
          var dots = missEl.querySelectorAll('i');
          for (var mi2 = 0; mi2 < dots.length; mi2++) {
            dots[mi2].classList.toggle('is-on', mi2 < st.streak);
          }
          missEl.title = 'Četri trāpījumi pēc kārtas uzlādē ugunslodi';
          missEl.classList.remove('is-warn');
        }
      }

      var th = st.mode === 'pro' ? [5000, 15000, 35000] : (st.lvDef.stars || [2500, 4000, 5500]);
      var pct = Math.min(100, Math.round(st.score / th[2] * 100));
      pbarFill.style.width = pct + '%';
      for (var i = 0; i < 3; i++) pstars[i].classList.toggle('is-on', st.score >= th[i]);

      ['bomb', 'flame', 'aim'].forEach(function (k) {
        var b = boostBtns[k];
        var cnt = k === 'aim' && st.superAimShots > 0 ? st.superAimShots : st.inv[k];
        b.querySelector('em').textContent = (k === 'flame' && st.freeFlame) ? '★' : (k === 'aim' && st.superAimShots > 0 ? ('×' + st.superAimShots) : String(cnt));
        b.disabled = (k === 'aim' ? (st.inv.aim <= 0 && st.superAimShots <= 0) : (k === 'flame' && st.freeFlame ? false : st.inv[k] <= 0)) || st.phase !== 'play';
        b.classList.toggle('is-on', (k === 'aim' && st.superAimShots > 0) || st.boost === k);
        b.setAttribute('aria-pressed',String(b.classList.contains('is-on')));
      });
    }

    function updateScrollTarget(initLevel) {
      var maxR = 0;
      for (var r = 0; r < MAX_ROWS; r++) {
        if (!st.grid[r]) continue;
        for (var c = 0; c < rowColsNow(r); c++) if (st.grid[r][c] && r > maxR) maxR = r;
      }
      // Keep generous open aiming sky above the cannon!
      var safeBottomY = Math.max(padTop + R + ROW_H * (mobile && !st.lvDef.compact ? 11 : 7), H - 136);
      var lowestY = padTop + R + maxR * ROW_H;
      var want = Math.max(0, lowestY - safeBottomY);
      if (initLevel) {
        st.maxScrollY = want;
        st.targetScrollY = want;
      } else {
        st.targetScrollY = Math.min(st.maxScrollY, want);
        st.maxScrollY = st.targetScrollY;
      }
    }

    function today() {
      var d = new Date();
      return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
    }
    function dailyRecord(day,score) {
      var key = 'mk_bub_daily_v1|' + player, best = 0;
      try {
        var old = JSON.parse(localStorage.getItem(key) || 'null');
        if (old && old.day === day) best = Number(old.best) || 0;
        if (score > best) localStorage.setItem(key,JSON.stringify({day:day,best:score}));
      } catch (_e) {}
      return Math.max(best,score || 0);
    }
    function restartRound() {
      if (st.mode === 'pro') startProMode();
      else startLevel(st.lvDef.id,st.daily);
    }
    function mobileRows(rows) {
      // Preserve every goal and colour. Fold occupied cells into alternate hex rows.
      var line=rows.join('').replace(/[. ]/g,''), result=[];
      while(line.length) {
        var n=rowColsNow(result.length), row=line.slice(0,n);
        line=line.slice(n);
        result.push(result.length%2 ? row.split('').reverse().join('') : row);
      }
      return result;
    }
    // Compact, symmetric teaching boards. The hanging bunches have narrow necks.
    function firstDeal(id,base){
      var opening=[
        ['clear',0,['000.111.222','00..11..22','0...111...2','00..11..22','222.000.111','22..00..11']],
        ['rescue',2,['..111.222..','..11..22..','..000.000..','.22....11.','1P11...2P22','11......22']],
        ['ice',4,['111..0..222','1I1.00.2I2','222.000.111','22..11..11','0I0.222.0I0','00..22..00']]
      ][id-1];
      if(!opening)return base;
      return Object.assign({},base,{compact:true,stars:[[2500,5300,8200],[2000,4500,6700],[2500,5400,8000]][id-1],goalType:opening[0],goalTarget:opening[1],colors:3,shots:[11,13,16][id-1],
        rows:opening[2]});
    }
    // Star relays fire along both diagonals. The hanging islands reward cutting a neck.
    // Even rows have 11 slots, odd rows 10. Offsetting a row changes the diagonal.
    var relays = [
      ['000.111.222','00..11..22','1.22L2L22.0','1100..2200','..00.L.22..','..111122..','...11.22...'],
      ['1122...0022','11L2..0L22','.00.111.00.','.002LL200.','..222.222..','..11..00..','.111...000.'],
      ['11.22222.11','00.2.L2.00','00L.111.L00','.222..000.','..22.1.00..','..L.11.L..','.111...222.','..00..11..'],
      ['22200111222','2L.00.11L2','.11L.0.L11.','.11000011.','22..L.L..22','22..11..22','00..11...00','00......00']
    ];
    var islands = [
      ['.00..1..22.','.0..11..2.','.0...1...2.','11..00..11','111.000.111','22..22..00','22..222..00'],
      ['..00...11..','..0....1..','..0.....1..','.222..000.','11222.00022','11.2..0.22','..11...22..','..11..22..'],
      ['000..22..00','11..22..11','.1...2...1.','.1..00..1.','222.000.222','22..11..22','00..111..00','00......00']
    ];
    function puzzleKind(id) {
      return id % 10 === 7 ? 'drop' : (id % 10 === 4 || id % 10 === 8) ? 'sun' : '';
    }
    function journeyDeal(id, base) {
      if (id <= 3) return firstDeal(id,base);
      var kind = puzzleKind(id);
      if (!kind) return base;
      var tier = Math.floor(id / 10), stars = kind === 'sun';
      var pattern = stars ? relays[(tier * 2 + (id % 10 === 8 ? 1 : 0)) % relays.length] : islands[tier % islands.length];
      var palette = [[0,1,2,3],[3,2,4,0],[1,4,5,3],[0,2,3,1],[4,1,3,2],[5,3,0,1]][tier % 6];
      var rows = pattern.map(function(line,r) {
        if (tier >= 4 && r === 0) line = line.replace(/1/g,'3');
        if (tier >= 6 && r === 1) line = line.replace(/0/g,'3');
        if (tier >= 8 && r === 2) line = line.replace(/2/g,'3');
        if (tier >= 10 && r === 3) line = line.replace(/1/g,'3');
        if (tier % 2) line = line.split('').reverse().join('');
        return line.replace(/[0-3]/g,function(v) { return palette[+v]; });
      });
      var total = stars ? rows.join('').split('L').length-1 : 8 + Math.floor(tier/2);
      return Object.assign({},base,{compact:true,rows:rows,goalType:kind,goalTarget:total,
        colors:6,shots:12-Math.min(5,Math.floor(tier/2)),stars:[2300,4900,stars ? 8200 : 7600]});
    }
    function startLevel(lvNumIn,day) {
      clearBattle();st.chill=null; closeStartMenu(); ovEl.classList.remove('is-entry');
      st.daily = day || 0;
      st.seed = Math.imul(st.daily,2654435761) >>> 0;
      var id = Math.max(1, Math.min(levels.length, Math.trunc(lvNumIn) || 1));
      var def = levels[id - 1] || FALLBACK_LEVEL;
      if (!day) def = journeyDeal(id,def);
      setLane(def.compact);
      var ch = chapterOf(id);
      var mini = !st.daily ? miniBossOf(id) : null;
      var isBossLv = !st.daily && id === ch.bossLv;
      st.lvDef = def;
      st.chapter = ch;
      st.bossBrain = null;
      st.squad = null;
      st.queueRng = null;
      st.turnBossDmg = null;
      st.turnCounter = null;
      st.activeWild = false;
      st.chillAimTurns = 0;
      var BE = window.MinkaBossEngine;
      if (isBossLv && BE && BE.BOSS_DEFS && BE.BOSS_DEFS[ch.bossKey]) {
        var bDef = BE.BOSS_DEFS[ch.bossKey];
        var bSeed = (id * 2654435761 ^ (st.seed || 42)) >>> 0;
        st.bossBrain = new BE.BossBrain(bDef, BE.createRng(bSeed));
        st.squad = new BE.SquadDirector();
        st.queueRng = BE.createRng((id * 1597334677 ^ 0x85ebca6b) >>> 0);
        st.boss = {
          key: ch.bossKey, img: ch.img, name: bDef.name, acc: bDef.acc, fem: !!bDef.fem,
          hp: bDef.maxHp, maxHp: bDef.maxHp, shieldHp: 0,
          cd: 0, cdMax: 0, ability: ch.ability, laughKey: ch.bossKey,
          isMini: false, isEngine3: true, phaseHalf: false, phaseRage: false
        };
        // Preload boss stagger pose softly so first stagger has zero decode flicker
        var stunPre = new Image(); stunPre.src = ART + 'boss-' + ch.bossKey + '-stun.webp?v=1';
      } else if (isBossLv) {
        st.boss = {
          key: ch.bossKey, img: ch.img, name: ch.name, acc: ch.acc, fem: !!ch.fem,
          hp: ch.maxHp, maxHp: ch.maxHp, shieldHp: 0,
          cd: BOSS_BEHAVIOR.addBubbleEveryNShots, cdMax: BOSS_BEHAVIOR.addBubbleEveryNShots,
          ability: ch.ability, laughKey: ch.bossKey, isMini: false, isEngine3: false, phaseHalf: false, phaseRage: false
        };
      } else if (mini) {
        st.boss = {
          key: mini.key, img: mini.img, name: mini.name, acc: mini.acc, fem: !!mini.fem,
          hp: mini.maxHp, maxHp: mini.maxHp, shieldHp: 0,
          cd: 4, cdMax: 4, ability: mini.ability, laughKey: mini.laughKey, isMini: true, isEngine3: false, phaseHalf: false, phaseRage: false
        };
      } else {
        st.boss = null;
      }
      arena.dataset.boss = st.boss ? st.boss.key : ch.bossKey;
      arena.classList.toggle('is-boss-lv', !!st.boss);
      enterScene(id > 110 ? '6' : String(ch.id));
      st.flyer = null;
      st.flyerNext = st.daily ? Infinity : st.boss ? 18 : (5 + Math.random() * 4);

      st.rowShift = 0;
      st.grid = [];
      for (var r = 0; r < MAX_ROWS; r++) st.grid.push(new Array(rowColsNow(r)).fill(null));
      var pets = 0, ices = 0, petCoords = [], colorCoords = [];
      var petTypes = ['pet-orange', 'pet-pink', 'pet-green'];

      var rows=mobile && !def.compact ? mobileRows(def.rows) : def.rows;
      for (var row = 0; row < rows.length; row++) {
        var str = rows[row];
        var cols = rowColsNow(row);
        for (var col = 0; col < cols && col < str.length; col++) {
          var ch2 = str[col];
          if (ch2 === '.' || ch2 === ' ') continue;
          if (ch2 === 'P') { st.grid[row][col] = { kind: 'pet', pet: petTypes[pets % 3], wobble: (row + col) * 0.9 }; petCoords.push([row, col]); pets++; }
          else if (ch2 === 'I') { st.grid[row][col] = { kind: 'ice', hp: 2 }; ices++; }
          else if (ch2 === 'L') st.grid[row][col] = { kind: 'special', sp: 'sun' };
          else if (ch2 === 'S') st.grid[row][col] = { kind: 'special', sp: 'stripe' };
          else if (ch2 === 'M') st.grid[row][col] = { kind: 'special', sp: 'mint' };
          else if (ch2 === 'B') st.grid[row][col] = { kind: 'special', sp: 'bomb' };
          else if (ch2 === 'W') st.grid[row][col] = { kind: 'special', sp: 'star' };
          else if (ch2 === 'C') st.grid[row][col] = { kind: 'special', sp: 'caramel' };
          else if (ch2 >= '0' && ch2 <= '5') { st.grid[row][col] = { kind: 'color', color: COLORS[+ch2] }; if (row >= 1) colorCoords.push([row, col]); }
        }
      }

      if (!def.compact) {
        // Deterministically sprinkle new Campaign special bubbles (Rocket, +5 Timer, Key+Cage, Vortex, Spiky Mine, Ice Chains, Bananas in Ch. 5!)
        var spSeed = (id * 2654435761) >>> 0;
        function pickSpSlot(fromFrac, toFrac) {
          if (!colorCoords.length) return null;
          spSeed = (Math.imul(spSeed ^ (spSeed >>> 15), 2246822519) + 1) >>> 0;
          var lo = Math.floor(colorCoords.length * fromFrac), hi = Math.max(lo + 1, Math.floor(colorCoords.length * toFrac));
          var idx = lo + (spSeed % Math.max(1, hi - lo));
          return colorCoords.splice(Math.min(idx, colorCoords.length - 1), 1)[0];
        }
        if (id >= 2 && (day || id>3)) { var rk = pickSpSlot(0.35, 0.78); if (rk) st.grid[rk[0]][rk[1]] = { kind: 'special', sp: 'rocket' }; }
        if (id >= 4) { var tm = pickSpSlot(0.25, 0.65); if (tm) st.grid[tm[0]][tm[1]] = { kind: 'special', sp: 'timer' }; }
        if (id >= 6 && petCoords.length >= 2 && (id % 3 === 0 || id === 6)) {
          var lkPet = petCoords[0];
          st.grid[lkPet[0]][lkPet[1]].locked = true;
          var ky = pickSpSlot(0.55, 0.92);
          if (ky) st.grid[ky[0]][ky[1]] = { kind: 'special', sp: 'key' };
        }
        if (id >= 8 && (id % 2 === 0 || isBossLv)) { var vx = pickSpSlot(0.4, 0.8); if (vx) st.grid[vx[0]][vx[1]] = { kind: 'special', sp: 'vortex' }; }
        if (id >= 12 && (id % 3 === 0 || isBossLv)) {
          var spk = pickSpSlot(0.55, 0.88);
          if (spk) st.grid[spk[0]][spk[1]] = { kind: 'spiky' };
        }
        if (id >= 15 && (ch.id === 4 || id % 4 === 0)) {
          for (var ci = 0; ci < (ch.id === 4 ? 3 : 2); ci++) {
            var chs = pickSpSlot(0.2, 0.7);
            if (chs && st.grid[chs[0]][chs[1]] && st.grid[chs[0]][chs[1]].kind === 'color') st.grid[chs[0]][chs[1]].chain = 1;
          }
        }
        if (ch.id === 5) {
          for (var bi2 = 0; bi2 < 3; bi2++) { var bn = pickSpSlot(0.25, 0.85); if (bn) st.grid[bn[0]][bn[1]] = { kind: 'special', sp: 'banana' }; }
          for (var bu = 0; bu < (isBossLv ? 2 : 1); bu++) { var bnc = pickSpSlot(0.3, 0.8); if (bnc) st.grid[bnc[0]][bnc[1]] = { kind: 'special', sp: 'bunch' }; }
          if (isBossLv) { var rk2 = pickSpSlot(0.3, 0.75); if (rk2) st.grid[rk2[0]][rk2[1]] = { kind: 'special', sp: 'rocket' }; }
        }
      }

      st.score = 0;
      st.originalCount=countRemainingBubbles();
      st.shots = (isBossLv ? (st.bossBrain ? Math.max(st.bossBrain.def.shotsTarget + 6, def.shots + 4) : Math.max(32, def.shots + 8)) : def.shots) + (mobile ? 5 : 2);
      st.maxShots = st.shots;
      st.banks = 0;
      st.goalProg = 0;
      st.topInitial = countTopOccupied();
      st.goalTotal = def.goalType === 'rescue' ? Math.max(1, pets)
        : def.goalType === 'ice' ? Math.max(1, ices)
        : def.goalType === 'top' ? Math.min(st.topInitial, def.goalTarget || 5)
        : def.goalTarget || countRemainingBubbles();
      if (!st.boss && def.goalType === 'color') {
        var available = st.grid.reduce(function(sum,row) {
          return sum + row.filter(function(cell) { return cell && cell.color === def.goalColor; }).length;
        },0);
        st.goalTotal = Math.min(available,st.goalTotal);
        if (!st.goalTotal) st.goalTotal = st.originalCount;
        st.lvDef = Object.assign({},def,{goalType:available ? 'color' : 'clear',goalTarget:st.goalTotal});
      }
      st.proj = null;
      st.falling = [];
      st.rescues = [];
      st.splashes = [];
      st.rings = [];
      st.sparks = [];
      st.popFx = [];
      st.wobbles = [];
      st.floats = [];
      st.beams = [];
      st.bonusStars = [];
      st.boost = null;
      st.freeFlame = false;
      st.streak = 0;
      st.queuedShot = null;
      st.gridVer++;
      st.aimCache = null;
      st.mode = 'levels';
      st.superAimShots = 0;
      st.inv = { bomb: isBossLv || def.hard ? 2 : 1, flame: isBossLv || def.hard ? 2 : 1, aim: 2 };
      st.phase = 'play';
      st.missCount = 0;
      st.missLimit = 5;
      st.missLeft = 5;
      st.dropAnim = 0;
      st.aiming = false;
      st.cancelled = false;
      st.angle = 0;
      st.drawAngle = 0;
      st.recoil = 0;
      st.devilPose = 'aim';
      st.devilUntil = 0;
      st.active = pickSmartColor();
      st.next = pickSmartColor(st.active);
      resize();
      updateScrollTarget(true);
      st.scrollY = st.targetScrollY;
      if (!st.daily && levels[0] !== FALLBACK_LEVEL) {
        prog.lastLevel = id;
        saveProg(player, prog);
      }
      ovEl.hidden = true;
      if (st.bossBrain) {
        var initEvs = st.bossBrain.onEncounterStart(buildBoardSnapshot());
        processBoss30Events(initEvs);
      }
      syncBossHUD();
      syncHUD();
      showBanner(st.lvDef);
      if (def.compact) {
        // Suggest an accessible match without playing the turn for the player.
        for (var i=0; i<=48; i++) {
          var a = Math.ceil(i/2) * (i%2 ? -.043 : .043);
          if (!getAimCached(a).group) continue;
          st.openingGuide = true;
          st.angle = st.drawAngle = a;
          break;
        }
      }
      var guard = st.boss;
      if (guard) setTimeout(function () {
        if (!closed && st.boss === guard && st.phase === 'play' && ovEl.hidden && menuEl.hidden) bossLaugh(true);
      },320);
    }

    function startProMode() {
      setLane(false);
      clearBattle();st.chill=null; closeStartMenu(); ovEl.classList.remove('is-entry');
      st.daily = 0;
      st.boss = null;
      st.bossBrain = null;
      st.squad = null;
      st.queueRng = null;
      st.turnBossDmg = null;
      st.turnCounter = null;
      st.activeWild = false;
      st.chillAimTurns = 0;
      st.chapter = CHAPTERS[0];
      st.flyer = null;
      st.flyerNext = 6 + Math.random() * 4;
      arena.classList.remove('is-boss-lv', 'is-telegraph', 'is-enraged');
      enterScene('casual');
      st.mode = 'pro';
      st.lvDef = { id: 0, shape: 'full', shapeName: 'Atpūta', colors: 5, shots: 999, goalType: 'pro', stars: [5000, 15000, 35000] };
      st.rowShift = 0;
      st.grid = [];
      for (var r = 0; r < MAX_ROWS; r++) st.grid.push(new Array(rowColsNow(r)).fill(null));
      var pal = COLORS.slice(0, 5);
      for (var row = 0; row < 8; row++) {
        var cols = rowColsNow(row);
        for (var col = 0; col < cols; col++) {
          var cPick = pal[(Math.random() * pal.length) | 0];
          if (col > 0 && st.grid[row][col - 1] && Math.random() < 0.62) cPick = st.grid[row][col - 1].color;
          else if (row > 0 && st.grid[row - 1][Math.min(col, rowColsNow(row - 1) - 1)] && Math.random() < 0.45) cPick = st.grid[row - 1][Math.min(col, rowColsNow(row - 1) - 1)].color;
          st.grid[row][col] = { kind: 'color', color: cPick };
        }
      }
      st.grid[3][5] = { kind: 'special', sp: 'stripe' };
      st.grid[5][mobile?6:10] = { kind: 'special', sp: 'rocket' };
      st.grid[4][mobile?8:14] = { kind: 'special', sp: 'star' };
      st.score = 0;
      st.shots = 999; st.banks = 0; st.rowsAdded=0; st.wave=1;
      st.proj = null;
      st.falling = [];
      st.rescues = [];
      st.splashes = [];
      st.rings = [];
      st.sparks = [];
      st.popFx = [];
      st.wobbles = [];
      st.floats = [];
      st.beams = [];
      st.bonusStars = [];
      st.boost = null;
      st.freeFlame = false;
      st.streak = 0;
      st.queuedShot = null;
      st.gridVer++;
      st.aimCache = null;
      st.superAimShots = 0;
      st.inv = { bomb: 2, flame: 2, aim: 2 };
      st.phase = 'play';
      st.missCount = 0;
      st.missLimit = 6;
      st.missLeft = 6; st.warnUntil = 0;
      st.dropAnim = 0;
      st.proDropTimer = 99999;
      st.aiming = false;
      st.cancelled = false;
      st.angle = 0;
      st.drawAngle = 0;
      st.recoil = 0;
      st.devilPose = 'aim';
      st.devilUntil = 0;
      st.active = pickSmartColor();
      st.next = pickSmartColor(st.active);
      resize();
      updateScrollTarget(true);
      st.scrollY = st.targetScrollY;
      ovEl.hidden = true;
      syncBossHUD();
      syncHUD();
      clearTimeout(bannerT);
      bannerEl.classList.remove('is-in');
    }

    /* ── Lightweight Modern VFX & Elastic Jelly Wobble Helpers ── */
    function addFloat(x, y, text, col, big) {
      if (st.floats.length > 6) st.floats.shift();
      if (big) st.floats=st.floats.filter(function(item) {
        return !item.big || Math.abs(item.y-y)>16 || Math.abs(item.x-x)>85;
      });
      st.floats.push({ x: x, y: y, text: text, col: col || '#FFF7C4', big: !!big, life: 1 });
    }
    function addSplash(x, y, kind, size) {
      if (st.splashes.length > (lowSpec ? 10 : 22)) st.splashes.shift();
      st.splashes.push({ x: x, y: y, kind: kind, size: size || R * 2.8, life: 1, rot: Math.random() * 6.28 });
    }
    function addRing(x, y, col, maxR) {
      if (st.rings.length > (lowSpec ? 8 : 18)) st.rings.shift();
      st.rings.push({ x: x, y: y, col: col || '#FFF7C4', r0: R * 0.65, r1: maxR || R * 3.1, life: 1 });
    }
    function addCandySparks(x, y, col, count) {
      var n = lowSpec ? Math.min(3, count || 4) : (count || 6);
      var maxS = lowSpec ? 32 : 76;
      for (var i = 0; i < n; i++) {
        if (st.sparks.length >= maxS) st.sparks.shift();
        var a = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.55;
        var spd = 75 + Math.random() * 145;
        st.sparks.push({
          x: x, y: y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 45,
          col: col || '#FFE468', r: Math.max(1.8, R * (0.20 + Math.random() * 0.14)), life: 1
        });
      }
    }
    function triggerImpactWobble(r0, c0, power, impactVx, impactVy) {
      var ox = cellX(r0, c0), oy = cellY(r0);
      var rad = R * 5.2;
      var rad2 = rad * rad;
      var maxW = lowSpec ? 18 : 38;
      var vn = Math.hypot(impactVx || 0, impactVy || 0) || 1;
      var ivx = (impactVx || 0) / vn, ivy = (impactVy || 0) / vn;
      for (var rr = Math.max(0, r0 - 3); rr <= Math.min(MAX_ROWS - 1, r0 + 3); rr++) {
        if (!st.grid[rr]) continue;
        var cy = cellY(rr);
        for (var cc = 0; cc < rowColsNow(rr); cc++) {
          if (!st.grid[rr][cc]) continue;
          var cx = cellX(rr, cc);
          var dx = cx - ox, dy = cy - oy;
          var d2 = dx * dx + dy * dy;
          if (d2 > rad2) continue;
          var dist = Math.sqrt(d2);
          var falloff = Math.pow(1 - dist / rad, 1.35) * (power || 1);
          var dirX = dist > 0.5 ? dx / dist : ivx;
          var dirY = dist > 0.5 ? dy / dist : ivy;
          var delay = (dist / rad) * 0.065;
          // Reuse existing wobble entry on same cell if present
          var found = null;
          for (var wi = 0; wi < st.wobbles.length; wi++) {
            if (st.wobbles[wi].r === rr && st.wobbles[wi].c === cc) { found = st.wobbles[wi]; break; }
          }
          if (found) {
            found.t = -delay; found.amp = Math.max(found.amp, falloff);
            found.dx = dirX; found.dy = dirY; found.self = (rr === r0 && cc === c0);
          } else {
            if (st.wobbles.length >= maxW) st.wobbles.shift();
            st.wobbles.push({ r: rr, c: cc, t: -delay, amp: falloff, dx: dirX, dy: dirY, self: (rr === r0 && cc === c0) });
          }
        }
      }
    }
    var lastPulse = -1;
    function pulseGoal() {
      if (reduced || st.time-lastPulse < .14) return;
      lastPulse = st.time;
      goalEl.animate([{transform:'scale(1)'},{transform:'scale(1.055)'},{transform:'scale(1)'}],180);
    }

    function rescuePetAt(r, c, cell) {
      var px = cellX(r, c), py = cellY(r);
      if (cell.locked) {
        Sound.playIce();
        addRing(px, py, '#FFE26A', R * 2.5);
        addFloat(px, py - 8, 'VAJAG ATSLĒGU!', '#FFE26A', true);
        return false;
      }
      st.grid[r][c] = null;
      if (st.lvDef.goalType === 'rescue') { st.goalProg++; pulseGoal(); }
      st.score += 400;
      if (st.boss) damageBoss(600, true);
      Sound.playRescue();
      setDevil('joy', 850);
      addSplash(px, py, 'fx-stars', R * 3.4);
      addFloat(px, py - 8, 'IZGLĀBTS! +400', '#FFE46B', true);
      releaseFriend(cell.pet,px,py);
      syncHUD();
      return true;
    }

    function popCell(r, c, popIdx, mult, dmgSrc) {
      var cell = st.grid[r] && st.grid[r][c];
      if (!cell) return;
      var px = cellX(r, c), py = cellY(r);
      if (cell.kind === 'pet') {
        if (st.turnCounter) st.turnCounter.rescuedPet = true;
        rescuePetAt(r, c, cell);
        return;
      }
      // Boss Engine 3.0: Check telegraph weak node & exploitable hazard redirects!
      if (st.boss && st.boss.isEngine3 && st.bossBrain && st.turnCounter) {
        var b3 = st.bossBrain;
        if (!st.turnCounter.triggered && b3.state === 'TELEGRAPH_WINDUP' && b3.activeIntent && b3.activeIntent.weakNodes) {
          for (var wi3 = 0; wi3 < b3.activeIntent.weakNodes.length; wi3++) {
            var wn = b3.activeIntent.weakNodes[wi3];
            if (wn.r === r && wn.c === c) {
              st.turnCounter.triggered = true;
              st.turnCounter.data = { reflectDamage: b3.activeIntent.reflectDamage || 2200, source: b3.activeIntent.counterplayType || 'WEAK_INTERRUPT' };
              addRing(px, py, '#78F0FF', R * 4.5);
              break;
            }
          }
        }
        if (cell.pod) {
          st.turnCounter.triggered = true;
          st.turnCounter.data = { reflectDamage: cell.podDmg || 2400, source: 'FOAM_REDIRECT' };
          addSplash(px, py, 'fx-chocosplat', R * 4.2);
          addFloat(px, py - 10, 'PUTU ATSITIENS!', '#78F0FF', true);
        } else if (cell.anchor) {
          st.turnCounter.triggered = true;
          st.turnCounter.data = { reflectDamage: cell.anchorDmg || 2400, source: 'ELASTIC_SNAPBACK' };
          addSplash(px, py, 'fx-jellysplat', R * 4.5);
          addFloat(px, py - 10, 'ENKURS PĀRRAUTS!', '#FF8AD8', true);
          for (var jr2 = 0; jr2 < MAX_ROWS; jr2++) {
            for (var jc2 = 0; jc2 < rowColsNow(jr2); jc2++) {
              if (st.grid[jr2] && st.grid[jr2][jc2] && st.grid[jr2][jc2].jelly) delete st.grid[jr2][jc2].jelly;
            }
          }
        } else if (cell.ember) {
          st.turnCounter.triggered = true;
          st.turnCounter.data = { reflectDamage: cell.emberDmg || 2400, source: 'THERMAL_DETONATION' };
          addSplash(px, py, 'fx-meteor', R * 4.5);
          addFloat(px, py - 10, 'LIESMA ATSTAROTA!', '#FFAE48', true);
        } else if (cell.crate) {
          st.turnCounter.triggered = true;
          st.turnCounter.data = { reflectDamage: cell.crateDmg || 2800, source: 'MUNITIONS_HIJACK' };
          addSplash(px, py, 'fx-banana-boom', R * 4.8);
          addFloat(px, py - 10, 'BANĀNI NOLAUZTI KATAPULTAI!', '#FFE45C', true);
        }
      }
      st.grid[r][c] = null;
      if (cell.sp === 'sun' && st.mode!=='pro') { st.goalProg++; pulseGoal(); }
      if (cell.kind === 'ice' && st.lvDef.goalType === 'ice') { st.goalProg++; pulseGoal(); }
      if (cell.kind === 'color' && st.lvDef.goalType === 'color' && cell.color === st.lvDef.goalColor) { st.goalProg++; pulseGoal(); }
      if (r === 0 && st.lvDef.goalType === 'top') pulseGoal();
      if (cell.kind === 'special') {
        if (cell.sp === 'key') unlockAllCages();
        else if (cell.sp === 'timer') {
          st.shots += 5;
          Sound.playRescue();
          addFloat(px, py - 8, '+5 ŠĀVIENI!', '#78F0FF', true);
        } else if (cell.sp === 'banana') {
          st.streak = Math.min(4, st.streak + 1);
          damageBoss(500, false, 'special');
          addSplash(px, py, 'fx-banana-boom', R * 3.2);
          addFloat(px, py - 8, 'BANĀNS! +500', '#FFE048', true);
        }
      }
      var pts = (cell.kind === 'special' && (cell.sp === 'caramel' || cell.sp === 'banana' || cell.sp === 'bunch') ? 300 : cell.kind === 'ice' ? 150 : 100) * (mult || 1);
      st.score += pts;
      if (st.boss) damageBoss(st.boss.isEngine3 ? 115 : 150, false, dmgSrc || (cell.kind === 'special' ? 'special' : 'match'));
      Sound.playPop(popIdx || 0, cell.color, submerged);
      var colHex = COL_HEX[cell.color || cell.sp || cell.kind] || '#FF84B8';
      var delay = Math.min(0.11, (popIdx || 0) * 0.018);
      if (st.popFx.length < (lowSpec ? 14 : 36)) {
        st.popFx.push({ cell: cell, x: px, y: py, t: -delay, col: colHex });
      }
      addRing(px, py, colHex, R * 2.75);
      addCandySparks(px, py, colHex, 4);
      // Sum the burst at the impact point instead of stacking labels over every orb.
      if (!st.burst) st.burst = {x:px,y:py,total:0};
      st.burst.total+=pts;
    }

    function triggerSpecial(r, c, sp, visited) {
      var key = r + ',' + c;
      if (visited[key]) return;
      visited[key] = 1;
      var px = cellX(r, c), py = cellY(r);
      if (sp === 'sun') {
        popCell(r,c,0,1);
        Sound.playRelay();
        addRing(px,py,'#fff496',R*5);
        for (var dx=-1; dx<=1; dx+=2) {
          var reach = Math.min((dx<0 ? px-padX : W-padX-px)/R, MAX_ROWS);
          for (var dy=-1; dy<=1; dy+=2) {
            var len = Math.min(reach,dy<0 ? (py-padTop)/ROW_H : (cannonY-py-32)/ROW_H);
            st.beams.push({x1:px,y1:py,x2:px+len*R*dx,y2:py+len*ROW_H*dy,col:'#ffcf36',life:1,relay:true});
            for (var step=1;step<=reach;step++) {
              var rrSun=r+dy*step;
              if (!st.grid[rrSun]) break;
              var ccSun=Math.round((px+dx*R*step-cellX(rrSun,0))/(2*R));
              var target=st.grid[rrSun][ccSun];
              if (!target) continue;
              if (target.kind==='special') triggerSpecial(rrSun,ccSun,target.sp,visited);
              else popCell(rrSun,ccSun,step,1);
            }
          }
        }
      } else if (sp === 'stripe') {
        Sound.playFlame();
        triggerShake();
        st.beams.push({ x1: padX, y1: py, x2: W - padX, y2: py, col: '#FFB438', life: 1 });
        for (var cc = 0; cc < rowColsNow(r); cc++) {
          var t = st.grid[r][cc];
          if (!t) continue;
          if (t.kind === 'special' && cc !== c) triggerSpecial(r, cc, t.sp, visited);
          else popCell(r, cc, cc % 7, 1);
        }
        if (st.boss) damageBoss(1200, true);
      } else if (sp === 'rocket') {
        Sound.playFlame();
        triggerShake();
        st.beams.push({ x1: px, y1: padTop, x2: px, y2: H - pedH, col: '#FFE048', life: 1.15 });
        addSplash(px, py, 'fx-stars', R * 4.2);
        addFloat(px, py - 10, 'ZELTA RAĶETE!', '#FFE46B', true);
        for (var rr0 = 0; rr0 < MAX_ROWS; rr0++) {
          for (var cc0 = 0; cc0 < rowColsNow(rr0); cc0++) {
            var tc0 = st.grid[rr0] && st.grid[rr0][cc0];
            if (!tc0) continue;
            if (Math.abs(cellX(rr0, cc0) - px) <= R * 1.38) {
              if (tc0.kind === 'special' && !(rr0 === r && cc0 === c)) triggerSpecial(rr0, cc0, tc0.sp, visited);
              else popCell(rr0, cc0, rr0 % 7, 1);
            }
          }
        }
        if (st.boss) damageBoss(st.boss.key === 'kong' ? 2000 : 1500, true);
      } else if (sp === 'bunch') {
        Sound.playBomb();
        triggerShake();
        addSplash(px, py, 'fx-banana-boom', R * 5.2);
        addFloat(px, py - 10, 'BANĀNU ZALVE! -1200', '#FFE048', true);
        popCell(r, c, 0, 2);
        hexNeighbors(r, c).forEach(function (nb, ni) {
          var q = st.grid[nb[0]][nb[1]];
          if (!q) return;
          if (q.kind === 'special') triggerSpecial(nb[0], nb[1], q.sp, visited);
          else popCell(nb[0], nb[1], ni % 7, 1);
        });
        rally(true, true);
        if (st.boss) damageBoss(1200, true);
      } else if (sp === 'mint' || sp === 'bomb') {
        Sound.playBomb();
        triggerShake();
        addSplash(px, py, 'fx-stars', R * 5.2);
        var rad = sp === 'bomb' ? R * 4.3 : R * 3.5;
        for (var rr = Math.max(0, r - 2); rr <= Math.min(MAX_ROWS - 1, r + 2); rr++) {
          for (var c2 = 0; c2 < rowColsNow(rr); c2++) {
            var q = st.grid[rr][c2];
            if (!q) continue;
            var dx = cellX(rr, c2) - px, dy = cellY(rr) - py;
            if (dx * dx + dy * dy <= rad * rad) {
              if (q.kind === 'special' && !(rr === r && c2 === c)) triggerSpecial(rr, c2, q.sp, visited);
              else popCell(rr, c2, (rr + c2) % 7, 1);
            }
          }
        }
        if (st.boss) damageBoss(1500, true);
      } else if (sp === 'key' || sp === 'timer' || sp === 'banana' || sp === 'vortex' || sp === 'caramel' || sp === 'star') {
        popCell(r, c, 0, 1);
        addSplash(px, py, sp === 'vortex' ? 'fx-chocosplat' : 'fx-stars', R * 3.4);
      }
    }

    function dropFloating() {
      // Free isolated unlocked pets (even on row 0!)
      for (var pr = 0; pr < MAX_ROWS; pr++) {
        for (var pc = 0; pc < rowColsNow(pr); pc++) {
          var pcell = st.grid[pr][pc];
          if (!pcell || pcell.kind !== 'pet' || pcell.locked) continue;
          var hasAnchor = false;
          var pnbs = hexNeighbors(pr, pc);
          for (var pi = 0; pi < pnbs.length; pi++) {
            var nbCell = st.grid[pnbs[pi][0]][pnbs[pi][1]];
            if (nbCell && nbCell.kind !== 'pet') { hasAnchor = true; break; }
          }
          if (!hasAnchor) rescuePetAt(pr, pc, pcell);
        }
      }
      var attached = {};
      var q = [];
      for (var c = 0; c < rowColsNow(0); c++) {
        if (st.grid[0][c]) { attached['0,' + c] = 1; q.push([0, c]); }
      }
      // Sticky jelly bubbles & anchors stay glued in place until severed or popped!
      for (var jr = 1; jr < MAX_ROWS; jr++) {
        for (var jc = 0; jc < rowColsNow(jr); jc++) {
          var jcell = st.grid[jr] && st.grid[jr][jc];
          if (jcell && (jcell.jelly || jcell.anchor) && !attached[jr + ',' + jc]) {
            attached[jr + ',' + jc] = 1;
            q.push([jr, jc]);
          }
        }
      }
      var qi = 0;
      while (qi < q.length) {
        var cur = q[qi++];
        var nb = hexNeighbors(cur[0], cur[1]);
        for (var i = 0; i < nb.length; i++) {
          var k = nb[i][0] + ',' + nb[i][1];
          if (!attached[k] && st.grid[nb[i][0]][nb[i][1]]) { attached[k] = 1; q.push(nb[i]); }
        }
      }
      var dropped = 0;
      for (var r = 1; r < MAX_ROWS; r++) {
        for (var c2 = 0; c2 < rowColsNow(r); c2++) {
          var cell = st.grid[r][c2];
          if (!cell || attached[r + ',' + c2]) continue;
          if (cell.kind === 'pet') {
            if (cell.locked) continue;
            rescuePetAt(r, c2, cell); dropped++; continue;
          }
          var px = cellX(r, c2), py = cellY(r);
          st.grid[r][c2] = null;
          if (cell.kind === 'special') {
            if (cell.sp === 'key') unlockAllCages();
            else if (cell.sp === 'timer') { st.shots += 5; Sound.playRescue(); addFloat(px, py, '+5 ŠĀVIENI!', '#78F0FF', true); }
            else if (cell.sp === 'banana') damageBoss(500, false, 'special');
          }
          if (st.turnCounter && (cell.pod || cell.anchor || cell.crate)) {
            st.turnCounter.triggered = true;
            st.turnCounter.data = { reflectDamage: cell.podDmg || cell.anchorDmg || cell.crateDmg || 2200, source: 'DROP_COUNTERPLAY' };
          }
          if (cell.sp === 'sun' && st.mode!=='pro') { st.goalProg++; pulseGoal(); }
          if (cell.kind === 'ice' && st.lvDef.goalType === 'ice') { st.goalProg++; pulseGoal(); }
          if (cell.kind === 'color' && st.lvDef.goalType === 'color' && cell.color === st.lvDef.goalColor) { st.goalProg++; pulseGoal(); }
          // Resolve points at detachment. Later shots cannot change a falling group's multiplier.
          var mult = Math.max(1,st.streak);
          st.score += 150 * mult;
          if (st.burst) st.burst.total+=150*mult;
          st.falling.push({ cell: cell, mult:mult, x: px, y: py, vx: (Math.random() - 0.5) * 180, vy: -110 - Math.random() * 80 });
          dropped++;
        }
      }
      if (dropped && st.lvDef.goalType === 'drop') {
        st.goalProg += dropped;
        pulseGoal();
        Sound.playRescue();
      }
      if (st.boss && dropped > 0) {
        // Cap single-wave drop damage so a lucky cluster drop can't one-shot a Boss!
        var dropMult = st.superAimShots > 0 ? 1.25 : 1.0;
        var dropDmg = st.boss.isEngine3 ? Math.min(1650, Math.round(dropped * 110 * dropMult)) : Math.min(2800, dropped * 180);
        damageBoss(dropDmg, dropped >= 5, 'drop');
        if (!st.boss.isEngine3 && dropped >= 10) st.boss.cd = Math.min(st.boss.cdMax, st.boss.cd + 1);
      }
      if (dropped >= 5) {
        triggerShake();
        setDevil('joy', 850);
        addSplash(W * 0.5, H * 0.45, 'fx-confetti', R * 6);
      }
    }

    function pushCeilingRow(quiet) {
      // Read the old lattice before changing its parity, including the last column.
      var pal = activeColorsOnBoard();
      st.rowShift = (st.rowShift + 1) & 1;
      st.grid.pop();
      var topCols = rowColsNow(0);
      var topRow = new Array(topCols).fill(null);
      for (var tc = 0; tc < topCols; tc++) {
        var col = pal[(gameRandom() * pal.length) | 0];
        if (tc > 0 && topRow[tc - 1] && gameRandom() < 0.35) col = topRow[tc - 1].color;
        topRow[tc] = { kind: 'color', color: col };
      }
      if (st.mode==='pro' && ++st.rowsAdded % 3 === 0) {
        var index = 1 + Math.floor(gameRandom()*(topCols-2));
        topRow[index]={kind:'special',sp:'sun'};
      }
      st.grid.unshift(topRow);
      st.dropAnim = reduced ? 0 : 1;
      st.gridVer++;
      st.aimCache = null;
      if (st.lvDef.goalType === 'top') st.topInitial = Math.max(st.topInitial, countTopOccupied());
      if (quiet) return;
      Sound.playDropRow();
      triggerShake();
      addFloat(W * 0.5, padTop + R * 2.4, 'JAUNA RINDA ↓', '#FF99B8', true);
    }

    function checkWinLose() {
      if (st.phase !== 'play') return;
      if (st.boss && st.boss.hp > 0 && !countRemainingBubbles()) {
        for (var j=0;j<4;j++) pushCeilingRow(true);
        ensureAmmoSmart();
        syncHUD();
      }
      if (st.mode === 'pro') {
        // Escalate to 6 colors at 15,000 pts!
        if (st.score >= 15000 && st.lvDef.colors < 6) st.lvDef.colors = 6;
        // If board cleared in Pro mode: huge +2,500 clear bonus + deal fresh 5-row wave!
        if (countRemainingBubbles() === 0) {
          st.score += 2500;
          Sound.playWin();
          addSplash(W * 0.5, H * 0.4, 'fx-confetti', R * 7);
          addFloat(W * 0.5, H * 0.45, 'Vilnis '+(st.wave+1)+'   +2500', '#FFE46B', true);
          st.wave++;
          st.missLeft = st.missLimit = casualMaxMisses();
          for (var w = 0; w < Math.min(8,4+st.wave); w++) pushCeilingRow(true);
          st.grid[2][Math.floor(COLS/2)]={kind:'special',sp:st.wave%2 ? 'rocket' : 'stripe'};
          st.active=pickSmartColor();
          st.next=pickSmartColor(st.active);
          enterScene(String(1+(st.wave+3)%6));
          updateScrollTarget(true);
          syncHUD();
          return;
        }
        for (var pr = MAX_ROWS - 1; pr >= 0; pr--) {
          for (var pc = 0; pc < rowColsNow(pr); pc++) {
            if (st.grid[pr][pc] && cellY(pr) > cannonY - Math.max(UI_S * 2.2, R * 3.0)) {
              finishPro();
              return;
            }
          }
        }
        return;
      }
      if (isGoalMet()) {
        st.phase = 'bonus';
        victory();
        st.bonusTimer = reduced ? .05 : .32;
        setDevil('joy', 2400);
        addSplash(W * 0.5, H * 0.4, 'fx-confetti', R * 7);
        syncHUD();
        return;
      }
      for (var r = MAX_ROWS - 1; r >= 0; r--) {
        for (var c = 0; c < rowColsNow(r); c++) {
          if (st.grid[r][c] && cellY(r) > cannonY - Math.max(UI_S * 2.2, R * 3.0)) {
            finishLevel(false, 'Burbuļi sasniedza lielgabalu!');
            return;
          }
        }
      }
      if (st.shots <= 0 && !st.proj) finishLevel(false, 'Beidzās šāvieni!');
    }

    function finishLevel(won, reason) {
      st.phase = 'over';
      st.aiming = false;
      var id = st.lvDef.id;
      var th = st.lvDef.stars || [2500, 4000, 5500];
      var stars = won ? (st.score >= th[2] ? 3 : st.score >= th[1] ? 2 : 1) : 0;
      if (won) Sound.playWin();
      else Sound.playLose();
      if (won && !st.daily && levels[0] !== FALLBACK_LEVEL) {
        if (id >= prog.unlocked && id < levels.length) prog.lastLevel = prog.unlocked = id + 1;
        if (!prog.stars[id] || stars > prog.stars[id]) prog.stars[id] = stars;
        if (!prog.best[id] || st.score > prog.best[id]) prog.best[id] = st.score;
        prog.totalScore = Object.keys(prog.best).reduce(function (s, k) { return s + (prog.best[k] || 0); }, 0);
        saveProg(player, prog);
      }
      var record = st.daily ? dailyRecord(st.daily,won ? st.score : 0) : prog.best[id];
      syncHUD();

      var starsHtml = '<div class="mk-bub-stars" role="img" aria-label="'+stars+' no 3 zvaigznēm">'
        + [1, 2, 3].map(function (i) {
          return '<img class="' + (stars >= i ? 'is-on' : '') + '" src="' + ART + 'hud-star.webp?v=1" alt="">';
        }).join('') + '</div>';
      var bossDefeatedWord = (st.boss && st.boss.fem) ? 'sakauta!' : 'sakauts!';
      var bossWinHtml = (won && st.boss)
        ? '<div class="mk-bub-bosswin"><img class="mk-bub-bosswin-ava" src="' + ART + (st.boss.img || chapterOf(id).img) + '.webp?v=1" alt=""><span>' + esc(st.boss.name) + ' ' + bossDefeatedWord + '</span></div>' : '';
      var nextBtn = won && !st.daily && id < levels.length
        ? '<button type="button" class="mk-bub-btn" data-m="next">Tālāk</button>' : '';
      ovEl.innerHTML =
        '<div class="mk-bub-card">'
        + '<h3>' + (st.daily ? 'Dienas spēle'+(won?' pabeigta!':'') : id+'. līmenis'+(won?' pabeigts!':'')) + '</h3>'
        + bossWinHtml
        + (won && !st.daily && id===levels.length ? '<p>Visas salas izpētītas!</p>' : '')
        + (won ? starsHtml : '<p>' + esc(reason || 'Mēģini vēlreiz!') + '</p>')
        + '<div class="mk-bub-scorebox">' + st.score.toLocaleString('lv')
          + (record ? '<small>' + (st.daily?'Dienas rekords ':'Līmeņa rekords ') + record.toLocaleString('lv') + '</small>' : '') + '</div>'
        + (won && stars<3 ? '<p class="mk-bub-near">Līdz nākamajai zvaigznei pietrūkst '+(th[stars]-st.score).toLocaleString('lv')+' p.</p>' : '')
        + '<div class="mk-bub-acts">'
          + '<button type="button" class="mk-bub-btn is-sec" data-m="levels">Karte</button>'
          + '<button type="button" class="mk-bub-btn' + (won ? ' is-sec' : '') + '" data-m="retry">Atkārtot</button>'
          + nextBtn
        + '</div></div>';
      ovEl.hidden = false;
      ovEl.querySelector('[data-m="next"],[data-m="retry"]:not(.is-sec)')?.focus({preventScroll:true});
    }

    var hasRound = false, returnToMenu = false;
    var whoMode = null; // null | 'door' | 'find' | 'records'
    function onPersonalEmoji() {
      if (closed) return;
      syncWhoBtn();
      if (!ovEl.hidden && whoMode === 'door') openWhoPicker(!player);
      else if (!ovEl.hidden && whoMode === 'find') openWhoFind();
    }
    document.addEventListener('minka:personal-emoji', onPersonalEmoji);

    function openWhoPicker(firstTime) {
      bannerEl.classList.remove('is-in');
      ovEl.classList.toggle('is-entry', !!(firstTime || !menuEl.hidden || !player));
      whoMode = 'door';
      var ros = getRoster();
      var anList = animalsList(), day = myAnimal();
      var anon = player && anList.some(function (a) { return a.name === player; }) ? player : day;
      var onDuty = false;
      var firsts = {};
      ros.duty.forEach(function (n) { var f = n.split(' ')[0]; firsts[f] = (firsts[f] || 0) + 1; });
      var label = function (n) {
        var p = n.split(' ');
        return firsts[p[0]] > 1 && p[1] ? (p[0] + ' ' + p[p.length - 1].charAt(0) + '.') : p[0];
      };
      var faces = ros.duty.map(function (n, idx) {
        if (n === player) onDuty = true;
        var pic = faceHtml(n, ros.dutyRaw[idx]);
        var isImg = pic.indexOf('<img') === 0;
        return '<button type="button" class="mk-bub-face' + (n === player ? ' is-me' : '') + '" data-s="' + (idx % 6) + '" data-who="' + esc(n) + '" title="' + esc(n) + '" aria-label="' + esc(n) + '">'
          + '<i class="mk-bub-fava' + (isImg ? ' is-img' : '') + '">' + pic + '</i>'
          + '<span>' + esc(label(n)) + '</span></button>';
      }).join('');

      var row2 = ''
        + (player && !onDuty && player !== anon
          ? '<button type="button" class="mk-bub-dpill is-go" data-who="' + esc(player) + '"><i>' + faceHtml(player) + '</i><span>' + esc(shortName(player)) + '</span></button>' : '')
        + (anon
          ? '<button type="button" class="mk-bub-dpill' + (anon === player ? ' is-me' : '') + '" data-who="' + esc(anon) + '" title="' + esc(anon) + '"><i>' + faceHtml(anon) + '</i><span>Anonīmi</span></button>'
          : '<button type="button" class="mk-bub-dpill" data-m="guest">Viesis</button>')
        + (ros.duty.length || ros.all.length || anList.length ? '<button type="button" class="mk-bub-dpill is-find" data-m="whofind" title="Meklēt kolēģi"><svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="8" cy="8" r="5.6"/><path d="M12.4 12.4 18 18"/></svg><span>Visi kolēģi</span></button>' : '');

      var columns = Math.min(4, Math.max(1, ros.duty.length <= 4 ? ros.duty.length : Math.ceil(ros.duty.length/2)));
      ovEl.innerHTML =
        '<div class="mk-bub-card mk-bub-door mk-bub-welcome" role="dialog" aria-label="Izvēlies spēlētāju">'
        + '<div class="mk-bub-scene">'
        + '<img alt="" class="mk-bub-host" src="' + ART + 'devil-joy.webp?v=1">'
        + '<h3><span>Saldumu</span>Burbuļi</h3>'
        + '<button type="button" class="mk-bub-dchip" data-m="board" aria-label="Rekordi"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 4h12v5a6 6 0 0 1-12 0z M6 6H2q0 7 5 7 M18 6h4q0 7-5 7 M12 15v5 M8 21h8"/></svg>Rekordi</button>'
        + (!firstTime && player ? '<button type="button" class="mk-bub-x" data-m="close" aria-label="Aizvērt">✕</button>' : '')
        + '</div>'
        + '<div class="mk-bub-wbody">'
        + (faces
          ? '<div class="mk-bub-faces" style="--n:' + columns + '">' + faces + '</div>'
          : '<p>Izvēlies spēlētāju</p>')
        + '<div class="mk-bub-drow">' + row2 + '</div>'
        + '</div></div>';
      ovEl.hidden = false;
    }

    function openWhoFind() {
      whoMode = 'find';
      var ros = getRoster();
      var day = myAnimal(), an = animalsList().slice();
      an.sort(function (x, y) { return (y.name === day) - (x.name === day); });
      var boardBy = {};
      loadBoard('levels').forEach(function (r) { boardBy[r.name] = r; });
      var row = function (n, rawHint, disp) {
        var b = boardBy[n];
        var meta = b ? ('Līm. ' + b.level) : '';
        return '<button type="button" class="mk-bub-prow' + (n === player ? ' is-me' : '') + '" data-who="' + esc(n) + '" data-q="' + esc(n.toLocaleLowerCase('lv')) + '">'
          + '<i>' + faceHtml(n, rawHint) + '</i>'
          + '<span>' + esc(disp || n) + '</span>'
          + (meta ? '<small>' + meta + '</small>' : '')
          + '</button>';
      };
      ovEl.innerHTML =
        '<div class="mk-bub-card mk-bub-door">'
        + '<div class="mk-bub-dtop is-search">'
          + '<button type="button" class="mk-bub-dback" data-m="who" aria-label="Atpakaļ">←</button>'
        + '<input type="search" class="mk-bub-find" aria-label="Meklēt kolēģi" placeholder="Meklēt kolēģi…" autocomplete="off">'
        + '</div>'
        + '<div class="mk-bub-plist">'
          + (ros.duty.length ? '<h4>Šodien dežūrā</h4>' + ros.duty.map(function (n, i) { return row(n, ros.dutyRaw[i]); }).join('') : '')
          + (ros.all.length ? '<h4>Visi</h4>' + ros.all.map(function (n) { return row(n); }).join('') : '')
          + (an.length ? '<h4>Anonīmi</h4><div class="mk-bub-anongrid">' + an.map(function (a) { return row(a.name, '', a.name.replace(/^Anonīm(ā|ais) /, '')); }).join('') + '</div>' : '')
        + '</div>'
        + '</div>';
      ovEl.hidden = false;
      var inp = ovEl.querySelector('.mk-bub-find');
      if (inp) {
        inp.addEventListener('input', function () {
          var q = inp.value.trim().toLocaleLowerCase('lv');
          ovEl.querySelectorAll('.mk-bub-prow').forEach(function (b) {
            b.hidden = !!(q && (b.dataset.q || '').indexOf(q) < 0);
          });
          ovEl.querySelectorAll('.mk-bub-plist h4').forEach(function (h) {
            var nx = h.nextElementSibling, any = false;
            while (nx && nx.tagName !== 'H4') {
              if (nx.classList.contains('mk-bub-anongrid') ? nx.querySelector('.mk-bub-prow:not([hidden])') : !nx.hidden) any = true;
              nx = nx.nextElementSibling;
            }
            h.hidden = !any;
          });
        });
        setTimeout(function () { if (inp.isConnected) inp.focus({ preventScroll: true }); }, 30);
      }
    }

    function finishPro() {
      st.phase = 'over';
      st.aiming = false;
      Sound.playLose();
      var isRec = st.score > (prog.proBest || 0);
      if (isRec) { prog.proBest = st.score; saveProg(player, prog); }
      else if (player) updateBoard(player, prog);
      syncHUD();
      ovEl.innerHTML =
        '<div class="mk-bub-card">'
        + '<h3>' + (isRec ? 'Jauns rekords!' : 'Spēle beigusies') + '</h3>'
        + '<div class="mk-bub-scorebox">' + st.score.toLocaleString('lv')
          + '<small>' + (player ? esc(shortName(player)) + ', rekords atpūtā ' : 'Rekords atpūtā ') + Math.max(st.score, prog.proBest || 0).toLocaleString('lv') + '</small></div>'
        + '<div class="mk-bub-acts">'
          + '<button type="button" class="mk-bub-btn is-sec" data-m="menu">Izvēlne</button>'
          + '<button type="button" class="mk-bub-btn is-sec" data-m="boardpro">Rekordi</button>'
          + '<button type="button" class="mk-bub-btn" data-m="retrypro">Spēlēt vēlreiz</button>'
        + '</div></div>';
      ovEl.hidden = false;
    }

    function openLeaderboard(tab, fresh) {
      whoMode = whoMode === 'door' || whoMode === 'records' ? 'records' : null;
      if (!fresh) {
        Sound.playClick();
      }
      var mode = tab === 'pro' ? 'pro' : 'levels';
      var list = loadBoard(mode);
      // what was shown is no longer news on the toolbar button (card-layout.js reads minkaBubbleSeenV1)
      try {
        var seen = {}; loadBoard('levels').forEach(function (r) { seen[r.name] = r.points + r.proBest; });
        localStorage.setItem('minkaBubbleSeenV1', JSON.stringify(seen));
        window.dispatchEvent(new CustomEvent('minkaBubblePlayed'));
      } catch (_e) {}
      var rowsHtml = list.length ? list.slice(0, 30).map(function (r, idx) {
        return '<li' + (r.name === player ? ' class="is-me"' : '') + '>'
          + '<b>' + (idx + 1) + '</b>'
          + '<i>' + faceHtml(r.name) + '</i>'
          + '<span title="' + esc(r.name) + '">' + esc(shortName(r.name)) + '</span>'
          + '<em>' + (mode === 'pro' ? 'Atpūta' : ('Līm. ' + r.level + ', ★' + r.stars)) + '</em>'
          + '<strong>' + (mode === 'pro' ? r.proBest : r.points).toLocaleString('lv') + '</strong>'
          + '</li>';
      }).join('') : '<li class="mk-bub-lb-empty">Vēl nav ierakstu. Esi pirmais!</li>';
      if (fresh) {
        var board = ovEl.querySelector('.mk-bub-lb');
        if (board && board.dataset.tab === mode) {
          board.innerHTML = rowsHtml;
          window.MinkaRecords?.mark(board,'bubble-'+mode,list);
        }
        return;
      }
      ovEl.innerHTML =
        '<div class="mk-bub-card">'
        + '<button type="button" class="mk-bub-x" data-m="close" aria-label="Aizvērt">✕</button>'
        + '<h3>Rekordi</h3>'
        + '<div class="mk-bub-tabs">'
          + '<button type="button" class="' + (mode === 'levels' ? 'is-on' : '') + '" data-m="board">Kampaņa</button>'
          + '<button type="button" class="' + (mode === 'pro' ? 'is-on' : '') + '" data-m="boardpro">Atpūta</button>'
        + '</div>'
        + '<p class="mk-bub-ranking">'+(mode==='levels'?'Labāko rezultātu summa visos līmeņos':'Labākais rezultāts vienā spēlē')+'</p>'
        + '<ol class="mk-bub-lb" data-tab="' + mode + '">' + rowsHtml + '</ol>'
        + '<div class="mk-bub-acts">'
          + '<button type="button" class="mk-bub-btn is-sec" data-m="who">Mainīt vārdu</button>'
          + '<button type="button" class="mk-bub-btn" data-m="close">Turpināt</button>'
        + '</div></div>';
      ovEl.hidden = false;
      var target = ovEl.querySelector('.mk-bub-lb');
      function refreshBoard() {
        return pullBoard(function () { if (target.isConnected && !ovEl.hidden) openLeaderboard(tab, true); });
      }
      refreshBoard();
      window.MinkaWatchBoard?.(target, ['bubble'], refreshBoard);
    }

    function openLevelPicker() {
      whoMode = null;
      Sound.playClick();
      var current = Math.min(levels.length,prog.unlocked);
      var sections = CHAPTERS.slice();
      ['Saules dārzi','Pērļu līcis','Lavas salas','Ledus tilti','Banānu oāze','Zvaigžņu koncerts'].forEach(function(zone,i) {
        sections.push({id:i+1,zone:zone,from:61+i*10,to:70+i*10});
      });
      var chaptersHtml = sections.map(function(ch) {
        var slice=levels.slice(ch.from-1,ch.to);
        if (!slice.length) return '';
        var done=0;
        var btns=slice.map(function(lv) {
          var rank=prog.stars[lv.id]||0, unlocked=lv.id<=current, now=lv.id===current;
          if (rank) done++;
          var mini=miniBossOf(lv.id), kind=puzzleKind(lv.id);
          var name=lv.id===ch.bossLv ? ch.name : mini ? mini.name :
            kind==='sun' ? 'Zvaigžņu ķēde' : kind==='drop' ? 'Lidojošās salas' : lv.shapeName;
          var special=lv.id===ch.bossLv || mini ? 'is-guard' : kind==='sun' ? 'is-relay' : kind==='drop' ? 'is-island' : '';
          var label=lv.id+'. līmenis, '+name+(rank?', '+rank+' no 3 zvaigznēm':'');
          return '<button type="button" class="mk-bub-lvb '+special+(now?' is-now':'')+'" data-pick="'+lv.id+'" '+
            (now?'aria-current="step" ':'')+(unlocked?'':'disabled ')+'aria-label="'+esc(label)+'" title="'+esc(label)+'">'+
            '<span>'+lv.id+'</span>'+(rank?'<small>'+'★'.repeat(rank)+'</small>':'')+'</button>';
        }).join('');
        var icon=ch.img || ['hud-star','b-blue','sp-fire','obs-ice','boss-kong-medal','hud-star'][ch.id-1];
        return '<section class="mk-bub-ch" data-scene="'+ch.id+'"><div class="mk-bub-ch-hd">'+
          '<img src="'+ART+icon+'.webp?v=1" alt=""><div><b>'+esc(ch.zone)+'</b><small>'+
          (ch.name ? esc(ch.name) : 'Meistaru ceļš')+'</small></div><strong>'+done+'/'+slice.length+'</strong></div>'+
          '<div class="mk-bub-lvs">'+btns+'</div></section>';
      }).join('');
      ovEl.innerHTML='<div class="mk-bub-card mk-bub-mapcard">'+
        '<button type="button" class="mk-bub-x" data-m="close" aria-label="Aizvērt">✕</button>'+
        '<h3>Salu karte <small>'+current+' / '+levels.length+'</small></h3>'+
        '<div class="mk-bub-chs">'+chaptersHtml+'</div>'+
        (levels.length>1 ? '<button type="button" class="mk-bub-btn" data-m="daily">Dienas spēle'+
          (dailyRecord(today())?' ('+dailyRecord(today()).toLocaleString('lv')+')':'')+'</button>':'')+'</div>';
      ovEl.hidden=false;
      var cur=ovEl.querySelector('.mk-bub-lvb.is-now'), list=ovEl.querySelector('.mk-bub-chs');
      if(cur) {
        cur.focus({preventScroll:true});
        list.scrollTop=Math.max(0,cur.closest('section').offsetTop-3);
      }
    }

    /* ── Shot Impact Resolution ── */
    function wildGroup(r,c){
      var best={cells:[[r,c]],seen:{}}, tried={};
      best.seen[r+','+c]=1;
      hexNeighbors(r,c).forEach(function(n){
        var v=st.grid[n[0]][n[1]];
        if(!v || v.kind!=='color'||tried[v.color])return;
        tried[v.color]=true;
        var found=matchGroup(r,c,v.color);
        if(found.cells.length>best.cells.length)best=found;
      });
      return best;
    }
    function matchGroup(r,c,matchCol) {
      var matched = [[r, c]], seen = {};
      seen[r + ',' + c] = 1;
      var qi = 0;

      while (qi < matched.length) {
        var cur = matched[qi++];
        var nbs = hexNeighbors(cur[0], cur[1]);
        for (var i = 0; i < nbs.length; i++) {
          var nr = nbs[i][0], nc = nbs[i][1], k = nr + ',' + nc;
          if (seen[k]) continue;
          var cell = st.grid[nr][nc];
          if (!cell) continue;
          if ((cell.kind === 'color' && !cell.frozen && !cell.chain && !cell.choco && cell.color === matchCol) || (cell.kind === 'special' && cell.sp === 'star')) {
            seen[k] = 1; matched.push([nr, nc]);
          }
        }
      }

      return { cells: matched, seen: seen };
    }

    function resolveSnap(r, c, isStarBomb, ivx, ivy, banked, extraShot) {
      extraShot = extraShot || {};
      var visited = {}, didPop = false, beforeDrops=st.falling.length;
      st.turnBossDmg = (st.boss && st.boss.isEngine3) ? { match: 0, drop: 0, special: 0, booster: 0, counterplay: 0 } : null;
      st.turnCounter = (st.boss && st.boss.isEngine3) ? { triggered: false, data: null, rescuedPet: false } : null;
      if (extraShot.prismHit && st.turnCounter) {
        st.turnCounter.triggered = true;
        st.turnCounter.data = { reflectDamage: 2450, source: 'PRISM_BANK_SHOT' };
        st.chillAimTurns = 0;
        Sound.playIce();
        addRing(cellX(r, c), cellY(r), '#78F0FF', R * 5.0);
        addFloat(cellX(r, c), cellY(r) - 10, 'LEDUS ŠĶĒPS! PRIZMAS RIKOŠETS!', '#78F0FF', true);
      }
      st.gridVer++;
      st.aimCache = null;
      var ix = cellX(r, c), iy = cellY(r);
      function finalizeBoss30Turn(matchedLen, dropDeltaVal, usedBoosterFlag) {
        if (!st.boss || !st.boss.isEngine3 || !st.bossBrain) { st.turnBossDmg = null; st.turnCounter = null; return; }
        var bd = st.turnBossDmg || { match: 0, drop: 0, special: 0, booster: 0, counterplay: 0 };
        var tc = st.turnCounter || { triggered: false, data: null, rescuedPet: false };
        st.turnBossDmg = null;
        st.turnCounter = null;
        if (st.chillAimTurns > 0) st.chillAimTurns--;
        if (st.squad) st.squad.onTurn({ matchedCount: matchedLen, droppedCount: dropDeltaVal, counterplayTriggered: tc.triggered, rescuedPet: tc.rescuedPet });
        var evs = st.bossBrain.onGameplayEvent({
          type: 'SHOT_RESOLVED',
          matchedCount: matchedLen,
          droppedCount: dropDeltaVal,
          usedBankShot: !!banked,
          usedBooster: !!usedBoosterFlag,
          damageBreakdown: bd,
          counterplayTriggered: tc.triggered,
          counterplayData: tc.data
        }, buildBoardSnapshot());
        var bossAttacked = processBoss30Events(evs);
        if (!bossAttacked && st.bossBrain.state !== 'DEFEATED') tickBoss30Hazards();
        if (countRemainingBubbles() === 0 && st.bossBrain.state !== 'DEFEATED') {
          for (var rw = 0; rw < 4; rw++) pushCeilingRow();
        }
        syncBossHUD();
      }
      if (isStarBomb) {
        st.missCount = 0;
        st.grid[r][c] = null;
        triggerSpecial(r, c, 'bomb', visited);
        if (st.turnBossDmg) st.turnBossDmg.booster += 600;
        thaw();rally(true,false);
        triggerImpactWobble(r, c, 1.5, ivx, ivy);
        addRing(ix, iy, '#FFE45C', R * 5.2);
        dropFloating();
        finalizeBoss30Turn(5, st.falling.length - beforeDrops, true);
        updateScrollTarget();
        ensureAmmoSmart();
        syncHUD();
        checkWinLose(); drainQueue();
        return;
      }

      var placed = st.grid[r][c];
      if (!placed) { st.turnBossDmg = null; st.turnCounter = null; return; }
      var nb0 = hexNeighbors(r, c);
      var matchCol = placed.color;
      var isWildShot = !!extraShot.isWild;

      // Chocolate Vortex: absorbs the incoming shot and recolors its color neighbors to matchCol!
      for (var vi = 0; vi < nb0.length; vi++) {
        var vCell = st.grid[nb0[vi][0]][nb0[vi][1]];
        if (vCell && vCell.kind === 'special' && vCell.sp === 'vortex') {
          var vr = nb0[vi][0], vc = nb0[vi][1];
          st.grid[r][c] = null;
          st.grid[vr][vc] = null;
          hexNeighbors(vr, vc).forEach(function (vn) {
            var ncl = st.grid[vn[0]][vn[1]];
            if (ncl && ncl.kind === 'color' && !ncl.chain && !ncl.choco &&
                (st.lvDef.goalType !== 'color' || ncl.color !== st.lvDef.goalColor)) ncl.color = matchCol;
          });
          Sound.playBomb();
          addSplash(cellX(vr, vc), cellY(vr), 'fx-chocosplat', R * 3.8);
          addFloat(cellX(vr, vc), cellY(vr) - 8, 'VIRPULIS!', '#FFD882', true);
          st.missCount = 0;
          st.gridVer++; st.aimCache = null;
          dropFloating(); updateScrollTarget(); ensureAmmoSmart(); syncHUD(); checkWinLose(); drainQueue();
          return;
        }
      }

      var group=isWildShot?wildGroup(r,c):matchGroup(r,c,matchCol), matched=group.cells;
      // A direct hit can ignite a lone relay even after its neighbours have fallen.
      var relay = neighboringRelay(r,c);
      if (relay && matched.length < 3 && !isWildShot) {
        matched=[[r,c]]; group.seen={}; group.seen[r+','+c]=1;
      }
      if (relay || matched.length >= 3 || (isWildShot && matched.length >= 2)) {
        st.streak=st.streak%4+1;
        didPop = true;
        if (matched.length >= 5) { triggerShake(); setDevil('joy', 800); }
        if (st.boss && !st.boss.isEngine3 && matched.length >= BOSS_BEHAVIOR.delayAttackOnComboSize) st.boss.cd = Math.min(st.boss.cdMax, st.boss.cd + 1);
        var adjSpecials = [], adjIce = {}, adjPets = [], adjArmored = {}, adjKeys = {};
        matched.forEach(function (pos) {
          hexNeighbors(pos[0], pos[1]).forEach(function (n) {
            var nk = n[0] + ',' + n[1];
            if (group.seen[nk] || adjKeys[nk]) return;
            adjKeys[nk] = 1;
            var nc = st.grid[n[0]][n[1]];
            if (!nc) return;
            if (nc.kind === 'spiky') { popCell(n[0],n[1],1,1); return; }
            if (nc.kind === 'ice' || nc.kind === 'prism') adjIce[nk] = n;
            else if (nc.kind === 'color' && (nc.chain || nc.choco)) adjArmored[nk] = n;
            else if (nc.kind === 'special') adjSpecials.push([n[0], n[1], nc.sp]);
            else if (nc.kind === 'pet') adjPets.push([n[0], n[1], nc]);
          });
        });

        matched.forEach(function (pos, idx) { popCell(pos[0], pos[1], idx, st.streak, 'match'); });
        adjPets.forEach(function (ap) {
          if (st.grid[ap[0]][ap[1]] && st.grid[ap[0]][ap[1]].kind === 'pet') rescuePetAt(ap[0], ap[1], st.grid[ap[0]][ap[1]]);
        });
        Object.keys(adjIce).forEach(function (ik) {
          var p = adjIce[ik], ic = st.grid[p[0]][p[1]];
          if (!ic || (ic.kind !== 'ice' && ic.kind !== 'prism')) return;
          ic.hp--;
          Sound.playIce();
          if (ic.hp <= 0) popCell(p[0], p[1], 2, 1, 'match');
          else addRing(cellX(p[0], p[1]), cellY(p[0]), '#8EE4FF', R * 2.4);
        });
        Object.keys(adjArmored).forEach(function (ak) {
          var p = adjArmored[ak], ac = st.grid[p[0]][p[1]];
          if (!ac) return;
          if (ac.chain) {
            ac.chain--;
            if (ac.chain <= 0) delete ac.chain;
            Sound.playIce();
            addRing(cellX(p[0], p[1]), cellY(p[0]), '#8EE4FF', R * 2.4);
          } else if (ac.choco) {
            ac.choco--;
            if (ac.choco <= 0) delete ac.choco;
            Sound.playStick();
            addSplash(cellX(p[0], p[1]), cellY(p[0]), 'fx-chocosplat', R * 2.4);
          }
        });
        adjSpecials.forEach(function (sp) { triggerSpecial(sp[0], sp[1], sp[2], visited); });
        triggerImpactWobble(r, c, 1.35, ivx, ivy);
        dropFloating();
      } else {
        for (var j = 0; j < nb0.length; j++) {
          var sCell = st.grid[nb0[j][0]][nb0[j][1]];
          if (sCell && sCell.kind === 'special' && sCell.sp === 'star') {
            didPop = true;
            st.streak=st.streak%4+1;
            popCell(r, c, 0, st.streak);
            popCell(nb0[j][0], nb0[j][1], 1, st.streak);
            triggerImpactWobble(r, c, 1.25, ivx, ivy);
            dropFloating();
            break;
          }
        }
        if (!didPop) {
          Sound.playStick();

          triggerImpactWobble(r, c, 1.05, ivx, ivy);
          addRing(ix, iy, COL_HEX[matchCol] || '#FFF4D4', R * 2.25);
        }
      }

      thaw();
      if (st.mode === 'pro') {
        st.missLimit = casualMaxMisses();
        if (st.missLeft > st.missLimit) st.missLeft = st.missLimit;
      }
      if (didPop) {
        st.missCount = 0;
        var dropDelta = st.falling.length - beforeDrops;
        if (st.mode === 'pro' && (matched.length >= 6 || dropDelta >= 4) && st.missLeft < st.missLimit) {
          st.missLeft++;
          addFloat(W * 0.5, cannonY - UI_S * 2.3, '+1 AIZSARDZĪBA!', '#98F5B8', true);
        }
        var full=st.streak===4;
        rally(full || matched.length>=5 || dropDelta>0,full);
        if (banked) creditBank();
        // Detach a cluster for one wild shot. It waits behind any armed booster.
        if(dropDelta>=4 && !st.activeWild && !isWildShot && !st.daily && st.mode==='levels'){
          st.activeWild=true;
          st.aimCache=null;
          addRing(cannonX,cannonY,'#fff093',R*3);
          addFloat(cannonX,cannonY-UI_S*2,'★ Jebkura krāsa!','#fff093',true);
        }
        if (st.streak === 3 && dropDelta<4) addFloat(W * 0.5, cannonY - UI_S * 3.1, 'SĒRIJA ×' + st.streak + '!', '#FFB838', true);
        if (st.streak === 3 && !st.lvDef.compact && !st.boss && st.mode === 'levels') {
          // Friendly Helper Gift on regular levels: turns 1 color bubble into a Golden Star or Rocket!
          var giftSlots = pickRandomColorCells(1);
          if (giftSlots.length) {
            var gp = giftSlots[0], gsp = gameRandom() < 0.5 ? 'star' : 'rocket';
            st.grid[gp[0]][gp[1]] = { kind: 'special', sp: gsp };
            addRing(cellX(gp[0], gp[1]), cellY(gp[0]), '#FFE45C', R * 3.2);
            addSplash(cellX(gp[0], gp[1]), cellY(gp[0]), 'fx-stars', R * 3.2);
            addFloat(cellX(gp[0], gp[1]), cellY(gp[0]) - 8, 'DRAUGU DĀVANA!', '#FFE46B', true);
          }
        }
        if (full && !st.freeFlame) {
          st.freeFlame = true;
          st.boost = 'flame';
          setDevil('star', 0);
          Sound.playFlame();
          addFloat(cannonX, cannonY - UI_S * 2.5, 'BEZMAKSAS UGUNSLODE!', '#FFE45C', true);
        }
      } else {
        st.streak = 0;
        if (st.mode === 'pro') {
          // CASUAL: classic Miss Counter (6 -> 5 -> 4). Drops 1 smooth row only when last dot extinguishes!
          st.missLeft--;
          if (st.missLeft === 1) st.warnUntil = st.time + .48;
          if (st.missLeft <= 0) {
            pushCeilingRow();
            st.missLimit = casualMaxMisses();
            st.missLeft = st.missLimit;
          }
        } else {
          // CAMPAIGN: NEVER drops full ceiling rows on misses! Boss Engine 3.0 handles boss turns deterministically.
          st.missCount++;
          if (st.missCount >= 2) {
            st.missCount = 0;
            if (st.boss && !st.boss.isEngine3) {
              bossLaugh(false);
              if (st.shots > BOSS_BEHAVIOR.disableAttackBelowShots) bossTossBubbles(2);
            } else if (!st.boss) {
              counter();
            }
          }
        }
      }

      if (st.phase === 'play' && st.mode !== 'pro') {
        if (st.boss && st.boss.isEngine3) {
          finalizeBoss30Turn(didPop ? matched.length : 0, st.falling.length - beforeDrops, false);
        } else {
          tickBurningCells();
          if (st.boss && st.boss.hp > 0 && st.shots > BOSS_BEHAVIOR.disableAttackBelowShots) {
            st.boss.cd--;
            if (st.boss.cd <= 0) {
              bossCounterAttack();
              st.boss.cd = (st.boss.key === 'kong' && st.boss.phaseRage) ? 2 : st.boss.cdMax;
            }
            syncBossHUD();
          }
        }
      }

      st.gridVer++;
      st.aimCache = null;
      updateScrollTarget();
      ensureAmmoSmart();
      syncHUD();
      checkWinLose();
      drainQueue();
    }
    function drainQueue() {
      if (st.queuedShot !== null && st.phase === 'play' && !st.proj) {
        st.angle = st.queuedShot;
        st.queuedShot = null;
        shoot();
      }
    }

    function findBestSnapCell(px, py) {
      // Only adjacency depends on the grid. Reuse the frontier for every mouse position.
      var best = null, bestD = Infinity;
      if (snapVersion !== st.gridVer) rebuildFrontier();
      for (var k = 0; k < snapSlots.length; k++) {
        var slot = snapSlots[k], dx = cellX(slot[0],slot[1]) - px, dy = cellY(slot[0]) - py;
        var d = dx*dx + dy*dy;
        if (d < bestD) { bestD = d; best = slot; }
      }
      return best;
    }
    function rebuildFrontier() {
      snapVersion = st.gridVer;
      snapSlots.length = 0;
      for (var r = 0; r < MAX_ROWS; r++) {
        var cols = rowColsNow(r);
        for (var c = 0; c < cols; c++) {
          if (st.grid[r][c]) continue;
          var ok = (r === 0);
          if (!ok) {
            var nbs = hexNeighbors(r, c);
            for (var i = 0; i < nbs.length; i++) if (st.grid[nbs[i][0]][nbs[i][1]]) { ok = true; break; }
          }
          if (ok) snapSlots.push([r,c]);
        }
      }
    }

    function nearestTarget(slot,x,y) {
      var closest=null,best=Infinity;
      hexNeighbors(slot[0],slot[1]).forEach(function(loc) {
        var cell=st.grid[loc[0]][loc[1]];
        if (!cell) return;
        var dx=cellX(loc[0],loc[1])-x,dy=cellY(loc[0])-y,d=dx*dx+dy*dy;
        if (d<best) { best=d; closest=cell; }
      });
      return closest;
    }
    function neighboringRelay(r,c) {
      return (st.mode==='pro' || st.lvDef.goalType==='sun') && hexNeighbors(r,c).find(function(pos) {
        return st.grid[pos[0]][pos[1]]?.sp==='sun';
      });
    }
    // Both the preview and the projectile use these segments, independent of frame rate.
    function getAimCached(angle) {
      var c = st.aimCache;
      if (c && c.angle === angle && c.ver === st.gridVer && c.boost === st.boost &&
          c.wild === st.activeWild && c.sup === st.superAimShots && c.color === st.active && c.sy === st.scrollY && c.drop === st.dropAnim && c.ch === st.chillAimTurns) return c.res;
      var ux = Math.sin(angle), uy = -Math.cos(angle);
      var x = cannonX + ux * UI_S * 1.736, y = cannonY + uy * UI_S * 1.736;
      var route = [[x,y]], radius = R * HIT_RAD, ceiling = cellY(0);
      var flame = st.boost === 'flame', prismHit = false;
      for (var stepN = 0; stepN < 32; stepN++) {
        var wall = ux === 0 ? Infinity : ((ux < 0 ? padX + R : W - padX - R) - x) / ux;
        var distance = (ceiling - y) / uy;
        var hitPrism = false;
        if (!flame) {
          for (var r = 0; r < MAX_ROWS; r++) {
            var dy = cellY(r) - y;
            if (dy > radius || dy < uy * Math.min(distance,wall) - radius) continue;
            for (var col = 0; col < st.grid[r].length; col++) {
              var gcell = st.grid[r][col];
              if (!gcell) continue;
              var dx = cellX(r, col) - x, along = ux * dx + uy * dy;
              var cross = ux * dy - uy * dx;
              if (along < 0 || Math.abs(cross) > radius) continue;
              var cand = Math.max(0, along - Math.sqrt(radius*radius - cross*cross));
              if (cand < distance) { distance = cand; hitPrism = gcell.kind === 'prism'; }
            }
          }
        }
        var length = Math.min(distance,wall);
        x += ux * length; y += uy * length;
        route.push([x,y]);
        if (hitPrism && !prismHit && distance <= wall) {
          prismHit = true;
          ux = -ux;
          continue;
        }
        if (distance <= wall) break;
        ux = -ux;
      }

      var hit = flame ? null : findBestSnapCell(x,y);
      var res = {route:route,snap:hit,bouncePts:route.slice(1,-1),prismHit:prismHit};
      if (!st.boost && res.snap){
        var nearest = nearestTarget(hit,x,y);
        if (nearest && nearest.kind==='spiky') res.hazard=true;
        var group=st.activeWild?wildGroup(hit[0],hit[1]):matchGroup(hit[0],hit[1],st.active);
        var relay=neighboringRelay(hit[0],hit[1]);
        if(group.cells.length>=(st.activeWild?2:3)) res.group=group.cells;
        else if (relay) res.group=[hit,relay];
        if (res.hazard || hexNeighbors(hit[0],hit[1]).some(function(loc) { return st.grid[loc[0]][loc[1]]?.sp==='vortex'; })) res.group=null;
      }
      st.aimCache = {wild:st.activeWild,angle:angle,ver:st.gridVer,boost:st.boost,sup:st.superAimShots,color:st.active,sy:st.scrollY,drop:st.dropAnim,ch:st.chillAimTurns,res:res};
      return res;
    }

    // The sight and the projectile consume the same assisted route.
    function guidedPath(angle) {
      var direct = getAimCached(angle);
      if (!st.superAimShots || st.boost || direct.group) return direct;
      if (direct.checked) return direct.assisted || direct;
      direct.checked=true;
      var cached=st.aimCache;
      for (var n=1;n<=5;n++) {
        for (var dir=-1;dir<=1;dir+=2) {
          var a=angle+dir*n*.012;
          if (a<MIN_ANG || a>MAX_ANG) continue;
          var alt=getAimCached(a);
          if (alt.group) {
            st.aimCache=cached;
            direct.assisted=alt;
            return alt;
          }
        }
      }
      st.aimCache=cached;
      return direct;
    }

    function advanceShot(p,remaining) {
      while (remaining > 0) {
        var to = p.path.route[p.segment], dx = to[0]-p.x, dy = to[1]-p.y;
        var len = Math.hypot(dx,dy);
        if (remaining < len) {
          p.x += dx*remaining/len; p.y += dy*remaining/len;
          return;
        }
        p.x = to[0]; p.y = to[1]; remaining -= len;
        if (++p.segment === p.path.route.length) {
          st.proj = null;
          var slot = p.path.snap;
          if (!slot) { checkWinLose(); return; }
          // Spiky Mine check: direct hit by a normal shot pops the shot without sticking!
          if (p.mode !== 'bomb') {
            var hitSpk=nearestTarget(slot,p.x,p.y);
            if (hitSpk && hitSpk.kind === 'spiky') {
              Sound.playIce();
              addRing(p.x, p.y, '#FF7A48', R * 2.8);
              addCandySparks(p.x, p.y, '#FF9B48', 6);
              addFloat(p.x, p.y - 8, 'DZELOŅI!', '#FF7A48', true);
              st.streak = 0;
              if (st.mode === 'pro') {
                st.missLeft--;
                if (st.missLeft === 1) st.warnUntil = st.time + .48;
                if (st.missLeft <= 0) { pushCeilingRow(); st.missLeft = casualMaxMisses(); }
              } else {
                st.missCount++;
              }
              syncHUD(); checkWinLose(); drainQueue();
              return;
            }
          }
          st.grid[slot[0]][slot[1]] = p.isWild ? {kind:'special', sp:'star'} : {kind:'color', color:p.color};
          resolveSnap(slot[0],slot[1],p.mode === 'bomb',p.vx,p.vy,p.segment>2,{ isWild: !!p.isWild, prismHit: !!(p.path && p.path.prismHit) });
          return;
        }
        p.vx = -p.vx; p.bounceSquash = 1;
        Sound.playBounce();
        addRing(p.x,p.y,'#FFFDF4',R*2.4);
        addCandySparks(p.x,p.y,COL_HEX[p.color],3);
      }
    }

    function shoot() {
      if (st.phase !== 'play' || st.proj || (st.mode !== 'pro' && st.shots <= 0) || st.cancelled) return;
      var ang = Math.max(MIN_ANG, Math.min(MAX_ANG, st.angle));
      var mode = st.boost || 'normal', path = guidedPath(ang);
      st.openingGuide = false;
      tipEl.hidden=true;
      ang = Math.atan2(path.route[0][0]-cannonX,cannonY-path.route[0][1]);
      if (st.streak===4) st.streak=0;
      if (mode === 'bomb') { st.inv.bomb--; st.boost = null; }
      else if (mode === 'flame') {
        if (st.freeFlame) st.freeFlame = false;
        else st.inv.flame--;
        st.boost = null;
      }
      if (st.superAimShots > 0) st.superAimShots--;

      if (st.mode !== 'pro') st.shots--;
      st.recoil = 1;
      if (mode === 'flame') Sound.playFlame(); else Sound.playShoot();

      var isWildShot = !!st.activeWild && mode==='normal';
      if(isWildShot)st.activeWild=false;
      st.proj = {
        x: path.route[0][0], y: path.route[0][1], path: path, segment: 1,
        vx: Math.sin(ang) * SPEED,
        vy: -Math.cos(ang) * SPEED,
        color: st.active,
        mode: mode,
        isWild: isWildShot,
        age: 0,
        bounceSquash: 0,
        trail: []
      };
      st.drawAngle = ang;
      st.active = st.next;
      st.next = pickSmartColor(st.active);
      if (st.devilPose === 'star') st.devilPose = 'aim';
      addRing(st.proj.x, st.proj.y, COL_HEX[st.proj.color] || '#FFE468', R * 2.1);
      syncHUD();
    }

    function swapAmmo() {
      if (st.phase !== 'play' || st.proj) return;
      wake();
      var tmp = st.active; st.active = st.next; st.next = tmp;
      st.swapAnim = 1; st.openingGuide = false;
      Sound.playSwap();
      swapBtn.classList.remove('is-spin'); void swapBtn.offsetWidth; swapBtn.classList.add('is-spin');
    }

    /* ── Ultra-Snappy Lightweight Input Handling (zero forced reflows, instant mouse fire + touch drag!) ── */
    function pointFromEvent(e) {
      if (!cvRect) refreshCvRect();
      var cx = (e.touches && e.touches[0] ? e.touches[0].clientX : e.changedTouches && e.changedTouches[0] ? e.changedTouches[0].clientX : e.clientX);
      var cy = (e.touches && e.touches[0] ? e.touches[0].clientY : e.changedTouches && e.changedTouches[0] ? e.changedTouches[0].clientY : e.clientY);
      return { x: (cx - cvRect.left) * W / (cvRect.width || W), y: (cy - cvRect.top) * H / (cvRect.height || H) };
    }
    function updateAim(pt) {
      lastPaint = 0;
      if (pt.y > cannonY + UI_S * 0.85) { st.cancelled = true; return; }
      st.cancelled = false;
      var dx = pt.x - cannonX;
      var dy = Math.max(10, cannonY - pt.y);
      st.openingGuide=false;
      st.angle = Math.max(MIN_ANG, Math.min(MAX_ANG, Math.atan2(dx, dy)));
    }
    function isNextRingClick(pt) {
      var dx = pt.x - (cannonX + UI_S * 2.65), dy = pt.y - (cannonY + UI_S * 0.46);
      return dx * dx + dy * dy <= (UI_S * 1.25) * (UI_S * 1.25);
    }
    function onPointerDown(e) {
      if (st.phase !== 'play' || !ovEl.hidden || !menuEl.hidden) return;
      if (!ready || e.isPrimary === false || e.button !== 0 || e.target !== cv) return;
      wake();
      bannerEl.classList.remove('is-in');
      if (e.target && e.target.closest && e.target.closest('button, input, .mk-bub-top, .mk-bub-bot, .mk-bub-ov')) return;
      refreshCvRect();
      var pt = pointFromEvent(e);
      if (isNextRingClick(pt)) { swapAmmo(); return; }
      updateAim(pt);
      if (e.pointerType === 'mouse') {

        st.hoverAim = true;
        if (!st.cancelled) {
          if (st.proj) st.queuedShot = st.angle;
          else shoot();
        }
        return;
      }
      // Touch / Pen: drag to aim, lift to shoot!
      touchId = e.pointerId;
      st.aiming = true;
      if (cv.setPointerCapture) cv.setPointerCapture(touchId);
    }
    function onPointerMove(e) {
      if (!ready || st.phase !== 'play' || !ovEl.hidden || !menuEl.hidden || e.isPrimary === false) return;
      if (st.aiming && e.pointerId === touchId) updateAim(pointFromEvent(e));
      else if (e.pointerType === 'mouse') {
        var inside = e.target === cv;
        if (!inside && !st.hoverAim) return;
        if (inside && !st.hoverAim) refreshCvRect();
        if (st.hoverAim !== inside) lastPaint=0;
        st.hoverAim = inside;
        if (inside) updateAim(pointFromEvent(e));
      } else return;
      wake();
    }
    function cancelDrag() {
      lastPaint = 0;
      st.aiming = st.cancelled = st.hoverAim = false;
      touchId = null;
      wake();
    }
    function onPointerUp(e) {
      if (!st.aiming || touchId !== e.pointerId) return;
      if (!ovEl.hidden) { cancelDrag(); return; }
      touchId = null;
      wake();
      var pt = pointFromEvent(e);
      updateAim(pt);
      st.aiming = false;
      if (!st.cancelled) {
        if (st.proj) st.queuedShot = st.angle;
        else shoot();
      }
      st.cancelled = false;
    }
    function onPointerLeave() { st.hoverAim = false; lastPaint=0; wake(); }
    cv.addEventListener('pointercancel', cancelDrag);
    window.addEventListener('blur', cancelDrag);
    window.addEventListener('scroll', forgetRect, true);
    function forgetRect() { cvRect = null; }

    root.addEventListener('pointerdown', onPointerDown);
    root.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    function onKeyDown(e) {
      if (closed || !root.isConnected) return;
      if (document.activeElement && document.activeElement.tagName === 'INPUT' && e.key !== 'Escape') return;
      if (!menuEl.hidden) {
        if (e.key === 'Escape' && hasRound && st.phase === 'play') runMenuAct('resume');
        return;
      }
      if (!ovEl.hidden) {
        if (e.key === 'Escape') {
          if (whoMode === 'records' || whoMode === 'find') openWhoPicker(!player);
          else ovEl.querySelector('[data-m="close"]')?.click();
        }
        return;
      }
      if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('input,textarea,[contenteditable=true]')) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        st.hoverAim = true; st.cancelled = false;
        st.angle = Math.max(MIN_ANG, Math.min(MAX_ANG, st.angle + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? .006 : .035)));
        lastPaint = 0; wake(); return;
      }
      if (e.target.closest?.('button') && (e.key === 'Enter' || e.code === 'Space')) return;
      if (e.key === 'Enter') { e.preventDefault(); shoot(); wake(); return; }
      if (e.code === 'Space' || e.key === 's' || e.key === 'S') { e.preventDefault(); swapAmmo(); }
      else if (e.key === '1') toggleBoost('bomb');
      else if (e.key === '2') toggleBoost('flame');
      else if (e.key === '3') toggleBoost('aim');
      else if (e.key === 'q' || e.key === 'Q') activateSquadCreature('orange');
      else if (e.key === 'e' || e.key === 'E') activateSquadCreature('pink');
      else if (e.key === 'c' || e.key === 'C') activateSquadCreature('green');
      else if (e.key === 'x' || e.key === 'X') activateSquadCreature('blue');
      else if (e.key === 'r' || e.key === 'R') restartRound();
      else if (e.key === 'm' || e.key === 'M') { Sound.toggle(); syncMuteIcon(); }
      else if (e.key === 'w' || e.key === 'W') { Sound.playClick(); cycleWeather(); }
    }
    window.addEventListener('keydown', onKeyDown);

    function toggleBoost(k) {
      if (st.phase !== 'play' || st.proj) return;
      Sound.playClick();
      if (k === 'aim') {
        if (st.superAimShots > 0 || st.inv.aim <= 0) return;
        st.inv.aim--; st.superAimShots = 3;
        addFloat(cannonX, cannonY - R * 2.2, 'SUPER-MĒRĶIS ×3!', '#7CE8FF', true);
      } else {
        if (st.boost === k) { st.boost = null; if (st.devilPose === 'star') st.devilPose = 'aim'; }
        else if (st.inv[k] > 0 || (k === 'flame' && st.freeFlame)) { st.boost = k; if (k === 'bomb') setDevil('star', 0); }
      }
      syncHUD();
    }

    modeBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        Sound.playClick();
        if (b.dataset.mode === st.mode && !st.daily) {
          if (st.mode === 'levels') openLevelPicker();
          return;
        }
        if (b.dataset.mode === 'pro') startProMode();
        else startLevel(prog.lastLevel || 1);
      });
    });
    Object.keys(boostBtns).forEach(function (k) { boostBtns[k].addEventListener('click', function () { toggleBoost(k); }); });
    Object.keys(squadBtns).forEach(function (cid) {
      if (squadBtns[cid]) squadBtns[cid].addEventListener('click', function () { activateSquadCreature(cid); });
    });
    root.querySelector('.mk-bub-bank').addEventListener('click',function () {
      clearTimeout(bannerT);
      bannerEl.innerHTML = '<b>Atbrīvo draugu no ledus</b><small>Divreiz saspridzini burbuļu grupu ar atsitienu pret sienu. Balva ir viena ugunslode.</small>';
      bannerEl.classList.add('is-in');
      bannerT = setTimeout(function () { bannerEl.classList.remove('is-in'); }, 3600);
    });
    swapBtn.addEventListener('click', swapAmmo);
    homeBtn.addEventListener('click', function () { Sound.playClick(); openStartMenu(); });
    lvBtn.addEventListener('click', openLevelPicker);
    whoBtn.addEventListener('click', function () { Sound.playClick(); openWhoPicker(false); });
    boardBtn.addEventListener('click', function () { openLeaderboard(st.mode === 'pro' ? 'pro' : 'levels'); });
    restartBtn.addEventListener('click', function () { Sound.playClick(); restartRound(); });
    muteBtn.addEventListener('click', function () { Sound.toggle(); syncMuteIcon(); });

    function runMenuAct(act) {
      Sound.playClick();
      if (act === 'resume') { returnToMenu=false; closeStartMenu(); wake(); }
      else if (act === 'campaign') startLevel(prog.unlocked || 1);
      else if (act === 'casual') startProMode();
      else if (act === 'who') openWhoPicker(false);
      else if (act === 'board') { closeStartMenu(); openLeaderboard('levels'); }
      else if (act === 'sound') { Sound.toggle(); syncMuteIcon(); openStartMenu(); }
      else if (act === 'map') { closeStartMenu(); openLevelPicker(); }
    }
    menuEl.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-menu]');
      if (!btn) return;
      runMenuAct(btn.dataset.menu);
    });
    menuEl.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.code !== 'Space') return;
      var card = e.target.closest('[data-menu]');
      if (!card || card.tagName === 'BUTTON') return;
      e.preventDefault();
      runMenuAct(card.dataset.menu);
    });

    ovEl.addEventListener('click', function (e) {
      var btn = e.target.closest('button');
      if (!btn) { if (e.target === ovEl) ovEl.querySelector('[data-m="close"]')?.click(); return; }
      if (btn.dataset.who) {
        Sound.playClick();
        whoMode = null;
        player = niceName(btn.dataset.who);
        prog = loadProg(player);
        syncWhoBtn();
        startLevel(prog.unlocked || 1);
        return;
      }
      if (btn.dataset.pick) { Sound.playClick(); whoMode = null; startLevel(+btn.dataset.pick); return; }
      var m = btn.dataset.m;
      if (m === 'close' && whoMode === 'records') { openWhoPicker(!player); return; }
      if (m === 'close' && (returnToMenu || !hasRound || st.phase === 'over')) { openStartMenu(); return; }
      if (m === 'close') { Sound.playClick(); whoMode = null; ovEl.hidden = true; wake(); }
      else if (m === 'guest') { Sound.playClick(); whoMode = null; startLevel(1); }
      else if (m === 'menu') { Sound.playClick(); whoMode = null; openStartMenu(); }
      else if (m === 'daily') {
        var day = today();
        whoMode = null;
        startLevel(1 + (day * 37) % levels.length,day);
      }
      else if (m === 'retry') { Sound.playClick(); whoMode = null; restartRound(); }
      else if (m === 'retrypro') { Sound.playClick(); whoMode = null; startProMode(); }
      else if (m === 'next') { Sound.playClick(); whoMode = null; startLevel(Math.min(levels.length, st.lvDef.id + 1)); }
      else if (m === 'levels') { whoMode = null; openLevelPicker(); }
      else if (m === 'board') { openLeaderboard('levels'); }
      else if (m === 'boardpro') { openLeaderboard('pro'); }
      else if (m === 'who') openWhoPicker(!player);
      else if (m === 'whofind') { Sound.playClick(); openWhoFind(); }
    });

    /* ── Simulation Step ── */
    function step(dt) {
      st.time += dt;
      if (st.dropAnim > 0) { st.dropAnim = Math.max(0, st.dropAnim - dt / 0.26); st.aimCache = null; }
      if (st.recoil > 0) st.recoil = Math.max(0, st.recoil - dt / 0.12);
      if (st.swapAnim > 0) st.swapAnim = Math.max(0, st.swapAnim - dt / 0.20);
      if (st.devilUntil > 0 && st.time >= st.devilUntil) { st.devilPose = st.boost === 'bomb' ? 'star' : 'aim'; st.devilUntil = 0; }
      if (!st.proj) st.scrollY += (st.targetScrollY - st.scrollY) * Math.min(1, dt * 10);
      st.drawAngle += (st.angle - st.drawAngle) * Math.min(1, dt * 36);

      if (st.proj) {
        var p = st.proj;
        p.age += dt;
        if (p.bounceSquash > 0) p.bounceSquash = Math.max(0, p.bounceSquash - dt * 7.5);
        if (p.mode !== 'flame') advanceShot(p, SPEED*dt);
        else {
          var sub = Math.max(1, Math.ceil((SPEED * dt) / (R * 0.48)));
          var sdt = dt / sub, minX = padX + R, maxX = W - padX - R, snapped = false;

          for (var s = 0; s < sub && !snapped; s++) {
            p.x += p.vx * sdt; p.y += p.vy * sdt;
            if (p.x <= minX) {
              p.x = minX + (minX - p.x); p.vx = -p.vx; p.bounceSquash = 1;
              Sound.playBounce(); addRing(minX, p.y, '#FFFDF4', R * 2.4); addCandySparks(minX, p.y, COL_HEX[p.color], 3);
            } else if (p.x >= maxX) {
              p.x = maxX - (p.x - maxX); p.vx = -p.vx; p.bounceSquash = 1;
              Sound.playBounce(); addRing(maxX, p.y, '#FFFDF4', R * 2.4); addCandySparks(maxX, p.y, COL_HEX[p.color], 3);
            }

              for (var fr = 0; fr < MAX_ROWS; fr++) {
                var fcy = cellY(fr);
                if (Math.abs(fcy - p.y) > R * 2.0) continue;
                for (var fc = 0; fc < rowColsNow(fr); fc++) {
                  var fcell = st.grid[fr][fc];
                  if (!fcell) continue;
                  var fdx = cellX(fr, fc) - p.x, fdy = fcy - p.y;
                  if (fdx * fdx + fdy * fdy <= (R * 1.95) * (R * 1.95)) {
                    if (fcell.kind === 'special') triggerSpecial(fr, fc, fcell.sp, {});
                    else popCell(fr, fc, (fr + fc) % 7, 1);
                  }
                }
              }
              if (p.y < cellY(0) - R * 2) {
                st.proj = null; snapped = true; thaw(); rally(true, false);
                if (st.boss && st.boss.isEngine3 && st.bossBrain) {
                  if (st.squad) st.squad.onTurn({ matchedCount: 6, droppedCount: 0, counterplayTriggered: false, rescuedPet: false });
                  var fEvs = st.bossBrain.onGameplayEvent({
                    type: 'SHOT_RESOLVED', matchedCount: 6, droppedCount: 0, usedBankShot: false, usedBooster: true,
                    damageBreakdown: { match: 0, drop: 0, special: 0, booster: 1200, counterplay: 0 },
                    counterplayTriggered: false, counterplayData: null
                  }, buildBoardSnapshot());
                  var bAtk = processBoss30Events(fEvs);
                  if (!bAtk && st.bossBrain.state !== 'DEFEATED') tickBoss30Hazards();
                } else if (st.boss) {
                  damageBoss(1500, true, 'booster');
                }
                st.missCount = 0; st.gridVer++; st.aimCache = null;
                dropFloating(); updateScrollTarget(); ensureAmmoSmart(); syncHUD(); checkWinLose(); drainQueue();
              }
          }
        }
        if (st.proj === p) { p.trail.push([p.x, p.y]); if (p.trail.length > 6) p.trail.shift(); }
      }

      if (!st.proj && st.burst) {
        addFloat(st.burst.x,Math.max(42,st.burst.y),'+'+st.burst.total.toLocaleString('lv'),'#fff497',true);
        st.burst=null;
      }
      // Update damped harmonic spring wobbles on hit/neighbor bubbles
      for (var wi = st.wobbles.length - 1; wi >= 0; wi--) {
        st.wobbles[wi].t += dt;
        if (st.wobbles[wi].t > 0.46) st.wobbles.splice(wi, 1);
      }
      // Update modern expanding shockwave rings, candy droplet sparks & domino pop swells
      for (var rgi = st.rings.length - 1; rgi >= 0; rgi--) {
        st.rings[rgi].life -= dt * 3.8;
        if (st.rings[rgi].life <= 0) st.rings.splice(rgi, 1);
      }
      for (var ski = st.sparks.length - 1; ski >= 0; ski--) {
        var sk = st.sparks[ski];
        sk.vy += 420 * dt; sk.x += sk.vx * dt; sk.y += sk.vy * dt; sk.life -= dt * 2.4;
        if (sk.life <= 0) st.sparks.splice(ski, 1);
      }
      for (var pxi = st.popFx.length - 1; pxi >= 0; pxi--) {
        st.popFx[pxi].t += dt;
        if (st.popFx[pxi].t > (reduced || lowSpec ? .13 : .27)) st.popFx.splice(pxi, 1);
      }

      for (var fi = st.falling.length - 1; fi >= 0; fi--) {
        var f = st.falling[fi];
        f.vy += 1280 * dt; f.x += f.vx * dt; f.y += f.vy * dt;
        if (f.x < padX + R) { f.x = padX + R; f.vx = Math.abs(f.vx) * 0.7; }
        else if (f.x > W - padX - R) { f.x = W - padX - R; f.vx = -Math.abs(f.vx) * 0.7; }
        if (f.y > H - pedH * 0.7) {
          Sound.playDrop(fi % 5);
          addRing(f.x, H - pedH * 0.65, COL_HEX[f.cell.color] || '#FFE45C', R * 2.8);
          addCandySparks(f.x, H - pedH * 0.65, COL_HEX[f.cell.color] || '#FFE45C', 4);
          st.falling.splice(fi, 1);
        }
      }
      for (var ri = st.rescues.length - 1; ri >= 0; ri--) {
        var rc = st.rescues[ri];
        rc.t += dt / 0.65;
        if (rc.t >= 1) { st.rescues.splice(ri, 1); continue; }
        var u = rc.t, ease = 1 - Math.pow(1 - u, 3);
        rc.x = rc.sx + (rc.tx - rc.sx) * ease + Math.sin(u * Math.PI) * 34;
        rc.y = rc.sy + (rc.ty - rc.sy) * ease - Math.sin(u * Math.PI) * 58;
      }

      if (st.phase === 'bonus') {
        st.bonusTimer -= dt;
        if (st.bonusTimer <= 0) {
          if (st.shots > 0) {
            var bonus = st.shots*500;
            st.shots=0; st.score+=bonus;
            if (!reduced) {
              Sound.playRescue();
              for (var n=-1;n<=1;n++) st.bonusStars.push({ x:cannonX,y:cannonY-R,vx:n*94,vy:-390+Math.abs(n)*50,life:1 });
              addFloat(cannonX,cannonY-R*3,'+'+bonus.toLocaleString('lv'),'#ffe46b',true);
            }
            syncHUD();
          } else if (st.bonusStars.length === 0 && st.rescues.length === 0) {
            finishLevel(true);
          }
        }
      }

      for (var bi = st.bonusStars.length - 1; bi >= 0; bi--) {
        var bs = st.bonusStars[bi];
        bs.vy += 680 * dt; bs.x += bs.vx * dt; bs.y += bs.vy * dt; bs.life -= dt * 1.45;
        if (bs.life <= 0) st.bonusStars.splice(bi, 1);
      }
      for (var si = st.splashes.length - 1; si >= 0; si--) { st.splashes[si].life -= dt * 2.6; if (st.splashes[si].life <= 0) st.splashes.splice(si, 1); }
      for (var ti = st.floats.length - 1; ti >= 0; ti--) { st.floats[ti].y -= 42 * dt; st.floats[ti].life -= dt * 1.3; if (st.floats[ti].life <= 0) st.floats.splice(ti, 1); }
      for (var mi = st.beams.length - 1; mi >= 0; mi--) { st.beams[mi].life -= dt * 3.0; if (st.beams[mi].life <= 0) st.beams.splice(mi, 1); }
      // Mid-level Live Action: Flying Golden Candy Star Balloon across open sky!
      if (st.phase === 'play' && ovEl.hidden && menuEl.hidden) {
        if (!st.flyer) {
          st.flyerNext -= dt;
          if (st.flyerNext <= 0) {
            var dir = Math.random() < 0.5 ? 1 : -1;
            st.flyer = {
              x: dir > 0 ? padX - 24 : W - padX + 24,
              baseY: Math.max(padTop + R * 9, cannonY - 76 - Math.random() * 24),
              vx: dir * (44 + Math.random() * 18), ph: 0
            };
          }
        } else {
          st.flyer.ph += dt * 3.2;
          st.flyer.x += st.flyer.vx * dt;
          var fy = st.flyer.baseY + Math.sin(st.flyer.ph) * 9;
          if (st.proj && Math.hypot(st.proj.x - st.flyer.x, st.proj.y - fy) < R * 2.75) {
            var bx = st.flyer.x;
            st.flyer = null;
            st.flyerNext = 16 + Math.random() * 10;
            st.score += 500;
            if (st.mode === 'pro') {
              st.missLeft = Math.min(st.missLimit, st.missLeft + 1);
              addFloat(bx, fy - 6, '+500 BONUSS!', '#FFE46B', true);
            } else {
              st.shots += 2;
              addFloat(bx, fy - 6, '+500 UN +2 ŠĀVIENI!', '#FFE46B', true);
            }
            if (st.boss) damageBoss(800, true);
            Sound.playRescue();
            rally(true, false);
            addSplash(bx, fy, 'fx-stars', R * 5.2);
            addSplash(bx, fy, 'fx-confetti', R * 5.5);
            syncHUD();
          } else if ((st.flyer.vx > 0 && st.flyer.x > W - padX + 34) || (st.flyer.vx < 0 && st.flyer.x < padX - 34)) {
            st.flyer = null;
            st.flyerNext = 14 + Math.random() * 10;
          }
        }
      }
      updateWeather(dt);
    }

    /* ── Canvas Render Loop ── */
    // Six tiny glass candies, baked once. All highlights share the same light source.
    function bakeOrbs() {
      var palette = {
        red: ['#ff914b','#ff3529','#da0639','#77053a','#ffba7d'],
        blue: ['#57ffff','#04bcff','#1556ee','#224391','#70fffa'],
        yellow: ['#fff97c','#ffda19','#ff9005','#bf4703','#fff88b'],
        pink: ['#ff9dda','#ff41ab','#de086f','#8c124d','#ffbfed'],
        green: ['#cbff62','#6ee81a','#00a84b','#04623f','#ceff65'],
        purple: ['#eca2ff','#bb53fc','#7722dd','#48158b','#f2c2ff']
      }, out = {};
      COLORS.forEach(function (name) {
        var c = document.createElement('canvas'), a = c.getContext('2d'), p = palette[name];
        c.width = c.height = 96;
        function oval(x,y,w,h,ang,col) {
          a.beginPath(); a.ellipse(x,y,w,h,ang,0,Math.PI*2); a.fillStyle=col; a.fill();
        }
        var g = a.createRadialGradient(36,26,2,47,45,48);
        [0,.45,.83,1].forEach(function(stop,i){g.addColorStop(stop,p[i]);});
        oval(48,49,46,46,0,'rgba(7,21,55,.52)');
        oval(48,47,45.6,45.6,0,g);
        a.lineWidth=2.6; a.strokeStyle=p[3]; a.stroke();
        var rim = a.createLinearGradient(0,3,0,92);
        rim.addColorStop(0,'#fff'); rim.addColorStop(.47,'rgba(255,255,255,.1)'); rim.addColorStop(1,p[4]);
        a.beginPath(); a.arc(48,47,42.8,0,Math.PI*2); a.strokeStyle=rim; a.stroke();
        var gleam = a.createRadialGradient(55,83,0,55,83,35);
        gleam.addColorStop(0,p[4]); gleam.addColorStop(1,'rgba(255,255,255,0)');
        a.globalAlpha=.87; oval(49,62,38,25,-.2,gleam);
        a.globalAlpha=1;
        // Emboss each colour once, so it remains recognisable on a small board.
        var stamp = new Path2D({
          red:'M48 72 C39 62 25 55 25 43 C25 30 40 26 48 38 C56 26 71 30 71 43 C71 55 57 62 48 72Z',
          blue:'M48 26 L70 49 48 72 26 49Z',
          yellow:'M48 25 L55 40 72 42 60 54 63 71 48 63 33 71 36 54 24 42 41 40Z',
          green:'M29 64 Q19 35 68 29 Q71 71 34 68 L56 44Z',
          purple:'M48 26 L69 38 69 60 48 72 27 60 27 38Z M48 37 L37 43 37 55 48 61 59 55 59 43Z',
          pink:'M38 40 C32 22 64 22 58 40 C77 34 77 63 58 58 C64 76 32 76 38 58 C19 63 19 34 38 40Z'
        }[name]);
        a.save(); a.fillStyle=p[3]; a.globalAlpha=.38; a.fill(stamp);
        a.translate(0,-2); a.fillStyle='#fff'; a.globalAlpha=.32; a.fill(stamp);
        a.globalAlpha=.58; a.lineWidth=1.6; a.strokeStyle=p[0]; a.stroke(stamp);
        a.restore();
        oval(41,25,30,15,-.31,'rgba(255,255,255,.18)');
        oval(31,21,13,6.6,-.54,'#ffffff');
        oval(17,35,3.8,3.8,0,'#fff');
        oval(74,70,6,2.4,-.78,'rgba(255,255,255,.88)');
        out[name]=c;
      });
      return out;
    }
    function drawSprite(key, cx, cy, w, h, ctx) {
      ctx = ctx || front;
      var img = sprites[key];
      if (!img || (img.tagName==='IMG' && (!img.complete || !img.naturalWidth))) return false;
      ctx.drawImage(img, cx - w / 2, cy - h / 2, w, h);
      return true;
    }
    // A tiny air pocket for the travelling party, also visible on the narrow board.
    function glassDome(ctx,x,y,r) {
      ctx.save();
      ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2);
      ctx.fillStyle='#57eaff30'; ctx.fill();
      ctx.strokeStyle='#adfaffdc'; ctx.lineWidth=Math.max(.8,r*.045); ctx.stroke();
      ctx.beginPath(); ctx.arc(x,y,r*.89,3.54,4.35);
      ctx.lineWidth=r*.095; ctx.strokeStyle='#fff'; ctx.lineCap='round'; ctx.stroke();
      ctx.restore();
    }
    function drawBubbleObj(cell, cx, cy, rad, ctx) {
      ctx = ctx || front;
      var d = rad * 2.05;
      if (cell.sp === 'sun') {
        ctx.save();
        ctx.beginPath(); ctx.arc(cx,cy,rad*.96,0,Math.PI*2);
        ctx.fillStyle='#094969'; ctx.fill();
        ctx.lineWidth=rad*.13; ctx.strokeStyle='#ffec87'; ctx.stroke();
        drawSprite('hud-star',cx,cy,d*.85,d*.85,ctx);
        ctx.restore();
        return;
      }
      if (cell.kind === 'color') {
        var orb = orbs[cell.color];
        if (orb) ctx.drawImage(orb, cx - d / 2, cy - d / 2, d, d);
        if (cell.frozen) {
          ctx.save(); ctx.globalAlpha = .78; drawSprite('obs-ice', cx, cy, d, d, ctx); ctx.restore();
        }
        if (cell.jelly) {
          ctx.save(); ctx.globalAlpha = .86; drawSprite('sp-jelly', cx, cy, d * 1.12, d * 1.12, ctx); ctx.restore();
        }
        if (cell.chain) {
          drawSprite('sp-chain', cx, cy, d * 1.12, d * 1.12, ctx);
        }
        if (cell.burn) {
          drawSprite('sp-fire', cx, cy, d * 1.18, d * 1.18, ctx);
          ctx.save();
          ctx.font = '900 ' + Math.max(9, Math.round(rad * 0.95)) + 'px Allo, Fredoka, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.lineWidth = 2.6; ctx.strokeStyle = 'rgba(72, 12, 8, 0.9)';
          ctx.strokeText(String(cell.burn), cx, cy + 1);
          ctx.fillStyle = '#FFF5B8'; ctx.fillText(String(cell.burn), cx, cy + 1);
          ctx.restore();
        }
        if (cell.choco) {
          ctx.save();
          ctx.fillStyle = cell.choco >= 2 ? 'rgba(76, 36, 16, 0.88)' : 'rgba(98, 52, 24, 0.72)';
          ctx.beginPath(); ctx.arc(cx, cy, rad * 0.96, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#d48a4c'; ctx.lineWidth = 1.6; ctx.stroke();
          if (cell.choco === 1) {
            ctx.strokeStyle = 'rgba(255, 228, 178, 0.92)'; ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(cx - rad * 0.48, cy - rad * 0.35); ctx.lineTo(cx, cy + rad * 0.05); ctx.lineTo(cx + rad * 0.42, cy - rad * 0.2);
            ctx.stroke();
          }
          ctx.restore();
        }
        // Boss Engine 3.0 Tactical Hazard Nodes (Nano Banana 3 sprites!)
        if (cell.pod) {
          drawSprite('hz-pod', cx, cy, d * 1.14, d * 1.14, ctx);
          ctx.save();
          ctx.font = '900 ' + Math.max(9, Math.round(rad * 0.92)) + 'px Allo, Fredoka, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.lineWidth = 2.6; ctx.strokeStyle = 'rgba(18, 36, 12, 0.95)';
          ctx.strokeText(String(cell.pod), cx, cy + 1);
          ctx.fillStyle = '#B8FF78'; ctx.fillText(String(cell.pod), cx, cy + 1);
          ctx.restore();
        } else if (cell.anchor) {
          drawSprite('hz-anchor', cx, cy, d * 1.18, d * 1.18, ctx);
        } else if (cell.ember) {
          drawSprite('hz-ember', cx, cy, d * 1.16, d * 1.16, ctx);
          ctx.save();
          ctx.font = '900 ' + Math.max(9, Math.round(rad * 0.92)) + 'px Allo, Fredoka, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.lineWidth = 2.6; ctx.strokeStyle = 'rgba(72, 12, 8, 0.95)';
          ctx.strokeText(String(cell.ember), cx, cy + 1);
          ctx.fillStyle = '#FFF5B8'; ctx.fillText(String(cell.ember), cx, cy + 1);
          ctx.restore();
        } else if (cell.crate) {
          drawSprite('hz-crate', cx, cy, d * 1.16, d * 1.16, ctx);
          ctx.save();
          ctx.font = '900 ' + Math.max(9, Math.round(rad * 0.92)) + 'px Allo, Fredoka, sans-serif';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.lineWidth = 2.6; ctx.strokeStyle = 'rgba(54, 26, 6, 0.95)';
          ctx.strokeText(String(cell.crate), cx, cy + 1);
          ctx.fillStyle = '#FFE878'; ctx.fillText(String(cell.crate), cx, cy + 1);
          ctx.restore();
        }
      } else if (cell.kind === 'prism') {
        drawSprite('hz-prism', cx, cy, d * 1.16, d * 1.16, ctx);
        if (cell.hp === 1) {
          ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.moveTo(cx - rad * 0.45, cy - rad * 0.35); ctx.lineTo(cx + rad * 0.35, cy + rad * 0.4); ctx.stroke();
          ctx.restore();
        }
      } else if (cell.kind === 'special') {
        drawSprite('sp-' + cell.sp, cx, cy, d * 1.1, d * 1.1, ctx);
      } else if (cell.kind === 'pet') {
        if (submerged) glassDome(ctx,cx,cy,rad*.96);
        var petSize = submerged ? d*.88 : d*1.12;
        drawSprite(cell.locked ? 'sp-cage-locked' : cell.pet, cx, cy, petSize, petSize, ctx);
      } else if (cell.kind === 'rock') {
        drawSprite('obs-rock', cx, cy, d * 1.08, d * 1.08, ctx);
      } else if (cell.kind === 'spiky') {
        drawSprite('sp-spiky', cx, cy, d * 1.14, d * 1.14, ctx);
      } else if (cell.kind === 'ice') {
        drawSprite('obs-ice', cx, cy, d * 1.08, d * 1.08, ctx);
        if (cell.hp === 1) {
          ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cx - rad * 0.55, cy - rad * 0.4); ctx.lineTo(cx - rad * 0.05, cy + rad * 0.05); ctx.lineTo(cx + rad * 0.45, cy - rad * 0.25);
          ctx.moveTo(cx - rad * 0.05, cy + rad * 0.05); ctx.lineTo(cx + rad * 0.25, cy + rad * 0.55);
          ctx.stroke(); ctx.restore();
        }
      }
    }

    // The full grid lives on a separate, persistent surface. Aiming never repaints it.
    function drawGrid(ctx) {
      var warnShake = st.mode === 'pro' && st.missLeft === 1 && !reduced && st.phase === 'play' && st.time < st.warnUntil;
      var moving = st.wobbles.length || st.dropAnim > 0 || warnShake || (st.proj && st.proj.mode === 'flame');
      var offset = Math.round(st.scrollY*dpr);
      if (!moving && boardVersion === st.gridVer && boardOffset === offset) return;
      boardVersion = moving ? -1 : st.gridVer;
      boardOffset = offset;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, W+1, H+1);

      // Golden crown-row highlight when mission is 'top' (Atbrīvo virsotni!)
      if (st.lvDef.goalType === 'top') {
        var topY = cellY(0);
        if (topY > -R) {
          ctx.fillStyle = 'rgba(255, 224, 96, 0.14)';
          ctx.fillRect(padX, Math.max(0, topY - R), W - padX * 2, R * 2);
        }
      }

      // Danger line
      var dangerY = cannonY - Math.max(UI_S * 2.2, R * 3.0);
      ctx.strokeStyle = 'rgba(255, 220, 189, 0.36)';
      ctx.setLineDash([5, 5]); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(padX, dangerY); ctx.lineTo(W - padX, dangerY); ctx.stroke();
      ctx.setLineDash([]);

      // Build fast sparse wobble lookup map (only 0..38 active spring cells!)
      var wobMap = null;
      if (st.wobbles.length) {
        wobMap = {};
        for (var wi2 = 0; wi2 < st.wobbles.length; wi2++) {
          var wb = st.wobbles[wi2];
          if (wb.t > 0) wobMap[wb.r + ',' + wb.c] = wb;
        }
      }


      for (var r = 0; r < MAX_ROWS; r++) {
        if (!st.grid[r]) continue;
        var cy = cellY(r);
        if (cy < cropRows*ROW_H || cy > H + R) continue;
        var cols = rowColsNow(r);
        for (var c = 0; c < cols; c++) {
          var cell = st.grid[r][c];
          if (cell) {
            var bx = cellX(r, c);
            var wItem = wobMap ? wobMap[r + ',' + c] : null;
            if (warnShake && r === 0 && !wItem) {
              bx += Math.sin(st.time * 38 + c * 1.3) * 1.15;
              cy = cellY(r) + Math.cos(st.time * 32 + c) * 0.75;
            }
            if (wItem) {
              var env = Math.exp(-wItem.t * 9.5);
              var osc = Math.sin(wItem.t * 36) * env * wItem.amp;
              var push = Math.sin(wItem.t * 22) * env * wItem.amp * R * 0.48;
              var sx = 1 + osc * (wItem.self ? 0.24 : 0.13);
              var sy = 1 - osc * (wItem.self ? 0.20 : 0.11);
              ctx.save();
              ctx.translate(bx + wItem.dx * push, cy + wItem.dy * push);
              ctx.scale(sx, sy);
              drawBubbleObj(cell, 0, 0, R, ctx);
              ctx.restore();
            } else {
              drawBubbleObj(cell, bx, cy, R, ctx);
            }
          } else if (r === 0 && st.lvDef.goalType === 'top') {
            drawSprite('hud-star', cellX(0, c), cy, R * 1.25, R * 1.25, ctx);
          }
        }
      }

      // Pink Jelly Web tether lines connecting Anchors to adjacent jelly bubbles!
      if (st.boss && st.boss.key === 'jelly') {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 114, 198, 0.75)';
        ctx.lineWidth = 2.4;
        for (var ar = 0; ar < MAX_ROWS; ar++) {
          if (!st.grid[ar]) continue;
          for (var ac = 0; ac < rowColsNow(ar); ac++) {
            var acell = st.grid[ar][ac];
            if (!acell || !acell.anchor) continue;
            var ax = cellX(ar, ac), ay = cellY(ar);
            hexNeighbors(ar, ac).forEach(function (nb) {
              var ncl = st.grid[nb[0]] && st.grid[nb[0]][nb[1]];
              if (ncl) {
                ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(cellX(nb[0], nb[1]), cellY(nb[0])); ctx.stroke();
              }
            });
          }
        }
        ctx.restore();
      }

      ctx.restore();
    }

    function draw() {
      var ctx = front;
      drawGrid(board);
      ctx.clearRect(0,0,cv.width,cv.height);
      ctx.save();
      ctx.scale(dpr,dpr);
      // Domino Pop Swell FX (brief glossy 1.0 -> 1.42 pop expansion before burst!)
      for (var pxi2 = 0; pxi2 < st.popFx.length; pxi2++) {
        var pf = st.popFx[pxi2];
        if (pf.t < 0) continue;
        var u = pf.t / 0.13;
        if (u > .6 && !reduced && !lowSpec) {
          // A split rim and droplets keep the impact readable after the centre clears.
          var spread = (pf.t-.078)/.192;
          ctx.save(); ctx.translate(pf.x,pf.y);
          ctx.rotate((pf.x+pf.y)*.17+spread*.65);
          ctx.globalAlpha = Math.max(0,1-spread);
          ctx.strokeStyle=pf.col; ctx.lineWidth=R*(.20-.16*spread); ctx.lineCap='round';
          ctx.fillStyle='#ecffff';
          for (var ray=0; ray<4; ray++) {
            ctx.rotate(Math.PI/2);
            var radius=R*(1.12+spread*(ray%2?.97:.68));
            ctx.beginPath(); ctx.arc(0,0,radius,.06,.94-spread*.73); ctx.stroke();
            ctx.beginPath(); ctx.arc(radius*1.14,0,R*.106,0,Math.PI*2); ctx.fill();
          }
          ctx.restore();
        }
        if (u>=1) continue;
        var psc = 1 + u * 0.42;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - u * u);
        ctx.translate(pf.x, pf.y);
        ctx.scale(psc, psc);
        drawBubbleObj(pf.cell, 0, 0, R);
        ctx.restore();
      }

      // Modern Expanding Shockwave Rings
      for (var rgi2 = 0; rgi2 < st.rings.length; rgi2++) {
        var rg = st.rings[rgi2];
        var progR = 1 - rg.life;
        var rr2 = rg.r0 + (rg.r1 - rg.r0) * (1 - Math.pow(1 - progR, 2.2));
        ctx.save();
        ctx.globalAlpha = Math.max(0, rg.life * 0.72);
        ctx.strokeStyle = rg.col;
        ctx.lineWidth = Math.max(1.2, 2.8 * rg.life);
        ctx.beginPath(); ctx.arc(rg.x, rg.y, rr2, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      // Four-point sugar crystals among the small droplets.
      for (var ski2 = 0; ski2 < st.sparks.length; ski2++) {
        var sk2 = st.sparks[ski2];
        ctx.save();
        ctx.globalAlpha = Math.max(0, sk2.life);
        ctx.fillStyle = sk2.col;
        if (!lowSpec && ski2 % 3 === 0) {
          ctx.translate(sk2.x,sk2.y);
          var a = sk2.r * (1 + sk2.life);
          ctx.fillStyle = '#fff9d6'; ctx.beginPath(); ctx.moveTo(0,-a*1.35);
          ctx.lineTo(a*.24,-a*.22); ctx.lineTo(a,0); ctx.lineTo(a*.24,a*.22);
          ctx.lineTo(0,a*1.35); ctx.lineTo(-a*.24,a*.22); ctx.lineTo(-a,0); ctx.lineTo(-a*.24,-a*.22);
          ctx.closePath(); ctx.fill(); ctx.restore(); continue;
        }
        ctx.beginPath(); ctx.arc(sk2.x, sk2.y, sk2.r * (0.4 + sk2.life * 0.6), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }


      if (st.phase === 'play' && !st.proj && (st.openingGuide || st.aiming || st.hoverAim || st.superAimShots > 0)) {
        var aim = guidedPath(st.angle), pts = aim.route;
        ctx.save();
        var dotCol = st.boost === 'flame' ? '#FF7A28' : aim.hazard ? '#ff673b' : aim.group ? '#ffe472' : '#abefff';
        if (st.cancelled) {
          ctx.fillStyle = '#fff6db';
          ctx.font = 'bold 12px system-ui'; ctx.textAlign = 'center';
          ctx.fillText('Šāviens atcelts',cannonX,cannonY-65);
          ctx.globalAlpha = .32;
        }
        var spacing = Math.max(8, R * 1.04), phaseOff = reduced ? 0 : (st.time * 38) % spacing;
        for (var i = 0; i < pts.length - 1; i++) {
          var x1 = pts[i][0], y1 = pts[i][1], x2 = pts[i + 1][0], y2 = pts[i + 1][1];
          var segLen = Math.hypot(x2 - x1, y2 - y1);
          if (segLen < 1) continue;
          var endCut = (i === pts.length - 2 && aim.snap && !st.cancelled && st.boost !== 'flame') ? R * 1.32 : 0;
          var ux = (x2 - x1) / segLen, uy = (y2 - y1) / segLen;
          for (var d = phaseOff; d < segLen - endCut; d += spacing) {
            var dx = x1 + ux * d, dy = y1 + uy * d;
            if (!lowSpec) {
              ctx.fillStyle = 'rgba(13,35,87,.45)'; ctx.beginPath(); ctx.arc(dx,dy,Math.max(3,R*.34),0,Math.PI*2); ctx.fill();
            }
            ctx.fillStyle = dotCol; ctx.beginPath(); ctx.arc(dx, dy, Math.max(1.9, R * 0.22), 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#FFFDF5'; ctx.beginPath(); ctx.arc(dx - 0.5, dy - 0.5, Math.max(0.8, R * 0.09), 0, Math.PI * 2); ctx.fill();
          }
        }
        if (aim.bouncePts && aim.bouncePts.length) {
          for (var bp = 0; bp < aim.bouncePts.length; bp++) {
            var bx2 = aim.bouncePts[bp][0], by2 = aim.bouncePts[bp][1];
            ctx.strokeStyle = '#FFFDF4'; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.arc(bx2, by2, R * 0.55, 0, Math.PI * 2); ctx.stroke();
          }
        }
        if (aim.snap && !st.cancelled && st.boost !== 'flame') {
          if (aim.group) {
            ctx.lineWidth = 1.25; ctx.strokeStyle = '#fff296';
            for (var k=1; k<aim.group.length; k++) {
              var loc = aim.group[k];
              ctx.beginPath(); ctx.arc(cellX(loc[0],loc[1]),cellY(loc[0]),R*.97,0,Math.PI*2); ctx.stroke();
            }
          }
          var gx = cellX(aim.snap[0], aim.snap[1]), gy = cellY(aim.snap[0]);
          ctx.globalAlpha = .68;
          if (st.boost === 'bomb'||st.activeWild) drawSprite('sp-star', gx, gy, R * 2.02, R * 2.02);
          else drawBubbleObj({ kind: 'color', color: st.active }, gx, gy, R * 0.96);
          ctx.globalAlpha = .9;
          ctx.strokeStyle = dotCol; ctx.lineWidth = st.superAimShots > 0 ? 1.9 : 1.45;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(gx, gy, R * 1.04, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.restore();
      }

      // Boss Engine 3.0 Telegraph Weak-Node Target Rings (readable counterplay markers!)
      if (st.boss && st.boss.isEngine3 && st.bossBrain && st.bossBrain.state === 'TELEGRAPH_WINDUP' && st.bossBrain.activeIntent && st.bossBrain.activeIntent.weakNodes) {
        var wNodes = st.bossBrain.activeIntent.weakNodes;
        var pulseW = reduced ? 1 : (0.94 + 0.14 * Math.sin(st.time * 7.5));
        ctx.save();
        for (var wni = 0; wni < wNodes.length; wni++) {
          var wn2 = wNodes[wni];
          if (!st.grid[wn2.r] || !st.grid[wn2.r][wn2.c]) continue;
          var wx2 = cellX(wn2.r, wn2.c), wy2 = cellY(wn2.r);
          ctx.strokeStyle = '#78F0FF';
          ctx.lineWidth = 2.2;
          ctx.setLineDash([4, 3]);
          ctx.beginPath(); ctx.arc(wx2, wy2, R * 1.24 * pulseW, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
          ctx.strokeStyle = '#FFE468';
          ctx.lineWidth = 1.6;
          var cr = R * 1.52 * pulseW;
          ctx.beginPath();
          ctx.moveTo(wx2 - cr, wy2); ctx.lineTo(wx2 - R * 0.9, wy2);
          ctx.moveTo(wx2 + R * 0.9, wy2); ctx.lineTo(wx2 + cr, wy2);
          ctx.moveTo(wx2, wy2 - cr); ctx.lineTo(wx2, wy2 - R * 0.9);
          ctx.moveTo(wx2, wy2 + R * 0.9); ctx.lineTo(wx2, wy2 + cr);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Beams
      for (var bi = 0; bi < st.beams.length; bi++) {
        var bm = st.beams[bi];
        ctx.save(); ctx.globalAlpha = Math.max(0, bm.life); ctx.lineCap = 'round';
        ctx.strokeStyle = bm.col; ctx.lineWidth = R * 1.45 * bm.life;
        var reach=bm.relay && !reduced ? Math.min(1, (1-bm.life)*3.2) : 1;
        var endX=bm.x1+(bm.x2-bm.x1)*reach, endY=bm.y1+(bm.y2-bm.y1)*reach;
        ctx.beginPath(); ctx.moveTo(bm.x1, bm.y1); ctx.lineTo(endX,endY); ctx.stroke();
        if (bm.relay && !lowSpec && !reduced) drawSprite('hud-star',endX,endY,R*1.6,R*1.6,ctx);
        ctx.strokeStyle = '#FFFDF4'; ctx.lineWidth = R * 0.55 * bm.life; ctx.stroke();
        ctx.restore();
      }


      if (st.proj) {
        var p = st.proj;
        if (!reduced && p.trail.length>1) {
          ctx.save(); ctx.lineCap='round';
          ctx.strokeStyle=p.mode==='flame'?'#ff8b23':p.mode==='bomb'?'#ffe86c':COL_HEX[p.color]||'#cffcff';
          for (var j=1;j<p.trail.length;j++) {
            var strength=j/p.trail.length;
            ctx.globalAlpha=.68*strength;
            ctx.lineWidth=R*1.15*strength;
            ctx.beginPath(); ctx.moveTo(p.trail[j-1][0],p.trail[j-1][1]);
            ctx.lineTo(p.trail[j][0],p.trail[j][1]); ctx.stroke();
          }
          ctx.restore();
        }
        for (var ti = 0; ti < p.trail.length; ti++) {
          var al = (ti + 1) / (p.trail.length + 1) * 0.42;
          ctx.fillStyle = p.mode === 'flame' ? 'rgba(255,132,36,' + al + ')' : p.mode === 'bomb' ? 'rgba(255,220,72,' + al + ')' : 'rgba(255,250,220,' + al + ')';
          ctx.beginPath(); ctx.arc(p.trail[ti][0], p.trail[ti][1], R * 0.62 * ((ti + 1) / p.trail.length), 0, Math.PI * 2); ctx.fill();
        }
        var flyAng = Math.atan2(p.vx, -p.vy);
        var jWob = Math.sin(p.age * 42) * 0.065;
        var bSq = p.bounceSquash * 0.24;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(flyAng);
        ctx.scale(0.90 + jWob + bSq, 1.13 - jWob - bSq * 0.75);
        if (p.mode === 'bomb' || p.isWild) drawSprite('sp-star', 0, 0, R * 2.5, R * 2.5);
        else if (p.mode === 'flame') drawSprite('btn-flame', 0, 0, R * 2.45, R * 2.45);
        else drawBubbleObj({ kind: 'color', color: p.color }, 0, 0, R);
        ctx.restore();
      }

      for (var fi = 0; fi < st.falling.length; fi++) drawBubbleObj(st.falling[fi].cell, st.falling[fi].x, st.falling[fi].y, R * 0.94);


      // Soft translucent frosted-cloud platform grounding the Devil & Golden Cannon
      ctx.save();
      ctx.fillStyle = pedGrad || 'rgba(255,232,244,.72)';
      ctx.globalAlpha = 0.82;
      ctx.beginPath(); ctx.ellipse(W * 0.5, H - 7, 86, 9.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.7;
      ctx.strokeStyle = 'rgba(255, 245, 250, .85)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.restore();

      {
      var devKey = st.devilPose === 'joy' ? 'devil-joy' : st.devilPose === 'star' ? 'devil-star' : 'devil-aim';
      var devH = Math.min(72, UI_S * 3.85), devW = devH * 0.92;
      var devJump = !reduced && st.devilPose === 'joy' ? Math.abs(Math.sin(st.time * 12)) * 11 : 0;
      ctx.save();
      ctx.translate(cannonX - UI_S * 3.35, H - pedH * 0.52 - devH * 0.42 - devJump);
      ctx.rotate(reduced ? 0 : st.drawAngle * 0.06);
      if (submerged) {
        ctx.scale(.80,.80);
        glassDome(ctx,0,-devH*.03,devH*.55);
      }
      drawSprite(devKey, 0, 0, devW, devH);
      ctx.restore();
      }
      // Cannon base + clean nested next-bubble golden ring (zero clumsy floating text box!)
      drawSprite('cannon-base', cannonX + UI_S * 0.55, cannonY + UI_S * 0.35, UI_S * 4.0, UI_S * 2.85);
      var nextSc = st.swapAnim > 0 ? (0.75 + 0.25 * Math.cos(st.swapAnim * Math.PI)) : 1.05;
      var nx = cannonX + UI_S * 2.65, ny = cannonY + UI_S * .46, nr = R * 1.32;
      ctx.fillStyle = 'rgba(24, 46, 96, .72)'; ctx.strokeStyle = '#ffd984'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(nx, ny, nr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      drawBubbleObj({ kind: 'color', color: st.next }, nx, ny, R * nextSc);

      var barW = UI_S * 2.45, barH = UI_S * 3.1;
      ctx.save();
      ctx.translate(cannonX, cannonY); ctx.rotate(st.drawAngle);
      ctx.scale(1 + st.recoil * 0.09, 1 - st.recoil * 0.16);
      drawSprite('cannon-barrel', 0, -barH * 0.16, barW, barH);
      if (!st.proj && st.phase === 'play') {
        var my = -barH * 0.56;
        if (st.boost === 'bomb' || (!st.boost && st.activeWild)) drawSprite('sp-star', 0, my, R * 2.25, R * 2.25);
        else if (st.boost === 'flame') drawSprite('btn-flame', 0, my, R * 2.2, R * 2.2);
        else {
          ctx.fillStyle='#fff3c4'; ctx.beginPath(); ctx.arc(0,my,R*1.24,0,Math.PI*2); ctx.fill();
          drawBubbleObj({ kind: 'color', color: st.active }, 0, my, R * 1.18);
        }
      }
      ctx.restore();

      for (var ri = 0; ri < st.rescues.length; ri++) {
        var rp = st.rescues[ri], rsz = UI_S * (1.8 + Math.sin(rp.t * Math.PI) * 0.55);
        if (submerged) glassDome(ctx,rp.x,rp.y,rsz*.57);
        drawSprite(rp.pet, rp.x, rp.y, rsz, rsz);
      }
      for (var si2 = 0; si2 < st.bonusStars.length; si2++) {
        var bs = st.bonusStars[si2];
        ctx.save(); ctx.globalAlpha = Math.max(0, bs.life); drawSprite('hud-star', bs.x, bs.y, UI_S * 1.4, UI_S * 1.4); ctx.restore();
      }
      for (var sp = 0; sp < st.splashes.length; sp++) {
        var fx = st.splashes[sp], sc = 0.55 + (1 - fx.life) * 0.75;
        ctx.save(); ctx.globalAlpha = Math.max(0, fx.life); ctx.translate(fx.x, fx.y); ctx.rotate(fx.rot);
        drawSprite(fx.kind, 0, 0, fx.size * sc, fx.size * sc); ctx.restore();
      }
      for (var fl = 0; fl < st.floats.length; fl++) {
        var ft = st.floats[fl];
        ctx.save(); ctx.globalAlpha = Math.max(0, ft.life);
        ctx.font = '900 ' + (ft.big ? Math.round(UI_S * 0.82) : Math.round(UI_S * 0.64)) + 'px Allo, Fredoka, Inter, sans-serif';
        ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(84, 12, 42, 0.82)';
        var half = Math.min(W/2,ctx.measureText(ft.text).width/2+5);
        var tx = Math.max(half,Math.min(W-half,ft.x));
        ctx.strokeText(ft.text,tx,ft.y,W-10); ctx.fillStyle=ft.col; ctx.fillText(ft.text,tx,ft.y,W-10);
        ctx.restore();
      }
      // Flying Golden Candy Star Balloon bonus target
      if (st.flyer && st.phase === 'play') {
        var fy2 = st.flyer.baseY + Math.sin(st.flyer.ph) * 9;
        var fw = R * 3.4, fh = fw * 1.55;
        ctx.save();
        ctx.translate(st.flyer.x, fy2);
        ctx.rotate(Math.sin(st.flyer.ph * 0.8) * 0.1);
        if (submerged) {
          ctx.scale(st.flyer.vx > 0 ? -1 : 1,1);
          glassDome(ctx,0,0,R*1.95);
          if (!drawSprite('koi',0,0,fw*1.12,fw*1.12)) drawSprite('hud-star',0,0,fw*.75,fw*.75);
        } else drawSprite('mini-balloon', 0, 0, fw, fh);
        ctx.restore();
      }
      // Golden raindrop collectible inside playfield
      if (wx.kind === 'rain' && wx.goldDrop) {
        ctx.save();
        ctx.globalAlpha = wx.alpha;
        ctx.fillStyle = '#FFE45C';
        ctx.beginPath(); ctx.arc(wx.goldDrop.x, wx.goldDrop.y, R * 0.72, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#FFFDF4'; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      drawWeatherFull();
    }

    function loop(ts) {
      rafId = 0;
      if (closed || document.hidden || !visible) { lastT=0; return; }
      if(!ovEl.hidden || !menuEl.hidden){lastT=lastPaint=0;return;}
      if(lastT && !st.proj && !st.aiming && ts-lastT < (lowSpec?30:14)){wake();return;}
      var dt = lastT ? Math.min(.05,(ts-lastT)/1000) : 0;
      lastT=ts;
      step(dt);
      var active = st.proj || st.phase==='bonus' || st.falling.length || st.rescues.length ||
        st.splashes.length || st.rings.length || st.sparks.length || st.popFx.length || st.wobbles.length ||
        st.floats.length || st.beams.length || st.bonusStars.length || st.recoil || st.swapAnim || st.devilUntil ||
        st.dropAnim > 0 || st.flyer || (st.mode === 'pro' && st.missLeft === 1 && !reduced && st.time < st.warnUntil) ||
        wx.kind !== 'clear' || wx.flash > 0 ||
        Math.abs(st.angle-st.drawAngle)>.0005 || Math.abs(st.targetScrollY-st.scrollY)>.02;
      var aiming = ovEl.hidden && menuEl.hidden && st.phase==='play' && (st.hoverAim || st.aiming || st.superAimShots>0) && !st.cancelled;
      var pulsingTelegraph = !reduced && ovEl.hidden && menuEl.hidden && st.phase==='play' && st.boss && st.boss.isEngine3 && st.bossBrain && st.bossBrain.state === 'TELEGRAPH_WINDUP';
      // Zero idle GPU waste: do NOT run 60 FPS RAF when completely stationary!
      // Weather & bonus balloon timers advance on a lightweight 1Hz idleTimer when not animating.
      if (active || !lastPaint || boardVersion !== st.gridVer ||
          ((aiming || pulsingTelegraph) && !reduced && ts-lastPaint >= (lowSpec ? 48 : 34)) || previousMotion) {
        draw();
        lastPaint=ts;
      }
      previousMotion=!!active;
      if (active || ((aiming || pulsingTelegraph) && !reduced)) wake();
      else lastT=lastPaint=0;
    }
    var idleTimer = setInterval(function () {
      if (closed || document.hidden || !visible || !ready || rafId) return;
      if (!ovEl.hidden || !menuEl.hidden || st.phase !== 'play') return;
      if (!st.flyer) {
        st.flyerNext -= 1;
        if (st.flyerNext <= 0) {
          var dir = Math.random() < 0.5 ? 1 : -1;
          st.flyer = {
            x: dir > 0 ? padX - 24 : W - padX + 24,
            baseY: Math.max(padTop + R * 9, cannonY - 76 - Math.random() * 24),
            vx: dir * (44 + Math.random() * 18), ph: 0
          };
          wake();
        }
      }
      if (!submerged && !st.daily && !reduced && wx.kind === 'clear') {
        wx.nextCheck -= 1;
        if (wx.nextCheck <= 0) {
          wx.nextCheck = 26 + Math.random() * 18;
          if (Math.random() < 0.35) {
            var kinds = ['rain', 'thunder', 'snow', 'wind'];
            setWeather(kinds[(Math.random() * kinds.length) | 0]);
            wake();
          }
        }
      }
    }, 1000);

    function resume() {
      lastT=lastPaint=0;
      if (document.hidden || !visible) {
        fight.forEach(function (anim) { anim.cancel(); });
        cancelAnimationFrame(rafId); rafId=0; st.hoverAim=st.aiming=false; touchId=null;
      } else wake();
    }
    var panels = new MutationObserver(function () {
      var blocked = !ovEl.hidden || !menuEl.hidden;
      if (!blocked) cv.focus({preventScroll:true});
      root.querySelector('.mk-bub-top').inert = blocked;
      root.querySelector('.mk-bub-bot').inert = blocked;
      resume();
    });
    panels.observe(ovEl,{attributes:true,attributeFilter:['hidden']});
    panels.observe(menuEl,{attributes:true,attributeFilter:['hidden']});
    document.addEventListener('visibilitychange',resume);
    var view = typeof IntersectionObserver === 'function' ? new IntersectionObserver(function (entries) {
      visible=entries[entries.length-1].isIntersecting; resume();
    }) : null;
    if (view) view.observe(root);
    var ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(function () {
      resize();
    }) : null;
    if (ro) { ro.observe(stageEl); ro.observe(root); }

    var initLv = prog.lastLevel || 1;
    resize();
    // Load clean individual lightweight WebP sprites directly (no 400KB giant sheet decode!)
    sprites = loadSprites(refreshArt);

    loadLevelsJson().then(function (list) {
      if (closed) return;
      levels = list; ready = true;
      var ros = getRoster();
      if (!player && (ros.duty.length || ros.all.length)) {
        openWhoPicker(true);
      } else {
        openStartMenu();
      }
    });
    window.__mkBubbleCmd = {
      sound: function () { Sound.toggle(); syncMuteIcon(); },
      muted: function () { return Sound.isMuted(); },
      openMenu: function () { openStartMenu(); },
      openMap: function () { closeStartMenu(); openLevelPicker(); },
      openLevel: function (n) { startLevel(n); },
      startCasual: function () { startProMode(); },
      openWho: function () { openWhoPicker(false); },
      setWeather: function (k) { setWeather(k); draw(); },
      spawnFlyer: function () { st.flyer = { x: W * 0.62, baseY: cannonY - 82, vx: -48, ph: 0 }; draw(); },
      activateCreature: function (cid) { activateSquadCreature(cid); },
      shootAt: function (ang, boost) {
        if (boost) { st.boost = boost; }
        st.angle = ang; st.drawAngle = ang; st.cancelled = false;
        shoot(); wake();
      },
      bossState: function () {
        if (!st.bossBrain) return null;
        return {
          id: st.bossBrain.def.id,
          state: st.bossBrain.state,
          hp: st.bossBrain.hp,
          maxHp: st.bossBrain.maxHp,
          meter: st.bossBrain.meter,
          phaseActiveTurns: st.bossBrain.phaseActiveTurns,
          stateTurnsLeft: st.bossBrain.stateTurnsLeft,
          weakNodes: (st.bossBrain.activeIntent && st.bossBrain.activeIntent.weakNodes) || [],
          shots: st.shots,
          squadEnergy: st.squad ? st.squad.energy : 0,
          activeColor: st.active,
          nextColor: st.next,
          projActive: !!st.proj,
          phase: st.phase,
          cellPos: function (r, c) { return [cellX(r, c), cellY(r)]; },
          cannonPos: [cannonX, cannonY]
        };
      }
    };

    function close() {
      if (closed) return;
      closed = true;
      clearInterval(idleTimer);
      clearBattle();
      Sound.close();
      clearTimeout(bannerT);
      cancelAnimationFrame(rafId);
      if (ro) ro.disconnect();
      if (view) view.disconnect();
      panels.disconnect();
      window.removeEventListener('blur',cancelDrag);
      window.removeEventListener('scroll',forgetRect,true);
      document.removeEventListener('visibilitychange',resume);
      root.removeEventListener('pointerdown', onPointerDown);
      root.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('minka:personal-emoji', onPersonalEmoji);
      if (window.__mkBubbleCmd) delete window.__mkBubbleCmd;
      if (root.parentNode) root.parentNode.removeChild(root);
    }

    return { close: close };
  }

  window.MinkaBubble = { open: open };
})();
