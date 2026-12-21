(function () {
  'use strict';
  if (window.MinkaCoffeeWorld) return;

  var ASSET = 'assets/candy/coffee/';
  var STORE_KEY = 'minkaCoffeeWorldV1';
  var MAX_LV=1000, ROOT='assets/candy/syrup/';
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function fmt(n) { return Math.max(0, Math.round(n || 0)).toLocaleString('lv-LV'); }
  function readAllProg() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; } catch (_e) { return {}; }
  }
  function writeAllProg(all) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(all)); } catch (_e) {}
  }
  function defaultProg() {
    return {
      unlocked: 1, stars: {}, beans: 0, cups: 0, bestScore: 0,
      boosts: { bomb: 2, grinder: 1, frother: 1, syrup: 1, moka: 1 },
      streakClaimDay: ''
    };
  }
  function getProg(name) {
    if (!name) return defaultProg();
    var all = readAllProg(), p = all[name] || defaultProg();
    if (!p.stars) p.stars = {};
    if (!p.scores || typeof p.scores !== 'object') p.scores = {};
    if (!p.boosts) p.boosts = { bomb: 2, grinder: 1, frother: 1, syrup: 1, moka: 1 };
    if (!p.unlocked || p.unlocked < 1) p.unlocked = 1;
    p.unlocked=Math.min(MAX_LV,p.unlocked|0);
    // The original finale could record a win but not unlock its successor.
    if(p.unlocked===100 && p.stars[100]>0)p.unlocked=101;
    return p;
  }
  function saveProg(name, p) {
    if (!name) return;
    var all = readAllProg();
    all[name] = p;
    writeAllProg(all);
  }
  function mergeRemoteProg(name, remote) {
    if (!name || !remote || typeof remote !== 'object') return;
    var p = getProg(name), changed = false;
    if ((remote.unlocked || 1) > p.unlocked) { p.unlocked = Math.min(MAX_LV, remote.unlocked); changed = true; }
    if ((remote.beans || 0) > p.beans) { p.beans = remote.beans; changed = true; }
    if ((remote.cups || 0) > p.cups) { p.cups = remote.cups; changed = true; }
    if ((remote.bestScore || 0) > (p.bestScore || 0)) { p.bestScore = remote.bestScore; changed = true; }
    Object.keys(remote.scores || {}).forEach(function (k) {
      var score = Number(remote.scores[k]);
      if (+k >= 1 && +k <= MAX_LV && Number.isInteger(+k) && Number.isFinite(score) && score > (p.scores[k] || 0)) {
        p.scores[k] = score;
        changed = true;
      }
    });
    Object.keys(remote.stars || {}).forEach(function (k) {
      if ((p.stars[k] || 0) < remote.stars[k]) { p.stars[k] = remote.stars[k]; changed = true; }
    });
    if (changed) saveProg(name, p);
  }
  // Keep the list available offline, but distinguish this device from a successful sync.
  function refreshRecords(list, pull, paint) {
    var status = document.createElement('div'), pending = false;
    status.className = 'cw-sync';
    status.setAttribute('role', 'status');
    list.parentNode.insertBefore(status, list);
    function refresh() {
      if (pending) return;
      pending = true;
      status.hidden = false;
      status.textContent = 'Atjauno kolēģu rekordus…';
      var timer = setTimeout(function () {
        if (list.isConnected) status.textContent = 'Gaida serveri. Pagaidām redzami saglabātie rezultāti.';
      }, 2400);
      Promise.resolve().then(pull).catch(function () { return false; }).then(function (ok) {
        clearTimeout(timer);
        pending = false;
        if (!list.isConnected) return;
        status.hidden = !!ok;
        if (!ok) {
          status.textContent = 'Redzami tikai šajā ierīcē saglabātie rekordi. ';
          var retry = document.createElement('button');
          retry.type = 'button';
          retry.textContent = 'Atjaunot';
          retry.onclick = refresh;
          status.appendChild(retry);
        }
        paint();
      });
    }
    refresh();
    window.MinkaWatchBoard?.(list, ['progress'], function () {
      return pull().then(function (ok) { if (ok && list.isConnected) { status.hidden = true; paint(); } });
    });
    if (getLeaderboard().length) paint();
    else list.textContent = '';
  }
  function getLeaderboard() {
    var all = readAllProg(), rows = [];
    Object.keys(all).forEach(function (name) {
      var p = all[name];
      if (!p || typeof p !== 'object') return;
      var beans = Number(p.beans) || 0, cups = Number(p.cups) || 0;
      var unlocked = Number(p.unlocked) || 1, best = Number(p.bestScore) || 0;
      var stars = Object.keys(p.stars || {}).reduce(function (s, k) { return s + (Number(p.stars[k]) || 0); }, 0);
      // Old saves only know a single high score. Keep it as a floor, never add it twice.
      var total = Object.values(p.scores || {}).reduce(function (sum, score) {
        return sum + (Number.isFinite(score) && score > 0 ? score : 0);
      }, 0);
      var points = Math.max(best, total);
      if (beans > 0 || cups > 0 || unlocked > 1 || points > 0 || stars > 0) {
        rows.push({ name: name, beans: beans, cups: cups, level: Math.min(MAX_LV, unlocked), stars: stars, bestScore: best, points: points });
      }
    });
    rows.sort(function (a, b) {
      return b.points - a.points || b.level - a.level || a.name.localeCompare(b.name, 'lv');
    });
    return rows;
  }

  /* ── Coffee Check-In API Gate (Shift-Day Live Check + 3-Day Streak + 2nd Cup Bonus) ── */
  var apiCache = Object.create(null);
  function isAnonName(name) {
    var n = String(name || '').trim();
    if (!n || /^anonīm/i.test(n) || n === '?') return true;
    try {
      var fn = window.MinkaAnimals || (window.parent && window.parent.MinkaAnimals);
      var an = typeof fn === 'function' ? fn() : [];
      if (Array.isArray(an) && an.some(function (a) { return a && a.name === n; })) return true;
    } catch (_e) {}
    return false;
  }
  function shiftDayKey() {
    try {
      if (typeof window.__minkaCoffeeDayKey === 'function') {
        var k = window.__minkaCoffeeDayKey();
        if (k && k !== 'unknown') return k;
      }
    } catch (_e) {}
    var d = new Date();
    if (d.getHours() < 8) d.setDate(d.getDate() - 1);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function prevDayStr(dayStr, back) {
    var parts = String(dayStr || '').split('-').map(Number);
    if (parts.length !== 3) return '';
    var d = new Date(parts[0], parts[1] - 1, parts[2] - back);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function normKey(name) {
    return String(name || '').trim().toLowerCase().replace(/\s+/g, ' ');
  }
  // A person's count in a name -> count map: the full name, or a bare first name standing for exactly one
  // full name. Never another person who only shares the first name ("Alfa Tests" is not "Alfa Cits").
  function countFor(map, name) {
    var nk = normKey(name), keys = Object.keys(map || {}), hit = [];
    for (var i = 0; i < keys.length; i++) {
      var k = normKey(keys[i]);
      if (k === nk) return Math.max(0, Number(map[keys[i]]) || 0);
      var short = k.indexOf(' ') < 0 ? k : nk.indexOf(' ') < 0 ? nk : '';
      if (short.length >= 3 && (k === short ? nk : k).indexOf(short + ' ') === 0) hit.push(keys[i]);
    }
    return hit.length === 1 ? Math.max(0, Number(map[hit[0]]) || 0) : 0;
  }
  function countFromStore(day, name) {
    try {
      var st = JSON.parse(localStorage.getItem('minkaCoffeeCountsV1') || '{}') || {};
      var row = st[day];
      if (!row || typeof row !== 'object') return 0;
      return countFor(row, name);
    } catch (_e) {}
    return 0;
  }
  function computeGate(name) {
    var day = shiftDayKey();
    if (isAnonName(name)) {
      return { anon: true, unlocked: false, todayCups: 0, streak: 0, startFullCombo: false, streakBonus: false, day: day };
    }
    var cups = 0;
    try {
      if (typeof window.__minkaGetCoffeeCountForName === 'function') {
        cups = Math.max(cups, Number(window.__minkaGetCoffeeCountForName(name)) || 0);
      }
      if (typeof window.__minkaCoffeeTodayDrinks === 'function') {
        var dr = window.__minkaCoffeeTodayDrinks(name);
        if (dr && typeof dr === 'object') {
          var sum = Object.keys(dr).reduce(function (a, k) { return a + (Number(dr[k]) || 0); }, 0);
          cups = Math.max(cups, sum);
        }
      }
    } catch (_e) {}
    cups = Math.max(cups, countFromStore(day, name));
    if (apiCache[day] && apiCache[day].counts) cups = Math.max(cups, countFor(apiCache[day].counts, name));
    var streak = 0;
    if (cups > 0) {
      streak = 1;
      for (var b = 1; b <= 6; b++) {
        var pd = prevDayStr(day, b);
        var pc = countFromStore(pd, name);
        if (apiCache[pd] && apiCache[pd].counts) {
          var nk2 = normKey(name);
          Object.keys(apiCache[pd].counts).forEach(function (k) {
            if (normKey(k) === nk2) pc = Math.max(pc, Number(apiCache[pd].counts[k]) || 0);
          });
        }
        if (pc > 0) streak++; else break;
      }
    }
    return {
      anon: false, unlocked: cups >= 1, todayCups: cups, streak: streak,
      startFullCombo: cups >= 2, streakBonus: streak >= 3, day: day
    };
  }
  function fetchDayApi(day) {
    if (!day) return Promise.resolve();
    var c = apiCache[day];
    if (c && Date.now() - c.at < 15000) return Promise.resolve();
    var fn = window.__minkaCoffeeFetch || function (p, o) { return fetch('https://coffee.rgapp.page' + p, o); };
    return fn('/api/coffee?date=' + encodeURIComponent(day), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (d && d.ok && d.counts) apiCache[day] = { at: Date.now(), counts: d.counts };
      }).catch(function () {});
  }
  function refreshGate(name) {
    if (isAnonName(name)) return Promise.resolve(computeGate(name));
    var day = shiftDayKey();
    var jobs = [fetchDayApi(day)];
    var d1 = prevDayStr(day, 1), d2 = prevDayStr(day, 2);
    if (!apiCache[d1]) jobs.push(fetchDayApi(d1));
    if (!apiCache[d2]) jobs.push(fetchDayApi(d2));
    return Promise.all(jobs).then(function () { return computeGate(name); });
  }

  var CHECKIN_DRINKS = [
    { id: 'philips',      label: 'Philips',       img: ASSET + 'drink-philips.webp?v=1' },
    { id: 'lofbergs',     label: 'Löfbergs',      img: ASSET + 'drink-lofbergs.webp?v=1' },
    { id: 'narvesen',     label: 'Narvesen',      img: ASSET + 'drink-narvesen.webp?v=1' },
    { id: 'monster',      label: 'Monster',       img: ASSET + 'drink-monster.webp?v=1' },
    { id: 'monsterultra', label: 'Monster Ultra', img: ASSET + 'drink-monsterultra.webp?v=1' },
    { id: 'redbull',      label: 'Red Bull',      img: ASSET + 'drink-redbull.webp?v=1' },
    { id: 'brite',        label: 'Brite',         img: ASSET + 'drink-brite.webp?v=1' },
    { id: 'dynamit',      label: 'Dynamit',       img: ASSET + 'drink-dynamit.webp?v=1' },
    { id: 'kongstrong',   label: 'Kong Strong',   img: ASSET + 'drink-kongstrong.webp?v=1' },
    { id: 'cupcoffee',    label: 'Cita kafija',   img: ASSET + 'drink-cupcoffee.webp?v=1' },
    { id: 'mycoffee',     label: 'Mana kafija',   img: ASSET + 'drink-mycoffee.webp?v=1' }
  ];

  function logCoffeeNow(player, source) {
    var src = source || 'philips';
    if (typeof window.__minkaLogCoffee === 'function') {
      try { window.__minkaLogCoffee(player, src); return; } catch (_e) {}
    }
    // Safe local fallback if calendar bridge unavailable
    try {
      var day = shiftDayKey();
      var st = JSON.parse(localStorage.getItem('minkaCoffeeCountsV1') || '{}') || {};
      if (!st[day]) st[day] = {};
      var nk = normKey(player);
      st[day][nk] = (Number(st[day][nk]) || 0) + 1;
      localStorage.setItem('minkaCoffeeCountsV1', JSON.stringify(st));
      document.dispatchEvent(new CustomEvent('minka:coffee-changed'));
    } catch (_e) {}
  }
  function grantStreak(player,p,gate) {
    if(gate.streakBonus && p.streakClaimDay!==gate.day){
      p.boosts.bomb=(p.boosts.bomb||0)+1;
      p.streakClaimDay=gate.day;
      saveProg(player,p);
    }
  }

  function reward(ctx,lv,moves,score) {
    var player=ctx.player, p=getProg(player), boss=lv%5===0;
    var earnedStars=moves>=8?3:moves>=3?2:1;
    var rewardBeans=boss?15:5, rewardCups=boss?1:0;
    p.stars[lv] = Math.max(p.stars[lv] || 0, earnedStars);
    if (lv >= p.unlocked && lv < MAX_LV) p.unlocked = lv + 1;
    p.beans = (p.beans || 0) + rewardBeans;
    p.cups = (p.cups || 0) + rewardCups;
    p.scores[lv] = Math.max(p.scores[lv] || 0, score);
    p.bestScore = Math.max(p.bestScore || 0, score);
    if (boss) {
      p.boosts.bomb = (p.boosts.bomb || 0) + 1;
      p.boosts.frother = (p.boosts.frother || 0) + 1;
    } else {
      var keys = ['bomb', 'grinder', 'frother', 'syrup', 'moka'];
      var rk = keys[lv % keys.length];
      p.boosts[rk] = (p.boosts[rk] || 0) + 1;
    }
    saveProg(player, p);
    if (ctx.onProgress) try { ctx.onProgress(p); } catch (_e) {}

    return earnedStars;
  }
  // Store keys stay stable across the change of artwork and engine.
  var sweets = ['berry','jelly','star','caramel','ube','heart'];
  var tools = {
    bomb: ['bomb','Sprādziens 3 × 3'], grinder: ['pop','Noņem vienu krāsu'],
    frother: ['rocket','Notīri rindu un kolonnu'], syrup: ['bottle','Vēl 2 gājieni'], moka: ['frappe','Dubulti punkti']
  };
  var flavours = ['Zemeņu latte','Melleņu ledus','Pistāciju krēms','Sāļā karamele','Ube latte','Aveņu putas'];
  function goalArt(k,d) {
    if(k==='brew')return img(drinks[d.brew.kind][3]);
    if(k==='jelly'||k==='glaze')return '<i class="ks-'+k+'"></i>';
    return img(k==='collect'?sweets[d.collectT-11]:k==='boss'?d.chief.icon:k==='bubbles'?'drop':k==='specials'?'bomb':'ice');
  }
  var chiefs = [
    {name:'Sīrupa karalis',target:'Sīrupa karali',icon:'king',sheet:6,scene:'sugar',id:1,look:'sunset',act:'spell',n:4,word:'KARAĻA PAVĒLE!',ink:'#ff8ac0',hint:'Ik pēc 4 gājieniem karalis pārvērš četras konfektes vienā krāsā. Īpašās konfektes trāpa stiprāk.'},
    {name:'Paisuma admirālis',target:'Paisuma admirāli',icon:'admiral-icon',sheet:9,scene:'water',weak:12,id:2,look:'lagoon',act:'wind',word:'VILNIS!',ink:'#9ff0ff',hint:'Ik pēc 4 gājieniem vilnis pabīda vienu rindu. Zilās želejas nodara dubultu kaitējumu.'},
    {name:'Lavas pūķis',target:'Lavas pūķi',icon:'dragon-icon',sheet:10,scene:'lava',weak:11,id:4,look:'lava',act:'glaze',n:3,word:'UGUNS ELPA!',ink:'#ff6a1f',hint:'Ik pēc 4 gājieniem pūķis aplej trīs konfektes. Zemenes nodara dubultu kaitējumu.'},
    {name:'Latte barons',target:'Latte baronu',icon:'baron-icon',sheet:11,scene:'latte',weak:14,id:5,look:'gold',act:'freeze',n:3,word:'LEDUS LATTE!',ink:'#ffe0b0',hint:'Ik pēc 4 gājieniem barons iesaldē trīs konfektes. Karameles nodara dubultu kaitējumu.'}
  ];
  function bossFor(lv) {
    return chiefs[lv===5 || lv%20===0 ? 0 : (lv/5 + Math.floor(lv/20))%3+1];
  }
  // A recipe changes what a match does. All swaps, gravity, boosters and
  // cascades still run through the same board. Only plain data goes in saves.
  var drinks = {
    layers:['Kārtainā latte','Savāc trīs kārtas','Sāc ar izcelto garšu. Pēc katras kārtas mainās vajadzīgā konfekte.','latte'],
    taps:['Sīrupa strūklakas','Atver sīrupa vārstus','Trāpi vienā no diviem zelta riņķiem. Otrs izšaus sīrupu pa visu rindu!','bottle'],
    foam:['Piena putotājs','Saputo pienu','Savāc konfektes zilajā rāmī. Pēc gājiena tas pārbīdās par vienu soli.','frappe'],
    pour:['Karameļu upe','Aizved sīrupu līdz labajai malai','Savieno konfektes uz karameles vai tai blakus, lai sīrups plūstu tālāk.','drop']
  };
  function drinkLevel(lv,kind) {
    var rank=Math.floor(lv/250), start=lv%6;
    var d={goals:['brew'],theme:'berry',scene:{layers:'latte',taps:'lava',foam:'water',pour:'sugar'}[kind],
      set:[11,12,13,14,15,16],moves:23+lv%4,shape:'full',flavour:drinks[kind][0],
      brew:{kind:kind,seed:lv,need:{layers:3,taps:4+rank,foam:10+rank*2,pour:0}[kind]}};
    if(kind==='layers'){
      d.brew.types=[11+start,11+(start+1+lv%2)%6,11+(start+3+Math.floor(lv/6)%2)%6];
      d.brew.portion=3+Math.min(rank,2);
      d.shape=lv%3?'cup':'corners';
      d.coffee=true;
    }
    if(lv<250 || kind==='pour' || kind==='layers')d.set.splice((start+5)%6,1);
    if(lv>100 && lv%3===0 && kind!=='pour'){
      d.goals.push('specials');d.specials=2+rank;d.moves+=3;
    }
    return d;
  }
  function newBrew(recipe,cols,rows) {
    var b={kind:recipe.kind,need:recipe.need,got:0,turn:0,cols:cols,rows:rows,seed:recipe.seed};
    if(b.kind==='layers'){b.types=recipe.types;b.portion=recipe.portion;b.filled=0;}
    if(b.kind==='pour'){
      b.need=cols-1;
      b.coat=Array.from({length:rows},function(){return [true];});
    }
    return b;
  }
  function slots(b) {
    var u=b.seed+b.got*7;
    return [[1+u%3,1+u%2],[b.cols-2-(u*7%3),b.rows-2-(Math.floor(u/3)%2)]];
  }
  function whisk(b) {
    var size=b.cols-3, pos=(b.turn+b.seed)%(2*size);
    return [Math.min(pos,2*size-pos),1+(Math.floor(b.seed/4)%3)];
  }
  function near(b,x,y){
    return b.coat[y][x] || b.coat[y][x-1] || b.coat[y][x+1] ||
      (y>0 && b.coat[y-1][x]) || (y+1<b.rows && b.coat[y+1][x]);
  }
  function brewValue(b,x,y,t) {
    if(b.got>=b.need)return 0;
    if(b.kind==='layers')return t===b.types[b.got]?7:0;
    if(b.kind==='pour')return near(b,x,y)?(b.coat[y][x]?1:4+x):0;
    if(b.kind==='foam'){
      var p=whisk(b);
      return x>=p[0] && x<p[0]+3 && y>=p[1] && y<p[1]+3 ? 5 : 0;
    }
    return slots(b).some(function(p){return x===p[0] && y===p[1];})?25:0;
  }
  function brewMatch(b,cells,board) {
    if(b.got>=b.need)return;
    var hits=cells.filter(function(c){return brewValue(b,c[0],c[1],board[c[1]][c[0]].t)>0;});
    if(!hits.length)return;
    var at=hits[0], result={at:at};
    if(b.kind==='taps'){
      var pair=slots(b);
      result.out=at[0]===pair[0][0]?pair[1]:pair[0];
      b.got++;
    }else if(b.kind==='layers'){
      b.filled+=hits.length;
      if(b.filled>=b.portion){b.got++;b.filled=0;result.layer=true;}
    }else if(b.kind==='foam'){
      b.got=Math.min(b.need,b.got+hits.length);
    }else{
      // Only the part connected to the previous pour spreads this wave.
      hits.forEach(function(c){
        var x=c[0],y=c[1];
        b.coat[y][x]=true;
        if(x>0)b.coat[y][x-1]=true;
        if(x+1<b.cols)b.coat[y][x+1]=true;
        if(y>0)b.coat[y-1][x]=true;
        if(y+1<b.rows)b.coat[y+1][x]=true;
        b.got=Math.max(b.got,Math.min(x+1,b.need));
      });
    }
    return result;
  }
  function drawBrew(g,b,u) {
    if(b.kind==='layers' || b.got>=b.need)return;
    g.save();
    g.scale(u,u);
    if(b.kind==='taps'){
      slots(b).forEach(function(p){
        // Recessed caramel well. Only paint its lip so the candy stays legible.
        var x=p[0]+.5,y=p[1]+.5,lip=g.createLinearGradient(x,y-.45,x,y+.45);
        lip.addColorStop(0,'#904116');lip.addColorStop(.35,'#f8ab28');
        lip.addColorStop(.85,'#ffcf60');lip.addColorStop(1,'#fff2bb');
        g.beginPath();g.arc(x,y,.442,0,Math.PI*2);
        g.strokeStyle='#39101da8';g.lineWidth=.087;g.stroke();
        g.strokeStyle=lip;g.lineWidth=.055;g.stroke();
        g.beginPath();g.arc(x,y,.423,3.8,4.6);
        g.strokeStyle='#fff2c9';g.lineWidth=.018;g.stroke();
      });
    }else if(b.kind==='foam'){
      var f=whisk(b);
      g.beginPath();g.roundRect(f[0]+.04,f[1]+.04,2.92,2.92,.17);
      g.fillStyle='rgba(20,198,255,.32)';g.fill();
      g.strokeStyle='#5de7ff';g.lineWidth=.072;g.stroke();
      g.strokeStyle='white';g.lineWidth=.032;g.setLineDash([.12,.08]);g.stroke();
    }else{
      for(var y=0;y<b.rows;y++)for(var x=0;x<b.cols;x++)if(b.coat[y][x]){
        g.beginPath();g.roundRect(x+.01,y+.01,.98,.98,.14);
        g.fillStyle='#e67812ba';g.fill();
        g.strokeStyle='#ffcf68';g.lineWidth=.028;g.stroke();
        if(!b.coat[y][x+1]){
          g.beginPath();g.moveTo(x+.87,y+.38);g.lineTo(x+.96,y+.5);g.lineTo(x+.87,y+.62);
          g.strokeStyle='#fff1bc';g.lineWidth=.045;g.stroke();
        }
      }
    }
    g.restore();
  }
  var barista={start:newBrew,value:brewValue,match:brewMatch,draw:drawBrew,drinks:drinks};

  // Every seventh level the sky lets a star fall after each fifth move; bosses and drinks have rules enough of their own.
  function recipe(lv) {
    var d=plainRecipe(lv);
    if(lv>6 && lv%7===4 && !d.boss && !d.brew)d.star=true;
    return d;
  }
  function plainRecipe(lv) {
    var first={3:'layers',7:'taps',9:'foam',12:'pour'};
    if(first[lv])return drinkLevel(lv,first[lv]);
    if(lv>15 && lv%5){
      var group=Math.floor((lv-1)/5), slot=(lv-1)%5;
      var index=(slot+group)%4;
      if(index===0 || (index===2 && lv>100)){
        return drinkLevel(lv,['layers','taps','foam','pour'][(group+(index?1:0))%4]);
      }
    }
    if(lv>100)return expedition(lv);
    var chapter = Math.floor((lv-1)/5), tier = Math.floor(chapter/4), step = (lv-1)%5;
    var flavour = (chapter+step)%6, types = [11,12,13,14,15,16];
    if (lv < 9) types.splice((flavour+4)%6,1);
    var d = {goals:[], set:types, moves:19+tier, flavour:flavours[flavour],
      theme:['berry','mint','ice','classic','soda','berry'][flavour],
      shape:['corners','full','pillars','diamond','hole','heart','bow','cup'][(chapter+step)%8]};
    function collect(n) { d.goals.push('collect'); d.collectT=11+flavour; d.collect=n; }
    function ice(n) { d.goals.push('ice'); d.ice='scatter'; d.iceN=n; d.layers=1; }
    if (step===0) {
      collect(12+3*tier+chapter%4);
      if(tier>=2)d.moves+=2;
      if (chapter>=4) { d.goals.push('specials'); d.specials=2+Math.min(tier,2); }
    } else if (step===1) {
      d.goals.push('jelly'); d.jelly=['center','rows','checker','border'][chapter%4];
      if (chapter%4>0) {
        d.moves+=[0,8,15,14][chapter%4];
        if(types.length>5)d.set=types.filter(function(t){return t!==11+(flavour+3)%6;});
      }
      if (tier) { collect(7+2*tier); d.moves+=2; }
    } else if (step===2) {
      ice(5+tier+chapter%4);
      if (chapter) collect(8+2*tier);
    } else if (step===3) {
      d.goals.push('glaze'); d.glaze=['middle','sides','scatter'][chapter%3]; d.glazeN=6+2*tier;
      if (chapter%2) ice(3+tier);
      else { d.goals.push('specials'); d.specials=2+Math.min(tier,2); }
      d.moves+=6;
    } else {
      d.goals.push('boss'); d.boss=true; d.bossHp=145+chapter*9; d.moves=18+2*tier;
      if (chapter>=4) ice(3+tier);
    }
    if(d.boss)return encounter(d,lv);
    if(lv===6 || lv===26)return terrain(d,'current',lv);
    if(lv===11 || lv===31)return terrain(d,'latte',lv);
    if(lv===16 || lv===56)return terrain(d,'water',lv);
    if(lv===21 || lv===76)return terrain(d,'lava',lv);
    return terrain(d,'sugar',lv);
  }
  function encounter(d,lv) {
    d.chief=bossFor(lv);
    d.boss=true;
    if(d.chief.scene==='sugar' && lv>=100){
      d.bossHp+=30;
      d.tide={rows:lv%40?[2,3]:[3,4],dir:lv%60?-1:1};
    }
    return terrain(d,d.chief.scene,lv);
  }
  function terrain(d,kind,lv) {
    d.scene=kind;
    if(kind==='current'){
      d.scene='water';
      d.stream={rows:lv%3 ? [2,3] : [3,4],dir:Math.floor(lv/10)%2 ? -1 : 1};
    }else if(kind==='river'){
      d.scene='lava';
      d.lavaPath=true;
      d.shape='full';
    }else if(kind!=='sugar'){
      d.soda=2+lv%2;
      if(kind==='lava')d.magma=true;
      if(kind==='latte')d.coffee=true;
    }
    return d;
  }
  // Each ten-stage stretch introduces a current, a rescue and two encounters.
  // Vary the difficulty within a stretch, with a gentler opening after each finale.
  function expedition(lv) {
    var area=Math.floor((lv-1)/10), step=(lv-1)%10, rank=Math.floor(area/20);
    // Rotate the eight non-boss objectives independently of the two boss slots.
    var patterns=[0,1,2,3,5,6,7,8];
    var slot=step<4?step:step-1;
    var pattern=patterns[(slot*(1+2*(area%4))+Math.floor(area/4))%patterns.length];
    var seed=lv;
    function roll(n){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n);}
    var flavour=(area+step+roll(6))%6;
    var d={set:[11,12,13,14,15,16],goals:[],moves:23+roll(3),flavour:flavours[flavour],
      theme:'berry',shape:['full','heart','cup','diamond','corners','bow','pillars','hole'][roll(8)]};
    function harvest(n){d.goals.push('collect');d.collectT=11+flavour;d.collect=n+roll(4);}
    function frost(n){d.goals.push('ice');d.ice='scatter';d.iceN=n;d.layers=1;}
    function specials(n){d.goals.push('specials');d.specials=n;}
    function fiveColours(){d.set.splice((flavour+1+roll(5))%6,1);}
    if(lv%5===0){
      d.goals=['boss'];
      d.bossHp=235+rank*18+roll(35)+(step===9?25:0);
      if(step===9)frost(3+rank);
      return encounter(d,lv);
    }
    var landscape=['water','latte','sugar','lava','current'];
    var kind=landscape[(area+step)%5];
    switch(pattern){
      case 0:
        harvest(16+rank*2);specials(2+roll(3));break;
      case 1:
        frost(5+roll(4));harvest(12+rank);
        if(rank>=2){d.layers=2;d.moves+=4;}
        kind='current';break;
      case 2:
        d.goals=['bubbles'];d.bubbles=1+roll(2);d.shape=roll(2)?'full':'corners';d.moves=28+roll(3);
        fiveColours();kind=area%2?'water':'latte';harvest(10+rank);break;
      case 3:
        d.goals=['glaze'];d.glaze=['scatter','sides','middle'][roll(3)];d.glazeN=6+rank;
        specials(3+roll(3));d.moves+=4;break;
      case 5:
        d.goals=['jelly'];d.jelly=['center','rows','checker','border'][roll(4)];
        d.jelly2=rank>=2 && d.jelly==='center';fiveColours();harvest(12+rank);
        d.moves=d.jelly==='center'?29:39;break;
      case 6:
        d.goals=['bubbles'];d.bubbles=1;d.moves=28+roll(4);kind='river';harvest(14+rank+roll(5));break;
      case 7:
        frost(6+rank);specials(3+roll(3));kind='latte';break;
      case 8:
        d.goals=['glaze'];d.glaze='scatter';d.glazeN=7+roll(4);
        frost(3+rank);d.moves+=5;kind=area%2?'lava':'river';break;
    }
    return terrain(d,kind,lv);
  }
  function img(id) { return '<img draggable="false" alt="" src="'+ROOT+id+'.webp">'; }
  function region(lv) {
    var i=Math.floor((lv-1)/10);
    var names=['Zemeņu latte','Pistāciju krēms','Melleņu ledus','Sāļā karamele','Piparmētru putas',
      'Ube latte','Aveņu krēms','Vaniļas ledus','Melleņu nakts','Sīrupa pils'];
    var art=['latte','star','frappe','caramel','jelly','ube','heart','bottle','frappe','king'];
    var place=['','līcis','avots','sala','upe','osta','ieleja','krāteris','tornis','pilsēta'];
    var taste=['Zemeņu','Melleņu','Pistāciju','Karameļu','Piparmētru','Kafijas','Aveņu','Vaniļas','Persiku','Sīrupa'];
    var name=i<10?names[i]:i===99?'Sīrupa tronis':taste[i%10]+' '+place[Math.floor(i/10)];
    return {name:name,mascot:ROOT+art[i%10]+'.webp',w:'latte'+i%3,cls:'b-syrup',
      ribbon:['#be1768','#057a97','#693eaa'][i%3]};
  }

  /* ── Shared Curved SVG Ribbon Text Helper (fits 100% inside front band, never spills onto tails!) ── */
  function archedRibSvg(id, text, cls, fontSize) {
    var fs = fontSize || (text.length > 32 ? 12.2 : text.length > 27 ? 13.6 : text.length > 23 ? 15.2 : text.length > 18 ? 18 : 21.5);
    return '<svg class="cw-rib-svg ' + (cls || '') + '" viewBox="0 0 420 123" aria-hidden="true">'
      + '<defs><path id="' + id + '" d="M 48,58 Q 210,18 372,58"/><linearGradient id="' + id + 'g" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".6" stop-color="#fdfef6"/><stop offset="1" stop-color="#cfeeea"/></linearGradient></defs>'
      + '<text class="cw-rib-txt" dominant-baseline="central" text-anchor="middle" style="font-size:' + fs + 'px;fill:url(#' + id + 'g)">'
      + '<textPath href="#' + id + '" startOffset="50%">' + esc(text) + '</textPath>'
      + '</text></svg>';
  }
  function checkRibSvg(id, text) {
    return '<svg class="cw-ci-rib-svg" viewBox="0 0 340 181" aria-hidden="true">'
      + '<defs><path id="' + id + '" d="M 52,134 Q 170,96 288,134"/></defs>'
      + '<text class="cw-ci-rib-txt" dominant-baseline="central" text-anchor="middle">'
      + '<textPath href="#' + id + '" startOffset="50%">' + esc(text) + '</textPath>'
      + '</text></svg>';
  }

  /* ── 1b. STUDIO IN-GAME COFFEE CHECK-IN MODAL (Before -> After inside same modal!) ── */
  function openCoffeeCheckin(ctx, parentOv, gate, onEnterCoffee) {
    var player = ctx.player || '';
    if (gate.anon || isAnonName(player)) {
      if (parentOv && parentOv._cleanup) parentOv._cleanup();
      ctx.openWho && ctx.openWho();
      return;
    }
    var picHtml = ctx.avatarHtml || esc(ctx.ava || '?');
    var dispName = !player ? 'Spēlētājs' : player.split(' ')[0];
    var selected = 'philips';
    var checkedIn = false;

    var modal = document.createElement('div');
    modal.className = 'cw-ci-ov';

    function render() {
      var headHtml = '<button type="button" class="cw-ws-head" data-ci="pickwho" title="Mainīt spēlētāju">'
        + '<i class="cw-ws-ava">' + picHtml + '</i>'
        + '<span class="cw-ws-name">' + esc(dispName) + '</span>'
        + '<em class="cw-ws-lvl">LĪM. ' + (ctx.sweetLevel || 1) + '</em>'
        + '</button>'
        + '<button type="button" class="cw-ci-close" data-ci="close" aria-label="Aizvērt"></button>';

      if (!checkedIn) {
        var gridHtml = CHECKIN_DRINKS.map(function (d) {
          return '<button type="button" class="cw-ci-drink' + (d.id === selected ? ' is-sel' : '') + '" data-drink="' + d.id + '">'
            + '<img src="' + d.img + '" alt=""><span>' + esc(d.label) + '</span></button>';
        }).join('');
        modal.innerHTML = '<div class="cw-ci-box">' + headHtml
          + '<div class="cw-ci-body">'
          + '<div class="cw-ci-left">'
          + '<div class="cw-ci-bub">Lai spēlētu, <br>atzīmē savu <br>kafiju!</div>'
          + '<div class="cw-ci-boss-stage"><img class="cw-ci-boss" src="' + ROOT + 'king.webp" alt=""></div>'
          + '</div>'
          + '<div class="cw-ci-grid">' + gridHtml + '</div>'
          + '</div>'
          + '<button type="button" class="cw-ci-cta" data-ci="save"><img src="' + ASSET + 'drink-cupcoffee.webp?v=1" alt="">Atzīmēt kafiju un spēlēt</button>'
          + '</div>';
      } else {
        var chosen = CHECKIN_DRINKS.find(function (x) { return x.id === selected; }) || CHECKIN_DRINKS[0];
        modal.innerHTML = '<div class="cw-ci-box">' + headHtml
          + '<div class="cw-ci-body">'
          + '<div class="cw-ci-left">'
          + '<div class="cw-ci-bub">Atzīmēts!</div>'
          + '<div class="cw-ci-boss-stage">'
          + '<span class="cw-ci-portal"></span>'
          + '<img class="cw-ci-boss" src="' + ROOT + 'king.webp" alt="">'
          + '</div></div>'
          + '<div class="cw-ci-done">'
          + '<div class="cw-ci-rib">' + checkRibSvg('cw-rib-ok', 'Kafija atzīmēta!') + '</div>'
          + '<img class="cw-ci-done-img" src="' + chosen.img + '" alt="">'
          + '<div class="cw-ci-done-lbl">' + esc(chosen.label) + '</div>'
          + '</div></div>'
          + '<button type="button" class="cw-ci-cta is-go" data-ci="enter" aria-label="SPĒLĒT"></button>'
          + '</div>';
      }
    }

    render();
    parentOv.classList.add('has-ci');
    parentOv.appendChild(modal);

    function closeModal() {
      parentOv.classList.remove('has-ci');
      modal.remove();
    }

    modal.addEventListener('click', function (e) {
      if (e.target === modal || e.target.closest('[data-ci="close"]')) {
        ctx.sfx('select');
        closeModal();
        return;
      }
      if (e.target.closest('[data-ci="pickwho"]')) {
        ctx.sfx('select');
        closeModal();
        if (parentOv._cleanup) parentOv._cleanup();
        ctx.openWho && ctx.openWho();
        return;
      }
      var drBtn = e.target.closest('[data-drink]');
      if (drBtn && !checkedIn) {
        ctx.sfx('select');
        selected = drBtn.dataset.drink;
        modal.querySelectorAll('.cw-ci-drink').forEach(function (el) {
          el.classList.toggle('is-sel', el.dataset.drink === selected);
        });
        return;
      }
      if (e.target.closest('[data-ci="save"]') && !checkedIn) {
        checkedIn = true;
        if(!computeGate(player).unlocked)logCoffeeNow(player,selected);
        const current=computeGate(player);
        if(!current.unlocked){
          checkedIn=false;
          modal.querySelector('.cw-ci-bub').textContent='Atzīme nav saņemta. Pārbaudi kalendāru.';
          return;
        }
        ctx.sfx('select');
        closeModal();
        onEnterCoffee(current);
        return;
      }
      if (e.target.closest('[data-ci="enter"]')) {
        ctx.sfx('select');
        closeModal();
        onEnterCoffee(computeGate(player));
      }
    });
  }

  /* ── 1. SNEAKY ("VILTĪGI") WORLD SELECTOR — BOTH CARDS SAY "SPĒLĒT"! ── */
  function openSelector(ctx) {
    var host = ctx.host;
    if (!host) return;
    var player = ctx.player || '';
    if (isAnonName(player)) {
      ctx.enterSweet && ctx.enterSweet();
      return;
    }
    closeAll(host);
    host.classList.add('is-idle-gate');

    var gate = computeGate(player);
    var ov = document.createElement('div');
    ov.className = 'cw-ov';
    ov.dataset.cw = 'selector';

    function render() {
      var picHtml = ctx.avatarHtml || esc(ctx.ava || '?');
      var dispName = !player ? 'Spēlētājs' : /^Anonīm/i.test(player) ? (ctx.shortName || player) : player.split(' ')[0];
      var bossDefPose = gate.unlocked ? 'invite' : 'idle';

      var CRITTERS = [
        { id: 0, kind: 0, mode: 'hop',  cls: 'is-c0' },
        { id: 1, kind: 2, mode: 'peek', cls: 'is-c1' },
        { id: 2, kind: 1, mode: 'hop',  cls: 'is-c2 is-sm' },
        { id: 3, kind: 0, mode: 'hop',  cls: 'is-c3' },
        { id: 4, kind: 1, mode: 'peek', cls: 'is-c4' },
        { id: 5, kind: 2, mode: 'peek', cls: 'is-c5 is-sm' }
      ];
      var crittersHtml = '<div class="cw-bg-critters" aria-hidden="false">' + CRITTERS.map(function (c) {
        var initSt = c.mode === 'peek' ? 'peek' : 'idle';
        var hideCls = c.mode === 'peek' ? ' is-hid' : '';
        return '<button type="button" class="cw-critter ' + c.cls + hideCls + '" data-cr="' + c.id + '" data-kind="' + c.kind + '" data-mode="' + c.mode + '" data-st="' + initSt + '" aria-label="Mošķītis">'
          + '<span class="cw-cr-spr"></span><span class="cw-cr-dust" aria-hidden="true"></span></button>';
      }).join('') + '</div>';

      var profBarHtml = ctx.openTab
        ? '<div class="cw-prof-bar" role="navigation" aria-label="Profila iespējas">'
          + '<button type="button" class="cw-prof-btn" data-a="tab:village" title="Mošķīšu ciemats, palīgi & veikals"><img src="assets/candy/ui/ico-house.webp?v=4" alt=""><i class="cw-scene" aria-hidden="true"></i><span>Ciemats</span><small>Aprīko palīgus</small>' + (ctx.vilDot ? '<i class="cw-prof-dot"></i>' : '') + '</button>'
          + '<button type="button" class="cw-prof-btn" data-a="tab:events" title="Dienas izaicinājumi & Laimes rats"><img src="assets/candy/ui/ico-star.webp?v=4" alt=""><i class="cw-scene" aria-hidden="true"></i><span>Izaicinājumi</span><small>Papildu līmeņi</small>' + (ctx.evDot ? '<i class="cw-prof-dot"></i>' : '') + '</button>'
          + '<button type="button" class="cw-prof-btn" data-a="tab:records" title="Rekordi"><img src="assets/candy/ui/btn-records.webp?v=1" alt=""><span>Rekordi</span></button>'
          + '</div>'
        : '';

      ov.innerHTML = crittersHtml
        + profBarHtml
        + '<div class="cw-side-mascot is-devil" data-side="devil" role="button" tabindex="-1" aria-label="Saldumu velniņš">'
        + '<div class="cw-sm-bub" data-bub="devil"><span>AIZIET!</span></div>'
        + '<span class="cw-sm-fx is-confetti" data-fx="devil" aria-hidden="true"></span>'
        + '<div class="cw-sm-spr is-devil" data-spr="devil" data-pose="idle"></div>'
        + '</div>'
        + '<div class="cw-ws-box">'
        + '<button type="button" class="cw-ws-head" data-a="pickwho" title="Mainīt spēlētāju">'
        + '<i class="cw-ws-ava">' + picHtml + '</i>'
        + '<span class="cw-ws-name">' + esc(dispName) + '</span>'
        + '<em class="cw-ws-lvl">LĪM. ' + (ctx.sweetLevel || 1) + '</em>'
        + '</button>'
        + '<div class="cw-ws-grid">'
        + '<div class="cw-wcard is-candy" role="button" tabindex="0" data-a="sweet" aria-label="Saldumu pasaule">'
        + '<div class="cw-wcard-rib">' + archedRibSvg('cw-rib-candy', 'SALDUMU PASAULE', 'is-candy', 26) + '</div>'
        + '<span class="cw-cta is-play-green" aria-label="SPĒLĒT"></span>'
        + '</div>'
        + '<div class="cw-wcard is-coffee" role="button" tabindex="0" data-a="coffee" aria-label="Kafijas sīrups">'
        + '<div class="cw-wcard-rib">' + archedRibSvg('cw-rib-coffee', 'KAFIJAS SĪRUPS', 'is-coffee', 26) + '</div>'
        + '<span class="cw-cta is-play-gold" aria-label="SPĒLĒT"></span>'
        + '</div>'
        + '</div></div>'
        + '<div class="cw-side-mascot is-boss" data-side="boss" role="button" tabindex="-1" aria-label="Sīrupa karalis">'
        + '<div class="cw-sm-bub" data-bub="boss"><span>CĪŅĀ!</span></div>'
        + '<span class="cw-sm-fx is-sparks" data-fx="boss" aria-hidden="true"></span>'
        + '<div class="cw-sm-spr is-boss" data-spr="boss" data-pose="' + bossDefPose + '"></div>'
        + '</div>';
    }

    render();
    host.appendChild(ov);

    var devilWrap = ov.querySelector('[data-side="devil"]');
    var bossWrap = ov.querySelector('[data-side="boss"]');
    var devilSpr = ov.querySelector('[data-spr="devil"]');
    var bossSpr = ov.querySelector('[data-spr="boss"]');
    var devilBub = ov.querySelector('[data-bub="devil"]');
    var bossBub = ov.querySelector('[data-bub="boss"]');
    var devilFx = ov.querySelector('[data-fx="devil"]');
    var bossFx = ov.querySelector('[data-fx="boss"]');
    var candyCard = ov.querySelector('.cw-wcard.is-candy');
    var coffeeCard = ov.querySelector('.cw-wcard.is-coffee');

    var launching = false, teaseT = null, idleT = null, hypeT = null, teaseIdx = 0, idleTurn = 0;
    var critterTimers = [];
    var critterEls = Array.prototype.slice.call(ov.querySelectorAll('.cw-critter'));

    function trackT(id) { critterTimers.push(id); return id; }
    function scheduleCritter(el, firstDelay) {
      if (!el) return;
      var delay = firstDelay != null ? firstDelay : (4000 + Math.floor(Math.random() * 6000));
      trackT(setTimeout(function () {
        if (!ov.isConnected) return;
        if (ov.classList.contains('has-ci') || el.dataset.busy === '1' || getComputedStyle(el).display === 'none') {
          scheduleCritter(el);
          return;
        }
        var mode = el.dataset.mode;
        if (mode === 'peek') {
          el.dataset.st = 'peek';
          el.classList.remove('is-hid');
          trackT(setTimeout(function () {
            if (!ov.isConnected || el.dataset.busy === '1') return;
            el.classList.add('is-hid');
            scheduleCritter(el);
          }, 2500 + Math.floor(Math.random() * 700)));
        } else if (Math.random() < 0.18) {
          el.dataset.st = 'play';
          el.classList.add('is-play');
          trackT(setTimeout(function () {
            if (!ov.isConnected || el.dataset.busy === '1') return;
            el.classList.remove('is-play');
            el.dataset.st = 'idle';
            scheduleCritter(el);
          }, 720));
        } else {
          el.dataset.st = 'jump';
          el.classList.add('is-jump');
          trackT(setTimeout(function () {
            if (!ov.isConnected || el.dataset.busy === '1') return;
            el.classList.remove('is-jump');
            el.dataset.st = 'land';
            el.classList.add('is-land');
            trackT(setTimeout(function () {
              if (!ov.isConnected || el.dataset.busy === '1') return;
              el.classList.remove('is-land');
              el.dataset.st = 'idle';
              scheduleCritter(el);
            }, 150));
          }, 340));
        }
      }, delay));
    }
    critterEls.forEach(function (el, idx) {
      // Stagger initial appearances (1.2s .. 6.2s) so scene immediately feels gently alive without chaos!
      scheduleCritter(el, 1200 + idx * 950 + Math.floor(Math.random() * 1400));
    });
    function playCritterEasterEgg(el) {
      if (!el || el.dataset.busy === '1') return;
      el.dataset.busy = '1';
      el.classList.remove('is-hid', 'is-jump', 'is-land');
      el.dataset.st = 'play';
      el.classList.add('is-play');
      ctx.sfx('select');
      trackT(setTimeout(function () {
        if (!ov.isConnected) return;
        el.classList.remove('is-play');
        el.dataset.busy = '';
        if (el.dataset.mode === 'peek') {
          el.dataset.st = 'peek';
          el.classList.add('is-hid');
        } else {
          el.dataset.st = 'idle';
        }
      }, 780));
    }
    var devilLines = ['Spied SPĒLĒT!', 'Saldumi gaida!', 'Aiziet spēlē!'];

    function setMascot(who, pose, text, opts) {
      opts = opts || {};
      var wrap = who === 'devil' ? devilWrap : bossWrap;
      var spr = who === 'devil' ? devilSpr : bossSpr;
      var bub = who === 'devil' ? devilBub : bossBub;
      var fx = who === 'devil' ? devilFx : bossFx;
      if (!wrap || !spr) return;
      spr.dataset.pose = pose;
      wrap.classList.toggle('is-hover', !!opts.hover);
      wrap.classList.remove('is-shake');
      if (opts.shake) { void wrap.offsetWidth; wrap.classList.add('is-shake'); }
      if (bub) {
        if (text) {
          bub.querySelector('span').textContent = text;
          bub.classList.add('is-show');
        } else {
          bub.classList.remove('is-show');
        }
      }
      if (fx) {
        fx.classList.toggle('is-on', !!opts.fx);
      }
    }
    function resetMascots() {
      if (launching) return;
      setMascot('devil', 'idle', '', { hover: false, fx: false });
      setMascot('boss', gate.unlocked ? 'invite' : 'idle', '', { hover: false, fx: false });
    }
    function triggerTease(who, withSound) {
      if (launching || ov.classList.contains('has-ci')) return;
      clearTimeout(teaseT);
      if (who === 'devil') {
        var dl = devilLines[teaseIdx++ % devilLines.length];
        setMascot('devil', 'tease', dl, { hover: true, fx: false });
        if (withSound) ctx.sfx('select');
      } else {
        var bl = gate.unlocked ? '' : 'Vispirms atzīmē kafiju!';
        setMascot('boss', 'tease', bl, { hover: true, fx: gate.unlocked });
        if (withSound) ctx.sfx('select');
      }
      teaseT = setTimeout(function () {
        if (!ov.isConnected || launching) return;
        resetMascots();
      }, 1500);
    }
    function bumpIdle() {
      clearTimeout(idleT);
      if (launching) return;
      idleT = setTimeout(function () {
        if (!ov.isConnected || launching || ov.classList.contains('has-ci')) return;
        var who = (idleTurn++ % 2 === 0) ? 'devil' : 'boss';
        triggerTease(who, false);
        bumpIdle();
      }, 6000);
    }
    bumpIdle();

    if (candyCard) {
      candyCard.addEventListener('mouseenter', function () {
        if (launching) return;
        clearTimeout(teaseT); bumpIdle();
        setMascot('devil', 'invite', 'AIZIET!', { hover: true, fx: true });
      });
      candyCard.addEventListener('mouseleave', function () {
        if (launching) return;
        setMascot('devil', 'idle', '', { hover: false, fx: false });
      });
    }
    if (coffeeCard) {
      coffeeCard.addEventListener('mouseenter', function () {
        if (launching) return;
        clearTimeout(teaseT); bumpIdle();
        gate = computeGate(player);
        if (gate.unlocked) {
          setMascot('boss', 'hype', '', { hover: true, fx: true });
        } else {
          setMascot('boss', 'idle', 'Atzīmē kafiju!', { hover: false, shake: true, fx: false });
        }
      });
      coffeeCard.addEventListener('mouseleave', function () {
        if (launching) return;
        setMascot('boss', gate.unlocked ? 'invite' : 'idle', '', { hover: false, fx: false });
      });
    }
    ov.addEventListener('pointermove', bumpIdle, { passive: true });

    ov.addEventListener('keydown', function(e) {
      if(e.target.matches('.cw-wcard') && (e.key==='Enter'||e.key===' ')){
        e.preventDefault();
        e.target.click();
      }
    });
    ov.addEventListener('click', function (e) {
      if (e.target.closest('.cw-ci-ov')) return;
      if (launching) return;
      var crEl = e.target.closest('.cw-critter');
      if (crEl) {
        bumpIdle();
        playCritterEasterEgg(crEl);
        return;
      }
      var sideEl = e.target.closest('[data-side]');
      if (sideEl) {
        bumpIdle();
        triggerTease(sideEl.dataset.side, true);
        return;
      }
      var actEl = e.target.closest('[data-a]');
      if (!actEl) return;
      var a = actEl.dataset.a;
      if (a && a.indexOf('tab:') === 0 && ctx.openTab) {
        ctx.sfx('select');
        cleanup();
        ctx.openTab(a.slice(4));
        return;
      }
      if (a === 'sweet') {
        launching = true;
        clearTimeout(teaseT); clearTimeout(idleT);
        ctx.sfx('select');
        var showHype = devilWrap && getComputedStyle(devilWrap).display !== 'none';
        if (showHype) {
          setMascot('devil', 'hype', 'AIZIET!', { hover: true, fx: true });
          hypeT = setTimeout(function () {
            if (!ov.isConnected) return;
            if (ctx.enterSweet) ctx.enterSweet(cleanup); else cleanup();
          }, 350);
        } else {
          if (ctx.enterSweet) ctx.enterSweet(cleanup); else cleanup();
        }
      } else if (a === 'pickwho') {
        e.stopPropagation();
        ctx.sfx('select');
        cleanup();
        ctx.openWho && ctx.openWho();
      } else if (a === 'coffee') {
        gate = computeGate(player);
        function playCoffee(current){
          if(!current.unlocked || !ov.isConnected)return;
          launching=true;
          ctx.sfx('select');
          cleanup();
          startBattle(ctx,Math.min(MAX_LV,getProg(player).unlocked),current);
        }
        if(gate.unlocked)playCoffee(gate);
        else if(!ov.classList.contains('has-ci'))openCoffeeCheckin(ctx,ov,gate,playCoffee);
      }
    });

    function onCoffeeChanged() {
      if (!ov.isConnected) return;
      gate = computeGate(player);
      resetMascots();
    }
    document.addEventListener('minka:coffee-changed', onCoffeeChanged);
    function cleanup() {
      clearTimeout(teaseT); clearTimeout(idleT); clearTimeout(hypeT);
      critterTimers.forEach(clearTimeout); critterTimers.length = 0;
      document.removeEventListener('minka:coffee-changed', onCoffeeChanged);
      ov.remove();
    }
    ov._cleanup = cleanup;

    refreshGate(player).then(function (g2) {
      if (!ov.isConnected) return;
      gate = g2;
      resetMascots();
    });
  }
  var sprites;
  function loadArt() {
    if(!sprites) sprites=Promise.all(sweets.concat(['king-poses','ice','bomb','admiral','dragon','baron','drop']).map(function(key){
      return new Promise(function(ok,fail){
        var im=new Image();
        im.onload=function(){ok(im);}; im.onerror=fail;
        im.src=ROOT+key+'.webp';
      });
    })).catch(function(e){sprites=null;throw e;});
    return sprites;
  }
  function startBattle(ctx,lv) {
    var gate=computeGate(ctx.player), p=getProg(ctx.player);
    if(gate.anon)return ctx.openWho();
    if(!gate.unlocked)return openSelector(ctx);
    lv=Math.min(MAX_LV,p.unlocked,Math.max(1,lv|0));
    grantStreak(ctx.player,p,gate);
    var def=recipe(lv), keys=Object.keys(tools), ended=false;
    closeAll(ctx.host);
    var el=document.createElement('div');
    el.className='cw-shell ks-loading';
    el.dataset.cw='loading';
    el.innerHTML=img('latte');
    ctx.host.appendChild(el);
    function spend(k) {
      p=getProg(ctx.player);
      if(!p.boosts[k])return false;
      p.boosts[k]--;
      saveProg(ctx.player,p);
      return true;
    }
    function finish(won,g){
      if(ended)return;
      ended=true;
      return won?reward(ctx,lv,g.rushed||0,g.score):0;
    }
    loadArt().then(function(art){
      if(!el.isConnected)return;
      el.remove();
      ctx.host._syrup=ctx.playSyrup({
        lv:lv,def:def,art:art,full:gate.startFullCombo,spend:spend,finish:finish,
        icon:function(k){return goalArt(k,this.def);},
        max:MAX_LV,region:region,bossFor:bossFor,barista:barista,progress:function(){return getProg(ctx.player);},
        start:function(level){startBattle(ctx,level);},
        home:function(){openSelector(ctx);},
        toolbar:function(){
          return keys.map(function(k){
            return {key:k,title:tools[k][1],src:ROOT+tools[k][0]+'.webp',count:p.boosts[k]||0};
          });
        }
      });
    },function(){
      if(!el.isConnected)return;
      el.innerHTML='<button type="button" class="sw-go">Neizdevās ielādēt saldumus. Atpakaļ</button>';
      el.onclick=function(){openSelector(ctx);};
    });
  }
  function closeAll(host) {
    if (!host) return;
    if(host._syrup){
      var game=host._syrup;
      host._syrup=null;
      game.close();
    }
    host.querySelectorAll('[data-cw]').forEach(function (el) {
      if (el._cleanup) el._cleanup(); else el.remove();
    });
  }

  window.MinkaCoffeeWorld = {
    openSelector: openSelector,
    startBattle: startBattle,
    closeAll: closeAll,
    gate: computeGate,
    refreshGate: refreshGate,
    getProg: getProg,
    mergeRemoteProg: mergeRemoteProg,
    refreshRecords: refreshRecords,
    getLeaderboard: getLeaderboard
  };
})();
